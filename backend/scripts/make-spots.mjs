/* backend/scripts/make-spots.mjs — Writes backend/spots.json: the Google Place IDs the site uses, read from db/seed/catalog.json.
   The Cloudflare Worker (backend/worker.js) imports that list, so its Google key can only ask about these places.
   wrangler.jsonc runs this before every `wrangler dev` / `wrangler deploy`; nothing to do by hand. (The Express server asks its database.) */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const catalog = JSON.parse(readFileSync(root + 'db/seed/catalog.json', 'utf8'));
const ids = [...new Set(catalog.destinations.flatMap(d => d.days.flatMap(day => day.stops.map(s => s.google_id)).filter(Boolean)))].sort();
writeFileSync(root + 'backend/spots.json', JSON.stringify(ids, null, 1) + '\n');
console.log(ids.length + ' Place IDs -> backend/spots.json');
