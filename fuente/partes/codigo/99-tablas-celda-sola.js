/* =========================================================
   TABLAS: SELECCIONAR UN SOLO CUADRO (como en Canva)
   - 1er clic: la tabla completa (para moverla como una sola pieza), igual que antes.
   - 2º clic en un cuadro: solo ESE cuadro, para cambiarle el color, el borde o la letra.
     Con Mayús + clic se suman más cuadros (por ejemplo, una columna).
   - Otro clic en el mismo cuadro, doble clic, Enter o F2: escribir en él.
   - Supr/Retroceso con cuadros seleccionados borra su TEXTO (el cuadro se queda en la tabla).
   - Un cuadro seleccionado SE MUEVE SOLO (con su texto), como cualquier figura. Si lo sacas de su lugar,
     queda como cuadro independiente y el resto de la tabla no se mueve. Agrandarlo sin moverlo ajusta su fila/columna.
   ========================================================= */
let celdaModo = null;                 // id de la tabla en «modo cuadro»
let pendienteEditar = null;           // cuadro que se abrirá para escribir al soltar el clic
let antesDelClic = null;              // lo que estaba seleccionado justo antes del clic
let dondeClic = null;
canvas.on('mouse:down:before', e => { antesDelClic = activo(); dondeClic = e && e.e ? { x:e.e.clientX, y:e.e.clientY } : null; });
const PROPS_CELDA = ['lockRotation'];
const centroAbs = o => o.group ? fabric.util.transformPoint(o.getCenterPoint(), o.group.calcTransformMatrix()) : o.getCenterPoint();
function trabarCeldas(lista){
  lista.forEach(c => { if (!c._libreAntes){ c._libreAntes = {}; PROPS_CELDA.forEach(k => c._libreAntes[k] = c[k]); }
    if (!c._posTabla) c._posTabla = centroAbs(c);
    c.set({ lockRotation:true }); c.setControlsVisibility({ mtr:false });
    const t = porId(c.formaTexto); if (t && t._eventedAntes === undefined){ t._eventedAntes = t.evented; t.evented = false; } });   // el clic llega al cuadro, no a su texto
}
function soltarCeldas(){
  canvas.getObjects().forEach(c => { if (c._libreAntes){ c.set(c._libreAntes); delete c._libreAntes; } delete c._posTabla; if (c._eventedAntes !== undefined){ c.evented = c._eventedAntes; delete c._eventedAntes; } });
}
function ponerSeleccionCeldas(celdas){
  trabarCeldas(celdas);
  if (celdas.length === 1){ canvas.setActiveObject(celdas[0]); }
  else {
    const s = new fabric.ActiveSelection(celdas, { canvas });
    s.set({ lockRotation:true }); s.setControlsVisibility({ mtr:false });
    s.esCeldas = celdaModo; canvas.setActiveObject(s);
  }
  canvas.requestRenderAll();
}
function seleccionarCelda(c){
  canvas.discardActiveObject();
  celdaModo = c.tabla;
  ponerSeleccionCeldas([c]);
  if (!seleccionarCelda.avisado){ seleccionarCelda.avisado = true; toast('Cuadro seleccionado: cámbiale el color en el panel. Para escribir, tócalo otra vez. Mayús + clic suma más cuadros.'); }
}
const celdasSeleccionadas = () => { const a = activo(); if (!celdaModo || !a) return []; const l = a.type === 'activeSelection' ? a.getObjects() : [a]; return l.filter(x => x.tabla === celdaModo); };
{ const antes = incluirVinculados;
  incluirVinculados = function(){
    const a = activo();
    if (!a){ celdaModo = null; soltarCeldas(); return antes.apply(this, arguments); }
    if (celdaModo && !a.isEditing){
      const lista = a.type === 'activeSelection' ? a.getObjects() : [a];
      const bases = [...new Set(lista.map(nodoBase).filter(Boolean))];
      if (bases.length && bases.every(b => b.tabla === celdaModo)){
        const yaSolo = lista.length === bases.length && lista.every(x => x.tabla === celdaModo);
        if (yaSolo){                                                // ya son solo los cuadros: que no se puedan arrastrar sueltos
          trabarCeldas(lista);
          if (a.type === 'activeSelection' && !a.esCeldas){ a.set({ lockRotation:true }); a.setControlsVisibility({ mtr:false }); a.esCeldas = celdaModo; }
          return;
        }
        // tocaste el texto de un cuadro: si ese cuadro ya estaba seleccionado solo, se abre para escribir
        if (bases.length === 1 && antesDelClic === bases[0]){ ponerSeleccionCeldas(bases); pendienteEditar = bases[0]; return; }   // se abre al soltar, si no arrastraste
        ponerSeleccionCeldas(bases); return;
      }
      celdaModo = null; soltarCeldas();
    }
    return antes.apply(this, arguments);
  };
}
canvas.on('text:editing:entered', () => { soltarCeldas(); });
canvas.on('text:editing:exited', () => { celdaModo = null; });
// otro clic en el mismo cuadro (sin texto encima) también abre para escribir
canvas.on('mouse:up', e => {
  const quieto = !(dondeClic && e.e && Math.hypot(e.e.clientX - dondeClic.x, e.e.clientY - dondeClic.y) > 4);
  if (pendienteEditar){ const c = pendienteEditar; pendienteEditar = null; if (quieto && celdaModo){ setTimeout(() => editarCelda(c), 0); return; } }
  const a = activo();
  if (!celdaModo || !a || a.tabla !== celdaModo || antesDelClic !== a || e.target !== a || (e.e && e.e.shiftKey)) return;
  if (dondeClic && e.e && Math.hypot(e.e.clientX - dondeClic.x, e.e.clientY - dondeClic.y) > 4) return;      // arrastró: no es un clic
  setTimeout(() => { if (activo() === a) editarCelda(a); }, 0);
});
// Enter o F2: escribir · Supr/Retroceso: vaciar el texto de los cuadros (sin quitarlos de la tabla)
document.addEventListener('keydown', e => {
  const cs = celdasSeleccionadas(); if (!cs.length) return;
  const t = e.target; if (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) return;
  if ((e.key === 'Enter' || e.key === 'F2') && cs.length === 1){ e.preventDefault(); e.stopImmediatePropagation(); editarCelda(cs[0]); }
  else if (e.key === 'Delete' || e.key === 'Backspace'){
    e.preventDefault(); e.stopImmediatePropagation();
    cs.forEach(c => { const tx = porId(c.formaTexto); if (tx) tx.set('text', ''); });
    reorganizarTabla(celdaModo); canvas.requestRenderAll(); guardarEstado();
    toast('Se borró el texto. Para quitar filas o columnas usa «− Fila» / «− Columna».');
  }
}, true);
// los botones «Borrar» y «Copiar» con cuadros sueltos tampoco desarman la tabla
{ const antesEl = eliminar;
  eliminar = function(){
    const cs = celdasSeleccionadas();
    if (!cs.length) return antesEl.apply(this, arguments);
    cs.forEach(c => { const tx = porId(c.formaTexto); if (tx) tx.set('text', ''); });
    reorganizarTabla(celdaModo); canvas.requestRenderAll(); guardarEstado();
    toast('Se borró el texto de los cuadros. Para quitar filas o columnas usa «− Fila» / «− Columna».');
  };
}

// con varios cuadros seleccionados, sus textos los siguen al moverlos o cambiarles el tamaño
const seguirTextosCeldas = s => {
  if (!s || !s.esCeldas) return;
  s.getObjects().forEach(c => { const t = porId(c.formaTexto); if (!t) return; const p = centroAbs(c); t.setPositionByOrigin(p, 'center', 'center'); t.setCoords(); });
};
['object:moving', 'object:scaling'].forEach(ev => canvas.on(ev, e => seguirTextosCeldas(e.target)));
// al arrastrar un cuadro, sale de la tabla EN ESE MOMENTO (así la tabla no lo «persigue» ni se mueve toda);
// si lo sueltas otra vez en su lugar, regresa a la tabla
const PROPS_TABLA = ['tabla', 'fila', 'col', 'sepTabla', 'name'];
function separarCelda(c){
  if (!c.tabla || c._deTabla) return false;
  c._deTabla = {}; PROPS_TABLA.forEach(k => { c._deTabla[k] = c[k]; });
  delete c.tabla; delete c.fila; delete c.col; delete c.sepTabla; c.name = 'Cuadro';
  return true;
}
canvas.on('object:moving', e => {
  const o = e.target; if (!o || !celdaModo) return;
  const lista = o.type === 'activeSelection' ? o.getObjects() : [o];
  lista.forEach(c => { if (c._posTabla && (c.tabla === celdaModo || c._deTabla)){ const p = centroAbs(c); if (Math.hypot(p.x - c._posTabla.x, p.y - c._posTabla.y) >= 8) separarCelda(c); } });
});
function soltarDeLaTabla(lista){
  let sueltos = 0;
  lista.forEach(c => {
    if (!c._posTabla) return;
    const p = centroAbs(c), cerca = Math.hypot(p.x - c._posTabla.x, p.y - c._posTabla.y) < 8;
    if (c._deTabla && cerca){ PROPS_TABLA.forEach(k => { c[k] = c._deTabla[k]; }); delete c._deTabla; return; }     // lo regresaste a su lugar
    if (!c._deTabla && c.tabla && !cerca) separarCelda(c);
    if (c._deTabla){ delete c._deTabla; sueltos++;
      canvas.bringToFront(c); const t = porId(c.formaTexto); if (t) canvas.bringToFront(t); }   // el cuadro suelto queda al frente, no escondido detrás de la tabla
  });
  if (sueltos){
    canvas.requestRenderAll(); renderCapas();
    if (!soltarDeLaTabla.avisado){ soltarDeLaTabla.avisado = true; toast(sueltos > 1 ? 'Sacaste esos cuadros de la tabla: ahora se mueven libres. ¿Te equivocaste? Toca «Deshacer».' : 'Sacaste el cuadro de la tabla: ahora se mueve libre. ¿Te equivocaste? Toca «Deshacer».'); }
  }
  return sueltos;
}
canvas.on('object:modified', e => {
  const o = e.target; if (!o) return;
  const lista = o.type === 'activeSelection' ? o.getObjects() : [o];
  if (!lista.some(c => c._posTabla)) return;
  if (o.type === 'activeSelection') seguirTextosCeldas(o);
  const accion = e.transform && e.transform.action;
  if (accion && accion !== 'drag'){ lista.forEach(c => { if (c._posTabla && !c._deTabla) c._posTabla = centroAbs(c); }); return; }   // agrandar no lo saca de la tabla
  soltarDeLaTabla(lista);
});
