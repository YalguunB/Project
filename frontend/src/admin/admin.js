"use strict";
/* frontend/src/admin/admin.js — the admin page (admin.html). Three tools, all built on open data fetched in this browser:
     1. Cities and places: pull sights near a city from Wikipedia (geosearch), pick some, import them -> POST /api/admin/places
     2. New city: from a city name, Wikipedia (place, photo), Wikivoyage (blurb) and nearby sights -> suggested scores,
        costs and 8 day templates to review and edit -> PUT /api/admin/destinations
     3. Suggestions: places travelers suggested -> approve (they appear in the planner) or reject
   The admin token stays in sessionStorage (this tab only). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'mt.admin.v1';
  const CATS = ['Culture', 'Food', 'Nature', 'Views', 'Water', 'Relax', 'Shopping', 'Nightlife', 'Hands-on', 'Transit'];
  const SEEDLESS = d => d.scene === 'city';                     // cities made here; the hand-written ones have their own scenes
  const WIN = ['Sea', 'Mountain', 'City', 'Forest', 'History', 'Desert', 'Snow', 'Steppe'];
  const FEEL = ['Rested', 'Inspired', 'Liberated', 'Connected', 'Revived', 'Relieved', 'Intrigued', 'Proud'];
  const SOUND = ['Lo-fi', 'Brass', 'Rain', 'Synths'];
  const BAG = ['Journal', 'Swimsuit', 'Paperback', 'Camera', 'Trail shoes', 'Headphones', 'Sketchbook', 'Party shirt'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FEEL_OF = { Relax: [0, 5], Nature: [0, 2, 6], Culture: [1, 6, 7], Food: [3, 4], 'Hands-on': [7, 1, 3], Nightlife: [4, 3], Shopping: [5, 6], Views: [2, 1], Water: [0, 2], Transit: [] };

  let token = sessionStorage.getItem(KEY) || '', catalog = null;
  const msg = (t, ms = 3200) => { const m = $('#msg'); m.textContent = t; m.style.display = 'block'; clearTimeout(msg.t); msg.t = setTimeout(() => m.style.display = 'none', ms); };

  async function api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...(opts.headers || {}) } });
    const body = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) throw Object.assign(new Error((body && body.error) || `HTTP ${r.status}`), { status: r.status });
    return body && body.data !== undefined ? body.data : body;
  }
  const wiki = async (host, params) => {
    const u = new URL(`https://${host}/w/api.php`);
    Object.entries({ action: 'query', format: 'json', formatversion: 2, origin: '*', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u); if (!r.ok) throw new Error(`${host} ${r.status}`); return r.json();
  };
  const WP = 'en.wikipedia.org', WV = 'en.wikivoyage.org', CM = 'commons.wikimedia.org';
  const plain = html => { const d = document.createElement('div'); d.innerHTML = String(html || ''); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const sentences = (t, n) => (String(t || '').match(/[^.!?]+[.!?]+(\s|$)/g) || [t || '']).slice(0, n).join('').trim();

  /* ---------- sign in ---------- */
  async function signIn() {
    try { await api('/api/admin/check'); }
    catch (e) {
      const err = $('#loginErr'); err.hidden = false;
      err.textContent = e.status === 503 ? 'The server has no ADMIN_TOKEN (16+ characters) in backend/.env. Add one and restart it.'
        : e.status === 429 ? 'Too many tries. Wait a minute.' : 'That password is not right.';
      sessionStorage.removeItem(KEY); return;
    }
    sessionStorage.setItem(KEY, token);
    $('#login').hidden = true; $('#app').hidden = false;
    await loadCatalog(); renderCities(); renderNewCity(); loadSuggestions();
  }
  $('#loginForm').addEventListener('submit', e => { e.preventDefault(); token = $('#token').value.trim(); signIn(); });
  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('.tabs button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    ['cities', 'newcity', 'suggestions'].forEach(t => $(`#tab-${t}`).hidden = t !== b.dataset.tab);
  }));
  async function loadCatalog() { catalog = await (await fetch('/api/catalog', { cache: 'no-store' })).json(); if (catalog.data) catalog = catalog.data; }

  /* ---------- sights near a point, from Wikipedia ---------- */
  const SKIP = /\b(railway station|metro station|subway station|bus station|tram stop|airport|hospital|school|university|college|embassy|consulate|company|headquarters|office building|municipality|parish|district|neighbou?rhood|suburb|electoral|constituency|ward|county|province|prefecture|census|hotel|apartment|residential|street in|road in|highway|motorway|cemetery|prison|barracks|power station|stadium)\b/i;
  const RULES = [
    ['Relax', /\b(spa|onsen|hot spring|thermal bath|bathhouse|sauna|hammam)\b/i],
    ['Water', /\b(beach|lake|river|bay|harbou?r|lagoon|waterfall|island|pier|marina|canal|coast)\b/i],
    ['Nature', /\b(park|garden|forest|botanical|nature reserve|zoo|hill|mountain|valley|wood|arboretum|volcano)\b/i],
    ['Views', /\b(viewpoint|lookout|observation|tower|belvedere|miradouro|summit|skyscraper|bridge)\b/i],
    ['Food', /\b(restaurant|market hall|food market|bakery|café|cafe|coffee|brewery|winery|cuisine|food)\b/i],
    ['Shopping', /\b(shopping|mall|market|bazaar|arcade|store|department store|shopping street)\b/i],
    ['Nightlife', /\b(bar|pub|nightclub|club|jazz|music venue|cabaret|casino)\b/i],
    ['Hands-on', /\b(workshop|cooking class|craft|pottery|studio)\b/i],
    ['Culture', /\b(museum|gallery|church|cathedral|basilica|temple|shrine|mosque|synagogue|palace|castle|fort|monastery|convent|theat(re|er)|opera|monument|memorial|square|plaza|library|ruins|historic|heritage|old town)\b/i]
  ];
  const guessCat = t => (RULES.find(([, re]) => re.test(t)) || ['Culture'])[0];

  async function sightsNear([lat, lng], radius = 10000, limit = 80) {
    const g = await wiki(WP, { list: 'geosearch', gscoord: `${lat}|${lng}`, gsradius: radius, gslimit: limit, gsnamespace: 0 });
    const hits = (g.query && g.query.geosearch) || [], out = [];
    for (let i = 0; i < hits.length; i += 20) {                 // the extracts API gives at most 20 pages per call
      const ids = hits.slice(i, i + 20).map(h => h.pageid).join('|');
      const r = await wiki(WP, { pageids: ids, prop: 'description|extracts|info|pageprops', exintro: 1, explaintext: 1, exsentences: 3, exlimit: 20, inprop: 'url', ppprop: 'disambiguation' });
      for (const p of (r.query && r.query.pages) || []) {
        if (p.missing || (p.pageprops && 'disambiguation' in p.pageprops)) continue;
        const h = hits.find(x => x.pageid === p.pageid); if (!h) continue;
        const text = `${p.title}. ${p.description || ''}. ${p.extract || ''}`;
        out.push({ pageid: p.pageid, title: p.title, about: sentences(p.extract, 2).slice(0, 600) || p.description || '', desc: p.description || '',
                   lat: h.lat, lng: h.lon, dist: h.dist, url: p.fullurl, category: guessCat(text), skip: SKIP.test(`${p.description || ''} ${sentences(p.extract, 1)}`) || /^List of /.test(p.title),
                   len: (p.extract || '').length });
      }
    }
    return out.sort((a, b) => (a.skip - b.skip) || (b.len - a.len));   // the better-described pages first
  }

  /* ---------- 1. cities and places ---------- */
  function renderCities() {
    const box = $('#tab-cities'), extra = catalog.extra || {};
    box.innerHTML = `<div class="card"><h2>Cities</h2><p class="muted small">Import sights near a city from Wikipedia. They appear in the planner under "More places in…" when travelers add a stop.</p>
      <div class="list">${catalog.destinations.map(d => {
        const ex = extra[d.id] || [], wp = ex.filter(p => p.source === 'wikipedia').length, tr = ex.filter(p => p.source === 'traveler').length;
        return `<div class="item"><span class="tag">${esc(d.id)}</span><div><strong>${esc(d.name)}, ${esc(d.country)}</strong>
          <p class="muted small">${d.days.length} days · ${wp} imported · ${tr} from travelers${SEEDLESS(d) ? ' · made here' : ''}</p></div>
          <button class="sm" data-import="${esc(d.id)}">Import nearby places</button>
          ${SEEDLESS(d) ? `<button class="sm danger" data-deldest="${esc(d.id)}">Delete city</button>` : `<span></span>`}</div>`;
      }).join('')}</div></div><div id="importer"></div>`;
    $$('[data-import]', box).forEach(b => b.onclick = () => openImporter(b.dataset.import));
    $$('[data-deldest]', box).forEach(b => b.onclick = async () => {
      if (!confirm(`Delete ${b.dataset.deldest} with its days, stops and places? This cannot be undone.`)) return;
      try { await api(`/api/admin/destinations/${b.dataset.deldest}`, { method: 'DELETE' }); msg('City deleted'); await loadCatalog(); renderCities(); }
      catch (e) { msg(`Could not delete: ${e.message}`); }
    });
  }

  async function openImporter(id) {
    const d = catalog.destinations.find(x => x.id === id), geo = (catalog.geo || {})[id] || {}, box = $('#importer');
    const have = (catalog.extra || {})[id] || [];
    box.innerHTML = `<div class="card"><h2>Places near ${esc(d.name)}</h2><p class="muted">Looking up Wikipedia…</p></div>`;
    box.scrollIntoView({ behavior: 'smooth' });
    if (!geo.c) { box.innerHTML = `<div class="card"><p class="err">${esc(d.name)} has no map center, so there is nothing to search around.</p></div>`; return; }
    let list;
    try { list = await sightsNear(geo.c); } catch (e) { box.innerHTML = `<div class="card"><p class="err">Wikipedia did not answer: ${esc(e.message)}</p></div>`; return; }
    const known = new Set(have.map(p => p.id)), core = new Set(Object.keys((catalog.place || {})[id] || {}).map(t => t.toLowerCase()));
    box.innerHTML = `<div class="card"><h2>Places near ${esc(d.name)}</h2>
      <p class="muted small">${list.length} Wikipedia articles within 10 km. Unchecked ones look like stations, districts, schools or hotels. Check what a traveler would enjoy, fix the category if needed, then import.</p>
      <div class="row"><button class="sm" id="imAll">Check all good ones</button><button class="sm" id="imNone">Uncheck all</button>
      <label class="small"><input type="checkbox" id="imReplace"> Replace earlier Wikipedia imports for ${esc(d.name)}</label></div>
      <div class="list">${list.map((p, i) => `<label class="item"><input type="checkbox" data-i="${i}" ${p.skip || core.has(p.title.toLowerCase()) ? '' : 'checked'}>
        <div><strong>${esc(p.title)}</strong>${known.has(`wp:${p.pageid}`) ? ' <span class="tag">already in</span>' : ''}<p class="muted small">${esc(p.desc || p.about.slice(0, 140))} · ${Math.round(p.dist)} m</p></div>
        <select data-c="${i}">${CATS.filter(c => c !== 'Transit').map(c => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <a class="small" href="${esc(p.url)}" target="_blank" rel="noopener">article</a></label>`).join('')}</div>
      <div class="row"><button class="primary" id="imGo">Import checked places</button><span class="muted small" id="imCount"></span></div>
      ${have.length ? `<h3 style="margin-top:22px">Already in ${esc(d.name)} (${have.length})</h3><div class="list">${have.map(p => `<div class="item"><span class="tag">${esc(p.source)}</span>
        <div><strong>${esc(p.title)}</strong><p class="muted small">${esc(p.category)}</p></div><span></span><button class="sm danger" data-rm="${esc(p.id)}">Remove</button></div>`).join('')}</div>` : ''}</div>`;
    const count = () => $('#imCount').textContent = `${$$('[data-i]:checked', box).length} checked`;
    count(); box.onchange = count;
    $('#imAll').onclick = () => { $$('[data-i]', box).forEach(c => c.checked = !list[+c.dataset.i].skip); count(); };
    $('#imNone').onclick = () => { $$('[data-i]', box).forEach(c => c.checked = false); count(); };
    $('#imGo').onclick = async () => {
      const places = $$('[data-i]:checked', box).map(c => { const p = list[+c.dataset.i]; return { pageid: p.pageid, title: p.title, about: p.about, lat: p.lat, lng: p.lng, url: p.url, category: $(`[data-c="${c.dataset.i}"]`, box).value }; });
      if (!places.length) return msg('Check at least one place');
      try { const r = await api('/api/admin/places', { method: 'POST', body: JSON.stringify({ dest: id, places, replace: $('#imReplace').checked }) });
            msg(`Imported ${r.imported} places into ${d.name}`); await loadCatalog(); renderCities(); }
      catch (e) { msg(`Import failed: ${e.message}`); }
    };
    $$('[data-rm]', box).forEach(b => b.onclick = async () => {
      try { await api(`/api/admin/places/${encodeURIComponent(b.dataset.rm)}`, { method: 'DELETE' }); b.closest('.item').remove(); await loadCatalog(); }
      catch (e) { msg(`Could not remove: ${e.message}`); }
    });
  }

  /* ---------- 2. a new city ---------- */
  let draft = null, pool = [];
  function renderNewCity() {
    $('#tab-newcity').innerHTML = `<div class="card"><h2>New city</h2>
      <p class="muted small">Type a city. The page finds it on Wikipedia, takes a photo from Wikimedia Commons and a line from Wikivoyage, and builds a first draft: scores, costs and 8 days from nearby sights. Check everything before you publish. The scores are guesses.</p>
      <form class="row" id="ncForm"><input class="grow" id="ncName" placeholder="e.g. Porto, Tbilisi, Hobart" required><button class="primary">Build a draft</button></form></div><div id="ncDraft"></div>`;
    $('#ncForm').onsubmit = e => { e.preventDefault(); buildDraft($('#ncName').value.trim()); };
  }
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 20);

  async function commonsPhoto(fileOrSearch, isSearch) {
    const params = { prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 1600 };
    const r = await wiki(CM, isSearch ? { ...params, generator: 'search', gsrnamespace: 6, gsrlimit: 8, gsrsearch: `${fileOrSearch} filetype:bitmap` }
                                      : { ...params, titles: `File:${fileOrSearch}` });
    const pages = ((r.query && r.query.pages) || []).filter(p => p.imageinfo && p.imageinfo[0] && p.imageinfo[0].thumburl)
      .sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const p of pages) {
      const ii = p.imageinfo[0], m = ii.extmetadata || {};
      if (ii.thumbwidth < 900 || ii.thumbwidth < ii.thumbheight) continue;       // landscape and big enough for a card
      return { url: ii.thumburl, by: plain(m.Artist && m.Artist.value).slice(0, 80) || 'Wikimedia Commons', lic: plain(m.LicenseShortName && m.LicenseShortName.value).slice(0, 40),
               page: ii.descriptionurl };
    }
    return null;
  }

  async function buildDraft(name) {
    const out = $('#ncDraft');
    out.innerHTML = `<div class="card"><p class="muted">Finding ${esc(name)} on Wikipedia…</p></div>`;
    try {
      const r = await wiki(WP, { titles: name, redirects: 1, prop: 'coordinates|pageimages|description|extracts|info', piprop: 'name', exintro: 1, explaintext: 1, exsentences: 4, inprop: 'url' });
      const p = r.query && r.query.pages && r.query.pages[0];
      if (!p || p.missing || !p.coordinates) { out.innerHTML = `<div class="card"><p class="err">No Wikipedia article with coordinates for "${esc(name)}". Try the full name, like "Porto" or "Hobart, Tasmania".</p></div>`; return; }
      const title = p.title.replace(/,.*$/, ''), [lat, lng] = [p.coordinates[0].lat, p.coordinates[0].lon];
      const country = ((p.description || '').match(/\bin (?:the )?([A-Z][\w' -]+?)(?:,|$)/) || [, ''])[1].replace(/^(north|south|east|west|central)(ern)? /i, '').trim();
      out.innerHTML = `<div class="card"><p class="muted">Found ${esc(p.title)}. Getting the photo, a Wikivoyage line and nearby sights…</p></div>`;
      const [voy, photo, sights] = await Promise.all([
        wiki(WV, { titles: title, redirects: 1, prop: 'extracts', exintro: 1, explaintext: 1, exsentences: 2 }).catch(() => null),
        (p.pageimage ? commonsPhoto(p.pageimage) : Promise.resolve(null)).then(x => x || commonsPhoto(`${title} city`, true)).catch(() => null),
        sightsNear([lat, lng], 10000, 120)
      ]);
      const vp = voy && voy.query && voy.query.pages && voy.query.pages[0];
      const intro = `${p.extract || ''} ${(vp && vp.extract) || ''}`;
      pool = sights.filter(s => !s.skip);
      draft = makeDraft({ title, country, lat, lng, intro, voyage: (vp && vp.extract) || '', photo, sights: pool });
      draft._wp = p.fullurl;
      renderDraft();
    } catch (e) { out.innerHTML = `<div class="card"><p class="err">Something failed: ${esc(e.message)}</p></div>`; }
  }

  /* suggested numbers: from words in the intro, the latitude and the mix of sights. All editable below. */
  function makeDraft({ title, country, lat, lng, intro, voyage, photo, sights }) {
    const has = re => re.test(intro), n = c => sights.filter(s => s.category === c).length, tot = Math.max(1, sights.length);
    const share = c => n(c) / tot, alat = Math.abs(lat), clamp = x => Math.max(0, Math.min(100, Math.round(x)));
    const win = [has(/\b(coast|sea|ocean|beach|seaside|bay|atlantic|pacific|mediterranean)\b/i) ? 78 : 14, has(/\b(mountain|alps|hills?|volcano|highlands)\b/i) ? 66 : 22, 88,
      clamp(20 + share('Nature') * 160), has(/\b(old town|temple|museum|heritage|historic|castle|palace|cathedral|monastery|ruins|shrine|medieval)\b/i) ? 75 : 20, has(/\bdesert\b/i) ? 72 : 5, alat > 55 || has(/\b(snow|ski|arctic)\b/i) ? 65 : 4, has(/\b(steppe|grassland|prairie|vineyard|wine|countryside|farmland)\b/i) ? 60 : 25];
    const fsum = Array(8).fill(0); sights.forEach(s => (FEEL_OF[s.category] || []).forEach(i => fsum[i]++));
    const fmax = Math.max(1, ...fsum), feel = fsum.map(v => clamp(45 + 47 * v / fmax));
    const night = share('Nightlife'), energy = clamp(48 + night * 120 + (has(/\b(capital|largest city|metropolis)\b/i) ? 12 : 0));
    const sound = [55, clamp(35 + night * 200), alat > 45 ? 62 : 35, clamp(45 + (has(/\b(capital|largest city|metropolis)\b/i) ? 25 : 0))];
    const bag = [55, win[0] > 50 || n('Water') > 2 ? 75 : 25, 50, 85, clamp(55 + share('Nature') * 120), 55, clamp(45 + share('Culture') * 70), clamp(35 + night * 200)];
    /* best months: temperate north peaks in late spring and early autumn; tropics prefer the dry winter months; the south is flipped */
    const north = [30, 35, 55, 72, 85, 82, 70, 70, 85, 75, 45, 32], tropic = [85, 85, 80, 70, 55, 45, 45, 45, 50, 60, 75, 85];
    let months = alat < 23 ? tropic : north; if (lat < 0) months = months.slice(6).concat(months.slice(0, 6));
    if (alat > 55) months = [40, 45, 50, 55, 70, 85, 90, 85, 65, 45, 35, 45];
    const blurb = (sentences(voyage, 1) || sentences(intro, 1)).replace(/\s*\([^)]*\)/g, '').slice(0, 90);
    return { id: slug(title), name: title, country, blurb, photo, energy, win, feel, sound, bag, months, center: [+lat.toFixed(4), +lng.toFixed(4)], zoom: 13,
             cost: { stay: [25, 95, 240], food: [14, 40, 95], trans: [5, 10, 25] }, days: makeDays(title, sights) };
  }

  const COST = { Culture: 12, Food: 20, Nature: 0, Views: 5, Water: 5, Relax: 30, Shopping: 10, Nightlife: 25, 'Hands-on': 35, Transit: 15 };
  const TIME = { Culture: '1.5–2 h', Food: '1–1.5 h', Nature: '2 h', Views: '45 min', Water: '2 h', Relax: '2 h', Shopping: '1.5 h', Nightlife: '2 h', 'Hands-on': '2–3 h', Transit: '1 h' };
  const TIP = { Culture: 'Check opening hours and the free-entry days before you go.', Food: 'Go a little before the lunch or dinner rush.', Nature: 'Bring water and good shoes.',
    Views: 'Come near sunset for the best light.', Water: 'Pack a towel and check the weather first.', Relax: 'Book ahead on weekends.', Shopping: 'Mornings are quieter.',
    Nightlife: 'Things start late here. Eat first.', 'Hands-on': 'Book a day or two ahead.', Transit: 'Leave plenty of time for check-in.' };
  const THEME = { Culture: 'Old stones & stories', Nature: 'Green day', Views: 'Big views', Water: 'By the water', Food: 'Taste the city', Shopping: 'Markets & shops',
    Nightlife: 'Late nights', Relax: 'A slow day', 'Hands-on': 'Make something' };
  const stopOf = (part, s) => ({ part, title: s.title.slice(0, 60), category: s.category, cost: COST[s.category] ?? 10, about: s.about, tip: TIP[s.category], time: TIME[s.category],
                                 lat: s.lat ?? null, lng: s.lng ?? null, photo_q: s.photo_q || s.title, url: s.url || null });
  const generic = (part, title, category, about, q) => stopOf(part, { title, category, about, photo_q: q });

  function makeDays(city, sights) {
    const left = sights.slice(0, 60), take = test => { const i = left.findIndex(test); return i < 0 ? null : left.splice(i, 1)[0]; };
    const day = c => take(s => s.category === c) || take(s => !['Food', 'Nightlife'].includes(s.category)) || take(() => true);
    const evening = i => take(s => s.category === 'Nightlife' || s.category === 'Food') ||
      (i % 2 ? generic('e', `Dinner in ${city}`, 'Food', `An evening meal of local dishes somewhere in ${city}.`, `${city} cuisine`)
             : generic('e', `${city} after dark`, 'Nightlife', `An evening walk and a drink while the city lights come on.`, `${city} at night`));
    const days = [];
    const first = take(s => s.category === 'Culture') || take(() => true);
    days.push({ title: 'Arrive & settle', stops: [first ? stopOf('p', first) : generic('p', `First walk in ${city}`, 'Culture', `An easy first walk through the centre of ${city}.`, city), stopOf('e', evening(1))] });
    const themes = ['Culture', 'Nature', 'Views', 'Water', 'Culture', 'Food'].map(t => left.some(s => s.category === t) ? t : 'Culture');
    themes.forEach((t, i) => {
      const a = day(t), p = day(t), stops = [a, p].filter(Boolean).map((s, k) => stopOf(k ? 'p' : 'a', s));
      while (stops.length < 2) stops.push(generic(stops.length ? 'p' : 'a', `Free time in ${city}`, 'Relax', 'A loose half day to wander, rest or go back to a favourite spot.', city));
      stops.push(stopOf('e', evening(i)));
      days.push({ title: THEME[t] || 'Around town', stops });
    });
    const last = take(s => s.category === 'Food' || s.category === 'Shopping') || take(() => true);
    days.push({ title: 'Last light', stops: [last ? stopOf('a', last) : generic('a', 'Final coffee', 'Food', 'One last unhurried coffee before you go.', `${city} café`),
      generic('p', 'Airport transfer', 'Transit', `Head to the airport or station with time to spare.`, `${city} airport`)] });
    days.forEach(d => d.stops.forEach(s => { if (!s.time) s.time = TIME[s.category]; }));
    return days;
  }

  const sliders = (key, labels, max = 100) => `<div>${labels.map((l, i) => `<label class="slider"><span>${l}</span>
    <input type="range" min="0" max="${max}" value="${draft[key][i]}" data-arr="${key}" data-i="${i}"><output>${draft[key][i]}</output></label>`).join('')}</div>`;
  const costRow = k => `<label class="f">${{ stay: 'Stay / night', food: 'Food / day', trans: 'Transport / day' }[k]} (backpacker · comfortable · treat, USD)
    <span class="row">${[0, 1, 2].map(i => `<input type="number" min="0" max="3000" style="width:90px" value="${draft.cost[k][i]}" data-cost="${k}" data-i="${i}">`).join('')}</span></label>`;

  function renderDraft() {
    const d = draft, unused = () => {
      const used = new Set(d.days.flatMap(x => x.stops.map(s => s.title)));
      return pool.filter(s => !used.has(s.title.slice(0, 60)));
    };
    const ph = d.photo;
    $('#ncDraft').innerHTML = `<div class="card"><h2>Draft: ${esc(d.name)}</h2>
      <p class="muted small">From <a href="${esc(d._wp)}" target="_blank" rel="noopener">Wikipedia</a>${ph ? `, photo by ${esc(ph.by)} (${esc(ph.lic)}) on <a href="${esc(ph.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : ''}.</p>
      <div class="row" style="align-items:flex-start;gap:20px">
        ${ph ? `<img class="photo" src="${esc(ph.url)}" alt="" referrerpolicy="no-referrer">` : `<div class="photo" style="display:grid;place-items:center"><span class="muted small">No landscape photo found. The card will show a drawn scene.</span></div>`}
        <div class="grow" style="display:grid;gap:10px">
          <label class="f">Id (letters only, used in links)<input data-f="id" value="${esc(d.id)}" pattern="[a-z]{2,20}"></label>
          <label class="f">Name<input data-f="name" value="${esc(d.name)}" maxlength="40"></label>
          <label class="f">Country<input data-f="country" value="${esc(d.country)}" maxlength="40" placeholder="Wikipedia did not say"></label>
          <label class="f">Short line (90 characters)<input data-f="blurb" value="${esc(d.blurb)}" maxlength="90"></label>
          <label class="f">Energy (0 calm, 100 busy)<input type="range" min="0" max="100" data-f="energy" value="${d.energy}"></label>
        </div></div></div>
      <div class="card"><h3>Scores (0–100)</h3><p class="muted small">How well the city fits each answer in the game. Matching weighs the window most, then energy and feeling.</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px;margin-top:10px">
          <div><strong class="small">Window</strong>${sliders('win', WIN)}</div><div><strong class="small">Feeling</strong>${sliders('feel', FEEL)}</div>
          <div><strong class="small">Sound</strong>${sliders('sound', SOUND)}<strong class="small">Bag</strong>${sliders('bag', BAG)}</div>
          <div><strong class="small">Best months</strong>${sliders('months', MON)}</div></div></div>
      <div class="card"><h3>Costs</h3><div style="display:grid;gap:10px;margin-top:10px">${['stay', 'food', 'trans'].map(costRow).join('')}</div></div>
      <div class="card"><h3>8 days</h3><p class="muted small">Day 1 is arrival and day 8 departure. Each day needs at least 2 stops. Part: a morning, m midday, p afternoon, e evening.</p>
        ${d.days.map((day, di) => `<div class="day"><div class="row"><strong>Day ${di + 1}</strong><input class="grow" data-day="${di}" value="${esc(day.title)}" maxlength="40"></div>
          ${day.stops.map((s, si) => `<div class="stop"><input data-s="${di}.${si}.title" value="${esc(s.title)}" maxlength="60" title="${esc(s.about)}">
            <select data-s="${di}.${si}.category">${CATS.map(c => `<option ${c === s.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
            <select data-s="${di}.${si}.part">${[['a', 'Morning'], ['m', 'Midday'], ['p', 'Afternoon'], ['e', 'Evening']].map(([v, l]) => `<option value="${v}" ${v === s.part ? 'selected' : ''}>${l}</option>`).join('')}</select>
            <input type="number" min="0" max="1000" data-s="${di}.${si}.cost" value="${s.cost}" title="Cost for a comfortable traveler, USD">
            <button class="sm danger" data-rmstop="${di}.${si}" ${day.stops.length <= 2 ? 'disabled' : ''}>×</button></div>`).join('')}
          ${day.stops.length < 6 ? `<div class="row" style="margin-top:8px"><select data-addto="${di}"><option value="">+ add a sight…</option>${unused().map((s, i) => `<option value="${pool.indexOf(s)}">${esc(s.title)} (${s.category})</option>`).join('')}</select></div>` : ''}
        </div>`).join('')}</div>
      <div class="card row"><button class="primary" id="ncSave">Publish ${esc(d.name)}</button><button id="ncDrop">Discard draft</button><span class="err small" id="ncErr"></span></div>`;
    const box = $('#ncDraft');
    box.oninput = e => {
      const t = e.target;
      if (t.dataset.f) draft[t.dataset.f] = t.type === 'range' ? +t.value : t.value;
      else if (t.dataset.arr) { draft[t.dataset.arr][+t.dataset.i] = +t.value; t.nextElementSibling.textContent = t.value; }
      else if (t.dataset.cost) draft.cost[t.dataset.cost][+t.dataset.i] = +t.value;
      else if (t.dataset.day) draft.days[+t.dataset.day].title = t.value;
      else if (t.dataset.s) { const [di, si, k] = t.dataset.s.split('.'); draft.days[+di].stops[+si][k] = k === 'cost' ? +t.value : t.value; }
    };
    box.onchange = e => {
      const t = e.target;
      if (t.dataset.addto !== undefined && t.value !== '') {
        const s = pool[+t.value], day = draft.days[+t.dataset.addto];
        day.stops.splice(day.stops.length - (day.stops.at(-1).part === 'e' ? 1 : 0), 0, stopOf('p', s)); renderDraft();
      }
    };
    $$('[data-rmstop]', box).forEach(b => b.onclick = () => { const [di, si] = b.dataset.rmstop.split('.').map(Number); draft.days[di].stops.splice(si, 1); renderDraft(); });
    $('#ncDrop').onclick = () => { draft = null; $('#ncDraft').innerHTML = ''; };
    $('#ncSave').onclick = publish;
  }

  async function publish() {
    const d = draft, err = $('#ncErr'); err.textContent = '';
    if (!/^[a-z]{2,20}$/.test(d.id)) return err.textContent = 'The id must be 2–20 lowercase letters.';
    if (!d.country.trim()) return err.textContent = 'Add the country.';
    if (!d.blurb.trim()) return err.textContent = 'Add a short line.';
    if (catalog.destinations.some(x => x.id === d.id && !SEEDLESS(x))) return err.textContent = `"${d.id}" is one of the hand-written cities. Pick another id.`;
    if (catalog.destinations.some(x => x.id === d.id) && !confirm(`${d.id} already exists. Replace it with this draft?`)) return;
    const body = { ...d }; delete body._wp; if (!body.photo) delete body.photo;
    try {
      const r = await api('/api/admin/destinations', { method: 'PUT', body: JSON.stringify(body) });
      /* the sights not used in the days go to the "add a stop" list */
      const used = new Set(d.days.flatMap(x => x.stops.map(s => s.title))), rest = pool.filter(s => !used.has(s.title.slice(0, 60))).slice(0, 80);
      if (rest.length) await api('/api/admin/places', { method: 'POST', body: JSON.stringify({ dest: d.id, replace: true,
        places: rest.map(p => ({ pageid: p.pageid, title: p.title, about: p.about, lat: p.lat, lng: p.lng, url: p.url, category: p.category })) }) }).catch(() => null);
      msg(`${d.name} is live with ${r.days} days and ${r.stops} stops`, 5000);
      draft = null; $('#ncDraft').innerHTML = `<div class="card"><p><strong>${esc(d.name)}</strong> is published. <a href="/">Open the site</a> and play the game to see it in the matches.</p></div>`;
      await loadCatalog(); renderCities();
    } catch (e) { err.textContent = e.message === 'bad_destination' ? 'The server refused the draft. Check that every day has a title and at least 2 stops.' : `Could not publish: ${e.message}`; }
  }

  /* ---------- 3. suggestions ---------- */
  async function loadSuggestions() {
    const box = $('#tab-suggestions');
    let items = [];
    try { const r = await api('/api/admin/suggestions'); items = r.items || []; } catch (e) { box.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
    const pending = items.filter(s => s.status === 'pending');
    $('#sugCount').textContent = pending.length ? `(${pending.length})` : '';
    const name = id => (catalog.destinations.find(d => d.id === id) || { name: id }).name;
    box.innerHTML = `<div class="card"><h2>Suggestions from travelers</h2><p class="muted small">Approved places appear in the planner's "More places in…" list for that city.</p>
      ${items.length ? `<div class="list">${items.map(s => `<div class="item" style="grid-template-columns:1fr auto auto auto"><div>
        <strong>${esc(s.title)}</strong> <span class="tag">${esc(name(s.dest))}</span> ${s.status !== 'pending' ? `<span class="tag">${esc(s.status)}</span>` : ''}
        <p class="muted small">${esc(s.about) || 'No description'} · ${s.author ? `by ${esc(s.author)}` : 'anonymous'} · ${new Date(s.created).toLocaleDateString()}${s.lat != null ? ` · ${(+s.lat).toFixed(4)}, ${(+s.lng).toFixed(4)}` : ''}</p></div>
        <select data-sc="${s.id}">${CATS.filter(c => c !== 'Transit').map(c => `<option ${c === (s.category || 'Culture') ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <button class="sm primary" data-ok="${s.id}" ${s.status === 'approved' ? 'disabled' : ''}>Approve</button>
        <button class="sm danger" data-no="${s.id}" ${s.status === 'rejected' ? 'disabled' : ''}>Reject</button></div>`).join('')}</div>` : `<p class="muted">No suggestions yet.</p>`}</div>`;
    const decide = async (id, action) => {
      try { await api(`/api/admin/suggestions/${id}`, { method: 'POST', body: JSON.stringify({ action, category: $(`[data-sc="${id}"]`, box).value }) });
            msg(action === 'approve' ? 'Approved. It is in the planner now.' : 'Rejected'); await loadCatalog(); loadSuggestions(); renderCities(); }
      catch (e) { msg(`Failed: ${e.message}`); }
    };
    $$('[data-ok]', box).forEach(b => b.onclick = () => decide(b.dataset.ok, 'approve'));
    $$('[data-no]', box).forEach(b => b.onclick = () => decide(b.dataset.no, 'reject'));
  }

  if (token) { $('#token').value = token; signIn(); }
})();
