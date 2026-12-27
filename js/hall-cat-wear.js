// Hall.catWear — what a cat can wear (2026-12-26): the things of WEAR in
// js/hall-cat-plan.js, one round its neck, one on its head, one on its back. Asked
// for by js/hall-cat-body.js alone, which sews them into the cat's own mesh, so that
// a dressed cat costs no draw call more. Needs hall-core.js, hall-cat-plan.js.
//
//   Hall.catWear.build(THREE, key, fit, plain) -> [{ geo, skin, pattern }]      fit: the cat it is for, see fitOf() in hall-cat-body.js
//       geo      position, normal, color, index (and uv 0 … 1 where `pattern` says so), on the cat as it is modelled, standing
//       skin     a bone, or [bone, another, that one's share], or z => [bone, next bone, the next one's share]
//       pattern  true: it is made of the pieces of artworks its owner wears (artscarf)
//   Hall.catWear.keys          those there is a model for
//
// Every thing is made for the shape of the cat: a collar lies on the neck it is put
// round, a cape follows its back, a hat sits between its ears.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, rng } = H.util, PI = Math.PI, Q = PI / 2;
  const WOOD = 0xc98f57, COCOA = 0x7d5139, GOLD = 0xf5bd48, CREAM = 0xfff6e4, CORAL = 0xf4877a, PINK = 0xffb7bd, MINT = 0x9fd8bd, SKY = 0x8cc7e6, LILAC = 0xc9b2ea, BUTTER = 0xffdc82, LEAF = 0x7cbb62, ORANGE = 0xf79a3c;

  // ---------- cutting cloth ----------
  // A piece of cloth over the cat: at(u, v) -> [round, along, off, colour]: the angle from the middle of its back (to its right), z along
  // the body, metres off the fur; u and v from 0 to 1. It has a thickness, so its edges and its lining can be seen.
  function cloth(THREE, fit, nu, nv, at, thick = 0.005, uvs = null) {
    const pos = [], col = [], index = [], uv = [], c = new THREE.Color(), row = nu + 1, lay = row * (nv + 1);
    for (const inner of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [a, z, off, color] = at(i / nu, j / nv), p = fit.trunk(a, z, off - inner * thick); pos.push(...p); c.set(color); col.push(c.r, c.g, c.b); if (uvs) uv.push(...uvs(i / nu, j / nv)); }
    const quad = (a, b, d, e) => index.push(a, b, d, b, e, d);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i; quad(a, a + 1, a + row, a + row + 1); quad(lay + a, lay + a + row, lay + a + 1, lay + a + row + 1); }
    for (let i = 0; i < nu; i++) { quad(i, lay + i, i + 1, lay + i + 1); const a = nv * row + i; quad(a, a + 1, lay + a, lay + a + 1); }
    for (let j = 0; j < nv; j++) { const a = j * row; quad(a, a + row, lay + a, lay + a + row); quad(a + nu, lay + a + nu, a + nu + row, lay + a + nu + row); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  // A band round its neck: r thick, `more` further off the fur.
  function collar(THREE, w, color, r = 0.0068, more = 0, flat = 1) { w.neck(s => { const pts = []; for (let i = 0; i < 20; i++) pts.push(w.fit.neck(i / 20 * TAU, r * 0.55 + more)); s.tube(pts, r, color, { closed: true, along: 26, seg: 6 }); }); }
  const star = (THREE, r, inner, d) => { const p = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + Q, q = i % 2 ? r * inner : r; p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } p.closePath(); return new THREE.ExtrudeGeometry(p, { depth: d, bevelEnabled: true, bevelSize: 0.0014, bevelThickness: 0.0014, bevelSegments: 1 }).translate(0, 0, -d / 2); };
  // A little flower facing -z, r across.
  function bloom(s, x, y, z, r, color, heart = GOLD, o = {}) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3; s.ball(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, z, r * 0.50, r * 0.50, r * 0.26, color, { seg: 6 }); } s.ball(x, y, z - r * 0.16, r * 0.30, r * 0.30, r * 0.24, heart, { seg: 6 }); }
  // A bow, its knot at 0, 0.
  function bow(s, x, y, z, r, color, knot, o = {}) {
    const t = o.rz || 0, c = Math.cos(t), n = Math.sin(t), at = (u, v) => [x + u * c - v * n, y + u * n + v * c, z];
    for (const q of [-1, 1]) { s.ball(...at(q * r * 0.62, 0.05 * r), r * 0.60, r * 0.46, r * 0.26, color, { seg: 9, rz: t + q * 0.30 }); s.ball(at(q * r * 0.72, 0.05 * r)[0], at(q * r * 0.72, 0.05 * r)[1], z - r * 0.14, r * 0.26, r * 0.20, r * 0.16, knot, { seg: 7, rz: t + q * 0.3 }); if (o.tails) s.box(...at(q * r * 0.34, -r * 0.62), r * 0.24, r * 0.72, r * 0.10, color, { rz: t + q * 0.34 }); }
    s.ball(x, y, z - r * 0.06, r * 0.22, r * 0.24, r * 0.26, knot, { seg: 8 });
  }
  // Leaves of a wreath round the crown of the head, `n` places: each(s, i, at) draws one.
  const ringOnHead = (w, n, y, each) => w.head(s => { for (let i = 0; i < n; i++) { const a = i / n * TAU, p = w.fit.crown(a, y * w.fit.headUp, y > 0.07 ? 0.011 : 0.004); each(s, i, p, a); } });

  const M = {
    __proto__: null,
    // ==================== neck ====================
    bell(w) { collar(w.T, w, CORAL); w.hang(s => { s.ball(0, -0.020, 0, 0.0195, 0.0190, 0.0195, GOLD, { seg: 12 }); s.ring(0, -0.021, 0, 0.0192, 0.0024, 0xd99a2f, { seg: 14, tube: 5 }); s.box(0, -0.034, -0.007, 0.003, 0.010, 0.016, COCOA); s.ball(0, -0.029, -0.0165, 0.0045, 0.0045, 0.0045, COCOA, { seg: 6 }); s.ring(0, -0.001, 0, 0.0055, 0.0018, GOLD, { seg: 10, tube: 5, rx: Q }); }); },
    ribbon(w) { collar(w.T, w, PINK, 0.0062); w.hang(s => bow(s, 0, -0.016, -0.004, 0.040, PINK, 0xff9fa9, { tails: true })); },
    bowtie(w) { collar(w.T, w, CREAM, 0.0055); w.hang(s => { for (const q of [-1, 1]) { s.add(new w.T.CylinderGeometry(0.0235, 0.0085, 0.036, 4, 1), 0x5b8fbd, q * 0.024, -0.016, -0.004, { rz: -q * Q, ry: 0, scale: [1, 1, 0.46] }); for (const [x, y] of [[0.030, 0.008], [0.036, -0.008], [0.020, 0]]) s.ball(q * x, -0.016 + y, -0.0145, 0.0034, 0.0034, 0.0018, CREAM, { seg: 6 }); } s.ball(0, -0.016, -0.007, 0.0090, 0.0105, 0.0100, 0x46769f, { seg: 8 }); }); },
    scarf(w) { kerchief(w, (u, v) => (v < 0.16 || (v < 0.9 && (u < 0.05 || u > 0.95)) || (v > 0.45 && v < 0.6) ? CREAM : 0x6fae8f)); },
    garland(w) { collar(w.T, w, LEAF, 0.0050); const C = [0xfffaf0, PINK, 0xffb27a, LILAC, BUTTER]; w.neck(s => { for (let i = 0; i < 13; i++) { const p = w.fit.neck((i + 0.5) / 13 * TAU, 0.008), r = 0.0205 + 0.003 * (i % 2); for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + i, f = w.fit.tangent((i + 0.5) / 13 * TAU, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.008); s.ball(...f, r * 0.46, r * 0.46, r * 0.46, C[i % 5], { seg: 6 }); } const m = w.fit.neck((i + 0.5) / 13 * TAU, 0.015); s.ball(...m, 0.0055, 0.0055, 0.0055, i % 5 === 4 ? ORANGE : GOLD, { seg: 6 }); } }); },
    pearls(w) { w.neck(s => { for (let i = 0; i < 22; i++) { const p = w.fit.neck(i / 22 * TAU, 0.006), r = 0.0092 + 0.0046 * (0.5 + 0.5 * Math.cos(i / 22 * TAU)); s.ball(...p, r, r, r, i % 2 ? 0xfff1ea : 0xffdccf, { seg: 8 }); } }); },
    citrus(w) { collar(w.T, w, LEAF, 0.0045); w.neck(s => { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, p = w.fit.neck(a, 0.010), r = 0.0170 + 0.0050 * Math.max(0, Math.cos(a)); s.ball(...p, r, r * 0.88, r, i % 3 ? ORANGE : 0xffae4d, { seg: 9 }); const l = w.fit.tangent(a + 0.16, 0, 0.012, 0.014); s.ball(...l, 0.0085, 0.0040, 0.0060, LEAF, { seg: 6, rz: 0.5 }); } }); },
    chime(w) { collar(w.T, w, SKY, 0.0056); w.hang(s => { s.lathe([[0.0001, 0], [0.007, -0.001], [0.011, -0.008], [0.013, -0.020], [0.019, -0.028], [0.0165, -0.0285], [0.0001, -0.024]].reverse(), 0xe9b04a, 0, -0.004, 0, { seg: 14 }); s.ball(0, -0.034, 0, 0.0055, 0.0055, 0.0055, COCOA, { seg: 7 }); s.box(0, -0.050, 0, 0.012, 0.024, 0.0022, CREAM); s.ball(0, -0.047, -0.0018, 0.0036, 0.0036, 0.0012, CORAL, { seg: 6 }); }); },
    pendant(w) { collar(w.T, w, GOLD, 0.0036); w.hang(s => { s.add(star(w.T, 0.0235, 0.52, 0.006), 0xffd05c, 0, -0.026, -0.002, { rz: 0 }); s.ball(0, -0.027, -0.0070, 0.0060, 0.0060, 0.0030, 0xfff3c9, { seg: 7 }); s.ring(0, -0.001, 0, 0.0040, 0.0014, GOLD, { seg: 8, tube: 5, rx: Q }); }); },
    muffler(w) {
      const knit = i => (i % 6 < 3 ? 0xe9736a : CREAM); w.neck(s => { for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, p = w.fit.neck(a, 0.013), n = w.fit.neck(a + 0.1, 0.013), dir = Math.atan2(n[0] - p[0], n[1] - p[1]); s.ball(...p, 0.0165, 0.0165, 0.0225, knit(i), { seg: 7, rz: -dir, rx: 0.35 }); } });
      w.neck(s => { for (let i = 0; i < 8; i++) { const p = w.fit.neck(0.78, 0.020), y = p[1] - 0.004 - i * 0.0105; s.ball(p[0] + 0.004, y, p[2] - 0.006 - i * 0.001, 0.0195, 0.0072, 0.0085, knit(i), { seg: 8 }); if (i === 7) for (const q of [-1, 0, 1]) s.box(p[0] + 0.004 + q * 0.011, y - 0.014, p[2] - 0.013, 0.006, 0.016, 0.005, CREAM); } });
    },
    tag(w) { collar(w.T, w, MINT, 0.0070); w.hang(s => { s.cyl(0, -0.022, 0, 0.0195, 0.0195, 0.0060, 0xfff3d6, { seg: 18, rx: Q }); s.ring(0, -0.022, 0, 0.0195, 0.0024, GOLD, { seg: 18, tube: 5, rx: Q }); s.ball(0, -0.0255, -0.0034, 0.0066, 0.0052, 0.0016, CORAL, { seg: 8 }); for (const q of [-1, 0, 1]) s.ball(q * 0.0068, -0.0165 + (q ? 0 : 0.0028), -0.0034, 0.0026, 0.0030, 0.0014, CORAL, { seg: 6 }); s.ring(0, -0.0015, 0, 0.0042, 0.0015, GOLD, { seg: 8, tube: 5, rx: Q }); }); },
    artscarf(w) { kerchief(w, (u, v) => (v < 0.10 ? 0xfff6e4 : 0xffffff), true); },

    // ==================== head ====================
    beret(w) { w.hat(s => { s.ball(0.010, 0.016, 0.004, 0.090, 0.030, 0.084, 0xe0655c, { seg: 20, rz: -0.16, paint: (x, y) => (y < -0.55 ? 0xb94b47 : y > 0.6 ? 0xee8075 : 0xe0655c) }); s.cyl(-0.002, -0.004, 0, 0.066, 0.064, 0.012, 0xb94b47, { seg: 20, rz: -0.06 }); s.cyl(0.018, 0.050, 0.003, 0.003, 0.0045, 0.014, 0xb94b47, { seg: 7, rz: -0.2 }); }); },
    straw(w) { w.hat(s => { const P = (x, y, z) => (Math.sin(Math.hypot(x, z) * 520) > 0 ? 0xf3d08a : 0xe6b968); s.lathe([[0.001, 0.056], [0.030, 0.055], [0.050, 0.046], [0.059, 0.026], [0.062, 0.002], [0.095, -0.003], [0.128, -0.012], [0.127, -0.017], [0.090, -0.010], [0.056, -0.006]].reverse(), null, 0, 0.004, 0, { seg: 26, paint: P }); s.ring(0, 0.011, 0, 0.0615, 0.0070, CORAL, { seg: 24, tube: 6 }); bloom(s, 0.046, 0.016, -0.046, 0.015, CREAM); }); },
    wreath(w) { const C = [0xfffaf0, PINK, 0xffb27a, LILAC]; ringOnHead(w, 16, 0.082, (s, i, p, a0) => { if (i % 2) { s.ball(p[0], p[1], p[2], 0.0165, 0.0075, 0.0110, i % 4 === 1 ? LEAF : 0x9ccf78, { seg: 7, rz: i, ry: -i * TAU / 16 }); } else { const r = 0.0195 + 0.003 * (i % 4 === 0); for (let j = 0; j < 5; j++) { const a = j * TAU / 5; s.ball(p[0] + Math.cos(a) * r * 0.6 * Math.abs(Math.cos(a0)), p[1] + Math.sin(a) * r * 0.6, p[2] + Math.cos(a) * r * 0.6 * Math.sin(a0), r * 0.46, r * 0.46, r * 0.46, C[(i / 2) % 4], { seg: 6 }); } s.ball(p[0] + Math.sin(a0) * 0.006, p[1] + 0.002, p[2] - Math.cos(a0) * 0.006, 0.0056, 0.0056, 0.0056, GOLD, { seg: 6 }); } }); },
    crown(w) { w.hat(s => { const n = 6; s.cyl(0, 0.010, 0, 0.049, 0.046, 0.022, GOLD, { seg: 24 }); s.ring(0, 0.000, 0, 0.0470, 0.0050, 0xffe3a0, { seg: 24, tube: 6 }); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * 0.045, z = -Math.cos(a) * 0.045; s.cone(x, 0.036, z, 0.0165, 0.036, GOLD, { seg: 4, ry: -a + PI / 4 }); s.ball(x, 0.056, z, 0.0062, 0.0062, 0.0062, i % 2 ? CORAL : SKY, { seg: 7 }); s.ball(Math.sin(a + 0.52) * 0.050, 0.011, -Math.cos(a + 0.52) * 0.050, 0.0048, 0.0058, 0.0048, i % 2 ? MINT : PINK, { seg: 6 }); } }, 1.12); },
    tangerine(w) { w.hat(s => { s.ball(0, 0.026, 0, 0.068, 0.046, 0.064, ORANGE, { seg: 18, paint: (x, y) => (y > 0.86 ? 0xe98524 : y < -0.4 ? 0xffb257 : ORANGE) }); s.cyl(0, 0.074, 0, 0.003, 0.004, 0.012, 0x6d8f45, { seg: 6 }); for (const [a, l] of [[0.6, 0.032], [-1.3, 0.026]]) s.ball(Math.sin(a) * 0.024, 0.076, -Math.cos(a) * 0.018, l * 0.75, 0.0036, l * 0.42, LEAF, { seg: 9, ry: -a, rz: 0.25 * Math.sign(a) }); }); },
    goggles(w) {
      w.head(s => { const pts = []; for (let i = 0; i <= 26; i++) pts.push(w.fit.crown(lerp(0.45, TAU - 0.45, i / 26), (0.060 + 0.012 * Math.sin(i / 26 * PI)) * w.fit.headUp, 0.003)); s.tube(pts, 0.0082, 0x4e7d96, { along: 34, seg: 6 }); });
      w.brow(0, 0.060 * w.fit.headUp, s => { s.ball(0, 0, 0, 0.066, 0.033, 0.020, 0x3f6d86, { seg: 18 }); s.ball(0, 0.001, -0.007, 0.057, 0.025, 0.0165, 0xa8e2f2, { seg: 18, paint: (x, y) => (y > 0.25 + x * 0.6 && y < 0.62 + x * 0.6 ? 0xeafaff : 0xa8e2f2) }); s.ball(0, -0.030, -0.002, 0.015, 0.010, 0.013, 0x3f6d86, { seg: 8 }); });
    },
    santa(w) { w.hat(s => { const R = 0xe2584f; s.lathe([[0.052, 0], [0.047, 0.022], [0.033, 0.046], [0.018, 0.062], [0.001, 0.070]], R, 0, 0.004, 0, { seg: 18 }); s.tube([[0.004, 0.058, 0], [0.026, 0.066, 0.004], [0.052, 0.050, 0.008], [0.066, 0.024, 0.008]], 0.0125, R, { seg: 8, along: 12 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s.ball(Math.sin(a) * 0.053, 0.004, -Math.cos(a) * 0.053, 0.0165, 0.0135, 0.0165, CREAM, { seg: 7 }); } s.ball(0.068, 0.014, 0.008, 0.0175, 0.0175, 0.0175, CREAM, { seg: 9 }); }, 1.22); },
    bow(w) { w.side(s => bow(s, 0, 0.012, -0.004, 0.036, CORAL, 0xffa59a)); },
    sprout(w) { w.hat(s => { s.ball(0, -0.002, 0, 0.020, 0.010, 0.020, 0x9b6a45, { seg: 10 }); s.tube([[0, 0, 0], [0.002, 0.018, 0], [0, 0.036, 0]], 0.0046, 0x74b356, { seg: 6, along: 5 }); for (const q of [-1, 1]) s.ball(q * 0.026, 0.046, 0, 0.028, 0.0060, 0.0150, q > 0 ? 0x86c667 : 0x6fb254, { seg: 10, rz: q * 0.45 }); }, 1.15); },
    mushroom(w) { w.hat(s => { s.lathe([[0.001, 0.062], [0.032, 0.056], [0.060, 0.036], [0.076, 0.008], [0.074, -0.002], [0.050, -0.004], [0.030, -0.004]].reverse(), 0xe9675d, 0, 0.004, 0, { seg: 22 }); for (const [a, e, r] of [[0, 0.45, 0.0125], [1.1, 0.80, 0.0105], [-1.2, 0.72, 0.0115], [2.4, 0.55, 0.0120], [-2.5, 0.80, 0.0100], [0.2, 0.05, 0.0110]]) s.ball(Math.sin(a) * 0.074 * Math.sin(e * 1.45), 0.012 + 0.054 * Math.cos(e * 1.45), -Math.cos(a) * 0.074 * Math.sin(e * 1.45), r, r * 0.62, r, CREAM, { seg: 8 }); }); },

    // ==================== back ====================
    beewings(w) {
      band(w, -0.055, 0x5b4030, 0.0085); band(w, -0.020, GOLD, 0.0085); band(w, 0.015, 0x5b4030, 0.0085);
      w.back(-0.030, s => { for (const q of [-1, 1]) { wing(s, q, 0.040, 0.040, 0.004, 0.060, 0.036, 0xe9f5fb, 0.55); wing(s, q, 0.030, 0.026, 0.040, 0.040, 0.026, 0xd8eef8, 0.35); } s.ball(0, 0.008, 0.012, 0.012, 0.008, 0.018, GOLD, { seg: 8 }); }, 1.2);
    },
    angel(w) { band(w, -0.030, 0xfff0d8, 0.0050); w.back(-0.030, s => { for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 1.05 - i * 0.36, l = 0.070 - i * 0.007, x = 0.012 + Math.cos(a) * l * 0.75, y = 0.012 + Math.sin(a) * l * 0.75; s.ball(q * x, y, 0.006 + i * 0.009, l * 0.62, 0.0150 - i * 0.001, 0.0085, i % 2 ? 0xfff3e2 : 0xfffdf8, { seg: 9, rz: q * a }); } s.ball(0, 0.006, 0.012, 0.014, 0.010, 0.020, 0xfffdf8, { seg: 8 }); }, 1.4); },
    backpack(w) { for (const z of [-0.060, 0.020]) band(w, z, 0xb97a48, 0.0055); w.back(-0.020, s => { s.ball(0, 0.030, 0, 0.046, 0.036, 0.050, 0x7fb58f, { seg: 16, paint: (x, y, z) => 0x7fb58f }); s.ball(0, 0.044, -0.004, 0.047, 0.025, 0.051, 0x5f9a76, { seg: 16 }); s.ball(0, 0.026, 0.046, 0.026, 0.020, 0.014, 0x96c7a3, { seg: 12 }); s.ball(0, 0.034, 0.058, 0.0050, 0.0050, 0.0040, GOLD, { seg: 7 }); s.cyl(0, 0.074, -0.022, 0.0125, 0.0125, 0.080, 0xf1cf9b, { seg: 12, rz: Q }); for (const q of [-1, 1]) { s.ring(q * 0.041, 0.074, -0.022, 0.0065, 0.0024, 0xc98f57, { seg: 10, tube: 4, rz: Q }); s.box(q * 0.024, 0.074, -0.022, 0.006, 0.027, 0.027, 0xb97a48); } }, 1.15); },
    cape(w) {
      const wave = (u, v) => 0.004 + 0.006 * Math.sin(u * PI * 6) * v; collar(w.T, w, GOLD, 0.0056, 0.004);
      w.cloth(cloth(w.T, w.fit, 22, 10, (u, v) => { const a = lerp(-1, 1, u) * lerp(1.55, 1.95, smooth(v * 1.6)), low = 1 - Math.cos(a); return [a, lerp(-0.105, 0.135 - 0.018 * low, v), 0.009 + 0.012 * v + wave(u, v), v > 0.90 ? 0xffd98a : 0xd9605a]; }, 0.004));
      w.hang(s => s.ball(0, -0.008, -0.004, 0.0105, 0.0105, 0.0060, GOLD, { seg: 9 }));
    },
    raincoat(w) {
      const Y0 = 0xffce4f, Y1 = 0xf0b431;
      w.cloth(cloth(w.T, w.fit, 24, 11, (u, v) => { const a = lerp(-1, 1, u) * 2.05; return [a, lerp(-0.118, 0.142, v), 0.010 + 0.007 * v + 0.004 * Math.abs(Math.sin(a)), v > 0.93 || v < 0.05 ? Y1 : Y0]; }, 0.004));
      w.neck(s => { for (let i = 0; i < 18; i++) { const a = lerp(0.9, TAU - 0.9, i / 17), p = w.fit.neck(a, 0.012); s.ball(...p, 0.0160, 0.0160, 0.0170, i % 2 ? Y0 : 0xffd766, { seg: 7 }); } });
      w.back(0.040, s => { s.ball(0, 0.012, 0, 0.0085, 0.0040, 0.0085, CREAM, { seg: 8 }); s.ball(0, 0.013, -0.045, 0.0085, 0.0040, 0.0085, CREAM, { seg: 8 }); s.ball(0, 0.012, 0.045, 0.0085, 0.0040, 0.0085, CREAM, { seg: 8 }); });
    },
    vest(w) {
      const C = [0x7ea8cf, 0xfff3df, 0xe98d7c, 0xfff3df]; knit(w, (u, v) => (v < 0.09 || v > 0.91 ? 0x5f8fbd : C[Math.floor(v * 7.99) % 4]), GOLD);
    },
    ladybird(w) { w.back(0, s => { const { RX, RY, LEN } = w.fit, spots = [[0.45, -0.35], [-0.45, -0.35], [0.62, 0.15], [-0.62, 0.15], [0.35, 0.55], [-0.35, 0.55]]; s.add(new w.T.SphereGeometry(1, 44, 20, 0, TAU, 0, PI * 0.56), 0xe85f52, 0, -RY * 0.66, 0.012, { scale: [RX * 1.18, RY * 1.12, LEN * 0.92], paint: (x, y, z) => (Math.abs(x) < 0.045 || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 0.17) ? 0x4a342c : 0xe85f52) }); }); w.back(-0.128, s => { for (const q of [-1, 1]) s.ball(q * 0.030, 0.004, 0.018, 0.0085, 0.0085, 0.0050, CREAM, { seg: 7 }); }); band(w, -0.045, 0x4a342c, 0.0050); },
    fishbag(w) { for (const z of [-0.055, 0.015]) band(w, z, 0xf6d9a8, 0.0048); w.back(-0.018, s => { s.ball(0, 0.034, 0, 0.032, 0.037, 0.066, 0x8bc3de, { seg: 16, paint: (x, y, z) => (y < -0.25 ? 0xf3fafb : 0x8bc3de) }); s.ball(0, 0.036, 0.080, 0.0065, 0.030, 0.022, 0x5fa3c6, { seg: 9, rx: 0.5 }); s.ball(0, 0.022, 0.082, 0.0062, 0.024, 0.018, 0x5fa3c6, { seg: 9, rx: -0.7 }); s.ball(0, 0.072, -0.004, 0.0060, 0.014, 0.026, 0x5fa3c6, { seg: 8 }); for (const q of [-1, 1]) { s.ball(q * 0.026, 0.044, -0.040, 0.0088, 0.0098, 0.0088, 0xffffff, { seg: 9 }); s.ball(q * 0.032, 0.044, -0.043, 0.0048, 0.0060, 0.0048, 0x3f2c22, { seg: 7 }); s.ball(q * 0.032, 0.026, 0.004, 0.0060, 0.014, 0.018, 0x5fa3c6, { seg: 7, rz: q * 0.5 }); } }); },
  };
  // A knitted vest, its buttons along the back. look(u, v): the colour of the wool, round it and from the neck to the tail.
  function knit(w, look, buttons) {
    w.cloth(cloth(w.T, w.fit, 36, 16, (u, v) => { const a = lerp(-1, 1, u) * 2.75, rib = Math.sin(u * PI * 34); return [a, lerp(-0.112, 0.086, v), 0.0085 + 0.0016 * rib + (v < 0.07 || v > 0.93 ? 0.003 : 0), look(u, v)]; }, 0.004));
    if (buttons != null) w.back(-0.012, s => { for (const z of [-0.055, -0.015, 0.025]) s.ball(0, 0.010, z, 0.0075, 0.0040, 0.0075, buttons, { seg: 8 }); });
  }
  // The vests of one colour (js/hall-cat-plan.js, vest_…): the wool, its edges, the buttons, and for a few a pair of stripes. The edges
  // are always much lighter or darker than the wool: that is what shows a vest on a cat of its own colour.
  const VESTS = {
    red: [0xdb4a40, 0xfff0d6, GOLD], orange: [0xf78a2c, 0x5f9f4c, 0xfff0d6], yellow: [0xffd043, 0xfffaf0, 0xa8693c], green: [0x4c9a5c, 0xffe9a8, WOOD], sky: [0x74c4ef, 0xfffdf6, 0xfffdf6, 0xfffdf6],
    navy: [0x314a80, 0xfff6e4, GOLD, 0xfff6e4], purple: [0x8a5fc6, 0xe3d2f8, 0xffdc82], pink: [0xf995b8, 0xd9527f, 0xfffaf0], cream: [0xfffaf0, 0xc98a54, 0xc98a54], choco: [0x6a432f, 0xf6d9b4, 0x9fe0c4],
  };
  for (const key in VESTS) {
    const [wool, edge, buttons, stripe] = VESTS[key], shade = shaded(wool);
    M['vest_' + key] = w => knit(w, (u, v) => (v < 0.09 || v > 0.91 ? edge : stripe && v > 0.16 && v < 0.34 && Math.round(v * 16) % 2 ? stripe : Math.round(u * 36) % 2 ? shade : wool), buttons);
  }
  M.vest_rainbow = w => { const C = [0xe8564c, 0xf99a3c, 0xffd54a, 0x63b566, 0x55aee6, 0x8f6bd0]; knit(w, (u, v) => (v < 0.09 || v > 0.91 ? 0xfffaf0 : C[Math.min(5, Math.floor((v - 0.09) / 0.82 * 6))]), 0xfffaf0); };
  M.vest_flower = w => {
    knit(w, (u, v) => (v < 0.09 || v > 0.91 ? 0xf28aa4 : Math.round(u * 36) % 2 ? 0xaee0c6 : 0xbcead3), null); const C = [0xfffdf6, 0xff8f9f, 0xffd257, 0xfffdf6, 0xb596e8];
    for (let row = 0, n = 0; row < 4; row++) for (let i = 0; i < 7; i++, n++) w.cloth(blossom(w, lerp(-2.25, 2.25, (i + (row % 2 ? 0.75 : 0.25)) / 7), lerp(-0.080, 0.054, row / 3), 0.0165, C[(n * 2 + row) % 5], C[(n * 2 + row) % 5] === 0xffd257 ? 0xf08a4a : GOLD));
  };
  // The same wool a little darker, for every other rib.
  function shaded(color) { return [16, 8, 0].reduce((s, k) => s + (Math.round(((color >> k) & 255) * 0.90) << k), 0); }
  // A flat flower on the cloth, five petals, r across.
  function blossom(w, a, z, r, color, heart) {
    const pos = [], col = [], index = [], c = new w.T.Color(), wide = (w.fit.RX + w.fit.RY) / 2; let from = 0;
    const disc = (n, off, hue, R) => { pos.push(...w.fit.trunk(a, z, off)); for (let i = 0; i < n; i++) { const t = i / n * TAU, q = R(t); pos.push(...w.fit.trunk(a + Math.sin(t) * q / wide, z - Math.cos(t) * q, off)); index.push(from, from + 1 + (i + 1) % n, from + 1 + i); } c.set(hue); for (let i = 0; i <= n; i++) col.push(c.r, c.g, c.b); from += n + 1; };
    disc(20, 0.0135, color, t => r * (0.74 + 0.26 * Math.cos(5 * t))); disc(8, 0.0148, heart, () => r * 0.32);
    const g = new w.T.BufferGeometry(); g.setAttribute('position', new w.T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new w.T.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  // A neckerchief: its band and a corner of it hanging before the chest, over the fur.
  function kerchief(w, look, pattern = false) {
    const F = w.fit; w.neck(s => { const pts = []; for (let i = 0; i < 20; i++) pts.push(F.neck(i / 20 * TAU, 0.006)); s.tube(pts, 0.0088, pattern ? 0xfff0d6 : 0x5f9d80, { closed: true, along: 26, seg: 6 }); });
    const nu = 16, nv = 8, at = (u, v) => { const wide = lerp(1.25, 0.04, Math.pow(v, 0.9)), p = F.neck(lerp(-1, 1, u) * wide, 0.010), drop = 0.088 * Math.pow(v, 0.95); return [p[0], p[1] - drop, p[2] - 0.004 - 0.034 * Math.sin(v * 1.5) * F.chest + 0.010 * v]; };
    const pos = [], col = [], uv = [], index = [], c = new w.T.Color(), row = nu + 1, lay = row * (nv + 1); for (const inner of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); pos.push(p[0], p[1], p[2] + inner * 0.004); c.set(look(i / nu, j / nv)); col.push(c.r, c.g, c.b); const half = lerp(1, 0.03, j / nv) / 2; uv.push(0.5 + (i / nu - 0.5) * 2 * half, 1 - j / nv); }
    const quad = (a, b, d, e) => index.push(a, d, b, b, d, e); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i; quad(a, a + 1, a + row, a + row + 1); quad(lay + a + 1, lay + a, lay + a + row + 1, lay + a + row); }
    for (let j = 0; j < nv; j++) { const a = j * row; quad(lay + a, a, lay + a + row, a + row); quad(a + nu, lay + a + nu, a + nu + row, lay + a + nu + row); }
    const g = new w.T.BufferGeometry(); g.setAttribute('position', new w.T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new w.T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new w.T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); w.cloth(g, pattern, F.neckSkin);
  }
  // A strap round its middle at z.
  function band(w, z, color, r) { w.wrap(s => { const pts = []; for (let i = 0; i < 20; i++) pts.push(w.fit.trunk(i / 20 * TAU, z, r * 0.5)); s.tube(pts, r, color, { closed: true, along: 26, seg: 6 }); }); }
  function wing(s, q, x, y, z, l, h, color, a) { s.ball(q * x, y, z, l, h, 0.0052, color, { seg: 14, rz: q * a, ry: q * -0.35 }); s.ball(q * x * 1.06, y, z - 0.0030, l * 0.70, h * 0.62, 0.0040, 0xfffdf6, { seg: 12, rz: q * a, ry: q * -0.35 }); }

  // The hall's modelling tools with rounder things on fewer triangles; plain: for a cat further away, fewer still.
  function tools(THREE, plain) {
    const s = H.sculpt(THREE), few = (n, least) => Math.max(least, Math.round(n * (plain ? 0.55 : 1))), { ball, ring, tube, cyl, cone, lathe } = s;
    s.ball = (x, y, z, rx, ry, rz, color, o = {}) => { const n = few(o.seg || 10, 5); return s.add(new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.62))), color, x, y, z, { ...o, scale: [rx, ry, rz] }); };
    s.ring = (x, y, z, R, r, color, o = {}) => ring(x, y, z, R, r, color, { ...o, seg: few(o.seg || 16, 8), tube: few(o.tube || 6, 4) }); s.tube = (p, r, color, o = {}) => tube(p, r, color, { ...o, seg: few(o.seg || 6, 4), along: few(o.along || 12, 5) });
    s.cyl = (x, y, z, a, b, h, color, o = {}) => cyl(x, y, z, a, b, h, color, { ...o, seg: few(o.seg || 14, 6) }); s.cone = (x, y, z, r, h, color, o = {}) => cone(x, y, z, r, h, color, { ...o, seg: Math.max(4, few(o.seg || 10, 4)) }); s.lathe = (p, color, x, y, z, o = {}) => lathe(p, color, x, y, z, { ...o, seg: few(o.seg || 18, 9) }); return s;
  }
  function build(THREE, key, fit, plain = false) {
    const make = M[key], out = [], bigger = (m, k) => m.clone().scale(new THREE.Vector3(k, k, k)); if (!make) return out;
    const section = (draw, skin, matrix) => { const s = tools(THREE, plain); draw(s); if (s.empty) return; const geo = s.geometry(); if (matrix) geo.applyMatrix4(matrix); out.push({ geo, skin, pattern: false }); };
    make({ T: THREE, fit, neck: d => section(d, fit.neckSkin), wrap: d => section(d, fit.spine), hang: d => section(d, fit.neckSkin, bigger(fit.under, 1.25)), head: d => section(d, fit.headBone, null), hat: (d, k = 1) => section(d, fit.headBone, bigger(fit.top, k)), side: d => section(d, fit.headBone, bigger(fit.temple, 1.3)), brow: (x, y, d) => section(d, fit.headBone, fit.brow(x, y)), back: (z, d, k = 1) => section(d, fit.spine, bigger(fit.over(z), k)),
      cloth: (geo, pattern = false, skin = fit.spine) => out.push({ geo, skin, pattern }) }); return out;
  }
  H.catWear = { build, keys: Object.keys(M) };
})(window.Hall = window.Hall || {});
