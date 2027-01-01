// Hall.cats — the cats one meets. Since 2026-12-26, when there are cats to make
// friends with (wild, below), twelve of them live out of doors. Otherwise, as ever,
// the hall's cats (2026-12-24), one for every four artists' rooms
// and at home in all of them. A cat goes from the main room into an artist's
// room, out again and into the next. Wherever it is, it sits or sleeps for half
// a minute to a minute, on the floor or up on a bench, strolls through the room
// and rests somewhere else. It looks up at whoever comes close, or gets up for
// them, comes for a treat and likes to be stroked. Needs hall-core.js,
// hall-items.js, hall-cat-body.js, hall-world.js.
//
// Hall.cats.create({ THREE, rooms, world }) -> cats        one for the page
//   rooms   every room there is ({ id, kind, works }: `all` of hall-data.js), also those this visitor is
//           not shown. The cats go there all the same: without them somebody who has blocked an artist
//           would see the cats elsewhere than the others
//   world   Hall.world, for the doors, benches, quiet corners and ways of the room that stands
//   cats.root                      THREE.Group in world space: into the scene, once
//   cats.enter(room | null)        I am in this room now (after world.openRoom); null: in none
//   cats.update(dt, now, people)   now = Date.now(); people: [{ id, x, z, seat, up }] everybody in the room, me
//                                  too; seat: the id of the seat they sit on, or null; up: metres it lifts them
//   cats.here                      the cats in my room: [{ id, x, y, z, eating, stroked, state }], id 0, 1, 2 …
//                                  state 'sleep' | 'sit' | 'stand' | 'walk' | 'stretch' | 'hop' | 'eat'
//   cats.nearest(x, z)             { cat, d } or null
//   cats.feed({ cat, key, x, z, at })   a treat thrown at `at` (Date.now()) by somebody at x, z -> { x, y, z },
//                                  the place before the cat's nose where it lands 0.8 s later and is drawn
//                                  HERE from then on; or null: that cat is eating, or not near them
//   cats.pet({ cat, x, z, at, who })    who, one of people, puts a hand on it at `at`, standing at x, z -> { x, y, z,
//                                  from, to, cat, hand, stop }: where it is stroked, from when to when (Date.now()),
//                                  the cat as in cats.here, hand() = where the palm belongs at this moment ({ x, y,
//                                  z }, or null when it is over or the cat gone), and stop() for when it is taken
//                                  away early. One that rests stays as it is; one that is up and about comes to
//                                  them. Or null: that cat is eating, or not near them
//   cats.sitsOn(seatId)            a cat is on that seat or about to jump up: no place for a person
//   cats.still()                   how all of them in this room are just now, for a photograph (js/hall-atelier-photo.js), also those I do not
//                                  see from here: [{ kind, pose, x, y, z, yaw, wear }], kind and pose as in js/hall-cat-body.js (posed)
//   cats.onSound = (name, cat) => {}    'meow' it has seen the treat, or comes to be stroked · 'catEat' a bite ·
//                                  'purr' after the last, and under a hand
//   cats.dispose()
//
// Hall.cats.create({ THREE, rooms, world, wild: true }) -> cats     the cats out of doors (js/hall-cat-plan.js): one of each
//   kind, eight in the first zone of the garden and four in the first village, all twelve in the garden if there is no
//   village among rooms. All of the above, and
//   rooms                          may be a function that gives them: a village turns up a little later than the garden
//   id, kind                       a cat's id is the number of its kind in catPlan.KINDS; kind: its key
//   cats.enter(room)               any room: in one where none lives there are none
//   people                         I am the first of them
//   feed, pet                      it comes from as far as COME, COMES metres
//   cats.mine(cat | null)          the Cat I have claimed, whenever something about it has changed
//   cats.where(kind)               { zone, x, z } now, wherever I am; null: it lives with me
//   cats.planned(kind, t)          where the plan has it at the moment t (s, also one still to come), whatever people do meanwhile, for the one who
//                                  looks after them (js/hall-folk.js): { zone, x, y, z, yaw, how, lies, from, until, seat }; how: the way it
//                                  rests there from `from` until `until`, or null: it is on its way or at play; lies: asleep or curled up
//   settings, garden: () => garden { zone, plants }     with both, and catDay and the changing sky on, they mind the weather (weather, below):
//                                  before rain they run under a grown tree, or under a bench where there is none, in the sun they
//                                  lie down, they jump after blossom, look at the sea at dusk and up at the stars. That
//                                  too follows from the clock alone (H.sky.at) and from which trees have grown
//   cats.picnic({ n, x, z, yaw, at, cat })      somebody has spread a mat there (js/hall-picnic.js; at: ms): the two or three that are nearest come to it. Which ones, when
//                                  and what each does there follows from these numbers and the clock, so it is the same for everybody. cat: whoever spread it has one
//                                  along, so only two come; kind: that of their own, which is not in the garden for them and so does not come · cats.picnicOver(n)      it is folded up: back to their day · cats.atPicnic(n) -> { come: how many are there, thief: one has a sandwich, nap: two doze }. Meanwhile the others walk round it
//   onSound                        also what a body says of itself: 'trill' 'chirp' 'pounce'
//   Needs hall-cat-plan.js, hall-garden-plan.js, hall-garden-land.js as well
//
// EVERYBODY SEES THE SAME CATS WITHOUT A MESSAGE. Which room a cat is in follows
// from the clock (tour, roomAt), and what it does there for its STAY seconds from
// the clock, its number and the room (stay): that plan is worked out once, when it
// comes in, and after that only looked up. What people do changes it for a moment —
// a treat, a hand, somebody coming close, somebody on its seat — in the same way on
// every screen, and then the cat walks back to where the plan has it (rejoin). It
// never jumps from one place to another.
//
// HOW IT IS BUILT. One skinned mesh, modelled standing at the origin and tied to
// 29 bones. What a cat does is a script: steps, each with the place and moment it
// begins at. A pose (POSES) says where spine, head, feet and tail are; `act` says
// what a step makes of it. Two draw calls each: the cat and its shadow.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, smooth, heading, forward, rng, hash } = H.util;
  const PI = Math.PI;
  const { model, soft, mix, between, puppet, POSES, FIELDS, CURLED, ROUSED, become, blend, stepTo, COATS, HEAD, CHEST, MID, TURN_R, TURN_REACH, STRIDE } = H.catBody.parts;

  H.cats = { create };

  // ---------- a cat's day ----------
  const ROOMS_EACH = 4;                   // one cat for so many artists' rooms
  const STAY = 220, AWAY = 0.8;           // s in a room; the last of them it is between two rooms
  const REST = [30, 60], BENCH = 0.4;     // s in one place; how often that is a bench
  const SPEED = 0.52, TROT = 0.78, RAMP = 0.55;      // m/s strolling, and when it has somewhere to be; seconds to get going and to stop
  const TURN = 1.9;                       // rad/s, turning on the spot
  const NEAR = 1.4, FAR = 2.1, AGAIN = 45;           // m: somebody has come close, has left again; s until it reacts to the same one again
  const REACH = 4;                        // m: a treat thrown from further off is none
  const FLIGHT = 0.8;                     // s a treat is in the air (js/hall-actors.js)
  const BITES = 8, BITE = 0.55;           // of a treat; s each
  const EAT = 0.35;                       // m from the middle of the cat to the treat it is eating
  const PET = 6, STROKE = 1.5;            // s: how long it is stroked; once down its back and to its head again
  const KNEE = 0.52, HAND = 1.8;          // m: where it stands before whoever strokes it; how far it comes for that

  const PLACE = ['x', 'y', 'z', 'yaw'], TOP = ['breath', 'earL', 'earR', 'flick'];
  const ROW = FIELDS.length + 24, YAW = FIELDS.length + 19;                // everything that is drawn of a cat as one row of numbers: pose, feet, PLACE, TOP
  // ---------- paths ----------
  const far = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) > d;
  // The way along `points`: corners rounded off, then cut into equal steps, so
  // that finding the cat's place for any moment is one look into an array.
  function trace(points) {
    const p = points.filter((a, i) => !i || far(a, points[i - 1], 0.02));
    if (p.length < 2) return null;
    const line = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z), ka = Math.min(0.42, la / 2) / la, kc = Math.min(0.42, lc / 2) / lc;
      const ax = lerp(b.x, a.x, ka), az = lerp(b.z, a.z, ka), cx = lerp(b.x, c.x, kc), cz = lerp(b.z, c.z, kc);
      for (let j = 0; j <= 10; j++) { const t = j / 10, u = 1 - t; line.push({ x: u * u * ax + 2 * u * t * b.x + t * t * cx, z: u * u * az + 2 * u * t * b.z + t * t * cz }); }
    }
    line.push(p[p.length - 1]);
    let len = 0; const at = line.map((q, i) => (len += i ? Math.hypot(q.x - line[i - 1].x, q.z - line[i - 1].z) : 0));
    const n = Math.max(2, Math.ceil(len / 0.05)), step = len / n, x = new Float32Array(n + 1), z = new Float32Array(n + 1), yaw = new Float32Array(n + 1);
    for (let i = 0, j = 0; i <= n; i++) {
      const s = Math.min(len, i * step); while (j < line.length - 2 && at[j + 1] < s) j++;
      const k = at[j + 1] > at[j] ? clamp((s - at[j]) / (at[j + 1] - at[j]), 0, 1) : 0; x[i] = lerp(line[j].x, line[j + 1].x, k); z[i] = lerp(line[j].z, line[j + 1].z, k);
    }
    // Headings run on without a jump at half a turn, and are smoothed: it swings round a sharp corner.
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), h = heading(x[a], z[a], x[b], z[b]); yaw[i] = i ? yaw[i - 1] + turnTo(h, yaw[i - 1]) : h; }
    for (let k = 0, most = 1; k < 8 || (most > 0.34 && k < 60); k++) { most = 0; for (let i = 1, before = yaw[0]; i < n; i++) { const v = yaw[i]; yaw[i] = (before + v + yaw[i + 1]) / 3; most = Math.max(most, Math.abs(yaw[i] - yaw[i - 1])); before = v; } }
    return { len, step, n, x, z, yaw, end: p[p.length - 1] };
  }
  function along(path, a, s) { const k = clamp(s / path.step, 0, path.n), i = Math.min(path.n - 1, Math.floor(k)); return a[i] + (a[i + 1] - a[i]) * (k - i); }
  // Setting off gently, walking, stopping gently.
  const pace = (len, v) => Math.min(v, len / RAMP), timeFor = (len, v) => len / pace(len, v) + RAMP;
  // How far it has come t seconds into this step.
  function covered(s, t) { const len = s.path.len, v = pace(len, s.v), left = s.dur - t; return t < RAMP ? v * t * t / (2 * RAMP) : left < RAMP ? len - v * left * left / (2 * RAMP) : v * (t - RAMP / 2); }
  Object.assign(H.cats, { trace, along, covered, timeFor });            // (people who live here walk in the same way: js/hall-folk.js)

  // ---------- scripts ----------
  // What a cat does from the moment t on, step after step; each begins where the one before has brought it. `p` is
  // where it is at the end of it all. Set while steps are added, and noted in them: `seat`, the seat of a bench it is
  // on or is getting on to, and `rest`, the rest they belong to. `bench`: the one it is up on by now.
  function script(t, place) {
    const p = { x: place.x, y: place.y || 0, z: place.z, yaw: place.yaw || 0 };
    let eyes = null, seen = 0, on = 0, since = 0;                           // whom its head follows; how much until `since` and from then on
    const sc = {
      steps: [], from: t, p, seat: null, rest: null, bench: null, before: null, get end() { return t; },
      add(kind, dur, o) {
        dur = Math.max(0, dur); sc.steps.push({ kind, from: t, dur, x: p.x, y: p.y, z: p.z, yaw: p.yaw, seat: sc.seat, rest: sc.rest, eyes: seen || on ? eyes : null, seen, on, since, ...o });
        t += dur; return sc;
      },
      watch(who) { seen = lerp(seen, on, smooth((t - since) / 0.35)); since = t; if (who) eyes = who; on = who ? 1 : 0; return sc; },
      // `to`: where it stands afterwards, a step or two from here.
      turn(yaw, quick = 1, to = p) {
        const by = turnTo(yaw, p.yaw), dx = to.x - p.x, dz = to.z - p.z, len = Math.hypot(dx, dz);
        if (Math.abs(by) > 0.002 || len > 0.005) { sc.add('turn', Math.max((0.3 + Math.abs(by) / TURN) / quick, len ? 0.3 + len / 0.45 : 0), { by, dx, dz, way: Math.abs(by) * TURN_R + len }); p.yaw += by; p.x += dx; p.z += dz; } return sc;
      },
      go(path, v = SPEED) {
        if (Array.isArray(path)) { for (const p of path) sc.go(p, v); return sc; } if (!path) return sc;
        sc.turn(path.yaw[0], v > SPEED ? 1.5 : 1); const off = p.yaw - path.yaw[0];           // whole turns made so far
        sc.add('walk', timeFor(path.len, v), { path, v, off }); p.x = path.end.x; p.z = path.end.z; p.yaw = path.yaw[path.n] + off; return sc;
      },
      // Stops on the way, t seconds into the walking step w.
      halt(w, t) {
        const dur = clamp(w.dur - t, 0.01, 0.4), d = covered(w, t), slow = Math.max(0, covered(w, t + 0.01) - d) * 100, a = w.path, to = d + slow * dur / 2;
        sc.add('halt', dur, { path: a, off: w.off, d, slow, size: clamp(Math.min(t, w.dur - t) / RAMP * 1.3, 0, 1) }); p.x = along(a, a.x, to); p.z = along(a, a.z, to); p.yaw = along(a, a.yaw, to) + w.off; return sc;
      },
      // A leap to a place at another height. The first part of it is a crouch.
      hop(to, y) { const up = y > p.y; sc.add('hop', up ? 1.6 : 1.25, { tx: to.x, ty: y, tz: to.z, ready: up ? 0.66 : 0.36 }); p.x = to.x; p.y = y; p.z = to.z; return sc; },
    };
    return sc;
  }
  // The step for this moment. Time mostly runs on, so the last one found is tried first.
  function stepAt(sc, t) {
    const l = sc.steps; let i = sc.i || 0; if (t < l[i].from) i = 0;
    while (i < l.length - 1 && t >= l[i + 1].from) i++;
    sc.i = i; return l[i];
  }

  // ---------- which room when ----------
  // All cats go the same round through the whole hall, each at another place of it: through the doors there are, into
  // every artist's room equally often, in an order that looks like none. Every artist's room is linked to the main room it
  // belongs to, whether it has a door there at this hour or not: the round must be the same for somebody who has had the
  // page open for hours.
  function tour(rooms) {
    const mains = rooms.filter(r => r.kind === 'main').map(r => r.id), next = new Map(rooms.map(r => [r.id, new Set()])), main = mains[0] ?? rooms[0].id;
    const link = (a, b) => { if (a !== b && next.has(a) && next.has(b)) { next.get(a).add(b); next.get(b).add(a); } };
    for (const r of rooms) { let doors = []; try { doors = H.world.doorsOf(r, rooms, 0); } catch (e) { console.error('hall cat doors error:', e); } for (const to of doors) link(r.id, to.id); }
    for (const [id, to] of next) if (!to.size) link(main, id);               // only the menu leads there
    // The rooms after a as far as b; from a to a: out and in again.
    function way(a, b) {
      const from = new Map(), line = [a], out = [];
      for (let i = 0; i < line.length && !from.has(b); i++) for (const n of next.get(line[i])) if (!from.has(n)) { from.set(n, line[i]); line.push(n); }
      for (let id = b; ;) { out.unshift(id); id = from.get(id); if (id === a || id === undefined) return out; }
    }
    // Main rooms lie on the way anyway, unless no artist's door is in them.
    let goals = [...next.keys()].filter(id => !mains.includes(id) || [...next.get(id)].every(n => mains.includes(n))).sort(); if (!goals.length) goals = [main];
    const r = rng(hash(goals.join())), order = [], out = [];
    for (let rounds = clamp(Math.floor(240 / goals.length), 1, 4); rounds > 0; rounds--) {
      const l = goals.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      if (l.length > 1 && l[0] === order[order.length - 1]) l.push(l.shift());
      order.push(...l);
    }
    let at = order[order.length - 1]; for (const id of order) { out.push(...way(at, id)); at = id; }
    return out;
  }
  // n numbers from a to b that add up to `sum` — out of that range only if there are no others.
  function share(n, sum, a, b, r) {
    const q = clamp((sum / n - a) / (b - a), 0, 1), w = Array.from({ length: n }, r), m = w.reduce((x, y) => x + y, 0) / n;
    const out = w.map(x => a + (b - a) * (m > q ? x * q / m : 1 - (1 - x) * (1 - q) / Math.max(1e-6, 1 - m))), off = (sum - out.reduce((x, y) => x + y, 0)) / n;
    return out.map(x => x + off);
  }
  // No two cats go through the doors at the same moment: how much of a stay cat i is ahead of cat 0. Little for the
  // first few, so that one comes into the main room about when the other leaves it.
  const ahead = i => (i * 0.16) % 1;
  // The place of the round each cat begins at: spread evenly, then shifted until two of them share a room as seldom as can be.
  function spread(round, n) {
    const T = round.length, names = [...new Set(round)], r = round.map(id => names.indexOf(id)), at = [], most = Math.min(24, T - 1, Math.floor(2e7 / (n * n * T)));
    for (let i = 0; i < n; i++) {
      const mid = Math.round(i * T / n); let best = mid % T, least = Infinity;
      for (let d = 0; d <= most; d++) {
        const p = (mid + (d % 2 ? -1 : 1) * ((d + 1) >> 1) + T * 2) % T; let cost = d * 0.01;
        // Each stay of cat i falls into two of cat j's.
        for (let j = 0; j < i; j++) {
          const early = ahead(i) - ahead(j), other = early > 0 ? T - 1 : 1, k1 = Math.abs(early);
          for (let k = 0; k < T; k++) { const a = r[(k + p) % T]; if (a === r[(k + at[j]) % T]) cost += 1 - k1; if (a === r[(k + at[j] + other) % T]) cost += k1; }
        }
        if (cost < least) { least = cost; best = p; }
      }
      at.push(best);
    }
    return at;
  }
  // What there is to see of a cat that sits somewhere for `dur` seconds, one little thing after the other: it closes
  // its eyes slowly and opens them again, licks a paw, tucks its paws in and dozes.
  function sitting(seed, dur) {
    const r = rng(seed), acts = []; let t = 2.4 + r() * 2.5, licked = false, dozed = false;
    while (t < dur - 4) {
      const q = r(), left = dur - 1.6 - t; let kind = 'nod', len = 2.6;
      if (!dozed && left > 13 && q < 0.30) { kind = 'loaf'; len = Math.min(left, 13 + r() * 12); dozed = true; }
      else if (!licked && left > 6.5 && q < 0.62) { kind = 'lick'; len = 5 + r() * 1.5; licked = true; }
      acts.push({ kind, from: t, to: t + len }); t += len + 1.5 + r() * 4.5;
    }
    return { seed, acts };
  }

  // ---------- the treat itself ----------
  // A model of js/hall-items.js, or a little ball if there is none.
  function serve(THREE, root, key, at) {
    let m = null; try { m = H.items && H.items.build ? H.items.build(THREE, key) : null; } catch (e) { console.error('hall cat treat error:', e); }
    if (!m) { const s = H.sculpt(THREE); s.ball(0, 0.035, 0, 0.045, 0.035, 0.045, 0xf0a55c); m = s.mesh(); }
    const g = new THREE.Group(); g.add(m); g.visible = false; g.userData.food = m.userData.food || null; g.position.set(at.x, at.y, at.z); root.add(g); return g;
  }
  // Less with every bite. A dish stays until the cat has said thank you.
  function nibble(m, t) {
    const g = m.model, food = g.userData.food;
    const bite = clamp((t - m.bites) / BITE - 0.2, 0, BITES), n = Math.floor(bite), left = 1 - (n + smooth((bite - n) / 0.25)) / BITES, size = Math.sqrt(clamp(left, 0, 1)), land = 1 + 0.16 * Math.sin(PI * clamp((t - m.land) / 0.22, 0, 1));
    if (food) { food.visible = left > 0.01; food.scale.setScalar(Math.max(0.001, size)); }
    const all = land * (food ? 1 - smooth((t - m.over + 0.6) / 0.5) : size); g.visible = t >= m.land && all > 0.02; g.scale.setScalar(Math.max(0.001, all));
    g.rotation.y = m.yaw - 1.2 * (1 - smooth((t - m.land) / 0.35 / 2 + 0.5)) * 2;                 // out of the spin it has flown in with
  }

  // ==================== the cats out of doors ====================
  // One of every kind (js/hall-cat-plan.js), each with a neighbourhood of its own. What a cat looks like and how it
  // moves is Hall.catBody's; here is only where it goes, and when. Its time is cut into spells: at the beginning of each it
  // gets up and walks to the next of its places, and there it does what a cat of its character does until the spell is
  // over. Which place and what follows from the clock and the cat's number (spell), so everybody sees the same without a
  // message, and it is known of a cat in another zone as well (where). Whatever calls it away — a treat, a hand, somebody it
  // likes — is a script of its own that ends at the very place, and the very moment, at which the plan has it (home).
  //
  // spell: s from one place to the next; v: m/s; places: how many it has; wants: which kinds of places, how much; roam: how
  // much the way matters to it. A cat I have taken to my heart treats me differently: see `known`, below.
  const WAYS = {
    sleepy: { spell: 168, v: 0.46, places: 4, wants: { bench: 9, grass: 4, path: 1, look: 0 }, sun: 3, roam: 0.5 },
    playful: { spell: 74, v: 0.86, places: 6, wants: { grass: 4, path: 3, look: 1, bench: 0 }, open: 4, roam: 0.35 },
    curious: { spell: 82, v: 0.60, places: 6, wants: { look: 9, path: 2, grass: 1, bench: 1 }, roam: 0.16 },
    sweet: { spell: 96, v: 0.54, places: 5, wants: { path: 7, bench: 3, grass: 1, look: 1 }, sun: 1, roam: 0.4 },
  };
  const DOES = { rub: 5, belly: 6, spin: 2.8, jump: 2.7, butterfly: 6.2, roll: 4.6, admire: 5.9, find: 5.3, bump: 3.2, knead: 5.9, petals: 5.0, bask: 8.0, hum: 6.8, sniff: 3.0 };      // s it takes, until it stands again
  const GOT_UP = 0.9, RUN = 1.75, COMES_FAR = 17, COME = 12, COMES = 4, KNOWS = 10;      // s from lying to standing; m/s; m: how far it comes for a treat, for a hand, and to meet whom it trusts
  const LYING = new Set(['sleep', 'curl', 'beside']), LIKE = { sleep: 'sleep', curl: 'sleep', beside: 'sleep', loaf: 'sit', watch: 'sit', sit: 'sit', stand: 'stand', stretch: 'stretch', eat: 'eat' };

  // Whose places are whose: first one for each cat, far from everybody else's, then in turns those it likes near that one.
  function neighbourhoods(cats, spots) {
    const used = [], out = new Map(cats.map(c => [c.n, []])), begun = [], free = q => used.every(o => o !== q && far(o, q, o.seat && q.seat ? 1.6 : 1.3));
    const likes = (w, q) => (w.wants[q.kind] || 0) + (w.sun && q.sun ? w.sun : 0) + (w.open && q.open ? w.open : 0), apart = (l, q, most) => Math.min(most, ...l.map(o => Math.hypot(o.x - q.x, o.z - q.z)));
    // The choosy first: there are few benches and few things to look at.
    const order = ['sleepy', 'curious', 'sweet', 'playful'].flatMap(k => cats.filter(c => c.character === k));
    for (let i = 0; i < 6; i++) for (const c of order) {
      const w = WAYS[c.character], own = out.get(c.n); if (i >= w.places) continue; let best = null, most = -Infinity;
      for (const q of spots) {
        if (!free(q)) continue;
        const score = likes(w, q) + (!i ? 1.3 * apart(begun, q, 14)
          : 0.5 * apart(own, q, 6) - w.roam * Math.hypot(q.x - own[0].x, q.z - own[0].z) - (q.look && own.some(o => o.look && o.look.x === q.look.x) ? 5 : 0) - (q.seat && own.some(o => o.seat) ? 8 : 0));
        if (score > most) { most = score; best = q; }
      }
      if (best) { own.push(best); used.push(best); if (!i) begun.push(best); }
    }
    return out;
  }

  function outdoors({ THREE, rooms, world, settings = null, garden = null }) {
    const P = H.catPlan, G = H.gardenPlan, root = new THREE.Group();
    const all = P.KINDS.map(k => ({
      n: k.n, kind: k.key, character: k.character, w: WAYS[k.character], zone: 1, places: null, kept: new Map(), turns: new Map(),
      out: { id: k.n, kind: k.key, x: 0, y: 0, z: 0, eating: false, stroked: false, state: 'sit' },                // what the page is given
      body: null, seen: false, fresh: true, busy: false, at: { x: 0, y: 0, z: 0, yaw: 0 }, off: { x: 0, z: 0, yaw: 0 },      // off: how far its body is from where the plan has it
      script: null, step: null, done: false, last: null, meal: null, hands: [], look: null, met: new Map(), next: 0, calls: 0,      // script: what it follows instead of the plan; step: what its body is doing, done: and has lain down for it; next: when it may be called away again
    }));
    let zone = 0, room = null, last = -1, crowd = [], pal = null, made = -9, warmed = null, coat = null;
    const free = (x, z, r) => { const s = world.settle(x, z, r); return Math.hypot(s.x - x, s.z - z) < 0.02; };
    // Mine, and living with me by now: for me it is not out here any more.
    const gone = c => !!pal && pal.mine && pal.kind === c.kind, friend = c => !!pal && !pal.mine && pal.kind === c.kind;

    // ---------- the plan ----------
    // Four of them live in the village as soon as there is one: it may turn up only after the garden has been asked for.
    let settled = null;
    function settle() {
      const village = (typeof rooms === 'function' ? rooms() : rooms).some(r => G.zoneOf(r.id) === 101); if (village === settled) return; settled = village; lands.clear();
      for (const c of all) { c.zone = P.KINDS[c.n].village && village ? 101 : 1; c.places = c.script = null; c.kept.clear(); c.turns.clear(); }
    }
    const lands = new Map();
    function landOf(z) {
      if (lands.has(z)) return lands.get(z);
      const l = H.gardenLand.catLand(z), own = all.filter(c => c.zone === z), of = neighbourhoods(own, l.spots); lands.set(z, l);
      for (const c of own) c.places = of.get(c.n).map(q => {
        // Where one that likes to romp dashes to and back again.
        const dash = c.character === 'playful' && q.open ? Array.from({ length: 12 }, (_, i) => { const f = forward((c.n + i) * TAU / 12 + q.yaw), d = i < 8 ? 2.6 : 1.8; return { x: q.x + f.x * d, z: q.z + f.z * d }; }).find(o => l.clear(q, o) && !l.played(o, 0.4)) : null; return { ...q, dash };
      });
      return l;
    }
    const cellAt = (c, t) => Math.floor(t / c.w.spell + c.n * 0.37), cellFrom = (c, k) => (k - c.n * 0.37) * c.w.spell;
    // The places in another order every round, never the same one twice running.
    function shuffled(c, round) {
      const l = c.places.map((q, i) => i), r = rng(hash(`${c.kind}|${round}`)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l;
    }
    function placeOf(c, k) {
      const m = c.places.length, round = Math.floor(k / m);
      if (!c.turns.has(round)) { const l = shuffled(c, round), before = shuffled(c, round - 1); if (m > 2 && l[0] === before[m - 1]) [l[0], l[1]] = [l[1], l[0]]; if (c.turns.size > 4) c.turns.clear(); c.turns.set(round, l); }
      return c.places[c.turns.get(round)[k - round * m]];
    }
    // ---- the weather ----
    // The sky is the same for everybody at any moment, also at one still to come: so what they make of it is part of the plan.
    let bare = false;                                           // no sky is painted here (js/hall-world.js): then nobody runs from a rain one does not see
    const minds = () => !!(!bare && settings && H.sky && H.catWays && H.catWays.on(settings) && H.sky.on(settings)), skyAt = t => H.sky.at(settings, t * 1000);
    // The shower that falls between two moments: [from, to], or null.
    function shower(from, to) { for (let t = from, i = 0; t < to && i < 12; i++) { const { kind, since, left } = skyAt(t); if (kind === 'rain') return [t - since, t + left]; t += left + 0.5; } return null; }
    // When it is under cover in its k-th spell; to: null, it is still there when the spell ends. It does not run off for the last moment
    // of a spell, nor come out for one.
    function cover(c, k) {
      if (!minds()) return null; const from = cellFrom(c, k), end = cellFrom(c, k + 1), rain = shower(from - 45, end); if (!rain || rain[0] > end - 25 || rain[1] + 8 < from) return null;
      return { from: rain[0], to: rain[1] + 8 > end - 35 ? null : rain[1] + 8, q: dry(c) };
    }
    // Where each of them goes then: three to a tree, on the side it comes from, and under the benches who finds no room.
    let covers = null, trees = '', checked = -9, entered = 0;
    const grown = () => { const g = garden && garden(); return !g || g.zone !== zone ? [] : (g.plants || []).filter(p => (p.max > 1 ? (p.stage - 1) / (p.max - 1) : 1) >= 0.5).map(p => G.plot(p.plot)).filter(q => q && !q.lot && G.ROOM[q.size].crown > 1).sort((a, b) => a.x - b.x || a.z - b.z); };
    function dry(c) {
      if (!covers) covers = new Map(); if (covers.has(c.n)) return covers.get(c.n);
      const l = landOf(c.zone), used = [], near = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), stands = c.zone === zone ? grown() : [], seats = l.spots.filter(q => q.seat);
      for (const o of all) if (o.zone === c.zone) {
        const from = o.places[0]; let best = null;
        for (const t of stands.slice().sort((a, b) => near(a, from) - near(b, from)).slice(0, 6)) {
          if (used.filter(q => q.of === t).length > 2 || near(t, from) > 14) continue; const a0 = heading(t.x, t.z, from.x, from.z), d = Math.max(G.ROOM[t.size].block, 0.2) + 0.36;
          best = [0, 0.9, -0.9, 1.8, -1.8, 2.7, -2.7].map(by => { const f = forward(a0 + by); return { x: t.x + f.x * d, z: t.z + f.z * d, yaw: a0 + by, of: t, by: null }; }).find(q => used.every(u => near(u, q) > 0.62) && l.clear({ x: q.x - 0.16, z: q.z }, { x: q.x + 0.16, z: q.z }) && !l.played(q, 0.3) && l.way(from, q)); if (best) break;
        }
        if (!best) { const q = seats.filter(k => used.every(u => near(u, k.seat) > 0.5)).sort((a, b) => near(a, from) - near(b, from))[0]; best = q ? { x: q.seat.x, z: q.seat.z, yaw: q.yaw, of: null, by: { x: q.x, z: q.z } } : { x: from.x, z: from.z, yaw: from.yaw, of: null, by: null }; }
        used.push(best); covers.set(o.n, best);
      }
      return covers.get(c.n);
    }
    // A tree has grown, or I have come to where others stand.
    function look(t, now) { if (!now && Math.abs(t - checked) < 2) return; checked = t; const none = !now && !world.sky, was = bare; bare = none; if (!minds() && was === bare) return; const l = grown().map(q => q.n).join(); if (!now && l === trees && was === bare) return; trees = l; covers = null; for (const c of all) c.kept.clear(); }
    // Under cover until then: a good shake, and it looks out at the rain.
    function hide(sc, c, q, until, k) {
      const r = rng(hash(`${c.kind}~${k}`)), f = forward(q.yaw), out = { x: q.x + f.x * 1.6, y: q.by ? 0.3 : 1.7, z: q.z + f.z * 1.6 }, left = () => until - sc.end;
      if (far(sc.p, q, 0.05) || sc.p.y > 0.05) {
        sc.add('rest', GOT_UP, { how: 'stand' }); if (sc.bench) off(sc); const to = q.by || q, path = [...(sc.under && sc.under.by ? [sc.under.by] : []), ...wayTo(sc.under && sc.under.by || sc.p, to, c)], len = longOf(sc.p, path);
        if (len > 0.05) sc.go(trace([{ x: sc.p.x, z: sc.p.z }, ...path]), Math.max(RUN, len / Math.max(3, left() - 6))); if (left() > 8) sc.add('play', 1.8, { key: 'shake', then: 'stand' }); if (q.by) { sc.turn(q.yaw + PI); sc.go(trace([q.by, { x: q.x, z: q.z }]), 0.45); }
      }
      sc.turn(q.yaw); sc.under = q; sc.loose = false;
      while (left() > 0) { const s = Math.min(left(), 7 + r() * 9), how = q.by ? 'loaf' : c.character === 'sleepy' ? (r() < 0.6 ? 'sleep' : 'loaf') : r() < 0.55 ? 'sit' : 'loaf'; sc.add('rest', left() - s < 0.6 ? left() : s, { how, look: out, mood: how === 'sit' && r() < 0.4 ? 'curious' : null }); }
      return sc;
    }
    // What the sky gives it to do. true: it has done something; w: numbers of its own, so that nothing else changes.
    function under(sc, c, q, w, rest, does, left) {
      const kind = skyAt(sc.end).kind, u = w(), f = forward(q.yaw), up = !!q.seat;
      if (kind === 'stars' && u < 0.5) { rest('watch', 6 + w() * 8, { look: { x: q.x + f.x * 1.5, y: 5, z: q.z + f.z * 1.5 } }); return true; }
      if (kind === 'petals' && !up && u < 0.42) return does('petals', 'stand');
      if (kind === 'dusk' && u < 0.45 && left() > 8) { if (!up) sc.turn(0); rest('watch', Math.min(8 + w() * 7, left() - 3), { look: { x: q.x, y: 1.3, z: q.z - 30 } }); if (!up) sc.turn(q.yaw); return true; }
      if ((kind === 'clear' || kind === 'bow') && !up && q.sun && u < 0.2 && left() > 24) { does('bask', 'sleep'); rest('sleep', 9 + w() * 14); if (left() > 5) rest('stretch', 3.6); return true; }
      return false;
    }

    // What it does at q until the moment `until`.
    function pastime(sc, c, q, until, k) {
      const w = minds() ? rng(hash(`${c.kind}*${k}`)) : null, r = rng(hash(`${c.kind}/${k}`)), left = () => until - sc.end, look = q.look, up = !!q.seat;
      const rest = (how, s, o) => { s = Math.min(s, left()); if (s > 0) sc.add('rest', left() - s < 0.6 ? left() : s, { how, look, ...o }); };
      const does = (key, then) => { if (left() < DOES[key] + 5) return false; sc.add('play', DOES[key], { key, then }); return true; };
      if (c.character === 'sleepy') {
        rest('loaf', 8 + r() * 6, { mood: r() < 0.5 ? 'sleepy' : null }); rest(up || r() < 0.5 ? 'curl' : 'sleep', left() - (up ? 0 : 8)); if (!up && left() > 6) { rest('stretch', 3.6); rest('sit', 9); } return;
      }
      rest(look && r() < 0.6 ? 'watch' : 'sit', 4 + r() * 4, { mood: look && r() < 0.6 ? 'curious' : null });
      while (left() > 0) {
        if (w && under(sc, c, q, w, rest, does, left)) { if (left() > 0) rest('sit', 4 + w() * 4); continue; }
        const u = r(); let done = false;
        if (c.character === 'playful' && !up) {
          if (q.dash && u < 0.24 && left() > 14) { rest('stand', GOT_UP); sc.go(trace([q, q.dash]), RUN); if (r() < 0.5) does('spin', 'stand'); sc.go(trace([q.dash, q]), RUN); sc.turn(q.yaw); done = true; }
          else done = u < 0.42 ? does('roll', 'stand') : u < 0.62 ? does('butterfly', 'stand') : u < 0.8 ? does('jump', 'stand') : does('spin', 'stand');
        } else if (c.character === 'curious' && !up) done = look ? u < 0.4 && look.what !== 'sea' && does('admire', 'sit') : u < 0.45 && does('find', 'stand');
        else if (c.character === 'sweet' && !up) done = u < 0.22 ? does('belly', 'stand') : u < 0.32 && does('roll', 'stand');
        const s = c.character === 'playful' ? 3 + r() * 5 : 7 + r() * 9; rest(look ? (r() < 0.55 ? 'watch' : 'sit') : !done && r() < (c.character === 'sweet' ? 0.5 : 0.2) ? 'loaf' : 'sit', s);
      }
    }
    // On to a bench and down again, from the floor before the seat.
    function onto(sc, q) { sc.seat = q.seat.id; sc.turn(q.yaw + PI); sc.add('rest', 0.5, { how: 'stand', look: { x: q.seat.x, y: q.top, z: q.seat.z } }); sc.hop(q.seat, q.top); sc.bench = q; sc.turn(q.yaw); }
    function off(sc) { const q = sc.bench; sc.turn(q.yaw); sc.hop(q, 0); sc.seat = sc.bench = null; }
    const longOf = (p, path) => path.reduce((s, q, i) => s + Math.hypot(q.x - (i ? path[i - 1] : p).x, q.z - (i ? path[i - 1] : p).z), 0);
    // Along the ground of the plan; from where that knows no way (a yard, behind something that has grown), as people walk.
    function wayTo(p, q, c) {
      const l = landOf(c.zone).way(p, q); if (l) return l;
      try { const r = c.zone === zone && world.route(p.x, p.z, q.x, q.z); if (r && r.length) return r; } catch (e) { console.error('hall cat route error:', e); } return [q];
    }
    // From where script sc has brought it to where it is in its k-th spell, and what it does there. floor: somebody
    // sits on that bench: then it sits down on the grass beside their feet.
    function home(sc, c, k, floor = false) {
      const end = cellFrom(c, k + 1), wet = cover(c, k); if (!wet || (wet.to && sc.end >= wet.to)) return settleAt(sc, c, k, floor, end);
      if (sc.end < wet.from) settleAt(sc, c, k, floor, wet.from); sc.k = k; hide(sc, c, wet.q, wet.to || end, k); return wet.to ? settleAt(sc, c, k, false, end) : sc;
    }
    function settleAt(sc, c, k, floor, end) {
      const q = placeOf(c, k); sc.k = k; sc.loose = false;
      if (sc.bench && sc.bench === q) { sc.turn(q.yaw); pastime(sc, c, q, end, k); return sc; }
      sc.add('rest', GOT_UP, { how: 'stand' }); if (sc.bench) off(sc);
      const to = floor ? { x: q.x + forward(q.yaw).x * 0.35, z: q.z + forward(q.yaw).z * 0.35 } : q, hole = sc.under && sc.under.by, path = [...(hole ? [hole] : []), ...wayTo(hole || sc.p, to, c)], len = longOf(sc.p, path); sc.under = null;
      if (len > 0.05) sc.go(trace([{ x: sc.p.x, z: sc.p.z }, ...path]), Math.max(c.w.v, len / (c.w.spell * 0.5)));
      if (q.seat && !floor) onto(sc, q); else sc.turn(q.yaw);
      sc.loose = floor; pastime(sc, c, floor ? { ...q, seat: null } : q, end, k); return sc;
    }
    // Its k-th spell as it was planned.
    function spell(c, k) {
      if (c.kept.has(k)) return c.kept.get(k);
      landOf(c.zone); const q = placeOf(c, k - 1), before = cover(c, k - 1), wet = before && !before.to ? before.q : null, sc = script(cellFrom(c, k), wet ? { x: wet.x, y: 0, z: wet.z, yaw: wet.yaw } : q.seat ? { x: q.seat.x, y: q.top, z: q.seat.z, yaw: q.yaw } : q); if (wet) sc.under = wet; else if (q.seat) { sc.bench = q; sc.seat = q.seat.id; }
      home(sc, c, k); if (c.kept.size > 5) c.kept.clear(); c.kept.set(k, sc); return sc;
    }
    // Back to its place from where sc has brought it, in this spell or, if there is no time left for that, in the next.
    function back(sc, c) {
      if (c.feast && c.feast.began) { sc.care = sc.end; return table(sc, c); }
      let k = cellAt(c, sc.end); const q = placeOf(c, k), need = sc.bench === q ? 2 : longOf(sc.p, wayTo(sc.p, q, c)) / c.w.v + 15;
      if (sc.end + need > cellFrom(c, k + 1)) k++; sc.care = sc.end; return home(sc, c, k);
    }

    // ---------- a picnic ----------
    // The time since it began is cut into slots; what one does in each is drawn by lot from its kind, the mat's number and the slot, so
    // that one who has been stroked meanwhile, or whom somebody sees only now, is at the same thing as for everybody else.
    const feasts = new Map(), SLOT = 12, STEAL = [6, 8], NAPS = [[11, 18], [28, 36]];          // STEAL: one of them takes a sandwich; NAPS: two lie against each other
    function picnic({ n, x, z, yaw, at, cat, kind = null } = {}) {
      if (!zone || !H.picnic || feasts.has(n) || ![n, x, z, yaw, at].every(Number.isFinite)) return; feasts.set(n, { n, x, z, yaw, T: at / 1000, guests: [], kind, most: H.picnicPlan.CATS - (cat ? 2 : 1), knew: null });      // (one place is for a neighbour's)
    }
    // Who comes: from where their day had them when it began. In the rain that depends on which trees have grown, and whoever has only just come in does
    // not know that yet: so it is worked out once more when they do, and nobody sets out before.
    function invite(f, t) {
      if (t < entered + 2.5 || f.knew === trees || f.guests.some(c => c.feast && c.feast.began)) return; f.knew = trees; for (const c of f.guests) c.feast = null; f.guests = []; const { T, n, x, z } = f, taken = [...feasts.values()].flatMap(o => o.guests);
      const l = all.filter(c => c.zone === zone && c.kind !== f.kind && !taken.includes(c)).map(c => ({ c, d: Math.hypot(now(c, T).x - x, now(c, T).z - z) })).filter(k => k.d < COMES_FAR).sort((a, b) => a.d - b.d || a.c.n - b.c.n).slice(0, f.most);
      f.guests = l.map(k => k.c); l.forEach(({ c }, i) => { c.feast = { f, i, q: H.picnic.nap(f, [3, 2, 0][i]), out: T + 5 + i * 14 + rng(hash(`${c.kind}|${n}`))() * 5, began: false }; });
    }
    function atPicnic(n) { const l = ((feasts.get(n) || {}).guests || []).filter(c => c.script && c.feast && c.feast.began); return { come: l.filter(c => !far(c.at, c.feast.q, 0.3)).length, thief: l.some(c => c.carries === 'sandwich'), nap: l.filter(c => c.step && c.step.how === 'beside').length > 1 }; }
    function picnicOver(n) {
      const f = feasts.get(n); if (!f) return; feasts.delete(n);
      f.guests.forEach((c, i) => { const g = c.feast; c.feast = null; if (!g || !g.began || !c.script || last < 0 || gone(c)) return; const l = interrupt(c, last, null); rouse(l); l.add('rest', 1.2 + i * 1.5, { how: 'sit', look: { x: f.x, y: 0.3, z: f.z } }); follow(c, back(l, c)); });
    }
    // It is time to go there: not out of somebody's hands, nor from a treat. Nobody has seen where it was: then it is there.
    function attend(c, t) {
      const g = c.feast; if (g.began ? c.script : t < g.out) return; if (t > g.f.T + H.picnicPlan.LONGEST || c.meal || c.hands.length || (c.script && t < c.script.care)) return; g.began = true; let l;
      if (c.fresh && t > g.out + 20) l = script(t, { ...g.q, y: 0 }); else { l = interrupt(c, t, null); rouse(l); if (l.bench) off(l); gather(l, g, far(l.p, g.q, 6) ? 1.15 : TROT); } l.care = l.end; follow(c, table(l, c));
    }
    // To its corner from outside, round the mat rather than over the lunch.
    function gather(sc, { f, q }, v) {
      if (!far(sc.p, f, 1.05)) { goTo(sc, q, v); return; } const at = p => Math.atan2(p.x - f.x, p.z - f.z), a0 = at(sc.p), by = turnTo(at(q), a0), n = Math.ceil(Math.abs(by) / 0.6);
      const ring = Array.from({ length: n + 1 }, (_, j) => { const a = a0 + (n ? by * j / n : 0); return { x: f.x + Math.sin(a) * 1.5, z: f.z + Math.cos(a) * 1.5 }; }).filter(p => free(p.x, p.z, 0.13)); if (ring.length) goTo(sc, ring[0], v);
      sc.go(trace([{ x: sc.p.x, z: sc.p.z }, ...ring.slice(1), { x: q.x, z: q.z }]), v);
    }
    // Back at its corner from wherever sc has brought it, and on with it until the mat is gone.
    function table(sc, c) {
      const { f, i, q } = c.feast, two = f.guests.length > 1, thief = hash(`thief|${f.n}`) % f.guests.length === i, mid = { x: f.x, y: 0.22, z: f.z }, end = f.T + H.picnicPlan.LONGEST + 20;
      const loc = (u, v) => ({ x: f.x + Math.cos(f.yaw) * u + Math.sin(f.yaw) * v, z: f.z - Math.sin(f.yaw) * u + Math.cos(f.yaw) * v });      // in the frame of the mat
      const rest = (how, s, o) => { if (s > 0.05) sc.add('rest', s, { how, look: mid, ...o }); }, home1 = v => { if (far(sc.p, q, 0.05)) gather(sc, c.feast, v); sc.turn(q.yaw); };
      home1(TROT);
      while (sc.end < end) {
        const k = Math.floor((sc.end - f.T) / SLOT + 0.02), until = f.T + (k + 1) * SLOT, left = () => until - sc.end, r = rng(hash(`${c.kind}|${f.n}|${k}`)), u = r(), nap = NAPS.find(([a, b]) => k >= a && k < b), wakes = nap && f.T + nap[1] * SLOT;
        if (left() < SLOT - 1 && !nap) { rest(u < 0.5 ? 'sit' : 'loaf', left()); continue; }                      // (in the middle of one: the next is as everybody has it)
        if (nap && wakes - sc.end > 16) {
          // The first where it is, the second against it on the side away from the mat; a third curls up.
          const b = H.catBody.beside && two ? H.catBody.beside(f.guests[0].kind, f.guests[1].kind) : null, a = H.picnic.nap(f, 3), yaw = f.yaw + PI, cs = Math.cos(yaw), sn = Math.sin(yaw), to = b && { x: a.x + b.x * cs + b.z * sn, z: a.z - b.x * sn + b.z * cs };
          if (!b || i > 1 || !free(to.x, to.z, 0.12)) rest('curl', wakes - sc.end - 5);
          else if (!i) { sc.turn(yaw); rest('beside', wakes - sc.end - 5, { look: null }); }
          else { const round = [loc(0.55, -1.32), loc(-0.65, -1.28)].filter(p => free(p.x, p.z, 0.13)); sc.go(trace([{ x: sc.p.x, z: sc.p.z }, ...round, to]), 0.6); sc.turn(yaw + b.yaw); rest('beside', wakes - sc.end - 9, { look: null }); rest('stretch', 3.6); rest('stand', 0.2); sc.go(trace([{ x: sc.p.x, z: sc.p.z }, ...round.reverse(), q]), 0.7); sc.turn(q.yaw); rest('sit', wakes - sc.end); continue; }       // (round behind whoever sits there)
          rest('stretch', 3.6); rest('stand', 0.2); sc.turn(q.yaw); rest('sit', wakes - sc.end); continue;
        }
        if (k === STEAL[0] && thief) {
          // Up to the basket, a sniff, and off with it.
          const back1 = f.T + STEAL[1] * SLOT, w = heading(mid.x, mid.z, q.x, q.z), e = forward(w), at1 = { x: mid.x + e.x * 0.44, z: mid.z + e.z * 0.44 }; rest('watch', 2); rest('stand', 0.4); sc.go(trace([{ x: sc.p.x, z: sc.p.z }, at1]), 0.45); sc.turn(w + PI); sc.add('play', DOES.sniff, { key: 'sniff', then: 'stand', to: { x: mid.x, y: 0.18, z: mid.z }, sure: true });
          const to = [0, 0.5, -0.5, 1, -1].flatMap(by => [2.3, 1.7].map(d => { const g = forward(w + by); return { x: q.x + g.x * d, z: q.z + g.z * d }; })).find(p => free(p.x, p.z, 0.15) && !landOf(zone).played(p, 0.3) && straight(q, p)) || q, from = sc.steps.length;
          sc.go(trace([{ x: sc.p.x, z: sc.p.z }, { x: q.x, z: q.z }, to].filter((p, j, l) => !j || far(p, l[j - 1], 0.05))), RUN); sc.turn(sc.p.yaw + 2.6, 1.4); for (const s of sc.steps.slice(from)) s.carry = 'sandwich';
          rest('eat', Math.max(1, Math.min(6.5, back1 - sc.end - 5)), { look: null }); rest('sit', 1.5, { mood: 'love' }); home1(TROT); rest('sit', back1 - sc.end); continue;
        }
        if (k === STEAL[0] || k === STEAL[0] + 1) { rest('watch', left(), { mood: k === STEAL[0] ? 'curious' : null }); continue; }
        if (u < 0.3) { rest('sit', 3, { look: { x: f.x, y: 0.6, z: f.z } }); rest('eat', 3.4, { look: null }); rest('sit', left(), { mood: 'love' }); }
        else if (u < 0.5) { rest('sit', 1.5); sc.add('play', DOES.sniff, { key: 'sniff', then: 'stand', to: { x: lerp(q.x, f.x, 0.6), y: 0.05, z: lerp(q.z, f.z, 0.6) } }); rest('sit', left()); }
        else rest(u < 0.72 ? 'sit' : u < 0.8 ? 'watch' : 'loaf', left());
      }
      sc.loose = true; sc.k = cellAt(c, sc.end); return sc;
    }
    // Whoever has nothing to do with it goes round it. Only where it is drawn: its day stays what it is.
    function round(c, s, p, dt) {
      if (!feasts.size && !c.side) return; let to = p; if (!(c.feast && c.feast.began) && s.kind !== 'hop' && p.y < 0.05 && H.picnic) to = H.picnic.skirt([...feasts.values()], p, s.kind === 'walk' ? p.yaw : null);
      const o = c.side || { x: 0, z: 0 }, dx = to.x - p.x - o.x, dz = to.z - p.z - o.z, d = Math.hypot(dx, dz), k = c.fresh || d < 1.3 * dt ? 1 : 1.3 * dt / d; o.x += dx * k; o.z += dz * k; c.side = Math.hypot(o.x, o.z) > 1e-4 || feasts.size ? o : null; p.x += o.x; p.z += o.z;
    }
    // What it follows at the moment t.
    function active(c, t) {
      const own = c.script; if (own && t < own.end) return own;
      if (own && own.loose) return (c.script = home(script(own.end, own.p), c, own.k + 1));
      c.script = null; return spell(c, cellAt(c, t));
    }
    // Where step s has it, t seconds into it.
    function placed(s, t) {
      t = clamp(t, 0, s.dur); const spot = { x: s.x, y: s.y, z: s.z, yaw: s.yaw }, u = s.dur ? t / s.dur : 1, k = smooth(u);
      if (s.kind === 'walk' || s.kind === 'halt') { const d = s.kind === 'walk' ? covered(s, t) : s.d + s.slow * s.dur * (u - u * u / 2); spot.x = along(s.path, s.path.x, d); spot.z = along(s.path, s.path.z, d); spot.yaw = along(s.path, s.path.yaw, d) + s.off; }
      else if (s.kind === 'turn') { spot.x += s.dx * k; spot.z += s.dz * k; spot.yaw += s.by * k; }
      else if (s.kind === 'hop') { spot.x = lerp(s.x, s.tx, k); spot.y = lerp(s.y, s.ty, k); spot.z = lerp(s.z, s.tz, k); }
      return spot;
    }

    // ---------- when something calls it away ----------
    // A script that begins where it is at the moment t; who: whom it looks at. was: how it was resting. In the air it cannot
    // turn round, and walking it comes to a stop first.
    function interrupt(c, t, who) {
      const s = stepAt(active(c, t), t), from = s.kind === 'hop' && t > s.from + 0.05 ? s.from + s.dur : t, l = script(from, placed(s, from - s.from));
      l.from = t; l.who = who || null; l.was = s.kind === 'rest' ? s.how : null; if (l.p.y > 0.05) { l.seat = s.seat; l.bench = c.places.find(q => q.seat && q.seat.id === s.seat) || null; }
      if (s.kind === 'walk') l.halt(s, t - s.from); return l;
    }
    // Somebody on one of the pads is about to play: no cat comes to sit there of its own accord, nor stops there on its way.
    const played = p => landOf(zone).played(p, 0.25);
    function follow(c, l) { c.script = l; c.look = null; c.next = Math.max(c.next, l.care); if (c.body && c.body.busy) c.body.stop(); }       // (a leap is not to be stopped)
    const rouse = l => { if (l.was && l.was !== 'stand') l.add('rest', LYING.has(l.was) ? 1.2 : 0.7, { how: 'stand', at: true }); };
    // Whether nothing stands between two places, and from one to the other.
    const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15); for (let i = 1; i < n; i++) if (!free(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), 0.13)) return false; return true; };
    function goTo(l, to, v) {
      if (!far(l.p, to, 0.04)) return; let path = [to]; if (!straight(l.p, to)) try { path = world.route(l.p.x, l.p.z, to.x, to.z); if (!path || !path.length) path = [to]; } catch (e) { console.error('hall cat route error:', e); path = [to]; }
      l.go(trace([{ x: l.p.x, z: l.p.z }, ...path]), v);
    }
    // Where it stands before somebody: on the side it comes from, or as near to that as there is room; beside a pad rather than on it.
    function knee(from, who) {
      const yaw = heading(from.x, from.z, who.x, who.z); const list = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6].map(by => { const f = forward(yaw + by); return { x: who.x - f.x * KNEE, z: who.z - f.z * KNEE }; }).filter(q => free(q.x, q.z, 0.13)); return list.find(q => !landOf(zone).played(q)) || list[0];
    }
    const facing = (l, who) => { const yaw = heading(l.p.x, l.p.z, who.x, who.z); if (far(l.p, who, 0.05) && Math.abs(turnTo(yaw, l.p.yaw)) > 0.4) l.turn(yaw, 1.2); };
    // Up to whoever it is, against their legs, and it stays with them for a while. there: when it gets there, at: where they were.
    function greet(c, who, t, { v = TROT, does = 'rub', stay = 8 } = {}) {
      const l = interrupt(c, t, who); rouse(l); if (l.bench) off(l); const to = knee(l.p, who);
      if (to) goTo(l, to, v); else facing(l, who); l.there = l.end; l.at = { x: who.x, z: who.z }; if (to) l.add('play', DOES[does], { key: does, then: 'stand', to: { x: who.x, z: who.z }, sure: true });
      facing(l, who); l.add('rest', stay, { how: 'sit', mood: 'love', at: true }); follow(c, back(l, c)); return l;
    }
    // Two steps back, and from there it looks at them. It is not afraid; it only does not know them yet.
    function shy(c, who, t) {
      const l = interrupt(c, t, who), away = heading(who.x, who.z, l.p.x, l.p.z);
      const to = l.bench ? null : [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(by => { const f = forward(away + by); return { x: l.p.x + f.x * 1.05, z: l.p.z + f.z * 1.05 }; }).find(q => free(q.x, q.z, 0.2) && !played(q) && straight(l.p, q));
      if (!l.bench) { rouse(l); if (to) goTo(l, to, 0.62); facing(l, who); } l.add('rest', 8, { how: 'sit', mood: 'curious', at: true }); follow(c, back(l, c));
    }
    // It has noticed somebody and does not mind: it looks up; one that was on its way stops for them.
    function stays(c, who, t, s, seconds, mood) {
      if (s.kind === 'walk' && !played(c.at)) { const l = interrupt(c, t, who); facing(l, who); l.add('rest', seconds, { how: 'sit', mood, at: true }); follow(c, back(l, c)); }
      else { c.look = { who, to: t + seconds }; if (mood && c.body && c.seen && !c.body.busy && !LYING.has(s.how)) c.body.mood(mood); }
    }
    // Whoever comes near. Whether it gets up for them follows from who they are, from the spell and from its character.
    function meet(c, s, t) {
      if ((c.feast && c.feast.began) || c.meal || c.hands.length || t < c.next || !['rest', 'walk', 'turn'].includes(s.kind) || (c.script && t < c.script.care)) return;
      const me = crowd[0]; if (friend(c) && me && known(c, me, s, t)) return;
      for (const p of crowd) {
        const d = Math.hypot(p.x - c.at.x, p.z - c.at.z), m = c.met.get(p.id), sweet = c.character === 'sweet'; if (m && d > (sweet ? 4.4 : FAR)) m.near = false;
        if (d > (sweet && !p.walking ? 3.4 : NEAR) || (friend(c) && p === me)) continue; if (m && (m.near || t - m.at < AGAIN)) { m.near = true; continue; }
        c.met.set(p.id, { near: true, at: t }); const roll = hash(`${c.kind}.${cellAt(c, t)}.${p.id}`) % 100, asleep = s.kind === 'rest' && LYING.has(s.how);
        if (sweet && !asleep && roll < 70 && !played(p)) greet(c, p, t, { does: roll < 40 ? 'rub' : 'bump' });
        else if (c.character === 'playful' && s.kind === 'rest' && roll < 40 && !s.seat) { const l = interrupt(c, t, p), key = roll < 20 ? 'spin' : 'jump'; rouse(l); l.add('play', DOES[key], { key, then: 'stand', sure: true }); l.add('rest', 3, { how: 'sit', at: true }); follow(c, back(l, c)); }
        else if (!asleep) stays(c, p, t, s, 4.5, sweet ? 'glad' : c.character === 'curious' ? 'curious' : null);
        return;
      }
    }

    // ---------- the one I have taken to my heart ----------
    // For me alone. At first it takes two steps back, then it stays, and when it trusts me it comes to meet me from afar.
    // true: that is done, and nobody else is looked at in this moment.
    function known(c, me, s, t) {
      const d = Math.hypot(me.x - c.at.x, me.z - c.at.z);
      if (pal.trust >= 1) {
        if (d > KNOWS || played(me) || s.kind === 'turn' || (me.walking && d < 1.2)) return false;
        const does = ['rub', 'belly', 'bump', 'rub', 'knead'][c.calls++ % 5]; if (c.body && c.seen && !c.body.busy) c.body.mood(d > 3 ? 'excited' : 'glad'); if (cats.onSound) cats.onSound('meow', c.out);
        const l = greet(c, me, t, { v: d > 3.2 ? RUN : TROT, does, stay: 12 }); l.runs = 0; c.next = l.care + 24; return true;
      }
      const new_ = pal.trust < 0.35; if (d > (new_ ? 1.8 : 2.1)) return false;
      if (new_) shy(c, me, t); else stays(c, me, t, s, 9, 'glad'); c.next = Math.max(c.next, t + (new_ ? AGAIN : 26)); return true;
    }
    // I have walked on while it was on its way to me: it comes after me.
    function after(c, t) {
      const l = c.script, me = crowd[0]; if (!l || l.runs == null || !me || l.runs > 5 || Math.abs(t - l.there) > 0.4 || !far(me, l.at, 0.7) || played(me)) return;
      const g = greet(c, me, t, { v: far(me, c.at, 3) ? RUN : 1, stay: 12 }); g.runs = l.runs + 1; c.next = g.care + 24;
    }

    // ---------- a treat ----------
    // On the floor between the two: before its nose if it is near, else before their feet, and it comes for it.
    function landing({ p: me, bench }, who) {
      const d = Math.hypot(who.x - me.x, who.z - me.z);
      if (bench) { const o = bench.seat, f = forward(bench.yaw), side = (who.x - o.x) * -f.z + (who.z - o.z) * f.x < -0.05 ? -0.365 : 0.365; return { x: o.x - f.z * side + f.x * 0.03, y: o.y, z: o.z + f.x * side + f.z * 0.03 }; }
      const from = d > 2.2 ? who : me, dir = d > 0.1 ? heading(me.x, me.z, who.x, who.z) + (from === who ? PI : 0) : me.yaw, list = [];
      for (const r of from === who ? [0.75, 0.55] : [clamp(d - 0.45, EAT, 0.75), EAT]) for (let i = 0; i < 12; i++) { const f = forward(dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 6); list.push({ x: from.x + f.x * r, z: from.z + f.z * r }); }
      const f = forward(me.yaw), to = list.find(o => far(o, who, 0.34) && free(o.x, o.z, 0.13)) || world.settle(me.x + f.x * EAT, me.z + f.z * EAT, 0.13); return { x: to.x, y: 0, z: to.z };
    }
    const reached = (id, x, z, t) => { const c = all[id]; return c && zone && c.zone === zone && !gone(c) && [x, z, t].every(Number.isFinite) && !(c.meal && t < c.meal.over) ? c : null; };
    function feed({ cat: id, key, x, z, at } = {}) {
      const t = Math.max(at / 1000, last), c = reached(id, x, z, t); if (!c) return null;
      const by = crowd.find(p => Math.hypot(p.x - x, p.z - z) < 0.6), who = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, id: by && by.id }, l = interrupt(c, t, who); if (far(l.p, who, l.bench ? REACH : COME)) return null;
      const m = landing(l, who), look = { x: m.x, y: m.y, z: m.z }; m.land = at / 1000 + FLIGHT; if (l.bench) l.add('rest', 0.7, { how: 'stand', look }); else rouse(l);
      if (l.end < m.land + 0.1) l.add('rest', m.land + 0.1 - l.end, { how: 'stand', look });
      const gap = Math.hypot(m.x - l.p.x, m.z - l.p.z), yaw = gap > 0.02 ? heading(l.p.x, l.p.z, m.x, m.z) : l.p.yaw, f = forward(yaw), to = { x: m.x - f.x * EAT, z: m.z - f.z * EAT };
      if (l.bench || Math.abs(gap - EAT) < 0.35) l.turn(yaw, 1.5, to); else { goTo(l, to, gap > 3 ? RUN : gap > 1 ? TROT : 0.45); l.turn(heading(l.p.x, l.p.z, m.x, m.z), 1.5); }
      l.add('rest', 0.7, { how: 'eat', look }); m.bites = l.end; l.add('rest', BITES * BITE, { how: 'eat', look }); m.thanks = l.end; if (!l.bench) facing(l, who); l.add('rest', 4, { how: 'sit', mood: 'love', at: true }); m.over = l.end;
      if (key === 'cat_cake' && !l.bench) for (const [does, then] of [['spin', 'stand'], ['hum', 'sit']]) { l.add('play', DOES[does], { key: does, then, sure: true }); l.add('rest', 2.5, { how: 'sit', mood: 'love', at: true }); }      // (a cake!)
      m.yaw = l.bench ? l.bench.yaw : heading(m.x, m.z, who.x, who.z); m.cues = [[t + 0.3, 'meow'], ...Array.from({ length: BITES }, (_, i) => [m.bites + (i + 0.25) * BITE, 'catEat']), [m.thanks + 0.7, 'purr']];
      follow(c, back(l, c)); for (const h of c.hands) h.to = Math.min(h.to, t + 0.4); if (c.meal) clear(c); m.model = serve(THREE, root, key, m); c.meal = m; c.out.eating = true; return { x: m.x, y: m.y, z: m.z };
    }
    function clear(c) { H.dispose(c.meal.model); c.meal = null; }

    // ---------- a hand on its fur ----------
    function pet({ cat: id, x, z, at, who: by } = {}) {
      const t = Math.max(at / 1000, last), c = reached(id, x, z, t); if (!c) return null;
      const who = { id: by, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }, first = c.hands.find(o => o.who.id !== by && o.to > t + 0.5), h = { who, from: t + 0.35, to: 0, cues: [] }; let place;
      if (first) {
        // Somebody else's hand is on it already: whoever stands near enough joins in.
        place = { ...c.at }; if (far(place, who, 1.6)) return null; h.from = Math.max(h.from, first.from); h.to = Math.min(h.from + PET, c.script ? c.script.care : Infinity); if (h.to < h.from + 1) return null;
      } else {
        const l = interrupt(c, t, who); if (far(l.p, who, l.bench ? 1.3 : COMES)) return null;
        // One that rests stays as it is, if they are beside it; one that is up and about comes to their knee.
        const calm = (l.was && l.was !== 'stand' && l.was !== 'stretch' && l.was !== 'eat' && !far(l.p, who, 1.1)) || !!l.bench;
        if (!calm) { const to = knee(l.p, who); rouse(l); if (to && far(to, l.p, 0.1)) goTo(l, to, TROT); facing(l, who); h.from = l.end + 0.2; h.cues.push([t + 0.3, 'meow']); }
        place = { ...l.p }; h.to = h.from + PET; l.add('rest', h.to - l.end + 0.8, { how: calm && l.was && l.was !== 'stand' ? l.was : 'sit', at: true }); follow(c, back(l, c));
      }
      h.cues.push([h.from + 0.5, 'love'], [h.from + 0.6, 'purr'], [h.from + 3.3, 'purr'], [h.from + 3.4, 'love']); for (const o of c.hands) if (o.who.id === by) o.to = Math.min(o.to, t); c.hands = [...c.hands.slice(-5), h];
      return { x: place.x, y: place.y, z: place.z, from: h.from * 1000, to: h.to * 1000, cat: c.out, hand: () => palm(c, h), stop() { h.to = Math.min(h.to, last + 0.4); } };
    }
    // Down from its head to its back, and through the air to its head again.
    const W = new THREE.Vector3();
    function palm(c, h) {
      if (!c.body || !c.seen || last > h.to + 0.05) return null; const u = (((last - h.from) / STROKE) % 1 + 1) % 1, down = u < 0.64, k = 0.8 * (down ? smooth(u / 0.64) : 1 - smooth((u - 0.64) / 0.36)), { x, y, z } = c.body.hand();
      c.body.anchor('back').getWorldPosition(W); return { x: lerp(x, W.x, k), y: lerp(y, W.y + 0.03, k) + (down ? 0 : 0.07 * Math.sin(PI * (u - 0.64) / 0.36)), z: lerp(z, W.z, k) };
    }

    // ---------- every frame ----------
    const view = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(), eye = world.camera.position;
    const sees = (p, more) => { ball.center.set(p.x, p.y + 0.25, p.z); ball.radius = 0.7 + more; return view.intersectsSphere(ball); }, away = p => Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
    function show(c, on) { if (c.seen === on) return; c.seen = on; if (on) root.add(c.body.root); else root.remove(c.body.root); }
    // A body takes a moment to make: one after the other, those I can see first.
    function dress(t) {
      if (Math.abs(t - made) < 0.09) return; const c = coat ? all.find(k => k.kind === warmed) : all.filter(k => k.zone === zone && !k.body && !gone(k)).map(k => ({ k, d: away(k.at) + (sees(k.at, 0) ? 0 : 99) })).sort((a, b) => a.d - b.d).map(o => o.k)[0]; if (!c) return; made = t;
      // Its coat first: a few milliseconds of it at a time if the body can do that, or else all of it in this frame, and the cat in the next.
      if (warmed !== c.kind) {
        warmed = c.kind; coat = null; if (!H.catBody.ready) { H.catBody.warm(THREE, c.kind); return; }
        coat = 'soon'; H.catBody.ready(THREE, c.kind).catch(e => { console.error('hall cat coat error:', e); }).then(() => { if (warmed === c.kind) coat = null; }); return;
      }
      if (coat) return;
      c.body = H.catBody.create({ THREE, kind: c.kind }); c.body.onSound = name => { if (cats.onSound && c.seen) cats.onSound(name, c.out); }; c.fresh = true;
    }
    // What this step asks of the body, once, when it begins; into: how long ago that was.
    function begin(c, s, into) {
      const b = c.body; c.step = s; c.done = false; if (s.carry || c.carries) { c.carries = s.carry || null; b.carry(c.carries); } b.go(s.kind === 'walk' ? s.v : 0);
      if (s.kind === 'rest') { if (into > 1) b.rest(s.how); if (s.mood && into < 0.6 && !LYING.has(s.how)) b.mood(s.mood); }
      else if (s.kind === 'play') { if (into > 0.8 || !b.play(s.key, s.to || null)) b.rest(s.then); }
      else { b.rest('stand'); if (s.kind === 'hop' && into < 0.3) b.jump({ x: s.tx, y: s.ty, z: s.tz }); }
    }
    function eyesOf(c, s, t) {
      if (c.look && t > c.look.to) c.look = null; const who = c.look ? c.look.who : s.at && c.script ? c.script.who : null; if (!who) return s.look || null;
      const p = (who.id != null && crowd.find(o => o.id === who.id)) || who; return { x: p.x, y: 0.92 + (p.up || 0), z: p.z };
    }
    function drive(c, t, dt) {
      if (c.feast) attend(c, t);
      let sc = active(c, t), s = stepAt(sc, t);
      if (t - last < 0.7 && t >= last) {
        const cared = c.script && t < c.script.care; after(c, t);
        // Somebody sits where it wants to jump up: it makes do with the grass beside their feet.
        if (s.seat != null && s.kind !== 'hop' && !cared && crowd.some(p => p.seat === s.seat)) {
          const l = interrupt(c, t, null), k = cellAt(c, t), q = placeOf(c, k); rouse(l); if (l.bench) off(l); l.seat = null; l.care = l.end;
          follow(c, q.seat && q.seat.id === s.seat && cellFrom(c, k + 1) - l.end > 14 ? home(l, c, k, true) : back(l, c));
        } else meet(c, s, t);
        sc = active(c, t); s = stepAt(sc, t);
      }
      const p = placed(s, t - s.from), b = c.body, o = c.out, f = c.off; round(c, s, p, dt);
      o.state = s.kind === 'rest' ? LIKE[s.how] || 'sit' : s.kind === 'play' ? 'stand' : s.kind === 'hop' ? 'hop' : 'walk'; o.eating = !!c.meal && t < c.meal.over; o.stroked = c.hands.some(h => t < h.to);
      if (!b || !(sees(p, c.seen ? 0.6 : 0.2) || (c.seen && sees(b.at, 0.6)))) {
        // Nobody sees it: where it is, and nothing else.
        if (b) show(c, false); f.x = f.z = f.yaw = 0; c.fresh = true; Object.assign(c.at, p); o.x = p.x; o.y = p.y; o.z = p.z; return;
      }
      if (c.fresh) {
        // It has been at this for a while already.
        b.stop(); Object.assign(b.at, p); begin(c, s, 9); b.mood(null); show(c, true); for (let i = 0; i < 6; i++) b.update(0.5, t, 0); Object.assign(b.at, p); c.fresh = false; f.x = f.z = f.yaw = 0;
      } else if (s !== c.step) { if (b.busy && s.sure) b.stop(); if (!b.busy) begin(c, s, t - s.from); }
      // The body moves by itself while it leaps or plays. What is then between it and its place it walks off, little by little.
      if (!b.busy) {
        if ((c.busy || sc !== c.last) && !far(b.at, p, 2)) { f.x = b.at.x - p.x; f.z = b.at.z - p.z; f.yaw = turnTo(b.at.yaw, p.yaw); }
        const d = Math.hypot(f.x, f.z), k = d > 1e-4 ? Math.max(0, 1 - 0.5 * dt / d) : 0; f.x *= k; f.z *= k; f.yaw = Math.sign(f.yaw) * Math.max(0, Math.abs(f.yaw) - 2 * dt);
        b.at.x = p.x + f.x; b.at.y = p.y; b.at.z = p.z + f.z; b.at.yaw = p.yaw + f.yaw;
        // It sits or lies down only once it stands where it is to: a step would have it on its feet again. (A stretch ends by itself.)
        if (s.kind === 'rest' && s === c.step && Math.hypot(f.x, f.z) < 0.004 && Math.abs(f.yaw) < 0.01 && (s.how !== 'stretch' || !c.done)) { b.rest(s.how); c.done = true; }
      }
      c.busy = b.busy; c.last = sc; const e = eyesOf(c, s, t); if (e) b.look(e.x, e.y, e.z); else b.look(null);
      b.update(dt, t, away(b.at)); Object.assign(c.at, b.at); o.x = c.at.x; o.y = c.at.y; o.z = c.at.z;
    }
    function update(dt, now, people) {
      const t = now / 1000; crowd = people || []; cats.here.length = 0; if (!zone) return; dt = dt || 0.016;
      M.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse); view.setFromProjectionMatrix(M);
      const jumped = last >= 0 && (t < last || t - last > 0.7); look(t); for (const f of feasts.size > 1 ? [...feasts.values()].sort((a, b) => a.T - b.T) : feasts.values()) invite(f, t);
      for (const c of all) {
        if (c.zone !== zone) continue; if (gone(c)) { if (c.body) show(c, false); if (c.meal) clear(c); c.hands = []; continue; }
        if (jumped) { c.fresh = true; if (t < last) c.script = null; } drive(c, t, dt); if (c.body) cats.here.push(c.out);
        if (c.meal) { const m = c.meal; while (m.cues.length && t >= m.cues[0][0]) { const [when, name] = m.cues.shift(); if (t - when < 0.6 && cats.onSound) cats.onSound(name, c.out); } if (t > m.over) clear(c); else nibble(m, t); }
        for (const h of c.hands) {
          const p = crowd.find(o => o.id === h.who.id); if (t > h.from && (!p || far(p, c.at, 1.5))) h.to = Math.min(h.to, t + 0.5);                       // they have walked off
          while (h.cues.length && t >= h.cues[0][0]) { const [when, name] = h.cues.shift(); if (t - when > 0.6 || when > h.to) continue; if (name !== 'love') { if (cats.onSound) cats.onSound(name, c.out); } else if (c.seen && !c.body.busy) c.body.mood('love'); }
        }
        if (c.hands.length) c.hands = c.hands.filter(h => t <= h.to + 1);
      }
      dress(t); last = t;
    }
    function enter(next) {
      for (const c of all) { if (c.meal) clear(c); if (c.body) show(c, false); c.script = c.look = c.last = null; c.hands = []; c.met.clear(); c.fresh = true; c.calls = 0; c.feast = c.side = null; c.out.eating = c.out.stroked = false; }
      feasts.clear(); cats.here.length = 0; last = -1; room = next || null; if (room) settle(); const z = room && room.kind === 'garden' ? G.zoneOf(room.id) : 0; zone = all.some(c => c.zone === z) ? z : 0; if (!zone) return;
      const t = entered = Date.now() / 1000; landOf(zone); look(t, true); for (const c of all) if (c.zone === zone) { Object.assign(c.at, now(c, t)); c.next = t + 1.5; }
    }
    // Where the plan has it.
    function now(c, t) { const s = stepAt(spell(c, cellAt(c, t)), t); return placed(s, t - s.from); }
    function mine(cat) {
      const k = cat && P.kind(cat.kind), had = pal; pal = k ? { kind: k.key, trust: P.trust(cat), mine: !!cat.mine } : null; if (!pal) return;
      const c = all[k.n]; if (pal.trust >= 1 && !(had && had.kind === pal.kind && had.trust >= 1)) c.next = Math.min(c.next, Math.max(last + 2, c.script ? c.script.care + 1 : 0));       // it has just come to trust me
    }
    // Now, wherever I am. null: there is no such cat, or it lives with me by now.
    function where(kind) {
      if (!zone) settle(); const c = all.find(k => k.kind === kind); if (!c || gone(c)) return null; const t = Date.now() / 1000, p = c.zone === zone && Math.abs(t - last) < 1 ? c.at : now(c, t); return { zone: c.zone, x: p.x, z: p.z };
    }
    function planned(kind, t) {
      if (!zone) settle(); const c = all.find(k => k.kind === kind); if (!c) return null;
      const l = spell(c, cellAt(c, t)).steps, i = l.findIndex(s => t < s.from + s.dur), s = l[i < 0 ? l.length - 1 : i], how = s.kind === 'rest' ? s.how : null, lies = LYING.has(how); let a = l.indexOf(s), b = a;
      // As long as it stays lying down, or stays where it is.
      const same = o => !!o && o.kind === 'rest' && o.how !== 'stand' && LYING.has(o.how) === lies; if (how) { while (same(l[a - 1])) a--; while (same(l[b + 1])) b++; }
      return { zone: c.zone, ...placed(s, t - s.from), how: how === 'stand' ? null : how, lies, from: l[a].from, until: l[b].from + l[b].dur, seat: s.seat };
    }
    function nearest(x, z) { let cat = null, d = Infinity; for (const c of cats.here) { const e = Math.hypot(c.x - x, c.z - z); if (e < d) { d = e; cat = c; } } return cat ? { cat, d } : null; }
    // One that nobody sees has only its plan to go by.
    function still() {
      if (!zone || last < 0) return []; return all.filter(c => c.zone === zone && !gone(c)).map(c => {
        if (c.body && c.seen) return { kind: c.kind, pose: c.body.still, ...c.body.at, wear: {} };
        const s = stepAt(active(c, last), last), p = placed(s, last - s.from); return { kind: c.kind, pose: s.kind === 'rest' ? s.how : s.kind === 'walk' ? 'walk' : s.kind === 'hop' ? 'leap' : 'stand', x: p.x, y: p.y, z: p.z, yaw: p.yaw, wear: {} };
      });
    }
    // From a moment before it jumps up until it is down again.
    function sitsOn(id) { if (zone && last >= 0) for (const c of all) if (c.zone === zone && !gone(c)) for (const t of [last, last + 4]) if (stepAt(c.script && t < c.script.end ? c.script : spell(c, cellAt(c, t)), t).seat === id) return true; return false; }
    settle();
    const cats = {
      root, here: [], onSound: null, enter, update, nearest, feed, pet, sitsOn, still, mine, where, planned, picnic, picnicOver, atPicnic, get own() { return pal && pal.mine ? pal.kind : null; },
      dispose() { enter(null); for (const c of all) if (c.body) { c.body.dispose(); c.body = null; } H.dispose(root); },
    };
    if (H.isLocal) cats.debug = { all, spell, cellAt, cellFrom, placeOf, placed, stepAt, landOf, active, now, cover, dry, feasts };       // for trying things out on one's own computer
    return cats;
  }

  // ==================== the cats of the hall ====================
  function create(o) {
    return o.wild && H.catPlan && H.gardenPlan && H.gardenPlan.zoneOf && H.catBody.create && H.gardenLand && H.gardenLand.catLand ? outdoors(o) : indoors(typeof o.rooms === 'function' ? { ...o, rooms: o.rooms() } : o);
  }
  function indoors({ THREE, rooms, world }) {
    const N = Math.max(1, Math.floor(rooms.filter(r => r.kind === 'artist').length / ROOMS_EACH));
    const round = tour(rooms), T = round.length, first = spread(round, N);
    const stayAt = (id, t) => Math.floor(t / STAY + ahead(id)), stayFrom = (id, k) => (k - ahead(id)) * STAY, roomAt = (id, k) => round[(((k + first[id]) % T) + T) % T];
    const root = new THREE.Group();
    const all = Array.from({ length: N }, (_, id) => ({
      id, out: { id, x: 0, y: 0, z: 0, eating: false, stroked: false, state: 'sit' },             // out: what the page is given
      body: null, at: { x: 0, y: 0, z: 0, yaw: 0 }, script: null,                                 // where it was drawn last, and what it was doing
      row: new Float64Array(ROW), past: new Float64Array(ROW), gap: new Float64Array(ROW), changed: -9,      // all of it, in the last frame and the one before (draw)
      detour: null, meal: null, hands: [], look: null, met: new Map(), gaze: { on: false, yaw: 0, pitch: 0, vy: 0, vp: 0 },
    }));

    // ---------- one moment of a step ----------
    // Each act puts the cat's place into `spot` and its body into `pose`, which begin as the place where the step
    // begins and a cat standing there. Every step ends where the next one starts. t: seconds into the step.
    const play = puppet(THREE), { pose, more, apply, blink, hump, stepping, twitch, asleep, yawn, trail, tilt, wander, LOOKS } = play, spot = { x: 0, y: 0, z: 0, yaw: 0, floor: 0 };              // floor: the height of what is under it
    let calm = 0;                                                             // how much a hand is on it
    // Walking, d metres along the path of step s. size: how big its steps are, and how much it leans into the bends.
    function stride(s, d, size) {
      const p = s.path, keen = smooth(size), yaw = along(p, p.yaw, d), ahead = along(p, p.yaw, d + 0.11), behind = along(p, p.yaw, d - 0.11), small = clamp(p.len / 0.5, 0.45, 1);
      spot.x = along(p, p.x, d); spot.z = along(p, p.z, d); spot.yaw = yaw + s.off;
      pose.bend += clamp(ahead - behind, -1, 1) * keen; pose.hyaw += clamp((along(p, p.yaw, d + 0.35) - yaw) * 0.45, -0.5, 0.5) * keen; pose.hy -= 0.008 * size;
      stepping(d, size * small, STRIDE * small, 1, clamp((ahead - behind) / 0.22, -4, 4));
    }
    const act = {
      still(s, t, abs) { const k = smooth(Math.min(t, s.dur - t) / 0.5); wander(s.seed || 1, t + LOOKS, k * (1 - calm)); pose.eye = blink(abs); more.flick = 0.05 * Math.sin(t * 2.1) * k; return 'stand'; },
      turn(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u), dir = Math.sign(s.by), on = Math.sin(PI * u) ** 2;
        spot.yaw = s.yaw + s.by * k; spot.x += s.dx * k; spot.z += s.dz * k; pose.bend += dir * Math.min(0.9, Math.abs(s.by) * 0.6) * on; pose.hyaw += dir * 0.25 * on; pose.eye = blink(abs);
        stepping(s.way * k, Math.min(1, Math.min(u, 1 - u) * 5), clamp(0.17 * s.way / s.dur, TURN_REACH, 0.095), -(s.dx * Math.sin(spot.yaw) + s.dz * Math.cos(spot.yaw)) / s.way, s.by / s.way); return 'walk';
      },
      walk(s, t, abs) { stride(s, covered(s, t), clamp(Math.min(t, s.dur - t) / RAMP * 1.3, 0, 1)); pose.eye = blink(abs); return 'walk'; },
      // Comes to a stop on the way.
      halt(s, t, abs) { const u = clamp(t / s.dur, 0, 1), k = 1 - smooth(u); stride(s, s.d + s.slow * s.dur * (u - u * u / 2), s.size * k); pose.eye = blink(abs); return 'walk'; },
      // On to a bench or down from it: low first, then through the air like something thrown.
      hop(s, t, abs) {
        const up = s.ty > s.y, air = up ? 0.54 : 0.48, go = s.ready, end = go + air, u = clamp((t - go) / air, 0, 1), y0 = s.y, y1 = s.ty, top = Math.max(y0, y1) + (up ? 0.17 : 0.10);
        const a = Math.sqrt(top - y0), b = Math.sqrt(top - y1), w = u * (a + b), k = up ? Math.pow(u, 1.25) : u;
        spot.y = top - (w - a) * (w - a); spot.x = lerp(s.x, s.tx, k); spot.z = lerp(s.z, s.tz, k);
        const low = smooth(t / (go * 0.6)) * (1 - smooth((t - go) / 0.10)), flying = hump(t, go - 0.02, go + 0.12, end - 0.12, end + 0.02), land = hump(t, end - 0.08, end + 0.03, end + 0.05, s.dur);
        blend(pose, POSES.crouch, Math.max(low, land * 0.8));
        if (up) pose.twist += 0.07 * Math.sin(t * 24) * hump(t, 0.25, 0.4, go - 0.12, go); else pose.hpitch -= 0.55 * low;       // the bottom wiggles; or it looks where it will land
        blend(pose, POSES.leap, flying); tilt((up ? lerp(0.85, -0.30, u) : lerp(0.10, -0.62, u)) * flying); pose.eye = blink(abs);
        // The seat reaches a quarter of a metre round its middle.
        spot.floor = Math.hypot(spot.x - (up ? s.tx : s.x), spot.z - (up ? s.tz : s.z)) < 0.26 ? Math.max(y0, y1) : Math.min(y0, y1); return 'hop';
      },
      sit(s, t, abs) {
        const u = Math.min(t / 1.1, (s.dur - t) / 0.9), k = smooth(u); let keen = k;                                             // keen: how much it looks about
        blend(pose, POSES.sit, k, 0); stepTo(pose, POSES.sit, u); pose.eye = blink(abs); more.breath = 0.022 * Math.sin(t * 1.9) * k; more.flick = 0.09 * Math.sin(t * 1.3) * Math.sin(t * 0.37) * k;
        for (const a of s.acts) {
          if (t <= a.from || t >= a.to) continue;
          const w = Math.min(t - a.from, a.to - t);
          if (a.kind === 'nod') { pose.eye *= 1 - hump(t, a.from, a.from + 0.8, a.to - 0.9, a.to); pose.hpitch -= 0.05 * smooth(w / 0.8); keen *= 1 - 0.7 * smooth(w / 0.5); }
          else if (a.kind === 'loaf') { const q = smooth(w / 1.3); blend(pose, POSES.loaf, q, 0); stepTo(pose, POSES.loaf, w / 1.3); keen *= 1 - 0.75 * q; pose.eye *= 1 - smooth((w - 2.2) / 1.2); }
          else {
            const l = smooth(w / 0.7) * (1 - calm), lap = Math.sin((t - a.from) * TAU * 1.35) * l;
            blend(pose, POSES.lick, l); pose.hpitch -= 0.11 * lap; pose.hy += 0.006 * lap; pose.f[5] += 0.010 * lap; pose.mouth = 0.34 * Math.max(0, -lap); keen *= 1 - l;
          }
        }
        wander(s.seed, t, keen * (1 - calm)); twitch(abs, 1, k); return 'sit';
      },
      // Round and round on the place where it will lie, on a small circle.
      round(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), dir = Math.sign(s.by), k = (u < 0.12 ? u * u / 0.24 : u > 0.88 ? 0.88 - (1 - u) * (1 - u) / 0.24 : u - 0.06) / 0.88, on = smooth(Math.min(u, 1 - u) * 6);
        const wide = s.y > 0.05 ? 0.03 : 0.07, yaw = s.yaw + s.by * k, off = wide * on * dir; spot.yaw = yaw; spot.x += Math.cos(yaw) * off; spot.z -= Math.sin(yaw) * off;
        pose.bend += dir * 1.25 * on; pose.hyaw += dir * 0.35 * on; pose.hpitch -= 0.22 * on; pose.hy -= 0.02 * on; pose.y -= 0.014 * smooth((u - 0.5) * 2);
        pose.tpitch -= 0.2 * on; pose.tcy -= dir * 0.10 * on; pose.eye = blink(abs);
        stepping(Math.abs(s.by) * k * TURN_R, on, TURN_REACH, wide / TURN_R, dir / TURN_R); return 'walk';
      },
      curl(s, t, abs) {
        const low = smooth((t - 1.0) / 1.1); pose.y -= 0.014 * (1 - smooth(t / 0.8));
        blend(pose, ROUSED[s.side], smooth(t / 1.4)); trail(POSES.stand, ROUSED[s.side], smooth(t / 0.6)); pose.eye = (1 - smooth((t - 0.7) / 0.9)) * blink(abs);
        blend(pose, CURLED[s.side], low); asleep(abs, s.side, low); return 'sleep';
      },
      sleep(s, t, abs) { become(pose, CURLED[s.side]); asleep(abs, s.side, 1); return 'sleep'; },
      wake(s, t, abs) {
        become(pose, CURLED[s.side]); blend(pose, ROUSED[s.side], smooth(t / 1.1)); asleep(abs, s.side, 1 - smooth(t / 1.2));
        pose.eye = 0.6 * smooth((t - 0.5) / 0.6) * blink(abs); yawn(hump(t, 1.4, 2.1, 2.7, 3.4)); return 'sleep';
      },
      // Somebody has woken it: the head comes up at once.
      rouse(s, t, abs) { become(pose, CURLED[s.side]); blend(pose, ROUSED[s.side], smooth(t / 0.55)); pose.eye = 0.6 * smooth((t - 0.1) / 0.35) * blink(abs); return 'sleep'; },
      rise(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u); blend(pose, ROUSED[s.side], 1 - k); trail(ROUSED[s.side], POSES.stand, smooth((u - 0.55) / 0.45));
        pose.eye = lerp(0.6, 1, k) * blink(abs); pose.y += 0.012 * Math.sin(PI * u); return 'stand';
      },
      stretch(s, t, abs) {
        const u = Math.min(t / 1.0, (s.dur - t) / 0.9), k = smooth(u), shiver = Math.sin(t * 46) * k; pose.eye = blink(abs);
        blend(pose, POSES.stretch, k, 0); stepTo(pose, POSES.stretch, u);
        pose.y += 0.0012 * shiver; pose.f[0] += 0.0015 * shiver; more.flick = 0.05 * Math.sin(t * 5) * k; return 'stretch';
      },
      // From sitting on to its feet.
      up(s, t, abs) { const u = 1 - t / s.dur; blend(pose, POSES.sit, smooth(u), 0); stepTo(pose, POSES.sit, u); pose.eye = blink(abs); return 'stand'; },
      // Pleased: the tail straight up, eyes closed slowly at the one it likes.
      glad(s, t, abs) {
        const k = smooth(Math.min(t / 0.6, (s.dur - t) / 0.6)), n = s.dur * 0.42; blend(pose, POSES.glad, k); more.flick = 0.06 * Math.sin(t * 5.2) * k; pose.tyaw += 0.10 * Math.sin(t * 2.6) * k;
        pose.eye = blink(abs) * (1 - hump(t, n, n + 0.5, n + 1.1, n + 1.7)); return 'stand';
      },
      sniff(s, t, abs) { const k = smooth(t / 0.45), nose = Math.sin(t * 21) * k * smooth((s.dur - t) / 0.2); blend(pose, POSES.eat, k, 0); pose.hpitch += 0.20 * k + 0.05 * nose; pose.hy += 0.030 * k; pose.hz -= 0.006 * nose; pose.eye = blink(abs); return 'eat'; },
      // A bite every BITE seconds; in between it lifts its head a little and chews.
      eat(s, t, abs) {
        const n = t / BITE, k = n - Math.floor(n), on = smooth(t / 0.25), out = smooth((s.dur - t) / 0.4), dip = Math.sin(PI * clamp(k / 0.45, 0, 1)) * on, chew = k > 0.45 ? Math.abs(Math.sin((k - 0.45) * PI * 5.4)) : 0;
        become(pose, POSES.eat); for (let i = 0; i < 16; i++) pose.f[i] = POSES.stand.f[i];
        pose.hpitch += lerp(0.20, 0.06, on) - 0.20 * dip + 0.05 * chew; pose.hy += lerp(0.030, 0.016, on) - 0.030 * dip; pose.mouth = 0.30 * dip + 0.10 * chew; pose.hroll = 0.09 * Math.sin(t * 2.3) * on * out;
        pose.eye = blink(abs) * (1 - smooth(t / 0.16)); more.earL = more.earR = 0.06 * chew; more.flick = 0.07 * Math.sin(t * 3.1) * out; pose.tyaw += 0.16 * Math.sin(t * 1.5) * out; return 'eat';
      },
      // It licks its lips, looks up at whoever it was and closes its eyes slowly.
      thank(s, t, abs) {
        const k = 1 - smooth(t / 0.55); act.glad(s, t, abs); blend(pose, POSES.eat, k, 0); pose.hy += 0.016 * k; pose.hpitch += 0.06 * k; pose.eye *= smooth((t - 0.25) / 0.2);
        pose.mouth = 0.26 * hump(t, 0.35, 0.5, 1.0, 1.2) * (0.5 + 0.5 * Math.sin(t * 19));
        if (s.by) { const u = clamp((t - 0.15) / 1.2, 0, 1), q = smooth(u); spot.yaw = s.yaw + s.by * q; stepping(Math.abs(s.by) * q * TURN_R, Math.min(1, Math.min(u, 1 - u) * 5), TURN_REACH, 0, Math.sign(s.by) / TURN_R); }
        return 'eat';
      },
    };
    // Turns the head toward a point, w of the way there.
    function regard(c, x, y, z, w, dt) {
      const g = c.gaze, d = Math.hypot(x - spot.x, z - spot.z), body = spot.yaw + pose.twist + pose.bend / 2, now = turnTo(g.yaw, body);
      let yaw = d < 0.05 ? 0 : turnTo(heading(spot.x, spot.z, x, z), body); if (g.on && Math.abs(yaw) > 2.2 && yaw * now < 0) yaw = -yaw;             // right behind it: it does not swing round to the other side
      yaw = clamp(yaw, -1.2, 1.2); const pitch = clamp(Math.atan2(y - spot.y - pose.y - 0.15, Math.max(0.25, d)), -0.75, 0.62);
      // The head swings there like something on a spring; g.yaw is where it points in the room, whatever the body does meanwhile.
      if (g.on) { dt = Math.min(dt, 0.05); g.vy += (turnTo(body + yaw, g.yaw) * 110 - g.vy * 21) * dt; g.vp += ((pitch - g.pitch) * 110 - g.vp * 21) * dt; g.yaw += g.vy * dt; g.pitch += g.vp * dt; }
      else { g.on = true; g.yaw = body + yaw; g.pitch = pitch; g.vy = g.vp = 0; }
      const by = turnTo(g.yaw, body), over = Math.abs(by) - 0.95, neck = over > 0 ? Math.sign(by) * (0.95 + 0.35 * Math.tanh(over / 0.35)) : by;      // as far as the neck goes
      pose.hyaw += (neck - pose.hyaw) * w; pose.hpitch += (g.pitch - pose.hpitch) * w; pose.hroll *= 1 - 0.7 * w;
    }
    // The pose as a row of numbers, and a row added to it.
    function read(row) { let i = 0; for (const n of FIELDS) row[i++] = pose[n]; for (let j = 0; j < 16; j++) row[i++] = pose.f[j]; for (const n of PLACE) row[i++] = spot[n]; for (const n of TOP) row[i++] = more[n]; }
    function add(row, k) { let i = 0; for (const n of FIELDS) pose[n] += row[i++] * k; for (let j = 0; j < 16; j++) pose.f[j] += row[i++] * k; for (const n of PLACE) spot[n] += row[i++] * k; for (const n of TOP) more[n] += row[i++] * k; }
    function start(s) { become(pose, POSES.stand); more.breath = more.earL = more.earR = more.flick = 0; spot.x = s.x; spot.y = spot.floor = s.y; spot.z = s.z; spot.yaw = s.yaw; }
    // Where a cat that follows this script is at the moment t, and in which step of it.
    function probe(sc, t) { const step = stepAt(sc, t); start(step); act[step.kind](step, clamp(t - step.from, 0, step.dur), t); return { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, step }; }

    // ==================== the room I am in ====================
    let room = null, spots = [], benches = [], strolls = [], doors = [], plans = new Map(), ways = new Map(), last = -1, crowd = [], hearts = null, took = 0, rate = 0;                    // last: when it was drawn; took: s the last frame lasted; rate: this one compared with it
    const free = (x, z, r) => { const s = world.settle(x, z, r); return Math.hypot(s.x - x, s.z - z) < 0.02; };
    // How far through a door somebody at x, z has gone, in metres; below 0: they are in the room. `through`: that door.
    let through = null;
    function beyond(x, z) { let most = -9; for (const k of doors) { const b = (x - k.x) * k.fx + (z - k.z) * k.fz; if (b > most) { most = b; through = k; } } return most; }
    function enter(next) {
      for (const c of all) { if (c.meal) clear(c); c.detour = c.look = c.script = null; c.hands = []; c.met.clear(); c.out.eating = false; if (c.body) c.body.group.visible = false; }
      if (hearts) hearts.visible = false; plans.clear(); ways.clear(); cats.here.length = 0; spots = []; benches = []; strolls = []; doors = []; last = -1; room = next || null; if (!room) return;
      doors = world.doors.map(d => {
        const f = forward(d.yaw), at = (out, side) => ({ x: d.x + f.x * out - f.z * side, z: d.z + f.z * out + f.x * side });
        return { key: 'd' + d.id, id: d.id, x: d.x, z: d.z, fx: f.x, fz: f.z, in: d.in || at(0.96, 0), aside: d.aside || at(0.56, 1.08), door: d };
      });
      strolls = (world.catWalk || []).map((q, i) => ({ key: 'w' + i, x: q.x, z: q.z, yaw: i * 2.4, seat: null }));
      spots = world.catSpots && world.catSpots.length ? world.catSpots.map((q, i) => ({ key: 's' + i, x: q.x, z: q.z, yaw: q.yaw, seat: null })) : strolls;
      // On to a bench it jumps from the floor in front of the seat: that is what x and z are.
      benches = (world.seats || []).filter(s => s.near !== 0).map(s => { const f = forward(s.yaw); return { key: 'b' + s.id, x: s.x + f.x * 0.62, z: s.z + f.z * 0.62, yaw: s.yaw, seat: s, top: s.top || s.y }; }).filter(q => free(q.x, q.z, H.BODY_R - 0.03));
    }
    // The way from one place to another. If both have a key it is worked out only once.
    function way(a, b, via) {
      const key = a.key && b.key ? `${a.key}>${via ? via.key : ''}>${b.key}` : null; if (key && ways.has(key)) return ways.get(key);
      const line = a.in ? [a.aside, a.in] : [a];
      for (const [p, q] of via ? [[a, via], [via, b]] : [[a, b]]) { let r = null; try { r = world.route(p.x, p.z, q.x, q.z); } catch (e) { console.error('hall cat route error:', e); } line.push(...(r && r.length ? r : [{ x: q.x, z: q.z }])); }
      if (b.in) line.push(b.in, b.aside);
      // A corner a hand's breadth after it has set off or before it stops would only make it fidget.
      const end = line.length - 1, l = line.filter((q, i) => !(i === 1 && end > 1 && !far(q, line[0], 0.25)) && !(i === end - 1 && i > 1 && !far(q, line[end], 0.25)));
      // Where it goes back nearly the way it has come, it stops and turns round: there one path ends and the next begins.
      const path = []; for (let i = 1, from = 0; i < l.length; i++) if (i === l.length - 1 || Math.abs(turnTo(heading(l[i].x, l[i].z, l[i + 1].x, l[i + 1].z), heading(l[i - 1].x, l[i - 1].z, l[i].x, l[i].z))) > 2) { path.push(trace(l.slice(from, i + 1))); from = i; }
      if (key) { if (ways.size > 160) ways.clear(); ways.set(key, path); }
      return path;
    }

    // ---------- the plan for one stay ----------
    // Where it comes in or goes out: the door to that room. A room without one here (only the menu leads there, or I
    // have blocked its artist) gets another, the same for everybody. A hall of one room has no doors: there a stay
    // begins where the last one ended.
    function gate(id, n, other) {
      const q = hash(`${id}|${n}`); if (other === room.id || !doors.length) return spots[q % spots.length];
      // The door that leads there when the n-th stay begins: whoever came in before the full hour has other names over the doors.
      const to = world.doorTo ? world.doorTo(other, stayFrom(id, n) * 1000) : world.doors.find(d => d.id === other); return doors.find(k => k.door === to) || doors[q % doors.length];
    }
    // It takes aim first. The seat counts as its own from then on; if somebody sits there, it does not jump (makeWay).
    function onto(sc, q) { sc.seat = q.seat.id; sc.turn(q.yaw + PI); sc.watch({ x: q.seat.x, y: q.top, z: q.seat.z }); sc.add('still', 0.7); sc.watch(null); sc.hop(q.seat, q.top); sc.bench = q; }
    function off(sc) { const q = sc.bench; sc.turn(q.yaw); sc.hop(q, 0); sc.seat = sc.bench = null; }
    // Resting at q for how.dur seconds. What it leaves in sc.rests: when (`to`) and where the cat stands again
    // afterwards, and when it is back on the floor (`down`) if that was a bench.
    function rest(sc, q, how) {
      const m = { q, n: sc.rests.length, from: sc.end, to: 0, down: 0, x: 0, y: 0, z: 0, yaw: 0 }, side = how.side; sc.rests.push(m); sc.rest = m;
      if (q.seat) onto(sc, q);
      if (how.sleeps) {
        // Round and round toward the side it will be bent to, until it faces the right way.
        let by = turnTo(q.yaw + how.off, sc.p.yaw) * side; while (by < PI * 1.4) by += TAU; by *= side;
        sc.add('round', 0.5 + Math.abs(by) / 2.6, { by }); sc.p.yaw += by;
        sc.add('curl', 2.2, { side }); sc.add('sleep', how.dur - 6, { side }); sc.add('wake', 3.8, { side }); sc.add('rise', 1.4, { side }); if (how.stretch && !q.seat) sc.add('stretch', 3.2);
      } else { sc.turn(q.yaw + how.off); sc.add('sit', how.dur, sitting(how.seed, how.dur)); }
      if (q.seat) sc.turn(q.yaw);
      m.to = sc.end; m.x = sc.p.x; m.y = sc.p.y; m.z = sc.p.z; m.yaw = sc.p.yaw; if (q.seat) off(sc);
      m.down = sc.end; sc.rest = null;
    }
    // Two places too near each other for two cats: a metre from one to the other, and room to jump down beside somebody asleep.
    const crowds = (a, b) => { const p = a.seat || a, q = b.seat || b; return !far(p, q, 1) || !far(a, q, 0.7) || !far(p, b, 0.7); };
    // Whether the cat of plan a walks over the one of plan b while that one rests on the floor.
    const over = (a, b) => a.steps.some(s => s.path && b.rests.some(m => !m.q.seat && s.from < m.to && m.from < s.from + s.dur && s.path.x.some((x, i) => Math.hypot(x - m.x, s.path.z[i] - m.z) < 0.36)));
    // What cat `id` does in its k-th stay, which must be one in this room.
    function stay(id, k) {
      const key = id + '/' + k; if (plans.has(key)) return plans.get(key);
      plans.set(key, null); if (!spots.length) return null;
      const from = stayFrom(id, k), r = rng(hash(`${id}/${k}/${room.id}`)), others = new Set();
      // Two in one room keep out of each other's way: the one with the higher number does, knowing the plans of the others.
      for (let j = 0; j < id; j++) for (const n of [stayAt(j, from + 1), stayAt(j, from + STAY - 1)]) { const o = roomAt(j, n) === room.id && stay(j, n); if (o) others.add(o); }
      const theirs = [...others].flatMap(o => o.rests), taken = (q, a, b) => theirs.some(m => a < m.down + 3 && m.from < b + 3 && crowds(m.q, q));
      const faults = sc => 100 * sc.rests.filter(m => taken(m.q, m.from, m.down)).length + 0.1 * [...others].filter(o => over(sc, o) || over(o, sc)).length;
      const a = gate(id, k, roomAt(id, k - 1)), z = gate(id, k + 1, roomAt(id, k + 1)), begin = a.in ? { ...a.aside, yaw: heading(a.aside.x, a.aside.z, a.in.x, a.in.z) } : a;
      // One of the places of a list that are not in `but`, nor somebody else's then; in a hurry one of the nearest.
      const pick = (list, but, near, then) => {
        let l = list.filter(q => but.every(o => o !== q && far(o, q, 1.2)) && !taken(q, then - 8, then + 60)); if (near) l = l.sort((p, q) => Math.hypot(p.x - near.x, p.z - near.z) - Math.hypot(q.x - near.x, q.z - near.z)).slice(0, 4);
        return l.length ? l[Math.floor(r() * l.length)] : null;
      };
      const total = STAY - (z.in ? AWAY : 0), some = 3 + Math.floor(r() * 2), wrong = (sum, n) => Math.max(0, sum - REST[1] * n, REST[0] * n - sum);
      let best = null, least = Infinity, built = 0, detours = 1.08;
      for (let go = 0; go < 150 && least > 0 && built < 12; go++) {
        // Three or four rests; if that will not do, any number, and then short ways.
        const n = go < 8 ? some : go < 16 ? 7 - some : 1 + go % 5, list = [], legs = []; let sleeps = r() < 0.5, at = a, walks = 0;
        for (let i = 0; i <= n; i++) {
          let q = z; const near = go > 30 ? at : null, then = from + walks + i * 45;
          if (i < n) {
            const but = [...list.map(e => e.q), at], one = (l, but) => pick(l, but, near, then); q = (r() < BENCH ? one(benches, but) : null) || one(spots, but) || one(benches, but) || one(spots, [at]) || one(strolls, [at]) || spots[Math.floor(r() * spots.length)];
            list.push({ q, sleeps, off: (r() - 0.5) * 0.6, side: r() < 0.5 ? -1 : 1, stretch: r() < 0.7, seed: hash(`${key}.${go}.${i}`), dur: 45 }); walks += (q.seat ? 8 : 1) + (sleeps ? 6 : 0); if (r() < 0.7) sleeps = !sleeps;
          }
          // From one place to the next it strolls: straight there or past some other place, where it may stop and look about.
          const via = go < 30 && r() < 0.55 ? pick(strolls, [at, q], null, then) : null, stop = via && r() < 0.5 ? 1.8 + r() * 1.8 : 0; legs.push([at, q, via, stop]);
          const long = (p, o) => Math.hypot(p.x - o.x, p.z - o.z) * detours; walks += (via ? long(at, via) + long(via, q) : long(at, q)) / SPEED + 1.8 + (stop ? stop + 2 : 0) + (at.in ? 3 : 0) + (q.in ? 3 : 0); at = q;
        }
        // Finding the ways takes long: only for what looks as if there were time for it.
        if (wrong(total - walks, n) > (go < 100 ? 0 : 25)) continue;
        built++; const ways = legs.map(([p, q, via, stop]) => (stop ? [way(p, via), stop, way(via, q)] : [way(p, q, via)]));
        const build = () => {
          const sc = script(from, begin), walk = leg => leg.forEach(p => (typeof p === 'number' ? sc.add('still', p, { seed: list[0].seed }) : sc.go(p)));
          Object.assign(sc, { rests: [], gate: z, k }); list.forEach((e, i) => { walk(ways[i]); rest(sc, e.q, e); }); walk(ways[n]); if (!z.in) sc.turn(z.yaw); return sc;
        };
        // The time that is not spent walking is shared out between the rests.
        const sum = total - (build().end - from - 45 * n); detours *= clamp((total - sum) / walks, 0.8, 1.4); share(n, sum, REST[0], REST[1], r).forEach((dur, i) => { list[i].dur = Math.max(8, dur); });
        const sc = build(), miss = wrong(sum, n) + faults(sc); if (miss < least) { least = miss; best = sc; }
      }
      plans.set(key, best); return best;
    }
    // What a cat is following at the moment t; null if it is not in this room.
    function active(c, t) {
      for (let d = c.detour; d; d = d.before) if (t >= d.from) { if (t < d.end) return d; break; }
      const k = stayAt(c.id, t), sc = roomAt(c.id, k) === room.id ? stay(c.id, k) : null; return sc && t < sc.end ? sc : null;
    }

    // ---------- when somebody interrupts ----------
    // A detour is a script that begins where the cat is and brings it back to its plan. It may begin a moment from now
    // (the cat is in the air): until then the cat follows what it was following, `before`.
    function detour(c, d, before) { d.before = before; before.before = null; c.detour = d; }
    // The stay it belongs to. One that has outlasted its stay still goes out by that stay's door; without doors the next stay has simply begun.
    function homeOf(c, sc, t) { const home = sc.home || sc; return home.gate.in ? home : stay(c.id, stayAt(c.id, t)) || home; }
    const someone = p => ({ id: p.id, x: p.x, z: p.z, up: p.up || 0 });
    // A new script for a cat that is called away at the moment t from what script sc has it do; eyes: whoever calls. In
    // the air it cannot turn round, walking it comes to a stop first, and from resting it gets up.
    function interrupt(c, sc, t, eyes) {
      const s = stepAt(sc, t), from = s.kind === 'hop' && t > s.from + s.ready - 0.1 ? s.from + s.dur : t, l = script(from, probe(sc, from));
      l.home = homeOf(c, sc, t); l.watch(eyes); if (l.p.y > 0.05) { l.seat = s.seat; l.bench = benches.find(q => q.seat.id === s.seat) || null; }
      if (s.kind === 'walk') l.halt(s, t - s.from); else if (s.kind === 'sit') l.add('up', 0.75);
      else if (['sleep', 'curl', 'wake', 'rouse'].includes(s.kind)) { l.add('rouse', 0.75, { side: s.side }); l.add('rise', 1.05, { side: s.side }); }
      return l;
    }
    // Sits until there is just time for `after`, which then ends on the dot.
    function sitUntil(sc, end, after) {
      const dry = script(0, sc.p); dry.bench = sc.bench; after(dry); const left = end - sc.end - dry.end, own = hash(`${sc.home.k}.${Math.round(sc.end)}`);
      if (left > 4) sc.add('sit', left, sitting(own, left)); else if (left > 0) sc.add('still', left, { seed: own });
      after(sc);
    }
    // From wherever a script has brought the cat back to its plan: to where it is resting now or, if there is no time
    // left for that, to the next place; and out of the room if that was the last.
    function rejoin(c, sc) {
      const home = sc.home, on = home.gate.in ? null : stay(c.id, home.k + 1);
      for (const m of on ? [...home.rests, ...on.rests] : home.rests) {
        const here = sc.bench && sc.bench === m.q; if ((here ? m.to : m.down) < sc.end + 6) continue;
        if (here) { sc.rest = m; if (far(sc.p, m, 0.03)) sc.go(trace([sc.p, m]), 0.4); sitUntil(sc, m.to, s => s.turn(m.yaw)); sc.rest = null; return; }
        if (sc.bench) off(sc);
        const path = way(sc.p, m.q), v = arrival(sc, path, SPEED) + 12 < Math.max(m.from + 4, m.down - 25) ? SPEED : TROT; if (arrival(sc, path, TROT) + 6 > m.down) continue;
        sc.go(path, v); sc.rest = m;
        if (m.q.seat && m.to - sc.end > 20) { onto(sc, m.q); sitUntil(sc, m.to, s => s.turn(m.yaw)); } else sitUntil(sc, m.down, s => s.turn(m.q.seat ? m.q.yaw : m.yaw));
        sc.rest = null; return;
      }
      if (sc.bench) off(sc);
      // Not before its time is up: the plan has it in the room until then.
      const path = way(sc.p, home.gate); if (arrival(sc, path, SPEED) < home.end) sitUntil(sc, home.end, s => s.go(path)); else sc.go(path, arrival(sc, path, TROT) < home.end ? SPEED : TROT);
      if (!home.gate.in) sc.turn(home.gate.yaw);
    }
    const arrival = (sc, path, v) => script(sc.end, sc.p).go(path, v).end;
    // Somebody has come close. It gets up for them, stretches or puts its tail up, and after a while sits down again; or
    // it stays as it is and only looks at them. Which of the two follows from who they are and where it rests.
    function react(c, sc, s, who, t) {
      const m = s.rest, resting = m && (s.kind === 'sit' || s.kind === 'sleep'), home = homeOf(c, sc, t), roll = hash(`${c.id}.${home.k}.${m ? m.n : 0}.${who.id}`) % 100;
      if (!resting || roll < 45 || m.to - t < 17 || t - s.from < 1.2) { c.look = { who: someone(who), from: t, to: t + (resting ? 5 : 2.4), keen: resting ? 1 : 0.7 }; return; }
      const d = interrupt(c, sc, t, someone(who)), yaw = heading(d.p.x, d.p.z, who.x, who.z); if (Math.abs(turnTo(yaw, d.p.yaw)) > 0.5) d.turn(yaw, 1.2);
      if (roll > 74 && !d.bench) d.add('stretch', 3.2); d.add('glad', 3.6); d.watch(null);
      rejoin(c, d); detour(c, d, sc);
    }
    // Somebody sits on the seat it was about to jump on or is lying on: it rests on the floor beside them instead.
    function makeWay(c, sc, s, who, t) {
      const m = s.rest; if (!m || !m.q.seat || (s.kind === 'hop' && s.ty < s.y)) return;             // on its way down already
      const q = m.q, f = forward(q.yaw), d = interrupt(c, sc, t, someone(who)); d.rest = m; if (d.bench) off(d);
      const near = crowd.slice(); for (const o of all) { const on = o !== c && active(o, t); if (on) near.push(probe(on, t)); }
      const by = [[-0.62, 0.12], [0.62, 0.12], [-0.45, 0.5], [0.45, 0.5], [0, 0.6]].map(([u, out]) => ({ x: q.x - f.z * u + f.x * out, z: q.z + f.x * u + f.z * out })).find(o => free(o.x, o.z, 0.26) && near.every(p => far(p, o, 0.5)));
      const back = o => { if (by) o.go(trace([o.p, q])); o.turn(q.yaw); };
      if (by && m.down - d.end > 14) { d.go(trace([d.p, by])); d.turn(heading(by.x, by.z, who.x, who.z)); } else if (!far(d.p, q, 0.05)) d.turn(q.yaw + PI);
      d.watch(null); sitUntil(d, m.down, back); d.rest = null; detour(c, d, sc);
    }

    // ---------- a treat ----------
    // Where it lands: before the nose of a cat standing at `me`, d metres from the giver.
    function landing(me, bench, who, d) {
      if (bench) {
        // On the wood beside the cushion, to the giver's side: between two cushions or just before the end of the bench.
        const o = bench.seat, f = forward(bench.yaw), side = (who.x - o.x) * -f.z + (who.z - o.z) * f.x < -0.05 ? -0.365 : 0.365;
        return { x: o.x - f.z * side + f.x * 0.03, y: o.y, z: o.z + f.x * side + f.z * 0.03 };
      }
      // On the floor toward the giver, but not at their feet: the first such place with nothing in the way.
      const dir = d > 0.1 ? heading(me.x, me.z, who.x, who.z) : me.yaw, list = [];
      for (const r of [clamp(d - 0.45, EAT, 0.75), EAT]) for (let i = 0; i < 12; i++) { const f = forward(dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 6); list.push({ x: me.x + f.x * r, z: me.z + f.z * r }); }
      const ok = o => Math.hypot(o.x - who.x, o.z - who.z) > 0.34 && beyond(o.x, o.z) < -0.2 && [0.4, 0.7, 1].every(k => free(lerp(me.x, o.x, k), lerp(me.z, o.z, k), 0.13));
      const f = forward(me.yaw), to = list.find(ok) || world.settle(me.x + f.x * EAT, me.z + f.z * EAT, 0.13); return { x: to.x, y: 0, z: to.z };
    }
    function feed({ cat: id, key, x, z, at } = {}) {
      // Heard of late (at < now), it may find my cat a little behind theirs, still giving thanks for the last one.
      const c = all[id], t = at / 1000; if (!room || !c || ![x, z, t].every(Number.isFinite) || (c.meal && t < (t < last ? c.meal.thanks : c.meal.over))) return null;
      let sc = active(c, t); if (!sc) return null;
      const who = world.settle(Math.round(x * 100) / 100, Math.round(z * 100) / 100, H.BODY_R), eyes = { id: null, x: who.x, z: who.z, up: 0 };      // rounded as the message to the others is
      for (const p of crowd) if (Math.hypot(p.x - x, p.z - z) < 0.6) eyes.id = p.id;
      let l = interrupt(c, sc, t, eyes); const d = Math.hypot(who.x - l.p.x, who.z - l.p.z); if (d > REACH || beyond(l.p.x, l.p.z) > -0.45) return null;
      const m = landing(l.p, l.bench, who, d); m.land = t + FLIGHT;
      // It waits for the treat to land, then goes up to it.
      function approach(l) {
        const gap = Math.hypot(m.x - l.p.x, m.z - l.p.z), yaw = gap > 0.02 ? heading(l.p.x, l.p.z, m.x, m.z) : l.p.yaw, f = forward(yaw), to = { x: m.x - f.x * EAT, z: m.z - f.z * EAT };
        if (l.end < m.land + 0.12) l.add('still', m.land + 0.12 - l.end);
        l.watch({ x: m.x, y: m.y, z: m.z }); if (Math.abs(gap - EAT) < 0.35) l.turn(yaw, 1.5, to); else { l.go(gap > 1 ? way(l.p, to) : trace([l.p, to]), gap > 1 ? TROT : 0.45); l.turn(heading(l.p.x, l.p.z, m.x, m.z), 1.5); }
        l.watch(null); return l.end;
      }
      const bites = approach(l) + 0.9;
      // The news may have come late: then it sets out from where it is by now, and catches up with the others' clock if
      // it can. If it has jumped up or down since, the treat goes there, too.
      if (last > l.from) {
        const on = active(c, last), now = on && interrupt(c, on, last, eyes); if (!now) return null;
        if (now.bench !== l.bench) Object.assign(m, landing(now.p, now.bench, who, Math.hypot(who.x - now.p.x, who.z - now.p.z)));
        approach(now); l = now; sc = on;
      }
      l.add('sniff', Math.max(0.5, bites - l.end)); m.bites = l.end; l.add('eat', BITES * BITE); l.watch(eyes); m.thanks = l.end;
      const by = l.bench || !far(l.p, who, 0.25) ? 0 : turnTo(heading(l.p.x, l.p.z, who.x, who.z), l.p.yaw), turn = Math.abs(by) > 0.9 ? by - Math.sign(by) * 0.4 : 0; l.add('thank', 3.2, { by: turn }); l.p.yaw += turn; l.watch(null); m.over = l.end;
      m.yaw = l.bench ? l.bench.yaw : heading(m.x, m.z, who.x, who.z);
      m.cues = [[t + 0.3, 'meow'], ...Array.from({ length: BITES }, (_, i) => [m.bites + (i + 0.25) * BITE, 'catEat']), [m.thanks + 0.7, 'purr']];
      rejoin(c, l); detour(c, l, sc); if (c.meal) clear(c); for (const h of c.hands) h.to = Math.min(h.to, t + 0.4);
      m.model = serve(THREE, root, key, m); c.meal = m; c.look = null; c.out.eating = true; return { x: m.x, y: m.y, z: m.z };
    }
    function clear(c) { H.dispose(c.meal.model); c.meal = null; }
    function drawMeal(c, t) {
      const m = c.meal;
      while (m.cues.length && t >= m.cues[0][0]) { const [when, name] = m.cues.shift(); if (t - when < 0.6 && cats.onSound) cats.onSound(name, c.out); }
      if (t > m.over) clear(c); else nibble(m, t);
    }

    // ---------- a hand on its fur ----------
    const RESTS = new Set(['sit', 'curl', 'sleep', 'wake']);
    function pet({ cat: id, x, z, at, who: by } = {}) {
      const c = all[id], t = Math.max(at / 1000, last); if (!room || !c || ![x, z, t].every(Number.isFinite) || (c.meal && t < c.meal.over)) return null;
      const sc = active(c, t); if (!sc) return null;
      const p = crowd.find(o => o.id === by), who = { id: by, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, up: (p && p.up) || 0 };
      const first = c.hands.find(o => o.who.id !== by && o.to > t + 0.5);                 // whose hand it has got already
      let place = probe(sc, t); const l = sc.steps, h = { who, from: t + 0.35, to: 0, down: 1, cues: [], on: 0 }; if (far(place, who, HAND)) return null;
      let end = 0; for (let i = l.indexOf(place.step); i < l.length && RESTS.has(l[i].kind); i++) end = l[i].from + l[i].dur;
      if (end > t + PET + 1.8) {
        // It stays as it is and only looks up. Whoever sits before it reaches its head but not its back.
        const rel = Math.abs(turnTo(heading(place.x, place.z, who.x, who.z), place.yaw)); if (place.step.kind === 'sit') h.down = 0.25 + 0.75 * smooth((rel - 0.6) / 0.9);
        c.look = { who, from: t, to: t + 1.8, keen: 0.8 };
      } else if (first && first.from > t) {
        // It is on its way to somebody else's hand, and goes there. Whoever stands near enough joins in when it has arrived.
        place = probe(sc, first.from); if (far(place, who, 1.2)) return null; h.from = first.from;
      } else {
        // It comes to them — unless somebody else's hand is on it — and stands at their knee, its side to them and its tail up.
        const d = interrupt(c, sc, t, who); if (beyond(d.p.x, d.p.z) > -0.45 || far(d.p, who, HAND)) return null;
        if (!first) {
          const to = d.bench ? null : knee(d.p, who), gap = to ? Math.hypot(to.x - d.p.x, to.z - d.p.z) : 0; if (!to && far(d.p, who, 1.1)) return null;
          if (gap > 0.35) d.go(straight(d.p, to) ? trace([d.p, to]) : way(d.p, to), TROT);
          const near = gap > 0.05 && gap <= 0.35 ? to : undefined, at = near || d.p, yaw = heading(at.x, at.z, who.x, who.z);
          d.turn([yaw + 1.15, yaw - 1.15].sort((a, b) => Math.abs(turnTo(a, d.p.yaw)) - Math.abs(turnTo(b, d.p.yaw)))[0], 1.4, near);
        }
        h.from = d.end; place = { ...d.p }; d.add('glad', PET + 0.6); d.watch(null); rejoin(c, d); detour(c, d, sc); c.look = null; h.cues.push([t + 0.3, 'meow']);
      }
      h.to = h.from + PET; h.cues.push([h.from + 0.6, 'purr'], [h.from + 3.3, 'purr']); for (const o of c.hands) if (o.who.id === by) o.to = Math.min(o.to, t); c.hands = [...c.hands.slice(-5), h];
      return { x: place.x, y: place.y, z: place.z, from: h.from * 1000, to: h.to * 1000, cat: c.out, hand: () => palm(c, h), stop() { h.to = Math.min(h.to, last + 0.4); } };
    }
    // Where it stands before whoever strokes it: on the side it comes from, or as near to that as there is room.
    function knee(from, who) {
      const yaw = heading(from.x, from.z, who.x, who.z);
      return [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9].map(by => { const f = forward(yaw + by); return { x: who.x - f.x * KNEE, z: who.z - f.z * KNEE }; }).find(q => free(q.x, q.z, 0.13) && beyond(q.x, q.z) < -0.2);
    }
    // Whether nothing stands between the two places.
    const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15); for (let i = 1; i < n; i++) if (!free(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), 0.13)) return false; return true; };
    // How far down its back that hand is, 0..1, and how high above the fur: it goes back to the head through the air.
    function passing(h, t) { const u = (((t - h.from) / STROKE) % 1 + 1) % 1; return u < 0.64 ? { at: smooth(u / 0.64), up: 0 } : { at: 1 - smooth((u - 0.64) / 0.36), up: Math.sin(PI * (u - 0.64) / 0.36) }; }
    // Crown, back of the head, shoulders, middle of the back: a bone, and the fur above it in that bone's own space.
    const FUR = [[HEAD, 0, 0.128, -0.020], [HEAD, 0, 0.105, 0.070], [CHEST, 0, 0.104, 0], [MID, 0, 0.104, 0], [MID - 1, 0, 0.104, 0]], W = new THREE.Vector3(), W2 = new THREE.Vector3();
    function palm(c, h) {
      if (!c.body || !c.body.group.visible || last > h.to + 0.05) return null;
      const n = passing(h, last), s = n.at * h.down * (FUR.length - 1), i = Math.min(FUR.length - 2, Math.floor(s)), on = (q, o) => o.set(q[1], q[2], q[3]).applyMatrix4(c.body.bones[q[0]].matrix);
      on(FUR[i], W).lerp(on(FUR[i + 1], W2), s - i); const { x, y, z, yaw } = c.at, cs = Math.cos(yaw), sn = Math.sin(yaw);
      return { x: x + W.x * cs + W.z * sn, y: y + W.y + 0.030 + 0.07 * n.up, z: z - W.x * sn + W.z * cs };
    }
    // The hand on this cat just now, the one that is there the most.
    function held(c, t) {
      let most = null;
      for (const h of c.hands) {
        const p = crowd.find(o => o.id === h.who.id); if (t > h.from && (!p || far(p, c.at, 1.4))) h.to = Math.min(h.to, t + 0.5);        // they have walked off
        h.on = smooth(Math.min(t - h.from + 0.1, h.to - t) / 0.6); if (h.on > 0 && (!most || h.on > most.on)) most = h;
      }
      return most;
    }
    // Eyes shut, chin up, its head pushed into the hand as it comes and its ears flat under it; the tail's tip curls.
    function enjoy(h, t) {
      const n = passing(h, t), rel = clamp(turnTo(heading(spot.x, spot.z, h.who.x, h.who.z), spot.yaw + pose.twist + pose.bend / 2), -1, 1), head = calm * (1 - n.up) * (1 - smooth(n.at * h.down / 0.45)), back = calm * (1 - n.up) * smooth((n.at * h.down - 0.3) / 0.3);
      pose.eye *= 1 - smooth(calm * 1.5 - 0.35); pose.mouth *= 1 - calm; pose.hpitch += 0.15 * calm - 0.05 * head; pose.hy += 0.012 * calm - 0.010 * head; pose.hyaw += 0.20 * rel * calm; pose.hroll += (0.12 * rel + 0.07 * Math.sin(t * 2.1)) * calm;
      pose.ears += 0.55 * head; pose.y += 0.005 * back; more.flick += 0.09 * Math.sin(t * 3.3) * calm;
    }

    // ---------- hearts ----------
    // Three of them rise from a cat that has eaten up, one after the other from one that is stroked.
    const O = new THREE.Object3D(), HEARTS = 3, MOST = 12, LIVES = 1.7;
    function heart() {
      const s = H.sculpt(THREE);
      s.add(soft(THREE, 24, 16, (x, y, z) => [x, 1.15 * y + Math.abs(x) * Math.sqrt(Math.max(0, 1.7 - Math.abs(x))) * 0.72 - 0.35, z * 0.52]), null, 0, 0, 0, { paint: (x, y, z) => mix(0xff7f86, 0xffb3ae, between(y - x * 0.6 + z * 0.3, -0.4, 1.2)) });
      const m = new THREE.InstancedMesh(s.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), MOST); m.frustumCulled = false; root.add(m); return m;
    }
    function drawHearts(t) {
      let n = 0;
      for (const c of all) { for (let i = 0; i < HEARTS && c.meal; i++) rising(c, t - c.meal.thanks - 0.5 - i * 0.42, i); for (const h of c.hands) for (let i = 0; i < 4; i++) if (h.from + 1.1 + i * 1.45 < h.to) rising(c, t - h.from - 1.1 - i * 1.45, i % HEARTS); }
      function rising(c, age, i) {
        const u = age / LIVES; if (u <= 0 || u >= 1 || n >= MOST) return;
        const f = forward(c.at.yaw), side = (i - 1) * 0.09 + Math.sin(i * 2.4 + age * 2.2) * 0.03; hearts = hearts || heart();
        O.position.set(c.at.x + f.x * 0.16 - f.z * side, c.at.y + 0.50 + 0.34 * (1 - (1 - u) * (1 - u)), c.at.z + f.z * 0.16 + f.x * side);
        O.rotation.set(0, Math.atan2(world.camera.position.x - O.position.x, world.camera.position.z - O.position.z), 0.16 * Math.sin(age * 3 + i));
        O.scale.setScalar(Math.max(1e-4, 0.050 * (1 + 0.25 * (i % 2)) * smooth(age / 0.22) * (1 - smooth((u - 0.68) / 0.32)))); O.updateMatrix(); hearts.setMatrixAt(n++, O.matrix);
      }
      if (hearts) { hearts.visible = n > 0; hearts.count = n; if (n) hearts.instanceMatrix.needsUpdate = true; }
    }

    // ==================== every frame ====================
    function body(c) {
      const m = model(THREE, COATS[c.id % COATS.length]), group = new THREE.Group(), shade = (H.contact || H.blob)(THREE, 0.48, 0.68, 0.8);
      group.add(shade, m.mesh); root.add(group); c.body = { ...m, group, shade }; return c.body;
    }
    // Whoever has just come near this cat: once, and again only when they have been away and some time has passed.
    function comer(c, t) {
      let who = null;
      for (const p of crowd) {
        const d = Math.hypot(p.x - c.at.x, p.z - c.at.z), m = c.met.get(p.id);
        if (d > NEAR) { if (m && d > FAR) m.near = false; } else if (m && (m.near || t - m.at < AGAIN)) m.near = true; else { c.met.set(p.id, { near: true, at: t }); who = who || p; }
      }
      return who;
    }
    function draw(c, t, dt) {
      let sc = active(c, t); if (!sc) { c.script = null; if (c.body) c.body.group.visible = false; return; }
      const fresh = !c.script || t < last || t - last > 0.7; play.seed = 977 * (c.id + 1);              // nobody has seen what it did before
      if (!fresh && sc === c.script && !c.meal && !(c.detour && c.detour.from > t)) {
        const s = stepAt(sc, t), sitter = s.seat != null && crowd.find(p => p.seat === s.seat), who = c.hands.some(h => t < h.to) ? null : comer(c, t);
        if (sitter) makeWay(c, sc, s, sitter, t); else if (who) react(c, sc, s, who, t);
        sc = active(c, t) || sc;
      }
      const s = stepAt(sc, t), into = clamp(t - s.from, 0, s.dur), abs = t + c.id * 1.7, hand = c.hands.length ? held(c, t) : null; calm = hand ? hand.on : 0; start(s); c.out.state = act[s.kind](s, into, abs); calm = hand ? hand.on : 0;
      // whom or what it looks at
      let eyes = s.eyes, on = lerp(s.seen, s.on, smooth((t - s.since) / 0.35));
      if (c.look) {
        const l = c.look, k = l.keen * hump(t, l.from, l.from + 0.5, l.to - 0.9, l.to), lies = s.kind === 'sleep' || s.kind === 'wake' ? 1 : s.kind === 'curl' ? smooth(into - 1) : 0;
        if (t > l.to || t < l.from) c.look = null; else { if (k > on) eyes = l.who; on += (1 - on) * k; if (lies) blend(pose, ROUSED[s.side], k * lies); pose.eye = Math.max(pose.eye, smooth((k - 0.35) / 0.4) * blink(abs)); }
      }
      if (calm && (s.kind === 'sleep' || s.kind === 'wake')) blend(pose, ROUSED[s.side], 0.5 * calm);
      if (eyes && on > 0) { const p = (eyes.id != null && crowd.find(o => o.id === eyes.id)) || eyes; regard(c, p.x, p.y != null ? p.y + 0.05 : 0.92 + (p.up || 0), p.z, on * (1 - 0.55 * calm), dt); } else c.gaze.on = false;
      if (calm) enjoy(hand, t); calm = 0;
      // Out of what it was doing into what it does now: the gap between where it would be by now, going by how it moved
      // last, and where the new script has it closes within half a second.
      if (sc !== c.script) {
        c.script = sc; c.changed = fresh || far(c.at, spot, 0.8) ? -9 : t;
        if (c.changed === t) { const { row, past, gap } = c; read(gap); for (let i = 0; i < ROW; i++) gap[i] = row[i] + (i === YAW ? turnTo(row[i], past[i]) : row[i] - past[i]) * rate - gap[i]; gap[YAW] = turnTo(gap[YAW], 0); }
      }
      const left = 1 - smooth((t - c.changed) / 0.45); if (left > 0) add(c.gap, left);
      const old = c.past; c.past = c.row; c.row = old; read(old); if (fresh) c.past.set(old);
      c.at.x = spot.x; c.at.y = spot.y; c.at.z = spot.z; c.at.yaw = spot.yaw;

      const b = c.body || body(c), o = c.out, gone = beyond(spot.x, spot.z); o.x = spot.x; o.y = spot.y; o.z = spot.z; o.eating = !!c.meal && t < c.meal.over; o.stroked = c.hands.some(h => t < h.to); if (gone < 0) cats.here.push(o);
      // Behind a wall that is left out just now there is no floor to walk on.
      const size = gone <= 0 ? 1 : smooth(through.door.shown === false ? 1 - gone / 0.25 : Math.min(t - sc.from, sc.end - t) / 0.3); b.group.visible = size > 0.01; if (!b.group.visible) return;
      b.group.position.set(spot.x, spot.y, spot.z); b.group.rotation.y = spot.yaw; b.group.scale.setScalar(size); apply(b.bones, pose);
      const curl = clamp(Math.abs(pose.bend) / 3, 0, 1), upright = clamp(pose.pitch, 0, 1), high = clamp((spot.y - spot.floor) / 0.5, 0, 1), wide = 1 + 0.3 * high;
      b.shade.position.set(0, spot.floor - spot.y + 0.012, 0.02 * (1 - curl)); b.shade.scale.set(lerp(1, 1.18, curl) * wide, lerp(lerp(1, 0.74, upright), 0.84, curl) * wide, 1); b.shade.material.opacity = 0.8 * (1 - 0.6 * high);
    }
    function update(dt, now, people) {
      const t = now / 1000; crowd = people || []; cats.here.length = 0; if (!room) return;
      if (plans.size > 40) for (const [key, sc] of plans) if (!sc || sc.end < t - STAY || sc.from > t + 2 * STAY) plans.delete(key);
      rate = took > 0.001 ? clamp((t - last) / took, 0, 2) : 0;
      for (const c of all) {
        draw(c, t, dt || 0.016); if (c.meal) drawMeal(c, t); if (!c.hands.length) continue;
        for (const h of c.hands) while (h.cues.length && t >= h.cues[0][0]) { const [when, name] = h.cues.shift(); if (t - when < 0.6 && when < h.to && cats.onSound) cats.onSound(name, c.out); }
        if (c.hands.some(h => t > h.to + LIVES + 1)) c.hands = c.hands.filter(h => t <= h.to + LIVES + 1);
      }
      drawHearts(t); took = t - last; last = t;
    }
    function nearest(x, z) { let cat = null, d = Infinity; for (const c of cats.here) { const e = Math.hypot(c.x - x, c.z - z); if (e < d) { d = e; cat = c; } } return cat ? { cat, d } : null; }
    const SHOWS = { sleep: 'curl', hop: 'leap' };
    const still = () => all.filter(c => room && c.body && c.body.group.visible && cats.here.includes(c.out)).map(c => ({ kind: 'hall' + c.id % COATS.length, pose: SHOWS[c.out.state] || c.out.state, ...c.at, wear: {} }));
    // From a moment before it jumps up until it is down again.
    function sitsOn(id) { if (room && last >= 0) for (const c of all) for (const t of [last, last + 4]) { const sc = active(c, t); if (sc && stepAt(sc, t).seat === id) return true; } return false; }
    const cats = {
      root, here: [], onSound: null, enter, update, nearest, feed, pet, sitsOn, still,
      dispose() { enter(null); for (const c of all) if (c.body) { c.body.mesh.skeleton.dispose(); H.dispose(c.body.group); c.body = null; } if (hearts) { hearts.dispose(); hearts = null; } H.dispose(root); },
    };
    return cats;
  }
})(window.Hall);
