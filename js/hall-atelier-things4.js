// Models for an atelier: to play with, for the wall, rugs (2026-12-25).
// Needs hall-atelier-things.js, whose kit draws them: k is that kit, and every
// model stands on y 0 with its front toward +z; one for the wall is round its
// own middle, its back at z 0. A rug's topmost layer stays under 2 cm.
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs, max } = Math, { models: M, C, heart, star, petals } = H.atelierThings;

  // ==================== to play with ====================
  M.piano = k => {
    // An upright of cream and honey: the keys look toward the room, and who plays looks at the piano.
    const Z = -0.3; k.box(0, 0.06, Z - 0.05, 1.42, 1.08, 0.3, C.milk, { r: 0.03, n: 1 }); k.box(0, 1.12, Z - 0.04, 1.46, 0.05, 0.36, C.honey, { r: 0.02 }); k.box(0, 0.5, Z + 0.2, 1.42, 0.12, 0.3, C.milk, { r: 0.03 }); for (const a of [-1, 1]) { k.box(a * 0.68, 0.6, Z + 0.18, 0.07, 0.1, 0.32, C.honey, { r: 0.02 }); k.turn([[0.045, 0], [0.03, 0.05], [0.026, 0.3], [0.045, 0.4], [0.05, 0.51]], C.honey, a * 0.64, 0, Z + 0.28, { seg: 10 }); }
    k.box(0, 0.618, Z + 0.22, 1.28, 0.022, 0.19, C.white, { r: 0 }); for (let i = 1; i < 18; i++) k.box(-0.64 + i * 1.28 / 18, 0.632, Z + 0.22, 0.006, 0.0095, 0.192, C.oat, { r: 0 }); for (let i = 1; i < 18; i++) if (![0, 3].includes(i % 7)) k.box(-0.64 + i * 1.28 / 18, 0.64, Z + 0.17, 0.034, 0.022, 0.1, C.ink, { r: 0 });
    k.box(0, 0.72, Z + 0.115, 0.5, 0.2, 0.014, C.honey, { r: 0.006, rx: -0.15 }); for (const a of [-1, 1]) k.box(a * 0.1, 0.735, Z + 0.128, 0.185, 0.17, 0.006, C.white, { r: 0, rx: -0.15 }); for (const [x, y] of [[-0.15, 0.85], [-0.08, 0.82], [-0.04, 0.86], [0.06, 0.83], [0.12, 0.86], [0.16, 0.8]]) { k.bead(x, y, Z + 0.122 + (0.9 - y) * 0.15, [0.012, 0.009, 0.004], C.ink); k.box(x + 0.01, y, Z + 0.12 + (0.9 - y) * 0.15, 0.003, 0.034, 0.003, C.ink, { r: 0 }); }
    k.heart(0, 0.34, Z + 0.1, 0.075, C.pink, { deep: 0.012 }); for (const x of [-0.05, 0.05]) k.box(x, 0.05, Z + 0.13, 0.03, 0.014, 0.08, C.gold, { r: 0.005 });
    k.turn([[0, 0], [0.035, 0], [0.055, 0.05], [0.03, 0.1], [0.036, 0.12]], C.sky, 0.52, 1.17, Z - 0.04, { seg: 10 }); for (const [x, z, c] of [[0.52, 0, C.coral], [0.48, 0.02, C.butter], [0.55, 0.02, C.pink]]) k.bead(x, 1.31, Z - 0.04 + z, 0.03, c);
    // The bench, and someone's place on it.
    k.at(0, 0, 0.34, {}, () => { k.box(0, 0.33, 0, 0.62, 0.04, 0.32, C.honey, { r: 0.014 }); k.puff(0, 0.355, 0, 0.6, 0.075, 0.31, C.coral, { e: 0.35, seg: 16 }); for (const x of [-0.26, 0.26]) for (const z of [-0.12, 0.12]) k.rod([x, 0, z], [x, 0.34, z], 0.022, C.honey); }); k.seat(0, 0.34, 0);
  };
  M.guitar = k => {
    for (const a of [-1, 1]) { k.tube([[a * 0.05, 0.36, -0.12], [a * 0.12, 0.16, -0.02], [a * 0.17, 0.03, 0.1], [a * 0.17, 0.05, 0.17]], 0.014, C.walnut, { along: 8 }); k.rod([a * 0.05, 0.36, -0.12], [a * 0.14, 0, -0.19], 0.013, C.walnut); }
    k.at(0, 0.09, 0.06, { rx: -0.2 }, () => {
      const out = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU + PI / 2, y = sin(a); return [cos(a) * (y > 0 ? 0.148 : 0.2) * (1 - 0.2 * Math.exp(-((y - 0.12) ** 2) * 14)), y * 0.23]; });
      k.flat(out, 0, 0.23, -0.05, C.walnut, { deep: 0.09 }); k.flat(out.map(p => [p[0] * 0.95, p[1] * 0.96]), 0, 0.23, 0.041, C.butter, { deep: 0.004 }); k.disc(0, 0.27, 0.044, 0.052, 0.003, C.cocoa, { rx: PI / 2, seg: 18 }); k.ring(0, 0.27, 0.047, 0.058, 0.006, C.coral, { rx: PI / 2, seg: 18, tube: 4 });
      k.box(0, 0.42, 0.012, 0.052, 0.4, 0.034, C.honey, { r: 0.01 }); k.box(0, 0.35, 0.034, 0.046, 0.47, 0.018, C.cocoa, { r: 0 }); k.box(0, 0.81, 0.006, 0.085, 0.125, 0.026, C.walnut, { r: 0.012 }); k.box(0, 0.1, 0.045, 0.13, 0.022, 0.014, C.walnut, { r: 0.004 });
      for (let i = 0; i < 4; i++) { k.box(-0.0165 + i * 0.011, 0.11, 0.0545, 0.0022, 0.72, 0.0022, C.white, { r: 0 }); k.bead((i % 2 ? 1 : -1) * 0.054, 0.84 + (i > 1 ? 0.05 : 0), 0.006, 0.013, C.gold); } k.flower(0.1, 0.1, 0.047, 0.026, C.milk);
    });
  };
  M.gramophone = k => {
    k.legs(0.42, 0.42, 0.56, 0.02, C.honey, { out: 0.03 }); k.box(0, 0.5, 0, 0.54, 0.035, 0.54, C.oak, { r: 0.014 }); k.box(0, 0.22, 0, 0.44, 0.02, 0.44, C.oak, { r: 0.008 }); for (let i = 0; i < 6; i++) k.box(-0.11 + i * 0.04, 0.24, 0, 0.022, 0.2, 0.22, [C.coral, C.butter, C.mint, C.sky, C.lilac, C.pink][i], { r: 0 });
    k.box(0, 0.535, 0.02, 0.42, 0.15, 0.42, C.walnut, { r: 0.022 }); k.box(0, 0.575, 0.232, 0.3, 0.06, 0.008, C.honey, { r: 0 }); k.disc(0, 0.685, 0.03, 0.17, 0.014, C.gold, { seg: 24 }); k.disc(0, 0.699, 0.03, 0.16, 0.01, C.ink, { seg: 24 }); for (const r of [0.085, 0.115, 0.14]) k.ring(0, 0.7095, 0.03, r, 0.0016, 0x86654f, { seg: 24, tube: 3 }); k.disc(0, 0.7, 0.03, 0.052, 0.012, C.coral, { seg: 16 }); k.bead(0, 0.716, 0.03, 0.009, C.gold);
    k.tube([[-0.15, 0.68, -0.16], [-0.15, 0.78, -0.17], [-0.08, 0.77, -0.08], [-0.05, 0.725, 0.03]], 0.012, C.gold, { along: 10 }); k.tube([[0.21, 0.6, 0.08], [0.28, 0.6, 0.08], [0.28, 0.54, 0.12]], 0.009, C.gold, { along: 6, seg: 5 }); k.bead(0.28, 0.54, 0.135, 0.017, C.walnut);
    // The horn, a morning glory.
    k.tube([[-0.15, 0.76, -0.17], [-0.12, 0.9, -0.22], [-0.03, 0.96, -0.17]], 0.024, C.gold, { along: 7, seg: 8 }); k.at(-0.03, 0.96, -0.17, { rx: 1.05, rz: -0.12 }, () => { const s = [[0.024, 0], [0.034, 0.1], [0.06, 0.2], [0.12, 0.28], [0.21, 0.33]]; k.turn(s, C.butter, 0, 0, 0, { seg: 24 }); k.turn(s.slice().reverse().map(([r, y]) => [r - 0.004, y + 0.003]), C.coral, 0, 0, 0, { seg: 24 }); k.ring(0, 0.33, 0, 0.21, 0.012, C.gold, { seg: 24, tube: 5 }); });
  };
  M.radio = k => {
    k.box(0, 0.02, 0, 0.42, 0.24, 0.17, C.mint, { r: 0.05, n: 2 }); for (const x of [-0.14, 0.14]) k.box(x, 0, 0, 0.05, 0.03, 0.12, C.honey, { r: 0.008 }); k.box(0, 0.045, 0.078, 0.37, 0.19, 0.012, C.cream, { r: 0.005 }); for (let i = 0; i < 6; i++) k.box(-0.095, 0.075 + i * 0.024, 0.086, 0.15, 0.009, 0.006, C.oak, { r: 0 });
    k.disc(0.09, 0.165, 0.085, 0.045, 0.006, C.butter, { rx: PI / 2, seg: 18 }); k.box(0.1, 0.165, 0.094, 0.05, 0.006, 0.004, C.berry, { r: 0, rz: 0.6 }); for (const x of [0.055, 0.125]) { k.disc(x, 0.085, 0.084, 0.02, 0.02, C.coral, { rx: PI / 2, seg: 12 }); k.box(x, 0.085, 0.105, 0.004, 0.016, 0.002, C.milk, { r: 0 }); }
    k.tube([[-0.13, 0.25, 0], [-0.12, 0.3, 0], [0.0, 0.31, 0], [0.12, 0.3, 0], [0.13, 0.25, 0]], 0.011, C.honey, { along: 12 }); k.rod([0.17, 0.24, -0.04], [0.205, 0.35, -0.05], 0.004, C.gold, { seg: 5 }); k.bead(0.206, 0.352, -0.05, 0.01, C.gold);
  };
  M.aquarium = k => {
    k.box(0, 0.06, 0, 0.88, 0.42, 0.38, C.milk, { r: 0.02 }); k.box(0, 0.47, 0, 0.92, 0.04, 0.42, C.honey, { r: 0.014 }); for (const a of [-1, 1]) { k.box(a * 0.215, 0.1, 0.192, 0.4, 0.33, 0.016, C.sky, { r: 0.006 }); k.knob(a * 0.05, 0.28, 0.21); for (const z of [-0.14, 0.14]) k.disc(a * 0.37, 0, z, 0.02, 0.07, C.honey, { top: 0.03, seg: 8 }); }
    k.box(0, 0.51, 0, 0.84, 0.05, 0.34, 0xf6dfae, { r: 0.012 }); for (const [x, z, r, c] of [[-0.3, 0.06, 0.03, C.pink], [-0.22, 0.1, 0.022, C.milk], [0.1, 0.12, 0.024, C.lilac], [0.33, 0.05, 0.035, C.mint], [0.02, 0.1, 0.02, C.butter]]) k.bead(x, 0.565, z, [r, r * 0.7, r], c);
    for (const [x, z, c] of [[-0.33, -0.08, C.leaf], [-0.27, -0.03, C.moss], [0.35, -0.08, C.fern], [0.29, -0.1, C.leaf]]) k.tube([[x, 0.55, z], [x + 0.025, 0.66, z], [x - 0.02, 0.77, z], [x + 0.015, 0.88, z]], 0.012, c, { along: 8, seg: 5 });
    // A sunken castle, and four who live round it.
    k.disc(0.1, 0.55, -0.05, 0.065, 0.15, C.blush, { seg: 12 }); k.disc(0.1, 0.7, -0.05, 0.08, 0.07, C.coral, { top: 0.004, seg: 12 }); k.disc(0.1, 0.555, 0.012, 0.026, 0.006, C.cocoa, { rx: PI / 2, seg: 10 }); k.disc(0.2, 0.55, -0.04, 0.04, 0.09, C.blush, { seg: 10 }); k.disc(0.2, 0.64, -0.04, 0.05, 0.05, C.lilac, { top: 0.003, seg: 10 });
    for (const [x, y, z, s, c, t, way] of [[-0.13, 0.81, 0.04, 1, C.coral, C.milk, 1], [0.24, 0.86, 0.06, 0.8, C.sun, C.coral, -1], [-0.06, 0.68, 0.08, 0.7, C.plum, C.butter, -1], [0.3, 0.73, 0.09, 0.6, C.rose, C.milk, 1]]) k.at(x, y, z, { ry: way > 0 ? 0 : PI, s }, () => { k.ball(0, 0, 0, 0.06, 0.042, 0.026, c, { seg: 9 }); k.flat([[0, 0], [-0.055, 0.04], [-0.04, 0], [-0.055, -0.04]], -0.05, 0, -0.006, t, { deep: 0.012 }); k.box(-0.005, -0.03, 0, 0.014, 0.06, 0.05, t, { r: 0.004 }); for (const q of [-1, 1]) k.bead(0.034, 0.01, q * 0.02, [0.007, 0.009, 0.005], C.ink); });
    k.glass(() => { k.box(0, 0.56, 0, 0.838, 0.4, 0.338, 0x8fd6ec, { r: 0 }); for (const [x, y] of [[0.12, 0.84], [0.1, 0.9], [0.13, 0.78]]) k.bead(x, y, 0.05, 0.012, C.white); }); for (const y of [0.55, 0.96]) for (const a of [-1, 1]) { k.box(0, y, a * 0.17, 0.86, 0.018, 0.018, C.honey, { r: 0 }); k.box(a * 0.42, y, 0, 0.018, 0.018, 0.34, C.honey, { r: 0 }); }
    k.box(0, 1.08, -0.08, 0.6, 0.035, 0.1, C.honey, { r: 0.012 }); for (const a of [-1, 1]) k.rod([a * 0.27, 0.97, -0.13], [a * 0.27, 1.09, -0.1], 0.009, C.gold, { seg: 5 }); k.box(0, 1.07, -0.08, 0.54, 0.012, 0.07, C.white, { r: 0 });
  };
  M.globe = k => {
    k.turn([[0, 0], [0.09, 0], [0.095, 0.018], [0.03, 0.045], [0.02, 0.075], [0, 0.075]], C.walnut, 0, 0, 0, { seg: 16 });
    k.at(0, 0.245, 0, { rz: -0.38 }, () => {
      k.put(new k.THREE.SphereGeometry(0.135, 22, 15), null, 0, 0, 0, { paint: (x, y, z) => { const a = Math.atan2(x, z), t = y / 0.135, v = sin(a * 2 + 1.1) * 0.7 + sin(a * 3 - t * 3.1) * 0.55 + cos(t * 4 + a) * 0.5; return abs(t) > 0.93 ? C.milk : v > 0.42 ? (v > 1.05 ? C.butter : C.moss) : 0x9fd4ec; } });
      k.ring(0, 0, 0, 0.152, 0.008, C.gold, { rx: PI / 2, seg: 14, tube: 4, arc: PI }); for (const s of [-1, 1]) k.bead(0, s * 0.147, 0, 0.013, C.gold);
    });
    k.rod([0, 0.06, 0], [0, 0.1, 0], 0.012, C.gold); k.at(0.055, 0.33, 0.105, { ry: 0.5 }, () => { k.rod([0, 0, 0], [0, 0.045, 0.012], 0.003, C.ink, { seg: 4 }); k.heart(0, 0.055, 0.01, 0.017, C.berry); });
  };
  M.telescope = k => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI; k.rod([sin(a) * 0.36, 0, cos(a) * 0.36], [sin(a) * 0.045, 0.86, cos(a) * 0.045], 0.018, C.honey, { end: 0.026 }); k.bead(sin(a) * 0.36, 0.015, cos(a) * 0.36, 0.026, C.coral); k.rod([0, 0.4, 0], [sin(a) * 0.2, 0.43, cos(a) * 0.2], 0.008, C.gold, { seg: 5 }); } k.disc(0, 0.84, 0, 0.065, 0.06, C.gold, { seg: 14 }); k.rod([0, 0.88, 0], [0, 1.0, 0], 0.028, C.walnut);
    // Looking up and out to the front.
    k.at(0, 1.04, 0, { rx: PI / 2 - 0.62 }, () => { k.turn([[0, 0.42], [0.085, 0.42], [0.1, 0.4], [0.1, 0.26], [0.082, 0.24], [0.076, -0.1], [0.062, -0.12], [0.056, -0.3], [0.04, -0.31], [0.04, -0.38], [0.048, -0.39], [0.044, -0.41], [0, -0.41]].reverse(), null, 0, 0, 0, { seg: 18, paint: (x, y) => (y > 0.24 ? C.gold : y > -0.11 ? 0x8f86c9 : y > -0.3 ? C.lilac : C.gold) }); k.disc(0, 0.418, 0, 0.078, 0.006, C.sky, { seg: 16 }); k.ring(0, 0.05, 0, 0.081, 0.009, C.gold, { tube: 5 }); k.rod([0.09, -0.18, -0.04], [0.09, 0.04, -0.04], 0.018, C.gold, { seg: 8 });
      for (const [a, y, r] of [[2.4, 0.12, 0.026], [3.4, -0.02, 0.018], [3.0, 0.19, 0.016], [1.6, 0.0, 0.02], [4.4, 0.14, 0.022]]) k.at(sin(a) * 0.0815, y, cos(a) * 0.0815, { ry: a }, () => k.flat(star(r), 0, 0, -0.002, C.butter, { deep: 0.005 })); });
  };
  M.rocking_horse = k => {
    const B = C.cream; for (const x of [-0.15, 0.15]) { k.tube([-0.48, -0.28, 0, 0.28, 0.48].map(z => [x, 0.028 + z * z * 0.5, z]), 0.024, C.coral, { along: 13 }); for (const z of [-0.2, 0.2]) k.rod([x, 0.06, z * 1.2], [x * 0.7, 0.42, z * 0.75], 0.036, B, { end: 0.05, seg: 8 }); for (const z of [-0.24, 0.24]) k.bead(x, 0.085, z, [0.045, 0.04, 0.05], C.walnut); } for (const z of [-0.34, 0.34]) k.rod([-0.15, 0.09, z], [0.15, 0.09, z], 0.016, C.honey);
    k.ball(0, 0.47, -0.02, 0.135, 0.125, 0.29, B, { seg: 14 }); k.ball(0, 0.62, 0.23, 0.08, 0.17, 0.09, B, { rx: 0.45, seg: 12 }); k.ball(0, 0.75, 0.34, 0.075, 0.08, 0.13, B, { rx: 0.35, seg: 12 }); k.ball(0, 0.715, 0.43, 0.058, 0.055, 0.06, C.blush);
    for (const a of [-1, 1]) { k.bead(a * 0.066, 0.775, 0.36, [0.01, 0.016, 0.014], C.ink); k.bead(a * 0.062, 0.735, 0.375, [0.01, 0.016, 0.02], C.coral); k.disc(a * 0.045, 0.81, 0.27, 0.026, 0.07, B, { top: 0.004, seg: 7 }); k.rod([0, 0.71, 0.31], [a * 0.15, 0.7, 0.29], 0.013, C.honey); k.bead(a * 0.155, 0.7, 0.29, 0.02, C.coral); }
    for (let i = 0; i < 7; i++) { const t = i / 6; k.bead(0, 0.85 - t * 0.27, 0.3 - t * 0.17 - sin(t * PI) * 0.02, [0.036, 0.05, 0.05], i % 2 ? C.coral : C.butter); } for (let i = 0; i < 4; i++) k.bead(0, 0.53 - i * 0.055, -0.31 - i * 0.03, [0.036, 0.055, 0.04], i % 2 ? C.butter : C.coral);
    k.box(0, 0.565, -0.03, 0.2, 0.035, 0.24, C.sky, { r: 0.014, n: 1 }); k.puff(0, 0.585, -0.03, 0.16, 0.055, 0.18, C.berry, { seg: 10, rows: 6 }); for (const a of [-1, 1]) k.box(a * 0.125, 0.45, -0.03, 0.016, 0.13, 0.18, C.sky, { r: 0.006, rz: -a * 0.1 });
  };
  M.toy_train = k => {
    // A ring of track and a train of three with somebody's teddy on the last car.
    const A = 0.55, B = 0.33, at = a => [sin(a) * A, cos(a) * B], turn = a => Math.atan2(cos(a) * A, -sin(a) * B); for (const d of [-0.035, 0.035]) k.tube(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [sin(a) * (A + d), 0.022, cos(a) * (B + d)]; }), 0.008, 0xb9a79a, { closed: true, along: 30, seg: 4 }); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, p = at(a); k.box(p[0], 0, p[1], 0.036, 0.014, 0.13, C.honey, { r: 0, ry: turn(a) }); }
    const car = (a, fn) => { const p = at(a); k.at(p[0], 0.03, p[1], { ry: turn(a) }, () => { for (const x of [-0.055, 0.055]) for (const z of [-0.045, 0.045]) k.disc(x, 0.026, z - 0.008, 0.028, 0.016, C.ink, { rx: PI / 2, seg: 10 }); k.box(0, 0.03, 0, 0.2, 0.025, 0.085, C.walnut, { r: 0.008 }); fn(); }); };
    car(0.32, () => { k.disc(-0.0, 0.095, 0, 0.042, 0.12, C.coral, { rz: PI / 2, seg: 14 }); k.box(-0.055, 0.05, 0, 0.075, 0.115, 0.09, C.butter, { r: 0.012 }); k.box(-0.055, 0.165, 0, 0.1, 0.016, 0.11, C.coral, { r: 0.006 }); k.disc(0.035, 0.12, 0, 0.012, 0.06, C.gold, { top: 0.02, seg: 9 }); k.disc(0.062, 0.095, 0, 0.034, 0.006, C.gold, { rz: PI / 2, seg: 10 }); k.puff(0.105, 0.028, 0, 0.035, 0.03, 0.08, C.gold, { seg: 7, rows: 4 }); for (const [x, y, r] of [[0.02, 0.215, 0.018], [-0.02, 0.25, 0.026]]) k.bead(x, y - 0.03, 0, r, C.white); });
    car(-0.16, () => { k.box(0, 0.05, 0, 0.18, 0.055, 0.095, C.mint, { r: 0.012 }); for (const [x, z, c] of [[-0.05, 0.01, C.berry], [0.0, -0.015, C.sun], [0.05, 0.012, C.plum], [0.01, 0.025, C.leaf]]) k.bead(x, 0.115, z, 0.026, c); }); car(-0.64, () => { k.box(0, 0.05, 0, 0.18, 0.055, 0.095, C.sky, { r: 0.012 }); k.ball(0, 0.13, 0, 0.032, 0.034, 0.03, C.honey, { seg: 8 }); for (const z of [-0.022, 0.022]) k.bead(0, 0.165, z, 0.012, C.honey); });
    // A hill with a tunnel's look and two trees in the middle.
    k.turn([[0.19, 0], [0.17, 0.05], [0.11, 0.1], [0, 0.12]], C.moss, 0.06, 0, -0.02, { seg: 14, s: [1, 1, 0.7] }); for (const [x, z, s] of [[-0.18, 0.04, 1], [0.1, 0.0, 0.75]]) { const y = x > 0 ? 0.1 : 0; k.rod([x, y, z], [x, y + 0.05 * s, z], 0.01, C.walnut, { seg: 5 }); k.disc(x, y + 0.045 * s, z, 0.05 * s, 0.12 * s, C.leaf, { top: 0.002, seg: 9 }); }
  };
  M.blocks = k => {
    k.box(-0.12, 0, 0, 0.11, 0.11, 0.11, C.coral, { r: 0.012, ry: 0.2 }); k.heart(-0.111, 0.055, 0.052, 0.03, C.milk, { ry: 0.2, deep: 0.006 }); k.box(0.0, 0, 0.02, 0.11, 0.11, 0.11, C.sky, { r: 0.012, ry: -0.1 }); k.flat(star(0.036), -0.006, 0.055, 0.073, C.butter, { ry: -0.1, deep: 0.006 }); k.box(0.125, 0, -0.01, 0.11, 0.11, 0.11, C.butter, { r: 0.012, ry: 0.35 }); k.disc(0.145, 0.055, 0.043, 0.03, 0.006, C.mint, { rx: PI / 2, ry: 0, rz: -0.35, seg: 14 });
    k.box(-0.06, 0.11, 0.005, 0.11, 0.11, 0.11, C.mint, { r: 0.012, ry: 0.1 }); k.flower(-0.054, 0.165, 0.063, 0.035, C.milk, { ry: 0.1 }); k.disc(0.068, 0.11, 0.0, 0.05, 0.11, C.lilac, { seg: 14 }); k.flat([[-0.075, 0], [0.075, 0], [0, 0.09]], 0.0, 0.222, -0.04, C.rose, { deep: 0.09, ry: 0.08 }); k.ball(0.15, 0.04, 0.1, 0.04, 0.04, 0.04, C.rose);
  };
  M.bear = k => {
    const B = 0xe0ac77, L = C.cream; k.puff(0, 0, -0.01, 0.24, 0.23, 0.2, B, { e: 0.85, seg: 10, rows: 6 }); k.ball(0, 0.105, 0.06, 0.075, 0.08, 0.05, L, { seg: 9 }); k.ball(0, 0.285, 0.0, 0.115, 0.105, 0.1, B, { seg: 12 }); k.ball(0, 0.262, 0.085, 0.045, 0.034, 0.03, L, { seg: 7 }); k.bead(0, 0.278, 0.112, [0.015, 0.011, 0.009], C.ink);
    for (const a of [-1, 1]) { k.ball(a * 0.082, 0.37, -0.01, 0.038, 0.038, 0.024, B, { seg: 7 }); k.bead(a * 0.082, 0.37, 0.01, [0.022, 0.022, 0.01], C.pink); k.bead(a * 0.044, 0.302, 0.092, [0.01, 0.013, 0.008], C.ink); k.bead(a * 0.075, 0.268, 0.08, [0.018, 0.012, 0.01], C.coral); k.puff(a * 0.095, -0.0, 0.1, 0.09, 0.09, 0.13, B, { e: 0.85, seg: 8, rows: 5 }); k.bead(a * 0.095, 0.046, 0.163, [0.028, 0.028, 0.01], L); k.ball(a * 0.125, 0.14, 0.03, 0.036, 0.07, 0.038, B, { rz: a * 0.6, seg: 8 }); }
    k.puff(-0.035, 0.178, 0.078, 0.07, 0.05, 0.035, C.berry, { rz: 0.25, seg: 7, rows: 5 }); k.puff(0.035, 0.178, 0.078, 0.07, 0.05, 0.035, C.berry, { rz: -0.25, seg: 7, rows: 5 }); k.bead(0, 0.203, 0.096, 0.016, C.rose);
  };
  M.cat_house = k => {
    // A felt cottage with ears; the door is round, and there is a bed behind it.
    const W = 0.72, D = 0.62; k.box(0, 0, 0, 0.78, 0.04, 0.72, C.honey, { r: 0.016 }); const T = k.THREE, wall = new T.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, 0.42], [0, 0.74], [-W / 2, 0.42]].map(p => new T.Vector2(...p))), door = new T.Path(); door.absarc(0, 0.225, 0.165, 0, TAU, true); wall.holes.push(door);
    k.put(new T.ExtrudeGeometry(wall, { depth: 0.045, bevelEnabled: false, curveSegments: 9 }), C.cream, 0, 0.04, D / 2 - 0.045); k.flat([[-W / 2, 0], [W / 2, 0], [W / 2, 0.42], [0, 0.74], [-W / 2, 0.42]], 0, 0.04, -D / 2, C.oat, { deep: 0.03 }); for (const a of [-1, 1]) k.box(a * (W / 2 - 0.02), 0.04, 0, 0.04, 0.42, D, C.cream, { r: 0 }); k.ring(0, 0.265, D / 2 + 0.002, 0.172, 0.018, C.coral, { rx: PI / 2, seg: 24 });
    for (const a of [-1, 1]) { k.at(a * 0.2, 0.62, 0, { rz: -a * 0.727 }, () => { k.box(0, 0, 0, 0.52, 0.045, 0.72, C.coral, { r: 0.018, n: 1 }); for (let i = 0; i < 4; i++) k.box(0, 0.043, -0.27 + i * 0.18, 0.5, 0.008, 0.05, C.rose, { r: 0 }); }); k.flat([[-0.07, 0], [0.07, 0], [0.01, 0.13]], a * 0.24, 0.65, 0.25, C.coral, { deep: 0.05, rz: -a * 0.35 }); k.flat([[-0.04, 0], [0.04, 0], [0.006, 0.075]], a * 0.24, 0.67, 0.301, C.pink, { rz: -a * 0.35 }); }
    k.puff(0, 0.04, 0.02, 0.56, 0.1, 0.48, C.sky, { e: 0.6 }); for (const x of [-0.05, 0.05]) k.bead(x, 0.55, D / 2 + 0.004, [0.012, 0.018, 0.008], C.ink); k.heart(0, 0.515, D / 2, 0.018, C.rose, { deep: 0.012, rz: 0 }); k.ball(0.3, 0.075, 0.33, 0.036, 0.036, 0.036, C.butter, { seg: 9 }); k.ring(0.3, 0.075, 0.33, 0.0355, 0.004, C.milk, { seg: 10, tube: 3, rx: 0.6 });
  };
  M.cat_tower = k => {
    k.box(0, 0, 0, 0.78, 0.06, 0.6, C.cream, { r: 0.025, n: 1 }); const post = (x, z, y0, y1) => { k.disc(x, y0, z, 0.048, y1 - y0, C.pale, { seg: 9 }); for (let y = y0 + 0.05; y < y1 - 0.03; y += 0.1) k.ring(x, y, z, 0.05, 0.008, C.oak, { seg: 9, tube: 3 }); };
    post(-0.24, -0.12, 0.06, 1.0); post(0.24, -0.1, 0.06, 1.33); post(0.2, 0.18, 0.06, 0.42);
    k.box(-0.18, 0.5, 0.0, 0.4, 0.32, 0.44, C.sky, { r: 0.05, n: 1 }); k.disc(-0.19, 0.66, 0.217, 0.115, 0.006, 0x7b6a72, { rx: PI / 2, seg: 20 }); k.ring(-0.19, 0.66, 0.223, 0.118, 0.014, C.milk, { rx: PI / 2, seg: 16, tube: 5 }); k.box(-0.18, 0.82, 0, 0.42, 0.04, 0.48, C.milk, { r: 0.016 });
    k.box(0.21, 0.41, 0.06, 0.34, 0.045, 0.44, C.butter, { r: 0.02 }); k.box(-0.2, 1.0, -0.06, 0.38, 0.045, 0.38, C.mint, { r: 0.02 });
    k.turn([[0, 0], [0.14, 0], [0.18, 0.05], [0.185, 0.12], [0.165, 0.12], [0.145, 0.06], [0, 0.05]], C.coral, 0.22, 1.32, -0.05, { seg: 18 }); k.puff(0.22, 1.36, -0.05, 0.28, 0.07, 0.28, C.milk, { e: 0.9, seg: 10, rows: 5 });
    for (const a of [-1, 1]) k.flat([[-0.045, 0], [0.045, 0], [0, 0.085]], 0.22 + a * 0.11, 1.43, 0.065, C.coral, { deep: 0.025, rz: -a * 0.2, ry: a * 0.5 });
    k.rod([-0.05, 1.0, 0.1], [-0.05, 0.92, 0.13], 0.003, C.ink, { seg: 3 }); k.ball(-0.05, 0.89, 0.13, 0.032, 0.032, 0.032, C.rose, { seg: 8 }); k.at(0.34, 0.2, 0.26, { rz: 0 }, () => { k.rod([0, 0.22, 0], [0, 0.05, 0], 0.003, C.ink, { seg: 3 }); k.ball(0, 0, 0, 0.022, 0.045, 0.022, C.lilac, { seg: 8 }); k.flat([[-0.025, 0], [0.025, 0], [0, 0.035]], 0, -0.075, -0.004, C.lilac, { deep: 0.008 }); });
  };
  M.cat_cushion = k => {
    // A round bed with a rim to put the chin on, two ears behind, and a paw on it.
    k.puff(0, 0, 0, 0.62, 0.075, 0.62, C.coral, { e: 0.9, seg: 18, rows: 5 }); k.ring(0, 0.092, 0, 0.248, 0.062, C.coral, { seg: 22, tube: 8, s: [1, 0.95, 1] }); k.puff(0, 0.055, 0, 0.42, 0.055, 0.42, C.milk, { e: 0.92, seg: 16, rows: 5 });
    for (const a of [-1, 1]) k.at(a * 0.155, 0.105, -0.225, { ry: a * -0.45, rx: -0.12 }, () => { k.flat([[-0.075, 0], [0.075, 0], [0.012, 0.125], [-0.012, 0.125]], 0, 0, -0.02, C.coral, { deep: 0.04 }); k.flat([[-0.045, 0.018], [0.045, 0.018], [0, 0.092]], 0, 0, 0.0205, C.pink, { deep: 0.003 }); });
    k.at(0, 0.1095, 0.02, { rx: -PI / 2 }, () => { k.puff(0, -0.05, -0.004, 0.09, 0.07, 0.014, C.pink, { e: 1, seg: 10, rows: 5 }); for (const [x, y] of [[-0.058, 0.028], [-0.021, 0.055], [0.021, 0.055], [0.058, 0.028]]) k.bead(x, y, 0, [0.016, 0.02, 0.007], C.pink); });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.bead(sin(a) * 0.292, 0.105, cos(a) * 0.292, [0.0125, 0.006, 0.0125], C.blush); }
  };
  M.cat_ball = k => {
    // A ball of felt, one of willow with a bell inside, and a mouse of cloth.
    const R = 0.082; k.ball(-0.055, R, -0.02, R, R, R, C.sky, { seg: 15, rz: 0.5, rx: 0.3, paint: (x, y) => (abs(y) < 0.16 ? C.milk : abs(y) < 0.30 ? C.coral : C.sky) }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.bead(-0.055 + sin(a) * 0.045, R + 0.052, -0.02 + cos(a) * 0.045, 0.011, C.butter); }
    k.at(0.105, 0.052, -0.045, {}, () => { for (let i = 0; i < 4; i++) k.ring(0, 0, 0, 0.049, 0.0052, i % 2 ? C.oak : C.honey, { rx: 0.4 + i * 0.7, rz: i * 0.9, seg: 13, tube: 3 }); k.bead(0, -0.012, 0, 0.022, C.gold); });
    k.at(0.075, 0, 0.085, { ry: -0.5 }, () => { k.puff(0, 0, 0, 0.075, 0.062, 0.125, C.lilac, { e: 0.95, seg: 12, rows: 7 }); for (const a of [-1, 1]) { k.disc(a * 0.024, 0.055, 0.024, 0.02, 0.007, C.pink, { rx: PI / 2, seg: 10 }); k.bead(a * 0.018, 0.038, 0.052, 0.0055, C.ink); } k.bead(0, 0.028, 0.064, 0.007, C.rose); k.tube([[0, 0.02, -0.058], [0.02, 0.012, -0.09], [-0.012, 0.01, -0.12], [0.014, 0.012, -0.145]], 0.0045, C.pink, { along: 9, seg: 5 }); });
  };
  M.cat_rod = k => {
    // It stands by itself: a rod that bends, a string, feathers and a bell at its end.
    k.turn([[0, 0], [0.15, 0], [0.162, 0.018], [0.15, 0.045], [0.075, 0.062], [0.04, 0.09], [0, 0.092]], C.mint, -0.09, 0, 0, { seg: 18 }); k.heart(-0.09, 0.045, 0.127, 0.02, C.milk, { rx: -0.9, deep: 0.006 });
    k.tube([[-0.09, 0.08, 0], [-0.1, 0.42, 0], [-0.05, 0.74, 0], [0.06, 0.9, 0], [0.19, 0.89, 0]], 0.011, C.honey, { along: 16, seg: 6 }); for (const [x, y] of [[-0.098, 0.2], [-0.1, 0.245]]) k.ring(x, y, 0, 0.0135, 0.006, C.coral, { seg: 9, tube: 4 }); k.bead(0.192, 0.89, 0, 0.018, C.coral);
    k.tube([[0.192, 0.885, 0], [0.198, 0.7, 0.006], [0.192, 0.52, 0]], 0.0034, C.ink, { along: 6, seg: 4 }); k.bead(0.192, 0.505, 0, 0.022, C.gold);
    for (const [a, c, l] of [[0, C.coral, 0.17], [1.6, C.butter, 0.15], [3.1, C.sky, 0.165], [4.6, C.rose, 0.145]]) k.at(0.192, 0.495, 0, { ry: a, rz: 0.24 }, () => { k.puff(0, -l, 0, 0.052, l, 0.012, c, { e: 0.95, seg: 8, rows: 6 }); k.rod([0, 0, 0], [0, -l * 0.9, 0.0], 0.0026, C.milk, { seg: 4 }); });
  };
  M.cat_tunnel = k => {
    // Cloth over hoops, open at both ends, with a hole on top to look out of.
    const L = 0.56, R = 0.235, Y = 0.25, N = 9; const at = (o, r) => (u, v) => { const x = (u - 0.5) * 2 * L, b = r + 0.013 * abs(sin(u * PI * N)) - 0.006, a = v * TAU; return [x, max(0.006, Y + cos(a) * b * 1.02), sin(a) * b + o]; };
    k.sheet(18, 14, at(0, R), null, { dye: u => (Math.floor(u * N - 1e-6) % 2 ? C.milk : C.mint) }); for (const s of [-1, 1]) k.ring(s * L, Y, 0, R + 0.003, 0.02, C.coral, { rz: PI / 2, seg: 22, tube: 6, s: [1, 1, 1] });
    k.at(0.02, Y + R + 0.004, 0, {}, () => { k.disc(0, 0, 0, 0.098, 0.007, 0x6f9c88, { seg: 18 }); k.ring(0, 0.009, 0, 0.1, 0.014, C.coral, { seg: 18, tube: 6 }); });
    for (const [x, a] of [[-0.31, 0.75], [0.34, -0.8]]) k.at(x, Y + cos(a) * R, sin(a) * R, { rx: a }, () => { k.at(0, 0.011, 0, { rx: -PI / 2 }, () => k.flat([[-0.05, 0], [-0.085, 0.032], [-0.085, -0.032]].concat(Array.from({ length: 11 }, (_, i) => { const t = (i / 10 - 0.5) * PI * 1.7; return [cos(t) * 0.058 + 0.005, sin(t) * 0.032]; })), 0, 0, 0, C.sky, { deep: 0.007 })); k.bead(0.04, 0.0195, -0.006, 0.007, C.ink); });
    k.rod([L + 0.01, Y + R, 0.0], [L + 0.018, Y + R - 0.11, 0.0], 0.003, C.ink, { seg: 4 }); k.ball(L + 0.018, Y + R - 0.135, 0, 0.03, 0.03, 0.03, C.butter, { seg: 10 });
  };
  M.cat_scratcher = k => {
    // A post wound with rope to put one's claws in, with ears, a tail and something to bat at.
    k.box(0, 0, 0, 0.46, 0.05, 0.46, C.cream, { r: 0.022, n: 1 }); k.box(0, 0.05, 0, 0.36, 0.008, 0.36, C.mint, { r: 0.004 }); k.disc(0, 0.055, 0, 0.066, 0.5, C.pale, { seg: 14 }); for (let i = 0; i < 11; i++) k.ring(0, 0.08 + i * 0.044, 0, 0.064, 0.02, i % 4 === 3 ? C.honey : C.oat, { seg: 12, tube: 5, rx: 0.05 });
    k.ball(0, 0.635, 0, 0.125, 0.105, 0.115, C.butter, { seg: 16 }); for (const a of [-1, 1]) { k.at(a * 0.072, 0.705, 0, { rz: -a * 0.32 }, () => { k.flat([[-0.045, 0], [0.045, 0], [0.006, 0.085], [-0.006, 0.085]], 0, 0, -0.018, C.butter, { deep: 0.036 }); k.flat([[-0.026, 0.012], [0.026, 0.012], [0, 0.062]], 0, 0, 0.0185, C.pink, { deep: 0.003 }); }); k.bead(a * 0.046, 0.645, 0.105, [0.0115, 0.0155, 0.008], C.ink); k.bead(a * 0.078, 0.61, 0.092, [0.018, 0.012, 0.007], C.coral); } k.bead(0, 0.622, 0.114, [0.011, 0.008, 0.007], C.rose);
    k.tube([[0.06, 0.6, -0.07], [0.15, 0.62, -0.09], [0.185, 0.56, -0.07]], 0.009, C.honey, { along: 8, seg: 5 }); k.rod([0.185, 0.56, -0.07], [0.185, 0.36, -0.06], 0.003, C.ink, { seg: 4 }); k.ball(0.185, 0.33, -0.06, 0.034, 0.034, 0.034, C.coral, { seg: 10 }); for (const a of [0, 2.1, 4.2]) k.bead(0.185 + sin(a) * 0.026, 0.292, -0.06 + cos(a) * 0.026, [0.009, 0.022, 0.009], C.sky);
  };

  // ==================== for the wall ====================
  M.cat_perch = k => {
    // A shelf by the window, just large enough for one cat and the sun.
    const W = 0.33, D = 0.34, out = [[-W, 0]].concat(Array.from({ length: 13 }, (_, i) => { const a = PI - i / 12 * PI, p = (v, e) => Math.sign(v) * abs(v) ** e; return [p(cos(a), 0.62) * W, 0.07 + p(sin(a), 0.62) * (D - 0.07)]; }), [[W, 0]]).reverse();
    k.at(0, 0.03, 0, { rx: PI / 2 }, () => k.flat(out, 0, 0, 0, C.honey, { deep: 0.035 })); k.puff(0, 0.028, 0.172, 0.58, 0.062, 0.285, C.sky, { e: 0.62, seg: 18, rows: 6 }); for (const a of [-1, 1]) k.puff(a * 0.13, 0.078, 0.17, 0.045, 0.014, 0.21, C.milk, { e: 0.8, seg: 8, rows: 4 });
    k.box(0, 0.03, 0, 0.6, 0.11, 0.026, C.honey, { r: 0.012 }); for (const a of [-1, 1]) { k.tube([[a * 0.22, -0.16, 0.012], [a * 0.22, -0.14, 0.09], [a * 0.22, -0.07, 0.19], [a * 0.22, -0.006, 0.23]], 0.015, C.walnut, { along: 9, seg: 6 }); k.box(a * 0.22, -0.18, 0, 0.05, 0.18, 0.02, C.walnut, { r: 0.008 }); }
    k.rod([0, -0.004, 0.3], [0, -0.085, 0.3], 0.0028, C.ink, { seg: 4 }); k.at(0, -0.12, 0.3, { rz: PI / 2 }, () => { k.ball(0, 0, 0, 0.04, 0.02, 0.013, C.coral, { seg: 10 }); k.flat([[0.03, 0], [0.062, -0.022], [0.062, 0.022]], 0, 0, -0.005, C.coral, { deep: 0.01 }); k.bead(-0.024, 0.004, 0.012, 0.0042, C.ink); });
    k.heart(0, 0.09, 0.026, 0.02, C.milk, { deep: 0.006 });
  };
  M.clock_wall = k => {
    const F = C.butter; k.disc(0, 0, 0, 0.21, 0.05, F, { rx: PI / 2, seg: 24 }); k.disc(0, 0, 0.05, 0.165, 0.008, C.milk, { rx: PI / 2, seg: 24 }); k.ring(0, 0, 0.056, 0.17, 0.009, C.honey, { rx: PI / 2, seg: 24, tube: 4 });
    for (const a of [-1, 1]) { k.flat([[-0.075, -0.04], [0.075, -0.04], [0, 0.11]], a * 0.135, 0.165, 0, F, { deep: 0.045, rz: -a * 0.45 }); k.flat([[-0.04, -0.02], [0.04, -0.02], [0, 0.065]], a * 0.135, 0.165, 0.046, C.pink, { rz: -a * 0.45, deep: 0.004 }); k.bead(a * 0.055, 0.035, 0.06, [0.014, 0.022, 0.008], C.ink); k.bead(a * 0.1, -0.02, 0.06, [0.024, 0.015, 0.006], C.coral); }
    k.bead(0, 0, 0.066, [0.016, 0.012, 0.012], C.rose); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.bead(sin(a) * 0.145, cos(a) * 0.145, 0.06, i % 3 ? 0.006 : 0.011, C.honey); }
    k.at(0, 0, 0.066, { rz: -0.95 }, () => k.box(0, 0, 0, 0.015, 0.09, 0.008, C.cocoa, { r: 0.004 })); k.at(0, 0, 0.074, { rz: 1.05 }, () => k.box(0, 0, 0, 0.011, 0.125, 0.007, C.cocoa, { r: 0.003 })); k.tube([[0, -0.2, 0.022], [0.012, -0.235, 0.022], [-0.022, -0.265, 0.022]], 0.013, F, { along: 6 }); k.bead(-0.024, -0.267, 0.022, 0.016, C.milk);
  };
  M.mirror_wall = k => {
    const out = (g, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = 1 + 0.045 * cos(a * 8); return [cos(a) * (0.29 * r + g), sin(a) * (0.43 * r + g)]; }); k.flat(out(0), 0, 0, 0, C.coral, { deep: 0.04 }); k.flat(out(-0.022), 0, 0, 0.04, C.blush, { deep: 0.008 });
    k.flat(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [cos(a) * 0.225, sin(a) * 0.355]; }), 0, 0, 0.049, null, { paint: (x, y) => (x + y > 0 ? 0xe4f5fb : 0xc6e6f3) });
    k.flat([[-0.15, -0.02], [-0.1, -0.05], [0.08, 0.27], [0.03, 0.29]], 0, 0, 0.0515, C.white); k.flat([[-0.07, -0.09], [-0.045, -0.105], [0.125, 0.2], [0.11, 0.235]], 0, 0, 0.0515, C.white); k.flower(0.17, -0.34, 0.052, 0.055, C.butter, { eye: C.coral }); k.flower(0.08, -0.4, 0.052, 0.036, C.milk);
  };
  M.shelf_wall = k => k.at(0, 0.1, 0, {}, () => {
    k.box(0, -0.2, 0.105, 0.92, 0.035, 0.2, C.honey, { r: 0.012 }); for (const a of [-1, 1]) { k.box(a * 0.32, -0.26, 0.016, 0.03, 0.07, 0.03, C.walnut, { r: 0.006 }); k.rod([a * 0.32, -0.25, 0.02], [a * 0.32, -0.195, 0.15], 0.01, C.walnut, { seg: 5 }); }
    k.at(-0.31, -0.165, 0.1, {}, () => { k.turn([[0, 0], [0.045, 0], [0.06, 0.08], [0.05, 0.08], [0, 0.07]], C.sky, 0, 0, 0, { seg: 12 }); for (let i = 0; i < 7; i++) k.leaf(0, 0.07, 0, 0.13, 0.05, i * 0.9, 0.35 + (i % 3) * 0.4, i % 2 ? C.leaf : C.moss); });
    let x = -0.16; for (const [w, h, c] of [[0.036, 0.2, C.coral], [0.045, 0.17, C.butter], [0.032, 0.21, C.mint], [0.04, 0.18, C.lilac]]) { k.box(x + w / 2, -0.165, 0.09, w - 0.003, h, 0.13, c, { r: 0.004 }); k.box(x + w / 2, -0.165 + h * 0.7, 0.156, w - 0.004, 0.012, 0.003, C.milk, { r: 0 }); x += w; }
    k.at(0.12, -0.165, 0.1, {}, () => { k.ball(0, 0.055, 0, 0.055, 0.06, 0.05, C.milk); k.ball(0, 0.13, 0.008, 0.042, 0.038, 0.038, C.milk, { seg: 9 }); for (const a of [-1, 1]) { k.ball(a * 0.018, 0.19, 0, 0.012, 0.038, 0.01, C.milk, { seg: 6, rz: -a * 0.15 }); k.bead(a * 0.016, 0.135, 0.045, [0.004, 0.006, 0.003], C.ink); k.bead(a * 0.029, 0.122, 0.037, [0.008, 0.005, 0.004], C.coral); } });
    k.box(0.31, -0.165, 0.09, 0.17, 0.2, 0.02, C.coral, { r: 0.006, rx: -0.12 }); k.flat([[-0.065, -0.08], [0.065, -0.08], [0.065, 0.08], [-0.065, 0.08]], 0.31, -0.064, 0.102, C.cream, { rx: -0.12 }); k.heart(0.31, -0.066, 0.103, 0.045, C.rose, { rx: -0.12, deep: 0.004 });
  });
  M.garland = k => {
    const y = x => 0.17 - 0.22 * (1 - (x / 0.85) ** 2); k.tube(Array.from({ length: 9 }, (_, i) => { const x = -0.85 + i * 0.2125; return [x, y(x), 0.014]; }), 0.006, C.cocoa, { along: 20, seg: 4 }); for (const x of [-0.85, 0.85]) k.bead(x, 0.17, 0.014, 0.02, C.gold);
    [C.coral, C.butter, C.mint, C.sky, C.lilac, C.pink, C.butter, C.sea].forEach((c, i) => { const x = -0.7 + i * 0.2, t = 0.52 * x; k.at(x, y(x), 0.012, { rz: t }, () => { k.flat([[-0.082, 0], [0, -0.155], [0.082, 0]], 0, 0, 0, c, { deep: 0.012 }); if (i % 2) k.heart(0, -0.052, 0.012, 0.028, C.milk, { deep: 0.004 }); else k.disc(0, -0.05, 0.012, 0.02, 0.004, C.milk, { rx: PI / 2, seg: 10 }); }); });
  };
  function poster(k, back, draw) { k.box(0, -0.4, 0.014, 0.6, 0.8, 0.026, C.oak, { r: 0.008 }); k.flat([[-0.265, -0.365], [0.265, -0.365], [0.265, 0.365], [-0.265, 0.365]], 0, 0, 0.028, back); draw(); }
  const half = (r, a0, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * PI; return [cos(a) * r, sin(a) * r]; });
  M.poster_shapes = k => poster(k, C.cream, () => {
    const Z = 0.028; k.disc(-0.08, 0.17, Z, 0.125, 0.003, C.coral, { rx: PI / 2, seg: 26 }); k.flat(half(0.12, 0), 0.12, 0.05, Z, C.sea, { deep: 0.005 }); k.flat(half(0.12, PI), 0.0, 0.0, Z, C.butter, { deep: 0.006 }); k.box(-0.15, -0.28, Z + 0.002, 0.13, 0.2, 0.004, C.sky, { r: 0 }); k.flat([[-0.11, -0.09], [0.11, -0.09], [0, 0.11]], 0.11, -0.2, Z, C.lilac, { deep: 0.005 });
    k.disc(-0.15, -0.13, Z, 0.04, 0.008, C.rose, { rx: PI / 2, seg: 16 }); for (const [x, y] of [[0.17, 0.26], [0.2, 0.26], [0.23, 0.26], [0.17, 0.23], [0.2, 0.23], [0.23, 0.23]]) k.bead(x, y, Z + 0.002, [0.007, 0.007, 0.002], C.cocoa);
  });
  M.poster_waves = k => poster(k, 0xfff2e4, () => {
    k.disc(0.07, 0.13, 0.028, 0.11, 0.002, C.sun, { rx: PI / 2, seg: 26 });
    [[0.05, C.sky, 0.0], [-0.05, C.mint, 1.6], [-0.15, C.blue, 3.1], [-0.25, C.lilac, 4.4]].forEach(([y, c, t], i) => k.flat([[-0.265, -0.365], [0.265, -0.365], ...Array.from({ length: 17 }, (_, j) => { const x = 0.265 - j / 16 * 0.53; return [x, y + sin(x * 19 + t) * 0.032]; })], 0, 0, 0.0285, c, { deep: 0.002 + i * 0.0014 }));
    k.at(-0.12, 0.09, 0.031, {}, () => { k.flat([[-0.06, 0], [-0.04, -0.03], [0.04, -0.03], [0.06, 0]], 0, 0, 0, C.coral, { deep: 0.004 }); k.flat([[0, 0.01], [0.05, 0.01], [0, 0.1]], 0.004, 0, 0, C.white, { deep: 0.003 }); });
  });
  M.kite_wall = k => {
    // A shield kite with its round window, two streamers.
    const T = k.THREE, s = new T.Shape(k.round(0.5, 0.6, 0.02, 2).map(p => new T.Vector2(...p))), hole = new T.Path(); hole.absarc(0, 0, 0.1, 0, TAU, true); s.holes.push(hole); k.put(new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 10 }), C.milk, 0, 0.13, 0.014);
    const Z = 0.0225, up = 0.13; k.box(0, up + 0.2, Z, 0.5, 0.1, 0.003, C.berry, { r: 0 }); k.box(-0.125, up - 0.3, Z, 0.25, 0.11, 0.003, C.blue, { r: 0 }); k.box(0.125, up - 0.3, Z, 0.25, 0.11, 0.003, C.sun, { r: 0 }); k.disc(0, up + 0.25, Z, 0.036, 0.004, C.sun, { rx: PI / 2, seg: 16 }); k.ring(0, up, Z, 0.105, 0.006, C.honey, { rx: PI / 2, seg: 22, tube: 4 });
    for (const [a, b] of [[[-0.25, -0.3], [0.25, 0.3]], [[0.25, -0.3], [-0.25, 0.3]], [[0, -0.3], [0, 0.3]], [[-0.25, 0], [0.25, 0]]]) k.rod([a[0], a[1] + up, 0.012], [b[0], b[1] + up, 0.012], 0.006, C.honey, { seg: 4 }); k.box(0, up + 0.3, 0.015, 0.53, 0.016, 0.02, C.honey, { r: 0.005 });
    for (const [x, c] of [[-0.19, C.coral], [0.19, C.sea]]) k.sheet(2, 8, (u, v) => [x + (u - 0.5) * 0.05 + sin(v * 7 + x * 9) * 0.02 * v, up - 0.29 - v * 0.27, 0.018 + sin(v * 6) * 0.008], null, { dye: (u, v) => (Math.round(v * 8) % 3 === 2 ? C.milk : c) });
  };
  M.curtain = k => {
    // For a window: a rod and two curtains, drawn aside and tied. The middle stays open.
    const top = 1.36, low = -1.43; k.rod([-1.0, top, 0.09], [1.0, top, 0.09], 0.02, C.honey); for (const a of [-1, 1]) { k.ball(a * 1.01, top, 0.09, 0.04, 0.04, 0.04, C.gold, { seg: 9 }); k.rod([a * 0.93, top, 0], [a * 0.93, top, 0.09], 0.012, C.honey, { seg: 5 });
      k.sheet(18, 9, (u, v) => { const y = top - 0.02 - v * (top - low - 0.02), tie = Math.exp(-((v - 0.58) ** 2) * 34), w = 0.4 - 0.27 * tie, x = 0.97 - u * w - tie * 0.05; return [a * x, y, 0.09 + sin(u * PI * 6) * 0.032 * (1 - tie * 0.5)]; }, C.blush); k.box(a * 0.86, top - 0.02 - 0.58 * (top - low) - 0.035, 0.09, 0.17, 0.07, 0.095, C.coral, { r: 0.02 }); }
    k.sheet(40, 3, (u, v) => { const x = -0.98 + u * 1.96; return [x, top + 0.015 - v * (0.2 + 0.05 * abs(sin(u * PI * 7))), 0.128 + sin(u * PI * 28) * 0.012 * v]; }, null, { dye: (u, v) => (v > 0.9 ? C.coral : C.milk) });
  };

  // ==================== rugs ====================
  // Layers of felt, one on the other.
  function felt(k, pts, y, h, c, x = 0, z = 0, turn = 0) { k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, z, { ry: turn }); }
  const circle = (r, n = 40) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]);
  M.rug_round = k => {
    felt(k, petals(0.9, 22, 3, 0.05), 0, 0.007, C.coral); [[0.8, C.cream], [0.62, C.butter], [0.44, C.cream], [0.26, C.mint]].forEach(([r, c], i) => felt(k, circle(r), 0.007 + i * 0.0025, 0.0025, c)); felt(k, petals(0.17, 6, 5, 0.45), 0.017, 0.0025, C.milk); felt(k, circle(0.05, 14), 0.0193, 0.0006, C.sun);
  };
  M.rug_stripe = k => {
    const dye = [C.sky, C.cream, C.coral, C.cream, C.butter, C.cream, C.mint, C.cream, C.lilac]; dye.forEach((c, i) => k.box((i - 4) * 0.2, 0, 0, 0.202, 0.012, 1.2, c, { r: 0 })); for (const s of [-1, 1]) for (let i = 0; i < 15; i++) k.box(s * 0.925, 0, (i - 7) * 0.08, 0.05, 0.008, 0.028, C.cream, { r: 0 }); for (let i = 0; i < 4; i++) for (const z of [-0.36, 0, 0.36]) felt(k, [[0.05, 0], [0, 0.09], [-0.05, 0], [0, -0.09]], 0.012, 0.004, [C.coral, C.sky, C.mint, C.butter][i], (i * 2 - 3) * 0.2, z);
  };
  M.rug_flower = k => {
    const P = petals(0.84, 8, 7, 0.34); felt(k, P, 0, 0.008, C.pink); felt(k, P.map(p => [p[0] * 0.86, p[1] * 0.86]), 0.008, 0.003, C.blush); felt(k, petals(0.44, 8, 5, 0.3), 0.011, 0.003, C.milk, 0, 0, PI / 8); felt(k, circle(0.24, 28), 0.014, 0.003, C.sun); for (let i = 0; i < 8; i++) felt(k, circle(0.024, 9), 0.017, 0.002, C.honey, sin(i * PI / 4) * 0.14, cos(i * PI / 4) * 0.14); felt(k, circle(0.05, 14), 0.017, 0.002, C.honey);
  };
  M.rug_cloud = k => {
    // The outline of a heap of circles, seen from its middle.
    const heap = [[0, 0.05, 0.5], [-0.42, 0.08, 0.4], [0.42, 0.06, 0.42], [-0.74, 0.22, 0.26], [0.74, 0.2, 0.26], [-0.2, -0.2, 0.42], [0.24, -0.16, 0.4], [-0.5, 0.26, 0.35], [0.5, 0.26, 0.35], [0, 0.26, 0.36]], edge = g => Array.from({ length: 84 }, (_, i) => { const a = i / 84 * TAU, dx = cos(a), dy = sin(a); let far = 0; for (const [x, z, r] of heap) { const b = dx * x - dy * z, q = b * b - (x * x + z * z - (r - g) ** 2); if (q > 0) far = max(far, b + Math.sqrt(q)); } return [dx * far, dy * far]; });
    felt(k, edge(0), 0, 0.009, C.sky); felt(k, edge(0.055), 0.009, 0.004, C.milk); for (const x of [-0.17, 0.17]) felt(k, circle(0.034, 12).map(p => [p[0], p[1] * 1.45]), 0.013, 0.003, C.cocoa, x, 0.12); for (const x of [-0.33, 0.33]) felt(k, circle(0.065, 14).map(p => [p[0], p[1] * 0.65]), 0.013, 0.003, C.pink, x, 0.22);
    for (const [x, z, r] of [[-0.68, 0.02, 0.07], [0.66, -0.04, 0.09], [0.44, -0.3, 0.05]]) felt(k, star(r, 0.55), 0.013, 0.003, C.butter, x, z, 0.3);
  };
  M.rug_heart = k => {
    const F = heart(0.7, 44).map(([x, y]) => [x, y * 0.94 + 0.1]); felt(k, F, 0, 0.008, C.rose); felt(k, F.map(p => [p[0] * 0.87, p[1] * 0.87 + 0.004]), 0.008, 0.003, C.pink); felt(k, F.map(p => [p[0] * 0.62, p[1] * 0.62 + 0.01]), 0.011, 0.003, C.blush); for (const [x, z] of [[-0.3, -0.2], [0.3, -0.2], [0, 0.05], [-0.17, 0.0], [0.17, 0.0], [0, 0.3], [-0.12, -0.2], [0.12, -0.2]]) felt(k, circle(0.03, 11), 0.014, 0.002, C.milk, x, z);
  };
})(window.Hall);
