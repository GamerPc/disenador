/* =========================================================
   LAS LÍNEAS TOCAN LA FIGURA DE VERDAD (v92)
   Antes la punta de la línea llegaba al rectángulo que rodea la figura,
   así que en una nube, estrella o círculo se veía flotando.
   Ahora se calcula el contorno real de cada figura (nube, estrella,
   círculo, globo, triángulo, cuadro redondeado…) y la punta llega justo
   a su borde.
   ========================================================= */
const _svgContorno = document.createElementNS('http://www.w3.org/2000/svg', 'path');
const _cacheContorno = new WeakMap();
function contornoLocal(o){
  const clave = o.type + '|' + (o.path || o.points || '') + '|' + o.width + '|' + o.height + '|' + (o.rx || 0) + '|' + (o.radius || 0);
  const c = _cacheContorno.get(o);
  if (c && c.clave === clave) return c.pts;
  let pts = null;
  const w = o.width, h = o.height;
  if (o.type === 'path' && Array.isArray(o.path)){
    try {
      // cada pieza (subcamino) por separado; null = salto entre piezas (gotas, confeti, hueco de la lupa…)
      const piezas = []; let act = null;
      o.path.forEach(seg => { if (seg[0] === 'M' || seg[0] === 'm' || !act){ act = []; piezas.push(act); } act.push(seg); });
      const off = o.pathOffset || { x:0, y:0 };
      pts = [];
      let x0 = 0, y0 = 0;
      piezas.forEach((pz, k) => {
        // las coordenadas son absolutas en fabric; la primera M fija el inicio
        _svgContorno.setAttribute('d', pz.map(seg => seg.join(' ')).join(' '));
        const L = _svgContorno.getTotalLength(); if (!(L > 0)) return;
        const n = Math.min(300, Math.max(24, Math.round(L / 3)));
        if (pts.length) pts.push(null);
        for (let i = 0; i <= n; i++){ const q = _svgContorno.getPointAtLength(L * i / n); pts.push({ x:q.x - off.x, y:q.y - off.y }); }
      });
      if (!pts.length) pts = null;
    } catch (err){ pts = null; }
  } else if ((o.type === 'polygon' || o.type === 'polyline') && o.points){
    const off = o.pathOffset || { x:0, y:0 };
    pts = o.points.map(p => ({ x:p.x - off.x, y:p.y - off.y })); pts.push(pts[0]);
  } else if (o.type === 'triangle'){
    pts = [{ x:0, y:-h/2 }, { x:w/2, y:h/2 }, { x:-w/2, y:h/2 }, { x:0, y:-h/2 }];
  } else if (o.type === 'circle' || o.type === 'ellipse'){
    const rx = o.type === 'circle' ? o.radius : o.rx, ry = o.type === 'circle' ? o.radius : o.ry;
    pts = []; for (let i = 0; i <= 96; i++){ const a = Math.PI * 2 * i / 96; pts.push({ x:rx * Math.cos(a), y:ry * Math.sin(a) }); }
  } else if (o.type === 'rect' && (o.rx || o.ry)){
    const r = Math.min(o.rx || o.ry, w/2, h/2), x0 = -w/2, y0 = -h/2;
    const esq = [[x0 + w - r, y0 + r, -Math.PI/2], [x0 + w - r, y0 + h - r, 0], [x0 + r, y0 + h - r, Math.PI/2], [x0 + r, y0 + r, Math.PI]];
    pts = [];
    esq.forEach(([cx, cy, a0]) => { for (let i = 0; i <= 8; i++){ const a = a0 + Math.PI/2 * i / 8; pts.push({ x:cx + r * Math.cos(a), y:cy + r * Math.sin(a) }); } });
    pts.push(pts[0]);
  }
  _cacheContorno.set(o, { clave, pts });
  return pts;
}
function contornoAbs(o){
  if (o.type === 'group') return contornoGrupo(o);
  const loc = contornoLocal(o); if (!loc) return null;
  const m = o.calcTransformMatrix();
  return loc.map(p => p && fabric.util.transformPoint(new fabric.Point(p.x, p.y), m));
}
// stickers e íconos (grupos de piezas): la silueta que envuelve todas sus piezas
function contornoGrupo(g){
  const pts = [];
  const juntar = x => {
    if (x.type === 'group'){ x.getObjects().forEach(juntar); return; }
    if (x.visible === false) return;
    const m = x.calcTransformMatrix();
    let loc = contornoLocal(x);
    if (!loc){ const w = x.width / 2, h = x.height / 2; loc = [{ x:-w, y:-h }, { x:w, y:-h }, { x:w, y:h }, { x:-w, y:h }]; }
    const paso = Math.max(1, Math.floor(loc.length / 80));
    for (let i = 0; i < loc.length; i += paso) if (loc[i]) pts.push(fabric.util.transformPoint(new fabric.Point(loc[i].x, loc[i].y), m));
  };
  g.getObjects().forEach(juntar);
  if (pts.length < 3) return null;
  // envolvente convexa (cadena monótona)
  pts.sort((a, b) => a.x - b.x || a.y - b.y);
  const cruz = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const abajo = [], arriba = [];
  for (const p of pts){ while (abajo.length >= 2 && cruz(abajo[abajo.length - 2], abajo[abajo.length - 1], p) <= 0) abajo.pop(); abajo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--){ const p = pts[i]; while (arriba.length >= 2 && cruz(arriba[arriba.length - 2], arriba[arriba.length - 1], p) <= 0) arriba.pop(); arriba.push(p); }
  const hull = abajo.slice(0, -1).concat(arriba.slice(0, -1)); hull.push(hull[0]);
  return hull;
}
// primer choque del rayo P + t·d (t entre 0 y tMax) con el contorno
function choqueContorno(poly, P, d, tMax = 1){
  let mejor = null;
  for (let i = 0; i < poly.length - 1; i++){
    const A = poly[i], B = poly[i + 1]; if (!A || !B) continue;
    const ex = B.x - A.x, ey = B.y - A.y;
    const den = d.x * ey - d.y * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((A.x - P.x) * ey - (A.y - P.y) * ex) / den, u = ((A.x - P.x) * d.y - (A.y - P.y) * d.x) / den;
    if (t >= -1e-6 && t <= tMax && u >= -1e-6 && u <= 1 + 1e-6 && (mejor === null || t < mejor)) mejor = t;
  }
  return mejor === null ? null : { x:P.x + d.x * mejor, y:P.y + d.y * mejor };
}
function puntoEnContorno(fig, p, lado, otro, recta){
  if (!fig || fig.group) return null;
  const poly = contornoAbs(fig); if (!poly || poly.length < 3) return null;
  const r = cajaAbs(fig), cen = { x:r.left + r.width/2, y:r.top + r.height/2 }, diag = Math.hypot(r.width, r.height);
  // rayo que sigue de frente hasta topar con la figura (aunque sea al fondo de una curva, como en la luna)
  const deFrente = (P, hacia) => {
    const dx = hacia.x - P.x, dy = hacia.y - P.y, L = Math.hypot(dx, dy); if (L < 1e-6) return null;
    return choqueContorno(poly, P, { x:dx / L, y:dy / L }, L + diag * 2);
  };
  if (recta && otro){
    // línea recta: donde la propia línea entra a la figura; si pasa por un hueco, rumbo al centro
    return deFrente(otro, p) || deFrente(otro, cen) || masCercanoContorno(poly, p);
  }
  // codo o curva: la línea llega derecha (horizontal o vertical) hasta topar con la figura
  const n = { der:{ x:-1, y:0 }, izq:{ x:1, y:0 }, arr:{ x:0, y:1 }, aba:{ x:0, y:-1 } }[lado];
  if (n){ const q = deFrente(p, { x:p.x + n.x, y:p.y + n.y }); if (q) return q; }
  return deFrente(p, cen) || masCercanoContorno(poly, p);
}
function masCercanoContorno(poly, p){
  let mejor = null, dm = Infinity;
  for (let i = 0; i < poly.length - 1; i++){
    const A = poly[i], B = poly[i + 1]; if (!A || !B) continue;
    const ex = B.x - A.x, ey = B.y - A.y, L = ex * ex + ey * ey || 1;
    const t = Math.max(0, Math.min(1, ((p.x - A.x) * ex + (p.y - A.y) * ey) / L));
    const x = A.x + t * ex, y = A.y + t * ey, d = Math.hypot(p.x - x, p.y - y);
    if (d < dm){ dm = d; mejor = { x, y }; }
  }
  return mejor;
}
{ const antes = actualizarConector;
  actualizarConector = function(c){
    antes.apply(this, arguments);
    if (!c || c.group || c.type !== 'conector') return;
    const a = porId(c.conA), b = porId(c.conB);
    if (!a && !b) return;
    const p1 = { x:c.x1, y:c.y1 }, p2 = { x:c.x2, y:c.y2 }, recta = (c.estilo || 'recta') === 'recta' && !c.desvio;
    const la = (c.anclaA && c.anclaA.lado) || c.ladoA, lb = (c.anclaB && c.anclaB.lado) || c.ladoB;
    const q1 = a ? puntoEnContorno(a, p1, la, p2, recta) : null;
    const q2 = b ? puntoEnContorno(b, p2, lb, q1 || p1, recta) : null;
    if (q1 || q2){
      c.set({ x1:(q1 || p1).x, y1:(q1 || p1).y, x2:(q2 || p2).x, y2:(q2 || p2).y }); c.setCoords();
    }
  };
}
// que las líneas ya puestas se acomoden al abrir o cambiar de página
setTimeout(() => { try { actualizarTodasConexiones(); canvas.requestRenderAll(); } catch (e){} }, 0);
