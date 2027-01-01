// Hall.waterCat — my cat helps in the water fight (2026-12-31, by the user's wish). The agreement is in js/hall-water-plan.js (CATS, and
// "who makes what"). Needs hall-core.js, hall-garden-plan.js (zoneOf), hall-cat-plan.js, hall-cat-body.js, hall-cat-mate.js (take and free
// by the name of 'water', feet), hall-water-plan.js. Only js/hall-water.js calls create, begin, update and end.
//
//   Hall.waterCat.create(h) -> aide     h: js/hall-cat-plan.js, THE SCREENS (mates, room, moving are what it uses), and play: { give(n, colors), warn(id), told(n) }
//     aide.begin(game) · aide.end()     a round; end may be called at any time and more than once
//     aide.update(dt, game)             every frame of a round, once after each game.update, in the hall as well
//     aide.state                        { n, in } | null, as agreed: null for a cat that only looks out, too
//     aide.debug                        for trying it out: { trip, looks, dodges, gives, soon() }
//   play.give(n, colors) -> shots added     the paint lies at my feet: `colors` is what was in its mouth. It tells the screen itself (play.told is not used)
//   play.warn(id)                       it has seen that one come at me from behind
//
// WHAT IT DOES
//   looks out   any cat that is out with me, from the first day: 'near' of the game, and it turns round to whoever it is, ears up, a miaow and a sticker.
//   brings paint     from CATS.fetch tricks on: every so many seconds of play it dashes off by itself, comes back with a drop of paint in its
//               mouth, to the side of me where I see it, lays it down before me, and the drop leaps into my pistol. If I am running it is thrown to me on
//               the run. While that is full it walks beside me with the drop in its mouth.
//   Time goes only while it and I are in the garden's first zone. If I go into the hall meanwhile it comes along as ever, without the drop: no
//   paint near pictures. Once we are out of doors again it has it in its mouth, and nothing is lost.
//   gets out of the way    of a shot that comes down beside it, now and then, or shakes itself. It is never hit.
//
// WHAT IT PUTS OFF. While a round lasts the cat is mine to move ('water', before a walk, a scent, a fruit, a friend: js/hall-cat-mate.js,
// RANK), so it asks for no walk either. What it is fetching already (js/hall-cat-fruits.js) it brings home first. A walk that was on waits, and
// goes on where it was (js/hall-cat-walk.js). Whatever I want of the cat myself, a stroke, a treat, my arms, comes first all the same: it goes on afterwards.
//
// NOTHING OF THIS IS SENT OR ASKED FOR: on other people's screens my cat runs beside me as ever. The cats that belong to nobody, and
// the neighbours', are where the clock says, and are not touched.
"use strict";
(function (H) {
  const W = H.waterPlan, P = H.catPlan; if (!W || !W.CATS || !P) return;
  const C = W.CATS, { heading, forward, smooth, lerp } = H.util, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const DASH = 4.4, HOME = 4.6, HASTE = 6.2;           // m/s: off, and back to me; to me when I am running (H.RUN)
  const AHEAD = 0.55;                                  // s ahead of me it runs to then: it slows down toward where it is going, and would never catch up
  const HERE = 1.05;                                   // m from me: near enough to lay it down
  const LAID = 1.25, FALLS = 0.14, FLIES = 0.42;       // s into its 'bring' until its mouth opens; till the drop lies there; till it is in my pistol
  const UP = 2.1;                                      // s into its 'bring' it is on its feet again: no time for more just now
  const SEES = 7;                                      // m from me it still looks out
  const ANEW = 4, TURNS = 5;                           // s until it warns of the same one again; from one time it stops for that to the next (between them only voice and sticker)
  const WET = 0.8, SHY = 9;                            // m from it that a shot comes down; s from one time it minds to the next
  const BIG = 1.25;                                    // how large the drop is
  const PAINT = W.TEAM || ['#f08a6c', '#6aa9d8', '#6fb573', '#e9b23c', '#9d86cf', '#ea8fa8'];
  // Seconds between two deliveries by the number of tricks learnt; 0: it does not know how.
  const every = n => { let s = 0; if (n >= C.fetch) for (const [from, seconds] of C.every) if (n >= from) s = seconds; return s; };

  function create(h) {
    const { THREE, world, actors, reduced } = h, me = actors.me, play = h.play || {};
    let game = null, able = false, tank = 18, clock = 0, since = 0, trip = null, ours = null, turn = Math.floor(Math.random() * PAINT.length);
    let turned = -99, wetted = -99, seen = new WeakSet(); const warned = new Map(), count = { looks: 0, dodges: 0, gives: 0 };
    // trip: { colors, has: the drop is in its mouth, lays: s into its 'bring', drop: { mesh, how: 'mouth' | 'falls' | 'flies', t, from, at } }
    // ours: the steps we have given it, as long as nothing else has come between
    const mates = () => (h.mates && h.mates()) || {}, mine = () => mates().mine || null, feet = () => mates().feet || null;
    const yard = () => { if (h.yard) return h.yard(); const r = h.room && h.room(); return !!r && r.kind === 'garden' && !!H.gardenPlan && H.gardenPlan.zoneOf(r.id) === 1 && !(h.moving && h.moving()); };
    const tricks = m => ((m && m.cat && m.cat.tricks) || []).length, self = g => (g.players || []).find(p => p.id === 'me') || null;
    const full = g => { const p = self(g); return !!p && Number.isFinite(p.shots) && p.shots >= tank; };
    const voice = (m, name) => { if (m.body.onSound) m.body.onSound(name); };
    // (Steps that are not ours: I have called it, or asked it for a trick. That comes first.)
    const free = m => !!m.body && !m.nest && !m.meal && !m.pet && !m.bye && !m.game && !(m.unseen > 0) && !m.body.busy && (!m.steps.length || m.steps === ours), going = m => !!ours && m.steps === ours && ours.length > 0;
    function plan(m, steps) { feet().plan(m, 'errand', steps); ours = m.steps; }
    function halt(m) { if (going(m)) { if (m.body.busy) { m.body.stop(); feet().read(m); } feet().drop(m); m.body.rest('stand'); } ours = null; if (m && m.body) m.body.brings = null; }

    // ---------- the cat is ours ----------
    function hold(m) {
      const now = mates().task;
      if (now !== 'water') { if (now === 'fetch' || !mates().take || !mates().take('water')) return false; mates().lead(null); if (m.nest && !m.nest.back) mates().put(); }      // (I need my hands)
      if (m.nest) return false; m.whim = Math.max(m.whim, 4); return true;
    }

    // ---------- the drop ----------
    // Round, with a little tail at the top by which it is held, and a light on it.
    function made(color) {
      const s = H.sculpt(THREE), white = new THREE.Color('#ffffff'), c = new THREE.Color(color).multiplyScalar(1.25).lerp(white, 0.12), top = c.clone().lerp(white, 0.30), light = c.clone().lerp(white, 0.85);
      s.lathe([[0.0001, -0.052], [0.024, -0.047], [0.042, -0.032], [0.050, -0.010], [0.046, 0.012], [0.033, 0.034], [0.018, 0.052], [0.008, 0.068], [0.0001, 0.080]], null, 0, 0, 0, { seg: 20, paint: (x, y) => c.clone().lerp(top, Math.min(1, Math.max(0, (y + 0.03) / 0.08))) });
      for (const a of [-1.45, -0.35, 1.45]) { const x = Math.sin(a), z = -Math.cos(a); s.ball(x * 0.042, 0.010, z * 0.042, 0.011, 0.015, 0.006, light, { seg: 8, ry: -a }); }
      const mesh = s.mesh(); mesh.name = 'paint for me'; return mesh;
    }
    function shed() { const d = trip && trip.drop; if (d) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); trip.drop = null; } }
    function inMouth(m) {
      if (!trip.drop) trip.drop = { mesh: made(trip.colors[0]), how: 'mouth', t: 0 }; const d = trip.drop, at = m.body.anchor('mouth');
      if (d.how !== 'mouth') return; if (d.mesh.parent !== at) { at.add(d.mesh); d.mesh.position.set(0, -0.085, 0.004); d.mesh.rotation.set(0, 0, 0); } d.t += dt1; d.mesh.scale.setScalar(Math.max(0.001, BIG * smooth(d.t / 0.2))); d.mesh.rotation.z = 0.12 * Math.sin(clock * 9) * Math.min(1, m.v); d.mesh.visible = true;
    }
    let dt1 = 0; const V = new THREE.Vector3();
    // Out of its mouth onto the ground, and from there, a hop, to my right hand.
    function free3(d) { d.mesh.getWorldPosition(V); world.scene.add(d.mesh); d.mesh.position.copy(V); d.mesh.rotation.set(0, 0, 0); d.mesh.scale.setScalar(BIG); }
    function falls(m) {
      const d = trip.drop, f = forward(m.yaw); free3(d);
      Object.assign(d, { how: 'falls', t: 0, from: V.clone(), at: { x: m.x + f.x * 0.33, y: 0.052 * BIG, z: m.z + f.z * 0.33 } });
    }
    const flying = [];                                 // drops on their way to me: they are no longer the cat's business
    function fly(dt) {
      for (const d of [...flying]) {
        d.t += dt; const k = Math.min(1, d.t / FLIES), side = forward(me.yaw - Math.PI / 2), to = { x: me.x + side.x * 0.17, y: 0.42, z: me.z + side.z * 0.17 };
        d.mesh.position.set(lerp(d.at.x, to.x, k), lerp(d.at.y, to.y, k) + 0.30 * Math.sin(Math.PI * k), lerp(d.at.z, to.z, k)); d.mesh.scale.setScalar(BIG * (1 - 0.65 * smooth((k - 0.55) / 0.45)));
        if (k >= 1) { flying.splice(flying.indexOf(d), 1); d.mesh.removeFromParent(); d.mesh.geometry.dispose(); }
      }
    }

    // ---------- it brings paint ----------
    // Somewhere near where I do not see it; where everything is in sight, just a little way off.
    function aside(m) {
      let best = null, least = Infinity;
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4, r = 3.6 + (i % 6) * 0.5, q = { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r }; if (!mates().stands(q.x, q.z) || world.doors.some(d => dist(d, q) < 1)) continue;
        const bad = (mates().unseen(q) ? 0 : 4) + dist(q, m) * 0.5 + (feet().clear(m, q) ? 0 : 2.5); if (bad < least) { least = bad; best = q; }
      }
      return best;
    }
    function go(m) {
      const to = aside(m); if (!to) { since -= 1; return; } since = 0; const t = trip = { colors: [PAINT[turn++ % PAINT.length]], has: false, lays: null, drop: null };
      voice(m, 'chirp'); plan(m, [{ go: to, pace: DASH }, { rest: 'stand', for: 0.25 }, { run: () => { if (trip === t) t.has = true; } }]);
    }
    // To the left or the right of me as the camera sees it, so that neither of us covers what it has in its mouth; not under the buttons there.
    function side(m, was) {
      const cam = world.camera.position, f = forward(heading(cam.x, cam.z, me.x, me.z)), l = runs() ? AHEAD : 0, at = { x: me.x + (me.vx || 0) * l, z: me.z + (me.vz || 0) * l }; let best = null, least = Infinity;
      for (const s of [1, -1]) for (const [r, a] of [[0.80, 0.05], [0.66, 0.35]]) {
        const q = { x: at.x - f.z * r * s + f.x * a, z: at.z + f.x * r * s + f.z * a, s }, bad = dist(m, q) * 0.3 + (s === was ? -0.8 : 0) + (r < 0.7 ? 0.3 : 0) + (mates().stands(q.x, q.z) ? 0 : 6) + (feet().veiled(q) ? 2 : 0); if (bad < least) { least = bad; best = q; }
      }
      return best;
    }
    const runs = () => Math.hypot(me.vx || 0, me.vz || 0) > 0.5;
    // To where I am just now, again and again, for I am running about.
    const after = m => ({ each: (dt, s) => {
      if (s.to && (dist(m, s.to) < 0.2 || (dist(m, me) < HERE && (s.t > 5 || runs())))) { m.path = null; m.v = 0; m.body.rest('stand'); return true; }
      if ((s.next = (s.next || 0) - dt) <= 0 || !m.path) { s.next = 0.15; s.to = side(m, s.to && s.to.s); feet().aim(m, world.settle(s.to.x, s.to.z, 0.16), runs() ? HASTE : HOME); } feet().walk(m, dt); return s.t > 14;
    } });
    function home(m) {
      const t = trip, eye = () => ({ x: me.x, y: 0.62, z: me.z });
      plan(m, [after(m), { run: () => { if (dist(m, me) < HERE + 0.6 && trip === t && t.drop && !full(game)) { if (runs()) { throws(m); return; } m.steps.push({ turn: () => heading(m.x, m.z, me.x, me.z) }); m.body.brings = 'none'; m.steps.push({ play: 'bring', at: eye, on: () => { t.lays = 0; } }); } } }]);
    }
    function throws(m) { const d = trip.drop; free3(d); d.at = { x: d.mesh.position.x, y: d.mesh.position.y, z: d.mesh.position.z }; gives(m); done(); }
    function done() { shed(); trip = null; }
    function lays(m, dt) {
      const t = trip, d = t.drop; t.lays += dt;
      if (d && d.how === 'mouth' && t.lays >= LAID) falls(m);
      if (d && d.how === 'falls') { d.t += dt; const k = Math.min(1, d.t / FALLS), flat = 1 - 0.25 * Math.sin(Math.PI * Math.min(1, Math.max(0, d.t - FALLS) / 0.12)); d.mesh.position.set(lerp(d.from.x, d.at.x, k), lerp(d.from.y, d.at.y, k * k), lerp(d.from.z, d.at.z, k)); d.mesh.scale.set(2 - flat, flat, 2 - flat).multiplyScalar(BIG); if (d.t > FALLS + 0.12 && !t.given) gives(m); }
      if (t.lays >= UP && t.given) { halt(m); done(); }
    }
    function gives(m) {
      const t = trip, d = t.drop; t.given = true; count.gives++; t.drop = null; if (reduced) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); } else { d.t = 0; flying.push(d); }
      if (play.give) play.give(C.load, t.colors.slice()); m.body.mood('proud');
    }
    function brings(m, dt, g) {
      if (trip && trip.lays != null) { if (going(m)) { if (!trip.given) inMouth(m); lays(m, dt); return; } if (trip.given) { done(); return; } trip.lays = null; if (trip.drop && trip.drop.how !== 'mouth') shed(); m.body.brings = null; }      // (called away in the middle of it: it has it still)
      const s = every(tricks(m)); if (!s && !trip) return; if (g.phase !== 'play') return;
      if (!(trip && trip.has && full(g))) since += dt;
      if (!trip) { if (since >= s && free(m) && !going(m)) go(m); return; }
      if (trip.has) inMouth(m); if (going(m) || !free(m)) return;
      if (!trip.has) { trip.has = true; return; }        // (it did not get there, or we have been indoors: it has found some all the same)
      if (!full(g)) home(m);
    }

    // ---------- it looks out ----------
    function warns(m, id, g) {
      if (dist(m, me) > SEES || clock - (warned.has(id) ? warned.get(id) : -99) < ANEW) return; warned.set(id, clock); count.looks++; if (play.warn) play.warn(id);
      const who = () => { const p = (g.players || []).find(q => q.id === id); return p ? { x: p.x, y: 0.7, z: p.z } : { x: me.x, y: 0.7, z: me.z }; };
      if (m.body.state === 'bring') return; m.body.mood('surprised'); voice(m, 'meow'); if (going(m) || !free(m) || (trip && trip.has && !full(g)) || clock - turned < TURNS) return;
      turned = clock; plan(m, [{ turn: () => heading(m.x, m.z, who().x, who().z) }, { rest: 'stand', for: 0.9, look: who }]);
    }

    // ---------- a shot beside it ----------
    function shot(m, e) {
      if (!e.to || dist(m, e.to) > WET || clock - wetted < SHY || going(m) || !free(m)) return; wetted = clock; if (Math.random() < 0.35) return;
      const a = heading(e.to.x, e.to.z, m.x, m.z); for (const by of [0, 0.7, -0.7, 1.4, -1.4]) {
        const f = forward(a + by), q = { x: m.x + f.x * 0.6, z: m.z + f.z * 0.6 }; if (!mates().stands(q.x, q.z) || dist(q, me) < 0.45) continue;
        count.dodges++; plan(m, [{ go: q, pace: 3.2 }, ...(Math.random() < 0.5 ? [{ play: 'shake' }] : [{ rest: 'stand', for: 0.3 }])]); return;
      }
    }

    // ---------- a round ----------
    function rest() {
      const m = mine(); if (m && ours) halt(m); ours = null; done(); for (const d of flying.splice(0)) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); }
      if (game && mates().free) { mates().free('water'); if (m) m.whim = Math.max(m.whim, 6); } game = null;
    }
    return {
      begin(g) {
        rest(); const r = W.rules(h.settings || {}); able = r.cat !== false; tank = r.tank; game = g || null; since = 0; clock = 0; turned = wetted = -99; warned.clear(); seen = new WeakSet(); Object.assign(count, { looks: 0, dodges: 0, gives: 0 });
      },
      update(dt, g = game) {
        if (!game || !able) return; if (g && g !== game) game = g; if (!feet()) return; if (game.phase === 'over') { rest(); return; } dt = dt1 = Math.min(0.1, Math.max(0, dt || 0)); clock += dt; if (flying.length) fly(dt);
        // (What has happened is taken note of in any case, so that it does not come up again later.)
        const m = mine(), news = (game.events || []).filter(e => e && !seen.has(e)); for (const e of news) seen.add(e);
        if (!m || !yard()) { if (m && !(h.moving && h.moving())) hold(m); if (trip) { shed(); if (trip.given) done(); else { trip.has = true; trip.lays = null; } } ours = null; return; }
        if (!hold(m)) { if (trip && trip.drop && trip.drop.how === 'mouth') trip.drop.mesh.visible = !m.nest; return; }
        if (game.phase === 'play') for (const e of news) { if (e.type === 'near') warns(m, e.id, game); else if (e.type === 'shot') shot(m, e); }
        brings(m, dt, game);
      },
      end: rest,
      get state() { const m = game && able && feet() && mine(), s = m ? every(tricks(m)) : 0; return s ? { n: C.load, in: trip ? 0 : Math.max(0, s - since) } : null; },
      get debug() { return { trip: trip && { has: trip.has, lays: trip.lays, given: !!trip.given, how: trip.drop && trip.drop.how }, since, ours: !!ours && ours.length, flying: flying.length, ...count, soon() { since = 1e3; } }; },
    };
  }
  H.waterCat = { create, every };
})(window.Hall);
