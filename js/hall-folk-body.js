// Hall.folkBody — what the people of the village look like and how they move (2026-12-28): the gardener, the
// curator and the one who looks after the cats. The agreement is js/hall-folk-plan.js; where they are and why is
// js/hall-folk.js. Needs hall-core.js, hall-folk-plan.js, hall-items.js, hall-items2.js, hall-doll.js, hall-actors.js (its toys).
//
// Hall.folkBody.create({ THREE, who }) -> body, or null if there is no such one (or the doll is of an older release)       who: 'saesun' | 'yeobaek' | 'salgu'
//   body.root · update(dt) · dispose() · setMotion({ speed, seat }) · lookAt(x, z) · height() · high       as the doll's
//   body.do(name | null, { at, hand, seat }) -> seconds       one of folkPlan.DOINGS: Infinity, over and over until something else is said, or
//                    what it takes ('stretch'); 0: it cannot, or there is no such thing. Setting off ends it. Say it standing where
//                    Hall.folkBody.STAND says, facing `at` ('brush', 'leaf', 'toy' and 'weed' go down on their knees by themselves)
//                    at: { x, y, z } in the room; for a picture its middle, with its width and height as w and h if they are known
//                    hand(): where a palm belongs just now, for 'brush' (as in doll.play('pet')), or null
//                    seat: how high the bench is, for 'sit'; setMotion need not say it as well
//   body.once(name, { at }) -> Promise       a gesture while talking; what it was doing waits meanwhile. at: what 'show' points at. 'give': two hands
//                                            held out; what is in them is drawn by actors.given(body.hands, …), see folk.once in js/hall-folk.js
//   body.hands(to) -> to                     { x, y, z } in the room, between its hands
//   body.doing       the name of what it is doing, or null
//   body.cost        draw calls just now: 4, or 5 with something in its hands
// Hall.folkBody.STAND[doing]     metres from `at` at which it is done; none for what needs no `at`
//
// ONE DOLL FOR EVERYBODY, them too: the same body and the same face as any visitor's, and nobody can tell whether it is a he or a she.
// They are known by what they wear, from behind and from afar: a straw hat with a sprout on it and dungarees; a black beret, a jumper
// left as white as a margin, a roll of drawings across the back; the hood of a calico cat and a round rucksack with a paw. Those are
// theirs alone: no visitor can have them. Nothing goes round them below the waist.
//
// HOW IT IS MADE. The doll of js/hall-doll.js, which lets this file put more into a pose, frame by frame (its `by`). All that one of
// them wears is one mesh on the doll's own bones; whatever it holds is one more, on bones of its own, water and falling leaves
// included, and only there while it is used: doll 2, shadow 1, clothes 1, tool 1.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, ease, turnTo } = H.util, { sin, cos, abs, min, max, floor, hypot, PI } = Math;
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = CALM ? 0.3 : 1, RIG = H.RIG, HEAD = RIG.head.y, NECK = RIG.neck.y;
  let M = null, T = null; H.items.more((models, tools) => { M = models; T = tools; });      // the models visitors wear, and what they are made with

  // ==================== what they wear ====================
  // Each piece: the bone it goes with, how high its origin lies, and the model.
  const onBody = (a, y, up = 0) => { const r = RIG.body.at(y) + up; return [sin(a) * r, y, -cos(a) * r]; };
  // Another colour for everything reddish in a model that visitors wear as well.
  const dyed = (make, color) => k => { const g = T.kit(k.THREE), to = new k.THREE.Color(color), ink = new k.THREE.Color(0xe25a4e); make(g); const geo = g.geometry(), c = geo.attributes.color, one = new k.THREE.Color(); let i = 0;
    k.add(geo, null, 0, 0, 0, { paint: () => { const r = c.getX(i), gr = c.getY(i), b = c.getZ(i); i++; const q = r / ink.r; return r > gr * 1.8 ? one.setRGB(to.r * q, to.g * q, to.b * q) : one.setRGB(r, gr, b); } }); };

  // A gardener's: dungarees, a towel round the neck, a straw hat out of which something grows.
  const DENIM = 0x5b94e4, STITCH = 0xfff1cf;
  const strawHat = k => k.group(0, 0, 0, { rx: 0.10, rz: -0.05 }, g => {
    g.hat({ y: 0.17, crown: [[1, 0.03], [0.985, 0.1], [0.95, 0.17], [0.86, 0.23, 0.05], [0.66, 0.27], [0.4, 0.285], [0.2, 0.29], [0, 0.29]], brim: 0.25, thick: 0.030, seg: 48, steps: 1,
      color: (u, v, i, j) => ((i + j) % 2 ? 0xf8d88f : 0xeec577), band: [0.080, 0x6fa85a, 0.013], lift: (a, q) => q * q * (0.020 * sin(a * 2 + 1) + 0.010 * sin(a * 5) - 0.030) + (q > 0.9 ? 0.005 * sin(a * 24) : 0) });
    g.rod([[0, 0.44, 0], [0.006, 0.50, 0], [0, 0.545, 0]], 0.020, 0x7d9a40); T.twoLeaves(g, 0.215, 0.070, 0.525, 0.62);
    // Two daisies on the band, where they are seen: behind.
    for (const [a, r, c] of [[2.62, 0.066, 0xfffaf1], [3.02, 0.050, 0xffb5b0]]) g.pin(a, 0.380, 0.235, -0.12, q => q.group(0, 0, 0, { rx: PI / 2 }, t => t.flower(r, 7, c, 0xffb930, { thick: 0.24, heart: 0.40 })));
  });
  const towel = k => {
    const n = 40, f = (u, v) => { const a = v * TAU, b = -u * TAU, q = 0.046 * (1 + 0.06 * cos(a * 9)), d = T.torso(-0.05) + 0.018 + cos(b) * q; return [sin(a) * d, -0.052 + sin(b) * q * 0.9 - 0.010 * cos(a), -cos(a) * d]; };
    k.surf(8, n, f, (u, v, i, j) => (j % 10 === 3 ? 0x86c98a : 0xfffaf1), { loop: true, closed: true });
    for (const [a0, a1, y] of [[0.10, 0.34, -0.215], [-0.06, -0.26, -0.185]]) k.strap([0, 0.35, 0.7, 1].map(q => T.onBody(lerp(a0, a1, q), lerp(-0.06, y, q), 0.036 - 0.010 * q)), 0.105, 0.026, null, { along: 12, tint: (u, v) => (v > 0.76 && v < 0.88 ? 0x86c98a : 0xfffaf1) });
  };
  const dungarees = k => {
    // A panel lying on the body, its edges turned in.
    const panel = (a0, half, y0, y1, taper, color, up = 0.014, nu = 12, nv = 7) => k.surf(nu, nv, (u, v) => { const i = u * nu, j = v * nv, edge = i < 0.5 || i > nu - 0.5 || j < 0.5 || j > nv - 0.5, y = lerp(y0, y1, clamp((v - 0.04) / 0.92, 0, 1)); return onBody(a0 + (u * 2 - 1) * half * (1 - taper * v), y, edge ? -0.004 : up); }, color);
    panel(0, 0.74, 0.345, 0.500, 0.26, DENIM); panel(PI, 0.70, 0.345, 0.430, 0.30, DENIM);
    panel(0, 0.30, 0.385, 0.455, -0.08, 0x86abdc, 0.022, 8, 5);      // a pocket, and what it keeps there
    k.group(0.050, 0.448, -(RIG.body.at(0.45) + 0.018), { rx: 0.22 }, g => { g.rod([[0, -0.02, 0], [0.002, 0.03, 0]], 0.0075, 0x7d9a40, { along: 3, seg: 6 }); for (const s of [-1, 1]) g.group(0, 0.022, 0, { rz: s * 0.8 }, l => l.leaf(0.052, 0.019, s > 0 ? 0xa9cf62 : 0x86b95c, { thick: 0.010, seg: 6, rows: 4 })); });
    for (const s of [-1, 1]) {
      k.strap([[0.52, 0.478], [0.80, 0.540], [1.40, 0.585], [2.10, 0.560], [2.72, 0.495], [3.30, 0.415]].map(([a, y]) => onBody(s * a, y, s > 0 ? 0.017 : 0.013)), 0.052, 0.018, DENIM, { along: 26 });
      const b = onBody(s * 0.50, 0.478, 0.026); k.group(...b, { ry: -s * 0.50 }, g => g.ball(0, 0, 0, 0.017, 0.017, 0.009, 0xffcf4d, { seg: 9 }));
      const h = onBody(s * 3.30, 0.405, 0.024); k.group(...h, { ry: -s * 3.30 }, g => g.ball(0, 0, 0, 0.017, 0.017, 0.009, 0xffcf4d, { seg: 9 }));
    }
    for (let i = 0; i < 9; i++) { const a = lerp(-0.50, 0.50, i / 8), p = onBody(a, 0.487, 0.015); k.group(...p, { ry: -a }, g => g.add(new k.THREE.BoxGeometry(0.018, 0.005, 0.004), STITCH, 0, 0, 0)); }
  };

  // A curator's: a big black beret, round glasses, a long scarf, and a roll of drawings on its strap.
  const INK = 0x4b4a5e;
  const beret = k => {
    k.group(0, 0, 0, { rz: 0.20, rx: -0.05 }, g => {
      const r0 = T.girth(0.17); g.turn(T.soft([[r0 - 0.004, 0.150, 0], [r0 + 0.020, 0.156], [r0 + 0.018, 0.200], [0.490, 0.232, 0.08], [0.470, 0.312, 0.09], [0.300, 0.386], [0.140, 0.402], [0, 0.402]], 0.04, 3), INK, { seg: 36, paint: T.fade(0x3b3a4c, 0x55546b, 0.16, 0.34),
        warp: (x, y, z) => { const d = smooth((-x - 0.02) / 0.42) * smooth((y - 0.19) / 0.05); return [x - 0.035 * d, y - 0.075 * d, z]; } });
      g.rod([[0, 0.395, 0], [0.004, 0.435, 0], [0.020, 0.462, 0]], 0.021, INK, { seg: 8 });
    });
    M.glasses_round(k);
  };
  const drawings = k => {
    // The tube lies across the back from over one shoulder to the other hip; its strap goes round in front.
    const a = [0.330, 0.690, 0.330], b = [-0.300, 0.290, 0.345], at = t => a.map((x, i) => lerp(x, b[i], t)), CASE = 0x5f6fa3, CAP = 0xfff1d6;
    k.rod([at(0.06), at(0.5), at(0.94)], 0.050, CASE, { along: 6, seg: 14 }); for (const [p, q] of [[0, 0.10], [0.90, 1]]) k.rod([at(p), at(q)], 0.056, CAP, { along: 2, seg: 14 });
    k.rod([at(0.30), at(0.335)], 0.0535, 0xe9b04a, { along: 1, seg: 14 }); k.rod([at(-0.10), at(0.04)], 0.036, 0xfffaf1, { along: 2, seg: 12 });      // a sheet looks out
    k.strap([[2.30, 0.560], [1.70, 0.575], [1.00, 0.545], [0.30, 0.480], [-0.50, 0.400], [-1.30, 0.345], [-2.10, 0.330]].map(([w, y]) => onBody(w, y, 0.014)), 0.036, 0.014, CASE, { along: 30 });
  };

  // The cat keeper's: the hood of a calico cat, a bell, a rucksack full of toys, and a plaster or two.
  const calico = (x, y, z) => { const f = sin(x * 7.1 + 1.3) + sin(z * 6.3 - 0.8) + 0.8 * sin((x - z) * 5.1 + y * 4.0); const o = smooth((f - 0.80) / 0.35), d = smooth((-f - 0.90) / 0.35); return o ? T.mix(0xfff6e6, 0xf2a052, o) : T.mix(0xfff6e6, 0x6b5148, d); };
  const catHood = k => {
    const edge = a => Math.acos(clamp((0.13 - 0.30 * smooth((T.away(a) - 0.75) / 1.2)) / RIG.head.ry, -1, 1)), up = (a, w) => 0.026 + 0.018 * smooth(w * 2);
    k.hood(edge, up, null, { seg: 56, rows: 18, tint: (u, v) => { const a = u * TAU, t = edge(a) * (1 - v), p = T.onHead(a, t); return calico(...p); } });
    k.rod(T.ngon(40, a => T.onHead(a, edge(a) - 0.02, 0.022)), 0.019, 0xf7c48a, { closed: true, along: 44, seg: 6 });
    for (const s of [-1, 1]) k.group(s * 0.235, 0.268, 0.015, { rz: -s * 0.42, ry: -s * 0.12 }, g => {
      const ear = q => T.soft([[-0.140, 0], [0, 0.255], [0.140, 0], [0, -0.03], [-0.140, 0]], 0.06, 3).slice(0, -1).map(([x, y]) => [x * q, y * q]).reverse();
      g.puff(ear(1), 0.115, s > 0 ? 0xf2a052 : 0x6b5148, { cy: 0.08, edge: 0.8 }); g.group(0, 0.022, -0.045, {}, h => h.puff(ear(0.66), 0.05, 0xffb3b0, { cy: 0.06 }));
    });
  };
  const rucksack = k => {
    const S = 0xffc94f, D = 0xe89f3c, W = 0xfffaf1, y = 0.425, z = 0.395;
    k.ball(0, y, z - 0.015, 0.172, 0.150, 0.118, S, { seg: 26 }); k.rod(T.ngon(26, a => [sin(a) * 0.163, y + cos(a) * 0.142, z + 0.012]), 0.011, D, { closed: true, along: 34, seg: 6 });
    // a paw on it, seen from behind
    k.group(0, y - 0.010, z + 0.098, {}, g => { g.ball(0, -0.022, 0, 0.046, 0.036, 0.012, W, { seg: 14 }); for (const [x, w, t] of [[-0.052, 0.016, 0.5], [-0.019, 0.042, 0.12], [0.019, 0.042, -0.12], [0.052, 0.016, -0.5]]) g.ball(x, w, -0.004 - abs(x) * 0.10, 0.0165, 0.0210, 0.011, W, { seg: 9, rz: t }); });
    // what sticks out at the top: a feather on its rod, the tail of a fish
    k.rod([[-0.070, y + 0.10, z - 0.01], [-0.150, y + 0.29, z + 0.020]], 0.0085, 0xc98f55, { along: 1, seg: 6 }); for (const [r, c, L] of [[0.55, 0xf58f78, 0.115], [0.05, 0x9fdcc6, 0.100], [1.00, 0xfff6e4, 0.095]]) k.group(-0.150, y + 0.285, z + 0.020, { rz: r }, g => g.leaf(L, 0.025, c, { thick: 0.010, seg: 7, rows: 5 }));
    k.group(0.085, y + 0.118, z - 0.005, { rz: -0.34 }, g => { g.ball(0, 0.010, 0, 0.026, 0.052, 0.018, 0x8cc3e8, { seg: 12 }); for (const s of [-1, 1]) g.group(0, 0.050, 0, { rz: s * 0.55 }, l => l.leaf(0.072, 0.021, 0x74aedb, { thick: 0.011, seg: 6, rows: 4 })); });
    for (const s of [-1, 1]) k.strap([[2.55, 0.350], [2.05, 0.420], [1.55, 0.520], [1.60, 0.575], [2.30, 0.565], [2.75, 0.530]].map(([a, h]) => onBody(s * a, h, 0.015)), 0.040, 0.016, D, { along: 24 });
  };
  const bell = k => { T.band(k, 0xe25a4e, { h: 0.050 }); T.wear(k, 0, -0.100, 0.046, g => { g.ball(0, 0, 0, 0.050, 0.048, 0.048, 0xf3b83e, { seg: 16 }); g.rod([[0, -0.018, -0.045], [0, -0.038, -0.034]], 0.0075, 0x8b5a3b, { seg: 6, along: 3 }); }); };
  const plaster = (x, y, z, turn, tilt) => k => k.group(x, y, z, { ry: turn, rz: tilt }, g => { g.block(0, 0, 0, 0.082, 0.030, 0.012, 0.012, 0xffe2b8); g.block(0, 0, -0.0035, 0.026, 0.026, 0.010, 0.004, 0xfff8ea); });

  const LOOKS = {
    __proto__: null,
    saesun: { skin: 'sand', hands: 'gloves_garden', paint: { colors: ['#4d7fc0', '#ffd45c'], of: 2 }, wears: [['head', HEAD, strawHat], ['trunk', NECK, towel], ['trunk', 0, dungarees]] },
    yeobaek: { skin: 'milk', hands: null, paint: { colors: ['#4a5688'], of: 9 }, wears: [['head', HEAD, beret], ['trunk', NECK, k => dyed(M.scarf_red, INK)(k)], ['trunk', 0, drawings]] },
    salgu: { skin: 'apricot', hands: null, paint: { colors: ['#3d9f98', '#ff9e78'], of: 2 }, wears: [['head', HEAD, catHood], ['trunk', NECK, bell], ['trunk', 0, rucksack], ['R', 0, plaster(0.375, 0.395, -0.062, -0.75, -0.55)], ['L', 0, plaster(-0.300, 0.440, -0.098, 0.12, 0.70)]] },
  };
  // As js/hall-doll.js wants it for its bones: places of the doll at rest, and which bones each of them follows. Worked out once.
  const sewn = new Map();
  function clothes(THREE, who, o) {
    if (sewn.has(who)) return sewn.get(who);
    const material = H.items.build(THREE, 'straw_hat').material, look = LOOKS[who], out = look.hands ? o.fit(THREE, 'hands', look.hands).slice() : [];
    for (const [bone, y, make] of look.wears) {
      const k = T.kit(THREE); make(k); const g = k.geometry(), p = g.attributes.position, n = p.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), at = Float32Array.from(p.array), arm = bone === 'L' || bone === 'R' ? o.armBones(bone) : null;
      for (let i = 0; i < n; i++) { at[i * 3 + 1] += y; const w = arm ? arm(at[i * 3], at[i * 3 + 1]) : [bone, 1]; let sum = 0; for (let q = 1; q < w.length; q += 2) sum += w[q]; for (let q = 0; q * 2 < w.length; q++) { si[i * 4 + q] = o.index[w[q * 2]]; sw[i * 4 + q] = w[q * 2 + 1] / sum; } }
      out.push({ material, at, normal: g.attributes.normal.array, color: g.attributes.color.array, wide: 3, index: Array.from(g.index.array), si, sw }); g.dispose();
    }
    sewn.set(who, out); return out;
  }

  // ==================== what they hold ====================
  // Parts, each on a bone of its own: [bone, model]. Origin: where the hand is; what is held out of it points along +y.
  const LEAVES = 3, DROPS = 16, WET = 3, RUNS = 6;
  const STEP = { y: 0.22, z: -0.26 };      // a little stool, in front of it: people so small cannot reach a picture
  const stool = k => { k.block(0, STEP.y - 0.020, 0, 0.44, 0.040, 0.30, 0.018, 0xd99a58); k.block(0, STEP.y + 0.002, 0, 0.34, 0.012, 0.20, 0.005, 0xf3c98d); for (const x of [-1, 1]) { for (const z of [-1, 1]) k.rod([[x * 0.155, STEP.y - 0.030, z * 0.095], [x * 0.190, 0.008, z * 0.125]], 0.0190, 0xc98445, { along: 1, seg: 8 }); k.rod([[x * 0.174, 0.095, -0.108], [x * 0.174, 0.095, 0.108]], 0.0115, 0xe9b878, { along: 1, seg: 6 }); } };
  const some = (THREE, make) => { const k = T.kit(THREE); make(k); return k.geometry(); };
  const TOOLS = {
    __proto__: null,
    // the doll's own watering can, and the water
    can(THREE, o) { return [[0, o.can.shape().clone()], ...Array.from({ length: DROPS }, (_, i) => [1 + i, some(THREE, k => k.ball(0, 0, 0, 1, 1, 1, i % 3 ? 0x9bd8f7 : 0xd3effd, { seg: 8 }))]), ...Array.from({ length: WET }, (_, i) => [1 + DROPS + i, some(THREE, k => k.ball(0, 0, 0, 1, 1, 1, 0x9bd3ee, { seg: 12 }))])]; },
    // two blades that open and close, and what they cut off
    shears(THREE) {
      const half = s => some(THREE, k => { k.group(0, 0, 0, {}, g => { g.puff([[0, 0.055], [s * 0.030, 0.085], [s * 0.022, 0.160], [s * -0.004, 0.215], [s * -0.010, 0.120]].slice()[s > 0 ? 'slice' : 'reverse'](), 0.016, 0xdfe7ee, { rows: 4, edge: 0.6 }); g.rod([[0, 0.060, 0], [-s * 0.020, 0.020, 0], [-s * 0.034, -0.050, 0], [-s * 0.026, -0.085, 0]], 0.0145, 0xf0705f, { along: 9, seg: 8 }); }); });
      return [[0, half(1)], [1, half(-1)], [0, some(THREE, k => k.ball(0, 0.062, 0, 0.015, 0.015, 0.013, 0xffcf57, { seg: 10 }))], ...Array.from({ length: LEAVES }, (_, i) => [2 + i, some(THREE, k => k.leaf(0.062, 0.022, i % 2 ? 0x8fbf55 : 0xa9cf62, { thick: 0.008, seg: 6, rows: 4 }))])];
    },
    stool(THREE) { return [[0, some(THREE, stool)]]; },
    // something that grew in the wrong place, roots and all
    weed(THREE) { return [[0, some(THREE, k => { for (const [r, L, y] of [[0, 0.150, 0], [0.62, 0.120, 0.4], [-0.62, 0.125, -0.4], [1.10, 0.080, 1.4], [-1.05, 0.082, -1.4]]) k.group(0, 0.005, 0, { rz: r, ry: y }, g => g.leaf(L, 0.022, abs(r) < 0.7 ? 0x9ccb5c : 0x7fb24c, { thick: 0.009, seg: 6, rows: 5, bend: 0.12 })); k.ball(0, 0.158, 0, 0.020, 0.018, 0.020, 0xffd76e, { seg: 9 }); for (const [x, z] of [[-0.022, 0.006], [0.004, -0.010], [0.024, 0.008]]) k.rod([[0, 0, 0], [x * 0.7, -0.040, z], [x * 1.3, -0.082, z * 2]], 0.0060, 0xd9b48a, { along: 4, seg: 5 }); k.ball(0, -0.022, 0, 0.026, 0.020, 0.024, 0x9a6a48, { seg: 9 }); })]]; },
    duster(THREE) { return [[0, some(THREE, k => { k.rod([[0, -0.060, 0], [0, 0.130, 0]], 0.0115, 0xb77846, { along: 2, seg: 8 }); k.ball(0, 0.135, 0, 0.019, 0.017, 0.019, 0xffcf57, { seg: 10 }); k.rod([[0, -0.060, 0], [0, -0.078, 0]], 0.016, 0xffcf57, { along: 1, seg: 8 }); })],
      [1, some(THREE, k => { for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const a = (i + j * 0.5) / 7 * TAU; k.group(0, 0.02 + j * 0.045, 0, { ry: a }, g => g.group(0, 0, 0, { rx: 0.62 - j * 0.20 }, l => l.leaf(0.135, 0.030, [0xc9b6ee, 0xe2d5fa, 0xfff6ee][j], { thick: 0.014, seg: 6, rows: 5 }))); } k.ball(0, 0.075, 0, 0.040, 0.070, 0.040, 0xd9caf6, { seg: 12 }); })], [2, some(THREE, stool)]]; },
    // an open book, seen by whoever writes in it (its pages toward +z, up is +y), and a pencil, its point at the origin
    book(THREE) { return [[0, some(THREE, k => { for (const s of [-1, 1]) k.group(s * 0.058, 0, 0, { ry: -s * 0.16 }, g => { g.block(0, 0, -0.006, 0.122, 0.156, 0.012, 0.006, 0xe0705c); g.block(0, 0, 0.006, 0.108, 0.142, 0.014, 0.005, 0xfffaf0); for (let i = 0; i < 5; i++) g.add(new THREE.BoxGeometry(i === 4 && s > 0 ? 0.040 : 0.080, 0.004, 0.002), 0xb9b2c4, i === 4 && s > 0 ? -0.020 : 0, 0.044 - i * 0.021, 0.0135); }); })],
      [1, some(THREE, k => { k.rod([[0, 0.030, 0], [0, 0.165, 0]], 0.0100, 0xffcf57, { along: 1, seg: 7 }); k.rod([[0, 0.006, 0], [0, 0.030, 0]], t => lerp(0.0035, 0.0098, t), 0xffe6c4, { along: 2, seg: 7 }); k.ball(0, 0.004, 0, 0.0045, 0.007, 0.0045, 0x4b4a5e, { seg: 6 }); k.rod([[0, 0.165, 0], [0, 0.184, 0]], 0.0112, 0xf58f9a, { along: 1, seg: 7 }); })]]; },
    // the rod with feathers of js/hall-actors.js; there it points down
    feather(THREE) { const g = H.catToys.model(THREE, 'feather'), c = g.attributes.color, n = new THREE.BufferGeometry(), rgb = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) rgb.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3); for (const a of ['position', 'normal']) n.setAttribute(a, g.attributes[a].clone()); n.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); n.setIndex(g.index.clone()); n.rotateX(PI); return [[0, n]]; },
    // its bristles toward -y; and the hair that stays in them
    brush(THREE) { return [[0, some(THREE, k => k.puff(T.ngon(20, a => [cos(a) * 0.080, sin(a) * 0.036]), 0.026, 0x9fdcc6, { rows: 5, edge: 0.7 })).rotateX(PI / 2)], [0, some(THREE, k => { for (let i = 0; i < 15; i++) { const x = (i % 5 - 2) * 0.026, z = (floor(i / 5) - 1) * 0.017; k.add(new THREE.CylinderGeometry(0.0042, 0.0036, 0.030, 5), 0xfffaf1, x, -0.024, z); } k.rod([[0.070, 0.004, 0], [0.130, 0.012, 0], [0.175, 0.010, 0]], 0.0125, 0x7cc7ae, { along: 5, seg: 8 }); })], [1, some(THREE, k => k.fluff(0, 0, 0, 0.034, 0xf5d3a4, { seg: 10, rows: 7, amp: 0.20, squash: 0.62 }))]]; },
    // a leaf as large as an umbrella, held by its stalk; the rain runs off it
    leaf(THREE) { return [[0, some(THREE, k => {
      k.rod([[0, -0.070, 0], [0.004, 0.080, 0], [0, 0.205, 0.004]], t => lerp(0.0125, 0.0095, t), 0x7fae4c, { along: 8, seg: 7 });
      const R = a => 0.300 * (1 + 0.055 * cos(a) - 0.40 * Math.exp(-((T.away(a + PI) / 0.20) ** 2))) * (1 + 0.020 * cos(a * 9)), f = (q, a, up) => [sin(a) * R(a) * q, 0.222 - 0.100 * q ** 2.2 + 0.010 * cos(a * 9) * q + up, -cos(a) * R(a) * q];
      const vein = a => 0.5 + 0.5 * cos(a * 9);
      k.surf(54, 7, (u, v) => f(1 - v, u * TAU, 0.006), null, { loop: true, tint: (u, v) => T.mix(0x6fae4d, 0xa7d36c, clamp(0.25 + 0.75 * vein(u * TAU) ** 6 + 0.25 * (1 - v), 0, 1)) }); k.surf(54, 7, (u, v) => f(1 - v, u * TAU, -0.004), 0x9ccb74, { loop: true, flip: true });
    })], ...Array.from({ length: RUNS }, (_, i) => [1 + i, some(THREE, k => k.ball(0, 0, 0, 0.012, 0.017, 0.012, 0xbfe6fa, { seg: 8 }))])]; },
    petal(THREE) { return [[0, some(THREE, k => { k.surf(12, 5, (u, v) => { const a = u * TAU, q = 1 - v, notch = 1 - 0.24 * Math.exp(-((T.away(a) / 0.28) ** 2)); return [sin(a) * 0.036 * q * notch, 0.012 * q * q, -cos(a) * 0.047 * q * notch]; }, null, { loop: true, tint: (u, v) => T.mix(0xffa6bf, 0xffdbe4, v) }); k.surf(12, 5, (u, v) => { const a = u * TAU, q = 1 - v, notch = 1 - 0.24 * Math.exp(-((T.away(a) / 0.28) ** 2)); return [sin(a) * 0.036 * q * notch, 0.012 * q * q - 0.002, -cos(a) * 0.047 * q * notch]; }, 0xffb7cb, { loop: true, flip: true }); })]]; },
  };
  const made = new Map();
  function shape(THREE, key, o) {
    if (made.has(key)) return made.get(key);
    const pos = [], nor = [], col = [], si = [], sw = [], index = []; let bones = 0;
    for (const [bone, g] of TOOLS[key](THREE, o)) {
      const base = pos.length / 3, { position: p, normal: n, color: c } = g.attributes; bones = max(bones, bone + 1);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i)); si.push(bone, 0, 0, 0); sw.push(1, 0, 0, 0); }
      for (let i = 0; i < g.index.count; i++) index.push(base + g.index.getX(i)); g.dispose();
    }
    const g = new THREE.BufferGeometry(); for (const [name, l, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinWeight', sw, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setIndex(index); g.userData.shared = true;
    const out = { geometry: g, bones }; made.set(key, out); return out;
  }

  // ==================== what they do ====================
  const DO = { __proto__: null }, STAND = {}, ONCE = { __proto__: null };
  // Up between a and b, there until c, down again by d; there and back.
  const hill = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c))), part = (t, a, b) => smooth((t - a) / (b - a)), wave = (t, w, p = 0) => sin(t * w + p) * SMALL;
  // Everything here gets c: P the pose, L(k, x, y, z) R(…) both(…) elbows(…) hands k of the way to a place before the body, k how much of
  // it there is just now, u seconds into the round, n which round it is, at the place it is about, seen from the doll (x to its right, y up
  // from the floor, z behind it), e how lively this one is. step(d): back by d metres, on its feet. grab(arm, on, x, y, z): a hand to a place
  // seen from the doll, whatever the body does. put(c): the tool, once the hands are where they are: c.hand(±1), c.tb its bones.
  const LIVELY = { saesun: 1.15, yeobaek: 0.7, salgu: 1.2 };
  // T: seconds a round takes. at: where to look for it if nobody said. kneel: on its knees meanwhile. eyes: false: they go their own way
  Object.assign(STAND, { water: 0.78, prune: 0.66, weed: 0.50, whisper: 0.60, view: 1.35, straighten: 0.82, dust: 0.90, toy: 0.95, brush: 0.56, leaf: 0.60 });
  Object.assign(DO, {
    // Up with the can, a long drink, and a look at how it likes that.
    water: { T: 7.6, tool: 'can', at: [0, 0.2, -0.78], pose(c) {
      const { P, k, u } = c, lift = hill(u, 0.2, 1.1, 4.9, 5.7), dip = hill(u, 0.95, 1.55, 4.5, 5.0), sway = wave(u, 4.2) * dip, see = hill(u, 5.4, 6.0, 6.9, 7.5);
      c.cy = lerp(0.365, 0.545, lift); c.dip = 0.80 * dip + 0.04 * sway; const x = 0.030 * sway; c.cx = x;
      c.L(k, x - 0.118, c.cy + 0.004, -0.395); c.R(k, x + 0.118, c.cy + 0.004, -0.395);
      P.lean += (0.15 * dip + 0.16 * see) * k; P.bow += (0.10 + 0.14 * dip + 0.10 * see + 0.10 * abs(sin(u * 5.2)) * see) * k; P.tilt += (0.10 * dip * (c.n % 2 ? 1 : -1) + 0.16 * see * (c.n % 2 ? -1 : 1)) * k; P.roll += 0.030 * sway * k; P.turn += 0.05 * sway * k; P.tall += 0.030 * hill(u, 0.2, 0.6, 0.8, 1.3) * k; P.wag += (dip + 1.4 * see) * k;
    }, put(c) {
      const b = c.tb; b[0].position.copy(c.hand(-1)).add(c.hand(1)).multiplyScalar(0.5); b[0].position.y -= 0.004; b[0].position.z -= 0.020; b[0].rotation.set(-c.dip - c.P.lean, 0, 0);
      const { HANDLE: h, ROSE } = c.o.can, tip = c.v.set(...ROSE).applyEuler(b[0].rotation).add(b[0].position), s = c.u - 1.5, long = 3.0, F = 0.36, x1 = clamp(c.at.x, -0.10, 0.10), z1 = min(tip.z - 0.06, clamp(c.at.z, -0.90, -0.62)), down = c.floor + 0.004;
      for (let i = 0; i < DROPS; i++) {
        const lag = i / DROPS * F, born = lag + floor((s - lag) / F) * F, q = (s - born) / F, one = b[1 + i], side = (i % 5 - 2);
        if (s < lag || born < 0 || born > long || !c.k) { one.scale.setScalar(0); continue; }
        const y = tip.y - c.floor; one.position.set(lerp(tip.x + side * 0.016, x1 + side * 0.040, q), c.floor + y * (1 - 0.30 * q - 0.70 * q * q), lerp(tip.z, z1 + (i % 2 ? 0.03 : -0.02), q)); const fat = 0.0125 + 0.0025 * q;
        one.quaternion.setFromUnitVectors(c.UP, c.w.set(x1 - tip.x, -y * (0.30 + 1.4 * q), z1 - tip.z).normalize()); one.scale.set(fat, fat * lerp(3.4, 1.7, q), fat);
      }
      for (let i = 0; i < WET; i++) { const wet = part(s, F + i * 0.10, F + 0.7), dry = part(s, long + 0.7, long + 1.6), r = 0.085 * wet * (1 - dry); b[1 + DROPS + i].position.set(x1 + (i - 1) * 0.075, down, z1 + (i % 2 ? 0.02 : -0.02)); b[1 + DROPS + i].scale.set(max(1e-4, r), 0.005, max(1e-4, r * 0.8)); }
    } },
    // A snip here, a snip there; back a step, the head on one side: yes, that is better.
    prune: { T: 7.2, tool: 'shears', at: [0, 0.45, -0.66], pose(c) {
      const { P, k, u } = c, i = min(2, floor(u / 1.15)), q = u - i * 1.15, back = hill(u, 3.7, 4.4, 6.2, 7.0), work = 1 - back, spot = [[0.13, 0.08], [-0.07, 0.15], [0.05, -0.05]], from = spot[max(0, i - 1)], to = spot[i], m = i && u < 3.5 ? part(q, 0, 0.35) : 1;
      const y = clamp(c.at.y, 0.18, 0.80), low = clamp((0.62 - y) / 0.5, 0, 1); c.snip = u < 3.45 ? max(0, sin(clamp((q - 0.30) / 0.72, 0, 1) * TAU * 2)) : 0; c.cut = i;
      const again = part(u, 4.8, 5.6), x = lerp(lerp(from[0], to[0], m), spot[0][0], again), h = lerp(lerp(from[1], to[1], m), spot[0][1], again); c.R(k * work, 0.16 + x * 0.6, clamp(y + h + 0.10, 0.24, 0.78), -0.41 + 0.05 * low); c.L(k * work, -0.17, clamp(y + 0.06, 0.24, 0.62), -0.40); c.R(k * back, 0.300, 0.420, -0.170); c.L(k * back, -0.330, 0.345, -0.060); c.elbows(k * back, 0.10, 0.02, 0.04);
      P.lean += (0.10 + 0.24 * low) * work * k - 0.07 * back * k; P.tall -= 0.05 * low * work * k; P.bow += (0.12 + 0.14 * low) * work * k; c.step(0.135 * back); const side = c.n % 2 ? 1 : -1;
      P.tilt += (0.12 * wave(u, TAU / 3.6) * work + 0.24 * side * hill(u, 4.2, 4.6, 5.1, 5.5) - 0.18 * side * hill(u, 5.1, 5.5, 5.8, 6.2)) * k; P.bow += 0.20 * hill(u, 5.75, 6.0, 6.05, 6.35) * k; P.wag += 1.4 * back * k; P.roll += 0.03 * c.snip * k;
    }, put(c) {
      const b = c.tb, h = c.hand(1), to = c.w.set(c.at.x * 0.5 + 0.02, h.y + 0.02 - 0.10 * (1 - smooth(c.k)), h.z - 0.3).sub(h).normalize(), open = 0.10 + 0.36 * c.snip;
      for (const [i, s] of [[0, 1], [1, -1]]) { b[i].position.copy(h); b[i].quaternion.setFromUnitVectors(c.UP, to).multiply(c.turn(0, 0, 1, -s * open / 2)); }
      // what falls: one leaf for each spot
      for (let i = 0; i < LEAVES; i++) { const s = c.u - i * 1.15 - 0.55, l = b[2 + i]; if (s < 0 || s > 1.7) { l.scale.setScalar(0); continue; } const q = min(1, s / 0.75), y0 = clamp(c.at.y, 0.18, 0.80) + 0.12; l.position.set(0.04 - i * 0.05 + 0.05 * sin(s * 6), lerp(y0, c.floor + 0.012, q * q), -0.56 + 0.03 * i); l.rotation.set(1.4 * q, i * 2 + s * 2 * (1 - q), 1.2 * (1 - q)); l.scale.setScalar(min(1, s * 8) * (1 - part(s, 1.35, 1.7))); }
    } },
    // It pulls; it holds; and there it is. How it looks at it! Then it lays it down carefully, to grow somewhere else.
    weed: { T: 9.4, tool: 'weed', kneel: true, at: [0, 0.05, -0.50], pose(c) {
      const { P, k, u } = c, s = c.n % 2 ? -1 : 1, down = hill(u, 0, 0.7, 2.55, 2.72), tug = down * (hill(u, 0.9, 1.10, 1.14, 1.4) + 1.2 * hill(u, 1.5, 1.72, 1.78, 2.05) + 1.6 * hill(u, 2.15, 2.50, 2.60, 2.74)), pop = hill(u, 2.66, 2.80, 2.95, 3.45), hold = hill(u, 2.7, 3.0, 6.0, 6.7), lay = hill(u, 6.0, 6.8, 7.2, 7.9), pat = hill(u, 7.4, 7.8, 8.7, 9.3), tap = max(0, sin(u * 9)) * pat;
      c.got = u > 2.68 && u < 7.35 ? 1 : 0; c.lies = lay;
      c.grab(1, k * down, 0.045 + 0.04 * s, 0.075, -0.50); c.grab(-1, k * down, -0.075 + 0.04 * s, 0.075, -0.48);
      c.R(k * hold, 0.085, 0.460 + 0.20 * pop, -0.420); c.L(k * hold, -0.090 + 0.03 * sin(u * 3.2) * part(u, 4.2, 4.6), 0.500 + 0.22 * pop, -0.400 - 0.02 * pop); c.grab(1, k * lay, 0.40, 0.100, -0.24); c.grab(-1, k * pat, 0.02, 0.085 + 0.05 * tap, -0.47); c.grab(1, k * pat, 0.12, 0.085 + 0.05 * (pat - tap), -0.47);
      P.lean += (0.30 * down - 0.22 * tug - 0.20 * pop + 0.16 * pat) * k; P.bow += (0.20 * down - 0.05 * tug - 0.16 * pop + 0.24 * hold * part(u, 3.3, 3.8) + 0.18 * lay + 0.16 * pat) * k; P.tilt += (0.24 * hill(u, 3.6, 4.1, 4.9, 5.4) - 0.22 * hill(u, 4.9, 5.4, 6.0, 6.4)) * k; P.turn -= 0.42 * lay * k; P.look += 0.34 * lay * k; P.y += 0.030 * pop * SMALL * k; P.roll += 0.02 * wave(u, 30) * tug * k; P.wag += (0.6 + 2 * pop) * k;
      if (u > 4.0 && u < 4.35) P.shut = max(P.shut, 1.4 * hill(u, 4.0, 4.08, 4.2, 4.33) * k);
    }, put(c) { const b = c.tb[0], h = c.hand(1); b.position.copy(h); b.position.y += 0.050; b.rotation.set(-0.15, 0, -0.9 * c.lies + 0.10 * wave(c.u, 5) * (1 - c.lies)); b.scale.setScalar(1.45 * c.got * (1 - part(c.u, 7.05, 7.35)) * part(c.u, 2.66, 2.78) || 1e-4); } },
    // A secret, behind its hand; then what the plant says to that.
    whisper: { T: 8.4, at: [0, 0.35, -0.60], pose(c) {
      const { P, k, u } = c, s = c.n % 2 ? -1 : 1, y = clamp(c.at.y, 0.10, 1.0), low = clamp((0.80 - y) / 0.6, 0, 1), here = hill(u, 0, 0.9, 7.6, 8.4), talk = hill(u, 0.8, 1.1, 3.7, 4.0) * (0.55 + 0.45 * max(0, sin(u * 2.1))), ear = hill(u, 4.0, 4.6, 6.3, 6.8), joy = hill(u, 6.5, 6.8, 7.3, 7.7), nod = abs(sin(u * 6.4)) * talk, near = s > 0 ? c.R : c.L, far = s > 0 ? c.L : c.R;
      P.lean += (0.22 + 0.30 * low) * here * k; P.tall -= 0.10 * low * here * k; P.y -= 0.020 * low * here * k; P.z += 0.035 * low * here * k; P.flx -= 0.022 * here * k; P.frx += 0.022 * here * k;
      P.bow += (0.18 * here + 0.075 * nod - 0.16 * ear - 0.10 * joy) * k; P.look += s * (0.16 * talk + 0.62 * ear) * k; P.tilt += (-0.10 * talk + 0.20 * ear) * s * k + 0.05 * wave(u, 3) * talk * k; P.roll += 0.06 * wave(u, 15) * joy * k; P.y += 0.018 * abs(wave(u, 13)) * joy * k; P.wag += (0.5 + ear + 2 * joy) * k;
      const hush = here * (1 - ear) * (1 - joy), xs = s > 0 ? 1 : -1; near(k * hush, xs * 0.215, 0.660, -0.420); near(k * ear, xs * 0.395, 0.835, -0.165); far(k * here * (1 - joy), -xs * 0.165, 0.300, -0.315); c.both(k * joy, 0.100, 0.520, -0.390); if (s > 0) P.erx += 0.10 * k * hush; else P.elx -= 0.10 * k * hush;
      P.shut = max(P.shut, 1.4 * hill(u, 4.9, 5.0, 5.6, 5.75) * k);      // it listens with its eyes closed
    } },
    // At last, rain!
    rainy: { T: 7.4, eyes: false, pose(c) {
      const { P, k, u } = c, open = hill(u, 0, 0.6, 5.0, 5.6), go = CALM ? 0 : part(u, 2.2, 4.3), turning = CALM ? 0 : hill(u, 2.1, 2.5, 4.0, 4.4), hop = max(0, sin(PI * clamp((u - 5.0) / 0.42, 0, 1))) + 0.7 * max(0, sin(PI * clamp((u - 5.52) / 0.36, 0, 1))), squat = hill(u, 4.78, 4.95, 4.98, 5.1) + 0.8 * hill(u, 5.38, 5.46, 5.48, 5.56) + 0.7 * hill(u, 5.84, 5.92, 5.95, 6.15), cup = hill(u, 6.0, 6.4, 6.9, 7.4), step = sin(u * 11) * turning;
      c.both(k * open, 0.500, 0.690 + 0.030 * wave(u, 4), -0.050); c.both(k * cup, 0.075, 0.560, -0.440); P.spin += turnTo(go * TAU, 0) * k; if (go > 0 && go < 1 && k > 0.98) P.spin = go * TAU;
      P.bow -= (0.42 * open + 0.10 * cup) * k; P.lean -= 0.09 * open * k; P.roll += (0.07 * wave(u, 2.6) * open * (1 - turning) + 0.07 * turning) * k; P.tilt += 0.10 * wave(u, 2.6, 0.7) * open * k; P.y += (0.125 * hop * SMALL + 0.012 * abs(step)) * k; P.tall += (0.05 * hop - 0.08 * squat) * k; P.wag += 2 * k;
      P.fly += (0.11 * hop * SMALL + 0.055 * max(0, step)) * k; P.fry += (0.11 * hop * SMALL + 0.055 * max(0, -step)) * k; P.shut = max(P.shut, 1.4 * hill(u, 0.8, 0.95, 1.7, 1.85) * k);
    } },
    // A hand at its chin; closer; further off again; the head to the other side.
    view: { T: 12.5, at: [0, 1.45, -1.35], pose(c) {
      const { P, k, u } = c, near = hill(u, 2.6, 3.4, 5.2, 6.0), back = hill(u, 6.6, 7.4, 10.6, 11.6), s = (1 - 2 * part(u, 8.4, 9.0)) * (c.n % 2 ? 1 : -1), nod = hill(u, 10.0, 10.25, 10.3, 10.65), chin = 1 - 0.85 * near;
      c.R(k * chin, 0.080, 0.600 + 0.008 * wave(u, 3), -0.395); P.erx += 0.20 * k * chin; P.ery -= 0.10 * k * chin; c.L(k * chin, -0.020, 0.420, -0.345); P.elx -= 0.16 * k * chin; c.both(k * near, 0.115, 0.330, 0.200); c.elbows(k * near, 0.20, 0.02, 0.05);
      P.lean += (0.24 * near - 0.05 * back) * k; P.hz -= 0.040 * near * k; P.bow -= (0.16 - 0.05 * near) * k; P.bow += 0.26 * nod * k; P.look += (0.16 * sin((u - 2.6) * 1.9) * near) * k; P.tilt += (0.16 * s * (1 - near)) * k; c.step(-0.10 * near + 0.16 * back); P.wag += 0.7 * near * k;
    } },
    // Up on its stool; both hands to the frame. A hair to the left. A hair back. So. And down again, to see it from there.
    straighten: { T: 9.6, tool: 'stool', at: [0, 1.45, -0.82], pose(c) {
      c.climb(c.u, 0.15, 0.65, 5.3, 5.8); const { P, k, u } = c, up = hill(u, 0.8, 1.4, 4.7, 5.2), back = hill(u, 5.7, 6.2, 8.7, 9.4), left = part(u, 1.8, 2.5) - 0.6 * part(u, 3.3, 3.8), s = c.n % 2 ? -1 : 1, d = 0.050 * left * s, w = clamp((c.w0 || 0.62) / 2, 0.20, 0.33), y = clamp(c.at.y - (c.h0 || 0.7) * 0.36, 0.70, 1.17), z = c.at.z + 0.03;
      c.grab(-1, k * up, c.at.x - w + d, y + 0.5 * d, z); c.grab(1, k * up, c.at.x + w + d, y - 0.5 * d, z); c.toes(0.040 * up);
      P.x += 0.5 * d * up * k; P.roll -= 0.9 * d * up * k; P.bow -= (0.13 * up + 0.12 * back) * k; P.tilt += (0.20 * s * hill(u, 2.5, 2.8, 3.1, 3.4) - 0.16 * s * hill(u, 6.3, 6.7, 7.0, 7.4)) * k; P.lean += 0.05 * up * k; P.bow += (0.30 * hill(u, 7.5, 7.75, 7.8, 8.15)) * k; P.wag += back * k; c.step(0.13 * back);
      c.both(k * back, 0.115, 0.335, 0.205); c.elbows(k * back, 0.20, 0.02, 0.05);
    }, put(c) { c.stand(c.tb[0]); } },
    // Along the frame in little flicks, never on the picture; then it gets down and shakes the dust out, looking the other way.
    dust: { T: 10, tool: 'duster', at: [0, 1.45, -0.90], pose(c) {
      const { P, k, u } = c; c.climb(u, 0.15, 0.65, 6.1, 6.6); const w = clamp((c.w0 || 0.7) / 2, 0.2, 0.40), low = clamp(c.at.y - (c.h0 || 0.8) / 2 - 0.02, 0.95, 1.22), on = hill(u, 0.6, 1.2, 5.6, 6.1), along = part(u, 1.2, 4.0), rise = part(u, 4.1, 5.4), flick = wave(u, 13) * on, shake = hill(u, 6.6, 7.1, 8.8, 9.6), rattle = wave(u, 24) * hill(u, 7.1, 7.3, 8.3, 8.6), s = c.n % 2 ? -1 : 1;
      const x = c.at.x + s * lerp(-w, w, along) + 0.030 * flick, y = lerp(low, low + 0.26, rise) + 0.014 * abs(flick); c.tip = [x, y, c.at.z + 0.05]; const sx = 0.23, sy = 0.62 + STEP.y, dx = x - sx, dy = y - sy, dz = c.at.z + 0.06 - STEP.z, len = hypot(dx, dy, dz) || 1, r = clamp(len - 0.31, 0.22, 0.58);
      c.grab(1, k * on, sx + dx / len * r, sy + dy / len * r, STEP.z + dz / len * r); c.R(k * shake, 0.470, 0.400 + 0.022 * rattle, -0.120); c.L(k * on, -0.300, 0.395, 0.100); P.elx -= 0.10 * on * k; c.away = 1 - on; c.rattle = rattle; c.flick = flick;
      c.toes(0.030 * on); P.turn -= 0.16 * s * lerp(-1, 1, along) * on * k; P.bow -= 0.12 * on * k; P.roll += (0.016 * flick + 0.05 * shake) * k; P.look += (0.62 * shake) * k; P.bow += 0.05 * shake * k; P.shut = max(P.shut, 1.5 * hill(u, 7.1, 7.25, 8.2, 8.4) * k); P.wag += 0.8 * on * k; c.step(0.13 * shake);
    }, put(c) {
      const h = c.hand(1), b = c.tb, to = c.w.set(...c.tip).sub(h).normalize(), side = c.v.set(0.45 + 0.10 * c.rattle, -0.88, -0.15).normalize(); to.lerp(side, smooth(c.away)).normalize(); c.stand(b[2]);
      b[0].position.copy(h); b[0].quaternion.setFromUnitVectors(c.UP, to); b[1].position.copy(h).addScaledVector(to, 0.14); b[1].quaternion.copy(b[0].quaternion).multiply(c.turn(0, 0, 1, -0.16 * c.flick * (1 - c.away) + 0.22 * c.rattle));
    } },
    // It writes, looks up, thinks with the pencil at its cheek, and writes on.
    note: { T: 9.6, tool: 'book', eyes: false, pose(c) {
      const { P, k, u } = c, up = hill(u, 3.2, 3.7, 5.0, 5.5), chin = hill(u, 5.0, 5.5, 6.5, 6.9), write = 1 - max(up, chin), dot = hill(u, 9.0, 9.1, 9.12, 9.3), row = (u / 1.2) % 1, line = row < 0.86 ? row / 0.86 : 1 - smooth((row - 0.86) / 0.14); c.write = write; c.chin = chin; c.up = up;
      c.L(k, -0.135, 0.455, -0.355); P.elx -= 0.08 * k; c.R(k * write, 0.010 + 0.085 * line + 0.006 * sin(u * 31), 0.545 + 0.006 * sin(u * 23) - 0.02 * dot, -0.420); c.R(k * up, 0.150, 0.480, -0.360); c.R(k * chin, 0.200, 0.650, -0.385); P.erx += 0.12 * k;
      P.bow += (0.27 * write - 0.17 * up + 0.05 * chin + 0.10 * dot) * k; P.look += 0.10 * sin(u * 1.7) * up * k; P.tilt += (0.05 * write - 0.17 * chin) * k; P.roll += 0.010 * wave(u, 11) * write * k; P.lean += 0.03 * write * k;
    }, put(c) {
      const b = c.tb, l = c.hand(-1), r = c.hand(1); b[0].position.set(l.x + 0.110, l.y + 0.055, l.z - 0.045); b[0].rotation.set(-0.78 - c.P.lean, 0, 0.04); b[0].scale.setScalar(1.12);
      // its point on the page while it writes
      const to = c.w.set(0.30, 0.86, 0.42).normalize(); if (c.chin) to.lerp(c.v.set(0.10, 0.98, 0.10), smooth(c.chin)).normalize(); b[1].quaternion.setFromUnitVectors(c.UP, to); b[1].position.copy(r).addScaledVector(to, -0.062);
    } },
    // Hands behind its back. A long time. A sigh. On its toes, to see what is behind the island.
    sea: { T: 14, eyes: false, behind: true, pose(c) {
      const { P, k, u } = c, sigh = hill(u, 4.0, 5.2, 5.6, 7.2), toe = hill(u, 8.6, 9.2, 10.6, 11.3), s = sin(u * TAU / 14);
      c.back(k); P.roll += 0.030 * s * k; P.tilt += (0.10 * sin(u * TAU / 14 + 1)) * k; P.look += 0.20 * sin(u * TAU / 14 - 0.6) * k; P.tall += (0.045 * sigh - 0.010) * k; P.lean += (0.05 * toe - 0.05 * sigh) * k; P.bow -= (0.05 + 0.08 * toe) * k; P.bow += 0.10 * hill(u, 6.0, 6.8, 7.0, 8.0) * k;
      P.y += 0.070 * toe * k; P.fly += 0.040 * toe * k; P.fry += 0.040 * toe * k; P.fla -= 0.62 * toe * k; P.fra -= 0.62 * toe * k; P.roll += 0.016 * wave(u, 7) * toe * k;
    } },
    // Here, puss! … Here? … Oh well.
    call: { T: 10.4, kneel: true, eyes: false, pose(c) {
      const { P, k, u } = c, out = hill(u, 0, 0.6, 6.0, 6.7), rub = sin(u * 15) * hill(u, 0.8, 1.0, 2.1, 2.4) + sin(u * 15) * hill(u, 3.9, 4.1, 5.2, 5.5), hope = hill(u, 3.6, 4.0, 5.3, 5.8), seek = hill(u, 2.2, 2.6, 3.4, 3.8), drop = hill(u, 6.0, 6.6, 7.2, 7.7), shrug = hill(u, 7.3, 7.8, 8.7, 9.3), s = c.n % 2 ? -1 : 1;
      c.R(k * out, 0.170 + 0.018 * rub * SMALL, 0.300 + 0.05 * hope, -0.560 - 0.03 * hope); c.L(k * out, -0.190, 0.265, -0.320); c.both(k * shrug, 0.415, 0.470, -0.225); c.elbows(k * shrug, 0.05, -0.07, 0.02);
      P.lean += (0.08 + 0.13 * hope) * out * k - 0.04 * shrug * k; P.bow += (0.10 * out - 0.16 * hope + 0.42 * drop - 0.12 * shrug) * k; P.look += (0.55 * s * sin((u - 2.2) / 1.6 * TAU) * seek) * k; P.tilt += (0.12 * wave(u, 3.1) * out * (1 - seek) + 0.22 * s * shrug) * k; P.tall += (0.030 * hope - 0.060 * drop + 0.035 * shrug) * k; P.wag += (1.6 * hope + 0.6 * out) * k;
    } },
    // All its art, and the cat does not even look.
    toy: { T: 10.6, tool: 'feather', kneel: true, at: [0, 0.12, -0.95], pose(c) {
      const { P, k, u } = c, first = hill(u, 0, 0.5, 3.0, 3.5), stare = hill(u, 3.1, 3.6, 4.6, 5.0), big = hill(u, 4.7, 5.2, 7.2, 7.6), slump = hill(u, 7.4, 8.2, 9.7, 10.5), w = (0.13 * wave(u, 5.2) * first + 0.20 * wave(u, 7.8) * big), y = 0.10 + 0.07 * abs(wave(u, 5.2)) * first + 0.15 * abs(wave(u, 7.8)) * big + 0.07 * stare;
      const z = max(c.at.z + 0.22, -0.95); c.tip = [c.at.x + w, max(0.035, y * (1 - slump)), z]; c.R(k, 0.265 + 0.32 * w, 0.470 + 0.10 * big * abs(wave(u, 7.8)) - 0.15 * slump, -0.330 - 0.04 * big); c.L(k * (1 - slump), -0.175, 0.300, -0.320); c.L(k * slump, -0.100, 0.330, -0.330);
      P.lean += (0.05 * first + 0.14 * stare + 0.07 * big) * k; P.bow += (0.10 - 0.05 * big + 0.40 * slump) * k; P.tilt += (0.20 * stare * (c.n % 2 ? 1 : -1) + 0.10 * wave(u, 7.8, 1) * big) * k; P.roll += (0.035 * wave(u, 5.2) * first + 0.075 * wave(u, 7.8) * big) * k; P.y += 0.018 * abs(wave(u, 7.8)) * big * k; P.tall += (0.02 * big - 0.055 * slump) * k; P.wag += (1.2 * first + 2.2 * big) * k;
    }, put(c) { const b = c.tb[0], h = c.hand(1), to = c.w.set(...c.tip).sub(h); to.y += 0.02; b.position.copy(h); b.quaternion.setFromUnitVectors(c.UP, to.normalize()); const long = clamp(hypot(c.tip[0] - h.x, c.tip[1] - h.y, c.tip[2] - h.z) / 0.60, 0.8, 1.35); b.scale.set(1, long, 1); } },
    // From the neck to the tail, and up again through the air; then it wonders how much hair there can be on one cat.
    brush: { T: 9.0, tool: 'brush', kneel: true, at: [0, 0.16, -0.56], pose(c) {
      const { P, k, u } = c, stroke = hill(u, 0, 0.4, 6.2, 6.6), q = (u / 1.5) % 1, go = smooth(min(1, q / 0.68)), up = q > 0.68 ? sin(PI * (q - 0.68) / 0.32) : 0, x = lerp(-0.13, 0.15, q > 0.68 ? 1 - smooth((q - 0.68) / 0.32) : go), look = hill(u, 6.3, 6.9, 8.2, 8.9);
      const h = c.palm; c.grab(1, k * stroke, (h ? h.x : c.at.x) + x, (h ? h.y : c.at.y + 0.02) + 0.045 + 0.07 * up, h ? h.z : c.at.z); c.R(k * look, 0.120, 0.520, -0.430); c.L(k * (1 - look), -0.185, 0.270, -0.350); c.L(k * look, -0.075, 0.500 + 0.03 * wave(u, 12) * look, -0.410); c.look = look; c.hair = part(u, 1, 6);
      P.lean += (0.15 * stroke + 0.02) * k; P.bow += (0.17 + 0.05 * look) * k; P.turn -= 0.40 * x * stroke * k; P.tilt += (0.07 * wave(u, 2.1) * stroke + 0.19 * look) * k; P.wag += (1.1 + look) * k;
    }, put(c) { const b = c.tb, h = c.hand(1); b[0].position.copy(h); b[0].position.y -= 0.045 * (1 - c.look); b[0].rotation.set(1.15 * c.look, PI * 0.06, 0.10 * c.look, 'YXZ'); b[0].scale.setScalar(1.25); b[1].position.set(0, -0.034, 0).applyEuler(b[0].rotation).add(b[0].position); b[1].scale.setScalar(max(1e-3, c.hair * (0.55 + 0.45 * c.look) * (1 - part(c.u, 8.3, 8.8)))); } },
    // The cat is dry. That is what counts.
    leaf: { T: 6.8, tool: 'leaf', kneel: true, at: [0, 0.12, -0.60], pose(c) {
      const { P, k, u } = c, cold = hill(u, 1.8, 2.1, 2.9, 3.2), shiver = sin(u * 38) * cold * (CALM ? 0 : 1), sky = hill(u, 3.4, 3.9, 4.9, 5.4), s = c.n % 2 ? -1 : 1;
      c.R(k, 0.185, 0.355 + 0.012 * wave(u, 2.4), -0.480); c.L(k * (1 - cold), -0.165, 0.275, -0.330); c.L(k * cold, 0.055, 0.430, -0.330); P.elx -= 0.16 * k * cold;
      P.bow += (0.17 - 0.44 * sky + 0.08 * cold) * k; P.lean += 0.09 * k; P.tall -= 0.030 * cold * k; P.roll += 0.020 * shiver * k; P.tilt += (0.10 * s * hill(u, 0, 0.7, 6.0, 6.8) * (1 - sky) + 0.03 * shiver) * k; P.look -= 0.14 * k * (1 - sky); P.shut = max(P.shut, 1.5 * (hill(u, 2.0, 2.1, 2.7, 2.85) + hill(u, 4.2, 4.27, 4.4, 4.5)) * k); P.wag += 0.9 * k;
    }, put(c) {
      const b = c.tb, h = c.hand(1), to = c.w.set(clamp(c.at.x, -0.2, 0.2) - h.x * 0.55, 0.62, clamp(c.at.z, -0.75, -0.5) - h.z).normalize(); b[0].position.copy(h); b[0].quaternion.setFromUnitVectors(c.UP, to);
      for (let i = 0; i < RUNS; i++) { const q = (c.t / 1.15 + i * 0.37) % 1, a = i / RUNS * TAU + 0.4, hang = min(1, q / 0.45), fall = max(0, (q - 0.45) / 0.55), p = c.v.set(sin(a) * 0.305, 0.118 - 0.012 * hang, -cos(a) * 0.305).applyQuaternion(b[0].quaternion).add(h); p.y = lerp(p.y, c.floor + 0.01, fall * fall); b[1 + i].position.copy(p); b[1 + i].scale.setScalar(fall > 0.97 ? 1e-3 : hang * c.k + 1e-3); }
    } },
    // Again from the beginning: that one was the same as before. Or was it?
    count: { T: 9.2, eyes: false, pose(c) {
      const { P, k, u } = c, on = hill(u, 0, 0.5, 5.0, 5.4), i = floor(u / 0.8), q = (u / 0.8) % 1, over = smooth(q / 0.35), at = f => lerp(f(max(0, i - 1)), f(i), over), tap = on * hill(q, 0.15, 0.40, 0.48, 0.80), muddle = hill(u, 5.0, 5.5, 7.3, 7.8), shake = wave(u, 13) * hill(u, 7.7, 8.0, 8.7, 9.1), scratch = sin(u * 16) * hill(u, 5.7, 6.0, 7.0, 7.3);
      c.L(k * on, -0.130, 0.560, -0.420); P.elx -= 0.10 * on * k; c.R(k * on, 0.055 - 0.018 * at(n => n % 3) - 0.045 * tap, 0.610 + 0.060 * (1 - tap), -0.475 + 0.02 * tap); P.erx += 0.10 * on * k; c.R(k * muddle, 0.350 + 0.015 * scratch * SMALL, 0.965 + 0.014 * scratch * SMALL, -0.060); P.erx += 0.10 * k * muddle; c.L(k * muddle, -0.330, 0.375, -0.040);
      P.bow += (0.10 * on + 0.16 * tap - 0.05 * muddle) * k; P.look += (0.34 * at(n => sin(n * 2.4 + 0.8)) * on * (1 - 0.6 * tap) + 0.20 * shake) * k; P.tilt += (0.27 * muddle) * k; P.tall += 0.018 * tap * k; P.roll += 0.04 * muddle * k; P.wag += (0.8 * on) * k;
    } },
    sit: { T: 10, eyes: false, sits: true, pose(c) {
      const { P, k, u, who } = c, look = sin(u * TAU / 10), deep = hill(u, 3.0, 3.8, 5.0, 6.0);
      if (who === 'saesun') { P.tilt += 0.13 * wave(u, TAU / 2.5) * k; P.roll += 0.045 * wave(u, TAU / 2.5, 0.6) * k; P.y += 0.008 * abs(wave(u, TAU / 2.5)) * k; P.bow -= 0.06 * k; P.wag += 1.4 * k; }
      else if (who === 'yeobaek') { c.both(k, 0.048, 0.362, -0.345); c.elbows(k, 0.10, 0, 0.03); P.tall += (0.020 + 0.030 * deep) * k; P.look += 0.18 * look * k; P.bow -= 0.04 * k; }
      else { c.both(k, 0.330, 0.300, -0.120); P.lean += 0.12 * deep * k; P.bow += 0.30 * deep * k; P.look += (0.42 * look * (1 - deep) + 0.30 * sin(u * 3) * deep) * k; P.wag += deep * k; }
    } },
    stretch: { T: 3.3, once: true, eyes: false, plays: 'stretch' },
    // There. And there! It counts nothing, for once.
    stars: { T: 13, eyes: false, pose(c) {
      const { P, k, u } = c, point = hill(u, 4.0, 4.7, 7.6, 8.4), s = c.n % 2 ? -1 : 1, turn = sin(u * TAU / 13), ah = hill(u, 1.6, 2.2, 3.0, 3.8), near = s > 0 ? c.R : c.L;
      P.bow -= (0.47 + 0.05 * ah) * k; P.lean -= 0.13 * k; P.tall += 0.030 * ah * k; P.look += (0.26 * turn + 0.18 * s * point) * k; P.tilt += (0.08 * sin(u * TAU / 6.5) + 0.07 * s * point) * k; P.roll += 0.020 * turn * k; P.y += 0.006 * ah;
      if (c.who === 'yeobaek') c.back(k * (1 - point)); else c.both(k * (1 - point), 0.345, 0.345, 0.055); near(k * point, s * 0.400, 1.035 + 0.02 * wave(u, 2.2), -0.420); if (point) (s > 0 ? c.L : c.R)(k * point * 0.8, -s * 0.325, 0.350, 0.02); P.wag += 0.7 * k;
    } },
    sunset: { T: 12, eyes: false, pose(c) {
      const { P, k, u } = c, sigh = hill(u, 3.6, 4.8, 5.4, 7.0), s = sin(u * TAU / 12), still = c.who === 'yeobaek';
      if (still) c.back(k); else { c.both(k, 0.062, 0.480 + 0.018 * sigh, -0.365); c.elbows(k, 0.30, -0.03, 0.12); }
      P.tilt += (0.13 + 0.06 * s) * k * (c.who === 'salgu' ? -1 : 1); P.roll += 0.034 * s * k; P.x -= 0.010 * s * k; P.bow -= (0.09 + 0.05 * sigh) * k; P.tall += 0.045 * sigh * k; P.lean -= 0.05 * sigh * k; P.wag += (0.4 + 0.6 * sigh) * k; P.shut = max(P.shut, 1.4 * hill(u, 4.6, 4.75, 5.6, 5.8) * k);
    } },
    // It comes down this way and that, and the hand is there in time. A look; and off with it.
    blossom: { T: 9.6, tool: 'petal', eyes: false, pose(c) {
      const { P, k, u } = c, s = c.n % 2 ? -1 : 1, q = clamp(u / 4.4, 0, 1), sway = sin(q * TAU * 1.6) * (1 - q), land = part(u, 4.2, 4.5), away = clamp((u - 7.0) / 2.0, 0, 1), rest = [s * 0.115, 0.585, -0.545];
      c.fly = [lerp(s * 0.62, rest[0], smooth(q)) + 0.26 * sway * s, lerp(1.62, rest[1] + 0.03, q ** 0.9) + 0.05 * abs(sway), lerp(-0.85, rest[2], q)]; if (away) { c.fly = [rest[0] - s * 0.75 * away ** 1.4, rest[1] + 0.03 + 0.85 * away ** 1.2, rest[2] - 0.35 * away]; } c.land = land * (away ? 0 : 1); c.off = away; c.spin = u * 3;
      const hold = hill(u, 2.4, 3.6, 7.2, 8.4), see = hill(u, 4.4, 4.9, 6.4, 6.9), puff = hill(u, 6.6, 6.85, 7.0, 7.4), [x, y, z] = c.fly, near = s > 0 ? c.R : c.L, far = s > 0 ? c.L : c.R;
      near(k * hold, s * 0.115, 0.560 - 0.03 * hill(u, 4.2, 4.35, 4.36, 4.7), -0.535); far(k * hill(u, 4.5, 5.0, 6.6, 7.2), -s * 0.040, 0.500, -0.470); const f = k * part(u, 0, 0.7) * (1 - part(u, 8.4, 9.4)); P.look += clamp(-Math.atan2(x, -z), -0.7, 0.7) * 0.8 * f * (1 - see); P.bow += (clamp(Math.atan2(0.92 - y, hypot(x, z)), -0.55, 0.45) * f * (1 - see)) + (0.34 * see - 0.10 * puff) * k; P.lean += (0.05 * hold + 0.07 * puff - 0.05 * (1 - q)) * k; P.tilt += (0.16 * s * see) * k; P.wag += (0.6 + 1.2 * see) * k; P.tall += 0.02 * see * k;
    }, put(c) { const b = c.tb[0], h = c.hand(c.n % 2 ? -1 : 1), p = c.v.set(...c.fly); if (c.land) p.lerp(c.w.copy(h).add(c.x.set(0, 0.055, -0.045)), c.land); b.position.copy(p); const f = 1 - c.land; b.rotation.set(0.5 * sin(c.spin) * f + 0.25, c.spin * 0.6 * f, 0.7 * sin(c.spin * 0.8) * f); b.scale.setScalar(1.6 * min(1, c.u * 3) * (1 - part(c.off, 0.75, 1)) + 1e-3); } },
  });

  // ==================== while one talks with them ====================
  // T: how long. base: a gesture of the doll's own (js/hall-doll.js) that this one goes with. c as above, with s seconds, p 0..1 and k; who is asked,
  // for each of them does it its own way.
  Object.assign(ONCE, {
    greet: { T: 1.75, base: 'greet', pose(c) {
      const { P, k, s, who } = c;
      if (who === 'saesun') { const hop = sin(PI * clamp((s - 0.10) / 0.34, 0, 1)) * SMALL, hat = hill(s, 0.30, 0.62, 1.15, 1.65) * k; P.y += 0.065 * hop * k; P.fly += 0.055 * hop * k; P.fry += 0.055 * hop * k; c.R(hat, 0.445, 1.065, -0.210); P.erx += 0.08 * hat; P.tilt += 0.13 * hat; P.wag += 2 * k; }
      else if (who === 'yeobaek') { const on = hill(s, 0, 0.30, 1.25, 1.75) * k; c.R(on, 0.040, 0.480, -0.355); P.erx += 0.24 * on; c.L(on, -0.115, 0.335, 0.205); P.elx -= 0.20 * on; P.lean += 0.17 * hill(s, 0.15, 0.55, 0.85, 1.45) * k; }
      else { const again = hill(s, 0.95, 1.12, 1.18, 1.45) * k, shy = hill(s, 0.85, 1.10, 1.40, 1.75) * k; P.bow += 0.40 * again; P.lean += 0.10 * again; c.R(shy, 0.335, 0.975, 0.020); P.erx += 0.10 * shy; P.tilt += 0.10 * shy; P.wag += 1.5 * k; }
    } },
    nod: { T: 1.5, pose(c) { const { P, k, s, who } = c, n = who === 'yeobaek' ? 1 : who === 'salgu' ? 3 : 2, d = 1.30 / n, q = s / d, down = q < n ? sin(PI * (q % 1)) ** 2 * k : 0; P.bow += (n === 1 ? 0.42 : 0.34) * down; P.hy -= 0.035 * down; P.lean += 0.05 * down; P.tall += (who === 'saesun' ? 0.02 : 0) * down; P.tilt += (who === 'saesun' ? 0.08 : 0) * hill(s, 0, 0.3, 1.2, 1.5) * k; P.wag += 0.8 * k * c.e; } },
    laugh: { T: 2.7, base: 'laugh', pose(c) { const { P, k, s, who } = c, on = hill(s, 0, 0.3, 2.2, 2.7) * k; if (who === 'yeobaek') { P.lean -= 0.16 * on; P.bow += 0.10 * on; P.look += 0.38 * on; } else if (who === 'salgu') { P.turn += 0.10 * wave(s, 9) * on; P.y += 0.016 * abs(wave(s, 9)) * on; } } },
    think: { T: 2.8, pose(c) {
      const { P, k, s, who } = c, on = hill(s, 0, 0.35, 2.25, 2.8) * k, up = hill(s, 1.55, 1.75, 2.1, 2.4) * k;
      if (who === 'saesun') { c.R(on, 0.215, 0.655, -0.405); P.erx += 0.13 * on; c.L(on, -0.330, 0.350, -0.030); P.tilt += (0.20 + 0.05 * wave(s, 5)) * on; P.look -= 0.24 * on; P.bow -= 0.16 * on; P.roll += 0.05 * on; }
      else if (who === 'yeobaek') { c.R(on, 0.075, 0.605, -0.395); P.erx += 0.20 * on; P.ery -= 0.10 * on; c.L(on, -0.015, 0.420, -0.345); P.elx -= 0.16 * on; P.bow += 0.13 * on; P.tilt -= 0.10 * on; P.look += 0.14 * on; }
      else { const q = sin(s * 17) * hill(s, 0.35, 0.5, 1.4, 1.6) * SMALL; c.R(on, 0.345 + 0.014 * q, 0.970 + 0.014 * q, -0.030); P.erx += 0.11 * on; c.L(on, -0.120, 0.360, -0.330); P.tilt += 0.24 * on; P.bow += 0.07 * on; P.look += 0.22 * sin(s * 3.2) * on; }
      P.bow -= 0.12 * up; P.tall += 0.035 * up; P.wag += up;      // an idea
    } },
    shrug: { T: 2.0, pose(c) { const { P, k, s, who } = c, on = hill(s, 0, 0.32, 1.35, 2.0) * k, up = hill(s, 0.12, 0.38, 0.95, 1.35) * k, big = who === 'yeobaek' ? 0.7 : 1; c.both(on, 0.405 * lerp(0.92, 1, big), 0.475 + 0.055 * up * big, -0.235); c.elbows(on, 0.07, -0.08, 0.03); P.tall -= 0.030 * up * big; P.hy -= 0.024 * up * big; P.tilt += (who === 'salgu' ? 0.26 : 0.18) * on * (who === 'yeobaek' ? -1 : 1); P.bow += (who === 'salgu' ? 0.12 : -0.04) * on; P.roll += 0.03 * on; } },
    // at: over there; without one, to its right.
    show: { T: 2.6, pose(c) {
      const { P, k, s, who } = c, on = hill(s, 0, 0.35, 2.0, 2.6) * k, a = c.at ? clamp(Math.atan2(c.at.x, -c.at.z), -1.9, 1.9) : 0.95, h = c.at ? clamp(c.at.y, 0.1, 1.5) : 0.72, q = a < 0 ? -1 : 1, l = c.at ? max(0.5, hypot(c.at.x, c.at.z)) : 1.2, r = 0.44 + 0.03 * wave(s, 6) * (who === 'yeobaek' ? 0 : 1), y = clamp(0.56 + (h - 0.56) * r / l, 0.30, 0.95), hand = q > 0 ? c.R : c.L, other = q > 0 ? c.L : c.R;
      hand(on, q * 0.20 + sin(a) * r, y, -cos(a) * r); if (who === 'yeobaek') { other(on, -q * 0.115, 0.335, 0.205); if (q > 0) P.elx -= 0.20 * on; else P.erx += 0.20 * on; } else other(on, -q * 0.340, 0.400, 0.000);
      P.turn -= 0.30 * clamp(a, -1, 1) * on; P.look -= clamp(a, -0.8, 0.8) * 0.45 * hill(s, 0.1, 0.5, 1.1, 1.6) * k; P.roll -= 0.045 * q * on; P.lean += 0.04 * on; P.tilt -= 0.07 * q * on; P.y += (who === 'saesun' ? 0.022 * abs(wave(s, 7)) : 0) * on; P.wag += c.e * on;
    } },
    glad: { T: 1.5, base: 'glad', pose(c) { const { P, k, s, who } = c, on = hill(s, 0, 0.25, 1.1, 1.5) * k; if (who === 'yeobaek') { P.y -= 0.02 * on; P.bow += 0.10 * on; P.tilt += 0.10 * on; } else if (who === 'saesun') { P.turn += 0.22 * wave(s, 9) * on; P.y += 0.02 * abs(wave(s, 9)) * on; } } },
    moved: { T: 3.1, base: 'moved', pose(c) { const { P, k, s, who } = c, on = hill(s, 0, 0.5, 2.5, 3.1) * k; if (who === 'yeobaek') P.look += 0.30 * hill(s, 0.8, 1.2, 1.9, 2.4) * k; else if (who === 'saesun') P.roll += 0.05 * wave(s, 4) * on; } },
    // Something for me, in both hands: looked at once more, then held out. js/hall-actors.js (given) keeps to these times for the thing itself.
    give: { T: 3.4, pose(c) {
      const { P, k, s, who } = c, on = hill(s, 0, 0.35, 2.05, 2.75) * k, out = hill(s, 0.90, 1.30, 1.95, 2.55) * k, eye = hill(s, 0.30, 0.55, 0.85, 1.15) * k, after = hill(s, 2.25, 2.55, 2.75, 3.4) * k;
      c.both(on, lerp(0.095, 0.105, out), lerp(0.455, 0.560, out), lerp(-0.400, -0.585, out)); c.elbows(on * (1 - out), 0.06, -0.03, 0.02); P.bow += 0.24 * eye; P.lean += 0.13 * out; P.wag += out;
      if (who === 'saesun') { P.y += 0.030 * abs(wave(s, 9)) * hill(s, 0.95, 1.15, 1.5, 1.8) * k * SMALL; P.tilt += 0.10 * eye - 0.10 * after; P.tall += 0.03 * after; }
      else if (who === 'yeobaek') { P.bow += 0.10 * out + 0.34 * after; P.lean += 0.05 * after; }
      else { P.look += 0.34 * hill(s, 1.15, 1.40, 1.75, 2.05) * k; P.tilt += 0.18 * out + 0.10 * after; P.tall -= 0.02 * eye; P.bow += 0.10 * after; }
    } },
    wave: { T: 2.1, base: 'wave', pose(c) { const { P, k, s, who } = c, on = hill(s, 0, 0.3, 1.7, 2.1) * k; if (who === 'saesun') { P.y += 0.030 * abs(wave(s, 8)) * on; P.fly += 0.025 * max(0, wave(s, 8)) * on; P.fry += 0.025 * max(0, -wave(s, 8)) * on; } else if (who === 'yeobaek') { P.bow += 0.07 * on; P.roll -= 0.02 * on; } else P.turn += 0.12 * wave(s, 7) * on; } },
  });
  H.folkBody = { create, STAND: Object.freeze(STAND), has: name => name in DO };

  // ==================== one of them ====================
  function create({ THREE, who }) {
    const look = LOOKS[who]; if (!look) return null;
    const motion = { speed: 0, seat: 0 }, acts = [], hands = [], reached = [{}, {}, {}, {}, {}, {}], v3 = () => new THREE.Vector3(), one = v3(), two = v3();
    let o = null, worn = [], gone = false, seen = null, now = null, said = null, says = [], t = 0, rest = 0, talk = 0, raised = 0;      // now: what it is doing; said: a gesture while talking
    let tool = null, wants = null;      // what it holds: { key, mesh, bones, on }
    // What every pose gets (see above). One for the whole of them: filled anew each time.
    const c = {
      THREE, who, e: LIVELY[who], P: null, o: null, tb: null, v: v3(), w: v3(), x: v3(), UP: new THREE.Vector3(0, 1, 0), quat: new THREE.Quaternion(), axis: v3(), floor: 0, at: { x: 0, y: 0, z: 0 }, palm: null,
      L: null, R: null, both: null, elbows: null,
      turn(x, y, z, a) { return c.quat.setFromAxisAngle(c.axis.set(x, y, z), a); },
      step(d) { const { P, k } = c, was = c.act.stepped || 0, go = d * k, v = abs(go - was) / max(1e-3, c.dt); c.act.stepped = go; c.act.pace = ease(c.act.pace || 0, min(1, v * 5), 0.08, c.dt); const l = sin(t * 15) * c.act.pace; P.z += go; P.flz += go; P.frz += go; P.fly += 0.040 * max(0, l); P.fry += 0.040 * max(0, -l); P.roll += 0.035 * l; },
      grab(arm, on, x, y, z) { if (on > 0.001) { const r = reached[hands.length]; if (r) hands.push(Object.assign(r, { arm, on, x, y, z })); } },
      // Onto the stool between a and b, down again between z0 and z1; up on its toes.
      climb(u, a, b, z0, z1) { const { P, k } = c, p = clamp((u - a) / (b - a), 0, 1), q = clamp((u - z0) / (z1 - z0), 0, 1), l = smooth(p) - smooth(q), hop = 0.10 * (sin(PI * p) + sin(PI * q)), y = (STEP.y * l + hop) * k, z = STEP.z * l * k; P.y += y; P.z += z; P.fly += y; P.fry += y; P.flz += z; P.frz += z; P.tall += 0.25 * hop * k; c.both(3 * hop * k, 0.420, 0.480, -0.060); raised = STEP.y * l * k; return l; },
      toes(d) { const { P, k } = c; P.y += d * k; P.fly += 0.9 * d * k; P.fry += 0.9 * d * k; P.fla -= 12 * d * k; P.fra -= 12 * d * k; },
      stand(b) { b.position.set(0, c.floor, STEP.z); b.rotation.set(0, 0, 0); },
      back(k) { c.both(k, 0.075, 0.345, 0.272); c.elbows(k, 0.27, 0.01, 0.04); },
      hand(q) { const b = q < 0 ? o.bone.handL : o.bone.handR; return (q < 0 ? one : two).copy(b.position).applyMatrix4(o.bone.body.matrix); },
    };
    // A place in the room, seen from the doll.
    function from(p, to = {}) { const a = root.rotation.y, dx = p.x - root.position.x, dz = p.z - root.position.z, s = root.scale.x || 1; to.x = (dx * cos(a) - dz * sin(a)) / s; to.y = ((p.y || 0) - root.position.y) / s; to.z = (dx * sin(a) + dz * cos(a)) / s; return to; }

    // What it is about may be somewhere else all of a sudden: the hands take a moment to follow.
    function calm(a, key, p, dt) { const was = a[key]; if (!was) a[key] = { x: p.x, y: p.y, z: p.z }; else for (const i of ['x', 'y', 'z']) p[i] = was[i] = ease(was[i], p[i], 0.12, dt); return p; }

    // ---- how it walks and stands about ----
    // One bounces along, one hardly seems to move, hands behind its back, one hurries and looks for cats everywhere.
    function manner(P, m, dt) {
      const w = m.walk, still = (1 - w) * (1 - m.sit) * (1 - m.knelt), s = sin(m.stride), cc = cos(m.stride), busy = now || said ? 1 : 0; rest = ease(rest, busy ? 0 : 1, 0.25, dt); const idle = rest * still;
      if (who === 'saesun') { P.y += 0.020 * abs(s) * w * SMALL; P.tilt += 0.055 * cc * w; P.bow -= 0.04 * w; P.lz -= 0.055 * s * w; P.rz += 0.055 * s * w; P.wag += 0.8 * w; P.roll += 0.026 * wave(t, 1.7) * idle; P.tilt += 0.050 * wave(t, 1.7, 0.8) * idle; }
      else if (who === 'yeobaek') { P.roll *= 1 - 0.45 * w; P.turn *= 1 - 0.40 * w; P.y -= 0.010 * w; P.lean += 0.02 * w; c.back(max(w, idle)); P.bow += 0.03 * idle; }
      else { P.lean += 0.075 * w; P.look += 0.30 * sin(m.stride * 0.42) * w; P.tilt += 0.06 * sin(m.stride * 0.42 + 1) * w; c.both(0.55 * w, 0.385, 0.470, -0.150); P.tall -= 0.012 * w; c.both(idle, 0.085, 0.395 + 0.008 * wave(t, 6), -0.340); c.elbows(idle, 0.24, 0.02, 0.07); P.look += 0.22 * sin(t * 0.5) * max(0, sin(t * 0.17)) * idle; }
    }

    const by = {
      start(bones) { o = c.o = bones; worn = o.dress(clothes(THREE, who, o)); },
      pose(P, HAND, m, dt) {
        t += dt; raised = 0; c.P = P; c.L = HAND.left; c.R = HAND.right; c.both = HAND.hands; c.elbows = HAND.elbows; c.dt = dt; hands.length = 0; if (!root) return;
        const waits = said && !(now && (now.G.sits || said.name === 'nod')); talk = clamp(talk + (waits ? dt : -dt) / 0.3, 0, 1);
        manner(P, m, dt);
        for (let i = acts.length - 1; i >= 0; i--) {
          const a = acts[i], on = a === now; a.k = clamp(a.k + (on ? dt : -dt) / (motion.speed > 0.05 ? 0.2 : 0.4), 0, 1); if (!on && !a.k) { acts.splice(i, 1); continue; }
          if (on && !talk) a.t += dt; const G = a.G; if (!G.pose) { if (on && a.t >= G.T) end(); continue; }
          Object.assign(c, { act: a, t: a.t, n: floor(a.t / G.T), k: smooth(a.k) * (1 - smooth(talk)), w0: a.at && a.at.w, h0: a.at && a.at.h }); c.u = a.t - c.n * G.T;
          if (a.at) from(a.at, c.at); else if (G.at) [c.at.x, c.at.y, c.at.z] = G.at; else c.at.x = c.at.y = c.at.z = 0;
          calm(a, 'near', c.at, dt);
          const h = a.hand ? a.hand() : null; c.palm = h ? calm(a, 'hold', from(h, a.palm || (a.palm = {})), dt) : a.hold = null; G.pose(c); a.shows = Object.assign(a.shows || {}, c); a.shows.at = Object.assign(a.was || (a.was = {}), c.at);
        }
        for (let i = says.length - 1; i >= 0; i--) {
          const g = says[i]; g.s += dt; if (g.cut) g.k -= dt / 0.2; if (g.s >= g.G.T || g.k <= 0) { says.splice(i, 1); over(g); }
          else { c.s = g.s; c.p = g.s / g.G.T; c.k = smooth(g.k); const at = c.at; c.at = g.at ? from(g.at, g.to) : null; g.G.pose(c); c.at = at; }
        }
      },
      reach(put) { for (const h of hands) { h.y -= o.rig.position.y; put(h); } },
      after() {
        const a = now && !talk ? now : null, key = a && a.G.tool && a.k > 0.35 ? a.G.tool : null, owner = () => tool && (now && now.G.tool === tool.key && now.shows ? now : acts.find(x => x.G.tool === tool.key && x.shows)); wants = key;
        if (tool && (tool.key !== wants || !owner())) { tool.on = max(0, tool.on - c.dt / 0.16); if (!tool.on) { put(null); } } else if (tool) tool.on = min(1, tool.on + c.dt / 0.22);
        if (!tool && wants) put(wants);
        const holder = owner(); if (holder) { const mine = holder.shows; mine.P = c.P; mine.tb = tool.bones; mine.floor = -o.rig.position.y; for (const b of tool.bones) b.scale.setScalar(1); holder.G.put(mine); const k = smooth(tool.on); if (k < 1) for (const b of tool.bones) b.scale.multiplyScalar(max(1e-3, k)); }
      },
    };
    let root = null; const doll = H.doll.create({ THREE, by }); if (!o) { doll.dispose(); return null; }      // a doll older than this file, for a moment after a release
    root = doll.root; doll.setLook({ skin: look.skin }); doll.setPaint({ ...look.paint, shine: false });

    function put(key) {
      if (tool) { tool.mesh.removeFromParent(); tool.mesh.skeleton.dispose(); tool = null; } if (!key) return;
      const { geometry, bones: n } = shape(THREE, key, o), bones = Array.from({ length: n }, () => new THREE.Bone()), mesh = new THREE.SkinnedMesh(geometry, worn[0].material);
      mesh.add(...bones); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, -0.3), 1.6); o.rig.add(mesh); tool = { key, mesh, bones, on: 0 };
    }
    function end() { if (!now) return; if (now.G.kneel) doll.kneel(null); if (now.eyes) doll.lookAt(seen ? seen.x : null, seen ? seen.z : null); now = null; }
    function over(g) { if (said === g) said = null; g.done(); }
    const drive = () => doll.setMotion({ speed: motion.speed, seat: motion.seat || (now && now.G.sits ? now.seat : 0) });

    return {
      root, get high() { return doll.high; }, height: () => doll.height() + raised, get doing() { return now ? now.name : null; },
      setMotion(m) { motion.speed = m.speed || 0; motion.seat = m.seat || 0; if (motion.speed > 0.05) { end(); if (said) said.cut = true; } drive(); },
      lookAt(x, z) { seen = x == null || z == null ? null : { x, z }; if (seen || !(now && now.eyes)) doll.lookAt(x, z); },
      do(name, { at = null, hand = null, seat = 0 } = {}) {
        const G = name ? DO[name] : null; if (gone || !G) { end(); drive(); return 0; }
        if (now && now.name === name) { now.at = at; now.hand = hand; now.seat = seat; return G.once ? G.T : Infinity; }      // on with it, only somewhere else
        end(); now = { name, G, t: 0, k: 0, at, hand, seat: G.sits ? seat || motion.seat || H.SEAT_Y : 0, eyes: !!at && G.eyes !== false }; acts.push(now); if (G.kneel) doll.kneel('play'); if (G.plays) doll.play(G.plays); if (now.eyes && !seen) doll.lookAt(at.x, at.z); drive();
        return G.once ? G.T : Infinity;
      },
      once(name, { at = null } = {}) {
        const G = ONCE[name]; if (gone || !G || motion.speed > 0.05) return Promise.resolve(); if (said) { said.cut = true; over(said); }      // what it was at dies away meanwhile
        return new Promise(done => { says.push(said = { name, G, s: 0, k: 1, cut: false, at, to: {}, done }); if (G.base) doll.play(G.base); });
      },
      // Between its two hands, in the room: where what it gives is.
      hands(to) { c.hand(1); c.hand(-1); one.add(two).multiplyScalar(0.5); one.y += o.rig.position.y; one.z -= 0.012; one.applyMatrix4(root.matrix); to.x = one.x; to.y = one.y; to.z = one.z; return to; },
      get cost() { return 3 + worn.length + (tool ? 1 : 0); },
      update(dt) { doll.update(dt); if (now && now.eyes && !seen) doll.lookAt(now.at.x, now.at.z); },
      dispose() { if (gone) return; gone = true; if (said) over(said); put(null); now = null; doll.dispose(); },
    };
  }
})(window.Hall);
