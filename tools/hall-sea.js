// Paints the view outside the exhibition hall's windows (js/hall-window.js):
//   hall/sea.webp         the far view, opaque: a sky that repeats sideways, and the sea under it
//   hall/sea-front.webp   what stands in front of it, on transparent: Seongsan Ilchulbong and the
//                         low coast, and the stone wall with rape flowers outside the window
//
//   node tools/hall-sea.js <painting.jpg> [folder for PNG proofs]
//
// <painting.jpg> is the four-in-one sheet the user supplied (not in the
// repository); its lower right quarter is a window with open shutters. Every
// piece used here is cut from between those shutters, enlarged, placed so that
// each strip joins its own other end, and smoothed into brush dabs
// (a Kuwahara filter) so that the enlargement reads as paint, not as blur.
//
// The sizes below are read by js/hall-window.js as well: change them together,
// and raise the ?v= of the two files there.
"use strict";
const path = require('path');
const sharp = require('../node_modules/sharp');

const W = 1536, SKY = 760, SEA = 448, LAND = 160, FRONT = 520;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// A picture being painted: premultiplied colour (0–255) and alpha (0–1); x wraps.
function sheet(w, h) { return { w, h, d: new Float32Array(w * h * 4) }; }
function over(s, x, y, r, g, b, a) {
  if (y < 0 || y >= s.h || a <= 0) return;
  x = ((x % s.w) + s.w) % s.w;
  const i = (y * s.w + x) * 4, k = 1 - a, d = s.d;
  d[i] = r * a + d[i] * k; d[i + 1] = g * a + d[i + 1] * k; d[i + 2] = b * a + d[i + 2] * k; d[i + 3] = a + d[i + 3] * k;
}

(async () => {
  const [, , file, proofs] = process.argv;
  if (!file) { console.error('usage: node tools/hall-sea.js <painting.jpg> [proof folder]'); process.exit(1); }
  const { data: px, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // All coordinates below are in the painting's own pixels.
  const cubic = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const at = (x, y, c) => px[(clamp(y, 0, info.height - 1) * info.width + clamp(x, 0, info.width - 1)) * 3 + c];
  function sample(x, y, out) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    for (let c = 0; c < 3; c++) {
      const r = [];
      for (let j = -1; j < 3; j++) r.push(cubic(at(ix - 1, iy + j, c), at(ix, iy + j, c), at(ix + 1, iy + j, c), at(ix + 2, iy + j, c), fx));
      out[c] = clamp(cubic(r[0], r[1], r[2], r[3], fy), 0, 255);
    }
    return out;
  }
  // Paints the painting's rectangle [x0, y0, x1, y1] with its lower left corner
  // at (dx, base). alpha(r, g, b, x, y) keys and feathers; tint may recolour.
  function paste(s, [x0, y0, x1, y1], dx, base, kx, ky, o = {}) {
    const w = Math.round((x1 - x0) * kx), h = Math.round((y1 - y0) * ky), c = [0, 0, 0], f = o.feather || [0, 0, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / kx, v = (j + 0.5) / ky, x = o.flip ? x1 - u : x0 + u, y = y0 + v;
      sample(x - 0.5, y - 0.5, c);
      let a = o.alpha ? o.alpha(c[0], c[1], c[2], x, y) : 1;
      if (f[0]) a *= smooth(0, f[0], x - x0);
      if (f[1]) a *= smooth(0, f[1], y - y0);
      if (f[2]) a *= smooth(0, f[2], x1 - x);
      if (f[3]) a *= smooth(0, f[3], y1 - y);
      if (a <= 0) continue;
      if (o.tint) o.tint(c, x, y);
      over(s, Math.round(dx) + i, Math.round(base) - h + j, c[0], c[1], c[2], a * (o.opacity || 1));
    }
  }
  // One loaded-brush dab: long, slightly bent, bristled along its length.
  function dab(s, x, y, len, wid, ang, col, opacity) {
    const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(len / 2 + wid), bend = (rnd() - 0.5) * wid * 1.4, ph = rnd() * 99, fall = rnd() * 0.5 + 0.5;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (i * ca + j * sa) / (len / 2), v0 = -i * sa + j * ca, v = (v0 - bend * u * u) / (wid / 2);
      if (Math.abs(u) > 1 || Math.abs(v) > 1) continue;
      const bristle = Math.sin(v * 9 + ph) * 0.5 + Math.sin(v * 21 + ph * 1.7) * 0.5;
      const a = smooth(1, 0.72, Math.abs(v)) * smooth(1, 0.7 + bristle * 0.18, Math.abs(u)) * opacity;
      const lift = bristle * 5 + smooth(-0.55, -0.95, v) * 16 * fall - smooth(0.55, 0.95, v) * 9 * fall;   // paint piles up on one side
      over(s, Math.round(x) + i, Math.round(y) + j, col[0] + lift, col[1] + lift, col[2] + lift * 0.8, a);
    }
  }
  // Each pixel takes the mean of the calmest of the eight soft petals round it
  // (a generalised Kuwahara filter): edges stay sharp, the rest runs into dabs.
  function kuwahara(s, r) {
    const { w, h, d } = s, out = new Float32Array(d.length), petals = [];
    for (let q = 0; q < 8; q++) {
      const at = [], c = Math.cos(q * Math.PI / 4), t = Math.sin(q * Math.PI / 4); let sum = 0;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const len = Math.hypot(i, j); if (len > r + 0.3) continue;
        const k = (len < 0.5 ? 0.6 : Math.max(0, (i * c + j * t) / len) ** 2) * Math.exp(-len * len / (r * r));
        if (k > 0.02) { at.push(i, j, k); sum += k; }
      }
      for (let i = 2; i < at.length; i += 3) at[i] /= sum;
      petals.push(at);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let R = 0, G = 0, B = 0, A = 0, all = 0;
      for (const at of petals) {
        let r1 = 0, g1 = 0, b1 = 0, a1 = 0, lum = 0, sq = 0;
        for (let n = 0; n < at.length; n += 3) {
          const k = (clamp(y + at[n + 1], 0, h - 1) * w + (x + at[n] + w) % w) * 4, v = at[n + 2];
          r1 += d[k] * v; g1 += d[k + 1] * v; b1 += d[k + 2] * v; a1 += d[k + 3] * v;
          const l = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11 + d[k + 3] * 60; lum += l * v; sq += l * l * v;
        }
        const f = 1 / (1 + Math.max(0, sq - lum * lum) / 12) ** 4;
        R += r1 * f; G += g1 * f; B += b1 * f; A += a1 * f; all += f;
      }
      const o = (y * w + x) * 4;
      out[o] = R / all; out[o + 1] = G / all; out[o + 2] = B / all; out[o + 3] = A / all;
    }
    s.d = out;
  }
  // Rounds off the cut-out edges, which come out of the filter in steps.
  function soften(s) {
    const { w, h, d } = s, out = Float32Array.from(d), G = [1, 2, 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let lo = 1, hi = 0; const m = [0, 0, 0, 0];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = (clamp(y + j, 0, h - 1) * w + (x + i + w) % w) * 4, g = G[i + 1] * G[j + 1] / 16;
        lo = Math.min(lo, d[k + 3]); hi = Math.max(hi, d[k + 3]);
        for (let c = 0; c < 4; c++) m[c] += d[k + c] * g;
      }
      if (hi - lo > 0.08) out.set(m, (y * w + x) * 4);
    }
    s.d = out;
  }
  // Unsharp mask with a small box blur.
  function crisp(s, amount) {
    const { w, h, d } = s, out = new Float32Array(d.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let m = 0;
        for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) m += d[(clamp(y + j, 0, h - 1) * w + (x + k + w) % w) * 4 + c];
        out[i + c] = clamp(d[i + c] + (d[i + c] - m / 9) * amount, 0, 255 * d[i + 3]);
      }
      out[i + 3] = d[i + 3];
    }
    s.d = out;
  }

  // ---------- the sky ----------
  // From the horizon (last row) up. Blue dabs first, then clouds cut out of
  // the painting by how little blue they are.
  const sky = sheet(W, SKY);
  const ramp = [[0, [150, 215, 246]], [0.12, [120, 200, 246]], [0.35, [80, 172, 243]], [0.7, [60, 156, 240]], [1, [52, 146, 236]]];
  const blue = t => { for (let i = 1; i < ramp.length; i++) if (t <= ramp[i][0]) { const [a, A] = ramp[i - 1], [b, B] = ramp[i], k = (t - a) / (b - a); return A.map((v, c) => mix(v, B[c], k)); } return ramp[ramp.length - 1][1]; };
  for (let y = 0; y < SKY; y++) { const c = blue(1 - y / SKY); for (let x = 0; x < W; x++) over(sky, x, y, c[0], c[1], c[2], 1); }
  for (let i = 0; i < 5200; i++) {
    const y = rnd() * (SKY + 40) - 20, t = clamp(1 - y / SKY, 0, 1), c = blue(clamp(t + (rnd() - 0.5) * 0.16, 0, 1)), j = (rnd() - 0.42) * 26, k = mix(0.45, 1, t);
    dab(sky, rnd() * W, y, (50 + rnd() * 90) * k, (9 + rnd() * 15) * k, -0.42 + (rnd() - 0.5) * 0.5, [c[0] + j, c[1] + j * 0.8, c[2] + j * 0.35], 0.75);
  }
  const cloud = (r, g, b) => smooth(112, 168, r);
  // `o.key` narrows it further; the shutters cut some clouds, so those are
  // joined cut to cut with another one's.
  const puff = (rect, dx, up, k, flip, o = {}) => paste(sky, rect, dx, SKY - up, k, k, { flip, alpha: o.key || cloud, feather: [6, 5, 6, 5], ...o });
  const BIG = [908, 552, 1346, 708], TAIL = [1172, 622, 1346, 708], WISP = [1238, 532, 1420, 624], LOWL = [908, 700, 1024, 746], LOWM = [1012, 704, 1166, 744], LOWR = [1306, 694, 1428, 754];
  const mild = (r, g, b) => smooth(150, 196, r), low = { opacity: 0.9, key: mild };
  // without the other clouds that reach into its corners
  const alone = (r, g, b, x, y) => cloud(r, g, b) * (1 - smooth(1208, 1222, x) * smooth(628, 620, y)) * (1 - smooth(1006, 998, x) * smooth(610, 600, y));
  const tail = (r, g, b, x, y) => alone(r, g, b, x, y) * (1 - smooth(1196, 1190, x) * smooth(662, 652, y));
  // a bank along the horizon, small and hazy, behind the coast
  let x = 0;
  for (const [r, k, f, up, gap] of [[LOWR, 1.7, false, 6, -10], [LOWL, 1.7, false, 20, -30], [LOWM, 1.5, true, 26, -20], [LOWL, 1.5, true, 18, -9], [LOWR, 1.5, true, 5, -20], [LOWM, 1.9, false, 20, -30], [LOWR, 1.4, false, 10, -9], [LOWL, 1.4, false, 22, 0]]) { puff(r, x, up, k, f, low); x += (r[2] - r[0]) * k + gap; }
  // high wisps
  puff(WISP, 1010, 520, 2.5, true); puff(WISP, 140, 560, 2.2, false); puff(WISP, 640, 610, 1.7, true);
  // the great cloud: its cut left side is carried on by its own right tail, turned round
  const BK = 2.15, BX = 420;
  puff(TAIL, BX - 164 * BK, 110, BK, true, { key: tail });
  puff(BIG, BX, 110, BK, false, { key: alone });
  puff(WISP, 1235, 300, 1.7, false);

  // ---------- the sea ----------
  // From the horizon (first row) down. The strips run into one another at the
  // sides, and get larger towards the shore as real waves do.
  const sea = sheet(W, SEA);
  const deep = [[0, [34, 122, 198]], [0.1, [28, 142, 206]], [0.3, [30, 168, 206]], [0.6, [58, 192, 208]], [1, [92, 206, 210]]];
  const teal = t => { for (let i = 1; i < deep.length; i++) if (t <= deep[i][0]) { const [a, A] = deep[i - 1], [b, B] = deep[i], k = (t - a) / (b - a); return A.map((v, c) => mix(v, B[c], k)); } return deep[deep.length - 1][1]; };
  for (let y = 0; y < SEA; y++) { const c = teal(y / SEA); for (let x = 0; x < W; x++) over(sea, x, y, c[0], c[1], c[2], 1); }
  // Moves a strip's colours onto the ramp, keeping its waves.
  const onto = (y0, y1, d0, d1) => (c, x, y) => {
    const a = clamp((y - 772) / 95, 0, 1), was = [mix(22, 78, a), mix(118, 196, a), mix(190, 208, a)], now = teal(clamp(mix(d0, d1, (y - y0) / (y1 - y0)) / SEA, 0, 1));
    for (let i = 0; i < 3; i++) c[i] = clamp(now[i] + (c[i] - was[i]) * 1.08, 0, 255);
  };
  const waves = (r, top, kx, ky, shift, f) => {
    const h = (r[3] - r[1]) * ky, lap = Math.min(70, (r[2] - r[0]) * kx * 0.3), n = Math.round(W / ((r[2] - r[0]) * kx - lap)), k = (W / n + lap) / (r[2] - r[0]), e = lap / k;
    for (let i = 0; i < n; i++) paste(sea, r, shift + i * W / n, top + h, k, ky, { feather: [i ? e : 0, f, i === n - 1 ? e : 0, 0], tint: onto(r[1], r[3], top, top + h) });
  };
  const MID = [1082, 806, 1276, 864];
  waves([912, 775, 1424, 818], 0, 1.62, 1.9, 0, 0);
  waves([1078, 790, 1276, 864], 60, 2.1, 2.0, 130, 10);
  waves(MID, 160, 2.6, 2.5, 420, 14);
  waves(MID, 275, 4.3, 3.2, 90, 16);

  // ---------- the coast ----------
  const land = sheet(W, LAND), HZ = 770.6;
  // The tops of the hills, a little generous: the colour key does the rest.
  const ridge = [[908, 755], [926, 753], [947, 755], [964, 751], [985, 748], [1001, 750], [1018, 754], [1039, 757], [1060, 754], [1076, 751], [1093, 743], [1108, 740], [1122, 742], [1138, 737], [1154, 732], [1164, 722], [1170, 719], [1200, 721], [1226, 725], [1250, 723], [1270, 722], [1288, 723], [1306, 722], [1314, 731], [1322, 741], [1330, 753], [1340, 758], [1346, 757], [1353, 763], [1359, 770]];
  const line = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])); return pts[pts.length - 1][1]; };
  const hill = (r, g, b, x, y) => smooth(-3.5, -1, y - line(ridge, x)) * Math.max(smooth(222, 186, b), x > 1304 ? 0 : smooth(1.5, 4, y - line(ridge, x)));
  const shore = (r, dx, k, o) => paste(land, r, dx, LAND, k, k, { alpha: hill, ...o });
  const haze = v => c => { c[0] = mix(c[0], 136, v); c[1] = mix(c[1], 186, v); c[2] = mix(c[2], 226, v); };
  // sinks into the sea towards the painting's column a, whole from b on
  const sink = (a, b) => (r, g, B, x, y) => hill(r, g, B, x, y) * smooth(-1, 1.5, y - mix(772, 745, smooth(a, b, x)));
  const LK = 2.15, LX = 330;
  // far hills, turned round, that carry the coast on until it goes under
  shore([908, 712, 1036, HZ], LX - 128 * LK, LK, { flip: true, alpha: sink(1036, 950) });
  shore([908, 712, 1362, HZ], LX, LK);
  // an islet on its own, paler for being further out
  shore([1050, 712, 1362, HZ], 1350, 0.62, { flip: true, tint: haze(0.42), alpha: sink(1050, 1086) });

  // ---------- the stone wall and its flowers ----------
  const front = sheet(W, FRONT), X0 = 861, X1 = 1470, FK = W / (X1 - X0), BOT = 1012;
  const B = (x, y) => [820 + x / 2.8, 800 + y / 2.8];
  const stones = [[112, 318], [130, 298], [165, 278], [240, 270], [300, 280], [380, 266], [440, 283], [465, 303], [500, 290], [600, 293], [640, 308], [650, 258], [690, 224], [760, 211], [860, 234], [910, 260], [931, 285], [940, 248], [960, 209], [1010, 193], [1080, 181], [1130, 195], [1190, 198], [1230, 224], [1250, 262], [1262, 285], [1330, 267], [1420, 270], [1470, 293], [1490, 290], [1520, 261], [1600, 251], [1700, 261], [1760, 274], [1800, 305], [1822, 345]].map(p => B(...p));
  const plant = (r, g, b) => smooth(4, 28, Math.max(r, g) - b);
  const inWall = (x, y) => smooth(-1, 1, y - line(stones, x));
  // more flowers behind the wall, where the shutters stood
  const CL = [909, 814, 1078, 906], CR = [1277, 817, 1427, 902];
  const tuft = (r, sx, k, flip, up) => paste(front, r, (sx - X0) * FK, FRONT - (BOT - 905 + up) * FK, k, k, { flip, feather: [5, 0, 5, 0], alpha: plant });
  tuft(CL, 1405, 2.2, true, 0); tuft(CR, 838, 2.35, false, -3);
  // a dark ground under everything, so that no gap between stones is a hole
  for (let y = 0; y < FRONT; y++) for (let x = 0; x < W; x++) { const sy = BOT - (FRONT - y) / FK; over(front, x, y, 38, 31, 34, smooth(903, 907, sy)); }
  const plaster = (r, g, b, x, y) => x < 872 && y < 926 ? smooth(168, 120, Math.min(r, g, b)) : 1;
  const wall = (r, g, b, x, y) => {
    const w = inWall(x, y);
    const flowers = x > 908 && x < 1428 && y > 812 && (x < 1086 || x > 1270) ? plant(r, g, b) * smooth(908, 913, x) * smooth(1428, 1423, x) : 0;
    const rim = y - line(stones, x) < 9 ? smooth(44, 16, b - r) : 1;   // the sea showing past a stone's edge
    return Math.max(w * rim * plaster(r, g, b, x, y), flowers * (1 - w));
  };
  paste(front, [X0, 800, X1, BOT], 0, FRONT, FK, FK, { alpha: wall, tint: (c, x, y) => { const lift = inWall(x, y) * 10; c[0] = c[0] * 1.06 + lift; c[1] = c[1] * 1.03 + lift * 0.8; c[2] = c[2] + lift * 0.5; } });

  for (const [s, r, a] of [[sky, 4, 0.8], [sea, 3, 0.8], [land, 3, 0.9], [front, 4, 0.9]]) { kuwahara(s, r); crisp(s, a); if (s === land || s === front) { soften(s); soften(s); } }

  // ---------- writing them ----------
  // Transparent pixels take the colour of the nearest painted ones above or
  // below, so that lossy blocks along an edge do not bring in black.
  function bytes(s) {
    const o = Buffer.alloc(s.w * s.h * 4);
    for (let i = 0; i < o.length; i += 4) { const a = s.d[i + 3]; for (let c = 0; c < 3; c++) o[i + c] = a > 0.004 ? clamp(Math.round(s.d[i + c] / a), 0, 255) : 0; o[i + 3] = Math.round(clamp(a, 0, 1) * 255); }
    for (let x = 0; x < s.w; x++) { let last = null; for (let y = s.h - 1; y >= 0; y--) { const i = (y * s.w + x) * 4; if (o[i + 3] > 40) last = [o[i], o[i + 1], o[i + 2]]; else if (last) for (let c = 0; c < 3; c++) o[i + c] = last[c]; } }
    return o;
  }
  const out = path.join(__dirname, '..', 'hall');
  const save = async (name, parts, opt) => {
    const h = parts.reduce((n, s) => n + s.h, 0), img = sharp(Buffer.concat(parts.map(bytes)), { raw: { width: W, height: h, channels: 4 } });
    const r = await (opt.alphaQuality ? img.clone() : img.clone().removeAlpha()).webp(opt).toFile(path.join(out, name));
    if (proofs) await img.clone().png().toFile(path.join(proofs, name.replace('.webp', '.png')));
    console.log(name, W + 'x' + h, Math.round(r.size / 1024) + ' KB');
  };
  await save('sea.webp', [sky, sea], { quality: 42, effort: 6, smartSubsample: true });
  await save('sea-front.webp', [land, front], { quality: 31, alphaQuality: 45, effort: 6, smartSubsample: true });
})();
