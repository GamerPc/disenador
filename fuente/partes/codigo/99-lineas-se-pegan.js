/* =========================================================
   LAS LÍNEAS SE PEGAN A LAS FIGURAS (v91)
   - «Imán»: al soltar la punta de una línea cerca de una figura (aunque
     quede un poco afuera) se pega a ella y la sigue cuando la mueves.
     Si hay varias figuras cerca, se pega a la más cercana.
   - Si arrastras una línea suelta completa y una punta queda junto a
     una figura, esa punta también se pega.
   - La «Línea» del panel Formas ahora es una línea con puntas que se
     pueden arrastrar y pegar (antes era una raya que no se unía a nada).
   ========================================================= */
const IMAN_LINEA = 36;   // píxeles en pantalla
{ const antes = objetivoEn;
  objetivoEn = function(q, excluir, margen){
    const m = Math.max(margen || 0, IMAN_LINEA / (zoom || 1));
    let mejor = null, dMejor = Infinity;
    canvas.getObjects().slice().reverse().forEach(o => {
      if (!o.visible || !nodoConectable(o) || o === excluir) return;
      const r = cajaAbs(o);
      const dx = Math.max(r.left - q.x, 0, q.x - (r.left + r.width)), dy = Math.max(r.top - q.y, 0, q.y - (r.top + r.height));
      const d = Math.hypot(dx, dy);
      if (d <= m && d < dMejor){ mejor = o; dMejor = d; }   // adentro (d = 0) gana la de más arriba
    });
    return mejor || antes.call(this, q, excluir, 0);
  };
}
function pegarExtremo(c, extremo, t, q){
  t.id = t.id || nuevoId();
  const an = anclaEn(t, q), ancla = { u:an.u, v:an.v, lado:an.lado };
  c.set(extremo === 'a' ? { conA:t.id, libreA:null, ladoA:an.lado, anclaA:ancla } : { conB:t.id, libreB:null, ladoB:an.lado, anclaB:ancla });
  c.set({ orient:null, fijo:false });
}
// arrastrar una línea suelta completa: si una punta queda junto a una figura, se pega
canvas.on('object:modified', e => {
  const c = e.target;
  if (!c || c.type !== 'conector' || c.group || (c.conA && c.conB)) return;
  if (!c.conA && !c.conB && c.libreA){   // quita el corrimiento de unos píxeles que se acumulaba en cada arrastre
    const e0 = extremosConector(c), ox = e0.a.x - c.libreA.x, oy = e0.a.y - c.libreA.y;
    if (Math.abs(ox) + Math.abs(oy) > 0.5 && Math.abs(ox) < 40 && Math.abs(oy) < 40){
      c.libreA = { x:c.libreA.x - ox, y:c.libreA.y - oy }; c.libreB = { x:c.libreB.x - ox, y:c.libreB.y - oy }; actualizarConector(c);
    }
  }
  const ex = extremosConector(c);
  const tA = !c.conA ? objetivoEn(ex.a, porId(c.conB)) : null;
  const tB = !c.conB ? objetivoEn(ex.b, tA || porId(c.conA)) : null;
  if (!tA && !tB) return;
  if (tA) pegarExtremo(c, 'a', tA, ex.a);
  if (tB) pegarExtremo(c, 'b', tB, ex.b);
  actualizarConector(c); canvas.requestRenderAll(); actualizarPuntos();
  toast(tA && tB ? 'La línea se pegó a las dos figuras' : 'La línea se pegó a la figura');
  guardarEstado();
});
// «Línea» del panel Formas: nace como línea con puntas que se pueden pegar
{ const antes = agregarForma;
  agregarForma = function(tipo){
    if (tipo !== 'linea') return antes.apply(this, arguments);
    const k = s(), color = $('colorForma').value, L = 210 * k;
    const c = new fabric.Conector([0, 0, 1, 1], {
      stroke:color, strokeWidth:8 * k, strokeLineCap:'round', estilo:'recta', inicio:'nada', fin:'nada', patron:'solida',
      etiqueta:'', conA:null, conB:null, libreA:{ x:W/2 - L, y:H/2 }, libreB:{ x:W/2 + L, y:H/2 },
      objectCaching:false, perPixelTargetFind:true, hasControls:false, id:nuevoId(), name:'Línea'
    });
    actualizarConector(c);
    canvas.add(c); canvas.setActiveObject(c); canvas.requestRenderAll();
    if (typeof renderCapas === 'function') renderCapas();
    actualizarPuntos(); guardarEstado();
    toast('Arrastra los puntos de las puntas hasta una figura para pegarla');
    return c;
  };
}

/* ---------- Mover una línea ya pegada: la arrastras y se vuelve a pegar donde la sueltes ----------
   Antes la línea pegada no se movía (o terminaba moviéndose la figura). Ahora:
   - Arrastras la línea: se desliza completa; cada punta se vuelve a pegar a la figura
     que quede cerca (la misma en otro lado, o una distinta); si no hay figura, queda suelta.
   - Los puntos de las puntas siguen sirviendo para mover solo una punta. */
let deslizaLinea = null;
canvas.on('mouse:down', e => {
  const c = e.target;
  if (!c || c.type !== 'conector' || c.group || (!c.conA && !c.conB) || c.bloqueado) return;
  if (typeof modoConector !== 'undefined' && modoConector) return;
  const ex = extremosConector(c);
  deslizaLinea = { c, p0: canvas.getPointer(e.e), a: { x:ex.a.x, y:ex.a.y }, b: { x:ex.b.x, y:ex.b.y }, movio:false,
    antes: { conA:c.conA, conB:c.conB, libreA:c.libreA, libreB:c.libreB, anclaA:c.anclaA, anclaB:c.anclaB, ladoA:c.ladoA, ladoB:c.ladoB, fijo:c.fijo, orient:c.orient } };
});
canvas.on('mouse:move', e => {
  const d = deslizaLinea; if (!d) return;
  const q = canvas.getPointer(e.e), dx = q.x - d.p0.x, dy = q.y - d.p0.y;
  if (!d.movio && Math.hypot(dx, dy) * zoom < 5) return;
  if (!d.movio){ d.movio = true; d.c.set({ conA:null, conB:null, anclaA:null, anclaB:null, fijo:false, orient:null }); puntosFin.forEach(el => el.style.display = 'none'); }
  const pa = { x:d.a.x + dx, y:d.a.y + dy }, pb = { x:d.b.x + dx, y:d.b.y + dy };
  d.c.set({ libreA:pa, libreB:pb }); actualizarConector(d.c);
  d.c.lockMovementX = d.c.lockMovementY = true;
  // marca en rosa las figuras donde se pegará cada punta
  const tA = objetivoEn(pa, null), tB = objetivoEn(pb, tA);
  canvas.requestRenderAll();
  canvas.once('after:render', () => {
    const ctx = canvas.contextTop; canvas.clearContext(ctx); ctx.save(); ctx.translate(OX, OY);
    ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 3;
    [tA, tB].forEach(t => { if (!t) return; const r = cajaAbs(t); ctx.strokeRect(r.left*zoom - 4, r.top*zoom - 4, r.width*zoom + 8, r.height*zoom + 8); });
    ctx.restore();
  });
});
canvas.on('mouse:up', () => {
  const d = deslizaLinea; deslizaLinea = null; if (!d) return;
  if (!d.movio) return;
  limpiarGuia();
  const c = d.c, ex = { a:c.libreA, b:c.libreB };
  const tA = objetivoEn(ex.a, null), tB = objetivoEn(ex.b, tA);
  if (tA) pegarExtremo(c, 'a', tA, ex.a);
  if (tB) pegarExtremo(c, 'b', tB, ex.b);
  actualizarConector(c);
  canvas.setActiveObject(c); canvas.requestRenderAll(); actualizarPuntos();
  toast(tA && tB ? 'Línea movida y pegada' : tA || tB ? 'Línea movida: una punta quedó suelta' : 'Línea movida (quedó suelta)');
  guardarEstado();
});
// en una línea no tienen sentido «Unir» ni «Girar»
{ const antes = ponerBarraSel;
  ponerBarraSel = function(){
    antes.apply(this, arguments);
    const o = activo(), d = $('barraSel'); if (!d) return;
    if (o && o.type === 'conector') d.querySelectorAll('[data-acc="girar"],[data-acc="unir"]').forEach(b => b.hidden = true);
  };
}
// nubes, óvalos y globos redondos: la punta toca el borde curvo y no la esquina de la caja
{ const antes = puntoBorde;
  puntoBorde = function(r, hacia, obj){
    if (obj && ['nube','blob','elipse'].includes(obj.forma) && obj.type !== 'ellipse' && obj.type !== 'circle')
      return antes.call(this, r, hacia, { type:'ellipse' });
    return antes.apply(this, arguments);
  };
}
