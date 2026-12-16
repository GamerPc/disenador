/* =====================================================================
   VARIAS CAPAS A LA VEZ
   Con Ctrl/⌘ + clic, Mayús + clic o tocando el nombre de la línea se eligen
   varias capas. Se arrastran juntas en la línea de tiempo y en Editar se
   les cambia lo mismo de una vez: duración, tamaño, posición, forma,
   borde, sombra, transparencia, línea… o se quitan todas.
   ===================================================================== */
const capasMarcadasEV = () => EV.sel && EV.sel.tipo === 'capa' && EV.selCapas && EV.selCapas.size > 1 ? capasEV().filter(k => EV.selCapas.has(k.id)) : [];

{ const antes = pintarInspectorEV;
  pintarInspectorEV = function(){
    const lista = capasMarcadasEV(), box = $('evInspector');
    if (lista.length < 2 || !box) return antes.apply(this, arguments);
    const n = lineasEV(), primera = lista[0], igual = f => lista.every(k => (k[f] ?? null) === (primera[f] ?? null));
    const POS = [['↖', 0.22, 0.22], ['↑', 0.5, 0.2], ['↗', 0.78, 0.22], ['←', 0.22, 0.5], ['•', 0.5, 0.5], ['→', 0.78, 0.5], ['↙', 0.22, 0.78], ['↓', 0.5, 0.8], ['↘', 0.78, 0.78]];
    box.innerHTML = `<h4>⧉ ${lista.length} capas elegidas</h4>
      <p class="hint">Arrástralas juntas en la línea de tiempo. Ctrl + clic suma o quita una; Mayús + clic elige un rango; tocar «Capa N» elige toda la línea.</p>
      <label class="fila"><span>Dura cada una</span><input type="number" step="0.1" min="0.3" id="evMultiDur" value="${igual('dur') ? primera.dur.toFixed(1) : ''}" placeholder="varias"> s</label>
      <div class="fila evBotonesCapa"><button class="pb" id="evMultiJuntar" title="Una tras otra, sin huecos, desde la primera">⏩ Juntarlas</button><button class="pb" id="evMultiAqui" title="Que la primera empiece en la línea roja">⏱ A la línea roja</button></div>
      <label class="fila"><span>Tamaño</span><input type="range" min="5" max="100" step="1" data-m="ancho" value="${Math.round(primera.ancho * 100)}"></label>
      <div class="fila"><span>Posición</span><div class="evPosCapa">${POS.map(([t, x, y]) => `<button data-pos="${x},${y}" aria-label="Mover a ${t}">${t}</button>`).join('')}</div></div>
      <label class="fila"><span>Transparencia</span><input type="range" min="0.1" max="1" step="0.05" data-m="opac" value="${primera.opac ?? 1}"></label>
      <div class="evFormaCapa"><span>Forma</span>${botonesFormaEV(igual('forma') ? (primera.forma || 'normal') : '', 'data-forma')}</div>
      <label class="filaCheck"><input type="checkbox" data-m="borde"${lista.every(k => k.borde) ? ' checked' : ''}> Borde</label>
      <label class="filaCheck"><input type="checkbox" data-m="sombra"${lista.every(k => k.sombra) ? ' checked' : ''}> Sombra</label>
      <label class="filaCheck"><input type="checkbox" data-m="fundido"${lista.every(k => k.fundido) ? ' checked' : ''}> Aparecer y desaparecer suave</label>
      <label class="fila"><span>Línea</span><select id="evMultiLinea"><option value="">Dejar donde están</option>${Array.from({ length:n }, (_, i) => `<option value="${i}">Capa ${i + 1}</option>`).join('')}</select></label>
      <div class="fila evBotonesCapa"><button class="pb" id="evMultiNada">Soltar selección</button><button class="pb" id="evMultiBorrar">🗑 Quitar las ${lista.length}</button></div>`;
    const listo = (linea) => { guardarProyectoEV(); if (linea) pintarLineaEV(); cuadroEV(); };
    box.querySelectorAll('[data-m]').forEach(inp => {
      const ap = () => { const p = inp.dataset.m; lista.forEach(k => { k[p] = inp.type === 'checkbox' ? inp.checked : p === 'ancho' ? +inp.value / 100 : +inp.value; }); cuadroEV(); };
      inp.oninput = ap; inp.onchange = () => { ap(); listo(); };
    });
    box.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.pos.split(',').map(Number); lista.forEach(k => { k.x = x; k.y = y; }); listo(); });
    box.querySelectorAll('[data-forma]').forEach(b => b.onclick = () => {
      lista.forEach(k => { k.forma = b.dataset.forma; if (FORMA_CUADRADA_EV.has(k.forma) && (!k.recorte || k.recorte === 'original')) k.recorte = 'cuadrado'; if (!FORMA_CUADRADA_EV.has(k.forma) && k.recorte === 'cuadrado' && k.forma !== 'pildora') k.recorte = 'original'; });
      listo(); pintarInspectorEV();
    });
    const dur = $('evMultiDur');
    dur.onchange = () => { const v = Math.max(0.3, +dur.value || 0); if (!v) return;
      lista.forEach(k => { const max = k.tipo === 'video' ? ((EV.medios[k.blob] || {}).dur || 9999) - (k.ini || 0) : 9999; k.dur = Math.min(v, max); });
      listo(true); };   // si se alargan, las de después se recorren solas
    dur.addEventListener('keydown', e => e.stopPropagation());
    $('evMultiJuntar').onclick = () => {
      const porLinea = new Map(); lista.slice().sort((a, b) => a.inicio - b.inicio).forEach(k => { if (!porLinea.has(k.linea)) porLinea.set(k.linea, []); porLinea.get(k.linea).push(k); });
      porLinea.forEach(arr => { let t = arr[0].inicio; arr.forEach(k => { k.inicio = t; t += k.dur; }); });
      listo(true); toast('⏩ Quedaron una tras otra');
    };
    $('evMultiAqui').onclick = () => { const d = EV.t - Math.min(...lista.map(k => k.inicio)); lista.forEach(k => k.inicio = Math.max(0, k.inicio + d)); listo(true); verEnEV(EV.t); };
    $('evMultiLinea').onchange = () => { const v = $('evMultiLinea').value; if (v === '') return;
      // a la línea elegida, en orden y sin encimarse con lo que ya hay ahí
      const ids = new Set(lista.map(k => k.id));
      lista.slice().sort((a, b) => a.inicio - b.inicio).forEach(k => { k.linea = +v; ids.delete(k.id); k.inicio = huecoLibreEV(+v, k.dur, k.inicio, ids); });
      listo(true); pintarInspectorEV(); };
    $('evMultiNada').onclick = () => { EV.selCapas = new Set([primera.id]); EV.sel = { tipo:'capa', id:primera.id }; pintarLineaEV(); pintarInspectorEV(); cuadroEV(); };
    $('evMultiBorrar').onclick = () => borrarSelEV();
  };
}
{ const antes = borrarSelEV;
  borrarSelEV = function(){
    const lista = capasMarcadasEV(); if (lista.length < 2) return antes.apply(this, arguments);
    const ids = new Set(lista.map(k => k.id));
    EV.p.capas = capasEV().filter(k => !ids.has(k.id)); EV.sel = null; EV.selCapas = new Set();
    guardarProyectoEV(); pintarTodoEV(); toast('🗑 Quité ' + ids.size + ' capas');
  };
}

// «Dividir» con varias capas elegidas corta todas las que toca la línea roja
{ const antes = dividirEV;
  dividirEV = function(){
    const lista = capasMarcadasEV(); if (lista.length < 2) return antes.apply(this, arguments);
    const t = EV.t, nuevas = [];
    lista.forEach(k => { const d = t - k.inicio; if (d < 0.2 || k.dur - d < 0.2) return;
      const b = { ...k, id:nid(), inicio:t, dur:k.dur - d, ini:(k.ini || 0) + (k.tipo === 'video' ? d : 0) }; k.dur = d; capasEV().push(b); nuevas.push(b.id); });
    if (!nuevas.length) return toast('Pon la línea roja dentro de las capas para dividirlas');
    EV.selCapas = new Set(nuevas); EV.sel = { tipo:'capa', id:nuevas[0] };
    guardarProyectoEV(); pintarTodoEV(); toast('✂ ' + nuevas.length + ' capa' + (nuevas.length === 1 ? '' : 's') + ' dividida' + (nuevas.length === 1 ? '' : 's'));
  };
}
