/* =========================================================
   LÍNEAS FÁCILES (mapas mentales, diagramas y cualquier plantilla)
   - Los círculos «+» salen en cualquier figura: también en modo sencillo y en nubes, stickers e imágenes.
     Clic en «+»: nueva idea conectada · Arrastrar el «+» hasta otra figura: las une con una línea.
   - Con dos cosas seleccionadas (Mayús + clic) aparece «Unir»: las une con una línea en un toque.
   - Al soltar una línea, «atrapa» la figura aunque la sueltes un poco afuera.
   - La primera vez que seleccionas una figura, una ayuda corta explica cómo poner líneas.
   ========================================================= */
Object.assign(ICONOS_UI, { unir:'M5 7a2 2 0 1 0 0-.01M19 17a2 2 0 1 0 0-.01M7 7h4a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3' });
// soltar una línea cerca de una figura también cuenta
{ const antes = objetivoEn;
  objetivoEn = function(q, excluir, margen){ return antes.call(this, q, excluir, margen ? margen : 18 / (zoom || 1)); };
}
const dosParaUnir = () => { const l = candidatosConexion().filter(o => nodoConectable(o)); return l.length === 2 ? l : null; };
// botón «Unir» en la barra que sale junto a lo seleccionado
(function(){
  const d = $('barraSel'); if (!d) return;
  const b = document.createElement('button'); b.dataset.acc = 'unir'; b.title = 'Unir con una línea'; b.setAttribute('aria-label', 'Unir con una línea');
  b.innerHTML = svgIcono('unir') + '<span class="etqS">Unir</span>';
  b.addEventListener('click', e => { e.stopPropagation(); conectar(); });
  d.insertBefore(b, d.firstChild);
  const antes = ponerBarraSel;
  ponerBarraSel = function(){ antes.apply(this, arguments); b.hidden = !dosParaUnir(); };
})();
// celular: «Unir con línea» cuando hay dos cosas seleccionadas
if (typeof botonesDedo === 'function'){
  const antesBD = botonesDedo;
  botonesDedo = function(o){
    const L = antesBD.apply(this, arguments);
    if (o && o.type === 'activeSelection' && dosParaUnir()) L.unshift(botonDedo('unir', 'unir', 'Unir con línea', () => conectar(), { cls:'principal' }));
    return L;
  };
}
// ayuda corta la primera vez (una sola vez por navegador)
canvas.on('selection:created', () => {
  const o = activo(); if (!o || o.type === 'activeSelection' || o.isEditing) return;
  const n = nodoBase(o); if (!nodoConectable(n) || n.bloqueado) return;
  try { if (localStorage.getItem('disenador_ayuda_mas')) return; localStorage.setItem('disenador_ayuda_mas', '1'); } catch (e) { return; }
  setTimeout(() => toast('Para poner una línea, toca «Línea» en la barra de arriba y luego la otra figura (o un espacio vacío para una idea nueva). Con dos cosas seleccionadas, usa «Unir».'), 400);
});
// Las ideas nuevas salen del tamaño y estilo de sus hermanas (no del tamaño de la idea central)
// y en un lugar libre, sin encimarse con otras figuras.
function modeloDeHijo(p){
  const hijos = canvas.getObjects().filter(o => o.type === 'conector' && o.conA === p.id).map(c => porId(c.conB)).filter(n => n && nodoConectable(n));
  return hijos[0] || p;
}
const cruzaCaja = (a, b, m) => a.left < b.left + b.width + m && b.left < a.left + a.width + m && a.top < b.top + b.height + m && b.top < a.top + a.height + m;
{ const antesCrear = crearNodoConectado;
  crearNodoConectado = function(p, x, y, opc = {}){
    p.id = p.id || nuevoId();
    const m = modeloDeHijo(p);
    if (m === p) return antesCrear.apply(this, arguments);
    if (activo() && activo().isEditing) activo().exitEditing();
    canvas.discardActiveObject();
    const previo = canvas.getObjects().find(o => o.type === 'conector' && o.conA === p.id && o.conB === m.id);
    restaurando = true;
    clonarNodo(m, x, y, (n, t) => {
      unir(p, n, { ...heredarConector(previo), ...opc });
      ordenarVinculos(); restaurando = false;
      if (t){ canvas.setActiveObject(t); t.enterEditing(); t.selectAll(); } else canvas.setActiveObject(n);
      canvas.requestRenderAll(); renderCapas(); guardarEstado(); revisarAuto();
    });
  };
}
agregarHijo = function(dir, desde){
  const p = desde || nodoBase(activo());
  if (!nodoConectable(p)){ toast('Selecciona una figura para agregarle ideas conectadas'); return; }
  p.id = p.id || nuevoId();
  const m = modeloDeHijo(p), pr = cajaAbs(p), mr = cajaAbs(m), c = p.getCenterPoint(), sep = 110 * s(), hueco = 30 * s();
  const base = { der:{ x:c.x + pr.width / 2 + sep + mr.width / 2, y:c.y }, izq:{ x:c.x - pr.width / 2 - sep - mr.width / 2, y:c.y },
                 aba:{ x:c.x, y:c.y + pr.height / 2 + sep + mr.height / 2 }, arr:{ x:c.x, y:c.y - pr.height / 2 - sep - mr.height / 2 } }[dir];
  const paso = dir === 'der' || dir === 'izq' ? { x:0, y:mr.height + hueco } : { x:mr.width + hueco, y:0 };
  const otros = canvas.getObjects().filter(o => o !== p && o.visible && !o.esFondo && !esLinea(o) && !o.textoDe && o.type !== 'activeSelection').map(cajaAbs);
  let mejor = base;
  for (let i = 0; i < 14; i++){
    const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), q = { x:base.x + paso.x * k, y:base.y + paso.y * k };
    const r = { left:q.x - mr.width / 2, top:q.y - mr.height / 2, width:mr.width, height:mr.height };
    if (!otros.some(o => cruzaCaja(r, o, 10))){ mejor = q; break; }
  }
  crearNodoConectado(p, mejor.x, mejor.y, { dir });
};
// la ayuda del modo sencillo menciona «Unir» cuando hay dos cosas seleccionadas
if (typeof textoAyudaS === 'function'){
  const antesAy = textoAyudaS;
  textoAyudaS = function(){ const o = activo(); if (o && o.type === 'activeSelection' && dosParaUnir()) return '🔗 Elegiste 2 cosas: toca «Unir» para ponerles una línea, o muévelas juntas.'; return antesAy.apply(this, arguments); };
}
