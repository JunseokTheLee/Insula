// Hall.catMate — a cat that belongs to somebody (2026-12-26): mine and those of
// the others, at home in an atelier or out and about beside its owner. The
// agreement is in js/hall-cat-plan.js. How a cat looks and moves its limbs is
// js/hall-cat-body.js; here is where it goes, when, and what it feels like
// doing. Needs hall-core.js, hall-cat-plan.js, hall-cat-body.js. Only js/hall.js
// calls create, enter, leave, update, others, heard and tapped.
//
// Besides what is agreed there:
//   mates.c                 what the others are told of my cat (Hall.catPlan.write), or undefined
//   mates.here              the cats that can be seen here, as js/hall-world.js picks them: { x, y, z, mate: true, mine, id, owner, state }
//   mates.trick(key) -> bool      one of TRICKS (the others see it) or EVENTS (only I do). It comes to me first. 'hold' and 'lap' last
//                           until mates.put(), until the same is asked for again, or I do something that needs my hands
//   mates.held              'arms' | 'lap' | null · mates.put()   down on the floor
//   mates.pet() -> spot     as Hall.cats.pet: for actors.pet(null, spot); null: it is not beside me or busy
//   mates.feed({ key }) -> spot   as Hall.cats.feed: for actors.treat(null, key, spot); it eats it up there. null: not near enough or busy
//   mates.play() -> bool    a game with it: one of its toys at home, else something of its own
//   mates.mood(key)         one of MOODS · mates.arrived   where it was to lead me it is now · mates.apart   metres from me to it
//   mates.stay(on)          I have pressed it: it does nothing of itself, and does not stroll off, until I leave it alone
//   mates.task · mates.take(name) -> bool · mates.free(name)      who is moving it just now: 'walk' (js/hall-cat-walk.js shows a way), 'nose' (js/hall-cat-nose.js),
//                           'fetch', or null. take: true, and it is mine to move until mates.task says another name: then hands off, lead(null) included
//   mates.sniff({ x, z }) -> bool     its nose to the floor, then up toward there: on its own feet, when it is doing nothing else
//   mates.errand(steps) -> bool   it is off for something of its own (js/hall-cat-fruits.js), if it has nothing else in mind: steps as below, carried out
//                           wherever I go meanwhile. mates.mine.doing is 'errand' as long as nothing has come between
//   mates.beside(r) · mates.stands(x, z) · mates.unseen({ x, z })      a place for it beside me; whether a cat can stand there; whether it is off my screen
//   mates.all               every cat here that belongs to somebody and has its body, seen or not: { cat, id, mine, who(), x, z, yaw, body, doing, … }. With m.pal a function (dt)
//                           it is that which moves it, frame after frame, until something else is wanted of it (js/hall-cat-pals.js): m.pal is null then
//   mates.busyWith(m)       it has something to do, and no time for a friend · mates.feet   how it gets about: { aim, walk, face, plan, isFree, clear, hidden, veiled, notice }
//   mates.host              the cat that lives in the atelier I am visiting, or null
//   mates.still()           how the cats of the others are just now, for a photograph (as cats.still in js/hall-cat.js). One that is in somebody's
//                           arms or on their lap sits where they are: they themselves are on no picture but their own
//   mates.brought(owner, key, by) -> spot      somebody visiting has laid a treat before themselves for the cat at home here (by: their
//                           person of actors, or me): it looks for a while, comes, eats, rubs against them. For actors.treat. null: not just now
//   mates.strokes(owner, by) -> spot           …strokes it; as mates.pet
//
// WHAT IT DOES OF ITSELF is the heart of it (whim): now and then, when I stand
// still and nothing else goes on, it comes to me and rubs against my leg, rolls
// over, brings a flower, dances. What and how often follows from its character
// and from what it has learnt; never twice the same running, never while I am
// reading, choosing or watering. At home it lives by itself all the while (live).
//
// NOTHING OF THIS IS SENT. Each browser works out where a cat is from where its
// owner is. Only a trick is one message, and of those it does by itself at most
// one in TELL seconds, when somebody is near enough to see it.
//
// A cat walks where a doll can: along world.route, and never into anything that
// world.settle keeps it out of, nor through the flowers of the garden. Waiting it
// sits where the camera sees it beside my doll, never before a picture that is
// being looked at, nor where somebody stands or sits down.
"use strict";
(function (H) {
  const P = H.catPlan; if (!P) return;
  const { TAU, clamp, lerp, turnTo, smooth, heading, forward } = H.util;

  const R = 0.16;                         // m: keeps this far from walls and furniture
  const NEAR = 1.6;                       // m: beside me
  const LOST = 8, STUCK = 2.6;            // m and s after which it turns up near its owner instead of walking all the way
  const AHEAD = 3.4, AGAIN = 2.1;         // m: so far ahead it stops and waits; so near and it goes on
  const TELL = 30, SEEN = 7;              // s between two of its own tricks that the others are told of; m from which they could see one
  const HOME = [40, 75], OUT = [42, 80];  // s from one whim to the next
  const FINE = 4, SHOWN = 8;              // so many cats are drawn in every detail, so many at all
  const HEARD = 6;                        // m its voice carries
  const HOP = 0.55;                       // s up into my arms, and down
  const TURN = 5.2, PULL = 6;             // rad/s; m/s²
  const NATURE = { sweet: 0, playful: 1, sleepy: 2, curious: 3 }, EAGER = [0.8, 0.85, 1.35, 1];
  // What it may do of itself → how gladly by character, how near it comes for it, what it takes: art (I look at a picture), cat (another
  // one is by), garden, seat, floor (I stand). Those of TRICKS only when learnt, those of EVENTS from the number of tricks given there.
  const WHIMS = {
    near: [[4, 2, 2, 2], 0.72], rub: [[5, 2, 3, 2], 0.56, 'floor'], bump: [[4, 2, 2, 2], 0.60, 'floor'], belly: [[3, 1, 4, 1], 0.85], knead: [[3, 1, 4, 1], 0.62], lap: [[14, 7, 14, 7], 0.7, 'seat'],
    sit: [[1, 1, 1, 1], 0.75], paw: [[1, 2, 1, 2], 0.62], highfive: [[1, 3, 0, 2], 0.62], spin: [[1, 4, 0, 1], 0.85], bring: [[3, 3, 1, 3], 0.66], jump: [[0, 4, 0, 2], 0.95], fetch: [[0, 4, 0, 1], 0.8],
    stand: [[1, 2, 0, 3], 0.66], dance: [[1, 3, 0, 1], 0.95], roll: [[2, 2, 3, 1], 0.9], butterfly: [[1, 3, 0, 4], 1.0, 'garden'], find: [[0, 2, 0, 3], 0.95, 'garden'],
    admire: [[2, 1, 2, 6], 0.72, 'art'], pose: [[1, 2, 1, 2], 0.8, 'art'], hello: [[5, 5, 1, 5], 0.5, 'cat'], stretch: [[1, 1, 4, 1], 0.8],
  };
  const CALM = new Set(['near', 'rub', 'admire', 'pose', 'sit', 'lap', 'stretch']);      // what does not disturb somebody before a picture
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), any = l => l[Math.floor(Math.random() * l.length)], between = ([a, b]) => a + Math.random() * (b - a);
  const drawn = list => { let n = Math.random() * list.reduce((s, k) => s + k[1], 0); for (const k of list) if ((n -= k[1]) < 0) return k[0]; return list.length ? list[list.length - 1][0] : null; };

  H.catMate = { create };
  function create(h) {
    const { THREE, world, actors, sound, reduced } = h, me = actors.me, root = new THREE.Group(); root.name = 'mates'; world.scene.add(root);
    let own = null, mine = null, room = null, calmed = false, told = 0, clock = 0, ranks = 0, softs = [], softAt = 0, list = [], made = false, again = false, home = null;       // home: what stands in the atelier I am in
    const others = new Map(), hosts = new Map();                 // owner's id → cat; those at home where I am visiting

    // ---------- one cat ----------
    // who() is its owner as they are here now, or null; m.steps: what it has made up its mind to do, one after the other.
    function mate(cat, id, who) {
      return { cat, id, who, mate: true, mine: id === 'mine', owner: id, body: null, x: 0, y: 0, z: 0, yaw: 0, v: 0, doing: 'stand', steps: [], path: null, pace: 1, side: Math.random() < 0.5 ? -1 : 1, whim: 9 + Math.random() * 9, last: [], wait: null, t: 0, down: null,
        nest: null, pop: 0, bye: 0, lost: 0, leads: null, held: 0, eating: false, stroked: false, meal: null, called: 0, pal: null, nature: NATURE[(P.kind(cat.kind) || {}).character] || 0,
        get state() { const s = this.body ? this.body.state : 'stand'; return this.eating ? 'eat' : s === 'run' ? 'walk' : s === 'curl' || s === 'loaf' ? 'sleep' : s === 'watch' ? 'sit' : s; } };
    }
    // Its coat is painted beforehand, a little at a time, and then it is put together: never two in one frame.
    function embody(m) {
      if (m.body || made || m.warm === 1) return; made = true;
      if (!m.warm) { m.warm = 1; const go = () => { m.warm = 2; }; if (H.catBody.ready) H.catBody.ready(THREE, m.cat.kind).then(go, go); else { if (H.catBody.warm) H.catBody.warm(THREE, m.cat.kind); go(); } return; }
      m.body = H.catBody.create({ THREE, kind: m.cat.kind }); root.add(m.body.root); dress(m); write(m); m.body.root.scale.setScalar(0.001); m.pop = 0.001;
      m.body.onSound = name => { const n = clamp(1.1 - dist(m, me) / HEARD, 0, 1) * (m.mine ? 0.8 : 0.45); if (n > 0.04) sound.play(name, n, m.cat.kind); };
    }
    function dress(m) { if (m.body) m.body.wear({ ...(m.cat.wear || {}), patches: m.mine ? (h.look() || {}).patches : ((m.who() || {}).look || {}).patches }); }
    function away(m) { if (!m) return; if (m.nest) letGo(m); if (m.meal) m.meal.model.removeFromParent(); if (m.body) m.body.dispose(); m.body = null; }
    function write(m) { const a = m.body.at; a.x = m.x; a.y = m.y; a.z = m.z; a.yaw = m.yaw; }
    function read(m) { const a = m.body.at; m.x = a.x; m.y = a.y; m.z = a.z; m.yaw = a.yaw; }

    // ---------- the floor ----------
    // Out of the walls and out of the flowers.
    function keep(x, z, r = R) {
      let q = world.settle(x, z, r);
      for (const s of softs) { const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz), need = s.r + r; if (d < need && d > 1e-3) q = world.settle(s.x + dx * need / d, s.z + dz * need / d, r); }
      return q;
    }
    const isFree = (x, z, r = R) => { const q = keep(x, z, r); return Math.hypot(q.x - x, q.z - z) < 0.03; };
    const clear = (a, b) => { const n = Math.ceil(dist(a, b) / 0.16); for (let i = 1; i <= n; i++) if (!isFree(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), R - 0.03)) return false; return true; };
    function flowers() {
      softs = []; const g = h.garden(), G = H.gardenPlan; if (!room || room.kind !== 'garden' || !g || !G) return;
      for (const p of g.plants || []) { const q = G.plot(p.plot); if (q) softs.push({ x: q.x, z: q.z, r: q.size === 'flower' ? 0.14 : 0.2 }); }
    }
    const eye = new THREE.Vector3();
    function hidden(q) { eye.set(q.x, 0.2, q.z).project(world.camera); return eye.z > 1 || Math.abs(eye.x) > 1.12 || Math.abs(eye.y) > 1.15; }
    // Under the round buttons for what one feels and for the camera (js/hall-feel-tray.js, js/hall-atelier-photo.js), which on a phone held upright lie right beside my doll.
    let veil = null, veilAt = -9;
    function veiled(q) {
      if (clock - veilAt > 0.5) { veilAt = clock; const all = [...document.querySelectorAll('.hallf')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()), side = (k, f) => f(...all.map(e => e[k])), r = all.length ? { left: side('left', Math.min), right: side('right', Math.max), top: side('top', Math.min), bottom: side('bottom', Math.max) } : null, b = r && world.renderer.domElement.getBoundingClientRect(); veil = r && b.width ? { l: r.left - b.left, r: r.right - b.left, t: r.top - b.top, b: r.bottom - b.top, w: b.width, h: b.height } : null; }
      if (!veil) return false; const cam = world.camera, far = Math.hypot(cam.position.x - q.x, cam.position.y - 0.2, cam.position.z - q.z), half = 0.36 / far * cam.projectionMatrix.elements[5] * veil.h / 2;
      eye.set(q.x, 0.2, q.z).project(cam); const x = (eye.x + 1) / 2 * veil.w, y = (1 - eye.y) / 2 * veil.h; return eye.z < 1 && x > veil.l - half && x < veil.r + half && y > veil.t - half && y < veil.b + half;
    }
    // On such a screen that whole side is narrow: rather to the left of me.
    function tight(q) { if (!veil || veil.h <= veil.w || veil.l < veil.w / 2) return false; const a = eye.set(me.x, 0.2, me.z).project(world.camera).x; return eye.set(q.x, 0.2, q.z).project(world.camera).x > a + 0.05; }
    const crowd = () => actors.people;
    const cats = () => list;

    // Where it stands or sits beside somebody: r away, seen by the camera, before no picture and in nobody's way.
    function beside(m, o, r = 0.74, sees = true) {
      const cam = sees ? heading(o.x, o.z, world.camera.position.x, world.camera.position.z) : null, art = o.art ? heading(o.x, o.z, o.art.x, o.art.z) : null, box = sees && h.box && h.box().at, cam3 = world.camera.position, wild = (h.cats() && h.cats().here) || []; let best = null, least = Infinity;
      for (const d of [r, r + 0.24]) for (let i = 0; i < 16; i++) {
        const yaw = i * TAU / 16, f = forward(yaw), q = { x: o.x + f.x * d, z: o.z + f.z * d }; if (!isFree(q.x, q.z)) continue;
        let bad = dist(q, m) * 0.32 + (d - r) * 1.2; if (cam != null) { const c = Math.cos(yaw - cam); bad += Math.abs(c) * 0.5 + (c < 0 ? -c * 0.9 : 0); }
        if (art != null) bad += Math.max(0, Math.cos(yaw - art) + 0.1) * 4; else if (o.seat) bad += Math.max(0, -Math.cos(yaw - o.yaw)) * 2;
        for (const p of crowd()) if (dist(p, o) > 0.1) bad += Math.max(0, 0.7 - dist(p, q)) * 9;
        for (const c of cats()) if (c !== m) bad += Math.max(0, 0.55 - dist(c, q)) * 9; for (const c of wild) bad += Math.max(0, 0.55 - dist(c, q)) * 9;
        for (const k of world.doors) bad += Math.max(0, 1.1 - dist(k, q)) * 4;
        if (sees && o === me) bad += veiled(q) ? 1.8 : tight(q) ? 0.75 : 0;
        if (box && dist(q, box) < 1.6 && toLine(box, cam3, q) < 0.42) bad += 1.6;    // not behind the present box
        if (toLine(o, m, q) < 0.34) bad += 0.5;                                     // not straight through whoever it is
        if (bad < least) { least = bad; best = { ...q, yaw: heading(q.x, q.z, o.x, o.z) }; }
      }
      return best || { ...keep(o.x + 0.6, o.z), yaw: 0 };
    }
    const toLine = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / l, 0, 1) : 0; return Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z); };

    // ---------- on its feet ----------
    // Between the furniture of an atelier a cat gets through where no doll does: its own way there, over a net of places STEP apart.
    const STEP = 0.2; let net = null;
    function weave() {
      const { w, d } = H.atelierPlan.size(home.level), nx = Math.floor((w - 0.4) / STEP) + 1, nz = Math.floor((d - 0.4) / STEP) + 1, x0 = -(nx - 1) * STEP / 2, z0 = -(nz - 1) * STEP / 2, open = new Uint8Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) open[j * nx + i] = isFree(x0 + i * STEP, z0 + j * STEP) ? 1 : 0; net = { nx, nz, x0, z0, open, state: home.state };
    }
    function among(a, b) {
      if (!net || net.state !== home.state) weave(); const { nx, nz, x0, z0, open } = net, spot = n => ({ x: x0 + (n % nx) * STEP, z: z0 + Math.floor(n / nx) * STEP });
      const at0 = q => { const ci = Math.round((q.x - x0) / STEP), cj = Math.round((q.z - z0) / STEP); let best = -1, least = 9; for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && open[j * nx + i]) { const d = dist(spot(j * nx + i), q); if (d < least) { least = d; best = j * nx + i; } } return best; };
      const s = at0(a), e = at0(b); if (s < 0 || e < 0) return null; const cost = new Float32Array(nx * nz).fill(Infinity), prev = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz), heap = [s]; cost[s] = 0;
      const goal = spot(e), guess = n => cost[n] + dist(spot(n), goal);
      while (heap.length) {
        let k = 0; for (let i = 1; i < heap.length; i++) if (guess(heap[i]) < guess(heap[k])) k = i; const n = heap.splice(k, 1)[0]; if (n === e) break; if (done[n]) continue; done[n] = 1; const i = n % nx, j = Math.floor(n / nx);
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const x = i + di, z = j + dj, q = z * nx + x; if ((!di && !dj) || x < 0 || z < 0 || x >= nx || z >= nz || !open[q] || done[q] || (di && dj && (!open[j * nx + x] || !open[z * nx + i]))) continue;
          const c = cost[n] + (di && dj ? 1.414 : 1) * STEP; if (c < cost[q] - 1e-6) { cost[q] = c; prev[q] = n; heap.push(q); }
        }
      }
      if (e !== s && prev[e] < 0) return null; const way = [b]; for (let n = e; n >= 0; n = prev[n]) way.unshift(spot(n));
      const out = []; let from = a; for (let i = 0; i < way.length;) { let j = way.length - 1; while (j > i && !clear(from, way[j])) j--; out.push(way[j]); from = way[j]; i = j + 1; } return out;
    }
    function aim(m, to, pace) { m.goal = { x: to.x, z: to.z }; m.pace = pace; m.path = clear(m, to) ? [m.goal] : (home && among(m, m.goal)) || world.route(m.x, m.z, to.x, to.z); }
    function face(m, yaw, dt, rate = TURN) { const by = turnTo(yaw, m.yaw), s = rate * dt; m.yaw += clamp(by, -s, s); return Math.abs(by) <= s; }
    // One frame along its way; true: it is there.
    function walk(m, dt, through = false) {
      const p = m.path; if (!p || !p.length) { m.v = 0; return true; }
      let left = dist(m, p[0]); while (p.length > 1 && left < 0.22) { p.shift(); left = dist(m, p[0]); }
      for (let i = 1; i < p.length; i++) left += dist(p[i - 1], p[i]); if (left < 0.045) { m.v = 0; m.path = null; return true; }
      const to = heading(m.x, m.z, p[0].x, p[0].z) + (m.lost > 0.3 ? 1.1 * m.side : 0), off = Math.abs(turnTo(to, m.yaw)), near = dist(m, p[0]); face(m, to, dt, TURN + m.v * 2.2);
      const want = Math.min(m.pace, Math.sqrt(2 * PULL * left) * 0.8 + 0.04) * (off > 1.1 ? 0 : off > 0.5 ? 0.45 : 1); m.v += clamp(want - m.v, -PULL * 2 * dt, PULL * dt);
      const step = Math.min(m.v * dt, near), f = off < 0.35 && m.lost <= 0.3 ? { x: (p[0].x - m.x) / (near || 1), z: (p[0].z - m.z) / (near || 1) } : forward(m.yaw), x = m.x + f.x * step, z = m.z + f.z * step;
      if (through) { m.x = x; m.z = z; } else { const q = keep(x, z, R - 0.03); m.x = q.x; m.z = q.z; }
      m.lost = m.v > 0.2 && dist(m, p[0]) > near - step * 0.3 ? m.lost + dt : Math.max(0, m.lost - dt); return false;
    }
    const pose = (m, how) => { m.v = 0; m.body.rest(how); };

    // ---------- what it has made up its mind to do ----------
    // Steps: { go: {x, z}, pace, through } { turn: yaw } { rest: how, for: s, look } { play: key, at: () => point } { jump: {x, y, z} } { run: f } { carry: key | null }
    // Called away in the middle of a leap it lands first, and knows how it gets down from there.
    function landing(m) { const s = m.steps[0]; if (s && s.begun && s.jump) m.down = s.jump.y > 0.05 ? s.from || m.down : null; }
    function plan(m, doing, steps) { landing(m); if (m.down && !(steps[0] && steps[0].stays)) steps = [{ jump: m.down }, ...steps]; m.steps = steps; m.doing = doing; m.path = null; m.wait = null; m.t = 0; m.body.look(null); m.body.carry(null); }
    // Something is wanted of it: it leaves its friend, in the middle of whatever they were about.
    function quit(m) { if (!m || !m.pal) return; m.pal = null; if (m.body.busy) { m.body.stop(); read(m); } m.path = null; m.body.look(null); }
    // One that lives here may be called away from what it does by itself, one that is out only waits.
    const LIVES = new Set(['sleep', 'window', 'stroll', 'near', 'play', 'stretch']);
    const busyWith = m => !m.body || !!(m.bye || m.nest || m.meal || m.pet || m.leads || m.greets != null || m.pop < 1 || (m.steps.length && m.doing !== 'pal' && !(atHome(m) && LIVES.has(m.doing))) || (!m.pal && m.body.busy && !atHome(m))) || (m.mine && (calmed || !!doing() || !!h.arranging()));
    function drop(m) { landing(m); m.steps = []; m.path = null; m.t = 0; m.lost = 0; if (m.body) { m.body.carry(null); m.body.look(null); } }
    function carryOut(m, dt) {
      const s = m.steps[0], b = m.body, first = !s.begun; s.begun = true; s.t = (s.t || 0) + dt; let done = false;
      if (s.go) { if (first) { const to = typeof s.go === 'function' ? s.go() : s.go; if (!to) done = true; else { b.rest('stand'); if (s.through) { m.path = [to]; m.pace = s.pace; } else aim(m, to, s.pace || 1.1); } } if (!done) done = walk(m, dt, s.through) || s.t > 14 || m.lost > STUCK; }
      else if (s.turn != null) { if (first) b.rest('stand'); done = face(m, typeof s.turn === 'function' ? s.turn() : s.turn, dt, 3.6) || s.t > 2; }
      else if (s.rest) { if (first || s.rest !== 'stretch') pose(m, s.rest); if (s.look) { const q = s.look(); if (q) b.look(q.x, q.y == null ? 0.6 : q.y, q.z); else b.look(null); } done = s.t >= s.for; if (done) b.look(null); }
      else if (s.play) { if (first) { const n = b.play(s.play, s.at ? s.at() : undefined); if (!n) done = true; else if (s.on) s.on(); } else done = !b.busy; }
      else if (s.jump) { if (first) { if (!b.jump(s.jump)) { Object.assign(m, s.jump); m.y = s.jump.y || 0; done = true; } } else done = !b.busy; if (done) m.down = s.jump.y > 0.05 ? s.from || m.down : null; }
      else if ('carry' in s) { b.carry(s.carry); done = true; }
      else { s.run(); done = m.steps[0] !== s ? false : true; }
      if (done && m.steps[0] === s) m.steps.shift();
    }
    // Where its eyes and paws turn to: the face of whoever it is for.
    const faceOf = o => ({ x: o.x, y: 0.62 + (o.seat ? 0.2 : 0), z: o.z });
    // My doll looks round to it.
    function notice(o, m, seconds = 2.5) { if (o && o.doll && !o.walking && !o.petting && !o.eat && !o.busy) { o.watch = m; o.looking = seconds; o.doll.lookAt(m.x, m.z); } }

    // ---------- whims ----------
    const learnt = (m, key) => (m.cat.tricks || []).includes(key);
    function pause(m) { const n = (m.cat.tricks || []).length; return between(atHome(m) ? HOME : OUT) * EAGER[m.nature] * (1.15 - 0.45 * Math.min(1, n / 12)); }
    const at = o => (o && (o.eat || o.petting || o.hop || (o.busy && /^(water|flower|give|pet)$/.test(o.busy.name)) || o.size < 0.9) ? null : o);
    // Whether somebody has a moment for it.
    function idle(o) {
      if (!at(o) || o.walking || !(o.still > 1.2) || o.path) return false; if (o !== me) return true;
      return h.ready() && !h.anyOpen() && !calmed && !document.hidden && !h.garden().holding && !h.arranging() && !document.querySelector('.modal-overlay.open');
    }
    function whim(m, o) {
      const n = (m.cat.tricks || []).length, other = nextCat(m, o), yard = room.kind === 'garden', art = o.art;
      const may = ([key, [likes, , need]]) => {
        const e = P.EVENTS.find(k => k.key === key); if (P.trick(key) && !learnt(m, key)) return 0; if (e && e.from > n) return 0; if (m.last.includes(key)) return 0; if (art && !CALM.has(key)) return 0;
        if (need === 'art' ? !art : need === 'cat' ? !other : need === 'garden' ? !yard : need === 'seat' ? !o.seat : need === 'floor' ? !!o.seat : false) return 0; return likes[m.nature] * (key === 'near' ? 1.6 - Math.min(1, n / 10) : 1);
      };
      const key = drawn(Object.entries(WHIMS).map(k => [k[0], may(k)]).filter(k => k[1] > 0)); if (!key) return;
      m.last = [key, ...m.last].slice(0, 2); show(m, o, key, { own: true, other });
    }
    const nextCat = (m, o) => cats().filter(c => c !== m && c.body && !c.nest && !c.steps.length && !c.pal && dist(c, o) < 2.6).sort((a, b) => dist(a, m) - dist(b, m))[0] || null;
    // It comes to o and does it. own: by itself.
    function show(m, o, key, { own: self = false, other = null, then = null } = {}) {
      const r = (WHIMS[key] || [0, 0.75])[1], look = () => faceOf(o), told = () => { if (self) tell(m, key); notice(o, m, 3); if (then) then(); };
      if (key === 'lap' || key === 'hold') { const spot = beside(m, o, 0.62); plan(m, 'show', [{ go: spot, pace: 1.2 }, { turn: () => heading(m.x, m.z, o.x, o.z) }, { run: () => { if (cuddle(m, o, key === 'lap' ? 'lap' : 'arms')) told(); } }]); return; }
      if (key === 'hello') { const f = forward(heading(other.x, other.z, m.x, m.z)), to = keep(other.x + f.x * 0.5, other.z + f.z * 0.5), nose = c => () => ({ x: c.x, y: 0.18, z: c.z }); plan(m, 'show', [{ go: to, pace: 0.9 }, { play: 'hello', at: nose(other), on: () => { if (!other.steps.length && !other.body.busy && !other.down) plan(other, 'show', [{ play: 'hello', at: nose(m) }]); } }, { rest: 'sit', for: 1.5, look: nose(other) }]); return; }
      const spot = beside(m, o, r), art = o.art, come = { go: spot, pace: self ? 1.0 : 1.7 }, end = { rest: key === 'sit' || key === 'near' ? 'sit' : 'stand', for: key === 'near' ? 6 : 1.4, look };
      if (key === 'near') { plan(m, 'show', [come, { turn: () => heading(m.x, m.z, o.x, o.z) }, { run: () => { m.body.mood(any(['glad', 'love', 'curious'])); told(); } }, end]); return; }
      if (key === 'stretch') { plan(m, 'show', [come, { rest: 'stretch', for: 3.6 }, end]); return; }
      if ((key === 'admire' || key === 'pose') && art) { plan(m, 'show', [come, { play: key, at: () => (key === 'admire' ? { x: art.x, y: art.y || 1.4, z: art.z } : look()), on: told }]); return; }
      if (key === 'bring' && self) {        // off it goes, and back with something in its mouth
        const far = errand(m, o); plan(m, 'show', [...(far ? [{ go: far, pace: 1.7 }, { rest: 'stand', for: 0.8 }] : []), { carry: any(['flower', 'fish', 'ball']) }, { ...come, pace: 1.5 }, { turn: () => heading(m.x, m.z, o.x, o.z) }, { carry: null }, { play: 'bring', at: look, on: told }, end]); return;
      }
      // For the ball it needs a metre and more behind it.
      if (key === 'fetch') { const f = forward(heading(o.x, o.z, spot.x, spot.z)); if (!clear(spot, { x: spot.x + f.x * 1.25, z: spot.z + f.z * 1.25 })) key = self ? 'near' : key; if (key === 'near') { show(m, o, key, { own: self }); return; } }
      const event = !P.trick(key); plan(m, 'show', [come, { play: key, at: look, on: told }, ...(event ? [] : [{ run: () => { if (Math.random() < 0.5) m.body.mood(any(['proud', 'glad', 'love'])); } }]), end]);
    }
    function errand(m, o) { for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, d = 1.8 + Math.random() * 1.6, q = { x: o.x + Math.sin(a) * d, z: o.z + Math.cos(a) * d }; if (isFree(q.x, q.z) && world.doors.every(k => dist(k, q) > 1.2) && clear(m, q)) return q; } return null; }
    // The others are told of a trick of mine: always when I have asked for it, of its own ones only now and then.
    function tell(m, key, asked = false) {
      if (!m.mine || !own || !own.out || !P.trick(key) || !actors.peers.size) return; if (!asked && (clock - told < TELL || ![...actors.peers.values()].some(p => dist(p, m) < SEEN))) return;
      told = clock; const net = h.net(); if (net) net.act({ type: 'mate', do: key });
    }

    // ---------- in somebody's arms, on their lap ----------
    // going: whoever it is may be on their way (as they came through the door, they still are).
    function cuddle(m, o, which, going = false) {
      if (!at(o) || (o.walking && !going) || !o.doll || !o.doll.cradle || dist(m, o) > 1.5 || (which === 'lap') !== !!o.seat) return false;
      if (m.meal) { m.meal.model.removeFromParent(); m.meal = null; m.eating = false; } if (m.pet && m.pet.by !== o) { m.pet.over = true; m.pet.to = Math.min(m.pet.to, Date.now() + 300); }      // (what a visitor was about with it is over)
      drop(m); m.body.stop(); m.nest = { which, o, t: 0, back: false, from: { x: m.x, y: m.y, z: m.z, yaw: m.yaw } }; m.down = null; m.doing = which === 'lap' ? 'lap' : 'held'; o.doll.cradle(which); m.body.rest('held'); return true;
    }
    function letGo(m) { const n = m.nest; m.nest = null; if (n && n.o.doll && n.o.doll.cradle) n.o.doll.cradle(null); if (m.body) m.body.rest('stand'); m.y = 0; }
    function put(m) { const n = m.nest; if (!n || n.back) return; n.back = true; n.t = 0; n.from = { x: m.x, y: m.y, z: m.z, yaw: m.yaw }; n.to = beside(m, n.o, 0.66); n.o.doll.cradle(null); }
    const NEST = {}, ease = k => smooth(clamp(k, 0, 1));
    function nestle(m, dt) {
      const n = m.nest, o = n.o; n.t += dt;
      if (!n.back && (!at(o) || o.gone || (n.which === 'lap' && !o.seat))) {
        // Sitting down with it in my arms it slides onto my lap.
        if (n.which === 'arms' && o.hop && !o.eat && !o.petting) { if (o.seat) n.sits = true; } else put(m);
      }
      if (!n.back && n.which === 'arms' && o.seat && !o.hop) { n.which = 'lap'; o.doll.cradle('lap'); n.t = 0; n.from = { x: m.x, y: m.y, z: m.z, yaw: m.yaw }; m.doing = 'lap'; }
      const k = ease(n.t / HOP); let to = n.back ? { ...n.to, y: 0 } : o.doll.nest(n.which, NEST); m.v = 0;
      // Asleep on a lap it does not go along with every sway of the shoulders above it, or its feet would be walking.
      if (!n.back && n.which === 'lap') { const s = n.lies, u = 1 - Math.exp(-dt * 1.5); n.lies = s && k === 1 ? { x: lerp(s.x, to.x, u), y: to.y, z: lerp(s.z, to.z, u) } : { x: to.x, y: to.y, z: to.z }; to = n.lies; to.yaw = o.yaw - Math.PI / 2; }
      m.x = lerp(n.from.x, to.x, k); m.z = lerp(n.from.z, to.z, k); m.y = lerp(n.from.y, to.y, k) + 0.16 * Math.sin(Math.PI * k) * (k < 1 ? 1 : 0); m.yaw = n.from.yaw + turnTo(to.yaw, n.from.yaw) * k;
      if (n.back) { if (n.t >= HOP) { letGo(m); m.whim = Math.max(m.whim, 20); } return; }
      m.body.rest(k < 1 || n.which === 'arms' ? 'held' : 'curl'); n.purr = (n.purr || 1.2) - dt; if (n.purr < 0 && m.body.onSound) { n.purr = 5 + Math.random() * 4; m.body.onSound('purr'); }
    }

    // ---------- beside its owner ----------
    const moved = m => clock - (m.shy || -99) > 9;             // (where there is no better place it does not look for one all the time)
    function tag(m, o, dt) {
      const d = dist(m, o), moves = o.walking || o.path || Math.hypot(o.vx || 0, o.vz || 0) > 0.2, coming = o.path && o.path.length && dist(o.path[o.path.length - 1], m) < 1.25;
      if (coming) { if (m.path) { m.path = null; m.wait = null; } m.body.look(o.x, 0.7, o.z); face(m, heading(m.x, m.z, o.x, o.z), dt, 3); m.v = 0; m.doing = 'wait'; return; }        // somebody is on their way to it: it stays where it is
      if (moves) {
        m.wait = null; m.doing = 'follow'; m.body.look(null); m.t -= dt;
        if (m.t <= 0 || !m.path) {
          m.t = 0.16; const speed = Math.hypot(o.vx || 0, o.vz || 0), yaw = speed > 0.3 ? heading(0, 0, o.vx, o.vz) : o.yaw, f = forward(yaw), lead = [0.35, 0.95, -0.3, 0.8][m.nature] + speed * 0.12; let to = null;
          if (o === me && veiled({ x: o.x - f.z * m.side * 0.62 + f.x * lead, z: o.z + f.x * m.side * 0.62 + f.z * lead })) m.side = -m.side;
          for (const s of [m.side, -m.side]) { const q = { x: o.x - f.z * s * 0.62 + f.x * lead, z: o.z + f.x * s * 0.62 + f.z * lead }, k = keep(q.x, q.z); if (dist(k, q) < 0.3) { to = k; if (s !== m.side) m.side = s; break; } }
          if (!to) to = keep(o.x - f.x * 0.75, o.z - f.z * 0.75); const gap = dist(m, to), pace = clamp(speed * (gap > 0.25 ? 1 : 0.92) + gap * 1.5, 0.35, 4.6);
          if (gap > 0.12) { m.body.rest('stand'); if (gap < 2.4 && clear(m, to)) { m.path = [to]; m.pace = pace; } else if (!m.path || !m.goal || dist(m.goal, to) > 0.9) aim(m, to, pace); else m.pace = pace; } else if (m.path) m.path = null;
        }
        if (m.path) walk(m, dt); else { m.v = 0; face(m, o.yaw, dt, 2.5); }
        return;
      }
      const w = m.wait, seat = o.seat ? o.seat.id || true : null;
      if (!w || dist(w.of, o) > 0.8 || w.art !== (o.art || null) || w.seat !== seat || w.r !== (o.seat ? 1 : 0)) {
        const stays = w && dist(m, o) < 1.35 && dist(m, o) > 0.5 && !o.art && w.seat === seat && !(o === me && veiled(m)), to = stays ? { x: m.x, z: m.z } : beside(m, o, o.seat ? 0.85 : 0.76);
        m.wait = { ...to, of: { x: o.x, z: o.z }, art: o.art || null, seat, r: o.seat ? 1 : 0, t: 0, tired: 12 + Math.random() * 14 - (m.nature === 2 ? 7 : 0) }; if (!stays) { m.body.rest('stand'); aim(m, to, clamp(d * 1.1, 0.8, 2.6)); }
      }
      if (m.path) { m.doing = 'follow'; if (!walk(m, dt)) return; m.wait.t = 0; }
      const q = m.wait, art = o.art; q.t += dt; m.doing = 'wait'; const yaw = art ? heading(m.x, m.z, art.x, art.z) : heading(m.x, m.z, o.x, o.z);
      if (q.t < 0.7) { face(m, yaw, dt, 3); return; } if (!q.seen && q.t > 1.4) { q.seen = true; if (o === me && !m.pet && moved(m) && (veiled(m) || inSight(m, o))) { m.wait = null; m.shy = clock; return; } }      // (the camera has gone round meanwhile: my doll hides it)
      if (q.t > 1 && !m.pet && crowd().some(p => p.x !== o.x && dist(p, m) < 0.42) && moved(m)) { m.wait = null; m.shy = clock; return; }
      m.body.rest(q.t > q.tired && !art ? 'loaf' : 'sit');
      const beat = Math.floor(q.t / 4.5) % 3; if (art && beat < 2) m.body.look(art.x, art.y || 1.4, art.z); else if (beat === 0 || (art && beat === 2)) m.body.look(o.x, 0.7, o.z); else m.body.look(null);
    }
    // Straight ahead my doll hides it from the camera behind: it goes, and waits, a little to one side of that line.
    // (How far to that side: my doll covers the more the farther behind it something is.)
    const wide = (m, o) => { const cam = world.camera.position, c = Math.hypot(cam.x - o.x, cam.z - o.z); return 0.56 * (1 + dist(m, o) / Math.max(1.5, c)); };
    function lane(m, o) {
      const p = m.path[0], near = dist(m, p); if (near < 1.5) return; const f = forward(heading(o.x, o.z, p.x, p.z)), off = (m.x - o.x) * -f.z + (m.z - o.z) * f.x, s = Math.abs(off) > 0.15 ? Math.sign(off) : m.side; const need = wide(m, o); if (Math.abs(off) > need) return;
      const g = forward(heading(m.x, m.z, p.x, p.z)), by = (need + 0.12 - Math.abs(off)) * s, q = { x: m.x + g.x * 0.9 - g.z * by, z: m.z + g.z * 0.9 + g.x * by }; if (clear(m, q) && clear(q, p)) m.path = [q, ...m.path];
    }
    function inSight(m, o) {
      const cam = world.camera.position, f = forward(heading(cam.x, cam.z, o.x, o.z)), need = wide(m, o), off = (m.x - o.x) * -f.z + (m.z - o.z) * f.x; if (Math.abs(off) > need || (m.x - o.x) * f.x + (m.z - o.z) * f.z < 0.1) return null;
      for (const s of off < 0 ? [-1, 1] : [1, -1]) for (const by of [need + 0.12 - off * s, need + 0.4 - off * s]) { const q = { x: m.x - f.z * s * by, z: m.z + f.x * s * by }; if (isFree(q.x, q.z) && clear(m, q) && !veiled(q)) return q; } return null;
    }
    // Ahead of me to where it wants to go: it waits when I fall behind, and walks with me when I would rather go elsewhere.
    function lead(m, o, dt) {
      const to = m.leads, d = dist(m, o), rest = dist(m, to); m.t += dt;
      if (rest < (to.firm ? 0.2 : 0.4)) { to.there = true; }
      if (to.astray) { if (d < 1.7 && o.still > 2.4) { to.astray = false; to.waits = 0; } else { tag(m, o, dt); return; } }
      if (to.there || to.waits || d > AHEAD) {
        if (!to.waits) { to.waits = 0.001; m.path = null; m.v = 0; const q = o === me && !(to.there && to.firm) ? inSight(m, o) : null; if (q) { m.path = [q]; m.pace = 1.2; } } if (m.path) { m.doing = to.there ? 'there' : 'wait'; walk(m, dt); return; } to.waits += dt; m.doing = to.there ? 'there' : 'wait'; m.body.look(o.x, 0.7, o.z);
        if (to.waits < 1) { face(m, heading(m.x, m.z, o.x, o.z), dt, 3.4); return; } m.body.rest(to.waits > 2 ? 'sit' : 'stand');
        if (to.there) { if (d > LOST * 0.8) { to.there = false; to.astray = true; m.wait = null; } return; }
        if (d < AGAIN) { to.waits = 0; m.body.look(null); m.body.rest('stand'); } else if (to.waits > (d > AHEAD + 0.6 ? 6 : 11)) { to.astray = true; to.waits = 0; m.wait = null; }
        return;
      }
      const speed = Math.hypot(o.vx || 0, o.vz || 0); m.doing = 'lead'; m.body.look(null); if (!m.path) { m.body.rest('stand'); aim(m, to, 1.6); }
      if (o === me && m.t > 0.4 && m.path && m.path.length) { m.t = 0; lane(m, o); } m.pace = clamp(speed * 1.08 + (1.9 - d) * 0.7, 1.15, 4.2); walk(m, dt);
    }
    // Too far to walk, or something is between: it turns up near its owner, where nobody looks.
    function turnUp(m, o, near = false) {
      let best = null, least = Infinity;
      for (let i = 0; i < 28; i++) { const a = i * 2.4, r = near ? 1 + i * 0.05 : 1.6 + (i % 7) * 0.45, q = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }; if (!isFree(q.x, q.z) || world.doors.some(k => dist(k, q) < 0.8)) continue; const bad = (hidden(q) ? 0 : 5) + r * 0.2 + (clear(q, { x: o.x, z: o.z }) ? 0 : 1.5); if (bad < least) { least = bad; best = q; } }
      if (!best) best = keep(o.x + 0.8, o.z + 0.4); drop(m); m.down = null; m.wait = null; m.x = best.x; m.y = 0; m.z = best.z; m.yaw = heading(m.x, m.z, o.x, o.z); m.v = 0; if (m.body) { m.body.stop(); m.body.rest('stand'); write(m); } m.pop = least < 5 ? 1 : 0.001;
    }

    // ---------- at home ----------
    const atHome = m => !!room && room.kind === 'atelier' && !m.bye && (m.mine ? !!room.mine : !room.mine && !!room.owner && (m.id === room.owner.id || hosts.has(m.id)));
    function furnished(state) {
      const A = H.atelierPlan, items = window.ATELIER_ITEMS || []; home = { state, level: state.level, spots: [], toys: [], windows: [] }; const { w, d, windows = [] } = A.size(state.level);
      for (const [side, k] of windows) { const q = side === 'n' ? { x: k * w - w / 2, z: -d / 2 } : { x: side === 'w' ? -w / 2 : w / 2, z: k * d - d / 2 }, n = side === 'n' ? { x: 0, z: 1 } : { x: side === 'w' ? 1 : -1, z: 0 }, s = keep(q.x + n.x * 0.42, q.z + n.z * 0.42); if (Math.hypot(s.x - q.x, s.z - q.z) < 1.1) home.windows.push({ ...s, at: q, yaw: heading(s.x, s.z, q.x, q.z) }); }
      state.things.forEach((t, n) => {
        const it = items.find(i => i.key === t.key); if (!it || (!it.cat && !/^cat_/.test(t.key) && it.kind !== 'rug')) return; const up = !t.wall && H.atelierPlace && H.atelierPlace.lift ? H.atelierPlace.lift(state.things, n) : 0; if (up) return;
        const p = H.atelierRoom.place(state.level, t), c = Math.cos(p.ry), s = Math.sin(p.ry), put = (x, y, z) => ({ x: p.x + x * c + z * s, y: (p.y || 0) + y, z: p.z - x * s + z * c });
        if (it.kind === 'rug') { if (isFree(p.x, p.z)) home.spots.push({ key: 'rug', x: p.x, y: 0, z: p.z, yaw: p.ry, by: null }); return; }
        const sides = [[0, it.d / 2 + 0.3], [it.w / 2 + 0.3, 0], [-it.w / 2 - 0.3, 0], [0, -it.d / 2 - 0.3]].slice(0, t.wall ? 1 : 4).map(([x, z]) => put(x, 0, z)), by = sides.find(q => isFree(q.x, q.z)) || keep(sides[0].x, sides[0].z);
        const front = Math.atan2(-s, -c);                                           // the way its front looks
        if (t.key === 'cat_tunnel') { const a = put(-it.w / 2 - 0.3, 0, 0), b = put(it.w / 2 + 0.3, 0, 0); if (isFree(a.x, a.z) && isFree(b.x, b.z)) home.toys.push({ key: t.key, a, b, in: put(...it.cat) }); }
        else if (it.cat) { const q = put(...it.cat), win = home.windows.length ? home.windows.reduce((x, y) => (dist(x.at, q) < dist(y.at, q) ? x : y)) : null, sees = t.wall && win && dist(win.at, q) < 2.4; home.spots.push({ key: t.key, ...q, yaw: sees ? heading(q.x, q.z, win.at.x, win.at.z) : t.key === 'cat_cushion' ? p.ry : front, sees, by: { x: by.x, y: 0, z: by.z } }); }
        else home.toys.push({ key: t.key, x: p.x, z: p.z, by: { x: by.x, z: by.z }, yaw: heading(by.x, by.z, p.x, p.z) });
      });
    }
    // Something has been moved about in here, or the room has grown.
    function changed() {
      const s = room.state || (h.atelier().here || {}).state, was = home; if (!s || (was && was.state === s)) return; const A = H.atelierPlan;
      const by = was && was.level !== s.level ? (() => { const a = A.size(was.level), b = A.size(s.level); return { x: (a.w - b.w) / 2, z: (a.d - b.d) / 2 }; })() : { x: 0, z: 0 }; furnished(s); if (!was) return;
      for (const m of [mine, ...hosts.values(), ...others.values()]) { if (!m || !m.body || m.nest) continue; m.body.stop(); m.x += by.x; m.z += by.z; m.y = 0; m.down = null; drop(m); const q = keep(m.x, m.z); m.x = q.x; m.z = q.z; m.body.rest('stand'); write(m); }
    }
    const from = (list1, m) => { const l = list1.filter(q => ![...cats()].some(c => c !== m && dist(c, q) < 0.5) && (!q.by || crowd().every(p => dist(p, q) > 0.6))); return l.length ? any(l) : null; };
    const toyFor = m => from(home.toys.map(t => (t.a ? { ...t, x: t.in.x, z: t.in.z } : t)), m);
    // One thing after another, as long as nobody wants anything of it.
    function live(m, o, what = null) {
      const n = m.nature, spot = from(home.spots, m), toy = toyFor(m), win = from(home.windows.map(q => ({ ...q })), m), open = strollTo(m);
      what = what || drawn([['nap', spot ? [3, 2, 7, 2.5][n] : 0], ['toy', toy ? [2, 5, 1, 2.5][n] : 0], ['window', win ? [1.5, 1.5, 1.5, 4][n] : 0], ['floor', open ? [1.5, 1.5, 2.5, 1.5][n] : 0], ['by', o && !o.walking ? [4, 1.5, 1.5, 1.5][n] : 0], ['stretch', 1]].filter(k => k[1] > 0 && k[0] !== m.did)); m.did = what;
      const naps = 24 + Math.random() * 34 + (n === 2 ? 18 : 0);
      if (what === 'nap') plan(m, 'sleep', spot.by ? [{ go: spot.by, pace: 0.62 }, { turn: heading(spot.by.x, spot.by.z, spot.x, spot.z) }, { jump: { x: spot.x, y: spot.y, z: spot.z }, from: { x: spot.by.x, y: 0, z: spot.by.z } }, { turn: spot.yaw }, ...(spot.sees ? [{ rest: 'watch', for: naps * 0.6 }, { rest: 'loaf', for: naps * 0.6 }] : [{ rest: 'loaf', for: 5 }, { rest: spot.key === 'cat_tower' || Math.random() < 0.3 ? 'sleep' : 'curl', for: naps }]), { rest: 'stretch', for: 3.5 }] : [{ go: spot, pace: 0.55 }, { rest: 'loaf', for: 5 }, { rest: 'sleep', for: naps }, { rest: 'stretch', for: 3.5 }]);
      else if (what === 'window') plan(m, 'window', [{ go: win, pace: 0.6 }, { turn: win.yaw }, { rest: 'watch', for: 12 + Math.random() * 16, look: () => ({ x: win.at.x, y: 1.1, z: win.at.z }) }]);
      else if (what === 'floor') plan(m, 'stroll', [{ go: open, pace: 0.55 }, { rest: 'sit', for: 5 + Math.random() * 6 }, { rest: 'loaf', for: 8 + Math.random() * 14 }]);
      else if (what === 'by') { const q = beside(m, o, o.seat ? 0.9 : 0.85); plan(m, 'near', [{ go: q, pace: 0.7 }, { turn: () => heading(m.x, m.z, o.x, o.z) }, { rest: 'sit', for: 5, look: () => faceOf(o) }, { rest: 'loaf', for: 10 + Math.random() * 14 }]); }
      else if (what === 'toy') plan(m, 'play', games(m, toy)); else plan(m, 'stretch', [{ rest: 'stretch', for: 3.5 }, { rest: 'sit', for: 4 }]);
    }
    function games(m, t) {
      if (t.a) { const [a, b] = dist(m, t.a) < dist(m, t.b) ? [t.a, t.b] : [t.b, t.a]; return [{ go: a, pace: 1.0 }, { turn: heading(a.x, a.z, b.x, b.z) }, { go: { x: t.in.x, z: t.in.z }, pace: 0.8, through: true }, { rest: 'loaf', for: 2 + Math.random() * 6 }, { go: b, pace: 1.6, through: true }, { rest: 'sit', for: 2 }]; }
      const go = [{ go: t.by, pace: 1.1 }, { turn: t.yaw }], it = () => ({ x: t.x, y: 0.5, z: t.z });
      if (t.key === 'cat_scratcher') return [...go, { play: 'stand', at: it }, { play: 'knead', at: it }, { rest: 'stretch', for: 3.5 }];
      if (t.key === 'cat_rod') return [...go, { rest: 'watch', for: 2.2, look: it }, { play: 'stand', at: it }, { play: 'jump', at: it }, { play: 'stand', at: it }, { rest: 'sit', for: 3 }];
      const far = strollTo(m) || t.by; return [...go, { rest: 'watch', for: 1.5, look: () => ({ x: t.x, y: 0.05, z: t.z }) }, { carry: 'ball' }, { go: far, pace: 1.8 }, { carry: null }, { play: 'roll' }, { rest: 'sit', for: 3 }];
    }
    function strollTo(m) { const { w, d } = H.atelierPlan.size(home.level); for (let i = 0; i < 12; i++) { const q = { x: (Math.random() - 0.5) * (w - 1), z: (Math.random() - 0.5) * (d - 1) }; if (dist(q, m) > 0.9 && isFree(q.x, q.z, 0.26) && world.doors.every(k => dist(k, q) > 1.1) && crowd().every(p => dist(p, q) > 0.8) && cats().every(c => c === m || dist(c, q) > 0.6)) return q; } return null; }
    // Somebody has come in: it gets up, comes and is glad.
    function greet(m, o) { const key = m.mine && learnt(m, 'rub') && !o.seat ? 'rub' : m.mine && learnt(m, 'come') ? 'come' : null, to = beside(m, o, m.mine ? 0.6 : 0.95); plan(m, 'greet', [{ rest: 'stand', for: 0.5, look: () => faceOf(o) }, { go: () => beside(m, o, m.mine ? 0.6 : 0.95) || to, pace: m.mine ? 1.9 : 1.0 }, { turn: () => heading(m.x, m.z, o.x, o.z) }, { run: () => { m.body.mood(m.mine ? 'glad' : 'curious'); notice(o, m, 3); if (m.body.onSound) m.body.onSound('meow'); } }, ...(key ? [{ play: key, at: () => faceOf(o) }] : []), { rest: 'sit', for: 5, look: () => faceOf(o) }]); }

    // ---------- every frame ----------
    function think(m, dt) {
      const b = m.body, homely = atHome(m), o = m.who(), person = homely && !m.mine ? (m.who() || me) : o;
      if (m.nest) { nestle(m, dt); return; } if (m.meal) { eats(m, dt); return; } const now = m.steps[0], acts = now && now.begun && (now.play || now.jump); if (b.busy || acts) { read(m); if (acts) carryOut(m, dt); return; }
      if (!m.down && m.y > 0.05) { const q = keep(m.x, m.z); m.x = q.x; m.y = 0; m.z = q.z; }       // (what it was up on has been taken away)
      if (m.down && !homely) m.down = null;
      if (m.bye) { m.bye -= dt; if (!m.path && !m.left) { m.left = true; const k = world.doors.slice().sort((x, y) => dist(x, m) - dist(y, m))[0]; if (k) { const f = forward(k.yaw); m.body.rest('stand'); aim(m, keep(k.x - f.x * 0.4, k.z - f.z * 0.4), 2.2); } } if (m.path) walk(m, dt); if (m.bye <= 0 || hidden(m) || !m.path) m.bye = -1; return; }
      if (!person) { m.v = 0; return; }
      if (m.pet) { const by = m.pet.by, comes = m.pet.comes && m.steps.length > 0; m.stroked = Date.now() < m.pet.to; if (m.stroked && !m.pet.over && (comes || dist(m, by) < 1.9)) { if (comes) carryOut(m, dt); else if (m.path) walk(m, dt); else { if (m.y < 0.05 && b.state !== 'sleep' && b.state !== 'curl') { face(m, m.pet.yaw(), dt, 3); b.rest('stand'); } b.look(by.x, 0.8, by.z); } return; } m.pet = null; m.stroked = false; b.look(null); m.whim = Math.max(m.whim, 12); }
      // With a friend (js/hall-cat-pals.js): what that has made up its mind to do comes first, then it is moved from there.
      if (m.pal) { if (m.leads || (m.steps.length && m.doing !== 'pal')) m.pal = null; else { if (m.steps.length) carryOut(m, dt); else { m.doing = 'pal'; m.pal(dt); } return; } }
      if (homely && home) {
        const busy = m.mine && h.atelier() && h.atelier().arranging; if (busy) { if (m.down) { plan(m, 'wait', [{ rest: 'sit', for: 0.1 }]); return; } if (m.doing !== 'aside') { drop(m); m.doing = 'aside'; b.rest('sit'); } const q = keep(m.x, m.z); m.x = q.x; m.z = q.z; return; }
        if (m.greets != null && (m.greets -= dt) < 0) { m.greets = null; greet(m, person); return; }
        // Nobody has to walk round it.
        const close = !m.down && m.steps.length && m.steps[0].rest && crowd().find(p => p.walking && dist(p, m) < 0.42); if (close) { const q = beside(m, close, 0.95, false); plan(m, 'stroll', [{ go: q, pace: 1.4 }, { rest: 'sit', for: 4 }]); return; }
        if (m.doing !== 'sleep') m.whim -= dt; if (m.whim < 0 && m.doing !== 'show' && idle(person) && dist(m, person) < 9) { m.whim = pause(m); whim(m, person); if (m.steps.length) return; }
        if (m.steps.length) carryOut(m, dt); else if (!calmed || !m.mine) live(m, person); else if (!m.down) { m.doing = 'wait'; m.v = 0; b.rest('sit'); b.look(person.x, 0.7, person.z); } return;
      }
      const d = dist(m, person);
      if (d > LOST + (m.doing === 'errand' ? 40 : m.leads && !m.leads.astray ? 4 : 0) || m.lost > STUCK) { m.lost = 0; turnUp(m, person); m.t = 0; return; }
      if (m.steps.length) { if ((person.walking && dist(m, person) > 1.7 && m.doing !== 'call' && m.doing !== 'errand') || (m.doing === 'show' && !at(person))) { drop(m); b.rest('stand'); } else { carryOut(m, dt); return; } }
      if (m.leads) { lead(m, person, dt); return; }
      tag(m, person, dt); m.whim -= dt; if (m.whim < 0 && m.doing === 'wait' && !m.path) { m.whim = pause(m); if (idle(person)) { if (m.mine) whim(m, person); else if (Math.random() < 0.5) b.mood(any(['glad', 'curious', 'sleepy'])); } }
    }
    function eats(m, dt) {
      const k = m.meal, b = m.body; if (k.to && !comes(m, k, dt)) return; k.t += dt; if (k.t < 0.8) { face(m, k.yaw, dt, 4); return; } if (!k.down) { k.down = true; root.add(k.model); b.look(null); b.rest('eat'); }
      const u = (k.t - 1.5) / 4.4, n = Math.floor(clamp(u, 0, 1) * 8); k.model.position.set(k.at.x, k.at.y, k.at.z); k.model.scale.setScalar(k.size * Math.cbrt(Math.max(0.001, 1 - n / 8))); if (n > k.bites) { k.bites = n; if (b.onSound) b.onSound('catEat'); }
      if (u >= 1) { k.model.removeFromParent(); m.meal = null; m.eating = false; b.rest('stand'); b.mood('love'); if (b.onSound) b.onSound('purr'); m.whim = Math.max(m.whim, 10); if (k.by && (k.by === me || actors.peers.get(k.by.id) === k.by) && dist(m, k.by) < 3) thanks(m, k.by); }
    }
    // What a visitor has brought lies before them: it looks at it for a while, then it comes. true: it is there.
    function comes(m, k, dt) {
      const b = m.body, s = m.steps[0]; k.waits += dt; if (!k.lies && k.waits > 0.9) { k.lies = true; k.model.position.set(k.at.x, k.at.y, k.at.z); root.add(k.model); }
      if (b.busy || (s && s.begun && (s.play || s.jump))) { read(m); if (s) carryOut(m, dt); return false; } if (m.steps.length && k.waits < 14) { carryOut(m, dt); return false; }
      drop(m); if (dist(m, k.at) < 0.6) k.yaw = heading(m.x, m.z, k.at.x, k.at.z); else { const f = forward(k.yaw = heading(m.x, m.z, k.by.x, k.by.z)); k.at = { x: m.x + f.x * 0.35, y: m.y + 0.01, z: m.z + f.z * 0.35 }; } k.to = null; return true;
    }
    function thanks(m, o) { const look = () => faceOf(o); plan(m, 'show', [{ go: () => beside(m, o, 0.56), pace: 0.9 }, { run: () => { m.body.mood('love'); notice(o, m, 4); } }, { play: 'rub', at: look }, { rest: 'sit', for: 6, look }]); }
    function update(dt, wall) {
      clock += dt; made = false; if (!room) return; dt = Math.min(dt, 0.1); if (own && !mine) appear(); if ((softAt -= dt) < 0) { softAt = 2; flowers(); } if (room.kind === 'atelier') changed();
      const every = [mine, ...others.values(), ...hosts.values()].filter(Boolean), cam = world.camera.position; list = every.filter(m => m.body && m.body.root.visible);
      if ((ranks -= dt) < 0) { ranks = 0.5; every.slice().sort((a, b) => (a.mine ? -1 : b.mine ? 1 : Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z))).forEach((m, i) => { m.rank = i; }); }
      for (const m of every) {
        if (!m.body) { if ((m.rank || 0) < SHOWN) embody(m); if (!m.body) continue; }
        const o = m.who(); if (o && o.pop) { m.body.root.visible = false; turnUp(m, o, true); continue; }                      // (its owner is being moved: it goes with them)
        think(m, dt); if (m === mine && m.bye < 0) { away(m); mine = null; continue; }
        if (!m.body.busy) write(m); const off = Math.hypot(m.x - cam.x, m.y + 0.2 - cam.y, m.z - cam.z); m.body.update(dt, wall, (m.rank || 0) < FINE ? off : Math.max(off, 6)); if (m.body.busy) read(m);
        m.pop = Math.min(1, m.pop + dt / 0.28); m.body.root.scale.setScalar(m.pop >= 1 ? 1 : Math.max(0.001, smooth(m.pop))); m.body.root.visible = off > 0.45 && (m.rank || 0) < SHOWN;
      }
    }

    // ---------- coming and going ----------
    const here = () => !!room && !!own && !!own.mine && (own.out || (room.kind === 'atelier' && room.mine));
    function appear() {
      if (!here() || h.moving()) return; const m = mate(own, 'mine', () => me); mine = m; const homely = atHome(m); if (homely) { changed(); settleIn(m); return; }
      turnUp(m, me); plan0(m);
    }
    function plan0(m) { m.t = 0; m.wait = null; m.steps = []; m.doing = 'follow'; }
    // Somewhere at home, as if it had been there all along.
    function settleIn(m) { const q = (home && strollTo({ x: 99, z: 99 })) || keep(0, 0); m.x = q.x; m.z = q.z; m.y = 0; m.yaw = Math.random() * TAU; m.pop = 1; m.greets = 0.9 + Math.random(); m.whim = pause(m) * 0.7; }
    function set(cat) {
      own = cat && cat.mine ? cat : null; if (!own) { away(mine); mine = null; return; } if (!mine) return;
      if (mine.cat.kind !== own.kind) { away(mine); mine = null; return; } mine.cat = own; dress(mine); if (here()) mine.bye = 0; else if (!mine.bye) { if (mine.nest) letGo(mine); drop(mine); mine.leads = null; mine.left = false; mine.bye = 6; }
    }
    function enter(next) {
      room = next; home = null; softAt = 0; ranks = 0; flowers(); if (mine) { mine.bye = 0; mine.leads = null; drop(mine); mine.wait = null; mine.down = null; }
      if (next.kind === 'atelier') { changed(); if (!next.mine && next.owner && H.catData && H.catData.of) { const id = next.owner.id; H.catData.of(id).then(r => { if (room !== next || hosts.has(id) || !r || !r.ok || !r.cat || r.cat.out) return; const old = others.get(id); if (old) { away(old); others.delete(id); } const m = mate(r.cat, id, () => actors.peers.get(id) || null); hosts.set(id, m); settleIn(m); }).catch(() => {}); } }
      if (!here()) { away(mine); mine = null; return; } if (!mine) { appear(); return; } if (mine.body) root.add(mine.body.root);
      if (again && at(me) && me.doll.cradle) { through(mine); if (cuddle(mine, me, 'arms', true)) { mine.nest.t = HOP; return; } }        // carried through the door
      if (atHome(mine)) { if (own.out) through(mine); else settleIn(mine); if (mine.greets == null) mine.whim = pause(mine) * 0.6; } else through(mine);
    }
    // It has gone in before me.
    function through(m) {
      const f = forward(me.yaw), l = m.side; let to = null; for (const [a, s] of [[1.15, 0.55], [1.15, -0.55], [0.7, 0.7], [0.7, -0.7], [0.2, 0.75], [0.2, -0.75]]) { const q = { x: me.x + f.x * a - f.z * s * l, z: me.z + f.z * a + f.x * s * l }; if (isFree(q.x, q.z)) { to = q; break; } }
      if (!to) to = beside(m, me); m.x = to.x; m.y = 0; m.z = to.z; m.yaw = heading(m.x, m.z, me.x, me.z); m.v = 0; m.pop = 1; plan0(m); m.whim = Math.max(m.whim, 6); if (m.body) { m.body.stop(); m.body.rest('stand'); write(m); }
    }
    function leave() { again = !!mine && !!mine.nest && !mine.nest.back && mine.nest.which === 'arms'; if (mine && mine.nest) letGo(mine); for (const m of [...others.values(), ...hosts.values()]) away(m); others.clear(); hosts.clear(); if (mine && mine.meal) { mine.meal.model.removeFromParent(); mine.meal = null; mine.eating = false; } if (mine) { drop(mine); mine.pet = null; if (mine.body) mine.body.stop(); } room = null; list = []; task = null; }
    function of(id, cat) {
      if (!room) return; const old = others.get(id); if (!cat || hosts.has(id)) { if (old) { away(old); others.delete(id); } return; }
      if (old && old.cat === cat) return; if (old && old.cat.kind === cat.kind) { old.cat = cat; dress(old); return; } if (old) away(old);
      const m = mate(cat, id, () => actors.peers.get(id) || null), o = m.who(); others.set(id, m); if (o) { const q = beside(m, o, 0.8, false); m.x = q.x; m.z = q.z; m.yaw = q.yaw; m.placed = true; }
    }
    // Somebody's cat does a trick, as they say.
    function heard(id, key) {
      const m = others.get(id) || hosts.get(id), o = m && m.who(); if (!m || !m.body || !o || !P.trick(key)) return; if (m.nest) { put(m); if (key === m.nestKey || key === 'come') return; } quit(m); if (dist(m, o) > 5 || m.body.busy) return;
      m.nestKey = key === 'hold' || key === 'lap' ? key : null; if (m.nestKey) { cuddle(m, o, key === 'lap' ? 'lap' : 'arms'); return; } plan(m, 'show', [{ play: key, at: () => faceOf(o) }, { rest: 'stand', for: 1 }]);
    }
    function tapped(m) { if (!m || !m.body || m.nest || m.body.busy) return; m.body.look(me.x, 0.7, me.z); m.body.mood(any(['glad', 'curious', 'surprised'])); if (m.body.onSound) m.body.onSound('meow'); }

    // ---------- what the rest of the page asks of mine ----------
    const ready = () => (mine && mine.body && !mine.bye ? mine : null);
    // On its way somewhere in the atelier it stops for me; what it is resting on, or in the middle of, it keeps.
    function stay(on) {
      if (calmed === !!on) return; calmed = !!on; const m = ready(), s = m && m.steps[0]; if (!calmed || !m || !atHome(m) || m.nest || m.meal || m.pet || m.down || m.body.busy || m.doing === 'call' || (s && !s.go)) return;
      plan(m, 'wait', [{ turn: () => heading(m.x, m.z, me.x, me.z) }, { rest: 'sit', for: 2, look: () => faceOf(me) }]);
    }
    function call() {
      if (!own || !here()) return false; if (!mine) appear(); const m = mine; if (!m) return false; if (m.nest) return true; m.pal = null; if (m.body && m.body.busy) m.body.stop(); if (m.meal || !m.body) return true;
      if (!atHome(m) && dist(m, me) > 6) turnUp(m, me); m.leads = null; const key = learnt(m, 'come') ? [{ play: 'come', at: () => faceOf(me) }] : [];
      plan(m, 'call', [{ go: () => beside(m, me, 0.7), pace: 3.4 }, { go: () => beside(m, me, 0.7), pace: 2.4 }, { turn: () => heading(m.x, m.z, me.x, me.z) }, { run: () => { m.body.mood('glad'); notice(me, m, 3); } }, ...key, { rest: 'sit', for: 4, look: () => faceOf(me) }]); return true;
    }
    function trick(key) {
      const m = ready(); if (!m || m.meal || (!P.trick(key) && !P.EVENTS.some(e => e.key === key))) return false; if (m.nest) { const same = m.nest.which === (key === 'lap' ? 'lap' : 'arms') && (key === 'lap' || key === 'hold'); down(); if (same) return true; return false; }
      const lapsit = key === 'lapsit'; if ((key === 'lap' || lapsit) && !me.seat) return false; if (key === 'hold' && me.seat) return false; if (!at(me)) return false; if (m.body.busy) m.body.stop(); if (m.body.busy) return false; read(m);
      if (!atHome(m) && dist(m, me) > 6) turnUp(m, me); const event = { butterfly: 1, find: 1, roll: 1 }[key]; if (event && dist(m, me) < 2.6) { plan(m, 'show', [{ play: key, at: () => faceOf(me), on: () => notice(me, m, 4) }, { rest: 'sit', for: 1.5, look: () => faceOf(me) }]); return true; }
      if (key === 'hello') { const other = nextCat(m, me); if (!other) return false; show(m, me, key, { other }); return true; } if ((key === 'admire' || key === 'pose') && !me.art) { plan(m, 'show', [{ play: key, at: () => faceOf(me) }]); return true; }
      show(m, me, lapsit ? 'lap' : key, { then: () => { m.whim = Math.max(m.whim, 25); tell(m, lapsit ? 'lap' : key, true); } }); return true;
    }
    function errand(steps) { const m = ready(); if (m && m.doing === 'pal' && !m.down && !m.steps.length && !atHome(m)) { quit(m); m.doing = 'wait'; } if (!m || m.nest || m.meal || m.pet || m.leads || m.down || m.body.busy || m.steps.length || m.doing !== 'wait' || atHome(m)) return false; plan(m, 'errand', steps); return true; }
    function down() { if (!mine || !mine.nest || mine.nest.back) return; put(mine); tell(mine, 'come', true); }
    // A hand on it: one that sleeps or lies up on something stays as it is, any other comes to my knee.
    // For somebody else it may be anywhere as I see it: then it comes all the way. A second hand joins the first, and it stays for both.
    const pet = () => { const m = ready(); if (m && m.nest) { down(); return null; } return palm(m, me); };          // (in my arms or on my lap: down first)
    function palm(m, o) {
      if (!m || m.nest || m.meal) return null; quit(m); if (m.body.busy) return null; const d = dist(m, o), far = d > 1.9, shared = !far && m.stroked && m.pet && !m.pet.over ? m.pet : null, still = !!shared || m.y > 0.05 || ['sleep', 'curl', 'loaf'].includes(m.body.state); if (o === me && (far || (still && d > 1.25))) return null;
      const rests = still && d < 1.25, all = !rests && (far || m.y > 0.05), to = rests ? m : beside(m, o, 0.56), t = Date.now(), pace = all ? clamp(d / 2, 1.2, 3) : 1.2, wait = rests ? 0 : dist(m, to) / (all ? pace * 0.9 : 1.0) + 0.45 + (m.y > 0.05 ? 1.1 : 0);
      if (rests) { m.steps = m.steps.slice(0, 1); if (m.steps[0]) m.steps[0].for = Math.max(m.steps[0].for || 0, (m.steps[0].t || 0) + 9); } else if (all) { plan(m, 'pet', [{ go: to, pace }]); } else { drop(m); m.body.rest('stand'); aim(m, to, 1.2); }
      const p = m.pet = { by: o, comes: all, from: t + wait * 1000 + 350, to: t + wait * 1000 + 6350, over: false, yaw: shared ? shared.yaw : () => heading(m.x, m.z, o.x, o.z) + 1.15 * m.side }; m.stroked = true; m.wait = null; setTimeout(() => { if (m.pet === p && m.body && !p.over) { m.body.mood('love'); if (m.body.onSound) m.body.onSound('purr'); } }, wait * 1000 + 900);
      return { x: to.x, y: rests ? m.y : 0, z: to.z, from: p.from, to: p.to, cat: m, hand: () => (m.body && !p.over && Date.now() < p.to + 50 ? m.body.hand() : null), stop() { p.over = true; p.to = Math.min(p.to, Date.now() + 300); } };
    }
    function feed({ key } = {}) {
      const m = ready(); if (m && m.nest) { down(); return null; } if (m && !m.meal && dist(m, me) <= 3) quit(m); if (!m || m.meal || m.body.busy || dist(m, me) > 3) return null; const model = H.items && H.items.build(THREE, key); if (!model) return null;
      if (m.down) { const q = m.down; m.body.stop(); m.x = q.x; m.y = 0; m.z = q.z; m.down = null; } drop(m); m.body.rest('stand'); const yaw = heading(m.x, m.z, me.x, me.z), f = forward(yaw), at1 = { x: m.x + f.x * 0.35, y: 0.01, z: m.z + f.z * 0.35 };
      m.meal = { model, at: at1, yaw, t: 0, bites: 0, size: model.scale.x || 1 }; m.eating = true; m.wait = null; return at1;
    }
    // ---------- visitors ----------
    // The one at home here: mine for those who visit me, or that of whoever I visit.
    const homely = owner => { const m = owner === actors.selfId ? (room && room.mine ? ready() : null) : hosts.get(owner); return m && m.body && atHome(m) ? m : null; };
    function brought(owner, key, o = me) {
      const m = homely(owner); if (!m || !o || m.nest || m.meal) return null; m.pal = null; if (m.body.busy) m.body.stop(); if (m.body.busy) return null; const model = H.items && H.items.build(THREE, key); if (!model) return null; read(m);
      const yaw = heading(o.x, o.z, m.x, m.z); let at1 = null, to = null;
      for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) { const f = forward(yaw + a), p = { x: o.x + f.x * 0.66, y: 0.01, z: o.z + f.z * 0.66 }, q = { x: o.x + f.x * 1.01, z: o.z + f.z * 1.01 }; if (isFree(p.x, p.z) && isFree(q.x, q.z) && crowd().every(c => dist(c, q) > 0.45) && cats().every(c => c === m || dist(c, q) > 0.4)) { at1 = p; to = q; break; } }
      if (!to) { to = beside(m, o, 0.8); const f = forward(heading(to.x, to.z, o.x, o.z)); at1 = { x: to.x + f.x * 0.35, y: 0.01, z: to.z + f.z * 0.35 }; }
      if (m.pet) { m.pet.over = true; m.pet.to = Math.min(m.pet.to, Date.now() + 300); m.pet = null; m.stroked = false; } m.greets = null; m.meal = { model, at: at1, by: o, to, waits: 0, yaw: 0, t: 0, bites: 0, size: model.scale.x || 1 }; m.eating = true;
      plan(m, 'meal', [{ rest: 'stand', for: 1.7, look: () => ({ x: at1.x, y: 0.1, z: at1.z }) }, { go: to, pace: 0.8 }]); m.body.mood('curious'); return at1;
    }
    function play() {
      const m = ready(); quit(m); if (!m || m.nest || m.meal || m.body.busy) return false; const toy = atHome(m) && home && !m.down && toyFor(m);
      if (toy) { plan(m, 'play', games(m, toy)); m.whim = Math.max(m.whim, 20); return true; }
      return trick(any(['butterfly', 'roll', ...['fetch', 'jump', 'spin'].filter(k => learnt(m, k))]));
    }

    // One of them at a time: a walk before its nose, its nose before what it fetches.
    const RANK = ['fetch', 'nose', 'walk']; let task = null;
    const doing = () => { const w = h.walks && h.walks(); return w && w.state ? 'walk' : task; };
    function take(name) { const now = doing(); if (now && RANK.indexOf(now) > RANK.indexOf(name)) return false; task = name; return true; }
    function free(name) { if (task === name) task = null; }
    function sniff(to) {
      const m = ready(); quit(m); if (!m || m.nest || m.meal || m.pet || m.steps.length || m.body.busy || atHome(m) || !at(me)) return false;
      plan(m, 'show', [{ play: 'sniff', at: () => ({ x: to.x, y: 0.15, z: to.z }) }]); return true;
    }

    return {
      get task() { return doing(); }, take, free, sniff, get all() { return [mine, ...others.values(), ...hosts.values()].filter(m => m && m.body); }, busyWith, feet: { aim, walk, face, plan, isFree, clear, hidden, veiled, notice },
      get mine() { return mine && mine.body && !mine.bye ? mine : null; }, get here() { return list; }, get c() { return own ? P.write(own) : undefined; }, get held() { return mine && mine.nest && !mine.nest.back ? mine.nest.which : null; },
      get busy() { return list.some(m => m.v > 0.05 || !!m.pal || !!m.nest || !!m.meal || (m.body && m.body.busy) || m.pop < 1); }, get apart() { return mine && mine.body ? dist(mine, me) : Infinity; }, get arrived() { return !!(mine && mine.leads && mine.leads.there); },
      get host() { for (const m of hosts.values()) if (m.body && atHome(m)) return m; return null; }, brought, strokes: (owner, o = me) => palm(homely(owner), o),
      still: () => list.filter(m => !m.mine && m.body && !m.bye && m.pop >= 1).map(m => {
        const o = m.nest && !m.nest.back ? m.nest.o : null, b = m.body.at, wear = { ...(m.cat.wear || {}) }; if (!o) return { kind: m.cat.kind, pose: m.body.still === 'held' ? 'stand' : m.body.still, x: b.x, y: b.y, z: b.z, yaw: b.yaw, wear };
        return o === me ? null : { kind: m.cat.kind, pose: 'sit', x: o.x, y: o.seat ? H.SEAT_Y : 0, z: o.z, yaw: o.yaw, wear };
      }).filter(Boolean),
      errand, beside: r => beside(mine, me, r), stands: (x, z) => isFree(x, z), unseen: q => hidden(q), set, others: of, heard, tapped, enter, leave, update, call, trick, pet, feed, play, put: down, near: () => !!ready() && dist(mine, me) < NEAR, stay, mood(key) { const m = ready(); if (m) m.body.mood(key); },
      lead(to) { if (!mine) return; const l = mine.leads; if (!to) { mine.leads = null; mine.wait = null; if (!mine.pet && !mine.steps.length) mine.path = null; return; } if (l && Math.hypot(l.x - to.x, l.z - to.z) < 0.05) return; const q = keep(to.x, to.z); mine.leads = { x: q.x, z: q.z, firm: !!to.firm, there: false, waits: 0, astray: false }; if (mine.steps.length && mine.doing !== 'call') drop(mine); mine.path = null; },
      home() { home = null; },
      get debug() { return { others, hosts, get own() { return own; }, get home() { return home; }, whim(key) { if (mine) { if (key) show(mine, me, key, { own: true, other: nextCat(mine, me) }); else mine.whim = 0; } }, clear, isFree, root, live: (m, what) => live(m, me, what) }; },
    };
  }
})(window.Hall = window.Hall || {});
