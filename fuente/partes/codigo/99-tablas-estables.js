/* =========================================================
   TABLAS ESTABLES
   1) Si estiras o achicas una tabla (o varias celdas juntas), ese tamaño se respeta:
      antes, al escribir, la tabla se volvía a armar con su tamaño original y se encogía.
      Ahora el estirado se guarda en las celdas (ancho, alto y letra) antes de reacomodar.
   2) «Copiar» una columna completa (o una fila completa) la agrega DENTRO de la misma tabla,
      justo al lado, con su texto. Antes quedaba como una tablita suelta que no se alineaba.
   ========================================================= */
function fijarEscalaCelda(c){
  const sx = c.scaleX || 1, sy = c.scaleY || 1;
  if (Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001){
    c.anchoBase = (c.anchoBase || c.width) * sx; c.altoBase = (c.altoBase || c.height) * sy;
    c.set({ width:c.width * sx, height:c.height * sy, scaleX:1, scaleY:1 });
    if (c.strokeUniform === false && c.strokeWidth) c.set('strokeWidth', c.strokeWidth * Math.min(sx, sy));
  }
  const t = porId(c.formaTexto);
  if (t && (Math.abs((t.scaleX || 1) - 1) > 0.001 || Math.abs((t.scaleY || 1) - 1) > 0.001)){
    // la letra crece o se achica como lo estiraste (sin deformarse)
    t.set({ fontSize:Math.max(6, Math.round(t.fontSize * Math.min(t.scaleX || 1, t.scaleY || 1) * 10) / 10), scaleX:1, scaleY:1 });
    t.initDimensions && t.initDimensions();
  }
}
{ const antes = reorganizarTabla;
  reorganizarTabla = function(id){
    const cs = celdasDe(id);
    if (cs.length && !cs.some(c => c.group)) cs.forEach(fijarEscalaCelda);
    return antes.apply(this, arguments);
  };
}
// al soltar después de estirar varias celdas juntas, la tabla queda acomodada con el tamaño nuevo
canvas.on('selection:cleared', ev => {
  const ids = new Set(((ev && ev.deselected) || []).map(o => (nodoBase(o) || {}).tabla).filter(Boolean));
  if (!ids.size) return;
  let cambio = false;
  ids.forEach(id => { if (celdasDe(id).some(c => Math.abs((c.scaleX || 1) - 1) > 0.001 || Math.abs((c.scaleY || 1) - 1) > 0.001)){ reorganizarTabla(id); cambio = true; } });
  if (cambio){ ordenarVinculos(); canvas.requestRenderAll(); }
});
// ¿lo seleccionado son columnas o filas completas de una sola tabla?
function columnasOFilasCompletas(o){
  const objs = o.type === 'activeSelection' ? o.getObjects() : [o];
  const celdas = [...new Set(objs.map(x => nodoBase(x)).filter(c => c && c.tabla))];
  if (!celdas.length || objs.some(x => { const b = nodoBase(x); return !b || !b.tabla; })) return null;
  const id = celdas[0].tabla; if (celdas.some(c => c.tabla !== id)) return null;
  const todas = celdasDe(id), filasT = new Set(todas.map(c => c.fila)).size, colsT = new Set(todas.map(c => c.col)).size;
  const cols = [...new Set(celdas.map(c => c.col))].sort((a, b) => a - b), filas = [...new Set(celdas.map(c => c.fila))].sort((a, b) => a - b);
  const completa = (clave, valores) => valores.every(v => todas.filter(c => c[clave] === v).every(c => celdas.includes(c)));
  if (filas.length === filasT && filasT > 1 && cols.length < colsT && completa('col', cols)) return { id, tipo:'col', lista:cols };
  if (cols.length === colsT && colsT > 1 && filas.length < filasT && completa('fila', filas)) return { id, tipo:'fila', lista:filas };
  return null;
}
function copiarCeldaConTexto(base, cambios){
  const bt = porId(base.formaTexto);
  base.clone(n => {
    n.set({ ...cambios, id:nuevoId(), formaTexto:null });
    canvas.add(n);
    canvas.add(crearTextoVinculado(n, bt ? bt.text : '', bt ? { fontSize:bt.fontSize, fontFamily:bt.fontFamily, fontWeight:bt.fontWeight, fontStyle:bt.fontStyle, fill:bt.fill, textAlign:bt.textAlign } : {}));
  }, EXTRA);
}
// si al agregar columnas o filas la tabla ya no cabe en la hoja, se achica pareja para caber
function encajarTablaEnPagina(id){
  const cs = celdasDe(id); if (!cs.length || cs.some(c => c.group)) return;
  const caja = () => { const r = cs.map(c => c.getBoundingRect(true, true)); const L = Math.min(...r.map(x => x.left)), T = Math.min(...r.map(x => x.top));
    return { L, T, R:Math.max(...r.map(x => x.left + x.width)), B:Math.max(...r.map(x => x.top + x.height)) }; };
  const m = Math.round(Math.min(W, H) * 0.03);
  let k = caja();
  const fx = (W - 2 * m) / (k.R - k.L), fy = (H - 2 * m) / (k.B - k.T);
  if (fx < 1 || fy < 1){
    const f = Math.min(1, fx), g = Math.min(1, fy);
    cs.forEach(c => { c.anchoBase = (c.anchoBase || c.width) * f; c.altoBase = (c.altoBase || c.height) * g; c.set({ width:c.width * f, height:c.height * g });
      const t = porId(c.formaTexto); if (t && f < 1) t.set('fontSize', Math.max(8, Math.round(t.fontSize * Math.max(f, 0.8)))); });
    reorganizarTabla(id); k = caja();
  }
  const dx = k.L < m ? m - k.L : (k.R > W - m ? (W - m) - k.R : 0), dy = k.T < m ? m - k.T : (k.B > H - m ? (H - m) - k.B : 0);
  if (dx || dy){ cs.forEach(c => { c.set({ left:c.left + dx, top:c.top + dy }); c.setCoords(); const t = porId(c.formaTexto); if (t) centrarTexto(t, c); }); }
}
{ const aCol = tablaCol, aFila = tablaFila;
  tablaCol = function(){ const id = tablaActual(); aCol.apply(this, arguments); if (id){ canvas.discardActiveObject(); encajarTablaEnPagina(id); ordenarVinculos(); seleccionarTabla(id); canvas.requestRenderAll(); guardarEstado(); } };
  tablaFila = function(){ const id = tablaActual(); aFila.apply(this, arguments); if (id){ canvas.discardActiveObject(); encajarTablaEnPagina(id); ordenarVinculos(); seleccionarTabla(id); canvas.requestRenderAll(); guardarEstado(); } };
}
{ const antes = duplicar;
  duplicar = function(){
    const o = activo(), sel = o && columnasOFilasCompletas(o);
    if (!sel) return antes.apply(this, arguments);
    const { id, tipo, lista } = sel, n = lista.length, ultimo = lista[n - 1];
    canvas.discardActiveObject();
    restaurando = true;
    const cs = celdasDe(id);
    cs.forEach(fijarEscalaCelda);
    const originales = cs.filter(c => lista.includes(c[tipo]));
    cs.filter(c => c[tipo] > ultimo).forEach(c => { c[tipo] += n; });                         // abre espacio justo al lado
    originales.forEach(b => copiarCeldaConTexto(b, { [tipo]:ultimo + 1 + lista.indexOf(b[tipo]) }));
    reorganizarTabla(id); encajarTablaEnPagina(id); ordenarVinculos();
    restaurando = false;
    seleccionarTabla(id); renderCapas(); guardarEstado();
    toast(tipo === 'col' ? (n > 1 ? `✓ ${n} columnas copiadas dentro de la tabla` : '✓ Columna copiada dentro de la tabla') : (n > 1 ? `✓ ${n} filas copiadas dentro de la tabla` : '✓ Fila copiada dentro de la tabla'));
  };
}
