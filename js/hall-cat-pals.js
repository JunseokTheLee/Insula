// Hall.catPals — cats make friends (2026-12-28, by the user's wish). Two who have their cats along stand or sit near
// one another, and the cats touch noses, put up their tails and play. Nobody presses anything; the owners look on.
// Needs i18n, common.js, hall-core.js, hall-cat-plan.js (kind), hall-cat-body.js ('hello', 'tails', 'tap', 'pat', 'roll',
// 'wiggle', toy), hall-cat-mate.js (all, busyWith, feet, m.pal), hall-garden-plan.js (pads). Made and used by js/hall.js only.
//
//   Hall.catPals.on(settings) -> bool         ?mock&nopals: the option is off · &pals=N: N strollers with cats stand round me
//   Hall.catPals.create(h) -> pals            h: js/hall-cat-plan.js, THE SCREENS
//     pals.enter(room) · pals.leave() · pals.update(dt)
//     pals.state     for trying it out (window.__hall.pals)
//
// THE SAME FOR EVERYBODY, AND NOBODY SAYS ANYTHING. As with the lights between two people (js/hall-sparks.js) and the hall's
// cats, what goes on follows from who they are and what time it is. The time is cut into beats of BEAT seconds, ROUND of them
// to a round. In each round two cats that are near one another play for three or four beats (nose, then two or three games) and rest
// for the others: which, and when, comes out of their owners' ids and the round's number. So does who plays with whom where there
// are more than two; next round it may be somebody else. Whoever comes in meanwhile sees the game that is on.
// Only the first time two meet they do not wait for their turn: their noses, a moment after both owners have come to rest, and then
// the games of the beats that follow. Who has not seen them come (they stood there when I came in) goes by the round alone.
// WHERE they play each screen settles for itself: beside the owners, where I can see it. An owner's view turns there by itself,
// so that my doll does not cover them and they are not under a button: never before a picture, nor against my own hand. How much room there is decides which games there are, and that is the same for all: it is the best place there is, seen or not.
//
// WHAT COMES FIRST. A walk, a scent, a fruit, a treat, a stroke, a trick, my arms, furnishing: with any of these a cat has no time
// for a friend (mates.busyWith), and whatever is wanted of it in the middle of a game ends the game on the spot. So does an owner who walks
// on; the cat that is left looks after the other for a moment. On other people's screens my cat may still be playing then, for a few
// seconds or, on a walk, for as long as we stand there: that I am on a walk is not told to anybody.
//
// NEVER: a fight, a hiss, a frightened cat; a button, a number, how good friends they are; a word to the other owner or whose cat it is.
// Before a picture somebody looks at they play quietly, and not in front of it. Who wants less motion sees them sit side by side.
"use strict";
(function (H) {
  const P = H.catPlan; if (!P) return;
  const { TAU, clamp, turnTo, smooth, heading, forward, hash, rng } = H.util;
  const NEAR = 3, PART = 3.5;                  // m between the owners: near enough; and too far again
  const REST = 2.4;                            // s they have been at rest before a cat gets up
  const BEAT = 9, ROUND = 7;                   // s; beats
  const KNOWN = 180;                           // s after which two that have been together before meet afresh
  const HERE = 0.07;                           // m from its place that is near enough
  const RING = 0.76, HALF = 0.46;              // m from the middle: running round it; sitting on either side of the ball
  const ROOMS = [[1.0, 'wide'], [0.66, 'mid'], [0.34, 'tight']];      // m round the middle that are free
  // Which games: what room each needs, how gladly, how much more so by character, whether it goes before a picture.
  const GAMES = {
    chase: { needs: 1.0, likes: 3, playful: 1.5, sleepy: -1 }, ball: { needs: 0.66, likes: 2.8, playful: 1, curious: 1.5 }, roll: { needs: 0.66, likes: 2.4, sleepy: 1, sweet: 0.5, calm: true },
    paws: { needs: 0.66, likes: 2.6, playful: 0.5, sweet: 1, calm: true }, tails: { needs: 0.34, likes: 2, sweet: 1, sleepy: 1.5, calm: true },
  };
  const TOLD = 'weavo.cat.pals';               // who has been told of it in this browser
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), step = (q, yaw, d) => { const f = forward(yaw); return { x: q.x + f.x * d, z: q.z + f.z * d }; };
  const toLine = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / l, 0, 1) : 0; return Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z); };
  const on = s => !!(H.catData && H.catData.has(s) && s.catFriends !== false && H.catBody && H.catBody.toy);
  H.catPals = { on, create };

  function create(h) {
    const { THREE, world, actors, settings, reduced, say } = h, me = actors.me, clock = () => Date.now() / 1000;
    let room = null, came = 0, look = 0, told = null;
    const known = new Map();                   // 'a|b' → { since, fresh, until, place, not }: two owners near one another, both at rest
    const met = new Map();                     // 'a|b' → when their noses touched last
    const walked = new Set(), here = new Map();      // who has come to where they are before my eyes; since when I know them
    const games = new Map();                   // 'a|b' → the game that is on: { key, two: [cat, cat], ids, place, axis, beat, name, from, s: [{}, {}] }
    const mates = () => h.mates(), feet = () => mates().feet, idOf = m => String(m.mine ? actors.selfId : m.id), nature = m => (P.kind(m.cat.kind) || {}).character;

    // ---------- who is with whom ----------
    // Somebody is at rest: they stand or sit, and their hands and mouth are free.
    const rests = o => !!o && !o.gone && !o.walking && !o.path && !o.hop && !o.pop && !o.eat && !o.petting && !(o.busy && /^(water|flower|give|pet)$/.test(o.busy.name));
    const taken = m => mates().busyWith(m) || (m.mine && !!h.life() && !!(h.life().chosen || h.life().waiting));
    function meets() {
      const all = mates().all.map(m => ({ m, id: idOf(m), o: m.who() })).filter(k => k.o && k.id), t = clock(), seen = new Set();
      for (const { id, o } of all) { if (!here.has(id)) { here.set(id, t); if (o === me || t - came > 4) walked.add(id); } if (o.walking) walked.add(id); }
      for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) {
        const a = all[i], b = all[j]; if (!(a.id < b.id)) continue; const key = `${a.id}|${b.id}`, k = known.get(key);
        if (!rests(a.o) || !rests(b.o) || dist(a.o, b.o) > (k ? PART : NEAR)) continue; seen.add(key);
        if (!k) known.set(key, { key, since: t, fresh: (walked.has(a.id) || walked.has(b.id)) && !(t - met.get(key) < KNOWN), until: -1, place: null, not: 0, a, b }); else { k.a = a; k.b = b; }
      }
      for (const key of [...known.keys()]) if (!seen.has(key)) known.delete(key);
      for (const id of [...here.keys()]) if (!all.some(k => k.id === id)) { here.delete(id); walked.delete(id); }
    }
    // What the round holds for these two: from which of its beats on, and for how many.
    function turn(key, beat) {
      const r = rng(hash(`${key}|${Math.floor(beat / ROUND)}`)), from = Math.floor(r() * 3), n = 3 + Math.floor(r() * 2), i = ((beat % ROUND) + ROUND) % ROUND - from; return { i, on: i >= 0 && i < n };
    }
    function gameOf(k, beat) {
      if (reduced) return 'tails'; const t = turn(k.key, beat), nose = t.on && t.i === 0 && beat > k.until; if (nose && !(clock() - met.get(k.key) < BEAT * 1.6)) return 'nose';
      const quiet = !!(k.a.o.art || k.b.o.art), r = rng(hash(`${k.key}|${Math.floor(beat / ROUND)}|games`)), two = [nature(k.a.m), nature(k.b.m)], list = [];
      for (const [name, g] of Object.entries(GAMES)) { const w = Math.max(0.4, two.reduce((s, c) => s + (g[c] || 0), g.likes)), at = r(); if (g.needs <= k.place.r && (!quiet || g.calm)) list.push([name, Math.pow(at, 1 / w)]); }
      list.sort((a, b) => b[1] - a[1]); return list[((t.i % list.length) + list.length) % list.length][0];
    }

    // ---------- where ----------
    // How badly I would see two cats there: cut off at the side, or low down, where the buttons are.
    const eye = new THREE.Vector3();
    function outOfSight(q) {
      const cam = world.camera, far = Math.hypot(cam.position.x - q.x, cam.position.y - 0.2, cam.position.z - q.z); eye.set(q.x, 0.2, q.z).project(cam); if (eye.z > 1) return 6;
      return Math.min(6, 6 * Math.max(0, Math.abs(eye.x) + 0.42 / far * cam.projectionMatrix.elements[0] - 0.96) + 5 * Math.max(0, -0.30 - eye.y));
    }
    // Whether my view goes there with them: mine is one of the two, and I have not turned it myself since we met.
    const turns = k => (k.a.m.mine || k.b.m.mine) && !me.art && !reduced && world.hand > clock() - k.since + 1 && !h.arranging() && !h.anyOpen();
    // Beside my doll, as far to its side as the screen allows; on a phone to its left, for the round buttons are on the right.
    function show(k, q) {
      const cam = world.camera, at = cam.position, d = dist(me, q), all = dist(at, me) + d, tan = 1 / cam.projectionMatrix.elements[0], cover = 0.42 * (all / Math.max(1, dist(at, me))), now = heading(at.x, at.z, me.x, me.z), to = heading(me.x, me.z, q.x, q.z), off = turnTo(to, now);
      const s = tan < 0.5 || off > 0 ? 1 : -1, by = Math.asin(clamp(Math.min(0.58 * tan * all, cover + 0.45) / Math.max(0.2, d), 0, 0.9)); if (Math.abs(turnTo(to - s * by, now)) > 0.12) world.turnTo(to - s * by, true);
    }
    // The middle of a free round place beside both of them; null: there is none.
    function placeFor(k) {
      const a = k.a.o, b = k.b.o, mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, line = dist(a, b) > 0.1 ? heading(a.x, a.z, b.x, b.z) : 0, everybody = [me, ...actors.peers.values()], G = H.gardenPlan, F = feet();
      const pads = room.kind === 'garden' && !(h.garden() && h.garden().village) && G && G.pads ? G.pads(settings, h.garden() ? h.garden().zone : 1) : [], round = turns(k) && room.kind !== 'atelier', wild = (h.cats() && h.cats().here) || [], others = [...games.values()].filter(g => g.key !== k.key).map(g => g.place), cam = world.camera.position, home = room.kind === 'atelier';
      const free = (q, r) => F.isFree(q.x, q.z, r) && everybody.every(p => dist(p, q) > r + 0.36 && !(p.art && toLine(q, p, p.art) < r + 0.1)) && world.doors.every(d => dist(d, q) > r + 0.6) && pads.every(p => dist(p, q) > r + G.PAD.r) && others.every(p => dist(p, q) > r + p.r) && (F.clear(a, q) ? home || F.clear(b, q) : home && F.clear(b, q));
      // Where there is little room they stand nose to nose whichever way they fit. (Among furniture it is enough that one of the two has a straight way there.)
      const fits = (q, r) => (r > 0.5 ? line : [line, line + Math.PI / 2].find(w => [-1, 1].every(e => { const p = step(q, w, e * 0.27); return F.isFree(p.x, p.z, 0.2); })));
      for (const [r, name] of ROOMS) {
        let best = null, least = Infinity;
        for (let d = 0; d < 2.7; d += 0.3) for (let i = 0; i < (d ? 16 : 1); i++) {
          const q = step(mid, line + Math.PI / 2 + i * TAU / 16, d), far = Math.max(dist(a, q), dist(b, q)); if (far > 2.9 || !free(q, r)) continue; const axis = fits(q, r); if (axis === undefined) continue;
          let bad = far * 0.5 + Math.abs(dist(a, q) - dist(b, q)) * 0.3 + wild.reduce((s, c) => s + Math.max(0, r + 0.3 - dist(c, q)) * 3, 0); if (round) bad += Math.max(0, 1.7 - dist(me, q)) * 1.6 + everybody.reduce((s, p) => s + (p === me ? 0 : 2 * clamp(1 - toLine(p, me, q) / 0.6, 0, 1)), 0); else { bad += outOfSight(q); if (F.veiled(q)) bad += 1.5; }
          // Behind somebody, as I see it.
          if (!round) for (const p of everybody) { const l = dist(cam, p), n = dist(cam, q); if (n > l) bad += 2.5 * clamp(1.6 - toLine(p, cam, q) * (l / n) / 0.42, 0, 1); }
          if (bad < least) { least = bad; best = { ...q, r, name, axis, out: d > 0.25 ? heading(mid.x, mid.z, q.x, q.z) : line + Math.PI / 2 }; }
        }
        if (best) return best;
      }
      return null;
    }

    // ---------- the games ----------
    // i: 0 or 1, whose id comes first; s: what this one has done in this beat; u: seconds since both were there, 0 before that.
    const facing = (g, i) => g.place.axis + (i ? Math.PI : 0), side = (g, i, d) => step(g.place, facing(g, i), -d);
    // On its own feet to where the game is. true: it is there and looks the right way.
    function there(g, i, q, yaw, dt, pace) {
      const m = g.two[i], F = feet(); if (dist(m, q) > (g.s[i].there ? 0.2 : HERE)) { g.s[i].there = false; if (!m.path || dist(m.goal, q) > 0.08) { m.body.rest('stand'); m.body.look(null); F.aim(m, q, pace); } F.walk(m, dt); if (m.lost > 2) g.over = true; return false; }
      m.path = null; m.v = 0; return (g.s[i].there = F.face(m, yaw, dt, 4.5) || g.s[i].there);
    }
    const once = (s, key, f) => { if (s[key]) return; s[key] = true; f(); }, eyes = o => ({ x: o.x, y: 0.2, z: o.z }), sits = (m, o) => { m.body.rest('sit'); m.body.look(o.x, 0.22, o.z); };
    const PLAY = {
      nose(g, i, m, o, u, s, dt) {
        if (!there(g, i, side(g, i, 0.25), facing(g, i), dt, 0.95)) return; if (!u) { m.body.look(o.x, 0.2, o.z); return; }
        if (u > 0.2) once(s, 'nose', () => m.body.play('hello', eyes(o))); else return;
        if (!m.body.busy) { once(s, 'glad', () => { m.body.rest('stand'); m.body.mood(g.odd === !!i ? 'glad' : { sweet: 'love', sleepy: 'love' }[nature(m)] || 'glad'); }); if (u > 6.4) sits(m, o); else m.body.look(o.x, 0.2, o.z); }
      },
      tails(g, i, m, o, u, s, dt) {
        const yaw = g.place.out, q = step(g.place, yaw + Math.PI / 2, i === g.left ? 0.155 : -0.155); if (!there(g, i, q, yaw, dt, 0.8)) return;
        if (!reduced && u > 0.6) once(s, 'tails', () => { const p = step(q, yaw, 2); m.body.play('tails', { x: p.x, z: p.z }, i === g.left ? 1 : -1); }); if (!m.body.busy) { m.body.rest('sit'); m.body.look(null); }
      },
      roll(g, i, m, o, u, s, dt) {
        if (!there(g, i, side(g, i, 0.36), facing(g, i), dt, 0.95)) return; const first = g.odd === !!i;
        if (u > (first ? 0.4 : 4.6) && u < 6.5) once(s, 'roll', () => m.body.play('roll', eyes(o))); if (u > (first ? 6.4 : 2.2) && u < 8) once(s, 'tap', () => m.body.play('tap', eyes(o))); if (!m.body.busy) sits(m, o);
      },
      paws(g, i, m, o, u, s, dt) {
        if (!there(g, i, side(g, i, 0.25), facing(g, i), dt, 0.95)) return; const late = g.odd === !!i ? 0 : 0.5;
        if (u > 0.3 + late) once(s, 'pat', () => m.body.play('pat', eyes(o), i ? 1 : -1)); if (u > 4.4 - late && u < 5.5) once(s, 'more', () => m.body.play('pat', eyes(o), i ? -1 : 1)); if (!m.body.busy) sits(m, o);
      },
      // It rolls to and fro; whoever it comes to taps it back.
      ball(g, i, m, o, u, s, dt) {
        if (!there(g, i, side(g, i, HALF), facing(g, i), dt, 1.1)) return; if (!u) { sits(m, o); return; }
        const b = rolls(g, u); if (!m.body.busy) { m.body.rest('sit'); m.body.look(b.x, 0.05, b.z); } if (b.to === i && b.left < 0.30 && s.n !== b.n && u < BEAT - 1.4) { s.n = b.n; m.body.play('tap', { x: b.at.x, y: 0.05, z: b.at.z }, b.n % 2 ? 1 : -1); }
      },
      // One is off, the other after it; then the other way round.
      chase(g, i, m, o, u, s, dt) {
        const lead = g.odd === !!i, a0 = g.place.axis; if (!g.on) g.on = [false, false]; const at = a => step(g.place, a, RING), F = feet();
        // (who runs ahead starts a third of a round before the other)
        if (!g.on[i]) { if (there(g, i, at(lead ? a0 : a0 + 1.9), 0 + heading(at(lead ? a0 : a0 + 1.9).x, at(lead ? a0 : a0 + 1.9).z, g.two[1 - i].x, g.two[1 - i].z), dt, 1.3)) { if (u) g.on[i] = true; else m.body.look(o.x, 0.2, o.z); } return; }
        if (u < 1.9) { if (!lead) once(s, 'low', () => m.body.play('wiggle', eyes(o))); else sits(m, o); return; }
        if (m.body.busy) return; const [x, back] = runs(u, lead), q = at(a0 + (lead ? 0 : 1.9) - x);
        if (u < 7.4 && !(back === 0)) { m.body.look(null); m.body.rest('stand'); chaseTo(m, q, dt); return; }
        m.v = 0; F.face(m, heading(m.x, m.z, o.x, o.z), dt, 5); if (u >= 7.4) { sits(m, o); once(s, 'end', () => { if (lead) m.body.mood('glad'); }); } else { m.body.rest('stand'); m.body.look(o.x, 0.2, o.z); }
      },
    };
    // How far round (radians) it has run, and whether it runs at all just now: out, a stop, and back with the other one ahead.
    function runs(u, lead) {
      const run = (from, to, far) => far * smooth(clamp((u - from) / (to - from), 0, 1)), late = lead ? 0 : 0.25, a = run(1.9 + late, 4.5 + late, lead ? 5.4 : 6.0), late2 = lead ? 0.25 : 0, b = run(5.0 + late2, 7.1 + late2, lead ? 4.6 : 4.0);
      return [a - b, u < 4.5 + late || u > 5.0 + late2 ? 1 : 0];
    }
    // After a point that runs itself; its feet go by the way it has really gone (js/hall-cat-body.js).
    function chaseTo(m, q, dt) {
      const d = dist(m, q); if (d < 0.02) { m.v = 0; return; } const F = feet(); F.face(m, heading(m.x, m.z, q.x, q.z), dt, 11); m.v = Math.min(3.2, d * 9); const k = Math.min(1, m.v * dt / d), x = m.x + (q.x - m.x) * k, z = m.z + (q.z - m.z) * k; m.x = x; m.z = z;
    }
    // Where the ball is: 1.35 s from one to the other, quick at first.
    const LEG = 1.35, REACH = HALF - 0.245;
    function rolls(g, u) {
      const n = Math.floor(Math.max(0, u - 0.7) / LEG), k = clamp((u - 0.7) / LEG - n, 0, 1), to = (n + (g.odd ? 1 : 0)) % 2, end = i => side(g, i, REACH), a = n || u > 0.7 ? end(1 - to) : end(1 - to), b = end(to), e = u < 0.7 ? 0 : 1 - (1 - k) * (1 - k);
      return { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e, at: b, to, n, left: (1 - k) * LEG, gone: (n + e) * dist(a, b), way: heading(a.x, a.z, b.x, b.z) };
    }
    let toy = null; const toys = [];           // the balls that are there, one for each game that needs one
    const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion();
    function balls() {
      let n = 0; for (const g of games.values()) if (g.name === 'ball' && g.u > 0 && !g.over) {
        toy = toys[n] || (toys[n] = H.catBody.toy(THREE, 'ball')); if (!toy.parent) world.scene.add(toy); n++; const b = rolls(g, g.u), size = smooth(g.u / 0.4) * (1 - smooth((g.u - BEAT + 1.2) / 0.4)); toy.visible = size > 0.01; toy.scale.setScalar(Math.max(0.001, size)); toy.position.set(b.x, 0.038, b.z);
        toy.quaternion.setFromAxisAngle(Y, b.way).multiply(Q.setFromAxisAngle(X, -b.gone / 0.036 % TAU));
      }
      for (let i = n; i < toys.length; i++) if (toys[i].parent) toys[i].removeFromParent();
    }

    // ---------- on and off ----------
    function begin(k, beat, name, from) {
      const old = games.get(k.key), two = [k.a.m, k.b.m], g = { key: k.key, two, ids: [k.a.id, k.b.id], place: k.place, beat, name, from, u: 0, s: [{}, {}], odd: hash(`${k.key}|${beat}`) % 2 === 1, left: 0, over: false, run: null }; if (name === 'nose') met.set(k.key, clock());
      // Nobody crosses over: whoever is further to that side sits there.
      const yaw = g.place.out + Math.PI / 2, off = m => (m.x - g.place.x) * forward(yaw).x + (m.z - g.place.z) * forward(yaw).z; g.left = off(two[0]) >= off(two[1]) ? 0 : 1; games.set(k.key, g);
      two.forEach((m, i) => { const run = dt => { const s = games.get(k.key); if (s && s.two[i] === m && !s.over) PLAY[s.name](s, i, m, s.two[1 - i], s.u, s.s[i], dt); }; const fresh = !old || old.two[i] !== m; m.path = null; if (fresh) { if (m.steps.length || m.down) feet().plan(m, 'pal', [{ run() {} }]); m.wait = null; m.lost = 0; m.doing = 'pal'; } g.run = g.run || []; g.run[i] = m.pal = run; if (fresh) feet().notice(m.who(), two[1 - i], 3.5); });
      if (!old && two.some(m => m.mine)) { news(); if (turns(k) && (room.kind !== 'atelier' || feet().hidden(g.place))) show(k, g.place); }          // (among walls and furniture the view goes round only when it must)
    }
    // It is over: each goes back to whom it belongs to. Whoever is left behind looks after the other one.
    function end(g, parted) {
      games.delete(g.key); g.two.forEach((m, i) => {
        if (!m.body) return; const mine = m.pal === g.run[i]; if (mine) m.pal = null; if (m.steps.length && m.doing !== 'pal') return; const o = g.two[1 - i], w = m.who(); m.path = null; m.wait = null; m.whim = Math.max(m.whim, 12); m.body.look(null);
        if (!rests(w)) { if (m.body.busy && mine) { m.body.stop(); m.x = m.body.at.x; m.z = m.body.at.z; m.yaw = m.body.at.yaw; } m.doing = 'follow'; } else if (parted && mine && !taken(m)) feet().plan(m, 'pal', [{ rest: 'sit', for: 2, look: () => (o.body ? { x: o.x, y: 0.2, z: o.z } : null) }]); else if (mine) m.doing = 'wait';
      });
    }
    // Every quarter of a second: who begins, who goes on, with what.
    function decide() {
      meets(); const t = clock(), beat = Math.floor(t / BEAT), due = [];
      for (const k of known.values()) {
        if (t - k.since < REST || t < k.not || (games.has(k.key) && games.get(k.key).beat >= beat)) continue; const first = k.fresh && !reduced, r = turn(k.key, beat); if (!first && beat > k.until && !(r.on && beat - r.i > k.until + 1)) continue;          // (a round that would run on from the first games is left out)
        if (taken(k.a.m) || taken(k.b.m)) continue; due.push({ k, first, w: (first || beat <= k.until ? 0 : 1) + hash(`${k.key}|${Math.floor(beat / ROUND)}|who`) / 4294967296 });
      }
      const busy = new Set(); for (const g of games.values()) if (g.beat >= beat) g.ids.forEach(id => busy.add(id)); due.sort((a, b) => a.w - b.w); const next = [];
      for (const d of due) { if (busy.has(d.k.a.id) || busy.has(d.k.b.id)) continue; busy.add(d.k.a.id); busy.add(d.k.b.id); next.push(d); }
      for (const g of [...games.values()]) if (g.beat < beat && !next.some(d => d.k.key === g.key)) end(g, false);
      for (const { k, first } of next) {
        // (A beat that is nearly over is not worth getting up for.)
        const into = t - beat * BEAT; if (!first && !games.has(k.key) && into > BEAT - 4) continue; k.place = placeOf(k); if (!k.place) { k.not = t + 6; continue; }
        // Their first greeting is never cut short: begun late in a beat it goes on through the next one.
        if (first) { const at = into < BEAT - 6 ? beat : beat + 1; k.fresh = false; k.until = at + 2; begin(k, at, 'nose', t); } else begin(k, beat, gameOf(k, beat), beat * BEAT);
      }
    }
    // The same one as long as it is still free.
    function placeOf(k) { const g = games.get(k.key), old = (g && g.place) || k.place, now = placeFor(k); return old && now && old.r === now.r && [me, ...actors.peers.values()].every(p => dist(p, old) > old.r + 0.3) ? old : now; }
    // Every frame: is anything between? What it is, or ''.
    let last = '';
    function between(g) {
      const [a, b] = g.two; if (!a.body || !b.body) return 'gone'; if (g.over) return 'lost'; if (a.pal !== g.run[0] || b.pal !== g.run[1]) return 'called'; if (!rests(a.who()) || !rests(b.who()) || dist(a.who(), b.who()) > PART) return 'owner'; if (taken(a) || taken(b)) return 'taken';
      return [me, ...actors.peers.values()].some(p => p.walking && (dist(p, a) < 0.42 || dist(p, b) < 0.42)) ? 'passer' : '';       // (somebody walks through the middle of it)
    }

    // ---------- told once ----------
    let fresh = false; function news() { if (told !== actors.selfId) fresh = true; }
    function speak() {
      if (![...games.values()].some(g => g.two.some(m => m.mine))) { fresh = false; return; }          // (over before it could be said)
      const who = h.member() && actors.selfId; if (!who || !h.quiet() || h.anyOpen() || h.arranging() || document.hidden) return; fresh = false; told = who; let l = []; try { l = JSON.parse(localStorage.getItem(TOLD)); } catch (e) { /* private mode */ } if (!Array.isArray(l)) l = []; if (l.includes(who)) return;
      try { localStorage.setItem(TOLD, JSON.stringify([...l, who].slice(-20))); } catch (e) { /* once a visit, then */ } say(tr('catPalsNow', { name: h.life().called }), 6);
    }

    return {
      enter(next) { room = next; came = clock(); look = 0; known.clear(); here.clear(); walked.clear(); fresh = false; },
      leave() { for (const g of [...games.values()]) { games.delete(g.key); g.two.forEach((m, i) => { if (m.pal === g.run[i]) m.pal = null; }); } known.clear(); balls(); room = null; },
      update(dt) {
        if (!room || !on(settings)) return; if (fresh) speak(); const t = clock();
        for (const g of [...games.values()]) { const no = between(g); if (no) { last = no; end(g, true); const k = known.get(g.key); if (k) k.not = t + (no === 'lost' ? 12 : 1.5); continue; } if (g.u || g.s.every(s => s.there)) { g.start = g.start || Math.max(t, g.from + (g.name === 'nose' ? 0 : 1.2)); g.u = Math.max(0.001, t - g.start); } }
        if ((look -= dt) <= 0) { look = 0.25; decide(); const soon = Math.floor((t + 4) / BEAT); for (const k of known.values()) if (k.fresh || turn(k.key, soon).on) for (const { m } of [k.a, k.b]) if (!m.pal) m.whim = Math.max(m.whim, 3); } balls();          // (nothing of its own accord just before that)
      },
      get state() { const t = clock(); return { last, beat: Math.floor(t / BEAT), into: t % BEAT, known: [...known.values()].map(k => ({ key: k.key, since: t - k.since, fresh: k.fresh, until: k.until, turn: turn(k.key, Math.floor(t / BEAT)) })), games: [...games.values()].map(g => ({ key: g.key, name: g.name, u: g.u, beat: g.beat, place: g.place, at: g.two.map(m => ({ x: m.x, z: m.z, does: m.body.state, d: dist(m, g.place) })) })) }; },
    };
  }
})(window.Hall = window.Hall || {});
