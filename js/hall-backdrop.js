// Hall.backdrop — the hall, the garden and the village as they were, for
// photos taken there (어디서든 사진 찍기, 2026-12-27). The agreement is in
// js/hall-photo-plan.js. Needs hall-core.js, hall-photo-plan.js, hall-data.js,
// hall-world.js and what that draws with (the garden, the village, the sky),
// hall-plants.js, hall-garden-ring.js, hall-flowers.js, hall-garden-pads.js,
// hall-giftbox.js. Used by js/hall-atelier-photo.js and hall-atelier-still.js.
//
//   Hall.backdrop.live({ THREE, world }) -> stage          the room that stands, borrowed: nothing of it is made twice
//   Hall.backdrop.create({ THREE, renderer }) -> stage     one of its own: await stage.put(place) -> true, or false: no such place
//   Hall.backdrop.note(world, camera, cats) -> place       what `camera` sees now; null in an atelier (that has its own way). cats: those that
//                                                          are there, as js/hall-atelier-still.js writes them, the nearest first
//   Hall.backdrop.clean(place) -> place | null
//
// ONE WAY OF DRAWING. live and create differ in where the room comes from and
// in nothing else: what is drawn, what is left out and in which light is
// decided in stageOf() for both. So the photo in the hand is the one that was
// taken.
//
// WHAT IS LEFT OUT. In the scene only those are drawn that say
// `userData.still` (the plants and what is round them, flowers under
// pictures, the box for presents, the pads, the light of the evening), and
// the room itself. Everything else that moves about is gone, whatever new
// things may come: other people, cats, bubbles, rings on the floor. In the
// room it is the other way round: gone is what says `userData.unseen` (words
// about an artist, names over doors and houses, the way to an atelier, my
// arch of flowers, free lots and places to plant).
//
// A PLACE, in short names, for there is little room (PLACE_BYTES). Only
// numbers, true, false, null and short keys; metres and seconds. What is
// further away than the rest is left out first.
//   all       kind · sky: [dusk, night, stars, rain, bow, petals, lamps, tint r, g, b, how far rain and petals have fallen] | null ·
//             cats: [[…], …], the cats of others that happened to be there: read and drawn by js/hall-atelier-still.js, not here ·
//             fl: [[work id, how many flowers], …] · fc: the flowers' clock · ship: the boats, 13 numbers
//   'hall'    a: an artist's room · s: what everything follows from that looks as if it were by chance ·
//             b: [W, D, artists' doors in the far wall, words, gate, rows, columns, pictures a side, pictures on them] ·
//             n: [pictures, windows, doors, easels], each a number for every wall · art: [work id, …], 0: not to be seen ·
//             dr: [[an artist's, colour, work on the easel, work seen through it], …] · out: its door leads to the garden · gift ·
//             wd: room was made on the near wall for the hall's own words (they are not in the photo) ·
//             sea: [time, drift] · pan: which piece of the sea is in each window
//   'garden'  z: zone · nx, bk: there is a gate to the next, back · art: the works on the easels · pad: [key, …] · xm: the tree of
//             Christmas · ws: the little workshop · sh: the shops that stand there, and which day's things they show (js/hall-shops-plan.js, today) · st: in the garden only that of small things, the other being in the village · me: the tree with the door to my own · t: the land's time · w: the clock's · pc: the plants' clock ·
//             pn: [[x, z, yaw, number], …] the mats of picnics (js/hall-picnic.js) · cl: clouds · pl: [[plot, kind, stage, max, seed, how many colours, [three colours a number], how often tended, [one posy a number], [u, d] where its spot has been moved to in its yard (left out if it has not)], …]
//   'village' as the garden, and lot: [0, or [1: shut, roof, wall, door, fence, steps, [[key, u, d, yaw], …], the way in, how large the yard is (0 if left out)], …] ·
//             gh: the little house of the gallery (js/hall-draw-room.js) · gf: [[spot, key], …] what has been given to the village (js/hall-commons-plan.js), and by whom is not told
"use strict";
(function (H) {
  const { clamp } = H.util, B = H.photoPlan, G = H.gardenPlan, FOV = 44;
  const BACK = 0.35, ROOM = 4.6;         // metres the camera keeps from a wall; how high the walls are
  const PATIENCE = 7000;                 // ms: a photo is drawn without what has not come by then
  const SLICE = 7;                       // ms of work at a time while a place is made
  const EDGE = 1.06;                     // what is a little outside of the picture belongs to it: its shade may fall in
  H.backdrop = { live, create, note, clean, kept, keep, forget, FOV };

  const cm = v => Math.round(v * 100) / 100 || 0, mm = v => Math.round(v * 1000) / 1000 || 0, wait = ms => new Promise(r => setTimeout(r, ms));
  const NUMBERS = ['dusk', 'night', 'stars', 'rain', 'bow', 'petals', 'lamps'];
  const still = (world, kind) => { const o = world.scene.children.find(k => k.userData.still && k.userData.still.kind === kind); return o ? o.userData.still.of : null; };

  // ---------- colours, small ----------
  // Five bits each of red, green and blue: nobody sees the difference, and three colours fit into one number.
  const BITS = 32768;
  const five = hex => { const n = parseInt(String(hex).replace('#', ''), 16) || 0, b = s => Math.round((n >> s & 255) / 255 * 31); return b(16) * 1024 + b(8) * 32 + b(0); };
  const whole = c => [c >> 10 & 31, c >> 5 & 31, c & 31].map(v => Math.round(v / 31 * 255).toString(16).padStart(2, '0')).join('');
  function packed(colours, by) { const out = []; for (let i = 0; i < colours.length; i += by) out.push(colours.slice(i, i + by).reduce((n, c, k) => n + five(c) * BITS ** k, 0)); return out; }
  const unpacked = (list, by) => list.flatMap(n => Array.from({ length: by }, (_, k) => whole(Math.floor(n / BITS ** k) % BITS)));
  const count = (list, n) => Array.from({ length: n }, (_, i) => list[i % list.length]);

  // ---------- what a camera sees ----------
  // -> f(x, y, z, r): how far away a ball of r is that is at least partly in the picture, or null.
  function eyeOf(cam) {
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const v = cam.matrixWorldInverse.elements, q = cam.projectionMatrix.elements, tx = EDGE / q[0], ty = EDGE / q[5], kx = Math.hypot(1, tx), ky = Math.hypot(1, ty);
    return (x, y, z, r = 0) => {
      const a = v[0] * x + v[4] * y + v[8] * z + v[12], b = v[1] * x + v[5] * y + v[9] * z + v[13], c = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
      return c < -r || Math.abs(a) - c * tx > r * kx || Math.abs(b) - c * ty > r * ky ? null : Math.max(0, Math.hypot(a, b, c) - r);
    };
  }

  // ==================== what is there ====================
  const at1 = k => (G.at ? G.at(k) : G.plot(k.plot));      // where a plant stands: js/hall-garden-plan.js
  const AROUND = { flower: [0.5, 0.3], bush: [1.1, 0.5], tree: [2.3, 1.6], big: [3.6, 2.4] };        // a plant as a ball: how large, how high above the ground
  const SURE = 4;                        // so many cats come before the plants and houses furthest away, the others only if there is room
  function note(world, camera, cats = []) {
    const p = world.photo && world.photo.plan, room = world.room; if (!p || !room || !['main', 'artist', 'garden'].includes(room.kind)) return null;
    const sees = eyeOf(camera), at = camera.position, s = world.sky, air = p.sky && p.sky.air, calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const place = { kind: room.village ? 'village' : room.kind === 'garden' ? 'garden' : 'hall' }, more = [];          // more: what may be left out, { d: how far, … }
    // Whoever has asked for less movement has no rain and no petals before them.
    place.sky = s ? [...NUMBERS.map(k => (calm && (k === 'rain' || k === 'petals') ? 0 : mm(s[k] || 0))), ...s.tint.map(mm), Math.round(((air && air.turn) || 0) * 1e6) / 1e6] : null;
    const flowers = still(world, 'flowers'), art = a => sees(a.x, a.y, a.z, Math.hypot(a.w, a.h) / 2 + 0.2) !== null;
    if (flowers && flowers.total) {
      place.fl = world.arts.filter(a => flowers.total(a.work.id) > 0 && sees(a.x, 0.2, a.z, 1.4) !== null).map(a => [a.work.id, Math.min(9999, flowers.total(a.work.id))]).slice(0, 40);
      place.fc = cm(Math.max(3, flowers.clock));
    }
    if (cats.length) place.cats = cats.slice(0, SURE);
    if (place.kind === 'hall') hall(); else outdoors();
    within(); const long = () => JSON.stringify(place).length > B.PLACE_BYTES - 40;
    for (const c of cats.slice(SURE)) { place.cats.push(c); if (long()) { place.cats.pop(); break; } }
    while (place.cats && long()) { place.cats.pop(); if (!place.cats.length) delete place.cats; }         // (the photo comes first)
    return place;

    function hall() {
      const { b } = p, doors = [], windows = world.photo.windows;
      const faced = w => (at.x - w.x) * w.f.x + (at.z - w.z) * w.f.z < 0, on = (it, y, r) => faced(it.wall) && sees(it.wall.x + it.wall.r.x * it.u, y, it.wall.z + it.wall.r.z * it.u, r) !== null;
      Object.assign(place, { a: room.kind === 'artist', s: H.util.hash(room.id), b: [b.W, b.D, b.front, b.intro, b.gate, b.isle.rows, b.isle.cols, b.isle.q, b.isle.hold].map(Number), n: [b.P, b.win, b.ds, b.beside].map(l => [...l]), gift: !!p.gift, ...(b.words ? { wd: true } : {}) });
      place.art = p.arts.filter(it => it.kind === 'art').map(it => (faced(it.wall) && art(it.art) ? it.work.id : 0));
      for (const it of p.doors) {
        if (it.rank == null) continue; const e = p.stalls.find(k => k.door === it);
        doors[it.rank] = [it.room.kind === 'artist', it.tint, e && art(e.art) ? e.work.id : 0, it.peek && on(it, 1.6, 1.8) ? it.peek.id : 0]; if (it.out) place.out = true;
      }
      place.dr = Array.from(doors, d => d || [false, 0, 0, 0]);
      if (windows && p.windows.length) {
        const u = windows.uniforms, boats = windows.ships && windows.ships.now(); place.sea = [cm(u.time.value), mm(u.drift.value)];
        place.pan = p.windows.map(it => (it.pane && it.pane.userData.pane) || 0); if (boats) place.ship = boats.map(mm);
      }
    }
    function outdoors() {
      const { land } = p, plants = still(world, 'plants'), ring = still(world, 'ring'), gate = name => p.walls.some(w => w.gate === name && w.items.length);
      Object.assign(place, { z: G.zoneOf(room.id) || 1, nx: gate('next'), bk: gate('back'), me: !!p.tree, t: cm(land.time) });
      if (land.heaps && land.heaps.now) { land.heaps.settle(); land.heaps.update(0, camera); place.cl = land.heaps.now().map(k => [cm(k[0]), cm(k[1]), cm(k[2]), cm(k[3] % 1000), mm(k[4]), k[5], k[6]]); }
      const boats = land.boats && land.boats.now && land.boats.now(); if (boats) place.ship = boats.map(mm);
      const mats = still(world, 'picnic'), spread = mats ? mats.all().filter(m => sees(m[0], 0.2, m[1], 1.3) !== null).slice(0, 2) : []; if (spread.length) place.pn = spread;
      if (plants && plants.all) {
        place.pc = cm(plants.clock); if (ring) place.w = cm(ring.wall / 1000);
        for (const k of plants.all()) {
          const q = at1(k), far = k.at && q !== G.plot(k.plot) ? [cm(q.u), cm(q.d)] : null, [r, y] = AROUND[q && q.size] || [1, 0.5], d = q ? sees(q.x, y, q.z, r) : null; if (d === null) continue;
          const all = k.colors || [], tended = ring ? k.tended || 0 : 0, posies = tended ? k.posies || [] : [];
          more.push({ d, plant: lean => [k.plot, k.kind, k.stage, k.max, k.seed >>> 0, all.length, packed(lean ? all.slice(0, 6) : all, 3), tended, packed(posies.slice(0, lean ? 3 : 12).flatMap(c => c.split('.')), 2), ...(far ? [far] : [])] });
        }
      }
      if (place.kind === 'garden') { const pads = still(world, 'pads'); Object.assign(place, { art: p.arts.map(it => (art(it.art) ? it.work.id : 0)), pad: pads ? pads.keys.slice() : [], xm: p.pots.some(k => k.kind === 'xmas'), ...(p.shop ? { ws: true } : {}), ...(p.trade ? { sh: p.trade.day, ...(p.shops.length < 2 ? { st: true } : {}) } : {}) }); return; }
      if (p.gallery) place.gh = true; if (p.trade) place.sh = p.trade.day;
      const V = H.village, gifts = world.photo.gifts().filter(t => sees(t.x, 1, t.z, 1.8) !== null).map(t => [t.spot, t.key]); if (gifts.length) place.gf = gifts;
      p.lots.forEach((k, i) => {
        const y = world.photo.yard(i) || { house: {}, things: [] }, size = y.size || 0, deep = V.deep ? V.deep(size) : V.YARD.d, o = V.at(V.LOTS[i], 0, deep / 2), d = k.state && k.state !== 'free' ? sees(o.x, 1, o.z, Math.hypot(V.YARD.w, deep) / 2 + 0.47) : null; if (d === null) return;
        const h = y.house, look = [k.state === 'shut' ? 1 : 0, h.roof || null, h.wall || null, h.door || null, h.fence || null, h.steps || null];
        more.push({ d, lot: i, home: lean => [...look, lean ? [] : y.things.map(t => [t.key, cm(t.u), cm(t.d), t.yaw | 0]), ...(h.gate || size ? [h.gate || null] : []), ...(size ? [size] : [])] });
      });
    }
    // Whatever there is room for: the nearest in full, then some with less of them, then none.
    function within() {
      more.sort((a, b) => a.d - b.d); let full = more.length, last = more.length; const step = Math.max(1, Math.ceil(more.length / 24));
      for (;;) {
        if (place.kind !== 'hall') place.pl = []; if (place.kind === 'village') place.lot = p.lots.map(() => 0);
        more.forEach((k, i) => { if (k.home) place.lot[k.lot] = k.home(i >= full); else if (i < last) place.pl.push(k.plant(i >= full)); });
        if (JSON.stringify(place).length <= B.PLACE_BYTES - 40 || (!full && !last)) return place;
        if (full > last * 0.35) full = Math.max(0, full - step); else { last = Math.max(0, last - step); full = Math.min(full, last); }
      }
    }
  }

  // ==================== what others have written ====================
  const KEY = /^[a-z0-9_-]{1,40}$/i;
  // What has been cleaned looks different from what was written (houses and presents of a village), and a scene is cleaned
  // by whoever gets it and once more by whoever draws it: so it is remembered, and given back as it is.
  const CLEAN = new WeakSet();
  function clean(raw) {
    if (raw && typeof raw === 'object' && CLEAN.has(raw)) return raw;
    const p = read(raw); if (p) CLEAN.add(p); return p;
  }
  function read(raw) {
    try {
      if (!raw || typeof raw !== 'object' || !B.PLACES.includes(raw.kind) || JSON.stringify(raw).length > B.PLACE_BYTES * 1.5) return null;
      const num = (v, a, b) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('not a number'); return clamp(v, a, b); }, int = (v, a, b) => Math.round(num(v, a, b));
      const list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []), id = v => int(v, 0, 2 ** 40), key = v => (typeof v === 'string' && KEY.test(v) ? v : null);
      const p = { kind: raw.kind, sky: null, fl: list(raw.fl, 40).map(k => [id(k[0]), int(k[1], 0, 9999)]), fc: raw.fc == null ? 3 : num(raw.fc, 3, 1e6), art: list(raw.art, 80).map(id), ship: Array.isArray(raw.ship) && raw.ship.length === 13 ? raw.ship.map(n => num(n, -400, 400)) : null };
      if (raw.sky) { if (!Array.isArray(raw.sky) || raw.sky.length !== 11) return null; p.sky = raw.sky.map((v, i) => num(v, i > 6 && i < 10 ? 0.3 : 0, 1)); }
      return p.kind === 'hall' ? hall() : outdoors();

      function hall() {
        const LIMITS = [[6, 60], [6, 60], [0, 2], [0, 1], [0, 1], [0, 6], [0, 2], [0, 4], [0, 60]]; if (!Array.isArray(raw.b) || raw.b.length !== 9 || !Array.isArray(raw.n) || raw.n.length !== 4) return null;
        p.a = raw.a === true; p.s = int(raw.s, 0, 4294967295); p.b = raw.b.map((v, i) => (i < 2 ? num : int)(v, ...LIMITS[i]));
        p.n = raw.n.map((l, i) => { if (!Array.isArray(l) || l.length !== 4) throw new Error('not four walls'); return l.map(v => int(v, 0, [12, 3, 12, 12][i])); });
        // Nothing on a wall that is not long enough for it.
        const [W, D] = p.b, [pics, wins, doors] = p.n; for (let i = 0; i < 4; i++) if ((pics[i] + wins[i] + doors[i]) * 1.2 > (i % 2 ? D : W) + 3) return null;
        p.gift = raw.gift === true; p.out = raw.out === true; p.wd = raw.wd === true; p.dr = list(raw.dr, 40).map(d => [d[0] === true, int(d[1], 0, 999), id(d[2]), id(d[3])]);
        p.sea = Array.isArray(raw.sea) ? [num(raw.sea[0], 0, 1e7), num(raw.sea[1], 0, 1000)] : [4, 0]; p.pan = list(raw.pan, 12).map(v => int(v, 0, 63)); return p;
      }
      function outdoors() {
        const V = H.village, town = p.kind === 'village'; if (town && !V) return null;
        Object.assign(p, { z: int(raw.z, town ? 101 : 1, town ? 999 : 100), nx: raw.nx === true, bk: raw.bk === true, me: raw.me === true, t: num(raw.t, 0, 1e7), w: raw.w == null ? 0 : num(raw.w, 0, 1e11), pc: raw.pc == null ? 0 : num(raw.pc, 0, 1e7) });
        p.cl = list(raw.cl, 9).map(k => [num(k[0], -400, 400), num(k[1], -90, 90), num(k[2], 0, 60), num(k[3], -1e6, 1e6), num(k[4], -1e10, 1e10), int(k[5], -1, 99), int(k[6], -1e10, 1e10)]);
        p.pn = list(raw.pn, 2).map(k => [num(k[0], -60, 60), num(k[1], -60, 60), num(k[2], -7, 7), int(k[3], 0, 4e9)]); const plots = new Set();
        p.pl = list(raw.pl, 80).map(k => {
          const plot = int(k[0], 1, 999), q = G.plot(plot), kind = key(k[1]); if (!q || !!q.lot !== town || plots.has(plot) || !kind || !Object.hasOwn(G.KINDS, kind)) return null; plots.add(plot);
          const max = int(k[3], 1, 30), few = v => list(v, 12).map(c => int(c, 0, BITS ** 3 - 1)), colours = few(k[6]), posies = few(k[8]), tended = int(k[7], 0, 99999); if (!colours.length) return null;
          return [plot, kind, int(k[2], 1, max), max, int(k[4], 0, 4294967295), int(k[5], 1, 14), colours, posies.length ? tended : 0, posies, town && Array.isArray(k[9]) ? [num(k[9][0], -9, 9), num(k[9][1], 0, 12)] : null];
        }).filter(Boolean);
        if (!town) { p.art = p.art.slice(0, 2); p.pad = list(raw.pad, 9).filter(k => key(k) && (G.PADS || []).some(q => q.key === k)); p.xm = raw.xm === true && !!H.xmas; p.ws = raw.ws === true; p.sh = raw.sh == null ? 0 : int(raw.sh, 0, 1e6); p.st = raw.st === true; return p; }
        if (raw.gh === true) p.gh = true; if (raw.sh != null) p.sh = int(raw.sh, 0, 1e6); p.gf = H.commons ? H.commons.clean(list(raw.gf, 20).map(k => ({ spot: int(k[0], 1, 20), key: key(k[1]) }))) : [];
        p.art = []; p.lot = Array.from({ length: V.PER }, (_, i) => {
          const k = Array.isArray(raw.lot) ? raw.lot[i] : 0; if (!Array.isArray(k)) return null;
          return { shut: k[0] === 1, yard: H.yard ? H.yard.clean({ house: { roof: k[1], wall: k[2], door: k[3], fence: k[4], steps: k[5], gate: k[7] }, size: k[8] == null ? 0 : int(k[8], 0, 9), things: list(k[6], 40).map(t => ({ key: key(t[0]), u: num(t[1], -9, 9), d: num(t[2], -9, 12), yaw: int(t[3], 0, 3) })) }) : null };
        });
        return p;
      }
    } catch (e) { console.warn('hall photo: an unreadable place', e.message); return null; }
  }

  // ==================== one way of drawing ====================
  function stageOf({ THREE, world, leaving }) {
    const { renderer, photo } = world, camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 140), scene = new THREE.Group(); let gone = false, last = null;
    scene.name = 'photo'; scene.visible = false; world.scene.add(scene);
    // What is near is drawn finely, seen from here; nobody is there whom a flower looks at or a tree makes way for. Time stands still.
    function tend(dt) {
      const plants = still(world, 'plants'), ring = still(world, 'ring'); camera.updateMatrixWorld(); let busy = false;
      if (plants) { const c = plants.clock; plants.update(dt, { me: null, camera }); plants.clock = c; busy = !plants.resting; }
      if (ring) { ring.update(dt, { camera, wall: ring.wall }); busy = busy || !!ring.lively; }
      return busy;
    }
    function draw(target = null, box = null) {
      if (gone || !photo.plan) return;
      const now = performance.now(), dt = last === null ? 0.25 : Math.min(0.1, (now - last) / 1000); last = now; camera.updateProjectionMatrix();
      if (target) for (let i = 0; i < 60 && tend(0.25); i++); else tend(dt);
      const hid = [], bare = [], before = renderer.getRenderTarget(), auto = renderer.autoClear, view = renderer.getViewport(new THREE.Vector4()), part = renderer.getScissor(new THREE.Vector4()), test = renderer.getScissorTest(), onScreen = !target && box;
      try {
        photo.see(camera);
        for (const o of world.scene.children) {
          const k = o.userData.still; if (k && k.of && k.of.bare) { bare.push(k.of); k.of.bare(true); }
          if (!k && o !== photo.root && o !== scene && !o.isLight && o.visible) { o.visible = false; hid.push(o); }
        }
        scene.visible = true; renderer.autoClear = true;
        if (onScreen) { const y = (renderer.domElement.clientHeight || 1) - box.y - box.side; renderer.setViewport(box.x, y, box.side, box.side); renderer.setScissor(box.x, y, box.side, box.side); renderer.setScissorTest(true); }
        renderer.setRenderTarget(target); photo.bare(() => renderer.render(world.scene, camera));
      } finally {
        scene.visible = false; for (const o of hid) o.visible = true; for (const o of bare) o.bare(false);
        renderer.setRenderTarget(before); renderer.autoClear = auto; if (onScreen) { renderer.setViewport(view); renderer.setScissor(part); renderer.setScissorTest(test); }
      }
    }

    // ---- standing and sitting there ----
    // How high something is that stands on the floor; what is not known is as high as a flower pot.
    function heightOf(b) {
      const p = photo.plan, here = k => Math.hypot(k.x - b.x, k.z - b.z) < 0.02; if (b.wall) return 9; if (b.stall) return H.shopsPlan.TALL; if (b.hut) return H.drawPlan.HOUSE.tall; if (b.shop) return p.shop ? p.shop.tall : 1.75; if (b.a) return b.r > 0.3 ? 2.6 : 0.9;            // (a house of the village, or a fence)
      if (p.gift === b) return 1.05; if (p.tree && here(p.tree)) return 5;
      const pot = p.pots.find(here); if (pot) return pot.tall > 0.4 ? pot.tall : 0.8;
      if ((p.stalls || []).some(k => k.floor === b) || p.arts.some(k => k.kind === 'easel' && here(k.wall))) return 1.7; const bench = p.benches.find(here); if (bench) return p.land ? 0.85 : bench.kind === 'ring' ? 1 : 0.5;
      const grown = still(world, 'plants'), q = p.land && b.r ? [...G.PLOTS, ...(grown && grown.all ? grown.all().map(at1).filter(Boolean) : []), ...(H.village ? H.village.PLOTS : [])].find(here) : null; return q ? (q.size === 'bush' ? 1.1 : 4) : 0.8;
    }
    // The way from a to c, both { x, z }: where it goes into something and out of it, 0…1; null: it does not.
    function through(b, a, c, m) {
      if (b.a) { const ex = b.b.x - b.a.x, ez = b.b.z - b.a.z, l = Math.hypot(ex, ez) || 1; return through({ x: (b.a.x + b.b.x) / 2, z: (b.a.z + b.b.z) / 2, w: l, d: b.r * 2, c: ex / l, s: -ez / l }, a, c, m); }
      const dx = c.x - a.x, dz = c.z - a.z, x = a.x - b.x, z = a.z - b.z;
      if (b.r) { const A = dx * dx + dz * dz, k = x * dx + z * dz, q = k * k - A * (x * x + z * z - (b.r + m) ** 2); if (q < 0 || !A) return null; const t = [(-k - Math.sqrt(q)) / A, (-k + Math.sqrt(q)) / A]; return t[1] < 0 || t[0] > 1 ? null : t; }
      const cs = b.c == null ? 1 : b.c, sn = b.c == null ? 0 : b.s; let t0 = 0, t1 = 1;
      for (const [o, v, h] of [[cs * x - sn * z, cs * dx - sn * dz, b.w / 2 + m], [sn * x + cs * z, sn * dx + cs * dz, b.d / 2 + m]]) {
        if (Math.abs(v) < 1e-9) { if (Math.abs(o) > h) return null; continue; } const p = (-h - o) / v, n = (h - o) / v; t0 = Math.max(t0, Math.min(p, n)); t1 = Math.min(t1, Math.max(p, n));
      }
      return t0 <= t1 ? [t0, t1] : null;
    }
    const free = (x, z, r = 0.26) => { const p = photo.plan; return !!p && Math.abs(x) < p.W / 2 - r - 0.1 && Math.abs(z) < p.D / 2 - r - 0.1 && !p.blocks.some(b => photo.gapTo(b, { x, z }) < r); };
    function seatAt(x, z) { let best = null, near = 0.16; for (const s of (photo.plan && photo.plan.seats) || []) { const d = Math.hypot(s.x - x, s.z - z); if (d < near) { near = d; best = s; } } return best && { x: best.x, z: best.z, yaw: best.yaw, y: best.y || H.SEAT_Y }; }
    // Whether that is in the room at all, whatever stands there.
    const inside = (x, z, r = 0.2) => { const p = photo.plan; return !!p && Math.abs(x) < p.W / 2 - r && Math.abs(z) < p.D / 2 - r; };
    // Whether something stands between an eye and somebody there, y above the floor. Not what they sit on.
    // eaves: so much wider a house of the village or a tree counts, for its roof, its leaves and somebody's shoulders.
    function hidden(at, eye, y = 0.35, eaves = 0.1) {
      const p = photo.plan; if (!p) return false; const seat = seatAt(at.x, at.z);
      return p.blocks.some(b => {
        if (seat && photo.gapTo(b, at) < 0.05) return false; const t = through(b, at, eye, (b.a && b.r > 0.3) || (!b.wall && heightOf(b) >= 4) ? eaves : 0.1); if (!t) return false;
        const t0 = Math.max(0.05, t[0]); return t0 <= Math.min(1, t[1]) && y + (eye.y - y) * t0 < heightOf(b);
      });
    }
    // Indoors the camera stays in the room unless that is too near: the wall it is behind is left out.
    // y: so much higher than usual it looks.
    function reach(at, az, up, y = 0) {
      const p = photo.plan; if (!p) return 0.8; const c = Math.max(0.05, Math.cos(up)), dx = Math.sin(az), dz = Math.cos(az), most = 12; let r = most;
      if (p.land) r = p.land.within(at.x, at.z, { x: -dx, z: -dz }, most * c) / c;
      else {
        const side = (d, half, o) => (d ? ((d > 0 ? half : -half) - o) / d - BACK / Math.abs(d) : 99);
        r = Math.min(r, Math.max(2.4, Math.min(side(dx, p.W / 2, at.x), side(dz, p.D / 2, at.z)) / c)); if (up > 0.02) r = Math.min(r, (ROOM - 0.7 - y) / Math.sin(up));
      }
      const eye = { x: at.x + dx * r * c, z: at.z + dz * r * c }, seat = seatAt(at.x, at.z), all = r;
      for (const b of p.blocks) { if (seat && photo.gapTo(b, at) < 0.05) continue; const t = through(b, at, eye, 0.1), h = heightOf(b); if (t && t[0] >= 0.02 && h > 1.3 && 0.7 + y + all * t[0] * Math.sin(up) < h) r = Math.min(r, all * t[0] - 0.15); }
      return Math.max(0.8, r);
    }
    const floor = (x, z) => { const p = photo.plan; return p && p.pads && H.gardenPads && H.gardenPads.rise && still(world, 'pads') ? H.gardenPads.rise(p.pads, x, z) : 0; };
    return {
      scene, camera, draw, free, inside, seatAt, hidden, reach, floor, tend, open: true,
      update: dt => !gone && tend(dt),
      dispose() { if (gone) return; gone = true; scene.removeFromParent(); leaving(); },
    };
  }

  // ==================== the room that stands ====================
  function live({ THREE, world }) {
    if (world.photo.full) world.photo.full();
    const plants = still(world, 'plants'), land = world.photo.plan && world.photo.plan.land; if (plants && plants.settle) plants.settle(); if (land && land.heaps && land.heaps.settle) land.heaps.settle();
    return stageOf({ THREE, world, leaving() { world.photo.back(); } });
  }

  // ==================== one of its own ====================
  function create({ THREE, renderer }) {
    let world = null, stage = null, coming = null, turn = 0, gone = false, place = null, plants = null, site = null, ring = null, flowers = null, box = null, pads = null, mats = null, since = 0;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 140), scene = new THREE.Group();             // until there is a world to put them in
    async function begin() {
      const settings = { ...await getSiteSettings(), hallGiftEnabled: true };        // (whether there was a box is written in the place)
      if (!gone) { world = H.world.create({ THREE, lent: renderer, settings, reduced: false }); stage = stageOf({ THREE, world, leaving() {} }); stage.scene.add(scene); stage.camera.copy(camera); } return settings;
    }
    // A few milliseconds of work, then the page has its turn.
    async function rest() { if (performance.now() - since < SLICE) return; await wait(0); since = performance.now(); }
    function clear() {
      if (plants) { plants.set([]); plants.root.removeFromParent(); } if (ring) { ring.dispose(); ring = null; }
      if (flowers) { flowers.clear(); flowers.root.removeFromParent(); } if (box) box.leave(); if (pads) { H.dispose(pads); pads = null; } if (mats) { for (const m of mats.userData.mats) m.dispose(); mats.removeFromParent(); mats = null; world.lights = null; }
    }
    async function put(raw) {
      const mine = ++turn, at = clean(raw), over = () => gone || mine !== turn; if (!at) return false; since = performance.now();
      if (!coming) coming = begin(); const settings = await coming; if (over()) return false;
      const ids = [...at.art, ...at.fl.map(k => k[0]), ...(at.dr || []).flatMap(d => [d[2], d[3]])].filter(Boolean);
      const works = ids.length ? await Promise.race([H.data.works(ids), wait(PATIENCE).then(() => { throw new Error('the artworks took too long'); })]) : new Map(); if (over()) return false;
      place = at; clear(); const work = n => works.get(n) || H.world.GONE, sky = at.sky ? { kind: 'photo', ...Object.fromEntries(NUMBERS.map((k, i) => [k, at.sky[i]])), tint: at.sky.slice(7, 10) } : null;
      const room = at.kind === 'hall' ? hall(at, work, sky) : outdoors(at, work, sky), limit = performance.now() + PATIENCE, late = () => performance.now() > limit, add = o => { if (o.parent !== world.scene) world.scene.add(o); };
      if (at.lot) { world.setLots(at.lot.map((k, i) => ({ lot: i + 1, state: k ? (k.shut ? 'shut' : 'open') : 'free', person: null })), { room: room.id }); world.setYards(at.lot.map(k => k && k.yard), room.id); world.setCommons(at.gf, room.id); }
      await world.openRoom(room, { rooms: room.rooms, out: room.out, rest }); if (over()) return false;
      const fences = world.photo.plan.land && world.photo.plan.land.homes; if (fences && fences.raising) for (const step of fences.raising()) { await rest(); if (over()) return false; }        // eslint-disable-line no-unused-vars
      if (at.pl) {
        const own = G.site ? G.site(at.z) : null; if (!plants || site !== own) { if (plants) plants.dispose(); site = own; plants = H.plants.create({ THREE, reduced: false, slow: false, site: own }); }
        const grown = at.pl.map(([plot, kind, stage, max, seed, n, colours, tended, posies, place1], i) => ({ id: i + 1, zone: at.z, plot, ...(place1 && { at: place1 }), kind, stage, max, seed, colors: count(unpacked(colours, 3), n).map(c => '#' + c), tended, posies: posies.map(n => unpacked([n], 2).join('.')), mine: false, owner: null, count: 0 }));
        add(plants.root); world.setPlants(grown); await rest(); if (over()) return false; plants.set(grown); plants.clock = at.pc;
        while (stage.tend(0.25) && !late()) { await wait(0); if (over()) return false; }
        if (H.gardenRing && (grown.some(k => k.tended) || (grown.length && settings.gardenTendEnabled === true))) { ring = H.gardenRing.create({ THREE, reduced: false, slow: false, land: () => (world.photo.plan && world.photo.plan.land) || null }); add(ring.root); ring.wall = at.w * 1000; ring.set(grown, plants.spots()); }
      }
      if (at.pad && at.pad.length && H.gardenPads) {
        pads = new THREE.Group(); for (const k of world.photo.plan.pads || []) { await rest(); if (over()) return false; const m = H.gardenPads.build(THREE, k.key); m.position.set(k.x, 0, k.z); m.rotation.y = k.yaw || 0; pads.add(m); }
        pads.userData.still = { kind: 'pads', of: { keys: at.pad } }; add(pads);
      }
      if (at.pn && at.pn.length && H.picnicThings) {
        mats = new THREE.Group(); mats.userData.mats = []; const s = sky || {};
        for (const [x, z, yaw, n] of at.pn) { const m = H.picnicThings.mat(THREE, n); m.root.position.set(x, 0, z); m.root.rotation.y = yaw; m.open(1); m.update(0, 0, { rain: s.rain || 0, night: s.night || 0, petals: s.petals || 0 }); mats.add(m.root); mats.userData.mats.push(m); }
        mats.userData.still = { kind: 'picnic', of: { all: () => at.pn } }; add(mats); const lit = mats.userData.mats.flatMap((m, i) => (m.lamps || []).map(q => { const o = m.root.position, c = Math.cos(m.root.rotation.y), s = Math.sin(m.root.rotation.y); return { ...q, id: `picnic-${i}`, x: o.x + c * q.x + s * q.z, z: o.z - s * q.x + c * q.z }; })); world.lights = lit.length ? lit : null;
      }
      if (at.gift && H.giftbox) { box = box || H.giftbox.create({ THREE, world, settings, reduced: true }); box.enter(world.room); }
      // The pictures, the letters, what stands in the yards: a few milliseconds of each, until all of it is there.
      const { plan, windows } = world.photo, homes = plan.land && plan.land.homes, yards = plan.yards; let known = false;
      Promise.allSettled([world.photo.pictures(), world.photo.labels(), plan.land && plan.land.ready, windows && windows.arriving]).then(() => { known = true; });
      for (;;) {
        world.update(0.25); const busy = stage.tend(0.25); world.photo.see(stage.camera);
        if (late() || (known && world.photo.hung && !busy && !(yards && yards.busy) && !(homes && homes.busy))) break;
        await wait(0); if (over()) return false;
      }
      const some = at.fl.filter(k => k[1] && works.has(k[0]));
      if (some.length && H.flowers) { flowers = flowers || H.flowers.create({ THREE }); add(flowers.root); for (const a of world.arts) { const k = some.find(q => q[0] === a.work.id); if (k) flowers.set(a.work.id, k[1], i => world.flowerSpot(a, i)); } }
      freeze(at); if (renderer.compileAsync) await Promise.race([renderer.compileAsync(world.scene, stage.camera).catch(() => {}), wait(4000)]); return !over();
    }
    // Every clock to where it was.
    function freeze(at) {
      const { plan, windows } = world.photo, { land, sky } = plan; if (plants) plants.clock = at.pc; if (flowers) { flowers.clock = at.fc; flowers.update(0); } if (sky && sky.air && at.sky) sky.air.turn = at.sky[10];
      if (windows && at.sea) { windows.uniforms.time.value = at.sea[0]; windows.uniforms.drift.value = at.sea[1]; if (windows.ships) windows.ships.be(at.ship); }
      if (land) { land.time = at.t; if (land.boats) land.boats.be(at.ship); if (land.heaps) land.heaps.be(at.cl); }
    }
    // The room as js/hall-world.js wants it for a photo ("ONCE MORE, SMALL").
    const door = (id, kind, ...works) => ({ id, kind, title: '', works });
    function hall(at, work, sky) {
      const [W, D, front, intro, gate, rows, cols, q, hold] = at.b, [P, win, ds, beside] = at.n;
      return { id: 'photo', kind: at.a ? 'artist' : 'main', title: '', artist: null, works: at.art.map(work), rooms: [], out: at.out ? { id: 'garden', kind: 'garden', title: '' } : null, drawn: {
        seed: at.s, sky, gift: at.gift, panes: at.pan, b: { W, D, P, win, ds, beside, front, intro, gate, words: at.wd, isle: { rows, cols, q, hold } }, tints: at.dr.map(d => d[1]),
        doors: at.dr.map((d, i) => door('d' + i, d[0] ? 'artist' : 'main', ...(d[0] ? [work(d[2])] : []), work(d[3]))),
      } };
    }
    function outdoors(at, work, sky) {
      const zone = n => ({ ...door(G.roomId(n), 'garden'), village: n > 100 ? n - 100 : 0 }), town = at.kind === 'village', rooms = [door('main', 'main'), zone(at.z)];
      if (at.nx) rooms.push(zone(town ? (at.z > 101 ? at.z - 1 : 1) : at.z + 1)); if (at.bk) rooms.push(zone(town ? at.z + 1 : at.z > 1 ? at.z - 1 : 101)); if (at.me) rooms.push({ ...door('atelier-photo', 'atelier'), mine: true, owner: { id: 'photo' } });
      return { ...zone(at.z), rooms, drawn: { seed: 0, sky, artists: at.art.map((n, i) => door('a' + i, 'artist', work(n))), xmas: !!at.xm, shop: !!at.ws, shops: at.sh || 0, town: !!at.st, pads: at.pad || [], gallery: !!at.gh } };
    }
    return {
      scene, open: true, get camera() { return stage ? stage.camera : camera; }, get place() { return place; }, get world() { return world; },
      async put(raw) { try { return await put(raw); } catch (e) { console.error('hall photo place error:', e); return false; } },
      draw(target, square) { if (stage && place && world.room) { freeze(place); stage.draw(target, square); } }, update: dt => !!stage && stage.update(dt),
      free: (...a) => !!stage && stage.free(...a), seatAt: (...a) => (stage ? stage.seatAt(...a) : null), hidden: (...a) => !!stage && stage.hidden(...a), reach: (...a) => (stage ? stage.reach(...a) : 3), floor: (...a) => (stage ? stage.floor(...a) : 0),
      dispose() {
        if (gone) return; gone = true; turn++; clear(); if (plants) plants.dispose(); if (flowers) H.dispose(flowers.root); if (!stage) return;
        const gift = world.scene.children.find(o => o.userData.still && o.userData.still.kind === 'gift'); if (gift) H.dispose(gift); scene.removeFromParent(); stage.dispose(); world.dispose();
      },
    };
  }

  // ==================== pictures drawn once ====================
  // In this browser alone, and each account's its own: those of another one go as soon as somebody else looks here.
  const STORE = 'pictures', MOST = 60, NAME = 'weavo-hall-photos'; let opened = null, swept = null;
  const whose = () => (typeof me === 'object' && me && me.id) || '', done = q => new Promise((yes, no) => { q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
  function open() {
    if (!opened) opened = new Promise((yes, no) => {
      const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => { q.result.createObjectStore(STORE, { keyPath: 'key' }); }; q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked'));
      q.onsuccess = () => { q.result.onversionchange = q.result.onclose = () => { q.result.close(); opened = null; }; yes(q.result); };
    }).catch(e => { opened = null; throw e; });
    return opened;
  }
  async function store(mode) { const db = await Promise.race([open(), wait(2000).then(() => { throw new Error('too slow'); })]); return db.transaction(STORE, mode).objectStore(STORE); }
  // Those of other accounts, and the oldest above MOST.
  async function sweep(user) {
    const s = await store('readwrite'), all = await done(s.getAll()), mine = all.filter(k => k.user === user).sort((a, b) => b.at - a.at);
    for (const k of [...all.filter(q => q.user !== user), ...mine.slice(MOST)]) s.delete(k.key); swept = user;
  }
  async function kept(id) {
    const user = whose(); if (!user) return null;
    try {
      if (swept !== user) await sweep(user); const k = await done((await store('readonly')).get(user + '|' + id)); if (!k || whose() !== user) return null;
      const url = URL.createObjectURL(k.blob); try { const i = new Image(); i.src = url; await i.decode(); const c = H.util.canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); return c; } finally { URL.revokeObjectURL(url); }
    } catch (e) { return null; }                 // it is drawn again then
  }
  async function keep(id, canvas) {
    const user = whose(); if (!user || !canvas) return;
    try {
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9)); if (!blob || whose() !== user) return;
      await done((await store('readwrite')).put({ key: user + '|' + id, user, at: Date.now(), blob })); await sweep(user);
    } catch (e) { /* no room for it in this browser: it is drawn again next time */ }
  }
  async function forget(id) { try { await done((await store('readwrite')).delete(whose() + '|' + id)); } catch (e) { /* there was none */ } }
  document.addEventListener('weavo:authchange', () => { const user = whose(); if (swept !== null && swept !== user) sweep(user).catch(() => {}); });
})(window.Hall);
