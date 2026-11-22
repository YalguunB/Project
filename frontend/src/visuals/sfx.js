"use strict";
/* visuals/sfx.js — Sounds for the feeling game, made live with the Web Audio API (no sound files to download).

   Every answer has a short sound that matches it: waves for the sea, wind on the mountain, birds at the forest edge, a hum for
   the city at night; a tick that climbs with the battery; a zip when you pack; a few seconds of each soundtrack in round 4;
   a chime for each feeling; and a little fanfare when a plan is saved.
   Sounds start only after a click or a key (browsers require it), stay quiet, and can be switched off with the speaker
   button in the game bar; the choice is remembered. */
const SFX = (() => {
  const KEY = 'moodtrip:sound';
  let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  let ctx = null, master = null, noiseBuf = null, scene = null;   // scene: the ambience or soundtrack playing now (one at a time)

  function audio(){
    if (!on) return null;
    if (!ctx){
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = .5;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const now = () => ctx.currentTime;
  /* a bus with its own volume, so a whole scene can fade out at once */
  function bus(vol = 1){ const g = ctx.createGain(); g.gain.value = vol; g.connect(master); return g; }
  function env(g, t, a, peak, hold, rel){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t + a + hold + rel); }
  function tone(out, { f = 440, type = 'sine', t = now(), a = .01, peak = .2, hold = .05, rel = .4, to = null, detune = 0 }){
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + hold + rel * .6);
    env(g, t, a, peak, hold, rel); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + hold + rel + .05); return o;
  }
  function noise(out, { t = now(), dur = 1, type = 'lowpass', f = 800, q = .7, peak = .2, a = .3, rel = .6, sweep = null }){
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweep) sweep(fl.frequency, t);
    env(g, t, a, peak, Math.max(0, dur - a - rel), rel); s.connect(fl); fl.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + dur + .05); return s;
  }
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function stopScene(fade = .35){
    if (!scene || !ctx) return; const s = scene; scene = null;
    s.g.gain.cancelScheduledValues(now()); s.g.gain.setValueAtTime(s.g.gain.value, now()); s.g.gain.linearRampToValueAtTime(0, now() + fade);
    setTimeout(() => s.g.disconnect(), fade * 1000 + 100);
  }
  function newScene(vol){ stopScene(.25); const g = bus(vol); scene = { g }; return g; }

  /* ---------- round 1: the view from the window (about 3 seconds each) ---------- */
  const bird = (out, t, base = 2800) => { for (let i = 0; i < 3; i++) tone(out, { f:base * (1 + Math.random() * .3), to:base * 1.6, t:t + i * .11, a:.005, hold:.02, rel:.07, peak:.05 }); };
  const WINDOW = {
    sea(g, t){ [0, 1.3].forEach(d => noise(g, { t:t + d, dur:1.8, f:400, peak:.35, a:.8, rel:.9, sweep:(p, s) => { p.linearRampToValueAtTime(1400, s + .8); p.linearRampToValueAtTime(300, s + 1.8); } })); tone(g, { f:1900, to:1500, t:t + .5, a:.02, hold:.1, rel:.25, peak:.02 }); },
    mountain(g, t){ noise(g, { t, dur:3, type:'bandpass', f:500, q:6, peak:.5, a:1, rel:1.2, sweep:(p, s) => { p.linearRampToValueAtTime(900, s + 1.4); p.linearRampToValueAtTime(420, s + 3); } }); tone(g, { f:1320, to:1180, t:t + 1, a:.05, hold:.3, rel:.6, peak:.025 }); },
    city(g, t){ tone(g, { f:55, type:'sawtooth', t, a:.4, hold:2, rel:.6, peak:.04 }); noise(g, { t, dur:3, f:300, peak:.12, a:.5, rel:.8 }); tone(g, { f:392, type:'square', t:t + 1.1, a:.01, hold:.12, rel:.1, peak:.03 }); tone(g, { f:494, type:'square', t:t + 1.3, a:.01, hold:.18, rel:.1, peak:.03 }); noise(g, { t:t + 1.6, dur:1.2, type:'bandpass', f:600, q:2, peak:.12, a:.5, rel:.6, sweep:(p, s) => p.linearRampToValueAtTime(200, s + 1.2) }); },
    forest(g, t){ noise(g, { t, dur:3, type:'highpass', f:3000, peak:.04, a:.6, rel:.8 }); bird(g, t + .2); bird(g, t + 1, 3400); bird(g, t + 1.9, 2500); tone(g, { f:660, to:560, t:t + 1.4, a:.05, hold:.15, rel:.3, peak:.04 }); },
    lake(g, t){ for (let i = 0; i < 6; i++) noise(g, { t:t + i * .45 + Math.random() * .1, dur:.4, f:600, peak:.12, a:.08, rel:.3 }); tone(g, { f:740, to:988, t:t + .8, a:.3, hold:.5, rel:.8, peak:.05 }); },
    desert(g, t){ noise(g, { t, dur:3, type:'bandpass', f:250, q:3, peak:.4, a:1.2, rel:1.2 }); tone(g, { f:110, t, a:1, hold:1, rel:1, peak:.05 }); tone(g, { f:165, t:t + .4, a:1, hold:.8, rel:1, peak:.03 }); },
    snow(g, t){ noise(g, { t, dur:3, type:'highpass', f:2500, peak:.08, a:1, rel:1 }); [88, 91, 95, 100, 96].forEach((n, i) => tone(g, { f:midi(n), t:t + .3 + i * .35, a:.005, hold:.02, rel:1.2, peak:.05 })); },
    fields(g, t){ for (let i = 0; i < 10; i++) tone(g, { f:4200, type:'triangle', t:t + i * .28, a:.005, hold:.06, rel:.05, peak:.02 }); bird(g, t + .5, 2200); bird(g, t + 1.7, 2600); }
  };
  /* ---------- round 4: a few seconds of each soundtrack ---------- */
  const SOUNDTRACK = {
    lofi(g, t){
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.connect(g);
      [[57, 60, 64, 67], [53, 57, 60, 64]].forEach((ch, k) => ch.forEach(n => tone(lp, { f:midi(n), type:'triangle', t:t + k * 1.6, a:.05, hold:1.2, rel:.5, peak:.05, detune:Math.random() * 12 - 6 })));
      noise(g, { t, dur:3.2, type:'highpass', f:5000, peak:.025, a:.1, rel:.3 });
      for (let i = 0; i < 4; i++) tone(g, { f:70, to:45, t:t + i * .8, a:.005, hold:.02, rel:.25, peak:.25 });
    },
    brass(g, t){
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 2; lp.connect(g);
      [[60, 64, 67], [62, 65, 69], [64, 67, 71], [65, 69, 72]].forEach((ch, k) => ch.forEach(n => tone(lp, { f:midi(n), type:'sawtooth', t:t + k * .45, a:.03, hold:.15 + (k === 3) * .6, rel:.2, peak:.05 })));
      for (let i = 0; i < 6; i++) noise(g, { t:t + i * .45, dur:.12, type:'highpass', f:1500, peak:.1, a:.005, rel:.1 });
    },
    rain(g, t){
      noise(g, { t, dur:3.2, f:2500, peak:.18, a:.5, rel:.8 });
      for (let i = 0; i < 40; i++) tone(g, { f:1800 + Math.random() * 2600, to:900, t:t + Math.random() * 3, a:.002, hold:.005, rel:.04, peak:.03 });
      tone(g, { f:70, t:t + 1.2, a:.6, hold:.4, rel:1.2, peak:.06 });            // distant thunder
    },
    synth(g, t){
      const dl = ctx.createDelay(); dl.delayTime.value = .3; const fb = ctx.createGain(); fb.gain.value = .35; dl.connect(fb); fb.connect(dl); dl.connect(g);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(2600, t + 3); lp.connect(g); lp.connect(dl);
      [57, 64, 69, 72, 76, 72, 69, 64, 55, 62, 67, 71].forEach((n, i) => tone(lp, { f:midi(n), type:'sawtooth', t:t + i * .2, a:.005, hold:.06, rel:.12, peak:.06 }));
      tone(g, { f:midi(33), type:'sawtooth', t, a:.1, hold:2.2, rel:.4, peak:.05 });
    }
  };
  /* ---------- round 5: one chime per feeling (major and bright for "alive", soft and low for "rested") ---------- */
  const FEEL_NOTES = { rested:[60, 64, 67], inspired:[62, 66, 69, 73], free:[67, 71, 74, 79], close:[60, 63, 67, 70], alive:[64, 68, 71, 76], lighter:[72, 76, 79, 84], curious:[62, 65, 69, 72], proud:[55, 62, 67, 71] };
  const NOW_NOTE = { low:57, stressed:59, tired:55, lonely:58, restless:61, okay:64, good:67 };

  const api = {
    get on(){ return on; },
    toggle(){
      on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      if (!on) stopScene(.1); else api.ding();
      return on;
    },
    stop(){ stopScene(); },
    window(id){ if (!audio() || !WINDOW[id]) return; WINDOW[id](newScene(.9), now() + .02); },
    soundtrack(id){ if (!audio() || !SOUNDTRACK[id]) return; SOUNDTRACK[id](newScene(.8), now() + .02); },
    feel(id){ if (!audio()) return; const g = bus(.8), t = now(); (FEEL_NOTES[id] || [60, 64, 67]).forEach((n, i) => { tone(g, { f:midi(n), t:t + i * .07, a:.005, hold:.05, rel:1.4, peak:.07 }); tone(g, { f:midi(n + 12), t:t + i * .07, a:.005, hold:.02, rel:.6, peak:.015 }); }); },
    nowFeel(id){ if (!audio()) return; tone(bus(), { f:midi(NOW_NOTE[id] || 64), type:'triangle', a:.005, hold:.04, rel:.35, peak:.12 }); },
    /* the battery: a tick every 5%, higher as the level climbs, plus a little zap at the top */
    _lastStep: -1,
    battery(v){
      if (!audio()) return; const step = Math.round(v / 5); if (step === api._lastStep) return; api._lastStep = step;
      tone(bus(), { f:220 * Math.pow(2, v / 50), type:'square', a:.002, hold:.01, rel:.05, peak:.04 });
      if (v >= 100) tone(bus(), { f:880, to:1760, type:'sawtooth', a:.01, hold:.05, rel:.2, peak:.04 });
    },
    pack(){ if (!audio()) return; noise(bus(), { dur:.25, type:'bandpass', f:1200, q:3, peak:.25, a:.01, rel:.15, sweep:(p, s) => p.exponentialRampToValueAtTime(4000, s + .22) }); tone(bus(), { f:180, to:120, a:.005, hold:.02, rel:.12, peak:.12 }); },
    unpack(){ if (!audio()) return; noise(bus(), { dur:.2, type:'bandpass', f:3500, q:3, peak:.18, a:.01, rel:.12, sweep:(p, s) => p.exponentialRampToValueAtTime(900, s + .18) }); },
    full(){ if (!audio()) return; tone(bus(), { f:120, to:80, type:'triangle', a:.005, hold:.05, rel:.2, peak:.2 }); tone(bus(), { f:127, to:84, type:'triangle', a:.005, hold:.05, rel:.2, peak:.12 }); },
    ding(){ if (!audio()) return; const g = bus(.7), t = now(); tone(g, { f:midi(84), t, a:.003, hold:.02, rel:.6, peak:.07 }); tone(g, { f:midi(91), t:t + .08, a:.003, hold:.02, rel:.8, peak:.05 }); },
    allDone(){ if (!audio()) return; const g = bus(.8), t = now(); [72, 76, 79, 84, 88].forEach((n, i) => tone(g, { f:midi(n), type:'triangle', t:t + i * .09, a:.004, hold:.05, rel:.9, peak:.07 })); },
    /* "Save plan": a short fanfare, then the stamp lands on the boarding pass */
    fanfare(){
      if (!audio()) return; stopScene(.1); const g = bus(.9), t = now();
      [[60, 0], [64, .12], [67, .24], [72, .36]].forEach(([n, d]) => tone(g, { f:midi(n), type:'triangle', t:t + d, a:.005, hold:.06, rel:.3, peak:.09 }));
      [60, 64, 67, 72, 76].forEach(n => tone(g, { f:midi(n), type:'sawtooth', t:t + .52, a:.02, hold:.5, rel:.8, peak:.025 }));
      for (let i = 0; i < 14; i++) tone(g, { f:3000 + Math.random() * 3000, t:t + .5 + Math.random() * .8, a:.002, hold:.005, rel:.08, peak:.02 });   // confetti sparkle
    },
    stamp(){ if (!audio()) return; const g = bus(), t = now(); tone(g, { f:150, to:60, a:.002, hold:.02, rel:.25, peak:.35 }); noise(g, { t, dur:.12, f:1800, peak:.25, a:.002, rel:.1 }); }
  };
  return api;
})();
