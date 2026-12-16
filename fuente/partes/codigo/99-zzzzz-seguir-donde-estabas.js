/* =========================================================
   SEGUIR DONDE ESTABAS
   - Al recargar la página (F5) vuelves a lo que estabas haciendo: el editor con
     tu diseño o el estudio de video con tu video (y en el mismo segundo del video),
     en lugar de la página de inicio. Al abrir la app de nuevo sí sale el inicio.
   - El botón «Video» pregunta si sigues con el video que tenías, empiezas uno
     nuevo (el anterior se guarda en «Mis videos») o haces uno con tu diseño.
   ========================================================= */
(function(){
  const CLAVE = 'disenador_donde', CLAVE_T = 'disenador_ev_t';
  const leer = k => { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const poner = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };
  const alCargar = leer(CLAVE), t0 = performance.now(), sinEnlace = location.search.length <= 1;
  let saltado = false;
  const inicioVisible = () => { const d = $('inicioApp'); return !!(d && !d.hidden); };

  // la página de inicio solo sale sola si no estabas trabajando en algo (o si abriste la app de nuevo)
  { const antes = abrirInicio;
    abrirInicio = function(){
      if (!saltado && sinEnlace && (alCargar === 'editor' || alCargar === 'video') && performance.now() - t0 < 6000){ saltado = true; return; }
      const r = antes.apply(this, arguments);
      if (inicioVisible()) poner(CLAVE, 'inicio');
      return r;
    };
  }
  { const antes = cerrarInicio;
    cerrarInicio = function(){
      const r = antes.apply(this, arguments);
      if (!inicioVisible() && leer(CLAVE) !== 'video') poner(CLAVE, 'editor');
      return r;
    };
  }

  // el estudio de video avisa solo cuando se abre o se cierra (venga de donde venga)
  let vigilando = false;
  function vigilarEstudio(){
    const d = $('estudioVideo'); if (!d || vigilando) return; vigilando = true;
    new MutationObserver(() => {
      if (d.classList.contains('abierto')) poner(CLAVE, 'video');
      else poner(CLAVE, inicioVisible() ? 'inicio' : 'editor');
    }).observe(d, { attributes:true, attributeFilter:['class'] });
    if (d.classList.contains('abierto')) poner(CLAVE, 'video');
  }
  addEventListener('pagehide', () => {
    try { if (typeof EV !== 'undefined' && $('estudioVideo') && $('estudioVideo').classList.contains('abierto')) poner(CLAVE_T, String(EV.t || 0)); } catch (e) {}
  });

  // el botón «Video»: pregunta antes de abrir
  { const antes = irAlEstudioEV;
    irAlEstudioEV = async function(plantillas, directo){
      if (plantillas || directo || typeof elegirVideoEV === 'undefined' && !(await cargar())){ const r = await antes.call(this, plantillas); vigilarEstudio(); return r; }
      vigilarEstudio();
      if ($('estudioVideo').classList.contains('abierto')) return;
      if (!(await hayQueElegirVideoEV())){ await antes.call(this); vigilarEstudio(); return; }
      await aplicarEleccionVideoEV(await elegirVideoEV());
    };
    async function cargar(){
      try {
        if (typeof abrirEstudioVideo !== 'function') toast('🎬 Abriendo el estudio de video…');
        await cargarEstudioVideo(); return typeof elegirVideoEV === 'function';
      } catch (e) { return false; }
    }
  }

  // al recargar estando en el estudio, se vuelve a abrir tu video en el mismo punto
  if (sinEnlace && alCargar === 'video'){
    setTimeout(async () => {
      if (document.querySelector('.modal.abierto')) return;
      try {
        await irAlEstudioEV(false, true);
        const t = +leer(CLAVE_T);
        if (t > 0 && typeof EV !== 'undefined') setTimeout(() => { EV.t = Math.min(t, totalEV()); verEnEV(EV.t); pintarCabezalEV(); }, 400);
      } catch (e) {}
    }, 1200);
  }
})();
