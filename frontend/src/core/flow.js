"use strict";
/* core/flow.js — Navigation actions: moving between screens. */
ACT.start = () => go('game');
ACT.skip = () => { if (!S.bag.length) S.bag = SKIP_BAG.slice(); go('budget'); };
/* the feeling card is created at the very end of the game: a traveler who is not signed in is asked to sign in right then */
ACT.next = () => {
  if (S.stage === 'game' && BE.canAccount && !BE.account){ openAuth('login', () => go('card'), 'card'); return; }
  go(ORDER[ORDER.indexOf(S.stage) + 1]);
};
ACT.back = () => go(ORDER[ORDER.indexOf(S.stage) - 1]);
ACT.restart = () => go('game', { force:true, before:resetAnswers });
ACT.change = () => go('game');
/* language switch: the current screen is rebuilt in the new language, already in place (no entrance animation) */
ACT.lang = () => I18N.set(I18N.lang === 'en' ? 'mn' : 'en', () => { const tl = render(S.stage, { focus:false }); if (tl) tl.progress(1); });
