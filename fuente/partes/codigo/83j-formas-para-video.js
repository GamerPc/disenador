/* =====================================================================
   FORMAS PARA METER EL VIDEO ADENTRO
   Igual que la burbuja de la cámara, las capas encima del video (y la
   burbuja misma) pueden ir dentro de una forma: círculo, corazón,
   estrella, hexágono, nube, globo de diálogo… La forma recorta el video
   o la foto, se le puede poner borde y sombra, y se coloca en una esquina.
   Las formas se dibujan en un cuadro de -0.5 a 0.5 y se estiran al tamaño.
   ===================================================================== */
const FORMAS_EV = {
  normal:    { n:'Rectángulo', d:'M3 5h18v14H3z' },
  redondo:   { n:'Esquinas redondas', d:'M7 4h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z' },
  circulo:   { n:'Círculo', d:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z' },
  pildora:   { n:'Píldora', d:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6z' },
  corazon:   { n:'Corazón', d:'M12 20.5C7 17 3 13.6 3 9.6 3 7 5 5 7.4 5c1.9 0 3.5 1.1 4.6 2.6C13.1 6.1 14.7 5 16.6 5 19 5 21 7 21 9.6c0 4-4 7.4-9 10.9z' },
  estrella:  { n:'Estrella', d:'M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z' },
  hexagono:  { n:'Hexágono', d:'M7 3.5h10l5 8.5-5 8.5H7l-5-8.5z' },
  triangulo: { n:'Triángulo', d:'M12 3l10 17H2z' },
  rombo:     { n:'Rombo', d:'M12 2l10 10-10 10L2 12z' },
  arco:      { n:'Ventana (arco)', d:'M4 21V11a8 8 0 0 1 16 0v10z' },
  nube:      { n:'Nube', d:'M7 19a4.5 4.5 0 0 1-.6-9A5.5 5.5 0 0 1 17 8.2 4.4 4.4 0 0 1 17.5 19z' },
  globo:     { n:'Globo de diálogo', d:'M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-5 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z' },
  gota:      { n:'Gota', d:'M12 2.5s7 7.2 7 12a7 7 0 0 1-14 0c0-4.8 7-12 7-12z' },
  mancha:    { n:'Mancha (orgánica)', d:'M12.5 3c4.2-.3 8.4 2.6 8.5 7 .1 4.6-3 9.8-8.4 10.5C7.2 21.2 3 17.8 3 13.2 3 8.4 7.4 3.4 12.5 3z' }
};
// arma el camino de la forma (centro cx, cy y tamaño w × h) en el contexto x
function caminoFormaEV(x, forma, cx, cy, w, h){
  x.beginPath();
  if (forma === 'redondo' || forma === 'pildora' || forma === 'normal' || !FORMAS_EV[forma]){
    const r = forma === 'pildora' ? Math.min(w, h) / 2 : forma === 'redondo' ? Math.min(w, h) * 0.12 : 0;
    if (r && x.roundRect) x.roundRect(cx - w / 2, cy - h / 2, w, h, r); else x.rect(cx - w / 2, cy - h / 2, w, h);
    return;
  }
  x.save(); x.translate(cx, cy); x.scale(w, h);   // los puntos quedan transformados aunque luego se restaure
  const P = pts => { x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); };
  const poligono = (n, r1, r2, giro, dy) => { const pts = []; const tot = r2 ? n * 2 : n; for (let i = 0; i < tot; i++){ const a = giro + i * Math.PI * 2 / tot, r = r2 && i % 2 ? r2 : r1; pts.push([Math.cos(a) * r, Math.sin(a) * r + (dy || 0)]); } P(pts); };
  switch (forma){
    case 'circulo': x.arc(0, 0, 0.5, 0, Math.PI * 2); break;
    case 'corazon':
      x.moveTo(0, 0.46);
      x.bezierCurveTo(-0.32, 0.22, -0.5, 0.02, -0.5, -0.17);
      x.bezierCurveTo(-0.5, -0.4, -0.22, -0.5, 0, -0.27);
      x.bezierCurveTo(0.22, -0.5, 0.5, -0.4, 0.5, -0.17);
      x.bezierCurveTo(0.5, 0.02, 0.32, 0.22, 0, 0.46); x.closePath(); break;
    case 'estrella': poligono(5, 0.5, 0.21, -Math.PI / 2, 0.05); break;   // bajada un poco para que quede centrada
    case 'hexagono': P([[-0.25, -0.5], [0.25, -0.5], [0.5, 0], [0.25, 0.5], [-0.25, 0.5], [-0.5, 0]]); break;
    case 'triangulo': P([[0, -0.5], [0.5, 0.5], [-0.5, 0.5]]); break;
    case 'rombo': P([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]]); break;
    case 'arco': x.moveTo(-0.5, 0.5); x.lineTo(-0.5, 0); x.arc(0, 0, 0.5, Math.PI, 0); x.lineTo(0.5, 0.5); x.closePath(); break;
    case 'nube':
      x.moveTo(-0.28, 0.4);
      x.bezierCurveTo(-0.56, 0.4, -0.58, 0.02, -0.3, -0.02);
      x.bezierCurveTo(-0.3, -0.36, 0.04, -0.46, 0.14, -0.22);
      x.bezierCurveTo(0.3, -0.38, 0.56, -0.22, 0.42, 0.02);
      x.bezierCurveTo(0.6, 0.08, 0.56, 0.4, 0.3, 0.4); x.closePath(); break;
    case 'globo':
      x.moveTo(-0.4, -0.5); x.lineTo(0.4, -0.5); x.quadraticCurveTo(0.5, -0.5, 0.5, -0.4); x.lineTo(0.5, 0.2); x.quadraticCurveTo(0.5, 0.3, 0.4, 0.3);
      x.lineTo(-0.08, 0.3); x.lineTo(-0.3, 0.5); x.lineTo(-0.26, 0.3); x.lineTo(-0.4, 0.3); x.quadraticCurveTo(-0.5, 0.3, -0.5, 0.2); x.lineTo(-0.5, -0.4); x.quadraticCurveTo(-0.5, -0.5, -0.4, -0.5); x.closePath(); break;
    case 'gota':
      x.moveTo(0, -0.5); x.bezierCurveTo(0.1, -0.3, 0.5, 0.02, 0.5, 0.18); x.bezierCurveTo(0.5, 0.36, 0.28, 0.5, 0, 0.5);
      x.bezierCurveTo(-0.28, 0.5, -0.5, 0.36, -0.5, 0.18); x.bezierCurveTo(-0.5, 0.02, -0.1, -0.3, 0, -0.5); x.closePath(); break;
    case 'mancha':
      x.moveTo(0.02, -0.5); x.bezierCurveTo(0.3, -0.52, 0.52, -0.3, 0.5, -0.04); x.bezierCurveTo(0.48, 0.28, 0.3, 0.5, 0.0, 0.48);
      x.bezierCurveTo(-0.3, 0.46, -0.52, 0.3, -0.5, 0.02); x.bezierCurveTo(-0.48, -0.28, -0.26, -0.48, 0.02, -0.5); x.closePath(); break;
  }
  x.restore();
}
// el recorte natural de cada forma: las que son «de una pieza» se ven mejor cuadradas
const FORMA_CUADRADA_EV = new Set(['circulo', 'corazon', 'estrella', 'hexagono', 'triangulo', 'rombo', 'nube', 'gota', 'mancha']);
const RECORTES_EV = { original:'Como es el archivo', cuadrado:'Cuadrado (1:1)', vertical:'Vertical (9:16)', horizontal:'Horizontal (16:9)' };
const proporcionRecorteEV = (rec, m) => rec === 'cuadrado' ? 1 : rec === 'vertical' ? 16 / 9 : rec === 'horizontal' ? 9 / 16 : (m && m.w ? m.h / m.w : 1);
// botones con dibujito de cada forma (para el panel Editar)
function botonesFormaEV(actual, attr){
  return `<div class="evFormasGrid" role="group" aria-label="Forma">${Object.entries(FORMAS_EV).map(([k, f]) =>
    `<button type="button" ${attr}="${k}" class="${k === actual ? 'on' : ''}" title="${f.n}" aria-label="${f.n}" aria-pressed="${k === actual}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${f.d}"/></svg></button>`).join('')}</div>`;
}
