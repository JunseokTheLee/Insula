// Hall.waterGame — one round of the water fight (js/hall-water-plan.js, "the rules", part B and MEMBERS: read those first).
// Rules, the aim's help, the people of the village as players, and other members' rounds joined to this one. No THREE, no DOM, no
// clock of its own, no Math.random: whoever has made it tells it how much time has passed. Needs hall-core.js (H.util), hall-water-plan.js.
//
// UNDER NODE   three lines, `land` made up or the real garden's (js/hall-garden-land.js wants document.currentScript.src as well):
//      const w = { URL, location: { hostname: '' } }; w.window = w; const vm = require('vm'), fs = require('fs'); vm.createContext(w);
//      for (const f of ['core', 'garden-plan', 'water-plan', 'water-game']) vm.runInContext(fs.readFileSync('js/hall-' + f + '.js', 'utf8'), w);
//      const game = w.Hall.waterGame.create({ rules, land, rng: w.Hall.util.rng(7), players: [{ id: 'me' }, { id: 'salgu', folk: true }] });
//
// create({ rules, land, rng, players, late, palettes, easels, tint })
//      easels    where a pistol is filled out of doors, waterPlan.EASELS if left out. []: as it was before there were any, the village runs into the hall · tint(i) -> ['#rrggbb', …]      the colours of the picture on easels[i], for the village; without it any of the palettes
//      players   [{ id, folk, remote, i }], me first with the id 'me'. Among members everybody has i, 0 … 5, their place in TEAM: it is how players are called in the
//                messages, since 'me' is somebody else on every screen · late: seconds since the others have begun (the three of COUNT are in it) · palettes: [[colour, …], …]
//                colours of artworks, for what the village brings out of the hall; a few are in here
//      wants(work, room), fill(work, colors, room)      room: all the works that hang where this one does; once every one of them is used they may all be used again
//      auto: true      I am played like one of the village: a rival who is only there on this computer. update(dt) without me, then players[0] says where it is; tell and heard as ever
//      report(id)      id: the database's word for me, instead of 'me'
//
// WHO IS HIT   among the village: decided here, for everybody. Among members everybody decides about themselves, and writes it down: a list of hits, each with who shot
// and the number of that shot. The board is nothing but these lists added up, so it is the same wherever they have all arrived; that they do is seen to by saying each
// thing more than once, along with whatever is sent anyway, and the whole list at the end (TAIL seconds, in which nobody can shoot any more).
//
// A MESSAGE   { t, p, n, a, s, h, k }: my clock · place [x, z, vx, vz, yaw, here] · shots fired so far · shots left · the latest shots [[number, x, z, to x, to z, for (i or -1), t, 'rrggbb rrggbb …'], …] ·
// hits taken [[by (i), number of the shot, t, x, z], …], and the place in my list of the first of them. All of it was written by somebody else's browser and is looked at piece by piece.
"use strict";
(function (H) {
  const P = H.waterPlan; if (!P) return;
  const { TAU, clamp, turnTo, forward, heading } = H.util;
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), fly = d => P.FLY.base + P.FLY.per * d;
  const STEP = 1 / 30, NAP = 0.5, SLEPT = 400; // a frame is taken in steps no longer than this · after a tab has slept: the village has waited for me, other members have not
  const TAIL = 1.6, TOLD = 0.35;            // among members: after the time is over, till everybody's list has arrived; the whole list every TOLD seconds
  const BEAT = 3, AGAIN = 0.55, OFTEN = 3;  // somebody quiet is heard of every BEAT seconds · what is important is said OFTEN times, no longer than AGAIN apart
  const LOST = 1.2;                         // somebody not heard of for so long stands still
  const HEX = /^#[0-9a-f]{6}$/i, INK = /^[0-9a-f]{6}$/i;
  const PALETTES = [['#e86a5c', '#f4b860', '#3f7f93', '#f3e3c8'], ['#4f86c6', '#9ad1d4', '#f2c14e', '#e07a5f'], ['#7a9e4f', '#dfe38e', '#c95d4a', '#3e5c50'], ['#9a6fb0', '#f0a6ca', '#5a7fc0', '#f6d186'],
    ['#ef8354', '#4f5d75', '#bfc9a6', '#f7c59f'], ['#2a9d8f', '#e9c46a', '#e76f51', '#8ab17d'], ['#d1495b', '#edae49', '#66a182', '#2e6f8e']];
  // How the village does, by level: speed m/s · wait: seconds between shots beyond GAP · off: metres they miss by, about · lead: how much of my walking they reckon with ·
  // dodge: how often they jump aside, and after how long · see: seconds till the first shot at somebody new · mine: so many of them may be after me at once · in: seconds longer in the hall · rest: seconds more than I need for each filling at an easel
  const LEVEL = { 1: { speed: 2.6, wait: [0.5, 1.3], off: 0.54, lead: 0.45, dodge: 0.32, quick: 0.3, see: [0.8, 1.5], mine: 1, in: [9, 13], rest: [0.6, 1.6] },
    2: { speed: 2.95, wait: [0.28, 0.94], off: 0.43, lead: 0.68, dodge: 0.52, quick: 0.19, see: [0.45, 1], mine: 2, in: [7, 11], rest: [0.2, 0.8] },
    3: { speed: 3.1, wait: [0.25, 0.9], off: 0.41, lead: 0.7, dodge: 0.55, quick: 0.18, see: [0.4, 0.8], mine: 2, in: [7, 10], rest: [0.1, 0.6] } };
  const MERCY = 1.1, FRESH = 1.5;           // seconds somebody is left alone after the shield is gone, and after coming out of the safe place; longer, to KIND more, for whoever is hit again and again and hits nobody
  const KIND = 4;
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi ? v : null;
  const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi ? v : null;
  const cut = v => Math.round(v * 100) / 100;

  function create({ rules, land: ground, rng, players: who, late = 0, palettes, auto, easels: E = P.EASELS || [], tint }) {
    const pick = l => l[Math.min(l.length - 1, Math.floor(rng() * l.length))], between = (a, b) => a + (b - a) * rng(), bell = () => (rng() + rng() + rng() - 1.5) / 0.75;
    const art = (palettes || []).map(l => tidy(l)).filter(l => l.length), pictures = art.length ? art : PALETTES, lv = LEVEL[rules.level] || LEVEL[2];
    // The ground of the garden knows nothing of the easels, which stand there only now: so they are added to it. One straight way through one of them leads round it instead.
    const gapOf = (e, a, b) => { const x = b.x - a.x, z = b.z - a.z, t = clamp(((e.x - a.x) * x + (e.z - a.z) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(a.x + x * t - e.x, a.z + z * t - e.z); };
    const land = !E.length ? ground : {
      clear: (a, b) => E.every(e => gapOf(e, a, b) > e.r + 0.28) && ground.clear(a, b),
      way(a, b) {
        const l = ground.way(a, b); if (!l || l.length !== 1) return l; const e = E.find(k => gapOf(k, a, b) <= k.r + 0.28); if (!e) return l;
        const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = (b.z - a.z) / d, v = -(b.x - a.x) / d, side = (e.x - a.x) * u + (e.z - a.z) * v > 0 ? -1 : 1, vias = [side, -side].map(k => ({ x: e.x + u * k * (e.r + 0.55), z: e.z + v * k * (e.r + 0.55) })), via = vias.find(q => ground.clear(a, q) && ground.clear(q, b)) || vias[0]; return [via, ...l];
      },
    };
    let clock = clamp(Number(late) || 0, 0, P.COUNT + rules.seconds) - P.COUNT;        // seconds of play; below nought it is still being counted
    let phase = 'count', left = rules.seconds, said = P.COUNT + 1, last = rules.seconds < 12, queue = [], events = [], flying = [];
    let fired = 0, run = 0, best = 0; const works = new Map(), used = new Set();

    // ==================== the players ====================
    // Beside what others may read, what only this file knows (own.get(player)).
    const own = new Map(), players = [], ids = new Map(), team = new Map();
    function join(p, i) {
      const q = typeof p === 'object' && p ? p : { id: p, i, remote: true }; if (q.id == null || ids.has(q.id)) return false;
      const n = whole(q.i, 0, 5); if (q.remote && (n === null || team.has(n))) return false;
      const a = { id: q.id, folk: !!q.folk, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, here: !q.remote, shots: rules.tank, hits: 0, got: 0, slow: 0, shield: 0, safe: false, colors: [], doing: 'idle' };
      const color = n !== null && (q.remote || online(who)) ? P.TEAM[n] : P.COLOR[q.id] || P.TEAM[0];
      own.set(a, { i: n, remote: !!q.remote, color, tank: [], gap: 0, count: 0, sent: new Map(), log: [], left: false, out: 0, wait: 0, target: null, path: null, pathAt: 0, mood: 0, side: 1, ring: 3.6, dodge: null, held: 0, heldAt: null, turn: 0, away: 0, easel: null, spot: null, soak: 0, fills: 0,
        sx: 0, sz: 0, news: 99, first: true, heard: 40, warned: 0, down: 0, mercy: 0, skew: 99 });
      if (!q.remote) { load(a, rules.tank, [color]); } else { a.colors = [color]; }
      players.push(a); ids.set(a.id, a); if (n !== null) team.set(n, a); return true;
    }
    const online = l => l.some(q => q && q.remote);
    for (const q of who) if (!q.folk || !online(who)) join(q);
    const me = players[0], mine = own.get(me), folk = players.filter(p => p.folk || (auto && p === me)), members = online(who);
    const mate = p => own.get(p).remote, plays = p => p.here && !own.get(p).left;
    const open = p => plays(p) && !p.safe;                                             // can be hit, but for the shield

    // ---- paint ----
    function tidy(colors) { const out = []; for (const c of Array.isArray(colors) ? colors : []) if (typeof c === 'string' && HEX.test(c)) { out.push(c.toLowerCase()); if (out.length > 4) break; } return out; }
    function load(p, n, colors) {
      const o = own.get(p), l = tidy(colors), from = l.length ? l : [o.color], add = clamp(Math.floor(n) || 0, 0, rules.tank - o.tank.length);
      for (let j = 0; j < add; j++) { const c = from[j % from.length]; o.tank.push([c, ...from.filter(k => k !== c)]); }
      show(p); return add;
    }
    function show(p) { const o = own.get(p); p.shots = o.tank.length; p.colors = o.tank.map(l => l[0]); }

    // ==================== shooting ====================
    function ahead(a, b, k) { let t = fly(far(a, b)), x = b.x, z = b.z; for (let i = 0; i < 2; i++) { x = b.x + b.vx * t * k; z = b.z + b.vz * t * k; t = fly(Math.hypot(x - a.x, z - a.z)); } return { x, z }; }
    function aim() {
      if (phase !== 'play' || left <= 0 || !open(me)) return null;
      let to = null, near = P.AIM.range;
      for (const p of players) { if (p === me || !open(p) || p.shield > 0) continue; const d = far(me, p); if (d <= near && (d < 0.5 || Math.abs(turnTo(heading(me.x, me.z, p.x, p.z), me.yaw)) <= P.AIM.angle)) { near = d; to = p; } }
      return to && { id: to.id, ...ahead(me, to, P.AIM.lead) };
    }
    function shoot(p, to, whom) {
      const o = own.get(p), paint = o.tank.shift(); show(p); o.gap = P.GAP; o.count++;
      const s = { by: p, n: o.count, x: to.x, z: to.z, t: fly(Math.hypot(to.x - p.x, to.z - p.z)), colors: paint, fx: p.x, fz: p.z };
      if (members) { s.for = whom && own.get(whom).i !== null ? own.get(whom).i : -1; s.at = clock; s.told = 0; keep(o, s); }
      launch(s, whom); if (!o.tank.length) queue.push({ type: 'empty', by: p.id }); return true;
    }
    const keep = (o, s) => { o.sent.set(s.n, s); if (o.sent.size > 60) o.sent.delete(o.sent.keys().next().value); };
    function launch(s, whom) {
      queue.push({ type: 'shot', by: s.by.id, from: { x: s.fx, z: s.fz }, to: { x: s.x, z: s.z }, t: s.t, color: s.colors[0], for: whom ? whom.id : null });
      flying.push({ s, t: s.t }); for (const p of folk) if (p !== s.by) sees(p, s);
    }
    function fire() {
      if (phase !== 'play' || left <= 0 || !open(me) || mine.gap > 0 || !mine.tank.length) return false;
      const a = aim(), f = forward(me.yaw); fired++;
      return shoot(me, a || { x: me.x + f.x * P.AIM.blank, z: me.z + f.z * P.AIM.blank }, a ? ids.get(a.id) : null);
    }
    // What others shoot at is where I was a moment ago, as their screens know it. So among members it counts to have been near that place within the last LINE.back seconds.
    const trail = [];
    function nearest(s) { let at = me, low = far(me, s); for (const q of trail) { const d = far(q, s); if (clock - q.at <= P.LINE.back && d < low) { low = d; at = q; } } return { x: at.x, z: at.z, d: low }; }
    function lands(s) {
      let on = null, hit = false;
      for (const p of players) {
        if (p === s.by || !open(p)) continue; const at = members && p === me ? nearest(s) : { x: p.x, z: p.z, d: far(p, s) }; if (at.d > (members && p === me ? P.LINE.hit : P.HIT)) continue;
        if (mate(p)) { on = on || p; continue; }                                       // that is for them to say
        if (p.shield > 0 || clock > rules.seconds + 0.99) continue;                    // (later than that nobody would believe me)
        hit = true;
        if (!members) { s.by.hits++; p.got++; struck(p, s.by, s, p.x, p.z, 0); }
        else { mine.log.push({ by: own.get(s.by).i, n: s.n, t: clock, x: at.x, z: at.z, told: 0, seen: false }); tally(p); }
      }
      if (!hit) queue.push({ type: 'miss', by: s.by.id, x: s.x, z: s.z, color: s.colors[0], ...(on ? { on: on.id } : null) });
    }
    function struck(p, by, s, x, z, ago) {
      p.slow = Math.max(0, P.SLOW.seconds - ago); p.shield = Math.max(0, P.SHIELD - ago);
      const dx = s ? s.x - s.fx : p.x - by.x, dz = s ? s.z - s.fz : p.z - by.z, d = Math.hypot(dx, dz) || 1, colors = s ? s.colors.slice() : [own.get(by).color];
      queue.push({ type: 'hit', by: by.id, on: p.id, color: colors[0], colors, x, z, dx: dx / d, dz: dz / d });
      own.get(p).down++; own.get(by).down = 0; if (p === me) run = 0; else if (by === me) best = Math.max(best, ++run);
      if (folk.includes(p)) { const o = own.get(p); o.dodge = null; o.wait = Math.max(o.wait, 0.5); if (rng() < 0.4) o.target = null; }
    }

    // ---- among members: the lists ----
    // Goes through somebody's list from the start, always in the same way, so that every screen comes to the same end. What cannot be is left out: a shot nobody has fired, the same one
    // twice, two within one shield, one that came down somewhere else. A shot not heard of yet may still be: that hit waits.
    function tally(p) {
      const o = own.get(p), had = new Set(); let before = -99, got = 0;
      for (const e of o.log) {
        if (!e) continue; e.ok = false;
        const by = team.get(e.by), name = e.by + ' ' + e.n; if (!by || by === p || had.has(name) || e.t < before + P.SHIELD - 0.2) continue;
        const b = own.get(by), s = b.sent.get(e.n); if (e.n > b.count || (s && Math.hypot(s.x - e.x, s.z - e.z) > P.LINE.hit + 0.1)) continue;
        had.add(name); before = e.t; e.ok = true; got++;
        if (!e.seen) { e.seen = true; struck(p, by, s, e.x, e.z, p === me ? 0 : clamp(since(o, e.t), 0, P.SHIELD)); }
      }
      p.got = got; for (const q of players) q.hits = 0;
      for (const q of players) for (const e of own.get(q).log) if (e && e.ok) team.get(e.by).hits++;
    }

    // ==================== what is said to one another ====================
    let quiet = 99, moved = false, again = 0, was = null, sure = 0, spare = 0, lists = 0, listAt = -99, there = null;
    // Asked for every frame. All that is to be said just now, to be sent as one. all: I am leaving, and say the whole list once more.
    function tell(leaving) {
      if (!members || phase === 'count') return [];
      const moves = me.here && Math.hypot(me.vx, me.vz) > 0.1, ended = left <= 0;
      const news = [...mine.sent.values()].some(s => !s.told) || mine.log.some(e => !e.told);
      const owed = mine.log.some(e => e.told < OFTEN) || [...mine.sent.values()].some(s => s.told < 2 && clock - s.at < 1.5);
      const flips = was !== me.here, stops = moved && !moves; if (flips || stops) sure = 2;
      let say = news || flips || stops || (owed && quiet > AGAIN) || (sure > 0 && quiet > AGAIN) || quiet > BEAT;
      // Where I am, when the others would no longer guess it from what I said last: at once when they are far out, seldom while I go straight on.
      if (moves && there) { const off = Math.hypot(there.x + there.vx * quiet - me.x, there.z + there.vz * quiet - me.z); if (spare >= 1 && quiet >= 1 / P.SEND ? off > 0.2 || quiet > 0.8 : spare > 0 && off > 0.8 && quiet > 0.15) say = true; }
      const all = !!leaving || (ended && lists < 4 && clock - listAt > TOLD); if (all) { say = true; lists++; listAt = clock; }
      if (!say) return [];
      if (sure > 0) sure--; was = me.here; moved = moves; quiet = 0; spare = Math.max(-1, spare - 1); there = { x: me.x, z: me.z, vx: me.vx, vz: me.vz };
      const m = { t: cut(clock), p: [cut(me.x), cut(me.z), cut(me.vx), cut(me.vz), cut(turnTo(me.yaw, 0)), me.here ? 1 : 0], n: mine.count, a: mine.tank.length };
      const shots = [...mine.sent.values()].filter(s => s.told < OFTEN && clock - s.at < 1.5).slice(-4);
      const said = shots.map(s => { s.told++; return [s.n, cut(s.fx), cut(s.fz), cut(s.x), cut(s.z), s.for, cut(s.at), s.colors.map(c => c.slice(1)).join(' ')]; });
      // The line takes no message longer than 400 letters, but several at once for the price of one (js/hall-water-net.js): two shots or nine hits to each.
      const out = [m]; said.forEach((s, j) => { if (j && j % 2 === 0) out.push({ t: m.t, n: m.n }); (out[out.length - 1].s ??= []).push(s); });
      let from = all ? 0 : mine.log.findIndex(e => e.told < OFTEN);
      if (from >= 0) for (; from < mine.log.length; from += 9) out.push({ t: m.t, n: m.n, k: from, h: mine.log.slice(from, from + 9).map(e => { e.told++; return [e.by, e.n, cut(e.t), cut(e.x), cut(e.z)]; }) });
      return out;
    }
    // How long ago that was. Our clocks were not set going at the same moment: what the quickest of their messages took is taken for HOP seconds on the way, all else for the clocks.
    const HOP = 0.06, since = (o, t) => clock - t - (o.skew < 99 ? o.skew : 0) + HOP;
    function heard(id, m) {
      const p = ids.get(id); if (!p || !mate(p) || !m || typeof m !== 'object' || Array.isArray(m)) return false;
      const o = own.get(p); if (o.heard < 1) return false; o.heard--;                  // nobody has that much to say
      const t = num(m.t, -P.COUNT, rules.seconds + 30); if (t === null) return false;
      o.left = false; o.skew = Math.min(o.skew, clock - t);
      // Never more shots than there was time for.
      const n = whole(m.n, 0, Math.ceil((Math.max(0, clock) + 4) / P.GAP) + 2); let changed = false; if (n !== null && n > o.count) { o.count = n; changed = true; }
      const a = whole(m.a, 0, 60); if (a !== null) p.shots = Math.min(a, rules.tank);
      if (Array.isArray(m.p) && t >= (o.at ?? -99)) placed(p, o, m.p, t);
      if (Array.isArray(m.s)) for (const s of m.s.slice(0, 8)) if (Array.isArray(s) && shotBy(p, o, s)) changed = true;
      if (changed) for (const q of players) if (own.get(q).log.some(e => e && !e.seen)) tally(q);
      if (Array.isArray(m.h)) {
        const k = whole(m.k, 0, 400); let more = false;
        if (k !== null && k <= o.log.length + 40) m.h.slice(0, 200).forEach((e, j) => {
          if (k + j > 400 || o.log[k + j] || !Array.isArray(e)) return;
          const by = whole(e[0], 0, 5), nr = whole(e[1], 1, 5000), at = num(e[2], 0, rules.seconds + 1), x = num(e[3], -60, 60), z = num(e[4], -60, 60);
          if (by === null || nr === null || at === null || x === null || z === null) return;
          while (o.log.length < k + j) o.log.push(null); o.log[k + j] = { by, n: nr, t: at, x, z, seen: false }; more = true;
        });
        if (more) tally(p);
      }
      return true;
    }
    function placed(p, o, l, t) {
      const x = num(l[0], -60, 60), z = num(l[1], -60, 60), yaw = num(l[4], -100, 100); if (x === null || z === null || yaw === null) return;
      const here = l[5] === 1; let vx = num(l[2], -8, 8) || 0, vz = num(l[3], -8, 8) || 0; const v = Math.hypot(vx, vz), most = H.RUN * 1.3; if (v > most) { vx *= most / v; vz *= most / v; }
      // By now they are a little farther on: as far as our two clocks agree about it.
      const ago = clamp(since(o, t), 0, 0.35);
      o.at = t; o.news = 0; o.sx = x + vx * ago; o.sz = z + vz * ago; o.svx = vx; o.svz = vz; o.syaw = yaw;
      if (here && (!p.here || o.first)) { p.x = o.sx; p.z = o.sz; p.yaw = yaw; if (!o.first) queue.push({ type: 'back', id: p.id }); o.first = false; }
      if (!here && p.here && !o.first) queue.push({ type: 'off', id: p.id });
      p.here = here; p.doing = here ? 'chase' : 'off'; p.safe = here && P.safe(p.x, p.z);
    }
    function shotBy(p, o, l) {
      const n = whole(l[0], 1, 5000), x = num(l[3], -60, 60), z = num(l[4], -60, 60), fx = num(l[1], -60, 60), fz = num(l[2], -60, 60), at = num(l[6], 0, rules.seconds + 0.2);
      if (n === null || n > o.count || o.sent.has(n) || x === null || z === null || fx === null || fz === null || at === null) return false;
      const d = Math.hypot(x - fx, z - fz), colors = typeof l[7] === 'string' ? l[7].slice(0, 60).split(' ').filter(c => INK.test(c)).slice(0, 5).map(c => '#' + c.toLowerCase()) : [];
      if (d > P.AIM.range + 3 || P.safe(fx, fz)) return false;
      const s = { by: p, n, x, z, fx, fz, at, colors: colors.length ? colors : [o.color] }; keep(o, s); p.colors = [s.colors[0]];
      // It has been in the air for a while, but I am to see it come. One that is long down is only good to know about.
      const rest = fly(d) - clamp(since(o, at), 0, 9); if (rest < -0.45 || phase !== 'play') return true;
      s.t = Math.max(0.12, rest); const w = whole(l[5], 0, 5); launch(s, w === null ? null : team.get(w) || null); return true;
    }
    function gone(id) { const p = ids.get(id); if (!p || !mate(p)) return; const o = own.get(p); if (p.here && !o.left) queue.push({ type: 'off', id }); o.left = true; p.here = false; p.vx = p.vz = 0; o.first = false; p.doing = 'off'; }
    // Led on by what they said last, and brought back softly.
    function follow(p, dt) {
      const o = own.get(p); o.news += dt; o.heard = Math.min(60, o.heard + dt * 30); if (!p.here) { p.vx = p.vz = 0; return; }
      if (o.news > LOST) o.svx = o.svz = 0;
      o.sx += o.svx * dt; o.sz += o.svz * dt; const gx = o.sx - p.x, gz = o.sz - p.z, d = Math.hypot(gx, gz);
      let vx = o.svx + gx * 5, vz = o.svz + gz * 5; const v = Math.hypot(vx, vz), most = H.RUN * 1.4 + Math.max(0, d - 1) * 2.5; if (v > most) { vx *= most / v; vz *= most / v; }
      p.x += vx * dt; p.z += vz * dt; p.yaw += turnTo(o.syaw, p.yaw) * Math.min(1, dt * 9);
      p.vx = o.svx; p.vz = o.svz;                                                       // the aim reckons with where they are walking, not with my bringing them back
    }

    // ==================== the people of the village ====================
    // land.clear looks at what lies between two places; a step across somewhere is how to ask about the place itself.
    const walks = (x, z) => land.clear({ x: x - 0.1, z }, { x: x + 0.1, z }), calm = (x, z) => walks(x, z) && !P.safe(x, z);
    const DOOR = (() => { for (let d = 0.5; d < 5; d += 0.1) if (folk.length && walks(P.GATE.x, P.GATE.z - d)) return { x: P.GATE.x, z: P.GATE.z - d - 0.15 }; return { x: P.GATE.x, z: P.GATE.z - 1.8 }; })();
    const free = (x, z, but, r) => players.every(q => q === but || !q.here || Math.hypot(q.x - x, q.z - z) >= r);
    // At the beginning they stand round the basket, each on their own side.
    function setOut() {
      const b = P.BASKET.stand, turn = auto && mine.i !== null ? mine.i * TAU / 6 : rng() * TAU;       // (rivals do not see one another yet)
      folk.forEach((p, i) => {
        let at = null; for (let k = 0; k < 160 && !at; k++) { const a = turn + i * TAU / folk.length + (k % 9 - 4) * 0.14, r = 3.4 + Math.floor(k / 9) * 0.35, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (calm(x, z) && free(x, z, p, 1.2) && land.way({ x, z }, b)) at = { x, z }; }
        at = at || { x: b.x + 1 + i, z: b.z }; p.x = at.x; p.z = at.z; p.yaw = heading(p.x, p.z, b.x, b.z);
      });
    }
    function sees(p, s) {
      const o = own.get(p); if (!open(p) || o.dodge || p.shield > 0 || rng() > lv.dodge) return;
      const t = s.t * 0.8; if (Math.hypot(p.x + p.vx * t - s.x, p.z + p.vz * t - s.z) > P.HIT + 0.35) return;
      const dx = s.x - s.fx, dz = s.z - s.fz, d = Math.hypot(dx, dz) || 1, side = p.vx * -dz + p.vz * dx > 0 ? 1 : -1, way = rng() < 0.7 ? side : -side;
      o.dodge = { in: lv.quick * between(0.7, 1.5), t: 0.5, x: -dz / d * way, z: dx / d * way };
    }
    // Whom to go after: near ones rather, nobody who has just been hit or has just come out, and not everybody the same.
    function choose(p) {
      const o = own.get(p); let to = null, low = Infinity;
      for (const q of players) {
        if (q === p || !open(q) || own.get(q).out < FRESH || q.shield > 0 || own.get(q).mercy > MERCY) continue;
        const after = folk.filter(k => k !== p && k.here && own.get(k).target === q).length; if (q === me && after >= lv.mine) continue;
        const v = far(p, q) + after * 3.5 + rng() * 4 - (o.target === q ? 1.5 : 0); if (v < low) { low = v; to = q; }
      }
      if (to !== o.target) { o.target = to; o.wait = Math.max(o.wait, between(...lv.see)); o.path = null; }
    }
    function toward(p, o, goal, dt) {
      o.pathAt -= dt; if (!o.path || o.pathAt <= 0) { o.path = land.way(p, goal) || [{ x: goal.x, z: goal.z }]; o.pathAt = between(0.7, 1.1); }          // (no way known: straight on, and round what is there)
      while (o.path.length > 1 && (far(p, o.path[0]) < 0.3 || (far(p, o.path[1]) < 3 && land.clear(p, o.path[1])))) o.path.shift();
      const q = o.path[0], d = far(p, q); return d < 0.05 ? { x: 0, z: 0 } : { x: (q.x - p.x) / d, z: (q.z - p.z) / d };
    }
    function live(p, dt) {
      const o = own.get(p);
      if (!p.here) { o.away -= dt; if (o.away <= 0 && free(DOOR.x, DOOR.z, p, 0.8)) { p.x = DOOR.x; p.z = DOOR.z; p.yaw = 0; p.here = true; p.doing = 'back'; o.path = null; o.goal = null; const l = pick(pictures), k = pick(pictures), j = pick(pictures); for (const c of [l, k, j]) load(p, rules.shots, c); queue.push({ type: 'filled', by: p.id }, { type: 'back', id: p.id }); } return; }
      let want = { x: 0, z: 0 }, speed = lv.speed, look = null;
      if (phase !== 'play' || left <= 0) speed = 0;
      else if (E.length && (!o.tank.length || p.doing === 'fill' || (p.doing === 'dodge' && o.easel))) ({ want, speed, look } = dip(p, o, dt));
      else if (!o.tank.length || p.doing === 'off') {
        if (p.doing !== 'off') { p.doing = 'off'; o.path = null; o.target = null; queue.push({ type: 'off', id: p.id }); }
        speed = Math.max(speed, 3) * 1.05; want = toward(p, o, DOOR, dt);
        if (far(p, DOOR) < 0.45) { p.here = false; p.vx = p.vz = 0; o.dodge = null; o.away = 3 * rules.soak + between(...lv.in); return; }
      } else {
        o.mood -= dt; const t0 = o.target;
        if (o.mood <= 0 || (t0 && (!open(t0) || (t0.shield > 0 && t0.shield < P.SHIELD - 1.2)))) { choose(p); o.mood = between(0.8, 1.7); o.ring = between(2.6, 4.7); if (rng() < 0.55) o.side = -o.side; }
        const t = o.target;
        if (p.safe) { p.doing = 'back'; o.goal = o.goal && far(p, o.goal) > 0.5 ? o.goal : roam(p); want = toward(p, o, o.goal, dt); }
        else if (t) {
          const d = far(p, t), seen = d < P.AIM.range && land.clear(p, t); p.doing = 'chase';
          if (d > o.ring + 1.2 || !seen) { want = toward(p, o, t, dt); if (d < 6) look = t; }
          else { o.path = null; const ux = (t.x - p.x) / (d || 1), uz = (t.z - p.z) / (d || 1), r = clamp((d - o.ring) * 0.9, -1, 1), s = o.side * 0.8; want = { x: ux * r - uz * s, z: uz * r + ux * s }; look = t; }
          squirt(p, o, t, d, dt);
        } else { p.doing = 'idle'; speed *= 0.75; if (!o.goal || far(p, o.goal) < 0.6) o.goal = roam(p); want = toward(p, o, o.goal, dt); }
        const a = aside(p, o, dt); if (a) { want = a; speed = Math.max(speed * 1.2, 3); }
      }
      walk(p, o, want, speed * (p.slow > 0 ? P.SLOW.speed : 1), look, dt);
    }
    function squirt(p, o, t, d, dt) {
      o.wait -= dt; if (o.wait > 0 || o.gap > 0 || d >= P.AIM.range - 0.3 || t.shield > 0 || own.get(t).mercy > 0 || Math.abs(turnTo(heading(p.x, p.z, t.x, t.z), p.yaw)) >= 0.5) return;
      const a = ahead(p, t, lv.lead), k = lv.off * (0.55 + d / 8), q = { x: a.x + bell() * k, z: a.z + bell() * k }; shoot(p, q, t); o.wait = P.GAP + between(...lv.wait);
    }
    function aside(p, o, dt) { const j = o.dodge; if (!j) return null; j.in -= dt; if (j.in > 0) return null; p.doing = 'dodge'; if ((j.t -= dt) <= 0) o.dodge = null; return { x: j.x, z: j.z }; }
    // Empty: to an easel, a near one where nobody else is rather, and there from the side they come from. They jump aside there as well, look who is coming, and squirt back as soon as there is something in the pistol.
    function dip(p, o, dt) {
      if (!o.easel) {
        const at = e => players.filter(q => q !== p && q.here && far(q, e) < P.FILL + 1).length; o.easel = E.reduce((a, e) => { const v = far(p, e) + at(e) * 3.5 + rng() * 2; return v < a.v ? { e, v } : a; }, { e: E[0], v: Infinity }).e;
        o.spot = null; o.path = null; o.target = null; o.soak = -between(...lv.rest); o.fills = rng() < 0.55 ? 3 : 2;
      }
      const e = o.easel, near = far(p, e) < P.FILL - 0.15; p.doing = 'fill';
      if (!o.spot) { const a0 = Math.atan2(p.x - e.x, p.z - e.z); for (let k = 0; k < 16 && !o.spot; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, q = { x: e.x + Math.sin(a) * 1.35, z: e.z + Math.cos(a) * 1.35 }; if (walks(q.x, q.z) && free(q.x, q.z, p, 0.7)) o.spot = q; } o.spot = o.spot || { ...e.stand }; }
      let want = { x: 0, z: 0 }, speed = Math.max(lv.speed, 3); const there = near && far(p, o.spot) < 0.4; if (!there) want = toward(p, o, o.spot, dt);
      if (near && p.slow <= 0) {
        o.soak += dt; if (o.soak >= rules.soak) { o.soak = -between(...lv.rest); const any = pick(pictures), its = tidy(tint && tint(E.indexOf(e))); load(p, rules.shots, its.length ? its : any); queue.push({ type: 'filled', by: p.id }); if (--o.fills <= 0 || o.tank.length >= rules.tank) { o.easel = o.spot = null; o.path = null; o.mood = 0; p.doing = 'idle'; } }
      }
      let look = null, to = null, d0 = 6; if (near) { look = e; for (const q of players) if (q !== p && open(q) && !(q.shield > 0) && far(p, q) < d0) { d0 = far(p, q); look = to = q; } } if (to && o.tank.length && land.clear(p, to)) squirt(p, o, to, d0, dt);
      const a = o.easel ? aside(p, o, dt) : null; return a ? { want: a, speed: Math.max(speed * 1.2, 3), look } : { want, speed: there ? 0 : speed, look };
    }
    // With nobody to go after: about the middle of the garden, where everybody comes past.
    function roam(p) { for (let k = 0; k < 40; k++) { const x = between(-7, 7), z = between(-4, 9.5); if (calm(x, z) && Math.hypot(x - p.x, z - p.z) > 2 && land.way(p, { x, z })) return { x, z }; } return { x: P.BASKET.stand.x, z: P.BASKET.stand.z }; }
    const TURNS = [0, 0.5, 1, 1.5, 2.1, 2.7];
    function walk(p, o, want, speed, look, dt) {
      let { x, z } = want; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
      if (speed > 0) for (const q of players) { if (q === p || !q.here) continue; const d = far(p, q); if (d < 1.1) { const k = (1.1 - d) * 1.8 / Math.max(d, 0.05); x += (p.x - q.x) * k; z += (p.z - q.z) * k; } }
      const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
      const k = 1 - Math.exp(-dt * 9); p.vx += (x * speed - p.vx) * k; p.vz += (z * speed - p.vz) * k;
      let v = Math.hypot(p.vx, p.vz); if (v < 0.05) { p.vx = p.vz = 0; v = 0; }
      if (v) {
        // Something in the way: round it, on the side already begun with.
        const inward = p.doing !== 'off' && p.doing !== 'back' && !p.safe, a = Math.atan2(p.vz, p.vx), may = (nx, nz) => walks(nx, nz) && !(inward && P.safe(nx, nz)) && players.every(q => q === p || !q.here || Math.hypot(q.x - nx, q.z - nz) >= Math.min(0.6, far(p, q)));
        let ok = false; for (const w of TURNS) { for (const s of w ? [o.turn || 1, -(o.turn || 1)] : [1]) { const c = Math.cos(a + w * s), e = Math.sin(a + w * s), u = v * (w > 1 ? 0.75 : 1), nx = p.x + c * u * dt, nz = p.z + e * u * dt; if (!may(nx, nz) || (w && !may(p.x + c * 0.25, p.z + e * 0.25))) continue; p.x = nx; p.z = nz; if (w) { p.vx = c * u; p.vz = e * u; o.turn = s; } else if (rng() < dt) o.turn = 0; ok = true; break; } if (ok) break; }
        if (!ok) { p.vx = p.vz = 0; o.side = -o.side; o.path = null; }
        // Going nowhere for a while: something else.
        o.held += dt; if (o.held > 1.2) { if (o.heldAt && far(p, o.heldAt) < 0.35) { o.path = null; o.goal = null; o.side = -o.side; o.turn = -(o.turn || 1); if (p.doing !== 'off') o.target = null; } o.heldAt = { x: p.x, z: p.z }; o.held = 0; }
      }
      const to = look ? heading(p.x, p.z, look.x, look.z) : v > 0.3 ? Math.atan2(-p.vx, -p.vz) : p.yaw; p.yaw += clamp(turnTo(to, p.yaw), -dt * 7, dt * 7);
    }

    // ==================== each step ====================
    let before = null, warnedAt = 0;
    function step(dt, my) {
      clock += dt; quiet += dt; spare = Math.min(1, spare + dt * P.SEND);
      if (phase === 'count') { const n = Math.ceil(-clock - 1e-6); if (n < said && n > 0) { said = n; queue.push({ type: 'count', n }); } if (clock >= 0) { phase = 'play'; queue.push({ type: 'start' }); } }
      left = clamp(rules.seconds - clock, 0, rules.seconds);
      if (phase === 'play' && !last && left <= 10) { last = true; queue.push({ type: 'last' }); }
      if (my && !auto) { me.x = my.x; me.z = my.z; me.yaw = my.yaw; me.vx = my.vx; me.vz = my.vz; if (me.here !== my.here) { trail.length = 0; me.here = my.here; me.doing = my.here ? 'back' : 'off'; } }
      if (members) { trail.push({ x: me.x, z: me.z, at: clock }); if (trail.length > 12) trail.shift(); }
      for (const p of players) {
        const o = own.get(p); p.slow = Math.max(0, p.slow - dt); p.shield = Math.max(0, p.shield - dt); o.mercy = p.shield > 0 ? MERCY + clamp((o.down - 2) * 0.7, 0, KIND) : Math.max(0, o.mercy - dt); o.gap = Math.max(0, o.gap - dt);
        if (o.remote) follow(p, dt); else if (folk.includes(p)) live(p, dt);
        p.safe = p.here && P.safe(p.x, p.z); o.out = open(p) ? o.out + dt : 0;
      }
      if (phase !== 'play') return;
      for (let i = 0; i < flying.length; i++) { const f = flying[i]; if ((f.t -= dt) <= 0) { flying.splice(i--, 1); lands(f.s); } }
      behind(dt);
      if (left <= 0 && (members ? clock >= rules.seconds + TAIL : !flying.length)) { phase = 'over'; flying = []; for (const p of folk) { p.vx = p.vz = 0; p.doing = 'idle'; } queue.push({ type: 'over' }); }
    }
    // Somebody has me in reach and I do not see them.
    function behind(dt) {
      warnedAt = Math.max(0, warnedAt - dt); if (!open(me) || left <= 0) return;
      for (const p of players) {
        if (p === me) continue; const o = own.get(p); o.warned = Math.max(0, o.warned - dt); if (o.warned || warnedAt || !open(p) || !p.shots || me.shield > 0 || far(p, me) > P.AIM.range - 1) continue;
        if (Math.abs(turnTo(heading(me.x, me.z, p.x, p.z), me.yaw)) < 1.9 || (p.folk ? o.target !== me : Math.abs(turnTo(heading(p.x, p.z, me.x, me.z), p.yaw)) > 0.6)) continue;
        o.warned = 9; warnedAt = 4; queue.push({ type: 'near', id: p.id });
      }
    }
    function update(dt, my) {
      dt = clamp(Number(dt) || 0, 0, members ? SLEPT : NAP);
      const f = (v, usual) => Number.isFinite(v) ? v : usual, to = my ? { x: f(my.x, me.x), z: f(my.z, me.z), yaw: f(my.yaw, me.yaw), vx: f(my.vx, 0), vz: f(my.vz, 0), here: !!my.here } : null;
      const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), from = to && before && before.here && to.here && far(before, to) < 6 ? before : to;
      for (let i = 1; i <= n && phase !== 'over'; i++) step(dt / n, to && { ...to, x: from.x + (to.x - from.x) * i / n, z: from.z + (to.z - from.z) * i / n });
      if (phase === 'over') { clock += dt; quiet += dt; }                               // the last of what is to be said
      before = to; events = queue; queue = []; return events;
    }

    // ==================== pictures, the cat, the end ====================
    const key = w => w && typeof w === 'object' ? w.id : w;
    function wants(work, room) {
      const k = key(work); if (k == null || phase === 'over' || mine.tank.length >= rules.tank) return false; if (!used.has(k)) return true;
      return Array.isArray(room) && room.length > 0 && room.every(w => used.has(key(w)));
    }
    function fill(work, colors, room) {
      if (!wants(work, room)) return 0; const k = key(work); if (used.has(k)) for (const w of room) used.delete(key(w));
      const n = load(me, rules.shots, colors); used.add(k); if (!works.has(k)) works.set(k, work); if (n) queue.push({ type: 'filled', by: me.id }); return n;
    }
    // At an easel: as often as one likes, and what hangs in the hall is none the worse for it.
    const full = () => phase === 'over' || mine.tank.length >= rules.tank;
    function refill(work, colors) { const k = key(work); if (k == null || full()) return 0; const n = load(me, rules.shots, colors); if (!n) return 0; if (!works.has(k)) works.set(k, work); queue.push({ type: 'filled', by: me.id }); return n; }
    function give(n, colors) { if (phase === 'over') return 0; const add = load(me, n, colors); if (add) queue.push({ type: 'filled', by: me.id }); return add; }
    function result() {
      const l = players.map((p, i) => ({ id: p.id, hits: p.hits, got: p.got, i })).sort((a, b) => b.hits - a.hits || a.got - b.got || a.i - b.i);
      return { board: l.map(({ id, hits, got }) => ({ id, hits, got, place: 1 + l.findIndex(q => q.hits === hits && q.got === got) })), works: [...works.values()], fired, best };
    }
    const report = id => Object.fromEntries(players.map(p => [p === me && id != null ? id : p.id, { hits: p.hits, got: p.got }]));

    setOut(); if (!auto) { const b = P.BASKET.stand; me.x = b.x; me.z = b.z; }
    return {
      update, aim, fire, wants, fill, refill, give, result, get full() { return full(); }, report, tell, heard, gone, join, players,
      get phase() { return phase; }, get left() { return left; }, get events() { return events; }, get mult() { return me.slow > 0 ? P.SLOW.speed : 1; },
    };
  }
  H.waterGame = { create };
})(window.Hall);
