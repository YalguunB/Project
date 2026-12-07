"use strict";
/* visuals/sfx.js — Sounds for the feeling game, made live with the Web Audio API (no sound files to download).

   Every answer has a short sound that matches it: waves and gulls for the sea, wind and an echo on the mountain, a cuckoo in the forest, traffic for the city at night,
   bells and footsteps for the old town, a reed flute in the desert, crunching boots in the snow, a horse-head fiddle on the steppe; a tick that climbs with the battery; a zip when you pack; a few seconds of each soundtrack in round 4;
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

  /* small helpers: a value that drifts (wind), a wobble on a pitch (a voice, a string), a bell, a footstep */
  const wander = (p, t, dur, lo, hi, n = 7) => { p.setValueAtTime(lo + (hi - lo) * Math.random(), t); for (let i = 1; i <= n; i++) p.linearRampToValueAtTime(lo + (hi - lo) * Math.random(), t + dur * i / n); };
  const vib = (o, t, dur, rate = 5.5, depth = 5) => { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = rate; g.gain.value = depth; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + dur + .1); };
  const wind = (out, t, dur, lo, hi, q, peak) => noise(out, { t, dur, type:'bandpass', f:lo, q, peak, a:dur * .35, rel:dur * .35, sweep:(p, s) => wander(p, s, dur, lo, hi) });
  const bell = (out, t, f0, peak = .12, decay = 3.2) => [[.5, 1], [1, .8], [1.19, .5], [1.5, .35], [2, .45], [2.5, .25], [3, .2], [4.1, .12]].forEach(([r, a]) => tone(out, { f:f0 * r, t, a:.004, hold:0, rel:decay / (.6 + r * .5), peak:peak * a }));
  const step = (out, t, f, peak = .09) => noise(out, { t, dur:.1, type:'bandpass', f, q:1.4, peak, a:.003, rel:.07 });
  const gull = (out, t, peak = .05) => { const o = tone(out, { f:1700, to:2300, type:'triangle', t, a:.02, hold:.12, rel:.28, peak }); vib(o, t, .5, 28, 60); };
  const song = (out, t, base) => [1, 1.25, 1.12, 1.5, 1.33].forEach((m, i) => tone(out, { f:base * m, to:base * m * (i % 2 ? .85 : 1.25), t:t + i * .09, a:.004, hold:.03, rel:.05, peak:.045 }));
  const cuckoo = (out, t) => [[784, 0], [622, .38]].forEach(([f, d]) => tone(out, { f, to:f * .98, t:t + d, a:.02, hold:.18, rel:.12, peak:.08 }));

  /* ---------- round 1: the view from the window (about 4-5 seconds each) ---------- */
  const WINDOW = {
    /* waves that rise, break and slide back, foam hiss on top, a gull */
    sea(g, t){
      [0, 2.1].forEach(d => {
        noise(g, { t:t + d, dur:2.7, f:350, q:.5, peak:.4, a:1.1, rel:1.3, sweep:(p, s) => { p.linearRampToValueAtTime(1700, s + 1.1); p.linearRampToValueAtTime(320, s + 2.7); } });
        noise(g, { t:t + d + .7, dur:2, type:'highpass', f:3200, peak:.07, a:.7, rel:1.1 });
      });
      noise(g, { t, dur:4.8, f:180, peak:.08, a:.5, rel:1 });
      gull(g, t + 2.4); gull(g, t + 3.3, .03);
    },
    /* thin wind in gusts, and a horn-like call that echoes across the valley */
    mountain(g, t){
      wind(g, t, 4.6, 380, 900, 5, .4); wind(g, t + .5, 4, 1000, 1900, 3, .1);
      const dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), call = ctx.createGain();
      dl.delayTime.value = .42; fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 1400;
      dl.connect(lp); lp.connect(fb); fb.connect(dl); dl.connect(g); call.connect(g); call.connect(dl);
      [[392, 0], [523, .28]].forEach(([f, d]) => tone(call, { f, t:t + 1.2 + d, a:.04, hold:.18, rel:.3, peak:.07 }));
    },
    /* the street at night: traffic rumble, a car passing, a horn, the buzz of neon, a far siren */
    city(g, t){
      noise(g, { t, dur:4.4, f:260, peak:.16, a:.7, rel:1, sweep:(p, s) => wander(p, s, 4.4, 180, 380) });
      tone(g, { f:50, type:'sawtooth', t, a:.5, hold:3, rel:.8, peak:.025 });
      noise(g, { t:t + .9, dur:1.7, type:'bandpass', f:500, q:2.5, peak:.14, a:.8, rel:.8, sweep:(p, s) => { p.exponentialRampToValueAtTime(1400, s + .8); p.exponentialRampToValueAtTime(350, s + 1.7); } });
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(g);
      [415, 523].forEach(f => tone(lp, { f, type:'square', t:t + 2.3, a:.015, hold:.22, rel:.12, peak:.025 }));
      tone(g, { f:120, type:'sawtooth', t:t + .2, a:.3, hold:3.2, rel:.6, peak:.012 });
      tone(g, { f:700, to:1000, t:t + 3, a:.2, hold:.8, rel:.5, peak:.012 });
    },
    /* leaves in the wind, a cuckoo, and songbirds answering each other */
    forest(g, t){
      wind(g, t, 4.6, 2200, 3200, 1.2, .07);
      cuckoo(g, t + .3); cuckoo(g, t + 1.6);
      song(g, t + .9, 3300); song(g, t + 2.4, 2700); song(g, t + 3.2, 3600);
    },
    /* bells over the roofs, slow footsteps on cobbles, a murmur of people far away */
    history(g, t){
      bell(g, t + .1, 196, .13); bell(g, t + 1.6, 247, .11);
      [.4, .95, 1.55, 2.05, 2.7, 3.25].forEach((d, i) => { step(g, t + d, 900 + (i % 2) * 250); tone(g, { f:140, to:90, t:t + d, a:.002, hold:.01, rel:.07, peak:.05 }); });
      noise(g, { t, dur:4.4, type:'bandpass', f:600, q:.9, peak:.03, a:1, rel:1.2 });
    },
    /* a hot dry wind with blowing sand, a low drone, and a lone reed flute */
    desert(g, t){
      wind(g, t, 4.6, 200, 520, 2.5, .3);
      noise(g, { t, dur:4.6, type:'highpass', f:1800, peak:.07, a:1.8, rel:1.6 });
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(g);
      [[69, .9, .5], [67, 1.5, .4], [66, 1.95, .4], [63, 2.4, .5], [62, 2.95, 1.1]].forEach(([n, d, l]) => { const o = tone(lp, { f:midi(n), type:'triangle', t:t + d, a:.08, hold:l * .5, rel:l, peak:.05 }); vib(o, t + d, l * 1.6 + .1); });
      tone(g, { f:midi(38), t, a:1.2, hold:2.5, rel:1, peak:.03 });
    },
    /* cold wind, boots crunching in snow, a few ice-bright notes */
    snow(g, t){
      noise(g, { t, dur:4.6, type:'highpass', f:1800, peak:.09, a:1.4, rel:1.6, sweep:(p, s) => wander(p, s, 4.6, 1500, 3200) });
      wind(g, t, 4.6, 300, 520, 2, .12);
      [.6, 1.15, 1.7, 2.25, 2.8, 3.35].forEach((d, i) => { const x = t + d + (i % 2) * .03; step(g, x, 2600 + (i % 3) * 300, .1); noise(g, { t:x + .03, dur:.12, type:'lowpass', f:900, peak:.07, a:.003, rel:.09 }); });
      [96, 103, 100, 108].forEach((n, i) => tone(g, { f:midi(n), t:t + 1.2 + i * .5, a:.003, hold:.01, rel:.9, peak:.018 }));
    },
    /* wind through the grass, a far gallop, a horse-head fiddle (morin khuur) playing a short tune, a lark */
    fields(g, t){
      wind(g, t, 4.8, 600, 1400, .9, .16);
      noise(g, { t, dur:4.8, type:'highpass', f:3500, peak:.04, a:1.5, rel:1.6 });
      for (let k = 0; k < 3; k++) [0, .14, .28].forEach(d => { const x = t + .6 + k * .75 + d; tone(g, { f:95, to:55, t:x, a:.002, hold:.01, rel:.1, peak:.045 }); noise(g, { t:x, dur:.06, type:'lowpass', f:700, peak:.04, a:.002, rel:.04 }); });
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 1; lp.connect(g);
      [[69, 1.1, .6], [67, 1.7, .55], [64, 2.25, .6], [62, 2.85, 1.5]].forEach(([n, d, l]) => { const o = tone(lp, { f:midi(n), type:'sawtooth', t:t + d, a:.06, hold:l * .5, rel:l, peak:.05 }); vib(o, t + d, l * 1.6 + .1, 5, 4); });
      tone(lp, { f:midi(50), type:'sawtooth', t:t + .9, a:.3, hold:2.6, rel:1, peak:.025 });
      song(g, t + .4, 3200);
    }
  };
  /* ---------- round 4: a few seconds of each soundtrack ---------- */
  const SOUNDTRACK = {
    /* seaside lo-fi: soft chords, a lazy melody, a swung beat, vinyl crackle and waves underneath */
    lofi(g, t){
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(g);
      [[53, 57, 60, 64], [52, 55, 59, 62]].forEach((ch, k) => ch.forEach(n => {
        tone(lp, { f:midi(n), type:'triangle', t:t + k * 2.2, a:.02, hold:.3, rel:1.8, peak:.05, detune:Math.random() * 10 - 5 });
        tone(lp, { f:midi(n + 12), t:t + k * 2.2, a:.01, hold:.05, rel:.9, peak:.015 });
      }));
      [[72, 0], [69, .55], [67, 1.1], [64, 1.9], [67, 2.75], [71, 3.3], [69, 3.9]].forEach(([n, d]) => tone(lp, { f:midi(n), t:t + d, a:.01, hold:.08, rel:.7, peak:.055 }));
      [0, 1.65, 2.2, 3.85].forEach(d => tone(g, { f:90, to:45, t:t + d, a:.004, hold:.02, rel:.25, peak:.3 }));
      [.55, 1.1, 2.75, 3.3, 4.4].forEach(d => noise(g, { t:t + d, dur:.16, type:'bandpass', f:1800, q:.8, peak:.1, a:.003, rel:.12 }));
      for (let i = 0; i < 16; i++) noise(g, { t:t + i * .275, dur:.05, type:'highpass', f:7000, peak:.035, a:.002, rel:.04 });
      noise(g, { t, dur:4.8, type:'highpass', f:6000, peak:.02, a:.3, rel:.5 });
      [.2, 2.6].forEach(d => noise(g, { t:t + d, dur:2.3, f:300, q:.5, peak:.13, a:1, rel:1.1, sweep:(p, s) => { p.linearRampToValueAtTime(1300, s + 1); p.linearRampToValueAtTime(300, s + 2.3); } }));
    },
    /* a street brass band: tuba on the beat, chord stabs off it, trumpet on top, snare and a closing roll */
    brass(g, t){
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 1.5; lp.connect(g);
      const bs = ctx.createBiquadFilter(); bs.type = 'lowpass'; bs.frequency.value = 420; bs.connect(g);
      const b = .4;
      [41, 48, 41, 48, 43, 50, 43, 50, 41, 48, 38, 43].forEach((n, i) => tone(bs, { f:midi(n), type:'sawtooth', t:t + i * b, a:.015, hold:.1, rel:.2, peak:.2 }));
      for (let i = 0; i < 12; i++){
        if (i % 2) [[60, 64, 67], [62, 65, 69]][Math.floor(i / 4) % 2].forEach(n => tone(lp, { f:midi(n), type:'sawtooth', t:t + i * b, a:.01, hold:.08, rel:.14, peak:.035 }));
        if (i % 2) noise(g, { t:t + i * b, dur:.14, type:'bandpass', f:2200, q:.8, peak:.1, a:.003, rel:.1 });
        else tone(g, { f:100, to:50, t:t + i * b, a:.004, hold:.02, rel:.2, peak:.28 });
      }
      const tp = ctx.createBiquadFilter(); tp.type = 'bandpass'; tp.frequency.value = 1500; tp.Q.value = .8; tp.connect(g);
      [[72, 0, .35], [76, .4, .35], [79, .8, .35], [81, 1.2, .55], [79, 1.9, .2], [76, 2.2, .2], [74, 2.5, .35], [72, 2.9, .9]].forEach(([n, d, h]) => { const o = tone(tp, { f:midi(n), type:'sawtooth', t:t + d, a:.03, hold:h, rel:.15, peak:.11 }); vib(o, t + d, h, 5.5, 5); });
      for (let i = 0; i < 8; i++) noise(g, { t:t + 3.9 + i * .1, dur:.1, type:'bandpass', f:2000, q:.8, peak:.1 + i * .01, a:.002, rel:.07 });
    },
    /* rain on old streets: a temple bell, a few plucked notes on a pentatonic scale, drops */
    rain(g, t){
      noise(g, { t, dur:4.8, type:'bandpass', f:3200, q:.6, peak:.17, a:.6, rel:1 });
      noise(g, { t, dur:4.8, f:600, peak:.05, a:.6, rel:1 });
      for (let i = 0; i < 46; i++) tone(g, { f:1800 + Math.random() * 2600, to:900, t:t + Math.random() * 4.6, a:.002, hold:.005, rel:.04, peak:.03 });
      bell(g, t + .1, 196, .13, 4);
      [[74, .5], [79, 1.1], [76, 1.6], [81, 2.3], [79, 2.8], [83, 3.5], [81, 4.1]].forEach(([n, d]) => { tone(g, { f:midi(n), type:'triangle', t:t + d, a:.003, hold:0, rel:1, peak:.1 }); tone(g, { f:midi(n + 12), t:t + d, a:.002, hold:0, rel:.4, peak:.03 }); });
      bell(g, t + 3.4, 262, .06, 3);
    },
    /* aurora synths: slow wide chords opening up, shimmering notes in an echo, a deep drone, thin wind */
    synth(g, t){
      const dl = ctx.createDelay(1); dl.delayTime.value = .38; const fb = ctx.createGain(); fb.gain.value = .45; dl.connect(fb); fb.connect(dl); dl.connect(g);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(2400, t + 3.2); lp.frequency.linearRampToValueAtTime(900, t + 4.8); lp.connect(g);
      [[57, 60, 64, 71], [53, 57, 60, 64]].forEach((ch, k) => ch.forEach(n => [-8, 8].forEach(dt => tone(lp, { f:midi(n), type:'sawtooth', t:t + k * 2.2, a:1.2, hold:.8, rel:1.6, peak:.018, detune:dt }))));
      [[81, 1], [84, 1.4], [88, 1.8], [91, 2.2], [88, 2.9], [84, 3.3], [86, 3.7], [83, 4.1]].forEach(([n, d]) => { const o = tone(g, { f:midi(n), t:t + d, a:.01, hold:.05, rel:1.1, peak:.05 }); const s = ctx.createGain(); s.gain.value = .6; o.connect(s); s.connect(dl); });
      tone(g, { f:midi(33), t, a:.8, hold:3.4, rel:1, peak:.09 });
      wind(g, t, 4.8, 1800, 3200, 4, .03);
    },
    /* campfire guitar: two strummed chords, a plucked melody and a few crackles */
    guitar(g, t){
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(g);
      [[52, 59, 64, 67], [48, 55, 60, 64]].forEach((ch, k) => ch.forEach((n, i) => tone(lp, { f:midi(n), type:'triangle', t:t + k * 2.4 + i * .06, a:.003, hold:.02, rel:1.4, peak:.07 })));
      [[76, .6], [74, 1], [71, 1.5], [72, 3], [69, 3.5], [71, 4]].forEach(([n, d]) => tone(lp, { f:midi(n), type:'triangle', t:t + d, a:.003, hold:.02, rel:.8, peak:.06 }));
      for (let i = 0; i < 14; i++) noise(g, { t:t + Math.random() * 4.6, dur:.03, type:'highpass', f:4000, peak:.04, a:.001, rel:.03 });
    },
    /* late-night jazz: a walking bass, a swung ride, soft piano chords */
    jazz(g, t){
      const bs = ctx.createBiquadFilter(); bs.type = 'lowpass'; bs.frequency.value = 500; bs.connect(g);
      [38, 41, 43, 45, 43, 41, 40, 43].forEach((n, i) => tone(bs, { f:midi(n), type:'triangle', t:t + i * .6, a:.01, hold:.2, rel:.3, peak:.16 }));
      [0, .6, .9, 1.2, 1.8, 2.1, 2.4, 3, 3.3, 3.6, 4.2].forEach(d => noise(g, { t:t + d, dur:.12, type:'highpass', f:6500, peak:.05, a:.002, rel:.1 }));
      [[[62, 65, 69, 72], .3], [[67, 71, 74, 77], 1.5], [[62, 65, 69, 72], 2.7], [[67, 71, 74, 77], 3.9]].forEach(([ch, d]) => ch.forEach(n => tone(g, { f:midi(n), type:'triangle', t:t + d, a:.005, hold:.05, rel:.9, peak:.04 })));
    },
    /* festival drums: low and high drums in a rolling pattern, a shaker, claps */
    drums(g, t){
      [[0, 150], [.4, 110], [.8, 150], [1, 110], [1.6, 90], [2, 150], [2.4, 110], [2.8, 90], [3.2, 150], [3.4, 110], [3.6, 90], [4, 70]].forEach(([d, f]) => tone(g, { f, to:f / 2, t:t + d, a:.004, hold:.02, rel:.3, peak:.3 }));
      for (let i = 0; i < 24; i++) noise(g, { t:t + i * .2, dur:.05, type:'highpass', f:6000, peak:.04, a:.002, rel:.04 });
      [1.2, 2.8, 4.4].forEach(d => noise(g, { t:t + d, dur:.14, type:'bandpass', f:1800, q:.8, peak:.12, a:.003, rel:.1 }));
    },
    /* quiet piano: a few slow notes with a soft echo */
    piano(g, t){
      const dl = ctx.createDelay(1); dl.delayTime.value = .3; const fb = ctx.createGain(); fb.gain.value = .4; dl.connect(fb); fb.connect(dl); dl.connect(g);
      [[72, 0], [67, .9], [64, 1.8], [67, 2.4], [71, 3.2], [69, 4]].forEach(([n, d]) => {
        tone(g, { f:midi(n), type:'triangle', t:t + d, a:.005, hold:.05, rel:2.2, peak:.08 });
        tone(dl, { f:midi(n), type:'triangle', t:t + d, a:.005, hold:.05, rel:2.2, peak:.04 });
        tone(g, { f:midi(n - 24), t:t + d, a:.01, hold:.05, rel:2, peak:.03 });
      });
    }
  };
  /* ---------- round 5: one chime per feeling (major and bright for "alive", soft and low for "rested") ---------- */
  const FEEL_NOTES = { rested:[60, 64, 67], inspired:[62, 66, 69, 73], free:[67, 71, 74, 79], close:[60, 63, 67, 70], alive:[64, 68, 71, 76], lighter:[72, 76, 79, 84], curious:[62, 65, 69, 72], proud:[55, 62, 67, 71] };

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
