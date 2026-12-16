/* =========================================================
   FONDO DETRÁS DE LA PERSONA: DIFUMINAR O QUITAR (v101)
   Para videos de cámara y para la burbuja de la cámara:
   - Difuminar el fondo (como en las videollamadas).
   - Cambiarlo por un color o por una imagen.
   - Burbuja «Solo yo»: se quita el fondo y el círculo; quedas recortada
     sobre tu diapositiva o pantalla.
   Usa MediaPipe Selfie Segmentation (Google, Apache-2.0) en tu navegador:
   el video no se sube a ningún lado. Se descarga una sola vez (~6 MB).
   El recorte se calcula unas 15 veces por segundo y se reusa entre cuadros,
   para que la vista previa y la exportación vayan fluidas.
   ========================================================= */
const URL_SELFIE = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/';
const MODOS_FONDO = { original:'Original', difuminar:'Difuminar', color:'Color', imagen:'Imagen', solo:'Solo yo' };
const FP = { ss:null, cargando:null, error:null, cola:Promise.resolve(), resolver:null, est:{}, salidas:{}, clip:null };

async function cargarSegmentadorFP(){
  if (FP.ss) return FP.ss;
  if (FP.cargando) return FP.cargando;
  FP.cargando = (async () => {
    avisoFP('⏳ Preparando la herramienta (solo la primera vez descarga unos 6 MB)…');
    if (!window.SelfieSegmentation) await scriptUna(URL_SELFIE + 'selfie_segmentation.js');
    const ss = new SelfieSegmentation({ locateFile:f => URL_SELFIE + f });
    ss.setOptions({ modelSelection:1, selfieMode:false });
    ss.onResults(r => { const ok = FP.resolver; FP.resolver = null; ok && ok(r); });
    await ss.initialize();
    FP.ss = ss; FP.error = null; avisoFP('');
    return ss;
  })();
  try { return await FP.cargando; }
  catch (e) { FP.cargando = null; FP.error = e; avisoFP('⚠ No se pudo preparar la herramienta: ' + e.message); throw e; }
}
function avisoFP(t){ document.querySelectorAll('.evFondoAviso').forEach(a => a.textContent = t); }

// pide (sin esperar) el recorte de la persona para este cuadro; mientras, se usa el último
function pedirMascaraFP(clave, el, w, h){
  const st = FP.est[clave] || (FP.est[clave] = {});
  const ahora = performance.now(), tEl = el.currentTime != null ? el.currentTime : -1;
  if (st.enCurso) return;
  if (st.mc && (st.tEl === tEl || (EV.play || EV.exportando) && ahora - st.cuando < 60)) return;
  st.enCurso = true;
  FP.cola = FP.cola.then(async () => {
    try {
      const ss = await cargarSegmentadorFP();
      const k = Math.min(1, 384 / Math.max(w, h)), sw = Math.max(16, Math.round(w * k)), sh = Math.max(16, Math.round(h * k));
      const peq = st.peq || (st.peq = document.createElement('canvas'));
      if (peq.width !== sw || peq.height !== sh){ peq.width = sw; peq.height = sh; }
      peq.getContext('2d').drawImage(el, 0, 0, sw, sh);
      const r = await new Promise(ok => { FP.resolver = ok; ss.send({ image:peq }).catch(() => ok(null)); });
      if (r && r.segmentationMask){
        const mc = st.mc || (st.mc = document.createElement('canvas'));
        if (mc.width !== sw || mc.height !== sh){ mc.width = sw; mc.height = sh; }
        const mx = mc.getContext('2d', { willReadFrequently:true }); mx.clearRect(0, 0, sw, sh); mx.drawImage(r.segmentationMask, 0, 0, sw, sh);
        // recorte firme: donde hay persona se usa el 100 % de la imagen original (nada del fondo se mezcla con la cara o el cabello);
        // solo una franja angosta en la orilla queda suave. Además se suaviza entre cuadros para que no parpadee.
        const im = mx.getImageData(0, 0, sw, sh), a = im.data, n = sw * sh;
        if (!st.prev || st.prev.length !== n) st.prev = null;
        const prev = st.prev || new Uint8ClampedArray(n), mezcla = st.prev ? 0.35 : 0;
        for (let i = 0; i < n; i++){
          let v = (a[i * 4 + 3] / 255 - 0.32) / 0.3; v = v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v);
          v = v * 255 * (1 - mezcla) + prev[i] * mezcla;
          prev[i] = v; a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 255; a[i * 4 + 3] = v;
        }
        st.prev = prev; mx.putImageData(im, 0, 0);
        const nuevo = st.tEl !== tEl; st.tEl = tEl; st.cuando = performance.now();
        if (nuevo && !EV.play && !EV.exportando) requestAnimationFrame(() => verEnEV(EV.t));   // en pausa: repintar con el recorte
      }
    } catch (e) {}
    finally { st.enCurso = false; }
  });
}
// arma el cuadro con el fondo cambiado
function componerFP(el, w, h, cfg, clave){
  if (FP.error) return null;
  pedirMascaraFP(clave, el, w, h);
  const st = FP.est[clave]; if (!st || !st.mc) return null;
  const k = Math.min(1, 1920 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);   // resolución original (hasta 1920)
  const out = FP.salidas[clave] || (FP.salidas[clave] = document.createElement('canvas'));
  if (out.width !== W || out.height !== H){ out.width = W; out.height = H; }
  const o = out.getContext('2d');
  o.save(); o.clearRect(0, 0, W, H);
  // 1) la persona (bordes suaves)
  o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
  o.drawImage(st.mc, 0, 0, W, H);
  o.globalCompositeOperation = 'source-in'; o.drawImage(el, 0, 0, W, H);
  // 2) el fondo, detrás
  o.globalCompositeOperation = 'destination-over';
  if (cfg.modo === 'difuminar'){
    const b = Math.round((cfg.fuerza || 14) * W / 640), m = b * 2;
    o.filter = `blur(${b}px)`; o.drawImage(el, -m, -m, W + 2 * m, H + 2 * m); o.filter = 'none';
  } else if (cfg.modo === 'color'){ o.fillStyle = cfg.color || '#16a34a'; o.fillRect(0, 0, W, H); }
  else if (cfg.modo === 'imagen'){
    const mi = cfg.imagen && EV.medios[cfg.imagen];
    if (mi && mi.el){ const kk = Math.max(W / mi.w, H / mi.h); o.drawImage(mi.el, (W - mi.w * kk) / 2, (H - mi.h * kk) / 2, mi.w * kk, mi.h * kk); }
    else if (cfg.imagen) cargarMedioEV(cfg.imagen).catch(() => {});
  }
  o.restore();
  return { el:out, w:W, h:H };
}
const fondoActivo = cfg => cfg && cfg.modo && cfg.modo !== 'original';

// se engancha al dibujo de cada clip
{ const antes = fuenteEV; FP.fuenteBase = antes;
  fuenteEV = function(blob, tiempo, vivo){
    const f = antes.apply(this, arguments), c = FP.clip;
    if (!f || !c || !f.w) return f;
    const m = EV.medios[blob]; if (!m || m.tipo !== 'video') return f;
    let cfg = null, clave = null;
    if (blob === c.blob && fondoActivo(c.fondoPersona)){ cfg = c.fondoPersona; clave = c.id + ':v' + (vivo ? '' : ':s'); }
    else if (c.cam && blob === c.cam.blob && fondoActivo(c.cam.fondoPersona)){ cfg = c.cam.fondoPersona; clave = c.id + ':c' + (vivo ? '' : ':s'); }
    if (!cfg) return f;
    return componerFP(f.el, f.w, f.h, cfg, clave) || f;
  };
}
{ const antes = pintarClipEV;
  pintarClipEV = function(x, c, local, W0, H0, vivo){
    const prev = FP.clip; FP.clip = c;
    const solo = c.cam && c.cam.visible !== false && c.cam.fondoPersona && c.cam.fondoPersona.modo === 'solo';
    try {
      if (!solo) return antes.apply(this, arguments);
      // «Solo yo»: se dibuja el clip sin la burbuja y luego la persona recortada, sin círculo
      c.cam.visible = false;
      try { antes.apply(this, arguments); } finally { c.cam.visible = true; }
      const tm = c.ini + local * (c.vel || 1), f0 = FP.fuenteBase(c.cam.blob, Math.max(0, tm - (c.cam.desfase || 0)), vivo);
      const fc = f0 && f0.w ? componerFP(f0.el, f0.w, f0.h, c.cam.fondoPersona, c.id + ':c' + (vivo ? '' : ':s')) : null;
      if (fc && fc.w){
        const alto = Math.min(W0, H0) * c.cam.tam * 1.35, ancho = alto * fc.w / fc.h;
        x.save();
        if (c.fundido){ const L = largoClip(c); x.globalAlpha = Math.max(0, Math.min(1, local / 0.5, (L - local) / 0.5)); }
        x.drawImage(fc.el, c.cam.x * W0 - ancho / 2, c.cam.y * H0 - alto / 2, ancho, alto);
        x.restore();
      }
    } finally { FP.clip = prev; }
  };
}

/* ---------- panel Editar ---------- */
function controlesFondoFP(titulo, ayuda, cfg, conSolo, alCambiar){
  const modo = (cfg && cfg.modo) || 'original';
  const imgs = Object.entries(EV.medios).filter(([id, m]) => m.tipo === 'imagen' && m.url && !(typeof VOCES_LIMPIAS !== 'undefined' && VOCES_LIMPIAS.has(id)));
  const d = document.createElement('div'); d.className = 'evFondoSec';
  d.innerHTML = `<h4>${titulo}</h4><p class="hint" style="margin-top:0">${ayuda}</p>
    <div class="evFondoModos" role="radiogroup" aria-label="${titulo}">${Object.entries(MODOS_FONDO).filter(([k]) => conSolo || k !== 'solo').map(([k, n]) =>
      `<button type="button" role="radio" aria-checked="${k === modo}" class="${k === modo ? 'activo' : ''}" data-m="${k}">${n}</button>`).join('')}</div>
    ${modo === 'difuminar' ? `<label class="fila"><span>Cuánto</span><input type="range" min="4" max="32" step="1" value="${cfg.fuerza || 14}" data-k="fuerza"></label>` : ''}
    ${modo === 'color' ? `<div class="evFondoColores">${['#16a34a', '#ffffff', '#0f172a', '#2563eb', '#f5e6d3', '#6b1d3a'].map(cc => `<button type="button" style="background:${cc}" data-c="${cc}" aria-label="Color ${cc}"></button>`).join('')}<input type="color" value="${cfg.color || '#16a34a'}" data-k="color" aria-label="Otro color"></div>` : ''}
    ${modo === 'imagen' ? `<div class="evFondoImgs">${imgs.slice(0, 12).map(([id, m]) => `<button type="button" class="${cfg.imagen === id ? 'activo' : ''}" data-img="${id}" aria-label="${esc(m.nombre || 'Imagen')}"><img src="${m.url}" alt=""></button>`).join('')}<label class="pb evFondoSubir">⬆ Subir imagen<input type="file" accept="image/*" hidden></label></div>` : ''}
    ${modo === 'solo' ? '<p class="hint">Quedas recortada sobre tu diapositiva o pantalla, sin círculo. Usa «Tamaño» y arrastra la burbuja para acomodarte.</p>' : ''}
    <p class="hint evFondoAviso" role="status">${FP.cargando && !FP.ss ? '⏳ Preparando la herramienta…' : FP.error ? '⚠ ' + esc(FP.error.message) : ''}</p>`;
  const poner = cambios => { alCambiar(cambios); guardarProyectoEV(); verEnEV(EV.t); pintarInspectorEV(); };
  d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const m = b.dataset.m; poner(m === 'original' ? null : { modo:m, fuerza:(cfg && cfg.fuerza) || 14, color:(cfg && cfg.color) || '#16a34a', imagen:(cfg && cfg.imagen) || (imgs[0] && imgs[0][0]) || null }); if (m !== 'original') cargarSegmentadorFP().catch(() => {}); });
  d.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { const v = i.dataset.k === 'fuerza' ? +i.value : i.value; alCambiar({ ...cfg, [i.dataset.k]:v }); guardarProyectoEV(); verEnEV(EV.t); });
  d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => poner({ ...cfg, color:b.dataset.c }));
  d.querySelectorAll('[data-img]').forEach(b => b.onclick = () => poner({ ...cfg, imagen:b.dataset.img }));
  const sub = d.querySelector('.evFondoSubir input');
  if (sub) sub.onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const id = nid(); await guardarMedioEV(id, { blob:f, nombre:'Fondo · ' + f.name, tipo:'imagen' }); await cargarMedioEV(id);
    poner({ ...cfg, imagen:id }); pintarBibliotecaEV();
  };
  return d;
}
{ const antes = pintarInspectorEV;
  pintarInspectorEV = function(){
    antes.apply(this, arguments);
    const s = EV.sel, box = $('evInspector'); if (!box || !s || s.tipo !== 'clip') return;
    const c = EV.p.clips.find(x => x.id === s.id); if (!c) return;
    const secs = [];
    if (c.tipo === 'video') secs.push(controlesFondoFP('🧍 Fondo detrás de ti', 'Difumina o cambia el fondo de tu video. Funciona mejor cuando se ve una persona.', c.fondoPersona, false, v => { if (v) c.fondoPersona = v; else delete c.fondoPersona; }));
    if (c.cam && c.cam.visible !== false && EV.medios[c.cam.blob] && EV.medios[c.cam.blob].tipo === 'video')
      secs.push(controlesFondoFP('🧍 Fondo de tu burbuja', 'Difumina o cambia el fondo de tu cámara, o elige «Solo yo» para quitarlo y quedar recortada.', c.cam.fondoPersona, true, v => { if (v) c.cam.fondoPersona = v; else delete c.cam.fondoPersona; }));
    if (!secs.length) return;
    const ref = box.querySelector('.evRuidoSec') || box.querySelector('.filaPop:last-of-type');
    secs.forEach(d => ref ? box.insertBefore(d, ref) : box.appendChild(d));
    if (secs.length && EV.p.clips.filter(x => x.tipo === 'video' || x.cam).length > 1){
      const b = document.createElement('button'); b.className = 'pb evFondoTodos'; b.textContent = 'Usar este fondo en todos mis clips';
      b.onclick = () => {
        const cfgV = c.fondoPersona, cfgC = c.cam && c.cam.fondoPersona; let n = 0;
        EV.p.clips.forEach(x => {
          if (x === c) return;
          if (x.tipo === 'video' && cfgV){ x.fondoPersona = { ...cfgV }; n++; }
          if (x.cam && cfgC){ x.cam.fondoPersona = { ...cfgC }; n++; }
        });
        guardarProyectoEV(); verEnEV(EV.t); toast(n ? `🧍 Fondo aplicado en ${n} clip${n === 1 ? '' : 's'} más` : 'Primero elige un fondo en este clip');
      };
      secs[secs.length - 1].appendChild(b);
    }
  };
}
