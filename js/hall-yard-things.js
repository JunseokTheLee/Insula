// Models for the yard before one's house in the ateliers' village (kind 'yard'
// of js/hall-atelier-catalog.js; the agreement is in js/hall-yard-plan.js).
// Needs hall-atelier-things.js, whose kit draws them: k is that kit, and every
// model stands on y 0 with its front toward +z, the street. They put themselves
// into Hall.atelierThings.models; Hall.atelierThings.build(THREE, key) makes them.
//
// Ten yards stand in one picture, out in the sun and mostly some way off: so
// each is ONE mesh (nothing of glass, nothing alight), of large plain shapes,
// 900 triangles at most, 1,300 for the parasol and the swing. The stone here is
// warm and light, never grey, and nothing has a letter on it.
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs } = Math, { models: M, C, petals } = H.atelierThings;
  const STONE = [0xd3c2ab, 0xc2ae95, 0xe2d5c2], BARK = 0xa9764f, CUT = 0xf3d2a0, FLAME = 0xff9447, GRASS = [C.leaf, C.fern, C.moss];

  // A round stone, lying.
  const stone = (k, x, y, z, a, b, c, i = 0, o = {}) => k.bead(x, y, z, [a, b, c], STONE[i % 3], o);
  // An open flower looking up its own y, tilted by rx and rz: 21 triangles, for where there are many.
  const bloom = (k, x, y, z, r, c, o = {}) => k.at(x, y, z, o, () => { k.flat(petals(r, 5, 3, 0.34), 0, 0, 0, c, { rx: -PI / 2 }); k.put(new k.THREE.OctahedronGeometry(1, 0), o.eye || C.sun, 0, 0.004, 0, { s: [r * 0.34, r * 0.24, r * 0.34] }); });
  // The sawn end of a log, looking along +z after o.
  const sawn = (k, x, y, z, r, o) => k.at(x, y, z, o, () => { const ring = q => Array.from({ length: 11 }, (_, i) => [cos(i / 11 * TAU) * q, sin(i / 11 * TAU) * q]); k.flat(ring(r), 0, 0, 0, CUT); k.flat(ring(r * 0.56), 0, 0, 0.003, C.honey); k.flat(ring(r * 0.36), 0, 0, 0.006, CUT); });
  const tuft = (k, x, z, s = 1, n = 3) => { for (let i = 0; i < n; i++) k.leaf(x, 0, z, 0.12 * s, 0.045 * s, i / n * TAU + x * 9, 1.05, GRASS[i % 3]); };
  // A small round bird, looking toward +z after o.
  const bird = (k, x, y, z, c, o) => k.at(x, y, z, o, () => {
    k.bead(0, 0.052, 0, [0.056, 0.052, 0.066], c); k.bead(0, 0.112, 0.026, [0.042, 0.04, 0.042], c); k.bead(0, 0.045, 0.03, [0.042, 0.04, 0.044], C.milk);
    for (const s of [-1, 1]) { k.bead(s * 0.022, 0.122, 0.061, [0.0072, 0.0085, 0.005], C.cocoa); k.leaf(s * 0.05, 0.062, 0.02, 0.085, 0.045, PI / 2, -0.1, C.blue); } k.leaf(0, 0.106, 0.06, 0.032, 0.02, -PI / 2, 0, C.sun); k.leaf(0, 0.06, -0.05, 0.08, 0.045, PI / 2, 0.3, C.blue);
  });

  M.parasol_table = k => {
    k.turn([[0, 0], [0.2, 0], [0.21, 0.03], [0.05, 0.07]], C.honey, 0, 0, 0, { seg: 14 }); k.rod([0, 0.03, 0], [0, 2.06, 0], 0.024, C.milk, { seg: 6 });
    // Eight gores of cloth, each of one colour, seen from below as well.
    for (let i = 0; i < 8; i++) k.turn([[0, 2.03], [0.82, 1.7], [0.835, 1.77], [0.45, 1.985], [0, 2.07]], i % 2 ? C.milk : C.coral, 0, 0, 0, { seg: 2, from: i / 8 * TAU, arc: TAU / 8, s: [1, 1, 0.8] });
    k.bead(0, 2.085, 0, 0.034, C.butter);
    k.at(0, 0.06, 0, {}, () => {
    k.turn([[0.04, 0.55], [0.29, 0.565], [0.315, 0.59], [0.295, 0.62], [0, 0.62]], C.cream, 0, 0, 0, { seg: 18 });
    for (const [x, z, c] of [[-0.17, 0.06, C.berry], [0.17, 0.05, C.sun]]) { k.disc(x, 0.62, z, 0.03, 0.095, c, { top: 0.04, seg: 8 }); k.rod([x, 0.66, z], [x * 1.18, 0.8, z + 0.02], 0.0065, C.milk, { seg: 3 }); }
    k.disc(0.03, 0.62, 0.18, 0.082, 0.014, C.mint, { top: 0.09, seg: 10 }); k.box(0.03, 0.632, 0.19, 0.1, 0.05, 0.07, C.pink, { r: 0.014, ry: 0.4 }); k.bead(0.03, 0.695, 0.19, 0.019, C.berry);
    });
    for (const s of [-1, 1]) {
      k.at(s * 0.64, 0, 0, {}, () => { k.turn([[0, 0.35], [0.17, 0.35], [0.195, 0.385], [0.17, 0.42], [0, 0.42]], s < 0 ? C.mint : C.butter, 0, 0, 0, { seg: 14 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.rod([cos(a) * 0.17, 0, sin(a) * 0.17], [cos(a) * 0.1, 0.36, sin(a) * 0.1], 0.022, C.honey, { seg: 5 }); } });
      // At the table, turned a little toward the street.
      k.seat(s * 0.64, 0, s * (PI / 2 + 0.4));
    }
  };
  M.swing_bench = k => {
    for (const s of [-1, 1]) {
      for (const z of [-1, 1]) k.rod([s * 0.82, 0, z * 0.42], [s * 0.82, 1.74, z * 0.03], 0.034, C.honey, { seg: 6 }); k.rod([s * 0.82, 0.42, -0.32], [s * 0.82, 0.42, 0.32], 0.02, C.honey, { seg: 5 });
      for (const z of [-0.19, 0.19]) k.rod([s * 0.755, 1.74, 0], [s * 0.755, 0.36, z], 0.012, C.oat, { seg: 4 });
      k.box(s * 0.73, 0.56, 0, 0.05, 0.035, 0.42, C.oak, { r: 0.012 }); k.rod([s * 0.73, 0.38, 0.17], [s * 0.73, 0.57, 0.17], 0.016, C.oak, { seg: 5 });
      tuft(k, s * 0.76, 0.4, 0.8);
    }
    k.rod([-0.86, 1.74, 0], [0.86, 1.74, 0], 0.034, C.honey, { seg: 6 });
    // The awning: seven stripes with round ends hanging down before and behind.
    for (let i = 0; i < 7; i++) k.sheet(2, 5, (u, v) => { const t = v * 2 - 1, edge = abs(t) > 0.99, z = t * (edge ? 0.45 : 0.72), y = 1.92 - 0.55 * z * z; return [-0.86 + (i + u) * 1.72 / 7, edge ? 1.80 - 0.07 * sin(u * PI) - 0.02 : y, z]; }, i % 2 ? C.milk : C.mint);
    for (const s of [-1, 1]) k.rod([s * 0.8, 1.74, 0], [s * 0.8, 1.9, 0], 0.02, C.honey, { seg: 4 });
    // The seat, which hangs still.
    k.box(0, 0.315, 0, 1.5, 0.05, 0.46, C.oak, { r: 0.018 }); k.puff(0, 0.35, 0.02, 1.4, 0.085, 0.42, C.coral, { e: 0.3, seg: 14, rows: 5 });
    k.at(0, 0.36, -0.225, { rx: -0.1 }, () => { k.box(0, 0.40, 0, 1.5, 0.085, 0.045, C.oak, { r: 0.018 }); for (let i = 0; i < 6; i++) k.box(-0.6 + i * 0.24, 0, 0, 0.11, 0.41, 0.026, i % 2 ? C.oak : C.pale, { r: 0 }); k.heart(0, 0.443, 0.024, 0.026, C.coral, { n: 10, deep: 0.01 }); });
    for (const x of [-0.36, 0.36]) k.seat(x, 0.075);
  };
  M.bench_log = k => {
    // Half a tree with its bark on, the cut side up, on two short logs.
    const half = q => Array.from({ length: 11 }, (_, i) => [cos(PI + i / 10 * PI) * q, sin(PI + i / 10 * PI) * q * 0.92]), W = 0.66;
    k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(half(0.2).map(p => new k.THREE.Vector2(...p))), { depth: W * 2, bevelEnabled: false }).rotateY(PI / 2), BARK, -W, 0.402, 0);
    k.box(0, 0.385, 0, W * 2 + 0.02, 0.035, 0.42, CUT, { r: 0.012 }); for (const [x, z, l] of [[-0.2, 0.09, 0.7], [0.24, -0.02, 0.6], [-0.1, -0.12, 0.8]]) k.box(x, 0.4195, z, l, 0.002, 0.012, C.honey, { r: 0 });
    for (const s of [-1, 1]) {
      k.at(s * (W + 0.003), 0.39, 0, { ry: s * PI / 2 }, () => { k.flat(half(0.18), 0, 0, 0, CUT); k.flat(half(0.115), 0, 0, 0.003, C.honey); k.flat(half(0.08), 0, 0, 0.006, CUT); });
      k.rod([s * 0.42, 0.1, -0.18], [s * 0.42, 0.1, 0.18], 0.1, C.walnut, { seg: 10 }); sawn(k, s * 0.42, 0.1, 0.183, 0.086, {}); sawn(k, s * 0.42, 0.1, -0.183, 0.086, { ry: PI });
      k.seat(s * 0.36, 0.05);
    }
    // Somebody small has moved in below.
    for (const [x, z, h, c] of [[0.13, 0.13, 0.13, C.coral], [0.03, 0.15, 0.085, C.butter]]) { k.disc(x, 0, z, 0.024, h * 0.8, C.milk, { top: 0.017, seg: 6 }); k.turn([[0.012, h * 0.72], [0.062 * h / 0.13, h * 0.7], [0.05 * h / 0.13, h * 0.98], [0, h * 1.12]], c, x, 0, z, { seg: 10 }); }
    k.leaf(-0.6, 0.41, -0.12, 0.1, 0.05, 2.4, 0.7, C.leaf); k.leaf(-0.6, 0.41, -0.12, 0.09, 0.045, 0.6, 0.9, C.moss); tuft(k, -0.18, 0.14);
  };
  M.jangdok = k => {
    // The jars for soy sauce and bean paste, on their ledge in the sun.
    k.box(0, 0, 0, 1.06, 0.13, 0.76, STONE[1], { r: 0.045 }); for (const [x, z, a, i] of [[-0.4, 0.37, 0.14, 0], [-0.13, 0.385, 0.13, 2], [0.14, 0.375, 0.14, 0], [0.42, 0.36, 0.12, 2]]) stone(k, x, 0.06, z, a, 0.068, 0.05, i);
    const jar = (x, z, r, h, c, lid, seg) => {
      const large = r > 0.15, top = [[r * 0.84, h], [r * 0.5, h * 1.13], [0, h * 1.15]]; if (large) top.unshift([r * 0.8, h * 0.93]);
      k.turn([[r * 0.55, 0], [r * 0.88, h * 0.32], [r, h * 0.6], [r * 0.9, h * 0.84], [r * 0.66, h]], c, x, 0.125, z, { seg }); k.turn(top, lid, x, 0.125, z, { seg });
      if (large) { k.disc(x, 0.125 + h * 1.13, z, r * 0.17, h * 0.07, lid, { seg: 6 }); k.turn([[r * 1.004, h * 0.52], [r * 1.012, h * 0.6], [r * 0.99, h * 0.66]], 0xd08f63, x, 0.125, z, { seg }); }
    };
    jar(-0.3, -0.12, 0.215, 0.44, 0x9c5f41, 0xb87650, 11); jar(0.17, -0.15, 0.185, 0.36, 0xb06c49, 0x9c5f41, 11); jar(-0.02, 0.18, 0.13, 0.2, 0xb87650, 0x9c5f41, 9); jar(0.36, 0.13, 0.14, 0.24, 0x9c5f41, 0xc08258, 9);
    // A rope with red peppers about the largest: it keeps harm away.
    for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; k.leaf(-0.3 + sin(a) * 0.222, 0.46, -0.12 + cos(a) * 0.222, 0.085, 0.035, a - PI / 2, -1.35, i % 2 ? C.fern : C.berry); }
  };
  M.pond_small = k => {
    const a = 0.53, b = 0.43, line = (n, q) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * a * q, sin(i / n * TAU) * b * q]);
    k.flat(line(18, 1.03), 0, 0.055, 0, C.blue, { rx: -PI / 2 }); k.flat(line(16, 0.84), 0.01, 0.061, 0.01, C.sky, { rx: -PI / 2 }); for (const [x, z, w] of [[-0.12, 0.2, 0.09], [0.2, -0.17, 0.07]]) k.flat([[-w, 0], [0, -0.008], [w, 0], [0, 0.008]], x, 0.066, z, C.milk, { rx: -PI / 2 });
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + 0.1, q = [0.16, 0.13, 0.145][i % 3]; stone(k, cos(t) * a * 1.04, 0.045, sin(t) * b * 1.06, q, 0.085 + (i % 4) * 0.014, 0.095, i, { ry: -t + PI / 2 }); }
    // Leaves with a notch, one of them in flower, one of them taken.
    for (const [x, z, r, t] of [[0.2, 0.14, 0.12, 0.5], [-0.25, -0.02, 0.105, 2.6], [0.02, -0.2, 0.09, 4]]) k.flat([[0, 0], ...Array.from({ length: 9 }, (_, i) => { const u = 0.3 + i / 8 * (TAU - 0.6); return [cos(u) * r, sin(u) * r]; })], x, 0.075, z, C.leaf, { rx: -PI / 2, rz: t });
    for (let i = 0; i < 6; i++) k.leaf(0.21, 0.08, 0.15, 0.095, 0.052, i / 6 * TAU, 0.55, i % 2 ? C.pink : C.blush); k.bead(0.21, 0.105, 0.15, [0.025, 0.02, 0.025], C.sun);
    k.at(-0.25, 0.075, -0.02, { ry: 0.35 }, () => { k.bead(0, 0.042, 0, [0.062, 0.046, 0.06], C.moss); k.bead(0, 0.078, 0.022, [0.05, 0.036, 0.042], C.moss); for (const s of [-1, 1]) { k.bead(s * 0.03, 0.112, 0.03, 0.0175, C.milk); k.bead(s * 0.031, 0.114, 0.045, [0.009, 0.0105, 0.006], C.cocoa); k.leaf(s * 0.03, 0.016, 0.02, 0.07, 0.035, -PI / 2 - s * 0.7, 0, C.moss); } });
    k.bead(0.0, 0.06, 0.02, [0.075, 0.022, 0.032], FLAME, { ry: 0.6 }); k.leaf(-0.055, 0.064, 0.055, 0.07, 0.06, PI + 0.6, 0, C.coral);
    // Reeds behind it.
    for (const [x, h, t] of [[0.36, 0.2, 0.2], [0.43, 0.15, -0.3]]) { k.rod([x, 0.05, -0.26], [x + t * 0.05, h + 0.02, -0.27], 0.007, C.fern, { seg: 3 }); k.disc(x + t * 0.05, h, -0.27, 0.018, 0.075, C.walnut, { seg: 6 }); } for (const t of [0.4, 1.7, 2.9]) k.leaf(0.4, 0.05, -0.27, 0.2, 0.045, t, 1.15, C.fern);
  };
  M.bird_table = k => {
    k.rod([0, 0, 0], [0, 0.72, 0], 0.036, C.honey, { seg: 7 }); for (let i = 0; i < 4; i++) k.at(0, 0, 0, { ry: i * PI / 2 + PI / 4 }, () => k.rod([0.17, 0.012, 0], [0.02, 0.16, 0], 0.02, C.honey, { seg: 5 }));
    k.box(0, 0.7, 0, 0.44, 0.035, 0.44, C.oak, { r: 0.014 }); for (const s of [-1, 1]) { k.box(0, 0.735, s * 0.205, 0.44, 0.035, 0.024, C.cream, { r: 0 }); k.box(s * 0.205, 0.735, 0, 0.024, 0.035, 0.4, C.cream, { r: 0 }); for (const t of [-1, 1]) k.rod([s * 0.175, 0.73, t * 0.15], [s * 0.175, 1.07, t * 0.15], 0.014, C.cream, { seg: 5 }); }
    // The roof, its gable toward the street.
    for (const s of [-1, 1]) { k.at(s * 0.123, 1.115, 0, { rz: -s * 0.62 }, () => { k.box(0, -0.018, 0, 0.32, 0.036, 0.46, C.coral, { r: 0.014 }); for (const z of [-0.12, 0.12]) k.box(0, 0.017, z, 0.3, 0.006, 0.05, C.rose, { r: 0 }); }); k.flat([[-0.165, 0], [0.165, 0], [0, 0.118]], 0, 1.055, s > 0 ? 0.17 : -0.17, C.cream, { ry: s > 0 ? 0 : PI }); }
    k.heart(0, 1.095, 0.171, 0.028, C.coral, { n: 10, deep: 0.008 });
    for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 0.035 + i * 0.011; k.leaf(0.02 + cos(t) * r, 0.742, 0.02 + sin(t) * r, 0.028, 0.02, t, 0, i % 3 ? C.sun : C.walnut); }
    bird(k, -0.09, 0.735, 0.06, C.sky, { ry: 0.35 }); bird(k, 0.1, 1.165, 0.0, C.butter, { ry: -0.4, rz: 0 });
  };
  M.pinwheel = k => {
    const wheel = (x, y, z, R, dye, turn) => k.at(x, y, z, { rz: turn }, () => {
      // Four sails, each folded over: open on one side, where the wind goes in.
      for (let i = 0; i < 4; i++) k.at(0, 0, 0, { rz: i * PI / 2 }, () => k.sheet(2, 4, (u, v) => { const t = v * 1.3, r = R * u * (1 - 0.3 * v * v); return [cos(t) * r, sin(t) * r, 0.32 * R * sin(v * PI * 0.92) * u ** 0.8]; }, dye[i % dye.length]));
      k.bead(0, 0, R * 0.12, [R * 0.15, R * 0.15, R * 0.12], C.milk);
    });
    k.rod([-0.06, 0, 0], [-0.06, 0.84, 0], 0.015, C.milk, { seg: 6 }); wheel(-0.06, 0.81, 0.02, 0.21, [C.coral, C.butter, C.sea, C.sky], 0.25);
    k.rod([0.13, 0, 0.02], [0.13, 0.46, 0.02], 0.012, C.milk, { seg: 6 }); wheel(0.13, 0.45, 0.035, 0.135, [C.pink, C.lilac], 0.8);
    k.at(-0.06, 0.52, 0.018, {}, () => { for (const s of [-1, 1]) { k.leaf(0, 0, 0, 0.1, 0.055, s > 0 ? 0 : PI, 0.25, C.coral); k.leaf(0, 0, 0, 0.1, 0.03, s > 0 ? 0 : PI, -1.1, C.coral); } k.bead(0, 0, 0.008, 0.017, C.rose); });
    tuft(k, -0.06, 0.03, 1.15, 5); tuft(k, 0.13, 0.05, 0.9, 4);
  };
  M.mailbox = k => {
    k.box(0, 0, 0, 0.075, 0.74, 0.075, C.honey, { r: 0.014 }); k.box(0, 0.665, 0, 0.26, 0.045, 0.3, C.honey, { r: 0.014 });
    const arch = q => [[-q, -0.13], [q, -0.13], ...Array.from({ length: 11 }, (_, i) => [cos(i / 10 * PI) * q, 0.05 + sin(i / 10 * PI) * q])];
    // A round-backed box, its door toward the street, and a letter that would not quite go in.
    k.at(0, 0.84, 0, {}, () => {
      k.flat(arch(0.155), 0, 0, -0.18, C.coral, { deep: 0.35 }); k.flat(arch(0.17), 0, 0, 0.165, C.rose, { deep: 0.022 }); k.flat(arch(0.13), 0, 0.004, 0.188, C.blush);
      k.heart(0, 0.085, 0.188, 0.048, C.coral, { n: 12, deep: 0.012 }); k.bead(0, 0.0, 0.196, [0.022, 0.016, 0.012], C.gold);
      k.at(0.0, -0.075, 0.19, { rx: -0.35 }, () => { k.box(0, -0.055, 0, 0.17, 0.11, 0.012, C.milk, { r: 0 }); k.flat([[-0.082, 0.05], [0, -0.012], [0.082, 0.05]], 0, 0, 0.0075, C.butter); k.heart(0, 0.006, 0.008, 0.015, C.berry, { n: 8, deep: 0.004 }); });
      k.box(0.168, 0.0, 0.03, 0.014, 0.17, 0.026, C.sun, { r: 0 }); k.box(0.168, 0.11, -0.005, 0.014, 0.065, 0.095, C.sun, { r: 0 });
    });
    bird(k, -0.02, 1.052, -0.04, C.sky, { ry: 0.5 });
    k.tube([[0.045, 0, 0.04], [0.02, 0.18, 0.055], [-0.03, 0.34, 0.05], [0.015, 0.5, 0.052], [0.05, 0.6, 0.04]], 0.008, C.fern, { along: 9, seg: 3 });
    for (const [x, y, t, c] of [[0.02, 0.18, 0.4, C.butter], [-0.03, 0.34, 2.8, C.pink], [0.02, 0.5, 0.2, C.milk]]) { bloom(k, x, y, 0.068, 0.045, c, { rx: 1.35 }); k.leaf(x, y - 0.06, 0.055, 0.09, 0.05, t, 0.3, C.leaf); k.leaf(x, y + 0.04, 0.055, 0.08, 0.045, t + 2.6, 0.2, C.fern); }
    tuft(k, -0.06, 0.05, 1, 4);
  };
  M.cat_hut = k => {
    // A round cottage with ears.
    k.disc(0, 0, 0, 0.39, 0.04, C.honey, { top: 0.385, seg: 18 }); k.turn([[0.32, 0.03], [0.335, 0.2], [0.32, 0.36]], C.cream, 0, 0, 0, { seg: 18 });
    k.turn([[0.3, 0.335], [0.4, 0.315], [0.41, 0.35], [0.34, 0.5], [0.2, 0.625], [0, 0.67]], C.coral, 0, 0, 0, { seg: 18 });
    k.turn([[0.394, 0.312], [0.424, 0.325], [0.41, 0.36]], C.milk, 0, 0, 0, { seg: 18 });
    for (const s of [-1, 1]) k.at(s * 0.2, 0.575, 0.04, { rz: -s * 0.42 }, () => { k.flat([[-0.1, -0.03], [0.1, -0.03], [0.03, 0.155], [0, 0.175], [-0.03, 0.155]], 0, 0, -0.025, C.coral, { deep: 0.05 }); k.flat([[-0.055, 0], [0.055, 0], [0, 0.115]], 0, 0, 0.0265, C.blush); });
    // The door: a round frame, the dark behind it, a cushion.
    k.at(0, 0.205, 0.306, {}, () => { k.ring(0, 0, 0.03, 0.165, 0.026, C.honey, { rx: PI / 2, seg: 18, tube: 5 }); k.flat(Array.from({ length: 16 }, (_, i) => [cos(i / 16 * TAU) * 0.16, sin(i / 16 * TAU) * 0.16]), 0, 0, 0.034, C.walnut); });
    k.puff(0, 0.045, 0.31, 0.24, 0.055, 0.11, C.sky, { e: 0.6, seg: 10, rows: 5 }); k.at(0, 0.45, 0.368, { rx: -0.48 }, () => { k.bead(0, -0.012, 0, [0.042, 0.032, 0.014], C.milk); for (const [x, y] of [[-0.052, 0.022], [-0.019, 0.046], [0.019, 0.046], [0.052, 0.022]]) k.leaf(x - 0.016, y, 0.006, 0.032, 0.03, 0, 0, C.milk); });
    k.turn([[0.07, 0], [0.085, 0.045], [0.066, 0.045], [0, 0.03]], C.sea, 0.29, 0.0, 0.3, { seg: 10 }); k.bead(0.29, 0.042, 0.3, [0.058, 0.016, 0.058], C.walnut);
  };
  M.garden_lamp = k => {
    // A bellflower that has grown taller than the others, with a light in it.
    k.turn([[0.15, 0], [0.14, 0.05], [0, 0.08]], STONE[0], 0, 0, 0, { seg: 12 });
    k.tube([[0, 0.05, -0.05], [0, 0.55, -0.075], [0, 0.98, -0.055], [0, 1.15, 0.0], [0, 1.13, 0.065], [0, 1.05, 0.08]], 0.021, C.fern, { along: 14, seg: 6 });
    k.turn([[0.05, 1.08], [0.085, 1.0], [0.1, 0.9], [0.16, 0.8], [0.172, 0.785], [0.15, 0.8], [0.09, 0.9], [0, 1.02]].reverse(), C.butter, 0, 0, 0.08, { seg: 12 });
    for (let i = 0; i < 6; i++) k.at(0, 0, 0.08, { ry: i / 6 * TAU }, () => { k.at(0, 0.792, 0.158, { rx: 0.62 }, () => k.sheet(2, 1, (u, v) => [(u - 0.5) * 0.15 * (1 - v * 0.9), -v * 0.055 * (0.4 + sin(u * PI)), 0], C.butter)); k.leaf(0, 1.075, 0.025, 0.085, 0.04, -PI / 2, -1.0, C.leaf); });
    k.ball(0, 0.758, 0.08, 0.078, 0.082, 0.078, 0xfffbe6, { seg: 10 });
    for (const [y, t, l] of [[0.1, 0.5, 0.3], [0.1, 2.7, 0.27], [0.13, 4.6, 0.2]]) k.leaf(0, y, -0.055, l, l * 0.38, t, 0.95, t > 4 ? C.leaf : C.fern); k.leaf(0, 0.6, -0.075, 0.15, 0.06, 0.4, 0.7, C.leaf); tuft(k, 0.09, 0.07, 0.7);
  };
  M.campfire = k => {
    k.flat(Array.from({ length: 14 }, (_, i) => [cos(i / 14 * TAU) * 0.35, sin(i / 14 * TAU) * 0.35]), 0, 0.02, 0, 0xc79a72, { rx: -PI / 2 });
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + 0.2; stone(k, cos(t) * 0.37, 0.05, sin(t) * 0.37, 0.115 + (i % 2) * 0.015, 0.078 + (i % 3) * 0.012, 0.08, i, { ry: -t + PI / 2 }); }
    for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + 0.75, x = cos(t), z = sin(t); k.rod([x * 0.27, 0.05, z * 0.27], [-x * 0.05, 0.23, -z * 0.05], 0.042, i % 2 ? BARK : C.walnut, { seg: 7 }); k.at(x * 0.27, 0.05, z * 0.27, { ry: PI / 2 - t, rx: 0.5 }, () => k.flat(Array.from({ length: 7 }, (_, j) => [cos(j / 7 * TAU) * 0.035, sin(j / 7 * TAU) * 0.035]), 0, 0, 0.004, CUT)); }
    // Tongues of fire, plump as drops, leaning this way and that.
    const tongue = (x, z, r, h, c, rx, rz) => k.turn([[r * 0.7, 0], [r, h * 0.26], [r * 0.62, h * 0.62], [r * 0.2, h * 0.86], [0, h]], c, x, 0.09, z, { seg: 8, rx, rz });
    tongue(0, -0.02, 0.135, 0.45, FLAME, 0, 0.06); tongue(-0.105, 0.035, 0.085, 0.29, C.coral, 0.08, 0.24); tongue(0.105, 0.02, 0.09, 0.32, C.coral, 0.05, -0.22); tongue(0.01, 0.095, 0.085, 0.25, C.sun, 0.12, -0.05); tongue(0.0, -0.12, 0.08, 0.26, C.sun, -0.15, 0.05);
    // Two marshmallows, nearly done.
    k.rod([0.43, 0.1, 0.2], [0.17, 0.35, 0.1], 0.008, C.honey, { seg: 4 }); for (const [t, c] of [[0.93, C.milk], [0.78, C.blush]]) k.bead(0.43 - 0.26 * t, 0.1 + 0.25 * t, 0.2 - 0.1 * t, [0.03, 0.026, 0.03], c);
  };
  M.picnic_mat = k => {
    // Gingham: the darker squares are where two stripes cross. All of it so low that one walks over it.
    const T = k.THREE, W = 1.4, D = 1.08, n = 11, m = 9, pos = [], index = [], dye = [], tone = [0xfff6e8, 0xffbfae, C.coral];
    k.box(0, 0, 0, W + 0.02, 0.01, D + 0.02, C.rose, { r: 0 });
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = pos.length / 3; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { pos.push(-W / 2 + (i + a) / n * W, 0.021, -D / 2 + (j + b) / m * D); dye.push(tone[(i % 2 ? 0 : 1) + (j % 2 ? 0 : 1)]); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); let c = 0; k.put(g, null, 0, 0, 0, { paint: () => dye[c++] });
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) k.box(s * (W / 2 + 0.028), 0, (i - 5.5) * 0.088, 0.04, 0.012, 0.03, C.milk, { r: 0 });
    // Cookies on a plate, a book left open, a flower.
    k.disc(-0.42, 0.02, -0.26, 0.13, 0.016, C.milk, { top: 0.15, seg: 14 }); for (const [x, z] of [[-0.47, -0.29], [-0.37, -0.28], [-0.42, -0.2]]) { k.disc(x, 0.036, z, 0.046, 0.016, C.honey, { seg: 8 }); k.leaf(x - 0.01, 0.055, z + 0.01, 0.03, 0.02, x * 50, 0, C.cocoa); }
    k.at(0.36, 0.021, 0.16, { ry: -0.35 }, () => { k.box(0, 0, 0, 0.36, 0.012, 0.25, C.sea, { r: 0 }); for (const s of [-1, 1]) { k.box(s * 0.083, 0.012, 0, 0.158, 0.018, 0.225, C.milk, { r: 0.006 }); } k.heart(0.083, 0.031, 0.0, 0.036, C.pink, { rx: -PI / 2, n: 10, deep: 0.002 }); for (let i = 0; i < 4; i++) k.box(-0.083, 0.0305, -0.066 + i * 0.044, 0.105, 0.001, 0.01, C.sky, { r: 0 }); });
    bloom(k, 0.17, 0.03, -0.3, 0.05, C.butter, { eye: FLAME }); k.leaf(0.2, 0.026, -0.28, 0.1, 0.03, -0.6, 0, C.leaf);
  };
  M.flower_cart = k => {
    // Two wheels, a tray, a hill of flowers. The handles look away from the street.
    for (const s of [-1, 1]) {
      k.at(s * 0.275, 0.235, 0.1, { rz: PI / 2 }, () => { k.ring(0, 0, 0, 0.205, 0.025, C.milk, { seg: 15, tube: 3 }); for (let i = 0; i < 3; i++) k.box(0, -0.011, 0, 0.4, 0.022, 0.026, C.oat, { r: 0, ry: i * PI / 3 }); k.disc(0, -0.026, 0, 0.042, 0.052, C.coral, { seg: 6 }); });
      k.rod([s * 0.2, 0.34, -0.2], [s * 0.2, 0.5, -0.56], 0.018, C.honey, { seg: 5 }); k.rod([s * 0.2, 0.3, -0.25], [s * 0.2, 0, -0.29], 0.018, C.honey, { seg: 5 });
    }
    k.rod([-0.21, 0.5, -0.555], [0.21, 0.5, -0.555], 0.02, C.coral, { seg: 6 });
    k.box(0, 0.27, 0.08, 0.46, 0.2, 0.72, C.sky, { r: 0 }); k.box(0, 0.45, 0.08, 0.5, 0.035, 0.76, C.milk, { r: 0.014 }); k.heart(0, 0.365, 0.44, 0.045, C.milk, { n: 10, deep: 0.01 });
    k.puff(0, 0.36, 0.08, 0.4, 0.27, 0.66, C.leaf, { e: 1, seg: 10, rows: 5 });
    const dye = [C.coral, C.butter, C.milk, C.pink, C.lilac]; let n = 0;
    for (const [a, count] of [[0.3, 4], [1.0, 11]]) for (let i = 0; i < count; i++) { const t = (i + a) / count * TAU, s = sin(a) * 1.12; bloom(k, cos(t) * 0.2 * s, 0.505 + cos(a) * 0.165 + (n % 3) * 0.008, 0.08 + sin(t) * 0.33 * s, 0.098, dye[n * 2 % 5], { ry: PI / 2 - t, rx: a * 0.85, eye: dye[n++ * 2 % 5] === C.butter ? FLAME : C.sun }); }
  };
  M.clothesline = k => {
    const Y = 1.36, sag = x => Y - 0.07 * (1 - (x / 0.78) ** 2);
    for (const s of [-1, 1]) { k.rod([s * 0.79, 0, 0], [s * 0.79, 1.46, 0], 0.03, C.honey, { seg: 7 }); k.rod([s * 0.79, 1.39, -0.17], [s * 0.79, 1.39, 0.17], 0.02, C.honey, { seg: 5 }); k.bead(s * 0.79, 1.475, 0, 0.038, C.coral); tuft(k, s * 0.79, 0.05, 0.9); }
    k.tube(Array.from({ length: 7 }, (_, i) => { const x = -0.78 + i * 0.26; return [x, sag(x), 0]; }), 0.007, C.milk, { along: 8, seg: 3 });
    const peg = (x, c = C.butter) => k.box(x, sag(x) - 0.03, 0.004, 0.02, 0.06, 0.03, c, { r: 0 });
    // A striped towel, a shirt with a heart, socks, a baby's trousers. The wind is in the towel.
    const hem = sag(-0.54), dye = [C.mint, C.milk]; for (let i = 0; i < 5; i++) k.sheet(2, 1, (u, v) => { const y = (i + v) / 5; return [-0.73 + u * 0.36, hem - 0.01 - y * 0.62, 0.03 * sin(u * 4 + 0.6) * y + 0.05 * y * y]; }, dye[i % 2]); peg(-0.7); peg(-0.4);
    const cloth = (pts, x, y, c, deep = 0.026) => k.flat(pts, x, y, -deep / 2, c, { deep }), both = p => [...p, ...p.slice().reverse().map(([x, y]) => [-x, y])];
    cloth(both([[0.05, 0], [0.09, 0.015], [0.21, -0.09], [0.155, -0.165], [0.115, -0.13], [0.125, -0.4]]).reverse(), -0.1, sag(-0.1), C.coral); k.heart(-0.1, sag(-0.1) - 0.2, 0.0135, 0.05, C.milk, { n: 10, deep: 0.006 }); k.heart(-0.1, sag(-0.1) - 0.2, -0.0135, 0.05, C.milk, { n: 10, deep: 0.006, ry: PI }); peg(-0.19); peg(-0.01);
    for (const [x, c] of [[0.2, C.butter], [0.31, C.butter]]) { cloth([[-0.035, 0], [-0.035, -0.13], [-0.045, -0.17], [-0.03, -0.205], [0.055, -0.2], [0.075, -0.17], [0.035, -0.12], [0.035, 0]], x, sag(x), c); k.box(x, sag(x) - 0.052, 0, 0.074, 0.03, 0.032, C.coral, { r: 0 }); peg(x, C.sky); }
    cloth([[-0.12, 0], [-0.135, -0.32], [-0.03, -0.32], [0, -0.15], [0.03, -0.32], [0.135, -0.32], [0.12, 0]], 0.55, sag(0.55), C.blue); for (const s of [-1, 1]) { k.box(0.55 + s * 0.083, sag(0.55) - 0.32, 0, 0.108, 0.035, 0.034, C.milk, { r: 0 }); peg(0.55 + s * 0.1); }
    // What is still to be hung up.
    k.disc(0.42, 0, 0.02, 0.13, 0.15, C.pale, { top: 0.16, seg: 12 }); k.ring(0.42, 0.15, 0.02, 0.158, 0.014, C.honey, { seg: 12, tube: 3 }); k.bead(0.38, 0.165, 0.01, [0.09, 0.05, 0.08], C.pink); k.bead(0.48, 0.165, 0.045, [0.075, 0.045, 0.07], C.milk);
  };
  M.stone_cat = k => {
    // A cat of stone that has seen the stone grandfathers: the same hat, the same hands before its belly.
    const L = STONE[2], INK = 0x7a6250;
    k.turn([[0, 0], [0.16, 0], [0.172, 0.03], [0.165, 0.13], [0.125, 0.25], [0.08, 0.3]], STONE[0], 0, 0, 0, { seg: 13 }); k.ball(0, 0.365, 0, 0.145, 0.12, 0.125, STONE[0], { seg: 11 });
    k.turn([[0.12, 0.445], [0.162, 0.44], [0.158, 0.463], [0.1, 0.475], [0.086, 0.54], [0, 0.57]], STONE[1], 0, 0, -0.005, { seg: 12 });
    for (const s of [-1, 1]) {
      k.at(s * 0.118, 0.43, 0.01, { rz: -s * 0.55 }, () => { k.flat([[-0.05, -0.02], [0.05, -0.02], [0.012, 0.085], [-0.012, 0.085]], 0, 0, -0.02, STONE[0], { deep: 0.04 }); k.flat([[-0.025, 0], [0.025, 0], [0, 0.055]], 0, 0, 0.0215, 0xf3bfae); });
      // Shut eyes: two small arcs. Cheeks, whiskers.
      k.tube([[s * 0.085, 0.368, 0.103], [s * 0.062, 0.382, 0.116], [s * 0.037, 0.37, 0.123]], 0.0055, INK, { along: 4, seg: 3 }); k.leaf(s * 0.094 - 0.022, 0.335, 0.093, 0.044, 0.03, 0, 0, 0xf3bfae); for (const y of [0.33, 0.348]) k.rod([s * 0.115, y, 0.075], [s * 0.18, y + (y - 0.336) * 1.6, 0.066], 0.0035, INK, { seg: 3, open: true });
      k.bead(s * 0.02, 0.325, 0.118, [0.026, 0.02, 0.017], L); k.bead(s * 0.08, 0.025, 0.135, [0.055, 0.032, 0.058], L);
    }
    k.bead(0, 0.345, 0.132, [0.0125, 0.009, 0.008], 0xe5907f); k.bead(-0.05, 0.195, 0.128, [0.068, 0.032, 0.04], L, { rz: -0.2 }); k.bead(0.055, 0.14, 0.142, [0.068, 0.032, 0.04], L, { rz: 0.2 });
    k.tube([[0.1, 0.03, -0.11], [0.175, 0.035, -0.04], [0.19, 0.045, 0.05], [0.115, 0.045, 0.125]], 0.026, STONE[1], { along: 6, seg: 5 });
    // Moss, a flower in the hat, a tangerine for luck.
    k.bead(-0.115, 0.012, -0.1, [0.08, 0.03, 0.07], C.moss); bloom(k, 0.075, 0.505, 0.075, 0.042, C.milk, { rx: 1.1, ry: 0.6 }); k.bead(-0.15, 0.036, 0.13, [0.04, 0.036, 0.04], 0xffa552); k.leaf(-0.15, 0.07, 0.13, 0.045, 0.025, 0.7, 0.3, C.fern);
  };

  // ---- made for the village's common ground (js/hall-commons-plan.js), and good for a yard as well ----
  const IRON = C.sea, GLOW = 0xfffbe6;
  // A street lamp as tall as a door: a globe on a painted post, and somebody small on its crossbar.
  M.lamp_globe = k => {
    k.turn([[0.17, 0], [0.165, 0.045], [0.1, 0.075], [0.062, 0.17], [0.036, 0.24]], IRON, 0, 0, 0, { seg: 12 }); k.rod([0, 0.2, 0], [0, 1.46, 0], 0.03, IRON, { seg: 8 });
    for (const y of [0.3, 1.2]) k.ring(0, y, 0, 0.034, 0.014, C.butter, { seg: 9, tube: 4 }); k.heart(0, 0.72, 0.028, 0.045, C.coral, { n: 12, deep: 0.018 });
    k.rod([-0.2, 1.3, 0], [0.2, 1.3, 0], 0.016, IRON, { seg: 6 }); for (const s of [-1, 1]) k.bead(s * 0.205, 1.3, 0, 0.026, C.butter);
    k.turn([[0.03, 1.42], [0.095, 1.475], [0.105, 1.51], [0.07, 1.525]], IRON, 0, 0, 0, { seg: 12 }); k.ball(0, 1.64, 0, 0.142, 0.142, 0.142, GLOW, { seg: 14 });
    k.turn([[0.1, 1.735], [0.062, 1.785], [0, 1.8]], IRON, 0, 0, 0, { seg: 12 }); k.bead(0, 1.82, 0, 0.026, C.coral);
    bird(k, 0.12, 1.314, 0, C.butter, { ry: 0.35 }); tuft(k, -0.12, 0.1, 0.8); tuft(k, 0.14, 0.06, 0.65);
  };
  // Two round lanterns on one wooden post, a little roof over each.
  M.lamp_twin = k => {
    k.turn([[0.16, 0], [0.15, 0.05], [0, 0.08]], STONE[0], 0, 0, 0, { seg: 12 }); k.rod([0, 0.05, 0], [0, 1.68, 0], 0.036, C.honey, { seg: 8 }); k.bead(0, 1.71, 0, 0.046, C.coral);
    k.rod([-0.25, 1.52, 0], [0.25, 1.52, 0], 0.022, C.honey, { seg: 6 }); for (const s of [-1, 1]) {
      k.rod([s * 0.15, 1.52, 0], [s * 0.02, 1.36, 0], 0.014, C.honey, { seg: 5 }); k.bead(s * 0.25, 1.52, 0, 0.03, C.butter); k.rod([s * 0.185, 1.52, 0], [s * 0.185, 1.4, 0], 0.008, C.walnut, { seg: 4 });
      const c = s < 0 ? C.coral : C.butter; k.turn([[0, 1.42], [0.1, 1.372], [0.106, 1.355], [0.06, 1.35]].reverse(), c, s * 0.185, 0, 0, { seg: 12 }); k.ball(s * 0.185, 1.262, 0, 0.086, 0.1, 0.086, GLOW, { seg: 12 }); k.ring(s * 0.185, 1.262, 0, 0.086, 0.007, c, { seg: 14, tube: 3 }); k.disc(s * 0.185, 1.148, 0, 0.045, 0.024, c, { seg: 10 }); k.bead(s * 0.185, 1.13, 0, 0.016, c);
    }
    // Ivy that has got half way up.
    k.tube([[0.045, 0.04, 0.03], [0.0, 0.2, 0.045], [-0.045, 0.36, 0.01], [0.0, 0.52, -0.045], [0.045, 0.68, 0.0], [0.01, 0.82, 0.042]], 0.008, C.fern, { along: 11, seg: 3 }); for (const [x, y, z, t] of [[0.0, 0.2, 0.05, 0.5], [-0.05, 0.36, 0.01, 2.6], [0.05, 0.68, 0.01, 0.1], [0.01, 0.82, 0.05, 3.6], [0.04, 0.09, 0.05, 5]]) k.leaf(x, y, z, 0.1, 0.06, t, 0.35, C.leaf); bloom(k, 0.01, 0.8, 0.062, 0.045, C.pink, { rx: 1.35 });
    tuft(k, 0.11, 0.09, 0.8);
  };
  // A lantern of stone, warm and round, with moss on its roof and a tangerine left for whoever comes by.
  M.lamp_stone = k => {
    k.turn([[0.215, 0], [0.22, 0.05], [0.16, 0.09], [0.1, 0.13]], STONE[1], 0, 0, 0, { seg: 12 }); k.turn([[0.095, 0.1], [0.078, 0.2], [0.092, 0.32]], STONE[0], 0, 0, 0, { seg: 10 }); k.turn([[0.09, 0.3], [0.18, 0.34], [0.185, 0.375], [0.1, 0.385]], STONE[1], 0, 0, 0, { seg: 12 });
    k.ball(0, 0.475, 0, 0.115, 0.105, 0.115, GLOW, { seg: 10 }); for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + PI / 4; k.box(cos(t) * 0.125, 0.378, sin(t) * 0.125, 0.052, 0.2, 0.052, STONE[0], { r: 0.014, ry: -t }); }
    k.turn([[0.1, 0.565], [0.25, 0.555], [0.262, 0.585], [0.2, 0.65], [0.1, 0.715], [0, 0.735]], STONE[2], 0, 0, 0, { seg: 13 }); k.bead(0, 0.76, 0, [0.042, 0.05, 0.042], STONE[1]);
    k.bead(-0.09, 0.675, 0.07, [0.085, 0.026, 0.07], C.moss, { rz: 0.45, rx: 0.3 }); bloom(k, -0.1, 0.705, 0.09, 0.04, C.milk, { rx: 0.7, rz: 0.4 });
    k.bead(0.19, 0.036, 0.15, [0.042, 0.037, 0.042], 0xffa552); k.leaf(0.19, 0.07, 0.15, 0.045, 0.025, 0.7, 0.3, C.fern); tuft(k, -0.19, 0.11, 0.8); tuft(k, 0.02, -0.2, 0.7);
  };
  // Hydrangeas, as they line the roads of Jeju in June, in a tub with a ribbon round it.
  M.planter_round = k => {
    k.turn([[0.15, 0], [0.185, 0.04], [0.225, 0.2], [0.235, 0.27], [0.2, 0.275]], C.terra, 0, 0, 0, { seg: 14 }); k.turn([[0.232, 0.225], [0.255, 0.24], [0.255, 0.285], [0.2, 0.295]], C.cream, 0, 0, 0, { seg: 14 }); k.heart(0, 0.14, 0.207, 0.05, C.cream, { n: 12, deep: 0.014, rx: 0.2 });
    k.puff(0, 0.24, 0, 0.42, 0.2, 0.42, C.fern, { e: 1, seg: 10, rows: 5 }); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + 0.3; k.leaf(cos(t) * 0.13, 0.3, sin(t) * 0.13, 0.15, 0.085, -t, 0.1, i % 2 ? C.leaf : C.moss); }
    // A head of flowers is a ball with stars all over it.
    const head = (x, y, z, r, c, light) => { k.bead(x, y, z, [r, r * 0.86, r], c); for (let i = 0; i < 9; i++) { const v = 1 - (i + 0.5) / 9 * 1.35, w = Math.sqrt(max0(1 - v * v)), t = i * 2.4 + x * 9; k.at(x + cos(t) * w * r, y + v * r * 0.86, z + sin(t) * w * r, { ry: PI / 2 - t, rx: Math.acos(v) }, () => k.flat(petals(r * 0.44, 4, 3, 0.34), 0, 0, 0, i % 3 ? light : c, { rx: -PI / 2 })); } }, max0 = v => Math.max(0, v);
    head(-0.1, 0.45, 0.08, 0.125, 0x8fb4ea, 0xb9d3f7); head(0.115, 0.46, 0.05, 0.12, C.lilac, 0xe9dffa); head(0.0, 0.455, -0.12, 0.12, 0xa9c4f0, 0xd3e2fb); head(0.01, 0.56, 0.01, 0.12, C.pink, 0xffe0dd);
  };
  // A bench that has been painted by hand: every slat another colour of the sea.
  M.bench_painted = k => {
    const slat = [C.mint, C.milk, C.sky], W = 1.5;
    for (let i = 0; i < 3; i++) k.box(0, 0.375, -0.14 + i * 0.145, W, 0.045, 0.13, slat[i], { r: 0.016 });
    k.at(0, 0.44, -0.235, { rx: -0.16 }, () => { for (let i = 0; i < 3; i++) k.box(0, 0.06 + i * 0.145, 0, W, 0.125, 0.04, slat[(i + 1) % 3], { r: 0.016 }); for (const s of [-1, 1]) k.box(s * 0.56, -0.07, -0.032, 0.06, 0.55, 0.03, C.honey, { r: 0.01 }); k.heart(0, 0.265, 0.024, 0.05, C.coral, { n: 12, deep: 0.01 }); for (const s of [-1, 1]) bloom(k, s * 0.3, 0.27, 0.024, 0.045, s < 0 ? C.butter : C.pink, { rx: PI / 2 }); });
    for (const s of [-1, 1]) {
      for (const [z, t] of [[0.15, 0.05], [-0.17, -0.09]]) k.rod([s * 0.6, 0, z + t], [s * 0.6, 0.38, z], 0.028, C.honey, { seg: 6 }); k.rod([s * 0.6, 0.14, -0.2], [s * 0.6, 0.14, 0.18], 0.016, C.honey, { seg: 5 });
      k.rod([s * 0.71, 0.4, 0.15], [s * 0.71, 0.6, 0.15], 0.02, C.honey, { seg: 6 }); k.box(s * 0.71, 0.59, -0.04, 0.07, 0.035, 0.44, C.honey, { r: 0.014 }); k.seat(s * 0.34, 0.03); tuft(k, s * 0.62, 0.24, 0.8);
    }
  };

  // Where the light is in what may stand in a yard, in the thing's own metres (js/hall-sky-lamps.js has the fields). Lit when evening comes; by day
  // nothing of it is seen. Only what holds a light, or has one inside: a yard full of glowing chairs would be no yard.
  H.yardLamps = Object.freeze({
    garden_lamp: [{ x: 0, y: 0.79, z: 0.08, r: 1.5, halo: 0.46, color: 0xffd27a }],
    lamp_globe: [{ x: 0, y: 1.64, z: 0, r: 2.1, halo: 0.6, color: 0xffd98a }],
    lamp_twin: [-1, 1].map(s => ({ x: s * 0.185, y: 1.262, z: 0, r: 1.8, halo: 0.42, color: 0xffcf85, pool: s < 0 })),
    lamp_stone: [{ x: 0, y: 0.475, z: 0, r: 1.1, halo: 0.4, color: 0xffc46f, flick: 0.35 }],
    campfire: [{ x: 0, y: 0.3, z: 0, r: 2, halo: 0.68, color: 0xffa95c, flick: 1 }],
    lamp_paper: [{ x: 0, y: 0.34, z: 0, r: 1.35, halo: 0.44, color: 0xffcf85 }, { x: 0, y: 0.66, z: 0, r: 1, halo: 0.42, color: 0xffcf85, pool: false }],
    lamp_moon: [{ x: 0, y: 0.24, z: 0, r: 0.7, halo: 0.32, color: 0xffe07f }],
    candles: [{ x: 0.003, y: 0.25, z: 0, r: 0.6, halo: 0.27, color: 0xffb765, flick: 0.8 }],
    tent: [{ x: 0, y: 0.55, z: 0.1, r: 0.95, halo: 0.5, color: 0xffcf85, flick: 0.2 }],
    gate_lamps: [-1, 1].map(s => ({ x: s * 0.77, y: 1.315, z: 0, r: 1.5, halo: 0.42, color: 0xffcf85 })),      // (js/hall-village-homes.js: beside the way in)
    cat_house: [{ x: 0, y: 0.26, z: 0.16, r: 0.6, halo: 0.2, color: 0xffcf85, flick: 0.2 }],
  });
})(window.Hall);
