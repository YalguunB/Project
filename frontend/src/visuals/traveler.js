"use strict";
function buildTraveler(T, light){
  const vert = `varying vec3 vN; varying vec3 vV;
    void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;
  const frag = `uniform vec3 uCol,uRim,uLight; uniform float uGloss;
    varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 N=normalize(vN); vec3 V=normalize(vV); vec3 L=normalize(uLight);
      float w=dot(N,L)*.5+.5;
      float dif=smoothstep(.08,.95,w);
      vec3 col=uCol*mix(.58,1.04,dif);
      col=mix(col,col*vec3(1.,.86,.78),(1.-dif)*.4);            // warm, earthy shadows
      float fres=pow(1.-max(dot(N,V),0.),2.6);
      vec3 H=normalize(L+V); float spec=pow(max(dot(N,H),0.),36.)*uGloss;
      col+=uRim*fres*.32+vec3(1.)*spec*.22;
      gl_FragColor=vec4(col,1.);
    }`;
  const rim = { value:new T.Color('#E2B47E') };
  const mats = [];
  const clay = (c, gloss = .35) => { const m = new T.ShaderMaterial({ uniforms:{ uCol:{ value:new T.Color(c) }, uRim:rim, uLight:light, uGloss:{ value:gloss } }, vertexShader:vert, fragmentShader:frag }); mats.push(m); return m; };
  /* the young explorer's outfit: bucket hat with goggles, olive field jacket over a white tee, khaki cargo shorts,
     white socks, brown hiking boots and a leather backpack. Only the badges follow the mood color. */
  const M = {
    jacket:clay('#717B4F', .25), jacketShade:clay('#5E6741', .2), tee:clay('#F4EFE4', .15), shorts:clay('#CDB78E', .2), shortsShade:clay('#B9A27A', .2),
    hat:clay('#DCCCA8', .2), hatBand:clay('#7A5838', .3), hair:clay('#3A281E', .7), skin:clay('#F2C9A4', .2), cheek:clay('#EFA08A', .1),
    ink:clay('#2B1D16', .6), iris:clay('#5A3A24', .9), white:clay('#FFFFFF', .2), lens:clay('#2E3B3D', 1.8), brass:clay('#C9A15E', 1.2),
    pack:clay('#8A5634', .35), packShade:clay('#6E4329', .3), strap:clay('#4A3426', .4), sock:clay('#F5F1E8', .1),
    boot:clay('#93623A', .4), bootDark:clay('#3B302B', .3), lace:clay('#E6D2B0', .2), badge:clay('#A3502C', .3), steel:clay('#9AA3A6', 1.4)
  };
  const SPH = new T.SphereGeometry(1, 36, 26), SPH_LO = new T.SphereGeometry(1, 20, 14);
  const blob = (mat, sx, sy, sz, x = 0, y = 0, z = 0, parent, geo = SPH) => {
    const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.frustumCulled = false; (parent || root).add(m); return m;
  };
  const cyl = (mat, rt, rb, h, x, y, z, parent, seg = 32) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.frustumCulled = false; parent.add(m); return m; };
  const piv = (x, y, z, parent) => { const g = new T.Group(); g.position.set(x, y, z); (parent || root).add(g); return g; };

  const root = new T.Group();            // placed and scaled like the orb
  const body = piv(0, -.1, 0);           // everything that bobs and leans

  /* torso: the open olive jacket, a white tee showing down the front, chest pockets with flaps, a belt */
  blob(M.jacket, .42, .44, .35, 0, .02, 0, body);
  blob(M.tee, .12, .3, .05, 0, .02, .305, body);
  [-1, 1].forEach(s => {
    const lap = blob(M.jacketShade, .035, .29, .03, s * .125, .03, .315, body); lap.rotation.z = s * -.05;          // the jacket's front edges
    blob(M.jacketShade, .085, .085, .03, s * .26, -.02, .265, body).rotation.y = s * .6;                       // chest pockets
    blob(M.jacket, .09, .028, .035, s * .26, .06, .275, body).rotation.y = s * .6;                             // pocket flaps
    blob(M.brass, .013, .013, .01, s * .27, .05, .3, body);
  });
  const collar = new T.Mesh(new T.TorusGeometry(.2, .055, 12, 32), M.jacketShade); collar.rotation.x = Math.PI / 2 + .25; collar.position.set(0, .4, .02); collar.frustumCulled = false; body.add(collar);
  blob(M.strap, .41, .05, .34, 0, -.32, 0, body);
  blob(M.steel, .05, .04, .02, 0, -.32, .34, body);
  /* cargo shorts */
  blob(M.shorts, .41, .17, .34, 0, -.42, 0, body);

  /* backpack: main pack, top flap, a badge, a water bottle on the side, straps over the shoulders and a chest strap */
  blob(M.pack, .32, .36, .18, 0, .0, -.4, body);
  blob(M.packShade, .3, .12, .2, 0, .26, -.4, body);
  blob(M.packShade, .22, .14, .05, 0, -.12, -.56, body);
  const pbadge = blob(M.badge, .07, .07, .02, 0, .14, -.59, body);
  cyl(M.steel, .06, .06, .26, .32, -.08, -.36, body).rotation.z = .08;
  cyl(M.ink, .045, .045, .05, .33, .08, -.36, body);
  [-1, 1].forEach(s => { const st = blob(M.pack, .07, .045, .2, s * .23, .4, -.08, body); st.rotation.z = s * -.35; });   // straps over the shoulders
  const jbadge = blob(M.badge, .05, .05, .015, -.29, .22, .26, body); jbadge.rotation.y = -.5;               // a small patch on the jacket

  /* head: a big round face, soft cheeks, large shiny eyes, brows and a small smile */
  const head = piv(0, .78, 0, body);
  blob(M.skin, .43, .41, .4, 0, 0, 0, head);
  blob(M.skin, .07, .09, .05, -.42, -.03, 0, head); blob(M.skin, .07, .09, .05, .42, -.03, 0, head);     // ears
  blob(M.cheek, .075, .045, .03, -.24, -.12, .33, head); blob(M.cheek, .075, .045, .03, .24, -.12, .33, head);
  const eyes = [];
  [-1, 1].forEach(s => {
    const e = piv(s * .14, -.02, .37, head);
    blob(M.ink, .085, .105, .03, 0, 0, 0, e); blob(M.iris, .065, .08, .03, 0, -.01, .012, e);
    blob(M.white, .028, .032, .012, s * -.02 + .015, .03, .035, e); blob(M.white, .012, .014, .01, -.025, -.04, .035, e);
    eyes.push(e);
    const brow = blob(M.hair, .055, .013, .015, s * .14, .13, .385, head); brow.rotation.z = s * -.12;
  });
  const mouth = new T.Mesh(new T.TorusGeometry(.045, .012, 8, 20, Math.PI), M.ink);   // a smile: half a ring, open side up
  mouth.rotation.z = Math.PI; mouth.position.set(0, -.16, .385); mouth.rotation.x = -.25; mouth.frustumCulled = false; head.add(mouth);
  /* messy brown hair: a cap behind the face, a fringe of tufts across the forehead, and tufts over the ears */
  blob(M.hair, .45, .4, .43, 0, .08, -.05, head);
  [[-.24, .2, .29, .5], [-.11, .22, .34, .2], [.03, .21, .36, -.1], [.16, .2, .33, -.35], [.28, .16, .27, -.6]].forEach(([x, y, z, r]) => {
    const t = blob(M.hair, .09, .15, .07, x, y, z, head); t.rotation.z = r; t.rotation.x = .35;
  });
  [-1, 1].forEach(s => { const t = blob(M.hair, .08, .17, .1, s * .38, .02, .08, head); t.rotation.z = s * .25; });
  blob(M.hair, .12, .14, .1, -.3, -.12, -.15, head).rotation.z = .4;

  /* bucket hat: crown, band, a wide soft brim, goggles resting on the front, a small badge on the side */
  const hatG = piv(0, .3, -.02, head); hatG.rotation.x = -.14;
  cyl(M.hat, .32, .42, .3, 0, .07, 0, hatG);
  blob(M.hat, .32, .1, .32, 0, .22, 0, hatG);
  cyl(M.hatBand, .42, .43, .07, 0, -.04, 0, hatG);
  const brim = cyl(M.hat, .42, .64, .17, 0, -.14, 0, hatG, 48);
  [-1, 1].forEach(s => {
    const ring = new T.Mesh(new T.TorusGeometry(.085, .028, 14, 32), M.brass); ring.position.set(s * .12, .08, .405); ring.rotation.x = -.25; ring.frustumCulled = false; hatG.add(ring);
    const lens = blob(M.lens, .075, .075, .03, s * .12, .08, .405, hatG); lens.rotation.x = -.25;
  });
  blob(M.ink, .05, .02, .02, 0, .08, .415, hatG);
  const hbadge = blob(M.badge, .045, .045, .012, .34, .07, .2, hatG); hbadge.rotation.y = 1.05;

  /* arms (pivot at the shoulder): jacket sleeve, a darker cuff, a hand; a watch on the left wrist */
  const arm = s => {
    const p = piv(s * .4, .22, 0, body);
    blob(M.jacket, .13, .27, .13, s * .05, -.2, 0, p);
    blob(M.jacketShade, .12, .045, .12, s * .08, -.42, .01, p);
    blob(M.skin, .085, .095, .085, s * .09, -.52, .02, p);
    if (s < 0) blob(M.ink, .09, .025, .09, s * .085, -.46, .015, p);
    return p;
  };
  /* legs (pivot at the hip): shorts leg with a cargo pocket, bare shin, white sock, a chunky hiking boot */
  const leg = s => {
    const p = piv(s * .19, -.42, 0, body);
    blob(M.shorts, .16, .16, .16, 0, -.1, 0, p);
    blob(M.shortsShade, .05, .08, .08, s * .15, -.12, .01, p);
    blob(M.skin, .085, .14, .085, 0, -.3, 0, p);
    blob(M.sock, .1, .055, .1, 0, -.4, 0, p);
    blob(M.boot, .125, .13, .14, 0, -.49, 0, p);
    blob(M.boot, .15, .1, .22, 0, -.56, .06, p);
    blob(M.bootDark, .16, .04, .235, 0, -.64, .06, p);
    blob(M.bootDark, .11, .055, .07, 0, -.59, .24, p);
    [0, 1, 2, 3].forEach(i => blob(M.lace, .055, .009, .014, 0, -.42 - i * .035, .12 + i * .022, p));
    return p;
  };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  const tail = [];                           // (no scarf any more; kept so the animation code stays the same)

  root.rotation.y = -.22;                   // a slight three-quarter view, turned toward the page
  const look = { x:0, y:0, tx:0, ty:0, idle:0 };
  let wave = 0, blink = 0, nextBlink = 2, cheer = 0, cheerOn = false, nextCheer = 1.5;

  return {
    group:root,
    setColors(A, B, C, accent){
      M.badge.uniforms.uCol.value.copy(accent); rim.value.copy(C);
    },
    /* pointer in -1..1 screen units relative to the traveler; null = no pointer (touch, or it left the window) */
    lookAt(dx, dy){ if (dx === null){ look.idle = 1; return; } look.idle = 0; look.tx = Math.max(-1, Math.min(1, dx)); look.ty = Math.max(-1, Math.min(1, dy)); },
    wave(){ wave = 1; },
    /* cheering someone up (they said they feel low, stressed, tired, lonely or restless): a wider smile and a wave now and then */
    setCheer(on){ cheerOn = !!on; if (on) nextCheer = Math.min(nextCheer, .6); },
    /* t: scene time, dt: seconds, speed: how lively (energy and sound), still: reduced motion */
    update(t, dt, speed, still){
      const s = still ? 0 : 1, k = 1 - Math.exp(-dt * 4);
      if (look.idle){ look.tx = Math.sin(t * .4) * .6; look.ty = Math.sin(t * .27) * .25; }
      look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
      const sp = .7 + speed * 1.6;
      body.position.y = -.12 + Math.sin(t * 1.1 * sp) * .06 * s;
      body.rotation.z = Math.sin(t * .7 * sp) * .05 * s;
      body.rotation.x = .06 + Math.sin(t * .9 * sp + 1) * .04 * s;
      body.rotation.y = look.x * .15;
      head.rotation.y = look.x * .38; head.rotation.x = -look.y * .22; head.rotation.z = -look.x * .05;
      /* arms paddle the air; a wave lifts the right arm high */
      wave *= Math.exp(-dt * 1.6);
      armL.rotation.z = -.28 - Math.sin(t * 1.4 * sp) * .18 * s; armL.rotation.x = Math.sin(t * 1.4 * sp + 1) * .25 * s;
      armR.rotation.z = .28 + Math.sin(t * 1.4 * sp + 2) * .18 * s + wave * 2.1; armR.rotation.x = Math.sin(t * 1.4 * sp + 3) * .25 * s - wave * .3;
      armR.rotation.y = wave * Math.sin(t * 14) * .5;
      /* legs drift and kick slowly, like treading water */
      legL.rotation.x = Math.sin(t * 1.2 * sp) * .32 * s; legR.rotation.x = Math.sin(t * 1.2 * sp + Math.PI) * .32 * s;
      legL.rotation.z = -.05; legR.rotation.z = .05;
      /* the scarf tail trails behind and ripples */
      tail.forEach((m, i) => {
        const d = i + 1, ph = t * 3.2 * sp - i * .7;
        m.position.set(.16 + d * .075 - look.x * d * .025, -.05 - d * .03 + Math.sin(ph) * .03 * d * s, -.22 - d * .07);
        m.rotation.z = Math.sin(ph) * .4 * s;
      });
      /* cheering: the smile widens, and every few seconds a friendly wave */
      cheer += ((cheerOn ? 1 : 0) - cheer) * k;
      mouth.scale.set(1 + cheer * .55, 1 + cheer * .7, 1);
      if (cheerOn && !still){ nextCheer -= dt; if (nextCheer < 0){ wave = 1; nextCheer = 6 + Math.random() * 3; } }
      /* blinking */
      nextBlink -= dt; if (nextBlink < 0){ blink = 1; nextBlink = 2.5 + Math.random() * 3; }
      blink = Math.max(0, blink - dt * 9); const e = 1 - Math.sin(Math.min(1, blink) * Math.PI) * .9;
      eyes.forEach(m => { m.scale.y = e; });
    }
  };
}
