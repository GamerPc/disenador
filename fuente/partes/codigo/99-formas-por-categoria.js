/* =========================================================
   FORMAS POR CATEGORÍA + BUSCADOR (v90)
   - El panel «Formas» se ordena en categorías (Básicas, Estrellas,
     Flechas, Nubes y globos, Símbolos, Decoración) con botones arriba.
   - Buscador: «nube», «globo», «flecha», «corazón», «palomita»…
     acepta sinónimos y palabras sin acento.
   - Se agregan formas nuevas: nube, globos de diálogo, pensamiento,
     rombo, óvalo, pentágono, octágono, flechas en 4 direcciones, etc.
   ========================================================= */
const normForma = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function caminoPoligono(pts){ return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z'; }
function caminoEstrella(n, R, r, giro = 0){
  const pts = [];
  for (let i = 0; i < n * 2; i++){ const rad = i % 2 ? r : R, a = Math.PI / n * i - Math.PI / 2 + giro; pts.push([50 + rad * Math.cos(a), 50 + rad * Math.sin(a)]); }
  return caminoPoligono(pts);
}
function caminoRegular(n, giro = 0){
  const pts = [];
  for (let i = 0; i < n; i++){ const a = 2 * Math.PI / n * i - Math.PI / 2 + giro; pts.push([50 + 50 * Math.cos(a), 50 + 50 * Math.sin(a)]); }
  return caminoPoligono(pts);
}
const circuloCamino = (cx, cy, r) => `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
const FLECHA_PTS = [[0,30],[58,30],[58,5],[100,50],[58,95],[58,70],[0,70]];
const flechaHacia = f => caminoPoligono(FLECHA_PTS.map(f));
const caminoFlor = (() => {
  let d = '';
  for (let i = 0; i < 5; i++){ const a = 2 * Math.PI / 5 * i - Math.PI / 2; d += circuloCamino(50 + 29 * Math.cos(a), 50 + 29 * Math.sin(a), 21) + ' '; }
  return d + circuloCamino(50, 50, 20);
})();

/* Cada forma: [tipo, nombre, palabras para buscar, camino SVG 0–100 | null si ya existe, opciones] */
const CATEGORIAS_FORMA = [
  { id:'basicas', n:'Básicas', formas:[
    ['rect','Cuadrado','cuadro rectangulo caja', 'M5 5 H95 V95 H5 Z'],
    ['redondo','Cuadro redondeado','rectangulo esquinas redondas boton tarjeta', 'M25 5 H75 A20 20 0 0 1 95 25 V75 A20 20 0 0 1 75 95 H25 A20 20 0 0 1 5 75 V25 A20 20 0 0 1 25 5 Z'],
    ['circulo','Círculo','circulo redondo bola punto', circuloCamino(50, 50, 45)],
    ['ovalo','Óvalo','ovalo elipse huevo', 'M0 50 A50 32 0 1 0 100 50 A50 32 0 1 0 0 50 Z', { nuevo:true, forma:'elipse', ancho:380 }],
    ['triangulo','Triángulo','triangulo piramide', 'M50 6 L95 92 L5 92 Z'],
    ['trianguloRect','Triángulo recto','triangulo rectangulo escuadra esquina', 'M5 5 L5 95 L95 95 Z', { nuevo:true }],
    ['rombo','Rombo','rombo diamante decision', 'M50 0 L100 50 L50 100 L0 50 Z', { nuevo:true, forma:'rombo' }],
    ['pentagono','Pentágono','pentagono cinco lados', caminoRegular(5), { nuevo:true }],
    ['hexagono','Hexágono','hexagono seis lados panal', caminoRegular(6)],
    ['octagono','Octágono','octagono ocho lados alto stop', caminoRegular(8, Math.PI / 8), { nuevo:true }],
    ['trapecio','Trapecio','trapecio', 'M22 18 L78 18 L100 82 L0 82 Z', { nuevo:true }],
    ['paralelogramo','Paralelogramo','paralelogramo inclinado datos', 'M26 18 L100 18 L74 82 L0 82 Z', { nuevo:true, forma:'paralelo' }],
    ['pildora','Píldora','pildora capsula boton redondo', 'M28 22 H72 A28 28 0 0 1 72 78 H28 A28 28 0 0 1 28 22 Z', { nuevo:true, ancho:380 }],
    ['anillo','Anillo','anillo aro circulo vacio dona contorno', null, { icono:'<circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" stroke-width="14"/>' }],
    ['marco','Marco cuadrado','marco cuadro vacio contorno borde', 'M2 2 H98 V98 H2 Z M16 16 V84 H84 V16 Z', { nuevo:true, evenodd:true }],
    ['semicirculo','Semicírculo','semicirculo medio circulo mitad', 'M5 75 A45 45 0 0 1 95 75 Z'],
    ['cuarto','Cuarto de círculo','cuarto circulo esquina pastel', 'M5 5 A90 90 0 0 1 95 95 L5 95 Z', { nuevo:true }],
    ['arco','Arco','arco puerta medio anillo', 'M0 90 A50 50 0 0 1 100 90 L76 90 A26 26 0 0 0 24 90 Z', { nuevo:true }],
    ['cruz','Cruz / más','cruz mas suma signo agregar', 'M36 4 H64 V36 H96 V64 H64 V96 H36 V64 H4 V36 H36 Z', { nuevo:true }],
    ['linea','Línea','linea raya separador', null, { icono:'<rect x="5" y="45" width="90" height="10" rx="5"/>' }]
  ]},
  { id:'estrellas', n:'Estrellas', formas:[
    ['estrella','Estrella','estrella cinco puntas favorito', caminoEstrella(5, 50, 21)],
    ['estrella4','Estrella de 4 puntas','estrella cuatro puntas brillo', caminoEstrella(4, 50, 16), { nuevo:true }],
    ['estrella6','Estrella de 6 puntas','estrella seis puntas', caminoEstrella(6, 50, 28), { nuevo:true }],
    ['estrella8','Estrella de 8 puntas','estrella ocho puntas rosa vientos', caminoEstrella(8, 50, 30), { nuevo:true }],
    ['destello','Destello','destello brillo chispa magia sparkle', 'M50 0 C54 38 62 46 100 50 C62 54 54 62 50 100 C46 62 38 54 0 50 C38 46 46 38 50 0 Z', { nuevo:true }],
    ['explosion','Explosión','explosion estallido oferta promo boom', caminoEstrella(12, 50, 36), { nuevo:true }],
    ['sol','Sol','sol rayos verano dia', caminoEstrella(16, 50, 40), { nuevo:true }],
    ['insignia','Sello','sello insignia medalla etiqueta garantia', null, { icono:'<polygon points="50,5 60,16 76,13 79,28 94,34 87,48 96,62 82,70 83,86 67,86 58,98 50,90 42,98 33,86 17,86 18,70 4,62 13,48 6,34 21,28 24,13 40,16"/>' }]
  ]},
  { id:'flechas', n:'Flechas', formas:[
    ['flecha','Flecha derecha','flecha derecha siguiente', flechaHacia(p => p)],
    ['flechaIzq','Flecha izquierda','flecha izquierda atras regresar', flechaHacia(([x, y]) => [100 - x, y]), { nuevo:true }],
    ['flechaArriba','Flecha arriba','flecha arriba subir', flechaHacia(([x, y]) => [y, 100 - x]), { nuevo:true, ancho:240 }],
    ['flechaAbajo','Flecha abajo','flecha abajo bajar', flechaHacia(([x, y]) => [100 - y, x]), { nuevo:true, ancho:240 }],
    ['flechaDoble','Flecha doble','flecha doble ida vuelta intercambio', 'M0 50 L26 16 L26 35 L74 35 L74 16 L100 50 L74 84 L74 65 L26 65 L26 84 Z', { nuevo:true, ancho:380 }],
    ['flechaCurva','Flecha curva','flecha curva vuelta girar', 'M8 92 C8 46 34 26 68 26 L68 6 L100 38 L68 70 L68 50 C46 50 32 64 32 92 Z', { nuevo:true }],
    ['chevron','Chevrón','chevron paso proceso etapa', 'M0 10 L66 10 L100 50 L66 90 L0 90 L34 50 Z', { nuevo:true }],
    ['etiquetaFlecha','Flecha etiqueta','pentagono flecha etiqueta paso', 'M0 15 L74 15 L100 50 L74 85 L0 85 Z', { nuevo:true, ancho:380 }]
  ]},
  { id:'globos', n:'Nubes y globos', formas:[
    ['nube','Nube','nube cielo clima idea', 'M25 84 C11 84 2 74 2 62 C2 50 11 42 22 42 C23 26 35 15 50 15 C63 15 73 23 77 34 C90 35 98 46 98 59 C98 73 88 84 75 84 Z', { nuevo:true, forma:'nube', ancho:360 }],
    ['globo','Globo de diálogo','globo dialogo texto chat comic mensaje burbuja hablar', 'M12 6 H88 C95 6 99 10 99 17 V58 C99 65 95 70 88 70 H42 L20 94 L25 70 H12 C5 70 1 65 1 58 V17 C1 10 5 6 12 6 Z', { nuevo:true, ancho:360 }],
    ['globoOval','Globo redondo','globo dialogo ovalado chat comic mensaje burbuja hablar', 'M50 5 C78 5 99 21 99 42 C99 63 78 79 50 79 C45 79 41 78 37 77 L14 95 L21 71 C9 64 1 54 1 42 C1 21 22 5 50 5 Z', { nuevo:true, forma:'elipse', ancho:360 }],
    ['pensamiento','Globo de pensamiento','globo pensamiento pensar idea nube comic burbuja', 'M30 70 C16 70 6 61 6 50 C6 40 14 33 24 33 C26 20 37 10 51 10 C63 10 72 17 76 27 C88 28 96 37 96 48 C96 60 86 70 74 70 Z ' + circuloCamino(22, 82, 7) + ' ' + circuloCamino(9, 94, 4), { nuevo:true, forma:'nube', ancho:360 }],
    ['grito','Grito','grito explosion comic boom wow globo', caminoPoligono([[50,2],[60,24],[84,8],[78,34],[100,38],[82,54],[98,74],[72,72],[70,98],[52,80],[30,98],[30,72],[4,78],[18,56],[0,38],[24,34],[18,8],[42,24]]), { nuevo:true }]
  ]},
  { id:'simbolos', n:'Símbolos', formas:[
    ['corazon','Corazón','corazon amor like', 'M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C40 8 47 14 50 22 C53 14 60 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88 Z'],
    ['check','Palomita','palomita check listo correcto bien aprobado', 'M6 52 L20 38 L40 58 L80 16 L94 30 L40 86 Z', { nuevo:true }],
    ['tache','Tache','tache x equis error mal cerrar', 'M20 6 L50 36 L80 6 L94 20 L64 50 L94 80 L80 94 L50 64 L20 94 L6 80 L36 50 L6 20 Z', { nuevo:true }],
    ['rayo','Rayo','rayo energia electricidad tormenta', 'M60 0 L14 56 L44 56 L34 100 L86 40 L56 40 Z', { nuevo:true, ancho:240 }],
    ['luna','Luna','luna noche media luna', 'M62 4 A47 47 0 1 0 96 74 A38 38 0 0 1 62 4 Z', { nuevo:true }],
    ['gota','Gota','gota agua lluvia', null, { icono:'<path d="M50 5 C64 28 80 44 80 62 C80 80 67 94 50 94 C33 94 20 80 20 62 C20 44 36 28 50 5 Z"/>' }],
    ['hoja','Hoja','hoja planta naturaleza ecologia', 'M5 95 C5 40 40 5 95 5 C95 60 60 95 5 95 Z', { nuevo:true }],
    ['flor','Flor','flor primavera naturaleza', caminoFlor, { nuevo:true }],
    ['pin','Ubicación','ubicacion pin mapa lugar marcador gps', 'M50 2 C72 2 88 18 88 40 C88 64 50 98 50 98 C50 98 12 64 12 40 C12 18 28 2 50 2 Z ' + circuloCamino(50, 40, 15), { nuevo:true, evenodd:true, ancho:260 }],
    ['escudo','Escudo','escudo proteccion seguridad', null, { icono:'<path d="M50 4 L92 18 C92 58 78 84 50 98 C22 84 8 58 8 18 Z"/>' }]
  ]},
  { id:'deco', n:'Decoración', formas:[
    ['cinta','Cinta','cinta banner listón titulo', 'M0 22 H100 L88 50 L100 78 H0 L12 50 Z', { nuevo:true, ancho:420 }],
    ['banderin','Banderín','banderin separador marcador bandera', 'M14 0 H86 V100 L50 74 L14 100 Z', { nuevo:true, ancho:220 }],
    ['onda','Onda','onda ola agua fondo', null, { icono:'<path d="M0 40 C15 20 30 60 50 40 C70 20 85 60 100 40 L100 90 L0 90 Z"/>' }],
    ['esquina','Esquina en curva','esquina curva tarjeta fondo', null, { icono:'<path d="M10 90 C30 60 60 50 90 10 L90 90 Z"/>' }],
    ['mancha','Mancha','mancha organica blob fondo', null, { icono:'<path d="M50 10 C75 8 93 30 92 52 C90 78 68 94 46 92 C22 90 8 70 9 50 C10 28 28 12 50 10 Z"/>' }],
    ['rayas','Rayas','rayas lineas textura patron', null, { icono:'<path d="M10 90 L30 10 M40 90 L60 10 M70 90 L90 10" stroke="currentColor" stroke-width="12" fill="none"/>' }],
    ['puntos','Puntos','puntos lunares textura patron', null, { icono:[20, 50, 80].flatMap(y => [20, 50, 80].map(x => `<circle cx="${x}" cy="${y}" r="9"/>`)).join('') }]
  ]}
];
const FORMAS_NUEVAS = {};
CATEGORIAS_FORMA.forEach(c => c.formas.forEach(([tipo, nombre, , d, op]) => { if (op && op.nuevo) FORMAS_NUEVAS[tipo] = { nombre, d, ...op }; }));

{
  const antes = agregarForma;
  agregarForma = function(tipo){
    const def = FORMAS_NUEVAS[tipo];
    if (!def) return antes.apply(this, arguments);
    const k = s(), color = $('colorForma').value;
    const o = new fabric.Path(def.d, { left:W/2, top:H/2, originX:'center', originY:'center', fill:color, strokeWidth:0, stroke:null, fillRule: def.evenodd ? 'evenodd' : 'nonzero' });
    o.scaleToWidth((def.ancho || 320) * k);
    o.setPositionByOrigin(new fabric.Point(W/2, H/2), 'center', 'center');
    if (def.forma) o.forma = def.forma;
    return agregar(o, def.nombre);
  };
}

function armarPanelFormas(){
  const panel = $('tFormas'), viejo = panel && panel.querySelector('.grid');
  if (!viejo || $('formasCat')) return;
  const cont = document.createElement('div'); cont.id = 'formasCat';
  cont.innerHTML = `
    <div class="fcBuscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      <input type="search" id="buscarForma" placeholder="Busca: nube, globo, flecha…" aria-label="Buscar forma" autocomplete="off">
      <button type="button" id="fcLimpiar" aria-label="Borrar búsqueda" hidden>×</button></div>
    <div class="fcChips" role="tablist" aria-label="Categorías de formas">
      <button type="button" class="fcChip activo" data-c="" role="tab" aria-selected="true">Todas</button>
      ${CATEGORIAS_FORMA.map(c => `<button type="button" class="fcChip" data-c="${c.id}" role="tab" aria-selected="false">${c.n}</button>`).join('')}
    </div>
    ${CATEGORIAS_FORMA.map(c => `<section class="fcSec" data-c="${c.id}"><h4>${c.n}</h4><div class="grid">${c.formas.map(([tipo, nombre, palabras, d, op]) =>
      `<button type="button" class="forma" data-t="${tipo}" data-n="${normForma(nombre + ' ' + palabras + ' ' + c.n)}" title="${nombre}" aria-label="${nombre}"><svg viewBox="0 0 100 100" aria-hidden="true">${op && op.icono ? op.icono : `<path d="${d}"${op && op.evenodd ? ' fill-rule="evenodd"' : ''}/>`}</svg><span class="fcNom">${nombre}</span></button>`).join('')}</div></section>`).join('')}
    <div class="fcVacio" id="fcVacio" hidden><p>No encontré esa forma.</p><button type="button" class="btnS" id="fcEnIconos">Buscarla en íconos</button></div>`;
  viejo.replaceWith(cont);
  cont.addEventListener('click', e => {
    const b = e.target.closest('.forma[data-t]'); if (b) return agregarForma(b.dataset.t);
    const ch = e.target.closest('.fcChip'); if (ch) { cont.querySelectorAll('.fcChip').forEach(x => { x.classList.toggle('activo', x === ch); x.setAttribute('aria-selected', x === ch); }); filtrarFormas(); }
  });
  const inp = $('buscarForma');
  inp.addEventListener('input', filtrarFormas);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter'){ const b = cont.querySelector('.forma[data-t]:not([hidden])'); if (b) b.click(); } if (e.key === 'Escape' && inp.value){ e.stopPropagation(); inp.value = ''; filtrarFormas(); } });
  $('fcLimpiar').onclick = () => { inp.value = ''; filtrarFormas(); inp.focus(); };
  $('fcEnIconos').onclick = () => {
    const bi = $('buscarIcono'); if (!bi) return;
    bi.value = inp.value; bi.dispatchEvent(new Event('input', { bubbles:true }));
    bi.scrollIntoView({ behavior:'smooth', block:'start' }); bi.focus();
  };
}
function filtrarFormas(){
  const cont = $('formasCat'); if (!cont) return;
  const q = normForma($('buscarForma').value.trim()), palabras = q.split(/\s+/).filter(Boolean);
  const cat = (cont.querySelector('.fcChip.activo') || {}).dataset?.c || '';
  $('fcLimpiar').hidden = !q;
  let total = 0;
  cont.querySelectorAll('.fcSec').forEach(sec => {
    const enCat = q || !cat || sec.dataset.c === cat;
    let n = 0;
    sec.querySelectorAll('.forma').forEach(b => {
      const ok = enCat && palabras.every(p => b.dataset.n.includes(p) || b.dataset.n.split(' ').some(w => w.startsWith(p.slice(0, Math.max(3, p.length - 1)))));
      b.hidden = !ok; if (ok) n++;
    });
    sec.hidden = !n; total += n;
  });
  cont.classList.toggle('buscando', !!q);
  $('fcVacio').hidden = total > 0;
}
armarPanelFormas();
