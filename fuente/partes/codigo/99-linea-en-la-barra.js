/* =========================================================
   LÍNEAS DESDE LA BARRA DE ARRIBA (como Canva, pero más fácil)
   - Se quitan los círculos «+» alrededor de las figuras.
   - En la barra de arriba de una figura hay un botón «Línea»: lo tocas y luego tocas la figura que
     quieres unir (o un espacio vacío para una idea nueva conectada). Esc o «Cancelar» para salir.
   - Al seleccionar una línea, la barra de arriba muestra botones con dibujos y menús debajo:
     color · grosor · punta al inicio · punta al final · tipo (recta, 90°, curva) · trazo · texto · invertir.
   ========================================================= */
const SVG_L = (d, extra = '') => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const ICO_LINEA = {
  nueva:'<path d="M4 18 18 6"/><path d="M12 6h6v6"/>',
  recta:'<circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/><path d="M6.2 17.8 17.8 6.2"/>',
  codo:'<circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/><path d="M5 17.4V12h14V6.6"/>',
  curva:'<circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/><path d="M6 17.5C6 9 18 15 18 6.5"/>',
  grosor:'<path d="M4 6h16" stroke-width="1.2"/><path d="M4 12h16" stroke-width="2.4"/><path d="M4 18h16" stroke-width="4"/>',
  solida:'<path d="M3 12h18"/>', guiones:'<path d="M3 12h4M10 12h4M17 12h4"/>', puntos:'<path d="M4 12h.01M8 12h.01M12 12h.01M16 12h.01M20 12h.01" stroke-width="3"/>',
  texto:'<path d="M5 7V5h14v2M12 5v14M9 19h6"/>', invertir:'<path d="M4 8h14l-3-3M20 16H6l3 3"/>', estrella:'<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6L12 16l-5.4 3.2 1.3-6-4.5-4 6-.6z"/>'
};
// dibujo de cada punta (para el lado derecho; el izquierdo se voltea)
const PUNTA_SVG = {
  nada:'<path d="M3 12h18"/>',
  flecha:'<path d="M3 12h15"/><path d="M14 7l6 5-6 5z" fill="currentColor"/>',
  abierta:'<path d="M3 12h17"/><path d="M14 7l6 5-6 5"/>',
  circulo:'<path d="M3 12h13"/><circle cx="18" cy="12" r="3" fill="currentColor"/>',
  rombo:'<path d="M3 12h11"/><path d="M14 12l3.5-3.5L21 12l-3.5 3.5z" fill="currentColor"/>'
};
const ESTILOS_LINEA = [['recta', 'Recta'], ['codo', 'Con ángulo de 90°'], ['curva', 'Curvada']];
const TRAZOS_LINEA = [['solida', 'Sólida'], ['guiones', 'Guiones'], ['puntos', 'Puntos']];
const COLORES_LINEA = ['#1f2330', '#6b7280', '#ffffff', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899'];
// ---------- menú que cae debajo de un botón de la barra ----------
let menuLinea = null;
function cerrarMenuLinea(){ if (menuLinea){ menuLinea.el.remove(); menuLinea.btn && menuLinea.btn.classList.remove('abierto'); menuLinea = null; } }
function abrirMenuLinea(btn, html, alListo){
  if (menuLinea && menuLinea.btn === btn){ cerrarMenuLinea(); return null; }
  cerrarMenuLinea();
  const el = document.createElement('div'); el.className = 'menuLinea'; el.setAttribute('role', 'menu'); el.innerHTML = html;
  $('centro').appendChild(el);
  const c = $('centro').getBoundingClientRect(), r = btn.getBoundingClientRect();
  el.style.top = (r.bottom - c.top + 8) + 'px';
  el.style.left = Math.max(8, Math.min(c.width - el.offsetWidth - 8, r.left - c.left + r.width / 2 - el.offsetWidth / 2)) + 'px';
  btn.classList.add('abierto'); menuLinea = { el, btn };
  if (alListo) alListo(el);
  const f = el.querySelector('button, input'); f && setTimeout(() => f.focus(), 20);
  return el;
}
document.addEventListener('pointerdown', e => { if (menuLinea && !menuLinea.el.contains(e.target) && !menuLinea.btn.contains(e.target)) cerrarMenuLinea(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuLinea){ cerrarMenuLinea(); e.stopPropagation(); } }, true);
['selection:created', 'selection:updated', 'selection:cleared'].forEach(ev => canvas.on(ev, cerrarMenuLinea));
const opcionMenu = (dato, icono, nombre, activo) => `<button type="button" role="menuitemradio" aria-checked="${activo}" class="opLinea${activo ? ' activa' : ''}" ${dato}>${icono}<span>${esc(nombre)}</span>${activo ? '<i class="paloma" aria-hidden="true">✓</i>' : ''}</button>`;
// ---------- modo «unir con una línea» ----------
let uniendo = null;
function avisoUniendo(ver){
  let a = $('avisoUniendo');
  if (!a){
    a = document.createElement('div'); a.id = 'avisoUniendo'; a.setAttribute('role', 'status');
    a.innerHTML = `${SVG_L(ICO_LINEA.nueva)}<span>Toca la figura que quieres unir, o un espacio vacío para una idea nueva.</span><button type="button" id="cancelarUniendo">Cancelar</button>`;
    $('centro').appendChild(a);
    $('cancelarUniendo').onclick = () => terminarUniendo();
  }
  a.hidden = !ver;
}
function empezarUniendo(origen){
  if (!origen) return;
  if (uniendo){ terminarUniendo(); return; }
  if (activo() && activo().isEditing) activo().exitEditing();
  uniendo = { origen };
  canvas.discardActiveObject(); canvas.requestRenderAll();
  canvas.defaultCursor = canvas.hoverCursor = 'crosshair';
  avisoUniendo(true);
}
function terminarUniendo(q){
  const u = uniendo; if (!u) return;
  uniendo = null; avisoUniendo(false); limpiarGuia();
  canvas.defaultCursor = 'default'; canvas.hoverCursor = 'move';
  const r = q && cajaAbs(u.origen), dentro = r && q.x >= r.left && q.x <= r.left + r.width && q.y >= r.top && q.y <= r.top + r.height;
  if (q && !dentro) terminarConexion(u.origen, null, q);
  else { canvas.setActiveObject(u.origen); canvas.requestRenderAll(); }
}
(function(){
  const env = canvas.wrapperEl || canvas.upperCanvasEl.parentNode;
  const tapar = e => { if (!uniendo) return; e.stopPropagation(); e.preventDefault(); };
  ['mousedown', 'touchstart', 'pointerdown', 'mouseup', 'touchend', 'dblclick'].forEach(t => env.addEventListener(t, tapar, { capture:true, passive:false }));
  env.addEventListener('pointerup', e => { if (!uniendo) return; e.stopPropagation(); e.preventDefault(); terminarUniendo(puntoLienzo(e)); }, true);
  env.addEventListener('pointermove', e => {
    if (!uniendo) return;
    const q = puntoLienzo(e), r = cajaAbs(uniendo.origen);
    dibujarGuia(ladoPunto(r, ladoHacia(r, q)), q, objetivoEn(q, uniendo.origen));
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && uniendo){ e.stopPropagation(); terminarUniendo(); } }, true);
})();
// ---------- la barra de arriba ----------
{ const antes = construirBarraRapida;
  construirBarraRapida = function(){
    antes.apply(this, arguments);
    const bar = $('barraRapida'), o = activo(); if (!o || !bar) return;
    const tipo = tipoSeleccion(o), n = nodoBase(o);
    const boton = (k, html, titulo, f, extra = '') => { const b = document.createElement('button'); b.dataset.k = k; b.className = extra; b.title = titulo; b.setAttribute('aria-label', titulo); b.innerHTML = html; b.onclick = () => f(b); return b; };
    if (tipo !== 'linea' && tipo !== 'varios' && tipo !== 'tabla' && nodoConectable(n) && !n.bloqueado){
      const b = boton('lineaNueva', `${SVG_L(ICO_LINEA.nueva)}<span>Línea</span>`, 'Unir con una línea: toca aquí y luego la otra figura', () => empezarUniendo(n));
      const ref = bar.querySelector('[data-k="transp"], [data-k="efectos"], .sepBR');
      ref ? bar.insertBefore(b, ref) : bar.appendChild(b);
    }
    if (tipo === 'linea'){
      ['color', 'linea'].forEach(k => { const x = bar.querySelector(`[data-k="${k}"]`); x && x.remove(); });
      const primero = bar.firstChild, poner = b => bar.insertBefore(b, primero);
      const est = o.estilo || 'codo', ini = o.inicio || 'nada', fin = o.fin || (o.flecha ? 'flecha' : 'nada'), pat = o.patron || 'solida';
      poner(boton('lColor', `<span class="muestraBR" style="background:${esc(o.stroke || '#1f2330')}"></span><span class="etqS">Color</span>`, 'Color de la línea', b => abrirMenuLinea(b,
        `<div class="mlTitulo">Color</div><div class="mlColores">${COLORES_LINEA.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}" class="${(o.stroke || '').toLowerCase() === c ? 'activa' : ''}"></button>`).join('')}</div>
         <label class="mlMas">Más colores <input type="color" value="${esc(aHex(o.stroke || '#1f2330'))}"></label>`,
        el => { el.querySelectorAll('[data-c]').forEach(x => x.onclick = () => { cambiarConector({ stroke:x.dataset.c }); cerrarMenuLinea(); construirBarraRapida(); });
                const inp = el.querySelector('input'); inp.oninput = () => { const c = conSel(); if (c){ c.set('stroke', inp.value); c.dirty = true; canvas.requestRenderAll(); } }; inp.onchange = () => { cambiarConector({ stroke:inp.value }); construirBarraRapida(); }; })));
      poner(boton('lGrosor', SVG_L(ICO_LINEA.grosor) + '<span class="etqS">Grosor</span>', 'Grosor de la línea', b => abrirMenuLinea(b,
        `<div class="mlTitulo">Grosor</div><div class="mlGrosores">${[2, 4, 6, 10, 16].map(g => `<button type="button" data-g="${g}" class="${Math.round(o.strokeWidth) === g ? 'activa' : ''}" aria-label="Grosor ${g}"><i style="height:${Math.min(12, g)}px"></i></button>`).join('')}</div>
         <label class="mlSlider"><input type="range" min="1" max="40" value="${Math.round(o.strokeWidth || 4)}" aria-label="Grosor"><b>${Math.round(o.strokeWidth || 4)}</b></label>`,
        el => { el.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { cambiarConector({ strokeWidth:+x.dataset.g }); cerrarMenuLinea(); });
                const r = el.querySelector('input'), v = el.querySelector('b'); r.oninput = () => { v.textContent = r.value; const c = conSel(); if (c){ c.set('strokeWidth', +r.value); c.dirty = true; actualizarConector(c); canvas.requestRenderAll(); } }; r.onchange = () => cambiarConector({ strokeWidth:+r.value }); })));
      const menuPunta = (cual, actual) => b => abrirMenuLinea(b, `<div class="mlTitulo">${cual === 'inicio' ? 'Punta al inicio' : 'Punta al final'}</div>` +
        PUNTAS.map(([v, nom]) => opcionMenu(`data-p="${v}"`, SVG_L(PUNTA_SVG[v], cual === 'inicio' ? 'style="transform:scaleX(-1)"' : ''), nom, v === actual)).join(''),
        el => el.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { cambiarConector(cual === 'inicio' ? { inicio:x.dataset.p } : { fin:x.dataset.p, flecha:x.dataset.p !== 'nada' }); cerrarMenuLinea(); construirBarraRapida(); }));
      poner(boton('lInicio', SVG_L(PUNTA_SVG[ini] || PUNTA_SVG.nada, 'style="transform:scaleX(-1)"') + '<span class="etqS">Inicio</span>', 'Punta al inicio', menuPunta('inicio', ini)));
      poner(boton('lFin', SVG_L(PUNTA_SVG[fin] || PUNTA_SVG.nada) + '<span class="etqS">Final</span>', 'Punta al final', menuPunta('fin', fin)));
      poner(boton('lTipo', SVG_L(ICO_LINEA[est] || ICO_LINEA.codo) + '<span class="etqS">Tipo</span>', 'Tipo de línea: recta, con ángulo de 90° o curvada', b => abrirMenuLinea(b,
        `<div class="mlTitulo">Tipo de línea</div>` + ESTILOS_LINEA.map(([v, nom]) => opcionMenu(`data-e="${v}"`, SVG_L(ICO_LINEA[v]), nom, v === est)).join(''),
        el => el.querySelectorAll('[data-e]').forEach(x => x.onclick = () => { cambiarConector({ estilo:x.dataset.e, orient:null, ladoA:null, ladoB:null, fijo:false }); cerrarMenuLinea(); construirBarraRapida(); }))));
      poner(boton('lTrazo', SVG_L(ICO_LINEA[pat] || ICO_LINEA.solida) + '<span class="etqS">Trazo</span>', 'Trazo: sólida, guiones o puntos', b => abrirMenuLinea(b,
        `<div class="mlTitulo">Trazo</div>` + TRAZOS_LINEA.map(([v, nom]) => opcionMenu(`data-p="${v}"`, SVG_L(ICO_LINEA[v]), nom, v === pat)).join(''),
        el => el.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { cambiarConector({ patron:x.dataset.p, strokeDashArray:null }); cerrarMenuLinea(); construirBarraRapida(); }))));
      poner(boton('lTexto', `${SVG_L(ICO_LINEA.texto)}<span>Texto</span>`, 'Escribir sobre la línea', b => abrirMenuLinea(b,
        `<div class="mlTitulo">Texto en la línea</div><input type="text" class="mlInput" maxlength="60" placeholder="ej. causa, incluye, sí / no" value="${esc(o.etiqueta || '')}">`,
        el => { const i = el.querySelector('input'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') cerrarMenuLinea(); });
                i.oninput = () => { const c = conSel(); if (c){ c.set('etiqueta', i.value); canvas.requestRenderAll(); } }; i.onchange = () => guardarEstado(); })));
      poner(boton('lInvertir', SVG_L(ICO_LINEA.invertir) + '<span class="etqS">Invertir</span>', 'Invertir la dirección', () => { invertirConector(); construirBarraRapida(); }));
      poner(boton('lPredet', SVG_L(ICO_LINEA.estrella) + '<span class="etqS">Favorito</span>', 'Usar este estilo en las líneas nuevas', () => usarComoPredeterminado()));
      const s = document.createElement('span'); s.className = 'sepBR'; poner(s);
      ubicarBarraRapida();
    }
  };
}
// celular: botón «Línea» en la fila de botones grandes
if (typeof botonesDedo === 'function'){
  const antesBD = botonesDedo;
  botonesDedo = function(o){
    const L = antesBD.apply(this, arguments), n = o && nodoBase(o);
    if (o && o.type !== 'activeSelection' && o.type !== 'conector' && nodoConectable(n) && !n.bloqueado){
      const i = L.findIndex(b => b.k === 'posicion');
      L.splice(i < 0 ? L.length : i, 0, botonDedo('lineaNueva', 'unir', 'Línea', () => empezarUniendo(n)));
    }
    return L;
  };
}
