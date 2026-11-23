"use strict";
/* visuals/explorer.js — The traveler from the Blender model (assets/explorer.glb, made from assets/explorer_character.blend).

   The .glb is the same character as the .blend, prepared for the web: modifiers applied, small parts merged by material,
   and the parts grouped under pivots so they can move: Head_Rig, Eye_Rig.L/R, Mouth_Rig, Arm_Rig.L/R, Leg_Rig.L/R, Hat_Rig.
   Mesh names say what they are: "<part>~<material>~<pivot>", where <part> is base, hairside, hairtop, hat, goggles, pack or watch.
   buildExplorer() returns the same interface as buildTraveler() (visuals/traveler.js), plus setAvatar() for the
   character creator (core/avatar.js) and setSpin() for turning it there. */
function buildExplorer(T, light, model){
  const vert = `varying vec3 vN; varying vec3 vV;
    void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;
  const frag = `uniform vec3 uCol,uRim,uLight; uniform float uGloss;
    varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 N=normalize(vN); vec3 V=normalize(vV); vec3 L=normalize(uLight);
      float w=dot(N,L)*.5+.5;
      float dif=smoothstep(.05,.95,w);
      vec3 col=uCol*mix(.62,1.06,dif);
      col=mix(col,col*vec3(1.,.88,.8),(1.-dif)*.35);
      float fres=pow(1.-max(dot(N,V),0.),2.6);
      vec3 H=normalize(L+V); float spec=pow(max(dot(N,H),0.),40.)*uGloss;
      col+=uRim*fres*.28+vec3(1.)*spec*.25;
      gl_FragColor=vec4(col,1.);
    }`;
  const rim = { value:new T.Color('#E2B47E') };
  const GLOSS = { Lens:1.8, EyeShine:.2, Brass:1.3, Metal:1.2, Iris:1, Pupil:1, Bottle:1, Watch:.9, Lips:.5, Hair:.6, Rubber:.2 };
  /* one material per Blender material, shared by every mesh that uses it, so a recolor reaches them all */
  const mats = new Map(), base = new Map();
  const matFor = m => {
    const name = (m && m.name) || 'Material';
    if (!mats.has(name)){
      const c = (m && m.color ? m.color.clone() : new T.Color(.8, .8, .8)).convertLinearToSRGB();   // glTF colors are linear; this scene works in sRGB
      base.set(name, c.clone());
      mats.set(name, new T.ShaderMaterial({ uniforms:{ uCol:{ value:c }, uRim:rim, uLight:light, uGloss:{ value:GLOSS[name] ?? .3 } }, vertexShader:vert, fragmentShader:frag }));
    }
    return mats.get(name);
  };
  const parts = { hairside:[], hairtop:[], hat:[], goggles:[], pack:[], watch:[], base:[] };
  model.traverse(o => {
    o.frustumCulled = false;
    if (o.isMesh){
      o.material = Array.isArray(o.material) ? o.material.map(matFor) : matFor(o.material);
      let n = o; while (n && !/~/.test(n.name)) n = n.parent;          // a mesh with two materials is split into children
      const part = n ? n.name.split('~')[0] : 'base';
      (parts[part] || parts.base).push(o);
    }
  });
  const find = name => { const key = name.replace(/\./g, ''); let hit = null; model.traverse(o => { if (!hit && o.name.replace(/\./g, '') === key) hit = o; }); return hit || new T.Group(); };
  const head = find('Head_Rig'), mouth = find('Mouth_Rig'), eyes = [find('Eye_Rig.L'), find('Eye_Rig.R')];
  const armX = find('Arm_Rig.L'), armNX = find('Arm_Rig.R');   // the character's left arm is on +x
  const legX = find('Leg_Rig.L'), legNX = find('Leg_Rig.R');
  const rest = new Map(); [head, mouth, armX, armNX, legX, legNX, ...eyes].forEach(o => rest.set(o, o.rotation.clone()));

  /* size it like the old traveler: about 2.3 units tall, centered, facing the page */
  const H = 2.615, root = new T.Group(), body = new T.Group(), spinG = new T.Group();
  model.scale.setScalar(2.3 / H); model.position.y = -1.15;
  root.add(spinG); spinG.add(body); body.add(model);
  root.rotation.y = -.22;

  const look = { x:0, y:0, tx:0, ty:0, idle:0 };
  let wave = 0, blink = 0, nextBlink = 2, cheer = 0, cheerOn = false, nextCheer = 1.5, spin = 0, spinT = 0;

  /* ---------- the look: colors for each slot, and which parts show ---------- */
  const tint = (name, hex, k = 1) => { const m = mats.get(name); if (!m) return; const c = new T.Color(hex); if (k !== 1) c.multiplyScalar(k); m.uniforms.uCol.value.copy(c); };
  const reset = name => { const m = mats.get(name); if (m) m.uniforms.uCol.value.copy(base.get(name)); };
  const SLOTS = {
    skin:[['Skin', 1], ['SkinShade', .9]], hair:[['Hair', 1], ['HairDark', .55]], hatColor:[['Hat', 1], ['HatStitch', .78]],
    jacket:[['Jacket', 1], ['JacketDark', .72], ['PatchOlive', .6]], shirt:[['Shirt', 1], ['Fleece', .96]], shorts:[['Shorts', 1], ['ShortsDark', .8]],
    boots:[['Boot', 1], ['BootDark', .42], ['Midsole', .62]], packColor:[['Backpack', 1], ['BackpackDark', .6], ['BottlePocket', .6]], eyes:[['Iris', 1], ['IrisLight', 1.7]]
  };
  const show = (list, on) => list.forEach(m => { m.visible = on; });
  function setAvatar(av){
    Object.entries(SLOTS).forEach(([slot, list]) => list.forEach(([name, k]) => av && av[slot] ? tint(name, av[slot], k) : reset(name)));
    const hw = av ? av.headwear : 'hatGoggles';
    show(parts.hat, hw !== 'none'); show(parts.goggles, hw === 'hatGoggles');
    show(parts.hairside, !av || av.hairStyle !== 'short');
    show(parts.pack, !av || av.pack !== false);
  }

  return {
    group:root,
    setAvatar,
    /* the creator turns the character: an angle in radians, eased */
    setSpin(a){ spinT = a; },
    setColors(A, B, C, accent){ rim.value.copy(C); },
    lookAt(dx, dy){ if (dx === null){ look.idle = 1; return; } look.idle = 0; look.tx = Math.max(-1, Math.min(1, dx)); look.ty = Math.max(-1, Math.min(1, dy)); },
    wave(){ wave = 1; },
    setCheer(on){ cheerOn = !!on; if (on) nextCheer = Math.min(nextCheer, .6); },
    update(t, dt, speed, still){
      const s = still ? 0 : 1, k = 1 - Math.exp(-dt * 4);
      if (look.idle){ look.tx = Math.sin(t * .4) * .6; look.ty = Math.sin(t * .27) * .25; }
      look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
      spin += (spinT - spin) * (1 - Math.exp(-dt * 6)); spinG.rotation.y = spin;
      const sp = .7 + speed * 1.6, R = o => rest.get(o);
      body.position.y = Math.sin(t * 1.1 * sp) * .05 * s;
      body.rotation.z = Math.sin(t * .7 * sp) * .04 * s;
      body.rotation.x = .04 + Math.sin(t * .9 * sp + 1) * .03 * s;
      body.rotation.y = look.x * .15;
      head.rotation.set(R(head).x - look.y * .2, R(head).y + look.x * .38, R(head).z - look.x * .05);
      /* arms sway; a wave lifts the left arm (on +x) high and shakes the hand */
      wave *= Math.exp(-dt * 1.6);
      armNX.rotation.set(R(armNX).x + Math.sin(t * 1.4 * sp + 1) * .18 * s, R(armNX).y, R(armNX).z - .05 - Math.sin(t * 1.4 * sp) * .12 * s);
      armX.rotation.set(R(armX).x + Math.sin(t * 1.4 * sp + 3) * .18 * s - wave * .25, R(armX).y + wave * Math.sin(t * 14) * .35,
                        R(armX).z + .05 + Math.sin(t * 1.4 * sp + 2) * .12 * s + wave * 2.3);
      /* legs drift and kick slowly, like treading water */
      legX.rotation.x = R(legX).x + Math.sin(t * 1.2 * sp) * .25 * s;
      legNX.rotation.x = R(legNX).x + Math.sin(t * 1.2 * sp + Math.PI) * .25 * s;
      /* cheering: a wider smile, and every few seconds a friendly wave */
      cheer += ((cheerOn ? 1 : 0) - cheer) * k;
      mouth.scale.set(1 + cheer * .5, 1 + cheer * .8, 1);
      if (cheerOn && !still){ nextCheer -= dt; if (nextCheer < 0){ wave = 1; nextCheer = 6 + Math.random() * 3; } }
      nextBlink -= dt; if (nextBlink < 0){ blink = 1; nextBlink = 2.5 + Math.random() * 3; }
      blink = Math.max(0, blink - dt * 9); const e = 1 - Math.sin(Math.min(1, blink) * Math.PI) * .9;
      eyes.forEach(m => { m.scale.y = e; });
    }
  };
}
/* loads the model once; resolves to null when it cannot (no loader, offline, old browser): the drawn traveler stays then */
function loadExplorerModel(T){
  if (!T.GLTFLoader) return Promise.resolve(null);
  return new Promise(res => new T.GLTFLoader().load('assets/explorer.glb', g => res(g.scene), undefined, () => res(null)));
}
