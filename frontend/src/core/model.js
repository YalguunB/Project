"use strict";
/* ============ MODEL: data + pure logic (no DOM) ============ */
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const WIN = [                     /* photo: a Pexels photo id (free to use), shown from images.pexels.com; by/page credit the photographer */
  { id:'sea',      name:'Sea-facing',    sub:'Salt air, slow mornings',    mood:'tide',   noun:'tide',  trait:'Salt air',    word:'salty', photo:106132, by:'', page:'photo-of-sea-on-sunrise-106132' },
  { id:'mountain', name:'Mountain',      sub:'Thin air, big views',        mood:'ember',  noun:'ridge', trait:'Thin air',    word:'high-air', photo:2835436, by:'Francesco Ungaro', page:'photo-of-snow-capped-mountains-during-dawn-2835436' },
  { id:'city',     name:'City at night', sub:'Neon, noise, late dinners',  mood:'dusk',   noun:'neon',  trait:'Night lights',word:'neon-lit', photo:11340705, by:'Céline', page:'city-during-nighttime-11340705' },
  { id:'forest',   name:'Forest edge',   sub:'Birdsong, green quiet',      mood:'forest', noun:'moss',  trait:'Green quiet', word:'green', photo:1494639, by:'Ray Bilcliff', page:'trees-in-the-forest-1494639' },
  { id:'lake',     name:'Lakeside cabin', sub:'Still water, woodsmoke',  mood:'calm',   noun:'lake',  trait:'Still water', word:'lakeside', photo:28971101, by:'Ahmet Yüksek', page:'tranquil-cabin-by-autumn-lake-in-styria-28971101' },
  { id:'desert',   name:'Desert dunes',  sub:'Wide sky, warm sand',        mood:'sun',    noun:'dune',  trait:'Wide horizon',word:'sun-baked', photo:18672830, by:'', page:'sand-dunes-in-the-desert-18672830' },
  { id:'snow',     name:'Snowy north',   sub:'Crisp air, northern lights', mood:'plum',   noun:'frost', trait:'Crisp air',   word:'snow-lit', photo:1933320, by:'stein egil liland', page:'northern-lights-1933320' },
  { id:'fields',   name:'Countryside',   sub:'Vineyards, long lunches',    mood:'rose',   noun:'meadow',trait:'Open fields', word:'country', photo:20543241, by:'Wolfgang Weiser', page:'vineyard-in-countryside-20543241' }
];
const winPhoto = (w, width = 640) => `https://images.pexels.com/photos/${w.photo}/pexels-photo-${w.photo}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${width}&h=${Math.round(width * 1.15)}`;
const winPic = (w, width) => `<img src="${winPhoto(w, width)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
const BAG = [
  { id:'journal',   name:'Journal',     hint:'Quiet hours' },
  { id:'swim',      name:'Swimsuit',    hint:'Salt & sun' },
  { id:'paperback', name:'Paperback',   hint:'One slow read' },
  { id:'camera',    name:'Camera',      hint:'Catch moments' },
  { id:'shoes',     name:'Trail shoes', hint:'Move a lot' },
  { id:'phones',    name:'Headphones',  hint:'Own soundtrack' },
  { id:'sketch',    name:'Sketchbook',  hint:'Look closely' },
  { id:'party',     name:'Party shirt', hint:'Meet people' }
];
const SOUND = [
  { id:'lofi',  name:'Low-tide lo-fi',    hint:'Soft loops, slow waves',      bars:[.35,.5,.62,.5,.38,.3,.42,.58,.7,.58,.44,.34,.4,.54,.64,.5,.38,.3] },
  { id:'brass', name:'Street-band brass', hint:'Loud, warm, spontaneous',     bars:[.5,.9,.4,.8,.95,.45,.85,.6,1,.5,.9,.4,.75,.95,.5,.8,.45,.7] },
  { id:'rain',  name:'Rain on the roof',  hint:'Quiet, close, cosy',          bars:[.22,.3,.18,.34,.2,.28,.16,.32,.24,.36,.18,.3,.22,.34,.16,.28,.2,.26] },
  { id:'synth', name:'Night-drive synths',hint:'Neon and an open road',       bars:[.28,.34,.4,.46,.52,.58,.66,.74,.82,.9,.82,.74,.66,.58,.5,.44,.38,.32] }
];
const FEEL = [
  { id:'rested',   label:'Rested',            role:'seeker' },
  { id:'inspired', label:'Inspired',          role:'dreamer' },
  { id:'free',     label:'Free',              role:'wanderer' },
  { id:'close',    label:'Close to someone',  role:'companion' },
  { id:'alive',    label:'Alive',             role:'chaser' },
  { id:'lighter',  label:'Lighter',           role:'drifter' },
  { id:'curious',  label:'Curious',           role:'explorer' },
  { id:'proud',    label:'Proud',             role:'climber' }
];
const STYLE = [
  { id:'bp',    name:'Backpacker',   desc:'Hostels, street food, buses',               mult:0.6 },
  { id:'comfy', name:'Comfortable',  desc:'Boutique stays, good dinners, the odd taxi',mult:1 },
  { id:'treat', name:'Treat myself', desc:'Design hotels, tasting menus, private guides', mult:1.9 }
];

/* ----- Five made-up destinations, from the database (tables destinations, trip_days, stops). Prices and best months are illustrative. -----
   win:   affinity 0-100 for [sea, mountain, city, forest, lake, desert, snow, fields]
   feel:  affinity for [rested, inspired, free, close, alive, lighter, curious, proud]
   sound: affinity for [lofi, brass, rain, synth]
   bag:   affinity for [journal, swim, paperback, camera, shoes, phones, sketch, party]
   cost:  [backpacker, comfortable, treat] per night / per day, USD per person
   months: fit by month, Jan..Dec, 0-100 (>=75 best, >=45 good)
   days:  8 day-templates (arrival, 6 middle days, departure). Stops listed by priority:
          [part of day (a morning, m midday, p afternoon, e evening), title, comfortable cost]. */
const DEST = MT_CATALOG.destinations;            // from the database: GET /api/catalog (loaded by main.js before this file)

/* ----- Crowd reports (filled by the backend; empty until travelers share) ----- */
const CROWD = {};

/* ----- State ----- */
/* what an unanswered round falls back to (the game page can be left half-finished) */
const ANSWER_DEFAULTS = { window:'sea', energy:35, bag:['journal','swim','paperback'], sound:'lofi', feel:'rested', now:null };   // now: how you feel right now (core/feeling-colors.js)
const S = {
  stage:'intro', reached:-1, cardSeen:false,
  ...ANSWER_DEFAULTS, bag:ANSWER_DEFAULTS.bag.slice(),
  budget:1800, style:'comfy', month:2, nights:7,
  dest:null, plan:null, adder:null, planId:null,  // planId: which of the account's saved plans is on screen
  colors:'feeling'                                 // 'feeling': colors follow how you feel; 'window': the window's own colors
};
const ORDER = ['intro','game','card','budget','matches','planner'];

/* ----- Helpers ----- */
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const styleIdx = () => STYLE.findIndex(s => s.id === S.style);
const destById = id => DEST.find(d => d.id === id);

function energyLevel(e = S.energy){
  return e < 45 ? { key:'low',  per:2, pace:'Slow',   adj:'slow',   trait:'Unhurried',  label:'Low' }
       : e < 70 ? { key:'mid',  per:3, pace:'Steady', adj:'easy',   trait:'Easygoing',  label:'Steady' }
       :          { key:'high', per:4, pace:'Bright', adj:'lively', trait:'Full of go', label:'High' };
}
const energyWord = e => e < 15 ? 'Drained' : e < 45 ? 'Running low' : e < 70 ? 'Steady' : e < 90 ? 'Charged up' : 'Buzzing';

function archetype(){
  const w = WIN.find(x => x.id === S.window), f = FEEL.find(x => x.id === S.feel), lvl = energyLevel();
  return { w, f, lvl, mood:feelingPalette().mood, name:`${lvl.pace}-${w.noun} ${f.role}`,
           traits:[f.label, w.trait, lvl.trait], headline:`A ${lvl.adj}, ${w.word} kind of trip.` };
}

/* ----- Day slots: a stop's clock time comes from its position in the day ----- */
const PARTS = ['a','m','p','e'];
const PART_WORD = { a:'morning', m:'midday', p:'afternoon', e:'evening' };
const SLOTS = { 1:[11], 2:[10,16], 3:[9,13,18], 4:[8.5,12.5,16,19.5], 5:[8,11,14,17,20] };
function slotHour(i, n){ return n <= 5 ? SLOTS[n][i] : Math.min(8 + i * 1.75, 21); }
function slotPart(h){ return h < 11 ? 'a' : h < 15 ? 'm' : h < 18 ? 'p' : 'e'; }
function fmtHour(h){
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60), ap = hh >= 12 ? 'pm' : 'am', h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2,'0')} ${ap}`;
}
const partGap = (a, b) => Math.abs(PARTS.indexOf(a) - PARTS.indexOf(b));

/* ----- Plans ----- */
function tplIndex(k, n){ return k === 0 ? 0 : k === n - 1 ? 7 : 1 + ((k - 1) % 6); }
function stopOf(d, t, i){ const s = d.days[t][1][i]; return { id:`${d.id}:${t}:${i}`, part:s[0], title:s[1], cost:s[2] }; }
function genPlan(d, n, per){
  const days = [];
  for (let k = 0; k < n; k++){
    const t = tplIndex(k, n), [title, stops] = d.days[t];
    const picks = stops.map((_, i) => stopOf(d, t, i)).slice(0, per);
    picks.sort((a, b) => PARTS.indexOf(a.part) - PARTS.indexOf(b.part));
    days.push({ title, stops:picks });
  }
  return { days };
}
function catalog(d){
  const out = [];
  d.days.forEach(([title, stops], t) => stops.forEach((_, i) => out.push({ ...stopOf(d, t, i), from:title })));
  return out;
}
const scaleCost = c => c === 0 ? 0 : Math.max(1, Math.round(c * STYLE[styleIdx()].mult));
const stopCost = s => s.custom ? s.cost : scaleCost(s.cost);
function planCost(d, plan){
  const n = plan.days.length, si = styleIdx();
  const stays = n * d.cost.stay[si], food = n * d.cost.food[si], trans = n * d.cost.trans[si];
  const stops = plan.days.reduce((t, day) => t + day.stops.reduce((u, s) => u + stopCost(s), 0), 0);
  return { stays, food, stops, trans, total:stays + food + stops + trans };
}

/* ----- Scoring: 50% feeling, 25% month, 25% budget ----- */
function feelScore(d){
  const wi = WIN.findIndex(x => x.id === S.window), fi = FEEL.findIndex(x => x.id === S.feel), so = SOUND.findIndex(x => x.id === S.sound);
  const bagVals = S.bag.map(b => d.bag[BAG.findIndex(x => x.id === b)]);
  const bag = bagVals.length ? bagVals.reduce((a, b) => a + b, 0) / bagVals.length : 50;
  const en = Math.max(0, 100 - Math.abs(S.energy - d.energy) * 1.3);
  const raw = .4 * d.win[wi] + .25 * en + .2 * d.feel[fi] + .1 * d.sound[so] + .05 * bag;
  return Math.round(40 + .6 * raw);
}
/* Traveler reports blend in: the more people report, the more weight (never above 50%). */
function crowdFor(d){
  const c = CROWD[d.id];
  if (!c || !c.n) return null;
  const share = (c.byFeel[S.feel] || 0) / c.total;                 // strength-weighted share naming my feeling
  const score = Math.round(40 + 60 * Math.min(1, share / .6));
  const w = .5 * c.n / (c.n + 6);
  const top = Object.entries(c.count).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { n:c.n, score, w, top };
}
function budgetScore(total){
  const r = total / S.budget;
  return Math.round(r <= 1 ? 100 - 55 * Math.max(0, r - .6) : Math.max(0, 78 - (r - 1) * 190));
}
function rank(){
  const per = energyLevel().per;
  return DEST.map(d => {
    const plan = genPlan(d, S.nights, per), cost = planCost(d, plan);
    const base = feelScore(d), crowd = crowdFor(d), feel = crowd ? Math.round(base * (1 - crowd.w) + crowd.score * crowd.w) : base;
    const month = d.months[S.month], budget = budgetScore(cost.total);
    return { d, plan, cost, feel, base, crowd, month, budget, match:Math.round(.5 * feel + .25 * month + .25 * budget) };
  }).sort((a, b) => b.match - a.match);
}
/* average daily spend across the five places for a style, at the current trip length */
function avgDaily(styleId){
  const keep = S.style; S.style = styleId;
  const per = energyLevel().per;
  const t = DEST.reduce((sum, d) => sum + planCost(d, genPlan(d, S.nights, per)).total / S.nights, 0) / DEST.length;
  S.style = keep; return t;
}

/* ----- Months ----- */
const mlevel = v => v >= 75 ? 2 : v >= 45 ? 1 : 0;       // 2 best, 1 good, 0 off
function bestRange(d){
  const idx = d.months.map((v, i) => mlevel(v) === 2 ? i : -1).filter(i => i >= 0);
  if (!idx.length) return null;
  const runs = []; let a = idx[0], b = idx[0];
  for (const i of idx.slice(1)){ if (i === b + 1) b = i; else { runs.push([a, b]); a = b = i; } }
  runs.push([a, b]);
  return runs.map(([x, y]) => x === y ? MONTHS[x] : `${MONTHS[x]}–${MONTHS[y]}`).join(', ');
}
