/* backend/src/app.js — Builds the Express app: security headers, /api routes, then the frontend as static files. */
import express from 'express';
import { documentsRepo } from './repositories/documents.js';
import { accountsRepo } from './repositories/accounts.js';
import { makeAccess } from './services/security.js';
import { documentsService } from './services/documents.js';
import { accountsService } from './services/accounts.js';
import { placesService } from './services/places.js';
import { documentsRoutes, syncRoutes } from './routes/documents.js';
import { accountsRoutes } from './routes/accounts.js';
import { placesRoutes } from './routes/places.js';
import { placesRepo } from './repositories/places.js';
import { placesDbRoutes } from './routes/places-db.js';
import { catalogRepo } from './repositories/catalog.js';
import { catalogRoutes } from './routes/catalog.js';
import { adminService } from './admin.js';
import { adminRoutes, sqliteAdapter } from './routes/admin.js';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { oauthService } from './oauth.js';
import { sha256, LOGINS_PER_MINUTE } from './services/security.js';

const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://*.googleusercontent.com https://images.pexels.com https://upload.wikimedia.org https://thumb.wikimedia.org https://tiles.openfreemap.org; connect-src 'self' https://commons.wikimedia.org https://en.wikipedia.org https://en.wikivoyage.org https://tiles.openfreemap.org; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};

export function createApp({ config, db }) {
  const repo = documentsRepo(db), accounts = accountsRepo(db);
  const access = makeAccess({ repo, accounts });
  const docs = documentsService({ repo, access, adminToken: config.adminToken });
  const auth = accountsService({ accounts, access });
  const catalog = catalogRepo(db);
  const places = placesService({ allowed: { has: id => catalog.allowsPlace(id) }, googleKey: config.googleKey, placesBase: config.placesBase });

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use((req, res, next) => { res.set(HEADERS); next(); });

  const api = express.Router();
  api.get('/health', (req, res) => res.set('cache-control', 'no-store').json({ ok: true, database: true, google: places.configured, moderation: !!config.adminToken }));
  api.use('/db', documentsRoutes(docs));
  api.use('/sync', syncRoutes(docs));
  /* "Continue with Google / GitHub" (backend/src/oauth.js) */
  const oauth = oauthService({ dbx: sqliteAdapter(db), cfg: config, owns: async (id, key) => access.owns(id, key, true, null),
    newSession: async (id, name) => { const token = randomBytes(32).toString('hex'); accounts.addSession(sha256('session:' + token), id, name, Date.now() + 30 * 864e5); return token; } });
  const sendR = (res, r) => res.status(r.status).set('cache-control', 'no-store').json(r.body);
  api.get('/auth/providers', (req, res) => sendR(res, oauth.providers()));
  api.get('/auth/identities', async (req, res, next) => { try { sendR(res, await oauth.identities(access.session(req.get('authorization')))); } catch (e) { next(e); } });
  api.post('/auth/oauth', express.json({ limit: '16kb' }), async (req, res, next) => {
    try {
      if (access.tooMany(req.ip || 'local', 'auth', LOGINS_PER_MINUTE)) return res.status(429).set('retry-after', '60').json({ error: 'rate_limited' });
      sendR(res, await oauth.enter(req.body, access.session(req.get('authorization')), `${req.protocol}://${req.get('host')}`));
    } catch (e) { next(e); }
  });
  api.use('/auth', accountsRoutes(auth));
  const seedIds = new Set(JSON.parse(readFileSync(config.catalogFile, 'utf8')).destinations.map(d => d.id));
  api.use('/', adminRoutes({ svc: adminService({ dbx: sqliteAdapter(db), seedIds }), access, adminToken: config.adminToken }));
  api.use('/', catalogRoutes(catalog));
  api.use('/', placesDbRoutes(placesRepo(db)));
  api.use('/', placesRoutes(places));
  api.use((req, res) => res.status(404).set('cache-control', 'no-store').json({ error: 'not_found' }));
  app.use('/api', api);

  app.use((req, res, next) => req.path === '/_headers' ? res.status(404).type('text/plain').send('Not found') : next());   // Cloudflare-only file
  app.use(express.static(config.frontendDir, {          // the website itself
    setHeaders: (res, file) => { if (/[\\/]vendor[\\/]/.test(file)) res.set('cache-control', 'public, max-age=31536000, immutable'); }
  }));
  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));
  app.use((err, req, res, next) => {                   // eslint-disable-line no-unused-vars
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
    console.error(err);
    res.status(500).set('cache-control', 'no-store').json({ error: 'server_error' });
  });
  return app;
}
