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
