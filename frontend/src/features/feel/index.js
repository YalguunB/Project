"use strict";
/* features/feel/index.js — Feel: entry points (screens, actions, after-render hooks). */
VIEWS.intro = () => `
  <section class="intro" aria-labelledby="h1">
    <div class="hero">
      <h1 class="display-xxl" id="h1" tabindex="-1" data-split>Follow your feeling, <em>plan your trip.</em></h1>
      <p class="body-l muted lead" data-fade>Every trip starts with a feeling. Play the game to find yours, and we will suggest places that fit.</p>
      <div class="row" data-fade>
        <button class="btn btn-primary" data-act="start" data-cursor="Play">Start the feeling game</button>
        <button class="btn btn-ghost" data-act="skip">Skip the game</button>
        <span id="resumeSlot">${resumeBtn()}</span>
      </div>
      <div id="engageSlot" class="engage-slot" aria-live="polite"></div>
    </div>
    <div>
      <div class="sec-head" data-rise><p class="label accent">What makes it different</p><h2 class="display-m">Feelings first. Honest numbers after.</h2></div>
      <div class="pillars">
        <article class="pillar" data-tilt data-rise><span class="n">01</span><h3>Feeling game</h3><p class="small muted">Five quick rounds read your mood and energy. The page and the little 3D traveler respond to every answer.</p></article>
        <article class="pillar" data-tilt data-rise><span class="n">02</span><h3>Budget &amp; timing</h3><p class="small muted">What you’d spend and the best month to go, side by side, so you see the trade-offs early.</p></article>
        <article class="pillar" data-tilt data-rise><span class="n">03</span><h3>Matches</h3><p class="small muted">Your top three places, scored, with anonymous notes from travelers on how each place felt.</p></article>
        <article class="pillar" data-tilt data-rise><span class="n">04</span><h3>Planner</h3><p class="small muted">Day by day and fully editable. Float your own card in the shared field when you are done.</p></article>
      </div>
    </div>
  </section>`;
VIEWS.game = () => `<section class="game" aria-labelledby="h1">
    <header class="game-head">
      <h1 id="h1" tabindex="-1">The feeling game: tell us how you want to feel.</h1>
    </header>
    <nav class="gp" id="gp" aria-label="Game progress"><div class="gp-in">
      <p class="gp-title label accent">The feeling game</p>
      <ol class="gp-steps">${ROUNDS.map(r => `<li><button class="gp-step" type="button" data-act="goround" data-n="${r.n}"><span class="gp-n" aria-hidden="true"><b class="no">${r.n}</b>${CHECK}</span><span class="gp-l">${r.key}</span></button></li>`).join('')}</ol>
      <div class="gp-acts">${soundBtn()}<button class="btn btn-ghost btn-sm" type="button" id="gStartOver" data-act="restart" ${touched.size ? '' : 'hidden'}>Start over</button><button class="btn btn-ghost btn-sm" type="button" data-act="skip">Skip the game</button></div>
      <div class="gp-bar" id="gpBar" role="progressbar" aria-label="Rounds answered" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${touched.size}"><i></i></div>
    </div></nav>
    <nav class="gp-side" aria-label="Round"><ol>${ROUNDS.map(r => `<li><button class="gp-dot" type="button" data-act="goround" data-n="${r.n}" aria-label="Round ${r.n}"><span class="gp-n">${r.n}</span></button></li>`).join('')}</ol></nav>
    ${ROUNDS.map(r => roundSection(r)).join('')}
    <footer class="gfoot">
      <p class="gnote" id="gSum" role="status"></p>
      <button class="btn btn-primary" id="gCta" type="button" data-act="next" data-cursor="Go">See my feeling card</button>
    </footer>
  </section>`;
VIEWS.card = () => { const A = archetype(), snd = SOUND.find(s => s.id === S.sound);
    const row = (ic, key, val, body) => `<li class="pc-item"><span class="pc-ic">${icon(ic)}</span><div class="pc-main"><div class="pc-top"><span class="pc-k">${key}</span><span class="pc-v">${val}</span></div>${body}</div></li>`;
    return `<section class="reveal" aria-labelledby="h1">
    <article class="postcard" data-pop>
      <div class="pic">${winPic(A.w, 900)}<span class="stamp">MoodTrip</span><span class="pc-win">${A.w.name}${dflt(1)}</span></div>
      <div class="pc-body">
        <p class="label muted">I want to come home feeling</p>
        <h1 class="display-l" id="h1" tabindex="-1">${A.f.label}${dflt(5)}</h1>
        <ul class="pc-list">
          ${row('bolt', 'Energy', `${S.energy}% · ${energyWord(S.energy)}${dflt(2)}`, `<div class="pc-meter"><div class="bar"><i style="width:${S.energy}%"></i></div></div>`)}
          ${row('bag', 'Bag', dflt(3), S.bag.length ? `<div class="row">${S.bag.map(id => `<span class="tag">${BAG.find(b => b.id === id).name}</span>`).join('')}</div>` : '<p class="small muted">Nothing, very light</p>')}
          ${row('note', 'Sound', `${snd.name}${dflt(4)}`, '')}
        </ul>
      </div>
    </article>
    <div class="row reveal-acts" data-fade>
      <button class="btn btn-primary" data-act="next">Set budget &amp; timing ${icon('arrow')}</button>
      <button class="btn btn-secondary btn-icon" data-act="share" title="Share card" aria-label="Share card">${icon('share')}</button>
      <button class="btn btn-secondary btn-icon" data-act="change" title="Change my answers" aria-label="Change my answers">${icon('redo')}</button>
    </div>
    <textarea class="copybox" id="copybox" readonly hidden aria-label="Feeling card text, ready to copy"></textarea>
  </section>`; };
AFTER.game = () => { bindBattery(); paintEnergy(); paintGame(); watchGame(); };
ACT.goround = el => scrollToRound(+el.dataset.n);
ACT.gnext = el => { const n = +el.dataset.n; if (PREFILLED.has(n)){ touch(n); if (n === 2) paintEnergy(); } scrollToRound(n + 1); };
ACT.share = async () => {
    const A = archetype(), snd = SOUND.find(s => s.id === S.sound);
    const text = `My MoodTrip feeling card\nWindow: ${A.w.name} · Energy: ${S.energy}% (${energyWord(S.energy).toLowerCase()})\nBag: ${bagNames().join(', ') || 'nothing'} · Sound: ${snd.name}\nI want to come home feeling ${A.f.label.toLowerCase()}.`;
    try { await navigator.clipboard.writeText(text); toast('Copied your feeling card as text.'); }
    catch (e) { const box = $('#copybox'); box.value = text; box.hidden = false; box.focus(); box.select(); toast('Copy blocked here. The text is selected, so you can copy it yourself.'); }
  };

