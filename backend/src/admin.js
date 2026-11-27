/* backend/src/admin.js — Growing the catalog without typing rows by hand. Shared by the Express server and the Cloudflare Worker
   (no Node or Cloudflare imports): each passes a small database adapter
     dbx.all(sql, args) -> rows      dbx.batch([[sql, args], ...]) -> runs them all or none
   Every function returns { status, body }, like the other services.

   - importPlaces: sights near a city (fetched from Wikipedia by the admin page) -> places, source 'wikipedia'
   - saveDestination / deleteDestination: a whole new city made on the admin page (the hand-written seed cities cannot be changed here)
   - suggest / suggestions / decide: travelers suggest a place, an admin approves it -> places, source 'traveler' */
import { catalogRows, upsertSQL, valuesOf, CLEAR_SQL, BY_CATEGORY, placeId } from './catalog.js';

export const CATEGORIES = Object.keys(BY_CATEGORY);
const ID_RE = /^[a-z]{2,20}$/, PART_RE = /^[ampe]$/;
const WIKI_URL = /^https:\/\/[a-z]{2,3}\.(wikipedia|wikivoyage)\.org\/wiki\/[^\s"<>]{1,200}$/;
const IMG_URL = /^https:\/\/(upload|thumb)\.wikimedia\.org\/[^\s"<>]{1,400}$/;
const LINK_URL = /^https:\/\/(commons\.wikimedia\.org|[a-z]{2,3}\.wikipedia\.org|creativecommons\.org|www\.pexels\.com)\/[^\s"<>]{0,300}$/;
const ok = body => ({ status: 200, body }), bad = (error, status = 400) => ({ status, body: { error } });
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
const int = (v, a, b) => { const x = Math.round(+v); return Number.isFinite(x) && x >= a && x <= b ? x : null; };
const num = (v, a, b) => { const x = +v; return Number.isFinite(x) && x >= a && x <= b ? x : null; };
const ints = (a, n, lo, hi) => Array.isArray(a) && a.length === n && a.every(x => int(x, lo, hi) !== null) ? a.map(x => int(x, lo, hi)) : null;
const cat = c => CATEGORIES.includes(c) ? c : 'Culture';
const feelingsOf = c => (BY_CATEGORY[c] || []).join(',');

export function adminService({ dbx, seedIds }) {
  const destExists = async id => (await dbx.all('SELECT 1 AS x FROM destinations WHERE id = ?', [id])).length > 0;

  /* ---------- 1. sights near a city -> places (shown in the planner's "add a stop" list) ---------- */
  async function importPlaces(body) {
    const dest = str(body && body.dest, 20), list = Array.isArray(body && body.places) ? body.places.slice(0, 200) : null;
    if (!ID_RE.test(dest) || !list) return bad('bad_request');
    if (!(await destExists(dest))) return bad('unknown_destination', 404);
    const now = Date.now(), rows = [];
    for (const p of list) {
      const pageid = int(p && p.pageid, 1, 1e10), title = str(p && p.title, 120), lat = num(p.lat, -90, 90), lng = num(p.lng, -180, 180);
      if (!pageid || !title || lat === null || lng === null) continue;
      const category = cat(p.category);
      rows.push({ id: `wp:${pageid}`, dest, title, venue: null, category, about: str(p.about, 600), tip: null, time: null, lat, lng, google_id: null,
                  photo_q: title, url: WIKI_URL.test(p.url || '') ? p.url : null, feelings: feelingsOf(category), source: 'wikipedia', updated: now });
    }
    const ops = body.replace ? [["DELETE FROM places WHERE dest = ? AND source = 'wikipedia'", [dest]]] : [];
    rows.forEach(r => ops.push([upsertSQL('places'), valuesOf('places', r)]));
    if (ops.length) await dbx.batch(ops);
    return ok({ dest, imported: rows.length });
  }
  async function removePlace(id) {
    if (!/^(wp|otm|tr):[\w.-]{1,80}$/.test(id || '')) return bad('bad_request');
    await dbx.batch([["DELETE FROM places WHERE id = ? AND source <> 'moodtrip'", [id]]]);
    return { status: 204 };
  }

  /* ---------- 2. a new city ---------- */
  function cleanDestination(d) {
    if (!d || typeof d !== 'object') return null;
    const id = str(d.id, 20), name = str(d.name, 40), country = str(d.country, 40), blurb = str(d.blurb, 90);
    if (!ID_RE.test(id) || !name || !country || !blurb) return null;
    const win = ints(d.win, 8, 0, 100), feel = ints(d.feel, 8, 0, 100), sound = ints(d.sound, 4, 0, 100), bag = ints(d.bag, 8, 0, 100), months = ints(d.months, 12, 0, 100);
    const energy = int(d.energy, 0, 100), c = d.cost || {};
    const cost = { stay: ints(c.stay, 3, 0, 3000), food: ints(c.food, 3, 0, 1000), trans: ints(c.trans, 3, 0, 1000) };
    if (!win || !feel || !sound || !bag || !months || energy === null || !cost.stay || !cost.food || !cost.trans) return null;
    const center = Array.isArray(d.center) && num(d.center[0], -90, 90) !== null && num(d.center[1], -180, 180) !== null ? [+d.center[0], +d.center[1]] : null;
    const ph = d.photo || {};
    const photo = IMG_URL.test(ph.url || '') ? { url: ph.url, by: str(ph.by, 80), lic: str(ph.lic, 40), page: LINK_URL.test(ph.page || '') ? ph.page : '' } : null;
    if (!Array.isArray(d.days) || d.days.length !== 8) return null;
    const days = [];
    for (const day of d.days) {
      const title = str(day && day.title, 40), stops = [];
      for (const s of (Array.isArray(day && day.stops) ? day.stops : []).slice(0, 6)) {
        const t = str(s && s.title, 60); if (!t || !PART_RE.test(s.part)) continue;
        const category = cat(s.category);
        stops.push({ part: s.part, title: t, cost: int(s.cost, 0, 1000) ?? 0, category, about: str(s.about, 600) || `A stop in ${name}.`, tip: str(s.tip, 200) || 'Check opening hours before you go.',
                     time: str(s.time, 20) || '1 h', venue: null, google_id: null, lat: num(s.lat, -90, 90), lng: num(s.lng, -180, 180),
                     photo_q: str(s.photo_q, 80) || t, url: WIKI_URL.test(s.url || '') ? s.url : null });
      }
      if (!title || stops.length < 2) return null;
      days.push({ title, stops });
    }
    return { id, name, country, scene: 'city', blurb, photo, energy, win, feel, sound, bag, cost, months, center, zoom: num(d.zoom, 3, 18) ?? 13, days };
  }
  async function saveDestination(body) {
    const d = cleanDestination(body);
    if (!d) return bad('bad_destination');
    if (seedIds.has(d.id)) return bad('seed_destination', 409);          // the hand-written cities live in db/seed/catalog.json
    const sort = 100 + ((await dbx.all('SELECT COUNT(*) AS c FROM destinations WHERE sort >= 100', []))[0].c || 0);
    const rows = catalogRows({ destinations: [d] });
    rows.destinations[0].sort = (await destExists(d.id)) ? (await dbx.all('SELECT sort FROM destinations WHERE id = ?', [d.id]))[0].sort : sort;
    const ops = [...CLEAR_SQL.map(s => [s, [d.id]]), ["DELETE FROM places WHERE dest = ? AND source = 'moodtrip'", [d.id]]];
    rows.places.forEach(r => ops.push([upsertSQL('places'), valuesOf('places', r)]));
    rows.destinations.forEach(r => ops.push([upsertSQL('destinations'), valuesOf('destinations', r)]));
    rows.days.forEach(r => ops.push([upsertSQL('trip_days'), valuesOf('trip_days', r)]));
    rows.stops.forEach(r => ops.push([upsertSQL('stops'), valuesOf('stops', r)]));
    await dbx.batch(ops);
    return ok({ id: d.id, days: rows.days.length, stops: rows.stops.length });
  }
  async function deleteDestination(id) {
    if (!ID_RE.test(id || '')) return bad('bad_request');
    if (seedIds.has(id)) return bad('seed_destination', 409);
    await dbx.batch([...CLEAR_SQL.map(s => [s, [id]]), ['DELETE FROM places WHERE dest = ?', [id]], ['DELETE FROM suggestions WHERE dest = ?', [id]],
                     ['DELETE FROM destinations WHERE id = ?', [id]]]);
    return { status: 204 };
  }

  /* ---------- 3. traveler suggestions ---------- */
  async function suggest(body, author) {
    const dest = str(body && body.dest, 20), title = str(body && body.title, 80), about = str(body && body.about, 600);
    if (!ID_RE.test(dest) || title.length < 3) return bad('bad_request');
    if (!(await destExists(dest))) return bad('unknown_destination', 404);
    if ((await dbx.all("SELECT COUNT(*) AS c FROM suggestions WHERE status = 'pending'", []))[0].c >= 500) return bad('too_many_pending', 429);
    await dbx.batch([['INSERT INTO suggestions (dest, title, about, category, lat, lng, author, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [dest, title, about, CATEGORIES.includes(body.category) ? body.category : null, num(body.lat, -90, 90), num(body.lng, -180, 180), author || null, Date.now()]]]);
    return ok({ ok: true });
  }
  async function suggestions() {
    return ok({ items: await dbx.all(`SELECT * FROM suggestions ORDER BY status = 'pending' DESC, created DESC LIMIT 200`, []) });
  }
  async function decide(id, body) {
    const n = int(id, 1, 1e12), action = body && body.action;
    if (!n || !['approve', 'reject'].includes(action)) return bad('bad_request');
    const row = (await dbx.all('SELECT * FROM suggestions WHERE id = ?', [n]))[0];
    if (!row) return bad('not_found', 404);
    const ops = [['UPDATE suggestions SET status = ? WHERE id = ?', [action === 'approve' ? 'approved' : 'rejected', n]]];
    if (action === 'approve') {
      const category = cat(body.category || row.category), title = str(body.title, 80) || row.title, about = str(body.about, 600) || row.about;
      ops.push([upsertSQL('places'), valuesOf('places', { id: `tr:${n}`, dest: row.dest, title, venue: null, category, about, tip: null, time: null,
        lat: row.lat, lng: row.lng, google_id: null, photo_q: title, url: null, feelings: feelingsOf(category), source: 'traveler', updated: Date.now() })]);
    } else ops.push(['DELETE FROM places WHERE id = ?', [`tr:${n}`]]);
    await dbx.batch(ops);
    return ok({ id: n, status: action === 'approve' ? 'approved' : 'rejected' });
  }

  return { importPlaces, removePlace, saveDestination, deleteDestination, suggest, suggestions, decide, placeIdFor: placeId };
}
