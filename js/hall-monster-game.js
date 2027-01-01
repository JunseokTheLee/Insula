// Hall.monsterGame — the fight with the blot that eats colours, as I see it (js/hall-monster-plan.js, part B: read that first).
// The time and what the database says of it, where the monster is, its ink, the small blots, my pistol and its helped aim, the village's
// people who come along, and what other members have shot. No THREE, no DOM, no clock of its own, no Math.random: whoever has made it
// tells it how much time has passed. Needs hall-core.js (H.util), hall-water-plan.js, hall-monster-plan.js. Under node: as js/hall-water-game.js
// says, with the files core, garden-plan, village-plan, commons-plan, garden-land, water-plan, monster-plan, monster-game.
//
// create({ rules, land, rng, event, palettes, hall }) -> game. What the plan does not say of it:
//      event.mine          hits of mine the database knows of already (I have opened the page anew): game.mine goes on from there. May be missing
//      hall                the ground plan of the first main room (Hall.world.plan), for an appearance in the garden; without it, it is not to be hit any more once it is in there
//      palettes            [[colour, …], …] of artworks, for what the helpers have in their pistols; a few are in here
//      game.sync(event, told) -> bool      told: the `mine` that was sent along with this very question; without it event.mine, without that a guess. false: no answer, or about another one
//      game.due            an answer would settle it now (all hits done, or the time is over): ask at once, not only after TELL seconds. Also now and then when it has ended without one and hits of mine are still to be told: only now and then, for a mere question may be what gets an answer
//      game.sure           won or lost is the database's word. If it does not answer, the fight ends by itself after a while (PATIENCE, GRACE) and this is false; should the
//                          database then say 'here' after all, the phase is 'here' again, with another { type: 'come' }
//      game.works          the pictures I have used, for the card at the end · game.result() -> { how, mine, fired, fighters, works }
//      game.players        doing: 'chase' | 'dodge' | 'fill' (at an easel, or on the way) | 'idle' | 'off' (going home) | 'gone' | 'follow' (after it, to the hall's door). Helpers who are not needed any more stay in the list with here: false
//      monster.squash      -1 flat on the ground, 0 as it is, 1 stretched upward · mood 'throw': from WIND seconds before it lets go of its ink, so that one sees it coming
//      { type: 'room', room }   what was in the air is gone; my paint, my hits and the helpers stay, who come through the door one by one. Should an answer set the clock back just then, it may come twice: take what it says, do not count
//      game.fill(work, …)       in the hall with the picture I stand before; the same one as often as one likes, as at an easel
//      { type: 'hit', by, … }   by: 'me', a helper's key, or the id of another member; only mine count (game.mine). Theirs come with the database's answer
//
// An appearance that is over when this is made: the phase says so from the start, and there is no event for it.
"use strict";
(function (H) {
  const M = H.monsterPlan, P = H.waterPlan; if (!M || !P) return;
  const { TAU, clamp, turnTo, forward, heading, smooth } = H.util, { R, TALL, LEAP, INK, MINION } = M;
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), fly = d => P.FLY.base + P.FLY.per * d;
  const STEP = 1 / 30, NAP = 1;             // a frame is taken in steps no longer than this · longer than that I have been away: what was in between is left out
  const PATIENCE = 12, GRACE = 5;           // no word from the database: after all its hits, after the time is over
  const LATE = 2.5;                         // s by which an answer may be wrong about the time
  const AGAIN = 16;                         // s between two times that hits are told after an end without an answer
  const LAG = 0.6;                          // about what an answer takes, when nobody says what was told
  const WIND = 0.5, REACH = R * 0.6;        // it leans back before it throws · one aims at its near side, not at its middle
  const WALL = 0.8, DRIP = 0.25;            // m: ink comes down so far from the walls and easels of the hall at least, paint that has missed so far
  const SLACK = 1.28, KEEP = 15;            // how generously a hit is a hit · so many shots wait to be told to the others
  const BACK = 14;                          // seconds till a small blot comes again
  const ABOUT = [0, -0.2, 0.2, -0.45, 0.45, -0.7, 0.7, -1, 1];      // s by which somebody else's clock may be off
  const HEX = /^#[0-9a-f]{6}$/i;
  const PALETTES = [['#e86a5c', '#f4b860', '#3f7f93', '#f3e3c8'], ['#4f86c6', '#9ad1d4', '#f2c14e', '#e07a5f'], ['#7a9e4f', '#dfe38e', '#c95d4a', '#3e5c50'], ['#9a6fb0', '#f0a6ca', '#5a7fc0', '#f6d186'], ['#2a9d8f', '#e9c46a', '#e76f51', '#8ab17d']];
  // How the village's people do. They are company, not an army: what they hit is seen, but does not count.
  const FOLK = { speed: 2.8, wait: [0.5, 1.7], off: 0.75, dodge: 0.6, quick: [0.25, 0.6], ring: [3.3, 5.2] };
  const num = (v, lo, hi) => (typeof v === 'number' && v >= lo && v <= hi ? v : null);
  const cut = v => Math.round(v * 100) / 100;

  function create({ rules: usual, land: given, rng, event, palettes, hall }) {
    // How long it stays is what the database said when it came, not what this page's site options say by now.
    const came = event || {}, rules = { ...usual, total: num(came.total, 60, 3600) ?? usual.total, gather: num(came.gather, 0, 3600) ?? usual.gather };
    const pick = l => l[Math.min(l.length - 1, Math.floor(rng() * l.length))], between = (a, b) => a + (b - a) * rng(), bell = () => (rng() + rng() + rng() - 1.5) / 0.75;
    const art = (Array.isArray(palettes) ? palettes : []).map(tidy).filter(l => l.length), pictures = art.length ? art : PALETTES;
    const ev = event || {}, total = rules.total, gather = rules.gather, which = { village: 1, ...ev, seed: Number(ev.seed) || 1, total: undefined, gather: undefined }, legs = M.way(which, rules, hall), at = t => { if (t !== asked) { asked = t; found = M.at(legs, t); } return found; }; let asked = NaN, found = null;      // (many want to know it at the same moment)
    let queue = [], events = [];
    // The ground it is on: the village's, or the garden's and from some moment on the first main room's. room: that place's name; view: the one I am in myself. given: what one can walk on where it comes ashore.
    const grounds = new Map(), groundOf = (name, age) => { if (!grounds.has(name)) { const g = M.place(which, rules, age, hall) || M.place(which, rules, 0); grounds.set(name, { ...g, land: g.key !== 'hall' && given ? given : g }); } return grounds.get(name); };
    const roomAt = t => M.where(which, rules, t).room, { into } = M.times(which, rules), first = roomAt(0); groundOf(first, 0);

    // ==================== the time, and what the database says ====================
    // mono: what has passed since this was made; off: what has to be added to have the monster's age. Half of the way of an answer has been added to it already (js/hall-monster-data.js), so each of
    // them is a little too great or too small, by LATE at most: the middle one of the last few counts. One that says more than that is believed at once (I have slept), a good deal less only twice in a row.
    let mono = 0, age = num(ev.age, 0, 1e6) ?? 0, off = age, less = 0; const clocks = [off];
    let base = count(ev.hits) ?? 0, need = Math.max(1, count(ev.need) || M.need(1, rules.strength)), fighters = count(ev.fighters) ?? 0;
    let mine = count(ev.mine) ?? 0, told = mine, sure = false, waiting = 0, over = 0, phase = 'coming', stage = 1, last = false, said = null; const mines = [];
    const share = () => (base + Math.max(0, mine - told)) / need, full = () => share() >= 1 - 1e-9;
    let shown = Math.min(1, share());
    function count(v) { return Number.isInteger(v) && v >= 0 && v < 1e6 ? v : null; }

    function sync(e, sent) {
      if (!e || typeof e !== 'object' || (ev.id != null && e.id != null && e.id !== ev.id)) return false;
      const a = num(e.age, 0, 1e6), hits = count(e.hits), n = count(e.need), f = count(e.fighters);
      if (a !== null) { const o = a - mono; if (o > off + LATE) { off = o; less = 0; clocks.length = 0; clocks.push(o); } else if (o < off - 5) { if (++less >= 2) { off = o; less = 0; clocks.length = 0; clocks.push(o); } } else { less = 0; clocks.push(o); if (clocks.length > 5) clocks.shift(); off = [...clocks].sort((p, q) => p - q)[(clocks.length - 1) >> 1]; } }
      // What I have told is in their number from now on. Answers may overtake one another: nothing of it ever goes down.
      const known = count(sent) ?? count(e.mine); if (known !== null) { said = known; told = Math.max(told, Math.min(known, mine)); } else if (said === null && hits !== null && hits > base) told = Math.max(told, before());
      if (hits !== null) base = Math.max(base, hits); if (n) need = Math.max(need, n); if (f !== null) fighters = Math.max(fighters, f); if (e.mine > mine && count(e.mine) !== null) { mine = told = e.mine; }
      waiting = 0; over = 0;
      if (e.state === 'won' || e.state === 'lost') { if (!sure) { sure = true; if (phase !== e.state) finish(e.state); } }
      else if (e.state === 'here' && ended() && !sure && !full() && off + mono < total) { phase = 'here'; halt = Infinity; queue.push({ type: 'come' }); }
      return true;
    }
    // How many of mine had hit when this answer was given, as far as one can guess.
    function before() { let n = told; for (const q of mines) if (q.at <= mono - LAG) n = q.n; return n; }
    const ended = () => phase === 'won' || phase === 'lost';
    // Which ground that is now. What was in the air stays behind; the village's people come after it, one by one.
    let room = roomAt(age), view = room, pl = groundOf(room, age), called = age >= into;
    function move() {
      if (!called && first === 'garden' && !ended() && age >= into) { called = true; queue.push({ type: 'door' }); for (const p of folk) { const o = own.get(p); if (o.on && !o.leaving) { o.cross = 'go'; o.more = 14; o.easel = -1; o.dodge = o.path = null; o.soak = 0; } } }
      const to = roomAt(upto(age)); if (to === room) return; room = to; pl = groundOf(room, upto(age)); flying.length = inks.length = echo.length = 0; wind = kick = 0; victim = prey = null; queue.push({ type: 'room', room });
      folk.forEach((p, i) => { const o = own.get(p); if (p.room === room || o.leaving || o.cross === 'go' || p.doing === 'gone') return; o.on = false; o.cross = 'wait'; o.late = 0.4 + i * 1.1; o.easel = -1; o.dodge = o.path = null; });
    }
    let halt = Infinity, closed = 0;
    function finish(how) {
      const was = phase; phase = how; closed = mono; flying.length = inks.length = echo.length = 0; wind = 0; for (const b of small) b.on = false;
      const leg = now(); halt = leg && was !== 'coming' ? (leg.c ? (leg.room === 'hall' ? into + M.IN : leg.t + LEAP) : Math.max(Math.min(age, total), leg.t + LEAP)) + (first === 'garden' ? 1e-6 : 0) : Math.min(age, total);      // (in the door: back before it, or once more on into the hall; and surely down)
      queue.push({ type: how });
    }
    const now = () => { const q = at(age); return q && legs[q.k]; };

    // The bar follows what is known: up at once when it is I who has hit, up softly with the others' hits, and never with a jump backwards. A little too much simply waits till it is true.
    function bar(dt) {
      const to = phase === 'won' ? 1 : clamp(share(), 0, 1), d = to - shown;
      if (d > 0) shown = Math.min(to, shown + Math.max(d * (1 - Math.exp(-dt * 5)), dt * 0.02)); else if (d < 0) shown = Math.max(to, shown - dt * (d > -0.04 ? 0.004 : Math.max(0.02, -d * 0.2)));
    }

    // ==================== who is there ====================
    const own = new Map(), players = [], ids = new Map();
    function join(id, folk) {
      const p = { id, folk, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, room, shots: 0, slow: 0, shield: 0, safe: false, colors: [], doing: 'idle', get here() { const o = own.get(p); return o.on && p.room === view; } };
      own.set(p, { on: false, cross: null, tank: [], gap: 0, wait: between(0.5, 2), path: null, pathAt: 0, goal: null, mood: 0, side: rng() < 0.5 ? 1 : -1, ring: 4, dodge: null, easel: -1, soak: 0, more: 0, late: 0, leaving: false, held: 0, heldAt: null, turn: 0, down: 0 });
      players.push(p); ids.set(id, p); return p;
    }
    const up = p => own.get(p).on && p.room === room, me = join('me', false), mineOf = own.get(me),      // up: somebody is there where it is; here: where I am
       others = new Map();             // others: members I have heard of: { x, z, at, may }
    let armed = false, crew = Math.max(1, fighters);
    // The database counts whoever has hit it LEAST times; I am one from the moment I have a pistol, others from their first shot. One is always reckoned with, me most likely: else a helper would
    // have come only to go home again as soon as I take mine.
    function crowd() {
      let n = 0; for (const q of others.values()) if (mono - q.at < 30) n++;
      crew = Math.max(crew, fighters + (armed && told < M.LEAST ? 1 : 0), n + (armed || mine ? 1 : 0)); return crew;
    }
    const folk = P.WHO.slice(0, clamp(M.HELP - crowd(), 0, M.HELP)).map(k => join(k, true));

    // ---- paint ----
    function tidy(colors) { const out = []; for (const c of Array.isArray(colors) ? colors : []) if (typeof c === 'string' && HEX.test(c)) { out.push(c.toLowerCase()); if (out.length > 4) break; } return out; }
    function load(p, n, colors) {
      const o = own.get(p), l = tidy(colors), from = l.length ? l : [p.folk ? P.COLOR[p.id] || P.TEAM[1] : P.COLOR.me], add = clamp(Math.floor(n) || 0, 0, rules.tank - o.tank.length);
      for (let j = 0; j < add; j++) { const c = from[j % from.length]; o.tank.push([c, ...from.filter(k => k !== c)]); }
      show(p); return add;
    }
    function show(p) { const o = own.get(p); p.shots = o.tank.length; p.colors = o.tank.map(l => l[0]); }

    // ==================== the monster ====================
    const monster = { x: pl.SEA ? pl.SEA.x : pl.from[0], y: -1.2, z: pl.SEA ? pl.SEA.z : pl.from[1], yaw: Math.PI, r: R, hop: null, squash: 0, mood: 'coming', thin: 0, in: null };
    const small = Array.from({ length: MINION.n }, (_, i) => ({ id: 'm' + i, x: 0, y: 0, z: 0, r: MINION.r, on: false })), pops = small.map(() => ({ n: 0, back: 0, ring: MINION.ring }));
    let wind = 0, kick = 0, next = 2.6, victim = null, prey = null, landed = -2, high = 9, look = 0;
    const inks = [], flying = [], echo = [], outbox = [];
    const upto = t => Math.min(t, halt);                                               // (when it is over it comes down and stays where it is)
    function place(dt) {
      const q = at(upto(age));
      if (!q) {
        const k = smooth(clamp(age / gather, 0, 1)), w = 1 - k, { SEA, SHORE } = pl; monster.x = SEA.x + Math.sin(age * 0.31) * 1.6 * w; monster.z = SEA.z + (-SHORE - 1.5 - SEA.z) * k; monster.y = -1.2 + 0.6 * k;
        monster.yaw = Math.PI; monster.hop = null; monster.squash = 0.06 * Math.sin(age * 2); monster.mood = ended() ? 'gone' : 'coming'; high = 9; return;
      }
      const leg = legs[q.k], a = leg.a[2], b = leg.b[2]; monster.x = q.x; monster.y = q.y; monster.z = q.z; monster.hop = q.hop; monster.thin = q.thin; monster.in = q.in;
      high = q.hop === null ? 0 : Math.max(0, q.y - (a + (b - a) * q.hop));            // above the ground it is over
      if (q.thin >= 1) monster.yaw = q.yaw;        // (in the middle of the door: on the other side it looks into the room)
      const since = slips(leg) ? 9 : upto(age) - leg.t - LEAP, rest = restLeft(leg);
      if (q.hop !== null) { const w = turnTo(q.yaw, monster.yaw); monster.yaw += clamp(w * Math.min(1, dt * 9), -dt * 10, dt * 10); const e = Math.abs(1 - 2 * q.hop); monster.squash = q.hop < 0.1 ? -0.45 + 10 * q.hop * 0.93 : 0.6 * e; }
      else {
        // Before it hops it looks where it is going to: one can see that, and run there.
        const to = legs[q.k + 1], see = ended() ? gaze() : wind > 0 && victim ? victim : leg.c ? { x: leg.c[0], z: leg.c[1] } : to && rest < 0.7 ? { x: to.b[0], z: to.b[1] } : gaze(); if (see && far(see, monster) > 0.3) monster.yaw += clamp(turnTo(heading(monster.x, monster.z, see.x, see.z), monster.yaw), -dt * 4, dt * 4);
        let s = -0.85 * Math.exp(-since * 5) * Math.cos(since * 13) + 0.05 * Math.sin(age * 2.4); if (!ended() && rest < 0.35) s -= 0.45 * smooth(1 - rest / 0.35);
        if (wind > 0) s += 0.4 * smooth(1 - wind / WIND); else if (kick > 0) s -= 0.35 * kick / 0.3; monster.squash = clamp(s + (hiccups() ? 0.45 * Math.max(0, Math.sin(age * 9)) : 0), -1, 1);
      }
      monster.mood = ended() ? 'gone' : q.hop !== null ? 'hop' : wind > 0 || kick > 0 ? 'throw' : hiccups() ? 'hiccup' : 'rest';
      if (monster.yaw > 50 || monster.yaw < -50) monster.yaw = turnTo(monster.yaw, 0);
    }
    const slips = leg => leg.from < 0 && leg.to < 0, restLeft = leg => leg.t + (slips(leg) ? 0 : LEAP) + leg.rest - age;      // slips: the leg on which it comes out of the door, without a leap
    const hiccups = () => !ended() && phase === 'here' && (full() || (shown > 0.85 && age % 3.1 < 0.5));
    // It looks at people: now this one, now that one.
    function gaze() { if (look > 0 && (!prey || up(prey))) return prey; look = between(1.5, 3.5); const l = players.filter(p => up(p) && p.doing !== 'off' && far(p, monster) < 12); prey = l.length ? pick(l) : null; return prey; }

    const orbit = (i, t) => { const a = t * 0.55 + i * TAU / MINION.n; return { c: Math.cos(a), s: Math.sin(a), y: 0.42 * Math.abs(Math.sin(t * 4.4 + i * 1.9)) }; };
    // Small ones jump round it from the second stage on. Where they are follows from the age, but that they keep out of what stands there.
    function minions(dt) {
      const q = at(age), two = phase === 'here' && stage === 2 && q && q.in === null;
      small.forEach((b, i) => {
        const o = pops[i]; if (two && !b.on && (o.back -= dt) <= 0) { b.on = true; o.n = 0; }
        if (!two && b.on) { b.on = false; if (!q || q.in === null) queue.push({ type: 'pop', id: b.id, x: b.x, y: b.y + b.r, z: b.z }); } if (!b.on) return;
        const { c, s, y } = orbit(i, age), fits = ground(monster.x + c * MINION.ring, monster.z + s * MINION.ring); o.ring += ((fits ? MINION.ring : R + MINION.r) - o.ring) * Math.min(1, dt * 5);
        b.x = monster.x + c * o.ring; b.z = monster.z + s * o.ring; b.y = y;
      });
    }
    function popped(b) { const o = pops[small.indexOf(b)]; if (++o.n < MINION.pops) return; b.on = false; o.back = BACK; queue.push({ type: 'pop', id: b.id, x: b.x, y: b.y + b.r, z: b.z }); }

    // ---- its ink ----
    const aimed = p => up(p) && (p.folk ? p.doing !== 'off' : armed) && far(p, monster) <= INK.range && p.shield <= INK.t && pl.sight(monster, p);
    // Me, a helper, or a place where another member has just been: to them it is thrown on their own screen. So the more there are the less often it means me.
    function choose() {
      const l = players.filter(aimed).map(p => ({ p, w: p === victim ? 0.35 : p === me ? 1 / (1 + 0.5 * Math.max(0, mineOf.down - 1)) : 1 }));
      for (const q of others.values()) if (mono - q.at < 8 && q.room === room && far(q, monster) <= INK.range && pl.sight(monster, q)) l.push({ p: q, w: q === victim ? 0.35 : 1 });
      let n = rng() * l.reduce((a, q) => a + q.w, 0); for (const q of l) if ((n -= q.w) <= 0) return q.p; return l.length ? l[l.length - 1].p : null;
    }
    function throwing(dt) {
      kick = Math.max(0, kick - dt); look -= dt; const q = at(age); if (phase !== 'here' || !q || age >= total || q.in !== null) { wind = 0; return; } next -= dt;
      if (wind > 0) {
        if ((wind -= dt) > 0) return; wind = 0; kick = 0.3; next = INK.every[stage === 3 ? 1 : 0] * between(0.85, 1.15) - WIND; const v = victim; if (!v || (v.doing && !up(v))) return;
        const k = INK.t * between(0, 0.75), { x, z } = pl.floor(monster, { x: v.x + (v.vx || 0) * k + bell() * 0.12, z: v.z + (v.vz || 0) * k + bell() * 0.12 }, WALL), d = Math.hypot(x - monster.x, z - monster.z) || 1, ux = (x - monster.x) / d, uz = (z - monster.z) / d;
        const from = { x: monster.x + ux * R * 0.8, y: monster.y + TALL * 0.62, z: monster.z + uz * R * 0.8 }; inks.push({ x, z, t: INK.t, dx: ux, dz: uz }); queue.push({ type: 'ink', from, to: { x, z }, t: INK.t, for: v.id || null });
        for (const p of folk) notice(p, x, z, ux, uz); return;
      }
      if (next <= WIND && q.hop === null && !full() && restLeft(legs[q.k]) > WIND + 0.05) { const v = choose(); if (v) { victim = v; wind = WIND; } else next = WIND + 0.7; }
    }
    function drips(s) {
      let hit = false; for (const p of players) {
        if (!up(p) || p.shield > 0 || (p === me && !armed) || p.doing === 'off' || far(p, s) > INK.hit) continue;
        hit = true; p.slow = INK.slow; p.shield = INK.shield; if (p === me) mineOf.down++; else own.get(p).dodge = null; queue.push({ type: 'inked', on: p.id, x: p.x, z: p.z, dx: s.dx, dz: s.dz });
      }
      if (!hit) { queue.push({ type: 'splash', x: s.x, z: s.z }); mineOf.down = Math.max(0, mineOf.down - 0.34); }
    }

    // ==================== shooting ====================
    // Somewhere on its body: where on its skin, or null.
    function touches(s, slack) {
      for (const b of small) if (b.on && Math.hypot(s.x - b.x, s.y - b.y - b.r, s.z - b.z) < b.r + 0.3) return { on: b.id, b, x: s.x, y: s.y, z: s.z };
      const cy = monster.y + TALL / 2, x = (s.x - monster.x) / R, y = (s.y - cy) / (TALL / 2), z = (s.z - monster.z) / R, q = Math.hypot(x, y, z); if (q > slack) return null; const k = q > 0.05 ? 0.97 / q : 0;
      return { on: 'monster', x: monster.x + (k ? x * k : -s.dx * 0.97) * R, y: cy + y * k * TALL / 2, z: monster.z + (k ? z * k : -s.dz * 0.97) * R };
    }
    // Where I would hit now: it, or one of the small ones if I look at that rather. It is large: what counts is how far I look past it.
    function ahead(t, k) { const a = at(upto(age)), b = at(upto(age + t)); return a && b ? { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k } : null; }
    function near(x, z, p, r, y) { const d = far(p, { x, z }) || 1, k = Math.min(r, d * 0.5) / d; return { x: x + (p.x - x) * k, y, z: z + (p.z - z) * k }; }
    const open = () => { const q = phase === 'here' && age < total && at(age); return !!q && q.in === null && !q.thin; };
    function aim() {
      if (!armed || !up(me) || !open()) return null; let to = null, low = Infinity;
      for (const q of [monster, ...small]) {
        if (q !== monster && !q.on) continue; const big = q === monster, d0 = far(me, q), d = Math.max(0, d0 - (big ? REACH : 0)); if (d > P.AIM.range || !pl.sight(me, q)) continue;
        const past = d0 < 0.3 ? 0 : Math.max(0, Math.abs(turnTo(heading(me.x, me.z, q.x, q.z), me.yaw)) - Math.atan2(big ? R : q.r, d0)), score = past * 2.5 + d * 0.1 + (big ? 0 : 0.05); if (past <= P.AIM.angle && score < low) { low = score; to = q; }
      }
      if (!to) return null; if (to !== monster) { const i = small.indexOf(to), t = fly(far(me, to)), q = ahead(t, 1) || monster, o = orbit(i, age + t), r = pops[i].ring; return { id: to.id, x: q.x + o.c * r, y: o.y + to.r, z: q.z + o.s * r }; }      // (they are little and quick: where it will be by then)
      const q = ahead(fly(far(me, monster)), P.AIM.lead) || monster; return { id: 'monster', ...near(q.x, q.z, me, R * 0.8, q.y + TALL * 0.55) };
    }
    function shoot(p, { x: tx, y: ty, z: tz }, whom) {
      const to = { ...pl.floor(p, { x: tx, z: tz }, DRIP), y: ty };
      const o = own.get(p), colors = o.tank.shift(); show(p); o.gap = P.GAP; const d = Math.max(0.01, far(p, to)), t = fly(d);
      const s = { by: p.id, x: to.x, y: to.y, z: to.z, t, colors, dx: (to.x - p.x) / d, dz: (to.z - p.z) / d }; flying.push(s);
      queue.push({ type: 'shot', by: p.id, from: { x: p.x, z: p.z }, to: { x: to.x, y: to.y, z: to.z }, t, color: colors[0], for: whom });
      if (p === me) { outbox.push({ x: p.x, z: p.z, to: s, at: mono, color: colors[0] }); if (outbox.length > KEEP) outbox.shift(); if (!o.tank.length) queue.push({ type: 'empty', by: 'me' }); }
    }
    let fired = 0;
    function fire() {
      if (!armed || !up(me) || !open() || mineOf.gap > 0 || !mineOf.tank.length) return false; const a = aim(), f = forward(me.yaw); fired++;
      // Not always the same spot: the colours are to spread over it.
      if (a && a.id === 'monster') { const k = bell() * 0.5; shoot(me, { x: a.x - f.z * k, y: a.y + bell() * 0.45, z: a.z + f.x * k }, a.id); }
      else shoot(me, a || { x: me.x + f.x * P.AIM.blank, y: 0.05, z: me.z + f.z * P.AIM.blank }, a ? a.id : null);
      return true;
    }
    function lands(s) {
      const q = open() ? touches(s, SLACK) : null; if (!q) { queue.push({ type: 'miss', by: s.by, x: s.x, z: s.z, color: s.colors[0] }); return; }
      queue.push({ type: 'hit', by: s.by, on: q.on, x: q.x, y: q.y, z: q.z, dx: s.dx, dz: s.dz, color: s.colors[0], colors: s.colors.slice() });
      if (s.by === 'me') { mine++; mines.push({ at: mono, n: mine }); if (mines.length > 40) mines.shift(); } if (q.b) popped(q.b);
    }

    // ==================== the others ====================
    function say() {
      const out = outbox.filter(s => mono - s.at < 6).map(s => [cut(s.x), cut(s.z), cut(s.to.x), cut(s.to.y), cut(s.to.z), cut(mono - s.at), s.color]); outbox.length = 0; return out;
    }
    // Written by somebody else's browser. Their shots are seen here a little later, one after another as they were fired; whether one was on the monster is asked of the place it was
    // at then (the same for everybody), and if so it is led to where the monster is by now.
    function heard(id, shots) {
      if (typeof id !== 'string' || !id || id.length > 64 || id === 'me' || id === 'monster' || ids.has(id) || !Array.isArray(shots) || ended()) return false;
      let o = others.get(id); if (!o) { if (others.size >= 40) return false; others.set(id, o = { id, x: 0, z: 0, at: -99, may: KEEP + 2, seen: mono }); }
      o.may = Math.min(KEEP + 2, o.may + (mono - o.seen) / P.GAP * 1.3); o.seen = mono; const good = [], W = pl.W / 2, D = pl.D / 2;
      for (let i = 0; i < Math.min(shots.length, KEEP) && o.may >= 1; i++) {
        const s = shots[i]; if (!Array.isArray(s)) continue; const x = num(s[0], -W, W), z = num(s[1], -D, D), tx = num(s[2], -W - 9, W + 9), ty = num(s[3], -1, 7), tz = num(s[4], -D - 9, D + 9), ago = num(s[5], 0, 6);
        if (x === null || z === null || tx === null || ty === null || tz === null || ago === null || typeof s[6] !== 'string' || !HEX.test(s[6]) || Math.hypot(tx - x, tz - z) > P.AIM.range + R + 3 || roomAt(age - ago) !== room) continue;
        o.may--; good.push({ x, z, tx, ty, tz, ago, color: s[6].toLowerCase() });
      }
      if (!good.length) return false; const most = Math.max(...good.map(s => s.ago)); let newest = good[0]; for (const s of good) if (s.ago <= newest.ago) newest = s;
      o.x = newest.x; o.z = newest.z; o.at = mono; o.room = room;
      for (const s of good) {
        const t = age - s.ago + fly(Math.hypot(s.tx - s.x, s.tz - s.z)); let on = null, dx = 0, dy = 0, dz = 0;
        // (their clock and mine are not quite the same, and it was on its way for a moment: if it was on it about then, it was on it)
        for (const w of ABOUT) { const then = at(t + w); if (!then || then.in !== null) continue; const ex = s.tx - then.x, ey = s.ty - then.y, ez = s.tz - then.z, big = Math.hypot(ex / R, (ey - TALL / 2) / (TALL / 2), ez / R) < SLACK + 0.25; if (big || (!on && s.ty < 1 && Math.hypot(ex, ez) < MINION.ring + 0.9)) { on = big ? 'monster' : 'small'; dx = ex; dy = ey; dz = ez; } if (big) break; }
        if (echo.length < 60) echo.push({ id, s, on, dx, dy, dz, wait: most - s.ago });
      }
      return true;
    }
    function replay(e) {
      const { s } = e; let to = { ...pl.floor(s, { x: s.tx, z: s.tz }, DRIP), y: s.ty }, id = null;
      if (e.on === 'monster') { const q = ahead(fly(Math.max(2, Math.hypot(monster.x - s.x, monster.z - s.z) - R)), 1); if (q) { const k = Math.min(1, 1.1 / Math.hypot(e.dx / R, (e.dy - TALL / 2) / (TALL / 2), e.dz / R)) || 1; to = { x: q.x + e.dx * k, y: q.y + TALL / 2 + (e.dy - TALL / 2) * k, z: q.z + e.dz * k }; id = 'monster'; } }
      else if (e.on === 'small') { let low = 9; for (const b of small) if (b.on) { const d = Math.hypot(monster.x + e.dx - b.x, monster.z + e.dz - b.z); if (d < low) { low = d; id = b.id; to = { x: b.x, y: b.y + b.r, z: b.z }; } } }
      const d = Math.max(0.01, Math.hypot(to.x - s.x, to.z - s.z)), t = fly(d); flying.push({ by: e.id, ...to, t, colors: [s.color], dx: (to.x - s.x) / d, dz: (to.z - s.z) / d });
      queue.push({ type: 'shot', by: e.id, from: { x: s.x, z: s.z }, to, t, color: s.color, for: id });
    }

    // ==================== where one can be ====================
    // land.clear looks at what lies between two places; a step across somewhere is how to ask about the place itself. The easels are not in it.
    const ground = (x, z, g = pl) => g.land.clear({ x: x - 0.1, z }, { x: x + 0.1, z }), walks = (x, z, g = pl) => g.EASELS.every(e => Math.hypot(e.x - x, e.z - z) > e.r + 0.24) && ground(x, z, g), under = p => groundOf(p.room, age);
    // Whoever stands in the monster has to step aside. While it is coming down that grows with every hand's breadth, so that one is moved and not thrown.
    function solid(x, z, r = H.BODY_R) {
      if (phase !== 'here' || high >= 1 || monster.in !== null) return null; const reach = (R + r) * (1 - high), dx = x - monster.x, dz = z - monster.z, d = Math.hypot(dx, dz); if (d >= reach - 1e-6) return null;
      const a = d > 0.02 ? Math.atan2(dz, dx) : -monster.yaw, put = k => ({ x: monster.x + Math.cos(a + k) * (reach + 0.005), z: monster.z + Math.sin(a + k) * (reach + 0.005) });
      for (let k = 0; k <= 3.1; k += 0.26) for (const s of k ? [1, -1] : [1]) { const q = put(k * s); if (walks(q.x, q.z)) return q; } return put(0);
    }
    const beside = (p, q) => own.get(q).on && q.room === p.room, free = (x, z, but, r) => players.every(q => q === but || !beside(but, q) || Math.hypot(q.x - x, q.z - z) >= r);

    // ==================== the village's people ====================
    // They come in by the gate that leads to the garden, and go home that way; into the garden by the one to the village, into the hall by the garden's door, after it.
    const doors = new Map(), doorOf = g => {
      if (doors.has(g)) return doors.get(g); const t = g.key === 'village' ? H.village.site.GATES.next : g.key === 'garden' ? H.gardenPlan.GATES.back : g.gate, l = Math.hypot(g.from[0] - t.x, g.from[1] - t.z), ux = g.key === 'village' ? -1 : g.key === 'garden' ? 1 : (g.from[0] - t.x) / l, uz = g.key === 'hall' ? (g.from[1] - t.z) / l : 0;
      let to = { x: t.x + ux * 1.5, z: t.z + uz * 1.5 }; for (let d = 0.4; d < 6; d += 0.1) if (walks(t.x + ux * d, t.z + uz * d, g)) { to = { x: t.x + ux * d + ux * 0.2, z: t.z + uz * d + uz * 0.2 }; break; } doors.set(g, to); return to;
    };
    // Where it is, or will have come down in a moment: that is what one keeps away from.
    function centre() { const q = at(age), b = q ? legs[q.k].b : pl.STOPS[0]; return { x: b[0], z: b[1] }; }
    function setOut() {
      const c = phase === 'here' ? centre() : { x: 0, z: pl.key === 'garden' ? -8 : -5 }, turn = rng() * TAU, DOOR = doorOf(pl);
      const goal0 = (pl.key === 'hall' ? pl.EASELS.find(e => walks(e.stand.x, e.stand.z)) || { stand: DOOR } : pl.EASELS[0]).stand;
      folk.forEach((p, i) => {
        const o = own.get(p); if (age < 15) { o.late = 2 + i * 4 - age / 4; p.x = DOOR.x; p.z = DOOR.z; p.yaw = Math.PI / 2; load(p, rules.shots, pick(pictures)); return; }
        let at1 = null; for (let k = 0; k < 200 && !at1; k++) { const a = turn + i * TAU / Math.max(1, folk.length) + (k % 11 - 5) * 0.16, r = 3.6 + Math.floor(k / 11) * 0.3, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (walks(x, z) && free(x, z, p, 1) && pl.land.way({ x, z }, goal0)) at1 = { x, z }; }
        o.on = true; if (room === 'garden' && age >= into) { o.cross = 'go'; o.more = 14; } p.x = (at1 || DOOR).x; p.z = (at1 || DOOR).z; p.yaw = heading(p.x, p.z, c.x, c.z); load(p, rules.shots * Math.ceil(between(0.01, 3)), pick(pictures)); o.ring = between(...FOLK.ring);
      });
    }
    function notice(p, x, z, ux, uz) {
      const o = own.get(p); if (!up(p) || o.dodge || rng() > FOLK.dodge || Math.hypot(p.x + p.vx * 0.8 - x, p.z + p.vz * 0.8 - z) > INK.hit + 0.5) return;
      const s = (p.x - x) * -uz + (p.z - z) * ux >= 0 ? 1 : -1; o.dodge = { in: between(...FOLK.quick), t: 0.5, x: -uz * s, z: ux * s };
    }
    function toward(p, o, goal, dt) {
      const { land } = under(p); o.pathAt -= dt; if (!o.path || o.pathAt <= 0) { o.path = land.way(p, goal) || [{ x: goal.x, z: goal.z }]; o.pathAt = between(0.8, 1.3); }
      while (o.path.length > 1 && (far(p, o.path[0]) < 0.35 || (far(p, o.path[1]) < 3 && land.clear(p, o.path[1])))) o.path.shift();
      const q = o.path[0], d = far(p, q); return d < 0.05 ? { x: 0, z: 0 } : { x: (q.x - p.x) / d, z: (q.z - p.z) / d };
    }
    // An easel nobody stands at, near me, and not where the monster is about to sit.
    function easel(p, but) {
      const c = centre(); let to = -1, low = Infinity;
      pl.EASELS.forEach((e, i) => { const s = e.stand, d = far(p, s) + (i === but ? 30 : 0) + (phase === 'here' && far(c, s) < R + 1.2 ? 12 : 0) + (players.some(q => q !== p && up(q) && (far(q, s) < 1 || own.get(q).easel === i)) ? 20 : 0) + (walks(s.x, s.z) ? 0 : 99); if (d < low) { low = d; to = i; } }); return to;
    }
    function roam(p) { for (let k = 0; k < 40; k++) { const x = between(-6, 6), z = pl.key === 'garden' ? between(-13, -3) : between(-6, 2); if (walks(x, z) && Math.hypot(x - p.x, z - p.z) > 1.5 && free(x, z, p, 1.2) && pl.land.way(p, { x, z })) return { x, z }; } return { x: p.x, z: p.z }; }
    function live(p, i, dt) {
      const o = own.get(p), { land } = under(p); if (p.doing === 'gone') return; const DOOR = doorOf(under(p));
      if (o.cross === 'wait') { o.late -= dt; if (ended() || o.late > 0 || room !== 'hall' || age < into + M.IN) return; const to = doorOf(pl), was = p.room; p.room = room; if (!free(to.x, to.z, p, 0.8)) { p.room = was; return; } Object.assign(p, { x: to.x, z: to.z, vx: 0, vz: 0, yaw: heading(to.x, to.z, monster.x, monster.z), doing: 'chase' }); o.cross = null; o.on = true; o.path = null; return; }
      if (!o.on) { o.late -= dt; if (o.leaving) { p.doing = 'gone'; return; } if (o.late <= 0 && free(DOOR.x, DOOR.z, p, 0.8)) o.on = true; return; }
      let want = { x: 0, z: 0 }, speed = FOLK.speed, eye = null; const c = centre(), fight = open(), d = far(p, c);
      if (!o.leaving && i >= M.HELP - crew && !ended()) { o.leaving = true; o.path = null; o.dodge = null; o.easel = -1; p.doing = 'off'; queue.push({ type: 'off', id: p.id }); }
      if (o.cross === 'go' && !o.leaving && !ended()) {
        // After it, out of the garden: to the hall's door, and through.
        const g = under(p).gate, to = { x: g.x, z: g.z - 1.6 }; p.doing = 'follow'; speed = 3.3; want = toward(p, o, to, dt); if (far(p, to) < 0.7 || (o.more -= dt) < 0) { o.on = false; o.cross = 'wait'; o.late = 0.5 + i * 0.5; p.vx = p.vz = 0; return; }
      } else if (o.leaving) { speed *= 0.95; want = toward(p, o, DOOR, dt); if (far(p, DOOR) < 0.5) { o.on = false; p.vx = p.vz = 0; p.doing = 'gone'; return; } }
      else if (ended()) { speed = 0; p.doing = 'idle'; eye = monster; }
      else {
        if (o.easel < 0 && (!o.tank.length || (!fight && o.tank.length < rules.tank && o.mood <= 0))) { o.easel = easel(p, -1); o.more = Math.floor(between(0, 2.99)); o.soak = 0; o.path = null; }
        if (o.easel >= 0) {
          const e = pl.EASELS[o.easel], s = e.stand; p.doing = 'fill';
          if (far(p, s) > 0.3) { want = toward(p, o, s, dt); speed = 3.1; o.soak = 0; if (far(p, s) < 1.5 && players.some(q => q !== p && up(q) && far(q, s) < 0.7)) { o.easel = easel(p, o.easel); o.path = null; } else if (fight && far(c, s) < R + 0.5) { o.easel = easel(p, o.easel); o.path = null; } }
          else { eye = e; o.soak += dt / (rules.soak * 1.3); if (o.soak >= 1) { load(p, rules.shots, pick(pictures)); o.soak = 0; const was = o.easel; o.path = null; o.easel = o.more-- > 0 && o.tank.length < rules.tank ? easel(p, was) : -1; if (o.easel === was) o.easel = -1; o.mood = between(2, 6); } }
        } else if (fight) {
          p.doing = 'chase'; o.mood -= dt; if (o.mood <= 0) { o.mood = between(1, 2.6); o.ring = between(...FOLK.ring); if (rng() < 0.45) o.side = -o.side; }
          if (d > o.ring + 1.3 || !land.clear(p, near(c.x, c.z, p, R + 0.5, 0))) { want = toward(p, o, c, dt); if (d < 8) eye = monster; }
          else { o.path = null; const ux = (c.x - p.x) / (d || 1), uz = (c.z - p.z) / (d || 1), r = clamp((d - o.ring) * 0.9, -1, 1), s = o.side * 0.45; want = { x: ux * r - uz * s, z: uz * r + ux * s }; eye = monster; }
          o.wait -= dt; const b = small.find(k => k.on && far(p, k) < 4.5), to = b && o.side > 0 ? b : monster, k = far(p, to);
          if (o.wait <= 0 && o.gap <= 0 && monster.hop === null && k - REACH < P.AIM.range - 0.3 && Math.abs(turnTo(heading(p.x, p.z, to.x, to.z), p.yaw)) < 0.5) {
            const w = FOLK.off * (0.6 + k / 9), q = to === monster ? near(to.x, to.z, p, R * 0.8, to.y + TALL * 0.5) : { x: to.x, y: to.y + to.r, z: to.z };
            shoot(p, { x: q.x + bell() * w, y: clamp(q.y + bell() * w * 0.7, 0.05, 3), z: q.z + bell() * w }, to === monster ? 'monster' : to.id); o.wait = P.GAP + between(...FOLK.wait);
          }
        } else {
          p.doing = 'idle'; o.mood -= dt; speed *= 0.55; if (!o.goal || o.mood <= 0) { o.goal = roam(p); o.mood = between(4, 9); } if (far(p, o.goal) > 0.5) want = toward(p, o, o.goal, dt); else eye = monster;
        }
        const j = o.dodge; if (j) { j.in -= dt; if (j.in <= 0) { p.doing = 'dodge'; want = { x: j.x, z: j.z }; speed = 3.4; if ((j.t -= dt) <= 0) o.dodge = null; } }
      }
      // Out from under it, whatever else one had in mind.
      if (phase === 'here' && p.room === room && d < R + 1) { const k = d > 0.05 ? 1 / d : 0, ux = k ? (p.x - c.x) * k : 1, uz = k ? (p.z - c.z) * k : 0, past = want.x * -uz + want.z * ux, out = clamp((R + 1 - d) / 0.35, 0.25, 1);
        // (round it, if one wanted to get past: else one would stand before it, a step forward and a step back, till it hops away)
        if (want.x * ux + want.z * uz < -0.2) { if (Math.abs(past) > 0.3) o.round = past > 0 ? 1 : -1; const s = (o.round || o.side) * (1 - 0.7 * out); want = { x: ux * out - uz * s, z: uz * out + ux * s }; } else want = { x: ux, z: uz }; speed = 3.6; eye = null; }
      walk(p, o, want, speed * (p.slow > 0 ? INK.speed : 1), eye, dt);
    }
    const TURNS = [0, 0.5, 1, 1.5, 2.1, 2.7];
    function walk(p, o, want, speed, eye, dt) {
      let { x, z } = want; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
      if (speed > 0) for (const q of players) { if (q === p || !beside(p, q)) continue; const d = far(p, q); if (d < 1) { const k = (1 - d) * 1.8 / Math.max(d, 0.05); x += (p.x - q.x) * k; z += (p.z - q.z) * k; } }
      const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
      const k = 1 - Math.exp(-dt * 9); p.vx += (x * speed - p.vx) * k; p.vz += (z * speed - p.vz) * k; let v = Math.hypot(p.vx, p.vz); if (v < 0.05) { p.vx = p.vz = 0; v = 0; }
      if (v) {
        // Something in the way: round it, on the side already begun with.
        const a = Math.atan2(p.vz, p.vx), wide = (R + H.BODY_R) * (phase === 'here' && p.room === room && monster.in === null ? 1 - Math.min(1, high) : 0), g = under(p);
        const may = (nx, nz) => walks(nx, nz, g) && Math.hypot(nx - monster.x, nz - monster.z) >= Math.min(wide, far(p, monster)) && players.every(q => q === p || !beside(p, q) || Math.hypot(q.x - nx, q.z - nz) >= Math.min(0.6, far(p, q)));
        let ok = false; for (const w of TURNS) { for (const s of w ? [o.turn || 1, -(o.turn || 1)] : [1]) { const c = Math.cos(a + w * s), e = Math.sin(a + w * s), u = v * (w > 1 ? 0.75 : 1), nx = p.x + c * u * dt, nz = p.z + e * u * dt; if (!may(nx, nz) || (w && !may(p.x + c * 0.25, p.z + e * 0.25))) continue; p.x = nx; p.z = nz; if (w) { p.vx = c * u; p.vz = e * u; o.turn = s; } else if (rng() < dt) o.turn = 0; ok = true; break; } if (ok) break; }
        if (!ok) { p.vx = p.vz = 0; o.side = -o.side; o.path = null; }
      }
      // Going nowhere for a while though one wants to: something else.
      if (l > 0.3 && speed > 0) { o.held += dt; if (o.held > 1.3) { if (o.heldAt && far(p, o.heldAt) < 0.35) { o.path = null; o.goal = null; o.side = -o.side; o.turn = -(o.turn || 1); if (o.easel >= 0) o.easel = easel(p, o.easel); } o.heldAt = { x: p.x, z: p.z }; o.held = 0; } } else { o.held = 0; o.heldAt = null; }
      const to = eye ? heading(p.x, p.z, eye.x, eye.z) : v > 0.3 ? Math.atan2(-p.vx, -p.vz) : p.yaw; p.yaw += clamp(turnTo(to, p.yaw), -dt * 7, dt * 7);
    }

    // ==================== each step ====================
    function step(dt, my) {
      mono += dt; age += dt;
      // Toward the database's time, by going a little faster or slower.
      const d = off + mono - age; if (d > 0.1) age += Math.min(d, dt * 0.35); else if (d < -0.1) age -= Math.min(-d, dt * 0.5);
      if (phase === 'coming' && age >= gather) { phase = 'here'; queue.push({ type: 'come' }); } else if (phase === 'here' && age < gather) phase = 'coming';
      if (my) { me.x = my.x; me.z = my.z; me.yaw = my.yaw; me.vx = my.vx; me.vz = my.vz; view = my.room || room; me.room = view; mineOf.on = my.here; me.doing = up(me) ? 'chase' : 'off'; }
      move();
      crowd(); for (const p of players) { const o = own.get(p); p.slow = Math.max(0, p.slow - dt); p.shield = Math.max(0, p.shield - dt); o.gap = Math.max(0, o.gap - dt); }
      place(dt); const q = at(age); if (phase === 'here' && q && q.hop === null && q.k > landed) { landed = q.k; if (!slips(legs[q.k])) queue.push({ type: 'land', x: q.x, z: q.z }); }
      if (phase === 'here') {
        const n = share() >= M.STAGES[1] ? 3 : share() >= M.STAGES[0] ? 2 : 1; if (n > stage) { stage = n; queue.push({ type: 'stage', n }); if (n === 2) for (const o of pops) { o.back = 0; o.n = 0; } }
        if (!last && total - age <= 30) { last = true; queue.push({ type: 'last' }); }
      }
      minions(dt); throwing(dt); folk.forEach((p, i) => live(p, i, dt));
      if (phase === 'here') for (const p of folk) if (up(p)) { const s = solid(p.x, p.z); if (s) { p.x = s.x; p.z = s.z; } }
      for (let i = 0; i < inks.length; i++) { const s = inks[i]; if ((s.t -= dt) <= 0) { inks.splice(i--, 1); drips(s); } }
      for (let i = 0; i < echo.length; i++) { const e = echo[i]; if ((e.wait -= dt) <= 0) { echo.splice(i--, 1); replay(e); } }
      for (let i = 0; i < flying.length; i++) { const s = flying[i]; if ((s.t -= dt) <= 0) { flying.splice(i--, 1); lands(s); } }
      bar(dt); settle(dt);
    }
    function settle(dt) {
      if (phase !== 'here') return; waiting = full() ? waiting + dt : 0; over = age >= total ? over + dt : 0;
      if (waiting > PATIENCE || over > GRACE) { sure = false; finish(full() ? 'won' : 'lost'); }
    }
    // I have been away for a while, or the clock was far out: what was in the air is gone, and nobody is told of every hop there was.
    function skip(to) { age = to; flying.length = inks.length = echo.length = 0; wind = kick = 0; next = Math.max(next, 1.5); const q = at(age); landed = q ? q.k - (q.hop !== null ? 1 : 0) : -2; }
    function update(dt, my) {
      dt = clamp(Number(dt) || 0, 0, 86400); const f = (v, usual) => (Number.isFinite(v) ? v : usual), to = my ? { x: f(my.x, me.x), z: f(my.z, me.z), yaw: f(my.yaw, me.yaw), vx: f(my.vx, 0), vz: f(my.vz, 0), here: !!my.here, room: typeof my.room === 'string' ? my.room : null } : null;
      if (dt > NAP) { const gone = dt - STEP; mono += gone; skip(age + gone); dt = STEP; }
      if (!ended() && Math.abs(off + mono - age) > (off + mono > age ? 4 : 6)) skip(off + mono);
      const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), from = to && was && was.here && to.here && was.room === to.room && far(was, to) < 6 ? was : to;
      if (dt > 0) for (let i = 1; i <= n; i++) step(dt / n, to && { ...to, x: from.x + (to.x - from.x) * i / n, z: from.z + (to.z - from.z) * i / n });
      was = to; events = queue; queue = []; return events;
    }
    let was = null;

    // ==================== pictures, the cat, the end ====================
    // Unlike in a round of the water fight the same picture fills as often as one likes: there are only three, and to be refused by one without knowing why spoils the fight.
    const works = new Map(), key = w => (w && typeof w === 'object' ? w.id : w);
    const wants = work => key(work) != null && armed && !ended() && mineOf.tank.length < rules.tank;
    function fill(work, colors) {
      if (!wants(work)) return 0; const k = key(work);
      const n = load(me, rules.shots, colors); if (!works.has(k)) works.set(k, work); if (n) queue.push({ type: 'filled', by: 'me' }); return n;
    }
    function give(n, colors) { if (!armed || ended()) return 0; const add = load(me, n, colors); if (add) queue.push({ type: 'filled', by: 'me' }); return add; }

    // As it is at this moment, without a word about how it has come to that.
    load(me, rules.tank, [P.COLOR.me]);
    if (ev.state === 'won' || ev.state === 'lost') { phase = ev.state; sure = true; halt = Math.min(age, total); if (phase === 'won') shown = 1; }
    else if (age >= gather) phase = 'here';
    if (phase === 'here') { const s = share(); stage = s >= M.STAGES[1] ? 3 : s >= M.STAGES[0] ? 2 : 1; last = total - age <= 30; }
    { const q = at(upto(age)); landed = q ? q.k - (q.hop !== null ? 1 : 0) : -2; if (q) monster.yaw = q.yaw; } place(0); setOut();
    return {
      update, sync, aim, fire, wants, fill, give, say, heard, solid, players, monster, minions: small,
      result: () => ({ how: ended() ? phase : null, mine, fired, fighters: Math.max(fighters, mine ? 1 : 0), works: [...works.values()] }),
      get armed() { return armed; }, set armed(on) { armed = !!on; if (!armed) { me.slow = 0; if (victim === me) { wind = 0; victim = null; } } },
      gather, into, get room() { return room; }, get place() { return pl; }, get in() { return monster.in; }, get phase() { return phase; }, get age() { return age; }, get left() { return clamp(total - age, 0, total); }, get stage() { return stage; }, get done() { return shown; },
      get fighters() { return Math.max(fighters, mine ? 1 : 0); }, get mine() { return mine; }, get mult() { return me.slow > 0 ? INK.speed : 1; }, get events() { return events; },
      get due() { return phase === 'here' ? full() || age >= total : ended() && !sure && mine > told && (mono - closed) % AGAIN < 2; }, get sure() { return sure; }, get works() { return [...works.values()]; },
    };
  }
  H.monsterGame = { create };
})(window.Hall);
