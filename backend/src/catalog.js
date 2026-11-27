/* backend/src/catalog.js — The trip catalog: from the seed file to table rows, and from table rows to what the page needs.
   Plain functions with no Node or Cloudflare imports, so the Express server, the import script and the Worker share them. */

/* which feelings a kind of stop suits (the "feeling you want to come home with" from the game). Transit suits none. */
export const BY_CATEGORY = {
  Relax: ['rested', 'lighter'],          Nature: ['rested', 'free', 'curious'],
  Culture: ['inspired', 'curious', 'proud'], Food: ['close', 'alive'],
  'Hands-on': ['proud', 'inspired', 'close'], Nightlife: ['alive', 'close'],
  Shopping: ['lighter', 'curious'],       Views: ['free', 'inspired'],
  Water: ['rested', 'free'],              Transit: []
};
export const placeId = (dest, title) => `mt:${dest}:${title}`;

/* db/seed/catalog.json -> rows for destinations, trip_days, stops and places */
export function catalogRows(catalog, now = Date.now()) {
  const out = { destinations: [], days: [], stops: [], places: [] }, seen = new Set();
  catalog.destinations.forEach((d, sort) => {
    out.destinations.push({
      id: d.id, sort, name: d.name, country: d.country, scene: d.scene, blurb: d.blurb, photo: d.photo ? JSON.stringify(d.photo) : null, energy: d.energy,
      scores: JSON.stringify({ win: d.win, feel: d.feel, sound: d.sound, bag: d.bag }), cost: JSON.stringify(d.cost), months: JSON.stringify(d.months),
      center_lat: d.center ? d.center[0] : null, center_lng: d.center ? d.center[1] : null, zoom: d.zoom ?? null, updated: now
    });
    d.days.forEach((day, di) => {
      out.days.push({ dest: d.id, idx: di, title: day.title });
      day.stops.forEach((s, si) => {
        const id = placeId(d.id, s.title);
        out.stops.push({ dest: d.id, day_idx: di, idx: si, part: s.part, cost: s.cost, place_id: id });
        if (seen.has(id)) return; seen.add(id);
        out.places.push({
          id, dest: d.id, title: s.title, venue: s.venue, category: s.category, about: s.about, tip: s.tip, time: s.time,
          lat: s.lat, lng: s.lng, google_id: s.google_id, photo_q: s.photo_q ?? null, url: s.url ?? null, feelings: (BY_CATEGORY[s.category] || []).join(','), source: 'moodtrip', updated: now
        });
      });
    });
  });
  return out;
}

/* the same SQL in both databases (SQLite here, D1 on Cloudflare) */
export const COLS = {
  destinations: ['id', 'sort', 'name', 'country', 'scene', 'blurb', 'photo', 'energy', 'scores', 'cost', 'months', 'center_lat', 'center_lng', 'zoom', 'updated'],
  trip_days: ['dest', 'idx', 'title'],
  stops: ['dest', 'day_idx', 'idx', 'part', 'cost', 'place_id'],
  places: ['id', 'dest', 'title', 'venue', 'category', 'about', 'tip', 'time', 'lat', 'lng', 'google_id', 'photo_q', 'url', 'feelings', 'source', 'updated']
};
const KEYS = { destinations: ['id'], trip_days: ['dest', 'idx'], stops: ['dest', 'day_idx', 'idx'], places: ['id'] };
export const upsertSQL = table => {
  const c = COLS[table], keys = KEYS[table];
  return `INSERT INTO ${table} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')}) ON CONFLICT(${keys.join(', ')}) DO UPDATE SET `
    + c.filter(x => !keys.includes(x)).map(x => `${x} = excluded.${x}`).join(', ');
};
export const valuesOf = (table, row) => COLS[table].map(c => row[c] ?? null);
/* older databases made before a column existed get it added (the error for a column already there is ignored) */
export const MIGRATIONS = ['ALTER TABLE destinations ADD COLUMN photo TEXT', 'ALTER TABLE places ADD COLUMN photo_q TEXT', 'ALTER TABLE places ADD COLUMN url TEXT'];

/* a re-import replaces each destination's day templates, so removed days or stops do not linger */
export const CLEAR_SQL = ['DELETE FROM stops WHERE dest = ?', 'DELETE FROM trip_days WHERE dest = ?'];
export const READ_SQL = {
  destinations: 'SELECT * FROM destinations ORDER BY sort, id',
  days: 'SELECT dest, idx, title FROM trip_days ORDER BY dest, idx',
  stops: `SELECT s.dest, s.day_idx, s.idx, s.part, s.cost, p.title, p.category, p.about, p.tip, p.time, p.venue, p.google_id, p.lat, p.lng, p.photo_q
          FROM stops s JOIN places p ON p.id = s.place_id ORDER BY s.dest, s.day_idx, s.idx`,
  /* places beyond the hand-written plans: imported from Wikipedia (or OpenTripMap) and approved traveler suggestions */
  extra: `SELECT id, dest, title, category, about, lat, lng, feelings, source, url, photo_q FROM places
          WHERE source <> 'moodtrip' ORDER BY dest, title LIMIT 4000`
};

/* table rows -> the shape the page uses: DEST (as in core/model.js), PLACE, SPOT and GEO (as the old data/places files) */
export function buildCatalog({ destinations, days, stops, extra = [] }) {
  const parse = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };
  const dayList = new Map(destinations.map(d => [d.id, []]));
  const place = {}, spot = {}, geo = {};
  for (const d of destinations) { place[d.id] = {}; spot[d.id] = {}; geo[d.id] = { c: d.center_lat == null ? null : [d.center_lat, d.center_lng], z: d.zoom ?? 12, p: {} }; }
  for (const r of days) if (dayList.has(r.dest)) dayList.get(r.dest)[r.idx] = [r.title, []];
  for (const s of stops) {
    const day = dayList.has(s.dest) && dayList.get(s.dest)[s.day_idx]; if (!day) continue;
    day[1][s.idx] = [s.part, s.title, s.cost];
    if (s.category) place[s.dest][s.title] = [s.category, s.about || '', s.tip || '', s.time || '', s.photo_q || ''];
    if (s.google_id) spot[s.dest][s.title] = [s.venue || s.title, s.google_id];
    if (s.lat != null && s.lng != null) geo[s.dest].p[s.title] = [s.lat, s.lng];
  }
  return {
    destinations: destinations.map(d => {
      const sc = parse(d.scores, {});   // (destinations made on the admin page use the same shape)
      return { id: d.id, name: d.name, country: d.country, scene: d.scene, blurb: d.blurb, photo: parse(d.photo, null), win: sc.win || [], energy: d.energy,
               feel: sc.feel || [], sound: sc.sound || [], bag: sc.bag || [], cost: parse(d.cost, {}), months: parse(d.months, []),
               days: dayList.get(d.id).filter(Boolean).map(([t, s]) => [t, s.filter(Boolean)]) };
    }),
    place, spot, geo,
    /* extra[destId] = [{ id, title, category, about, lat, lng, feelings, source, url, q }] */
    extra: extra.reduce((o, p) => { if (o[p.dest]){ o[p.dest].push({ id: p.id, title: p.title, category: p.category || 'Culture', about: p.about || '',
      lat: p.lat, lng: p.lng, feelings: p.feelings ? p.feelings.split(',') : [], source: p.source, url: p.url || '', q: p.photo_q || '' }); } return o; },
      Object.fromEntries(destinations.map(d => [d.id, []])))
  };
}
