/* =========================================================
   MÁS CUADROS COMPARATIVOS (categoría «Tablas y cuadros»)
   Todos se arman con crearTabla(): cada celda se puede escribir, cambiar de color,
   agregar filas o columnas desde el panel de tabla, igual que las demás tablas.
   ========================================================= */
const PLANTILLAS_COMPARAR = [
  { nombre:'Cuadro comparativo: semejanzas y diferencias', tam:[1920, 1080], crear(){
    FONDO('#f8fafc'); fondoPapel('puntos', '#f8fafc');
    T('CUADRO COMPARATIVO', 960, 80, { f:'Montserrat', s:64, b:'800', c:'#1e3a8a', w:1400, cs:60 }).name = 'Título';
    T('Tema A  vs.  Tema B', 960, 145, { f:'Poppins', s:30, c:'#475569', w:1200 }).name = 'Subtítulo';
    crearTabla(960, 610, 6, 3, { sep:12, rx:14, borde:'#1e3a8a', grosor:2, enc:['#1e3a8a', '#0ea5e9', '#f97316'], encTexto:'#ffffff',
      filasColores:['#e0e7ff'], celda:'#ffffff', fuente:'Poppins', fuenteEnc:'Montserrat', anchos:[360, 700, 700], alto:132, altoEnc:96, tam:24, tamEnc:34 },
      [['ASPECTO', 'TEMA A', 'TEMA B'], ['Definición'], ['Características'], ['Semejanzas'], ['Diferencias'], ['Conclusión']]);
  } },
  { nombre:'Cuadro de ventajas y desventajas', tam:[1920, 1080], crear(){
    FONDO('#ffffff'); fondoPapel('cuadros', '#ffffff');
    T('VENTAJAS Y DESVENTAJAS', 960, 85, { f:'Fredoka', s:72, b:'700', c:'#1f2330', w:1500 }).name = 'Título';
    T('Tema: ______________________________', 960, 165, { f:'Patrick Hand', s:38, c:'#4b5563', w:1000 }).name = 'Tema';
    crearTabla(960, 640, 6, 2, { sep:14, rx:16, borde:'#1f2330', grosor:2.5, enc:['#16a34a', '#dc2626'], encTexto:'#ffffff', celda:'#ffffff',
      fuente:'Patrick Hand', fuenteEnc:'Fredoka', anchos:[820, 820], alto:126, altoEnc:96, tam:30, tamEnc:40 },
      [['+  VENTAJAS', '−  DESVENTAJAS'], ['•', '•'], ['•', '•'], ['•', '•'], ['•', '•'], ['•', '•']]);
    DECO('destello', 1760, 80, 50, { c:'#16a34a' }); DECO('destello', 160, 80, 50, { c:'#dc2626' });
  } },
  { nombre:'Cuadro comparativo de 4 temas', tam:[1920, 1080], crear(){
    FONDO('#fdf4ff');
    T('Comparemos', 960, 85, { f:'Pacifico', s:76, c:'#86198f', w:1200 }).name = 'Título';
    T('Escribe en cada casilla con frases cortas', 960, 160, { f:'Poppins', s:26, c:'#6b7280', w:1200 }).name = 'Instrucción';
    crearTabla(960, 615, 6, 5, { sep:10, rx:12, borde:'#a21caf', grosor:1.5, enc:['#a21caf', '#f472b6', '#fb923c', '#facc15', '#4ade80'], encTexto:'#1f2330',
      filasColores:['#fae8ff'], celda:'#ffffff', fuente:'Poppins', fuenteEnc:'Fredoka', anchos:[320, 370, 370, 370, 370], alto:136, altoEnc:96, tam:22, tamEnc:32 },
      [['CRITERIO', 'Tema 1', 'Tema 2', 'Tema 3', 'Tema 4'], ['¿Qué es?'], ['Características'], ['Ventajas'], ['Desventajas'], ['Ejemplo']]);
  } },
  { nombre:'Cuadro comparativo para imprimir (carta)', tam:[1275, 1650], crear(){
    FONDO('#ffffff');
    T('Cuadro comparativo', 637, 100, { f:'Montserrat', s:54, b:'800', c:'#111827', w:1100 }).name = 'Título';
    T('Nombre: ____________________________   Grupo: ______   Fecha: __________', 637, 180, { f:'Inter', s:22, c:'#374151', w:1150 }).name = 'Datos';
    T('Tema: ______________________________________________________', 637, 225, { f:'Inter', s:22, c:'#374151', w:1150 }).name = 'Tema';
    crearTabla(637, 935, 8, 4, { sep:0, rx:0, borde:'#374151', grosor:2, enc:'#e5e7eb', encTexto:'#111827', filasColores:['#f3f4f6'], celda:'#ffffff',
      fuente:'Inter', fuenteEnc:'Montserrat', anchos:[250, 305, 305, 305], alto:166, altoEnc:76, tam:19, tamEnc:22 },
      [['ASPECTO', 'Concepto 1', 'Concepto 2', 'Concepto 3'], ['Definición'], ['Características'], ['Ventajas'], ['Desventajas'], ['Ejemplos'], ['Autor o fuente'], ['Conclusión']]);
  } },
  { nombre:'Cuadro comparativo: antes y después', tam:[1920, 1080], crear(){
    DEGRADADO('#f0fdf4', '#ecfeff');
    T('ANTES  →  DESPUÉS', 960, 90, { f:'Montserrat', s:70, b:'800', c:'#0f766e', w:1400, cs:40 }).name = 'Título';
    T('¿Qué cambió y por qué?', 960, 160, { f:'Poppins', s:30, c:'#334155', w:1200 }).name = 'Subtítulo';
    crearTabla(960, 615, 5, 3, { sep:14, rx:18, borde:'#0f766e', grosor:2, enc:['#334155', '#94a3b8', '#14b8a6'], encTexto:'#ffffff',
      filasColores:['#ccfbf1'], celda:'#ffffff', fuente:'Poppins', fuenteEnc:'Montserrat', anchos:[360, 700, 700], alto:170, altoEnc:96, tam:24, tamEnc:34 },
      [['ASPECTO', 'ANTES', 'DESPUÉS'], ['Situación'], ['Cambio o problema'], ['Resultados'], ['¿Qué aprendimos?']]);
  } },
  { nombre:'Cuadro comparativo de autores o teorías', tam:[1920, 1080], crear(){
    FONDO('#fbf8f1');
    T('CUADRO COMPARATIVO DE TEORÍAS', 960, 80, { f:'Playfair Display', s:58, b:'700', c:'#1f2937', w:1600, cs:30 }).name = 'Título';
    T('Materia · Tema · Alumno', 960, 145, { f:'Inter', s:26, c:'#6b7280', w:1200 }).name = 'Subtítulo';
    LINEA(760, 180, 1160, 180, '#b45309', 3);
    crearTabla(960, 625, 6, 4, { sep:10, rx:6, borde:'#1f2937', grosor:1.5, enc:'#1f2937', encTexto:'#f5d58a', filasColores:['#efe6d2'], celda:'#ffffff',
      fuente:'Inter', fuenteEnc:'Playfair Display', anchos:[300, 480, 480, 480], alto:138, altoEnc:90, tam:22, tamEnc:32 },
      [['CRITERIO', 'Autor / teoría 1', 'Autor / teoría 2', 'Autor / teoría 3'], ['Época y lugar'], ['Idea principal'], ['Conceptos clave'], ['Aportaciones'], ['Críticas']]);
  } },
  { nombre:'Comparativo de planes o productos', tam:[1080, 1350], crear(){
    DEGRADADO('#0f172a', '#1e293b');
    T('Elige tu plan', 540, 115, { f:'Montserrat', s:76, b:'800', c:'#ffffff', w:950 }).name = 'Título';
    T('Compara y escoge el que más te conviene', 540, 195, { f:'Poppins', s:28, c:'#cbd5e1', w:950 }).name = 'Subtítulo';
    crearTabla(540, 735, 7, 4, { sep:8, rx:12, enc:['#334155', '#0284c7', '#7c3aed', '#d97706'], encTexto:'#ffffff', filasColores:['#0b1220'], celdasFila:['#1e293b', '#273449'],
      fuente:'Poppins', fuenteEnc:'Montserrat', anchos:[300, 220, 220, 220], alto:112, altoEnc:110, tam:24, tamEnc:30 },
      [['', 'BÁSICO', 'PRO', 'PREMIUM'], ['Precio al mes', '$199', '$399', '$699'], ['Usuarios', '1', '5', 'Ilimitados'], ['Soporte', 'Correo', 'Chat', '24/7'],
       ['Espacio', '5 GB', '50 GB', '1 TB'], ['Plantillas', 'Básicas', 'Todas', 'Todas + a medida'], ['Capacitación', 'No', 'Sí', 'Sí']]);
    nodo('pildora', '¡Escríbenos y empieza hoy!', 540, 1265, { w:620, h:90, fill:'#38bdf8', color:'#0f172a', tam:32, fuente:'Montserrat', peso:'700', nombre:'Llamada a la acción' });
  } },
  { nombre:'Cuadro comparativo para niños', tam:[1920, 1080], crear(){
    FONDO('#fff7ed'); fondoPapel('puntos', '#fff7ed');
    T('¿En qué se parecen y en qué son diferentes?', 960, 85, { f:'Fredoka', s:60, b:'700', c:'#1f2330', w:1600 }).name = 'Título';
    crearTabla(960, 600, 6, 3, { sep:14, rx:22, borde:'#1f2330', grosor:3, enc:['#fde68a', '#fbcfe8', '#bae6fd'], encTexto:'#1f2330',
      filasColores:['#bbf7d0', '#fed7aa', '#ddd6fe', '#fecaca', '#c7d2fe'], celda:'#ffffff', fuente:'Patrick Hand', fuenteEnc:'Fredoka',
      anchos:[380, 680, 680], alto:140, altoEnc:100, tam:30, tamEnc:40 },
      [['', 'Animal 1', 'Animal 2'], ['¿Cómo es?'], ['¿Dónde vive?'], ['¿Qué come?'], ['¿En qué se parecen?'], ['¡Dibújalo!']]);
    DECO('estrella', 1820, 70, 60, { c:'#facc15' }); DECO('corazon', 100, 80, 56, { c:'#f472b6' }); DECO('destello', 1760, 1030, 50, { c:'#38bdf8' });
  } }
];
PLANTILLAS_COMPARAR.forEach(p => CATALOGO.push({ nombre:p.nombre, cat:CAT_TABLAS, tam:p.tam, crear:p.crear, usar:() => usarPlantillaCC(p) }));
ALIAS_CATALOGO[CAT_TABLAS] = (ALIAS_CATALOGO[CAT_TABLAS] || '') + ' ventajas desventajas pros contras antes después semejanzas diferencias autores teorías planes precios versus vs';
