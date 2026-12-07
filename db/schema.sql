-- MoodTrip database. Safe to run again: every statement is IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS docs (
  coll    TEXT    NOT NULL,           -- feelings | cards | reviews | trip
  id      TEXT    NOT NULL,           -- the traveler's public id (32 hex characters)
  data    TEXT    NOT NULL,           -- the document as JSON
  updated INTEGER NOT NULL,           -- milliseconds since 1970
  PRIMARY KEY (coll, id)
);
CREATE INDEX IF NOT EXISTS docs_by_time ON docs (coll, updated DESC);

CREATE TABLE IF NOT EXISTS owners (   -- who may change a traveler's documents: a hash of their secret, never the secret
  id      TEXT PRIMARY KEY,
  hash    TEXT    NOT NULL,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hits (     -- write counts per visitor and minute, for rate limiting
  k      TEXT    NOT NULL,
  bucket INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (k, bucket)
);

CREATE TABLE IF NOT EXISTS accounts (  -- a username and password, linked to one traveler id
  name    TEXT PRIMARY KEY,           -- the username in lower case (unique, case-insensitive)
  display TEXT    NOT NULL,           -- the username as the traveler typed it
  id      TEXT    NOT NULL UNIQUE,    -- the traveler id whose documents this account owns
  salt    TEXT    NOT NULL,
  hash    TEXT    NOT NULL,           -- PBKDF2-SHA256 of the password, never the password
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (  -- a signed-in browser: a hash of its token, never the token
  hash    TEXT PRIMARY KEY,
  id      TEXT    NOT NULL,
  name    TEXT    NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_id ON sessions (id);

CREATE TABLE IF NOT EXISTS identities (  -- "Continue with Google / GitHub": a provider's user, linked to one account
  provider TEXT    NOT NULL,           -- google | github
  sub      TEXT    NOT NULL,           -- the provider's id for that person (never changes)
  name     TEXT    NOT NULL,           -- accounts.name it signs in to
  email    TEXT,                       -- verified email, when the provider gave one
  created  INTEGER NOT NULL,
  PRIMARY KEY (provider, sub)
);
CREATE INDEX IF NOT EXISTS identities_by_name ON identities (name);

CREATE TABLE IF NOT EXISTS places (   -- every stop a trip can use: MoodTrip's own hand-written ones and open data (OpenTripMap / OpenStreetMap)
  id       TEXT PRIMARY KEY,          -- 'mt:<dest>:<stop title>' or 'otm:<OpenTripMap xid>'
  dest     TEXT    NOT NULL,          -- hoian | kyoto | lisbon | oaxaca | reykjavik
  title    TEXT    NOT NULL,          -- the stop as the planner shows it, or the place's own name
  venue    TEXT,                      -- the specific named venue, when there is one
  category TEXT,                      -- Relax | Food | Nature | Culture | Hands-on | Nightlife | Shopping | Views | Water | Transit
  about    TEXT,
  tip      TEXT,
  time     TEXT,                      -- usual time spent, e.g. '1–1.5 h'
  lat      REAL,
  lng      REAL,
  google_id TEXT,
  photo_q  TEXT,
  url      TEXT,                      -- where the description comes from (a Wikipedia article), for credit                      -- what to search Wikimedia Commons for to show photos of this stop (venue name or a topic)                     -- Google Place ID (an identifier only; Google content is never stored)
  feelings TEXT    NOT NULL DEFAULT '', -- comma-separated feelings this place suits: rested,inspired,free,close,alive,lighter,curious,proud
  source   TEXT    NOT NULL,          -- moodtrip | opentripmap
  updated  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS places_by_dest ON places (dest, source);

-- The trip catalog the page is built from (seeded from db/seed/catalog.json). A stop's notes, venue and map position
-- are its row in `places` (id 'mt:<dest>:<stop title>').
CREATE TABLE IF NOT EXISTS destinations (
  id         TEXT PRIMARY KEY,         -- hoian | lisbon | oaxaca | kyoto | reykjavik
  sort       INTEGER NOT NULL,         -- order on the page
  name       TEXT    NOT NULL,
  country    TEXT    NOT NULL,
  scene      TEXT    NOT NULL,         -- which drawing the page shows (frontend/src/visuals/scenes.js)
  blurb      TEXT    NOT NULL,
  photo      TEXT,                     -- JSON {pexels, by, page}: a free Pexels photo of the city, or null for the drawing
  energy     INTEGER NOT NULL,         -- 0-100: the energy level this place suits
  scores     TEXT    NOT NULL,         -- JSON {win, feel, sound, bag}: 0-100 affinity per game answer
  cost       TEXT    NOT NULL,         -- JSON {stay, food, trans}: [backpacker, comfortable, treat] USD per person per night/day
  months     TEXT    NOT NULL,         -- JSON [12 numbers]: how good each month is, 0-100
  center_lat REAL,
  center_lng REAL,
  zoom       REAL,
  updated    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trip_days (  -- 8 day templates per destination: arrival, six middle days, departure
  dest  TEXT    NOT NULL,
  idx   INTEGER NOT NULL,
  title TEXT    NOT NULL,
  PRIMARY KEY (dest, idx)
);
CREATE TABLE IF NOT EXISTS stops (      -- the stops of a day template, most important first
  dest     TEXT    NOT NULL,
  day_idx  INTEGER NOT NULL,
  idx      INTEGER NOT NULL,
  part     TEXT    NOT NULL,          -- a morning | m midday | p afternoon | e evening
  cost     INTEGER NOT NULL,          -- USD per person at the "comfortable" style
  place_id TEXT    NOT NULL,          -- places.id
  PRIMARY KEY (dest, day_idx, idx)
);

CREATE TABLE IF NOT EXISTS meta (       -- small settings, e.g. catalog_hash: which version of db/seed/catalog.json the catalog was filled from
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suggestions (  -- places travelers suggest for a city; an admin approves them into `places` (source traveler)
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  dest    TEXT    NOT NULL,
  title   TEXT    NOT NULL,
  about   TEXT    NOT NULL DEFAULT '',
  category TEXT,
  lat     REAL,
  lng     REAL,
  author  TEXT,                       -- the account name, when the traveler was signed in
  status  TEXT    NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS suggestions_by_status ON suggestions (status, created);
