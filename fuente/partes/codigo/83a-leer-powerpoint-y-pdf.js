/* =========================================================
   LEER POWERPOINT (.pptx) Y PDF → IMÁGENES DE DIAPOSITIVAS (v96)
   Todo en el navegador (nada se sube a internet).
   - PPTX: se dibuja cada diapositiva: fondo (de la diapositiva, del diseño
     o del patrón), formas del patrón y del diseño, marcadores con su
     posición y estilo heredados, textos con viñetas, colores del tema,
     formas (rectángulos, óvalos, flechas, estrellas, formas libres…),
     imágenes (con recorte), tablas, grupos y líneas.
     También se leen las NOTAS del orador (para usarlas como apuntador).
   - PDF: cada página tal cual (la forma más fiel si el PPT usa letras o
     efectos especiales: en PowerPoint «Guardar como → PDF»).
   ========================================================= */
const ANCHO_DIAPO = 1920;
const _xmlP = new DOMParser();
const hijoX = (el, n) => { if (!el) return null; for (const c of el.children) if (c.localName === n) return c; return null; };
const hijosX = (el, n) => el ? [...el.children].filter(c => c.localName === n) : [];
const descX = (el, n) => el ? el.getElementsByTagNameNS('*', n)[0] || null : null;
const rutaX = (el, ...ns) => { let e = el; for (const n of ns){ e = hijoX(e, n); if (!e) return null; } return e; };
const numX = (v, d = 0) => v == null || v === '' ? d : +v;

/* ---------- colores ---------- */
function hexARgb(h){ h = (h || '000000').replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgbAHsl([r, g, b]){ r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn){ const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hslARgb([h, s, l]){ if (!s) return [l * 255, l * 255, l * 255]; const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1/3) * 255, f(p, q, h) * 255, f(p, q, h - 1/3) * 255]; }
const COLORES_PRESET = { black:'000000', white:'FFFFFF', red:'FF0000', green:'008000', blue:'0000FF', yellow:'FFFF00', gray:'808080', grey:'808080', orange:'FFA500', purple:'800080', darkBlue:'00008B', darkRed:'8B0000', lightGray:'D3D3D3', navy:'000080' };
// el: un elemento de color (srgbClr, schemeClr…) → {rgb:[r,g,b], a}
function leerColorX(el, cx){
  if (!el) return null;
  let rgb = null;
  const n = el.localName;
  if (n === 'srgbClr') rgb = hexARgb(el.getAttribute('val'));
  else if (n === 'sysClr') rgb = hexARgb(el.getAttribute('lastClr') || (el.getAttribute('val') === 'window' ? 'FFFFFF' : '000000'));
  else if (n === 'prstClr') rgb = hexARgb(COLORES_PRESET[el.getAttribute('val')] || '000000');
  else if (n === 'scrgbClr') rgb = ['r', 'g', 'b'].map(k => Math.round(Math.min(1, numX(el.getAttribute(k)) / 100000) * 255));
  else if (n === 'hslClr') rgb = hslARgb([numX(el.getAttribute('hue')) / 21600000, numX(el.getAttribute('sat')) / 100000, numX(el.getAttribute('lum')) / 100000]);
  else if (n === 'schemeClr'){
    let v = el.getAttribute('val');
    if (v === 'phClr') return cx.phClr ? { ...cx.phClr, ...modificarColor(cx.phClr.rgb, el, cx.phClr.a) } : null;
    v = (cx.clrMap && cx.clrMap[v]) || { bg1:'lt1', tx1:'dk1', bg2:'lt2', tx2:'dk2' }[v] || v;
    rgb = hexARgb((cx.tema.colores || {})[v] || '000000');
  } else return null;
  return modificarColor(rgb, el, 1);
}
function modificarColor(rgb, el, a0){
  let [r, g, b] = rgb, a = a0;
  for (const m of el.children){
    const v = numX(m.getAttribute('val')) / 100000;
    switch (m.localName){
      case 'lumMod': case 'lumOff': {
        const hsl = rgbAHsl([r, g, b]); if (m.localName === 'lumMod') hsl[2] *= v; else hsl[2] += v; hsl[2] = Math.max(0, Math.min(1, hsl[2])); [r, g, b] = hslARgb(hsl); break; }
      case 'satMod': { const hsl = rgbAHsl([r, g, b]); hsl[1] = Math.max(0, Math.min(1, hsl[1] * v)); [r, g, b] = hslARgb(hsl); break; }
      case 'tint': case 'shade': {     // PowerPoint aclara/oscurece en luz lineal
        const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
        const srgb = c => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
        const f = m.localName === 'tint' ? c => srgb(lin(c) * v + (1 - v)) : c => srgb(lin(c) * v);
        r = f(r); g = f(g); b = f(b); break; }
      case 'alpha': a = v; break;
      case 'alphaMod': a *= v; break;
    }
  }
  return { rgb:[Math.round(r), Math.round(g), Math.round(b)], a };
}
const cssColor = c => c ? `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${c.a == null ? 1 : c.a})` : 'transparent';
const primerColorX = (el, cx) => { if (!el) return null; for (const c of el.children){ const r = leerColorX(c, cx); if (r) return r; } return null; };

/* ---------- archivo ---------- */
async function abrirPPTX(file){
  const JSZipL = await cargarJSZip();
  const zip = await JSZipL.loadAsync(file);
  const cacheX = {}, cacheR = {}, cacheImg = {};
  const xml = async p => { if (p in cacheX) return cacheX[p]; const f = zip.file(p); cacheX[p] = f ? _xmlP.parseFromString(await f.async('text'), 'application/xml') : null; return cacheX[p]; };
  const resolver = (base, t) => { if (/^\//.test(t)) return t.slice(1); const partes = base.split('/'); partes.pop(); for (const s of t.split('/')){ if (s === '..') partes.pop(); else if (s !== '.') partes.push(s); } return partes.join('/'); };
  const rels = async p => {
    if (cacheR[p]) return cacheR[p];
    const i = p.lastIndexOf('/'), rp = p.slice(0, i) + '/_rels/' + p.slice(i + 1) + '.rels', d = await xml(rp), out = {};
    if (d) for (const r of d.getElementsByTagNameNS('*', 'Relationship')) out[r.getAttribute('Id')] = { tipo:(r.getAttribute('Type') || '').split('/').pop(), ruta:r.getAttribute('TargetMode') === 'External' ? null : resolver(p, r.getAttribute('Target')) };
    return (cacheR[p] = out);
  };
  const imagen = async ruta => {
    if (!ruta) return null;
    if (ruta in cacheImg) return cacheImg[ruta];
    const f = zip.file(ruta); if (!f || /\.(emf|wmf|tiff?)$/i.test(ruta)){ cacheImg[ruta] = null; return null; }
    try { const b = await f.async('blob'), tipo = /\.svg$/i.test(ruta) ? 'image/svg+xml' : ''; cacheImg[ruta] = await createImageBitmap(tipo ? new Blob([b], { type:tipo }) : b); }
    catch (e) {
      try { const b = await f.async('blob'), url = URL.createObjectURL(/\.svg$/i.test(ruta) ? new Blob([b], { type:'image/svg+xml' }) : b), im = new Image(); im.src = url; await im.decode(); cacheImg[ruta] = im; }
      catch (e2) { cacheImg[ruta] = null; }
    }
    return cacheImg[ruta];
  };
  const pres = await xml('ppt/presentation.xml'); if (!pres) throw new Error('No parece un archivo de PowerPoint (.pptx)');
  const sz = descX(pres.documentElement, 'sldSz'), ancho = numX(sz && sz.getAttribute('cx'), 12192000), alto = numX(sz && sz.getAttribute('cy'), 6858000);
  const presRels = await rels('ppt/presentation.xml');
  const ids = hijosX(descX(pres.documentElement, 'sldIdLst'), 'sldId').map(s => s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'));
  const rutas = ids.map(id => presRels[id] && presRels[id].ruta).filter(Boolean);
  const estiloDef = descX(pres.documentElement, 'defaultTextStyle');
  return { zip, xml, rels, imagen, ancho, alto, rutas, estiloDef };
}
async function temaDe(P, rutaMaster){
  const r = await P.rels(rutaMaster), t = Object.values(r).find(x => x.tipo === 'theme'), d = t && await P.xml(t.ruta);
  const colores = {}, fuentes = { mayor:'Calibri Light', menor:'Calibri' };
  if (d){
    const cs = descX(d.documentElement, 'clrScheme');
    if (cs) for (const c of cs.children){ const v = c.firstElementChild; if (v) colores[c.localName] = v.localName === 'sysClr' ? (v.getAttribute('lastClr') || '000000') : (v.getAttribute('val') || '000000'); }
    const fsch = descX(d.documentElement, 'fontScheme');
    const lat = n => { const e = rutaX(hijoX(fsch, n), 'latin'); return e && e.getAttribute('typeface'); };
    if (fsch){ fuentes.mayor = lat('majorFont') || fuentes.mayor; fuentes.menor = lat('minorFont') || fuentes.menor; }
  }
  return { colores, fuentes };
}

/* ---------- geometría ---------- */
function adjX(geo, nombre, def){ const av = hijoX(geo, 'avLst'); if (av) for (const g of hijosX(av, 'gd')) if (g.getAttribute('name') === nombre){ const m = /val\s+(-?\d+)/.exec(g.getAttribute('fmla') || ''); if (m) return +m[1]; } return def; }
function estrellaP(p, w, h, n, ri){ for (let i = 0; i < n * 2; i++){ const a = -Math.PI / 2 + Math.PI * i / n, r = i % 2 ? ri : 0.5; const x = w / 2 + Math.cos(a) * w * r, y = h / 2 + Math.sin(a) * h * r; i ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); }
function poliP(p, pts){ pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); }
function caminoForma(prst, w, h, geo){
  const p = new Path2D(), ss = Math.min(w, h);
  const A = (n, d) => adjX(geo, n, d) / 100000;
  switch (prst){
    case 'ellipse': case 'flowChartConnector': p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'roundRect': case 'flowChartAlternateProcess': { const r = Math.min(ss * A('adj', 16667), w / 2, h / 2); p.roundRect ? p.roundRect(0, 0, w, h, r) : p.rect(0, 0, w, h); break; }
    case 'flowChartTerminator': { const r = Math.min(w / 2, h / 2); p.roundRect ? p.roundRect(0, 0, w, h, r) : p.rect(0, 0, w, h); break; }
    case 'triangle': { const a = A('adj', 50000); poliP(p, [[w * a, 0], [w, h], [0, h]]); break; }
    case 'rtTriangle': poliP(p, [[0, 0], [w, h], [0, h]]); break;
    case 'diamond': case 'flowChartDecision': poliP(p, [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]); break;
    case 'parallelogram': case 'flowChartInputOutput': { const a = prst === 'parallelogram' ? ss * A('adj', 25000) : w / 5; poliP(p, [[a, 0], [w, 0], [w - a, h], [0, h]]); break; }
    case 'trapezoid': { const a = ss * A('adj', 25000); poliP(p, [[a, 0], [w - a, 0], [w, h], [0, h]]); break; }
    case 'homePlate': { const a = ss * A('adj', 50000); poliP(p, [[0, 0], [w - a, 0], [w, h / 2], [w - a, h], [0, h]]); break; }
    case 'chevron': { const a = ss * A('adj', 50000); poliP(p, [[0, 0], [w - a, 0], [w, h / 2], [w - a, h], [0, h], [a, h / 2]]); break; }
    case 'hexagon': { const a = ss * A('adj', 25000); poliP(p, [[a, 0], [w - a, 0], [w, h / 2], [w - a, h], [a, h], [0, h / 2]]); break; }
    case 'octagon': { const a = ss * A('adj', 29289); poliP(p, [[a, 0], [w - a, 0], [w, a], [w, h - a], [w - a, h], [a, h], [0, h - a], [0, a]]); break; }
    case 'pentagon': poliP(p, [[w / 2, 0], [w, h * 0.38], [w * 0.81, h], [w * 0.19, h], [0, h * 0.38]]); break;
    case 'plus': { const a = ss * A('adj', 25000), x1 = a, x2 = w - a, y1 = a, y2 = h - a; poliP(p, [[x1, 0], [x2, 0], [x2, y1], [w, y1], [w, y2], [x2, y2], [x2, h], [x1, h], [x1, y2], [0, y2], [0, y1], [x1, y1]]); break; }
    case 'rightArrow': case 'leftArrow': {
      const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), y1 = h / 2 - h * a1 / 2, y2 = h / 2 + h * a1 / 2;
      let pts = [[0, y1], [w - a2, y1], [w - a2, 0], [w, h / 2], [w - a2, h], [w - a2, y2], [0, y2]];
      if (prst === 'leftArrow') pts = pts.map(([x, y]) => [w - x, y]);
      poliP(p, pts); break; }
    case 'upArrow': case 'downArrow': {
      const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), x1 = w / 2 - w * a1 / 2, x2 = w / 2 + w * a1 / 2;
      let pts = [[x1, h], [x1, a2], [0, a2], [w / 2, 0], [w, a2], [x2, a2], [x2, h]];
      if (prst === 'downArrow') pts = pts.map(([x, y]) => [x, h - y]);
      poliP(p, pts); break; }
    case 'leftRightArrow': { const a1 = A('adj1', 50000), a2 = ss * A('adj2', 50000), y1 = h / 2 - h * a1 / 2, y2 = h / 2 + h * a1 / 2;
      poliP(p, [[0, h / 2], [a2, 0], [a2, y1], [w - a2, y1], [w - a2, 0], [w, h / 2], [w - a2, h], [w - a2, y2], [a2, y2], [a2, h]]); break; }
    case 'star4': estrellaP(p, w, h, 4, A('adj', 12500) * 1.0 + 0.06); break;
    case 'star5': estrellaP(p, w, h, 5, 0.19); break;
    case 'star6': estrellaP(p, w, h, 6, 0.29); break;
    case 'star7': estrellaP(p, w, h, 7, 0.3); break;
    case 'star8': estrellaP(p, w, h, 8, 0.38); break;
    case 'star10': estrellaP(p, w, h, 10, 0.4); break;
    case 'star12': estrellaP(p, w, h, 12, 0.4); break;
    case 'star16': case 'star24': case 'star32': estrellaP(p, w, h, parseInt(prst.slice(4)), 0.43); break;
    case 'irregularSeal1': case 'irregularSeal2': estrellaP(p, w, h, 12, 0.36); break;
    case 'donut': { const a = ss * A('adj', 25000); p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); p.ellipse(w / 2, h / 2, Math.max(1, w / 2 - a), Math.max(1, h / 2 - a), 0, Math.PI * 2, 0, true); break; }
    case 'heart': p.moveTo(w / 2, h * 0.25); p.bezierCurveTo(w * 0.5, 0, 0, 0, 0, h * 0.3); p.bezierCurveTo(0, h * 0.6, w * 0.3, h * 0.75, w / 2, h); p.bezierCurveTo(w * 0.7, h * 0.75, w, h * 0.6, w, h * 0.3); p.bezierCurveTo(w, 0, w * 0.5, 0, w / 2, h * 0.25); p.closePath(); break;
    case 'cloud': case 'cloudCallout': [[0.3, 0.6, 0.25, 0.3], [0.5, 0.4, 0.28, 0.33], [0.72, 0.55, 0.26, 0.3], [0.5, 0.68, 0.3, 0.28], [0.22, 0.45, 0.18, 0.2]].forEach(([cx, cy, rx, ry]) => { p.moveTo(w * (cx + rx), h * cy); p.ellipse(w * cx, h * cy, w * rx, h * ry, 0, 0, Math.PI * 2); }); break;
    case 'wedgeRectCallout': case 'wedgeRoundRectCallout': case 'wedgeEllipseCallout': {
      const ax = w * (0.5 + A('adj1', -20833)), ay = h * (0.5 + A('adj2', 62500));
      if (prst === 'wedgeEllipseCallout') p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      else if (prst === 'wedgeRoundRectCallout' && p.roundRect) p.roundRect(0, 0, w, h, ss * 0.16667); else p.rect(0, 0, w, h);
      p.moveTo(w * 0.35, h * 0.9); p.lineTo(ax, ay); p.lineTo(w * 0.6, h * 0.9); p.closePath(); break; }
    case 'flowChartDocument': p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, h * 0.83); p.bezierCurveTo(w * 0.72, h * 0.7, w * 0.5, h * 1.08, 0, h * 0.94); p.closePath(); break;
    case 'can': { const r = Math.min(h * A('adj', 25000), h / 2) / 2; p.moveTo(0, r); p.ellipse(w / 2, r, w / 2, r, 0, Math.PI, 0); p.lineTo(w, h - r); p.ellipse(w / 2, h - r, w / 2, r, 0, 0, Math.PI); p.closePath(); break; }
    case 'snip1Rect': { const a = ss * A('adj', 16667); poliP(p, [[0, 0], [w - a, 0], [w, a], [w, h], [0, h]]); break; }
    case 'snip2SameRect': { const a = ss * A('adj1', 16667); poliP(p, [[a, 0], [w - a, 0], [w, a], [w, h], [0, h], [0, a]]); break; }
    case 'round1Rect': case 'round2SameRect': { const r = ss * A('adj', 16667); p.roundRect ? p.roundRect(0, 0, w, h, [r, prst === 'round2SameRect' ? r : 0, 0, 0]) : p.rect(0, 0, w, h); break; }
    case 'teardrop': p.moveTo(w / 2, 0); p.lineTo(w, 0); p.lineTo(w, h / 2); p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 1.5); p.closePath(); break;
    case 'blockArc': case 'arc': case 'chord': case 'pie': p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, Math.PI, 0); p.closePath(); break;
    default: p.rect(0, 0, w, h);
  }
  return p;
}
// forma libre (custGeom)
function caminoLibre(geo, w, h){
  const p = new Path2D(), lista = rutaX(geo, 'pathLst'); if (!lista) return { p, rellenar:true, linea:true };
  let rellenar = false, linea = false;
  for (const pa of hijosX(lista, 'path')){
    const pw = numX(pa.getAttribute('w'), w) || w, ph = numX(pa.getAttribute('h'), h) || h, sx = w / pw, sy = h / ph;
    if (pa.getAttribute('fill') !== 'none') rellenar = true;
    if (pa.getAttribute('stroke') !== '0' && pa.getAttribute('stroke') !== 'false') linea = true;
    let cx = 0, cy = 0;
    const pt = e => [numX(e.getAttribute('x')) * sx, numX(e.getAttribute('y')) * sy];
    for (const c of pa.children){
      const pts = hijosX(c, 'pt').map(pt);
      switch (c.localName){
        case 'moveTo': [cx, cy] = pts[0]; p.moveTo(cx, cy); break;
        case 'lnTo': [cx, cy] = pts[0]; p.lineTo(cx, cy); break;
        case 'cubicBezTo': p.bezierCurveTo(...pts[0], ...pts[1], ...pts[2]); [cx, cy] = pts[2]; break;
        case 'quadBezTo': p.quadraticCurveTo(...pts[0], ...pts[1]); [cx, cy] = pts[1]; break;
        case 'arcTo': {
          const wr = numX(c.getAttribute('wR')) * sx, hr = numX(c.getAttribute('hR')) * sy, st = numX(c.getAttribute('stAng')) / 60000 * Math.PI / 180, sw = numX(c.getAttribute('swAng')) / 60000 * Math.PI / 180;
          const ox = cx - wr * Math.cos(st), oy = cy - hr * Math.sin(st);
          p.ellipse(ox, oy, wr, hr, 0, st, st + sw, sw < 0);
          cx = ox + wr * Math.cos(st + sw); cy = oy + hr * Math.sin(st + sw); break; }
        case 'close': p.closePath(); break;
      }
    }
  }
  return { p, rellenar, linea };
}

/* ---------- estilos de texto ---------- */
function nivelPPr(lst, nivel){ return lst ? hijoX(lst, 'lvl' + (nivel + 1) + 'pPr') : null; }
function aplicarRPr(r, el, cx){
  if (!el) return;
  const a = k => el.getAttribute(k);
  if (a('sz')) r.sz = +a('sz') / 100;
  if (a('b') != null) r.b = a('b') === '1' || a('b') === 'true';
  if (a('i') != null) r.i = a('i') === '1' || a('i') === 'true';
  if (a('u') != null) r.u = a('u') !== 'none';
  if (a('strike') != null) r.tachado = a('strike') !== 'noStrike';
  if (a('cap') != null) r.cap = a('cap');
  if (a('baseline') != null) r.base = +a('baseline') / 100000;
  const f = hijoX(el, 'solidFill'); if (f){ const c = primerColorX(f, cx); if (c) r.color = c; }
  const g = hijoX(el, 'gradFill'); if (g && !f){ const gs = descX(g, 'gs'); const c = gs && primerColorX(gs, cx); if (c) r.color = c; }
  const lat = hijoX(el, 'latin'); if (lat && lat.getAttribute('typeface')) r.fuente = lat.getAttribute('typeface');
}
function aplicarPPr(p, el, cx){
  if (!el) return;
  const a = k => el.getAttribute(k);
  if (a('algn')) p.algn = a('algn');
  if (a('marL') != null) p.marL = +a('marL');
  if (a('indent') != null) p.indent = +a('indent');
  const esp = n => { const e = hijoX(el, n); if (!e) return undefined; const pct = hijoX(e, 'spcPct'), pts = hijoX(e, 'spcPts'); return pct ? { pct:+pct.getAttribute('val') / 100000 } : pts ? { pts:+pts.getAttribute('val') / 100 } : undefined; };
  const ls = esp('lnSpc'); if (ls) p.lnSpc = ls;
  const sb = esp('spcBef'); if (sb) p.spcBef = sb;
  const sa = esp('spcAft'); if (sa) p.spcAft = sa;
  if (hijoX(el, 'buNone')) p.bu = null;
  const bc = hijoX(el, 'buChar'); if (bc) p.bu = { car:bc.getAttribute('char') || '•' };
  const ba = hijoX(el, 'buAutoNum'); if (ba) p.bu = { auto:ba.getAttribute('type') || 'arabicPeriod', desde:numX(ba.getAttribute('startAt'), 1) };
  const bf = hijoX(el, 'buFont'); if (bf) p.buFuente = bf.getAttribute('typeface');
  const bcl = hijoX(el, 'buClr'); if (bcl){ const c = primerColorX(bcl, cx); if (c) p.buColor = c; }
  const bsz = hijoX(el, 'buSzPct'); if (bsz) p.buTam = +bsz.getAttribute('val') / 100000;
  const d = hijoX(el, 'defRPr'); if (d){ p.run = p.run || {}; aplicarRPr(p.run, d, cx); }
}

/* ---------- una diapositiva ---------- */
async function dibujarDiapositivaPPTX(P, ruta, numero){
  const sl = await P.xml(ruta), slR = await P.rels(ruta);
  const relL = Object.values(slR).find(r => r.tipo === 'slideLayout'), rutaL = relL && relL.ruta;
  const lay = rutaL && await P.xml(rutaL), layR = rutaL ? await P.rels(rutaL) : {};
  const relM = Object.values(layR).find(r => r.tipo === 'slideMaster'), rutaM = relM && relM.ruta;
  const mas = rutaM && await P.xml(rutaM);
  const tema = rutaM ? await temaDe(P, rutaM) : { colores:{}, fuentes:{ mayor:'Calibri', menor:'Calibri' } };
  const cm = mas && descX(mas.documentElement, 'clrMap'), clrMap = {};
  if (cm) for (const at of cm.attributes) clrMap[at.name] = at.value;
  const ov = descX(sl.documentElement, 'overrideClrMapping'); if (ov) for (const at of ov.attributes) clrMap[at.name] = at.value;
  const cx = { tema, clrMap, phClr:null };
  const k = ANCHO_DIAPO / P.ancho, W = ANCHO_DIAPO, H = Math.round(P.alto * k);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  const partes = [{ doc:sl, ruta }, { doc:lay, ruta:rutaL }, { doc:mas, ruta:rutaM }].filter(x => x.doc);

  /* fondo */
  for (const pt of partes){
    const bg = rutaX(pt.doc.documentElement, 'cSld', 'bg'); if (!bg) continue;
    const bgPr = hijoX(bg, 'bgPr'), bgRef = hijoX(bg, 'bgRef');
    if (bgPr) await rellenar(c, bgPr, new Path2D(`M0 0H${W}V${H}H0Z`), 0, 0, W, H, pt.ruta);
    else if (bgRef){ const col = primerColorX(bgRef, cx); if (col){ c.fillStyle = cssColor(col); c.fillRect(0, 0, W, H); } }
    break;
  }

  /* textos: estilos heredados */
  const txStyles = mas && descX(mas.documentElement, 'txStyles');
  const estiloDe = tipo => !txStyles ? null : hijoX(txStyles, ['title', 'ctrTitle'].includes(tipo) ? 'titleStyle' : ['body', 'subTitle', 'obj', ''].includes(tipo) ? 'bodyStyle' : 'otherStyle');
  const phDe = sp => { const nv = sp && (rutaX(sp, 'nvSpPr', 'nvPr') || rutaX(sp, 'nvPicPr', 'nvPr') || rutaX(sp, 'nvGraphicFramePr', 'nvPr')); return nv && hijoX(nv, 'ph'); };
  const buscarPh = (doc, ph, porTipo) => {
    if (!doc) return null;
    const tipo = ph.getAttribute('type') || 'body', idx = ph.getAttribute('idx');
    const todos = [...doc.getElementsByTagNameNS('*', 'sp')].map(s => [s, phDe(s)]).filter(x => x[1]);
    const mismo = (a, b) => a === b || (['title', 'ctrTitle'].includes(a) && ['title', 'ctrTitle'].includes(b)) || (['body', 'subTitle', 'obj'].includes(a) && ['body', 'subTitle', 'obj'].includes(b) && porTipo);
    let r = !porTipo && idx != null ? todos.find(([, p]) => p.getAttribute('idx') === idx) : null;
    if (!r) r = todos.find(([, p]) => (p.getAttribute('type') || 'body') === tipo);
    if (!r) r = todos.find(([, p]) => mismo(p.getAttribute('type') || 'body', tipo));
    return r ? r[0] : null;
  };

  const ctxTexto = { numero };
  /* recorrer formas */
  async function arbol(spTree, rutaParte, esPlantilla){
    for (const el of spTree.children){
      try {
        const n = el.localName;
        if (n === 'sp' || n === 'cxnSp'){
          const ph = phDe(el);
          if (esPlantilla && ph) continue;                  // los marcadores del patrón/diseño no se dibujan
          await forma(el, rutaParte, ph);
        } else if (n === 'pic'){ if (esPlantilla && phDe(el)) continue; await imagenX(el, rutaParte); }
        else if (n === 'grpSp') await grupo(el, rutaParte, esPlantilla);
        else if (n === 'graphicFrame') await marcoGrafico(el, rutaParte);
        else if (n === 'AlternateContent'){ const f = hijoX(el, 'Fallback') || hijoX(el, 'Choice'); if (f) await arbol(f, rutaParte, esPlantilla); }
      } catch (e) { console.warn('diapositiva', numero, e); }
    }
  }
  function xfrmDe(el){
    const x = el && (hijoX(el, 'xfrm'));
    if (!x) return null;
    const off = hijoX(x, 'off'), ext = hijoX(x, 'ext');
    if (!off || !ext) return null;
    return { x:numX(off.getAttribute('x')), y:numX(off.getAttribute('y')), w:numX(ext.getAttribute('cx')), h:numX(ext.getAttribute('cy')), rot:numX(x.getAttribute('rot')) / 60000, flipH:x.getAttribute('flipH') === '1', flipV:x.getAttribute('flipV') === '1' };
  }
  async function grupo(g, rutaParte, esPlantilla){
    const gp = hijoX(g, 'grpSpPr'), x = gp && hijoX(gp, 'xfrm');
    c.save();
    if (x){
      const off = hijoX(x, 'off'), ext = hijoX(x, 'ext'), cho = hijoX(x, 'chOff'), che = hijoX(x, 'chExt');
      const ox = numX(off && off.getAttribute('x')) * k, oy = numX(off && off.getAttribute('y')) * k, ew = numX(ext && ext.getAttribute('cx')) * k, eh = numX(ext && ext.getAttribute('cy')) * k;
      const cw = numX(che && che.getAttribute('cx'), 1) * k || 1, ch = numX(che && che.getAttribute('cy'), 1) * k || 1;
      const rot = numX(x.getAttribute('rot')) / 60000;
      c.translate(ox + ew / 2, oy + eh / 2); if (rot) c.rotate(rot * Math.PI / 180);
      c.scale(x.getAttribute('flipH') === '1' ? -1 : 1, x.getAttribute('flipV') === '1' ? -1 : 1);
      c.translate(-ew / 2, -eh / 2);
      c.scale(ew / cw || 1, eh / ch || 1);
      c.translate(-numX(cho && cho.getAttribute('x')) * k, -numX(cho && cho.getAttribute('y')) * k);
    }
    await arbol(g, rutaParte, esPlantilla);
    c.restore();
  }
  async function rellenar(ctx2, spPr, path, x, y, w, h, rutaParte, estiloFill){
    const sf = hijoX(spPr, 'solidFill'), gf = hijoX(spPr, 'gradFill'), bf = hijoX(spPr, 'blipFill'), nf = hijoX(spPr, 'noFill'), pf = hijoX(spPr, 'pattFill');
    if (nf) return;
    if (sf){ const col = primerColorX(sf, cx); if (col){ ctx2.fillStyle = cssColor(col); ctx2.fill(path, 'evenodd'); } return; }
    if (gf){
      const paradas = hijosX(rutaX(gf, 'gsLst'), 'gs').map(gs => [numX(gs.getAttribute('pos')) / 100000, primerColorX(gs, cx)]).filter(p => p[1]).sort((a, b) => a[0] - b[0]);
      if (paradas.length){
        let gr;
        const lin = hijoX(gf, 'lin');
        if (lin || !hijoX(gf, 'path')){
          const ang = (lin ? numX(lin.getAttribute('ang')) / 60000 : 90) * Math.PI / 180, cxm = x + w / 2, cym = y + h / 2, L = Math.abs(w * Math.cos(ang)) / 2 + Math.abs(h * Math.sin(ang)) / 2;
          gr = ctx2.createLinearGradient(cxm - Math.cos(ang) * L, cym - Math.sin(ang) * L, cxm + Math.cos(ang) * L, cym + Math.sin(ang) * L);
        } else gr = ctx2.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.hypot(w, h) / 2);
        paradas.forEach(([pos, col]) => gr.addColorStop(Math.max(0, Math.min(1, pos)), cssColor(col)));
        ctx2.fillStyle = gr; ctx2.fill(path, 'evenodd');
      }
      return;
    }
    if (pf){ const col = primerColorX(hijoX(pf, 'fgClr'), cx); if (col){ ctx2.fillStyle = cssColor(col); ctx2.fill(path, 'evenodd'); } return; }
    if (bf){
      const bl = hijoX(bf, 'blip'), id = bl && (bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || bl.getAttribute('r:embed'));
      const r = id && (await P.rels(rutaParte))[id], im = r && await P.imagen(r.ruta);
      if (im){ ctx2.save(); ctx2.clip(path); dibujarImagenRecortada(ctx2, im, hijoX(bf, 'srcRect'), x, y, w, h); ctx2.restore(); }
      return;
    }
    if (estiloFill){ ctx2.fillStyle = cssColor(estiloFill); ctx2.fill(path, 'evenodd'); }
  }
  function dibujarImagenRecortada(ctx2, im, sr, x, y, w, h){
    const iw = im.width, ih = im.height;
    let l = 0, t = 0, r = 0, b = 0;
    if (sr){ l = numX(sr.getAttribute('l')) / 100000; t = numX(sr.getAttribute('t')) / 100000; r = numX(sr.getAttribute('r')) / 100000; b = numX(sr.getAttribute('b')) / 100000; }
    const sx = iw * l, sy = ih * t, sw = Math.max(1, iw * (1 - l - r)), sh = Math.max(1, ih * (1 - t - b));
    ctx2.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  }
  function lineaDe(spPr, estiloLn){
    const ln = spPr && hijoX(spPr, 'ln');
    if (ln && hijoX(ln, 'noFill')) return null;
    let col = ln && primerColorX(hijoX(ln, 'solidFill'), cx);
    if (!col && ln && hijoX(ln, 'gradFill')){ const gs = descX(hijoX(ln, 'gradFill'), 'gs'); col = gs && primerColorX(gs, cx); }
    if (!col) col = estiloLn;
    if (!col) return null;
    const w = ln && ln.getAttribute('w') ? +ln.getAttribute('w') : 12700;
    const dash = ln && hijoX(ln, 'prstDash'), dv = dash && dash.getAttribute('val');
    return { col, w:Math.max(1, w * k), dash:dv && dv !== 'solid' ? (/dot/i.test(dv) ? [1, 2] : [4, 3]) : null,
      cabeza:ln && hijoX(ln, 'headEnd') && hijoX(ln, 'headEnd').getAttribute('type'), cola:ln && hijoX(ln, 'tailEnd') && hijoX(ln, 'tailEnd').getAttribute('type') };
  }
  function punta(x0, y0, x1, y1, ln){
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.max(8, ln.w * 3.5);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - L * Math.cos(a - 0.45), y1 - L * Math.sin(a - 0.45)); c.lineTo(x1 - L * Math.cos(a + 0.45), y1 - L * Math.sin(a + 0.45)); c.closePath();
    c.fillStyle = cssColor(ln.col); c.fill();
  }
  async function forma(sp, rutaParte, ph){
    const spPr = hijoX(sp, 'spPr');
    // marcador: posición y estilos heredados del diseño y del patrón
    let spL = null, spM = null;
    if (ph){ spL = buscarPh(lay, ph, false); spM = buscarPh(mas, ph, true); }
    const pos = xfrmDe(spPr) || xfrmDe(spL && hijoX(spL, 'spPr')) || xfrmDe(spM && hijoX(spM, 'spPr'));
    if (!pos) return;
    const x = pos.x * k, y = pos.y * k, w = pos.w * k, h = pos.h * k;
    const est = hijoX(sp, 'style');
    const refCol = n => { const r = est && hijoX(est, n); return r && numX(r.getAttribute('idx'), 0) > 0 ? primerColorX(r, cx) : null; };
    const estiloFill = refCol('fillRef'), estiloLn = refCol('lnRef');
    const fontRef = est && hijoX(est, 'fontRef'), colorFuente = fontRef ? primerColorX(fontRef, cx) : null;
    const geo = spPr && (hijoX(spPr, 'prstGeom') || hijoX(spPr, 'custGeom'));
    const prst = geo && geo.localName === 'prstGeom' ? geo.getAttribute('prst') : null;
    const esLinea = sp.localName === 'cxnSp' || ['line', 'straightConnector1', 'bentConnector2', 'bentConnector3', 'curvedConnector3'].includes(prst);
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (pos.rot) c.rotate(pos.rot * Math.PI / 180);
    c.save();
    c.scale(pos.flipH ? -1 : 1, pos.flipV ? -1 : 1);
    c.translate(-w / 2, -h / 2);
    if (esLinea){
      const ln = lineaDe(spPr, estiloLn);
      if (ln){
        c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.setLineDash(ln.dash ? ln.dash.map(d => d * ln.w) : []);
        c.beginPath(); c.moveTo(0, 0);
        if (prst === 'bentConnector3' || prst === 'bentConnector2'){ c.lineTo(w / 2, 0); c.lineTo(w / 2, h); c.lineTo(w, h); } else c.lineTo(w, h);
        c.stroke(); c.setLineDash([]);
        if (ln.cola && ln.cola !== 'none') punta(prst === 'bentConnector3' ? w / 2 : 0, prst === 'bentConnector3' ? h : 0, w, h, ln);
        if (ln.cabeza && ln.cabeza !== 'none') punta(prst === 'bentConnector3' ? w / 2 : w, prst === 'bentConnector3' ? 0 : h, 0, 0, ln);
      }
    } else if (spPr) {
      let path, conRelleno = true, conLinea = true;
      if (geo && geo.localName === 'custGeom'){ const r = caminoLibre(geo, w, h); path = r.p; conRelleno = r.rellenar; conLinea = r.linea; }
      else path = caminoForma(prst || 'rect', w, h, geo);
      // marcadores sin relleno propio: heredan del diseño/patrón
      const sprF = (hijoX(spPr, 'solidFill') || hijoX(spPr, 'gradFill') || hijoX(spPr, 'blipFill') || hijoX(spPr, 'noFill') || hijoX(spPr, 'pattFill')) ? spPr
        : [spL, spM].map(s => s && hijoX(s, 'spPr')).find(s => s && (hijoX(s, 'solidFill') || hijoX(s, 'gradFill') || hijoX(s, 'blipFill'))) || spPr;
      if (conRelleno) await rellenar(c, sprF, path, 0, 0, w, h, sprF === spPr ? rutaParte : (sprF === (spL && hijoX(spL, 'spPr')) ? rutaL : rutaM), estiloFill);
      if (conLinea){
        const ln = lineaDe(hijoX(spPr, 'ln') ? spPr : ([spL, spM].map(s => s && hijoX(s, 'spPr')).find(s => s && hijoX(s, 'ln')) || spPr), estiloLn);
        if (ln){ c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.setLineDash(ln.dash ? ln.dash.map(d => d * ln.w) : []); c.stroke(path); c.setLineDash([]); }
      }
    }
    c.restore();
    // texto (no se voltea con la forma)
    const tx = hijoX(sp, 'txBody');
    if (tx && descX(tx, 't')){
      const tipoPh = ph ? (ph.getAttribute('type') || 'body') : null;
      const cadena = [];
      if (P.estiloDef) cadena.push(P.estiloDef);
      const st = ph ? estiloDe(tipoPh) : estiloDe('otro');
      if (st) cadena.push(st);
      [spM, spL].forEach(s => { const l = s && rutaX(s, 'txBody', 'lstStyle'); if (l) cadena.push(l); });
      const bps = [spM, spL].map(s => s && rutaX(s, 'txBody', 'bodyPr')).filter(Boolean); bps.push(hijoX(tx, 'bodyPr'));
      dibujarTextoX(c, tx, cadena, bps, -w / 2, -h / 2, w, h, colorFuente, ph ? tipoPh : null);
    }
    c.restore();
  }
  async function imagenX(pic, rutaParte){
    const spPr = hijoX(pic, 'spPr'), pos = xfrmDe(spPr) || (phDe(pic) && xfrmDe(hijoX(buscarPh(lay, phDe(pic), false) || buscarPh(mas, phDe(pic), true), 'spPr')));
    if (!pos) return;
    const bf = hijoX(pic, 'blipFill'), bl = bf && hijoX(bf, 'blip');
    const id = bl && (bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || bl.getAttribute('r:embed'));
    const r = id && (await P.rels(rutaParte))[id], im = r && await P.imagen(r.ruta);
    const x = pos.x * k, y = pos.y * k, w = pos.w * k, h = pos.h * k;
    c.save(); c.translate(x + w / 2, y + h / 2); if (pos.rot) c.rotate(pos.rot * Math.PI / 180); c.scale(pos.flipH ? -1 : 1, pos.flipV ? -1 : 1); c.translate(-w / 2, -h / 2);
    const geo = spPr && hijoX(spPr, 'prstGeom'), path = geo && geo.getAttribute('prst') !== 'rect' ? caminoForma(geo.getAttribute('prst'), w, h, geo) : null;
    if (im){
      if (path){ c.save(); c.clip(path); }
      const alfa = bl && descX(bl, 'alphaModFix'); if (alfa) c.globalAlpha = numX(alfa.getAttribute('amt'), 100000) / 100000;
      dibujarImagenRecortada(c, im, hijoX(bf, 'srcRect'), 0, 0, w, h);
      c.globalAlpha = 1;
      if (path) c.restore();
    }
    const ln = lineaDe(spPr, null); if (ln){ c.strokeStyle = cssColor(ln.col); c.lineWidth = ln.w; c.stroke(path || new Path2D(`M0 0H${w}V${h}H0Z`)); }
    c.restore();
  }
  async function marcoGrafico(gf, rutaParte){
    const tbl = descX(gf, 'tbl'); if (!tbl) return;   // gráficas y SmartArt: no se dibujan
    const x0 = hijoX(gf, 'xfrm'), off = hijoX(x0, 'off');
    const X = numX(off && off.getAttribute('x')) * k, Y = numX(off && off.getAttribute('y')) * k;
    const cols = hijosX(rutaX(tbl, 'tblGrid'), 'gridCol').map(g => numX(g.getAttribute('w')) * k);
    const filas = hijosX(tbl, 'tr'), tp = hijoX(tbl, 'tblPr');
    const primera = tp && tp.getAttribute('firstRow') === '1', bandas = tp && tp.getAttribute('bandRow') === '1';
    const acento = { rgb:hexARgb(tema.colores.accent1 || '4472C4'), a:1 };
    const tinte = (f) => ({ rgb:acento.rgb.map(v => Math.round(v + (255 - v) * f)), a:1 });
    // alto real de cada fila: el mayor entre el indicado y lo que ocupa el texto
    let yy = Y;
    filas.forEach((tr, fi) => {
      const hFila = numX(tr.getAttribute('h')) * k;
      let xx = X, hMax = hFila;
      const celdas = hijosX(tr, 'tc');
      celdas.forEach((tc, ci) => { const tb = hijoX(tc, 'txBody'); if (tb){ const hh = medirTextoX(c, tb, [P.estiloDef, estiloDe('otro')].filter(Boolean), [hijoX(tb, 'bodyPr')], cols[ci] || 50); hMax = Math.max(hMax, hh); } });
      celdas.forEach((tc, ci) => {
        const w = cols[ci] || 50, tcPr = hijoX(tc, 'tcPr');
        if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1'){ xx += w; return; }
        const span = numX(tc.getAttribute('gridSpan'), 1); let wt = w; for (let s = 1; s < span; s++) wt += cols[ci + s] || 0;
        let fondo = null;
        if (tcPr && hijoX(tcPr, 'solidFill')) fondo = primerColorX(hijoX(tcPr, 'solidFill'), cx);
        else if (!(tcPr && hijoX(tcPr, 'noFill'))) fondo = primera && fi === 0 ? acento : bandas ? tinte((fi - (primera ? 1 : 0)) % 2 === 0 ? 0.6 : 0.8) : null;
        if (fondo){ c.fillStyle = cssColor(fondo); c.fillRect(xx, yy, wt, hMax); }
        c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, 12700 * k); c.strokeRect(xx, yy, wt, hMax);
        const tb = hijoX(tc, 'txBody');
        if (tb) dibujarTextoX(c, tb, [P.estiloDef, estiloDe('otro')].filter(Boolean), [hijoX(tb, 'bodyPr')], xx, yy, wt, hMax, primera && fi === 0 ? { rgb:[255, 255, 255], a:1 } : { rgb:[0, 0, 0], a:1 }, null, tcPr, primera && fi === 0);
        xx += w;
      });
      yy += hMax;
    });
  }

  /* --- párrafos → líneas --- */
  function prepararParrafos(tx, cadena, colorBase, propia, negritaBase){
    const out = [], cont = {};
    for (const p of hijosX(tx, 'p')){
      const pPr = hijoX(p, 'pPr'), nivel = numX(pPr && pPr.getAttribute('lvl'), 0);
      const pr = { algn:'l', marL:0, indent:0, bu:null, run:{ sz:18, color:colorBase || { rgb:[0, 0, 0], a:1 } } };
      if (negritaBase) pr.run.b = true;
      cadena.forEach(l => aplicarPPr(pr, nivelPPr(l, nivel), cx));
      if (colorBase) pr.run.color = colorBase;          // color de letra del estilo de la forma
      if (propia) aplicarPPr(pr, nivelPPr(propia, nivel), cx);
      aplicarPPr(pr, pPr, cx);
      const piezas = [];
      for (const r of p.children){
        if (r.localName === 'r' || r.localName === 'fld'){
          const rp = { ...pr.run }; aplicarRPr(rp, hijoX(r, 'rPr'), cx);
          let t = (hijoX(r, 't') || {}).textContent || '';
          if (r.localName === 'fld' && /slidenum/i.test(r.getAttribute('type') || '')) t = String(ctxTexto.numero);
          if (rp.cap === 'all') t = t.toUpperCase();
          piezas.push({ t, rp });
        } else if (r.localName === 'br') piezas.push({ br:true, rp:{ ...pr.run } });
      }
      const fin = { ...pr.run }; aplicarRPr(fin, hijoX(p, 'endParaRPr'), cx);
      // numeración automática
      let vineta = null;
      if (pr.bu && piezas.some(x => x.t && x.t.trim())){
        if (pr.bu.car) vineta = pr.bu.car;
        else if (pr.bu.auto){ const key = nivel; cont[key] = (cont[key] || pr.bu.desde - 1) + 1; vineta = numeroAuto(pr.bu.auto, cont[key]); }
      } else if (!pr.bu) for (const kk in cont) if (+kk >= nivel) delete cont[kk];
      out.push({ pr, piezas, fin, vineta });
    }
    return out;
  }
  function numeroAuto(tipo, n){
    const rom = v => { const t = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [a, r] of t) while (v >= a){ s += r; v -= a; } return s; };
    let base = /alpha/i.test(tipo) ? String.fromCharCode(96 + ((n - 1) % 26) + 1) : /roman/i.test(tipo) ? rom(n) : String(n);
    if (/UcPeriod|Uc/i.test(tipo) && !/Lc/.test(tipo)) base = base.toUpperCase();
    return /ParenBoth/.test(tipo) ? `(${base})` : /ParenR/.test(tipo) ? base + ')' : base + '.';
  }
  const fuenteCSS = (rp, tam) => {
    let f = rp.fuente || tema.fuentes.menor;
    if (f === '+mj-lt' || f === '+mj-ea') f = tema.fuentes.mayor; else if (f === '+mn-lt' || f === '+mn-ea') f = tema.fuentes.menor;
    return `${rp.i ? 'italic ' : ''}${rp.b ? 'bold ' : ''}${tam.toFixed(2)}px "${f}", Calibri, Carlito, "Segoe UI", Arial, sans-serif`;
  };
  // arma las líneas de un cuerpo de texto con el ancho dado; escala = reducción de autoajuste
  function maquetar(ctx2, parrafos, anchoUtil, escala, redLn, sinAjuste){
    const px = pt => pt * 12700 * k * escala;   // puntos → píxeles
    const lineas = [];
    let primero = true;
    for (const par of parrafos){
      const pr = par.pr, marL = (pr.marL || 0) * k, sangria = (pr.indent || 0) * k;
      const tamBase = px(pr.run.sz || 18);
      const antes = pr.spcBef ? (pr.spcBef.pts != null ? px(pr.spcBef.pts) : pr.spcBef.pct * tamBase) : 0;
      const despues = pr.spcAft ? (pr.spcAft.pts != null ? px(pr.spcAft.pts) : pr.spcAft.pct * tamBase) : 0;
      const factorLn = (pr.lnSpc && pr.lnSpc.pct != null ? pr.lnSpc.pct : 1) * (1 - redLn);
      const lnFija = pr.lnSpc && pr.lnSpc.pts != null ? px(pr.lnSpc.pts) : null;
      // palabras
      const tokens = [];
      for (const pz of par.piezas){
        if (pz.br){ tokens.push({ br:true, rp:pz.rp }); continue; }
        pz.t.split(/(\s+)/).forEach(t => { if (t) tokens.push({ t, rp:pz.rp }); });
      }
      // con viñeta: la viñeta va en marL+indent y el texto en marL (sangría francesa)
      let linea = { items:[], ancho:0, alto:0, x0:par.vineta ? marL : marL + sangria, par, primera:true, base:0 };
      const cerrar = () => {
        if (!linea.items.length) linea.alto = px(par.fin.sz || pr.run.sz || 18);
        const tamMax = linea.alto;
        linea.h = lnFija || tamMax * 1.2 * factorLn;
        linea.asc = tamMax * 0.92;
        lineas.push(linea);
      };
      const maxW = () => anchoUtil - linea.x0;
      for (const tk of tokens){
        if (tk.br){ cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false }; continue; }
        const tam = px(tk.rp.sz || 18) * (tk.rp.base ? 0.7 : 1);
        ctx2.font = fuenteCSS(tk.rp, tam);
        const wTk = ctx2.measureText(tk.t).width;
        const esEspacio = /^\s+$/.test(tk.t);
        if (!sinAjuste && !esEspacio && linea.items.length && linea.ancho + wTk > maxW() + 0.5){
          // quitar el espacio final
          while (linea.items.length && /^\s+$/.test(linea.items[linea.items.length - 1].t)){ linea.ancho -= linea.items.pop().w; }
          cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false };
        }
        if (esEspacio && !linea.items.length && !linea.primera) continue;
        // palabra más ancha que la caja: se parte por letras
        if (!sinAjuste && !esEspacio && wTk > maxW() && maxW() > tam){
          let trozo = '';
          for (const ch of tk.t){ const w2 = ctx2.measureText(trozo + ch).width; if (linea.ancho + w2 > maxW() && trozo){ linea.items.push({ t:trozo, rp:tk.rp, w:ctx2.measureText(trozo).width, tam }); linea.alto = Math.max(linea.alto, tam); cerrar(); linea = { items:[], ancho:0, alto:0, x0:marL, par, primera:false }; trozo = ch; } else trozo += ch; }
          if (trozo){ const w3 = ctx2.measureText(trozo).width; linea.items.push({ t:trozo, rp:tk.rp, w:w3, tam }); linea.ancho += w3; linea.alto = Math.max(linea.alto, tam); }
          continue;
        }
        linea.items.push({ t:tk.t, rp:tk.rp, w:wTk, tam }); linea.ancho += wTk; linea.alto = Math.max(linea.alto, tam);
      }
      while (linea.items.length && /^\s+$/.test(linea.items[linea.items.length - 1].t)){ linea.ancho -= linea.items.pop().w; }
      cerrar();
      // espacio antes/después: en la primera y última línea del párrafo
      const iPrim = lineas.findIndex(l => l.par === par), iUlt = lineas.length - 1;
      if (iPrim >= 0){ lineas[iPrim].antes = primero ? 0 : antes; lineas[iUlt].despues = despues; }
      if (iPrim >= 0) lineas[iPrim].vineta = par.vineta;
      primero = false;
    }
    const altoTotal = lineas.reduce((s, l) => s + (l.antes || 0) + l.h + (l.despues || 0), 0);
    return { lineas, altoTotal, px };
  }
  function insets(bps){
    const v = { l:91440, t:45720, r:91440, b:45720, anchor:'t', wrap:true, auto:null, escala:1, red:0 };
    for (const bp of bps){ if (!bp) continue;
      ['l', 't', 'r', 'b'].forEach(s => { const a = bp.getAttribute(s + 'Ins'); if (a != null) v[s] = +a; });
      if (bp.getAttribute('anchor')) v.anchor = bp.getAttribute('anchor');
      if (bp.getAttribute('wrap')) v.wrap = bp.getAttribute('wrap') !== 'none';
      const na = hijoX(bp, 'normAutofit'); if (na){ v.auto = 'norm'; v.escala = numX(na.getAttribute('fontScale'), 100000) / 100000; v.red = numX(na.getAttribute('lnSpcReduction'), 0) / 100000; }
      if (hijoX(bp, 'noAutofit')) v.auto = null;
      if (hijoX(bp, 'spAutoFit')) v.auto = 'forma';
    }
    return v;
  }
  function medirTextoX(ctx2, tx, cadena, bps, w){
    const ins = insets(bps), pars = prepararParrafos(tx, cadena, null, hijoX(tx, 'lstStyle'));
    const m = maquetar(ctx2, pars, w - (ins.l + ins.r) * k, ins.escala, ins.red, !ins.wrap);
    return m.altoTotal + (ins.t + ins.b) * k;
  }
  function dibujarTextoX(ctx2, tx, cadena, bps, x, y, w, h, colorBase, tipoPh, tcPr, negrita){
    const ins = insets(bps);
    if (tcPr){ ['L', 'R', 'T', 'B'].forEach(s => { const a = tcPr.getAttribute('mar' + s); if (a != null) ins[s.toLowerCase()] = +a; }); if (tcPr.getAttribute('anchor')) ins.anchor = tcPr.getAttribute('anchor'); }
    const pars = prepararParrafos(tx, cadena, colorBase, hijoX(tx, 'lstStyle'), negrita);
    const util = w - (ins.l + ins.r) * k, altoUtil = h - (ins.t + ins.b) * k;
    let esc = ins.escala, m = maquetar(ctx2, pars, util, esc, ins.red, !ins.wrap);
    // autoajuste: si no cabe, se achica (como hace PowerPoint)
    if (ins.auto === 'norm') while (m.altoTotal > altoUtil + 1 && esc > 0.35){ esc *= 0.92; m = maquetar(ctx2, pars, util, esc, ins.red, !ins.wrap); }
    let yy = y + ins.t * k;
    if (ins.anchor === 'ctr') yy = y + ins.t * k + (altoUtil - m.altoTotal) / 2;
    else if (ins.anchor === 'b') yy = y + h - ins.b * k - m.altoTotal;
    for (const ln of m.lineas){
      yy += ln.antes || 0;
      const base = yy + (ln.h - ln.alto * 1.2) / 2 + ln.asc + ln.alto * 0.08;
      const algn = ln.par.pr.algn;
      let xx = x + ins.l * k + ln.x0;
      const libre = util - ln.x0 - ln.ancho;
      if (algn === 'ctr') xx += libre / 2; else if (algn === 'r') xx += libre;
      if (ln.vineta && ln.primera !== false){
        const pr = ln.par.pr, rp0 = (ln.items[0] && ln.items[0].rp) || pr.run;
        const tamV = (ln.items[0] ? ln.items[0].tam : m.px(pr.run.sz || 18)) * (pr.buTam || 1);
        ctx2.font = fuenteCSS({ ...rp0, fuente:pr.buFuente && !/Wingdings|Symbol/i.test(pr.buFuente) ? pr.buFuente : rp0.fuente, b:false, i:false }, tamV);
        ctx2.fillStyle = cssColor(pr.buColor || rp0.color);
        let car = ln.vineta; if (/Wingdings/i.test(pr.buFuente || '') && car.length === 1) car = { '§':'■', 'Ø':'➢', 'ü':'✓', 'n':'■', 'q':'❑', 'v':'❖', 'l':'●' }[car] || '•';
        const xv = x + ins.l * k + (pr.marL || 0) * k + (pr.indent || 0) * k;
        ctx2.textBaseline = 'alphabetic'; ctx2.fillText(car, algn === 'l' || !algn ? xv : xx - tamV * 0.9, base);
      }
      for (const it of ln.items){
        ctx2.font = fuenteCSS(it.rp, it.tam); ctx2.fillStyle = cssColor(it.rp.color || colorBase || { rgb:[0, 0, 0], a:1 });
        ctx2.textBaseline = 'alphabetic';
        const dy = it.rp.base ? -it.rp.base * it.tam * 1.4 : 0;
        ctx2.fillText(it.t, xx, base + dy);
        if (it.rp.u && !/^\s+$/.test(it.t)){ ctx2.fillRect(xx, base + it.tam * 0.12, it.w, Math.max(1, it.tam / 16)); }
        if (it.rp.tachado){ ctx2.fillRect(xx, base - it.tam * 0.3, it.w, Math.max(1, it.tam / 16)); }
        xx += it.w;
      }
      yy += ln.h + (ln.despues || 0);
    }
  }

  // patrón → diseño → diapositiva
  const mostrarPatron = (d) => !d || rutaX(d.documentElement, 'cSld') && d.documentElement.getAttribute('showMasterSp') !== '0';
  if (mas && mostrarPatron(sl) && mostrarPatron(lay)) await arbol(rutaX(mas.documentElement, 'cSld', 'spTree'), rutaM, true);
  if (lay && mostrarPatron(sl)) await arbol(rutaX(lay.documentElement, 'cSld', 'spTree'), rutaL, true);
  await arbol(rutaX(sl.documentElement, 'cSld', 'spTree'), ruta, false);

  // notas del orador
  let notas = '';
  const relN = Object.values(slR).find(r => r.tipo === 'notesSlide');
  if (relN){
    const nd = await P.xml(relN.ruta);
    if (nd) for (const sp of nd.getElementsByTagNameNS('*', 'sp')){
      const ph = phDe(sp); if (!ph || ph.getAttribute('type') !== 'body') continue;
      notas = hijosX(hijoX(sp, 'txBody'), 'p').map(p => [...p.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join('')).join('\n').trim();
    }
  }
  return { lienzo, notas, oculta:sl.documentElement.getAttribute('show') === '0' };
}

/* ---------- entrada pública ---------- */
// devuelve [{ blob, notas, oculta, numero }] ; alAvanzar(hechas, total)
async function leerDiapositivas(file, alAvanzar = () => {}){
  const nombre = (file.name || '').toLowerCase();
  if (/\.pdf$/.test(nombre) || file.type === 'application/pdf') return leerPaginasPDF(file, alAvanzar);
  if (/\.ppt$/.test(nombre)) throw new Error('Ese es el formato viejo de PowerPoint (.ppt). Ábrelo en PowerPoint y guárdalo como .pptx (o como PDF) y vuelve a subirlo.');
  if (/\.key$/.test(nombre)) throw new Error('Los archivos de Keynote no se pueden abrir aquí. En Keynote: Archivo → Exportar a → PDF (o PowerPoint) y súbelo.');
  if (!/\.(pptx|ppsx|potx)$/.test(nombre)) throw new Error('Sube un PowerPoint (.pptx) o un PDF.');
  const P = await abrirPPTX(file), out = [];
  if (!P.rutas.length) throw new Error('El PowerPoint no tiene diapositivas');
  for (let i = 0; i < P.rutas.length; i++){
    alAvanzar(i, P.rutas.length);
    const r = await dibujarDiapositivaPPTX(P, P.rutas[i], i + 1);
    const blob = await new Promise(ok => r.lienzo.toBlob(ok, 'image/png'));
    out.push({ blob, notas:r.notas, oculta:r.oculta, numero:i + 1, w:r.lienzo.width, h:r.lienzo.height });
    await new Promise(ok => setTimeout(ok, 0));
  }
  alAvanzar(P.rutas.length, P.rutas.length);
  return out;
}
async function leerPaginasPDF(file, alAvanzar = () => {}){
  if (!window.pdfjsLib) await scriptUna(URL_PDFJS);
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL_PDFJS_W;
  const doc = await pdfjsLib.getDocument({ data:new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
  for (let i = 1; i <= doc.numPages; i++){
    alAvanzar(i - 1, doc.numPages);
    const pg = await doc.getPage(i), v0 = pg.getViewport({ scale:1 }), esc = ANCHO_DIAPO / Math.max(v0.width, v0.height) * (v0.width >= v0.height ? 1 : 1);
    const v = pg.getViewport({ scale:esc }), cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
    const cx2 = cv.getContext('2d'); cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext:cx2, viewport:v }).promise;
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    out.push({ blob, notas:'', oculta:false, numero:i, w:cv.width, h:cv.height });
  }
  alAvanzar(doc.numPages, doc.numPages);
  return out;
}
