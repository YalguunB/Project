/* backend/src/routes/places-db.js — HTTP for the places stored in SQLite.
   GET /api/places                      -> the destinations and how many places each has
   GET /api/places?dest=kyoto           -> every place in Kyoto
   GET /api/places?dest=kyoto&feel=rested -> only the places that suit that feeling */
import express from 'express';

const DEST_RE = /^[a-z]{2,20}$/, FEEL_RE = /^[a-z]{2,20}$/;
const shape = p => ({ ...p, feelings: p.feelings ? p.feelings.split(',') : [] });

export function placesDbRoutes(repo) {
  const r = express.Router();
  r.get('/places', (req, res) => {
    res.set('cache-control', 'public, max-age=300');
    const dest = String(req.query.dest || ''), feel = String(req.query.feel || '');
    if (!dest) return res.json({ destinations: repo.dests() });
    if (!DEST_RE.test(dest) || (feel && !FEEL_RE.test(feel))) return res.status(400).json({ error: 'bad_request' });
    res.json({ dest, feel: feel || null, places: repo.list(dest, feel).map(shape) });
  });
  return r;
}
