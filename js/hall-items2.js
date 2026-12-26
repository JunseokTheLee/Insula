// Hall.items, the second half (2026-12-26): the models of what a doll wears on
// its wrists ('bracelet', 'watch'), on its hands ('hands'), round its waist
// ('waist') and on its back ('back'). Needs hall-core.js, hall-catalog.js and
// hall-items.js, whose head says where the origin of each lies and how close to
// the body it has to stay.
//
// NOTHING HERE MAY LOOK LIKE A SKIRT (js/hall-doll.js, "one doll for everybody"):
// no cloth hangs down from a belt. A cape is open in front — the wool of the body
// is what a doll is told apart by — and short behind: the seat of its trousers,
// the tail and both legs stay in sight, and its hem is cut like a cape's (two
// tails, a shawl's point, round corners), never straight across.
//
// The doll is small and mostly seen from behind, 3 to 5 m away: a bracelet is as
// thick as a finger and a watch as big as a biscuit. Plain colours, no sheen, no
// shading painted on, and everything stands out from the palest skin and from the
// darkest (H.SKINS).
//
// On the picture sheet (T.picture) there is nobody in it: a cape hangs on a
// tailor's dummy, or it could be taken for a skirt, a mitten is longer and its
// thumb bigger, or it could be taken for a hat, and a belt is tighter, to fill
// its cell.
"use strict";
(function (H) {
  H.items.two = true;      // (js/profile-photo.js looks whether this file is there)
  H.items.more((M, T) => {
  const TAU = Math.PI * 2, PI = Math.PI, { sin, cos, abs, min, max, sqrt, acos, hypot, round } = Math;
  const { lerp, clamp, smooth } = H.util, { RIG, C, mix, tone, ngon, heart, star, away } = T, N = RIG.neck;

  // Plain boxes and drums, for what is too small for round edges.
  const box = (k, x, y, z, w, h, d, color, o) => k.add(new k.THREE.BoxGeometry(w, h, d), color, x, y, z, o);
  const cyl = (k, x, y, z, r0, r1, h, color, o = {}) => k.add(new k.THREE.CylinderGeometry(r0, r1, h, o.seg || 10), color, x, y, z, o);

  // A small flower facing -z: petals in one piece and a heart.
  const bloom = (q, r, n, color, heart) => { q.puff(ngon(n * 4, (a, i) => { const f = r * [1, 0.9, 0.56, 0.9][i % 4]; return [sin(-a) * f, cos(a) * f]; }), r * 0.42, color, { rows: 3, edge: 0.7 }); q.ball(0, 0, -r * 0.2, r * 0.34, r * 0.34, r * 0.18, heart, { seg: 7 }); };

  // ---------- the arm ----------
  // One long egg (RIG.arm). Everything on it is made round the middle of the whole arm, y up to the
  // shoulder, and moved to where its slot begins: `arm` for the wrists, `glove` for the hand.
  const ARM = RIG.arm, HAND = ARM.ry + RIG.hand.tip, WRIST = -hypot(RIG.wrist.x - ARM.x, RIG.wrist.y - ARM.y);
  const CUFF = 0.016 - HAND;      // where a glove ends, just below what is worn on the wrist
  const arm = make => k => k.group(0, -WRIST, 0, {}, make), glove = make => k => k.group(0, HAND, 0, T.picture ? { scale: [1, 1.55, 0.85] } : {}, make);
  // On the arm at height y, azimuth a (0 in front, a quarter turn toward +x), `up` off the skin.
  const girth = y => sqrt(max(0, 1 - (y / ARM.ry) ** 2));
  const onArm = (a, y, up = 0) => [sin(a) * (ARM.rx * girth(y) + up), y, -cos(a) * (ARM.rz * girth(y) + up)];
  // Something made round (0, 0, 0), its -z looking away from the arm.
  const fixed = (g, a, y, up, make, spin = 0) => g.group(...onArm(a, y, up), { ry: -a }, q => q.group(0, 0, 0, { rz: spin }, make));
  // A band round the arm, h high, `up` off the skin.
  const cuff = (g, y, h, up, color, o = {}) => {
    const cut = [[-0.004, -h / 2], [up, -h / 2 + 0.002], [up + (o.belly || 0), 0], [up, h / 2 - 0.002], [-0.004, h / 2]];
    return g.surf(o.seg || 24, 4, (u, v) => { const [d, dy] = cut[round(v * 4)], a = u * TAU, p = onArm(a, y + dy, d); return o.warp ? o.warp(p, a) : p; }, color, { loop: true });
  };
  // A cord round it.
  const cord = (g, y, r, up, color, n = 24) => g.rod(ngon(n, a => onArm(a, y, up)), r, color, { closed: true, along: n + 2, seg: 4 });
  const beads = (g, n, y, up, f) => { for (let i = 0; i < n; i++) f(...onArm(i / n * TAU, y, up), i, i / n * TAU); };
  const OUT = PI / 2 + 0.42;      // outward (from a right arm) and a little back: seen from the side and from behind

  // ---------- bracelets ----------
  M.bracelet_beads = arm(g => {
    const S = [0xff8f7d, 0xffd15c, 0x7ccfa4, 0x74bdf0, 0xb79bea, 0xff9fc0, 0xfff6e4];
    beads(g, 14, WRIST, 0.011, (x, y, z, i) => g.bead(x, y, z, 0.0215, S[i % 7]));
  });
  M.bracelet_wish = arm(g => {
    // Three strands braided, tied at the outside, the ends left long.
    const S = [0xf0705f, 0xffcf57, 0x59b7a4];
    S.forEach((c, s) => g.rod(ngon(30, a => { const w = a * 5 + s * TAU / 3; return onArm(a, WRIST + 0.0115 * sin(w), 0.007 + 0.006 * cos(w * 2)); }), 0.0095, c, { closed: true, along: 36, seg: 4 }));
    fixed(g, OUT, WRIST, 0.018, q => {
      q.ball(0, 0, 0, 0.021, 0.019, 0.016, S[0], { seg: 9 });
      for (const [x, c] of [[-0.022, 1], [0.004, 2], [0.026, 0]]) q.rod([[x * 0.3, -0.008, 0], [x * 0.8, -0.034, -0.007], [x, -0.058, -0.004]], 0.0068, S[c], { along: 4, seg: 5 });
    });
  });
  M.bracelet_daisy = arm(g => {
    cuff(g, WRIST, 0.018, 0.008, 0x82b35c, { seg: 20 });
    beads(g, 8, WRIST, 0.012, (x, y, z, i, a) => fixed(g, a, WRIST, 0.012, q => (i % 2
      ? q.ball(0, 0, -0.004, 0.017, 0.017, 0.010, 0x5f9a4c, { seg: 7 }) : bloom(q, 0.038, 6, i % 4 ? 0xffa6ba : 0xfffaf0, 0xffbe3c))));
  });
  M.bracelet_pearl = arm(g => {
    cuff(g, WRIST, 0.013, 0.006, 0xe0a593, { seg: 20 });
    beads(g, 13, WRIST, 0.012, (x, y, z, i) => g.bead(x, y, z, i % 4 ? 0.0218 : 0.0235, i % 4 ? 0xfffaf2 : 0xff9d94));
  });
  M.bracelet_shell = arm(g => {
    cord(g, WRIST, 0.0078, 0.005, 0x49a8a6);
    // A scallop, its hinge up: ribs that fan out from it.
    const shell = (q, r, c, d) => {
      const n = 10, T = [1, 0.96, 0.55, 0], Z = [0, 0.35, 0.62, 0.2];
      q.surf(n, 3, (u, v) => {
        const i = round(u * n), a = lerp(-1.95, 1.95, i / n), w = r * (1 + (i % 2 ? 0.07 : -0.04)), j = round(v * 3); return [sin(a) * w * T[j], r * 0.62 * (1 - T[j]) - cos(a) * w * T[j], -Z[j] * r];
      }, (u, v, i) => (i % 2 ? c : d));
      q.ball(0, r * 0.62, -r * 0.1, r * 0.34, r * 0.17, r * 0.2, d, { seg: 7 });
    };
    [[0xffa58c, 0xfff0e0], [0xffd070, 0xfff6e0], [0x86d0c6, 0xeffaf3], [0xff98ab, 0xfff0ee], [0xb9a0ef, 0xf6f0ff]].forEach(([c, d], i) =>
      fixed(g, OUT + i * TAU / 5, WRIST - 0.004, 0.009, q => shell(q, 0.034, c, d)));
    for (let i = 0; i < 5; i++) g.bead(...onArm(OUT + (i + 0.5) * TAU / 5, WRIST, 0.011), 0.0125, 0xfffaf0, { seg: 7 });
  });
  M.bracelet_bangle = arm(g => {
    // Broad and plain, with a rounded edge above and below and a few dots pressed out of it.
    cuff(g, WRIST, 0.036, 0.011, 0xf6c04a);
    for (const s of [-1, 1]) cord(g, WRIST + s * 0.018, 0.0078, 0.010, 0xdf942c);
    beads(g, 8, WRIST, 0.012, (x, y, z) => g.ball(x, y, z, 0.0085, 0.0085, 0.0085, 0xfff0b4, { seg: 6 }));
  });
  M.bracelet_star = arm(g => {
    cord(g, WRIST + 0.008, 0.0085, 0.006, 0x5f78bd);
    // Charms that hang from it: big stars, small ones, and beads between them.
    [[0.041, 0xffcf4d], [0.027, 0xff9fb0], [0.033, 0xfff3c4], [0.027, 0x8fd0f4], [0.036, 0xffcf4d], [0.027, 0xb9a0ef]].forEach(([r, c], i) => fixed(g, OUT + i * TAU / 6, WRIST - 0.013, 0.016, q => {
      q.puff(star(r, 0.56), 0.019, c, { rows: 4 }); q.ball(0, r * 0.95 + 0.002, 0.002, 0.007, 0.009, 0.006, 0x5f78bd, { seg: 6 });
    }, i % 2 ? 0.16 : -0.1));
    for (let i = 0; i < 6; i++) g.bead(...onArm(OUT + (i + 0.5) * TAU / 6, WRIST + 0.006, 0.009), 0.0125, 0xfffaf0, { seg: 6 });
  });

  // ---------- watches ----------
  // The strap, and dial(q) on it: made flat in the plane z = 0, its face toward -z, y up.
  const watch = (strap, dial, o = {}) => arm(g => {
    const h = o.h || 0.036; cuff(g, WRIST, h, 0.0095, strap, { seg: 22 });
    if (o.edge) for (const s of [-1, 1]) cord(g, WRIST + s * h * 0.5, 0.0045, 0.007, o.edge, 20);
    fixed(g, -OUT, WRIST, 0.012, dial);
    // The buckle, on the other side.
    if (o.buckle) fixed(g, -OUT + PI, WRIST, 0.012, q => box(q, 0, 0, 0, 0.032, h + 0.010, 0.012, o.buckle));
  });
  // A round case r big with a dial in it; says where the dial is, in z.
  const plate = (q, r, rim, face, d = 0.018) => {
    q.group(0, 0, 0, { rx: -PI / 2 }, w => {
      w.turn([[r * 0.96, -0.006], [r, d * 0.55], [r * 0.93, d], [r * 0.78, d]], rim, { circle: true, seg: 20 }); w.turn([[r * 0.80, d - 0.002], [0, d - 0.002]], face, { circle: true, seg: 20 });
    });
    return -d;
  };
  // Hands that stand still at ten past ten, and a pin. Seen from -z, +x is on the left.
  const hands = (q, z, r, color, w = 0.0062) => {
    for (const [a, l] of [[1.03, 0.62], [-1.02, 0.86]]) box(q, -sin(a) * r * l / 2, cos(a) * r * l / 2, z, w, r * l, 0.005, color, { rz: a });
    q.ball(0, 0, z - 0.001, w * 0.95, w * 0.95, 0.004, color, { seg: 7 });
  };
  const ticks = (q, z, r, color, n = 4, s = 0.0052) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; q.ball(sin(a) * r, cos(a) * r, z, s, s, 0.0022, color, { seg: 6 }); } };
  M.watch_brown = watch(0x9c5f3a, q => {
    const z = plate(q, 0.049, 0xf2c25c, 0xfff9ea); ticks(q, z, 0.031, 0xb97a3c); hands(q, z - 0.001, 0.034, C.ink); q.ball(-0.053, 0, -0.008, 0.008, 0.008, 0.008, 0xf2c25c, { seg: 7 });
  }, { edge: 0xf6dcae, buckle: 0xf2c25c });
  M.watch_yellow = watch(0xffd04f, q => { const z = plate(q, 0.050, 0xffad28, 0xfffaf0); ticks(q, z, 0.032, 0xf0705f); hands(q, z - 0.001, 0.034, 0x3f7fc4, 0.007); }, { buckle: 0xf0705f });
  M.watch_digital = watch(0x4f6ca8, q => {
    q.block(0, 0, -0.008, 0.096, 0.078, 0.026, 0.013, 0xff8a70); box(q, 0, 0.002, -0.0205, 0.076, 0.050, 0.006, 0xc8ecc9);
    // 10:10
    const bar = (x, y, w, h) => box(q, -x, 0.002 + y, -0.0240, w, h, 0.0024, 0x37564a), T = 0.0056;
    for (const x of [-0.0205, 0.0205]) { bar(x - 0.0105, 0, T, 0.030); for (const s of [-1, 1]) { bar(x + 0.0045 + s * 0.0052, 0, T, 0.030); bar(x + 0.0045, s * 0.0122, 0.0104, T); } }
    for (const y of [-0.0065, 0.0065]) bar(0.0005, y, T, T);
    for (const s of [1, -1]) q.ball(s * 0.050, 0.016, -0.008, 0.006, 0.009, 0.007, 0xffd15c, { seg: 7 });
  }, { h: 0.044, buckle: 0xff8a70 });
  M.watch_flower = watch(0x82b35c, q => {
    q.group(0, 0, -0.002, { rx: -PI / 2 }, w => w.flower(0.068, 7, 0xff9fb5, null, { thick: 0.22, back: true }));
    q.group(0, 0, -0.012, {}, w => { const z = plate(w, 0.037, 0xffc23c, 0xfff6dd, 0.012); ticks(w, z, 0.023, 0xf0705f, 4, 0.0042); hands(w, z - 0.001, 0.027, 0x9a5236, 0.0058); });
    for (const s of [-1, 1]) q.group(s * 0.040, -0.004, 0.006, { rz: -s * 1.75 }, w => w.leaf(0.05, 0.016, 0x5f9a4c, { thick: 0.01, seg: 6, rows: 4 }));
  }, { h: 0.026 });
  M.watch_cat = watch(0xff9f8a, q => {
    const G = 0xf6b25e, D = 0x7a4a36;
    for (const s of [-1, 1]) q.group(s * 0.031, 0.036, -0.006, { rz: -s * 0.42 }, w => { w.puff([[0.022, -0.02], [0.012, 0.012], [0, 0.028], [-0.012, 0.012], [-0.022, -0.02]], 0.018, G, { rows: 4 }); w.puff([[0.010, -0.012], [0, 0.014], [-0.010, -0.012]], 0.022, 0xffb3b3, { rows: 2 }); });
    const z = plate(q, 0.052, G, 0xfffaf0); hands(q, z - 0.002, 0.030, D);
    // Its face lies round the hands.
    for (const s of [-1, 1]) { q.ball(s * 0.027, 0.000, z, 0.0062, 0.0082, 0.003, D, { seg: 7 }); for (const y of [-0.014, -0.022]) box(q, s * 0.0325, y, z, 0.020, 0.0030, 0.0025, D, { rz: s * (y + 0.018) * 24 }); }
    q.ball(0, -0.0175, z, 0.0066, 0.0048, 0.0036, 0xff7f86, { seg: 7 });
  });
  M.watch_gold = watch((u, v, i) => (i % 2 ? 0xf6c04a : 0xdf942c), q => {
    const z = plate(q, 0.052, 0xf6c04a, 0x3f5a9c); for (let i = 0; i < 12; i++) box(q, sin(i / 12 * TAU) * 0.034, cos(i / 12 * TAU) * 0.034, z, 0.004, i % 3 ? 0.005 : 0.010, 0.003, 0xffe8a0, { rz: -i / 12 * TAU }); hands(q, z - 0.001, 0.035, 0xfff3c4, 0.0068);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; q.ball(sin(a) * 0.050, cos(a) * 0.050, -0.013, 0.0092, 0.0092, 0.0075, i % 3 ? 0xffd97a : 0xfffaf0, { seg: 6 }); }
    q.ball(-0.060, 0, -0.009, 0.009, 0.009, 0.009, 0xdf942c, { seg: 7 });
  }, { h: 0.040 });

  // ---------- gloves ----------
  // The right one: the doll makes the left one of it.
  // What covers the hand from its tip up to the cuff, `up` off the skin; puffy: how much rounder it is than the hand.
  const shell = (g, up, color, o = {}) => {
    const L = ARM.ry + up * 0.8, end = acos(-CUFF / L), rows = o.rows || 6;
    return g.surf(o.seg || 20, rows + 1, (u, v) => {
      const a = u * TAU, j = round(v * (rows + 1)); if (j > rows) return onArm(a, CUFF + 0.002, -0.004);
      const t = j / rows * end, f = sin(t) * (1 + (o.puffy || 0) * sin(PI * j / rows)); return [sin(a) * (ARM.rx + up) * f, -L * cos(t), -cos(a) * (ARM.rz + up) * f];
    }, color, { loop: true });
  };
  // A thumb, in front; four short fingers side by side, the outer ones a little shorter.
  const thumb = (g, color, r = 0.027, up = 0) => { const p = T.picture ? 1 : 0, q = r * (1 + 0.35 * p); g.ball(-0.018, -0.104, -0.084 - up - 0.028 * p, q, q * 1.5, q * 0.92, color, { rx: 0.55, seg: 12 }); };
  const fingers = (g, color, up = 0) => [-0.055, -0.0185, 0.0185, 0.055].forEach((z, i) => g.ball(0, (i % 3 ? -0.160 : -0.147) - up, z * (1 + up * 4), 0.032 + up, 0.032, 0.0215 + up * 0.5, color, { seg: 10 }));

  M.gloves_white = glove(g => {
    const W = 0xfffcf4; shell(g, 0.009, W); fingers(g, W); thumb(g, W); cuff(g, CUFF, 0.024, 0.017, 0x7fc0ea, { seg: 20, belly: 0.004 });
    fixed(g, OUT, CUFF, 0.02, q => q.ball(0, 0, 0, 0.012, 0.012, 0.007, 0xffcf57, { seg: 7 }));
  });
  M.mittens_red = glove(g => {
    const R = 0xe8584c, W = 0xfff3df; shell(g, 0.014, (u, v, i, j) => (j === 4 ? W : R), { rows: 7, puffy: 0.05 }); thumb(g, R, 0.030, 0.006);
    // A knitted cuff, turned over.
    cuff(g, CUFF, 0.034, 0.022, W, { seg: 28, warp: (p, a) => { const q = 1 + 0.045 * cos(a * 14); return [p[0] * q, p[1], p[2] * q]; } });
  });
  M.gloves_garden = glove(g => {
    const G = 0x74b56a, L = 0xfff1cf; shell(g, 0.010, (u, v, i, j) => (j < 4 ? G : L)); fingers(g, G, 0.002); thumb(g, G, 0.028, 0.002); cuff(g, CUFF, 0.026, 0.017, 0xff9a72, { seg: 20 });
    // A little sprout printed on the back of the hand.
    fixed(g, OUT, -0.121, 0.013, q => { for (const w of [-1, 1]) q.group(0, -0.006, 0, { rz: w * 0.8 }, l => l.leaf(0.027, 0.0105, 0x4e9150, { thick: 0.008, seg: 5, rows: 3 })); });
  });
  M.gloves_rubber = glove(g => {
    const P = 0xff8fae; shell(g, 0.010, P); fingers(g, P, 0.002); thumb(g, P, 0.028, 0.002);
    // The cuff stands off and is rolled once.
    cuff(g, CUFF + 0.002, 0.030, 0.021, 0xffb6c8, { seg: 20, belly: -0.004 }); cord(g, CUFF + 0.018, 0.0075, 0.021, 0xf06f95, 20);
  });
  M.mittens_snow = glove(g => {
    const A = 0x6fb4e6, W = 0xfffcf4; shell(g, 0.015, A, { puffy: 0.05 }); thumb(g, A, 0.030, 0.007);
    for (let i = 0; i < 10; i++) g.ball(...onArm(i / 10 * TAU, CUFF + (i % 2 ? 0.003 : -0.003), 0.014), 0.026, 0.021, 0.026, W, { seg: 6 });
    fixed(g, OUT, -0.130, 0.024, q => { for (let i = 0; i < 3; i++) box(q, 0, 0, 0, 0.0085, 0.056, 0.008, W, { rz: i * PI / 3 }); for (let i = 0; i < 6; i++) q.ball(sin(i * PI / 3) * 0.028, cos(i * PI / 3) * 0.028, 0, 0.008, 0.008, 0.0055, W, { seg: 5 }); }, 0.2);
  });
  M.gloves_oven = glove(g => {
    const A = 0x6fc9b0; shell(g, 0.024, (u, v, i, j) => ((i + j) % 2 ? A : 0x9be0cc), { rows: 7, puffy: 0.04 }); thumb(g, A, 0.036, 0.012);
    cuff(g, CUFF + 0.002, 0.026, 0.030, 0xff8d70, { seg: 20, belly: 0.003 });
    fixed(g, OUT, -0.128, 0.032, q => q.puff(heart(0.029, 14), 0.013, 0xfff3df, { rows: 3 }));
    fixed(g, OUT + 0.9, CUFF + 0.022, 0.026, q => q.rod(ngon(7, a => [sin(a) * 0.012, 0.010 + cos(a) * 0.014, 0]), 0.0048, 0xff8d70, { closed: true, along: 8, seg: 4 }));
  });
  M.gloves_lace = glove(g => {
    const W = 0xfffcf4, L = 0xffd3da, P = 0xf0708f; shell(g, 0.007, (u, v, i, j) => ((i + j) % 2 ? W : L), { seg: 16 }); fingers(g, W, -0.002); thumb(g, W, 0.025);
    // A frill of scallops, with a ribbon drawn through it.
    const frill = (t, a) => { const c = 0.62 + 0.38 * abs(sin(a * 4)) ** 0.6; return onArm(a, CUFF + 0.003 + t * 0.026 * c, 0.008 + t * 0.026 * c); };
    g.surf(32, 1, (u, v) => frill(1 - v, u * TAU), W, { loop: true, flip: true }); g.surf(32, 1, (u, v) => frill(1 - v, u * TAU).map((x, q) => (q === 1 ? x - 0.003 : x)), L, { loop: true });
    cuff(g, CUFF, 0.013, 0.013, P, { seg: 20 });
    fixed(g, OUT, CUFF - 0.004, 0.020, q => { for (const w of [-1, 1]) q.ball(w * 0.018, 0.002, 0, 0.018, 0.013, 0.008, P, { seg: 7, rz: w * 0.3 }); q.ball(0, 0, -0.003, 0.0075, 0.0085, 0.0075, 0xc9506f, { seg: 6 }); });
  });
  M.gloves_boxing = glove(g => {
    const R = 0xdc4f56, W = 0xfff6e6; shell(g, 0.034, R, { rows: 7, puffy: 0.10, seg: 22 }); thumb(g, 0xc23d47, 0.042, 0.016);
    cuff(g, CUFF + 0.004, 0.040, 0.026, W, { seg: 22, belly: 0.004 });
    // Laces on the outside.
    fixed(g, OUT, CUFF + 0.004, 0.031, q => { for (const r of [-0.5, 0.5]) box(q, 0, 0, 0, 0.040, 0.0065, 0.006, 0x4f6ca8, { rz: r }); });
  });
  M.gloves_paws = k => { k.thumb = 0xf3a95c; glove(paws)(k); };
  const paws = g => {
    const F = 0xf3a95c, W = 0xfff3df, P = 0xff8f9f; shell(g, 0.024, (u, v, i, j) => (j < 3 ? W : j === 4 || j === 6 ? 0xd98a43 : F), { rows: 7, puffy: 0.07, seg: 16 });
    // Round toes with a pad under each, and a big pad on the palm.
    [-0.062, -0.0215, 0.0215, 0.062].forEach((z, i) => { const y = i % 3 ? -0.170 : -0.153; g.ball(0, y, z, 0.043, 0.034, 0.0265, W, { seg: 9 }); g.ball(0, y - 0.024, z, 0.021, 0.0145, 0.0145, P, { seg: 5 }); });
    g.ball(-0.090, -0.118, 0, 0.018, 0.028, 0.038, P, { seg: 8 });
    for (let i = 0; i < 9; i++) fixed(g, (i + 0.5) / 9 * TAU, CUFF, 0.022, q => q.ball(0, 0, 0, 0.040, 0.020, 0.016, F, { seg: 5 }));
  };

  // ---------- belts ----------
  // y: from the middle of the belt, a little above the ring where the trousers end.
  const onWaist = (a, y = 0, up = 0) => { const p = T.onWaist(a, y + 0.008, up + 0.004), s = T.picture ? 0.78 : 1; return [p[0] * s, p[1], p[2] * s]; };
  const pinned = (k, a, y, up, make, spin = 0) => k.group(...onWaist(a, y, up), { ry: -a }, q => q.group(0, 0, 0, { rz: spin }, make));
  const belt = (k, h, up, color, mid = []) => {
    const cut = [[-0.012, -h / 2], [up - 0.003, -h / 2], [up, -h / 2 + 0.005], ...mid, [up, h / 2 - 0.005], [up - 0.003, h / 2], [-0.012, h / 2]], n = cut.length - 1;
    return k.surf(40, n, (u, v) => { const [d, y] = cut[round(v * n)]; return onWaist(u * TAU, y, d); }, color, { loop: true });
  };
  const piping = (k, y, r, color) => { for (const s of [-1, 1]) k.rod(ngon(40, a => onWaist(a, s * y, 0.010)), r, color, { closed: true, along: 40, seg: 4 }); };
  const stitched = (k, y, up, color, n = 26) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) k.group(...onWaist((i + 0.5) / n * TAU, s * y, up), { ry: -(i + 0.5) / n * TAU }, q => box(q, 0, 0, 0, 0.034, 0.0055, 0.004, color)); };
  M.belt_brown = k => {
    const A = 0xa7663c, G = 0xf2c25c; belt(k, 0.056, 0.014, A); stitched(k, 0.019, 0.0145, 0xf6dcae);
    pinned(k, 0, 0, 0.022, q => {
      q.rod(ngon(20, a => [abs(cos(a)) ** 0.35 * Math.sign(cos(a)) * 0.046, abs(sin(a)) ** 0.35 * Math.sign(sin(a)) * 0.037, 0]), 0.0098, G, { closed: true, along: 28, seg: 6 });
      q.rod([[0.044, 0, -0.004], [-0.046, 0, -0.012]], 0.0065, 0xdf942c, { along: 1, seg: 6 });
    });
    pinned(k, -0.34, 0, 0.018, q => box(q, 0, 0, 0, 0.022, 0.066, 0.012, 0x84492c)); for (const a of [-0.50, -0.62, -0.74]) pinned(k, a, 0, 0.0145, q => q.ball(0, 0, 0, 0.0065, 0.0065, 0.003, 0x6d3f26, { seg: 6 }));
  };
  M.belt_rope = k => {
    const A = 0xf0d49a, D = 0xc4924c;
    // Two turns of it: what is twisted lies aslant.
    for (const y of [-0.015, 0.015]) k.surf(6, 60, (u, v) => { const b = -u * TAU; return onWaist(v * TAU + 0.07 * sin(b), y + sin(b) * 0.0165, 0.010 + cos(b) * 0.0165); }, (u, v, i, j) => (j % 4 ? A : D), { loop: true, closed: true });
    pinned(k, 0.42, 0, 0.030, q => {
      q.rod(ngon(9, a => [sin(a) * 0.026, cos(a) * 0.030, -0.004 * cos(a * 2)]), 0.0165, A, { closed: true, along: 14, seg: 6 }); q.ball(0, 0, 0, 0.018, 0.020, 0.015, D, { seg: 8 });
      // Two short ends, frayed.
      for (const s of [-1, 1]) { q.rod([[s * 0.012, -0.022, 0], [s * 0.034, -0.038, -0.004], [s * 0.048, -0.054, -0.002]], 0.0125, A, { along: 5, seg: 6 }); q.ball(s * 0.052, -0.058, -0.002, 0.018, 0.015, 0.017, D, { seg: 7 }); }
    });
  };
  M.belt_ribbon = k => {
    const A = 0x6fbcec, W = 0xfffaf0; belt(k, 0.060, 0.012, (u, v, i, j) => (j === 3 ? W : A), [[0.0125, -0.008], [0.0125, 0.008]]);
    // The bow is behind, above the tail: that is where a doll is mostly seen from.
    pinned(k, PI, 0.010, 0.022, q => {
      for (const s of [-1, 1]) q.group(0, 0, 0, { ry: (s < 0 ? PI : 0) - s * 0.34, rz: s * 0.14 }, g => { g.loop(0.120, 0.054, 0.021, A, { lift: 0.10, seg: 12, rows: 8 }); });      // laid round the body: there may be a cape over it
      q.ball(0, 0, 0, 0.025, 0.031, 0.022, W, { seg: 10 });
    });
  };
  M.belt_flower = k => {
    const G = 0x6fae5c, L = 0x9ccb68, S = [[0xfffaf0, 0xffbe3c], [0xff9fb5, 0xfff0c0], [0xffd15c, 0xf08a4b], [0xb39aee, 0xfff0c0]], n = 10;
    for (const s of [0, PI]) k.rod(ngon(48, a => onWaist(a, 0.0105 * sin(a * 8 + s), 0.008 + 0.005 * cos(a * 8 + s))), 0.0085, s ? L : G, { closed: true, along: 48, seg: 3 });
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, [c, h] = S[i % 4];
      pinned(k, a, i % 2 ? -0.004 : 0.003, 0.014, q => bloom(q, i % 2 ? 0.036 : 0.046, 5, c, h), i * 0.4);
      pinned(k, a + PI / n, 0, 0.012, q => { for (const s of [-1, 1]) q.group(0, 0, 0, { rz: s + (i % 2) * 0.3 }, l => l.leaf(0.040, 0.013, s > 0 ? L : G, { thick: 0.008, seg: 4, rows: 2 })); });
    }
  };
  M.belt_star = k => {
    const G = 0xffcf4d; belt(k, 0.056, 0.014, 0x4f66ad); piping(k, 0.0285, 0.0052, 0xfff0c0);
    pinned(k, 0, 0, 0.022, q => { q.puff(star(0.078, 0.56, 5, 2), 0.034, G, { rows: 6, edge: 0.7 }); q.group(0, 0, -0.013, {}, w => w.puff(star(0.042, 0.56), 0.018, 0xfff3c4, { rows: 4 })); });
    for (let i = 1; i < 10; i++) pinned(k, i / 10 * TAU, 0, 0.0145, q => q.puff(star(0.0215, 0.5), 0.008, i % 2 ? 0xfffaf0 : G, { rows: 2 }));
  };
  M.belt_brush = k => {
    const A = 0xe9c98f, D = 0xb06f36, P = [0xf0705f, 0xffcf57, 0x59b7a4, 0x5a9ce0, 0xb79bea]; belt(k, 0.050, 0.013, A); stitched(k, 0.017, 0.0135, D, 14);
    // Pockets at the back, on either side of the tail, brushes in them with their bristles up and full of paint:
    // short and leaning in, so that there is room for them under a cape.
    const pocket = (a, list) => pinned(k, a, -0.004, 0.017, q => {
      q.group(0, 0, 0, { rx: 0.13 }, g => list.forEach(([x, c, h], i) => {
        g.rod([[x * 0.8, -0.02, 0.002], [x, h - 0.030, 0]], 0.0066, i % 2 ? 0xfff0c8 : 0x7f4a2c, { along: 1, seg: 5 }); cyl(g, x, h - 0.026, 0, 0.0085, 0.0085, 0.013, 0xf2c25c, { seg: 7 }); g.ball(x, h, 0, 0.0145, 0.0225, 0.0110, c, { seg: 8 });
      }));
      const w = 0.013 + list.length * 0.014; q.puff([[w, -0.032], [w, 0.016], [-w, 0.016], [-w, -0.032], [-w * 0.8, -0.040], [w * 0.8, -0.040]], 0.030, D, { rows: 5, edge: 0.4, cy: -0.012 }); box(q, 0, 0.005, -0.0145, 0.016 + list.length * 0.026, 0.0055, 0.003, 0xf6dcae);
    });
    pocket(PI - 0.45, [[-0.031, P[0], 0.056], [0.001, P[3], 0.070], [0.032, P[1], 0.052]]); pocket(PI + 0.43, [[-0.016, P[2], 0.064], [0.017, P[4], 0.052]]);
    // In front a palette is the buckle; and there is paint wherever it wiped its hands.
    pinned(k, 0, 0, 0.022, q => {
      q.puff(ngon(18, a => [cos(a) * 0.064 * (1 + 0.06 * cos(a * 2)), sin(a) * 0.048 * (1 + 0.10 * sin(a))]), 0.020, 0xfff1cf, { rows: 4, edge: 0.6 });
      P.forEach((c, i) => { const a = lerp(-0.35, 3.0, i / 4); q.ball(-cos(a) * 0.042, sin(a) * 0.029 + 0.001, -0.0095, 0.0110, 0.0100, 0.006, c, { seg: 7 }); }); q.ball(0.018, -0.020, -0.0085, 0.010, 0.008, 0.004, D, { seg: 7 });
    });
    [[0.62, P[3]], [-0.55, P[0]], [2.05, P[1]], [-2.0, P[2]]].forEach(([a, c], i) => pinned(k, a, i % 2 ? 0.006 : -0.006, 0.0135, q => { q.ball(0, 0, 0, 0.0145, 0.0120, 0.0035, c, { seg: 8 }); q.ball(0.017, 0.008, 0, 0.006, 0.0055, 0.003, c, { seg: 6 }); }));
  };
  M.belt_champion = k => {
    const G = 0xffcf4d, D = 0xdf942c, W = 0xfff3d0, S = 0x5a9ce0; belt(k, 0.078, 0.014, 0xc6464f); piping(k, 0.038, 0.0058, D);
    const disc = (q, w, h, n, d) => {
      q.puff(ngon(n * 4, (a, i) => { const f = 1 + 0.06 * [0, 0.7, 1, 0.7][i % 4]; return [cos(a) * w * f, sin(a) * h * f]; }), d, D, { rows: 3, edge: 0.6 });
      q.group(0, 0, -d * 0.32, {}, p => p.puff(ngon(16, a => [cos(a) * w * 0.84, sin(a) * h * 0.84]), d, G, { rows: 3, edge: 0.6 }));
    };
    pinned(k, 0, 0, 0.026, q => { disc(q, 0.118, 0.080, 10, 0.026); q.group(0, 0.004, -0.021, {}, p => p.puff(star(0.052, 0.54), 0.018, W, { rows: 4 })); for (const s of [-1, 1]) q.ball(s * 0.078, 0, -0.019, 0.0145, 0.0145, 0.009, S, { seg: 8 }); });
    for (const s of [-1, 1]) { pinned(k, s * 0.62, 0, 0.020, q => { disc(q, 0.040, 0.040, 5, 0.018); q.ball(0, 0, -0.014, 0.0165, 0.0165, 0.008, W, { seg: 8 }); }); pinned(k, PI + s * 0.62, 0, 0.018, q => { disc(q, 0.034, 0.034, 5, 0.016); q.ball(0, 0, -0.0125, 0.0135, 0.0135, 0.007, S, { seg: 7 }); }); }
    pinned(k, PI, 0.004, 0.022, q => { disc(q, 0.062, 0.046, 7, 0.020); q.group(0, 0, -0.015, {}, p => p.puff(star(0.032, 0.54), 0.012, W, { rows: 3 })); });
  };

  // ---------- capes ----------
  // Made with y from the floor, the neck at N.y. Cloth from the neck down the back: f(s, v, up). s: -1 … 1
  // across it, from the doll's right to its left; v: 0 at the hem … 1 at the neck. The arms stay in front of
  // it, the tail under it.
  const cape = make => k => k.group(0, -N.y, 0, {}, q => { if (T.picture) dummy(q); make(q); }), HEM = 0.306, TOP = 0.592, WIDE = 1.02;
  // The tailor's dummy, as round as the doll and with its arms.
  const dummy = k => {
    const L = 0xf7e3c0, W = 0xb97a3c, at = [[0, 0.170], [0.10, 0.172], [0.20, 0.186], ...[0.24, 0.29, 0.35, 0.42, 0.50, 0.56, 0.60, 0.64, 0.68].map(y => [RIG.body.at(y), y]), [0.05, 0.700], [0, 0.703]];
    k.turn(at, L, { circle: true, seg: 20 }); for (const s of [-1, 1]) k.ball(s * ARM.x, ARM.y, 0, ARM.rx, ARM.ry, ARM.rz, L, { rz: s * ARM.turn, seg: 12 });
    k.ball(0, 0.722, 0, 0.034, 0.030, 0.034, W, { seg: 8 }); cyl(k, 0, 0.12, 0, 0.022, 0.022, 0.12, W); cyl(k, 0, 0.055, 0, 0.10, 0.12, 0.026, W, { seg: 20 });
  };
  // How far out it hangs at a height: tucked under the collar, over the shoulders, then straight down; `room` for the tail.
  const CUT = [[0.592, 0.226], [0.566, 0.235], [0.540, 0.258], [0.500, 0.279], [0.440, 0.302], [0.360, 0.320], [0.300, 0.327], [0.180, 0.332]];
  const outAt = y => { let i = CUT.findIndex(p => p[0] <= y); if (i < 1) i = i ? CUT.length - 1 : 1; const [a, p] = CUT[i - 1], [b, q] = CUT[i]; return lerp(p, q, (y - a) / (b - a)); };
  const room = (y, a) => 0.056 * smooth((0.47 - y) / 0.20) * (1 - smooth((abs(away(a) - PI) - 0.15) / 0.80));
  // folds that open toward the hem, `deep` deep; edge(s): how much higher the hem is there.
  const cloth = ({ hem = HEM, folds = 5, deep = 0.010, wide = () => WIDE, edge = null } = {}) => (s, v, up = 0) => {
    const y = lerp(hem + (edge ? edge(s) : 0), TOP, v), a = PI + s * wide(v), r = outAt(y) + room(y, a) + (folds ? deep * cos(s * folds * PI) * (1 - v) ** 1.2 : 0) + up;
    return [sin(a) * r, y, -cos(a) * r];
  };
  // Hems: corners rounded off, h high; a shawl's point in the middle, its sides h higher.
  const corners = h => s => h * (1 - sqrt(1 - s * s)), point = h => s => h * abs(s) ** 1.25;
  // Its outside, its inside and the rounded edge between them. color: one, or (s, v, i, j) => one. smooth: it has
  // no folds, so that half as many points do for the inside.
  const drape = (k, f, color, lining, o = {}) => {
    const n = o.n || 24, m = o.m || 8, inside = o.smooth ? 2 : 1, th = o.th || 0.007, paint = typeof color === 'function' ? color : () => color;
    k.surf(n, m, (u, v) => f(u * 2 - 1, v, th), (u, v, i, j) => paint(u * 2 - 1, v, i, j)); k.surf(n / inside, m / inside, (u, v) => f(u * 2 - 1, v, -th), lining, { flip: true });
    const rim = []; for (let i = 0; i <= n; i++) rim.push([i / n * 2 - 1, 0]); for (let j = 1; j <= m; j++) rim.push([1, j / m]);
    for (let i = n - 1; i >= 0; i--) rim.push([i / n * 2 - 1, 1]); for (let j = m - 1; j > 0; j--) rim.push([-1, j / m]);
    const L = rim.length; k.surf(L, 2, (u, v) => {
      const [s, w] = rim[round(u * L) % L], e = round(v * 2) - 1, p = f(s, w, e * th); if (e) return p;
      const c = f(s * 0.98, lerp(w, 0.5, 0.03)), l = hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) || 1; return p.map((x, q) => x + (x - c[q]) / l * th);
    }, o.rim == null ? lining : o.rim, { loop: true });
  };
  // Something lying on it, its -z away from the cloth.
  const on = (k, f, s, v, up, make, spin = 0) => {
    const e = 0.01, V = (a, b) => new k.THREE.Vector3(...f(a, b, up)), X = V(s + e, v).sub(V(s - e, v)).normalize(), Y = V(s, v + e).sub(V(s, v - e)); Y.addScaledVector(X, -Y.dot(X)).normalize();
    const r = new k.THREE.Euler().setFromRotationMatrix(new k.THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y))); return k.group(...f(s, v, up), { rx: r.x, ry: r.y, rz: r.z }, q => q.group(0, 0, 0, { rz: spin }, make));
  };
  // Round the neck to the front: a collar turned down, open at the throat; flat enough for a scarf to lie over it.
  // gap: how far round each end is.
  const collar = (k, color, { gap = 0.42, drop = 0.044, n = 22, wave = null } = {}) => {
    const S = [[0.002, 0.004], [0.006, -0.012], [0.012, -drop - 0.005], [0.024, -drop], [0.023, -0.016], [0.014, 0.004], [0.002, 0.004]];
    k.surf(n, 6, (u, v) => {
      const a = gap + u * (TAU - 2 * gap), e = min(1, sin(PI * u) * 9), [r, y] = S[round(v * 6)], w = wave && y < -0.02 ? wave(a) : 0, R = N.r + (r + w) * lerp(0.7, 1, e);
      return [sin(a) * R, N.y - 0.004 + y * e - (1 - e) * 0.014 - w * 0.6, -cos(a) * R];
    }, color, { closed: true });
    for (const s of [-1, 1]) k.ball(sin(s * gap) * (N.r + 0.012), N.y - 0.022, -cos(gap) * (N.r + 0.012), 0.022, 0.024, 0.019, color, { seg: 8 });
  };
  // What holds it at the throat: a cord from one end of the collar to the other, and make(q) in the middle.
  const clasp = (k, color, make, gap = 0.42) => {
    k.rod([-1, -0.5, 0, 0.5, 1].map(t => { const a = t * gap, r = N.r + 0.013 + 0.007 * (1 - t * t); return [sin(a) * r, N.y - 0.026 - 0.014 * (1 - t * t), -cos(a) * r]; }), 0.0085, color, { along: 8, seg: 5 });
    k.group(0, N.y - 0.040, -(N.r + 0.024), {}, make);
  };

  M.cape_red = cape(k => {
    const A = 0xe4574c, G = 0xffd15c; drape(k, cloth({ folds: 4, edge: s => 0.105 * max(0, 1 - abs(s) / 0.5) + 0.035 * smooth((abs(s) - 0.6) / 0.4) }), (s, v, i, j) => (j === 0 ? G : A), 0xb9403c, { rim: G }); collar(k, A);
    clasp(k, G, q => q.ball(0, 0, 0, 0.026, 0.026, 0.014, G, { seg: 12 }));
  });
  M.cape_check = cape(k => {
    const G = 0x4f9a86, W = 0xfff1d6, X = mix(G, W, 0.5), R = 0xf0705f;
    const f = cloth({ folds: 0, edge: point(0.145) }); drape(k, f, (s, v, i, j) => { const a = (i >> 1) % 2, b = (j >> 1) % 2; return a && b ? G : a || b ? X : W; }, R, { n: 28, m: 8, smooth: true }); collar(k, R);
    for (let i = 0; i < 9; i++) { const [x, y, z] = f(i / 4.5 - 0.889, 0); k.ball(x, y - 0.010, z, 0.0095, 0.020, 0.0095, R, { seg: 6 }); }      // tassels
    clasp(k, 0xb97a3c, q => { q.group(0, 0, 0, { rx: PI / 2 }, w => cyl(w, 0, 0, 0, 0.027, 0.027, 0.014, 0xb97a3c, { seg: 12 })); for (const x of [-1, 1]) q.ball(x * 0.009, 0, -0.008, 0.0045, 0.0045, 0.003, 0xf6dcae, { seg: 5 }); });
  });
  M.cape_rain = cape(k => {
    const A = 0xffcf3f, D = 0xf0a823, W = 0xfff6dd, f = cloth({ hem: 0.330, folds: 3, deep: 0.007, edge: corners(0.055) }); drape(k, f, (s, v, i, j) => (j === 0 ? W : A), D, { rim: W }); collar(k, A, { drop: 0.036 });
    // The hood, thrown back.
    k.surf(18, 8, (u, v) => {
      const a = u * TAU, w = sin(v * PI), x = sin(a) * w * 0.150, y = -cos(v * PI) * 0.082, b = PI - x / 0.30, r = 0.272 + cos(a) * w * 0.058 + 0.16 * max(0, -y); return [sin(b) * r, 0.528 + y, -cos(b) * r];
    }, A, { loop: true });
    k.rod([-1, -0.6, 0, 0.6, 1].map(t => { const b = PI + t * 0.46, r = 0.316 - 0.022 * t * t; return [sin(b) * r, 0.572 + 0.026 * t * t, -cos(b) * r]; }), 0.0125, W, { along: 12, seg: 6 });
    // Raindrops.
    for (const [s, v, r] of [[-0.62, 0.42, 0.026], [0.18, 0.34, 0.030], [0.66, 0.54, 0.022], [-0.22, 0.17, 0.022], [0.52, 0.17, 0.025], [-0.7, 0.15, 0.020]])
      on(k, f, s, v, 0.009, q => { q.ball(0, -0.004, 0, r * 0.82, r, 0.006, 0x5fb4ea, { seg: 7 }); q.ball(0, r * 0.85, 0, r * 0.40, r * 0.6, 0.005, 0x5fb4ea, { seg: 5 }); });
    clasp(k, D, q => { for (const s of [-1, 1]) q.ball(s * 0.016, 0, 0, 0.0135, 0.019, 0.011, W, { seg: 8 }); });
  });
  M.cape_knit = cape(k => {
    const A = 0xf4a09a, W = 0xfff1d6, G = 0x6fb79c, f0 = cloth({ hem: 0.335, folds: 0, edge: s => corners(0.045)(s) + 0.012 * cos(s * PI * 7) });
    // Thick rows, each lying on the one below, with a zigzag knitted in.
    const f = (s, v, up = 0) => f0(s, v, up + (up > 0 ? 0.006 * abs(sin(v * PI * 6)) : 0)), zig = (i, j) => (j === 3 ? i % 4 < 2 : j === 4 && i % 4 > 1);
    drape(k, f, (s, v, i, j) => (j < 1 || j === 7 || zig(i, j) ? W : j === 6 || j === 8 ? G : A), 0xdf8a86, { rim: W, n: 28, m: 12, th: 0.009, smooth: true }); collar(k, W, { drop: 0.046, n: 32, wave: a => 0.004 * cos(a * 16) });
    clasp(k, G, q => {
      for (const s of [-1, 1]) { q.rod([[0, 0, 0], [s * 0.022, -0.030, -0.004], [s * 0.030, -0.066, 0.002]], 0.0062, G, { along: 4, seg: 5 }); q.fluff(s * 0.031, -0.084, 0.002, 0.025, s > 0 ? A : W, { seg: 9, rows: 6, amp: 0.12 }); }
      q.ball(0, 0, 0, 0.013, 0.013, 0.011, G, { seg: 7 });
    });
  });
  M.cape_leaf = cape(k => {
    const f = cloth({ hem: 0.366, folds: 0, edge: point(0.085) }), S = [0x6fae5c, 0x9ccb68, 0x57985a, 0xbddb78, 0x82b95f]; drape(k, f, 0x5f9a55, 0x4c8450, { n: 14, m: 6, smooth: true });
    // Leaves in rows like tiles, the lowest first, each row half a leaf aside.
    [[0.24, 7, 0.102], [0.54, 7, 0.098], [0.86, 6, 0.090]].forEach(([v, n, L], r) => {
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) / n * 2 - 1) * (r % 2 ? 0.92 : 0.98), c = S[(i * 2 + r * 3) % 5];
        on(k, f, s, v, 0.012 + 0.004 * (i % 2), q => { q.leaf(L, 0.046, c, { thick: 0.010, seg: 6, rows: 5, bend: 0.06 }); box(q, 0, L * 0.40, -0.0085, 0.0045, L * 0.62, 0.004, tone(c, 0.78), { rx: -0.05 }); }, PI + (i % 2 ? 0.10 : -0.08));
      }
    });
    collar(k, 0x82b95f, { drop: 0.028 });
    for (let i = 0; i < 9; i++) { const a = 0.55 + i / 8 * (TAU - 1.1); k.group(sin(a) * (N.r + 0.022), N.y - 0.002, -cos(a) * (N.r + 0.022), { ry: -a }, q => q.group(0, 0, 0, { rx: -0.55, rz: PI }, w => w.leaf(0.072, 0.031, S[i % 5], { thick: 0.010, seg: 6, rows: 4 }))); }
    clasp(k, 0x9a6a3c, q => { for (const s of [-1, 1]) q.ball(s * 0.014, -0.004, 0, 0.0165, 0.0165, 0.015, 0xe4574c, { seg: 8 }); q.group(0, 0.008, -0.004, { rz: 0.9 }, w => w.leaf(0.036, 0.013, 0x57985a, { thick: 0.007, seg: 5, rows: 3 })); });
  });
  // A crescent, open toward +x.
  const crescent = r => [...Array.from({ length: 9 }, (_, i) => { const a = lerp(0.95, TAU - 0.95, i / 8); return [cos(a) * r, sin(a) * r]; }), ...Array.from({ length: 7 }, (_, i) => { const a = lerp(TAU - 1.35, 1.35, (i + 0.5) / 7); return [r * 0.42 + cos(a) * r * 0.78, sin(a) * r * 0.82]; })];
  M.cape_star = cape(k => {
    const f = cloth({ folds: 4, deep: 0.008, edge: corners(0.12) }), A = 0x3f5296, Y = 0xffdf7a; drape(k, f, (s, v, i, j) => (j === 0 ? Y : A), 0x7d8fd6, { rim: Y }); collar(k, 0x5a6db8);
    on(k, f, -0.02, 0.62, 0.014, q => q.puff(crescent(0.068), 0.016, Y, { rows: 4, cx: -0.044, edge: 0.7 }), 0.35);
    [[0.42, 0.74, 0.026], [-0.48, 0.66, 0.031], [0.38, 0.36, 0.036], [-0.26, 0.28, 0.028], [-0.72, 0.40, 0.025], [0.76, 0.52, 0.026], [0.06, 0.19, 0.027], [-0.82, 0.80, 0.019]]
      .forEach(([s, v, r], i) => on(k, f, s, v, 0.012, q => q.puff(star(r, 0.5), 0.011, i % 3 ? 0xfffaf0 : Y, { rows: 2 }), i * 0.7));
    for (const [s, v] of [[0.2, 0.82], [-0.28, 0.84], [0.62, 0.68], [-0.74, 0.62], [-0.50, 0.38], [0.64, 0.28], [-0.54, 0.20], [0.86, 0.76]]) on(k, f, s, v, 0.009, q => q.ball(0, 0, 0, 0.0085, 0.0085, 0.004, 0xfffaf0, { seg: 5 }));
    clasp(k, Y, q => q.puff(star(0.036, 0.52), 0.018, Y, { rows: 4 }));
  });
  M.cape_royal = cape(k => {
    const f = cloth({ hem: 0.340, folds: 4, deep: 0.008, edge: corners(0.045) }), W = 0xfffaf0, G = 0xffcf4d; drape(k, f, 0xa8394f, 0xf6d9a2, { rim: W, n: 20 });
    // White fur all along the edge and over the shoulders, with dark tips.
    const n = 28, fur = 0.033; k.surf(6, n, (u, v) => {
      const p = f(v * 2 - 1, 0.03), a = u * TAU, w = round(v * n), q = fur * (w === 0 || w === n ? 0.35 : 1 + (w % 2 ? 0.08 : -0.06)), l = hypot(p[0], p[2]); return [p[0] + p[0] / l * cos(a) * q * 0.72, p[1] + sin(a) * q, p[2] + p[2] / l * cos(a) * q * 0.72];
    }, W, { loop: true, flip: true });
    for (const s of [-1, 1]) k.rod(Array.from({ length: 8 }, (_, i) => f(s, 0.04 + i / 7 * 0.86, 0.002)), 0.024, W, { along: 6, seg: 5 });
    collar(k, W, { drop: 0.048, n: 22, gap: 0.40, wave: a => 0.005 * cos(a * 14) });
    const tip = (p, a) => k.group(...p, { ry: -a }, q => q.ball(0, 0, 0, 0.0095, 0.0165, 0.0055, 0x5e4840, { seg: 4 }));
    for (let i = 0; i < 9; i++) { const s = (i - 4) / 4.4; tip(f(s, 0.03, 0.026), PI + s * WIDE); }
    for (let i = 0; i < 9; i++) { const a = 0.62 + i / 8 * (TAU - 1.24), r = N.r + 0.024; tip([sin(a) * r, N.y - (i % 2 ? 0.043 : 0.024), -cos(a) * r], a); }
    // A crown worked in gold.
    on(k, f, 0, 0.44, 0.012, q => {
      q.puff([[-0.060, -0.036], [0.060, -0.036], [0.074, 0.036], [0.037, 0.004], [0, 0.050], [-0.037, 0.004], [-0.074, 0.036]], 0.014, G, { rows: 3, cy: -0.012 });
      for (const [x, y] of [[-0.075, 0.042], [0, 0.056], [0.075, 0.042]]) q.ball(x, y, 0, 0.0125, 0.0125, 0.008, W, { seg: 7 }); box(q, 0, -0.025, -0.0068, 0.10, 0.009, 0.004, 0xdf942c);
    });
    clasp(k, G, q => { q.ball(0, 0, 0, 0.027, 0.027, 0.014, G, { seg: 12 }); q.ball(0, 0, -0.010, 0.0145, 0.0145, 0.010, 0x4f9a86, { seg: 8 }); }, 0.40);
  });
  M.cape_butterfly = cape(k => {
    // The outline of two pairs of wings: wide above, drawn in, round below, parted in the middle.
    const A = 0xffa14f, P = 0xff8a8f, D = 0x6a4a78, Y = 0xffe08c, n = 32, m = 10;
    const wide = v => (v > 0.40 ? lerp(0.76, 1.03, sin(PI * clamp((v - 0.40) / 0.60, 0, 1)) ** 0.7) : lerp(0.76, 0.96, sin(PI * clamp((0.40 - v) / 0.42, 0, 1)) ** 0.8));
    const f = cloth({ folds: 0, wide, edge: s => 0.070 * (1 - smooth(abs(s) / 0.26)) + 0.070 * smooth((abs(s) - 0.62) / 0.38) });
    drape(k, f, (s, v, i, j) => (i < 2 || i > n - 3 || j < 1 || i === 15 || i === 16 || j === 3 ? D : j > 3 ? A : P), 0xffcfa8, { rim: D, n, m, smooth: true });
    for (const s of [-1, 1]) {
      for (const [q, v, r, c] of [[0.54, 0.73, 0.042, Y], [0.28, 0.60, 0.024, Y], [0.50, 0.22, 0.036, 0x8fd0f4], [0.26, 0.28, 0.020, Y]]) on(k, f, s * q, v, 0.010, w => { w.ball(0, 0, 0, r, r * 1.12, 0.007, c, { seg: 7 }); if (r > 0.03) w.ball(0, 0, -0.005, r * 0.46, r * 0.5, 0.0055, D, { seg: 6 }); }, s * 0.3);
      for (const [q, v] of [[0.94, 0.62], [0.94, 0.78], [0.94, 0.24], [0.58, 0.035]]) on(k, f, s * q, v, 0.009, w => w.ball(0, 0, 0, 0.0115, 0.0115, 0.005, 0xfffaf0, { seg: 5 }));
    }
    collar(k, D, { drop: 0.030 });
    clasp(k, D, q => { for (const s of [-1, 1]) { q.ball(s * 0.020, 0.008, 0, 0.019, 0.016, 0.008, A, { seg: 6, rz: s * 0.5 }); q.ball(s * 0.015, -0.012, 0, 0.0135, 0.0125, 0.008, P, { seg: 6 }); } q.ball(0, 0, -0.004, 0.0062, 0.020, 0.0075, D, { seg: 6 }); });
  });
  });
})(window.Hall);
