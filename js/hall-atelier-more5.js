// Models for an atelier and a yard, by theme: forest, cafe (2027-01-02): in the woods, a little café.
// Needs hall-atelier-things.js (the kit, k; C its colours), hall-yard-things.js and hall-village-homes.js (js/hall-atelier-things.js and the top of
// each say how a model is made). In js/hall-atelier-catalog.js these things are between the lines of this file's name.
//
// The two are to be told apart at first sight. FOREST: bark, moss and sawn wood, nothing straight, somebody small living in it.
// CAFE: cream, warm red, cocoa and brass, all of it round and turned, something to eat on it.
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs, max, min } = Math, { models: M, papers, brush, views, C, heart, petals } = H.atelierThings, { FENCES, STEPS, GATES, posts, spans, walk, along, lump, flower, OUT } = H.villageHomes.kit;
  const BARK = [0x9a6b48, 0xb07c54], CUT = 0xf3d2a0, INSIDE = 0x7a543c, STONE = [0xd3c2ab, 0xc2ae95, 0xe2d5c2], GREEN = [C.leaf, C.fern, C.moss];
  const RED = 0xe9705c, LATTE = 0xc99a6b, CRUST = 0xdb9a4e, BRASS = C.gold;

  // ==================== parts for both ====================
  const circle = (r, n = 12, wob = 0, t = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * (1 + wob * sin(a * 3 + t) + wob * 0.7 * sin(a * 5 + t * 2)); return [cos(a) * q, sin(a) * q]; });
  const mix = (a, b, t) => { let out = 0; for (const s of [16, 8, 0]) { const p = a >> s & 255, q = b >> s & 255; out |= Math.round(p + (q - p) * t) << s; } return out; };
  const UP = { rx: -PI / 2 }, taper = (a, b) => u => a + (b - a) * u;
  // A branch: a rod along pts as thick as rad(u) there, u from 0 to 1. → [geometry, its colours one by one]
  function branch(T, pts, rad, c, { along: n = max(5, pts.length * 2), seg = 6, paint } = {}) {
    const line = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), g = new T.TubeGeometry(line, n, 1, seg, false), p = g.attributes.position, dye = []; let q = 0;
    for (let i = 0; i <= n; i++) { const at = line.getPointAt(i / n), r = typeof rad === 'number' ? rad : rad(i / n); for (let j = 0; j <= seg; j++, q++) { p.setXYZ(q, at.x + (p.getX(q) - at.x) * r, at.y + (p.getY(q) - at.y) * r, at.z + (p.getZ(q) - at.z) * r); dye.push(paint ? paint(i / n, j) : c); } }
    let d = 0; return [g, () => dye[d++]];
  }
  const limb = (k, pts, rad, c, o) => { const [g, paint] = branch(k.THREE, pts, rad, c, o); return k.put(g, null, 0, 0, 0, { paint }); };
  // Something turned, but furrowed: every other line of it lies deeper and is darker. dye(line, how far up) → colour
  function furrowed(k, pts, x, y, z, { seg = 14, deep = 0.05, dye = i => BARK[i % 2], from = 0, arc = TAU, s } = {}) {
    const g = new k.THREE.LatheGeometry(pts.map(a => new k.THREE.Vector2(a[0], a[1])), seg, from, arc), p = g.attributes.position, n = pts.length; let q = 0;
    for (let i = 0; i < p.count; i++) { const f = 1 + (Math.floor(i / n) % 2 ? deep : -deep); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals();
    return k.put(g, null, x, y, z, { paint: () => { const i = q++; return dye(Math.floor(i / n), i % n); }, s });
  }
  // A coin standing up, its back at z, looking toward +z.
  const coin = (k, x, y, z, r, h, c, seg = 16) => k.rod([x, y, z], [x, y, z + h], r, c, { seg });
  // Eight triangles, for the smallest and where there are many.
  const chip = (k, x, y, z, r, c, o = {}) => k.put(new k.THREE.OctahedronGeometry(1, 0), c, x, y, z, { ...o, s: Array.isArray(r) ? r : [r, r, r] });
  // Felt, lying.
  const felt = (k, pts, y, h, c, x = 0, z = 0, turn = 0) => k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, z, { ry: turn });

  // ==================== of the forest ====================
  // The sawn face of a trunk, looking up; the rings of its years.
  const years = (k, x, y, z, r, o = {}) => k.at(x, y, z, o, () => { const n = r > 0.15 ? 18 : 9; [[1, CUT], [0.76, C.honey], [0.69, CUT], ...(r > 0.15 ? [[0.45, C.honey], [0.38, CUT]] : []), [0.16, C.honey]].forEach(([q, c], i) => k.flat(circle(r * q, n, o.wob || 0, o.t || 0), 0, i * 0.003, 0, c, UP)); });
  const acorn = (k, x, y, z, r, o = {}) => k.at(x, y, z, o, () => { k.bead(0, 0, 0, [r * 0.78, r, r * 0.78], o.c || C.honey); k.bead(0, r * 0.52, 0, [r * 0.94, r * 0.5, r * 0.94], BARK[0]); k.rod([0, r * 0.9, 0], [r * 0.12, r * 1.4, 0], r * 0.12, BARK[0], { seg: 3 }); });
  // A pine cone, its stalk up; r half as wide as it is.
  const cone = (k, x, y, z, r, o = {}) => k.at(x, y, z, o, () => furrowed(k, [[0, -1.5], [0.42, -1.35], [0.8, -1.12], [0.56, -0.95], [1, -0.66], [0.72, -0.45], [1.02, -0.12], [0.7, 0.05], [0.8, 0.36], [0.44, 0.5], [0, 0.72]].map(p => [p[0] * r, p[1] * r]), 0, 0, 0, { seg: o.seg || 10, deep: 0.13, dye: (i, j) => [0xe2b484, BARK[1], BARK[0]][j % 2 ? i % 2 : 2] }));
  const toadstool = (k, x, z, h, c = C.coral, y = 0, o = {}) => k.at(x, y, z, o, () => { k.disc(0, 0, 0, h * 0.2, h * 0.75, C.milk, { top: h * 0.13, seg: 6 }); k.turn([[h * 0.08, h * 0.66], [h * 0.5, h * 0.62], [h * 0.42, h * 0.9], [0, h * 1.06]], c, 0, 0, 0, { seg: 9 }); if (o.spots !== false) for (const [t, q] of [[0.6, 0.3], [2.6, 0.28], [4.6, 0.3]]) chip(k, sin(t) * h * q, h * 0.93, cos(t) * h * q, [h * 0.085, h * 0.04, h * 0.085], C.milk); });
  const moss = (k, x, y, z, a, b, c, i = 2) => k.bead(x, y, z, [a, b, c], [C.fern, C.leaf, C.moss, 0xa6cf6c][i % 4]);
  // An oak leaf, its stalk at (0, 0), its tip up.
  const oak = (l, n = 15) => { const side = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [l * 0.3 * sin(PI * t ** 0.85) ** 0.8 * (1 + 0.34 * sin(t * PI * 7 - 0.9)) + l * 0.012, l * t]; }); return [...side, ...side.slice(0, -1).reverse().map(p => [-p[0], p[1]])]; };
  const snail = (k, x, y, z, s, o = {}) => k.at(x, y, z, { ...o, s }, () => { k.bead(0.01, 0.016, 0, [0.075, 0.018, 0.026], C.oat); k.bead(0.07, 0.04, 0, [0.02, 0.032, 0.018], C.oat); k.bead(-0.012, 0.062, 0, [0.05, 0.05, 0.03], C.coral); k.bead(-0.01, 0.06, 0, [0.028, 0.028, 0.034], C.blush); for (const q of [-1, 1]) k.rod([0.075, 0.06, q * 0.008], [0.088, 0.1, q * 0.018], 0.004, C.cocoa, { seg: 3 }); });
  // A frond of fern from the ground out to where it bends over.
  function frond(k, x, y, z, turn, len, rise, c, n = 7) {
    k.at(x, y, z, { ry: turn }, () => {
      const at = t => [len * (0.72 * t + 0.14 * t * t), rise * (1.7 * t - 1.02 * t * t), 0]; limb(k, [at(0), at(0.35), at(0.7), at(1)], taper(0.009, 0.003), C.fern, { along: 5, seg: 3 });
      for (let i = 1; i <= n; i++) { const t = i / (n + 0.4), p = at(t), w = len * 0.5 * sin(PI * (0.16 + t * 0.8)); for (const q of [-1, 1]) k.at(p[0], p[1], 0, { ry: q * 1.18, rz: 0 }, () => chip(k, w / 2, -w * 0.08, 0, [w / 2, 0.007, len * 0.072], i % 2 ? c : mix(c, C.moss, 0.45), { rz: -0.18 })); }
      const e = at(1); chip(k, e[0], e[1], 0, [len * 0.09, 0.006, len * 0.045], C.moss, { rz: -0.5 });
    });
  }
  // A squirrel sitting up, looking toward +z after o, with an acorn in its hands. fine: of balls, for where it is the whole thing.
  const FUR = 0xd98a55;
  function squirrel(k, x, y, z, s, o = {}) {
    const part = (a, b, c, r, color, how) => (o.fine ? k.ball(a, b, c, r[0], r[1], r[2], color, { seg: 11, ...how }) : k.bead(a, b, c, r, color, how));
    k.at(x, y, z, { ...o, s }, () => {
      part(0, 0.105, 0, [0.085, 0.11, 0.08], FUR); part(0, 0.1, 0.03, [0.056, 0.082, 0.062], C.cream); part(0, 0.25, 0.02, [0.078, 0.07, 0.072], FUR); k.bead(0, 0.23, 0.072, [0.036, 0.028, 0.028], C.cream); chip(k, 0, 0.243, 0.1, [0.012, 0.009, 0.007], C.ink);
      for (const q of [-1, 1]) { k.bead(q * 0.046, 0.262, 0.075, [0.0105, 0.0145, 0.009], C.ink); k.bead(q * 0.062, 0.232, 0.062, [0.018, 0.012, 0.012], C.coral); k.leaf(q * 0.045, 0.3, 0.01, 0.085, 0.05, q > 0 ? 0 : PI, 1.25, FUR); k.bead(q * 0.074, 0.026, 0.045, [0.032, 0.026, 0.058], FUR); k.rod([q * 0.07, 0.16, 0.03], [q * 0.024, 0.135, 0.098], 0.018, FUR, { seg: 5 }); }
      // The tail, as large as the rest of it, rolled in at the top.
      limb(k, [[0, 0.03, -0.06], [0, 0.07, -0.15], [0, 0.2, -0.175], [0, 0.32, -0.13], [0, 0.37, -0.16], [0, 0.34, -0.215]], u => 0.02 + 0.064 * sin(PI * min(1, u * 1.04)) ** 0.7, FUR, { along: o.few ? 7 : 10, seg: o.fine ? 9 : o.few ? 5 : 6, paint: u => (u > 0.8 ? C.cream : u > 0.62 ? 0xe8ab78 : FUR) });
      acorn(k, 0, 0.128, 0.112, 0.034);
    });
  }

  M.forest_stump = k => {
    furrowed(k, [[0.315, 0], [0.265, 0.05], [0.24, 0.16], [0.232, 0.28], [0.238, 0.375]], 0, 0, 0, { seg: 18, deep: 0.035 }); years(k, 0, 0.372, 0, 0.236);
    // One side of the bark was left standing: it is the back of the chair.
    const top = u => 0.62 + 0.25 * sin(u * PI) ** 0.7 + 0.03 * sin(u * 19), ring = (r, n) => (u, v) => { const a = PI + (u - 0.5) * 2.7, lean = 1 + v * 0.16; return [sin(a) * r * lean, 0.3 + v * (top(u) - 0.3), cos(a) * r * lean]; };
    k.sheet(14, 3, ring(0.252), null, { dye: u => BARK[Math.round(u * 14) % 2] }); k.sheet(14, 3, ring(0.222), null, { dye: u => (Math.round(u * 14) % 3 ? CUT : C.pale) });
    k.tube(Array.from({ length: 11 }, (_, i) => { const u = i / 10, a = PI + (u - 0.5) * 2.7, r = 0.238 * 1.16; return [sin(a) * r, top(u), cos(a) * r]; }), 0.021, C.honey, { along: 20, seg: 5 });
    k.puff(0, 0.372, 0.01, 0.42, 0.06, 0.42, C.moss, { e: 0.9, seg: 14, rows: 5 }); for (const [a, r, i] of [[0.5, 0.21, 1], [1.5, 0.225, 3], [-0.7, 0.215, 3], [-1.7, 0.225, 1]]) moss(k, sin(a) * r, 0.385, cos(a) * r, 0.06, 0.032, 0.05, i);
    toadstool(k, 0.27, 0.16, 0.13); toadstool(k, 0.19, 0.25, 0.085, C.butter); k.leaf(-0.12, top(0.72), -0.245, 0.13, 0.07, 2.6, 0.9, C.leaf); k.leaf(-0.12, top(0.72), -0.245, 0.11, 0.06, 0.3, 0.8, C.moss);
    k.heart(0, 0.7, -0.212, 0.045, C.coral, { deep: 0.012, rx: -0.1 }); k.seat(0, 0.02);
  };
  M.forest_acorn = k => {
    k.turn([[0, 0], [0.05, 0], [0.062, 0.018], [0.12, 0.03], [0.172, 0.085], [0.203, 0.17], [0.212, 0.26], [0.208, 0.32]], null, 0, 0, 0, { seg: 20, paint: (x, y) => (y < 0.02 ? C.walnut : y < 0.06 ? 0xcf8a4c : y < 0.2 ? C.honey : 0xe6b274) }); k.bead(0.1, 0.19, 0.178, [0.02, 0.055, 0.012], 0xf7d3a4, { ry: 0.5 });
    // Its cap is the cushion: three rows of felt scales.
    k.turn([[0.2, 0.29], [0.25, 0.292], [0.266, 0.315], [0.25, 0.352], [0.205, 0.39], [0.14, 0.412], [0, 0.42]], 0x8f6141, 0, 0, 0, { seg: 20 }); [[14, 0.256, 0.322, 0.2, 0.06], [12, 0.225, 0.366, 0.85, 0.058], [8, 0.155, 0.4, 1.3, 0.056]].forEach(([n, r, y, tilt, w], j) => { for (let i = 0; i < n; i++) k.at(0, 0, 0, { ry: (i + j * 0.5) / n * TAU }, () => k.at(0, y, r, { rx: -tilt }, () => k.bead(0, 0, 0, [w, w * 0.8, 0.018], (i + j) % 2 ? 0xb98a62 : 0xa87750))); });
    limb(k, [[0, 0.37, -0.22], [0, 0.45, -0.275], [0.05, 0.53, -0.29]], taper(0.028, 0.02), BARK[0], { along: 5 }); chip(k, 0.05, 0.532, -0.29, 0.024, CUT);
    k.flat(oak(0.26), 0.02, 0.45, -0.262, C.moss, { deep: 0.014, rz: -0.95, rx: -0.2 }); k.flat(oak(0.19), 0.0, 0.45, -0.272, C.leaf, { deep: 0.014, rz: 0.75, rx: -0.2 });
    acorn(k, -0.22, 0.045, 0.15, 0.045, { rz: 1.2, ry: 0.5 }); k.seat(0, 0);
  };
  M.forest_table = k => {
    const edge = circle(0.46, 30, 0.03, 0.7), T = k.THREE;
    k.put(new T.ExtrudeGeometry(new T.Shape(edge.map(p => new T.Vector2(...p))), { depth: 0.085, bevelEnabled: false }).rotateX(-PI / 2), BARK[0], 0, 0.56, 0); k.flat(circle(0.428, 30, 0.03, 0.7), 0, 0.558, 0, C.pale, { rx: PI / 2 });
    [[0.95, CUT], [0.8, 0xe6b883], [0.765, CUT], [0.61, 0xe6b883], [0.57, 0xf7dcb2], [0.4, 0xe6b883], [0.365, 0xf7dcb2], [0.17, C.honey], [0.12, CUT]].forEach(([q, c], i) => k.flat(circle(0.46 * q, 26, 0.03 * q, 0.7), 0.02 * (1 - q), 0.6455 + i * 0.0018, 0, c, UP));
    // It stands on its own roots.
    limb(k, [[0, 0.03, 0], [0.01, 0.3, 0], [0, 0.57, 0]], u => 0.11 - 0.03 * sin(u * PI) + u * 0.05, null, { along: 6, seg: 10, paint: (u, j) => BARK[j % 2] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.35, l = 0.3 + (i % 2) * 0.05; limb(k, [[sin(a) * 0.05, 0.24, cos(a) * 0.05], [sin(a) * 0.15, 0.1, cos(a) * 0.15], [sin(a + 0.15) * l, 0.022, cos(a + 0.15) * l]], taper(0.062, 0.018), BARK[i % 2], { along: 5, seg: 6 }); }
    for (const [x, z, i] of [[0.1, 0.13, 2], [-0.14, 0.1, 1], [0.16, 0.03, 3]]) moss(k, x, 0.1, z, 0.06, 0.04, 0.05, i); toadstool(k, -0.03, 0.2, 0.12); toadstool(k, -0.1, 0.22, 0.08, C.butter); snail(k, 0.27, 0.03, 0.2, 0.9, { ry: -0.6 });
    k.leaf(0.43, 0.6, 0.12, 0.13, 0.07, -0.3, 0.6, C.leaf); k.leaf(0.43, 0.6, 0.12, 0.11, 0.06, -1.4, 0.5, C.moss);
  };
  M.forest_bed = k => {
    // A bough bent over from one end to the other, and from it hangs one great leaf.
    const bow = [[-1.02, 0, 0.02], [-1.13, 0.5, -0.02], [-1.02, 1.1, -0.06], [-0.56, 1.58, -0.05], [0.05, 1.7, -0.02], [0.62, 1.55, -0.03], [1.04, 1.08, -0.05], [1.13, 0.5, 0], [1.02, 0, 0.03]]; limb(k, bow, u => 0.05 + 0.045 * abs(u * 2 - 1) ** 1.6, null, { along: 24, seg: 8, paint: (u, j) => BARK[j % 2] });
    for (const q of [-1, 1]) { for (const z of [-1, 1]) limb(k, [[q * 1.06, 0.2, 0], [q * 1.03, 0.07, z * 0.16], [q * 1.0, 0.025, z * 0.4]], taper(0.07, 0.022), BARK[0], { along: 5 }); moss(k, q * 1.0, 0.05, 0.1, 0.1, 0.05, 0.08, 2); }
    const wide = x => 0.47 * max(0, 1 - abs(x) ** 2.4) ** 0.62 + 0.012, deep = (x, z) => 0.375 + 0.5 * abs(x) ** 2.5 + z * z * 0.1;
    k.sheet(20, 6, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return [x * 0.96, deep(x, z), z * wide(x)]; }, null, { dye: (u, v) => { const i = Math.round(u * 20), j = Math.round(v * 6) - 3; return j === 0 ? 0xd9eeb0 : (i + abs(j)) % 4 === 0 ? C.moss : C.leaf; } });
    k.tube(Array.from({ length: 9 }, (_, i) => { const x = i / 4 - 1; return [x * 0.97, deep(x, 0) - 0.008, 0]; }), 0.018, C.fern, { along: 16, seg: 5 });
    for (const q of [-1, 1]) { k.tube([[q * 0.94, 0.86, 0], [q * 0.93, 1.02, -0.02], [q * 0.99, 1.16, -0.05]], 0.016, C.fern, { along: 5, seg: 5 }); for (const z of [-0.3, 0.3]) k.tube([[q * 0.62, deep(0.646, 0.95), z * 1.1], [q * 0.57, 1.05, z * 0.7], [q * 0.53, 1.58, -0.05]], 0.009, C.moss, { along: 7, seg: 4 }); }
    // Leaves on the bough, a pillow with an acorn on it, a blanket of moss, and a ladybird that has come for a look.
    for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9 - 0.5, x = u * 1.9, y = 1.74 - 1.05 * abs(u * 1.9) ** 2.4 * 0.72; k.ball(x, y, -0.05 + (i % 2) * 0.06, 0.18, 0.12, 0.17, GREEN[i % 3], { seg: 7 }); }
    k.puff(-0.51, 0.495, 0, 0.3, 0.12, 0.42, C.cream, { rz: -0.45, e: 0.6, seg: 12, rows: 6 }); k.sheet(8, 5, (u, v) => { const x = 0.08 + u * 0.6, z = (v * 2 - 1) * 0.96; return [x, deep(x / 0.96, z) + 0.022 + 0.03 * sin(u * PI) ** 0.5, z * wide(x / 0.96)]; }, null, { dye: (u, v) => (u < 0.2 ? C.cream : Math.round(v * 5) % 2 ? C.terra : 0xe9a07c) }); k.at(0.34, 0.455, 0.02, { rz: 0.13 }, () => k.flat(oak(0.27), 0, 0, 0.13, C.butter, { rx: -PI / 2, rz: -0.35, deep: 0.006 }));
    k.bead(-0.14, 0.452, 0.3, [0.036, 0.026, 0.031], C.berry); k.bead(-0.108, 0.452, 0.305, [0.015, 0.016, 0.017], C.ink); for (const [x, z] of [[-0.15, 0.284], [-0.148, 0.318]]) chip(k, x, 0.474, z, 0.007, C.ink); k.seat(0.05, 0.05);
  };
  M.forest_shelf = k => {
    // A hollow tree. R: how thick it is where; the hole in it is an arch.
    const R = y => 0.375 + 0.13 * Math.exp(-y * 8) + 0.035 * max(0, y - 0.9), D = 0.66, out = (a, y, f = 1) => [sin(a) * R(y) * f, y, cos(a) * R(y) * f * D], ys = [0, 0.08, 0.25, 0.7, 1.1, 1.38], A = 0.86, W = 1.15, TOP = 1.38;
    furrowed(k, ys.map(y => [R(y), y]), 0, 0, 0, { seg: 18, deep: 0.02, from: W, arc: TAU - W * 2, s: [1, 1, D] }); k.turn(ys.slice().reverse().map(y => [R(y) * 0.9, y]), INSIDE, 0, 0, 0, { seg: 14, s: [1, 1, D] });
    const arch = u => { const t = u < 0.38 ? [1, u / 0.38 * 0.72] : u > 0.62 ? [-1, (1 - u) / 0.38 * 0.72] : null; if (t) return [t[0] * A, 0.05 + t[1]]; const b = (u - 0.38) / 0.24 * PI; return [cos(b) * A, 0.77 + sin(b) * 0.33]; }, edge = u => { if (u < 0.38) return [W, u / 0.38 * 1.1]; if (u > 0.62) return [-W, (1 - u) / 0.38 * 1.1]; const b = (u - 0.38) / 0.24; return b < 0.2 ? [W, 1.1 + b * 1.4] : b > 0.8 ? [-W, 1.1 + (1 - b) * 1.4] : [W * (1 - (b - 0.2) / 0.3), TOP]; };
    k.sheet(28, 1, (u, v) => { const a = arch(u), b = edge(u); return out(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, 1.005); }, null, { dye: u => BARK[Math.round(u * 28) % 2] }); k.tube(Array.from({ length: 21 }, (_, i) => out(...arch(i / 20), 1.01)), 0.027, C.honey, { along: 24, seg: 5 });
    for (const y of [0.05, 0.42, 0.76]) { k.disc(0, y, 0, R(y) * 0.91, 0.032, C.pale, { seg: 18, s: [1, 1, D * 1.02] }); }
    const row = (y, list) => list.forEach(([x, w, h, c, t]) => { k.box(x, y, 0.05, w, h, 0.16, c, { r: 0, rz: t || 0 }); k.box(x, y + h * 0.7, 0.131, w, 0.012, 0.002, C.milk, { r: 0 }); });
    row(0.082, [[-0.23, 0.05, 0.24, C.terra], [-0.175, 0.045, 0.27, C.moss], [-0.125, 0.045, 0.22, C.butter], [-0.07, 0.05, 0.25, C.sea, -0.12]]); row(0.452, [[0.06, 0.045, 0.22, C.coral, 0.1], [0.12, 0.05, 0.24, C.cream], [0.175, 0.045, 0.21, C.fern], [0.225, 0.04, 0.23, C.honey]]);
    // A bowl of acorns, a pot of clover, a mushroom; and up in the knothole there is somebody at home.
    k.turn([[0, 0], [0.06, 0], [0.1, 0.06], [0.09, 0.06], [0, 0.04]], C.cream, 0.14, 0.082, 0.07, { seg: 11 }); for (const [x, z, t] of [[0.1, 0.07, 0.6], [0.17, 0.05, -0.5], [0.14, 0.12, 1.2]]) acorn(k, x, 0.16, z, 0.036, { rz: t }); toadstool(k, -0.13, 0.08, 0.19, C.coral, 0.452);
    k.disc(0.02, 0.792, 0.07, 0.05, 0.075, C.terra, { top: 0.062, seg: 9 }); for (let i = 0; i < 6; i++) k.leaf(0.02, 0.86, 0.07, 0.13, 0.075, i * 1.05, 0.8, GREEN[i % 3]);
    k.at(0, 1.245, R(1.245) * D + 0.004, {}, () => { k.ring(0, 0, 0, 0.088, 0.018, C.honey, { rx: PI / 2, seg: 14, tube: 5 }); k.flat(circle(0.085, 14), 0, 0, 0.002, INSIDE); k.bead(0, -0.022, -0.005, [0.062, 0.064, 0.03], C.oat); for (const q of [-1, 1]) { k.bead(q * 0.026, 0, 0.021, [0.022, 0.022, 0.009], C.milk); k.bead(q * 0.024, 0, 0.031, [0.0105, 0.012, 0.005], C.ink); } k.leaf(0, -0.014, 0.032, 0.026, 0.018, 0, -PI / 2, C.sun); });
    for (const [x, y, z, r, i] of [[-0.3, 1.47, 0.02, 0.24, 0], [0.3, 1.5, 0, 0.25, 1], [0, 1.57, 0.03, 0.27, 2], [-0.17, 1.66, -0.06, 0.2, 1], [0.19, 1.68, -0.05, 0.19, 2]]) k.ball(x, y, z, r, r * 0.72, r * 0.95, GREEN[i], { seg: 9 }); limb(k, [[0.37, 0.95, 0.02], [0.47, 1.06, 0.04], [0.5, 1.17, 0.05]], taper(0.035, 0.014), BARK[0], { along: 4 }); k.leaf(0.5, 1.15, 0.05, 0.13, 0.07, 0.2, 0.5, C.leaf); k.leaf(0.48, 1.1, 0.05, 0.11, 0.06, -1, 0.3, C.moss);
    toadstool(k, 0.36, 0.3, 0.12, C.butter); moss(k, -0.38, 0.04, 0.25, 0.1, 0.05, 0.08, 2);
  };
  M.forest_fireflies = k => {
    // A jar with an evening in it. They are let out again in the morning.
    k.disc(0, 0, 0, 0.135, 0.032, BARK[0], { seg: 16 }); years(k, 0, 0.033, 0, 0.124);
    const fly = [[0.05, 0.15], [0.5, 0.205], [0.9, 0.13], [-0.55, 0.2], [2.1, 0.19], [2.9, 0.14], [-2.3, 0.2]], r = y => (y < 0.2 ? 0.098 : 0.09);
    k.glow(() => { k.turn([[0, 0.045], [0.08, 0.045], [0.097, 0.065], [0.1, 0.12], [0.097, 0.2], [0.07, 0.245], [0.066, 0.27]], null, 0, 0, 0, { seg: 18, paint: (x, y) => mix(0xb4d884, 0xf1f9c4, min(1, max(0, (y - 0.045) * 5.2))) }); for (const [a, y] of fly) { const q = r(y); k.at(0, y, 0, { ry: a }, () => { k.flat(circle(0.027, 14), 0, 0, q + 0.002, 0xfdf3a2); k.flat(circle(0.017, 12), 0, 0, q + 0.004, 0xfffbd8); }); } });
    for (const [a, y] of fly) k.at(0, y, 0, { ry: a }, () => { k.bead(0, 0.016, r(y) + 0.006, [0.0075, 0.012, 0.007], C.cocoa); k.bead(0, 0.0, r(y) + 0.006, [0.0075, 0.01, 0.006], C.sun); for (const q of [-1, 1]) k.leaf(q * 0.004, 0.018, r(y) + 0.008, 0.024, 0.02, q > 0 ? 0 : PI, 0.45, C.white); });
    for (const [a, h, c] of [[0.3, 0.1, C.fern], [0.95, 0.075, C.leaf], [-0.9, 0.09, C.leaf], [2.3, 0.1, C.fern], [-2.9, 0.08, C.leaf]]) k.at(0, 0.05, 0, { ry: a }, () => { for (let i = 0; i < 3; i++) k.leaf(0, 0, 0.1, h, 0.022, 0.4 * (i - 1), PI / 2 + (i - 1) * 0.5, c); });
    // A cloth over the mouth of it, tied with a string; holes for air.
    k.turn([[0.066, 0.258], [0.095, 0.24], [0.1, 0.25], [0.076, 0.278], [0.07, 0.298], [0, 0.305]], C.terra, 0, 0, 0, { seg: 16 }); k.ring(0, 0.27, 0, 0.074, 0.008, C.cream, { seg: 16, tube: 4 }); for (const q of [-1, 1]) k.leaf(0, 0.27, 0.083, 0.06, 0.035, q > 0 ? 0 : PI, 0.35, C.cream); for (let i = 0; i < 5; i++) chip(k, sin(i * 1.26) * 0.035, 0.304, cos(i * 1.26) * 0.035, [0.007, 0.003, 0.007], C.cream); acorn(k, 0.1, 0.056, 0.085, 0.024, { rz: 1.3 });
  };
  M.forest_lamp = k => {
    k.disc(0, 0, 0, 0.215, 0.05, BARK[0], { seg: 18 }); years(k, 0, 0.051, 0, 0.2); for (const [a, r, i] of [[0.6, 0.12, 2], [1.5, 0.13, 1], [-2.2, 0.13, 3]]) moss(k, sin(a) * r, 0.065, cos(a) * r, 0.06, 0.035, 0.05, i);
    limb(k, [[0, 0.03, 0], [0.04, 0.35, 0.01], [-0.03, 0.75, 0], [0.03, 1.15, 0], [0.0, 1.5, 0]], taper(0.042, 0.018), null, { along: 14, seg: 7, paint: (u, j) => BARK[j % 2] });
    // Three boughs; at the end of each an acorn with a light in it.
    for (const [y, a, l, d, x] of [[1.42, 1.25, 0.24, 0.13, 0.01], [1.08, -1.65, 0.25, 0.15, 0.025], [0.8, 1.9, 0.22, 0.13, -0.02]]) {
      const X = x + sin(a) * l, Z = cos(a) * l; limb(k, [[x, y, 0], [x + sin(a) * l * 0.55, y + 0.1, cos(a) * l * 0.55], [X, y + 0.07, Z]], taper(0.02, 0.01), BARK[0], { along: 6, seg: 5 }); k.rod([X, y + 0.07, Z], [X, y + 0.07 - d + 0.05, Z], 0.004, C.fern, { seg: 4 });
      const Y = y + 0.05 - d; furrowed(k, [[0.06, -0.01], [0.09, 0], [0.092, 0.022], [0.06, 0.055], [0.014, 0.07], [0.01, 0.09], [0, 0.09]], X, Y, Z, { seg: 14, deep: 0.02, dye: (i, j) => ((i % 14) + j) % 2 ? BARK[0] : BARK[1] }); k.glow(() => k.turn([[0, -0.145], [0.012, -0.135], [0.05, -0.1], [0.074, -0.045], [0.076, 0.004]], null, X, Y, Z, { seg: 14, paint: (p, v) => (v < -0.1 ? 0xffc95e : v < -0.03 ? 0xffe08a : 0xfff3c4) }));
      k.leaf(x + sin(a) * l * 0.5, y + 0.1, cos(a) * l * 0.5, 0.13, 0.07, a, 0.8, C.leaf); k.leaf(x + sin(a) * l * 0.5, y + 0.1, cos(a) * l * 0.5, 0.11, 0.06, a + 2.4, 0.6, C.moss);
    }
    for (let i = 0; i < 4; i++) k.leaf(0, 1.49, 0, 0.14, 0.075, i * PI / 2 + 0.4, 0.75, GREEN[i % 3]); toadstool(k, -0.09, 0.1, 0.1, C.coral, 0.045);
  };
  M.forest_fern = k => {
    // A hollow log, and the woods have gone on growing in it.
    const arc = (r, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - 0.25 + i / n * (PI + 0.5); return [cos(a) * r, sin(a) * r]; }), W = 0.38, T = k.THREE;
    k.put(new T.ExtrudeGeometry(new T.Shape([...arc(0.2), ...arc(0.16).reverse()].map(p => new T.Vector2(...p))), { depth: W * 2, bevelEnabled: false }).rotateY(PI / 2), BARK[0], -W, 0.2, 0); for (const q of [-1, 1]) k.at(q * (W + 0.002), 0.2, 0, { ry: q * PI / 2 }, () => { k.flat([...arc(0.19), ...arc(0.168).reverse()], 0, 0, 0, CUT); k.flat(arc(0.165), 0, 0, -0.006, INSIDE); });
    for (const [x, t, y] of [[-0.2, 0.5, 0.1], [0.05, -0.3, 0.16], [0.24, 0.35, 0.08]]) k.rod([x - 0.1, y, sin(Math.acos(1 - y / 0.2)) * 0.2 + 0.001], [x + 0.1, y + 0.01, sin(Math.acos(1 - y / 0.2)) * 0.2 + 0.001], 0.009, BARK[1], { seg: 4 }); for (const q of [-1, 1]) k.rod([q * 0.22, 0.02, -0.17], [q * 0.22, 0.02, 0.17], 0.03, BARK[1], { seg: 7 });
    k.puff(0, 0.13, 0, W * 1.94, 0.13, 0.31, C.fern, { e: 0.5, seg: 14, rows: 5 }); for (let i = 0; i < 9; i++) moss(k, (i - 4) * 0.085, 0.24 + (i % 2) * 0.012, (i % 3 - 1) * 0.09, 0.07, 0.04, 0.062, i + 1);
    [[-0.12, 0.3, 0.44, 0.46], [-0.1, 1.5, 0.36, 0.55], [-0.14, 2.7, 0.42, 0.44], [-0.12, 4.3, 0.34, 0.4], [-0.1, 5.5, 0.36, 0.36]].forEach(([x, a, l, h], i) => frond(k, x, 0.24, -0.02, a, l, h, i % 2 ? C.fern : C.leaf, 7)); [[0.2, 0.1, 0.3, 0.3], [0.21, 2.3, 0.26, 0.34], [0.2, 4.9, 0.25, 0.27]].forEach(([x, a, l, h], i) => frond(k, x, 0.24, 0, a, l, h, i % 2 ? C.leaf : 0x79b15c, 5));
    // One that has not unrolled yet, and mushrooms before it.
    k.tube([[0.05, 0.25, 0.04], [0.06, 0.4, 0.05], [0.09, 0.47, 0.055], [0.13, 0.45, 0.06], [0.125, 0.41, 0.06], [0.1, 0.42, 0.06]], 0.011, C.moss, { along: 12, seg: 5 }); toadstool(k, 0.04, 0.1, 0.13, C.coral, 0.23); toadstool(k, 0.11, 0.12, 0.085, C.butter, 0.23); snail(k, -0.24, 0.255, 0.11, 0.8, { ry: 2.7 });
  };
  M.forest_squirrel = k => { k.disc(0, 0, 0, 0.14, 0.03, BARK[0], { seg: 14 }); k.disc(0, 0.03, 0, 0.13, 0.004, CUT, { seg: 14 }); squirrel(k, 0, 0.034, 0.045, 1, { fine: true }); k.flat(oak(0.13), -0.05, 0.036, 0.12, C.terra, { rx: -PI / 2, rz: 1.2, deep: 0.004 }); };
  M.forest_finds = k => {
    // What one has in one's pockets after a walk, each in a place of its own.
    k.box(0, 0, 0, 0.46, 0.018, 0.34, C.pale, { r: 0 }); for (const q of [-1, 1]) { k.box(0, 0, q * 0.163, 0.46, 0.075, 0.018, C.honey, { r: 0.006 }); k.box(q * 0.223, 0, 0, 0.018, 0.075, 0.31, C.honey, { r: 0.006 }); k.box(q * 0.074, 0.015, 0, 0.01, 0.05, 0.31, C.oak, { r: 0 }); } k.box(0, 0.015, 0, 0.43, 0.05, 0.01, C.oak, { r: 0 });
    [[-0.148, -0.08, 0xdcecc0], [0, -0.08, C.cream], [0.148, -0.08, 0xfbd9c4], [-0.148, 0.08, C.cream], [0, 0.08, 0xfbd9c4], [0.148, 0.08, 0xdcecc0]].forEach(([x, z, c]) => k.box(x, 0.018, z, 0.136, 0.003, 0.145, c, { r: 0 }));
    cone(k, -0.15, 0.062, -0.085, 0.042, { rz: 1.15, ry: 0.5 }); for (const [x, z, t] of [[-0.022, -0.1, 0.9], [0.022, -0.06, -1.1]]) acorn(k, x, 0.045, z, 0.031, { rz: t, ry: x * 30 });
    k.flat(oak(0.13, 11), 0.15, 0.03, -0.022, C.coral, { rx: -PI / 2 + 0.2, rz: 0.15, deep: 0.006 }); k.flat(oak(0.09, 9), 0.185, 0.034, -0.03, C.butter, { rx: -PI / 2 + 0.3, rz: -0.5, deep: 0.006 });
    for (const [x, z, r, i] of [[-0.175, 0.06, 0.032, 0], [-0.12, 0.08, 0.036, 2], [-0.165, 0.115, 0.03, 1]]) k.bead(x, 0.04, z, [r, r * 0.62, r * 0.82], STONE[i], { ry: x * 40 }); toadstool(k, 0.0, 0.085, 0.085, C.coral, 0.02, { rx: 0.1, rz: 0.25 }); moss(k, 0.035, 0.03, 0.11, 0.03, 0.02, 0.028, 2);
    k.at(0.15, 0.04, 0.08, { ry: 0.55, rz: 0.25 }, () => { k.leaf(-0.055, 0, 0, 0.13, 0.05, 0, 0, C.sky); k.rod([-0.075, 0, 0], [0.06, 0.012, 0], 0.003, C.milk, { seg: 3 }); });
    // And the glass to look at it with.
    k.at(0.05, 0.085, 0.01, { ry: -0.5, rx: 0.05 }, () => { k.ring(0, 0, 0, 0.058, 0.009, BRASS, { seg: 14, tube: 4 }); k.rod([0, 0, 0.064], [0, 0, 0.16], 0.011, C.walnut, { seg: 7, end: 0.014 }); k.glass(() => k.disc(0, -0.002, 0, 0.056, 0.004, C.sky, { seg: 10 })); });
  };
  M.forest_run = k => {
    // Leaves like little bowls going round a stem: an acorn let go at the top hops down from one to the next.
    k.disc(0, 0, 0, 0.27, 0.035, BARK[0], { seg: 20 }); k.disc(0, 0.035, 0, 0.255, 0.006, CUT, { seg: 20 }); k.ring(0, 0.045, 0, 0.25, 0.016, C.honey, { seg: 20, tube: 5 }); limb(k, [[0, 0.03, 0], [0.012, 0.4, 0], [-0.01, 0.78, 0.005], [0, 1.1, 0]], taper(0.032, 0.018), null, { along: 10, seg: 7, paint: (u, j) => BARK[j % 2] });
    const dye = [C.moss, C.butter, C.coral, C.leaf, C.terra, C.butter, C.moss, C.coral];
    for (let i = 0; i < 7; i++) k.at(0, 0.2 + i * 0.125, 0, { ry: i * 0.84 }, () => { const L = 0.28 - i * 0.008; k.sheet(5, 4, (u, v) => { const z = v * 2 - 1, w = 0.125 * sin(PI * min(1, 0.1 + u * 0.9)) ** 0.7; return [0.02 + u * L, 0.07 * z * z * sin(PI * u) - 0.05 * u + 0.03 * u * u, z * w]; }, null, { dye: (u, v) => (abs(v - 0.5) < 0.1 ? mix(dye[i], C.milk, 0.5) : dye[i]) }); });
    for (const [i, u] of [[6, 0.55], [5, 0.5], [3, 0.6], [1, 0.5]]) { const a = i * 0.84; acorn(k, cos(a) * (0.02 + u * 0.25), 0.2 + i * 0.125 + 0.018, -sin(a) * (0.02 + u * 0.25), 0.036, { rz: 1.3, ry: a }); } for (const [a, r] of [[0.5, 0.16], [1.1, 0.19], [3.6, 0.17]]) acorn(k, sin(a) * r, 0.068, cos(a) * r, 0.03, { rz: 1.35, ry: a });
    for (let i = 0; i < 5; i++) k.leaf(0, 1.09, 0, 0.14, 0.075, i * TAU / 5, 0.75, GREEN[i % 3]); k.bead(0, 1.12, 0, 0.032, C.berry); squirrel(k, 0.05, 0.04, 0.155, 0.52, { ry: 0.3 });
  };
  const bird = (k, x, y, z, c, o = {}) => k.at(x, y, z, o, () => { k.bead(0, 0.03, 0, [0.033, 0.031, 0.04], c); k.bead(0, 0.066, 0.016, [0.025, 0.024, 0.025], c); k.bead(0, 0.026, 0.017, [0.025, 0.024, 0.026], C.milk); for (const q of [-1, 1]) { chip(k, q * 0.014, 0.072, 0.036, [0.005, 0.006, 0.004], C.ink); k.leaf(q * 0.028, 0.036, 0.012, 0.05, 0.028, PI / 2, -0.1, mix(c, C.cocoa, 0.3)); } k.leaf(0, 0.063, 0.036, 0.02, 0.012, -PI / 2, 0, C.sun); k.leaf(0, 0.034, -0.03, 0.05, 0.028, PI / 2, 0.3, mix(c, C.cocoa, 0.3)); });
  M.forest_clock = k => {
    // A nesting box that tells the time; the cones are its weights.
    k.box(0, -0.05, 0.075, 0.34, 0.27, 0.15, C.pale, { r: 0.016 }); k.flat([[-0.17, 0], [0.17, 0], [0, 0.17]], 0, 0.215, 0, C.pale, { deep: 0.15 }); for (let i = 0; i < 2; i++) k.box(0, 0.035 + i * 0.09, 0.151, 0.33, 0.005, 0.002, C.honey, { r: 0 });
    for (const q of [-1, 1]) { k.at(q * 0.11, 0.315, 0.09, { rz: -q * 0.78 }, () => { k.box(0, -0.018, 0, 0.32, 0.036, 0.22, BARK[0], { r: 0.012 }); for (let i = 0; i < 5; i++) moss(k, -0.11 + i * 0.056, 0.02, 0.07 * (i % 2 ? 1 : -0.6), 0.042, 0.022, 0.05, i + 1); }); k.at(q * 0.09, -0.06, 0.06, {}, () => { k.rod([0, 0, 0], [0, q > 0 ? -0.2 : -0.11, 0], 0.005, BRASS, { seg: 4 }); cone(k, 0, q > 0 ? -0.24 : -0.15, 0, 0.038); }); }
    coin(k, 0, 0.1, 0.148, 0.115, 0.014, C.honey, 22); coin(k, 0, 0.1, 0.16, 0.098, 0.006, C.milk, 22); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; chip(k, sin(a) * 0.082, 0.1 + cos(a) * 0.082, 0.167, i % 3 ? 0.0055 : 0.011, i % 3 ? C.honey : C.fern); }
    for (const [a, l, w] of [[-1.05, 0.045, 0.013], [0.85, 0.066, 0.009]]) k.at(0, 0.1, 0.169, { rz: a }, () => k.leaf(0, -0.005, 0, l + 0.01, w * 2.6, 0, PI / 2, C.cocoa)); k.bead(0, 0.1, 0.175, 0.011, C.coral);
    k.rod([0, -0.022, 0.15], [0, -0.022, 0.235], 0.009, C.walnut, { seg: 6 }); bird(k, 0, -0.018, 0.205, C.coral, { ry: 0.45 }); k.flat(oak(0.13), -0.015, 0.345, 0.2, C.leaf, { deep: 0.01, rz: 0.9 }); k.flat(oak(0.13), 0.015, 0.345, 0.204, C.moss, { deep: 0.01, rz: -0.9 }); acorn(k, 0, 0.345, 0.222, 0.03, { rx: PI });
  };
  M.forest_mobile = k => {
    limb(k, [[-0.5, 0.25, 0.055], [-0.22, 0.285, 0.05], [0.08, 0.25, 0.06], [0.34, 0.29, 0.05], [0.5, 0.27, 0.055]], u => 0.021 - 0.011 * u, null, { along: 14, seg: 6, paint: (u, j) => BARK[j % 2] }); limb(k, [[0.24, 0.27, 0.055], [0.34, 0.34, 0.06], [0.42, 0.37, 0.06]], taper(0.011, 0.005), BARK[0], { along: 4, seg: 5 }); coin(k, 0, 0.4, 0, 0.018, 0.04, BRASS, 8);
    for (const x of [-0.34, 0.3]) k.rod([x, 0.28, 0.053], [0, 0.4, 0.03], 0.004, C.oat, { seg: 4 });
    // Cones, acorns, leaves, each on a thread of its own.
    const hang = (x, y, l, f) => { k.rod([x, y, 0.055], [x, y - l, 0.055], 0.0035, C.oat, { seg: 3 }); f(x, y - l); };
    hang(-0.4, 0.27, 0.24, (x, y) => { cone(k, x, y - 0.03, 0.055, 0.05); k.bead(x, y + 0.1, 0.055, 0.018, C.coral); }); hang(-0.2, 0.28, 0.4, (x, y) => { k.flat(oak(0.17), x, y, 0.05, C.terra, { deep: 0.01, rz: PI }); acorn(k, x, y + 0.18, 0.055, 0.032); });
    hang(0.0, 0.26, 0.25, (x, y) => { cone(k, x, y - 0.04, 0.055, 0.062); k.bead(x, y + 0.11, 0.055, 0.02, C.butter); }); hang(0.19, 0.265, 0.44, (x, y) => { acorn(k, x, y - 0.035, 0.055, 0.042); k.flat(oak(0.14), x, y + 0.24, 0.05, C.moss, { deep: 0.01, rz: PI }); k.bead(x, y + 0.29, 0.055, 0.016, C.coral); });
    hang(0.4, 0.285, 0.21, (x, y) => { k.flat(oak(0.17), x, y, 0.05, C.butter, { deep: 0.01, rz: PI }); }); for (const [x, t, c] of [[-0.48, 2.4, C.leaf], [-0.42, 1.2, C.moss], [0.42, 0.6, C.leaf], [0.36, 1.6, C.moss]]) k.leaf(x, x < 0 ? 0.26 : 0.345, 0.06, 0.12, 0.065, 0, t, c); bird(k, -0.07, 0.277, 0.055, C.sky, { ry: 0.4 });
  };
  M.forest_moss = k => {
    // A piece of the forest floor in a ring of bark.
    k.at(0, 0, 0, { rx: PI / 2 }, () => furrowed(k, [[0.338, 0], [0.348, 0.045], [0.315, 0.08], [0.28, 0.07], [0.272, 0.02]], 0, 0, 0, { seg: 32, deep: 0.01 })); coin(k, 0, 0, 0, 0.285, 0.024, C.fern, 24);
    for (const [x, y, r, i] of [[-0.14, -0.12, 0.13, 1], [0.05, -0.16, 0.12, 2], [0.18, -0.06, 0.11, 1], [-0.19, 0.05, 0.1, 2], [-0.04, 0.02, 0.13, 3], [0.13, 0.09, 0.11, 2], [-0.1, 0.17, 0.095, 1], [0.06, 0.2, 0.08, 3]]) k.bead(x, y, 0.026, [r, r * 0.92, r * 0.5], [C.fern, C.leaf, C.moss, 0xa6cf6c][i]);
    for (const [x, y, h, c, t] of [[-0.06, -0.06, 0.2, C.coral, 0.15], [0.06, -0.09, 0.14, C.coral, -0.25], [-0.15, -0.1, 0.11, C.butter, 0.3]]) k.at(x, y, 0.085, { rz: t }, () => toadstool(k, 0, 0, h, c));
    for (const [x, y, t] of [[0.16, 0.05, 0.9], [0.16, 0.05, 1.5], [0.16, 0.05, 0.3], [-0.14, 0.13, 1.5], [-0.14, 0.13, 2.2]]) k.leaf(x, y, 0.07, 0.15, 0.06, 0, t, t > 1.4 ? C.fern : C.leaf); for (const [x, y, r] of [[0.03, 0.17, 0.034], [-0.05, 0.21, 0.026], [0.19, -0.12, 0.03]]) flower5(k, x, y, 0.085, r, C.milk); snail(k, 0.1, 0.322, 0.05, 0.75, { rz: -0.28 });
  };
  M.forest_rug = k => {
    // Moss as it spreads: three greens one on the other, a path of leaves, two toadstools and some clover.
    const patch = (r, n, wob, t) => circle(r, n, wob, t).map(p => [p[0], p[1] * 0.72]); felt(k, patch(0.95, 46, 0.055, 0.6), 0, 0.008, C.fern); felt(k, patch(0.85, 42, 0.06, 0.9), 0.008, 0.003, C.leaf); felt(k, patch(0.5, 30, 0.09, 2.2), 0.011, 0.003, C.moss, -0.22, 0.06); felt(k, patch(0.27, 22, 0.1, 0.4), 0.011, 0.003, C.moss, 0.5, -0.16); felt(k, patch(0.2, 18, 0.1, 1.4), 0.014, 0.002, 0xd5e9a4, -0.36, 0.1);
    for (const [x, z, t, c, l] of [[0.1, 0.44, -0.5, C.terra, 0.24], [0.5, 0.22, 0.9, C.butter, 0.22], [-0.66, -0.16, 2.4, C.coral, 0.22], [0.16, -0.4, -2.2, C.butter, 0.2]]) { felt(k, oak(l), 0.014, 0.003, c, x, z, t); k.at(x, 0.0174, z, { ry: t }, () => k.box(0, 0, -l * 0.45, 0.008, 0.001, l * 0.8, C.cream, { r: 0 })); }
    for (const [x, z, s, t] of [[-0.16, -0.06, 1, 0.25], [0.02, 0.05, 0.68, -0.3]]) k.at(x, 0.014, z, { ry: t, s: [s, 1, s] }, () => { felt(k, [[-0.035, -0.14], [0.035, -0.14], [0.026, 0.03], [-0.026, 0.03]], 0, 0.003, C.milk); felt(k, Array.from({ length: 13 }, (_, i) => [cos(i / 12 * PI) * 0.12, 0.01 + sin(i / 12 * PI) * 0.115]), 0.003, 0.003, C.coral); for (const [a, b, r] of [[-0.05, 0.05, 0.02], [0.035, 0.085, 0.022], [0.066, 0.035, 0.014]]) felt(k, circle(r, 9), 0.006, 0.0015, C.milk, a, -b); });
    for (const [x, z, t] of [[0.42, -0.14, 0.2], [0.58, -0.2, 0.8], [-0.45, 0.28, 0.5]]) { for (let i = 0; i < 3; i++) { const a = t + i * TAU / 3; felt(k, circle(0.032, 9), 0.0145, 0.0025, C.fern, x + sin(a) * 0.034, z + cos(a) * 0.034); } }
  };
  papers.paper_forest = [0xffffff, 1.8, (g, S) => {
    // Trees far off in the morning, one row behind the other.
    g.fillStyle = '#f5f2df'; g.fillRect(0, 0, S, S); const wrap = f => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) f(a, b); };
    const tree = (x, y, h, c, trunk, fir) => wrap((a, b) => { const X = x * S + a, Y = y * S + b, H = h * S; g.fillStyle = trunk; g.fillRect(X - H * 0.025, Y - H * 0.42, H * 0.05, H * 0.42); g.fillStyle = c; if (fir) for (let i = 0; i < 3; i++) { const w = H * (0.25 - i * 0.055), t = Y - H * (0.22 + i * 0.22); g.beginPath(); g.moveTo(X - w, t); g.quadraticCurveTo(X, t + H * 0.05, X + w, t); g.quadraticCurveTo(X + w * 0.2, t - H * 0.17, X, t - H * 0.34); g.quadraticCurveTo(X - w * 0.2, t - H * 0.17, X - w, t); g.fill(); } else { g.beginPath(); g.ellipse(X, Y - H * 0.62, H * 0.23, H * 0.36, 0, 0, TAU); g.fill(); } });
    for (const [x, y, h, c, t, f] of [[0.06, 0.3, 0.27, '#e6ead0', '#e8dfc6', 1], [0.31, 0.27, 0.24, '#e9ecd6', '#e8dfc6', 0], [0.56, 0.31, 0.28, '#e6ead0', '#e8dfc6', 1], [0.81, 0.28, 0.25, '#e9ecd6', '#e8dfc6', 0], [0.19, 0.5, 0.33, '#d7e0bb', '#dfd0b0', 0], [0.44, 0.53, 0.35, '#d2dcb8', '#dfd0b0', 1], [0.7, 0.5, 0.31, '#d7e0bb', '#dfd0b0', 0], [0.94, 0.54, 0.34, '#d2dcb8', '#dfd0b0', 1], [0.08, 0.84, 0.34, '#d7e0bb', '#dfd0b0', 0], [0.33, 0.87, 0.33, '#dbe3c2', '#dfd0b0', 1], [0.6, 0.84, 0.36, '#d2dcb8', '#dfd0b0', 0], [0.84, 0.88, 0.33, '#dbe3c2', '#dfd0b0', 1]]) tree(x, y, h, c, t, f);
    // A fawn looks out from between them; and toadstools.
    wrap((a, b) => { const X = 0.315 * S + a, Y = 0.5 * S + b, u = S / 512; g.fillStyle = '#ecd2ae'; g.beginPath(); g.ellipse(X, Y - 15 * u, 15 * u, 9 * u, 0, 0, TAU); g.fill(); for (const q of [-10, -5, 5, 10]) g.fillRect(X + q * u - 1.5 * u, Y - 12 * u, 3 * u, 13 * u); g.beginPath(); g.ellipse(X + 15 * u, Y - 31 * u, 7.5 * u, 6.5 * u, -0.3, 0, TAU); g.fill(); g.fillRect(X + 9 * u, Y - 30 * u, 6 * u, 15 * u); for (const q of [-1, 1]) { g.beginPath(); g.ellipse(X + 13 * u + q * 5 * u, Y - 40 * u, 2.4 * u, 5 * u, q * 0.5, 0, TAU); g.fill(); } brush.dot(g, X + 17 * u, Y - 32 * u, 1.3 * u, '#b08d68'); for (const [x, y] of [[-7, -18], [0, -19], [-3, -13]]) brush.dot(g, X + x * u, Y + y * u, 1.5 * u, '#faf0dd'); });
    for (const [x, y, k] of [[0.47, 0.86, 1], [0.72, 0.87, 0.8], [0.06, 0.52, 0.8], [0.57, 0.52, 0.9]]) wrap((a, b) => { const X = x * S + a, Y = y * S + b, u = S / 512 * k; g.fillStyle = '#fbf6e8'; g.fillRect(X - 2.5 * u, Y - 9 * u, 5 * u, 10 * u); g.fillStyle = '#f3c8b4'; g.beginPath(); g.arc(X, Y - 8 * u, 9 * u, PI, TAU); g.fill(); });
  }];
  papers.boards_rings = [0xffffff, 1.3, (g, S) => {
    // Logs sawn across and set close together, small ones where there is a gap.
    g.fillStyle = '#c9a06e'; g.fillRect(0, 0, S, S); const face = (x, y, r, t) => brush.tiled(S, (a, b) => { const X = x * S + a, Y = y * S + b, R = r * S, ring = (q, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 26; i++) { const e = i / 26 * TAU, w = R * q * (1 + 0.035 * sin(e * 3 + t) + 0.02 * sin(e * 5 + t * 2)); g[i ? 'lineTo' : 'moveTo'](X + cos(e) * w, Y + sin(e) * w); } g.fill(); }, base = ['#f0cd9a', '#ebc48d', '#f4d6a8'][Math.round(t * 7) % 3]; ring(1, '#a87a52'); ring(0.93, base); for (const q of [0.76, 0.56, 0.37, 0.19]) { ring(q, '#dfb27a'); ring(q - 0.045, base); } ring(0.07, '#c99a63'); g.strokeStyle = '#d6a76e'; g.lineWidth = S / 420; g.beginPath(); g.moveTo(X + cos(t * 3) * R * 0.3, Y + sin(t * 3) * R * 0.3); g.lineTo(X + cos(t * 3) * R * 0.88, Y + sin(t * 3) * R * 0.88); g.stroke(); });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) face((i + (j % 2 ? 0.5 : 0) + 0.25) / 4, (j + 0.5) / 4, 0.122 + 0.008 * sin(i * 5 + j * 3), i * 1.7 + j * 2.3 + 0.4);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) face((i + (j % 2 ? 0 : 0.5) + 0.25) / 4, (j + 0.18) / 4, 0.022, i + j * 2 + 1); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (const q of [0]) face((i + (j % 2 ? 0.5 : 0) + 0.75 - 0.5 * q) / 4 - 0.125 + 0.125, (j + 0.5) / 4, 0.0, 1);
  }];

  // ---- for the yard ----
  M.forest_bench = k => {
    // Two stones, and on them moss as deep as a cushion. The back is what the wind brought down, woven together.
    for (const q of [-1, 1]) { k.bead(q * 0.44, 0.15, 0, [0.24, 0.19, 0.21], STONE[q > 0 ? 0 : 1], { ry: q }); chip(k, q * 0.24, 0.04, 0.13, [0.07, 0.05, 0.06], STONE[2]); }
    k.box(0, 0.285, 0, 1.38, 0.07, 0.44, BARK[0], { r: 0.03 }); k.puff(0, 0.315, 0, 1.44, 0.105, 0.5, C.moss, { e: 0.4, seg: 14, rows: 5 }); [[-0.6, 1], [-0.38, 3], [-0.1, 1], [0.2, 3], [0.46, 1], [0.64, 3]].forEach(([x, i]) => moss(k, x, 0.345, 0.225, 0.11, 0.055, 0.05, i));
    for (const q of [-1, 1]) limb(k, [[q * 0.6, 0.3, -0.19], [q * 0.66, 0.6, -0.24], [q * 0.56, 0.86, -0.27]], taper(0.036, 0.02), BARK[0], { along: 5, seg: 5 });
    limb(k, [[-0.72, 0.76, -0.25], [-0.3, 0.88, -0.27], [0.2, 0.84, -0.27], [0.73, 0.8, -0.25]], 0.024, BARK[1], { along: 8, seg: 5 }); limb(k, [[-0.68, 0.56, -0.235], [0, 0.6, -0.25], [0.7, 0.55, -0.235]], 0.018, BARK[0], { along: 6, seg: 4 }); for (let i = 0; i < 6; i++) { const x = -0.42 + i * 0.168; k.rod([x + (i % 2 ? 0.06 : -0.05), 0.36, -0.215], [x - (i % 2 ? 0.05 : -0.04), 0.89, -0.275], 0.014, BARK[i % 2], { seg: 4, open: true }); }
    for (const [x, y, t] of [[-0.66, 0.79, 2.3], [-0.5, 0.84, 0.7], [0.66, 0.82, 0.5], [0.5, 0.84, 2.3], [0.1, 0.87, 1.2], [-0.12, 0.88, 2.0]]) k.leaf(x, y, -0.255, 0.14, 0.075, 0, t, x > 0 ? C.leaf : C.fern); flower5(k, 0.3, 0.86, -0.24, 0.05, C.milk); flower5(k, -0.34, 0.87, -0.245, 0.045, C.pink);
    toadstool(k, 0.57, 0.16, 0.12, C.coral, 0, { spots: false }); snail(k, 0.62, 0.41, 0.06, 0.8, { ry: 0.5 }); for (const x of [-0.34, 0.34]) k.seat(x, 0.05);
  };
  const flower5 = (k, x, y, z, r, c, o = {}) => k.at(x, y, z, o, () => { k.flat(petals(r, 5, 3, 0.34), 0, 0, 0, c); chip(k, 0, 0, r * 0.1, [r * 0.32, r * 0.32, r * 0.2], C.sun); });
  M.forest_treehouse = k => {
    // A house in a tree, for somebody the size of a squirrel, or for the squirrel.
    limb(k, [[0.06, 0, 0], [0.02, 0.3, 0], [0.0, 0.62, -0.02], [0.03, 0.9, -0.04]], u => 0.16 - 0.17 * u + 0.1 * u * u, null, { along: 5, seg: 10, paint: (u, j) => BARK[j % 2] }); for (const a of [0.9, 2.6, 4.2, 5.5]) limb(k, [[0.05 + sin(a) * 0.08, 0.14, cos(a) * 0.08], [0.05 + sin(a) * 0.27, 0.015, cos(a) * 0.25]], taper(0.07, 0.025), BARK[0], { along: 2, seg: 5 });
    for (const q of [-1, 1]) k.rod([q * 0.04, 0.6, 0], [q * 0.36, 0.86, 0.1], 0.035, BARK[1], { seg: 5, open: true });
    k.box(0, 0.86, 0.04, 0.94, 0.05, 0.74, C.honey, { r: 0 }); for (const [x, z] of [[-0.44, 0.38], [0.44, 0.38], [-0.14, 0.38]]) k.rod([x, 0.9, z], [x, 1.07, z], 0.016, BARK[0], { seg: 4 }); k.rod([-0.45, 1.06, 0.38], [-0.13, 1.06, 0.38], 0.014, BARK[1], { seg: 4 }); for (const q of [-1, 1]) k.rod([q * 0.44, 1.06, 0.39], [q * 0.44, 1.06, -0.2], 0.014, BARK[1], { seg: 4 });
    // The house: a door, a round window with a light in it, a roof of leaves laid like shingles.
    k.box(-0.02, 0.91, -0.03, 0.56, 0.4, 0.46, C.pale, { r: 0 }); k.flat([[-0.28, 0], [0.28, 0], [0, 0.24]], -0.02, 1.31, -0.26, C.pale, { deep: 0.46 });
    for (const q of [-1, 1]) for (let i = 0; i < 2; i++) k.at(-0.02 + q * (0.115 + i * 0.165), 1.5 - i * 0.145, -0.03, { rz: -q * 0.72 }, () => k.box(0, -0.02 + i * -0.01, 0, 0.25, 0.045, 0.62, i ? C.fern : C.leaf, { r: 0 })); k.rod([-0.02, 1.565, -0.34], [-0.02, 1.565, 0.28], 0.032, C.moss, { seg: 6 });
    k.flat([[-0.075, 0], [0.075, 0], [0.075, 0.18], [0.045, 0.235], [0, 0.25], [-0.045, 0.235], [-0.075, 0.18]], 0.12, 0.912, 0.201, C.coral, { deep: 0.014 }); chip(k, 0.075, 1.02, 0.222, 0.013, BRASS); coin(k, -0.15, 1.14, 0.196, 0.078, 0.014, C.walnut, 10); coin(k, -0.15, 1.14, 0.206, 0.058, 0.008, 0xffe08a, 10); k.box(-0.15, 1.085, 0.216, 0.012, 0.11, 0.004, C.walnut, { r: 0 }); k.heart(-0.02, 1.39, 0.2, 0.032, C.coral, { n: 9, deep: 0.01 });
    // A ladder, a lantern, and the rest of the tree.
    for (const q of [-1, 1]) k.rod([0.24 + q * 0.085, 0, 0.56], [0.24 + q * 0.085, 0.93, 0.41], 0.015, C.honey, { seg: 4, open: true }); for (let i = 0; i < 4; i++) k.rod([0.155, 0.16 + i * 0.2, 0.535 - i * 0.032], [0.325, 0.16 + i * 0.2, 0.535 - i * 0.032], 0.012, C.pale, { seg: 4, open: true }); k.bead(0.37, 1.22, 0.24, [0.042, 0.055, 0.042], 0xffe9a6); k.rod([0.37, 1.26, 0.24], [0.2, 1.37, 0.2], 0.008, C.walnut, { seg: 3, open: true });
    limb(k, [[0.03, 0.85, -0.2], [0.0, 1.3, -0.33], [0.02, 1.7, -0.25]], taper(0.07, 0.04), BARK[0], { along: 4, seg: 6 }); for (const [x, y, z, r, i] of [[-0.34, 1.64, -0.2, 0.25, 1], [0.34, 1.68, -0.2, 0.26, 0], [0.0, 1.86, -0.16, 0.29, 2]]) k.ball(x, y, z, r, r * 0.74, r * 0.8, GREEN[i], { seg: 7 });
  };
  M.forest_spring = k => {
    // Water that comes out of the hill by itself: along half a log and into a ring of stones.
    k.flat(circle(0.37, 16), 0, 0.1, 0.16, C.blue, { rx: -PI / 2, s: [1.14, 0.8, 1] }); k.flat(circle(0.27, 14), 0.02, 0.106, 0.17, C.sky, { rx: -PI / 2, s: [1.14, 0.8, 1] }); k.flat(circle(0.1, 10), 0.0, 0.112, 0.13, C.milk, { rx: -PI / 2 });
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.15, back = cos(a) < -0.35; chip2(k, sin(a) * 0.49, 0.06, 0.16 + cos(a) * 0.36, [0.14 + (i % 2) * 0.015, back ? 0.13 : 0.085 + (i % 3) * 0.01, 0.1], STONE[i % 3], a); }
    for (const [x, y, z, r, i] of [[-0.28, 0.2, -0.24, 0.2, 1], [0.27, 0.19, -0.25, 0.21, 0], [0.0, 0.26, -0.28, 0.22, 2], [-0.13, 0.46, -0.29, 0.14, 0], [0.16, 0.45, -0.29, 0.13, 1]]) chip2(k, x, y, z, [r, r * 0.85, r * 0.72], STONE[i], i);
    k.at(0, 0.43, -0.12, { rx: 0.16 }, () => { const half = (r, n) => Array.from({ length: n + 1 }, (_, i) => [cos(PI + i / n * PI) * r, sin(PI + i / n * PI) * r]); k.flat([...half(0.085, 7), ...half(0.06, 5).reverse()], 0, 0.02, -0.16, BARK[0], { deep: 0.4 }); k.flat([...half(0.084, 7), ...half(0.061, 5).reverse()], 0, 0.02, 0.2405, CUT); k.box(0, -0.014, 0.04, 0.1, 0.006, 0.4, C.sky, { r: 0 }); });
    limb(k, [[0, 0.385, 0.1], [0, 0.35, 0.155], [0, 0.1, 0.17]], u => 0.042 - 0.014 * sin(u * PI), null, { along: 5, seg: 6, paint: (u, j) => (j % 3 ? C.sky : C.milk) }); for (const [x, z] of [[-0.07, 0.19], [0.06, 0.22], [0.01, 0.1]]) chip(k, x, 0.14, z, 0.018, C.milk);
    // Moss, a fern, and a gourd to drink from, cut in half.
    for (const [x, y, z, r, i] of [[-0.2, 0.36, -0.2, 0.1, 2], [0.24, 0.35, -0.2, 0.1, 1], [0.02, 0.5, -0.25, 0.11, 2], [-0.42, 0.1, 0.06, 0.08, 1], [0.44, 0.1, 0.3, 0.075, 2]]) moss(k, x, y, z, r, r * 0.5, r * 0.8, i); for (const [a, l] of [[-0.5, 0.3], [-1.5, 0.27], [0.6, 0.26], [-2.5, 0.22]]) { k.leaf(-0.36, 0.2, -0.16, l, 0.075, -a + 1, 0.85, a < -1 ? C.fern : C.leaf); } for (const [a, l] of [[0, 0.24], [1.2, 0.2], [2.4, 0.22]]) k.leaf(0.2, 0.52, -0.3, l, 0.06, a, 1.0, GREEN[a > 1 ? 1 : 0]);
    k.at(0.31, 0.125, 0.4, { ry: 0.7, rz: 0.06 }, () => { k.turn([[0, 0], [0.05, 0.015], [0.07, 0.05], [0.06, 0.05], [0, 0.03]], C.pale, 0, 0, 0, { seg: 9 }); limb(k, [[0.06, 0.045, 0], [0.13, 0.055, 0], [0.19, 0.05, 0]], taper(0.022, 0.014), C.pale, { along: 3, seg: 5 }); }); toadstool(k, -0.47, 0.32, 0.1, C.coral, 0, { spots: false });
  };
  // A stone with edges one can still see: twenty faces, for where there are many.
  const chip2 = (k, x, y, z, r, c, t = 0) => k.put(lump(k.THREE), c, x, y, z, { s: r, ry: t });
  M.forest_store = k => {
    // The winter's acorns, in an old stump with a door and a roof. Nobody has thought of shutting the door.
    furrowed(k, [[0.34, 0], [0.29, 0.06], [0.265, 0.2], [0.265, 0.44]], 0, 0, 0, { seg: 14, deep: 0.03, s: [1, 1, 0.94] }); k.turn([[0.25, 0.4], [0.36, 0.385], [0.37, 0.42], [0.28, 0.53], [0.14, 0.61], [0, 0.63]], C.fern, 0, 0, 0, { seg: 12 }); for (const [a, r, y, i] of [[0.5, 0.31, 0.47, 2], [-0.9, 0.32, 0.46, 3], [2.4, 0.29, 0.49, 3]]) moss(k, sin(a) * r, y, cos(a) * r, 0.085, 0.04, 0.075, i);
    k.at(0, 0.03, 0.232, {}, () => { const arch = (w, h) => [[-w, 0], [w, 0], ...Array.from({ length: 7 }, (_, i) => [cos(i / 6 * PI) * w, h - w + sin(i / 6 * PI) * w])]; k.flat(arch(0.145, 0.33), 0, 0, 0, C.honey, { deep: 0.045 }); k.flat(arch(0.112, 0.295), 0, 0, 0.048, INSIDE); });
    k.at(0.15, 0.03, 0.27, { ry: -0.85 }, () => { k.flat([[0, 0], [0.19, 0], [0.19, 0.19], [0.15, 0.27], [0.095, 0.29], [0.04, 0.27], [0, 0.19]], 0, 0, 0, C.coral, { deep: 0.02 }); k.box(0.095, 0.07, 0.02, 0.18, 0.02, 0.006, C.cream, { r: 0 }); chip(k, 0.16, 0.14, 0.028, 0.014, BRASS); });
    // They have run out of the door.
    for (const [x, y, z, t, a] of [[-0.055, 0.065, 0.3, 1.2, 0.4], [0.055, 0.065, 0.31, -1, 1.4], [0.0, 0.15, 0.285, 0.4, 0], [-0.06, 0.04, 0.43, 1.4, 1]]) acorn(k, x, y, z, 0.053, { rz: t, ry: a, c: a > 1 ? 0xe3ac6c : C.honey });
    squirrel(k, -0.02, 0.6, 0.03, 0.76, { ry: 1.0, few: true }); toadstool(k, -0.32, 0.18, 0.11, C.butter, 0, { spots: false });
  };

  FENCES.fence_twig = (THREE, o, line, r) => {
    // Forked sticks, and between them more sticks crossing as they like.
    const list = posts(line, 0.84); let n = 0; const stick = (a, b, q, c) => { const g = new THREE.CylinderGeometry(q * 0.75, q, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 5, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())); o.add(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
    for (const [x, z] of list) { o.cyl(x, 0.16, z, 0.036, 0.046, 0.32, BARK[0], { seg: 6, open: true }); for (const q of [-1, 1]) stick([x, 0.28, z], [x + q * 0.055, 0.42, z + q * 0.03], 0.026, BARK[n++ % 2]); }
    spans(list, (x, z, turn, w, [a, b], [c, d]) => {
      const at = (t, y, e = 0) => [a + (c - a) * t + sin(turn) * e, y, b + (d - b) * t + cos(turn) * e], sway = () => (r() - 0.5) * 0.05; stick(at(-0.04, 0.3 + sway()), at(1.04, 0.31 + sway()), 0.023, BARK[1]);
      for (let i = 0; i < 3; i++) { stick(at(i / 3 + 0.01, 0.02, 0.022), at(i / 3 + 0.36, 0.38 + sway(), 0.022), 0.02, 0xc79a72); stick(at(i / 3 + 0.33, 0.02, -0.022), at(i / 3 - 0.01, 0.38 + sway(), -0.022), 0.02, BARK[1]); }
      for (let i = 0; i < 3; i++) { const [X, Y, Z] = at(0.2 + i * 0.3, 0.33 + sway(), 0.035); o.add(new THREE.OctahedronGeometry(1, 0), GREEN[n++ % 3], X, Y, Z, { ry: turn, rz: (i - 1) * 0.7 + 0.3, scale: [0.068, 0.034, 0.014] }); }
    });
  };
  STEPS.steps_slice = (THREE, o, a, b, r) => along(a, b, 0.5, (d, n) => {
    // Slices of trees, large and small, as they came off the saw.
    const one = (x, z, w, t) => { o.cyl(x, 0.02, z, w, w * 1.03, 0.04, BARK[n % 2], { seg: 13, ry: t }); [[0.9, CUT], [0.66, 0xe2b078], [0.58, 0xf7dcb2], [0.3, 0xe2b078], [0.2, CUT]].forEach(([q, c], i) => o.add(new THREE.CircleGeometry(w * q, 12).rotateX(-PI / 2), c, x + (1 - q) * 0.012, 0.0412 + i * 0.0018, z, { ry: t })); };
    const q = n % 2 ? 1 : -1, z = OUT - d; one(q * 0.07, z, 0.215 + r() * 0.02, r() * 6); one(-q * 0.27, z + 0.06, 0.105 + r() * 0.015, r() * 6); o.add(lump(THREE), GREEN[n % 3], q * 0.31, 0.014, z + 0.1, { scale: [0.055, 0.026, 0.05] });
  });
  GATES.gate_branch = (THREE, o, plain, z) => {
    // Two old boughs have grown toward one another until they met. whole: they are one thing.
    const add = (pts, rad, how) => { const [g, paint] = branch(THREE, pts, rad, null, { paint: (u, j) => BARK[j % 2], ...how }); o.add(g, null, 0, 0, z, { paint }); };
    add([[-0.84, 0, 0], [-0.75, 0.55, 0.01], [-0.83, 1.15, 0], [-0.74, 1.7, 0.01], [-0.42, 2.12, 0], [0.1, 2.26, 0.03]], u => 0.088 - 0.05 * u, { along: 13, seg: 8 }); add([[0.84, 0, 0], [0.79, 0.5, 0], [0.74, 1.05, 0.01], [0.8, 1.6, 0], [0.48, 2.1, 0], [-0.08, 2.3, -0.03]], u => 0.088 - 0.05 * u, { along: 13, seg: 8 });
    for (const q of [-1, 1]) { add([[q * 0.78, 1.25, 0], [q * 0.95, 1.45, 0.03], [q * 1.0, 1.62, 0.05]], taper(0.036, 0.014), { along: 4, seg: 5 }); for (const [x, e] of [[1.0, 0.1], [0.72, 0.16]]) add([[q * 0.82, 0.16, 0], [q * x, 0.02, e]], taper(0.06, 0.02), { along: 2, seg: 5 }); }
    // Leaves above, where the two meet, and moss at their feet.
    const tuft = (x, y, d, r, i) => o.add(lump(THREE, r > 0.13 ? 1 : 0), GREEN[i % 3], x, y, z + d, { scale: [r, r * 0.7, r * 0.8] }); [[-0.62, 2.1, 0, 0.2, 1], [-0.34, 2.28, 0.03, 0.22, 0], [0, 2.38, 0, 0.23, 2], [0.34, 2.3, 0.02, 0.21, 1], [0.62, 2.12, 0, 0.2, 0], [-1.0, 1.68, 0.05, 0.12, 2], [1.0, 1.68, 0.05, 0.12, 2], [-0.88, 1.2, 0.05, 0.09, 0], [0.9, 0.95, 0.05, 0.085, 1]].forEach(v => tuft(...v)); for (const [x, d, r, i] of [[-0.92, 0.12, 0.1, 2], [-0.74, 0.14, 0.08, 1], [0.9, 0.13, 0.1, 1], [0.76, 0.15, 0.075, 2]]) tuft(x, 0.04, d, r, i);
    // Two acorns and a cone hang from it, above everybody's head.
    for (const [x, y, c] of [[-0.3, 2.06, 0], [0.3, 2.06, 0], [0, 2.1, 1]]) { if (c) o.lathe([[0.001, -0.075], [0.045, -0.05], [0.032, -0.03], [0.055, 0], [0.04, 0.02], [0.045, 0.045], [0.001, 0.07]], 0xc08f66, x, y, z + 0.1, { seg: 9 }); else { o.add(lump(THREE, 1), C.honey, x, y, z + 0.08, { scale: [0.046, 0.062, 0.046] }); o.add(lump(THREE, 0), BARK[0], x, y + 0.036, z + 0.08, { scale: [0.06, 0.032, 0.06] }); } o.cyl(x, y + 0.1, z + 0.085, 0.006, 0.006, 0.12, 0xc08f66, { seg: 4, open: true }); }
    for (const [q, x, h] of [[-1, 0.66, 0.13], [1, 0.98, 0.11]]) { o.cyl(q * x, h * 0.4, z + 0.2, h * 0.14, h * 0.2, h * 0.8, C.milk, { seg: 6 }); o.lathe([[h * 0.1, h * 0.68], [h * 0.52, h * 0.64], [h * 0.42, h * 0.95], [0.001, h * 1.08]], C.coral, q * x, 0, z + 0.2, { seg: 9 }); }
  };
  GATES.gate_branch.whole = true;

  // ==================== of the café ====================
  // A cup, r its radius at the rim: what is in it, and with a saucer if it is to have one.
  function cup(k, x, y, z, r, c, o = {}) {
    k.at(x, y, z, { ry: o.ry || 0, rx: o.rx || 0, rz: o.rz || 0 }, () => {
      const up = o.saucer ? r * 0.16 : 0; if (o.saucer) k.turn([[0, 0], [r * 0.8, 0], [r * 1.5, r * 0.2], [r * 1.42, r * 0.24], [0, r * 0.12]], o.saucer, 0, 0, 0, { seg: o.seg || 11 });
      k.turn([[0, 0], [0.5, 0], [0.84, 0.36], [1, 1.05], [0.9, 1.05], [0.86, 0.86], [0, 0.86]].map(p => [p[0] * r, p[1] * r]), null, 0, up, 0, { seg: o.seg || 11, paint: (a, b, d) => (b > r * 0.8 && b < r * 0.9 && a * a + d * d < r * r * 0.78 ? o.fill || 0x8a5a3c : b > r * 0.9 ? mix(c, C.white, 0.5) : c) });
      if (o.handle !== false) k.tube([[r * 0.84, up + r * 0.82, 0], [r * 1.38, up + r * 0.78, 0], [r * 1.3, up + r * 0.35, 0], [r * 0.74, up + r * 0.32, 0]], r * 0.12, c, { along: 6, seg: 4 });
      if (o.foam) k.flat(heart(r * 0.46, 12), 0, up + r * 0.885, 0, C.milk, UP);
    });
  }
  // Bread: a crescent with its ridges, and a loaf with cuts in it.
  const croissant = (k, x, y, z, s, o = {}) => k.at(x, y, z, { ...o, s }, () => limb(k, Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 2.7; return [sin(a) * 0.1, 0.035, cos(a) * 0.085 - 0.04]; }), u => (0.014 + 0.036 * sin(PI * u) ** 0.9) * (1 + 0.13 * cos(u * TAU * 4.5)), null, { along: o.along || 14, seg: 6, paint: (u, j) => mix(CRUST, 0xf3c987, 0.5 + 0.5 * cos(u * TAU * 4.5)) }));
  const loaf = (k, x, y, z, l, r, c = CRUST, o = {}) => k.at(x, y, z, o, () => { k.bead(0, 0, 0, [l, r * 0.86, r], c); const n = l > r * 2.4 ? 4 : 3; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, e = Math.sqrt(1 - (t * 1.6) ** 2); chip(k, t * l * 1.6, r * 0.84 * e, 0, [l * 0.045 + r * 0.06, r * 0.07, r * 0.52], 0xfbe3b4, { ry: 0.5 }); } });
  // Stripes of cloth on a slant, from (y0, z0) at the wall down to (y1, z1), with round ends hanging down. n stripes, w wide altogether.
  function awning(k, w, n, y0, z0, y1, z1, drop, a = RED, b = C.milk, seg = 4, rows = 3) {
    for (let i = 0; i < n; i++) { const c = i % 2 ? b : a, x = -w / 2 + i * w / n; k.sheet(1, rows, (u, v) => [x + u * w / n, y0 + (y1 - y0) * v + 0.035 * sin(v * PI), z0 + (z1 - z0) * v], c); k.sheet(seg, 1, (u, v) => [x + u * w / n, y1 - v * (drop * (0.45 + 0.55 * sin(u * PI))), z1 + 0.004], c); }
  }
  // Cloth with red checks: darkest where two stripes cross. at(u, v) → [x, y, z], seen from the side v × u looks to.
  function checked(k, n, m, at, tone = [C.milk, 0xf7b9a9, RED]) {
    const T = k.THREE, pos = [], index = [], dye = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = pos.length / 3; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { pos.push(...at((i + a) / n, (j + b) / m)); dye.push(tone[(i % 2 ? 0 : 1) + (j % 2 ? 0 : 1)]); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); let c = 0; return k.put(g, null, 0, 0, 0, { paint: () => dye[c++] });
  }
  const beans = (k, list, s = 1) => { for (const [x, y, z, t] of list) k.at(x, y, z, { ry: t }, () => { k.bead(0, 0, 0, [0.02 * s, 0.011 * s, 0.0147 * s], 0x8a5638); chip(k, 0, 0.006 * s, 0, [0.017 * s, 0.006 * s, 0.003 * s], 0xd8a271); }); };

  M.cafe_barstool = k => {
    k.turn([[0, 0], [0.19, 0], [0.2, 0.012], [0.17, 0.03], [0.05, 0.05], [0.026, 0.08], [0.026, 0.3], [0.05, 0.325], [0.1, 0.34], [0, 0.34]], BRASS, 0, 0, 0, { seg: 20 }); k.ring(0, 0.15, 0, 0.145, 0.011, BRASS, { seg: 20, tube: 5 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.rod([0, 0.15, 0], [sin(a) * 0.145, 0.15, cos(a) * 0.145], 0.008, BRASS, { seg: 5 }); }
    k.turn([[0, 0.325], [0.16, 0.325], [0.196, 0.34], [0.2, 0.362], [0.19, 0.372]], C.walnut, 0, 0, 0, { seg: 22 }); k.turn([[0.186, 0.362], [0.2, 0.38], [0.192, 0.405], [0.15, 0.42], [0, 0.424]], RED, 0, 0, 0, { seg: 22 }); k.ring(0, 0.376, 0, 0.196, 0.008, C.cream, { seg: 22, tube: 4 }); k.bead(0, 0.424, 0, [0.02, 0.007, 0.02], C.cream);
    // A low padded back on three brass stems.
    const arc = (r, y) => Array.from({ length: 9 }, (_, i) => { const a = PI + (i / 8 - 0.5) * 2.5; return [sin(a) * r, y, cos(a) * r]; }); for (const a of [PI - 0.8, PI, PI + 0.8]) k.rod([sin(a) * 0.17, 0.35, cos(a) * 0.17], [sin(a) * 0.212, 0.67, cos(a) * 0.212], 0.011, BRASS, { seg: 6 });
    limb(k, arc(0.215, 0.685), u => 0.056 * max(0, sin(PI * u)) ** 0.3, null, { along: 16, seg: 8, paint: () => RED }); k.tube(arc(0.222, 0.742), 0.012, C.walnut, { along: 16, seg: 5 }); k.heart(0, 0.69, -0.148, 0.03, C.cream, { deep: 0.01 }); k.seat(0, 0);
  };
  M.cafe_chair = k => {
    // Bent wood: one rod goes up, over and down again, another inside it.
    k.ring(0, 0.385, 0, 0.215, 0.024, C.walnut, { seg: 24, tube: 7 }); k.turn([[0, 0.38], [0.2, 0.38], [0.205, 0.405], [0.17, 0.418], [0, 0.42]], null, 0, 0, 0, { seg: 22, paint: (x, y, z) => ((Math.round(x * 24) + Math.round(z * 24)) % 2 ? C.pale : C.oat) });
    for (const q of [-1, 1]) { k.tube([[q * 0.15, 0.38, 0.14], [q * 0.17, 0.2, 0.165], [q * 0.2, 0, 0.2]], 0.019, C.walnut, { along: 6, seg: 7 }); k.tube([[q * 0.15, 0.4, -0.15], [q * 0.165, 0.2, -0.18], [q * 0.19, 0, -0.235]], 0.019, C.walnut, { along: 6, seg: 7 }); } k.ring(0, 0.2, 0, 0.175, 0.01, C.honey, { seg: 20, tube: 5 });
    const hoop = (w, h, y, n = 13) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * PI, H = sin(a) ** 0.75; return [-cos(a) * w * (1 + 0.22 * sin(a * 2) ** 2), y + H * h, -0.165 - H * h * 0.19]; }); k.tube(hoop(0.185, 0.56, 0.38), 0.021, C.walnut, { along: 30, seg: 7 }); k.tube(hoop(0.1, 0.4, 0.4), 0.014, C.honey, { along: 24, seg: 6 });
    k.puff(0, 0.395, 0.005, 0.37, 0.05, 0.37, RED, { e: 0.95, seg: 18, rows: 6 }); k.bead(0, 0.444, 0.005, [0.018, 0.007, 0.018], C.cream); for (const q of [-1, 1]) for (const t of [-1, 1]) k.leaf(q * 0.155, 0.4, -0.135, 0.075, 0.035, PI / 2 + t * 0.7, t > 0 ? 0.2 : -0.6, C.cream); k.seat(0, 0.02);
  };
  M.cafe_table = k => {
    k.turn([[0, 0.632], [0.3, 0.632], [0.342, 0.648], [0.345, 0.668], [0.33, 0.68], [0, 0.68]], 0xfffaf2, 0, 0, 0, { seg: 30 }); k.ring(0, 0.655, 0, 0.344, 0.012, BRASS, { seg: 30, tube: 5 });
    // The veins of the marble.
    for (const [pts, r] of [[[[-0.29, 0.1], [-0.16, 0.04], [-0.05, 0.09], [0.1, -0.02], [0.2, 0.01], [0.3, -0.1]], 0.0055], [[[-0.05, 0.09], [0.0, 0.18], [0.1, 0.22], [0.13, 0.3]], 0.0045], [[[-0.2, -0.25], [-0.1, -0.17], [0.03, -0.2], [0.1, -0.02]], 0.0045], [[[-0.16, 0.04], [-0.24, -0.06], [-0.31, -0.08]], 0.004]]) k.tube(pts.map(p => [p[0], 0.679, p[1]]), r, 0xdcc6b4, { along: 9, seg: 4 });
    k.turn([[0.03, 0.05], [0.05, 0.1], [0.03, 0.17], [0.026, 0.34], [0.05, 0.38], [0.026, 0.42], [0.03, 0.55], [0.09, 0.61], [0.17, 0.635]], C.cocoa, 0, 0, 0, { seg: 14 }); for (const y of [0.17, 0.38]) k.ring(0, y, 0, y > 0.3 ? 0.05 : 0.033, 0.01, BRASS, { seg: 14, tube: 5 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, at = (r, y) => [sin(a) * r, y, cos(a) * r]; k.tube([at(0, 0.13), at(0.1, 0.13), at(0.18, 0.06), at(0.25, 0.022), at(0.29, 0.045)], 0.021, C.cocoa, { along: 10, seg: 6 }); k.bead(...at(0.295, 0.05), 0.027, BRASS); }
  };
  M.cafe_bed = k => {
    // A cup of latte large enough to sleep in: the milk is a feather bed.
    k.turn([[0, 0], [0.62, 0], [0.86, 0.045], [0.9, 0.07], [0.86, 0.075], [0.55, 0.035], [0, 0.03]], RED, 0, 0, 0, { seg: 30 }); k.turn([[0.45, 0.03], [0.5, 0.05], [0.64, 0.13], [0.735, 0.26], [0.765, 0.385], [0.75, 0.4], [0.72, 0.385], [0.69, 0.3]], C.cream, 0, 0, 0, { seg: 30 });
    for (const [y, r] of [[0.2, 0.706], [0.33, 0.758]]) k.ring(0, y, 0, r, 0.013, RED, { seg: 30, tube: 3 }); k.tube([[0.72, 0.34, 0], [0.93, 0.37, 0], [1.02, 0.27, 0], [0.93, 0.15, 0], [0.66, 0.14, 0]], 0.045, C.cream, { along: 14, seg: 7 });
    k.turn([[0.725, 0.345], [0.7, 0.4], [0.6, 0.425], [0.35, 0.432], [0, 0.435]], null, 0, 0, 0, { seg: 28, paint: (x, y, z) => (Math.hypot(x, z) > 0.66 ? 0xb98355 : LATTE) });
    // What they draw on it with the milk: a heart within a heart.
    [[0.54, C.cream], [0.43, 0xd9ae80], [0.36, C.cream], [0.24, 0xd9ae80], [0.17, C.cream]].forEach(([s, c], i) => k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(heart(s, 24).map(p => new k.THREE.Vector2(p[0], p[1] * 0.92))), { depth: 0.006, bevelEnabled: false }).rotateX(-PI / 2), c, 0, 0.428 + i * 0.0035, 0.12 - i * 0.012));
    // Two marshmallows for a pillow, a stick of cinnamon, a biscuit to lean on.
    for (const [x, t, c] of [[-0.2, 0.3, C.milk], [0.2, -0.25, C.blush]]) k.puff(x, 0.42, -0.4, 0.34, 0.15, 0.26, c, { ry: t, e: 0.55, seg: 14, rows: 6 }); k.at(0, 0.5, -0.63, { rx: -0.2 }, () => { k.disc(0, -0.14, 0, 0.28, 0.06, CRUST, { rx: PI / 2, seg: 22 }); for (const [x, y, r] of [[-0.12, 0.02, 0.035], [0.1, 0.05, 0.04], [0.0, -0.05, 0.03], [-0.03, 0.1, 0.03], [0.17, -0.06, 0.028], [-0.19, -0.05, 0.026]]) k.bead(x, y - 0.05, 0.032, [r, r, r * 0.5], C.cocoa); });
    limb(k, [[0.46, 0.43, -0.42], [0.55, 0.62, -0.47], [0.62, 0.78, -0.5]], 0.032, C.terra, { along: 4, seg: 8 }); coin(k, 0.612, 0.77, -0.505, 0.028, 0.025, C.cocoa, 8); k.seat(0, 0.48);
  };
  M.cafe_case = k => {
    // The glass case by the till. Everything in it was baked this morning.
    k.box(0, 0, 0, 1.06, 0.06, 0.46, C.cocoa, { r: 0.014 }); k.box(0, 0.06, 0, 1.1, 0.34, 0.5, C.cream, { r: 0.03 }); for (let i = 0; i < 9; i++) k.box(-0.48 + i * 0.12, 0.1, 0.25, 0.09, 0.26, 0.014, i % 2 ? RED : 0xf5a592, { r: 0.006 }); k.box(0, 0.4, 0, 1.14, 0.035, 0.53, C.walnut, { r: 0.014 });
    for (const q of [-1, 1]) { k.flat([[-0.24, 0], [0.23, 0], [0.23, 0.24], [0.19, 0.43], [0.08, 0.56], [-0.06, 0.6], [-0.24, 0.6]], q * 0.545 + 0.012, 0.435, 0, C.walnut, { ry: -PI / 2, deep: 0.024 }); } k.box(0, 0.435, -0.235, 1.07, 0.6, 0.02, C.blush, { r: 0 }); k.box(0, 1.025, -0.1, 1.12, 0.035, 0.3, C.walnut, { r: 0.012 });
    k.box(0, 0.7, -0.06, 1.06, 0.016, 0.32, C.pale, { r: 0 }); k.rod([-0.53, 0.708, 0.102], [0.53, 0.708, 0.102], 0.01, BRASS, { seg: 6 });
    // Below: a cake with one piece gone, a roll, tarts. Above: crescents, a tall pudding, buns.
    k.disc(-0.33, 0.435, 0.03, 0.14, 0.014, C.milk, { seg: 16 }); k.turn([[0, 0], [0.115, 0], [0.115, 0.11], [0, 0.11]], null, -0.33, 0.449, 0.03, { seg: 14, from: 0.5, arc: TAU - 0.75, paint: (x, y) => (y > 0.05 ? C.pink : C.oat) }); for (const a of [0.5, 0.5 + TAU - 0.75]) k.at(-0.33, 0.449, 0.03, { ry: a }, () => k.box(0, 0.003, 0.056, 0.003, 0.104, 0.112, C.butter, { r: 0 })); for (let i = 0; i < 6; i++) { const a = 0.9 + i * 0.95; k.bead(-0.33 + sin(a) * 0.08, 0.573, 0.03 + cos(a) * 0.08, [0.018, 0.021, 0.018], C.berry); }
    k.at(0.02, 0.5, 0.03, { ry: 0.45 }, () => { k.rod([0, 0, -0.11], [0, 0, 0.11], 0.065, CRUST, { seg: 14 }); for (const [r, c] of [[0.06, C.butter], [0.045, C.cocoa], [0.034, C.butter], [0.018, C.cocoa]]) k.flat(circle(r, 14), 0, 0, 0.1115 + (0.06 - r) * 0.04, c); }); for (const [x, z, c] of [[0.24, 0.07, C.berry], [0.37, 0.07, C.sun], [0.3, -0.08, C.moss], [0.44, -0.06, C.berry]]) { k.disc(x, 0.437, z, 0.04, 0.03, CRUST, { top: 0.052, seg: 10 }); k.bead(x, 0.472, z, [0.04, 0.02, 0.04], c); }
    for (const [x, t] of [[-0.42, 0.2], [-0.24, -0.15]]) croissant(k, x, 0.712, -0.02, 0.92, { ry: t }); k.turn([[0, 0], [0.075, 0], [0.07, 0.04], [0.045, 0.1], [0.03, 0.1], [0, 0.07]], null, 0.0, 0.716, -0.05, { seg: 12, paint: (x, y) => (y > 0.08 ? C.milk : 0xb97a4c) }); k.bead(0, 0.82, -0.05, 0.02, C.berry); for (const [x, z] of [[0.17, 0], [0.3, -0.04], [0.43, 0.0]]) { k.bead(x, 0.745, z, [0.056, 0.04, 0.054], 0xe7ad63); k.bead(x, 0.78, z, [0.026, 0.012, 0.025], C.milk); }
    cup(k, -0.34, 1.06, -0.1, 0.045, C.milk, { saucer: RED }); k.disc(0.3, 1.06, -0.1, 0.055, 0.075, C.sky, { top: 0.05, seg: 12 }); k.disc(0.3, 1.135, -0.1, 0.056, 0.014, C.cream, { seg: 12 }); k.bead(0.3, 1.16, -0.1, 0.016, RED);
    k.glass(() => k.sheet(1, 8, (u, v) => { const y = v < 0.45 ? v / 0.45 * 0.26 : 0, a = (v - 0.45) / 0.55 * PI / 2; return [-0.53 + u * 1.06, 0.436 + (v < 0.45 ? y : 0.26 + sin(a) * 0.33), v < 0.45 ? 0.23 : 0.05 + cos(a) * 0.18]; }, C.sky));
  };
  M.cafe_pendant = k => {
    // A lamp that would hang over a table: here it hangs from an arm on the wall.
    k.box(0, 0.06, 0, 0.09, 0.26, 0.022, C.walnut, { r: 0.01 }); k.tube([[0, 0.26, 0.02], [0, 0.34, 0.06], [0, 0.35, 0.16], [0, 0.32, 0.23]], 0.013, BRASS, { along: 10, seg: 6 }); k.tube([[0, 0.12, 0.02], [0, 0.15, 0.08], [0, 0.22, 0.09], [0, 0.24, 0.05], [0, 0.21, 0.045]], 0.008, BRASS, { along: 10, seg: 5 }); k.bead(0, 0.32, 0.235, 0.019, BRASS); k.rod([0, 0.32, 0.235], [0, 0.06, 0.235], 0.005, C.cocoa, { seg: 5 });
    k.turn([[0.215, -0.15], [0.21, -0.12], [0.165, -0.06], [0.09, -0.01], [0.045, 0.01], [0.035, 0.05], [0, 0.065]], null, 0, 0, 0.235, { seg: 24, paint: (x, y) => (y < -0.115 ? C.cream : RED) }); k.ring(0, -0.15, 0.235, 0.215, 0.008, C.cream, { seg: 24, tube: 5 }); k.ring(0, 0.01, 0.235, 0.046, 0.008, BRASS, { seg: 14, tube: 4 });
    k.glow(() => { k.turn([[0, -0.012], [0.085, -0.018], [0.158, -0.066], [0.206, -0.145]], 0xfff0cc, 0, 0, 0.235, { seg: 24 }); k.ball(0, -0.13, 0.235, 0.062, 0.068, 0.062, 0xffe6a0, { seg: 12 }); }); k.turn([[0.03, -0.075], [0.03, -0.03], [0, -0.025]], BRASS, 0, 0, 0.235, { seg: 9 });
    k.rod([0.06, -0.15, 0.3], [0.06, -0.25, 0.3], 0.003, BRASS, { seg: 4 }); k.at(0.06, -0.275, 0.3, { rz: 0.25 }, () => { k.bead(0, 0, 0, [0.02, 0.03, 0.016], 0x8a5638); k.bead(0, 0, 0.008, [0.004, 0.026, 0.011], 0xd8a271); });
  };
  M.cafe_lamp = k => {
    // Cups nobody has put away, and in the end somebody put a shade on them.
    k.turn([[0, 0], [0.07, 0], [0.125, 0.018], [0.12, 0.024], [0, 0.014]], C.milk, 0, 0, 0, { seg: 18 }); [[0.016, 0.066, RED, 0.4, 0.06], [0.084, 0.06, C.milk, 2.7, -0.05], [0.147, 0.053, 0x8fc9b4, 5.1, 0.07]].forEach(([y, r, c, t, e]) => cup(k, 0, y, 0, r, c, { ry: t, rz: e, seg: 12 })); k.ring(0, 0.118, 0, 0.0565, 0.005, RED, { seg: 12, tube: 3 }); k.rod([0, 0.19, 0], [0, 0.3, 0], 0.009, BRASS, { seg: 7 });
    for (let i = 0; i < 12; i++) k.turn([[0.135, 0.255], [0.075, 0.395]], i % 2 ? 0xf29a86 : C.cream, 0, 0, 0, { seg: 2, from: i / 12 * TAU, arc: TAU / 12 }); k.ring(0, 0.255, 0, 0.135, 0.008, RED, { seg: 24, tube: 3 }); k.ring(0, 0.395, 0, 0.075, 0.006, RED, { seg: 12, tube: 3 }); k.glow(() => { k.turn([[0.071, 0.393], [0.131, 0.257]], 0xfff0cf, 0, 0, 0, { seg: 22 }); k.ball(0, 0.315, 0, 0.034, 0.04, 0.034, 0xfffbe8, { seg: 9 }); });
    k.at(0.095, 0.03, 0.06, { ry: -0.5, rz: 0.1 }, () => { k.rod([-0.03, 0, 0], [0.05, 0, 0], 0.005, BRASS, { seg: 5 }); k.bead(-0.045, 0, 0, [0.02, 0.006, 0.013], BRASS); });
  };
  M.cafe_plant = k => {
    // A coffee tree: what one drinks are the seeds in its red cherries.
    k.turn([[0, 0], [0.13, 0], [0.165, 0.2], [0.185, 0.21], [0.185, 0.25], [0.155, 0.25], [0.15, 0.22], [0, 0.22]], null, 0, 0, 0, { seg: 20, paint: (x, y) => (y > 0.205 ? (y < 0.225 && Math.hypot(x) < 0.16 ? C.cream : C.milk) : C.cream) }); k.turn([[0.143, 0.06], [0.156, 0.14]], RED, 0, 0, 0, { seg: 20, s: [1.03, 1, 1.03] }); k.disc(0, 0.222, 0, 0.15, 0.012, C.cocoa, { seg: 16 });
    cupSign(k); limb(k, [[0, 0.22, 0], [0.02, 0.55, 0.01], [-0.01, 0.88, 0], [0.01, 1.18, 0]], taper(0.022, 0.01), C.walnut, { along: 8, seg: 6 });
    // Its branches go out in pairs, each pair across the one below; the leaves hang a little and shine.
    for (let i = 0; i < 6; i++) { const y = 0.48 + i * 0.122, l = [0.22, 0.29, 0.32, 0.31, 0.26, 0.16][i]; for (const q of [0, PI]) { const a = i * 1.35 + q + 0.4, at = t => [sin(a) * l * t, y + 0.09 * t - 0.1 * t * t, cos(a) * l * t]; k.rod([0.01, y, 0], at(1), 0.008, C.walnut, { seg: 4, end: 0.005 }); for (const [t, e] of [[0.45, 1], [0.45, -1], [0.78, 1], [0.78, -1], [1, 0]]) { const p = at(t); const c = (i + e) % 2 ? 0x5f9f55 : 0x79b15c, turn = a - PI / 2 + e * 0.95; if (t < 0.5 || i > 4) k.at(p[0], p[1], p[2], { ry: turn }, () => k.at(0, 0, 0, { rz: -0.15 }, () => chip(k, 0.085, 0, 0, [0.095, 0.01, 0.046], c))); else k.leaf(p[0], p[1], p[2], 0.2, 0.1, turn, e ? -0.2 : -0.35, c); } for (const t of [0.3, 0.62]) { const p = at(t); for (let n = 0; n < (i < 5 ? 2 : 1); n++) chip(k, p[0] + (n - 0.5) * 0.034, p[1] - 0.022, p[2] + (n - 0.5) * 0.022, 0.022, (i + n) % 4 === 0 ? C.sun : n ? C.berry : RED); } } }
    for (let i = 0; i < 4; i++) k.leaf(0.01, 1.16, 0, 0.17, 0.08, i * PI / 2, 0.65, 0x8cc063);
  };
  // The small cup painted on its pot.
  const cupSign = k => k.at(0, 0.1, 0.158, { rx: 0.15 }, () => { k.flat([[-0.034, 0.03], [-0.026, -0.016], [-0.012, -0.026], [0.012, -0.026], [0.026, -0.016], [0.034, 0.03]], 0, 0, 0.0035, C.milk); k.ring(0.036, 0.008, 0.005, 0.014, 0.004, C.milk, { rx: PI / 2, seg: 8, tube: 3 }); });
  M.cafe_machine = k => {
    // Cream enamel, a boiler of brass, two taps and a cup under one of them.
    k.box(0, 0, 0, 0.46, 0.05, 0.3, C.cocoa, { r: 0.014 }); k.box(0, 0.05, 0.02, 0.4, 0.008, 0.22, C.pale, { r: 0 }); k.box(0, 0.05, -0.105, 0.44, 0.2, 0.09, C.cream, { r: 0.02 }); k.box(0, 0.215, -0.01, 0.46, 0.135, 0.27, C.cream, { r: 0.04, n: 1 }); k.box(0, 0.262, 0.125, 0.4, 0.04, 0.006, RED, { r: 0 });
    for (const q of [-1, 1]) { k.disc(q * 0.1, 0.17, 0.06, 0.036, 0.05, BRASS, { seg: 12 }); k.disc(q * 0.1, 0.148, 0.06, 0.03, 0.024, C.walnut, { seg: 10 }); k.rod([q * 0.1, 0.16, 0.08], [q * 0.13, 0.15, 0.195], 0.011, C.walnut, { seg: 6 }); } k.rod([0.215, 0.24, 0.1], [0.235, 0.09, 0.14], 0.006, BRASS, { seg: 5 });
    cup(k, -0.1, 0.058, 0.06, 0.034, C.milk, { ry: 2.6, seg: 10 }); k.rod([-0.1, 0.15, 0.06], [-0.1, 0.09, 0.06], 0.005, 0x8a5a3c, { seg: 4 }); coin(k, 0, 0.305, 0.12, 0.03, 0.012, BRASS, 14); coin(k, 0, 0.305, 0.128, 0.023, 0.006, C.milk, 12); k.rod([0, 0.305, 0.136], [0.011, 0.319, 0.136], 0.003, RED, { seg: 3 });
    // The cups are kept warm on top, behind a rail; an eagle would be too much: a heart.
    for (const q of [-1, 1]) for (const z of [-0.12, 0.1]) k.rod([q * 0.2, 0.34, z], [q * 0.2, 0.395, z], 0.006, BRASS, { seg: 4 }); k.rod([-0.205, 0.39, 0.1], [0.205, 0.39, 0.1], 0.006, BRASS, { seg: 5 }); for (const q of [-1, 1]) k.rod([q * 0.2, 0.39, -0.12], [q * 0.2, 0.39, 0.1], 0.006, BRASS, { seg: 4 });
    for (const [x, z, c] of [[-0.13, 0.03, C.milk], [-0.045, 0.02, RED], [0.045, 0.03, C.milk], [0.13, 0.02, 0x8fc9b4]]) k.turn([[0, 0], [0.022, 0], [0.038, 0.026], [0.036, 0.055], [0, 0.058]], c, x, 0.35, z, { seg: 9 }); k.heart(0, 0.392, 0.103, 0.022, RED, { deep: 0.008, n: 12 });
  };
  M.cafe_grinder = k => {
    // Beans in at the top, a turn of the handle, and it all smells of coffee.
    k.box(0, 0, 0, 0.2, 0.024, 0.2, C.walnut, { r: 0.008 }); k.box(0, 0.024, 0, 0.17, 0.13, 0.17, C.honey, { r: 0.012 }); k.box(0, 0.154, 0, 0.19, 0.02, 0.19, C.walnut, { r: 0.008 }); k.box(0, 0.04, 0.085, 0.13, 0.07, 0.012, C.pale, { r: 0.005 }); k.knob(0, 0.075, 0.102, BRASS); for (const [x, t] of [[-0.045, 0.5], [0.045, -0.5]]) k.at(x, 0.132, 0.086, { rz: t }, () => k.leaf(-0.02, 0, 0, 0.04, 0.02, 0, 0, RED));
    k.turn([[0.03, 0.172], [0.045, 0.19], [0.085, 0.235], [0.09, 0.265], [0.078, 0.268], [0.07, 0.245], [0, 0.24]], null, 0, 0, 0, { seg: 18, paint: (x, y) => (y > 0.238 && y < 0.25 ? 0x7c4e33 : RED) }); k.ring(0, 0.265, 0, 0.084, 0.007, BRASS, { seg: 18, tube: 4 }); beans(k, [[0.03, 0.248, 0.035, 0.4], [-0.035, 0.248, 0.03, 1.4], [-0.02, 0.248, -0.04, 2.4], [0.045, 0.248, -0.02, 0.9], [0.0, 0.25, 0.055, 2], [-0.055, 0.248, -0.01, 0.2]], 0.95);
    k.rod([0, 0.235, 0], [0, 0.31, 0], 0.009, BRASS, { seg: 7 }); k.tube([[0, 0.31, 0], [0.06, 0.318, 0.015], [0.13, 0.302, 0.03]], 0.008, BRASS, { along: 7, seg: 5 }); k.bead(0, 0.314, 0, 0.016, BRASS); k.rod([0.13, 0.3, 0.03], [0.13, 0.325, 0.03], 0.009, BRASS, { seg: 6 }); k.ball(0.13, 0.343, 0.03, 0.023, 0.026, 0.023, C.walnut, { seg: 9 });
    beans(k, [[0.13, 0.011, 0.11, 0.5], [0.09, 0.011, 0.14, 1.8], [-0.12, 0.011, 0.12, 2.5]], 1.05);
  };
  M.cafe_bread = k => {
    // A basket with a red and white cloth, and what the baker put in it.
    k.turn([[0, 0.01], [0.15, 0], [0.175, 0.05], [0.19, 0.12], [0.175, 0.125], [0.16, 0.07], [0, 0.07]], null, 0, 0, 0, { seg: 26, s: [1.12, 1, 0.82], paint: (x, y, z) => ((Math.round(Math.atan2(z, x) / TAU * 26) + Math.round(y * 32)) % 2 ? C.oak : C.pale) }); k.ring(0, 0.125, 0, 0.184, 0.013, C.honey, { seg: 24, tube: 5, s: [1.12, 1, 0.82] });
    // The cloth hangs out before, checked.
    checked(k, 8, 4, (u, v) => { const a = (u - 0.5) * 1.7, r = v < 0.5 ? 0.15 + v * 0.1 : 0.205 + 0.012 * sin(u * 14), y = v < 0.5 ? 0.14 : 0.14 - (v - 0.5) * (0.15 + 0.06 * (1 - abs(u * 2 - 1))); return [sin(a) * r * 1.12, y, cos(a) * r * 0.84]; });
    limb(k, [[-0.1, 0.1, -0.05], [-0.13, 0.28, -0.07], [-0.17, 0.47, -0.09]], u => 0.033 * sin(PI * (0.14 + u * 0.8)) ** 0.5, CRUST, { along: 7, seg: 8 }); for (const t of [0.35, 0.55, 0.75]) chip(k, -0.105 - t * 0.065, 0.1 + t * 0.36, -0.05 - t * 0.04 + 0.03, [0.021, 0.008, 0.008], 0xfbe3b4, { rz: 0.5 }); limb(k, [[-0.04, 0.1, -0.08], [-0.03, 0.27, -0.1], [-0.045, 0.42, -0.11]], u => 0.031 * sin(PI * (0.14 + u * 0.8)) ** 0.5, 0xe7ad63, { along: 6, seg: 8 }); for (const t of [0.4, 0.62, 0.82]) chip(k, -0.035, 0.1 + t * 0.32, -0.08 - t * 0.03 + 0.029, [0.02, 0.008, 0.008], 0xfbe3b4, { rz: 0.5 });
    loaf(k, 0.085, 0.165, -0.035, 0.1, 0.075, 0xcf8a48, { ry: 0.5 }); croissant(k, 0.07, 0.15, 0.075, 0.95, { ry: 0.3, rx: 0.3 }); k.bead(-0.095, 0.16, 0.055, [0.064, 0.05, 0.06], 0xe7ad63); k.bead(-0.095, 0.196, 0.06, [0.034, 0.018, 0.032], 0xfff0cc); for (const [x, y, t] of [[0.17, 0.2, 0.5], [0.15, 0.22, 0.85]]) { k.rod([x - 0.04, 0.12, -0.08], [x, y + 0.09, -0.1], 0.004, C.butter, { seg: 3 }); for (let i = 0; i < 4; i++) k.leaf(x - 0.006 * i, y + 0.095 - i * 0.02, -0.1, 0.04, 0.02, i % 2 ? 0 : PI, 0.9, C.sun); }
  };
  M.cafe_menu = k => {
    // What there is today, drawn with chalk for whoever cannot read.
    const Z = 0.03, chalk = (pts, c = C.cream, r = 0.0055, closed) => k.tube(pts.map(p => [p[0], p[1], Z]), r, c, { along: Math.max(5, pts.length * 2), seg: 3, closed }); k.box(0, -0.4, 0, 0.6, 0.8, 0.034, C.honey, { r: 0.012 }); k.flat([[-0.262, -0.362], [0.262, -0.362], [0.262, 0.362], [-0.262, 0.362]], 0, 0, 0.0345, 0x6d5a4c); k.at(0, 0, 0.0055, {}, () => {
      // a cup with its steam, a crescent, a piece of cake; a heart for each, and some have more
      chalk([[-0.2, 0.19], [-0.18, 0.1], [-0.13, 0.075], [-0.08, 0.1], [-0.06, 0.19]], C.cream, 0.0065); chalk([[-0.215, 0.19], [-0.13, 0.192], [-0.045, 0.19]], C.cream, 0.0065); chalk([[-0.062, 0.17], [-0.02, 0.165], [-0.03, 0.12], [-0.075, 0.115]]); for (const x of [-0.16, -0.1]) chalk([[x, 0.215], [x + 0.015, 0.24], [x - 0.01, 0.265], [x + 0.01, 0.295]], C.pink);
      const arc = (r, e, a0, n = 11) => Array.from({ length: n }, (_, i) => { const a = a0 + i / (n - 1) * (PI - a0 * 2); return [cos(a) * r, sin(a) * r + e]; }); k.at(-0.12, -0.085, 0, {}, () => { k.flat([...arc(0.1, 0, -0.3), ...arc(0.104, -0.064, 0.34).reverse()], 0, 0, Z, C.butter); for (const a of [0.75, 1.2, 1.94, 2.4]) k.rod([cos(a) * 0.064, sin(a) * 0.064 - 0.006, Z + 0.001], [cos(a) * 0.092, sin(a) * 0.092, Z + 0.001], 0.004, 0x8a6a4c, { seg: 3 }); });
      k.flat([[-0.19, -0.285], [-0.05, -0.285], [-0.05, -0.215], [-0.19, -0.255]], 0, 0, Z, C.pink); k.flat([[-0.05, -0.215], [-0.19, -0.255], [-0.15, -0.265 + 0.055], [-0.07, -0.19]].reverse(), 0, 0, Z + 0.0006, C.milk); chalk([[-0.185, -0.268], [-0.12, -0.258], [-0.055, -0.25]], C.cream, 0.004); k.bead(-0.09, -0.185, Z, [0.016, 0.016, 0.006], RED); chalk([[-0.215, -0.3], [-0.12, -0.302], [-0.02, -0.3]]);
      [[0.16, 1], [-0.06, 2], [-0.24, 3]].forEach(([y, n]) => { for (let i = 0; i < n; i++) k.flat(heart(0.021, 11), 0.06 + i * 0.062, y, Z, C.coral); for (let i = 0; i < 3; i++) chip(k, 0.065 + i * 0.035, y - 0.055, Z, [0.008, 0.005, 0.003], C.oat); }); chalk([[-0.2, 0.335], [-0.07, 0.325], [0.05, 0.338], [0.2, 0.328]], C.sea, 0.005); for (const x of [-0.15, 0, 0.15]) k.at(x, 0.33, Z, {}, () => { for (const q of [-1, 1]) chip(k, q * 0.017, 0.012, 0, [0.016, 0.007, 0.003], C.mint, { rz: q * 0.6 }); });
    });
    k.box(0, -0.43, 0.025, 0.5, 0.022, 0.06, C.walnut, { r: 0.008 }); for (const [x, c, t] of [[-0.15, C.milk, 0.1], [-0.07, C.pink, -0.15], [0.0, C.butter, 0.05]]) k.at(x, -0.401, 0.055, { ry: t }, () => k.rod([-0.028, 0, 0], [0.028, 0, 0], 0.0085, c, { seg: 6 })); k.box(0.14, -0.408, 0.05, 0.1, 0.034, 0.04, RED, { r: 0.01 }); k.box(0.14, -0.41, 0.05, 0.098, 0.012, 0.038, C.cream, { r: 0 }); k.tube([[-0.16, 0.395, 0.018], [0, 0.45, 0.014], [0.16, 0.395, 0.018]], 0.006, C.oat, { along: 8, seg: 4 }); k.bead(0, 0.452, 0.014, 0.016, BRASS);
  };
  M.cafe_cups = k => {
    // Cups on their hooks, plates and a pot above them.
    for (const q of [-1, 1]) k.flat([[0, 0.2], [0.15, 0.2], [0.17, 0.17], [0.11, 0.12], [0.09, 0.02], [0.13, -0.05], [0.1, -0.1], [0.03, -0.17], [0, -0.17]], q * 0.44 + 0.012, 0, 0, C.walnut, { ry: -PI / 2, deep: 0.024 }); k.box(0, 0.16, 0.09, 0.94, 0.03, 0.18, C.walnut, { r: 0.008 }); k.box(0, -0.07, 0.006, 0.86, 0.23, 0.012, C.cream, { r: 0 }); k.box(0, -0.075, 0.06, 0.88, 0.022, 0.12, C.honey, { r: 0.006 }); k.at(0, 0.19, 0.088, {}, () => {
      k.turn([[0, 0], [0.055, 0], [0.088, 0.04], [0.09, 0.075], [0.06, 0.115], [0.035, 0.12], [0.03, 0.135], [0, 0.14]], null, -0.27, 0, -0.005, { seg: 16, paint: (x, y) => (y > 0.118 ? C.cream : RED) }); k.bead(-0.27, 0.152, -0.005, 0.014, C.cream); k.tube([[-0.19, 0.045, -0.005], [-0.145, 0.07, -0.005], [-0.125, 0.115, -0.005]], 0.013, RED, { along: 5, seg: 6 }); k.ring(-0.365, 0.07, -0.005, 0.034, 0.008, C.cream, { rx: PI / 2, seg: 11, tube: 4 }); for (let i = 0; i < 3; i++) k.bead(-0.3 + i * 0.03, 0.055 + (i % 2) * 0.014, 0.079, [0.011, 0.011, 0.005], C.cream);
      for (let i = 0; i < 4; i++) k.disc(0.0, i * 0.013, -0.01, 0.06, 0.012, [C.milk, C.mint, C.milk, C.pink][i], { top: 0.075, seg: 16 }); cup(k, 0.0, 0.052, -0.01, 0.036, C.milk, { ry: 0.6, foam: true }); k.disc(0.27, 0, -0.01, 0.052, 0.12, C.sky, { seg: 14 }); k.disc(0.27, 0.12, -0.01, 0.055, 0.02, C.cream, { seg: 14 }); k.bead(0.27, 0.152, -0.01, 0.015, RED); k.at(0.27, 0.06, 0.043, { rz: 0.5 }, () => { k.bead(0, 0, 0, [0.02, 0.028, 0.006], 0x8a5638); k.bead(0, 0, 0.004, [0.0035, 0.024, 0.005], 0xd8a271); });
    });
    // On the board below small jars; under it the cups.
    for (const [x, c] of [[-0.34, C.butter], [-0.24, C.blush]]) { k.disc(x, -0.053, 0.06, 0.034, 0.06, c, { seg: 11 }); k.disc(x, 0.007, 0.06, 0.036, 0.014, C.walnut, { seg: 11 }); } [[-0.09, RED], [0.0, C.sea], [0.09, C.butter]].forEach(([x, c], i) => k.box(x - 0.02, -0.053, 0.06, 0.05, 0.085 + i * 0.008, 0.06, c, { r: 0.006 })); croissant(k, 0.28, -0.06, 0.055, 0.72, { ry: 0.1 }); [RED, C.milk, 0x8fc9b4, C.butter, C.pink].forEach((c, i) => { const x = -0.33 + i * 0.165; k.tube([[x, -0.075, 0.075], [x, -0.1, 0.075], [x + 0.012, -0.112, 0.075], [x + 0.022, -0.1, 0.075]], 0.004, BRASS, { along: 5, seg: 4 }); cup(k, x - 0.012, -0.163, 0.075, 0.04, c, { rz: 1.15, seg: 10, fill: mix(c, C.cocoa, 0.25) }); });
  };
  M.cafe_pretzel = k => {
    // As bakers hang one out over their door, on a wreath of wheat.
    const knot = [[-0.085, -0.13, 0.085], [-0.06, -0.02, 0.1], [0.025, 0.05, 0.075], [0.15, 0.1, 0.05], [0.215, 0.04, 0.045], [0.19, -0.09, 0.045], [0.09, -0.165, 0.045], [0, -0.175, 0.045], [-0.09, -0.165, 0.045], [-0.19, -0.09, 0.045], [-0.215, 0.04, 0.045], [-0.15, 0.1, 0.05], [-0.025, 0.05, 0.05], [0.06, -0.02, 0.045], [0.085, -0.13, 0.085]].map(p => [p[0], -p[1] - 0.02, p[2]]);
    limb(k, knot, u => 0.024 + 0.02 * sin(PI * u) ** 1.2, null, { along: 44, seg: 8, paint: (u, j) => (u < 0.05 || u > 0.95 ? 0xe7ad63 : j > 4 ? 0xb9713a : 0xc98044) }); for (const [x, y, z] of [[0, 0.155, 0.088], [-0.07, 0.15, 0.086], [0.075, 0.148, 0.086], [-0.14, 0.11, 0.084], [0.145, 0.108, 0.084], [-0.205, 0.03, 0.08], [0.205, 0.03, 0.08], [0.21, -0.055, 0.076], [-0.21, -0.055, 0.076], [0.1, 0.152, 0.078], [-0.03, 0.166, 0.084]]) chip(k, x, y, z, [0.0095, 0.0085, 0.007], C.white, { rz: x * 30 });
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -PI / 2 + q * (0.2 + i * 0.27), r = 0.285; for (const e of [-1, 1]) k.leaf(cos(a) * r, sin(a) * r, 0.014, 0.095, 0.036, 0, a + q * PI / 2 - q * 0.05 + e * 0.5, i % 2 ? C.sun : 0xeebb5c); } k.tube(Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + (i / 12 - 0.5) * 4.9; return [cos(a) * 0.285, sin(a) * 0.285, 0.012]; }), 0.007, C.honey, { along: 24, seg: 4 });
    for (const q of [-1, 1]) { k.leaf(0, -0.285, 0.035, 0.15, 0.085, q > 0 ? 0 : PI, 0.25, RED); k.leaf(q * 0.01, -0.29, 0.03, 0.15, 0.05, q > 0 ? 0 : PI, -1.1, RED); } k.bead(0, -0.285, 0.05, 0.026, C.coral); k.tube([[-0.2, 0.215, 0.012], [-0.08, 0.33, 0.012], [0, 0.37, 0.012], [0.08, 0.33, 0.012], [0.2, 0.215, 0.012]], 0.006, RED, { along: 12, seg: 4 }); coin(k, 0, 0.37, 0, 0.02, 0.026, BRASS, 9);
  };
  M.cafe_rug = k => {
    // A checked tablecloth that has come down to the floor, lace round its edge, and in one corner a cup seen from above.
    const W = 1.42, lap = Array.from({ length: 9 }, (_, i) => [cos(i / 8 * PI) * 0.071, sin(i / 8 * PI) * 0.062]);
    k.box(0, 0, 0, W + 0.03, 0.009, W + 0.03, C.cream, { r: 0 }); for (let s = 0; s < 4; s++) k.at(0, 0, 0, { ry: s * PI / 2 }, () => { for (let i = 0; i < 10; i++) felt(k, lap, 0, 0.008, C.cream, (i - 4.5) * 0.142, -W / 2 - 0.012); });
    checked(k, 10, 10, (u, v) => [(u - 0.5) * W, 0.0115, (v - 0.5) * W]);
    k.at(0.3, 0, 0.3, { ry: 0.5 }, () => { felt(k, circle(0.25, 26), 0.0115, 0.0025, C.milk); felt(k, circle(0.2, 24), 0.014, 0.002, C.mint); felt(k, [[0.1, -0.03], [0.21, -0.045], [0.23, 0], [0.21, 0.045], [0.1, 0.03]], 0.016, 0.002, C.cream); felt(k, circle(0.145, 22), 0.016, 0.003, C.cream); felt(k, circle(0.12, 20), 0.019, 0.0015, 0xa8714a); felt(k, heart(0.07, 18), 0.0205, 0.0015, C.cream); });
  };
  papers.paper_brick = [0xffffff, 1.5, (g, S) => {
    // Old bricks under many coats of cream.
    const rows = 14, cols = 5, h = S / rows, w = S / cols, dye = ['#f7e4d0', '#f4dcc6', '#f9ead9', '#f5dfca', '#f2d6c0']; g.fillStyle = '#fbf3e6'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const a of [0, -S]) { const x = (i + (j % 2 ? 0.5 : 0)) * w + a + (a ? S * (j % 2 ? 0 : 2) : 0), t = (i * 7 + j * 3 + (i * j) % 4) % 5; g.fillStyle = (i * 5 + j * 11) % 23 === 0 ? '#efc9b2' : dye[t]; brush.plate(g, x + 2.5, j * h + 2.5, w - 5, h - 5, 5); g.fillStyle = 'rgba(255,252,244,.55)'; g.fillRect(x + 8, j * h + 4, w - 16, 2); }
  }];
  papers.tiles_cafe = [0xffffff, 0.96, (g, S) => {
    // Eight-sided tiles, a small one turned on its corner between them, and now and then a flower.
    const n = 4, u = S / n, cut = u * 0.29; g.fillStyle = '#d9b48f'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * u, y = j * u, e = 1.6; g.fillStyle = (i * 3 + j) % 5 === 0 ? '#fbeedb' : '#fff8ec'; g.beginPath(); [[cut, e], [u - cut, e], [u - e, cut], [u - e, u - cut], [u - cut, u - e], [cut, u - e], [e, u - cut], [e, cut]].forEach(([a, b], k) => g[k ? 'lineTo' : 'moveTo'](x + a, y + b)); g.fill(); if ((i + j * 2) % 4 === 0) { for (let k = 0; k < 8; k++) { const a = k * PI / 4; g.fillStyle = k % 2 ? '#f3b7a4' : '#e98a76'; g.beginPath(); g.ellipse(x + u / 2 + cos(a) * u * 0.145, y + u / 2 + sin(a) * u * 0.145, u * 0.1, u * 0.05, a, 0, TAU); g.fill(); } brush.dot(g, x + u / 2, y + u / 2, u * 0.05, '#f0b94a'); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) brush.tiled(S, (a, b) => { const r = cut - 2.2; g.fillStyle = (i + j) % 2 ? '#bf9476' : '#ec9a87'; g.beginPath(); [[0, -r], [r, 0], [0, r], [-r, 0]].forEach(([p, q], k) => g[k ? 'lineTo' : 'moveTo'](i * u + p + a, j * u + q + b)); g.fill(); });
  }];

  // ---- for the yard ----
  M.cafe_bench = k => {
    // The front of a small café, and one sits down before its window.
    k.box(0, 0, -0.28, 1.56, 0.1, 0.16, C.cocoa, { r: 0 }); k.box(0, 0.1, -0.28, 1.5, 0.62, 0.1, 0x8fc9b4, { r: 0 }); for (const q of [-1, 1]) { k.box(q * 0.72, 0.1, -0.27, 0.1, 1.9, 0.13, C.cream, { r: 0 }); k.box(q * 0.43, 0.16, -0.226, 0.42, 0.46, 0.012, 0x78b8a5, { r: 0 }); } k.box(0, 1.62, -0.28, 1.5, 0.38, 0.1, 0x8fc9b4, { r: 0 });
    // The window with a light in it, cups and a cake on its sill.
    k.box(0, 0.72, -0.3, 1.36, 0.92, 0.03, 0xffe3a6, { r: 0 }); k.box(0, 0.72, -0.25, 1.36, 0.035, 0.12, C.cream, { r: 0 }); for (const x of [-0.24, 0.24]) k.box(x, 0.75, -0.275, 0.026, 0.88, 0.03, C.cream, { r: 0 }); k.disc(0, 0.755, -0.205, 0.077, 0.075, C.pink, { seg: 9 }); k.disc(0, 0.83, -0.205, 0.08, 0.016, C.milk, { seg: 9 }); k.bead(0, 0.865, -0.205, 0.026, C.berry); for (const [x, c] of [[-0.44, RED], [0.44, C.butter]]) cup(k, x, 0.755, -0.22, 0.055, c, { seg: 7, ry: x });
    // The awning hangs above the head of whoever sits there.
    awning(k, 1.62, 9, 1.96, -0.22, 1.71, 0.38, 0.12, RED, C.milk, 3); for (const q of [-1, 1]) k.rod([q * 0.74, 1.52, -0.2], [q * 0.74, 1.7, 0.35], 0.012, BRASS, { seg: 4, open: true }); coin(k, 0, 2.01, -0.24, 0.12, 0.03, C.cream, 12); k.at(0, 2.0, -0.208, {}, () => { k.flat([[-0.055, 0.03], [-0.04, -0.035], [0.04, -0.035], [0.055, 0.03]], 0, 0, 0, C.cocoa); k.ring(0.06, 0.0, 0, 0.022, 0.007, C.cocoa, { rx: PI / 2, seg: 6, tube: 3 }); });
    // The bench itself, far enough before the window for a head.
    k.box(0, 0.335, 0.18, 1.34, 0.045, 0.4, C.honey, { r: 0.014 }); k.puff(0, 0.36, 0.19, 1.28, 0.065, 0.37, RED, { e: 0.3, seg: 12, rows: 4 }); for (const q of [-1, 1]) for (const z of [0.03, 0.33]) k.rod([q * 0.58, 0, z], [q * 0.56, 0.34, z], 0.024, C.cocoa, { seg: 5, open: true });
    for (const q of [-1, 1]) { k.disc(q * 0.79, 0, 0.12, 0.075, 0.15, C.cream, { top: 0.095, seg: 8 }); k.bead(q * 0.79, 0.23, 0.12, [0.115, 0.12, 0.11], C.fern); for (const [x, y] of [[-0.04, 0.25], [0.05, 0.27], [0.01, 0.19]]) chip(k, q * 0.79 + x, y, 0.215, 0.026, C.milk); } for (const x of [-0.33, 0.33]) k.seat(x, 0.21);
  };
  M.cafe_cart = k => {
    // Two wheels, a counter, an urn, and a roof against the sun.
    for (const q of [-1, 1]) k.at(-0.28, 0.24, q * 0.285, { rx: PI / 2 }, () => { k.ring(0, 0, 0, 0.21, 0.024, C.cocoa, { seg: 12, tube: 3 }); for (let i = 0; i < 2; i++) k.box(0, -0.011, 0, 0.41, 0.022, 0.026, C.honey, { r: 0, ry: i * PI / 2 }); k.disc(0, -0.025, 0, 0.042, 0.05, BRASS, { seg: 6 }); });
    for (const q of [-1, 1]) k.rod([0.4, 0, q * 0.17], [0.4, 0.3, q * 0.17], 0.022, C.cocoa, { seg: 5, open: true }); k.box(0, 0.27, 0, 1.0, 0.36, 0.48, C.cream, { r: 0 }); for (let i = 0; i < 6; i++) k.box(-0.4 + i * 0.16, 0.31, 0.241, 0.1, 0.27, 0.01, i % 2 ? 0xf5a592 : RED, { r: 0 }); k.box(0, 0.63, 0, 1.1, 0.04, 0.56, C.walnut, { r: 0 });
    k.at(0, 0.445, 0.25, {}, () => { coin(k, 0, 0, 0, 0.115, 0.014, C.cream, 12); k.flat([[-0.055, 0.035], [-0.04, -0.035], [0.04, -0.035], [0.055, 0.035]], 0, 0, 0.0165, C.cocoa); k.ring(0.06, 0.0, 0.016, 0.022, 0.007, C.cocoa, { rx: PI / 2, seg: 6, tube: 3 }); });
    // The urn of brass, cups, a jar of biscuits, a crescent.
    k.turn([[0, 0], [0.08, 0], [0.11, 0.03], [0.11, 0.2], [0.075, 0.245], [0, 0.28]], BRASS, 0.27, 0.67, -0.04, { seg: 8 }); k.rod([0.27, 0.73, 0.06], [0.27, 0.72, 0.125], 0.013, C.walnut, { seg: 4 }); k.bead(0.27, 0.975, -0.04, 0.022, RED);
    cup(k, 0.08, 0.67, 0.15, 0.05, RED, { seg: 7, ry: 0.6 }); for (let i = 0; i < 2; i++) k.turn([[0, 0], [0.03, 0], [0.045, 0.05], [0, 0.05]], [0x8fc9b4, C.milk][i], 0.06, 0.67 + i * 0.045, -0.06, { seg: 7 }); k.disc(-0.33, 0.67, 0.04, 0.1, 0.014, C.milk, { top: 0.12, seg: 10 }); croissant(k, -0.33, 0.682, 0.05, 0.95, { ry: 0.4, along: 7 }); k.disc(-0.12, 0.67, -0.1, 0.06, 0.12, 0xfbe3b4, { seg: 7 }); k.disc(-0.12, 0.79, -0.1, 0.064, 0.02, RED, { seg: 7 });
    // The roof: cloth down either side, a board of scallops at each end.
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.46, 0.66, b * 0.2], [a * 0.46, 1.5, b * 0.2], 0.015, BRASS, { seg: 4, open: true }); for (const ry of [0, PI]) k.at(0, 0, 0, { ry }, () => awning(k, 1.16, 7, 1.72, 0, 1.48, 0.38, 0.1, RED, C.milk, 2, 2)); k.rod([-0.59, 1.725, 0], [0.59, 1.725, 0], 0.02, C.cocoa, { seg: 5 });
    for (const z of [-0.17, 0.17]) k.rod([0.48, 0.58, z], [0.74, 0.66, z], 0.017, C.walnut, { seg: 4 }); k.rod([0.74, 0.66, -0.2], [0.74, 0.66, 0.2], 0.019, C.cocoa, { seg: 5 });
  };
  M.cafe_terrace = k => {
    // A small folding table and two slatted chairs, as they stand before a café in any town that has one.
    k.box(0, 0.6, 0, 0.56, 0.032, 0.56, C.cream, { r: 0.012 }); k.box(0, 0.632, 0, 0.36, 0.004, 0.575, RED, { r: 0 }); k.box(0, 0.6355, 0, 0.3, 0.002, 0.577, C.milk, { r: 0 }); for (const z of [-0.2, 0.2]) { k.rod([-0.2, 0, z], [0.2, 0.6, z], 0.015, 0x6fae9c, { seg: 5, open: true }); k.rod([0.2, 0, z], [-0.2, 0.6, z], 0.015, 0x6fae9c, { seg: 5, open: true }); }
    cup(k, -0.15, 0.638, 0.1, 0.042, RED, { saucer: C.milk, seg: 8, ry: 2.4 }); cup(k, 0.16, 0.638, 0.05, 0.042, C.butter, { saucer: C.milk, seg: 8, ry: 0.4 }); k.disc(0.01, 0.638, -0.13, 0.085, 0.012, C.mint, { top: 0.1, seg: 10 }); croissant(k, 0.01, 0.648, -0.12, 0.8, { along: 8, ry: 0.5 }); k.disc(0.0, 0.638, 0.16, 0.024, 0.07, C.sky, { top: 0.03, seg: 6 }); k.rod([0, 0.7, 0.16], [0.01, 0.79, 0.16], 0.005, C.fern, { seg: 3 }); k.at(0.01, 0.8, 0.165, { rx: -0.4 }, () => flower5(k, 0, 0, 0, 0.042, C.milk));
    for (const q of [-1, 1]) k.at(q * 0.58, 0, 0, { ry: -q * (PI / 2 - 0.35) }, () => {
      const c = q < 0 ? RED : 0x8fc9b4, f = 0x6fae9c; for (const x of [-0.17, 0.17]) { k.rod([x, 0, 0.19], [x, 0.4, -0.14], 0.014, f, { seg: 4, open: true }); k.rod([x, 0, -0.2], [x, 0.4, 0.15], 0.014, f, { seg: 4, open: true }); k.rod([x, 0.36, -0.14], [x, 0.84, -0.22], 0.014, f, { seg: 4, open: true }); } for (let i = 0; i < 4; i++) k.box(0, 0.392, -0.13 + i * 0.092, 0.39, 0.025, 0.076, c, { r: 0 }); for (const y of [0.56, 0.69, 0.79]) k.box(0, y, -0.165 - (y - 0.5) * 0.17, 0.39, 0.085, 0.02, c, { r: 0, rx: -0.16 });
    });
    for (const q of [-1, 1]) k.seat(q * 0.58, 0, PI - q * (PI / 2 - 0.35));
  };
  M.cafe_oven = k => {
    // An oven of clay, its fire at the back, and the first loaves are out already.
    k.box(0, 0, 0, 1.06, 0.4, 0.84, 0xdf9a78, { r: 0.03 }); const tone = [0xe8ab8a, 0xd18a68, 0xeebb9c]; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if (abs((i + (j % 2) * 0.5) - 1.75) > 0.9 || j > 1) k.box(-0.38 + (i + (j % 2) * 0.5) * 0.225, 0.045 + j * 0.115, 0.42, 0.19, 0.09, 0.012, tone[(i + j * 2) % 3], { r: 0 }); k.at(0, 0.02, 0.424, {}, () => { k.flat([[-0.17, 0], [0.17, 0], [0.17, 0.14], [0.1, 0.24], [0, 0.265], [-0.1, 0.24], [-0.17, 0.14]], 0, 0, 0.002, INSIDE); for (const [x, y] of [[-0.07, 0.05], [0.07, 0.05], [0, 0.13]]) { coin(k, x, y, -0.02, 0.06, 0.05, BARK[1], 7); k.flat(circle(0.043, 7), x, y, 0.0315, CUT); } });
    k.box(0, 0.4, 0.03, 1.16, 0.06, 0.94, C.oat, { r: 0.022 }); k.turn([[0.43, 0], [0.445, 0.1], [0.4, 0.28], [0.28, 0.42], [0.13, 0.485], [0, 0.5]], C.cream, 0, 0.46, -0.06, { seg: 18 }); k.turn([[0.452, 0.02], [0.457, 0.06]], RED, 0, 0.46, -0.06, { seg: 18 });
    // Its mouth, and the fire one sees in it.
    k.at(0, 0.46, 0.36, {}, () => { const arch = (w, h) => [[-w, 0], [w, 0], ...Array.from({ length: 8 }, (_, i) => [cos(i / 7 * PI) * w, h - w + sin(i / 7 * PI) * w])]; k.flat(arch(0.235, 0.33), 0, 0, -0.1, 0xdf9a78, { deep: 0.13 }); k.flat(arch(0.17, 0.262), 0, 0, 0.033, INSIDE); for (const [x, w, h, c] of [[0, 0.1, 0.17, 0xff9447], [-0.07, 0.055, 0.1, C.sun], [0.075, 0.055, 0.115, C.sun], [0.005, 0.05, 0.1, 0xfff0a8]]) k.flat([[-w, 0], [w, 0], [w * 0.75, h * 0.45], [0, h], [-w * 0.75, h * 0.4]], x, 0.012, 0.036 + (c === 0xfff0a8 ? 0.005 : c === C.sun ? 0.003 : 0), c); });
    k.disc(0.0, 0.9, -0.16, 0.085, 0.42, 0xdf9a78, { seg: 9 }); k.disc(0, 1.3, -0.16, 0.115, 0.05, C.oat, { seg: 9 }); for (const [x, y, r] of [[0.03, 1.42, 0.06], [0.08, 1.53, 0.08]]) k.bead(x, y, -0.16, [r, r * 0.85, r], C.milk);
    loaf(k, -0.42, 0.51, 0.33, 0.1, 0.07, CRUST, { ry: 0.5 }); k.bead(0.41, 0.505, 0.32, [0.085, 0.06, 0.08], 0xcf8a48); k.bead(0.44, 0.5, 0.19, [0.065, 0.05, 0.065], 0xe7ad63);
    k.at(0.55, 0, 0.36, { rz: 0.06, rx: -0.1 }, () => { k.rod([0, 0.03, 0], [0, 0.8, 0], 0.016, C.honey, { seg: 4 }); k.flat([[-0.07, 0], [0.07, 0], [0.085, 0.16], [0.05, 0.24], [-0.05, 0.24], [-0.085, 0.16]], 0, 0.78, -0.01, C.pale, { deep: 0.022 }); });
  };
  H.yardLamps = Object.assign(H.yardLamps || {}, {
    forest_fireflies: [{ x: 0, y: 0.15, z: 0, r: 0.8, halo: 0.34, color: 0xe6f08a, flick: 0.25 }], forest_lamp: [{ x: 0.24, y: 1.26, z: 0.08, r: 1.3, halo: 0.32, color: 0xffd27a }, { x: -0.22, y: 0.9, z: -0.02, r: 1.1, halo: 0.32, color: 0xffd27a, pool: false }, { x: 0.19, y: 0.64, z: -0.07, r: 1, halo: 0.3, color: 0xffd27a, pool: false }],
    forest_treehouse: [{ x: 0.37, y: 1.22, z: 0.26, r: 1.3, halo: 0.34, color: 0xffcf85 }, { x: -0.15, y: 1.14, z: 0.22, r: 0.8, halo: 0.22, color: 0xffcf85, pool: false }], cafe_lamp: [{ x: 0, y: 0.31, z: 0, r: 0.8, halo: 0.34, color: 0xffcf85 }],
    cafe_bench: [{ x: 0, y: 1.1, z: -0.2, r: 1.5, halo: 0.62, color: 0xffcf85 }], cafe_oven: [{ x: 0, y: 0.56, z: 0.42, r: 1.4, halo: 0.46, color: 0xffa95c, flick: 0.8 }],
  });

  FENCES.fence_pots = (THREE, o, line, r) => {
    // A low white rail, and along it pots of clay, each with something else in it.
    const POT = [0xe08d66, 0xfff3dc, 0xd97f6b], BLOOM = [0xfffaf0, 0xf08a72, 0xffd76e, 0xffb4c0], list = posts(line, 1.0); let n = 0;
    for (const [x, z] of list) { o.box(x, 0.2, z, 0.06, 0.4, 0.06, 0xfffaf0); o.add(new THREE.OctahedronGeometry(1, 0), RED, x, 0.425, z, { scale: [0.05, 0.04, 0.05] }); } spans(list, (x, z, turn, w) => { o.box(x, 0.33, z, w, 0.036, 0.03, 0xfffaf0, { ry: turn }); o.box(x, 0.022, z, w, 0.044, 0.19, C.pale, { ry: turn }); });
    walk(line, front => (front ? 0.45 : 0.62), (x, z, turn, w, end, front) => {
      const s = 1.16 + r() * 0.16, c = POT[n % 3], e = front ? 0.035 : 0; x += sin(turn) * e; z += cos(turn) * e; o.cyl(x, 0.11, z, 0.082 * s, 0.056, 0.135, c, { seg: 6, open: true }); o.cyl(x, 0.185, z, 0.096 * s, 0.09 * s, 0.036, c, { seg: 6, open: true }); o.add(lump(THREE), GREEN[n % 3], x, 0.262, z, { ry: n, scale: [0.115 * s, 0.09, 0.1 * s] });
      for (let i = 0; i < (front ? 1 : n % 2); i++) flower(THREE, o, BLOOM[n % 4], n % 4 === 2 ? 0xfffaf0 : C.sun, x + sin(turn) * 0.09, 0.285, z + cos(turn) * 0.09, 0.058, turn); n++;
    });
  };
  STEPS.steps_tile = (THREE, o, a, b, r) => along(a, b, 0.52, (d, n) => {
    // Painted tiles, each turned a little as it was laid; three patterns in turn.
    const x = n % 2 ? 0.05 : -0.05, z = OUT - d, t = (r() - 0.5) * 0.16, lay = (pts, y, color, e = 0) => o.add(new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))).rotateX(-PI / 2), color, x, y, z, { ry: t + e }), sq = w => [[-w, -w], [w, -w], [w, w], [-w, w]], ink = [RED, 0x6fae9c, 0xe0a04a][n % 3], pale = [0xf7b9a9, 0xa9d8c8, 0xf9d892][n % 3];
    o.box(x, 0.02, z, 0.5, 0.036, 0.44, 0xfff6e6, { ry: t }); lay(sq(0.19), 0.0392, ink); lay(sq(0.172), 0.0408, 0xfffaf0); if (n % 3 === 1) lay(sq(0.115), 0.0424, ink, PI / 4); else for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lay(Array.from({ length: 6 }, (_, i) => { const e = Math.atan2(-q, -p) - PI / 4 + i / 5 * PI / 2; return [p * 0.172 + cos(e) * 0.095, q * 0.172 + sin(e) * 0.095]; }).concat([[p * 0.172, q * 0.172]]), 0.0424, ink); lay(petals(n % 3 === 1 ? 0.095 : 0.11, 4, 5, 0.5), 0.044, n % 3 === 1 ? 0xfffaf0 : pale, n % 3 === 1 ? 0 : PI / 4); lay(circle(0.032, 8), 0.0456, ink === RED ? C.sun : RED);
  });
  GATES.gate_awning = (THREE, o, plain, z, k) => {
    // The way into a shop: an awning in the colours of the house's roof, on two turned posts. whole: one thing.
    for (const q of [-1, 1]) { const x = q * 0.78; o.lathe([[0.13, 0], [0.13, 0.05], [0.075, 0.09], [0.05, 0.2], [0.046, 0.9], [0.066, 0.95], [0.046, 1.0], [0.044, 1.95], [0.001, 2.0]], CREAMY, x, 0, z, { seg: 9 }); for (const y of [0.2, 0.95]) o.cyl(x, y, z, 0.066, 0.066, 0.035, BRASS, { seg: 9 }); }
    o.box(0, 2.03, z, 1.86, 0.09, 0.1, CREAMY); const n = 9, W = 1.96, w = W / n, slant = Math.hypot(0.34, 0.3);
    // Every stripe of a board on either side, round at its end.
    for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const c = i % 2 ? 0xfffaf0 : k.roof, x = (i - (n - 1) / 2) * w, deep = q > 0 ? 1 : 0.5; o.box(x, 2.34 - 0.15 * deep, z + q * 0.17 * deep, w, 0.022, slant * deep, c, { rx: q * Math.atan2(0.3, 0.34) }); if (q > 0) { const p = new THREE.Shape(); p.moveTo(-w / 2, 0); p.absellipse(0, -0.02, w / 2, 0.075, PI, TAU, false); p.lineTo(w / 2, 0); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.018, bevelEnabled: false, curveSegments: 5 }), c, x, 2.045, z + 0.325); } }
    o.cyl(0, 2.345, z, 0.026, 0.026, W + 0.03, k.second, { rz: PI / 2, seg: 7 });
    // A cup on a round sign above it; a pot with a small tree on either side.
    o.cyl(0, 2.43, z + 0.03, 0.15, 0.15, 0.035, CREAMY, { rx: PI / 2, seg: 18 }); o.cyl(0, 2.43, z + 0.03, 0.128, 0.128, 0.042, k.roof, { rx: PI / 2, seg: 18 }); const p = new THREE.Shape(); [[-0.06, 0.035], [-0.045, -0.035], [-0.02, -0.05], [0.02, -0.05], [0.045, -0.035], [0.06, 0.035]].forEach(([a, b], i) => p[i ? 'lineTo' : 'moveTo'](a, b)); o.add(new THREE.ShapeGeometry(p), 0xfffaf0, -0.008, 2.43, z + 0.053); o.add(new THREE.TorusGeometry(0.024, 0.008, 3, 9), 0xfffaf0, 0.057, 2.435, z + 0.052);
    for (const q of [-1, 1]) { const x = q * 0.96, d = z + 0.16; o.cyl(x, 0.09, d, 0.105, 0.08, 0.18, 0xe08d66, { seg: 9 }); o.cyl(x, 0.3, d, 0.014, 0.014, 0.3, C.walnut, { seg: 5, open: true }); o.add(lump(THREE, 1), GREEN[1], x, 0.56, d, { scale: [0.15, 0.15, 0.15] }); o.add(lump(THREE), GREEN[0], x, 0.2, d, { scale: [0.08, 0.04, 0.08] }); for (const [a, b, c] of [[-0.07, 0.6, 0xfffaf0], [0.06, 0.52, 0xff9ec4], [0.03, 0.65, 0xffd76e]]) flower(THREE, o, c, C.sun, x + a, b, d + 0.13, 0.036, 0); }
  };
  const CREAMY = 0xfff3dc; GATES.gate_awning.whole = true;

  // The better side of some of them, for their pictures: [turned, seen from above].
  Object.assign(views, { forest_bed: [-24, 14], forest_shelf: [-18, 8], forest_finds: [-20, 46], forest_clock: [-20, 6], forest_mobile: [-10, 2], forest_moss: [-16, 6], forest_squirrel: [-34, 8], forest_treehouse: [-26, 10], forest_spring: [-26, 26], forest_store: [-16, 12],
    cafe_bed: [-26, 30], cafe_case: [-22, 12], cafe_pendant: [-52, -16], cafe_menu: [-14, 4], cafe_cups: [-18, 8], cafe_pretzel: [-14, 4], cafe_bread: [-20, 22], cafe_machine: [-22, 16], cafe_bench: [-24, 10], cafe_cart: [-22, 12], cafe_terrace: [-16, 18], cafe_oven: [-22, 14] });
})(window.Hall);
