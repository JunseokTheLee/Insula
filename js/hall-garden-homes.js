// Hall.gardenHomes — the houses of the neighbours' lane (이웃집 골목) in the first
// zone of the garden (2026-12-26): small houses with a light in their windows,
// and on each the name and the picture of whoever's atelier is behind its door.
// So one sees, without reading anything, that somebody lives there and that one
// can go in. Where the lane begins a sign says so; at its end another one, "more
// homes", opens the whole village (js/hall-atelier-village.js).
// Needs i18n, common.js, hall-core.js, hall-viewer.js (Hall.ui), hall-atelier-data.js.
// Where things stand, and who calls what: js/hall-garden-plan.js, THE LANE.
//
// WHO LIVES THERE is the same for everybody: of the ateliers open to all, in the
// order of their ids, those whose turn it is (others every ten minutes, by the
// clock alone, also while one is in the garden: but never a house one stands
// before or is on the way to). My
// own and those of people I have blocked are not shown to me: in their place
// stands the next one in turn, and every other house keeps the owner it has for
// everybody else. While fewer are open than there are houses, the rest is dark
// and waits for a neighbour. No ranks, nothing about who is visited most.
//
// Hall.gardenHomes.build({ THREE, tools, root, lane, reduced }) -> homes      houses and signs in ONE draw call; lane: Hall.gardenPlan.lane()
//   homes.set([person | null])   { id, name, avatar }: the name, the picture and the light; null: nobody yet. Until it has been
//                                called (or with nothing in the list) who lives there is not known: dark, and the boards are empty
//   homes.inside([bool], bool)   somebody is in there now: each house, and my own tree. Then its light is warmer, a doll's shadow is in
//                                the window, small lamps burn round the board, and a badge says so without colour: never who or how many
//   homes.update(eye, me, dt)    a house (or a sign) between the camera and my doll dissolves, so that I always see myself; a sign that is right before the camera, too
//   homes.away('home' | 'sign', i) -> bool      it has: it cannot be pressed. sign: only the one at the end can be
//   homes.busy                   something is still changing · homes.dispose()
// Hall.gardenHomes.create({ world, actors, row, hide, walk, anyOpen, held, ready, say, village, net, member }) -> lane      the visitor's side, made once by js/hall.js
//      held()   I am pouring just now (the can alone in my hand is no reason: a full one is there from the moment one comes in)
//      ready()   nothing else goes on · village()   opens the whole village · pass()   the question of the tutorial steps aside
//   lane.enter()          I have come into a room: who lives in the lane is asked and chosen now
//   lane.update(dt)       every frame: whose turn it is, and whether somebody is in (js/hall-lane-people.js)
//   lane.gone(id)         that door did not open: the light goes out, and nothing is said about why
//   lane.tap(hit) -> bool      hit.kind 'sign'; 'home' (a dark one): it says that nobody lives there, and pressed again the
//                         village opens, where I can open my own. When the neighbours could not be had it says that, and asks again
//                         The sign: I walk there, and the village opens by itself
//   lane.offer(rest) -> bool      its button in the row: at the sign, "more homes"
// Hall.gardenHomes.choose(homes, n, turn, mine, hidden) -> [home | null] × n      who lives there, as said above. Pure
"use strict";
(function (H) {
  const { clamp } = H.util, Q = Math.PI / 2, MOST = 3;
  // Metres. Walls, step and pots stay within the 1.15 round the middle that one walks round, the step reaching out to the door's place.
  const SIZE = { w: 1.88, d: 1.28, eave: 1.35, tall: 2.35, door: { w: 0.72, h: 1.22 }, sign: 1.4 };
  H.gardenHomes = { build, create, choose };

  function choose(homes, n, turn, mine, hidden = () => false) {
    const all = [...homes].sort((a, b) => (a.person.id < b.person.id ? -1 : a.person.id > b.person.id ? 1 : 0)), k = all.length, start = k ? (turn * (k > n ? n : 1)) % k : 0;
    const line = all.map((_, i) => all[(start + i) % k]), may = h => h.person.id !== mine && !hidden(h.person.id), rest = line.slice(n).filter(may);
    return Array.from({ length: n }, (_, i) => { const h = line[i]; return h && may(h) ? h : (h && rest.shift()) || null; });
  }

  // ==================== the visitor's side ====================
  const NEAR = 1.45, TURN = 600000;
  function create(h) {
    const { world, actors } = h, me0 = () => actors.me, button = H.ui.button({ cls: 'h-btn', icon: 'home', text: tr('laneMore') }, () => open()); button.type = 'button'; button.id = 'hallLane'; button.dataset.slot = 'visit'; button.hidden = true; if (h.row) h.row.prepend(button);
    // state: '' nothing known yet · 'ok' · 'failed'. living: who is behind the doors now, as text. Whose turn it is is told to the
    // world, and that lets nobody move in where I stand or walk to (world.setHomes): so who is there is read from world.homes.
    let homes = [], state = '', mark = 0, up = false, slot = -1, living = '', people = null, since = 0, inside = new Map(); const closed = new Set();
    const places = () => world.homes || [], far = k => Math.hypot(k.x - me0().x, k.z - me0().z), idOf = id => H.atelierPlan.roomId(id), now10 = () => Math.floor(Date.now() / TURN);
    const ids = () => places().map(k => (k.person ? idOf(k.person.id) : null));
    async function enter() {
      const it = ++mark; inside = new Map(); living = ''; if (people) people.leave(); if (!places().length) return; if (state === 'failed') state = '';
      const ask = H.atelierData.neighbours, r = ask ? await ask() : { ok: false }; if (it !== mark || !places().length) return;
      if (r.ok) { homes = r.homes; state = 'ok'; settle(); } else if (state !== 'ok') state = 'failed';
    }
    function settle() { slot = now10(); world.setHomes(choose(homes, places().length, slot, me.id, id => closed.has(id) || isUserBlocked(id)).map(p => p && p.person)); look(); }
    const near = () => h.ready() && !h.anyOpen() && [...places(), world.sign, H.gardenPlan.LANE.mine].some(k => k && far(k) < 14);
    // Other people live there now: it is looked through their doors at once. Where that cannot be, nothing known before may stay either.
    function look() { const now = ids().join(), net = h.net(); if (now !== living) { living = now; if (people) people.leave(); if (!net || !net.online || !near()) inside = new Map(); } show(); }
    function show() { if (world.setInside) world.setInside(ids().map(id => !!id && inside.get(id) > 0), !!me.id && inside.get(idOf(me.id)) > 0); }
    function gone(id) { closed.add(id); if (state === 'ok' && places().length) settle(); }
    function update(dt) {
      if (!places().length) return;
      if (!people && H.lanePeople && h.net()) people = H.lanePeople.create({ net: h.net(), ids: () => [...ids().filter(Boolean), ...(h.member() ? [idOf(me.id)] : [])], near, onChange: map => { inside = map; show(); } });
      if (atSign() && me0().still > 0.6 && !h.anyOpen()) h.pass();
      if (people) people.update(); since += dt; if (since < 0.5) return; since = 0;
      if (ids().join() !== living) look(); if (state === 'ok' && slot !== now10()) again();
    }
    // Ten minutes are over. The list is asked for again only when it is older than a quarter of an hour (neighbours()); if that fails the old one will do.
    async function again() { slot = now10(); const it = mark, r = await H.atelierData.neighbours(); if (it !== mark || !places().length) return; if (r.ok) homes = r.homes; settle(); }
    function open() { if (places().length && !h.held() && !h.anyOpen()) h.village(); }
    const still = () => !me0().walking && !me0().seat && h.ready(), atSign = () => !!world.sign && !me0().walking && !me0().seat && far(world.sign) < NEAR;
    function tap(hit) {
      if (hit.kind === 'sign') { const k = world.sign; if (!k) return true; h.pass(); if (atSign()) open(); else { h.walk(k.stand, open); world.turnTo(k.stand.yaw); } return true; }
      if (hit.kind !== 'home') return false;
      // Before its door, a step off the stone; straight on to it.
      const k = hit.home, at = { x: k.x + Math.sin(k.yaw) * 1.85, z: k.z + Math.cos(k.yaw) * 1.85, yaw: k.yaw };
      const said = () => { if (h.anyOpen()) return; if (state === 'failed') { h.say(tr('laneFailed'), 5); enter(); } else if (state === 'ok') h.say(tr('laneEmptyText'), 5); };
      if (still() && far(at) < 0.5) { if (state === 'ok') open(); else said(); } else { h.walk(at, said); world.turnTo(at.yaw); } return true;
    }
    // (While it is up a little further counts, too: it would flicker.)
    function offer(rest) { const k = world.sign; up = !!k && rest && !me0().seat && !h.held() && far(k) < NEAR + (up ? 0.12 : 0); h.hide(button, !up); return up; }
    return { enter, gone, tap, offer, update };
  }

  // ==================== the houses ====================
  // The picture everything written is on: a board for each house, the owners' pictures, the signpost's board. In pixels.
  const SHEET = { w: 1024, h: 768 }, BOARD = { w: 640, h: 134 }, FACE = 192, POST = { w: 640, h: 176 };
  const boardAt = i => [0, i * BOARD.h], faceAt = i => [640 + (i % 2) * FACE, Math.floor(i / 2) * FACE], postAt = i => [0, MOST * BOARD.h + i * POST.h];
  const SIGN = { w: 1.66, h: BOARD.h / BOARD.w * 1.66, y: 1.47, z: SIZE.d / 2 + 0.24 }, PLATE = { x: 0.655, y: 0.9, r: 0.225 };
  const INK = '#5a3f30', SOFT = '#94725a', PAPER = '#fffaf0', CREAM = 0xfffaf0, WOOD = 0xc98b4b, PALE = 0xf6dcae, BARK = 0xa8703f, GLOW = 0xffdf85, STONE = 0xf0dcbb;
  // Three houses, each at its own place for ever: the shape of the roof, its two tones, the door, the wall, the flowers.
  const KINDS = [
    { roof: gable, tones: [0xef9a78, 0xe5866a], door: 0x86bfae, wall: 0xfff3dc, bloom: [0xffffff, 0xff9ec4] },
    { roof: thatch, tones: [0xe8c581, 0xd6ab62], door: 0xef9a78, wall: 0xfbe6c4, bloom: [0xffcf5a, 0xffffff] },
    { roof: slope, tones: [0x8fcbb8, 0x78b8a5], door: 0xf0bd62, wall: 0xfff0dc, bloom: [0xff9b82, 0xffe28a] },
  ];

  const rounded = (THREE, w, h, r, y = 0) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, y - b); s.lineTo(a - r, y - b); s.absarc(a - r, y - b + r, r, -Q, 0, false); s.lineTo(a, y + b - r); s.absarc(a - r, y + b - r, r, 0, Q, false); s.lineTo(-a + r, y + b); s.absarc(-a + r, y + b - r, r, Q, 2 * Q, false); s.lineTo(-a, y - b + r); s.absarc(-a + r, y - b + r, r, 2 * Q, 3 * Q, false); return s; };
  const thick = (THREE, shape, depth, seg = 3) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: seg });
  // A board with a round top, standing on y = 0.
  const arched = (THREE, a, spring, depth) => { const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, spring); s.absarc(0, spring, a, 0, 2 * Q, false); s.lineTo(-a, 0); return thick(THREE, s, depth, 9); };

  // ---- the roofs ---- s: { lit }, all between SIZE.eave and SIZE.tall; they reach over the wall a little.
  const OVER = 0.16, HW = SIZE.w / 2, HD = SIZE.d / 2, E = SIZE.eave;
  // Two leaning planes with rows of tiles; `turned`: the ridge runs from side to side.
  function planes(THREE, s, k, top, turned) {
    const run = turned ? HD : HW, long = (turned ? SIZE.w : SIZE.d) + OVER * 2, rise = top - E, lean = Math.atan2(rise, run), full = Math.hypot(run, rise) + OVER, rows = 5;
    for (const side of [-1, 1]) for (let i = 0; i < rows; i++) {
      const at = (i + 0.5) / rows * full, u = at * Math.cos(lean), y = top - at * Math.sin(lean) + 0.045 - i * 0.002, tone = k.tones[i % 2], part = full / rows + 0.035;
      if (turned) s.lit.box(0, y, side * u, long, 0.055, part, tone, { rx: side * (lean - 0.07) }); else s.lit.box(side * u, y, 0, part, 0.055, long, tone, { rz: -side * (lean - 0.07) });
    }
    if (turned) s.lit.cyl(0, top + 0.05, 0, 0.055, 0.055, long + 0.03, k.tones[1], { rz: Q, seg: 10 }); else s.lit.cyl(0, top + 0.05, 0, 0.055, 0.055, long + 0.03, k.tones[1], { rx: Q, seg: 10 });
  }
  const wedge = (THREE, a, rise, depth) => { const p = new THREE.Shape(); p.moveTo(-a, 0); p.lineTo(a, 0); p.lineTo(0, rise); p.closePath(); return thick(THREE, p, depth); };
  function chimney(s, x, z, top) { s.lit.box(x, top - 0.3, z, 0.22, 0.62, 0.22, 0xf0d2a8); s.lit.box(x, top, z, 0.29, 0.07, 0.29, 0xd9a878); }
  function gable(THREE, s, k) {
    const top = 2.12; s.lit.add(wedge(THREE, HW, top - E, SIZE.d), k.wall, 0, E, -HD); planes(THREE, s, k, top, false); chimney(s, -0.52, -0.3, 2.27);
    s.lit.cyl(0, 1.83, HD + 0.01, 0.13, 0.13, 0.05, CREAM, { rx: Q, seg: 18 }); s.glow.cyl(0, 1.83, HD + 0.03, 0.092, 0.092, 0.03, GLOW, { rx: Q, seg: 16 });
  }
  function slope(THREE, s, k) {
    const top = 2.1; for (const x of [-HW, HW - 0.06]) s.lit.add(wedge(THREE, HD, top - E, 0.06), k.wall, x, E, 0, { ry: Q }); planes(THREE, s, k, top, true); chimney(s, 0.56, -0.28, 2.27);
    // A dormer with a light in it.
    s.lit.add(thick(THREE, rounded(THREE, 0.44, 0.36, 0.12), 0.34), k.wall, -0.06, 1.86, 0.2); s.glow.add(thick(THREE, rounded(THREE, 0.24, 0.2, 0.07), 0.02), GLOW, -0.06, 1.86, 0.54);
    for (const q of [-1, 1]) s.lit.box(-0.06 + q * 0.125, 2.045, 0.38, 0.32, 0.05, 0.44, k.tones[1], { rz: -q * 0.62 });
  }
  // A straw roof held down with ropes, as on Jeju where the wind blows: low and round.
  function thatch(THREE, s, k) {
    const a = HW + OVER + 0.02, b = HD + OVER + 0.06, over = (x, z, more = 0) => { const q = 1 - Math.pow(Math.abs(x / a), 2.6) - Math.pow(Math.abs(z / b), 2.6); return E - 0.02 + 0.68 * Math.pow(Math.max(0, q), 0.5) + more; };
    const geo = new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, Q), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), c = Math.cos(t), z = Math.sin(t), q = r / Math.pow(Math.pow(Math.abs(c), 2.6) + Math.pow(Math.abs(z), 2.6), 1 / 2.6); p.setXYZ(i, c * q * a, 0.68 * p.getY(i), z * q * b); }
    geo.computeVertexNormals(); s.lit.add(geo, k.tones[0], 0, E - 0.02, 0); s.lit.box(0, E - 0.02, 0, SIZE.w + 0.04, 0.05, SIZE.d + 0.04, k.tones[1]);
    const line = (n, at) => s.lit.tube(Array.from({ length: 9 }, (_, i) => at((i / 8 - 0.5) * 1.96)), 0.017, 0xb98a4a, { seg: 5, along: 16 });
    for (const x of [-0.78, -0.39, 0, 0.39, 0.78]) line(0, t => { const e = b * Math.pow(1 - Math.pow(Math.abs(x / a), 2.6), 1 / 2.6) * t; return [x, over(x, e, 0.012), e]; });
    for (const z of [-0.5, 0, 0.5]) line(0, t => { const e = a * Math.pow(1 - Math.pow(Math.abs(z / b), 2.6), 1 / 2.6) * t; return [e, over(e, z, 0.012), z]; });
  }

  // ---- one house ----
  function house(THREE, T, s, i) {
    const { lit, plain, glow } = s, k = KINDS[i % KINDS.length], F = HD, a = SIZE.door.w / 2, spring = SIZE.door.h - a;
    lit.box(0, E / 2, 0, SIZE.w, E, SIZE.d, k.wall); lit.box(0, 0.09, 0, SIZE.w + 0.08, 0.18, SIZE.d + 0.08, 0xd8bd98); k.roof(THREE, s, k);
    // The door: its rim, itself, a round window with the light behind it, a knob; the stone before it.
    lit.add(arched(THREE, a + 0.075, spring, 0.05), CREAM, 0, 0.02, F); lit.add(arched(THREE, a - 0.01, spring, 0.05), k.door, 0, 0.05, F + 0.025);
    const dark = shade(k.door); for (const x of [-0.17, 0.17]) lit.box(x, 0.5, F + 0.078, 0.014, 0.86, 0.006, dark);
    lit.cyl(0, 0.86, F + 0.08, 0.145, 0.145, 0.02, CREAM, { rx: Q, seg: 20 }); glow.cyl(0, 0.86, F + 0.09, 0.105, 0.105, 0.02, GLOW, { rx: Q, seg: 18 });
    lit.box(0, 0.86, F + 0.103, 0.02, 0.21, 0.01, CREAM); lit.box(0, 0.86, F + 0.103, 0.21, 0.02, 0.01, CREAM); lit.ball(0.25, 0.52, F + 0.095, 0.034, 0.034, 0.034, 0xffcf5a, { seg: 9 });
    lit.cyl(0, 0.035, F + 0.17, 0.48, 0.52, 0.07, STONE, { seg: 22, scale: [1, 1, 0.56] });
    // A window with the light in it, and flowers below it.
    pane(-0.655, 0.86, F, 0); lit.box(-0.655, 0.52, F + 0.09, 0.5, 0.13, 0.15, WOOD);
    for (let n = 0; n < 5; n++) { const x = -0.855 + n * 0.1, y = 0.625 + (n % 2) * 0.035; lit.ball(x, y - 0.03, F + 0.1, 0.066, 0.05, 0.06, n % 2 ? 0x8cc556 : 0x7dba4c, { seg: 8 }); plain.add(T.BEAD.clone(), k.bloom[n % 2], x, y + 0.035, F + 0.13, { scale: [0.042, 0.036, 0.042] }); plain.add(T.BEAD.clone(), n % 2 ? 0xffcf5a : 0xf4a03c, x, y + 0.045, F + 0.168, { scale: [0.016, 0.016, 0.01] }); }
    for (const q of [-1, 1]) pane(0, 0.84, HW, q);
    function pane(u, y, out, side) {
      const put = (o, w, h, d, z, c) => (side ? o.box(side * (out + z), y, u, d, h, w, c) : o.box(u, y, out + z, w, h, d, c));
      put(lit, 0.44, 0.5, 0.05, 0.015, CREAM); put(glow, 0.34, 0.4, 0.05, 0.022, GLOW); seen(THREE, s, new THREE.PlaneGeometry(0.36, 0.42), 0.36, 0.42, 1, side ? 0 : u, y, out + 0.062, side); put(lit, 0.024, 0.4, 0.05, 0.03, CREAM); put(lit, 0.34, 0.024, 0.05, 0.03, CREAM);
    }
    // Two brackets carry the board with the name over the way in.
    for (const q of [-1, 1]) { const x = q * (SIGN.w / 2 - 0.1); lit.box(x, 1.27, (SIGN.z + F) / 2 - 0.02, 0.05, 0.05, SIGN.z - F + 0.04, WOOD); lit.box(x, 1.2, F + 0.07, 0.04, 0.2, 0.04, BARK, { rx: 0.75 }); }
    lit.add(thick(THREE, rounded(THREE, SIGN.w + 0.09, SIGN.h + 0.09, 0.13), 0.05, 5), WOOD, 0, SIGN.y, SIGN.z - 0.04);
    written(THREE, s, new THREE.ShapeGeometry(rounded(THREE, SIGN.w, SIGN.h, 0.095), 6), SIGN.w, SIGN.h, boardAt(i), BOARD, 0, SIGN.y, SIGN.z + 0.018);
    // Whose it is, beside the door.
    lit.cyl(PLATE.x, PLATE.y, F + 0.025, PLATE.r + 0.045, PLATE.r + 0.045, 0.05, WOOD, { rx: Q, seg: 26 }); lit.cyl(PLATE.x, PLATE.y, F + 0.032, PLATE.r + 0.02, PLATE.r + 0.02, 0.05, CREAM, { rx: Q, seg: 26 });
    written(THREE, s, new THREE.CircleGeometry(PLATE.r, 28), PLATE.r * 2, PLATE.r * 2, faceAt(i), { w: FACE, h: FACE }, PLATE.x, PLATE.y, F + 0.064);
    kit(THREE, T, s, { y: SIGN.y, z: SIGN.z + 0.02, w: SIGN.w + 0.1, h: SIGN.h + 0.1 }, [0, F + 0.17, 0.44, 0.56]);
    // A pot with flowers below it.
    lit.lathe([[0.085, 0], [0.1, 0.02], [0.13, 0.17], [0.145, 0.18], [0.145, 0.21], [0.11, 0.21], [0.1, 0.18]], k.tones[1], 0.66, 0.01, F + 0.15, { seg: 14 }); lit.ball(0.66, 0.3, F + 0.15, 0.15, 0.13, 0.14, 0x8cc556, { seg: 12 });
    for (const [x, y, z, n] of [[-0.08, 0.36, 0.1, 0], [0.07, 0.4, 0.09, 1], [0.0, 0.29, 0.14, 0], [0.12, 0.31, 0.06, 1]]) plain.add(T.BEAD.clone(), k.bloom[n], 0.66 + x, y, F + 0.15 + z, { scale: [0.04, 0.036, 0.04] });
  }
  // ---- somebody is in ---- shown only while there is: a small doll's shadow in the windows, no face and nobody in particular,
  // a row of little lamps round the board, a badge on its corner, light on the step. Never how many.
  // Windows and badge are cells of the sheet (they are drawn in build()).
  const cellOf = k => faceAt(3 + k), CELL = { w: FACE, h: FACE };
  function seen(THREE, s, geo, w, h, k, x, y, z, side = 0) { written(THREE, { words: s.shown }, geo, w, h, cellOf(k), CELL, x, y, z); if (side) s.shown[s.shown.length - 1].rotateY(side * Q); }
  function kit(THREE, T, s, { y, z, w, h }, [x, step, r, flat]) {
    const nx = Math.round(w / 0.17), ny = Math.max(2, Math.round(h / 0.15)), lamp = (a, b) => s.only.add(T.BEAD.clone(), 0xffe066, a, y + b, z, { scale: [0.043, 0.043, 0.043] });
    for (let i = 0; i <= nx; i++) for (const q of [-1, 1]) lamp((i / nx - 0.5) * w, q * h / 2); for (let i = 1; i < ny; i++) for (const q of [-1, 1]) lamp(q * w / 2, (i / ny - 0.5) * h);
    const bx = w / 2 + 0.02, by = y + h / 2 + 0.03; s.only.cyl(bx, by, z + 0.045, 0.205, 0.205, 0.02, WOOD, { rx: Q, seg: 24 }); seen(THREE, s, new THREE.CircleGeometry(0.18, 26), 0.36, 0.36, 0, bx, by, z + 0.06);
    s.only.cyl(x, 0.073, step, r, r, 0.008, 0xffeaa6, { seg: 24, scale: [1, 1, flat] });
  }
  // The same at my own tree (growTree, js/hall-atelier-room.js): round its board, in the window of its door, on its step.
  function atTree(THREE, T, s) {
    kit(THREE, T, s, { y: 1.72, z: 1.0, w: 1.2, h: 0.38 }, [0, 1.25, 0.5, 0.62]);
    seen(THREE, s, new THREE.CircleGeometry(0.122, 22), 0.244, 0.244, 1, 0, 0.98, 1.065);
  }
  const shade = c => ((c >> 16 & 255) * 0.86 << 16) | ((c >> 8 & 255) * 0.84 << 8) | (c & 255) * 0.82;
  // A flat shape round (0, 0), w × h metres, that shows a cell of the sheet.
  function written(THREE, s, geo, w, h, [cx, cy], cell, x, y, z) {
    const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (cx + 1 + (p.getX(i) / w + 0.5) * (cell.w - 2)) / SHEET.w, 1 - (cy + 1 + (0.5 - p.getY(i) / h) * (cell.h - 2)) / SHEET.h);
    geo.translate(x, y, z); s.words.push(geo);
  }

  // ---- the signs ---- little houses on a board: one where the lane begins, three where the others are to be found
  function signpost(THREE, s, i) {
    const w = 1.2, h = POST.h / POST.w * w, y = 0.88, { lit, glow } = s;
    lit.cyl(0, 0.5, -0.05, 0.045, 0.055, 1, BARK, { seg: 10 }); for (const [x, z, k] of [[-0.12, 0.04, 1], [0.11, 0.07, 0.85], [0.02, -0.16, 0.9]]) lit.ball(x, 0.03, z, 0.08 * k, 0.055 * k, 0.07 * k, 0xc9bfb4, { seg: 8 });
    lit.add(thick(THREE, rounded(THREE, w + 0.09, h + 0.09, 0.1), 0.05, 5), WOOD, 0, y, -0.02); written(THREE, s, new THREE.ShapeGeometry(rounded(THREE, w, h, 0.075), 5), w, h, postAt(i), POST, 0, y, 0.038);
    (i ? [[-0.34, 0xef9a78, 0.9], [0, 0x8fcbb8, 1.1], [0.34, 0xc3abe0, 0.95]] : [[0, 0xef9a78, 1.1]]).forEach(([x, c, k]) => {
      const b = y + h / 2 + 0.04; lit.box(x, b + 0.075 * k, 0, 0.2 * k, 0.15 * k, 0.13, CREAM); lit.add(wedge(THREE, 0.15 * k, 0.13 * k, 0.17), c, x, b + 0.15 * k, -0.085); glow.box(x, b + 0.07 * k, 0.067, 0.06 * k, 0.085 * k, 0.01, 0xffd66e);
    });
  }

  // ==================== all of it, in one mesh ====================
  const faces = new Map();      // the pictures that have been read: the garden is built anew each time one comes into it
  // The owner's picture; where it cannot be had (or must not be read) the first letter of the name stays.
  async function picture(url) {
    const src = url ? safeHref(url) : null; if (!src) return null; if (faces.has(src)) return faces.get(src);
    try { const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = cdnUrl(src); await im.decode(); const c = H.util.canvas(FACE, FACE), s = Math.min(im.naturalWidth, im.naturalHeight); if (!s) return null; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, FACE, FACE); if (faces.size > 11) faces.delete(faces.keys().next().value); faces.set(src, c); return c; } catch (e) { return null; }
  }
  const font = (g, px) => { g.font = `400 ${px}px ${H.FONT || 'sans-serif'}`; };
  // One line as large as it fits; a long name in two, and what is longer still ends in dots.
  function fit(g, text, wide, big, small, two) {
    for (let px = big; px >= small; px -= 2) { font(g, px); if (g.measureText(text).width <= wide) return { px, lines: [text] }; }
    font(g, two); const chars = [...text]; let i = chars.length, a = ''; while (i > 1 && g.measureText(a = chars.slice(0, i).join('')).width > wide) i--;
    const gap = a.lastIndexOf(' '); if (gap > a.length * 0.4 && i < chars.length) a = a.slice(0, gap); let b = text.slice(a.length).trim(); if (g.measureText(b).width > wide) { const c = [...b]; while (c.length && g.measureText(c.join('').trimEnd() + '…').width > wide) c.pop(); b = c.join('').trimEnd() + '…'; }
    return { px: two, lines: [a.trim(), b] };
  }
  function put(g, { px, lines }, x, y, step = 1.08) { font(g, px); g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((t, i) => g.fillText(t, x, y + (i - (lines.length - 1) / 2) * px * step + px * 0.04)); }
  // One of us, as a shadow: a large round head with its sprout, a small body. s: half the height, about.
  function doll(g, x, y, s, color, green = color) {
    const top = y - s * 0.66, leaf = q => { g.beginPath(); g.moveTo(x, top - s * 0.06); g.bezierCurveTo(x + q * s * 0.06, top - s * 0.3, x + q * s * 0.3, top - s * 0.36, x + q * s * 0.46, top - s * 0.24); g.bezierCurveTo(x + q * s * 0.38, top - s * 0.02, x + q * s * 0.16, top + s * 0.02, x, top - s * 0.06); g.fill(); };
    const egg = (a, b, w, h) => { g.beginPath(); g.ellipse(x + a * s, y + b * s, w * s, h * s, 0, 0, Math.PI * 2); g.fill(); };
    g.fillStyle = green; leaf(-1); leaf(1); g.fillRect(x - s * 0.03, top - s * 0.08, s * 0.06, s * 0.2);
    g.fillStyle = color; egg(0, -0.08, 0.66, 0.54); egg(0, 0.62, 0.36, 0.38); egg(-0.4, 0.56, 0.12, 0.2); egg(0.4, 0.56, 0.12, 0.2); egg(-0.18, 0.96, 0.15, 0.12); egg(0.18, 0.96, 0.15, 0.12);
  }
  // Whether a box (its middle p, turned to c = cos, s = sin; half its width w, from z0 to z1, tall) is between the eye and my doll, or the eye in it.
  function between(p, { c, s, w, z0, z1, tall }, eye, me) {
    const own = (x, z) => { const u = x - p.x, v = z - p.z; return [u * c - v * s, u * s + v * c]; }, [ax, az] = own(eye.x, eye.z), [bx, bz] = own(me.x, me.z), ay = eye.y, by = 0.62; let t0 = 0, t1 = 1;
    if (Math.abs(ax) < w + 0.45 && az > z0 - 0.45 && az < z1 + 0.45 && ay < tall + 0.45) return true;
    for (const [p, q, lo, hi] of [[ax, bx, -w, w], [ay, by, 0, tall], [az, bz, z0, z1]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } const m = (lo - p) / d, k = (hi - p) / d; t0 = Math.max(t0, Math.min(m, k)); t1 = Math.min(t1, Math.max(m, k)); }
    return t0 <= t1 && t0 < 0.97;
  }
  H.gardenHomes.parts = { rounded, thick, arched, wedge, shade, picture, fit, put, doll, between };      // for the village's houses, too (js/hall-village-homes.js)
  function build({ THREE, tools: T, root, lane, reduced }) {
    const places = lane.homes.slice(0, MOST), all = [...places, lane.fork, lane.more, ...(lane.mine ? [lane.mine] : [])], N = all.length, n = places.length, FADE = 0.28;
    const state = { value: Array.from({ length: N }, (_, i) => new THREE.Vector4(0, i < n ? 0 : 1, 0, 0)) };      // of each: how far it is gone, whether its light is on, whether somebody is in, how blank its board is
    const pos = [], col = [], part = [], index = [], C = new THREE.Color();
    // part: which of them, what it is (1 a light, 2 there only while somebody is in), and where on the sheet it is (x below 0: nowhere)
    const take = (g, i, glows, flat) => { const p = g.attributes.position, c = g.attributes.color, u = g.attributes.uv, base = pos.length / 3; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); if (flat) col.push(1, 1, 1); else col.push(c.getX(k), c.getY(k), c.getZ(k)); part.push(i, glows, ...(flat ? [u.getX(k), u.getY(k)] : [-1, 0])); } for (const k of g.index ? g.index.array : p.array.keys()) if (g.index || k < p.count) index.push(base + k); };
    all.forEach((at, i) => {
      const s = { lit: H.sculpt(THREE), plain: H.sculpt(THREE), glow: H.sculpt(THREE), only: H.sculpt(THREE), words: [], shown: [] }; if (i < n) house(THREE, T, s, i); else if (i < n + 2) signpost(THREE, s, i - n); else atTree(THREE, T, s);
      // Put in its place first, then lit: the sun comes from the same side for all of them.
      for (const kind of ['lit', 'plain', 'glow', 'only']) {
        if (s[kind].empty) continue; const out = T.pair(), g = s[kind].geometry(), c = g.attributes.color; let k = 0; (kind === 'lit' ? out.lit : out.plain).add(g, null, at.x, 0, at.z, { ry: at.yaw, paint: () => C.fromBufferAttribute(c, k++) });
        take(out.mesh().geometry, i, kind === 'glow' ? 1 : kind === 'only' ? 2 : 0, false);
      }
      for (const [list, what] of [[s.words, 0], [s.shown, 2]]) for (const g of list) { g.rotateY(at.yaw); g.translate(at.x, 0, at.z); take(g, i, what, true); g.dispose(); }
    });
    const body = T.own(new THREE.BufferGeometry()); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); body.setAttribute('part', new THREE.Float32BufferAttribute(part, 4)); body.setIndex(index);

    const canvas = H.util.canvas(SHEET.w, SHEET.h), g = canvas.getContext('2d'), map = T.own(T.texture(canvas)); let gone = false; map.addEventListener('dispose', () => { gone = true; });
    // (What is right before the camera is left out, too: one walks close past my tree and the first house.)
    const mesh = new THREE.Mesh(body, T.ownMat('garden homes ' + N, new THREE.ShaderMaterial({
      uniforms: { state, map: { value: map } }, vertexColors: true,
      vertexShader: `attribute vec4 part; uniform vec4 state[${N}]; varying vec3 tint; varying vec4 at; varying float gone;
        void main() { vec4 s = state[int(part.x + .5)]; vec3 lit = mix(color * vec3(.8, .74, 1.05), color * vec3(1., 1.13, 1.18), s.z); tint = part.y > .5 && part.y < 1.5 ? mix(vec3(.36, .235, .15), lit, s.y) : color; at = vec4(max(part.z, 0.), part.w, step(0., part.z), part.y > 1.5 ? 0. : s.w); gone = part.y > 1.5 ? max(s.x, 1. - s.z) : s.x; vec4 eye = modelViewMatrix * vec4(position, 1.); gone = max(gone, 1. - smoothstep(1.4, 2.2, -eye.z)); gl_Position = projectionMatrix * eye; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 tint; varying vec4 at; varying float gone;
        float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
        float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }
        void main() { if (dots(gl_FragCoord.xy) < gone) discard; vec3 w = mix(texture2D(map, at.xy).rgb, vec3(1., .955, .871), at.w); gl_FragColor = vec4(at.z > .5 ? w : tint, 1.);
          #include <colorspace_fragment>
        }`,
    })));
    root.add(mesh);

    // ---- what is written ----
    const owners = places.map(() => null); let known = false;
    const clear = ([x, y], cell, color) => { g.fillStyle = color; g.fillRect(x, y, cell.w, cell.h); };
    function board(i) {
      const [x, y] = boardAt(i), o = owners[i]; clear([x, y], BOARD, PAPER); g.fillStyle = o ? INK : SOFT; if (known) put(g, o ? fit(g, o.name, 572, 88, 58, 54) : fit(g, tr('laneEmpty'), 560, 56, 44, 46), x + BOARD.w / 2, y + BOARD.h / 2);
    }
    const PLATES = ['#ffd9c9', '#ffe7a8', '#cdeadf', '#e2d6f5'];
    function plate(i, picture) {
      const [x, y] = faceAt(i), o = owners[i], m = FACE / 2; g.save(); g.beginPath(); g.rect(x, y, FACE, FACE); g.clip(); clear([x, y], { w: FACE, h: FACE }, o ? PLATES[i % 4] : '#f3e2c6');
      if (picture) { const s = Math.min(picture.width, picture.height); g.drawImage(picture, (picture.width - s) / 2, (picture.height - s) / 2, s, s, x, y, FACE, FACE); }
      else if (o) { g.fillStyle = INK; put(g, { px: 112, lines: [([...o.name][0] || '?').toUpperCase()] }, x + m, y + m); }
      else { g.fillStyle = '#e2c79e'; house2(x + m, y + m + 6, 62, '#e2c79e', '#f3e2c6'); }
      g.restore();
    }
    // A small house, drawn flat.
    function house2(x, y, s, c, door) { g.fillStyle = c; g.strokeStyle = c; g.lineJoin = 'round'; g.lineWidth = s * 0.22; g.beginPath(); g.moveTo(x - s * 0.82, y - s * 0.05); g.lineTo(x, y - s * 0.8); g.lineTo(x + s * 0.82, y - s * 0.05); g.closePath(); g.fill(); g.stroke(); g.fillRect(x - s * 0.62, y - s * 0.05, s * 1.24, s * 0.82); g.fillStyle = door; g.fillRect(x - s * 0.19, y + s * 0.25, s * 0.38, s * 0.52); }
    function post(i, text) { const [x, y] = postAt(i); clear([x, y], POST, PAPER); g.fillStyle = INK; put(g, fit(g, text, 560, 104, 66, 66), x + POST.w / 2, y + POST.h / 2); }

    // Somebody else moves in: the name and the picture fade to paper, the new ones come out of it. The picture is waited for a
    // moment, so that not the letter comes first and then the face. (Not when the garden has just been made: there it is at once.)
    const next = places.map(() => undefined), mark = places.map(() => 0); let begun = false;
    const written1 = i => { board(i); plate(i, owners[i] && owners[i].face); map.needsUpdate = true; };
    function set(list) {
      const was = known; known = !!list && list.length > 0;
      places.forEach((_, i) => {
        const p = (list && list[i]) || null, name = p ? String(p.name || '').replace(/\s+/g, ' ').trim() : '', o = p && name ? { id: p.id, name, avatar: p.avatar || '', face: null } : null, now = next[i] !== undefined ? next[i] : owners[i];
        if (was === known && (now ? !!o && o.id === now.id && o.name === now.name && o.avatar === now.avatar : !o)) return;
        const m = ++mark[i], it = () => !gone && m === mark[i], late = c => { if (c && it()) { o.face = c; if (owners[i] === o) { plate(i, c); map.needsUpdate = true; homes.busy = true; } } };
        const face = o && o.avatar ? picture(o.avatar).then(late) : Promise.resolve(), font = H.fontReady ? H.fontReady((o ? o.name : '') + tr('laneEmpty')).catch(() => {}) : Promise.resolve();
        if (!begun) { owners[i] = o; written1(i); state.value[i].y = o ? 1 : 0; font.then(() => { if (it()) { written1(i); homes.busy = true; } }); return; }
        Promise.race([Promise.all([face, font]), new Promise(r => setTimeout(r, 1500))]).then(() => { if (it()) { next[i] = o; homes.busy = true; } });
      });
    }
    function guests() {
      const m = FACE / 2, cell = (k, color, f) => { const [x, y] = cellOf(k); g.save(); g.beginPath(); g.rect(x, y, FACE, FACE); g.clip(); clear([x, y], CELL, color); f(x + m, y + m); g.restore(); };
      cell(0, PAPER, (x, y) => doll(g, x, y + 2, 70, '#e98b6d', '#6fae45')); cell(1, '#ffec9c', (x, y) => doll(g, x, y + 30, 84, '#9a6a48'));
    }
    guests(); const words = tr('laneName') + tr('laneMore'), posts = () => { if (gone) return; post(0, tr('laneName')); post(1, tr('laneMore')); map.needsUpdate = true; };
    posts(); places.forEach((_, i) => written1(i)); if (H.fontReady) H.fontReady(words).then(posts, () => {});

    // ---- between the camera and my doll ----
    const boxes = all.map((at, i) => ({ at, c: Math.cos(at.yaw), s: Math.sin(at.yaw), w: i < n ? HW + OVER : 0.62, z0: i < n ? -HD - OVER : -0.2, z1: i < n ? SIGN.z + 0.05 : 0.2, tall: i < n ? 2.3 : SIZE.sign, to: 0 }));
    function hides(b, eye, me) {
      if (Math.hypot(me.x - b.at.x, me.z - b.at.z) > 12) return false;      // (the camera is never that far from me)
      if (b.tall === SIZE.sign) { const d = Math.hypot(eye.x - b.at.x, eye.z - b.at.z); if (d < 1.5 || (d < 3 && d < Math.hypot(eye.x - me.x, eye.z - me.z) - 0.4)) return true; }      // passed already and right before the camera, a board would fill a corner of the screen
      return between(b.at, b, eye, me);
    }
    const inside = all.map(() => false);
    const homes = {
      busy: true, set, away: (kind, i = 0) => state.value[kind === 'sign' ? n + 1 : i].x > 0.5,
      inside(list, mine) { places.forEach((_, i) => { inside[i] = !!(list && list[i]); }); if (N > n + 2) inside[n + 2] = !!mine; homes.busy = true; },
      update(eye, me, dt) {
        let moving = false; begun = true;
        const go = (s, k, to, over) => { const v = s[k]; if (v === to) return; s[k] = reduced ? to : clamp(v + (to > v ? dt : -dt) / over, Math.min(v, to), Math.max(v, to)); moving = true; };
        boxes.forEach((b, i) => {
          const s = state.value[i]; go(s, 'x', i < n + 2 && me && hides(b, eye, me) ? 1 : 0, FADE);
          if (i < n) { if (next[i] !== undefined && s.w === 1) { owners[i] = next[i]; next[i] = undefined; written1(i); } go(s, 'w', next[i] !== undefined ? 1 : 0, 0.45); go(s, 'y', owners[i] ? 1 : 0, 0.7); }
          go(s, 'z', inside[i] && (i >= n || !!owners[i]) ? 1 : 0, 0.8);
        });
        homes.busy = moving;
      },
      dispose() { gone = true; },
    };
    return homes;
  }
})(window.Hall);
