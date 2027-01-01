// Hall.yardPlace — where things may stand in the yard of one's house in the
// ateliers' village (2026-12-27). Plain numbers, no three.js, no drawing. The
// agreement is in js/hall-yard-plan.js, "WHERE THINGS MAY STAND". Needs
// hall-atelier-catalog.js, hall-atelier-place.js (its sums: how a thing is
// turned, what stands on a table), hall-village-plan.js and hall-yard-plan.js.
//
// PLACES are u (to the right, as one comes in) and d (metres in from the gap),
// those of Hall.village.at(lot, u, d); yaw is in quarter turns, 0 = its front
// toward the street, 1 = toward the right, 2 = the house, 3 = the left. A size is
// w along u and l along d (d is a place here, never a size).
//
//   fits(yard, i, t, planted)    may thing i stand as t (a Thing)? The others stay where they are; what stands on it goes along
//   spot(yard, i, t, planted)    the nearest place to t where it fits, a Thing, or null: there is no room. i may be
//                                things.length: something new. The way it is turned is kept
//   first(yard, key, planted)    a good place for something new, or null. It keeps off free places for plants if it can
//                                (spot and first take one thing more: true for where it would fit if nobody had to get there)
//   move(yard, i, t)             the things with i put up as t: what stands on it goes along and turns with it
//   riders(yard, i)              [index] of the small things standing on the table i
//   lift(yard, i)                how high the thing stands: 0, or the top of the table under a small one
//   boxOf(thing)                 { u, d, w, l, h, u0, u1, d0, d1 } what it takes up of the ground, as it is turned
//   blocks(yard)                 [{ u, d, w, l, h, index }] what one walks round: nothing flat, nothing that stands on a table
//   seats(yard)                  [{ u, d, yaw, thing, lie }] yaw as above, but it may lie between two quarters; lie: where one lies, { u, d, y, yaw, only }, or null
//   covered(yard, planted)       [k] the places for plants (0…5, Hall.village.SPOTS) where nothing can be planted because of the things
//   bed(yard, k, u, d, planted, loose)   the nearest place for spot k itself (A SPOT CAN BE MOVED, js/hall-village-plan.js) → { u, d, with } or null. with: the
//                                free spot of the same size that is there and changes places with it, or -1. loose: as for spot()
//   bedTo(yard, k, to)           the yard's spots with k where bed() has said: [[u, d] × 6]
//   know(key, seats)             where the seats of a thing are, from its model: [{ x, z, yaw }]. Until then they are taken to be
//                                in a row along its front
//   clear(things, size)          [Thing] those that do not stand in the house, behind it or on the way to its door, as it is in a yard of that size (below, legacy)
// planted: [k] the places where something grows. yard: { things, size, spots } or null; spots: where its places for plants are, none: as they always were. size: how far back it reaches (js/hall-yard-plan.js, IT GROWS); none: 0, as
// it was before there were any. The house is always right before the back of the fence (Hall.village.houseAt): a larger yard is larger before it. Nothing stands behind
// it, where nobody would see it, so that nothing is ever in its way when it goes further back.
//
// Fast enough for every frame of a drag: fits() about a quarter of a millisecond, spot() mostly the same and some ms at the worst.
"use strict";
(function (H) {
  const P = H.atelierPlace, V = H.village, Y = H.yard; if (!P || !V || !Y || !V.deep) return;
  const { GRID, FINE } = P, { YARD, HOUSE, SPOTS } = V, SOFT = 0.02, A = YARD.w / 2, PI = Math.PI, WAY = Y.WAY / 2;
  const EDGE = 0.14;                                 // from the line of the fence, which is as thick as a hand
  // The house: its walls with the flowers before the windows, and its roof, below which something low may stand.
  const houses = V.SIZES.map((_, i) => { const at = V.houseAt(i); return { at, walls: { u0: -0.88, u1: 0.88, d0: at - 0.8, d1: 99, y0: 0, y1: 1.3 }, roof: { u0: -1.03, u1: 1.03, d0: at - 0.78, d1: 99, y0: 1.3, y1: 9 } }; }), houseOf = yard => houses[(yard && yard.size) || 0] || houses[0];
  const BED = { flower: 0.3, bush: 0.6, tree: 0.42 };                 // how much room what grows on a spot needs
  const TRUNK = { flower: 0, bush: 0.25, tree: 0.19 };                // …and how far one walks round it (SMALL in js/hall-garden-land.js)
  const itemOf = key => window.atelierItem(key), round = v => Math.round(v * 1000) / 1000 + 0, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), thingsOf = yard => (yard && yard.things) || [], deepOf = yard => V.deep((yard && yard.size) || 0), spotsOf = yard => (V.spotsOf && yard && yard.spots ? V.spotsOf(yard.spots) : SPOTS);
  H.yardPlace = { GRID, FINE, bed, bedTo, fits, spot, first, move, riders, lift, boxOf, blocks, seats, covered, know, clear };

  // The atelier's sums speak of x and z, with +z toward whoever looks: that is the street.
  const there = t => ({ key: t.key, x: t.u, z: -t.d, yaw: t.yaw }), here = t => ({ key: t.key, u: round(t.x), d: round(-t.z), yaw: t.yaw });
  const known = yard => thingsOf(yard).map(there);
  function riders(yard, i) { const list = known(yard); return list[i] && itemOf(list[i].key) ? P.riders(list, i) : []; }
  function lift(yard, i) { const list = known(yard); return list[i] && itemOf(list[i].key) ? P.lift(list, i) : 0; }
  function move(yard, i, t) { const list = known(yard), all = thingsOf(yard); if (!list[i]) return all.slice(); const own = riders(yard, i), to = P.move(list, i, there(t)); return all.map((o, n) => (n === i ? { key: t.key, u: t.u, d: t.d, yaw: t.yaw } : own.includes(n) ? here(to[n]) : o)); }
  function boxOf(t) { const it = itemOf(t.key) || { h: 0.4 }, s = P.turned(t.key, t.yaw); return { u: t.u, d: t.d, w: s.w, l: s.d, h: it.h, u0: t.u - s.w / 2, u1: t.u + s.w / 2, d0: t.d - s.d / 2, d1: t.d + s.d / 2 }; }
  function blocks(yard) {
    const out = []; thingsOf(yard).forEach((t, index) => { const it = itemOf(t.key); if (!it || it.flat || lift(yard, index)) return; const b = boxOf(t); out.push({ u: b.u, d: b.d, w: b.w, l: b.l, h: b.h, index }); }); return out;
  }

  // ---------- seats ----------
  const seen = new Map();
  function know(key, list) { if (Array.isArray(list) && list.length) seen.set(key, list.map(q => ({ x: q.x, z: q.z, yaw: q.yaw || 0 }))); }
  function seatsOf(t) {
    const it = itemOf(t.key); if (!it || (!it.seats && !it.inside)) return [];
    const list = H.atelierPlan.seatsOf(it, seen.get(t.key));
    const turn = t.yaw * PI / 2, c = Math.cos(turn), s = Math.sin(turn);      // (a seat's yaw is that of the hall: PI looks along +z)
    const put = q => ({ u: t.u + q.x * c + q.z * s, d: t.d + q.x * s - q.z * c, yaw: (((q.yaw - PI) / (PI / 2) + t.yaw) % 4 + 4) % 4 });
    return list.map(q => ({ ...put(q), y: q.y, near: q.near, lie: q.lie ? { ...q.lie, ...put(q.lie) } : null }));
  }
  // Those one has to be able to get to. (A tent may stand with its entrance to the fence, as it always could: then nobody goes in, world.opens.)
  const chairsOf = t => seatsOf(t).filter(q => !(q.lie && q.lie.den));
  function seats(yard) { return thingsOf(yard).flatMap((t, thing) => (itemOf(t.key) && !lift(yard, thing) ? seatsOf(t).map(q => ({ u: round(q.u), d: round(q.d), yaw: q.yaw, thing, y: q.y, near: q.near, lie: q.lie })) : [])); }
  // Where one stands before sitting down there, and after getting up.
  const footOf = q => { const a = q.yaw * PI / 2; return { u: q.u + Math.sin(a) * 0.6, d: q.d - Math.cos(a) * 0.6 }; };

  // ---------- what is in the way of what ----------
  const meet = (a, b) => Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0) > SOFT && Math.min(a.d1, b.d1) - Math.max(a.d0, b.d0) > SOFT && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > SOFT / 2;
  const flatly = (a, b) => Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0) > SOFT && Math.min(a.d1, b.d1) - Math.max(a.d0, b.d0) > SOFT;
  const onSpot = (b, k, spots) => { const s = spots[k]; return !!s && Math.hypot(Math.max(0, b.u0 - s[1], s[1] - b.u1), Math.max(0, b.d0 - s[2], s[2] - b.d1)) < BED[s[0]] - 0.001; };
  const up = (t, y) => { const b = boxOf(t); b.y0 = y; b.y1 = y + b.h; return b; };

  // Everything thing i has to keep clear of, worked out once: looking for a place asks many times.
  function others(yard, i, planted) {
    const all = thingsOf(yard), list = known(yard), own = i < all.length ? riders(yard, i) : [], out = [];
    all.forEach((o, n) => { const it = itemOf(o.key); if (n === i || own.includes(n) || !it) return; const y = P.lift(list, n); out.push({ o, it, y, b: up(o, y) }); });
    const grows = (planted || []).filter(k => SPOTS[k]), solid = out.filter(k => !k.it.flat && !k.y);
    return { spots: spotsOf(yard), list: out, own: own.map(n => all[n]), was: all[i], grows, solid, seats: solid.flatMap(k => chairsOf(k.o)), ground: null, deep: deepOf(yard), house: houseOf(yard) };
  }
  // How high a small thing stands at t: on the table under its middle, or on the ground. -1: it would stick out over the edge.
  function height(t, it, b, all) {
    if (!it.small) return 0; const on = all.list.find(k => k.it.top && Math.abs(t.u - k.o.u) < k.b.w / 2 && Math.abs(t.d - k.o.d) < k.b.l / 2); if (!on) return 0;
    const over = 0.05; return b.u0 < on.b.u0 - over || b.u1 > on.b.u1 + over || b.d0 < on.b.d0 - over || b.d1 > on.b.d1 + over ? -1 : on.it.top;
  }
  function good(t, all) {
    const it = itemOf(t.key); if (!it || !Y.may(t.key)) return false; const b = boxOf(t), y = height(t, it, b, all); if (y < 0) return false; b.y0 = y; b.y1 = y + b.h;
    const inside = k => k.u0 > -A + EDGE - 0.001 && k.u1 < A - EDGE + 0.001 && k.d0 > EDGE - 0.001 && k.d1 < all.deep - EDGE + 0.001; if (!inside(b)) return false;
    if (it.flat) return !flatly(b, all.house.walls) && !all.list.some(k => k.it.flat && flatly(b, k.b)) && !all.grows.some(k => onSpot(b, k, all.spots));
    const mine = [b]; if (all.own.length) for (const n of P.move([there(all.was), ...all.own.map(there)], 0, there(t)).slice(1)) { const q = up(here(n), it.top); if (!inside(q)) return false; mine.push(q); }
    if (!y && b.u0 < WAY - SOFT && b.u1 > SOFT - WAY && b.d0 < all.house.at) return false;
    if (mine.some(k => meet(k, all.house.walls) || meet(k, all.house.roof)) || (!y && all.grows.some(k => onSpot(b, k, all.spots)))) return false;
    if (all.list.some(k => !k.it.flat && !(y && k.it.top === y && !k.y) && mine.some(q => meet(q, k.b)))) return false;
    return y > 0 || all.loose || walkable(all, b, chairsOf(t));
  }
  function fits(yard, i, t, planted) { return good(t, others(yard, i, planted)); }

  // ---------- nobody is shut in ----------
  // The ground in small squares: which a doll can stand on, and which it gets to from the gap in the fence. Everything as thick
  // as somebody walking round it needs it (H.BODY_R and a little).
  const STEP = 0.125, BODY = 0.36, NU = Math.round(YARD.w / STEP) + 1, ND = Math.round(V.DEEP / STEP) + 1, cell = (i, j) => i * ND + j, uOf = i => i * STEP - A, START = cell(Math.round(A / STEP), 4), queue = new Int16Array(NU * ND), work = new Uint8Array(NU * ND);
  const bares = new Map();      // by how deep a yard is: what nobody can stand on with nothing in it. (All are as large as the largest: beyond the fence there is no place.)
  function shut(on, u0, u1, d0, d1, r) {
    const i0 = Math.max(0, Math.ceil((u0 - r + A) / STEP)), i1 = Math.min(NU - 1, Math.floor((u1 + r + A) / STEP)), j0 = Math.max(0, Math.ceil((d0 - r) / STEP)), j1 = Math.min(ND - 1, Math.floor((d1 + r) / STEP));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const u = uOf(i), d = j * STEP, a = Math.max(0, u0 - u, u - u1), b = Math.max(0, d0 - d, d - d1); if (a * a + b * b < r * r) on[cell(i, j)] = 1; }
  }
  const trunk = (on, k, spots) => { const s = spots[k], r = TRUNK[s[0]]; if (r) shut(on, s[1], s[1], s[2], s[2], r + BODY); };
  function groundOf(all) {
    let bare = bares.get(all.deep);
    if (!bare) {
      bares.set(all.deep, bare = new Uint8Array(NU * ND)); const rail = 0.06 + BODY; for (let i = 0; i < NU; i++) for (let j = 0; j < ND; j++) { const u = Math.abs(uOf(i)), d = j * STEP; if (u > A - rail || d > all.deep - rail || (d < rail && u > 0.2)) bare[cell(i, j)] = 1; }
      const at = all.house.at; shut(bare, -0.34, 0.34, at, at, 0.59 + BODY); shut(bare, 0, 0, at - HOUSE.r + 0.06, at - HOUSE.r + 0.06, 0.86);      // (the house as in lotOf, js/hall-garden-land.js; and not in at its door on the way past it)
    }
    const on = bare.slice(); for (const k of all.solid) shut(on, k.b.u0, k.b.u1, k.b.d0, k.b.d1, BODY); for (const k of all.grows) trunk(on, k, all.spots); return on;
  }
  // Before every seat, and beside all that grows, there has to be a place one gets to. b: something more on the ground, with its seats.
  function walkable(all, b, more, extra = -1) {
    if (!all.ground) all.ground = groundOf(all); const chairs = more.length ? [...all.seats, ...more] : all.seats, grows = extra < 0 ? all.grows : [...all.grows, extra]; if (!chairs.length && !grows.length) return true;
    const on = work; on.set(all.ground); if (b) shut(on, b.u0, b.u1, b.d0, b.d1, BODY); if (extra >= 0) trunk(on, extra, all.spots); if (on[START]) return false;
    // (No square needs to be asked whether it has a neighbour: along the rim nothing is free but the gap, and what comes before that in the list is the far end of the column beside it, which is shut.)
    let n = 1; queue[0] = START; on[START] = 2;
    for (let h = 0; h < n; h++) { const c = queue[h]; if (!on[c - 1]) { on[c - 1] = 2; queue[n++] = c - 1; } if (!on[c + 1]) { on[c + 1] = 2; queue[n++] = c + 1; } if (!on[c - ND]) { on[c - ND] = 2; queue[n++] = c - ND; } if (!on[c + ND]) { on[c + ND] = 2; queue[n++] = c + ND; } }
    return chairs.every(q => before(on, q, all.deep)) && grows.every(k => by(on, k, all.spots));
  }
  // The nearest free place to where one gets up: that is where one is put (world.settle). It has to be one of those with a way out.
  function before(on, q, deep) {
    const f = footOf(q); if (Math.abs(f.u) > A - 0.05 || f.d < 0.05 || f.d > deep - 0.05) return false;      // (over the fence)
    let best = 0, far = 0.62 * 0.62; const i0 = Math.max(0, Math.round((f.u - 0.62 + A) / STEP)), i1 = Math.min(NU - 1, Math.round((f.u + 0.62 + A) / STEP)), j0 = Math.max(0, Math.round((f.d - 0.62) / STEP)), j1 = Math.min(ND - 1, Math.round((f.d + 0.62) / STEP));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = on[cell(i, j)]; if (k === 1) continue; const e = (uOf(i) - f.u) ** 2 + (j * STEP - f.d) ** 2; if (e < far) { far = e; best = k; } }
    return best === 2;
  }
  function by(on, k, spots) {
    const s = spots[k], r = Math.max(TRUNK[s[0]], 0.1) + 0.85, i0 = Math.max(0, Math.ceil((s[1] - r + A) / STEP)), i1 = Math.min(NU - 1, Math.floor((s[1] + r + A) / STEP)), j0 = Math.max(0, Math.ceil((s[2] - r) / STEP)), j1 = Math.min(ND - 1, Math.floor((s[2] + r) / STEP));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (on[cell(i, j)] === 2 && (uOf(i) - s[1]) ** 2 + (j * STEP - s[2]) ** 2 < r * r) return true;
    return false;
  }

  // Under a thing nothing can grow. Nor where a bush or a tree would shut off a seat: those already there come first, then in their order.
  function covered(yard, planted) {
    const all = others(yard, Infinity, []), out = [], grown = all.grows; if (!all.list.length) return out;
    for (const k of (planted || []).filter(k => SPOTS[k])) grown.push(k);
    all.spots.forEach((s, k) => {
      if (grown.includes(k)) return; if (all.list.some(o => !o.y && onSpot(o.b, k, all.spots))) { out.push(k); return; }
      if (TRUNK[s[0]]) { all.ground = null; if (!walkable(all, null, [], k)) { out.push(k); return; } grown.push(k); }
    });
    return out;
  }

  // ---------- looking for a place ----------
  // On the grid; close to the fence it stands along it.
  function snap(t, u, d, deep) {
    const it = itemOf(t.key), s = P.turned(t.key, t.yaw), g = it.small ? FINE : GRID, a = s.w / 2 + EDGE, b = s.d / 2 + EDGE;
    const on = (v, lo, hi) => { v = Math.round(v / g) * g; return hi < lo ? null : v < lo + g * 0.45 ? lo : v > hi - g * 0.45 ? hi : v; }, U = on(u, a - A, A - a), D = on(d, b, deep - b);
    return U === null || D === null ? null : { key: t.key, u: round(U), d: round(D), yaw: t.yaw };
  }
  // Along the way to the door it may stand as close as it can.
  const kerb = (t, u) => { const s = P.turned(t.key, t.yaw), k = WAY + s.w / 2; return Math.abs(Math.abs(u) - k) < 0.13 ? Math.sign(u) * k : null; };
  function spot(yard, i, t, planted, loose = false) {
    const it = itemOf(t.key); if (!it || !Y.may(t.key)) return null; const deep = deepOf(yard); t = { key: t.key, u: clamp(t.u, -A, A), d: clamp(t.d, 0, deep), yaw: ((t.yaw | 0) % 4 + 4) % 4 };
    const all = { ...others(yard, i, planted), loose }, tried = new Set(), ok = k => { if (!k) return false; const id = k.u + ',' + k.d; if (tried.has(id)) return false; tried.add(id); return good(k, all); };
    const near = snap(t, t.u, t.d, deep); if (ok(near)) return near; if (!near) return null;
    const g = it.small ? FINE : GRID, cells = [], put = (u, d) => { const k = snap(t, u, d, deep); if (k) cells.push([(k.u - t.u) ** 2 + (k.d - t.d) ** 2, k]); };
    for (let d = 0; d <= deep + 0.001; d += g) {
      for (let u = 0; u <= A + 0.001; u += g) { put(u, d); if (u) put(-u, d); }
      if (!it.flat) for (const e of [-1, 1]) { const u = kerb(t, e * (WAY + P.turned(t.key, t.yaw).w / 2)), k = snap(t, 0, d, deep); if (k && u !== null) { const q = { ...k, u: round(u) }; cells.push([(q.u - t.u) ** 2 + (q.d - t.d) ** 2, q]); } }
    }
    // A small thing near a table's edge had better land on it: the middles of the tables count, too.
    if (it.small) for (const k of all.list) if (k.it.top) { const q = { key: t.key, u: k.o.u, d: k.o.d, yaw: t.yaw }; cells.push([(q.u - t.u) ** 2 + (q.d - t.d) ** 2, q]); }
    cells.sort((a, b) => a[0] - b[0]); for (const [, k] of cells) if (ok(k)) return k;
    return null;
  }

  // ---------- what grows, and where something could ----------
  function bed(yard, k, u, d, planted, loose = false) {
    const own = SPOTS[k]; if (!own || !V.mayGrow || !Number.isFinite(u) || !Number.isFinite(d)) return null; const size = (yard && yard.size) || 0, among = (planted || []).filter(j => j !== k), all = others(yard, Infinity, among), list = all.spots, B = V.BEDS[own[0]], deep = all.deep, was = list[k];
    // (Where one cannot get to everything as it is, whatever the reason, that is not held against the plant: it could not be moved at all otherwise.)
    all.spots = list.slice(); if (!loose && !walkable(all, null, [], k)) loose = true; const clear = at => { all.spots[k] = [own[0], at.u, at.d]; return !all.list.some(o => !o.y && onSpot(o.b, k, all.spots)) && (loose || walkable(all, null, [], k)); };
    u = clamp(u, B.edge - A, A - B.edge); d = clamp(d, B.edge, deep - B.edge);
    // On a free one of its own size: the two change places.
    const other = list.findIndex((s, j) => j !== k && s[0] === own[0] && !among.includes(j) && Math.hypot(s[1] - u, s[2] - d) < B.own * 0.75); if (other >= 0 && V.mayGrow(other, was[1], was[2], size)) { const at = { u: list[other][1], d: list[other][2], with: other }; if (clear(at)) return at; }
    const may = at => V.mayGrow(k, at.u, at.d, size) && V.apart(list, k, at.u, at.d) && clear(at), fine = v => Math.round(v * 20) / 20, same = [[was[1], was[2]], [own[1], own[2]]].filter(([a, b]) => Math.hypot(a - u, b - d) < 0.07).map(([a, b]) => ({ u: a, d: b, with: -1 })).find(may); if (same) return same;       // (put down where it was, or where it always has been: exactly there)
    const near = { u: round(clamp(fine(u), B.edge - A, A - B.edge)), d: round(clamp(fine(d), B.edge, deep - B.edge)), with: -1 }; if (may(near)) return near;
    const cells = [], add = (a, b) => { a = round(clamp(a, B.edge - A, A - B.edge)); b = round(clamp(b, B.edge, deep - B.edge)); if (V.mayGrow(k, a, b, size) && V.apart(list, k, a, b)) cells.push([(a - u) ** 2 + (b - d) ** 2, { u: a, d: b, with: -1 }]); };
    add(was[1], was[2]); for (let b = 0; b <= deep; b += FINE) { for (let a = 0; a <= A; a += FINE) { add(a, b); add(-a, b); } for (const a of [B.way, A - B.edge]) { add(a, b); add(-a, b); } }
    cells.sort((a, b) => a[0] - b[0]); let last = ''; for (const [, at] of cells) { const id = at.u + ',' + at.d; if (id !== last && clear(at)) return at; last = id; }
    return null;
  }
  function bedTo(yard, k, to) { const l = spotsOf(yard).map(([, u, d]) => [u, d]), was = l[k]; l[k] = [to.u, to.d]; if (to.with >= 0) l[to.with] = was; return l; }

  // Something new, where somebody with taste might put it: beside the house or before it, its front toward the street, on the
  // side where less stands, and not on earth where something could still grow.
  function first(yard, key, planted, loose = false) {
    const it = itemOf(key), n = thingsOf(yard).length; if (!it || !Y.may(key)) return null; const all = { ...others(yard, n, planted), loose }; let best = null, least = Infinity; const deep = deepOf(yard), on = all.house.at - HOUSE.d;
    const offer = (t, cost) => { if (t && cost < least && good(t, all)) { best = t; least = cost; } };
    if (it.small) for (const k of all.list) if (k.it.top) for (const e of [0, -0.25, 0.25, -0.375, 0.375]) { const c = k.o.yaw % 2; offer({ key, u: round(k.o.u + (c ? 0 : e)), d: round(k.o.d + (c ? e : 0)), yaw: k.o.yaw }, Math.abs(e)); }
    if (best) return best;
    const load = all.list.reduce((s, k) => s + (k.it.flat ? 0 : Math.sign(k.o.u) * k.b.w * k.b.l), 0), light = load > 0 ? -1 : 1, free = SPOTS.map((_, k) => k).filter(k => !all.grows.includes(k)), g = it.small ? FINE * 2 : GRID;
    for (const yaw of [0, 1, 3]) for (let d = 0; d <= deep; d += g) for (let u = -Math.ceil(A / g) * g; u <= A; u += g) {
      const t = snap({ key, yaw }, u, d, deep); if (!t) break; const b = boxOf(t), into = yaw === 1 ? t.u > 0 : yaw === 3 ? t.u < 0 : false;      // (turned, it looks to the middle)
      offer(t, free.filter(k => onSpot(b, k, all.spots)).length * 0.9 + Math.abs(t.d - (it.h > 1.3 ? 3.7 : 3.1) - on) * 0.3 + (Math.sign(t.u) === light ? 0 : 0.35) + (yaw ? 0.25 : 0) + (into ? 3 : 0) + (it.flat && b.u0 < WAY && b.u1 > -WAY ? 1 : 0) + Math.abs(Math.abs(t.u) - 1.6) * 0.2);
    }
    return best;
  }

  // Legacy: for some hours on 2027-01-01 a yard grew behind a house that stayed where it was. Whatever was put there then, or is where the house is now, is not
  // drawn, and is back in the box as soon as its owner says "done". Nothing that may be put up today is ever left out.
  function clear(things, size) {
    const h = houses[size]; if (!size || !h) return things; const list = things.map(there), air = 0.05, over = (b, q) => b.u1 > q.u0 + air && b.u0 < q.u1 - air && b.d1 > q.d0 + air;
    const gone = new Set(); things.forEach((t, i) => { const it = itemOf(t.key); if (!it || P.lift(list, i)) return; const b = boxOf(t); if (over(b, h.walls) || (!it.flat && b.u1 > air - WAY && b.u0 < WAY - air)) { gone.add(i); for (const n of P.riders(list, i)) gone.add(n); } });
    return gone.size ? things.filter((_, i) => !gone.has(i)) : things;
  }
})(window.Hall);
