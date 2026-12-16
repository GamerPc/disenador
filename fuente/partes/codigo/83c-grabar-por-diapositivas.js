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
