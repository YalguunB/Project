"use strict";
/* features/planner/extra.js — More places for a plan, beyond the hand-written ideas: sights imported from Wikipedia on the admin page
   and places other travelers suggested (approved by an admin). They come with the catalog (MT_CATALOG.extra).
   Adding one makes a stop that remembers its place (s.ref), so the panel can show its description, photos and map pin.
   A stop a traveler typed in themselves can be suggested for everyone, from its panel. */
const EXTRA_INITIAL = 8;
let extraAll = false;
const extraFor = destId => (EXTRA[destId] || []);
const extraOf = (destId, ref) => extraFor(destId).find(p => p.id === ref) || null;
const partForCat = c => ({ Food:'m', Nightlife:'e', Nature:'a', Views:'a', Water:'a', Relax:'p', Shopping:'p' })[c] || 'p';
const SRC_LABEL = { wikipedia:'Wikipedia', traveler:'Traveler pick', opentripmap:'OpenStreetMap' };
function extraAdderHTML(k){
  const used = new Set(S.plan.days.flatMap(x => x.stops.map(s => s.ref).filter(Boolean)));
  const list = extraFor(S.dest.id).filter(p => !used.has(p.id))
    .sort((a, b) => (b.feelings.includes(S.feel) - a.feelings.includes(S.feel)) || (b.source === 'traveler') - (a.source === 'traveler') || a.title.localeCompare(b.title));
  if (!list.length) return '';
  const shown = extraAll ? list : list.slice(0, EXTRA_INITIAL);
  return `<p class="label muted">More places in ${esc(S.dest.name)}</p>
    <div class="adder-list">${shown.map(p => `<button class="pick" data-act="addextra" data-day="${k}" data-ref="${esc(p.id)}"><span>${esc(p.title)}<small>${esc(p.category)} · ${esc(SRC_LABEL[p.source] || 'Open data')}${p.feelings.includes(S.feel) ? ` · suits feeling ${esc(FEEL.find(f => f.id === S.feel).label.toLowerCase())}` : ''}</small></span><b class="tnum">+</b></button>`).join('')}</div>
    ${list.length > shown.length ? `<button class="btn btn-ghost btn-sm" type="button" data-act="moreextra" data-day="${k}">Show all ${list.length} places</button>` : ''}`;
}
ACT.moreextra = el => { extraAll = true; refreshPlan(`[data-act="addextra"][data-day="${el.dataset.day}"]`); };
ACT.addextra = el => {
  const k = +el.dataset.day, p = extraOf(S.dest.id, el.dataset.ref); if (!p) return;
  const id = ('x:' + p.id).slice(0, 24);
  const at = insertByPart(S.plan.days[k], { id, part:partForCat(p.category), title:p.title.slice(0, 60), cost:0, ref:p.id });
  S.adder = null; extraAll = false; refreshPlan(`.grip[data-id="${CSS.escape(id)}"]`); say(`Added ${p.title} to day ${k + 1}, position ${at + 1}.`);
};
/* the panel for a stop that came from these places */
function extraPlaceHTML(p, d){
  const credit = p.source === 'wikipedia' && p.url ? `<p class="fine">Description from <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Wikipedia</a> (CC BY-SA). Opening hours and prices are not listed here, so check before you go.</p>`
    : p.source === 'traveler' ? '<p class="fine">Suggested by a traveler and checked by MoodTrip. Check hours and prices before you go.</p>' : '<p class="fine">Open data. Check hours and prices before you go.</p>';
  return `<p class="pl-about">${esc(p.about || 'A place in ' + d.name + '.')}</p>${credit}${genericMapHTML({ title:p.title }, d)}`;
}

/* ---------- suggesting a place for everyone ---------- */
let suggestFor = null;
function suggestHTML(s){
  return `<div><p class="label accent">Share a place</p><h2 class="heading" id="shTitle">Suggest it to other travelers</h2>
      <p class="small muted" style="margin-top:8px">If MoodTrip approves it, everyone planning ${esc(S.dest.name)} can add it to their trip.</p></div>
    <form class="sug-form" id="sugForm">
      <label>Name of the place<input name="title" maxlength="80" required value="${esc(s.title)}"></label>
      <label>Why go? <small class="muted">(what it is, what to do there)</small><textarea name="about" rows="4" maxlength="600" required></textarea></label>
      <label>What kind of place<select name="category">${['Culture', 'Food', 'Nature', 'Views', 'Water', 'Relax', 'Hands-on', 'Nightlife', 'Shopping'].map(c => `<option>${c}</option>`).join('')}</select></label>
      <p class="err" id="sugErr" hidden></p>
      <div class="sheet-foot"><button type="button" class="btn btn-ghost" data-act="closesheet">Cancel</button><button class="btn btn-primary" type="submit" id="sugSub">Send suggestion</button></div>
    </form>`;
}
ACT.suggest = el => { const loc = locate(el.dataset.id); if (!loc) return; suggestFor = S.plan.days[loc[0]].stops[loc[1]]; closePlace(true); openSheetWith(suggestHTML(suggestFor)); };
document.addEventListener('submit', async e => {
  if (e.target.id !== 'sugForm') return;
  e.preventDefault();
  const f = e.target, err = $('#sugErr'), btn = $('#sugSub');
  const body = { dest:S.dest.id, title:f.elements.title.value.trim(), about:f.elements.about.value.trim(), category:f.elements.category.value };
  const pos = GEO[S.dest.id] && GEO[S.dest.id].p[suggestFor && suggestFor.title]; if (pos){ body.lat = pos[0]; body.lng = pos[1]; }
  if (body.title.length < 3 || body.about.length < 10){ err.textContent = 'Add a name and a sentence or two about it.'; err.hidden = false; return; }
  let sess = null; try { sess = JSON.parse(localStorage.getItem('mt.session.v1') || 'null'); } catch (x) {}
  btn.disabled = true;
  try {
    const res = await fetch('/api/suggest', { method:'POST', headers:{ 'content-type':'application/json', ...(sess && sess.token ? { authorization:'Bearer ' + sess.token } : {}) }, body:JSON.stringify(body) });
    if (!res.ok) throw new Error(res.status === 429 ? 'Too many suggestions in a minute. Try again shortly.' : 'The suggestion could not be sent. Try again later.');
    closeSheet(); toast('Thank you! Your suggestion was sent for review.');
  } catch (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; }
});
