/* backend/src/repositories/catalog.js — Every SQL statement for the trip catalog on SQLite. */
import { catalogRows, upsertSQL, valuesOf, CLEAR_SQL, READ_SQL, buildCatalog } from '../catalog.js';

export function catalogRepo(db) {
  const q = {
    count: db.prepare('SELECT COUNT(*) AS c FROM destinations'),
    getMeta: db.prepare('SELECT v FROM meta WHERE k = ?'),
    setMeta: db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v'),
    gid:   db.prepare('SELECT 1 AS x FROM places WHERE google_id = ? LIMIT 1'),
    read:  Object.fromEntries(Object.entries(READ_SQL).map(([k, sql]) => [k, db.prepare(sql)])),
    up:    Object.fromEntries(['destinations', 'trip_days', 'stops', 'places'].map(t => [t, db.prepare(upsertSQL(t))])),
    clear: CLEAR_SQL.map(sql => db.prepare(sql))
  };
  return {
    empty: () => q.count.get().c === 0,
    seededFrom: () => { const r = q.getMeta.get('catalog_hash'); return r ? r.v : null; },
    markSeeded: hash => { q.setMeta.run('catalog_hash', hash); },
    /* the Google Place IDs the site uses: the only places the API key may ask Google about */
    allowsPlace: id => !!q.gid.get(id),
    read: () => buildCatalog({ destinations: q.read.destinations.all(), days: q.read.days.all(), stops: q.read.stops.all(), extra: q.read.extra.all() }),
    /* the seed file -> the tables, in one transaction */
    seed(catalog) {
      const rows = catalogRows(catalog);
      db.exec('BEGIN');
      try {
        for (const d of rows.destinations) q.clear.forEach(s => s.run(d.id));
        rows.places.forEach(r => q.up.places.run(...valuesOf('places', r)));
        rows.destinations.forEach(r => q.up.destinations.run(...valuesOf('destinations', r)));
        rows.days.forEach(r => q.up.trip_days.run(...valuesOf('trip_days', r)));
        rows.stops.forEach(r => q.up.stops.run(...valuesOf('stops', r)));
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return { destinations: rows.destinations.length, stops: rows.stops.length, places: rows.places.length };
    }
  };
}
