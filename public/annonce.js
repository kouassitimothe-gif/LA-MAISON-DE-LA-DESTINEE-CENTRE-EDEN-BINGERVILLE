/* Bandeau d'annonce : le premier rendez-vous spécial des 21 prochains jours, sur toutes les pages.
   Chargé avant le reste de la page pour que le contenu ne se décale pas à l'affichage. */
(() => {
  'use strict';
  const JOUR = 864e5, HEURE = 3600e3;
  /* Séance en cours ou suivante d'un événement, null quand tout est passé.
     Un événement quotidien (dernier jour rempli) compte une séance par jour ; sans heure de fin, on suppose 2 heures. */
  function seance(e, t) {
    const premier = Date.parse(e.start), fin = Date.parse(e.end), archive = Date.parse(e.archiveAfter);
    if (!Number.isFinite(premier)) return null;
    if (!e.lastDay) {
      const f = fin || archive || premier + 6 * HEURE;
      return f > t ? { debut: premier, fin: f, dernier: true } : null;
    }
    const heureDebut = new Date(e.start).toISOString().slice(11, 19), dernier = Date.parse(e.lastDay + 'T' + heureDebut + 'Z');
    const duree = fin - premier > 0 && fin - premier < JOUR ? fin - premier : 2 * HEURE;
    for (let d = premier; d <= dernier; d += JOUR) if (d + duree > t) return { debut: d, fin: d + duree, dernier: d === dernier };
    return null;
  }
  /* « aujourd'hui », « demain » ou null. Abidjan est à l'heure UTC toute l'année. */
  const proche = (debut, t) => ({ 0: new Date(debut).getUTCHours() >= 17 ? 'Ce soir' : 'Aujourd’hui', 1: 'Demain' })[Math.floor(debut / JOUR) - Math.floor(t / JOUR)] || null;
  const heure = d => { const h = new Date(d), m = h.getUTCMinutes(); return h.getUTCHours() + 'h' + (m ? String(m).padStart(2, '0') : ''); };
  window.EDEN_AGENDA = { seance, proche, heure };

  const t = Date.now();
  const suivant = ((window.EDEN || {}).events || []).filter(e => e && e.title).map(e => ({ e, s: seance(e, t) }))
    .filter(x => x.s && x.s.debut - t < 21 * JOUR).sort((a, b) => a.s.debut - b.s.debut)[0];
  if (!suivant) return;
  const { e, s } = suivant, lien = document.getElementById('annonce'), cadre = lien.querySelector('.cadre');
  const jour = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Abidjan', weekday: 'long', day: 'numeric', month: 'long' }).format(s.debut);
  const quand = s.debut <= t ? 'En ce moment' : (proche(s.debut, t) || jour.charAt(0).toUpperCase() + jour.slice(1)) + ' à ' + heure(s.debut);
  const ajouter = (balise, texte) => { const n = document.createElement(balise); n.textContent = texte.replace(/« /g, '«\u00a0').replace(/ ([»:;!?])/g, '\u00a0$1'); cadre.append(n); };
  ajouter('span', quand);
  ajouter('span', e.title);
  ajouter('u', 'Voir les détails');
  lien.hidden = false;
})();
