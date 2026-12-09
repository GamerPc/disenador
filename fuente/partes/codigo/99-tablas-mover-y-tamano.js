/* =========================================================
   TABLAS: MOVER, CAMBIAR DE TAMAÑO Y ALINEAR COMO UNA SOLA PIEZA
   - Con la tabla seleccionada aparecen las manijas: esquinas para hacerla más grande o chica,
     lados para hacerla más ancha o más alta. Al soltar, el tamaño se guarda en las celdas
     (ver 99-tablas-estables.js), así que no se pierde al escribir.
   - Si arrastras desde un cuadro seleccionado, se mueve TODA la tabla (no se desarma).
   - «Alinear» con la tabla seleccionada la acomoda en la hoja como bloque
     (antes alineaba las celdas entre sí y las encimaba todas).
   ========================================================= */
{ const antes = seleccionarTabla;
  seleccionarTabla = function(id){
    antes.apply(this, arguments);
    const s = activo(); if (!s || s.esTabla !== id) return;
    s.set({ lockScalingX:false, lockScalingY:false, lockRotation:true, hasControls:true, lockScalingFlip:true });
    s.setControlsVisibility({ mtr:false });
    s.setCoords(); canvas.requestRenderAll();
  };
}
// mientras se arrastra una manija, que no se voltee ni se haga diminuta
canvas.on('object:scaling', e => {
  const s = e.target; if (!s || !s.esTabla) return;
  const min = 0.25; if (s.scaleX < min) s.scaleX = min; if (s.scaleY < min) s.scaleY = min;
});
// al soltar la manija, la tabla se vuelve a armar con su nuevo tamaño y sigue seleccionada
canvas.on('object:modified', e => {
  const s = e.target; if (!s || !s.esTabla || (Math.abs(s.scaleX - 1) < 0.001 && Math.abs(s.scaleY - 1) < 0.001)) return;
  const id = s.esTabla;
  setTimeout(() => { canvas.discardActiveObject(); reorganizarTabla(id); ordenarVinculos(); seleccionarTabla(id); renderCapas(); guardarEstado(); }, 0);
});
// alinear o distribuir con la tabla (o algunos de sus cuadros) seleccionada: la tabla entera respecto a la hoja
{ const antesAl = alinear;
  alinear = function(d){
    const o = activo(); if (!o) return;
    const id = o.esTabla || o.esCeldas || (o.tabla && typeof celdaModo !== 'undefined' && celdaModo === o.tabla ? o.tabla : null);
    if (!id) return antesAl.apply(this, arguments);
    if (!o.esTabla){ if (typeof celdaModo !== 'undefined') celdaModo = null; canvas.discardActiveObject(); seleccionarTabla(id); }
    const s = activo(), r = cajaAbs(s);
    let dx = 0, dy = 0;
    if (d === 'izq') dx = -r.left;
    if (d === 'der') dx = W - (r.left + r.width);
    if (d === 'centroH') dx = W / 2 - (r.left + r.width / 2);
    if (d === 'arriba') dy = -r.top;
    if (d === 'abajo') dy = H - (r.top + r.height);
    if (d === 'centroV') dy = H / 2 - (r.top + r.height / 2);
    s.set({ left:s.left + dx, top:s.top + dy }); s.setCoords();
    canvas.requestRenderAll(); guardarEstado();
  };
  const antesDi = distribuir;
  distribuir = function(){
    const o = activo();
    if (o && (o.esTabla || o.esCeldas)){ toast('Las celdas de una tabla ya están repartidas. Para mover la tabla, arrástrala o usa «Alinear».'); return; }
    return antesDi.apply(this, arguments);
  };
}
// arrastrar desde un cuadro seleccionado mueve toda la tabla
(function(){
  let arr = null;
  canvas.on('mouse:down', e => {
    arr = null;
    if (typeof celdaModo === 'undefined' || !celdaModo || !e.target || !e.e || e.e.shiftKey) return;
    const base = nodoBase(e.target);
    if (!base || base.tabla !== celdaModo) return;
    arr = { id:celdaModo, p:canvas.getPointer(e.e), movida:false };
  });
  canvas.on('mouse:move', e => {
    if (!arr || !e.e) return;
    const q = canvas.getPointer(e.e);
    if (!arr.movida){
      if (Math.hypot(q.x - arr.p.x, q.y - arr.p.y) < 6 / (canvas.getZoom() || 1)) return;
      celdaModo = null; canvas.discardActiveObject(); seleccionarTabla(arr.id);
      const s = activo(); if (!s) { arr = null; return; }
      arr.movida = true; arr.s = s; arr.l = s.left; arr.t = s.top;
      canvas.defaultCursor = canvas.hoverCursor = 'move';
    }
    arr.s.set({ left:arr.l + q.x - arr.p.x, top:arr.t + q.y - arr.p.y }); arr.s.setCoords(); canvas.requestRenderAll();
  });
  canvas.on('mouse:up', () => {
    if (arr && arr.movida){ canvas.defaultCursor = 'default'; canvas.hoverCursor = 'move'; canvas.fire('object:modified', { target:arr.s }); guardarEstado(); }
    arr = null;
  });
})();
// celular: «Más grande», «Más chico» y «Centrar» también para la tabla completa
if (typeof botonesDedo === 'function'){
  const antesBD = botonesDedo;
  botonesDedo = function(o){
    const L = antesBD.apply(this, arguments);
    if (o && o.esTabla){
      const i = L.findIndex(b => b.k === 'posicion');
      const tam = k => { const s = activo(); if (!s || !s.esTabla) return; const c = s.getCenterPoint(); s.scaleX *= k; s.scaleY *= k; s.setPositionByOrigin(c, 'center', 'center'); s.setCoords(); canvas.fire('object:modified', { target:s }); };
      L.splice(i < 0 ? L.length : i, 0,
        botonDedo('tablaMas', 'mas', 'Más grande', () => tam(1.1)),
        botonDedo('tablaMenos', 'menos', 'Más chica', () => tam(1 / 1.1)),
        botonDedo('tablaCentro', 'centrarPag', 'Centrar', () => { alinear('centroH'); alinear('centroV'); }));
    }
    return L;
  };
}
