/* Estudio de video del Diseñador: se carga desde js/app.js cuando se abre */
/* =========================================================
   ESTUDIO DE VIDEO
   - Grabar: pantalla, cámara, pantalla + cámara (burbuja editable) o tu presentación + cámara.
   - Subir videos, imágenes y música. Usar las páginas de tu diseño como diapositivas.
   - Línea de tiempo: recortar, dividir, reordenar, velocidad, volumen, textos encima, música de fondo.
   - Exportar a MP4 (o WebM si el navegador no puede MP4).
   Todo se guarda en este navegador (IndexedDB), así no se pierde al recargar.
   ========================================================= */
const FORMATOS_EV = { '16:9':[1280, 720], '9:16':[720, 1280], '1:1':[1080, 1080], '4:5':[1080, 1350] };
const EV = {
  p:{ formato:'16:9', clips:[], textos:[], musica:null, nombre:'Mi video' },
  sel:null, t:0, play:false, pps:40, medios:{}, hist:[], hi:-1, ctx:null, master:null, recDest:null, exportando:false
};
const nid = () => 'v' + Math.random().toString(36).slice(2, 10);
const fmtT = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };

/* ---------- guardar en el navegador (IndexedDB) ---------- */
let dbEV = null;
function abrirDBEV(){
  if (dbEV) return Promise.resolve(dbEV);
  return new Promise((ok, mal) => {
    const r = indexedDB.open('disenador_video', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('medios')) d.createObjectStore('medios'); if (!d.objectStoreNames.contains('estado')) d.createObjectStore('estado'); };
    r.onsuccess = () => { dbEV = r.result; ok(dbEV); }; r.onerror = () => mal(r.error);
  });
}
async function dbEVop(store, modo, fn){
  const d = await abrirDBEV();
  return new Promise((ok, mal) => { const tx = d.transaction(store, modo), st = tx.objectStore(store), r = fn(st); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => mal(tx.error); });
}
const guardarMedioEV = (id, datos) => dbEVop('medios', 'readwrite', st => st.put(datos, id));
const leerMedioEV = id => dbEVop('medios', 'readonly', st => st.get(id));
const borrarMedioEV = id => dbEVop('medios', 'readwrite', st => st.delete(id));
const listarMediosEV = () => dbEVop('medios', 'readonly', st => st.getAllKeys());
let tGuardarEV = null;
function guardarProyectoEV(conHistorial = true){
  if (conHistorial){
    const j = JSON.stringify(EV.p);
    if (EV.hist[EV.hi] !== j){ EV.hist = EV.hist.slice(0, EV.hi + 1); EV.hist.push(j); if (EV.hist.length > 60) EV.hist.shift(); EV.hi = EV.hist.length - 1; }
  }
  clearTimeout(tGuardarEV);
  tGuardarEV = setTimeout(() => dbEVop('estado', 'readwrite', st => st.put(JSON.stringify(EV.p), 'proyecto')).catch(() => {}), 500);
  clearTimeout(tSnapEV); tSnapEV = setTimeout(() => { if (!EV.play && !EV.exportando) prepararSnapsEV(); }, 700);
}
function deshacerEV(d){
  const i = EV.hi + d; if (i < 0 || i >= EV.hist.length) return;
  EV.hi = i; EV.p = JSON.parse(EV.hist[i]); EV.sel = null; guardarProyectoEV(false); pintarTodoEV();
}

/* ---------- medios (videos, imágenes, audios) ---------- */
// duración real de los videos grabados (Chrome a veces dice «Infinity»)
function duracionReal(el){
  return new Promise(ok => {
    if (isFinite(el.duration) && el.duration > 0) return ok(el.duration);
    const fin = () => { el.removeEventListener('durationchange', ver); el.currentTime = 0; ok(isFinite(el.duration) ? el.duration : 0); };
    const ver = () => { if (isFinite(el.duration)) fin(); };
    el.addEventListener('durationchange', ver); el.currentTime = 1e101; setTimeout(fin, 4000);
  });
}
async function cargarMedioEV(id){
  if (EV.medios[id]) return EV.medios[id].listo;
  const m = EV.medios[id] = {};
  m.listo = (async () => {
    const d = await leerMedioEV(id); if (!d) throw new Error('falta');
    m.tipo = d.tipo; m.nombre = d.nombre; m.plantilla = !!d.plantilla; m.url = URL.createObjectURL(d.blob);
    if (d.tipo === 'imagen'){
      m.el = new Image(); m.el.src = m.url; await m.el.decode().catch(() => {}); m.w = m.el.naturalWidth; m.h = m.el.naturalHeight; m.dur = 5;
      m.thumb = miniEV(m.el, m.w, m.h);
    } else {
      const v = document.createElement(d.tipo === 'audio' ? 'audio' : 'video');
      v.preload = 'auto'; v.playsInline = true; v.src = m.url; v.crossOrigin = 'anonymous';
      await new Promise(ok => { v.onloadedmetadata = ok; v.onerror = ok; setTimeout(ok, 6000); });
      m.el = v; m.w = v.videoWidth || 0; m.h = v.videoHeight || 0;
      m.dur = d.dur || await duracionReal(v);
      if (d.tipo === 'video'){
        await buscarEV(v, Math.min(1, m.dur / 3));
        m.thumb = miniEV(v, m.w, m.h);
      }
      conectarAudioEV(v);
    }
    return m;
  })();
  return m.listo;
}
function miniEV(el, w, h){ try { const c = document.createElement('canvas'), k = 90 / Math.max(1, h || 90); c.width = Math.max(1, Math.round((w || 160) * k)); c.height = 90; c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); } catch (e) { return ''; } }
function buscarEV(v, t){
  return new Promise(ok => {
    if (Math.abs(v.currentTime - t) < 0.02 && v.readyState >= 2) return ok();
    const listo = () => { v.removeEventListener('seeked', listo); clearTimeout(tm); ok(); };
    const tm = setTimeout(listo, 1500);
    v.addEventListener('seeked', listo); try { v.currentTime = Math.max(0, t); } catch (e) { listo(); }
  });
}
async function agregarArchivoEV(file){
  const tipo = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'imagen' : file.type.startsWith('audio/') ? 'audio' : null;
  if (!tipo) return toast('Ese archivo no es video, imagen ni audio');
  const id = nid();
  await guardarMedioEV(id, { blob:file, nombre:file.name.replace(/\.[^.]+$/, '').slice(0, 60), tipo });
  const m = await cargarMedioEV(id);
  if (tipo === 'audio') ponerMusicaEV(id, m);
  else agregarClipEV(id, m);
  pintarBibliotecaEV();
}
function agregarClipEV(id, m, extra = {}){
  const c = { id:nid(), blob:id, tipo:m.tipo, nombre:m.nombre || 'Clip', ini:0, fin:m.tipo === 'imagen' ? 5 : m.dur, vol:1, mute:false, vel:1, ajuste:m.tipo === 'imagen' ? 'encajar' : 'cubrir', fundido:false, zoomLento:false, cam:null, ...extra };
  EV.p.clips.push(c); EV.sel = { tipo:'clip', id:c.id };
  guardarProyectoEV(); pintarTodoEV();
  return c;
}
function ponerMusicaEV(id, m){
  EV.p.musica = { blob:id, nombre:m.nombre || 'Música', vol:0.35, desde:0 };
  conectarAudioEV(m.el); EV.sel = { tipo:'musica' }; guardarProyectoEV(); pintarTodoEV(); toast('♪ Música agregada (se repite si es más corta que el video)');
}

/* ---------- audio: todo pasa por aquí para poder grabarlo al exportar ---------- */
function audioEV(){
  if (!EV.ctx){
    EV.ctx = new (window.AudioContext || window.webkitAudioContext)();
    EV.master = EV.ctx.createGain(); EV.master.connect(EV.ctx.destination);
    EV.recDest = EV.ctx.createMediaStreamDestination(); EV.master.connect(EV.recDest);
  }
  if (EV.ctx.state === 'suspended') EV.ctx.resume().catch(() => {});
  return EV.ctx;
}
function conectarAudioEV(el){
  if (!el || el._gain) return;
  try { const ctx = audioEV(), src = ctx.createMediaElementSource(el), g = ctx.createGain(); src.connect(g); g.connect(EV.master); el._gain = g; } catch (e) {}
}

/* ---------- tiempo ---------- */
const largoClip = c => Math.max(0.1, (c.fin - c.ini) / (c.vel || 1));
const totalClipsEV = () => EV.p.clips.reduce((s, c) => s + largoClip(c), 0);
// el video dura lo que la pista principal o lo que llegue la última capa encima (83h), lo que sea más largo
const totalEV = () => Math.max(totalClipsEV(), (EV.p.capas || []).reduce((m, k) => Math.max(m, k.inicio + k.dur), 0));
const hayAlgoEV = () => EV.p.clips.length > 0 || (EV.p.capas || []).length > 0;
function clipEnEV(t){
  // después del final de la pista principal (si las capas siguen) no hay clip: el fondo queda negro
  if (EV.p.clips.length && t >= totalClipsEV() && totalEV() > totalClipsEV() + 0.001) return null;
  let acc = 0;
  for (let i = 0; i < EV.p.clips.length; i++){ const c = EV.p.clips[i], L = largoClip(c); if (t < acc + L || i === EV.p.clips.length - 1) return { c, i, t0:acc, local:Math.min(L, Math.max(0, t - acc)) }; acc += L; }
  return null;
}
const inicioClipEV = id => { let acc = 0; for (const c of EV.p.clips){ if (c.id === id) return acc; acc += largoClip(c); } return 0; };

/* ---------- dibujo de un cuadro ---------- */
function dibujarMedioEV(x, el, w, h, W0, H0, ajuste, zoomK){
  if (!el || !w || !h) return;
  const k = (ajuste === 'encajar' ? Math.min(W0 / w, H0 / h) : Math.max(W0 / w, H0 / h)) * (zoomK || 1);
  const dw = w * k, dh = h * k; x.drawImage(el, (W0 - dw) / 2, (H0 - dh) / 2, dw, dh);
}
/* ---------- transiciones entre clips ----------
   La transición vive en el clip que ENTRA (c.trans = {tipo, dur}) y se centra en el corte:
   la mitad usa el final del clip anterior y la otra mitad el inicio del siguiente (no cambia la duración del video).
   El clip que no está sonando se dibuja con una «foto» de su primer/último cuadro (EV.snaps). */
const TRANS_EV = { ninguna:'Sin transición', disolver:'Disolver', negro:'Pasar por negro', blanco:'Destello blanco', deslizarIzq:'Deslizar ←', deslizarDer:'Deslizar →', deslizarArriba:'Deslizar ↑', empujarIzq:'Empujar ←', barrido:'Barrido', circulo:'Círculo', zoom:'Zoom', desenfoque:'Desenfoque', girar:'Girar' };
EV.snaps = {};
const suaveEV = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const claveSnap = (blob, tt) => blob + '@' + (+tt).toFixed(2);
const transActiva = c => !!(c && c.trans && c.trans.tipo && c.trans.tipo !== 'ninguna');
const durTransEV = (A, B) => Math.max(0.1, Math.min(B.trans.dur || 0.6, largoClip(A), largoClip(B)));
function transicionEnEV(r){
  if (!r) return null;
  const cl = EV.p.clips, L = largoClip(r.c), sig = cl[r.i + 1], ant = cl[r.i - 1];
  if (transActiva(sig)){ const d = durTransEV(r.c, sig); if (L - r.local < d / 2) return { A:r.c, B:sig, p:(r.local - (L - d / 2)) / d, vivoA:true }; }
  if (ant && transActiva(r.c)){ const d = durTransEV(ant, r.c); if (r.local < d / 2) return { A:ant, B:r.c, p:0.5 + r.local / d, vivoA:false }; }
  return null;
}
function fuenteEV(blob, tiempo, vivo){
  const m = EV.medios[blob]; if (!m || !m.el) return null;
  if (m.tipo === 'imagen') return { el:m.el, w:m.w, h:m.h };
  if (!vivo){ const s = EV.snaps[claveSnap(blob, tiempo)]; if (s) return { el:s, w:s.width, h:s.height }; }
  return { el:m.el, w:m.w || m.el.videoWidth, h:m.h || m.el.videoHeight };
}
function snapsNecesariosEV(){
  const out = [], cl = EV.p.clips;
  for (let i = 1; i < cl.length; i++){
    if (!transActiva(cl[i])) continue;
    [[cl[i - 1], cl[i - 1].fin], [cl[i], cl[i].ini]].forEach(([c, t0]) => [c.blob, c.cam && c.cam.blob].filter(Boolean).forEach(b => {
      const tt = c.cam && b === c.cam.blob ? Math.max(0, t0 - (c.cam.desfase || 0)) : t0;
      const m = EV.medios[b]; if (m && m.tipo === 'video' && !EV.snaps[claveSnap(b, tt)] && !(EV.snapsFallidos && EV.snapsFallidos.has(claveSnap(b, tt))) && !out.some(o => o[0] === b && claveSnap(b, o[1]) === claveSnap(b, tt))) out.push([b, tt]);
    }));
  }
  return out;
}
let prepSnapsEV = null, tSnapEV = null;
function prepararSnapsEV(){
  if (prepSnapsEV) return prepSnapsEV;
  const lista = snapsNecesariosEV(); if (!lista.length) return Promise.resolve();
  prepSnapsEV = (async () => {
    for (const [b, tt] of lista){
      const m = EV.medios[b]; if (!m || !m.el){ (EV.snapsFallidos || (EV.snapsFallidos = new Set())).add(claveSnap(b, tt)); continue; }
      (EV.snapsFallidos || (EV.snapsFallidos = new Set())).add(claveSnap(b, tt));   // se quita si sale bien; así nunca se reintenta sin fin
      try {
        m.el.pause(); await buscarEV(m.el, Math.max(0, Math.min(tt - 0.04, (m.dur || tt) - 0.06)));
        const w = m.el.videoWidth, h = m.el.videoHeight; if (!w) continue;
        const k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(m.el, 0, 0, c.width, c.height);
        EV.snaps[claveSnap(b, tt)] = c; EV.snapsFallidos.delete(claveSnap(b, tt));
      } catch (e) {}
    }
  })().finally(() => { prepSnapsEV = null; if (!EV.play && !EV.exportando) verEnEV(EV.t); });
  return prepSnapsEV;
}
const lienzosTr = [];
function lienzoTr(i, W0, H0){
  let c = lienzosTr[i]; if (!c) c = lienzosTr[i] = document.createElement('canvas');
  if (c.width !== W0 || c.height !== H0){ c.width = W0; c.height = H0; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.fillStyle = '#000'; x.fillRect(0, 0, W0, H0);
  return c;
}
function componerTransEV(x, tipo, p, A, B, W, H){
  const e = suaveEV(p);
  x.save();
  const dib = (c, dx = 0, dy = 0) => x.drawImage(c, dx, dy);
  const escalado = (c, k, alfa, giro = 0) => { x.save(); x.globalAlpha = alfa; x.translate(W / 2, H / 2); if (giro) x.rotate(giro); x.scale(k, k); x.drawImage(c, -W / 2, -H / 2); x.restore(); };
  switch (tipo){
    case 'disolver': dib(A); x.globalAlpha = e; dib(B); break;
    case 'negro': case 'blanco':
      x.fillStyle = tipo === 'negro' ? '#000' : '#fff'; x.fillRect(0, 0, W, H);
      if (p < 0.5){ x.globalAlpha = 1 - suaveEV(p * 2); dib(A); } else { x.globalAlpha = suaveEV(p * 2 - 1); dib(B); }
      break;
    case 'deslizarIzq': dib(A); dib(B, (1 - e) * W, 0); break;
    case 'deslizarDer': dib(A); dib(B, -(1 - e) * W, 0); break;
    case 'deslizarArriba': dib(A); dib(B, 0, (1 - e) * H); break;
    case 'empujarIzq': dib(A, -e * W, 0); dib(B, (1 - e) * W, 0); break;
    case 'barrido': dib(A); x.beginPath(); x.rect(0, 0, e * W, H); x.clip(); dib(B); break;
    case 'circulo': dib(A); x.beginPath(); x.arc(W / 2, H / 2, Math.max(0.1, e * Math.hypot(W, H) / 2), 0, Math.PI * 2); x.clip(); dib(B); break;
    case 'zoom': escalado(A, 1 + e * 0.6, 1 - e); escalado(B, 0.7 + 0.3 * e, e); break;
    case 'desenfoque': { const bl = Math.sin(p * Math.PI) * Math.min(W, H) * 0.03; x.filter = 'blur(' + bl.toFixed(1) + 'px)'; dib(A); x.globalAlpha = e; dib(B); x.filter = 'none'; break; }
    case 'girar':
      if (p < 0.5){ const q = suaveEV(p * 2); escalado(A, 1 - q * 0.95, 1, q * Math.PI / 2); }
      else { const q = suaveEV(p * 2 - 1); escalado(B, 0.05 + q * 0.95, 1, -(1 - q) * Math.PI / 2); }
      break;
    default: dib(p < 0.5 ? A : B);
  }
  x.restore();
}
// acercamientos (zoom) dentro del clip: c.zooms = [{ ini, dur, x, y, k }] (tiempos del clip, punto 0-1, nivel)
function zoomEnEV(c, t){
  for (const z of c.zooms || []){
    if (t < z.ini || t > z.ini + z.dur) continue;
    const e = suaveEV(Math.max(0, Math.min(1, (t - z.ini) / 0.5, (z.ini + z.dur - t) / 0.5)));
    const k = 1 + (z.k - 1) * e, lim = 0.5 / k;
    return { k, x:Math.max(lim, Math.min(1 - lim, 0.5 + (z.x - 0.5) * e)), y:Math.max(lim, Math.min(1 - lim, 0.5 + (z.y - 0.5) * e)) };
  }
  return null;
}
function pintarClipEV(x, c, local, W0, H0, vivo){
  const L = largoClip(c);
  x.save();
  if (c.fundido) x.globalAlpha = Math.max(0, Math.min(1, local / 0.5, (L - local) / 0.5));
  const tm = c.ini + local * (c.vel || 1), f = fuenteEV(c.blob, tm, vivo);
  if (f){
    const zk = c.zoomLento ? 1 + 0.12 * (local / L) : 1, zf = zoomEnEV(c, local);
    x.save(); if (zf){ x.translate(W0 / 2, H0 / 2); x.scale(zf.k, zf.k); x.translate(-W0 * zf.x, -H0 * zf.y); }
    dibujarMedioEV(x, f.el, f.w, f.h, W0, H0, c.ajuste, zk); x.restore();
  }
  // burbuja de la cámara
  if (c.cam && c.cam.visible !== false){
    const fc = fuenteEV(c.cam.blob, Math.max(0, tm - (c.cam.desfase || 0)), vivo);
    if (fc && fc.w){
      const lado = Math.min(W0, H0) * c.cam.tam, cx = c.cam.x * W0, cy = c.cam.y * H0;
      x.save(); x.beginPath();
      if (c.cam.forma && c.cam.forma !== 'cuadro' && c.cam.forma !== 'circulo' && typeof caminoFormaEV === 'function') caminoFormaEV(x, c.cam.forma, cx, cy, lado, lado);   // corazón, estrella… (83j)
      else if (c.cam.forma === 'cuadro') x.roundRect ? x.roundRect(cx - lado / 2, cy - lado / 2, lado, lado, lado * 0.12) : x.rect(cx - lado / 2, cy - lado / 2, lado, lado);
      else x.arc(cx, cy, lado / 2, 0, Math.PI * 2);
      x.closePath(); x.save(); x.clip();
      const k = Math.max(lado / fc.w, lado / fc.h);
      x.drawImage(fc.el, cx - fc.w * k / 2, cy - fc.h * k / 2, fc.w * k, fc.h * k);
      x.restore();
      x.lineWidth = Math.max(3, lado * 0.025); x.strokeStyle = c.cam.borde || '#ffffff'; x.stroke(); x.restore();
    }
  }
  x.restore();
}
function dibujarCuadroEV(t, x, W0, H0){
  const principal = x.canvas && x.canvas.id === 'evLienzo';
  if (principal) EV.cajasTexto = [];
  x.save(); x.fillStyle = '#000'; x.fillRect(0, 0, W0, H0);
  const r = clipEnEV(t);
  if (r){
    const tr = transicionEnEV(r);
    if (!tr) pintarClipEV(x, r.c, r.local, W0, H0, true);
    else {
      const cA = lienzoTr(0, W0, H0), cB = lienzoTr(1, W0, H0);
      pintarClipEV(cA.getContext('2d'), tr.A, tr.vivoA ? r.local : largoClip(tr.A), W0, H0, tr.vivoA);
      pintarClipEV(cB.getContext('2d'), tr.B, tr.vivoA ? 0 : r.local, W0, H0, !tr.vivoA);
      componerTransEV(x, tr.B.trans.tipo, Math.max(0, Math.min(1, tr.p)), cA, cB, W0, H0);
    }
    // espacio de plantilla: aviso solo en la vista previa (no sale en el video)
    if (r.c.hueco && principal && !EV.exportando){
      const tam = Math.round(Math.min(W0, H0) * 0.032), msg = '📷 Toca aquí para poner tu foto o video';
      x.save(); x.font = `600 ${tam}px Poppins, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = x.measureText(msg).width + tam * 1.4, h = tam * 2, y = H0 * 0.03;
      x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect ? x.roundRect(W0 / 2 - w / 2, y, w, h, h / 2) : x.rect(W0 / 2 - w / 2, y, w, h); x.fill();
      x.setLineDash([tam * 0.4, tam * 0.3]); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 2; x.stroke();
      x.fillStyle = '#fff'; x.fillText(msg, W0 / 2, y + h / 2); x.restore();
    }
  }
  if (typeof dibujarCapasEV === 'function') dibujarCapasEV(x, t, W0, H0, principal);   // fotos y videos encimados (83h)
  EV.p.textos.forEach(tx => dibujarTextoEV(x, tx, t, W0, H0, principal));
  x.restore();
}
/* ---------- textos encima (con animación de entrada) ---------- */
const FUENTES_EV = ['Poppins', 'Montserrat', 'Bebas Neue', 'Anton', 'Oswald', 'Raleway', 'Roboto', 'Playfair Display', 'Pacifico', 'Lobster', 'Dancing Script', 'Fredoka', 'Caveat', 'Permanent Marker'];
const ANIM_TEXTO_EV = { fade:'Aparecer', subir:'Subir', pop:'Rebotar (pop)', deslizar:'Deslizar', escribir:'Máquina de escribir', ninguna:'Sin animación' };
function dibujarTextoEV(x, tx, t, W0, H0, guardarCaja){
  if (t < tx.inicio || t > tx.inicio + tx.dur) return;
  const an = tx.anim || 'fade', ent = Math.min(1, (t - tx.inicio) / 0.4), sal = Math.min(1, (tx.inicio + tx.dur - t) / 0.25), eo = 1 - Math.pow(1 - ent, 3);
  let alfa = Math.min(ent, sal), dx = 0, dy = 0, esc = 1, frac = 1;
  if (an === 'subir') dy = (1 - eo) * H0 * 0.06;
  else if (an === 'pop'){ const s = 1.70158, q = ent - 1; esc = 0.5 + 0.5 * (1 + (s + 1) * q * q * q + s * q * q); alfa = Math.min(1, ent * 2, sal); }
  else if (an === 'deslizar') dx = -(1 - eo) * W0 * 0.25;
  else if (an === 'escribir'){ frac = Math.min(1, (t - tx.inicio) / Math.min(1.5, tx.dur * 0.6)); alfa = sal; }
  else if (an === 'ninguna') alfa = 1;
  let tam = Math.round(H0 * (tx.tam || 0.07));
  const letra = n => `${tx.cursiva ? 'italic ' : ''}${tx.negrita === false ? 400 : 700} ${n}px "${tx.fuente || 'Poppins'}", sans-serif`;
  x.save(); x.globalAlpha = Math.max(0, alfa); x.font = letra(tam); x.textAlign = 'center'; x.textBaseline = 'middle';
  const texto = tx.mayus ? String(tx.texto || '').toUpperCase() : String(tx.texto || '');
  let lineas = partirTextoEV(x, texto, W0 * 0.86), ancho = Math.max(1, ...lineas.map(l => x.measureText(l).width));
  // una palabra muy larga: se achica la letra hasta que quepa
  while (ancho > W0 * 0.9 && tam > 8){ tam = Math.floor(tam * 0.92); x.font = letra(tam); lineas = partirTextoEV(x, texto, W0 * 0.86); ancho = Math.max(1, ...lineas.map(l => x.measureText(l).width)); }
  const lh = tam * 1.25, alto = lh * lineas.length;
  const cx = (tx.x ?? 0.5) * W0;
  const cy = tx.y != null ? tx.y * H0 : tx.pos === 'arriba' ? H0 * 0.12 + alto / 2 : tx.pos === 'centro' ? H0 / 2 : H0 * 0.86 - alto / 2;
  if (guardarCaja) EV.cajasTexto.push({ id:tx.id, x0:cx - ancho / 2 - tam * 0.6, x1:cx + ancho / 2 + tam * 0.6, y0:cy - alto / 2 - tam * 0.35, y1:cy + alto / 2 + tam * 0.35 });
  x.translate(cx + dx, cy + dy); if (esc !== 1) x.scale(esc, esc);
  let vis = lineas;
  if (frac < 1){ let n = Math.ceil(lineas.join('').length * frac); vis = lineas.map(l => { const s = l.slice(0, Math.max(0, n)); n -= l.length; return s; }); }
  if (tx.fondo){
    x.fillStyle = tx.fondo; const rx = -ancho / 2 - tam * 0.6, ry = -alto / 2 - tam * 0.35;
    x.beginPath(); x.roundRect ? x.roundRect(rx, ry, ancho + tam * 1.2, alto + tam * 0.7, tam * 0.3) : x.rect(rx, ry, ancho + tam * 1.2, alto + tam * 0.7); x.fill();
  } else if (!tx.borde){ x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = tam * 0.25; }
  vis.forEach((l, i) => {
    const y = -alto / 2 + lh * (i + 0.5);
    if (tx.borde){ x.lineWidth = Math.max(2, tam * 0.14); x.lineJoin = 'round'; x.strokeStyle = tx.borde; x.strokeText(l, 0, y); }
    x.fillStyle = tx.color || '#ffffff'; x.fillText(l, 0, y);
  });
  x.restore();
}
function partirTextoEV(x, texto, max){
  const out = [];
  String(texto).split('\n').forEach(par => {
    let l = ''; par.split(' ').forEach(p => { const prueba = l ? l + ' ' + p : p; if (x.measureText(prueba).width > max && l){ out.push(l); l = p; } else l = prueba; });
    out.push(l);
  });
  return out;
}

/* ---------- reproducción ---------- */
function elementosEnUso(r){ const out = []; if (!r) return out; const m = EV.medios[r.c.blob]; if (m && m.el && m.tipo !== 'imagen') out.push([m.el, r.c, false]); if (r.c.cam){ const mc = EV.medios[r.c.cam.blob]; if (mc && mc.el) out.push([mc.el, r.c, true]); } return out; }
function pausarTodoEV(){ Object.values(EV.medios).forEach(m => { if (m.el && m.el.pause) m.el.pause(); }); }
let clipSonando = null, rafEV = 0, inicioPlay = 0, tInicioPlay = 0;
function sincronizarEV(r, reproduciendo){
  const usados = elementosEnUso(r);
  Object.values(EV.medios).forEach(m => { if (m.el && m.el.pause && m.tipo !== 'audio' && !usados.some(u => u[0] === m.el)) m.el.pause(); });
  usados.forEach(([el, c, esCam]) => {
    const quiero = Math.max(0, c.ini + r.local * (c.vel || 1) - (esCam ? (c.cam.desfase || 0) : 0));
    el.playbackRate = c.vel || 1;
    if (el._gain) el._gain.gain.value = (esCam && !c.cam.conAudio) || c.mute ? 0 : (c.vol ?? 1);
    if (reproduciendo){
      if (Math.abs(el.currentTime - quiero) > 0.35 || el.paused){ try { el.currentTime = quiero; } catch (e) {} }
      if (el.paused) el.play().catch(() => {});
    } else { el.pause(); try { if (Math.abs(el.currentTime - quiero) > 0.03) el.currentTime = quiero; } catch (e) {} }
  });
  // música
  const mu = EV.p.musica, mm = mu && EV.medios[mu.blob];
  if (mm && mm.el){
    if (mm.el._gain) mm.el._gain.gain.value = mu.vol ?? 0.35;
    const quiero = ((mu.desde || 0) + EV.t) % Math.max(0.5, mm.dur);
    if (reproduciendo){ if (Math.abs(mm.el.currentTime - quiero) > 0.4) mm.el.currentTime = quiero; if (mm.el.paused) mm.el.play().catch(() => {}); }
    else mm.el.pause();
  }
}
function cuadroEV(){
  const cv = $('evLienzo'); if (!cv) return;
  dibujarCuadroEV(EV.t, cv.getContext('2d'), cv.width, cv.height);
  pintarCabezalEV();
}
function verEnEV(t){
  EV.t = Math.max(0, Math.min(t, totalEV()));
  const r = clipEnEV(EV.t);
  sincronizarEV(r, EV.play);
  if (!EV.play){
    const us = elementosEnUso(r);
    Promise.all(us.map(([el]) => new Promise(ok => { if (el.seeking){ el.addEventListener('seeked', ok, { once:true }); setTimeout(ok, 800); } else ok(); }))).then(cuadroEV);
  }
  cuadroEV();
}
function reproducirEV(v){
  if (v === undefined) v = !EV.play;
  if (v && !hayAlgoEV()) return toast('Primero agrega un video, una imagen o una grabación');
  if (v && !EV.play && snapsNecesariosEV().length){ prepararSnapsEV().then(() => reproducirEV(true)); return; }
  audioEV();
  EV.play = v; $('evPlay').innerHTML = v ? '❚❚' : '▶'; $('evPlay').setAttribute('aria-label', v ? 'Pausa' : 'Reproducir');
  if (EV.t >= totalEV() - 0.05) EV.t = 0;
  cancelAnimationFrame(rafEV);
  if (!v){ EV.pararEn = null; pausarTodoEV(); verEnEV(EV.t); return; }
  inicioPlay = performance.now(); tInicioPlay = EV.t;
  const paso = () => {
    if (!EV.play) return;
    EV.t = tInicioPlay + (performance.now() - inicioPlay) / 1000;
    if (EV.pararEn != null && EV.t >= EV.pararEn){ EV.pararEn = null; reproducirEV(false); return; }
    if (EV.t >= totalEV()){ EV.t = totalEV(); cuadroEV(); if (EV.alTerminar){ const f = EV.alTerminar; EV.alTerminar = null; f(); } reproducirEV(false); return; }
    sincronizarEV(clipEnEV(EV.t), true); cuadroEV();
    rafEV = requestAnimationFrame(paso);
  };
  sincronizarEV(clipEnEV(EV.t), true);
  rafEV = requestAnimationFrame(paso);
}

/* ---------- interfaz ---------- */
(function(){
  const d = document.createElement('div'); d.id = 'estudioVideo'; d.className = 'modal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Estudio de video');
  d.innerHTML = `
  <header class="evCab">
    <button class="pb" id="evVolver" title="Volver al diseño">‹ Volver al diseño</button>
    <b class="evTitulo">🎬 Estudio de video</b>
    <input id="evNombre" class="buscador" maxlength="60" aria-label="Nombre del video">
    <span class="evEsp"></span>
    <label class="evFmt">Formato <select id="evFormato">${Object.keys(FORMATOS_EV).map(k => `<option value="${k}">${{ '16:9':'16:9 horizontal (YouTube, clase)', '9:16':'9:16 vertical (Reels, TikTok)', '1:1':'1:1 cuadrado', '4:5':'4:5 (Instagram)' }[k]}</option>`).join('')}</select></label>
    <button class="pb" id="evDeshacer" title="Deshacer (Ctrl+Z)" aria-label="Deshacer">↶</button><button class="pb" id="evRehacer" title="Rehacer (Ctrl+Y)" aria-label="Rehacer">↷</button>
    <button class="btnP" id="evExportar">⬇ Exportar video</button>
  </header>
  <div class="evCuerpo">
    <aside class="evLado">
      <nav class="evTabs" role="tablist">
        <button data-et="plantillas">✨ Plantillas</button><button data-et="grabar" class="on">🎥 Grabar</button><button data-et="subir">⬆ Subir</button><button data-et="diseno">🖼 Mi diseño</button>
        <button data-et="texto">T Texto</button><button data-et="transiciones">🔀 Transiciones</button><button data-et="musica">♪ Música</button><button data-et="editar">✎ Editar</button>
      </nav>
      <div class="evPanel" id="etPlantillas" hidden>
        <p class="hint">Elige una plantilla, cambia los textos y pon tus fotos o videos en cada escena.</p>
        <div class="evChips" id="evPlCats"></div>
        <div class="evPlantillas" id="evPlLista"></div>
      </div>
      <div class="evPanel" id="etGrabar">
        <p class="hint">Graba y aparece en tu línea de tiempo, lista para editar.</p>
        <div class="evModos">
          <button class="evModo" data-m="pantalla"><span>🖥</span><b>Pantalla</b><small>Una ventana, pestaña o toda la pantalla</small></button>
          <button class="evModo" data-m="camara"><span>📷</span><b>Cámara</b><small>Solo tú</small></button>
          <button class="evModo" data-m="ambas"><span>🖥📷</span><b>Pantalla + cámara</b><small>Tú en una burbuja que puedes mover</small></button>
          <button class="evModo" data-m="presentacion"><span>▶📷</span><b>Mi presentación + cámara</b><small>Presenta tu diseño mientras te grabas</small></button>
        </div>
        <label class="filaCheck"><input type="checkbox" id="evMic" checked> Grabar mi voz (micrófono)</label>
        <label class="filaCheck"><input type="checkbox" id="evAudioPc" checked> Grabar el sonido de la computadora (si lo permites al compartir)</label>
        <label class="filaCheck"><input type="checkbox" id="evCuenta" checked> Cuenta regresiva de 3 segundos</label>
        <p class="hint" id="evSinPantalla" hidden>Este dispositivo no permite grabar la pantalla (en celulares solo se puede la cámara).</p>
      </div>
      <div class="evPanel" id="etSubir" hidden>
        <button class="bigbtn" id="evSubirBtn">⬆ Subir videos, imágenes o música</button>
        <input type="file" id="evArchivo" accept="video/*,image/*,audio/*" multiple hidden>
        <div class="drop" id="evDrop">o arrástralos aquí</div>
        <h4>Mis archivos</h4><div id="evBiblio" class="evBiblio"></div>
      </div>
      <div class="evPanel" id="etDiseno" hidden>
        <p class="hint">Convierte las páginas de tu diseño en diapositivas del video.</p>
        <label class="fila"><span>Segundos por página</span><input type="number" id="evSegPag" min="1" max="60" value="5"></label>
        <label class="fila"><span>Transición</span><select id="evPagTrans">${Object.entries(TRANS_EV).map(([k, n]) => `<option value="${k}"${k === 'disolver' ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="filaCheck"><input type="checkbox" id="evPagFundido"> Aparecer y desaparecer desde negro</label>
        <button class="bigbtn" id="evTodasPag">🖼 Agregar todas las páginas</button>
        <button class="bigbtn" id="evPagActual">Agregar solo la página actual</button>
      </div>
      <div class="evPanel" id="etTexto" hidden>
        <p class="hint">Se agrega en el punto donde está la línea roja.</p>
        <button class="bigbtn" data-txt="titulo" style="font-weight:800;font-size:18px">Título grande al centro</button>
        <button class="bigbtn" data-txt="subtitulo">Subtítulo abajo (con fondo)</button>
        <button class="bigbtn" data-txt="arriba">Texto arriba</button>
        <h4>Estilos para reels y TikTok</h4>
        <button class="bigbtn" data-txt="tiktok" style="font-family:'Anton';font-size:19px;letter-spacing:.5px;color:#fff;-webkit-text-stroke:1px #000;text-shadow:0 0 2px #000">TEXTO CON CONTORNO</button>
        <button class="bigbtn" data-txt="etiqueta"><span style="background:#ffd60a;color:#111;padding:2px 8px;border-radius:6px;font-weight:700">Etiqueta de color</span></button>
        <button class="bigbtn" data-txt="escribir" style="font-family:'Courier New',monospace">Texto que se escribe solo_</button>
        <button class="bigbtn" data-txt="elegante" style="font-family:'Playfair Display';font-style:italic;font-size:17px">Frase elegante</button>
        <button class="bigbtn" data-txt="divertido" style="font-family:'Pacifico';font-size:17px">Divertido</button>
      </div>
      <div class="evPanel" id="etTransiciones" hidden>
        <p class="hint" id="evTrInfo"></p>
        <div class="evTrans" id="evTransGrid"></div>
        <label class="fila"><span>Duración</span><input type="range" id="evTrDur" min="0.2" max="1.5" step="0.1" value="0.6"><b id="evTrDurTxt">0.6 s</b></label>
        <button class="bigbtn" id="evTrTodos">🔀 Usar esta transición en todos los cortes</button>
        <button class="bigbtn" id="evTrQuitar">Quitar todas las transiciones</button>
        <p class="hint">También puedes tocar el rombo ◆ entre dos clips en la línea de tiempo.</p>
      </div>
      <div class="evPanel" id="etMusica" hidden>
        <button class="bigbtn" id="evMusicaBtn">♪ Subir una canción o audio</button>
        <input type="file" id="evArchivoMusica" accept="audio/*" hidden>
        <p class="hint">Usa música libre de derechos (por ejemplo, la Biblioteca de audio de YouTube).</p>
        <div id="evMusicaInfo"></div>
      </div>
      <div class="evPanel" id="etEditar" hidden><div id="evInspector"><p class="hint">Toca un clip, un texto o la música en la línea de tiempo para editarlo.</p></div></div>
    </aside>
    <section class="evCentro">
      <div class="evVista"><canvas id="evLienzo" width="1280" height="720"></canvas>
        <div id="evVacio" class="evVacio"><b>Tu video empieza aquí</b><span>Graba tu pantalla o cámara, sube un video, agrega las páginas de tu diseño o empieza con una ✨ plantilla.</span></div></div>
      <div class="evControles">
        <button class="pb" id="evInicio" title="Ir al inicio" aria-label="Ir al inicio">⏮</button>
        <button class="btnP" id="evPlay" aria-label="Reproducir">▶</button>
        <span id="evTiempo">0:00.0 / 0:00.0</span>
        <span class="evEsp"></span>
        <button class="pb" id="evDividir" title="Dividir el clip en la línea roja (S)">✂ Dividir</button>
        <button class="pb" id="evBorrar" title="Borrar lo seleccionado (Supr)">🗑</button>
        <label class="evZoom">🔍 <input type="range" id="evZoomLinea" min="8" max="240" value="40" aria-label="Acercar la línea de tiempo"></label>
      </div>
    </section>
  </div>
  <div class="evLinea" id="evLinea">
    <div class="evRegla" id="evRegla"></div>
    <div class="evPista" id="evPistaVideo" data-nombre="Video"></div>
    <div class="evPista evPistaTexto" id="evPistaTexto" data-nombre="Textos"></div>
    <div class="evPista evPistaMusica" id="evPistaMusica" data-nombre="Música"></div>
    <div class="evCabezal" id="evCabezal"></div>
  </div>
  <div id="evGrabando" hidden><span class="punto"></span><b id="evGrabTiempo">0:00</b><span class="evNivel" id="evNivelMic" title="Tu voz (micrófono)" hidden>🎤<span class="pistaNivel"><i></i></span></span><span class="evNivel" id="evNivelPc" title="Sonido de la computadora" hidden>🔊<span class="pistaNivel"><i></i></span></span><b id="evGrabParte" hidden></b><button class="pb" id="evGrabPausa">❚❚ Pausa</button><button class="pb" id="evGrabCortar" title="Guarda lo que llevas como una parte (un clip) y sigue grabando la siguiente">✂ Cortar parte</button><button class="pb" id="evGrabRepetir" title="Borra lo que llevas de esta parte y vuelve a empezarla">↺ Repetir</button><button class="btnP" id="evGrabStop">■ Detener</button></div>
  <div id="evCuentaAtras" hidden></div>
  <div id="evPregunta" hidden><div class="caja"><h3></h3><div class="evPregCuerpo"></div><label class="filaCheck" hidden><input type="checkbox"> <span></span></label><div class="acciones"></div></div></div>
  <input type="file" id="evReemplazo" accept="video/*,image/*" hidden>
  <div id="evCamVivo" hidden><video autoplay muted playsinline></video></div>
  <div id="evExportando" hidden><div class="caja"><h3>⬇ Creando tu video…</h3><p class="hint">No cambies de pestaña mientras se crea (el navegador lo pausaría).</p><div class="evBarraProg"><i id="evProg"></i></div><p id="evProgTxt" class="hint"></p><div class="acciones"><button class="btnS" id="evCancelarExp">Cancelar</button></div></div></div>`;
  document.body.appendChild(d);
  // pestañas
  d.querySelectorAll('.evTabs button').forEach(b => b.onclick = () => tabEV(b.dataset.et));
  $('evVolver').onclick = cerrarEstudioVideo;
  $('evNombre').oninput = e => { EV.p.nombre = e.target.value; guardarProyectoEV(false); };
  $('evFormato').onchange = e => { EV.p.formato = e.target.value; ajustarLienzoEV(); guardarProyectoEV(); verEnEV(EV.t); };
  $('evDeshacer').onclick = () => deshacerEV(-1); $('evRehacer').onclick = () => deshacerEV(1);
  $('evPlay').onclick = () => reproducirEV(); $('evInicio').onclick = () => { reproducirEV(false); verEnEV(0); };
  // con flechas: así usan la versión más nueva de cada función (capas, varias capas…), no la de este momento
  $('evDividir').onclick = () => dividirEV(); $('evBorrar').onclick = () => borrarSelEV();
  $('evZoomLinea').oninput = e => { EV.pps = +e.target.value; pintarLineaEV(); };
  $('evExportar').onclick = exportarEV; $('evCancelarExp').onclick = () => {
    EV.cancelado = true; EV.pausaExport = false;
    if (EV.play) reproducirEV(false);
    if (EV.alTerminar){ const f = EV.alTerminar; EV.alTerminar = null; f(); }
    $('evExportando').hidden = true;
  };
  // subir
  $('evSubirBtn').onclick = () => $('evArchivo').click();
  $('evArchivo').onchange = async e => { for (const f of e.target.files) await agregarArchivoEV(f); e.target.value = ''; };
  $('evMusicaBtn').onclick = () => $('evArchivoMusica').click();
  $('evArchivoMusica').onchange = async e => { if (e.target.files[0]) await agregarArchivoEV(e.target.files[0]); e.target.value = ''; };
  const drop = $('evDrop');
  ['dragover', 'dragenter'].forEach(n => d.addEventListener(n, e => { if ([...(e.dataTransfer.types || [])].includes('Files')){ e.preventDefault(); drop.classList.add('sobre'); } }));
  ['dragleave', 'drop'].forEach(n => d.addEventListener(n, () => drop.classList.remove('sobre')));
  d.addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); for (const f of e.dataTransfer.files) await agregarArchivoEV(f); });
  // diseño → diapositivas
  $('evTodasPag').onclick = () => paginasAClipsEV(true); $('evPagActual').onclick = () => paginasAClipsEV(false);
  // textos
  d.querySelectorAll('[data-txt]').forEach(b => b.onclick = () => agregarTextoEV(b.dataset.txt));
  // grabar
  d.querySelectorAll('.evModo').forEach(b => b.onclick = () => grabarEV(b.dataset.m));
  if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)){ d.querySelectorAll('.evModo[data-m="pantalla"], .evModo[data-m="ambas"], .evModo[data-m="presentacion"]').forEach(b => b.hidden = true); $('evSinPantalla').hidden = false; }
  $('evGrabStop').onclick = () => detenerGrabacionEV(); $('evGrabPausa').onclick = () => pausarGrabacionEV();
  $('evGrabCortar').onclick = () => cortarParteEV(false); $('evGrabRepetir').onclick = () => cortarParteEV(true);
  // línea de tiempo: clic en la regla o en un espacio vacío mueve la línea roja
  $('evLinea').addEventListener('pointerdown', e => {
    if (e.target.closest('.clipEv, .textoEv, .musicaEv, .transEv')) return;
    const mover = ev => { const r = $('evLinea').getBoundingClientRect(); verEnEV((ev.clientX - r.left + $('evLinea').scrollLeft - 90) / EV.pps); };
    if (EV.play) reproducirEV(false);
    mover(e);
    const fin = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fin); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fin);
  });
  // mover la burbuja de la cámara con el mouse sobre la vista previa
  const cv = $('evLienzo');
  cv.addEventListener('pointerdown', e => {
    const r = clipEnEV(EV.t); if (!r || !r.c.cam) return;
    const b = cv.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
    const lado = Math.min(cv.width, cv.height) * r.c.cam.tam;
    if (Math.hypot((fx - r.c.cam.x) * cv.width, (fy - r.c.cam.y) * cv.height) > lado / 2) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const c = r.c, mover = ev => { c.cam.x = Math.max(0.05, Math.min(0.95, (ev.clientX - b.left) / b.width)); c.cam.y = Math.max(0.05, Math.min(0.95, (ev.clientY - b.top) / b.height)); cuadroEV(); };
    const fin = () => { cv.removeEventListener('pointermove', mover); cv.removeEventListener('pointerup', fin); guardarProyectoEV(); pintarInspectorEV(); };
    cv.addEventListener('pointermove', mover); cv.addEventListener('pointerup', fin);
  });
  cv.addEventListener('pointermove', e => {
    const r = clipEnEV(EV.t); if (!r || !r.c.cam){ cv.style.cursor = ''; return; }
    const b = cv.getBoundingClientRect(), lado = Math.min(cv.width, cv.height) * r.c.cam.tam;
    cv.style.cursor = Math.hypot(((e.clientX - b.left) / b.width - r.c.cam.x) * cv.width, ((e.clientY - b.top) / b.height - r.c.cam.y) * cv.height) <= lado / 2 ? 'move' : '';
  });
  // teclado dentro del estudio
  document.addEventListener('keydown', e => {
    if (!d.classList.contains('abierto')) return;
    const tag = (document.activeElement || {}).tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)){ e.stopImmediatePropagation(); return; }
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    let ok = true;
    if (k === ' ') reproducirEV();
    else if (ctrl && k === 'z' && !e.shiftKey) deshacerEV(-1);
    else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) deshacerEV(1);
    else if (k === 's' && !ctrl) dividirEV();
    else if (k === 'delete' || k === 'backspace') borrarSelEV();
    else if (k === 'arrowleft') verEnEV(EV.t - (e.shiftKey ? 1 : 1 / 30));
    else if (k === 'arrowright') verEnEV(EV.t + (e.shiftKey ? 1 : 1 / 30));
    else if (k === 'home') verEnEV(0);
    else if (k === 'escape'){ if (EV.play) reproducirEV(false); else ok = false; }
    else ok = !ctrl;      // en el estudio, las teclas no llegan al diseño
    if (ok) e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
})();
function tabEV(k){
  document.querySelectorAll('.evTabs button').forEach(b => b.classList.toggle('on', b.dataset.et === k));
  document.querySelectorAll('.evPanel').forEach(p => p.hidden = p.id !== 'et' + k[0].toUpperCase() + k.slice(1));
  if (k === 'editar') pintarInspectorEV();
  if (k === 'subir') pintarBibliotecaEV();
  if (k === 'transiciones') pintarTransEV();
  if (k === 'plantillas' && window.pintarPlantillasEV) pintarPlantillasEV();
}
function ajustarLienzoEV(){
  const [w, h] = FORMATOS_EV[EV.p.formato] || FORMATOS_EV['16:9'], cv = $('evLienzo');
  if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  $('evFormato').value = EV.p.formato;
}
async function abrirEstudioVideo(){
  cerrarMenuCtx && cerrarMenuCtx();
  const d = $('estudioVideo'); d.classList.add('abierto');
  audioEV();
  if (!EV.cargado){
    EV.cargado = true;
    try { const j = await dbEVop('estado', 'readonly', st => st.get('proyecto')); if (j) EV.p = { ...EV.p, ...JSON.parse(j) }; } catch (e) {}
    const ids = new Set([...EV.p.clips.flatMap(c => [c.blob, c.cam && c.cam.blob]), EV.p.musica && EV.p.musica.blob].filter(Boolean));
    await Promise.all([...ids].map(id => cargarMedioEV(id).catch(() => { EV.p.clips = EV.p.clips.filter(c => c.blob !== id); })));
    EV.hist = [JSON.stringify(EV.p)]; EV.hi = 0;
  }
  $('evNombre').value = EV.p.nombre || 'Mi video';
  ajustarLienzoEV(); pintarTodoEV(); verEnEV(EV.t);
  prepararSnapsEV();
}
function cerrarEstudioVideo(){ reproducirEV(false); $('estudioVideo').classList.remove('abierto'); }
function pintarTodoEV(){
  $('evVacio').hidden = hayAlgoEV();
  pintarLineaEV(); pintarInspectorEV(); pintarMusicaInfoEV();
  verEnEV(Math.min(EV.t, totalEV()));
}
function pintarCabezalEV(){
  const cab = $('evCabezal'); if (cab) cab.style.left = (90 + EV.t * EV.pps) + 'px';
  const tt = $('evTiempo'); if (tt) tt.textContent = fmtT(EV.t) + ' / ' + fmtT(totalEV());
}
function pintarLineaEV(){
  const total = totalEV(), ancho = Math.max(600, (total + 8) * EV.pps);
  // regla
  const reg = $('evRegla'); let h = '';
  const paso = EV.pps > 120 ? 1 : EV.pps > 50 ? 2 : EV.pps > 20 ? 5 : 10;
  for (let s = 0; s <= total + 8; s += paso) h += `<span style="left:${90 + s * EV.pps}px">${fmtT(s).replace(/\.\d$/, '')}</span>`;
  reg.innerHTML = h; reg.style.width = (90 + ancho) + 'px';
  // clips
  let acc = 0;
  $('evPistaVideo').innerHTML = EV.p.clips.map((c, i) => {
    const L = largoClip(c), m = EV.medios[c.blob] || {}, x = 90 + acc * EV.pps; acc += L;
    const sel = EV.sel && EV.sel.tipo === 'clip' && EV.sel.id === c.id;
    return `<div class="clipEv${sel ? ' sel' : ''}${c.tipo === 'imagen' ? ' img' : ''}" data-id="${c.id}" data-i="${i}" style="left:${x}px;width:${Math.max(6, L * EV.pps - 2)}px;background-image:url('${m.thumb || ''}')" title="${esc(c.nombre)} · ${fmtT(L)}">
      ${(c.zooms || []).map(z => `<i class="zoomEv" style="left:${z.ini * EV.pps}px;width:${Math.max(4, z.dur * EV.pps)}px" title="Acercamiento ${z.k}×"></i>`).join('')}<span class="asaEv izq" data-asa="izq"></span><b>${c.cam ? '📷 ' : ''}${(c.zooms || []).length ? '🔍 ' : ''}${esc(c.nombre)}</b><small>${fmtT(L)}${c.vel !== 1 ? ' · ' + c.vel + '×' : ''}${c.mute ? ' · 🔇' : ''}</small><span class="asaEv der" data-asa="der"></span></div>`;
  }).join('');
  // rombos de transición entre clips
  acc = 0;
  $('evPistaVideo').insertAdjacentHTML('beforeend', EV.p.clips.map((c, i) => { const x = 90 + acc * EV.pps; acc += largoClip(c); if (!i) return '';
    const on = transActiva(c); return `<button class="transEv${on ? ' on' : ''}" data-i="${i}" style="left:${x - 11}px" title="${on ? 'Transición: ' + TRANS_EV[c.trans.tipo] : 'Poner una transición'}">${on ? '◆' : '◇'}</button>`; }).join(''));
  $('evPistaVideo').style.width = (90 + ancho) + 'px';
  // textos que se enciman van en carriles distintos
  const carriles = [], carril = {};
  EV.p.textos.slice().sort((a, b) => a.inicio - b.inicio).forEach(tx => { let k = carriles.findIndex(f => f <= tx.inicio + 0.01); if (k < 0){ k = carriles.length; carriles.push(0); } carriles[k] = tx.inicio + tx.dur; carril[tx.id] = k; });
  $('evPistaTexto').style.height = Math.max(34, carriles.length * 26 + 8) + 'px';
  $('evPistaTexto').innerHTML = EV.p.textos.map(tx => `<div class="textoEv${EV.sel && EV.sel.tipo === 'texto' && EV.sel.id === tx.id ? ' sel' : ''}" data-id="${tx.id}" style="left:${90 + tx.inicio * EV.pps}px;width:${Math.max(6, tx.dur * EV.pps - 2)}px;top:${4 + carril[tx.id] * 26}px;bottom:auto;height:22px" title="${esc(tx.texto)}">T ${esc(tx.texto.split('\n')[0])}<span class="asaEv der" data-asa="der"></span></div>`).join('');
  $('evPistaTexto').style.width = (90 + ancho) + 'px';
  const mu = EV.p.musica;
  $('evPistaMusica').innerHTML = mu ? `<div class="musicaEv${EV.sel && EV.sel.tipo === 'musica' ? ' sel' : ''}" style="left:90px;width:${Math.max(60, total * EV.pps - 2)}px">♪ ${esc(mu.nombre)} · volumen ${Math.round(mu.vol * 100)}%</div>` : '';
  $('evPistaMusica').style.width = (90 + ancho) + 'px';
  $('evCabezal').style.height = $('evLinea').scrollHeight + 'px';
  conectarLineaEV(); pintarCabezalEV();
}
function conectarLineaEV(){
  // clips: tocar = seleccionar; arrastrar = cambiar de lugar; orillas = recortar
  document.querySelectorAll('.clipEv').forEach(el => el.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); if (EV.play) reproducirEV(false);
    const c = EV.p.clips.find(x => x.id === el.dataset.id), asa = e.target.dataset.asa, x0 = e.clientX;
    EV.sel = { tipo:'clip', id:c.id };
    document.querySelectorAll('.clipEv, .textoEv, .musicaEv').forEach(x => x.classList.toggle('sel', x === el));
    const iniO = c.ini, finO = c.fin, durMax = (EV.medios[c.blob] || {}).dur || 9999;
    let movido = false;
    const mover = ev => {
      const dx = (ev.clientX - x0) / EV.pps; if (Math.abs(ev.clientX - x0) > 3) movido = true;
      if (asa === 'izq'){ c.ini = Math.max(0, Math.min(c.fin - 0.1, iniO + dx * (c.vel || 1))); }
      else if (asa === 'der'){ c.fin = c.tipo === 'imagen' ? Math.max(c.ini + 0.3, finO + dx) : Math.max(c.ini + 0.1, Math.min(durMax, finO + dx * (c.vel || 1))); }
      else { el.style.transform = `translateX(${ev.clientX - x0}px)`; el.style.zIndex = 5; return; }
      pintarLineaEV(); verEnEV(asa === 'izq' ? inicioClipEV(c.id) : inicioClipEV(c.id) + largoClip(c) - 0.01);
    };
    const fin = ev => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fin);
      if (!asa && movido){
        // nueva posición según dónde se soltó
        const r = $('evLinea').getBoundingClientRect(), t = (ev.clientX - r.left + $('evLinea').scrollLeft - 90) / EV.pps;
        const sin = EV.p.clips.filter(x => x !== c); let acc = 0, pos = sin.length;
        for (let i = 0; i < sin.length; i++){ const L = largoClip(sin[i]); if (t < acc + L / 2){ pos = i; break; } acc += L; }
        sin.splice(pos, 0, c); EV.p.clips = sin;
      } else if (!asa && !movido){ verEnEV(inicioClipEV(c.id) + 0.001); tabEV('editar'); }
      guardarProyectoEV(); pintarTodoEV();
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fin);
  });
  document.querySelectorAll('.textoEv').forEach(el => el.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); if (EV.play) reproducirEV(false);
    const tx = EV.p.textos.find(x => x.id === el.dataset.id), asa = e.target.dataset.asa, x0 = e.clientX, i0 = tx.inicio, d0 = tx.dur;
    EV.sel = { tipo:'texto', id:tx.id };
    let movido = false;
    const mover = ev => { const dx = (ev.clientX - x0) / EV.pps; if (Math.abs(ev.clientX - x0) > 3) movido = true;
      if (asa === 'der') tx.dur = Math.max(0.3, d0 + dx); else tx.inicio = Math.max(0, i0 + dx);
      pintarLineaEV(); verEnEV(asa === 'der' ? tx.inicio + tx.dur - 0.01 : tx.inicio + 0.01); };
    const fin = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', fin); if (!movido){ verEnEV(tx.inicio + 0.3); tabEV('editar'); } guardarProyectoEV(); pintarTodoEV(); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', fin);
  });
  document.querySelectorAll('.transEv').forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.onclick = e => {
    e.stopPropagation(); const c = EV.p.clips[+b.dataset.i]; if (!c) return; if (EV.play) reproducirEV(false);
    EV.sel = { tipo:'clip', id:c.id }; verEnEV(inicioClipEV(c.id)); pintarLineaEV(); tabEV('transiciones'); }; });
  const mu = document.querySelector('.musicaEv');
  if (mu) mu.onpointerdown = e => { e.stopPropagation(); EV.sel = { tipo:'musica' }; pintarLineaEV(); tabEV('editar'); };
}
// ---------- inspector (pestaña Editar) ----------
function pintarInspectorEV(){
  const box = $('evInspector'); if (!box) return;
  const s = EV.sel;
  if (s && s.tipo === 'clip'){
    const c = EV.p.clips.find(x => x.id === s.id); if (!c){ EV.sel = null; return pintarInspectorEV(); }
    const m = EV.medios[c.blob] || {}, video = c.tipo === 'video';
    const idx = EV.p.clips.indexOf(c);
    box.innerHTML = `<h4>${c.hueco ? '✨ Escena de plantilla' : video ? '🎞 Clip de video' : '🖼 Imagen'}</h4>
      ${c.hueco ? `<p class="hint">Este es un espacio para tu foto o video. Los textos se quedan.</p>` : ''}
      <button class="bigbtn" id="evInsReemplazar">🔁 ${c.hueco ? 'Poner mi foto o video aquí' : 'Cambiar por otra foto o video'}</button>
      <label class="fila"><span>Nombre</span><input class="buscador" data-c="nombre" value="${esc(c.nombre)}"></label>
      ${video ? `<label class="fila"><span>Empieza en</span><input type="number" step="0.1" min="0" data-c="ini" value="${c.ini.toFixed(1)}"> s</label>
      <label class="fila"><span>Termina en</span><input type="number" step="0.1" min="0" data-c="fin" value="${c.fin.toFixed(1)}"> s</label>
      <p class="hint">Duración original: ${fmtT(m.dur)}. También puedes recortar jalando las orillas del clip.</p>
      <label class="fila"><span>Velocidad</span><select data-c="vel">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(v => `<option value="${v}"${v === c.vel ? ' selected' : ''}>${v}×</option>`).join('')}</select></label>
      <label class="fila"><span>Volumen</span><input type="range" min="0" max="2" step="0.05" data-c="vol" value="${c.vol}"></label>
      <label class="filaCheck"><input type="checkbox" data-c="mute"${c.mute ? ' checked' : ''}> Silenciar este clip</label>`
      : `<label class="fila"><span>Duración</span><input type="number" step="0.5" min="0.5" data-c="durImg" value="${(c.fin - c.ini).toFixed(1)}"> s</label>
      <label class="filaCheck"><input type="checkbox" data-c="zoomLento"${c.zoomLento ? ' checked' : ''}> Acercamiento lento (efecto documental)</label>`}
      <label class="fila"><span>Ajuste</span><select data-c="ajuste"><option value="cubrir"${c.ajuste === 'cubrir' ? ' selected' : ''}>Llenar toda la pantalla</option><option value="encajar"${c.ajuste === 'encajar' ? ' selected' : ''}>Que se vea completo</option></select></label>
      <label class="filaCheck"><input type="checkbox" data-c="fundido"${c.fundido ? ' checked' : ''}> Aparecer y desaparecer desde negro</label>
      ${idx > 0 ? `<label class="fila"><span>Transición al entrar</span><select data-c="trans">${Object.entries(TRANS_EV).map(([k, n]) => `<option value="${k}"${(c.trans && c.trans.tipo || 'ninguna') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
      <h4>🔍 Acercamientos</h4>
      <p class="hint" style="margin-top:0">Acércate a una parte (por ejemplo, donde das clic) durante unos segundos.</p>
      ${(c.zooms || []).map((z, j) => `<div class="evZoomItem" data-z="${j}">
        <label class="fila"><span>Empieza</span><input type="number" step="0.1" min="0" data-zk="ini" value="${z.ini.toFixed(1)}"> s</label>
        <label class="fila"><span>Dura</span><input type="number" step="0.1" min="0.6" data-zk="dur" value="${z.dur.toFixed(1)}"> s</label>
        <label class="fila"><span>Cuánto</span><input type="range" min="1.2" max="4" step="0.1" data-zk="k" value="${z.k}"><b>${z.k}×</b></label>
        <div class="filaPop"><button class="pb" data-zpunto>🎯 Elegir el punto en el video</button><button class="pb" data-zver>▶ Ver</button><button class="pb peligro" data-zquitar aria-label="Quitar acercamiento">🗑</button></div></div>`).join('')}
      <button class="bigbtn" id="evInsZoom">🔍 Acercar aquí (en la línea roja)</button>
      ${c.cam ? `<h4>📷 Burbuja de la cámara</h4>
        <label class="filaCheck"><input type="checkbox" data-cam="visible"${c.cam.visible !== false ? ' checked' : ''}> Mostrar</label>
        <label class="fila"><span>Tamaño</span><input type="range" min="0.12" max="0.6" step="0.01" data-cam="tam" value="${c.cam.tam}"></label>
        <label class="fila"><span>Forma</span><select data-cam="forma">${[['circulo', 'Círculo'], ['cuadro', 'Cuadro'], ...(typeof FORMAS_EV !== 'undefined' ? Object.entries(FORMAS_EV).filter(([k]) => !['normal', 'redondo', 'circulo', 'pildora'].includes(k)).map(([k, f]) => [k, f.n]) : [])].map(([v, n]) => `<option value="${v}"${(c.cam.forma || 'circulo') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <div class="gridPop evEsquinas">${[['↖', 0.15, 0.2], ['↗', 0.85, 0.2], ['↙', 0.15, 0.8], ['↘', 0.85, 0.8]].map(([n, x, y]) => `<button class="pb" data-esq="${x},${y}">${n}</button>`).join('')}</div>
        <p class="hint">También puedes arrastrar la burbuja sobre el video.</p>` : ''}
      <div class="filaPop" style="margin-top:12px"><button class="pb" id="evInsDividir">✂ Dividir aquí</button><button class="pb" id="evInsDup">⧉ Duplicar</button><button class="pb" id="evInsIzq">← Mover</button><button class="pb" id="evInsDer">Mover →</button><button class="pb peligro" id="evInsBorrar">🗑 Borrar</button></div>`;
    box.querySelectorAll('[data-c]').forEach(inp => {
      const k = inp.dataset.c;
      const aplicar = () => {
        if (k === 'mute' || k === 'fundido' || k === 'zoomLento') c[k] = inp.checked;
        else if (k === 'nombre') c.nombre = inp.value;
        else if (k === 'ajuste') c.ajuste = inp.value;
        else if (k === 'trans') c.trans = inp.value === 'ninguna' ? null : { tipo:inp.value, dur:(c.trans && c.trans.dur) || 0.6 };
        else if (k === 'vel' || k === 'vol') c[k] = +inp.value;
        else if (k === 'ini') c.ini = Math.max(0, Math.min(c.fin - 0.1, +inp.value || 0));
        else if (k === 'fin') c.fin = Math.max(c.ini + 0.1, Math.min(m.dur || 9999, +inp.value || 0));
        else if (k === 'durImg') c.fin = c.ini + Math.max(0.5, +inp.value || 5);
        pintarLineaEV(); verEnEV(EV.t);
      };
      inp.oninput = aplicar; inp.onchange = () => { aplicar(); guardarProyectoEV(); };
    });
    box.querySelectorAll('[data-cam]').forEach(inp => { const k = inp.dataset.cam;
      const ap = () => { c.cam[k] = k === 'visible' ? inp.checked : k === 'tam' ? +inp.value : inp.value; cuadroEV(); };
      inp.oninput = ap; inp.onchange = () => { ap(); guardarProyectoEV(); }; });
    box.querySelectorAll('[data-esq]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.esq.split(',').map(Number); c.cam.x = x; c.cam.y = y; cuadroEV(); guardarProyectoEV(); });
    $('evInsDividir').onclick = dividirEV; $('evInsBorrar').onclick = borrarSelEV;
    $('evInsReemplazar').onclick = () => abrirReemplazoEV(c);
    $('evInsZoom').onclick = () => {
      const ini0 = Math.max(0, EV.t - inicioClipEV(c.id)), L = largoClip(c), dur = Math.min(3, Math.max(0.8, L - ini0));
      if (L - ini0 < 0.8) return toast('Mueve la línea roja un poco antes del final del clip');
      (c.zooms = c.zooms || []).push({ ini:+ini0.toFixed(2), dur:+dur.toFixed(2), x:0.5, y:0.5, k:2 });
      guardarProyectoEV(); pintarLineaEV(); pintarInspectorEV(); elegirPuntoZoomEV(c, c.zooms.length - 1);
    };
    box.querySelectorAll('.evZoomItem').forEach(div => {
      const j = +div.dataset.z, z = c.zooms[j];
      div.querySelectorAll('[data-zk]').forEach(inp => { const k = inp.dataset.zk;
        const ap = () => { const v = +inp.value; if (k === 'k'){ z.k = v; inp.nextElementSibling.textContent = v + '×'; } else if (k === 'ini') z.ini = Math.max(0, Math.min(largoClip(c) - 0.3, v || 0)); else z.dur = Math.max(0.6, v || 1); pintarLineaEV(); verEnEV(inicioClipEV(c.id) + z.ini + Math.min(z.dur / 2, 0.8)); };
        inp.oninput = ap; inp.onchange = () => { ap(); guardarProyectoEV(); }; });
      div.querySelector('[data-zpunto]').onclick = () => elegirPuntoZoomEV(c, j);
      div.querySelector('[data-zver]').onclick = () => { const b = inicioClipEV(c.id) + z.ini; reproducirEV(false); verEnEV(Math.max(0, b - 0.5)); EV.pararEn = b + z.dur + 0.5; const fin = EV.pararEn; reproducirEV(true); EV.pararEn = fin; };
      div.querySelector('[data-zquitar]').onclick = () => { c.zooms.splice(j, 1); guardarProyectoEV(); pintarLineaEV(); pintarInspectorEV(); verEnEV(EV.t); };
    });
    $('evInsDup').onclick = () => { const i = EV.p.clips.indexOf(c), n = JSON.parse(JSON.stringify(c)); n.id = nid(); EV.p.clips.splice(i + 1, 0, n); EV.sel = { tipo:'clip', id:n.id }; guardarProyectoEV(); pintarTodoEV(); };
    const mover = d => { const i = EV.p.clips.indexOf(c), j = i + d; if (j < 0 || j >= EV.p.clips.length) return; EV.p.clips.splice(i, 1); EV.p.clips.splice(j, 0, c); guardarProyectoEV(); pintarTodoEV(); };
    $('evInsIzq').onclick = () => mover(-1); $('evInsDer').onclick = () => mover(1);
    return;
  }
  if (s && s.tipo === 'texto'){
    const tx = EV.p.textos.find(x => x.id === s.id); if (!tx){ EV.sel = null; return pintarInspectorEV(); }
    box.innerHTML = `<h4>T Texto</h4>
      <textarea data-t="texto" rows="3" style="width:100%;box-sizing:border-box">${esc(tx.texto)}</textarea>
      <label class="fila"><span>Posición</span><select data-t="pos">${tx.y != null ? '<option value="" selected>Donde lo dejé</option>' : ''}<option value="arriba"${tx.y == null && tx.pos === 'arriba' ? ' selected' : ''}>Arriba</option><option value="centro"${tx.y == null && tx.pos === 'centro' ? ' selected' : ''}>Centro</option><option value="abajo"${tx.y == null && tx.pos === 'abajo' ? ' selected' : ''}>Abajo</option></select></label>
      <p class="hint">También puedes arrastrarlo sobre el video.</p>
      <label class="fila"><span>Animación</span><select data-t="anim">${Object.entries(ANIM_TEXTO_EV).map(([k, n]) => `<option value="${k}"${(tx.anim || 'fade') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="fila"><span>Letra</span><select data-t="fuente">${FUENTES_EV.map(f => `<option style="font-family:'${f}'"${(tx.fuente || 'Poppins') === f ? ' selected' : ''}>${f}</option>`).join('')}</select></label>
      <label class="fila"><span>Tamaño</span><input type="range" min="0.03" max="0.16" step="0.005" data-t="tam" value="${tx.tam}"></label>
      <label class="fila"><span>Color</span><input type="color" data-t="color" value="${tx.color}"></label>
      <label class="filaCheck"><input type="checkbox" data-t="fondo"${tx.fondo ? ' checked' : ''}> Con fondo <input type="color" data-t="fondoColor" value="${/^#[0-9a-f]{6}/i.test(tx.fondo || '') ? tx.fondo.slice(0, 7) : '#000000'}" title="Color del fondo"></label>
      <label class="filaCheck"><input type="checkbox" data-t="borde"${tx.borde ? ' checked' : ''}> Contorno negro (estilo TikTok)</label>
      <label class="filaCheck"><input type="checkbox" data-t="negrita"${tx.negrita !== false ? ' checked' : ''}> Negrita</label>
      <label class="filaCheck"><input type="checkbox" data-t="mayus"${tx.mayus ? ' checked' : ''}> MAYÚSCULAS</label>
      <label class="fila"><span>Aparece en</span><input type="number" step="0.1" min="0" data-t="inicio" value="${tx.inicio.toFixed(1)}"> s</label>
      <label class="fila"><span>Dura</span><input type="number" step="0.1" min="0.3" data-t="dur" value="${tx.dur.toFixed(1)}"> s</label>
      <div class="filaPop"><button class="pb peligro" id="evInsBorrar">🗑 Borrar texto</button></div>`;
    box.querySelectorAll('[data-t]').forEach(inp => { const k = inp.dataset.t;
      const ap = () => { if (k === 'fondo') tx.fondo = inp.checked ? box.querySelector('[data-t="fondoColor"]').value + 'b3' : null;
        else if (k === 'fondoColor'){ tx.fondo = inp.value + 'b3'; box.querySelector('[data-t="fondo"]').checked = true; }
        else if (k === 'borde') tx.borde = inp.checked ? '#000000' : null;
        else if (k === 'mayus') tx.mayus = inp.checked;
        else if (k === 'pos'){ if (!inp.value) return; tx.pos = inp.value; delete tx.y; delete tx.x; }
        else if (k === 'fuente'){ tx.fuente = inp.value; document.fonts.load(`700 40px "${inp.value}"`).then(() => verEnEV(EV.t)).catch(() => {}); }
        else if (k === 'negrita') tx.negrita = inp.checked; else if (k === 'tam' || k === 'inicio' || k === 'dur') tx[k] = Math.max(k === 'dur' ? 0.3 : 0, +inp.value || 0); else tx[k] = inp.value; pintarLineaEV(); verEnEV(EV.t); };
      inp.oninput = ap; inp.onchange = () => { ap(); guardarProyectoEV(); }; inp.addEventListener('keydown', e => e.stopPropagation()); });
    $('evInsBorrar').onclick = borrarSelEV;
    return;
  }
  if (s && s.tipo === 'musica' && EV.p.musica){
    const mu = EV.p.musica;
    box.innerHTML = `<h4>♪ Música de fondo</h4><p><b>${esc(mu.nombre)}</b></p>
      <label class="fila"><span>Volumen</span><input type="range" min="0" max="1" step="0.05" data-mu="vol" value="${mu.vol}"></label>
      <label class="fila"><span>Empezar la canción en</span><input type="number" min="0" step="1" data-mu="desde" value="${mu.desde || 0}"> s</label>
      <div class="filaPop"><button class="pb peligro" id="evQuitarMusica">Quitar la música</button></div>`;
    box.querySelectorAll('[data-mu]').forEach(inp => { inp.oninput = () => { mu[inp.dataset.mu] = +inp.value; sincronizarEV(clipEnEV(EV.t), EV.play); pintarLineaEV(); }; inp.onchange = () => guardarProyectoEV(); });
    $('evQuitarMusica').onclick = () => { EV.p.musica = null; EV.sel = null; pausarTodoEV(); guardarProyectoEV(); pintarTodoEV(); };
    return;
  }
  box.innerHTML = '<p class="hint">Toca un clip, un texto o la música en la línea de tiempo para editarlo.</p>';
}
function pintarMusicaInfoEV(){ const i = $('evMusicaInfo'); if (i) i.innerHTML = EV.p.musica ? `<p class="hint">Ahora suena: <b>${esc(EV.p.musica.nombre)}</b>. Tócala en la línea de tiempo para cambiar el volumen.</p>` : ''; }
async function pintarBibliotecaEV(){
  const b = $('evBiblio'); if (!b) return;
  let ids = []; try { ids = await listarMediosEV(); } catch (e) {}
  const usados = new Set(EV.p.clips.map(c => c.cam && c.cam.blob).filter(Boolean));
  ids = ids.filter(id => !usados.has(id));
  if (!ids.length){ b.innerHTML = '<p class="hint">Aquí aparecen tus grabaciones y archivos.</p>'; return; }
  await Promise.all(ids.map(id => cargarMedioEV(id).catch(() => null)));
  ids = ids.filter(id => !(EV.medios[id] || {}).plantilla);
  if (!ids.length){ b.innerHTML = '<p class="hint">Aquí aparecen tus grabaciones y archivos.</p>'; return; }
  b.innerHTML = ids.map(id => { const m = EV.medios[id] || {}; return `<button class="evMedio" data-id="${id}" title="Agregar al final del video">${m.thumb ? `<img src="${m.thumb}" alt="">` : `<span>${m.tipo === 'audio' ? '♪' : '🎞'}</span>`}<small>${esc(m.nombre || '')}${m.dur && m.tipo !== 'imagen' ? ' · ' + fmtT(m.dur) : ''}</small><i class="evQuitarMedio" data-q="${id}" title="Borrar de mis archivos">✕</i></button>`; }).join('');
  b.querySelectorAll('.evMedio').forEach(x => x.onclick = async e => {
    const q = e.target.closest('[data-q]');
    if (q){ e.stopPropagation(); if (EV.p.clips.some(c => c.blob === q.dataset.q) || (EV.p.capas || []).some(k => k.blob === q.dataset.q) || (EV.p.musica && EV.p.musica.blob === q.dataset.q)) return toast('Ese archivo se usa en tu video: quítalo primero de la línea de tiempo'); if (!confirm('¿Borrar este archivo?')) return; await borrarMedioEV(q.dataset.q); delete EV.medios[q.dataset.q]; pintarBibliotecaEV(); return; }
    const m = await cargarMedioEV(x.dataset.id);
    const hueco = EV.sel && EV.sel.tipo === 'clip' && EV.p.clips.find(c => c.id === EV.sel.id && c.hueco);
    if (m.tipo === 'audio') ponerMusicaEV(x.dataset.id, m); else if (hueco) reemplazarConMedioEV(hueco, x.dataset.id, m); else agregarClipEV(x.dataset.id, m);
  });
}
// ---------- editar ----------
function dividirEV(){
  const r = clipEnEV(EV.t); if (!r) return toast('Pon la línea roja sobre un clip');
  const c = r.c; if (r.local < 0.1 || largoClip(c) - r.local < 0.1) return toast('Mueve la línea roja un poco más adentro del clip');
  const corte = c.ini + r.local * (c.vel || 1), n = JSON.parse(JSON.stringify(c)); n.id = nid(); n.ini = corte; c.fin = corte;
  if (c.zooms){ n.zooms = c.zooms.map(z => ({ ...z, ini:z.ini - r.local })).filter(z => z.ini + z.dur > 0.2).map(z => z.ini < 0 ? { ...z, dur:z.dur + z.ini, ini:0 } : z); c.zooms = c.zooms.filter(z => z.ini < r.local - 0.2).map(z => ({ ...z, dur:Math.min(z.dur, r.local - z.ini) })); }
  n.trans = null;   // al partir un clip, el corte nuevo no lleva transición
  EV.p.clips.splice(r.i + 1, 0, n); EV.sel = { tipo:'clip', id:n.id };
  guardarProyectoEV(); pintarTodoEV(); toast('✂ Clip dividido');
}
function borrarSelEV(){
  const s = EV.sel; if (!s) return toast('Selecciona algo en la línea de tiempo');
  if (s.tipo === 'clip') EV.p.clips = EV.p.clips.filter(c => c.id !== s.id);
  else if (s.tipo === 'texto') EV.p.textos = EV.p.textos.filter(t => t.id !== s.id);
  else if (s.tipo === 'musica'){ EV.p.musica = null; pausarTodoEV(); }
  EV.sel = null; guardarProyectoEV(); pintarTodoEV();
}
function agregarTextoEV(tipo){
  const base = { id:nid(), texto:'Escribe tu texto', inicio:Math.min(EV.t, Math.max(0, totalEV() - 0.5)), dur:3, color:'#ffffff', fuente:'Poppins', negrita:true };
  const t = tipo === 'titulo' ? { ...base, texto:'Título de mi video', pos:'centro', tam:0.1, fondo:null, anim:'pop' }
    : tipo === 'arriba' ? { ...base, pos:'arriba', tam:0.055, fondo:null }
    : tipo === 'tiktok' ? { ...base, texto:'Escribe aquí', pos:'centro', tam:0.075, fondo:null, fuente:'Anton', mayus:true, borde:'#000000', anim:'pop' }
    : tipo === 'etiqueta' ? { ...base, texto:'Etiqueta', pos:'arriba', tam:0.05, fondo:'#ffd60ae6', color:'#111111', anim:'deslizar' }
    : tipo === 'escribir' ? { ...base, texto:'Esto se escribe solo…', pos:'abajo', tam:0.05, fondo:'#000000b3', anim:'escribir', dur:4 }
    : tipo === 'elegante' ? { ...base, texto:'Una frase bonita', pos:'centro', tam:0.07, fondo:null, fuente:'Playfair Display', cursiva:true, negrita:false, anim:'subir' }
    : tipo === 'divertido' ? { ...base, texto:'¡Hola!', pos:'centro', tam:0.09, fondo:null, fuente:'Pacifico', negrita:false, anim:'pop', color:'#ffd60a', borde:'#000000' }
    : { ...base, texto:'Subtítulo', pos:'abajo', tam:0.05, fondo:'rgba(0,0,0,.6)' };
  if (t.fuente !== 'Poppins') document.fonts.load(`700 40px "${t.fuente}"`).then(() => verEnEV(EV.t)).catch(() => {});
  EV.p.textos.push(t); EV.sel = { tipo:'texto', id:t.id }; guardarProyectoEV(); pintarTodoEV(); tabEV('editar');
  setTimeout(() => { const ta = document.querySelector('#evInspector textarea'); if (ta){ ta.focus(); ta.select(); } }, 50);
}
// páginas del diseño → imágenes del video
async function paginasAClipsEV(todas){
  cargando(true);
  try {
    guardarPaginaActual();
    const lista = todas ? paginas.map((p, i) => i) : [actual], seg = Math.max(1, +$('evSegPag').value || 5), fundido = $('evPagFundido').checked, trTipo = $('evPagTrans').value;
    const k = Math.min(2, 1920 / Math.max(W, H));   // la página a buena resolución (lado largo hasta 1920 px)
    for (const i of lista){
      const el = document.createElement('canvas'), sc = new fabric.StaticCanvas(el, { width:Math.round(W * k), height:Math.round(H * k), enableRetinaScaling:false });
      await new Promise(ok => sc.loadFromJSON(paginas[i] || PAGINA_VACIA(), ok)); sc.setZoom(k); sc.renderAll();
      const blob = await new Promise(ok => el.toBlob(ok, 'image/png'));
      const id = nid(); await guardarMedioEV(id, { blob, nombre:($('nombreDiseno').value || 'Diseño') + ' · página ' + (i + 1), tipo:'imagen' });
      const m = await cargarMedioEV(id);
      agregarClipEV(id, m, { fin:seg, fundido, ajuste:'encajar', trans:trTipo !== 'ninguna' && EV.p.clips.length ? { tipo:trTipo, dur:0.7 } : null });
      sc.dispose();
    }
    toast('🖼 ' + lista.length + ' página' + (lista.length > 1 ? 's agregadas' : ' agregada') + ' al video');
  } catch (e) { toast('No se pudieron agregar las páginas: ' + e.message); } finally { cargando(false); }
}

/* ---------- panel de transiciones ---------- */
EV.trElegida = 'disolver';
function destinoTransEV(){
  const cl = EV.p.clips; if (cl.length < 2) return null;
  const s = EV.sel && EV.sel.tipo === 'clip' && cl.find(c => c.id === EV.sel.id);
  if (s && cl.indexOf(s) > 0) return s;
  const r = clipEnEV(EV.t); if (r && r.i > 0) return r.c;
  return cl[1];
}
function pintarTransEV(){
  const g = $('evTransGrid'); if (!g) return;
  const c = destinoTransEV(), info = $('evTrInfo');
  if (!c){ info.textContent = 'Agrega al menos dos clips para poner transiciones entre ellos.'; g.innerHTML = ''; return; }
  const i = EV.p.clips.indexOf(c), actual = c.trans && c.trans.tipo || 'ninguna';
  info.innerHTML = `Entre <b>${esc(EV.p.clips[i - 1].nombre)}</b> y <b>${esc(c.nombre)}</b>. Toca una para verla.`;
  g.innerHTML = Object.entries(TRANS_EV).map(([k, n]) => `<button class="trTile${k === actual ? ' on' : ''}" data-tr="${k}"><span class="trCaja"><i class="trA">A</i><i class="trB">B</i></span><small>${n}</small></button>`).join('');
  $('evTrDur').value = (c.trans && c.trans.dur) || 0.6; $('evTrDurTxt').textContent = (+$('evTrDur').value).toFixed(1) + ' s';
  g.querySelectorAll('.trTile').forEach(b => b.onclick = () => {
    const k = b.dataset.tr; EV.trElegida = k;
    c.trans = k === 'ninguna' ? null : { tipo:k, dur:+$('evTrDur').value };
    guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); verTransEV(c);
  });
}
function verTransEV(c){
  // muestra la transición: un poco antes del corte hasta un poco después
  const b = inicioClipEV(c.id), d = c.trans ? c.trans.dur : 0.6;
  if (EV.play) reproducirEV(false);
  verEnEV(Math.max(0, b - d / 2 - 0.6)); EV.pararEn = Math.min(totalEV(), b + d / 2 + 0.6);
  prepararSnapsEV().then(() => { const fin = EV.pararEn; reproducirEV(true); EV.pararEn = fin; });
}
(function(){
  $('evTrDur').oninput = e => {
    $('evTrDurTxt').textContent = (+e.target.value).toFixed(1) + ' s';
    const c = destinoTransEV(); if (c && c.trans){ c.trans.dur = +e.target.value; verEnEV(EV.t); }
  };
  $('evTrDur').onchange = () => { const c = destinoTransEV(); if (c && c.trans){ guardarProyectoEV(); verTransEV(c); } };
  $('evTrTodos').onclick = () => {
    if (EV.p.clips.length < 2) return toast('Agrega al menos dos clips');
    const k = EV.trElegida === 'ninguna' ? 'disolver' : EV.trElegida, d = +$('evTrDur').value;
    EV.p.clips.forEach((c, i) => { if (i) c.trans = { tipo:k, dur:d }; });
    guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); toast('🔀 «' + TRANS_EV[k] + '» en todos los cortes');
  };
  $('evTrQuitar').onclick = () => { EV.p.clips.forEach(c => { c.trans = null; }); guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); };
  $('evReemplazo').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; const c = EV.p.clips.find(x => x.id === EV.reemplazar); if (f && c) await reemplazarClipEV(c, f);
  };
})();
/* ---------- cambiar la foto o el video de un clip (espacios de plantilla) ---------- */
function abrirReemplazoEV(c){ EV.reemplazar = c.id; $('evReemplazo').click(); }
async function reemplazarClipEV(c, file){
  const tipo = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'imagen' : null;
  if (!tipo) return toast('Elige un video o una foto');
  cargando(true);
  try {
    const id = nid(); await guardarMedioEV(id, { blob:file, nombre:file.name.replace(/\.[^.]+$/, '').slice(0, 60), tipo });
    reemplazarConMedioEV(c, id, await cargarMedioEV(id));
  } catch (e) { toast('No se pudo usar ese archivo: ' + e.message); } finally { cargando(false); }
}
function reemplazarConMedioEV(c, id, m){
  const largo = largoClip(c);
  Object.assign(c, { blob:id, tipo:m.tipo, nombre:m.nombre || c.nombre, ini:0, vel:1, hueco:false, ajuste:'cubrir' });
  c.fin = m.tipo === 'imagen' ? largo : Math.min(m.dur || largo, largo);
  if (m.tipo === 'video' && m.dur > largo + 0.5) toast('🎞 Se usan los primeros ' + fmtT(largo).replace(/\.0$/, '') + ' s del video. Jala la orilla del clip para usar más.');
  EV.sel = { tipo:'clip', id:c.id }; guardarProyectoEV(); pintarTodoEV(); verEnEV(inicioClipEV(c.id) + 0.05);
}

/* ---------- elegir el punto del acercamiento tocando la vista previa ---------- */
function elegirPuntoZoomEV(c, j){
  EV.eligiendoZoom = { c, j }; $('evLienzo').style.cursor = 'crosshair'; $('evLienzo').classList.add('eligiendo');
  const z = c.zooms[j]; reproducirEV(false); verEnEV(inicioClipEV(c.id) + z.ini + 0.01);
  toast('🎯 Toca en el video el lugar al que quieres acercarte');
}
(function(){
  const cv = $('evLienzo');
  cv.addEventListener('pointerdown', e => {
    const el = EV.eligiendoZoom; if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const b = cv.getBoundingClientRect(), z = el.c.zooms[el.j];
    if (z){ z.x = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); z.y = Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)); }
    EV.eligiendoZoom = null; cv.style.cursor = ''; cv.classList.remove('eligiendo');
    guardarProyectoEV(); pintarInspectorEV();
    if (z) verEnEV(inicioClipEV(el.c.id) + z.ini + Math.min(z.dur / 2, 1));
    toast('🔍 Listo. Toca «▶ Ver» para mirarlo en movimiento.');
  }, true);
})();

/* ---------- grabar ---------- */
const tiposGrabacion = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm'];   // MP4 con H.264 primero (WhatsApp, Windows, celulares)
// ventana de pregunta dentro del estudio; devuelve {v, check}
function preguntaEV(titulo, html, botones, textoCheck){
  return new Promise(ok => {
    const d = $('evPregunta'), lab = d.querySelector('.filaCheck');
    d.querySelector('h3').textContent = titulo; d.querySelector('.evPregCuerpo').innerHTML = html;
    lab.hidden = !textoCheck; lab.querySelector('input').checked = false; lab.querySelector('span').textContent = textoCheck || '';
    const acc = d.querySelector('.acciones'); acc.innerHTML = '';
    botones.forEach(b => { const x = document.createElement('button'); x.className = b.clase || 'btnS'; x.textContent = b.t; x.onclick = () => { d.hidden = true; ok({ v:b.v, check:lab.querySelector('input').checked }); }; acc.appendChild(x); });
    d.hidden = false; acc.lastChild && acc.lastChild.focus();
  });
}
const esMacEV = /Mac/i.test(navigator.platform || navigator.userAgent);
function guiaAudioPcHTML(modo){
  if (modo === 'presentacion') return `<p>En la ventana de Chrome, deja elegida <b>esta pestaña</b> y deja activado <b>«Compartir también el audio de la pestaña»</b>.</p><p class="hint">Así se graban los videos o sonidos de tu presentación.</p>`;
  return `<ol class="evPasos">
    <li>En la ventana que abre Chrome elige <b>«Pantalla completa»</b> (o <b>«Pestaña de Chrome»</b> si lo que suena está en una pestaña).</li>
    <li>Activa el interruptor <b>«Compartir audio del sistema»</b>${esMacEV ? '' : ' (o «Compartir también el audio de la pestaña»)'} abajo a la izquierda.</li>
    <li>Toca <b>Compartir</b>.</li></ol>
    <p class="hint">⚠ Si eliges una <b>ventana</b> suelta, Chrome no comparte su sonido.${esMacEV ? ' En Mac, el audio de pantalla completa necesita Chrome actualizado y macOS 14 o más nuevo; con «Pestaña» siempre funciona.' : ''}</p>`;
}
function sinAudioPcHTML(sup){
  const que = sup === 'window' ? 'Elegiste una <b>ventana</b>: Chrome no comparte el sonido de las ventanas.' : sup === 'monitor' ? 'Elegiste la pantalla completa, pero el interruptor <b>«Compartir audio del sistema»</b> quedó apagado.' : 'El interruptor de audio quedó apagado al compartir.';
  return `<p>${que}</p><p>Vuelve a elegir <b>«Pantalla completa»</b> o una <b>pestaña</b> y activa el audio antes de tocar Compartir.</p><p class="hint">Tu voz con el micrófono sí se graba de todos modos.</p>`;
}
const mimeGrab = () => window.MediaRecorder ? tiposGrabacion.find(x => MediaRecorder.isTypeSupported(x)) || '' : '';
let GR = null;
async function grabarEV(modo, sinGuia){
  if (GR) return toast('Ya estás grabando');
  if (!window.MediaRecorder) return toast('Este navegador no puede grabar. Usa Chrome o Edge en computadora.');
  const quiereMic = $('evMic').checked, quierePc = $('evAudioPc').checked;
  const pistas = [];
  let pantalla = null, cam = null, mic = null;
  const usaPantalla = modo === 'pantalla' || modo === 'ambas' || modo === 'presentacion';
  // cámara del teléfono (si está conectado): graba allá con toda su calidad
  const tel = modo !== 'pantalla' && typeof telefonoListoEV === 'function' && telefonoListoEV();
  const vozTel = tel && (modo === 'camara' || TEL.vozDelTel);
  // guía: dónde activar el audio de la computadora en la ventana de Chrome
  if (usaPantalla && quierePc && !sinGuia && !leerLS('disenador_guiaAudioPc')){
    const r = await preguntaEV('🔊 Para grabar el sonido de tu computadora', guiaAudioPcHTML(modo), [{ t:'Cancelar', v:'no', clase:'btnS' }, { t:'Entendido, elegir pantalla', v:'si', clase:'btnP' }], 'No volver a mostrar');
    if (r.v !== 'si') return;
    if (r.check) guardarLS('disenador_guiaAudioPc', '1');
  }
  try {
    if (usaPantalla){
      pantalla = await navigator.mediaDevices.getDisplayMedia({ video:{ frameRate:30, width:{ ideal:1920 }, height:{ ideal:1080 } },
        audio:quierePc ? { echoCancellation:false, noiseSuppression:false, autoGainControl:false, suppressLocalAudioPlayback:false } : false,
        preferCurrentTab:modo === 'presentacion', selfBrowserSurface:modo === 'presentacion' ? 'include' : 'exclude', surfaceSwitching:'include',
        systemAudio:quierePc ? 'include' : 'exclude', windowAudio:quierePc ? 'system' : 'exclude' });
      pistas.push(pantalla);
      // pidió el audio de la compu pero no se compartió: avisar antes de empezar
      if (quierePc && !pantalla.getAudioTracks().length){
        const sup = (pantalla.getVideoTracks()[0].getSettings() || {}).displaySurface;
        const r = await preguntaEV('🔇 No se compartió el sonido de la computadora', sinAudioPcHTML(sup), [{ t:'Grabar sin ese sonido', v:'sigue', clase:'btnS' }, { t:'↺ Volver a elegir con sonido', v:'otra', clase:'btnP' }]);
        if (r.v === 'otra'){ pistas.forEach(st => st.getTracks().forEach(t => t.stop())); return grabarEV(modo, true); }
      }
    }
    if (!tel && (modo === 'camara' || modo === 'ambas' || modo === 'presentacion')){
      try { cam = await navigator.mediaDevices.getUserMedia({ video:{ width:{ ideal:1280 }, height:{ ideal:720 }, facingMode:'user' }, audio:false }); }
      catch (e) {
        if (!/NotFound|NotReadable|Overconstrained|DevicesNotFound/i.test(e.name)) throw e;
        // la compu no tiene cámara (o está ocupada): ofrecer la del teléfono
        pistas.forEach(st => st.getTracks().forEach(t => t.stop()));
        const r = await preguntaEV('📷 No encontré una cámara en esta compu', '<p>¿Quieres usar la cámara de tu <b>teléfono</b>? Escaneas un código y listo; el teléfono graba con toda su calidad.</p>', [{ t:'Cancelar', v:'no', clase:'btnS' }, { t:'📱 Usar mi teléfono', v:'tel', clase:'btnP' }]);
        if (r.v === 'tel') conectarTelefonoEV();
        return;
      }
      pistas.push(cam);
    }
    if (quiereMic && !vozTel){
      try { mic = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true } }); pistas.push(mic); }
      catch (e) { toast('No se pudo usar el micrófono; se grabará sin tu voz.'); }
    }
  } catch (e) {
    pistas.forEach(s => s.getTracks().forEach(t => t.stop()));
    return toast(/NotAllowed|Permission/i.test(e.name + e.message) ? 'Necesitas dar permiso para grabar (pantalla, cámara o micrófono).' : 'No se pudo empezar a grabar: ' + e.message);
  }
  // sonido: computadora + micrófono en una sola pista
  const ctx = audioEV(), mezcla = ctx.createMediaStreamDestination();
  [pantalla, mic].forEach(s => { if (s && s.getAudioTracks().length){ try { ctx.createMediaStreamSource(s).connect(mezcla); } catch (e) {} } });
  const hayAudio = (pantalla && pantalla.getAudioTracks().length) || (mic && mic.getAudioTracks().length);
  const fuenteV = pantalla || cam;
  const principal = fuenteV ? new MediaStream([...fuenteV.getVideoTracks(), ...(hayAudio ? mezcla.stream.getAudioTracks() : [])]) : null;
  const mime = mimeGrab();
  const crearRec = (stream, bps) => new MediaRecorder(stream, mime ? { mimeType:mime, videoBitsPerSecond:bps } : {});
  GR = { modo, pistas, partes:[], partesCam:[], recP:principal ? crearRec(principal, 5e6) : null, recC:(pantalla && cam) ? crearRec(new MediaStream(cam.getVideoTracks()), 1.5e6) : null, segundos:0, pausado:false, tel, vozTel, parte:1, bps:{ P:5e6, C:1.5e6 } };
  if (GR.recP) GR.recP.ondataavailable = e => e.data.size && GR.partes.push(e.data);
  if (GR.recC) GR.recC.ondataavailable = e => e.data.size && GR.partesCam.push(e.data);
  // vista en vivo de la cámara (solo cámara)
  if (!pantalla && (cam || (tel && TEL.stream))){ const v = $('evCamVivo').querySelector('video'); v.srcObject = cam || TEL.stream; v.classList.toggle('sinEspejo', !cam && TEL.info.camara === 'trasera'); $('evCamVivo').hidden = false; }
  // si deja de compartir la pantalla desde el aviso del navegador, se detiene
  if (pantalla) pantalla.getVideoTracks()[0].addEventListener('ended', () => detenerGrabacionEV());
  if ($('evCuenta').checked) await cuentaRegresivaEV();
  if (!GR) return;
  if (GR.recP) GR.recP.start(1000); if (GR.recC) GR.recC.start(1000);
  if (tel){ GR.desfaseTel = 0; empezarTelEV().then(d => { if (GR) GR.desfaseTel = GR.recP ? d : 0; }); }
  GR.medidores = [];
  [['evNivelMic', mic], ['evNivelPc', pantalla]].forEach(([id, st]) => {
    const el = $(id); el.hidden = !(st && st.getAudioTracks().length); if (el.hidden) return;
    try { const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(st).connect(an); GR.medidores.push([el.querySelector('i'), an, new Uint8Array(an.fftSize)]); } catch (e) {}
  });
  const medir = () => { if (!GR) return; GR.medidores.forEach(([i, an, buf]) => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); i.style.width = Math.min(100, m / 128 * 160) + '%'; }); GR.rafNivel = requestAnimationFrame(medir); };
  medir();
  GR.inicio = Date.now();
  $('evGrabando').hidden = false; $('evGrabParte').hidden = true;
  $('evGrabCortar').hidden = $('evGrabRepetir').hidden = !!tel;   // con el teléfono no se puede cortar en partes
  GR.reloj = setInterval(() => { if (!GR || GR.pausado) return; GR.segundos += 0.5; $('evGrabTiempo').textContent = fmtT(GR.segundos).replace(/\.\d$/, ''); }, 500);
  if (modo === 'presentacion'){
    // se cierra el estudio y empieza la presentación del diseño
    $('estudioVideo').classList.remove('abierto');
    $('evGrabando').classList.add('flotante'); document.body.appendChild($('evGrabando'));
    setTimeout(() => { try { presentar(0); } catch (e) {} }, 300);
    toast('● Grabando tu presentación. Al terminar, sal con Esc y toca «Detener».');
  }
}
function cuentaRegresivaEV(){
  return new Promise(ok => {
    const c = $('evCuentaAtras'); c.hidden = false; let n = 3; c.textContent = n;
    const iv = setInterval(() => { n--; if (n <= 0){ clearInterval(iv); c.hidden = true; ok(); } else c.textContent = n; }, 1000);
  });
}
function pausarGrabacionEV(){
  if (!GR) return;
  GR.pausado = !GR.pausado;
  [GR.recP, GR.recC].forEach(r => { if (!r) return; try { GR.pausado ? r.pause() : r.resume(); } catch (e) {} });
  if (GR.tel) enviarTel({ t:GR.pausado ? 'pausa' : 'seguir' });
  $('evGrabPausa').textContent = GR.pausado ? '● Seguir' : '❚❚ Pausa';
}
async function detenerGrabacionEV(){
  const g = GR; if (!g || g.parando) return; g.parando = true;
  clearInterval(g.reloj); cancelAnimationFrame(g.rafNivel);
  const parar = r => new Promise(ok => { if (!r || r.state === 'inactive') return ok(); r.onstop = ok; try { r.stop(); } catch (e) { ok(); } });
  await Promise.all([parar(g.recP), parar(g.recC)]);
  g.pistas.forEach(s => s.getTracks().forEach(t => t.stop()));
  $('evGrabando').hidden = true; $('evCamVivo').hidden = true;
  const deTel = g.tel ? await terminarTelEV() : null;
  $('evGrabando').hidden = true; $('evCamVivo').hidden = true; $('evCamVivo').querySelector('video').srcObject = null;
  const barra = $('evGrabando'); barra.classList.remove('flotante'); $('estudioVideo').appendChild(barra);
  GR = null;
  if (!$('estudioVideo').classList.contains('abierto')) await abrirEstudioVideo();
  if (!g.partes.length && !deTel && g.parte > 1) return toast('✓ Listo: tus ' + (g.parte - 1) + ' partes están en la línea de tiempo');
  if (!g.partes.length && !deTel) return toast(g.tel ? 'No llegó el video del teléfono. Guárdalo desde el teléfono con «Guardar en este teléfono» y súbelo en ⬆ Subir.' : 'La grabación quedó vacía');
  cargando(true);
  try {
    const nombreT = { pantalla:'Grabación de pantalla', camara:'Video de cámara', ambas:'Pantalla con cámara', presentacion:'Mi presentación' }[g.modo] + ' ' + new Date().toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
    // solo cámara del teléfono: el video del teléfono es el clip
    if (deTel && !g.partes.length){
      const id = nid(); await guardarMedioEV(id, { blob:deTel.blob, nombre:nombreT + ' (teléfono)', tipo:'video', dur:deTel.dur });
      const m = await cargarMedioEV(id), vertical = m.h > m.w, fmtVertical = (FORMATOS_EV[EV.p.formato] || [16, 9])[1] > (FORMATOS_EV[EV.p.formato] || [16, 9])[0];
      agregarClipEV(id, m, { ajuste:vertical === fmtVertical ? 'cubrir' : 'encajar' });
      return toast('✓ Video del teléfono listo (' + (m.w || '?') + '×' + (m.h || '?') + ', ' + fmtT(m.dur).replace(/\.\d$/, '') + ')');
    }
    if (g.tel && !deTel) toast('⚠ No llegó el video del teléfono: se guardó solo la pantalla. En el teléfono puedes usar «Guardar en este teléfono».');
    await guardarGrabacionEV(g, g.partes, g.partesCam, g.segundos, g.parte > 1 ? g.parte : 0, deTel);
  } catch (e) { toast('No se pudo guardar la grabación: ' + e.message); } finally { cargando(false); }
}

// guarda una grabación (o una parte de ella) como clip en la línea de tiempo
async function guardarGrabacionEV(g, partes, partesCam, segundos, nParte, deTel){
  const tipo = (g.recP.mimeType || 'video/webm').split(';')[0];
  const nombre = { pantalla:'Grabación de pantalla', camara:'Video de cámara', ambas:'Pantalla con cámara', presentacion:'Mi presentación' }[g.modo] + ' ' + new Date().toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' }) + (nParte ? ' · parte ' + nParte : '');
  const id = nid(), dur = Math.max(0.5, segundos);
  await guardarMedioEV(id, { blob:new Blob(partes, { type:tipo }), nombre, tipo:'video', dur });
  const m = await cargarMedioEV(id);
  let camExtra = null;
  if (partesCam.length){
    const idc = nid(); await guardarMedioEV(idc, { blob:new Blob(partesCam, { type:tipo }), nombre:nombre + ' (cámara)', tipo:'video', dur });
    await cargarMedioEV(idc); camExtra = { blob:idc, x:0.86, y:0.8, tam:0.28, forma:'circulo', visible:true };
  }
  if (deTel){
    const idc = nid(); await guardarMedioEV(idc, { blob:deTel.blob, nombre:nombre + ' (teléfono)', tipo:'video', dur:deTel.dur });
    await cargarMedioEV(idc); camExtra = { blob:idc, x:0.86, y:0.8, tam:0.28, forma:'circulo', visible:true, desfase:g.desfaseTel || 0, conAudio:!!g.vozTel };
  }
  const c = agregarClipEV(id, m, { fin:Math.min(m.dur || dur, dur + 0.5) || m.dur, cam:camExtra });
  if (typeof despuesDeGrabarEV === 'function') despuesDeGrabarEV(c);
  toast('✓ ' + (nParte ? 'Parte ' + nParte + ' lista' : 'Grabación lista') + ' en tu línea de tiempo (' + fmtT(dur).replace(/\.\d$/, '') + ').' + (camExtra && !nParte ? ' Arrastra la burbuja para moverla.' : ''));
  return c;
}
// ✂ cortar: lo grabado hasta aquí queda como un clip y se sigue grabando la parte siguiente
// ↺ repetir: se borra lo que llevas de esta parte y vuelves a empezarla (sin dejar de grabar)
async function cortarParteEV(repetir){
  const g = GR; if (!g || g.parando || g.cortando) return;
  if (g.tel) return toast('Con la cámara del teléfono no se puede cortar en partes: usa ❚❚ Pausa o ■ Detener');
  g.cortando = true;
  const parar = r => new Promise(ok => { if (!r || r.state === 'inactive') return ok(); r.onstop = ok; try { r.stop(); } catch (e) { ok(); } });
  await Promise.all([parar(g.recP), parar(g.recC)]);
  const partes = g.partes, partesCam = g.partesCam, seg = g.segundos;
  const nuevo = (r, bps, destino) => { if (!r) return null; const n = new MediaRecorder(r.stream, r.mimeType ? { mimeType:r.mimeType, videoBitsPerSecond:bps } : {}); n.ondataavailable = e => e.data.size && g[destino].push(e.data); return n; };
  g.partes = []; g.partesCam = []; g.segundos = 0;
  g.recP = nuevo(g.recP, g.bps.P, 'partes'); g.recC = nuevo(g.recC, g.bps.C, 'partesCam');
  if (g.pausado){ g.pausado = false; $('evGrabPausa').textContent = '❚❚ Pausa'; }
  if (g.recP) g.recP.start(1000); if (g.recC) g.recC.start(1000);
  $('evGrabTiempo').textContent = '0:00';
  g.cortando = false;
  if (repetir) return toast('↺ Se borró esa parte. Vuelve a empezar: ya estás grabando otra vez.');
  if (!partes.length || seg < 0.4) return toast('Esa parte estaba vacía; sigues grabando.');
  const n = g.parte++;
  $('evGrabParte').hidden = false; $('evGrabParte').textContent = 'Parte ' + g.parte;
  try { await guardarGrabacionEV(g, partes, partesCam, seg, n); toast('✂ Parte ' + n + ' guardada. Sigues grabando la parte ' + g.parte + '.'); }
  catch (e) { toast('No se pudo guardar la parte: ' + e.message); }
}

/* ---------- exportar ---------- */
async function exportarEV(){
  if (!hayAlgoEV()) return toast('Tu video está vacío: graba o agrega algo primero');
  if (!window.MediaRecorder) return toast('Este navegador no puede crear videos. Usa Chrome o Edge.');
  const cv = $('evLienzo'), total = totalEV();
  reproducirEV(false); audioEV();
  await prepararSnapsEV();
  const stream = cv.captureStream(30);
  EV.recDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  // formatos a probar: primero el MP4 armado a mano (H.264 + AAC, suena en Windows, WhatsApp y celulares); luego los de la grabadora
  const intento = EV.intentoExport || 0, bps = typeof CALIDADES_EV !== 'undefined' ? CALIDADES_EV[calidadEV()].bps : 6e6;
  const { rec, total:candidatos } = await grabadorExportEV(stream, intento, cv.width, cv.height, bps);
  const partes = []; rec.ondataavailable = e => e.data.size && partes.push(e.data);
  // la grabadora del navegador puede detenerse sola (falta de memoria, error del códec…): se detecta y no se espera para siempre
  let recDetenida = false, alDetener = null, errorRec = null;
  rec.onstop = () => { recDetenida = true; if (alDetener) alDetener(); };
  rec.onerror = e => { errorRec = (e && e.error && (e.error.message || e.error.name)) || 'error de la grabadora'; console.warn('exportar:', errorRec); };
  EV.cancelado = false; EV.exportando = true; $('evExportando').hidden = false;
  let tAnt = -1, desde = performance.now();
  const prog = setInterval(() => {
    $('evProg').style.width = Math.min(100, EV.t / total * 100) + '%';
    if (EV.t !== tAnt){ tAnt = EV.t; desde = performance.now(); }
    const quieto = !EV.pausaExport && !document.hidden && performance.now() - desde > 8000;
    $('evProgTxt').textContent = fmtT(EV.t) + ' de ' + fmtT(total) + (EV.pausaExport ? ' — ⏸ en pausa: regresa a esta ventana para que siga' : quieto ? ' — parece detenido; si no avanza, toca Cancelar y vuelve a exportar' : '');
    if (EV.cancelado && EV.play) reproducirEV(false);
    // a los 3 s ya debe haber algo grabado; si no, ese formato no sirve en esta compu y se prueba otro de una vez
    if (!errorRec && !recDetenida && EV.play && EV.t > 3 && !(rec.esWC ? rec.cuadros : partes.length)){ errorRec = 'ese formato no grabó nada'; try { rec.stop(); } catch (e) {} }
    if (recDetenida && EV.play && !EV.cancelado){ errorRec = errorRec || 'la grabadora se detuvo'; reproducirEV(false); if (EV.alTerminar){ const f = EV.alTerminar; EV.alTerminar = null; f(); } }
  }, 200);
  // Chrome deja de dibujar cuando la ventana se oculta o se tapa: se pausa y se retoma al volver (el video no se salta partes)
  const alOcultar = () => {
    if (!EV.exportando || EV.cancelado) return;
    if (document.hidden && EV.play && EV.t < total - 0.1){ EV.pausaExport = true; try { rec.pause(); } catch (e) {} reproducirEV(false); }
    else if (!document.hidden && EV.pausaExport){ verEnEV(EV.t); setTimeout(() => { if (!EV.pausaExport || EV.cancelado) return; EV.pausaExport = false; try { rec.resume(); } catch (e) {} reproducirEV(true); }, 500); }
  };
  document.addEventListener('visibilitychange', alOcultar);
  // se cargan los primeros cuadros antes de empezar
  verEnEV(0); await new Promise(r => setTimeout(r, 400));
  rec.start(500);
  await new Promise(ok => { EV.alTerminar = ok; reproducirEV(true); const vigila = setInterval(() => { if (EV.cancelado || (!EV.play && !EV.pausaExport && !prepSnapsEV)){ clearInterval(vigila); setTimeout(ok, 300); } }, 200); });
  document.removeEventListener('visibilitychange', alOcultar); EV.pausaExport = false;
  await new Promise(ok => {
    if (recDetenida || rec.state === 'inactive') return ok();
    alDetener = ok; try { rec.stop(); } catch (e) { ok(); }
    setTimeout(ok, rec.esWC ? 30000 : 4000);   // por si el navegador nunca avisa (el MP4 a mano tarda unos segundos en cerrarse)
  });
  stream.getVideoTracks().forEach(t => t.stop());
  clearInterval(prog); EV.exportando = false; $('evExportando').hidden = true;
  if (EV.cancelado){ EV.intentoExport = 0; return toast('Exportación cancelada'); }
  // falló al empezar: se intenta solo con el siguiente formato
  if ((!partes.length || (errorRec && EV.t < 6)) && intento + 1 < candidatos){
    EV.intentoExport = intento + 1;
    toast('Ese formato no funcionó en esta compu' + (errorRec ? ' (' + errorRec + ')' : '') + '; probando otro…');
    await new Promise(r => setTimeout(r, 300));
    return exportarEV();
  }
  EV.intentoExport = 0;
  if (!partes.length) return toast('⚠ No se pudo crear el video' + (errorRec ? ' (' + errorRec + ')' : '') + '. Prueba con Calidad «Normal (720p)» y deja la ventana a la vista.');
  const tipo = (rec.mimeType || 'video/webm').split(';')[0], ext = tipo.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(partes, { type:tipo });
  bajarBlob(blob, (EV.p.nombre || 'Mi video').replace(/[\\/:*?"<>|]/g, '') + '.' + ext);
  toast('✓ Video descargado (' + (blob.size / 1048576).toFixed(1) + ' MB, ' + ext.toUpperCase() + ')' + (ext === 'webm' ? '. Si WhatsApp no lo acepta, créalo desde Chrome actualizado (sale en MP4).' : ''));
  if (errorRec && EV.t < total - 1) setTimeout(() => toast('⚠ La grabadora del navegador se detuvo en ' + fmtT(EV.t) + ': se descargó hasta ahí. Prueba con Calidad «Normal (720p)» y deja la ventana a la vista.'), 2500);
}
/* =========================================================
   PLANTILLAS DE VIDEO (Reels, TikTok, Instagram, YouTube y escuela)
   Cada plantilla arma escenas con fondo de color, textos animados y transiciones.
   Cada escena es un «espacio»: toca la vista previa (o «Poner mi foto o video») para cambiarla por tu foto o video.
   También: arrastrar los textos sobre el video y soltar un archivo sobre la vista previa para reemplazar la escena.
   ========================================================= */
const CATS_PLANTILLA_EV = { todas:'Todas', reels:'Reels y TikTok', insta:'Instagram', youtube:'YouTube', escuela:'Escuela' };
// atajos para escribir las plantillas
const TT = (texto, y, tam, extra = {}) => ({ texto, y, tam, ...extra });
const PLANTILLAS_EV = [
  { id:'tips', nombre:'3 tips', cats:['reels'], formato:'9:16', fuente:'Anton', estilo:{ mayus:true, borde:'#000000', anim:'pop' }, trans:'empujarIzq',
    escenas:[
      { dur:2.6, bg:['#ff3d7f', '#7b2ff7'], deco:'circulos', textos:[TT('3 tips para\nestudiar mejor', 0.42, 0.075), TT('(el #3 es el mejor) 👇', 0.6, 0.032, { fuente:'Poppins', mayus:false, borde:null, anim:'subir', desde:0.6 })] },
      { dur:3.2, bg:['#0f172a', '#1e293b'], deco:'puntos', textos:[TT('1', 0.2, 0.14, { color:'#ffd60a' }), TT('Haz resúmenes con tus propias palabras', 0.8, 0.042, { fuente:'Poppins', mayus:false, borde:null, fondo:'#000000b3', anim:'escribir', desde:0.3 })] },
      { dur:3.2, bg:['#052e2b', '#0f766e'], deco:'puntos', textos:[TT('2', 0.2, 0.14, { color:'#5eead4' }), TT('Estudia 25 minutos y descansa 5', 0.8, 0.042, { fuente:'Poppins', mayus:false, borde:null, fondo:'#000000b3', anim:'escribir', desde:0.3 })] },
      { dur:3.2, bg:['#3b0764', '#7e22ce'], deco:'puntos', textos:[TT('3', 0.2, 0.14, { color:'#f0abfc' }), TT('Explícaselo a alguien más', 0.8, 0.042, { fuente:'Poppins', mayus:false, borde:null, fondo:'#000000b3', anim:'escribir', desde:0.3 })] },
      { dur:2.6, bg:['#7b2ff7', '#ff3d7f'], deco:'circulos', trans:'zoom', textos:[TT('Sígueme\npara más', 0.44, 0.08), TT('❤  💬  ↗', 0.6, 0.05, { borde:null, anim:'subir', desde:0.5 })] }
    ] },
  { id:'antesdespues', nombre:'Antes y después', cats:['reels', 'insta'], formato:'9:16', fuente:'Bebas Neue', estilo:{ anim:'deslizar' }, trans:'barrido',
    escenas:[
      { dur:3, bg:['#374151', '#111827'], deco:'marco', textos:[TT('ANTES', 0.1, 0.06, { fondo:'#ef4444e6' })] },
      { dur:3.5, bg:['#065f46', '#10b981'], deco:'marco', trDur:1, textos:[TT('DESPUÉS', 0.1, 0.06, { fondo:'#22c55ee6' }), TT('✨ ¿Qué te parece? ✨', 0.86, 0.04, { fuente:'Poppins', anim:'subir', desde:0.8 })] }
    ] },
  { id:'vlog', nombre:'Un día en mi vida', cats:['reels'], formato:'9:16', fuente:'Poppins', estilo:{ anim:'deslizar', fondo:'#ffffffe6', color:'#111111' }, trans:'zoom',
    escenas:[
      { dur:2.2, bg:['#f59e0b', '#ef4444'], deco:'ondas', zoom:true, textos:[TT('UN DÍA EN\nMI VIDA', 0.45, 0.085, { fuente:'Bebas Neue', fondo:null, color:'#ffffff', anim:'pop' })] },
      { dur:1.7, bg:['#fde68a', '#f59e0b'], zoom:true, textos:[TT('7:00 am ☀️', 0.1, 0.04)] },
      { dur:1.7, bg:['#bfdbfe', '#3b82f6'], zoom:true, trans:'deslizarArriba', textos:[TT('9:00 am 📚', 0.1, 0.04)] },
      { dur:1.7, bg:['#fecaca', '#ef4444'], zoom:true, textos:[TT('2:00 pm 🍜', 0.1, 0.04)] },
      { dur:1.7, bg:['#bbf7d0', '#22c55e'], zoom:true, trans:'deslizarArriba', textos:[TT('6:00 pm 🏃', 0.1, 0.04)] },
      { dur:2.2, bg:['#312e81', '#0f172a'], zoom:true, textos:[TT('10:00 pm 🌙', 0.1, 0.04), TT('¿Cómo es tu día?', 0.82, 0.045, { fondo:null, color:'#ffffff', anim:'subir', desde:0.6 })] }
    ] },
  { id:'tutorial', nombre:'Tutorial paso a paso', cats:['reels', 'escuela'], formato:'9:16', fuente:'Montserrat', estilo:{ anim:'subir' }, trans:'deslizarIzq',
    escenas:[
      { dur:2.8, bg:['#0ea5e9', '#6366f1'], deco:'circulos', textos:[TT('CÓMO HACER\nUN MAPA MENTAL', 0.42, 0.06, { anim:'pop' }), TT('en 3 pasos', 0.57, 0.04, { negrita:false, desde:0.5 })] },
      { dur:3.2, bg:['#e0f2fe', '#bae6fd'], deco:'lineas', textos:[TT('PASO 1', 0.1, 0.045, { fondo:'#0ea5e9e6' }), TT('Escribe el tema al centro', 0.86, 0.04, { fondo:'#000000b3', desde:0.4 })] },
      { dur:3.2, bg:['#ede9fe', '#ddd6fe'], deco:'lineas', textos:[TT('PASO 2', 0.1, 0.045, { fondo:'#6366f1e6' }), TT('Saca ramas con las ideas principales', 0.86, 0.04, { fondo:'#000000b3', desde:0.4 })] },
      { dur:3.2, bg:['#fae8ff', '#f5d0fe'], deco:'lineas', textos:[TT('PASO 3', 0.1, 0.045, { fondo:'#c026d3e6' }), TT('Agrega dibujos y colores', 0.86, 0.04, { fondo:'#000000b3', desde:0.4 })] },
      { dur:2.5, bg:['#22c55e', '#0ea5e9'], deco:'confeti', trans:'circulo', textos:[TT('¡LISTO! ✅', 0.45, 0.08, { anim:'pop' })] }
    ] },
  { id:'evento', nombre:'Anuncio de evento', cats:['reels', 'escuela', 'insta'], formato:'9:16', fuente:'Anton', estilo:{ mayus:true, anim:'pop' }, trans:'blanco',
    escenas:[
      { dur:1.8, bg:['#facc15', '#f97316'], deco:'lineas', textos:[TT('¡ATENCIÓN!', 0.45, 0.1, { color:'#111111' })] },
      { dur:2.6, bg:['#1d4ed8', '#7c3aed'], deco:'circulos', textos:[TT('Feria de\nciencias', 0.45, 0.09)] },
      { dur:2.4, bg:['#0f172a', '#1e3a8a'], deco:'puntos', trans:'deslizarIzq', textos:[TT('📅 15 de noviembre', 0.42, 0.055), TT('📍 Patio principal · 10:00 am', 0.55, 0.035, { fuente:'Poppins', anim:'subir', desde:0.5 })] },
      { dur:2.4, bg:['#f97316', '#ef4444'], deco:'confeti', trans:'zoom', textos:[TT('¡No faltes!', 0.45, 0.1)] }
    ] },
  { id:'frase', nombre:'Frase del día', cats:['reels', 'insta'], formato:'9:16', fuente:'Playfair Display', estilo:{ negrita:false, cursiva:true, anim:'escribir' },
    escenas:[
      { dur:7, bg:['#1f2937', '#4b5563'], deco:'marco', zoom:true, textos:[TT('“El éxito es la suma de pequeños esfuerzos repetidos día tras día.”', 0.45, 0.05, { dura:6.6 }), TT('— Robert Collier', 0.62, 0.032, { fuente:'Poppins', cursiva:false, anim:'subir', desde:3.5 })] }
    ] },
  { id:'carrusel', nombre:'Carrusel de fotos', cats:['insta'], formato:'1:1', fuente:'Pacifico', estilo:{ negrita:false, anim:'subir' }, trans:'disolver',
    escenas:[
      { dur:2.6, bg:['#fb7185', '#f59e0b'], deco:'circulos', zoom:true, textos:[TT('Mis fotos favoritas', 0.5, 0.09, { anim:'pop' })] },
      { dur:2.4, bg:['#a78bfa', '#60a5fa'], zoom:true, textos:[] },
      { dur:2.4, bg:['#34d399', '#22d3ee'], zoom:true, textos:[] },
      { dur:2.4, bg:['#f472b6', '#c084fc'], zoom:true, textos:[] },
      { dur:2.6, bg:['#f59e0b', '#fb7185'], zoom:true, textos:[TT('Gracias por ver ❤', 0.85, 0.06)] }
    ] },
  { id:'promo', nombre:'Promoción / venta', cats:['insta', 'reels'], formato:'4:5', fuente:'Montserrat', estilo:{ mayus:true, anim:'pop' }, trans:'deslizarIzq',
    escenas:[
      { dur:2, bg:['#111827', '#374151'], deco:'lineas', textos:[TT('Nuevo', 0.45, 0.1, { color:'#facc15' })] },
      { dur:2.8, bg:['#fef3c7', '#fde68a'], deco:'marco', textos:[TT('Galletas caseras', 0.12, 0.05, { fondo:'#111827e6' })] },
      { dur:2.4, bg:['#dc2626', '#f97316'], deco:'confeti', trans:'zoom', textos:[TT('-20% hoy', 0.45, 0.12, { borde:'#000000' })] },
      { dur:2.6, bg:['#111827', '#1f2937'], deco:'puntos', textos:[TT('Pide las tuyas 📩', 0.45, 0.06), TT('@tu_usuario', 0.56, 0.035, { mayus:false, negrita:false, anim:'subir', desde:0.5 })] }
    ] },
  { id:'cumple', nombre:'Feliz cumpleaños', cats:['insta'], formato:'1:1', fuente:'Pacifico', estilo:{ negrita:false, anim:'pop', borde:'#000000' }, trans:'circulo',
    escenas:[
      { dur:3, bg:['#f472b6', '#a855f7'], deco:'confeti', textos:[TT('¡Feliz\ncumpleaños!', 0.45, 0.11)] },
      { dur:3, bg:['#fbbf24', '#f472b6'], deco:'confeti', zoom:true, textos:[TT('Nombre', 0.82, 0.08)] },
      { dur:3, bg:['#a855f7', '#6366f1'], deco:'confeti', textos:[TT('🎂 🎉 🎈', 0.45, 0.1, { borde:null }), TT('Que se cumplan tus deseos', 0.6, 0.05, { fuente:'Poppins', borde:null, anim:'subir', desde:0.5 })] }
    ] },
  { id:'intro', nombre:'Intro de YouTube', cats:['youtube'], formato:'16:9', fuente:'Bebas Neue', estilo:{ anim:'pop' }, trans:'circulo',
    escenas:[
      { dur:2.2, bg:['#ef4444', '#7f1d1d'], deco:'circulos', textos:[TT('NOMBRE DEL CANAL', 0.47, 0.14)] },
      { dur:2.6, bg:['#0f172a', '#1e293b'], deco:'lineas', textos:[TT('Video nuevo cada semana', 0.45, 0.08, { fuente:'Poppins', anim:'subir' }), TT('🔔 Suscríbete', 0.62, 0.06, { fuente:'Poppins', fondo:'#ef4444e6', anim:'deslizar', desde:0.6 })] }
    ] },
  { id:'expo', nombre:'Exposición de clase', cats:['escuela', 'youtube'], formato:'16:9', fuente:'Montserrat', estilo:{ anim:'subir' }, trans:'deslizarIzq',
    escenas:[
      { dur:3.5, bg:['#1e3a8a', '#0ea5e9'], deco:'marco', textos:[TT('Tema de la exposición', 0.42, 0.09, { anim:'pop' }), TT('Nombre · Grupo · Fecha', 0.6, 0.045, { negrita:false, desde:0.6 })] },
      { dur:4, bg:['#f8fafc', '#e2e8f0'], deco:'lineas', textos:[TT('Introducción', 0.1, 0.06, { fondo:'#1e3a8ae6' }), TT('¿De qué trata y por qué importa?', 0.86, 0.045, { fondo:'#000000b3', desde:0.5 })] },
      { dur:4, bg:['#f8fafc', '#e2e8f0'], deco:'lineas', textos:[TT('Punto 1', 0.1, 0.06, { fondo:'#0ea5e9e6' }), TT('Explica la primera idea', 0.86, 0.045, { fondo:'#000000b3', desde:0.5 })] },
      { dur:4, bg:['#f8fafc', '#e2e8f0'], deco:'lineas', textos:[TT('Punto 2', 0.1, 0.06, { fondo:'#0ea5e9e6' }), TT('Explica la segunda idea', 0.86, 0.045, { fondo:'#000000b3', desde:0.5 })] },
      { dur:4, bg:['#f8fafc', '#e2e8f0'], deco:'lineas', textos:[TT('Conclusión', 0.1, 0.06, { fondo:'#1e3a8ae6' }), TT('Lo más importante en una frase', 0.86, 0.045, { fondo:'#000000b3', desde:0.5 })] },
      { dur:3, bg:['#0ea5e9', '#1e3a8a'], deco:'confeti', trans:'desenfoque', textos:[TT('¡Gracias!', 0.47, 0.12, { anim:'pop' })] }
    ] },
  { id:'noticiero', nombre:'Noticiero escolar', cats:['escuela', 'youtube'], formato:'16:9', fuente:'Oswald', estilo:{ mayus:true, anim:'deslizar' }, trans:'empujarIzq',
    escenas:[
      { dur:3, bg:['#991b1b', '#111827'], deco:'lineas', textos:[TT('Noticiero escolar', 0.45, 0.13, { anim:'pop' }), TT('Edición de hoy', 0.62, 0.05, { fuente:'Poppins', mayus:false, negrita:false, anim:'subir', desde:0.6 })] },
      { dur:5, bg:['#1f2937', '#374151'], textos:[TT('Última hora', 0.74, 0.04, { fondo:'#dc2626f2', x:0.2 }), TT('Título de la noticia 1', 0.86, 0.05, { fondo:'#111827e6', desde:0.3 })] },
      { dur:5, bg:['#1f2937', '#374151'], textos:[TT('Deportes', 0.74, 0.04, { fondo:'#2563ebf2', x:0.2 }), TT('Título de la noticia 2', 0.86, 0.05, { fondo:'#111827e6', desde:0.3 })] },
      { dur:3, bg:['#111827', '#991b1b'], deco:'lineas', trans:'negro', textos:[TT('Hasta la próxima', 0.47, 0.1, { anim:'pop' })] }
    ] }
];

/* ---------- fondos de las escenas ---------- */
function azarEV(semilla){ let a = semilla >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function dibujarFondoPlantillaEV(x, W, H, es, semilla = 1){
  const [c1, c2] = es.bg || ['#7b2ff7', '#ff3d7f'], g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const rnd = azarEV(semilla * 9973 + 7), m = Math.min(W, H);
  x.save();
  switch (es.deco){
    case 'circulos':
      for (let i = 0; i < 5; i++){ const r = m * (0.18 + rnd() * 0.35); x.globalAlpha = 0.12 + rnd() * 0.1; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(rnd() * W, rnd() * H, r, 0, Math.PI * 2); x.fill(); }
      break;
    case 'puntos':
      x.globalAlpha = 0.14; x.fillStyle = '#ffffff';
      for (let y = m * 0.04; y < H; y += m * 0.07) for (let xx = m * 0.04; xx < W; xx += m * 0.07){ x.beginPath(); x.arc(xx, y, m * 0.006, 0, Math.PI * 2); x.fill(); }
      break;
    case 'lineas':
      x.globalAlpha = 0.09; x.strokeStyle = '#ffffff'; x.lineWidth = m * 0.03;
      for (let i = -H; i < W + H; i += m * 0.12){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); }
      break;
    case 'ondas':
      x.globalAlpha = 0.18; x.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k++){ x.beginPath(); x.moveTo(0, H); const base = H * (0.78 + k * 0.07);
        for (let xx = 0; xx <= W; xx += 8) x.lineTo(xx, base + Math.sin(xx / W * Math.PI * (2 + k) + k) * m * 0.035); x.lineTo(W, H); x.closePath(); x.fill(); }
      break;
    case 'marco':
      x.globalAlpha = 0.5; x.strokeStyle = '#ffffff'; x.lineWidth = m * 0.008; const p = m * 0.05;
      x.beginPath(); x.roundRect ? x.roundRect(p, p, W - 2 * p, H - 2 * p, m * 0.03) : x.rect(p, p, W - 2 * p, H - 2 * p); x.stroke();
      break;
    case 'confeti': {
      const cols = ['#facc15', '#22d3ee', '#f472b6', '#a3e635', '#ffffff', '#fb923c'];
      for (let i = 0; i < 70; i++){ x.save(); x.globalAlpha = 0.85; x.fillStyle = cols[i % cols.length]; x.translate(rnd() * W, rnd() * H); x.rotate(rnd() * Math.PI); x.fillRect(-m * 0.012, -m * 0.005, m * 0.024, m * 0.01); x.restore(); }
      break;
    }
  }
  x.restore();
}
function textosDeEscenaEV(pl, es, t0){
  return (es.textos || []).map(tx => {
    const desde = tx.desde ?? 0.15, o = { id:nid(), color:'#ffffff', fuente:pl.fuente || 'Poppins', negrita:true, pos:'centro', tam:0.07, fondo:null, anim:'subir', ...(pl.estilo || {}), ...tx };
    delete o.desde; delete o.dura; o.texto = tx.texto; o.inicio = t0 + desde; o.dur = tx.dura || Math.max(0.5, es.dur - desde - 0.1);
    Object.keys(o).forEach(k => { if (o[k] === null && k !== 'fondo') delete o[k]; });
    return o;
  });
}
const fuentesPlantillaEV = pl => [...new Set([pl.fuente || 'Poppins', ...pl.escenas.flatMap(e => (e.textos || []).map(t => t.fuente).filter(Boolean))])];
function cargarFuentesEV(lista){ return Promise.all(lista.map(f => Promise.all([document.fonts.load(`700 40px "${f}"`), document.fonts.load(`400 40px "${f}"`), document.fonts.load(`italic 400 40px "${f}"`)]).catch(() => {}))); }

/* ---------- miniaturas y lista ---------- */
const miniPlantillasEV = {};
function miniPlantillaEV(pl){
  if (miniPlantillasEV[pl.id]) return miniPlantillasEV[pl.id];
  const [w, h] = FORMATOS_EV[pl.formato], k = 220 / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const es = pl.escenas[0]; dibujarFondoPlantillaEV(x, W, H, es, 1);
  textosDeEscenaEV(pl, es, 0).forEach(tx => dibujarTextoEV(x, { ...tx, anim:'ninguna' }, tx.inicio + 0.01, W, H, false));
  return (miniPlantillasEV[pl.id] = c.toDataURL('image/jpeg', 0.85));
}
let catPlantillaEV = 'todas', fuentesListasEV = false;
async function pintarPlantillasEV(){
  const cats = $('evPlCats'), lista = $('evPlLista'); if (!lista) return;
  cats.innerHTML = Object.entries(CATS_PLANTILLA_EV).map(([k, n]) => `<button class="chip${k === catPlantillaEV ? ' on' : ''}" data-cat="${k}">${n}</button>`).join('');
  cats.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { catPlantillaEV = b.dataset.cat; pintarPlantillasEV(); });
  if (!fuentesListasEV){
    lista.innerHTML = '<p class="hint">Cargando plantillas…</p>';
    await cargarFuentesEV([...new Set(PLANTILLAS_EV.flatMap(fuentesPlantillaEV))]); fuentesListasEV = true;
  }
  const vis = PLANTILLAS_EV.filter(p => catPlantillaEV === 'todas' || p.cats.includes(catPlantillaEV));
  lista.innerHTML = vis.map(p => { const dur = p.escenas.reduce((s, e) => s + e.dur, 0);
    return `<button class="evPlantilla f${p.formato.replace(':', 'x')}" data-pl="${p.id}" title="Usar «${esc(p.nombre)}»"><img src="${miniPlantillaEV(p)}" alt=""><b>${esc(p.nombre)}</b><small>${p.formato} · ${p.escenas.length} escena${p.escenas.length > 1 ? 's' : ''} · ${Math.round(dur)} s</small></button>`; }).join('');
  lista.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => usarPlantillaEV(PLANTILLAS_EV.find(p => p.id === b.dataset.pl)));
}
async function usarPlantillaEV(pl){
  if (!pl) return;
  if (EV.p.clips.length && !confirm('¿Empezar con la plantilla «' + pl.nombre + '»?\nLo que tienes ahora en la línea de tiempo se reemplaza (puedes deshacer con Ctrl+Z).')) return;
  reproducirEV(false); cargando(true);
  try {
    await cargarFuentesEV(fuentesPlantillaEV(pl));
    const [W0, H0] = FORMATOS_EV[pl.formato], clips = [], textos = [];
    let t = 0;
    for (const [i, es] of pl.escenas.entries()){
      const c = document.createElement('canvas'); c.width = W0; c.height = H0;
      dibujarFondoPlantillaEV(c.getContext('2d'), W0, H0, es, i + 1);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
      const id = nid(); await guardarMedioEV(id, { blob, nombre:pl.nombre + ' · escena ' + (i + 1), tipo:'imagen', plantilla:true });
      await cargarMedioEV(id);
      const tr = es.trans || pl.trans;
      clips.push({ id:nid(), blob:id, tipo:'imagen', nombre:'Escena ' + (i + 1), ini:0, fin:es.dur, vol:1, mute:false, vel:1, ajuste:'cubrir', fundido:false, zoomLento:!!es.zoom, cam:null, hueco:true,
        trans:i && tr && tr !== 'ninguna' ? { tipo:tr, dur:es.trDur || 0.6 } : null });
      textos.push(...textosDeEscenaEV(pl, es, t));
      t += es.dur;
    }
    EV.p = { ...EV.p, formato:pl.formato, clips, textos, nombre:pl.nombre };
    EV.sel = { tipo:'clip', id:clips[0].id }; EV.t = 0;
    ajustarLienzoEV(); $('evNombre').value = EV.p.nombre;
    guardarProyectoEV(); pintarTodoEV(); verEnEV(0.6);
    toast('✨ Plantilla lista: toca cada texto para cambiarlo y cada escena para poner tu foto o video');
  } catch (e) { toast('No se pudo usar la plantilla: ' + e.message); } finally { cargando(false); }
}

/* ---------- vista previa: arrastrar textos, tocar un espacio para reemplazarlo, soltar archivos ---------- */
(function(){
  const cv = $('evLienzo');
  const punto = e => { const b = cv.getBoundingClientRect(); return { b, fx:(e.clientX - b.left) / b.width, fy:(e.clientY - b.top) / b.height }; };
  const textoEn = (fx, fy) => { const X = fx * cv.width, Y = fy * cv.height; const cajas = (EV.cajasTexto || []).slice().reverse(); return cajas.find(c => X >= c.x0 && X <= c.x1 && Y >= c.y0 && Y <= c.y1); };
  let arrastro = false;
  cv.addEventListener('pointerdown', e => {
    arrastro = false;
    const { b, fx, fy } = punto(e), caja = textoEn(fx, fy); if (!caja) return;
    const tx = EV.p.textos.find(t => t.id === caja.id); if (!tx) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (EV.play) reproducirEV(false);
    EV.sel = { tipo:'texto', id:tx.id }; pintarLineaEV(); tabEV('editar');
    const cx0 = (caja.x0 + caja.x1) / 2 / cv.width, cy0 = (caja.y0 + caja.y1) / 2 / cv.height, x0 = e.clientX, y0 = e.clientY;
    cv.setPointerCapture(e.pointerId);
    const mover = ev => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 3) arrastro = true; if (!arrastro) return;
      let nx = cx0 + (ev.clientX - x0) / b.width, ny = cy0 + (ev.clientY - y0) / b.height;
      if (Math.abs(nx - 0.5) < 0.02) nx = 0.5;     // se pega al centro
      tx.x = Math.max(0.05, Math.min(0.95, nx)); tx.y = Math.max(0.04, Math.min(0.96, ny)); cuadroEV();
    };
    const fin = () => { cv.removeEventListener('pointermove', mover); cv.removeEventListener('pointerup', fin); if (arrastro){ guardarProyectoEV(); pintarInspectorEV(); } else setTimeout(() => { const ta = document.querySelector('#evInspector textarea'); if (ta) ta.focus(); }, 30); };
    cv.addEventListener('pointermove', mover); cv.addEventListener('pointerup', fin);
  }, true);
  cv.addEventListener('click', e => {
    if (arrastro){ arrastro = false; return; }
    const { fx, fy } = punto(e); if (textoEn(fx, fy)) return;
    const r = clipEnEV(EV.t); if (!r || !r.c.hueco) return;
    if (r.c.cam && Math.hypot((fx - r.c.cam.x) * cv.width, (fy - r.c.cam.y) * cv.height) <= Math.min(cv.width, cv.height) * r.c.cam.tam / 2) return;
    if (EV.play) reproducirEV(false);
    abrirReemplazoEV(r.c);
  });
  cv.addEventListener('pointermove', e => {
    if (e.buttons) return; const { fx, fy } = punto(e);
    if (textoEn(fx, fy)) cv.style.cursor = 'move';
    else { const r = clipEnEV(EV.t); if (r && r.c.hueco && !r.c.cam) cv.style.cursor = 'pointer'; }
  });
  // soltar un video o foto sobre la vista previa = reemplazar la escena que se ve
  const vista = cv.parentElement;
  vista.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files') && EV.p.clips.length){ e.preventDefault(); vista.classList.add('soltarAqui'); } });
  vista.addEventListener('dragleave', () => vista.classList.remove('soltarAqui'));
  vista.addEventListener('drop', async e => {
    vista.classList.remove('soltarAqui');
    const f = e.dataTransfer.files[0], r = clipEnEV(EV.t);
    if (!f || !r || !/^(video|image)\//.test(f.type)) return;
    e.preventDefault(); e.stopPropagation(); $('evDrop').classList.remove('sobre');
    await reemplazarClipEV(r.c, f);
  });
})();

/* ---------- acceso directo desde el panel de Plantillas del diseño ---------- */
async function abrirPlantillasDeVideo(){ await abrirEstudioVideo(); tabEV('plantillas'); }
/* =========================================================
   EL TELÉFONO COMO CÁMARA (para compus sin cámara)
   - La compu muestra un QR; el teléfono abre camara.html y se conectan directo (WebRTC).
     La nube (Firebase) solo sirve para que se encuentren: el video NO pasa por ningún servidor.
   - Mientras grabas, la compu ve una vista previa en vivo. El teléfono graba con toda su calidad
     y al terminar manda el archivo completo a la compu (por eso no se pierde calidad aunque el Wi-Fi sea lento).
   ========================================================= */
const TEL = { pc:null, dc:null, stream:null, conectado:false, codigo:null, info:{}, vozDelTel:true, recibiendo:null, unsub:null };
function telefonoListoEV(){ return !!(TEL.conectado && TEL.dc && TEL.dc.readyState === 'open'); }
function urlCamaraEV(c){
  const base = /^https?:$/.test(location.protocol) && !/script\.google|googleusercontent/.test(location.host) ? location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') : 'https://gamerpc.github.io/disenador/';
  // si hay relé configurado, va dentro del código (después de #, nunca llega a ningún servidor)
  const r = TEL.releTel && TEL.releTel.length ? '~r=' + btoa(unescape(encodeURIComponent(JSON.stringify(TEL.releTel)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';
  return base + 'camara.html#' + c + r;
}
/* --- relé propio (cuenta gratis de Open Relay / Metered): se guarda solo en este navegador --- */
const RELE_LS = 'disenador_rele';
let _releCache = null;
async function releConfigurado(){
  const v = (leerLS(RELE_LS) || '').trim(); if (!v) return null;
  if (_releCache && _releCache.v === v && Date.now() - _releCache.t < 3600e3) return _releCache.lista;
  let lista = null;
  if (/^https?:\/\//i.test(v)){
    const r = await fetch(v, { cache:'no-store' }); if (!r.ok) throw new Error('El relé contestó ' + r.status + ' (¿la clave está bien?)');
    lista = await r.json();
  } else {
    let j; try { j = JSON.parse(v.replace(/^[^\[{]*/, '').replace(/[;\s]*$/, '')); } catch (e) { throw new Error('No entendí lo que pegaste: pega el enlace que dice …/turn/credentials?apiKey=…'); }
    lista = Array.isArray(j) ? j : j.iceServers || [j];
  }
  lista = (lista || []).filter(x => x && x.urls && x.username);
  if (!lista.length) throw new Error('No vienen servidores de relé en lo que pegaste');
  _releCache = { v, t:Date.now(), lista };
  return lista;
}
const SENAL_TEL = window.__SENAL_PRUEBA || {
  async db(){ if (!window.NUBE_LISTA) throw new Error('La nube no está configurada'); await window.NUBE_LISTA; return firebase.firestore(); },
  async crear(c, offer){ await (await this.db()).collection('camaras').doc(c).set({ offer, creado:Date.now() }); },
  escuchar(c, cb){ let off = () => {}; this.db().then(db => { off = db.collection('camaras').doc(c).onSnapshot(s => cb(s.exists ? s.data() : null), () => {}); }); return () => off(); },
  async borrar(c){ try { await (await this.db()).collection('camaras').doc(c).delete(); } catch (e) {} }
};
const codigoAzarTel = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
function esperarICETel(p, ms){ return new Promise(ok => { if (p.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete'){ clearTimeout(t); ok(); } }); }); }
function qrSVGTel(texto){
  const qr = window.qrcode(0, 'M'); qr.addData(texto); qr.make();
  const n = qr.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/* ---------- conectar ---------- */
// servidores para encontrarse: STUN (directo) + relé TURN de la cuenta gratis de la persona (si la configuró)
// para cuando la red no deja la conexión directa (datos móviles, Wi-Fi de escuela o de invitados).
async function servidoresHieloTel(){
  const lista = [{ urls:['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  try { const propio = await releConfigurado(); if (propio){ TEL.releTel = propio; return lista.concat(propio); } } catch (e) { console.warn('relé:', e.message); }
  TEL.releTel = null;
  const cfg = (window.APIK_CONFIG || {});
  try {
    if (cfg.meteredApp && cfg.meteredKey){
      const r = await fetch('https://' + cfg.meteredApp + '.metered.live/api/v1/turn/credentials?apiKey=' + encodeURIComponent(cfg.meteredKey));
      if (r.ok){ const s = await r.json(); if (Array.isArray(s) && s.length) return lista.concat(s); }
    }
  } catch (e) {}
  if (Array.isArray(cfg.turn) && cfg.turn.length) return lista.concat(cfg.turn);

  return lista;
}
async function conectarTelefonoEV(){
  if (GR) return toast('Termina la grabación primero');
  desconectarTelefonoEV(true);
  const panel = $('evTelPanel'); panel.hidden = false;
  $('evTelQR').innerHTML = '<p class="hint">Creando el código…</p>'; $('evTelPaso').textContent = '';
  try {
    if (!window.RTCPeerConnection) throw new Error('Este navegador no puede conectarse con el teléfono');
    const codigo = codigoAzarTel(), pc = new RTCPeerConnection({ iceServers:await servidoresHieloTel() });
    Object.assign(TEL, { pc, codigo, conectado:false, info:{} });
    const dc = pc.createDataChannel('apik', { ordered:true }); configurarCanalTel(dc); TEL.dc = dc;
    pc.addTransceiver('video', { direction:'recvonly' });
    pc.ontrack = e => { TEL.stream = e.streams[0] || new MediaStream([e.track]); const v = $('evTelVivo'); v.srcObject = TEL.stream; v.play().catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (pc !== TEL.pc) return;
      if (pc.connectionState === 'connecting') $('evTelPaso').textContent = 'Conectando con el teléfono…';
      if (pc.connectionState === 'connected') pc.getStats().then(st => { let tipo = ''; st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded'){ const l = st.get(r.localCandidateId); if (l) tipo = l.candidateType; } }); $('evTelPaso').textContent = '✓ Conectado' + (tipo === 'relay' ? ' (por el relé de internet: la imagen puede verse un poco más baja)' : ''); }).catch(() => {});
      if (pc.connectionState === 'failed') $('evTelPaso').innerHTML = '⚠ <b>No se pudo conectar con el teléfono.</b> Prueba: 1) la compu y el teléfono en <b>la misma red Wi-Fi</b> (no la de invitados ni datos móviles), 2) apaga la VPN si usas una, 3) toca «↻ Intentar otra vez» y escanea el código nuevo.<div class="acciones" style="justify-content:flex-start;margin-top:8px"><button class="btnP" onclick="conectarTelefonoEV()">↻ Intentar otra vez</button></div>' + PLAN_B_TEL;
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'closed') perdidaTelEV();
    };
    await pc.setLocalDescription(await pc.createOffer());
    await esperarICETel(pc, 4000);
    await SENAL_TEL.crear(codigo, pc.localDescription.sdp);
    const url = urlCamaraEV(codigo);
    await cargarQR();
    $('evTelQR').innerHTML = qrSVGTel(url);
    $('evTelLink').value = url;
    $('evTelPaso').textContent = 'Esperando al teléfono…';
    TEL.unsub = SENAL_TEL.escuchar(codigo, async d => {
      if (!d || !d.answer || pc.currentRemoteDescription || pc !== TEL.pc) return;
      $('evTelPaso').textContent = 'Teléfono encontrado, conectando…';
      try { await pc.setRemoteDescription({ type:'answer', sdp:d.answer }); } catch (e) { $('evTelPaso').textContent = 'No se pudo conectar: ' + e.message; }
    });
  } catch (e) {
    const sinPermiso = /permission|insufficient/i.test(e.message);
    $('evTelQR').innerHTML = `<p class="hint">⚠ ${sinPermiso ? 'La nube no dejó crear el código: hay que publicar las reglas nuevas de <b>firestore.rules</b> en Firebase.' : esc(e.message)}</p>`;
  }
}
function configurarCanalTel(dc){
  dc.binaryType = 'arraybuffer';
  dc.onopen = () => {
    TEL.conectado = true; if (TEL.unsub){ TEL.unsub(); TEL.unsub = null; } SENAL_TEL.borrar(TEL.codigo);
    $('evTelPanel').hidden = true; pintarTelEV(); toast('📱 Teléfono conectado: ya puedes grabar con su cámara');
  };
  dc.onclose = () => perdidaTelEV();
  dc.onmessage = e => {
    if (typeof e.data !== 'string'){ const r = TEL.recibiendo; if (r){ r.partes.push(e.data); r.llevo += e.data.byteLength; progresoTelEV(r.llevo / Math.max(1, r.tam)); } return; }
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'info'){ TEL.info = m; pintarTelEV(); }
    else if (m.t === 'grabando' && TEL.alGrabar){ const f = TEL.alGrabar; TEL.alGrabar = null; f(); }
    else if (m.t === 'archivo'){ TEL.recibiendo = { ...m, partes:[], llevo:0 }; }
    else if (m.t === 'fin' && TEL.recibiendo){ const r = TEL.recibiendo; TEL.recibiendo = null; if (TEL.alArchivo){ const f = TEL.alArchivo; TEL.alArchivo = null; f({ blob:new Blob(r.partes, { type:r.tipo || 'video/webm' }), dur:r.dur, res:r.res }); } }
  };
}
function perdidaTelEV(){
  if (!TEL.conectado) return;
  TEL.conectado = false; pintarTelEV();
  if (TEL.alArchivo){ const f = TEL.alArchivo; TEL.alArchivo = null; f(null); }
  toast(GR ? '⚠ Se desconectó el teléfono. Su video quedó guardado allá: usa «Guardar en este teléfono».' : '📱 El teléfono se desconectó');
}
function desconectarTelefonoEV(silencio){
  if (TEL.unsub){ TEL.unsub(); TEL.unsub = null; }
  if (TEL.codigo && !TEL.conectado) SENAL_TEL.borrar(TEL.codigo);
  const estaba = TEL.conectado; TEL.conectado = false;
  try { TEL.dc && TEL.dc.close(); } catch (e) {} try { TEL.pc && TEL.pc.close(); } catch (e) {}
  Object.assign(TEL, { pc:null, dc:null, stream:null, codigo:null });
  if ($('evTelVivo')) $('evTelVivo').srcObject = null;
  pintarTelEV(); if (estaba && !silencio) toast('📱 Teléfono desconectado');
}
// si de plano no conecta: otras formas de usar el teléfono como cámara (aparecen como una cámara más en la lista)
const PLAN_B_TEL = `<details class="evPlanB"><summary>Otra forma: usar el teléfono como cámara de la compu</summary>
  <ul><li><b>Windows 11 + Android:</b> Configuración → Bluetooth y dispositivos → Dispositivos móviles → activa «Usar como cámara conectada» (con la app Enlace Móvil).</li>
  <li><b>Mac + iPhone:</b> «Cámara de Continuidad»: el iPhone aparece solo como cámara.</li>
  <li><b>Cualquier compu:</b> apps gratis como <b>Camo</b>, <b>DroidCam</b> o <b>Iriun</b> (con cable USB es lo más estable).</li></ul>
  <p>Luego, en «📷 Cámara», elige esa cámara de la lista.</p></details>`;
// 🔍 revisa, paso por paso, si esta red deja conectar el teléfono
async function probarRutasTel(servidor, ms = 6000){
  const pc = new RTCPeerConnection({ iceServers:[servidor] }), tipos = new Set(), ips = new Set();
  pc.createDataChannel('prueba');
  pc.onicecandidate = e => { const c = e.candidate; if (!c || !c.candidate) return; const m = / typ (\w+)/.exec(c.candidate); if (m) tipos.add(m[1] + (/ tcp /i.test(c.candidate) ? '-tcp' : '')); const ip = c.candidate.split(' ')[4]; if (ip) ips.add(ip); };
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise(ok => { const t = setTimeout(ok, ms); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete'){ clearTimeout(t); ok(); } }; });
  pc.close();
  return { tipos:[...tipos], ips:[...ips] };
}
async function probarReleTel(){
  const est = $('evTelReleEstado'), v = $('evTelReleTxt').value.trim();
  if (!v){ est.textContent = 'Pega primero el enlace de tu cuenta.'; return false; }
  guardarLS(RELE_LS, v); _releCache = null; est.textContent = '⏳ Probando el relé…';
  try {
    const lista = await releConfigurado();
    if (!TEL.conectado && !$('evTelPanel').hidden) conectarTelefonoEV();   // código nuevo, ya con el relé
    const r = await probarRutasTel(lista[0].urls ? lista.length > 1 ? { urls:lista.flatMap(x => [].concat(x.urls)).filter(u => /^turns?:/.test(u)), username:lista.find(x => x.username).username, credential:lista.find(x => x.username).credential } : lista[0] : lista[0], 9000);
    const ok = r.tipos.some(t => t.startsWith('relay'));
    est.innerHTML = ok ? '✅ <b>¡Funciona!</b> Ya puedes conectar tu teléfono aunque esté en datos o en otra red. Escanea el código nuevo.' : '❌ El relé no respondió. Revisa que copiaste el enlace completo (con la clave) o pega el arreglo «ICE Servers».';
    return ok;
  } catch (e) { est.textContent = '❌ ' + e.message; return false; }
}
async function revisarRedTel(){
  const caja = $('evTelRed'); caja.hidden = false;
  const fila = (ok, t, d) => `<li class="${ok === null ? 'espera' : ok ? 'ok' : 'mal'}">${ok === null ? '⏳' : ok ? '✅' : '❌'} <b>${t}</b>${d ? `<small>${d}</small>` : ''}</li>`;
  const res = {}, pintar = () => { caja.innerHTML = `<h4>🔍 Revisión de tu red</h4><ul>${[
    fila(res.internet, 'Internet', res.internetTxt),
    fila(res.nube, 'Servidor para encontrarse (nube)', res.nubeTxt),
    fila(res.local, 'Red local (Wi-Fi o cable)', res.localTxt),
    fila(res.directa, 'Conexión directa (STUN)', res.directaTxt),
    fila(res.rele, 'Relé de internet (TURN)', res.releTxt)].join('')}</ul>${res.final || ''}`; };
  Object.assign(res, { internet:null, nube:null, local:null, directa:null, rele:null }); pintar();
  res.internet = navigator.onLine; res.internetTxt = navigator.onLine ? '' : 'El navegador dice que no hay internet'; pintar();
  try { await Promise.race([SENAL_TEL.db(), new Promise((_, mal) => setTimeout(() => mal(new Error('tardó demasiado')), 9000))]); res.nube = true; res.nubeTxt = ''; }
  catch (e) { res.nube = false; res.nubeTxt = 'No se pudo llegar a la nube (' + esc(e.message) + '). Puede ser un bloqueador de anuncios, un antivirus o la red de la escuela.'; }
  pintar();
  const srv = await servidoresHieloTel(), stun = srv[0], turnes = srv.filter(x => x.username);
  const turn = turnes.length ? { urls:turnes.flatMap(x => [].concat(x.urls)), username:turnes[0].username, credential:turnes[0].credential } : null;
  try {
    const r = await probarRutasTel(stun, 5000);
    res.local = r.tipos.some(t => t.startsWith('host')); res.localTxt = res.local ? '' : 'No se encontró ninguna red local';
    res.directa = r.tipos.some(t => t.startsWith('srflx'));
    res.directaTxt = res.directa ? 'Tu red sí sale a internet para conectar directo.' : 'Tu red bloquea la conexión directa (pasa en redes de escuela, oficinas o con algunos antivirus/VPN).';
  } catch (e) { res.local = res.directa = false; res.directaTxt = esc(e.message); }
  pintar();
  if (turn){
    try {
      const r = await probarRutasTel(turn, 8000), udp = r.tipos.includes('relay'), tcp = r.tipos.some(t => t.startsWith('relay') && t !== 'relay');
      res.rele = r.tipos.some(t => t.startsWith('relay'));
      res.releTxt = res.rele ? 'Funciona' + (udp ? '' : ' (solo por TCP)') + ': aunque la conexión directa falle, la imagen puede pasar por aquí.' : 'El relé no respondió desde esta red (puede estar bloqueado por un firewall o el servicio gratuito no está disponible).';
    } catch (e) { res.rele = false; res.releTxt = esc(e.message); }
  } else { res.rele = false; res.releTxt = 'No hay relé configurado'; }
  const bien = res.nube && (res.directa || res.rele);
  res.final = `<p class="hint">${bien
    ? '👍 <b>Tu red está bien para conectar el teléfono.</b> Si aun así se queda en «Esperando al teléfono…», el problema está del lado del teléfono: revisa que se abra la página del código, que diga «Conectado» y que le diste permiso de cámara. Mira qué mensaje sale en el teléfono.'
    : !res.nube ? '⚠ <b>Esta compu no llega al servidor para encontrarse con el teléfono.</b> Desactiva el bloqueador de anuncios para esta página o prueba otra red.'
    : '⚠ <b>Esta red no deja conectar el teléfono.</b> Prueba con otra red (por ejemplo, comparte internet desde tu teléfono a la compu) o usa la «otra forma» de abajo.'}</p>`
    + (!res.rele ? '<p class="hint">🌐 Si tu teléfono usa <b>datos móviles u otra red</b>, necesitas activar el relé: abre «¿Tu teléfono usa datos o está en otra red?» aquí abajo.</p>' : '') + PLAN_B_TEL;
  if (!res.rele && $('evTelRele')) $('evTelRele').open = true;
  pintar();
  return res;
}
const enviarTel = m => { if (telefonoListoEV()) TEL.dc.send(JSON.stringify(m)); };
// empieza a grabar en el teléfono; devuelve cuánto tardó en arrancar (para emparejar con la pantalla)
function empezarTelEV(){
  return new Promise(ok => {
    const t0 = performance.now();
    TEL.alGrabar = () => ok(Math.max(0, (performance.now() - t0) / 2000));
    enviarTel({ t:'grabar' }); setTimeout(() => { if (TEL.alGrabar){ TEL.alGrabar = null; ok(0); } }, 5000);
  });
}
// detiene el teléfono y espera su archivo completo
function terminarTelEV(){
  return new Promise(ok => {
    TEL.alArchivo = ok; enviarTel({ t:'detener' });
    const caja = $('evTelRecibe'); caja.hidden = false; progresoTelEV(0);
  }).finally(() => { $('evTelRecibe').hidden = true; });
}
function progresoTelEV(p){ const i = $('evTelProg'); if (i) i.style.width = Math.round(p * 100) + '%'; const t = $('evTelProgTxt'); if (t) t.textContent = p ? Math.round(p * 100) + '% recibido' : 'Esperando al teléfono…'; }

/* ---------- interfaz ---------- */
function pintarTelEV(){
  const ok = telefonoListoEV(), est = $('evTelEstado'), btn = $('evTelConectar'); if (!est) return;
  btn.hidden = ok; est.hidden = !ok;
  if (ok) $('evTelInfo').innerHTML = `<b>📱 Teléfono conectado</b><small>Cámara ${esc(TEL.info.camara || '')} · ${esc(TEL.info.res || '')}</small>`;
  document.querySelectorAll('.evModo[data-m="camara"], .evModo[data-m="ambas"], .evModo[data-m="presentacion"]').forEach(b => b.classList.toggle('conTel', ok));
}
(function(){
  const g = $('etGrabar'); if (!g) return;
  g.querySelector('.evModos').insertAdjacentHTML('beforebegin', `
    <div class="evTel">
      <button class="evTelBtn" id="evTelConectar"><span>📱</span><b>Usar la cámara de mi teléfono</b><small>Si tu compu no tiene cámara, o para verte mejor. El teléfono graba con toda su calidad.</small></button>
      <div id="evTelEstado" class="evTelEstado" hidden>
        <video id="evTelVivo" autoplay muted playsinline></video>
        <div class="evTelTxt"><span id="evTelInfo"></span>
          <label class="filaCheck"><input type="checkbox" id="evTelVoz" checked> Usar también el micrófono del teléfono</label>
          <button class="pb" id="evTelDesc">Desconectar</button></div>
      </div>
    </div>`);
  $('estudioVideo').insertAdjacentHTML('beforeend', `
    <div id="evTelPanel" hidden><div class="caja">
      <h3>📱 Usa tu teléfono como cámara</h3>
      <div class="evTelPasos">
        <div id="evTelQR" class="evTelQR"></div>
        <ol><li>Abre la <b>cámara</b> de tu teléfono y apunta a este código (o abre el enlace).</li>
          <li>Permite usar la cámara y el micrófono.</li>
          <li>Listo: graba desde aquí, con los botones de siempre.</li></ol>
      </div>
      <label class="fila"><span>Enlace</span><input id="evTelLink" class="buscador" readonly onclick="this.select()"></label>
      <p class="hint" id="evTelPaso"></p>
      <p class="hint">💡 Funciona mejor con la compu y el teléfono en la <b>misma red Wi-Fi</b>. Si el teléfono usa datos o está en otra red, activa el relé aquí abajo (una sola vez).</p>
      <div id="evTelRed" class="evTelRed" hidden></div>
      <details class="evTelRele" id="evTelRele"><summary>🌐 ¿Tu teléfono usa datos o está en otra red? Actívalo aquí (gratis)</summary>
        <p>Para conectar desde <b>datos móviles u otra red</b> hace falta un «relé» en internet. Los gratuitos sin cuenta ya no existen, pero el de <b>Open Relay</b> es gratis con cuenta (20 GB al mes, alcanza para muchas horas):</p>
        <ol><li>Entra a <a href="https://www.metered.ca/tools/openrelay/" target="_blank" rel="noopener">metered.ca/tools/openrelay</a> y crea tu cuenta gratis.</li>
        <li>Ponle un nombre a tu app (por ejemplo <i>apikdisenador</i>) y, si te pregunta, elige el plan <b>Free</b>.</li>
        <li>En la sección <b>TURN Server</b> copia el enlace que termina en <code>/turn/credentials?apiKey=…</code> (o el arreglo «ICE Servers») y pégalo aquí:</li></ol>
        <textarea id="evTelReleTxt" rows="2" placeholder="https://tuapp.metered.live/api/v1/turn/credentials?apiKey=…" spellcheck="false"></textarea>
        <div class="acciones" style="justify-content:flex-start"><button class="btnP" id="evTelReleGuardar">Guardar y probar</button><button class="pb" id="evTelReleBorrar">Quitar</button></div>
        <p class="hint" id="evTelReleEstado"></p>
        <p class="hint">🔒 Se guarda solo en este navegador; no se sube a ningún lado. Solo esta compu la necesita: el código QR se la pasa al teléfono.</p>
      </details>
      <div class="acciones"><button class="pb" id="evTelRevisar">🔍 Revisar mi red</button><button class="btnS" id="evTelCancelar">Cancelar</button></div>
    </div></div>
    <div id="evTelRecibe" hidden><div class="caja"><h3>📱 Recibiendo el video del teléfono…</h3><p class="hint">Llega completo, con toda su calidad. No cierres la página en el teléfono.</p><div class="evBarraProg"><i id="evTelProg"></i></div><p class="hint" id="evTelProgTxt"></p></div></div>`);
  $('evTelConectar').onclick = conectarTelefonoEV;
  $('evTelCancelar').onclick = () => { $('evTelPanel').hidden = true; $('evTelRed').hidden = true; desconectarTelefonoEV(true); };
  $('evTelRevisar').onclick = revisarRedTel;
  $('evTelReleTxt').value = leerLS(RELE_LS) || '';
  if ($('evTelReleTxt').value) $('evTelReleEstado').textContent = '✓ Relé guardado. Se usa automáticamente.';
  $('evTelReleGuardar').onclick = probarReleTel;
  $('evTelReleBorrar').onclick = () => { guardarLS(RELE_LS, ''); _releCache = null; $('evTelReleTxt').value = ''; $('evTelReleEstado').textContent = 'Relé quitado.'; };
  $('evTelDesc').onclick = () => desconectarTelefonoEV();
  $('evTelVoz').onchange = e => { TEL.vozDelTel = e.target.checked; };
})();
/* =========================================================
   LEER POWERPOINT (.pptx) Y PDF → IMÁGENES DE DIAPOSITIVAS (v96)
   Todo en el navegador (nada se sube a internet).
   - PPTX: se dibuja cada diapositiva: fondo (de la diapositiva, del diseño
     o del patrón), formas del patrón y del diseño, marcadores con su
     posición y estilo heredados, textos con viñetas, colores del tema,
     formas (rectángulos, óvalos, flechas, estrellas, formas libres…),
     imágenes (con recorte), tablas, grupos y líneas.
     También se leen las NOTAS del orador (para usarlas como apuntador).
   - PDF: cada página tal cual (la forma más fiel si el PPT usa letras o
     efectos especiales: en PowerPoint «Guardar como → PDF»).
   ========================================================= */
const ANCHO_DIAPO = 1920;
const _xmlP = new DOMParser();
const hijoX = (el, n) => { if (!el) return null; for (const c of el.children) if (c.localName === n) return c; return null; };
const hijosX = (el, n) => el ? [...el.children].filter(c => c.localName === n) : [];
const descX = (el, n) => el ? el.getElementsByTagNameNS('*', n)[0] || null : null;
const rutaX = (el, ...ns) => { let e = el; for (const n of ns){ e = hijoX(e, n); if (!e) return null; } return e; };
const numX = (v, d = 0) => v == null || v === '' ? d : +v;

/* ---------- colores ---------- */
function hexARgb(h){ h = (h || '000000').replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgbAHsl([r, g, b]){ r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn){ const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hslARgb([h, s, l]){ if (!s) return [l * 255, l * 255, l * 255]; const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1/3) * 255, f(p, q, h) * 255, f(p, q, h - 1/3) * 255]; }
const COLORES_PRESET = { black:'000000', white:'FFFFFF', red:'FF0000', green:'008000', blue:'0000FF', yellow:'FFFF00', gray:'808080', grey:'808080', orange:'FFA500', purple:'800080', darkBlue:'00008B', darkRed:'8B0000', lightGray:'D3D3D3', navy:'000080' };
// el: un elemento de color (srgbClr, schemeClr…) → {rgb:[r,g,b], a}
function leerColorX(el, cx){
  if (!el) return null;
  let rgb = null;
  const n = el.localName;
  if (n === 'srgbClr') rgb = hexARgb(el.getAttribute('val'));
  else if (n === 'sysClr') rgb = hexARgb(el.getAttribute('lastClr') || (el.getAttribute('val') === 'window' ? 'FFFFFF' : '000000'));
  else if (n === 'prstClr') rgb = hexARgb(COLORES_PRESET[el.getAttribute('val')] || '000000');
  else if (n === 'scrgbClr') rgb = ['r', 'g', 'b'].map(k => Math.round(Math.min(1, numX(el.getAttribute(k)) / 100000) * 255));
  else if (n === 'hslClr') rgb = hslARgb([numX(el.getAttribute('hue')) / 21600000, numX(el.getAttribute('sat')) / 100000, numX(el.getAttribute('lum')) / 100000]);
  else if (n === 'schemeClr'){
    let v = el.getAttribute('val');
    if (v === 'phClr') return cx.phClr ? { ...cx.phClr, ...modificarColor(cx.phClr.rgb, el, cx.phClr.a) } : null;
    v = (cx.clrMap && cx.clrMap[v]) || { bg1:'lt1', tx1:'dk1', bg2:'lt2', tx2:'dk2' }[v] || v;
    rgb = hexARgb((cx.tema.colores || {})[v] || '000000');
  } else return null;
  return modificarColor(rgb, el, 1);
}
function modificarColor(rgb, el, a0){
  let [r, g, b] = rgb, a = a0;
  for (const m of el.children){
    const v = numX(m.getAttribute('val')) / 100000;
    switch (m.localName){
      case 'lumMod': case 'lumOff': {
        const hsl = rgbAHsl([r, g, b]); if (m.localName === 'lumMod') hsl[2] *= v; else hsl[2] += v; hsl[2] = Math.max(0, Math.min(1, hsl[2])); [r, g, b] = hslARgb(hsl); break; }
      case 'satMod': { const hsl = rgbAHsl([r, g, b]); hsl[1] = Math.max(0, Math.min(1, hsl[1] * v)); [r, g, b] = hslARgb(hsl); break; }
      case 'tint': case 'shade': {     // PowerPoint aclara/oscurece en luz lineal
        const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
        const srgb = c => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
        const f = m.localName === 'tint' ? c => srgb(lin(c) * v + (1 - v)) : c => srgb(lin(c) * v);
        r = f(r); g = f(g); b = f(b); break; }
      case 'alpha': a = v; break;
      case 'alphaMod': a *= v; break;
    }
  }
  return { rgb:[Math.round(r), Math.round(g), Math.round(b)], a };
}
const cssColor = c => c ? `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${c.a == null ? 1 : c.a})` : 'transparent';
const primerColorX = (el, cx) => { if (!el) return null; for (const c of el.children){ const r = leerColorX(c, cx); if (r) return r; } return null; };

/* ---------- archivo ---------- */
async function abrirPPTX(file){
  const JSZipL = await cargarJSZip();
  const zip = await JSZipL.loadAsync(file);
  const cacheX = {}, cacheR = {}, cacheImg = {};
  const xml = async p => { if (p in cacheX) return cacheX[p]; const f = zip.file(p); cacheX[p] = f ? _xmlP.parseFromString(await f.async('text'), 'application/xml') : null; return cacheX[p]; };
  const resolver = (base, t) => { if (/^\//.test(t)) return t.slice(1); const partes = base.split('/'); partes.pop(); for (const s of t.split('/')){ if (s === '..') partes.pop(); else if (s !== '.') partes.push(s); } return partes.join('/'); };
  const rels = async p => {
    if (cacheR[p]) return cacheR[p];
    const i = p.lastIndexOf('/'), rp = p.slice(0, i) + '/_rels/' + p.slice(i + 1) + '.rels', d = await xml(rp), out = {};
    if (d) for (const r of d.getElementsByTagNameNS('*', 'Relationship')) out[r.getAttribute('Id')] = { tipo:(r.getAttribute('Type') || '').split('/').pop(), ruta:r.getAttribute('TargetMode') === 'External' ? null : resolver(p, r.getAttribute('Target')) };
    return (cacheR[p] = out);
  };
  const imagen = async ruta => {
    if (!ruta) return null;
    if (ruta in cacheImg) return cacheImg[ruta];
    const f = zip.file(ruta); if (!f || /\.(emf|wmf|tiff?)$/i.test(ruta)){ cacheImg[ruta] = null; return null; }
    try { const b = await f.async('blob'), tipo = /\.svg$/i.test(ruta) ? 'image/svg+xml' : ''; cacheImg[ruta] = await createImageBitmap(tipo ? new Blob([b], { type:tipo }) : b); }
    catch (e) {
      try { const b = await f.async('blob'), url = URL.createObjectURL(/\.svg$/i.test(ruta) ? new Blob([b], { type:'image/svg+xml' }) : b), im = new Image(); im.src = url; await im.decode(); cacheImg[ruta] = im; }
      catch (e2) { cacheImg[ruta] = null; }
    }
    return cacheImg[ruta];
  };
  const pres = await xml('ppt/presentation.xml'); if (!pres) throw new Error('No parece un archivo de PowerPoint (.pptx)');
  const sz = descX(pres.documentElement, 'sldSz'), ancho = numX(sz && sz.getAttribute('cx'), 12192000), alto = numX(sz && sz.getAttribute('cy'), 6858000);
  const presRels = await rels('ppt/presentation.xml');
  const ids = hijosX(descX(pres.documentElement, 'sldIdLst'), 'sldId').map(s => s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'));
  const rutas = ids.map(id => presRels[id] && presRels[id].ruta).filter(Boolean);
  const estiloDef = descX(pres.documentElement, 'defaultTextStyle');
  return { zip, xml, rels, imagen, ancho, alto, rutas, estiloDef };
}
async function temaDe(P, rutaMaster){
  const r = await P.rels(rutaMaster), t = Object.values(r).find(x => x.tipo === 'theme'), d = t && await P.xml(t.ruta);
  const colores = {}, fuentes = { mayor:'Calibri Light', menor:'Calibri' };
  if (d){
    const cs = descX(d.documentElement, 'clrScheme');
    if (cs) for (const c of cs.children){ const v = c.firstElementChild; if (v) colores[c.localName] = v.localName === 'sysClr' ? (v.getAttribute('lastClr') || '000000') : (v.getAttribute('val') || '000000'); }
    const fsch = descX(d.documentElement, 'fontScheme');
    const lat = n => { const e = rutaX(hijoX(fsch, n), 'latin'); return e && e.getAttribute('typeface'); };
    if (fsch){ fuentes.mayor = lat('majorFont') || fuentes.mayor; fuentes.menor = lat('minorFont') || fuentes.menor; }
  }
  return { colores, fuentes };
}

/* ---------- geometría ---------- */
function adjX(geo, nombre, def){ const av = hijoX(geo, 'avLst'); if (av) for (const g of hijosX(av, 'gd')) if (g.getAttribute('name') === nombre){ const m = /val\s+(-?\d+)/.exec(g.getAttribute('fmla') || ''); if (m) return +m[1]; } return def; }
function estrellaP(p, w, h, n, ri){ for (let i = 0; i < n * 2; i++){ const a = -Math.PI / 2 + Math.PI * i / n, r = i % 2 ? ri : 0.5; const x = w / 2 + Math.cos(a) * w * r, y = h / 2 + Math.sin(a) * h * r; i ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); }
function poliP(p, pts){ pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); }
function caminoForma(prst, w, h, geo){
  const p = new Path2D(), ss = Math.min(w, h);
  const A = (n, d) => adjX(geo, n, d) / 100000;
  switch (prst){
    case 'ellipse': case 'flowChartConnector': p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'roundRect': case 'flowChartAlternateProcess': { const r = Math.min(ss * A('adj', 16667), w / 2, h / 2); p.roundRect ? p.roundRect(0, 0, w, h, r) : p.rect(0, 0, w, h); break; }
    case 'flowChartTerminator': { const r = Math.min(w / 2, h / 2); p.roundRect ? p.roundRect(0, 0, w, h, r) : p.rect(0, 0, w, h); break; }
    case 'triangle': { const a = A('adj', 50000); poliP(p, [[w * a, 0], [w, h], [0, h]]); break; }
    case 'rtTriangle': poliP(p, [[0, 0], [w, h], [0, h]]); break;
    case 'diamond': case 'flowChartDecision': poliP(p, [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]); break;
    case 'parallelogram': case 'flowChartInputOutput': { const a = prst === 'parallelogram' ? ss * A('adj', 25000) : w / 5; poliP(p, [[a, 0], [w, 0], [w - a, h], [0, h]]); break; }
    case 'trapezoid': { const a = ss * A('adj', 25000); poliP(p, [[a, 0], [w - a, 0], [w, h], [0, h]]); break; }
    case 'homePlate': { const a = ss * A('adj', 50000); poliP(p, [[0, 0], [w - a, 0], [w, h / 2], [w - a, h], [0, h]]); break; }
    case 'chevron': { const a = ss * A('adj', 50000); poliP(p, [[0, 0], [w - a, 0], [w, h / 2], [w - a, h], [0, h], [a, h / 2]]); break; }
    case 'hexagon': { const a = ss * A('adj', 25000); poliP(p, [[a, 0], [w - a, 0], [w, h / 2], [w - a, h], [a, h], [0, h / 2]]); break; }
    case 'octagon': { const a = ss * A('adj', 29289); poliP(p, [[a, 0], [w - a, 0], [w, a], [w, h - a], [w - a, h], [a, h], [0, h - a], [0, a]]); break; }
    case 'pentagon': poliP(p, [[w / 2, 0], [w, h * 0.38], [w * 0.81, h], [w * 0.19, h], [0, h * 0.38]]); break;
    case 'plus': { const a = ss * A('adj', 25000), x1 = a, x2 = w - a, y1 = a, y2 = h - a; poliP(p, [[x1, 0], [x2, 0], [x2, y1], [w, y1], [w, y2], [x2, y2], [x2, h], [x1, h], [x1, y2], [0, y2], [0, y1], [x1, y1]]); break; }
    case 'rightArrow': case 'leftArrow': {
      const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), y1 = h / 2 - h * a1 / 2, y2 = h / 2 + h * a1 / 2;
      let pts = [[0, y1], [w - a2, y1], [w - a2, 0], [w, h / 2], [w - a2, h], [w - a2, y2], [0, y2]];
      if (prst === 'leftArrow') pts = pts.map(([x, y]) => [w - x, y]);
      poliP(p, pts); break; }
    case 'upArrow': case 'downArrow': {
      const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), x1 = w / 2 - w * a1 / 2, x2 = w / 2 + w * a1 / 2;
      let pts = [[x1, h], [x1, a2], [0, a2], [w / 2, 0], [w, a2], [x2, a2], [x2, h]];
      if (prst === 'downArrow') pts = pts.map(([x, y]) => [x, h - y]);
      poliP(p, pts); break; }
    case 'leftRightArrow': { const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), y1 = h / 2 - h * a1 / 2, y2 = h / 2 + h * a1 / 2;
      poliP(p, [[0, h / 2], [a2, 0], [a2, y1], [w - a2, y1], [w - a2, 0], [w, h / 2], [w - a2, h], [w - a2, y2], [a2, y2], [a2, h]]); break; }
    case 'star4': estrellaP(p, w, h, 4, A('adj', 12500) * 1.0 + 0.06); break;
    case 'star5': estrellaP(p, w, h, 5, 0.19); break;
    case 'star6': estrellaP(p, w, h, 6, 0.29); break;
    case 'star7': estrellaP(p, w, h, 7, 0.3); break;
    case 'star8': estrellaP(p, w, h, 8, 0.38); break;
    case 'star10': estrellaP(p, w, h, 10, 0.4); break;
    case 'star12': estrellaP(p, w, h, 12, 0.4); break;
    case 'star16': case 'star24': case 'star32': estrellaP(p, w, h, parseInt(prst.slice(4)), 0.43); break;
    case 'irregularSeal1': case 'irregularSeal2': estrellaP(p, w, h, 12, 0.36); break;
    case 'donut': { const a = ss * A('adj', 25000); p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); p.ellipse(w / 2, h / 2, Math.max(1, w / 2 - a), Math.max(1, h / 2 - a), 0, Math.PI * 2, 0, true); break; }
    case 'heart': p.moveTo(w / 2, h * 0.25); p.bezierCurveTo(w * 0.5, 0, 0, 0, 0, h * 0.3); p.bezierCurveTo(0, h * 0.6, w * 0.3, h * 0.75, w / 2, h); p.bezierCurveTo(w * 0.7, h * 0.75, w, h * 0.6, w, h * 0.3); p.bezierCurveTo(w, 0, w * 0.5, 0, w / 2, h * 0.25); p.closePath(); break;
    case 'cloud': case 'cloudCallout': [[0.3, 0.6, 0.25, 0.3], [0.5, 0.4, 0.28, 0.33], [0.72, 0.55, 0.26, 0.3], [0.5, 0.68, 0.3, 0.28], [0.22, 0.45, 0.18, 0.2]].forEach(([cx, cy, rx, ry]) => { p.moveTo(w * (cx + rx), h * cy); p.ellipse(w * cx, h * cy, w * rx, h * ry, 0, 0, Math.PI * 2); }); break;
    case 'wedgeRectCallout': case 'wedgeRoundRectCallout': case 'wedgeEllipseCallout': {
      const ax = w * (0.5 + A('adj1', -20833)), ay = h * (0.5 + A('adj2', 62500));
      if (prst === 'wedgeEllipseCallout') p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      else if (prst === 'wedgeRoundRectCallout' && p.roundRect) p.roundRect(0, 0, w, h, ss * 0.16667); else p.rect(0, 0, w, h);
      p.moveTo(w * 0.35, h * 0.9); p.lineTo(ax, ay); p.lineTo(w * 0.6, h * 0.9); p.closePath(); break; }
    case 'flowChartDocument': p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, h * 0.83); p.bezierCurveTo(w * 0.72, h * 0.7, w * 0.5, h * 1.08, 0, h * 0.94); p.closePath(); break;
    case 'can': { const r = Math.min(h * A('adj', 25000), h / 2) / 2; p.moveTo(0, r); p.ellipse(w / 2, r, w / 2, r, 0, Math.PI, 0); p.lineTo(w, h - r); p.ellipse(w / 2, h - r, w / 2, r, 0, 0, Math.PI); p.closePath(); break; }
    case 'snip1Rect': { const a = ss * A('adj', 16667); poliP(p, [[0, 0], [w - a, 0], [w, a], [w, h], [0, h]]); break; }
    case 'snip2SameRect': { const a = ss * A('adj1', 16667); poliP(p, [[a, 0], [w - a, 0], [w, a], [w, h], [0, h], [0, a]]); break; }
    case 'round1Rect': case 'round2SameRect': { const r = ss * A('adj', 16667); p.roundRect ? p.roundRect(0, 0, w, h, [r, prst === 'round2SameRect' ? r : 0, 0, 0]) : p.rect(0, 0, w, h); break; }
    case 'teardrop': p.moveTo(w / 2, 0); p.lineTo(w, 0); p.lineTo(w, h / 2); p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 1.5); p.closePath(); break;
    case 'blockArc': case 'arc': case 'chord': case 'pie': p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, Math.PI, 0); p.closePath(); break;
    default: p.rect(0, 0, w, h);
  }
  return p;
}
// forma libre (custGeom)
function caminoLibre(geo, w, h){
  const p = new Path2D(), lista = rutaX(geo, 'pathLst'); if (!lista) return { p, rellenar:true, linea:true };
  let rellenar = false, linea = false;
  for (const pa of hijosX(lista, 'path')){
    const pw = numX(pa.getAttribute('w'), w) || w, ph = numX(pa.getAttribute('h'), h) || h, sx = w / pw, sy = h / ph;
    if (pa.getAttribute('fill') !== 'none') rellenar = true;
    if (pa.getAttribute('stroke') !== '0' && pa.getAttribute('stroke') !== 'false') linea = true;
    let cx = 0, cy = 0;
    const pt = e => [numX(e.getAttribute('x')) * sx, numX(e.getAttribute('y')) * sy];
    for (const c of pa.children){
      const pts = hijosX(c, 'pt').map(pt);
      switch (c.localName){
        case 'moveTo': [cx, cy] = pts[0]; p.moveTo(cx, cy); break;
        case 'lnTo': [cx, cy] = pts[0]; p.lineTo(cx, cy); break;
        case 'cubicBezTo': p.bezierCurveTo(...pts[0], ...pts[1], ...pts[2]); [cx, cy] = pts[2]; break;
        case 'quadBezTo': p.quadraticCurveTo(...pts[0], ...pts[1]); [cx, cy] = pts[1]; break;
        case 'arcTo': {
          const wr = numX(c.getAttribute('wR')) * sx, hr = numX(c.getAttribute('hR')) * sy, st = numX(c.getAttribute('stAng')) / 60000 * Math.PI / 180, sw = numX(c.getAttribute('swAng')) / 60000 * Math.PI / 180;
          const ox = cx - wr * Math.cos(st), oy = cy - hr * Math.sin(st);
          p.ellipse(ox, oy, wr, hr, 0, st, st + sw, sw < 0);
          cx = ox + wr * Math.cos(st + sw); cy = oy + hr * Math.sin(st + sw); break; }
        case 'close': p.closePath(); break;
      }
    }
  }
  return { p, rellenar, linea };
}

/* ---------- estilos de texto ---------- */
function nivelPPr(lst, nivel){ return lst ? hijoX(lst, 'lvl' + (nivel + 1) + 'pPr') : null; }
function aplicarRPr(r, el, cx){
  if (!el) return;
  const a = k => el.getAttribute(k);
  if (a('sz')) r.sz = +a('sz') / 100;
  if (a('b') != null) r.b = a('b') === '1' || a('b') === 'true';
  if (a('i') != null) r.i = a('i') === '1' || a('i') === 'true';
  if (a('u') != null) r.u = a('u') !== 'none';
  if (a('strike') != null) r.tachado = a('strike') !== 'noStrike';
  if (a('cap') != null) r.cap = a('cap');
  if (a('baseline') != null) r.base = +a('baseline') / 100000;
  const f = hijoX(el, 'solidFill'); if (f){ const c = primerColorX(f, cx); if (c) r.color = c; }
  const g = hijoX(el, 'gradFill'); if (g && !f){ const gs = descX(g, 'gs'); const c = gs && primerColorX(gs, cx); if (c) r.color = c; }
  const lat = hijoX(el, 'latin'); if (lat && lat.getAttribute('typeface')) r.fuente = lat.getAttribute('typeface');
}
function aplicarPPr(p, el, cx){
  if (!el) return;
  const a = k => el.getAttribute(k);
  if (a('algn')) p.algn = a('algn');
  if (a('marL') != null) p.marL = +a('marL');
  if (a('indent') != null) p.indent = +a('indent');
  const esp = n => { const e = hijoX(el, n); if (!e) return undefined; const pct = hijoX(e, 'spcPct'), pts = hijoX(e, 'spcPts'); return pct ? { pct:+pct.getAttribute('val') / 100000 } : pts ? { pts:+pts.getAttribute('val') / 100 } : undefined; };
  const ls = esp('lnSpc'); if (ls) p.lnSpc = ls;
  const sb = esp('spcBef'); if (sb) p.spcBef = sb;
  const sa = esp('spcAft'); if (sa) p.spcAft = sa;
  if (hijoX(el, 'buNone')) p.bu = null;
  const bc = hijoX(el, 'buChar'); if (bc) p.bu = { car:bc.getAttribute('char') || '•' };
  const ba = hijoX(el, 'buAutoNum'); if (ba) p.bu = { auto:ba.getAttribute('type') || 'arabicPeriod', desde:numX(ba.getAttribute('startAt'), 1) };
  const bf = hijoX(el, 'buFont'); if (bf) p.buFuente = bf.getAttribute('typeface');
  const bcl = hijoX(el, 'buClr'); if (bcl){ const c = primerColorX(bcl, cx); if (c) p.buColor = c; }
  const bsz = hijoX(el, 'buSzPct'); if (bsz) p.buTam = +bsz.getAttribute('val') / 100000;
  const d = hijoX(el, 'defRPr'); if (d){ p.run = p.run || {}; aplicarRPr(p.run, d, cx); }
}

/* ---------- una diapositiva ---------- */
async function dibujarDiapositivaPPTX(P, ruta, numero){
  const sl = await P.xml(ruta), slR = await P.rels(ruta);
  const relL = Object.values(slR).find(r => r.tipo === 'slideLayout'), rutaL = relL && relL.ruta;
  const lay = rutaL && await P.xml(rutaL), layR = rutaL ? await P.rels(rutaL) : {};
  const relM = Object.values(layR).find(r => r.tipo === 'slideMaster'), rutaM = relM && relM.ruta;
  const mas = rutaM && await P.xml(rutaM);
  const tema = rutaM ? await temaDe(P, rutaM) : { colores:{}, fuentes:{ mayor:'Calibri', menor:'Calibri' } };
  const cm = mas && descX(mas.documentElement, 'clrMap'), clrMap = {};
  if (cm) for (const at of cm.attributes) clrMap[at.name] = at.value;
  const ov = descX(sl.documentElement, 'overrideClrMapping'); if (ov) for (const at of ov.attributes) clrMap[at.name] = at.value;
  const cx = { tema, clrMap, phClr:null };
  const k = ANCHO_DIAPO / P.ancho, W = ANCHO_DIAPO, H = Math.round(P.alto * k);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  const partes = [{ doc:sl, ruta }, { doc:lay, ruta:rutaL }, { doc:mas, ruta:rutaM }].filter(x => x.doc);

  /* fondo */
  for (const pt of partes){
    const bg = rutaX(pt.doc.documentElement, 'cSld', 'bg'); if (!bg) continue;
    const bgPr = hijoX(bg, 'bgPr'), bgRef = hijoX(bg, 'bgRef');
    if (bgPr) await rellenar(c, bgPr, new Path2D(`M0 0H${W}V${H}H0Z`), 0, 0, W, H, pt.ruta);
    else if (bgRef){ const col = primerColorX(bgRef, cx); if (col){ c.fillStyle = cssColor(col); c.fillRect(0, 0, W, H); } }
    break;
  }

  /* textos: estilos heredados */
  const txStyles = mas && descX(mas.documentElement, 'txStyles');
  const estiloDe = tipo => !txStyles ? null : hijoX(txStyles, ['title', 'ctrTitle'].includes(tipo) ? 'titleStyle' : ['body', 'subTitle', 'obj', ''].includes(tipo) ? 'bodyStyle' : 'otherStyle');
  const phDe = sp => { const nv = sp && (rutaX(sp, 'nvSpPr', 'nvPr') || rutaX(sp, 'nvPicPr', 'nvPr') || rutaX(sp, 'nvGraphicFramePr', 'nvPr')); return nv && hijoX(nv, 'ph'); };
  const buscarPh = (doc, ph, porTipo) => {
    if (!doc) return null;
    const tipo = ph.getAttribute('type') || 'body', idx = ph.getAttribute('idx');
    const todos = [...doc.getElementsByTagNameNS('*', 'sp')].map(s => [s, phDe(s)]).filter(x => x[1]);
    const mismo = (a, b) => a === b || (['title', 'ctrTitle'].includes(a) && ['title', 'ctrTitle'].includes(b)) || (['body', 'subTitle', 'obj'].includes(a) && ['body', 'subTitle', 'obj'].includes(b) && porTipo);
    let r = !porTipo && idx != null ? todos.find(([, p]) => p.getAttribute('idx') === idx) : null;
    if (!r) r = todos.find(([, p]) => (p.getAttribute('type') || 'body') === tipo);
    if (!r) r = todos.find(([, p]) => mismo(p.getAttribute('type') || 'body', tipo));
    return r ? r[0] : null;
  };

  const ctxTexto = { numero };
  /* recorrer formas */
  async function arbol(spTree, rutaParte, esPlantilla){
    for (const el of spTree.children){
      try {
        const n = el.localName;
        if (n === 'sp' || n === 'cxnSp'){
          const ph = phDe(el);
          if (esPlantilla && ph) continue;                  // los marcadores del patrón/diseño no se dibujan
          await forma(el, rutaParte, ph);
        } else if (n === 'pic'){ if (esPlantilla && phDe(el)) continue; await imagenX(el, rutaParte); }
        else if (n === 'grpSp') await grupo(el, rutaParte, esPlantilla);
        else if (n === 'graphicFrame') await marcoGrafico(el, rutaParte);
        else if (n === 'AlternateContent'){ const f = hijoX(el, 'Fallback') || hijoX(el, 'Choice'); if (f) await arbol(f, rutaParte, esPlantilla); }
      } catch (e) { console.warn('diapositiva', numero, e); }
    }
  }
  function xfrmDe(el){
    const x = el && (hijoX(el, 'xfrm'));
    if (!x) return null;
    const off = hijoX(x, 'off'), ext = hijoX(x, 'ext');
    if (!off || !ext) return null;
    return { x:numX(off.getAttribute('x')), y:numX(off.getAttribute('y')), w:numX(ext.getAttribute('cx')), h:numX(ext.getAttribute('cy')), rot:numX(x.getAttribute('rot')) / 60000, flipH:x.getAttribute('flipH') === '1', flipV:x.getAttribute('flipV') === '1' };
  }
  async function grupo(g, rutaParte, esPlantilla){
    const gp = hijoX(g, 'grpSpPr'), x = gp && hijoX(gp, 'xfrm');
    c.save();
    if (x){
      const off = hijoX(x, 'off'), ext = hijoX(x, 'ext'), cho = hijoX(x, 'chOff'), che = hijoX(x, 'chExt');
      const ox = numX(off && off.getAttribute('x')) * k, oy = numX(off && off.getAttribute('y')) * k, ew = numX(ext && ext.getAttribute('cx')) * k, eh = numX(ext && ext.getAttribute('cy')) * k;
      const cw = numX(che && che.getAttribute('cx'), 1) * k || 1, ch = numX(che && che.getAttribute('cy'), 1) * k || 1;
      const rot = numX(x.getAttribute('rot')) / 60000;
      c.translate(ox + ew / 2, oy + eh / 2); if (rot) c.rotate(rot * Math.PI / 180);
      c.scale(x.getAttribute('flipH') === '1' ? -1 : 1, x.getAttribute('flipV') === '1' ? -1 : 1);
      c.translate(-ew / 2, -eh / 2);
      c.scale(ew / cw || 1, eh / ch || 1);
      c.translate(-numX(cho && cho.getAttribute('x')) * k, -numX(cho && cho.getAttribute('y')) * k);
    }
    await arbol(g, rutaParte, esPlantilla);
    c.restore();
  }
  async function rellenar(ctx2, spPr, path, x, y, w, h, rutaParte, estiloFill){
    const sf = hijoX(spPr, 'solidFill'), gf = hijoX(spPr, 'gradFill'), bf = hijoX(spPr, 'blipFill'), nf = hijoX(spPr, 'noFill'), pf = hijoX(spPr, 'pattFill');
    if (nf) return;
    if (sf){ const col = primerColorX(sf, cx); if (col){ ctx2.fillStyle = cssColor(col); ctx2.fill(path, 'evenodd'); } return; }
    if (gf){
      const paradas = hijosX(rutaX(gf, 'gsLst'), 'gs').map(gs => [numX(gs.getAttribute('pos')) / 100000, primerColorX(gs, cx)]).filter(p => p[1]).sort((a, b) => a[0] - b[0]);
      if (paradas.length){
        let gr;
        const lin = hijoX(gf, 'lin');
        if (lin || !hijoX(gf, 'path')){
          const ang = (lin ? numX(lin.getAttribute('ang')) / 60000 : 90) * Math.PI / 180, cxm = x + w / 2, cym = y + h / 2, L = Math.abs(w * Math.cos(ang)) / 2 + Math.abs(h * Math.sin(ang)) / 2;
          gr = ctx2.createLinearGradient(cxm - Math.cos(ang) * L, cym - Math.sin(ang) * L, cxm + Math.cos(ang) * L, cym + Math.sin(ang) * L);
        } else gr = ctx2.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.hypot(w, h) / 2);
        paradas.forEach(([pos, col]) => gr.addColorStop(Math.max(0, Math.min(1, pos)), cssColor(col)));
        ctx2.fillStyle = gr; ctx2.fill(path, 'evenodd');
      }
      return;
    }
    if (pf){ const col = primerColorX(hijoX(pf, 'fgClr'), cx); if (col){ ctx2.fillStyle = cssColor(col); ctx2.fill(path, 'evenodd'); } return; }
    if (bf){
      const bl = hijoX(bf, 'blip'), id = bl && (bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || bl.getAttribute('r:embed'));
      const r = id && (await P.rels(rutaParte))[id], im = r && await P.imagen(r.ruta);
      if (im){ ctx2.save(); ctx2.clip(path); dibujarImagenRecortada(ctx2, im, hijoX(bf, 'srcRect'), x, y, w, h); ctx2.restore(); }
      return;
    }
    if (estiloFill){ ctx2.fillStyle = cssColor(estiloFill); ctx2.fill(path, 'evenodd'); }
  }
  function dibujarImagenRecortada(ctx2, im, sr, x, y, w, h){
    const iw = im.width, ih = im.height;
    let l = 0, t = 0, r = 0, b = 0;
    if (sr){ l = numX(sr.getAttribute('l')) / 100000; t = numX(sr.getAttribute('t')) / 100000; r = numX(sr.getAttribute('r')) / 100000; b = numX(sr.getAttribute('b')) / 100000; }
    const sx = iw * l, sy = ih * t, sw = Math.max(1, iw * (1 - l - r)), sh = Math.max(1, ih * (1 - t - b));
    ctx2.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  }
  function lineaDe(spPr, estiloLn){
    const ln = spPr && hijoX(spPr, 'ln');
    if (ln && hijoX(ln, 'noFill')) return null;
    let col = ln && primerColorX(hijoX(ln, 'solidFill'), cx);
    if (!col && ln && hijoX(ln, 'gradFill')){ const gs = descX(hijoX(ln, 'gradFill'), 'gs'); col = gs && primerColorX(gs, cx); }
    if (!col) col = estiloLn;
    if (!col) return null;
    const w = ln && ln.getAttribute('w') ? +ln.getAttribute('w') : 12700;
    const dash = ln && hijoX(ln, 'prstDash'), dv = dash && dash.getAttribute('val');
    return { col, w:Math.max(1, w * k), dash:dv && dv !== 'solid' ? (/dot/i.test(dv) ? [1, 2] : [4, 3]) : null,
      cabeza:ln && hijoX(ln, 'headEnd') && hijoX(ln, 'headEnd').getAttribute('type'), cola:ln && hijoX(ln, 'tailEnd') && hijoX(ln, 'tailEnd').getAttribute('type') };
  }
  function punta(x0, y0, x1, y1, ln){
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.max(8, ln.w * 3.5);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - L * Math.cos(a - 0.45), y1 - L * Math.sin(a - 0.45)); c.lineTo(x1 - L * Math.cos(a + 0.45), y1 - L * Math.sin(a + 0.45)); c.closePath();
    c.fillStyle = cssColor(ln.col); c.fill();
  }
  async function forma(sp, rutaParte, ph){
    const spPr = hijoX(sp, 'spPr');
    // marcador: posición y estilos heredados del diseño y del patrón
    let spL = null, spM = null;
    if (ph){ spL = buscarPh(lay, ph, false); spM = buscarPh(mas, ph, true); }
    const pos = xfrmDe(spPr) || xfrmDe(spL && hijoX(spL, 'spPr')) || xfrmDe(spM && hijoX(spM, 'spPr'));
    if (!pos) return;
    const x = pos.x * k, y = pos.y * k, w = pos.w * k, h = pos.h * k;
    const est = hijoX(sp, 'style');
    const refCol = n => { const r = est && hijoX(est, n); return r && numX(r.getAttribute('idx'), 0) > 0 ? primerColorX(r, cx) : null; };
    const estiloFill = refCol('fillRef'), estiloLn = refCol('lnRef');
    const fontRef = est && hijoX(est, 'fontRef'), colorFuente = fontRef ? primerColorX(fontRef, cx) : null;
    const geo = spPr && (hijoX(spPr, 'prstGeom') || hijoX(spPr, 'custGeom'));
    const prst = geo && geo.localName === 'prstGeom' ? geo.getAttribute('prst') : null;
    const esLinea = sp.localName === 'cxnSp' || ['line', 'straightConnector1', 'bentConnector2', 'bentConnector3', 'curvedConnector3'].includes(prst);
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (pos.rot) c.rotate(pos.rot * Math.PI / 180);
    c.save();
    c.scale(pos.flipH ? -1 : 1, pos.flipV ? -1 : 1);
    c.translate(-w / 2, -h / 2);
    if (esLinea){
      const ln = lineaDe(spPr, estiloLn);
      if (ln){
        c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.setLineDash(ln.dash ? ln.dash.map(d => d * ln.w) : []);
        c.beginPath(); c.moveTo(0, 0);
        if (prst === 'bentConnector3' || prst === 'bentConnector2'){ c.lineTo(w / 2, 0); c.lineTo(w / 2, h); c.lineTo(w, h); } else c.lineTo(w, h);
        c.stroke(); c.setLineDash([]);
        if (ln.cola && ln.cola !== 'none') punta(prst === 'bentConnector3' ? w / 2 : 0, prst === 'bentConnector3' ? h : 0, w, h, ln);
        if (ln.cabeza && ln.cabeza !== 'none') punta(prst === 'bentConnector3' ? w / 2 : w, prst === 'bentConnector3' ? 0 : h, 0, 0, ln);
      }
    } else if (spPr) {
      let path, conRelleno = true, conLinea = true;
      if (geo && geo.localName === 'custGeom'){ const r = caminoLibre(geo, w, h); path = r.p; conRelleno = r.rellenar; conLinea = r.linea; }
      else path = caminoForma(prst || 'rect', w, h, geo);
      // marcadores sin relleno propio: heredan del diseño/patrón
      const sprF = (hijoX(spPr, 'solidFill') || hijoX(spPr, 'gradFill') || hijoX(spPr, 'blipFill') || hijoX(spPr, 'noFill') || hijoX(spPr, 'pattFill')) ? spPr
        : [spL, spM].map(s => s && hijoX(s, 'spPr')).find(s => s && (hijoX(s, 'solidFill') || hijoX(s, 'gradFill') || hijoX(s, 'blipFill'))) || spPr;
      if (conRelleno) await rellenar(c, sprF, path, 0, 0, w, h, sprF === spPr ? rutaParte : (sprF === (spL && hijoX(spL, 'spPr')) ? rutaL : rutaM), estiloFill);
      if (conLinea){
        const ln = lineaDe(hijoX(spPr, 'ln') ? spPr : ([spL, spM].map(s => s && hijoX(s, 'spPr')).find(s => s && hijoX(s, 'ln')) || spPr), estiloLn);
        if (ln){ c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.setLineDash(ln.dash ? ln.dash.map(d => d * ln.w) : []); c.stroke(path); c.setLineDash([]); }
      }
    }
    c.restore();
    // texto (no se voltea con la forma)
    const tx = hijoX(sp, 'txBody');
    if (tx && descX(tx, 't')){
      const tipoPh = ph ? (ph.getAttribute('type') || 'body') : null;
      const cadena = [];
      if (P.estiloDef) cadena.push(P.estiloDef);
      const st = ph ? estiloDe(tipoPh) : estiloDe('otro');
      if (st) cadena.push(st);
      [spM, spL].forEach(s => { const l = s && rutaX(s, 'txBody', 'lstStyle'); if (l) cadena.push(l); });
      const bps = [spM, spL].map(s => s && rutaX(s, 'txBody', 'bodyPr')).filter(Boolean); bps.push(hijoX(tx, 'bodyPr'));
      dibujarTextoX(c, tx, cadena, bps, -w / 2, -h / 2, w, h, colorFuente, ph ? tipoPh : null);
    }
    c.restore();
  }
  async function imagenX(pic, rutaParte){
    const spPr = hijoX(pic, 'spPr'), pos = xfrmDe(spPr) || (phDe(pic) && xfrmDe(hijoX(buscarPh(lay, phDe(pic), false) || buscarPh(mas, phDe(pic), true), 'spPr')));
    if (!pos) return;
    const bf = hijoX(pic, 'blipFill'), bl = bf && hijoX(bf, 'blip');
    const id = bl && (bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || bl.getAttribute('r:embed'));
    const r = id && (await P.rels(rutaParte))[id], im = r && await P.imagen(r.ruta);
    const x = pos.x * k, y = pos.y * k, w = pos.w * k, h = pos.h * k;
    c.save(); c.translate(x + w / 2, y + h / 2); if (pos.rot) c.rotate(pos.rot * Math.PI / 180); c.scale(pos.flipH ? -1 : 1, pos.flipV ? -1 : 1); c.translate(-w / 2, -h / 2);
    const geo = spPr && hijoX(spPr, 'prstGeom'), path = geo && geo.getAttribute('prst') !== 'rect' ? caminoForma(geo.getAttribute('prst'), w, h, geo) : null;
    if (im){
      if (path){ c.save(); c.clip(path); }
      const alfa = bl && descX(bl, 'alphaModFix'); if (alfa) c.globalAlpha = numX(alfa.getAttribute('amt'), 100000) / 100000;
      dibujarImagenRecortada(c, im, hijoX(bf, 'srcRect'), 0, 0, w, h);
      c.globalAlpha = 1;
      if (path) c.restore();
    }
    const ln = lineaDe(spPr, null); if (ln){ c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.stroke(path || new Path2D(`M0 0H${w}V${h}H0Z`)); }
    c.restore();
  }
  async function marcoGrafico(gf, rutaParte){
    const tbl = descX(gf, 'tbl'); if (!tbl) return;   // gráficas y SmartArt: no se dibujan
    const x0 = hijoX(gf, 'xfrm'), off = hijoX(x0, 'off');
    const X = numX(off && off.getAttribute('x')) * k, Y = numX(off && off.getAttribute('y')) * k;
    const cols = hijosX(rutaX(tbl, 'tblGrid'), 'gridCol').map(g => numX(g.getAttribute('w')) * k);
    const filas = hijosX(tbl, 'tr'), tp = hijoX(tbl, 'tblPr');
    const primera = tp && tp.getAttribute('firstRow') === '1', bandas = tp && tp.getAttribute('bandRow') === '1';
    const acento = { rgb:hexARgb(tema.colores.accent1 || '4472C4'), a:1 };
    const tinte = (f) => ({ rgb:acento.rgb.map(v => Math.round(v + (255 - v) * f)), a:1 });
    // alto real de cada fila: el mayor entre el indicado y lo que ocupa el texto
    let yy = Y;
    filas.forEach((tr, fi) => {
      const hFila = numX(tr.getAttribute('h')) * k;
      let xx = X, hMax = hFila;
      const celdas = hijosX(tr, 'tc');
      celdas.forEach((tc, ci) => { const tb = hijoX(tc, 'txBody'); if (tb){ const hh = medirTextoX(c, tb, [P.estiloDef, estiloDe('otro')].filter(Boolean), [hijoX(tb, 'bodyPr')], cols[ci] || 50); hMax = Math.max(hMax, hh); } });
      celdas.forEach((tc, ci) => {
        const w = cols[ci] || 50, tcPr = hijoX(tc, 'tcPr');
        if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1'){ xx += w; return; }
        const span = numX(tc.getAttribute('gridSpan'), 1); let wt = w; for (let s = 1; s < span; s++) wt += cols[ci + s] || 0;
        let fondo = null;
        if (tcPr && hijoX(tcPr, 'solidFill')) fondo = primerColorX(hijoX(tcPr, 'solidFill'), cx);
        else if (!(tcPr && hijoX(tcPr, 'noFill'))) fondo = primera && fi === 0 ? acento : bandas ? tinte((fi - (primera ? 1 : 0)) % 2 === 0 ? 0.6 : 0.8) : null;
        if (fondo){ c.fillStyle = cssColor(fondo); c.fillRect(xx, yy, wt, hMax); }
        c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, 12700 * k); c.strokeRect(xx, yy, wt, hMax);
        const tb = hijoX(tc, 'txBody');
        if (tb) dibujarTextoX(c, tb, [P.estiloDef, estiloDe('otro')].filter(Boolean), [hijoX(tb, 'bodyPr')], xx, yy, wt, hMax, primera && fi === 0 ? { rgb:[255, 255, 255], a:1 } : { rgb:[0, 0, 0], a:1 }, null, tcPr, primera && fi === 0);
        xx += w;
      });
      yy += hMax;
    });
  }

  /* --- párrafos → líneas --- */
  function prepararParrafos(tx, cadena, colorBase, propia, negritaBase){
    const out = [], cont = {};
    for (const p of hijosX(tx, 'p')){
      const pPr = hijoX(p, 'pPr'), nivel = numX(pPr && pPr.getAttribute('lvl'), 0);
      const pr = { algn:'l', marL:0, indent:0, bu:null, run:{ sz:18, color:colorBase || { rgb:[0, 0, 0], a:1 } } };
      if (negritaBase) pr.run.b = true;
      cadena.forEach(l => aplicarPPr(pr, nivelPPr(l, nivel), cx));
      if (colorBase) pr.run.color = colorBase;          // color de letra del estilo de la forma
      if (propia) aplicarPPr(pr, nivelPPr(propia, nivel), cx);
      aplicarPPr(pr, pPr, cx);
      const piezas = [];
      for (const r of p.children){
        if (r.localName === 'r' || r.localName === 'fld'){
          const rp = { ...pr.run }; aplicarRPr(rp, hijoX(r, 'rPr'), cx);
          let t = (hijoX(r, 't') || {}).textContent || '';
          if (r.localName === 'fld' && /slidenum/i.test(r.getAttribute('type') || '')) t = String(ctxTexto.numero);
          if (rp.cap === 'all') t = t.toUpperCase();
          piezas.push({ t, rp });
        } else if (r.localName === 'br') piezas.push({ br:true, rp:{ ...pr.run } });
      }
      const fin = { ...pr.run }; aplicarRPr(fin, hijoX(p, 'endParaRPr'), cx);
      // numeración automática
      let vineta = null;
      if (pr.bu && piezas.some(x => x.t && x.t.trim())){
        if (pr.bu.car) vineta = pr.bu.car;
        else if (pr.bu.auto){ const key = nivel; cont[key] = (cont[key] || pr.bu.desde - 1) + 1; vineta = numeroAuto(pr.bu.auto, cont[key]); }
      } else if (!pr.bu) for (const kk in cont) if (+kk >= nivel) delete cont[kk];
      out.push({ pr, piezas, fin, vineta });
    }
    return out;
  }
  function numeroAuto(tipo, n){
    const rom = v => { const t = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [a, r] of t) while (v >= a){ s += r; v -= a; } return s; };
    let base = /alpha/i.test(tipo) ? String.fromCharCode(96 + ((n - 1) % 26) + 1) : /roman/i.test(tipo) ? rom(n) : String(n);
    if (/UcPeriod|Uc/i.test(tipo) && !/Lc/.test(tipo)) base = base.toUpperCase();
    return /ParenBoth/.test(tipo) ? `(${base})` : /ParenR/.test(tipo) ? base + ')' : base + '.';
  }
  const fuenteCSS = (rp, tam) => {
    let f = rp.fuente || tema.fuentes.menor;
    if (f === '+mj-lt' || f === '+mj-ea') f = tema.fuentes.mayor; else if (f === '+mn-lt' || f === '+mn-ea') f = tema.fuentes.menor;
    return `${rp.i ? 'italic ' : ''}${rp.b ? 'bold ' : ''}${tam.toFixed(2)}px "${f}", Calibri, Carlito, "Segoe UI", Arial, sans-serif`;
  };
  // arma las líneas de un cuerpo de texto con el ancho dado; escala = reducción de autoajuste
  function maquetar(ctx2, parrafos, anchoUtil, escala, redLn, sinAjuste){
    const px = pt => pt * 12700 * k * escala;   // puntos → píxeles
    const lineas = [];
    let primero = true;
    for (const par of parrafos){
      const pr = par.pr, marL = (pr.marL || 0) * k, sangria = (pr.indent || 0) * k;
      const tamBase = px(pr.run.sz || 18);
      const antes = pr.spcBef ? (pr.spcBef.pts != null ? px(pr.spcBef.pts) : pr.spcBef.pct * tamBase) : 0;
      const despues = pr.spcAft ? (pr.spcAft.pts != null ? px(pr.spcAft.pts) : pr.spcAft.pct * tamBase) : 0;
      const factorLn = (pr.lnSpc && pr.lnSpc.pct != null ? pr.lnSpc.pct : 1) * (1 - redLn);
      const lnFija = pr.lnSpc && pr.lnSpc.pts != null ? px(pr.lnSpc.pts) : null;
      // palabras
      const tokens = [];
      for (const pz of par.piezas){
        if (pz.br){ tokens.push({ br:true, rp:pz.rp }); continue; }
        pz.t.split(/(\s+)/).forEach(t => { if (t) tokens.push({ t, rp:pz.rp }); });
      }
      // con viñeta: la viñeta va en marL+indent y el texto en marL (sangría francesa)
      let linea = { items:[], ancho:0, alto:0, x0:par.vineta ? marL : marL + sangria, par, primera:true, base:0 };
      const cerrar = () => {
        if (!linea.items.length) linea.alto = px(par.fin.sz || pr.run.sz || 18);
        const tamMax = linea.alto;
        linea.h = lnFija || tamMax * 1.2 * factorLn;
        linea.asc = tamMax * 0.92;
        lineas.push(linea);
      };
      const maxW = () => anchoUtil - linea.x0;
      for (const tk of tokens){
        if (tk.br){ cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false }; continue; }
        const tam = px(tk.rp.sz || 18) * (tk.rp.base ? 0.7 : 1);
        ctx2.font = fuenteCSS(tk.rp, tam);
        const wTk = ctx2.measureText(tk.t).width;
        const esEspacio = /^\s+$/.test(tk.t);
        if (!sinAjuste && !esEspacio && linea.items.length && linea.ancho + wTk > maxW() + 0.5){
          // quitar el espacio final
          while (linea.items.length && /^\s+$/.test(linea.items[linea.items.length - 1].t)){ linea.ancho -= linea.items.pop().w; }
          cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false };
        }
        if (esEspacio && !linea.items.length && !linea.primera) continue;
        // palabra más ancha que la caja: se parte por letras
        if (!sinAjuste && !esEspacio && wTk > maxW() && maxW() > tam){
          let trozo = '';
          for (const ch of tk.t){ const w2 = ctx2.measureText(trozo + ch).width; if (linea.ancho + w2 > maxW() && trozo){ linea.items.push({ t:trozo, rp:tk.rp, w:ctx2.measureText(trozo).width, tam }); linea.alto = Math.max(linea.alto, tam); cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false }; trozo = ch; } else trozo += ch; }
          if (trozo){ const w3 = ctx2.measureText(trozo).width; linea.items.push({ t:trozo, rp:tk.rp, w:w3, tam }); linea.ancho += w3; linea.alto = Math.max(linea.alto, tam); }
          continue;
        }
        linea.items.push({ t:tk.t, rp:tk.rp, w:wTk, tam }); linea.ancho += wTk; linea.alto = Math.max(linea.alto, tam);
      }
      while (linea.items.length && /^\s+$/.test(linea.items[linea.items.length - 1].t)){ linea.ancho -= linea.items.pop().w; }
      cerrar();
      // espacio antes/después: en la primera y última línea del párrafo
      const iPrim = lineas.findIndex(l => l.par === par), iUlt = lineas.length - 1;
      if (iPrim >= 0){ lineas[iPrim].antes = primero ? 0 : antes; lineas[iUlt].despues = despues; }
      if (iPrim >= 0) lineas[iPrim].vineta = par.vineta;
      primero = false;
    }
    const altoTotal = lineas.reduce((s, l) => s + (l.antes || 0) + l.h + (l.despues || 0), 0);
    return { lineas, altoTotal, px };
  }
  function insets(bps){
    const v = { l:91440, t:45720, r:91440, b:45720, anchor:'t', wrap:true, auto:null, escala:1, red:0 };
    for (const bp of bps){ if (!bp) continue;
      ['l', 't', 'r', 'b'].forEach(s => { const a = bp.getAttribute(s + 'Ins'); if (a != null) v[s] = +a; });
      if (bp.getAttribute('anchor')) v.anchor = bp.getAttribute('anchor');
      if (bp.getAttribute('wrap')) v.wrap = bp.getAttribute('wrap') !== 'none';
      const na = hijoX(bp, 'normAutofit'); if (na){ v.auto = 'norm'; v.escala = numX(na.getAttribute('fontScale'), 100000) / 100000; v.red = numX(na.getAttribute('lnSpcReduction'), 0) / 100000; }
      if (hijoX(bp, 'noAutofit')) v.auto = null;
      if (hijoX(bp, 'spAutoFit')) v.auto = 'forma';
    }
    return v;
  }
  function medirTextoX(ctx2, tx, cadena, bps, w){
    const ins = insets(bps), pars = prepararParrafos(tx, cadena, null, hijoX(tx, 'lstStyle'));
    const m = maquetar(ctx2, pars, w - (ins.l + ins.r) * k, ins.escala, ins.red, !ins.wrap);
    return m.altoTotal + (ins.t + ins.b) * k;
  }
  function dibujarTextoX(ctx2, tx, cadena, bps, x, y, w, h, colorBase, tipoPh, tcPr, negrita){
    const ins = insets(bps);
    if (tcPr){ ['L', 'R', 'T', 'B'].forEach(s => { const a = tcPr.getAttribute('mar' + s); if (a != null) ins[s.toLowerCase()] = +a; }); if (tcPr.getAttribute('anchor')) ins.anchor = tcPr.getAttribute('anchor'); }
    const pars = prepararParrafos(tx, cadena, colorBase, hijoX(tx, 'lstStyle'), negrita);
    const util = w - (ins.l + ins.r) * k, altoUtil = h - (ins.t + ins.b) * k;
    let esc = ins.escala, m = maquetar(ctx2, pars, util, esc, ins.red, !ins.wrap);
    // autoajuste: si no cabe, se achica (como hace PowerPoint)
    if (ins.auto === 'norm') while (m.altoTotal > altoUtil + 1 && esc > 0.35){ esc *= 0.92; m = maquetar(ctx2, pars, util, esc, ins.red, !ins.wrap); }
    let yy = y + ins.t * k;
    if (ins.anchor === 'ctr') yy = y + ins.t * k + (altoUtil - m.altoTotal) / 2;
    else if (ins.anchor === 'b') yy = y + h - ins.b * k - m.altoTotal;
    for (const ln of m.lineas){
      yy += ln.antes || 0;
      const base = yy + (ln.h - ln.alto * 1.2) / 2 + ln.asc + ln.alto * 0.08;
      const algn = ln.par.pr.algn;
      let xx = x + ins.l * k + ln.x0;
      const libre = util - ln.x0 - ln.ancho;
      if (algn === 'ctr') xx += libre / 2; else if (algn === 'r') xx += libre;
      if (ln.vineta && ln.primera !== false){
        const pr = ln.par.pr, rp0 = (ln.items[0] && ln.items[0].rp) || pr.run;
        const tamV = (ln.items[0] ? ln.items[0].tam : m.px(pr.run.sz || 18)) * (pr.buTam || 1);
        ctx2.font = fuenteCSS({ ...rp0, fuente:pr.buFuente && !/Wingdings|Symbol/i.test(pr.buFuente) ? pr.buFuente : rp0.fuente, b:false, i:false }, tamV);
        ctx2.fillStyle = cssColor(pr.buColor || rp0.color);
        let car = ln.vineta; if (/Wingdings/i.test(pr.buFuente || '') && car.length === 1) car = { '§':'■', 'Ø':'➢', 'ü':'✓', 'n':'■', 'q':'❑', 'v':'❖', 'l':'●' }[car] || '•';
        const xv = x + ins.l * k + (pr.marL || 0) * k + (pr.indent || 0) * k;
        ctx2.textBaseline = 'alphabetic'; ctx2.fillText(car, algn === 'l' || !algn ? xv : xx - tamV * 0.9, base);
      }
      for (const it of ln.items){
        ctx2.font = fuenteCSS(it.rp, it.tam); ctx2.fillStyle = cssColor(it.rp.color || colorBase || { rgb:[0, 0, 0], a:1 });
        ctx2.textBaseline = 'alphabetic';
        const dy = it.rp.base ? -it.rp.base * it.tam * 1.4 : 0;
        ctx2.fillText(it.t, xx, base + dy);
        if (it.rp.u && !/^\s+$/.test(it.t)){ ctx2.fillRect(xx, base + it.tam * 0.12, it.w, Math.max(1, it.tam / 16)); }
        if (it.rp.tachado){ ctx2.fillRect(xx, base - it.tam * 0.3, it.w, Math.max(1, it.tam / 16)); }
        xx += it.w;
      }
      yy += ln.h + (ln.despues || 0);
    }
  }

  // patrón → diseño → diapositiva
  const mostrarPatron = (d) => !d || rutaX(d.documentElement, 'cSld') && d.documentElement.getAttribute('showMasterSp') !== '0';
  if (mas && mostrarPatron(sl) && mostrarPatron(lay)) await arbol(rutaX(mas.documentElement, 'cSld', 'spTree'), rutaM, true);
  if (lay && mostrarPatron(sl)) await arbol(rutaX(lay.documentElement, 'cSld', 'spTree'), rutaL, true);
  await arbol(rutaX(sl.documentElement, 'cSld', 'spTree'), ruta, false);

  // notas del orador
  let notas = '';
  const relN = Object.values(slR).find(r => r.tipo === 'notesSlide');
  if (relN){
    const nd = await P.xml(relN.ruta);
    if (nd) for (const sp of nd.getElementsByTagNameNS('*', 'sp')){
      const ph = phDe(sp); if (!ph || ph.getAttribute('type') !== 'body') continue;
      notas = hijosX(hijoX(sp, 'txBody'), 'p').map(p => [...p.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join('')).join('\n').trim();
    }
  }
  return { lienzo, notas, oculta:sl.documentElement.getAttribute('show') === '0' };
}

/* ---------- entrada pública ---------- */
// devuelve [{ blob, notas, oculta, numero }] ; alAvanzar(hechas, total)
async function leerDiapositivas(file, alAvanzar = () => {}){
  const nombre = (file.name || '').toLowerCase();
  if (/\.pdf$/.test(nombre) || file.type === 'application/pdf') return leerPaginasPDF(file, alAvanzar);
  if (/\.ppt$/.test(nombre)) throw new Error('Ese es el formato viejo de PowerPoint (.ppt). Ábrelo en PowerPoint y guárdalo como .pptx (o como PDF) y vuelve a subirlo.');
  if (/\.key$/.test(nombre)) throw new Error('Los archivos de Keynote no se pueden abrir aquí. En Keynote: Archivo → Exportar a → PDF (o PowerPoint) y súbelo.');
  if (!/\.(pptx|ppsx|potx)$/.test(nombre)) throw new Error('Sube un PowerPoint (.pptx) o un PDF.');
  const P = await abrirPPTX(file), out = [];
  if (!P.rutas.length) throw new Error('El PowerPoint no tiene diapositivas');
  for (let i = 0; i < P.rutas.length; i++){
    alAvanzar(i, P.rutas.length);
    const r = await dibujarDiapositivaPPTX(P, P.rutas[i], i + 1);
    const blob = await new Promise(ok => r.lienzo.toBlob(ok, 'image/png'));
    out.push({ blob, notas:r.notas, oculta:r.oculta, numero:i + 1, w:r.lienzo.width, h:r.lienzo.height });
    await new Promise(ok => setTimeout(ok, 0));
  }
  alAvanzar(P.rutas.length, P.rutas.length);
  return out;
}
async function leerPaginasPDF(file, alAvanzar = () => {}){
  if (!window.pdfjsLib) await scriptUna(URL_PDFJS);
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL_PDFJS_W;
  const doc = await pdfjsLib.getDocument({ data:new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
  for (let i = 1; i <= doc.numPages; i++){
    alAvanzar(i - 1, doc.numPages);
    const pg = await doc.getPage(i), v0 = pg.getViewport({ scale:1 }), esc = ANCHO_DIAPO / Math.max(v0.width, v0.height) * (v0.width >= v0.height ? 1 : 1);
    const v = pg.getViewport({ scale:esc }), cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
    const cx2 = cv.getContext('2d'); cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext:cx2, viewport:v }).promise;
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    out.push({ blob, notas:'', oculta:false, numero:i, w:cv.width, h:cv.height });
  }
  alAvanzar(doc.numPages, doc.numPages);
  return out;
}
/* =========================================================
   QUITAR RUIDO DE FONDO (v96)
   Todo en el navegador, sin internet:
   1) Se buscan los momentos más silenciosos de la grabación (cuando no
      hablas) y ahí se «aprende» cómo suena el ruido (ventilador, zumbido,
      tráfico, aire acondicionado…).
   2) Ese ruido se resta de todo el audio, frecuencia por frecuencia
      (resta espectral), suavizando para que la voz no suene «robótica».
   3) Se quitan también los retumbos graves (menos de 75 Hz).
   El sonido limpio se guarda aparte: el original no se pierde y se puede
   volver a él (o comparar) cuando quieras.
   ========================================================= */
const FUERZAS_RUIDO = {
  suave:  { n:'Suave',  alfa:1.4, piso:0.14 },
  normal: { n:'Normal', alfa:2.0, piso:0.07 },
  fuerte: { n:'Fuerte', alfa:3.0, piso:0.035 }
};
// FFT compleja, en el lugar (tamaño potencia de 2)
function fftRuido(re, im, inversa){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++){
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1){
    const ang = 2 * Math.PI / len * (inversa ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang), mitad = len >> 1;
    for (let i = 0; i < n; i += len){
      let cr = 1, ci = 0;
      for (let j = 0; j < mitad; j++){
        const a = i + j, b = a + mitad;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inversa) for (let i = 0; i < n; i++){ re[i] /= n; im[i] /= n; }
}
// señal mono (Float32Array) → señal limpia
async function restarRuido(x, sr, fuerza = 'normal', alAvanzar = () => {}){
  const F = FUERZAS_RUIDO[fuerza] || FUERZAS_RUIDO.normal;
  const N = sr > 32000 ? 2048 : 1024, hop = N / 4, bins = N / 2 + 1;
  const ven = new Float32Array(N); for (let i = 0; i < N; i++) ven[i] = Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));   // raíz de Hann (análisis y síntesis)
  const tramos = Math.max(1, Math.ceil((x.length + N) / hop));
  const leer = (t, re) => { const ini = t * hop - N; for (let i = 0; i < N; i++){ const k = ini + i; re[i] = k >= 0 && k < x.length ? x[k] * ven[i] : 0; } };
  // 1) energía de cada tramo → los más silenciosos (10 %) son el «ruido»
  const energia = new Float32Array(tramos);
  for (let t = 0; t < tramos; t++){ const ini = t * hop - N; let e = 0; for (let i = 0; i < N; i += 4){ const k = ini + i; if (k >= 0 && k < x.length) e += x[k] * x[k]; } energia[t] = e; }
  const orden = [...energia.keys()].filter(t => t * hop - N >= 0 && t * hop < x.length).sort((a, b) => energia[a] - energia[b]);
  const cuantos = Math.max(8, Math.round(orden.length * 0.1)), elegidos = orden.slice(0, cuantos);
  const ruido = new Float32Array(bins), re = new Float32Array(N), im = new Float32Array(N);
  for (const t of elegidos){ leer(t, re); im.fill(0); fftRuido(re, im, false); for (let b = 0; b < bins; b++) ruido[b] += Math.hypot(re[b], im[b]); }
  for (let b = 0; b < bins; b++) ruido[b] /= elegidos.length || 1;
  // 2) restar el ruido tramo por tramo
  const y = new Float32Array(x.length + 2 * N), gAnt = new Float32Array(bins).fill(1), g = new Float32Array(bins), gs = new Float32Array(bins);
  const corteGrave = Math.ceil(75 / (sr / N));
  for (let t = 0; t < tramos; t++){
    leer(t, re); im.fill(0); fftRuido(re, im, false);
    for (let b = 0; b < bins; b++){
      const mag = Math.hypot(re[b], im[b]) + 1e-12;
      let gg = 1 - F.alfa * ruido[b] / mag;
      if (gg < F.piso) gg = F.piso;
      if (b < corteGrave) gg = Math.min(gg, 0.02);
      g[b] = gg;
    }
    // suavizado entre frecuencias vecinas y en el tiempo (evita el sonido «de burbujas»)
    for (let b = 0; b < bins; b++){ const a = g[Math.max(0, b - 1)], c = g[Math.min(bins - 1, b + 1)]; gs[b] = (a + 2 * g[b] + c) / 4; }
    for (let b = 0; b < bins; b++){ const v = gs[b] < gAnt[b] ? 0.55 * gAnt[b] + 0.45 * gs[b] : gs[b]; gAnt[b] = v; gs[b] = v; }
    for (let b = 0; b < bins; b++){ re[b] *= gs[b]; im[b] *= gs[b]; if (b > 0 && b < N / 2){ re[N - b] = re[b]; im[N - b] = -im[b]; } }
    fftRuido(re, im, true);
    const ini = t * hop;   // y está desplazada N muestras
    for (let i = 0; i < N; i++) y[ini + i] += re[i] * ven[i] * 0.5;   // raíz de Hann² con 75 % de traslape suma 2
    if (t % 1500 === 0){ alAvanzar(t / tramos); await new Promise(ok => setTimeout(ok, 0)); }
  }
  alAvanzar(1);
  return y.subarray(N, N + x.length);   // y va adelantada N muestras
}
function wavMono(y, sr){
  const n = y.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++){ const c = Math.max(-1, Math.min(1, y[i])); v.setInt16(44 + i * 2, c < 0 ? c * 0x8000 : c * 0x7fff, true); }
  return new Blob([buf], { type:'audio/wav' });
}
// archivo (video o audio) → { blob wav limpio, dur }
async function limpiarRuidoArchivo(blob, fuerza, alAvanzar){
  let datos;
  try { datos = await audioEV().decodeAudioData(await blob.arrayBuffer()); }
  catch (e) { throw new Error('Este clip no tiene sonido (o el navegador no pudo leerlo)'); }
  const n = datos.length, mono = new Float32Array(n);
  for (let c = 0; c < datos.numberOfChannels; c++){ const ch = datos.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += ch[i] / datos.numberOfChannels; }
  let pico = 0; for (let i = 0; i < n; i += 8) pico = Math.max(pico, Math.abs(mono[i]));
  if (pico < 1e-4) throw new Error('Este clip está en silencio: no hay nada que limpiar');
  const y = await restarRuido(mono, datos.sampleRate, fuerza, alAvanzar);
  return { blob:wavMono(y, datos.sampleRate), dur:n / datos.sampleRate };
}
const VOCES_LIMPIAS = new Set(JSON.parse(leerLS('disenador_voces_limpias') || '[]'));
const recordarVoz = id => { VOCES_LIMPIAS.add(id); guardarLS('disenador_voces_limpias', JSON.stringify([...VOCES_LIMPIAS].slice(-300))); };
const fuenteSonidoClip = c => (c.cam && c.cam.conAudio) ? { id:c.cam.blob, deCam:true } : (c.tipo === 'video' ? { id:c.blob, deCam:false } : null);
async function quitarRuidoClipEV(c, fuerza = 'normal', callado){
  const f = fuenteSonidoClip(c); if (!f) return !callado && toast('Este clip no tiene sonido');
  const aviso = callado ? null : $('evRuidoAviso');
  try {
    if (!callado) cargando(true);
    const d = await leerMedioEV(f.id); if (!d) throw new Error('No encontré el archivo del clip');
    const r = await limpiarRuidoArchivo(d.blob, fuerza, p => { if (aviso) aviso.textContent = 'Quitando ruido… ' + Math.round(p * 100) + ' %'; });
    const id = nid();
    await guardarMedioEV(id, { blob:r.blob, nombre:(c.nombre || 'Clip') + ' (voz limpia)', tipo:'audio', dur:r.dur });
    recordarVoz(id);
    await cargarMedioEV(id);
    c.vozLimpia = { blob:id, deCam:f.deCam, fuerza, activa:true };
    guardarProyectoEV(); verEnEV(EV.t);
    if (EV.sel && EV.sel.tipo === 'clip' && EV.sel.id === c.id) pintarInspectorEV();
    if (!callado) toast('🎧 Listo: ruido de fondo quitado. Dale ▶ para escucharlo.');
    return true;
  } catch (e) { if (!callado) toast(e.message); return false; }
  finally { if (!callado) cargando(false); }
}

/* --- reproducir y exportar con la voz limpia (la original se silencia) --- */
{ const antes = sincronizarEV;
  sincronizarEV = function(r, reproduciendo){
    antes.apply(this, arguments);
    const c = r && r.c, vz = c && c.vozLimpia && c.vozLimpia.activa !== false ? c.vozLimpia : null;
    Object.keys(EV.medios).forEach(id => { if (VOCES_LIMPIAS.has(id) && (!vz || vz.blob !== id)){ const m = EV.medios[id]; if (m.el && m.el.pause) m.el.pause(); } });
    if (!vz) return;
    const mv = EV.medios[vz.blob];
    if (!mv || !mv.el){ cargarMedioEV(vz.blob).catch(() => {}); return; }
    const fuente = EV.medios[vz.deCam ? c.cam.blob : c.blob];
    if (fuente && fuente.el && fuente.el._gain) fuente.el._gain.gain.value = 0;
    const el = mv.el, quiero = Math.max(0, c.ini + r.local * (c.vel || 1) - (vz.deCam ? (c.cam.desfase || 0) : 0));
    el.playbackRate = c.vel || 1;
    if (el._gain) el._gain.gain.value = c.mute ? 0 : (c.vol ?? 1);
    if (reproduciendo){
      if (Math.abs(el.currentTime - quiero) > 0.35 || el.paused){ try { el.currentTime = quiero; } catch (e) {} }
      if (el.paused) el.play().catch(() => {});
    } else { el.pause(); try { if (Math.abs(el.currentTime - quiero) > 0.03) el.currentTime = quiero; } catch (e) {} }
  };
}
// las voces limpias no salen en «Mis archivos»
{ const antes = pintarBibliotecaEV;
  pintarBibliotecaEV = async function(){
    await antes.apply(this, arguments);
    const b = $('evBiblio'); if (!b) return;
    b.querySelectorAll('.evMedio').forEach(x => { if (VOCES_LIMPIAS.has(x.dataset.id)) x.remove(); });
    if (!b.querySelector('.evMedio')) b.innerHTML = '<p class="hint">Aquí aparecen tus grabaciones y archivos.</p>';
  };
}
/* --- panel Editar: botón para quitar el ruido --- */
{ const antes = pintarInspectorEV;
  pintarInspectorEV = function(){
    antes.apply(this, arguments);
    const s = EV.sel, box = $('evInspector'); if (!box || !s || s.tipo !== 'clip') return;
    const c = EV.p.clips.find(x => x.id === s.id); if (!c || !fuenteSonidoClip(c)) return;
    const vz = c.vozLimpia, opc = f => Object.entries(FUERZAS_RUIDO).map(([k, v]) => `<option value="${k}"${k === f ? ' selected' : ''}>${v.n}</option>`).join('');
    const sec = document.createElement('div'); sec.className = 'evRuidoSec';
    sec.innerHTML = `<h4>🎧 Ruido de fondo</h4>
      <p class="hint" style="margin-top:0">Quita ventilador, zumbidos, tráfico o eco de cuarto. Tu voz se queda.</p>
      ${vz ? `<label class="filaCheck"><input type="checkbox" id="evRuidoActivo"${vz.activa !== false ? ' checked' : ''}> ✓ Usar el sonido limpio</label><p class="hint" style="margin-top:0">Quítale la palomita para escuchar el original y comparar.</p>` : ''}
      <label class="fila"><span>Fuerza</span><select id="evRuidoFuerza">${opc(vz ? vz.fuerza : 'normal')}</select></label>
      <button class="bigbtn" id="evRuidoQuitar">🎧 ${vz ? 'Volver a limpiar con esta fuerza' : 'Quitar ruido de fondo'}</button>
      <p class="hint" id="evRuidoAviso"></p>
      ${EV.p.clips.filter(x => fuenteSonidoClip(x)).length > 1 ? '<button class="pb" id="evRuidoTodos">Quitar ruido en todos los clips</button>' : ''}`;
    const ultima = box.querySelector('.filaPop:last-of-type');
    ultima ? box.insertBefore(sec, ultima) : box.appendChild(sec);
    $('evRuidoQuitar').onclick = () => quitarRuidoClipEV(c, $('evRuidoFuerza').value);
    if ($('evRuidoActivo')) $('evRuidoActivo').onchange = e => { c.vozLimpia.activa = e.target.checked; guardarProyectoEV(); verEnEV(EV.t); };
    if ($('evRuidoTodos')) $('evRuidoTodos').onclick = async () => {
      const lista = EV.p.clips.filter(x => fuenteSonidoClip(x)), fz = $('evRuidoFuerza').value;
      cargando(true); let ok = 0;
      try { for (let i = 0; i < lista.length; i++){ const av = $('evRuidoAviso'); if (av) av.textContent = `Limpiando clip ${i + 1} de ${lista.length}…`; if (await quitarRuidoClipEV(lista[i], fz, true)) ok++; } }
      finally { cargando(false); }
      pintarInspectorEV(); toast(`🎧 Ruido quitado en ${ok} clip${ok === 1 ? '' : 's'}`);
    };
  };
}
/* --- casilla al grabar --- */
(() => {
  const mic = $('evMic'); if (!mic || $('evQuitarRuido')) return;
  const l = document.createElement('label'); l.className = 'filaCheck';
  l.innerHTML = `<input type="checkbox" id="evQuitarRuido"> 🎧 Quitar ruido de fondo al terminar <small class="hint">(ventilador, zumbidos, tráfico)</small>`;
  mic.closest('label').after(l);
  const cb = l.querySelector('input'); cb.checked = leerLS('disenador_quitarRuido') !== '0';
  cb.onchange = () => guardarLS('disenador_quitarRuido', cb.checked ? '1' : '0');
})();
// lo llama la grabación cuando termina cada parte
function despuesDeGrabarEV(c){
  if (!c || !$('evQuitarRuido') || !$('evQuitarRuido').checked || !fuenteSonidoClip(c)) return;
  toast('🎧 Quitando el ruido de fondo de tu grabación…');
  quitarRuidoClipEV(c, 'normal', true).then(ok => { if (ok) toast('🎧 Ruido de fondo quitado. Si quieres comparar, búscalo en ✎ Editar.'); });
}
/* =========================================================
   GRABAR POR DIAPOSITIVAS (v96)
   Sube tu PowerPoint o PDF (o usa las páginas de tu diseño) y graba
   diapositiva por diapositiva:
   - ● Grabar esta diapositiva → hablas (con tu cámara en una burbuja o solo tu voz).
   - ❚❚ Pausa / ● Seguir cuando quieras.
   - ▶ Siguiente: termina esa parte y sigue grabando la siguiente sin parar
     (o ■ Terminar parte para descansar y seguir después).
   - ↺ Repetir: borra lo que llevas de esa diapositiva y la vuelves a empezar.
   - Si vuelves a grabar una diapositiva, se reemplaza su parte (las demás no se tocan).
   - Tus notas del orador salen a un lado como apuntador.
   Cada diapositiva queda como un clip en la línea de tiempo, en orden.
   Teclas: → o AvPág = siguiente · ← o RePág = anterior · Espacio = pausa ·
   Enter = grabar · Esc = terminar parte / cerrar. Sirve con presentadores (clickers).
   ========================================================= */
const DS = { slides:[], i:0, stream:null, rec:null, partes:[], seg:0, pausado:false, grabando:false, reloj:0, quiereCam:true, nombre:'' };
const estaAbiertoDS = () => { const d = $('evDiapos'); return !!d && !d.hidden; };
(() => {
  const est = $('estudioVideo'); if (!est || $('evDiapos')) return;
  const d = document.createElement('div'); d.id = 'evDiapos'; d.hidden = true;
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Grabar por diapositivas');
  d.innerHTML = `
    <header class="edCab">
      <b class="edTitulo">📑 Grabar por diapositivas</b>
      <span class="edFuente"><button class="pb" id="edSubir">⬆ Subir PowerPoint o PDF</button><button class="pb" id="edDiseno">🖼 Usar las páginas de mi diseño</button></span>
      <button class="btnP" id="edListo">✓ Listo, ver mi video</button>
    </header>
    <div class="edCuerpo">
      <div class="edEscenario" id="edEscenario">
        <canvas id="edLienzo" width="1280" height="720"></canvas>
        <video id="edCam" autoplay muted playsinline hidden></video>
        <div id="edVacio"><span>📑</span><b>Sube tu presentación</b><small>PowerPoint (.pptx) o PDF. También puedes usar las páginas de tu diseño.</small><button class="btnP" id="edSubir2">⬆ Elegir archivo</button><small class="edLeyendo" id="edLeyendo"></small></div>
        <div id="edVerBadge" hidden>▶ Así quedó · <b id="edVerTiempo">0:00</b></div>
        <div id="edEnVivo" hidden><span class="punto"></span><b id="edTiempo">0:00</b><span id="edEstado">Grabando</span></div>
        <div id="edCuenta" hidden></div>
      </div>
      <aside class="edLado">
        <div class="edNum" id="edNum"></div>
        <div class="edNotasCaja"><h5>📝 Tus notas</h5><div id="edNotas" class="edNotas"></div></div>
        <div class="edOpc">
          <label class="fila"><span>📷 Cámara</span><select id="edCamSel" aria-label="Cámara"></select></label>
          <div id="edCamAviso" role="status" hidden></div>
          <label class="fila"><span>🎤 Micrófono</span><select id="edMicSel" aria-label="Micrófono"></select></label>
          <label class="filaCheck"><input type="checkbox" id="edRuido"> 🎧 Quitar ruido de fondo</label>
          <label class="filaCheck"><input type="checkbox" id="edCuentaChk" checked> Cuenta regresiva al empezar</label>
          <div class="edNivel" title="Tu voz (micrófono)">🎤 <span class="pistaNivel"><i id="edNivelMic"></i></span></div>
        </div>
        <p class="hint edTeclas">Teclas: <b>→</b> siguiente · <b>←</b> anterior · <b>Espacio</b> pausa · <b>Enter</b> grabar · <b>Esc</b> terminar. Funciona con presentadores (clickers).</p>
      </aside>
    </div>
    <div class="edControles" id="edControles">
      <button class="pb edFlecha" id="edAnt" aria-label="Diapositiva anterior">◀</button>
      <span class="edBotones" id="edBotones"></span>
      <button class="pb edFlecha" id="edSig" aria-label="Diapositiva siguiente">▶</button>
    </div>
    <div class="edTira" id="edTira" role="list" aria-label="Diapositivas"></div>
    <input type="file" id="edArchivo" accept=".pptx,.ppsx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden>`;
  est.appendChild(d);
  $('edSubir').onclick = $('edSubir2').onclick = () => $('edArchivo').click();
  $('edArchivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await cargarDiaposDeArchivo(f); };
  $('edDiseno').onclick = () => cargarDiaposDeDiseno();
  $('edListo').onclick = () => cerrarDiaposEV();
  $('edAnt').onclick = () => irDiapo(DS.i - 1);
  $('edSig').onclick = () => DS.grabando ? terminarParteDS(true) : irDiapo(DS.i + 1);
  $('edCamSel').onchange = async e => {
    if (DS.grabando) return;
    guardarLS('disenador_ds_cam', e.target.value);
    if (e.target.value === 'tel' && !telefonoListoEV()) conectarTelefonoEV();
    await soltarStreamDS(); await prepararStreamDS();
  };
  $('edMicSel').onchange = async e => { if (DS.grabando) return; guardarLS('disenador_ds_mic', e.target.value); await soltarStreamDS(); await prepararStreamDS(); };
  $('edRuido').onchange = e => { const cb = $('evQuitarRuido'); if (cb){ cb.checked = e.target.checked; cb.dispatchEvent(new Event('change')); } };
  // arrastrar el archivo a la ventana
  d.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')){ e.preventDefault(); e.stopPropagation(); } });
  d.addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); await cargarDiaposDeArchivo(e.dataTransfer.files[0]); });
  // teclado (antes que el del estudio)
  window.addEventListener('keydown', e => {
    if (!estaAbiertoDS()) return;
    const tag = (document.activeElement || {}).tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && document.activeElement.type !== 'checkbox') return;
    const k = e.key; let ok = true;
    if (k === 'ArrowRight' || k === 'PageDown') DS.grabando ? terminarParteDS(true) : irDiapo(DS.i + 1);
    else if (k === 'ArrowLeft' || k === 'PageUp'){ if (!DS.grabando) irDiapo(DS.i - 1); }
    else if (k === ' '){ DS.viendo ? pararVistaDS() : DS.grabando ? pausarDS() : grabarParteDS(); }
    else if ((k === 'p' || k === 'P') && DS.grabando) pausarDS();
    else if (k === 'Enter' || k === 'r' || k === 'R'){ if (!DS.grabando) grabarParteDS(); }
    else if (k === 'Escape'){ DS.viendo ? pararVistaDS() : DS.grabando ? terminarParteDS(false) : cerrarDiaposEV(); }
    else ok = false;
    if (ok){ e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('resize', () => { if (estaAbiertoDS()) pintarDiapoDS(); });
  // entradas: tarjeta en «Grabar», botón en «Subir» y en «Mi diseño»
  const modos = est.querySelector('.evModos');
  if (modos){
    const b = document.createElement('button'); b.className = 'evModo'; b.dataset.m = 'diapositivas'; b.id = 'evModoDiapos';
    b.innerHTML = '<span>📑📷</span><b>Mis diapositivas + cámara</b><small>Sube tu PowerPoint o PDF y graba diapositiva por diapositiva</small>';
    b.onclick = () => abrirDiaposEV();
    modos.prepend(b);
  }
  const subir = $('evSubirBtn');
  if (subir){ const b = document.createElement('button'); b.className = 'bigbtn'; b.id = 'evSubirPpt'; b.innerHTML = '📑 Subir PowerPoint o PDF para grabar mi voz'; b.onclick = () => { abrirDiaposEV(); $('edArchivo').click(); }; subir.after(b); }
  const pag = $('evTodasPag');
  if (pag){ const b = document.createElement('button'); b.className = 'bigbtn'; b.id = 'evDisenoVoz'; b.innerHTML = '🎙 Grabar mi voz página por página'; b.onclick = async () => { await abrirDiaposEV(); cargarDiaposDeDiseno(); }; pag.parentElement.insertBefore(b, pag); }
  // un PowerPoint o PDF subido por «Subir» o arrastrado al estudio abre esta ventana
  const antesAgregar = agregarArchivoEV;
  agregarArchivoEV = async function(file){
    if (/\.(pptx|ppsx|ppt|pdf|key)$/i.test(file.name || '') || file.type === 'application/pdf'){ await abrirDiaposEV(); return cargarDiaposDeArchivo(file); }
    return antesAgregar.apply(this, arguments);
  };
  const inp = $('evArchivo'); if (inp && !/pptx/.test(inp.accept || '')) inp.accept = (inp.accept ? inp.accept + ',' : '') + '.pptx,.ppsx,.pdf,application/pdf';
})();

async function abrirDiaposEV(){
  if (!$('estudioVideo').classList.contains('abierto')) await abrirEstudioVideo();
  if (GR) return toast('Primero termina la grabación que tienes abierta');
  $('evDiapos').hidden = false;
  $('edRuido').checked = !!($('evQuitarRuido') && $('evQuitarRuido').checked);
  // retomar las diapositivas de este proyecto
  if (!DS.slides.length && EV.p.diapos && EV.p.diapos.items && EV.p.diapos.items.length){
    try {
      for (const it of EV.p.diapos.items) await cargarMedioEV(it.img);
      DS.slides = EV.p.diapos.items.map(it => ({ ...it })); DS.nombre = EV.p.diapos.nombre || ''; DS.i = 0;
    } catch (e) { DS.slides = []; }
  }
  pintarTodoDS();
  await prepararStreamDS();
}
async function cerrarDiaposEV(){
  pararVistaDS();
  if (DS.grabando) await terminarParteDS(false);
  await soltarStreamDS();
  $('evDiapos').hidden = true;
  const primero = DS.slides.map(s => s.clip).find(id => EV.p.clips.some(c => c.id === id));
  if (primero){ EV.sel = { tipo:'clip', id:primero }; verEnEV(inicioClipEV(primero)); }
  pintarTodoEV();
}
/* ---------- cargar diapositivas ---------- */
async function guardarDiaposDS(lista, nombre){
  DS.slides = []; DS.i = 0; DS.nombre = nombre;
  for (const x of lista){
    const id = nid();
    await guardarMedioEV(id, { blob:x.blob, nombre:nombre + ' · diapositiva ' + x.numero, tipo:'imagen' });
    await cargarMedioEV(id);
    DS.slides.push({ img:id, notas:x.notas || '', numero:x.numero, oculta:!!x.oculta, clip:null });
  }
  EV.p.diapos = { nombre, items:DS.slides };
  // si el video está vacío, se usa el formato de las diapositivas
  if (!EV.p.clips.length && lista[0]){
    const r = lista[0].w / lista[0].h;
    EV.p.formato = r > 1.2 ? '16:9' : r < 0.7 ? '9:16' : r < 0.9 ? '4:5' : '1:1'; $('evFormato').value = EV.p.formato; ajustarLienzoEV();
  }
  guardarProyectoEV(); pintarTodoDS();
}
async function cargarDiaposDeArchivo(file){
  if (DS.grabando) return toast('Termina la parte que estás grabando');
  const ley = $('edLeyendo'); $('edVacio').hidden = false;
  try {
    ley.textContent = 'Abriendo ' + file.name + '…';
    const lista = await leerDiapositivas(file, (h, t) => { ley.textContent = h < t ? `Leyendo diapositiva ${h + 1} de ${t}…` : 'Casi listo…'; });
    const visibles = lista.filter(x => !x.oculta);
    ley.textContent = '';
    await guardarDiaposDS(visibles.length ? visibles : lista, file.name.replace(/\.[^.]+$/, '').slice(0, 50));
    toast(`📑 ${DS.slides.length} diapositiva${DS.slides.length === 1 ? '' : 's'} lista${DS.slides.length === 1 ? '' : 's'}.` + (/\.pdf$/i.test(file.name) ? '' : ' Si alguna no se ve igual que en PowerPoint, guárdalo como PDF y súbelo así.'));
  } catch (e) { ley.textContent = ''; toast('⚠ ' + e.message); pintarTodoDS(); }
}
async function cargarDiaposDeDiseno(){
  if (DS.grabando) return toast('Termina la parte que estás grabando');
  cargando(true);
  try {
    guardarPaginaActual();
    const k = Math.min(2, 1920 / Math.max(W, H)), lista = [];
    for (let i = 0; i < paginas.length; i++){
      const el = document.createElement('canvas'), sc = new fabric.StaticCanvas(el, { width:Math.round(W * k), height:Math.round(H * k), enableRetinaScaling:false });
      await new Promise(ok => sc.loadFromJSON(paginas[i] || PAGINA_VACIA(), ok)); sc.setZoom(k); sc.renderAll();
      lista.push({ blob:await new Promise(ok => el.toBlob(ok, 'image/png')), numero:i + 1, notas:(paginas[i] && paginas[i].notas) || '', w:el.width, h:el.height });
      sc.dispose();
    }
    await guardarDiaposDS(lista, ($('nombreDiseno').value || 'Mi diseño').slice(0, 50));
    toast(`🖼 ${lista.length} página${lista.length === 1 ? '' : 's'} de tu diseño lista${lista.length === 1 ? '' : 's'} para grabar`);
  } catch (e) { toast('No se pudieron usar las páginas: ' + e.message); } finally { cargando(false); }
}
/* ---------- cámara y micrófono ---------- */
// valor del selector: 'auto' (la de siempre) · id de una cámara · 'tel' (teléfono) · '' (sin cámara)
const camElegidaDS = () => { const s0 = $('edCamSel'); return s0 && s0.options.length ? s0.value : (leerLS('disenador_ds_cam') || 'auto'); };
async function llenarDispositivosDS(){
  let lista = [];
  try { lista = await navigator.mediaDevices.enumerateDevices(); } catch (e) {}
  const cams = lista.filter(d => d.kind === 'videoinput'), mics = lista.filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications');
  const quiereCam = leerLS('disenador_ds_cam') || 'auto', quiereMic = leerLS('disenador_ds_mic') || '';
  const nomCam = (d, k) => d.label ? d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '') : 'Cámara ' + (k + 1);
  $('edCamSel').innerHTML = `<option value="auto">📷 La cámara de esta compu</option>`
    + (cams.length > 1 ? cams.map((d, k) => `<option value="${esc(d.deviceId)}">${esc(nomCam(d, k))}</option>`).join('') : '')
    + `<option value="tel">📱 La cámara de mi teléfono${telefonoListoEV() ? ' (conectado)' : ''}</option><option value="voz">🚫 Sin cámara (solo mi voz)</option>`;
  const opc = [...$('edCamSel').options].map(o => o.value);
  $('edCamSel').value = opc.includes(quiereCam) ? quiereCam : 'auto';
  $('edMicSel').innerHTML = `<option value="">🎤 El micrófono de siempre</option>` + mics.filter(d => d.deviceId && d.deviceId !== 'default').map((d, k) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Micrófono ' + (k + 1))}</option>`).join('');
  $('edMicSel').value = [...$('edMicSel').options].some(o => o.value === quiereMic) ? quiereMic : '';
}
function avisoCamDS(html, botones){
  const a = $('edCamAviso'); if (!a) return;
  if (!html){ a.hidden = true; a.innerHTML = ''; return; }
  a.hidden = false;
  a.innerHTML = html + (botones ? `<div class="acciones">${botones}</div>` : '');
  a.querySelectorAll('[data-av]').forEach(b => b.onclick = async () => {
    const v = b.dataset.av;
    if (v === 'tel' || v === 'codigo'){ $('edCamSel').value = 'tel'; guardarLS('disenador_ds_cam', 'tel'); if (!telefonoListoEV()){ conectarTelefonoEV(); return; } }
    if (v === 'compu'){ $('edCamSel').value = 'auto'; guardarLS('disenador_ds_cam', 'auto'); }
    if (v === 'voz'){ $('edCamSel').value = 'voz'; guardarLS('disenador_ds_cam', 'voz'); }
    await soltarStreamDS(); await prepararStreamDS();
  });
}
function porQueNoCamDS(e){
  const n = (e && (e.name + ' ' + e.message)) || '';
  if (/NotAllowed|Permission|denied/i.test(n)) return '🔒 <b>El navegador no tiene permiso de usar tu cámara.</b> Toca el candado (o el ícono de cámara) junto a la dirección de la página, permite la <b>Cámara</b> y luego «Reintentar».';
  if (/NotReadable|TrackStart|Could not start|in use/i.test(n)) return '📷 <b>Tu cámara está ocupada por otra aplicación</b> (Zoom, Teams, Meet, la app Cámara u otra pestaña). Ciérrala y toca «Reintentar», elige otra cámara o usa tu teléfono.';
  if (/NotFound|DevicesNotFound|Overconstrained/i.test(n)) return '📷 <b>No encontré una cámara en esta compu</b> (o está apagada o tapada con su botón). Puedes usar la de tu teléfono.';
  return '📷 <b>No se pudo encender la cámara</b> (' + esc(n.trim()) + '). Prueba otra cámara o usa tu teléfono.';
}
async function prepararStreamDS(){
  if (DS.stream || DS.abriendo || !navigator.mediaDevices) return;
  DS.abriendo = true;
  try {
    // 1) micrófono
    const micId = $('edMicSel') && $('edMicSel').value;
    let audio = null;
    try { audio = await navigator.mediaDevices.getUserMedia({ audio:{ ...(micId ? { deviceId:{ exact:micId } } : {}), echoCancellation:true, noiseSuppression:true, autoGainControl:true } }); }
    catch (e) { toast(/NotAllowed|Permission/i.test(e.name + e.message) ? '🔒 Necesito permiso para usar tu micrófono: tócale al candado junto a la dirección y permítelo.' : 'No pude usar el micrófono: ' + e.message); }
    if (!$('edCamSel').options.length || !DS.listaLlena){ await llenarDispositivosDS(); DS.listaLlena = true; }
    // 2) cámara
    const cam = camElegidaDS();
    let video = null, propias = audio ? audio.getTracks() : [];
    avisoCamDS('');
    if (cam === 'tel'){
      const pista = telefonoListoEV() && TEL.stream && TEL.stream.getVideoTracks()[0];
      if (pista && pista.readyState === 'live'){ video = pista; DS.conTel = true; }
      else {
        avisoCamDS('📱 <b>Tu teléfono no está conectado.</b> Toca «Mostrar el código» y escanéalo con la cámara del teléfono. En cuanto se conecte, aquí verás tu imagen.' + PLAN_B_TEL, '<button class="btnP" data-av="codigo">📱 Mostrar el código</button><button class="pb" data-av="compu">📷 Usar la cámara de la compu</button><button class="pb" data-av="voz">Solo mi voz</button>');
        clearInterval(DS.esperaTel);
        DS.esperaTel = setInterval(async () => { if (telefonoListoEV() && TEL.stream && TEL.stream.getVideoTracks().length){ clearInterval(DS.esperaTel); if (!DS.grabando){ await soltarStreamDS(); await prepararStreamDS(); } } }, 1000);
      }
    } else if (cam && cam !== 'voz'){
      try {
        const vs = await navigator.mediaDevices.getUserMedia({ video:{ ...(cam !== 'auto' ? { deviceId:{ exact:cam } } : { facingMode:'user' }), width:{ ideal:1280 }, height:{ ideal:720 } } });
        video = vs.getVideoTracks()[0]; propias = propias.concat(vs.getTracks());
        if (!DS.etiquetas){ DS.etiquetas = true; const v0 = $('edCamSel').value; await llenarDispositivosDS(); $('edCamSel').value = v0; }
      } catch (e) {
        avisoCamDS(porQueNoCamDS(e), '<button class="pb" data-av="reintentar">↻ Reintentar</button><button class="pb" data-av="tel">📱 Usar mi teléfono</button><button class="pb" data-av="voz">Solo mi voz</button>');
      }
    }
    const pistas = [...(video ? [video] : []), ...(audio ? audio.getAudioTracks() : [])];
    if (!pistas.length) return;
    DS.stream = new MediaStream(pistas); DS.propias = propias;
    const v = $('edCam'); v.srcObject = video ? new MediaStream([video]) : null; v.hidden = !video;
    v.classList.toggle('sinEspejo', cam === 'tel' && TEL.info && TEL.info.camara === 'trasera');
    if (video) v.play().catch(() => {});
    // medidor de la voz
    if (audio) try {
      const ctx = audioEV(), an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(audio).connect(an);
      const buf = new Uint8Array(an.fftSize), barra = $('edNivelMic');
      cancelAnimationFrame(DS.rafNivel);
      const medir = () => { if (!DS.stream) return; an.getByteTimeDomainData(buf); let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x - 128)); barra.style.width = Math.min(100, m / 128 * 160) + '%'; DS.rafNivel = requestAnimationFrame(medir); };
      medir();
    } catch (e) {}
    pintarDiapoDS();
  } finally { DS.abriendo = false; }
}
async function soltarStreamDS(){
  cancelAnimationFrame(DS.rafNivel); clearInterval(DS.esperaTel);
  (DS.propias || []).forEach(t => t.stop());       // la imagen del teléfono no se apaga: sigue conectado
  DS.stream = null; DS.propias = [];
  const v = $('edCam'); if (v){ v.srcObject = null; v.hidden = true; }
}
// cuando el teléfono se conecta (o se desconecta) se actualiza la ventana
{ const antes = pintarTelEV;
  pintarTelEV = function(){
    antes.apply(this, arguments);
    if (!estaAbiertoDS() || DS.grabando) return;
    const o = $('edCamSel') && [...$('edCamSel').options].find(x => x.value === 'tel'); if (o) o.textContent = '📱 La cámara de mi teléfono' + (telefonoListoEV() ? ' (conectado)' : '');
    // solo se reacomoda cuando cambia de verdad (conectado ↔ no conectado), así «Cancelar» no reabre el código
    const ahora = telefonoListoEV() && !!TEL.stream;
    if (camElegidaDS() === 'tel' && ahora !== !!DS.conTel){ DS.conTel = ahora; soltarStreamDS().then(prepararStreamDS); }
  };
}
/* ---------- grabar ---------- */
function cuentaDS(){
  return new Promise(ok => {
    const c = $('edCuenta'); c.hidden = false; let n = 3; c.textContent = n;
    const iv = setInterval(() => { n--; if (n <= 0){ clearInterval(iv); c.hidden = true; ok(); } else c.textContent = n; }, 1000);
  });
}
async function grabarParteDS(sinCuenta){
  if (DS.grabando || DS.preparando) return;
  if (!DS.slides.length) return toast('Primero sube tu PowerPoint o PDF');
  if (!window.MediaRecorder) return toast('Este navegador no puede grabar. Usa Chrome o Edge.');
  DS.preparando = true;
  try {
    await prepararStreamDS(); if (!DS.stream) return;
    if (!sinCuenta && $('edCuentaChk').checked) await cuentaDS();
    const conVideo = DS.stream.getVideoTracks().length > 0;
    const tipos = conVideo ? tiposGrabacion : ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const mime = tipos.find(x => MediaRecorder.isTypeSupported(x)) || '';
    DS.rec = new MediaRecorder(DS.stream, mime ? { mimeType:mime, videoBitsPerSecond:2.5e6, audioBitsPerSecond:128000 } : {});
    DS.partes = []; DS.rec.ondataavailable = e => e.data.size && DS.partes.push(e.data);
    DS.rec.start(1000);
    DS.conVideo = conVideo; DS.idxGrab = DS.i; DS.seg = 0; DS.pausado = false; DS.grabando = true;
    let ult = performance.now();
    clearInterval(DS.reloj);
    DS.reloj = setInterval(() => { const ahora = performance.now(); if (!DS.pausado) DS.seg += (ahora - ult) / 1000; ult = ahora; $('edTiempo').textContent = fmtT(DS.seg).replace(/\.\d$/, ''); }, 200);
    pintarTodoDS();
  } finally { DS.preparando = false; }
}
function pausarDS(){
  if (!DS.grabando || !DS.rec) return;
  DS.pausado = !DS.pausado;
  try { DS.pausado ? DS.rec.pause() : DS.rec.resume(); } catch (e) {}
  pintarBotonesDS();
}
async function pararRecDS(){
  clearInterval(DS.reloj);
  const r = DS.rec; DS.rec = null;
  await new Promise(ok => { if (!r || r.state === 'inactive') return ok(); r.onstop = ok; try { r.stop(); } catch (e) { ok(); } });
  return r;
}
// guarda la parte de la diapositiva que se está grabando; seguir = pasar a la siguiente y seguir grabando
async function terminarParteDS(seguir){
  if (!DS.grabando || DS.terminando) return;
  DS.terminando = true;
  try {
    const r = await pararRecDS(), partes = DS.partes, dur = DS.seg, idx = DS.idxGrab, conVideo = DS.conVideo;
    DS.grabando = false;
    const hayMas = DS.i < DS.slides.length - 1;
    if (seguir && hayMas){ DS.i++; pintarTodoDS(); grabarParteDS(true); }   // la siguiente empieza ya, sin esperar a guardar
    else pintarTodoDS();
    if (!partes.length || dur < 0.4) return toast('Esa parte quedó vacía');
    await guardarParteDS(idx, new Blob(partes, { type:(r && r.mimeType || 'video/webm').split(';')[0] }), dur, conVideo);
    if (seguir && !hayMas) toast('🎉 Esa era la última diapositiva. Toca «✓ Listo» para ver tu video.');
  } catch (e) { toast('No se pudo guardar la parte: ' + e.message); }
  finally { DS.terminando = false; }
}
async function repetirParteDS(){
  if (!DS.grabando) return;
  await pararRecDS(); DS.grabando = false; DS.partes = [];
  toast('↺ Se borró. Vuelve a empezar esta diapositiva.');
  grabarParteDS(true);
}
async function guardarParteDS(idx, blob, dur, conVideo){
  const sl = DS.slides[idx]; if (!sl) return;
  const idv = nid();
  await guardarMedioEV(idv, { blob, nombre:`Voz · ${DS.nombre} · diapositiva ${sl.numero}`, tipo:conVideo ? 'video' : 'audio', dur });
  await cargarMedioEV(idv);
  const mImg = await cargarMedioEV(sl.img);
  const prev = sl.clip && EV.p.clips.find(c => c.id === sl.clip);
  const cam = { blob:idv, x:prev && prev.cam ? prev.cam.x : 0.86, y:prev && prev.cam ? prev.cam.y : 0.8, tam:prev && prev.cam ? prev.cam.tam : 0.26, forma:prev && prev.cam ? prev.cam.forma : 'circulo', visible:conVideo, conAudio:true };
  let c;
  if (prev){ c = prev; c.ini = 0; c.fin = dur; c.cam = cam; delete c.vozLimpia; }
  else {
    c = agregarClipEV(sl.img, mImg, { fin:dur, ajuste:'encajar', cam, nombre:'Diapositiva ' + sl.numero });
    // en orden: después de la diapositiva grabada anterior (o antes de la siguiente)
    EV.p.clips.splice(EV.p.clips.indexOf(c), 1);
    const conClip = DS.slides.map((s, j) => [j, s.clip && EV.p.clips.findIndex(x => x.id === s.clip)]).filter(([, p]) => p != null && p >= 0);
    const antes = conClip.filter(([j]) => j < idx).pop(), despues = conClip.find(([j]) => j > idx);
    if (antes) EV.p.clips.splice(antes[1] + 1, 0, c); else if (despues) EV.p.clips.splice(despues[1], 0, c); else EV.p.clips.push(c);
  }
  sl.clip = c.id; sl.dur = dur;
  EV.p.diapos = { nombre:DS.nombre, items:DS.slides };
  guardarProyectoEV(); pintarTodoEV(); pintarTiraDS(); if (!DS.grabando) pintarBotonesDS();
  if (typeof despuesDeGrabarEV === 'function') despuesDeGrabarEV(c);
  toast(`✓ Diapositiva ${sl.numero} guardada (${fmtT(dur).replace(/\.\d$/, '')})`);
}
/* ---------- pintar ---------- */
function irDiapo(i){ if (DS.grabando || !DS.slides.length) return; pararVistaDS(); DS.i = Math.max(0, Math.min(DS.slides.length - 1, i)); pintarTodoDS(); }
function pintarTodoDS(){ pintarDiapoDS(); pintarBotonesDS(); pintarTiraDS(); }
function pintarDiapoDS(){
  const cv = $('edLienzo'), esc = $('edEscenario'); if (!cv || !esc) return;
  const hay = DS.slides.length > 0; $('edVacio').hidden = hay && !$('edLeyendo').textContent;
  const sl = DS.slides[DS.i], m = sl && EV.medios[sl.img];
  const r = esc.getBoundingClientRect(), mw = Math.max(200, r.width), mh = Math.max(120, r.height);
  const iw = m && m.w || 16, ih = m && m.h || 9, k = Math.min(mw / iw, mh / ih);
  cv.style.width = Math.round(iw * k) + 'px'; cv.style.height = Math.round(ih * k) + 'px';
  cv.width = Math.round(iw * k * (window.devicePixelRatio || 1)); cv.height = Math.round(ih * k * (window.devicePixelRatio || 1));
  const x = cv.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height);
  if (m && m.el) x.drawImage(m.el, 0, 0, cv.width, cv.height);
  // la burbuja de la cámara, donde quedará en el video
  const v = $('edCam'), prev = sl && sl.clip && EV.p.clips.find(c => c.id === sl.clip), cam = prev && prev.cam;
  const lado = Math.min(iw * k, ih * k) * (cam ? cam.tam : 0.26);
  v.style.width = v.style.height = lado + 'px';
  v.style.left = (r.width - iw * k) / 2 + iw * k * (cam ? cam.x : 0.86) - lado / 2 + 'px';
  v.style.top = (r.height - ih * k) / 2 + ih * k * (cam ? cam.y : 0.8) - lado / 2 + 'px';
  v.style.borderRadius = cam && cam.forma === 'cuadro' ? '12%' : '50%';
  $('edNum').innerHTML = hay ? `Diapositiva <b>${DS.i + 1}</b> de ${DS.slides.length}` : '';
  const notas = sl && sl.notas ? sl.notas : '';
  $('edNotas').textContent = notas || (hay ? 'Esta diapositiva no tiene notas. (En PowerPoint se escriben abajo de cada diapositiva.)' : '');
  $('edNotas').classList.toggle('vacias', !notas);
}
function pintarBotonesDS(){
  const b = $('edBotones'); if (!b) return;
  const sl = DS.slides[DS.i], grabada = sl && sl.clip && EV.p.clips.some(c => c.id === sl.clip);
  $('evDiapos').classList.toggle('grabando', DS.grabando);
  $('edEnVivo').hidden = !DS.grabando;
  $('edEstado').textContent = DS.pausado ? 'En pausa' : 'Grabando';
  $('edEnVivo').classList.toggle('pausa', DS.pausado);
  $('edAnt').disabled = DS.grabando || DS.i === 0;
  $('edSig').disabled = !DS.slides.length || (!DS.grabando && DS.i >= DS.slides.length - 1);
  ['edSubir', 'edDiseno', 'edCamSel', 'edMicSel'].forEach(id => $(id).disabled = DS.grabando || !!DS.viendo);
  const ultima = DS.i >= DS.slides.length - 1;
  $('evDiapos').classList.toggle('viendo', !!DS.viendo);
  b.innerHTML = !DS.slides.length ? '' : DS.viendo
    ? `<button class="btnP" id="edVerBtn">■ Detener</button><button class="edGrabar" id="edGrabarBtn"><span class="punto"></span> Volver a grabar esta diapositiva</button>`
    : !DS.grabando
    ? (grabada ? `<button class="btnP" id="edVerBtn" title="Mira y escucha cómo quedó esta diapositiva">▶ Ver cómo quedó</button>` : '')
      + `<button class="edGrabar" id="edGrabarBtn"><span class="punto"></span> ${grabada ? 'Volver a grabar' : 'Grabar esta diapositiva'}</button>`
    : `<button class="pb" id="edPausaBtn">${DS.pausado ? '● Seguir' : '❚❚ Pausa'}</button>
       <button class="pb" id="edRepetirBtn" title="Borra lo que llevas de esta diapositiva y vuelve a empezarla">↺ Repetir</button>
       <button class="pb" id="edTerminarBtn" title="Guarda esta parte y deja de grabar">■ Terminar parte</button>
       <button class="btnP" id="edSeguirBtn" title="Guarda esta parte y sigue grabando la siguiente">${ultima ? '✓ Terminar' : 'Siguiente diapositiva ▶'}</button>`;
  if ($('edGrabarBtn')) $('edGrabarBtn').onclick = () => { pararVistaDS(); grabarParteDS(); };
  if ($('edVerBtn')) $('edVerBtn').onclick = () => DS.viendo ? pararVistaDS() : verParteDS();
  if ($('edPausaBtn')) $('edPausaBtn').onclick = pausarDS;
  if ($('edRepetirBtn')) $('edRepetirBtn').onclick = repetirParteDS;
  if ($('edTerminarBtn')) $('edTerminarBtn').onclick = () => terminarParteDS(false);
  if ($('edSeguirBtn')) $('edSeguirBtn').onclick = () => terminarParteDS(true);
}
function pintarTiraDS(){
  const t = $('edTira'); if (!t) return;
  t.innerHTML = DS.slides.map((s, j) => {
    const m = EV.medios[s.img] || {}, c = s.clip && EV.p.clips.find(x => x.id === s.clip);
    const dur = c ? fmtT(largoClip(c)).replace(/\.\d$/, '') : '';
    return `<button class="edMini${j === DS.i ? ' actual' : ''}${c ? ' lista' : ''}" data-j="${j}" role="listitem" aria-label="Diapositiva ${j + 1}${c ? ', grabada' : ''}"><img src="${m.url || ''}" alt=""><span class="edMiniNum">${j + 1}</span>${c ? `<span class="edMiniOk">✓ ${dur}</span>` : ''}</button>`;
  }).join('');
  t.querySelectorAll('.edMini').forEach(b => b.onclick = () => irDiapo(+b.dataset.j));
  const a = t.querySelector('.actual'); if (a) a.scrollIntoView({ block:'nearest', inline:'nearest' });
}

/* ---------- ▶ ver cómo quedó (tal como saldrá en el video) ---------- */
async function verParteDS(){
  const sl = DS.slides[DS.i], c = sl && sl.clip && EV.p.clips.find(x => x.id === sl.clip);
  if (!c || !c.cam || DS.grabando) return;
  pararVistaDS();
  audioEV();
  const mc = await cargarMedioEV(c.cam.blob);
  const vzOn = c.vozLimpia && c.vozLimpia.activa !== false, mv = vzOn ? await cargarMedioEV(c.vozLimpia.blob).catch(() => null) : null;
  const els = [mc.el, mv && mv.el].filter(Boolean);
  els.forEach(e => { try { e.pause(); e.currentTime = 0; e.playbackRate = 1; } catch (er) {} });
  if (mc.el._gain) mc.el._gain.gain.value = mv ? 0 : (c.mute ? 0 : (c.vol ?? 1));
  if (mv && mv.el._gain) mv.el._gain.gain.value = c.mute ? 0 : (c.vol ?? 1);
  const L = largoClip(c);
  DS.viendo = { c, els, t0:performance.now() };
  $('edCam').hidden = true; $('edVerBadge').hidden = false;
  pintarBotonesDS();
  await Promise.all(els.map(e => e.play().catch(() => {})));
  const cv = $('edLienzo'), x = cv.getContext('2d');
  const paso = () => {
    const v = DS.viendo; if (!v) return;
    const t = mc.el.currentTime || (performance.now() - v.t0) / 1000;
    x.save(); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
    pintarClipEV(x, c, Math.min(L, t), cv.width, cv.height, true);
    x.restore();
    $('edVerTiempo').textContent = fmtT(t).replace(/\.\d$/, '') + ' de ' + fmtT(L).replace(/\.\d$/, '');
    if (t >= L - 0.05 || mc.el.ended) return pararVistaDS();
    v.raf = requestAnimationFrame(paso);
  };
  paso();
}
function pararVistaDS(){
  const v = DS.viendo; if (!v) return;
  DS.viendo = null; cancelAnimationFrame(v.raf);
  v.els.forEach(e => { try { e.pause(); } catch (er) {} });
  $('edVerBadge').hidden = true;
  if (DS.stream && DS.stream.getVideoTracks().length) $('edCam').hidden = false;
  pintarDiapoDS(); pintarBotonesDS();
}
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
/* =========================================================
   CALIDAD DEL VIDEO (v102): Normal (720p) o Alta (1080p)
   Junto a «Formato». En Alta el lienzo y el video exportado salen en
   1920×1080 (o 1080×1920 vertical) y con el doble de datos por segundo,
   para que la grabación no pierda nitidez. Se recuerda la elección.
   ========================================================= */
const CALIDADES_EV = {
  normal:{ n:'Normal (720p)', tam:FORMATOS_EV, bps:6e6 },
  alta:{ n:'Alta (1080p)', tam:{ '16:9':[1920, 1080], '9:16':[1080, 1920], '1:1':[1080, 1080], '4:5':[1080, 1350] }, bps:12e6 }
};
const calidadEV = () => CALIDADES_EV[leerLS('disenador_calidadVideo') || 'alta'] ? (leerLS('disenador_calidadVideo') || 'alta') : 'alta';
(() => {
  const fmt = $('evFormato'); if (!fmt || $('evCalidad')) return;
  const l = document.createElement('label'); l.className = 'evFmt';
  l.innerHTML = `Calidad <select id="evCalidad">${Object.entries(CALIDADES_EV).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select>`;
  fmt.closest('label').after(l);
  const sel = l.querySelector('select'); sel.value = calidadEV();
  sel.onchange = () => { guardarLS('disenador_calidadVideo', sel.value); ajustarLienzoEV(); verEnEV(EV.t); toast(sel.value === 'alta' ? '✨ Calidad alta: tu video saldrá en 1080p' : 'Calidad normal: 720p (más ligero y rápido de exportar)'); };
})();
// un solo cambio de tamaño (antes pasaba por 720p y luego 1080p)
ajustarLienzoEV = function(){
  if (!CALIDADES_EV[calidadEV()].tam[EV.p.formato]) EV.p.formato = '16:9';
  const [w, h] = CALIDADES_EV[calidadEV()].tam[EV.p.formato], cv = $('evLienzo');
  if (EV.exportando) return;          // nunca se cambia el tamaño mientras se crea el video
  if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  $('evFormato').value = EV.p.formato;
};
/* =====================================================================
   EXPORTAR MP4 QUE SUENA EN TODOS LADOS (H.264 + audio AAC)
   Chrome en Windows dice que puede grabar MP4 con AAC pero entrega un
   archivo vacío, y el MP4 que sí graba trae el audio en Opus, que el
   reproductor de Windows, algunos celulares y editores no leen (se ve
   el video pero queda mudo). Aquí el MP4 se arma a mano: el navegador
   codifica (WebCodecs) y mp4-muxer (MIT) acomoda video y audio.
   Si algo de esto no existe en el navegador, se usa la grabadora de
   siempre (MediaRecorder) como respaldo.
   ===================================================================== */
const URL_MP4MUX = 'js/mp4-muxer.js';

/* el audio del estudio siempre a 48 kHz: el AAC lo necesita y algunos
   audífonos Bluetooth dejan la compu en 16 kHz (voz de teléfono) */
{ const antes = audioEV;
  audioEV = function(){
    if (!EV.ctx){
      try {
        EV.ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate:48000 });
        EV.master = EV.ctx.createGain(); EV.master.connect(EV.ctx.destination);
        EV.recDest = EV.ctx.createMediaStreamDestination(); EV.master.connect(EV.recDest);
      } catch (e) { EV.ctx = null; }
    }
    return antes.apply(this, arguments);
  };
}

/* ¿se puede armar el MP4 con AAC en este navegador? → configuración o null */
async function configMP4EV(w, h, bps){
  if (!(window.VideoEncoder && window.AudioEncoder && window.VideoFrame && window.AudioData && window.MediaStreamTrackProcessor)) return null;
  if (w % 2 || h % 2) return null;
  const grande = w * h > 1280 * 720;
  const codecs = grande ? ['avc1.640028', 'avc1.4d0028', 'avc1.42E028'] : ['avc1.42E01F', 'avc1.4d001F', 'avc1.640028', 'avc1.42E028'];
  let video = null;
  for (const codec of codecs){
    const cfg = { codec, width:w, height:h, bitrate:bps, framerate:30, avc:{ format:'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported){ video = cfg; break; } } catch (e) {}
  }
  if (!video) return null;
  const sr = audioEV().sampleRate, ch = 2;
  const acodec = window.EV_AUDIO_PRUEBA || 'mp4a.40.2';   // las pruebas en Linux usan 'opus' (ahí no hay AAC)
  const audio = { codec:acodec, sampleRate:sr, numberOfChannels:ch, bitrate:160000 };
  try { if (!(await AudioEncoder.isConfigSupported(audio)).supported) return null; } catch (e) { return null; }
  return { video, audio };
}

/* se comporta como MediaRecorder (start/pause/resume/stop, ondataavailable, onstop, onerror) */
class GrabadorMP4 {
  constructor(stream, cfg){
    this.stream = stream; this.cfg = cfg; this.state = 'inactive'; this.mimeType = 'video/mp4'; this.esWC = true;
    this.cuadros = 0; this.muestras = 0; this.ondataavailable = null; this.onstop = null; this.onerror = null;
    this.lectores = []; this.pausaTotal = 0; this.pausadoEn = 0; this.ultimaClave = -1e9; this.audioBase = null; this.audioN = 0;
  }
  ahoraUs(){ return Math.max(0, (performance.now() - this.t0 - this.pausaTotal) * 1000); }
  fallo(e){
    if (this.roto) return; this.roto = true;
    const msg = (e && (e.message || e.name)) || String(e);
    console.warn('MP4:', msg);
    if (this.onerror) this.onerror({ error:{ message:msg } });
    this.stop();
  }
  leer(track, fn, reserva){
    // la reserva evita que se tiren trozos de audio cuando la página está ocupada dibujando
    const r = new MediaStreamTrackProcessor(reserva ? { track, maxBufferSize:reserva } : { track }).readable.getReader();
    this.lectores.push(r);
    (async () => {
      try {
        for (;;){
          const { value, done } = await r.read();
          if (done) break;
          if (this.state !== 'recording' || this.roto){ value.close(); continue; }
          try { fn(value); } catch (e) { try { value.close(); } catch (er) {} this.fallo(e); }
        }
      } catch (e) {}
    })();
  }
  start(){
    const { video, audio } = this.cfg;
    const M = window.Mp4Muxer;
    this.mux = new M.Muxer({
      target:new M.ArrayBufferTarget(),
      video:{ codec:'avc', width:video.width, height:video.height },
      audio:{ codec:audio.codec.startsWith('mp4a') ? 'aac' : 'opus', numberOfChannels:audio.numberOfChannels, sampleRate:audio.sampleRate },
      fastStart:'in-memory', firstTimestampBehavior:'offset'
    });
    this.venc = new VideoEncoder({ output:(c, m) => { try { this.mux.addVideoChunk(c, m); } catch (e) { this.fallo(e); } }, error:e => this.fallo(e) });
    this.venc.configure(video);
    this.aenc = new AudioEncoder({ output:(c, m) => { try { this.mux.addAudioChunk(c, m); } catch (e) { this.fallo(e); } }, error:e => this.fallo(e) });
    this.aenc.configure(audio);
    this.t0 = performance.now(); this.state = 'recording';
    // copias de las pistas: al terminar se cierran sin apagar el audio del estudio (se usa en la próxima exportación)
    const v0 = this.stream.getVideoTracks()[0], a0 = this.stream.getAudioTracks()[0];
    const vt = v0 && v0.clone(), at = a0 && a0.clone();
    this.copias = [vt, at].filter(Boolean);
    if (vt) this.leer(vt, f => {
      if (this.venc.encodeQueueSize > 20){ f.close(); return; }   // la compu va atrasada: se salta un cuadro
      const ts = Math.max(this.ahoraUs(), (this.tsVideo ?? -1e9) + 16667), clave = ts - this.ultimaClave >= 2e6;   // cuadros que llegan juntos no pueden compartir tiempo
      this.tsVideo = ts;
      if (clave) this.ultimaClave = ts;
      const nf = new VideoFrame(f, { timestamp:ts, duration:33333 }); f.close();
      this.venc.encode(nf, { keyFrame:clave }); nf.close();
      this.cuadros++;
    });
    if (at) this.leer(at, d => {
      const n = d.numberOfFrames, chIn = d.numberOfChannels, ch = audio.numberOfChannels;
      if (d.sampleRate !== audio.sampleRate){ d.close(); return; }
      if (this.audioBase === null){ this.audioBase = this.ahoraUs(); this.audioN = 0; }   // después de una pausa vuelve a empezar la cuenta
      const buf = new Float32Array(n * ch);
      for (let i = 0; i < ch; i++) d.copyTo(buf.subarray(i * n, (i + 1) * n), { planeIndex:Math.min(i, chIn - 1), format:'f32-planar' });
      const ts = Math.round(this.audioBase + this.audioN / audio.sampleRate * 1e6);
      this.audioN += n; d.close();
      const nd = new AudioData({ format:'f32-planar', sampleRate:audio.sampleRate, numberOfFrames:n, numberOfChannels:ch, timestamp:ts, data:buf });
      this.aenc.encode(nd); nd.close();
      this.muestras += n;
    }, 1000);
  }
  pause(){ if (this.state !== 'recording') return; this.state = 'paused'; this.pausadoEn = performance.now(); }
  resume(){ if (this.state !== 'paused') return; this.pausaTotal += performance.now() - this.pausadoEn; this.audioBase = null; this.state = 'recording'; }
  async stop(){
    if (this.state === 'inactive' || this.parando) return;
    this.parando = true; this.state = 'inactive';
    this.lectores.forEach(r => { try { r.cancel(); } catch (e) {} });
    this.copias.forEach(t => { try { t.stop(); } catch (e) {} });
    let blob = null;
    try {
      if (!this.roto || this.cuadros){
        await Promise.race([Promise.all([this.venc.flush(), this.aenc.flush()]), new Promise(r => setTimeout(r, 8000))]);
        if (this.cuadros){ this.mux.finalize(); blob = new Blob([this.mux.target.buffer], { type:'video/mp4' }); }
      }
    } catch (e) { console.warn('MP4 al terminar:', e); if (this.onerror) this.onerror({ error:{ message:e.message || String(e) } }); }
    try { this.venc.close(); } catch (e) {} try { this.aenc.close(); } catch (e) {}
    if (blob && blob.size && this.ondataavailable) this.ondataavailable({ data:blob });
    if (this.onstop) this.onstop();
  }
}

/* el exportar elige: primero el MP4 armado a mano; si falla, los formatos de la grabadora */
async function grabadorExportEV(stream, intento, w, h, bps){
  const lista = [];
  const cfg = await configMP4EV(w, h, bps).catch(() => null);
  if (cfg){
    try { await scriptUna(URL_MP4MUX); if (window.Mp4Muxer) lista.push({ wc:cfg }); } catch (e) {}
  }
  const grande = w * h > 1280 * 720;
  // los MP4 con AAC de la grabadora van al final: en Windows dicen que sí pero salen vacíos
  const mrs = [...(grande ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2'] : []), ...tiposGrabacion]
    .filter((t, i, a) => a.indexOf(t) === i && MediaRecorder.isTypeSupported(t));
  if (lista.length){   // con el MP4 a mano listo, de respaldo va primero WebM (el MP4 con Opus queda mudo en Windows)
    const webm = mrs.filter(t => t.includes('webm')), resto = mrs.filter(t => !t.includes('webm') && !t.includes('mp4a')), conAAC = mrs.filter(t => t.includes('mp4a'));
    lista.push(...[...webm, ...resto, ...conAAC].map(m => ({ mime:m })));
  } else lista.push(...mrs.map(m => ({ mime:m })));
  const op = lista[intento] || {};
  const rec = op.wc ? new GrabadorMP4(stream, op.wc)
    : new MediaRecorder(stream, op.mime ? { mimeType:op.mime, videoBitsPerSecond:bps, audioBitsPerSecond:160000 } : {});
  EV.grabador = rec;
  return { rec, total:lista.length, nombre:op.wc ? 'MP4 (H.264 + AAC)' : (op.mime || 'automático') };
}
/* =====================================================================
   MIS VIDEOS: empezar un video nuevo sin perder el que tenías
   El estudio guardaba un solo video. Ahora, al empezar uno nuevo, el que
   tenías se guarda en «Mis videos» (en este navegador) y lo puedes volver
   a abrir cuando quieras. Los videos, fotos y audios siguen en tu biblioteca.
   ===================================================================== */
const leerMisVideosEV = async () => { try { return JSON.parse(await dbEVop('estado', 'readonly', st => st.get('videos')) || '[]'); } catch (e) { return []; } };
const ponerMisVideosEV = lista => dbEVop('estado', 'readwrite', st => st.put(JSON.stringify(lista), 'videos'));
const videoConAlgoEV = p => !!(p && ((p.clips && p.clips.length) || (p.textos && p.textos.length)));
function duracionProyectoEV(p){ try { return (p.clips || []).reduce((a, c) => a + largoClip(c), 0); } catch (e) { return 0; } }

// carga el proyecto guardado (si el estudio aún no se abrió) sin pintar nada
async function asegurarProyectoEV(){
  if (EV.cargado) return;
  EV.cargado = true;
  try { const j = await dbEVop('estado', 'readonly', st => st.get('proyecto')); if (j) EV.p = { ...EV.p, ...JSON.parse(j) }; } catch (e) {}
  await cargarMediosDeEV();
  EV.hist = [JSON.stringify(EV.p)]; EV.hi = 0;
}
async function cargarMediosDeEV(){
  const ids = new Set([...EV.p.clips.flatMap(c => [c.blob, c.cam && c.cam.blob, c.vozLimpia && c.vozLimpia.blob]), EV.p.musica && EV.p.musica.blob, ...(EV.p.capas || []).map(k => k.blob)].filter(Boolean));
  await Promise.all([...ids].map(id => cargarMedioEV(id).catch(() => { EV.p.clips = EV.p.clips.filter(c => c.blob !== id); })));
}
// guarda el video actual en «Mis videos» (si tiene algo)
async function archivarVideoActualEV(){
  if (!videoConAlgoEV(EV.p)) return;
  if (!EV.p.id) EV.p.id = nid();
  const lista = (await leerMisVideosEV()).filter(v => v.id !== EV.p.id);
  lista.unshift({ id:EV.p.id, nombre:EV.p.nombre || 'Mi video', fecha:Date.now(), dur:duracionProyectoEV(EV.p), formato:EV.p.formato, json:JSON.stringify(EV.p) });
  await ponerMisVideosEV(lista.slice(0, 40));
}
function cambiarProyectoEV(p){
  reproducirEV(false); pausarTodoEV();
  EV.p = p; EV.sel = null; EV.t = 0;
  EV.hist = [JSON.stringify(EV.p)]; EV.hi = 0;
  guardarProyectoEV(false);
  $('evNombre').value = EV.p.nombre || 'Mi video';
  ajustarLienzoEV(); pintarTodoEV(); verEnEV(0);
}
// conDiseno: el video nuevo empieza con las páginas de tu diseño
async function nuevoVideoEV(conDiseno){
  await asegurarProyectoEV();
  await archivarVideoActualEV().catch(() => {});
  const formato = EV.p.formato || '16:9';
  cambiarProyectoEV({ id:nid(), formato, clips:[], textos:[], musica:null, nombre:'Mi video' });
  if (!$('estudioVideo').classList.contains('abierto')) await abrirEstudioVideo();
  if (conDiseno){ await paginasAClipsEV(true); EV.p.nombre = ($('nombreDiseno').value || 'Mi diseño') + ' (video)'; $('evNombre').value = EV.p.nombre; guardarProyectoEV(false); }
  else { tabEV('grabar'); toast('🎬 Video nuevo. El anterior quedó guardado en «Mis videos».'); }
}
async function abrirVideoGuardadoEV(id){
  await asegurarProyectoEV();
  const lista = await leerMisVideosEV(), v = lista.find(x => x.id === id);
  if (!v) return toast('No encontré ese video');
  await archivarVideoActualEV().catch(() => {});
  await ponerMisVideosEV((await leerMisVideosEV()).filter(x => x.id !== id));
  cargando(true);
  try {
    const p = { formato:'16:9', clips:[], textos:[], musica:null, nombre:'Mi video', ...JSON.parse(v.json) };
    EV.p = p; await cargarMediosDeEV();
    cambiarProyectoEV(EV.p);
  } finally { cargando(false); }
  if (!$('estudioVideo').classList.contains('abierto')) await abrirEstudioVideo();
  toast('▶ Abriste «' + (v.nombre || 'Mi video') + '»');
}
async function borrarVideoGuardadoEV(id){ await ponerMisVideosEV((await leerMisVideosEV()).filter(x => x.id !== id)); }

/* ---------- la ventana «¿Seguir o empezar uno nuevo?» (también sirve como «Mis videos») ---------- */
async function elegirVideoEV(){
  await asegurarProyectoEV();
  const lista = await leerMisVideosEV();
  const actual = videoConAlgoEV(EV.p) ? EV.p : null;
  const hayDiseno = typeof hayDisenoInicio === 'function' && hayDisenoInicio();
  return new Promise(ok => {
    let m = $('mElegirVideo');
    if (!m){ m = document.createElement('div'); m.className = 'modal'; m.id = 'mElegirVideo'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'evElTit'); document.body.appendChild(m); }
    const fecha = t => new Date(t).toLocaleDateString('es-MX', { day:'numeric', month:'short' }) + ' ' + new Date(t).toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
    m.innerHTML = `<div class="caja evElegir">
      <h3 id="evElTit">🎬 ¿Qué video quieres hacer?</h3>
      ${actual ? `<button class="evElOp evElSeguir" data-a="seguir"><b>▶ Seguir con «${esc(actual.nombre || 'Mi video')}»</b><small>${fmtT(duracionProyectoEV(actual)).replace(/\.\d$/, '')} · ${actual.clips.length} clip${actual.clips.length === 1 ? '' : 's'} · lo tenías abierto</small></button>` : ''}
      <button class="evElOp" data-a="nuevo"><b>＋ Empezar un video nuevo</b><small>${actual ? 'El que tenías se guarda en «Mis videos»' : 'En blanco: graba, sube o usa una plantilla'}</small></button>
      ${hayDiseno ? `<button class="evElOp" data-a="diseno"><b>🖼 Video nuevo con las páginas de mi diseño</b><small>«${esc(($('nombreDiseno').value || 'Mi diseño').trim())}»: cada página es una escena</small></button>` : ''}
      ${lista.length ? `<h4>Mis videos guardados</h4><div class="evElLista">${lista.map(v => `<div class="evElVid"><button class="evElOp" data-abrir="${esc(v.id)}"><b>${esc(v.nombre || 'Mi video')}</b><small>${fmtT(v.dur || 0).replace(/\.\d$/, '')} · ${fecha(v.fecha)}</small></button><button class="evElBorrar" data-borrar="${esc(v.id)}" title="Quitar de la lista" aria-label="Quitar «${esc(v.nombre || 'Mi video')}» de la lista">🗑</button></div>`).join('')}</div>` : ''}
      <div class="acciones"><button class="btnS" data-a="cancelar">Cancelar</button></div>
    </div>`;
    const cerrar = r => { m.removeEventListener('keydown', tecla); cerrarModal('mElegirVideo'); ok(r); };
    const tecla = e => { if (e.key === 'Escape'){ e.stopPropagation(); cerrar(null); } };
    m.addEventListener('keydown', tecla);
    m.onclick = e => { if (e.target === m) cerrar(null); };
    m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => cerrar(b.dataset.a === 'cancelar' ? null : { accion:b.dataset.a }));
    m.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => cerrar({ accion:'abrir', id:b.dataset.abrir }));
    m.querySelectorAll('[data-borrar]').forEach(b => b.onclick = async () => {
      const v = lista.find(x => x.id === b.dataset.borrar);
      if (!confirm('¿Quitar «' + ((v && v.nombre) || 'Mi video') + '» de tus videos guardados? No se puede deshacer.')) return;
      await borrarVideoGuardadoEV(b.dataset.borrar); b.closest('.evElVid').remove();
    });
    abrirModal('mElegirVideo');
  });
}
// hace lo que se eligió en la ventana
async function aplicarEleccionVideoEV(r){
  if (!r) return false;
  if (r.accion === 'seguir'){ if (!$('estudioVideo').classList.contains('abierto')) await abrirEstudioVideo(); return true; }
  if (r.accion === 'nuevo'){ await nuevoVideoEV(false); return true; }
  if (r.accion === 'diseno'){ await nuevoVideoEV(true); return true; }
  if (r.accion === 'abrir'){ await abrirVideoGuardadoEV(r.id); return true; }
  return false;
}

/* botón «📁 Mis videos» junto al nombre del video */
(function(){
  const nom = $('evNombre'); if (!nom || $('evMisVideos')) return;
  const b = document.createElement('button'); b.className = 'pb'; b.id = 'evMisVideos'; b.title = 'Empezar un video nuevo o abrir otro de tus videos';
  b.textContent = '📁 Mis videos';
  b.onclick = async () => aplicarEleccionVideoEV(await elegirVideoEV());
  nom.after(b);
})();

/* ¿hay algo que elegir? (un video empezado, videos guardados o un diseño) — si no, el estudio abre directo */
async function hayQueElegirVideoEV(){
  await asegurarProyectoEV();
  if (videoConAlgoEV(EV.p)) return true;
  if ((await leerMisVideosEV()).length) return true;
  return typeof hayDisenoInicio === 'function' && hayDisenoInicio();
}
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
/* =====================================================================
   MIS ARCHIVOS: SELECCIONAR VARIOS Y BORRARLOS DE UNA VEZ
   «☑ Seleccionar» pone casillas en cada archivo. Se pueden marcar
   uno por uno o todos, y borrarlos juntos. Si alguno se usa en un video
   se dice en cuál y se puede borrar solo lo libre o todo (y se quita de esos videos).
   ===================================================================== */
const SEL_ARCH = { activo:false, ids:new Set() };

function pintarBarraSelArchEV(){
  const b = $('evBiblio'); if (!b) return;
  let barra = $('evSelArch');
  if (!barra){
    barra = document.createElement('div'); barra.id = 'evSelArch'; barra.className = 'evSelArch';
    b.before(barra);
  }
  const hay = b.querySelectorAll('.evMedio').length;
  barra.hidden = !hay;
  if (!SEL_ARCH.activo){
    barra.innerHTML = `<button class="pb" id="evSelArchOn" title="Marcar varios archivos para borrarlos juntos">☑ Seleccionar</button>`;
    $('evSelArchOn').onclick = () => { SEL_ARCH.activo = true; SEL_ARCH.ids.clear(); marcarSelArchEV(); };
  } else {
    const n = SEL_ARCH.ids.size, todos = n && n === hay;
    barra.innerHTML = `<span class="evSelCuenta" aria-live="polite">${n ? n + ' marcado' + (n === 1 ? '' : 's') : 'Toca los archivos que quieras borrar'}</span>
      <button class="pb" id="evSelArchTodos">${todos ? 'Quitar marcas' : 'Marcar todos'}</button>
      <button class="pb evSelBorrar" id="evSelArchBorrar"${n ? '' : ' disabled'}>🗑 Borrar${n ? ' (' + n + ')' : ''}</button>
      <button class="pb" id="evSelArchOff">Listo</button>`;
    $('evSelArchTodos').onclick = () => { if (todos) SEL_ARCH.ids.clear(); else b.querySelectorAll('.evMedio').forEach(x => SEL_ARCH.ids.add(x.dataset.id)); marcarSelArchEV(); };
    $('evSelArchOff').onclick = () => { SEL_ARCH.activo = false; SEL_ARCH.ids.clear(); marcarSelArchEV(); };
    $('evSelArchBorrar').onclick = borrarVariosArchEV;
  }
}
function marcarSelArchEV(){
  const b = $('evBiblio'); if (!b) return;
  b.classList.toggle('seleccionando', SEL_ARCH.activo);
  b.querySelectorAll('.evMedio').forEach(x => {
    const on = SEL_ARCH.ids.has(x.dataset.id);
    x.classList.toggle('marcado', on);
    if (SEL_ARCH.activo) x.setAttribute('aria-pressed', String(on)); else x.removeAttribute('aria-pressed');
  });
  pintarBarraSelArchEV();
}
// ¿en qué video se usa cada archivo?  → Map id → ['tu video abierto', '«Video uno»', …]
async function dondeSeUsanEV(ids){
  const donde = new Map(ids.map(id => [id, []]));
  const revisar = (p, etiqueta) => {
    const usa = new Set();
    (p.clips || []).forEach(c => { usa.add(c.blob); if (c.cam) usa.add(c.cam.blob); if (c.vozLimpia) usa.add(c.vozLimpia.blob); });
    (p.capas || []).forEach(k => usa.add(k.blob));
    if (p.musica) usa.add(p.musica.blob);
    ((p.diapos && p.diapos.items) || []).forEach(it => usa.add(it.img));
    ids.forEach(id => { if (usa.has(id)) donde.get(id).push(etiqueta); });
  };
  revisar(EV.p, 'el video que tienes abierto');
  try { for (const v of await leerMisVideosEV()){ try { revisar(JSON.parse(v.json), '«' + (v.nombre || 'Mi video') + '» (en Mis videos)'); } catch (e) {} } } catch (e) {}
  return donde;
}
// quita de un proyecto todo lo que usa esos archivos (la grabación de una diapositiva se quita y la diapositiva se queda)
function quitarArchivosDeProyectoEV(p, ids){
  const fuera = id => ids.has(id);
  p.clips = (p.clips || []).filter(c => !fuera(c.blob));
  p.clips.forEach(c => { if (c.cam && fuera(c.cam.blob)) c.cam = null; if (c.vozLimpia && fuera(c.vozLimpia.blob)) delete c.vozLimpia; });
  p.capas = (p.capas || []).filter(k => !fuera(k.blob));
  if (p.musica && fuera(p.musica.blob)) p.musica = null;
  if (p.diapos && p.diapos.items) p.diapos.items = p.diapos.items.filter(it => !fuera(it.img));
}
async function borrarVariosArchEV(){
  const ids = [...SEL_ARCH.ids]; if (!ids.length) return;
  const donde = await dondeSeUsanEV(ids), ocupados = ids.filter(id => donde.get(id).length), libres = ids.filter(id => !donde.get(id).length);
  const nom = id => esc((EV.medios[id] || {}).nombre || 'archivo');
  let r;
  if (!ocupados.length){
    r = await preguntaEV('🗑 Borrar ' + ids.length + ' archivo' + (ids.length === 1 ? '' : 's'), '<p>Se borran de este navegador y no se pueden recuperar.</p>', [{ t:'Cancelar', v:null }, { t:'🗑 Borrar', v:'libres', clase:'btnP' }]);
  } else {
    const lista = ocupados.map(id => `<li><b>${nom(id)}</b> — se usa en ${donde.get(id).map(esc).join(', ')}</li>`).join('');
    const botones = [{ t:'Cancelar', v:null }];
    if (libres.length) botones.push({ t:'Borrar solo los libres (' + libres.length + ')', v:'libres' });
    botones.push({ t:'🗑 Borrar todos (' + ids.length + ')', v:'todos', clase:'btnP' });
    r = await preguntaEV('⚠ ' + (ocupados.length === ids.length ? 'Estos archivos se usan en tus videos' : 'Algunos archivos se usan en tus videos'),
      `<p>${ocupados.length === 1 ? 'Este archivo está' : 'Estos ' + ocupados.length + ' archivos están'} dentro de un video:</p><ul class="evListaUso">${lista}</ul>
       <p>Si los borras todos, también se quitan de esos videos (las diapositivas se quedan, pero sin tu grabación). No se puede deshacer.</p>`, botones);
  }
  if (!r || !r.v) return;
  const aBorrar = r.v === 'todos' ? ids : libres;
  if (!aBorrar.length) return;
  cargando(true);
  let hechos = 0;
  try {
    if (r.v === 'todos' && ocupados.length){
      const set = new Set(ocupados);
      reproducirEV(false); pausarTodoEV();
      quitarArchivosDeProyectoEV(EV.p, set);
      if (EV.sel && !EV.p.clips.some(c => c.id === EV.sel.id) && !(EV.p.capas || []).some(k => k.id === EV.sel.id)) EV.sel = null;
      guardarProyectoEV(); pintarTodoEV();
      try {
        const vids = await leerMisVideosEV();
        vids.forEach(v => { try { const p = JSON.parse(v.json); quitarArchivosDeProyectoEV(p, set); v.json = JSON.stringify(p); v.dur = duracionProyectoEV(p); } catch (e) {} });
        await ponerMisVideosEV(vids);
      } catch (e) {}
    }
    for (const id of aBorrar){
      try { await borrarMedioEV(id); const m = EV.medios[id]; if (m){ if (m.el && m.el.pause) m.el.pause(); if (m.url) URL.revokeObjectURL(m.url); } delete EV.medios[id]; hechos++; } catch (e) {}
    }
  } finally { cargando(false); }
  SEL_ARCH.ids.clear(); SEL_ARCH.activo = false;
  await pintarBibliotecaEV();
  toast('🗑 ' + hechos + ' archivo' + (hechos === 1 ? ' borrado' : 's borrados') + (aBorrar.length < ids.length ? ' · ' + (ids.length - aBorrar.length) + ' se quedaron porque están en uso' : ''));
}

// en modo selección, tocar un archivo lo marca (en vez de agregarlo al video)
{ const antes = pintarBibliotecaEV;
  pintarBibliotecaEV = async function(){
    await antes.apply(this, arguments);
    const b = $('evBiblio'); if (!b) return;
    const ids = new Set([...b.querySelectorAll('.evMedio')].map(x => x.dataset.id));
    [...SEL_ARCH.ids].forEach(id => { if (!ids.has(id)) SEL_ARCH.ids.delete(id); });
    if (!b._selArch){
      b._selArch = true;
      b.addEventListener('click', e => {
        if (!SEL_ARCH.activo) return;
        const x = e.target.closest('.evMedio'); if (!x) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (SEL_ARCH.ids.has(x.dataset.id)) SEL_ARCH.ids.delete(x.dataset.id); else SEL_ARCH.ids.add(x.dataset.id);
        marcarSelArchEV();
      }, true);
    }
    marcarSelArchEV();
  };
}
/* =====================================================================
   FORMAS PARA METER EL VIDEO ADENTRO
   Igual que la burbuja de la cámara, las capas encima del video (y la
   burbuja misma) pueden ir dentro de una forma: círculo, corazón,
   estrella, hexágono, nube, globo de diálogo… La forma recorta el video
   o la foto, se le puede poner borde y sombra, y se coloca en una esquina.
   Las formas se dibujan en un cuadro de -0.5 a 0.5 y se estiran al tamaño.
   ===================================================================== */
const FORMAS_EV = {
  normal:    { n:'Rectángulo', d:'M3 5h18v14H3z' },
  redondo:   { n:'Esquinas redondas', d:'M7 4h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z' },
  circulo:   { n:'Círculo', d:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z' },
  pildora:   { n:'Píldora', d:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6z' },
  corazon:   { n:'Corazón', d:'M12 20.5C7 17 3 13.6 3 9.6 3 7 5 5 7.4 5c1.9 0 3.5 1.1 4.6 2.6C13.1 6.1 14.7 5 16.6 5 19 5 21 7 21 9.6c0 4-4 7.4-9 10.9z' },
  estrella:  { n:'Estrella', d:'M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z' },
  hexagono:  { n:'Hexágono', d:'M7 3.5h10l5 8.5-5 8.5H7l-5-8.5z' },
  triangulo: { n:'Triángulo', d:'M12 3l10 17H2z' },
  rombo:     { n:'Rombo', d:'M12 2l10 10-10 10L2 12z' },
  arco:      { n:'Ventana (arco)', d:'M4 21V11a8 8 0 0 1 16 0v10z' },
  nube:      { n:'Nube', d:'M7 19a4.5 4.5 0 0 1-.6-9A5.5 5.5 0 0 1 17 8.2 4.4 4.4 0 0 1 17.5 19z' },
  globo:     { n:'Globo de diálogo', d:'M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-5 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z' },
  gota:      { n:'Gota', d:'M12 2.5s7 7.2 7 12a7 7 0 0 1-14 0c0-4.8 7-12 7-12z' },
  mancha:    { n:'Mancha (orgánica)', d:'M12.5 3c4.2-.3 8.4 2.6 8.5 7 .1 4.6-3 9.8-8.4 10.5C7.2 21.2 3 17.8 3 13.2 3 8.4 7.4 3.4 12.5 3z' }
};
// arma el camino de la forma (centro cx, cy y tamaño w × h) en el contexto x
function caminoFormaEV(x, forma, cx, cy, w, h){
  x.beginPath();
  if (forma === 'redondo' || forma === 'pildora' || forma === 'normal' || !FORMAS_EV[forma]){
    const r = forma === 'pildora' ? Math.min(w, h) / 2 : forma === 'redondo' ? Math.min(w, h) * 0.12 : 0;
    if (r && x.roundRect) x.roundRect(cx - w / 2, cy - h / 2, w, h, r); else x.rect(cx - w / 2, cy - h / 2, w, h);
    return;
  }
  x.save(); x.translate(cx, cy); x.scale(w, h);   // los puntos quedan transformados aunque luego se restaure
  const P = pts => { x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); };
  const poligono = (n, r1, r2, giro, dy) => { const pts = []; const tot = r2 ? n * 2 : n; for (let i = 0; i < tot; i++){ const a = giro + i * Math.PI * 2 / tot, r = r2 && i % 2 ? r2 : r1; pts.push([Math.cos(a) * r, Math.sin(a) * r + (dy || 0)]); } P(pts); };
  switch (forma){
    case 'circulo': x.arc(0, 0, 0.5, 0, Math.PI * 2); break;
    case 'corazon':
      x.moveTo(0, 0.46);
      x.bezierCurveTo(-0.32, 0.22, -0.5, 0.02, -0.5, -0.17);
      x.bezierCurveTo(-0.5, -0.4, -0.22, -0.5, 0, -0.27);
      x.bezierCurveTo(0.22, -0.5, 0.5, -0.4, 0.5, -0.17);
      x.bezierCurveTo(0.5, 0.02, 0.32, 0.22, 0, 0.46); x.closePath(); break;
    case 'estrella': poligono(5, 0.5, 0.21, -Math.PI / 2, 0.05); break;   // bajada un poco para que quede centrada
    case 'hexagono': P([[-0.25, -0.5], [0.25, -0.5], [0.5, 0], [0.25, 0.5], [-0.25, 0.5], [-0.5, 0]]); break;
    case 'triangulo': P([[0, -0.5], [0.5, 0.5], [-0.5, 0.5]]); break;
    case 'rombo': P([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]]); break;
    case 'arco': x.moveTo(-0.5, 0.5); x.lineTo(-0.5, 0); x.arc(0, 0, 0.5, Math.PI, 0); x.lineTo(0.5, 0.5); x.closePath(); break;
    case 'nube':
      x.moveTo(-0.28, 0.4);
      x.bezierCurveTo(-0.56, 0.4, -0.58, 0.02, -0.3, -0.02);
      x.bezierCurveTo(-0.3, -0.36, 0.04, -0.46, 0.14, -0.22);
      x.bezierCurveTo(0.3, -0.38, 0.56, -0.22, 0.42, 0.02);
      x.bezierCurveTo(0.6, 0.08, 0.56, 0.4, 0.3, 0.4); x.closePath(); break;
    case 'globo':
      x.moveTo(-0.4, -0.5); x.lineTo(0.4, -0.5); x.quadraticCurveTo(0.5, -0.5, 0.5, -0.4); x.lineTo(0.5, 0.2); x.quadraticCurveTo(0.5, 0.3, 0.4, 0.3);
      x.lineTo(-0.08, 0.3); x.lineTo(-0.3, 0.5); x.lineTo(-0.26, 0.3); x.lineTo(-0.4, 0.3); x.quadraticCurveTo(-0.5, 0.3, -0.5, 0.2); x.lineTo(-0.5, -0.4); x.quadraticCurveTo(-0.5, -0.5, -0.4, -0.5); x.closePath(); break;
    case 'gota':
      x.moveTo(0, -0.5); x.bezierCurveTo(0.1, -0.3, 0.5, 0.02, 0.5, 0.18); x.bezierCurveTo(0.5, 0.36, 0.28, 0.5, 0, 0.5);
      x.bezierCurveTo(-0.28, 0.5, -0.5, 0.36, -0.5, 0.18); x.bezierCurveTo(-0.5, 0.02, -0.1, -0.3, 0, -0.5); x.closePath(); break;
    case 'mancha':
      x.moveTo(0.02, -0.5); x.bezierCurveTo(0.3, -0.52, 0.52, -0.3, 0.5, -0.04); x.bezierCurveTo(0.48, 0.28, 0.3, 0.5, 0.0, 0.48);
      x.bezierCurveTo(-0.3, 0.46, -0.52, 0.3, -0.5, 0.02); x.bezierCurveTo(-0.48, -0.28, -0.26, -0.48, 0.02, -0.5); x.closePath(); break;
  }
  x.restore();
}
// el recorte natural de cada forma: las que son «de una pieza» se ven mejor cuadradas
const FORMA_CUADRADA_EV = new Set(['circulo', 'corazon', 'estrella', 'hexagono', 'triangulo', 'rombo', 'nube', 'gota', 'mancha']);
const RECORTES_EV = { original:'Como es el archivo', cuadrado:'Cuadrado (1:1)', vertical:'Vertical (9:16)', horizontal:'Horizontal (16:9)' };
const proporcionRecorteEV = (rec, m) => rec === 'cuadrado' ? 1 : rec === 'vertical' ? 16 / 9 : rec === 'horizontal' ? 9 / 16 : (m && m.w ? m.h / m.w : 1);
// botones con dibujito de cada forma (para el panel Editar)
function botonesFormaEV(actual, attr){
  return `<div class="evFormasGrid" role="group" aria-label="Forma">${Object.entries(FORMAS_EV).map(([k, f]) =>
    `<button type="button" ${attr}="${k}" class="${k === actual ? 'on' : ''}" title="${f.n}" aria-label="${f.n}" aria-pressed="${k === actual}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${f.d}"/></svg></button>`).join('')}</div>`;
}
/* =====================================================================
   ENCUADRE DENTRO DE LA FORMA + ENFOCAR LA CARA
   Lo que se ve dentro de una capa (sobre todo en círculo, corazón…) se
   puede acomodar: acercar, mover a los lados o arriba/abajo, con los
   controles o arrastrando dentro de la forma.
   «🙂 Enfocar mi cara» busca tu rostro (MediaPipe Face Detection, Apache-2.0,
   se descarga solo la primera vez y corre en tu equipo) y lo centra.
   «Seguir mi cara» revisa el video completo y va moviendo el encuadre
   si te mueves, suavecito para que no tiemble.
   Datos de la capa: zoom, mx, my (desplazamiento en fracción de la imagen),
   seguir (bool) y cara = { puntos:[[t, x, y, alto]], alto } (coordenadas 0–1).
   ===================================================================== */
const URL_CARAS = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/';
const CARAS = { fd:null, cargando:null, resolver:null, cola:Promise.resolve() };

async function cargarCarasEV(){
  if (CARAS.fd) return CARAS.fd;
  if (CARAS.cargando) return CARAS.cargando;
  CARAS.cargando = (async () => {
    if (!window.FaceDetection) await scriptUna(URL_CARAS + 'face_detection.js');
    const fd = new FaceDetection({ locateFile:f => URL_CARAS + f });
    fd.setOptions({ model:'short', minDetectionConfidence:0.5 });
    fd.onResults(r => { const ok = CARAS.resolver; CARAS.resolver = null; ok && ok(r); });
    await fd.initialize();
    CARAS.fd = fd; return fd;
  })();
  try { return await CARAS.cargando; } catch (e) { CARAS.cargando = null; throw e; }
}
// la cara más grande de una imagen o cuadro de video → { x, y, alto, ancho } (0–1) o null
function detectarCaraEV(fuente){
  const turno = CARAS.cola.then(async () => {
    const fd = await cargarCarasEV();
    const r = await new Promise((ok, mal) => { CARAS.resolver = ok; fd.send({ image:fuente }).catch(mal); setTimeout(() => { if (CARAS.resolver === ok){ CARAS.resolver = null; ok({ detections:[] }); } }, 4000); });
    const d = (r.detections || []).map(x => x.boundingBox).filter(Boolean).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    return d ? { x:d.xCenter, y:d.yCenter, alto:d.height, ancho:d.width } : null;
  });
  CARAS.cola = turno.catch(() => {});
  return turno;
}

/* ---------- cuánto y dónde se dibuja lo de adentro (lo usa dibujarCapasEV) ---------- */
function puntoCaraEV(k, tFuente){
  const p = k.cara && k.cara.puntos; if (!p || !p.length) return null;
  if (p.length === 1 || tFuente <= p[0][0]) return p[0];
  for (let i = 1; i < p.length; i++){
    if (tFuente <= p[i][0]){ const a = p[i - 1], b = p[i], f = (tFuente - a[0]) / Math.max(1e-6, b[0] - a[0]); return [tFuente, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f]; }
  }
  return p[p.length - 1];
}
function encuadreCapaEV(k, m, dw, dh, local){
  const z = Math.max(dw / m.w, dh / m.h) * (k.zoom || 1), iw = m.w * z, ih = m.h * z;
  let mx = k.mx || 0, my = k.my || 0;
  if (k.seguir && k.cara){ const f = puntoCaraEV(k, (k.ini || 0) + (local || 0)); if (f){ mx = 0.5 - f[1]; my = 0.5 - f[2] + (k.cara.subir || 0); } }
  // nunca se ven orillas vacías: lo de adentro siempre cubre la forma
  const lx = Math.max(0, (iw - dw) / (2 * iw)), ly = Math.max(0, (ih - dh) / (2 * ih));
  mx = Math.max(-lx, Math.min(lx, mx)); my = Math.max(-ly, Math.min(ly, my));
  return { iw, ih, ox:mx * iw, oy:my * ih, mx, my };
}

/* ---------- enfocar: una vez (foto o video) o siguiendo la cara en todo el video ---------- */
function avisoCaraEV(t){ const a = document.querySelector('.evCaraAviso'); if (a) a.textContent = t; }
async function cuadrosDeVideoEV(m, desde, hasta, paso, alCuadro){
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = m.url;
  await new Promise((ok, mal) => { v.onloadeddata = ok; v.onerror = () => mal(new Error('no se pudo leer el video')); setTimeout(ok, 8000); });
  const tiempos = []; for (let t = desde; t <= hasta + 1e-6; t += paso) tiempos.push(Math.min(t, (v.duration || hasta) - 0.05));
  for (let i = 0; i < tiempos.length; i++){
    await new Promise(ok => { const fin = () => { v.removeEventListener('seeked', fin); ok(); }; v.addEventListener('seeked', fin); v.currentTime = Math.max(0, tiempos[i]); setTimeout(fin, 2500); });
    await alCuadro(v, tiempos[i], i, tiempos.length);
  }
  v.removeAttribute('src'); v.load();
}
async function enfocarCaraEV(k, seguir){
  const m = EV.medios[k.blob] || await cargarMedioEV(k.blob);
  avisoCaraEV('⏳ Preparando el detector de caras (la primera vez descarga unos 6 MB)…');
  try { await cargarCarasEV(); } catch (e) { avisoCaraEV('⚠ No se pudo preparar el detector: ' + e.message); return false; }
  const puntos = [];
  if (m.tipo !== 'video'){
    avisoCaraEV('🔎 Buscando tu cara…');
    const c = await detectarCaraEV(m.el); if (c) puntos.push([0, c.x, c.y, c.alto]);
  } else {
    const desde = k.ini || 0, dur = Math.max(0.1, Math.min(k.dur, (m.dur || k.dur) - desde));
    const paso = seguir ? Math.max(0.4, dur / 150) : Math.max(0.5, dur / 6);   // siguiendo: muchos puntos; una vez: unos cuantos
    await cuadrosDeVideoEV(m, desde, desde + dur, paso, async (v, t, i, n) => {
      avisoCaraEV('🔎 Buscando tu cara… ' + Math.round((i + 1) / n * 100) + '%');
      const c = await detectarCaraEV(v); if (c) puntos.push([t, c.x, c.y, c.alto]);
    });
  }
  if (!puntos.length){ avisoCaraEV('😕 No encontré una cara. Acomódalo a mano con los controles de abajo.'); return false; }
  // suavizado (promedio de 5 puntos) para que el encuadre no tiemble
  const suave = puntos.map((p, i) => { const v = puntos.slice(Math.max(0, i - 2), i + 3); return [p[0], ...[1, 2, 3].map(j => v.reduce((s, q) => s + q[j], 0) / v.length)]; });
  const mediana = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const alto = mediana(suave.map(p => p[3])), cx = mediana(suave.map(p => p[1])), cy = mediana(suave.map(p => p[2]));
  // la cara ocupa un poco menos de la mitad de la forma, con un poquito de aire arriba (se ve el cuello y hombros)
  const cv = $('evLienzo'), dw = k.ancho * cv.width, dh = dw * proporcionRecorteEV(k.recorte, m);
  const base = Math.max(dw / m.w, dh / m.h), quiero = (0.42 * dh) / (alto * m.h);
  k.zoom = Math.max(1, Math.min(4, quiero / base));
  k.cara = { puntos:seguir ? suave : [[0, cx, cy, alto]], alto, subir:-0.2 * alto };   // la cara un poquito arriba del centro
  k.mx = 0.5 - cx; k.my = 0.5 - cy - 0.2 * alto;
  k.seguir = !!seguir && m.tipo === 'video';
  const e = encuadreCapaEV(k, m, dw, dh, 0); k.mx = e.mx; k.my = e.my;
  avisoCaraEV(seguir && m.tipo === 'video' ? '🙂 Listo: el encuadre sigue tu cara en todo el video. Ajusta el acercamiento si quieres.' : '🙂 Listo: tu cara quedó al centro. Puedes ajustarlo a mano.');
  guardarProyectoEV(); cuadroEV();
  return true;
}
/* =====================================================================
   VARIAS CAPAS A LA VEZ
   Con Ctrl/⌘ + clic, Mayús + clic o tocando el nombre de la línea se eligen
   varias capas. Se arrastran juntas en la línea de tiempo y en Editar se
   les cambia lo mismo de una vez: duración, tamaño, posición, forma,
   borde, sombra, transparencia, línea… o se quitan todas.
   ===================================================================== */
const capasMarcadasEV = () => EV.sel && EV.sel.tipo === 'capa' && EV.selCapas && EV.selCapas.size > 1 ? capasEV().filter(k => EV.selCapas.has(k.id)) : [];

{ const antes = pintarInspectorEV;
  pintarInspectorEV = function(){
    const lista = capasMarcadasEV(), box = $('evInspector');
    if (lista.length < 2 || !box) return antes.apply(this, arguments);
    const n = lineasEV(), primera = lista[0], igual = f => lista.every(k => (k[f] ?? null) === (primera[f] ?? null));
    const POS = [['↖', 0.22, 0.22], ['↑', 0.5, 0.2], ['↗', 0.78, 0.22], ['←', 0.22, 0.5], ['•', 0.5, 0.5], ['→', 0.78, 0.5], ['↙', 0.22, 0.78], ['↓', 0.5, 0.8], ['↘', 0.78, 0.78]];
    box.innerHTML = `<h4>⧉ ${lista.length} capas elegidas</h4>
      <p class="hint">Arrástralas juntas en la línea de tiempo. Ctrl + clic suma o quita una; Mayús + clic elige un rango; tocar «Capa N» elige toda la línea.</p>
      <label class="fila"><span>Dura cada una</span><input type="number" step="0.1" min="0.3" id="evMultiDur" value="${igual('dur') ? primera.dur.toFixed(1) : ''}" placeholder="varias"> s</label>
      <div class="fila evBotonesCapa"><button class="pb" id="evMultiJuntar" title="Una tras otra, sin huecos, desde la primera">⏩ Juntarlas</button><button class="pb" id="evMultiAqui" title="Que la primera empiece en la línea roja">⏱ A la línea roja</button></div>
      <label class="fila"><span>Tamaño</span><input type="range" min="5" max="100" step="1" data-m="ancho" value="${Math.round(primera.ancho * 100)}"></label>
      <div class="fila"><span>Posición</span><div class="evPosCapa">${POS.map(([t, x, y]) => `<button data-pos="${x},${y}" aria-label="Mover a ${t}">${t}</button>`).join('')}</div></div>
      <label class="fila"><span>Transparencia</span><input type="range" min="0.1" max="1" step="0.05" data-m="opac" value="${primera.opac ?? 1}"></label>
      <div class="evFormaCapa"><span>Forma</span>${botonesFormaEV(igual('forma') ? (primera.forma || 'normal') : '', 'data-forma')}</div>
      <label class="filaCheck"><input type="checkbox" data-m="borde"${lista.every(k => k.borde) ? ' checked' : ''}> Borde</label>
      <label class="filaCheck"><input type="checkbox" data-m="sombra"${lista.every(k => k.sombra) ? ' checked' : ''}> Sombra</label>
      <label class="filaCheck"><input type="checkbox" data-m="fundido"${lista.every(k => k.fundido) ? ' checked' : ''}> Aparecer y desaparecer suave</label>
      <label class="fila"><span>Línea</span><select id="evMultiLinea"><option value="">Dejar donde están</option>${Array.from({ length:n }, (_, i) => `<option value="${i}">Capa ${i + 1}</option>`).join('')}</select></label>
      <div class="fila evBotonesCapa"><button class="pb" id="evMultiNada">Soltar selección</button><button class="pb" id="evMultiBorrar">🗑 Quitar las ${lista.length}</button></div>`;
    const listo = (linea) => { guardarProyectoEV(); if (linea) pintarLineaEV(); cuadroEV(); };
    box.querySelectorAll('[data-m]').forEach(inp => {
      const ap = () => { const p = inp.dataset.m; lista.forEach(k => { k[p] = inp.type === 'checkbox' ? inp.checked : p === 'ancho' ? +inp.value / 100 : +inp.value; }); cuadroEV(); };
      inp.oninput = ap; inp.onchange = () => { ap(); listo(); };
    });
    box.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.pos.split(',').map(Number); lista.forEach(k => { k.x = x; k.y = y; }); listo(); });
    box.querySelectorAll('[data-forma]').forEach(b => b.onclick = () => {
      lista.forEach(k => { k.forma = b.dataset.forma; if (FORMA_CUADRADA_EV.has(k.forma) && (!k.recorte || k.recorte === 'original')) k.recorte = 'cuadrado'; if (!FORMA_CUADRADA_EV.has(k.forma) && k.recorte === 'cuadrado' && k.forma !== 'pildora') k.recorte = 'original'; });
      listo(); pintarInspectorEV();
    });
    const dur = $('evMultiDur');
    dur.onchange = () => { const v = Math.max(0.3, +dur.value || 0); if (!v) return;
      lista.forEach(k => { const max = k.tipo === 'video' ? ((EV.medios[k.blob] || {}).dur || 9999) - (k.ini || 0) : 9999; k.dur = Math.min(v, max); });
      listo(true); };   // si se alargan, las de después se recorren solas
    dur.addEventListener('keydown', e => e.stopPropagation());
    $('evMultiJuntar').onclick = () => {
      const porLinea = new Map(); lista.slice().sort((a, b) => a.inicio - b.inicio).forEach(k => { if (!porLinea.has(k.linea)) porLinea.set(k.linea, []); porLinea.get(k.linea).push(k); });
      porLinea.forEach(arr => { let t = arr[0].inicio; arr.forEach(k => { k.inicio = t; t += k.dur; }); });
      listo(true); toast('⏩ Quedaron una tras otra');
    };
    $('evMultiAqui').onclick = () => { const d = EV.t - Math.min(...lista.map(k => k.inicio)); lista.forEach(k => k.inicio = Math.max(0, k.inicio + d)); listo(true); verEnEV(EV.t); };
    $('evMultiLinea').onchange = () => { const v = $('evMultiLinea').value; if (v === '') return;
      // a la línea elegida, en orden y sin encimarse con lo que ya hay ahí
      const ids = new Set(lista.map(k => k.id));
      lista.slice().sort((a, b) => a.inicio - b.inicio).forEach(k => { k.linea = +v; ids.delete(k.id); k.inicio = huecoLibreEV(+v, k.dur, k.inicio, ids); });
      listo(true); pintarInspectorEV(); };
    $('evMultiNada').onclick = () => { EV.selCapas = new Set([primera.id]); EV.sel = { tipo:'capa', id:primera.id }; pintarLineaEV(); pintarInspectorEV(); cuadroEV(); };
    $('evMultiBorrar').onclick = () => borrarSelEV();
  };
}
{ const antes = borrarSelEV;
  borrarSelEV = function(){
    const lista = capasMarcadasEV(); if (lista.length < 2) return antes.apply(this, arguments);
    const ids = new Set(lista.map(k => k.id));
    EV.p.capas = capasEV().filter(k => !ids.has(k.id)); EV.sel = null; EV.selCapas = new Set();
    guardarProyectoEV(); pintarTodoEV(); toast('🗑 Quité ' + ids.size + ' capas');
  };
}

// «Dividir» con varias capas elegidas corta todas las que toca la línea roja
{ const antes = dividirEV;
  dividirEV = function(){
    const lista = capasMarcadasEV(); if (lista.length < 2) return antes.apply(this, arguments);
    const t = EV.t, nuevas = [];
    lista.forEach(k => { const d = t - k.inicio; if (d < 0.2 || k.dur - d < 0.2) return;
      const b = { ...k, id:nid(), inicio:t, dur:k.dur - d, ini:(k.ini || 0) + (k.tipo === 'video' ? d : 0) }; k.dur = d; capasEV().push(b); nuevas.push(b.id); });
    if (!nuevas.length) return toast('Pon la línea roja dentro de las capas para dividirlas');
    EV.selCapas = new Set(nuevas); EV.sel = { tipo:'capa', id:nuevas[0] };
    guardarProyectoEV(); pintarTodoEV(); toast('✂ ' + nuevas.length + ' capa' + (nuevas.length === 1 ? '' : 's') + ' dividida' + (nuevas.length === 1 ? '' : 's'));
  };
}
/* =====================================================================
   MÁS TRANSICIONES, Y TRANSICIONES ENTRE CAPAS
   - 19 transiciones nuevas (empujar en 4 direcciones, barridos, diagonal,
     persianas, reloj, rombo, corazón, estrella, tinta, puertas, pixelar,
     rebote, zoom hacia adentro…). Sirven en la pista de Video y en capas.
   - Entre dos capas pegadas en la misma línea (por ejemplo, después de
     «✂ Dividir») sale el rombo ◇ en la línea de tiempo para ponerles una
     transición. Se hace dentro del espacio que ocupan las capas.
   ===================================================================== */
Object.assign(TRANS_EV, {
  deslizarAbajo:'Deslizar ↓', empujarDer:'Empujar →', empujarArriba:'Empujar ↑', empujarAbajo:'Empujar ↓',
  barridoDer:'Barrido ←', barridoArriba:'Barrido ↑', barridoAbajo:'Barrido ↓', diagonal:'Barrido diagonal',
  persianas:'Persianas', persianasV:'Persianas verticales', reloj:'Reloj', rombo:'Rombo', corazon:'Corazón',
  estrella:'Estrella', tinta:'Mancha de tinta', puertas:'Puertas', abrirVertical:'Abrir arriba y abajo',
  pixelar:'Pixelar', rebote:'Rebote', zoomAdentro:'Zoom hacia adentro'
});
const rebotarEV = p => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375; return n * (p -= 2.625 / d) * p + 0.984375; };
let lienzoPixEV = null;
{ const antes = componerTransEV;
  componerTransEV = function(x, tipo, p, A, B, W, H){
    const e = suaveEV(p);
    const dib = (c, dx = 0, dy = 0) => x.drawImage(c, dx, dy);
    const escalado = (c, k, alfa, giro = 0) => { x.save(); x.globalAlpha = alfa; x.translate(W / 2, H / 2); if (giro) x.rotate(giro); x.scale(k, k); x.drawImage(c, -W / 2, -H / 2); x.restore(); };
    const revelar = camino => { dib(A); x.save(); x.beginPath(); camino(); x.clip(); dib(B); x.restore(); };
    // en capas, «pasar por negro/blanco» no pinta todo el rectángulo: se desvanece una y aparece la otra
    if (EV.trCapaEnCurso && (tipo === 'negro' || tipo === 'blanco')){ x.save(); if (p < 0.5){ x.globalAlpha = 1 - suaveEV(p * 2); dib(A); } else { x.globalAlpha = suaveEV(p * 2 - 1); dib(B); } x.restore(); return; }
    x.save();
    switch (tipo){
      case 'deslizarAbajo': dib(A); dib(B, 0, -(1 - e) * H); break;
      case 'empujarDer': dib(A, e * W, 0); dib(B, -(1 - e) * W, 0); break;
      case 'empujarArriba': dib(A, 0, -e * H); dib(B, 0, (1 - e) * H); break;
      case 'empujarAbajo': dib(A, 0, e * H); dib(B, 0, -(1 - e) * H); break;
      case 'barridoDer': revelar(() => x.rect(W * (1 - e), 0, W * e + 1, H)); break;
      case 'barridoArriba': revelar(() => x.rect(0, H * (1 - e), W, H * e + 1)); break;
      case 'barridoAbajo': revelar(() => x.rect(0, 0, W, H * e)); break;
      case 'diagonal': { const s = e * (W + H); revelar(() => { x.moveTo(0, 0); x.lineTo(s, 0); x.lineTo(0, s); x.closePath(); }); break; }
      case 'persianas': { const n = 8, h = H / n; revelar(() => { for (let i = 0; i < n; i++) x.rect(0, i * h, W, h * e + 0.5); }); break; }
      case 'persianasV': { const n = 10, w = W / n; revelar(() => { for (let i = 0; i < n; i++) x.rect(i * w, 0, w * e + 0.5, H); }); break; }
      case 'reloj': { const R = Math.hypot(W, H); revelar(() => { x.moveTo(W / 2, H / 2); x.arc(W / 2, H / 2, R, -Math.PI / 2, -Math.PI / 2 + Math.max(0.001, e) * Math.PI * 2); x.closePath(); }); break; }
      case 'rombo': { const s = e * (W + H) * 0.55; revelar(() => { x.moveTo(W / 2, H / 2 - s); x.lineTo(W / 2 + s, H / 2); x.lineTo(W / 2, H / 2 + s); x.lineTo(W / 2 - s, H / 2); x.closePath(); }); break; }
      case 'corazon': case 'estrella': case 'tinta': {
        const s = Math.max(1, e * Math.max(W, H) * (tipo === 'estrella' ? 2.8 : 2.3));
        dib(A); x.save(); caminoFormaEV(x, tipo === 'tinta' ? 'mancha' : tipo, W / 2, H / 2, s, s); x.clip(); dib(B); x.restore(); break;
      }
      case 'puertas': dib(B); x.save(); x.beginPath(); x.rect(0, 0, W / 2, H); x.clip(); dib(A, -e * W / 2, 0); x.restore(); x.save(); x.beginPath(); x.rect(W / 2, 0, W / 2, H); x.clip(); dib(A, e * W / 2, 0); x.restore(); break;
      case 'abrirVertical': dib(B); x.save(); x.beginPath(); x.rect(0, 0, W, H / 2); x.clip(); dib(A, 0, -e * H / 2); x.restore(); x.save(); x.beginPath(); x.rect(0, H / 2, W, H / 2); x.clip(); dib(A, 0, e * H / 2); x.restore(); break;
      case 'pixelar': {
        const fuerza = Math.sin(p * Math.PI), tam = Math.max(1, 1 + fuerza * Math.min(W, H) / 14), w = Math.max(1, Math.round(W / tam)), h = Math.max(1, Math.round(H / tam));
        if (!lienzoPixEV) lienzoPixEV = document.createElement('canvas');
        lienzoPixEV.width = w; lienzoPixEV.height = h;
        const px = lienzoPixEV.getContext('2d'); px.clearRect(0, 0, w, h); px.drawImage(p < 0.5 ? A : B, 0, 0, w, h);
        x.imageSmoothingEnabled = false; x.drawImage(lienzoPixEV, 0, 0, W, H); x.imageSmoothingEnabled = true; break;
      }
      case 'rebote': dib(A); dib(B, 0, -(1 - rebotarEV(p)) * H); break;
      case 'zoomAdentro': escalado(A, 1 - 0.3 * e, 1 - e); escalado(B, 1.5 - 0.5 * e, e); break;
      default: x.restore(); return antes.apply(this, arguments);
    }
    x.restore();
  };
}

/* ---------- capas: fotos fijas para el lado que no está «en vivo» ---------- */
{ const antes = snapsNecesariosEV;
  snapsNecesariosEV = function(){
    const out = antes.apply(this, arguments);
    for (const k of capasEV()){
      if (!transCapaActivaEV(k)) continue;
      const p = pegadaAntesEV(k);
      [[p, (p.ini || 0) + p.dur], [k, k.ini || 0]].forEach(([c, tt]) => {
        const m = EV.medios[c.blob], cl = claveSnap(c.blob, tt);
        if (m && m.tipo === 'video' && !EV.snaps[cl] && !(EV.snapsFallidos && EV.snapsFallidos.has(cl)) && !out.some(o => claveSnap(o[0], o[1]) === cl)) out.push([c.blob, tt]);
      });
    }
    return out;
  };
}

/* ---------- ¿a quién se le pone la transición? (pista de Video o capas) ---------- */
function destinoTransCapaEV(){
  if (EV.sel && EV.sel.tipo === 'clip') return null;
  const cand = [];
  if (EV.trCapa) cand.push(capasEV().find(k => k.id === EV.trCapa));
  const s = capaSel(); if (s){ cand.push(s, pegadaDespuesEV(s)); }
  for (const k of cand) if (k && pegadaAntesEV(k)) return k;
  if (EV.p.clips.length < 2) return capasEV().slice().sort((a, b) => a.linea - b.linea || a.inicio - b.inicio).find(k => pegadaAntesEV(k)) || null;
  return null;
}
{ const antes = destinoTransEV;
  destinoTransEV = function(){ return destinoTransCapaEV() || antes.apply(this, arguments); };
}
{ const antes = pintarTransEV;
  pintarTransEV = function(){
    const g = $('evTransGrid'); if (!g) return;
    const k = destinoTransCapaEV();
    if (!k){
      antes.apply(this, arguments);
      if (EV.p.clips.length < 2) $('evTrInfo').textContent = 'Para una transición se necesitan dos partes pegadas: dos clips en la pista de Video, o dos capas una tras otra en la misma línea (puedes partir una con ✂ Dividir).';
      return;
    }
    const p = pegadaAntesEV(k), actual = (k.trans && k.trans.tipo) || 'ninguna';
    $('evTrInfo').innerHTML = `En la <b>Capa ${k.linea + 1}</b>: entre <b>${esc(p.nombre)}</b> y <b>${esc(k.nombre)}</b>. Toca una para verla.`;
    g.innerHTML = Object.entries(TRANS_EV).map(([t, n]) => `<button class="trTile${t === actual ? ' on' : ''}" data-tr="${t}"><span class="trCaja"><i class="trA">A</i><i class="trB">B</i></span><small>${n}</small></button>`).join('');
    $('evTrDur').value = (k.trans && k.trans.dur) || 0.6; $('evTrDurTxt').textContent = (+$('evTrDur').value).toFixed(1) + ' s';
    g.querySelectorAll('.trTile').forEach(b => b.onclick = () => {
      const t = b.dataset.tr; EV.trElegida = t; EV.trCapa = k.id;
      k.trans = t === 'ninguna' ? null : { tipo:t, dur:+$('evTrDur').value };
      guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); verTransEV(k);
    });
  };
}
{ const antes = verTransEV;
  verTransEV = function(c){
    if (!c || !capasEV().includes(c)) return antes.apply(this, arguments);
    const d = c.trans ? c.trans.dur : 0.6;
    if (EV.play) reproducirEV(false);
    verEnEV(Math.max(0, c.inicio - d / 2 - 0.6)); EV.pararEn = Math.min(totalEV(), c.inicio + d / 2 + 0.6);
    prepararSnapsEV().then(() => { const fin = EV.pararEn; reproducirEV(true); EV.pararEn = fin; });
  };
}
// «en todos los cortes» y «quitar todas» también cuentan los cortes entre capas
(function(){
  const todos = $('evTrTodos'), quitar = $('evTrQuitar'); if (!todos || !quitar) return;
  todos.onclick = () => {
    const pares = capasEV().filter(k => pegadaAntesEV(k));
    if (EV.p.clips.length < 2 && !pares.length) return toast('No hay cortes todavía: pon dos clips o dos capas pegadas');
    const t = !EV.trElegida || EV.trElegida === 'ninguna' ? 'disolver' : EV.trElegida, d = +$('evTrDur').value;
    EV.p.clips.forEach((c, i) => { if (i) c.trans = { tipo:t, dur:d }; });
    pares.forEach(k => { k.trans = { tipo:t, dur:d }; });
    guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); toast('🔀 «' + TRANS_EV[t] + '» en todos los cortes');
  };
  quitar.onclick = () => { EV.p.clips.forEach(c => { c.trans = null; }); capasEV().forEach(k => { k.trans = null; }); guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); };
})();

/* ---------- el rombo ◇ entre dos capas pegadas en la línea de tiempo ---------- */
{ const antes = pintarCapasLineaEV;
  pintarCapasLineaEV = function(){
    antes.apply(this, arguments);
    document.querySelectorAll('#evCapas .evPistaCapa').forEach(row => {
      const l = +row.dataset.linea;
      capasEV().filter(k => k.linea === l && pegadaAntesEV(k)).forEach(k => {
        const on = transCapaActivaEV(k), b = document.createElement('button');
        b.className = 'transEv' + (on ? ' on' : ''); b.style.left = (90 + k.inicio * EV.pps - 11) + 'px';
        b.textContent = on ? '◆' : '◇'; b.title = on ? 'Transición: ' + TRANS_EV[k.trans.tipo] : 'Poner una transición';
        b.setAttribute('aria-label', b.title);
        b.onpointerdown = e => e.stopPropagation();
        b.onclick = () => { EV.trCapa = k.id; EV.sel = { tipo:'capa', id:k.id }; EV.selCapas = new Set([k.id]); verEnEV(k.inicio); pintarLineaEV(); tabEV('transiciones'); };
        row.appendChild(b);
      });
    });
  };
}