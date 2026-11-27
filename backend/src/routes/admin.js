/* backend/src/routes/admin.js — HTTP for the admin page (frontend/admin.html) and for traveler suggestions.
     POST   /api/suggest                       any traveler: suggest a place for a city (rate-limited)
   With "authorization: Bearer <ADMIN_TOKEN>":
     POST   /api/admin/places                  { dest, places:[...], replace? }: import sights near a city
     DELETE /api/admin/places/:id              remove one imported or approved place
     PUT    /api/admin/destinations            a whole new city
     DELETE /api/admin/destinations/:id        remove a city made here (not the hand-written ones)
     GET    /api/admin/suggestions             the queue
     POST   /api/admin/suggestions/:id         { action: approve | reject, title?, about?, category? }
     GET    /api/admin/check                   is this token right? */
import express from 'express';
import { send } from './documents.js';
import { isAdmin } from '../services/security.js';

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

export function adminRoutes({ svc, access, adminToken }) {
  const r = express.Router();
  const json = express.json({ limit: '600kb' });
  r.post('/suggest', json, wrap(async (req, res) => {
    if (access.tooMany(req.ip || 'local', 'suggest', 10)) return send(res, { status: 429, body: { error: 'rate_limited' }, headers: { 'retry-after': '60' } });
    const s = access.session(req.get('authorization') || '');
    send(res, await svc.suggest(req.body, s && s.name));
  }));
  const admin = express.Router();
  admin.use((req, res, next) => {
    if (!adminToken || adminToken.length < 16) return send(res, { status: 503, body: { error: 'no_admin_token' } });
    if (!isAdmin(req.get('authorization'), adminToken)) {
      if (access.tooMany(req.ip || 'local', 'admin', 10)) return send(res, { status: 429, body: { error: 'rate_limited' } });
      return send(res, { status: 401, body: { error: 'not_admin' } });
    }
    next();
  });
  admin.get('/check', (req, res) => send(res, { status: 200, body: { ok: true } }));
  admin.post('/places', json, wrap(async (req, res) => send(res, await svc.importPlaces(req.body))));
  admin.delete('/places/:id', wrap(async (req, res) => send(res, await svc.removePlace(req.params.id))));
  admin.put('/destinations', json, wrap(async (req, res) => send(res, await svc.saveDestination(req.body))));
  admin.delete('/destinations/:id', wrap(async (req, res) => send(res, await svc.deleteDestination(req.params.id))));
  admin.get('/suggestions', wrap(async (req, res) => send(res, await svc.suggestions())));
  admin.post('/suggestions/:id', json, wrap(async (req, res) => send(res, await svc.decide(req.params.id, req.body))));
  r.use('/admin', admin);
  return r;
}
/* the SQLite side of the adapter src/admin.js expects */
export const sqliteAdapter = db => ({
  all: async (sql, args = []) => db.prepare(sql).all(...args),
  batch: async ops => {
    db.exec('BEGIN');
    try { for (const [sql, args] of ops) db.prepare(sql).run(...args); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  }
});
