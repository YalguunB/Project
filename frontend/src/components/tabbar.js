"use strict";
/* components/tabbar.js — The phone's bottom tab bar (shown under 760px wide, like an app): Home, Trip, Field, Plans, Profile.
   core/chrome.js marks the current tab; the actions live in features/account/index.js (home, tabtrip) and the existing ACT handlers. */
const TAB_ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  trip:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  field:'<circle cx="7" cy="8" r="3"/><circle cx="17" cy="7" r="2.2"/><circle cx="15" cy="16.5" r="3.5"/><circle cx="6" cy="17" r="1.6"/>',
  plans:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6"/>'
};
COMPONENTS['tabbar'] = () => `<nav class="tabbar" id="tabbar" aria-label="App">
  ${[['home', 'Home', 'home'], ['trip', 'Trip', 'tabtrip'], ['field', 'Field', 'tabfield'], ['plans', 'Plans', 'myplans'], ['profile', 'Profile', 'account']].map(([id, label, act]) =>
    `<button type="button" class="tab" data-tab="${id}" data-act="${act}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICONS[id]}</svg><span>${label}</span>${id === 'field' ? '<b class="tab-n" id="tabFieldN" hidden></b>' : ''}</button>`).join('')}
</nav>`;

/* Phones: the on-screen keyboard. iOS does not shrink the page for it, so a sheet pinned to the bottom ends up under the keys.
   --kb is the height the keyboard covers and --vvh the height that is left; the sheet sits above the keyboard and the field
   being typed in is scrolled into view. */
(() => {
  const vv = window.visualViewport; if (!vv) return;
  const root = document.documentElement;
  const sync = () => {
    const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
    root.style.setProperty('--kb', kb > 80 ? kb + 'px' : '0px');
    root.style.setProperty('--vvh', vv.height + 'px');
    root.classList.toggle('kb-open', kb > 80);
  };
  vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync); sync();
  document.addEventListener('focusin', e => {
    const f = e.target; if (!f.matches || !f.matches('.sheet input, .sheet textarea')) return;
    setTimeout(() => { sync(); f.scrollIntoView({ block:'center', behavior:'smooth' }); }, 320);
  });
})();
