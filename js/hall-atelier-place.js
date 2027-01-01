// Hall.atelierPlace — where things may stand in an atelier (2026-12-25). Plain
// numbers, no three.js, no drawing. Needs hall-atelier-catalog.js and
// hall-atelier-plan.js, whose coordinates it speaks: metres from the far left
// corner, yaw in quarter turns.
//
//   tidy(state)               the state with everything hanging where it can hang: when the room has grown, its windows
//                             are somewhere else and a picture may be in front of one. It moves aside along the wall. Number and
//                             order of the things stay. The very same object when nothing has to move. Given the same
//                             state everybody gets the same. To be called on every state before it is drawn
//   lift(things, i)           how high the thing stands: 0, or the top of the table under a small one
//   blocks(state)             [{ x, z, w, d, h, index }] what one walks round: no rugs, nothing that stands on a table
//   reach(state, x, z)        { x, z } the nearest place to it to which one can walk from the door (a doll is never shut in)
//   turned(key, yaw)          { w, d } its size as it stands
//   box(things, i, level)     { x0, x1, y0, y1, z0, z1 } what it takes up in the room
//   fits(state, i, t)         may thing i be put up as t (a Thing)? The others stay where they are
//   spot(state, i, t)         the nearest place to t where thing i fits, a Thing, or null: the room is full. i may be
//                             things.length: something new. The way it is turned is kept
//   first(state, key)         a good place for something new, or null
//   move(things, i, t)        the things with i put up as t: what stands on it goes along and turns with it
//   riders(things, i)         [index] of the small things standing on the table i
//   kinds(things)             how many different ones there are
//   keepClear(f)              f(level) → [box] of what else hangs there, my drawings (js/hall-draw-room.js): fits, spot and first keep clear of it
//                             while I arrange things. tidy does not: it gives everybody the same. null: nothing
//
// THE RULES. Two things never take up the same room (a shelf may hang above a
// sofa, a lamp may stand on a desk). Rugs lie under everything but one another.
// What stands keeps clear of the door, beside which the box for presents has
// its place, and of the near wall, along which one gets to the polaroids. Nothing hangs in front of a window but curtains, and
// those only there. Things stand on a grid of 25 cm, small ones of 12.5, and
// flush against a wall when they are close to one.
"use strict";
(function (H) {
  const A = H.atelierPlan; if (!A) return;
  const GRID = 0.25, FINE = 0.125, SOFT = 0.02;      // SOFT: so much two things may overlap unnoticed
  const EDGE = 0.02;                                 // from the wall
  const AISLE = 0.7, HALL = { x: 2.05, z: 1.15 };    // free along the near wall; free inside the door: so far to the right, so far in
  const BODY = 0.25, STEP = 0.125;                   // for reach(): how thick a doll is, how fine its way is looked for
  const FLOOR = 0.12, CEIL = A.H_WALL - 0.08;        // between these things hang
  const FRAME = 0.12;                                // the wood round a window
  const itemOf = key => window.atelierItem(key), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = v => Math.round(v * 1000) / 1000;
  H.atelierPlace = { GRID, FINE, tidy, lift, blocks, reach, turned, box, fits, spot: (state, i, t) => spot(state, i, t, true), first, move, riders, kinds, windows, keepClear(f) { pictures = f; } };
  let pictures = null;

  function turned(key, yaw) { const i = itemOf(key) || { w: 0.4, d: 0.4 }; return yaw % 2 ? { w: i.d, d: i.w } : { w: i.w, d: i.d }; }
  function kinds(things) { return new Set(things.map(t => t.key)).size; }
  // The table a small thing stands on: the one its middle is above.
  function under(things, i, t = things[i]) {
    const it = itemOf(t.key); if (!it || !it.small || t.wall) return -1;
    return things.findIndex((o, n) => { const k = n !== i && !o.wall && itemOf(o.key); if (!k || !k.top) return false; const s = turned(o.key, o.yaw); return Math.abs(t.x - o.x) < s.w / 2 && Math.abs(t.z - o.z) < s.d / 2; });
  }
  function lift(things, i) { const n = under(things, i); return n < 0 ? 0 : itemOf(things[n].key).top; }
  function riders(things, i) { const it = itemOf(things[i].key); return it && it.top ? things.map((_, n) => n).filter(n => n !== i && under(things, n) === i) : []; }

  // [{ side, u, w, y0, y1 }] the windows of a level, with their frames.
  function windows(level) {
    const s = A.size(level), W = (H.atelierRoom && H.atelierRoom.WINDOW) || { w: 1.04, h: 2.39, sill: 0.53 };
    return s.windows.map(([side, at]) => ({ side, u: at * (side === 'n' ? s.w : s.d), w: W.w + FRAME * 2, y0: W.sill - FRAME, y1: W.h + FRAME }));
  }
  function boxOf(t, y, level) {
    const it = itemOf(t.key), S = A.size(level);
    if (t.wall) {
      const a = t.u - it.w / 2, b = t.u + it.w / 2, y0 = t.y - it.h / 2, y1 = t.y + it.h / 2;
      return t.wall === 'n' ? { x0: a, x1: b, y0, y1, z0: 0, z1: it.d } : t.wall === 'w' ? { x0: 0, x1: it.d, y0, y1, z0: a, z1: b } : { x0: S.w - it.d, x1: S.w, y0, y1, z0: a, z1: b };
    }
    const s = turned(t.key, t.yaw); return { x0: t.x - s.w / 2, x1: t.x + s.w / 2, y0: y, y1: y + it.h, z0: t.z - s.d / 2, z1: t.z + s.d / 2 };
  }
  function box(things, i, level) { return boxOf(things[i], lift(things, i), level); }
  const meet = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > SOFT && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > SOFT && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > SOFT / 2;

  // Everything thing i has to keep clear of, worked out once: looking for a place asks many times.
  function others(state, i, drawings = false) {
    const own = i < state.things.length ? riders(state.things, i) : [], out = [];
    state.things.forEach((o, n) => { if (n === i || own.includes(n)) return; const it = itemOf(o.key); if (it) out.push({ n, it, o, b: box(state.things, n, state.level) }); });
    return { list: out, own: own.map(n => state.things[n]), was: state.things[i], hung: (drawings && pictures && pictures(state.level)) || [] };
  }
  function good(state, i, t, all) {
    const it = itemOf(t.key), S = A.size(state.level); if (!it || !window.atelierIndoors(it)) return false;
    if (it.kind === 'wall') {
      const L = t.wall === 'n' ? S.w : S.d; if (t.u - it.w / 2 < EDGE - 0.001 || t.u + it.w / 2 > L - EDGE + 0.001 || t.y - it.h / 2 < (it.over ? 0.02 : FLOOR) || t.y + it.h / 2 > CEIL) return false;
      const wins = windows(state.level).filter(k => k.side === t.wall);
      if (it.over) { if (!wins.some(k => Math.abs(k.u - t.u) < 0.02)) return false; }
      else if (wins.some(k => Math.abs(k.u - t.u) < (k.w + it.w) / 2 - SOFT && t.y + it.h / 2 > k.y0 && t.y - it.h / 2 < k.y1)) return false;
      const b = boxOf(t, 0, state.level); return !all.hung.some(k => meet(b, k)) && !all.list.some(k => k.it.kind !== 'rug' && meet(b, k.b));
    }
    const s = turned(t.key, t.yaw), x0 = t.x - s.w / 2, x1 = t.x + s.w / 2, z0 = t.z - s.d / 2, z1 = t.z + s.d / 2;
    if (x0 < EDGE - 0.001 || z0 < EDGE - 0.001 || x1 > S.w - EDGE + 0.001 || z1 > S.d - EDGE + 0.001) return false;
    if (it.kind === 'rug') return !all.list.some(k => k.it.kind === 'rug' && Math.min(x1, k.b.x1) - Math.max(x0, k.b.x0) > SOFT && Math.min(z1, k.b.z1) - Math.max(z0, k.b.z0) > SOFT);
    if (z1 > S.d - AISLE + SOFT || (x0 < HALL.x && z1 > S.d - HALL.z + SOFT)) return false;
    let y = 0;
    if (it.small) {
      const on = all.list.find(k => k.it.top && Math.abs(t.x - k.o.x) < (k.b.x1 - k.b.x0) / 2 && Math.abs(t.z - k.o.z) < (k.b.z1 - k.b.z0) / 2 && !k.o.wall);
      if (on) { y = on.it.top; const over = 0.05; if (x0 < on.b.x0 - over || x1 > on.b.x1 + over || z0 < on.b.z0 - over || z1 > on.b.z1 + over) return false; }
    }
    // What stands on a table goes with it.
    const mine = [{ x0, x1, y0: y, y1: y + it.h, z0, z1 }, ...all.own.map(o => boxOf(along(all.was, t, o), it.top, state.level))];
    if (mine.some(b => b.x0 < EDGE - 0.001 || b.z0 < EDGE - 0.001 || b.x1 > S.w - EDGE + 0.001 || b.z1 > S.d - EDGE + 0.001)) return false;
    return !all.hung.some(k => mine.some(b => meet(b, k))) && !all.list.some(k => k.it.kind !== 'rug' && !(k.it.top && y === k.it.top) && mine.some(b => meet(b, k.b)));
  }
  // Where o, standing on a table, is when that has gone from a to b.
  function along(a, b, o) {
    let x = o.x - a.x, z = o.z - a.z; const turns = ((b.yaw - a.yaw) % 4 + 4) % 4; for (let n = 0; n < turns; n++) [x, z] = [z, -x];
    return { key: o.key, x: round(b.x + x), z: round(b.z + z), yaw: (o.yaw + turns) % 4 };
  }
  function move(things, i, t) { const own = riders(things, i); return things.map((o, n) => (n === i ? t : own.includes(n) ? along(things[i], t, o) : o)); }
  function fits(state, i, t) { return good(state, i, t, others(state, i, true)); }

  // ---------- looking for a place ----------
  // On the grid, but never through a wall: close to one it stands against it.
  function floorAt(state, t, x, z) {
    const S = A.size(state.level), it = itemOf(t.key), s = turned(t.key, t.yaw), g = it.small ? FINE : GRID, a = s.w / 2 + EDGE, b = s.d / 2 + EDGE;
    const on = (v, lo, hi) => { v = Math.round(v / g) * g; return hi < lo ? null : v < lo + g * 0.45 ? lo : v > hi - g * 0.45 ? hi : v; }, X = on(x, a, S.w - a), Z = on(z, b, S.d - b);
    return X === null || Z === null ? null : { key: t.key, x: round(X), z: round(Z), yaw: t.yaw };
  }
  function wallAt(state, t, wall, u, y) {
    const S = A.size(state.level), it = itemOf(t.key), L = wall === 'n' ? S.w : S.d, a = it.w / 2 + EDGE; if (L < a * 2) return null;
    if (it.over) { const near = windows(state.level).filter(k => k.side === wall).sort((p, q) => Math.abs(p.u - u) - Math.abs(q.u - u))[0]; return near ? { key: t.key, wall, u: round(near.u), y: round(0.04 + it.h / 2) } : null; }
    return { key: t.key, wall, u: round(clamp(Math.round(u / FINE) * FINE, a, L - a)), y: round(clamp(Math.round(y / FINE) * FINE, FLOOR + it.h / 2 + 0.001, CEIL - it.h / 2 - 0.001)) };
  }
  function spot(state, i, t, drawings = false) {
    const it = itemOf(t.key), S = A.size(state.level); if (!it) return null; const all = others(state, i, drawings), ok = k => k && good(state, i, k, all);
    if (it.kind === 'wall') {
      const near = wallAt(state, t, t.wall, t.u, t.y); if (ok(near)) return near;
      for (const side of [t.wall, ...['n', 'w', 'e'].filter(k => k !== t.wall)]) {
        const L = side === 'n' ? S.w : S.d; let best = null, far = Infinity;
        for (let u = 0; u <= L; u += FINE) for (let y = FLOOR; y <= CEIL; y += FINE) { const d = (u - (side === t.wall ? t.u : L / 2)) ** 2 + ((y - t.y) * 1.3) ** 2; if (d >= far) continue; const k = wallAt(state, t, side, u, y); if (ok(k)) { best = k; far = d; } }
        if (best) return best;
      }
      return null;
    }
    const near = floorAt(state, t, t.x, t.z); if (ok(near)) return near;
    const g = it.small ? FINE : GRID, cells = [];
    for (let x = 0; x <= S.w + 0.001; x += g) for (let z = 0; z <= S.d + 0.001; z += g) cells.push([(x - t.x) ** 2 + (z - t.z) ** 2, x, z]);
    // A small thing near a table's edge had better land on it: the middles of the tables count as cells, too.
    if (it.small) for (const k of all.list) if (k.it.top && !k.o.wall) cells.push([(k.o.x - t.x) ** 2 + (k.o.z - t.z) ** 2, k.o.x, k.o.z]);
    cells.sort((a, b) => a[0] - b[0]);
    for (const [, x, z] of cells) { const k = floorAt(state, t, x, z); if (ok(k)) return k; }
    return null;
  }

  // Something new, where somebody with taste might put it.
  function first(state, key) {
    const it = itemOf(key), S = A.size(state.level), n = state.things.length; if (!it || !window.atelierIndoors(it)) return null; const all = others(state, n, true), wins = windows(state.level); let best = null, least = Infinity;
    const offer = (t, cost) => { if (cost < least && t && good(state, n, t, all)) { best = t; least = cost; } };
    if (it.kind === 'wall') {
      const eye = it.h < 0.55 && it.w > 1.4 ? 2.6 : 1.6;
      for (const side of ['n', 'w', 'e']) { const L = side === 'n' ? S.w : S.d; for (let u = 0; u <= L; u += FINE) for (const y of [eye, eye + 0.5, eye - 0.375, eye - 0.75]) offer(wallAt(state, { key }, side, u, y), (side === 'n' ? 0 : 1.2) + Math.abs(y - eye) * 2.4 + Math.abs(u - L / 2) * 0.3); }
      return best || spot(state, n, { key, wall: 'n', u: S.w / 2, y: 1.6 }, true);
    }
    if (it.kind === 'rug') return spot(state, n, { key, x: S.w / 2, z: S.d / 2 - 0.2, yaw: 0 }, true) || spot(state, n, { key, x: S.w / 2, z: S.d / 2, yaw: 1 }, true);
    if (it.small) for (const k of all.list) if (k.it.top && !k.o.wall) for (const e of [0, -0.25, 0.25, -0.45, 0.45]) { const c = k.o.yaw % 2; offer(floorAt(state, { key, yaw: k.o.yaw }, k.o.x + (c ? 0 : e), k.o.z + (c ? e : 0)), Math.abs(e)); }
    if (best) return best;
    // Its back to a wall and its front to the room; tall things not in front of a window.
    for (const [side, yaw] of [['n', 0], ['w', 1], ['e', 3]]) {
      const L = side === 'n' ? S.w : S.d - AISLE, back = it.d / 2 + EDGE;
      for (let u = 0; u <= L; u += GRID) {
        const x = side === 'n' ? u : side === 'w' ? back : S.w - back, z = side === 'n' ? back : u, w = it.h > 0.9 && wins.some(k => k.side === side && Math.abs(k.u - u) < (k.w + it.w) / 2) ? 3 : 0;
        offer(floorAt(state, { key, yaw }, x, z), w + (side === 'n' ? 0 : 0.6) + Math.abs(u - L / 2) * 0.2);
      }
    }
    if (least < 2.6) return best;
    const t = spot(state, n, { key, x: S.w / 2, z: S.d / 2, yaw: 0 }, true) || spot(state, n, { key, x: S.w / 2, z: S.d / 2, yaw: 1 }, true); return best && !t ? best : t;
  }

  // ---------- for the room ----------
  function tidy(state) {
    if (!state || !Array.isArray(state.things) || !state.things.some(t => t.wall)) return state;
    let moved = false; const things = state.things.slice(), S = A.size(state.level), done = [];
    // In their order: each one only makes way for a window, and for those before it.
    things.forEach((t, i) => {
      const it = itemOf(t.key); if (!t.wall || !it) return;
      const rest = { level: state.level, things: [...done.map(n => things[n]), t] }, n = done.length, L = t.wall === 'n' ? S.w : S.d; done.push(i);
      if (good(rest, n, t, others(rest, n))) return;
      const u = clamp(t.u, Math.min(it.w / 2 + EDGE, L / 2), Math.max(L - it.w / 2 - EDGE, L / 2)), to = spot(rest, n, { ...t, u }); if (to && (to.u !== t.u || to.y !== t.y || to.wall !== t.wall)) { things[i] = to; moved = true; }
    });
    return moved ? { ...state, things } : state;
  }
  function blocks(state) {
    const out = []; state.things.forEach((t, index) => { const it = itemOf(t.key); if (!it || it.kind !== 'floor' || lift(state.things, index)) return; const s = turned(t.key, t.yaw); out.push({ x: t.x, z: t.z, w: s.w, d: s.d, h: it.h, index }); }); return out;
  }
  function reach(state, x, z) {
    const S = A.size(state.level), nx = Math.round(S.w / STEP) + 1, nz = Math.round(S.d / STEP) + 1, solid = blocks(state), shut = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = i * STEP, b = j * STEP; shut[i * nz + j] = a < BODY || b < BODY || a > S.w - BODY || b > S.d - BODY || solid.some(k => Math.hypot(Math.max(0, Math.abs(a - k.x) - k.w / 2), Math.max(0, Math.abs(b - k.z) - k.d / 2)) < BODY) ? 1 : 0;
    }
    const at = (a, b) => clamp(Math.round(a / STEP), 0, nx - 1) * nz + clamp(Math.round(b / STEP), 0, nz - 1), start = at(A.DOOR.from, S.d - 0.5), way = [start]; let best = start, far = Infinity; shut[start] = 2;
    for (let h = 0; h < way.length; h++) {
      const n = way[h], i = Math.floor(n / nz), j = n % nz, d = (i * STEP - x) ** 2 + (j * STEP - z) ** 2; if (d < far) { far = d; best = n; }
      for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && b >= 0 && a < nx && b < nz && !shut[a * nz + b]) { shut[a * nz + b] = 2; way.push(a * nz + b); }
    }
    return far < STEP * STEP ? { x, z } : { x: round(Math.floor(best / nz) * STEP), z: round(best % nz * STEP) };
  }
})(window.Hall);
