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
  google_id TEXT,                     -- Google Place ID (an identifier only; Google content is never stored)
  feelings TEXT    NOT NULL DEFAULT '', -- comma-separated feelings this place suits: rested,inspired,free,close,alive,lighter,curious,proud
  source   TEXT    NOT NULL,          -- moodtrip | opentripmap
  updated  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS places_by_dest ON places (dest, source);
