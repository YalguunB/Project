"use strict";
/* main.js — The one app script index.html loads. It loads every other file, one after another, in this order.
   The order is the dependency order: all files share one scope, so a file may only use what the files above it define.
   A new file needs its line here. */
(() => {
  const FILES = [
  'src/core/api-client.js',
  'src/components/registry.js',
  'src/components/gl-canvas.js',
  'src/components/backdrop.js',
  'src/components/brand.js',
  'src/components/top-right.js',
  'src/components/tabbar.js',
  'src/components/tooltip.js',
  'src/components/sheet.js',
  'src/components/place-panel.js',
  'src/components/curtain.js',
  'src/components/loader.js',
  'src/components/toast.js',
  'src/components/live-region.js',
  'src/components/overlays.js',
  'src/components/mount.js',
  'src/core/model.js',
  'src/core/feeling-colors.js',
  'src/core/catalog.js',
  'src/visuals/scenes.js',
  'src/core/backend.js',
  'src/visuals/traveler.js',
  'src/visuals/explorer.js',
  'src/visuals/gl.js',
  'src/visuals/fx.js',
  'src/visuals/sfx.js',
  'src/core/constants.js',
  'src/core/registry.js',
  'src/i18n/mn.js',
  'src/core/i18n.js',
  'src/features/feel/state.js',
  'src/core/utils.js',
  'src/core/pager.js',
  'src/core/saved-trip.js',
  'src/core/profile.js',
  'src/core/avatar.js',
  'src/core/chrome.js',
  'src/core/view-parts.js',
  'src/features/matches/crowd.js',
  'src/features/feel/rounds.js',
  'src/features/field/field.js',
  'src/features/matches/report.js',
  'src/features/reviews/list.js',
  'src/features/reviews/photo-form.js',
  'src/features/place/maps-google.js',
  'src/features/place/panel.js',
  'src/features/place/photos.js',
  'src/features/reviews/actions.js',
  'src/features/engage/nudge.js',
  'src/features/account/account.js',
  'src/features/plans/plans.js',
  'src/features/planner/views.js',
  'src/features/planner/route-map.js',
  'src/features/planner/stops.js',
  'src/features/planner/extra.js',
  'src/features/budget/budget.js',
  'src/features/feel/game.js',
  'src/features/feel/battery.js',
  'src/core/flow.js',
  'src/features/feel/index.js',
  'src/features/budget/index.js',
  'src/features/matches/index.js',
  'src/features/planner/index.js',
  'src/features/planner/celebrate.js',
  'src/features/field/index.js',
  'src/features/place/index.js',
  'src/features/reviews/index.js',
  'src/features/engage/index.js',
  'src/features/account/index.js',
  'src/features/account/creator.js',
  'src/features/plans/index.js',
  'src/core/events.js',
  'src/features/feel/sounds.js',
  'src/features/planner/drag.js',
  'src/core/backend-sync.js',
  'src/core/boot.js'
  ];
  const load = () => {
    for (const src of FILES){
      const s = document.createElement('script');
      s.src = src;
      s.async = false;                                // run in this order, not in the order they finish downloading
      s.onerror = () => console.error('MoodTrip: could not load ' + src);
      document.body.appendChild(s);
    }
  };
  /* the trip catalog (destinations, day plans, place notes, venues, map positions) comes from the database first:
     every other file may use it. Three tries, then a message with a button to try again. */
  async function getCatalog(){
    for (let i = 0; i < 3; i++){
      try {
        const res = await fetch('/api/catalog', { headers:{ accept:'application/json' } });
        if (res.ok){ const c = await res.json(); if (c && Array.isArray(c.destinations) && c.destinations.length) return c; }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 600 * (i + 1)));
    }
    return null;
  }
  function offline(){
    const l = document.getElementById('loader'); if (l) l.hidden = true;
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#F4F4F2;color:#1C1C1B;font:500 17px/1.5 system-ui,sans-serif;text-align:center;padding:24px;z-index:999';
    box.innerHTML = '<div><p style="font-size:22px;font-weight:700;margin:0 0 8px">MoodTrip cannot reach its database</p>'
      + '<p style="margin:0 0 20px;color:#5A5A57">The trips are kept on the server. Check that it is running (<code>npm start</code>), then try again.</p>'
      + '<button type="button" style="font:inherit;font-weight:600;padding:12px 24px;border-radius:999px;border:0;background:#2E2E2C;color:#fff;cursor:pointer">Try again</button></div>';
    box.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(box);
  }
  getCatalog().then(c => { if (!c) return offline(); window.MT_CATALOG = c; load(); });
})();
