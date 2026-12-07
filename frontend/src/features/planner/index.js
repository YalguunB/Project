"use strict";
/* features/planner/index.js — Planner: entry points. */
VIEWS.planner = () => `<section aria-labelledby="h1"><div id="plan">${plannerHTML()}</div></section>`;
ACT.plan = el => { S.dest = destById(el.dataset.id); S.plan = genPlan(S.dest, S.nights, energyLevel().per); S.adder = null; S.planId = null; go('planner'); };
ACT.reset = () => { S.plan = genPlan(S.dest, S.nights, energyLevel().per); S.adder = null; refreshPlan(); toast('Plan reset to the suggested itinerary.'); };
ACT.addday = () => addDay();
/* a day's name is edited in place: Enter or leaving the field saves it */
document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('day-title')) e.target.dataset.before = e.target.textContent; });
document.addEventListener('focusout', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('day-title') || !S.plan) return;
  const k = +t.dataset.day, day = S.plan.days[k], name = t.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!day || t.textContent === t.dataset.before) return;
  if (name) day.title = name;
  t.textContent = day.title;
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('day-title')){ e.preventDefault(); e.target.blur(); } });
ACT.rmday = el => { const k = +el.dataset.day; if (S.plan.days.length < 2) return; S.plan.days.splice(k, 1); S.adder = null; refreshPlan(); say(`Removed day ${k + 1}.`); };
ACT.month = el => { S.month = +el.dataset.m; refreshPlan(`.mcell[data-m="${S.month}"]`); };
ACT.adder = el => { const k = +el.dataset.day; S.adder = S.adder === k ? null : k; refreshPlan(`[data-act="adder"][data-day="${k}"]`); };
ACT.addstop = el => {
    const k = +el.dataset.day, c = catalog(S.dest).find(x => x.id === el.dataset.sid); if (!c) return;
    const at = insertByPart(S.plan.days[k], { id:c.id, part:c.part, title:c.title, cost:c.cost });
    S.adder = null; refreshPlan(`.grip[data-id="${c.id}"]`); say(`Added ${c.title} to day ${k + 1}, position ${at + 1}.`);
  };
ACT.rmstop = el => {
    const loc = locate(el.dataset.id); if (!loc) return; const [k, i] = loc;
    const [s] = S.plan.days[k].stops.splice(i, 1);
    const next = S.plan.days[k].stops[Math.min(i, S.plan.days[k].stops.length - 1)];
    refreshPlan(next ? `.grip[data-id="${next.id}"]` : `[data-act="adder"][data-day="${k}"]`); say(`Removed ${s.title}.`);
  };
let planGateSkipped = false;           // chose "this browser only" once: do not ask again until they reload
/* the second place that asks to sign in (the first is the feeling card): saving the finished plan, unless they skipped the game's account step already */
ACT.save = () => {
  if (BE.canAccount && !BE.account && !planGateSkipped){ openAuth('login', savePlan, 'plan'); return; }
  savePlan();
};
ACT.savelocal = () => { planGateSkipped = true; closeSheet(); savePlan(); };
async function savePlan(){
    const trip = { v:1, window:S.window, energy:S.energy, bag:S.bag, sound:S.sound, feel:S.feel, budget:S.budget, style:S.style, month:S.month, nights:S.nights, destId:S.dest.id, plan:S.plan };
    const where = []; let dbErr = null;
    if (BE.account){                                        // signed in: one of the account's plans (the same one again on the next save)
      try { S.planId = await BE.savePlan({ id:S.planId, name:S.planId ? '' : `${S.dest.name} · ${MONTH_FULL[S.month]}`, trip }); where.push('your account'); } catch (e) { dbErr = e; }
      if (BE.ready && BE.uid) BE.saveTrip(trip).catch(() => {});
    }
    else if (BE.ready && BE.uid){ try { await BE.saveTrip(trip); } catch (e) { dbErr = e; } }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(trip)); where.push('this browser'); } catch (e) {}
    const c = cleanTrip(trip); if (c && where.length){ saved = c; recordTrip(trip); }
    if (dbErr && dbErr.code === 'plans_full'){ toast(BE.explain(dbErr)); return; }
    if (where.length){ celebrate(where.includes('your account') ? 'in your account' : 'in this browser'); if (dbErr) toast('The shared database could not be reached.'); return; }
    toast(where.length ? `Plan saved to ${where.join(' and ')}.${dbErr ? ' The shared database could not be reached.' : BE.account ? ' Find it in My plans.' : ''}` : dbErr ? BE.explain(dbErr) : 'This browser blocks saving here. Your plan is still on screen.');
  }
ACT.resume = () => { if (!saved) return; restoreTrip(saved); go('planner'); };
AFTER.planner = () => { planDay = 0; mountRouteMap(); initDayPager(); };
ACT.mapday = el => {
  mapDay = +el.dataset.day;
  $$('.rday').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.day === mapDay)));
  paintRoute(true);
};
