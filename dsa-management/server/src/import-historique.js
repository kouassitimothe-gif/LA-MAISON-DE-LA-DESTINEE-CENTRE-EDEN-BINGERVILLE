// Importe l'historique issu de la liste PDF (db/historique.json). Relançable sans doublon.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { pool, migrate } from './db.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Les données réelles ne sont pas dans le dépôt Git (confidentielles). Chemin : HISTORIQUE_PATH (ex. /etc/secrets/historique.json sur Render) ou db/historique.json en local.
const fichier = process.env.HISTORIQUE_PATH || path.join(__dirname, '../../db/historique.json');
if (!fs.existsSync(fichier)) { console.log('Import ignoré : fichier historique introuvable (' + fichier + ').'); process.exit(0); }
const data = JSON.parse(fs.readFileSync(fichier, 'utf8'));
await migrate();
const c = await pool.connect(); let crees = 0, visites = 0;
try {
  await c.query('BEGIN');
  for (const p of data) {
    const ex = await c.query('SELECT id FROM visiteurs WHERE code_visiteur=$1', [p.code]);
    let id = ex.rows[0]?.id;
    if (!id) {
      const flags = ['Téléphone manquant', 'Quartier manquant', 'Nom/prénoms à vérifier'];
      if (p.doublon_possible) flags.push('Doublon possible avec : ' + p.doublon_possible.join(', '));
      id = (await c.query(`INSERT INTO visiteurs(code_visiteur,nom,prenoms,personne_invitation,confie_a,sujet_priere,origine,statut,a_verifier)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [p.code, p.nom, p.prenoms, p.personne_invitation, p.confie_a, p.note, p.origine, p.statut, flags.join('; ')])).rows[0].id;
      crees++;
    }
    for (const v of p.visites) {
      const r = await c.query(`INSERT INTO visites(visiteur_id,date_visite,observations,source) VALUES($1,$2,$3,'Import PDF') ON CONFLICT DO NOTHING`, [id, v.date, v.note || v.confie_a ? [v.confie_a && 'Confiée à ' + v.confie_a, v.note].filter(Boolean).join(' – ') : null]);
      visites += r.rowCount;
    }
  }
  await c.query("SELECT setval('visiteur_code_seq', GREATEST((SELECT COALESCE(MAX(substring(code_visiteur from 5)::int),0) FROM visiteurs),1))");
  await c.query('COMMIT');
  console.log(`Import terminé : ${crees} personnes créées, ${visites} visites ajoutées.`);
} catch (e) { await c.query('ROLLBACK'); console.error(e); process.exitCode = 1; } finally { c.release(); await pool.end(); }
