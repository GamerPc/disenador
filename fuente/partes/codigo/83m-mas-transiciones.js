/* =====================================================================
   MÁS TRANSICIONES, Y TRANSICIONES ENTRE CAPAS
   - 19 transiciones nuevas (empujar en 4 direcciones, barridos, diagonal,
     persianas, reloj, rombo, corazón, estrella, tinta, puertas, pixelar,
     rebote, zoom hacia adentro…). Sirven en la pista de Video y en capas.
   - Entre dos capas pegadas en la misma línea (por ejemplo, después de
     «✂ Dividir») sale el rombo ◇ en la línea de tiempo para ponerles una
     transición. Se hace dentro del espacio que ocupan las capas.
   ===================================================================== */
Object.assign(TRANS_EV, {
  deslizarAbajo:'Deslizar ↓', empujarDer:'Empujar →', empujarArriba:'Empujar ↑', empujarAbajo:'Empujar ↓',
  barridoDer:'Barrido ←', barridoArriba:'Barrido ↑', barridoAbajo:'Barrido ↓', diagonal:'Barrido diagonal',
  persianas:'Persianas', persianasV:'Persianas verticales', reloj:'Reloj', rombo:'Rombo', corazon:'Corazón',
  estrella:'Estrella', tinta:'Mancha de tinta', puertas:'Puertas', abrirVertical:'Abrir arriba y abajo',
  pixelar:'Pixelar', rebote:'Rebote', zoomAdentro:'Zoom hacia adentro'
});
const rebotarEV = p => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375; return n * (p -= 2.625 / d) * p + 0.984375; };
let lienzoPixEV = null;
{ const antes = componerTransEV;
  componerTransEV = function(x, tipo, p, A, B, W, H){
    const e = suaveEV(p);
    const dib = (c, dx = 0, dy = 0) => x.drawImage(c, dx, dy);
    const escalado = (c, k, alfa, giro = 0) => { x.save(); x.globalAlpha = alfa; x.translate(W / 2, H / 2); if (giro) x.rotate(giro); x.scale(k, k); x.drawImage(c, -W / 2, -H / 2); x.restore(); };
    const revelar = camino => { dib(A); x.save(); x.beginPath(); camino(); x.clip(); dib(B); x.restore(); };
    // en capas, «pasar por negro/blanco» no pinta todo el rectángulo: se desvanece una y aparece la otra
    if (EV.trCapaEnCurso && (tipo === 'negro' || tipo === 'blanco')){ x.save(); if (p < 0.5){ x.globalAlpha = 1 - suaveEV(p * 2); dib(A); } else { x.globalAlpha = suaveEV(p * 2 - 1); dib(B); } x.restore(); return; }
    x.save();
    switch (tipo){
      case 'deslizarAbajo': dib(A); dib(B, 0, -(1 - e) * H); break;
      case 'empujarDer': dib(A, e * W, 0); dib(B, -(1 - e) * W, 0); break;
      case 'empujarArriba': dib(A, 0, -e * H); dib(B, 0, (1 - e) * H); break;
      case 'empujarAbajo': dib(A, 0, e * H); dib(B, 0, -(1 - e) * H); break;
      case 'barridoDer': revelar(() => x.rect(W * (1 - e), 0, W * e + 1, H)); break;
      case 'barridoArriba': revelar(() => x.rect(0, H * (1 - e), W, H * e + 1)); break;
      case 'barridoAbajo': revelar(() => x.rect(0, 0, W, H * e)); break;
      case 'diagonal': { const s = e * (W + H); revelar(() => { x.moveTo(0, 0); x.lineTo(s, 0); x.lineTo(0, s); x.closePath(); }); break; }
      case 'persianas': { const n = 8, h = H / n; revelar(() => { for (let i = 0; i < n; i++) x.rect(0, i * h, W, h * e + 0.5); }); break; }
      case 'persianasV': { const n = 10, w = W / n; revelar(() => { for (let i = 0; i < n; i++) x.rect(i * w, 0, w * e + 0.5, H); }); break; }
      case 'reloj': { const R = Math.hypot(W, H); revelar(() => { x.moveTo(W / 2, H / 2); x.arc(W / 2, H / 2, R, -Math.PI / 2, -Math.PI / 2 + Math.max(0.001, e) * Math.PI * 2); x.closePath(); }); break; }
      case 'rombo': { const s = e * (W + H) * 0.55; revelar(() => { x.moveTo(W / 2, H / 2 - s); x.lineTo(W / 2 + s, H / 2); x.lineTo(W / 2, H / 2 + s); x.lineTo(W / 2 - s, H / 2); x.closePath(); }); break; }
      case 'corazon': case 'estrella': case 'tinta': {
        const s = Math.max(1, e * Math.max(W, H) * (tipo === 'estrella' ? 2.8 : 2.3));
        dib(A); x.save(); caminoFormaEV(x, tipo === 'tinta' ? 'mancha' : tipo, W / 2, H / 2, s, s); x.clip(); dib(B); x.restore(); break;
      }
      case 'puertas': dib(B); x.save(); x.beginPath(); x.rect(0, 0, W / 2, H); x.clip(); dib(A, -e * W / 2, 0); x.restore(); x.save(); x.beginPath(); x.rect(W / 2, 0, W / 2, H); x.clip(); dib(A, e * W / 2, 0); x.restore(); break;
      case 'abrirVertical': dib(B); x.save(); x.beginPath(); x.rect(0, 0, W, H / 2); x.clip(); dib(A, 0, -e * H / 2); x.restore(); x.save(); x.beginPath(); x.rect(0, H / 2, W, H / 2); x.clip(); dib(A, 0, e * H / 2); x.restore(); break;
      case 'pixelar': {
        const fuerza = Math.sin(p * Math.PI), tam = Math.max(1, 1 + fuerza * Math.min(W, H) / 14), w = Math.max(1, Math.round(W / tam)), h = Math.max(1, Math.round(H / tam));
        if (!lienzoPixEV) lienzoPixEV = document.createElement('canvas');
        lienzoPixEV.width = w; lienzoPixEV.height = h;
        const px = lienzoPixEV.getContext('2d'); px.clearRect(0, 0, w, h); px.drawImage(p < 0.5 ? A : B, 0, 0, w, h);
        x.imageSmoothingEnabled = false; x.drawImage(lienzoPixEV, 0, 0, W, H); x.imageSmoothingEnabled = true; break;
      }
      case 'rebote': dib(A); dib(B, 0, -(1 - rebotarEV(p)) * H); break;
      case 'zoomAdentro': escalado(A, 1 - 0.3 * e, 1 - e); escalado(B, 1.5 - 0.5 * e, e); break;
      default: x.restore(); return antes.apply(this, arguments);
    }
    x.restore();
  };
}

/* ---------- capas: fotos fijas para el lado que no está «en vivo» ---------- */
{ const antes = snapsNecesariosEV;
  snapsNecesariosEV = function(){
    const out = antes.apply(this, arguments);
    for (const k of capasEV()){
      if (!transCapaActivaEV(k)) continue;
      const p = pegadaAntesEV(k);
      [[p, (p.ini || 0) + p.dur], [k, k.ini || 0]].forEach(([c, tt]) => {
        const m = EV.medios[c.blob], cl = claveSnap(c.blob, tt);
        if (m && m.tipo === 'video' && !EV.snaps[cl] && !(EV.snapsFallidos && EV.snapsFallidos.has(cl)) && !out.some(o => claveSnap(o[0], o[1]) === cl)) out.push([c.blob, tt]);
      });
    }
    return out;
  };
}

/* ---------- ¿a quién se le pone la transición? (pista de Video o capas) ---------- */
function destinoTransCapaEV(){
  if (EV.sel && EV.sel.tipo === 'clip') return null;
  const cand = [];
  if (EV.trCapa) cand.push(capasEV().find(k => k.id === EV.trCapa));
  const s = capaSel(); if (s){ cand.push(s, pegadaDespuesEV(s)); }
  for (const k of cand) if (k && pegadaAntesEV(k)) return k;
  if (EV.p.clips.length < 2) return capasEV().slice().sort((a, b) => a.linea - b.linea || a.inicio - b.inicio).find(k => pegadaAntesEV(k)) || null;
  return null;
}
{ const antes = destinoTransEV;
  destinoTransEV = function(){ return destinoTransCapaEV() || antes.apply(this, arguments); };
}
{ const antes = pintarTransEV;
  pintarTransEV = function(){
    const g = $('evTransGrid'); if (!g) return;
    const k = destinoTransCapaEV();
    if (!k){
      antes.apply(this, arguments);
      if (EV.p.clips.length < 2) $('evTrInfo').textContent = 'Para una transición se necesitan dos partes pegadas: dos clips en la pista de Video, o dos capas una tras otra en la misma línea (puedes partir una con ✂ Dividir).';
      return;
    }
    const p = pegadaAntesEV(k), actual = (k.trans && k.trans.tipo) || 'ninguna';
    $('evTrInfo').innerHTML = `En la <b>Capa ${k.linea + 1}</b>: entre <b>${esc(p.nombre)}</b> y <b>${esc(k.nombre)}</b>. Toca una para verla.`;
    g.innerHTML = Object.entries(TRANS_EV).map(([t, n]) => `<button class="trTile${t === actual ? ' on' : ''}" data-tr="${t}"><span class="trCaja"><i class="trA">A</i><i class="trB">B</i></span><small>${n}</small></button>`).join('');
    $('evTrDur').value = (k.trans && k.trans.dur) || 0.6; $('evTrDurTxt').textContent = (+$('evTrDur').value).toFixed(1) + ' s';
    g.querySelectorAll('.trTile').forEach(b => b.onclick = () => {
      const t = b.dataset.tr; EV.trElegida = t; EV.trCapa = k.id;
      k.trans = t === 'ninguna' ? null : { tipo:t, dur:+$('evTrDur').value };
      guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); verTransEV(k);
    });
  };
}
{ const antes = verTransEV;
  verTransEV = function(c){
    if (!c || !capasEV().includes(c)) return antes.apply(this, arguments);
    const d = c.trans ? c.trans.dur : 0.6;
    if (EV.play) reproducirEV(false);
    verEnEV(Math.max(0, c.inicio - d / 2 - 0.6)); EV.pararEn = Math.min(totalEV(), c.inicio + d / 2 + 0.6);
    prepararSnapsEV().then(() => { const fin = EV.pararEn; reproducirEV(true); EV.pararEn = fin; });
  };
}
// «en todos los cortes» y «quitar todas» también cuentan los cortes entre capas
(function(){
  const todos = $('evTrTodos'), quitar = $('evTrQuitar'); if (!todos || !quitar) return;
  todos.onclick = () => {
    const pares = capasEV().filter(k => pegadaAntesEV(k));
    if (EV.p.clips.length < 2 && !pares.length) return toast('No hay cortes todavía: pon dos clips o dos capas pegadas');
    const t = !EV.trElegida || EV.trElegida === 'ninguna' ? 'disolver' : EV.trElegida, d = +$('evTrDur').value;
    EV.p.clips.forEach((c, i) => { if (i) c.trans = { tipo:t, dur:d }; });
    pares.forEach(k => { k.trans = { tipo:t, dur:d }; });
    guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); toast('🔀 «' + TRANS_EV[t] + '» en todos los cortes');
  };
  quitar.onclick = () => { EV.p.clips.forEach(c => { c.trans = null; }); capasEV().forEach(k => { k.trans = null; }); guardarProyectoEV(); pintarLineaEV(); pintarTransEV(); };
})();

/* ---------- el rombo ◇ entre dos capas pegadas en la línea de tiempo ---------- */
{ const antes = pintarCapasLineaEV;
  pintarCapasLineaEV = function(){
    antes.apply(this, arguments);
    document.querySelectorAll('#evCapas .evPistaCapa').forEach(row => {
      const l = +row.dataset.linea;
      capasEV().filter(k => k.linea === l && pegadaAntesEV(k)).forEach(k => {
        const on = transCapaActivaEV(k), b = document.createElement('button');
        b.className = 'transEv' + (on ? ' on' : ''); b.style.left = (90 + k.inicio * EV.pps - 11) + 'px';
        b.textContent = on ? '◆' : '◇'; b.title = on ? 'Transición: ' + TRANS_EV[k.trans.tipo] : 'Poner una transición';
        b.setAttribute('aria-label', b.title);
        b.onpointerdown = e => e.stopPropagation();
        b.onclick = () => { EV.trCapa = k.id; EV.sel = { tipo:'capa', id:k.id }; EV.selCapas = new Set([k.id]); verEnEV(k.inicio); pintarLineaEV(); tabEV('transiciones'); };
        row.appendChild(b);
      });
    });
  };
}
