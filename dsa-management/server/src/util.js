export function normTel(t) {
  if (t == null || String(t).trim() === '') return null;
  let d = String(t).replace(/[^\d+]/g, '');
  d = d.replace(/^\+?00?225/, '').replace(/^\+/, '');
  if (!/^\d{10}$/.test(d)) throw new Error('Numéro invalide : 10 chiffres attendus (ex. 07 12 34 56 78)');
  return '+225' + d;
}
export const clean = (s) => (s == null ? null : String(s).trim().replace(/\s+/g, ' ') || null);
export const wrap = (fn) => (req, res, next) => fn(req, res, next).catch((e) => {
  if (e.code === '23505') return res.status(409).json({ erreur: 'Cet enregistrement existe déjà (numéro ou date en double).' });
  if (e.statusCode) return res.status(e.statusCode).json({ erreur: e.message, ...e.extra });
  if (e.message?.startsWith('Numéro invalide')) return res.status(400).json({ erreur: e.message });
  console.error(e); res.status(500).json({ erreur: 'Erreur interne' });
});
export const http = (statusCode, message, extra = {}) => Object.assign(new Error(message), { statusCode, extra });
export const STATUTS = ['Nouveau', 'En suivi', 'Intégré', 'Injoignable', 'Pas de contact', 'Archivé'];
export const CANAUX = ['Appel', 'WhatsApp', 'SMS', 'Visite à domicile', "Dimanche à l'église"];

// Recherche tolérante : sans accents ni majuscules ; les chiffres sont comparés sans espaces ni « +225 ».
export const sansAccents = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const SQL_NOM = "translate(lower(v.nom||' '||v.prenoms),'àâäéèêëîïôöùûüçœ','aaaeeeeiioouuucoe')";
export function filtreRecherche(texte, params, where) {
  const t = String(texte || '').trim(); if (!t) return;
  const chiffres = t.replace(/\D/g, '');
  if (chiffres.length >= 3 && chiffres.length >= t.replace(/\s/g, '').length - 1) {
    params.push('%' + chiffres.replace(/^225/, '') + '%');
    where.push(`regexp_replace(coalesce(v.telephone,''),'\\D','','g') LIKE $${params.length}`);
    return;
  }
  for (const mot of sansAccents(t).split(/\s+/).filter(Boolean)) {
    params.push('%' + mot.replace(/[%_]/g, '') + '%');
    where.push(`(${SQL_NOM} LIKE $${params.length} OR lower(v.code_visiteur) LIKE $${params.length})`);
  }
}
