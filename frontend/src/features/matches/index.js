"use strict";
/* features/matches/index.js — Matches: entry points. */
VIEWS.matches = () => { const ALL = rank(), R = ALL.slice(0, 3), REST = ALL.slice(3);
    const lvlWord = ['off season', 'a good month', 'a best month'];
    return `<section aria-labelledby="h1">
    <header class="head">${backBtn()}<h1 class="display-l" id="h1" tabindex="-1" data-split>Three places that feel like you.</h1>
      <div class="formula" aria-label="How the match is weighed" data-fade><span class="tag">50% feeling</span><span class="tag">25% month</span><span class="tag">25% budget</span></div></header>
    ${pagerNavHTML('mNav', '<span class="pg-hint">Swipe for the next match</span>')}
    <div class="cards">
    ${R.map((r, i) => { const over = r.cost.total > S.budget, diff = Math.abs(S.budget - r.cost.total), br = bestRange(r.d);
      const score = (name, v) => `<div class="score"><span>${name}</span><div class="bar"><i style="width:${v}%"></i></div><span class="tnum">${v}</span></div>`;
      return `<article class="dcard ${i === 0 ? 'first' : ''}" data-pop data-tilt><div class="pic"${r.d.photo ? '' : ' data-liquid'}>${r.d.photo ? destPic(r.d, 760) : scene(r.d.scene)}<span class="badge ${i === 0 ? 'first' : ''}">#${i + 1}${i === 0 ? ' · Best match' : ''}</span></div>
      <div class="dbody"><div class="dhead"><div><h2 class="heading">${r.d.name}</h2><p class="small muted">${r.d.country} · ${r.d.blurb}</p></div><div class="pct"><b>${r.match}%</b><span class="caption muted">match</span></div></div>
      <div class="scores">${score('Feeling', r.feel)}${score('Month', r.month)}${score('Budget', r.budget)}</div>
      <p class="small muted">${MONTH_FULL[S.month]} is ${lvlWord[mlevel(r.month)]} here${br ? ` · best ${br}` : ''}.</p>
      ${crowdHTML(r)}
      <div class="cost-line"><div class="cost-main"><span class="small muted">Est. cost · ${S.nights} nights</span><b class="cost tnum">${money(r.cost.total)}</b></div>
        <p class="status pill ${over ? 'warn' : 'ok'}">${over ? `${money(diff)} over budget` : `${money(diff)} under budget`}</p></div>
      <button class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}" data-act="plan" data-id="${r.d.id}" data-cursor="Plan">Plan this trip</button></div></article>`; }).join('')}
    </div>
    ${REST.length ? morePlacesHTML(REST) : ''}
    </section>`; };
/* every other place, ranked: hidden until "See more places" */
function morePlacesHTML(rest){
  return `<div class="more-places" data-fade>
    <button class="btn btn-secondary more-toggle" data-act="moreplaces" aria-expanded="false" aria-controls="moreList">See ${rest.length} more ${plural(rest.length, 'place', 'places')}</button>
    <div id="moreList" class="more-list" hidden>
      <h2 class="heading">Other places, ranked</h2>
      <ol>${rest.map((r, i) => { const over = r.cost.total > S.budget;
        return `<li class="mrow"><span class="mrank tnum">#${i + 4}</span>
          <div class="mpic">${r.d.photo ? destPic(r.d, 320) : scene(r.d.scene)}</div>
          <div class="minfo"><b class="title">${esc(r.d.name)}</b><span class="small muted">${esc(r.d.country)} · ${esc(r.d.blurb)}</span>
            <span class="mbars"><span>Feeling <b class="tnum">${r.feel}</b></span><span>Month <b class="tnum">${r.month}</b></span><span>Budget <b class="tnum">${r.budget}</b></span></span></div>
          <div class="mcost"><b class="tnum">${money(r.cost.total)}</b><span class="fine ${over ? 'warn' : ''}">${over ? 'Over budget' : 'In budget'}</span></div>
          <div class="mpct"><b class="tnum">${r.match}%</b><span class="caption muted">match</span></div>
          <button class="btn btn-ghost btn-sm" data-act="plan" data-id="${r.d.id}">Plan it</button></li>`; }).join('')}</ol>
    </div></div>`;
}
ACT.moreplaces = el => {
  const list = $('#moreList'), open = list.hidden; list.hidden = !open;
  el.setAttribute('aria-expanded', String(open));
  el.textContent = open ? 'Show fewer places' : `See ${$$('.mrow', list).length} more ${plural($$('.mrow', list).length, 'place', 'places')}`;
  if (open) list.scrollIntoView({ behavior:'smooth', block:'start' });
};
ACT.report = el => openReport(el.dataset.id);
/* phones: one match at a time, swiped (core/pager.js) */
let mIdx = 0;
AFTER.matches = keep => { if (!keep) mIdx = 0; pager($('#stage .cards'), $('#mNav'), { start:mIdx, label:(i, n) => `Match ${i + 1} of ${n}`, onChange:i => { mIdx = i; } }); };
ACT.closesheet = () => closeSheet();
