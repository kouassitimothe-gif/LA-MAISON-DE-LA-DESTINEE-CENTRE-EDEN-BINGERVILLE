import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { migrate } from './db.js';
import { ensureAdmin } from './auth.js';
import { api } from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 1)); // 2 si l'interface est servie via Netlify
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: { erreur: 'Trop de tentatives. Réessayez dans 15 minutes.' } }));
// Protection CSRF : les requêtes qui modifient des données doivent venir du même site.
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin'); const ok = (process.env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (o && new URL(o).host !== req.get('host') && !ok.includes(o)) return res.status(403).json({ erreur: 'Origine refusée' });
  next();
});
app.use('/api', api);
app.get('/healthz', (req, res) => res.send('ok'));

const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
await migrate();
await ensureAdmin();
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('DSA MANAGEMENT sur le port', port));
