/* =========================================================
   HISTORIAL (deshacer / rehacer) + borrador automático
   ========================================================= */
let notaPagina = '';   // notas del presentador de la página actual
function jsonPagina(){ const j = canvas.toJSON(EXTRA); if (notaPagina) j.notas = notaPagina; return j; }
function serializar(){
  paginas[actual] = jsonPagina();
  return JSON.stringify({ v:2, w:W, h:H, p:paginas, i:actual, pres:presConfig, ...(medidaReal ? { med:medidaReal } : {}) });
}

// qué pasó en cada paso del historial (para el panel «Historial de cambios»)
let historialInfo = [], accionHist = '';
function tomarAccion(){
  let a = accionHist;
  if (!a){ const o = typeof activo === 'function' && activo(); a = o && typeof nombreCorto === 'function' ? 'Cambiar ' + nombreCorto(o) : 'Cambio'; }
  accionHist = ''; return a;
}
function guardarEstado(){
  if (restaurando || generandoVista || (typeof recorte !== 'undefined' && recorte)) return;   // durante un recorte no se guarda el recuadro temporal
  try { autoGuardado(); } catch(e){}
  const j = serializar();
  if (historial[hi] === j) return;
  if (historialInfo.length !== historial.length) historialInfo = historial.map((_, i) => historialInfo[i] || { t:Date.now(), txt:'Cambio' });
  historial = historial.slice(0, hi+1); historialInfo = historialInfo.slice(0, hi+1);
  historial.push(j); historialInfo.push({ t:Date.now(), txt:tomarAccion() });
  // hasta 200 pasos, pero sin pasar de unos 40 millones de letras guardadas (los diseños con muchas fotos pesan más)
  let tam = 0; for (const x of historial) tam += x.length;
  while (historial.length > 20 && (historial.length > 200 || tam > 4e7)){ tam -= historial[0].length; historial.shift(); historialInfo.shift(); }
  hi = historial.length - 1;
  botonesHist();
  renderPaginas();
  clearTimeout(guardarEstado._b);
  guardarEstado._b = setTimeout(() => {
    try { localStorage.setItem('disenador_nombre', $('nombreDiseno').value); } catch(e){}
    guardarBorrador(j);
  }, 800);
}
/* el borrador va al almacén chico (localStorage, unos 5 MB); si no cabe (diseños con fotos) va al grande (IndexedDB)
   y en el chico queda solo la marca «@idb». Así al recargar nunca se pierde lo que hiciste. */
const MARCA_BORRADOR_IDB = '@idb';
function bdBorrador(){
  return bdBorrador._p || (bdBorrador._p = new Promise((ok, mal) => {
    const r = indexedDB.open('disenador_borrador', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('b');
    r.onsuccess = () => ok(r.result); r.onerror = () => { bdBorrador._p = null; mal(r.error); };
  }));
}
async function borradorIDB(modo, valor){
  const d = await bdBorrador();
  return new Promise((ok, mal) => { const tx = d.transaction('b', modo), st = tx.objectStore('b'), r = modo === 'readonly' ? st.get('borrador') : st.put(valor, 'borrador'); tx.oncomplete = () => ok(r.result); tx.onerror = () => mal(tx.error); });
}
function guardarBorrador(j){
  try { localStorage.setItem('disenador_borrador', j); return; } catch(e){}
  borradorIDB('readwrite', j).then(() => { try { localStorage.setItem('disenador_borrador', MARCA_BORRADOR_IDB); } catch(e){} })
    .catch(() => { if (!guardarBorrador._avisado){ guardarBorrador._avisado = true; toast('⚠ El navegador ya no tiene espacio para tu borrador. Guarda tu diseño (Archivo → Guardar) para no perderlo.'); } });
}
async function leerBorrador(){
  let b = null; try { b = localStorage.getItem('disenador_borrador'); } catch(e){}
  if (b === MARCA_BORRADOR_IDB){ try { b = await borradorIDB('readonly'); } catch(e){ b = null; } }
  return b || null;
}
function botonesHist(){ $('bDeshacer').disabled = hi <= 0; $('bRehacer').disabled = hi >= historial.length-1; }

function cargarJSON(txt, conHistorial, alTerminar){
  const d = JSON.parse(txt);
  restaurando = true;
  W = d.w; H = d.h; $('tamTxt').textContent = W + ' × ' + H;
  if (d.pres) presConfig = { ...presConfig, ...d.pres };
  medidaReal = d.med || null;
  if (d.p){ paginas = d.p; actual = Math.min(d.i || 0, paginas.length - 1); }
  else { paginas = [d.c]; actual = 0; }
  miniaturas = [];
  canvas.discardActiveObject();
  notaPagina = (paginas[actual] && paginas[actual].notas) || ''; if (typeof mostrarNotas === 'function') mostrarNotas();
  canvas.loadFromJSON(paginas[actual] || PAGINA_VACIA(), () => {
    canvas.renderAll(); normalizarVinculos();
    restaurando = false;
    establecerZoom(zoom); ajustarZoom();
    renderCapas(); actualizarPanel();
    if (conHistorial) guardarEstado();
    botonesHist(); renderPaginas();
    if (alTerminar) alTerminar();
  });
}
function deshacer(){ if (hi > 0){ hi--; cargarJSON(historial[hi], false); } }
function rehacer(){ if (hi < historial.length-1){ hi++; cargarJSON(historial[hi], false); } }

