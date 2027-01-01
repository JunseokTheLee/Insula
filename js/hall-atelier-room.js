// Hall.atelierRoom — the atelier itself: walls, floor, windows on the sea, the
// little door, and what its owner has put into it (2026-12-25). Also the two
// ways in: the big tree with a door at its foot in the garden, and the little
// door in an artist's room. Needs hall-core.js, hall-atelier-plan.js. Uses
// hall-window.js and Hall.atelierThings when they are there; without the
// latter things are plain boxes. Used by hall-world.js, and by the polaroids.
//
// Hall.atelierRoom.plan(room, rooms, settings) -> the ground plan in the shape hall-world.js gives a room
//      .gift: where the box for presents stands (js/hall-giftbox.js), or null while the site option atelierGifts is off
//      room.back: id of the room behind the door, set by js/hall.js each time one comes in; else the garden, else the first room
//      room.exit: what the plate over the door says instead of that room's name, or null: one is asked where to
// Hall.atelierRoom.build({ THREE, p, root, tools, reduced }) -> land       tools: hall-world.js's, as for the garden
//   land.setState(state)         puts other things, wallpaper, boards into the room as it stands (the level stays)
//   land.grow(level)             the walls glide from where they were on that lower level to where they are; 1.9 s
//   land.thingAt(o, v)           { index, t } of the thing a ray meets first, or null. What hangs on a wall that is left out
//                                just now is not met
//   land.covers(caster, far)     whether something that can really be seen lies on the caster's ray before far metres (thingAt goes by boxes)
//   land.lift(index)             takes one thing out of the room for moving it about: an Object3D of its own in the room's
//                                root, standing where the thing stood; .index says which. The next setState, or lift(null),
//                                puts it back
//   land.loose                   what a cat rolls about (rolls, js/hall-atelier-catalog.js), as long as it lies on the floor: [{ key, x, z, r, group }] with
//                                its place and its radius; group: an Object3D round its middle, which js/hall-cat-mate.js moves and turns; its
//                                shadow goes with it. The next setState makes new ones, back where they belong
//   land.board                   Object3D on the near wall: origin the middle of the cork, +z into the room; userData { w, h }
//                                the free surface in metres. What hangs there is hung and taken away by the polaroids' file
//   land.tilt                    how steeply the camera looks down in here
//   and what every land has: ready, within, open(eye, doll, dt), update(dt), busy, dispose
// Hall.atelierRoom.still(THREE, state) -> { root, open(eye), dispose() }      the same room as a picture that does not move.
//      open(eye): leaves out the walls the camera is behind. Everything in it is where toWorld says
// Hall.atelierRoom.place(level, thing) -> { x, y, z, ry }      where a thing stands in the world, and its turn round y:
//      yaw quarter turns to the left as seen from above, so that 1 looks to the right (+x), 3 to the left
// Hall.atelierRoom.boxOf(thing) -> { w, d, h }                 its size as it is turned, w along x
// Hall.atelierRoom.tree(rooms, zone) -> { x, z, r, room, door } or null, and .growTree({ THREE, tools, at, title }) -> Object3D
//      its userData.lit(k, tint) and .lamps(): the round window in its door and the lantern beside it are lit in the evening, as the houses'
//      windows are (js/hall-village-homes.js, LIGHT: the same numbers, the same list); with 0 it is as by day
//
// HOW IT IS DRAWN. As the rest of the hall: nothing that stands still is lit
// while drawing. Walls and floor carry their light in one small painted map, so
// that any wallpaper gets the same soft corners. Things of one material are one
// mesh. What stands against a wall and is tall goes with that wall when it is
// left out, and a tall thing in the middle steps aside while it is between the
// camera and the doll: the room stays open however full it is.
"use strict";
(function (H) {
  const A = H.atelierPlan; if (!A) return;
  const { TAU, clamp, lerp, smooth, forward, turnTo, hash } = H.util, PI = Math.PI, Q = PI / 2;
  const T = 0.3, TOP = A.H_WALL, DOOR = { ...A.DOOR, spring: A.DOOR.h - A.DOOR.w / 2 };
  const PANE = 0.8, WIN = H.window ? { w: H.window.SIZE.w * PANE, h: H.window.SIZE.h * PANE, sill: H.window.SIZE.sill * PANE } : null;      // the hall's window, smaller
  const TALL = 0.95, HUG = 0.3;                      // higher than this hides somebody; nearer to a wall than this stands against it
  const BOARD = { w: 1.7, h: 1.2, x: 2.88, y: 1.62 }, GROW = 1.9, PAD = 0.038;
  H.atelierRoom = { plan, build, still, place, boxOf, tree, growTree, WINDOW: WIN };

  // ==================== numbers ====================
  const itemOf = key => (window.ATELIER_ITEMS || []).find(i => i.key === key) || null;
  // The rules of js/hall-atelier-place.js, where it is there: pictures make way for a window; small things stand on tables.
  const clean = given => { const s = A.clean(given); return H.atelierPlace ? H.atelierPlace.tidy(s) : s; }, highOf = (things, n) => (H.atelierPlace && !things[n].wall ? H.atelierPlace.lift(things, n) : 0);
  function boxOf(t) { const i = itemOf(t.key) || { w: 0.4, d: 0.4, h: 0.4 }, turned = (t.yaw | 0) % 2; return { w: turned ? i.d : i.w, d: turned ? i.w : i.d, h: i.h }; }
  function place(level, t) {
    const { w, d } = A.size(level); if (!t.wall) return { x: t.x - w / 2, y: 0, z: t.z - d / 2, ry: (t.yaw | 0) * Q };
    return t.wall === 'n' ? { x: t.u - w / 2, y: t.y, z: -d / 2, ry: 0 } : { x: t.wall === 'w' ? -w / 2 : w / 2, y: t.y, z: t.u - d / 2, ry: t.wall === 'w' ? Q : -Q };
  }
  // The box for presents: against the left wall just inside the door, on the floor that is kept free of furniture (HALL in
  // js/hall-atelier-place.js) in a room of any size, and past it one still gets everywhere. It looks a little toward the
  // door, whose side the camera is on. One stands to its right, so that my doll is not before it.
  const GIFT = { x: 0.32, z: 0.86, size: 0.66, yaw: PI + 0.3, reach: 1.25, stand: { x: 1.0, z: 0.9 }, view: 0.3 };       // x from the left wall, z from the near one
  function giftSpot(w, d, s) {
    if (!s || s.atelierGifts !== true || !H.presents || !H.presents(s) || !H.giftbox) return null;
    const at = q => ({ x: q.x - w / 2, z: d / 2 - q.z }), a = at(GIFT), b = at(GIFT.stand);
    return { ...a, r: H.giftbox.R * GIFT.size, tall: H.giftbox.TALL * GIFT.size, low: true, size: GIFT.size, yaw: turnTo(GIFT.yaw, 0), reach: GIFT.reach, view: GIFT.view, stand: { ...b, yaw: H.util.heading(b.x, b.z, a.x, a.z) } };
  }
  // The four walls clockwise from the far one, as hall-world.js wants them. WAY: how a metre along the wall from its
  // corner nearest to the far left one counts on the x of the wall's own group, which begins in that corner.
  const SIDES = [['n', 0], ['e', -Q], ['s', PI], ['w', Q]], WAY = { n: 1, e: 1, s: -1, w: -1 };
  function facesOf(w, d) {
    return SIDES.map(([side, yaw]) => { const f = forward(yaw), L = side === 'n' || side === 's' ? w : d; return { side, x: f.x * w / 2, z: f.z * d / 2, yaw, L, h: TOP, f, r: { x: -f.z, z: f.x }, items: [], group: null }; });
  }
  function plan(room, rooms = [], settings = null) {
    const s = clean(room.state), { w, d, windows } = A.size(s.level), walls = facesOf(w, d), by = side => walls.find(k => k.side === side), near = by('s');
    const back = rooms.find(r => r.id === room.back && r.id !== room.id) || rooms.find(r => r.kind === 'garden') || rooms.find(r => r.kind === 'main'), doors = [];
    if (back) { const it = { kind: 'den', u: w / 2 - DOOR.from, at: -DOOR.from, wall: near, room: back, words: room.exit || null, sign: 2.6, small: 0.7, tint: 2 }; near.items.push(it); doors.push(it); }
    const wins = WIN ? windows.map(([side, at]) => { const wall = by(side), L = wall.L, it = { kind: 'window', u: WAY[side] * (at * L - L / 2), at: WAY[side] * at * L, scale: PANE, wall }; wall.items.push(it); return it; }) : [];
    // One comes in by the door and looks into the middle of the room, to the window.
    const gift = giftSpot(w, d, settings), x = DOOR.from - w / 2, z = d / 2 - 1.25, enter = { x, z, yaw: turnTo(H.util.heading(x, z, w * 0.08, -d / 2), 0) };
    return { W: w, D: d, room, level: s.level, state: s, walls, islands: [], faces: walls, arts: [], doors, windows: wins, intro: null, pots: [], rugs: [], catSpots: [], catWalk: [{ x: 0, z: 0 }], enter, board: { wall: near, u: w / 2 - BOARD.x, y: BOARD.y, w: BOARD.w, h: BOARD.h }, gift, ...furnish(s, undefined, gift) };
  }
  // What stands in the way and what one can sit on. seatsAt: where the seats of a thing are, from its model, once that is known.
  function furnish(s, seatsAt = () => null, gift = null) {
    const benches = [], blocks = gift ? [{ x: gift.x, z: gift.z, r: gift.r }] : [];
    s.things.forEach((t, n) => {
      const i = itemOf(t.key); if (!i || i.kind !== 'floor' || highOf(s.things, n)) return; const p = place(s.level, t), b = boxOf(t), c = Math.cos(p.ry), k = Math.sin(p.ry);
      if (!i.rolls) blocks.push({ x: p.x, z: p.z, w: Math.max(0.08, b.w - 0.04), d: Math.max(0.08, b.d - 0.04), h: i.h, thing: n });
      if (!i.seats && !i.inside) return;
      const seats = A.seatsOf(i, seatsAt(t.key)), lie = q => q && { ...q, x: p.x + q.x * c + q.z * k, z: p.z - q.x * k + q.z * c, yaw: turnTo(q.yaw + p.ry, 0) };
      benches.push({ kind: 'bench', id: `a${n}`, thing: n, x: p.x, z: p.z, yaw: turnTo(p.ry + PI, 0), w: i.w, d: i.d,
        seats: seats.map((q, j) => ({ id: `a${n}-${j}`, thing: n, x: p.x + q.x * c + q.z * k, z: p.z - q.x * k + q.z * c, yaw: turnTo((q.yaw || 0) + p.ry, 0), y: q.y || H.SEAT_Y, top: (q.y || H.SEAT_Y) + PAD, ...(q.near != null && { near: q.near }), lie: lie(q.lie) })) });
    });
    return { benches, blocks, seats: benches.flatMap(b => b.seats) };
  }

  // ==================== shapes ====================
  // Light worked out into the colours, as hall-world.js does it.
  function bake(geo, under = 0.42) {
    const n = geo.attributes.normal, c = geo.attributes.color;
    for (let i = 0; i < n.count; i++) {
      const y = n.getY(i), k = 0.98 + 0.05 * (n.getZ(i) - n.getX(i)) + (y > 0 ? 0.32 : under) * y, cool = Math.min(1, k);
      c.setXYZ(i, Math.min(1, c.getX(i) * k), Math.min(1, c.getY(i) * k * (0.75 + 0.25 * cool)), Math.min(1, c.getZ(i) * k * (0.55 + 0.45 * cool)));
    }
    return geo;
  }
  // One geometry out of several with position, normal, colour; those are freed.
  function join(THREE, list) {
    const geo = new THREE.BufferGeometry(), index = []; let base = 0;
    for (const name of ['position', 'normal', 'color']) {
      const all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let i = 0;
      for (const g of list) { all.set(g.attributes[name].array, i); i += g.attributes[name].array.length; }
      geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    for (const g of list) { for (const i of g.index.array) index.push(base + i); base += g.attributes.position.count; g.dispose(); }
    geo.setIndex(index); return geo;
  }
  const arch = (a, spring, d, n = 18) => { const out = [[-a, 0, d]]; for (let i = 0; i <= n; i++) { const t = PI * (1 - i / n); out.push([Math.cos(t) * a, spring + Math.sin(t) * a, d]); } out.push([a, 0, d]); return out; };
  function ribbon(THREE, P, R) {
    const pos = [], index = []; P.forEach((a, i) => { pos.push(...a, ...R[i]); if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  // A round-topped opening in a wall round x = u: its rim, and behind it a corner of the garden in the sun, `deep` metres of it.
  function doorway(THREE, lit, plain, u, a, spring, rim, tint, deep) {
    const out = arch(a + rim, spring, 0.07), inn = arch(a, spring, 0.07), far = arch(a, spring, -T), foot = arch(a + rim, spring, 0), C = new THREE.Color(), top = new THREE.Color('#bfe6fa'), low = new THREE.Color('#fff6dc'), grass = new THREE.Color('#a4cf66');
    lit.add(ribbon(THREE, out, inn), tint[0], u); lit.add(ribbon(THREE, foot, out), tint[2], u); lit.add(ribbon(THREE, inn, far), tint[1], u);
    const h = spring + a + 0.3, z = -T - deep, w = a * 2 + 0.7;
    plain.add(new THREE.PlaneGeometry(w, h, 1, 16), null, u, h / 2, z, { paint: (x, y) => { const v = (y + h / 2) / h; return v < 0.22 ? C.copy(grass) : C.copy(low).lerp(top, smooth((v - 0.22) / 0.7)); } });
    plain.add(new THREE.PlaneGeometry(w, deep + T), 0xb5da78, u, 0.003, z + (deep + T) / 2, { rx: -Q });
    for (const e of [-1, 1]) plain.add(new THREE.PlaneGeometry(deep, h), e < 0 ? 0xd9efd6 : 0xc7e6c2, u + e * w / 2, h / 2, -T - deep / 2, { ry: -e * Q });
    plain.add(new THREE.PlaneGeometry(w, deep), 0xdff1f6, u, h, -T - deep / 2, { rx: Q });
    // Its outsides, seen when the room is looked at from above.
    for (const e of [-1, 1]) plain.add(new THREE.PlaneGeometry(deep, h), 0xf3d9b0, u + e * (w / 2 + 0.01), h / 2, -T - deep / 2, { ry: e * Q });
    plain.add(new THREE.PlaneGeometry(w, h), 0xeecb9a, u, h / 2, z - 0.01, { ry: PI }); plain.add(new THREE.PlaneGeometry(w + 0.02, deep + 0.02), 0xfff0d2, u, h + 0.01, -T - deep / 2, { rx: -Q });
    // Bushes and a few flowers beyond.
    for (const [x, y, r, color] of [[-0.36, 0.2, 0.32, 0x86bf52], [0.4, 0.16, 0.26, 0x9acb5c], [0.08, 0.08, 0.17, 0xa9d56a]]) lit.ball(u + x, y, z + 0.24, r, r * 0.85, r * 0.6, color, { seg: 12 });
    for (const [x, y, color] of [[-0.44, 0.4, 0xffb9c6], [-0.22, 0.34, 0xfff3c4], [0.34, 0.33, 0xffd05a], [0.52, 0.28, 0xffb9c6]]) lit.ball(u + x, y, z + 0.42, 0.045, 0.045, 0.035, color, { seg: 8 });
  }

  // ==================== the shell ====================
  const TONE = { n: [1, 0.985, 0.955], e: [0.985, 0.955, 0.915], s: [0.985, 0.96, 0.92], w: [0.96, 0.925, 0.88] };        // the light on each wall
  const PAPER = { color: '#fff1d8', map: null, tile: 1 }, BOARDS = { color: '#edc992', map: null, tile: 1 };
  const PLAIN = { paper_pink: '#ffdcd6', paper_mint: '#dcefdd', boards_honey: '#dba563' };        // while there is no file with surfaces

  // kit: { own, first }    own(x) remembers what is to be freed; first(kind, material) keeps a shader for good.
  // painted: with a painted view in the windows, for a picture; the hall hangs its own windows in.
  function shell(THREE, level, kit, painted) {
    const { w: W, d: D, windows } = A.size(level), root = new THREE.Group(), walls = {}, { own } = kit;
    const flat = own(new THREE.MeshBasicMaterial({ vertexColors: true })), ox = -W / 2, oz = -D / 2;
    const texture = c => { const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const white = H.util.canvas(4, 4); { const g = white.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); } const WHITE = texture(white);
    const wins = WIN ? windows.map(([side, at]) => ({ side, at: at * (side === 'n' ? W : D) })) : [];

    // ---- light: one picture for the four walls, a strip each, and one for the floor ----
    const LW = 512, LH = 128;
    function paintWalls() {
      const c = H.util.canvas(LW, LH * 4), g = c.getContext('2d');
      SIDES.forEach(([side], i) => {
        const L = side === 'n' || side === 's' ? W : D, a = LW / L, b = LH / TOP; g.save(); g.beginPath(); g.rect(0, i * LH, LW, LH); g.clip(); g.translate(0, i * LH);
        g.fillStyle = `rgb(${TONE[side].map(v => Math.round(v * 246)).join()})`; g.fillRect(0, 0, LW, LH);
        const shade = (x0, y0, x1, y1, color, k) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(${color},${k})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(0, 0, LW, LH); };
        shade(0, LH, 0, LH - 0.8 * b, '150,84,30', 0.2); shade(0, 0, 0, 0.6 * b, '150,84,30', 0.12); shade(0, 0, 0.9 * a, 0, '150,84,30', 0.16); shade(LW, 0, LW - 0.9 * a, 0, '150,84,30', 0.16);
        for (const k of wins) if (k.side === side) {
          g.save(); g.translate(k.at * a, LH - (WIN.sill + WIN.h / 2) * b); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0.5, 0, 0, 2);
          q.addColorStop(0, 'rgba(255,252,240,.85)'); q.addColorStop(1, 'rgba(255,252,240,0)'); g.fillStyle = q; g.fillRect(-2, -2, 4, 4); g.restore();
        }
        g.restore();
      });
      return c;
    }
    function paintFloor() {
      const ppm = Math.min(52, 420 / Math.max(W, D)), c = H.util.canvas(Math.ceil(W * ppm), Math.ceil(D * ppm)), g = c.getContext('2d'); g.scale(ppm, ppm);
      g.fillStyle = 'rgb(244,232,216)'; g.fillRect(0, 0, W, D);
      const shade = (x0, z0, x1, z1, k) => { const q = g.createLinearGradient(x0, z0, x1, z1); q.addColorStop(0, `rgba(116,60,18,${k})`); q.addColorStop(0.4, `rgba(116,60,18,${k * 0.4})`); q.addColorStop(1, 'rgba(116,60,18,0)'); g.fillStyle = q; g.fillRect(0, 0, W, D); };
      shade(0, 0, 0, 1, 0.42); shade(0, D, 0, D - 0.6, 0.26); shade(0, 0, 0.8, 0, 0.36); shade(W, 0, W - 0.7, 0, 0.3);
      // The sun comes in by the windows and lies on the boards in two panes, a little aslant.
      g.fillStyle = g.shadowColor = 'rgba(255,253,244,.95)'; g.shadowBlur = 0.12 * ppm;
      for (const k of wins) {
        const a = WIN.w / 2, lean = 0.55, to = Math.min(2.7, (k.side === 'n' ? D : W) * 0.6), at = (u, q) => (k.side === 'n' ? [k.at + u, q] : [q, k.at + u]);
        for (const [u0, u1] of [[-a, -0.05], [0.05, a]]) { g.beginPath(); [[u0, 0.35], [u1, 0.35], [u1 * 1.1 + lean, to], [u0 * 1.1 + lean, to]].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...at(...q))); g.closePath(); g.fill(); }
      }
      return c;
    }
    const wallLight = texture(paintWalls()), floorLight = texture(paintFloor()); wallLight.channel = floorLight.channel = 1;

    // ---- surfaces ----
    const wallMat = kit.first('atelier wall', new THREE.MeshBasicMaterial({ map: WHITE, lightMap: wallLight, lightMapIntensity: PI * 1.04 }));
    const floorMat = kit.first('atelier floor', new THREE.MeshBasicMaterial({ map: WHITE, lightMap: floorLight, lightMapIntensity: PI * 1.08 }));
    let paper = PAPER, boards = BOARDS;
    function surface(key, plain) {
      let s = null; try { s = H.atelierThings && H.atelierThings.surface ? H.atelierThings.surface(THREE, key) : null; } catch (e) { console.error('hall atelier surface error:', e); }
      if (s && s.map) s.map.wrapS = s.map.wrapT = THREE.RepeatWrapping;
      return s ? { color: s.color, map: s.map || null, tile: s.tile || 1 } : { ...plain, color: PLAIN[key] || plain.color };
    }
    function dress(s) {
      paper = surface(s.wall, PAPER); boards = surface(s.floor, BOARDS);
      for (const [mat, k] of [[wallMat, paper], [floorMat, boards]]) { mat.color.set(k.color == null ? '#ffffff' : k.color); mat.map = k.map || WHITE; }
    }

    // ---- walls, floor and ceiling at any size, for they move ----
    const add = (parent, mat) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.frustumCulled = false; parent.add(m); return m; }, swap = (m, geo) => { m.geometry.dispose(); m.geometry = geo; };
    const floor = add(root, floorMat), base = add(root, flat), roof = add(root, flat);
    for (const [side, yaw] of SIDES) { const g = new THREE.Group(); g.rotation.y = yaw; root.add(g); walls[side] = { g, plaster: add(g, wallMat), trim: add(g, flat) }; }
    // The picture's and the light's places on a surface; at(x, y, z) -> [u, v, light u, light v].
    function lay(g, at) {
      const p = g.attributes.position, a = new Float32Array(p.count * 2), b = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const [u, v, l, m] = at(p.getX(i), p.getY(i), p.getZ(i)); a.set([u, v], i * 2); b.set([l, m], i * 2); }
      g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); g.setAttribute('uv1', new THREE.BufferAttribute(b, 2)); return g;
    }
    // holes: [{ side, at, k }] the windows, k their size from 0 to 1.
    function size(w, d, holes) {
      SIDES.forEach(([side], i) => {
        const k = walls[side], way = WAY[side], L = side === 'n' || side === 's' ? w : d, X = v => v * way, a = DOOR.w / 2, u = DOOR.from, s = new THREE.Shape();
        k.g.position.set(side === 'e' ? ox + w : ox, 0, side === 's' ? oz + d : oz);
        const [l, r] = way > 0 ? [0, L] : [-L, 0]; s.moveTo(l, 0);
        if (side === 's') { s.lineTo(-u - a, 0); s.lineTo(-u - a, DOOR.spring); s.absarc(-u, DOOR.spring, a, PI, 0, true); s.lineTo(-u + a, 0); }
        s.lineTo(r, 0); s.lineTo(r, TOP); s.lineTo(l, TOP); s.closePath();
        for (const h of holes) if (h.side === side && h.k > 0.02) { const sill = H.window.SIZE.sill; s.holes.push(new THREE.Path(H.window.hole(THREE, 0).getPoints(4).map(q => new THREE.Vector2(X(h.at) + q.x * PANE * h.k, (sill + (q.y - sill) * h.k) * PANE)))); }
        swap(k.plaster, lay(new THREE.ShapeGeometry(s, 18), (x, y) => [X(x) / paper.tile, y / paper.tile, clamp(X(x) / L, 0.004, 0.996), 1 - (i + clamp(1 - y / TOP, 0.012, 0.988)) / 4]));
        const lit = H.sculpt(THREE), plain = H.sculpt(THREE), run = (from, to, y, z, h, dp, color, q = lit) => { if (to - from > 0.03) q.box(X((from + to) / 2), y, z, to - from, h, dp, color); };
        for (const [from, to] of side === 's' ? [[0, u - a - 0.12], [u + a + 0.12, L]] : [[0, L]]) { run(from, to, 0.075, 0.03, 0.15, 0.06, 0xf6e2bd); run(from, to, 0.162, 0.022, 0.024, 0.045, 0xe2b57c); }
        run(0, L, TOP - 0.05, 0.03, 0.1, 0.06, 0xf6e2bd);
        // The wall's thickness, seen from above and where its neighbour is left out.
        const over = side === 'n' || side === 's' ? T : 0; run(-over, L + over, TOP + 0.025, -T / 2, 0.05, T, 0xfff3dc, plain); for (const x of [-over, L + over]) plain.box(X(x), TOP / 2, -T / 2, 0.02, TOP, T, 0xf3d9b0);
        swap(k.trim, join(THREE, [bake(lit.geometry()), plain.geometry()]));
      });
      const cx = ox + w / 2, cz = oz + d / 2, g = new THREE.PlaneGeometry(w, d); g.rotateX(-Q); g.translate(cx, 0, cz);
      swap(floor, lay(g, (x, y, z) => [(x - ox) / boards.tile, -(z - oz) / boards.tile, (x - ox) / w, 1 - (z - oz) / d]));
      const b = H.sculpt(THREE); b.box(cx, -0.12, cz, w + 2 * T, 0.23, d + 2 * T, 0xe6c08a); swap(base, bake(b.geometry()));
      const beams = H.sculpt(THREE), up = H.sculpt(THREE); up.add(new THREE.PlaneGeometry(w, d), 0xfff3dd, cx, TOP - 0.004, cz, { rx: Q });
      for (let z = 0.62; z < d - 0.2; z += 1.25) beams.box(cx, TOP - 0.075, oz + z, w, 0.13, 0.11, 0xf0cf9a);
      swap(roof, join(THREE, [bake(beams.geometry(), 0.16), up.geometry()]));
    }
    const whole = () => size(W, D, wins.map(k => ({ ...k, k: 1 })));

    // ---- the door, the mat before it, the cork board: always at the same end of the near wall ----
    const lit = H.sculpt(THREE), plain = H.sculpt(THREE); doorway(THREE, lit, plain, -DOOR.from, DOOR.w / 2, DOOR.spring, 0.12, ['#f3c98d', '#d99a55', '#b97a3c'], 1);
    walls.s.g.add(new THREE.Mesh(own(join(THREE, [bake(lit.geometry()), plain.geometry()])), flat));
    const cloth = H.sculpt(THREE); for (const [r, y, color] of [[1, 0.004, '#ffd9cb'], [0.8, 0.006, '#ffb9a4']]) { const c = new THREE.CircleGeometry(1, 30, 0, PI); c.scale(0.68 * r, 0.6 * r, 1); cloth.add(c, color, ox + DOOR.from, y, oz + D - 0.05, { rx: -Q }); }
    const mat = new THREE.Mesh(own(cloth.geometry()), flat); root.add(mat);
    const board = new THREE.Object3D(); board.userData = { w: BOARD.w, h: BOARD.h }; board.position.set(-BOARD.x, BOARD.y, 0.05); walls.s.g.add(board);
    {
      const s = H.sculpt(THREE), { w, h } = BOARD; s.box(0, 0, -0.024, w, h, 0.03, 0xe8bd85);
      for (const e of [-1, 1]) { s.box(0, e * (h / 2 + 0.03), -0.012, w + 0.13, 0.065, 0.055, 0xc98b4b); s.box(e * (w / 2 + 0.03), 0, -0.012, 0.065, h + 0.13, 0.055, 0xc98b4b); }
      const m = new THREE.Mesh(own(bake(s.geometry())), flat); m.name = 'cork'; board.add(m);
    }

    // ---- the view, painted, for a picture ----
    if (painted) for (const k of wins) {
      const s = H.sculpt(THREE), bar = H.sculpt(THREE), at = k.at * WAY[k.side], C = new THREE.Color(), high = new THREE.Color('#8fd0f2'), low = new THREE.Color('#eaf7f6'), sea = 1.45;
      s.add(new THREE.PlaneGeometry(WIN.w * 1.3, WIN.h * 1.15, 1, 24), null, at, WIN.sill + WIN.h / 2, -T, { paint: (x, y) => { const v = y + WIN.sill + WIN.h / 2; return v > sea ? C.copy(low).lerp(high, clamp((v - sea) / 1.4, 0, 1)) : v > 1 ? C.set('#54bfd6').lerp(low, clamp((v - 1) / 0.45, 0, 1) * 0.35) : C.set('#a9d06a'); } });
      const r = WIN.w / 2, spring = WIN.h - r, rim = z => arch(r, spring, z).map(([x, y, v]) => [x, y + WIN.sill, v]);
      bar.add(ribbon(THREE, rim(0.002), rim(-T)), 0xe8c897, at); bar.box(at, WIN.sill - 0.02, 0.02, WIN.w + 0.2, 0.05, 0.22, 0xe2b57c); bar.box(at, WIN.sill + WIN.h / 2, -T + 0.03, 0.035, WIN.h, 0.03, 0xfff3dc); bar.box(at, WIN.sill + spring, -T + 0.03, WIN.w, 0.035, 0.03, 0xfff3dc);
      walls[k.side].g.add(new THREE.Mesh(own(join(THREE, [s.geometry(), bake(bar.geometry())])), flat));
    }
    const under = H.blob(THREE, 1, 1); own(under.geometry); own(under.material); under.position.y = -0.25; under.renderOrder = -1; under.scale.set(W * 1.7, D * 1.7, 1); root.add(under);
    return { root, walls, board, mat, roof, under, dress, size, whole, W, D, wins, dispose() { for (const m of [floor, base, roof, ...Object.values(walls).flatMap(k => [k.plaster, k.trim])]) m.geometry.dispose(); } };
  }

  // ==================== what stands in it ====================
  // Models are made once a room, however many there are of each.
  function stock(THREE, own) {
    const made = new Map();
    function boxy(i) {
      const s = H.sculpt(THREE), tint = ['#e9a98a', '#f0cf8e', '#b9d8a0', '#a9d3df', '#c9bbe8', '#f0b7c0'][hash(i.key) % 6];
      if (i.kind === 'wall') s.box(0, 0, i.d / 2, i.w, i.h, i.d, tint); else { s.box(0, i.h / 2, 0, i.w, i.h, i.d, tint); if (i.kind === 'floor') s.box(0, i.h * 0.7, i.d / 2 + 0.006, i.w * 0.5, 0.05, 0.012, 0xfff3dc); }
      const m = s.mesh(); own(m.geometry); return m;
    }
    return key => {
      if (made.has(key)) return made.get(key); const i = itemOf(key); let o = null;
      if (i) { try { o = H.atelierThings && H.atelierThings.build ? H.atelierThings.build(THREE, key, { fine: true }) : null; } catch (e) { console.error('hall atelier thing error:', key, e); } if (!o) o = boxy(i); o.updateMatrixWorld(true); }
      made.set(key, o); return o;
    };
  }
  const seatsOf = models => key => { const o = models(key), s = o && o.userData.seats; return Array.isArray(s) && s.length ? s : null; };
  // Everything given as { object, matrix } in as few meshes as can be: one for each material, however many things share it.
  const NEEDS = { position: 3, normal: 3, uv: 2, color: 3 };
  function merge(THREE, list, own) {
    const lots = new Map(), n = new THREE.Matrix3(), v = new THREE.Vector3(), out = [];
    for (const { object, matrix } of list) object.traverse(o => {
      if (!o.isMesh || !o.visible) return; const at = new THREE.Matrix4().multiplyMatrices(matrix, o.matrixWorld);
      if (Array.isArray(o.material) || o.isInstancedMesh) { const c = o.clone(false); at.decompose(c.position, c.quaternion, c.scale); out.push(c); return; }
      const names = Object.keys(NEEDS).filter(k => o.geometry.attributes[k]), id = [o.material.uuid, names, o.renderOrder].join();
      if (!lots.has(id)) lots.set(id, { material: o.material, names, order: o.renderOrder, parts: [] }); lots.get(id).parts.push({ geo: o.geometry, at });
    });
    for (const { material, names, order, parts } of lots.values()) {
      const points = parts.reduce((k, p) => k + p.geo.attributes.position.count, 0), corners = parts.reduce((k, p) => k + (p.geo.index || p.geo.attributes.position).count, 0);
      const data = Object.fromEntries(names.map(k => [k, new Float32Array(points * NEEDS[k])])), index = new Uint32Array(corners); let base = 0, end = 0;
      for (const { geo, at } of parts) {
        const a = geo.attributes, count = a.position.count, turned = at.determinant() < 0; n.getNormalMatrix(at);
        for (let i = 0; i < count; i++) {
          const k = base + i; v.fromBufferAttribute(a.position, i).applyMatrix4(at).toArray(data.position, k * 3);
          if (a.normal) v.fromBufferAttribute(a.normal, i).applyMatrix3(n).normalize().toArray(data.normal, k * 3);
          if (a.uv) { data.uv[k * 2] = a.uv.getX(i); data.uv[k * 2 + 1] = a.uv.getY(i); }
          if (a.color) { data.color[k * 3] = a.color.getX(i); data.color[k * 3 + 1] = a.color.getY(i); data.color[k * 3 + 2] = a.color.getZ(i); }
        }
        const many = (geo.index || a.position).count; for (let i = 0; i < many; i++) { const j = turned ? i - 2 * (i % 3) + 2 : i; index[end++] = base + (geo.index ? geo.index.getX(j) : j); } base += count;
      }
      const g = own(new THREE.BufferGeometry()); for (const k of names) g.setAttribute(k, new THREE.BufferAttribute(data[k], NEEDS[k])); g.setIndex(new THREE.BufferAttribute(index, 1));
      const mesh = new THREE.Mesh(g, material); mesh.renderOrder = order; out.push(mesh);
    }
    return out;
  }
  // Puts a state's things into the shell. Tall ones go with the wall they stand against; tall ones in the middle are on their own.
  function fill(THREE, room, state, models, skip = -1, rolling = false) {
    const trash = [], own = x => { trash.push(x); return x; }, { w, d } = A.size(state.level), put = [], lots = { all: [], n: [], e: [], s: [], w: [] }, tall = [], loose = [], shades = [], of = [], UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1); let rugs = 0;
    const carried = new Map(), ride = new Map(), where = new Map();     // what stands on a table goes with it wherever it goes: the thing -> its table, the table -> its list
    if (H.atelierPlace) state.things.forEach((t, i) => { const it = itemOf(t.key); if (it && it.top && !t.wall && i !== skip) for (const n of H.atelierPlace.riders(state.things, i)) carried.set(n, i); });
    state.things.map((t, i) => [t, i]).sort((a, b) => carried.has(a[1]) - carried.has(b[1])).forEach(([t, i]) => {      // (where: the group a thing is in, and how it stands in there)
      const it = itemOf(t.key), object = models(t.key); if (!it || !object || i === skip) return;
      if (t.wall) { lots[t.wall].push({ object, matrix: new THREE.Matrix4().makeTranslation(t.u * WAY[t.wall], t.y, 0.002) }); return; }
      const p = place(state.level, t), b = boxOf(t), matrix = new THREE.Matrix4().compose(new THREE.Vector3(p.x, it.kind === 'rug' ? 0.003 + 0.004 * (rugs++ % 6) : highOf(state.things, i), p.z), new THREE.Quaternion().setFromAxisAngle(UP, p.ry), ONE);
      const table = ride.get(carried.get(i)); if (table) { table({ object, matrix }); return; }
      if (it.kind === 'floor') { shades.push([p.x, p.z, b.w * 1.45 + 0.12, b.d * 1.45 + 0.12]); of.push(null); }
      const gaps = { s: d - t.z - b.d / 2, e: w - t.x - b.w / 2, w: t.x - b.w / 2, n: t.z - b.d / 2 }, by = it.h > TALL ? ['s', 'e', 'w', 'n'].find(k => gaps[k] < HUG) : null;
      if (by) { const g = room.walls[by].g; g.updateMatrix(); if (it.kind === 'floor') of[of.length - 1] = g; const lay = k => lots[by].push({ object: k.object, matrix: g.matrix.clone().invert().multiply(k.matrix) }); lay({ object, matrix }); ride.set(i, lay); where.set(i, { parent: g, matrix: lots[by][lots[by].length - 1].matrix }); }
      else if (it.h > TALL) { const parts = [{ object, matrix }]; tall.push({ parts, x: p.x, z: p.z, w: b.w, d: b.d, h: it.h, bed: !!(it.lie || it.inside), hide: 0, mark: of.length - 1, front: it.seats ? [Math.sin(p.ry), Math.cos(p.ry)] : null }); ride.set(i, k => parts.push(k)); where.set(i, { k: tall[tall.length - 1], matrix }); }
      else if (rolling && it.rolls) loose.push({ key: t.key, x: p.x, z: p.z, r: it.rolls, mark: of.length - 1, group: new THREE.Group(), turn: p.ry, parts: [{ object, matrix: new THREE.Matrix4().makeTranslation(0, -it.rolls, 0) }] });
      else { lots.all.push({ object, matrix }); ride.set(i, k => lots.all.push(k)); where.set(i, { parent: room.root, matrix }); }
    });
    const hang = (parent, list) => { for (const m of merge(THREE, list, own)) { parent.add(m); put.push(m); } };
    hang(room.root, lots.all); for (const [side] of SIDES) hang(room.walls[side].g, lots[side]);
    for (const k of tall) { k.group = new THREE.Group(); of[k.mark] = k.group; room.root.add(k.group); put.push(k.group); hang(k.group, k.parts); }
    for (const k of loose) { k.group.position.set(k.x, k.r, k.z); k.group.rotation.y = k.turn; room.root.add(k.group); put.push(k.group); hang(k.group, k.parts); }
    // Their soft shadows, in one go; that of a thing which is left out just now is left out with it.
    let cast = () => {};
    if (shades.length) {
      const soft = H.blob(THREE, 1, 1), pos = [], uv = [], index = []; soft.geometry.dispose(); own(soft.material);
      shades.forEach(([x, z, a, b], i) => { for (const [k, l] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + k * a / 2, 0.028, z + l * b / 2); uv.push((k + 1) / 2, (1 - l) / 2); } index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
      const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); let seen = shades.map(() => true);
      const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      cast = () => {
        for (const k of loose) {
          const [, , a, b] = shades[k.mark], q = k.group.position; if (k.at && k.at.x === q.x && k.at.z === q.z) continue; k.at = { x: q.x, z: q.z };
          corner.forEach(([u, v], n) => { g.attributes.position.setXYZ(k.mark * 4 + n, q.x + u * a / 2, 0.028, q.z + v * b / 2); }); g.attributes.position.needsUpdate = true;
        }
        const on = of.map(o => !o || o.visible); if (on.every((v, i) => v === seen[i])) return; seen = on;
        on.forEach((v, i) => { for (let k = i * 6; k < i * 6 + 6; k++) g.index.array[k] = v ? index[k] : 0; }); g.index.needsUpdate = true;
      };
      const m = new THREE.Mesh(g, soft.material); m.renderOrder = 1; room.root.add(m); put.push(m);
    }
    for (const o of put) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    for (const q of where.values()) if (q.k) q.parent = q.k.group;
    return { tall, loose, hold: i => where.get(i) || null, cast: () => cast(), solid: put.filter(o => !o.renderOrder), clear() { for (const o of put) o.removeFromParent(); for (const x of trash) x.dispose(); } };
  }
  // Whoever sits in a tall chair is inside of its box, which always lies on the way then: seen from its front it hides nobody.
  const seatedIn = (k, eye, doll) => !!k.front && Math.abs(doll.x - k.x) < k.w / 2 && Math.abs(doll.z - k.z) < k.d / 2 && (eye.x - k.x) * k.front[0] + (eye.z - k.z) * k.front[1] > 0;
  // Whether a box on the floor, a little larger than it is, lies on the way from a to b.
  function between(k, a, b) {
    let t0 = 0, t1 = 1;
    for (const [o, v, h] of [[a.x - k.x, b.x - a.x, k.w / 2 + 0.2], [a.z - k.z, b.z - a.z, k.d / 2 + 0.2]]) {
      if (Math.abs(v) < 1e-6) { if (Math.abs(o) > h) return false; continue; }
      const m = (-h - o) / v, n = (h - o) / v; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
    }
    return t0 <= t1;
  }

  // ==================== the room one walks in ====================
  function build({ THREE, p, root, tools, reduced }) {
    let state = p.state, inside = null, lifted = null, growing = null;
    const own = tools.own, models = stock(THREE, own), room = shell(THREE, state.level, { own, first: tools.ownMat }, false);
    root.add(room.root); room.dress(state); room.whole();
    for (const w of p.walls) w.group = room.walls[w.side].g;
    for (const it of p.doors) {
      const w = it.wall, at = d => ({ x: w.x + w.r.x * it.u - w.f.x * d, z: w.z + w.r.z * it.u - w.f.z * d });
      it.door = { id: it.room.id, ...at(0), yaw: turnTo(w.yaw, 0), title: it.words || it.room.title, in: at(-T - 0.5), aside: at(-T - 0.5), reach: 0.72, berth: 0.8, get shown() { return !!w.group && w.group.visible; } };
    }
    function put(skip = -1) {
      if (inside) inside.clear(); if (lifted) { lifted.removeFromParent(); for (const m of lifted.children) m.geometry.dispose(); lifted = null; }
      inside = fill(THREE, room, state, models, skip, true); if (skip < 0) Object.assign(p, furnish(state, seatsOf(models), p.gift));
    }
    put();
    function setState(next) {
      const was = state; state = p.state = clean({ ...next, level: p.level });
      if (was.wall !== state.wall || was.floor !== state.floor) { room.dress(state); if (!growing) room.whole(); }
      put();
    }
    function lift(i) {
      const t = i == null ? null : state.things[i], o = t && models(t.key); if (!o) { if (lifted) put(); return null; }
      put(i); const q = place(state.level, t); lifted = new THREE.Group(); lifted.index = i; for (const m of merge(THREE, [{ object: o, matrix: new THREE.Matrix4() }], x => x)) lifted.add(m);
      lifted.position.set(q.x, q.y + highOf(state.things, i), q.z); lifted.rotation.y = q.ry; room.root.add(lifted); return lifted;
    }
    // Where something that belongs on thing i goes (js/hall-draw-room.js): { parent, matrix }, the same object as long as it stands there.
    const AS_IT_IS = new THREE.Matrix4(); function hold(i) { return lifted && lifted.index === i ? { parent: lifted, matrix: AS_IT_IS } : inside ? inside.hold(i) : null; }
    function thingAt(o, v) {
      let best = null; const soft = 0.03;
      state.things.forEach((t, index) => {
        const it = itemOf(t.key); if (!it) return; const q = place(state.level, t), b = boxOf(t), up = highOf(state.things, index); let x0 = q.x - b.w / 2, x1 = q.x + b.w / 2, y0 = up, y1 = up + Math.max(it.h, 0.03), z0 = q.z - b.d / 2, z1 = q.z + b.d / 2;
        if (t.wall) {
          if (!room.walls[t.wall].g.visible) return; y0 = t.y - it.h / 2; y1 = t.y + it.h / 2;
          if (t.wall === 'n') { x0 = q.x - it.w / 2; x1 = q.x + it.w / 2; z0 = q.z; z1 = q.z + it.d; } else { const far = q.x + (t.wall === 'w' ? it.d : -it.d); x0 = Math.min(q.x, far); x1 = Math.max(q.x, far); z0 = q.z - it.w / 2; z1 = q.z + it.w / 2; }
        }
        let t0 = 0, t1 = Infinity; for (const [a, d, lo, hi] of [[o.x, v.x, x0 - soft, x1 + soft], [o.y, v.y, y0, y1], [o.z, v.z, z0 - soft, z1 + soft]]) { const m = (lo - a) / d, n = (hi - a) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        if (t0 <= t1 && t0 > 0.05 && (!best || t0 < best.t)) best = { index, t: t0 };
      });
      return best;
    }

    function covers(caster, far) {
      const was = caster.far; caster.far = far; try { return !!inside && inside.solid.some(o => o.visible && o.parent && o.parent.visible && caster.intersectObject(o, true).length > 0); } finally { caster.far = was; }
    }

    // ---- growing ----
    // Each window glides from the nearest one its wall had before; one that is new opens like a flower.
    function grow(level) {
      const a = A.size(level); if (reduced || (a.w >= room.W && a.d >= room.D)) return;
      const before = WIN ? a.windows.map(([side, at]) => ({ side, at: at * (side === 'n' ? a.w : a.d) })) : [];
      const pairs = room.wins.map(k => { const near = before.filter(b => b.side === k.side && !b.used).sort((x, y) => Math.abs(x.at - k.at) - Math.abs(y.at - k.at))[0]; if (near) near.used = true; return { ...k, from: near ? near.at : null }; });
      growing = { t: -0.7, a, pairs }; step(0);                // the camera draws back first
    }
    function step(dt) {
      const g = growing; g.t += dt; const k = clamp(g.t / GROW, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2, d = lerp(g.a.d, room.D, e);
      const holes = g.pairs.map(q => ({ side: q.side, at: q.from == null ? q.at : lerp(q.from, q.at, e), k: q.from == null ? smooth((k - 0.7) / 0.3) : 1 }));
      room.size(lerp(g.a.w, room.W, e), d, holes); for (const [side] of SIDES) room.walls[side].g.updateMatrix(); room.mat.position.z = d - room.D; room.mat.updateMatrix();
      p.windows.forEach((it, i) => { if (!it.pane) return; const h = holes[i], s = PANE * Math.max(0.001, h.k); it.pane.visible = h.k > 0.02; it.pane.scale.set(s, s, PANE); it.pane.position.set(h.at * WAY[h.side], H.window.SIZE.sill * PANE * (1 - h.k), 0); it.pane.updateMatrix(); });
      if (k >= 1) growing = null;
    }
    function open(eye, doll, dt = 0) {
      room.roof.visible = eye.y < TOP - 0.16; room.under.visible = eye.y > 0.4;
      for (const k of inside.tall) {
        // (Not the bed I lie in: without it I would float in the air.)
        const mine = k.bed && doll && doll.bed && Math.abs(doll.bed.x - k.x) < k.w / 2 && Math.abs(doll.bed.z - k.z) < k.d / 2, way = doll && !mine && eye.y < k.h + 1.4 && between(k, eye, doll) && !seatedIn(k, eye, doll); k.hide = way ? 0.3 : Math.max(0, k.hide - dt); k.group.visible = !k.hide;
      }
      inside.cast();
    }

    return {
      ready: Promise.resolve(), board: room.board, tilt: 0.27, setState, grow, lift, hold, thingAt, covers, open, get state() { return state; }, get loose() { return inside ? inside.loose : []; }, get busy() { return !!growing; },
      within: (x, z, f, d) => d, furnish() {}, showPlots() {}, update(dt) { if (growing) step(Math.min(dt || 0, 0.05)); },
      dispose() { if (inside) { inside.clear(); inside = null; } room.dispose(); },
    };
  }

  // ==================== a picture of it ====================
  function still(THREE, given) {
    const state = clean(given), trash = [], own = x => { trash.push(x); return x; }, models = stock(THREE, own), room = shell(THREE, state.level, { own, first: (_, m) => own(m) }, !!WIN);
    room.dress(state); room.whole(); const inside = fill(THREE, room, state, models), faces = facesOf(room.W, room.D);
    function open(eye) { for (const w of faces) room.walls[w.side].g.visible = (w.x - eye.x) * w.f.x + (w.z - eye.z) * w.f.z > 0.25; room.roof.visible = eye.y < TOP - 0.16; inside.cast(); }
    return { root: room.root, open, dispose() { inside.clear(); room.dispose(); room.root.removeFromParent(); for (const x of trash) { x.dispose(); if (x.isCanvasTexture) x.image.width = x.image.height = 0; } } };
  }

  // ==================== the ways in ====================
  // In the garden's first zone, on its left side: the first house of the lane (LANE.mine, js/hall-garden-plan.js), its door
  // toward whoever comes along the path from the middle.
  const TREE = (H.gardenPlan && H.gardenPlan.LANE && H.gardenPlan.LANE.mine) || { x: -5.3, z: 6.15, r: 0.92, yaw: 0 };
  function tree(rooms, zone) {
    const home = zone === 1 && rooms.find(r => r.kind === 'atelier' && r.mine); if (!home) return null;
    const { x, z, r, yaw, stand } = TREE, d = r - 0.06; return { x, z, r, yaw, room: home, door: { id: home.id, x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d, yaw, stand, title: home.title, in: { x, z }, aside: { x, z }, reach: 0.78, berth: 0.86, shown: true } };
  }
  function growTree({ THREE, tools, at, title }) {
    const g = new THREE.Group(), { lit, plain, mesh } = tools.pair(), r = H.util.rng(41), BARK = 0xb98254, PALE = 0xc99263, DARK = 0x97663c;
    // The trunk, thick at the foot, its roots and its three branches.
    lit.lathe([[1.16, -0.05], [1.0, 0.12], [0.88, 0.5], [0.8, 1.2], [0.72, 1.9], [0.7, 2.5], [0.84, 3.05]], BARK, 0, 0, 0, { seg: 30, paint: (x, y, z) => { const t = Math.atan2(z, x); return Math.sin(t * 11 + Math.sin(y * 2.4) * 1.1) > 0.35 ? PALE : Math.sin(t * 17 + y) > 0.82 ? DARK : BARK; } });
    for (const t of [0.35, -0.35, -1.1, -1.9, -2.7, 2.8]) { const c = Math.cos(t), s = Math.sin(t); lit.tube([[c * 0.72, 0.42, s * 0.72], [c * 1.02, 0.12, s * 1.02], [c * 1.42, -0.03, s * 1.42]], 0.15, t > 0 ? BARK : PALE, { seg: 8, along: 8 }); }
    for (const [x, y, z, a, b] of [[-0.55, 2.55, 0.1, -1.5, 3.5], [0.6, 2.6, -0.05, 1.55, 3.6], [0.05, 2.7, -0.5, 0.2, 3.9]]) lit.tube([[x * 0.6, y, z], [(x + a) / 2, (y + b) / 2 - 0.08, z * 1.4], [a, b, z * 2]], 0.17, BARK, { seg: 8, along: 7 });
    // The crown: puffs of three greens, with white and rosy blossom here and there.
    const puffs = [[0, 4.55, 0, 1.25], [-1.35, 3.95, 0.15, 1.0], [1.4, 4.0, 0.05, 1.0], [-0.55, 4.0, 0.85, 0.95], [0.75, 3.95, 0.8, 0.92], [0.1, 4.05, -1.0, 1.05], [-1.1, 4.7, -0.5, 0.85], [1.0, 4.75, -0.35, 0.86], [0, 5.35, -0.05, 0.85], [-1.95, 3.55, -0.1, 0.62], [2.0, 3.6, -0.1, 0.62]];
    puffs.forEach(([x, y, z, q], i) => lit.ball(x, y, z, q, q * 0.84, q, [0x8cc556, 0x9dd064, 0x7dba4c][i % 3], { seg: 18 }));
    for (let i = 0; i < 46; i++) { const [x, y, z, q] = puffs[i % puffs.length], t = r() * TAU, u = -0.35 + r() * 1.2, c = Math.cos(u) * q * 1.01; plain.add(tools.BEAD.clone(), i % 3 ? 0xfffaf0 : 0xffd3da, x + Math.cos(t) * c, y + Math.sin(u) * q * 0.85, z + Math.sin(t) * c, { scale: [0.075, 0.06, 0.075] }); }
    // The little door: a rim of pale wood, planks, a round window with a warm light in it, a brass knob, a step, a lantern.
    const a = 0.46, spring = 0.86, z = 0.93, slab = (q, y, color, d) => lit.add(plank(THREE, q, spring, 0.07), color, 0, y, d);
    lit.box(0, 0.6, z - 0.16, 1.02, 1.2, 0.3, BARK); lit.ball(0, 1.18, z - 0.2, 0.52, 0.34, 0.24, BARK, { seg: 14 });
    slab(a + 0.11, 0, 0xf6dcae, z - 0.03); slab(a, 0.02, 0xef9a78, z + 0.01); for (const x of [-0.23, 0, 0.23]) lit.box(x, 0.56, z + 0.083, 0.018, 1.06, 0.008, 0xcf7a59);
    lit.cyl(0, 0.98, z + 0.09, 0.155, 0.155, 0.03, 0xf6dcae, { rx: Q, seg: 22 }); plain.cyl(0, 0.98, z + 0.108, 0.115, 0.115, 0.012, 0xffe28a, { rx: Q, seg: 22 });
    lit.box(0, 0.98, z + 0.118, 0.022, 0.23, 0.012, 0xf6dcae); lit.box(0, 0.98, z + 0.118, 0.23, 0.022, 0.012, 0xf6dcae); lit.ball(0.32, 0.58, z + 0.115, 0.036, 0.036, 0.036, 0xffcf5a, { seg: 10 });
    lit.cyl(0, 0.03, z + 0.32, 0.6, 0.66, 0.07, 0xf0dcbb, { seg: 26, scale: [1, 1, 0.62] });
    lit.tube([[0.66, 1.42, z - 0.12], [0.86, 1.52, z + 0.1], [0.9, 1.4, z + 0.18]], 0.018, 0x8a5a34, { seg: 6, along: 8 }); plain.ball(0.9, 1.27, z + 0.18, 0.085, 0.1, 0.085, 0xfff0b0, { seg: 12 });
    lit.cone(0.9, 1.4, z + 0.18, 0.1, 0.08, 0xd99a55, { seg: 12 }); lit.cyl(0.9, 1.165, z + 0.18, 0.06, 0.07, 0.03, 0xd99a55, { seg: 12 });
    // Toadstools and a few flowers at its foot.
    for (const [x, y, k] of [[-0.86, 0.98, 1], [-1.04, 0.82, 0.7], [1.02, 0.7, 0.8]]) { lit.cyl(x, 0.07 * k, y, 0.035 * k, 0.045 * k, 0.15 * k, 0xfff3dc, { seg: 9 }); lit.ball(x, 0.15 * k, y, 0.1 * k, 0.065 * k, 0.1 * k, 0xf08a74, { seg: 12 }); }
    for (const [x, y] of [[0.84, 1.08], [1.2, 0.4], [-1.22, 0.45], [-0.66, 1.24]]) tools.daisy(lit, x, 0.13, y, 0.055, x * 5);
    // What shines in the evening: the two things of light in it, known by their colours and by where they are.
    const LAMPS = [[0, 0.98, z + 0.108, 0xffe28a], [0.9, 1.27, z + 0.18, 0xfff0b0]], light = { value: 0 }, veil = { value: new THREE.Vector3(1, 1, 1) };
    const body = mesh(), DOTS = 'float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); } float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }';
    // Whoever goes past it has the camera beside the trunk: what is right before that dissolves, the lantern above all. (The lane's signs do the same.)
    if (body) {
      const p = body.geometry.attributes.position, c = body.geometry.attributes.color, C = new THREE.Color(), shine = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) for (const [x, y, d, hex] of LAMPS) if (Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - d) < 0.13 && C.fromBufferAttribute(c, i).getHex() === hex) shine[i] = 1;
      body.geometry.setAttribute('shine', new THREE.BufferAttribute(shine, 1));
      const near = body.material.clone(); near.customProgramCacheKey = () => 'atelier tree';
      near.onBeforeCompile = s => {
        s.uniforms.light = light; s.uniforms.veil = veil;
        s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float shine; uniform float light; varying float glow; varying float off;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\noff = -mvPosition.z; glow = shine * smoothstep(0., .35, light);');
        s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float off; varying float glow; uniform vec3 veil;\n${DOTS}\nvoid main() { if (dots(gl_FragCoord.xy) < 1. - smoothstep(1.4, 2.2, off)) discard;`)
          .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\nif (glow > 0.) { vec3 v = vec3(1., .82, .46) / veil; v /= max(1., max(v.r, max(v.g, v.b))); gl_FragColor.rgb = mix(gl_FragColor.rgb, v, glow); }');
      };
      body.material = tools.ownMat ? tools.ownMat('atelier tree', near) : near; g.add(body);
    }
    // Its name over the door.
    const c = H.util.canvas(384, 112), q = c.getContext('2d'), map = tools.own(tools.texture(c)); let gone = false; map.addEventListener('dispose', () => { gone = true; });
    const card = (x, y, w, h, k) => { q.beginPath(); q.moveTo(x + k, y); for (const [x1, y1, x2, y2] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) q.arcTo(x1, y1, x2, y2, k); q.closePath(); };
    const draw = () => {
      if (gone) return; q.clearRect(0, 0, 384, 112); q.fillStyle = '#c98b4b'; card(6, 10, 372, 98, 36); q.fill(); q.fillStyle = '#fffaf0'; card(6, 4, 372, 94, 36); q.fill();
      q.strokeStyle = '#f3c98d'; q.lineWidth = 3.5; q.setLineDash([9, 8]); card(16, 13, 352, 76, 27); q.stroke(); q.setLineDash([]); q.fillStyle = '#5a3f30'; q.textAlign = 'center'; q.textBaseline = 'middle';
      for (let s = 50; s > 20; s -= 2) { q.font = `400 ${s}px ${H.FONT || 'sans-serif'}`; if (q.measureText(title).width <= 316) break; } q.fillText(title, 192, 53); map.needsUpdate = true;
    };
    draw(); (H.fontReady ? H.fontReady(title) : Promise.resolve()).then(draw, draw);
    const sign = new THREE.Mesh(tools.own(new THREE.PlaneGeometry(1.16, 0.34)), tools.own(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))); sign.position.set(0, 1.72, z + 0.03); sign.rotation.x = -0.06; sign.renderOrder = 2; sign.userData.unseen = true; g.add(sign);          // (unseen on a photo: js/hall-world.js)
    const soft = new THREE.Mesh(tools.quad, tools.shadowMat); soft.rotation.x = -Q; soft.position.y = 0.02; soft.scale.set(5.2, 4.6, 1); soft.renderOrder = 1; g.add(soft);
    g.position.set(at.x, 0, at.z); g.rotation.y = at.yaw || 0;
    g.userData.lit = (k, over) => { light.value = Math.min(1, Math.max(0, Number(k) || 0)); veil.value.set(...[0, 1, 2].map(n => Math.min(1, Math.max(0.2, over && over[n] > 0 ? over[n] : 1)))); };
    g.userData.lamps = () => { const c = Math.cos(at.yaw || 0), s = Math.sin(at.yaw || 0); return LAMPS.map(([x, y, d], i) => ({ x: at.x + x * c + (d + 0.03) * s, y, z: at.z - x * s + (d + 0.03) * c, r: i ? 0.42 : 0.28, color: 0xffc766, late: 0 })); };
    return g;
  }
  // A board with a round top, standing on y = 0.
  function plank(THREE, a, spring, thick) {
    const s = new THREE.Shape(arch(a, spring, 0, 16).map(k => new THREE.Vector2(k[0], k[1]))); return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1 });
  }

})(window.Hall);
