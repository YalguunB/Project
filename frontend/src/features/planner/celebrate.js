"use strict";
/* features/planner/celebrate.js — After "Save plan": the traveler cheers, confetti in the trip's colors, and a boarding pass
   slides up. The pass can be downloaded as an image or shared, and it asks for the departure day, which turns the home page
   nudge into a countdown (core/profile.js keeps the day on the trip). */

/* ---------- confetti: a short burst on a canvas above the page, in the current mood's colors ---------- */
function confetti(){
  if (FX.reduced) return;
  const cs = getComputedStyle(document.documentElement);
  const colors = ['--accent', '--glow', '--brand-ok', '--brand-line', '--text'].map(v => cs.getPropertyValue(v).trim()).filter(Boolean);
  const c = document.createElement('canvas'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr; const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const bits = Array.from({ length:140 }, (_, i) => {
    const fromLeft = i % 2 === 0;
    return { x:fromLeft ? -10 : W + 10, y:H * (.55 + Math.random() * .3), vx:(fromLeft ? 1 : -1) * (5 + Math.random() * 9), vy:-(9 + Math.random() * 11),
             r:Math.random() * Math.PI, vr:(Math.random() - .5) * .4, w:6 + Math.random() * 6, h:3 + Math.random() * 5, col:colors[i % colors.length], round:Math.random() < .3 };
  });
  const t0 = performance.now();
  (function frame(now){
    const t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
    for (const b of bits){
      b.vy += .38; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1.6) / .9); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.col;
      if (b.round){ ctx.beginPath(); ctx.arc(0, 0, b.h * .7, 0, 7); ctx.fill(); } else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2)) + 1);
      ctx.restore();
    }
    if (t < 2.6) requestAnimationFrame(frame); else c.remove();
  })(t0);
}
/* the traveler jumps and waves three times */
function cheerTraveler(){
  if (!GL.ok) return;
  GL.setCheer(true); [0, 380, 760].forEach((ms, i) => setTimeout(() => GL.kick(i ? 1.1 : 1.6), ms));
  setTimeout(() => GL.setCheer(isLifting()), 2600);
}

/* ---------- the boarding pass ---------- */
const CODE = { hoian:'HOI', lisbon:'LIS', oaxaca:'OAX', kyoto:'KYO', reykjavik:'REY' };
const tripYear = month => { const now = new Date(); return month >= now.getMonth() ? now.getFullYear() : now.getFullYear() + 1; };
const pad2 = n => String(n).padStart(2, '0');
function myTrip(){                                   // the profile's trip for what is on screen (recordTrip made it on save)
  const y = tripYear(S.month);
  return profile && profile.trips.find(t => t.dest === S.dest.id && t.month === S.month && t.year === y) || null;
}
function daysTo(t){ return t && t.day ? Math.ceil((new Date(t.year, t.month, t.day).getTime() - Date.now()) / DAY_MS) : null; }
function countText(t){
  const n = daysTo(t); if (n == null) return '';
  return n > 1 ? `${n} days to go` : n === 1 ? 'Tomorrow!' : n === 0 ? 'Today is the day!' : 'Have a great trip';
}
function passData(){
  const A = archetype(), d = S.dest, t = myTrip(), cost = planCost(d, S.plan).total;
  return { A, d, t, cost, code:CODE[d.id] || d.name.slice(0, 3).toUpperCase(), y:tripYear(S.month),
           date:t && t.day ? `${t.day} ${MONTH_FULL[S.month]} ${t.year}` : `${MONTH_FULL[S.month]} ${tripYear(S.month)}` };
}
function passHTML(where){
  const p = passData(), y = p.y, last = new Date(y, S.month + 1, 0).getDate();
  const val = p.t && p.t.day ? `${y}-${pad2(S.month + 1)}-${pad2(p.t.day)}` : '';
  return `<div class="pass-wrap">
    <p class="label accent">Plan saved${where ? ' · ' + esc(where) : ''}</p>
    <h2 class="heading" id="shTitle">You're going to ${esc(p.d.name)}!</h2>
    <article class="pass" id="pass">
      <div class="pass-pic">${winPic(p.A.w, 900)}<span class="pass-stamp" aria-hidden="true">Saved</span></div>
      <div class="pass-main">
        <div class="pass-route"><div><small>From</small><b>YOU</b></div><span class="pass-plane" aria-hidden="true">✈</span><div><small>To</small><b>${p.code}</b></div></div>
        <dl class="pass-grid">
          <div><dt>Destination</dt><dd>${esc(p.d.name)}, ${esc(p.d.country)}</dd></div>
          <div><dt>Date</dt><dd id="passDate">${esc(p.date)}</dd></div>
          <div><dt>Traveler</dt><dd>${esc(p.A.name)}</dd></div>
          <div><dt>Nights</dt><dd>${S.plan.days.length}</dd></div>
          <div><dt>Feeling</dt><dd>${esc(p.A.f.label)}</dd></div>
          <div><dt>Est. cost</dt><dd>${money(p.cost)}</dd></div>
        </dl>
      </div>
      <div class="pass-stub" aria-hidden="true"><b>${p.code}</b><span>${pad2(S.month + 1)}/${String(y).slice(2)}</span><i class="pass-bars"></i></div>
    </article>
    <div class="pass-when">
      <label for="passDay">When do you leave?</label>
      <input type="date" id="passDay" min="${y}-${pad2(S.month + 1)}-01" max="${y}-${pad2(S.month + 1)}-${last}" value="${val}">
      <p class="pass-count" id="passCount" aria-live="polite">${esc(countText(p.t) || 'Pick the day and the home page will count down with you.')}</p>
    </div>
    <div class="sheet-foot pass-acts">
      <button type="button" class="btn btn-secondary" data-act="passdl">Download image</button>
      <button type="button" class="btn btn-secondary" data-act="passshare">Share</button>
      ${BE.account ? '<button type="button" class="btn btn-ghost" data-act="myplans">My plans</button>' : ''}
      <button type="button" class="btn btn-primary" data-act="closesheet">Done</button>
    </div>
  </div>`;
}
function celebrate(where){
  SFX.fanfare(); setTimeout(() => SFX.stamp(), FX.reduced ? 300 : 950);
  cheerTraveler(); confetti();
  setTimeout(() => {
    openSheetWith(passHTML(where));
    $('.sheet').classList.add('sheet-pass');
    if (FX.on && !FX.reduced) gsap.fromTo('.pass-stamp', { scale:2.4, opacity:0, rotate:-30 }, { scale:1, opacity:1, rotate:-12, duration:.5, delay:.45, ease:'back.out(2.2)' });
  }, FX.reduced ? 0 : 500);
}

/* the departure day: kept on the trip in the profile, so the home page can count down */
document.addEventListener('change', e => {
  if (e.target.id !== 'passDay') return;
  const t = myTrip(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value || '');
  if (!t) return;
  t.day = m && +m[1] === t.year && +m[2] - 1 === t.month ? +m[3] : null;
  persistProfile();
  const p = passData(); $('#passDate').textContent = p.date;
  $('#passCount').textContent = countText(t) || 'Pick the day and the home page will count down with you.';
  if (t.day && GL.ok) GL.kick(1);
});

/* ---------- the pass as an image: drawn on a canvas, so it needs no library ---------- */
function loadImg(src){
  return new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function rr(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
async function passImage(){
  const p = passData(), cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
  const accent = v('--accent') || '#A3502C', ink = v('--text') || '#222', paper = v('--surface') || '#fff', muted = v('--muted') || '#666';
  const disp = getComputedStyle($('.heading') || document.body).fontFamily, body = getComputedStyle(document.body).fontFamily;
  const W = 1200, H = 520, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  ctx.fillStyle = v('--page') || '#eee'; ctx.fillRect(0, 0, W, H);
  ctx.save(); rr(ctx, 30, 30, W - 60, H - 60, 36); ctx.clip();
  ctx.fillStyle = paper; ctx.fillRect(30, 30, W - 60, H - 60);
  const img = await loadImg(winPhoto(p.A.w, 800));
  if (img){ const pw = 380, ph = H - 60, s = Math.max(pw / img.width, ph / img.height); ctx.drawImage(img, 30 + (pw - img.width * s) / 2, 30 + (ph - img.height * s) / 2, img.width * s, img.height * s); }
  else { ctx.fillStyle = accent; ctx.fillRect(30, 30, 380, H - 60); }
  ctx.fillStyle = accent; ctx.fillRect(W - 230, 30, 200, H - 60);
  ctx.restore();
  // perforation between ticket and stub
  ctx.strokeStyle = muted; ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W - 230, 60); ctx.lineTo(W - 230, H - 60); ctx.stroke(); ctx.setLineDash([]);
  const X = 450;
  ctx.fillStyle = accent; ctx.font = `600 18px ${body}`; ctx.fillText('MOODTRIP · BOARDING PASS', X, 92);
  ctx.fillStyle = ink; ctx.font = `700 76px ${disp}`; ctx.fillText('YOU', X, 190); ctx.fillText(p.code, X + 330, 190);
  ctx.fillStyle = accent; ctx.font = `400 46px ${body}`; ctx.fillText('✈', X + 200, 178);
  const cells = [['Destination', `${p.d.name}, ${p.d.country}`], ['Date', p.date], ['Traveler', p.A.name], ['Nights', String(S.plan.days.length)], ['Feeling', p.A.f.label], ['Est. cost', money(p.cost)]];
  cells.forEach(([k, val], i) => {
    const cx = X + (i % 2) * 260, cy = 260 + Math.floor(i / 2) * 78;
    ctx.fillStyle = muted; ctx.font = `600 15px ${body}`; ctx.fillText(k.toUpperCase(), cx, cy);
    ctx.fillStyle = ink; ctx.font = `600 24px ${body}`; ctx.fillText(val.length > 20 ? val.slice(0, 19) + '…' : val, cx, cy + 32);
  });
  const ct = countText(p.t); if (ct){ ctx.fillStyle = accent; ctx.font = `700 22px ${body}`; ctx.fillText(ct, X, H - 62); }
  ctx.fillStyle = v('--accent-text') || '#fff'; ctx.font = `700 52px ${disp}`; ctx.textAlign = 'center'; ctx.fillText(p.code, W - 130, 140);
  ctx.font = `600 22px ${body}`; ctx.fillText(`${pad2(S.month + 1)}/${String(p.y).slice(2)}`, W - 130, 180);
  for (let i = 0; i < 26; i++){ ctx.fillRect(W - 200 + i * 5.4, 330, i % 3 ? 2 : 4, 110); }
  ctx.save(); ctx.translate(310, 120); ctx.rotate(-.21); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; rr(ctx, -80, -30, 160, 60, 10); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 30px ${body}`; ctx.fillText('SAVED', 0, 11); ctx.restore();
  return new Promise(res => { try { c.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });
}
const passFile = () => `moodtrip-${S.dest.id}-${MONTH_FULL[S.month].toLowerCase()}.png`;
ACT.passdl = async () => {
  const b = await passImage(); if (!b){ toast('Could not make the image in this browser.'); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = passFile(); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
ACT.passshare = async () => {
  const p = passData(), text = `I'm going to ${p.d.name} in ${MONTH_FULL[S.month]} as a ${p.A.name}. Planned with MoodTrip.`;
  try {
    const b = await passImage(), file = b && new File([b], passFile(), { type:'image/png' });
    if (file && navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file], text, title:'My MoodTrip' }); return; }
    if (navigator.share){ await navigator.share({ text, url:location.origin, title:'My MoodTrip' }); return; }
    await navigator.clipboard.writeText(`${text} ${location.origin}`); toast('Copied to your clipboard.');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Sharing is not available here. Try Download image.'); }
};
