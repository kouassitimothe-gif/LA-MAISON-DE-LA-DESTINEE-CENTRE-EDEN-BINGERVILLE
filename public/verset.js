/* Écrit le verset du jour dès que sa place existe dans la page, pour éviter un décalage à l'affichage.
   Le partage, la copie et la collection sont gérés par app.js, avec le même calcul du jour. */
(() => {
  'use strict';
  const versets = ((window.EDEN || {}).verses || []).filter(v => Array.isArray(v) && v.length === 2);
  if (!versets.length) return;
  const [texte, reference] = versets[Math.floor(Date.now() / 864e5) % versets.length];
  document.querySelectorAll('[data-verset]').forEach(e => { e.textContent = ('« ' + texte + ' »').replace(/'/g, '’').replace(/« /g, '«\u00a0').replace(/\s?([:;!?])(?=\s|$)/g, '\u00a0$1').replace(/ »/g, '\u00a0»'); });
  document.querySelectorAll('[data-reference]').forEach(e => { e.textContent = reference; });
})();
