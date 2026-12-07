"use strict";
/* features/account/account.js — Account: the top-bar button, the sign-in / sign-up sheet and the account menu.
   A username and a password (backend/src/services/accounts.js), or Google / GitHub (backend/src/oauth.js). */
const ICON_USER = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="5.5" r="3"/><path d="M2.5 14c.8-2.8 3-4.2 5.5-4.2s4.7 1.4 5.5 4.2" stroke-linecap="round"/></svg>';
let authMode = 'login', authAfter = null, authGate = '';   // authAfter: what to do once signed in; authGate: why the sheet opened by itself ('card' = create my card, 'plan' = save my plan)
function paintAccountBtn(){
  const b = $('#acctBtn'); if (!b) return;
  b.hidden = !BE.canAccount;
  const a = BE.account;
  const h = `${ICON_USER}<span>${a ? 'Profile' : 'Sign in'}</span>`;
  if (b.dataset.h !== h){ b.dataset.h = h; b.innerHTML = h; }
  b.setAttribute('aria-label', a ? `Profile: ${a.name}` : 'Sign in or create an account');
  b.classList.toggle('on', !!a);
}
function openSheetWith(html){
  sheetFor = null; sheetOpener = document.activeElement;
  $('#shBody').innerHTML = html; $('.sheet').classList.remove('sheet-pass');
  const wrap = $('#sheet'); wrap.hidden = false;
  if (FX.on && !FX.reduced){ gsap.fromTo('.sheet-bd', { opacity:0 }, { opacity:1, duration:.3 }); gsap.fromTo('.sheet', { y:50, opacity:0, scale:.97 }, { y:0, opacity:1, scale:1, duration:.55, ease:'power4.out' }); }
  FX.bind(wrap);
  const first = $('#shBody input:not([type=hidden]), #shBody textarea'); (first || $('.sheet')).focus();
}
/* ---------- sign in: Google / GitHub first, then a username and password ---------- */
const PROVIDERS = {
  google:{ label:'Google', icon:'<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>' },
  github:{ label:'GitHub', icon:'<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>' }
};
let oauthOn = null;                   // { google: clientId|null, github: clientId|null }, fetched once
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
function oauthButtonsHTML(){
  if (!oauthOn) return '<div class="oauth" id="oauthBox" aria-busy="true"></div>';
  const ids = Object.keys(PROVIDERS).filter(p => oauthOn[p] || LOCAL);   // on your own computer the buttons show even before setup, with a hint
  if (!ids.length) return '<div class="oauth" id="oauthBox" hidden></div>';
  return `<div class="oauth" id="oauthBox">${ids.map(p => `<button type="button" class="btn oauth-b" data-act="oauth" data-p="${p}"${oauthOn[p] ? '' : ' data-off="1"'}>${PROVIDERS[p].icon}<span>Continue with ${PROVIDERS[p].label}</span></button>`).join('')}</div>
    <div class="or-line" role="separator"><span>or with a username</span></div>`;
}
async function loadProviders(){
  if (!oauthOn) oauthOn = await BE.providers().catch(() => ({})) || {};
  const box = $('#oauthBox');
  if (box && box.hasAttribute('aria-busy')){ const t = document.createElement('div'); t.innerHTML = oauthButtonsHTML(); box.replaceWith(...t.childNodes); FX.bind($('#shBody')); }
}
function authHTML(){
  const login = authMode === 'login';
  const head = authGate === 'card' ? 'Create your feeling card' : authGate === 'plan' ? 'Save your plan' : login ? 'Welcome back' : 'Create an account';
  const lead = authGate === 'card' ? 'Your five answers are ready. Sign in or create an account and your feeling card is made right away.'
    : authGate === 'plan' ? 'Sign in or create an account to keep this plan on any device. Or save it in this browser only.'
    : login ? 'Sign in to see your saved plans and reviews on any device.' : 'Keep plans in your account and post reviews under your name. What you already saved in this browser comes with you.';
  return `<div><p class="label accent">${authGate === 'card' ? 'Your feeling card' : authGate === 'plan' ? 'Your plan' : 'Your account'}</p><h2 class="heading" id="shTitle">${head}</h2>
    <p class="small muted" style="margin-top:8px">${lead}</p></div>
    ${oauthButtonsHTML()}
    <div class="seg" role="tablist" aria-label="Sign in or create an account">
      <button type="button" role="tab" class="seg-b" data-act="authmode" data-m="login" aria-selected="${login}">Sign in</button>
      <button type="button" role="tab" class="seg-b" data-act="authmode" data-m="signup" aria-selected="${!login}">Create account</button>
    </div>
    <form id="authForm" class="rform auth-form" novalidate>
      <label class="tfield"><span class="label muted">Username</span>
        <input class="tinput" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_.\\-]{3,24}" placeholder="${login ? 'Your username' : 'Pick a username'}" aria-describedby="uhint">
        <small class="fhint" id="uhint">${login ? '' : '3–24 letters, numbers, dots, dashes or underscores.'}</small></label>
      <label class="tfield"><span class="label muted">Password</span>
        <span class="pw-wrap"><input class="tinput" type="password" name="password" autocomplete="${login ? 'current-password' : 'new-password'}" required minlength="8" maxlength="200" placeholder="${login ? 'Your password' : 'At least 8 characters'}" aria-describedby="phint">
        <button type="button" class="pw-eye" data-act="pweye" aria-label="Show password" aria-pressed="false">Show</button></span>
        ${login ? '' : '<span class="pw-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'}
        <small class="fhint" id="phint"></small></label>
      ${login ? '' : '<p class="fine">There is no email and no password reset for username accounts, so keep your password somewhere safe. Google or GitHub sign-in avoids this.</p>'}
      <p class="notice" id="aerr" role="alert" hidden></p>
      <div class="sheet-foot">${authGate === 'plan' ? '<button type="button" class="btn btn-ghost" data-act="savelocal">Save in this browser only</button>' : '<button type="button" class="btn btn-ghost" data-act="closesheet">Cancel</button>'}<button class="btn btn-primary" type="submit" id="asub">${login ? 'Sign in' : 'Create account'}</button></div>
    </form>`;
}
function openAuth(mode, after, gate){ if (mode) authMode = mode; authAfter = after || null; authGate = gate || ''; openSheetWith(authHTML()); loadProviders(); }

/* live help while typing: username rules, password strength, Caps Lock */
function pwStrength(p){
  if (!p) return 0;
  let s = p.length >= 8 ? 1 : 0;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.max(p.length ? 1 : 0, Math.min(4, s));
}
function authLive(input, e){
  const f = input.form; if (!f || f.id !== 'authForm') return;
  input.removeAttribute('aria-invalid');
  if (input.name === 'username' && authMode === 'signup'){
    const v = input.value.trim(), h = $('#uhint');
    h.textContent = !v ? '3–24 letters, numbers, dots, dashes or underscores.' : /^[A-Za-z0-9_.-]{3,24}$/.test(v) ? `You will be @${v}.` : v.length < 3 ? 'A little longer: at least 3 characters.' : 'Only letters, numbers, dots, dashes or underscores.';
    h.classList.toggle('ok', /^[A-Za-z0-9_.-]{3,24}$/.test(v));
  }
  if (input.name === 'password'){
    const caps = e && e.getModifierState && e.getModifierState('CapsLock'), h = $('#phint');
    const m = $('.pw-meter'), s = pwStrength(input.value);
    if (m){ m.dataset.s = s; }
    h.textContent = caps ? 'Caps Lock is on.' : authMode === 'signup' && input.value ? ['', 'Weak: make it longer.', 'OK. Longer is stronger.', 'Good.', 'Strong.'][s] : '';
    h.classList.toggle('warn', !!caps);
  }
}
document.addEventListener('input', e => { if (e.target.matches && e.target.matches('#authForm input')) authLive(e.target, e); });
document.addEventListener('keyup', e => { if (e.target.matches && e.target.matches('#authForm input[name=password]')) authLive(e.target, e); });

function accountMenuHTML(){
  const a = BE.account;
  return `<div><p class="label accent">Your account</p><h2 class="heading" id="shTitle" translate="no">@${esc(a.name)}</h2>
    <p class="small muted" style="margin-top:8px">Your plans, reviews and comments are saved to this account.</p></div>
    <div class="menu-list">
      <button type="button" class="menu-item" data-act="creator"><b>My explorer</b><small>Change your traveler's look: skin, hair, hat, outfit and gear</small></button>
      <button type="button" class="menu-item" data-act="myplans"><b>My plans</b><small>Open, rename, delete, and review the places you went</small></button>
    </div>
    <div class="linked" id="linkedBox" aria-live="polite"></div>
    <div class="menu-list"><button type="button" class="menu-item" data-act="logout"><b>Sign out</b><small>This browser starts over as an anonymous traveler</small></button></div>
    <div class="sheet-foot"><button type="button" class="btn btn-secondary" data-act="closesheet">Close</button></div>`;
}
/* the account menu lists Google / GitHub: connected, or a button to connect */
async function paintLinked(){
  const box = $('#linkedBox'); if (!box) return;
  const [on, mine] = await Promise.all([oauthOn ? oauthOn : BE.providers().then(p => (oauthOn = p || {})), BE.identities()]);
  const ids = Object.keys(PROVIDERS).filter(p => on[p]); if (!$('#linkedBox')) return;
  if (!ids.length){ box.hidden = true; return; }
  const have = new Set((mine && mine.providers) || []);
  box.innerHTML = `<p class="label muted">Sign-in methods</p><ul>${ids.map(p => `<li>${PROVIDERS[p].icon}<span>${PROVIDERS[p].label}</span>${have.has(p)
      ? '<span class="status pill ok">Connected</span>' : `<button type="button" class="btn btn-secondary btn-sm" data-act="oauth" data-p="${p}" data-link="1">Connect</button>`}</li>`).join('')}
    ${mine && mine.password ? '<li><span class="key" aria-hidden="true">•••</span><span>Username and password</span><span class="status pill ok">On</span></li>' : ''}</ul>`;
}
async function submitAuth(form){
  const err = $('#aerr'), btn = $('#asub'), U = form.elements.username, P = form.elements.password, u = U.value.trim(), p = P.value;
  const fail = (msg, field) => { err.textContent = msg; err.hidden = false; if (field){ field.setAttribute('aria-invalid', 'true'); field.focus(); } if (FX.on && !FX.reduced) gsap.fromTo('.auth-form', { x:-6 }, { x:0, duration:.4, ease:'elastic.out(1,.3)' }); };
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(u)) return fail(BE.explain({ code:'bad_username' }), U);
  if (p.length < 8) return fail(BE.explain({ code:'bad_password' }), P);
  btn.disabled = true; err.hidden = true; const label = btn.textContent; btn.textContent = authMode === 'login' ? 'Signing in…' : 'Creating…'; btn.classList.add('busy');
  try {
    if (authMode === 'login') await BE.login(u, p); else await BE.signup(u, p);
    const then = authAfter; authAfter = null; authGate = '';
    closeSheet(); toast(authMode === 'login' ? `Signed in as ${BE.account.name}.` : `Welcome, ${BE.account.name}. Your account is ready.`);
    if (then) then();
  } catch (e) {
    btn.disabled = false; btn.textContent = label; btn.classList.remove('busy');
    fail(BE.explain(e), e.code === 'name_taken' || e.code === 'bad_username' ? U : e.code === 'wrong_login' || e.code === 'bad_password' ? P : null);
    if (e.code === 'wrong_login') P.select();
  }
}
