"use strict";
/* features/account/creator.js — The character creator, like the start of a game: the 3D explorer stands big on the left
   (drag it, or use the arrows, to turn it) and the panel on the right changes the look, one tab at a time.
   It opens by itself the first time an account signs in, and from the account menu any time after. */
const CR_TABS = [
  { id:'face',   label:'Face',   slots:['skin', 'eyes'] },
  { id:'hair',   label:'Hair',   slots:['hair', 'hairStyle'] },
  { id:'hat',    label:'Hat',    slots:['headwear', 'hatColor'] },
  { id:'outfit', label:'Outfit', slots:['jacket', 'shirt', 'shorts'] },
  { id:'gear',   label:'Gear',   slots:['boots', 'pack', 'packColor'] }
];
let crDraft = null, crTab = 'face', crSpin = 0, crOpener = null, crFirst = false;

const swatchName = (slot, hex) => `${AVATAR_OPTIONS[slot].label} ${AVATAR_OPTIONS[slot].colors.indexOf(hex) + 1}`;
function crSlotHTML(slot){
  if (AVATAR_OPTIONS[slot]){
    const o = AVATAR_OPTIONS[slot];
    return `<fieldset class="cr-slot"><legend>${o.label}</legend><div class="cr-swatches">${o.colors.map(c =>
      `<label class="cr-sw" title="${swatchName(slot, c)}"><input type="radio" name="cr-${slot}" value="${c}" ${crDraft[slot] === c ? 'checked' : ''} aria-label="${swatchName(slot, c)}"><span style="--c:${c}"></span></label>`).join('')}</div></fieldset>`;
  }
  const c = AVATAR_CHOICES[slot];
  return `<fieldset class="cr-slot"><legend>${c.label}</legend><div class="cr-choices">${c.options.map(([v, l]) =>
    `<label class="cr-ch"><input type="radio" name="cr-${slot}" value="${String(v)}" ${crDraft[slot] === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>`;
}
function crPanelHTML(){
  const tab = CR_TABS.find(t => t.id === crTab);
  return `<div class="cr-tabs" role="tablist" aria-label="Parts">${CR_TABS.map(t =>
      `<button type="button" role="tab" class="cr-tab" data-act="crtab" data-t="${t.id}" aria-selected="${t.id === crTab}">${t.label}</button>`).join('')}</div>
    <div class="cr-body" role="tabpanel">${tab.slots.map(crSlotHTML).join('')}</div>`;
}
function crHTML(){
  return `<div class="cr-stage" id="crStage" aria-hidden="true">
      <div class="cr-turn"><button type="button" class="cr-arrow" data-act="crturn" data-d="-1" aria-label="Turn left" tabindex="-1">‹</button>
      <span>Drag to turn</span><button type="button" class="cr-arrow" data-act="crturn" data-d="1" aria-label="Turn right" tabindex="-1">›</button></div>
    </div>
    <section class="cr-panel" role="dialog" aria-modal="true" aria-labelledby="crTitle">
      <p class="label accent">${crFirst ? 'New account · level 1' : 'Your explorer'}</p>
      <h2 class="heading" id="crTitle" tabindex="-1">Create your explorer</h2>
      <p class="small muted">${crFirst ? 'Before the first trip: make the traveler yours. You can change it any time from your account.' : 'Change the look. It is saved to your account.'}</p>
      <label class="cr-name"><span>Explorer name</span><input id="crName" maxlength="20" autocomplete="off" placeholder="${esc(BE.account ? BE.account.name : 'Explorer')}" value="${esc(crDraft.name || '')}"></label>
      <div id="crPanel">${crPanelHTML()}</div>
      <div class="cr-foot">
        <button type="button" class="btn btn-ghost btn-sm" data-act="crrandom">🎲 Randomize</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="crreset">Reset</button>
        <span class="cr-gap"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="crclose">${crFirst ? 'Skip for now' : 'Cancel'}</button>
        <button type="button" class="btn btn-primary" data-act="crsave">${crFirst ? "Let's go!" : 'Save look'}</button>
      </div>
    </section>`;
}
const crAnchor = () => innerWidth <= 860 ? { x:.5, y:.2, s:.95, pin:true } : { x:.32, y:.47, s:.88, pin:true };
function openCreator(first = false){
  if (!BE.account || $('#creator')) return;
  if (typeof closeSheet === 'function' && !$('#sheet').hidden) closeSheet(true);
  crFirst = first; crDraft = { ...(myAvatar() || DEFAULT_AVATAR) }; crTab = 'face'; crSpin = 0; crOpener = document.activeElement;
  const el = document.createElement('div'); el.id = 'creator'; el.className = 'creator'; el.innerHTML = crHTML();
  document.body.appendChild(el); document.documentElement.classList.add('creating');
  applyAvatar(crDraft);
  /* the creator is about the traveler alone: show it even on pages that hide it (Field, the game, the card), and hide the field's bubbles */
  if (GL.ok){ GL.setFieldMode(false); GL.setOrbVisible(true); GL.setBag([]); GL.setAnchor(crAnchor()); if (GL.setSpin) GL.setSpin(0); GL.kick(1.2); }
  if (FX.on && !FX.reduced) gsap.fromTo('.cr-panel', { x:60, opacity:0 }, { x:0, opacity:1, duration:.6, ease:'power4.out' });
  bindCreatorDrag(); $('#crTitle').focus();
  if (first) SFX.allDone();
}
function closeCreator(){
  const el = $('#creator'); if (!el) return;
  el.remove(); document.documentElement.classList.remove('creating');
  applyAvatar(); if (GL.ok){ if (GL.setSpin) GL.setSpin(0); syncGL(S.stage); }
  if (crOpener && crOpener.focus) crOpener.focus();
}
function crChanged(kick = .6){ applyAvatar(crDraft); if (GL.ok) GL.kick(kick); }
function crPaint(){ $('#crPanel').innerHTML = crPanelHTML(); }

/* turning: drag sideways on the character, or the arrows */
function bindCreatorDrag(){
  const st = $('#crStage'); let x0 = null, s0 = 0;
  st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; s0 = crSpin; st.setPointerCapture(e.pointerId); st.classList.add('drag'); });
  st.addEventListener('pointermove', e => { if (x0 === null) return; crSpin = s0 + (e.clientX - x0) / 120; if (GL.ok && GL.setSpin) GL.setSpin(crSpin); });
  const end = () => { x0 = null; st.classList.remove('drag'); };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
}
ACT.crturn = el => { crSpin += +el.dataset.d * Math.PI / 2; if (GL.ok && GL.setSpin) GL.setSpin(crSpin); };
ACT.crtab = el => { crTab = el.dataset.t; crPaint(); const b = $(`.cr-tab[data-t="${crTab}"]`); if (b) b.focus(); if (crTab === 'gear' && GL.setSpin){ crSpin = Math.PI * .8; GL.setSpin(crSpin); } else if (GL.setSpin && Math.abs(crSpin) > 1){ crSpin = 0; GL.setSpin(0); } };
ACT.crrandom = () => { crDraft = { ...randomAvatar(), name:crDraft.name }; crPaint(); crChanged(1.4); SFX.feel('alive'); };
ACT.crreset = () => { crDraft = { ...DEFAULT_AVATAR, name:crDraft.name }; crPaint(); crChanged(1); };
ACT.crclose = async () => { if (crFirst && !myAvatar()) await saveAvatar(DEFAULT_AVATAR); closeCreator(); };
ACT.crsave = async () => {
  crDraft.name = ($('#crName') || {}).value || '';
  await saveAvatar(crDraft); closeCreator();
  SFX.fanfare(); if (GL.ok){ GL.setCheer(true); [0, 380].forEach(ms => setTimeout(() => GL.kick(1.4), ms)); setTimeout(() => GL.setCheer(isLifting()), 2400); }
  const n = cleanAvatar(crDraft).name; toast(n ? `${n} is ready for the first trip.` : 'Your explorer is ready.');
};
ACT.creator = () => openCreator(false);
document.addEventListener('change', e => {
  const t = e.target; if (!crDraft || !t.name || !t.name.startsWith('cr-')) return;
  const slot = t.name.slice(3);
  crDraft[slot] = slot === 'pack' ? t.value === 'true' : t.value;
  crChanged(); if (slot === 'pack') crDraft.pack ? SFX.pack() : SFX.unpack(); else SFX.nowFeel('good');
  if (slot === 'pack' && GL.setSpin){ crSpin = Math.PI * .8; GL.setSpin(crSpin); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#creator')){ e.preventDefault(); ACT.crclose(); } });
addEventListener('resize', () => { if ($('#creator') && GL.ok) GL.setAnchor(crAnchor()); });

/* signed in or out: show their look (or the default), and open the creator the first time an account has none */
let crAsked = new Set();
async function avatarOnIdentity(){
  applyAvatar();
  if (!BE.account || myAvatar() || crAsked.has(BE.account.name)) return;
  crAsked.add(BE.account.name);
  setTimeout(() => { if (BE.account && !myAvatar()) openCreator(true); }, 600);
}
