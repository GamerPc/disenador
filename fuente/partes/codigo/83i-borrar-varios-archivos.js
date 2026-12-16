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
