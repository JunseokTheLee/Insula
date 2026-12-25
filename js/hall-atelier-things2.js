// Models for an atelier: to sit on, tables, beds, to keep things in
// (2026-12-25). Needs hall-atelier-things.js, whose kit draws them: k is that
// kit, and every model stands on y 0 with its front toward +z. Whoever sits
// somewhere has the feet out in front: nothing stands there.
"use strict";
(function (H) {
  const { TAU, rng } = H.util, PI = Math.PI, { sin, cos, abs, min, hypot } = Math, { models: M, C, star } = H.atelierThings;

  // ==================== to sit on ====================
  M.stool_oak = k => {
    k.turn([[0, 0.362], [0.185, 0.362], [0.212, 0.38], [0.212, 0.402], [0.19, 0.42], [0, 0.42]], C.oak, 0, 0, 0, { seg: 22 }); k.ring(0, 0.4205, 0, 0.13, 0.004, C.honey, { seg: 22, tube: 4 });
    k.legs(0.24, 0.24, 0.37, 0.024, C.honey, { out: 0.045 }); k.ring(0, 0.17, 0, 0.2, 0.011, C.oak, { seg: 20 }); k.seat(0, 0);
  };
  M.stool_mushroom = k => {
    k.turn([[0, 0], [0.15, 0], [0.165, 0.03], [0.125, 0.14], [0.115, 0.24], [0.15, 0.3]], C.cream, 0, 0, 0, { seg: 14 });
    const cap = [[0.1, 0.27], [0.2, 0.255], [0.255, 0.27], [0.258, 0.31], [0.235, 0.37], [0.18, 0.415], [0.1, 0.434], [0, 0.438]]; k.turn(cap, C.coral, 0, 0, 0, { seg: 24 });
    // Spots lying on the cap: how far out, which way, how large.
    for (const [r, a, s] of [[0, 0, 0.055], [0.15, 0.3, 0.042], [0.15, 2.4, 0.046], [0.15, 4.4, 0.04], [0.235, 1.2, 0.036], [0.235, 3.4, 0.034], [0.235, 5.3, 0.038], [0.235, 0.1, 0.03]]) {
      const y = r === 0 ? 0.436 : r < 0.2 ? 0.424 : 0.37, tilt = r === 0 ? 0 : r < 0.2 ? 0.32 : 0.98; k.at(sin(a) * r, y, cos(a) * r, { ry: a, rx: tilt }, () => k.bead(0, 0, 0, [s, 0.008, s], C.milk));
    }
    for (const [x, c] of [[-0.2, C.leaf], [0.19, C.moss]]) for (let i = 0; i < 3; i++) k.leaf(x, 0.01, 0.1, 0.09, 0.034, i * 2.1, 1.1, c);
    k.seat(0, 0);
  };
  M.cushion_pile = k => {
    let y = 0; for (const [c, w, h, t] of [[C.lilac, 0.6, 0.135, 0.1], [C.butter, 0.57, 0.13, 0.55], [C.mint, 0.58, 0.13, -0.2], [C.coral, 0.54, 0.135, 0.3]]) { k.puff(0, y, 0, w, h, w, c, { ry: t, e: 0.62, seg: 14, rows: 6 }); y += h * 0.78; }
    k.ball(0, y + 0.028, 0, 0.026, 0.012, 0.026, C.milk, { seg: 8 });
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 + 0.3 }, () => { k.bead(0, 0.37, 0.32, 0.022, C.butter); k.disc(0, 0.29, 0.325, 0.024, 0.075, C.butter, { top: 0.009, seg: 7 }); });
    k.seat(0, 0);
  };
  M.chair_wood = k => {
    k.legs(0.36, 0.38, 0.36, 0.024, C.honey, { out: 0.03 }); k.box(0, 0.345, 0, 0.48, 0.045, 0.48, C.oak, { r: 0.022 }); k.puff(0, 0.375, 0.02, 0.42, 0.065, 0.4, C.coral, { e: 0.35 });
    for (const x of [-0.195, 0.195]) k.rod([x, 0.37, -0.205], [x, 0.9, -0.262], 0.022, C.honey);
    for (const x of [-0.1, 0, 0.1]) k.rod([x, 0.38, -0.208], [x, 0.8, -0.25], 0.012, C.oak, { seg: 6 });
    k.box(0, 0.79, -0.256, 0.47, 0.15, 0.04, C.oak, { r: 0.018, rx: -0.1 }); k.heart(0, 0.868, -0.242, 0.042, C.coral, { rx: -0.1, deep: 0.014 }); k.seat(0, 0.03);
  };
  // A plump armchair or sofa, n places wide.
  function sofa(k, n, wide, c, light, arm) {
    const each = (wide - arm * 2) / n;
    k.box(0, 0.09, 0, wide - 0.06, 0.2, 0.78, c, { r: 0.05, n: 1 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.disc(a * (wide / 2 - 0.13), 0, b * 0.3, 0.026, 0.1, C.honey, { top: 0.036, seg: 9 });
    k.puff(0, 0.2, -0.3, wide - 0.1, 0.62, 0.26, c, { e: 0.36, seg: 18 });
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * each; k.puff(x, 0.24, 0.07, each * 0.99, 0.2, 0.66, light, { e: 0.36, seg: 16 }); k.puff(x, 0.42, -0.2, each * 0.96, 0.42, 0.2, light, { e: 0.5, rx: -0.12, seg: 16 }); k.seat(x, 0.09); }
    for (const a of [-1, 1]) { k.puff(a * (wide / 2 - arm / 2), 0.12, 0.02, arm, 0.46, 0.8, c, { e: 0.42 }); k.bead(a * (wide / 2 - arm / 2), 0.43, 0.408, [0.034, 0.034, 0.014], light); }
  }
  M.armchair_butter = k => {
    sofa(k, 1, 0.98, C.butter, 0xffe7a8, 0.2); for (const [x, y] of [[-0.12, 0.7], [0.12, 0.7], [0, 0.6]]) k.bead(x, y, -0.115, [0.02, 0.02, 0.014], C.gold);
    for (let i = 0; i < 4; i++) k.box(0.39, 0.565, -0.16 + i * 0.1, 0.24, 0.028, 0.102, i % 2 ? C.milk : C.rose, { r: 0.01 });      // a blanket over the arm
    for (let i = 0; i < 4; i++) k.box(0.497, 0.42, -0.16 + i * 0.1, 0.018, 0.17, 0.102, i % 2 ? C.milk : C.rose, { r: 0.006 });
  };
  M.sofa_cream = k => {
    sofa(k, 2, 1.8, C.oat, C.cream, 0.21); k.puff(-0.6, 0.42, 0.0, 0.34, 0.34, 0.14, C.coral, { ry: 0.45, rx: -0.25, e: 0.55 }); k.puff(0.62, 0.42, 0.0, 0.32, 0.32, 0.14, C.mint, { ry: -0.5, rx: -0.25, e: 0.55 });
    k.at(-0.6, 0.59, 0.0, { ry: 0.45, rx: -0.25 }, () => k.heart(0, 0, 0.062, 0.07, C.milk, { deep: 0.012 }));
  };
  M.sofa_shell = k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.disc(a * 0.6, 0, b * 0.27, 0.024, 0.12, C.gold, { top: 0.04, seg: 8 });
    // A scallop of seven ribs, the cushion in front of it, a pearl at either end.
    k.at(0, 0.28, -0.3, { s: [1.16, 1, 1] }, () => { for (let i = -3; i <= 3; i++) { const a = i * 0.43; k.ball(sin(a) * 0.36, cos(a) * 0.36, abs(i) * 0.025, 0.165, 0.4, 0.11 - abs(i) * 0.004, i % 2 ? C.pink : C.blush, { rz: -a, seg: 10 }); } });
    k.puff(0, 0.09, 0.02, 1.6, 0.25, 0.86, C.pink, { e: 0.55, seg: 18 }); k.puff(0, 0.23, 0.05, 1.42, 0.2, 0.74, C.blush, { e: 0.5, seg: 18 });
    for (const a of [-1, 1]) { k.ball(a * 0.75, 0.42, 0.16, 0.12, 0.12, 0.12, C.milk, { seg: 14 }); k.bead(a * 0.75 - 0.035, 0.475, 0.255, [0.028, 0.02, 0.012], C.white); k.seat(a * 0.36, 0.09); }
    k.puff(0, 0.42, -0.1, 0.32, 0.3, 0.14, C.lilac, { e: 0.6, rx: -0.25 }); k.at(0, 0.57, -0.1, { rx: -0.25 }, () => k.flat(star(0.08), 0, 0, 0.06, C.butter, { deep: 0.012 }));
  };
  M.sofa_cloud = k => {
    const W = 0xfdfaf6, S = 0xe9f3fb; k.puff(0, 0, 0.02, 2.36, 0.4, 0.92, S, { e: 0.6, seg: 22 });
    for (const x of [-0.72, 0, 0.72]) { k.puff(x, 0.2, 0.07, 0.78, 0.24, 0.76, W, { e: 0.66 }); k.seat(x, 0.1); }
    [[-0.95, 0.5, 0.27], [-0.58, 0.63, 0.31], [-0.12, 0.72, 0.36], [0.36, 0.64, 0.31], [0.74, 0.56, 0.28], [1.0, 0.46, 0.22]].forEach(([x, y, r], i) => k.ball(x, y, -0.27, r, r * 0.92, 0.23, i % 2 ? S : W, { seg: 12 }));
    for (const a of [-1, 1]) { k.ball(a * 1.04, 0.4, 0.06, 0.2, 0.2, 0.24, W); k.ball(a * 1.06, 0.24, 0.27, 0.16, 0.17, 0.18, S); }
    k.flat(star(0.17, 0.58), -0.72, 0.62, -0.06, C.butter, { rx: -0.25, rz: 0.2, deep: 0.08 }); k.flat(star(0.12, 0.58), 0.8, 0.56, -0.04, C.pink, { rx: -0.25, rz: -0.25, deep: 0.07 });
  };
  M.rocking_chair = k => {
    for (const x of [-0.27, 0.27]) {
      k.tube([-0.49, -0.3, -0.08, 0.15, 0.38, 0.49].map(z => [x, 0.026 + z * z * 0.42, z]), 0.024, C.walnut, { along: 14 });
      k.rod([x, 0.05, 0.24], [x, 0.6, 0.23], 0.022, C.honey); k.rod([x, 0.05, -0.25], [x * 0.92, 1.08, -0.42], 0.022, C.honey); k.box(x, 0.59, -0.04, 0.08, 0.035, 0.6, C.oak, { r: 0.015 });
    }
    k.box(0, 0.35, 0, 0.56, 0.045, 0.54, C.oak, { r: 0.02 }); k.puff(0, 0.375, 0.01, 0.48, 0.07, 0.48, C.lilac, { e: 0.36 });
    for (const x of [-0.15, -0.05, 0.05, 0.15]) k.rod([x, 0.39, -0.28], [x, 0.95, -0.395], 0.012, C.oak, { seg: 6 });
    k.box(0, 0.92, -0.405, 0.6, 0.17, 0.045, C.honey, { r: 0.02, rx: -0.17 }); k.puff(0, 0.6, -0.3, 0.4, 0.28, 0.1, C.lilac, { rx: -0.2 }); k.flower(0, 1.005, -0.375, 0.05, C.milk, { rx: -0.17 }); k.seat(0, 0.04);
  };
  M.swing_chair = k => {
    k.ring(0, 0.025, 0.02, 0.46, 0.025, C.walnut, { seg: 26 }); k.tube([[0, 0.03, -0.44], [0, 0.6, -0.47], [0, 1.3, -0.45], [0, 1.78, -0.32], [0, 1.93, -0.1], [0, 1.88, 0.02]], 0.03, C.walnut, { along: 18, seg: 8 }); k.rod([0, 1.88, 0.02], [0, 1.62, 0.02], 0.009, C.gold, { seg: 6 });
    // An egg of cane, open in front.
    const at = (a, t) => { const r = abs(sin(t)) ** 0.8 * 0.49; return [sin(a) * r, 0.98 + cos(t) * 0.66, 0.02 + cos(a) * r * 0.86]; }, line = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
    for (const a of [0.95, 1.5, 2.05, 2.6, PI, -2.6, -2.05, -1.5, -0.95]) k.tube(line(7, t => at(a, 0.04 + t * 2.62)), 0.014, abs(a) < 1 ? C.honey : C.oak, { along: 9, seg: 5 });
    for (const t of [0.75, 1.3, 1.85]) k.tube(line(7, u => at(0.95 + u * (TAU - 1.9), t)), 0.012, C.oak, { along: 13, seg: 5 });
    k.puff(0, 0.24, 0.04, 0.68, 0.2, 0.62, C.mint, { e: 0.75 }); k.puff(0, 0.44, -0.24, 0.5, 0.46, 0.16, C.cream, { e: 0.7, rx: -0.15 }); k.seat(0, 0.1);
    for (const [a, t] of [[2.4, 0.5], [2.8, 0.75], [-2.7, 0.55], [1.2, 0.45]]) { const p = at(a, t); k.leaf(p[0], p[1], p[2], 0.13, 0.06, a, -0.6, C.leaf); k.leaf(p[0], p[1], p[2], 0.11, 0.05, a + 2, -0.4, C.moss); }
  };

  // ==================== tables ====================
  M.table_round = k => {
    k.turn([[0, 0.63], [0.42, 0.63], [0.45, 0.645], [0.45, 0.665], [0.435, 0.68], [0, 0.68]], C.oak, 0, 0, 0, { seg: 30 }); k.ring(0, 0.6805, 0, 0.36, 0.005, C.cream, { seg: 30, tube: 4 });
    k.turn([[0.09, 0.07], [0.05, 0.15], [0.045, 0.3], [0.075, 0.38], [0.045, 0.46], [0.055, 0.56], [0.16, 0.635]], C.honey);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 6; k.tube([[0, 0.16, 0], [sin(a) * 0.14, 0.13, cos(a) * 0.14], [sin(a) * 0.3, 0.035, cos(a) * 0.3]], 0.034, C.honey, { along: 7 }); k.ball(sin(a) * 0.31, 0.036, cos(a) * 0.31, 0.045, 0.036, 0.045, C.walnut, { seg: 8 }); }
  };
  M.table_side = k => {
    k.turn([[0, 0.505], [0.22, 0.505], [0.248, 0.515], [0.248, 0.53], [0.236, 0.54], [0, 0.54]], C.mint, 0, 0, 0, { seg: 24 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.rod([sin(a) * 0.21, 0, cos(a) * 0.21], [sin(a) * 0.1, 0.51, cos(a) * 0.1], 0.018, C.milk, { end: 0.026 }); }
    k.disc(0, 0.2, 0, 0.13, 0.02, C.milk); k.box(0.01, 0.22, 0.01, 0.15, 0.03, 0.11, C.coral, { ry: 0.4 }); k.box(0, 0.25, 0, 0.13, 0.026, 0.1, C.butter, { ry: 0.1 });
  };
  function teapot(k, x, y, z, s, c, lid) {
    k.at(x, y, z, { s, ry: 0.3 }, () => {
      k.turn([[0, 0], [0.05, 0], [0.09, 0.025], [0.105, 0.06], [0.09, 0.1], [0.045, 0.122], [0, 0.125]], c, 0, 0, 0, { seg: 14 }); k.turn([[0.05, 0.12], [0.045, 0.135], [0, 0.142]], lid, 0, 0, 0, { seg: 12 }); k.bead(0, 0.155, 0, 0.016, lid);
      k.tube([[0.09, 0.045, 0], [0.135, 0.07, 0], [0.155, 0.12, 0]], 0.017, c, { along: 6 }); k.ring(-0.115, 0.07, 0, 0.042, 0.011, lid, { rx: PI / 2, seg: 12 });
    });
  }
  M.table_tea = k => {
    // An eight-sided little table with bent legs, as tea is served on at home.
    k.disc(0, 0.27, 0, 0.46, 0.035, C.walnut, { seg: 8, ry: PI / 8, s: [1, 1, 0.7] }); k.disc(0, 0.3, 0, 0.42, 0.012, C.terra, { seg: 8, ry: PI / 8, s: [1, 1, 0.7] });
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.tube([[a * 0.24, 0.275, b * 0.16], [a * 0.33, 0.21, b * 0.22], [a * 0.27, 0.09, b * 0.18], [a * 0.32, 0.018, b * 0.21]], 0.02, C.walnut, { along: 8 });
    for (const b of [-1, 1]) k.box(0, 0.12, b * 0.2, 0.5, 0.022, 0.018, C.walnut);
    teapot(k, -0.16, 0.312, -0.04, 1.12, C.sky, C.blue);
    for (const [x, z] of [[0.05, 0.12], [0.15, -0.12]]) k.turn([[0, 0], [0.028, 0], [0.045, 0.045], [0.04, 0.045], [0.03, 0.036], [0, 0.034]], null, x, 0.312, z, { seg: 12, paint: (a, y, b) => (y > 0.03 && hypot(a, b) < 0.035 ? 0xd9a94e : C.milk) });
    k.disc(0.275, 0.312, 0.04, 0.07, 0.012, C.milk, { top: 0.085, seg: 14 }); [[0.25, 0.02, C.pink], [0.305, 0.02, C.moss], [0.275, 0.07, C.cream], [0.277, 0.04, C.blush]].forEach(([x, z, c], i) => k.bead(x, 0.337 + (i === 3 ? 0.03 : 0), z, [0.033, 0.022, 0.024], c, { ry: i }));
  };
  M.desk = k => {
    k.box(0, 0.67, 0, 1.3, 0.05, 0.66, C.oak, { r: 0.022 }); k.box(-0.42, 0.06, 0, 0.38, 0.61, 0.56, C.milk, { r: 0.02 }); k.box(0.02, 0.38, -0.26, 1.16, 0.29, 0.03, C.milk);
    for (const [y, c] of [[0.07, C.mint], [0.27, C.butter], [0.47, C.coral]]) { k.box(-0.42, y + 0.02, 0.28, 0.32, 0.17, 0.022, c, { r: 0.01 }); k.knob(-0.42, y + 0.105, 0.3); } for (const x of [-0.56, -0.28]) for (const z of [-0.22, 0.22]) k.disc(x, 0, z, 0.02, 0.07, C.honey, { top: 0.03, seg: 8 });
    for (const z of [-0.26, 0.26]) k.rod([0.6, 0, z], [0.56, 0.68, z * 0.92], 0.022, C.honey, { end: 0.032 }); k.box(0.17, 0.585, 0.24, 0.66, 0.085, 0.03, C.milk); k.knob(0.17, 0.627, 0.262);
  };
  M.cake_stand = k => {
    k.box(0, 0.05, 0, 0.8, 0.42, 0.5, C.milk, { r: 0.025 }); k.box(0, 0, 0, 0.74, 0.06, 0.44, C.honey, { r: 0.01 }); for (const x of [-0.25, 0, 0.25]) { k.box(x, 0.11, 0.248, 0.2, 0.28, 0.016, C.mint, { r: 0.007 }); k.heart(x, 0.25, 0.256, 0.034, C.milk, { deep: 0.008 }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.38, 0.46, b * 0.23], [a * 0.38, 1.0, b * 0.23], 0.012, C.gold, { seg: 6 });
    k.box(0, 0.7, -0.03, 0.76, 0.014, 0.36, C.pale, { r: 0 }); k.box(0, 0.98, 0, 0.82, 0.03, 0.5, C.honey, { r: 0.01 });
    for (let i = 0; i < 8; i++) { const c = i % 2 ? C.milk : C.coral, x = (i - 3.5) * 0.105; k.box(x, 1.035, 0.09, 0.105, 0.026, 0.4, c, { r: 0, rx: 0.4 }); k.disc(x, 0.955, 0.268, 0.0525, 0.014, c, { rx: PI / 2, seg: 12 }); }
    // On the lower shelf a strawberry cake, a chocolate one and cupcakes; above, macarons and a pudding.
    const cake = (x, z, r, h, c, top) => { k.disc(x, 0.472, z, r + 0.025, 0.012, C.sky, { seg: 14 }); k.disc(x, 0.484, z, r, h, c); k.disc(x, 0.484 + h, z, r + 0.006, 0.018, top); };
    cake(-0.2, 0.02, 0.115, 0.075, C.oat, C.milk); for (let i = 0; i < 6; i++) k.bead(-0.2 + sin(i * TAU / 6) * 0.075, 0.592, 0.02 + cos(i * TAU / 6) * 0.075, [0.02, 0.024, 0.02], C.berry); cake(0.08, -0.04, 0.09, 0.09, C.cocoa, C.walnut); k.bead(0.08, 0.605, -0.04, 0.02, C.berry);
    for (const [x, z, c] of [[0.25, 0.1, C.pink], [0.29, -0.06, C.lilac]]) { k.disc(x, 0.47, z, 0.03, 0.045, C.butter, { top: 0.042, seg: 9 }); k.bead(x, 0.528, z, [0.045, 0.034, 0.045], c); }
    [C.pink, C.mint, C.butter, C.lilac, C.coral].forEach((c, i) => { const x = -0.29 + i * 0.105; k.bead(x, 0.735, 0.05, [0.042, 0.018, 0.042], c); k.bead(x, 0.76, 0.05, [0.042, 0.018, 0.042], c); }); k.disc(0.28, 0.714, 0.02, 0.055, 0.06, C.butter, { top: 0.042, seg: 12 }); k.disc(0.28, 0.772, 0.02, 0.043, 0.012, C.walnut, { seg: 12 });
    k.glass(() => { for (const x of [-0.385, 0.385]) k.box(x, 0.47, 0, 0.004, 0.51, 0.45, C.sky, { r: 0 }); k.box(0, 0.47, 0.235, 0.76, 0.44, 0.004, C.sky, { r: 0 }); });
  };

  // ==================== beds ====================
  function bedding(k, w, l, under, top, spots) {
    const z0 = -l / 2 + 0.58, z1 = l / 2, z = (z0 + z1) / 2, wide = w > 1.2;
    k.box(0, 0.2, 0.02, w - 0.08, 0.17, l - 0.14, C.milk, { r: 0.05, n: 1 }); for (const a of wide ? [-1, 1] : [0]) k.puff(a * w * 0.235, 0.34, -l / 2 + 0.33, wide ? w * 0.43 : w * 0.64, 0.18, 0.36, a > 0 ? spots[0] : C.milk, { e: 0.5 });
    k.box(0, 0.17, z, w + 0.03, 0.25, z1 - z0, under, { r: 0.075, n: w > 1.2 ? 1 : 2 }); k.box(0, 0.3, z0 + 0.06, w + 0.045, 0.135, 0.2, top, { r: 0.05, n: 1 });
    let i = 0; for (let a = -1; a <= 1; a++) for (let b = 0; b < 4; b++) if ((a + b) % 2 === 0) k.box(a * w * 0.27, 0.413, z0 + 0.32 + b * 0.265, w * 0.24, 0.012, 0.24, spots[i++ % spots.length], { r: 0 });
    k.seat(0, l / 2 - 0.25);
  }
  M.bed_cozy = k => {
    k.box(0, 0.12, 0, 1.14, 0.13, 1.94, C.oak, { r: 0.03 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.disc(a * 0.5, 0, b * 0.88, 0.04, 0.13, C.honey, { seg: 10 });
    k.flat([[-0.6, 0], [0.6, 0], ...Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI; return [cos(a) * 0.6, 0.45 + sin(a) * 0.36]; })], 0, 0.12, -1.0, C.honey, { deep: 0.07 }); k.heart(0, 0.72, -0.932, 0.13, C.coral, { deep: 0.02 });
    bedding(k, 1.14, 1.94, C.mint, C.cream, [C.butter, C.pink, C.sky, C.coral]);
  };
  M.bed_canopy = k => {
    k.box(0, 0.12, 0, 1.34, 0.13, 1.98, C.milk, { r: 0.03 }); k.box(0, 0.12, -0.96, 1.3, 0.8, 0.07, C.milk, { r: 0.03 }); k.flower(0, 0.75, -0.915, 0.1, C.pink);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      k.rod([a * 0.65, 0, b * 0.97], [a * 0.65, 1.94, b * 0.97], 0.028, C.pale, { seg: 8 }); k.ball(a * 0.65, 1.99, b * 0.97, 0.042, 0.05, 0.042, C.gold, { seg: 8 });
      // The curtains, tied back to the posts.
      k.turn([[0.045, 0], [0.09, 0.06], [0.075, 0.4], [0.035, 0.75], [0.055, 0.95], [0.095, 1.3], [0.1, 1.62]], C.lilac, a * 0.62, 0.28, b * 0.92, { seg: 8 }); k.disc(a * 0.62, 1.01, b * 0.92, 0.046, 0.04, C.gold, { seg: 8 });
    }
    k.box(0, 1.9, 0, 1.36, 0.03, 2.0, C.blush, { r: 0.012 });
    const lap = (w, h) => Array.from({ length: 7 }, (_, i) => [-cos(i / 6 * PI) * w, -sin(i / 6 * PI) * h]);
    for (const b of [-1, 1]) for (let i = 0; i < 6; i++) k.flat(lap(0.114, 0.12), (i - 2.5) * 0.226, 1.905, b * 1.0 - 0.007, i % 2 ? C.blush : C.lilac, { deep: 0.014 }); for (const a of [-1, 1]) for (let i = 0; i < 8; i++) k.flat(lap(0.126, 0.12), a * 0.68 - 0.007, 1.905, (i - 3.5) * 0.25, i % 2 ? C.lilac : C.blush, { deep: 0.014, ry: PI / 2 });
    bedding(k, 1.28, 1.98, C.pink, C.milk, [C.lilac, C.cream, C.butter]);
  };
  M.hammock = k => {
    for (const a of [-1, 1]) { k.rod([a * 0.62, 0.06, 0], [a * 1.1, 1.14, 0], 0.035, C.honey, { seg: 8 }); k.rod([a * 0.72, 0.035, -0.4], [a * 0.72, 0.035, 0.4], 0.035, C.walnut, { seg: 8 }); k.ball(a * 1.1, 1.15, 0, 0.045, 0.04, 0.045, C.gold, { seg: 8 }); for (const z of [-0.18, 0, 0.18]) k.rod([a * 1.08, 1.1, 0], [a * 0.86, 0.94, z], 0.006, C.cream, { seg: 4 }); }
    k.rod([-0.72, 0.06, 0], [0.72, 0.06, 0], 0.035, C.honey, { seg: 8 });
    k.sheet(16, 5, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return [x * 0.88, 0.4 + 0.54 * abs(x) ** 2.3 + z * z * 0.07, z * (0.4 - 0.2 * x * x)]; }, null, { dye: u => [C.coral, C.cream, C.butter, C.cream][Math.round(u * 16) % 4] });
    k.puff(-0.52, 0.5, 0, 0.32, 0.13, 0.4, C.sky, { rz: -0.55 }); for (const z of [-0.41, 0.41]) for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.2; k.bead(x, 0.43 + 0.54 * abs(x / 0.88) ** 2.3, z * (1 - 0.5 * x * x), [0.014, 0.034, 0.014], C.rose); } k.seat(0.1, 0.02);
  };
  M.tent = k => {
    const top = 1.42, B = 0.62, face = v => 1 - v * 0.955;
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * B, 0, b * B], [-a * 0.13, 1.72, -b * 0.13], 0.02, C.honey);
    const wall = (p, q) => k.sheet(5, 8, (u, v) => { const f = face(v) * (1 - 0.05 * sin(u * PI) * sin(v * PI)); return [(p[0] + (q[0] - p[0]) * u) * f, 0.02 + v * (top - 0.02), (p[1] + (q[1] - p[1]) * u) * f]; }, null, { dye: (u, v) => (Math.round(v * 8) % 2 ? C.cream : C.butter) });
    wall([-B, B], [-B, -B]); wall([-B, -B], [B, -B]); wall([B, -B], [B, B]);
    // The front is drawn aside, right and left.
    for (const a of [-1, 1]) k.sheet(3, 8, (u, v) => { const wide = v > 0.72 ? 1 : 0.24 + 1.45 * abs(v - 0.3) ** 1.5 + (v < 0.3 ? 0 : 0.35 * ((v - 0.3) / 0.42) ** 3), w = u * min(1, wide); return [a * (B - B * w) * face(v), 0.02 + v * (top - 0.02), B * face(v) + 0.012 + 0.04 * sin(u * PI) * (1 - v)]; }, C.coral);
    for (const a of [-1, 1]) k.bead(a * 0.4, 0.45, 0.45, [0.06, 0.03, 0.03], C.butter);
    k.puff(0, 0, 0, 1.06, 0.12, 1.06, C.mint, { e: 0.35, seg: 16 }); k.puff(-0.2, 0.1, -0.25, 0.34, 0.24, 0.13, C.pink, { rx: -0.4 }); k.puff(0.2, 0.1, -0.24, 0.3, 0.24, 0.13, C.lilac, { rx: -0.4, ry: -0.3 });
    [C.mint, C.sky, C.lilac, C.sky, C.mint].forEach((c, i) => { const x = (i - 2) * 0.1; k.flat([[-0.042, 0], [0, -0.09], [0.042, 0]], x, 1.02 - (4 - (i - 2) ** 2) * 0.012, 0.235, c, { deep: 0.01, rx: -0.4 }); }); k.flat(star(0.09), 0, 1.68, 0.02, C.sun, { deep: 0.03 });
  };

  // ==================== to keep things in ====================
  // Books side by side from x0 to x1, as they happen to stand.
  function books(k, x0, x1, y, z, tall, deep, seed) {
    const r = rng(seed), dye = [C.coral, C.butter, C.mint, C.sky, C.lilac, C.rose, C.cream, C.sea, C.terra, C.plum]; let x = x0, last = -1;
    while (x < x1 - 0.03) { const w = min(x1 - x, 0.036 + r() * 0.03), h = tall * (0.72 + r() * 0.28); let c = Math.floor(r() * dye.length); if (c === last) c = (c + 1) % dye.length; last = c; k.box(x + w / 2, y, z + r() * 0.01, w - 0.003, h, deep, dye[c], { r: 0 }); k.box(x + w / 2, y + h * 0.72, z + deep / 2 + 0.006, w - 0.002, 0.014, 0.012, C.milk, { r: 0 }); x += w; }
  }
  M.bookcase = k => {
    const W = 0.98; k.box(0, 0.06, -0.155, W - 0.04, 1.54, 0.02, C.pale, { r: 0 }); for (const a of [-1, 1]) k.box(a * (W / 2 - 0.022), 0, 0, 0.044, 1.62, 0.33, C.honey, { r: 0.012 }); k.box(0, 1.6, 0, W, 0.05, 0.34, C.honey, { r: 0.018 });
    for (const y of [0.05, 0.44, 0.83, 1.22]) k.box(0, y, 0, W - 0.06, 0.03, 0.3, C.oak, { r: 0.008 });
    books(k, -0.44, 0.2, 0.08, 0, 0.29, 0.2, 4); books(k, -0.12, 0.44, 0.47, 0, 0.28, 0.2, 9); books(k, -0.44, 0.02, 0.86, 0, 0.28, 0.2, 12); books(k, 0.06, 0.44, 1.25, 0, 0.27, 0.2, 21);
    k.ball(0.32, 0.17, 0.02, 0.09, 0.09, 0.09, C.coral, { seg: 12 }); k.ring(0.32, 0.17, 0.02, 0.089, 0.008, C.milk, { seg: 14, tube: 4, rx: 0.4 }); k.turn([[0, 0], [0.05, 0], [0.075, 0.07], [0.04, 0.12], [0.03, 0.17], [0.045, 0.19]], C.sky, -0.29, 0.47, 0.03, { seg: 12 });
    k.disc(0.24, 0.86, 0.03, 0.045, 0.07, C.terra, { top: 0.058, seg: 10 }); for (let i = 0; i < 6; i++) k.leaf(0.24, 0.93, 0.03, 0.13, 0.05, i * 1.05, 0.9, i % 2 ? C.leaf : C.moss);
    k.at(-0.24, 1.25, 0.02, {}, () => { k.box(0, 0, 0, 0.26, 0.045, 0.19, C.mint, { r: 0.01 }); k.box(0.01, 0.045, 0, 0.23, 0.04, 0.17, C.rose, { r: 0.01, ry: 0.1 }); k.ball(0, 0.13, 0, 0.05, 0.045, 0.045, C.butter, { seg: 9 }); for (const a of [-1, 1]) k.bead(a * 0.035, 0.172, 0, 0.018, C.butter); });
  };
  M.drawers = k => {
    k.box(0, 0.1, 0, 0.88, 0.7, 0.42, C.blush, { r: 0.025 }); k.box(0, 0.79, 0, 0.92, 0.05, 0.46, C.milk, { r: 0.02 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.disc(a * 0.38, 0, b * 0.15, 0.024, 0.11, C.honey, { top: 0.036, seg: 9 });
    for (let r = 0; r < 3; r++) for (const a of r === 2 ? [-1, 1] : [0]) { const w = r === 2 ? 0.385 : 0.8, x = a * 0.2075, y = 0.13 + r * 0.22; k.box(x, y, 0.206, w, 0.195, 0.025, [C.mint, C.butter, C.sky][r], { r: 0.01 }); for (const b of a ? [0] : [-0.22, 0.22]) k.knob(x + b, y + 0.1, 0.23); }
  };
  M.coat_rack = k => {
    k.turn([[0.05, 0.1], [0.028, 0.2], [0.028, 0.7], [0.036, 0.75], [0.026, 0.8], [0.026, 1.5]], C.oak, 0, 0, 0, { seg: 10 }); k.ball(0, 1.53, 0, 0.045, 0.045, 0.045, C.coral);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.tube([[0, 0.17, 0], [sin(a) * 0.13, 0.12, cos(a) * 0.13], [sin(a) * 0.25, 0.022, cos(a) * 0.25]], 0.022, C.honey, { along: 6 }); k.tube([[0, 1.32, 0], [sin(a) * 0.12, 1.33, cos(a) * 0.12], [sin(a) * 0.17, 1.43, cos(a) * 0.17]], 0.014, C.honey, { along: 6 }); k.bead(sin(a) * 0.17, 1.44, cos(a) * 0.17, 0.024, C.butter); }
    k.at(0.15, 1.38, 0.15, { ry: PI / 4, rx: 0.95 }, () => { k.turn([[0.17, 0], [0, -0.002]], C.oak, 0, 0, 0, { seg: 14 }); k.turn([[0.17, 0], [0.09, 0.008], [0.078, 0.07], [0.04, 0.088], [0, 0.09]], C.pale, 0, 0, 0, { seg: 14 }); k.ring(0, 0.018, 0, 0.087, 0.011, C.coral, { seg: 14, tube: 5 }); });
    for (const [x, l, z] of [[-0.17, 0.62, 0.12], [-0.11, 0.5, 0.15]]) for (let i = 0; i < 6; i++) k.box(x, 1.38 - (i + 1) * l / 6, z, 0.09, l / 6 + 0.004, 0.026, i % 2 ? C.milk : C.sea, { r: 0.006 });      // a scarf
    k.at(-0.13, 0.92, -0.13, { ry: PI / 4 }, () => { k.puff(0, 0, 0, 0.22, 0.22, 0.09, C.butter, { e: 0.45 }); for (const x of [-0.06, 0.06]) k.rod([x, 0.19, 0], [0, 0.47, 0], 0.008, C.gold, { seg: 5 }); k.heart(0, 0.12, 0.04, 0.04, C.milk, { deep: 0.01 }); });
  };
  M.paint_shelf = k => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.44, 0, b * 0.14], [a * 0.44, 1.26, b * 0.14], 0.02, C.milk); const r = rng(5), dye = [C.coral, C.sun, C.mint, C.blue, C.plum, C.rose, C.leaf, C.terra, C.sky, C.pink];
    for (const y of [0.14, 0.51, 0.88, 1.24]) k.box(0, y, 0, 0.94, 0.03, 0.34, C.oak, { r: 0.01 });
    dye.slice(0, 5).forEach((c, i) => { const x = -0.34 + i * 0.17; k.disc(x, 0.17, 0.02, 0.068, 0.15, C.milk, { seg: 11 }); k.disc(x, 0.2, 0.02, 0.0705, 0.08, c, { seg: 11 }); k.disc(x, 0.32, 0.02, 0.072, 0.02, c, { seg: 11 }); });
    dye.forEach((c, i) => { const x = -0.38 + i * 0.0845, h = 0.1 + r() * 0.05; k.disc(x, 0.54, 0.05, 0.036, h, c, { seg: 8 }); k.disc(x, 0.54 + h, 0.05, 0.024, 0.026, C.cocoa, { seg: 6 }); }); dye.slice(3, 9).forEach((c, i) => { const x = -0.36 + i * 0.105; k.box(x, 0.91, 0.03, 0.06, 0.14, 0.034, c, { r: 0.012, rx: -0.12 }); k.disc(x, 1.045, 0.015, 0.013, 0.028, C.milk, { seg: 7 }); });
    k.disc(0.34, 0.91, 0, 0.055, 0.12, C.lilac, { top: 0.06, seg: 12 }); for (let i = 0; i < 5; i++) { const a = i * 1.3, x = 0.34 + sin(a) * 0.05, z = cos(a) * 0.05; k.rod([0.34, 0.95, 0], [x, 1.13, z], 0.007, C.honey, { seg: 5 }); k.bead(x, 1.15, z, [0.013, 0.028, 0.013], dye[i + 2]); }
    k.box(-0.24, 1.27, 0, 0.24, 0.05, 0.2, C.terra, { r: 0.012 }); k.ball(0.2, 1.31, 0, 0.05, 0.045, 0.05, C.butter, { seg: 8 });
  };
  M.books = k => {
    let y = 0; for (const [w, d, h, c, t] of [[0.3, 0.23, 0.055, C.coral, 0.05], [0.27, 0.21, 0.045, C.sky, -0.18], [0.28, 0.2, 0.06, C.butter, 0.12], [0.22, 0.17, 0.04, C.sea, -0.1]]) { k.at(0, y, 0, { ry: t }, () => { k.box(0.008, 0.007, 0, w - 0.02, h - 0.014, d - 0.02, C.milk, { r: 0 }); k.box(0, 0, 0, w, 0.009, d, c, { r: 0.004 }); k.box(0, h - 0.009, 0, w, 0.009, d, c, { r: 0.004 }); k.box(-w / 2 + 0.006, 0.002, 0, 0.014, h - 0.004, d, c, { r: 0.005 }); }); y += h; }
    k.ball(0.02, y + 0.034, 0.01, 0.038, 0.034, 0.038, C.berry); k.rod([0.02, y + 0.06, 0.01], [0.028, y + 0.085, 0.01], 0.004, C.cocoa, { seg: 4 }); k.leaf(0.022, y + 0.075, 0.01, 0.04, 0.02, 0.5, 0.4, C.leaf);
  };
  M.yarn_basket = k => {
    k.turn([[0, 0.01], [0.13, 0], [0.155, 0.05], [0.17, 0.12], [0.172, 0.18], [0.155, 0.18], [0.14, 0.1], [0, 0.09]], null, 0, 0, 0, { seg: 20, paint: (x, y, z) => ((Math.round(Math.atan2(z, x) / TAU * 20) + Math.round(y * 28)) % 2 ? C.oak : C.pale) }); k.ring(0, 0.18, 0, 0.165, 0.013, C.honey);
    for (const [x, y, z, r, c, t] of [[-0.07, 0.19, 0.04, 0.078, C.coral, 0.5], [0.075, 0.185, 0.03, 0.075, C.mint, -0.4], [0.0, 0.18, -0.08, 0.078, C.butter, 0.9], [0.005, 0.265, 0.01, 0.062, C.lilac, 0.2]]) { k.ball(x, y, z, r, r, r, c, { seg: 8 }); k.ring(x, y, z, r * 0.95, r * 0.09, C.milk, { seg: 9, tube: 3, rx: t, rz: -t }); }
    for (const a of [-1, 1]) { k.rod([a * 0.03, 0.22, 0], [a * 0.12, 0.35, 0.05], 0.006, C.honey, { seg: 5 }); k.bead(a * 0.122, 0.353, 0.05, 0.013, C.rose); }
  };
})(window.Hall);
