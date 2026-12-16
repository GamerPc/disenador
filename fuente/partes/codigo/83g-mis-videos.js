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
