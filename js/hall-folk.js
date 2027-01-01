// Hall.folk — where the people of the village are and what they do all day (2026-12-28).
// Who they are and what all the files offer one another: js/hall-folk-plan.js, "THE FILES". Needs hall-core.js,
// hall-folk-plan.js, hall-folk-body.js, hall-cat.js (its paths), hall-garden-plan.js, hall-garden-land.js,
// hall-sky-plan.js. Styles: css/hall-folk.css. Used by js/hall.js.
//
// Hall.folk.can(settings) -> bool      they are switched on, and everything they are made of has come
// Hall.folk.create({ THREE, world, rooms, settings, garden, cats, actors, stage, picnic }) -> folk
//   rooms    () => every room there is: the hall's (all of them, also those I am not shown), the garden's and the villages'
//   garden   () => garden { zone, plants } · cats   () => cats (Hall.cats) or null · picnic   () => picnic (Hall.picnic) or null: only its here is read
//   What the page calls is in js/hall-folk-plan.js, and besides
//   folk.place()           the name plates and what somebody says, once the camera stands for this frame
//   folk.sitsOn(seatId)    one of them sits there or is about to: no place for anybody else
//   folk.hold(key)         → false: just now it is on its way out of the room
//   world.carried         [lamp] | null: what byeol holds, once lamps are lit; for js/hall-world.js, which leaves it out while world.folk is empty
//   folk.join(one)         somebody who is in my room without a day of their own (js/hall-dori.js): { key, on, out, at, hold(yes), enter(room | null), update(dt, now) }. out as in here; at { x, z };
//                          on: it is there. It gets a name plate, can be pressed and talked to; how it looks and moves is its own affair
//   folk.where(key, now)   x and z are null in a room of the hall I am not in: how that is hung is not known here
//
// EVERYBODY SEES THE SAME WITHOUT A MESSAGE. The day is cut into spells of about a minute. In which room one of them is
// (roomOf), what it does in its k-th spell and where (chosen) follow from the clock, its number, the sky at that time and
// the ground plan; none of it asks what was before, so whoever comes in late sees the same. A spell (spell) begins where the one before has
// ended: it walks over, does what it has come for, and does so until the next one. Outside it goes round the garden once in a stay: so
// the ways are short, and one meets it now here, now there.
// The keeper of the little workshop (js/hall-workshop-plan.js) is there while that stands. Most of its day it is behind its table,
// ground nobody else may tread: in and out it goes at the back (tucked, wayTo). While it is in the garden only one of the two others
// is, and they come and go so far apart that not even for a minute are there three (SHARED).
// While folkMore is on there are three more (js/hall-picnic-plan.js), and a round of sixty spells says of everybody but the curator where they
// are (MORE); in between somebody is at home, and then nowhere. A picnic's mat they walk round, wherever it lies: that is not in the plan.
// Only for a moment is it different on my screen: while I talk to it (hold), or because I stand before the picture it is
// at. After that it walks to where the plan has it by then (rejoin), or simply is there if I do not see it.
//
// WHERE THEY STAND. Never in a gate or before it, in the view from the hall's door, on a pad, on the seat a cat has or at the place
// from which one looks at a picture: out of doors what catLand(zone).stands says, in the hall see `inside`. Whoever comes
// too close while they walk is walked round.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, smooth, heading, forward, rng, hash } = H.util, PI = Math.PI;
  const P = H.folkPlan, G = H.gardenPlan;
  H.folk = { can, create };

  const SPELL = 74, WOBBLE = 12;          // s from one thing to the next, and how much later at most
  const V = 1.0, HASTE = 1.45;            // m/s, strolling, and when it has far to go
  const TURN = 3.4;                       // rad/s, on the spot
  const DOES = [28, 60];                  // s at one thing; after that a stretch, and once more
  const HOP = 0.45;                       // s on to a bench: as long as the doll takes (js/hall-actors.js)
  const POP = 0.35;                       // s in which it comes in or is gone
  const STAY = { saesun: 10, salgu: 10, yeobaek: 6, bopul: 10, sopo: 6, byeol: 10, mulgyeol: 10 };                       // spells in one place
  // Where they are, stay after stay. The garden never is without one of them, and nowhere are there more than two.
  const TOUR = { saesun: 'GGV', salgu: 'VGG', yeobaek: 'MMA' }, PHASE = { saesun: 0, yeobaek: 0.29, salgu: 0.57, bopul: 0.8, sopo: 0.15, byeol: 0.43, mulgyeol: 0.67 };
  // The same while the workshop stands, by the spell in a round of sixty: from when to when each of them is in the first garden (or, its keeper, away
  // from it, in the hall). Whoever comes, comes a spell after the other has gone: their days do not begin at the same moment (PHASE).
  const ROUND = 60, SHARED = { saesun: [[0, 10], [21, 30], [41, 60]], salgu: [[10, 20], [30, 40], [51, 59]], bopul: [[0, 50]] };
  // And with those of folkMore. G: the first garden, V: the first village, M: the hall, A: an artist's room, each time another; not in the list: at home.
  // (A room of artists has a number besides: the how manieth of the round.) Where two follow one another in a place with nobody between, a spell is left free, unless PHASE has the first gone early enough.
  const MORE = {
    saesun: [[0, 8, 'G'], [8, 20, 'V'], [31, 44, 'V'], [44, 51, 'G'], [51, 60, 'V']],
    salgu: [[0, 12, 'V'], [23, 29, 'G'], [29, 42, 'V'], [52, 59, 'G'], [59, 60, 'V']],
    bopul: [[0, 44, 'G'], [44, 60, 'M']],
    sopo: [[0, 1, 'A', -1], [1, 6, 'M'], [6, 13, 'A', 0], [13, 17, 'M'], [17, 22, 'G'], [22, 30, 'V'], [30, 33, 'G'], [33, 38, 'M'], [38, 45, 'A', 1], [45, 52, 'A', 2], [52, 60, 'A', 3]],
    byeol: [[1, 7, 'V'], [13, 28, 'V'], [34, 43, 'G'], [43, 58, 'V']],
    mulgyeol: [[9, 16, 'G'], [45, 59, 'G']],
  };
  const FIRST = { bopul: 'sew', sopo: 'address', byeol: 'lamp', mulgyeol: 'gaze' };      // what js/hall-folk-body.js has to know for them to be there
  // What they do as a rule: the more often it stands here, the more often it is done. What the sky brings comes on top of it (wishes).
  const USUAL = {
    saesun: ['water', 'prune', 'water', 'weed', 'whisper', 'water', 'prune', 'weed', 'whisper', 'sit'],
    yeobaek: ['view', 'straighten', 'view', 'dust', 'note', 'view', 'sea', 'dust', 'straighten', 'note', 'sea', 'sit'],
    salgu: ['brush', 'toy', 'call', 'brush', 'sit', 'toy', 'count', 'brush', 'call'],
    bopul: ['sew', 'wind', 'paint', 'hammer', 'lost', 'sew', 'paint', 'gather', 'wind', 'hammer', 'sew', 'lost', 'paint', 'sit', 'wind', 'gather'],
    sopo: ['address', 'sort', 'address', 'sit', 'address', 'sort'],
    byeol: ['doze', 'polish', 'doze', 'sit', 'doze', 'polish'],
    mulgyeol: ['gaze', 'mend', 'breath', 'weather', 'gaze', 'tewak', 'mend', 'sit', 'breath', 'tewak'],
  };
  const INDOORS = ['lost', 'sit', 'gather', 'lost', 'sit'];                 // the keeper of the workshop, away from it
  const OF_SKY = { stars: 'stars', dusk: 'sunset', petals: 'blossom' };
  const STANDS = { water: 0.8, prune: 0.6, whisper: 0.62, weed: 0.55, straighten: 0.62, dust: 0.72, view: 1.3, toy: 0.95, brush: 0.55, leaf: 0.6, gather: 0.5, address: 1, lamp: 0.9, snuff: 0.9 };      // m from what it is about, unless js/hall-folk-body.js says otherwise
  const TWICE = { address: 11, lamp: 13, snuff: 11 }, HOPS = [2.4, 8.5];      // s at the first door or lamp of a spell, before it goes on to another one, so many metres off
  const MAT = 1.5;                        // m: half a picnic's mat, from its middle to a corner
  const ASIDE = 0.6;                      // rad: so far from the middle of a picture they stand before it
  const FAR = 9, GONE = 12;               // m from the camera to where a name plate begins to fade, and is gone
  const doingOf = new Map(P.DOINGS.map(d => [d.key, d]));
  const far = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) > d, apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const part = key => hash(key) / 4294967296;

  function can(settings) {
    return !!(P.on(settings) && H.folkBody && H.folkBody.create && H.cats && H.cats.trace && H.world && G && G.zoneOf && H.gardenLand && H.gardenLand.catLand);
  }

  // ==================== the plan ====================
  // An endless row of `list`, shuffled anew every round, never the same twice running.
  const rows = new Map();
  function nth(seed, list, k) {
    const n = list.length, round = Math.floor(k / n), key = `${seed}|${list.join()}|${round}`;
    if (!rows.has(key)) { if (rows.size > 60) rows.clear(); const l = mixed(seed, list, round), last = mixed(seed, list, round - 1)[n - 1], i = l[0] === last ? l.findIndex((d, j) => j > 0 && j < n - 1 && d !== last && l[1] !== d) : 0; if (i > 0) [l[0], l[i]] = [l[i], l[0]]; rows.set(key, l); }
    return rows.get(key)[k - round * n];
  }
  function mixed(seed, list, round) {
    const l = list.slice(), r = rng(hash(`${seed}|${round}`)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    for (let i = 1; i < l.length; i++) if (l[i] === l[i - 1]) { let j = l.findIndex((d, q) => q > i && d !== l[i]); if (j < 0) break; [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  // What it does from the moment t on, step after step. p: where all of that has brought it; p.seat: the bench it is on by then.
  function script(t, place) {
    const p = { x: place.x, z: place.z, yaw: place.yaw || 0, seat: place.seat || null };
    const sc = {
      steps: [], from: t, p, k: 0, room: null, at: null, get end() { return t; },
      add(kind, dur, o) { dur = Math.max(0, dur); sc.steps.push({ kind, from: t, dur, x: p.x, z: p.z, yaw: p.yaw, seat: p.seat, doing: null, ...o }); t += dur; return sc; },
      turn(yaw) { const by = turnTo(yaw, p.yaw); if (Math.abs(by) > 0.01) { sc.add('turn', 0.15 + Math.abs(by) / TURN, { by }); p.yaw += by; } return sc; },
      go(points, v = V) {
        const path = H.cats.trace([{ x: p.x, z: p.z }, ...points]); if (!path) return sc; sc.turn(path.yaw[0]); const off = p.yaw - path.yaw[0];
        sc.add('walk', H.cats.timeFor(path.len, v), { path, v, off }); p.x = path.end.x; p.z = path.end.z; p.yaw = path.yaw[path.n] + off; return sc;
      },
      hop(to, seat) { const from = { x: p.x, z: p.z }; p.seat = seat; sc.add('hop', HOP, { ...from, tx: to.x, tz: to.z }); p.x = to.x; p.z = to.z; return sc; },
    };
    return sc;
  }
  function stepAt(sc, t) { const l = sc.steps; let i = sc.i || 0; if (!l[i] || t < l[i].from) i = 0; while (i < l.length - 1 && t >= l[i + 1].from) i++; sc.i = i; return l[i]; }
  function placed(s, t) {
    t = clamp(t, 0, s.dur); const k = smooth(s.dur ? t / s.dur : 1), { along, covered } = H.cats;
    if (s.kind === 'walk') { const d = covered(s, t); return { x: along(s.path, s.path.x, d), z: along(s.path, s.path.z, d), yaw: along(s.path, s.path.yaw, d) + s.off }; }
    if (s.kind === 'hop') return { x: lerp(s.x, s.tx, k), z: lerp(s.z, s.tz, k), yaw: s.yaw };
    return { x: s.x, z: s.z, yaw: s.yaw + (s.kind === 'turn' ? s.by * k : 0) };
  }

  function create({ THREE, world, rooms, settings, garden = () => null, cats = () => null, picnic = () => null, actors, stage }) {
    const root = new THREE.Group(), onlyDo = H.isLocal ? new URLSearchParams(location.search).get('folkat') : null, forced = doingOf.has(onlyDo) ? onlyDo : null;
    // Those of an older js/hall-folk-body.js do not know what is done at a table: then the workshop is there without its keeper.
    const shop = G.shop && H.workshopPlan ? G.shop(settings, G.SHOP && G.SHOP.zone) : null, knows = key => !!H.folkBody.has && H.folkBody.has(FIRST[key]), kept = !!shop && knows('bopul');
    const more = !!(H.picnicPlan && H.picnicPlan.more(settings)), all = P.FOLK.filter(f => (f.key === 'bopul' ? kept : !f.more || (more && !!FIRST[f.key] && knows(f.key)))).map((f, n) => ({
      n, key: f.key, kept: new Map(), picks: new Map(),
      out: { key: f.key, x: 0, y: 0, z: 0, yaw: 0, high: 1.2, doing: null, art: null, cat: null, plant: null, seat: null, at: null, walking: false, sky: 'clear' },      // what the page is given
      body: null, on: false, fresh: true, past: null, own: null, last: null, held: false, frozen: null, eyes: false,      // own: what it follows instead of the plan
      at: { x: 0, z: 0, yaw: 0 }, off: { x: 0, z: 0, yaw: 0 }, push: { x: 0, z: 0 }, speed: 0, said: null, step: null, size: 1, watched: 0, hidden: false, sat: null, stood: null,      // sat: the seat it is on; stood: one that was taken when it came
    }));
    const byKey = new Map(all.map(o => [o.key, o]));
    let room = null, last = -1, made = -9, bare = false, list = [];

    // ---------- which room when ----------
    const cellFrom = (o, k) => (k + PHASE[o.key]) * SPELL + WOBBLE * part(`${o.key}:${k}`);
    const cellAt = (o, t) => { const k = Math.floor(t / SPELL - PHASE[o.key]); return t < cellFrom(o, k) ? k - 1 : k; };
    // The first main room, and the artists' rooms that belong to it: in each of them equally often, in an order that looks like none.
    let hall = null;
    function survey() {
      const l = rooms() || [], key = l.map(r => r.id).join('|'); if (hall && hall.key === key) return hall;
      const works = l.filter(r => r.kind === 'main' || r.kind === 'artist'), main = works.find(r => r.kind === 'main') || works[0] || null;
      const near = main ? works.filter(r => r.kind === 'artist').filter(r => { try { return H.world.doorsOf(r, works, 0).some(d => d.id === main.id); } catch (e) { return false; } }).map(r => r.id).sort() : [];
      hall = { key, main: main && main.id, near, village: l.some(r => G.zoneOf(r.id) === 101) }; for (const o of all) { o.kept.clear(); o.picks.clear(); } return hall;
    }
    function roomOf(o, k) {
      if (more && MORE[o.key]) {
        if (forced && doingOf.get(forced).who === o.key && P.of(o.key).more) return G.roomId(1);      // (?folkat: there where it can be seen)
        if (o.key === 'mulgyeol' && !kept) return G.roomId(1);               // (without a workshop there is room enough, and the garden is never empty)
        const h = hall || survey(), u = ((k % ROUND) + ROUND) % ROUND, i = MORE[o.key].findIndex(([a, b]) => u >= a && u < b), at = i < 0 ? '' : MORE[o.key][i][2];
        return at === 'G' ? G.roomId(1) : at === 'V' ? (h.village ? G.roomId(101) : null) : at === 'M' ? h.main : at === 'A' && h.near.length ? nth(`rooms:${o.key}`, h.near, Math.floor(k / ROUND) * 4 + MORE[o.key][i][3]) : null;
      }
      if (kept && SHARED[o.key]) {
        const h = hall || survey(), u = ((k % ROUND) + ROUND) % ROUND, home = SHARED[o.key].some(([a, b]) => u >= a && u < b);
        return home ? G.roomId(shop.zone) : o.key === 'bopul' ? h.main : h.village ? G.roomId(101) : null;      // (without a village: at home, wherever that is)
      }
      const s = Math.floor(k / STAY[o.key]), tour = TOUR[o.key], at = tour[((s % tour.length) + tour.length) % tour.length], h = hall || survey();
      if (at === 'A' && h.near.length) return nth('rooms', h.near, Math.floor(s / tour.length)); if (at === 'M' || at === 'A') return h.main;
      return G.roomId(at === 'V' && h.village ? 101 : 1);
    }
    const zoneOf = id => (id ? G.zoneOf(id) || 0 : 0);
    // On the workshop's own ground, where nobody else can be.
    const tucked = q => { if (!shop) return false; const x = q.x - shop.x, z = q.z - shop.z; return Math.abs(shop.c * x - shop.s * z) < shop.w / 2 + 0.02 && Math.abs(shop.s * x + shop.c * z) < shop.d / 2 + 0.02; };

    // ---------- the sky ----------
    const skies = () => !!(!bare && H.sky && H.sky.on(settings)), skyAt = t => (skies() ? H.sky.at(settings, t * 1000) : { kind: 'clear', left: 1e6 });
    // Until when, from the moment t on, the sky is one of those this is done under.
    function lasts(doing, t) { const d = doingOf.get(doing); if (!d || !d.skies || forced) return Infinity; for (let i = 0; i < 6; i++) { const { kind, left } = skyAt(t); if (!d.skies.includes(kind)) return t; t += left + 0.5; } return t; }

    // ---------- the places ----------
    const standOff = doing => { const s = H.folkBody.STAND || {}; return Number.isFinite(s[doing]) ? s[doing] : STANDS[doing] || 0.7; };
    // Out of doors: from the ground plan alone, also of a zone I am not in.
    const lands = new Map();
    function groundOf(zone) {
      if (lands.has(zone)) return lands.get(zone);
      const land = H.gardenLand.catLand(zone), site = G.site(zone), spots = land.spots, out = { land, plant: [], bed: [], path: [], bench: [], door: [], lamp: [], shore: [] };
      // Round a point the place at that distance where one can stand; `rather`: the direction to begin with.
      const beside = (x, z, d, rather) => { for (const by of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, PI]) { const f = forward(rather + by), q = { x: x + f.x * d, z: z + f.z * d }; if (land.stands(q.x, q.z)) return { ...q, yaw: heading(q.x, q.z, x, z) }; } return null; };
      const nearest = q => spots.reduce((b, s) => (apart(s, q) < apart(b, q) ? s : b));
      for (const q of site.PLOTS) {
        // (behind the fence of a yard it is too far to water anything, but not to say a word to it)
        const least = Math.max(Math.max(G.ROOM[q.size].block, 0.25) + H.BODY_R + 0.04, (H.folkBody.STAND || {}).water || 0), near = nearest(q), to = heading(q.x, q.z, near.x, near.z); let at = null;
        for (const d of q.lot ? [least, 1.1, 1.4, 1.7] : [least, least + 0.25]) { at = beside(q.x, q.z, d, to); if (at) { out.plant.push({ ...at, plot: q.n, d, x0: q.x, z0: q.z }); break; } }
      }
      if (site.BEDS.length) for (const b of site.BEDS) for (let i = 0; i < 6; i++) { const f = forward(i * TAU / 6 + b.x), d = 1 + (standOff('weed') + 0.05) / G.BED.rx, x = b.x + f.x * G.BED.rx * d, z = b.z + f.z * G.BED.rz * d; if (land.stands(x, z)) out.bed.push({ x, z, yaw: heading(x, z, b.x, b.z) }); }
      else for (const q of spots) if (q.look && q.look.what === 'tower') out.bed.push({ x: q.x, z: q.z, yaw: q.yaw });
      // A door and a lamp from the side: whoever wants to go in is not in anybody's way. lot: only while somebody lives there.
      const put = (l, at, q, lot) => { if (q && land.stands(q.x, q.z)) { l.push({ x: q.x, z: q.z, yaw: heading(q.x, q.z, at.x, at.z), at, lot }); return true; } return false; };
      if (site.village) for (const k of H.village.LOTS) for (const s of [-1, 1]) {
        const by = (u, d) => { const q = H.village.at(k, s * u, d); return { x: q.x, z: q.z }; }; [1.5, 1.8].some(u => put(out.door, { ...by(0, 0.3), y: 1.1 }, by(u, -0.8), k.n)); [1.2, 1.5, 1.8].some(u => put(out.lamp, { ...by(0.74, 0), y: 1.3 }, by(u, -0.75), k.n));
      } else {
        for (const g of Object.values(site.GATES)) for (const s of [-1, 1]) [1.2, 1, 0.8, 0.6].some(a => { const f = forward(heading(g.x, g.z, g.x * 0.5, g.z * 0.5) + s * a); return put(out.door, { x: g.x, y: 1.3, z: g.z }, { x: g.x + f.x * 2.75, z: g.z + f.z * 2.75 }); });
        for (const s of [-1, 1]) { put(out.lamp, { x: s * 2.7, y: 1.7, z: 15.3 }, { x: s * 2.7, z: 14 }); put(out.lamp, { x: s * 8.7, y: 1.6, z: 15.2 }, { x: s * 8.4, z: 13.9 }); }
      }
      for (const q of spots) if (q.look && q.look.what === 'sea' && land.stands(q.x, q.z)) out.shore.push({ x: q.x, z: q.z, yaw: q.yaw });
      for (const q of spots) if (q.seat) out.bench.push(q); else if (q.open || q.kind === 'look') { if (land.stands(q.x, q.z)) out.path.push({ x: q.x, z: q.z, yaw: q.yaw, sea: !!q.look && q.look.what === 'sea' }); }
      lands.set(zone, out); return out;
    }
    // Inside: only of the room that stands around me.
    let inner = null;
    function inside() {
      if (inner) return inner; const out = { art: [], wall: [], window: [], path: [], bench: [], door: [] };
      const doors = world.doors, clear = (q, r = 1.25) => { const s = world.settle(q.x, q.z, H.BODY_R); return !far(s, q, 0.04) && doors.every(d => far(d, q, r)); };
      const views = world.arts.map(a => a.stand).filter(Boolean), open = q => views.every(v => far(v, q, 0.55));
      for (const a of world.arts) if (!a.lead) out.art.push(a);
      for (const q of world.catSpots) if (clear(q)) { out.wall.push({ x: q.x, z: q.z, yaw: q.yaw }); }
      for (const w of world.windows || []) { const f = forward(w.yaw), n = out.window.length; for (const [u, d] of [[0.85, 1.45], [-0.85, 1.45], [1.15, 0.8], [-1.15, 0.8], [0, 1.6]]) { const q = { x: w.x - f.x * d - f.z * u, z: w.z - f.z * d + f.x * u }; if (out.window.length - n < 2 && clear(q) && open(q)) out.window.push({ ...q, yaw: heading(q.x, q.z, w.x, w.z), at: { x: w.x, y: 1.6, z: w.z } }); } }
      for (const d of more ? doors : []) for (const s of [-1, 1]) { const f = forward(d.yaw), q = { x: d.x - f.x * 0.9 - f.z * s * 1.2, z: d.z - f.z * 0.9 + f.x * s * 1.2 }; if (clear(q) && open(q)) { out.door.push({ ...q, yaw: heading(q.x, q.z, d.x, d.z), at: { x: d.x, y: 1.3, z: d.z } }); break; } }
      for (const q of world.catWalk) if (clear(q) && open(q)) out.path.push({ x: q.x, z: q.z, yaw: heading(q.x, q.z, 0, 0) });
      for (const s of world.seats) { if (s.near === 0) continue; const f = forward(s.yaw), q = { x: s.x + f.x * 0.62, z: s.z + f.z * 0.62 }; if (!far(world.settle(q.x, q.z, H.BODY_R - 0.03), q, 0.04)) out.bench.push({ ...q, yaw: s.yaw, seat: s, top: s.top || s.y }); }
      return (inner = out);
    }
    // Before a picture, a little to the side: from the middle somebody may be looking at it.
    function byArt(a, doing, side) {
      const f = forward(a.yaw), out = standOff(doing) * Math.cos(ASIDE), u = side * standOff(doing) * Math.sin(ASIDE), q = { x: a.x - f.x * out - f.z * u, z: a.z - f.z * out + f.x * u }, s = world.settle(q.x, q.z, H.BODY_R);
      if (far(s, q, 0.12) || world.doors.some(d => !far(d, s, 1.1))) return null; return { x: s.x, z: s.z, yaw: heading(s.x, s.z, a.x, a.z), art: a, at: { x: a.x, y: a.y, z: a.z } };
    }

    // ---------- what, and where ----------
    // The middle of where it is about in its k-th spell: once round the garden in a stay, from the gate and back to it.
    function about(o, k, zone) {
      if (o.key === 'mulgyeol') return { x: 0, z: -13 };                    // (never far from the water)
      const n = STAY[o.key], s = Math.floor(k / n), i = k - s * n, way = part(`${o.key}/${s}`) < 0.5 ? 1 : -1, a = (zone > 100 ? 0 : PI) + way * TAU * (i + 0.5) / n, wide = zone > 100 ? [10.5, 6.5] : [10, 8.5]; return { x: Math.cos(a) * wide[0], z: Math.sin(a) * wide[1] };
    }
    const least = (l, seed, worth) => { let best = null, low = Infinity; l.forEach((q, i) => { const w = worth(q); if (w == null) return; const v = w + 4 * part(`${seed}.${i}`); if (v < low) { low = v; best = q; } }); return best; };
    // Where those before it in the list are meanwhile: not on top of them.
    function others(o, id, from, to) {
      const out = []; for (const e of all) { if (e === o) break; for (const k of new Set([cellAt(e, from), cellAt(e, to)])) if (roomOf(e, k) === id) { const c = chosen(e, k); if (c && c.q) out.push(c.q); if (c && c.then) out.push(c.then.q); } } return out;
    }
    // Whether anybody lives behind that gate, as far as I know: everybody in the village knows the same.
    const lived = (p, id) => { if (!p.lot || !room || room.id !== id) return true; const k = (world.lots || []).find(q => q.n === p.lot); return !k || (!!k.state && k.state !== 'free'); };
    const plantAt = n => { const g = garden(), p = (g && g.plants && g.plants.find(k => k.plot === n)) || null; return p && p.at && G.at && G.at(p) !== G.plot(n) ? null : p; };       // (not one its owner has moved away from there: everybody in this village knows that)
    function wishes(o, k, id) {
      const zone = zoneOf(id), mid = skyAt(cellFrom(o, k) + 34).kind, usual = USUAL[o.key], may = d => { const x = doingOf.get(d); return !x.skies || x.skies.includes(mid); }, out = [];
      if (forced && (!doingOf.get(forced).who || doingOf.get(forced).who === o.key)) out.push(forced);
      if (P.of(o.key).more) {
        const wet = zone && mid === 'rain', l = usual.filter(d => !(wet && doingOf.get(d).where === 'bench')); if (wet && o.key === 'sopo') out.push('shield');
        if (o.key === 'byeol') { if ((mid === 'stars' || mid === 'dusk') && k % 5 !== 4) out.push('lamp'); if (mid === 'dawn') out.push('snuff'); if (zone && may('doze') && k % 5 !== 4) out.push('doze'); }
        if (zone && OF_SKY[mid] && (k + o.n) % 3 === 0) out.push(OF_SKY[mid]);
        const had = nth(o.key, usual, k - 1); for (let i = 0; i < 2 * usual.length; i++) { const d = nth(o.key, usual, k + i); if (l.includes(d) && may(d) && d !== had && !out.includes(d)) out.push(d); }
        return out.concat({ sopo: 'sort', byeol: 'polish', mulgyeol: 'weather' }[o.key], 'stretch');
      }
      if (o.key === 'bopul') {
        const l = zone ? usual : INDOORS, had = nth(o.key, l, k - 1); for (let i = 0; i < l.length; i++) { const d = nth(o.key, l, k + i); if (may(d) && !(zone && mid === 'rain' && d === 'sit') && d !== had && !out.includes(d)) out.push(d); }
        return out.concat('lost', 'stretch');
      }
      if (zone) {
        if (mid === 'rain' && o.key === 'salgu') out.push('leaf'); if (mid === 'rain' && o.key === 'saesun' && k % 2 === 0) out.push('rainy');
        if (OF_SKY[mid] && (k + o.n) % (mid === 'stars' ? 2 : 3) === 0) out.push(OF_SKY[mid]);
      } else if (mid !== 'clear' && mid !== 'dawn' && k % 3 === 0) out.push('sea');
      // (what it would have liked to do the last time comes last)
      const had = nth(o.key, usual, k - 1); for (let i = 0; i < usual.length; i++) { const d = nth(o.key, usual, k + i); if (may(d) && d !== had && !out.includes(d)) out.push(d); }
      return out.concat(may(had) ? had : [], 'stretch');
    }
    // One of the cats that rests while it is there, and where to stand beside it.
    function catFor(o, k, zone, doing, busy) {
      const C = cats(); if (!C || !C.planned || !H.catPlan) return null; const from = cellFrom(o, k), end = cellFrom(o, k + 1), A = about(o, k, zone), { land } = groundOf(zone); let best = null, low = Infinity;
      for (const { key } of H.catPlan.KINDS) {
        const c = C.planned(key, from + 34); if (!c || c.zone !== zone || !c.how || (doing === 'brush' && !c.lies)) continue; const a = Math.max(c.from, from + 6), b = Math.min(c.until, end), d = apart(c, A) + 6 * part(`${o.key}-${k}-${key}`); if (b - a < 18 || d > 15 || d >= low) continue;
        const up = c.seat != null, gap = standOff(doing) + (up ? 0.12 : 0), turns = up ? [0, 0.4, -0.4] : [0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.5, -2.5]; let q = null;
        for (const by of turns) { const f = forward(c.yaw + by), s = { x: c.x + f.x * gap, z: c.z + f.z * gap }; if (up || land.stands(s.x, s.z) ? land.clear({ x: s.x - 0.17, z: s.z }, { x: s.x + 0.17, z: s.z }) : false) { q = { ...s, yaw: heading(s.x, s.z, c.x, c.z) }; break; } }
        if (!q || busy.some(e => !far(e, q, 1.5)) || !land.way(A, q)) continue; low = d; best = { q, cat: { kind: key, x: c.x, y: c.y, z: c.z, yaw: c.yaw, from: c.from, until: c.until }, at: { x: c.x, y: c.y + 0.16, z: c.z } };
      }
      return best;
    }
    // What it does in its k-th spell, and at which place q: { room, doing, q, at, cat, plot, art }. q is null in a room of the hall I am not in.
    function chosen(o, k) {
      if (o.picks.has(k)) return o.picks.get(k);
      const id = roomOf(o, k), zone = zoneOf(id), none = { room: id, doing: null, q: null }; if (!id || (!zone && !(room && room.id === id && world.room === room))) return none;
      const seed = `${o.key}~${k}`, from = cellFrom(o, k), busy = others(o, id, from + 10, from + SPELL - 5), free = q => busy.every(e => far(e, q, 1.7)), A = zone ? about(o, k, zone) : null, off = q => (A ? apart(q, A) : 0); let c = null;
      for (const doing of wishes(o, k, id)) {
        const { where } = doingOf.get(doing);
        if (where === 'table' && zone) { if (shop && zone === shop.zone) c = { doing, q: shop.keeper, at: shop.table }; }
        else if (where === 'table' && doing !== 'lost') continue;
        else if (where === 'door' || where === 'lamp') {
          // The nearest that is free; then on to another one not far from it, if there is time for that.
          const l = ((zone ? groundOf(zone) : inside())[where] || []).filter(p => free(p) && lived(p, id)), first = least(l, seed, off); if (!first) continue; c = { doing, q: first, at: first.at };
          const on = roomOf(o, k + 1) === id ? least(l, seed + '>', p => { const d = apart(p, first); return apart(p.at, first.at) < 1.5 || d < HOPS[0] || d > HOPS[1] ? null : d; }) : null; if (on) c.then = { q: on, at: on.at };
        }
        else if (where === 'cat') { c = zone ? catFor(o, k, zone, doing, busy) : null; if (c) c = { doing, ...c }; }
        else if (where === 'art') { if (zone) continue; const a = least(inside().art, seed, () => 0), side = part(seed + '|') < 0.5 ? 1 : -1, q = a && (byArt(a, doing, side) || byArt(a, doing, -side)); if (q && free(q)) c = { doing, q, art: a, at: q.at }; }
        else if (where === 'plant') {
          if (!zone) continue; const g = garden(), here = g && g.zone === zone, reach = doing === 'whisper' ? 1.75 : 1.05;
          const q = least(groundOf(zone).plant, seed, p => (p.d > reach || !free(p) || (here && !plantAt(p.plot)) || (doing === 'prune' && here && plantAt(p.plot).stage < 2) ? null : off(p))); if (q) c = { doing, q, plot: q.plot, at: { x: q.x0, y: 0.12, z: q.z0 } };
        } else {
          const g = zone ? groundOf(zone) : inside(), l = g[where] || g.path, sea = doing === 'sunset' && l.some(q => q.sea), nap = doing === 'doze' ? Math.floor(k / 5) * 5 : k, A = zone ? about(o, nap, zone) : null, off = q => (A ? apart(q, A) : 0);      // (asleep it stays on its bench)
          const q = least(l, `${o.key}~${nap}`, p => (!free(p) || (p.seat && catOn(p.seat.id, from)) ? null : (o.key === 'bopul' && zone ? 2 * apart(p, shop) : off(p)) + (sea && !p.sea ? 9 : 0)));
          if (q) { const f = forward(q.yaw); c = { doing, q: doing === 'sunset' || doing === 'stars' ? { ...q, yaw: doing === 'sunset' ? 0 : q.yaw } : q, at: doing === 'weed' || doing === 'gather' ? { x: q.x + f.x * standOff(doing), y: 0, z: q.z + f.z * standOff(doing) } : doing === 'sunset' ? { x: q.x, y: 1.3, z: q.z - 40 } : q.at || null }; }
        }
        if (c) break;
      }
      const out = c ? { room: id, cat: null, plot: 0, art: null, ...c } : none; if (o.picks.size > 12) o.picks.clear(); o.picks.set(k, out); return out;
    }
    function catOn(seat, from) { const C = cats(); if (!C) return false; if (!C.planned || !H.catPlan) return !!C.sitsOn && C.sitsOn(seat); return [8, 28, 48, 68].some(t => H.catPlan.KINDS.some(({ key }) => { const c = C.planned(key, from + t); return c && c.seat === seat; })); }

    // ---------- the ways ----------
    // The door from one room to another as it is at the moment t: inside, looking out.
    function door(id, other, t) {
      const zone = zoneOf(id);
      if (zone === 1 && other && !zoneOf(other)) { const g = G.GATES.hall; return { x: g.x + 0.55, z: g.z - 1.1, yaw: PI }; }
      if (zone) { const g = G.site(zone).GATES[zoneOf(other) > zone ? 'back' : 'next'], s = Math.sign(g.x); return { x: g.x - s * 1.0, z: g.z, yaw: s < 0 ? PI / 2 : -PI / 2 }; }
      const l = world.doors, d = (world.doorTo && world.doorTo(other, t * 1000)) || l[hash(`${id}|${other}`) % (l.length || 1)]; if (!d) { const q = world.catSpots[0] || world.spawn; return { x: q.x, z: q.z, yaw: q.yaw }; }
      const f = forward(d.yaw); return { x: d.x - f.x * 0.42, z: d.z - f.z * 0.42, yaw: d.yaw };
    }
    function wayTo(id, a, b) {
      const zone = zoneOf(id);
      if (shop && zone === shop.zone) { const from = tucked(a), to = tucked(b); if (from && to) return [{ x: b.x, z: b.z }]; if (from) return [{ ...shop.back }, ...wayTo(id, shop.back, b)]; if (to) return [...wayTo(id, a, shop.back), { x: b.x, z: b.z }]; }
      const l = zone && groundOf(zone).land.way(a, b); if (l) return l;
      if (room && room.id === id) try { const r = world.route(a.x, a.z, b.x, b.z); if (r && r.length) return [...r.filter((q, i) => i < r.length - 1 && far(q, b, 0.2)), { x: b.x, z: b.z }]; } catch (e) { console.error('hall folk route error:', e); }
      return [{ x: b.x, z: b.z }];
    }
    const longOf = (p, l) => l.reduce((s, q, i) => s + apart(q, i ? l[i - 1] : p), 0);
    // Up from the bench, on to the floor before it.
    function down(sc) { const s = sc.p.seat; if (!s) return; const f = forward(s.yaw); sc.hop({ x: s.x + f.x * 0.62, z: s.z + f.z * 0.62 }, null); }
    function leave(sc, id, other, t) { down(sc); const g = door(id, other, t), way = wayTo(id, sc.p, g); sc.go(way, clamp(longOf(sc.p, way) / 22, V, HASTE)); sc.turn(g.yaw); sc.add('out', POP); sc.gone = true; return sc; }

    // ---------- what it does ----------
    // Goes on with script sc to where it is in its k-th spell, and does what it does there until that is over.
    function follow(o, sc, k) {
      let c = chosen(o, k), q = c.q; const end = cellFrom(o, k + 1), next = roomOf(o, k + 1), out = next !== c.room; sc.k = k; sc.room = c.room; if (!q) return sc.add('do', Math.max(0.1, end - sc.end));
      let stop = end; if (out) { const g = door(c.room, next, end), len = longOf(q, wayTo(c.room, q, g)); stop -= len / clamp(len / 22, V, HASTE) + 2.4 + (q.seat ? HOP : 0); }
      if (sc.at !== q) {
        down(sc); if (far(sc.p, q, 0.03)) { const way = wayTo(c.room, sc.p, q); sc.go(way, clamp(longOf(sc.p, way) / 26, V, HASTE)); }
        if (q.seat) { sc.turn(q.yaw); sc.hop(q.seat, q.seat); } sc.at = q;
      }
      // Two doors, or two lamps: a while at the first of them (where it may be already), then over to the other.
      if (c.then) {
        sc.turn(q.yaw); sc.add('do', TWICE[c.doing], { at: c.at, art: null, plot: 0, cat: null, doing: lasts(c.doing, sc.end) - sc.end > 5 ? c.doing : instead(o, c, sc.end) }); const way = wayTo(c.room, sc.p, c.then.q);
        sc.go(way, clamp(longOf(sc.p, way) / 6, V, HASTE)); c = { ...c, ...c.then }; q = sc.at = c.q;
      }
      sc.turn(q.yaw); act(o, sc, c, stop, k); if (out) leave(sc, c.room, next, end);
      return sc;
    }
    // Something else at the same place, when it cannot go on with what it does: the rain has begun, or the cat has got up.
    function instead(o, c, t) {
      const { kind } = skyAt(t), zone = zoneOf(c.room), q = c.q; if (q.seat) return 'sit'; if (o.key === 'bopul') return 'lost'; if (zone && kind === 'rain' && o.key === 'sopo') return 'shield';
      if (P.of(o.key).more && !(zone && OF_SKY[kind] && kind !== 'dusk')) return { sopo: 'sort', byeol: 'polish', mulgyeol: 'gaze' }[o.key];
      if (zone && kind === 'rain' && o.key === 'saesun') return 'rainy'; if (zone && OF_SKY[kind] && kind !== 'dusk') return OF_SKY[kind]; if (c.plot) return 'whisper'; return o.key === 'salgu' ? (c.cat ? 'call' : 'count') : o.key === 'yeobaek' ? 'note' : null;
    }
    function act(o, sc, c, stop, k) {
      const r = rng(hash(`${o.key}*${k}`)), left = () => stop - sc.end, about = { at: c.at || null, art: c.art || null, plot: c.plot || 0, cat: null }; let round = 0;
      const does = (doing, dur, more) => sc.add('do', left() - dur < 2.5 ? left() : dur, { ...about, doing, ...more });
      if (c.cat) {
        // It comes before the cat does: it calls it. (And there it comes, though not because of that.)
        const from = c.cat.from + 0.8, until = Math.min(stop, c.cat.until - 0.4); if (from - sc.end > 1.5) does('call', Math.min(left(), from - sc.end));
        if (until - sc.end > 5) sc.add('do', until - sc.end, { ...about, doing: c.doing, cat: c.cat }); c = { ...c, doing: null };
      }
      while (left() > 0 && round++ < 6) {
        let doing = c.doing; if (!doing || lasts(doing, sc.end) - sc.end < 5) { doing = instead(o, c, sc.end); if (doing && doing !== c.doing && lasts(doing, sc.end) - sc.end < 5) doing = null; }
        if (left() < 3 || (!doing && left() < 8)) { sc.add('do', left(), {}); break; }
        // (what would be left after it and the stretch is hardly worth beginning)
        const long = lerp(DOES[0], DOES[1], r()), all = left() - long < 18 && left() < DOES[1] + 2 ? left() : long; does(doing, Math.min(all, lasts(doing, sc.end) - sc.end, left())); const again = doing;
        // A stretch in between, and it goes on.
        if (left() > 8 && !c.q.seat && again !== 'rainy') sc.add('do', Math.min(5, left()), { doing: 'stretch' });
      }
    }
    const last1 = c => (c.then ? c.then.q : c.q);           // where it is in the end
    // Its k-th spell as it was planned.
    function spell(o, k) {
      if (o.kept.has(k)) return o.kept.get(k);
      const c = chosen(o, k), t = cellFrom(o, k), was = roomOf(o, k - 1), p = was === c.room ? last1(chosen(o, k - 1)) : null; let sc;
      if (p) { sc = script(t, p.seat ? { x: p.seat.x, z: p.seat.z, yaw: p.yaw, seat: p.seat } : p); sc.at = p; }
      else { const g = c.q ? door(c.room, was, t) : { x: 0, z: 0, yaw: 0 }; sc = script(t, { x: g.x, z: g.z, yaw: g.yaw + PI }); if (was !== c.room) sc.add('in', POP); }
      follow(o, sc, k); if (o.kept.size > 5) o.kept.clear(); o.kept.set(k, sc); return sc;
    }
    // From p, where it stands at the moment t, back to where it is to be by now, or if there is hardly time left for that, next.
    function rejoin(o, t, p) {
      let k = cellAt(o, t); const id = room.id, sc = script(t, p); sc.room = id; sc.mine = true;
      if (roomOf(o, k) !== id) { sc.k = k; return leave(sc, id, roomOf(o, k), t); }
      const c = chosen(o, k), rest = cellFrom(o, k + 1) - t; if (c.q && rest < 14 + apart(p, c.q) / V) { if (roomOf(o, k + 1) !== id) { sc.k = k; return leave(sc, id, roomOf(o, k + 1), t); } k++; }
      const q = chosen(o, k).q; if (p.seat && q && q.seat && q.seat.id === p.seat.id) sc.at = q;      // (it is on that bench already)
      return follow(o, sc, k);
    }
    // What it follows at the moment t.
    function active(o, t) {
      for (let n = 0; o.own && t >= o.own.end; n++) o.own = n < 3 && !o.own.gone && o.own.end > cellFrom(o, o.own.k + 1) + 0.1 ? rejoin(o, o.own.end, o.own.p) : null;
      return o.own || spell(o, cellAt(o, t));
    }

    // ==================== every frame ====================
    const view = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(), eye = world.camera.position;
    const sees = p => { ball.center.set(p.x, 0.6, p.z); ball.radius = 1.1; return view.intersectsSphere(ball); };
    function show(o, on) { if (o.on === on) return; o.on = on; if (on) root.add(o.body.root); else { root.remove(o.body.root); o.said = null; o.step = null; } }
    function drop(o) { if (o.body) show(o, false); o.own = o.last = o.frozen = o.step = o.said = o.past = null; o.held = o.eyes = false; o.sat = o.stood = null; o.fresh = true; o.speed = o.watched = 0; o.push.x = o.push.z = o.off.x = o.off.z = o.off.yaw = 0; }
    // The cat it is with, if it is really there: it may have run up to somebody, or live with me by now.
    function catBy(c) { const C = cats(), l = (C && C.here) || []; const k = l.find(e => e.kind === c.kind); return k && !far(k, c, 0.5) && k.state !== 'walk' && k.state !== 'hop' ? k : null; }
    // Where a hand strokes it: down its back and to its head again.
    function stroke(c) { return () => { const k = catBy(c); if (!k) return null; const f = forward(c.yaw), u = (performance.now() / 1000 / 1.7) % 1, w = u < 0.64 ? smooth(u / 0.64) : 1 - smooth((u - 0.64) / 0.36), s = lerp(0.12, -0.13, w); return { x: k.x + f.x * s, y: k.y + 0.24 + (u < 0.64 ? 0 : 0.07 * Math.sin(PI * (u - 0.64) / 0.36)), z: k.z + f.z * s }; }; }
    function crowdOf() { return actors && actors.people && actors.people.length ? actors.people : actors && actors.me ? [actors.me] : []; }

    function drive(o, t, dt, crowd) {
      const b = o.out, sc = active(o, t); let s = stepAt(sc, t);
      if (!o.frozen && (sc.room !== room.id || (s.kind === 'out' && t >= s.from + s.dur - 0.01) || !sc.steps.length)) { if (!o.fresh || o.on) drop(o); return false; }
      if (o.held && !o.frozen && s.kind !== 'hop' && s.kind !== 'in') { const p = placed(s, t - s.from); o.frozen = o.fresh ? { ...p, seat: s.seat } : { x: o.at.x, z: o.at.z, yaw: o.at.yaw, seat: s.seat }; o.push.x = o.push.z = 0; }
      const f = o.frozen, me = crowd[0]; let p = f ? { x: f.x, z: f.z, yaw: f.yaw } : placed(s, t - s.from), seat = f ? f.seat : s.seat;
      // Somebody sits where it wants to: it stays on its feet before the bench.
      if (!f && s.seat) { if (o.sat !== s.seat.id && (o.stood === s.seat.id || crowd.some(c => c.seat === s.seat.id))) { const w = forward(s.seat.yaw); o.stood = s.seat.id; o.sat = null; p = { x: s.seat.x + w.x * 0.62, z: s.seat.z + w.z * 0.62, yaw: s.yaw }; seat = null; } else o.sat = s.seat.id; }
      else if (!f) { if (s.kind === 'hop' && o.stood) p = { x: s.tx, z: s.tz, yaw: s.yaw }; else if (s.kind !== 'hop') o.sat = o.stood = null; }
      if (f && !f.seat && me) { f.yaw += clamp(turnTo(heading(f.x, f.z, me.x, me.z), f.yaw), -TURN * dt, TURN * dt); }
      // What it has walked off the plan it makes up for little by little. Somebody in its way it walks round; where it stands it makes room.
      const off = o.off, push = o.push; if (o.fresh || f) off.x = off.z = off.yaw = 0; else if (o.last && sc !== o.last) { off.x = o.at.x - push.x - p.x; off.z = o.at.z - push.z - p.z; off.yaw = turnTo(o.at.yaw, p.yaw); if (Math.hypot(off.x, off.z) > 2.5) off.x = off.z = 0; }
      o.last = sc; const d = Math.hypot(off.x, off.z), k = d > 1e-4 ? Math.max(0, 1 - 0.7 * dt / d) : 0; off.x *= k; off.z *= k; off.yaw = Math.sign(off.yaw) * Math.max(0, Math.abs(off.yaw) - TURN * dt);
      let px = 0, pz = 0; const walks = s.kind === 'walk' && !f, w = forward(p.yaw);
      if (!f && !seat && !tucked(p)) for (const c of crowd) {
        const dx = p.x - c.x, dz = p.z - c.z, e = Math.hypot(dx, dz); if (e > 1.9) continue;
        if (walks) { const ahead = -(dx * w.x + dz * w.z), by = dz * w.x - dx * w.z, k = 0.72 - Math.abs(by); if (ahead < -0.6 || k <= 0) continue; const side = by >= 0 ? k : -k, much = 1 - smooth((ahead - 0.9) / 0.9); px -= w.z * side * much; pz += w.x * side * much; }
        else if (e < 0.6) { px += (e > 0.02 ? dx / e : 1) * (0.6 - e); pz += (e > 0.02 ? dz / e : 0) * (0.6 - e); }
      }
      // (A mat is large and the way bends: the side it has begun to go round it by, it keeps to.)
      if (!f && !seat && !tucked(p)) for (const c of mats) {
        const dx = p.x - c.x, dz = p.z - c.z, e = Math.hypot(dx, dz), r = MAT + 0.25; if (e > r + 3) { if (o.past && o.past.c === c) o.past = null; continue; }
        if (walks) { const ahead = -(dx * w.x + dz * w.z), by = dz * w.x - dx * w.z, s1 = o.past && o.past.c === c ? o.past.s : by >= 0 ? 1 : -1, k = r - s1 * by, much = k > 0 ? 1 - smooth((ahead - r - 0.3) / 2.6) : 0;
          if (ahead > -r && ahead < r + 2.9 && Math.abs(by) < r) o.past = o.past && o.past.c === c ? o.past : { c, s: s1 }; if (ahead > -r) { px -= w.z * s1 * k * much; pz += w.x * s1 * k * much; }
          const qx = dx + px, qz = dz + pz, d1 = Math.hypot(qx, qz); if (d1 < r && d1 > 0.02) { px += qx / d1 * (r - d1); pz += qz / d1 * (r - d1); }
        }
        else if (e < r) { px += (e > 0.02 ? dx / e : 1) * (r - e); pz += (e > 0.02 ? dz / e : 0) * (r - e); }
      }
      if (px || pz) { const q = world.settle(p.x + px, p.z + pz, 0.28); px = q.x - p.x; pz = q.z - p.z; }
      const go = Math.hypot(px - push.x, pz - push.z), most = (mats.length ? 1.6 : 1.1) * dt; if (go > most) { push.x += (px - push.x) / go * most; push.z += (pz - push.z) / go * most; } else { push.x = px; push.z = pz; }
      const x = p.x + off.x + push.x, z = p.z + off.z + push.z, yaw = p.yaw + off.yaw, moved = s.kind === 'hop' && !f ? 0 : Math.hypot(x - o.at.x, z - o.at.z) / Math.max(dt, 0.001);
      o.speed = o.fresh ? (walks ? V : 0) : lerp(o.speed, moved, 1 - Math.exp(-dt * 12)); if (o.speed < 0.03) o.speed = 0; o.at.x = x; o.at.z = z; o.at.yaw = yaw;
      o.size = f ? 1 : s.kind === 'in' ? smooth((t - s.from) / POP) : s.kind === 'out' ? 1 - smooth((t - s.from) / POP) : 1;
      // Somebody looks at the picture it is busy with: it leaves them alone with it.
      o.watched = !f && s.art && s.doing && crowd.some(c => !c.walking && world.artAt(c.x, c.z) === s.art) ? o.watched + dt : 0;
      // (not at once: whoever comes up to it may want to talk to it)
      if (o.watched > 10) { o.watched = 0; const n = sc.k + 1; if (!sc.shy && roomOf(o, n) === room.id && chosen(o, n).q) { const l = script(t, { x: p.x, z: p.z, yaw: p.yaw }); l.mine = l.shy = true; o.own = follow(o, l, n); } }

      b.x = x; b.z = z; b.y = seat ? Math.max(0, seat.y - H.RIG.body.bottom) : 0; b.yaw = yaw; b.seat = seat ? seat.yaw : null; b.walking = o.speed > 0.15; b.at = !b.walking && zoneOf(room.id) === 1 && tucked(b) ? 'table' : null; b.sky = skyAt(t).kind; b.picnic = mats.some(q => !far(q, b, 4.5));
      let doing = f || s.kind !== 'do' ? null : s.doing; const cat = doing && s.cat ? catBy(s.cat) : null; if (s.cat && doing && !cat) doing = 'call'; if (!f && s.seat && s.kind === 'do') doing = seat ? (s.doing === 'doze' ? 'doze' : 'sit') : null;
      b.doing = doing; b.art = (!f && s.kind === 'do' && s.art) || null; b.cat = cat ? cat.kind : null; b.plant = !f && s.kind === 'do' && s.plot ? plantAt(s.plot) : null;
      dressed(o, s, t, dt, doing, seat, !!f, me); o.fresh = false; return true;
    }
    // Its body, as long as I can see it.
    function dressed(o, s, t, dt, doing, seat, held, me) {
      const B = o.body; if (!B) return; const c = o.at, mx = me ? me.x - eye.x : 0, mz = me ? me.z - eye.z : 0, mine = Math.hypot(mx, mz), dist = Math.hypot(c.x - eye.x, c.z - eye.z);
      o.hidden = !!me && dist < (o.hidden ? 2.3 : 2) && dist < mine - 0.4;      // right before the lens: as js/hall-actors.js does (clearView)
      if (!sees(c) || o.size < 0.02 || o.hidden) { if (!o.hidden || !o.on) { show(o, false); return; } }
      const again = !o.on; show(o, true); B.root.visible = !o.hidden; B.root.position.set(c.x, 0, c.z); B.root.rotation.y = c.yaw; B.root.scale.setScalar(Math.max(0.02, o.size));
      B.setMotion({ speed: o.speed, seat: seat ? seat.y : 0 });
      // (how large a picture is, is known once it has come)
      // Said once it stands there; setting off, it is cut short by itself and has to be said again.
      if (o.speed > 0.12 && o.said) { o.said = null; }
      if (doing !== o.said && (doing ? o.speed < 0.08 : true)) { const a = s.art, at = doing === 'call' && s.cat ? { x: s.cat.x, y: 0.1, z: s.cat.z } : a ? { x: a.x, y: a.y, z: a.z, w: a.w, h: a.h } : s.at; B.do(doing, doing ? { at: at || null, hand: s.cat ? stroke(s.cat) : null, seat: seat ? seat.y : 0 } : {}); o.said = doing; }
      const near = me && Math.hypot(me.x - c.x, me.z - c.z) < 2.8, look = held || (near && (!doing || doing === 'sit' || doing === 'count' || doing === 'stretch') && o.speed < 0.1); if (look) B.lookAt(me.x, me.z); else if (o.eyes) B.lookAt(null); o.eyes = look;
      if (again) for (let i = 0; i < 4; i++) B.update(0.3); B.update(dt); o.out.high = B.height() + (seat ? seat.y - H.RIG.body.bottom : 0);
    }
    let mats = [], lots = ''; const guests = [];           // guests: those of join()
    function update(dt, now = Date.now()) {
      for (const g of guests) if (g.update) g.update(dt, now);
      const t = now / 1000; list.length = 0; if (!room || world.room !== room) return; dt = dt || 0.016; const spread = picnic(); mats = (spread && spread.here) || [];
      // (whose houses there are is known only a moment after I have come in)
      if (more && zoneOf(room.id) > 100) { const now1 = (world.lots || []).map(k => (k.state && k.state !== 'free' ? 1 : 0)).join(''); if (now1 !== lots) { lots = now1; for (const o of all) { o.kept.clear(); o.picks.clear(); } } }
      M.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse); view.setFromProjectionMatrix(M);
      const none = zoneOf(room.id) > 0 && !world.sky; if (none !== bare) { bare = none; for (const o of all) { o.kept.clear(); o.picks.clear(); } }
      const crowd = crowdOf(), jumped = last >= 0 && (t < last || t - last > 0.8);
      for (const o of all) {
        if (jumped && !o.held) { drop(o); }
        try { if (drive(o, t, dt, crowd)) { list.push(o.out); if (!o.body && t - made > 0.15) { made = t; o.body = H.folkBody.create({ THREE, who: o.key }); } } } catch (e) { if (!o.failed) { o.failed = true; console.error('hall folk error:', o.key, e); } drop(o); }
        // Out of my sight it simply is where the plan has it.
        if (o.own && !o.held && !o.own.shy && !sees(o.at)) { const k = cellAt(o, t); if (roomOf(o, k) === room.id ? !sees(placed(stepAt(spell(o, k), t), t - stepAt(spell(o, k), t).from)) : true) { const p = o.own; o.own = null; o.last = null; o.fresh = true; if (p.gone) drop(o); } }
      }
      for (const g of guests) if (g.on) list.push(g.out);
      world.folk = list; carry(); last = t;
    }
    // The light somebody carries about in the evening (js/hall-sky-lamps.js, set): world.carried is the same array until it has moved.
    const flame = { x: 0, y: 0, z: 0 };
    function carry() {
      const s = world.sky, o = s && s.lamps > 0 && zoneOf(room.id) > 0 ? all.find(k => k.body && k.body.lamp && k.body.root.parent && list.includes(k.out) && k.body.lamp(flame)) : null, was = world.carried ? world.carried[0] : null;
      if (!o) { world.carried = null; return; }
      if (!was || was.id !== o.key || Math.hypot(was.x - flame.x, was.y - flame.y, was.z - flame.z) > 0.01) world.carried = [{ id: o.key, x: flame.x, y: flame.y, z: flame.z, r: 1.1, color: 0xffd27a }];
    }
    function enter(next) {
      hush(); for (const o of all) { drop(o); o.kept.clear(); o.picks.clear(); } list = []; world.folk = list; world.carried = null; last = -1; inner = null; room = next || null; for (const p of plates) p.el.classList.remove('on'); for (const g of guests) if (g.enter) g.enter(room); if (!room) return; survey();
      // Everybody who is here is there from the first picture on.
      bare = zoneOf(room.id) > 0 && !world.sky; const t = Date.now() / 1000; for (const o of all) if (!o.body && roomOf(o, cellAt(o, t)) === room.id) { o.body = H.folkBody.create({ THREE, who: o.key }); break; }
    }

    // ==================== the names, and what they say ====================
    // Made with the page, each with its own layer: only transform and opacity ever change.
    const before = (stage && (stage.querySelector('.hall-tag') || stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels'))) || null;
    const make = cls => { const el = document.createElement('div'); el.className = cls; el.setAttribute('aria-hidden', 'true'); if (before) before.before(el); else if (stage) stage.append(el); return el; };
    const plateOf = o => {
      const el = make('hall-plate'), f = P.of(o.key), icon = document.createElement('span'), job = document.createElement('i'), name = document.createElement('b'); icon.className = 'hi hi-sprout'; job.textContent = P.word(f.job); name.textContent = P.word(f.name); el.append(icon, job, name); return { o, el, w: 0, h: 0, x: 0, y: 0 };
    }, plates = all.map(plateOf);
    const bubble = { el: make('hall-murmur'), text: document.createElement('span'), tail: document.createElement('u'), o: null, to: 0, w: 0, h: 0, x: 0, fresh: true, lean: null }; bubble.el.append(bubble.text, bubble.tail);
    function project(x, y, z, w, h) {
      const c = world.camera, A = c.matrixWorldInverse.elements, Q = c.projectionMatrix.elements, vx = A[0] * x + A[4] * y + A[8] * z + A[12], vy = A[1] * x + A[5] * y + A[9] * z + A[13], deep = -(A[2] * x + A[6] * y + A[10] * z + A[14]), k = deep > 0.3 ? 1 / deep : 0;
      // (Q[8], Q[9]: the picture is shifted when buttons come up below, js/hall-world.js, follow)
      return { x: (vx * Q[0] * k - Q[8] + 1) / 2 * w, y: (1 - vy * Q[5] * k + Q[9]) / 2 * h, deep, metre: Q[5] * k * h / 2 };
    }
    let top = 0, measured = 0;
    function place() {
      const w = stage.clientWidth, h = stage.clientHeight, t = performance.now();
      if (measured < 2 || t - measured > 1500) { measured = t; top = Math.max(8, ...[...stage.querySelectorAll('.hall-top,.hall-now')].map(e => e.getBoundingClientRect().bottom + 6)); for (const p of plates) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; } }
      const laid = [];
      for (const p of plates) {
        const o = p.o, on = list.includes(o.out) && !!o.body && o.size > 0.9 && !o.hidden; let see = 0;
        if (on) {
          const q = project(o.at.x, o.out.high + 0.1, o.at.z, w, h); see = q.deep > 0.3 && q.x > -p.w && q.x < w + p.w ? 1 - clamp((q.deep - FAR) / (GONE - FAR), 0, 1) : 0;
          if (see) { const size = clamp(1.14 - q.deep * 0.04, 0.74, 1), x = q.x; let y = q.y; const hit = laid.find(e => Math.abs(e.x - x) < (e.w + p.w * size) / 2 && Math.abs(e.y - y) < p.h * size); if (hit) y = hit.y - hit.h - 3; p.x = x; p.y = y; p.size = size; laid.push({ x, y, w: p.w * size, h: p.h * size }); p.el.style.transform = `translate3d(${(x - p.w / 2).toFixed(1)}px,${(y - p.h).toFixed(1)}px,0) scale(${size.toFixed(3)})`; }
        }
        const v = see.toFixed(2); if (v !== p.see) { p.see = v; p.el.style.opacity = v; } p.el.classList.toggle('on', see > 0.05);
      }
      const o = bubble.o; if (!o) return; const p = plates.find(q => q.o === o), q = project(o.at.x, o.out.high + 0.1, o.at.z, w, h);
      if (t > bubble.to || !list.includes(o.out) || q.deep > GONE) { hush(); return; }
      // Never on my own doll, or it would look as if I had said it: to the side of it, or above its head.
      const bw = bubble.w, bh = bubble.h, size = p.size || 1, base = (p.see > 0 ? p.y : q.y) - p.h * size - 9,      // (above its plate, wherever that had to go)
        me = actors.me, foot = project(me.x, 0, me.z, w, h), head = project(me.x, (me.doll ? me.doll.height() : 1.1) + (me.seat ? me.seat.y - H.RIG.body.bottom : 0) + 0.05, me.z, w, h), half = 0.36 * foot.metre + 6;
      const L = foot.x - half, R = foot.x + half, x0 = clamp(q.x, bw / 2 + 8, Math.max(bw / 2 + 8, w - bw / 2 - 8)), y0 = clamp(base, top + bh, h - 8), on = (x, y) => x - bw / 2 < R && x + bw / 2 > L && y - bh < foot.y && y > head.y; let x = x0, y = y0, see = q.x > -20 && q.x < w + 20 && q.deep > 0.3;
      if (see && foot.deep > 0.3 && on(x, y)) { const ways = [[L - bw / 2, y], [R + bw / 2, y], [x, head.y - 4]].filter(([u, v]) => u - bw / 2 > 4 && u + bw / 2 < w - 4 && v - bh > top - 2).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]; if (ways) [x, y] = ways; else see = false; }
      if (bubble.fresh) { bubble.dx = x - q.x; bubble.dy = y - q.y; } else { bubble.dx += (x - q.x - bubble.dx) * 0.25; bubble.dy += (y - q.y - bubble.dy) * 0.25; } if (see) bubble.fresh = false;
      bubble.el.classList.toggle('on', see); if (!see) return; const bx = q.x + bubble.dx, by = q.y + bubble.dy, lean = Math.round(clamp(q.x - bx, 20 - bw / 2, bw / 2 - 20));
      bubble.el.style.transform = `translate3d(${(bx - bw / 2).toFixed(1)}px,${(by - bh).toFixed(1)}px,0)`; if (lean !== bubble.lean) { bubble.lean = lean; bubble.tail.style.transform = `translateX(${lean}px) rotate(45deg)`; }
    }
    function hush() { bubble.o = null; bubble.el.classList.remove('on'); }
    function say(key, text, seconds) {
      const o = byKey.get(key); if (!o || !text || !list.includes(o.out)) return false; bubble.o = o; bubble.text.textContent = text; bubble.fresh = true; bubble.w = bubble.el.offsetWidth; bubble.h = bubble.el.offsetHeight + 8; bubble.to = performance.now() + 1000 * (seconds || clamp(1.8 + String(text).length * 0.09, 3, 7)); measured = 1; return true;
    }

    // ==================== what the page asks ====================
    function hold(key) {
      let ok = false;
      for (const o of all) {
        const want = o.key === key && list.includes(o.out); if (want) { const t = last, s = stepAt(active(o, t), t); if (s.kind === 'out' && !o.held) continue; ok = true; if (!o.held) { o.held = true; if (bubble.o === o) hush(); } continue; }
        if (!o.held) continue; o.held = false; const f = o.frozen; o.frozen = null; if (f && room) { const t = Date.now() / 1000; o.own = rejoin(o, t, { x: f.x, z: f.z, yaw: f.yaw, seat: f.seat }); o.last = null; o.off.x = o.off.z = o.off.yaw = 0; }
      }
      for (const g of guests) { const yes = g.key === key && g.on; if (yes) { ok = true; if (bubble.o && bubble.o.out === g.out) hush(); } if (g.hold) g.hold(yes); }
      return ok;
    }
    // Somebody without a day of its own: a name plate and a word now and then, as the others have (js/hall-dori.js).
    function join(one) { const o = { key: one.key, guest: true, out: one.out, at: one.at, body: true, size: 1, hidden: false }; guests.push(one); byKey.set(one.key, o); plates.push(plateOf(o)); measured = 1; }
    function next(key) {
      const o = byKey.get(key); if (!o || !list.includes(o.out)) return null; if (o.out.at === 'table') return { ...shop.stand }; const c = o.at, me = actors.me, a0 = Math.atan2(me.x - c.x, me.z - c.z), inYard = zoneOf(room.id); let best = null, low = Infinity;
      for (const d of [1.15, 1.4]) for (let i = 0; i < 16; i++) {
        const by = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * TAU / 16, q = { x: c.x + Math.sin(a0 + by) * d, z: c.z + Math.cos(a0 + by) * d }, s = world.settle(q.x, q.z, H.BODY_R);
        let w = apart(s, q) * 4 + Math.abs(by) * 0.35 + (d > 1.2 ? 0.2 : 0) + (apart(s, c) < 0.9 ? 6 : 0); for (const k of world.doors) if (!far(k, s, (k.reach || 0.95) + 0.5)) w += 8;
        if (inYard) { if (world.arts.length && world.artAt(s.x, s.z)) w += 1.5; } else for (const k of world.arts) if (k.stand && !far(k.stand, s, 0.55)) w += 1.2; if (o.out.seat != null) w += (1 - Math.cos(turnTo(heading(c.x, c.z, s.x, s.z), o.out.seat))) * 1.6;       // (before its bench, not behind the back of it)
        for (const p of crowdOf()) if (p !== crowdOf()[0] && !far(p, s, 0.8)) w += 1; for (const m of mats) if (!far(m, s, MAT)) w += 6; if (w < low) { low = w; best = s; }
      }
      return best && { x: best.x, z: best.z, yaw: heading(best.x, best.z, c.x, c.z) };
    }
    function where(key, now = Date.now()) {
      const o = byKey.get(key); if (!o) return null; if (o.guest) return room && list.includes(o.out) ? { room: room.id, zone: zoneOf(room.id), x: o.at.x, z: o.at.z } : null; if (!hall) survey(); const t = now / 1000, k = cellAt(o, t), id = roomOf(o, k), zone = zoneOf(id); if (room && room.id === id && Math.abs(t - last) < 1 && list.includes(o.out)) return { room: id, zone, x: o.at.x, z: o.at.z };
      if (!zone && !(room && room.id === id)) return { room: id, zone, x: null, z: null }; const s = stepAt(spell(o, k), t), p = placed(s, t - s.from); return { room: id, zone, x: p.x, z: p.z };
    }
    const folk = {
      root, get here() { return list; }, enter, update, place, hold, say, next, where, join,
      nearest(x, z) { let one = null, d = Infinity; for (const o of list) { const e = Math.hypot(o.x - x, o.z - z); if (e < d) { d = e; one = o; } } return one ? { one, d } : null; },
      // 'give', { thing: 'fruit' or the key of an item }: from its hands into mine.
      once(key, name, o) {
        const f = byKey.get(key); if (!f || !f.body || !f.on) return Promise.resolve(); const done = Promise.resolve(f.body.once(name, o));
        if (name === 'give' && o && o.thing && f.body.hands && actors.given) actors.given(to => f.body.hands(to), null, o.thing); return done;
      },
      sitsOn(id) { if (!room || last < 0) return false; return all.some(o => { if (o.frozen) return !!o.frozen.seat && o.frozen.seat.id === id; if (!list.includes(o.out)) return false; return [last, last + 4].some(t => { const l = o.own && t < o.own.end ? o.own : spell(o, cellAt(o, t)), s = l.room === room.id && l.steps.length ? stepAt(l, t) : null; return !!s && !!s.seat && s.seat.id === id; }); }); },
      dispose() { enter(null); for (const o of all) if (o.body) { o.body.dispose(); o.body = null; } for (const p of plates) p.el.remove(); bubble.el.remove(); world.folk = []; if (root.parent) root.parent.remove(root); },
    };
    if (H.isLocal) folk.debug = { all, forced, cellAt, cellFrom, roomOf, chosen, spell, active, stepAt, placed, about, groundOf, inside, survey, plates, bubble, get bodies() { return all.map(o => o.body); } };       // for trying things out on one's own computer
    return folk;
  }
})(window.Hall = window.Hall || {});
