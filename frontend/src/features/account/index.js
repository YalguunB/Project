"use strict";
/* features/account/index.js — Account: entry points. */
ACT.account = () => { if (BE.account){ openSheetWith(accountMenuHTML()); paintLinked(); } else openAuth('login'); };
ACT.signin = () => openAuth('login');
ACT.authmode = el => { authMode = el.dataset.m; $('#shBody').innerHTML = authHTML(); FX.bind($('#shBody')); const i = $('#shBody input'); if (i) i.focus(); };
ACT.pweye = el => {
  const i = el.parentNode.querySelector('input'), show = i.type === 'password';
  i.type = show ? 'text' : 'password'; el.textContent = show ? 'Hide' : 'Show';
  el.setAttribute('aria-pressed', String(show)); el.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); i.focus();
};
/* "Continue with Google / GitHub": leave for the provider. A plan waiting to be saved goes along in this tab's sessionStorage. */
ACT.oauth = async el => {
  const p = el.dataset.p, err = $('#aerr');
  if (el.dataset.off){
    if (err){ err.textContent = `${PROVIDERS[p].label} sign-in is not set up yet. Add ${p === 'google' ? 'GOOGLE_CLIENT_ID' : 'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET'} to backend/.env and restart the server (this hint only shows on your own computer).`; err.hidden = false; }
    return;
  }
  const extra = { link:!!el.dataset.link, gate:authGate, stage:S.stage };
  if (authGate === 'plan' && S.dest && S.plan) extra.trip = { v:1, window:S.window, energy:S.energy, bag:S.bag, sound:S.sound, feel:S.feel, budget:S.budget, style:S.style, month:S.month, nights:S.nights, destId:S.dest.id, plan:S.plan };
  el.disabled = true; el.classList.add('busy'); el.querySelector('span').textContent = `Opening ${PROVIDERS[p].label}…`;
  try { await BE.startOAuth(p, extra); }
  catch (e) { el.disabled = false; el.classList.remove('busy'); el.querySelector('span').textContent = `Continue with ${PROVIDERS[p].label}`; toast(BE.explain(e)); }
};
/* back from Google or GitHub: say what happened, and finish saving the plan if that is why they left */
BE.oauthReturn().then(r => {
  if (!r) return;
  const w = r.want || {}, label = PROVIDERS[w.provider] ? PROVIDERS[w.provider].label : 'that account';
  if (r.error){ setTimeout(() => toast(BE.explain({ code:r.error })), 400); return; }
  setTimeout(() => {
    toast(r.linked ? `${label} is connected. You can sign in with it from now on.` : r.created ? `Welcome, ${r.name}. Your account is ready, signed in with ${label}.` : `Signed in as ${r.name} with ${label}.`);
    const t = w.trip && cleanTrip(w.trip);
    if (w.gate === 'plan' && t){ restoreTrip(t); go('planner'); setTimeout(() => savePlan(), 600); }
    else if (w.stage === 'plans') go('plans');
  }, 400);
});
ACT.logout = async () => { closeSheet(true); await BE.logout(); toast('Signed out. This browser is a new anonymous traveler now.'); if (S.stage === 'plans') go('intro'); };
BE.on(paintAccountBtn);
BE.on(() => { const pt = $('.tab[data-tab="profile"] span'); if (pt) pt.textContent = BE.account ? 'Profile' : 'Sign in'; });
/* the phone's tab bar (components/tabbar.js) */
ACT.home = () => go('intro');
ACT.tabfield = () => go('field');
ACT.tabtrip = () => {
  if (GROUP[S.stage] >= 0) return;                          // already on a trip screen
  if (S.reached >= 3 && S.dest && S.plan) go('planner');
  else if (S.reached >= 2) go('matches');
  else if (S.reached >= 1) go('budget');
  else if (typeof saved !== 'undefined' && saved) ACT.resume();
  else go('game');
};
