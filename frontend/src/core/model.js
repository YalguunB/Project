"use strict";
/* ============ MODEL: data + pure logic (no DOM) ============ */
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTH_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const WIN = [                     /* photo: a Pexels photo id (free to use), shown from images.pexels.com */
  { id:'sea',      name:'Sea', mood:'tide',   noun:'tide',  trait:'Salt air',    word:'salty', photo:29607525 },
  { id:'mountain', name:'Mountain', mood:'ember',  noun:'ridge', trait:'Thin air',    word:'high-air', photo:14200014 },
  { id:'city',     name:'City', mood:'dusk',   noun:'neon',  trait:'Night lights',word:'neon-lit', photo:18834566 },
  { id:'forest',   name:'Forest', mood:'forest', noun:'moss',  trait:'Green quiet', word:'green', photo:4500038 },
  { id:'history', name:'History', mood:'calm',   noun:'stone', trait:'Old streets', word:'storied', photo:772698 },
  { id:'desert',   name:'Desert', mood:'sun',    noun:'dune',  trait:'Wide horizon',word:'sun-baked', photo:459319 },
  { id:'snow',     name:'Snow', mood:'plum',   noun:'frost', trait:'Crisp air',   word:'snow-lit', photo:11037055 },
  { id:'fields',   name:'Steppe', mood:'rose',   noun:'steppe',trait:'Open steppe', word:'steppe', photo:39839229 }
];
const winPhoto = (w, width = 640) => `https://images.pexels.com/photos/${w.photo}/pexels-photo-${w.photo}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${width}&h=${Math.round(width * 1.15)}`;
const winPic = (w, width) => `<img src="${winPhoto(w, width)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
const BAG = [
  { id:'journal',   name:'Journal' },
  { id:'swim',      name:'Swimsuit' },
  { id:'paperback', name:'Paperback' },
  { id:'camera',    name:'Camera' },
  { id:'shoes',     name:'Trail shoes' },
  { id:'phones',    name:'Headphones' },
  { id:'sketch',    name:'Sketchbook' },
  { id:'party',     name:'Party shirt' }
];
const SOUND = [
  { id:'lofi',  name:'Seaside lo-fi', bars:[.35,.5,.62,.5,.38,.3,.42,.58,.7,.58,.44,.34,.4,.54,.64,.5,.38,.3] },
  { id:'brass', name:'Street brass band', bars:[.5,.9,.4,.8,.95,.45,.85,.6,1,.5,.9,.4,.75,.95,.5,.8,.45,.7] },
  { id:'rain',  name:'Rain and bells', bars:[.22,.3,.18,.34,.2,.28,.16,.32,.24,.36,.18,.3,.22,.34,.16,.28,.2,.26] },
  { id:'synth', name:'Aurora synths', bars:[.28,.34,.4,.46,.52,.58,.66,.74,.82,.9,.82,.74,.66,.58,.5,.44,.38,.32] },
  { id:'guitar', name:'Campfire guitar', bars:[.3,.55,.4,.6,.35,.5,.45,.65,.38,.52,.3,.58,.42,.6,.34,.5,.4,.32] },
  { id:'jazz',  name:'Late-night jazz', bars:[.4,.3,.55,.35,.7,.4,.5,.3,.62,.38,.58,.32,.66,.4,.48,.34,.56,.36] },
  { id:'drums', name:'Festival drums', bars:[.9,.3,.7,.35,.95,.3,.6,.4,.85,.3,.75,.35,.9,.4,.65,.3,1,.45] },
  { id:'piano', name:'Quiet piano', bars:[.2,.26,.34,.3,.4,.36,.28,.44,.5,.38,.3,.26,.4,.48,.34,.28,.22,.18] }
];
const FEEL = [
  { id:'rested',   label:'Rested',            role:'seeker' },
  { id:'inspired', label:'Inspired',          role:'dreamer' },
  { id:'free',     label:'Liberated',         role:'wanderer' },
  { id:'close',    label:'Connected',         role:'companion' },
  { id:'alive',    label:'Revived',           role:'chaser' },
  { id:'lighter',  label:'Relieved',          role:'drifter' },
  { id:'curious',  label:'Intrigued',         role:'explorer' },
  { id:'proud',    label:'Proud',             role:'climber' }
];
const STYLE = [
  { id:'bp',    name:'Backpacker',   desc:'Hostels, street food, buses',               mult:0.6 },
  { id:'comfy', name:'Comfortable',  desc:'Boutique stays, good dinners, the odd taxi',mult:1 },
  { id:'treat', name:'Treat myself', desc:'Design hotels, tasting menus, private guides', mult:1.9 }
];

/* ----- Five made-up destinations, from the database (tables destinations, trip_days, stops). Prices and best months are illustrative. -----
   win:   affinity 0-100 for [sea, mountain, city, forest, history, desert, snow, steppe]
   feel:  affinity for [rested, inspired, free, close, alive, lighter, curious, proud]
   sound: affinity for [lofi, brass, rain, synth] (the other four tracks count as neutral, 50)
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
const ANSWER_DEFAULTS = { window:'sea', energy:35, bag:[], sound:'lofi', feel:'rested' };   // the bag starts empty in the game
const SKIP_BAG = ['journal','swim','paperback'];   // what skipping the game packs
const S = {
  stage:'intro', reached:-1, cardSeen:false,
  ...ANSWER_DEFAULTS, bag:ANSWER_DEFAULTS.bag.slice(),
  budget:1800, style:'comfy', month:2, nights:7,
  dest:null, plan:null, adder:null, planId:null,  // planId: which of the account's saved plans is on screen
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
const energyWord = e => e < 15 ? 'Exhausted' : e < 45 ? 'Tired' : e < 70 ? 'Okay' : e < 90 ? 'Good' : 'Full of energy';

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
  const bagVals = S.bag.map(b => { const v = d.bag[BAG.findIndex(x => x.id === b)]; return v == null ? 50 : v; });
  const bag = bagVals.length ? bagVals.reduce((a, b) => a + b, 0) / bagVals.length : 50;
  const en = Math.max(0, 100 - Math.abs(S.energy - d.energy) * 1.3);
  const raw = .4 * d.win[wi] + .25 * en + .2 * d.feel[fi] + .1 * (d.sound[so] == null ? 50 : d.sound[so]) + .05 * bag;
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
