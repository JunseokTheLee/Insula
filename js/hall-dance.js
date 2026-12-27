// Hall.dance — dancing in the hall, alone or together (2026-12-28; site option
// hallDanceEnabled). Needs i18n, common.js and hall-core.js, and comes before
// hall-doll.js. Used by hall.js, hall-net.js, hall-doll.js, hall-feel-tray.js.
//
// One presses "dance" in the tray of what one feels (js/hall-feel-tray.js) and
// goes on dancing until one walks off, presses it again, or LASTS seconds are
// over. Whoever stands still within NEAR metres can join with one press: the
// same dance, at the same beat, as many as like. Nobody is moved for it; they
// only turn to one another. No points, no names, nothing is kept anywhere.
//
// THE BEAT. Everybody has to do the same thing at the same moment, on every
// screen, without a message for every step. So a dance is a function of the time
// alone: where one is within a phrase of eight bars, 20 seconds long, says how one
// stands. That phrase is the one of the hall's own music (tools/hall-music.js):
// 6/8, a bar is 2.5 s, six beats of 0.417 s, "one two three" in 1.25 s — a slow
// waltz. The players lean forward in the middle of every phrase and take their
// time at its end; BARS has the very same bar lines, so the feet meet the piano.
//   zero    where a phrase began, by THIS page's clock (performance.now()); any
//           whole number of phrases earlier or later is the same
// Mine is that of the music I hear (sound.phrase()), and without music that of
// the time of day (js/hall-sound.js begins the music by it as well, so that two people
// whose clocks are right hear the same bar). Whoever joins takes over the beat of whom they join.
//   A message says how far into the phrase its sender is, never what time it is:
// clocks are wrong by seconds. How long it was on its way js/hall-net.js works
// out from what it knows of that visitor's clock (js/hall-trail.js); that is a few hundredths of a second off.
//
// MESSAGES. One when I begin or join, one when I stop by pressing. Walking off,
// sitting down or eating is told anyway, and what I say then no longer has the
// dance in it; the end after LASTS everybody knows by themselves. For whoever
// comes in later it is written beside what is said to them anyway ("d").
//
//   Hall.dance.KEYS                 the dances. More may be added at the end; one that is in use keeps its key
//   Hall.dance.on(settings)         whether there is dancing
//   Hall.dance.beat(ms)             0 … 48: the beat so many ms after a phrase began
//   Hall.dance.pose(key, b, k, P, hand)     what the dance adds to a doll's pose P at that beat (js/hall-doll.js); k: 0 … 1; hand: { left, right, hands, elbows }
//   Hall.dance.land({ key, ms, left }, age)     what somebody has said, as { key, zero, until } by my clock, or null when it is
//                                   nonsense. age: ms it was on its way
//   const dance = Hall.dance.create({ THREE, stage, world, actors, sound, settings, reduced, row, hide, sure, say, send, cannot })
//       row: the row of buttons (.hall-can) · send(act) → false when nothing was sent · cannot(): why I cannot begin just now, a key of
//       js/i18n, or null
//   dance.on                        what I dance, or null · dance.busy   somebody dances: draw every frame
//   dance.start(key = null)         begin; null: any of them. Dancing already: another one, or, the same, stop → bool
//   dance.stop(tell = true)
//   dance.heard(id, act)            act { type: 'dance', key | null, zero, until, to, yaw }: to: whom they have joined
//   dance.told(id, d)               beside their state: { key, zero, until }, or null: they do not dance
//   dance.wire(id | null)           what one of us dances, as { key, ms, left }, or null (null: I)
//   dance.offer(may) → 0 | 1        the button of the row: join, or, while I dance, stop
//   dance.along                     for world.follow: { x, z, gap, back } those who dance with me, or null
//   dance.update(dt)                after the actors, before the net · dance.leave()   another room
// Nothing here asks who is a member: an id is an id, as soon as js/hall-net.js passes on what they say.
"use strict";
(function (H) {
  const { TAU, clamp, ease, smooth, heading, turnTo } = H.util;

  const KEYS = ['sway', 'hop', 'cheer', 'spin'];
  const LASTS = 60;                 // seconds one press is good for
  const NEAR = 4;                   // metres from which one can join
  const LINK = 4.2;                 // metres between two who dance together
  const OPEN = 0.8;                // two turn to one another, and this much out to the side, so that both are seen
  const AGAIN = 450;                // ms between two presses of mine
  const SAME = 100;                 // ms: a beat this close to mine is mine
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ==================== the beat ====================
  const PHRASE = 20000, PER = 6, ROUND = 48;        // ms; beats a bar, beats a phrase
  // Bar lines of a phrase in seconds, as tools/hall-music.js has them (barLines).
  const BARS = (() => { const w = [1.012, 0.996, 0.988, 0.984, 0.982, 0.990, 1.006, 1.062], sum = w.reduce((a, b) => a + b, 0), at = [0]; for (const v of w) at.push(at[at.length - 1] + v / sum * PHRASE / 1000); return at; })();
  const turn = ms => ((ms % PHRASE) + PHRASE) % PHRASE;
  function beat(ms) { const s = turn(ms) / 1000; let i = 0; while (i < 7 && s >= BARS[i + 1]) i++; return Math.min(ROUND - 1e-6, (i + (s - BARS[i]) / (BARS[i + 1] - BARS[i])) * PER); }
  // When that beat comes, in ms after the phrase began.
  function moment(b) { b = ((b % ROUND) + ROUND) % ROUND; const i = Math.floor(b / PER); return (BARS[i] + (b / PER - i) * (BARS[i + 1] - BARS[i])) * 1000; }
  const now = () => performance.now(), byClock = () => now() - turn(Date.now());
  // From one beginning to the nearest one of the other, -10000 … 10000 ms.
  const apart = (a, b) => { const d = turn(a - b); return d > PHRASE / 2 ? d - PHRASE : d; };

  // ==================== the dances ====================
  // m: 0 … 3 within "one two three"; n: which of them; side: on which foot, 1 right, -1 left, over just in time for the "one".
  function count(b) { const n = Math.floor(b / 3), m = b - n * 3, s = n % 2 ? -1 : 1; return { n, m, side: s * (1 - 2 * smooth((m - 2.1) / 0.9)) }; }
  const hill = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
  const air = (t, a, b) => Math.sin(Math.PI * clamp((t - a) / (b - a), 0, 1));
  // The foot that does not carry taps on "two" and on "three".
  function taps(P, m, side, k, high) {
    const up = (air(m, 0.35, 1) + air(m, 1.3, 2)) * high * k, l = clamp(side * 1.5, 0, 1), r = clamp(-side * 1.5, 0, 1);
    P.fly += up * l; P.flx -= 0.22 * up * l; P.fla += 1.8 * up * l; P.fry += up * r; P.frx += 0.22 * up * r; P.fra += 1.8 * up * r;
  }
  function jump(P, h) { P.y += h; P.fly += 0.92 * h; P.fry += 0.92 * h; P.fla -= 2 * h; P.fra -= 2 * h; P.tall += 0.28 * h; }
  const STEPS = {
    __proto__: null,
    // From one foot to the other, the arms like a boat's balance.
    sway({ m, side }, k, P, { left, right, elbows }) {
      const rise = air(m, 0.15, 2.9);
      P.x += 0.075 * side * k; P.roll -= 0.17 * side * k; P.tilt -= 0.12 * side * k; P.turn += 0.17 * side * k; P.y += 0.020 * rise * k; P.tall += (0.035 * rise - 0.035) * k; P.bow -= 0.05 * k; P.wag += 1.6 * k;
      taps(P, m, side, k, 0.055);
      left(k, -0.430, 0.520 + 0.120 * side, -0.120); right(k, 0.430, 0.520 - 0.120 * side, -0.120); elbows(k, 0.05, -0.05, 0);
    },
    // Up on "three", down on "one", and two stamps.
    hop({ n, m }, k, P, { left, right, elbows }) {
      const s = n % 2 ? -1 : 1, high = 0.115 * air(m, 2.12, 3) * k, bend = (hill(m, -0.01, 0.10, 0.22, 0.55) + 0.7 * hill(m, 1.80, 2.02, 2.06, 2.22)) * k, a = air(m, 0.45, 1) * k, b = air(m, 1.42, 2) * k, one = s > 0 ? a : b, two = s > 0 ? b : a;
      jump(P, high); P.tall -= 0.085 * bend; P.y -= 0.012 * bend; P.fly += 0.075 * one; P.fla += 0.10 * one; P.fry += 0.075 * two; P.fra += 0.10 * two;
      P.roll += 0.085 * (two - one); P.x += 0.026 * (one - two); P.turn += 0.20 * s * hill(m, 0.1, 0.5, 2.2, 2.9) * k; P.tilt += 0.07 * (two - one); P.bow -= 0.07 * k; P.wag += 2 * k;
      const up = 0.9 * high; left(k, -0.330, 0.500 + 0.085 * (one - two) + up, -0.240); right(k, 0.330, 0.500 + 0.085 * (two - one) + up, -0.240); elbows(k, 0.09, -0.06, 0.05);
    },
    // Both arms up, waving; every fourth time it claps, one, two, three.
    cheer({ n, m, side }, k, P, { left, right }) {
      const f = m % 1, dip = Math.cos(TAU * f) * 0.5 + 0.5, clap = n % 4 === 3 ? hill(m, -0.4, 0.0001, 2.2, 2.95) : n % 4 === 2 ? smooth((m - 2.6) / 0.4) : 0, wide = 0.5 - 0.5 * Math.cos(TAU * f), up = k * (1 - clap);
      P.tall += (0.030 - 0.055 * dip) * k; P.y += 0.012 * (1 - dip) * k; P.x += 0.055 * side * k; P.roll -= 0.13 * side * k; P.tilt += 0.10 * side * up; P.turn += 0.10 * side * k; P.bow -= 0.11 * up; P.wag += 2 * k;
      taps(P, m, side, k, 0.045);
      left(up, -0.455 + 0.040 * side, 0.645 + 0.030 * side, -0.070); right(up, 0.455 + 0.040 * side, 0.645 - 0.030 * side, -0.070);
      left(clap * k, -0.030 - 0.170 * wide, 0.520, -0.425 + 0.05 * wide); right(clap * k, 0.030 + 0.170 * wide, 0.520, -0.425 + 0.05 * wide);
    },
    // Two to the side, once all the way round on tiptoe, and up go the arms.
    spin({ n, m, side }, k, P, { left, right, hands, elbows }) {
      const q = n % 4, round = q === 2 ? hill(m, 0, 0.35, 2.6, 3) : 0, last = q === 3 ? hill(m, 0, 0.30, 2.3, 3) : 0, step = q < 2 ? 1 : q === 2 ? 1 - smooth(m / 0.35) : smooth((m - 2.4) / 0.6), s = side * step;
      P.x += 0.060 * s * k; P.roll -= 0.14 * s * k; P.tilt -= 0.10 * s * k; P.turn += 0.14 * s * k; taps(P, q < 2 ? m : 0, side, k * step, 0.050);
      if (q === 2) { const round1 = smooth(m / 3); P.spin += TAU * (round1 > 0.5 ? round1 - 1 : round1) * k; const t = Math.sin(m * Math.PI * 2); P.fly += 0.045 * Math.max(0, t) * round * k; P.fry += 0.045 * Math.max(0, -t) * round * k; }
      P.tall += (0.040 * round + 0.030 * last - 0.045 * hill(m, 0, 0.10, 0.2, 0.5) * step) * k; P.y += 0.022 * round * k; P.bow -= (0.05 + 0.08 * last) * k; P.wag += 2 * k;
      if (q === 3) jump(P, 0.095 * air(m, 0.12, 1) * k);
      left(k, -0.415, 0.470 + 0.080 * s, -0.080); right(k, 0.415, 0.470 - 0.080 * s, -0.080); hands(round * k, 0.450, 0.520, 0.010); hands(last * k, 0.450, 0.655, -0.070); elbows(k * (1 - last), 0.04, -0.03, 0);
    },
  };
  // For whoever asked their device for less motion: from side to side, no more.
  function gently(c, k, P, { left, right }) { const s = c.side * k; P.x += 0.022 * s; P.roll -= 0.055 * s; P.tilt -= 0.05 * s; P.wag += k; left(k, -0.380, 0.440 + 0.035 * c.side, -0.100); right(k, 0.380, 0.440 - 0.035 * c.side, -0.100); }
  function pose(key, b, k, P, hand) { const f = CALM ? gently : STEPS[key]; if (f) f(count(b), k, P, hand); }

  function land(d, age = 0) {
    if (!d || !KEYS.includes(d.key) || !Number.isFinite(d.ms) || d.ms < 0 || d.ms > PHRASE || !(d.left > 0)) return null;
    const t = now() - clamp(Number(age) || 0, 0, 5000); return { key: d.key, zero: t - d.ms, until: t + Math.min(d.left, LASTS + 2) * 1000 };
  }

  H.dance = { KEYS, on: settings => settings.hallDanceEnabled !== false, beat, moment, pose, land, byClock, PHRASE, create };

  // ==================== who dances ====================
  function create({ THREE, stage, world, actors, sound, settings, reduced, row, hide, sure, say, send, cannot }) {
    const dancers = new Map();      // id, or null for me → { key, zero, until, seen: the gesture it has been given }
    const who = id => (id == null ? actors.me : actors.peers.get(id)), self = id => (id == null || id === actors.selfId ? null : id);
    let pressed = 0, target = null, along = null, wide = 0, ticked = 0, noted = 0, told = 0;

    // The beat I would begin with: that of whoever dances in here already, or the music's.
    function mine() { const p = sound.phrase ? sound.phrase() : null; return p == null ? byClock() : now() - p * 1000; }
    function pulse() { for (const d of dancers.values()) return d.zero; return mine(); }
    // Somebody else's, unless it is one that is known here, as good as.
    function tuned(zero) {
      for (const d of dancers.values()) if (Math.abs(apart(d.zero, zero)) < SAME) return d.zero;
      const m = mine(); return Math.abs(apart(m, zero)) < SAME ? m : zero;
    }
    const wire = id => { const d = dancers.get(self(id)), left = d ? (d.until - now()) / 1000 : 0; return d && left > 0.5 ? { key: d.key, ms: Math.round(turn(now() - d.zero)), left: Math.ceil(left) } : null; };

    // key null and somebody to join: theirs.
    function start(key = null, to = null) {
      const t = now(), was = dancers.get(null); if (t - pressed < AGAIN) return false; pressed = t;
      if (was && to == null && (!key || key === was.key)) { stop(); return true; }
      const no = was ? null : cannot(); if (no) { say(tr(no), 4); return false; }
      const d = to != null ? dancers.get(to) : null; if (to != null && !d) return false;
      key = d ? d.key : KEYS.includes(key) ? key : KEYS[Math.floor(Math.random() * KEYS.length)];
      const zero = was ? was.zero : d ? d.zero : pulse(); dancers.delete(null); dancers.set(null, { key, zero, until: t + LASTS * 1000 }); ticked = t;
      // Alone I turn to whoever is looking: the camera, a little aside.
      const m = actors.me, c = world.camera.position, group = circle();
      if (!was && group.length < 2) m.face = heading(m.x, m.z, c.x, c.z) + 0.3;
      if (!was) { sound.play('pop'); if (told++ < 2) say(tr(d ? 'danceTogether' : 'danceOn'), 4); }
      if (d) turnCamera(to);
      send({ type: 'dance', ...wire(null), to, yaw: m.face == null ? m.yaw : m.face }); note(null); return true;
    }
    function stop(tell = true) { if (!dancers.delete(null)) return; if (tell) send({ type: 'dance', key: null }); }
    // With more of them, from where they hide one another least, me least of all, and rather not from behind me.
    function goodView(g) {
      const m = actors.me, c = world.camera.position, was = heading(c.x, c.z, m.x, m.z); let cx = 0, cz = 0, best = was, least = Infinity; for (const a of g) { cx += a.x / g.length; cz += a.z / g.length; }
      for (let i = 0; i < 24; i++) {
        const yaw = was + i * TAU / 24, f = H.util.forward(yaw), seen = g.map(a => ({ a, far: (a.x - cx) * f.x + (a.z - cz) * f.z + 6.2, side: (a.x - cx) * f.z - (a.z - cz) * f.x })); let cost = Math.abs(turnTo(yaw, was)) * 0.18 + Math.max(0, Math.cos(yaw - m.face)) * 1.3;
        for (const p of seen) for (const q of seen) if (q.far > p.far + 0.2) cost += Math.max(0, 1 - Math.abs(p.side / p.far - q.side / q.far) / 0.14) * (q.a === m ? 3 : 1);
        if (cost < least) { least = cost; best = yaw; }
      }
      return best;
    }
    // Once, to where two are seen beside each other, from the side they are open to; not out of the hand of whoever is turning it.
    function turnCamera(id) { const m = actors.me, p = who(id), g = circle(); if (g.length > 1) turnThem(g); if (world.hand > 1.5 && g.length > 2) world.turnTo(goodView(g), true); else if (p && world.hand > 1.5) world.across(m, p, m.face, [...actors.peers.values()].filter(o => o !== p), true); }

    function heard(id, a) {
      if (H.passing && H.passing(id)) return;       // (among members: a number that is good for this visit only must not go out with "along with them")
      if (!a.key) { dancers.delete(id); return; }
      if (!KEYS.includes(a.key) || !Number.isFinite(a.zero) || !Number.isFinite(a.until)) return;
      const to = a.to == null ? undefined : dancers.get(self(a.to)), was = dancers.get(id), alone = circle().length === 1, p = who(id); dancers.delete(id);
      dancers.set(id, { key: a.key, zero: to ? to.zero : was && Math.abs(apart(was.zero, a.zero)) < 300 ? was.zero : tuned(a.zero), until: a.until });
      if (p && Number.isFinite(a.yaw) && !p.seat) p.face = a.yaw;
      if (a.to != null && self(a.to) === null && dancers.has(null)) { note(null); if (alone && !stage.querySelector('.modal-overlay.open')) turnCamera(id); }
    }
    function toldOf(id, d) { if (!d) { dancers.delete(id); return; } const was = dancers.get(id); if (was && was.key === d.key) { was.until = d.until; return; } heard(id, d); }

    // ---- together ----
    // Everybody who dances in one go from one to the next, me included; [me] when nobody is near.
    function groups() {
      const left = [...dancers.keys()].map(who).filter(a => a && !a.walking && !a.hop && !a.seat), all = [];
      while (left.length) { const g = [left.pop()]; for (let i = 0; i < g.length; i++) for (let j = left.length - 1; j >= 0; j--) if (Math.hypot(left[j].x - g[i].x, left[j].z - g[i].z) < LINK) g.push(left.splice(j, 1)[0]); all.push(g); }
      return all;
    }
    const circle = () => groups().find(g => g.includes(actors.me)) || [];
    // Nobody is moved. Worked out from where they stand alone, so that everybody sees the same; the open side is that of the room's middle.
    function turnThem(g) {
      const n = g.length; let cx = 0, cz = 0; for (const a of g) { cx += a.x / n; cz += a.z / n; }
      if (n === 2) {
        const [a, b] = g, d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 0.05) return; const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d; let nx = -uz, nz = ux; const in_ = -(nx * cx + nz * cz);
        if (Math.abs(in_) > 0.4 ? in_ < 0 : nz + nx * 0.3 < 0) { nx = -nx; nz = -nz; }
        const c = Math.cos(OPEN), s = Math.sin(OPEN); a.face = heading(0, 0, ux * c + nx * s, uz * c + nz * s); b.face = heading(0, 0, -ux * c + nx * s, -uz * c + nz * s); return;
      }
      for (const a of g) { const d = Math.hypot(cx - a.x, cz - a.z), far = Math.hypot(a.x, a.z); if (d > 0.45) a.face = heading(a.x, a.z, cx, cz); else if (far > 0.5) a.face = heading(a.x, a.z, 0, 0); }
    }
    function look(g, dt) {
      if (g.length < 2) { along = null; return; }
      const m = actors.me; let cx = 0, cz = 0, r = 0; for (const a of g) { cx += a.x / g.length; cz += a.z / g.length; } for (const a of g) r = Math.max(r, Math.hypot(a.x - cx, a.z - cz));
      // (the camera looks half way between me and that point)
      const to = { x: 2 * cx - m.x, z: 2 * cz - m.z }, gap = 2 * Math.min(r, 3);
      if (!along) { along = { ...to, gap, back: true }; wide = gap; return; }
      along.x = ease(along.x, to.x, 0.6, dt); along.z = ease(along.z, to.z, 0.6, dt); along.gap = wide = ease(wide, gap, 0.6, dt);
    }

    // ---- the row of buttons ----
    const go = document.createElement('button'), icon = document.createElement('span'), word = document.createElement('span'); go.type = 'button'; go.className = 'h-btn'; go.id = 'hallDance'; go.dataset.slot = 'dance'; go.hidden = true;
    icon.className = 'hi hi-dance'; icon.setAttribute('aria-hidden', 'true'); go.append(icon, word); if (row) row.prepend(go);
    go.onclick = sure(() => { if (dancers.has(null)) stop(); else if (target != null) start(null, target); });
    function offer(may) {
      const m = actors.me, on = dancers.has(null); let best = null;
      if (!on && may && !m.seat) for (const id of dancers.keys()) { const a = who(id), d = a && !a.walking && !a.seat && !a.eat && !a.petting ? Math.hypot(a.x - m.x, a.z - m.z) : Infinity; if (d < NEAR + (id === target ? 0.5 : 0) && (!best || d < best.d)) best = { id, d }; }
      target = best && best.id; const is = on || target != null; hide(go, !is); if (!is) return 0;
      const text = tr(on ? 'danceStop' : 'danceJoin'); if (word.textContent !== text) word.textContent = text; go.toggleAttribute('data-stop', on); return 1;
    }

    // ---- what rises and falls round them ----
    function note(id) { if (!CALM && actors.puff) actors.puff(id, 'note'); noted = now() + 5200; }
    // One mesh for all of it, there only while three or more dance.
    const MOST = 44, HUES = ['#ff9db5', '#ffd45e', '#8fd3f4', '#a9e07a', '#c7adf0', '#ffb27a'], papers = []; let mesh = null, wait = 0;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
    function confetti(crowds, dt) {
      if (CALM || (!crowds.length && !papers.length)) { if (mesh) mesh.visible = false; return; }
      if (!mesh) {
        const g = new THREE.PlaneGeometry(0.055, 0.036); g.rotateX(-Math.PI / 2); mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MOST); mesh.frustumCulled = false; world.scene.add(mesh);
        const c = new THREE.Color(); for (let i = 0; i < MOST; i++) mesh.setColorAt(i, c.set(HUES[i % HUES.length]));
      }
      if ((wait -= dt) <= 0) for (const g of crowds) {
        wait = 0.16; if (papers.length >= MOST) break; const a = g[Math.floor(Math.random() * g.length)], w = Math.random() * TAU, r = 0.35 + Math.random() * 0.55, used = new Set(papers.map(p => p.i)); let i = 0; while (used.has(i)) i++;
        papers.push({ i, x: a.x + Math.cos(w) * r, z: a.z + Math.sin(w) * r, y: 1.5 + Math.random() * 0.4, t: 0, w, v: 0.42 + Math.random() * 0.22, rest: 0 });
      }
      for (let i = 0; i < MOST; i++) mesh.setMatrixAt(i, M.makeScale(0, 0, 0));
      for (let i = papers.length - 1; i >= 0; i--) {
        const p = papers[i]; p.t += dt; if (p.y > 0.012) { p.y = Math.max(0.012, p.y - p.v * dt); p.x += Math.sin(p.t * 3 + p.w) * 0.16 * dt; p.z += Math.cos(p.t * 2.6 + p.w) * 0.16 * dt; } else if ((p.rest += dt) > 2.4) { papers.splice(i, 1); continue; }
        const lies = p.y <= 0.012, k = Math.min(1, p.t * 4) * (1 - smooth((p.rest - 1.7) / 0.7)); E.set(lies ? 0 : Math.sin(p.t * 5 + p.w) * 0.9, p.w + (lies ? 0 : p.t * 1.6), lies ? 0 : Math.cos(p.t * 4.3 + p.w) * 0.8); M.compose(V.set(p.x, p.y + p.i * 0.0002, p.z), Q.setFromEuler(E), S.setScalar(Math.max(0.001, k))); mesh.setMatrixAt(p.i, M);
      }
      mesh.instanceMatrix.needsUpdate = true; mesh.visible = papers.length > 0;
    }

    // ---- every frame ----
    function update(dt) {
      if (!dancers.size && !papers.length) { along = null; return; }
      const t = now(), m = actors.me, me = dancers.get(null);
      // What I do instead is told in its own way, but for what has no state of its own.
      if (me && (m.walking || m.path || m.hop || m.seat || m.eat)) stop(!!m.led);       // (being led is not told: js/hall-hands.js)
      else if (me && (m.petting || cannot())) stop();
      for (const [id, d] of dancers) {
        const a = who(id); if (!a || t >= d.until) { dancers.delete(id); continue; }
        // (Others are seen a little later than one hears of them: they may still be getting up from a bench.)
        if (a.walking || a.hop || a.seat || a.eat || a.petting || (a.busy && (a.busy.name !== 'steps' || a.busy === d.seen))) continue;
        const it = d, live = () => (dancers.get(id) === it ? beat(performance.now() - it.zero) : null); actors.gesture(id, 'steps', { key: d.key, beat: live, seconds: (d.until - t) / 1000 + 1 }); d.seen = a.busy;
      }
      const all = groups(); for (const g of all) if (g.length > 1) turnThem(g);
      look(dancers.has(null) ? all.find(g => g.includes(m)) || [] : [], dt); confetti(all.filter(g => g.length > 2), dt); if (dancers.has(null)) { ticks(t); if (t > noted) note(null); }
    }
    // The beat, very softly under the music: "one" low, "two" and "three" light. Laid down on the audio clock a little ahead.
    function ticks(t) {
      const d = dancers.get(null), at = turn(t - d.zero);
      for (let b = Math.floor(beat(at)) + 1, i = 0; i < 3; i++, b++) {
        const inn = turn(moment(b) - at); if (inn > 280) break; if (t + inn < ticked + 120) continue;
        ticked = t + inn; sound.play(b % 3 ? 'danceTwo' : 'danceOne', b % 3 ? 0.8 : 1, null, inn / 1000);
      }
    }
    function leave() { dancers.clear(); along = target = null; papers.length = 0; if (mesh) mesh.visible = false; hide(go, true); }
    return { start, stop, heard, told: toldOf, wire, offer, update, leave, get on() { const d = dancers.get(null); return d ? d.key : null; }, get busy() { return dancers.size > 0 || papers.length > 0; }, get along() { return along; }, get list() { return dancers; } };
  }
})(window.Hall);
