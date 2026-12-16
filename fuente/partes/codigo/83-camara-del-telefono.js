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
