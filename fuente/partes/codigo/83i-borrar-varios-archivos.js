/* =====================================================================
   MIS ARCHIVOS: SELECCIONAR VARIOS Y BORRARLOS DE UNA VEZ
   «☑ Seleccionar» pone casillas en cada archivo. Se pueden marcar
   uno por uno o todos, y borrarlos juntos. Los que se usan en tu video
   (o en otro de «Mis videos») no se borran: se avisa cuáles fueron.
   ===================================================================== */
const SEL_ARCH = { activo:false, ids:new Set() };

// archivos que no se deben borrar: los usa el video abierto u otro video guardado
async function archivosEnUsoEV(){
  const usa = new Set();
  const delProyecto = p => {
    (p.clips || []).forEach(c => { usa.add(c.blob); if (c.cam) usa.add(c.cam.blob); if (c.vozLimpia) usa.add(c.vozLimpia.blob); });
    (p.capas || []).forEach(k => usa.add(k.blob));
    if (p.musica) usa.add(p.musica.blob);
    ((p.diapos && p.diapos.items) || []).forEach(it => usa.add(it.img));
  };
  delProyecto(EV.p);
  const enOtros = new Set();
  try {
    for (const v of await leerMisVideosEV()){
      const antes = new Set(usa); try { delProyecto(JSON.parse(v.json)); } catch (e) {}
      usa.forEach(id => { if (!antes.has(id)) enOtros.add(id); });
    }
  } catch (e) {}
  usa.delete(undefined); usa.delete(null);
  return { usa, enOtros };
}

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
async function borrarVariosArchEV(){
  const ids = [...SEL_ARCH.ids]; if (!ids.length) return;
  const { usa, enOtros } = await archivosEnUsoEV();
  const libres = ids.filter(id => !usa.has(id)), ocupados = ids.filter(id => usa.has(id));
  if (!libres.length) return toast('⚠ Esos archivos se usan en ' + (ocupados.some(id => enOtros.has(id)) ? 'tus videos' : 'tu video') + ': quítalos primero de la línea de tiempo');
  const txt = '¿Borrar ' + libres.length + ' archivo' + (libres.length === 1 ? '' : 's') + '? No se puede deshacer.' + (ocupados.length ? '\n\n' + ocupados.length + ' no se borrará' + (ocupados.length === 1 ? '' : 'n') + ' porque se usa' + (ocupados.length === 1 ? '' : 'n') + ' en tu video o en «Mis videos».' : '');
  if (!confirm(txt)) return;
  cargando(true);
  let hechos = 0;
  try {
    for (const id of libres){
      try { await borrarMedioEV(id); const m = EV.medios[id]; if (m && m.url) URL.revokeObjectURL(m.url); delete EV.medios[id]; hechos++; } catch (e) {}
    }
  } finally { cargando(false); }
  SEL_ARCH.ids.clear(); SEL_ARCH.activo = false;
  await pintarBibliotecaEV();
  toast('🗑 ' + hechos + ' archivo' + (hechos === 1 ? ' borrado' : 's borrados') + (ocupados.length ? ' · ' + ocupados.length + ' se quedó porque está en uso' : ''));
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
