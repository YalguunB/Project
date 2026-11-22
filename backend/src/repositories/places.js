/* backend/src/repositories/places.js — Every SQL statement for the places table. */
export function placesRepo(db) {
  const q = {
    byDest: db.prepare(`SELECT * FROM places WHERE dest = ? AND (? = '' OR ',' || feelings || ',' LIKE '%,' || ? || ',%')
                        ORDER BY source = 'moodtrip' DESC, title LIMIT 500`),
    get:    db.prepare('SELECT * FROM places WHERE id = ?'),
    dests:  db.prepare('SELECT dest, COUNT(*) AS n FROM places GROUP BY dest ORDER BY dest'),
    upsert: db.prepare(`INSERT INTO places (id, dest, title, venue, category, about, tip, time, lat, lng, google_id, feelings, source, updated)
                        VALUES (:id, :dest, :title, :venue, :category, :about, :tip, :time, :lat, :lng, :google_id, :feelings, :source, :updated)
                        ON CONFLICT(id) DO UPDATE SET dest = excluded.dest, title = excluded.title, venue = excluded.venue, category = excluded.category,
                          about = excluded.about, tip = excluded.tip, time = excluded.time, lat = excluded.lat, lng = excluded.lng,
                          google_id = excluded.google_id, feelings = excluded.feelings, source = excluded.source, updated = excluded.updated`)
  };
  return {
    list:  (dest, feel = '') => q.byDest.all(dest, feel, feel),
    get:   id => q.get.get(id),
    dests: () => q.dests.all(),
    save:  row => { q.upsert.run({ venue: null, category: null, about: null, tip: null, time: null, lat: null, lng: null, google_id: null, feelings: '', ...row, updated: Date.now() }); }
  };
}
