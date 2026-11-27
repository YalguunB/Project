/* backend/server.js — Starts MoodTrip: opens the database, builds the app, listens. */
import { config } from './src/config.js';
import { openDatabase } from './src/db.js';
import { createApp } from './src/app.js';
import { catalogRepo } from './src/repositories/catalog.js';
import { readFileSync } from 'node:fs';

const db = openDatabase(config.dbFile, config.schemaFile);
const catalog = catalogRepo(db);
if (catalog.empty()) {                                  // a new database: fill the trip catalog from db/seed/catalog.json
  const n = catalog.seed(JSON.parse(readFileSync(config.catalogFile, 'utf8')));
  console.log(`  catalog: seeded ${n.destinations} destinations and ${n.stops} stops`);
}
createApp({ config, db }).listen(config.port, () => {
  console.log(`MoodTrip is running at http://localhost:${config.port}`);
  console.log(`  database: ${config.dbFile}`);
  console.log(`  google places: ${config.googleKey ? 'on' : 'off (no GOOGLE_PLACES_API_KEY)'}`);
});
