// Hall.workshopTent — the little workshop in the garden (2026-12-28): a striped awning, the wooden table under it, paint
// pots, a basket of wool, a lamp; and small models of the five materials things are made of.
// The agreement is js/hall-workshop-plan.js ("C"). Needs hall-core.js, hall-workshop-plan.js, hall-items.js (its kit).
//
// Hall.workshopTent.build({ THREE, reduced }) -> tent      in metres of its own: the middle of its ground is 0, its front looks to -z (as whatever has yaw 0)
//   tent.root                  3 draw calls at most: all of it 1, its shadow 1, the scraps that jump while something is made 1
//   tent.update(dt, now, { night, making, away })      night 0…1: Hall.sky.at().lamps · making: scraps jump on the table · away: somebody is hidden behind it: the awning alone
//                              melts away, soft and in the same draw call. With reduced motion nothing sways and nothing jumps
//   tent.table                 { x, z, yaw, top } the middle of the table, the way its front looks, how high it is
//   tent.keeper                { x, z, yaw } where Bopul stands, behind the table, looking out over it · tent.guest  { x, z, yaw } where I stand
//   tent.work                  { x, y, z } in the middle of the table: what the doings are about (`at`, js/hall-folk-body.js)
//   tent.lamps                 [{ id, x, y, z, r, color, … }] for js/hall-sky-lamps.js, in its own metres
//   tent.triangles · tent.dispose()
// Hall.workshopTent.piece(THREE, mat, { fine }) -> Mesh      a material, about 25 cm, lying on y 0: for the grass, some 300 triangles, seen from both sides (its own
//                              material). fine: rounder, for its picture and for whoever holds it near. 1 draw call
// Hall.workshopTent.wand(THREE) -> Mesh            the feather toy as in its picture
// Hall.workshopTent.picture(key, px) -> element    a material, 'wand' or 'lunch', out of hall/workshop.webp (tools/workshop-sheet.js)
// Hall.workshopTent.SHEET                          { url, cols, cell, keys }: raise ?v= after making the sheet again
// Hall.workshopTent.kit(THREE)                     the kit of js/hall-items.js and a lathe, straight bars, plain blocks: also for js/hall-picnic-things.js
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth } = H.util, { sin, cos, abs, min, max, PI, floor } = Math, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = null; H.items.more((models, tools) => { T = tools; });
  const WOOD = 0xe3b57e, DARK = 0xc48d57, CREAM = 0xfffaf0, STRIPES = [0xffc4bd, CREAM, 0xffe19a, CREAM, 0xbfe6c8, CREAM, 0xbfe0f2, CREAM, 0xdccdf3], STONE = 0x8d8a88;

  // The kit of js/hall-items.js, with what is turned on a lathe.
  function kit(THREE, k = T.kit(THREE)) {
    const group = k.group; k.group = (x, y, z, o, make) => group(x, y, z, o, g => make(kit(THREE, g)));
    k.lathe = (pts, color, x = 0, y = 0, z = 0, o = {}) => k.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 14), color, x, y, z, o);
    k.cyl = (x, y, z, a, b, h, color, o = {}) => k.add(new THREE.CylinderGeometry(a, b, h, o.seg || 12), color, x, y, z, o);
    k.cone = (x, y, z, r, h, color, o = {}) => k.add(new THREE.ConeGeometry(r, h, o.seg || 12), color, x, y, z, o);
    k.ring = (x, y, z, R, r, color, o = {}) => { const g = new THREE.TorusGeometry(R, r, o.tube || 5, o.seg || 16); g.rotateX(-PI / 2); return k.add(g, color, x, y, z, o); };
    // A straight stick between points: two triangles a side where a rounded rod has a dozen.
    k.bar = (pts, r, color, o = {}) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = o.seg || 6; k.add(new THREE.CylinderGeometry(o.tip == null ? r : o.tip, r, Math.hypot(...d), n, 1, !o.ends), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, k.aim(d)); } return k; };
    // A block with its edges taken off: 44 triangles instead of the hundreds of a round one. Small ones (r 0) are plain.
    k.block = (x, y, z, w, h, d, r, color, o = {}) => {
      if (!r) return k.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); const P = [], N = [], I = [], half = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
      const at = (s, k0) => s.map((q, i) => q * (half[i] - (i === k0 ? 0 : r))), face = list => { const n = P.length / 3; a.set(...list[1]).sub(v.set(...list[0])); b.set(...list[2]).sub(v); a.cross(b); if (a.dot(v) < 0) { list.reverse(); a.negate(); } a.normalize(); for (const q of list) { P.push(...q); N.push(a.x, a.y, a.z); } for (let i = 2; i < list.length; i++) I.push(n, n + i - 1, n + i); }, S = [-1, 1];
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, l = (i + 2) % 3, c = (si, sj, sl) => { const s = []; s[i] = si; s[j] = sj; s[l] = sl; return s; }; for (const s of S) { face([at(c(s, -1, -1), i), at(c(s, 1, -1), i), at(c(s, 1, 1), i), at(c(s, -1, 1), i)]); for (const q of S) face([at(c(s, q, -1), i), at(c(s, q, 1), i), at(c(s, q, 1), j), at(c(s, q, -1), j)]); } }
      for (const x1 of S) for (const y1 of S) for (const z1 of S) face([0, 1, 2].map(i => at([x1, y1, z1], i)));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return k.add(g, color, x, y, z, o);
    };
    return k;
  }

  // ==================== the workshop ====================
  // The awning: along v from its front edge over the ridge to the back. High in front, so that one sees whoever stands under it.
  const HALF = 1.13, FRONT = -0.64, RIDGE = 0.08, BACK = 0.74, TOP = 1.74, EDGE = 1.54, REAR = 1.56, TABLE = { x: 0, z: -0.20, w: 0.66, d: 0.25, top: 0.44 };
  function roof(u, v) {
    const x = (u * 2 - 1) * HALF, front = v < 0.5, q = front ? v * 2 : (v - 0.5) * 2, z = front ? lerp(FRONT, RIDGE, q) : lerp(RIDGE, BACK, q), y = front ? lerp(EDGE, TOP, q) : lerp(TOP, REAR, q);
    return [x, y - 0.030 * sin(PI * q) - 0.035 * sin(PI * u) * (front ? 1 - q * 0.6 : 0.4 + 0.6 * q), z];
  }
  function cloth(k) {
    const n = STRIPES.length, of = u => STRIPES[min(n - 1, floor(u * n))];
    k.surf(n * 2, 8, roof, u => of(u));
    // What hangs down in front and behind: a tongue for each stripe, its colour one further on.
    for (const [v, drop, out] of [[0, 0.135, -0.012], [1, 0.090, 0.012]]) k.surf(n * (v ? 4 : 6), 2, (u, w) => { const p = roof(u, v), a = (u * n) % 1, tongue = 0.42 + 0.58 * Math.sqrt(max(0, 1 - (a * 2 - 1) ** 2)); return [p[0], p[1] + 0.004 - w * drop * tongue, p[2] + out * (1 + w)]; }, (u, w) => (w > 0.5 ? CREAM : STRIPES[(floor(u * n) + 1) % n]), { flip: v === 1 });
    // A seam along the ridge.
    k.surf(18, 2, (u, w) => { const p = roof(u, 0.5); return [p[0], p[1] + 0.008 - abs(w - 0.5) * 0.016, p[2] + (w - 0.5) * 0.05]; }, CREAM);
  }
  const wool = (k, x, y, z, r, color, line, turn = 0) => k.group(x, y, z, { ry: turn, rz: 0.4 }, g => { g.ball(0, 0, 0, r, r, r, color, { seg: 9 }); for (const [rx, rz] of [[0.2, 0], [0.9, 0.3]]) g.ring(0, 0, 0, r * 0.97, r * 0.12, line, { rx, rz, seg: 11, tube: 3 }); });
  const pot = (k, x, z, r, color, paint) => { k.lathe([[0, 0], [r * 0.86, 0], [r, r * 0.12], [r * 1.02, r * 1.5], [r * 1.12, r * 1.58], [r * 0.90, r * 1.66]], color, x, 0, z, { seg: 9 }); k.add(new k.THREE.CircleGeometry(r * 0.96, 9), paint, x, r * 1.54, z, { rx: -PI / 2 }); k.ball(x + r * 0.95, r * 1.18, z - r * 0.30, r * 0.16, r * 0.42, r * 0.12, paint, { seg: 5 }); };
  function wood(k) {
    const rail = (pts, r, c = WOOD, o) => k.bar(pts, r, c, o);
    for (const s of [-1, 1]) {
      const x = s * (HALF - 0.075);
      rail([[x, 0, FRONT + 0.07], [x, EDGE - 0.03, FRONT + 0.07]], 0.026); rail([[x, 0, BACK - 0.07], [x, REAR - 0.02, BACK - 0.07]], 0.026);
      const under = v => { const p = roof((x / HALF + 1) / 2, v); return [x, p[1] - 0.030, p[2]]; }; for (const l of [[0.04, 0.27, 0.5], [0.5, 0.73, 0.96]]) rail(l.map(under), 0.016, DARK);
      for (const [z, y] of [[FRONT + 0.07, EDGE + 0.01], [BACK - 0.07, REAR + 0.01]]) k.ball(x, y, z, 0.036, 0.036, 0.036, 0xffd06a, { seg: 6 });
      // Black stones of the island hold it to the ground.
      for (const [a, z, r] of [[0.015, FRONT + 0.12, 0.066], [-0.06, FRONT + 0.04, 0.050], [0.01, BACK - 0.08, 0.066]]) k.ball(x + s * a, r * 0.55, z, r * 1.15, r * 0.80, r, STONE, { seg: 6, ry: a * 30 });
    }
    rail([0.02, 0.26, 0.5, 0.74, 0.98].map(u => { const p = roof(u, 0.5); return [p[0], p[1] - 0.030, p[2]]; }), 0.018, DARK);
    // The table: three boards, four legs, a rail between them.
    const { z, w, d, top } = TABLE; for (const i of [-1, 0, 1]) k.block(0, top - 0.024, z + i * d * 0.667, w * 2, 0.044, d * 0.64, 0.016, i ? WOOD : 0xeac08c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rail([[sx * (w - 0.09), top - 0.04, z + sz * (d - 0.07)], [sx * (w - 0.05), 0, z + sz * (d - 0.03)]], 0.028, DARK);
    for (const sz of [-1, 1]) rail([[-w + 0.08, top - 0.09, z + sz * (d - 0.06)], [w - 0.08, top - 0.09, z + sz * (d - 0.06)]], 0.018, DARK);
  }
  function things(k) {
    const { z, w, top } = TABLE, on = (x, dz, make, o = {}) => k.group(x, top, z + dz, o, make);
    // On the table: a mat to work on, a box half made, wool, two small pots, a jar with brushes, scissors, a tangerine.
    on(0.02, 0.02, g => { g.block(0, 0.004, 0, 0.40, 0.010, 0.27, 0, 0x9ed7c0); g.block(0, 0.007, 0, 0.35, 0.008, 0.22, 0, 0xb9e6d2); });
    on(-0.40, 0.03, g => { const c = 0xd9a76c, i = 0xc08a50; for (const [x, dz, a, b] of [[0, -0.085, 0.20, 0.010], [0, 0.085, 0.20, 0.010], [-0.10, 0, 0.010, 0.17], [0.10, 0, 0.010, 0.17]]) g.block(x, 0.065, dz, a, 0.13, b, 0, c); g.block(0, 0.008, 0, 0.19, 0.008, 0.16, 0, i); g.block(0, 0.140, -0.118, 0.19, 0.008, 0.075, 0, 0xe6bb84, { rx: -0.55 }); g.block(0, 0.140, 0.118, 0.19, 0.008, 0.075, 0, 0xe6bb84, { rx: 0.55 }); }, { ry: 0.32 });
    wool(k, -0.17, top + 0.052, z - 0.13, 0.052, 0xffb1a6, 0xf08f85, 0.6);
    for (const [x, dz, c] of [[0.29, -0.14, 0x8ccdee], [0.38, -0.08, 0xffd45c]]) on(x, dz, g => pot(g, 0, 0, 0.034, CREAM, c));
    on(0.53, 0.07, g => { g.lathe([[0, 0], [0.036, 0], [0.056, 0.05], [0.044, 0.095], [0.038, 0.105], [0.044, 0.118]], 0xa9643f, 0, 0, 0, { seg: 12 }); for (const [x, dz, a, c] of [[-0.014, 0.004, 0.22, 0xf58f78], [0.012, -0.012, -0.16, 0x7fc58c], [0.016, 0.014, -0.34, 0xb79be6]]) g.group(x, 0.08, dz, { rz: a, rx: dz * 9 }, b => { b.bar([[0, 0, 0], [0, 0.13, 0]], 0.007, WOOD, { seg: 4 }); b.ball(0, 0.152, 0, 0.014, 0.027, 0.014, c, { seg: 6 }); }); });
    on(0.16, 0.13, g => { for (const s of [-1, 1]) { g.block(s * 0.012, 0.012, -0.036, 0.014, 0.005, 0.085, 0, 0xcfd8dc, { ry: s * 0.16 }); g.ring(s * 0.022, 0.012, 0.032, 0.018, 0.006, 0xf58f78, { seg: 8, tube: 3 }); } }, { ry: 0.9 });
    on(0.51, -0.14, g => { g.ball(0, 0.034, 0, 0.040, 0.034, 0.040, 0xffa63d, { seg: 10 }); g.leaf(0.050, 0.020, 0x7fb95c, { thick: 0.010, seg: 4, rows: 2, x: 0, y: 0.064, z: 0 }); });
    // On the ground: paint in three pots, a basket of wool, twigs and rolls of paper in a crate behind.
    for (const [x, dz, r, c, p] of [[0.80, -0.50, 0.105, 0xbfe0f2, 0xffb1a6], [0.955, -0.275, 0.088, 0xffe19a, 0x8fd3a6], [0.70, -0.265, 0.074, 0xffc4bd, 0x9fc8f2]]) pot(k, x, dz, r, c, p);
    k.group(-0.80, 0, -0.42, {}, g => {
      g.lathe([[0, 0.01], [0.135, 0], [0.168, 0.06], [0.185, 0.15]], 0xdba869, 0, 0, 0, { seg: 12 }); g.lathe([[0.170, 0.15], [0.150, 0.06], [0, 0.05]], 0xb9844a, 0, 0, 0, { seg: 12 }); for (const [y, r] of [[0.045, 0.158], [0.095, 0.178], [0.152, 0.184]]) g.ring(0, y, 0, r, 0.014, y > 0.12 ? 0xc48d57 : 0xe9bf83, { seg: 13, tube: 3 });
      wool(g, -0.070, 0.165, 0.030, 0.082, 0xffd873, 0xf0bb45, 0.3); wool(g, 0.078, 0.160, 0.045, 0.076, 0x9ed3f0, 0x74b6de, 1.4); wool(g, 0.010, 0.175, -0.075, 0.078, 0xffb1a6, 0xf08f85, 2.4);
      g.rod([[0.030, 0.12, -0.140], [0.06, 0.17, -0.195], [0.10, 0.06, -0.225], [0.16, 0.012, -0.21], [0.23, 0.010, -0.26], [0.19, 0.010, -0.33], [0.11, 0.010, -0.31]], 0.0085, 0xffb1a6, { along: 11, seg: 3 });
    });
    k.group(-0.74, 0, 0.42, { ry: 0.12 }, g => {
      for (const s of [-1, 1]) { for (const y of [0.05, 0.13]) { g.block(0, y, s * 0.12, 0.34, 0.058, 0.016, 0, 0xe9bf83); g.block(s * 0.165, y, 0, 0.016, 0.058, 0.24, 0, 0xe9bf83); } } g.block(0, 0.02, 0, 0.32, 0.02, 0.22, 0, DARK);
      for (const [x, dz, a, b, c] of [[-0.09, 0.02, 0.16, 0.10, 0xfffaf0], [-0.02, -0.05, -0.06, 0.18, 0xcfe8f6]]) g.group(x, 0.03, dz, { rz: a, rx: b }, t => { t.cyl(0, 0.16, 0, 0.032, 0.032, 0.32, c, { seg: 10 }); t.cyl(0, 0.322, 0, 0.018, 0.018, 0.004, 0xd9c9ae, { seg: 8 }); });
      for (const [x, dz, a, l] of [[0.07, 0.03, -0.20, 0.36], [0.10, -0.05, -0.05, 0.30], [0.045, 0.06, 0.08, 0.33]]) g.group(x, 0.03, dz, { rz: a }, t => { t.bar([[0, 0, 0], [0.012, l * 0.5, 0], [0, l, 0]], 0.012, 0xa8744a, { seg: 5, ends: true }); t.bar([[0.008, l * 0.6, 0], [0.05, l * 0.82, 0.01]], 0.008, 0xa8744a, { seg: 4, ends: true }); });
    });
  }
  // Hangs at the front, to the right of whoever stands under it.
  const LAMP = [-0.80, 1.17, FRONT + 0.10];
  function lantern(k) {
    const [x, y, z] = LAMP; k.bar([[x, y + 0.30, z], [x, y + 0.115, z]], 0.006, 0x8b5a3b, { seg: 4 }); k.cone(x, y + 0.098, z, 0.090, 0.055, 0xf58f78, { seg: 10 }); k.ball(x, y + 0.130, z, 0.014, 0.014, 0.014, 0x8b5a3b, { seg: 6 });
    k.cyl(x, y - 0.075, z, 0.066, 0.058, 0.020, 0x8b5a3b, { seg: 10 }); for (const a of [0, 1, 2, 3]) k.bar([[x + 0.060 * cos(a * PI / 2 + 0.4), y - 0.07, z + 0.060 * sin(a * PI / 2 + 0.4)], [x + 0.066 * cos(a * PI / 2 + 0.4), y + 0.075, z + 0.066 * sin(a * PI / 2 + 0.4)]], 0.005, 0x8b5a3b, { seg: 4 });
  }
  const glass = k => k.ball(LAMP[0], LAMP[1], LAMP[2], 0.054, 0.066, 0.054, 0xffe6a0, { seg: 10 });

  // One geometry of all parts; air: x how much a point moves in the wind, y 1 for the awning (it can melt away), 2 for the light in the lamp.
  let made = null;
  function shape(THREE) {
    if (made) return made; const P = [], N = [], C = [], A = [], I = [];
    const part = (make, air) => { const k = kit(THREE); make(k); const g = k.geometry(), p = g.attributes.position, base = P.length / 3; for (let i = 0; i < p.count; i++) A.push(...air(p.getX(i), p.getY(i), p.getZ(i))); P.push(...p.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); for (const i of g.index.array) I.push(base + i); g.dispose(); };
    part(wood, () => [0, 0]); part(things, () => [0, 0]);
    part(cloth, (x, y, z) => { const edge = max(smooth((RIDGE - 0.05 - z) / (RIDGE - 0.05 - FRONT)), smooth((z - RIDGE) / (BACK - RIDGE))), hung = z < RIDGE ? EDGE - 0.02 - y : REAR - 0.02 - y; return [0.16 * edge + clamp(hung / 0.12, 0, 1) * 0.9, 1]; });
    const swing = (x, y) => clamp((LAMP[1] + 0.30 - y) / 0.38, 0, 1) * 0.55; part(lantern, (x, y) => [-swing(x, y), 0]); part(glass, (x, y) => [-swing(x, y), 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('air', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 0.1;
    return made = g;
  }

  function build({ THREE, reduced = CALM }) {
    const root = new THREE.Group(), geo = shape(THREE).clone(), time = { value: 0 }, night = { value: 0 }, gone = { value: 0 }, m = H.matt(THREE, true).clone(); m.userData = {};
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { windTime: time, night, gone });
      s.vertexShader = 'attribute vec2 air; uniform float windTime; varying float vPart;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPart = air.y;
        if (air.x > 0.) { float w = sin(windTime * 1.9 + position.x * 5.2) * .6 + sin(windTime * 3.1 + position.x * 9.1 + 1.3) * .4; float gust = .65 + .35 * sin(windTime * .37); transformed.z += w * gust * air.x * .020; transformed.y += w * gust * air.x * .007; }
        else if (air.x < 0.) { transformed.x += air.x * .030 * sin(windTime * 1.35); transformed.z += air.x * .018 * sin(windTime * 1.05 + 1.); }`);
      s.fragmentShader = 'uniform float night; uniform float gone; varying float vPart;\n' + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        if (vPart > .5 && vPart < 1.5 && gone > 0.) { vec2 q = mod(gl_FragCoord.xy, 4.); float d = fract(q.x * .5 + q.y * .25 + floor(q.y * .5) * .375 + floor(q.x * .5) * .1875); if (d < gone) discard; }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vPart > 1.5) totalEmissiveRadiance += diffuseColor.rgb * (.12 + night * 1.5);`);
    };
    m.customProgramCacheKey = () => 'workshop tent';
    const body = new THREE.Mesh(geo, m); body.name = 'workshop'; root.add(body);
    const shade = H.blob(THREE, 2.35, 1.55, 0.55); root.add(shade);

    // The scraps that jump up from the mat while something is made.
    const BITS = 12, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.030, 0.005, 0.022), H.matt(THREE).clone(), BITS), at = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), size = new THREE.Vector3(); bits.material.vertexColors = false; bits.material.userData = {};
    [0xffb1a6, 0xffd45c, 0x9ed7c0, 0x9fc8f2, 0xdccdf3, CREAM].forEach((c, i, l) => { for (let k = i; k < BITS; k += l.length) bits.setColorAt(k, new THREE.Color(c)); });
    bits.frustumCulled = false; bits.visible = false; root.add(bits);
    let busy = 0, clock = 0, off = 0;
    function jump(dt) {
      clock += dt; for (let i = 0; i < BITS; i++) {
        const T1 = 0.62 + (i * 0.37) % 0.3, n = clock / T1 + i / BITS, turn = floor(n), u = n - turn, seed = sin((turn * 12.9 + i * 78.2)) * 43758.5, r = seed - floor(seed), a = (r * 7.3 % 1) * TAU, d = 0.05 + 0.13 * r, s = busy * min(1, u * 8) * min(1, (1 - u) * 5);
        p.set(TABLE.x + 0.02 + cos(a) * d * u, TABLE.top + 0.015 + (0.10 + 0.13 * r) * 4 * u * (1 - u), TABLE.z + 0.02 + sin(a) * d * u * 0.8); q.setFromEuler(e.set(u * 9 * r, a, u * 7)); at.compose(p, q, size.setScalar(max(0.001, s))); bits.setMatrixAt(i, at);
      }
      bits.instanceMatrix.needsUpdate = true;
    }
    const tent = {
      root, table: { x: TABLE.x, z: TABLE.z, yaw: 0, top: TABLE.top }, keeper: { x: 0, z: 0.36, yaw: 0 }, guest: { x: 0, z: -0.95, yaw: PI }, work: { x: 0.02, y: TABLE.top + 0.01, z: TABLE.z + 0.02 },
      lamps: [{ id: 'workshop', x: LAMP[0], y: LAMP[1], z: LAMP[2], r: 1.9, halo: 0.55, color: 0xffd27a, flick: 0.2 }], triangles: geo.index.count / 3 + 2 + BITS * 12,
      update(dt, now, { night: dark = 0, making = false, away = false } = {}) {
        if (!reduced) time.value = (time.value + dt) % 3600; night.value = clamp(Number(dark) || 0, 0, 1); off = clamp(off + (away ? dt : -dt) / 0.3, 0, 1); gone.value = smooth(off) * 0.86;
        busy = clamp(busy + (making && !reduced ? dt : -dt) / 0.35, 0, 1); bits.visible = busy > 0; if (busy) jump(dt);
      },
      dispose() { root.removeFromParent(); geo.dispose(); m.dispose(); bits.geometry.dispose(); bits.material.dispose(); bits.dispose(); H.dispose(shade); },
    };
    return tent;
  }

  // ==================== the five materials, and the toy made of three of them ====================
  // For the grass and for a hand: leaning back, their broad side to the front (-z) and up, light colours on the green.
  // A feather along +z from its quill, lying on its back; it curls up at the end.
  let fine = true; const few = (a, b) => (fine ? a : b);      // how many of something: near by, or in the grass
  const plume = (k, L, W, colors, curl = 0.30) => {
    const hue = new k.THREE.Color(), next = new k.THREE.Color();
    const at = (q, s) => { const w = W * Math.pow(sin(PI * min(1, 0.10 + q * 0.84)), 0.7) * (1 - 0.25 * q), bend = L * curl * q * q; return [s * w, bend + abs(s) * w * 0.28, L * (0.16 + 0.84 * q) - abs(s) * w * 0.55]; };
    k.surf(few(8, 4), 18, (u, v) => { const s = u * 2 - 1, p = at(v, s), nick = abs(s) > 0.9 && [6, 12].includes(Math.round(v * 18)) ? 0.66 : 1; return [p[0] * nick, p[1], p[2]]; }, null, { tint: (u, v) => { const q = clamp(v + (0.4 - abs(u * 2 - 1)) * 0.10, 0, 0.999) * (colors.length - 1), i = floor(q); return hue.set(colors[i]).lerp(next.set(colors[i + 1]), smooth(q - i)); } });
    k.rod([[0, 0, 0], [0, 0.004, L * 0.16], [0, L * curl * 0.25 + 0.006, L * 0.58], [0, L * curl * 0.72 + 0.005, L * 0.88]], q => 0.0065 * (1 - 0.6 * q), 0xfff3d6, { along: few(8, 3), seg: few(6, 4) });
  };
  const heart = n => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [sin(a) ** 3, (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16]; });
  const ball = (k, x, y, z, r, color, line, turn) => k.group(x, y, z, { ry: turn, rz: 0.4 }, g => { g.ball(0, 0, 0, r, r, r, color, { seg: few(16, 9) }); for (const [rx, rz, q] of [[0.10, 0, 0.97], [0.95, 0.3, 0.97], [0.34, 0.05, 0.95], [1.2, 0.34, 0.95], [-0.7, 0.5, 0.97]].slice(0, few(5, 2))) g.ring(0, 0, 0, r * q, r * few(0.10, 0.12), line, { rx, rz, seg: few(22, 12), tube: few(4, 3) }); });
  const PIECES = {
    twig: all => all.group(0, 0.026, 0, { rx: 0.75, rz: 0.10 }, k => {
      const bark = 0xb98252; k.rod([[-0.135, 0.028, 0.020], [-0.04, 0.034, -0.006], [0.045, 0.050, 0.012], [0.135, 0.066, -0.020]], q => 0.019 - 0.007 * q, bark, { along: few(8, 4), seg: few(7, 5) });
      k.rod([[-0.035, 0.036, -0.004], [0.010, 0.066, -0.050], [0.030, 0.092, -0.088]], q => 0.013 - 0.005 * q, bark, { along: few(4, 2), seg: few(6, 4) }); k.rod([[0.055, 0.050, 0.010], [0.095, 0.050, 0.055]], q => 0.011 - 0.004 * q, bark, { along: few(2, 1), seg: few(6, 4) });
      if (fine) k.ball(-0.142, 0.028, 0.021, 0.006, 0.016, 0.016, 0xf2d3a0, { seg: 8, ry: 0.3 });      // where it broke off
      for (const [x, y, z, ry, rz, c] of [[0.032, 0.095, -0.090, 0.6, 0.5, 0x8fce6d], [0.028, 0.092, -0.086, -1.3, 0.4, 0xb5df7a], [0.100, 0.052, 0.058, -2.3, 0.4, 0xa4d873]]) k.group(x, y, z, { ry }, g => g.group(0, 0, 0, { rx: -1.1, rz: rz * 0.3 }, l => l.leaf(0.080, 0.036, c, { thick: 0.012, seg: few(8, 4), rows: few(6, 4) })));
    }),
    feather: k => k.group(-0.035, 0.008, -0.055, { rx: -0.95, ry: 0.40 }, g => plume(g, 0.285, 0.066, [CREAM, CREAM, CREAM, 0xaee3ff, 0x74cbff, 0x4fb4fb])),
    yarn: k => {
      ball(k, 0, 0.082, 0, 0.082, 0xffb1a6, 0xf08f85, 0.5); k.rod([[0.055, 0.045, -0.050], [0.085, 0.012, -0.075], [0.145, 0.010, -0.050], [0.150, 0.010, 0.010], [0.115, 0.010, 0.030], [0.120, 0.010, 0.075]], 0.0090, 0xf08f85, { along: few(18, 7), seg: few(6, 4) });
    },
    // A scrap with a zigzag edge, one corner turned over.
    cloth: k => k.group(0, 0.095, 0, { rx: -0.80, ry: 0.22 }, g => {
      const n = 10, W = 0.215, f = lift => (u, v) => { const i = Math.round(u * n), j = Math.round(v * n), out = (i % n === 0 && j % 2 ? 0.012 : 0) || 0, up = (j % n === 0 && i % 2 ? 0.012 : 0) || 0; let x = (u - 0.5) * (W + out * 2), z = (v - 0.5) * (W + up * 2), y = 0.014 * sin(u * 5 + 0.6) * cos(v * 4) + 0.012; const c = u + v - 1.45; if (c > 0) { x -= c * 0.17; z -= c * 0.17; y += 0.030 * min(1, c * 5) + c * 0.02; } return [x, y + lift, z]; };
      const dots = (u, v) => { const i = floor(u * n), j = floor(v * n); return i === 0 || j === 0 || i === n - 1 || j === n - 1 ? 0xffd9d2 : (i % 3 === 1 || i % 3 === 2) === (j % 3 === 1 || j % 3 === 2) ? (i % 3 && j % 3 ? 0xf79a96 : CREAM) : 0xffc0b8; };
      g.surf(n, n, f(0.007), dots); if (fine) g.surf(n, n, f(0), 0xf6b3ab, { flip: true });
    }),
    // Two sheets, one with a turned corner and a sketch on it.
    paper: k => k.group(0, 0.098, 0, { rx: -0.85, ry: -0.12 }, g => {
      const sheet = (W, D, y, turn, dx, color, curl) => g.group(dx, y, 0, { ry: turn }, s => { const nx = few(8, 5), nz = few(10, 6), f = up => (u, v) => { let x = (u - 0.5) * W, z = (v - 0.5) * D, h = 0.010 * cos((u - 0.5) * 2.6); const c = u + v - 1.58; if (curl && c > 0) { x -= c * 0.16; z -= c * 0.16; h += 0.045 * smooth(c * 2.6); } return [x, h + up, z]; }; s.surf(nx, nz, f(0.004), color); if (fine) s.surf(nx, nz, f(0), 0xf1e4c6, { flip: true }); });
      sheet(0.185, 0.235, 0, 0.30, -0.018, 0xa6e6c4, false);
      sheet(0.185, 0.235, 0.012, -0.05, 0.012, (u, v, i, j) => (j === few(2, 1) && i > few(1, 0) && i < few(6, 4) ? 0xffd873 : CREAM), true);
      g.group(0.012, 0.0285, 0.022, { rx: PI / 2 }, h => h.puff(heart(few(18, 12)).map(([x, y]) => [x * 0.044, y * 0.044]), 0.007, 0xf79a96, { rows: few(4, 2) }));
    }),
  };
  const toy = k => {
    k.rod([[0, 0, 0], [0.010, 0.25, 0], [0, 0.50, 0]], q => 0.013 - 0.004 * q, 0xc9915c, { along: 6, seg: 7 }); for (const y of [0.030, 0.056, 0.082, 0.108]) k.ring(0.002, y, 0, 0.009, 0.0155, y === 0.056 || y === 0.108 ? CREAM : 0xf58f78, { seg: 14, tube: 8 });
    k.ball(0, 0.502, 0, 0.016, 0.016, 0.016, 0xffd06a, { seg: 9 }); k.rod([[0, 0.500, 0], [0.10, 0.53, 0], [0.190, 0.460, 0], [0.205, 0.360, 0]], 0.0045, 0xf08f85, { along: 18, seg: 5 }); k.ball(0.205, 0.345, 0, 0.024, 0.021, 0.024, 0xffd06a, { seg: 10 });
    for (const [a, c] of [[-0.42, [CREAM, CREAM, 0xffd873, 0xffc04d]], [0.36, [CREAM, CREAM, CREAM, 0xaee3ff, 0x74cbff, 0x4fb4fb]]]) k.group(0.205, 0.335, 0, { rz: a }, g => g.group(0, 0, 0, { rx: PI / 2, ry: 0 }, f => plume(f, 0.235, 0.055, c, 0.10)));
  };
  const kept = new Map(), once = (THREE, key, make) => { if (!kept.has(key)) { const k = kit(THREE); make(k); const g = k.geometry(); g.userData.shared = true; kept.set(key, g); } const m = new THREE.Mesh(kept.get(key), H.matt(THREE, true)); m.name = key; return m; };
  const piece = (THREE, mat, o = {}) => { if (!PIECES[mat]) return null; fine = !!o.fine; try { return once(THREE, fine ? mat + ' fine' : mat, PIECES[mat]); } finally { fine = true; } }, wand = THREE => once(THREE, 'wand', toy);

  const SHEET = Object.freeze({ url: '/hall/workshop.webp?v=2', cols: 3, rows: 3, cell: 256, keys: Object.freeze([...Object.keys(PIECES), 'wand', 'lunch']) });
  // Decorative: whoever calls writes the name beside it.
  function picture(key, px = 64) {
    const el = document.createElement('span'), i = SHEET.keys.indexOf(key), size = typeof px === 'number' ? px + 'px' : px; el.className = 'hall-workshop-pic'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = `display:inline-block;flex:none;width:${size};height:${size};`;
    if (i >= 0) { el.style.backgroundImage = `url("${SHEET.url}")`; el.style.backgroundSize = `${SHEET.cols * 100}% ${SHEET.rows * 100}%`; el.style.backgroundPosition = `${i % SHEET.cols / (SHEET.cols - 1) * 100}% ${floor(i / SHEET.cols) / (SHEET.rows - 1) * 100}%`; }
    return el;
  }

  H.workshopTent = { build, piece, wand, picture, SHEET, kit };
})(window.Hall = window.Hall || {});
