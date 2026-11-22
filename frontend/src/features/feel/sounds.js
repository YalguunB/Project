"use strict";
/* features/feel/sounds.js — Plays the game's sounds (visuals/sfx.js) as answers change. Loaded after core/events.js, so the
   answer is already saved (and a fourth bag item already refused) when these run. */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'window') SFX.window(t.value);
  else if (t.name === 'sound') SFX.soundtrack(t.value);
  else if (t.name === 'feel') SFX.feel(t.value);
  else if (t.name === 'now') SFX.nowFeel(t.value);
  else if (t.name === 'bag'){ if (t.checked) SFX.pack(); else if ($$('input[name="bag"]:checked').length >= 3) SFX.full(); else SFX.unpack(); }
});
ACT.sound = el => {
  const on = SFX.toggle();
  $$('[data-act="sound"]').forEach(b => { b.setAttribute('aria-pressed', String(on)); b.innerHTML = soundBtnInner(); });
  toast(on ? 'Sound on.' : 'Sound off.');
};
const soundBtnInner = () => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/>${SFX.on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="m16 9 6 6M22 9l-6 6"/>'}</svg><span class="sr-only-t">Sound</span>`;
const soundBtn = () => `<button class="btn btn-ghost btn-sm snd-btn" type="button" data-act="sound" aria-pressed="${SFX.on}" aria-label="Game sounds" title="Game sounds">${soundBtnInner()}</button>`;
