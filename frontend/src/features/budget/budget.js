"use strict";
/* features/budget/budget.js — Budget: slider, styles, nights. */
/* ---------- budget paint ---------- */
function paintBudget(){
  if (!$('#budgetVal')) return;
  const r = $('#budget'), st = STYLE[styleIdx()], perDay = S.budget / S.nights, avg = avgDaily(S.style);
  $('#budgetVal').textContent = money(S.budget);
  r.style.setProperty('--fill', ((S.budget - 500) / 4500 * 100) + '%');
  STYLE.forEach(s => { $('#sc-' + s.id).textContent = `≈ ${money(avgDaily(s.id))} a day`; });
  $$('input[name="preset"]').forEach(i => { i.checked = +i.value === S.budget; });
  $('#valStyle').textContent = st.name; $('#valMonth').textContent = MONTH_FULL[S.month]; $('#valLen').textContent = `${S.nights} nights`;
  $('#sumBudget').textContent = money(S.budget);
  $('#sumStyle').textContent = st.name;
  $('#sumWhen').textContent = `${MONTH_FULL[S.month]} · ${S.nights} nights`;
  $('#perDay').textContent = money(perDay);
  const fit = $('#fit'), ok = perDay >= avg, some = perDay >= avg * .75;
  fit.className = 'status small ' + (ok ? 'ok' : some ? '' : 'warn');
  $('#fitBar').className = 'fitbar ' + (ok ? 'ok' : some ? '' : 'warn');
  $('#fitFill').style.width = Math.min(100, perDay / avg * 100) + '%';
  fit.textContent = ok ? `${st.name} averages ${money(avg)} a day across our five places, so you have room to spare.`
    : some ? `${st.name} averages ${money(avg)} a day here. That covers some of our five places, not all.`
    : `${st.name} averages ${money(avg)} a day here. Try a lighter style, fewer nights or a bigger budget.`;
}
