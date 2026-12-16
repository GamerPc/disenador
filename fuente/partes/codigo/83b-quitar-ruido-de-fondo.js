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
