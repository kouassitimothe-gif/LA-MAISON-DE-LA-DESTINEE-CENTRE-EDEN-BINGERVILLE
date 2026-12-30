/* La Maison de la Destinée, Centre Eden : comportements du site.
   Les textes, événements, vidéos et versets viennent de content.js.
   Les horaires des cultes sont lus dans index.html (attributs data-*). */
(() => {
'use strict';

const DATA = window.EDEN || {};
const WHATSAPP = '2250172432121';
const LIEU = 'Cité Marina, Bingerville, Côte d’Ivoire';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Outils ---------- */
/* Espaces insécables de la typographie française : jamais de « : » ou de « » » seul en début de ligne. */
const typo = s => String(s).replace(/'/g, '’').replace(/« /g, '«\u00a0').replace(/\s?([:;!?])(?=\s|$)/g, '\u00a0$1').replace(/ »/g, '\u00a0»');
function creer(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = typo(texte);
  return e;
}
/* Abidjan est à l'heure UTC toute l'année : aucun décalage à gérer. */
const formater = (d, options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Abidjan', ...options }).format(d);
const heure = d => { const h = d.getUTCHours(), m = d.getUTCMinutes(); return h + 'h' + (m ? String(m).padStart(2, '0') : ''); };
const majuscule = s => s.charAt(0).toUpperCase() + s.slice(1);
const IMAGES = window.EDEN_IMAGES || {}, AGENDA = window.EDEN_AGENDA;
const lienCarte = lieu => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lieu);
const lienWhatsApp = (texte, numero = '') => 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texte);
const sansAccents = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").toLowerCase();

function externe(a, href) { a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
function icone(nom) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', { lecture: 'M5 3l16 9-16 9z' }[nom]); svg.append(p);
  return svg;
}
function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob), a = creer('a');
  a.href = url; a.download = nom; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- Menu mobile ---------- */
const nav = $('#nav'), menu = $('.menu');
function basculerMenu(ouvrir) {
  nav.classList.toggle('ouvert', ouvrir);
  menu.setAttribute('aria-expanded', String(ouvrir));
  $('span', menu).textContent = ouvrir ? 'Fermer' : 'Menu';
}
if (nav && menu) {
  menu.addEventListener('click', () => basculerMenu(!nav.classList.contains('ouvert')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) basculerMenu(false); });
  document.addEventListener('click', e => { if (nav.classList.contains('ouvert') && !e.target.closest('.entete')) basculerMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('ouvert')) { basculerMenu(false); menu.focus(); } });
}
$$('[data-annee]').forEach(e => { e.textContent = new Date().getUTCFullYear(); });

/* ---------- Événements ---------- */
const evenements = (DATA.events || [])
  .filter(e => e && e.title && Number.isFinite(Date.parse(e.start)))
  .map(e => {
    const debut = new Date(e.start);
    const fin = Number.isFinite(Date.parse(e.end)) ? new Date(e.end) : null;
    const lastStart=e.lastDay ? new Date(e.lastDay+'T'+debut.toISOString().slice(11,19)+'Z') : debut;
    const archive = Number.isFinite(Date.parse(e.archiveAfter)) ? new Date(e.archiveAfter) : new Date((fin || lastStart).getTime() + 6 * 3600e3);
    return { ...e, debut, fin, archive };
  });
const aVenir = () => evenements.filter(e => e.archive > new Date()).sort((a, b) => a.debut - b.debut);
const period = e => {
  if (!e.lastDay) return majuscule(formater(e.debut,{weekday:'long',day:'numeric',month:'long'}))+' à '+heure(e.debut)+(e.fin?', jusqu’à '+heure(e.fin):'');
  const last=new Date(e.lastDay+'T00:00:00Z');
  return 'Du '+formater(e.debut,{day:'numeric',month:'long'})+' au '+formater(last,{day:'numeric',month:'long',year:'numeric'})+' à '+heure(e.debut)+' chaque jour';
};
const passes = () => evenements.filter(e => e.archive <= new Date()).sort((a, b) => b.debut - a.debut);

function carteEvenement(e, futur) {
  const carte = creer('article', 'evenement'), date = creer('div', 'date'), corps = creer('div');
  date.append(creer('b', e.lastDay?'date-range':'', String(e.debut.getUTCDate())+(e.lastDay?'–'+new Date(e.lastDay+'T00:00:00Z').getUTCDate():'')), majuscule(formater(e.debut, { month: 'long', year: 'numeric' })));
  if (futur) {
    const t = Date.now(), s = AGENDA.seance(e, t);
    if (s) {
      const jours = Math.floor(s.debut / 864e5) - Math.floor(t / 864e5), proche = AGENDA.proche(s.debut, t);
      const texte = s.debut <= t ? 'En ce moment' : (proche ? proche + ' à ' + AGENDA.heure(s.debut) : jours <= 30 ? 'Dans ' + jours + ' jours' : '');
      if (texte) corps.append(creer('p', 'pastille', texte + (e.lastDay && s.dernier && jours < 2 ? ' · dernier jour' : '')));
    }
  }
  corps.append(creer('h3', '', e.title));
  corps.append(creer('p', '', period(e)));
  if (e.location) corps.append(creer('p', '', e.location));
  if (e.description) corps.append(creer('p', '', e.description));
  let affiches;
  if (e.posters?.length) {
    affiches=creer('div','affiches-evenement');
    affiches.dataset.count=String(Math.min(e.posters.length,3));
    for(const p of e.posters){
      const a=externe(creer('a','affiche-evenement'),p.url);a.setAttribute('aria-label','Agrandir : '+p.alt);
      const img=creer('img'),taille=IMAGES[p.url];img.loading='lazy';img.decoding='async';
      if(taille){img.width=taille.w;img.height=taille.h;if(taille.srcset){img.sizes='(max-width:820px) 78vw, 420px';img.srcset=taille.srcset;}}
      img.src=p.url;img.alt=p.alt;
      a.append(img);affiches.append(a);
    }
  }
  if (futur) {
    const numeros = String(e.contact || '').split('/').map(n => n.trim()).filter(Boolean);
    if (numeros.length) {
      const p = creer('p', '', 'Renseignements : ');
      numeros.forEach((n, i) => {
        const chiffres = n.replace(/\D/g, '');
        if (i) p.append(' ou ');
        if (chiffres.length === 10) { const a = creer('a', 'lien', n); a.href = 'tel:+225' + chiffres; p.append(a); } else p.append(n);
      });
      corps.append(p);
    }
    const actions = creer('div', 'actions');
    const agenda = creer('button', 'btn btn-or', 'Ajouter à mon agenda');
    agenda.type = 'button';
    agenda.addEventListener('click', () => exporterAgenda({ titre: e.title, debut: e.debut, fin: e.fin, lieu: e.location, description: e.description, dernierJour: e.lastDay }));
    actions.append(agenda);
    if (e.location) actions.append(externe(creer('a', 'btn btn-contour', 'Voir l’itinéraire'), lienCarte(e.location)));
    const invitation = e.title + '\n' + period(e) + '\n' + (e.location || '') + '\n' + (e.description || '') + (location.protocol.startsWith('http') ? '\n' + location.origin + location.pathname + '#evenements' : '');
    actions.append(externe(creer('a', 'btn btn-contour', 'Inviter sur WhatsApp'), lienWhatsApp(invitation)));
    corps.append(actions);
  }
  carte.append(date, corps);
  if(affiches)carte.append(affiches);
  return carte;
}
function afficherEvenements(futur) {
  const zone = $('#liste-evenements'), liste = futur ? aVenir() : passes();
  zone.replaceChildren(...(liste.length ? liste.map(e => carteEvenement(e, futur)) : [creer('p', 'vide', 'Le prochain événement sera annoncé ici. En attendant, rejoignez-nous à un culte de la semaine.')]));
}
if ($('#liste-evenements')) {
  const futur = aVenir().length>0 || passes().length===0;
  afficherEvenements(futur);
  const onglets = $('#onglets');
  onglets.hidden = !passes().length;
  $$('button',onglets).forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.liste==='avenir')===futur)));
  $$('button', onglets).forEach(b => b.addEventListener('click', () => {
    $$('button', onglets).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    afficherEvenements(b.dataset.liste === 'avenir');
  }));
  /* Données structurées Google pour les événements à venir. Google demande une adresse et une date. */
  aVenir().forEach(e => {
    const s = creer('script'); s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.start, ...(e.fin ? { endDate: e.end } : {}), description: e.description, ...(e.posters?.length ? { image: e.posters.map(p => new URL(p.url, location.href).href) } : {}), ...(e.lastDay && !e.fin ? { endDate: e.lastDay } : {}), eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', location: { '@type': 'Place', name: e.location, address: { '@type': 'PostalAddress', addressLocality: 'Bingerville', addressCountry: 'CI' } }, organizer: { '@type': 'Church', name: 'La Maison de la Destinée, Centre Eden' } });
    document.head.append(s);
  });
}

/* ---------- Cultes, compte à rebours, agenda ---------- */
const JOURS_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const cultes = $$('[data-culte]').map(li => {
  const [dh, dm] = li.dataset.debut.split(':').map(Number), [fh, fm] = li.dataset.fin.split(':').map(Number);
  return { li, nom: $('h3', li).textContent.trim(), jour: Number(li.dataset.jour), dh, dm, fh, fm };
});
/* Séance en cours, sinon la suivante. */
function seance(c, maintenant) {
  const debut = new Date(maintenant);
  debut.setUTCHours(c.dh, c.dm, 0, 0);
  debut.setUTCDate(debut.getUTCDate() + (c.jour - debut.getUTCDay() + 7) % 7);
  let fin = new Date(debut); fin.setUTCHours(c.fh, c.fm, 0, 0);
  if (fin <= maintenant) { debut.setUTCDate(debut.getUTCDate() + 7); fin = new Date(debut); fin.setUTCHours(c.fh, c.fm, 0, 0); }
  return { nom: c.nom, debut, fin };
}
const compte = $('#compte');
function actualiser() {
  const t = new Date();
  const speciaux = aVenir().flatMap(e => {
    const s = AGENDA.seance(e, t.getTime());
    return s ? [{ nom: e.title, debut: new Date(s.debut), fin: new Date(s.fin), lieu: e.location, special: true }] : [];
  });
  /* À la même heure, l'événement spécial passe avant le culte habituel. */
  const suite = [...speciaux, ...cultes.map(c => seance(c, t))]
    .filter(r => r.fin > t).sort((a, b) => a.debut - b.debut || !!b.special - !!a.special)[0];
  if (!suite) return;
  const enCours = suite.debut <= t;
  const poser = (sel, texte) => { const e = $(sel); texte = typo(texte); if (e.textContent !== texte) e.textContent = texte; };
  poser('#prochain-libelle', enCours ? 'En ce moment' : 'Prochain rendez-vous');
  poser('#prochain-nom', suite.nom);
  const quand = enCours ? 'Depuis ' + heure(suite.debut) : (AGENDA.proche(suite.debut.getTime(), t.getTime()) || majuscule(formater(suite.debut, { weekday: 'long', day: 'numeric', month: 'long' }))) + ' à ' + heure(suite.debut);
  poser('#prochain-date', quand + ' · ' + (suite.lieu || 'Cité Marina, Bingerville'));
  compte.hidden = enCours;
  if (enCours) return;
  const s = Math.max(0, Math.floor((suite.debut - t) / 1000));
  const valeurs = { jours: Math.floor(s / 86400), heures: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, secondes: s % 60 };
  for (const [cle, v] of Object.entries(valeurs)) $('[data-c=' + cle + ']', compte).textContent = cle === 'jours' ? v : String(v).padStart(2, '0');
}
if (compte && cultes.length) { actualiser(); setInterval(actualiser, 1000); }

const dateICS = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const texteICS = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/* La norme limite les lignes à 75 octets : on replie sans couper un caractère accentué. */
function replier(ligne) {
  const enc = new TextEncoder(); let sortie = '', taille = 0;
  for (const car of ligne) { const n = enc.encode(car).length; if (taille + n > 74) { sortie += '\r\n '; taille = 1; } sortie += car; taille += n; }
  return sortie;
}
function exporterAgenda({ titre, debut, fin, lieu, description, chaqueSemaine, dernierJour }) {
  const uid = sansAccents(titre).replace(/[^a-z0-9]+/g, '-') + (chaqueSemaine ? '' : '-' + dateICS(debut)) + '@centre-eden';
  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Centre Eden//Site//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + dateICS(new Date()), 'DTSTART:' + dateICS(debut)];
  if (fin) lignes.push('DTEND:' + dateICS(fin));
  if (chaqueSemaine) lignes.push('RRULE:FREQ=WEEKLY;BYDAY=' + JOURS_ICS[debut.getUTCDay()]);
  if (dernierJour) lignes.push('RRULE:FREQ=DAILY;UNTIL='+dernierJour.replace(/-/g,'')+'T235959Z');
  lignes.push('SUMMARY:' + texteICS(titre), 'LOCATION:' + texteICS(lieu));
  if (description) lignes.push('DESCRIPTION:' + texteICS(description));
  lignes.push('END:VEVENT', 'END:VCALENDAR');
  telecharger(new Blob([lignes.map(replier).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }), 'centre-eden.ics');
}
cultes.forEach(c => $('button', c.li)?.addEventListener('click', () => {
  const s = seance(c, new Date());
  exporterAgenda({ titre: c.nom + ' (Centre Eden)', debut: s.debut, fin: s.fin, lieu: LIEU, chaqueSemaine: true });
}));

/* ---------- Parole du jour ---------- */
const versets = (DATA.verses || []).filter(v => Array.isArray(v) && v.length === 2);
if (versets.length) {
  const duJour = Math.floor(Date.now() / 864e5) % versets.length;
  let courant = duJour;
  const texte = () => '« ' + versets[courant][0] + ' » ' + versets[courant][1];
  const statut = $('#verset-statut');
  const montrer = i => {
    courant = i;
    $$('[data-verset]').forEach(e => { e.textContent = typo('« ' + versets[i][0] + ' »'); });
    $$('[data-reference]').forEach(e => { e.textContent = versets[i][1]; });
    $$('[data-partage-verset]').forEach(a => { a.href = lienWhatsApp(texte()); });
    $$('#collection button').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    if ($('#verset-moment')) $('#verset-moment').textContent = i === duJour ? majuscule(formater(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : 'Verset choisi dans la collection';
    if (statut) statut.textContent = '';
  };
  const collection = $('#collection');
  if (collection) versets.forEach((v, i) => {
    const li = creer('li'), b = creer('button', '', v[1]); b.type = 'button';
    b.addEventListener('click', () => { montrer(i); $('#verset-haut').scrollIntoView({ block: 'start' }); });
    li.append(b); collection.append(li);
  });
  montrer(duJour);

  $('#copier-verset')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(texte()); statut.textContent = 'Verset copié.'; }
    catch { statut.textContent = 'La copie est bloquée par votre navigateur. Sélectionnez le texte du verset pour le copier.'; }
  });
  $('#image-verset')?.addEventListener('click', async e => {
    const bouton = e.currentTarget; bouton.disabled = true;
    try {
      const fichier = new File([await imageVerset(versets[courant])], 'verset-centre-eden.png', { type: 'image/png' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [fichier] })) await navigator.share({ files: [fichier] });
      else { telecharger(fichier, fichier.name); statut.textContent = 'Image enregistrée dans vos téléchargements.'; }
    } catch (err) { if (err.name !== 'AbortError') statut.textContent = 'L’image n’a pas pu être créée. Utilisez « Copier le verset ».'; }
    bouton.disabled = false;
  });
  const cle = new Date().toISOString().slice(0, 10), citation = DATA.citations?.[cle];
  if (citation && $('#citation')) { $('#citation blockquote').textContent = '« ' + citation + ' »'; $('#citation').hidden = false; }
}
/* Image 1080 × 1920 pour les statuts WhatsApp : le verset sous le toit du logo. */
async function imageVerset([verset, reference]) {
  await Promise.all([document.fonts.load('400 80px Alegreya'), document.fonts.load('800 60px "Alegreya Sans"')]);
  const c = creer('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  x.fillStyle = '#3d1257'; x.fillRect(0, 0, 1080, 1920);
  x.strokeStyle = '#e9b44a'; x.lineWidth = 12; x.lineJoin = 'miter'; x.miterLimit = 10;
  x.beginPath(); [[1010, 560], [560, 200], [50, 610], [120, 610], [120, 1610], [850, 1610]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
  const couper = taille => {
    x.font = '400 ' + taille + 'px Alegreya, Georgia, serif';
    const lignes = []; let l = '';
    for (const mot of typo('« ' + verset + ' »').split(' ')) { const essai = l ? l + ' ' + mot : mot; if (x.measureText(essai).width > 790 && l) { lignes.push(l); l = mot; } else l = essai; }
    lignes.push(l); return lignes;
  };
  let taille = 92, lignes = couper(taille);
  while (lignes.length * taille * 1.2 > 760 && taille > 44) lignes = couper(taille -= 4);
  const haut = 1080 - (lignes.length * taille * 1.2) / 2;
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '400 ' + taille + 'px Alegreya, Georgia, serif';
  lignes.forEach((l, i) => x.fillText(l, 180, haut + (i + .5) * taille * 1.2));
  x.fillStyle = '#e9b44a'; x.font = '800 60px "Alegreya Sans", sans-serif'; x.fillText(reference, 180, haut + lignes.length * taille * 1.2 + 70);
  x.fillStyle = '#fff'; x.font = '800 46px "Alegreya Sans", sans-serif'; x.fillText('La Maison de la Destinée', 120, 1715);
  x.font = '400 40px "Alegreya Sans", sans-serif'; x.fillText('Centre Eden, Bingerville', 120, 1772);
  return new Promise((ok, non) => c.toBlob(b => b ? ok(b) : non(new Error('canvas')), 'image/png'));
}

/* ---------- Présentation et mentions : affichées seulement si remplies ---------- */
$$('[data-texte]').forEach(bloc => {
  const [groupe, champ] = bloc.dataset.texte.split('.'), v = String(DATA[groupe]?.[champ] || '').trim();
  if (!v || !bloc.hidden) return; /* déjà écrit par le serveur */
  $('[data-valeur]', bloc).textContent = v; bloc.hidden = false;
  bloc.closest('[data-groupe]')?.removeAttribute('hidden');
});

/* ---------- Prédications ---------- */
const videos = (DATA.videos || []).filter(v => v && typeof v.title === 'string' && /^[\w-]{11}$/.test(v.id));
function ligneVideo(v, balise) {
  const li = creer('li'), e = creer(balise), rond = creer('span', 'lecture');
  rond.append(icone('lecture'));
  e.append(rond, creer('span', '', v.title), creer('span', 'duree', v.duration || ''));
  li.append(e); return [li, e];
}
const extrait = $('#dernieres-videos');
if (extrait) videos.slice(0, 3).forEach(v => { const [li, a] = ligneVideo(v, 'a'); a.href = 'medias.html?v=' + v.id; extrait.append(li); });

const ecran = $('#ecran');
if (ecran && videos.length) {
  const liste = $('#videos'), recherche = $('#recherche'), affiche = ecran.innerHTML;
  let active = videos.find(v => v.id === new URLSearchParams(location.search).get('v')) || videos[0];
  function lancer() {
    /* YouTube n'est contacté qu'après ce clic. */
    const f = creer('iframe');
    f.title = active.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = 'https://www.youtube-nocookie.com/embed/' + active.id + '?autoplay=1&rel=0';
    ecran.replaceChildren(f);
  }
  function choisir(v, jouer) {
    active = v;
    $('#video-titre').textContent = typo(v.title);
    $('#video-youtube').href = 'https://www.youtube.com/watch?v=' + v.id;
    $('#video-partage').href = lienWhatsApp(v.title + '\nPasteur Paul-Caleb YAPI\nhttps://youtu.be/' + v.id);
    $$('button', liste).forEach(b => b.setAttribute('aria-current', String(b.dataset.id === v.id)));
    if (jouer) { lancer(); if (matchMedia('(max-width:820px)').matches) ecran.scrollIntoView({ block: 'center' }); }
    else { ecran.innerHTML = affiche; $('button', ecran).addEventListener('click', lancer); }
  }
  function lister() {
    const t = sansAccents(recherche.value.trim()), trouves = videos.filter(v => sansAccents(v.title).includes(t));
    liste.replaceChildren(...trouves.map(v => {
      const [li, b] = ligneVideo(v, 'button'); b.type = 'button'; b.dataset.id = v.id;
      b.setAttribute('aria-current', String(v.id === active.id));
      b.addEventListener('click', () => choisir(v, true)); return li;
    }));
    $('#recherche-statut').textContent = trouves.length ? (t ? trouves.length + (trouves.length > 1 ? ' prédications trouvées' : ' prédication trouvée') : '') : 'Aucune prédication ne contient ces mots. Essayez un mot plus court.';
  }
  recherche.addEventListener('input', lister);
  lister(); choisir(active, false);
}

/* ---------- Galerie et visionneuse ---------- */
const visionneuse = $('#visionneuse');
if (visionneuse) {
  const photos = $$('[data-photo]'), filtres = $('.galerie-filtres'), statut = $('.galerie-statut'), plus = $('#galerie-plus');
  const APERCU = 6, rubrique = b => $('span', b).textContent.trim();
  let actives = photos, tout = false;
  const montrer = () => {
    const visibles = tout ? actives : actives.slice(0, APERCU);
    photos.forEach(b => { b.hidden = !visibles.includes(b); });
    plus.hidden = visibles.length === actives.length;
    plus.textContent = 'Voir les ' + actives.length + ' photos';
  };
  /* Les filtres suivent les rubriques saisies dans l'administration : dès que deux rubriques existent. */
  const nombres = new Map();
  photos.forEach(b => nombres.set(rubrique(b), (nombres.get(rubrique(b)) || 0) + 1));
  const rubriques = [...nombres.keys()].filter(r => nombres.get(r) > 1).slice(0, 8);
  if (rubriques.length > 1) {
    const choix = ['Toutes', ...rubriques].map((r, i) => {
      const b = creer('button', '', r); b.type = 'button'; b.setAttribute('aria-pressed', String(!i));
      b.addEventListener('click', () => {
        actives = i ? photos.filter(p => rubrique(p) === r) : photos; tout = i > 0;
        choix.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        montrer(); statut.textContent = actives.length + (actives.length > 1 ? ' photos' : ' photo');
      });
      return b;
    });
    filtres.append(...choix); filtres.hidden = false;
  }
  plus.addEventListener('click', () => { const premiere = actives[APERCU]; tout = true; montrer(); premiere?.focus(); });
  if (photos.length) montrer();

  /* Une seule visionneuse pour la galerie et les affiches : liste de { url, alt }. */
  let serie = [], n = 0;
  const img = $('img', visionneuse);
  const voir = i => {
    n = (i + serie.length) % serie.length;
    const { url, alt } = serie[n], t = IMAGES[url];
    if (t) { img.width = t.w; img.height = t.h; } else { img.removeAttribute('width'); img.removeAttribute('height'); }
    img.src = url; img.alt = alt; $('p', visionneuse).textContent = alt;
    $('.visionneuse-rang', visionneuse).textContent = serie.length > 1 ? (n + 1) + ' / ' + serie.length : '';
    $$('[data-action="-1"],[data-action="1"]', visionneuse).forEach(b => { b.hidden = serie.length < 2; });
  };
  const ouvrir = (liste, i) => { serie = liste; voir(i); visionneuse.showModal(); };
  photos.forEach(b => b.addEventListener('click', () => ouvrir(actives.map(p => ({ url: p.dataset.photo, alt: $('img', p).alt })), actives.indexOf(b))));
  $('#liste-evenements')?.addEventListener('click', e => {
    const a = e.target.closest('.affiche-evenement');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const affiches = $$('.affiche-evenement', a.parentNode);
    ouvrir(affiches.map(x => ({ url: x.getAttribute('href'), alt: $('img', x).alt })), affiches.indexOf(a));
  });
  visionneuse.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.action;
    if (action === 'fermer' || e.target === visionneuse) visionneuse.close();
    else if (action) voir(n + Number(action));
  });
  visionneuse.addEventListener('keydown', e => { if (e.key === 'ArrowRight') voir(n + 1); if (e.key === 'ArrowLeft') voir(n - 1); });
  /* Glisser du doigt pour changer de photo. */
  let x0 = null;
  img.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  img.addEventListener('touchend', e => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 50) voir(n + (d < 0 ? 1 : -1)); }, { passive: true });
}

/* ---------- Formulaire : prépare un message WhatsApp, n'enregistre rien ---------- */
$('#formulaire')?.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.currentTarget), lire = c => String(f.get(c) || '').trim();
  if (!lire('message')) { $('#message').focus(); return; }
  const texte = 'Bonjour,\n\n' + 'Objet : ' + lire('sujet') + (lire('nom') ? '\nNom : ' + lire('nom') : '') + '\n\n' + lire('message');
  /* Sans « noopener » ici : window.open renverrait null même en cas de succès. */
  const w = window.open(lienWhatsApp(texte, WHATSAPP), '_blank');
  if (w) w.opener = null; else location.href = lienWhatsApp(texte, WHATSAPP);
});
})();
