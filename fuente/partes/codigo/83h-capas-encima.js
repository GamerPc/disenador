/* =====================================================================
   CAPAS ENCIMA DEL VIDEO (como en Canva)
   «＋ Agregar línea» crea pistas encima del video principal. En cada línea
   van fotos, videos, páginas de PDF o diapositivas de PowerPoint que se
   ven ENCIMA del video (superposición): logos, una foto que aparece, un
   video pequeño en una esquina, una diapositiva junto a tu cámara…
   Cada capa tiene su tiempo (cuándo aparece y cuánto dura), posición,
   tamaño, transparencia, forma, borde y sombra. La línea de más arriba
   se ve por encima de las de abajo. Los textos siempre quedan al frente.
   Modelo: EV.p.lineas (cuántas líneas hay) y EV.p.capas = [{ id, linea, blob,
   tipo, nombre, inicio, dur, ini, x, y, ancho, opac, forma, borde, sombra,
   fundido, vol, mute }]  (x, y = centro en fracción del lienzo; ancho en fracción)
   ===================================================================== */
const capasEV = () => EV.p.capas || (EV.p.capas = []);
const lineasEV = () => Math.max(EV.p.lineas || 0, ...capasEV().map(k => k.linea + 1), 0);
const capaSel = () => EV.sel && EV.sel.tipo === 'capa' ? capasEV().find(k => k.id === EV.sel.id) : null;
const capaActivaEV = (k, t) => t >= k.inicio && t < k.inicio + k.dur;

/* ---------- dibujo (lo llama dibujarCuadroEV antes de los textos) ---------- */
// capas pegadas en la misma línea (una termina justo donde empieza la otra)
const pegadaAntesEV = k => capasEV().find(o => o !== k && o.linea === k.linea && Math.abs(o.inicio + o.dur - k.inicio) < 0.05) || null;
const pegadaDespuesEV = k => capasEV().find(o => o !== k && o.linea === k.linea && Math.abs(k.inicio + k.dur - o.inicio) < 0.05) || null;
const transCapaActivaEV = k => !!(k && k.trans && k.trans.tipo && k.trans.tipo !== 'ninguna' && pegadaAntesEV(k));
const durTransCapaEV = (p, k) => Math.max(0.1, Math.min((k.trans && k.trans.dur) || 0.6, p.dur, k.dur));

// dibuja una capa; «fuente» (opcional) reemplaza al video en vivo por una foto fija (para transiciones)
function dibujarUnaCapaEV(x, k, t, W0, H0, fuente){
  const m = EV.medios[k.blob];
  if (!m){ cargarMedioEV(k.blob).then(() => { if (!EV.play) cuadroEV(); }).catch(() => {}); return null; }
  if (!m.el || !m.w || !m.h) return null;
  // el tamaño del recuadro sale del recorte elegido; el archivo se acomoda «llenando» el recuadro (como la burbuja de la cámara)
  const dw = k.ancho * W0, dh = dw * proporcionRecorteEV(k.recorte, m), cx = k.x * W0, cy = k.y * H0, x0 = cx - dw / 2, y0 = cy - dh / 2;
  const local = Math.max(0, Math.min(k.dur, t - k.inicio));
  let a = k.opac ?? 1;
  // aparecer y desaparecer suave, pero no en los cortes entre capas pegadas (ahí se vería un parpadeo)
  if (k.fundido){ if (!pegadaAntesEV(k)) a *= Math.max(0, Math.min(1, local / 0.4)); if (!pegadaDespuesEV(k)) a *= Math.max(0, Math.min(1, (k.dur - local) / 0.4)); }
  x.save(); x.globalAlpha = a;
  const camino = () => caminoFormaEV(x, k.forma || 'normal', cx, cy, dw, dh);
  if (k.sombra){ x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = Math.min(W0, H0) * 0.03; x.shadowOffsetY = Math.min(W0, H0) * 0.008; camino(); x.fillStyle = '#000'; x.fill(); x.restore(); }
  x.save(); camino(); x.clip();
  const e = typeof encuadreCapaEV === 'function' ? encuadreCapaEV(k, m, dw, dh, local) : (() => { const z = Math.max(dw / m.w, dh / m.h) * (k.zoom || 1); return { iw:m.w * z, ih:m.h * z, ox:0, oy:0 }; })();
  try { x.drawImage((fuente && fuente.el) || m.el, cx - e.iw / 2 + e.ox, cy - e.ih / 2 + e.oy, e.iw, e.ih); } catch (er) {}
  x.restore();
  if (k.borde){ camino(); x.lineJoin = 'round'; x.lineWidth = Math.max(3, Math.min(dw, dh) * (k.grosor || 0.025)); x.strokeStyle = k.colorBorde || '#ffffff'; x.stroke(); }
  x.restore();
  return { x0, y0, dw, dh };
}
function marcarCajaCapaEV(x, k, b, W0, H0){
  EV.cajasCapa.push({ id:k.id, x0:b.x0, y0:b.y0, x1:b.x0 + b.dw, y1:b.y0 + b.dh });
  if (!EV.exportando && EV.sel && EV.sel.tipo === 'capa' && EV.sel.id === k.id){
    const g = Math.max(10, Math.min(W0, H0) * 0.018), { x0, y0, dw, dh } = b;
    x.save(); x.setLineDash([g * 0.8, g * 0.5]); x.lineWidth = Math.max(2, g * 0.18); x.strokeStyle = '#22d3ee'; x.strokeRect(x0, y0, dw, dh);
    x.setLineDash([]); x.fillStyle = '#fff'; x.fillRect(x0 + dw - g, y0 + dh - g, g * 2, g * 2); x.strokeRect(x0 + dw - g, y0 + dh - g, g * 2, g * 2); x.restore();
  }
}
const lienzosCapaTr = [];
function lienzoCapaTr(i, w, h){
  let c = lienzosCapaTr[i]; if (!c) c = lienzosCapaTr[i] = document.createElement('canvas');
  if (c.width !== w || c.height !== h){ c.width = w; c.height = h; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.clearRect(0, 0, w, h);
  return c;
}
// el rectángulo que ocupa una capa (con un margen para borde y sombra)
function rectCapaEV(k, W0, H0){
  const m = EV.medios[k.blob]; if (!m || !m.w) return null;
  const dw = k.ancho * W0, dh = dw * proporcionRecorteEV(k.recorte, m), mg = Math.min(W0, H0) * 0.04;
  return [k.x * W0 - dw / 2 - mg, k.y * H0 - dh / 2 - mg, k.x * W0 + dw / 2 + mg, k.y * H0 + dh / 2 + mg];
}
// transición entre dos capas pegadas: se dibujan aparte y se mezclan como las de la pista de Video,
// pero solo dentro del espacio que ocupan (así un círculo en la esquina hace su transición ahí mismo)
function dibujarTransCapaEV(x, p, k, prog, t, W0, H0, principal){
  const antes = t < k.inicio;
  const ra = rectCapaEV(p, W0, H0), rb = rectCapaEV(k, W0, H0); if (!ra || !rb) return;
  const bx = Math.max(0, Math.floor(Math.min(ra[0], rb[0]))), by = Math.max(0, Math.floor(Math.min(ra[1], rb[1])));
  const bw = Math.max(2, Math.min(W0, Math.ceil(Math.max(ra[2], rb[2]))) - bx), bh = Math.max(2, Math.min(H0, Math.ceil(Math.max(ra[3], rb[3]))) - by);
  const finP = (p.ini || 0) + p.dur, iniK = k.ini || 0;
  const A = lienzoCapaTr(0, bw, bh), B = lienzoCapaTr(1, bw, bh);
  const xa = A.getContext('2d'), xb = B.getContext('2d');
  xa.translate(-bx, -by); xb.translate(-bx, -by);
  // el lado que no está «en vivo» usa una foto fija del video (la última de la primera, la primera de la segunda)
  const fa = (EV.medios[p.blob] || {}).tipo === 'video' ? fuenteEV(p.blob, finP, antes) : null;
  const fb = (EV.medios[k.blob] || {}).tipo === 'video' ? fuenteEV(k.blob, iniK, !antes) : null;
  const ba = dibujarUnaCapaEV(xa, p, Math.min(t, k.inicio - 0.001), W0, H0, fa);
  const bb = dibujarUnaCapaEV(xb, k, Math.max(t, k.inicio), W0, H0, fb);
  x.save(); x.translate(bx, by); x.beginPath(); x.rect(0, 0, bw, bh); x.clip();
  EV.trCapaEnCurso = true;
  try { componerTransEV(x, k.trans.tipo, Math.max(0, Math.min(1, prog)), A, B, bw, bh); } finally { EV.trCapaEnCurso = false; }
  x.restore();
  if (principal){ if (antes && ba) marcarCajaCapaEV(x, p, ba, W0, H0); if (!antes && bb) marcarCajaCapaEV(x, k, bb, W0, H0); }
}
function dibujarCapasEV(x, t, W0, H0, principal){
  if (principal) EV.cajasCapa = [];
  // transiciones en curso: pares pegados (p → k) con t dentro de [corte − d/2, corte + d/2]
  const trans = [];
  for (const k of capasEV()){
    if (!transCapaActivaEV(k)) continue;
    const p = pegadaAntesEV(k), d = durTransCapaEV(p, k);
    if (t >= k.inicio - d / 2 && t < k.inicio + d / 2) trans.push({ p, k, prog:(t - (k.inicio - d / 2)) / d });
  }
  const ocultas = new Set(trans.flatMap(v => [v.p.id, v.k.id]));
  const items = [...capasEV().filter(k => capaActivaEV(k, t) && !ocultas.has(k.id)).map(k => ({ linea:k.linea, k })), ...trans.map(v => ({ linea:v.k.linea, tr:v }))]
    .sort((a, b) => a.linea - b.linea);
  for (const it of items){
    if (it.k){ const b = dibujarUnaCapaEV(x, it.k, t, W0, H0); if (b && principal) marcarCajaCapaEV(x, it.k, b, W0, H0); }
    else dibujarTransCapaEV(x, it.tr.p, it.tr.k, it.tr.prog, t, W0, H0, principal);
  }
}

/* ---------- los videos de las capas suenan y avanzan junto con el video ---------- */
// sin clip principal en este momento (pista vacía o ya terminó) se usa un «clip vacío» para que las capas de video sí avancen
{ const antes = sincronizarEV;
  sincronizarEV = function(r, reproduciendo){
    if (!r && capasEV().some(k => k.tipo === 'video' && capaActivaEV(k, EV.t))) r = { c:{ blob:null, ini:0, vel:1 }, i:-1, t0:EV.t, local:0, vacio:true };
    return antes.call(this, r, reproduciendo);
  };
}
{ const antes = verEnEV;
  verEnEV = function(t){
    antes.apply(this, arguments);
    // las capas de video esperan a llegar al punto antes de dibujarse (si no, sale el cuadro anterior)
    if (!EV.play){
      const vids = capasEV().filter(k => k.tipo === 'video' && capaActivaEV(k, EV.t)).map(k => EV.medios[k.blob]).filter(m => m && m.el);
      if (vids.length) Promise.all(vids.map(m => new Promise(ok => { if (m.el.seeking){ m.el.addEventListener('seeked', ok, { once:true }); setTimeout(ok, 800); } else ok(); }))).then(cuadroEV);
    }
  };
}
{ const antes = elementosEnUso;
  elementosEnUso = function(r){
    const out = antes.apply(this, arguments);
    if (!r) return out;
    for (const k of capasEV()){
      if (k.tipo !== 'video' || !capaActivaEV(k, EV.t)) continue;
      const m = EV.medios[k.blob]; if (!m || !m.el) continue;
      // se arma como si fuera un clip para que sincronizarEV calcule: ini + r.local = punto de la capa
      out.push([m.el, { ini:(k.ini || 0) + (EV.t - k.inicio) - r.local, vel:1, vol:k.vol ?? 1, mute:!!k.mute, cam:null }, false]);
    }
    return out;
  };
}

/* ---------- agregar ---------- */
function lineaLibreEV(t, dur, preferida){
  const libre = l => !capasEV().some(k => k.linea === l && k.inicio < t + dur - 0.01 && t < k.inicio + k.dur - 0.01);
  if (preferida != null && libre(preferida)) return preferida;
  for (let l = 0; l < lineasEV(); l++) if (libre(l)) return l;
  EV.p.lineas = lineasEV() + 1; return EV.p.lineas - 1;
}
function nuevaCapaEV(id, m, linea, t){
  const total = totalEV();
  let dur = m.tipo === 'video' ? m.dur : 5;
  if (m.tipo !== 'video' && total > 0) dur = Math.max(1, Math.min(dur, total - t));
  const ancho = m.w && m.h && m.h > m.w * 1.2 ? 0.28 : 0.4;   // las verticales, más angostas
  const l = lineaLibreEV(t, dur, linea);
  const k = { id:nid(), linea:l, blob:id, tipo:m.tipo, nombre:m.nombre || 'Capa', inicio:Math.max(0, t), dur, ini:0, x:0.5, y:0.5, ancho, opac:1, forma:'normal', borde:false, sombra:true, fundido:true, vol:1, mute:false };
  capasEV().push(k); EV.p.lineas = Math.max(EV.p.lineas || 0, l + 1);
  return k;
}
async function agregarCapaDesdeMedioEV(id, linea, t){
  const m = await cargarMedioEV(id);
  if (m.tipo === 'audio') return toast('El audio va en la línea de Música');
  const k = nuevaCapaEV(id, m, linea, t ?? EV.t);
  EV.sel = { tipo:'capa', id:k.id }; guardarProyectoEV(); pintarTodoEV(); tabEV('editar'); verEnEV(k.inicio + 0.05);
  toast('⧉ Quedó encima del video. Muévela y cámbiale el tamaño en la vista previa.');
}
// fotos, videos, PDF y PowerPoint → capas (las páginas van una tras otra en la misma línea)
async function agregarArchivosCapaEV(files, linea, t){
  t = t ?? EV.t; let ultima = null;
  cargando(true);
  try {
    for (const file of files){
      const nombre = (file.name || '').replace(/\.[^.]+$/, '').slice(0, 50);
      if (/\.(pptx|ppsx|potx|pdf|ppt|key)$/i.test(file.name || '') || file.type === 'application/pdf'){
        toast('📑 Leyendo «' + nombre + '»…');
        const paginas = await leerDiapositivas(file, () => {});
        let l = linea;
        for (let i = 0; i < paginas.length; i++){
          const id = nid(); await guardarMedioEV(id, { blob:paginas[i].blob, nombre:nombre + ' · ' + (i + 1), tipo:'imagen' });
          const m = await cargarMedioEV(id), k = nuevaCapaEV(id, m, l, t);
          k.dur = 5; l = k.linea; t = k.inicio + k.dur; ultima = k;
        }
        toast('⧉ ' + paginas.length + ' página' + (paginas.length === 1 ? '' : 's') + ' encima del video, 5 s cada una');
        continue;
      }
      const tipo = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'imagen' : null;
      if (!tipo){ toast('«' + nombre + '» no es foto, video, PDF ni PowerPoint'); continue; }
      const id = nid(); await guardarMedioEV(id, { blob:file, nombre, tipo });
      const m = await cargarMedioEV(id), k = nuevaCapaEV(id, m, linea, t);
      linea = k.linea; t = k.inicio + k.dur; ultima = k;
    }
  } catch (e) { toast('No se pudo agregar: ' + e.message); }
  finally { cargando(false); }
  if (ultima){ EV.sel = { tipo:'capa', id:ultima.id }; guardarProyectoEV(); pintarTodoEV(); tabEV('editar'); verEnEV(ultima.inicio + 0.05); pintarBibliotecaEV(); }
}
let destinoCapaEV = null;
function elegirArchivoCapaEV(linea){ destinoCapaEV = { linea, t:EV.t }; $('evArchivoCapa').click(); }

/* ---------- línea de tiempo: las líneas de capas van arriba del video ---------- */
function pintarCapasLineaEV(){
  const box = $('evCapas'); if (!box) return;
  const total = totalEV(), ancho = Math.max(600, (total + 8) * EV.pps), n = lineasEV();
  // proyectos viejos con capas encimadas en la misma línea: se acomodan una vez
  const encimadas = [...new Set(capasEV().map(k => k.linea))].some(l => enLineaEV(l).some((k, i, arr) => i && k.inicio < arr[i - 1].inicio + arr[i - 1].dur - 1e-3));
  if (encimadas){ desencimarEV(); guardarProyectoEV(false); }
  // la selección de capas: una (EV.sel) o varias (EV.selCapas)
  if (!EV.sel || EV.sel.tipo !== 'capa') EV.selCapas = new Set();
  else if (!EV.selCapas || !EV.selCapas.has(EV.sel.id)) EV.selCapas = new Set([EV.sel.id]);
  EV.selCapas = new Set([...EV.selCapas].filter(id => capasEV().some(k => k.id === id)));
  const marcadasEV = EV.selCapas;
  let h = `<div class="evPista evPistaMasLinea" style="width:${90 + ancho}px"><div class="evCapaEtq ancha"><button class="evMasLinea" id="evMasLinea" title="Agrega una línea encima del video para poner fotos, videos, PDF o diapositivas encimadas">＋ Agregar línea</button></div></div>`;
  for (let l = n - 1; l >= 0; l--){
    const items = capasEV().filter(k => k.linea === l);
    h += `<div class="evPista evPistaCapa" data-linea="${l}" style="width:${90 + ancho}px">
      <div class="evCapaEtq"><span>Capa ${l + 1}</span><button class="evCapaMas" data-mas="${l}" title="Poner una foto, video, PDF o PowerPoint en la capa ${l + 1}" aria-label="Agregar a la capa ${l + 1}">＋</button>${!items.length ? `<button class="evCapaMas" data-quitar="${l}" title="Quitar esta línea vacía" aria-label="Quitar la capa ${l + 1}">✕</button>` : ''}</div>
      ${items.map(k => { const m = EV.medios[k.blob] || {}, sel = marcadasEV.has(k.id);
        return `<div class="capaEv${sel ? ' sel' : ''}${total && k.inicio + k.dur > total + 0.05 ? ' pasa' : ''}" data-id="${k.id}" style="left:${90 + k.inicio * EV.pps}px;width:${Math.max(8, k.dur * EV.pps - 2)}px;background-image:url('${m.thumb || ''}')" title="${esc(k.nombre)} · ${fmtT(k.dur)}"><span class="asaEv izq" data-asa="izq"></span><b>⧉ ${esc(k.nombre)}</b><small>${fmtT(k.dur)}${k.tipo === 'video' && k.mute ? ' · 🔇' : ''}</small><span class="asaEv der" data-asa="der"></span></div>`; }).join('')}
      ${!items.length ? `<span class="evCapaVacia" style="left:${100 + EV.t * EV.pps}px">Arrastra aquí una foto, video o PDF · o toca ＋</span>` : ''}
    </div>`;
  }
  box.innerHTML = h;
  const faltan = [...new Set(capasEV().filter(k => !EV.medios[k.blob]).map(k => k.blob))];
  if (faltan.length && !pintarCapasLineaEV._cargando){
    pintarCapasLineaEV._cargando = true;
    Promise.all(faltan.map(id => cargarMedioEV(id).catch(() => null))).then(() => { pintarCapasLineaEV._cargando = false; pintarCapasLineaEV(); if (!EV.play) cuadroEV(); });
  }
  // la línea de tiempo crece con las capas (hasta casi la mitad de la pantalla); en celular se queda como está
  const lin = $('evLinea');
  if (lin && !matchMedia('(max-width: 820px)').matches) lin.style.height = Math.round(Math.min(innerHeight * 0.46, 210 + 30 + 46 * n)) + 'px';
  $('evMasLinea').onpointerdown = e => e.stopPropagation();
  $('evMasLinea').onclick = () => { EV.p.lineas = lineasEV() + 1; guardarProyectoEV(); pintarLineaEV(); toast('Línea nueva arriba: toca su ＋ o arrastra ahí una foto, video o PDF'); };
  box.querySelectorAll('[data-mas]').forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.onclick = () => elegirArchivoCapaEV(+b.dataset.mas); });
  box.querySelectorAll('[data-quitar]').forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.onclick = () => {
    const l = +b.dataset.quitar; capasEV().forEach(k => { if (k.linea > l) k.linea--; }); EV.p.lineas = Math.max(0, lineasEV() - 1); guardarProyectoEV(); pintarLineaEV(); }; });
  // soltar archivos o algo de «Mis archivos» sobre una línea
  box.querySelectorAll('.evPistaCapa').forEach(row => {
    row.ondragover = e => { e.preventDefault(); e.stopPropagation(); row.classList.add('soltar'); };
    row.ondragleave = () => row.classList.remove('soltar');
    row.ondrop = e => {
      e.preventDefault(); e.stopPropagation(); row.classList.remove('soltar');
      const r = $('evLinea').getBoundingClientRect(), t = Math.max(0, (e.clientX - r.left + $('evLinea').scrollLeft - 90) / EV.pps), l = +row.dataset.linea;
      const idMedio = e.dataTransfer.getData('text/x-medio-ev');
      if (idMedio) agregarCapaDesdeMedioEV(idMedio, l, t);
      else if (e.dataTransfer.files.length) agregarArchivosCapaEV([...e.dataTransfer.files], l, t);
    };
  });
  // capas: tocar = elegir (Ctrl/⌘ + clic suma o quita, Mayús + clic elige un rango); arrastrar = mover
  // (varias juntas si están elegidas); orillas = recortar. En una misma línea nunca se enciman.
  box.querySelectorAll('.capaEv').forEach(el => el.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); if (EV.play) reproducirEV(false);
    const k = capasEV().find(x => x.id === el.dataset.id); if (!k) return;
    const asa = e.target.dataset.asa, x0 = e.clientX, i0 = k.inicio, d0 = k.dur, s0 = k.ini || 0, max = k.tipo === 'video' ? ((EV.medios[k.blob] || {}).dur || 9999) : 9999;
    const sumar = e.ctrlKey || e.metaKey, rango = e.shiftKey;
    if (sumar || rango){
      const set = new Set(EV.selCapas);
      if (rango && EV.sel && EV.sel.tipo === 'capa'){
        const a = capasEV().find(x => x.id === EV.sel.id);
        if (a && a.linea === k.linea){ const [p, q] = [Math.min(a.inicio, k.inicio), Math.max(a.inicio, k.inicio)]; capasEV().filter(x => x.linea === k.linea && x.inicio >= p - 1e-6 && x.inicio <= q + 1e-6).forEach(x => set.add(x.id)); }
        else set.add(k.id);
      } else if (set.has(k.id)) set.delete(k.id); else set.add(k.id);
      const prin = set.has(k.id) ? k.id : [...set][0];
      EV.selCapas = set; EV.sel = prin ? { tipo:'capa', id:prin } : null;
      pintarLineaEV(); pintarInspectorEV(); tabEV('editar'); cuadroEV(); return;
    }
    const enGrupo = EV.selCapas && EV.selCapas.size > 1 && EV.selCapas.has(k.id) && !asa;
    if (!enGrupo){ EV.selCapas = new Set([k.id]); }
    EV.sel = { tipo:'capa', id:k.id };
    document.querySelectorAll('.clipEv, .textoEv, .musicaEv').forEach(x => x.classList.remove('sel'));
    document.querySelectorAll('.capaEv').forEach(x => x.classList.toggle('sel', EV.selCapas.has(x.dataset.id)));
    const grupo = enGrupo ? capasEV().filter(x => EV.selCapas.has(x.id)) : [k];
    const ids = new Set(grupo.map(x => x.id)), base = new Map(grupo.map(x => [x.id, x.inicio]));
    let movido = false;
    const mover = ev => {
      const dx = (ev.clientX - x0) / EV.pps; if (Math.abs(ev.clientX - x0) > 3) movido = true; if (!movido) return;
      if (asa === 'der'){ const sig = siguienteEnLineaEV(k), tope = sig ? sig.inicio - k.inicio : 9999; k.dur = Math.max(0.3, Math.min(max - (k.ini || 0), tope, d0 + dx)); }
      else if (asa === 'izq'){
        const ant = anteriorEnLineaEV(k, i0), piso = ant ? ant.inicio + ant.dur : 0;
        const d = Math.max(piso - i0, Math.min(d0 - 0.3, dx)), dd = k.tipo === 'video' ? Math.max(-s0, d) : d;
        k.inicio = i0 + dd; k.dur = d0 - dd; if (k.tipo === 'video') k.ini = s0 + dd;
      }
      else if (enGrupo){ const d = limitarGrupoEV(grupo, ids, base, dx); grupo.forEach(x => x.inicio = base.get(x.id) + d); }
      else {
        const fila = document.elementFromPoint(ev.clientX, ev.clientY), row = fila && fila.closest('.evPistaCapa');
        if (row) k.linea = +row.dataset.linea;
        k.inicio = huecoLibreEV(k.linea, k.dur, Math.max(0, i0 + dx), ids);   // el hueco libre más cercano (puede brincar a otra)
      }
      pintarLineaEV(); verEnEV(asa === 'der' ? k.inicio + k.dur - 0.01 : k.inicio + 0.01);
    };
    const fin = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fin);
      if (!movido){ if (enGrupo){ EV.selCapas = new Set([k.id]); } if (!capaActivaEV(k, EV.t)) verEnEV(k.inicio + 0.05); tabEV('editar'); }
      guardarProyectoEV(); pintarTodoEV(); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fin);
  });
  // tocar el nombre de la línea elige todas sus capas
  box.querySelectorAll('.evPistaCapa').forEach(row => { const sp = row.querySelector('.evCapaEtq span'); if (!sp) return;
    sp.title = 'Elegir todas las capas de esta línea'; sp.style.cursor = 'pointer';
    sp.onpointerdown = e => e.stopPropagation();
    sp.onclick = () => { const l = +row.dataset.linea, todas = capasEV().filter(x => x.linea === l); if (!todas.length) return;
      EV.selCapas = new Set(todas.map(x => x.id)); EV.sel = { tipo:'capa', id:todas[0].id }; pintarLineaEV(); pintarInspectorEV(); tabEV('editar'); cuadroEV(); };
  });
}

/* ---------- en una misma línea no se enciman ---------- */
const enLineaEV = (l, excluir) => capasEV().filter(o => o.linea === l && !(excluir && excluir.has(o.id))).sort((a, b) => a.inicio - b.inicio);
function siguienteEnLineaEV(k){ return enLineaEV(k.linea).filter(o => o !== k && o.inicio >= k.inicio + 1e-6).sort((a, b) => a.inicio - b.inicio)[0] || null; }
function anteriorEnLineaEV(k, desde){ return enLineaEV(k.linea).filter(o => o !== k && o.inicio + o.dur <= (desde ?? k.inicio) + 1e-6).sort((a, b) => b.inicio + b.dur - (a.inicio + a.dur))[0] || null; }
// el lugar libre más cercano a «deseado» donde cabe algo de «dur» segundos
function huecoLibreEV(linea, dur, deseado, excluir){
  let pos = 0; const huecos = [];
  for (const o of enLineaEV(linea, excluir)){ if (o.inicio - pos >= dur - 1e-6) huecos.push([pos, o.inicio - dur]); pos = Math.max(pos, o.inicio + o.dur); }
  huecos.push([pos, Infinity]);
  let mejor = pos, dist = Infinity;
  for (const [a, b] of huecos){ const x = Math.min(Math.max(deseado, a), b), d = Math.abs(x - deseado); if (d < dist){ dist = d; mejor = x; } }
  return Math.max(0, mejor);
}
// cuánto se puede mover un grupo sin chocar con las demás de su línea
function limitarGrupoEV(grupo, ids, base, dx){
  let lo = -Infinity, hi = Infinity;
  for (const g of grupo){
    const i0 = base.get(g.id), e0 = i0 + g.dur; lo = Math.max(lo, -i0);
    for (const o of enLineaEV(g.linea, ids)){
      if (o.inicio >= e0 - 1e-6) hi = Math.min(hi, o.inicio - e0);
      else if (o.inicio + o.dur <= i0 + 1e-6) lo = Math.max(lo, o.inicio + o.dur - i0);
    }
  }
  return Math.max(lo, Math.min(hi, dx));
}
// red de seguridad: si algo quedó encimado en una línea, lo de después se recorre a la derecha
function desencimarEV(){
  const lineas = new Set(capasEV().map(k => k.linea));
  for (const l of lineas){ let fin = 0; for (const k of enLineaEV(l)){ if (k.inicio < fin - 1e-3) k.inicio = fin; fin = k.inicio + k.dur; } }
}
{ const antes = guardarProyectoEV;
  guardarProyectoEV = function(){ try { if (EV.p && EV.p.capas && EV.p.capas.length) desencimarEV(); } catch (e) {} return antes.apply(this, arguments); };
}
{ const antes = pintarLineaEV;
  pintarLineaEV = function(){
    antes.apply(this, arguments);
    pintarCapasLineaEV();
    const cab = $('evCabezal'); if (cab) cab.style.height = $('evLinea').scrollHeight + 'px';
  };
}

/* ---------- inspector (pestaña Editar) ---------- */
{ const antes = pintarInspectorEV;
  pintarInspectorEV = function(){
    const k = capaSel(), box = $('evInspector');
    if (!k || !box) return antes.apply(this, arguments);
    const total = totalEV(), n = lineasEV(), video = k.tipo === 'video', pct = v => Math.round(v * 100);
    const POS = [['↖', 0.22, 0.22], ['↑', 0.5, 0.2], ['↗', 0.78, 0.22], ['←', 0.22, 0.5], ['•', 0.5, 0.5], ['→', 0.78, 0.5], ['↙', 0.22, 0.78], ['↓', 0.5, 0.8], ['↘', 0.78, 0.78]];
    box.innerHTML = `<h4>⧉ Capa encima del video</h4>
      <p class="hint">Arrástrala en la vista previa para moverla; jala el cuadrito blanco de la esquina para cambiar su tamaño.</p>
      ${total && k.inicio + k.dur > total + 0.05 ? `<p class="hint evAvisoCapa">⚠ Esta capa sigue después del final del video (${fmtT(total)}): esa parte no sale.</p>` : ''}
      <label class="fila"><span>Nombre</span><input class="buscador" data-k="nombre" value="${esc(k.nombre)}"></label>
      <label class="fila"><span>Aparece en</span><input type="number" step="0.1" min="0" data-k="inicio" value="${k.inicio.toFixed(1)}"> s</label>
      <label class="fila"><span>Dura</span><input type="number" step="0.1" min="0.3" data-k="dur" value="${k.dur.toFixed(1)}"> s</label>
      <button class="bigbtn" id="evCapaAqui">⏱ Que aparezca donde está la línea roja (${fmtT(EV.t)})</button>
      <label class="fila"><span>Tamaño</span><input type="range" min="5" max="100" step="1" data-k="ancho" value="${pct(k.ancho)}" aria-label="Tamaño de la capa"></label>
      <div class="fila"><span>Posición</span><div class="evPosCapa">${POS.map(([s, x, y]) => `<button data-pos="${x},${y}" title="Mover aquí" aria-label="Mover a ${s}">${s}</button>`).join('')}</div></div>
      <button class="bigbtn" id="evCapaLlena">⛶ Que cubra toda la pantalla</button>
      <label class="fila"><span>Transparencia</span><input type="range" min="0.1" max="1" step="0.05" data-k="opac" value="${k.opac ?? 1}" aria-label="Qué tanto se ve"></label>
      <div class="evFormaCapa"><span>Forma</span>${botonesFormaEV(k.forma || 'normal', 'data-forma')}</div>
      <button class="bigbtn" id="evCapaBurbuja">⭕ Como burbuja en la esquina (círculo con borde)</button>
      <label class="fila"><span>Recorte</span><select data-k="recorte">${Object.entries(RECORTES_EV).map(([v, n]) => `<option value="${v}"${(k.recorte || 'original') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="evEncuadre">
        <span class="evEncTit">Lo que se ve adentro</span>
        <button class="bigbtn" id="evCapaCara">🙂 Enfocar mi cara</button>
        ${video ? `<label class="filaCheck"><input type="checkbox" id="evCapaSeguir"${k.seguir ? ' checked' : ''}> Seguir mi cara si me muevo</label>` : ''}
        <p class="hint evCaraAviso" aria-live="polite"></p>
        <label class="fila"><span>Acercar</span><input type="range" min="1" max="4" step="0.05" data-k="zoom" value="${k.zoom || 1}" aria-label="Acercar lo de adentro"></label>
        <label class="fila"><span>Izq. ↔ der.</span><input type="range" min="-0.5" max="0.5" step="0.01" data-k="mx" value="${-(k.mx || 0)}" aria-label="Mover lo de adentro a la izquierda o derecha"${k.seguir ? ' disabled' : ''}></label>
        <label class="fila"><span>Arriba ↕ abajo</span><input type="range" min="-0.5" max="0.5" step="0.01" data-k="my" value="${-(k.my || 0)}" aria-label="Mover lo de adentro arriba o abajo"${k.seguir ? ' disabled' : ''}></label>
        <div class="fila evBotonesCapa"><button class="pb${EV.encuadre ? ' on' : ''}" id="evCapaEncuadre" aria-pressed="${!!EV.encuadre}" title="Arrastra dentro de la forma para acomodar lo de adentro; la rueda del mouse acerca o aleja">✋ Acomodar con el mouse</button><button class="pb" id="evCapaCentrar">↺ Centrar</button></div>
      </div>
      <label class="filaCheck"><input type="checkbox" data-k="borde"${k.borde ? ' checked' : ''}> Borde <input type="color" data-k="colorBorde" value="${k.colorBorde || '#ffffff'}" aria-label="Color del borde" class="evColorBorde"></label>
      <label class="filaCheck"><input type="checkbox" data-k="sombra"${k.sombra ? ' checked' : ''}> Sombra</label>
      <label class="filaCheck"><input type="checkbox" data-k="fundido"${k.fundido ? ' checked' : ''}> Aparecer y desaparecer suave</label>
      ${video ? `<label class="fila"><span>Volumen</span><input type="range" min="0" max="2" step="0.05" data-k="vol" value="${k.vol ?? 1}"></label>
      <label class="filaCheck"><input type="checkbox" data-k="mute"${k.mute ? ' checked' : ''}> Silenciar este video</label>` : ''}
      <label class="fila"><span>Línea</span><select data-k="linea">${Array.from({ length:n }, (_, i) => `<option value="${i}"${i === k.linea ? ' selected' : ''}>Capa ${i + 1}${i === n - 1 ? ' (hasta arriba)' : i === 0 ? ' (la más baja)' : ''}</option>`).join('')}</select></label>
      <div class="fila evBotonesCapa"><button class="pb" id="evCapaDup">⧉ Duplicar</button><button class="pb" id="evCapaBorrar">🗑 Quitar</button></div>`;
    const repintar = () => { cuadroEV(); };
    box.querySelectorAll('[data-k]').forEach(inp => {
      const ap = () => {
        const p = inp.dataset.k;
        if (inp.type === 'checkbox') k[p] = inp.checked;
        else if (p === 'nombre' || p === 'forma' || p === 'recorte' || p === 'colorBorde'){ k[p] = inp.value; if (p === 'colorBorde') k.borde = true; }
        else if (p === 'ancho') k.ancho = +inp.value / 100;
        else if (p === 'linea') k.linea = +inp.value;
        else if (p === 'inicio') k.inicio = Math.max(0, +inp.value || 0);
        else if (p === 'dur') k.dur = Math.max(0.3, +inp.value || 0.3);
        else if (p === 'mx' || p === 'my') k[p] = -(+inp.value);   // deslizar a la derecha = ver más de la derecha
        else k[p] = +inp.value;
        if (p === 'inicio' || p === 'dur' || p === 'linea' || p === 'nombre') pintarLineaEV();
        if (p === 'vol' || p === 'mute') sincronizarEV(clipEnEV(EV.t), EV.play);
        repintar();
      };
      inp.oninput = ap; inp.onchange = () => { ap(); guardarProyectoEV(); if (inp.dataset.k === 'inicio' || inp.dataset.k === 'dur') pintarInspectorEV(); };
      inp.addEventListener('keydown', e => e.stopPropagation());
    });
    box.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.pos.split(',').map(Number); k.x = x; k.y = y; guardarProyectoEV(); repintar(); });
    box.querySelectorAll('[data-forma]').forEach(bt => bt.onclick = () => {
      k.forma = bt.dataset.forma;
      // las formas «redondas» se ven mejor con el video recortado en cuadrado
      if (FORMA_CUADRADA_EV.has(k.forma) && (!k.recorte || k.recorte === 'original')) k.recorte = 'cuadrado';
      if (!FORMA_CUADRADA_EV.has(k.forma) && k.recorte === 'cuadrado' && k.forma !== 'pildora') k.recorte = 'original';
      guardarProyectoEV(); pintarInspectorEV(); repintar();
    });
    $('evCapaBurbuja').onclick = () => { const cv = $('evLienzo'), lado = 0.3 * Math.min(cv.width, cv.height) / cv.width; Object.assign(k, { forma:'circulo', recorte:'cuadrado', ancho:lado, x:1 - lado / 2 - 0.03, y:1 - (lado * cv.width / cv.height) / 2 - 0.05, borde:true, colorBorde:k.colorBorde || '#ffffff', sombra:true }); guardarProyectoEV(); pintarInspectorEV(); repintar(); };
    $('evCapaCara').onclick = async () => { const b = $('evCapaCara'); b.disabled = true; const seg = $('evCapaSeguir') ? $('evCapaSeguir').checked : false; const ok = await enfocarCaraEV(k, seg); b.disabled = false; if (ok){ const aviso = document.querySelector('.evCaraAviso').textContent; pintarInspectorEV(); avisoCaraEV(aviso); } };
    if ($('evCapaSeguir')) $('evCapaSeguir').onchange = async () => {
      if ($('evCapaSeguir').checked){ $('evCapaSeguir').disabled = true; const ok = await enfocarCaraEV(k, true); const aviso = document.querySelector('.evCaraAviso').textContent; if (!ok) k.seguir = false; pintarInspectorEV(); avisoCaraEV(aviso); }
      else { k.seguir = false; guardarProyectoEV(); pintarInspectorEV(); cuadroEV(); }
    };
    $('evCapaEncuadre').onclick = () => { EV.encuadre = !EV.encuadre; pintarInspectorEV(); if (EV.encuadre) toast('✋ Arrastra dentro de la forma para acomodar; la rueda del mouse acerca o aleja. Toca otra vez el botón para terminar.'); };
    $('evCapaCentrar').onclick = () => { k.mx = 0; k.my = 0; k.zoom = 1; k.seguir = false; guardarProyectoEV(); pintarInspectorEV(); repintar(); };
    $('evCapaLlena').onclick = () => { const m = EV.medios[k.blob] || {}, cv = $('evLienzo'); k.x = 0.5; k.y = 0.5; k.recorte = 'original'; k.zoom = 1; k.ancho = m.w && m.h ? Math.max(1, (cv.height / cv.width) * (m.w / m.h)) : 1; k.forma = 'normal'; k.borde = false; k.sombra = false; guardarProyectoEV(); pintarInspectorEV(); repintar(); };
    $('evCapaAqui').onclick = () => { k.inicio = EV.t; guardarProyectoEV(); pintarLineaEV(); pintarInspectorEV(); verEnEV(EV.t); };
    $('evCapaDup').onclick = () => { const c = { ...k, id:nid(), inicio:k.inicio + k.dur }; c.linea = lineaLibreEV(c.inicio, c.dur, k.linea); capasEV().push(c); EV.sel = { tipo:'capa', id:c.id }; guardarProyectoEV(); pintarTodoEV(); };
    $('evCapaBorrar').onclick = () => borrarSelEV();
  };
}
{ const antes = borrarSelEV;
  borrarSelEV = function(){
    const k = capaSel(); if (!k) return antes.apply(this, arguments);
    EV.p.capas = capasEV().filter(x => x.id !== k.id); EV.sel = null; guardarProyectoEV(); pintarTodoEV();
  };
}
// «Dividir» con una capa elegida la parte en dos en la línea roja
{ const antes = dividirEV;
  dividirEV = function(){
    const k = capaSel(); if (!k) return antes.apply(this, arguments);
    const d = EV.t - k.inicio; if (d < 0.2 || k.dur - d < 0.2) return toast('Pon la línea roja dentro de la capa para dividirla');
    const b = { ...k, id:nid(), inicio:EV.t, dur:k.dur - d, ini:(k.ini || 0) + (k.tipo === 'video' ? d : 0) };
    k.dur = d; capasEV().push(b); EV.sel = { tipo:'capa', id:b.id }; guardarProyectoEV(); pintarTodoEV(); toast('✂ Capa dividida');
  };
}

/* ---------- vista previa: mover y cambiar el tamaño con el mouse o el dedo ---------- */
(function(){
  const cv = $('evLienzo'); if (!cv) return;
  const punto = e => { const b = cv.getBoundingClientRect(); return { b, X:(e.clientX - b.left) / b.width * cv.width, Y:(e.clientY - b.top) / b.height * cv.height }; };
  const encima = (X, Y) => (EV.cajasCapa || []).slice().reverse().find(c => X >= c.x0 && X <= c.x1 && Y >= c.y0 && Y <= c.y1);
  const enTexto = (X, Y) => (EV.cajasTexto || []).some(c => X >= c.x0 && X <= c.x1 && Y >= c.y0 && Y <= c.y1);
  const esquina = (c, X, Y, b) => { const g = Math.max(14 * cv.width / b.width, Math.min(cv.width, cv.height) * 0.025); return Math.abs(X - c.x1) < g && Math.abs(Y - c.y1) < g; };
  cv.addEventListener('pointerdown', e => {
    const { b, X, Y } = punto(e);
    const sel = capaSel(), cajaSel = sel && (EV.cajasCapa || []).find(c => c.id === sel.id);
    const redim = cajaSel && esquina(cajaSel, X, Y, b);
    if (!redim && enTexto(X, Y)) return;           // los textos están al frente
    const caja = redim ? cajaSel : encima(X, Y); if (!caja) return;
    const k = capasEV().find(x => x.id === caja.id); if (!k) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (EV.play) reproducirEV(false);
    if (!sel || sel.id !== k.id){ EV.sel = { tipo:'capa', id:k.id }; pintarLineaEV(); tabEV('editar'); cuadroEV(); }
    cv.setPointerCapture(e.pointerId);
    const x0 = k.x, y0 = k.y, px = X, py = Y; let movido = false;
    // modo «acomodar lo de adentro»: arrastrar mueve lo que se ve dentro de la forma, no la capa
    const enc = !redim && EV.encuadre && sel && sel.id === k.id;
    const m = EV.medios[k.blob] || {}, dwC = caja.x1 - caja.x0, dhC = caja.y1 - caja.y0;
    const e0 = enc && m.w ? encuadreCapaEV(k, m, dwC, dhC, EV.t - k.inicio) : null;
    if (enc && k.seguir){ k.seguir = false; toast('Dejé de seguir tu cara para que lo acomodes a mano'); }
    const mover = ev => {
      const p = punto(ev); if (Math.hypot(p.X - px, p.Y - py) > 3) movido = true; if (!movido) return;
      if (e0){ k.mx = e0.mx + (p.X - px) / e0.iw; k.my = e0.my + (p.Y - py) / e0.ih; const e = encuadreCapaEV(k, m, dwC, dhC, EV.t - k.inicio); k.mx = e.mx; k.my = e.my; }
      else if (redim) k.ancho = Math.max(0.04, Math.min(2, 2 * Math.abs(p.X - k.x * cv.width) / cv.width));
      else {
        let nx = x0 + (p.X - px) / cv.width, ny = y0 + (p.Y - py) / cv.height;
        if (Math.abs(nx - 0.5) < 0.015) nx = 0.5; if (Math.abs(ny - 0.5) < 0.015) ny = 0.5;   // se pega al centro
        k.x = Math.max(-0.2, Math.min(1.2, nx)); k.y = Math.max(-0.2, Math.min(1.2, ny));
      }
      cuadroEV();
    };
    const fin = () => { cv.removeEventListener('pointermove', mover); cv.removeEventListener('pointerup', fin); if (movido){ guardarProyectoEV(); pintarInspectorEV(); } };
    cv.addEventListener('pointermove', mover); cv.addEventListener('pointerup', fin);
  }, true);
  cv.addEventListener('wheel', e => {
    const sel = capaSel(); if (!sel) return;
    const { X, Y } = punto(e), c = (EV.cajasCapa || []).find(q => q.id === sel.id);
    if (!c || X < c.x0 || X > c.x1 || Y < c.y0 || Y > c.y1) return;
    e.preventDefault();
    sel.zoom = Math.max(1, Math.min(4, (sel.zoom || 1) * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
    cuadroEV(); clearTimeout(cv._tz); cv._tz = setTimeout(() => { guardarProyectoEV(); pintarInspectorEV(); }, 400);
  }, { passive:false });
  cv.addEventListener('dblclick', e => {
    const sel = capaSel(); if (!sel) return;
    const { X, Y } = punto(e), c = (EV.cajasCapa || []).find(q => q.id === sel.id);
    if (!c || X < c.x0 || X > c.x1 || Y < c.y0 || Y > c.y1) return;
    EV.encuadre = !EV.encuadre; pintarInspectorEV(); toast(EV.encuadre ? '✋ Ahora arrastrar acomoda lo de adentro (doble clic para terminar)' : 'Listo: arrastrar vuelve a mover la capa');
  });
  cv.addEventListener('pointermove', e => {
    if (e.buttons) return;
    const { b, X, Y } = punto(e), sel = capaSel(), cs = sel && (EV.cajasCapa || []).find(c => c.id === sel.id);
    if (cs && esquina(cs, X, Y, b)) cv.style.cursor = 'nwse-resize';
    else if (EV.encuadre && cs && X >= cs.x0 && X <= cs.x1 && Y >= cs.y0 && Y <= cs.y1) cv.style.cursor = 'grab';
    else if (!enTexto(X, Y) && encima(X, Y)) cv.style.cursor = 'move';
  });
})();

/* ---------- arranque: línea de capas, botón en «Subir» y «Encima» en Mis archivos ---------- */
(function(){
  const pv = $('evPistaVideo'); if (!pv || $('evCapas')) return;
  const box = document.createElement('div'); box.id = 'evCapas'; pv.before(box);
  const inp = document.createElement('input'); inp.type = 'file'; inp.id = 'evArchivoCapa'; inp.multiple = true; inp.hidden = true;
  inp.accept = 'image/*,video/*,.pdf,application/pdf,.pptx,.ppsx';
  inp.onchange = async () => { const f = [...inp.files]; inp.value = ''; const d = destinoCapaEV || { linea:null, t:EV.t }; destinoCapaEV = null; if (f.length) await agregarArchivosCapaEV(f, d.linea, d.t); };
  document.body.appendChild(inp);
  const subir = $('evSubirBtn');
  if (subir){ const b = document.createElement('button'); b.className = 'bigbtn'; b.id = 'evSubirCapa'; b.innerHTML = '⧉ Poner <b>encima</b> del video (foto, video, PDF o PowerPoint)'; b.title = 'Se agrega en una línea encima del video, donde está la línea roja'; b.onclick = () => elegirArchivoCapaEV(null); subir.after(b); }
})();
{ const antes = pintarBibliotecaEV;
  pintarBibliotecaEV = async function(){
    await antes.apply(this, arguments);
    document.querySelectorAll('#evBiblio .evMedio').forEach(x => {
      const m = EV.medios[x.dataset.id] || {}; if (m.tipo === 'audio' || x.querySelector('.evEncima')) return;
      x.draggable = true; x.ondragstart = e => e.dataTransfer.setData('text/x-medio-ev', x.dataset.id);
      const b = document.createElement('i'); b.className = 'evEncima'; b.textContent = '⧉ Encima'; b.title = 'Poner encima del video donde está la línea roja';
      b.onclick = e => { e.stopPropagation(); agregarCapaDesdeMedioEV(x.dataset.id, null, EV.t); };
      x.appendChild(b);
    });
  };
}
