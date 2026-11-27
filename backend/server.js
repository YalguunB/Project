/* backend/server.js — Starts MoodTrip: opens the database, builds the app, listens. */
import { config } from './src/config.js';
import { openDatabase } from './src/db.js';
import { createApp } from './src/app.js';
import { catalogRepo } from './src/repositories/catalog.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const db = openDatabase(config.dbFile, config.schemaFile);
const catalog = catalogRepo(db);
const seedText = readFileSync(config.catalogFile, 'utf8'), seedHash = createHash('sha256').update(seedText).digest('hex');
if (catalog.empty() || catalog.seededFrom() !== seedHash) {   // a new database, or db/seed/catalog.json changed: (re)fill the trip catalog
  const n = catalog.seed(JSON.parse(seedText)); catalog.markSeeded(seedHash);
  console.log(`  catalog: loaded ${n.destinations} destinations and ${n.stops} stops from db/seed/catalog.json`);
}
createApp({ config, db }).listen(config.port, () => {
  console.log(`MoodTrip is running at http://localhost:${config.port}`);
  console.log(`  database: ${config.dbFile}`);
  console.log(`  google places: ${config.googleKey ? 'on' : 'off (no GOOGLE_PLACES_API_KEY)'}`);
});
