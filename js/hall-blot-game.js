// Hall.blotGame — the rules of the tiny blots (2027-01-02). The agreement is js/hall-blot-plan.js (main session): what update(), the events and the rest of it are is said there.
// Needs hall-core.js, hall-water-plan.js, hall-blot-plan.js. No THREE, no DOM, no clock of its own: the same numbers in, the same game out (js/hall-blots.js runs it).
//
// Hall.blotGame.create({ rules, land, zone, rng, done }) -> game       land: Hall.gardenLand.catLand(zone) · done: a Set of the ids I have already caught, kept by whoever calls
//   game.update(dt, me, ms)        ms: the time now (Date.now()), by which they come and go · game.stay(kind): one that is there for me to try it out with
//
// TWO WAYS OF GOING ABOUT. 'shared': from its seed and its age alone, hop after hop, so that everybody sees it in the same place. As soon as it has to do with me (I have come near with a pistol, or hit it) it is
// 'mine': from where it is just now it goes its own way on my screen, runs from me while I am near, and stays a little longer than it would have. Nobody else knows of it.
// They only ever hop where cats may walk (land.clear): never into a bed, a yard or a house.
"use strict";
(function (H) {
  const B = H.blotPlan, W = H.waterPlan; if (!B || !W) return;
  const { TAU, clamp, smooth, turnTo, heading, forward } = H.util, { KINDS, RISE, GLAD } = B, HEX = /^#[0-9a-f]{6}$/i;
  const LONGER = 40, REACH = 1.05, FRESH = 1.2;            // s one that is being chased stays beyond its time · m from where a shot comes down it is hit · s: it has just come if it is no older
  H.blotGame = { create };

  function create({ rules, land, zone, rng, done = new Set() }) {
    let blots = [], events = [], queue = [], clock = 0, time = 0, gap = 0, dodge = 0; const flying = [], tank = [];
    const me = { id: 'me', folk: false, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, here: false, shots: 0, slow: 0, colors: [] };
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), fly = d => W.FLY.base + W.FLY.per * d, between = (r, [a, b]) => a + (b - a) * r(), pick = l => l[Math.floor(rng() * l.length)];
    const clear = (a, b) => { const d = far(a, b) || 1, k = 0.25 / d; return land.clear(a, { x: b.x + (b.x - a.x) * k, z: b.z + (b.z - a.z) * k }); };
    const spots = land.spots.filter(q => !q.seat && (q.kind === 'grass' || q.kind === 'path'));

    // ==================== where it goes ====================
    // The next hop from p: somewhere ahead of `way` it can get to. null: nowhere (then it hops on the spot).
    function hop(p, way, kind, r, wide) { for (let i = 0; i < 9; i++) { const a = way + (r() - 0.5) * (wide + i * 0.6), d = kind.leap * (0.65 + 0.35 * r()), q = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; if (clear(p, q)) return { ...q, a }; } return null; }
    // All of it from the seed: legs { t, rest, from, to }: it rests from t on, then is in the air.
    function trail(one) {
      const r = H.util.rng(one.seed), kind = KINDS[one.kind], legs = []; let p = spots.length ? spots[Math.floor(r() * spots.length)] : { x: 0, z: 0 }, a = r() * TAU, t = 0; const end = (one.till - one.from) / 1000;
      while (t < end) { const rest = between(r, kind.rest), q = hop(p, a, kind, r, 1.6) || { x: p.x, z: p.z, a: a + 2 }; legs.push({ t, rest, from: p, to: q, a: q.a }); p = q; a = q.a; t += rest + kind.air; }
      return legs;
    }
    const arc = (b, k) => { const g = b.leg, kind = b.k; b.x = g.from.x + (g.to.x - g.from.x) * k; b.z = g.from.z + (g.to.z - g.from.z) * k; b.hop = k; b.y = kind.high * 4 * k * (1 - k); };
    function sit(b) { b.hop = null; b.y = 0; b.x = b.leg.from.x; b.z = b.leg.from.z; }
    const turning = (b, a, dt) => { b.yaw += clamp(turnTo(a, b.yaw), -dt * 9, dt * 9); };
    // (yaw: 0 looks toward -z, as everybody here; a hop's way is measured from +z)
    const facing = a => a + Math.PI;
    function shape(b, dt) {
      const e = b.hop === null ? 0 : Math.abs(1 - 2 * b.hop), rest = b.hop === null ? b.left : 9; b.landed += dt;
      b.squash = b.hop !== null ? 0.55 * e : clamp(-0.8 * Math.exp(-b.landed * 7) * Math.cos(b.landed * 15) - (rest < 0.25 ? 0.5 * smooth(1 - rest / 0.25) : 0) + 0.05 * Math.sin(clock * 3 + b.seed % 7), -1, 1);
    }
    function shared(b, dt) {
      const age = (time - b.one.from) / 1000; while (b.n < b.legs.length - 1 && age >= b.legs[b.n + 1].t) { b.n++; landed(b); } const g = b.leg = b.legs[b.n], k = (age - g.t - g.rest) / b.k.air;
      b.left = g.t + g.rest - age; if (k >= 0) arc(b, clamp(k, 0, 1)); else sit(b); turning(b, b.left < 0.5 ? facing(g.a) : b.yaw, dt);
    }
    function landed(b) { b.landed = 0; queue.push({ type: 'land', id: b.id, x: b.x, z: b.z }); }
    function own(b) { if (b.own) return; b.own = true; b.till = Math.max(b.till, Math.min(time + LONGER * 1000, b.one.till + LONGER * 1000)); b.left = b.hop === null ? Math.max(0.1, Math.min(b.left, 0.6)) : 0; b.up = b.hop === null ? 0 : b.hop * b.k.air; }
    function free(b, dt) {
      const d = far(me, b), scared = me.here && armed && d < b.k.flee + (b.hits ? 1.5 : 0); b.fright = clamp(b.fright + (scared ? dt * 4 : -dt * 1.5), 0, 1);
      if (b.hop !== null) { b.up += dt; const k = b.up / b.k.air; if (k < 1) { arc(b, k); return; } b.leg = { from: { x: b.leg.to.x, z: b.leg.to.z } }; sit(b); landed(b); b.left = between(rng, b.k.rest) * (scared ? 0.45 : 1); return; }
      if (!b.leg.from) b.leg = { from: { x: b.x, z: b.z } }; b.left -= dt; if (scared && b.left > 0.5) b.left = 0.5; const away = Math.atan2(b.x - me.x, b.z - me.z);
      turning(b, b.left < 0.35 && scared ? away + Math.PI : scared ? heading(b.x, b.z, me.x, me.z) : b.yaw, dt); if (b.left > 0) { sit(b); return; }
      const from = { x: b.x, z: b.z }, to = hop(from, scared ? away : b.yaw + Math.PI, b.k, rng, scared ? 1.1 : 2) || (scared ? hop(from, away + Math.PI / 2, b.k, rng, 1) || hop(from, away - Math.PI / 2, b.k, rng, 1) : null) || { ...from, a: b.yaw + Math.PI }; b.leg = { from, to }; b.up = 0; b.yaw = facing(to.a); b.hop = 0;
    }
    // All its colours back: it hops for joy where it is, turns round once, and goes into the grass.
    function glad(b, dt) { b.joy += dt; const k = (b.joy / 0.52) % 1; if (b.joy < GLAD) { const was = b.hop; b.hop = k; b.y = 0.34 * 4 * k * (1 - k); if (was !== null && k < was) landed(b); b.yaw += dt * TAU / GLAD; } else { b.hop = null; b.y = 0; } b.fright = 0; }

    // ==================== who is there ====================
    let armed = false, kept = null;
    function add(one, late) {
      const k = KINDS[one.kind], legs = trail(one), age = (time - one.from) / 1000; let n = 0; while (n < legs.length - 1 && age >= legs[n + 1].t) n++;
      const b = { one, k, legs, n, leg: legs[n], own: false, left: 1, up: 0, landed: 9, joy: 0, hits: 0, till: one.till, id: one.id, kind: one.kind, seed: one.seed, x: 0, y: 0, z: 0, yaw: facing(legs[n].a), hop: null, squash: 0, size: late ? 1 : 0, fright: 0, cover: 0, colors: ['#8a8698', '#b3b0bd'], state: 'here' };
      shared(b, 0); blots.push(b); if (!late) queue.push({ type: 'rise', id: b.id, x: b.x, z: b.z });
    }
    function census(dt) {
      for (const one of kept ? [kept] : B.now(zone, time, rules)) if (!done.has(one.id) && !blots.some(b => b.id === one.id)) { const late = time - one.from > FRESH * 1000; if (one.till - time > RISE * 1000) add(one, late); }
      for (const b of [...blots]) {
        const going = b.state === 'glad' ? b.joy >= GLAD : time > b.till - RISE * 1000; if (going && !b.going) { b.going = true; queue.push({ type: 'sink', id: b.id, x: b.x, z: b.z }); }
        b.size = clamp(b.size + (going ? -dt : dt) / RISE, 0, 1); if (going && b.size <= 0) blots.splice(blots.indexOf(b), 1);
      }
    }
    const there = b => b.state === 'here' && !b.going && b.size > 0.5;

    // ==================== paint and shots ====================
    function add2(n, colors) { const l = (Array.isArray(colors) ? colors : []).filter(c => HEX.test(c)).slice(0, 5), from = l.length ? l : [pick(W.TEAM)], got = clamp(Math.floor(n) || 0, 0, rules.tank - tank.length); for (let i = 0; i < got; i++) { const c = from[i % from.length]; tank.push([c, ...from.filter(k => k !== c)]); } show(); if (got) queue.push({ type: 'filled', by: 'me' }); return got; }
    function show() { me.shots = tank.length; me.colors = tank.map(l => l[0]); }
    // Where it will be in t seconds: on a hop that has begun that is sure.
    function ahead(b, t) { if (b.hop === null || !b.leg.to) return b; const k = Math.min(1, b.hop + t / b.k.air); return { x: b.leg.from.x + (b.leg.to.x - b.leg.from.x) * k, y: b.k.high * 4 * k * (1 - k), z: b.leg.from.z + (b.leg.to.z - b.leg.from.z) * k }; }
    function aim() {
      if (!armed || !me.here) return null; let best = null, low = 1e9;
      for (const b of blots) { if (!there(b)) continue; const d = far(me, b); if (d > W.AIM.range) continue; const past = d < 0.5 ? 0 : Math.abs(turnTo(heading(me.x, me.z, b.x, b.z), me.yaw)), score = past * 2.2 + d * 0.12; if (past <= W.AIM.angle && score < low) { low = score; best = b; } }
      if (!best) return null; const q = ahead(best, fly(far(me, best))); return { id: best.id, x: q.x, y: (q.y || 0) + best.k.size * 1.1, z: q.z };
    }
    function fire() {
      if (!armed || !me.here || gap > 0) return false; if (!tank.length) { queue.push({ type: 'empty', by: 'me' }); return false; }
      const a = aim(), f = forward(me.yaw), to = a || { x: me.x + f.x * W.AIM.blank, y: 0.05, z: me.z + f.z * W.AIM.blank }, d = Math.max(0.01, far(me, to)), t = fly(d), colors = tank.shift(); gap = W.GAP; show();
      flying.push({ x: to.x, y: to.y, z: to.z, t, colors, on: a ? a.id : null, dx: (to.x - me.x) / d, dz: (to.z - me.z) / d }); queue.push({ type: 'shot', by: 'me', from: { x: me.x, z: me.z }, to: { x: to.x, y: to.y, z: to.z }, t, color: colors[0], for: a ? a.id : null }); return true;
    }
    function lands(s) {
      let b = null, low = REACH; for (const q of blots) { if (!there(q)) continue; const d = far(q, s) - (q.id === s.on ? 0.35 : 0); if (d < low) { low = d; b = q; } }
      if (!b) { queue.push({ type: 'miss', by: 'me', x: s.x, z: s.z, color: s.colors[0] }); for (const q of blots) if (there(q) && q.own && far(q, s) < 1.8) q.left = Math.min(q.left, 0.15); return; }
      own(b); b.hits++; b.cover = Math.min(1, b.hits / b.k.need); b.colors = [s.colors[0], s.colors[1] || (b.hits > 1 ? b.colors[0] : s.colors[0])]; b.fright = 1; b.left = Math.min(b.left, 0.22); queue.push({ type: 'hit', by: 'me', on: b.id, x: b.x, y: b.y + b.k.size, z: b.z, dx: s.dx, dz: s.dz, color: s.colors[0], colors: s.colors.slice() });
      if (b.hits < b.k.need) return; b.state = 'glad'; b.hop = null; b.y = 0; done.add(b.id); queue.push({ type: 'glad', id: b.id, kind: b.kind, zone, lane: b.one.lane, turn: b.one.turn, x: b.x, y: b.y, z: b.z, colors: b.colors.slice() }); if (kept && kept.id === b.id) kept = null;
    }

    add2(rules.tank, W.TEAM); queue.length = 0;
    return {
      get blots() { return blots; }, get events() { return events; }, players: [me], rules, zone, aim, fire, give: (n, colors) => add2(n, colors), fill: (colors, n = rules.shots) => add2(n, colors),
      get armed() { return armed; }, set armed(v) { armed = !!v; }, get full() { return tank.length >= rules.tank; }, load(l) { tank.length = 0; for (const c of l.slice(0, rules.tank)) tank.push([c]); show(); },
      get near() { let best = null, d = 1e9; for (const b of blots) if (there(b)) { const k = far(me, b); if (k < d) { d = k; best = b; } } return best && { id: best.id, x: best.x, y: best.y, z: best.z, d }; },
      update(dt, my, ms) {
        events = queue; queue = []; clock += dt; gap = Math.max(0, gap - dt); time = ms; Object.assign(me, my); census(dt);
        for (const b of blots) { if (b.state === 'glad') glad(b, dt); else { if (!b.own && armed && me.here && far(me, b) < b.k.flee + 0.6) own(b); if (b.own) free(b, dt); else shared(b, dt); } shape(b, dt); }
        for (const s of [...flying]) if ((s.t -= dt) <= 0) { flying.splice(flying.indexOf(s), 1); lands(s); } events.push(...queue); queue = [];
      },
      // For trying it out: one of this kind comes up before me and stays.
      stay(kind, x, z) { const lane = 4, turn = B.turnAt(lane, time); kept = { id: `${lane}:${turn}`, zone, lane, turn, kind, seed: 7, from: time - 2000, till: time + 36e5 }; done.delete(kept.id); add(kept, true); const b = blots[blots.length - 1]; b.own = true; b.x = x; b.z = z; b.leg = { from: { x, z } }; b.left = 2; b.hop = null; },
    };
  }
})(window.Hall);
