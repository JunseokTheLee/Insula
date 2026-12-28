// Hall.picnicThings — what lies on the grass at a picnic, and what the walking stone grandfather looks like (2026-12-28).
// The agreement is js/hall-picnic-plan.js; the picnic itself is js/hall-picnic.js, where the grandfather goes is js/hall-dori.js.
// Needs hall-core.js, hall-items.js, hall-workshop-tent.js (its kit).
//
// Hall.picnicThings.mat(THREE, seed) -> mat       a patchwork cloth, 1.7 m along x and 1.5 m along z, its middle at 0, 0; no two seeds have it quite the same
//   mat.root · dispose()
//   mat.open(k)       0…1: folded up small, shaken out, spread, and what is on it set down one after another. Call it with every k in between, both ways. Starts at 0
//   mat.update(dt, now, { rain, night, petals })       each 0…1 (or true): the leaf umbrella, the lantern, petals that have come down. They come and go by themselves, gently
//   mat.basket { x, y, z }        the middle of its rim, where somebody looks in
//   mat.plates [{ x, z, yaw }]    four, one for whoever sits there, looking at the middle
//   mat.seats  [{ x, z, yaw }]    where they sit, at the middle of each side: the first in front (z +), behind, left, right. yaw as a doll's: toward the middle
//   mat.naps   [{ x, z, yaw }]    room for a cat, at the corners
//   mat.lamps                     for js/hall-sky-lamps.js, in metres of the mat; [] while no lantern stands there. The same array as long as nothing changes
//   mat.triangles                 with everything on it
// Hall.picnicThings.bite(THREE, n) -> Mesh       what is in a hand: a sandwich, a rice ball, a piece of tangerine, a strawberry (n % 4); BITES: their keys. Its middle at 0, it is bitten from above
// Hall.picnicThings.lunch(THREE) -> Mesh         the packed basket, for its picture (Hall.workshopTent.picture('lunch', px)) and for a hand
// Hall.picnicThings.dori(THREE) -> dori          the stone grandfather, 1.05 m high, looks toward -z as everything with yaw 0
//   dori.root · dispose()
//   dori.head         an Object3D: turn it with rotation.y (0.9 at the most looks right), nod with rotation.x
//   dori.high         metres
//   dori.wear('flower' | 'leaf' | null)       on its hat: what somebody has put there, or what keeps the rain off
//
// Models are made once and shared; what has uniforms of its own (a mat) is freed by dispose(). Draw calls: a mat 2 (with its shadow), dori 2, a bite 1.
// The whole mat is one mesh. Every corner knows what it belongs to (`way`: the foot of its thing, and when that is there), so opening is done by the shader.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth } = H.util, { sin, cos, abs, min, max, PI, floor, round } = Math, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = null; H.items.more((models, tools) => { T = tools; });
  const W = 1.7, D = 1.5, COLS = 6, ROWS = 5, CREAM = 0xfffaf0, STRAW = 0xe3b57e, WOOD = 0xc48d57;
  const PATCHES = [0xffc4bd, 0xbfe0f2, 0xffe6a8, 0xc6e8cb, 0xdccdf3, 0xffd9b8, 0xfff3e0];
  const kitOf = THREE => H.workshopTent.kit(THREE);

  // ==================== what is on the cloth ====================
  // Layers that show at the cut: a sandwich halved, its cut upward.
  const slab = (k, pts, z0, z1, color, side) => {
    const n = pts.length, P = [], I = [], C = []; const tri = (a, b, c, col) => { const q = P.length / 3; P.push(...a, ...b, ...c); I.push(q, q + 1, q + 2); C.push(col, col, col); };
    for (let i = 1; i < n - 1; i++) { tri([...pts[0], z1], [...pts[i], z1], [...pts[i + 1], z1], color); tri([...pts[0], z0], [...pts[i + 1], z0], [...pts[i], z0], color); }
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c = side && i !== side - 1 ? 0xd9a25f : color; tri([...a, z0], [...b, z0], [...b, z1], c); tri([...a, z0], [...b, z1], [...a, z1], c); }
    const g = new k.THREE.BufferGeometry(); g.setAttribute('position', new k.THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const col = new k.THREE.Color(); let i = 0; return k.add(g, null, 0, 0, 0, { paint: () => col.set(C[i++]) });
  };
  // Corner down, the long cut side up: whoever looks from above sees what is in it.
  const sandwich = (k, s = 1) => { const t = q => [[0, -0.050 * s * q], [0.072 * s * q, 0.022 * s * q], [-0.072 * s * q, 0.022 * s * q]], L = [[-0.030, -0.014, 0xfff1d6, 1, 1], [-0.014, -0.008, 0x9ad07c, 1.07], [-0.008, 0, 0xffd45c, 0.98], [0, 0.007, 0xf58f78, 0.95], [0.007, 0.013, 0x9ad07c, 1.05], [0.013, 0.029, 0xfff1d6, 1, 1]]; for (const [a, b, c, q, crust] of L) slab(k, t(q), a * s, b * s, c, crust ? 2 : 0); };
  const riceBall = k => { k.puff(T.ngon(15, a => { const r = 0.050 * (1 + 0.17 * cos(3 * a)); return [-sin(a) * r, cos(a) * r]; }), 0.050, 0xfffdf6, { rows: 4 }); k.block(0, -0.028, 0, 0.046, 0.036, 0.056, 0, 0x4a5a4c); for (const [x, y, c] of [[-0.012, 0.014, 0xf5a25a], [0.014, 0.004, 0x9ad07c], [0.004, 0.030, 0xf5a25a]]) k.ball(x, y, -0.026, 0.005, 0.005, 0.004, c, { seg: 5 }); };
  const tangerine = (k, r = 0.040, seg = 10) => { k.ball(0, 0, 0, r, r * 0.86, r, 0xffa63d, { seg }); k.leaf(r * 1.3, r * 0.5, 0x7fb95c, { thick: r * 0.22, seg: 4, rows: 2, x: 0, y: r * 0.80, z: 0 }); };
  const strawberry = (k, r = 0.024, seg = 6) => { k.lathe(seg > 6 ? [[0, -r * 1.25], [r * 0.62, -r * 0.65], [r, r * 0.35], [r * 0.66, r * 0.95], [0, r]] : [[0, -r * 1.25], [r, r * 0.25], [r * 0.5, r]], 0xf2635e, 0, 0, 0, { seg }); k.lathe([[r * 0.95, r * 0.78], [0, r * 1.16]], 0x86c26a, 0, 0, 0, { seg: 5 }); };
  // Two ears of peel left standing: an apple that is a rabbit.
  const rabbit = k => { k.ball(0, 0.014, 0, 0.018, 0.017, 0.034, 0xfff6d8, { seg: 6 }); for (const s of [-1, 1]) k.group(s * 0.008, 0.024, 0.006, { rx: 1.15, rz: s * 0.14 }, g => g.leaf(0.044, 0.012, 0xf06a62, { thick: 0.010, seg: 4, rows: 2 })); };
  const plate = (k, r, color, rim) => { k.lathe([[r * 0.62, 0], [r, r * 0.16], [r * 0.62, r * 0.05], [0, r * 0.05]], null, 0, 0, 0, { seg: 11, paint: (x, y, z) => (y > r * 0.10 ? rim : color) }); };
  function basket(k, fine) {      // fine: for its picture
    // Woven: light and dark by turns, a cloth over its edge.
    const n = fine ? 28 : 16, rows = fine ? 5 : 4, at = (u, v, up = 0) => { const a = u * TAU, q = 0.86 + 0.14 * v; return [sin(a) * (0.200 * q + up), 0.008 + 0.150 * v, -cos(a) * (0.138 * q + up)]; };
    k.surf(n, rows, (u, v) => at(u, v), (u, v, i, j) => ((i + j) % 2 ? 0xe0ad6c : 0xc98f50), { loop: true }); k.surf(n, 1, (u, v) => at(u, 1 - v * 0.55, -0.010 - 0.004 * v), 0xa9743f, { loop: true, flip: true });
    k.ring(0, 0.160, 0, 1, 0.045, 0xb77f45, { seg: fine ? 40 : 16, tube: fine ? 8 : 4, scale: [0.200, 0.200, 0.138] });
    k.rod([[-0.200, 0.140, 0], [-0.180, 0.260, 0], [-0.090, 0.330, 0], [0.090, 0.330, 0], [0.180, 0.260, 0], [0.200, 0.140, 0]], 0.0115, 0xb77f45, { along: fine ? 28 : 8, seg: fine ? 9 : 4 });
    k.surf(12, 3, (u, v) => { const a = lerp(-0.62, 0.62, u) + PI / 2, d = [0.72, 1.0, 1.07, 1.10][round(v * 3)]; return [sin(a) * 0.200 * d, [0.150, 0.176, 0.140, 0.085 + 0.022 * abs(sin(u * PI * 3))][round(v * 3)], -cos(a) * 0.138 * d]; }, (u, v, i, j) => ((i + j) % 2 ? 0xffb1a6 : CREAM));
  }
  // Packed for the way: everything at once.
  const packed = k => {
    basket(k, true); k.ball(0, 0.120, 0, 0.178, 0.030, 0.118, 0xffe6d6, { seg: 14 }); k.group(0.085, 0.155, 0.030, { rz: -0.42, rx: 0.12 }, g => g.ball(0, 0.05, 0, 0.034, 0.110, 0.034, 0xe5a85c, { seg: 14 })); for (const y of [0.17, 0.20, 0.23]) k.group(0.098 + (y - 0.17) * 0.45, y, 0.000, { rz: -0.62, ry: 0.2 }, g => g.ball(0, 0, 0, 0.022, 0.006, 0.006, 0xf6cf92, { seg: 8 }));
    for (const [x, z, a, y] of [[-0.100, -0.030, 0.10, 0.180], [-0.048, -0.040, -0.05, 0.186], [0.006, -0.036, -0.14, 0.182]]) k.group(x, y, z, { ry: PI / 2 + a, rz: 0.06 }, g => sandwich(g, 1.02));
    k.group(-0.085, 0.172, 0.062, { rz: 0.3 }, g => tangerine(g, 0.042, 16)); k.group(-0.008, 0.166, 0.076, { rx: -0.5 }, g => strawberry(g, 0.030, 14)); k.group(0.044, 0.160, 0.082, { rx: -0.7, rz: -0.4 }, g => strawberry(g, 0.026, 14));
  };
  const loaves = k => { for (const [x, z, a, l] of [[0.075, 0.020, 0.5, 0.20], [0.110, -0.030, 0.25, 0.17]]) k.group(x, 0.120, z, { rz: -a }, g => g.ball(0, 0.05, 0, 0.030, l * 0.5, 0.030, 0xe5a85c, { seg: 7 })); };
  const tray = k => {
    k.block(0, 0.010, 0, 0.300, 0.020, 0.175, 0, 0xe3b57e); for (const s of [-1, 1]) { k.block(s * 0.150, 0.022, 0, 0.012, 0.044, 0.187, 0, 0xc98f50); k.block(0, 0.022, s * 0.090, 0.300, 0.044, 0.012, 0, 0xd49a5e); }
    for (const [i, x] of [-0.095, -0.020, 0.055].entries()) k.group(x, 0.070, -0.002, { ry: PI / 2 + (i - 1) * 0.10 }, g => sandwich(g, 0.94)); for (const [x, z] of [[0.112, 0.045], [0.118, -0.002], [0.108, -0.050]]) k.group(x, 0.046, z, { rx: 0.3, rz: x * z * 40 }, g => strawberry(g));
  };
  const fruit = k => { k.lathe([[0.045, 0], [0.090, 0.034], [0.104, 0.062], [0.097, 0.064], [0.060, 0.030]], 0x9fc8f2, 0, 0, 0, { seg: 11 }); for (const [x, y, z, r] of [[-0.040, 0.060, 0.022, 0.040], [0.040, 0.060, 0.026, 0.039], [0.002, 0.062, -0.044, 0.041], [0.002, 0.110, 0.004, 0.038]]) k.group(x, y, z, { ry: x * 40, rz: x * 3 }, g => tangerine(g, r, 7)); };
  const flask = k => { k.lathe([[0.034, 0], [0.038, 0.006], [0.038, 0.120], [0.030, 0.136]], null, 0, 0, 0, { seg: 10, paint: (x, y) => (y > 0.05 && y < 0.09 ? CREAM : 0x8fd3a6) }); k.lathe([[0.031, 0.132], [0.031, 0.168], [0.024, 0.176], [0, 0.176]], 0xffd45c, 0, 0, 0, { seg: 10 }); };
  const lantern = k => { k.cyl(0, 0.012, 0, 0.056, 0.062, 0.024, 0x8b5a3b, { seg: 10 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.5; k.bar([[sin(a) * 0.052, 0.02, cos(a) * 0.052], [sin(a) * 0.046, 0.150, cos(a) * 0.046]], 0.005, 0x8b5a3b, { seg: 4 }); } k.cone(0, 0.176, 0, 0.074, 0.052, 0xf58f78, { seg: 10 }); k.ring(0, 0.222, 0, 0.020, 0.004, 0x8b5a3b, { seg: 8, tube: 3, rx: PI / 2 }); };
  const flame = k => k.ball(0, 0.084, 0, 0.038, 0.050, 0.038, 0xffe6a0, { seg: 8 });
  // A leaf as large as an umbrella on its own stalk, stuck into the grass beside the basket.
  const umbrella = k => {
    k.rod([[0.10, 0, 0], [0.050, 0.50, 0.005], [0, 1.00, 0], [0.012, 1.270, 0]], t => lerp(0.017, 0.011, t), 0x7fae4c, { along: 6, seg: 5 });
    const R = a => 0.62 * (1 + 0.055 * cos(a) - 0.36 * Math.exp(-((T.away(a + PI) / 0.22) ** 2))) * (1 + 0.020 * cos(a * 9));
    k.group(0.012, 1.270, 0, { rz: 0.10, rx: 0.06 }, g => g.surf(27, 4, (u, v) => { const a = u * TAU, q = 1 - v; return [sin(a) * R(a) * q, 0.020 - 0.215 * q ** 2.1 + 0.022 * cos(a * 9) * q, -cos(a) * R(a) * q]; }, null, { loop: true, tint: (u, v) => T.mix(0x76b553, 0xaeda74, clamp(0.2 + 0.8 * (0.5 + 0.5 * cos(u * TAU * 9)) ** 4 + 0.25 * (1 - v), 0, 1)) }));
  };
  const PLATES = [[0.14, 0.45, 0], [-0.14, -0.45, PI], [-0.52, 0.12, -PI / 2], [0.52, -0.12, PI / 2]];      // to the right of whoever sits there
  const BASKET = [-0.10, -0.06], LIGHT = [0.02, 0.24], TILT = -0.35;
  // [x, z, when it is there (0.5…1 of the opening; 'rain' 'night' 'petals'), turned by, model]
  const SETTING = [
    [...BASKET, 0.50, TILT, basket], [...BASKET, 0.56, TILT, loaves], [0.235, -0.060, 0.60, 0.22, tray], [-0.245, 0.215, 0.66, 0, fruit], [0.255, 0.185, 0.72, 0, flask],
    ...PLATES.map(([x, z, yaw], i) => [x, z, 0.68 + i * 0.03, yaw, k => { plate(k, 0.074, CREAM, [0xffb1a6, 0x9fc8f2, 0x9ed7c0, 0xffd45c][i]); k.group(0.014, 0.022, 0.012, { ry: 0.5 }, rabbit); k.group(-0.028, 0.032, -0.008, { rz: 1.2, ry: i }, g => strawberry(g, 0.018, 6)); }]),
    [-0.055, -0.330, 'rain', 0.4, umbrella], [...LIGHT, 'night', 0, lantern], [...LIGHT, 'light', 0, flame],
    ...[[-0.62, 0.52], [0.44, 0.60], [0.66, 0.38], [-0.38, -0.55], [0.36, -0.42], [-0.70, -0.30], [0.72, -0.56], [0.08, 0.62]].map(([x, z], i) => [x, z, 'petals', i * 1.9, k => k.surf(5, 2, (u, v) => { const a = u * TAU, q = 1 - v; return [sin(a) * 0.026 * q, 0.016 * q * (0.5 + 0.5 * cos(a)), -cos(a) * 0.036 * q]; }, i % 2 ? 0xffa9bf : 0xffd3de, { loop: true })]),
  ];
  const WHEN = { rain: 2, night: 3, light: 4, petals: 5 };

  // ==================== the mat ====================
  // The cloth is a little uneven, as grass makes it; its patches are painted by the shader, so they cost no triangles.
  const rise = (x, z) => 0.026 + 0.007 * sin(x * 5.1 + 0.6) * cos(z * 4.3) + 0.005 * sin(x * 9.7 - z * 7.9);
  let made = null;
  function shape(THREE) {
    if (made) return made; const P = [], N = [], C = [], Y = [], I = [];
    const put = (g, way) => { const p = g.attributes.position, base = P.length / 3; for (let i = 0; i < p.count; i++) Y.push(...way); for (const q of p.array) P.push(q); for (const q of g.attributes.normal.array) N.push(q); for (const q of g.attributes.color.array) C.push(q); for (const q of g.index.array) I.push(base + q); g.dispose(); };
    const nu = 15, nv = 12, cloth = kitOf(THREE); cloth.surf(nu, nv, (u, v) => { const x = (0.5 - u) * W, z = (v - 0.5) * D, e = u === 0 || u === 1 || v === 0 || v === 1; return [x, e ? 0.006 : rise(x, z), z]; }, 0xffffff); put(cloth.geometry(), [0, 0, 0, 0]);
    for (const [x, z, when, turn, make] of SETTING) { const k = kitOf(THREE), y = rise(x, z) - 0.004; k.group(x, y, z, { ry: turn }, make); put(k.geometry(), [x, y, z, WHEN[when] || when]); }
    const g = new THREE.BufferGeometry(); for (const [name, l, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['way', Y, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.6);
    return made = g;
  }
  const HEAD = `attribute vec4 way; uniform float opened; uniform vec4 here; uniform float matTime; varying vec3 vPatch;
    float grown(float t) { t = clamp(t, 0., 1.); return t <= 0. ? 0. : 1. + 2.2 * pow(t - 1., 3.) + 1.2 * pow(t - 1., 2.); }`;
  const BODY = `#include <begin_vertex>
    vPatch = vec3((position.x / ${W.toFixed(2)} + .5) * ${COLS}., (position.z / ${D.toFixed(2)} + .5) * ${ROWS}., way.w == 0. ? 1. : way.w == 4. ? 2. : 0.);
    if (way.w == 0.) {
      // Shaken out: the far ends come last and swing up on the way.
      float o = clamp(opened / .55, 0., 1.), d = max(abs(position.x) / ${(W / 2).toFixed(2)}, abs(position.z) / ${(D / 2).toFixed(2)}), s = smoothstep(d * .30, .55 + d * .30, o), free = 1. - smoothstep(.75, 1., o);
      transformed.xz *= mix(.13, 1., s); transformed.y += (1. - s) * (.05 + .05 * (1. - d)) + free * smoothstep(0., .2, o) * (.26 * s * (1. - .55 * d * d) + .055 * sin(d * 7. - o * 15.) * d);
    } else {
      float t = way.w < 1. ? (opened - way.w) / .13 : way.w < 2.5 ? here.x : way.w < 4.5 ? here.y : here.z, s = grown(t); transformed = way.xyz + (transformed - way.xyz) * s;
      if (way.w == 2.) { float high = max(0., position.y - .2); transformed.x += high * high * .022 * sin(matTime * 1.3); transformed.z += high * high * .014 * sin(matTime * 1.7 + 1.); }
    }`;
  const FRAG = `uniform vec3 patchTone[7]; uniform float matSeed; uniform vec4 here; varying vec3 vPatch;
    float dash(float along, float w) { float q = abs(fract(along) - .5); return 1. - smoothstep(.30 - w, .30 + w, q); }
    vec3 quilt(vec2 p) {
      vec2 w2 = fwidth(p), id = clamp(floor(p), vec2(0.), vec2(${COLS - 1}., ${ROWS - 1}.)), q = p - id; float w = max(w2.x, w2.y), clear = 1. - smoothstep(.05, .16, w);
      float n = mod(id.x * 2. + id.y * 3. + matSeed, 7.), kind = mod(id.x + id.y * 2. + floor(matSeed * .37), 5.); vec3 tone = patchTone[int(n + .5)], light = mix(tone, vec3(1.), .62), deep = tone * tone * .96;
      vec3 c = tone; float aa = w * 6. + .02;
      if (kind < .5) { vec2 g = fract(q * 4. + .5 * vec2(mod(floor(q.y * 4.), 2.), 0.)) - .5; c = mix(tone, light, (1. - smoothstep(.20 - aa, .20 + aa, length(g))) * clear); }
      else if (kind < 1.5) { vec2 g = smoothstep(.25 - aa, .25 + aa, abs(fract(q * 3.) - .5)); c = mix(tone, light, mix(.5, (g.x + g.y) * .5, clear)); }
      else if (kind < 2.5) { float g = smoothstep(.25 - aa, .25 + aa, abs(fract((q.x + q.y) * 2.5) - .5)); c = mix(tone, light, mix(.5, g, clear) * .8); }
      else if (kind < 3.5) { vec2 g = q - .5; g.y = -g.y + .06; float a = atan(g.x, g.y) / 3.14159, r = length(g), h = abs(a), heart = (13. * h - 22. * h * h + 10. * h * h * h) / (6. - 5. * h) * .34; c = mix(tone, light, 1. - smoothstep(heart - w - .01, heart + w + .01, r)); }
      vec2 e = min(q, 1. - q); float seam = min(e.x, e.y); c = mix(deep, c, smoothstep(.006, .030 + w, seam));
      float run = e.x < e.y ? q.y : q.x; c = mix(c, vec3(1., .985, .94), (1. - smoothstep(.012, .012 + w + .006, abs(seam - .085))) * dash(run * 9., w * 9.) * clear * .9);
      // The edge that holds it all together.
      vec2 o = min(p, vec2(${COLS}., ${ROWS}.) - p); float rim = min(o.x, o.y); vec3 band = mix(vec3(1., .55, .46), vec3(1., .74, .66), smoothstep(.0, .13, rim)); return mix(band, c, smoothstep(.13 - w, .13 + w, rim));
    }`;
  function mat(THREE, seed = 0, { reduced = CALM } = {}) {
    const root = new THREE.Group(), geo = shape(THREE).clone(), m = H.matt(THREE, true).clone(), opened = { value: 0 }, here = { value: new THREE.Vector4() }, time = { value: 0 }, n = (floor(abs(Number(seed) || 0)) % 7919); m.userData = {};
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { opened, here, matTime: time, matSeed: { value: n % 35 }, patchTone: { value: PATCHES.map(c => new THREE.Color(c)) } });
      s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', BODY);
      s.fragmentShader = FRAG + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (vPatch.z > .5 && vPatch.z < 1.5) diffuseColor.rgb = quilt(vPatch.xy);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vPatch.z > 1.5) totalEmissiveRadiance += diffuseColor.rgb * (.15 + here.w * 1.5);');
    };
    m.customProgramCacheKey = () => 'picnic mat';
    const cloth = new THREE.Mesh(geo, m); cloth.name = 'picnic'; root.add(cloth); const shade = H.blob(THREE, W * 1.42, D * 1.42, 0.62); shade.position.y = 0.004; root.add(shade); cloth.visible = shade.visible = false;
    const LAMP = Object.freeze([Object.freeze({ id: 'picnic', x: LIGHT[0], y: 0.11, z: LIGHT[1], r: 1.5, halo: 0.42, color: 0xffd27a, flick: 0.35 })]), DARK = Object.freeze([]), want = { rain: 0, night: 0, petals: 0 }; let first = true;
    const toward = (a, b, dt, s) => (a < b ? min(b, a + dt / s) : max(b, a - dt / s)), part = v => clamp(v === true ? 1 : Number(v) || 0, 0, 1);
    const self = {
      root, basket: { x: BASKET[0], y: 0.19, z: BASKET[1] }, lamps: DARK, triangles: geo.index.count / 3 + 2,
      plates: PLATES.map(([x, z, yaw]) => ({ x, z, yaw })), seats: [[0, 0.78, 0], [0, -0.78, PI], [-0.88, 0, -PI / 2], [0.88, 0, PI / 2]].map(([x, z, yaw]) => ({ x, z, yaw })), naps: [[-0.58, 0.50, 0.7], [0.60, 0.50, -0.9], [0.60, -0.50, 2.3], [-0.58, -0.50, -2.4]].map(([x, z, yaw]) => ({ x, z, yaw })),
      open(k) { k = clamp(Number(k) || 0, 0, 1); opened.value = k; cloth.visible = shade.visible = k > 0; const s = smooth((k - 0.1) / 0.4); shade.scale.setScalar(lerp(0.22, 1, s)); return self; },
      update(dt, now, { rain = 0, night = 0, petals = 0 } = {}) {
        if (!reduced) time.value = (time.value + dt) % 3600; const up = opened.value >= 0.97 ? 1 : 0, v = here.value, q = first && up ? 1e3 : dt; if (up) first = false; want.rain = part(rain) > 0.15 ? up : 0; want.night = part(night) > 0.12 ? up : 0; want.petals = part(petals) > 0.3 ? up : 0;
        v.x = toward(v.x, want.rain, q, 0.9); v.y = toward(v.y, want.night, q, 0.6); v.z = toward(v.z, want.petals, q, 6); v.w = part(night) * v.y; self.lamps = v.y > 0.5 ? LAMP : DARK;
      },
      dispose() { root.removeFromParent(); geo.dispose(); m.dispose(); H.dispose(shade); },
    };
    return self;
  }

  // ==================== in a hand ====================
  const BITES = { sandwich: k => k.group(0, 0.012, 0, {}, g => sandwich(g, 0.95)), rice: riceBall, tangerine: k => { for (const [a, x] of [[-0.30, -0.012], [0.30, 0.012]]) k.group(x, 0, 0, { rz: -a }, g => g.ball(0, 0, 0, 0.0155, 0.040, 0.026, 0xffb04a, { seg: 8 })); }, strawberry: k => k.group(0, 0, 0, { rx: PI }, g => strawberry(g, 0.034, 10)) }, KEYS = Object.freeze(Object.keys(BITES)), kept = new Map();
  const once = (THREE, key, make) => { if (!kept.has(key)) { const k = kitOf(THREE); make(k); const g = k.geometry(); g.userData.shared = true; kept.set(key, g); } const m = new THREE.Mesh(kept.get(key), H.matt(THREE, true)); m.name = key; return m; };
  const bite = (THREE, n = 0) => { const i = floor(Number(n) || 0) % KEYS.length, key = KEYS[i < 0 ? i + KEYS.length : i]; return once(THREE, key, BITES[key]); }, lunch = THREE => once(THREE, 'lunch', packed);

  // ==================== the walking stone grandfather ====================
  // With the face the stone grandfathers of the site have (hareubang_mini in js/hall-atelier-things5.js), 2.5 times as large and looking toward -z; its stone a little lighter, so that it is
  // grey and not brown on the grass.
  const TONE = [0xb9b2ab, 0xa49c96, 0xc8c1b9], LIT = TONE[2], PIT = 0x857d77, HIGH = 1.05, NECK = 0.535;
  const any = (x, y, z) => { const q = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - floor(q); };
  const rough = f => ({ paint: (x, y, z) => TONE[any(round(x * f), round(y * f), round(z * f)) < 0.24 ? 1 : 0] });
  const pits = (k, l) => { for (const [x, y, z, r] of l) k.add(new k.THREE.OctahedronGeometry(1), PIT, x, y, z, { ry: Math.atan2(x, z), scale: [r, r * 0.85, r * 0.45] }); };
  const trunk = k => {
    k.lathe([[0, 0], [0.262, 0], [0.292, 0.030], [0.298, 0.120], [0.278, 0.300], [0.225, 0.465], [0.165, 0.545]], null, 0, 0, 0, { seg: 17, ...rough(26) });
    // One hand above the other on its belly, as they all have it.
    for (const [s, y, a] of [[-1, 0.372, 0.26], [1, 0.252, -0.24]]) { k.rod([[s * 0.268, y + 0.075, 0.010], [s * 0.255, y + 0.045, -0.130], [s * 0.150, y + 0.012, -0.238], [s * 0.060, y, -0.268]], t => 0.050 + 0.006 * sin(t * PI), LIT, { along: 4, seg: 6 }); k.group(s * 0.020, y, -0.282, { rz: a * s * -1 }, g => { g.ball(0, 0, 0, 0.088, 0.056, 0.044, LIT, { seg: 9 }); g.ball(s * 0.010, 0.046, -0.012, 0.024, 0.036, 0.024, LIT, { seg: 5, rz: s * 0.5 }); }); }
    pits(k, [[-0.15, 0.13, -0.258, 0.020], [0.06, 0.10, -0.292, 0.017], [0.20, 0.17, -0.212, 0.015], [-0.21, 0.24, 0.200, 0.021], [0.10, 0.33, 0.258, 0.018], [0.02, 0.14, 0.298, 0.022], [0.285, 0.20, 0.04, 0.018], [-0.292, 0.14, 0.02, 0.016]]);
  };
  const face = k => {      // its origin at the neck
    k.ball(0, 0.135, 0, 0.243, 0.235, 0.225, null, { seg: 14, ...rough(12) });
    // The hat: a brim all round, the crown leaning back a little.
    k.lathe([[0.150, 0.222], [0.295, 0.234], [0.312, 0.262], [0.226, 0.305], [0.206, 0.395], [0.160, 0.462], [0.090, 0.500], [0, 0.512]], TONE[1], 0, 0, 0, { seg: 16 });
    for (const s of [-1, 1]) {
      k.ball(s * 0.092, 0.168, -0.188, 0.062, 0.062, 0.050, LIT, { seg: 9 }); k.ball(s * 0.090, 0.166, -0.2305, 0.032, 0.038, 0.014, 0x5e5856, { seg: 7 }); k.ball(s * 0.090 - 0.011, 0.180, -0.2425, 0.009, 0.010, 0.005, 0xfffaf0, { seg: 5 });
      k.ball(s * 0.158, 0.092, -0.158, 0.044, 0.030, 0.028, 0xf0a593, { seg: 7 }); k.ball(s * 0.236, 0.130, 0.010, 0.030, 0.062, 0.042, LIT, { seg: 6 });
    }
    k.ball(0, 0.104, -0.218, 0.047, 0.064, 0.050, LIT, { seg: 8 });
    pits(k, [[-0.10, 0.36, -0.172, 0.018], [0.09, 0.40, -0.156, 0.015], [0.14, 0.22, 0.17, 0.018], [-0.12, 0.10, 0.196, 0.020], [0.02, 0.36, 0.206, 0.017]]);
  };
  const flowerOn = k => k.group(0.186, 0.352, -0.128, { rz: -0.95, rx: -0.62 }, g => { g.surf(20, 2, (u, v) => { const a = u * TAU, r = 0.092 * (1 - v) * (0.72 + 0.28 * abs(sin(a * 2.5))); return [sin(a) * r, 0.018 * sin((1 - v) * 2.6), -cos(a) * r]; }, null, { loop: true, tint: (u, v) => T.mix(0xffc3cf, 0xff9db4, v) }); g.ball(0, 0.020, 0, 0.030, 0.018, 0.030, 0xffd45c, { seg: 6 }); g.group(-0.04, -0.012, 0.05, { ry: 2.4 }, l => l.group(0, 0, 0, { rz: -1.2 }, q => q.leaf(0.085, 0.030, 0x8fc466, { thick: 0.012, seg: 5, rows: 3 }))); });
  const leafOn = k => { const R = a => 0.360 * (1 + 0.055 * cos(a) - 0.38 * Math.exp(-((T.away(a + PI) / 0.22) ** 2))) * (1 + 0.020 * cos(a * 9)); k.group(0.012, 0.545, 0.010, { rz: -0.13, rx: -0.10 }, g => { g.surf(18, 3, (u, v) => { const a = u * TAU, q = 1 - v; return [sin(a) * R(a) * q, 0.016 - 0.120 * q ** 2.1 + 0.014 * cos(a * 9) * q, -cos(a) * R(a) * q]; }, null, { loop: true, tint: (u, v) => T.mix(0x76b553, 0xaeda74, clamp(0.2 + 0.8 * (0.5 + 0.5 * cos(u * TAU * 9)) ** 4 + 0.25 * (1 - v), 0, 1)) }); g.rod([[0, 0.010, 0], [0.010, 0.050, 0.010], [0.040, 0.080, 0.020]], 0.0110, 0x7fae4c, { along: 2, seg: 4 }); }); };
  let stone = null;
  function carved(THREE) {
    if (stone) return stone; const P = [], N = [], C = [], S = [], Q = [], I = [];
    for (const [bone, y, make] of [[0, 0, trunk], [1, NECK, face], [2, NECK, flowerOn], [3, NECK, leafOn]]) { const k = kitOf(THREE); make(k); const g = k.geometry(), p = g.attributes.position, base = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i) + y, p.getZ(i)); S.push(bone, 0, 0, 0); Q.push(1, 0, 0, 0); } for (const q of g.attributes.normal.array) N.push(q); for (const q of g.attributes.color.array) C.push(q); for (const q of g.index.array) I.push(base + q); g.dispose(); }
    const g = new THREE.BufferGeometry(); for (const [name, l, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['skinWeight', Q, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(S, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 0.75); g.userData.shared = true;
    return stone = g;
  }
  function dori(THREE) {
    const root = new THREE.Group(), geo = carved(THREE), low = new THREE.Bone(), head = new THREE.Bone(), extras = { flower: new THREE.Bone(), leaf: new THREE.Bone() }, back = () => new THREE.Matrix4().makeTranslation(0, -NECK, 0);
    head.position.y = NECK; low.add(head); head.add(extras.flower, extras.leaf); const mesh = new THREE.SkinnedMesh(geo, H.matt(THREE, true)); mesh.name = 'dori'; mesh.add(low); const bones = new THREE.Skeleton([low, head, extras.flower, extras.leaf], [new THREE.Matrix4(), back(), back(), back()]); mesh.bind(bones, new THREE.Matrix4()); root.add(mesh);
    const shade = H.blob(THREE, 0.98, 0.94, 0.95); root.add(shade);
    const self = { root, head, high: HIGH, worn: null, triangles: geo.index.count / 3 + 2, wear(what) { self.worn = extras[what] ? what : null; for (const k in extras) extras[k].scale.setScalar(k === self.worn ? 1 : 1e-4); return self; }, dispose() { root.removeFromParent(); bones.dispose(); H.dispose(shade); } };
    return self.wear(null);
  }

  H.picnicThings = { mat, bite, BITES: KEYS, lunch, dori };
})(window.Hall = window.Hall || {});
