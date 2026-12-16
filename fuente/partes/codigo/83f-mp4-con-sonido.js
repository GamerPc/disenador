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
