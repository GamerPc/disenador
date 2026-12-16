/* =========================================================
   CALIDAD DEL VIDEO (v102): Normal (720p) o Alta (1080p)
   Junto a «Formato». En Alta el lienzo y el video exportado salen en
   1920×1080 (o 1080×1920 vertical) y con el doble de datos por segundo,
   para que la grabación no pierda nitidez. Se recuerda la elección.
   ========================================================= */
const CALIDADES_EV = {
  normal:{ n:'Normal (720p)', tam:FORMATOS_EV, bps:6e6 },
  alta:{ n:'Alta (1080p)', tam:{ '16:9':[1920, 1080], '9:16':[1080, 1920], '1:1':[1080, 1080], '4:5':[1080, 1350] }, bps:12e6 }
};
const calidadEV = () => CALIDADES_EV[leerLS('disenador_calidadVideo') || 'alta'] ? (leerLS('disenador_calidadVideo') || 'alta') : 'alta';
(() => {
  const fmt = $('evFormato'); if (!fmt || $('evCalidad')) return;
  const l = document.createElement('label'); l.className = 'evFmt';
  l.innerHTML = `Calidad <select id="evCalidad">${Object.entries(CALIDADES_EV).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select>`;
  fmt.closest('label').after(l);
  const sel = l.querySelector('select'); sel.value = calidadEV();
  sel.onchange = () => { guardarLS('disenador_calidadVideo', sel.value); ajustarLienzoEV(); verEnEV(EV.t); toast(sel.value === 'alta' ? '✨ Calidad alta: tu video saldrá en 1080p' : 'Calidad normal: 720p (más ligero y rápido de exportar)'); };
})();
// un solo cambio de tamaño (antes pasaba por 720p y luego 1080p)
ajustarLienzoEV = function(){
  if (!CALIDADES_EV[calidadEV()].tam[EV.p.formato]) EV.p.formato = '16:9';
  const [w, h] = CALIDADES_EV[calidadEV()].tam[EV.p.formato], cv = $('evLienzo');
  if (EV.exportando) return;          // nunca se cambia el tamaño mientras se crea el video
  if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  $('evFormato').value = EV.p.formato;
};
