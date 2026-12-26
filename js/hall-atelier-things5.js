// Models for an atelier: things of old Jeju (2026-12-26). Needs
// hall-atelier-things.js, whose kit draws them: k is that kit, and every model
// stands on y 0 with its front toward +z; the one for the wall is round its own
// middle, its back at z 0. What each of them was for is said in
// hall-atelier-catalog.js; the shapes follow the real ones, only plumper.
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs, sign, round, floor } = Math, { models: M, C, petals } = H.atelierThings;
  const BAMBOO = [0xf0d49c, 0xdcb06c], CANE = 0xc48f4e, ROPE = 0xe6cb98, IRON = 0x6a5850;
  // The island's basalt, warm and grey, as the stone grandfathers in the garden have it (js/hall-garden-land.js).
  const STONE = [0xaaa29b, 0x958d87, 0xb8b0a8], PIT = 0x7b726c;
  const any = (x, y, z) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
  const rough = { paint: (x, y, z) => STONE[any(round(x * 400), round(y * 400), round(z * 400)) < 0.3 ? 1 : 0] };
  const pits = (k, list) => { for (const [x, y, z, a, b, c] of list) k.bead(x, y, z, [a, b, c], PIT); };

  // A basket of split bamboo, a by b half its size at the rim. foot(x): how high its bottom is there.
  function woven(k, a, b, h, n, rows, e, foot = () => 0) {
    // Equal steps along the rim, so that all the squares are of one size.
    const pw = v => sign(v) * abs(v) ** e, line = Array.from({ length: 721 }, (_, i) => [pw(cos(i / 720 * TAU)) * a, -pw(sin(i / 720 * TAU)) * b]), far = [0], rim = [];
    for (let i = 1; i < 721; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const at = (u, s) => { const d = (u - floor(u)) * far[720]; let i = 1; while (far[i] < d) i++; const t = (d - far[i - 1]) / (far[i] - far[i - 1] || 1); return [0, 1].map(k => (line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t) * s); };
    const spot = (u, v) => { const [x, z] = at(u, 0.88 + 0.12 * v), y = foot(x); return [x, y + v * (h - y), z]; };
    // Over one and under one: every little square has a colour of its own.
    const T = k.THREE, pos = [], index = [], dye = []; for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const o = pos.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(...spot((i + a) / n, (j + b) / rows)); dye.push(BAMBOO[(i + j) % 2]); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    // The inside, which shows below the rim only: a little further in, or it would come through the weave.
    for (let i = 0; i < n; i++) { const o = pos.length / 3; for (const [a, b] of [[0, 0.6], [1, 0.6], [1, 1], [0, 1]]) { const p = spot((i + a) / n, b); pos.push(p[0] * 0.965, p[1], p[2] * 0.95); dye.push(CANE); } index.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); let c = 0; k.put(g, null, 0, 0, 0, { paint: () => dye[c++] });
    for (let i = 0; i < 20; i++) { const [x, z] = at(i / 20, 1); rim.push([x, h, z]); } k.tube(rim, 0.013, CANE, { closed: true, along: 36, seg: 5 });
  }

  M.mulheobeok = k => {
    // The jar water was fetched in, in the basket it was carried in on the back.
    woven(k, 0.19, 0.175, 0.19, 28, 4, 0.62);
    const CLAY = [0x9a5c40, 0xb46f4c, 0xc58460];
    k.turn([[0, 0], [0.1, 0], [0.145, 0.05], [0.166, 0.12], [0.166, 0.19], [0.14, 0.25], [0.088, 0.29], [0.05, 0.31], [0.044, 0.335], [0.052, 0.355], [0.068, 0.366], [0.066, 0.376], [0.046, 0.37], [0.038, 0.345]], null, 0, 0.02, 0, { seg: 24, paint: (x, y) => CLAY[y > 0.33 || y < 0.03 ? 0 : y > 0.2 && y < 0.27 ? 2 : 1] });
    k.disc(0, 0.362, 0, 0.042, 0.004, C.sky, { seg: 12 }); k.ring(0, 0.262, 0, 0.1465, 0.004, 0x9a5c40, { seg: 24, tube: 4 });
    // The rope it hung from.
    k.tube([[-0.19, 0.17, 0.02], [-0.155, 0.12, 0.13], [0, 0.085, 0.188], [0.155, 0.12, 0.13], [0.19, 0.17, 0.02]], 0.009, ROPE, { along: 16, seg: 5 }); k.bead(0.02, 0.088, 0.197, [0.02, 0.018, 0.013], ROPE); for (const x of [0.005, 0.035]) k.rod([0.02, 0.085, 0.197], [x, 0.03, 0.2], 0.006, ROPE, { seg: 5 });
  };
  M.aegi_gudeok = k => {
    // A cradle: long, its bottom a little round, so that a foot can rock it. One lies high up in it, on a net.
    woven(k, 0.48, 0.2, 0.36, 44, 6, 0.42, x => 0.05 * (x / 0.42) ** 2);
    k.puff(0, 0.2, 0, 0.9, 0.12, 0.35, C.milk, { e: 0.34, seg: 18, rows: 6 }); k.puff(-0.3, 0.285, 0, 0.2, 0.09, 0.27, C.blush, { e: 0.5 });
    // The quilt, turned down at the pillow, and somebody small who is asleep already.
    k.puff(0.14, 0.215, 0, 0.6, 0.165, 0.365, C.mint, { e: 0.36, seg: 18, rows: 7 }); k.puff(-0.13, 0.262, 0, 0.1, 0.12, 0.35, C.milk, { e: 0.5, seg: 12, rows: 6 });
    for (const [x, z, c] of [[0.02, 0.07, C.butter], [0.18, -0.06, C.coral], [0.3, 0.07, C.lilac], [0.06, -0.09, C.pink]]) k.flower(x, 0.379, z, 0.031, c, { rx: -PI / 2, eye: C.milk });
    k.ball(-0.265, 0.385, 0, 0.062, 0.056, 0.066, C.pale, { seg: 12 }); for (const s of [-1, 1]) { k.ball(-0.3, 0.41, s * 0.052, 0.025, 0.027, 0.025, C.oak, { seg: 8 }); k.bead(-0.225, 0.409, s * 0.027, [0.008, 0.006, 0.013], C.ink); k.bead(-0.212, 0.388, s * 0.041, [0.008, 0.008, 0.012], C.pink); } k.bead(-0.202, 0.395, 0, [0.012, 0.01, 0.013], C.cocoa);
  };
  M.jeju_gwe = k => {
    // A chest whose upper half opens forward: warm wood, held together with iron.
    const W = 0xcf8a55, D = 0xb5713f, Z = 0.202; for (const s of [-1, 1]) { k.box(s * 0.33, 0, 0, 0.13, 0.06, 0.38, D, { r: 0.012 }); k.box(s * 0.409, 0.05, 0, 0.022, 0.5, 0.41, D, { r: 0.006 }); }
    k.box(0, 0.05, 0, 0.8, 0.5, 0.4, W, { r: 0.012 }); k.box(0, 0.55, 0, 0.88, 0.05, 0.46, D, { r: 0.016, n: 1 }); k.box(0, 0.306, Z - 0.004, 0.796, 0.006, 0.006, 0x8a5230, { r: 0 }); k.box(0, 0.32, Z - 0.004, 0.72, 0.205, 0.008, 0xdb9a64, { r: 0 });
    // The hinges are flowers; plates at the corners; the lock, with a ring to pull it open.
    const plate = (x, y, w, h) => k.box(x, y, Z - 0.002, w, h, 0.007, IRON, { r: 0 });
    for (const x of [-0.24, 0, 0.24]) { plate(x, 0.235, 0.034, 0.145); for (const y of [0.235, 0.378]) k.flat(petals(0.043, 6, 4, 0.28), x, y, Z + 0.002, IRON, { deep: 0.006 }); k.bead(x, 0.309, Z + 0.008, [0.022, 0.012, 0.009], C.gold); }
    for (const s of [-1, 1]) for (const y of [0.052, 0.5]) { plate(s * 0.36, y, 0.08, 0.046); k.bead(s * 0.36, y + 0.023, Z + 0.006, 0.0085, C.gold); }
    k.flat(petals(0.05, 8, 4, 0.2), 0, 0.482, Z + 0.004, IRON, { deep: 0.006 }); k.bead(0, 0.49, Z + 0.014, 0.0145, C.gold); k.ring(0, 0.462, Z + 0.02, 0.026, 0.0055, C.gold, { rx: PI / 2, seg: 14, tube: 5 });
    for (const s of [-1, 1]) { k.bead(s * 0.424, 0.42, 0, [0.008, 0.02, 0.05], IRON); k.ring(s * 0.427, 0.392, 0, 0.034, 0.006, IRON, { rz: PI / 2, seg: 14, tube: 5 }); }
  };
  M.nambange = k => {
    // A mortar out of one huge tree, with a bowl of stone let into it, where three could pound at once.
    const RING = [0xd99a5b, 0xe5b67f, 0xdfa869];
    k.turn([[0, 0], [0.25, 0], [0.275, 0.03], [0.255, 0.11], [0.235, 0.18], [0.27, 0.26], [0.4, 0.34], [0.51, 0.4], [0.535, 0.44], [0.52, 0.475], [0.485, 0.482], [0.42, 0.45], [0.3, 0.408], [0.19, 0.39]], null, 0, 0, 0, { seg: 34, paint: (x, y, z) => { const r = Math.hypot(x, z); return y > 0.385 && r < 0.5 ? RING[round(r * 26) % 2 + 1] : RING[0]; } });
    k.ring(0, 0.09, 0, 0.266, 0.012, C.walnut, { seg: 30, tube: 5 }); k.turn([[0.2, 0.386], [0.196, 0.404], [0.165, 0.408], [0.145, 0.38], [0.13, 0.33]], null, 0, 0, 0, { seg: 20, ...rough }); k.turn([[0.146, 0.36], [0.09, 0.385], [0, 0.392]], C.butter, 0, 0, 0, { seg: 16 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.03 + (i % 5) * 0.024; k.bead(cos(a) * r, 0.394 - r * 0.12, sin(a) * r, [0.013, 0.008, 0.009], i % 3 ? C.sun : C.cream, { ry: a }); } for (const [a, r] of [[0.5, 0.26], [1.9, 0.33], [3.6, 0.28], [5.1, 0.37]]) k.bead(cos(a) * r, 0.402 + (r - 0.26) * 0.42, sin(a) * r, [0.014, 0.009, 0.01], C.sun, { ry: a });
    // The pestles lean on one another; thin where the hands go.
    for (let i = 0; i < 3; i++) k.at(0, 0, 0, { ry: i / 3 * TAU + 0.5 }, () => k.at(0.034, 0.385, 0.1, { rx: -0.34 }, () => { k.turn([[0, 0], [0.036, 0.004], [0.05, 0.04], [0.048, 0.17], [0.024, 0.29], [0.022, 0.41], [0.046, 0.53], [0.05, 0.67], [0.036, 0.705], [0, 0.71]], C.oak, 0, 0, 0, { seg: 10 }); k.ring(0, 0.6, 0, 0.0485, 0.006, [C.coral, C.sea, C.sun][i], { seg: 12, tube: 4 }); }));
  };
  M.maetdol = k => {
    // Two round stones on a tray of straw: grain goes in at the top, flour comes out between them.
    k.turn([[0, 0], [0.2, 0], [0.216, 0.012], [0.214, 0.03], [0.198, 0.032], [0.185, 0.018], [0, 0.016]], null, 0, 0, 0, { seg: 22, paint: (x, y, z) => (round(Math.atan2(z, x) / TAU * 22) % 2 ? ROPE : 0xd9b67a) });
    k.turn([[0.12, 0.016], [0.193, 0.017], [0.178, 0.034], [0.155, 0.045]], C.milk, 0, 0, 0, { seg: 20 });
    k.turn([[0.1, 0.018], [0.15, 0.018], [0.163, 0.03], [0.163, 0.092], [0.156, 0.1], [0, 0.1]], null, 0, 0, 0, { seg: 18, ...rough }); k.ring(0, 0.103, 0, 0.153, 0.006, C.milk, { seg: 18, tube: 3 });
    k.turn([[0.14, 0.106], [0.158, 0.106], [0.165, 0.118], [0.165, 0.178], [0.152, 0.192], [0.09, 0.188], [0, 0.182]], null, 0, 0, 0, { seg: 18, ...rough });
    k.ring(-0.035, 0.186, 0.012, 0.03, 0.007, STONE[2], { seg: 12, tube: 4 }); k.disc(-0.035, 0.183, 0.012, 0.028, 0.004, C.ink, { seg: 10 }); for (const [x, z] of [[-0.045, 0.015], [-0.028, 0.004], [-0.03, 0.024], [0.01, 0.045]]) k.bead(x, 0.19, z, [0.009, 0.006, 0.007], C.sun);
    pits(k, [[0.05, 0.186, 0.09, 0.012, 0.003, 0.01], [0.02, 0.185, -0.08, 0.014, 0.003, 0.011], [-0.1, 0.189, 0.06, 0.01, 0.003, 0.012], [-0.06, 0.15, 0.155, 0.012, 0.01, 0.005], [0.03, 0.135, 0.164, 0.009, 0.008, 0.004], [0.1, 0.16, 0.132, 0.011, 0.009, 0.006], [-0.02, 0.06, 0.163, 0.011, 0.009, 0.004], [0.085, 0.045, 0.141, 0.009, 0.008, 0.005]]);
    k.box(0.142, 0.13, 0.02, 0.07, 0.03, 0.036, C.honey, { r: 0.008 }); k.turn([[0, 0], [0.014, 0], [0.016, 0.1], [0.021, 0.13], [0.017, 0.155], [0, 0.16]], C.honey, 0.168, 0.15, 0.02, { seg: 9 });
  };
  M.hareubang_mini = k => {
    // The stone grandfather of the garden, small enough for a shelf, and a tangerine somebody has left him.
    const ball = (x, y, z, a, b, c, dye, o = {}) => k.ball(x, y, z, a, b, c, dye, { seg: 8, ...o }), L = STONE[2];
    k.turn([[0, 0], [0.108, 0], [0.118, 0.022], [0.115, 0.108], [0.09, 0.187], [0.07, 0.21]], null, 0, 0, 0, { seg: 14, ...rough }); k.ball(0, 0.268, 0, 0.097, 0.094, 0.09, null, { seg: 14, paint: (x, y, z) => STONE[any(round(x * 40), round(y * 40), round(z * 40)) < 0.2 ? 1 : 0] });
    k.turn([[0.118, 0.308], [0.124, 0.323], [0.112, 0.338], [0.09, 0.345], [0.079, 0.388], [0.047, 0.412], [0, 0.42]], STONE[1], 0, 0, 0, { seg: 14 });
    for (const s of [-1, 1]) { ball(s * 0.036, 0.28, 0.077, 0.023, 0.023, 0.019, L); k.bead(s * 0.036, 0.28, 0.095, [0.0125, 0.0148, 0.0055], 0x5e5856); k.bead(s * 0.063, 0.251, 0.069, [0.017, 0.012, 0.012], 0xf0a593); }
    ball(0, 0.255, 0.09, 0.018, 0.024, 0.019, L); ball(-0.043, 0.15, 0.09, 0.048, 0.022, 0.03, L, { rz: -0.25 }); ball(0.043, 0.1, 0.1, 0.048, 0.022, 0.03, L, { rz: 0.25 });
    k.ball(0.115, 0.026, 0.085, 0.029, 0.026, 0.029, 0xffa552, { seg: 9 }); k.leaf(0.115, 0.05, 0.085, 0.034, 0.018, 0.6, 0.3, C.fern);
    pits(k, [[-0.06, 0.05, 0.098, 0.008, 0.007, 0.004], [0.02, 0.045, 0.114, 0.007, 0.006, 0.004], [-0.05, 0.36, 0.068, 0.007, 0.006, 0.004], [0.035, 0.375, 0.07, 0.006, 0.005, 0.004]]);
  };
  M.teu_model = k => {
    // Logs side by side, a bench to sit on, one sail: the raft Jeju fished from, on a little stand.
    for (const x of [-0.12, 0.12]) k.box(x, 0, 0, 0.03, 0.042, 0.17, C.walnut, { r: 0.006 }); k.box(0, 0.008, 0, 0.24, 0.014, 0.03, C.walnut, { r: 0.004 });
    const LOG = [C.oak, C.honey, 0xdfa869]; for (let i = 0; i < 9; i++) { const u = i - 4, z = u * 0.0245, long = 0.225 - abs(u) * 0.008; k.rod([-long, 0.054, z], [long + 0.005, 0.064, z * 0.76], 0.0135, LOG[i % 3], { end: 0.0115, seg: 6 }); k.bead(-long, 0.054, z, [0.003, 0.01, 0.01], C.pale); k.bead(long + 0.005, 0.064, z * 0.76, [0.003, 0.0085, 0.0085], C.pale); }
    for (const [x, d] of [[-0.15, 0.225], [0.14, 0.19]]) k.box(x, 0.066, 0, 0.016, 0.013, d, C.walnut, { r: 0 });
    for (const a of [-0.105, -0.02]) for (const s of [-1, 1]) k.rod([a, 0.06, s * 0.055], [a, 0.108, s * 0.055], 0.005, C.walnut, { seg: 5 }); k.box(-0.0625, 0.106, 0, 0.115, 0.01, 0.14, C.pale, { r: 0 }); for (const x of [-0.092, -0.0625, -0.033]) k.box(x, 0.1162, 0, 0.004, 0.0015, 0.138, C.honey, { r: 0 });
    k.rod([0.055, 0.06, 0], [0.055, 0.43, 0], 0.008, C.walnut, { end: 0.0055 });
    k.at(0.055, 0, 0, { ry: -0.95 }, () => {
      for (const y of [0.165, 0.39]) k.rod([0.009, y, -0.105], [0.009, y, 0.105], 0.0045, C.walnut, { seg: 5 }); k.flat([[0, 0.014], [0, -0.014], [0.055, 0]], 0, 0.418, 0, C.coral, { deep: 0.002, ry: PI / 2 });
      k.sheet(6, 7, (u, v) => [0.013 + sin(u * PI) * sin(v * PI) * 0.035, 0.167 + v * 0.221, (u - 0.5) * (0.198 - 0.012 * v)], null, { dye: (u, v) => ([3, 4].includes(round(v * 7)) ? C.coral : C.milk) });
    });
    k.rod([-0.17, 0.1, 0.02], [-0.232, 0.048, 0.075], 0.0045, C.cocoa, { seg: 5 }); k.rod([-0.17, 0.1, 0.02], [-0.09, 0.165, -0.05], 0.0045, C.cocoa, { seg: 5 });
    // The basket for the catch, and the catch.
    k.disc(-0.062, 0.117, 0.036, 0.019, 0.026, ROPE, { top: 0.024, seg: 10 }); for (const [x, z, a] of [[-0.066, 0.03, 0.5], [-0.056, 0.042, -0.4]]) k.bead(x, 0.147, z, [0.007, 0.016, 0.004], C.blue, { rz: a });
  };
  M.tewak_wall = k => {
    // What a haenyeo swims with: the float she rests on, and under it the net for what she has gathered.
    k.box(0, 0.36, 0, 0.2, 0.07, 0.022, C.honey, { r: 0.01 }); k.rod([0, 0.39, 0.015], [0, 0.405, 0.075], 0.013, C.walnut); k.bead(0, 0.407, 0.08, [0.02, 0.02, 0.014], C.walnut);
    const Z = 0.135, O = 0xff9447; k.tube([[-0.085, 0.27, Z], [-0.03, 0.375, 0.075], [0.03, 0.375, 0.075], [0.085, 0.27, Z]], 0.007, ROPE, { along: 9, seg: 4 });
    k.ball(0, 0.18, Z, 0.145, 0.132, 0.118, O, { seg: 15 }); for (const a of [-0.6, 0, 0.6]) k.ring(0, 0.18, Z, 0.137, 0.006, ROPE, { rx: PI / 2, s: [1.08 * cos(a * 0.5), 1, 0.985], ry: a + PI / 2, seg: 18, tube: 3 }); k.ring(0, 0.18, Z, 0.134, 0.006, ROPE, { s: [1.1, 1, 0.9], seg: 18, tube: 3 });
    const a = 0.186, b = 0.118, R = 0.035; k.ring(0, R, Z, 1, 0.055, C.walnut, { s: [a, 0.2, b], seg: 24, tube: 4 });
    for (const s of [-1, 1]) k.rod([s * 0.1, 0.11, Z + 0.02], [s * 0.18, R, Z + 0.03], 0.007, ROPE, { seg: 5 });
    // The net: lines running down it slantwise, both ways.
    const net = (t, v) => { const w = 0.98 * cos(v * 1.35) ** 0.62 * (1 + 0.16 * sin(v * PI)); return [cos(t) * a * w, R - v * 0.44, Z + sin(t) * b * w]; };
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.tube(Array.from({ length: 8 }, (_, j) => net(i / 9 * TAU + s * j / 7 * 1.7, j / 7)), 0.0048, 0xf3dcae, { along: 7, seg: 3 }); k.bead(0, -0.413, Z, [0.03, 0.026, 0.025], ROPE);
    // Conches, an abalone, a starfish and seaweed.
    for (const [x, y, z, c] of [[-0.07, -0.21, 0.02, C.pale], [0.08, -0.2, 0.0, C.pink], [0.0, -0.3, 0.025, C.oat]]) k.at(x, y, Z + z, { rz: x * 8 + 0.5, rx: 0.3 }, () => k.turn([[0, -0.052], [0.03, -0.04], [0.05, -0.012], [0.036, 0.016], [0.036, 0.024], [0.02, 0.042], [0.02, 0.048], [0, 0.074]], c, 0, 0, 0, { seg: 8 }));
    k.ball(0.02, -0.13, Z + 0.035, 0.062, 0.034, 0.04, 0x8a7a72, { seg: 9 }); k.bead(0.02, -0.128, Z + 0.07, [0.04, 0.02, 0.01], C.mint); for (let i = 0; i < 5; i++) k.leaf(-0.09 + i * 0.045, -0.09, Z - 0.02, 0.13, 0.04, i * 1.3, 0.9 + (i % 3) * 0.2, i % 2 ? C.fern : C.sea);
  };
  M.galcheon_rug = k => {
    // Cloth dyed with green persimmons, each piece another brown for its days in the sun, and one ripe one.
    const DYE = [0xd3965f, 0xbd7c49, 0xe3b483, 0xab6c42, 0xefd2a8, 0xc98852]; k.box(0, 0, 0, 1.8, 0.008, 1.3, 0x8a5533, { r: 0 });
    const rows = [[0.4, [0.52, 0.34, 0.6, 0.3]], [0.5, [0.3, 0.62, 0.26, 0.58]], [0.36, [0.64, 0.3, 0.42, 0.4]]]; let z = -0.63, n = 0;
    for (const [d, wide] of rows) { let x = -0.88; for (const w of wide) { k.box(x + w / 2, 0.008, z + d / 2, w - 0.012, 0.004, d - 0.012, DYE[n++ * 5 % 6 === 0 ? n % 6 : (n * 5 + 1) % 6], { r: 0 }); for (let i = 0; i < round(w / 0.075); i++) k.box(x + 0.05 + i * 0.075, 0.012, z + d - 0.03, 0.034, 0.0016, 0.007, C.cream, { r: 0 }); if (x > -0.8) for (let i = 0; i < round(d / 0.085); i++) k.box(x + 0.03, 0.012, z + 0.045 + i * 0.085, 0.007, 0.0016, 0.034, C.cream, { r: 0 }); x += w; } z += d; }
    const felt = (pts, y, c, x, w, turn = 0) => k.put(new k.THREE.ExtrudeGeometry(new k.THREE.Shape(pts.map(p => new k.THREE.Vector2(p[0], p[1]))), { depth: 0.0025, bevelEnabled: false }).rotateX(-PI / 2), c, x, y, w, { ry: turn });
    felt(petals(0.105, 4, 6, 0.1), 0.012, 0xff9f4d, 0.6, 0.04, PI / 4); felt(petals(0.06, 4, 5, 0.5), 0.0145, C.fern, 0.6, 0.04); felt(petals(0.016, 5, 2, 0.1), 0.017, C.walnut, 0.6, 0.04);
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) k.box(s * 0.925, 0, (i - 7.5) * 0.08, 0.05, 0.007, 0.02, 0xdba878, { r: 0 });
  };
})(window.Hall);
