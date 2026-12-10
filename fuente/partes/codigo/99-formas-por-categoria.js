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

/* ---- ayudantes para las formas nuevas (v95) ---- */
// nube de "bolitas": arcos hacia afuera entre puntos dados en orden (sentido del reloj)
function caminoNube(pts, fondoRecto){
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  const n = fondoRecto ? pts.length - 1 : pts.length;
  for (let i = 0; i < n; i++){
    const a = pts[i], b = pts[(i + 1) % pts.length], r = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    d += ` A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return d + ' Z';
}
const puntosOvalo = (cx, cy, rx, ry, n, giro = 0) => Array.from({ length:n }, (_, i) => { const a = 2 * Math.PI * i / n - Math.PI / 2 + giro; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const ovaloCamino = (cx, cy, rx, ry) => `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
const huecoCirculo = (cx, cy, r) => `M${cx - r} ${cy} A${r} ${r} 0 1 1 ${cx + r} ${cy} A${r} ${r} 0 1 1 ${cx - r} ${cy} Z`;   // al revés: hace hueco
function estrellaEn(cx, cy, n, R, r){ const pts = []; for (let i = 0; i < n * 2; i++){ const rad = i % 2 ? r : R, a = Math.PI / n * i - Math.PI / 2; pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); } return caminoPoligono(pts); }
function destelloEn(cx, cy, R){ const k = R / 50, P = (x, y) => `${(cx + x * k).toFixed(1)} ${(cy + y * k).toFixed(1)}`;
  return `M${P(0,-50)} C${P(4,-12)} ${P(12,-4)} ${P(50,0)} C${P(12,4)} ${P(4,12)} ${P(0,50)} C${P(-4,12)} ${P(-12,4)} ${P(-50,0)} C${P(-12,-4)} ${P(-4,-12)} ${P(0,-50)} Z`; }
const gotaEn = (x, y) => `M${x} ${y} C${x + 4} ${y + 8} ${x + 6} ${y + 12} ${x + 6} ${y + 15} A6 6 0 0 1 ${x - 6} ${y + 15} C${x - 6} ${y + 12} ${x - 4} ${y + 8} ${x} ${y} Z`;
const girarPts = (pts, grados, k = 1) => { const a = grados * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); return pts.map(([x, y]) => [50 + ((x - 50) * c - (y - 50) * sn) * k, 50 + ((x - 50) * sn + (y - 50) * c) * k]); };
const NUBE_LLUVIA = caminoNube([[10,58],[14,34],[40,18],[70,22],[90,42],[88,58]], true);
const FLECHA_DOBLE_PTS = [[0,50],[26,16],[26,35],[74,35],[74,16],[100,50],[74,84],[74,65],[26,65],[26,84]];
const ondaBanda = (() => { const top = [], bot = []; for (let i = 0; i <= 40; i++){ const x = i * 2.5, y = Math.sin(i / 40 * Math.PI * 4) * 12; top.push([x, 42 + y]); bot.unshift([x, 58 + y]); } return caminoPoligono(top.concat(bot)); })();
const zigzagBanda = (() => { const top = [], bot = []; for (let i = 0; i <= 8; i++){ const x = i * 12.5, y = i % 2 ? 30 : 52; top.push([x, y]); bot.unshift([x, y + 18]); } return caminoPoligono(top.concat(bot)); })();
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

    ['trianguloInv','Triángulo invertido','triangulo invertido abajo embudo', 'M5 8 L95 8 L50 94 Z', { nuevo:true }],
    ['heptagono','Heptágono','heptagono siete lados', caminoRegular(7), { nuevo:true }],
    ['decagono','Decágono','decagono diez lados', caminoRegular(10), { nuevo:true }],
    ['esquinasCortadas','Esquinas cortadas','esquinas cortadas octagono rectangulo placa', 'M20 5 H80 L95 20 V80 L80 95 H20 L5 80 V20 Z', { nuevo:true }],
    ['notaDoblada','Hoja doblada','hoja nota esquina doblada papel documento', 'M5 5 H95 V70 L70 95 H5 Z', { nuevo:true }],
    ['cilindro','Cilindro','cilindro base de datos tubo lata', 'M5 18 A45 13 0 0 1 95 18 V82 A45 13 0 0 1 5 82 Z', { nuevo:true, ancho:260 }],
    ['boleto','Boleto','boleto ticket cupon entrada vale', 'M5 15 H95 V40 A10 10 0 0 0 95 60 V85 H5 V60 A10 10 0 0 0 5 40 Z', { nuevo:true, ancho:380 }],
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
    ['insignia','Sello','sello insignia medalla etiqueta garantia', null, { icono:'<polygon points="50,5 60,16 76,13 79,28 94,34 87,48 96,62 82,70 83,86 67,86 58,98 50,90 42,98 33,86 17,86 18,70 4,62 13,48 6,34 21,28 24,13 40,16"/>' }],

    ['estrella7','Estrella de 7 puntas','estrella siete puntas', caminoEstrella(7, 50, 24), { nuevo:true }],
    ['estrella10','Estrella de 10 puntas','estrella diez puntas', caminoEstrella(10, 50, 32), { nuevo:true }],
    ['estrellaDelgada','Estrella delgada','estrella delgada fina picos', caminoEstrella(5, 50, 12), { nuevo:true }],
    ['estrellaFugaz','Estrella fugaz','estrella fugaz deseo cometa', estrellaEn(68, 32, 5, 30, 13) + ' M60 26 L6 84 L16 94 L74 42 Z', { nuevo:true }],
    ['chispas','Chispas','chispas destellos brillos magia sparkle', destelloEn(36, 58, 36) + ' ' + destelloEn(78, 24, 20) + ' ' + destelloEn(82, 80, 14), { nuevo:true }],
    ['selloOndulado','Sello ondulado','sello ondulado insignia etiqueta premio', caminoNube(puntosOvalo(50, 50, 44, 44, 18)), { nuevo:true }]
  ]},
  { id:'flechas', n:'Flechas', formas:[
    ['flecha','Flecha derecha','flecha derecha siguiente', flechaHacia(p => p)],
    ['flechaIzq','Flecha izquierda','flecha izquierda atras regresar', flechaHacia(([x, y]) => [100 - x, y]), { nuevo:true }],
    ['flechaArriba','Flecha arriba','flecha arriba subir', flechaHacia(([x, y]) => [y, 100 - x]), { nuevo:true, ancho:240 }],
    ['flechaAbajo','Flecha abajo','flecha abajo bajar', flechaHacia(([x, y]) => [100 - y, x]), { nuevo:true, ancho:240 }],
    ['flechaDoble','Flecha doble','flecha doble ida vuelta intercambio', 'M0 50 L26 16 L26 35 L74 35 L74 16 L100 50 L74 84 L74 65 L26 65 L26 84 Z', { nuevo:true, ancho:380 }],
    ['flechaCurva','Flecha curva','flecha curva vuelta girar', 'M8 92 C8 46 34 26 68 26 L68 6 L100 38 L68 70 L68 50 C46 50 32 64 32 92 Z', { nuevo:true }],
    ['chevron','Chevrón','chevron paso proceso etapa', 'M0 10 L66 10 L100 50 L66 90 L0 90 L34 50 Z', { nuevo:true }],
    ['etiquetaFlecha','Flecha etiqueta','pentagono flecha etiqueta paso', 'M0 15 L74 15 L100 50 L74 85 L0 85 Z', { nuevo:true, ancho:380 }],

    ['flechaDelgada','Flecha delgada','flecha delgada fina', caminoPoligono([[0,44],[70,44],[70,28],[100,50],[70,72],[70,56],[0,56]]), { nuevo:true, ancho:380 }],
    ['flechaMuesca','Flecha con muesca','flecha muesca cola', caminoPoligono([[0,30],[58,30],[58,5],[100,50],[58,95],[58,70],[0,70],[16,50]]), { nuevo:true }],
    ['flechaDiagonal','Flecha diagonal','flecha diagonal subir crecer', flechaHacia(([x, y]) => girarPts([[x, y]], -45, 0.85)[0]), { nuevo:true }],
    ['flechaVertDoble','Flecha arriba y abajo','flecha doble vertical arriba abajo', caminoPoligono(FLECHA_DOBLE_PTS.map(([x, y]) => [y, x])), { nuevo:true, ancho:200 }],
    ['flechas4','Flechas en cruz','flechas cuatro direcciones mover cruz', caminoPoligono([[50,0],[66,18],[56,18],[56,44],[82,44],[82,34],[100,50],[82,66],[82,56],[56,56],[56,82],[66,82],[50,100],[34,82],[44,82],[44,56],[18,56],[18,66],[0,50],[18,34],[18,44],[44,44],[44,18],[34,18]]), { nuevo:true }],
    ['flechaU','Flecha en U','flecha u vuelta regresar retorno', 'M20 95 V45 A30 30 0 0 1 80 45 V60 L95 60 L70 92 L45 60 L60 60 V45 A10 10 0 0 0 40 45 V95 Z', { nuevo:true, ancho:260 }],
    ['flechaCircular','Flecha circular','flecha circular recargar ciclo repetir girar', 'M50 12 A40 40 0 1 1 10 52 L2 52 L18 28 L34 52 L26 52 A24 24 0 1 0 50 28 Z', { nuevo:true }],
    ['chevronDoble','Chevrón doble','chevron doble adelantar avanzar', 'M0 10 L36 10 L60 50 L36 90 L0 90 L24 50 Z M40 10 L76 10 L100 50 L76 90 L40 90 L64 50 Z', { nuevo:true }]
  ]},
  { id:'globos', n:'Nubes y globos', formas:[
    ['nube','Nube','nube cielo clima idea', 'M25 84 C11 84 2 74 2 62 C2 50 11 42 22 42 C23 26 35 15 50 15 C63 15 73 23 77 34 C90 35 98 46 98 59 C98 73 88 84 75 84 Z', { nuevo:true, forma:'nube', ancho:360 }],
    ['globo','Globo de diálogo','globo dialogo texto chat comic mensaje burbuja hablar', 'M12 6 H88 C95 6 99 10 99 17 V58 C99 65 95 70 88 70 H42 L20 94 L25 70 H12 C5 70 1 65 1 58 V17 C1 10 5 6 12 6 Z', { nuevo:true, ancho:360 }],
    ['globoOval','Globo redondo','globo dialogo ovalado chat comic mensaje burbuja hablar', 'M50 5 C78 5 99 21 99 42 C99 63 78 79 50 79 C45 79 41 78 37 77 L14 95 L21 71 C9 64 1 54 1 42 C1 21 22 5 50 5 Z', { nuevo:true, forma:'elipse', ancho:360 }],
    ['pensamiento','Globo de pensamiento','globo pensamiento pensar idea nube comic burbuja', 'M30 70 C16 70 6 61 6 50 C6 40 14 33 24 33 C26 20 37 10 51 10 C63 10 72 17 76 27 C88 28 96 37 96 48 C96 60 86 70 74 70 Z ' + circuloCamino(22, 82, 7) + ' ' + circuloCamino(9, 94, 4), { nuevo:true, forma:'nube', ancho:360 }],
    ['grito','Grito','grito explosion comic boom wow globo', caminoPoligono([[50,2],[60,24],[84,8],[78,34],[100,38],[82,54],[98,74],[72,72],[70,98],[52,80],[30,98],[30,72],[4,78],[18,56],[0,38],[24,34],[18,8],[42,24]]), { nuevo:true }],

    ['nubeLarga','Nube larga','nube larga cielo clima', caminoNube([[8,76],[8,50],[30,32],[58,22],[86,34],[94,62],[88,76]], true), { nuevo:true, forma:'nube', ancho:380 }],
    ['nubePequena','Nube chica','nube chica pequena cielo', caminoNube([[12,74],[16,46],[46,28],[82,40],[88,74]], true), { nuevo:true, forma:'nube', ancho:300 }],
    ['nubeRedonda','Nube redonda','nube redonda esponjosa algodon', caminoNube(puntosOvalo(50, 50, 40, 34, 10)), { nuevo:true, forma:'nube', ancho:320 }],
    ['nubeLluvia','Nube con lluvia','nube lluvia llover clima gotas', NUBE_LLUVIA + ' ' + gotaEn(30, 66) + ' ' + gotaEn(50, 72) + ' ' + gotaEn(70, 66), { nuevo:true, ancho:320 }],
    ['nubeTormenta','Nube con rayo','nube tormenta rayo clima', NUBE_LLUVIA + ' M48 56 L36 82 L48 82 L42 100 L64 72 L52 72 L58 56 Z', { nuevo:true, ancho:320 }],
    ['nubeSol','Sol con nube','sol nube clima parcialmente nublado', circuloCamino(66, 32, 24) + ' ' + caminoNube([[6,88],[8,64],[28,50],[54,48],[74,60],[80,88]], true), { nuevo:true, ancho:320 }],
    ['globoCuadrado','Globo cuadrado','globo dialogo cuadrado chat comic mensaje hablar', 'M2 6 H98 V70 H46 L24 94 L28 70 H2 Z', { nuevo:true, ancho:360 }],
    ['globoIzq','Globo cola derecha','globo dialogo derecha chat comic mensaje hablar', 'M88 6 H12 C5 6 1 10 1 17 V58 C1 65 5 70 12 70 H58 L80 94 L75 70 H88 C95 70 99 65 99 58 V17 C99 10 95 6 88 6 Z', { nuevo:true, ancho:360 }],
    ['globoArriba','Globo cola arriba','globo dialogo arriba chat comic mensaje hablar', 'M12 26 H40 L30 4 L58 26 H88 C95 26 99 30 99 37 V83 C99 90 95 94 88 94 H12 C5 94 1 90 1 83 V37 C1 30 5 26 12 26 Z', { nuevo:true, ancho:360 }],
    ['pensamiento2','Pensamiento esponjoso','globo pensamiento pensar idea nube esponjosa comic', caminoNube(puntosOvalo(52, 40, 44, 30, 11)) + ' ' + circuloCamino(20, 82, 7) + ' ' + circuloCamino(8, 94, 4), { nuevo:true, forma:'nube', ancho:360 }],
    ['letrero','Letrero','letrero cartel anuncio senal', 'M4 6 H96 V62 H4 Z M43 62 H57 V98 H43 Z', { nuevo:true, ancho:300 }]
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
    ['escudo','Escudo','escudo proteccion seguridad', null, { icono:'<path d="M50 4 L92 18 C92 58 78 84 50 98 C22 84 8 58 8 18 Z"/>' }],

    ['casa','Casa','casa hogar inicio home', 'M50 4 L96 46 L84 46 L84 96 L60 96 L60 66 L40 66 L40 96 L16 96 L16 46 L4 46 Z', { nuevo:true }],
    ['corona','Corona','corona rey reina premio ganador', 'M6 84 L4 26 L28 50 L50 14 L72 50 L96 26 L94 84 Z', { nuevo:true }],
    ['diamante','Diamante','diamante gema joya valor', 'M24 8 H76 L98 34 L50 96 L2 34 Z', { nuevo:true }],
    ['fuego','Fuego','fuego llama caliente popular', 'M50 2 C62 22 82 34 82 62 C82 84 68 98 50 98 C32 98 18 84 18 64 C18 48 28 40 32 28 C38 40 40 46 46 50 C46 34 44 18 50 2 Z', { nuevo:true, ancho:260 }],
    ['bandera','Bandera','bandera meta logro pais', 'M10 4 H18 V98 H10 Z M18 8 C40 0 56 20 92 10 V56 C56 66 40 46 18 54 Z', { nuevo:true }],
    ['notaMusical','Nota musical','nota musical musica cancion sonido', 'M40 14 L90 4 V72 H80 V26 L50 32 V82 H40 Z ' + ovaloCamino(36, 82, 14, 10) + ' ' + ovaloCamino(76, 72, 14, 10), { nuevo:true }],
    ['lupa','Lupa','lupa buscar investigar zoom', circuloCamino(40, 40, 34) + ' ' + huecoCirculo(40, 40, 22) + ' M60 68 L68 60 L98 88 L88 98 Z', { nuevo:true }],
    ['admiracion','Signo de admiración','admiracion exclamacion atencion importante alerta', 'M38 4 H62 L58 66 H42 Z ' + circuloCamino(50, 86, 10), { nuevo:true, ancho:160 }],
    ['menos','Menos','menos restar signo', 'M6 38 H94 V62 H6 Z', { nuevo:true }],
    ['igual','Igual','igual signo resultado', 'M6 22 H94 V44 H6 Z M6 56 H94 V78 H6 Z', { nuevo:true }]
  ]},
  { id:'deco', n:'Decoración', formas:[
    ['cinta','Cinta','cinta banner listón titulo', 'M0 22 H100 L88 50 L100 78 H0 L12 50 Z', { nuevo:true, ancho:420 }],
    ['banderin','Banderín','banderin separador marcador bandera', 'M14 0 H86 V100 L50 74 L14 100 Z', { nuevo:true, ancho:220 }],
    ['onda','Onda','onda ola agua fondo', null, { icono:'<path d="M0 40 C15 20 30 60 50 40 C70 20 85 60 100 40 L100 90 L0 90 Z"/>' }],
    ['esquina','Esquina en curva','esquina curva tarjeta fondo', null, { icono:'<path d="M10 90 C30 60 60 50 90 10 L90 90 Z"/>' }],
    ['mancha','Mancha','mancha organica blob fondo', null, { icono:'<path d="M50 10 C75 8 93 30 92 52 C90 78 68 94 46 92 C22 90 8 70 9 50 C10 28 28 12 50 10 Z"/>' }],
    ['rayas','Rayas','rayas lineas textura patron', null, { icono:'<path d="M10 90 L30 10 M40 90 L60 10 M70 90 L90 10" stroke="currentColor" stroke-width="12" fill="none"/>' }],
    ['puntos','Puntos','puntos lunares textura patron', null, { icono:[20, 50, 80].flatMap(y => [20, 50, 80].map(x => `<circle cx="${x}" cy="${y}" r="9"/>`)).join('') }],

    ['zigzag','Zigzag','zigzag rayo banda decoracion', zigzagBanda, { nuevo:true, ancho:420 }],
    ['ondaLinea','Línea ondulada','onda ondulada linea curva decoracion', ondaBanda, { nuevo:true, ancho:420 }],
    ['pincelada','Pincelada','pincelada brocha pintura trazo fondo titulo', 'M4 52 C10 30 40 34 60 30 C78 26 96 30 97 44 C98 58 84 62 66 64 C44 67 26 72 12 68 C6 66 3 60 4 52 Z', { nuevo:true, ancho:420 }],
    ['cintaPliegues','Cinta con pliegues','cinta pliegues banner liston titulo', 'M18 22 H82 V66 H18 Z M0 36 H18 V80 H0 L8 58 Z M82 36 H100 L92 58 L100 80 H82 Z', { nuevo:true, ancho:420 }],
    ['etiquetaColgante','Etiqueta colgante','etiqueta precio colgante tag oferta', 'M30 10 H94 V90 H30 L4 50 Z ' + huecoCirculo(26, 50, 6), { nuevo:true }],
    ['banderines','Banderines','banderines fiesta guirnalda cumpleanos', 'M0 10 H100 V14 H0 Z M4 14 L24 14 L14 40 Z M28 14 L48 14 L38 40 Z M52 14 L72 14 L62 40 Z M76 14 L96 14 L86 40 Z', { nuevo:true, ancho:420 }],
    ['confeti','Confeti','confeti fiesta celebrar', caminoPoligono([[10,20],[22,14],[26,24],[14,30]]) + ' ' + circuloCamino(48, 18, 6) + ' ' + caminoPoligono([[72,10],[86,18],[70,26]]) + ' ' + caminoPoligono([[20,60],[32,52],[38,62],[26,70]]) + ' ' + circuloCamino(58, 54, 7) + ' ' + caminoPoligono([[80,48],[92,60],[78,66]]) + ' ' + circuloCamino(16, 90, 5) + ' ' + caminoPoligono([[44,84],[58,80],[60,92],[46,96]]) + ' ' + circuloCamino(86, 88, 6), { nuevo:true }],
    ['burbujas','Burbujas','burbujas circulos jabon agua', circuloCamino(30, 62, 24) + ' ' + circuloCamino(70, 36, 16) + ' ' + circuloCamino(74, 78, 12) + ' ' + circuloCamino(44, 18, 8), { nuevo:true }]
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

const FORMAS_RECIENTES_KEY = 'disenador.formasRecientes.v1';
function obtenerFormasRecientes(){
  try {
    const guardadas = JSON.parse(localStorage.getItem(FORMAS_RECIENTES_KEY) || '[]');
    const permitidas = new Set(CATEGORIAS_FORMA.flatMap(c => c.formas.map(f => f[0])));
    return Array.isArray(guardadas) ? guardadas.filter(t => permitidas.has(t)).slice(0, 5) : [];
  } catch (_) { return []; }
}
function renderFormasRecientes(cont){
  const fila = cont.querySelector('#fcRecientes'), lista = cont.querySelector('#fcListaRecientes');
  if (!fila || !lista) return;
  const recientes = obtenerFormasRecientes();
  fila.hidden = !recientes.length;
  lista.replaceChildren();
  recientes.forEach(tipo => {
    const forma = Array.from(cont.querySelectorAll('.forma[data-t]')).find(b => b.dataset.t === tipo);
    if (!forma) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fcReciente'; b.dataset.t = tipo;
    const nombreForma = forma.querySelector('.fcNom')?.textContent || forma.title;
    b.setAttribute('aria-label', `Agregar ${nombreForma}`);
    const icono = document.createElement('span'); icono.className = 'fcRecIcon'; icono.append(forma.querySelector('svg').cloneNode(true));
    const nombre = document.createElement('span'); nombre.textContent = nombreForma;
    b.append(icono, nombre); lista.append(b);
  });
}
function registrarFormaReciente(tipo){
  const recientes = [tipo, ...obtenerFormasRecientes().filter(t => t !== tipo)].slice(0, 5);
  try { localStorage.setItem(FORMAS_RECIENTES_KEY, JSON.stringify(recientes)); } catch (_) {}
  const cont = $('formasCat'); if (cont) renderFormasRecientes(cont);
}
function usarFormaPanel(tipo){ registrarFormaReciente(tipo); agregarForma(tipo); }
function armarPanelFormas(){
  const panel = $('tFormas'), viejo = panel && panel.querySelector('.grid');
  if (!viejo || $('formasCat')) return;
  const cont = document.createElement('div'); cont.id = 'formasCat';
  const cantidadNubes = CATEGORIAS_FORMA.find(c => c.id === 'globos').formas.length;
  const accesosNube = ['nube','nubeLluvia','globo'];
  const tarjetaNubes = accesosNube.map(tipo => {
    const f = CATEGORIAS_FORMA.flatMap(c => c.formas).find(x => x[0] === tipo);
    const svg = f[4] && f[4].icono ? f[4].icono : `<path d="${f[3]}"${f[4] && f[4].evenodd ? ' fill-rule="evenodd"' : ''}/>`;
    const nombre = tipo === 'nube' ? 'Nube' : tipo === 'nubeLluvia' ? 'Lluvia' : 'Globo';
    return `<button type="button" class="fcAcceso" data-t="${tipo}" aria-label="Agregar ${f[1]}"><span class="fcAccesoIcon"><svg viewBox="0 0 100 100" aria-hidden="true">${svg}</svg></span><span>${nombre}</span></button>`;
  }).join('');
  cont.innerHTML = `
    <div class="fcIntro"><strong>¿Qué quieres agregar?</strong><span>Toca una figura para ponerla en tu diseño.</span></div>
    <div class="fcBuscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      <input type="search" id="buscarForma" placeholder="Busca: nube, globo, flecha…" aria-label="Buscar forma" autocomplete="off">
      <button type="button" id="fcLimpiar" aria-label="Borrar búsqueda" hidden>×</button></div>
    <section class="fcNubes" aria-label="Accesos rápidos a nubes y globos">
      <div class="fcNubesTitulo"><span class="fcNubeMarca" aria-hidden="true">☁</span><span><strong>Nubes y globos</strong><small>Figuras populares para empezar</small></span></div>
      <div class="fcAccesos">${tarjetaNubes}</div>
      <button type="button" class="fcVerNubes" data-c="globos">Ver las ${cantidadNubes} figuras <span aria-hidden="true">→</span></button>
    </section>
    <section class="fcRecientes" id="fcRecientes" aria-label="Formas usadas recientemente" hidden><h4>Usaste hace poco</h4><div class="fcListaRecientes" id="fcListaRecientes"></div></section>
    <div class="fcChips" role="tablist" aria-label="Categorías de formas">
      <button type="button" class="fcChip" data-c="" role="tab" aria-selected="false">Todas</button>
      ${CATEGORIAS_FORMA.map(c => `<button type="button" class="fcChip${c.id === 'basicas' ? ' activo' : ''}" data-c="${c.id}" role="tab" aria-selected="${c.id === 'basicas'}">${c.n}</button>`).join('')}
    </div>
    ${CATEGORIAS_FORMA.map(c => `<section class="fcSec" data-c="${c.id}"><h4>${c.n}</h4><div class="grid">${c.formas.map(([tipo, nombre, palabras, d, op]) =>
      `<button type="button" class="forma" data-t="${tipo}" data-n="${normForma(nombre + ' ' + palabras + ' ' + c.n)}" title="${nombre}" aria-label="${nombre}"><svg viewBox="0 0 100 100" aria-hidden="true">${op && op.icono ? op.icono : `<path d="${d}"${op && op.evenodd ? ' fill-rule="evenodd"' : ''}/>`}</svg><span class="fcNom">${nombre}</span></button>`).join('')}</div></section>`).join('')}
    <div class="fcVacio" id="fcVacio" hidden><p>No encontré esa forma.</p><button type="button" class="btnS" id="fcEnIconos">Buscarla en íconos</button></div>`;
  viejo.replaceWith(cont);
  renderFormasRecientes(cont);
  cont.addEventListener('click', e => {
    const b = e.target.closest('.forma[data-t], .fcAcceso[data-t], .fcReciente[data-t]'); if (b) return usarFormaPanel(b.dataset.t);
    const ch = e.target.closest('.fcChip, .fcVerNubes'); if (ch) { cont.querySelectorAll('.fcChip').forEach(x => { x.classList.toggle('activo', x.dataset.c === ch.dataset.c); x.setAttribute('aria-selected', x.dataset.c === ch.dataset.c); }); filtrarFormas(); if (ch.matches('.fcVerNubes')) requestAnimationFrame(() => cont.querySelector('.fcSec[data-c="globos"]')?.scrollIntoView({ behavior:'smooth', block:'start' })); }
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
  filtrarFormas();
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
