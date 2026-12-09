/* =========================================================
   GIRAR MÁS FÁCIL
   La manija de girar era un puntito de 11 px igual a los de las esquinas: difícil de ver y de atinar
   (sobre todo con cursores de Windows grandes o de personajes, cuya punta no siempre es donde hace clic).
   - Ahora es un botón redondo con flecha de girar, más separado y con área de agarre de 30 px (46 con el dedo).
   - Si queda tapada por una barra (por ejemplo, si lo seleccionado está pegado arriba), se pasa abajo.
   - El cursor de girar es propio del Diseñador: se ve igual con cualquier tema de cursores.
   - Botón «Girar» (15° por toque; con Mayús, al revés) en la barra de lo seleccionado y en el celular.
   ========================================================= */
const CURSOR_GIRAR = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 9.5A8 8 0 1 0 22 16" stroke="#fff" stroke-width="5"/><path d="M21 9.5A8 8 0 1 0 22 16" stroke="#0b1220" stroke-width="2.4"/><path d="M22 4v6h-6" stroke="#fff" stroke-width="5"/><path d="M22 4v6h-6" stroke="#0b1220" stroke-width="2.4"/></g></svg>') + '") 14 14, crosshair';
{ const ctl = fabric.Object.prototype.controls.mtr, puntoBase = fabric.Control.prototype.positionHandler;
  const DIST = 26;
  // ¿hay algo encima de ese punto de la pantalla (una barra, un panel)?
  const tapado = (p, o) => {
    const cv = o && o.canvas;
    if (!cv || !cv.upperCanvasEl || cv.getActiveObject() !== o) return false;      // solo para lo seleccionado en el lienzo de verdad
    const R = cv.upperCanvasEl.getBoundingClientRect(), x = R.left + p.x, y = R.top + p.y;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;
    const e = document.elementFromPoint(x, y);
    return !!e && e !== cv.upperCanvasEl;
  };
  Object.assign(ctl, {
    x:0.5, y:-0.5, offsetX:DIST, offsetY:-DIST, sizeX:30, sizeY:30, touchSizeX:46, touchSizeY:46, withConnection:false, cursorStyle:CURSOR_GIRAR,
    positionHandler(dim, m, o){
      const arriba = puntoBase.call(this, dim, m, o);
      if (!tapado(arriba, o)) return arriba;
      const abajo = puntoBase.call({ x:0.5, y:0.5, offsetX:DIST, offsetY:DIST }, dim, m, o);   // esquina de abajo
      if (!tapado(abajo, o)) return abajo;
      return puntoBase.call({ x:-0.5, y:0.5, offsetX:-DIST, offsetY:DIST }, dim, m, o);
    },
    render(ctx, left, top, estilo, o){
      if (o.lockRotation) return;
      ctx.save(); ctx.translate(left, top);
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.lineWidth = 2; ctx.strokeStyle = o.borderColor || '#19c8ff'; ctx.stroke();
      // flecha de girar
      ctx.lineWidth = 2; ctx.strokeStyle = '#0b4f6c'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 5.5, -Math.PI * 0.15, Math.PI * 1.35); ctx.stroke();
      const a = -Math.PI * 0.15, ax = Math.cos(a) * 5.5, ay = Math.sin(a) * 5.5;
      ctx.beginPath(); ctx.moveTo(ax - 3.6, ay - 1.2); ctx.lineTo(ax + 0.4, ay - 0.2); ctx.lineTo(ax + 1.2, ay - 4.2); ctx.stroke();
      ctx.restore();
    }
  });
  canvas.rotationCursor = CURSOR_GIRAR;
  // se recalcula al mover la página o abrir/cerrar barras, para que el agarre esté donde se dibuja
  const recalcular = () => { const o = activo(); if (o){ o.setCoords(); canvas.requestRenderAll(); } };
  $('area') && $('area').addEventListener('scroll', recalcular, { passive:true });
  addEventListener('resize', recalcular);
}
function girarSel(grados){
  const o = activo(); if (!o || o.lockRotation || o.bloqueado) return;
  o.rotate(((o.angle || 0) + grados + 360) % 360); o.setCoords();
  canvas.requestRenderAll(); canvas.fire('object:modified', { target:o }); actualizarPanel(); guardarEstado();
}
// botón «Girar» en la barra que sale junto a lo seleccionado (computadora)
(function(){
  const d = $('barraSel'); if (!d) return;
  const b = document.createElement('button'); b.dataset.acc = 'girar'; b.title = 'Girar 15° (con Mayús, al revés)'; b.setAttribute('aria-label', 'Girar');
  b.innerHTML = svgIcono('girar') + '<span class="etqS">Girar</span>';
  b.addEventListener('click', e => { e.stopPropagation(); girarSel(e.shiftKey ? -15 : 15); setTimeout(ponerBarraSel, 30); });
  d.insertBefore(b, d.querySelector('[data-acc="eliminar"]'));
  const antes = ponerBarraSel;
  ponerBarraSel = function(){ antes.apply(this, arguments); const o = activo(); b.hidden = !o || !!o.lockRotation; b.disabled = !!(o && o.bloqueado); };
})();
// botón «Girar» en la fila de botones grandes del celular
if (typeof botonesDedo === 'function'){
  const antes = botonesDedo;
  botonesDedo = function(o){
    const L = antes.apply(this, arguments);
    if (o && !o.lockRotation){ const i = L.findIndex(b => b.k === 'posicion'); L.splice(i < 0 ? L.length : i, 0, botonDedo('girar', 'girar', 'Girar', () => girarSel(15), { des:o.bloqueado })); }
    return L;
  };
}
