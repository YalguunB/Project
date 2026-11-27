/* backend/src/routes/catalog.js — GET /api/catalog: everything the page is built from, in one request.
   An ETag lets the browser reuse its copy until the database changes (it then gets 304 Not Modified). */
import express from 'express';
import { createHash } from 'node:crypto';

export function catalogRoutes(repo) {
  const r = express.Router();
  r.get('/catalog', (req, res) => {
    const body = JSON.stringify(repo.read());
    const tag = '"' + createHash('sha1').update(body).digest('base64url') + '"';
    res.set({ 'cache-control': 'no-cache', etag: tag });
    if (req.headers['if-none-match'] === tag) return res.status(304).end();
    res.type('application/json').send(body);
  });
  return r;
}
