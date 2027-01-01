// Models for an atelier and a yard, by theme: resort (2027-01-02): a holiday by the sea.
// Needs hall-atelier-things.js (the kit, k; C its colours), hall-yard-things.js and hall-village-homes.js (js/hall-atelier-things.js and the top of
// each say how a model is made). In js/hall-atelier-catalog.js these things are between the lines of this file's name.
// What holds them together: wood bleached by the sun, cane, white, the colours of the sea, coral, and the green of palms.
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs, max, min } = Math, { models: M, papers, brush, views, C, star, petals } = H.atelierThings, { FENCES, STEPS, GATES, walk, posts, spans, along, lump, flower, OUT } = H.villageHomes.kit;
  const CANE = 0xe2b26f, CANED = 0xc99350, CANEL = 0xf3d6a2, DRIFT = 0xecd9bb, DRIFTD = 0xd3b690, TEAK = 0xbd7f4f, TEAKD = 0x9c6642, SEA = 0x63c3c8, DEEP = 0x3f9fbd, AQUA = 0xa8e1e3, FOAM = 0xf4fdfb,
    PALM = 0x69b054, PALML = 0x98ca66, PALMD = 0x4f9555, SAND = 0xf6e2bb, SANDD = 0xe6c993, STRAW = 0xe8c480, STRAWD = 0xd4a860, BARK = 0xc0946a, BARKD = 0xa67c55, ROSE = 0xf07fa6, ROSEL = 0xf9a9c2, FLAME = 0xff9447, WARM = 0xfff2c8, WALL = 0xffffff;

  // ==================== what many of them have ====================
  // Cane woven over and under: colours for something turned that has n corners and a ring of points every 1/m metres.
  const weave = (a, b, n, m) => (x, y, z) => ((Math.round(Math.atan2(z, x) / TAU * n) + Math.round(y * m)) % 2 ? a : b);
  const rows = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const circle = (r, n = 16, q = 1) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r * q]);
  const mirror = list => [...list, ...list.slice().reverse().map(([x, y]) => [-x, y])];
  // Points and triangles of one's own, seen from both sides; the normals look up, so that a leaf is as light from below.
  function leafy(k, pos, index, dye, x, y, z, o) {
    const T = k.THREE, g = new T.BufferGeometry(), nor = []; for (let i = 0; i < pos.length; i += 3) { const s = pos[i + 2] * 2; nor.push(0.15, 0.95, max(-0.6, min(0.6, s))); }
    const all = []; for (let i = 0; i < index.length; i += 3) all.push(index[i], index[i + 1], index[i + 2], index[i], index[i + 2], index[i + 1]);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(all); let i = 0; return k.put(g, null, x, y, z, { ...o, paint: () => dye[i++] });
  }
  // A frond of a palm: a bent rib with n fingers on either side. 4 n + 2 triangles. turn as with k.leaf, rise: how steeply it starts, sag: how far it bends.
  function frond(k, x, y, z, len, wide, turn, rise, sag, c, tip = PALML, n = 6) {
    const pos = [], dye = [], index = [], rib = []; let px = 0, py = 0;
    for (let i = 0; i <= n; i++) { rib.push([px, py]); const a = rise - sag * (i + 0.5) / n; px += cos(a) * len / n; py += sin(a) * len / n; }
    const add = (a, b, d, t) => { pos.push(a, b, d); dye.push(t); return pos.length / 3 - 1; };
    for (let i = 0; i < n; i++) { const [ax, ay] = rib[i], [bx, by] = rib[i + 1], w = wide / 2 * sin(PI * (0.2 + 0.72 * i / n)) ** 0.7; for (const s of [-1, 1]) { const a = add(ax, ay, 0, c), b = add(bx, by, 0, c), t = add(bx + (bx - ax) * 0.75, by + (by - ay) * 0.75 - w * 0.34, s * w, tip); index.push(a, b, t); } }
    const e = rib[n], f = rib[n - 1]; index.push(add(f[0], f[1], 0.012, c), add(f[0], f[1], -0.012, c), add(e[0] + (e[0] - f[0]) * 0.9, e[1] + (e[1] - f[1]) * 0.9, 0, tip));
    return leafy(k, pos, index, dye, x, y, z, { ry: turn });
  }
  // The crown of a palm: n fronds round (x, y, z), every other one higher.
  const crown = (k, x, y, z, n, len, wide, o = {}) => { for (let i = 0; i < n; i++) { const up = i % 2; frond(k, x, y + up * 0.02, z, len * (up ? 0.86 : 1), wide, (o.turn || 0) + i / n * TAU, (up ? 0.95 : 0.5) + (o.rise || 0), up ? 1.75 : 1.55, up ? PALM : PALMD, up ? 0xa9d873 : PALML, o.n || 6); } };
  // A trunk from joint to joint, each joint a little wider at its top. pts: where the joints are.
  const trunk = (k, pts, r, top, seg = 6) => { for (let i = 1; i < pts.length; i++) { const t = (i - 1) / (pts.length - 1), q = r + (top - r) * t; k.rod(pts[i - 1], pts[i], q * 0.9, i % 2 ? BARK : BARKD, { end: q * 1.12, seg, open: true }); } };
  const bend = (a, b, mid, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [0, 1, 2].map(j => s * s * a[j] + 2 * s * t * mid[j] + t * t * b[j]); });
  // A long broad leaf, as a banana has: folded along its rib.
  const blade = (k, x, y, z, len, wide, turn, rise, sag, c, light) => {
    const n = 5, pos = [], dye = [], index = []; let px = 0, py = 0;
    for (let i = 0; i <= n; i++) { const t = i / n, w = wide / 2 * sin(PI * (0.06 + 0.94 * t)) ** 0.6 * (i === n ? 0 : 1); pos.push(px, py + w * 0.28, -w, px, py, 0, px, py + w * 0.28, w); dye.push(c, light, c); const a = rise - sag * (t + 0.5 / n); px += cos(a) * len / n; py += sin(a) * len / n; if (i) { const o = (i - 1) * 3; for (const q of [0, 1]) index.push(o + q, o + q + 1, o + q + 4, o + q, o + q + 4, o + q + 3); } }
    return leafy(k, pos, index, dye, x, y, z, { ry: turn });
  };
  // A roof of palm leaves, in layers with a ragged edge. layers: [[how far out above, its height, how far out below, its height], …]
  const thatch = (k, x, z, layers, seg = 14, sx = 1, sz = 1) => layers.forEach(([r0, y0, r1, y1], j) => k.sheet(seg * 2, 1, (u, v) => { const i = Math.round(u * seg * 2), a = i / (seg * 2) * TAU + j * 0.11, ragged = v ? (i % 2 ? 1.05 : 0.95) : 1, r = (v ? r1 : r0) * ragged; return [x + sin(a) * r * sx, (v ? y1 : y0) - (v && i % 2 ? 0.045 : 0), z + cos(a) * r * sz]; }, null, { dye: (u, v) => (v ? (Math.round(u * seg * 2) % 2 ? STRAW : STRAWD) : j ? STRAWD : 0xf0d193) }));
  // An open fan of cane, as behind a peacock chair.
  const fan = (k, x0, y0, z0, R, sx, n, m, low = 0.3) => {
    const at = (a, r) => { const c = cos(a), x = sin(a) * r * sx * (c < 0 ? 1 + c * 0.55 : 1), y = max(-low, c * r); return [x0 + x, y0 + y, z0 - (y + low) * 0.2 + x * x * 0.42]; }, side = (u, v) => at((u - 0.5) * 2 * 3.1, 0.004 + v * (R - 0.004)), dye = [CANE, CANEL, CANE, CANEL, CANE, CANED];
    k.sheet(n, m, side, null, { dye: (u, v) => (v > 0.99 ? CANE : v > 0.55 && v < 0.85 ? (Math.round(u * n) % 2 ? CANED : CANEL) : dye[Math.round(v * m) % 6]) });
    k.tube(Array.from({ length: 9 }, (_, i) => side(i / 8, 1)), 0.024, CANED, { along: n, seg: 5 }); return at;
  };
  // Plumeria: five broad petals, white with a yellow heart.
  const plumeria = (k, x, y, z, r, o = {}) => k.at(x, y, z, o, () => { k.flat(petals(r, 5, 3, 0.34), 0, 0, 0, o.c || C.milk, { rx: -PI / 2 }); if (r > 0.075) k.bead(0, 0.004, 0, [r * 0.3, r * 0.16, r * 0.3], o.eye || C.sun); else k.put(new k.THREE.OctahedronGeometry(1, 0), o.eye || C.sun, 0, 0.004, 0, { s: [r * 0.4, r * 0.24, r * 0.4] }); });
  const starfish = (k, x, y, z, r, c = C.coral, o = {}) => k.at(x, y, z, o, () => k.flat(star(r, 0.42), 0, 0, 0, c, { deep: r * 0.32 }));
  // A coconut: a drink in it, with a straw and a small umbrella.
  const coconut = (k, x, y, z, s = 1, dye = C.coral) => k.at(x, y, z, { s }, () => { k.turn([[0, 0], [0.035, 0.004], [0.058, 0.035], [0.06, 0.07], [0.05, 0.094]], BARKD, 0, 0, 0, { seg: 10 }); k.disc(0, 0.088, 0, 0.05, 0.006, C.milk, { seg: 10 }); k.rod([0.01, 0.09, 0.01], [0.04, 0.17, 0.02], 0.005, dye, { seg: 4 }); k.rod([-0.015, 0.09, 0], [-0.045, 0.16, 0.005], 0.003, DRIFT, { seg: 3 }); k.at(-0.045, 0.152, 0.005, { rz: 0.35 }, () => k.turn([[0.05, 0], [0, 0.026]], dye, 0, 0, 0, { seg: 8 })); });
  const pineapple = (k, x, y, z, s = 1) => k.at(x, y, z, { s }, () => { k.turn([[0, 0], [0.04, 0.004], [0.062, 0.04], [0.064, 0.085], [0.05, 0.125], [0, 0.14]], null, 0, 0, 0, { seg: 10, paint: weave(0xf0b344, 0xd98f35, 10, 24) }); for (let i = 0; i < 6; i++) k.leaf(0, 0.13, 0, 0.1, 0.035, i * 1.05, i % 2 ? 1.25 : 0.75, i % 2 ? PALM : PALMD); });
  // A surfboard standing up, its middle at the origin, front toward +z.
  const boardOutline = (w, h, n = 9) => mirror(Array.from({ length: n }, (_, i) => { const t = i / (n - 1), y = t * 2 - 1; return [w / 2 * (1 - abs(y) ** (y > 0 ? 2.1 : 3.2)) ** 0.62, y * h / 2]; }).slice(1, -1).concat([[0.0001, h / 2]])).concat([[0, -h / 2]]);
  function surfboard(k, w, h, d, c, band, o = {}) {
    const out = boardOutline(w, h); k.flat(out, 0, 0, -d / 2, c, { deep: d }); const cut = (a, b) => { const e = y => w * 0.47 * (1 - abs(y / h * 2) ** (y > 0 ? 2.1 : 3.2)) ** 0.62; return [[-e(a), a], [e(a), a], [e(b), b], [-e(b), b]]; };
    for (const [a, b, q] of band) k.flat(cut(a * h, b * h), 0, 0, d / 2 + 0.003, q); k.box(0, -h * 0.47, d / 2 + 0.004, 0.012, h * 0.93, 0.004, o.rib || C.milk, { r: 0 });
    if (o.flower) k.at(0, h * (o.at || 0.2), d / 2 + 0.008, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, w * 0.26, { c: o.flower }));
  }
  // Bamboo from a to b: its joints are seen.
  const bamboo = (k, a, b, r, c = CANE, o = {}) => { const n = o.n || 3; k.rod(a, b, r, c, { seg: o.seg || 6, end: r }); for (let i = 1; i <= n; i++) { const t = i / (n + 1), p = a.map((v, j) => v + (b[j] - v) * t), q = a.map((v, j) => v + (b[j] - v) * (t + 0.012 / max(0.2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])))); k.rod(p, q, r * 1.18, CANED, { seg: o.seg || 6 }); } };
  // Cane basket for a plant, with earth in it.
  const basket = (k, r, h, seg = 16) => { const line = rows(0, h, 5).map((y, i) => [r * (0.8 + 0.2 * sin(0.5 + i / 5 * 2)), y]); k.turn([[0, 0.002], ...line, [r * 0.82, h], [r * 0.8, h * 0.84], [0, h * 0.84]], null, 0, 0, 0, { seg, paint: (x, y, z) => (y > h * 0.8 && Math.hypot(x, z) < r * 0.83 && y < h * 0.9 ? C.cocoa : weave(CANE, CANEL, seg, 5 / h)(x, y, z)) }); k.ring(0, h, 0, r * 0.94, 0.014, CANED, { seg, tube: 5 }); for (const s of [-1, 1]) k.ring(s * r * 0.95, h * 0.86, 0, 0.045, 0.011, CANED, { rz: PI / 2, seg: 10, tube: 4 }); };

  // ==================== to sit and to lie on ====================
  M.resort_sofa = k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.8, 0, b * 0.32], [a * 0.8, 0.24, b * 0.32], 0.026, CANED, { end: 0.034 });
    k.box(0, 0.19, 0.01, 1.68, 0.06, 0.74, CANE, { r: 0.02 }); for (let i = 0; i < 9; i++) k.ring((i - 4) * 0.178, 0.13, 0.35, 0.062, 0.009, CANE, { rx: PI / 2, seg: 10, tube: 3 });
    // One long bent cane makes arms and back; between it and the seat it is woven.
    const line = [[-0.86, 0.2, 0.36], [-0.88, 0.5, 0.36], [-0.88, 0.62, 0.22], [-0.88, 0.66, -0.06], [-0.78, 0.82, -0.32], [-0.4, 0.93, -0.38], [0, 0.96, -0.39]], all = [...line, ...line.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])]; k.tube(all, 0.034, CANED, { along: 38, seg: 6 });
    k.sheet(18, 4, (u, v) => { const x = (u - 0.5) * 1.64, t = abs(u - 0.5) * 2; return [x, 0.24 + v * (0.69 - 0.16 * t ** 3), -0.345 - v * 0.035 + 0.05 * t ** 4]; }, null, { dye: (u, v) => ((Math.round(u * 18) + Math.round(v * 4)) % 2 ? CANED : CANEL) });
    for (const s of [-1, 1]) k.sheet(5, 2, (u, v) => [s * 0.865, 0.24 + v * 0.38, 0.33 - u * 0.58], null, { dye: (u, v) => ((Math.round(u * 5) + Math.round(v * 2)) % 2 ? CANED : CANEL) });
    for (const s of [-1, 1]) { k.puff(s * 0.395, 0.23, 0.05, 0.78, 0.2, 0.68, AQUA, { e: 0.34, seg: 12, rows: 6 }); k.puff(s * 0.395, 0.41, -0.23, 0.76, 0.42, 0.18, C.milk, { e: 0.48, rx: -0.12, seg: 12, rows: 6 }); k.seat(s * 0.38, 0.09); }
    k.puff(-0.64, 0.42, 0.0, 0.34, 0.34, 0.14, C.coral, { ry: 0.45, rx: -0.25, e: 0.55, seg: 12, rows: 6 }); k.at(-0.64, 0.59, 0, { ry: 0.45, rx: -0.25 }, () => starfish(k, 0, 0, 0.06, 0.085, C.milk)); k.puff(0.65, 0.42, 0.0, 0.32, 0.3, 0.14, PALML, { ry: -0.5, rx: -0.25, e: 0.55, seg: 12, rows: 6 });
  };
  M.resort_peacock = k => {
    k.turn(rows(0, 0.35, 6).map((y, i) => [[0.3, 0.25, 0.2, 0.175, 0.19, 0.235, 0.3][i], y]), null, 0, 0, 0.06, { seg: 16, paint: weave(CANE, CANEL, 16, 17) }); k.ring(0, 0.02, 0.06, 0.3, 0.02, CANED, { seg: 18, tube: 5 }); k.ring(0, 0.19, 0.06, 0.178, 0.018, CANED, { seg: 14, tube: 4 }); k.ring(0, 0.355, 0.06, 0.305, 0.024, CANED, { seg: 20, tube: 5 });
    const at = fan(k, 0, 0.68, -0.17, 0.78, 0.68, 26, 6); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.42, p = at(a, 0.68); k.at(p[0], p[1], p[2] + 0.02, { rx: -0.2, ry: -a * 0.35 }, () => { k.bead(0, 0, 0, [0.046, 0.046, 0.014], SEA); k.bead(0, 0, 0.01, [0.022, 0.022, 0.012], C.coral); }); }
    for (const s of [-1, 1]) k.tube([at(s * 1.5, 0.78), [s * 0.5, 0.66, 0.06], [s * 0.45, 0.6, 0.25], [s * 0.3, 0.38, 0.28]], 0.024, CANED, { along: 12, seg: 5 });
    k.puff(0, 0.335, 0.07, 0.6, 0.11, 0.56, SEA, { e: 0.85, seg: 16, rows: 6 }); k.puff(0, 0.43, -0.1, 0.44, 0.36, 0.12, C.milk, { e: 0.65, rx: -0.2, seg: 12, rows: 6 }); k.seat(0, 0.11);
  };
  M.resort_pineapple = k => {
    // An armchair somebody must have dreamt: it is a pineapple.
    const Y = 0xf6bf4f, YD = 0xe39a3a; k.put(new k.THREE.SphereGeometry(1, 18, 13), null, 0, 0.66, -0.2, { s: [0.37, 0.52, 0.19], rx: -0.1, paint: (x, y, z) => ((Math.round(Math.atan2(z, x) / TAU * 18) + Math.round(Math.acos(max(-1, min(1, y))) / PI * 13)) % 2 ? Y : YD) });
    for (let i = 0; i < 7; i++) k.leaf(0, 1.13, -0.25, 0.34, 0.1, i / 7 * TAU, 0.72, PALMD); for (let i = 0; i < 5; i++) k.leaf(0, 1.15, -0.25, 0.3, 0.09, i / 5 * TAU + 0.4, 1.2, PALM); k.leaf(0, 1.16, -0.25, 0.3, 0.08, 0, PI / 2, PALML);
    k.puff(0, 0.06, 0.04, 0.78, 0.26, 0.72, Y, { e: 0.5, seg: 16 }); for (const s of [-1, 1]) { k.puff(s * 0.37, 0.14, 0.06, 0.18, 0.44, 0.66, Y, { e: 0.6, seg: 12 }); k.at(s * 0.37, 0.44, 0.385, {}, () => { k.bead(0, 0, 0, [0.05, 0.05, 0.016], C.milk); k.bead(0, 0, 0.012, [0.026, 0.026, 0.01], C.coral); }); for (const b of [-1, 1]) k.disc(s * 0.27, 0, 0.04 + b * 0.24, 0.028, 0.1, TEAK, { top: 0.04, seg: 8 }); }
    k.puff(0, 0.25, 0.09, 0.58, 0.19, 0.6, C.cream, { e: 0.42 }); k.puff(0.02, 0.42, -0.06, 0.34, 0.28, 0.13, PALML, { rx: -0.25, e: 0.6, seg: 12, rows: 6 }); k.seat(0, 0.1);
  };
  M.resort_lounger = k => {
    for (const s of [-1, 1]) { k.rod([s * 0.29, 0.02, 0.46], [s * 0.29, 0.98, -0.47], 0.02, TEAK, { seg: 6 }); k.rod([s * 0.25, 0.02, -0.4], [s * 0.25, 0.43, 0.42], 0.02, TEAK, { seg: 6 }); k.rod([s * 0.325, 0.6, -0.34], [s * 0.325, 0.6, 0.2], 0.022, DRIFT, { seg: 6 }); k.rod([s * 0.32, 0.6, 0.16], [s * 0.3, 0.3, 0.19], 0.014, TEAK, { seg: 5 }); k.bead(s * 0.295, 0.5, 0.005, 0.02, C.gold); }
    for (const [y, z, w] of [[0.96, -0.45, 0.62], [0.42, 0.4, 0.56], [0.03, 0.45, 0.6], [0.03, -0.39, 0.52]]) k.rod([-w / 2, y, z], [w / 2, y, z], 0.019, TEAK, { seg: 6 });
    // Striped cloth, hung from bar to bar.
    for (let i = 0; i < 7; i++) k.sheet(1, 9, (u, v) => { const t = 1 - v; return [-0.24 + (i + u) * 0.48 / 7, 0.425 + 0.55 * t ** 2.1 - 0.06 * sin(v * PI) * (1 - t), 0.41 - t * 0.85]; }, i % 2 ? C.milk : i === 3 ? C.coral : SEA);
    k.at(0, 0.86, -0.36, { rx: -0.95 }, () => k.puff(0, -0.05, 0, 0.42, 0.1, 0.16, C.coral, { e: 0.6, seg: 12, rows: 6 })); k.seat(0, 0.06);
    k.at(0.325, 0.622, 0.1, { rx: -PI / 2 }, () => starfish(k, 0, 0, 0, 0.045, C.butter));
  };
  M.resort_coconut = k => {
    // Half a coconut: shaggy outside, soft and white within.
    k.turn([[0, 0.03], [0.1, 0.036], [0.175, 0.066], [0.23, 0.125], [0.258, 0.21], [0.262, 0.3], [0.248, 0.365]], null, 0, 0, 0, { seg: 24, paint: (x, y, z) => (Math.round(Math.atan2(z, x) / TAU * 24) % 3 ? 0xb98355 : 0xa06c45) }); k.ring(0, 0.367, 0, 0.232, 0.022, C.cream, { seg: 22, tube: 6 });
    k.puff(0, 0.3, 0, 0.44, 0.14, 0.44, C.white, { e: 0.9, seg: 18, rows: 7 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 6; k.ball(sin(a) * 0.17, 0.035, cos(a) * 0.17, 0.045, 0.036, 0.045, TEAKD, { seg: 7 }); }
    k.at(sin(0.5) * 0.262, 0.265, cos(0.5) * 0.262, { ry: 0.5, rx: PI / 2 }, () => { for (const t of [0.35, 2.8, 4.6]) k.leaf(cos(t) * 0.03, 0.0, -sin(t) * 0.03, 0.12, 0.055, t, -0.12, t > 4 ? PALML : PALM); plumeria(k, 0, 0.014, 0, 0.066, { c: ROSEL, eye: C.butter }); });
    k.seat(0, 0);
  };
  M.resort_daybed = k => {
    // A nest of cane with half a roof.
    const R = 0.78; k.turn([[0.6, 0.0], [0.68, 0.06], [0.75, 0.13], [0.78, 0.2], [0.77, 0.27], [0.74, 0.3]], null, 0, 0, 0, { seg: 28, paint: weave(CANE, CANEL, 28, 15) }); k.ring(0, 0.3, 0, 0.745, 0.03, CANED, { seg: 28, tube: 5 }); k.ring(0, 0.03, 0, 0.61, 0.03, CANED, { seg: 24, tube: 4 });
    const at = (u, v) => { const a = (u - 0.5) * PI, f = v * 1.38, r = cos(a) * R; return [sin(a) * R, 0.3 + sin(f) * r * 1.22, -cos(f) * r]; };
    k.sheet(14, 7, at, null, { dye: (u, v) => ((Math.round(u * 14) + Math.round(v * 7)) % 2 ? CANE : CANEL) }); k.tube(Array.from({ length: 9 }, (_, i) => at(i / 8, 1)), 0.03, CANED, { along: 18, seg: 6 });
    k.puff(0, 0.24, 0.02, 1.42, 0.2, 1.42, C.milk, { e: 0.92, seg: 22, rows: 6 }); k.at(0, 0.437, 0.34, { ry: 0.0 }, () => { k.box(-0.31, 0, -0.03, 0.26, 0.02, 0.46, SEA, { r: 0 }); k.box(-0.31, 0.006, 0.15, 0.26, 0.02, 0.05, C.milk, { r: 0 }); });
    for (const [x, c, t, w] of [[-0.36, SEA, 0.35, 0.36], [0.02, C.coral, 0, 0.38], [0.38, PALML, -0.35, 0.34]]) k.puff(x, 0.42, -0.36 + abs(x) * 0.25, w, w * 0.86, 0.15, c, { e: 0.55, ry: t, rx: -0.3, seg: 12, rows: 6 });
    // A small lantern under the roof, a shell at the foot.
    k.rod([0, 1.18, -0.2], [0, 1.08, -0.2], 0.004, CANED, { seg: 3 }); k.bead(0, 1.03, -0.2, [0.05, 0.056, 0.05], C.butter); for (const s of [-1, 1]) k.seat(s * 0.34, 0.4);
  };
  M.resort_bed = k => {
    // Under a net that hangs from a hoop.
    for (const a of [-1, 1]) for (const b of [-1, 1]) bamboo(k, [a * 0.64, 0, b * 0.93], [a * 0.64, b < 0 ? 0.92 : 0.42, b * 0.93], 0.038, CANE, { n: 2 }); for (const s of [-1, 1]) k.rod([s * 0.64, 0.24, -0.93], [s * 0.64, 0.24, 0.93], 0.036, CANE); for (const y of [0.24, 0.35]) k.rod([-0.66, y, 0.93], [0.66, y, 0.93], 0.03, CANE);
    for (let i = 0; i < 9; i++) k.rod([(i - 4) * 0.14, 0.24, -0.93], [(i - 4) * 0.14, 0.84 + 0.1 * cos(i - 4), -0.93], 0.026, i % 2 ? CANEL : CANE, { seg: 5 }); k.tube([[-0.68, 0.88, -0.93], [-0.35, 0.95, -0.93], [0, 0.98, -0.93], [0.35, 0.95, -0.93], [0.68, 0.88, -0.93]], 0.036, CANED, { along: 8, seg: 6 });
    k.box(0, 0.2, 0.0, 1.22, 0.2, 1.84, C.milk, { r: 0.06, n: 1 }); k.box(0, 0.24, 0.27, 1.28, 0.19, 1.3, AQUA, { r: 0.07, n: 1 }); k.box(0, 0.4, 0.6, 1.3, 0.035, 0.34, SEA, { r: 0.014 }); k.box(0, 0.4, 0.44, 1.3, 0.036, 0.04, C.milk, { r: 0 }); k.box(0, 0.4, 0.76, 1.3, 0.036, 0.04, C.milk, { r: 0 });
    for (const s of [-1, 1]) k.puff(s * 0.3, 0.38, -0.62, 0.54, 0.17, 0.36, s < 0 ? C.milk : C.coral, { e: 0.5, rx: 0.15, seg: 12, rows: 6 }); k.at(0.02, 0.44, -0.1, { ry: 0.4 }, () => { plumeria(k, 0, 0.01, 0, 0.09); k.leaf(0.05, 0, 0.02, 0.14, 0.07, 0.2, 0.1, PALM); k.leaf(-0.04, 0, -0.03, 0.13, 0.065, 2.8, 0.1, PALML); });
    // The pole, the hoop, and the net: thin all round, gathered in white at either side.
    k.tube([[0, 0, -0.98], [0, 1.2, -0.99], [0, 1.95, -0.94], [0, 2.1, -0.7], [0, 2.07, -0.42]], 0.026, CANED, { along: 16, seg: 6 }); k.ring(0, 2.0, -0.42, 0.17, 0.016, CANE, { seg: 16, tube: 5 }); k.rod([0, 2.06, -0.42], [0, 2.0, -0.42], 0.008, CANED, { seg: 4 });
    const net = (a, v) => { const q = 0.17 + 0.83 * v ** 1.25, x = sin(a), z = cos(a), e = max(abs(x) / 0.72, abs(z) / (z > 0 ? 1.34 : 0.55)); return [x * (0.17 + (1 / e - 0.17) * (q - 0.17) / 0.83), 2.0 - v * 1.42, -0.42 + z * (0.17 + (1 / e - 0.17) * (q - 0.17) / 0.83)]; };
    k.glass(() => k.sheet(18, 6, (u, v) => net(0.75 + u * (TAU - 1.5), v), C.white)); for (const s of [-1, 1]) k.sheet(3, 7, (u, v) => { const q = min(1, v * 1.18), p = net(s * 0.75, q), tie = 1 - 0.66 * Math.exp(-((v - 0.62) ** 2) * 30); return [p[0] - s * (u - 0.1) * 0.24 * v * tie, max(0.1, 2.0 - v * 1.68), p[2] - (u - 0.5) * 0.16 * v + 0.02 * sin(u * 9) * v]; }, C.white);
    for (const s of [-1, 1]) { const p = net(s * 0.75, 0.73); k.bead(p[0] - s * 0.03, p[1], p[2], [0.05, 0.03, 0.05], C.coral); } k.seat(0, 0.68);
  };

  // ==================== tables, and to keep things in ====================
  M.resort_table = k => {
    // Glass on a knot of driftwood, and what the sea has left there.
    for (const [a, c] of [[0.3, DRIFTD], [2.3, DRIFT], [4.4, 0xdcc19a]]) { const f = (r, y, t) => [sin(a + t) * r, y, cos(a + t) * r]; k.tube([f(0.4, 0.035, 0), f(0.24, 0.1, 0.35), f(0.07, 0.2, 1.1), f(0.2, 0.31, 2.3), f(0.33, 0.415, 2.7)], 0.042, c, { along: 12, seg: 6 }); k.rod(f(0.2, 0.31, 2.3), f(0.36, 0.34, 1.75), 0.026, c, { end: 0.014, seg: 5 }); }
    k.ring(0, 0.44, 0, 0.5, 0.016, CANE, { seg: 28, tube: 6 }); k.glass(() => k.disc(0, 0.43, 0, 0.495, 0.018, AQUA, { seg: 28 }));
    k.disc(0, 0, 0, 0.27, 0.018, SAND, { top: 0.23, seg: 18 }); k.at(0.1, 0.03, 0.13, { rx: -PI / 2, rz: 0.3 }, () => starfish(k, 0, 0, 0, 0.07)); k.bead(-0.1, 0.04, 0.14, [0.05, 0.03, 0.04], C.blush); k.bead(-0.15, 0.035, 0.03, [0.034, 0.026, 0.03], C.milk); k.bead(0.17, 0.035, -0.05, [0.036, 0.024, 0.03], SEA);
  };
  M.resort_side = k => {
    k.turn([[0.22, 0], [0.2, 0.06], [0.155, 0.14], [0.12, 0.23], [0.13, 0.31], [0.17, 0.39], [0.21, 0.46]], null, 0, 0, 0, { seg: 18, paint: weave(CANE, CANEL, 18, 13) }); for (const [y, r] of [[0.015, 0.222], [0.235, 0.124], [0.445, 0.208]]) k.ring(0, y, 0, r, 0.016, CANED, { seg: 18, tube: 5 });
    k.turn([[0, 0.46], [0.215, 0.46], [0.235, 0.475], [0.235, 0.49], [0.222, 0.5], [0, 0.5]], DRIFT, 0, 0, 0, { seg: 22 }); k.ring(0, 0.5, 0, 0.17, 0.004, SEA, { seg: 22, tube: 3 }); for (const a of [0.3, 0.55]) k.at(sin(a) * 0.13, 0.27, cos(a) * 0.13, { ry: a }, () => k.rod([0, 0, 0], [0, -0.09, 0.02], 0.004, C.milk, { seg: 4 })); k.at(0.045, 0.16, 0.16, { ry: 0.4 }, () => starfish(k, 0, 0, 0, 0.042, C.coral));
  };
  M.resort_bar = k => {
    for (let i = 0; i < 15; i++) { const x = (i - 7) * 0.088; k.rod([x, 0.04, 0.2], [x, 0.86, 0.2], 0.044, i % 3 === 1 ? CANEL : i % 3 ? 0xd9a660 : CANE, { seg: 7, open: true }); } for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) k.rod([s * 0.62, 0.04, 0.11 - i * 0.095], [s * 0.62, 0.86, 0.11 - i * 0.095], 0.044, i % 2 ? CANE : CANEL, { seg: 7, open: true }); }
    for (const y of [0.2, 0.68]) { k.box(0, y, 0.245, 1.32, 0.05, 0.022, CANED, { r: 0.008 }); for (let i = 0; i < 7; i++) k.bead((i - 3) * 0.2, y + 0.025, 0.26, [0.02, 0.034, 0.008], C.milk); }
    k.box(0, 0, 0, 1.34, 0.05, 0.52, TEAK, { r: 0.016 }); k.box(0, 0.86, 0, 1.46, 0.055, 0.62, DRIFT, { r: 0.026 }); k.box(0, 0.45, -0.1, 1.16, 0.03, 0.34, DRIFTD, { r: 0.01 });
    // A garland of leaves and flowers along the front.
    for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.155, y = 0.47 + 0.09 * (i - 4) ** 2 / 8; k.leaf(x, y, 0.26, 0.15, 0.075, (i % 2 ? PI : 0), 0.25, i % 2 ? PALM : PALML); if (i % 2 === 0) k.at(x, y, 0.285, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, 0.058, { c: i % 4 ? C.milk : ROSE, eye: C.sun })); }
    coconut(k, -0.42, 0.915, 0.1, 1.15, C.coral); pineapple(k, 0.48, 0.915, -0.04, 1.15);
    k.disc(0.02, 0.915, 0.05, 0.16, 0.012, SEA, { top: 0.175, seg: 16 }); for (const [x, z, c] of [[-0.05, 0.05, C.sun], [0.06, 0.09, 0xffa552], [0.05, -0.02, C.sun]]) k.bead(x + 0.02, 0.955, z, [0.046, 0.042, 0.046], c); k.disc(-0.2, 0.915, -0.1, 0.03, 0.14, 0x8fd0b8, { seg: 9 }); k.disc(-0.2, 1.05, -0.1, 0.013, 0.07, 0x8fd0b8, { seg: 7 }); k.disc(0.27, 0.915, 0.14, 0.022, 0.085, C.coral, { top: 0.034, seg: 9 }); k.disc(0.285, 0.96, 0.145, 0.032, 0.007, C.sun, { rx: PI / 2, seg: 10 });
  };
  // How wide the boat is at v of its height: a transom at the foot, a bow on top.
  const hull = v => 0.395 * (1 - v ** 3.2) ** 0.75 * (0.86 + 0.14 * sin(min(1, v * 2.4) * PI / 2));
  M.resort_boat = k => {
    // A rowing boat that has come ashore for good, stood on its end.
    const TALL = 1.82, out = (g, d) => (u, v) => { const a = (u - 0.5) * PI, w = max(0.004, hull(v) - g); return [sin(a) * w, 0.02 + v * (TALL - g), 0.13 - cos(a) ** 0.8 * (d - g) * (0.35 + 0.65 * (hull(v) / 0.395))]; };
    k.sheet(8, 9, out(0, 0.3), null, { dye: (u, v) => (abs(u - 0.5) > 0.36 ? C.milk : SEA) }); k.sheet(8, 9, out(0.02, 0.3), null, { dye: () => CANEL });
    const edge = s => Array.from({ length: 9 }, (_, i) => { const v = i / 8 * 0.985; return [s * hull(v), 0.02 + v * TALL, 0.135]; }); for (const s of [-1, 1]) k.tube(edge(s), 0.02, TEAK, { along: 18, seg: 5 }); k.box(0, 0, -0.01, 0.72, 0.04, 0.3, TEAK, { r: 0.014 }); k.bead(0, 1.83, 0.13, [0.03, 0.035, 0.03], C.coral);
    for (const y of [0.4, 0.78, 1.14, 1.45]) { const q = Array.from({ length: 9 }, (_, i) => out(0.018, 0.3)(i / 8, y / TALL)).map(([x, , z]) => [x, -z]); felt(k, q, y, 0.026, DRIFT); }
    // Towels, books, shells, a little ship, a jar of sand.
    [[SEA, 0.34], [C.milk, 0.33], [C.coral, 0.32]].forEach(([c, w], i) => k.box(-0.09, 0.045 + i * 0.07, 0.03, w, 0.066, 0.17, c, { r: 0.025 })); k.turn([[0, 0], [0.06, 0], [0.075, 0.06], [0.07, 0.15], [0.05, 0.18]], null, 0.2, 0.045, 0.03, { seg: 10, paint: (x, y) => (y > 0.1 ? AQUA : SAND) }); k.disc(0.2, 0.222, 0.03, 0.052, 0.03, TEAK, { seg: 10 });
    let x = -0.25; for (const [w, h, c] of [[0.04, 0.22, C.coral], [0.05, 0.19, C.butter], [0.035, 0.24, DEEP], [0.045, 0.2, C.milk], [0.04, 0.23, PALM]]) { k.box(x + w / 2, 0.426, 0.03, w - 0.004, h, 0.14, c, { r: 0 }); x += w; } k.at(0.16, 0.53, 0.04, { rx: -0.15 }, () => starfish(k, 0, 0, 0, 0.1));
    k.at(-0.05, 0.806, 0.02, {}, () => { k.ball(0, 0.03, 0, 0.11, 0.035, 0.045, TEAK, { seg: 9 }); k.rod([0, 0.05, 0], [0, 0.25, 0], 0.006, DRIFT, { seg: 4 }); k.flat([[0.008, 0], [0.095, 0], [0.008, 0.17]], 0, 0.07, -0.003, C.milk, { deep: 0.006 }); k.flat([[-0.008, 0], [-0.008, 0.13], [-0.07, 0]], 0, 0.07, -0.003, C.coral, { deep: 0.006 }); }); k.bead(0.22, 0.835, 0.04, [0.05, 0.034, 0.04], C.blush);
    k.at(0, 1.166, 0.01, {}, () => { k.disc(-0.08, 0, 0, 0.045, 0.06, C.milk, { top: 0.055, seg: 9 }); for (let i = 0; i < 5; i++) k.leaf(-0.08, 0.06, 0, 0.12, 0.05, i * 1.26, 0.9, i % 2 ? PALM : PALML); k.bead(0.1, 0.035, 0.02, [0.055, 0.04, 0.045], C.pink); });
  };
  M.resort_cases = k => {
    const pack = (y, w, h, d, c, dark, turn) => k.at(0, y, 0, { ry: turn }, () => {
      k.box(0, 0, 0, w, h, d, c, { r: 0.045, n: 1 }); for (const s of [-1, 1]) { k.box(s * w * 0.28, -0.003, 0, 0.05, h + 0.006, d + 0.012, TEAK, { r: 0.006 }); k.box(s * w * 0.28, h * 0.48, d / 2 + 0.006, 0.062, 0.045, 0.012, C.gold, { r: 0 }); } k.box(0, h * 0.5, d / 2, w - 0.08, 0.008, 0.006, dark, { r: 0 });
      k.tube([[-0.075, h * 0.52, d / 2], [-0.06, h * 0.52, d / 2 + 0.035], [0.06, h * 0.52, d / 2 + 0.035], [0.075, h * 0.52, d / 2]], 0.011, TEAKD, { along: 7, seg: 5 });
    });
    pack(0, 0.86, 0.29, 0.46, SEA, DEEP, 0); pack(0.29, 0.76, 0.25, 0.42, C.cream, DRIFTD, 0.06); pack(0.54, 0.64, 0.2, 0.37, C.coral, 0xe57f68, -0.07);
    // Souvenirs stuck on them, without a word.
    k.at(0.02, 0.07, 0.233, {}, () => { k.disc(-0.06, 0, 0, 0.045, 0.004, C.butter, { rx: PI / 2, seg: 12 }); k.flat([[-0.05, -0.03], [0.05, -0.03], [0.05, 0.03], [-0.05, 0.03]], 0.07, 0.005, 0.002, FOAM, { rz: 0.2 }); }); k.at(0.03, 0.34, 0.218, { ry: 0.06 }, () => { k.heart(-0.05, -0.005, 0, 0.036, ROSE, { deep: 0.004 }); starfish(k, 0.07, 0, 0, 0.04, C.sun); });
  };

  // ==================== light ====================
  M.resort_lamp = k => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 3; bamboo(k, [sin(a) * 0.27, 0, cos(a) * 0.27], [sin(a) * 0.03, 1.02, cos(a) * 0.03], 0.02, CANE, { n: 3, seg: 5 }); } k.ring(0, 0.42, 0, 0.17, 0.008, CANED, { seg: 14, tube: 4 }); k.disc(0, 1.0, 0, 0.06, 0.04, CANED, { seg: 10 });
    // A cage of cane round the light.
    k.glow(() => k.ball(0, 1.27, 0, 0.13, 0.15, 0.13, WARM, { seg: 12 })); const R = a => sin(a) ** 0.75 * 0.27; for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; k.tube([0.42, 0.95, 1.57, 2.2, 2.7].map(a => [sin(t) * R(a), 1.27 + cos(a) * 0.27, cos(t) * R(a)]), 0.011, i % 2 ? CANE : CANEL, { along: 7, seg: 4 }); }
    for (const a of [0.45, 1.1, 1.57, 2.05, 2.68]) k.ring(0, 1.27 + cos(a) * 0.27, 0, R(a) + 0.006, a === 1.57 ? 0.018 : 0.012, a === 1.57 ? C.milk : CANED, { seg: 18, tube: 4 });
  };
  M.resort_lamp_shell = k => {
    k.turn([[0, 0], [0.14, 0], [0.15, 0.02], [0.1, 0.045], [0, 0.05]], SAND, 0, 0, 0, { seg: 14, s: [1, 1, 0.78] }); k.at(-0.085, 0.05, 0.065, { rx: -1.1, rz: 0.3 }, () => starfish(k, 0, 0, 0, 0.042)); k.bead(0.1, 0.045, 0.05, [0.022, 0.016, 0.02], SEA);
    // A sea snail's house, lit from within: whorl on whorl, smaller and smaller.
    k.at(0.0, 0.135, 0, { rz: -0.5 }, () => { [[0, 0.1], [0.062, 0.084], [0.112, 0.064], [0.151, 0.046], [0.181, 0.031], [0.203, 0.019]].forEach(([x, r], i) => k.ball(x - 0.06, 0, 0, 0.036 + r * 0.16, r, r, i % 2 ? 0xffb9a6 : C.cream, { seg: i < 3 ? 12 : 9 })); k.ball(-0.07, -0.012, 0.05, 0.066, 0.082, 0.055, C.coral, { seg: 11, rz: 0.3 }); k.glow(() => k.ball(-0.073, -0.012, 0.074, 0.045, 0.06, 0.04, 0xfff0c0, { seg: 10, rz: 0.3 })); });
  };
  M.resort_lamp_jelly = k => {
    k.turn([[0, 0], [0.19, 0], [0.2, 0.025], [0.14, 0.05], [0, 0.06]], SAND, 0, 0, 0, { seg: 18 }); k.at(0.09, 0.062, 0.09, { rx: -PI / 2 }, () => starfish(k, 0, 0, 0, 0.055, C.coral)); for (const [x, z, h, c] of [[-0.11, 0.06, 0.14, C.coral], [-0.07, 0.1, 0.1, ROSEL]]) { k.rod([x, 0.04, z], [x, 0.04 + h, z], 0.012, c, { seg: 5 }); for (const s of [-1, 1]) k.rod([x, 0.05 + h * 0.4, z], [x + s * 0.035, 0.05 + h * 0.8, z], 0.009, c, { seg: 4 }); }
    k.tube([[0, 0.04, -0.12], [0, 0.7, -0.17], [0, 1.2, -0.13], [0, 1.36, 0], [0, 1.3, 0.07]], 0.016, CANE, { along: 16, seg: 6 }); k.rod([0, 1.3, 0.07], [0, 1.2, 0.07], 0.004, CANED, { seg: 3 });
    k.glow(() => {
      k.turn([[0.2, 0.93], [0.215, 0.97], [0.195, 1.07], [0.13, 1.16], [0, 1.2]], null, 0, 0, 0.07, { seg: 18, paint: (x, y) => (y > 1.12 ? 0xfff4e6 : y > 1 ? 0xffdfe6 : 0xffb9cc) }); k.turn([[0, 1.0], [0.2, 0.93]], 0xfff0e0, 0, 0, 0.07, { seg: 18 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = i % 3 ? 0.15 : 0.06, l = i % 3 ? 0.36 : 0.5, c = i % 3 ? 0xffc6d6 : 0xfff0e0; k.tube([0, 0.33, 0.66, 1].map(t => [sin(a) * r + sin(t * 6 + i) * 0.028 * t, 0.95 - t * l, 0.07 + cos(a) * r + cos(t * 5 + i) * 0.022 * t]), i % 3 ? 0.008 : 0.015, c, { along: 7, seg: 4 }); }
    });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.bead(sin(a) * 0.208, 0.935, 0.07 + cos(a) * 0.208, [0.03, 0.02, 0.03], ROSEL); } for (const s of [-1, 1]) { k.bead(s * 0.055, 1.04, 0.07 + 0.198, [0.013, 0.018, 0.008], C.ink); k.bead(s * 0.095, 1.01, 0.07 + 0.19, [0.02, 0.013, 0.008], C.coral); }
  };
  M.resort_lantern = k => {
    k.disc(0, 0, 0, 0.125, 0.035, DRIFT, { seg: 14 }); k.disc(0, 0.035, 0, 0.098, 0.028, SAND, { top: 0.09, seg: 12 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.rod([sin(a) * 0.108, 0.03, cos(a) * 0.108], [sin(a) * 0.108, 0.27, cos(a) * 0.108], 0.011, DRIFTD, { seg: 5 }); }
    k.turn([[0.13, 0.262], [0.135, 0.285], [0.07, 0.325], [0.055, 0.33], [0.055, 0.35], [0, 0.358]], SEA, 0, 0, 0, { seg: 14 }); k.tube([[-0.09, 0.3, 0], [-0.085, 0.37, 0], [0, 0.42, 0], [0.085, 0.37, 0], [0.09, 0.3, 0]], 0.01, C.cream, { along: 11, seg: 5 });
    k.disc(0, 0.055, 0, 0.036, 0.095, C.milk, { seg: 10 }); k.glow(() => { k.bead(0, 0.178, 0, [0.017, 0.034, 0.017], FLAME); k.bead(0, 0.17, 0.006, [0.01, 0.02, 0.013], 0xfff7d6); });
    k.at(0.06, 0.02, 0.118, { ry: 0.45 }, () => starfish(k, 0, 0.02, 0, 0.05)); k.bead(-0.05, 0.072, 0.055, [0.024, 0.017, 0.02], C.blush);
  };

  // ==================== plants ====================
  M.resort_palm = k => {
    basket(k, 0.2, 0.32); [[0.02, 0, 0.95, 0.1], [-0.05, 0.04, 0.8, 1.4], [0.05, 0.05, 0.72, 2.9], [0.0, -0.06, 0.86, 4.4], [-0.02, 0.02, 0.62, 5.6]].forEach(([x, z, h, a]) => { const q = [x + sin(a) * 0.1, h, z + cos(a) * 0.1]; k.tube([[x, 0.25, z], [x + sin(a) * 0.03, 0.25 + (h - 0.25) * 0.6, z + cos(a) * 0.03], q], 0.012, PALML, { along: 5, seg: 4 }); for (let i = 0; i < 3; i++) frond(k, q[0], q[1], q[2], 0.52 - i * 0.04, 0.34, a - PI / 2 + (i - 1) * 1.5, 1.15 - i * 0.12, 1.35, i % 2 ? PALMD : PALM, PALML, 7); });
    k.at(0.08, 0.33, 0.13, { ry: 0.5 }, () => { k.bead(0, 0.02, 0, [0.045, 0.03, 0.036], C.coral); for (const s of [-1, 1]) { k.rod([s * 0.018, 0.04, 0.02], [s * 0.022, 0.065, 0.025], 0.004, C.coral, { seg: 3 }); k.bead(s * 0.022, 0.068, 0.026, 0.009, C.ink); k.bead(s * 0.058, 0.025, 0.018, [0.02, 0.014, 0.016], C.coral); } });
  };
  M.resort_banana = k => {
    k.turn([[0, 0], [0.16, 0], [0.2, 0.05], [0.21, 0.18], [0.18, 0.3], [0.165, 0.3], [0.17, 0.25], [0, 0.25]], null, 0, 0, 0, { seg: 18, paint: (x, y, z) => (y > 0.24 && y < 0.26 ? C.cocoa : C.milk) }); k.disc(0, 0.25, 0, 0.165, 0.008, C.cocoa, { seg: 14 }); k.ring(0, 0.15, 0, 0.208, 0.012, SEA, { seg: 18, tube: 4 }); k.ring(0, 0.19, 0, 0.209, 0.007, SEA, { seg: 18, tube: 4 });
    k.turn([[0.07, 0.24], [0.06, 0.5], [0.048, 0.8], [0.035, 1.0]], null, 0, 0, 0, { seg: 9, paint: (x, y, z) => (Math.round(Math.atan2(z, x) * 3) % 2 ? PALML : 0xb9d987) });
    [[0.2, 0.76, 1.15, 1.6], [1.35, 0.72, 1.0, 1.7], [2.5, 0.78, 1.25, 1.5], [3.6, 0.72, 1.05, 1.7], [4.7, 0.76, 1.2, 1.6], [5.5, 0.62, 1.35, 1.2]].forEach(([t, l, rise, sag], i) => blade(k, 0, 0.9 + (i % 2) * 0.05, 0, l, 0.27, t, rise, sag, i % 2 ? PALMD : PALM, PALML)); k.leaf(0, 1.0, 0, 0.5, 0.07, 0.8, 1.45, PALML);
    // A hand of bananas, and the flower below it.
    k.tube([[0.02, 0.92, 0.03], [0.07, 0.86, 0.13], [0.08, 0.66, 0.16], [0.08, 0.5, 0.16]], 0.013, PALMD, { along: 7, seg: 5 }); for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r * 0.6, y = 0.74 - r * 0.1; k.tube([[0.08, y - 0.02, 0.16], [0.08 + sin(a) * 0.065, y, 0.16 + cos(a) * 0.065], [0.08 + sin(a) * 0.08, y + 0.07, 0.16 + cos(a) * 0.08]], 0.019, C.sun, { along: 4, seg: 5 }); } k.ball(0.08, 0.46, 0.16, 0.036, 0.062, 0.036, 0xc55f7e, { seg: 8 });
  };
  M.resort_strelitzia = k => {
    k.turn([[0, 0], [0.13, 0], [0.155, 0.04], [0.175, 0.2], [0.185, 0.27], [0.16, 0.27], [0.15, 0.22], [0, 0.22]], null, 0, 0, 0, { seg: 18, paint: (x, y) => (y > 0.1 && y < 0.24 ? AQUA : SEA) }); k.disc(0, 0.22, 0, 0.15, 0.008, C.cocoa, { seg: 12 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; k.bead(sin(a) * 0.168, 0.12, cos(a) * 0.168, [0.02, 0.02, 0.01], C.milk, { ry: a }); }
    const paddle = mirror([[0.02, -0.17], [0.07, -0.1], [0.085, 0], [0.065, 0.1], [0.0001, 0.18]].reverse()).reverse(); [[0.4, 0.13, 0.86, 0.3], [1.9, 0.14, 0.74, 0.4], [3.3, 0.13, 0.9, 0.28], [4.4, 0.15, 0.7, 0.42], [5.5, 0.12, 0.8, 0.34]].forEach(([a, r, y, t], i) => { const x = sin(a) * r, z = cos(a) * r; k.rod([x * 0.25, 0.22, z * 0.25], [x, y - 0.14, z], 0.01, PALML, { seg: 5 }); k.at(x, y, z, { ry: a, rx: t }, () => { k.flat(paddle.slice().reverse(), 0, 0, -0.006, i % 2 ? PALM : PALMD, { deep: 0.012 }); k.box(0, -0.17, 0, 0.008, 0.32, 0.02, PALML, { r: 0 }); }); });
    // The flowers: birds about to fly off.
    for (const [x, z, y, t, s] of [[0.05, 0.1, 0.98, 0.3, 1], [-0.1, 0.04, 0.88, 2.5, 0.9], [0.07, -0.06, 1.1, 5.5, 0.9]]) { k.rod([x * 0.2, 0.22, z * 0.2], [x, y, z], 0.011, PALM, { seg: 5 }); k.at(x, y, z, { ry: t, s }, () => { k.leaf(-0.03, 0, 0, 0.24, 0.075, 0, 0.1, 0x7fae5e); k.leaf(-0.02, 0.014, 0, 0.2, 0.05, 0, 0.16, C.coral); for (let i = 0; i < 4; i++) k.leaf(0.01 + i * 0.022, 0.02, 0, 0.17 - i * 0.012, 0.055, (i % 2 - 0.5) * 0.5, 1.75 - i * 0.28, i % 2 ? 0xffa23f : 0xffb84d); k.leaf(0.04, 0.02, 0, 0.13, 0.035, 0, 0.55, 0x5d83d6); }); }
  };
  M.resort_island = k => {
    // An island of one's own, under glass.
    k.disc(0, 0, 0, 0.16, 0.035, TEAK, { seg: 18 }); k.disc(0, 0.035, 0, 0.14, 0.03, SEA, { top: 0.145, seg: 18 }); k.disc(0, 0.0655, 0, 0.12, 0.004, AQUA, { seg: 16 }); k.turn([[0.095, 0.06], [0.07, 0.085], [0.03, 0.1], [0, 0.103]], SAND, 0.01, 0, 0, { seg: 12 });
    trunk(k, bend([0.015, 0.095, -0.01], [-0.03, 0.26, -0.005], [0.05, 0.2, -0.01], 5), 0.012, 0.009, 5); crown(k, -0.03, 0.26, -0.005, 6, 0.13, 0.07, { n: 4 }); for (const [x, z] of [[-0.02, 0.012], [-0.042, 0.005]]) k.bead(x, 0.25, z, 0.0142, BARKD);
    k.at(0.05, 0.088, 0.035, { rz: -0.35 }, () => { k.rod([0, 0, 0], [0, 0.085, 0], 0.003, C.milk, { seg: 3 }); for (let i = 0; i < 6; i++) k.turn([[0.045, 0.072], [0, 0.092]], i % 2 ? C.milk : C.coral, 0, 0, 0, { seg: 2, from: i / 6 * TAU, arc: TAU / 6 }); }); k.box(0.015, 0.09, 0.055, 0.03, 0.006, 0.05, C.butter, { r: 0, ry: 0.4, rx: 0.25 }); k.bead(-0.06, 0.08, 0.05, [0.014, 0.011, 0.013], C.coral); k.at(-0.1, 0.07, 0.035, { ry: 0.6 }, () => { k.bead(0, 0.004, 0, [0.022, 0.008, 0.01], C.milk); k.flat([[0, 0.01], [0.018, 0.01], [0, 0.045]], 0, 0, 0, C.milk); });
    k.glass(() => k.turn([[0.15, 0.04], [0.16, 0.14], [0.155, 0.24], [0.115, 0.335], [0.05, 0.375], [0, 0.38]], FOAM, 0, 0, 0, { seg: 18 })); k.ring(0, 0.042, 0, 0.152, 0.01, CANE, { seg: 18, tube: 4 }); k.bead(0, 0.39, 0, 0.02, CANE);
  };

  // ==================== for making things, music, company ====================
  M.resort_ukulele = k => {
    for (const a of [-1, 1]) { k.tube([[a * 0.04, 0.3, -0.1], [a * 0.09, 0.13, -0.02], [a * 0.125, 0.03, 0.08], [a * 0.125, 0.05, 0.14]], 0.012, CANED, { along: 8, seg: 5 }); k.rod([a * 0.04, 0.3, -0.1], [a * 0.11, 0, -0.16], 0.011, CANED, { seg: 5 }); }
    k.at(0, 0.075, 0.045, { rx: -0.18 }, () => {
      const out = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU + PI / 2, y = sin(a); return [cos(a) * (y > 0 ? 0.115 : 0.15) * (1 - 0.2 * Math.exp(-((y - 0.12) ** 2) * 14)), y * 0.18]; }); k.flat(out, 0, 0.18, -0.04, SEA, { deep: 0.072 }); k.flat(out.map(p => [p[0] * 0.94, p[1] * 0.95]), 0, 0.18, 0.033, 0xf3c98d, { deep: 0.004 });
      k.disc(0, 0.215, 0.036, 0.04, 0.003, C.cocoa, { rx: PI / 2, seg: 16 }); k.ring(0, 0.215, 0.039, 0.046, 0.006, C.milk, { rx: PI / 2, seg: 16, tube: 4 }); k.box(0, 0.33, 0.01, 0.042, 0.28, 0.028, TEAK, { r: 0.008 }); k.box(0, 0.28, 0.028, 0.037, 0.33, 0.014, C.cocoa, { r: 0 }); k.box(0, 0.6, 0.004, 0.072, 0.1, 0.022, SEA, { r: 0.01 }); k.box(0, 0.085, 0.038, 0.1, 0.018, 0.012, TEAK, { r: 0 });
      for (let i = 0; i < 4; i++) { k.box(-0.0135 + i * 0.009, 0.095, 0.0455, 0.002, 0.53, 0.002, C.white, { r: 0 }); k.bead((i % 2 ? 1 : -1) * 0.046, 0.625 + (i > 1 ? 0.04 : 0), 0.004, 0.0135, C.milk); } k.at(0.075, 0.1, 0.039, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, 0.042, { c: ROSE, eye: C.butter })); k.at(0.03, 0.065, 0.039, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, 0.026));
    });
  };
  M.resort_parrot = k => {
    k.turn([[0, 0], [0.19, 0], [0.2, 0.025], [0.06, 0.06], [0.03, 0.09]], TEAK, 0, 0, 0, { seg: 16 }); bamboo(k, [0, 0.05, 0], [0, 0.8, 0], 0.024, CANE, { n: 3 }); k.ring(0, 1.1, 0, 0.3, 0.02, CANED, { rx: PI / 2, seg: 28, tube: 6 }); k.bead(0, 1.42, 0, 0.035, C.coral); k.rod([-0.285, 1.0, 0], [0.285, 1.0, 0], 0.018, CANEL, { seg: 6 });
    // It looks at whoever comes in.
    k.at(0.02, 1.02, 0.0, { ry: 0.4, rx: 0.12 }, () => {
      k.ball(0, 0.11, 0, 0.085, 0.125, 0.08, C.coral, { seg: 12 }); k.ball(0, 0.255, 0.018, 0.075, 0.072, 0.074, C.coral, { seg: 12 }); k.ball(0, 0.1, 0.03, 0.06, 0.088, 0.06, 0xffb79f, { seg: 9 });
      for (const s of [-1, 1]) { k.at(s * 0.078, 0.14, -0.015, { rx: 0.16, rz: s * 0.16 }, () => { k.ball(0, 0, 0, 0.024, 0.075, 0.058, C.sun, { seg: 8 }); k.ball(s * 0.003, -0.085, -0.02, 0.021, 0.085, 0.048, SEA, { seg: 8 }); k.ball(0, -0.155, -0.035, 0.015, 0.075, 0.032, DEEP, { seg: 7 }); }); k.bead(s * 0.045, 0.27, 0.062, [0.025, 0.026, 0.02], C.white); k.bead(s * 0.048, 0.272, 0.08, [0.0115, 0.0145, 0.007], C.ink); k.bead(s * 0.03, -0.015, 0.03, [0.014, 0.016, 0.03], C.honey); }
      k.bead(0, 0.25, 0.09, [0.024, 0.028, 0.034], C.cocoa); k.bead(0, 0.232, 0.108, [0.014, 0.022, 0.014], C.cocoa); for (let i = 0; i < 3; i++) k.leaf(0, 0.315, 0.0 - i * 0.012, 0.09 - i * 0.015, 0.035, PI / 2, 1.0 + i * 0.35, i ? C.sun : C.coral); for (const [x, l, c] of [[0, 0.36, DEEP], [-0.022, 0.3, C.coral], [0.022, 0.3, C.sun]]) k.leaf(x, 0.03, -0.055, l, 0.05, PI / 2, -1.25, c);
    });
    k.disc(-0.2, 1.012, 0, 0.034, 0.03, SEA, { top: 0.046, seg: 10 }); for (const [x, z] of [[-0.215, 0.01], [-0.185, -0.008], [-0.2, 0.018]]) k.bead(x, 1.045, z, 0.016, C.sun); for (let i = 0; i < 4; i++) k.leaf(0.235, 1.33, 0, 0.13, 0.055, i * 1.4, -0.5 + i * 0.25, i % 2 ? PALM : PALML);
  };
  M.resort_easel = k => {
    // Made for carrying to the beach: a box on three legs, a picture of what one saw there.
    for (const s of [-1, 1]) k.rod([s * 0.31, 0, 0.27], [s * 0.2, 0.68, 0.1], 0.017, TEAK, { seg: 6 }); k.rod([0, 0, -0.36], [0, 0.7, -0.08], 0.017, TEAK, { seg: 6 }); k.box(0, 0.62, 0.05, 0.56, 0.1, 0.34, DRIFT, { r: 0.016 }); k.box(0, 0.718, 0.06, 0.5, 0.008, 0.28, TEAK, { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.13, 0.65, 0.222, 0.045, 0.04, 0.012, C.gold, { r: 0 });
    [C.coral, C.sun, SEA, PALML, C.milk, ROSEL].forEach((c, i) => { k.bead(-0.19 + (i % 3) * 0.06, 0.73, 0.1 + (i > 2 ? 0.055 : 0), [0.022, 0.012, 0.02], c); }); for (const [x, c, t] of [[0.07, C.coral, 0.1], [0.12, DEEP, -0.1], [0.17, C.sun, 0.05]]) k.at(x, 0.733, 0.13, { ry: t }, () => { k.rod([0, 0, -0.06], [0, 0, 0.05], 0.007, TEAKD, { seg: 5 }); k.bead(0, 0, 0.066, [0.01, 0.008, 0.02], c); });
    k.rod([0, 0.7, -0.09], [0, 1.44, -0.24], 0.015, TEAK, { seg: 6 });
    k.at(0, 1.08, -0.125, { rx: -0.2 }, () => {
      const W = 0.31, D = 0.25, Z = 0.0125; k.box(0, -D - 0.012, 0, W * 2 + 0.03, D * 2 + 0.024, 0.024, C.milk, { r: 0.006 }); k.flat([[-W, -D], [W, -D], [W, D], [-W, D]], 0, 0, Z, 0xffe3c2); k.flat([[-W, 0.1], [W, 0.1], [W, D], [-W, D]], 0, 0, Z + 0.001, 0xffd1b5); k.disc(0.06, 0.035, Z + 0.001, 0.085, 0.002, 0xff9f6e, { rx: PI / 2, seg: 20 });
      const sea = (y, h, t) => [[-W, -D], [W, -D], ...Array.from({ length: 13 }, (_, i) => { const x = W - i / 12 * W * 2; return [x, y + h * sin(x * 22 + t)]; })]; k.flat(sea(0.01, 0, 0), 0, 0, Z + 0.004, SEA); k.flat(sea(-0.07, 0.008, 1), 0, 0, Z + 0.005, AQUA); k.flat(sea(-0.13, 0.014, 2), 0, 0, Z + 0.006, C.milk); k.flat(sea(-0.145, 0.014, 2), 0, 0, Z + 0.007, SAND); for (const [x, y, w] of [[0.06, -0.015, 0.06], [0.07, -0.04, 0.045]]) k.flat([[-w, 0], [0, -0.005], [w, 0], [0, 0.005]], x, y, Z + 0.006, 0xffd9b8);
      // A palm in one corner.
      for (let i = 0; i < 5; i++) k.box(-0.23 + i * 0.012 + i * i * 0.002, -0.16 + i * 0.055, Z + 0.006, 0.02, 0.058, 0.004, TEAKD, { r: 0, rz: -0.25 - i * 0.05 }); for (let i = 0; i < 6; i++) k.at(-0.13, 0.125, Z + 0.01, { rz: 0.2 + i * TAU / 6 }, () => k.flat([[0, 0], [0.06, -0.008], [0.12, -0.035], [0.065, 0.02]], 0, 0, 0, i % 2 ? PALMD : PALM)); k.flat([[-0.03, 0], [-0.02, -0.014], [0.02, -0.014], [0.03, 0]], 0.2, -0.05, Z + 0.008, C.coral); k.flat([[0, 0.004], [0.022, 0.004], [0, 0.055]], 0.2, -0.05, Z + 0.008, C.white);
    });
  };

  // ==================== for the wall ====================
  M.resort_surf = k => {
    k.at(0, 0, 0.065, { rz: 0.1 }, () => { surfboard(k, 0.46, 1.68, 0.045, C.milk, [[-0.5, -0.3, SEA], [-0.27, -0.24, C.coral], [0.3, 0.33, C.coral], [0.36, 0.499, SEA]], { rib: CANE }); k.at(0, 0.02, 0.03, { rx: PI / 2 }, () => { plumeria(k, 0, 0, 0, 0.13, { c: ROSEL }); for (let i = 0; i < 4; i++) k.leaf(cos(i * 1.57 + 0.5) * 0.06, -0.004, sin(i * 1.57 + 0.5) * 0.06, 0.16, 0.075, -i * 1.57 - 0.5, 0, i % 2 ? PALM : PALML); }); k.at(0.05, -0.2, 0.03, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, 0.07)); });
    for (const y of [-0.45, 0.42]) { k.box(-y * 0.1, y - 0.03, 0.012, 0.5, 0.05, 0.022, TEAK, { r: 0.008 }); for (const s of [-1, 1]) k.rod([-y * 0.1 + s * 0.235, y, 0.01], [-y * 0.1 + s * 0.235, y, 0.12], 0.014, TEAK, { seg: 6 }); }
  };
  M.resort_mirror = k => {
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, r = i % 2 ? 0.33 : 0.41; k.at(0, 0, 0.018, { rz: a }, () => k.flat([[0.2, -0.016], [r - 0.02, -0.021], [r, 0], [r - 0.02, 0.021], [0.2, 0.016]], 0, 0, i % 2 ? 0.004 : 0, i % 2 ? CANEL : CANE, { deep: 0.014 })); }
    k.ring(0, 0, 0.03, 0.222, 0.024, CANED, { rx: PI / 2, seg: 30, tube: 6 }); k.ring(0, 0, 0.022, 0.285, 0.009, CANED, { rx: PI / 2, seg: 28, tube: 4 }); k.disc(0, 0, 0.0, 0.215, 0.03, 0xd9eff3, { rx: PI / 2, seg: 28, top: 0.215 }); k.flat([[-0.13, -0.03], [-0.085, -0.06], [0.06, 0.16], [0.015, 0.18]], 0, 0, 0.0315, C.white); k.flat([[-0.055, -0.1], [-0.035, -0.11], [0.105, 0.105], [0.09, 0.13]], 0, 0, 0.0315, C.white);
    k.at(0.15, -0.17, 0.05, { rx: PI / 2 }, () => { plumeria(k, 0, 0, 0, 0.062); k.leaf(0.03, -0.006, 0.02, 0.12, 0.05, -0.5, 0, PALM); k.leaf(-0.02, -0.006, 0.03, 0.11, 0.05, -2.2, 0, PALML); });
  };
  M.resort_macrame = k => {
    k.tube([[-0.46, 0.4, 0.03], [-0.2, 0.42, 0.034], [0.1, 0.405, 0.03], [0.46, 0.43, 0.032]], 0.022, DRIFTD, { along: 9, seg: 6 }); k.tube([[-0.36, 0.41, 0.02], [0, 0.56, 0.01], [0.36, 0.425, 0.02]], 0.007, C.cream, { along: 8, seg: 4 });
    // Cords knotted into a net of diamonds that comes to a point, and their loose ends.
    const X = i => (i - 6) * 0.06, low = x => 0.1 - 0.2 * (1 - abs(x) / 0.36); for (let i = 0; i <= 12; i++) { const x = X(i), y = low(x); k.box(x, y - 0.3 - 0.06 * (1 - abs(x) / 0.36), 0.026, 0.024, 0.3 + 0.06 * (1 - abs(x) / 0.36), 0.012, i % 2 ? C.milk : C.cream, { r: 0 }); k.bead(x, y, 0.03, [0.02, 0.024, 0.016], i % 2 ? C.coral : SEA); k.rod([x, 0.41, 0.03], [x, 0.36, 0.03], 0.0095, C.cream, { seg: 4 }); }
    for (let j = 0; j < 4; j++) { const y1 = 0.36 - j * 0.0825, y0 = y1 - 0.0825; for (let i = 0; i <= 12; i += 1) for (const s of [-1, 1]) { const a = X(i), b = a + s * 0.06; if ((i + j) % 2 || abs(b) > 0.37) continue; const end = max(y0, low(b)), top = max(y1, low(a)); if (top - end < 0.01) continue; k.rod([a, top, 0.028], [b, end, 0.028], 0.0085, j % 2 ? C.milk : C.cream, { seg: 4, open: true }); } }
    for (let j = 1; j < 4; j++) for (let i = 1; i < 12; i++) if ((i + j) % 2 === 0) { const y = 0.36 - j * 0.0825; if (y > low(X(i)) + 0.02) k.bead(X(i), y, 0.033, 0.0144, C.milk); } k.at(0, 0.335, 0.04, {}, () => starfish(k, 0, 0, 0, 0.05)); for (const s of [-1, 1]) k.leaf(s * 0.38, 0.42, 0.045, 0.12, 0.05, s > 0 ? 0.3 : PI - 0.3, 0.5, PALML);
  };
  M.resort_hats = k => {
    // Hats of straw on a branch: one for everybody who comes along.
    k.tube([[-0.5, 0.235, 0.03], [-0.1, 0.25, 0.035], [0.5, 0.23, 0.03]], 0.02, DRIFTD, { along: 8, seg: 6 });
    for (const [x, y, r, c, t, b] of [[-0.31, 0.0, 0.2, SEA, -0.12, STRAW], [0.05, -0.1, 0.235, C.coral, 0.05, CANEL], [0.37, 0.03, 0.17, PALM, 0.14, STRAW]]) k.at(x, y, 0.02, { rx: PI / 2 - 0.08, ry: t }, () => {
      k.turn([[r, 0.004], [r * 1.01, 0.014], [r * 0.58, 0.022], [r * 0.54, 0.05], [r * 0.5, 0.1], [r * 0.36, 0.125], [0, 0.132]], null, 0, 0, 0, { seg: 24, paint: (X, Y, Z) => (Math.round(Math.atan2(Z, X) / TAU * 24) % 2 ? b : 0xf7dfae) }); k.turn([[0, 0], [r, 0.004]], STRAWD, 0, 0, 0, { seg: 18 }); k.ring(0, 0.01, 0, r, 0.008, STRAWD, { seg: 24, tube: 4 }); k.turn([[r * 0.68, 0.0205], [r * 0.6, 0.027], [r * 0.57, 0.066], [r * 0.5, 0.068]], c, 0, 0, 0, { seg: 20 });
      if (c === C.coral) { k.at(r * 0.42, 0.06, r * 0.42, { rx: 0.5 }, () => plumeria(k, 0, 0, 0, 0.06)); } else k.box(r * 0.3, 0.012, r * 0.62, 0.05, 0.012, 0.09, c, { r: 0, ry: 0.4 });
    });
    for (const x of [-0.31, 0.05, 0.37]) k.rod([x, 0.245, 0.035], [x, 0.16, 0.04], 0.005, C.cream, { seg: 4 });
  };

  // ==================== underfoot and on the walls ====================
  function felt(k, pts, y, h, c, x = 0, z = 0, turn = 0) { k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, z, { ry: turn }); }
  M.resort_rug = k => {
    // One great leaf of a monstera: a heart with slits.
    const edge = (g, n = 96) => Array.from({ length: n }, (_, i) => { const a = -i / n * TAU, x = sin(a) ** 3, y = 0.0625 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) + 0.14, side = abs(a + PI) / PI, slit = side > 0.24 && side < 0.8 ? max(0, sin((side - 0.24) / 0.56 * PI * 8)) ** 5 * 0.42 : 0, q = 1 - slit - g; return [x * 0.98 * q, y * 0.84 * q - 0.02]; });
    felt(k, edge(0), 0, 0.008, PALMD); felt(k, edge(0.05), 0.008, 0.004, PALM); felt(k, [[-0.014, -0.72], [0.014, -0.72], [0.01, 0.48], [-0.01, 0.48]], 0.012, 0.004, PALML);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -0.32 + i * 0.22, l = [0.46, 0.6, 0.6, 0.44][i]; felt(k, [[0, -0.012], [l, 0.13], [l, 0.142], [0, 0.012]].map(([x, q]) => [x * s, q]).sort(() => 0).reverse().reverse(), 0.012, 0.003, PALML, 0, -y); } felt(k, star(0.075, 0.42), 0.0125, 0.006, C.coral, 0.3, 0.13, 0.3);
  };
  // A frond as on the walls of an old hotel by the sea.
  const leafOn = (g, x, y, l, turn, c) => {
    g.save(); g.translate(x, y); g.rotate(turn); g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = l * 0.03; g.beginPath(); g.moveTo(0, l * 0.62); g.quadraticCurveTo(l * 0.1, 0, 0, -l * 0.55); g.stroke();
    for (let i = 0; i < 11; i++) { const t = i / 10, py = l * (0.4 - 0.93 * t), px = l * 0.1 * (1 - (2 * t - 1) ** 2) * 0.5, w = l * (0.44 * sin(PI * (0.22 + 0.7 * t)) + 0.05); for (const s of [-1, 1]) { g.lineWidth = l * 0.05 * (1 - t * 0.35); g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + s * w * 0.6, py - w * 0.42, px + s * w, py - w * 0.28); g.stroke(); } } g.restore();
  };
  papers.paper_palm = [0xffffff, 1.2, (g, S) => {
    g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, S, S); [[0.24, 0.27, 0.34, 0.45, '#d5e6c6'], [0.76, 0.24, 0.32, -0.6, '#c9e3d6'], [0.5, 0.74, 0.35, 0.1, '#dfeaca'], [0.02, 0.76, 0.31, -0.35, '#cfe5d2']].forEach(([x, y, l, t, c]) => brush.tiled(S, (a, b) => leafOn(g, x * S + a, y * S + b, l * S, t, c)));
    [[0.5, 0.2, '#ffd9cc'], [0.25, 0.62, '#fff0c4'], [0.77, 0.6, '#ffdfe2'], [0.99, 0.12, '#fff0c4']].forEach(([x, y, c], n) => brush.tiled(S, (a, b) => { for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + n; brush.dot(g, x * S + a + cos(q) * S * 0.019, y * S + b + sin(q) * S * 0.019, S * 0.0155, c); } brush.dot(g, x * S + a, y * S + b, S * 0.01, '#fbe3a6'); }));
  }];
  papers.tiles_azul = [0xffffff, 1.2, (g, S) => {
    // Painted tiles, four of them making one flower.
    const n = 6, c = S / n; g.fillStyle = '#e3d3b4'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = ['#fffaf0', '#fdf5e8', '#fff8ec'][(i * 2 + j) % 3]; brush.plate(g, i * c + 1.5, j * c + 1.5, c - 3, c - 3, c * 0.05); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = i * c, y = j * c; g.save(); g.beginPath(); g.rect(x + 2.5, y + 2.5, c - 5, c - 5); g.clip();
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { brush.dot(g, x + a * c, y + b * c, c * 0.34, '#8fd0d6'); brush.dot(g, x + a * c, y + b * c, c * 0.25, '#fffaf0'); brush.dot(g, x + a * c, y + b * c, c * 0.17, '#5fb3c9'); }
      g.translate(x + c / 2, y + c / 2); for (let q = 0; q < 4; q++) { g.rotate(PI / 2); g.fillStyle = '#5fb3c9'; g.beginPath(); g.ellipse(0, -c * 0.19, c * 0.07, c * 0.15, 0, 0, TAU); g.fill(); } g.fillStyle = (i + j) % 2 ? '#ffcf7a' : '#ffb39c'; g.beginPath(); g.arc(0, 0, c * 0.075, 0, TAU); g.fill(); g.restore();
    }
  }];

  // ==================== for the yard ==================== 1,300 triangles at most, one mesh, large plain shapes
  const tuft = (k, x, z, s = 1, n = 3) => { for (let i = 0; i < n; i++) k.leaf(x, 0, z, 0.12 * s, 0.045 * s, i / n * TAU + x * 9, 1.05, [PALML, PALM, PALMD][i % 3]); };
  const mound = (k, r, h = 0.05, q = 1) => k.turn([[r, 0], [r * 0.9, h * 0.6], [r * 0.5, h], [0, h * 1.05]], null, 0, 0, 0, { seg: 14, s: [1, 1, q], paint: (x, y) => (y > h * 0.8 ? 0xfbecca : SAND) });
  const flatTile = (k, x, y, z, r, c, d, e) => { k.flat([[-r, -r], [r, -r], [r, r], [-r, r]], x, y, z, c); k.flat(star(r * 0.86, 0.62, 8), x, y, z + 0.003, d); k.flat([[0, -r * 0.34], [r * 0.34, 0], [0, r * 0.34], [-r * 0.34, 0]], x, y, z + 0.006, e); };

  M.resort_bench_bali = k => {
    // Carved all over: waves along the back, a flower in its middle, arms rolled up at their ends.
    const W = 0.76, D = 0.27; for (const a of [-1, 1]) for (const b of [-1, 1]) { k.rod([a * (W - 0.05), 0, b * (D - 0.05)], [a * (W - 0.05), b < 0 ? 0.98 : 0.6, b * (D - 0.05) - (b < 0 ? 0.03 : 0)], 0.034, TEAK, { seg: 6 }); for (const y of b < 0 ? [0.14, 0.99] : [0.14]) k.bead(a * (W - 0.05), y, b * (D - 0.05) - (y > 0.5 ? 0.03 : 0), y > 0.5 ? [0.046, 0.06, 0.046] : [0.056, 0.05, 0.056], TEAKD); }
    for (let i = 0; i < 3; i++) k.box(0, 0.375, -0.145 + i * 0.15, W * 2, 0.045, 0.138, i % 2 ? 0xca8c5a : TEAK, { r: 0.014 }); const wave = (w, f, n = 19) => Array.from({ length: n }, (_, i) => { const x = w - i / (n - 1) * w * 2; return [x, f(x / w)]; });
    k.flat([...wave(0.66, x => -0.035 - 0.05 * abs(cos(x * PI * 2)) * (1 - 0.3 * abs(x)), 17).reverse(), [0.66, 0], [-0.66, 0]], 0, 0.38, 0.19, TEAKD, { deep: 0.022 });
    k.at(0, 0.42, -0.235, { rx: -0.1 }, () => {
      for (let i = 0; i < 9; i++) { if (i === 4) continue; k.flat([[0, 0], [0.05, 0.15], [0, 0.3], [-0.05, 0.15]], (i - 4) * 0.148, 0.02, -0.012, i % 2 ? 0xca8c5a : TEAK, { deep: 0.022 }); }
      k.flat([[-0.7, 0.3], [0.7, 0.3], ...wave(0.7, x => 0.4 + 0.24 * cos(x * PI / 2) ** 1.3 + 0.022 * cos(x * PI * 6))], 0, 0, -0.022, TEAK, { deep: 0.042 }); k.at(0, 0.44, 0.026, { rx: PI / 2 }, () => plumeria(k, 0, 0, 0, 0.13, { c: C.cream }));
      for (const s of [-1, 1]) for (const [x, y, l, t] of [[0.12, 0.43, 0.2, 0.1], [0.14, 0.5, 0.16, 0.6], [0.3, 0.41, 0.2, -0.12], [0.33, 0.47, 0.15, 0.35], [0.5, 0.37, 0.16, -0.25]]) k.leaf(s * x, y, 0.024, l, 0.06, s > 0 ? 0 : PI, t, 0xefc492);
    });
    for (const s of [-1, 1]) { k.tube([[s * (W - 0.05), 0.66, -0.24], [s * (W - 0.03), 0.63, 0.0], [s * (W - 0.03), 0.64, 0.22], [s * (W - 0.03), 0.58, 0.3], [s * (W - 0.03), 0.53, 0.25], [s * (W - 0.03), 0.56, 0.215]], 0.028, TEAK, { along: 11, seg: 5 }); k.seat(s * 0.35, 0.05); }
    k.box(0, 0.405, 0.015, 1.36, 0.03, 0.4, C.coral, { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.6, 0.407, 0.015, 0.07, 0.031, 0.402, C.sun, { r: 0 });
  };
  M.resort_bench_tile = k => {
    // Built, not joined: of lime, with painted tiles let into it.
    k.box(0, 0, 0.02, 1.72, 0.405, 0.56, WALL, { r: 0.035 }); k.box(0, 0.385, 0.02, 1.74, 0.04, 0.58, SEA, { r: 0.014 }); k.box(0, 0.0, 0.03, 1.74, 0.05, 0.57, 0xf0c9a2, { r: 0.01 });
    const dye = [[DEEP, C.milk, C.sun], [C.sun, DEEP, C.milk], [C.coral, C.cream, DEEP], [SEA, C.sun, C.coral]]; for (let i = 0; i < 7; i++) flatTile(k, (i - 3) * 0.235, 0.215, 0.302, 0.108, ...dye[(i * 3) % 4]);
    // The back: three arches, the middle one higher, each pointed a little.
    const arch = (x, w, h) => Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return [x - t * w, h * (0.55 + 0.45 * (1 - abs(t) ** 1.6))]; }); k.flat([[-0.86, 0], [0.86, 0], ...arch(0.58, 0.28, 0.46), ...arch(0, 0.3, 0.62), ...arch(-0.58, 0.28, 0.46)], 0, 0.4, -0.27, WALL, { deep: 0.1 });
    for (const [x, w, h, n] of [[0.58, 0.215, 0.39, 1], [0, 0.235, 0.54, 2], [-0.58, 0.215, 0.39, 0]]) { k.flat([[x - w, 0.03], [x + w, 0.03], ...arch(x, w, h)], 0, 0.4, -0.168, n === 2 ? DEEP : SEA); k.at(x, 0.4 + h * 0.5, -0.166, {}, () => { k.flat(star(w * 0.72, 0.6, 8), 0, 0, 0, C.milk); k.flat(star(w * 0.45, 0.6, 8), 0, 0, 0.003, n === 2 ? C.coral : C.sun); k.flat(circle(w * 0.15, 8), 0, 0, 0.006, C.milk); }); }
    for (const s of [-1, 1]) { k.rod([s * 0.79, 0.5, -0.2], [s * 0.79, 0.5, 0.25], 0.09, WALL, { seg: 10 }); k.flat(circle(0.062, 10), s * 0.79, 0.5, 0.254, DEEP); k.flat(star(0.04, 0.5, 6), s * 0.79, 0.5, 0.257, C.sun); k.puff(s * 0.36, 0.40, 0.04, 0.6, 0.06, 0.42, s < 0 ? C.coral : C.sun, { e: 0.3, seg: 10, rows: 4 }); k.seat(s * 0.35, 0.06); }
    tuft(k, -0.8, 0.33, 0.9); tuft(k, 0.76, 0.34, 0.8);
  };
  M.resort_bench_arch = k => {
    // A piece of a white house by a blue sea: one looks out through its window, and sits in the sill.
    const T = k.THREE, W = 0.84, wall = new T.Shape([[-W, 0], [W, 0], [W, 1.2], [0.6, 1.42], [0, 1.55], [-0.6, 1.42], [-W, 1.2]].map(p => new T.Vector2(...p))), hole = new T.Path(); hole.moveTo(0.34, 0.66); hole.lineTo(0.34, 0.98); hole.absarc(0, 0.98, 0.34, 0, PI, false); hole.lineTo(-0.34, 0.66); hole.closePath(); wall.holes.push(hole);
    k.put(new T.ExtrudeGeometry(wall, { depth: 0.17, bevelEnabled: false, curveSegments: 5 }), WALL, 0, 0, -0.34); const top = [[-W - 0.03, 1.19], [-0.6, 1.42], [0, 1.55], [0.6, 1.42], [W + 0.03, 1.19]]; k.flat([...top, ...top.slice().reverse().map(([x, y]) => [x, y + 0.055])], 0, 0, -0.365, DEEP, { deep: 0.22 });
    for (const s of [-1, 1]) { k.at(s * 0.36, 0.66, -0.16, { ry: -s * 0.35 }, () => { k.box(s * 0.135, 0, 0, 0.26, 0.52, 0.026, SEA, { r: 0.008 }); for (let i = 0; i < 5; i++) k.box(s * 0.135, 0.05 + i * 0.09, 0.014, 0.2, 0.045, 0.012, DEEP, { r: 0 }); }); k.box(s * 0.56, 0, 0.03, 0.3, 0.36, 0.44, WALL, { r: 0.03 }); k.puff(s * 0.36, 0.4, 0.05, 0.68, 0.055, 0.42, s < 0 ? SEA : C.milk, { e: 0.3, seg: 10, rows: 4 }); k.seat(s * 0.35, 0.06); }
    k.box(0, 0.345, 0.02, 1.66, 0.07, 0.52, WALL, { r: 0.026 }); k.box(0, 0.62, -0.24, 0.78, 0.045, 0.26, C.milk, { r: 0.012 });
    // Bougainvillea over one shoulder, down to the ground.
    for (const [x, y, z, r, c] of [[0.76, 1.38, -0.18, 0.13, ROSE], [0.6, 1.46, -0.2, 0.12, ROSEL], [0.44, 1.56, -0.22, 0.1, ROSE], [0.84, 1.22, -0.15, 0.12, ROSEL], [0.7, 1.24, -0.13, 0.09, ROSE], [0.89, 1.05, -0.17, 0.11, ROSE], [0.87, 0.88, -0.19, 0.09, ROSEL], [0.9, 0.74, -0.2, 0.07, ROSE], [0.56, 1.35, -0.13, 0.07, PALM], [0.78, 1.1, -0.1, 0.07, PALML], [0.3, 1.6, -0.24, 0.07, PALM]]) k.bead(x, y, z, [r, r * 0.86, r * 0.7], c); k.tube([[0.93, 0, -0.22], [0.96, 0.35, -0.22], [0.9, 0.7, -0.22]], 0.018, BARKD, { along: 5, seg: 4 });
    k.turn([[0.05, 0], [0.075, 0.1], [0.06, 0.1]], C.terra, -0.18, 0.665, -0.24, { seg: 8 }); for (let i = 0; i < 4; i++) k.leaf(-0.18, 0.75, -0.24, 0.13, 0.05, i * 1.57 + 0.4, 0.8, i % 2 ? PALM : PALML); tuft(k, -0.86, 0.02, 0.9); tuft(k, 0.95, -0.05, 1);
  };
  M.resort_bench_peacock = k => {
    // Two peacock chairs that could not be parted.
    k.turn([[0.3, 0.0], [0.27, 0.1], [0.255, 0.19], [0.27, 0.28], [0.31, 0.36]], null, 0, 0, 0.03, { seg: 18, s: [2.5, 1, 0.92], paint: weave(CANE, CANEL, 18, 11) }); k.ring(0, 0.365, 0.03, 0.312, 0.014, CANED, { seg: 18, tube: 3, s: [2.5, 1.5, 0.92] });
    for (const s of [-1, 1]) { const at = fan(k, s * 0.4, 0.66, -0.19, 0.76, 0.56, 12, 3); for (let i = 0; i < 5; i++) { const p = at((i - 2) * 0.6, 0.62); k.at(p[0], p[1], p[2] + 0.02, { rx: -0.2 }, () => { k.flat(circle(0.052, 8), 0, 0, 0, i % 2 ? C.coral : SEA); k.flat(circle(0.024, 6), 0, 0, 0.004, C.cream); }); } k.tube([[s * 0.8, 0.74, -0.2], [s * 0.84, 0.63, 0.06], [s * 0.72, 0.4, 0.27]], 0.022, CANED, { along: 7, seg: 4 }); k.puff(s * 0.36, 0.345, 0.05, 0.7, 0.1, 0.48, s < 0 ? SEA : AQUA, { e: 0.6, seg: 12, rows: 5 }); k.seat(s * 0.36, 0.08); }
    k.leaf(0, 0.84, -0.2, 0.17, 0.08, 0.3, 0.5, PALM); k.leaf(0, 0.84, -0.2, 0.17, 0.08, PI - 0.3, 0.5, PALML); k.at(0, 0.84, -0.17, { rx: 1.2 }, () => plumeria(k, 0, 0, 0, 0.1, { c: ROSEL }));
  };
  M.resort_bench_palm = k => {
    // A palm has grown where somebody wanted to sit, and holds its leaves over them.
    k.at(0, 0, 0.2, {}, () => { for (const s of [-1, 1]) { k.bead(s * 0.5, 0.17, 0, [0.15, 0.2, 0.19], s < 0 ? 0xd3c2ab : 0xe2d5c2); k.seat(s * 0.35, 0.03 + 0.2); } for (let i = 0; i < 3; i++) k.box((i - 1) * 0.03, 0.365, -0.15 + i * 0.155, 1.5 - (i % 2) * 0.08, 0.055, 0.145, [DRIFT, DRIFTD, 0xe2cba6][i], { r: 0.016 }); k.box(0.46, 0.42, 0.0, 0.2, 0.014, 0.42, SEA, { r: 0 }); k.box(0.46, 0.35, 0.235, 0.2, 0.08, 0.012, SEA, { r: 0 }); k.box(0.46, 0.35, 0.236, 0.2, 0.02, 0.014, C.milk, { r: 0 }); });
    const line = bend([-0.86, 0, -0.24], [0.0, 1.98, 0.0], [-0.72, 1.1, -0.42], 9); trunk(k, line, 0.1, 0.062); const q = line[9]; crown(k, q[0], q[1], q[2], 9, 0.84, 0.44, { turn: 0.2, rise: -0.06, n: 7 }); for (const [x, z] of [[0.08, 0.04], [-0.07, 0.05], [0.0, -0.08]]) k.ball(q[0] + x, q[1] - 0.07, q[2] + z, 0.068, 0.072, 0.068, BARKD, { seg: 7 });
    k.turn([[0.24, 0], [0.18, 0.05], [0, 0.07]], SAND, -0.84, 0, -0.27, { seg: 10 }); tuft(k, -0.7, -0.14, 1.04); tuft(k, -0.99, -0.2, 0.9); k.at(0.62, 0.03, 0.44, { rx: -PI / 2, rz: 0.4 }, () => starfish(k, 0, 0, -0.01, 0.075)); coconut(k, -0.55, 0.42, 0.14, 0.95);
  };
  M.resort_bench_canoe = k => {
    // A canoe with one side let down, so that one can sit in it ashore.
    const L = 1.14, half = s => 0.3 * (1 - abs(s) ** 2.4) ** 0.8, at = (u, v) => { const s = u * 2 - 1, b = half(s), up = 0.2 * abs(s) ** 3, front = 0.37 + up * 1.9, back = 0.74 + up * 0.55, low = 0.1 + 0.26 * abs(s) ** 3.4, t = v * 2 - 1; return [s * L, t < 0 ? low + (front - low) * abs(t) ** 1.9 : low + (back - low) * t ** 1.9, 0.02 + (t < 0 ? b * abs(t) ** 0.62 : -b * t ** 0.62)]; };
    k.sheet(16, 8, at, null, { dye: (u, v) => (v < 0.1 || v > 0.9 ? C.milk : abs(u - 0.5) > 0.39 ? C.sun : SEA) }); for (const v of [0, 1]) k.tube(Array.from({ length: 9 }, (_, i) => at(0.01 + i / 8 * 0.98, v)), 0.02, TEAK, { along: 14, seg: 4 });
    k.box(0, 0.35, 0.03, 1.4, 0.04, 0.34, DRIFT, { r: 0 }); for (const s of [-1, 1]) { k.puff(s * 0.37, 0.375, 0.03, 0.7, 0.065, 0.4, s < 0 ? C.coral : C.milk, { e: 0.35, seg: 10, rows: 4 }); k.seat(s * 0.36, 0.06); k.at(s * 0.62, 0, 0.02, {}, () => { for (const b of [-1, 1]) k.rod([0, 0, b * 0.28], [0, 0.3, -b * 0.16], 0.03, TEAK, { seg: 5 }); }); }
    // Waves painted along its side, and the paddle behind.
    k.at(-0.2, 0.5, -0.3, { rz: -1.2, rx: -0.08 }, () => { k.rod([0, -0.62, 0], [0, 0.5, 0], 0.018, DRIFT, { seg: 5 }); k.ball(0, 0.68, 0, 0.085, 0.2, 0.018, C.coral, { seg: 8 }); k.rod([-0.06, -0.62, 0], [0.06, -0.62, 0], 0.018, DRIFT, { seg: 5 }); });
    for (const s of [-1, 1]) k.at(s * 0.93, 0.47, 0.17, { ry: s * 0.62, rx: PI / 2 - 0.2 }, () => plumeria(k, 0, 0, 0, 0.07, { c: C.milk, eye: C.coral }));
  };
  M.resort_bench_sail = k => {
    // A bed out of doors under a stretched sail.
    k.box(0, 0.1, 0.05, 1.84, 0.16, 0.9, DRIFT, { r: 0.02 }); for (let i = 0; i < 4; i++) k.box((i - 1.5) * 0.46, 0.13, 0.502, 0.42, 0.1, 0.012, DRIFTD, { r: 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(a * 0.84, 0, 0.05 + b * 0.37, 0.09, 0.12, 0.09, TEAK, { r: 0 }); k.rod([a * 0.9, 0.1, 0.05 + b * 0.42], [a * 0.95, b < 0 ? 1.96 : 1.78, 0.05 + b * 0.5], 0.028, TEAK, { seg: 6 }); k.bead(a * 0.95, b < 0 ? 1.98 : 1.8, 0.05 + b * 0.5, 0.04, C.coral); }
    k.puff(0, 0.25, 0.05, 1.78, 0.18, 0.88, C.milk, { e: 0.3, seg: 14, rows: 5 }); for (const s of [-1, 1]) k.box(s * 0.55, 0.412, 0.06, 0.16, 0.02, 0.84, SEA, { r: 0 }); for (const s of [-1, 1]) { k.rod([s * 0.79, 0.49, -0.28], [s * 0.79, 0.49, 0.34], 0.085, SEA, { seg: 9 }); k.seat(s * 0.35, 0.18); }
    for (const [x, c, t] of [[-0.48, C.coral, 0.15], [0, C.sun, -0.1], [0.48, AQUA, -0.15]]) k.puff(x, 0.42, -0.27, 0.42, 0.34, 0.15, c, { e: 0.5, rx: -0.2, ry: t, seg: 10, rows: 5 });
    const sail = (u, v) => { const x = (u - 0.5) * 2, z = (v - 0.5) * 2, pull = 1 - 0.16 * (1 - z * z); return [x * 0.95 * pull, 1.96 - v * 0.18 - 0.17 * (1 - x * x) * (1 - 0.4 * z * z) + 0.0, 0.05 + z * 0.5 * (1 - 0.14 * (1 - x * x))]; }; for (const [a, b, c] of [[0, 0.16, C.coral], [0.16, 0.84, FOAM], [0.84, 1, C.coral]]) k.sheet(b - a > 0.5 ? 6 : 2, 5, (u, v) => sail(a + (b - a) * u, v), c);
    tuft(k, -0.96, 0.4, 0.9); tuft(k, 0.97, -0.3, 1); k.at(0.3, 0.03, 0.6, { rx: -PI / 2, rz: 0.5 }, () => starfish(k, 0, 0, -0.01, 0.06));
  };
  M.resort_bench_shell = k => {
    // A giant clam, wide awake: its lower half is the seat, the upper the back.
    const OUTER = 0xf3dfc6, INNER = 0xfbd3cc, lip = 0xfff3e6, frill = a => cos(a * 5); const low = (u, v) => { const a = u * TAU, r = 0.44 + 0.52 * v ** 0.6 + 0.05 * frill(a) * v, back = cos(a) < 0 ? 0.86 : 1; return [sin(a) * r * 0.86, 0.01 + v ** 1.5 * 0.4 + 0.03 * frill(a) * v * v, cos(a) * r * 0.47 * back]; };
    k.sheet(25, 3, low, null, { dye: (u, v) => (v > 0.9 ? lip : Math.round(u * 25) % 5 < 2 ? 0xfbeedb : OUTER) });
    const up = d => (u, v) => { const a = (u - 0.5) * 2.6, r = (0.16 + 0.68 * v) * (1 + 0.085 * cos(a * 5.5) * v) + d; return [sin(a) * r * 1.02, 0.3 + cos(a) * r * 0.98 + 0.05, -0.2 - 0.26 * v * cos(a * 0.6) - 0.05 * cos(a * 5.5) * v + 0.28 * v * v * (1 - cos(a)) * 0.8 - d]; };
    k.sheet(22, 4, up(0), null, { dye: (u, v) => (v > 0.9 ? lip : Math.round(u * 22) % 2 ? INNER : C.pink) }); k.sheet(22, 2, up(0.03), null, { dye: () => OUTER });
    k.puff(0, 0.25, 0.03, 1.36, 0.18, 0.62, AQUA, { e: 0.8, seg: 16, rows: 5 }); for (const s of [-1, 1]) { k.ball(s * 0.66, 0.49, -0.02, 0.095, 0.095, 0.095, C.milk, { seg: 9 }); k.bead(s * 0.66 - 0.025, 0.53, 0.07, [0.024, 0.018, 0.01], C.white); k.seat(s * 0.34, 0.1); }
    k.at(0.74, 0.03, 0.4, { rx: -PI / 2, rz: 0.2 }, () => starfish(k, 0, 0, -0.01, 0.07)); tuft(k, -0.8, 0.28, 0.9);
  };

  M.resort_sunbed = k => {
    k.at(0.44, 0, 0.17, {}, () => {
      for (const s of [-1, 1]) { k.box(s * 0.33, 0.24, 0, 0.06, 0.08, 1.78, DRIFT, { r: 0.016 }); for (const z of [-0.74, 0.76]) k.rod([s * 0.33, 0, z], [s * 0.33, 0.26, z], 0.032, DRIFTD, { seg: 6 }); } k.box(0, 0.27, 0.88, 0.72, 0.05, 0.05, DRIFT, { r: 0 });
      // The mattress, its head raised; stripes across it.
      k.box(0, 0.3, 0.24, 0.66, 0.125, 1.28, C.milk, { r: 0.04 }); for (let i = 0; i < 4; i++) k.box(0, 0.305, -0.16 + i * 0.3, 0.668, 0.124, 0.13, SEA, { r: 0.03 }); k.at(0, 0.31, -0.38, { rx: 0.85 }, () => { k.box(0, 0, -0.3, 0.66, 0.12, 0.64, C.milk, { r: 0.04 }); for (let i = 0; i < 2; i++) k.box(0, 0.004, -0.14 - i * 0.28, 0.668, 0.12, 0.13, SEA, { r: 0.03 }); k.puff(0, 0.1, -0.44, 0.44, 0.11, 0.24, C.coral, { e: 0.5, seg: 10, rows: 5 }); }); k.seat(0.44, 0.72);
    });
    k.at(-0.1, 0, -0.34, {}, () => { k.turn([[0.2, 0], [0.19, 0.04], [0.05, 0.08]], DRIFTD, 0, 0, 0, { seg: 10 }); k.rod([0, 0.03, 0], [0, 2.1, 0], 0.028, BARK, { seg: 6 }); thatch(k, 0, 0, [[0.48, 1.94, 0.8, 1.74], [0.22, 2.1, 0.58, 1.9], [0.01, 2.22, 0.32, 2.05]], 11); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6; k.rod([0, 1.6, 0], [sin(a) * 0.5, 1.88, cos(a) * 0.5], 0.014, BARK, { seg: 4 }); } });
    k.at(-0.26, 0, 0.36, {}, () => { k.turn([[0.12, 0], [0.09, 0.14], [0.13, 0.3]], CANE, 0, 0, 0, { seg: 9 }); k.disc(0, 0.3, 0, 0.17, 0.025, DRIFT, { seg: 12 }); coconut(k, 0.02, 0.325, 0.01, 1.15, C.coral); });
  };
  M.resort_hammock = k => {
    for (const s of [-1, 1]) { const line = bend([s * 1.12, 0, -0.02], [s * 0.78, 1.78, -0.05], [s * 1.3, 0.95, -0.02], 7); trunk(k, line, 0.088, 0.056); const q = line[7]; crown(k, q[0], q[1], q[2], 8, 0.58, 0.32, { turn: s * 0.4 + 0.2, n: 5 }); for (const [x, z] of [[0.06, 0.04], [-0.05, 0.055]]) k.ball(q[0] + x, q[1] - 0.06, q[2] + z, 0.052, 0.056, 0.052, BARKD, { seg: 6 }); tuft(k, s * 1.14, 0.06, 1.04, 4); }
    // The cloth hangs from rope wound round either trunk.
    for (const s of [-1, 1]) { k.ring(s * 1.155, 0.92, -0.03, 0.085, 0.018, C.cream, { seg: 9, tube: 4, rz: s * 0.08 }); for (const z of [-0.2, 0, 0.2]) k.rod([s * 1.08, 0.91, -0.02], [s * 0.84, 0.8, z], 0.0075, C.cream, { seg: 3 }); k.rod([s * 0.84, 0.8, -0.24], [s * 0.84, 0.8, 0.24], 0.016, TEAK, { seg: 5 }); }
    const dye = [SEA, FOAM, C.coral, FOAM, C.sun, FOAM]; for (let i = 0; i < 12; i++) k.sheet(1, 3, (u, v) => { const x = ((i + u) / 12 * 2 - 1), z = v * 2 - 1; return [x * 0.84, 0.4 + 0.4 * abs(x) ** 2.2 + z * z * 0.06 * (1 - x * x), z * (0.38 - 0.13 * x * x)]; }, dye[i % 6]);
    k.puff(-0.52, 0.5, 0, 0.3, 0.12, 0.38, C.coral, { rz: -0.5, seg: 10, rows: 4 }); k.seat(0.12, 0.03);
  };
  M.resort_pool = k => {
    // As large as it has to be for getting one's feet wet.
    const line = (q, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [cos(a) * 0.78 * q, sin(a) * (0.5 * q) + 0.13 * cos(a * 2) * q]; }); k.flat(line(0.98), 0, 0.085, 0, DEEP, { rx: -PI / 2 }); k.flat(line(0.9), 0, 0.09, 0, SEA, { rx: -PI / 2 }); k.flat(line(0.62), 0.03, 0.094, 0.0, 0x86d3d8, { rx: -PI / 2 });
    for (const [x, z, w] of [[0.3, 0.1, 0.1], [-0.42, -0.16, 0.08], [0.05, -0.28, 0.07]]) k.flat([[-w, 0], [0, -0.011], [w, 0], [0, 0.011]], x, 0.099, z, FOAM, { rx: -PI / 2 }); const L = line(1.04, 24); L.forEach(([x, y], i) => { const [a, b] = L[(i + 1) % 24], t = Math.atan2(b - y, a - x); k.box((x + a) / 2, 0, -(y + b) / 2, Math.hypot(a - x, b - y) * 1.1, 0.14, 0.13, i % 2 ? C.milk : AQUA, { r: 0, ry: t }); });
    // A flamingo to float in, a ball, the steps.
    k.at(-0.28, 0.13, 0.06, { ry: 0.5 }, () => { k.ring(0, 0.02, 0, 0.17, 0.066, ROSEL, { seg: 12, tube: 6 }); k.tube([[0, 0.05, 0.19], [0, 0.18, 0.25], [0, 0.3, 0.2], [0, 0.37, 0.24], [0, 0.34, 0.31]], 0.033, ROSE, { along: 9, seg: 6 }); k.bead(0, 0.345, 0.3, [0.05, 0.046, 0.056], ROSE); k.leaf(0, 0.335, 0.335, 0.09, 0.045, -PI / 2, -0.55, C.milk); k.leaf(0, 0.305, 0.385, 0.045, 0.035, -PI / 2, -1, C.ink); for (const s of [-1, 1]) { k.bead(s * 0.043, 0.36, 0.315, [0.007, 0.011, 0.01], C.ink); k.leaf(s * 0.14, 0.07, 0.02, 0.2, 0.1, PI / 2, 0.45, ROSE); } });
    k.ball(0.42, 0.2, -0.12, 0.115, 0.115, 0.115, null, { seg: 12, rz: 0.4, paint: (x, y, z) => [C.coral, C.milk, C.sun, C.milk, SEA, C.milk][((Math.round(Math.atan2(z, x) / TAU * 6) % 6) + 6) % 6] }); for (const s of [-1, 1]) k.tube([[0.66 + s * 0.02, 0.06, 0.16 + s * 0.11], [0.7 + s * 0.02, 0.4, 0.2 + s * 0.11], [0.82 + s * 0.02, 0.42, 0.25 + s * 0.11], [0.9 + s * 0.02, 0.0, 0.29 + s * 0.11]], 0.017, C.gold, { along: 9, seg: 4 }); for (const y of [0.15, 0.27]) k.rod([0.69, y, 0.07], [0.69, y, 0.31], 0.014, C.gold, { seg: 4 });
    tuft(k, -0.82, 0.3, 1); tuft(k, 0.35, -0.5, 1);
  };
  M.resort_hut = k => {
    // A bar under a roof of palm leaves, with two stools before it.
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.66, 0, -0.12 + b * 0.3], [a * 0.66, 1.7, -0.12 + b * 0.3], 0.036, CANE, { seg: 6 }); for (let i = 0; i < 9; i++) k.rod([(i - 4) * 0.15, 0.0, 0.14], [(i - 4) * 0.15, 0.84, 0.14], 0.072, i % 2 ? CANEL : CANE, { seg: 6, open: true }); for (const y of [0.2, 0.64]) k.box(0, y, 0.212, 1.36, 0.045, 0.02, CANED, { r: 0 });
    k.box(0, 0.84, 0.13, 1.5, 0.05, 0.36, TEAK, { r: 0 }); k.box(0, 1.18, -0.42, 1.3, 0.03, 0.14, TEAK, { r: 0 }); for (const [x, h, c] of [[-0.42, 0.19, SEA], [-0.28, 0.16, C.coral], [0.3, 0.17, PALML], [0.43, 0.2, C.sun]]) { k.disc(x, 1.21, -0.42, 0.045, h * 0.66, c, { seg: 5 }); k.rod([x, 1.21 + h * 0.66, -0.42], [x, 1.21 + h, -0.42], 0.018, c, { seg: 4 }); }
    thatch(k, 0, -0.1, [[0.62, 1.84, 0.98, 1.6], [0.3, 2.02, 0.72, 1.78], [0.01, 2.2, 0.42, 1.96]], 10, 0.95, 0.66); k.rod([0, 1.62, 0.25], [0, 1.46, 0.25], 0.006, CANED, { seg: 3 }); k.ball(0, 1.38, 0.25, 0.075, 0.085, 0.075, 0xfff0c4, { seg: 7 }); k.disc(0, 1.455, 0.25, 0.045, 0.02, CANED, { seg: 7 });
    coconut(k, -0.36, 0.89, 0.16, 1.2); pineapple(k, 0.44, 0.89, 0.12, 1.15); k.box(0, 0.45, 0.218, 0.7, 0.15, 0.015, SEA, { r: 0 }); k.at(0, 0.525, 0.232, { rx: PI / 2 }, () => { plumeria(k, 0, 0, 0, 0.075); for (const s of [-1, 1]) k.leaf(s * 0.07, 0, 0, 0.124, 0.075, s > 0 ? 0 : PI, 0, PALML); });
    for (const s of [-1, 1]) k.at(s * 0.36, 0, 0.5, {}, () => { k.disc(0, 0.36, 0, 0.17, 0.06, s < 0 ? C.coral : C.sun, { seg: 10, top: 0.155 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI; k.rod([sin(a) * 0.15, 0, cos(a) * 0.15], [sin(a) * 0.08, 0.37, cos(a) * 0.08], 0.02, CANED, { seg: 4 }); } k.seat(s * 0.36, 0.5); });
  };
  M.resort_boards = k => {
    for (const s of [-1, 1]) { k.rod([s * 0.68, 0, 0.16], [s * 0.66, 1.06, -0.12], 0.03, DRIFTD, { seg: 6 }); k.rod([s * 0.68, 0, -0.24], [s * 0.66, 1.0, -0.1], 0.026, DRIFTD, { seg: 6 }); k.bead(s * 0.66, 1.08, -0.125, 0.042, C.coral); } k.rod([-0.74, 0.92, -0.075], [0.74, 0.92, -0.075], 0.026, DRIFT, { seg: 6 }); k.box(0, 0.05, 0.13, 1.44, 0.05, 0.14, DRIFT, { r: 0.012 });
    for (const [x, w, h, c, band, o, t] of [[-0.45, 0.36, 1.42, SEA, [[-0.5, -0.28, C.milk], [0.24, 0.3, C.milk]], { flower: C.milk, at: 0.05 }, 0.03], [-0.03, 0.4, 1.62, C.cream, [[-0.34, -0.26, C.coral], [-0.24, -0.2, C.sun], [0.22, 0.27, C.sun], [0.29, 0.38, C.coral]], { rib: TEAK, flower: ROSEL, at: 0.02 }, -0.02], [0.4, 0.35, 1.3, C.coral, [[-0.5, -0.3, C.milk], [0.3, 0.5, C.milk]], { flower: C.sun, at: 0.06 }, -0.05]]) k.at(x, 0.1 + h / 2 * 0.985, 0.045, { rx: -0.13, rz: t }, () => surfboard(k, w, h, 0.045, c, band, o));
    k.turn([[0.1, 0], [0.13, 0.17], [0.11, 0.17]], CANE, 0.6, 0, 0.33, { seg: 9 }); k.bead(0.58, 0.18, 0.33, [0.085, 0.06, 0.07], C.milk); k.bead(0.66, 0.17, 0.35, [0.06, 0.06, 0.06], C.sun); tuft(k, -0.66, 0.24, 1.04); tuft(k, 0.1, 0.24, 0.8); k.at(-0.28, 0.03, 0.3, { rx: -PI / 2, rz: 0.7 }, () => starfish(k, 0, 0, -0.01, 0.07, C.sun));
  };
  const TORCHES = [[-0.22, 0.02, 1.14], [0.04, -0.06, 1.42], [0.25, 0.06, 0.92]];
  M.resort_torch = k => {
    mound(k, 0.4, 0.06, 0.62); for (const [x, z, h] of TORCHES) {
      k.rod([x, 0.02, z], [x, h - 0.2, z], 0.026, CANE, { seg: 6 }); for (const t of [0.3, 0.62]) k.ring(x, h * t, z, 0.03, 0.01, CANED, { seg: 6, tube: 3 }); k.turn([[0.03, 0], [0.05, 0.05], [0.07, 0.15], [0.075, 0.17], [0.055, 0.165], [0, 0.15]], null, x, h - 0.22, z, { seg: 9, paint: (a, y, b) => (y > 0.14 ? CANED : weave(CANEL, CANED, 9, 20)(a, y, b)) });
      k.at(x, h, z, { ry: x * 9 }, () => { k.bead(0, 0.03, 0, [0.052, 0.1, 0.052], FLAME); k.bead(0.018, 0.005, 0.02, [0.036, 0.062, 0.036], C.sun); k.leaf(0, 0.07, 0, 0.12, 0.05, 0.4, 1.35, FLAME); });
    }
    for (const [x, z, r, i] of [[-0.3, 0.14, 0.06, 0], [-0.02, 0.17, 0.05, 1], [0.15, 0.16, 0.04, 2], [0.33, -0.05, 0.055, 1]]) k.bead(x, 0.03, z, [r, r * 0.66, r * 0.8], [0xd3c2ab, 0xe2d5c2, 0xc2ae95][i]); k.at(-0.12, 0.05, 0.15, { rx: 0.3 }, () => plumeria(k, 0, 0.02, 0, 0.065, { c: ROSEL })); tuft(k, -0.1, -0.15, 1.04, 4); tuft(k, 0.3, 0.14, 0.9);
  };
  M.resort_fountain = k => {
    // A wave that never breaks.
    k.turn([[0.46, 0], [0.55, 0.04], [0.56, 0.17], [0.53, 0.21], [0.48, 0.2], [0.46, 0.13]], null, 0, 0, 0, { seg: 20, paint: (x, y) => (y > 0.1 && y < 0.19 ? AQUA : C.cream) }); k.flat(circle(0.475, 20), 0, 0.145, 0, SEA, { rx: -PI / 2 }); k.flat(circle(0.34, 16), 0, 0.15, 0, 0x86d3d8, { rx: -PI / 2 });
    const wave = [[-0.42, 0], [0.34, 0], [0.24, 0.1], [0.13, 0.25], [0.1, 0.4], [0.15, 0.52], [0.25, 0.57], [0.33, 0.53], [0.35, 0.45], [0.31, 0.4], [0.37, 0.41], [0.42, 0.5], [0.39, 0.62], [0.28, 0.71], [0.12, 0.72], [-0.05, 0.63], [-0.2, 0.44], [-0.31, 0.2]]; const small = (s, x, z, c, d, t = 0) => k.at(x, 0.13, z, { ry: t, s: [s, s, 1] }, () => k.flat(wave, 0, 0, -d / 2, c, { deep: d }));
    small(1.06, 0, -0.02, DEEP, 0.16); small(0.88, 0.03, -0.02, SEA, 0.26); small(0.6, -0.14, 0.15, AQUA, 0.14, -0.15); for (const [x, y, r] of [[0.42, 0.56, 0.05], [0.44, 0.66, 0.06], [0.36, 0.78, 0.07], [0.25, 0.87, 0.066], [0.11, 0.9, 0.06], [-0.03, 0.84, 0.05]]) k.bead(x, y, -0.02, [r, r, 0.13], FOAM); for (const [x, y, r] of [[0.1, 0.43, 0.034], [0.07, 0.52, 0.042], [-0.01, 0.565, 0.038]]) k.bead(x, y, 0.15, [r, r, 0.08], FOAM);
    // A fish has jumped; drops, shells on the rim.
    k.at(-0.25, 0.86, 0.02, { rz: 0.65 }, () => { k.bead(0, 0, 0, [0.115, 0.07, 0.048], C.coral); k.flat([[-0.09, 0], [-0.18, 0.065], [-0.155, 0], [-0.18, -0.065]], 0, 0, -0.01, C.sun, { deep: 0.02 }); k.leaf(0, 0.06, 0, 0.08, 0.04, PI, 0.5, C.sun); for (const s of [-1, 1]) k.bead(0.065, 0.016, s * 0.038, [0.013, 0.015, 0.008], C.ink); }); for (const [x, y, z] of [[-0.38, 0.7, 0.05], [-0.33, 0.6, -0.02], [-0.1, 0.99, 0.02], [0.5, 0.42, 0.06]]) k.bead(x, y, z, [0.018, 0.026, 0.018], FOAM);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; k.bead(sin(a) * 0.515, 0.215, cos(a) * 0.515, [0.05, 0.026, 0.04], i % 3 ? (i % 3 === 1 ? C.pink : C.milk) : C.coral, { ry: a }); } tuft(k, -0.56, 0.2, 1); tuft(k, 0.5, 0.33, 0.9);
  };
  M.resort_castle = k => {
    mound(k, 0.5, 0.07, 0.86); const S2 = 0xefd29c, tower = (x, z, r, h, roof) => { k.disc(x, 0.04, z, r * 1.12, h, roof ? S2 : SANDD, { top: r, seg: 9 }); if (roof) { k.turn([[r * 1.35, 0], [r * 0.5, h * 0.3], [0, h * 0.5]], SANDD, x, 0.04 + h, z, { seg: 9 }); } else for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.box(x + sin(a) * r * 0.82, 0.04 + h, z + cos(a) * r * 0.82, r * 0.5, 0.045, r * 0.36, S2, { r: 0, ry: a }); } };
    k.box(0, 0.04, -0.04, 0.46, 0.2, 0.34, S2, { r: 0.02 }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.box((i * 2 - 1) * 0.07 * 1, 0.24, -0.04 + s * 0.15, 0.06, 0.04, 0.05, SANDD, { r: 0 }); tower(-0.23, 0.13, 0.085, 0.27); tower(0.23, 0.13, 0.085, 0.27); tower(-0.22, -0.2, 0.08, 0.34, 1); tower(0.22, -0.2, 0.08, 0.3, 1); tower(0, -0.06, 0.12, 0.4, 1);
    k.flat([[-0.05, 0], [0.05, 0], [0.05, 0.08], ...Array.from({ length: 5 }, (_, i) => [cos(i / 4 * PI) * 0.05, 0.08 + sin(i / 4 * PI) * 0.05])], 0, 0.05, 0.1345, TEAKD); for (const [x, y] of [[-0.12, 0.17], [0.12, 0.17]]) k.bead(x, y, 0.132, [0.026, 0.022, 0.012], C.pink); k.at(0, 0.36, 0.062, {}, () => starfish(k, 0, 0, 0, 0.055)); for (const [x, y, z, c] of [[0, 0.63, -0.06, C.coral], [-0.22, 0.54, -0.2, SEA], [0.22, 0.48, -0.2, C.sun]]) { k.rod([x, y, z], [x, y + 0.13, z], 0.006, TEAK, { seg: 3 }); k.flat([[0, 0.06], [0.1, 0.095], [0, 0.13]], x, y, z - 0.004, c, { deep: 0.008 }); }
    k.at(0.42, 0.0, 0.3, { rz: -0.12 }, () => { k.turn([[0.06, 0], [0.085, 0.13], [0.07, 0.13], [0, 0.11]], null, 0, 0, 0, { seg: 10, paint: (x, y) => (y > 0.105 && y < 0.12 ? SAND : C.coral) }); k.tube([[-0.082, 0.125, 0], [-0.05, 0.2, 0.02], [0.05, 0.2, 0.02], [0.082, 0.125, 0]], 0.007, C.milk, { along: 6, seg: 3 }); }); k.at(-0.4, 0.05, 0.28, { rz: 0.35, rx: 0.1 }, () => { k.rod([0, 0.06, 0], [0, 0.25, 0], 0.011, SEA, { seg: 5 }); k.rod([-0.035, 0.25, 0], [0.035, 0.25, 0], 0.012, SEA, { seg: 5 }); k.flat([[-0.04, -0.03], [0, -0.06], [0.04, -0.03], [0.04, 0.07], [-0.04, 0.07]], 0, 0, -0.006, SEA, { deep: 0.012 }); });
    k.at(0.2, 0.045, 0.36, { ry: 0.3 }, () => { k.bead(0, 0.022, 0, [0.05, 0.032, 0.038], C.coral); for (const s of [-1, 1]) { k.bead(s * 0.024, 0.062, 0.02, 0.0148, C.ink); k.bead(s * 0.068, 0.03, 0.022, [0.024, 0.018, 0.02], C.coral); } });
  };
  M.resort_shower = k => {
    k.box(0, 0, 0.06, 0.94, 0.045, 0.78, TEAKD, { r: 0 }); for (let i = 0; i < 6; i++) k.box(0, 0.045, -0.25 + i * 0.125, 0.96, 0.03, 0.105, i % 2 ? DRIFT : 0xe2cba6, { r: 0 }); for (let i = 0; i < 9; i++) k.rod([(i - 4) * 0.105, 0.04, -0.33], [(i - 4) * 0.105, 1.5 + 0.1 * sin(i * 1.3), -0.33], 0.05, [CANE, CANEL, 0xd9a660][i % 3], { seg: 6 }); for (const y of [0.42, 1.18]) k.box(0, y, -0.275, 0.98, 0.05, 0.02, CANED, { r: 0 });
    k.tube([[0.06, 0.1, -0.25], [0.06, 1.0, -0.25], [0.06, 1.72, -0.25], [0.06, 1.88, -0.16], [0.06, 1.88, 0.06]], 0.02, C.gold, { along: 12, seg: 5 }); k.turn([[0, 0.05], [0.02, 0.05], [0.12, 0.01], [0.12, -0.005], [0, -0.008]].reverse(), C.gold, 0.06, 1.83, 0.08, { seg: 12 }); k.turn([[0.045, 0], [0.045, 0.02]], C.coral, 0.06, 0.95, -0.235, { rx: PI / 2, seg: 8 }); k.bead(0.06, 0.95, -0.21, [0.05, 0.05, 0.022], C.coral);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.03 + (i % 4) * 0.022, y = 1.72 - i * 0.115; k.leaf(0.06 + sin(a) * r, y, 0.08 + cos(a) * r, 0.075, 0.03, a, -PI / 2, i % 2 ? AQUA : SEA); }
    // A towel over the cane, somebody's sandals, a plant that gets what is left over.
    k.box(-0.3, 1.02, -0.27, 0.27, 0.5, 0.03, C.milk, { r: 0 }); for (const y of [1.08, 1.2, 1.32, 1.44]) k.box(-0.3, y, -0.268, 0.272, 0.05, 0.032, SEA, { r: 0 }); for (const s of [-1, 1]) k.at(0.32 + s * 0.05, 0.085, 0.28, { ry: -0.2 }, () => { k.ball(0, 0, 0, 0.036, 0.012, 0.08, C.sun, { seg: 7 }); for (const q of [-1, 1]) k.rod([q * 0.027, 0.008, -0.005], [0, 0.026, 0.04], 0.007, C.coral, { seg: 3 }); });
    k.turn([[0.085, 0], [0.11, 0.15], [0.09, 0.15]], SEA, -0.33, 0.075, 0.24, { seg: 9 }); for (let i = 0; i < 5; i++) frond(k, -0.33, 0.21, 0.24, 0.34, 0.16, i * 1.26 + 0.3, 1.15, 1.3, i % 2 ? PALM : PALMD, PALML, 5); tuft(k, 0.5, 0.32, 1);
  };
  M.resort_cocopalm = k => {
    k.turn([[0.42, 0], [0.38, 0.04], [0.2, 0.08], [0, 0.085]], SAND, -0.06, 0, 0, { seg: 14 }); const line = bend([-0.24, 0.03, 0], [0.04, 1.95, 0], [-0.4, 1.2, 0.05], 10), q = line[10]; trunk(k, line, 0.1, 0.06, 7); crown(k, q[0], q[1], q[2], 10, 0.74, 0.4, { n: 7, rise: 0.06 }); frond(k, q[0], q[1], q[2], 0.5, 0.2, 2.2, 1.5, 0.8, PALML, 0xc4e28c, 6);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.3; k.ball(q[0] + sin(a) * 0.085, q[1] - 0.075, q[2] + cos(a) * 0.085, 0.07, 0.075, 0.07, i % 2 ? BARKD : 0x8fae58, { seg: 6 }); }
    // One has fallen and is thinking of growing; a crab considers it.
    k.ball(0.26, 0.1, 0.16, 0.085, 0.075, 0.078, BARKD, { seg: 9 }); k.leaf(0.26, 0.16, 0.16, 0.17, 0.05, 0.6, 1.1, PALML); k.leaf(0.26, 0.16, 0.16, 0.14, 0.045, 2.9, 0.9, PALM); k.at(-0.12, 0.075, 0.26, { ry: -0.2 }, () => { k.bead(0, 0.03, 0, [0.065, 0.042, 0.048], C.coral); for (const s of [-1, 1]) { k.bead(s * 0.027, 0.085, 0.025, [0.015, 0.018, 0.013], C.ink); k.bead(s * 0.088, 0.04, 0.03, [0.032, 0.024, 0.026], C.coral); for (const z of [-0.02, 0.015]) k.rod([s * 0.05, 0.02, z], [s * 0.095, 0.0, z - 0.015], 0.0075, C.coral, { seg: 3 }); } });
    tuft(k, -0.32, 0.06, 1.04, 4); tuft(k, 0.22, -0.2, 1.04, 4); k.at(-0.27, 0.07, 0.14, { rx: 0.5 }, () => plumeria(k, 0, 0.03, 0, 0.07, { c: ROSEL }));
  };

  // ==================== round the yard, and into it ====================
  // Canes of bamboo of all heights, bound to two rails with cord.
  FENCES.fence_bamboo = (THREE, o, line) => {
    const TONE = [CANE, CANEL, 0xd6a45c, 0xb9c77a]; let n = 0; walk(line, front => (front ? 0.14 : 0.21), (x, z, turn, w, end, front) => { const h = end ? 0.44 : 0.33 + 0.075 * Math.sin(n * 1.9) + 0.03 * Math.cos(n * 0.7); o.cyl(x, h / 2, z, w * 0.43, w * 0.43, h, TONE[(n * 3 + (n >> 2)) % 4], { seg: front ? 6 : 5, ry: turn }); n++; });
    for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i]; for (const y of [0.11, 0.255]) for (const e of i === 1 || i === line.length - 1 ? [1] : [1, -1]) o.box((a + c) / 2 + Math.sin(Math.atan2(d - b, c - a)) * 0.055 * e, y, OUT - (b + d) / 2 + Math.cos(Math.atan2(d - b, c - a)) * 0.055 * e, Math.hypot(c - a, d - b), 0.03, 0.022, y > 0.2 ? SEA : C.cream, { ry: Math.atan2(d - b, c - a) }); }
  };
  // A low white wall whose top runs in waves, with the sea along it.
  FENCES.fence_wave = (THREE, o, line) => {
    let n = 0; walk(line, front => (front ? 0.5 : 0.72), (x, z, turn, w, end, front) => {
      const m = front ? 6 : 4, top = Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return [(t - 0.5) * (w + 0.012), 0.285 + 0.085 * Math.cos(t * TAU)]; }), plate = (pts, d, y, c) => { const p = new THREE.Shape(); pts.forEach(([a, b], i) => p[i ? 'lineTo' : 'moveTo'](a, b)); p.closePath(); o.add(new THREE.ExtrudeGeometry(p, { depth: d, bevelEnabled: false }).translate(0, y, -d / 2), c, x, 0, z, { ry: turn }); };
      plate([[-w / 2 - 0.006, 0], [w / 2 + 0.006, 0], ...top.slice().reverse()], 0.13, 0, WALL); plate([...top, ...top.slice().reverse().map(([a, b]) => [a, b + 0.045])], 0.17, 0, n % 2 ? SEA : 0x57b7c6);
      if (front) { const q = s => [x + Math.sin(turn) * s, z + Math.cos(turn) * s], [a, b] = q(0.069); o.add(new THREE.CircleGeometry(0.062, 8), n % 2 ? C.sun : C.coral, a, 0.12, b, { ry: turn }); const [e, f] = q(0.072); o.add(new THREE.CircleGeometry(0.03, 6), C.milk, e, 0.12, f, { ry: turn }); } n++;
    });
  };
  // Scallops, as one finds them on the sand, large enough to step on.
  STEPS.steps_shell = (THREE, o, a, b, r) => along(a, b, 0.54, (d, n) => {
    const x = n % 2 ? 0.08 : -0.08, turn = (n % 2 ? -0.22 : 0.22) + (r() - 0.5) * 0.2, [c, light] = [[0xffc9bd, 0xffe3da], [0xf8e6c8, 0xfff6e4], [0xbfe6e4, 0xe2f6f4]][n % 3], p = new THREE.Shape(), R = 0.245, pts = [[-0.055, -0.2], [0.055, -0.2], [0.05, -0.15]]; for (let i = 0; i <= 20; i++) { const t = -1.15 + i / 20 * 2.3, q = R * (1.06 + 0.075 * Math.cos((t + 1.15) / 2.3 * 7 * TAU + PI)); pts.push([Math.sin(t) * q, Math.cos(t) * q - 0.02]); } pts.push([-0.05, -0.15]);
    pts.splice(3, 21, ...pts.slice(3, 24).reverse()); pts.forEach(([u, v], i) => p[i ? 'lineTo' : 'moveTo'](u, v)); p.closePath(); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.036, bevelEnabled: false }).rotateX(-PI / 2), c, x, 0.002, OUT - d, { ry: turn });
    for (let i = 0; i < 7; i++) { const t = -1.15 + (i + 0.5) / 7 * 2.3, g = new THREE.BufferGeometry(), e = (q, s) => [Math.sin(t + s) * q, 0, -Math.cos(t + s) * q + 0.02]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.13, ...e(R * 1.02, 0.1), ...e(R * 1.02, -0.1)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2]); o.add(g, light, x, 0.041, OUT - d, { ry: turn }); }
  });
  // A path of small painted tiles; the sea runs up it in waves.
  STEPS.steps_mosaic = (THREE, o, a, b, r) => {
    const W = 0.8, N = 6, w = W / N, TONE = [0x4fa9c4, 0x6fc4cc, 0xa3dfe0, 0xfffaf0, 0xfff3dc, 0xffd98c]; o.box(0, 0.014, OUT - (a + b) / 2, W + 0.07, 0.028, b - a, 0xf3e4c8);
    along(a, b, w, (d, n) => { for (let i = 0; i < N; i++) { const wave = Math.sin(n * 0.62 + i * 0.5) * 1.5 + 1.9 + (r() - 0.5) * 0.7, c = TONE[Math.max(0, Math.min(5, Math.round(wave + (r() > 0.94 ? 1 : 0))))]; o.add(new THREE.PlaneGeometry(w * (0.84 + r() * 0.06), w * (0.84 + r() * 0.06)).rotateX(-PI / 2), c, (i - (N - 1) / 2) * w, 0.0305, OUT - d, { ry: (r() - 0.5) * 0.12 }); } });
    for (const q of [-1, 1]) along(a, b, 0.2, (d, n) => o.add(lump(THREE), n % 3 ? 0xfff6e6 : 0xf6cfc0, q * (W / 2 + 0.03), 0.02, OUT - d, { scale: [0.034, 0.024, 0.06] }));
  };

  // A strip of palm leaves from (y0, z0) down to (y1, z1), x from -a to a, its lower edge ragged; to be seen from either side.
  function eaves(THREE, o, a, y0, z0, y1, z1, n, c, d) { const pos = [], nor = [], index = [], tint = []; for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * a, low = i % 2 ? 0.05 : 0; pos.push(x * 0.97, y0, z0, x, y1 - low, z1 + (z1 > z0 ? low : -low) * 0.5); nor.push(0, 0.8, Math.sign(z1 - z0) * 0.6, 0, 0.7, Math.sign(z1 - z0) * 0.7); tint.push(c, i % 2 ? d : c); if (i) { const q = i * 2 - 2; index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q, q + 2, q + 1, q + 2, q + 3, q + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); let k = 0; o.add(g, null, 0, 0, 0, { paint: () => tint[k++] }); }
  const GREENS = [PALM, PALML, PALMD], sprig = (THREE, o, x, y, z, l, t, rise, c) => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(l / 2, 0.012, l * 0.2); g.translate(l / 2, 0, 0); g.rotateZ(rise); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [0.1, 0.8, 0.5]).flat(), 3)); o.add(g, c, x, y, z, { ry: t }); };
  // Bamboo and a roof of palm leaves, flowers wound round the posts.
  GATES.gate_thatch = (THREE, o, plain, z) => {
    for (const q of [-1, 1]) {
      for (const [x, d, h] of [[0.68, 0, 2.1], [0.8, 0.02, 2.06]]) { o.cyl(q * x, h / 2, z + d, 0.046, 0.05, h, x > 0.7 ? CANEL : CANE, { seg: 8 }); for (const y of [0.45, 0.95, 1.45]) o.cyl(q * x, y + (x > 0.7 ? 0.12 : 0), z + d, 0.055, 0.055, 0.03, CANED, { seg: 8 }); } for (const y of [0.24, 1.72]) o.box(q * 0.74, y, z + 0.01, 0.25, 0.05, 0.13, C.cream);
      for (let i = 0; i < 9; i++) { const y = 0.38 + i * 0.16, t = i * 1.5 + (q > 0 ? 0.6 : 0), x = q * 0.74 + Math.sin(t) * 0.085; sprig(THREE, o, x, y, z + 0.07, 0.15, i * 2.1, 0.3, GREENS[i % 3]); if (i % 2 === 0) flower(THREE, o, i % 4 ? 0xfffaf0 : ROSEL, 0xffc24a, x, y + 0.05, z + 0.1, 0.07, 0); } for (let i = 0; i < 4; i++) sprig(THREE, o, q * 0.8, 0.02, z + 0.1, 0.17, i * 1.5, 0.9, GREENS[i % 3]);
    }
    o.cyl(0, 2.06, z, 0.04, 0.04, 1.86, CANE, { rz: PI / 2, seg: 7 }); for (const q of [-1, 1]) { eaves(THREE, o, 1.0, 2.24, z + q * 0.06, 2.02, z + q * 0.32, 22, STRAWD, STRAW); eaves(THREE, o, 0.97, 2.35, z + q * 0.01, 2.15, z + q * 0.24, 20, STRAW, 0xf5dca2); } o.cyl(0, 2.35, z, 0.045, 0.045, 1.9, STRAWD, { rz: PI / 2, seg: 7 }); for (const x of [-0.6, 0, 0.6]) o.cyl(x, 2.35, z, 0.055, 0.055, 0.05, SEA, { rz: PI / 2, seg: 7 });
    flower(THREE, o, ROSE, 0xffd76e, 0, 2.13, z + 0.3, 0.13, 0); for (const q of [-1, 1]) { flower(THREE, o, 0xfffaf0, 0xffc24a, q * 0.19, 2.12, z + 0.3, 0.095, 0); sprig(THREE, o, q * 0.24, 2.1, z + 0.3, 0.26, q > 0 ? 0 : PI, 0.05, PALM); sprig(THREE, o, q * 0.08, 2.14, z + 0.28, 0.24, q > 0 ? -0.2 : PI + 0.2, 0.5, PALML); }
  };
  GATES.gate_thatch.whole = true;
  // White walls, a blue edge, and a bougainvillea that has taken one side of it.
  GATES.gate_azul = (THREE, o, plain, z) => {
    const p = new THREE.Shape(), W = 0.88, I = 0.57; p.moveTo(-W, 0); p.lineTo(-I, 0); p.lineTo(-I, 1.9); for (let i = 1; i < 10; i++) { const t = PI - i / 10 * PI; p.lineTo(Math.cos(t) * I, 1.9 + Math.sin(t) * 0.22); } p.lineTo(I, 1.9); p.lineTo(I, 0); p.lineTo(W, 0); const top = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return [-t * W, 2.08 + 0.24 * (1 - t * t)]; }); top.forEach(q => p.lineTo(...q)); p.closePath(); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.24, bevelEnabled: false }), WALL, 0, 0, z - 0.1);
    const cap = new THREE.Shape(); top.forEach(([x, y], i) => cap[i ? 'lineTo' : 'moveTo'](x * 1.045, y)); top.slice().reverse().forEach(([x, y]) => cap.lineTo(x * 1.045, y + 0.06)); cap.closePath(); o.add(new THREE.ExtrudeGeometry(cap, { depth: 0.3, bevelEnabled: false }), DEEP, 0, 0, z - 0.13);
    for (const q of [-1, 1]) { o.box(q * 0.725, 0.07, z + 0.02, 0.33, 0.14, 0.27, SEA); const x = q * 0.93, turn = -q * 0.3; o.box(x, 0.56, z + 0.19, 0.3, 0.78, 0.035, SEA, { ry: turn }); for (let i = 0; i < 6; i++) o.box(x + Math.sin(turn) * 0.022, 0.28 + i * 0.112, z + 0.19 + 0.022, 0.23, 0.05, 0.02, DEEP, { ry: turn }); for (let i = 0; i < 3; i++) { o.add(new THREE.CircleGeometry(0.075, 8), [C.sun, C.coral, SEA][i], q * 0.725, 1.2 + i * 0.22, z + 0.143); o.add(new THREE.CircleGeometry(0.036, 6), C.milk, q * 0.725, 1.2 + i * 0.22, z + 0.146); } }
    [[0.86, 2.12, 0.16, 0.17, ROSE], [0.62, 2.3, 0.14, 0.15, ROSEL], [0.36, 2.38, 0.12, 0.12, ROSE], [0.97, 1.88, 0.12, 0.14, ROSEL], [0.98, 1.62, 0.1, 0.12, ROSE], [0.97, 1.38, 0.1, 0.09, ROSEL], [0.74, 2.16, 0.22, 0.09, PALM], [0.9, 1.74, 0.19, 0.08, PALML], [0.48, 2.28, 0.2, 0.07, PALM], [0.16, 2.44, 0.1, 0.075, PALML], [0.99, 1.5, 0.15, 0.06, PALM]].forEach(([x, y, d, r, c], i) => o.add(lump(THREE), c, x, y, z + d, { scale: [r, r * 0.85, r * 0.75], ry: i, rz: i * 0.7 })); for (const [x, y, d] of [[0.84, 2.1, 0.3], [0.6, 2.28, 0.26], [0.95, 1.84, 0.24], [0.96, 1.6, 0.2]]) flower(THREE, o, 0xffd3e0, 0xffe28a, x, y, z + d, 0.07, 0);
    o.cyl(1.0, 0.7, z + 0.02, 0.018, 0.026, 1.4, BARKD, { seg: 5 }); o.cyl(-0.98, 0.1, z + 0.21, 0.11, 0.08, 0.2, C.terra, { seg: 9 }); for (let i = 0; i < 5; i++) sprig(THREE, o, -0.98, 0.19, z + 0.21, 0.2, i * 1.26, 1.1, GREENS[i % 3]);
  };
  GATES.gate_azul.whole = true;

  Object.assign(H.yardLamps, {
    resort_torch: TORCHES.map(([x, z, h], i) => ({ x, y: h + 0.03, z, r: i === 1 ? 1.7 : 1.2, halo: 0.42, color: 0xffa95c, flick: 1, pool: i !== 2 })),
    resort_hut: [{ x: 0, y: 1.38, z: 0.25, r: 1.8, halo: 0.46, color: 0xffcf85 }],
    resort_lantern: [{ x: 0, y: 0.17, z: 0, r: 0.8, halo: 0.34, color: 0xffb765, flick: 0.6 }],
    resort_lamp: [{ x: 0, y: 1.27, z: 0, r: 1.7, halo: 0.5, color: 0xffd98a }],
  });
  Object.assign(views, { resort_sofa: [-22, 18], resort_peacock: [-24, 12], resort_pineapple: [-24, 14], resort_lounger: [-48, 16], resort_daybed: [-24, 24], resort_bed: [-34, 18], resort_bar: [-22, 16], resort_boat: [-20, 8], resort_table: [-24, 26], resort_ukulele: [-20, 10], resort_parrot: [-16, 8], resort_easel: [-20, 10], resort_surf: [-16, 4], resort_mirror: [-12, 4], resort_macrame: [-10, 4], resort_hats: [-10, 6], resort_lamp_jelly: [-22, 6], resort_lamp_shell: [-16, 12], resort_island: [-16, 14],
    resort_bench_bali: [-22, 14], resort_bench_tile: [-20, 14], resort_bench_arch: [-20, 10], resort_bench_peacock: [-20, 12], resort_bench_palm: [-24, 12], resort_bench_canoe: [-24, 18], resort_bench_sail: [-26, 14], resort_bench_shell: [-20, 16], resort_sunbed: [-38, 16], resort_hammock: [-14, 12], resort_pool: [-18, 34], resort_hut: [-22, 10], resort_boards: [-18, 8], resort_torch: [-14, 8], resort_fountain: [-14, 18], resort_castle: [-18, 20], resort_shower: [-24, 12], resort_cocopalm: [-18, 8] });
})(window.Hall);
