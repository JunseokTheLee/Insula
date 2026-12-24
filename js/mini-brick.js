// Picture bricks (2026-12-24) — one of the mini games, see js/mini-core.js.
// A ball, a cushion the doll holds over her head, and a wall of bricks in the
// colours of the picture that hides behind it. The cushion follows the finger
// (or the mouse, or the arrow keys); a press or the space bar sends the ball
// off. 95 % of the bricks and the picture is found.
//
// No two pictures have the same wall. The first half of this file looks at
// the picture and builds one that suits it (design): seven kinds of bricks in
// nine arrangements. The same picture gives the same wall to everybody, on
// every screen: the wall is made on a board of a fixed size and stretched to
// the real one, and what is left to chance comes from the artwork's id.
"use strict";
(function (M) {
  const P = M.paint, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ══ The wall of a picture ═══════════════════════════════════════════════
  // What is particular about a picture, each with its average over the
  // artworks of the site and how far they usually are from it (45 of them,
  // measured 2026-12-24): only what is unusual about a picture decides.
  const USUAL = {
    light: [55, 15.4], chroma: [24.6, 15.9], busy: [14.1, 7.1], grain: [0.03, 0.096], many: [32.6, 13], pink: [0.11, 0.18], yellow: [0.145, 0.2], green: [0.13, 0.16], blue: [0.21, 0.23],
    tall: [0.035, 0.31], one: [0.055, 0.051], two: [0.069, 0.06], aside: [0.044, 0.047], sharp: [0.208, 0.053],
  };
  const G = 24;                     // it is looked at in G x G cells
  // Its colours, averaged here and not by the browser: each makes a picture smaller in a way of its own, and that
  // little could be enough for another wall.
  function cells(img) {
    const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(G, Math.round(img.naturalWidth * k)), h = Math.max(G, Math.round(img.naturalHeight * k)), s = document.createElement('canvas'); s.width = w; s.height = h;
    const c = s.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(img, 0, 0, w, h); const p = c.getImageData(0, 0, w, h).data, out = [];
    for (let r = 0; r < G; r++) for (let q = 0; q < G; q++) {
      let a = 0, b = 0, d = 0, n = 0; for (let y = Math.floor(r * h / G); y < Math.floor((r + 1) * h / G); y++) for (let x = Math.floor(q * w / G); x < Math.floor((q + 1) * w / G); x++) { const i = (y * w + x) * 4; a += p[i]; b += p[i + 1]; d += p[i + 2]; n++; }
      out.push(P.lab(a / n, b / n, d / n));
    }
    return out;
  }
  // Nothing in here counts or cuts off: a colour that is a hair different may only move a figure by a hair.
  function look(img) {
    const all = cells(img), n = all.length, sum = f => all.reduce((s, l, i) => s + f(l, i), 0), col = i => i % G, row = i => Math.floor(i / G), ramp = (v, from, to) => clamp((v - from) / (to - from), 0, 1);
    // The colour round the edge is what the rest stands out from.
    const rim = all.filter((_, i) => row(i) < 2 || col(i) < 2 || row(i) > G - 3 || col(i) > G - 3), middle = list => { const v = [...list].sort((p, q) => p - q), m = v.slice(Math.floor(v.length * 0.35), Math.ceil(v.length * 0.65)); return m.reduce((p, q) => p + q, 0) / m.length; }, ground = [0, 1, 2].map(j => middle(rim.map(l => l[j])));
    let out = all.map(l => Math.min(55, P.far(l, ground)));
    for (let k = 0; k < 2; k++) out = out.map((_, i) => { const r = row(i), c = col(i); let s = 0, m = 0; for (let y = Math.max(0, r - 1); y <= Math.min(G - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(G - 1, c + 1); x++) { s += out[y * G + x]; m++; } return s / m; });
    const top = Math.max(1, ...out); out = out.map(v => v / top); const w = i => out[i] ** 2, total = sum((_, i) => w(i)) || 1;
    const cx = sum((_, i) => w(i) * (col(i) + 0.5) / G) / total, cy = sum((_, i) => w(i) * (row(i) + 0.5) / G) / total, wide = Math.sqrt(sum((_, i) => w(i) * (((col(i) + 0.5) / G - cx) ** 2 + ((row(i) + 0.5) / G - cy) ** 2)) / total);
    // From side to side: what stands out in each of twelve strips. Two things have a dip between them.
    const strip = Array(12).fill(0); out.forEach((v, i) => { strip[col(i) >> 1] += v / (2 * G); }); const two = Math.min(Math.max(...strip.slice(0, 5)), Math.max(...strip.slice(7))) - Math.min(...strip.slice(3, 9));
    const mean = sum((_, i) => out[i]) / n, tint = (l, from, to) => { const h = Math.atan2(l[2], l[1]) * 180 / Math.PI, d = Math.abs(((h - (from + to) / 2) % 360 + 540) % 360 - 180); return ramp(Math.hypot(l[1], l[2]), 7, 17) * ramp((to - from) / 2 + 10 - d, 0, 20); };
    const across = sum((l, i) => (col(i) < G - 1 ? P.far(l, all[i + 1]) : 0)), down = sum((l, i) => (i + G < n ? P.far(l, all[i + G]) : 0));
    const raw = {
      light: sum(l => l[0]) / n, chroma: sum(l => Math.hypot(l[1], l[2])) / n, busy: (across + down) / (2 * G * (G - 1)), grain: (down - across) / (down + across + 1), many: sum((l, i) => P.far(l, all[(i * 151 + 77) % n])) / n,
      pink: sum(l => tint(l, -30, 45)) / n, yellow: sum(l => tint(l, 45, 100)) / n, green: sum(l => tint(l, 100, 195)) / n, blue: sum(l => tint(l, 195, 300)) / n,
      tall: Math.log(img.naturalHeight / img.naturalWidth), one: 0.41 - wide, two, aside: Math.abs(cx - 0.5), sharp: Math.sqrt(sum((_, i) => (out[i] - mean) ** 2) / n),
    };
    const z = {}; for (const k in USUAL) z[k] = clamp((raw[k] - USUAL[k][0]) / USUAL[k][1], -2.5, 2.5);
    // How much the picture stands out at a place in it (0…1 each way).
    const at = (x, y) => { const u = clamp(x * G - 0.5, 0, G - 1.001), v = clamp(y * G - 0.5, 0, G - 1.001), c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, i = r * G + c; return (out[i] * (1 - a) + out[i + 1] * a) * (1 - b) + (out[i + G] * (1 - a) + out[i + G + 1] * a) * b; };
    const colour = (x, y) => all[clamp(Math.floor(y * G), 0, G - 1) * G + clamp(Math.floor(x * G), 0, G - 1)];
    return { z, cx, cy, at, colour };
  }

  // Which bricks, and how they stand: the one that suits the picture best, with a little chance.
  const KINDS = {
    block: z => 0.55 - 0.2 * Math.abs(z.light) - 0.2 * Math.abs(z.grain),        // a picture without an extreme
    long: z => 1.05 * z.grain - 0.2 * z.tall,           // bands from side to side: sky, sea, land
    tall: z => 0.75 * z.tall - 0.75 * z.grain,          // upright pictures and upright lines
    hive: z => 0.95 * z.yellow,                         // yellow, like honey
    button: z => 0.95 * z.light - 0.25 * z.busy,        // light and quiet
    gem: z => -0.95 * z.light,                          // dark: they glow in it
    quilt: z => 0.55 * z.busy + 0.45 * z.many,           // many small things in many colours
  };
  const PLANS = {
    full: z => 0.45 - 0.45 * z.chroma - 0.2 * z.sharp,  // quiet and pale
    figure: z => 0.3 + 0.9 * z.one - 0.3 * z.two,      // one large thing: the bricks stand where it is
    islands: z => 0.9 * z.two,                          // two things
    heart: z => 0.95 * z.pink,
    wave: z => 0.95 * z.blue,
    arch: z => 0.95 * z.green,                          // hills
    steps: z => 0.85 * z.aside,                         // down on the side where the weight is
    window: z => 0.15 + 0.85 * z.sharp,                // open where it stands out most
    checks: z => 0.8 * z.busy,
  };
  function best(list, z, chance) { let top = null, most = -99; for (const k in list) { const v = list[k](z) + chance() * 0.7; if (v > most) { most = v; top = k; } } return top; }

  // ---- the bricks ----
  // Each lays bricks of about `size` over a field w x h. A brick is { x, y, pts } or { x, y, r }: its middle and
  // its corners, clockwise. flat: a ball leaves it as it would leave a wall, up and down or to the side.
  const box = (x, y, w, h) => ({ x: x + w / 2, y: y + h / 2, flat: true, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
  const LAY = {
    block(w, h, size) { const n = Math.round(w / size / 1.1), m = Math.max(3, Math.round(h / size / 0.9)), out = []; for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) out.push(box(c * w / n, r * h / m, w / n, h / m)); return out; },
    long(w, h, size) {
      const n = Math.max(4, Math.round(w / size / 1.6)), m = Math.max(4, Math.round(h / size / 0.66)), a = w / n, b = h / m, out = [];
      for (let r = 0; r < m; r++) { if (r & 1) out.push(box(0, r * b, a / 2, b), box(w - a / 2, r * b, a / 2, b)); for (let c = 0; c < n - (r & 1); c++) out.push(box((c + (r & 1) / 2) * a, r * b, a, b)); }
      return out;
    },
    tall(w, h, size) {
      const n = 2 * Math.round(w / size / 0.74 / 2) + 1, m = Math.max(2, Math.round(h / size / 1.42)), a = w / n, b = h / m, out = [];
      for (let c = 0; c < n; c++) { if (c & 1) out.push(box(c * a, 0, a, b / 2), box(c * a, h - b / 2, a, b / 2)); for (let r = 0; r < m - (c & 1); r++) out.push(box(c * a, (r + (c & 1) / 2) * b, a, b)); }
      return out;
    },
    hive(w, h, size) {
      const n = Math.round(w / size / 1.07), a = w / n, m = Math.max(4, Math.round((h - a * 0.29) / a / 0.87)), b = h / (m + 1 / 3), out = [];           // b: from one row to the next
      for (let r = 0; r < m; r++) for (let c = 0; c < n - (r & 1); c++) { const x = (c + 0.5 + (r & 1) / 2) * a, y = b * (r + 2 / 3), k = b / 3; out.push({ x, y, pts: [[x, y - 2 * k], [x + a / 2, y - k], [x + a / 2, y + k], [x, y + 2 * k], [x - a / 2, y + k], [x - a / 2, y - k]] }); }
      return out;
    },
    button(w, h, size) { const n = Math.round(w / size / 1.02), m = Math.max(3, Math.round(h / size / 1.02)), a = w / n, b = h / m, out = []; for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) out.push({ x: (c + 0.5) * a, y: (r + 0.5) * b, r: Math.min(a, b) / 2 }); return out; },
    gem(w, h, size) {
      const n = Math.round(w / size / 1.36), a = w / n, m = Math.max(4, Math.round(2 * h / size / 1.5) - 1), b = 2 * h / (m + 1), out = [];
      for (let r = 0; r < m; r++) for (let c = 0; c < n - (r & 1); c++) { const x = (c + 0.5 + (r & 1) / 2) * a, y = (r + 1) * b / 2; out.push({ x, y, pts: [[x, y - b / 2], [x + a / 2, y], [x, y + b / 2], [x - a / 2, y]] }); }
      return out;
    },
    // Patchwork: where neighbours are of one colour, one large patch.
    quilt(w, h, size, colour, chance) {
      const n = Math.round(w / size / 0.8), m = Math.max(4, Math.round(h / size / 0.8)), a = w / n, b = h / m, taken = new Uint8Array(n * m), out = [];
      const near = (c, r, i, j) => { const from = colour((c + 0.5) * a, (r + 0.5) * b); for (let y = 0; y < j; y++) for (let x = 0; x < i; x++) if (r + y >= m || c + x >= n || taken[(r + y) * n + c + x] || P.far(from, colour((c + x + 0.5) * a, (r + y + 0.5) * b)) > 26) return false; return true; };
      for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) {
        if (taken[r * n + c]) continue; const luck = chance(), two = luck < 0.65 ? [[2, 1], [1, 2]] : [[1, 2], [2, 1]];
        const [i, j] = (luck < 0.45 && near(c, r, 2, 2) && [2, 2]) || (luck < 0.86 && two.find(k => near(c, r, k[0], k[1]))) || [1, 1];
        for (let y = 0; y < j; y++) for (let x = 0; x < i; x++) taken[(r + y) * n + c + x] = 1; out.push(box(c * a, r * b, a * i, b * j));
      }
      return out;
    },
  };

  // ---- the arrangements ----
  // Is there a brick at u (-1…1 across), v (0…1 down)? `at` is how much the picture stands out there, `low` how far
  // down the field may reach (of the board).
  const STAND = {
    full: () => () => true,
    figure: ({ level }) => (u, v, at) => at >= level,
    islands: ({ peak }) => { const a = peak(-0.9, -0.1), b = peak(0.1, 0.9), y = [clamp(a[1], 0.37, 0.63), clamp(b[1], 0.37, 0.63)]; if (Math.abs(y[0] - y[1]) < 0.12) { y[0] = 0.38; y[1] = 0.62; } return (u, v) => { const i = u < 0 ? 0 : 1; return ((Math.abs(u) - 0.52) / 0.47) ** 2 + ((v - y[i]) / 0.39) ** 2 < 1; }; },
    heart: () => (u, v) => { const a = Math.abs(u); return ((a - 0.47) / 0.52) ** 2 + ((v - 0.35) / 0.35) ** 2 < 1 || (v >= 0.35 && a < 1.02 * (1 - (v - 0.35) / 0.68) ** 0.8); },
    wave: ({ phase }) => (u, v) => { const s = 0.11 * Math.sin(u * 4.4 + phase); return v > 0.11 + s && v < 0.89 + s && Math.abs(v - 0.5 - s) > 0.055; },
    arch: () => (u, v) => { const r = Math.hypot(u, (1 - v) * 0.98); return r < 1.05 && r > 0.44; },
    steps: ({ side }) => (u, v) => v < 0.3 + 0.7 * Math.min(4, Math.floor((side * u + 1) * 2.5)) / 4,
    window: ({ peak }) => { const [x, y] = peak(-0.7, 0.7), a = clamp(x, -0.42, 0.42), b = clamp(y, 0.36, 0.6); return (u, v) => Math.max(Math.abs(u - a) / 0.37, Math.abs(v - b) / 0.22) > 1; },
    checks: ({ side }) => (u, v) => (Math.min(4, Math.floor((u + 1) * 2.5)) + Math.min(3, Math.floor(v * 4)) + (side > 0 ? 1 : 0)) % 2 === 0,
  };
  const COVER = 0.64;               // of the field, where the bricks follow the picture
  const NARROW = 344;               // the board a wall is made on: this wide, and as high as the picture (within bounds)
  const LOW = { full: 0.6, checks: 0.62, steps: 0.64, window: 0.62 };         // of the board's height; else 0.65
  const TOP = 0.075;
  // Every wall should take about as long, a minute or a little more: how many bricks it has, and how many more of
  // them take two hits than the level asks for. Found by letting a hand that is a little late and a little off
  // play every one of them many times.
  const MANY = { full: 88, figure: 80, islands: 72, heart: 78, wave: 80, arch: 80, steps: 62, window: 82, checks: 76 };
  const TOUGH = { full: 0, figure: 12, islands: 8, heart: 6, wave: 10, arch: 10, steps: 2, window: 6, checks: 14 }, TOUGH_KIND = { long: -3, tall: 6, hive: -3 };

  // → { kind, plan, bricks } on a board 1 wide and 1 high; r is of the width
  function design(work, img) {
    const chance = P.seeded(work.id), seen = look(img), { z } = seen, W = NARROW, H = clamp(W * img.naturalHeight / img.naturalWidth, 336, 442);
    const kind = best(KINDS, z, chance), plan = best(PLANS, z, chance), h = H * (LOW[plan] || 0.65), y0 = H * TOP, cut = P.crop(img, W, H);
    const px = x => (cut.sx + x / W * cut.sw) / img.naturalWidth, py = y => (cut.sy + (y0 + y) / H * cut.sh) / img.naturalHeight, at = (x, y) => seen.at(px(x), py(y)), colour = (x, y) => seen.colour(px(x), py(y));
    // Where the picture stands out most between two places across.
    const peak = (a, b) => { let top = [0, 0.5], most = -1; for (let v = 0.1; v < 0.95; v += 0.1) for (let u = a; u <= b + 0.001; u += 0.1) { const s = at((u + 1) / 2 * W, v * h) - 0.1 * Math.abs(v - 0.5); if (s > most) { most = s; top = [u, v]; } } return top; };
    const some = []; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 24; x++) some.push(at(x / 24 * W, y / 20 * h)); some.sort((a, b) => b - a);
    const stands = STAND[plan]({ peak, level: some[Math.floor(some.length * COVER)], phase: chance() * 6.283, side: seen.cx < 0.5 ? -1 : 1 }), luck = Math.floor(chance() * 1e9) + 1;
    const lay = size => LAY[kind](W, h, size, colour, P.seeded(luck)).filter(b => stands(b.x / W * 2 - 1, b.y / h, at(b.x, b.y)));
    // As large as they can be for the wall to have the number of bricks it should have.
    const want = MANY[plan]; let bricks = null, off = 1e9;
    for (let size = 44; size >= 17; size -= 0.5) { const l = lay(size), d = Math.abs(l.length - want); if (d < off) { off = d; bricks = l; } }
    for (const b of bricks) { b.x /= W; b.y = (b.y + y0) / H; if (b.pts) b.pts = b.pts.map(p => [p[0] / W, (p[1] + y0) / H]); else { b.rx = b.r / W; b.ry = b.r / H; } }
    // Which of them take two hits: the first so many of this list.
    const order = bricks.map((_, i) => [chance(), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    return { kind, plan, bricks, order, tough: Math.max(0, TOUGH[plan] + (TOUGH_KIND[kind] || 0)) };
  }

  // ══ The game ════════════════════════════════════════════════════════════
  const OVER = 14, BELOW = 118;                  // px round the board and below it
  const SPEED = [300, 315, 330], HARD = [6, 16, 26];       // by level: px/s of the ball · bricks that take two hits
  const GROW = 1.012, FAST = 1.35;               // a little faster with every catch, up to so much
  const BALL = 8, PAD = 84, PAD_LONG = 132, LONG = 11, STAR = 3.5;           // px, px, px, s, s
  const REST = 0.05;                             // of the bricks may be left: the last ones are no fun
  const GIFTS = 6.75;                            // things that come down in a round, about
  const INK = '#5a3f30', MILK = '#fffdf7', SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], GIFT = { three: '#ffd6d3', wide: '#cfecd2', star: '#ffe9ae' };

  M.add('brick', { foot: 118, create });
  function create(g) {
    const { img, level, calm } = g, room = g.room(), doll = P.doll();
    const W = room.w, H = Math.round(Math.max(Math.min(336, room.h), Math.min(W * img.naturalHeight / img.naturalWidth, room.h)));
    g.board.style.width = W + 'px'; g.board.style.height = H + 'px';
    const under = document.createElement('img'); under.className = 'mini-fill'; under.alt = ''; under.src = img.src; g.board.append(under);
    const veil = P.layer(g.board, W, H, { cls: 'mini-veil' }), front = P.layer(g.board, W, H), fx = P.layer(g.board, W, H, { over: OVER, below: BELOW }), glass = veil.ctx, x = fx.ctx, cut = P.crop(img, W, H);
    P.fog(glass, W, H, img, cut, { milk: 0.78 });

    // ---- the wall ----
    const wall = design(g.work, img), bricks = wall.bricks.map(b => brick(b)), all = bricks.length;
    (function paint() {             // each has the colour of the picture behind it
      const cols = 48, rows = Math.round(48 * H / W), behind = P.grid(img, cols, rows, cut, true);
      for (const b of bricks) {
        const s = [0, 0, 0]; let n = 0; const c0 = clamp(Math.floor((b.x - b.w * 0.4) / W * cols), 0, cols - 1), c1 = clamp(Math.floor((b.x + b.w * 0.4) / W * cols), 0, cols - 1), r0 = clamp(Math.floor((b.y - b.h * 0.4) / H * rows), 0, rows - 1), r1 = clamp(Math.floor((b.y + b.h * 0.4) / H * rows), 0, rows - 1);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { behind[r * cols + c].forEach((v, i) => { s[i] += v; }); n++; }
        const [L, p, q] = P.pretty(s.map(v => v / n)); b.face = P.css([L, p, q]); b.side = P.css([L * 0.74, p, q]); b.shine = P.css([Math.min(97, L + 13), p * 0.8, q * 0.8]);
      }
    })();
    wall.order.slice(0, HARD[level] + wall.tough).forEach(i => { bricks[i].hits = 2; });

    // A brick on this board, with its paths: s the side, f the face on it.
    function brick(b) {
      const o = { x: b.x * W, y: b.y * H, flat: !!b.flat, hits: 1, cracked: false };
      if (b.pts) {
        o.pts = b.pts.map(p => [p[0] * W, p[1] * H]); const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]); o.w = Math.max(...xs) - Math.min(...xs); o.h = Math.max(...ys) - Math.min(...ys);
        const kx = 1 - 2 / o.w, ky = 1 - 2 / o.h, lip = Math.min(4, o.h * 0.15), corner = o.flat ? 6 : 5, small = o.pts.map(p => [o.x + (p[0] - o.x) * kx, o.y + (p[1] - o.y) * ky]), top = o.y - o.h / 2 + 1;
        o.s = soft(small, corner); o.top = small.map(p => [p[0], top + (p[1] - top) * (o.h - 2 - lip) / (o.h - 2)]); o.f = soft(o.top, corner); o.mid = [o.x, o.y - lip / 2];
      } else {
        o.r = Math.min(b.rx * W, b.ry * H); o.w = o.h = o.r * 2; o.mid = [o.x, o.y - 1.6]; o.s = new Path2D(); o.s.arc(o.x, o.y, o.r - 0.8, 0, 7); o.f = new Path2D(); o.f.arc(o.x, o.y - 1.6, o.r - 2.2, 0, 7);
      }
      return o;
    }
    function soft(pts, r) { const p = new Path2D(), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a = m(pts[n - 1], pts[0]); p.moveTo(a[0], a[1]); pts.forEach((q, i) => { const e = m(q, pts[(i + 1) % n]); p.arcTo(q[0], q[1], e[0], e[1], Math.min(r, Math.hypot(e[0] - q[0], e[1] - q[1]) * 0.8)); p.lineTo(e[0], e[1]); }); p.closePath(); return p; }

    // ---- what is in the air ----
    let balls = [], gifts = [], bits = [], lives = 3, combo = 0, wide = 0, strong = 0, still = 0, stuck = 0, shake = 0, live = true, aim = null, stale = true, pops = P.pops(40);
    const pad = { x: W / 2, y: H + 30, w: PAD, dip: 0 }, she = { step: 0, go: 0 }, standing = () => bricks.reduce((n, b) => n + (b.hits > 0 ? 1 : 0), 0);
    serve(); g.hearts(lives); g.say(tr(level ? 'miniBrickTap' : 'miniBrickStart'));

    function serve() { stuck = 0.45; balls = [{ x: pad.x, y: pad.y - 17, vx: 0, vy: 0, rest: true, v: SPEED[level] }]; }
    function send(o, q) { o.vx = Math.cos(q) * o.v; o.vy = Math.sin(q) * o.v; }
    function launch() {
      if (!live || stuck > 0) return;
      for (const o of balls) if (o.rest) { o.rest = false; send(o, -Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.25)); g.begin(); g.tone(440, 0, 0.1, 0.16); g.say(tr('miniBrickBehind')); }
    }
    function crumble(b, n, wild) { for (let i = 0; i < n; i++) bits.push({ x: b.x + (Math.random() - 0.5) * b.w * 0.6, y: b.y, vx: (Math.random() - 0.5) * wild, vy: -40 - Math.random() * 110, z: 4 + Math.random() * 5, c: i % 2 ? b.face : b.shine, t: 0, q: Math.random() * 6 }); }
    // The glass over a brick goes with it, and a little of that round it (under its neighbours).
    function wipe(b) {
      glass.save(); glass.globalCompositeOperation = 'destination-out'; glass.translate(b.x, b.y); glass.scale(b.w, b.h);
      const s = glass.createRadialGradient(0, 0, b.r ? 0.62 : 0.74, 0, 0, 1.05); s.addColorStop(0, '#000'); s.addColorStop(1, 'rgba(0,0,0,0)'); glass.fillStyle = s; glass.beginPath(); glass.arc(0, 0, 1.05, 0, 7); glass.fill(); glass.restore();
    }
    function smash(b, through) {
      still = 0; stale = true; if (b.hits > 1 && !through) { b.hits = 1; b.cracked = true; g.tone(330, 0, 0.07, 0.14); return; }
      b.hits = 0; combo++; wipe(b); crumble(b, 5, 170); g.tone(523 * 2 ** (SCALE[Math.min(10, combo - 1)] / 12), 0, 0.13, 0.16);
      if (gifts.length < 2 && Math.random() < GIFTS / all) gifts.push({ x: b.x, y: b.y, kind: ['three', 'wide', 'star'][Math.floor(Math.random() * 3)], t: 0 });
      if ([6, 12, 20, 30].includes(combo)) (pops = P.pops(40)).add(tr('miniBrickRow', { n: combo }), W / 2, H * 0.8);          // in the place of the one before
      const n = standing(); g.pct(1 - n / all); if (n <= all * REST) won();
    }
    function take(kind) {
      g.tone(784, 0, 0.12, 0.18); g.tone(1175, 0.07, 0.2, 0.18);
      if (kind === 'wide') { wide = LONG; g.say(tr('miniBrickWide')); }
      else if (kind === 'star') { strong = STAR; g.say(tr('miniBrickStar')); }
      else {                        // caught in the very moment the last ball is lost, there is none to make three of
        const o = balls.find(k => !k.rest); if (!o) return; g.say(tr('miniBrickThree'));
        for (const a of [-0.45, 0.45]) if (balls.length < 3) { const n = { ...o }; send(n, Math.atan2(o.vy, o.vx) + a); steer(n); balls.push(n); }
      }
    }

    // ---- the ball ----
    // One that goes almost from side to side would never come down: set it up a little.
    function steer(o) { const s = Math.hypot(o.vx, o.vy); if (Math.abs(o.vy) < s * 0.24) { o.vy = (o.vy < 0 ? -1 : 1) * s * 0.27; o.vx = Math.sign(o.vx || 1) * Math.sqrt(s * s - o.vy * o.vy); } }
    // How far a point is from a brick (less than 0: inside it), and which way is out: [d, x, y].
    function gap(b, px, py) {
      if (b.r) { const dx = px - b.x, dy = py - b.y, d = Math.hypot(dx, dy) || 1; return [d - b.r, dx / d, dy / d]; }
      let near = 1e9, nx = 0, ny = -1, inside = true, deep = -1e9, ix = 0, iy = -1; const q = b.pts;
      for (let i = 0; i < q.length; i++) {
        const a = q[i], c = q[(i + 1) % q.length], ex = c[0] - a[0], ey = c[1] - a[1], len = Math.hypot(ex, ey), k = clamp(((px - a[0]) * ex + (py - a[1]) * ey) / (len * len), 0, 1), dx = px - a[0] - ex * k, dy = py - a[1] - ey * k, d = Math.hypot(dx, dy);
        const over = ((px - a[0]) * ey - (py - a[1]) * ex) / len; if (over > 0) inside = false; if (over > deep) { deep = over; ix = ey / len; iy = -ex / len; }
        if (d < near) { near = d; if (d > 0.001) { nx = dx / d; ny = dy / d; } }
      }
      return inside ? [deep, ix, iy] : [near, nx, ny];
    }
    function bounce(o) {
      let hit = null, d = BALL, nx = 0, ny = 0;
      for (const b of bricks) { if (!b.hits || Math.abs(o.x - b.x) > b.w / 2 + BALL || Math.abs(o.y - b.y) > b.h / 2 + BALL) continue; const k = gap(b, o.x, o.y); if (k[0] < d) { d = k[0]; nx = k[1]; ny = k[2]; hit = b; } }
      if (!hit) return; if (strong > 0) { smash(hit, true); return; }
      let out = BALL - d + 0.01;
      if (hit.flat) { if (Math.abs(nx) > Math.abs(ny)) { nx = Math.sign(nx); ny = 0; } else { ny = Math.sign(ny) || -Math.sign(o.vy); nx = 0; } out = Math.min(out, 2); }
      const into = o.vx * nx + o.vy * ny; if (into < 0) { o.vx -= 2 * into * nx; o.vy -= 2 * into * ny; if (!hit.flat) steer(o); } o.x += nx * out; o.y += ny * out; smash(hit);
    }
    function fly(o, dt) {           // in short steps: it must not pass through anything
      for (let left = o.v * dt; left > 0 && live;) {
        const m = Math.min(4, left), s = Math.hypot(o.vx, o.vy) || 1; left -= m; o.x += o.vx / s * m; o.y += o.vy / s * m;
        if (o.x < BALL) { o.x = BALL; o.vx = Math.abs(o.vx); steer(o); } else if (o.x > W - BALL) { o.x = W - BALL; o.vx = -Math.abs(o.vx); steer(o); } if (o.y < BALL) { o.y = BALL; o.vy = Math.abs(o.vy); }
        if (o.vy > 0 && o.y > pad.y - BALL - 6 && o.y < pad.y + 9 && Math.abs(o.x - pad.x) < pad.w / 2 + BALL * 0.8) {        // caught: where on the cushion says where it goes
          o.v = Math.min(SPEED[level] * FAST, o.v * GROW); send(o, -Math.PI / 2 + clamp((o.x - pad.x) / (pad.w / 2), -1, 1) * 1.05); o.y = pad.y - BALL - 6; if (balls.length < 2) combo = 0; pad.dip = 0.18; g.tone(262, 0, 0.09, 0.15);
        }
        bounce(o); if (o.y > pad.y + 66) { o.gone = true; return; }
      }
    }
    function step(dt) {
      stuck -= dt; pad.dip = Math.max(0, pad.dip - dt); she.go -= dt; pad.w += ((wide > 0 ? PAD_LONG : PAD) - pad.w) * Math.min(1, dt * 12);
      if (aim != null) { const way = clamp(aim, pad.w / 2, W - pad.w / 2) - pad.x, m = Math.sign(way) * Math.min(Math.abs(way), 1500 * dt); pad.x += m; if (Math.abs(m) > 0.4) { she.step += Math.abs(m); she.go = 0.12; } }
      pad.x = clamp(pad.x, pad.w / 2, W - pad.w / 2); const flying = balls.some(o => !o.rest); if (flying) { wide -= dt; strong -= dt; still += dt; }
      for (const o of balls) { if (o.rest) { o.x = pad.x; o.y = pad.y - 17; } else fly(o, dt); if (!live) return; }
      // It has not met a brick for long: another way.
      if (still > 7 && flying) { still = 3; for (const o of balls) if (!o.rest) { send(o, Math.atan2(o.vy, o.vx) + (Math.random() - 0.5) * 0.7); steer(o); } }
      balls = balls.filter(o => !o.gone);
      gifts = gifts.filter(k => { k.t += dt; k.y += 125 * dt; if (k.y > pad.y - 20 && k.y < pad.y + 26 && Math.abs(k.x - pad.x) < pad.w / 2 + 16) { take(k.kind); return false; } return k.y < H + 120; });
      if (!balls.length) dropped();
    }
    function dropped() {
      lives--; g.hearts(lives); shake = 0.3; combo = 0; wide = strong = 0; gifts = []; g.tone(220, 0, 0.25, 0.24); g.tone(165, 0.1, 0.3, 0.22);
      if (lives > 0) { serve(); g.say(tr(lives === 1 ? 'miniBrickLast' : 'miniBrickAgain')); return; }
      live = false; g.say(tr('miniBrickOut')); g.lose({ title: tr('miniBrickRest', { n: standing() }), again: tr('miniGoOn') });
    }
    function won() {
      live = false; stale = true; balls = []; gifts = []; strong = 0; for (const b of bricks) if (b.hits > 0) { b.hits = 0; crumble(b, 4, 200); }
      g.say(tr('miniAll')); if (calm) veil.el.style.opacity = 0; else veil.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 300, fill: 'forwards' });
      g.win({ stars: lives });
    }

    // ---- the hand: the cushion goes where the finger or the mouse is ----
    g.listen('pointerdown', e => { g.hold(e); aim = g.at(e).x; launch(); });
    // A mouse may leave the game's column on a wide screen: the cushion still has to reach the wall.
    const away = new AbortController(); addEventListener('pointermove', e => { if (live && (e.pointerType === 'mouse' || e.buttons)) aim = g.at(e).x; }, { signal: away.signal });
    const keys = []; g.keys(key => {
      if (key === ' ') { launch(); return true; } if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
      if (!keys.includes(key)) keys.push(key); aim = key === 'ArrowLeft' ? 0 : W; return true;
    }, key => { const i = keys.indexOf(key); if (i < 0) return; keys.splice(i, 1); aim = keys.length ? (keys[0] === 'ArrowLeft' ? 0 : W) : pad.x; });

    // ---- the picture ----
    const pill = (c, px, py, w, h, r) => { c.beginPath(); c.roundRect(px, py, w, h, r); };
    const disc = (c, px, py, r) => { c.beginPath(); c.arc(px, py, r, 0, 7); };
    function star(px, py, r, q) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = q + i * Math.PI / 5, k = i % 2 ? r * 0.48 : r; x[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * k, py + Math.sin(a) * k); } x.closePath(); }
    function drawWall() {           // only when it has changed
      stale = false; front.clear(); const c = front.ctx; c.lineCap = c.lineJoin = 'round';
      for (const b of bricks) {
        if (!b.hits) continue; const [mx, my] = b.mid; c.fillStyle = b.side; c.fill(b.s); c.fillStyle = b.face; c.fill(b.f); c.fillStyle = b.shine;
        if (b.flat) { pill(c, b.x - b.w / 2 + 5, b.y - b.h / 2 + 4, b.w * 0.42 - 2, 3.5, 2); c.fill(); }
        else if (b.r) { c.lineWidth = 1.6; c.strokeStyle = b.shine; disc(c, mx, my, b.r * 0.66); c.stroke(); if (b.hits < 2 && !b.cracked) { c.fillStyle = b.side; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { disc(c, mx + i * b.r * 0.22, my + j * b.r * 0.22, b.r * 0.1); c.fill(); } } }
        else if (b.pts.length === 4) { c.beginPath(); inner(b, 0.5).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1] - b.h * 0.04)); c.closePath(); c.fill(); }          // a gem
        else { pill(c, b.x - b.w * 0.24, b.y - b.h * 0.27, b.w * 0.3, 3.5, 2); c.fill(); }
        if (b.hits > 1) {           // sewn on: takes two
          c.strokeStyle = MILK; c.lineWidth = 2.4; c.setLineDash([4, 4]); if (b.r) { disc(c, mx, my, b.r * 0.66); c.stroke(); } else c.stroke(soft(b.flat ? b.top.map(p => [p[0] + Math.sign(mx - p[0]) * 4.5, p[1] + Math.sign(my - p[1]) * 4.5]) : inner(b, 0.68), 3.5)); c.setLineDash([]);
        } else if (b.cracked) {
          const w = Math.min(b.w, b.h * 1.3) * 0.5, h = b.h * 0.42; c.strokeStyle = MILK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(mx - w * 0.35, my - h * 0.8); c.lineTo(mx, my - h * 0.2); c.lineTo(mx - w * 0.15, my + h * 0.12); c.lineTo(mx + w * 0.35, my + h * 0.8); c.stroke();
        }
      }
    }
    const inner = (b, k) => b.top.map(p => [b.mid[0] + (p[0] - b.mid[0]) * k, b.mid[1] + (p[1] - b.mid[1]) * k]);
    function drawGift(k) {
      disc(x, k.x, k.y, 17 + (calm ? 0 : Math.sin(k.t * 7))); x.fillStyle = GIFT[k.kind]; x.fill(); x.lineWidth = 2.6; x.strokeStyle = INK; x.stroke();
      if (k.kind === 'star') { star(k.x, k.y, 9, k.t - 1.57); x.fillStyle = '#f0b429'; x.fill(); x.lineWidth = 1.6; x.stroke(); }
      else if (k.kind === 'three') { x.fillStyle = '#ff7f6b'; x.lineWidth = 1.5; for (const [a, b] of [[0, -5], [-5.5, 4], [5.5, 4]]) { disc(x, k.x + a, k.y + b, 4); x.fill(); x.stroke(); } }
      else { x.lineWidth = 3; x.beginPath(); x.moveTo(k.x - 9, k.y); x.lineTo(k.x + 9, k.y); for (const s of [-1, 1]) { x.moveTo(k.x + 5 * s, k.y - 4); x.lineTo(k.x + 9 * s, k.y); x.lineTo(k.x + 5 * s, k.y + 4); } x.stroke(); }
    }
    function drawDoll() {           // she runs along with the cushion over her head
      const run = she.go > 0 && live, hop = run ? Math.abs(Math.sin(she.step * 0.07)) * 4 : 0, dip = pad.dip > 0 ? Math.sin(pad.dip / 0.18 * Math.PI) * 4 : 0, Z = 96;
      x.save(); x.translate(pad.x, pad.y + 84); x.beginPath(); x.ellipse(0, -3, 20, 5, 0, 0, 7); x.fillStyle = 'rgba(90,63,48,.18)'; x.fill(); if (run) x.rotate(Math.sin(she.step * 0.07) * 0.07);
      if (doll.complete && doll.naturalWidth) x.drawImage(doll, 0, 92, 460, 368, -Z / 2, -Z * 0.8 - hop + dip, Z, Z * 0.8); x.restore();
      const px = pad.x - pad.w / 2, py = pad.y - 6 + dip; pill(x, px, py, pad.w, 18, 9); x.fillStyle = '#e57a60'; x.fill(); pill(x, px, py, pad.w, 14, 8); x.fillStyle = '#ff9b82'; x.fill(); pill(x, px, py, pad.w, 18, 9); x.lineWidth = 2.6; x.strokeStyle = INK; x.stroke();
      x.setLineDash([5, 5]); x.lineWidth = 1.8; x.strokeStyle = MILK; x.beginPath(); x.moveTo(px + 10, py + 7); x.lineTo(px + pad.w - 10, py + 7); x.stroke(); x.setLineDash([]);
    }
    function drawBall(o, t) {
      x.strokeStyle = INK;
      if (strong > 0 && !o.rest) {
        x.fillStyle = '#ffd97a'; for (let i = 3; i > 0; i--) { x.globalAlpha = 0.16 * (4 - i); disc(x, o.x - o.vx * 0.012 * i, o.y - o.vy * 0.012 * i, BALL + 1); x.fill(); } x.globalAlpha = 1; star(o.x, o.y, BALL * 1.7, t * 0.009); x.fill(); x.lineWidth = 2.2; x.stroke();
      } else { disc(x, o.x, o.y, BALL); x.fillStyle = MILK; x.fill(); x.lineWidth = 2.6; x.stroke(); disc(x, o.x + 2, o.y + 2.5, 2.6); x.fillStyle = '#ffc3b8'; x.fill(); }
    }
    function draw(t, dt) {
      if (stale) drawWall(); fx.clear(); x.save(); if (shake > 0) { shake -= dt; if (!calm) x.translate(Math.sin(t * 0.09) * 4 * Math.max(0, shake) / 0.3, 0); } x.lineCap = x.lineJoin = 'round';
      bits = bits.filter(o => { o.t += dt; const k = o.t / 0.55; if (k >= 1) return false; o.vy += 700 * dt; o.x += o.vx * dt; o.y += o.vy * dt; x.save(); x.globalAlpha = 1 - k * k; x.translate(o.x, o.y); x.rotate(o.q + o.t * 7); x.fillStyle = o.c; pill(x, -o.z / 2, -o.z / 2, o.z, o.z, 2); x.fill(); x.restore(); return true; });
      gifts.forEach(drawGift); drawDoll(); for (const o of balls) drawBall(o, t); pops.draw(x, dt); x.restore();
    }

    return {
      get state() { return { W, H, kind: wall.kind, plan: wall.plan, bricks, all, left: standing(), balls, gifts, pad, lives, live, strong, wide }; },
      set balls(l) { balls = l; }, set gifts(l) { gifts = l; }, set lives(n) { lives = n; g.hearts(n); }, set aim(v) { aim = v; }, launch, smash, step, take,
      frame(t, dt) { if (live) step(dt); draw(t, dt); },
      dispose() { away.abort(); },
      again() { lives = 3; g.hearts(lives); live = true; keys.length = 0; aim = null; serve(); g.say(tr('miniOnward')); },
    };
  }
})(window.Mini);
