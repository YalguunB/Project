"use strict";
/* core/pager.js — One item at a time, swiped left or right (phones). The track is a horizontal scroll-snap row (CSS does that
   under 760px wide); this keeps a nav in step with it: "‹  2 of 7  ›" plus dots. On wider screens the track is a normal
   column and the nav is hidden, so nothing here changes the layout there. */
function pager(track, nav, { label = (i, n) => `${i + 1} of ${n}`, start = 0, onChange } = {}){
  if (!track || !nav) return null;
  const slides = () => [...track.children].filter(el => !el.hidden && el.offsetParent !== null);
  let cur = -1;
  const paint = i => {
    const n = slides().length; if (!n) return;
    i = Math.max(0, Math.min(n - 1, i));
    const lbl = nav.querySelector('.pg-lbl'); if (lbl) lbl.textContent = label(i, n);
    const dots = nav.querySelector('.pg-dots');
    if (dots){
      if (dots.children.length !== n) dots.innerHTML = Array.from({ length:n }, (_, k) => `<button type="button" class="pg-dot" data-pg="${k}" aria-label="${label(k, n)}"></button>`).join('');
      [...dots.children].forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    }
    const p = nav.querySelector('.pg-prev'), x = nav.querySelector('.pg-next');
    if (p) p.disabled = i === 0; if (x) x.disabled = i === n - 1;
    if (i !== cur){ cur = i; if (onChange) onChange(i); }
  };
  const go = (i, smooth = true) => {
    const s = slides(); if (!s.length) return;
    i = Math.max(0, Math.min(s.length - 1, i));
    track.scrollTo({ left:s[i].offsetLeft - track.offsetLeft - (parseFloat(getComputedStyle(track).paddingLeft) || 0), behavior:smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    paint(i);
  };
  const fromScroll = () => { const s = slides(); if (!s.length || !track.clientWidth) return; paint(Math.round(track.scrollLeft / (s[0].offsetWidth + (parseFloat(getComputedStyle(track).columnGap) || 0)))); };
  let t = 0;
  track.addEventListener('scroll', () => { cancelAnimationFrame(t); t = requestAnimationFrame(fromScroll); }, { passive:true });
  nav.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('pg-prev')) go(cur - 1);
    else if (b.classList.contains('pg-next')) go(cur + 1);
    else if (b.dataset.pg) go(+b.dataset.pg);
  });
  track.addEventListener('keydown', e => {                       // arrow keys when a slide has focus
    if (e.target.closest('input,textarea,[contenteditable]')) return;
    if (e.key === 'ArrowRight'){ go(cur + 1); } else if (e.key === 'ArrowLeft'){ go(cur - 1); }
  });
  requestAnimationFrame(() => go(start, false));
  return { go, get index(){ return cur; }, refresh:() => paint(cur < 0 ? 0 : cur) };
}
const pagerNavHTML = (id, extra = '') => `<div class="pg-nav" id="${id}">
  <button type="button" class="pg-arrow pg-prev" aria-label="Previous">‹</button>
  <div class="pg-mid"><span class="pg-lbl" aria-live="polite"></span><span class="pg-dots"></span>${extra}</div>
  <button type="button" class="pg-arrow pg-next" aria-label="Next">›</button>
</div>`;
