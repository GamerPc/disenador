/* =========================================================
   PÁGINA DE INICIO: SIEMPRE LA VERSIÓN COMPLETA
   Por decisión de la dueña, la página principal es la completa (buscador, «Empieza en blanco»,
   atajos y todas las plantillas), también en modo sencillo. El paso guiado de «opciones fáciles»
   no se muestra; el modo sencillo sigue cambiando solo el editor (donde se diseña).
   ========================================================= */
(function(){
  const d = $('inicioApp'); if (!d) return;
  const completa = () => { if (!d.classList.contains('mostrarTodo')) d.classList.add('mostrarTodo'); const f = $('inFacil'); if (f && !f.hidden) f.hidden = true; };
  completa();
  new MutationObserver(completa).observe(d, { attributes:true, attributeFilter:['class'] });
  const f = $('inFacil'); if (f) new MutationObserver(() => { if (!f.hidden) f.hidden = true; }).observe(f, { attributes:true, attributeFilter:['hidden'] });
  if (typeof repintarInicio === 'function') repintarInicio();
})();
