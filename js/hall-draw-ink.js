// Hall.drawInk — strokes: what each tool looks like, writing them down, reading them, playing them back. The agreement is js/hall-draw-plan.js.
// Needs js/hall-draw-plan.js and nothing else of the hall: the admin page draws with it, too.
//
// Every dot of the picture is worked out here, in plain numbers, and only then put onto the canvas. The canvas' own lines are smoothed a
// little differently by every browser and every graphics chip; this way a drawing is the same everywhere, and what comes about bit by bit
// under a finger is, to the dot, what stroke() makes of it at once:
//   · a stroke is a chain of round dabs joined up. mask: how deep inside the stroke a dot lies, the greatest of all joints, whatever their order
//   · then each dot of the mask becomes colour, from the mask, the place on the sheet and the number of the stroke alone, always on top
//     of the picture as it was BEFORE the stroke (base). So a dot may be worked out again and again while the stroke grows
//   · points are first made into what will be stored (walk): whole units, no two alike in a row, no step longer than a byte holds
// Only the tiles (TILE × TILE dots) in which something changes are touched. That is why it is quick, and why undoing costs next to nothing.
//
//   sheet beyond the agreement:   cancel()  the stroke that has begun never was (a finger that turned out to be a pinch) · restore() does it, too
//                                 more(points) -> false when the stroke can hold no more (POINTS_STROKE): end it, and begin another
//                                 end() -> the stroke as read() will give it back
//                                 begin(s) takes s.points along, if there are any. Call more() once a frame with all that has come
//                                 snapshot() shares what has not changed with the one before; 50 of them are cheap
//                                 sheet(canvas, { view: { x, y, k } })  a part of the paper only, as sharp as the canvas is: (x, y) the unit at its upper left corner, k dots to a
//                                 unit. The canvas may be of any shape. sheet.view says what it came to (the corner lies on a whole dot). The tooth of the paper belongs to the
//                                 paper, not to the canvas: enlarged it is the same picture
//   paint(ink, size, { signal, budget }) -> canvas | null | LATER     budget: ms of work, no more in this call. LATER: not finished, but kept; ask again
//                                 with the same ink and size, and it goes on from there. HALF unfinished ones are kept, for a minute after they were last asked for
//   knows(tool) -> bool
//   SPACE(tool, width) -> units   points closer together than this show nothing but the trembling of a finger
"use strict";
window.Hall = window.Hall || {};
(function (H) {
  const P = H.drawPlan, { SIDE, TOOLS } = P, LAST = SIDE - 1, TILE = 16, FAR = 127;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), PAPER = rgb(P.PAPER);
  const hash = n => { let h = Math.imul(n + 0x9e3779b9 | 0, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };

  // ==================== the tooth of the paper, and how water spreads on it ====================
  // Three patterns that repeat every CELL units, made once for a size of canvas: [grain] is small and hard, [fine] finer still, [cloud] large and soft.
  // Evened out: as many dots of them are as dark as 10 as are as dark as 200, so "fill 60 %" is simply "below 153".
  const CELL = 256, patterns = new Map();
  function pattern(n, parts) {
    const sum = new Float32Array(n * n);
    for (const [cells, weight, seed] of parts) {
      const at = new Float32Array(cells * cells); for (let i = 0; i < at.length; i++) at[i] = hash(i * 7 + seed) / 4294967296;
      const ix = new Int32Array(n), jx = new Int32Array(n), fx = new Float32Array(n);
      for (let x = 0; x < n; x++) { const q = (x + 0.5) * cells / n, k = Math.floor(q), f = q - k; ix[x] = k % cells; jx[x] = (k + 1) % cells; fx[x] = f * f * (3 - 2 * f); }
      for (let y = 0, i = 0; y < n; y++) {
        const r0 = ix[y] * cells, r1 = jx[y] * cells, fy = fx[y];
        for (let x = 0; x < n; x++, i++) { const a = ix[x], b = jx[x], f = fx[x], u = at[r0 + a] + (at[r0 + b] - at[r0 + a]) * f, v = at[r1 + a] + (at[r1 + b] - at[r1 + a]) * f; sum[i] += (u + (v - u) * fy) * weight; }
      }
    }
    const count = new Uint32Array(4096), all = parts.reduce((s, p) => s + p[1], 0), key = new Uint16Array(n * n); for (let i = 0; i < key.length; i++) count[key[i] = Math.min(4095, sum[i] / all * 4096 | 0)]++;
    const rank = new Uint8Array(4096); for (let i = 0, s = 0; i < 4096; i++) { s += count[i]; rank[i] = Math.min(255, (s - count[i] / 2) / key.length * 256); }
    const out = new Uint8Array(n * n); for (let i = 0; i < out.length; i++) out[i] = rank[key[i]];
    return out;
  }
  // FINE: twice PART in size and smooth between its dots, for what is enlarged so much that one dot of the pattern would be seen as a square.
  const PART = 768, FINE = 1536;
  function smooth(from, n) {
    const out = new Uint8Array(4 * n * n);
    for (let y = 0, i = 0; y < 2 * n; y++) { const a = (y >> 1) * n, b = (((y + (y & 1 ? 1 : -1)) >> 1) + n) % n * n; for (let x = 0; x < 2 * n; x++, i++) { const c = x >> 1, d = (((x + (x & 1 ? 1 : -1)) >> 1) + n) % n; out[i] = 9 * from[a + c] + 3 * (from[a + d] + from[b + c]) + from[b + d] + 8 >> 4; } }
    return out;
  }
  function paperOf(n) {
    let p = patterns.get(n); if (!p && n === FINE) { const q = paperOf(PART); p = { n, grain: smooth(q.grain, PART), fine: smooth(q.fine, PART), cloud: smooth(q.cloud, PART) }; patterns.set(n, p); }
    if (!p) { p = { n, grain: pattern(n, [[128, 1, 11], [64, 0.7, 23], [32, 0.3, 37]]), fine: pattern(n, [[192, 1, 131], [110, 0.8, 149], [40, 0.25, 167]]), cloud: pattern(n, [[20, 0.45, 53], [9, 1, 71], [4, 0.9, 97]]) }; patterns.set(n, p); if (patterns.size > 5) patterns.delete(patterns.keys().next().value); }
    return p;
  }

  // For each column (or row) of a canvas: which one of the pattern it meets. at: where the canvas begins, in dots · k: dots to a unit · by: 0 … 1, each stroke shifts it by another
  // part of the pattern, the same at every size: what is enlarged must look like what it was.
  function lanes(len, at, k, n, by) { const a = new Uint16Array(len), step = 1 / (k * CELL); let u = (at + 0.5) * step + by + 1e-9; u -= Math.floor(u); for (let i = 0; i < len; i++) { a[i] = u * n; u += step; if (u >= 1) u -= 1; } return a; }
  const part = h => (h % 4096) / 4096;

  // ==================== the tools ====================
  // w: how wide at pressure 0 … 15 · rim: units from the edge to "deep inside", for a nominal width · out: how far beyond its width it may run
  const LOOK = {
    pencil: { w: [0.72, 1.28], rim: w => Math.min(1.6, w * 0.34), out: 0 },
    brush: { w: [0.42, 1.38], rim: w => 1.2 + w * 0.05, out: 0 },
    water: { w: [0.82, 1.14], rim: w => 6 + w * 0.17, out: 0.34 },
    crayon: { w: [0.84, 1.14], rim: w => 2 + w * 0.2, out: 0.12 },
    eraser: { w: [0.92, 1.08], rim: () => 2, out: 0 },
    pastel: { w: [0.78, 1.16], rim: w => 3 + w * 0.34, out: 0.2 },
  };
  const SPACE = (tool, width) => clamp(width * 0.06, 1.5, 5);

  // What becomes of the colours under the stroke: PAINT.tool(sheet, colour, number, width) gives f(tile), which takes the dots of one tile from [base]
  // to [px]. Whole numbers, k in 256ths, and a dot is one word (0xAABBGGRR): this is where the time goes.
  // For water, by how deep inside it is: HARD, where it has dried with an edge, and SOFT, where it ran out into the paper. WET: by the tooth. DEEP, VEIL: both
  // together for the middle of it, in 256ths, by the tooth and by the cloud.
  const HARD = new Float32Array(256), SOFT = new Float32Array(256), WET = new Float32Array(256), DEEP = new Int32Array(256), VEIL = new Int32Array(256);
  for (let v = 0; v < 256; v++) {
    const q = v / 255, up = Math.min(1, q / 0.05), ring = Math.exp(-((q - 0.09) / 0.1) * ((q - 0.09) / 0.1)), f = Math.min(1, q / 0.62);
    HARD[v] = up * (63 + 62 * ring * Math.min(1, (1 - q) * 4)); SOFT[v] = f * f * (3 - 2 * f) * 63; WET[v] = 0.86 + (255 - v) * 0.0011; DEEP[v] = 63 * WET[v] * 256; VEIL[v] = (v - 128) * 25.6;
  }
  const films = new Map();          // what a colour of water lets through, for the last few colours
  function film(c) {
    const key = c[0] << 16 | c[1] << 8 | c[2]; let m = films.get(key); if (m) return m; m = [];
    // by its density, 0 … 255 for 0 … 1.7: three tables of what it lets through of each colour, in 1024ths, and three of what it adds of its own
    for (let j = 0; j < 3; j++) { const a = new Int32Array(256), b = new Int32Array(256), v = clamp(c[j] / 255, 0.03, 0.995); for (let d = 0; d < 256; d++) { const q = d / 150, k = Math.min(0.5, q * 0.2); a[d] = Math.pow(v, q) * (1 - k) * 1024; b[d] = c[j] * k * 1024 + 512; } m[j] = a; m[j + 3] = b; }
    films.set(key, m); if (films.size > 40) films.delete(films.keys().next().value); return m;
  }
  const PAINT = {
    // Coloured pencil: it only takes on the paper's tooth, more the harder one presses; twice over it is darker.
    pencil(s, [cr, cg, cb]) {
      const { px32, base32, mask, side, size, paper, cols, rows } = s, { n, fine } = paper, r0 = cr * 0.94 | 0, g0 = cg * 0.94 | 0, b0 = cb * 0.94 | 0, tooth = new Int32Array(256); for (let g = 0; g < 256; g++) tooth[g] = 158 + (128 - g) * 0.62;
      return (x0, y0, x1, y1) => {
        for (let y = y0; y < y1; y++) for (let x = x0, i = y * size + x0, row = rows[y] * n; x < x1; x++, i++) {
          const m = mask[i]; if (m === 0) continue; let k = m * (tooth[fine[row + cols[x]]] + (side[i] >> 2)) >> 8; if (k > 246) k = 246;
          const o = base32[i], r = o & 255, g = o >> 8 & 255, b = o >> 16 & 255; px32[i] = 0xff000000 | b + ((b0 - b) * k >> 8) << 16 | g + ((g0 - g) * k >> 8) << 8 | r + ((r0 - r) * k >> 8);
        }
      };
    },
    // Thick paint: covers what is under it, and shows the hairs that have drawn it.
    brush(s, c, no, width) {
      const { px32, base32, mask, side, size, paper } = s, { n, cloud } = paper, hairs = clamp(Math.round(width / 3.2), 4, 26), streak = new Int32Array(256), h0 = hash(no * 31 + 5), lift = 11 + (255 - (c[0] + c[1] + c[2]) / 3) * 0.05;
      for (let u = 0; u < 256; u++) { const q = u / 256 * hairs, k = Math.floor(q), f = q - k, a = hash(h0 + k) / 4294967296, b = hash(h0 + k + 1) / 4294967296, v = a + (b - a) * f * f * (3 - 2 * f) - 0.5, e = Math.abs(u - 127.5) / 127.5; streak[u] = Math.round((v * 2 * lift - (e > 0.86 ? (e - 0.86) * 60 : 0)) * 64); }
      // tone: the colour a little lighter or darker, -64 … 63 · amount: how much of the streak there is to be seen at this place
      const tone = new Uint32Array(128); for (let i = 0; i < 128; i++) { const [r, g, b] = c.map(v => clamp(v + i - 64, 0, 255)); tone[i] = (0xff000000 | b << 16 | g << 8 | r) >>> 0; }
      const cols = s.lane(0, part(h0)), rows = s.lane(1, part(h0 >>> 9));
      return (x0, y0, x1, y1) => {
        for (let y = y0; y < y1; y++) for (let x = x0, i = y * size + x0, row = rows[y] * n; x < x1; x++, i++) {
          const m = mask[i]; if (m === 0) continue; const w = tone[64 + (streak[side[i]] * (115 + cloud[row + cols[x]]) >> 14) & 127]; if (m === 255) { px32[i] = w; continue; }
          const o = base32[i], r = o & 255, g = o >> 8 & 255, b = o >> 16 & 255; px32[i] = 0xff000000 | b + (((w >> 16 & 255) - b) * m >> 8) << 16 | g + (((w >> 8 & 255) - g) * m >> 8) << 8 | r + (((w & 255) - r) * m >> 8);
        }
      };
    },
    // Water colour: a clear film that lets through what is below it, gathers at its edge as it dries, settles in the paper's tooth, and has
    // run a little here and there. Within one stroke it is one puddle; the next one over it is darker.
    water(s, c, no) {
      const { px32, base32, mask, size, high, half, halfH, paper } = s, two = s.grid === 2, { n, grain, cloud } = paper, { cols, rows } = s, h = hash(no * 17 + 3), by = part(h >>> 8), cols2 = s.lane(0, part(h)), rows2 = s.lane(1, by), cols3 = s.lane(0, by), rows3 = s.lane(1, part(h >>> 16));
      const [tr, tg, tb, ar, ag, ab] = film(c);
      return (x0, y0, x1, y1) => {
        // The middle of a large puddle, where there is no edge far and wide: most of it, and quick.
        let all = two; if (two) { const a = Math.max(0, x0 - 1 >> 1), b = Math.min(half - 1, x1 >> 1); for (let y = Math.max(0, y0 - 1 >> 1), e = Math.min(halfH - 1, y1 >> 1); all && y <= e; y++) for (let i = y * half + a, z = y * half + b; i <= z; i++) if (mask[i] !== 255) { all = false; break; } }
        if (all) {
          for (let y = y0; y < y1; y++) for (let i = y * size + x0, z = y * size + x1, row = rows[y] * n, row3 = rows3[y] * n, q = x0; i < z; i++, q++) {
            const d = DEEP[grain[row + cols[q]]] + VEIL[cloud[row3 + cols3[q]]] >> 8, o = base32[i];
            px32[i] = 0xff000000 | (o >> 16 & 255) * tb[d] + ab[d] >> 10 << 16 | (o >> 8 & 255) * tg[d] + ag[d] >> 10 << 8 | (o & 255) * tr[d] + ar[d] >> 10;
          }
          return;
        }
        for (let y = y0; y < y1; y++) {
          const row = rows[y] * n, row2 = rows2[y] * n, row3 = rows3[y] * n, h0 = Math.max(0, y - 1 >> 1) * half, h1 = Math.min(halfH - 1, y + 1 >> 1) * half, fy = y & 1 ? 1 : 3;
          for (let x = x0, i = y * size + x0; x < x1; x++, i++) {
            let m = 0;
            if (!two) m = mask[i]; else { const a = x > 0 ? x - 1 >> 1 : 0, b = x + 1 >> 1 < half ? x + 1 >> 1 : a, m0 = mask[h0 + a], m1 = mask[h0 + b], m2 = mask[h1 + a], m3 = mask[h1 + b], fx = x & 1 ? 1 : 3; m = m0 === m1 && m1 === m2 && m2 === m3 ? m0 : ((m0 * (4 - fx) + m1 * fx) * (4 - fy) + (m2 * (4 - fx) + m3 * fx) * fy) >> 4; }
            if (m === 0) continue; const gr = grain[row + cols[x]], w = cloud[row3 + cols3[x]]; let d = 0;
            if (m === 255) d = DEEP[gr] + VEIL[w] >> 8; else {
              // (the edge wanders: by the cloud in large, by the tooth in small; near the middle no more)
              const v = m - (34 + (cloud[row2 + cols2[x]] - 128) * 0.3 + (gr - 128) * 0.07) * (m < 192 ? 1 : (255 - m) * 0.0159) | 0; if (v <= 0) continue;
              const e = v > 255 ? 255 : v, run = w < 96 ? 0 : w > 190 ? 1 : (w - 96) * 0.01064; d = (HARD[e] + (SOFT[e] - HARD[e]) * run) * WET[gr] + (e > 80 ? (w - 128) * 0.1 : (w - 128) * 0.00125 * e) | 0;
            }
            if (d <= 0) continue; if (d > 255) d = 255; const o = base32[i];
            px32[i] = 0xff000000 | (o >> 16 & 255) * tb[d] + ab[d] >> 10 << 16 | (o >> 8 & 255) * tg[d] + ag[d] >> 10 << 8 | (o & 255) * tr[d] + ar[d] >> 10;
          }
        }
      };
    },
    // Crayon: wax stays on the hills of the paper and leaves the valleys free, more of them where it is pressed less and towards its edge.
    // Every stroke meets the paper a little differently, so going over it again fills it up.
    crayon(s, c, no, width) {
      const { px32, base32, mask, side, size, paper } = s, { n, grain, fine, cloud } = paper, { cols, rows } = s, h = hash(no * 13 + 7), cols2 = s.lane(0, part(h)), rows2 = s.lane(1, part(h >>> 8));
      // full: how much is filled, by how deep inside it is (in 256ths) · hill: the wax is thicker on a hill and looks a little darker there
      // rub: side says where across the stick (32 places) and how hard (8 steps): it leaves finer and thicker tracks side by side
      const full = new Int32Array(256), hill = new Uint32Array(256), rub = new Int32Array(256), tracks = clamp(width / 4.5, 3, 11); for (let m = 0; m < 256; m++) full[m] = m > 130 ? 256 : 96 + m * 1.23;
      for (let d = 0; d < 256; d++) { const q = (d >> 3) / 32 * tracks, k = Math.floor(q), f = q - k, a = hash(h + k * 5) / 4294967296, b = hash(h + k * 5 + 5) / 4294967296; rub[d] = 196 + ((d & 7) - 3.5) * 9 + (a + (b - a) * f * f * (3 - 2 * f) - 0.5) * 74; }
      for (let g = 0; g < 256; g++) { const [r, gg, b] = c.map(v => clamp(v + (g - 120) * 0.16 | 0, 0, 255)); hill[g] = (0xff000000 | b << 16 | gg << 8 | r) >>> 0; }
      return (x0, y0, x1, y1) => {
        for (let y = y0; y < y1; y++) for (let x = x0, i = y * size + x0, row = rows[y] * n, row2 = rows2[y] * n; x < x1; x++, i++) {
          const m = mask[i]; if (m === 0) continue; const c1 = row + cols[x], c2 = row2 + cols2[x], gr = grain[c1] * 2 + fine[c2] + fine[c1] >> 2, fill = (rub[side[i]] + (cloud[c2] - 128 >> 3)) * full[m] >> 8;
          let k = (fill - gr) * 4 + 96; if (k <= 0) { px32[i] = base32[i]; continue; } if (k > 236) k = 236;
          const w = hill[gr], o = base32[i], r = o & 255, g = o >> 8 & 255, b = o >> 16 & 255; px32[i] = 0xff000000 | b + (((w >> 16 & 255) - b) * k >> 8) << 16 | g + (((w >> 8 & 255) - g) * k >> 8) << 8 | r + (((w & 255) - r) * k >> 8);
        }
      };
    },
    // Soft pastel: dust. A thin even film that fades towards the edge, and on it the grains the tooth of the paper has rubbed off: close together in the middle,
    // fewer and fewer further out. It lies on top, a light colour on a dark one, too, but no stroke covers all: the next one over it makes it denser, and softer.
    pastel(s, c, no) {
      const { px32, base32, mask, side, size, half, halfH, paper } = s, two = s.grid === 2, { n, grain, fine, cloud } = paper, { cols, rows } = s, h = hash(no * 29 + 11), cols2 = s.lane(0, part(h), 1.31), rows2 = s.lane(1, part(h >>> 8), 1.31);      // (1.31: the dust repeats at another distance than the paper, so that a large patch in one go shows no pattern)
      // much: how much dust there is, by how deep inside · hard: by how hard it is pressed, in 256ths · tone: by the tooth, a grain is a little lighter than what lies between
      const much = new Int32Array(256), hard = new Int32Array(256), tone = new Uint32Array(256); for (let m = 0; m < 256; m++) { const q = m / 255; much[m] = q * q * (3 - 2 * q) * 214 + q * 34; hard[m] = 196 + m * 0.36; }
      for (let g = 0; g < 256; g++) { const [r, gg, b] = c.map(v => clamp(v + (128 - g) * 0.11 + 2 | 0, 0, 255)); tone[g] = (0xff000000 | b << 16 | gg << 8 | r) >>> 0; }
      return (x0, y0, x1, y1) => {
        for (let y = y0; y < y1; y++) {
          const row = rows[y] * n, row2 = rows2[y] * n, own = (y >> 1) * half, h0 = Math.max(0, y - 1 >> 1) * half, h1 = Math.min(halfH - 1, y + 1 >> 1) * half, fy = y & 1 ? 1 : 3;
          for (let x = x0, i = y * size + x0; x < x1; x++, i++) {
            let m = 0, p = i;
            // (how hard it was pressed is known only where there is a mask)
            if (!two) m = mask[i]; else { p = own + (x >> 1); if (mask[p] === 0) continue; const a = x > 0 ? x - 1 >> 1 : 0, b = x + 1 >> 1 < half ? x + 1 >> 1 : a, m0 = mask[h0 + a], m1 = mask[h0 + b], m2 = mask[h1 + a], m3 = mask[h1 + b], fx = x & 1 ? 1 : 3; m = m0 === m1 && m1 === m2 && m2 === m3 ? m0 : ((m0 * (4 - fx) + m1 * fx) * (4 - fy) + (m2 * (4 - fx) + m3 * fx) * fy) >> 4; }
            if (m === 0) continue; const c1 = row + cols[x], c2 = row2 + cols2[x], g = grain[c1] + fine[c1] + fine[c2] * 2 >> 2, d = much[m] * (hard[side[p]] + (cloud[c2] - 128 >> 2)) >> 8;
            let on = (d - g) * 3 + 62; on = on < 0 ? 0 : on > 255 ? 255 : on; const k = d * 58 + on * (d < 144 ? 24 + (d * 183 >> 8) : 127) >> 8; if (k <= 0) { px32[i] = base32[i]; continue; }      // (it may have been more a moment ago, pressed harder)
            const w = tone[g], o = base32[i], r = o & 255, gg = o >> 8 & 255, b = o >> 16 & 255; px32[i] = 0xff000000 | b + (((w >> 16 & 255) - b) * k >> 8) << 16 | gg + (((w >> 8 & 255) - gg) * k >> 8) << 8 | r + (((w & 255) - r) * k >> 8);
          }
        }
      };
    },
    eraser({ px32, base32, mask, size }) {
      const [pr, pg, pb] = PAPER, all = (0xff000000 | pb << 16 | pg << 8 | pr) >>> 0;
      return (x0, y0, x1, y1) => {
        for (let y = y0; y < y1; y++) for (let x = x0, i = y * size + x0; x < x1; x++, i++) {
          const m = mask[i]; if (m === 0) continue; if (m === 255) { px32[i] = all; continue; }
          const o = base32[i], r = o & 255, g = o >> 8 & 255, b = o >> 16 & 255; px32[i] = 0xff000000 | b + ((pb - b) * m >> 8) << 16 | g + ((pg - g) * m >> 8) << 8 | r + ((pr - r) * m >> 8);
        }
      };
    },
  };

  // ==================== points, as they are stored ====================
  // walk(): takes points as they come, gives those that will be stored. What has been stored once goes through unchanged.
  function walk() {
    let x = -1, y = -1, n = 0;
    return (p, out) => {
      const nx = clamp(Math.round(+p[0] || 0), 0, LAST), ny = clamp(Math.round(+p[1] || 0), 0, LAST), np = clamp(Math.round(p[2] == null || p[2] !== p[2] ? 8 : +p[2]), 0, 15);
      if (n && nx === x && ny === y) return true;
      const steps = n ? Math.ceil(Math.max(Math.abs(nx - x), Math.abs(ny - y)) / FAR) : 1, sx = x, sy = y;
      for (let k = 1; k <= steps; k++) { if (n >= P.POINTS_STROKE) return false; x = Math.round(sx + (nx - sx) * k / steps); y = Math.round(sy + (ny - sy) * k / steps); if (!n) { x = nx; y = ny; } out.push([x, y, np]); n++; }
      return true;
    };
  }
  function tidy(s) { const points = [], go = walk(); for (const p of s.points) if (!go(p, points)) break; return { tool: TOOLS.includes(s.tool) ? s.tool : 'brush', color: [0, 1, 2].map(i => clamp(Math.round(+(s.color && s.color[i]) || 0), 0, 255)), width: clamp(Math.round(+s.width || 1), 1, P.MAX_WIDTH), points }; }

  // ==================== the sheet ====================
  // view: { x, y, k } a part of the paper only: the unit at its upper left corner, and dots to a unit. The canvas may then be of any shape.
  function sheet(on, { view = null } = {}) {
    const canvas = typeof on === 'number' ? document.createElement('canvas') : on; if (typeof on === 'number') canvas.width = canvas.height = clamp(Math.round(on), 16, 2048); else if (!view && canvas.height !== canvas.width) canvas.height = canvas.width;
    const size = canvas.width, high = canvas.height, all = size * high, g = canvas.getContext('2d'), image = new ImageData(size, high), px = image.data, px32 = new Uint32Array(px.buffer), base32 = new Uint32Array(all), fine = new Uint8Array(all), side = new Uint8Array(all);
    const f = view ? view.k : size / SIDE, left = view ? Math.round(view.x * f) : 0, top0 = view ? Math.round(view.y * f) : 0, T = Math.ceil(size / TILE), tiles = T * Math.ceil(high / TILE), dirty = new Uint8Array(tiles), used = new Uint8Array(tiles), s = { px32, base32, mask: fine, side, size, high, half: size + 1 >> 1, halfH: high + 1 >> 1, cols: null, rows: null, lane: (down, by, wide = 1) => lanes(down ? high : size, down ? top0 : left, f * wide, s.paper.n, by), coarse: null, paper: null };      // coarse: the mask of a wide wash or a wide pastel, one dot for four: its edge is as soft as that
    // kept: of each tile the copy that is still what is on the sheet, for snapshots · blank: the same for an empty tile
    let kept = new Array(tiles).fill(null), now = null, held = 0, putX0 = size, putY0 = high, putX1 = 0, putY1 = 0;
    const word = (0xff000000 | PAPER[2] << 16 | PAPER[1] << 8 | PAPER[0]) >>> 0, blank = new Uint32Array(TILE * TILE).fill(word);

    const box = t => { const x = t % T * TILE, y = (t / T | 0) * TILE; return [x, y, Math.min(size, x + TILE), Math.min(high, y + TILE)]; };
    function shown(x0, y0, x1, y1) { if (x0 < putX0) putX0 = x0; if (y0 < putY0) putY0 = y0; if (x1 > putX1) putX1 = x1; if (y1 > putY1) putY1 = y1; }
    function put() { if (held || putX1 <= putX0) return; g.putImageData(image, 0, 0, putX0, putY0, putX1 - putX0, putY1 - putY0); putX0 = size; putY0 = high; putX1 = putY1 = 0; }

    // One joint: from (ax, ay) with radius ar to b. Deeper inside than any joint before: written down, with its side: for a brush where across
    // it lies (which hair), else how hard it was pressed there; for a crayon a little of both. (Of a mask that is one dot for four only for dust: a wash does not ask.)
    // on: the joint before it ended here; whatever lies behind a is as deep inside that one already.
    function joint(ax, ay, ar, ap, bx, by, br, bp, on) {
      const { k, pad, across, mask, grid, dust } = now, side2 = grid === 2, wide = side2 ? s.half : size, tall = side2 ? s.halfH : high, top = (ar > br ? ar : br) + pad, top2 = top * top, y0 = Math.max(0, Math.floor(Math.min(ay, by) - top)), y1 = Math.min(tall - 1, Math.ceil(Math.max(ay, by) + top)); if (y1 < y0 || (ax > bx ? ax : bx) + top < 0 || (ax < bx ? ax : bx) - top > wide) return;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, il = l2 > 1e-9 ? 1 / Math.sqrt(l2) : 0, ux = il ? dx * il : 1, uy = il ? dy * il : 0, dr = br - ar, dp = bp - ap, len = l2 * il, rate = il ? 1 / len : 0;
      const ra = ar + pad, rb = br + pad, deep = 255 / k, hair = 254 / (ar + br), down = dy > 1e-6 || dy < -1e-6 ? 1 / dy : 0, deepA = ra > deep ? (ra - deep) * (ra - deep) : -1, deepB = rb > deep ? (rb - deep) * (rb - deep) : -1, sx = uy * top, sy = -ux * top;
      for (let y = y0; y <= y1; y++) {
        // from where to where the joint lies in this row: its two round ends, and its two straight sides between them
        const qy = y + 0.5 - ay, qb = y + 0.5 - by; let lo = Infinity, hi = -Infinity;
        if (qy * qy < top2) { const h = Math.sqrt(top2 - qy * qy); lo = ax - h; hi = ax + h; } if (qb * qb < top2) { const h = Math.sqrt(top2 - qb * qb); if (bx - h < lo) lo = bx - h; if (bx + h > hi) hi = bx + h; }
        if (down !== 0) { let t = (qy + sy) * down; if (t > 0 && t < 1) { const x = ax - sx + dx * t; if (x < lo) lo = x; if (x > hi) hi = x; } t = (qy - sy) * down; if (t > 0 && t < 1) { const x = ax + sx + dx * t; if (x < lo) lo = x; if (x > hi) hi = x; } }
        if (on) { const c = qy * uy; if (ux > 1e-6) { const x = ax - c / ux; if (x > lo) lo = x; } else if (ux < -1e-6) { const x = ax - c / ux; if (x < hi) hi = x; } else if (c < 0) continue; }
        const x0 = Math.max(0, Math.floor(lo - 0.5)), x1 = Math.min(wide - 1, Math.ceil(hi + 0.5)); let first = -1, last = 0;
        // (round a it is as deep as can be already: that piece of the row is left out)
        let gap = x1 + 1, after = gap; if (on && deepA > 0 && qy * qy < deepA) { const h = Math.sqrt(deepA - qy * qy) - 1; if (h > 2) { gap = Math.max(x0, Math.ceil(ax - h)); after = Math.max(gap, Math.floor(ax + h)); } }
        // along: how far on the way from a to b · off: how far beside it
        let along = (x0 - 0.5 - ax) * ux + qy * uy, off = (x0 - 0.5 - ax) * uy - qy * ux;
        for (let x = x0, i = y * wide + x0; x <= x1; x++, i++) {
          if (x === gap) { const by = after - gap; x += by; i += by; along += ux * by; off += uy * by; gap = -1; if (x > x1) break; }
          along += ux; off += uy; const had = mask[i]; if (had === 255) continue;
          let v = 0, t = 0, r = ar;
          if (along > 0 && along < len) { t = along * rate; r = ar + dr * t; v = (r + pad - (off < 0 ? -off : off)) * k; }
          else if (along > 0) { const a = along - len, d2 = a * a + off * off; if (d2 >= rb * rb) continue; t = 1; r = br; v = d2 <= deepB ? 255 : (rb - Math.sqrt(d2)) * k; }
          else { const d2 = along * along + off * off; if (d2 >= ra * ra) continue; v = d2 <= deepA ? 255 : (ra - Math.sqrt(d2)) * k; }
          if (v <= had + 1) { if (v <= had || (v | 0) <= had) continue; }
          mask[i] = v >= 255 ? 255 : v; if (!across) { if (!side2 || dust) side[i] = ap + dp * t; } else { const q = off * hair + 128, u = q < 0 ? 0 : q > 255 ? 255 : q; side[i] = across === 1 ? u : u & 248 | ap + dp * t >> 5; }
          if (first < 0) first = x; last = x;
        }
        if (first < 0) continue;
        if (!side2) { const row = (y / TILE | 0) * T; for (let c = first / TILE | 0, e = last / TILE | 0; c <= e; c++) dirty[row + c] = 1; }
        else for (let c = Math.max(0, first * 2 - 1) / TILE | 0, e = Math.min(size - 1, last * 2 + 2) / TILE | 0, v0 = Math.max(0, y * 2 - 1) / TILE | 0, v1 = Math.min(high - 1, y * 2 + 2) / TILE | 0; c <= e; c++) { dirty[v0 * T + c] = 1; dirty[v1 * T + c] = 1; }
      }
    }
    // The curve through the points: from the middle of one step to the middle of the next, bent at the point between. Cut into joints
    // no shorter than they have to be: a wide brush does not go over the same place twenty times.
    function to(x, y, r, p, force) {
      const o = now;
      // (The dab that was there from the first touch had no direction yet: it is taken back.)
      if (o.dabbed) { o.dabbed = false; wipe(o.x, o.y, o.r); }
      const dx = x - o.x, dy = y - o.y; if (!force && dx * dx + dy * dy < o.least * o.least) { o.wait = true; o.wx = x; o.wy = y; o.wr = r; o.wp = p; return; }
      joint(o.x, o.y, o.r, o.p, x, y, r, p, o.any); o.x = x; o.y = y; o.r = r; o.p = p; o.wait = false; o.any = true;
    }
    function feed(p) {
      const o = now, x = (p[0] + 0.5) * o.f - left / o.grid, y = (p[1] + 0.5) * o.f - top0 / o.grid, d = o.n ? Math.hypot(x - o.lx, y - o.ly) : 0;
      // The pressure comes in sixteen steps; the line must not.
      const want = p[2] * 17; o.press = o.n ? o.press + (want - o.press) * (d / (d + o.ease)) : want; const r = o.half * (o.w0 + (o.w1 - o.w0) * o.press / 255), q = o.press;
      if (!o.n) { o.x = x; o.y = y; o.r = r; o.p = q; } else {
        const mx = (o.lx + x) / 2, my = (o.ly + y) / 2, mr = (o.lr + r) / 2, mp = (o.lp + q) / 2;
        if (o.n === 1) to(mx, my, mr, mp); else {
          const ax = o.mx, ay = o.my, cx = o.lx, cy = o.ly, len = Math.hypot(cx - ax, cy - ay) + Math.hypot(mx - cx, my - cy), bend = Math.hypot(ax - 2 * cx + mx, ay - 2 * cy + my), cuts = clamp(Math.ceil(Math.max(len / o.cut, Math.sqrt(bend * 2.2 * o.grid))), 1, 40);
          for (let i = 1; i <= cuts; i++) { const t = i / cuts, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; to(a * ax + b * cx + c * mx, a * ay + b * cy + c * my, o.mr + (mr - o.mr) * t, o.mp + (mp - o.mp) * t); }
        }
        o.mx = mx; o.my = my; o.mr = mr; o.mp = mp;
      }
      o.lx = x; o.ly = y; o.lr = r; o.lp = q; o.n++;
    }
    // A first point alone is a dab already: one sees at once that one has touched the paper.
    function dab() { const o = now; if (o.n && !o.any && !o.dabbed) { joint(o.x, o.y, o.r, o.p, o.x, o.y, o.r, o.p, false); o.dabbed = true; } }
    function wipe(x, y, r) {
      const { mask, grid } = now, q = Math.ceil(r + now.pad) + 2, wide = grid === 2 ? s.half : size, tall = grid === 2 ? s.halfH : high, x0 = Math.max(0, Math.floor(x) - q), x1 = Math.min(wide, Math.ceil(x) + q), y0 = Math.max(0, Math.floor(y) - q), y1 = Math.min(tall, Math.ceil(y) + q); if (x1 <= x0 || y1 <= y0) return;
      for (let j = y0; j < y1; j++) mask.fill(0, j * wide + x0, j * wide + x1);
      const c0 = Math.max(0, x0 * grid - 1), c1 = Math.min(size, x1 * grid + 1), v0 = Math.max(0, y0 * grid - 1), v1 = Math.min(high, y1 * grid + 1); for (let j = v0; j < v1; j++) px32.set(base32.subarray(j * size + c0, j * size + c1), j * size + c0); shown(c0, v0, c1, v1);
    }
    function colour() {
      const paint = now.paint;
      for (let t = 0; t < tiles; t++) { if (!dirty[t]) continue; dirty[t] = 0; used[t] = 1; const [x0, y0, x1, y1] = box(t); paint(x0, y0, x1, y1); shown(x0, y0, x1, y1); }
    }

    const api = {
      canvas, size, n: 0, view: { x: left / f, y: top0 / f, k: f },
      clear() { now = null; fine.fill(0); if (s.coarse) s.coarse.fill(0); dirty.fill(0); used.fill(0); px32.fill(word); base32.fill(word); kept = new Array(tiles).fill(blank); api.n = 0; shown(0, 0, size, high); put(); },
      begin(raw) {
        if (now) api.end(); if (!s.paper) { s.paper = paperOf(view ? (f > 3.2 ? FINE : PART) : Math.max(16, Math.round(CELL * f))); s.cols = s.lane(0, 0); s.rows = s.lane(1, 0); } const { tool, color, width } = tidy({ ...raw, points: [] }), L = LOOK[tool], grid = (tool === 'water' || tool === 'pastel') && L.rim(width) * f > 8 ? 2 : 1, q = f / grid, half = width / 2 * q, rim = Math.max(1, L.rim(width) * q);
        if (grid === 2 && !s.coarse) s.coarse = new Uint8Array(s.half * s.halfH); s.mask = grid === 2 ? s.coarse : fine; s.grid = grid;
        now = { s: { tool, color, width, points: [] }, go: walk(), f: q, grid, mask: s.mask, paint: PAINT[tool](s, color, api.n, width), half, w0: L.w[0], w1: L.w[1], k: 255 / rim, pad: 0.5 / grid + L.out * rim, across: tool === 'brush' ? 1 : tool === 'crayon' ? 2 : 0, dust: tool === 'pastel', ease: 6 * q + half * 0.5, least: Math.max(0.35 / grid, half * 0.3), cut: Math.max(6 / grid, half * 3), n: 0, any: false, dabbed: false, wait: false, press: 0 };
        if (half < 0.5) { now.k *= Math.max(0.35, half * 2); } if (raw.points && raw.points.length) api.more(raw.points);
      },
      more(points) {
        if (!now) return false; const fresh = []; let room = true; for (const p of points) if (!now.go(p, fresh)) { room = false; break; }
        for (const p of fresh) { now.s.points.push(p); feed(p); } dab(); if (!held) { colour(); put(); } return room && now.s.points.length < P.POINTS_STROKE;
      },
      end() {
        if (!now) return null; const o = now; if (!o.n) { now = null; return null; }
        if (o.n > 1) { if (o.wait) to(o.wx, o.wy, o.wr, o.wp, true); to(o.lx, o.ly, o.lr, o.lp, true); } dab(); colour(); settle(true); now = null; api.n++; put(); return o.s;
      },
      cancel() { if (!now) return; for (let t = 0; t < tiles; t++) if (dirty[t]) { dirty[t] = 0; used[t] = 1; } settle(false); now = null; put(); },
      stroke(raw) { if (!raw || !raw.points || !raw.points.length) return null; held++; try { api.begin(raw); return api.end(); } finally { held--; put(); } },
      snapshot() {
        if (now) api.end();
        for (let t = 0; t < tiles; t++) if (!kept[t]) { const [x0, y0, x1, y1] = box(t), c = kept[t] = new Uint32Array(TILE * TILE); for (let y = y0, j = 0; y < y1; y++, j += TILE) c.set(px32.subarray(y * size + x0, y * size + x1), j); }
        return { n: api.n, size, tiles: kept.slice() };
      },
      restore(x) {
        if (!x || x.size !== size) return false; api.cancel();
        for (let t = 0; t < tiles; t++) { const c = x.tiles[t]; if (c === kept[t]) continue; const [x0, y0, x1, y1] = box(t); for (let y = y0, j = 0; y < y1; y++, j += TILE) { const row = c.subarray(j, j + x1 - x0); px32.set(row, y * size + x0); base32.set(row, y * size + x0); } kept[t] = c; shown(x0, y0, x1, y1); }
        api.n = x.n; put(); return true;
      },
      // Many at once: nothing is put onto the canvas before it is over.
      hold() { held++; }, free() { if (held) held--; if (!held) { if (now) colour(); put(); } },
    };
    // The stroke has dried (or never was): what it has touched is the same in both pictures again, and its mask is gone.
    function settle(dry) {
      for (let t = 0; t < tiles; t++) {
        if (!used[t]) continue; const from = t; do { used[t] = 0; if (dry) kept[t] = null; t++; } while (t < tiles && t % T && used[t]); t--;      // (neighbours in a row, together)
        const [x0, y0] = box(from), [, , x1, y1] = box(t); if (!dry) shown(x0, y0, x1, y1);
        const from32 = dry ? px32 : base32, to32 = dry ? base32 : px32;        // (by hand: a call for each little row would take longer)
        for (let y = y0; y < y1; y++) for (let i = y * size + x0, z = y * size + x1; i < z; i++) { to32[i] = from32[i]; fine[i] = 0; }
        if (now.grid === 2) for (let y = y0 >> 1, e = y1 + 1 >> 1; y < e; y++) s.coarse.fill(0, y * s.half + (x0 >> 1), y * s.half + (x1 + 1 >> 1));
      }
    }
    api.clear(); return api;
  }

  // ==================== writing and reading ====================
  const can = (() => { try { new CompressionStream('deflate-raw'); new DecompressionStream('deflate-raw'); return typeof Uint32Array === 'function' && !!window.ImageData; } catch (e) { return false; } })();
  const RAW = P.STROKES * 9 + P.POINTS * 3;                          // no honest drawing is longer than this before it is packed
  async function squeeze(bytes, how, most) {
    const io = new how('deflate-raw'), w = io.writable.getWriter(), r = io.readable.getReader(), parts = []; let n = 0; w.write(bytes).catch(() => {}); w.close().catch(() => {});
    for (;;) { const { value, done } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('ink too long'); } parts.push(value); }
    const out = new Uint8Array(n); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
  }
  // What takes the time is neither strokes nor points but how often the sheet is gone over. In whole sheets; the same numbers give the same sum everywhere.
  const LENIENT = 1.1;
  function workOf(width, p) { let long = 0; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1]; long += Math.sqrt(dx * dx + dy * dy); } return width * (long + width) / (SIDE * SIDE); }
  async function write(strokes) {
    const colors = [], index = new Map(), list = []; let points = 0, work = 0;
    // A colour that finds no room any more (the pad offers fewer than there is room for) is the nearest of those there are.
    const place = ([r, g, b]) => {
      const key = r << 16 | g << 8 | b; let i = index.get(key); if (i !== undefined) return i;
      if (colors.length < P.COLORS_MAX) { i = colors.length; colors.push([r, g, b]); } else { let low = Infinity; colors.forEach((c, k) => { const d = (c[0] - r) ** 2 * 2 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 3; if (d < low) { low = d; i = k; } }); }
      index.set(key, i); return i;
    };
    for (const raw of strokes || []) { if (!raw || !raw.points || !raw.points.length) continue; const s = tidy(raw); list.push(s); points += s.points.length; work += workOf(s.width, s.points); }
    const raw = new Uint8Array(list.length * 9 + points * 3); let o = 0;
    for (const s of list) {
      const p = s.points; raw[o++] = TOOLS.indexOf(s.tool) << 5 | (s.tool === 'eraser' ? 0 : place(s.color)); raw[o++] = s.width - 1; raw[o++] = p.length >> 8; raw[o++] = p.length & 255;
      raw[o++] = p[0][0] >> 8; raw[o++] = p[0][0] & 255; raw[o++] = p[0][1] >> 8; raw[o++] = p[0][1] & 255; raw[o++] = p[0][2];
      for (let i = 1; i < p.length; i++) { raw[o++] = p[i][0] - p[i - 1][0]; raw[o++] = p[i][1] - p[i - 1][1]; raw[o++] = p[i][2]; }
    }
    if (!colors.length) colors.push([63, 51, 44]); const body = await squeeze(raw.subarray(0, o), CompressionStream, Infinity), all = new Uint8Array(2 + colors.length * 3 + body.length);
    all[0] = P.V; all[1] = colors.length; colors.forEach((c, i) => all.set(c, 2 + i * 3)); all.set(body, 2 + colors.length * 3);
    let text = ''; for (let i = 0; i < all.length; i += 8192) text += String.fromCharCode.apply(null, all.subarray(i, i + 8192)); const ink = btoa(text);
    return { ink, bytes: ink.length, points, full: Math.max(list.length / P.STROKES, points / P.POINTS, ink.length / P.BYTES, work / P.WORK) };
  }
  // Somebody else has written it. Whatever is not exactly as agreed is no drawing.
  async function read(ink) {
    try {
      if (typeof ink !== 'string' || ink.length < 8 || ink.length > P.BYTES || !/^[A-Za-z0-9+/]+={0,2}$/.test(ink)) return null;
      const text = atob(ink), all = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) all[i] = text.charCodeAt(i);
      const n = all[1]; if (all[0] !== P.V || !n || n > P.COLORS_MAX || all.length < 2 + n * 3 + 1) return null;
      const colors = []; for (let i = 0; i < n; i++) colors.push([...all.subarray(2 + i * 3, 5 + i * 3)]);
      const raw = await squeeze(all.subarray(2 + n * 3), DecompressionStream, RAW), strokes = []; let o = 0, points = 0, work = 0;
      while (o < raw.length) {
        if (o + 9 > raw.length || strokes.length >= P.STROKES) return null;
        const tool = TOOLS[raw[o] >> 5], color = colors[raw[o] & 31], width = raw[o + 1] + 1, count = raw[o + 2] << 8 | raw[o + 3]; let x = raw[o + 4] << 8 | raw[o + 5], y = raw[o + 6] << 8 | raw[o + 7], p = raw[o + 8]; o += 9;
        points += count; if (!tool || !color || !count || count > P.POINTS_STROKE || points > P.POINTS || o + (count - 1) * 3 > raw.length || x > LAST || y > LAST || p > 15) return null;
        const list = [[x, y, p]]; for (let i = 1; i < count; i++, o += 3) { x += raw[o] << 24 >> 24; y += raw[o + 1] << 24 >> 24; p = raw[o + 2]; if (x < 0 || y < 0 || x > LAST || y > LAST || p > 15) return null; list.push([x, y, p]); }
        work += workOf(width, list); if (work > P.WORK * LENIENT) return null; strokes.push({ tool, color: color.slice(), width, points: list });
      }
      return strokes;
    } catch (e) { return null; }
  }

  // ==================== all of it, and as it came about ====================
  const SLICE = 8;      // ms of work, then the page has its turn
  const stepOf = s => clamp(Math.round(1200 / s.width), 4, 48);      // so many points at once: the wider the brush, the longer each of them takes
  // (A message to oneself comes back right after whatever else is waiting, a frame too; a timer would take its time, in a page out of sight a whole second.)
  const breath = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
  const spare = new Map();      // a sheet to draw on and copy from, by size: 10 MB need not be asked for anew for each of many, and are given back after the last
  const LATER = Object.freeze({ later: true }), HALF = 2, REST = 60000; let halves = [], spareTimer = 0;      // halves: what a budget has interrupted: { ink, at, strokes, sh, i, k, asked, came, name }
  function rest() { clearTimeout(spareTimer); spareTimer = setTimeout(() => { spare.clear(); const now = performance.now(); halves = halves.filter(j => now - j.asked < REST); if (halves.length) rest(); else { sent.clear(); patience = 1; } }, 20000); }
  // No room: this one is given up, and those that have begun are finished first; if they made room for one another, none of them ever would be. But one
  // that nobody asks for any more (somebody has walked on) must not stand in the way. Not the clock tells it, for a round of many takes long, but the turns:
  // came: who found no room since it was last asked for, and how often. Somebody back for the second time: all have had their turn, and it has not. It makes room.
  // Should it be asked for after all, that was a mistake, and from then on it takes twice as many turns (patience); with every one that is finished half as many
  // again. So whatever the order in which they are asked for, sooner or later those that have begun stay until they are finished.
  const LEFT = 1000, sent = new Set(); let patience = 1;      // LEFT: ms, never sooner than that · sent: those that had to make room
  // (A short name for one: the ink itself may be 160,000 letters long, and would be kept here many times over.)
  const nameOf = (at, ink) => { let h = 7; for (let i = 0; i < ink.length; i++) h = Math.imul(h, 31) + ink.charCodeAt(i) | 0; return `${at} ${ink.length} ${h}`; };
  function keep(job) {
    const now = job.asked = performance.now(), me = job.name || (job.name = nameOf(job.at, job.ink)); job.came = new Map(); halves = halves.filter(j => now - j.asked < REST);
    if (sent.delete(me)) patience = Math.min(4096, patience * 2);
    if (halves.length >= HALF) {
      const left = halves.filter(j => j.came.get(me) >= patience && now - j.asked > LEFT).sort((x, y) => x.asked - y.asked)[0]; if (!left) { for (const j of halves) j.came.set(me, (j.came.get(me) || 0) + 1); return; }
      halves.splice(halves.indexOf(left), 1); sent.add(left.name);
    }
    halves.push(job);
  }
  async function paint(ink, size, { signal, budget = 0 } = {}) {
    const gone = () => !!(signal && signal.aborted); if (gone()) return null;
    // A very small one is a large one made smaller: the tooth of the paper would be noise otherwise.
    const at = clamp(size < 512 ? 512 : Math.round(size), 16, 2048), had = halves.findIndex(j => j.at === at && j.ink === ink); let job = had < 0 ? null : halves.splice(had, 1)[0];
    if (!job) { const strokes = await read(ink); if (!strokes || gone()) return null; const sh = spare.get(at) || sheet(at); spare.delete(at); sh.hold(); sh.clear(); job = { ink, at, strokes, sh, i: 0, k: 0, asked: 0 }; }
    const { strokes, sh } = job; let since = performance.now(), spent = 0, out = null, later = false;
    try {
      for (; job.i < strokes.length; job.i++, job.k = 0) {
        const s = strokes[job.i], step = stepOf(s); if (!job.k) sh.begin({ ...s, points: [] });
        while (job.k < s.points.length) {
          sh.more(s.points.slice(job.k, job.k + step)); job.k += step; const took = performance.now() - since; if (took <= SLICE) continue;
          spent += took; if (budget && spent >= budget) { later = true; return LATER; } await breath(); if (gone()) return null; since = performance.now();
        }
        sh.end();
      }
      sh.free(); out = document.createElement('canvas'); out.width = out.height = Math.round(size); const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(sh.canvas, 0, 0, out.width, out.height); if (job.asked) { sent.delete(job.name); patience = Math.max(1, patience / 2); } return out;
    } finally { if (later) keep(job); else { if (!out) { sh.cancel(); sh.free(); } spare.set(at, sh); if (spare.size > 1) spare.delete(spare.keys().next().value); } rest(); }
  }

  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function play(canvas, strokes, { seconds = 0, onEnd = null, onPart = null } = {}) {
    // marks: when each stroke begins and how long it takes, in seconds of a steady hand; the whole is then made to fit
    const sh = sheet(canvas), marks = []; let all = 0;
    for (const s of strokes) { const p = s.points; let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const takes = 0.1 + d / 900; marks.push({ at: all, takes }); all += takes + 0.09; }
    const want = clamp(seconds || Math.max(all, Math.min(6, all * 3)), 0.3, 20), fast = all / want || 1;
    let i = 0, k = 0, t = 0, on = false, over = false, rush = false, last = 0, frame = 0, far = 0;
    function end() { over = true; on = false; cancelAnimationFrame(frame); if (onPart) onPart(1); if (onEnd) onEnd(); }
    function step(now) {
      if (!on || over) return; const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; t += dt * fast; const start = performance.now(); sh.hold();
      while (i < strokes.length && (rush || t >= marks[i].at)) {
        const s = strokes[i], m = marks[i], n = s.points.length, upto = rush || t >= m.at + m.takes ? n : Math.ceil(n * (t - m.at) / m.takes); if (!k) sh.begin({ ...s, points: [] });
        if (upto > k) { const next = Math.min(upto, k + stepOf(s)); sh.more(s.points.slice(k, next)); k = next; }
        if (k >= n) { sh.end(); i++; k = 0; } else if (k >= upto) break;
        if (performance.now() - start > SLICE) { if (!rush) t = Math.min(t, m.at + m.takes); break; }        // (a slow phone takes longer over it, and misses nothing)
      }
      sh.free(); if (i >= strokes.length) { end(); return; }
      far = Math.max(far, rush ? i / strokes.length : Math.min(1, t / all)); if (onPart) onPart(far); frame = requestAnimationFrame(step);
    }
    const api = {
      get on() { return on; }, get over() { return over; },
      pause() { if (on) { on = false; cancelAnimationFrame(frame); } },
      go() { if (on || over) return; on = true; last = performance.now(); frame = requestAnimationFrame(step); },
      skip() { if (over) return; rush = true; if (!on) api.go(); },
      stop() { over = true; on = false; cancelAnimationFrame(frame); },
    };
    if (calm()) rush = true; if (strokes.length) api.go(); else Promise.resolve().then(() => { if (!over) end(); });
    return api;
  }

  H.drawInk = Object.freeze({ can, TOOLS, knows: tool => !!LOOK[tool], SPACE, sheet, write, read, paint, play, tidy, LATER });
})(window.Hall);
