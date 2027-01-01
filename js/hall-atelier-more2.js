// Models for an atelier and a yard, by theme: hanok, library, cabin (2027-01-02): a Korean house, a room full of books, a cabin in the snow.
// Needs hall-atelier-things.js (the kit, k; C its colours), hall-yard-things.js and hall-village-homes.js (js/hall-atelier-things.js and the top of
// each say how a model is made). In js/hall-atelier-catalog.js these things are between the lines of this file's name.
"use strict";
(function (H) {
  const { TAU, rng } = H.util, PI = Math.PI, { sin, cos, abs, max, min, round, floor, hypot, sqrt } = Math, { models: M, papers, brush, views, C, heart, star, petals } = H.atelierThings, { FENCES, STEPS, GATES, pairOf, walk, posts, spans, along, flower, lump, OUT } = H.villageHomes.kit;
  const LAMPS = H.yardLamps;

  // ==================== for all three ====================
  const circle = (r, n = 16) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]), rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const turned = (pts, a) => pts.map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]);
  // An outline lying on the floor, h thick: a layer of a rug. What looks up from it lies with its top toward -z.
  const felt = (k, pts, y, h, c, x = 0, z = 0, ry = 0) => k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, z, { ry });
  // A flat flower looking toward +z: 21 triangles, for where there are many.
  const bloom = (k, x, y, z, r, c, eye = C.sun, o = {}) => k.at(x, y, z, o, () => { k.flat(petals(r, 5, 3, 0.34), 0, 0, 0, c); k.bead(0, 0, 0.002, [r * 0.3, r * 0.3, 0.006], eye); });
  // Something wound from here to there, in the plane z: a stem, a cord.
  const cord = (k, pts, z, r, c, o = {}) => k.tube(pts.map(p => [p[0], p[1], p[2] == null ? z : p[2]]), r, c, { seg: 4, ...o });

  // ==================== hanok ====================
  // Dark wood and white paper, celadon and the blue of roof tiles, and the five colours of silk.
  const WOOD = 0x9a5d3d, WOOD2 = 0xb97a50, PAPER = 0xfff5df, CELADON = 0xa5d1b9, CELADON2 = 0x7fb79d, NAVY = 0x6484b6, RED = 0xdd6a60, TILE = 0x6f90c2, TILE2 = 0x8fafdb, JADE = 0x8fcfae, LIT = 0xffedbe, CLAY = 0xe9c79a;
  const SILK = [RED, 0xf6c65c, 0xfff6e6, 0x8cc7a2, NAVY];

  M.hanok_boryo = k => {
    k.box(0, 0.05, 0, 1.78, 0.15, 0.9, WOOD, { r: 0.03, n: 1 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.78, 0, b * 0.36, 0.14, 0.07, 0.12, WOOD, { r: 0.02 });
    // Cloud-shaped windows along its front.
    for (const x of [-0.56, 0, 0.56]) { k.flat(k.round(0.42, 0.07, 0.033, 3), x, 0.125, 0.4505, C.pale); k.bead(x, 0.125, 0.452, [0.03, 0.022, 0.006], C.gold); }
    k.puff(0, 0.18, 0.02, 1.72, 0.25, 0.86, RED, { e: 0.24, seg: 20, rows: 6 }); k.box(0, 0.418, 0.04, 1.46, 0.016, 0.6, NAVY, { r: 0.006 }); k.box(0, 0.426, 0.04, 1.36, 0.014, 0.5, RED, { r: 0.006 });
    // Along the back the large cushion, and a square one at either end whose four corners are pieced together.
    k.puff(0, 0.4, -0.3, 1.16, 0.42, 0.2, NAVY, { e: 0.3, seg: 18, rx: -0.14 }); k.at(0, 0.61, -0.3, { rx: -0.14 }, () => { k.flat(k.round(0.86, 0.26, 0.05, 3), 0, 0, 0.1, C.butter, { deep: 0.008 }); k.flat(k.round(0.8, 0.2, 0.04, 3), 0, 0, 0.1085, RED); for (const x of [-0.24, 0, 0.24]) bloom(k, x, 0, 0.11, 0.07, x ? C.blush : C.milk, C.gold); });
    for (const s of [-1, 1]) k.at(s * 0.73, 0.425, -0.06, { ry: -s * 0.2 }, () => {
      k.puff(0, 0, 0, 0.27, 0.27, 0.34, C.butter, { e: 0.2, seg: 12, rows: 6 }); k.at(0, 0.135, 0.171, {}, () => { for (let i = 0; i < 4; i++) k.flat([[0, 0], [0.085, 0], [0.085, 0.085], [0, 0.085]], 0, 0, 0, SILK[[0, 3, 4, 2][i]], { rz: i * PI / 2, deep: 0.004 }); k.bead(0, 0, 0.006, [0.022, 0.022, 0.01], C.gold); });
    });
    for (const x of [-0.35, 0.35]) k.seat(x, 0.1);
  };

  M.hanok_celadon = k => {
    // A drum of celadon: the wall is a chain of rings one looks through.
    k.turn([[0, 0], [0.17, 0], [0.19, 0.02], [0.2, 0.075], [0.19, 0.1], [0.17, 0.105]], CELADON2, 0, 0, 0, { seg: 20 }); k.turn([[0.15, 0.09], [0.175, 0.215], [0.15, 0.34]], 0x5f9a82, 0, 0, 0, { seg: 16 });
    for (let i = 0; i < 8; i++) k.at(0, 0.214, 0, { ry: i / 8 * TAU }, () => { k.ring(0, 0, 0.186, 0.068, 0.02, CELADON, { rx: PI / 2, seg: 12, tube: 4, s: [1, 1, 1.28] }); k.bead(0, 0, 0.18, [0.02, 0.026, 0.012], C.milk); });
    k.turn([[0.17, 0.32], [0.195, 0.325], [0.205, 0.35], [0.198, 0.395], [0.165, 0.42], [0, 0.424]], CELADON, 0, 0, 0, { seg: 20 }); k.ring(0, 0.345, 0, 0.204, 0.008, CELADON2, { seg: 20, tube: 4 });
    k.flat(petals(0.135, 8, 4, 0.3), 0, 0.424, 0, C.milk, { rx: -PI / 2, deep: 0.004 }); k.flat(petals(0.08, 8, 3, 0.3), 0, 0.429, 0, CELADON2, { rx: -PI / 2, deep: 0.003 }); k.disc(0, 0.43, 0, 0.026, 0.006, C.butter, { seg: 9 }); k.seat(0, 0);
  };
  M.hanok_soban = k => {
    // Twelve corners, and legs like a tiger's.
    k.disc(0, 0.27, 0, 0.31, 0.022, WOOD, { seg: 12 }); k.turn([[0.29, 0.285], [0.318, 0.285], [0.32, 0.318], [0.303, 0.32], [0.296, 0.296]], WOOD2, 0, 0, 0, { seg: 12 });
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 }, () => { k.tube([[0, 0.27, 0.2], [0, 0.2, 0.275], [0, 0.1, 0.245], [0, 0.03, 0.225], [0, 0.018, 0.26]], 0.021, WOOD, { along: 9, seg: 6 }); k.box(0, 0.208, 0.215, 0.19, 0.062, 0.018, WOOD2, { r: 0.006 }); k.rod([-0.17, 0.085, 0.17], [0.17, 0.085, 0.17], 0.01, WOOD2, { seg: 5 }); });
    // Tea, and sweets in the shape of flowers.
    k.turn([[0, 0], [0.045, 0], [0.085, 0.03], [0.094, 0.065], [0.075, 0.1], [0.035, 0.115], [0, 0.118]], C.milk, -0.11, 0.293, -0.08, { seg: 14 }); k.bead(-0.11, 0.42, -0.08, [0.017, 0.014, 0.017], NAVY); k.tube([[-0.03, 0.34, -0.08], [0.015, 0.36, -0.08], [0.03, 0.4, -0.08]], 0.013, C.milk, { along: 5, seg: 5 }); k.ring(-0.205, 0.355, -0.08, 0.035, 0.009, NAVY, { rx: PI / 2, seg: 10, tube: 4 }); bloom(k, -0.085, 0.35, 0.013, 0.035, NAVY, C.butter);
    for (const [x, z] of [[-0.14, 0.13], [0.13, -0.15]]) { k.turn([[0, 0], [0.025, 0], [0.044, 0.045], [0.037, 0.045], [0.03, 0.034], [0, 0.034]], null, x, 0.293, z, { seg: 10, paint: (a, y, b) => (y > 0.03 && hypot(a, b) < 0.034 ? 0xc9cf74 : C.milk) }); }
    k.disc(0.1, 0.293, 0.09, 0.085, 0.014, CELADON2, { top: 0.11, seg: 14 }); [[0.05, 0.1, C.pink], [0.12, 0.04, C.butter], [0.15, 0.12, C.moss], [0.095, 0.15, C.milk], [0.1, 0.09, C.coral]].forEach(([x, z, c], i) => { const y = i === 4 ? 0.345 : 0.322; k.ball(x, y, z, 0.036, 0.021, 0.036, c, { seg: 8 }); k.bead(x, y + 0.02, z, [0.012, 0.007, 0.012], i % 2 ? C.berry : C.sun); });
  };
  M.hanok_pyeongsang = k => {
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) k.box(a * 0.82, 0, b * 0.44, 0.1, 0.34, 0.1, WOOD, { r: 0.018 }); for (const b of [-1, 1]) k.box(0, 0.29, b * 0.5, 1.9, 0.11, 0.07, WOOD, { r: 0.02, n: 1 }); for (const a of [-1, 1]) k.box(a * 0.91, 0.29, 0, 0.07, 0.11, 1, WOOD, { r: 0.02 });
    for (let i = 0; i < 10; i++) { const z = (i - 4.5) * 0.096; k.rod([-0.88, 0.378, z], [0.88, 0.378, z], 0.04, i % 2 ? 0xcfd98c : 0xe0dd9c, { seg: 6 }); } for (const x of [-0.45, 0.05, 0.55]) k.box(x, 0.411, 0, 0.022, 0.008, 0.92, 0xb2bd6c, { r: 0 });
    // A quilt with sleeves of many colours, folded, its pillow on top.
    k.puff(-0.66, 0.4, -0.16, 0.44, 0.13, 0.6, NAVY, { e: 0.28, seg: 12, rows: 5 }); for (let i = 0; i < 5; i++) k.box(-0.66, 0.505, -0.39 + i * 0.115, 0.42, 0.04, 0.117, SILK[i], { r: 0.014 }); k.rod([-0.68, 0.595, -0.36], [-0.68, 0.595, 0.03], 0.062, C.milk, { seg: 12 }); for (const s of [-1, 1]) { k.disc(-0.68, 0.595 - 0.003, -0.165 + s * 0.196, 0.063, 0.006, RED, { rx: PI / 2, seg: 12 }); k.bead(-0.68, 0.595, -0.165 + s * 0.204, [0.022, 0.022, 0.008], C.butter); }
    // The wife of bamboo.
    k.at(0.3, 0.515, -0.3, { ry: 0.12 }, () => { const L = 0.42, R = 0.1; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const q = t => { const a = i / 9 * TAU + s * t * 1.5; return [(t - 0.5) * L * 2, sin(a) * R * (t === 0 || t === 1 ? 0.72 : 1), cos(a) * R * (t === 0 || t === 1 ? 0.72 : 1)]; }; k.tube([0, 0.25, 0.5, 0.75, 1].map(q), 0.0085, s > 0 ? C.pale : 0xd9b268, { along: 6, seg: 3 }); } for (const x of [-L, L]) k.ring(x, 0, 0, 0.072, 0.014, WOOD2, { rz: PI / 2, seg: 12, tube: 4 }); });
    // A slice of something cold.
    k.disc(0.72, 0.415, 0.2, 0.09, 0.014, C.milk, { top: 0.12, seg: 14 }); for (const [x, z, t] of [[0.69, 0.17, 0.4], [0.76, 0.24, 1.9]]) k.at(x, 0.432, z, { ry: t }, () => { k.flat([[-0.07, 0.045], [0, -0.0], [0.07, 0.045]].reverse().map(([a, b]) => [a, 0.07 - b * 1.4]), 0, 0, -0.016, RED, { deep: 0.032 }); k.box(0, -0.006, 0, 0.145, 0.016, 0.036, C.fern, { r: 0.005 }); for (const a of [-0.025, 0.02]) k.bead(a, 0.03, 0.017, [0.005, 0.008, 0.003], C.ink); });
    k.seat(0.04, 0.16); k.seat(0.46, 0.16);
  };
  M.hanok_mungap = k => {
    const W = WOOD, Z = 0.155; for (const s of [-1, 1]) { k.box(s * 0.6, 0, 0, 0.05, 0.43, 0.32, W, { r: 0.012 }); k.tube([[s * 0.56, 0.455, 0], [s * 0.645, 0.462, 0], [s * 0.66, 0.44, 0]], 0.016, W, { along: 4, seg: 5, s: [1, 1, 1] }); }
    k.box(0, 0.43, 0, 1.34, 0.05, 0.36, W, { r: 0.018, n: 1 }); k.box(0, 0.12, 0, 1.2, 0.31, 0.3, WOOD2, { r: 0.01 }); k.box(0, 0.055, 0.02, 1.16, 0.035, 0.26, W, { r: 0.008 });
    // Four doors with the grain of a mirror in each, the two halves of every leaf alike.
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.293; k.box(x, 0.145, Z - 0.008, 0.272, 0.265, 0.014, W, { r: 0.004 }); k.box(x, 0.168, Z - 0.002, 0.226, 0.22, 0.014, 0xe3ab74, { r: 0.003 }); for (const s of [-1, 1]) for (const [u, v, h] of [[0.02, 0.215, 0.13], [0.05, 0.195, 0.15], [0.08, 0.185, 0.17]]) k.box(x + s * u, v - 0.01, Z + 0.0115, 0.006, h, 0.002, 0xc98a55, { r: 0, rz: s * 0.16 }); k.disc(x + (i % 2 ? -1 : 1) * 0.086, 0.278, Z + 0.011, 0.022, 0.006, C.gold, { rx: PI / 2, seg: 10 }); k.ring(x + (i % 2 ? -1 : 1) * 0.086, 0.262, Z + 0.02, 0.018, 0.005, C.gold, { rx: PI / 2, seg: 9, tube: 4 }); }
    // A bat of brass on the middle, for luck; paper in a roll below.
    k.flat(petals(0.04, 6, 4, 0.3), 0, 0.28, Z + 0.006, C.gold, { deep: 0.008 }); for (const [x, c] of [[-0.38, C.milk], [-0.31, PAPER], [0.28, CELADON]]) { k.rod([x - 0.14, 0.022, 0.04], [x + 0.14, 0.022, 0.04], 0.022, c, { seg: 8 }); k.ring(x, 0.022, 0.04, 0.0225, 0.005, RED, { rz: PI / 2, seg: 8, tube: 3 }); }
  };
  M.hanok_lantern = k => {
    // A stand with a swan's neck, and on its hook the red and blue light of a wedding.
    k.box(-0.2, 0, 0, 0.17, 0.05, 0.38, WOOD, { r: 0.018 }); k.box(-0.05, 0, 0, 0.44, 0.045, 0.1, WOOD, { r: 0.016 }); for (const s of [-1, 1]) k.tube([[-0.2, 0.3, 0], [-0.2, 0.17, s * 0.07], [-0.2, 0.05, s * 0.15]], 0.016, WOOD2, { along: 5, seg: 5 });
    k.rod([-0.2, 0.03, 0], [-0.2, 1.36, 0], 0.024, WOOD, { seg: 9 }); k.tube([[-0.2, 1.34, 0], [-0.17, 1.49, 0], [-0.04, 1.53, 0], [0.08, 1.46, 0], [0.12, 1.5, 0]], 0.02, WOOD, { along: 12, seg: 6 }); k.bead(0.13, 1.515, 0, 0.026, C.gold); k.ring(-0.2, 0.34, 0, 0.026, 0.01, C.gold, { seg: 10, tube: 4 });
    k.at(0.07, 0, 0, {}, () => {
      k.rod([0, 1.45, 0], [0, 1.33, 0], 0.005, RED, { seg: 4 }); k.disc(0, 1.29, 0, 0.1, 0.035, WOOD, { top: 0.07, seg: 12 }); k.disc(0, 0.79, 0, 0.075, 0.03, WOOD, { top: 0.1, seg: 12 }); k.bead(0, 1.34, 0, [0.024, 0.02, 0.024], C.gold);
      k.glow(() => k.turn([[0.09, 0.815], [0.145, 0.88], [0.172, 0.97], [0.176, 1.052], [0.176, 1.056], [0.172, 1.14], [0.145, 1.235], [0.09, 1.295]], null, 0, 0, 0, { seg: 18, paint: (x, y) => (y > 1.054 ? (y > 1.2 ? 0xf27b6b : 0xff9a80) : y < 0.87 ? 0x6e92cf : 0x9ec2ee) }));
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.tube([0.815, 0.88, 0.97, 1.054, 1.14, 1.235, 1.295].map((y, n) => { const r = [0.092, 0.148, 0.175, 0.179, 0.175, 0.148, 0.092][n]; return [sin(a) * r, y, cos(a) * r]; }), 0.004, C.butter, { along: 8, seg: 3 }); }
      k.ring(0, 1.054, 0, 0.178, 0.007, C.butter, { seg: 18, tube: 4 }); k.bead(0, 0.77, 0, [0.022, 0.02, 0.022], C.gold); k.turn([[0.004, 0.76], [0.016, 0.74], [0.028, 0.6], [0, 0.6]].reverse(), RED, 0, 0, 0, { seg: 8 }); k.ring(0, 0.735, 0, 0.016, 0.005, C.butter, { seg: 8, tube: 3 });
    });
  };
  M.hanok_window = kit => kit.at(0, 0, 0.037, {}, () => {
    const k = kit;
    // Two leaves of paper in a frame of wood, the room behind them lit, the shadow of a branch on one.
    const W = 0.5, Hh = 0.51; k.glow(() => k.flat(rect(0.94, 0.98), 0, 0, 0.012, null, { paint: (x, y) => (y > 0 ? 0xfff3d2 : 0xffe5ab) }));
    for (const s of [-1, 1]) { k.box(s * 0.485, -0.53, 0, 0.05, 1.06, 0.07, WOOD, { r: 0.012 }); k.box(0, s * 0.505 - 0.025, 0, 1.02, 0.05, 0.074, WOOD, { r: 0.012 }); k.box(s * 0.018, -0.49, 0.008, 0.028, 0.98, 0.04, WOOD2, { r: 0.006 }); }
    for (const s of [-1, 1]) {
      const X = s * 0.246; for (const x of [-0.14, -0.07, 0, 0.07, 0.14]) k.box(X + x, -0.48, 0.014, 0.011, 0.96, 0.014, WOOD2, { r: 0 });
      for (const y of [0.36, 0.3, 0.06, 0, -0.06, -0.3, -0.36]) k.box(X, y - 0.0055, 0.016, 0.42, 0.011, 0.014, WOOD2, { r: 0 });
      k.ring(s * 0.072, 0.02, 0.045, 0.024, 0.006, C.gold, { rx: PI / 2, seg: 12, tube: 4 }); k.bead(s * 0.072, 0.046, 0.038, [0.012, 0.012, 0.008], C.gold);
    }
    const SH = 0xe9bd84; for (const pts of [[[0.46, -0.44], [0.36, -0.2], [0.27, -0.04], [0.14, 0.14]], [[0.3, -0.1], [0.18, -0.08], [0.1, -0.16]], [[0.36, -0.2], [0.42, 0.02], [0.4, 0.2]]]) cord(k, pts, 0.0135, 0.008, SH, { along: 7, seg: 3, s: [1, 1, 0.9] });
    for (const [x, y, r] of [[0.14, 0.15, 0.036], [0.22, 0.05, 0.03], [0.1, -0.17, 0.034], [0.4, 0.21, 0.036], [0.42, 0.05, 0.028], [0.19, -0.075, 0.026]]) k.flat(petals(r, 5, 3, 0.35), x, y, 0.0165, SH);
  });
  M.hanok_moonjar = k => {
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 }, () => k.tube([[0, 0.16, 0.15], [0, 0.11, 0.2], [0, 0.02, 0.185]], 0.02, WOOD, { along: 5, seg: 5 })); k.disc(0, 0.15, 0, 0.2, 0.03, WOOD, { seg: 16 });
    // Two halves joined at the belly, so that no such jar is quite round.
    k.turn([[0, 0], [0.11, 0], [0.12, 0.025], [0.19, 0.09], [0.235, 0.18], [0.242, 0.225], [0.232, 0.29], [0.18, 0.385], [0.12, 0.43], [0.118, 0.455], [0.105, 0.455], [0.1, 0.43]], null, 0.0, 0.18, 0, { seg: 22, paint: (x, y) => (y < 0.06 ? 0xf1e6d6 : y > 0.16 && y < 0.3 ? 0xfffdf7 : 0xfbf3e6) }); k.disc(0, 0.6, 0, 0.1, 0.005, C.cocoa, { seg: 12 });
    const B = 0x8a5f47, twig = (pts, r) => k.tube(pts, r, B, { along: pts.length * 2, seg: 5 }); twig([[0, 0.58, 0], [0.03, 0.75, 0.02], [-0.06, 0.93, 0.04], [-0.02, 1.1, 0.02], [0.1, 1.24, 0]], 0.014); twig([[-0.05, 0.9, 0.04], [-0.18, 0.98, 0.06], [-0.27, 1.1, 0.05]], 0.009); twig([[0.02, 0.72, 0.02], [0.16, 0.84, -0.02], [0.28, 0.87, 0.02]], 0.01); twig([[0.16, 0.84, -0.02], [0.24, 0.98, -0.04]], 0.007);
    [[-0.27, 1.11, 0.06], [-0.19, 0.985, 0.08], [0.1, 1.25, 0.01], [-0.02, 1.11, 0.04], [0.05, 1.18, 0.02], [0.285, 0.875, 0.03], [0.17, 0.85, 0.0], [0.24, 0.99, -0.03], [-0.065, 0.93, 0.07], [0.03, 0.77, 0.045]].forEach(([x, y, z], i) => { const r = i % 3 ? 0.044 : 0.053, c = i % 4 === 2 ? C.pink : 0xff8f8f; k.at(x, y, z, { rx: -0.25 + (i % 3) * 0.2, ry: (i % 5 - 2) * 0.35 }, () => { k.flat(petals(r, 5, 4, 0.34), 0, 0, 0, c, { deep: 0.008 }); k.bead(0, 0, 0.01, [r * 0.3, r * 0.3, 0.006], C.butter); }); });
    for (const [x, y, z] of [[-0.23, 1.03, 0.06], [0.23, 0.87, 0], [0.03, 1.16, 0.04], [0.21, 0.92, -0.03], [-0.11, 0.94, 0.06], [0.11, 0.8, 0.01]]) k.bead(x, y, z, 0.016, C.rose);
  };
  M.hanok_screen = k => {
    // Six leaves, and on each of them something that flowers or stays green.
    const w = 0.335, T = 0.42, n = 6, step = w * cos(T);
    const draw = [
      () => { for (const [x, l, t] of [[-0.05, 0.72, 0.05], [0.05, 0.56, -0.06]]) k.at(x, -0.38, 0, { rz: t }, () => { for (let i = 0; i < 4; i++) k.box(0, i * l / 4, 0.002, 0.02, l / 4 - 0.008, 0.003, C.sea, { r: 0 }); for (const [y, s] of [[0.3, 1], [0.45, -1], [0.55, 1]]) for (const a of [0.2, -0.5]) k.flat([[0, 0], [0.05, 0.014], [0.12, 0], [0.05, -0.014]], 0, y * l / 0.6, 0.004, C.fern, { rz: s > 0 ? a : PI - a }); }); },
      () => { cord(k, [[-0.09, -0.4], [0.02, -0.15], [-0.05, 0.1], [0.07, 0.33]], 0.004, 0.009, 0x8a5f47, { along: 8 }); cord(k, [[0.0, -0.1], [0.09, 0.0]], 0.004, 0.006, 0x8a5f47, { along: 2 }); for (const [x, y] of [[0.07, 0.34], [-0.04, 0.14], [0.1, 0.01], [0.02, -0.14], [-0.02, 0.25], [-0.07, -0.02]]) bloom(k, x, y, 0.006, 0.036, C.rose, C.butter); },
      () => { k.disc(0.02, 0.25, 0.001, 0.085, 0.002, C.sun, { rx: PI / 2, seg: 16 }); k.flat([[-0.13, -0.42], [0.13, -0.42], [0.13, -0.16], [0.05, 0.02], [-0.02, -0.12], [-0.07, -0.03], [-0.13, -0.15]], 0, 0, 0.003, CELADON2); k.flat([[-0.13, -0.42], [0.13, -0.42], [0.13, -0.3], [0.02, -0.2], [-0.13, -0.28]], 0, 0, 0.0045, C.sea); for (const y of [0.05, 0.12]) k.flat(k.round(0.14, 0.03, 0.014, 2), y * 2 - 0.16, y + 0.02, 0.005, C.milk); },
      () => { cord(k, [[0.0, -0.4], [0.02, -0.1], [-0.01, 0.12]], 0.003, 0.007, C.fern, { along: 5 }); for (const [x, y, r, c] of [[-0.01, 0.16, 0.085, C.pink], [-0.01, 0.16, 0.052, C.rose]]) k.flat(petals(r, 7, 3, 0.25), x, y, r > 0.06 ? 0.005 : 0.007, c); k.bead(-0.01, 0.16, 0.009, [0.018, 0.018, 0.004], C.sun); k.flat(petals(0.05, 6, 3, 0.25), 0.07, -0.05, 0.006, C.coral); for (const [x, y, t] of [[0.02, -0.1, 0.5], [0.01, -0.2, 2.5], [0.01, -0.28, 0.3]]) k.flat([[0, 0], [0.05, 0.03], [0.11, 0], [0.05, -0.03]], x, y, 0.005, C.leaf, { rz: t }); },
      () => { for (const [x, y, r] of [[-0.03, -0.26, 0.09], [0.06, -0.1, 0.07]]) k.flat(circle(r, 12).map(([a, b]) => [a, b * 0.45]), x, y, 0.003, C.sea); cord(k, [[-0.06, -0.3], [-0.03, 0.0], [0.01, 0.16]], 0.004, 0.006, C.fern, { along: 5 }); for (let i = 0; i < 5; i++) k.flat([[0, 0], [0.032, 0.07], [0, 0.14], [-0.032, 0.07]], 0.01, 0.15, 0.005 + (i % 2) * 0.001, i % 2 ? C.blush : C.pink, { rz: (i - 2) * 0.55 }); },
      () => { cord(k, [[0.02, -0.4], [-0.02, -0.15], [0.03, 0.08]], 0.003, 0.007, C.fern, { along: 5 }); cord(k, [[0, -0.2], [-0.07, -0.03]], 0.003, 0.005, C.fern, { along: 2 }); for (const [x, y, r] of [[0.03, 0.12, 0.08], [-0.07, 0, 0.055]]) { k.flat(petals(r, 9, 2, 0.5), x, y, 0.005, C.sun); k.flat(petals(r * 0.55, 7, 2, 0.5), x, y, 0.0065, C.butter); } for (const t of [0.5, 2.7]) k.flat([[0, 0], [0.05, 0.03], [0.1, 0], [0.05, -0.03]], -0.005, -0.22, 0.005, C.leaf, { rz: t }); },
    ];
    for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * step, 0, 0, { ry: i % 2 ? T : -T }, () => {
      k.box(0, 0.09, 0, w, 1.33, 0.024, i % 2 ? NAVY : 0x7493c4, { r: 0.006 }); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.025), 0, 0, 0.03, 0.1, 0.03, WOOD, { r: 0 }); k.box(0, 0.06, 0, w, 0.05, 0.032, WOOD, { r: 0 });
      k.flat(rect(w - 0.05, 0.92), 0, 0.82, 0.0125, PAPER); k.flat(rect(w - 0.05, 0.17), 0, 0.245, 0.0125, RED); k.flat(petals(0.05, 4, 4, 0.3), 0, 0.245, 0.0135, C.butter); k.flat(rect(w - 0.05, 0.06), 0, 1.345, 0.0125, C.butter);
      k.flat(rect(w - 0.06, 1.2), 0, 0.75, -0.0125, PAPER, { ry: PI }); k.at(0, 0.82, 0.0125, {}, draw[i]);
    });
  };
  M.hanok_gayageum = k => {
    // Twelve strings over a long hollow board of paulownia, each on a bridge of its own, and the sheep's horns at its end.
    const L = 0.78, rise = t => 0.115 * sqrt(max(0, 1 - (t * 1.02) ** 2)); k.at(0, 0.09, 0, {}, () => {
      const pts = [[-0.15, 0], [0.15, 0], ...Array.from({ length: 9 }, (_, i) => { const t = 1 - i / 4; return [t * 0.155, 0.045 + 0.06 * sqrt(max(0, 1 - t * t * 0.96))]; })]; k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(...p))), { depth: L * 2, bevelEnabled: false }).rotateY(PI / 2), 0xe0a468, -L, 0, 0);
      const top = z => 0.045 + 0.06 * sqrt(max(0, 1 - (z / 0.155) ** 2 * 0.96)); for (const x of [-0.64, 0.68]) for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.045; k.box(x, top(z) - 0.004, z, 0.03, 0.026, 0.05, WOOD, { r: 0, rx: z * 2.4 }); }
      for (let i = 0; i < 12; i++) { const z = (i - 5.5) * 0.0215, y = top(z), x = 0.42 - i * 0.068; k.rod([-0.64, y + 0.024, z], [x, y + 0.05, z], 0.0028, C.milk, { seg: 3 }); k.rod([x, y + 0.05, z], [0.68, y + 0.024, z], 0.0028, C.milk, { seg: 3 }); k.flat([[-0.015, 0], [-0.006, 0], [0, 0.022], [0.006, 0], [0.015, 0], [0.005, 0.048], [-0.005, 0.048]], x, y - 0.002, z - 0.003, WOOD, { deep: 0.007 }); }
      for (const s of [-1, 1]) { k.at(-L, 0.05, s * 0.07, { rx: 0 }, () => k.tube([[0.03, 0, 0], [-0.03, 0.01, 0], [-0.045, 0.045, s * 0.03], [-0.01, 0.06, s * 0.055]], 0.022, WOOD2, { along: 7, seg: 6 })); }
      // The cords behind the strings, in coils.
      for (let i = 0; i < 5; i++) k.ring(-0.72, top(0) + 0.014, (i - 2) * 0.05, 0.028, 0.009, i % 2 ? NAVY : 0x86a3cf, { seg: 9, tube: 4 }); k.flat(petals(0.05, 6, 3, 0.3), 0.74, top(0) + 0.002, 0, RED, { rx: -PI / 2, deep: 0.003 });
    });
    // It lies on two little stands, with a silk cushion before it for whoever plays.
    for (const s of [-1, 1]) { k.box(s * 0.56, 0.06, 0, 0.07, 0.035, 0.34, WOOD, { r: 0.01 }); for (const z of [-1, 1]) k.box(s * 0.56, 0, z * 0.13, 0.06, 0.07, 0.05, WOOD, { r: 0.01 }); }
  };
  M.hanok_dadeumi = k => {
    for (const x of [-0.19, 0.19]) k.box(x, 0, 0, 0.07, 0.045, 0.22, WOOD, { r: 0.012 }); k.box(0, 0.04, 0, 0.56, 0.025, 0.24, WOOD2, { r: 0.008 }); k.puff(0, 0.06, 0, 0.5, 0.11, 0.22, 0xe4d9c6, { e: 0.22, seg: 14, rows: 6 }); k.flat(petals(0.032, 4, 3, 0.3), 0, 0.115, 0.1115, CELADON2);
    // White cloth, folded, and a red one on it.
    k.puff(-0.03, 0.158, -0.01, 0.38, 0.035, 0.18, C.milk, { e: 0.25, seg: 10, rows: 4 }); k.puff(-0.03, 0.186, -0.01, 0.34, 0.03, 0.165, C.blush, { e: 0.25, seg: 10, rows: 4 }); for (const z of [0.045, 0.0, -0.045]) k.box(-0.03, 0.2135, z - 0.01, 0.3, 0.003, 0.006, C.rose, { r: 0 });
    const club = (x, y, z, o) => k.at(x, y, z, o, () => { k.turn([[0, 0], [0.013, 0.002], [0.016, 0.13], [0.026, 0.2], [0.028, 0.33], [0.019, 0.37], [0, 0.375]], C.honey, 0, 0, 0, { seg: 9 }); k.ring(0, 0.145, 0, 0.018, 0.005, RED, { seg: 8, tube: 3 }); });
    club(0.13, 0.235, 0.13, { rx: -PI / 2 + 0.05, ry: 0.55 }); club(0.02, 0.235, 0.13, { rx: -PI / 2 + 0.05, ry: -0.55 });
  };
  // One tassel, l long, from a knot down.
  const tassel = (k, x, y, z, l, c, r = 0.034) => { k.bead(x, y, z, [r * 0.62, r * 0.62, r * 0.5], C.gold); k.turn([[0, -l], [r, -l], [r * 0.82, -l * 0.35], [r * 0.5, -0.03], [0, -0.012]], c, x, y, z, { seg: 9, s: [1, 1, 0.7] }); k.ring(x, y - 0.05, z, r * 0.66, 0.006, C.gold, { seg: 9, tube: 3, s: [1, 1, 0.7] }); };
  M.hanok_norigae = k => {
    const Z = 0.03; k.disc(0, 0.43, 0, 0.055, 0.03, WOOD, { rx: PI / 2, seg: 14 }); k.ring(0, 0.38, Z, 0.05, 0.011, C.gold, { rx: PI / 2, seg: 16, tube: 5 });
    k.flat(k.round(0.24, 0.09, 0.03, 3), 0, 0.3, Z - 0.012, C.gold, { deep: 0.02 }); bloom(k, 0, 0.3, Z + 0.01, 0.036, C.milk, RED); for (const s of [-1, 1]) k.bead(s * 0.08, 0.3, Z + 0.01, [0.014, 0.014, 0.008], RED);
    // Coral, amber, jade: a branch, a butterfly, a gourd.
    [[-0.17, RED, () => { k.flat(petals(0.06, 5, 4, 0.5), 0, 0, 0, C.coral, { deep: 0.02 }); k.bead(0, 0, 0.022, [0.018, 0.018, 0.008], C.milk); }], [0, NAVY, () => { for (const s of [-1, 1]) { k.ball(s * 0.045, 0.022, 0.008, 0.045, 0.036, 0.014, JADE, { seg: 9, rz: s * 0.5 }); k.ball(s * 0.036, -0.028, 0.008, 0.032, 0.026, 0.013, CELADON2, { seg: 8, rz: -s * 0.5 }); k.bead(s * 0.05, 0.024, 0.022, [0.012, 0.012, 0.006], C.milk); } k.bead(0, 0, 0.014, [0.011, 0.045, 0.011], C.gold); }], [0.17, 0xf6c65c, () => { k.ball(0, -0.018, 0.01, 0.045, 0.042, 0.026, 0xffb35c, { seg: 10 }); k.ball(0, 0.036, 0.01, 0.028, 0.027, 0.022, 0xffb35c, { seg: 8 }); k.bead(0, 0.068, 0.01, [0.006, 0.014, 0.006], C.fern); k.leaf(0, 0.065, 0.014, 0.045, 0.026, 0, 0.3, C.leaf); }]].forEach(([x, c, charm], i) => {
      const y = i === 1 ? -0.0 : 0.06; cord(k, [[x * 0.45, 0.26], [x * 0.95, 0.2], [x, y + 0.085]], Z, 0.008, c, { along: 5 }); k.at(x, y + 0.095, Z, {}, () => { k.flat(turned(rect(0.05, 0.05), PI / 4), 0, 0.02, -0.006, c, { deep: 0.014 }); for (const t of [0.8, 2.34]) k.ring(cos(t) * 0.036, 0.02 + sin(t) * 0.0 - 0.0, 0, 0.018, 0.006, c, { rx: PI / 2, seg: 9, tube: 3 }); });
      k.at(x, y, Z - 0.005, {}, charm); cord(k, [[x, y - 0.05], [x, y - 0.14]], Z, 0.008, c, { along: 2 }); k.flat(turned(rect(0.046, 0.046), PI / 4), x, y - 0.11, Z - 0.006, c, { deep: 0.014 }); tassel(k, x, y - 0.155, Z, 0.33, c, 0.036);
    });
  };
  M.hanok_fan = k => {
    // Folded paper on ribs of bamboo, spread out, with a branch painted across it.
    const A0 = 0.22, n = 18, at = i => A0 + i / n * (PI - 2 * A0), Y = -0.26, R0 = 0.17, R = 0.53; k.at(0, Y, 0, {}, () => {
      for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), z = [0.012, 0.03], p = (t, r, q) => [cos(t) * r, sin(t) * r, z[q]], T = k.THREE, g = new T.BufferGeometry(), q = i % 2; g.setAttribute('position', new T.Float32BufferAttribute([...p(a, R0, q), ...p(b, R0, 1 - q), ...p(b, R, 1 - q), ...p(a, R, q)].flatMap(v => v), 3)); g.setIndex([0, 2, 1, 0, 3, 2].map((v, j, all) => all[j])); g.setIndex([0, 3, 1, 1, 3, 2].map(v => v)); g.computeVertexNormals(); if (g.attributes.normal.getZ(0) < 0) { g.setIndex([0, 1, 3, 1, 2, 3]); g.computeVertexNormals(); } k.put(g, q ? PAPER : 0xffeccb); }
      for (let i = 0; i <= n; i += 2) k.rod([0, 0, 0.012], [cos(at(i)) * (i % n ? 0.3 : R + 0.02), sin(at(i)) * (i % n ? 0.3 : R + 0.02), 0.014], i % n ? 0.007 : 0.014, i % n ? C.honey : WOOD, { seg: 5 });
      k.tube(Array.from({ length: 13 }, (_, i) => { const a = at(i * n / 12); return [cos(a) * R, sin(a) * R, 0.022]; }), 0.008, RED, { along: 24, seg: 4 }); k.disc(0, 0, 0.0, 0.03, 0.035, C.gold, { rx: PI / 2, seg: 12 });
      cord(k, [[-0.36, 0.2], [-0.2, 0.34], [0.02, 0.37], [0.22, 0.4]], 0.033, 0.007, 0x8a5f47, { along: 10 }); cord(k, [[-0.12, 0.36], [-0.02, 0.46]], 0.033, 0.005, 0x8a5f47, { along: 3 });
      [[-0.26, 0.29, C.rose], [-0.12, 0.35, C.pink], [-0.02, 0.465, C.rose], [0.1, 0.38, C.rose], [0.23, 0.4, C.pink]].forEach(([x, y, c], i) => { k.flat(petals(0.045 - (i % 2) * 0.008, 5, 4, 0.34), x, y, 0.036, c, { deep: 0.004 }); k.bead(x, y, 0.042, [0.012, 0.012, 0.005], C.butter); }); k.bead(0.33, 0.24, 0.036, [0.055, 0.055, 0.004], 0xffd98a);
      cord(k, [[0, -0.02], [0.02, -0.035], [0, -0.04]], 0.02, 0.006, RED, { along: 3 }); k.turn([[0, -0.085], [0.018, -0.085], [0.008, -0.03], [0, -0.03]], RED, 0, 0, 0.018, { seg: 7 });
    });
  };
  M.hanok_jogakbo = k => {
    // Scraps of ramie and silk, sewn to one another; no two of them alike.
    const Z = 0.02, N = [0xffd58a, 0xf7a79a, 0xbfe3cb, 0xfff3dc, 0xa9c4e6, 0xe3cdf0, 0xf9c7b8, 0x9fd3bd, 0xfbe3b0]; k.rod([-0.44, 0.47, 0.022], [0.44, 0.47, 0.022], 0.017, WOOD, { seg: 7 }); for (const s of [-1, 1]) { k.bead(s * 0.445, 0.47, 0.022, [0.018, 0.026, 0.026], C.gold); k.box(s * 0.27, 0.41, 0.014, 0.05, 0.085, 0.022, RED, { r: 0.006 }); } cord(k, [[-0.3, 0.485], [0, 0.51], [0.3, 0.485]], 0.016, 0.005, RED, { along: 6 });
    k.box(0, -0.52, Z - 0.012, 0.86, 0.95, 0.014, RED, { r: 0.004 }); let n = 0; const X = [-0.4, -0.22, -0.02, 0.1, 0.27, 0.4], Y = [-0.49, -0.34, -0.12, 0.02, 0.2, 0.4];
    const cell = (x0, y0, x1, y1, c) => { k.flat(rect(x1 - x0 - 0.012, y1 - y0 - 0.012), (x0 + x1) / 2, (y0 + y1) / 2, Z + 0.002, c, { deep: 0.006 }); };
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const c = N[(i * 4 + j * 7 + (i * j) % 3) % 9]; if ((i + j * 2) % 4 === 1) { const m = Y[j] + (Y[j + 1] - Y[j]) * 0.45; cell(X[i], Y[j], X[i + 1], m, c); cell(X[i], m, X[i + 1], Y[j + 1], N[(n + 3) % 9]); } else if ((i * 2 + j) % 5 === 2) { const x0 = X[i] + 0.006, x1 = X[i + 1] - 0.006, y0 = Y[j] + 0.006, y1 = Y[j + 1] - 0.006; k.flat([[x0, y0], [x1, y0], [x1, y1]], 0, 0, Z + 0.002, c, { deep: 0.006 }); k.flat([[x0, y0], [x1, y1], [x0, y1]], 0, 0, Z + 0.002, N[(n + 5) % 9], { deep: 0.006 }); } else cell(X[i], Y[j], X[i + 1], Y[j + 1], c); n++; }
    for (const [x, y] of [[-0.22, -0.12], [0.1, 0.02], [0.27, -0.34], [-0.02, 0.2]]) { k.flat(petals(0.026, 4, 3, 0.4), x, y, Z + 0.008, C.milk, { deep: 0.004 }); k.bead(x, y, Z + 0.014, [0.007, 0.007, 0.004], C.gold); }
  };
  M.hanok_mat = k => {
    k.box(0, 0, 0, 1.96, 0.007, 1.3, NAVY, { r: 0 }); for (let i = 0; i < 16; i++) k.box((i - 7.5) * 0.1115, 0.007, 0, 0.1115, 0.003, 1.16, i % 2 ? 0xf6e6b2 : 0xf0dda3, { r: 0 });
    for (const q of [-1, 1]) { k.box(0, 0.01, q * 0.53, 1.66, 0.0015, 0.022, RED, { r: 0 }); k.box(q * 0.83, 0.01, 0, 0.022, 0.0015, 1.08, RED, { r: 0 }); }
    // In the middle a round of flowers, at each corner a butterfly.
    felt(k, petals(0.36, 12, 3, 0.16), 0.01, 0.0025, 0xffd98a); felt(k, petals(0.24, 8, 4, 0.3), 0.0125, 0.0025, RED); felt(k, petals(0.13, 8, 3, 0.3), 0.015, 0.002, C.blush); felt(k, circle(0.045, 12), 0.017, 0.0015, C.sun);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * 0.62, z = b * 0.34; felt(k, petals(0.1, 5, 4, 0.34), 0.01, 0.003, a * b > 0 ? C.rose : 0x9a8fd0, x, z); felt(k, circle(0.026, 9), 0.013, 0.002, C.butter, x, z); for (const t of [0.5, 2.4, 4.2]) felt(k, [[0.1, 0], [0.16, 0.035], [0.22, 0], [0.16, -0.035]], 0.01, 0.0025, t > 2 && t < 3 ? C.leaf : C.fern, x, z, t); }
  };
  papers.paper_hanji = [0xffffff, 1.3, (g, S) => {
    // Paper of mulberry bark: long fibres in it, and here and there a petal and a small leaf that were laid in when it was still wet.
    g.fillStyle = '#fff6e4'; g.fillRect(0, 0, S, S); const r = rng(5); g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, a = r() * PI, l = S * (0.03 + r() * 0.06), b = (r() - 0.5) * 1.6; g.strokeStyle = i % 3 ? '#f3e3c6' : '#fffdf6'; g.lineWidth = S * (0.002 + r() * 0.002); brush.tiled(S, (u, v) => { g.beginPath(); g.moveTo(x + u, y + v); g.quadraticCurveTo(x + u + cos(a) * l * 0.5 - sin(a) * l * b * 0.3, y + v + sin(a) * l * 0.5 + cos(a) * l * b * 0.3, x + u + cos(a) * l, y + v + sin(a) * l); g.stroke(); }); }
    [[0.16, 0.2, 0.4, 0], [0.62, 0.12, 2, 1], [0.84, 0.44, 1.2, 0], [0.36, 0.52, 3, 2], [0.12, 0.76, 0.2, 1], [0.66, 0.74, 2.4, 0], [0.42, 0.9, 1, 1], [0.9, 0.9, 0, 2], [0.5, 0.32, 1.7, 0]].forEach(([x, y, t, kind]) => brush.tiled(S, (u, v) => { g.save(); g.translate(x * S + u, y * S + v); g.rotate(t); if (kind < 2) { g.fillStyle = kind ? '#fbd9c6' : '#f9cfc6'; for (let i = 0; i < (kind ? 1 : 3); i++) { g.beginPath(); g.ellipse(i * S * 0.034, (i % 2) * S * 0.03, S * 0.017, S * 0.011, i * 1.3, 0, TAU); g.fill(); } } else { g.fillStyle = '#d5dfb4'; for (const q of [-0.5, 0.5]) { g.beginPath(); g.ellipse(S * 0.016, q * S * 0.02, S * 0.02, S * 0.008, q, 0, TAU); g.fill(); } } g.restore(); }));
  }];
  papers.boards_jangpan = [0xffffff, 1.8, (g, S) => {
    // Sheets of oiled paper, each laid a little over its neighbour: yellow as honey, and shining where many feet have gone.
    const n = 3, w = S / n, r = rng(21), dye = ['#f2cd80', '#efc672', '#f5d38c', '#edc16b']; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * w, y = j * w; g.fillStyle = dye[(i * 2 + j * 3) % 4]; g.fillRect(x, y, w, w); g.fillStyle = 'rgba(255,240,196,.5)'; brush.plate(g, x + w * 0.1, y + w * 0.1, w * 0.8, w * 0.8, w * 0.2);
      g.globalAlpha = 0.35; for (let q = 0; q < 14; q++) { g.fillStyle = q % 2 ? '#e0ac55' : '#fff0c4'; const a = x + w * (0.08 + r() * 0.84), b = y + w * (0.08 + r() * 0.84); g.beginPath(); g.ellipse(a, b, w * (0.01 + r() * 0.03), w * 0.006, r() * PI, 0, TAU); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = '#dba653'; g.fillRect(x, y, w, S * 0.005); g.fillRect(x, y, S * 0.005, w); g.fillStyle = '#fbe2a6'; g.fillRect(x, y + S * 0.005, w, S * 0.012); g.fillRect(x + S * 0.005, y, S * 0.012, w);
    }
  }];
  // ---- its yard ----
  M.hanok_maru = k => {
    // The edge of a porch, and two pairs of shoes left on the stone before it.
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.disc(a * 0.68, 0, b * 0.17 - 0.16, 0.09, 0.06, 0xd9c8ae, { top: 0.075, seg: 8 }); k.rod([a * 0.68, 0.05, b * 0.17 - 0.16], [a * 0.68, 0.36, b * 0.17 - 0.16], 0.048, WOOD, { seg: 8 }); }
    for (const b of [-1, 1]) k.box(0, 0.31, b * 0.235 - 0.16, 1.62, 0.085, 0.05, WOOD, { r: 0.014 }); for (let i = 0; i < 9; i++) k.box((i - 4) * 0.178, 0.375, -0.16, 0.172, 0.045, 0.52, i % 3 === 1 ? 0xd99f6a : i % 3 ? WOOD2 : 0xcb8c5c, { r: 0.008 });
    k.puff(0.4, 0.41, -0.18, 0.4, 0.05, 0.38, RED, { e: 0.3, seg: 10, rows: 4 }); k.puff(-0.4, 0.41, -0.18, 0.4, 0.05, 0.38, NAVY, { e: 0.3, seg: 10, rows: 4 }); for (const x of [-0.4, 0.4]) { k.flat(petals(0.06, 4, 3, 0.3), x, 0.4605, -0.18, C.butter, { rx: -PI / 2 }); k.seat(x, -0.1); }
    // The stepping stone, long and low.
    k.puff(0, -0.01, 0.3, 0.9, 0.12, 0.28, 0xdccdb6, { e: 0.3, seg: 12, rows: 4 });
    const shoe = (x, z, t, c, tip) => k.at(x, 0.105, z, { ry: t }, () => { k.turn([[0.035, 0], [0.05, 0.02], [0.042, 0.045]], c, 0, 0, 0, { seg: 9, s: [0.72, 1, 1.45] }); k.flat(circle(0.036, 8).map(([a, b]) => [a * 0.8, b * 1.5]), 0, 0.012, 0, C.milk, { rx: -PI / 2 }); k.bead(0, 0.035, 0.066, [0.02, 0.022, 0.026], tip); });
    shoe(-0.22, 0.3, 0.1, C.milk, RED); shoe(-0.12, 0.3, -0.06, C.milk, RED); shoe(0.14, 0.31, 0.05, CELADON2, C.butter); shoe(0.24, 0.3, 0.25, CELADON2, C.butter);
  };
  M.hanok_sotdae = k => {
    const DYE = [0xb5794c, 0xcf9661, 0xa76c45]; const bird = (x, y, z, t, c) => k.at(x, y, z, { ry: t }, () => { k.bead(0, 0.05, 0, [0.15, 0.062, 0.062], c); k.rod([0.09, 0.07, 0], [0.155, 0.17, 0], 0.03, c, { end: 0.022, seg: 5 }); k.bead(0.165, 0.175, 0, [0.042, 0.034, 0.032], c); k.leaf(0.19, 0.17, 0, 0.065, 0.03, 0, -0.1, C.sun); k.leaf(-0.1, 0.055, 0, 0.13, 0.06, PI, 0.3, c); for (const s of [-1, 1]) k.bead(0.178, 0.184, s * 0.026, [0.007, 0.008, 0.005], C.cocoa); });
    [[-0.17, -0.06, 1.66, 0.25], [0.1, 0.02, 1.34, -0.2], [0.28, -0.1, 1.02, 0.5]].forEach(([x, z, h, t], i) => { k.tube([[x, 0, z], [x + 0.02, h * 0.4, z + 0.012], [x - 0.016, h * 0.75, z], [x, h, z]], 0.024, DYE[i], { along: 5, seg: 5 }); bird(x, h, z, t + (i === 1 ? PI : 0), DYE[(i + 1) % 3]); k.disc(x - 0.01, h * 0.62, z + 0.004, 0.032, 0.04, C.milk, { seg: 6 }); });
    // Streamers in five colours on the tallest, stones heaped about their feet.
    for (let i = 0; i < 3; i++) k.sheet(1, 4, (u, v) => [-0.17 - 0.02 - v * 0.17, 1.03 - i * 0.04 - v * (0.12 + i * 0.07) + u * 0.035, -0.06 + sin(v * 5 + i) * 0.02], SILK[[0, 1, 4][i]]);
    [[-0.3, 0.05, 0.1], [-0.14, 0.1, 0.11], [0.03, 0.12, 0.1], [0.2, 0.06, 0.11], [0.33, -0.02, 0.09], [-0.24, -0.13, 0.09], [0.06, -0.1, 0.11], [0.3, -0.16, 0.08]].forEach(([x, z, r], i) => k.bead(x, r * 0.5, z, [r, r * 0.72, r * 0.86], [0xd9c8ae, 0xc8b497, 0xe6d9c4][i % 3], { ry: i })); for (const [x, z] of [[-0.05, 0.16], [0.36, 0.08], [-0.36, -0.04]]) for (let i = 0; i < 3; i++) k.leaf(x, 0, z, 0.13, 0.045, i * 2.1 + x * 9, 1.05, [C.leaf, C.fern, C.moss][i]);
  };
  M.hanok_basin = k => {
    // A great round stone that somebody has hollowed out. The lotus came by itself.
    const S1 = 0xd6c7af, S2 = 0xe5d9c5; k.turn([[0.27, 0], [0.37, 0.07], [0.395, 0.18], [0.375, 0.28], [0.33, 0.305], [0.29, 0.295], [0.275, 0.25]], null, 0, 0, 0, { seg: 16, s: [1, 1, 0.94], paint: (x, y) => (y > 0.27 ? S2 : S1) }); k.flat(circle(0.29, 16), 0, 0.262, 0, 0x8fc6dc, { rx: -PI / 2, s: [1, 0.94, 1] });
    for (let i = 0; i < 8; i++) k.at(0, 0, 0, { ry: i / 8 * TAU }, () => k.flat([[-0.1, 0], [0.1, 0], [0.085, 0.07], [0, 0.115], [-0.085, 0.07]], 0, 0.1, 0.381, S2, { rx: -0.05, deep: 0.014, s: [1, 1, 1] }));
    for (const [x, z, r, t] of [[-0.12, 0.1, 0.12, 0.4], [0.16, -0.06, 0.1, 2.4], [-0.05, -0.17, 0.085, 4]]) k.flat([[0, 0], ...Array.from({ length: 9 }, (_, i) => { const u = 0.28 + i / 8 * (TAU - 0.56); return [cos(u) * r, sin(u) * r]; })], x, 0.272, z, i2(x), { rx: -PI / 2, rz: t });
    k.tube([[0.04, 0.26, 0.04], [0.05, 0.38, 0.05], [0.03, 0.46, 0.05]], 0.011, C.fern, { along: 4, seg: 4 }); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) k.leaf(0.03, 0.46, 0.05, r ? 0.125 : 0.145, 0.075, (i + r * 0.5) / 6 * TAU, r ? 1.05 : 0.5, r ? C.blush : 0xff9db0); k.bead(0.03, 0.495, 0.05, [0.026, 0.03, 0.026], C.sun);
    k.tube([[-0.17, 0.26, -0.08], [-0.19, 0.37, -0.1]], 0.009, C.fern, { along: 2, seg: 4 }); for (let i = 0; i < 3; i++) k.leaf(-0.19, 0.36, -0.1, 0.1, 0.055, i * 2.1, 1.3, C.pink);
    // Somebody has come to drink.
    k.at(0.33, 0.3, 0.1, { ry: 2.5 }, () => { k.bead(0, 0.05, 0, [0.045, 0.042, 0.062], C.sun); k.bead(0, 0.1, 0.035, [0.035, 0.033, 0.035], C.sun); k.leaf(0, 0.1, 0.065, 0.03, 0.02, -PI / 2, -0.1, C.coral); k.leaf(0, 0.06, -0.045, 0.085, 0.04, PI / 2, 0.3, C.gold); for (const s of [-1, 1]) k.bead(s * 0.02, 0.108, 0.062, [0.006, 0.007, 0.004], C.ink); });
    for (const [x, z] of [[-0.36, 0.14], [0.3, 0.26]]) { k.bead(x, 0.03, z, [0.075, 0.05, 0.06], C.moss); k.leaf(x, 0.03, z + 0.03, 0.12, 0.04, 2, 1.1, C.leaf); }
  };
  const i2 = x => (x < -0.1 ? C.leaf : x > 0 ? C.fern : C.sea);
  M.hanok_tuho = k => {
    // The jar with two ears: an arrow through an ear counts for more.
    k.disc(0, 0, 0, 0.27, 0.05, WOOD, { seg: 8, top: 0.255, ry: PI / 8 }); k.disc(0, 0.05, 0, 0.2, 0.02, WOOD2, { seg: 12 });
    k.turn([[0.1, 0], [0.155, 0.06], [0.17, 0.13], [0.15, 0.2], [0.085, 0.26], [0.072, 0.4], [0.078, 0.43], [0.1, 0.45], [0.088, 0.462], [0.066, 0.44]], null, 0, 0.065, 0, { seg: 14, paint: (x, y) => (y > 0.1 && y < 0.16 ? C.butter : RED) }); k.disc(0, 0.49, 0, 0.068, 0.004, C.ink, { seg: 10 }); for (let i = 0; i < 5; i++) bloom(k, sin(i / 5 * TAU) * 0.174, 0.195, cos(i / 5 * TAU) * 0.174, 0.045, C.milk, RED, { ry: i / 5 * TAU });
    for (const s of [-1, 1]) { k.turn([[0.04, 0.3], [0.046, 0.36], [0.044, 0.455]], C.gold, s * 0.135, 0.065, 0, { seg: 9 }); k.turn([[0.034, 0.455], [0.034, 0.32]], C.ink, s * 0.135, 0.065, 0, { seg: 8 }); }
    const arrow = (x, y, z, tx, tz, l, c) => k.at(x, y, z, { rx: tx, rz: tz }, () => { k.rod([0, 0, 0], [0, l, 0], 0.0095, C.pale, { seg: 5 }); for (let i = 0; i < 3; i++) k.at(0, l - 0.13, 0, { ry: i / 3 * TAU }, () => k.box(0, 0, 0.022, 0.006, 0.12, 0.04, c, { r: 0 })); k.bead(0, l, 0, 0.015, c); });
    arrow(0.01, 0.3, 0.01, -0.08, -0.13, 0.7, NAVY); arrow(-0.01, 0.3, 0, 0.1, 0.1, 0.66, C.butter); arrow(0, 0.3, -0.02, -0.2, 0.02, 0.62, JADE); arrow(0.135, 0.33, 0, 0.05, -0.16, 0.6, RED);
    // One that missed.
    k.at(-0.14, 0.02, 0.26, { ry: -0.28 }, () => k.at(0, 0, 0, { rz: -PI / 2 }, () => { k.rod([0, -0.15, 0], [0, 0.38, 0], 0.0095, C.pale, { seg: 5 }); for (let i = 0; i < 3; i++) k.at(0, 0.25, 0, { ry: i / 3 * TAU }, () => k.box(0, 0, 0.018, 0.006, 0.12, 0.03, C.lilac, { r: 0 })); k.bead(0, -0.155, 0, 0.015, RED); }));
  };
  // A wall of clay with stones in it, under a little roof of its own.
  FENCES.fence_giwa = (THREE, o, line, r) => {
    walk(line, 1.0, (x, z, turn, w, end) => {
      o.box(x, 0.135, z, w + 0.02, 0.27, 0.13, CLAY, { ry: turn }); o.box(x, 0.03, z, w + 0.05, 0.06, 0.165, 0xd3bf9f, { ry: turn }); const c = cos(turn), s = sin(turn);
      for (const q of [-1, 1]) { const e = q * 0.06; o.add(new THREE.BoxGeometry(w + 0.05, 0.03, 0.155).rotateX(q * 0.62), TILE, x + s * e, 0.318, z + c * e, { ry: turn }); } o.cyl(x, 0.385, z, 0.034, 0.034, w + 0.05, TILE2, { rz: PI / 2, ry: turn, seg: 6, open: true });
    });
    walk(line, front => (front ? 0.165 : 0.33), (x, z, turn) => { const c = cos(turn), s = sin(turn); for (const q of [-1, 1]) { const g = new THREE.CylinderGeometry(0.023, 0.026, 0.165, 4, 1, true); g.rotateX(q * (PI / 2 + 0.62)); o.add(g, TILE2, x + s * q * 0.066, 0.332, z + c * q * 0.066, { ry: turn }); } });
    let k = 0; walk(line, front => (front ? 0.24 : 0.5), (x, z, turn, w, end, front) => { const c = cos(turn), s = sin(turn), u = (r() - 0.5) * w * 0.5; for (const q of front ? [1] : [1, -1]) o.add(new THREE.CircleGeometry(1, 7), [0xfff0d4, 0xcfae86, 0xf6e0bd][k++ % 3], x + c * u + s * q * 0.0665, k % 2 ? 0.115 : 0.2, z - s * u + c * q * 0.0665, { ry: turn + (q < 0 ? PI : 0), scale: [0.075, 0.036, 1] }); });
  };
  // The round end of a roof tile, a lotus pressed into it.
  STEPS.steps_giwa = (THREE, o, a, b, r) => along(a, b, 0.52, (d, n) => {
    const x = n % 2 ? 0.07 : -0.07, z = OUT - d, w = 0.235, flat = (pts, y, h, c, ry = 0) => o.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, z, { ry });
    o.lathe([[w, 0], [w * 0.98, 0.036], [w * 0.9, 0.042], [w * 0.84, 0.034], [0.001, 0.034]], n % 2 ? TILE2 : TILE, x, 0, z, { seg: 18 }); flat(petals(w * 0.74, 8, 3, 0.3), 0.034, 0.008, n % 2 ? 0xc4d2e4 : 0xb2c3da, n); o.cyl(x, 0.044, z, w * 0.22, w * 0.25, 0.01, 0xf3dfb4, { seg: 10 });
  });
  // Two posts and a roof of tiles whose corners look up.
  GATES.gate_ilgak = (THREE, o, plain, z) => {
    for (const q of [-1, 1]) {
      const x = q * 0.74; o.lathe([[0.13, 0], [0.12, 0.07], [0.09, 0.1], [0.001, 0.1]], 0xd9c8ae, x, 0, z, { seg: 8 }); o.cyl(x, 1.07, z, 0.062, 0.068, 1.96, WOOD, { seg: 9 }); o.box(x, 1.99, z, 0.1, 0.12, 0.3, WOOD2); o.box(q * 0.63, 1.93, z, 0.15, 0.07, 0.045, WOOD2, { rz: -q * 0.5 });
      // A leaf of the door on either side, standing open, with paper in its upper half.
      const lean = 0.24, c = cos(lean), s = sin(lean), leaf = (u, y, w, h, d, color, out = 0) => o.box(q * (0.77 + u * c) + q * s * out, y, z + 0.1 + u * s + out * c, w, h, d, color, { ry: -q * lean });
      leaf(0.23, 0.78, 0.44, 1.38, 0.03, WOOD); leaf(0.23, 1.06, 0.36, 0.7, 0.012, PAPER, 0.018); leaf(0.23, 0.38, 0.36, 0.44, 0.012, WOOD2, 0.018); for (const u of [0.11, 0.19, 0.27, 0.35]) leaf(u, 1.06, 0.014, 0.7, 0.014, WOOD2, 0.022); for (const y of [0.84, 1.06, 1.28]) leaf(0.23, y, 0.36, 0.014, 0.014, WOOD2, 0.022); o.add(new THREE.OctahedronGeometry(1, 0), C.gold, q * (0.77 + 0.4 * c) + q * s * 0.03, 0.66, z + 0.1 + 0.4 * s + 0.03 * c, { scale: [0.026, 0.026, 0.016] });
    }
    o.box(0, 2.04, z, 1.72, 0.1, 0.11, WOOD); o.box(0, 2.1, z, 1.6, 0.03, 0.34, 0x8cc7a2);
    const W = 1.96, n = 9, lift = x => 0.1 * (x / (W / 2)) ** 2, top = 2.33, long = 0.42, lean = 0.55; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * W, y = lift(x), t = Math.atan(0.2 * x / (W / 2) ** 2); for (const q of [-1, 1]) {
      const mid = long / 2, zz = z + q * mid * cos(lean) * 0.94, yy = top + y - mid * sin(lean); o.box(x, yy, zz, W / n + 0.012, 0.045, long, TILE, { rx: q * lean, rz: t }); const g = new THREE.CylinderGeometry(0.04, 0.044, long + 0.03, 5, 1, true); g.rotateX(PI / 2 + q * lean); o.add(g, TILE2, x, yy + 0.035, zz + q * 0.012); o.add(new THREE.CircleGeometry(0.046, 7), 0xd6e0ec, x, yy + 0.033 - (mid + 0.02) * sin(lean), zz + q * (mid + 0.02) * cos(lean) + q * 0.006, { ry: q > 0 ? 0 : PI }); } }
    o.tube(Array.from({ length: 7 }, (_, i) => { const x = (i / 6 - 0.5) * (W + 0.04); return [x, top + 0.045 + lift(x) * 1.1, z]; }), 0.055, TILE2, { along: 8, seg: 6 }); for (const q of [-1, 1]) o.add(lump(THREE), TILE, q * W / 2 * 1.01, top + 0.06 + 0.11, z, { scale: [0.05, 0.075, 0.07] });
  };
  GATES.gate_ilgak.whole = true;

  // ==================== library ====================
  // Green velvet, wine red and brass, wood that has grown dark, and books wherever one looks.
  const DARK = 0x8d5c40, MID = 0xb17a52, GREEN = 0x5aa581, GREEN2 = 0x84c2a0, WINE = 0xc25f69, WINE2 = 0xdb8287, BRASS = 0xecb850, PAGE = 0xfff5de, PAGE2 = 0xf0dfbd, INKY = 0x5f82b5;
  const BOOKS = [WINE, GREEN, 0xf3c96b, INKY, 0xf2a07c, 0xb39ad6, 0x8fcbb6, 0xe9d9b6, 0xa8674c, 0x86b7dc];
  // A row of books from x0 to x1 on a board at y, no higher than h, their backs toward +z at z + d / 2. lean: the last one leans on the others. fat: where there are many, fewer of them.
  function shelved(k, r, x0, x1, y, h, z, d, lean = false, fat = 1) {
    let x = x0, n = floor(r() * 10); while (x < x1 - 0.03) { const w = min((0.034 + r() * 0.03) * fat, x1 - x), t = h * (0.74 + r() * 0.24), c = BOOKS[(n += 1 + floor(r() * 3)) % 10], last = lean && x + w > x1 - 0.07; k.box(x + w / 2 + (last ? 0.018 : 0), y, z, w - 0.003, t, d * (0.86 + r() * 0.12), c, { r: 0, rz: last ? 0.2 : 0 }); if (!last && r() < 0.42) k.box(x + w / 2, y + t * (r() < 0.5 ? 0.72 : 0.16), z + 0.002, w - 0.001, t * 0.1, d, n % 3 ? BRASS : PAGE, { r: 0 }); x += w; }
  }
  // One that lies: w by d, h thick, its back at -x.
  const lying = (k, x, y, z, w, h, d, c, ry = 0) => k.at(x, y, z, { ry }, () => { const t = min(0.022, h * 0.2); k.box(0, 0, 0, w, t, d, c, { r: 0 }); k.box(0, h - t, 0, w, t, d, c, { r: 0 }); k.box(0.006, t, 0, w - 0.03, h - t * 2, d - 0.03, PAGE, { r: 0 }); k.rod([-w / 2 + h * 0.14, h / 2, -d / 2], [-w / 2 + h * 0.14, h / 2, d / 2], h * 0.5, c, { seg: 7 }); });
  // One that lies open, its pages w wide altogether and d deep: each half is a plump wave. t: how high it is.
  const open = (k, w, d, t, c, page = PAGE) => { k.box(0, 0, 0, w + 0.05, t * 0.16, d + 0.05, c, { r: 0 }); for (const s of [-1, 1]) { const q = w / 2, pts = [[0, 0], [q, 0], [q * 1.0, t * 0.5], [q * 0.8, t * 0.72], [q * 0.5, t * 0.95], [q * 0.28, t], [q * 0.1, t * 0.8], [0, t * 0.42]].map(([a, b]) => [a * s, b + t * 0.14]); k.flat(s > 0 ? pts : pts.reverse(), 0, 0, -d / 2, page, { deep: d }); } };

  M.library_nook = k => {
    const r = rng(7), Z = -0.17; k.box(0, 0.0, -0.325, 1.86, 1.745, 0.05, 0x9f6b4a, { r: 0 }); for (const s of [-1, 1]) { k.box(s * 0.92, 0, Z, 0.05, 1.74, 0.38, DARK, { r: 0.01 }); k.box(s * 0.615, 0, Z, 0.045, 1.4, 0.38, DARK, { r: 0.01 }); } k.box(0, 1.74, Z, 1.9, 0.07, 0.42, DARK, { r: 0.02, n: 1 }); k.box(0, 1.37, Z, 1.8, 0.04, 0.36, DARK, { r: 0.008 });
    k.ball(0, 1.82, 0.0, 0.05, 0.04, 0.05, BRASS, { seg: 8 });
    for (const s of [-1, 1]) { for (const y of [0.03, 0.47, 0.91]) { k.box(s * 0.767, y - 0.02, Z, 0.27, 0.03, 0.34, DARK, { r: 0 }); shelved(k, r, s * 0.767 - 0.13, s * 0.767 + 0.13, y + 0.01, 0.38, Z + 0.02, 0.24, y > 0.4); } }
    shelved(k, r, -0.88, -0.14, 1.41, 0.3, Z + 0.02, 0.24, true); shelved(k, r, 0.22, 0.88, 1.41, 0.3, Z + 0.02, 0.24); k.at(0.06, 1.41, -0.06, {}, () => { k.ball(0, 0.15, 0, 0.09, 0.09, 0.09, 0x9fd3e6, { seg: 10 }); k.flat(petals(0.05, 4, 3, 0.4), -0.01, 0.16, 0.088, C.leaf); k.disc(0, 0, 0, 0.05, 0.05, BRASS, { top: 0.018, seg: 8 }); k.ring(0, 0.15, 0, 0.1, 0.008, BRASS, { rx: PI / 2, rz: 0.4, seg: 14, tube: 4 }); });
    // The sofa in the middle of it, with two drawers below.
    k.box(0, 0.03, 0.05, 1.2, 0.2, 0.62, DARK, { r: 0.015 }); for (const s of [-1, 1]) { k.box(s * 0.29, 0.06, 0.358, 0.54, 0.14, 0.02, MID, { r: 0.006 }); k.bead(s * 0.29, 0.13, 0.374, [0.03, 0.014, 0.012], BRASS); }
    k.puff(0, 0.22, 0.05, 1.2, 0.21, 0.66, GREEN, { e: 0.28, seg: 18, rows: 6 }); for (const s of [-1, 1]) { k.puff(s * 0.29, 0.42, -0.22, 0.56, 0.5, 0.18, GREEN2, { e: 0.34, rx: -0.12 }); for (const y of [0.6, 0.76]) k.bead(s * 0.29, y, -0.135 - (y - 0.6) * 0.12, [0.018, 0.018, 0.01], BRASS); k.seat(s * 0.29, 0.14); }
    k.puff(-0.44, 0.43, 0.0, 0.28, 0.28, 0.13, C.butter, { e: 0.5, ry: 0.5, rx: -0.2, seg: 10, rows: 6 }); k.puff(0.46, 0.43, -0.02, 0.26, 0.26, 0.13, WINE, { e: 0.5, ry: -0.5, rx: -0.2, seg: 10, rows: 6 });
  };
  M.library_chair = k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.turn([[0.02, 0], [0.034, 0.03], [0.022, 0.07], [0.036, 0.13]], DARK, a * 0.34, 0, b * 0.28, { seg: 8 });
    k.box(0, 0.12, 0, 0.82, 0.17, 0.7, GREEN, { r: 0.04, n: 1 }); k.puff(0, 0.25, 0.06, 0.6, 0.19, 0.62, GREEN2, { e: 0.34, seg: 14 }); k.puff(0, 0.3, -0.28, 0.78, 0.86, 0.22, GREEN, { e: 0.34, seg: 16, rows: 9, rx: -0.1 }); k.puff(0, 0.42, -0.19, 0.56, 0.6, 0.14, GREEN2, { e: 0.4, rx: -0.12 });
    for (const s of [-1, 1]) {
      k.puff(s * 0.4, 0.2, 0.03, 0.18, 0.42, 0.7, GREEN, { e: 0.36 }); k.puff(s * 0.37, 0.54, -0.18, 0.13, 0.48, 0.34, GREEN, { e: 0.5, ry: s * 0.24, seg: 12 }); k.ring(s * 0.4, 0.47, 0.37, 0.05, 0.016, BRASS, { rx: PI / 2, seg: 12, tube: 4 }); k.bead(s * 0.4, 0.47, 0.378, [0.02, 0.02, 0.012], BRASS);
      for (const y of [0.56, 0.72]) k.bead(s * 0.13, y, -0.118 - (y - 0.5) * 0.11, [0.018, 0.018, 0.01], BRASS);
    }
    k.bead(0, 0.64, -0.122, [0.018, 0.018, 0.01], BRASS); k.puff(0, 0.84, -0.27, 0.42, 0.2, 0.1, C.milk, { e: 0.45, rx: -0.12, seg: 12, rows: 6 });
    // A pocket for what one is reading, and something open on the other arm.
    k.box(0.492, 0.2, 0.06, 0.03, 0.2, 0.34, WINE, { r: 0.01 }); shelvedSide(k); k.at(-0.4, 0.61, 0.1, { ry: PI / 2 - 0.1 }, () => { open(k, 0.26, 0.17, 0.04, WINE); k.box(0.05, 0.03, 0.09, 0.016, 0.006, 0.1, C.sun, { r: 0 }); });
    k.seat(0, 0.1);
  };
  const shelvedSide = k => { for (const [z, h, c] of [[-0.05, 0.26, C.butter], [0.03, 0.3, INKY], [0.12, 0.24, PAGE]]) k.box(0.486, 0.24, z, 0.026, h, 0.15, c, { r: 0.004, rx: z * 0.6 }); };
  M.library_table = k => {
    let y = 0; for (const [w, h, d, c, t] of [[0.6, 0.15, 0.5, WINE, 0.1], [0.56, 0.12, 0.46, GREEN, PI + 0.35], [0.5, 0.14, 0.42, 0xf3c96b, -0.35], [0.52, 0.11, 0.42, INKY, PI - 0.1], [0.46, 0.115, 0.38, 0xf2a07c, 0.5]]) { lying(k, 0, y, 0, w, h, d, c, t); y += h; }
    k.turn([[0, 0.632], [0.42, 0.632], [0.448, 0.645], [0.45, 0.664], [0.435, 0.68], [0, 0.68]], MID, 0, 0, 0, { seg: 28 }); k.ring(0, 0.656, 0, 0.445, 0.011, BRASS, { seg: 28, tube: 4 }); k.flat(star(0.3, 0.42, 8), 0, 0.6802, 0, 0xd39a63, { rx: -PI / 2 }); k.flat(star(0.17, 0.5, 8), 0, 0.6808, 0, DARK, { rx: -PI / 2 });
    // Ribbons to find the page again, and a mouse who has found hers.
    for (const [x, z, t, c, yy] of [[0.24, 0.2, 0.1, C.sun, 0.1], [-0.17, 0.2, -0.35, C.coral, 0.34]]) k.at(0, 0, 0, { ry: t }, () => k.sheet(1, 4, (u, v) => [x + u * 0.035 + sin(v * 4) * 0.014, yy - v * 0.1 + 0.02, z + 0.05 + sin(v * PI) * 0.03], c));
    k.at(0.31, 0.0, 0.24, { ry: 0.5 }, () => { k.bead(0, 0.045, 0, [0.042, 0.045, 0.055], PAGE2); k.bead(0, 0.092, 0.03, [0.034, 0.032, 0.036], PAGE2); for (const s of [-1, 1]) { k.bead(s * 0.03, 0.125, 0.018, [0.02, 0.02, 0.008], C.pink); k.bead(s * 0.014, 0.1, 0.062, [0.006, 0.007, 0.004], C.ink); } k.bead(0, 0.088, 0.068, 0.007, C.rose); k.tube([[0, 0.02, -0.05], [0.05, 0.015, -0.09], [0.1, 0.02, -0.06]], 0.006, C.pink, { along: 5, seg: 3 }); });
  };
  M.library_bed = k => {
    // The lower cover is the bed, its pages the mattress, and the upper cover, turned up, stands at one's head.
    k.box(0, 0, 0.03, 1.5, 0.09, 2.0, WINE, { r: 0.035, n: 1 }); k.box(0, 0.08, 0.04, 1.4, 0.31, 1.9, PAGE, { r: 0.02 }); for (let i = 0; i < 4; i++) { const y = 0.135 + i * 0.06; k.box(0, y, 0.992, 1.37, 0.01, 0.002, PAGE2, { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.7005, y, 0.04, 0.002, 0.01, 1.86, PAGE2, { r: 0 }); }
    k.rod([-0.74, 0.1, -0.965], [0.74, 0.1, -0.965], 0.075, WINE, { seg: 10 }); k.at(0, 0.1, -0.965, { rx: -0.07 }, () => { k.box(0, 0, 0, 1.5, 0.8, 0.075, WINE, { r: 0.035, n: 1 }); k.flat(k.round(1.36, 0.66, 0.05, 3), 0, 0.42, 0.0385, 0x8fb4dc);
      // The picture on its first page: a hill at night.
      k.disc(-0.36, 0.56, 0.039, 0.085, 0.004, C.butter, { rx: PI / 2, seg: 16 }); k.flat(Array.from({ length: 13 }, (_, i) => { const x = 0.66 - i * 0.11; return [x, 0.26 + 0.07 * sin(x * 5 + 1)]; }).concat([[-0.66, 0.11], [0.66, 0.11]]), 0, 0, 0.04, GREEN2); for (const [x, y, s] of [[0.1, 0.62, 0.035], [0.42, 0.56, 0.045], [-0.1, 0.48, 0.025], [0.27, 0.44, 0.024]]) k.flat(star(s), x, y, 0.041, C.cream); k.box(0.36, 0.27, 0.043, 0.13, 0.09, 0.01, C.milk, { r: 0 }); k.flat([[-0.09, 0], [0.09, 0], [0, 0.08]], 0.36, 0.36, 0.043, C.coral, { deep: 0.012 });
      for (const a of [-1, 1]) k.flat([[0, 0], [0.13, 0], [0, 0.13]], a * 0.748, 0.798, 0.04, BRASS, { rz: a > 0 ? PI : -PI / 2, deep: 0.006 }); });
    for (const s of [-1, 1]) k.puff(s * 0.33, 0.37, -0.68, 0.56, 0.15, 0.36, s > 0 ? C.milk : 0xe6f2ec, { e: 0.42, seg: 12, rows: 6, rx: 0.14 });
    // The blanket is a page half turned over.
    k.puff(0, 0.345, 0.27, 1.47, 0.11, 1.46, GREEN, { e: 0.16, seg: 20, rows: 5 }); k.box(0, 0.385, -0.37, 1.4, 0.065, 0.2, PAGE, { r: 0.025 }); for (const [x, z] of [[-0.45, 0.05], [0, 0.15], [0.45, 0.05], [-0.25, 0.48], [0.25, 0.48], [-0.5, 0.78], [0, 0.8], [0.5, 0.78]]) k.flat(star(0.06), x, 0.4565, z, C.butter, { rx: -PI / 2, rz: x });
    k.sheet(2, 9, (u, v) => { const t = v * 0.85; return [0.3 + u * 0.13, t < 0.4 ? 0.46 - t * 0.02 : 0.452 - (t - 0.4) * 0.85, 0.62 + min(t, 0.4) + (t > 0.4 ? 0.015 : 0)]; }, C.coral); k.seat(-0.1, 0.5);
  };
  M.library_ladder = k => {
    const r = rng(12), Z = -0.17, W = 0.82; k.box(0, 0, Z - 0.155, 1.64, 2.1, 0.03, 0x9f6b4a, { r: 0 }); for (const s of [-1, 0, 1]) k.box(s * W, 0, s ? Z : Z + 0.01, 0.055, 2.1, s ? 0.345 : 0.31, DARK, { r: s ? 0.012 : 0 }); k.box(0, 2.1, Z, 1.72, 0.08, 0.4, DARK, { r: 0.02, n: 1 }); k.box(0, 0, Z, 1.66, 0.09, 0.36, DARK, { r: 0.01 });
    const rows = [0.09, 0.53, 0.93, 1.33, 1.73]; rows.forEach((y, j) => { if (j) k.box(0, y - 0.035, Z, 1.6, 0.035, 0.32, DARK, { r: 0 }); for (const s of [-1, 1]) { const a = s < 0 ? -W + 0.03 : 0.03, b = s < 0 ? -0.03 : W - 0.03, special = (j === 2 && s < 0) || (j === 3 && s > 0) || (j === 1 && s > 0); shelved(k, r, a + (special && j === 3 ? 0.27 : 0), b - (special && j !== 3 ? 0.27 : 0), y, j ? 0.34 : 0.4, Z + 0.015, 0.25, !special, 1.95); } });
    // Between the books: a clock, a plant, a cat of china.
    k.at(-0.17, 0.93, -0.1, {}, () => { k.turn([[0, 0], [0.05, 0], [0.066, 0.09], [0, 0.085]], 0x8fcbb6, 0, 0, 0, { seg: 10 }); for (let i = 0; i < 6; i++) k.leaf(0, 0.08, 0, 0.16, 0.06, i * 1.05, i % 2 ? 0.2 : 0.9, i % 2 ? C.leaf : C.fern); });
    k.at(0.17, 1.33, -0.08, {}, () => { k.ball(0, 0.075, 0, 0.062, 0.078, 0.055, C.milk, { seg: 9 }); k.ball(0, 0.175, 0.01, 0.05, 0.045, 0.045, C.milk, { seg: 9 }); for (const s of [-1, 1]) { k.flat([[-0.02, 0], [0.02, 0], [0, 0.04]], s * 0.028, 0.208, 0, C.milk, { deep: 0.014, rz: -s * 0.2 }); k.bead(s * 0.018, 0.18, 0.053, [0.006, 0.008, 0.004], C.ink); } });
    k.at(0.66, 0.53, -0.08, {}, () => { k.disc(0, 0.12, -0.03, 0.095, 0.06, BRASS, { rx: PI / 2, seg: 14 }); k.disc(0, 0.12, 0.03, 0.076, 0.006, C.milk, { rx: PI / 2, seg: 14 }); k.box(0, 0.118, 0.038, 0.01, 0.055, 0.004, C.ink, { r: 0 }); k.box(0.018, 0.118, 0.038, 0.04, 0.009, 0.004, C.ink, { r: 0 }); k.box(0, 0, 0, 0.14, 0.03, 0.07, MID, { r: 0.006 }); });
    // The ladder rolls along a rail of brass.
    k.rod([-0.84, 1.92, 0.06], [0.84, 1.92, 0.06], 0.015, BRASS, { seg: 7 }); for (const x of [-0.8, 0, 0.8]) k.rod([x, 1.92, 0.06], [x, 1.92, -0.01], 0.012, BRASS, { seg: 5 }); const at = (x, t) => [x, 0.05 + t * 1.93, 0.37 - t * 0.29]; for (const x of [0.2, 0.56]) { k.rod(at(x, 0), at(x, 1), 0.024, C.honey, { seg: 6 }); k.disc(x - 0.012, 0.045, 0.37, 0.045, 0.024, BRASS, { rz: PI / 2, seg: 10 }); k.tube([at(x, 0.95), [x, 1.96, 0.1], [x, 1.95, 0.055], [x, 1.91, 0.045]], 0.011, BRASS, { along: 6, seg: 4 }); } for (let i = 0; i < 6; i++) { const p = at(0.38, 0.12 + i * 0.145); k.box(p[0], p[1], p[2], 0.34, 0.026, 0.07, C.oak, { r: 0.006 }); }
  };
  M.library_lamp = k => {
    k.turn([[0, 0], [0.1, 0], [0.105, 0.016], [0.06, 0.034], [0.022, 0.046], [0, 0.046]], BRASS, 0, 0, -0.03, { seg: 16, s: [1.15, 1, 0.85] }); k.turn([[0.016, 0.04], [0.026, 0.08], [0.013, 0.12], [0.013, 0.3], [0, 0.3]], BRASS, 0, 0, -0.03, { seg: 9 }); for (const s of [-1, 1]) k.tube([[0, 0.27, -0.03], [s * 0.1, 0.285, -0.03], [s * 0.175, 0.345, -0.005]], 0.009, BRASS, { along: 6, seg: 5 });
    // A roof of green glass, light below it.
    const arc = (R, u) => { const a = -0.25 + u * (PI + 0.5); return [cos(a) * R, sin(a) * R * 0.86]; }; k.at(0, 0.345, 0.0, { rx: 0.22 }, () => { k.sheet(1, 9, (u, v) => { const [z, y] = arc(0.095, v); return [(u - 0.5) * 0.36, y, z]; }, GREEN); for (const s of [-1, 1]) { k.flat(Array.from({ length: 9 }, (_, i) => { const a = -0.25 + i / 8 * (PI + 0.5); return [cos(a) * 0.095, sin(a) * 0.095 * 0.86]; }), s * 0.18, 0, 0, GREEN2, { ry: s * PI / 2 }); k.bead(s * 0.187, 0.02, 0, [0.014, 0.022, 0.022], BRASS); } k.rod([-0.18, 0.083, 0], [0.18, 0.083, 0], 0.01, BRASS, { seg: 6 }); k.glow(() => { k.rod([-0.15, 0.01, 0], [0.15, 0.01, 0], 0.032, 0xfff2c4, { seg: 8 }); k.flat(rect(0.35, 0.17), 0, -0.012, 0, 0xfff0bf, { rx: PI / 2 }); }); });
    k.rod([0.07, 0.3, 0.05], [0.07, 0.2, 0.06], 0.0025, BRASS, { seg: 3 }); k.bead(0.07, 0.192, 0.06, 0.013, WINE);
    // Ink, a pen, and the book one was writing in.
    k.box(-0.14, 0, 0.09, 0.075, 0.055, 0.075, INKY, { r: 0.014 }); k.disc(-0.14, 0.053, 0.09, 0.02, 0.022, BRASS, { seg: 9 }); lying(k, 0.1, 0, 0.085, 0.17, 0.034, 0.13, WINE, 0.25); k.at(0.1, 0.045, 0.09, { ry: -0.6, rz: 0.03 }, () => { k.rod([-0.07, 0, 0], [0.045, 0, 0], 0.0095, GREEN, { seg: 8 }); k.rod([0.045, 0, 0], [0.085, 0, 0], 0.0085, BRASS, { end: 0.001, seg: 6 }); k.ring(-0.01, 0, 0, 0.0095, 0.003, BRASS, { rz: PI / 2, seg: 8, tube: 3 }); });
  };
  M.library_glass = k => {
    // A shade of coloured glass, as in a church window: tulips round its edge.
    k.turn([[0, 0], [0.18, 0], [0.19, 0.02], [0.1, 0.05], [0.045, 0.1], [0.028, 0.2], [0.022, 0.6], [0.03, 0.66], [0.02, 0.72], [0.02, 1.2], [0, 1.2]], DARK, 0, 0, 0, { seg: 12 }); k.ring(0, 0.66, 0, 0.032, 0.012, BRASS, { seg: 10, tube: 4 });
    const n = 10, R = [[0.05, 1.5], [0.15, 1.45], [0.225, 1.35], [0.265, 1.235], [0.285, 1.13]], tone = [[0xbfe6c8, 0xa9dcb9], [0xffe7a6, 0xffd98a], [0x9fd8b2, 0x8acb9f], [0xff9c8c, 0xffc46f]]; k.glow(() => { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) k.turn([R[j + 1], R[j]], j === 3 ? [0xff8f86, 0xffc768, 0xb9a4ea, 0x86bdf0, 0xff9fc0][i % 5] : tone[j][i % 2], 0, 0, 0, { seg: 2, from: i / n * TAU, arc: TAU / n }); k.turn([[0, 1.14], [0.27, 1.14]].reverse(), 0xfff2c8, 0, 0, 0, { seg: 14 }); });
    for (let i = 0; i < n; i++) { const a = i / n * TAU; k.tube(R.map(([r, y]) => [sin(a) * r * 1.01, y, cos(a) * r * 1.01]), 0.0058, DARK, { along: 5, seg: 3 }); const b = a + PI / n; k.rod([sin(b) * 0.267, 1.235, cos(b) * 0.267], [sin(b) * 0.287, 1.13, cos(b) * 0.287], 0.004, DARK, { seg: 3 }); } R.forEach(([r, y], j) => k.ring(0, y, 0, r + 0.002, j === 4 ? 0.011 : 0.006, j === 4 ? BRASS : DARK, { seg: 20, tube: 4 })); k.turn([[0.055, 1.49], [0.03, 1.52], [0.012, 1.55], [0, 1.56]], BRASS, 0, 0, 0, { seg: 9 });
    k.rod([0.16, 1.16, 0.06], [0.16, 0.97, 0.06], 0.003, BRASS, { seg: 3 }); k.bead(0.16, 0.955, 0.06, [0.016, 0.02, 0.016], WINE); for (const [x, c, t, y] of [[0.02, WINE, 0.4, 0.045], [0.0, INKY, -0.2, 0.085]]) lying(k, 0.02 + x, y - 0.02, 0.13, 0.17, 0.04, 0.13, c, t + PI / 2);
  };
  M.library_plant = k => {
    // Somebody left a book open, and the story took root. Its fruits are small books.
    k.at(0, 0, 0.04, {}, () => { k.box(0, 0, 0, 0.84, 0.035, 0.6, MID, { r: 0.012 }); k.at(0, 0.03, 0, {}, () => open(k, 0.76, 0.5, 0.15, WINE)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * 0.22, 0.155 - (abs(i - 1.5) - 0.5) * 0.0, -0.15 + i * 0.1, 0.2 - (i === 3 ? 0.08 : 0), 0.022, 0.014, 0xd8c39c, { r: 0, rz: -s * 0.06 }); k.box(0.03, 0.12, 0.28, 0.035, 0.006, 0.1, C.sun, { r: 0 }); });
    k.tube([[0, 0.08, 0.02], [0.03, 0.34, 0.01], [-0.03, 0.55, 0], [0.01, 0.78, 0]], 0.036, 0xa56f4b, { along: 8, seg: 8 }); for (const [x, z] of [[-0.16, 0.1], [0.17, 0.08], [0.05, -0.15], [-0.08, -0.12]]) k.tube([[0, 0.17, 0.02], [x * 0.5, 0.17, z * 0.5 + 0.02], [x, 0.14, z + 0.02]], 0.02, 0xa56f4b, { along: 4, seg: 5 }); for (const [x, y, z] of [[0.2, 0.78, 0.04], [-0.2, 0.74, 0.02]]) k.tube([[0, 0.52, 0], [x * 0.5, 0.64, z], [x, y, z]], 0.018, 0xa56f4b, { along: 4, seg: 5 });
    for (const [x, y, z, r, c] of [[0, 0.95, 0, 0.21, GREEN], [-0.21, 0.84, 0.02, 0.16, GREEN2], [0.21, 0.86, 0.01, 0.165, GREEN2], [0.05, 0.84, 0.14, 0.14, C.leaf], [-0.04, 0.86, -0.15, 0.15, GREEN]]) k.ball(x, y, z, r, r * 0.88, r, c, { seg: 10 }); const r = rng(3); for (let i = 0; i < 12; i++) { const a = i * 2.4, t = 0.4 + r() * 1.3; k.leaf(sin(a) * sin(t) * 0.24, 0.93 + cos(t) * 0.2, cos(a) * sin(t) * 0.22, 0.12, 0.055, a - PI / 2, 0.5 - r(), i % 2 ? C.leaf : C.moss); }
    [[-0.27, 0.72, 0.1, WINE], [0.27, 0.72, 0.11, C.sun], [0.08, 0.7, 0.24, INKY], [-0.1, 0.8, 0.2, C.coral]].forEach(([x, y, z, c], i) => { k.rod([x, y, z], [x, y + 0.08, z - 0.02], 0.003, DARK, { seg: 3 }); k.at(x, y - 0.045, z, { ry: i * 0.5 - 0.7, rz: 0.12 }, () => { k.box(0, -0.035, 0, 0.066, 0.085, 0.032, c, { r: 0 }); k.box(0.005, -0.031, 0, 0.066, 0.077, 0.02, PAGE, { r: 0 }); }); });
  };
  views.library_compass = [-20, 48];
  M.library_turning = k => {
    const r = rng(33); for (let i = 0; i < 2; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 }, () => k.tube([[-0.34, 0.02, 0], [-0.17, 0.05, 0], [0, 0.1, 0], [0.17, 0.05, 0], [0.34, 0.02, 0]], 0.03, DARK, { along: 10, seg: 6 })); k.disc(0, 0.06, 0, 0.1, 0.09, DARK, { seg: 12 });
    for (let j = 0; j < 3; j++) k.at(0, 0.15 + j * 0.34, 0, { ry: [0.16, -0.2, 0.3][j] }, () => {
      k.box(0, 0, 0, 0.56, 0.035, 0.56, MID, { r: 0.012 }); k.box(0, 0.03, 0, 0.2, 0.31, 0.2, 0x9f6b4a, { r: 0 }); for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 }, () => { shelved(k, r, -0.25, 0.14, 0.035, 0.29, 0.17, 0.15, true, 1.15); for (const x of [0.2, 0.235]) k.box(x, 0.03, 0.262, 0.018, 0.31, 0.012, DARK, { r: 0 }); }); });
    k.box(0, 1.17, 0, 0.6, 0.04, 0.6, DARK, { r: 0.014, n: 1, ry: 0.3 }); k.at(0.0, 1.21, 0, { ry: -0.15 }, () => { open(k, 0.34, 0.24, 0.05, GREEN); }); k.at(0.06, 1.255, 0.03, { ry: 0.3 }, () => { for (const s of [-1, 1]) { k.ring(s * 0.045, 0.008, 0, 0.034, 0.006, BRASS, { seg: 12, tube: 4 }); } k.rod([-0.012, 0.012, 0], [0.012, 0.012, 0], 0.004, BRASS, { seg: 4 }); });
  };
  M.library_typewriter = k => {
    k.box(0, 0.015, 0.0, 0.4, 0.09, 0.36, GREEN, { r: 0.03, n: 1 }); k.box(0, 0.07, -0.08, 0.38, 0.1, 0.2, GREEN, { r: 0.03 }); k.flat(k.round(0.24, 0.045, 0.02, 3), 0, 0.125, 0.0205, BRASS); k.heart(0, 0.126, 0.021, 0.012, WINE, { deep: 0.004, n: 10 }); for (const s of [-1, 1]) { k.disc(s * 0.1, 0.166, -0.04, 0.05, 0.016, BRASS, { seg: 12 }); k.disc(s * 0.1, 0.182, -0.04, 0.018, 0.008, WINE, { seg: 8 }); for (const z of [-1, 1]) k.disc(s * 0.16, 0, z * 0.13, 0.02, 0.02, DARK, { seg: 7 }); }
    // Three steps of keys with nothing written on them, and one long one.
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.046 + (j % 2) * 0.014 - 0.006, y = 0.145 - j * 0.014, z = 0.048 + j * 0.037; k.disc(x, y - 0.03, z, 0.0168, 0.032, PAGE, { top: 0.018, seg: 5 }); } k.box(0, 0.097, 0.16, 0.2, 0.016, 0.018, WINE, { r: 0.006 });
    k.rod([-0.18, 0.215, -0.13], [0.18, 0.215, -0.13], 0.032, DARK, { seg: 10 }); for (const s of [-1, 1]) { k.disc(s * 0.2 - 0.012, 0.215, -0.13, 0.028, 0.024, BRASS, { rz: PI / 2, seg: 10 }); k.box(s * 0.165, 0.15, -0.13, 0.02, 0.07, 0.06, GREEN2, { r: 0.008 }); } k.tube([[-0.19, 0.22, -0.13], [-0.215, 0.26, -0.1], [-0.2, 0.28, -0.05]], 0.007, BRASS, { along: 5, seg: 4 }); k.bead(-0.198, 0.283, -0.046, 0.012, WINE);
    // What is being written: a picture.
    k.sheet(1, 7, (u, v) => { const a = v * 2.4, up = v > 0.3 ? (v - 0.3) * 0.26 : 0; return [(u - 0.5) * 0.24, 0.235 + up, -0.095 - (v < 0.3 ? (0.3 - v) * 0.05 : (v - 0.3) * 0.09)]; }, PAGE); k.at(0, 0.335, -0.118, { rx: -0.34 }, () => { k.disc(0.055, 0.045, 0.004, 0.022, 0.002, C.sun, { rx: PI / 2, seg: 10 }); k.flat([[-0.1, -0.05], [0.1, -0.05], [0.04, 0.0], [-0.01, -0.02], [-0.05, 0.025]], 0, 0, 0.006, GREEN2); });
  };
  M.library_compass = k => {
    // The map curls up at both ends; a dotted way leads to where the treasure is.
    k.sheet(14, 1, (u, v) => { const t = u * 2 - 1, e = max(0, abs(t) - 0.8) / 0.2, a = e * 4.2; return [Math.sign(t) * (min(abs(t), 0.8) * 0.28 + sin(a) * 0.022), 0.006 + (1 - cos(a)) * 0.022, (v - 0.5) * 0.34]; }, PAGE); k.flat(petals(0.085, 5, 4, 0.3), -0.09, 0.0075, -0.03, GREEN2, { rx: -PI / 2, s: [1.3, 1, 1] }); k.flat(petals(0.055, 4, 4, 0.3), 0.1, 0.0075, 0.08, C.pale, { rx: -PI / 2 }); k.flat(circle(0.03, 9), -0.02, 0.0075, 0.1, 0xa9d8ee, { rx: -PI / 2, s: [1.6, 1, 1] });
    for (let i = 0; i < 7; i++) k.box(-0.13 + i * 0.033, 0.008, -0.04 + sin(i * 0.8) * 0.045 + i * 0.008, 0.018, 0.003, 0.007, WINE, { r: 0, ry: -0.5 + i * 0.2 }); for (const t of [0.785, -0.785]) k.box(0.115, 0.008, 0.075, 0.045, 0.004, 0.011, WINE, { r: 0, ry: t });
    k.at(0.1, 0.006, -0.07, { ry: -0.3 }, () => { k.turn([[0, 0], [0.068, 0], [0.076, 0.012], [0.076, 0.03], [0.064, 0.036], [0.06, 0.028], [0, 0.028]], BRASS, 0, 0, 0, { seg: 18 }); k.disc(0, 0.028, 0, 0.058, 0.003, C.milk, { seg: 16 }); k.flat(star(0.045, 0.3, 4), 0, 0.0315, 0, GREEN2, { rx: -PI / 2 }); for (const [s, c] of [[1, WINE], [-1, INKY]]) k.flat([[-0.011, 0], [0.011, 0], [0, 0.048 * s]].slice(0).sort(() => 0), 0, 0.037, 0, c, { rx: -PI / 2, rz: 0.5, deep: 0.003 }); k.bead(0, 0.041, 0, 0.0085, BRASS); k.at(0, 0.03, -0.074, { rx: 1.15 }, () => { k.disc(0, 0, -0.07, 0.072, 0.012, BRASS, { seg: 16 }); k.flat(petals(0.04, 8, 3, 0.3), 0, 0.0125, -0.07, C.milk, { rx: -PI / 2 }); }); });
    k.at(-0.11, 0.032, 0.09, { ry: 0.45 }, () => { for (const [a, b, r, c] of [[-0.13, -0.03, 0.026, DARK], [-0.03, 0.07, 0.022, BRASS], [0.07, 0.15, 0.018, DARK]]) k.rod([a, 0, 0], [b, 0, 0], r, c, { seg: 10 }); for (const [x, r] of [[-0.13, 0.027], [-0.03, 0.027], [0.07, 0.023], [0.15, 0.02]]) k.ring(x, 0, 0, r, 0.0045, BRASS, { rz: PI / 2, seg: 12, tube: 3 }); k.disc(-0.1325, 0, 0, 0.022, 0.003, 0xa9d8ee, { rz: PI / 2, seg: 10 }); });
  };
  M.library_map = k => {
    const Z = 0.03; for (const s of [-1, 1]) { k.rod([-0.63, s * 0.44, Z], [0.63, s * 0.44, Z], 0.026, DARK, { seg: 9 }); for (const a of [-1, 1]) k.ball(a * 0.64, s * 0.44, Z, 0.022, 0.034, 0.034, BRASS, { seg: 8 }); } k.box(0, -0.43, Z - 0.012, 1.18, 0.86, 0.012, 0xf6e2b6, { r: 0 }); k.flat(rect(1.1, 0.78), 0, 0, Z + 0.0005, 0xbfe3ea); cord(k, [[-0.3, 0.45], [0, 0.49], [0.3, 0.45]], 0.014, 0.006, BRASS, { along: 6 });
    // Islands, each with something of its own: hills, palms, a ruin.
    const land = (pts, x, y, c, c2) => { k.flat(pts, x, y, Z + 0.001, 0xfff4d8, { s: 1.1 }); k.flat(pts, x, y, Z + 0.001, c, { deep: 0.008 }); k.flat(pts.map(([a, b]) => [a * 0.55, b * 0.5]), x, y + 0.01, Z + 0.0095, c2); };
    land(petals(0.2, 5, 5, 0.34), -0.32, 0.15, GREEN2, C.moss); land(petals(0.17, 4, 5, 0.4), 0.3, -0.17, C.butter, 0xffe6a8); land(petals(0.12, 5, 4, 0.3), 0.36, 0.21, C.pink, C.blush); land(petals(0.1, 4, 4, 0.3), -0.38, -0.24, C.lilac, 0xe6dcf8);
    for (const [x, y, s] of [[-0.36, 0.16, 1], [-0.27, 0.13, 0.8]]) k.flat([[-0.06 * s, 0], [0.06 * s, 0], [0, 0.11 * s]], x, y, Z + 0.01, 0xa9825f, { deep: 0.008 }); k.at(0.27, -0.2, Z + 0.01, {}, () => { k.box(0, 0, 0.004, 0.014, 0.1, 0.01, DARK, { r: 0 }); for (const a of [0.2, 1.2, 2, 2.95]) k.flat([[0, 0], [0.035, 0.014], [0.075, 0], [0.035, -0.014]], 0, 0.1, 0.008, C.fern, { rz: a }); });
    for (let i = 0; i < 9; i++) { const t = i / 8, x = -0.3 + t * 0.56, y = -0.02 + sin(t * 5) * 0.09 - t * 0.1; k.box(x, y, Z + 0.004, 0.035, 0.011, 0.005, WINE, { r: 0, rz: cos(t * 5) * 0.7 }); } for (const t of [0.785, -0.785]) k.at(0.35, -0.13, Z + 0.012, { rz: t }, () => k.box(0, -0.009, 0, 0.075, 0.018, 0.008, WINE, { r: 0 }));
    k.at(-0.02, 0.26, Z + 0.002, {}, () => { k.disc(0, 0, 0, 0.085, 0.004, PAGE, { rx: PI / 2, seg: 18 }); k.flat(star(0.085, 0.3, 4), 0, 0, 0.005, BRASS, { deep: 0.006 }); k.flat(star(0.05, 0.4, 4), 0, 0, 0.005, WINE, { rz: PI / 4, deep: 0.004 }); });
    k.at(0.03, -0.27, Z + 0.004, { rz: 0.06 }, () => { k.flat([[-0.06, 0], [-0.04, -0.035], [0.04, -0.035], [0.06, 0]], 0, 0, 0, DARK, { deep: 0.01 }); k.flat([[0.004, 0.01], [0.055, 0.02], [0.004, 0.11]], 0, 0, 0.002, C.milk, { deep: 0.006 }); k.flat([[-0.004, 0.01], [-0.004, 0.09], [-0.045, 0.02]], 0, 0, 0.002, C.coral, { deep: 0.006 }); }); for (const [x, y] of [[-0.14, -0.14], [0.14, 0.1], [-0.16, -0.3], [0.44, 0.02]]) k.flat([[-0.04, 0], [-0.02, 0.014], [0, 0], [0.02, 0.014], [0.04, 0], [0.02, 0.006], [0, -0.008], [-0.02, 0.006]], x, y, Z + 0.002, C.white);
  };
  M.library_owl = k => {
    // It has read everything in here at least once.
    const B = 0xb98259, L = 0xf1d3a4; k.flat(k.round(0.58, 0.13, 0.05, 3), 0, -0.29, 0, DARK, { deep: 0.03 }); k.box(0, -0.245, 0.088, 0.52, 0.035, 0.175, MID, { r: 0.012 });
    k.at(0, -0.02, 0, {}, () => {
      k.ball(0, 0, 0.1, 0.18, 0.22, 0.095, B, { seg: 14 }); k.ball(0, -0.04, 0.13, 0.125, 0.16, 0.08, L, { seg: 12 }); for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j % 2); i++) k.bead((i - (2 - (j % 2)) / 2) * 0.06, -0.0 - j * 0.055, 0.206 - j * 0.008, [0.02, 0.014, 0.008], BRASS);
      k.ball(0, 0.215, 0.1, 0.185, 0.145, 0.1, B, { seg: 14 }); for (const s of [-1, 1]) { k.flat([[-0.055, -0.02], [0.05, -0.02], [s * 0.03, 0.1]], s * 0.125, 0.315, 0.07, B, { deep: 0.05, rz: -s * 0.25 }); k.disc(s * 0.078, 0.215, 0.172, 0.082, 0.016, C.milk, { rx: PI / 2, seg: 16 }); k.ring(s * 0.078, 0.215, 0.19, 0.08, 0.0125, BRASS, { rx: PI / 2, seg: 18, tube: 5 }); k.ball(s * 0.07, 0.212, 0.188, 0.032, 0.036, 0.012, C.ink, { seg: 10 }); k.bead(s * 0.07 - 0.012, 0.226, 0.2, [0.01, 0.01, 0.005], C.white); k.ball(s * 0.185, -0.01, 0.1, 0.055, 0.165, 0.07, 0x9c6a48, { seg: 9, rz: s * 0.16 }); for (const t of [-0.02, 0.02]) k.bead(s * 0.065 + t, -0.205, 0.15, [0.016, 0.018, 0.028], C.sun); }
      k.at(0, 0.165, 0.2, {}, () => k.flat([[-0.022, 0.012], [0, -0.035], [0.022, 0.012]].map(p => p), 0, 0, -0.012, C.sun, { deep: 0.024 }));
    });
    shelvedOwl(k);
  };
  const shelvedOwl = k => { [[-0.23, 0.2, WINE, 0], [-0.19, 0.17, C.butter, 0], [0.19, 0.16, INKY, 0], [0.235, 0.21, GREEN, 0.08]].forEach(([x, h, c, t]) => { k.box(x, -0.21, 0.09, 0.036, h, 0.12, c, { r: 0, rz: -t }); k.box(x, -0.21 + h * 0.7, 0.092, 0.038, 0.016, 0.121, PAGE, { r: 0, rz: -t }); }); };
  M.library_pen = k => k.at(0, 0.02, 0, {}, () => {
    for (const x of [-0.26, 0.22]) { k.box(x, -0.04 + x * 0.2, 0, 0.05, 0.05, 0.03, DARK, { r: 0.01 }); }
    k.at(-0.02, 0, 0.058, { rz: 0.2 }, () => { const lay = (pts, c, x, seg = 14) => k.turn(pts, c, x, 0, 0, { seg, rz: -PI / 2 }); lay([[0, 0], [0.026, 0.004], [0.04, 0.03], [0.045, 0.1], [0.045, 0.34], [0.04, 0.345]], GREEN, -0.46); lay([[0.04, 0.0], [0.038, 0.2], [0.026, 0.27]], GREEN, -0.115); lay([[0.026, 0], [0.024, 0.07], [0, 0.072]], DARK, 0.15); for (const [x, r] of [[-0.43, 0.041], [-0.14, 0.046], [-0.115, 0.046], [0.155, 0.028]]) k.ring(x, 0, 0, r, 0.007, BRASS, { rz: PI / 2, seg: 14, tube: 4 }); k.flat([[0, 0.032], [0.05, 0.036], [0.17, 0], [0.05, -0.036], [0, -0.032]], 0.215, 0, 0.0, BRASS, { deep: 0.014 }); k.disc(0.27, 0, 0.014, 0.008, 0.002, C.ink, { rx: PI / 2, seg: 7 }); k.box(0.325, -0.0015, 0.0145, 0.1, 0.003, 0.001, C.ink, { r: 0 }); k.tube([[-0.44, 0.0, 0.045], [-0.3, 0.005, 0.058], [-0.17, 0.005, 0.05]], 0.009, BRASS, { along: 6, seg: 5 }); k.bead(-0.165, 0.005, 0.05, 0.016, BRASS); });
    // The line it draws turns into a flower.
    cord(k, [[0.37, 0.06], [0.46, 0.05], [0.5, -0.03], [0.44, -0.11], [0.3, -0.12], [0.1, -0.15], [-0.05, -0.12], [-0.12, -0.17], [-0.24, -0.15]], 0.016, 0.009, INKY, { along: 26, seg: 5 }); for (const [x, y, t] of [[0.28, -0.12, 2.3], [0.16, -0.145, 0.7], [-0.08, -0.14, 2.4]]) k.flat([[0, 0], [0.035, 0.018], [0.075, 0], [0.035, -0.018]], x, y, 0.012, GREEN2, { rz: t, deep: 0.008 }); k.flat(petals(0.062, 6, 4, 0.34), -0.28, -0.14, 0.01, WINE2, { deep: 0.014 }); k.bead(-0.28, -0.14, 0.026, [0.018, 0.018, 0.008], C.sun);
  });
  M.library_rug = k => {
    const L = (w, d, y, c) => k.box(0, y, 0, w, 0.0025, d, c, { r: 0 }); k.box(0, 0, 0, 1.88, 0.007, 1.34, WINE, { r: 0 }); L(1.76, 1.22, 0.007, PAGE); L(1.7, 1.16, 0.0085, GREEN); L(1.46, 0.92, 0.01, PAGE); L(1.42, 0.88, 0.0115, WINE);
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) felt(k, turned(rect(0.05, 0.05), PI / 4), 0.011, 0.002, i % 2 ? BRASS : PAGE, (i - 4.5) * 0.158, s * 0.52); for (let i = 0; i < 6; i++) felt(k, turned(rect(0.05, 0.05), PI / 4), 0.011, 0.002, i % 2 ? PAGE : BRASS, s * 0.79, (i - 2.5) * 0.158); for (let i = 0; i < 17; i++) k.box(s * 0.965, 0, (i - 8) * 0.078, 0.07, 0.005, 0.022, PAGE, { r: 0 }); }
    // A star in the middle with a smaller one in it, a quarter of one in each corner.
    const oval = (pts, a, b) => pts.map(([x, y]) => [x * a, y * b]); felt(k, oval(petals(0.34, 8, 4, 0.24), 1.45, 1), 0.0138, 0.0018, GREEN); felt(k, oval(petals(0.27, 8, 4, 0.24), 1.45, 1), 0.0152, 0.0018, PAGE); felt(k, oval(star(0.22, 0.6, 8), 1.4, 1), 0.0166, 0.0016, WINE2); felt(k, petals(0.1, 6, 4, 0.3), 0.0178, 0.0014, BRASS);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * PI / 2, r = 0.24 - 0.05 * abs(sin(t * 4)); return [cos(t) * r, sin(t) * r]; }); felt(k, [[0, 0], ...q], 0.0138, 0.002, GREEN, a * 0.71, b * 0.44, a > 0 ? (b > 0 ? PI / 2 : PI) : b > 0 ? 0 : -PI / 2); felt(k, circle(0.032, 9), 0.0155, 0.002, BRASS, a * 0.6, b * 0.34); }
  };
  papers.paper_books = [0xffffff, 1.2, (g, S) => {
    // Three boards of books, so pale that a picture before them is still the first thing one sees.
    g.fillStyle = '#eef1e2'; g.fillRect(0, 0, S, S); const r = rng(14), dye = ['#e3ead5', '#f7e7cf', '#dfe9e2', '#f5ddd0', '#e6e0ee', '#f9f0dc', '#d9e6d6', '#f1e3c4'], n = 3, H1 = S / n;
    for (let j = 0; j < n; j++) { const y = (j + 1) * H1 - S * 0.022; let x = 0, c = j * 3; while (x < S - 1) { const w = min(S * (0.03 + r() * 0.03), S - x), h = H1 * (0.58 + r() * 0.2), pause = r(); if (pause < 0.1 && x > S * 0.1 && x < S * 0.72) { const m = x + S * 0.07; g.fillStyle = '#f3d9c8'; brush.plate(g, m - S * 0.026, y - S * 0.052, S * 0.052, S * 0.052, S * 0.01); g.fillStyle = '#cfe0c2'; for (const a of [-0.8, -0.3, 0.3, 0.8]) { g.save(); g.translate(m, y - S * 0.05); g.rotate(a); g.beginPath(); g.ellipse(0, -S * 0.045, S * 0.013, S * 0.042, 0, 0, TAU); g.fill(); g.restore(); } x += S * 0.14; continue; }
      g.fillStyle = dye[(c += 1 + floor(r() * 3)) % 8]; brush.plate(g, x + 1, y - h, w - 2, h, S * 0.006); g.fillStyle = 'rgba(255,255,255,.65)'; g.fillRect(x + 1, y - h * 0.82, w - 2, S * 0.006); g.fillRect(x + 1, y - h * 0.24, w - 2, S * 0.006); x += w; }
      g.fillStyle = '#e4d4b6'; g.fillRect(0, y, S, S * 0.022); g.fillStyle = '#f6ecd6'; g.fillRect(0, y, S, S * 0.006); }
  }];
  papers.boards_parquet = [0xffffff, 1.44, (g, S) => {
    // Squares of four staves, each square turned against its neighbours, framed by a dark one.
    const n = 4, w = S / n, dye = ['#c98d5c', '#d59d6b', '#bf8152', '#dda978'], r = rng(6); g.fillStyle = '#9a6240'; g.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let q = 0; q < 4; q++) { const a = w * 0.055, b = (w - a * 2) / 4; g.fillStyle = dye[floor(r() * 4)]; if ((i + j) % 2) g.fillRect(i * w + a, j * w + a + q * b + 1, w - a * 2, b - 2); else g.fillRect(i * w + a + q * b + 1, j * w + a, b - 2, w - a * 2); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) brush.tiled(S, (a, b) => { g.save(); g.translate(i * w + a, j * w + b); g.rotate(PI / 4); g.fillStyle = '#f0c78f'; g.fillRect(-w * 0.05, -w * 0.05, w * 0.1, w * 0.1); g.restore(); });
  }];
  // ---- its yard ----
  M.library_bench = k => {
    // One book to sit on, one to lean against, and under them the ones that carry both.
    for (const s of [-1, 1]) { lying(k, s * 0.5, 0, 0.02, 0.36, 0.13, 0.44, s < 0 ? GREEN : INKY, PI / 2); lying(k, s * 0.5, 0.13, 0.02, 0.32, 0.12, 0.4, s < 0 ? 0xf3c96b : 0xf2a07c, PI / 2 + s * 0.14); k.seat(s * 0.36, 0.08); }
    k.box(0, 0.25, 0.04, 1.5, 0.03, 0.54, WINE, { r: 0.01 }); k.box(0.0, 0.28, 0.03, 1.45, 0.11, 0.49, PAGE, { r: 0 }); k.box(0, 0.39, 0.04, 1.5, 0.032, 0.54, WINE, { r: 0.01 }); k.box(0, 0.335, 0.277, 1.45, 0.008, 0.002, PAGE2, { r: 0 }); k.box(0, 0.4225, 0.05, 1.3, 0.002, 0.36, WINE2, { r: 0 });
    k.at(0, 0.42, -0.24, { rx: -0.14 }, () => { k.box(0, 0, -0.02, 1.48, 0.54, 0.03, GREEN, { r: 0.01 }); for (const s of [-1, 1]) { const q = 0.7, pts = [[0, 0], [q, 0], [q, 0.03], [q * 0.6, 0.062], [q * 0.28, 0.066], [q * 0.08, 0.045], [0, 0.02]].map(([a, b]) => [a * s, -b]); k.at(0, 0.03, 0, { rx: -PI / 2 }, () => { k.flat(s < 0 ? pts : pts.reverse(), 0, 0, 0, PAGE, { deep: 0.48 }); }); }
      // A hill and a sun on the one page, flowers on the other.
      k.disc(-0.2, 0.36, 0.062, 0.05, 0.006, C.sun, { rx: PI / 2, seg: 12 }); k.flat([[-0.24, 0], [0.24, 0], [0.16, 0.1], [0.04, 0.05], [-0.09, 0.16]], -0.35, 0.1, 0.062, GREEN2, { deep: 0.006 }); for (const [x, y, c] of [[0.24, 0.3, C.coral], [0.37, 0.24, C.lilac], [0.49, 0.32, C.butter]]) { k.box(x, 0.1, 0.06, 0.012, y - 0.1, 0.006, C.fern, { r: 0 }); k.flat(petals(0.05, 5, 3, 0.34), x, y, 0.066, c, { deep: 0.005 }); } });
    k.sheet(1, 4, (u, v) => [0.55 + u * 0.06, 0.4 - v * 0.22, 0.315 + sin(v * 3) * 0.012], C.sun);
  };
  M.library_box = k => {
    // Take one, leave one: a house for books on a post.
    k.box(0, 0, 0, 0.095, 0.72, 0.095, DARK, { r: 0.014 }); for (const s of [-1, 1]) k.rod([s * 0.03, 0.5, 0], [s * 0.19, 0.72, 0], 0.022, DARK, { seg: 5 }); k.box(0, 0.7, 0, 0.5, 0.035, 0.38, DARK, { r: 0.01 });
    const Y = 0.735; k.box(0, Y, -0.155, 0.46, 0.46, 0.025, GREEN2, { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.222, Y, 0, 0.03, 0.46, 0.33, GREEN, { r: 0 }); k.box(0, Y + 0.215, -0.01, 0.42, 0.018, 0.28, MID, { r: 0 }); const r = rng(4); for (const y of [0.002, 0.235]) { let x = -0.2, n = y > 0.1 ? 3 : 0; for (const w of [0.05, 0.04, 0.055, 0.045, 0.05, 0.05]) { if (!(y > 0.1 && x > 0.06)) k.box(x + w / 2, Y + y, 0.01, w - 0.004, 0.165 + r() * 0.04 - (y > 0.1 ? 0.0 : 0), 0.22, BOOKS[n % 10], { r: 0 }); n++; x += w; } } k.box(0.12, Y + 0.235, 0.02, 0.13, 0.04, 0.2, WINE, { r: 0 }); k.box(0.115, Y + 0.275, 0.02, 0.115, 0.035, 0.18, C.butter, { r: 0 });
    // The gable, the roof, a door standing open.
    k.flat([[-0.24, 0], [0.24, 0], [0, 0.19]], 0, Y + 0.46, 0.14, GREEN, { deep: 0.025 }); k.flat([[0.24, 0], [-0.24, 0], [0, 0.19]].map(p => [-p[0], p[1]]), 0, Y + 0.46, -0.165, GREEN, { deep: 0.02 }); for (const s of [-1, 1]) k.at(s * 0.145, Y + 0.55, 0, { rz: -s * 0.665 }, () => { k.box(0, 0, 0, 0.37, 0.035, 0.46, WINE, { r: 0.01 }); k.box(s * 0.06, 0.033, 0, 0.02, 0.006, 0.46, WINE2, { r: 0 }); }); k.heart(0, Y + 0.525, 0.166, 0.034, C.butter, { n: 12, deep: 0.01 }); k.rod([0, Y + 0.675, -0.235], [0, Y + 0.675, 0.235], 0.025, WINE2, { seg: 6 });
    for (const x of [-0.212, 0.212]) k.box(x, Y, 0.172, 0.035, 0.455, 0.02, C.milk, { r: 0 }); for (const y of [0, 0.42]) k.box(0, Y + y, 0.172, 0.4, 0.035, 0.02, C.milk, { r: 0 }); k.box(0, Y + 0.02, 0.172, 0.014, 0.42, 0.014, C.milk, { r: 0 }); k.bead(0.212, Y + 0.23, 0.188, 0.016, BRASS);
    for (const [x, z, c] of [[-0.12, 0.08, C.coral], [0.11, 0.1, C.butter], [-0.02, 0.13, C.lilac]]) { k.rod([x, 0, z], [x * 1.1, 0.16, z + 0.01], 0.006, C.fern, { seg: 3 }); k.flat(petals(0.045, 5, 3, 0.34), x * 1.1, 0.17, z + 0.016, c, { rx: -0.5 }); k.leaf(x, 0.01, z, 0.1, 0.04, x * 20, 0.8, C.leaf); k.leaf(x, 0.01, z, 0.09, 0.04, x * 20 + 2.4, 0.9, C.moss); }
  };
  M.library_cart = k => {
    for (const s of [-1, 1]) { k.at(0.16, 0.23, s * 0.285, {}, () => { k.ring(0, 0, 0, 0.2, 0.026, DARK, { rx: PI / 2, seg: 14, tube: 4 }); for (let i = 0; i < 3; i++) k.box(0, -0.19, 0, 0.022, 0.38, 0.02, MID, { r: 0, rz: i * PI / 3 + 0.2 }); k.disc(0, 0, -0.03, 0.045, 0.06, BRASS, { rx: PI / 2, seg: 8 }); }); k.rod([-0.34, 0.0, s * 0.19], [-0.34, 0.34, s * 0.19], 0.024, DARK, { seg: 5 }); k.rod([-0.3, 0.38, s * 0.22], [-0.6, 0.5, s * 0.2], 0.02, DARK, { seg: 5 }); }
    k.rod([-0.595, 0.5, -0.24], [-0.595, 0.5, 0.24], 0.02, MID, { seg: 6 }); k.box(0.06, 0.33, 0, 0.9, 0.04, 0.5, MID, { r: 0.01 }); for (const s of [-1, 1]) { k.box(0.06, 0.37, s * 0.24, 0.9, 0.13, 0.025, GREEN, { r: 0 }); k.box(0.06 + s * 0.44, 0.37, 0, 0.025, 0.13, 0.48, GREEN, { r: 0 }); }
    // Books standing in two rows, the ones behind higher.
    for (const [z, y, h] of [[0.1, 0.37, 0.25], [-0.12, 0.42, 0.3]]) { let x = -0.35, n = z > 0 ? 0 : 4, i = 0; while (x < 0.44) { const w = [0.062, 0.05, 0.072, 0.056][i % 4]; k.box(x + w / 2, y, z, w - 0.004, h * (0.82 + (i * 7 % 5) * 0.045), 0.2, BOOKS[(n += 3) % 10], { r: 0, rz: i % 7 === 5 ? 0.12 : 0 }); x += w; i++; } }
    // A striped awning.
    for (const s of [-1, 1]) for (const x of [-0.36, 0.48]) k.rod([x, 0.36, s * 0.22], [x, 1.02, s * 0.22], 0.015, C.milk, { seg: 4 }); for (let i = 0; i < 7; i++) k.sheet(1, 5, (u, v) => { const t = v * 2 - 1, e = abs(t) > 0.99, z = t * (e ? 0.31 : 0.5); return [-0.46 + (i + u) * 1.04 / 7, e ? 0.965 : 1.16 - 1.25 * z * z, z]; }, i % 2 ? C.milk : WINE); k.heart(0.06, 0.435, 0.254, 0.036, C.butter, { n: 10, deep: 0.01 });
  };
  M.library_reader = k => {
    // It bends over a pile of books and reads until late, with its glasses on.
    k.turn([[0.15, 0], [0.145, 0.04], [0.07, 0.07], [0.042, 0.15]], DARK, 0, 0, -0.2, { seg: 10 }); k.tube([[0, 0.1, -0.2], [0, 0.7, -0.24], [0, 1.2, -0.22], [0, 1.47, -0.08], [0, 1.44, 0.05]], 0.032, DARK, { along: 11, seg: 6 }); k.ring(0, 0.62, -0.24, 0.036, 0.014, BRASS, { seg: 8, tube: 4 });
    k.at(0, 1.33, 0.09, { rx: 0.5 }, () => { k.turn([[0.17, -0.1], [0.155, 0.0], [0.09, 0.09], [0.035, 0.12], [0, 0.125]], GREEN, 0, 0, 0, { seg: 12 }); k.ball(0, -0.085, 0, 0.142, 0.07, 0.142, 0xfff3c2, { seg: 10 }); k.ring(0, -0.1, 0, 0.17, 0.012, BRASS, { seg: 14, tube: 4 }); });
    k.at(0, 1.34, 0.245, { rx: 0.35 }, () => { for (const s of [-1, 1]) { k.ring(s * 0.07, 0, 0, 0.055, 0.0095, BRASS, { rx: PI / 2, seg: 11, tube: 3 }); k.bead(s * 0.07, -0.006, -0.012, [0.018, 0.022, 0.012], C.cocoa); } k.rod([-0.017, 0.008, 0], [0.017, 0.008, 0], 0.007, BRASS, { seg: 4 }); });
    let y = 0; for (const [w, h, d, c, t] of [[0.38, 0.12, 0.32, INKY, 1.5], [0.34, 0.14, 0.29, 0xf3c96b, 1.8], [0.35, 0.14, 0.29, WINE, 1.4]]) { lying(k, 0, y, 0.12, w, h, d, c, t); y += h; } k.at(0, y, 0.12, { rx: 0.1 }, () => open(k, 0.4, 0.27, 0.06, 0xf2a07c));
    for (const [x, t] of [[-0.24, 0.3], [0.23, 2]]) for (let i = 0; i < 3; i++) k.leaf(x, 0, 0.02, 0.13, 0.045, t + i * 2.1, 1.0, [C.leaf, C.fern, C.moss][i]);
  };
  LAMPS.library_reader = [{ x: 0, y: 1.25, z: 0.13, r: 1.6, halo: 0.46, color: 0xffd98a }];
  FENCES.fence_books = (THREE, o, line, r) => {
    let k = 0; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i]; o.box((a + c) / 2, 0.02, OUT - (b + d) / 2, hypot(c - a, d - b) + 0.1, 0.04, 0.17, DARK, { ry: Math.atan2(d - b, c - a) }); }
    walk(line, front => (front ? 0.125 : 0.25), (x, z, turn, w, end) => { const h = end ? 0.38 : 0.27 + (k * 7 % 5) * 0.026, c = [WINE, GREEN, 0xf3c96b, INKY, 0xe88d6c, 0x8fcbb6, 0xa88cc4, GREEN2][(k * 3 + floor(k / 8)) % 8], lean = k % 9 === 5 ? 0.1 : 0; o.box(x, 0.035 + h / 2, z, w - 0.006, h, 0.15, c, { ry: turn, rz: lean }); o.box(x, 0.037 + h / 2, z, (w - 0.006) * 0.66, h + 0.006, 0.136, PAGE, { ry: turn, rz: lean }); k++; });
  };
  STEPS.steps_books = (THREE, o, a, b, r) => along(a, b, 0.56, (d, n) => {
    const x = n % 2 ? 0.05 : -0.05, z = OUT - d, t = (n % 2 ? -1 : 1) * 0.1, c = [WINE, GREEN, INKY][n % 3]; o.box(x, 0.008, z, 0.66, 0.016, 0.44, c, { ry: t });
    for (const s of [-1, 1]) { const p = new THREE.Shape(); [[0, 0], [0.3, 0], [0.3, 0.018], [0.2, 0.03], [0.09, 0.034], [0.02, 0.024], [0, 0.012]].forEach(([u, v], i) => p[i ? 'lineTo' : 'moveTo'](u * s, v)); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.38, bevelEnabled: false }).translate(0, 0, -0.19), PAGE, x, 0.014, z, { ry: t }); for (let i = 0; i < 3; i++) { const u = s * 0.15, v = (i - 1) * 0.095; o.box(x + cos(t) * u + sin(t) * v, 0.0455, z - sin(t) * u + cos(t) * v, 0.19 - (i === 2 ? 0.06 : 0), 0.004, 0.02, i === 0 ? c : 0xdcc7a0, { ry: t, rz: -s * 0.03 }); } }
  });
  GATES.gate_books = (THREE, o, plain, z) => {
    // Two piles as tall as a door, and an open book face down across them for a roof.
    const pile = [[0.32, 3], [0.25, 0], [0.33, 2], [0.27, 6], [0.34, 4], [0.28, 1], [0.25, 0]];
    for (const q of [-1, 1]) { let y = 0; pile.forEach(([h, c], i) => { const t = ((i * 5 + (q > 0 ? 2 : 0)) % 7 - 3) * 0.045, dye = BOOKS[(c + (q > 0 ? 4 : 0)) % 10], x = q * 0.76, w = 0.32 - i * 0.006, d = 0.3, e = (i + (q > 0)) % 2 ? 1 : -1; o.box(x, y + 0.016, z, w, 0.032, d, dye, { ry: t }); o.box(x, y + h - 0.016, z, w, 0.032, d, dye, { ry: t }); o.box(x, y + h / 2, z, w - 0.04, h - 0.06, d - 0.03, PAGE, { ry: t }); o.cyl(x + e * (w / 2 - 0.02) * cos(t), y + h / 2, z - e * (w / 2 - 0.02) * sin(t), h * 0.5, h * 0.5, d, dye, { rx: PI / 2, seg: 6, scale: [0.34, 1, 1] }); y += h; }); }
    const lean = 0.2; for (const q of [-1, 1]) { const rot = { rz: -q * lean }, mid = 0.5, X = q * mid * cos(lean), Y = 2.31 - mid * sin(lean); o.box(X, Y, z, 1.04, 0.045, 0.5, WINE, rot); o.box(X, Y - 0.085, z, 0.97, 0.13, 0.45, PAGE, rot); for (const e of [0.06, 0.11]) o.box(X, Y - e, z, 0.975, 0.007, 0.453, PAGE2, rot); for (const e of [0.2, 0.9]) o.box(q * e * cos(lean), 2.335 - e * sin(lean), z, 0.035, 0.012, 0.502, BRASS, rot); }
    o.cyl(0, 2.3, z, 0.055, 0.055, 0.5, WINE, { rx: PI / 2, seg: 10 }); o.box(0.0, 2.1, z + 0.235, 0.07, 0.24, 0.01, C.sun); flower(THREE, o, 0xff9ec4, 0xffc24a, -0.76, 0.07, z + 0.2, 0.07, 0);
    for (const [x, c, g] of [[-0.9, 0xffd76e, 0.18], [0.9, 0xff9ec4, 0.2], [0.7, 0xfffaf0, 0.21]]) { o.add(lump(THREE), 0x8cc556, x, 0.05, z + g, { scale: [0.08, 0.065, 0.06] }); flower(THREE, o, c, 0xf4a83c, x, 0.12, z + g + 0.03, 0.06, 0); }
  };
  GATES.gate_books.whole = true;

  // ==================== cabin ====================
  // Logs with their bark on and light where they are cut, red checks, fir green, and snow on whatever stands outside.
  const BARK = 0xb57b4c, BARK2 = 0xc8915f, CUT = 0xf7d9a8, RINGS = 0xe0ac6e, SNOW = 0xfffdf9, SNOW2 = 0xdcebf7, ICE = 0xb5dbef, CHECK = 0xd9635a, CHECK2 = 0xb94c4b, FIR = 0x5a9c74, FIR2 = 0x7bb98c, WOOL = 0xfff6e6, IRON = 0x6d5350;
  // A log from a to b; its ends, which are cut, are discs looking along it.
  function log(k, a, b, r, c = BARK, o = {}) {
    k.rod(a, b, r, c, { seg: o.seg || 9, end: o.end }); const T = k.THREE, d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new T.Quaternion(), e = new T.Euler();
    for (const s of o.ends || [-1, 1]) { const p = s > 0 ? b : a, n = d.clone().multiplyScalar(s); q.setFromUnitVectors(new T.Vector3(0, 0, 1), n); e.setFromQuaternion(q, 'YXZ'); k.at(p[0] + n.x * 0.002, p[1] + n.y * 0.002, p[2] + n.z * 0.002, { rx: e.x, ry: e.y, rz: e.z }, () => { const R = s > 0 && o.end ? o.end : r, m = o.seg || 9; k.flat(circle(R * 0.84, m), 0, 0, 0, CUT); k.flat(circle(R * 0.5, m), 0, 0, 0.002, RINGS); k.flat(circle(R * 0.32, m), 0, 0, 0.004, CUT); }); }
  }
  const snow = (k, x, y, z, w, h, d, o = {}) => k.puff(x, y, z, w, h, d, SNOW, { e: 0.6, seg: 10, rows: 4, ...o });
  // Red checks: a cloth w by d, h thick, lighter and darker bands across it both ways.
  const plaid = (k, x, y, z, w, h, d, o = {}) => k.at(x, y, z, o, () => { k.box(0, 0, 0, w, h, d, CHECK, { r: min(h * 0.45, 0.02) }); const n = o.n || round(w / 0.19), m = o.m || round(d / 0.19); for (let i = 0; i < n; i++) k.box((i + 0.5 - n / 2) * w / n, h, 0, 0.038, 0.0018, d * 0.985, i % 2 ? CHECK2 : WOOL, { r: 0 }); for (let i = 0; i < m; i++) k.box(0, h + 0.0009, (i + 0.5 - m / 2) * d / m, w * 0.985, 0.0018, 0.03, i % 2 ? WOOL : CHECK2, { r: 0 }); });
  // A little fir of three skirts, for where a picture or a globe wants one.
  const fir = (k, x, y, z, s, snowy = true, seg = 7) => { k.disc(x, y, z, 0.03 * s, 0.1 * s, BARK, { seg: 5 }); for (let i = 0; i < 3; i++) { const r = (0.2 - i * 0.048) * s, b = y + (0.07 + i * 0.12) * s, h = 0.19 * s; k.turn([[0, b], [r, b], [0, b + h]], i % 2 ? FIR2 : FIR, x, 0, z, { seg }); if (snowy) k.turn([[r * 0.55, b + h * 0.47], [0, b + h * 1.03]], SNOW, x, 0, z, { seg }); } };
  const flake = (k, x, y, z, r, c, o = {}) => k.at(x, y, z, o, () => { for (let i = 0; i < 3; i++) k.flat(rect(r * 2, r * 0.17), 0, 0, i * 0.0006, c, { rz: i * PI / 3 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.flat([[-0.24, 0.2], [0, -0.06], [0.24, 0.2], [0, 0.1]].map(([u, v]) => [u * r, v * r]), cos(a) * r * 0.62, sin(a) * r * 0.62, 0.0018, c, { rz: a - PI / 2 }); } });

  M.cabin_sofa = k => {
    for (const s of [-1, 1]) { log(k, [s * 0.83, 0, 0.34], [s * 0.83, 0.64, 0.34], 0.07, BARK, { ends: [1] }); log(k, [s * 0.83, 0, -0.34], [s * 0.83, 0.9, -0.38], 0.07, BARK, { ends: [1] }); log(k, [s * 0.83, 0.56, -0.42], [s * 0.83, 0.56, 0.44], 0.055, BARK2); log(k, [s * 0.83, 0.2, -0.36], [s * 0.83, 0.2, 0.36], 0.045, BARK2, { ends: [] }); }
    log(k, [-0.9, 0.2, 0.36], [0.9, 0.2, 0.36], 0.065, BARK2); for (const [y, r] of [[0.5, 0.05], [0.7, 0.05]]) log(k, [-0.8, y, -0.37], [0.8, y, -0.37], r, BARK2, { ends: [] }); log(k, [-0.89, 0.86, -0.38], [0.89, 0.86, -0.38], 0.062, BARK2);
    for (const s of [-1, 1]) { k.puff(s * 0.38, 0.23, 0.03, 0.75, 0.2, 0.7, WOOL, { e: 0.3 }); k.puff(s * 0.38, 0.4, -0.26, 0.74, 0.44, 0.18, WOOL, { e: 0.36, rx: -0.12 }); k.seat(s * 0.38, 0.12); }
    // The blanket lies over the back and down to the seat.
    k.at(0.42, 0.845, -0.3, { rx: PI / 2 - 0.2 }, () => plaid(k, 0, 0, 0.19, 0.62, 0.03, 0.42, { rx: PI })); plaid(k, 0.42, 0.9, -0.38, 0.62, 0.028, 0.17, { m: 1 }); k.at(0.42, 0.9, -0.452, { rx: PI / 2 }, () => plaid(k, 0, 0, 0.16, 0.62, 0.02, 0.32, { rx: PI }));
    plaid(k, 0.42, 0.425, 0.06, 0.62, 0.022, 0.64, { m: 3 }); k.at(0.42, 0.44, 0.376, { rx: PI / 2 }, () => plaid(k, 0, 0, 0.1, 0.62, 0.02, 0.2, { m: 1 })); for (let i = 0; i < 8; i++) k.box(0.42 + (i - 3.5) * 0.08, 0.2, 0.388, 0.018, 0.045, 0.01, WOOL, { r: 0 });
    k.puff(-0.52, 0.42, -0.06, 0.36, 0.34, 0.15, FIR, { e: 0.5, ry: 0.35, rx: -0.22, seg: 12, rows: 6 }); k.at(-0.52, 0.59, -0.06, { ry: 0.35, rx: -0.22 }, () => flake(k, 0, 0, 0.076, 0.1, WOOL));
  };
  M.cabin_chair = k => {
    // Half of an old tree: hollow, and lined with fleece.
    const wall = (R, r, y0, y1, from, arc, seg) => { k.turn([[R, y0], [R * 1.03, (y0 + y1) / 2], [R, y1], [r, y1], [r, y0 + 0.02]], BARK, 0, 0, 0, { seg, from, arc }); k.turn([[R * 0.985, y1 + 0.002], [r * 1.02, y1 + 0.002]], CUT, 0, 0, 0, { seg, from, arc }); k.turn([[R * 0.95, y1 + 0.004], [R * 0.9, y1 + 0.004]], RINGS, 0, 0, 0, { seg, from, arc }); };
    k.turn([[0.4, 0], [0.385, 0.06], [0.375, 0.2], [0.38, 0.33], [0.33, 0.34]], BARK, 0, 0, 0, { seg: 18 }); k.disc(0, 0.3, 0, 0.35, 0.03, CUT, { seg: 16 }); wall(0.38, 0.31, 0.3, 0.6, 0.62, TAU - 1.24, 18); wall(0.375, 0.31, 0.58, 0.9, PI - 1.35, 2.7, 10); const end = (s, a, y0, y1) => { const q = [[0.305, y0], [0.388, y0], [0.38, y1], [0.305, y1]]; k.flat(s > 0 ? q : q.map(([x, y]) => [-x, y]).reverse(), 0, 0, 0, CUT, { ry: s * (a - PI / 2) }); }; for (const s of [-1, 1]) { end(s, 0.62, 0.3, 0.6); end(s, PI - 1.35, 0.6, 0.9); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; k.rod([sin(a) * 0.385, 0.03, cos(a) * 0.385], [sin(a + 0.05) * 0.378, 0.3 + (i % 3) * 0.02, cos(a + 0.05) * 0.378], 0.012, i % 2 ? BARK2 : 0x9c6640, { seg: 4 }); }
    // Fleece in tufts.
    k.puff(0, 0.3, 0.02, 0.64, 0.13, 0.64, WOOL, { e: 0.8, seg: 16, rows: 5 }); k.puff(0, 0.4, -0.235, 0.54, 0.47, 0.15, WOOL, { e: 0.55, seg: 14, rows: 7, rx: -0.06 }); for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * 0.36; k.ball(sin(a) * 0.335, 0.9 - abs(i - 3) * 0.006, cos(a) * 0.335, 0.075, 0.05, 0.06, i % 2 ? WOOL : 0xfdeed6, { seg: 8, ry: a }); } for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.36; k.ball(sin(a) * 0.33, 0.35, cos(a) * 0.335, 0.08, 0.06, 0.055, i % 2 ? WOOL : 0xfdeed6, { seg: 8, ry: a }); }
    // It has not quite finished being a tree.
    k.tube([[0.34, 0.5, 0.12], [0.395, 0.55, 0.14], [0.4, 0.64, 0.15]], 0.014, BARK2, { along: 5, seg: 5 }); k.leaf(0.4, 0.64, 0.15, 0.1, 0.06, 0.5, 0.9, C.leaf); k.leaf(0.4, 0.63, 0.15, 0.11, 0.06, 2.6, 0.7, C.moss); k.leaf(0.395, 0.55, 0.14, 0.09, 0.05, -1.2, 0.3, C.fern); k.heart(0, 0.2, 0.377, 0.04, CHECK, { deep: 0.012, n: 12 }); k.seat(0, 0.06);
  };
  // A mug, its handle to the right, and what is in it.
  const mug = (k, x, y, z, c, ry = 0) => k.at(x, y, z, { ry }, () => { k.turn([[0, 0], [0.042, 0], [0.05, 0.02], [0.05, 0.088], [0.043, 0.088], [0.041, 0.07], [0, 0.07]], null, 0, 0, 0, { seg: 12, paint: (a, h, b) => (h > 0.06 && hypot(a, b) < 0.0425 ? 0x9a6446 : c) }); k.ring(0.056, 0.045, 0, 0.026, 0.009, c, { rx: PI / 2, seg: 9, tube: 4 }); for (const [a, b] of [[-0.014, 0.008], [0.016, -0.008], [0.004, 0.02]]) k.box(a, 0.066, b, 0.02, 0.018, 0.02, SNOW, { r: 0.005, ry: a * 40 }); });
  M.cabin_table = k => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; log(k, [sin(a) * 0.3, 0, cos(a) * 0.25], [sin(a) * 0.2, 0.37, cos(a) * 0.17], 0.055, i % 2 ? BARK : BARK2, { ends: [] }); }
    // One slice of a very old tree, never quite round.
    const rim = (q, n = 24) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = 0.43 * (1 + 0.035 * sin(a * 3 + 1) + 0.02 * sin(a * 5)) * q; return [cos(a) * r, sin(a) * r * 0.86]; }); k.at(0, 0.36, 0, { rx: -PI / 2 }, () => { k.flat(rim(1), 0, 0, 0, BARK, { deep: 0.085 }); k.flat(rim(0.94), 0, 0, 0.085, CUT, { deep: 0.006 }); for (const [q, c] of [[0.74, RINGS], [0.7, CUT], [0.48, RINGS], [0.44, CUT], [0.24, RINGS], [0.19, CUT]]) k.flat(rim(q, 18), 0, 0, 0.0915 + (0.94 - q) * 0.004, c); });
    const Y = 0.455; mug(k, -0.17, Y, 0.1, CHECK, 0.5); mug(k, 0.18, Y, -0.08, 0x8fcbd0, -0.7);
    k.disc(0.06, Y, 0.17, 0.08, 0.012, SNOW, { top: 0.1, seg: 14 }); [[0.03, 0.15, 0.2], [0.1, 0.17, 1.1], [0.055, 0.2, 2]].forEach(([x, z, t], i) => { k.flat(star(0.042, 0.55), x, Y + 0.014 + i * 0.012, z, 0xd99a5b, { rx: -PI / 2, rz: t, deep: 0.014 }); k.bead(x, Y + 0.03 + i * 0.012, z, [0.012, 0.005, 0.012], SNOW); });
    k.turn([[0, 0], [0.06, 0], [0.085, 0.04], [0.075, 0.1], [0.05, 0.12], [0.052, 0.13], [0, 0.14]], FIR2, -0.1, Y, -0.16, { seg: 12 }); k.bead(-0.1, Y + 0.15, -0.16, 0.016, CHECK); k.tube([[-0.02, Y + 0.05, -0.16], [0.02, Y + 0.08, -0.16], [0.035, Y + 0.12, -0.16]], 0.013, FIR2, { along: 4, seg: 5 }); k.ring(-0.19, Y + 0.065, -0.16, 0.032, 0.008, FIR2, { rx: PI / 2, seg: 9, tube: 4 });
    // A sprig with two cones on it.
    for (let i = 0; i < 3; i++) k.leaf(-0.27, Y, -0.02, 0.13, 0.035, 2 + i * 0.6, 0.15, i % 2 ? FIR2 : FIR); k.ball(-0.28, Y + 0.022, 0.02, 0.032, 0.022, 0.022, 0x9c6640, { seg: 7 });
  };
  M.cabin_bed = k => {
    for (const s of [-1, 1]) { log(k, [s * 0.67, 0, -0.95], [s * 0.67, 1.14, -0.95], 0.075, BARK, { ends: [1] }); log(k, [s * 0.67, 0, 0.95], [s * 0.67, 0.64, 0.95], 0.075, BARK, { ends: [1] }); log(k, [s * 0.68, 0.24, -0.9], [s * 0.68, 0.24, 0.9], 0.07, BARK2, { ends: [] }); }
    for (const [y, c] of [[0.48, BARK2], [0.64, BARK], [0.8, BARK2], [0.96, BARK]]) log(k, [-0.66, y, -0.95], [0.66, y, -0.95], 0.078, c, { ends: [] }); log(k, [-0.75, 1.08, -0.95], [0.75, 1.08, -0.95], 0.06, BARK2); for (const [y, c] of [[0.24, BARK2], [0.42, BARK]]) log(k, [-0.66, y, 0.95], [0.66, y, 0.95], 0.07, c, { ends: [] });
    k.puff(0, 0.2, 0, 1.28, 0.2, 1.82, WOOL, { e: 0.14, seg: 16, rows: 5 }); for (const s of [-1, 1]) k.puff(s * 0.3, 0.37, -0.68, 0.54, 0.16, 0.34, s > 0 ? SNOW : 0xe6f1f8, { e: 0.42, seg: 12, rows: 6, rx: 0.16 });
    // Under red checks, and over one's feet a fleece.
    k.puff(0, 0.24, 0.24, 1.36, 0.2, 1.34, CHECK, { e: 0.14, seg: 18, rows: 5 }); for (let i = 0; i < 6; i++) k.box((i - 2.5) * 0.215, 0.4385, 0.24, 0.05, 0.003, 1.28, i % 2 ? CHECK2 : WOOL, { r: 0 }); for (let i = 0; i < 6; i++) k.box(0, 0.44, -0.3 + i * 0.215, 1.3, 0.003, 0.04, i % 2 ? WOOL : CHECK2, { r: 0 }); k.box(0, 0.41, -0.43, 1.34, 0.05, 0.19, WOOL, { r: 0.022 });
    const r = rng(9); for (let i = 0; i < 16; i++) k.ball((i % 4 - 1.5) * 0.26 + (r() - 0.5) * 0.06, 0.45, 0.56 + floor(i / 4) * 0.1, 0.16, 0.035, 0.085, i % 3 ? WOOL : 0xfdeed6, { seg: 7 });
    k.at(0, 0.72, -0.868, {}, () => k.heart(0, 0, 0, 0.1, CHECK, { deep: 0.03 })); k.seat(0.34, 0.52);
  };
  M.cabin_wood = k => {
    // Enough for a whole winter. In one of the gaps somebody is asleep already.
    const Y = 0.545; for (const z of [-0.15, 0.15]) k.ring(0, Y, z, 0.485, 0.026, 0x9c6640, { rx: PI / 2, seg: 30, tube: 5 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8; k.rod([cos(a) * 0.485, Y + sin(a) * 0.485, -0.15], [cos(a) * 0.485, Y + sin(a) * 0.485, 0.15], 0.014, 0x9c6640, { seg: 5 }); } for (const s of [-1, 1]) k.box(s * 0.2, 0, 0, 0.1, 0.1, 0.36, 0x9c6640, { r: 0.014 });
    const r = rng(2), R = 0.088, cells = []; for (let j = -2; j <= 2; j++) for (let i = 0; i < 5 - abs(j); i++) cells.push([(i - (4 - abs(j)) / 2) * R * 2.05, j * R * 1.78]); cells.forEach(([x, y], i) => {
      if (i === 10) { k.at(x, Y + y, 0.1, {}, () => { k.ball(0, -0.008, 0, 0.078, 0.07, 0.07, 0xa9795a, { seg: 9 }); for (let n = 0; n < 9; n++) { const a = n / 8 * PI; k.leaf(cos(a) * 0.06, sin(a) * 0.05, 0.02, 0.05, 0.025, cos(a) >= 0 ? 0 : PI, sin(a) * 1.3, 0x7d5540); } k.ball(0, -0.014, 0.05, 0.044, 0.038, 0.034, C.pale, { seg: 8 }); k.bead(0, -0.012, 0.086, 0.0105, C.ink); for (const s of [-1, 1]) { k.box(s * 0.02, 0.0, 0.079, 0.014, 0.004, 0.004, C.ink, { r: 0 }); k.bead(s * 0.032, -0.018, 0.074, [0.009, 0.007, 0.004], C.coral); } }); return; }
      const q = R * (0.9 + r() * 0.12), out = r() * 0.05, c = [BARK, BARK2, 0xa9724a][i % 3]; log(k, [x, Y + y, -0.15], [x, Y + y, 0.13 + out], q, c, { ends: [1], seg: 8 }); }); for (const [a, q] of [[0.52, 0.05], [1.57, 0.045], [2.62, 0.05], [3.66, 0.05], [5.76, 0.05], [4.71, 0.045]]) log(k, [cos(a) * 0.405, Y + sin(a) * 0.405, -0.13], [cos(a) * 0.405, Y + sin(a) * 0.405, 0.15], q, BARK2, { ends: [1], seg: 6 });
  };
  M.cabin_stove = k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.tube([[a * 0.2, 0.2, b * 0.15], [a * 0.26, 0.1, b * 0.19], [a * 0.27, 0.0, b * 0.22]], 0.024, IRON, { along: 5, seg: 6 }); k.box(0, 0.0, 0.03, 0.8, 0.025, 0.66, 0xe2b08a, { r: 0.008 });
    k.box(0, 0.19, 0, 0.58, 0.48, 0.44, IRON, { r: 0.05, n: 1 }); k.box(0, 0.655, 0, 0.66, 0.045, 0.52, IRON, { r: 0.018, n: 1 }); k.box(0, 0.17, 0, 0.64, 0.04, 0.5, IRON, { r: 0.014 });
    // The door with its window, and the fire.
    k.box(0, 0.25, 0.215, 0.42, 0.34, 0.03, 0x866763, { r: 0.012 }); k.glow(() => { k.flat(k.round(0.32, 0.23, 0.05, 3), 0, 0.425, 0.2465, null, { paint: (x, y) => (y > 0 ? 0xffb35a : 0xffd27a) }); for (const [x, h, w, c] of [[-0.07, 0.11, 0.045, 0xff8a4a], [0.06, 0.14, 0.05, 0xff8a4a], [0, 0.17, 0.05, 0xff9f4d], [0.005, 0.1, 0.03, 0xfff0b0], [-0.075, 0.06, 0.02, 0xffe08a], [0.065, 0.07, 0.024, 0xffe08a]]) k.flat([[-w, 0], [w, 0], [w * 0.75, h * 0.45], [0, h], [-w * 0.75, h * 0.45]], x, 0.325, 0.2475 + (c === 0xff8a4a ? 0 : c === 0xff9f4d ? 0.0008 : 0.0016), c); }); for (const x of [-0.05, 0.05]) k.box(x, 0.31, 0.247, 0.01, 0.23, 0.008, IRON, { r: 0 }); k.box(0, 0.312, 0.25, 0.28, 0.03, 0.02, BARK, { r: 0.008 }); k.ring(0.185, 0.42, 0.25, 0.022, 0.007, BRASS, { rx: PI / 2, seg: 10, tube: 4 }); for (const y of [0.29, 0.53]) k.box(-0.215, y, 0.22, 0.03, 0.05, 0.035, BRASS, { r: 0.006 }); k.flat(star(0.03, 0.5, 6), 0, 0.626, 0.222, BRASS, { deep: 0.008 }); k.box(0, 0.205, 0.215, 0.2, 0.03, 0.02, 0x866763, { r: 0.006 }); k.bead(0, 0.22, 0.24, 0.013, BRASS);
    // The pipe goes up and out through the wall behind it.
    k.disc(-0.1, 0.69, -0.1, 0.1, 0.05, IRON, { top: 0.08, seg: 14 }); k.tube([[-0.1, 0.7, -0.1], [-0.1, 1.2, -0.1], [-0.1, 1.62, -0.1], [-0.1, 1.78, -0.14], [-0.1, 1.82, -0.3]], 0.065, IRON, { along: 14, seg: 10 }); for (const y of [0.98, 1.4]) k.ring(-0.1, y, -0.1, 0.066, 0.012, BRASS, { seg: 14, tube: 4 }); k.disc(-0.1, 1.82, -0.3, 0.095, 0.02, BRASS, { rx: PI / 2, seg: 14 });
    // A kettle, and logs for later.
    k.at(0.15, 0.7, 0.05, { ry: 0.3 }, () => { k.turn([[0, 0], [0.085, 0], [0.1, 0.03], [0.09, 0.09], [0.045, 0.12], [0, 0.125]], 0x8fcbd0, 0, 0, 0, { seg: 14 }); k.bead(0, 0.137, 0, 0.016, CHECK); k.tube([[0.08, 0.04, 0], [0.13, 0.07, 0], [0.145, 0.11, 0]], 0.016, 0x8fcbd0, { along: 4, seg: 5 }); k.tube([[-0.07, 0.1, 0], [-0.05, 0.19, 0], [0.05, 0.19, 0], [0.07, 0.1, 0]], 0.008, BARK, { along: 8, seg: 4 }); });
  };
  M.cabin_lantern = k => {
    k.turn([[0, 0], [0.095, 0], [0.1, 0.015], [0.095, 0.055], [0.06, 0.075], [0.055, 0.09], [0, 0.09]], CHECK, 0, 0, 0, { seg: 16 }); k.ring(0, 0.035, 0, 0.1, 0.006, CHECK2, { seg: 16, tube: 4 }); k.disc(0.08, 0.05, 0.05, 0.014, 0.012, BRASS, { seg: 7 });
    k.disc(0, 0.085, 0, 0.022, 0.03, BRASS, { seg: 9 }); k.glow(() => { k.turn([[0, 0], [0.03, 0.02], [0.042, 0.055], [0.026, 0.1], [0, 0.145]], 0xffa94a, 0, 0.105, 0, { seg: 10 }); for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 - 0.5 }, () => k.flat([[-0.022, 0.014], [0, 0], [0.022, 0.014], [0.018, 0.042], [0, 0.085], [-0.018, 0.042]], 0, 0.118, 0.0435, 0xfff0a8)); });
    k.turn([[0.05, 0.245], [0.06, 0.255], [0.045, 0.285], [0.035, 0.29], [0.045, 0.305], [0.03, 0.33], [0, 0.335]], CHECK, 0, 0, 0, { seg: 14 }); for (const s of [-1, 1]) k.tube([[s * 0.088, 0.05, 0], [s * 0.102, 0.15, 0], [s * 0.088, 0.25, 0], [s * 0.04, 0.3, 0]], 0.008, CHECK2, { along: 8, seg: 5 }); for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 }, () => k.tube([[0, 0.085, 0.055], [0, 0.165, 0.078], [0, 0.25, 0.055]], 0.005, BRASS, { along: 5, seg: 4 })); k.ring(0, 0.165, 0, 0.078, 0.0045, BRASS, { seg: 14, tube: 3 });
    k.tube([[-0.09, 0.25, 0], [-0.08, 0.36, -0.01], [0, 0.425, -0.02], [0.08, 0.36, -0.01], [0.09, 0.25, 0]], 0.006, BRASS, { along: 14, seg: 5 }); k.rod([-0.035, 0.418, -0.019], [0.035, 0.418, -0.019], 0.014, BARK, { seg: 7 });
    for (const [x, z, t] of [[-0.06, 0.1, 0.4], [-0.02, 0.11, 2.4]]) k.leaf(x, 0.005, z, 0.1, 0.03, t, 0.1, FIR); k.bead(-0.04, 0.014, 0.11, 0.016, CHECK);
  };
  M.cabin_fir = k => {
    // In a sack, tied with a ribbon. The snow on it does not melt.
    k.puff(0, 0, 0, 0.4, 0.3, 0.4, 0xe2c08c, { e: 0.7, seg: 12, rows: 5 }); k.turn([[0.12, 0.25], [0.17, 0.34], [0.15, 0.345], [0.08, 0.28]], 0xeccf9f, 0, 0, 0, { seg: 12 }); k.ring(0, 0.27, 0, 0.13, 0.018, CHECK, { seg: 12, tube: 4 }); for (const s of [-1, 1]) { k.ball(s * 0.055, 0.28, 0.145, 0.055, 0.035, 0.02, CHECK, { seg: 8, rz: s * 0.35 }); k.box(s * 0.03, 0.17, 0.165, 0.026, 0.1, 0.01, CHECK, { r: 0, rz: s * 0.25 }); } k.bead(0, 0.275, 0.158, 0.02, CHECK2); k.disc(0, 0.28, 0, 0.045, 0.16, BARK, { seg: 8 });
    // Skirts of fir with a wavy hem, each with snow on its shoulders and its tips.
    const n = 9; [[0.39, 0.38, 0.42], [0.325, 0.62, 0.38], [0.255, 0.85, 0.34], [0.18, 1.07, 0.32]].forEach(([R, y, h], j) => { const turn = j * 0.35; k.at(0, y, 0, { ry: turn }, () => { k.turn([[R * 0.3, 0.06], [R, 0], [R * 0.52, h * 0.42], [R * 0.1, h * 0.86]], null, 0, 0, 0, { seg: n * 2, paint: (x, yy) => (yy > h * 0.3 ? FIR2 : FIR) }); k.turn([[R * 0.66, h * 0.3], [R * 0.5, h * 0.52], [R * 0.1, h * 0.98]], SNOW, 0, 0, 0, { seg: n, s: [1.03, 1, 1.03] }); for (let i = 0; i < n; i++) { const a = i / n * TAU; k.bead(sin(a) * R * 0.97, 0.008, cos(a) * R * 0.97, [R * 0.2, 0.032, R * 0.16], i % 3 === j % 3 ? SNOW : FIR, { ry: a }); } }); });
    k.turn([[0, 1.33], [0.07, 1.33], [0.0, 1.5]].map(([a, b]) => [a, b]), FIR2, 0, 0, 0, { seg: 8 }); k.ball(0, 1.47, 0, 0.045, 0.05, 0.045, SNOW, { seg: 8 });
    k.at(0.17, 1.0, 0.19, { ry: 0.6 }, () => { k.bead(0, 0.04, 0, [0.045, 0.042, 0.055], 0xa9795a); k.bead(0, 0.035, 0.02, [0.036, 0.034, 0.04], C.coral); k.bead(0, 0.085, 0.022, [0.034, 0.032, 0.034], 0xa9795a); for (const s of [-1, 1]) k.bead(s * 0.018, 0.092, 0.05, [0.006, 0.007, 0.004], C.ink); k.leaf(0, 0.083, 0.052, 0.026, 0.016, -PI / 2, 0, C.sun); });
    for (const [a, y, r] of [[2.2, 0.72, 0.28], [5.6, 0.55, 0.34]]) { k.ball(sin(a) * r, y - 0.05, cos(a) * r, 0.026, 0.045, 0.026, 0x9c6640, { seg: 6 }); k.bead(sin(a) * r, y - 0.01, cos(a) * r, [0.02, 0.01, 0.02], SNOW); }
  };
  M.cabin_skis = k => {
    // A pair on a stand, as one leaves them when one comes in, with everything else one had on.
    k.box(0, 0, 0, 0.68, 0.05, 0.42, BARK2, { r: 0.016 }); for (const s of [-1, 1]) log(k, [s * 0.29, 0.03, -0.1], [s * 0.29, 0.98, -0.14], 0.032, BARK, { ends: [1], seg: 7 }); log(k, [-0.34, 0.9, -0.13], [0.34, 0.9, -0.13], 0.028, BARK2, { seg: 7 });
    const ski = (x, t, c) => k.at(x, 0.05, 0.06, { rx: -0.13, rz: t }, () => { const P = [[0, 0], [0.5, 0.006], [1.0, 0.0], [1.34, 0.012]]; for (let i = 1; i < P.length; i++) { const [a, u] = P[i - 1], [b, v] = P[i], l = hypot(b - a, v - u); k.at(0, a, u, { rx: Math.atan2(v - u, b - a) }, () => k.box(0, -0.004, 0, 0.1, l + 0.008, 0.022, c, { r: 0.006 })); } k.at(0, 1.335, 0.001, { rx: 0.34 }, () => { k.flat([[-0.05, 0], [0.05, 0], [0.05, 0.13], [0.038, 0.21], [0.012, 0.27], [-0.012, 0.27], [-0.038, 0.21], [-0.05, 0.13]], 0, 0, 0, c, { deep: 0.02 }); k.box(0, 0.09, 0.003, 0.103, 0.03, 0.02, WOOL, { r: 0 }); }); k.box(0, 0.62, 0.022, 0.075, 0.2, 0.03, BARK, { r: 0.008 }); k.box(0, 0.74, 0.03, 0.1, 0.035, 0.05, BRASS, { r: 0.01 }); k.at(0, 1.14, 0.0175, {}, () => flake(k, 0, 0, 0, 0.036, WOOL)); });
    ski(-0.1, 0.05, CHECK); ski(0.07, -0.05, CHECK);
    for (const [x, t] of [[-0.25, -0.03], [0.24, 0.05]]) k.at(x, 0.05, 0.1, { rx: -0.19, rz: t }, () => { k.rod([0, 0, 0], [0, 1.2, 0], 0.0115, 0x8fcbd0, { seg: 6 }); k.ring(0, 0.1, 0, 0.05, 0.008, FIR, { seg: 10, tube: 4 }); for (const q of [0, PI / 2]) k.box(0, 0.097, 0, 0.1, 0.006, 0.008, FIR, { r: 0, ry: q }); k.disc(0, 1.1, 0, 0.019, 0.14, FIR, { seg: 7 }); k.ring(0, 1.16, 0.035, 0.035, 0.005, FIR, { rz: PI / 2, seg: 9, tube: 3 }); });
    // The cap and the goggles.
    k.at(0.29, 0.98, -0.14, { rz: -0.15 }, () => { k.turn([[0.1, -0.02], [0.105, 0.03], [0.08, 0.1], [0, 0.135]], FIR, 0, 0, 0, { seg: 12 }); k.ring(0, 0.0, 0, 0.098, 0.022, WOOL, { seg: 12, tube: 5 }); k.ball(0, 0.15, 0, 0.038, 0.036, 0.038, WOOL, { seg: 8 }); }); k.at(-0.29, 0.86, -0.085, { rx: -0.1 }, () => { k.puff(0, -0.04, 0, 0.18, 0.085, 0.05, 0x8fcbd0, { e: 0.5, seg: 12, rows: 5 }); k.puff(0, -0.026, 0.014, 0.145, 0.056, 0.045, C.sun, { e: 0.5, seg: 10, rows: 5 }); });
  };
  M.cabin_sled = k => {
    for (const s of [-1, 1]) { k.tube([[s * 0.2, 0.03, -0.52], [s * 0.2, 0.02, 0.0], [s * 0.2, 0.025, 0.34], [s * 0.2, 0.1, 0.5], [s * 0.2, 0.26, 0.54], [s * 0.2, 0.33, 0.44]], 0.02, CHECK, { along: 16, seg: 6 }); for (const z of [-0.34, 0.0, 0.3]) k.rod([s * 0.2, 0.03, z], [s * 0.19, 0.22, z], 0.02, BARK, { seg: 6 }); k.rod([s * 0.19, 0.215, -0.48], [s * 0.2, 0.3, 0.46], 0.018, BARK, { seg: 6 }); } for (const z of [-0.34, 0.0, 0.3]) k.box(0, 0.2, z, 0.42, 0.03, 0.045, BARK, { r: 0.008 }); k.rod([-0.21, 0.33, 0.44], [0.21, 0.33, 0.44], 0.02, BARK2, { seg: 7 });
    for (let i = 0; i < 5; i++) k.box((i - 2) * 0.096, 0.235, -0.05, 0.084, 0.026, 0.94, i % 2 ? 0xe5b67f : 0xf0c893, { r: 0.01, rx: -0.03 });
    // A cushion, a blanket, and the rope to pull it by.
    plaid(k, 0, 0.262, -0.24, 0.46, 0.06, 0.4, { m: 2, n: 3 }); k.puff(0, 0.31, -0.42, 0.44, 0.16, 0.13, WOOL, { e: 0.6, seg: 12, rows: 6 }); for (const x of [-0.11, 0.11]) k.box(x, 0.31, -0.42, 0.03, 0.166, 0.136, CHECK, { r: 0.012 });
    k.tube([[-0.18, 0.33, 0.45], [-0.15, 0.24, 0.57], [0, 0.265, 0.3], [0.14, 0.29, 0.16], [0.02, 0.285, 0.05], [-0.1, 0.28, 0.13], [0.0, 0.29, 0.24], [0.16, 0.26, 0.5], [0.18, 0.33, 0.45]], 0.009, WOOL, { along: 32, seg: 4 }); k.at(0, 0.35, 0.462, { rx: 0 }, () => { k.disc(0, 0, 0, 0.028, 0.03, BRASS, { top: 0.014, seg: 9 }); k.bead(0, -0.006, 0, 0.012, CHECK); });
  };
  M.cabin_globe = k => {
    k.turn([[0, 0], [0.13, 0], [0.135, 0.02], [0.12, 0.05], [0.105, 0.06], [0.11, 0.075], [0, 0.08]], BARK, 0, 0, 0, { seg: 18 }); k.ring(0, 0.03, 0, 0.13, 0.008, BRASS, { seg: 18, tube: 4 }); k.flat(star(0.022, 0.5, 6), 0, 0.045, 0.1245, BRASS, { deep: 0.006, rx: -0.3 });
    const Y = 0.2; k.glass(() => k.put(new k.THREE.SphereGeometry(0.143, 16, 10), 0xe6f5fc, 0, Y, 0)); k.turn([[0.113, 0.112], [0.085, 0.13], [0.03, 0.143], [0, 0.144]], SNOW, 0, 0, 0, { seg: 16 }); k.turn([[0.1, 0.075], [0.113, 0.112]], SNOW2, 0, 0, 0, { seg: 16 });
    // The cabin itself, and two firs.
    k.at(-0.015, 0.14, 0.01, { ry: 0.35 }, () => { k.box(0, 0, 0, 0.09, 0.05, 0.07, BARK2, { r: 0 }); for (const s of [-1, 1]) { k.flat([[-0.045, 0], [0.045, 0], [0, 0.04]], 0, 0.05, s * 0.035, BARK2, { ry: s > 0 ? 0 : PI }); k.at(s * 0.027, 0.074, 0, { rz: -s * 0.72 }, () => k.box(0, 0, 0, 0.072, 0.014, 0.092, SNOW, { r: 0.004 })); } k.box(0.012, 0, 0.036, 0.02, 0.034, 0.003, CHECK, { r: 0 }); k.box(-0.022, 0.017, 0.036, 0.018, 0.018, 0.003, C.sun, { r: 0 }); k.box(0.026, 0.07, -0.015, 0.016, 0.045, 0.016, CHECK, { r: 0 }); });
    fir(k, 0.075, 0.125, 0.0, 0.2, true, 6); fir(k, -0.08, 0.125, -0.03, 0.24, true, 6); for (const [x, y, z] of [[0.05, 0.28, 0.06], [-0.06, 0.26, 0.07], [0.0, 0.31, 0.03], [0.09, 0.23, 0.05], [-0.1, 0.21, 0.05], [0.03, 0.24, 0.1], [-0.03, 0.22, 0.11]]) k.bead(x, y, z, 0.0085, SNOW); k.flat([[-0.012, 0], [0.006, 0.006], [0.03, 0.06], [0.014, 0.066]], -0.07, Y + 0.05, 0.113, C.white, { rx: -0.4, ry: -0.5 });
  };
  M.cabin_cuckoo = k => {
    k.at(0, 0.12, 0, {}, () => {
      k.box(0, -0.22, 0.07, 0.36, 0.36, 0.14, BARK2, { r: 0.01 }); k.flat([[-0.18, 0], [0.18, 0], [0, 0.17]], 0, 0.14, 0, BARK2, { deep: 0.14 }); for (const y of [-0.15, -0.06, 0.03]) k.box(0, y, 0.1405, 0.335, 0.007, 0.003, BARK, { r: 0 }); k.box(0, -0.245, 0.1, 0.42, 0.035, 0.2, BARK, { r: 0.01 });
      // The roof, with snow as thick as the boards below it.
      for (const s of [-1, 1]) k.at(s * 0.135, 0.226, 0.1, { rz: -s * 0.755 }, () => { k.box(0, -0.016, 0, 0.35, 0.03, 0.235, BARK, { r: 0.008 }); k.puff(-s * 0.012, 0.01, 0, 0.35, 0.05, 0.235, SNOW, { e: 0.35, seg: 10, rows: 4 }); }); k.puff(0, 0.305, 0.1, 0.14, 0.075, 0.24, SNOW, { e: 0.6, seg: 10, rows: 5 }); for (const s of [-1, 1]) for (const [x, l] of [[0.255, 0.06], [0.225, 0.04]]) k.rod([s * x, 0.13 + (0.255 - x), 0.205], [s * x, 0.13 + (0.255 - x) - l, 0.205], 0.0015, ICE, { end: 0.009, seg: 5 });
      // Hours without numbers; out of its door above them comes the bird.
      k.disc(0, -0.06, 0.142, 0.115, 0.012, CHECK, { rx: PI / 2, seg: 22 }); k.disc(0, -0.06, 0.154, 0.095, 0.004, WOOL, { rx: PI / 2, seg: 20 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.bead(sin(a) * 0.08, -0.06 + cos(a) * 0.08, 0.159, i % 3 ? 0.0055 : 0.0095, i % 3 ? BARK : CHECK); } k.box(0, -0.06, 0.159, 0.009, 0.066, 0.004, C.cocoa, { r: 0, rz: 0 }); k.at(0, -0.06, 0.163, { rz: -1.9 }, () => k.box(0, 0, 0, 0.011, 0.05, 0.004, C.cocoa, { r: 0 })); k.bead(0, -0.06, 0.166, 0.01, BRASS);
      k.flat([[-0.04, 0], [0.04, 0], [0.04, 0.05], ...Array.from({ length: 5 }, (_, i) => [cos(i / 4 * PI) * 0.04, 0.05 + sin(i / 4 * PI) * 0.035])], 0, 0.085, 0.1425, C.cocoa); for (const s of [-1, 1]) k.at(s * 0.042, 0.085, 0.143, { ry: -s * 2.1 + (s > 0 ? 0 : 0) }, () => k.box(s * 0.021, 0, 0, 0.04, 0.07, 0.008, FIR, { r: 0 })); k.rod([0, 0.1, 0.13], [0, 0.1, 0.2], 0.008, BARK, { seg: 5 }); k.at(0, 0.1, 0.205, {}, () => { k.bead(0, 0.03, 0, [0.03, 0.028, 0.036], 0x8fc4e8); k.bead(0, 0.062, 0.016, [0.023, 0.022, 0.023], 0x8fc4e8); k.leaf(0, 0.062, 0.036, 0.026, 0.015, -PI / 2, 0, C.sun); for (const s of [-1, 1]) k.bead(s * 0.013, 0.067, 0.034, [0.0045, 0.0055, 0.003], C.ink); });
      fir(k, -0.125, -0.212, 0.165, 0.3, true, 6); fir(k, 0.14, -0.212, 0.16, 0.24, true, 6); k.puff(0, -0.215, 0.15, 0.4, 0.022, 0.07, SNOW, { e: 0.6, seg: 10, rows: 3 });
    });
    k.rod([0, -0.12, 0.06], [0, -0.36, 0.06], 0.005, BRASS, { seg: 5 }); k.heart(0, -0.385, 0.05, 0.045, CHECK, { deep: 0.018 }); for (const [x, y] of [[-0.11, -0.3], [0.11, -0.42]]) { k.rod([x, -0.12, 0.07], [x, y + 0.05, 0.07], 0.0035, BRASS, { seg: 4 }); k.turn([[0, -0.05], [0.02, -0.04], [0.028, -0.005], [0.018, 0.035], [0, 0.05]], 0x9c6640, x, y, 0.07, { seg: 8 }); for (let j = 0; j < 3; j++) k.ring(x, y - 0.025 + j * 0.022, 0.07, 0.024 - abs(j - 1) * 0.004, 0.005, BARK, { seg: 8, tube: 3 }); }
  };
  M.cabin_mittens = k => {
    const y = x => 0.2 - 0.1 * (1 - (x / 0.62) ** 2), Z = 0.03; k.tube(Array.from({ length: 9 }, (_, i) => { const x = -0.62 + i * 0.155; return [x, y(x), Z]; }), 0.006, BARK, { along: 16, seg: 4 }); for (const s of [-1, 1]) { k.disc(s * 0.62, 0.2, 0, 0.035, 0.045, BARK2, { rx: PI / 2, seg: 10 }); k.bead(s * 0.62, 0.2, 0.05, [0.02, 0.02, 0.01], BRASS); }
    const peg = x => k.box(x, y(x) - 0.03, Z + 0.006, 0.02, 0.065, 0.026, C.pale, { r: 0.004 });
    const mitten = (x, s, c, t) => { k.at(x, y(x) - 0.02, Z, { rz: t }, () => { k.puff(0, -0.31, 0, 0.17, 0.27, 0.055, c, { e: 0.72, seg: 12, rows: 6 }); k.puff(s * 0.085, -0.21, 0, 0.08, 0.14, 0.045, c, { e: 0.8, seg: 8, rows: 5, rz: -s * 0.5 }); k.puff(0, -0.085, 0, 0.16, 0.085, 0.062, WOOL, { e: 0.4, seg: 10, rows: 4 }); for (let i = 0; i < 4; i++) k.box((i - 1.5) * 0.034, -0.08, 0.0305, 0.008, 0.07, 0.004, 0xead9bd, { r: 0 }); flake(k, 0, -0.19, 0.0295, 0.05, WOOL); }); peg(x - 0.045); peg(x + 0.045); };
    mitten(-0.44, 1, CHECK, 0.08); mitten(-0.17, -1, CHECK, 0.02);
    // A cap with a bobble, and a sock with a hole in it.
    k.at(0.13, y(0.13) - 0.03, Z, { rz: PI }, () => { k.turn([[0.105, 0], [0.108, 0.06], [0.09, 0.14], [0.05, 0.195], [0, 0.21]], null, 0, 0, 0, { seg: 14, s: [1, 1, 0.42], paint: (a, h) => (h > 0.1 ? 0x7bb98c : FIR) }); k.ring(0, 0.03, 0, 0.1, 0.028, WOOL, { seg: 14, tube: 5, s: [1, 1, 0.45] }); k.ball(0, 0.23, 0, 0.042, 0.04, 0.035, WOOL, { seg: 8 }); }); peg(0.06); peg(0.2);
    k.at(0.43, y(0.43) - 0.01, Z, { rz: -0.07 }, () => { k.box(0, -0.2, 0, 0.1, 0.2, 0.05, 0x8fcbd0, { r: 0.02 }); k.puff(0.045, -0.3, 0, 0.2, 0.125, 0.056, 0x8fcbd0, { e: 0.6, seg: 12, rows: 5 }); k.puff(0.115, -0.295, 0, 0.075, 0.105, 0.06, C.butter, { e: 0.7, seg: 8, rows: 5 }); k.box(0, -0.045, 0, 0.108, 0.05, 0.056, C.butter, { r: 0.016 }); for (const h of [-0.1, -0.15]) k.box(0, h, 0, 0.103, 0.018, 0.053, WOOL, { r: 0 }); k.bead(-0.02, -0.255, 0.026, [0.018, 0.016, 0.005], C.pale); }); peg(0.43);
  };
  M.cabin_quilt = k => {
    // Nine squares, in every other one a flake, and no two flakes alike.
    log(k, [-0.47, 0.47, 0.026], [0.47, 0.47, 0.026], 0.022, BARK, { seg: 7 }); for (const x of [-0.3, 0, 0.3]) k.box(x, 0.4, 0.008, 0.07, 0.095, 0.036, CHECK, { r: 0.01 }); k.box(0, -0.49, 0.004, 0.88, 0.9, 0.018, CHECK, { r: 0.008 }); const w = 0.27, Y = -0.04;
    for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * w, y = Y + (1 - floor(i / 3)) * w; k.puff(x, y - w / 2 + 0.004, 0.0215, w - 0.012, w - 0.012, 0.022, i % 2 ? WOOL : [0x6f9fca, FIR, 0x6f9fca][floor(i / 3)], { e: 0.22, seg: 12, rows: 6 }); if (i % 2 === 0) { flake(k, x, y, 0.034, 0.1, WOOL, { rz: i * 0.26 }); k.flat(star(0.026 + (i % 4) * 0.005, 0.5, 6), x, y, 0.0362, [C.butter, CHECK, C.butter, CHECK, C.butter][i / 2], { deep: 0.003 }); } else if (i === 1 || i === 7) { for (let j = 0; j < 3; j++) k.flat([[-0.075 + j * 0.016, 0], [0.075 - j * 0.016, 0], [0, 0.075]], x, y - 0.075 + j * 0.045, 0.034 + j * 0.001, j % 2 ? FIR2 : FIR); k.box(x, y - 0.098, 0.033, 0.02, 0.025, 0.002, BARK, { r: 0 }); } else k.heart(x, y + 0.004, 0.033, 0.066, CHECK, { deep: 0.004, n: 18 }); }
  };
  views.cabin_rug = [-18, 46];
  M.cabin_rug = k => {
    // A fleece, spread out: tufts that lie over one another from the edge to the middle, as they grow.
    const body = a => 1 + 0.13 * cos(a * 4) + 0.05 * sin(a) + 0.02 * sin(a * 3), at = (a, q) => [cos(a) * 0.72 * body(a) * q, sin(a) * 0.47 * body(a) * q], r = rng(8), dye = [SNOW, 0xfffaf1, 0xfcf2e2, SNOW, 0xf7e9d3];
    felt(k, Array.from({ length: 48 }, (_, i) => at(i / 48 * TAU, 1.05)), 0, 0.007, 0xe3c8a2);
    [[1, 44, 0.24, 0.15], [0.86, 40, 0.23, 0.15], [0.7, 34, 0.23, 0.15], [0.54, 28, 0.22, 0.14], [0.37, 20, 0.2, 0.13], [0.19, 11, 0.17, 0.12], [0.05, 5, 0.12, 0.11]].forEach(([q, n, l, w], j) => { for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * TAU, [x, y] = at(a, q), out = Math.atan2(y * 1.5, x) + (r() - 0.5) * 0.5, m = l * (0.86 + r() * 0.3); k.at(x, 0.0075 + j * 0.0017 + (i % 2) * 0.0005, -y, { ry: out }, () => k.flat([[-m * 0.62, -w * 0.3], [-m * 0.1, -w * 0.5], [m * 0.24, -w * 0.3], [m * 0.42, 0.01], [m * 0.16, w * 0.34], [-m * 0.1, w * 0.5], [-m * 0.62, w * 0.3]], 0, 0, 0, j ? dye[(i * 3 + j + floor(r() * 2)) % 5] : i % 2 ? 0xe6cba2 : 0xf6e5ca, { rx: -PI / 2 })); } });
  };
  papers.paper_knit = [0xffffff, 1.0, (g, S) => {
    // Knitted: row upon row of little hearts, and in them flakes, firs and a zigzag, as on a good pullover.
    const n = 32, u = S / n, base = '#e7f1f6'; g.fillStyle = base; g.fillRect(0, 0, S, S); const pic = Array.from({ length: n }, () => new Array(n).fill(0)), set = (x, y, c) => { pic[((y % n) + n) % n][((x % n) + n) % n] = c; };
    const F = ['....#....', '..#.#.#..', '...###...', '.##.#.##.', '#########', '.##.#.##.', '...###...', '..#.#.#..', '....#....']; for (const cx of [4, 20]) F.forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') set(cx + x - 1, y + 2, 1); })); for (const cx of [14, 30]) for (const [x, y] of [[0, 4], [-1, 5], [0, 5], [1, 5], [0, 6], [0, 8]]) set(cx + x, y + 0, 2);
    for (let x = 0; x < n; x++) { const z = abs(((x + 2) % 8) - 4); set(x, 14 + z - 1, 3); set(x, 27 + z - 1 + 0, 1); } for (const cx of [2, 10, 18, 26]) ['..#..', '.###.', '..#..', '.###.', '#####', '..#..'].forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') set(cx + x, 20 + y, 2); })); for (let x = 0; x < n; x += 2) { set(x, 12, 1); set(x + 1, 19, 3); }
    const dye = ['#f3f8fa', '#ffffff', '#c3dfcf', '#f3cfc6']; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = dye[pic[y][x]]; const a = (x + 0.5) * u, b = (y + 0.5) * u; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(a + s * u * 0.22, b, u * 0.2, u * 0.5, s * 0.42, 0, TAU); g.fill(); } }
  }];
  papers.boards_pine = [0xffffff, 1.7, (g, S) => {
    // Wide boards of pine, light as butter, with a knot here and there and the grain going round it.
    const n = 6, w = S / n, r = rng(31), dye = ['#f3d3a0', '#eec78e', '#f7dcae', '#ebc085']; for (let i = 0; i < n; i++) {
      const x = i * w, cut = floor(r() * 8) / 8 * S; g.fillStyle = dye[i % 4]; g.fillRect(x, 0, w, S); g.fillStyle = dye[(i + 2) % 4]; g.fillRect(x, cut, w, S * 0.5); g.fillRect(x, cut - S, w, S * 0.5); const knots = [[0.35 + r() * 0.3, r()], [0.3 + r() * 0.4, r()]].map(([a, b]) => [x + a * w, b * S]);
      g.save(); g.beginPath(); g.rect(x, 0, w, S); g.clip(); g.strokeStyle = '#dca866'; g.lineWidth = S * 0.0032; g.globalAlpha = 0.45;
      for (let q = 0; q < 6; q++) { const X = x + (q + 0.5) * w / 6; g.beginPath(); for (let y = 0; y <= S; y += S / 64) { let d = 0; for (const [a, b] of knots) for (const o of [-S, 0, S]) { const v = (y - b - o) / (w * 0.28), f = Math.exp(-v * v); d += (X >= a ? 1 : -1) * f * max(0, w * 0.17 - abs(X - a) * 0.42); } g.lineTo(X + d + sin(y / S * TAU + i) * w * 0.03, y); } g.stroke(); } g.globalAlpha = 1;
      for (const [a, b] of knots) for (const o of [-S, 0, S]) for (const [q, c] of [[1, '#dfa763'], [0.68, '#c98a4c'], [0.36, '#ad6f3a']]) { g.fillStyle = c; g.beginPath(); g.ellipse(a, b + o, w * 0.085 * q, w * 0.13 * q, 0, 0, TAU); g.fill(); } g.restore();
      g.fillStyle = '#cf9a5c'; g.fillRect(x - S * 0.003, 0, S * 0.006, S); for (const y of [cut, (cut + S / 2) % S]) { g.fillRect(x, y - S * 0.0025, w, S * 0.005); for (const e of [0.2, 0.8]) for (const q of [-1, 1]) brush.dot(g, x + w * e, y + q * S * 0.014, S * 0.0042, '#a9713f'); }
    }
  }];
  // ---- its yard ----
  M.cabin_bench = k => {
    for (const s of [-1, 1]) { log(k, [s * 0.58, 0, 0.1], [s * 0.58, 0.3, 0.1], 0.1, BARK, { ends: [], seg: 8 }); log(k, [s * 0.66, 0, -0.2], [s * 0.66, 0.8, -0.25], 0.065, BARK, { ends: [], seg: 7 }); snow(k, s * 0.66, 0.77, -0.25, 0.2, 0.1, 0.2, { seg: 8 }); }
    for (const [z, c] of [[-0.06, BARK2], [0.16, BARK]]) log(k, [-0.76, 0.3, z], [0.76, 0.3, z], 0.11, c, { seg: 8 }); for (const [y, c] of [[0.53, BARK], [0.69, BARK2]]) log(k, [-0.78, y, -0.225 - y * 0.02], [0.78, y, -0.225 - y * 0.02], 0.07, c, { seg: 7 });
    // Snow on the back and at the ends; where one sits somebody has put a cushion.
    snow(k, -0.2, 0.735, -0.24, 0.86, 0.085, 0.16); snow(k, 0.42, 0.735, -0.24, 0.4, 0.07, 0.15, { seg: 8 }); snow(k, -0.69, 0.385, 0.06, 0.2, 0.07, 0.38, { seg: 8 }); snow(k, 0.7, 0.385, 0.02, 0.18, 0.08, 0.3, { seg: 8 });
    for (const s of [-1, 1]) { k.box(s * 0.3, 0.385, 0.06, 0.52, 0.045, 0.38, CHECK, { r: 0.016 }); for (const x of [-0.15, 0.0, 0.15]) k.box(s * 0.3 + x, 0.43, 0.06, 0.035, 0.0025, 0.36, x ? WOOL : CHECK2, { r: 0 }); for (const z of [-0.09, 0.09]) k.box(s * 0.3, 0.4315, 0.06 + z, 0.5, 0.0025, 0.03, WOOL, { r: 0 }); k.seat(s * 0.3, 0.1); }
    for (const [x, z, w] of [[-0.6, 0.2, 0.34], [0.6, 0.17, 0.4], [0.05, -0.2, 0.3]]) snow(k, x, -0.02, z, w, 0.1, w * 0.62, { seg: 8 });
  };
  M.cabin_snowman = k => {
    k.puff(0, -0.03, 0, 0.72, 0.12, 0.56, SNOW2, { e: 0.8, seg: 10, rows: 3 }); k.at(-0.06, 0, 0, {}, () => {
      k.ball(0, 0.27, 0, 0.27, 0.25, 0.25, SNOW, { seg: 12 }); k.ball(0, 0.61, 0.01, 0.195, 0.18, 0.18, SNOW, { seg: 10 }); k.ball(0, 0.86, 0.02, 0.15, 0.14, 0.14, SNOW, { seg: 10 });
      for (const s of [-1, 1]) { k.bead(s * 0.052, 0.885, 0.15, [0.014, 0.018, 0.01], C.cocoa); k.bead(s * 0.092, 0.845, 0.128, [0.026, 0.018, 0.012], C.pink); k.tube([[s * 0.17, 0.64, 0], [s * 0.28, 0.72, 0.03], [s * 0.36, 0.8 - (s > 0 ? 0 : 0.16), 0.04]], 0.013, BARK, { along: 2, seg: 4 }); k.rod([s * 0.3, 0.735 - (s > 0 ? 0 : 0.05), 0.03], [s * 0.37, 0.72 - (s > 0 ? 0 : 0.05), 0.05], 0.008, BARK, { seg: 4 }); } k.rod([0, 0.855, 0.14], [0.01, 0.845, 0.27], 0.024, 0xffa04d, { end: 0.004, seg: 7 });
      for (const [y, z] of [[0.65, 0.19], [0.56, 0.185], [0.37, 0.242]]) k.flat(circle(0.02, 7), 0, y, z, BARK, { deep: 0.008 });
      // Scarf and cap.
      k.ring(0, 0.745, 0.01, 0.128, 0.036, CHECK, { seg: 11, tube: 4 }); k.box(0.08, 0.5, 0.17, 0.075, 0.24, 0.026, CHECK, { r: 0.008, rz: 0.12, rx: -0.08 }); for (const y of [0.53, 0.6]) k.box(0.082, y, 0.172, 0.077, 0.022, 0.028, WOOL, { r: 0, rz: 0.12, rx: -0.08 }); k.turn([[0.14, 0], [0.13, 0.07], [0.07, 0.13], [0, 0.145]], FIR, 0, 0.935, 0.015, { seg: 10 }); k.ring(0, 0.945, 0.015, 0.136, 0.025, WOOL, { seg: 10, tube: 3 }); k.bead(0, 1.095, 0.015, 0.046, WOOL);
    });
    // Its cat is of snow as well.
    k.at(0.25, 0.03, 0.14, { ry: -0.3 }, () => { k.ball(0, 0.075, 0, 0.085, 0.085, 0.09, SNOW, { seg: 7 }); k.bead(0, 0.185, 0.03, [0.068, 0.06, 0.06], SNOW); for (const s of [-1, 1]) { k.leaf(s * 0.038, 0.22, 0.03, 0.06, 0.05, s > 0 ? 0 : PI, 1.1, SNOW); k.bead(s * 0.024, 0.192, 0.084, [0.007, 0.009, 0.005], C.cocoa); } k.bead(0, 0.178, 0.089, 0.0075, C.coral); k.ring(0, 0.135, 0.015, 0.055, 0.014, 0x8fcbd0, { seg: 8, tube: 3 }); });
  };
  M.cabin_igloo = k => {
    // Blocks of snow with the blue of the ice between them. It is warm in there.
    const Z = -0.12, R = 0.62, H1 = 0.8; k.puff(0, -0.03, 0.02, 1.3, 0.09, 1.42, SNOW2, { e: 0.9, seg: 14, rows: 3 }); k.turn([[R * 0.985, 0.02], [R * 0.95, 0.24], [R * 0.8, 0.47], [R * 0.52, 0.66], [0, H1 * 0.975]], 0x9fcfe8, 0, 0, Z, { seg: 18 });
    const at = t => [cos(t) * R, 0.02 + sin(t) * (H1 - 0.02)], rows = 5; for (let j = 0; j < rows; j++) { const n = [14, 13, 11, 8, 4][j], a = j / rows * PI / 2 + 0.018, b = (j + 1) / rows * PI / 2 - (j === rows - 1 ? 0.0 : 0.018); for (let i = 0; i < n; i++) { const g = TAU / n, from = (i + (j % 2) * 0.5) * g + 0.022; k.turn([at(a), at((a + b) / 2), at(b)], (i * 3 + j) % 4 ? SNOW : SNOW2, 0, 0, Z, { seg: 2, from, arc: g - 0.044 }); } }
    // The way in: an arch of blocks, a light behind it.
    const A = 0.27, B = 0.19; for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const t0 = i / 6 * PI + 0.02, t1 = (i + 1) / 6 * PI - 0.02, z0 = 0.47 + j * 0.125 + 0.005, z1 = z0 + 0.115, P = (t, r, z) => [cos(t) * r, 0.14 + sin(t) * r, z], T = k.THREE, g = new T.BufferGeometry(), v = [P(t0, A, z0), P(t1, A, z0), P(t1, A, z1), P(t0, A, z1), P(t0, B, z1), P(t1, B, z1)], id = [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]; g.setAttribute('position', new T.Float32BufferAttribute(id.flatMap(q => v[q]), 3)); g.setIndex(id.map((_, q) => q)); g.computeVertexNormals(); k.put(g, (i + j) % 3 ? SNOW : SNOW2); }
    for (const s of [-1, 1]) k.box(s * 0.23, 0.0, 0.592, 0.08, 0.14, 0.245, SNOW, { r: 0.012 }); const hole = [[-B, -0.12], [B, -0.12], ...Array.from({ length: 9 }, (_, i) => [cos(i / 8 * PI) * B, sin(i / 8 * PI) * B])]; k.flat(hole, 0, 0.14, 0.525, 0xffb95f); k.flat(hole.map(([x, y]) => [x * 0.66, y * 0.72 - 0.02]), 0, 0.14, 0.53, 0xffe39a);
    // A penguin looks out.
    k.at(0.06, 0.02, 0.63, { ry: 0.2 }, () => { k.ball(0, 0.085, 0, 0.066, 0.088, 0.058, INKY, { seg: 9 }); k.ball(0, 0.08, 0.022, 0.048, 0.068, 0.044, SNOW, { seg: 8 }); k.ball(0, 0.185, 0.005, 0.052, 0.046, 0.046, INKY, { seg: 8 }); for (const s of [-1, 1]) { k.bead(s * 0.02, 0.185, 0.04, [0.018, 0.02, 0.012], SNOW); k.bead(s * 0.019, 0.188, 0.052, [0.006, 0.008, 0.004], C.ink); k.bead(s * 0.028, 0.006, 0.035, [0.022, 0.01, 0.03], C.sun); } k.leaf(0, 0.172, 0.045, 0.034, 0.024, -PI / 2, -0.1, C.sun); k.ring(0, 0.145, 0.002, 0.046, 0.012, CHECK, { seg: 9, tube: 3 }); });
    k.rod([0.0, 0.77, Z], [0.0, 1.0, Z], 0.01, BARK, { seg: 4 }); k.flat([[0, 0], [0.16, 0.05], [0, 0.1]], 0.008, 0.89, Z - 0.005, CHECK, { deep: 0.01 });
  };
  M.cabin_snowlamp = k => {
    // As children in the north build them: a ring of snowballs, a smaller one on it, and so on, round a candle.
    k.disc(0, 0, 0, 0.36, 0.03, SNOW2, { top: 0.31, seg: 12 }); k.ball(0, 0.19, 0, 0.15, 0.18, 0.15, 0xffc765, { seg: 8 }); k.bead(0, 0.4, 0, [0.07, 0.11, 0.07], 0xffdc8c);
    [[6, 0.222, 0.108, 0.113], [4, 0.155, 0.276, 0.102], [3, 0.096, 0.408, 0.088], [1, 0, 0.53, 0.08]].forEach(([n, R, y, r], j) => { for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * TAU + 0.15 + j * 0.1; k.put(new k.THREE.IcosahedronGeometry(1, 1), (i + j) % 4 === 1 ? 0xf0f6fb : SNOW, sin(a) * R, y, cos(a) * R, { s: r }); } });
  };
  LAMPS.cabin_snowlamp = [{ x: 0, y: 0.24, z: 0, r: 1.3, halo: 0.5, color: 0xffcf7c, flick: 0.4 }]; LAMPS.cabin_igloo = [{ x: 0, y: 0.18, z: 0.62, r: 0.9, halo: 0.34, color: 0xffc46f, flick: 0.2 }]; LAMPS.cabin_lantern = [{ x: 0, y: 0.17, z: 0, r: 0.9, halo: 0.34, color: 0xffcf7c, flick: 0.2 }]; LAMPS.hanok_lantern = [{ x: 0.07, y: 1.05, z: 0, r: 1.3, halo: 0.48, color: 0xffb890 }];
  FENCES.fence_snow = (THREE, o, line, r) => {
    const list = posts(line, 0.98), cap = (x, y, z, a, b, c, ry = 0) => o.add(lump(THREE), SNOW, x, y, z, { ry, scale: [a, b, c] }); list.forEach(([x, z], i) => { o.cyl(x, 0.17, z, 0.062, 0.068, 0.34, i % 2 ? BARK : BARK2, { seg: 7, open: true }); cap(x, 0.36, z, 0.09, 0.065, 0.088); });
    let k = 0; spans(list, (x, z, turn, w) => { for (const [y, t] of [[0.12, 0.05], [0.255, -0.03]]) o.cyl(x, y, z, 0.035, 0.035, w - 0.08, k++ % 2 ? BARK2 : BARK, { ry: turn, rz: PI / 2 + t, seg: 6, open: true }); const c = cos(turn), s = sin(turn); for (const [u, l] of [[-0.19, 0.26], [0.24, 0.19]]) cap(x + c * u * w, 0.292 - u * 0.03, z - s * u * w, l * w, 0.03, 0.05, turn); });
    walk(line, front => (front ? 0.5 : 1), (x, z, turn) => { const u = (r() - 0.5) * 0.2, q = 0.04; cap(x + cos(turn) * u + sin(turn) * q, 0.015, z - sin(turn) * u + cos(turn) * q, 0.17 + r() * 0.05, 0.05, 0.08, turn); });
  };
  STEPS.steps_snow = (THREE, o, a, b, r) => along(a, b, 0.52, (d, n) => {
    const x = n % 2 ? 0.08 : -0.08, z = OUT - d, w = 0.235 + r() * 0.02, t = r() * 6, how = { seg: 12, ry: t, scale: [1.08, 1, 0.92] }; o.lathe([[w, 0], [w, 0.034], [w * 0.9, 0.04], [0.001, 0.04]], n % 2 ? BARK2 : BARK, x, 0, z, how);
    [[0.88, CUT], [0.64, RINGS], [0.57, CUT], [0.33, RINGS], [0.25, CUT]].forEach(([q, c], i) => o.add(new THREE.CircleGeometry(w * q, 12).rotateX(-PI / 2), c, x, 0.0405 + i * 0.0012, z, { ry: t, scale: [1.08, 1, 0.92] }));
    for (const [e, l] of [[t, 0.11], [t + 2.6, 0.08]]) o.add(lump(THREE), SNOW, x + cos(e) * w, 0.016, z + sin(e) * w * 0.9, { ry: -e, scale: [l * 0.55, 0.028, l] });
  });
  GATES.gate_cabin = (THREE, o, plain, z) => {
    const cut = (x, y, zz, r, how = {}) => { o.add(new THREE.CircleGeometry(r * 0.86, 9), CUT, x, y, zz, how); o.add(new THREE.CircleGeometry(r * 0.45, 8), RINGS, x, y, zz + 0.002 * (how.ry ? -1 : 1), how); }, cap = (x, y, zz, a, b, c, rz = 0) => o.add(lump(THREE, 1), SNOW, x, y, zz, { rz, scale: [a, b, c] });
    for (const q of [-1, 1]) {
      const x = q * 0.75; o.cyl(x, 1.03, z, 0.082, 0.092, 2.06, BARK, { seg: 9, open: true }); o.add(lump(THREE), SNOW, x + q * 0.05, 0.03, z + 0.05, { scale: [0.2, 0.085, 0.17] }); for (const [y, t] of [[0.5, 0.6], [1.15, 2.2], [1.7, 1]]) o.add(new THREE.CircleGeometry(0.03, 7), 0x8f5d3a, x + sin(t * q) * 0.0, y, z + 0.0935, {});
      // A lantern on a bracket.
      o.box(x, 1.62, z + 0.14, 0.03, 0.03, 0.16, IRON); o.cyl(x, 1.575, z + 0.2, 0.008, 0.008, 0.07, IRON, { seg: 4 }); o.cyl(x, 1.53, z + 0.2, 0.02, 0.075, 0.05, CHECK, { seg: 8 }); plain.cyl(x, 1.43, z + 0.2, 0.055, 0.055, 0.15, 0xffe6a0, { seg: 8 }); for (let i = 0; i < 4; i++) { const t = (i + 0.5) * PI / 2; o.box(x + cos(t) * 0.058, 1.43, z + 0.2 + sin(t) * 0.058, 0.012, 0.15, 0.012, CHECK, { ry: t }); } o.cyl(x, 1.345, z + 0.2, 0.07, 0.06, 0.03, CHECK, { seg: 8 });
      // The gable: a log on either side, snow on it.
      const lean = 0.42, L = 1.1, mx = q * 0.5, my = 2.33; o.cyl(mx, my, z, 0.075, 0.075, L, BARK2, { rz: PI / 2 - q * lean, seg: 8, open: true }); cap(mx * 0.96, my + 0.085, z, L * 0.5, 0.062, 0.12, -q * lean); cut(q * (0.5 + L / 2 * cos(lean)) + q * 0.001, my - L / 2 * sin(lean), z, 0.075, { ry: q * PI / 2 });
    }
    o.cyl(0, 2.08, z, 0.072, 0.072, 1.9, BARK2, { rz: PI / 2, seg: 8, open: true }); for (const q of [-1, 1]) { o.add(new THREE.CircleGeometry(0.064, 9), CUT, q * 0.951, 2.08, z, { ry: q * PI / 2 }); cap(q * 0.5, 2.15, z + 0.01, 0.26, 0.035, 0.075); }
    // Two crossed skis below the ridge.
    for (const q of [-1, 1]) { const t = q * 0.72; o.box(0, 2.3, z + 0.09 + (q > 0 ? 0.022 : 0), 0.055, 0.56, 0.02, q > 0 ? CHECK : 0x8fcbd0, { rz: t }); } heart3(THREE, o, 0, 2.3, z + 0.128, 0.05, WOOL);
  };
  const heart3 = (THREE, o, x, y, z, s, c) => o.add(new THREE.ExtrudeGeometry(new THREE.Shape(heart(s, 14).map(p => new THREE.Vector2(...p))), { depth: 0.012, bevelEnabled: false }), c, x, y, z);
  GATES.gate_cabin.whole = true; LAMPS.gate_cabin = [-1, 1].map(s => ({ x: s * 0.75, y: 1.43, z: 0.2, r: 1.4, halo: 0.4, color: 0xffcf85 }));
})(window.Hall);
