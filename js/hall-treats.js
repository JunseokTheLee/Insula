// Hall.treats — what a snack does once it is eaten up (2026-12-24): for a
// minute, bubbles rise round whoever had a drink, something baked puts a
// spring in the step, and a sweet leaves stars and hearts on the floor behind.
// Seven snacks have something of their own (OWN below): cotton candy lifts you
// off the floor, a cookie comes along as a friend, soda makes you hiccup
// bubbles in every colour, popcorn goes on popping, ice cream leaves
// snowflakes, a candy cane leaves canes, a doughnut makes you round and
// wobbly. Needs hall-core.js and hall-catalog.js; used by hall-actors.js.
// And what rises round somebody who has just said something with one press
// (hall-feelings.js): hearts, stars, notes, sparkles and z's.
//
// It is only there to be looked at: nobody gets faster, gains points or
// changes face. The body's colours are left alone too — they stand for the
// artworks somebody has seen, never for what they have eaten.
//
//   Hall.treats.of(key) => { look, power } | null       what the snack `key` does; null: no snack of ours
//       look: how it shows, one of the kinds below (LOOK); different from snack to snack
//       power: what it helps with meanwhile, by the catalogue's type alone, so that the server can
//       say the same: 'paint' (drink) paint is gathered twice as fast | 'treasure' (bite) hidden
//       things can be found | 'grow' (sweet) a watering counts twice. Nothing in this file acts on it.
//   Hall.treats.helps = power => bool     whether that power is really there (the option is on, the database has it, I am
//       signed in…). Whoever makes the powers sets it; false as it is, and then nothing on the screen promises one.
//   actors.magic(id = null) => { key, other, look, power, pair, left, all } | null      (js/hall-actors.js)
//       what somebody (null: I) has just now; left, all: seconds. actors.onTreat says when mine begins.
//
//   const treats = Hall.treats.create({ THREE, alone, together });     scene.add(treats.root)
//       alone, together: seconds it lasts after eating by oneself, and with somebody (0 = never)
//   treats.start(id, key, other) => kind | null     somebody has finished snack `key`; other: the snack
//       of the one they ate with, or null. kind: 'bubbles' | 'steam' | 'bounce' | 'prints' |
//       'float' | 'friend' | 'hiccup' | 'popcorn' | 'snow' | 'canes' | 'waddle'
//       (the hall says what it is: hallTreat<Kind> in js/i18n)
//   treats.mood(id)              how that one moves meanwhile, for doll.mood: 'bounce' | 'float' | 'waddle' | null
//   treats.onHiccup = id => {}   somebody hiccups now
//   treats.puff(id, shape, to)   shape: 'heart' | 'star' | 'note' | 'spark' | 'zz'; two seconds of them (z's: until it
//       wakes) round that one, wherever they walk. to: whom it was said to, or null: some hearts and stars fly
//       over to them, sparkles come up round them too
//   treats.stop(id)              they have left the room · treats.clear()  everybody but `keep` has
//   treats.update(dt, people, camera)
//       people: [{ id, x, z, yaw, up, walking }] — up: how high a bench lifts them
//
// Nothing here is sent. Everybody sees who eats what as it is (js/hall-net.js),
// so every screen works out the end of a meal, and what follows, by itself.
//
// COST. One instanced mesh per shape, drawn only while there is one of it:
// ten draw calls at most, however many people have eaten or said something, and one for every
// cookie that has come along. Things grow and
// shrink instead of fading, so none of them needs a material of its own.
"use strict";
(function (H) {
  const { TAU, clamp, smooth } = H.util;
  const MOST = 120;            // of one shape at once
  const STEP = 0.36, SNOW_STEP = 0.46, CANE_STEP = 0.40;       // metres between two prints; snowflakes and canes are larger
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Two colours of every snack, the main one first. A NEW SNACK needs a line
  // here; without one it is honey and cream.
  const COLORS = {
    juice_orange: ['#ff9d3c', '#ffd27a'], milk_banana: ['#ffd84f', '#ffefa8'], milk_strawberry: ['#ff92ab', '#ffc9d3'],
    cocoa: ['#c08a62', '#efd3b8'], soda: ['#f2d92e', '#a9e07a'], barley_tea: ['#d79a4c', '#f3d6a6'],
    cookie: ['#c98a4b', '#8a5a3a'], chips: ['#ffc83d', '#ffe28a'], popcorn: ['#ffe08a', '#ff8a7a'], pretzel: ['#c47a3c', '#f0c08a'],
    donut: ['#ff9cb8', '#e0a566'], bungeoppang: ['#d9954a', '#a65a45'], tangerine: ['#ff9a2e', '#8fc96a'],
    macaron: ['#b9a2ec', '#ffb3c7'], lollipop: ['#ff7f93', '#7fcdf0'], candy: ['#6fc7e8', '#ff9fb4'], cotton_candy: ['#ffa9cf', '#a9d8ff'],
    jelly: ['#7fd08a', '#ff8f8f'], chocolate: ['#a9714c', '#ffc2a8'], ice_cream: ['#ffb7c4', '#a8e0cf'],
    gingerbread: ['#d9954f', '#f4604f'], candy_cane: ['#f0524f', '#ffc4c0'], yule_log: ['#a9714c', '#6fbf7a'], cocoa_marsh: ['#c08a62', '#7cc48a'],
    omegi_tteok: ['#a5604f', '#8cc276'], bing_tteok: ['#e0c08a', '#a8d8a0'], gwajeul: ['#ffb04a', '#ffe6b0'], bori_gaeyeok: ['#cfa06c', '#f2deba'], dangyuja_tea: ['#ffc63d', '#ffe699'],
  };
  const PLAIN = ['#ffc861', '#fff0cc'], PINK = '#ff8fa3';
  const KIND = { drink: 'bubbles', bite: 'bounce', sweet: 'prints' };
  const OWN = { cocoa: 'steam', cocoa_marsh: 'steam', barley_tea: 'steam', dangyuja_tea: 'steam', candy_cane: 'canes', cotton_candy: 'float', cookie: 'friend', soda: 'hiccup', popcorn: 'popcorn', ice_cream: 'snow', donut: 'waddle' };
  const LOOK = {
    juice_orange: 'bubbles', milk_banana: 'kitten', milk_strawberry: 'flowers', cocoa: 'steam', soda: 'hiccup', barley_tea: 'steam', cocoa_marsh: 'float', bori_gaeyeok: 'bubbles', dangyuja_tea: 'flowers',
    cookie: 'friend', gingerbread: 'friend', chips: 'bounce', popcorn: 'popcorn', pretzel: 'bounce', donut: 'waddle', omegi_tteok: 'waddle', bungeoppang: 'kitten', tangerine: 'flowers', bing_tteok: 'flowers',
    macaron: 'float', cotton_candy: 'float', candy: 'tiny', jelly: 'tiny', lollipop: 'prints', chocolate: 'prints', ice_cream: 'snow', candy_cane: 'canes', yule_log: 'kitten', gwajeul: 'popcorn',
  };
  const POWER = { drink: 'paint', bite: 'treasure', sweet: 'grow' };
  function of(key) { const i = window.hallItem(key); return i && POWER[i.type] ? { look: LOOK[key] || KIND[i.type], power: POWER[i.type] } : null; }
  const MOOD = { bounce: 'bounce', float: 'float', waddle: 'waddle' };
  const RAINBOW = ['#ff9aa8', '#ffc078', '#ffe27a', '#9fe0a4', '#8fd0f5', '#c9a9f2'];

  H.treats = { create, of, helps: () => false };

  // ---------- the shapes, each 1 across ----------
  // A ring of colour with a glint in it; and a puff, a little round cloud. Both
  // are drawn in greys and white: the instance gives the colour. The room is
  // cream, so both need an edge that is darker than what is behind them.
  function picture(THREE, kind) {
    const N = 96, c = H.util.canvas(N, N), g = c.getContext('2d'), m = N / 2;
    if (kind === 'bubble') {
      const inside = g.createRadialGradient(m, m, m * 0.35, m, m, m * 0.9);
      inside.addColorStop(0, 'rgba(255,255,255,.42)'); inside.addColorStop(0.62, 'rgba(255,255,255,.62)'); inside.addColorStop(1, 'rgba(255,255,255,.98)');
      g.fillStyle = inside; g.beginPath(); g.arc(m, m, m * 0.86, 0, TAU); g.fill();
      g.strokeStyle = 'rgb(222,214,208)'; g.lineWidth = 5; g.beginPath(); g.arc(m, m, m * 0.86, 0, TAU); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(m, m, m * 0.58, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    } else if (kind === 'corn') {      // a popped kernel, a little butter in the middle
      const lobes = grow => { g.beginPath(); for (const [x, y, r] of [[0.33, 0.36, 0.20], [0.66, 0.34, 0.19], [0.70, 0.65, 0.20], [0.36, 0.68, 0.19], [0.50, 0.50, 0.20]]) { g.moveTo(x * N + r * N + grow, y * N); g.arc(x * N, y * N, r * N + grow, 0, TAU); } g.fill(); };
      g.fillStyle = 'rgb(206,142,58)'; lobes(4.5); g.fillStyle = 'rgb(255,240,200)'; lobes(0);
      g.fillStyle = 'rgb(255,200,84)'; g.beginPath(); g.ellipse(m, m * 1.04, 17, 14, 0.4, 0, TAU); g.fill();
    } else {
      const lobes = grow => { g.beginPath(); for (const [x, y, r] of [[0.30, 0.58, 0.19], [0.50, 0.40, 0.23], [0.71, 0.56, 0.19], [0.50, 0.63, 0.20]]) { g.moveTo(x * N + r * N + grow, y * N); g.arc(x * N, y * N, r * N + grow, 0, TAU); } g.fill(); };
      g.fillStyle = 'rgba(226,200,172,.95)'; lobes(3.5); g.fillStyle = '#fff'; lobes(0);
    }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
  }
  // Five plump points; and a heart, its tip towards -y.
  function star(THREE) {
    const s = new THREE.Shape(), at = i => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.27 : 0.5; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    s.moveTo(...mid(at(9), at(0))); for (let i = 0; i < 10; i++) s.quadraticCurveTo(...at(i), ...mid(at(i), at(i + 1)));
    return new THREE.ShapeGeometry(s, 4);
  }
  function heart(THREE) {
    const s = new THREE.Shape(); s.moveTo(0, -0.46);
    s.bezierCurveTo(-0.16, -0.28, -0.5, -0.10, -0.5, 0.18); s.bezierCurveTo(-0.5, 0.48, -0.12, 0.52, 0, 0.24);
    s.bezierCurveTo(0.12, 0.52, 0.5, 0.48, 0.5, 0.18); s.bezierCurveTo(0.5, -0.10, 0.16, -0.28, 0, -0.46);
    return new THREE.ShapeGeometry(s, 6);
  }

  // What only a feeling sends up: a note with its flag, a sparkle of four long
  // points, a fat round Z.
  function note(THREE) {
    const head = new THREE.Shape(), stem = new THREE.Shape(), flag = new THREE.Shape();
    head.absellipse(-0.10, -0.30, 0.215, 0.165, 0, TAU, false, 0.42);
    stem.moveTo(0.030, -0.27); stem.lineTo(0.125, -0.27); stem.lineTo(0.125, 0.46); stem.quadraticCurveTo(0.078, 0.52, 0.030, 0.46);
    flag.moveTo(0.075, 0.48); flag.bezierCurveTo(0.14, 0.30, 0.42, 0.28, 0.33, -0.06); flag.bezierCurveTo(0.31, 0.10, 0.20, 0.14, 0.075, 0.18);
    return new THREE.ShapeGeometry([head, stem, flag], 8);
  }
  function spark(THREE) {
    const s = new THREE.Shape(), at = i => [Math.sin(i * TAU / 4) * 0.5, Math.cos(i * TAU / 4) * 0.5]; s.moveTo(...at(0));
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4; s.quadraticCurveTo(Math.sin(a) * 0.13, Math.cos(a) * 0.13, ...at(i + 1)); }
    return new THREE.ShapeGeometry(s, 6);
  }
  function zed(THREE) {
    const r = 0.085, bar = (x0, y0, x1, y1) => { const s = new THREE.Shape(), a = Math.atan2(y1 - y0, x1 - x0); s.absarc(x0, y0, r, a + Math.PI / 2, a + Math.PI * 1.5, false); s.absarc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2, false); return s; };
    return new THREE.ShapeGeometry([bar(-0.27, 0.36, 0.27, 0.36), bar(0.27, 0.36, -0.27, -0.36), bar(-0.27, -0.36, 0.27, -0.36)], 5);
  }
  // Told apart from the cream of the walls at a glance, on a phone in daylight.
  const SAY = { heart: ['#ff7088', '#ff94a6'], star: ['#ffb01f', '#ffc94d'], note: ['#8d7be0', '#4fb0e6', '#ff7f97'], spark: ['#ffb01f', '#ff8fae', '#5cbdea'], zz: ['#7f92e6'] };

  // A candy cane, its hook at the top, striped red and white inside a deep red
  // edge: on the cream floor the white stripes would otherwise be holes.
  function cane(THREE) {
    const at = [], colors = [], edge = new THREE.Color('#b8262c'), red = new THREE.Color('#f0474a'), white = new THREE.Color('#fffaf4');
    const Q = 0.155, X = 0.13, Y = 0.265, L1 = 0.68, L = L1 + Math.PI * Q + 0.06;          // the hook's radius, the stick, where they meet
    const mid = l => { if (l < L1) return [X, Y - L1 + l, 1, 0]; const a = Math.min(Math.PI, (l - L1) / Q), down = Math.max(0, l - L1 - Math.PI * Q); return [X - Q + Math.cos(a) * Q, Y + Math.sin(a) * Q - down, Math.cos(a), Math.sin(a)]; };
    const tri = (color, ...p) => { for (const [x, y] of p) { at.push(x, y, 0); colors.push(color.r, color.g, color.b); } };
    // A band from l0 to l1, w to either side; lean: how much further its outer side is along.
    const band = (l0, l1, w, color, lean = 0) => { const p = (l, s) => { const q = Math.min(L, Math.max(0, l + s * lean)), [x, y, nx, ny] = mid(q); return [x + nx * w * s, y + ny * w * s]; }; tri(color, p(l0, -1), p(l0, 1), p(l1, 1)); tri(color, p(l0, -1), p(l1, 1), p(l1, -1)); };
    const cap = (l, w, color, end) => { const [x, y, nx, ny] = mid(l), a = Math.atan2(ny, nx); for (let i = 0; i < 6; i++) { const q = j => a + end * j / 6 * Math.PI, [p, r] = end > 0 ? [i, i + 1] : [i + 1, i]; tri(color, [x, y], [x + Math.cos(q(p)) * w, y + Math.sin(q(p)) * w], [x + Math.cos(q(r)) * w, y + Math.sin(q(r)) * w]); } };
    for (let i = 0; i < 18; i++) band(i / 18 * L, (i + 1) / 18 * L, 0.115, edge); cap(0, 0.115, edge, -1); cap(L, 0.115, edge, 1);
    const n = 22, d = (L + 0.12) / n; cap(0, 0.075, red, -1); cap(L, 0.075, red, 1); for (let i = 0; i < n; i++) band(-0.06 + i * d, -0.06 + (i + 1) * d, 0.075, (i >> 1) % 2 ? white : red, 0.06);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); return g;
  }

  // A snowflake: six plump arms, white with a deep blue edge. The floor is a
  // bright cream and phones are looked at in daylight: anything paler is lost.
  // Shapes, not a picture: a small picture blurs away on the floor, seen aslant.
  function flake(THREE) {
    const at = [], colors = [], edge = new THREE.Color('#2f8fd0'), white = new THREE.Color('#eefaff');
    const bar = (x0, y0, x1, y1, w, color) => {                 // a line with round ends
      const a = Math.atan2(y1 - y0, x1 - x0), rim = [];
      for (let i = 0; i <= 5; i++) { const q = a + Math.PI / 2 + i / 5 * Math.PI; rim.push([x0 + Math.cos(q) * w, y0 + Math.sin(q) * w]); }
      for (let i = 0; i <= 5; i++) { const q = a - Math.PI / 2 + i / 5 * Math.PI; rim.push([x1 + Math.cos(q) * w, y1 + Math.sin(q) * w]); }
      for (let i = 1; i < rim.length - 1; i++) for (const [x, y] of [rim[0], rim[i], rim[i + 1]]) { at.push(x, y, 0); colors.push(color.r, color.g, color.b); }
    };
    for (const [w, color] of [[0.078, edge], [0.036, white]]) for (let i = 0; i < 6; i++) {
      const c = Math.cos(i * TAU / 6), s = Math.sin(i * TAU / 6), line = (x0, y0, x1, y1) => bar(x0 * c - y0 * s, x0 * s + y0 * c, x1 * c - y1 * s, x1 * s + y1 * c, w, color);
      line(0, 0, 0, 0.42); line(0, 0.25, 0.12, 0.36); line(0, 0.25, -0.12, 0.36);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); return g;
  }

  // The cookie that comes along: round as a wheel, with the doll's own eyes and
  // cheeks, on two feet. It looks toward -z, the floor is at y = 0.
  function friend(THREE) {
    const s = H.sculpt(THREE), y = 0.19, up = { rx: Math.PI / 2 };
    s.cyl(0, y, 0, 0.128, 0.128, 0.050, 0xecbd82, up); s.ring(0, y, 0, 0.126, 0.026, 0xdba062, up);
    for (const [x, h, r] of [[-0.062, 0.082, 0.019], [0.040, 0.092, 0.017], [0.098, 0.050, 0.013], [0.030, -0.088, 0.018], [-0.050, -0.078, 0.014]])
      for (const z of [-0.026, 0.026]) s.ball(x, y + h, z, r, r, 0.012, 0x6b4129, { seg: 8 });
    for (const q of [-1, 1]) {
      s.ball(q * 0.040, y + 0.012, -0.030, 0.014, 0.021, 0.008, 0x3d2a22, { seg: 10 }); s.ball(q * 0.072, y - 0.016, -0.028, 0.017, 0.011, 0.005, 0xff9d8a, { seg: 10 });
      s.ball(q * 0.050, 0.032, -0.010, 0.032, 0.030, 0.042, 0xdba062, { seg: 10 });
    }
    return s.geometry();
  }

  function create({ THREE, alone = 60, together = 120 }) {
    const root = new THREE.Group(), meshes = {}, bits = { bubble: [], puff: [], corn: [], flake: [], cane: [], star: [], heart: [], note: [], spark: [], zz: [] }, on = new Map(), says = new Map(), friends = [];
    let body = null;            // of all cookies
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), T = new THREE.Quaternion(), K = new THREE.Color(), V = new THREE.Vector3();
    const Z = new THREE.Vector3(0, 0, 1), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), UP = new THREE.Vector3(0, 1, 0);
    const between = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];

    function meshOf(shape) {
      if (meshes[shape]) return meshes[shape];
      const drawn = shape === 'cane' ? cane : shape === 'flake' ? flake : null, snow = !!drawn, cut = { star, heart, note, spark, zz: zed }[shape], flat = snow || !!cut, geo = snow ? drawn(THREE) : cut ? cut(THREE) : new THREE.PlaneGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial(snow ? { side: THREE.DoubleSide, vertexColors: true, transparent: true, depthWrite: false } : flat ? { side: THREE.DoubleSide } : { map: picture(THREE, shape), transparent: true, depthWrite: false });
      const m = meshes[shape] = new THREE.InstancedMesh(geo, mat, MOST); m.frustumCulled = false; m.renderOrder = flat && !snow ? 0 : 5; m.count = 0; m.setColorAt(0, K.set(0xffffff)); root.add(m);
      return m;
    }
    // vx, vy, vz: metres a second; spin: how it lies or turns; floor: a print
    function add(shape, b) { const l = bits[shape]; if (l.length >= MOST) l.shift(); l.push({ t: 0, vx: 0, vy: 0, vz: 0, sway: 0, spin: 0, w: Math.random() * TAU, floor: false, ...b }); }

    function start(id, key, other = null) {
      const item = window.hallItem(key), seconds = other ? together : alone; if (!item || !KIND[item.type] || !(seconds > 0)) return null;
      const kind = OWN[key] || KIND[item.type], own = COLORS[key] || PLAIN;
      const e = { kind, key, other, all: seconds, left: seconds, pair: !!other, colors: other && other !== key ? [...own, ...(COLORS[other] || PLAIN)] : own, wait: 0, love: 0.4, walked: 0, foot: 1, x: null, z: null, hello: true, pal: null };
      treated(id); on.set(id, e); return kind;
    }
    function stop(id) { says.delete(id); says.delete('for ' + id); treated(id); }
    function treated(id) { const e = on.get(id); if (e) { if (e.pal) e.pal.bye = 0; on.delete(id); } }
    // Somewhere else, all at once: whoever stays has a cookie that comes in with them.
    function clear(keep) {
      for (const id of [...on.keys()]) if (id !== keep) on.delete(id); says.clear(); for (const s in bits) bits[s].length = 0;
      for (const f of friends.splice(0)) root.remove(f.mesh); const e = on.get(keep); if (e) { e.pal = null; e.x = null; } draw(null);
    }

    // ---- the cookie ----
    // It trots a little behind, to one side, and stands by when its owner
    // stands. When the time is up it hops, waves with its whole body, and is gone.
    function pal(e, p) {
      if (!body) { body = friend(THREE); body.userData.shared = true; }
      const mesh = new THREE.Mesh(body, H.matt(THREE)), f = { mesh, x: p.x + 0.5, z: p.z + 0.35, yaw: p.yaw, t: 0, step: 0, go: 0, bye: null };
      if (!p.up) { const at = behind(p); f.x = at.x; f.z = at.z; } root.add(mesh); friends.push(f); return f;
    }
    function behind(p) { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), back = p.walking ? 0.72 : 0.12, side = p.walking ? 0.22 : 0.70; return { x: p.x - fx * back - fz * side, z: p.z - fz * back + fx * side }; }
    // (standing, it looks at whoever is looking: from behind one would never see its face)
    function trot(f, p, dt, camera) {
      f.t += dt;
      if (p && !p.up) {
        const to = behind(p), dx = to.x - f.x, dz = to.z - f.z, d = Math.hypot(dx, dz), far = d > (f.go > 0.1 ? 0.06 : 0.30);
        if (d > 5) { f.x = to.x; f.z = to.z; }
        f.go = H.util.ease(f.go, far ? Math.min(4.6, 0.7 + d * 3.4) : 0, 0.12, dt); if (d > 0.01) { const k = Math.min(1, f.go * dt / d); f.x += dx * k; f.z += dz * k; }
        const face = f.go > 0.25 ? H.util.heading(0, 0, dx, dz) : H.util.heading(f.x, f.z, camera.position.x, camera.position.z); f.yaw += clamp(H.util.turnTo(face, f.yaw), -7 * dt, 7 * dt);
      } else f.go = H.util.ease(f.go, 0, 0.12, dt);
      f.step += dt * (5 + f.go * 3.2);
      const gone = f.bye == null ? 0 : (f.bye += dt), go = Math.min(1, f.go / 0.8), hop = Math.abs(Math.sin(f.step)) * go, wave = f.bye != null && gone < 1.3 ? 1 : 0, size = smooth(f.t / 0.35) * (f.bye == null ? 1 : 1 - smooth((gone - 1.3) / 0.35));
      f.mesh.position.set(f.x, (CALM ? 0.35 : 1) * (0.085 * hop + 0.07 * wave * Math.abs(Math.sin(gone * 9.7))), f.z);
      f.mesh.rotation.set(-0.10 * go, f.yaw, (CALM ? 0.4 : 1) * (0.16 * Math.sin(f.step) * go + 0.34 * wave * Math.sin(gone * 9.7) + 0.05 * Math.sin(f.t * 1.9) * (1 - go)));
      f.mesh.scale.setScalar(Math.max(1e-3, 1.25 * size)); return f.bye == null || gone < 1.65;
    }

    // One moment of somebody's treat: what comes into the air, or onto the floor.
    function live(e, p, dt) {
      const moved = e.x == null ? 0 : Math.hypot(p.x - e.x, p.z - e.z); e.x = p.x; e.z = p.z;
      const rate = (e.pair ? 1.6 : 1) * (CALM ? 0.5 : 1), round = (r, a = Math.random() * TAU) => ({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
      // Right after the last bite, a small burst.
      if (e.hello) {
        e.hello = false;
        for (let i = 0; i < (e.pair ? 12 : 8); i++) { const a = i / (e.pair ? 12 : 8) * TAU; add(i % 2 ? 'star' : 'heart', { ...round(0.42, a), y: p.up + 0.75, vx: Math.cos(a) * 0.45, vz: Math.sin(a) * 0.45, vy: 0.55, life: 1.3, size: between(0.10, 0.15), color: any(e.colors), spin: a }); }
      }
      e.wait -= dt * rate;
      if (e.kind === 'bubbles') {
        while (e.wait <= 0) { e.wait += between(0.14, 0.26); add('bubble', { ...round(between(0.46, 0.72)), y: p.up + between(0.15, 0.85), vy: between(0.26, 0.44), sway: 0.06, life: between(2, 3), size: between(0.09, 0.21), color: any(e.colors), pops: true }); }
      } else if (e.kind === 'steam') {
        while (e.wait <= 0) { e.wait += between(0.34, 0.55); add('puff', { ...round(between(0.44, 0.60)), y: p.up + between(0.75, 1.15), vy: between(0.20, 0.32), sway: 0.07, life: between(2, 2.8), size: between(0.17, 0.27), color: '#ffffff', grows: true }); }
      } else if (e.kind === 'prints') {
        e.walked = moved < 1 ? e.walked + moved : 0;             // (put somewhere else at once: no print on the way)
        if (p.walking && !p.up && e.walked >= STEP) {
          e.walked = 0; e.foot = -e.foot; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), s = e.foot * 0.12;
          const print = (q, size) => add(q, { x: p.x - fx * 0.1 - fz * s, z: p.z - fz * 0.1 + fx * s, y: 0.0135, life: e.pair ? 7 : 5, size, color: any(e.colors), spin: p.yaw + between(-0.3, 0.3), floor: true });
          print(e.foot > 0 ? 'star' : 'heart', between(0.21, 0.26));
        } else if (!p.walking && e.wait <= 0) {
          e.wait = between(0.5, 0.9); add(any(['star', 'heart']), { ...round(between(0.44, 0.60)), y: p.up + between(0.4, 1), vy: 0.26, life: 1.8, size: between(0.09, 0.13), color: any(e.colors), spin: between(-0.4, 0.4) });
        }
      } else if (e.kind === 'snow') {
        e.walked = moved < 1 ? e.walked + moved : 0;
        if (p.walking && !p.up && e.walked >= SNOW_STEP) { e.walked = 0; e.foot = -e.foot; const s = e.foot * 0.15; add('flake', { x: p.x + Math.cos(p.yaw) * s, z: p.z - Math.sin(p.yaw) * s, y: 0.0135, life: e.pair ? 8 : 6, size: between(0.36, 0.42), color: '#ffffff', spin: Math.random() * TAU, floor: true }); }
        while (e.wait <= 0) { e.wait += between(0.22, 0.38); add('flake', { ...round(between(0.46, 0.80)), y: p.up + between(1.15, 1.75), vy: -between(0.28, 0.42), sway: 0.09, life: between(2.8, 3.6), size: between(0.13, 0.19), color: '#ffffff', spin: Math.random() * TAU }); }
      } else if (e.kind === 'canes') {                             // one after every step, its hook ahead
        e.walked = moved < 1 ? e.walked + moved : 0;
        if (p.walking && !p.up && e.walked >= CANE_STEP) { e.walked = 0; e.foot = -e.foot; const s = e.foot * 0.13; add('cane', { x: p.x + Math.cos(p.yaw) * s, z: p.z - Math.sin(p.yaw) * s, y: 0.0135, life: e.pair ? 8 : 6, size: between(0.36, 0.40), color: '#ffffff', spin: p.yaw + e.foot * 0.22, floor: true }); }
        else if (!p.walking && e.wait <= 0) { e.wait = between(0.6, 1); add('cane', { ...round(between(0.46, 0.62)), y: p.up + between(0.4, 1), vy: 0.24, sway: 0.03, life: 1.9, size: between(0.17, 0.21), color: '#ffffff', spin: between(-0.4, 0.4) }); }
      } else if (e.kind === 'popcorn') {
        while (e.wait <= 0) { e.wait += between(0.5, 1.1); for (let i = Math.random() < 0.35 ? 2 : 1; i--;) { const a = Math.random() * TAU, v = between(0.35, 0.75); add('corn', { ...round(0.16, a), y: p.up + 1.24, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: between(1.5, 2.1), fall: 4.4, floorAt: 0.05, life: between(2, 2.6), size: between(0.15, 0.20), color: '#ffffff', spin: a, turn: between(-7, 7) }); } }
      } else if (e.kind === 'hiccup') {
        if (e.wait <= 0) {
          e.wait = between(3.6, 5.2); if (treats.onHiccup) treats.onHiccup(p.id); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), first = Math.floor(Math.random() * 6);
          for (let i = 0; i < 6; i++) { const s = between(-0.16, 0.16); add('bubble', { x: p.x + fx * 0.46 - fz * s, z: p.z + fz * 0.46 + fx * s, y: p.up + between(0.78, 0.92), vx: fx * between(0.05, 0.28) - fz * s, vz: fz * between(0.05, 0.28) + fx * s, vy: between(0.16, 0.40), sway: 0.06, life: between(2.6, 3.8), size: between(0.10, 0.20), color: RAINBOW[(first + i) % 6], pops: true, late: i * 0.07 }); }
        }
      } else if (e.kind === 'friend') {
        if (!e.pal) e.pal = pal(e, p);
      } else if (e.kind === 'float') {                             // wisps of candy under the feet
        if (p.walking && !p.up) while (e.wait <= 0) { e.wait += between(0.18, 0.30); add('puff', { ...round(between(0.06, 0.20)), y: 0.07, vy: 0.03, sway: 0.03, life: 1.5, size: between(0.14, 0.22), color: any(e.colors), grows: true }); }
        else if (e.wait <= 0) { e.wait = between(0.5, 0.9); add('puff', { ...round(between(0.20, 0.42)), y: p.up + 0.06, vy: 0.10, sway: 0.05, life: 1.8, size: between(0.10, 0.17), color: any(e.colors), grows: true }); }
      } else if (p.walking && e.wait <= 0) {                       // crumbs of joy, thrown up by every bounce
        e.wait = 0.30; for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; add('star', { ...round(0.26, a), y: p.up + 0.08, vx: Math.cos(a) * 0.45, vz: Math.sin(a) * 0.45, vy: 0.85, fall: 2.3, life: 0.8, size: between(0.08, 0.11), color: any(e.colors), spin: a }); }
      }
      // Whoever has eaten with somebody has hearts about them, whatever it was.
      if (e.pair && (e.love -= dt * (CALM ? 0.5 : 1)) <= 0) { e.love = between(0.9, 1.5); add('heart', { ...round(between(0.42, 0.55)), y: p.up + between(0.95, 1.25), vy: 0.3, sway: 0.05, life: 2, size: between(0.13, 0.18), color: PINK, spin: between(-0.25, 0.25) }); }
    }
    // ---- a feeling ----
    function puff(id, shape, to = null) { if (SAY[shape]) says.set(id, { who: id, shape, to, left: shape === 'zz' ? 3.7 : 2, wait: 0, n: 0, late: 0, sent: false }); }
    function tell(e, p, people, camera, dt) {
      if (e.late > 0) { e.late -= dt; return; } const { shape } = e, colors = SAY[shape], round = (r, a = Math.random() * TAU) => ({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
      if (!e.sent) {
        e.sent = true; const o = e.to != null && people.find(q => q.id === e.to);
        if (o && shape === 'spark') says.set('for ' + o.id, { who: o.id, shape, to: null, left: 1.7, wait: 0, n: 0, late: 0.35, sent: true });
        else if (o) for (let i = 0; i < (CALM ? 2 : 5); i++) add(shape, { ...round(0.30, i * 2.4), y: p.up + between(0.72, 1.02), to: o.id, late: 0.30 + i * 0.13, life: 0.95, size: between(0.17, 0.23), color: colors[i % colors.length], spin: between(-0.3, 0.3) });
        if (shape === 'star' || shape === 'heart') for (let i = 0; i < (CALM ? 3 : 6); i++) { const a = i / 6 * TAU + 0.3; add(shape, { ...round(0.40, a), y: p.up + 0.80, vx: Math.cos(a) * 0.42, vz: Math.sin(a) * 0.42, vy: 0.62, life: 1.25, size: between(0.12, 0.17), color: any(colors), spin: Math.cos(a) * 0.4 }); }
      }
      e.left -= dt; e.wait -= dt * (CALM ? 0.5 : 1);
      while (e.wait <= 0) {
        const n = e.n++, side = n % 2 ? 1 : -1;
        if (shape === 'zz') {                                      // one after the other from the same place, each larger than the last
          e.wait += 0.62; const r = V.setFromMatrixColumn(camera.matrixWorld, 0); add('zz', { x: p.x + r.x * 0.30, z: p.z + r.z * 0.30, y: p.up + 1.22, vx: r.x * 0.13, vz: r.z * 0.13, vy: 0.25, sway: 0.03, life: 2.3, size: 0.17 + 0.03 * (n % 4), color: colors[0], spin: -0.12, grows: true });
        } else if (shape === 'spark') { e.wait += 0.10; add('spark', { ...round(between(0.48, 0.74)), y: p.up + between(0.20, 1.30), vy: 0.07, life: between(0.6, 0.9), size: between(0.14, 0.27), color: any(colors), spin: between(-0.2, 0.2) }); }
        else if (shape === 'note') { e.wait += 0.27; const r = V.setFromMatrixColumn(camera.matrixWorld, 0); add('note', { x: p.x + r.x * side * between(0.42, 0.56), z: p.z + r.z * side * between(0.42, 0.56), y: p.up + between(0.75, 1.05), vx: r.x * side * 0.12, vz: r.z * side * 0.12, vy: 0.42, sway: 0.07, life: 1.7, size: between(0.21, 0.27), color: colors[n % colors.length], spin: between(-0.22, 0.22) }); }
        else { e.wait += 0.21; add(shape, { ...round(between(0.44, 0.62)), y: p.up + between(0.65, 1.10), vy: between(0.34, 0.50), sway: 0.06, life: between(1.3, 1.8), size: between(0.13, 0.21), color: any(colors), spin: between(-0.3, 0.3) }); }
      }
    }
    // One on its way to somebody, who may be walking.
    function flies(b, people) {
      const p = people.find(q => q.id === b.to); if (!p) { b.t = b.life; return; }
      if (b.x0 == null) { b.x0 = b.x; b.y0 = b.y; b.z0 = b.z; } const k = smooth(b.t / b.life);
      b.x = b.x0 + (p.x - b.x0) * k; b.y = b.y0 + (p.up + 0.80 - b.y0) * k + 0.42 * Math.sin(Math.PI * k); b.z = b.z0 + (p.z - b.z0) * k;
    }

    // The last of it: the cookie waves, everybody else gets a few stars.
    function farewell(e, p) {
      treated(p.id); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add('star', { ...round(0.44, a), y: p.up + 0.55, vx: Math.cos(a) * 0.3, vz: Math.sin(a) * 0.3, vy: 0.5, life: 1.2, size: 0.11, color: any(e.colors), spin: a }); }
    }
    function update(dt, people, camera) {
      if (on.size) for (const p of people) { const e = on.get(p.id); if (!e) continue; if ((e.left -= dt) <= 0) farewell(e, p); else live(e, p, dt); }
      for (let i = friends.length - 1; i >= 0; i--) { const f = friends[i], owner = f.bye == null && people.find(p => { const e = on.get(p.id); return !!e && e.pal === f; }); if (!trot(f, owner, dt, camera)) { root.remove(f.mesh); friends.splice(i, 1); } }
      if (says.size) for (const [id, e] of [...says]) { const p = people.find(q => q.id === e.who); if (p) tell(e, p, people, camera, dt); if (!p || e.left <= 0) { if (says.get(id) === e) says.delete(id); } }
      let some = false;
      for (const s in bits) { const l = bits[s]; if (!l.length) continue; some = true; for (let i = l.length - 1; i >= 0; i--) { const b = l[i]; if (b.late > 0) { b.late -= dt; continue; } b.t += dt; if (b.to != null) flies(b, people); if (b.turn && !b.lies) b.spin += b.turn * dt; if (b.floorAt && b.y < b.floorAt && b.vy < 0) { b.y = b.floorAt; b.vx = b.vz = b.vy = b.fall = 0; b.lies = true; } if (b.fall) b.vy -= b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t >= b.life) l.splice(i, 1); } }
      if (some || drawn) draw(camera);
    }
    let drawn = false;
    function draw(camera) {
      if (camera) camera.getWorldQuaternion(R); drawn = false;
      for (const shape in bits) {
        const l = bits[shape]; if (!l.length) { if (meshes[shape]) { meshes[shape].count = 0; meshes[shape].visible = false; } continue; }
        const mesh = meshOf(shape); drawn = true;
        l.forEach((b, i) => {
          const q = b.t / b.life, come = smooth(b.t / 0.22), go = 1 - smooth((q - (b.to != null ? 0.86 : 0.72)) / (b.to != null ? 0.14 : 0.28));
          let size = b.size * (b.grows ? 0.55 + 0.75 * q : 1) * come * (b.pops ? 1 : go);
          if (b.pops && q > 0.93) size *= 1 + (q - 0.93) * 5;                                      // a bubble swells and is gone
          if (b.floor && !CALM) size *= 1 + 0.07 * Math.sin(b.t * 3.4 + b.w);                      // a print twinkles
          P.set(b.x + (CALM ? 0 : b.sway * Math.sin(b.t * 2.6 + b.w)), b.y, b.z);
          if (b.floor) Q.setFromAxisAngle(UP, b.spin).multiply(FLAT); else Q.copy(R).multiply(T.setFromAxisAngle(Z, b.spin));
          mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(1e-4, size)))); mesh.setColorAt(i, K.set(b.color));
        });
        mesh.count = l.length; mesh.visible = true; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      }
    }
    // (key, other, all: kept by start)
    function now(id) { const e = on.get(id), o = e && of(e.key); return o ? { key: e.key, other: e.other, look: o.look, power: o.power, pair: e.pair, left: e.left, all: e.all } : null; }
    const treats = { root, now, start, puff, stop, clear, update, onHiccup: null, mood: id => { const e = on.get(id); return (e && MOOD[e.kind]) || null; } };
    return treats;
  }
})(window.Hall);
