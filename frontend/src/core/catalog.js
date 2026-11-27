"use strict";
/* core/catalog.js — The trip catalog from the database (GET /api/catalog, fetched by main.js), in the shapes the page uses.
   It replaces the hand-written files that used to live in src/data/places/; their content is now db/seed/catalog.json,
   which fills the database tables destinations, trip_days, stops and places.
     PLACE[destId][stop title] = [category, description, local tip, usual time, photo search topic]
     SPOT[destId][stop title]  = [venue name, Google Place ID]   (ratings, photos and reviews are fetched live, never stored)
     GEO[destId]               = { c:[lat, lng] city centre, z:zoom, p:{ [stop title]:[lat, lng] } }   (approximate positions) */
const PLACE = MT_CATALOG.place || {};
const SPOT = MT_CATALOG.spot || {};
const GEO = MT_CATALOG.geo || {};
const EXTRA = MT_CATALOG.extra || {};      // EXTRA[destId] = places beyond the plans (Wikipedia imports, approved traveler picks)
for (const [d, list] of Object.entries(EXTRA)) if (GEO[d]) for (const p of list) if (p.lat != null && !GEO[d].p[p.title]) GEO[d].p[p.title] = [p.lat, p.lng];
const placeInfo = (destId, title) => { const p = PLACE[destId] && PLACE[destId][title]; return p ? { cat:p[0], about:p[1], tip:p[2], time:p[3], photoQ:p[4] || '' } : null; };
const GID_RE = /^[A-Za-z0-9_-]{20,200}$/;
const spotOf = (destId, title) => { const s = SPOT[destId] && SPOT[destId][title]; return s && GID_RE.test(s[1]) ? { name:s[0], gid:s[1] } : null; };
/* a destination's real photo (Pexels, free to use), sized for where it is shown */
/* (cities made on the admin page carry a Wikimedia Commons photo instead: photo.url) */
const destPhoto = (d, w = 800) => !d || !d.photo ? ''
  : /^\d+$/.test(String(d.photo.pexels)) ? `https://images.pexels.com/photos/${d.photo.pexels}/pexels-photo-${d.photo.pexels}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${Math.round(w * .7)}`
  : /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(d.photo.url || '') ? d.photo.url : '';
const destPic = (d, w) => `<img style="object-fit:cover" src="${destPhoto(d, w)}" alt="${esc(d.name)}, ${esc(d.country)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
