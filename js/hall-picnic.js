// Hall.picnic — a picnic on the grass (2026-12-28): the mat, who sits at it, and what they and the cats do there. The agreement is
// js/hall-picnic-plan.js; read that first. Needs hall-core.js, hall-garden-plan.js, hall-garden-land.js (catLand: lies), hall-ui.js, hall-actors.js,
// hall-picnic-things.js (what it looks like). Made and used by js/hall.js only.
//
//   Hall.picnic.create(h) -> picnic          h: as for js/hall-workshop.js
//     enter(room) · leave() · update(dt, now)
//     open() -> bool                         spread mine here, with one lunch (Hall.workshopData.picnic): false: it cannot be, and has been said
//     wants() -> bool · offer(left) -> 0 | 1       whether there is something to offer; the button "sit down with them", beside a mat with room
//     heard(id, act) · told(id, wire)        a message of theirs · what their state says, for whoever comes later
//     wire(id) -> [n, x, z, yaw, at, age] | null       that, of anybody who sits at one (id null: I); age in s
//     tells(l) -> bool                       that I sit down on the ground is known from the message of the picnic already
//     on(id) -> bool                         they sit at one (id null: I) · along, keep(above)       for world.follow: all of the mat, above the buttons
//     busy                                   something of it moves: every frame counts
//     here                                   [{ n, x, z, yaw, w, d, by, mine, seats: [id | null] × 4, stage: 'spread' | 'open' | 'fold', since }]       since: ms
//   Hall.picnic.seat(mat, i) -> { x, z, yaw }        where somebody sits: 0 whoever spread it, 1 opposite, 2 to the left of 0, 3 to the right
//   Hall.picnic.nap(mat, i) -> { x, z, yaw }         the corners, for cats: 0 near 0's left hand, 1 near their right, 2 and 3 at the far side
//   Hall.picnic.skirt(here, { x, z }, yaw = null) -> { x, z }        that place, moved aside if a mat lies there; yaw: which way somebody walks. For those
//                                            who have their day by the clock (js/hall-cat.js, js/hall-folk.js): only where they are drawn, never their plan
//
// EVERYBODY SEES THE SAME. The message that opens it says where it lies, and its number n; the rest follows from these two and from how long it has been there: who
// takes a bite when, which cats of the garden come and what each does. (In n there is also which kind of cat is that of whoever spread it, and whether it is along: numberOf. That kind does not come, for they do not
// see another of it; and with it along there is one place less for the others.)
// Two people who want the same place at the same time: it is for the one whose id comes first, the other moves on.
// NOTHING IS TOLD that is not a message above: somebody gets up, and it is seen that they walk. The mat folds up by itself when nobody is left.
"use strict";
(function (H) {
  const P = H.picnicPlan, G = H.gardenPlan; if (!P || !G) return;
  const { TAU, clamp, smooth, turnTo, forward, heading, hash, rng } = H.util, PI = Math.PI;
  // In the frame of the mat: x to its right, z toward whoever spread it. The same as mat.seats and mat.naps of js/hall-picnic-things.js.
  const SEATS = [[0, 0.78, 0], [0, -0.78, PI], [-0.88, 0, -PI / 2], [0.88, 0, PI / 2]], NAPS = [[-0.58, 0.50, 0.7], [0.60, 0.50, -0.9], [0.60, -0.50, 2.3], [-0.58, -0.50, -2.4]];
  const { w: W, d: D } = P.MAT, ROOM = 1.35;         // m: from its middle past whoever sits at it
  const NEAR = [2.2, 2.6], APART = 3.2;              // m: the button comes, and stays; between the middles of two mats
  const SPREAD = 1.7, FOLD = 1.2, ALONE = 3, WAITS = 60;       // s: it opens, it folds; nobody is there any more; I had to go before it lay there
  const BEAT = 6, SLOT = 14;                         // s from one bite to the next; how long a cat stays as it is
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;
  function at(m, [x, z, yaw]) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw); return { x: m.x + c * x + s * z, z: m.z - s * x + c * z, yaw: turnTo(m.yaw + yaw, 0) }; }
  const seat = (m, i) => at(m, SEATS[i]), nap = (m, i) => at(m, NAPS[i]);

  // Sideways for whoever walks, by the nearer side and in good time; straight out of it for whoever rests.
  function skirt(here, q, yaw = null) {
    let { x, z } = q;
    for (const m of here || []) {
      const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d > 2.7) continue;
      if (yaw == null) { if (d < ROOM) { const a = d > 0.02 ? [dx / d, dz / d] : [1, 0]; x = m.x + a[0] * ROOM; z = m.z + a[1] * ROOM; } continue; }
      const f = forward(yaw), s = dx * f.x + dz * f.z, l = dx * -f.z + dz * f.x, k = smooth(clamp((2.6 - Math.abs(s)) / 1.3, 0, 1)), by = Math.max(0, ROOM - Math.abs(l)) * k * (l < 0 ? -1 : 1);
      x += -f.z * by; z += f.x * by;
    }
    return { x, z };
  }
  H.picnic = { create, seat, nap, skirt };

  function create(h) {
    const { THREE, world, actors, sound, settings, say } = h, me = actors.me, root = new THREE.Group(), DATA = () => H.workshopData || null;
    let room = null, turn = 0, mats = [], here = [], job = null, clock = 0, lights = null, owed = false, spoke = 0, high = 0;       // owed: a lunch has been taken for a mat that never lay there · job: what I am about: { kind: 'open' | 'sit', stage, … }
    root.name = 'picnic'; world.scene.add(root); root.userData.still = { kind: 'picnic', of: { all: () => mats.filter(m => m.k > 0.9).map(m => [r2(m.x), r2(m.z), r2(m.yaw), m.n]) } };       // (for photographs: js/hall-backdrop.js)
    const self = () => actors.selfId, personOf = id => (id === self() ? me : actors.peers.get(id) || null), zone = () => (room ? G.zoneOf(room.id) : 0);
    const mine = () => mats.find(m => m.seats.some(s => s && s.id === self())) || null, sits = s => !!s && s.sat;

    // ==================== a place for it ====================
    const land = () => H.gardenLand.catLand(zone());
    // Grass all over, nothing has grown there, and one gets to all four sides.
    function fits(q, slack = 0) {
      const l = land(); if (!l.lies) return false;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const o = at(q, [(i / 4 - 0.5) * (W - slack), (j / 4 - 0.5) * (D - slack), 0]); if (!l.lies(o.x, o.z, 0.02)) return false; }
      const free = (o, r) => { const s = world.settle(o.x, o.z, r); return dist(s, o) < 0.03; }; if (!free(q, 0.6)) return false;
      return SEATS.every((k, i) => free(seat(q, i), H.BODY_R));
    }
    // The nearest to where I stand; rather where I can see it, and not where a cat lies.
    function placeFor(o, reach = P.REACH) {
      const cam = heading(world.camera.position.x, world.camera.position.z, o.x, o.z), l = land(), list = [], people = actors.people.filter(p => p !== me && dist(p, me) > 0.01), all = [...((h.cats() && h.cats().here) || []), ...(h.neighbours().here || [])];
      for (let r = 0.8; r <= reach + 0.01; r += 0.3) for (let i = 0; i < 24; i++) {
        const a = cam + i * TAU / 24, f = forward(a), q = { x: o.x + f.x * r, z: o.z + f.z * r }; if (!l.lies || !l.lies(q.x, q.z, 0.6) || people.some(p => dist(p, q) < ROOM) || (world.folk || []).some(p => dist(p, q) < ROOM + 0.2) || mats.some(m => dist(m, q) < APART)) continue;
        for (const by of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, PI / 2, -PI / 2, 2, -2, 2.6, -2.6, PI]) list.push({ ...q, yaw: turnTo(a + by, 0), cost: r + Math.abs(by) * 0.45 + 0.7 * (1 - Math.cos(a - cam)) + all.reduce((s, c) => s + Math.max(0, 1.4 - dist(c, q)), 0) });
      }
      list.sort((a, b) => a.cost - b.cost); const s0 = q => { const s = seat(q, 0), w = world.route(o.x, o.z, s.x, s.z), e = w[w.length - 1]; return !!e && dist(e, s) < 0.12; };
      for (const q of list) if (fits(q) && s0(q)) return { x: r2(q.x), z: r2(q.z), yaw: r2(q.yaw) }; return null;
    }

    // ==================== the mats ====================
    function lay({ n, x, z, yaw, by, age = 0, k = 0 }) {
      const m = { n, x, z, yaw, by, seats: [null, null, null, null], at: Date.now() - age * 1000, k, stage: 'spread', empty: 0, grace: ALONE, asked: false, peeped: 0, beat: 0, model: null, view: null };
      try { m.model = H.picnicThings ? H.picnicThings.mat(THREE, n) : null; } catch (e) { console.error('hall picnic mat error:', e); }
      if (m.model) { m.model.root.position.set(x, 0, z); m.model.root.rotation.y = yaw; m.model.open(k); root.add(m.model.root); }
      m.view = { n, x, z, yaw, w: W, d: D, by, mine: by === self(), seats: [null, null, null, null], stage: 'spread', since: m.at }; mats.push(m); tell(); return m;
    }
    function tell() { for (const m of mats) { m.view.stage = m.stage; m.view.since = m.at; m.seats.forEach((s, i) => { m.view.seats[i] = s ? s.id : null; }); } here = mats.map(m => m.view); }
    // It lies there for good: the cats may hear of it. From here on its time counts.
    function begin(m) { m.sure = true; const c = h.cats(); if (c && c.picnic) c.picnic({ n: m.n, x: m.x, z: m.z, yaw: m.yaw, at: m.at, ...readOf(m.n) }); }
    const KINDS = (H.catPlan && H.catPlan.KINDS) || [], numberOf = (kind, along) => (1 + Math.floor(Math.random() * 1e8)) * 32 + (along ? 16 : 0) + KINDS.findIndex(k => k.key === kind) + 1, readOf = n => { const k = KINDS[(n & 15) - 1]; return { cat: !!(n & 16), kind: k ? k.key : null }; };
    function fold(m) { if (m.stage === 'fold') return; m.stage = 'fold'; m.seats.fill(null); if (m.sure) { const c = h.cats(); if (c && c.picnicOver) c.picnicOver(m.n); } tell(); }
    function drop(m) { mats = mats.filter(k => k !== m); if (m.sure && m.stage !== 'fold') { const c = h.cats(); if (c && c.picnicOver) c.picnicOver(m.n); } if (m.model) m.model.dispose(); tell(); }
    function sitAt(m, i, id, sat = false) { for (const k of mats) k.seats.forEach((s, j) => { if (s && s.id === id && !(k === m && j === i)) k.seats[j] = null; }); if (!m.seats[i] || m.seats[i].id !== id) m.seats[i] = { id, since: clock, sat, off: 0 }; m.empty = 0; tell(); }
    const freeSeat = (m, from) => [0, 1, 2, 3].filter(i => !m.seats[i]).map(i => ({ i, d: dist(seat(m, i), from) })).sort((a, b) => a.d - b.d).map(k => k.i)[0];

    // ==================== spreading mine ====================
    const lunches = () => { const d = DATA(), s = d && d.state; return s && Number(s.lunch) > 0 ? Number(s.lunch) : 0; };
    function open() {
      const no = (key, s = 6) => { say(tr(key), s); return false; };
      if (!P.on(settings) || job || h.moving() || h.arranging()) return false; if (!h.member()) { h.ask('picnic'); return false; } if (!lunches() && !owed) return no('picnicNone'); if (!room) return no('picnicInside');
      if (mine() || mats.filter(m => m.stage !== 'fold').length >= P.MATS) return no('picnicOthers');
      // (No room here, as before the hall, which is kept free: then on to the next wide piece of grass.)
      let q = placeFor(me); if (!q && (q = placeFor(me, 8) || placeFor(me, 14))) say(tr('picnicGoing'), 5); if (!q) return no('picnicNoRoom'); const mark = turn, my = job = { kind: 'open', stage: 'go', q, since: clock, m: null }, s = seat(q, 0);
      if (h.garden().putDown) h.garden().putDown(); h.walk({ x: s.x, z: s.z, yaw: s.yaw }, () => { if (mark === turn && job === my) spread(my); }); return true;
    }
    async function spread(my) {
      const { q } = my, mark = turn; if (!fits(q) || mats.filter(m => m.stage !== 'fold').length >= P.MATS) { job = null; say(tr('picnicNoRoom'), 6); return; }
      const mate = h.mates().mine, c = h.cats(), n = numberOf(mate ? mate.cat.kind : c && c.own, !!mate), m = my.m = lay({ n, ...q, by: self() }); my.stage = 'asks'; actors.gesture(null, 'give'); sound.play('sit', 0.8);
      const data = DATA(); let r = null; try { r = owed ? { ok: true } : data && data.picnic ? await data.picnic() : { ok: false, reason: 'off' }; } catch (e) { console.error('hall picnic error:', e); }
      if (r && r.cat && h.life().heard) h.life().heard(r.cat, 9); owed = !!(r && r.ok) && !mats.includes(m); if (mark !== turn) return; if (!mats.includes(m)) { if (job === my) job = null; return; }      // (gone from here before the answer came: it is for the next one)
      if (!r || !r.ok) { if (job === my) job = null; fold(m); if (r && r.reason === 'signin') h.ask('picnic'); else say(tr(r && r.reason === 'none' ? 'picnicNone' : r && r.reason === 'off' ? 'picnicOff' : 'picnicLost'), 7); return; }
      // The lunch is open. Should I have gone off in the meantime it waits for me.
      m.at = Date.now(); m.grace = WAITS; begin(m); const net = h.net(); if (net) net.act({ type: 'picnic', do: 'open', n, x: q.x, z: q.z, yaw: q.yaw }); tell();
      if (job === my) { my.stage = 'sit'; my.at = 0; my.since = clock; my.told = true; }
    }

    // ==================== sitting down ====================
    function join(m) {
      if (!m || job || !h.member()) return; const i = freeSeat(m, me); if (i == null) { say(tr('picnicFull'), 5); return; } const mark = turn, s = seat(m, i), my = job = { kind: 'sit', stage: 'go', m, at: i, since: clock, told: false }; sound.play('pop');
      h.walk({ x: s.x, z: s.z, yaw: s.yaw }, () => { if (mark === turn && job === my) { my.stage = 'sit'; my.since = clock; } });
    }
    // Every frame until I sit.
    function settle() {
      const my = job; if (!my) return; if (my.stage === 'go') { if (!me.path && !me.walking && clock - my.since > 0.6 || clock - my.since > 20) job = null; return; } if (my.stage !== 'sit') return;
      const { m } = my, s = seat(m, my.at); if (!mats.includes(m) || m.stage === 'fold' || me.walking || me.path || clock - my.since > 4 || dist(me, s) > 0.6) { job = null; return; }
      if (m.seats[my.at] && m.seats[my.at].id !== self()) { job = null; join(m); return; }        // (somebody was quicker)
      if (Math.abs(turnTo(me.yaw, s.yaw)) > 0.35) { me.face = s.yaw; return; }
      my.quiet = true; const yes = (me.low && me.low.do === 'ground') || actors.ground(null, true); my.quiet = false; if (!yes) return;
      job = null; m.grace = ALONE; sitAt(m, my.at, self(), true); if (!my.told) { const net = h.net(); if (net) net.act({ type: 'picnic', do: 'sit', n: m.n, at: my.at }); }
      const sky = world.sky || {}; say(tr(my.kind !== 'open' ? 'picnicSeated' : sky.rain > 0.3 ? 'picnicSpreadRain' : sky.night > 0.5 ? 'picnicSpreadStars' : 'picnicSpread'), 5); spoke = clock; world.across(me, m, null, [...actors.peers.values()].filter(p => dist(p, me) > 0.1));
    }
    const tells = l => !!l && l.do === 'ground' && (l.up ? !!mine() : !!job && !!job.quiet);

    // ==================== who is there ====================
    // Nobody says that they get up. true: something has changed.
    function check(m, dt) {
      let other = false;
      m.seats.forEach((s, i) => {
        if (!s) return; const p = personOf(s.id), q = seat(m, i), ok = !!p && dist(p, q) < 0.5 && !(p === me ? me.walking : p.vx || p.vz); if (ok) { s.sat = true; s.off = 0; }
        if (!ok) s.off += dt; else if (s.sat && !(p.low && p.low.do === 'ground')) { s.off = (s.up || 0) + dt / (p === me ? 1 : 3); s.up = s.off; } else s.up = 0;      // (somebody may stand up where they are)
        if (s.off > (!p ? 0.5 : s.sat ? 1 : 15)) { m.seats[i] = null; other = true; }
      });
      if (other) tell(); return m.seats.some(Boolean);
    }
    function eat(m, now) {
      const t = now - m.at, beat = Math.floor(t / 1000 / BEAT); if (beat === m.beat) return; const first = !m.beat; m.beat = beat; if (first && beat > 1) return;
      const l = m.seats.filter(sits); if (!l.length) return; const s = l.length > 1 ? l[beat % l.length] : beat % 2 ? l[0] : null; if (s && actors.nibble && H.picnicThings) actors.nibble(s.id === self() ? null : s.id, (m.n % 97) + beat);
    }

    // ==================== the cats of those who sit there ====================
    // The one of whoever spread it lies on the mat, any other just behind its owner. What it does follows from the number and the time.
    const guests = new Map();                        // the cat (js/hall-cat-mate.js) → { m, run }
    function lie(m, i, own) { if (own) return nap(m, 0); const [x, z, yaw] = SEATS[i], out = Math.hypot(x, z); return at(m, [x + x / out * 0.40 + (x ? 0 : 0.46), z + z / out * 0.40 + (z ? 0 : 0.46), yaw + 0.5]); }
    function rest(k, dt) {
      const { c, m, q } = k, b = c.body, F = h.mates().feet; if (dist(c, q) > (k.there ? 0.16 : 0.06)) { k.there = false; if (!c.path || dist(c.goal, q) > 0.05) { b.rest('stand'); b.look(null); F.aim(c, q, 1.0); } F.walk(c, dt); if (c.lost > 2) k.lost = clock; return; }
      c.path = null; c.v = 0; if (!k.there) { if (!F.face(c, q.yaw, dt, 3.6)) return; k.there = true; if (!k.glad) { k.glad = true; b.mood('glad'); } }
      const t = (Date.now() - m.at) / 1000, slot = Math.floor(t / SLOT), u = t - slot * SLOT, r = rng(hash(`${c.cat.kind}|${m.n}|${slot}`))(), how = r < 0.28 ? (u < 3 ? 'sit' : u < 6.5 ? 'eat' : 'sit') : r < 0.5 ? 'sit' : r < 0.8 || slot < 5 ? 'loaf' : 'curl';
      b.rest(how); if (how === 'sit') b.look(m.x, 0.25, m.z); else b.look(null);
    }
    function catsHere() {
      const M = h.mates(); if (!M.feet) return; const all = M.all || [], seated = new Map();
      for (const c of all) { const id = c.mine ? self() : c.id, o = c.who && c.who(); if (!o) continue; for (const m of mats) if (m.stage === 'open') m.seats.forEach((s, i) => { if (sits(s) && s.id === id) seated.set(c, { m, i, own: s.id === m.by && i === 0 }); }); }
      for (const [c, k] of [...guests]) { const s = seated.get(c); if (!s || s.m !== k.m || s.i !== k.i || !c.body) { guests.delete(c); c.mat = false; if (c.pal === k.run) { c.pal = null; c.path = null; c.wait = null; c.whim = Math.max(c.whim, 8); if (c.body) c.body.look(null); } } }
      for (const [c, s] of seated) {
        let k = guests.get(c); if (k && c.pal === k.run && !(k.lost > clock - 0.1)) continue; if (k && k.lost > clock - 12) { if (c.pal === k.run) c.pal = null; continue; } c.mat = false; if (c.pal || M.busyWith(c) || c.y > 0.05) { if (k) c.mat = true; continue; }
        k = k || { c, ...s, q: lie(s.m, s.i, s.own), there: false, glad: false }; k.lost = -99; k.run = dt => rest(k, dt); guests.set(c, k); c.path = null; c.wait = null; c.lost = 0; c.doing = 'pal'; c.pal = k.run; c.mat = true;
      }
    }

    // ==================== what the others say ====================
    const real = (v, max) => typeof v === 'number' && Math.abs(v) <= max, whole = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
    // Whether a mat can lie there at all: on the grass of this place.
    const lies = q => { const l = land(); return !!l.lies && l.lies(q.x, q.z, 0.5); };
    function heard(id, a) {
      if (!room || id === self() || !P.on(settings)) return; const p = actors.peers.get(id); if (!p || !a) return;
      if (a.do === 'open') {
        if (!whole(a.n, 4e9) || !real(a.x, 60) || !real(a.z, 60) || !real(a.yaw, 7) || mats.some(m => m.n === a.n) || !lies(a) || dist(p, a) > P.REACH + 2 || mats.some(m => m.stage !== 'fold' && dist(m, a) < 1.8)) return;
        for (const m of mats) if (m.by === id) fold(m); if (mats.filter(m => m.stage !== 'fold').length > P.MATS) return;
        const m = lay({ n: a.n, x: a.x, z: a.z, yaw: a.yaw, by: id }); m.grace = 12; begin(m); sitAt(m, 0, id); down(id, m, 0);
      } else if (a.do === 'sit') {
        const m = mats.find(k => k.n === a.n && k.stage !== 'fold'); if (!m || !whole(a.at, P.SEATS - 1) || dist(p, m) > 4) return; const s = m.seats[a.at];
        if (s && s.id !== id && s.id === self() && self() < id) return;                      // (we both sat down here: theirs is the next)
        const lost = s && s.id === self(); sitAt(m, a.at, id); if (s && s.id !== id) m.seats[a.at] = { id, since: clock, sat: false, off: 0 }; down(id, m, a.at); tell(); if (lost) { actors.stand(); join(m); }
      }
    }
    function down(id, m, i) { const s = seat(m, i); actors.low(id, { do: 'ground', x: s.x, z: s.z, yaw: s.yaw }); }
    function told(id, v) {
      if (!room || id === self() || !P.on(settings) || !Array.isArray(v)) return; const [n, x, z, yaw, i, age] = v; if (!whole(n, 4e9) || !real(x, 60) || !real(z, 60) || !real(yaw, 7) || !whole(i, P.SEATS - 1) || !real(age, P.LONGEST - 5) || age < 0) return;
      let m = mats.find(k => k.n === n); if (!m) { if (mats.filter(k => k.stage !== 'fold').length > P.MATS || !lies({ x, z }) || mats.some(k => k.stage !== 'fold' && dist(k, { x, z }) < 1.8)) return; m = lay({ n, x, z, yaw, by: i === 0 ? id : null, age, k: 0.6 }); m.grace = 12; begin(m); }
      if (m.stage === 'fold' || m.seats[i]) return; const p = actors.peers.get(id); if (p && dist(p, seat(m, i)) < 0.7) { if (i === 0 && !m.by) m.by = m.view.by = id; sitAt(m, i, id); }
    }
    function wire(id) { const who = id == null ? self() : id; for (const m of mats) if (m.sure && m.stage !== 'fold') { const i = m.seats.findIndex(s => sits(s) && s.id === who); if (i >= 0) return [m.n, m.x, m.z, m.yaw, i, Math.round((Date.now() - m.at) / 1000)]; } return null; }

    // ==================== every frame ====================
    const U = H.ui, button = U.button({ cls: 'h-btn mint', icon: 'sit', text: tr('picnicSit') }, h.sure(() => { if (beside) join(beside); })); button.id = 'hallPicnic'; button.dataset.slot = 'picnic'; button.hidden = true; h.row.append(button); let beside = null;
    const nearby = () => (!mats.length || job || me.seat || mine() || !h.member() ? null : mats.filter(m => m.stage === 'open' && m.sure && dist(m, me) < NEAR[button.hidden ? 0 : 1] && m.seats.some(s => !s)).sort((a, b) => dist(a, me) - dist(b, me))[0] || null), wants = () => !!nearby();
    function offer(left) { beside = left > 0 ? nearby() : null; h.hide(button, !beside); return beside ? 1 : 0; }
    // Whoever sits down between the camera and the mat is all one sees of it: then round, from over one of its corners. Never against a hand that has just turned it.
    function peep(m) {
      if (clock < m.peeped || world.hand < 1.5 || h.anyOpen() || h.gazing()) return; m.peeped = clock + 2.5; const cam = heading(m.x, m.z, world.camera.position.x, world.camera.position.z), sit = m.seats.map((s, i) => (sits(s) ? seat(m, i) : null)).filter(Boolean);
      if (sit.some(s => Math.abs(turnTo(heading(m.x, m.z, s.x, s.z), cam)) < 0.45)) world.across(me, m, null, sit.filter(s => dist(s, me) > 0.3));
    }
    // What there is to see at mine: each once, one after the other, and only while nothing else is going on.
    function remark(m) {
      if (clock - spoke < 9 || !h.quiet() || h.anyOpen()) return; const told = m.told || (m.told = new Set()), C = h.cats(), g = (C && C.atPicnic && C.atPicnic(m.n)) || {}, own = h.mates().mine, k = own && guests.get(own), N = H.catPlan, called = own && own.cat && own.cat.name && N.name(own.cat.name), tell1 = (key, name) => { told.add(key); spoke = clock; say(tr(key, { name }), 5); };
      if (g.thief && !told.has('picnicThief')) tell1('picnicThief'); else if (g.nap && !told.has('picnicNap')) tell1('picnicNap');
      else if (k && k.there && k.m === m && k.own && called && !told.has('picnicMyCat')) tell1('picnicMyCat', N.say(called)); else if (m.guest && !told.has('picnicNeighbourCame')) tell1('picnicNeighbourCame', m.guest); else if (g.come && !told.has('picnicCatCame')) tell1('picnicCatCame');
    }
    // A neighbour's cat that knows me comes along as well, for me alone; and it remembers.
    function neighbour(dt) {
      const N = h.neighbours(), m = mine(), s = m && m.seats.find(k => k && k.id === self()); if (!N.picnic) return; const id = N.picnic(s && s.sat && m.stage === 'open' && Date.now() - m.at > 9000 ? { n: m.n, at: nap(m, 1), mid: m } : null);
      if (id && m && !(m.shared || (m.shared = new Set())).has(id)) { m.shared.add(id); const own = m.by === self(), c = (N.here || []).find(k => k.known && k.known.id === id); m.guest = c && c.name; const d = [H.taleData, H.neighbourData].find(k => k && k.shared); if (d && own) d.shared(id); }
    }
    function lamps() {
      const l = mats.filter(m => m.model && m.model.lamps && m.model.lamps.length), key = l.map(m => m.n).join(); if (key === (lights ? lights.key : '')) return;
      lights = { key }; world.lights = l.length ? l.flatMap(m => m.model.lamps.map((q, i) => ({ ...q, ...at(m, [q.x, q.z, 0]), id: `picnic-${m.n}-${i}` }))) : null;
    }
    function update(dt, now) {
      if (!room) return; dt = Math.min(dt, 0.1); clock += dt; settle(); const s = world.sky, sky = { rain: (s && s.rain) || 0, night: (s && s.night) || 0, petals: (s && s.petals) || 0 };
      for (const m of [...mats]) {
        const to = m.stage === 'fold' ? 0 : m.sure ? 1 : 0.45, was = m.k; m.k = h.reduced ? to : to > m.k ? Math.min(to, m.k + dt / SPREAD) : Math.max(to, m.k - dt / FOLD); if (m.model) { if (m.k !== was) m.model.open(m.k); m.model.update(dt, now / 1000, sky); }
        if (m.stage === 'fold') { if (m.k <= 0) drop(m); continue; } if (m.stage === 'spread' && m.k >= 1) { m.stage = 'open'; tell(); } if (!m.sure) continue;
        const any = check(m, dt), coming = !!job && job.m === m; m.empty = any || coming ? 0 : m.empty + dt; if (m.empty > m.grace || now - m.at > P.LONGEST * 1000) { fold(m); continue; } if (any) { m.grace = ALONE; if (m.stage === 'open') { eat(m, now); if (m === mine()) { remark(m); peep(m); } } }
      }
      const own = mine(), up = own && own.seats.filter(sits).length > 2 ? 0.6 : 0; high += (up - high) * (h.reduced ? 1 : Math.min(1, dt * 1.4));       // (four round a mat are seen from higher up)
      catsHere(); neighbour(dt); lamps();
    }
    function enter(next) { leave(); if (!next || next.kind !== 'garden' || !P.on(settings) || !H.gardenLand || !H.gardenLand.catLand) return; room = next; const d = DATA(); if (d && d.load) Promise.resolve(d.load()).catch(() => {}); if (tryOut) tryOut();
      if (owed) { const mark = turn; setTimeout(() => { if (mark === turn && owed && h.quiet() && !h.anyOpen() && !me.walking) open(); }, 3000); }
    }
    function leave() { turn++; job = null; for (const m of [...mats]) drop(m); catsHere(); for (const [c] of guests) c.mat = false; guests.clear(); room = null; beside = null; h.hide(button, true); lamps(); }

    // ==================== for trying it out ====================
    // &picnic: bot-0 has one where I come in. Hall.mockPicnic('bot-0'): they spread one near me; and once there is one, they sit down at it.
    let tryOut = null;
    if (H.isLocal && H.mock) {
      const params = new URLSearchParams(location.search);
      H.mockPicnic = (id = 'bot-0') => {
        const w = H.mockWalker && H.mockWalker(id), m0 = mats.find(m => m.stage !== 'fold'); if (!w || !room) return false; const sit = (m, i) => { const s = seat(m, i); w.put({ x: s.x, z: s.z, yaw: s.yaw }); };
        if (m0) { const i = freeSeat(m0, actors.peers.get(id) || me); if (i == null) return false; sit(m0, i); H.mockAct(id, { type: 'picnic', do: 'sit', n: m0.n, at: i }); return true; }
        const q = placeFor(me, 12); if (!q) return false; const p = actors.peers.get(id), mate = (h.mates().all || []).find(c => c.id === id), n = numberOf(mate && mate.cat.kind, !!mate); sit({ ...q }, 0); if (p) { const s = seat(q, 0); p.x = s.x; p.z = s.z; }
        H.mockAct(id, { type: 'picnic', do: 'open', n, ...q }); return true;
      };
      if (params.has('picnic')) tryOut = () => { const mark = turn; tryOut = null; setTimeout(() => { if (mark === turn) H.mockPicnic('bot-0'); }, 1800); };
    }

    return {
      enter, leave, update, open, wants, offer, heard, told, wire, tells, on: id => { const who = id == null ? self() : id; return mats.some(m => m.seats.some(s => sits(s) && s.id === who)); },
      keep: above => { const m = mine(); return m && h.stage.classList.contains('can') ? { x: m.x, y: 0.1, z: m.z, top: above } : null; },
      get along() { const m = mine(); return m && m.stage === 'open' && me.low && !h.gazing() ? { x: 2 * m.x - me.x, z: 2 * m.z - me.z, gap: 1.8, back: true, high } : null; },
      get busy() { return !!job || mats.some(m => m.stage !== 'open'); }, get here() { return here; },
      get debug() { return H.isLocal ? { get mats() { return mats; }, get job() { return job; }, placeFor, fits, join, guests, root } : null; },
    };
  }
})(window.Hall = window.Hall || {});
