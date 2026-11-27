/* Load test: 100 users sign up and post reviews at the same time, each from its own address.
   Usage: node reviews-test.mjs http://localhost:3999   (the server must run with TRUST_PROXY=1 so X-Forwarded-For is used) */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:3999';
const USERS = 100;
const catalog = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const PIDS = catalog.destinations.flatMap(d => d.days.flatMap((day, t) => day.stops.map((_, i) => `${d.id}:${t}:${i}`)));
const WINS = ['sea', 'mountain', 'city', 'forest', 'lake', 'desert', 'snow', 'fields'];
const FEELS = ['rested', 'inspired', 'free', 'close', 'alive', 'lighter', 'curious', 'proud'];
const TEXTS = ['Quiet and lovely early in the morning.', 'Worth it, but book ahead.', 'Too crowded at noon.', 'Best meal of the trip!',
  'Exactly what I needed after a hard month.', 'Fine, nothing special.', 'Bring water and good shoes.', 'Говь шиг уудам, гоё газар.',
  '<img src=x onerror=alert(1)> script test', '', 'Staff were kind and patient with us.'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const hex = n => randomBytes(n).toString('hex');
const ipOf = i => `10.0.${Math.floor(i / 250)}.${(i % 250) + 1}`;

const stats = {};
function note(step, ms, status) { (stats[step] ||= { ms: [], codes: {} }); stats[step].ms.push(ms); stats[step].codes[status] = (stats[step].codes[status] || 0) + 1; }
async function call(step, path, { method = 'GET', body, ip, key, token } = {}) {
  const t = performance.now();
  const res = await fetch(BASE + '/api/' + path, { method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip || '10.9.9.9', ...(key ? { 'x-mt-key': key } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) } });
  const text = await res.text(); note(step, performance.now() - t, res.status);
  let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) {}
  return { status: res.status, json };
}
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
function report(title) {
  console.log('\n' + title);
  for (const [k, v] of Object.entries(stats)) console.log(`  ${k.padEnd(22)} n=${String(v.ms.length).padEnd(4)} p50=${pct(v.ms, 50).toFixed(0).padStart(5)} ms  p95=${pct(v.ms, 95).toFixed(0).padStart(5)} ms  max=${Math.max(...v.ms).toFixed(0).padStart(5)} ms  status ${JSON.stringify(v.codes)}`);
  for (const k of Object.keys(stats)) delete stats[k];
}

/* ---------- 1. 100 users, all at once: sign up, post 3-8 reviews, then read everything back ---------- */
const users = Array.from({ length: USERS }, (_, i) => ({ i, ip: ipOf(i), id: hex(16), key: hex(32), name: `tester_${String(i).padStart(3, '0')}_${hex(2)}` }));
const t0 = performance.now();
await Promise.all(users.map(async u => {
  const r = await call('signup', 'auth/signup', { method: 'POST', ip: u.ip, body: { username: u.name, password: 'test-password-' + u.i, id: u.id, key: u.key } });
  u.token = r.json && r.json.token;
  const items = {};
  for (const pid of [...PIDS].sort(() => Math.random() - .5).slice(0, 3 + Math.floor(Math.random() * 6)))
    items[pid] = { r: 1 + Math.floor(Math.random() * 5), t: pick(TEXTS), f: pick(FEELS), w: pick(WINS), e: Math.floor(Math.random() * 101), at: Date.now(), ...(u.i % 2 ? { named: true } : {}) };
  u.items = items;
  await call('post reviews', `db/reviews/${u.id}`, { method: 'PUT', ip: u.ip, key: u.key, token: u.token, body: { v: 1, items } });
}));
const tWrite = performance.now() - t0;
await Promise.all(users.map(u => call('read (sync)', 'sync?reviews=&feelings=&cards=', { ip: u.ip })));
report(`1. ${USERS} users at once (writes done in ${(tWrite / 1000).toFixed(1)} s)`);

/* ---------- 2. is everything stored, and stored correctly? ---------- */
const all = (await call('check', 'sync?reviews=')).json.reviews.docs;
const byId = new Map(all.map(d => [d.id, d.data]));
const expected = users.reduce((n, u) => n + Object.keys(u.items).length, 0);
const got = users.reduce((n, u) => n + Object.keys((byId.get(u.id) || { items: {} }).items).length, 0);
const namedOk = users.every(u => Object.values((byId.get(u.id) || { items: {} }).items).every(x => u.i % 2 ? x.u === u.name : x.u === undefined));
const perPlace = {}; for (const d of all) for (const pid of Object.keys(d.data.items)) perPlace[pid] = (perPlace[pid] || 0) + 1;
const top = Object.entries(perPlace).sort((a, b) => b[1] - a[1]).slice(0, 3);
console.log('\n2. Stored data');
console.log(`  review documents: ${all.length} (expected ${USERS})`);
console.log(`  reviews: ${got} of ${expected} sent`);
console.log(`  names: ${namedOk ? 'only users who asked are named, and with their own account name' : 'WRONG'}`);
console.log(`  places reviewed: ${Object.keys(perPlace).length} of ${PIDS.length}; most reviewed: ${top.map(([p, n]) => p + ' (' + n + ')').join(', ')}`);

/* ---------- 3. safety: users cannot touch each other's reviews or fake a name ---------- */
const [a, b] = users;
const steal = await call('x', `db/reviews/${b.id}`, { method: 'PUT', ip: a.ip, key: a.key, body: { v: 1, items: { 'kyoto:0:0': { r: 1, t: 'hijacked' } } } });
const stealTok = await call('x', `db/reviews/${b.id}`, { method: 'PUT', ip: a.ip, token: a.token, body: { v: 1, items: { 'kyoto:0:0': { r: 1, t: 'hijacked' } } } });
const del = await call('x', `db/reviews/${b.id}`, { method: 'DELETE', ip: a.ip, key: a.key });
const anon = { id: hex(16), key: hex(32) };
await call('x', `db/reviews/${anon.id}`, { method: 'PUT', ip: '10.8.0.1', key: anon.key, body: { v: 1, items: { 'kyoto:0:0': { r: 5, t: 'hi', named: true, u: 'admin' } } } });
const fake = (await call('x', `db/reviews/${anon.id}`)).json.data.items['kyoto:0:0'];
const bigItems = {}; for (let i = 0; i < 301; i++) bigItems['kyoto:0:' + (i % 4) + i] = { r: 5 };
const tooMany = await call('x', `db/reviews/${hex(16)}`, { method: 'PUT', ip: '10.8.0.2', key: hex(32), body: { v: 1, items: bigItems } });
const huge = await call('x', `db/reviews/${hex(16)}`, { method: 'PUT', ip: '10.8.0.3', key: hex(32), body: { v: 1, items: { 'kyoto:0:0': { r: 5, t: 'x'.repeat(50000) } } } });
console.log('\n3. Safety');
console.log(`  overwrite someone else's reviews with own key: ${steal.status}   with own session: ${stealTok.status}   delete them: ${del.status}   (403 expected)`);
console.log(`  anonymous user claiming the name "admin": stored name = ${JSON.stringify(fake.u)} (undefined expected)`);
console.log(`  301 reviews in one document: ${tooMany.status} (400 expected)   50 kB document: ${huge.status} (413 expected)`);
for (const k of Object.keys(stats)) delete stats[k];

/* ---------- 4. rate limits from one address ---------- */
const one = { id: hex(16), key: hex(32) };
for (let i = 0; i < 40; i++) await call('40 writes, 1 address', `db/reviews/${one.id}`, { method: 'PUT', ip: '10.7.0.1', key: one.key, body: { v: 1, items: { 'kyoto:0:0': { r: 1 + i % 5 } } } });
await Promise.all(Array.from({ length: 12 }, (_, i) => call('12 sign-ins, 1 address', 'auth/login', { method: 'POST', ip: '10.7.0.2', body: { username: users[i].name, password: 'test-password-' + i } })));
report('4. Rate limits (30 writes / 8 sign-ins per minute per address)');

/* ---------- 5. 100 readers polling like open pages (every 3 s, 5 rounds) ---------- */
const tags = new Map();
for (let round = 0; round < 5; round++) {
  await Promise.all(users.map(async u => {
    const r = await call('poll (sync)', `sync?reviews=${encodeURIComponent(tags.get(u.i) || '')}`, { ip: u.ip });
    if (r.json) tags.set(u.i, r.json.reviews.tag);
  }));
  if (round < 4) await new Promise(r => setTimeout(r, 3000));
}
report('5. 100 open pages polling for new reviews (first poll downloads, later ones are "unchanged")');
