/* =========================================================
   TABLAS: MOVER, CAMBIAR DE TAMAÑO Y ALINEAR COMO UNA SOLA PIEZA
   - Con la tabla seleccionada aparecen las manijas: esquinas para hacerla más grande o chica,
     lados para hacerla más ancha o más alta. Al soltar, el tamaño se guarda en las celdas
     (ver 99-tablas-estables.js), así que no se pierde al escribir.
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
    if (!o.esTabla){                                   // un cuadro o varios: se alinean ellos (y si se mueven, salen de la tabla)
      const l = o.type === 'activeSelection' ? o.getObjects() : [o];
      const r = antesAl.apply(this, arguments);
      if (o.esCeldas) seguirTextosCeldas(o);
      if (typeof soltarDeLaTabla === 'function') soltarDeLaTabla(l);
      return r;
    }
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
