"use strict";
/* features/place/photos.js — Real photos of a venue at the top of the place panel, from Wikimedia Commons (free to reuse with credit).
   The page asks Commons directly (it allows that from any site) for files whose name or description mentions the venue,
   so photos of something else nearby are left out. Every photo shows its author and license and links to its Commons page,
   as the licenses (CC BY, CC BY-SA, CC0) require. Nothing is stored: the browser caches the answer for this visit only. */
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const UP_IMG = /^https:\/\/(upload|thumb)\.wikimedia\.org\//, CM_LINK = /^https:\/\/commons\.wikimedia\.org\//, LIC_LINK = /^https?:\/\/[a-z0-9.-]+\//i;
const photoCache = new Map();
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const plain = html => { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
const STOP = new Set(['the', 'and', 'with', 'from', 'cafe', 'restaurant', 'market', 'house', 'temple', 'museum']);

async function commonsPhotos(name){
  if (photoCache.has(name)) return photoCache.get(name);
  // "Japanese Covered Bridge (Chùa Cầu)" is searched as either name; a photo counts if it names either one, or two of its words
  const parts = [...new Set([name.replace(/\s*\([^)]*\)/g, ''), ...[...name.matchAll(/\(([^)]+)\)/g)].map(m => m[1])].map(s => s.trim()).filter(Boolean))];
  const phrases = parts.map(fold);
  const words = [...new Set(fold(name).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w)))];
  const need = Math.min(2, words.length || 1);
  // 10 at most: with more, Commons leaves the credit details (extmetadata) off some files
  const q = new URLSearchParams({ action:'query', format:'json', origin:'*', generator:'search', gsrnamespace:'6', gsrlimit:'10',
    gsrsearch:`${parts.map(s => `"${s}"`).join(' OR ')} filetype:bitmap`, prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'640' });
  let list = [];
  try {
    const j = await (await fetch(`${COMMONS}?${q}`)).json();
    list = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index).map(p => {
      const ii = p.imageinfo && p.imageinfo[0]; if (!ii) return null;
      const m = ii.extmetadata || {}, v = k => m[k] && m[k].value;
      const text = fold([p.title, plain(v('ImageDescription')), plain(v('ObjectName')), v('Categories')].join(' '));
      if (!phrases.some(f => text.includes(f)) && words.filter(w => text.includes(w)).length < need) return null;   // about this venue, not just near it
      const src = UP_IMG.test(ii.thumburl || '') ? ii.thumburl : null, page = CM_LINK.test(ii.descriptionurl || '') ? ii.descriptionurl : null;
      if (!src || !page) return null;
      return { src, page, by:plain(v('Artist')).slice(0, 60) || 'Unknown author', lic:plain(v('LicenseShortName')).slice(0, 30) || 'See license',
               licUrl:LIC_LINK.test(v('LicenseUrl') || '') ? v('LicenseUrl') : page, alt:plain(v('ImageDescription')).slice(0, 140) };
    }).filter(Boolean).slice(0, 6);
  } catch (e) { list = []; }
  photoCache.set(name, list);
  return list;
}
function galleryHTML(list, name){
  return `<ul class="pl-gal-list" aria-label="Photos of ${esc(name)}">${list.map((p, i) => `<li${i === 0 ? ' class="big"' : ''}>
      <a class="ph" href="${esc(p.page)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p.src)}" alt="${esc(p.alt || name)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer"></a>
      <small>${esc(p.by)} · <a href="${esc(p.licUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.lic)}</a></small></li>`).join('')}</ul>
    <p class="pl-gal-src">Photos: <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, tap one for the original</p>`;
}
async function loadPlacePhotos(sp){
  const box = () => { const b = $('#plGal'); return b && b.dataset.name === sp.name ? b : null; };
  if (!box()) return;
  const list = await commonsPhotos(sp.name);
  const b = box(); if (!b) return;
  if (!list.length){ b.remove(); return; }
  b.innerHTML = galleryHTML(list, sp.name); b.hidden = false;
}
