import express from 'express';
import ExcelJS from 'exceljs';
import { q, pool, nextCode, log } from './db.js';
import { requireAuth, requireAdmin, sign, cookieOpts, COOKIE, verify, hash, mdpValide, MDP_REGLE } from './auth.js';
import { normTel, clean, wrap, http, STATUTS, CANAUX, filtreRecherche } from './util.js';

export const api = express.Router();

/* ---------- Authentification ---------- */
api.post('/auth/login', wrap(async (req, res) => {
  const email = clean(req.body.email)?.toLowerCase(); const mdp = req.body.mot_de_passe;
  const r = await q('SELECT * FROM utilisateurs WHERE email=$1', [email]);
  const u = r.rows[0];
  const ok = u && u.actif && await verify(String(mdp || ''), u.mot_de_passe_hash);
  if (!ok) { await log({ ip: req.ip }, 'connexion_echec', 'utilisateur', u?.id, { email }); throw http(401, 'Identifiants incorrects'); }
  await q('UPDATE utilisateurs SET derniere_connexion=NOW() WHERE id=$1', [u.id]);
  res.cookie(COOKIE, sign(u), cookieOpts());
  await log({ user: u, ip: req.ip }, 'connexion', 'utilisateur', u.id);
  res.json({ id: u.id, nom_complet: u.nom_complet, role: u.role, doit_changer_mdp: u.doit_changer_mdp });
}));
api.post('/auth/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });

api.use(requireAuth);

api.get('/auth/me', (req, res) => res.json(req.user));
api.post('/auth/change-password', wrap(async (req, res) => {
  const { ancien, nouveau } = req.body;
  const r = await q('SELECT mot_de_passe_hash FROM utilisateurs WHERE id=$1', [req.user.id]);
  if (!(await verify(String(ancien || ''), r.rows[0].mot_de_passe_hash))) throw http(400, 'Ancien mot de passe incorrect');
  if (!mdpValide(nouveau)) throw http(400, MDP_REGLE);
  await q('UPDATE utilisateurs SET mot_de_passe_hash=$1, doit_changer_mdp=FALSE WHERE id=$2', [await hash(nouveau), req.user.id]);
  await log(req, 'changement_mdp', 'utilisateur', req.user.id);
  res.json({ ok: true });
}));

/* ---------- Visiteurs ---------- */
const SEL = `SELECT v.*,
  (SELECT MIN(date_visite) FROM visites WHERE visiteur_id=v.id) AS premiere_visite,
  (SELECT MAX(date_visite) FROM visites WHERE visiteur_id=v.id) AS derniere_visite,
  (SELECT COUNT(*)::int FROM visites WHERE visiteur_id=v.id) AS nb_visites,
  (SELECT COUNT(*)::int FROM suivis WHERE visiteur_id=v.id) AS nb_suivis,
  (SELECT MAX(date_suivi) FROM suivis WHERE visiteur_id=v.id) AS dernier_suivi,
  COALESCE((SELECT accorde FROM v_consentements_actuels c WHERE c.visiteur_id=v.id AND type_contact='appel'),FALSE) AS appel_autorise,
  COALESCE((SELECT accorde FROM v_consentements_actuels c WHERE c.visiteur_id=v.id AND type_contact='whatsapp'),FALSE) AS whatsapp_autorise
  FROM visiteurs v`;

api.get('/visiteurs', wrap(async (req, res) => {
  const { q: s, statut, sans_tel, origine, membres, lettre } = req.query; const p = []; const w = [];
  filtreRecherche(s, p, w);
  if (statut) { p.push(statut); w.push(`v.statut=$${p.length}`); }
  if (origine) { p.push(origine); w.push(`v.origine=$${p.length}`); }
  if (sans_tel === '1') w.push('v.telephone IS NULL');
  if (membres === '1') w.push('v.date_adhesion IS NOT NULL');
  if (membres === '0') w.push('v.date_adhesion IS NULL');
  if (lettre && /^[A-Za-z]$/.test(lettre)) { p.push(lettre.toLowerCase() + '%'); w.push(`translate(lower(v.nom),'àâäéèêëîïôöùûüç','aaaeeeeiioouuuc') LIKE $${p.length}`); }
  const r = await q(`${SEL} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY lower(v.nom), lower(v.prenoms), v.id LIMIT 2000`, p);
  res.json(r.rows);
}));

// Recherche instantanée (barre du haut) : nom, prénoms, code ou numéro de téléphone.
api.get('/recherche', wrap(async (req, res) => {
  const p = []; const w = []; filtreRecherche(req.query.q, p, w);
  if (!w.length) return res.json([]);
  const r = await q(`SELECT v.id,v.code_visiteur,v.nom,v.prenoms,v.telephone,v.statut,v.date_adhesion FROM visiteurs v WHERE ${w.join(' AND ')} ORDER BY lower(v.nom), lower(v.prenoms) LIMIT 8`, p);
  res.json(r.rows);
}));

async function trouverDoublons(nom, prenoms, tel, exclureId = 0) {
  const r = await q(`SELECT id,code_visiteur,nom,prenoms,telephone FROM visiteurs WHERE id<>$4 AND
    ((telephone IS NOT NULL AND telephone=$3) OR (lower(nom)=lower($1) AND lower(prenoms)=lower($2)))`, [nom, prenoms, tel, exclureId]);
  return r.rows;
}

api.post('/visiteurs', wrap(async (req, res) => {
  const b = req.body; const nom = clean(b.nom)?.toUpperCase(); const prenoms = clean(b.prenoms) || '';
  if (!nom) throw http(400, 'Le nom est obligatoire');
  const tel = normTel(b.telephone);
  const date = b.date_visite || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw http(400, 'Date de visite invalide');
  const d = await trouverDoublons(nom, prenoms, tel);
  if (d.length && !b.forcer) throw http(409, 'Cette personne existe peut-être déjà.', { doublons: d });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const code = await nextCode(client);
    const v = await client.query(`INSERT INTO visiteurs(code_visiteur,nom,prenoms,telephone,quartier,personne_invitation,confie_a,sujet_priere,origine)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,'Dimanche') RETURNING *`, [code, nom, prenoms, tel, clean(b.quartier), clean(b.personne_invitation), clean(b.confie_a), clean(b.sujet_priere)]);
    await client.query('INSERT INTO visites(visiteur_id,date_visite,observations) VALUES($1,$2,$3)', [v.rows[0].id, date, clean(b.observations)]);
    for (const [t, k] of [['appel', 'consentement_appel'], ['whatsapp', 'consentement_whatsapp']])
      if (b[k]) await client.query('INSERT INTO consentements(visiteur_id,type_contact,accorde,date_autorisation,source,utilisateur_id) VALUES($1,$2,TRUE,$3,$4,$5)', [v.rows[0].id, t, date, 'Formulaire dimanche', req.user.id]);
    await client.query('COMMIT');
    await log(req, 'creation_visiteur', 'visiteur', v.rows[0].id, { code });
    res.status(201).json(v.rows[0]);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

api.get('/visiteurs/:id', wrap(async (req, res) => {
  const id = +req.params.id;
  const v = (await q(`${SEL} WHERE v.id=$1`, [id])).rows[0];
  if (!v) throw http(404, 'Introuvable');
  const [visites, suivis, consent] = await Promise.all([
    q('SELECT * FROM visites WHERE visiteur_id=$1 ORDER BY date_visite DESC', [id]),
    q('SELECT s.*, u.nom_complet AS agent FROM suivis s LEFT JOIN utilisateurs u ON u.id=s.utilisateur_id WHERE visiteur_id=$1 ORDER BY date_suivi DESC', [id]),
    q('SELECT c.*, u.nom_complet AS agent FROM consentements c LEFT JOIN utilisateurs u ON u.id=c.utilisateur_id WHERE visiteur_id=$1 ORDER BY id DESC', [id])]);
  await log(req, 'consultation_fiche', 'visiteur', id);
  res.json({ ...v, visites: visites.rows, suivis: suivis.rows, consentements: consent.rows });
}));

api.put('/visiteurs/:id', wrap(async (req, res) => {
  const id = +req.params.id; const b = req.body;
  const nom = clean(b.nom)?.toUpperCase(); if (!nom) throw http(400, 'Le nom est obligatoire');
  if (b.statut && !STATUTS.includes(b.statut)) throw http(400, 'Statut invalide');
  const r = await q(`UPDATE visiteurs SET nom=$1,prenoms=$2,telephone=$3,quartier=$4,personne_invitation=$5,confie_a=$6,sujet_priere=$7,statut=COALESCE($8,statut),a_verifier=$9 WHERE id=$10 RETURNING *`,
    [nom, clean(b.prenoms) || '', normTel(b.telephone), clean(b.quartier), clean(b.personne_invitation), clean(b.confie_a), clean(b.sujet_priere), b.statut || null, clean(b.a_verifier), id]);
  if (!r.rows[0]) throw http(404, 'Introuvable');
  await log(req, 'modification_visiteur', 'visiteur', id);
  res.json(r.rows[0]);
}));

api.post('/visiteurs/:id/visites', wrap(async (req, res) => {
  const id = +req.params.id; const date = req.body.date_visite;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw http(400, 'Date de visite invalide');
  const r = await q('INSERT INTO visites(visiteur_id,date_visite,observations) VALUES($1,$2,$3) RETURNING *', [id, date, clean(req.body.observations)]);
  await log(req, 'ajout_visite', 'visiteur', id, { date });
  res.status(201).json(r.rows[0]);
}));

api.post('/visiteurs/:id/consentements', wrap(async (req, res) => {
  const id = +req.params.id; const { type_contact, accorde, source, date_autorisation } = req.body;
  if (!['appel', 'whatsapp'].includes(type_contact)) throw http(400, 'Type de contact invalide');
  const r = await q('INSERT INTO consentements(visiteur_id,type_contact,accorde,date_autorisation,source,utilisateur_id) VALUES($1,$2,$3,COALESCE($4,CURRENT_DATE),$5,$6) RETURNING *',
    [id, type_contact, !!accorde, date_autorisation || null, clean(source), req.user.id]);
  await log(req, accorde ? 'consentement_accorde' : 'consentement_retire', 'visiteur', id, { type_contact });
  res.status(201).json(r.rows[0]);
}));

api.post('/visiteurs/:id/suivis', wrap(async (req, res) => {
  const id = +req.params.id; const b = req.body;
  if (!CANAUX.includes(b.canal)) throw http(400, 'Canal invalide');
  const need = b.canal === 'Appel' ? 'appel' : b.canal === 'WhatsApp' ? 'whatsapp' : null;
  if (need) {
    const c = await q('SELECT accorde FROM v_consentements_actuels WHERE visiteur_id=$1 AND type_contact=$2', [id, need]);
    if (!c.rows[0]?.accorde) throw http(409, `Pas d'accord enregistré pour ${need === 'appel' ? 'les appels' : 'WhatsApp'}. Enregistrez d'abord le consentement de la personne.`);
  }
  const r = await q('INSERT INTO suivis(visiteur_id,utilisateur_id,canal,resultat,prochaine_relance,observations) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
    [id, req.user.id, b.canal, clean(b.resultat), b.prochaine_relance || null, clean(b.observations)]);
  await q("UPDATE visiteurs SET statut='En suivi' WHERE id=$1 AND statut='Nouveau'", [id]);
  await log(req, 'ajout_suivi', 'visiteur', id, { canal: b.canal });
  res.status(201).json(r.rows[0]);
}));

/* ---------- Membres du Centre EDEN ---------- */
api.post('/visiteurs/:id/adhesion', wrap(async (req, res) => {
  const id = +req.params.id; const d = req.body?.date_adhesion || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw http(400, 'Date invalide');
  const r = await q("UPDATE visiteurs SET date_adhesion=$1, statut='Intégré' WHERE id=$2 RETURNING id,nom,prenoms,date_adhesion,statut", [d, id]);
  if (!r.rows[0]) throw http(404, 'Introuvable');
  await log(req, 'adhesion_eden', 'visiteur', id, { date: d });
  res.json(r.rows[0]);
}));
api.delete('/visiteurs/:id/adhesion', wrap(async (req, res) => {
  const id = +req.params.id;
  const r = await q("UPDATE visiteurs SET date_adhesion=NULL, statut='En suivi' WHERE id=$1 RETURNING id", [id]);
  if (!r.rows[0]) throw http(404, 'Introuvable');
  await log(req, 'retrait_adhesion_eden', 'visiteur', id);
  res.json({ ok: true });
}));

/* ---------- À relancer ---------- */
api.get('/a-relancer', wrap(async (req, res) => {
  const r = await q(`${SEL.replace('FROM visiteurs v', `, (SELECT prochaine_relance FROM suivis s WHERE s.visiteur_id=v.id ORDER BY date_suivi DESC LIMIT 1) AS prochaine_relance FROM visiteurs v`)}
    WHERE v.statut IN ('Nouveau','En suivi','Injoignable') AND (
      (SELECT prochaine_relance FROM suivis s WHERE s.visiteur_id=v.id ORDER BY date_suivi DESC LIMIT 1) <= CURRENT_DATE
      OR NOT EXISTS (SELECT 1 FROM suivis s WHERE s.visiteur_id=v.id))
    ORDER BY prochaine_relance NULLS FIRST, v.id LIMIT 500`);
  res.json(r.rows);
}));

/* ---------- Statistiques ---------- */
api.get('/stats', wrap(async (req, res) => {
  const [tot, mois, statut, origine, dim] = await Promise.all([
    q(`SELECT (SELECT COUNT(*)::int FROM visiteurs) AS personnes, (SELECT COUNT(*)::int FROM visites) AS visites,
       (SELECT COUNT(*)::int FROM visiteurs WHERE telephone IS NULL) AS sans_tel,
       (SELECT COUNT(*)::int FROM visiteurs WHERE date_adhesion IS NOT NULL) AS membres_eden,
       (SELECT COUNT(*)::int FROM visiteurs v WHERE NOT EXISTS(SELECT 1 FROM suivis s WHERE s.visiteur_id=v.id)) AS jamais_suivis,
       (SELECT COUNT(*)::int FROM suivis WHERE date_suivi >= date_trunc('month',NOW())) AS suivis_mois,
       (SELECT COUNT(*)::int FROM v_consentements_actuels WHERE type_contact='appel' AND accorde) AS appel_ok,
       (SELECT COUNT(*)::int FROM v_consentements_actuels WHERE type_contact='whatsapp' AND accorde) AS whatsapp_ok`),
    q(`SELECT to_char(date_trunc('month',date_visite),'YYYY-MM') AS mois, COUNT(*)::int AS n FROM visites GROUP BY 1 ORDER BY 1`),
    q('SELECT statut, COUNT(*)::int AS n FROM visiteurs GROUP BY 1 ORDER BY 2 DESC'),
    q('SELECT origine, COUNT(*)::int AS n FROM visiteurs GROUP BY 1 ORDER BY 2 DESC'),
    q(`SELECT date_visite, COUNT(*)::int AS n FROM visites GROUP BY 1 ORDER BY 1 DESC LIMIT 8`)]);
  res.json({ ...tot.rows[0], par_mois: mois.rows, par_statut: statut.rows, par_origine: origine.rows, derniers_dimanches: dim.rows });
}));

/* ---------- Export Excel ---------- */
api.get('/export/visiteurs.xlsx', wrap(async (req, res) => {
  const r = await q(`${SEL} ORDER BY v.code_visiteur`);
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Visiteurs');
  ws.columns = [['Code', 'code_visiteur', 12], ['Nom', 'nom', 18], ['Prénoms', 'prenoms', 24], ['Téléphone', 'telephone', 16], ['Quartier', 'quartier', 16],
    ['Invité par', 'personne_invitation', 20], ['Membre Centre EDEN depuis', 'date_adhesion', 16], ['Confiée à', 'confie_a', 22], ['Sujet de prière', 'sujet_priere', 30], ['Statut', 'statut', 14], ['Origine', 'origine', 16],
    ['1re visite', 'premiere_visite', 12], ['Dernière visite', 'derniere_visite', 14], ['Nb visites', 'nb_visites', 10], ['Nb suivis', 'nb_suivis', 10],
    ['Appel autorisé', 'appel_autorise', 12], ['WhatsApp autorisé', 'whatsapp_autorise', 14]].map(([header, key, width]) => ({ header, key, width }));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6A1B6E' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: 'A1', to: 'Q1' };
  for (const v of r.rows) ws.addRow({ ...v, appel_autorise: v.appel_autorise ? 'Oui' : 'Non', whatsapp_autorise: v.whatsapp_autorise ? 'Oui' : 'Non' });
  await log(req, 'export_excel', 'visiteur', null, { lignes: r.rows.length });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="DSA-visiteurs.xlsx"');
  await wb.xlsx.write(res); res.end();
}));

/* ---------- Utilisateurs (admin) ---------- */
api.get('/utilisateurs', requireAdmin, wrap(async (req, res) => {
  res.json((await q('SELECT id,nom_complet,email,role,actif,derniere_connexion FROM utilisateurs ORDER BY id')).rows);
}));
api.post('/utilisateurs', requireAdmin, wrap(async (req, res) => {
  const { nom_complet, email, role, mot_de_passe } = req.body;
  if (!clean(nom_complet) || !clean(email)) throw http(400, 'Nom et email obligatoires');
  if (!mdpValide(mot_de_passe)) throw http(400, MDP_REGLE);
  const r = await q("INSERT INTO utilisateurs(nom_complet,email,mot_de_passe_hash,role) VALUES($1,$2,$3,$4) RETURNING id,nom_complet,email,role,actif",
    [clean(nom_complet), clean(email).toLowerCase(), await hash(mot_de_passe), role === 'admin' ? 'admin' : 'agent']);
  await log(req, 'creation_utilisateur', 'utilisateur', r.rows[0].id);
  res.status(201).json(r.rows[0]);
}));
api.patch('/utilisateurs/:id', requireAdmin, wrap(async (req, res) => {
  const id = +req.params.id; const { actif, role, mot_de_passe } = req.body;
  if (id === req.user.id && (actif === false || role === 'agent')) throw http(400, 'Vous ne pouvez pas retirer vos propres droits.');
  if (mot_de_passe !== undefined) {
    if (!mdpValide(mot_de_passe)) throw http(400, MDP_REGLE);
    await q('UPDATE utilisateurs SET mot_de_passe_hash=$1, doit_changer_mdp=TRUE WHERE id=$2', [await hash(mot_de_passe), id]);
  }
  if (actif !== undefined) await q('UPDATE utilisateurs SET actif=$1 WHERE id=$2', [!!actif, id]);
  if (role) await q('UPDATE utilisateurs SET role=$1 WHERE id=$2', [role === 'admin' ? 'admin' : 'agent', id]);
  await log(req, 'modification_utilisateur', 'utilisateur', id);
  res.json({ ok: true });
}));
api.get('/journal', requireAdmin, wrap(async (req, res) => {
  res.json((await q(`SELECT h.*, u.nom_complet FROM historique_actions h LEFT JOIN utilisateurs u ON u.id=h.utilisateur_id ORDER BY h.id DESC LIMIT 300`)).rows);
}));
