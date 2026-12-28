// Models for an atelier or a yard: what one makes for one's cat in the workshop
// (js/hall-workshop-plan.js, 2026-12-28). Needs hall-atelier-things.js, whose kit
// draws them: k is that kit, and every model stands on y 0 with its front toward
// +z. What a cat does with them is js/hall-cat-mate.js, how it lies in them
// js/hall-cat-body.js: the height of the rim, the mattress and the rail are
// measured for that (BOX, BED).
"use strict";
(function (H) {
  const { TAU } = H.util, PI = Math.PI, { sin, cos, abs } = Math, { models: M, C } = H.atelierThings;
  const BOARD = 0xd9a56c, EDGE = 0xf0cd9c, INSIDE = 0xb98453, TAPE = 0xf7e3bb;
  const BOX = { half: 0.255, rim: 0.25, floor: 0.06 }, BED = { mattress: 0.17, rail: 0.235 };

  M.box_paper = k => {
    // An ordinary cardboard box, all four flaps turned out: the best place there is. A folded blanket at the bottom.
    const a = BOX.half, h = BOX.rim, t = 0.012, F = 0.105;
    for (const s of [-1, 1]) { k.box(s * a, 0, 0, t, h, a * 2 + t, BOARD, { r: 0 }); k.box(0, 0, s * a, a * 2 - t, h, t, BOARD, { r: 0 }); }
    // The inside is darker, so that one sees that it is deep.
    for (const s of [-1, 1]) { k.box(s * (a - t / 2 - 0.001), 0.01, 0, 0.002, h - 0.03, a * 2 - t, INSIDE, { r: 0 }); k.box(0, 0.01, s * (a - t / 2 - 0.001), a * 2 - t, h - 0.03, 0.002, INSIDE, { r: 0 }); }
    k.box(0, 0, 0, a * 2, 0.012, a * 2, INSIDE, { r: 0 }); k.puff(0, 0.008, 0, a * 1.86, 0.055, a * 1.86, C.butter, { e: 0.4, seg: 14, rows: 5 }); k.puff(0.06, 0.03, 0.06, a * 1.2, 0.036, a * 1.2, C.milk, { e: 0.45, seg: 12, rows: 4 });
    // The flaps: each a little differently bent, with the pale edge cardboard has where it was cut.
    [[0, 0.36], [PI / 2, 0.80], [PI, 0.55], [-PI / 2, 0.68]].forEach(([yaw, bend], i) => k.at(0, h, 0, { ry: yaw }, () => k.at(0, 0, a, { rx: bend }, () => {
      const w = a * 2 - 0.03 - (i % 2) * 0.02; k.box(0, 0, F / 2, w, 0.011, F, BOARD, { r: 0 }); k.box(0, 0.0005, F + 0.002, w, 0.010, 0.005, EDGE, { r: 0 }); for (const s of [-1, 1]) k.box(s * (w / 2 + 0.002), 0.0005, F / 2, 0.005, 0.010, F, EDGE, { r: 0 });
    })));
    // A strip of tape down the front, a hole to lift it by in either side, and a paw somebody has painted on it.
    k.box(0, 0, a + t / 2, 0.062, h * 0.52, 0.003, TAPE, { r: 0 }); for (const s of [-1, 1]) { k.at(s * (a + t / 2), 0.125, 0, { ry: PI / 2 }, () => k.bead(0, 0, 0, [0.040, 0.017, 0.003], 0x8a5f3d)); }
    k.at(0.128, 0.104, a + t / 2 + 0.001, { rz: -0.22 }, () => { k.bead(0, -0.014, 0, [0.030, 0.024, 0.0035], C.coral); for (const [x, y] of [[-0.036, 0.012], [-0.013, 0.032], [0.013, 0.032], [0.036, 0.012]]) k.bead(x, y, 0, [0.0105, 0.0135, 0.0035], C.coral); });
    k.heart(-0.135, 0.105, a + t / 2, 0.026, C.rose, { deep: 0.003 });
  };

  // One ball of wool, wound this way and that. By itself round (0, 0, 0), so that it can be rolled (R: its radius).
  const R = 0.112, WOOL = 0xf2a0a4, STRAND = [0xf7bcb8, 0xe88990, 0xfbd3cb];
  function wool(k) {
    k.ball(0, 0, 0, R * 0.965, R * 0.965, R * 0.965, WOOL, { seg: 16, paint: (x, y, z) => { const v = sin((x * 0.8 + y * 0.6) * 26) + 0.5 * sin((z - y * 0.4) * 19); return v > 0.7 ? STRAND[0] : v < -0.7 ? STRAND[1] : WOOL; } });
    // Rings that do not all go round the middle: thread lies in slanting bands.
    [[0.3, 0, 0.012], [0.3, 0, -0.030], [1.35, 0.7, 0.006], [1.35, 0.7, 0.042], [-0.7, 1.9, 0], [-0.7, 1.9, 0.034], [2.2, -0.9, -0.012], [2.2, -0.9, 0.022]].forEach(([rx, rz, off], i) => k.at(0, 0, 0, { rx, rz }, () => k.ring(0, off, 0, Math.sqrt(R * R - off * off) - 0.002, 0.0064, STRAND[i % 3], { seg: 16, tube: 3 })));
    // The end of the thread has come undone.
    k.tube([[R * 0.72, -R * 0.62, 0.03], [R * 0.94, -R * 0.50, 0.055], [R * 1.12, -R * 0.12, 0.045], [R * 1.02, R * 0.26, 0.055], [R * 1.14, R * 0.46, 0.035]], 0.0058, STRAND[2], { along: 9, seg: 4 });
  }
  M.ball_wool = k => { k.at(0, R, 0, { ry: 0.5 }, () => wool(k)); };

  M.bed_cat = k => {
    // A real bed, only for somebody small: a headboard on the left, a mattress, a pillow, a quilt pushed down to the foot of it, and in front a
    // round soft rail, just right for a chin.
    const W = 0.88, D = 0.56, y = BED.mattress;
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.turn([[0.020, 0], [0.034, 0.022], [0.026, 0.066]], C.honey, x * (W / 2 - 0.03), 0, z * (D / 2 - 0.03), { seg: 8 });
    k.box(0, 0.06, 0, W, 0.062, D, C.pale, { r: 0.018, n: 1 }); k.puff(0, 0.105, 0, W - 0.05, y - 0.092, D - 0.03, C.milk, { e: 0.34, seg: 16, rows: 4 });
    // The headboard, as round as a loaf, with a heart cut out; the foot is low.
    const arch = (h, a) => { const p = [[-a, 0]]; for (let i = 0; i <= 10; i++) { const t = PI * (1 - i / 10); p.push([cos(t) * a, h + sin(t) * a * 0.62]); } p.push([a, 0]); return p; };
    k.flat(arch(0.215, D / 2), -W / 2 - 0.018, 0.062, 0, C.pale, { deep: 0.036, ry: PI / 2 }); k.flat(arch(0.175, D / 2 - 0.045), -W / 2 + 0.0185, 0.082, 0, 0xffe6c0, { deep: 0.004, ry: PI / 2 }); k.at(-W / 2 + 0.024, 0.335, 0, { ry: PI / 2 }, () => k.heart(0, 0, 0, 0.034, C.coral, { deep: 0.006 }));
    k.flat(arch(0.105, D / 2), W / 2 - 0.018, 0.062, 0, C.pale, { deep: 0.036, ry: PI / 2 });
    for (const z of [-1, 1]) { k.bead(-W / 2, 0.30, z * (D / 2 - 0.004), 0.026, C.honey); }
    k.puff(-0.300, y - 0.018, 0, 0.19, 0.092, 0.40, C.sky, { e: 0.5, seg: 12, rows: 5 }); for (const z of [-0.12, 0, 0.12]) k.bead(-0.300, y + 0.068, z, [0.012, 0.006, 0.012], C.milk);
    // The quilt, all patches.
    const Q = [C.mint, C.butter, C.blush, C.lilac]; for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) k.puff(0.300 + i * 0.090, y - 0.030, -0.201 + j * 0.134, 0.098, 0.066 + 0.006 * ((i + j) % 2), 0.144, Q[(i * 2 + j) % 4], { e: 0.5, seg: 8, rows: 3 });
    // The rail in front, sewn like a long bolster, its two ends tied.
    k.tube([[-0.36, BED.rail - 0.032, D / 2 - 0.012], [0, BED.rail - 0.036, D / 2 - 0.004], [0.36, BED.rail - 0.032, D / 2 - 0.012]], 0.034, C.coral, { along: 8, seg: 8 }); for (const s of [-1, 1]) { k.ring(s * 0.335, BED.rail - 0.032, D / 2 - 0.011, 0.035, 0.0055, C.milk, { rz: PI / 2, seg: 10, tube: 3 }); k.bead(s * 0.372, BED.rail - 0.032, D / 2 - 0.012, [0.02, 0.03, 0.03], C.rose); }
    k.tube([[-0.36, BED.rail - 0.05, -D / 2 + 0.012], [0.36, BED.rail - 0.05, -D / 2 + 0.012]], 0.028, C.coral, { along: 3, seg: 7 });
  };

  H.workshopThings = Object.freeze({ BOX, BED, R, wool });
})(window.Hall);
