// Hall.dori — the walking stone grandfather (걷는 돌하르방, 2026-12-28): a stone figure that stands somewhere else every day,
// and that nobody has ever seen moving. The agreement is js/hall-picnic-plan.js (6); how it looks is js/hall-picnic-things.js
// (Hall.picnicThings.dori), what it says js/hall-folk-lines.js. Needs hall-core.js, hall-folk-plan.js, hall-picnic-plan.js,
// hall-garden-plan.js, hall-garden-land.js, hall-sky-plan.js. Used by js/hall.js.
//
// Hall.dori.on(settings) -> bool     it lives here, and somebody has made it
// Hall.dori.create(h) -> dori        h: as js/hall-cat-plan.js has it, THE SCREENS; picnic: () => Hall.picnic or null. It joins those of
//                                    js/hall-folk.js (folk.join): from there it has its name plate, is pressed, and talked to
//   here: { x, z, yaw } | null         (js/hall-folk.js calls its enter and update with its own)
//
// WHERE IT IS IN THE MORNING follows from the day alone: the same for everybody, on the grass of the first garden or of the first village.
//
// IT NEVER MOVES WHILE IT IS IN THE PICTURE. Not its place, not its head, not what is on its hat. In the picture is whatever the camera could
// see if nothing were in the way: a doll, a tree or a window before it is no excuse. The same while anything lies over the garden (somebody may
// be looking past it) or a photograph is taken. Out of the picture for a while it comes a small step nearer, on my screen only: never closer
// than NEAR, not at night, not when the step would be seen, and never to where somebody wants to go or stand. It stops nobody.
"use strict";
(function (H) {
  const { TAU, clamp, turnTo, heading, forward, hash } = H.util, P = H.picnicPlan, G = H.gardenPlan;
  const on = s => !!(P && G && P.more(s) && H.folkPlan.of('dori') && H.picnicThings && H.picnicThings.dori && H.gardenLand && H.gardenLand.catLand);
  H.dori = { on, create };

  const NEAR = 1.7, FAR = 10;               // m: never closer to anybody; never further from where it stood in the morning
  const STEP = [0.3, 0.6], AFTER = [5, 11];  // m at a time; s out of the picture before the next one
  const R = 0.3;                            // m: half as wide as it is
  const NECK = 0.85, BODY = 0.5;            // rad: so far its head turns, and its body with a step

  function create(h) {
    const { THREE, world, actors, settings } = h, me = actors.me, folk = h.folk();
    let room = null, model = null, wait = 0, unseen = 0, held = false, home = null, worn, clock = 0;
    const at = { x: 0, z: 0, yaw: 0 }, memory = new Map();         // memory: where it has got to in a room, for that day
    const out = { key: 'dori', x: 0, y: 0, z: 0, yaw: 0, high: 1.05, doing: null, art: null, cat: null, plant: null, seat: null, at: null, walking: false, sky: 'clear', picnic: false };
    const one = { key: 'dori', get on() { return !!model && !!room; }, out, at, hold(yes) { held = yes; } };
    const near = H.isLocal && new URLSearchParams(location.search).get('dori') === 'near';

    // ==================== where ====================
    const hasTown = () => h.rooms().some(r => G.zoneOf(r.id) === 101);
    const today = () => (H.today ? H.today() : Math.floor((Date.now() + 9 * 36e5) / 864e5)), zoneToday = () => (hasTown() && today() % 3 === 2 ? 101 : 1);
    const mats = () => { const p = h.picnic && h.picnic(); return (p && p.here) || []; };
    let lines = null, lined = 0;
    // Somewhere it may stand: on the grass, and nobody has any business there.
    function free(x, z) {
      const zone = G.zoneOf(room.id), site = G.site(zone); if (lined !== zone) { lined = zone; lines = site.PATHS.flatMap(l => G.curve(l)); }
      const far = (l, d) => l.every(q => Math.hypot(q.x - x, q.z - z) > d), s = world.settle(x, z, R); if (Math.hypot(s.x - x, s.z - z) > 0.03) return false;
      return far(lines, G.WIDE / 2 + 0.1) && site.ROUNDS.every(q => Math.hypot(q.x - x, q.z - z) > q.r + 0.1) && !(site.hall && G.offYard && G.offYard(x, z) < 0.3) && far(Object.values(site.GATES), 2.8) && far(world.doors, 2.5) && far(world.seats, 1.1)
        && far(site.PLOTS.filter(q => q.size !== 'flower'), 1.2) && far(site.PLOTS, 0.65) && far(world.arts.map(a => a.stand).filter(Boolean), 1.3) && !world.artAt(x, z)
        && (zone !== 1 || far(G.PADS, G.PAD.r + 0.7)) && !(site.hall && ((Math.abs(x) < 6 && z > 7 && z < 12.9) || (Math.abs(x) < 2.6 && z > 1))) && far(mats(), 1.7)
        && (!G.SHOP || zone !== G.SHOP.zone || far([G.SHOP.stand, G.SHOP.back], 1.3)) && far(actors.people || [], NEAR) && far((folk && folk.here.filter(o => o !== out)) || [], 1);
    }
    // The place it has today, whoever asks.
    function morning(zone) {
      const l = H.gardenLand.catLand(zone).spots.filter(q => !q.seat && (q.kind === 'grass' || (q.look && q.look.what === 'tower'))); if (!l.length) return null;
      const of = d => hash(`dori|${d}`), n = of(today()) + (of(today()) % l.length === of(today() - 1) % l.length ? 1 : 0); for (let i = 0; i < l.length; i++) { const q = l[(n + i) % l.length]; if (fixed(q, zone)) return { x: q.x, z: q.z, yaw: q.look ? heading(q.look.x, q.look.z, q.x, q.z) : heading(q.x, q.z, 0, 2) + ((n >>> 8) % 100 / 100 - 0.5) }; } return null;
    }
    // (only what is the same for everybody: not who is where just now)
    const fixed = (q, zone) => { const site = G.site(zone); return site.PLOTS.every(k => Math.hypot(k.x - q.x, k.z - q.z) > 1.25) && (zone !== 1 || G.PADS.every(k => Math.hypot(k.x - q.x, k.z - q.z) > G.PAD.r + 0.7)); };

    // ==================== seen or not ====================
    const view = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere();
    const sees = (x, z, more = 0) => { ball.center.set(x, 0.6, z); ball.radius = 1 + more; return view.intersectsSphere(ball); };
    function put(x, z, yaw) { at.x = out.x = x; at.z = out.z = z; at.yaw = out.yaw = yaw; model.root.position.set(x, 0, z); model.root.rotation.y = yaw; }
    function face(q = me) { model.head.rotation.y = clamp(turnTo(heading(at.x, at.z, q.x, q.z), at.yaw), -NECK, NECK); }
    const skyNow = (now, first) => ((first || world.sky) && H.sky && H.sky.on(settings) ? H.sky.at(settings, now).kind : 'clear');
    function hat() { const w = out.sky === 'rain' ? 'leaf' : out.sky === 'petals' || today() % 3 === 0 ? 'flower' : null; if (w !== worn) { worn = w; model.wear(w); } }
    // A small step toward me, or past what is in the way. Where a picnic has been spread it makes room.
    function step() {
      const mat = mats().find(q => Math.hypot(q.x - at.x, q.z - at.z) < 1.7);
      if (mat) {
        for (let i = 0; i < 24; i++) { const f = forward(heading(mat.x, mat.z, at.x, at.z) + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * TAU / 24), x = mat.x + f.x * 1.9, z = mat.z + f.z * 1.9; if (!sees(x, z, 0.5) && free(x, z)) { put(x, z, heading(x, z, mat.x, mat.z)); face(); return; } }
        return;
      }
      const d = Math.hypot(me.x - at.x, me.z - at.z), to = heading(at.x, at.z, me.x, me.z), long = Math.min(STEP[0] + Math.random() * (STEP[1] - STEP[0]), d - NEAR); if (long < 0.12) return;
      for (const by of [0, 0.5, -0.5, 1, -1]) {
        const f = forward(to + by), x = at.x + f.x * long, z = at.z + f.z * long;
        if (Math.hypot(me.x - x, me.z - z) < NEAR || Math.hypot(home.x - x, home.z - z) > FAR || sees(x, z, 0.5) || !free(x, z)) continue;
        put(x, z, at.yaw + clamp(turnTo(heading(x, z, me.x, me.z), at.yaw), -BODY, BODY)); memory.set(room.id, { day: today(), x, z, yaw: at.yaw }); return;
      }
    }

    // ==================== every picture ====================
    function update(dt, now = Date.now()) {
      if (!room || !model || world.room !== room) return; clock += dt; out.picnic = mats().some(q => Math.hypot(q.x - at.x, q.z - at.z) < 4.5); out.sky = skyNow(now);
      M.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse); view.setFromProjectionMatrix(M);
      if (held || h.moving() || h.anyOpen() || h.arranging() || sees(at.x, at.z, 0.4)) { unseen = 0; return; }
      unseen += dt; if (unseen < 0.5) return; hat(); if (out.sky === 'stars') return; face();
      if ((wait -= dt) < 0) { wait = AFTER[0] + Math.random() * (AFTER[1] - AFTER[0]); step(); }
    }
    function enter(next) {
      leave(); if (!next || next.kind !== 'garden' || G.zoneOf(next.id) !== zoneToday()) return; home = morning(G.zoneOf(next.id)); if (!home) return;
      try { if (!model) model = H.picnicThings.dori(THREE); } catch (e) { console.error('hall dori error:', e); return; }
      room = next; const had = memory.get(room.id), was = had && had.day === today() && Math.hypot(had.x - me.x, had.z - me.z) > NEAR && free(had.x, had.z) ? had : home; out.high = model.high || 1.05; out.sky = skyNow(Date.now(), true);       // (what the world says of it comes with the first picture)
      put(was.x, was.z, was.yaw); world.scene.add(model.root); unseen = 0; wait = AFTER[0];
      if (near) for (let i = 0; i < 96; i++) { const a = me.yaw + (i % 2 ? -1 : 1) * Math.ceil(i % 24 / 2) * TAU / 24, f = forward(a), far = 2.6 + 1.2 * Math.floor(i / 24), x = me.x + f.x * far, z = me.z + f.z * far; if (free(x, z)) { put(x, z, heading(x, z, me.x, me.z)); home = { ...at }; break; } }
      hat(); face();
    }
    function leave() { if (model) model.root.removeFromParent(); room = null; held = false; }
    one.enter = enter; one.update = update; if (folk && folk.join) folk.join(one);
    const dori = {
      get here() { return one.on ? { x: at.x, z: at.z, yaw: at.yaw } : null; },
      get debug() { return H.isLocal ? { at, out, free, morning, sees, step, zoneToday, get home() { return home; }, get model() { return model; }, get unseen() { return unseen; }, get wait() { return wait; }, set wait(s) { wait = s; } } : null; },
    };
    if (H.isLocal) H.dori.made = dori;
    return dori;
  }
})(window.Hall = window.Hall || {});
