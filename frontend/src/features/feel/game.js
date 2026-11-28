"use strict";
/* features/feel/game.js — Feel: progress, the round in view, scrolling. */
/* ---------- the game: progress, the round in view, battery ---------- */
function resetAnswers(){
  Object.assign(S, ANSWER_DEFAULTS, { bag:ANSWER_DEFAULTS.bag.slice() });
  touched.clear(); picked = false; paintHorizon();
  document.documentElement.style.setProperty('--energy', S.energy / 100);
}
function paintGame(){
  if (S.stage !== 'game' || !$('#gp')) return;
  const n = touched.size;
  $$('.gp-step').forEach(b => {
    const i = +b.dataset.n, done = touched.has(i);
    b.classList.toggle('done', done);
    if (i === gRound) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    b.setAttribute('aria-label', `Round ${i}, ${ROUNDS[i - 1].key}${done ? ', answered' : ''}`);
  });
  const bar = $('#gpBar'); bar.style.setProperty('--p', n / 5); bar.setAttribute('aria-valuenow', n); bar.setAttribute('aria-valuetext', `${n} of 5 rounds answered`);
  $$('.gp-dot').forEach(b => { if (+b.dataset.n === gRound) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $$('.gr').forEach(sec => {
    const i = +sec.dataset.n, done = touched.has(i);
    sec.classList.toggle('done', done); sec.classList.toggle('cur', i === gRound);
    const nx = $('.gr-next', sec);
    if (nx){
      nx.textContent = done ? `Next: ${ROUNDS[i].key}` : PREFILLED.has(i) ? 'Keep this and continue' : 'Skip this round';
      nx.classList.toggle('btn-primary', done); nx.classList.toggle('btn-ghost', !done);
    }
  });
  $('#gStartOver').hidden = n === 0;
  $('#gSum').textContent = n === 5 ? 'All 5 answered' : n === 0 ? 'Nothing answered yet · defaults will be used' : `${n} of 5 answered · defaults for the rest`;
  $('#gCta').textContent = n === 5 ? 'Reveal my feeling card' : 'See my feeling card';
}
function touch(n){
  if (touched.has(n)) return;
  touched.add(n); paintGame(); if (touched.size === 5) setTimeout(() => SFX.allDone(), 700);
  say(`Round ${n} answered. ${touched.size} of 5 done.`);
}
/* the round in view drives the orb's spot */
function activate(n){
  if (n === gRound) return;
  gRound = n; paintGame();
  if (GL.ok){ GL.setAnchor(gameAnchor()); GL.kick(.6); }
}
function unwatchGame(){ if (gIO){ gIO.disconnect(); gIO = null; } }
function watchGame(){
  unwatchGame();
  if (!('IntersectionObserver' in window)) return;
  gIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) activate(+en.target.dataset.n); }), { rootMargin:'-49% 0px -49% 0px' });
  $$('.gr').forEach(sec => gIO.observe(sec));
}
function scrollToRound(n){
  const sec = $('#gr' + n); if (!sec) return;
  sec.scrollIntoView({ behavior:FX.reduced ? 'auto' : 'smooth', block:'start' });
  activate(n);
  const h = $('h2', sec); if (h) h.focus({ preventScroll:true });
}
