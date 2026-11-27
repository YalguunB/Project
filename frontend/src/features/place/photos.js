"use strict";
/* features/place/photos.js — Real photos of a venue at the top of the place panel, from Wikimedia Commons (free to reuse with credit).
   Every stop gets them: by its venue's name (only files that name it), else by its photo topic from the database
   (places.photo_q, like "kitsune udon"), else photos taken near its map position. The page asks Commons directly. Every photo shows its author and license and links to its Commons page,
   as the licenses (CC BY, CC BY-SA, CC0) require. Nothing is stored: the browser caches the answer for this visit only. */
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const UP_IMG = /^https:\/\/(upload|thumb)\.wikimedia\.org\//, CM_LINK = /^https:\/\/commons\.wikimedia\.org\//, LIC_LINK = /^https?:\/\/[a-z0-9.-]+\//i;
const photoCache = new Map();
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const plain = html => { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
const STOP = new Set(['the', 'and', 'with', 'from', 'cafe', 'restaurant', 'market', 'house', 'temple', 'museum']);

const photoOf = (p, idx) => {
  const ii = p.imageinfo && p.imageinfo[0]; if (!ii) return null;
  const m = ii.extmetadata || {}, v = k => m[k] && m[k].value;
  const src = UP_IMG.test(ii.thumburl || '') ? ii.thumburl : null, page = CM_LINK.test(ii.descriptionurl || '') ? ii.descriptionurl : null;
  if (!src || !page || !/\.(jpe?g|png|webp)$/i.test(p.title)) return null;
  return { src, page, idx, by:plain(v('Artist')).slice(0, 60) || 'Unknown author', lic:plain(v('LicenseShortName')).slice(0, 30) || 'See license',
           licUrl:LIC_LINK.test(v('LicenseUrl') || '') ? v('LicenseUrl') : page, alt:plain(v('ImageDescription')).slice(0, 140),
           text:fold([p.title, plain(v('ImageDescription')), plain(v('ObjectName')), v('Categories')].join(' ')) };
};
/* one Commons request; 10 files at most, because with more it leaves the credit details (extmetadata) off some of them */
async function commonsQuery(params){
  const q = new URLSearchParams({ action:'query', format:'json', origin:'*', prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'640', ...params });
  const j = await (await fetch(`${COMMONS}?${q}`)).json();
  return Object.values((j.query && j.query.pages) || {}).map(p => photoOf(p, p.index || 0)).filter(Boolean).sort((a, b) => a.idx - b.idx);
}
/* a named venue: only files whose name or description names it ("Japanese Covered Bridge (Chùa Cầu)" counts under either name) */
async function venuePhotos(name){
  const parts = [...new Set([name.replace(/\s*\([^)]*\)/g, ''), ...[...name.matchAll(/\(([^)]+)\)/g)].map(m => m[1])].map(s => s.trim()).filter(Boolean))];
  const phrases = parts.map(fold), words = [...new Set(fold(name).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w)))];
  const need = Math.min(2, words.length || 1);
  const list = await commonsQuery({ generator:'search', gsrnamespace:'6', gsrlimit:'10', gsrsearch:`${parts.map(s => `"${s}"`).join(' OR ')} filetype:bitmap` });
  return list.filter(p => phrases.some(f => p.text.includes(f)) || words.filter(w => p.text.includes(w)).length >= need);
}
/* a topic ("kitsune udon", "fado Lisbon"): files that mention it, the ones naming most of its words first */
async function topicPhotos(topic){
  const words = [...new Set(fold(topic).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP.has(w)))];
  const list = await commonsQuery({ generator:'search', gsrnamespace:'6', gsrlimit:'10', gsrsearch:`${topic} filetype:bitmap` });
  const hits = p => words.filter(w => p.text.includes(w)).length;
  return list.filter(p => hits(p) > 0).sort((a, b) => hits(b) - hits(a) || a.idx - b.idx);
}
/* only a map position: photos taken within a few hundred metres */
async function nearbyPhotos([lat, lng]){
  for (const r of ['300', '800']){
    const list = await commonsQuery({ generator:'geosearch', ggsnamespace:'6', ggslimit:'10', ggsradius:r, ggscoord:`${lat}|${lng}` });
    if (list.length >= 2) return list;
  }
  return [];
}
/* the photos for one stop: its venue, else its photo topic, else what was photographed nearby */
async function stopPhotos({ key, venue, topic, pos }){
  if (photoCache.has(key)) return photoCache.get(key);
  let list = [];
  try {
    if (venue) list = await venuePhotos(venue);
    if (list.length < 2 && topic && topic !== venue) list = list.concat(await topicPhotos(topic));
    if (list.length < 2 && pos) list = list.concat(await nearbyPhotos(pos));
  } catch (e) {}
  const seen = new Set(); list = list.filter(p => !seen.has(p.page) && seen.add(p.page)).slice(0, 6);
  photoCache.set(key, list);
  return list;
}
function galleryHTML(list, name){
  return `<ul class="pl-gal-list" aria-label="Photos of ${esc(name)}">${list.map((p, i) => `<li${i === 0 ? ' class="big"' : ''}>
      <a class="ph" href="${esc(p.page)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p.src)}" alt="${esc(p.alt || name)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer"></a>
      <small>${esc(p.by)} · <a href="${esc(p.licUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.lic)}</a></small></li>`).join('')}</ul>
    <p class="pl-gal-src">Photos: <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, tap one for the original</p>`;
}
async function loadPlacePhotos(spec, name){
  const box = () => { const b = $('#plGal'); return b && b.dataset.key === spec.key ? b : null; };
  if (!box()) return;
  const list = await stopPhotos(spec);
  const b = box(); if (!b) return;
  if (!list.length){ b.remove(); return; }
  b.innerHTML = galleryHTML(list, name); b.hidden = false;
}
