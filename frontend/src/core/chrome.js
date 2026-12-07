"use strict";
/* core/chrome.js — Chrome: mood, 3D scene sync, stage nav, render and go(). */
/* ---------- chrome: mood, 3D scene sync, stage nav ---------- */
function moodFor(stage){
  return stage === 'intro' ? 'start' : stage === 'field' ? 'dusk' : picked ? archetype().mood : 'start';    // the page color is the chosen window's
}
/* re-color the page (and the 3D scene) for the current answers; the traveler cheers when the colors are lifting a low mood */
function applyMood(stage = S.stage){
  document.documentElement.dataset.mood = moodFor(stage);
  if (GL.ok){ GL.setMood(moodFor(stage)); GL.setCheer(isLifting()); }
}
function anchorFor(stage){
  const side = sideAnchor(stage);
  if (side) return side;
  const a = (ANCHOR[stage] || ANCHOR.intro)[innerWidth <= 860 ? 1 : 0];   // same breakpoint as the single-column layout
  const k = innerWidth > 560 && innerWidth <= 860 ? .78 : 1;               // tablets in portrait: same layout as a phone, smaller orb
  return { x:a[0], y:a[1], s:a[2] * k };
}
/* On wide screens the content of these pages leaves an empty column on the right. The traveler moves into it,
   grows to fill it and stays put while the page scrolls. Returns null when the column is too narrow (then ANCHOR is used). */
const SIDE_STAGES = new Set(['budget', 'matches', 'planner', 'plans']);
function sideAnchor(stage){
  if (!SIDE_STAGES.has(stage) || innerWidth <= 860 || !stageEl) return null;
  const W = innerWidth, H = innerHeight;
  let right = 0;
  for (const el of stageEl.querySelectorAll('*')){
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.width > W * .9) continue;   // skip hidden parts and full-width backgrounds
    if (r.right > right) right = r.right;
  }
  const free = W - Math.max(right, W * .5);
  if (free < SIDE_MIN) return null;
  const px = Math.min(free * .8, H * .68, 640);                  // the traveler's height in CSS pixels
  return { x:(W - free / 2) / W, y:.56, s:px / (SIDE_PX * Math.min(W, H)), pin:true };
}
const SIDE_MIN = 240;      // narrowest empty column (CSS px) worth moving into
const SIDE_PX = .8;        // traveler height in px per unit of anchor size per px of the screen's short side
/* the game's orb follows the round in view; round 2 also swells with the battery level */
function gameAnchor(){
  const a = anchorFor('r' + gRound);
  // pinned to the screen (no scroll drift), so the traveler never slides under the round's cards
  return gRound === 2 ? { x:a.x, y:a.y, s:a.s * (.72 + S.energy / 100 * .5), pin:true } : { ...a, pin:true };
}
const bagOn = stage => BAG_STAGES.has(stage);
function pushTraits(){ if (GL.ok) GL.setTraits({ window:S.window, energy:S.energy, sound:S.sound, feel:S.feel }); }
function syncGL(stage){
  if (!GL.ok) return;
  GL.setMood(moodFor(stage)); GL.setCheer(isLifting());
  pushTraits();
  GL.setBag(bagOn(stage) ? S.bag : []);
  GL.setAnchor(stage === 'game' ? gameAnchor() : anchorFor(stage));
  GL.setOrbVisible(stage !== 'field' && stage !== 'game' && stage !== 'card' && stage !== 'planner');   // no traveler on the game page, the card or the plan
  GL.setFieldMode(stage === 'field');
  GL.kick(.8);
}
function paintHorizon(){          // CSS fallback scenery, used only when WebGL is unavailable
  const h = $('#horizon');
  h.classList.toggle('on', S.stage !== 'intro');
  $$('svg', h).forEach(s => s.classList.toggle('on', s.dataset.scene === S.window));
}
function paintChrome(){
  const g = GROUP[S.stage];
  const rail = $('#stages'); rail.hidden = g < 0;       // the step rail (right side) belongs to the trip screens only
  rail.innerHTML = g < 0 ? '' : STAGE_NAMES.map((n, i) => {
    const ok = i <= S.reached && (i !== 3 || S.plan);
    return `<button class="stagebtn ${i < g ? 'done' : ''}" data-nav="${i}" ${ok ? '' : 'disabled'} ${i === g ? 'aria-current="step"' : ''}><i></i><span>${n}</span></button>`;
  }).join('');
  [['#fieldBtn', 'field']].forEach(([id, st]) => { const b = $(id); if (S.stage === st) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  /* the phone's tab bar: which tab this screen belongs to */
  const tab = S.stage === 'intro' ? 'home' : S.stage === 'field' ? 'field' : S.stage === 'plans' ? 'plans' : GROUP[S.stage] >= 0 ? 'trip' : '';
  $$('.tab').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const pt = $('.tab[data-tab="profile"] span'); if (pt) pt.textContent = BE.account ? 'Profile' : 'Sign in';
  /* the phone's status bar takes the page color */
  requestAnimationFrame(() => { const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.body).backgroundColor; });
  FX.bind($('.top'));
}
function updateFieldCount(){
  const b = $('#fieldCount'); b.hidden = !BE.ready; if (BE.ready) b.textContent = BE.cards().length;
  const tn = $('#tabFieldN'); if (tn){ tn.hidden = !BE.ready || !BE.cards().length; tn.textContent = BE.ready ? Math.min(99, BE.cards().length) : ''; }
  $('#fieldBtn').setAttribute('aria-label', BE.ready ? `The field, ${BE.cards().length} ${plural(BE.cards().length, 'card', 'cards')} floating` : 'The field');
}
/* render a screen (inside the page curtain when there is one); returns the paused entrance timeline */
function render(stage, opts = {}){
  try {
    if (opts.before) opts.before();
    closeSheet(true); closePlace(true); unwatchGame();
    if (stage === 'field' && S.stage !== 'field') prevStage = S.stage;
    S.stage = stage;
    if (GROUP[stage] > S.reached) S.reached = GROUP[stage];
    if (stage === 'card') S.cardSeen = true;
    if (stage === 'game') gRound = 1;
    document.documentElement.classList.toggle('in-game', stage === 'game');
    document.documentElement.dataset.mood = moodFor(stage);
    syncGL(stage); paintHorizon(); paintChrome();
    stageEl.innerHTML = I18N.html(VIEWS[stage]());
    window.scrollTo(0, 0);
    if (AFTER[stage]) AFTER[stage]();
    if (GL.ok && SIDE_STAGES.has(stage)) GL.setAnchor(anchorFor(stage));   // measured now that the page is in
    FX.bind(stageEl);
    const tl = FX.enter(stageEl);
    if (opts.focus !== false){ const h = $('#h1'); if (h) h.focus({ preventScroll:true }); }
    return tl;
  } catch (e) { console.error(e); return null; }
}
let navBusy = false;
function go(stage, opts = {}){
  if (navBusy || (stage === S.stage && !opts.force)) return;
  if (opts.instant){ const tl = render(stage, opts); if (tl) tl.play(); return; }
  navBusy = true;
  const m = MOODS[moodFor(stage)] || MOODS.start;
  FX.curtain(STAGE_LABEL[stage] || '', m.accent, m.accentInk, () => render(stage, opts)).then(() => { navBusy = false; }, () => { navBusy = false; });
}
/* plans and matches fill in after the page appears, so the empty column is measured again when the content changes size */
if (window.ResizeObserver && stageEl){
  let sideT = 0;
  new ResizeObserver(() => {
    clearTimeout(sideT);
    sideT = setTimeout(() => { if (GL.ok && SIDE_STAGES.has(S.stage)) GL.setAnchor(anchorFor(S.stage)); }, 150);
  }).observe(stageEl);
}
