/* backend/scripts/import-places.mjs — Fills the `places` table in db/moodtrip.sqlite.     Run it with:  npm run import-places
   Safe to run again: every place is updated in place, never duplicated.

   1. MoodTrip's own places: the hand-written stops in frontend/src/data/places/ (description, tip, time, venue, map position).
   2. Open data, only when OPENTRIPMAP_API_KEY is set in backend/.env (free key: https://dev.opentripmap.com):
      named sights near each destination from OpenTripMap, which is built on OpenStreetMap and Wikidata.
      Data © OpenStreetMap contributors (ODbL) — show that credit wherever these places appear.
   Each place is tagged with the feelings it suits (the "feeling you want to come home with" from the game).

   For Cloudflare D1:  node backend/scripts/import-places.mjs --sql db/places.sql
   writes the same rows as SQL (with the CREATE TABLE statements first) instead of touching the SQLite file;
   `npm run places:local` / `npm run places:remote` (top-level package.json) then load that file into D1. */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { config, ROOT } from '../src/config.js';
import { openDatabase } from '../src/db.js';
import { placesRepo } from '../src/repositories/places.js';

const DIR = ROOT + '/frontend/src/data/places/';
const DESTS = ['hoian', 'kyoto', 'lisbon', 'oaxaca', 'reykjavik'];

/* which feelings a kind of stop suits. Transit suits none: it is never suggested for a feeling. */
const BY_CATEGORY = {
  Relax: ['rested', 'lighter'],          Nature: ['rested', 'free', 'curious'],
  Culture: ['inspired', 'curious', 'proud'], Food: ['close', 'alive'],
  'Hands-on': ['proud', 'inspired', 'close'], Nightlife: ['alive', 'close'],
  Shopping: ['lighter', 'curious'],       Views: ['free', 'inspired'],
  Water: ['rested', 'free'],              Transit: []
};
/* OpenTripMap kinds -> our category (the first match wins) */
const BY_KIND = [
  ['view_points', 'Views'], ['beaches', 'Water'], ['natural', 'Nature'], ['gardens_and_parks', 'Nature'],
  ['museums', 'Culture'], ['theatres_and_entertainments', 'Culture'], ['historic', 'Culture'], ['architecture', 'Culture'],
  ['religion', 'Culture'], ['amusements', 'Nightlife'], ['foods', 'Food'], ['sport', 'Hands-on'], ['cultural', 'Culture']
];

function loadFrontendData() {
  const files = ['00-head.js', ...DESTS.map(d => d + '.js'), 'spots.js', 'geo.js'];
  const code = files.map(f => readFileSync(DIR + f, 'utf8')).join('\n;\n') + '\n;({ PLACE, SPOT, GEO })';
  return vm.runInNewContext(code);
}

function importOwn(repo, { PLACE, SPOT, GEO }) {
  let n = 0;
  for (const dest of Object.keys(PLACE)) {
    for (const [title, [category, about, tip, time]] of Object.entries(PLACE[dest])) {
      const spot = SPOT[dest] && SPOT[dest][title], pos = GEO[dest] && GEO[dest].p[title];
      repo.save({
        id: `mt:${dest}:${title}`, dest, title, category, about, tip, time,
        venue: spot ? spot[0] : null, google_id: spot ? spot[1] : null,
        lat: pos ? pos[0] : null, lng: pos ? pos[1] : null,
        feelings: (BY_CATEGORY[category] || []).join(','), source: 'moodtrip'
      });
      n++;
    }
  }
  return n;
}

async function importOpenTripMap(repo, GEO, key) {
  const kinds = 'interesting_places,foods,amusements,sport';
  let n = 0;
  for (const dest of DESTS) {
    const g = GEO[dest]; if (!g) continue;
    const url = `https://api.opentripmap.com/0.1/en/places/radius?radius=8000&lon=${g.c[1]}&lat=${g.c[0]}`
      + `&kinds=${kinds}&rate=3&format=json&limit=150&apikey=${encodeURIComponent(key)}`;
    const res = await fetch(url);
    if (!res.ok) { console.warn(`  ${dest}: OpenTripMap answered ${res.status}, skipped`); continue; }
    const list = await res.json();
    for (const p of list) {
      if (!p.name || !p.xid || !p.point) continue;
      const k = String(p.kinds || '');
      const hit = BY_KIND.find(([kind]) => k.split(',').includes(kind));
      const category = hit ? hit[1] : 'Culture';
      repo.save({
        id: `otm:${p.xid}`, dest, title: p.name.slice(0, 160), category,
        lat: p.point.lat, lng: p.point.lon,
        about: `Open data (© OpenStreetMap contributors). Kinds: ${k.split(',').slice(0, 4).join(', ')}`,
        feelings: (BY_CATEGORY[category] || []).join(','), source: 'opentripmap'
      });
      n++;
    }
    console.log(`  ${dest}: ${list.length} open-data places`);
    await new Promise(r => setTimeout(r, 300));     // stay well under OpenTripMap's free rate limit
  }
  return n;
}

const data = loadFrontendData();
const sqlAt = process.argv.indexOf('--sql');
if (sqlAt > -1) {                                    // Cloudflare D1: write SQL instead
  const out = process.argv[sqlAt + 1] || 'db/places.sql';
  const rows = [], collect = { save: row => rows.push(row) };
  importOwn(collect, data);
  if (process.env.OPENTRIPMAP_API_KEY) await importOpenTripMap(collect, data.GEO, process.env.OPENTRIPMAP_API_KEY);
  const lit = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
  const COLS = ['id', 'dest', 'title', 'venue', 'category', 'about', 'tip', 'time', 'lat', 'lng', 'google_id', 'feelings', 'source', 'updated'];
  const now = Date.now();
  const sql = readFileSync(config.schemaFile, 'utf8') + '\n-- places, generated by backend/scripts/import-places.mjs\n' + rows.map(r => {
    const row = { venue: null, category: null, about: null, tip: null, time: null, lat: null, lng: null, google_id: null, feelings: '', ...r, updated: now };
    return `INSERT INTO places (${COLS.join(', ')}) VALUES (${COLS.map(c => lit(row[c])).join(', ')})\n  ON CONFLICT(id) DO UPDATE SET `
      + COLS.filter(c => c !== 'id').map(c => `${c} = excluded.${c}`).join(', ') + ';';
  }).join('\n') + '\n';
  writeFileSync(out, sql);
  console.log(`${rows.length} places -> ${out}`);
  process.exit(0);
}

const db = openDatabase(config.dbFile, config.schemaFile);
const repo = placesRepo(db);

db.exec('BEGIN');
const own = importOwn(repo, data);
db.exec('COMMIT');
console.log(`${own} MoodTrip places -> ${config.dbFile}`);

const key = process.env.OPENTRIPMAP_API_KEY;
if (key) {
  const n = await importOpenTripMap(repo, data.GEO, key);
  console.log(`${n} open-data places from OpenTripMap`);
} else {
  console.log('No OPENTRIPMAP_API_KEY in backend/.env, so open-data places were skipped.');
}
console.table(repo.dests());
db.close();
