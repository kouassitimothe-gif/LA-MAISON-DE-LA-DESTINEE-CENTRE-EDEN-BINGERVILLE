import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ssl = process.env.DATABASE_SSL === 'false' || !process.env.DATABASE_URL ? false : { rejectUnauthorized: false };
pg.types.setTypeParser(1082, (v) => v); // DATE reste une chaîne AAAA-MM-JJ (pas de décalage de fuseau)
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl });
export const q = (text, params) => pool.query(text, params);

export async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, '../../db/schema.sql'), 'utf8');
  await pool.query(sql);
}
export async function nextCode(client = pool) {
  const r = await client.query("SELECT nextval('visiteur_code_seq') AS n");
  return 'DSA-' + String(r.rows[0].n).padStart(5, '0');
}
export async function log(req, action, entite, entiteId, details) {
  try {
    await q('INSERT INTO historique_actions(utilisateur_id,action,entite,entite_id,details,ip) VALUES($1,$2,$3,$4,$5,$6)',
      [req?.user?.id ?? null, action, entite, entiteId ?? null, details ? JSON.stringify(details) : null, req?.ip ?? null]);
  } catch (e) { console.error('journal:', e.message); }
}
