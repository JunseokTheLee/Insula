// Models for an atelier: for making things, light, plants (2026-12-25).
// Needs hall-atelier-things.js, whose kit draws them: k is that kit, and every
// model stands on y 0 with its front toward +z; one for the wall is round its
// own middle, its back at z 0.
"use strict";
(function (H) {
  const { TAU, rng } = H.util, PI = Math.PI, { sin, cos, abs, min, max } = Math, { models: M, C, star } = H.atelierThings;
  const WARM = 0xffe9b0, FLAME = 0xffc24d;

  // ==================== for making things ====================
  // An easel, and what is on it: draw(k) paints on the canvas, whose front is z 0 and whose middle is (0, 0).
  function easel(k, w, h, draw) {
    for (const x of [-1, 1]) k.rod([x * 0.3, 0, 0.26], [x * 0.07, 1.46, -0.04], 0.022, C.honey); k.rod([0, 0, -0.34], [0, 1.4, -0.06], 0.02, C.walnut);
    k.box(0, 0.5, 0.17, 0.58, 0.035, 0.1, C.oak, { r: 0.012 }); k.box(0, 1.18, 0.035, 0.24, 0.03, 0.03, C.oak); k.box(0, 1.44, -0.045, 0.2, 0.05, 0.045, C.walnut, { r: 0.012 });
    k.at(0, 0.535 + h / 2, 0.185 - h * 0.1, { rx: -0.2 }, () => { k.box(0, -h / 2, -0.018, w, h, 0.034, C.milk, { r: 0.008 }); if (draw) draw(k); });
  }
  M.easel_painting = k => easel(k, 0.68, 0.6, () => {
    // A hill, a house and a sun, as anybody would paint them.
    const Z = 0.0005, W = 0.31, D = 0.27, line = (f, n = 14) => Array.from({ length: n }, (_, i) => { const x = W - i / (n - 1) * W * 2; return [x, f(x)]; });
    k.flat([[-W, -D], [W, -D], [W, D], [-W, D]], 0, 0, Z, 0xcdeaf3); k.disc(-0.17, 0.12, 0.002, 0.055, 0.004, C.sun, { rx: PI / 2, seg: 16 });
    k.flat([[-W, -D], [W, -D], ...line(x => 0.03 + 0.06 * cos(x * 8 - 1))], 0, 0, Z + 0.001, C.moss); k.flat([[-W, -D], [W, -D], ...line(x => -0.09 + 0.05 * sin(x * 9))], 0, 0, Z + 0.004, C.leaf);
    k.box(0.1, -0.07, 0.008, 0.11, 0.09, 0.012, C.milk, { r: 0 }); k.flat([[-0.075, 0], [0.075, 0], [0, 0.07]], 0.1, 0.02, 0.006, C.coral, { deep: 0.014 }); k.box(0.1, -0.07, 0.012, 0.03, 0.045, 0.012, C.honey, { r: 0 });
    for (const [x, y, c] of [[-0.2, -0.17, C.rose], [-0.1, -0.2, C.milk], [0.0, -0.17, C.sun], [0.2, -0.19, C.rose], [-0.25, -0.22, C.lilac]]) k.bead(x, y, 0.006, [0.016, 0.016, 0.006], c); for (const x of [0.12, 0.17]) k.bead(x + 0.03, 0.17, 0.004, [0.05, 0.022, 0.005], C.white);
  });
  M.easel_blank = k => {
    easel(k, 0.6, 0.62, () => { k.flower(0.17, 0.2, 0.004, 0.045, C.coral); });
    for (const [x, c, t] of [[-0.12, C.coral, 0.2], [0.02, C.blue, -0.15], [0.13, C.butter, 0.1]]) k.at(x, 0.548, 0.2, { ry: PI / 2 + t }, () => { k.rod([0, 0, -0.07], [0, 0, 0.05], 0.007, C.honey, { seg: 5 }); k.bead(0, 0, 0.07, [0.009, 0.009, 0.024], c); });
  };
  // My own, for drawing with a finger: a square sheet in a mint frame, a sprout on top, a palette and a jar of brushes. What I am drawing is
  // laid over the sheet by js/hall-draw-room.js, which has to know where that is (EASEL there): the canvas of easel(), 0.7 square.
  M.easel_mine = k => {
    easel(k, 0.7, 0.7, () => {
      for (const s of [-1, 1]) { k.box(s * 0.368, -0.386, 0.002, 0.036, 0.772, 0.05, C.mint, { r: 0.012 }); k.box(0, s < 0 ? -0.386 : 0.35, 0.002, 0.74, 0.036, 0.05, C.mint, { r: 0.012 }); }
      k.rod([0, 0.385, 0], [0, 0.44, 0], 0.009, C.moss, { seg: 5 }); for (const s of [-1, 1]) k.bead(s * 0.042, 0.452, 0, [0.046, 0.02, 0.026], s < 0 ? C.leaf : C.moss, { rz: s * 0.5 });
      // A first line in pencil, for somebody who does not know how to begin.
      for (let i = 0; i < 9; i++) { const t = i / 8; k.bead(-0.15 + t * 0.3, 0.02 + sin(t * TAU) * 0.05, 0.002, [0.011, 0.007, 0.002], 0xd9cdbb); }
    });
    k.at(-0.33, 0.42, 0.25, { rx: -0.25, rz: 0.2 }, () => { k.disc(0, 0, 0, 0.105, 0.016, C.honey, { rx: PI / 2, seg: 16 }); [C.coral, C.butter, C.leaf, C.blue, C.plum].forEach((c, i) => { const a = 0.5 + i * 1.02; k.bead(cos(a) * 0.066, sin(a) * 0.066, 0.014, [0.019, 0.019, 0.008], c); }); });
    k.at(0.2, 0.518, 0.2, {}, () => { k.disc(0, 0, 0, 0.038, 0.075, C.sky, { seg: 11 }); [C.coral, C.butter, C.plum].forEach((c, i) => { const x = (i - 1) * 0.022, lean = (i - 1) * 0.05; k.rod([x * 0.5, 0.02, 0.01], [x + lean, 0.17 + (i % 2) * 0.03, 0.02], 0.006, C.walnut, { seg: 5 }); k.bead(x + lean * 1.1, 0.19 + (i % 2) * 0.03, 0.02, [0.011, 0.024, 0.011], c); }); });
  };
  M.brush_jar = k => {
    k.turn([[0, 0], [0.066, 0], [0.076, 0.03], [0.07, 0.15], [0.08, 0.17], [0.066, 0.17], [0.06, 0.12], [0, 0.11]], C.sky, 0, 0, 0, { seg: 16 }); k.ring(0, 0.09, 0, 0.0735, 0.007, C.milk, { seg: 16, tube: 4 }); for (let i = 0; i < 5; i++) k.bead(sin(i * TAU / 5) * 0.074, 0.055, cos(i * TAU / 5) * 0.074, 0.011, C.milk);
    [C.coral, C.butter, C.leaf, C.plum, C.blue, C.rose].forEach((c, i) => { const a = i * TAU / 6 + 0.4, t = 0.1 + (i % 3) * 0.05, l = 0.25 + (i % 3) * 0.035, x = sin(a), z = cos(a), to = [x * (0.03 + l * t), 0.06 + l, z * (0.03 + l * t)]; k.rod([x * 0.02, 0.06, z * 0.02], to, 0.006, [C.honey, C.walnut, C.milk][i % 3], { seg: 5 }); k.disc(to[0], to[1] - 0.012, to[2], 0.0095, 0.022, C.gold, { seg: 5 }); k.bead(to[0], to[1] + 0.03, to[2], i % 2 ? [0.012, 0.03, 0.012] : [0.022, 0.028, 0.008], c, { ry: a }); });
  };
  function pot(k, x, y, z, c, turn) { k.at(x, y, z, { ry: turn }, () => { k.disc(0, 0, 0, 0.068, 0.13, C.milk, { seg: 11 }); k.disc(0, 0.025, 0, 0.0705, 0.07, c, { seg: 11 }); k.disc(0, 0.13, 0, 0.072, 0.016, c, { seg: 11 }); for (const [a, l] of [[0.2, 0.045], [0.6, 0.028]]) k.bead(sin(a) * 0.069, 0.13 - l / 2, cos(a) * 0.069, [0.013, l, 0.008], c); }); }
  M.paint_pots = k => {
    pot(k, -0.14, 0, 0, C.coral, 0); pot(k, 0.01, 0, 0.05, C.sea, 0.6); pot(k, 0.15, 0, -0.02, C.sun, -0.5); pot(k, -0.055, 0.146, 0.015, C.plum, 0.3); pot(k, 0.09, 0.146, 0.01, C.blue, -0.2);
    k.rod([0.0, 0.302, -0.05], [0.19, 0.31, 0.07], 0.007, C.honey, { seg: 5 }); k.bead(-0.02, 0.303, -0.062, [0.026, 0.011, 0.014], C.rose, { ry: -0.55 });
  };
  M.palette_wall = k => {
    const out = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU, r = 1 + 0.07 * sin(a * 2 + 0.6) - 0.24 * Math.exp(-((a - 5.35) ** 2) * 6); return [cos(a) * 0.3 * r, sin(a) * 0.22 * r]; }), g = k.THREE; const s = new g.Shape(out.map(p => new g.Vector2(...p))), hole = new g.Path(); hole.absarc(0.12, -0.06, 0.036, 0, TAU, true); s.holes.push(hole);
    k.put(new g.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: false, curveSegments: 8 }), C.oak, 0, 0, 0.004);
    [[-0.2, -0.05, C.coral], [-0.21, 0.05, C.sun], [-0.13, 0.13, C.leaf], [-0.02, 0.155, C.blue], [0.09, 0.14, C.plum], [0.185, 0.08, C.rose]].forEach(([x, y, c], i) => { k.bead(x, y, 0.034, [0.042, 0.036, 0.018], c, { rz: i }); k.bead(x + 0.012, y + 0.012, 0.047, [0.013, 0.01, 0.007], C.milk); });
    k.rod([-0.12, -0.23, 0.045], [0.2, 0.2, 0.052], 0.009, C.honey, { seg: 6 }); k.bead(-0.14, -0.255, 0.045, [0.014, 0.034, 0.014], C.mint, { rz: -0.64 });
  };
  M.workbench = k => {
    k.box(0, 0.64, 0, 1.4, 0.08, 0.64, C.oak, { r: 0.022 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.58, 0, b * 0.24, 0.09, 0.65, 0.09, C.honey, { r: 0.014 }); k.box(0, 0.18, 0, 1.2, 0.035, 0.5, C.honey, { r: 0.012 });
    k.box(0, 0.72, -0.29, 1.3, 0.24, 0.03, C.pale, { r: 0.01 }); k.box(0.32, 0.5, 0.29, 0.52, 0.12, 0.045, C.mint, { r: 0.012 }); k.knob(0.32, 0.56, 0.325);
    // A saw, a hammer and a plane; planks below; a vice at the left end.
    k.at(-0.32, 0.85, -0.27, {}, () => { k.flat([[-0.17, -0.02], [0.12, -0.05], [0.12, 0.05], [-0.17, 0.02]], 0, 0, 0, 0xdfe6e4, { deep: 0.008 }); k.box(0.16, -0.05, 0.004, 0.09, 0.1, 0.025, C.coral, { r: 0.012 }); });
    k.at(0.1, 0.87, -0.262, { rz: 0.0 }, () => { k.rod([0, -0.13, 0], [0, 0.07, 0], 0.012, C.walnut, { seg: 6 }); k.box(0, 0.05, 0, 0.12, 0.045, 0.045, 0x9fb4bd, { r: 0.012 }); });
    for (const [x, c] of [[0.3, C.butter], [0.4, C.rose], [0.5, C.blue]]) { k.rod([x, 0.86, -0.262], [x, 0.93, -0.262], 0.014, c, { seg: 7 }); k.rod([x, 0.78, -0.262], [x, 0.86, -0.262], 0.006, 0xcfd8d6, { seg: 5 }); }
    k.box(-0.66, 0.52, 0.34, 0.12, 0.2, 0.035, C.walnut, { r: 0.012 }); k.rod([-0.66, 0.6, 0.33], [-0.66, 0.6, 0.395], 0.016, C.gold); k.rod([-0.74, 0.6, 0.39], [-0.58, 0.6, 0.39], 0.008, C.gold, { seg: 5 });
    k.at(0.18, 0.72, 0.06, { ry: 0.5 }, () => { k.box(0, 0, 0, 0.24, 0.055, 0.075, C.walnut, { r: 0.014 }); k.ball(0.075, 0.075, 0, 0.022, 0.025, 0.022, C.coral, { seg: 8 }); k.box(-0.06, 0.04, 0, 0.035, 0.07, 0.03, C.coral, { r: 0.012, rz: 0.4 }); }); k.box(-0.18, 0.72, 0.05, 0.34, 0.028, 0.15, C.pale, { ry: -0.15 });
    for (let i = 0; i < 4; i++) k.tube([[-0.05 + i * 0.05, 0.728, 0.17], [-0.03 + i * 0.05, 0.755, 0.185], [-0.01 + i * 0.05, 0.735, 0.2]], 0.007, C.cream, { along: 4, seg: 4 });
    for (let i = 0; i < 3; i++) k.box(-0.1 + i * 0.03, 0.215 + i * 0.036, 0, 0.9 - i * 0.12, 0.034, 0.16, [C.pale, C.oak, C.cream][i], { r: 0.006, ry: i * 0.06 }); k.disc(0.45, 0.215, 0.05, 0.085, 0.12, C.sky, { top: 0.1, seg: 12 });
  };
  M.statue = k => {
    const W = 0xfffcf5; k.box(0, 0, 0, 0.5, 0.07, 0.5, C.pale, { r: 0.02 }); k.box(0, 0.07, 0, 0.4, 0.52, 0.4, C.cream, { r: 0.018 }); k.box(0, 0.58, 0, 0.48, 0.055, 0.48, C.pale, { r: 0.02 }); k.flower(0, 0.34, 0.202, 0.075, C.pale, { eye: C.oak });
    // One of us in plaster, a wreath on the head and an apple in the hand.
    k.turn([[0, 0.635], [0.15, 0.635], [0.165, 0.68], [0.15, 0.78], [0.115, 0.9], [0.07, 0.95], [0, 0.96]], W, 0, 0, 0, { seg: 18 }); k.ball(0, 1.12, 0, 0.18, 0.175, 0.17, W, { seg: 18 });
    for (const a of [-1, 1]) { k.bead(a * 0.062, 1.115, 0.158, [0.013, 0.02, 0.008], C.oat); k.bead(a * 0.103, 1.075, 0.142, [0.024, 0.016, 0.008], C.blush); }
    k.tube([[-0.13, 0.86, 0.02], [-0.18, 0.78, 0.09], [-0.1, 0.76, 0.16]], 0.036, W, { along: 7 }); k.tube([[0.13, 0.86, 0.02], [0.22, 0.86, 0.09], [0.2, 0.95, 0.15]], 0.036, W, { along: 7 }); k.ball(0.2, 1.0, 0.155, 0.044, 0.04, 0.044, C.butter);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.leaf(sin(a) * 0.15, 1.235, cos(a) * 0.145, 0.09, 0.042, -a, 0.5, i % 2 ? C.moss : C.leaf); }
  };
  M.pottery_wheel = k => {
    k.box(0, 0.02, 0, 0.8, 0.055, 0.64, C.honey, { r: 0.02 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * 0.34, 0.05, b * 0.25], [a * 0.33, 0.55, b * 0.24], 0.026, C.oak); k.box(0, 0.5, -0.24, 0.72, 0.06, 0.12, C.oak); for (const a of [-1, 1]) k.box(a * 0.33, 0.5, 0, 0.1, 0.06, 0.58, C.oak); k.box(0, 0.5, 0.25, 0.72, 0.06, 0.06, C.oak);
    k.disc(0, 0.12, 0, 0.27, 0.05, C.walnut, { seg: 22 }); k.rod([0, 0.08, 0], [0, 0.56, 0], 0.025, C.gold); k.disc(0, 0.55, 0, 0.2, 0.03, 0xd8cdbb, { seg: 22 }); k.turn([[0.225, 0.52], [0.25, 0.53], [0.25, 0.575], [0.235, 0.575]], C.sky, 0, 0, 0, { seg: 22 });
    // The pot being made, still wet, and what it is made with.
    k.turn([[0, 0.58], [0.075, 0.58], [0.12, 0.64], [0.135, 0.71], [0.115, 0.79], [0.068, 0.845], [0.062, 0.875], [0.088, 0.915], [0.078, 0.915], [0.05, 0.87], [0, 0.84]], null, 0, 0, 0, { seg: 20, paint: (x, y) => (Math.round(y * 60) % 3 ? C.terra : 0xe9a37f) });
    k.disc(0.335, 0.56, -0.23, 0.05, 0.075, C.mint, { top: 0.06, seg: 12 }); k.disc(0.335, 0.625, -0.23, 0.052, 0.006, C.sky, { seg: 12 }); k.puff(-0.33, 0.555, -0.22, 0.1, 0.05, 0.09, C.butter, { seg: 8, rows: 5 }); k.puff(-0.33, 0.56, 0.1, 0.09, 0.09, 0.12, C.terra, { seg: 9, rows: 6 });
  };
  M.sewing_machine = k => {
    const I = 0x8a6a5a; for (const a of [-1, 1]) { k.tube([[a * 0.4, 0.62, -0.18], [a * 0.44, 0.35, -0.08], [a * 0.38, 0.2, 0.08], [a * 0.43, 0.02, 0.2]], 0.02, I, { along: 9 }); k.tube([[a * 0.4, 0.62, 0.18], [a * 0.44, 0.35, 0.08], [a * 0.38, 0.2, -0.08], [a * 0.43, 0.02, -0.2]], 0.02, I, { along: 9 }); k.heart(a * 0.41, 0.42, -0.0, 0.045, I, { ry: PI / 2, deep: 0.02 }); }
    k.rod([-0.41, 0.12, 0], [0.41, 0.12, 0], 0.016, I); k.box(-0.02, 0.09, 0.05, 0.4, 0.022, 0.26, C.walnut, { r: 0.008, rx: 0.12 }); k.ring(0.3, 0.3, 0.0, 0.17, 0.014, I, { rz: PI / 2, seg: 20 }); k.rod([0.3, 0.3, -0.16], [0.3, 0.3, 0.16], 0.008, I, { seg: 5 }); k.rod([0.3, 0.14, 0], [0.3, 0.46, 0], 0.008, I, { seg: 5 });
    k.box(0, 0.62, 0, 1.0, 0.05, 0.48, C.oak, { r: 0.02 }); for (const a of [-1, 1]) { k.box(a * 0.4, 0.52, 0.02, 0.17, 0.1, 0.4, C.honey, { r: 0.01 }); k.knob(a * 0.4, 0.57, 0.228); }
    // The machine itself, mint and round, a cloth of dots running through it.
    k.box(0.05, 0.67, -0.03, 0.56, 0.035, 0.2, C.sea, { r: 0.014 }); k.box(0.24, 0.69, -0.03, 0.13, 0.27, 0.14, C.mint, { r: 0.045, n: 1 }); k.box(0.02, 0.86, -0.03, 0.52, 0.12, 0.13, C.mint, { r: 0.05, n: 1 }); k.box(-0.19, 0.77, -0.03, 0.095, 0.13, 0.11, C.mint, { r: 0.03, n: 1 }); k.rod([-0.19, 0.7, -0.02], [-0.19, 0.78, -0.02], 0.007, 0xd6dedb, { seg: 5 }); k.box(-0.19, 0.703, -0.02, 0.05, 0.01, 0.06, 0xd6dedb, { r: 0 });
    k.disc(0.335, 0.86, -0.03, 0.07, 0.03, C.gold, { rz: PI / 2, seg: 16 }); k.disc(0.14, 0.975, -0.03, 0.022, 0.06, C.coral, { seg: 10 }); k.disc(0.14, 0.97, -0.03, 0.028, 0.008, C.milk, { seg: 10 }); k.disc(0.14, 1.03, -0.03, 0.028, 0.008, C.milk, { seg: 10 }); k.flower(0.02, 0.92, 0.036, 0.034, C.milk);
    k.sheet(8, 4, (u, v) => { const x = -0.34 + u * 0.3, z = -0.12 + v * 0.42; return [x, z > 0.23 ? 0.674 - (z - 0.23) * 2.6 : 0.712 + sin(u * 9) * 0.006 - max(0, v - 0.45) * 0.06, min(z, 0.246)]; }, null, { dye: (u, v) => ((Math.round(u * 8) + Math.round(v * 4)) % 2 ? C.milk : C.coral) });
  };
  M.dress_form = k => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI; k.tube([[0, 0.2, 0], [sin(a) * 0.13, 0.15, cos(a) * 0.13], [sin(a) * 0.23, 0.02, cos(a) * 0.23]], 0.019, C.walnut, { along: 6 }); k.bead(sin(a) * 0.23, 0.022, cos(a) * 0.23, 0.026, C.gold); } k.rod([0, 0.15, 0], [0, 0.62, 0], 0.022, C.walnut);
    k.turn([[0, 0.6], [0.145, 0.6], [0.175, 0.66], [0.165, 0.76], [0.125, 0.87], [0.14, 0.99], [0.165, 1.09], [0.15, 1.18], [0.085, 1.24], [0.055, 1.29], [0.058, 1.33], [0, 1.335]], C.cream, 0, 0, 0, { seg: 20, s: [1, 1, 0.8] }); k.turn([[0, 0], [0.062, 0], [0.062, 0.02], [0.02, 0.035], [0.024, 0.065], [0.014, 0.085], [0, 0.088]], C.honey, 0, 1.335, 0, { seg: 12 });
    // A waistcoat in the making, a tape measure round the neck.
    k.turn([[0.18, 0.67], [0.17, 0.76], [0.131, 0.87], [0.146, 0.99], [0.171, 1.09], [0.156, 1.18]], C.sky, 0, 0, 0, { seg: 20, s: [1, 1, 0.82], from: 0.32, arc: TAU - 0.64 }); for (let i = 0; i < 3; i++) k.bead(0.075, 0.8 + i * 0.12, 0.115 + (i === 2 ? 0.02 : 0), 0.014, C.butter); k.heart(-0.095, 1.05, 0.118, 0.028, C.coral, { deep: 0.012, ry: -0.5 });
    k.tube([[0.085, 0.92, 0.135], [0.08, 1.1, 0.13], [0.07, 1.27, 0.03], [0, 1.29, -0.055], [-0.07, 1.27, 0.03], [-0.07, 1.1, 0.135], [-0.075, 0.99, 0.13]], 0.011, C.sun, { along: 18, seg: 5 });
    for (const [x, y, z, c] of [[0.13, 1.17, 0.06, C.berry], [0.15, 1.11, 0.05, C.sea], [0.11, 1.2, 0.05, C.plum]]) k.bead(x, y, z + 0.02, 0.012, c);
  };
  M.loom = k => {
    for (const a of [-1, 1]) { k.box(a * 0.43, 0.06, 0, 0.055, 1.16, 0.06, C.honey, { r: 0.016 }); k.box(a * 0.43, 0, 0, 0.07, 0.07, 0.5, C.walnut, { r: 0.02 }); k.ball(a * 0.43, 1.23, 0, 0.034, 0.034, 0.034, C.coral, { seg: 8 }); } for (const y of [0.2, 1.08]) k.rod([-0.45, y, 0], [0.45, y, 0], 0.03, C.oak, { seg: 9 });
    for (let i = 0; i < 13; i++) k.rod([-0.36 + i * 0.06, 0.22, 0.006], [-0.36 + i * 0.06, 1.08, 0.006], 0.0035, C.milk, { seg: 3, open: true });
    // Woven as far as it has got: hills of wool, and a shuttle on its way.
    const dye = [C.coral, C.coral, C.butter, C.cream, C.mint, C.mint, C.sea, C.cream, C.lilac, C.pink]; k.sheet(12, 10, (u, v) => [-0.37 + u * 0.74, 0.23 + v * (0.46 + 0.07 * sin(u * 6.5)), 0.012 + 0.006 * ((Math.round(u * 12) + Math.round(v * 10)) % 2)], null, { dye: (u, v) => dye[min(9, Math.round(v * 10))] });
    k.puff(0.12, 0.74, 0.03, 0.22, 0.045, 0.045, C.walnut, { e: 0.9, seg: 8, rows: 5 }); k.tube([[0.03, 0.765, 0.045], [-0.15, 0.75, 0.04], [-0.3, 0.72, 0.02]], 0.006, C.pink, { along: 6, seg: 4 });
    [[-0.17, C.coral], [0.0, C.sea], [0.17, C.butter]].forEach(([x, c]) => { k.ball(x, 0.085, 0.13, 0.075, 0.075, 0.075, c, { seg: 9 }); k.ring(x, 0.085, 0.13, 0.073, 0.006, C.milk, { seg: 10, tube: 3, rx: 0.6, rz: x * 3 }); });
  };

  // ==================== light ====================
  M.lamp_floor = k => {
    k.turn([[0, 0], [0.17, 0], [0.17, 0.02], [0.05, 0.045], [0.018, 0.07], [0.018, 1.2], [0, 1.2]], C.gold, 0, 0, 0, { seg: 18 }); k.glow(() => k.ball(0, 1.27, 0, 0.055, 0.065, 0.055, WARM));
    k.turn([[0.24, 1.16], [0.125, 1.5]], C.pink, 0, 0, 0, { seg: 22 }); k.glow(() => k.turn([[0.119, 1.498], [0.234, 1.162]], 0xfff0cf, 0, 0, 0, { seg: 22 })); k.ring(0, 1.16, 0, 0.24, 0.012, C.milk, { seg: 22, tube: 5 }); k.ring(0, 1.5, 0, 0.125, 0.01, C.milk, { seg: 18, tube: 5 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.bead(sin(a) * 0.24, 1.13, cos(a) * 0.24, [0.013, 0.02, 0.013], C.coral); } k.rod([0.1, 1.2, 0.02], [0.1, 0.98, 0.02], 0.003, C.gold, { seg: 4 }); k.heart(0.1, 0.965, 0.015, 0.02, C.coral);
  };
  M.lamp_desk = k => {
    k.turn([[0, 0], [0.09, 0], [0.095, 0.015], [0.05, 0.035], [0, 0.038]], C.sea, 0, 0, -0.05, { seg: 16 }); k.rod([0, 0.03, -0.05], [0, 0.22, -0.11], 0.011, C.gold); k.bead(0, 0.225, -0.11, 0.02, C.sea); k.rod([0, 0.225, -0.11], [0, 0.38, -0.02], 0.011, C.gold);
    k.at(0, 0.375, 0.0, { rx: -0.55 }, () => { k.turn([[0.105, -0.075], [0.09, -0.01], [0.045, 0.045], [0.02, 0.06], [0, 0.062]], C.mint, 0, 0, 0, { seg: 18 }); k.ring(0, -0.075, 0, 0.105, 0.006, C.sea, { seg: 18, tube: 4 }); k.glow(() => { k.turn([[0, 0.05], [0.042, 0.038], [0.086, -0.014], [0.1, -0.074]], WARM, 0, 0, 0, { seg: 18 }); k.ball(0, -0.03, 0, 0.034, 0.04, 0.034, 0xfffbe8, { seg: 9 }); }); });
  };
  M.lamp_paper = k => {
    // Paper over a frame of wood, lit from inside, a branch pressed into it.
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.165, 0, b * 0.165, 0.032, 0.9, 0.032, C.walnut, { r: 0.008 }); for (const y of [0.1, 0.84]) for (const a of [-1, 1]) { k.box(0, y, a * 0.165, 0.32, 0.03, 0.028, C.walnut, { r: 0 }); k.box(a * 0.165, y, 0, 0.028, 0.03, 0.32, C.walnut, { r: 0 }); }
    k.glow(() => k.box(0, 0.12, 0, 0.318, 0.73, 0.318, null, { r: 0, paint: (x, y) => (y > 0 ? 0xfff6dc : 0xffe8b8) })); k.box(0, 0.9, 0, 0.4, 0.03, 0.4, C.cocoa, { r: 0.01 });
    k.tube([[-0.1, 0.16, 0.162], [-0.05, 0.35, 0.163], [0.02, 0.5, 0.162], [0.06, 0.68, 0.163]], 0.0055, C.walnut, { along: 8, seg: 4 }); k.tube([[0.0, 0.46, 0.163], [0.06, 0.5, 0.163], [0.1, 0.56, 0.163]], 0.004, C.walnut, { along: 4, seg: 4 });
    for (const [x, y] of [[-0.05, 0.35], [0.1, 0.57], [0.03, 0.55], [0.06, 0.7], [-0.02, 0.44]]) k.flower(x, y, 0.166, 0.026, C.coral);
  };
  M.candles = k => {
    k.turn([[0, 0], [0.13, 0], [0.15, 0.022], [0.14, 0.026], [0.12, 0.014], [0, 0.014]], C.gold, 0, 0, 0, { seg: 20, s: [1.03, 1, 0.72] });
    for (const [x, z, r, h, c] of [[-0.075, 0.01, 0.034, 0.17, C.milk], [0.005, -0.025, 0.036, 0.225, C.pink], [0.078, 0.02, 0.034, 0.11, C.lilac]]) { k.turn([[0, 0], [r, 0], [r, h - 0.006], [r * 0.8, h], [0, h - 0.004]], c, x, 0.014, z, { seg: 12 }); k.bead(x + r * 0.75, h - 0.01, z + r * 0.7, [0.008, 0.028, 0.008], c); k.rod([x, 0.01 + h, z], [x, 0.03 + h, z], 0.0025, C.ink, { seg: 3 }); k.glow(() => { k.bead(x, 0.048 + h, z, [0.011, 0.026, 0.011], FLAME); k.bead(x, 0.042 + h, z + 0.004, [0.006, 0.014, 0.008], 0xfff7d6); }); }
  };
  M.lamp_moon = k => {
    k.turn([[0, 0], [0.085, 0], [0.09, 0.02], [0.03, 0.04], [0, 0.04]], C.oak, 0, 0, 0, { seg: 16 }); k.rod([0, 0.03, 0], [0, 0.08, 0], 0.012, C.gold);
    const R = 0.155, out = []; for (let i = 0; i <= 16; i++) { const a = -0.95 + i / 16 * (TAU - 1.9) + PI / 2 - 0.5 + 0.95; out.push([cos(a) * R, sin(a) * R]); } const p = out[0], q = out[16], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; for (let i = 1; i < 12; i++) { const t = i / 12, s = sin(t * PI) * 1.62; out.push([(q[0] + (p[0] - q[0]) * t) * 1 + (0 - mx) * s, (q[1] + (p[1] - q[1]) * t) + (0 - my) * s]); }
    k.glow(() => { k.flat(out, 0, 0.232, -0.022, 0xffe07f, { deep: 0.044 }); k.flat(out, 0, 0.232, 0.0225, 0xffeeb0); k.flat(star(0.042), 0.06, 0.255, -0.008, 0xfff3c4, { deep: 0.016 }); });
    k.rod([0.06, 0.29, 0], [0.075, 0.345, 0], 0.002, C.gold, { seg: 3 }); for (const s of [-1, 1]) k.bead(-0.075 + s * 0.018, 0.225, 0.024, [0.006, 0.009, 0.003], C.ink); k.puff(-0.03, 0.035, 0.03, 0.15, 0.06, 0.09, C.milk, { e: 0.9, seg: 9, rows: 5 }); k.puff(0.055, 0.035, 0.02, 0.1, 0.045, 0.08, C.white, { e: 0.9, seg: 8, rows: 5 });
  };
  M.string_lights = k => {
    const y = x => 0.14 - 0.3 * (1 - (abs(x) % 0.87 / 0.435 - 1) ** 2) * (0.8 + 0.2 * cos(x)), pts = Array.from({ length: 25 }, (_, i) => { const x = -0.87 + i * 0.0725; return [x, y(min(0.8699, abs(x))), 0.03]; });
    k.tube(pts, 0.006, C.cocoa, { along: 36, seg: 4 }); for (const x of [-0.87, 0, 0.87]) k.bead(x, 0.15, 0.022, 0.022, C.gold);
    [C.butter, C.coral, C.mint, C.lilac, C.sky, C.pink, C.butter, C.coral, C.mint, C.sky].forEach((c, i) => { const x = -0.78 + i * 0.1735, at = y(abs(x)); k.disc(x, at - 0.034, 0.03, 0.013, 0.03, C.cocoa, { seg: 7 }); k.glow(() => k.bead(x, at - 0.076, 0.038, [0.038, 0.048, 0.036], new k.THREE.Color(c).lerp(new k.THREE.Color(0xfffbe6), 0.35).getHex())); });
  };
  M.fireplace = k => {
    const r = rng(4), brick = [0xf0a184, 0xe9937a, 0xf6b498, 0xeb9d7c]; k.box(0, 0, 0.02, 1.4, 0.07, 0.46, C.oat, { r: 0.02 }); for (const a of [-1, 1]) k.box(a * 0.5, 0.07, -0.03, 0.3, 0.76, 0.36, C.milk, { r: 0.012 }); k.box(0, 0.76, -0.03, 1.3, 0.3, 0.36, C.milk, { r: 0.012 }); k.box(0, 1.07, 0, 1.42, 0.09, 0.48, C.honey, { r: 0.03, n: 1 });
    k.box(0, 0.07, -0.19, 0.74, 0.72, 0.03, 0x6d4738, { r: 0 }); for (const a of [-1, 1]) k.box(a * 0.36, 0.07, -0.04, 0.02, 0.72, 0.3, 0x855747, { r: 0 }); k.box(0, 0.07, -0.05, 0.7, 0.012, 0.3, 0x6d4738, { r: 0 });
    for (let row = 0; row < 5; row++) for (const a of [-1, 1]) for (let i = 0; i < 2; i++) { const w = (row + i) % 2 ? 0.1 : 0.18, x = a * (0.375 + (i ? (row % 2 ? 0.1 : 0.18) : 0) + w / 2); k.box(x, 0.085 + row * 0.135, 0.152, w - 0.012, 0.12, 0.022, brick[Math.floor(r() * 4)], { r: 0 }); }
    for (let i = 0; i < 7; i++) { const t = (i - 3) * 0.2; k.box(sin(t) * 0.62, 0.755 + (cos(t) - 1) * 0.25, 0.152, 0.105, 0.17, 0.03, i === 3 ? C.butter : brick[i % 4], { r: 0.01, rz: -t }); }
    // Logs and the fire.
    for (const [x, y, z, t] of [[-0.09, 0.12, -0.03, 0.25], [0.1, 0.12, -0.05, -0.2], [0, 0.19, -0.04, 0.04]]) k.at(x, y, z, { ry: t }, () => { k.rod([-0.17, 0, 0], [0.17, 0, 0], 0.045, C.walnut, { seg: 9 }); for (const s of [-1, 1]) k.disc(s * 0.171, -0.002, 0, 0.034, 0.004, C.pale, { rz: PI / 2, seg: 9 }); });
    k.glow(() => { for (const [x, y, z, w, h, c] of [[0, 0.36, -0.05, 0.13, 0.2, 0xff9950], [-0.13, 0.3, -0.03, 0.085, 0.14, 0xffa95a], [0.14, 0.31, -0.04, 0.09, 0.15, 0xffa95a], [0, 0.32, 0.0, 0.085, 0.14, 0xffc95c], [-0.09, 0.26, 0.02, 0.05, 0.08, 0xffdf85], [0.08, 0.27, 0.02, 0.055, 0.09, 0xffdf85], [0, 0.27, 0.04, 0.045, 0.075, 0xfff3c0]]) k.turn([[0, -1], [0.62, -0.7], [0.95, -0.2], [0.7, 0.3], [0.25, 0.72], [0, 1]].map(p => [p[0] * w, p[1] * h]), c, x, y, z, { seg: 9, s: [1, 1, 0.5] }); });
    for (const [x, c, l] of [[-0.45, C.coral, 0.2], [-0.27, C.mint, 0.18], [0.45, C.sky, 0.2]]) { k.box(x, 1.05 - l, 0.232, 0.09, l, 0.035, c, { r: 0.016 }); k.box(x + 0.028, 1.03 - l, 0.24, 0.13, 0.07, 0.04, c, { r: 0.02 }); k.box(x, 1.02, 0.232, 0.105, 0.045, 0.045, C.milk, { r: 0.016 }); }
  };

  // ==================== plants ====================
  const clay = (k, r, h, c, rim = c, x = 0, z = 0) => { k.turn([[0, 0], [r * 0.68, 0], [r * 0.9, h * 0.8], [r, h * 0.8], [r, h], [r * 0.84, h], [r * 0.8, h * 0.86], [0, h * 0.86]], null, x, 0, z, { seg: 18, paint: (a, y) => (y > h * 0.79 && Math.hypot(a, 0) >= 0 ? rim : c) }); k.disc(x, h * 0.85, z, r * 0.83, 0.008, C.cocoa, { seg: 14 }); };
  M.plant_monstera = k => {
    clay(k, 0.2, 0.32, C.milk, C.coral); for (let i = 0; i < 5; i++) k.bead(sin(i * TAU / 5) * 0.163, 0.14, cos(i * TAU / 5) * 0.163, [0.02, 0.02, 0.02], C.coral);
    // A leaf as a heart with bites taken out of its edge.
    const leaf = s => Array.from({ length: 30 }, (_, i) => { const a = -i / 30 * TAU, x = s * sin(a) ** 3, y = s * 0.066 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)), bite = i % 5 === 2 && abs(sin(a)) > 0.35 ? 0.6 : 1; return [x * bite, (y - s * 0.33) * (0.5 + bite / 2)]; });
    [[0.2, 1.12, 0.02, 0.17, 0.5], [1.2, 0.99, 0.12, 0.18, 0.75], [2.5, 0.92, 0.12, 0.17, 0.85], [3.7, 1.0, 0.12, 0.18, 0.7], [4.9, 0.88, 0.13, 0.18, 0.85], [5.9, 0.74, 0.15, 0.17, 1.0], [0.5, 0.8, 0.14, 0.15, 1.0], [3.0, 0.7, 0.14, 0.15, 1.05]].forEach(([a, y, r, s, tip], i) => {
      const x = sin(a) * r, z = cos(a) * r; k.tube([[0, 0.27, 0], [x * 0.4, 0.27 + (y - 0.27) * 0.6, z * 0.4], [x, y, z]], 0.011, C.fern, { along: 5, seg: 4 });
      k.at(x, y, z, { ry: a, rx: -tip }, () => { k.flat(leaf(s), 0, 0, 0, i % 2 ? C.leaf : C.fern, { deep: 0.014 }); k.rod([0, 0, 0.016], [0, -s * 1.25, 0.016], 0.005, C.moss, { seg: 4 }); });
    });
  };
  M.plant_lemon = k => {
    clay(k, 0.19, 0.3, C.terra, 0xeaa27e); k.tube([[0, 0.26, 0], [0.02, 0.5, 0], [-0.015, 0.72, 0], [0, 0.9, 0]], 0.028, C.walnut, { along: 8 }); for (const [x, z] of [[0.13, 0.03], [-0.12, -0.05]]) k.rod([0, 0.7, 0], [x, 0.92, z], 0.015, C.walnut, { seg: 5 });
    for (const [x, y, z, r, c] of [[0, 1.08, 0, 0.25, C.fern], [-0.16, 0.97, 0.06, 0.18, C.leaf], [0.17, 0.99, -0.03, 0.18, C.leaf], [0.05, 0.95, 0.16, 0.16, C.leaf], [-0.02, 0.98, -0.17, 0.17, C.fern], [0.03, 1.26, 0.02, 0.16, C.leaf]]) k.ball(x, y, z, r, r * 0.88, r, c, { seg: 9 });
    const r = rng(6); for (let i = 0; i < 18; i++) { const a = i * 2.4, t = 0.5 + r() * 1.5, x = sin(a) * sin(t) * 0.26, z = cos(a) * sin(t) * 0.26; k.leaf(x, 1.1 + cos(t) * 0.24, z, 0.12, 0.055, a - PI / 2, 0.5 - r(), i % 2 ? C.leaf : C.moss); }
    for (const [a, y] of [[0.3, 0.98], [1.3, 1.12], [2.4, 0.95], [3.6, 1.1], [4.6, 0.96], [5.5, 1.16], [0.9, 1.28]]) { const q = y > 1.2 ? 0.17 : 0.285; k.ball(sin(a) * q, y, cos(a) * q, 0.043, 0.054, 0.043, C.sun, { seg: 8 }); } for (const [a, y] of [[0.8, 1.02], [2.0, 1.1], [5.0, 1.05]]) k.flower(sin(a) * 0.27, y, cos(a) * 0.27, 0.036, C.milk, { ry: a });
  };
  M.plant_snake = k => {
    clay(k, 0.17, 0.26, C.sky, C.blue); for (const x of [-0.045, 0.045]) k.bead(x, 0.13, 0.142, [0.012, 0.018, 0.008], C.ink); for (const x of [-0.085, 0.085]) k.bead(x, 0.098, 0.128, [0.02, 0.013, 0.008], C.coral);
    // Tall blades, striped, yellow along the edge.
    [[0, 0, 0.62, 0], [0.06, 0.03, 0.5, 0.14], [-0.06, 0.03, 0.55, -0.13], [0.03, -0.06, 0.56, 0.08], [-0.04, -0.05, 0.44, -0.2], [0.0, 0.075, 0.36, 0.05], [0.08, -0.03, 0.38, 0.26]].forEach(([x, z, l, t], i) => k.at(x, 0.22, z, { ry: i * 1.15, rz: -t }, () => { k.put(new k.THREE.ConeGeometry(0.05, l, 5, 5), null, 0, l / 2, 0, { s: [1, 1, 0.34], paint: (a, y) => (Math.round((y / l + 0.5) * 5) % 2 ? C.fern : C.moss) }); }));
  };
  M.plant_cactus = k => {
    clay(k, 0.09, 0.13, C.coral, 0xffb39e); k.turn([[0, 0], [0.05, 0.0], [0.068, 0.05], [0.066, 0.12], [0.045, 0.17], [0, 0.185]], C.leaf, 0, 0.105, 0, { seg: 12 }); for (const [a, y, s] of [[-1, 0.2, 1], [1, 0.17, 0.85]]) { k.tube([[a * 0.055, y, 0], [a * 0.095, y + 0.006, 0], [a * 0.1, y + 0.055 * s, 0]], 0.024 * s, C.leaf, { along: 6 }); k.ball(a * 0.1, y + 0.057 * s, 0, 0.024 * s, 0.024 * s, 0.024 * s, C.leaf, { seg: 8 }); }
    for (let i = 0; i < 8; i++) for (const y of [0.16, 0.23]) k.bead(sin(i * PI / 4 + y * 8) * 0.067, y, cos(i * PI / 4 + y * 8) * 0.067, 0.0045, C.milk); k.at(0, 0.305, 0.01, { rx: -1.0 }, () => k.flower(0, 0, 0, 0.05, C.rose)); k.at(-0.1, 0.285, 0, { rx: -1.2 }, () => k.flower(0, 0, 0, 0.024, C.pink));
  };
  M.plant_tulips = k => {
    k.turn([[0, 0], [0.055, 0], [0.08, 0.05], [0.075, 0.11], [0.04, 0.165], [0.05, 0.195], [0.04, 0.195], [0.032, 0.16], [0, 0.15]], C.milk, 0, 0, 0, { seg: 16 }); k.disc(0, 0.062, 0, 0.0815, 0.014, C.sky, { seg: 16, top: 0.081 });
    [[0, 0, 0.42, C.coral], [0.085, 0.03, 0.37, C.butter], [-0.085, 0.02, 0.38, C.pink], [0.03, -0.08, 0.36, C.lilac], [-0.04, 0.085, 0.33, C.rose]].forEach(([x, z, y, c], i) => { k.tube([[x * 0.2, 0.15, z * 0.2], [x * 0.55, y - 0.1, z * 0.55], [x, y - 0.03, z]], 0.006, C.leaf, { along: 5, seg: 4 }); k.turn([[0, -0.032], [0.022, -0.024], [0.03, 0], [0.022, 0.03]], c, x, y, z, { seg: 6, ry: i }); for (let j = 0; j < 3; j++) k.bead(x + sin(j * 2.1 + i) * 0.018, y + 0.022, z + cos(j * 2.1 + i) * 0.018, [0.012, 0.022, 0.012], c); });
    for (const [a, l] of [[0.6, 0.2], [2.7, 0.18], [4.4, 0.21], [5.6, 0.17]]) k.leaf(sin(a) * 0.02, 0.17, cos(a) * 0.02, l, 0.04, a - PI / 2, 1.0, C.leaf);
  };
  M.plant_tray = k => {
    k.box(0, 0, 0, 0.46, 0.025, 0.18, C.honey, { r: 0.01 }); const pot3 = (x, c, eyes) => { k.turn([[0, 0], [0.045, 0], [0.06, 0.07], [0.052, 0.07], [0.045, 0.058], [0, 0.058]], c, x, 0.022, 0, { seg: 12 }); if (eyes) for (const s of [-1, 1]) k.bead(x + s * 0.017, 0.06, 0.053, [0.005, 0.008, 0.004], C.ink); };
    pot3(-0.145, C.pink, 1); pot3(0, C.mint, 1); pot3(0.145, C.butter, 1);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) k.leaf(-0.145, 0.09 + r * 0.012, 0, 0.065 - r * 0.012, 0.03, i / (6 - r) * TAU + r * 0.4, 0.35 + r * 0.38, r % 2 ? C.moss : C.sea); k.ball(0, 0.125, 0, 0.042, 0.045, 0.042, C.leaf, { seg: 9 }); for (let i = 0; i < 9; i++) k.bead(sin(i * 2.4) * 0.036, 0.11 + (i % 4) * 0.013, cos(i * 2.4) * 0.036, 0.004, C.milk); k.flower(0.01, 0.172, 0.01, 0.022, C.rose, { rx: -1.1 });
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5, h = 0.05 + (i % 3) * 0.02; k.puff(0.145 + sin(a) * 0.022, 0.08, cos(a) * 0.022, 0.026, h, 0.026, i % 2 ? C.leaf : C.sea, { e: 0.9, seg: 6, rows: 5 }); k.bead(0.145 + sin(a) * 0.022, 0.08 + h, cos(a) * 0.022, 0.007, C.coral); }
  };
  M.plant_hanging = k => {
    k.box(0, 0.36, 0, 0.12, 0.05, 0.025, C.honey, { r: 0.008 }); k.tube([[0, 0.38, 0.015], [0, 0.415, 0.1], [0, 0.4, 0.17]], 0.011, C.gold, { along: 7 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.rod([0, 0.4, 0.17], [sin(a) * 0.115, 0.13, 0.17 + cos(a) * 0.115], 0.005, C.cream, { seg: 4 }); }
    k.turn([[0, -0.03], [0.06, -0.025], [0.11, 0.03], [0.125, 0.12], [0.115, 0.13], [0.1, 0.1], [0, 0.1]], null, 0, 0, 0.17, { seg: 16, paint: (x, y) => (y > 0.05 && y < 0.125 ? C.butter : C.milk) });
    const r = rng(12); for (let i = 0; i < 7; i++) { const a = -1.7 + i * 0.57, l = 0.22 + ((i * 3) % 5) * 0.055, X = t => sin(a) * (0.1 + 0.085 * t), Y = t => 0.12 + 0.03 * sin(t * PI) - t * t * l * 1.05, Z = t => 0.17 + cos(a) * (0.1 + 0.04 * t); k.tube([0, 0.35, 0.7, 1].map(t => [X(t), Y(t), Z(t)]), 0.005, C.fern, { along: 6, seg: 4 }); for (let j = 1; j <= 5; j++) { const t = j / 5; k.leaf(X(t), Y(t), Z(t), 0.075, 0.055, (j % 2 ? a : a + PI) - PI / 2 + r() * 0.6, -0.35, j % 2 ? C.leaf : C.moss); } }
    for (let i = 0; i < 6; i++) k.leaf(0, 0.12, 0.17, 0.12, 0.06, i * 1.05, 0.7, i % 2 ? C.fern : C.leaf);
  };
})(window.Hall);
