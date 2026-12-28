// Hall.folkBody, three more (2026-12-28): how the postie, the lamplighter and the retired sea diver look and move. The agreement
// is js/hall-picnic-plan.js; what a body is and can do is js/hall-folk-body.js, whose tables this file adds to. Needs that one.
//
//   sopo       a postie's red cap and tie, a big bag of letters across the back. Always on its way, and always to the wrong door
//   byeol      a hooded cape as blue as the night, open in front and no longer than the waist; its lantern on a stick across the back. Sleepy
//   mulgyeol   the white cotton jacket and dark trousers they dived in before there was rubber, a cloth round the head, the large one-windowed diving mask pushed up on it, a net bag with its float (테왁) across the
//              back. In no hurry at all: it has gone down into the sea ten thousand times. What it has is what haenyeo have: no air tanks
//
// What each of them carries on its back it also takes into its hands: meanwhile it is not on the back (look.away).
"use strict";
(function (H) {
  if (!H.folkBody || !H.folkBody.more) return;      // an older js/hall-folk-body.js, for a moment after a release
  H.folkBody.more(({ LOOKS, TOOLS, DO, STAND, LIVELY, MORE, some, hill, part, wave, onBody, T, SMALL }) => {
    const { TAU, clamp, lerp, smooth, ease } = H.util, { sin, cos, abs, min, max, floor, sqrt, sign, round, PI } = Math, RIG = H.RIG, HEAD = RIG.head.y, NECK = RIG.neck.y;
    const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A band across the breast from over one shoulder to the other hip: [azimuth, height] …
    const strap = (k, pts, wide, color, up = 0.014, along = 28) => k.strap(pts.map(([a, y]) => onBody(a, y, up)), wide, 0.014, color, { along });
    const lathe = (k, pts, color, o = {}) => k.add(new k.THREE.LatheGeometry(pts.map(p => new k.THREE.Vector2(p[0], p[1])), o.seg || 14), color, 0, 0, 0, o);
    const loop = (k, y, R, r, color, o = {}) => { const g = new k.THREE.TorusGeometry(R, r, o.tube || 6, o.seg || 22); g.rotateX(-PI / 2); return k.add(g, color, 0, y, 0, o); };

    // ==================== what they wear ====================
    // ---- the postie ----
    const RED = 0xe8604f, DEEP = 0xc94c40, PAPER = 0xfffaf0, TAN = 0xd99a52, BROWN = 0xb0733a, NAVY = 0x46608f, PEAK = 0x37507d;
    const cap = k => k.group(0, 0, 0, { rx: 0.07, rz: 0.10 }, g => {
      const r = T.girth(0.19), peak = low => (u, v) => { const a = (0.5 - u) * 2.1, q = sqrt(max(0, 1 - (a / 1.05) ** 2)), R = r + 0.018 + 0.150 * v * q; return [sin(a) * R, 0.166 - low - 0.075 * v * q, -cos(a) * R * 0.97]; };
      g.turn(T.soft([[r + 0.004, 0.155, 0], [r + 0.024, 0.162], [r + 0.022, 0.236], [r + 0.050, 0.300, 0.05], [r + 0.012, 0.372, 0.06], [0.200, 0.412], [0, 0.420]], 0.03, 3), null, { seg: 40, paint: (x, y) => (y < 0.238 ? PAPER : RED) });
      g.surf(20, 4, peak(0), NAVY); g.surf(20, 4, peak(0.012), PEAK, { flip: true }); g.rod(Array.from({ length: 13 }, (_, i) => peak(0.006)(i / 12, 1.013)), 0.0085, PEAK, { along: 24, seg: 6 });
      // an envelope for a badge
      g.pin(0, r + 0.052, 0.290, 0.12, q => q.group(0, 0, 0, { ry: PI }, b => { b.block(0, 0, 0, 0.118, 0.080, 0.014, 0.010, PAPER); for (const s of [-1, 1]) b.rod([[s * 0.052, 0.033, -0.009], [0, -0.006, -0.010]], 0.0045, 0xe9b04a, { along: 1, seg: 5 }); b.group(0, -0.006, -0.010, {}, h => h.puff(T.heart(0.015, 14), 0.008, RED, { rows: 2 })); }));
      g.ball(0, 0.424, 0, 0.026, 0.014, 0.026, DEEP, { seg: 12 });
    });
    const tie = k => { T.band(k, PAPER, { h: 0.056 }); T.wear(k, 0, -0.030, 0.040, g => { g.ball(0, 0, 0, 0.030, 0.026, 0.022, NAVY, { seg: 12 }); for (const s of [-1, 1]) g.group(s * 0.012, -0.020, -0.002, { rz: s * 0.30 }, q => q.puff([[-0.030, -0.096], [0, -0.120], [0.030, -0.096], [0.016, 0.004], [-0.016, 0.004]], 0.016, NAVY, { cy: -0.055, rows: 3 })); }); };
    // The letters: some neatly, some not. Their flap toward -z; whom they are for on the other side.
    const SEALS = [0xf58f78, 0x86c98a, 0x7cb8ea, 0xffc94a, 0xb79be6];
    const letter = (k, w, h, seal, stamp, written = true) => {
      k.block(0, 0, 0, w, h, 0.010, 0.004, PAPER); for (const s of [-1, 1]) k.rod([[s * w * 0.46, h * 0.44, -0.006], [0, -h * 0.02, -0.007]], 0.0026, 0xd8c4a0, { along: 1, seg: 4 }); k.group(0, -h * 0.02, -0.008, {}, g => g.puff(T.heart(h * 0.14, 14), 0.008, seal, { rows: 2 }));
      if (written) { const flat = (x, y, a, b, c) => k.add(new k.THREE.BoxGeometry(a, b, 0.003), c, x, y, 0.0055); flat(-w * 0.34, h * 0.27, h * 0.24, h * 0.28, stamp); for (const [y, l] of [[0.02, 0.44], [-0.14, 0.52], [-0.30, 0.34]]) flat(w * 0.16, h * y, w * l, h * 0.045, 0xb9b2c4); }
    };
    const satchel = (k, full) => {      // its middle at 0, its lid toward +z
      const Y = [0.128, 0.140, 0.120, 0.050, -0.030, -0.052], Z = [-0.034, 0.030, 0.076, 0.085, 0.085, 0.082], lid = up => (u, v) => { const x = (0.5 - u) * 0.392, i = round(v * 5); return [x, Y[i] + (i === 5 ? 0.10 * abs(x) : 0) - (i < 2 ? up : 0), Z[i] - up]; };
      k.block(0, 0, 0, 0.380, 0.250, 0.130, 0.036, TAN); k.block(0, -0.112, 0, 0.350, 0.030, 0.118, 0.012, BROWN); k.surf(14, 5, lid(0), 0xe7ae66, { flip: true }); k.surf(14, 5, lid(0.012), BROWN);
      if (full) for (const [i, [x, y, a, w]] of [[-0.110, 0.140, 0.16, 0.13], [-0.020, 0.165, -0.10, 0.15], [0.075, 0.145, 0.10, 0.13], [0.128, 0.126, -0.30, 0.11]].entries()) k.group(x, y, -0.026 - i * 0.012, { rz: a }, g => letter(g, w, 0.100, SEALS[i], SEALS[(i + 2) % 5], false));
      k.group(0, 0.030, 0.090, {}, g => { g.block(0, 0, 0, 0.150, 0.096, 0.010, 0.006, PAPER); for (const s of [-1, 1]) g.rod([[s * 0.068, 0.040, 0.006], [0, -0.008, 0.008]], 0.0045, RED, { along: 1, seg: 5 }); }); k.ball(0, -0.058, 0.090, 0.018, 0.018, 0.010, 0xffcf57, { seg: 10 });
    };
    const bagOn = k => k.group(0.015, 0.405, 0.392, { rz: 0.10, rx: -0.06 }, g => satchel(g, true));
    const bagStrap = k => { strap(k, [[2.70, 0.545], [2.20, 0.572], [1.65, 0.575], [1.00, 0.545], [0.30, 0.480], [-0.50, 0.400], [-1.30, 0.350], [-2.10, 0.345], [-2.60, 0.372]], 0.046, BROWN); const p = onBody(0.42, 0.492, 0.026); k.group(...p, { ry: -0.42, rz: -0.62 }, g => g.block(0, 0, 0, 0.040, 0.062, 0.012, 0.005, 0xffcf57)); };

    // ---- the lamplighter ----
    const NIGHT = 0x3f4f9c, DUSK = 0x5c70c4, GOLD = 0xffdc78;
    const hood = k => {
      const edge = a => Math.acos(clamp((0.150 - 0.345 * smooth((T.away(a) - 0.62) / 1.25)) / RIG.head.ry, -1, 1));
      k.hood(edge, (a, w) => 0.030 + 0.012 * smooth(w * 2), null, { seg: 52, rows: 16, tint: (u, v) => T.mix(DUSK, NIGHT, smooth(v * 1.5)), warp: (x, y, z) => { const q = smooth((y - 0.18) / 0.24); return [x, y + 0.055 * q * q, z + 0.060 * q]; } });
      k.rod(T.ngon(44, a => T.onHead(a, edge(a) - 0.02, 0.026)), 0.0195, GOLD, { closed: true, along: 52, seg: 6 });
      // its tip bends over to one side, a star at the end of it
      k.rod([[0, 0.420, 0.070], [-0.030, 0.510, 0.100], [-0.120, 0.565, 0.130], [-0.225, 0.530, 0.150], [-0.275, 0.455, 0.155]], t => lerp(0.135, 0.022, smooth(t * 1.25)), NIGHT, { along: 16, seg: 14 }); k.group(-0.283, 0.402, 0.156, { rz: 0.2 }, g => g.puff(T.star(0.062, 0.52), 0.034, GOLD, { rows: 4 }));
      for (const [a, t, r, i] of [[2.55, 0.95, 0.034, 0], [-2.70, 1.25, 0.028, 1], [1.70, 0.80, 0.026, 1], [-1.65, 1.00, 0.032, 0], [3.05, 1.62, 0.026, 1], [-2.15, 0.62, 0.022, 0]]) k.sit(a, t, 0.047, a, g => g.group(0, 0, 0, { rx: -PI / 2 }, q => q.puff(T.star(r, 0.5), 0.012, i ? PAPER : GOLD, { rows: 2 })));
    };
    // The cape: from the collar over the shoulders and down the back, its hem at the waist; the arms are in front of it.
    const CUT = [[0.592, 0.228], [0.566, 0.240], [0.540, 0.262], [0.500, 0.284], [0.440, 0.306], [0.360, 0.324], [0.330, 0.328]];
    const outAt = y => { let i = CUT.findIndex(p => p[0] <= y); if (i < 1) i = i ? CUT.length - 1 : 1; const [a, p] = CUT[i - 1], [b, q] = CUT[i]; return lerp(p, q, (y - a) / (b - a)); };
    const cloth = (s, v, up) => { const y = lerp(0.345 + 0.085 * (1 - sqrt(1 - s * s)), 0.592, v), a = PI + s * 1.10, r = outAt(y) + 0.012 * cos(s * 4 * PI) * (1 - v) ** 1.2 + up; return [sin(a) * r, y, -cos(a) * r]; };
    const cape = k => {
      k.surf(30, 7, (u, v) => cloth(u * 2 - 1, v, 0.007), (u, v, i, j) => (j === 0 ? GOLD : NIGHT)); k.surf(15, 4, (u, v) => cloth(u * 2 - 1, v, -0.006), DUSK, { flip: true });
      k.rod(Array.from({ length: 17 }, (_, i) => cloth(clamp(i / 8 - 1, -0.998, 0.998), 0, 0)), 0.0085, GOLD, { along: 32, seg: 5 }); for (const s of [-1, 1]) k.rod([0, 0.33, 0.66, 1].map(v => cloth(s * 0.998, v, 0)), 0.0085, GOLD, { along: 6, seg: 5 });
      for (const [s, v, r, i] of [[0.42, 0.66, 0.028, 0], [-0.48, 0.52, 0.034, 1], [0.02, 0.36, 0.030, 1], [-0.80, 0.74, 0.022, 0], [0.80, 0.40, 0.026, 1]]) { const p = cloth(s, v, 0.012), a = Math.atan2(p[0], -p[2]); k.group(...p, { ry: -a, rz: s * 2 }, g => g.puff(T.star(r, 0.5), 0.012, i ? PAPER : GOLD, { rows: 2 })); }
    };
    const clasp = k => { T.band(k, DUSK, { h: 0.060 }); T.wear(k, 0, -0.050, 0.046, g => g.puff(T.star(0.050, 0.52), 0.026, GOLD, { rows: 4 })); };
    // The lantern: its ring at 0, hanging down. The stick has a hook for it.
    const FLAME = 0.112;
    const lantern = k => {
      loop(k, -0.012, 0.012, 0.0035, 0x8b5a3b, { rx: PI / 2, seg: 10, tube: 4 }); lathe(k, [[0.066, -0.064], [0.042, -0.038], [0.012, -0.023], [0, -0.021]], 0xf58f78, { seg: 10 });
      k.ball(0, -FLAME, 0, 0.042, 0.050, 0.042, 0xffe9a8, { seg: 12 }); lathe(k, [[0, -0.180], [0.052, -0.180], [0.054, -0.168], [0.042, -0.160], [0, -0.160]], 0x8b5a3b, { seg: 10 });
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.rod([[sin(a) * 0.050, -0.065, cos(a) * 0.050], [sin(a) * 0.046, -0.166, cos(a) * 0.046]], 0.0044, 0x8b5a3b, { along: 1, seg: 4 }); }
    };
    const HANG = [-0.515, 0.780, 0.300];      // where it hangs while the stick is on its back
    const stickOn = k => { const a = [0.300, 0.300, 0.385], b = [-0.470, 0.795, 0.345]; k.rod([a, a.map((x, i) => lerp(x, b[i], 0.5) + (i === 1 ? 0.012 : 0)), b, [-0.505, 0.812, 0.325], HANG], 0.0125, 0xb77f45, { along: 14, seg: 7 }); k.ball(...a, 0.019, 0.019, 0.019, GOLD, { seg: 8 }); k.group(...HANG, {}, lantern); };
    const stickStrap = k => strap(k, [[-2.35, 0.545], [-1.85, 0.575], [-1.20, 0.560], [-0.50, 0.500], [0.30, 0.420], [1.10, 0.362], [1.90, 0.345]], 0.030, 0x8d6bb8);

    // ---- the sea diver ----
    const COTTON = 0xfffaf0, RUBBER = 0x45505f, GLASS = 0xaee0f2, FLOAT = 0xff9447, ROPE = 0xe6cf9f;
    const headCloth = k => {
      const edge = a => Math.acos(clamp((0.128 - 0.250 * smooth((T.away(a) - 0.70) / 1.30)) / RIG.head.ry, -1, 1));
      k.hood(edge, (a, w) => 0.022 + 0.014 * smooth(w * 2) + 0.003 * sin(a * 9) * (1 - w), null, { seg: 50, rows: 13, tint: (u, v) => (v > 0.30 && v < 0.40 ? 0x8fc7e6 : COTTON) });
      // tied behind, two ends
      k.sit(PI, edge(PI) - 0.10, 0.045, 0, g => { g.ball(0, 0, 0, 0.046, 0.034, 0.038, COTTON, { seg: 12 }); for (const s of [-1, 1]) g.group(s * 0.020, 0.004, 0.016, { ry: s * 0.55, rx: -0.10 }, q => q.group(0, 0, 0, { rx: PI / 2 }, l => l.puff([[-0.018, 0], [0.018, 0], [0.042, 0.115], [0, 0.098], [-0.042, 0.115]], 0.018, s > 0 ? COTTON : 0xf4ecdc, { cy: 0.05, rows: 3 }))); });
    };
    // One window for both eyes and the nose, as the masks of the haenyeo have it, pushed up onto the forehead. It looks toward -z.
    const oval = (n, a, b, e = 0.62) => T.ngon(n, w => { const c = cos(w), s = sin(w); return [sign(c) * abs(c) ** e * a, sign(s) * abs(s) ** e * b]; });
    const mask = k => {
      const O = oval(30, 0.176, 0.094), bent = x => 0.9 * x * x; k.rod(O.map(([x, y]) => [x, y, 0.010 + bent(x)]), 0.0235, RUBBER, { closed: true, along: 44, seg: 8 }); k.rod(O.map(([x, y]) => [x * 0.96, y * 0.94, -0.014 + bent(x)]), 0.0085, 0xd7dee4, { closed: true, along: 44, seg: 5 });
      k.surf(14, 6, (u, v) => { const x = (0.5 - u) * 2, y = v * 2 - 1, X = x * 0.166 * sqrt(1 - y * y * 0.24), Y = y * 0.086 * sqrt(1 - x * x * 0.30); return [X, Y, -0.004 + bent(X)]; }, null, { tint: (u, v) => T.mix(0xf6fdff, 0x7cc4e6, smooth(abs((u - 0.5) * 1.6 + (v - 0.5) * 0.9 + 0.18) / 0.20 - 0.35)), flip: true });
    };
    const maskOn = k => {
      const t = 0.80, p = T.onHead(0, t, 0.056); k.group(...p, { rx: PI / 2 - t + 0.10, scale: [1.18, 1.18, 1.18] }, mask);
      // the band of rubber that holds it, round the back of the head
      k.strap([0.42, 0.75, 1.2, 1.7, 2.25, 2.8, PI, -2.8, -2.25, -1.7, -1.2, -0.75, -0.42].map(a => T.onHead(a, lerp(0.86, 1.38, smooth((T.away(a) - 0.4) / 2.2)), 0.047)), 0.040, 0.013, RUBBER, { along: 48 });
    };
    const net = (k, R, L, n = 9, r = 0.0052) => {      // from its ring downward
      loop(k, 0, R, 0.012, 0xc98f50, { seg: 26, tube: 6 }); const at = (a, v) => { const q = R * (1 + 0.16 * sin(PI * v)) * sqrt(max(0, 1 - v ** 2.6)); return [sin(a) * q, -L * v, -cos(a) * q]; };
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) k.rod([0, 0.25, 0.5, 0.75, 0.97].map(v => at(i / n * TAU + s * v * 1.5, v)), r, ROPE, { along: 6, seg: 3, open: true });
    };
    const float = (k, r) => { k.ball(0, 0, 0, r, r * 0.92, r, FLOAT, { seg: 20 }); for (const a of [0, 1, 2]) loop(k, 0, r * 0.995, 0.0065, ROPE, { rx: PI / 2, ry: a * PI / 3, scale: [1, 0.93, 1], seg: 24, tube: 4 }); loop(k, 0, r, 0.0065, ROPE, { seg: 24, tube: 4 }); };
    // Two turban shells and some seaweed.
    const catchOf = k => {
      for (const [x, y, z, a] of [[-0.040, -0.115, 0.010, 0.4], [0.045, -0.125, -0.012, -0.5]]) k.group(x, y, z, { rz: a }, g => { lathe(g, [[0.010, -0.034], [0.036, -0.010], [0.026, 0.018], [0.013, 0.036], [0, 0.052]], 0x9c8468, { seg: 9 }); g.ball(0.012, -0.018, -0.024, 0.016, 0.014, 0.010, 0xf3d9b0, { seg: 7 }); });
      for (const [x, a] of [[-0.005, 0.2], [0.020, -0.3]]) k.group(x, -0.150, 0.030, { rz: a, rx: 0.3 }, g => g.leaf(0.130, 0.024, 0x6f8f5a, { thick: 0.008, seg: 6, rows: 5 }));
    };
    const tewakOn = k => k.group(0.030, 0.475, 0.432, { rz: 0.14 }, g => { g.group(0, -0.005, 0.004, {}, q => { net(q, 0.128, 0.200, 8); catchOf(q); }); g.group(0, 0.080, 0, {}, q => float(q, 0.126)); });
    const ropeOver = k => k.rod([[2.75, 0.520], [2.20, 0.565], [1.60, 0.578], [0.95, 0.545], [0.25, 0.478], [-0.55, 0.400], [-1.35, 0.350], [-2.15, 0.340], [-2.70, 0.360]].map(([a, y]) => onBody(a, y, 0.024)), 0.0125, ROPE, { along: 34, seg: 6 });
    // The white cotton jacket (물적삼) is the paint of its body: here are its collar, how it is closed, and the buttons on the shoulder.
    const collar = k => T.band(k, 0xf3ead6, { h: 0.056 });
    const jacket = k => {
      k.rod([[0.06, 0.566], [0.16, 0.520], [0.24, 0.460], [0.28, 0.400], [0.29, 0.352]].map(([a, y]) => onBody(a, y, 0.004)), 0.0065, 0x8fc7e6, { along: 16, seg: 5 });
      for (const [a, y] of [[0.27, 0.518], [0.35, 0.458], [0.39, 0.398]]) k.ball(...onBody(a, y, 0.006), 0.015, 0.015, 0.009, 0x45505f, { seg: 9 });
    };

    const hang = (x, y) => { const a = 1 - smooth((y - 0.43) / 0.12), b = a * (1 - smooth((y - 0.22) / 0.20)); return ['trunk', 1 - a, 'cape', a - b, 'hem', b]; };
    Object.assign(LOOKS, {
      sopo: { skin: 'peach', hands: null, paint: { colors: ['#46608f', '#ff9a86'], of: 2 }, wears: [['head', HEAD, cap], ['trunk', NECK, tie], ['trunk', 0, bagStrap], ['trunk', 0, bagOn]], away: ['mail'] },
      byeol: { skin: 'cream', hands: null, paint: { colors: ['#6a5aa8', '#f7d58a'], of: 2 }, wears: [['head', HEAD, hood], ['trunk', NECK, clasp], [hang, 0, cape], ['trunk', 0, stickStrap], ['trunk', 0, stickOn]], away: ['stick'] },
      mulgyeol: { skin: 'caramel', hands: null, paint: { colors: ['#3d4756', '#fff4de'], of: 2 }, wears: [['head', HEAD, headCloth], ['head', HEAD, maskOn], ['trunk', NECK, collar], ['trunk', 0, jacket], ['trunk', 0, ropeOver], ['trunk', 0, tewakOn]], away: ['net', 'tewak'] },
    });
    Object.assign(LIVELY, { sopo: 1.2, byeol: 0.75, mulgyeol: 0.85 });

    // ==================== what they hold ====================
    Object.assign(TOOLS, {
      letter(THREE) { return [[0, some(THREE, k => letter(k, 0.200, 0.136, RED, 0x7cb8ea))]]; },
      // the bag, open, and four letters
      mail(THREE) { return [[0, some(THREE, k => k.group(0, 0, 0, { ry: PI }, g => satchel(g, false)))], ...[0, 1, 2, 3].map(i => [1 + i, some(THREE, k => letter(k, 0.165, 0.112, SEALS[i], SEALS[(i + 2) % 5]))])]; },
      // the stick, held where 0 is, the lantern on its end, a cloth to rub it with, and a breath one can see (or sparks)
      stick(THREE) { return [[0, some(THREE, k => { k.rod([[0, -0.300, 0], [0.004, 0.100, 0], [0, 0.440, 0], [0, 0.468, -0.022], [0, 0.458, -0.050]], 0.0125, 0xb77f45, { along: 12, seg: 7 }); k.ball(0, -0.305, 0, 0.019, 0.019, 0.019, GOLD, { seg: 8 }); })], [1, some(THREE, lantern)],
        [2, some(THREE, k => k.puff(T.ngon(16, a => [cos(a) * 0.050, sin(a) * 0.042 * (1 + 0.16 * cos(a * 5))]), 0.020, 0xffd0c4, { rows: 3 }))], ...[0, 1, 2].map(i => [3 + i, some(THREE, k => k.ball(0, 0, 0, 0.022, 0.018, 0.020, 0xfff8e2, { seg: 8 }))])]; },
      // the bag alone, a needle of wood, the thread (one metre, to be shortened), and the float, laid down meanwhile
      net(THREE) { return [[0, some(THREE, k => net(k, 0.098, 0.165, 8, 0.0058))], [1, some(THREE, k => k.puff([[-0.008, -0.070], [0.008, -0.070], [0.011, 0.040], [0, 0.066], [-0.011, 0.040]], 0.010, 0xd49a5e, { rows: 2 }))], [2, some(THREE, k => k.add(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 5), 0xf0dcae, 0, 0.5, 0))], [3, some(THREE, k => k.group(0, 0.118, 0, {}, g => float(g, 0.126)))]]; },
      tewak(THREE) { return [[0, some(THREE, k => { float(k, 0.140); k.group(0, -0.095, 0, {}, g => net(g, 0.104, 0.105, 7)); })]]; },
    });

    // ==================== what they do ====================
    Object.assign(STAND, { address: 0.75, lamp: 0.70, snuff: 0.55 });
    const lay = (b, x, y, z, rx = 0, ry = 0, rz = 0) => { b.position.set(x, y, z); b.rotation.set(rx, ry, rz); }, gone = 1e-4;
    // The stick from the right hand toward a place, its lantern hanging straight down whatever it does; without one it stands upright.
    // slide: held that much further down, for a lamp high up.
    const holdStick = (c, to, on, slide = 0) => {
      const b = c.tb, h = c.hand(1), d = c.w.set(0.03, 1, -0.05).normalize(); if (to && on > 0) d.lerp(c.x.set(to.x - h.x, to.y + 0.16 - h.y, to.z - h.z).normalize(), on).normalize();
      h.addScaledVector(d, slide); b[0].position.copy(h); b[0].quaternion.setFromUnitVectors(c.UP, d); const sway = 0.10 * wave(c.u, 3.4) + 0.05 * wave(c.u, 5.3, 1); b[1].position.copy(c.x.set(0, 0.458, -0.050).applyQuaternion(b[0].quaternion).add(h)); b[1].rotation.set(sway * 0.6, 0, sway); for (let i = 2; i < 6; i++) b[i].scale.setScalar(gone);
    };
    const ASIDE = { x: 0.52, y: 0.95, z: -0.40 };      // not before its own face
    Object.assign(DO, {
      // For this door? It looks at the letter, at the door, at the letter. Ah: it had it upside down. For another door, then.
      address: { T: 10.4, tool: 'letter', at: [0, 0.9, -0.75], pose(c) {
        const { P, k, u } = c, up = hill(u, 1.5, 1.9, 2.6, 3.0) + hill(u, 5.4, 5.75, 6.5, 6.9), read = hill(u, 0, 0.6, 8.9, 9.7) * (1 - 0.6 * up), turn = part(u, 3.5, 4.3) * (1 - part(u, 9.9, 10.4)), oh = hill(u, 4.2, 4.45, 4.8, 5.3), no = hill(u, 6.9, 7.2, 8.3, 8.7), cap2 = hill(u, 7.1, 7.6, 8.6, 9.2), off = hill(u, 8.6, 9.1, 9.8, 10.4);
        c.spin = turn; const x = 0.012 * wave(u, 1.7), y = 0.560 + 0.030 * oh - 0.10 * up, on = k * max(read, 0.55), over = sin(PI * turn); c.L(on, x - 0.112, y, -0.430); c.R(on * (1 - cap2), x + 0.112 + 0.06 * over, y + 0.05 * over, -0.430); c.R(k * cap2, 0.370, 1.030 + 0.012 * wave(u, 13), -0.160); P.erx += 0.10 * k * cap2;
        P.bow += (0.22 * read - 0.20 * up - 0.12 * oh) * k; P.look += (0.10 * wave(u, 4.2) * read * (1 - up) + 0.34 * sin((u - 6.9) * 6.6) * no + 0.62 * off) * k; P.tilt += (0.24 * hill(u, 2.9, 3.4, 4.2, 4.6) - 0.10 * no) * k; P.tall += 0.030 * oh * k; P.y += 0.020 * oh * k * SMALL; P.lean += 0.10 * up * k; c.step(0.07 * hill(u, 6.8, 7.4, 8.8, 9.6)); P.turn -= 0.16 * off * k; P.wag += (0.4 + oh) * k;
      }, put(c) { const l = c.hand(-1); lay(c.tb[0], l.x + 0.108, l.y + 0.052, l.z - 0.026, -0.42 - c.P.lean, 0, PI * (1 - c.spin)); } },
      // Through the letters once more: this one goes there. Or there?
      sort: { T: 10.8, tool: 'mail', kneel: true, at: [0, 0.05, -0.50], eyes: false, pose(c) {
        const { P, k, u } = c, i = min(2, floor(u / 3.6)), q = u - i * 3.6, s = [1, -1, 1][i], take = hill(q, 0.0, 0.45, 0.60, 1.00), read = hill(q, 0.65, 1.10, 2.35, 2.75), back = hill(q, 2.40, 2.80, 2.95, 3.55), turn = part(q, 1.45, 1.85); Object.assign(c, { which: i, since: q, spin: turn });
        c.grab(-1, k, -0.185, 0.235, -0.440); c.grab(1, k * take, 0.045 * s, 0.300, -0.430); c.R(k * read, 0.110, 0.585, -0.445); c.grab(1, k * back, -0.105 * s, 0.300, -0.430);
        P.lean += (0.05 + 0.13 * take + 0.14 * back) * k; P.bow += (0.10 + 0.10 * take - 0.12 * read + 0.10 * back) * k; P.look += (0.16 * read * wave(q, 7) - 0.18 * s * back) * k; P.tilt += (0.20 * s * hill(q, 1.0, 1.4, 2.1, 2.4)) * k; P.bow += 0.14 * hill(q, 2.10, 2.22, 2.26, 2.40) * k; P.wag += 0.6 * k;
      }, put(c) {
        const b = c.tb, f = c.floor, q = c.since, held = q > 0.53 && q < 2.91, h = c.hand(1), up = hill(q, 0.6, 1.0, 2.5, 2.8); lay(b[0], 0, f + 0.130, -0.485, 0.10);
        for (let i = 0; i < 4; i++) {
          const l = b[1 + i], s = [1, -1, 1, 1][i], had = i < c.which || (i === c.which && q > 1), x = i === 3 ? -0.020 : had ? -0.105 * s : 0.045 * s;
          if (i === c.which && held) lay(l, h.x - 0.055 * up, h.y + 0.030 + 0.020 * up, h.z - 0.022, lerp(-0.1, -0.45, up) - c.P.lean, PI * c.spin * up, 0.10 * (1 - up)); else lay(l, x, f + 0.250 + 0.012 * i, -0.470 - 0.012 * i, 0, 0, [0.12, -0.10, 0.06, -0.16][i]);
        }
      } },
      // The letters are to stay dry. It does not matter about the postie.
      shield: { T: 7.2, tool: 'mail', eyes: false, pose(c) {
        const { P, k, u } = c, peep = hill(u, 3.4, 3.9, 4.8, 5.3), hug = 1 - 0.25 * peep, shake = wave(u, 24) * hill(u, 1.5, 1.7, 2.2, 2.5), hop = abs(wave(u, TAU / 1.8)) * (1 - peep);
        c.L(k, -0.060 + 0.02 * shake, 0.400, -0.520); c.R(k, 0.085 + 0.02 * shake, 0.320, -0.520); c.elbows(k, 0.13, -0.02, -0.06); P.lean += 0.22 * hug * k; P.bow += (0.14 - 0.44 * peep) * k; P.roll += (0.030 * shake + 0.035 * wave(u, TAU / 3.6)) * k; P.y += 0.010 * hop * k; P.tall -= 0.030 * k; P.look += 0.34 * peep * wave(u, 2.6) * k; P.tilt += (0.12 * wave(u, TAU / 3.6) * (1 - peep)) * k;
        P.shut = max(P.shut, 1.4 * hill(u, 5.4, 5.5, 6.2, 6.4) * k);
      }, put(c) { const b = c.tb, l = c.hand(-1), r = c.hand(1); lay(b[0], (l.x + r.x) / 2, (l.y + r.y) / 2 + 0.010, max(l.z, r.z) + 0.125, -c.P.lean - 0.04, 0, 0.10 + c.P.roll); for (let i = 1; i < 5; i++) b[i].scale.setScalar(gone); } },
      // Up with the light. Now wait, do not breathe… There.
      lamp: { T: 8.8, tool: 'stick', at: [0, 1.1, -0.70], pose(c) {
        const { P, k, u } = c, up = hill(u, 0.3, 1.5, 6.2, 7.4), wait = hill(u, 1.6, 2.2, 4.6, 5.0), yes = hill(u, 4.9, 5.15, 5.9, 6.3), h = clamp(c.at.y, 0.2, 1.8), high = clamp((h - 1.0) / 0.6, 0, 1), low = clamp((0.8 - h) / 0.6, 0, 1); c.up = up;
        c.R(k, lerp(0.330, 0.170, up), lerp(0.420, clamp(h - 0.36, 0.34, 0.94), up), lerp(-0.170, -0.400, up)); c.L(k * up, 0.040, clamp(h - 0.50, 0.28, 0.60), -0.390); c.L(k * (1 - up), -0.330, 0.350, -0.030); c.toes(0.055 * high * up);
        P.bow += ((0.26 * low - 0.20 - 0.16 * high) * up + 0.30 * abs(sin((u - 4.9) * 4.6)) * yes) * k; P.lean += (0.16 * low + 0.03) * up * k; P.tilt += 0.13 * wait * (c.n % 2 ? 1 : -1) * k; P.look += (0.05 - 0.10 * wait) * k; P.roll += 0.015 * wave(u, 2.4) * up * k; P.tall += 0.025 * yes * k; P.wag += (0.4 + 1.6 * yes) * k;
      }, put(c) { holdStick(c, c.at, c.up * 0.94, clamp(c.at.y - 1.15, 0, 0.26) * c.up);
        // sparks from its flame over to the lamp, for the lamps are not always within reach
        const b = c.tb, from = c.v.copy(b[1].position); from.y -= FLAME; for (let i = 0; i < 3; i++) { const q = clamp((c.u - 1.9 - i * 0.75) / 1.3, 0, 1); if (q > 0 && q < 1) { b[3 + i].position.set(lerp(from.x, c.at.x, q) + 0.05 * sin(q * 9 + i * 2) * (1 - q), lerp(from.y, c.at.y, q) + 0.10 * sin(PI * q), lerp(from.z, c.at.z, q)); b[3 + i].scale.setScalar(max(gone, sin(PI * q) * 0.75)); } }
      } },
      // Morning: on its toes, a puff. And then the yawn it has kept all night.
      snuff: { T: 8.6, tool: 'stick', at: [0, 1.1, -0.55], pose(c) {
        const { P, k, u } = c, h = clamp(c.at.y, 0.2, 1.7), high = clamp((h - 0.75) / 0.6, 0, 1), low = clamp((0.7 - h) / 0.5, 0, 1), near = hill(u, 0.3, 1.0, 2.7, 3.3), full = hill(u, 0.9, 1.5, 1.7, 1.85), puff = hill(u, 1.72, 1.86, 2.3, 2.7), yawn = hill(u, 4.0, 4.9, 6.2, 7.3), rub = hill(u, 6.5, 7.3, 7.9, 8.5);
        c.toes(0.060 * high * near); c.R(k, 0.340, 0.430, -0.180); c.L(k * near * (1 - yawn), -0.330, 0.330, 0.060); c.L(k * yawn, -0.075, 0.715, -0.430); P.elx -= 0.14 * k * yawn; c.L(k * rub, -0.150 + 0.018 * wave(u, 15), 0.845, -0.400); P.elx -= 0.10 * k * rub;
        P.lean += (0.05 * near - 0.07 * full + 0.16 * puff + 0.16 * low * near) * k; P.bow += (0.24 * low * near - 0.20 * high * near - 0.10 * full + 0.10 * puff - 0.30 * yawn + 0.16 * rub) * k; P.tall += (0.035 * full - 0.02 * puff + 0.045 * yawn) * k; P.tilt += (0.10 * yawn - 0.12 * rub) * k;
        P.shut = max(P.shut, 1.4 * max(hill(u, 1.8, 1.95, 2.35, 2.6), hill(u, 4.5, 4.8, 6.3, 6.6), rub) * k); P.wag += 0.3 * k;
      }, put(c) {
        holdStick(c, null, 0); const b = c.tb, to = clamp(c.at.y, 0.2, 1.7);
        for (let i = 0; i < 3; i++) { const q = clamp((c.u - 1.80 - i * 0.12) / 0.55, 0, 1); if (q > 0 && q < 1) { b[3 + i].position.set(lerp(0, c.at.x, q) + 0.02 * (i - 1), lerp(0.80 + c.P.y, to, q), lerp(-0.42, min(-0.46, c.at.z + 0.06), q)); b[3 + i].scale.setScalar(max(gone, sin(PI * q) * (0.9 + 0.3 * i))); } }
      } },
      // Hhh… and round, and round. It holds it up and sees itself in it.
      polish: { T: 9.0, tool: 'stick', eyes: false, pose(c) {
        const { P, k, u } = c, breath = hill(u, 0.5, 1.0, 1.5, 1.9), rub = hill(u, 1.9, 2.3, 5.2, 5.6), show = hill(u, 5.6, 6.2, 7.7, 8.4), a = u * 7.5, y = 0.500 + 0.060 * breath + 0.150 * show; Object.assign(c, { rub, show });
        c.L(k, -0.070, y, -0.420); c.R(k * (1 - show * 0.9), 0.045 + 0.030 * cos(a) * rub * SMALL, y - 0.015 + 0.034 * sin(a) * rub * SMALL, -0.455 + 0.03 * (1 - rub)); c.R(k * show, 0.300, 0.420, -0.230);
        P.bow += (0.26 + 0.14 * breath - 0.34 * show) * k; P.lean += 0.05 * breath * k; P.tilt += (0.14 * rub * sin(u * 1.3) + 0.24 * show * sin((u - 5.8) * 2.4)) * k; P.look += 0.10 * show * k; P.roll += 0.012 * sin(a) * rub * k * SMALL; P.wag += (0.4 + 1.4 * show) * k;
      }, put(c) {
        const b = c.tb, h = c.hand(-1), r = c.hand(1), x = h.x + 0.052, y = h.y + 0.125, z = h.z - 0.030; lay(b[1], x, y, z, 0, 0.6 * c.show * sin(c.u * 2), 0.05 * wave(c.u, 7.5) * c.rub);
        b[0].quaternion.setFromUnitVectors(c.UP, c.w.set(-0.62, 0.34, -0.22).normalize()); b[0].position.copy(c.x.set(0, 0.458, -0.050).applyQuaternion(b[0].quaternion)).negate().add(c.v.set(x, y, z));
        lay(b[2], r.x - 0.012, r.y + 0.018, r.z - 0.034, 0.15, 0.3, sin(c.u * 7.5) * 0.3); b[2].scale.setScalar(max(gone, 1 - c.show)); for (let i = 3; i < 6; i++) { const q = clamp((c.u - 0.95 - (i - 3) * 0.14) / 0.6, 0, 1); b[i].position.set(lerp(0.01, x, q), lerp(0.70, y - 0.08, q), lerp(-0.44, z - 0.05, q)); b[i].scale.setScalar(max(gone, sin(PI * q) * 0.9)); }
      } },
      // It is only resting its eyes.
      doze: { T: 9.6, tool: 'stick', eyes: false, sits: true, pose(c) {
        const { P, k, u } = c, sink = part(u, 0.4, 4.6) * (1 - part(u, 4.6, 4.80)), up = hill(u, 4.6, 4.80, 5.5, 6.3), again = part(u, 6.3, 9.2) * 0.30 * (1 - part(u, 9.2, 9.6)), breath = 0.5 + 0.5 * sin(u * TAU / 3.2);
        c.R(k, 0.250, 0.395, -0.325); c.L(k, -0.020, 0.335, -0.375); c.elbows(k, 0.06, -0.02, 0.02); P.bow += (0.10 + 0.52 * sink - 0.12 * up + again) * k; P.tilt += (0.16 * sink + 0.06 * again) * k; P.lean += 0.07 * sink * k; P.tall += (0.012 * breath + 0.030 * up) * k; P.look += 0.45 * sin((u - 4.8) * 5.0) * hill(u, 4.85, 5.0, 5.9, 6.2) * k; P.roll += 0.030 * sink * k;
        P.shut = max(P.shut, 1.4 * max(part(u, 6.3, 6.6), 1 - part(u, 4.55, 4.66)) * k);
      }, put(c) { holdStick(c, ASIDE, 1); } },
      // Far out, where the boats are.
      gaze: { T: 11, eyes: false, pose(c) {
        const { P, k, u } = c, far = hill(u, 0.4, 1.1, 8.8, 9.8), over = sin((u - 1.2) * TAU / 7.6) * hill(u, 1.2, 1.8, 8.2, 8.8), see = hill(u, 5.2, 5.5, 6.6, 7.0);
        c.R(k * far, 0.175, 0.985 - 0.020 * see, -0.415); P.erx += 0.18 * k * far; c.R(k * (1 - far), 0.300, 0.400, -0.080); c.L(k, -0.300, 0.400, -0.080); P.elx -= 0.09 * k; P.elz += 0.06 * k; P.look += 0.46 * over * k; P.turn += 0.12 * over * k; P.lean += (0.05 + 0.10 * see) * far * k; P.bow -= (0.08 - 0.06 * see) * far * k; c.toes(0.030 * see); P.roll += 0.014 * wave(u, 1.4) * k; P.wag += (0.2 + see) * k;
      } },
      // A knot, a pull. A net has more holes than anything, and each of them has to be right.
      mend: { T: 9.9, tool: 'net', eyes: false, pose(c) {
        const { P, k, u } = c, i = min(2, floor(u / 2.2)), q = u - i * 2.2, busy = u < 6.6 ? 1 : 0, through = busy * hill(q, 0.15, 0.65, 0.85, 1.25), pull = busy * hill(q, 1.10, 1.60, 1.80, 2.15), test = hill(u, 6.7, 7.1, 8.4, 9.2), tug = max(0, sin((u - 7.0) * 9)) * test, spot = busy ? (i ? lerp(i - 1, i, part(q, 0, 0.3)) : 0) : 2 * (1 - part(u, 6.7, 7.6)); Object.assign(c, { through, pull, test, spot });
        c.L(k, -0.115 - 0.055 * test - 0.02 * tug, 0.480 + 0.030 * test, -0.415); c.R(k * (1 - test), 0.030 + 0.170 * pull - 0.030 * spot, 0.455 + 0.085 * pull - 0.045 * through, -0.475 + 0.050 * pull); c.R(k * test, 0.110 + 0.02 * tug, 0.505, -0.415);
        P.bow += (0.26 - 0.10 * pull - 0.04 * test) * k; P.look += (0.14 * pull - 0.06) * k; P.tilt += (0.10 * sin(u * TAU / 4.95) + 0.10 * test) * k; P.lean += 0.04 * k; P.roll += 0.03 * tug * k * SMALL; P.wag += (0.3 + test) * k;
      }, put(c) {
        const b = c.tb, l = c.hand(-1), x = l.x + 0.088, y = l.y + 0.010, z = l.z - 0.020; lay(b[0], x, y, z, 0.55, 0.25 * wave(c.u, 0.9), 0.04 * wave(c.u, 3)); const hole = c.v.set(x + 0.020 - 0.035 * c.spot, y - 0.055, z - 0.095), r = c.hand(1), n = c.x.set(r.x - 0.010, r.y + 0.012, r.z - 0.034), on = max(gone, 1 - c.test);
        b[1].position.copy(n); b[1].quaternion.setFromUnitVectors(c.UP, c.w.set(-0.8 + 1.5 * c.pull, 0.2 + 0.6 * c.pull, -0.45).normalize()); b[1].scale.setScalar(on); const d = c.w.copy(n).sub(hole), len = d.length(); b[2].position.copy(hole); if (len > 1e-4) b[2].quaternion.setFromUnitVectors(c.UP, d.multiplyScalar(1 / len)); b[2].scale.set(on, max(1e-3, len * (on > 0.5 ? 1 : 0)), on); lay(b[3], 0.420, c.floor, -0.180, 0, 0.5, 0.12);
      } },
      // In, as deep as it goes. Down there one counts; up here one lets it out again, slowly, and it whistles (숨비소리).
      breath: { T: 10.4, eyes: false, pose(c) {
        const { P, k, u } = c, full = part(u, 0.6, 3.0) * (1 - part(u, 3.7, 6.9)), open = hill(u, 0.6, 3.0, 3.7, 6.9), out = hill(u, 3.7, 4.0, 6.4, 6.9), easy = hill(u, 7.0, 7.6, 9.4, 10.2), again = hill(u, 7.4, 8.1, 8.4, 9.2);
        c.both(k * open, lerp(0.300, 0.440, full), lerp(0.330, 0.600, full), lerp(-0.120, -0.060, full)); c.both(k * easy, 0.080, 0.430, -0.370); c.elbows(k * easy, 0.10, 0, 0.03);
        P.tall += (0.070 * full + 0.022 * again) * k; P.lean -= (0.09 * full - 0.07 * out * (1 - full)) * k; P.bow -= (0.26 * full + 0.10 * out - 0.10 * easy) * k; c.toes(0.022 * full); P.shut = max(P.shut, 1.4 * hill(u, 1.6, 2.0, 6.2, 6.8) * k); P.roll += 0.012 * wave(u, 1.5) * k; P.tilt += 0.10 * easy * k; P.wag += (0.2 + 1.2 * easy) * k;
      } },
      // Tok, tok. It sounds as it did forty years ago.
      tewak: { T: 9.2, tool: 'tewak', eyes: false, pose(c) {
        const { P, k, u } = c, up = hill(u, 0.3, 1.2, 7.6, 8.6), tap = hill(u, 1.8, 2.2, 3.7, 4.1), knock = max(0, sin((u - 2.0) * 9.5)) * tap, ear = hill(u, 4.2, 4.8, 6.3, 6.9), yes = hill(u, 6.8, 7.0, 7.6, 7.9), y = lerp(0.440, 0.560, up) + 0.050 * ear, x = 0.130 * ear;
        c.L(k, -0.128 - x, y - 0.035, -0.440 + 0.03 * ear); c.R(k * (1 - tap), 0.128 - x, y - 0.035, -0.440 + 0.03 * ear); c.R(k * tap, 0.205 - 0.050 * knock, y + 0.075, -0.500 + 0.020 * knock);
        P.bow += (0.18 - 0.05 * up + 0.10 * ear + 0.26 * abs(sin((u - 6.8) * 6)) * yes) * k; P.tilt += (0.40 * ear + 0.03 * knock) * k; P.look += (-0.30 * ear + 0.06 * tap) * k; P.lean -= 0.03 * up * k; P.shut = max(P.shut, 1.4 * hill(u, 4.8, 5.0, 6.1, 6.3) * k); P.wag += (0.3 + 1.2 * yes) * k;
      }, put(c) { const l = c.hand(-1); lay(c.tb[0], l.x + 0.128, l.y + 0.045, l.z - 0.062, 0.10, 0.2, 0.05 * wave(c.u, 2.1)); } },
      // A wet finger, and patience. So. That is what it will do.
      weather: { T: 9.4, eyes: false, pose(c) {
        const { P, k, u } = c, wet = hill(u, 0.1, 0.6, 0.9, 1.4), up = hill(u, 1.0, 1.7, 6.0, 6.9), yes = hill(u, 5.0, 5.3, 6.6, 7.0), sure = hill(u, 6.8, 7.4, 8.8, 9.4), feel = sin((u - 1.8) * TAU / 3.2) * up * (1 - yes);
        c.R(k * wet, 0.070, 0.735, -0.440); P.erx += 0.12 * k * wet; c.R(k * up, 0.330 + 0.012 * feel, 1.120, -0.250); c.R(k * sure, 0.300, 0.400, -0.080); P.erx += 0.10 * k * sure; P.erz += 0.06 * k * sure; c.L(k, -0.300, 0.400, -0.080); P.elx -= 0.10 * k; P.elz += 0.06 * k;
        P.bow += (-0.22 * up + 0.32 * abs(sin((u - 5.0) * 4.7)) * yes) * k; P.look += (-0.22 * up * (1 - yes) + 0.22 * feel) * k; P.turn += 0.10 * feel * k; P.tall += (0.020 * up + 0.030 * sure) * k; P.tilt += (0.10 * feel - 0.08 * sure) * k; P.shut = max(P.shut, 1.4 * hill(u, 2.4, 2.7, 4.2, 4.5) * k); P.wag += (0.3 + yes) * k;
      } },
    });

    // ==================== how they walk, stand about, sit ====================
    Object.assign(MORE.manner, {
      // Brisk, chin up, looking for the number on every door; standing still it pats its pockets.
      sopo({ P, L, R }, { w, idle, s, cc, m, t }) {
        P.y += 0.016 * abs(s) * w * SMALL; P.fly += 0.020 * max(0, s) * w; P.fry += 0.020 * max(0, -s) * w; P.lean += 0.030 * w; P.lz -= 0.065 * s * w; P.rz += 0.065 * s * w; P.look += (0.36 * smooth(sin(m.stride * 0.23) * 2) - 0.18) * w; P.tilt += 0.03 * cc * w;
        const pat = smooth(sin(t * 0.5) * 2 - 0.7) * idle, l = abs(sin(t * 7)); L(pat, -0.150, 0.400 + 0.03 * l, -0.315); R(pat, 0.150, 0.430 - 0.03 * l, -0.310); P.bow += 0.16 * pat; P.look += 0.34 * sin(t * 0.7) * (idle - pat) + 0.16 * sin(t * 3.5) * pat; P.roll += 0.014 * wave(t, 1.6) * idle;
      },
      // Slowly from side to side, as if it were still night; now and then its head sinks.
      byeol({ P, both }, { w, idle, s, cc, t }) {
        P.y -= 0.006 * w; P.roll += 0.030 * s * w; P.tilt += 0.060 * cc * w; P.bow += 0.05 * w; P.lz *= 1 - 0.3 * w; P.rz *= 1 - 0.3 * w; both(0.8 * idle, 0.075, 0.395, -0.345); const nod = smooth(sin(t * 0.43) * 2.2 - 1.1) * idle; P.bow += 0.24 * nod; P.shut = max(P.shut, 1.4 * smooth(nod * 2 - 0.6)); P.tilt += 0.06 * sin(t * 0.9) * idle; P.roll += 0.020 * wave(t, 0.9) * idle;
      },
      // Broad and calm, as on a boat; standing, its hands are on its hips.
      mulgyeol({ P, both, elbows }, { w, idle, s, t }) {
        P.roll += 0.045 * s * w; P.y -= 0.004 * w; P.flx -= 0.018 * w; P.frx += 0.018 * w; P.tilt -= 0.030 * s * w; P.lz *= 1 - 0.2 * w; P.rz *= 1 - 0.2 * w; both(idle, 0.300, 0.400, -0.080); elbows(idle, 0.10, 0.00, 0.06); P.roll += 0.026 * wave(t, 1.15) * idle; P.tall += 0.012 * wave(t, 1.15, 1) * idle; P.look += 0.20 * sin(t * 0.31) * idle; P.bow -= 0.05 * idle;
      },
    });
    Object.assign(MORE.sit, {
      sopo(c, look) { const { P, k, u } = c, fan = hill(u, 1.4, 2.0, 5.6, 6.4), q = sin(u * 9) * fan * SMALL; c.both(k, 0.250, 0.300, -0.200); c.R(k * fan, 0.185 + 0.03 * q, 0.735, -0.415); P.erx += 0.08 * k * fan; P.bow -= 0.10 * fan * k; P.look += 0.30 * look * k; P.tilt += 0.08 * fan * k; P.lean -= 0.04 * k; P.wag += 0.6 * k; },
      byeol(c, look, deep) { const { P, k, u } = c; c.both(k, 0.055, 0.350, -0.350); c.elbows(k, 0.10, 0, 0.03); P.bow += (0.14 + 0.20 * deep) * k; P.tilt += (0.10 + 0.08 * look) * k; P.roll += 0.03 * look * k; P.shut = max(P.shut, 1.4 * hill(u, 3.4, 3.9, 5.2, 5.6) * k); },
      mulgyeol(c, look, deep) { const { P, k } = c; c.both(k, 0.215, 0.300, -0.310); P.lean += 0.05 * k; P.roll += 0.05 * look * k; P.look += 0.30 * look * k; P.bow -= (0.06 + 0.10 * deep) * k; P.tall += 0.02 * deep * k; P.wag += 0.4 * k; },
    });
    // The hem of the cape: back a little on the way, never against the body.
    MORE.after.byeol = (c, o, motion) => { const s = c.sails || (c.sails = { v: 0, t: 0 }); s.v = ease(s.v, CALM ? 0 : clamp(motion.speed, 0, 1.6), 0.25, c.dt); s.t += c.dt; const w = min(1, s.v); o.bone.cape.rotation.x = -(0.10 * s.v + 0.020 * sin(s.t * 9) * w); o.bone.hem.rotation.x = -(0.12 * s.v + 0.030 * sin(s.t * 9 - 1) * w); };
    MORE.lamp.byeol = (tool, o, v) => (tool ? v.set(0, -FLAME, 0).applyMatrix4(tool.bones[1].matrixWorld) : v.set(HANG[0], HANG[1] - FLAME - o.rest.trunk[2], HANG[2]).applyMatrix4(o.bone.trunk.matrixWorld));

    // ==================== while one talks with them ====================
    // What is not here they do like the others (shrug, show, wave). c.s seconds, c.k how much; a gesture of the doll's own may go on underneath.
    const say = (T0, f) => ({ pose(c) { f(c, c.P, hill(c.s, 0, min(0.45, T0 * 0.18), T0 * 0.74, T0) * c.k, c.s, c.k); } });
    Object.assign(MORE.say, {
      sopo: {
        // A hand to the cap.
        greet: say(1.7, (c, P, on, s, k) => { const snap = hill(s, 0.22, 0.36, 0.42, 0.6) * k; c.R(on, 0.330, 1.045, -0.285); P.erx += 0.14 * on; c.L(on, -0.330, 0.340, 0.010); P.tall += 0.035 * on; P.bow += 0.14 * snap; P.y += 0.014 * snap; P.wag += 1.6 * k; }),
        laugh: say(2.7, (c, P, on, s) => { P.y += 0.020 * abs(wave(s, 8)) * on; P.lean += 0.08 * on; P.look += 0.10 * wave(s, 4) * on; }),
        // Under the cap it itches; and where was that again, left or right?
        think: say(2.8, (c, P, on, s) => { const i = floor(s / 0.7), at = n => (n < 0 ? 0 : n % 2 ? -1 : 1); c.R(on, 0.300 + 0.01 * wave(s, 12), 0.985, -0.200); P.erx += 0.14 * on; c.L(on, -0.120, 0.420, -0.345); P.look += 0.40 * lerp(at(i - 1), at(i), smooth((s % 0.7) / 0.25)) * on; P.bow += 0.06 * on; P.tilt += 0.12 * on; }),
        glad: say(1.5, (c, P, on, s) => { const h = abs(wave(s, 7)) * on; P.y += 0.045 * h; P.fly += 0.040 * h; P.fry += 0.040 * h; P.tilt += 0.08 * wave(s, 7) * on; }),
        moved: say(3.1, (c, P, on, s, k) => { P.tall += 0.02 * on; P.tilt += 0.10 * on; P.look -= 0.14 * hill(s, 1.0, 1.4, 2.0, 2.4) * k; }),
        // As one delivers something: whom is it for? Straight, with both hands, and a hand to the cap.
        give: say(3.4, (c, P, _, s, k) => { const on = hill(s, 0, 0.35, 2.05, 2.75) * k, out = hill(s, 0.90, 1.20, 1.95, 2.55) * k, eye = hill(s, 0.30, 0.50, 0.85, 1.10) * k, off = hill(s, 2.35, 2.60, 3.0, 3.4) * k; c.both(on, lerp(0.095, 0.105, out), lerp(0.480, 0.560, out), lerp(-0.400, -0.585, out)); c.elbows(on * (1 - out), 0.06, -0.03, 0.02); P.bow += 0.24 * eye + 0.20 * hill(s, 1.4, 1.6, 1.7, 1.95) * k; P.look += 0.12 * sin(s * 12) * eye; P.lean += 0.10 * out; P.tall += 0.03 * off; c.R(off, 0.330, 1.045, -0.285); P.erx += 0.14 * off; P.wag += out; }),
      },
      byeol: {
        greet: say(1.75, (c, P, on, s, k) => { P.bow += 0.20 * on; P.tilt += 0.16 * on; P.shut = max(P.shut, 1.4 * hill(s, 0.4, 0.6, 1.1, 1.35) * k); }),
        nod: say(1.5, (c, P, _, s, k) => { P.bow += 0.42 * hill(s, 0.05, 0.75, 0.85, 1.5) * k; P.shut = max(P.shut, 1.4 * hill(s, 0.5, 0.7, 0.95, 1.2) * k); }),
        laugh: say(2.7, (c, P, on, s) => { c.both(0.8 * on, 0.060, 0.690, -0.415); P.bow += 0.10 * on; P.tilt += 0.10 * wave(s, 5) * on; }),
        think: say(2.8, (c, P, on, s, k) => { const up = hill(s, 1.4, 1.7, 2.1, 2.5) * k; c.L(on, -0.105, 0.640, -0.400); P.elx -= 0.16 * on; c.R(on, 0.020, 0.420, -0.345); P.tilt -= 0.22 * on; P.look += 0.18 * on; P.bow += 0.10 * up - 0.24 * on; P.shut = max(P.shut, 1.4 * hill(s, 0.7, 0.9, 1.3, 1.45) * k); P.tall += 0.03 * up; }),
        glad: say(1.5, (c, P, on, s, k) => { P.tilt += 0.18 * on; P.shut = max(P.shut, 1.4 * hill(s, 0.3, 0.45, 1.0, 1.2) * k); P.roll += 0.05 * wave(s, 6) * on; }),
        moved: say(3.1, (c, P, on, s, k) => { P.bow += 0.12 * on; P.tilt += 0.12 * on; P.shut = max(P.shut, 1.4 * hill(s, 0.9, 1.2, 2.0, 2.3) * k); }),
        give: say(3.4, (c, P, _, s, k) => { const on = hill(s, 0, 0.45, 2.10, 2.80) * k, out = hill(s, 0.90, 1.35, 1.95, 2.55) * k, eye = hill(s, 0.30, 0.60, 0.85, 1.20) * k; c.both(on, lerp(0.090, 0.105, out), lerp(0.440, 0.545, out), lerp(-0.400, -0.585, out)); c.elbows(on * (1 - out), 0.08, -0.03, 0.03); P.bow += 0.30 * eye + 0.08 * out; P.tilt += 0.16 * out; P.lean += 0.12 * out; P.shut = max(P.shut, 1.4 * hill(s, 2.4, 2.6, 2.9, 3.1) * k); P.wag += 0.7 * out; }),
      },
      mulgyeol: {
        // One arm wide, as one hails a boat.
        greet: say(1.75, (c, P, on, s, k) => { c.R(on, 0.500 + 0.050 * wave(s, 7), 1.050, -0.120); P.erx += 0.09 * on; P.roll -= 0.04 * on; P.lean -= 0.03 * on; P.wag += k; }),
        nod: say(1.5, (c, P, _, s, k) => { const on = hill(s, 0.05, 0.55, 0.95, 1.5) * k; P.bow += 0.36 * on; P.lean += 0.05 * on; P.shut = max(P.shut, 1.2 * hill(s, 0.4, 0.55, 0.9, 1.1) * k); }),
        // From the belly, its hands on it.
        laugh: say(2.7, (c, P, on, s) => { c.both(on, 0.110, 0.350, -0.345); c.elbows(on, 0.10, 0, 0.04); P.lean -= 0.14 * on; P.bow -= 0.10 * on; P.y += 0.012 * abs(wave(s, 9)) * on; P.tall += 0.015 * wave(s, 18) * on; }),
        think: say(2.8, (c, P, on, s, k) => { c.L(on, -0.030, 0.420, -0.350); c.R(on, 0.030, 0.445, -0.365); c.elbows(on, 0.11, 0.02, 0.03); P.bow -= 0.12 * on; P.look += 0.42 * hill(s, 0.4, 1.0, 1.9, 2.4) * k; P.roll += 0.02 * wave(s, 2) * on; }),
        glad: say(1.5, (c, P, on, s) => { P.lean -= 0.06 * on; P.roll += 0.06 * wave(s, 6) * on; }),
        moved: say(3.1, (c, P, on, s, k) => { P.look += 0.34 * hill(s, 0.7, 1.2, 2.0, 2.5) * k; P.bow -= 0.06 * on; P.tall += 0.030 * hill(s, 0.8, 1.6, 1.8, 2.6) * k; }),
        give: say(3.4, (c, P, _, s, k) => { const on = hill(s, 0, 0.35, 2.05, 2.75) * k, out = hill(s, 0.80, 1.20, 1.95, 2.55) * k, pat = hill(s, 2.35, 2.6, 2.9, 3.4) * k; c.both(on, lerp(0.100, 0.110, out), lerp(0.430, 0.550, out), lerp(-0.400, -0.585, out)); c.elbows(on, 0.07, -0.02, 0.02); P.lean += 0.10 * out; P.bow += (0.16 * hill(s, 0.3, 0.5, 0.7, 1.0) + 0.22 * hill(s, 1.35, 1.55, 1.65, 1.95)) * k; P.tilt += 0.10 * out; c.R(pat, 0.110, 0.470 + 0.03 * abs(sin(s * 9)), -0.340); P.wag += out; }),
      },
    });
  });
})(window.Hall = window.Hall || {});
