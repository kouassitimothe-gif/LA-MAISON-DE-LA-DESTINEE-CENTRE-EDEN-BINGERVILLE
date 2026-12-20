import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { q } from './db.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) { console.error('JWT_SECRET (32 caractères minimum) est obligatoire.'); process.exit(1); }
export const COOKIE = 'dsa_token';
export const cookieOpts = () => ({ httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 3600 * 1000 });
export const sign = (u) => jwt.sign({ id: u.id }, SECRET, { expiresIn: '8h' });

export async function requireAuth(req, res, next) {
  try {
    const t = req.cookies?.[COOKIE];
    if (!t) return res.status(401).json({ erreur: 'Non connecté' });
    const { id } = jwt.verify(t, SECRET);
    const r = await q('SELECT id,nom_complet,email,role,actif,doit_changer_mdp FROM utilisateurs WHERE id=$1', [id]);
    const u = r.rows[0];
    if (!u || !u.actif) return res.status(401).json({ erreur: 'Compte inactif' });
    req.user = u;
    if (u.doit_changer_mdp && !req.path.startsWith('/auth')) return res.status(403).json({ erreur: 'Changement de mot de passe requis', code: 'MDP' });
    next();
  } catch { res.status(401).json({ erreur: 'Session expirée' }); }
}
export const requireAdmin = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({ erreur: 'Réservé aux administrateurs' });

export function mdpValide(m) {
  return typeof m === 'string' && m.length >= 10 && /[a-z]/.test(m) && /[A-Z]/.test(m) && /\d/.test(m);
}
export const MDP_REGLE = 'Mot de passe : 10 caractères minimum, avec majuscule, minuscule et chiffre.';
export const hash = (m) => bcrypt.hash(m, 12);
export const verify = (m, h) => bcrypt.compare(m, h);

export async function ensureAdmin() {
  const n = await q('SELECT COUNT(*)::int AS n FROM utilisateurs');
  if (n.rows[0].n > 0) return;
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !mdpValide(ADMIN_PASSWORD)) {
    console.warn('Aucun utilisateur : définir ADMIN_EMAIL et ADMIN_PASSWORD (voir README) puis redémarrer.'); return;
  }
  await q("INSERT INTO utilisateurs(nom_complet,email,mot_de_passe_hash,role,doit_changer_mdp) VALUES('Administrateur DSA',$1,$2,'admin',TRUE)", [ADMIN_EMAIL.toLowerCase(), await hash(ADMIN_PASSWORD)]);
  console.log('Compte administrateur créé :', ADMIN_EMAIL);
}
