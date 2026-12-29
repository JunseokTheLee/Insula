// Hall.giftbox — the present box in an artist's own room (2026-12-25), and a
// smaller one by the door of an atelier (2026-12-26): what is put into it is
// for that artist, or for whoever the atelier belongs to. Needs hall-core.js, hall-items.js,
// common.js (tr); used by js/hall.js, by js/hall-world.js for R and TALL, and by js/hall-stay.js for its shapes.
//
//   const box = Hall.giftbox.create({ THREE, world, settings, reduced })
//   box.enter(room)      after world.openRoom: puts it up in a room of kind 'artist' or 'atelier' that has a place
//                        for it (world.gift), and nothing anywhere else or while presents are switched off
//   box.leave()          before the room is changed
//   box.on               true while there is one in this room
//   box.stand            { x, z, yaw }: where to stand to use it (null without a box)
//   box.view             the way the camera has to look (world.turnTo) for the box to be seen beside my doll, not
//                        behind it, while that stands there (null without a box)
//   box.at               { x, y, z }: its middle, on the floor (null without a box)
//   box.near(x, z)       whether somebody there can reach it
//   box.tap(hit)         whether world.onTap's hit was on the box
//   box.drop(key, from)  a present goes into it: the lid opens, the thing falls in, it closes.
//                        from: { x, z } whoever gives it; without, it comes from box.stand.
//                        It lands Hall.giftbox.LANDS seconds later: the moment for a sound
//   box.update(dt) · box.lively    true while something moves on it
//
// Where it stands is part of the room's ground plan (besideWords in
// js/hall-world.js, giftSpot in js/hall-atelier-room.js), so that everybody,
// the cats too, walks round the same box. It is put there only while the site
// option hallGiftEnabled is on, in an atelier atelierGifts as well. When the
// walls of an atelier move apart it is there again once they have stopped.
//
// HOW IT IS DRAWN. Two draw calls while nothing moves: all of the wood and the
// box in one piece, and one picture with the soft shadow and the words. While
// something moves the stand, the box and its lid are apart. The present on
// its way and the hearts and ribbons flying out come on top for a moment. All
// of it is made once and moves from room to room.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, forward } = H.util;
  const R = 0.40, TALL = 0.95;             // metres: what bodies keep clear of, and how high it is
  const REACH = 1.35;                      // from how far away one can use it
  const STAND = 0.36, BOX = 0.31;          // heights: of the wooden stand, of the box without its lid
  const LANDS = 0.95, WHOLE = 1.75;        // s until a present is in the box, and until all is quiet again
  const REST = [4.5, 8];                   // s between two little shakes
  const CREAM = 0xfff6e2, CORAL = 0xff9b82, DEEP = 0xe57a60, PINK = 0xffd3c8, INSIDE = 0xe9b79a;
  const HONEY = 0xe0a45c, PALE = 0xf0c484, BARK = 0xb57845;
  H.giftbox = { create, R, TALL, LANDS, shapes: { body, lid, heart, BOX, LID: 0.52 }, parcel };

  // ==================== the shapes ====================
  // Everything looks toward +z here; the group is turned to face the room.
  // Something flat with round corners and soft edges, standing on y 0; hole: how thick its walls are, if it has any.
  function slab(THREE, w, d, h, r, soft, hole = 0) {
    const line = (s, a, b, q) => { s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.absarc(a - q, -b + q, q, -TAU / 4, 0, false); s.lineTo(a, b - q); s.absarc(a - q, b - q, q, 0, TAU / 4, false); s.lineTo(-a + q, b); s.absarc(-a + q, b - q, q, TAU / 4, TAU / 2, false); s.lineTo(-a, -b + q); s.absarc(-a + q, -b + q, q, TAU / 2, TAU * 0.75, false); return s; };
    const a = w / 2 - soft, b = d / 2 - soft, s = line(new THREE.Shape(), a, b, r);
    if (hole) s.holes.push(line(new THREE.Path(), a + soft - hole, b + soft - hole, Math.max(0.01, r - hole + soft)));
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-TAU / 4); g.translate(0, soft, 0); return g;
  }
  function heart(THREE, q) {
    const s = new THREE.Shape();
    for (let i = 0; i <= 24; i++) { const t = i / 24 * TAU, x = Math.sin(t) ** 3 * q, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 16 * q; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
    return s;
  }
  const W = 0.46, LID = 0.52, BAND = 0.085;        // the box, its lid and the ribbon round both
  const BOARD = { w: 0.74, h: 0.33, d: 0.034, y: 0.195, z: 0.418, lean: -0.12 };

  function stand(THREE) {
    const s = H.sculpt(THREE), B = BOARD;
    // A round block of honey-coloured wood, a little wider at its foot, with the rings of the years on top.
    s.lathe([[0.001, 0], [0.375, 0], [0.385, 0.014], [0.385, 0.05], [0.366, 0.066], [0.356, STAND - 0.075], [0.374, STAND - 0.06], [0.38, STAND - 0.045], [0.38, STAND - 0.014], [0.366, STAND], [0.001, STAND]], null, 0, 0, 0,
      { seg: 40, paint: (x, y) => (y < 0.055 ? BARK : y > STAND - 0.068 ? PALE : HONEY) });
    s.ring(0, STAND, 0, 0.345, 0.004, HONEY, { tube: 4, seg: 40 });
    // The board with the words leans on its front; two pegs hold it.
    const back = slab(THREE, B.w, B.h, B.d, 0.1, 0.012); back.rotateX(TAU / 4); back.translate(0, 0, -B.d / 2);
    s.add(back, PALE, 0, B.y, B.z, { rx: B.lean });
    for (const e of [-1, 1]) s.cyl(e * 0.2, 0.085, 0.375, 0.022, 0.022, 0.09, BARK, { seg: 10, rx: TAU / 4 });
    return s.mesh();
  }
  function body(THREE) {
    const s = H.sculpt(THREE), z = W / 2;
    s.add(slab(THREE, W, W, BOX, 0.055, 0.014, 0.03), CREAM);
    s.add(new THREE.PlaneGeometry(W - 0.05, W - 0.05), INSIDE, 0, 0.05, 0, { rx: -TAU / 4 });
    // The ribbon round it, and hearts dotted over the paper.
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4, put = (geo, color, u, y, out, o) => s.add(geo, color, Math.cos(a) * u + Math.sin(a) * (z + out), y, -Math.sin(a) * u + Math.cos(a) * (z + out), { ry: a, ...o });
      put(new THREE.BoxGeometry(BAND, BOX - 0.004, 0.012), CORAL, 0, BOX / 2, 0.001);
      for (const [u, y] of [[-0.135, 0.075], [0.135, 0.075], [-0.135, 0.215], [0.135, 0.215]]) put(new THREE.ShapeGeometry(heart(THREE, 0.026), 1), PINK, u, y, 0.0015);
    }
    return s.mesh();
  }
  // Its origin is the hinge, the back edge of its underside.
  function lid(THREE) {
    const s = H.sculpt(THREE), c = LID / 2, top = 0.082, bow = (x, y, z, a, b, d, color, o) => s.ball(x, y, c + z, a, b, d, color, { seg: 18, ...o });
    s.add(slab(THREE, LID, LID, top, 0.065, 0.016), 0xffe9cf, 0, 0, c);
    s.box(0, top / 2 + 0.002, c, BAND, top + 0.008, LID + 0.008, CORAL); s.box(0, top / 2 + 0.002, c, LID + 0.008, top + 0.008, BAND, CORAL);
    // The bow: two plump loops with a dent in each, two tails and the knot.
    for (const e of [-1, 1]) {
      bow(e * 0.115, top + 0.066, 0, 0.115, 0.066, 0.058, CORAL, { rz: e * 0.42 }); bow(e * 0.128, top + 0.072, 0.034, 0.066, 0.034, 0.032, DEEP, { rz: e * 0.42 });
      s.box(e * 0.1, top + 0.014, c + 0.105, 0.062, 0.016, 0.19, CORAL, { ry: e * 0.72, rx: 0.06 });
    }
    bow(0, top + 0.05, 0.012, 0.05, 0.046, 0.052, DEEP);
    return s.mesh();
  }

  // ---------- the shadow and the words ----------
  const PX = { w: 1024, words: 448, h: 704 };       // the picture: the words above, the shadow in a corner below
  function paint(c, text) {
    const g = c.getContext('2d'), w = PX.w, h = PX.words; g.clearRect(0, 0, c.width, c.height);
    const panel = (x, r) => { const K = w - x * 2, L = h - x * 2; g.beginPath(); g.moveTo(x + r, x); g.arcTo(x + K, x, x + K, x + L, r); g.arcTo(x + K, x + L, x, x + L, r); g.arcTo(x, x + L, x, x, r); g.arcTo(x, x, x + K, x, r); g.closePath(); };
    g.fillStyle = '#fffaf0'; panel(6, 112); g.fill(); g.strokeStyle = '#f0a893'; g.lineWidth = 7; g.setLineDash([22, 17]); panel(30, 90); g.stroke(); g.setLineDash([]);
    // Both lines as large as they go together.
    const lines = text.split('\n'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3f30';
    let px = lines.length > 1 ? 160 : 190; for (; px > 60; px -= 4) { g.font = `400 ${px}px ${H.FONT}`; if (lines.every(t => g.measureText(t).width <= w - 150)) break; }
    lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + 6 + (i - (lines.length - 1) / 2) * px * 1.1));
    const m = PX.words + 128, k = g.createRadialGradient(128, m, 2, 128, m, 126); k.addColorStop(0, 'rgba(72,35,8,.62)'); k.addColorStop(1, 'rgba(72,35,8,0)'); g.fillStyle = k; g.fillRect(0, PX.words, 256, 256);
  }
  function decals(THREE) {
    const c = H.util.canvas(PX.w, PX.h), map = new THREE.CanvasTexture(c), B = BOARD, pos = [], uv = []; let text = tr('hallGiftBox');
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const quad = (points, x, y, w, h) => { pos.push(...points.flat()); const a = x / PX.w, b = (x + w) / PX.w, t = 1 - y / PX.h, l = 1 - (y + h) / PX.h; uv.push(a, l, b, l, b, t, a, t); };
    const q = 0.62; quad([[-q, 0.011, q], [q, 0.011, q], [q, 0.011, -q], [-q, 0.011, -q]], 0, PX.words, 256, 256);
    const a = B.w / 2 - 0.028, b = B.h / 2 - 0.028, on = (x, y) => { const out = B.d / 2 + 0.002; return [x, B.y + y * Math.cos(B.lean) - out * Math.sin(B.lean), B.z + y * Math.sin(B.lean) + out * Math.cos(B.lean)]; };
    quad([on(-a, -b), on(a, -b), on(a, b), on(-a, b)], 0, 0, PX.w, PX.words);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); mesh.renderOrder = 1;
    // Text on a canvas is drawn once: now with what is there, and again when the round letters have come.
    const draw = () => { paint(c, text); map.needsUpdate = true; };
    draw(); H.fontReady(text).then(draw); if (document.fonts) document.fonts.load('20px Jua', text + tr('atelierGiftBox')).then(draw, () => {});
    mesh.words = t => { if (t === text) return; text = t; draw(); H.fontReady(t).then(draw); };
    return mesh;
  }
  // The meshes with where they stand, as one: they share their material.
  function joined(THREE, parts) {
    const g = new THREE.BufferGeometry(), index = []; let base = 0;
    for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap(([m, ...at]) => Array.from(m.geometry.attributes[name].array, (v, i) => (name === 'position' ? v + at[i % 3] : v))), 3));
    for (const [m] of parts) { for (const i of m.geometry.index.array) index.push(base + i); base += m.geometry.attributes.position.count; }
    g.setIndex(index); return new THREE.Mesh(g, parts[0][0].material);
  }

  // The same box closed, in one piece and without its stand: what furniture is handed over in, for nobody carries a sofa
  // (js/hall-actors.js). Its middle is where the hands are.
  function parcel(THREE, size = 0.78) {
    const m = joined(THREE, [[body(THREE), 0, 0, 0], [lid(THREE), 0, BOX, -LID / 2]]); m.geometry.translate(0, -0.2, 0); m.geometry.scale(size, size, size); return m;
  }
  const furniture = key => !!window.atelierItem && !!window.atelierItem(key) && !window.hallItem(key);

  // ==================== in the room ====================
  function create({ THREE, world, settings, reduced }) {
    const root = new THREE.Group(), moving = new THREE.Group(), hinge = new THREE.Group();
    let built = false, spot = null, bits = null, wood = null, whole = null, words = null, k0 = 1;      // whole: all of it in one piece, while nothing moves; k0: how large it is in this room
    let shake = 0, wait = REST[0];                  // how far into a little shake (0: none), and until the next one
    let now = null; const queue = [];               // the present on its way, { key, from, t, model, … }, and those after it

    function build() {
      built = true; moving.position.y = STAND; hinge.position.set(0, BOX, -LID / 2);
      const top = lid(THREE), box = body(THREE); wood = stand(THREE); whole = joined(THREE, [[wood, 0, 0, 0], [box, 0, STAND, 0], [top, 0, STAND + BOX, -LID / 2]]);
      hinge.add(top); moving.add(box, hinge); words = decals(THREE); root.add(wood, moving, whole, words); quiet(true);
    }
    function quiet(on) { whole.visible = on; wood.visible = moving.visible = !on; }
    function enter(room) {
      leave(); if (!room || !['artist', 'atelier'].includes(room.kind) || !H.presents(settings) || world.room !== room || !world.gift) return;
      if (!built) build(); words.words(tr(room.kind === 'atelier' ? 'atelierGiftBox' : 'hallGiftBox')); put(); wait = REST[0]; world.scene.add(root);
    }
    function put() { spot = world.gift; k0 = spot.size || 1; root.position.set(spot.x, 0, spot.z); root.rotation.y = spot.yaw + Math.PI; root.scale.setScalar(k0); pose(0, 0); quiet(true); }
    function leave() { queue.length = 0; finish(); shake = 0; spot = null; root.removeFromParent(); }

    function near(x, z) {
      if (!spot) return false; const f = forward(spot.yaw), dx = x - spot.x, dz = z - spot.z;
      return Math.hypot(dx, dz) < (spot.reach || REACH) && (spot.low || dx * f.x + dz * f.z > -0.3);          // (not from behind a free-standing wall; an atelier has none)
    }
    const tap = hit => !!spot && !!hit && hit.kind === 'gift';

    // ---------- a present ----------
    function drop(key, from = null) { if (!spot || queue.length > 4) return; queue.push({ key, from: from || spot.stand }); if (!now) next(); }
    function next() {
      const p = queue.shift(); if (!p) return;
      now = { ...p, t: 0, model: null, burst: false }; shake = 0;
      const model = p.key === 'fruit' ? H.fruits && H.fruits.model(THREE) : p.key === 'photo' ? H.photoBook && H.photoBook.model(THREE) : furniture(p.key) ? parcel(THREE) : H.items && H.items.build(THREE, p.key); if (!model) return;            // an item this page does not know yet: the lid opens all the same
      // Hats, glasses and snacks are built round very different points: its own middle counts here, and one size for all.
      const size = new THREE.Box3().setFromObject(model), mid = size.getCenter(new THREE.Vector3()), big = size.getSize(new THREE.Vector3());
      model.position.sub(mid); now.size = Math.min(1.5, 0.32 * k0 / Math.max(0.05, big.x, big.y, big.z));
      now.model = new THREE.Group(); now.model.add(model); now.model.scale.setScalar(1e-3); world.scene.add(now.model);
    }
    function finish() { if (now && now.model) H.dispose(now.model); now = null; if (bits) for (const b of bits) b.visible = false; if (built) pose(0, 0); }

    // open: 0 … 1, how far the lid is up. lean: of the whole box, in radians.
    function pose(open, lean, squash = 0) {
      moving.rotation.z = lean; moving.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
      hinge.rotation.x = -open * 1.25; hinge.position.y = BOX + 0.02 * open;
    }

    // ---------- hearts and ribbons ----------
    const N = 9, M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    function burst() {
      if (!bits) {
        const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ribbon = new THREE.PlaneGeometry(0.03, 0.12, 1, 6), at = ribbon.attributes.position, k = new THREE.Color();
        for (let i = 0; i < at.count; i++) at.setZ(i, 0.018 * Math.sin(at.getY(i) / 0.12 * TAU * 0.8));
        bits = [[new THREE.ShapeGeometry(heart(THREE, 0.042), 1), [0xff8f9c, 0xffb3a0, 0xffd0c6]], [ribbon, [CORAL, 0xffd97a, 0xb9e2bf]]].map(([geo, colors]) => {
          const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; for (let i = 0; i < N; i++) mesh.setColorAt(i, k.setHex(colors[i % 3])); root.add(mesh); return mesh;
        });
      }
      now.fly = bits.map((_, j) => Array.from({ length: N }, (_, i) => { const a = (i + Math.random() * 0.7 + j * 0.5) / N * TAU; return { a, out: 0.35 + Math.random() * 0.45, up: 1.5 + Math.random() * 0.9, turn: Math.random() * TAU, spin: (Math.random() - 0.5) * 9, size: 0.75 + Math.random() * 0.5 }; }));
      for (const b of bits) b.visible = true;
    }
    function scatter(t, whole) {
      bits.forEach((mesh, j) => {
        now.fly[j].forEach((k, i) => {
          P.set(Math.cos(k.a) * (0.2 + k.out * t), STAND + BOX + 0.06 + k.up * t - 2.3 * t * t, Math.sin(k.a) * (0.2 + k.out * t));
          Q.setFromEuler(E.set(j ? k.turn + k.spin * t : 0.25 * Math.sin(k.turn + k.spin * t), k.turn * (j ? 1 : 0.12) + k.spin * t * 0.4, 0.4 * Math.sin(k.turn + k.spin * t)));
          mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(1e-4, k.size * smooth(t / 0.08) * (1 - smooth((t - whole * 0.6) / (whole * 0.4)))))));
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    }

    // ---------- every picture ----------
    function update(dt) {
      if (!spot) return;
      // An atelier that has grown is built anew, and the box with it; on the way there the walls would leave it outside.
      if (world.gift !== spot) { if (!world.gift) return; queue.length = 0; finish(); shake = 0; put(); }
      root.visible = !(world.atelier && world.atelier.busy); live(dt); quiet(!now && !shake);
    }
    function live(dt) {
      if (now) { present(dt); return; }
      if (reduced) return;
      if (!shake) { wait -= dt; if (wait > 0) return; wait = lerp(...REST, Math.random()); shake = 1e-4; }
      shake += dt; const t = shake / 0.75; if (t >= 1) { shake = 0; pose(0, 0); return; }
      // As if there were something inside: it rocks to and fro and the lid clatters.
      const fade = Math.sin(Math.PI * t); pose(0.045 * Math.abs(Math.sin(t * TAU * 1.5)) * fade, 0.05 * Math.sin(t * TAU * 2) * fade);
    }
    function present(dt) {
      const k = now; k.t += dt; const t = k.t;
      if (reduced) {
        // Nothing flies: the lid is open, the present is seen above it, then it is in.
        pose(t < LANDS + 0.15 ? 1 : 0, 0);
        if (k.model) { k.model.visible = t < LANDS; k.model.scale.setScalar(k.size); k.model.position.set(spot.x, 1.12 * k0, spot.z); face(k.model); }
        if (t > LANDS + 0.4) { finish(); next(); } return;
      }
      const land = t - LANDS, open = smooth(t / 0.26) * (1 - smooth((land - 0.06) / 0.16)), clap = land - 0.22;
      pose(open + (t < 0.4 ? 0.12 * Math.sin(Math.PI * clamp((t - 0.2) / 0.2, 0, 1)) : 0), clap > 0 ? 0.03 * Math.sin(clap * 22) * Math.exp(-clap * 7) : 0, land > 0 ? 0.13 * Math.sin(land * 20) * Math.exp(-land * 7) : 0);
      if (k.model) {
        // Out of somebody's hands, up over the open box, and down into it.
        const go = smooth((t - 0.08) / 0.55), fall = clamp((t - 0.63) / (LANDS - 0.63), 0, 1), f = { x: spot.x - k.from.x, z: spot.z - k.from.z }, d = Math.hypot(f.x, f.z) || 1, hand = Math.min(0.35, d * 0.4);
        k.model.visible = land < 0; k.model.scale.setScalar(k.size * smooth(t / 0.16) * (1 - 0.3 * fall * fall));
        k.model.position.set(lerp(k.from.x + f.x / d * hand, spot.x, go), lerp(0.62, 1.16 * k0, go) + 0.14 * Math.sin(Math.PI * go) - 0.62 * k0 * fall * fall, lerp(k.from.z + f.z / d * hand, spot.z, go)); face(k.model, (1 - go) * 1.6);
      }
      if (land > 0) { if (!k.burst) { k.burst = true; burst(); } scatter(land, WHOLE - LANDS); }
      if (t > WHOLE) { finish(); wait = REST[1]; next(); }
    }
    // Models face -z: turned to the room, where people look from.
    function face(model, turn = 0) { model.rotation.y = spot.yaw + turn; }

    // On photos (js/hall-backdrop.js) it just stands there, closed; what is flying into it or out of it is not on them.
    let was = null;
    root.userData.still = { kind: 'gift', of: { bare(on) { if (!built) return; if (on && !was) { was = root.children.map(o => [o, o.visible]); for (const o of root.children) o.visible = o === whole || o === words; } else if (!on && was) { for (const [o, v] of was) o.visible = v; was = null; } } } };
    return {
      enter, leave, near, tap, drop, update,
      get on() { return !!spot; }, get stand() { return spot && spot.stand; }, get view() { return spot && (spot.view != null ? spot.view : H.util.turnTo(spot.yaw + Math.PI, 0)); }, get at() { return spot && { x: spot.x, y: 0, z: spot.z }; },
      get lively() { return !!spot && (!!now || shake > 0); },
    };
  }
})(window.Hall);
