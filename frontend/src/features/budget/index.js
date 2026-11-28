"use strict";
/* features/budget/index.js — Budget: entry points. */
const PRESETS = [800, 1500, 2500, 3500, 5000];
VIEWS.budget = () => `<section aria-labelledby="h1">
    <header class="head">${backBtn()}<h1 class="display-l" id="h1" tabindex="-1" data-split>Budget and timing.</h1><p class="body-l muted" data-fade>Set what you’d spend and when you can go. Everything is per person, and flights are not included.</p></header>
    <div class="two">
      <div class="controls" data-fade>
        <div class="field">
          <div class="field-top"><label class="label" for="budget">Budget</label><span class="small muted">per person · flights not included</span></div>
          <div class="big-money" id="budgetVal">${money(S.budget)}</div>
          <input type="range" id="budget" min="500" max="5000" step="50" value="${S.budget}" aria-label="Total budget in US dollars">
          <div class="range-scale" aria-hidden="true"><span>$500</span><span>$5,000</span></div>
          <div class="presets" role="radiogroup" aria-label="Quick budgets">
          ${PRESETS.map(v => `<label class="opt chip"><input type="radio" name="preset" value="${v}"><span class="face">${money(v)}</span></label>`).join('')}
          </div>
        </div>
        <div class="field"><div class="field-top"><p class="label" id="styleLbl">Travel style</p><span class="small muted" id="valStyle"></span></div>
          <div class="styles" role="radiogroup" aria-labelledby="styleLbl">
          ${STYLE.map(s => `<label class="opt style"><input type="radio" name="style" value="${s.id}" ${S.style === s.id ? 'checked' : ''}><span class="face"><span class="nm">${s.name}</span><span class="ds">${s.desc}</span><span class="pd" id="sc-${s.id}"></span></span></label>`).join('')}
          </div></div>
        <div class="field"><div class="field-top"><p class="label" id="monthLbl">Month you leave</p><span class="small muted" id="valMonth"></span></div>
          <div class="months" role="radiogroup" aria-labelledby="monthLbl">
          ${MONTHS.map((m, i) => `<label class="opt chip" data-cursor=""><input type="radio" name="month" value="${i}" ${S.month === i ? 'checked' : ''} aria-label="${MONTH_FULL[i]}"><span class="face">${MONTH_FULL[i]}</span></label>`).join('')}
          </div></div>
        <div class="field"><div class="field-top"><p class="label" id="lenLbl">Trip length</p><span class="small muted" id="valLen"></span></div>
          <div class="nights" role="radiogroup" aria-labelledby="lenLbl">
          ${[3, 4, 5, 6, 7, 8].map(n => `<label class="opt chip"><input type="radio" name="nights" value="${n}" ${S.nights === n ? 'checked' : ''}><span class="face">${n} nights</span></label>`).join('')}
          </div></div>
      </div>
      <aside class="summary" aria-label="Your trip so far" data-pop>
        <p class="label muted">Your trip so far</p>
        <dl class="sum-rows">
          <div><dt>Feeling</dt><dd>${archetype().name}</dd></div>
          <div><dt>Energy</dt><dd>${S.energy}% · ${energyLevel().per} stops a day</dd></div>
          <div><dt>Budget</dt><dd id="sumBudget"></dd></div>
          <div><dt>Style</dt><dd id="sumStyle"></dd></div>
          <div><dt>When</dt><dd id="sumWhen"></dd></div>
        </dl>
        <div class="perday"><span class="small muted">About</span><b><span id="perDay"></span> a day</b><span class="small muted">before flights</span></div>
        <div class="fitbar" id="fitBar" aria-hidden="true"><i id="fitFill"></i></div>
        <p class="status small" id="fit"></p>
        <button class="btn btn-primary" data-act="next">See my matches</button>
      </aside>
    </div></section>`;
AFTER.budget = paintBudget;
