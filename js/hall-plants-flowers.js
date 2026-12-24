// Hall.plantKinds: the nine flowers of "Our Garden" (2026-12-24) — daisy,
// dandelion, violet, clover, forgetmenot (small); tulip, sunflower, poppy,
// lavender (large). Needs hall-core.js. What a kind has to offer is agreed in
// js/hall-garden-plan.js; bushes and trees are in the files next to this one.
//
//   Hall.plantKinds.daisy.build(ctx) -> { height, radius, bloom? }     ctx { THREE, s, k, colors, r, fine }
//   Hall.plantKinds.daisy.head(ctx)     one flower to be worn, 0.16 across, facing +z
//
// HOW ONE GROWS. Everything follows from k: 0 is the same seedling for all
// nine; then a stem with leaves; buds, green first and then in colour (about
// 0.5); from 0.6 the main flower opens, the others after it; 1 is full bloom.
// All that is left to chance is drawn from r() before anything is built, always
// the same number of times, so a plant keeps its shape from step to step and
// looks the same near and far.
//
// COLOURS. What was poured is never used raw: paint is often dark or dull, and
// petals must shine. fresh() keeps the hue and lifts the rest (in OKLab, where
// "as bright as" means what the eye means by it). Black and grey have no hue to
// keep and turn into the kind's own colour. The colour nearest to the kind's
// own goes to the main flower, the most different ones to the others.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth } = H.util, PI = Math.PI, { sin, cos, abs, min, max, round, hypot, pow } = Math;
  const K = H.plantKinds = H.plantKinds || {};

  // ---------- colours ----------
  const STEM = 0x7fae4e, LEAF = [0x74ad4e, 0x86ba57, 0x68a154], TIP = 0xb4d973, SPROUT = 0x8ecb52, SPROUT_TIP = 0xc6e982;
  const SOIL = 0x9c6a48, SOIL_TOP = 0xb98459, YOLK = 0xffbe2e, COCOA = 0x7a4a30, CREAM = 0xfff4dc;

  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4); };
  const gam = c => round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055));
  function toLab(hex) {
    const r = lin(hex >> 16 & 255), g = lin(hex >> 8 & 255), b = lin(hex & 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function toRgb(L, a, b) {
    const l = pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  // Lightness, chroma, hue (radians) -> 0xrrggbb; as much chroma as the screen can show.
  function lch(L, C, h) {
    for (let i = 0; ; i++, C *= 0.92) {
      const c = toRgb(L, C * cos(h), C * sin(h));
      if (i > 24 || c.every(v => v > -0.002 && v < 1.002)) return c.reduce((n, v) => n * 256 + gam(clamp(v, 0, 1)), 0);
    }
  }
  const parts = hex => { const [L, a, b] = toLab(hex); return { L, C: hypot(a, b), h: Math.atan2(b, a) }; };
  const apart = (a, b) => abs(H.util.turnTo(a, b));
  const mix = (a, b, t) => { t = clamp(t, 0, 1); const f = s => round(lerp(a >> s & 255, b >> s & 255, t)); return f(16) << 16 | f(8) << 8 | f(0); };
  // Asked for every corner of a petal, with the same few colours: remembered.
  const known = new Map();
  function once(key, make) { if (!known.has(key)) { if (known.size > 600) known.clear(); known.set(key, make()); } return known.get(key); }
  const pale = (hex, t = 0.45) => once(hex + ' ' + t, () => { const c = parts(hex); return lch(lerp(c.L, 0.955, t), c.C * (1 - t * 0.62), c.h); });
  const deep = (hex, t = 0.1) => once(hex + '-' + t, () => { const c = parts(hex); return lch(c.L - t, c.C * 1.1, c.h); });

  // Paint made fit for a petal. own: the kind's own colour.
  function fresh(hex, own) {
    const c = parts(hex), o = parts(own);
    if (c.C < 0.035) return c.L > 0.9 ? 0xfffcf6 : lch(clamp(o.L + (c.L - 0.45) * 0.16, 0.6, 0.93), o.C * 0.92, o.h);
    let h = c.h + H.util.turnTo(o.h, c.h) * 0.08;
    const deg = ((h / PI * 180) % 360 + 360) % 360, sunny = max(0, cos(h - 1.8));                 // yellow is only yellow when it is bright
    let low = 0.67 + 0.18 * sunny, C = clamp(c.C * 1.15, 0.125, 0.2);
    if (deg > 178 && deg < 285) { low = 0.735; C = max(C, 0.135); }                               // the garden's sun is warm: it takes the blue out of a dull blue
    if (deg > 12 && deg < 48) { low = 0.63; C = max(C, 0.18); }
    if (deg > 112 && deg < 172) { low = 0.85; C = min(C, 0.13); }                                 // a green flower must not be taken for a leaf
    if (deg > 72 && deg < 100) h += 0.09;                                                         // … and makes orange out of yellow
    return lch(clamp(lerp(low, 0.9, clamp((c.L - 0.35) / 0.6, 0, 1) * 0.8), low, 0.9), C, h);
  }
  // The colours of one plant, the most fitting first, then always the one least like those before it.
  function dyes(colors, own) {
    const list = [];
    for (const c of (Array.isArray(colors) ? colors : []).slice(-14)) {
      if (!/^#[0-9a-f]{6}$/i.test(c)) continue;
      const hex = fresh(parseInt(c.slice(1), 16), own), lab = toLab(hex);
      if (list.every(k => hypot(...k.lab.map((v, i) => v - lab[i])) > 0.045)) list.push({ hex, lab });
    }
    if (!list.length) list.push({ hex: own, lab: toLab(own) });
    const o = toLab(own), away = (a, b) => hypot((a[0] - b[0]) * 0.6, a[1] - b[1], a[2] - b[2]), out = [];
    while (list.length && out.length < 6) {
      const score = k => (out.length ? min(...out.map(q => away(q.lab, k.lab))) : -away(k.lab, o));
      const best = list.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a));
      out.push(best); list.splice(list.indexOf(best), 1);
    }
    const hexes = out.map(q => q.hex);
    if (hexes.length === 1) { const c = parts(hexes[0]); hexes.push(lch(min(0.92, c.L + 0.055), c.C * 0.85, c.h + 0.16), lch(max(0.62, c.L - 0.035), c.C, c.h - 0.14)); }
    // of(i): the i-th flower's colour. duo(i): from the middle of a petal to its tip. Two colours that would meet
    // in a grey are not blended into one another; the petal is then pale inside.
    const of = i => hexes[i % hexes.length];
    const duo = i => {
      const tip = of(i), t = parts(tip); let heart = pale(tip), best = 1.45;
      for (const q of hexes) { const c = parts(q), d = apart(c.h, t.h); if (q !== tip && c.C > 0.05 && t.C > 0.05 && d > 0.2 && d < best) { best = d; heart = pale(q, 0.2); } }
      return { heart, tip };
    };
    return { of, duo, n: hexes.length };
  }

  // ---------- shapes ----------
  // A flower's own space: it faces +z, its top is +y. Petals and leaves start at
  // the origin and run along +y with their upper side toward +z. Everything is
  // closed, thin things have two sides: whoever draws it need not draw backs.
  function kit(ctx) {
    const { THREE, s, fine } = ctx;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), I = () => new THREE.Matrix4();
    const T = {
      at: (x, y, z) => I().makeTranslation(x, y, z), x: a => I().makeRotationX(a), y: a => I().makeRotationY(a), z: a => I().makeRotationZ(a),
      size: (x, y = x, z = x) => I().makeScale(x, y, z), by: (first, ...more) => more.reduce((a, b) => a.multiply(b), first.clone()),
      // A flower at a place, facing `yaw` round the compass and `up` above the horizon.
      face: (p, yaw, up, size = 1) => T.by(T.at(...p), T.y(yaw), T.x(-up), T.size(size)),
    };
    const size = { height: 0, radius: 0 };                                                        // of everything put together so far
    function shape(pos, index) {
      const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    }
    // look: a colour or (x, y, z) => colour, asked in the part's own space. ball: [x, y, z, how much] shades the part as
    // if it lay on a ball round that point of the part's space, which makes one soft thing out of many petals.
    function put(geo, look, m, ball) {
      const p = geo.attributes.position, colour = [];
      for (let i = 0; i < p.count; i++) colour.push(typeof look === 'function' ? look(p.getX(i), p.getY(i), p.getZ(i)) : look);
      if (ball) {
        const n = geo.attributes.normal, a = V(0, 0, 0), b = V(0, 0, 0);
        for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(n, i); b.fromBufferAttribute(p, i).sub(V(ball[0], ball[1], ball[2])).normalize(); a.lerp(b, ball[3]).normalize(); n.setXYZ(i, a.x, a.y, a.z); }
      }
      if (m) geo.applyMatrix4(m);
      for (let i = 0; i < p.count; i++) { size.height = max(size.height, p.getY(i)); size.radius = max(size.radius, hypot(p.getX(i), p.getZ(i))); }
      let i = 0; s.add(geo, null, 0, 0, 0, { paint: () => colour[i++] });
    }
    // A plump petal, 2n triangles. wide: where it is widest; sharp > 1 pointed, < 1 blunt; notch: cut into the tip;
    // bend: the tip comes up (+) or falls back (-); d: how plump. single: no underside, n triangles.
    function petal(w, l, { n = 8, wide = 0.6, sharp = 0.7, notch = 0, bend = 0, d = 0.12, single = false } = {}) {
      const pos = [0, 0.55 * l, bend * 0.3 + d * w], index = [], o = single ? 1 : 2, a = Math.log(0.5) / Math.log(wide);
      if (!single) pos.push(0, 0.55 * l, bend * 0.3 - d * w * 0.6);
      for (let i = 0; i < n; i++) {
        const u = TAU * i / n, t = (1 - cos(u)) / 2, side = sin(u) < 0 ? 1 : -1, j = (i + 1) % n;
        pos.push(side * w / 2 * pow(max(0, sin(PI * pow(t, a))), sharp), t * l - (abs(i - n / 2) < 0.6 ? notch : 0), bend * t * t);
        index.push(0, o + j, o + i); if (!single) index.push(1, o + i, o + j);
      }
      return shape(pos, index);
    }
    // A soft sheet between two points: f(u, v) => [x, y, z], u -1…1 across, v 0…1 along; 4 * cols * (rows - 1) triangles.
    function sheet(rows, cols, f, d) {
      const pos = [], index = [], at = [], back = [], e = 1e-3;
      const push = p => { pos.push(p[0], p[1], p[2]); return pos.length / 3 - 1; };
      const foot = push(f(0, 0)), tip = push(f(0, 1));
      for (let j = 1; j < rows; j++) {
        const v = lerp(j / rows, (1 - cos(PI * j / rows)) / 2, 0.75); at[j] = []; back[j] = [];
        for (let i = 0; i <= cols; i++) {
          const u = i / cols * 2 - 1, p = f(u, v); at[j][i] = push(p);
          if (!i || i === cols) { back[j][i] = at[j][i]; continue; }
          const a = f(u + e, v), b = f(u, v + e), n = V(a[0] - p[0], a[1] - p[1], a[2] - p[2]).cross(V(b[0] - p[0], b[1] - p[1], b[2] - p[2])).normalize().multiplyScalar(-d);
          back[j][i] = push([p[0] + n.x, p[1] + n.y, p[2] + n.z]);
        }
      }
      for (const [g, turned] of [[at, false], [back, true]]) {
        const tri = (a, b, c) => (turned ? index.push(a, c, b) : index.push(a, b, c));
        for (let i = 0; i < cols; i++) {
          tri(foot, g[1][i + 1], g[1][i]); tri(tip, g[rows - 1][i], g[rows - 1][i + 1]);
          for (let j = 1; j < rows - 1; j++) { tri(g[j][i], g[j][i + 1], g[j + 1][i + 1]); tri(g[j][i], g[j + 1][i + 1], g[j + 1][i]); }
        }
      }
      return shape(pos, index);
    }
    // A petal of a cup: it leaves the middle `out` radians away from the axis, which changes by `turn` on the way to its tip.
    function cup(w, l, { rows = 4, cols = 4, r0 = 0.004, out = 1.3, turn = -1, wide = 0.55, blunt = 0.55, frill = 0, d = 0.004, twist = 0 } = {}) {
      const a = Math.log(0.5) / Math.log(wide), way = v => { let y = r0, z = 0; for (let i = 0; i < 12; i++) { const t = out + turn * v * (i + 0.5) / 12; y += sin(t) * v * l / 12; z += cos(t) * v * l / 12; } return [max(0.0015, y), z]; };
      return sheet(rows, cols, (u, v) => {
        const [y, z] = way(v), half = w / 2 * pow(max(0, sin(PI * pow(v, a))), blunt), turnBy = clamp(half / y, 0, 1.25) * u, x = sin(turnBy) * y, rest = u * half - x;
        return [x + rest * 0.75, cos(turnBy) * y, z + frill * v * cos(u * 5 + twist) - v * v * abs(u) * w * 0.05];
      }, d);
    }
    // The upper part of a ball standing on z = 0, `rings` high; seg * (2 * rings - 1) triangles. lumps: every other corner further out.
    function dome(r, h, seg = 8, rings = 2, { lumps = 0 } = {}) {
      const pos = [0, 0, h], index = [];
      for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) {
        const a = PI / 2 * j / rings, t = TAU * (i + (j % 2) / 2) / seg, q = r * sin(a) * (1 + (i % 2 ? lumps : 0));
        pos.push(cos(t) * q, sin(t) * q, h * cos(a));
      }
      for (let i = 0; i < seg; i++) index.push(0, 1 + i, 1 + (i + 1) % seg);
      for (let j = 1; j < rings; j++) for (let i = 0; i < seg; i++) {
        const a = 1 + (j - 1) * seg, b = a + seg, n = (i + 1) % seg;
        if (j % 2) index.push(a + i, b + i, a + n, a + n, b + i, b + n); else index.push(a + i, b + i, b + n, a + i, b + n, a + n);
      }
      return shape(pos, index);
    }
    // A closed drop along +z: rings of [radius, z] between two points; 2 * seg * rings triangles.
    function drop(line, seg = 7, lumps = 0, footless = false) {
      const n = line.length, pos = [0, 0, line[n - 1][1]], index = [], m = n - 2, o = footless ? 1 : 2;
      if (!footless) pos.push(0, 0, line[0][1]);
      for (let j = 0; j < m; j++) for (let i = 0; i < seg; i++) { const t = TAU * (i + (j % 2) / 2) / seg, q = line[j + 1][0] * (1 + (i % 2 ? lumps : 0)); pos.push(cos(t) * q, sin(t) * q, line[j + 1][1]); }
      for (let i = 0; i < seg; i++) {
        const k = (i + 1) % seg, e = o + (m - 1) * seg; if (!footless) index.push(1, 2 + k, 2 + i); index.push(0, e + i, e + k);
        for (let j = 0; j < m - 1; j++) { const a = o + j * seg, b = a + seg; if (j % 2) index.push(a + i, a + k, b + k, a + i, b + k, b + i); else index.push(a + i, a + k, b + i, a + k, b + k, b + i); }
      }
      return shape(pos, index);
    }
    // A small flower in one piece, `lobes` round petals, hollow in the middle; lobes * (step + 1) triangles.
    function floret(lobes, r, d, step = 3, dent = 0.62) {
      const pos = [0, 0, -d * 0.4, 0, 0, -d], index = [], n = lobes * step;
      for (let i = 0; i < n; i++) {
        const t = TAU * i / n, k = i % step, q = r * (k ? 1 - (step > 3 && k !== step / 2 ? 0.06 : 0) : dent), j = (i + 1) % n; pos.push(sin(t) * q, cos(t) * q, k ? d * 0.5 : 0);
        index.push(0, 2 + j, 2 + i); if (!k) index.push(1, 2 + i, 2 + (i + step) % n);
      }
      return shape(pos, index);
    }
    // A ring of n narrow petals in one piece, blunt and cut in between; 4n triangles. It rises by `up` toward its tips.
    function fringe(n, r, up, { inner = 0.55, foot = 0 } = {}) {
      const pos = [0, 0, foot], index = [];
      for (let i = 0; i < n; i++) {
        const t = TAU * i / n, w = 0.29, a = 1 + i * 4, b = 1 + (i + 1) % n * 4, h = up * (i % 2 ? 1 : 0.8);
        for (const [q, s, z] of [[r * inner, 0, foot + up * 0.35], [r * 0.93, 0.5 - w, h * 0.9 + foot], [r, 0.5, h + foot], [r * 0.93, 0.5 + w, h * 0.9 + foot]]) pos.push(cos(t + s * TAU / n) * q, sin(t + s * TAU / n) * q, z);
        index.push(0, a, b, a, a + 1, a + 2, a, a + 2, b, a + 2, a + 3, b);
      }
      return shape(pos, index);
    }
    // A stem from a to b that leaves the ground upright and swings to the side by `sway`.
    function stem(a, b, r, { sway = 0, bits = fine ? 3 : 2, sides = fine ? 5 : 3, low = LEAF[2], top = STEM, hook = 0 } = {}) {
      const side = Math.atan2(b[0] - a[0], b[2] - a[2]) + PI / 2, h = b[1] - a[1];
      const m = [lerp(a[0], b[0], 0.22) + sin(side) * sway, a[1] + h * (0.55 + hook), lerp(a[2], b[2], 0.22) + cos(side) * sway];
      const pos = [], index = [];
      for (let j = 0; j <= bits; j++) {
        const t = j / bits, q = 1 - t, p = [0, 1, 2].map(i => q * q * a[i] + 2 * q * t * m[i] + t * t * b[i]), w = r * lerp(1.15, 0.85, t);
        for (let i = 0; i < sides; i++) { const c = TAU * i / sides; pos.push(p[0] + sin(c) * w, p[1], p[2] + cos(c) * w); if (j) { const o = (j - 1) * sides, n = (i + 1) % sides; index.push(o + i, o + n, o + sides + n, o + i, o + sides + n, o + sides + i); } }
      }
      put(shape(pos, index), (x, y) => mix(low, top, (y - a[1]) / max(0.01, h)));
    }
    // A leaf from a place, heading `yaw`, rising by `up` and sinking by `droop` toward its tip.
    function leaf(p, yaw, l, w, { up = 0.9, droop = 0.8, wide = 0.45, blunt = 0.7, heart = 0, fold = 0.16, tone = 0, tip = TIP, rows = fine ? 4 : 3, low = null, d = 0.05 } = {}) {
      const a = Math.log(0.5) / Math.log(wide), c = droop || 1e-3, green = low == null ? LEAF[tone % LEAF.length] : low;
      const g = sheet(rows, 2, (u, v) => {
        const half = w / 2 * pow(max(0, sin(PI * pow(v, a))), blunt), t = up - c * v, y = l * (sin(up) - sin(t)) / c, z = l * (cos(t) - cos(up)) / c, back = heart * abs(u) * pow(1 - v, 3) * l;
        return [u * half, y - back * cos(up), z - back * sin(up) + abs(u) * half * fold * 2];
      }, w * d);
      put(g, (x, y, z) => mix(green, tip, pow(clamp(hypot(y, z) / l, 0, 1), 1.6) * 0.75 + (abs(x) < w * 0.03 ? 0.18 : 0)), T.by(T.at(...p), T.y(yaw), T.x(PI / 2), T.y(PI)));
    }
    // The heap of earth it all comes out of.
    const soil = (size = 1) => put(dome(0.075 * size, 0.03 * size, fine ? 8 : 6, fine ? 2 : 1, { lumps: 0.1 }), (x, y, z) => mix(SOIL, SOIL_TOP, z / (0.03 * size)), T.by(T.at(0, -0.002, 0), T.x(-PI / 2)));
    // Two round seed leaves on a short stalk: all there is at k 0, and what fades at the foot of a young plant.
    function sprout(yaw, size, h = 0.075) {
      stem([0, 0.01, 0], [0, h * size, 0], 0.0085 * max(0.6, size), { low: SPROUT, top: SPROUT_TIP, bits: 2 });
      for (let i = 0; i < 2; i++) {
        const l = (i ? 0.098 : 0.112) * size;
        leaf([0, h * size - 0.004, 0], yaw + i * PI + (i ? 0.16 : 0), l, l * 0.68, { up: 0.86 - i * 0.14, droop: 0.72, wide: 0.58, blunt: 0.6, low: SPROUT, tip: SPROUT_TIP, fold: 0.12, d: 0.10, rows: fine ? 5 : 4 });
      }
    }
    // A bud along +z of its frame: green below, the flower's colour above, more of it the riper.
    function bud(m, r, l, colour, ripe, seg = fine ? 7 : 5) {
      const line = fine ? [[0, 0], [r * 0.82, l * 0.17], [r, l * 0.42], [r * 0.66, l * 0.74], [0, l]] : [[0, 0], [r, l * 0.35], [r * 0.62, l * 0.75], [0, l]], edge = lerp(1.05, 0.3, ripe) * l;
      put(drop(line, seg), (x, y, z) => mix(mix(LEAF[0], TIP, z / l * 0.6), mix(deep(colour, 0.05), pale(colour, 0.25), z / l), smooth((z - edge) / (l * 0.28) + 0.5)), m);
    }
    return { fine, T, size, put, petal, sheet, cup, dome, drop, floret, fringe, stem, leaf, soil, sprout, bud };
  }

  // ---------- growing ----------
  // How far along the parts of a flower are at k. late: 0 for the main flower, more for those that follow.
  function growth(k, late = 0) {
    return {
      tall: lerp(0.24, 1, pow(smooth(k * 1.02), 0.62)) * (1 - 0.12 * late * (1 - k)),
      leaf: smooth((k + 0.12) / 0.62), seed: 1 - smooth((k - 0.2) / 0.36),
      bud: smooth((k - 0.16 - late * 0.12) / 0.3), ripe: smooth((k - 0.3 - late * 0.1) / 0.24),
      open: smooth((k - 0.58 - late * 0.12) / (0.42 - late * 0.12)),
    };
  }
  // A kind. plan(r) draws everything that is left to chance; grow(q, c, plan, k) builds what stands above the earth and
  // returns where its main flower is; one(q, c, i, open, m, f) is the i-th flower by itself, `span` across, put in place by m.
  function kind(key, size, own, span, plan, grow, one, wear) {
    K[key] = {
      size,
      build(ctx) {
        const k = clamp(Number(ctx.k) || 0, 0, 1), q = kit(ctx), spin = ctx.r() * TAU, p = plan(ctx.r);
        q.soil(lerp(1, size === 'large' ? 1.25 : 1.1, k));
        if (k < 0.06) { q.sprout(spin, 1); return q.size; }
        const g = growth(k); if (g.seed > 0.25) q.sprout(spin, g.seed, 0.075);
        const bloom = grow(q, dyes(ctx.colors, own), p, k);
        return bloom && k > 0.8 ? { ...q.size, bloom } : q.size;
      },
      head(ctx) {
        const q = kit(ctx), c = dyes(ctx.colors, own), f = 0.16 / span;
        if (wear) wear(q, c, f); else one(q, c, 0, 1, q.T.size(f), {});
      },
    };
  }
  const near = (r, v, by) => v * (1 + (r() * 2 - 1) * by);
  // The main flower looks roughly toward +z, the way one comes in from the hall; the others stand round it.
  const around = (r, n, spread) => Array.from({ length: n }, (_, i) => {
    const yaw = i ? (i / n) * TAU + (r() - 0.5) * 0.9 : (r() - 0.5) * 1.3, far = i ? near(r, spread, 0.2) : spread * 0.25 * r();
    return { yaw, x: sin(yaw) * far, z: cos(yaw) * far, h: r(), size: r(), turn: r(), n: r(), sway: (r() - 0.5) * 0.05 };
  });

  // ---------- daisy ----------
  kind('daisy', 'small', 0xfff3f4, 0.2, r => ({ n: r() < 0.4 ? 4 : 3, heads: around(r, 4, 0.105), leaves: around(r, 5, 1) }), (q, c, p, k) => {
    p.leaves.slice(0, q.fine ? 5 : 3).forEach((f, i) => { const g = growth(k).leaf; if (g > 0.1) q.leaf([0, 0.012, 0], f.yaw + i * 0.2, near(() => f.size, 0.16, 0.2) * g, 0.066 * g, { up: 0.95, droop: 0.9, wide: 0.64, tone: i, rows: 3 }); });
    const H0 = 0.335; let bloom = null;
    p.heads.slice(0, q.fine ? p.n : 3).forEach((f, i) => {
      const g = growth(k, i ? 0.6 + i * 0.2 : 0), h = (i ? H0 * (0.62 + f.h * 0.2) : H0 * (0.95 + f.h * 0.12)) * g.tall, size = i ? 0.9 + f.size * 0.18 : 1.2, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      q.stem([f.x * 0.2, 0, f.z * 0.2], at, 0.0085, { sway: f.sway, sides: q.fine ? 4 : 3 });
      const m = q.T.face(at, f.yaw, lerp(1.35, i ? 1.02 : 0.98, g.open), size);
      if (g.open < 0.08) q.bud(q.T.by(m, q.T.at(0, 0, -0.012)), 0.027 * g.bud, 0.056 * g.bud, c.of(i), g.ripe * 0.85); else daisy(q, c, i, g.open, m, f);
      if (!i) bloom = { x: at[0], y: h, z: at[2], r: 0.12 };
    });
    return bloom;
  }, daisy);
  function daisy(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), n = 8 + round((f.n || 0.5) * 2), R = lerp(0.06, 0.082, open), lean = lerp(1.25, 0.12, open);
    for (let j = 0; j < n; j++) q.put(q.petal(0.054 * lerp(0.75, 1, open), R, { n: q.fine ? (i ? 6 : 8) : 5, wide: 0.62, sharp: 0.55, d: 0.16, single: !q.fine || i > 0, bend: -0.006 }), (x, y) => mix(mix(heart, 0xffffff, 0.35), tip, y / R * 1.15 - 0.1),
      q.T.by(m, q.T.z(TAU * (j + (f.turn || 0)) / n), q.T.at(0, 0.019, j % 2 * 0.003), q.T.x(lean)));
    q.put(q.dome(0.031, 0.02, q.fine ? 8 : 6, q.fine ? 2 : 1), (x, y, z) => mix(0xf59f1d, YOLK, z / 0.012), q.T.by(m, q.T.at(0, 0, 0.001)));
    q.put(q.dome(q.fine && !i ? 0.026 : 0.07, 0.016, q.fine ? 6 : 5, 1), q.fine && !i ? LEAF[0] : deep(tip, 0.03), q.T.by(m, q.T.x(PI), q.T.at(0, 0, 0.001)));
  }

  // ---------- dandelion ----------
  kind('dandelion', 'small', 0xffd23a, 0.165, r => ({ heads: around(r, 3, 0.1), leaves: around(r, 6, 1) }), (q, c, p, k) => {
    const lf = growth(k).leaf;
    p.leaves.slice(0, q.fine ? 5 : 3).forEach((f, i) => { if (lf > 0.1) q.leaf([0, 0.012, 0], f.yaw, near(() => f.size, 0.175, 0.15) * lf, 0.062 * lf, { up: 0.75, droop: 0.95, wide: 0.7, blunt: 0.6, tone: i }); });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i ? 0.5 + i * 0.25 : 0), clock = i === 1 && k > 0.93, h = (i === 0 ? 0.3 + f.h * 0.03 : i === 1 ? 0.22 + f.h * 0.04 : 0.17 + f.h * 0.04) * g.tall, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      q.stem([f.x * 0.2, 0, f.z * 0.2], at, 0.009, { sway: f.sway, sides: q.fine ? 4 : 3, top: 0xa9bf62 });
      const m = q.T.face(at, f.yaw, i ? 1.0 : 1.1, i === 2 ? 0.84 : i ? 1 : 1.12);
      if (clock) puff(q, c, m); else if (g.open < 0.08) q.bud(q.T.by(m, q.T.at(0, 0, -0.014)), 0.029 * g.bud, 0.058 * g.bud, c.of(i), g.ripe * 0.7); else dandelion(q, c, i, g.open, m, f);
      if (!i) bloom = { x: at[0], y: h + 0.02, z: at[2], r: 0.095 };
    });
    return bloom;
  }, dandelion);
  function dandelion(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), rows = q.fine ? [[15, 0.086, -0.012, 0.008], [13, 0.073, -0.006, 0.022], [10, 0.056, 0, 0.032], [7, 0.035, 0.008, 0.038]].filter((_, j) => !i || j !== 1) : [[11, 0.084, -0.012, 0.008], [8, 0.055, -0.002, 0.03]];
    rows.forEach(([n, R, up, foot], j) => { const r = R * lerp(0.42, 1, open), z = lerp(0.055, up, open), t = j / (rows.length - 1);
      q.put(q.fringe(n, r, z, { foot, inner: 0.6 }), (x, y) => mix(deep(mix(tip, heart, t * 0.7), 0.085), mix(tip, pale(heart, 0.1), t), (hypot(x, y) / r - 0.55) * 2.4), q.T.by(m, q.T.z(j * 0.7 + (f.turn || 0) * 6)), [0, 0, -0.06, 0.55]); });
    q.put(q.dome(q.fine ? 0.05 : 0.07, 0.036, q.fine ? 7 : 6, 1), q.fine ? (x, y, z) => mix(deep(tip, 0.04), LEAF[0], z / 0.02) : deep(tip, 0.05), q.T.by(m, q.T.x(PI), q.T.at(0, 0, -0.003)));
  }
  // The dandelion clock: a round puff of little parachutes with a breath of the paint.
  function puff(q, c, m) {
    const R = 0.064, n = q.fine ? 26 : 9, w = q.fine ? 0.029 : 0.046, o = q.T.by(m, q.T.at(0, 0, 0.045));
    q.put(q.drop([[0, -0.054], [0.044, -0.03], [0.05, 0.014], [0, 0.054]], q.fine ? 6 : 5), pale(c.of(0), 0.72), o);
    for (let i = 0; i < n; i++) q.put(q.dome(w, 0.013, 5, 1), (x, y, z) => (z > 0.006 ? 0xffffff : pale(c.of(i), 0.66)), q.T.by(o, q.T.z(i * 2.39996), q.T.x(Math.acos(1 - 2 * (i + 0.5) / n)), q.T.at(0, 0, R - 0.01)), [0, 0, -0.05, 0.75]);
  }

  // ---------- violet ----------
  kind('violet', 'small', 0x9d7bea, 0.165, r => ({ heads: around(r, 4, 0.125), leaves: around(r, 6, 1) }), (q, c, p, k) => {
    const lf = growth(k).leaf;
    p.leaves.slice(0, q.fine ? 6 : 3).forEach((f, i) => { if (lf < 0.1) return; const l = 0.105 * lf * (0.9 + f.size * 0.25), far = 0.045 * lf, at = [sin(f.yaw) * far, 0.05 * lf + f.h * 0.03, cos(f.yaw) * far]; q.stem([0, 0, 0], at, 0.005, { bits: 1, sides: 3 }); q.leaf(at, f.yaw, l, l * 0.95, { up: 0.55, droop: 0.75, wide: 0.36, blunt: 0.6, heart: 0.2, tone: i }); });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i * 0.33), h = (i ? 0.16 + f.h * 0.07 : 0.27 + f.h * 0.03) * g.tall, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      const tip = [at[0] - sin(f.yaw) * 0.016, h, at[2] - cos(f.yaw) * 0.016];
      q.stem([f.x * 0.2, 0, f.z * 0.2], tip, 0.0072, { sway: f.sway, sides: q.fine ? 4 : 3, hook: 0.35 });
      const m = q.T.face(at, f.yaw, lerp(0.5, i ? 0.95 : 0.8, g.open), i ? 0.88 + f.size * 0.14 : 1.2);
      if (g.open < 0.08) q.bud(q.T.by(m, q.T.at(0, 0, -0.024), q.T.x(0.3)), 0.022 * g.bud, 0.056 * g.bud, c.of(i), g.ripe); else violet(q, c, i, g.open, m, f);
      if (!i) bloom = { x: at[0], y: h, z: at[2], r: 0.1 };
    });
    return bloom;
  }, violet);
  function violet(q, c, i, open, m) {
    const { heart, tip } = c.duo(i), up = c.n > 2 && c.of(i + 2) !== tip ? c.of(i + 2) : deep(tip, 0.06), n = q.fine ? (i ? 6 : 10) : 6;
    // [turn, width, length, lean, colour]: two ears at the back, two cheeks, a broad chin.
    for (const [a, w, l, z, col] of [[0.42, 0.074, 0.082, -0.004, up], [-0.42, 0.074, 0.082, -0.006, up], [1.52, 0.068, 0.078, 0.003, tip], [-1.52, 0.068, 0.078, 0.004, tip], [PI, 0.092, 0.08, 0.008, tip]])
      q.put(q.petal(w, l, { n, wide: 0.66, sharp: 0.55, d: 0.1, single: !q.fine, bend: a === PI ? 0.012 : -0.006, notch: a === PI ? 0.008 : 0 }), (x, y) => mix(CREAM, mix(heart, col, 0.7 + y / l * 0.5), y / l * 1.7 + (abs(a) < 1 ? 0.3 : 0)), q.T.by(m, q.T.z(a), q.T.at(0, 0.002, z), q.T.x(lerp(1.3, 0.08, open))));
    q.put(q.dome(0.014, 0.014, 6, 1), YOLK, q.T.by(m, q.T.at(0, -0.004, 0.012)));
    q.put(q.dome(q.fine ? 0.018 : 0.06, 0.026, 5, 1), q.fine ? LEAF[0] : up, q.T.by(m, q.T.x(PI), q.T.at(0, 0, 0.004)));
  }

  // ---------- clover ----------
  kind('clover', 'small', 0xffb3cc, 0.125, r => ({ heads: around(r, 3, 0.1), leaves: around(r, 6, 0.12), lucky: r() }), (q, c, p, k) => {
    const g0 = growth(k);
    p.leaves.slice(0, q.fine ? 5 : 4).forEach((f, i) => {
      if (g0.leaf < 0.1) return; const at = [f.x * g0.leaf * 1.05, (0.075 + f.h * 0.075) * g0.leaf, f.z * g0.leaf * 1.05];
      q.stem([f.x * 0.15, 0, f.z * 0.15], at, 0.005, { bits: 1, sides: 3 }); trefoil(q, at, f.yaw, 0.074 * lerp(0.6, 1, g0.leaf) * (0.9 + f.size * 0.2), i === 1 && p.lucky < 0.5 ? 4 : 3, i);
    });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i * 0.45), h = (i ? 0.2 + f.h * 0.05 : 0.285 + f.h * 0.03) * g.tall, at = [f.x * 0.85 * g.tall, h, f.z * 0.85 * g.tall];
      if (g.bud < 0.05) return;
      q.stem([f.x * 0.15, 0, f.z * 0.15], at, 0.0082, { sway: f.sway, sides: q.fine ? 4 : 3 });
      const m = q.T.face(at, f.yaw, 1.18, i ? 0.98 : 1.22);
      if (g.open < 0.08) q.bud(q.T.by(m, q.T.at(0, 0, -0.01)), 0.028 * g.bud, 0.05 * g.bud, c.of(i), g.ripe * 0.75); else clover(q, c, i, g.open, m, f);
      if (!i) bloom = { x: at[0], y: h + 0.03, z: at[2], r: 0.085 };
    });
    return bloom;
  }, clover, (q, c, f) => clover(q, c, 0, 1, q.T.by(q.T.at(0, -0.03, 0.02), q.T.x(-0.95), q.T.size(f)), {}));
  function trefoil(q, at, yaw, l, n, tone) {
    for (let i = 0; i < n; i++) q.put(q.petal(l * 1.02, l, { n: q.fine ? 6 : 4, wide: 0.68, sharp: 0.5, notch: l * 0.17, bend: -l * 0.1, d: 0.09, single: !q.fine }), (x, y) => (abs(x) < l * 0.05 && y > l * 0.3 && y < l * 0.7 ? 0xc9e8a4 : mix(LEAF[tone % 3], 0x92c763, y / l)),
      q.T.by(q.T.at(...at), q.T.y(yaw), q.T.x(-PI / 2 + 0.22), q.T.z(TAU * (i + 0.5) / n), q.T.at(0, 0.002, 0), q.T.x(0.16)));
  }
  function clover(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), rows = q.fine ? (i ? [[7, 0, 0.034], [5, 0.72, 0.03]] : [[9, -0.35, 0.03], [8, 0.12, 0.031], [6, 0.6, 0.03], [4, 0.95, 0.028]]) : [[6, 0, 0.042], [4, 0.72, 0.038]], R = 0.038; m = q.T.by(m, q.T.size(lerp(0.72, 1, open)));
    q.put(q.drop([[0, -0.022], [R * 0.96, 0.002], [R * 0.86, 0.036], [0, 0.058]], q.fine ? 7 : 5), (x, y, z) => mix(deep(tip, 0.07), deep(heart, 0.06), z / 0.05), m);
    rows.forEach(([n, lat, w], j) => { for (let a = 0; a < n; a++) q.put(q.petal(w, 0.036, { n: q.fine ? (i ? 5 : 6) : 4, wide: 0.62, sharp: 0.55, d: 0.42, single: true }), (x, y) => mix(deep(mix(tip, heart, j / rows.length), 0.05), pale(tip, 0.42), y / 0.036 * 0.95 + j * 0.06),
      q.T.by(m, q.T.at(0, 0, 0.014), q.T.z(TAU * (a + j * 0.5 + (f.turn || 0)) / n), q.T.x(lat), q.T.at(0, R * 0.8, 0), q.T.x(lerp(1.4, 0.92, open))), [0, 0, -0.04, 0.5]); });
  }

  // ---------- forget-me-not ----------
  kind('forgetmenot', 'small', 0x79b9f7, 0.17, r => ({ heads: around(r, 3, 0.1), leaves: around(r, 5, 1), a: Array.from({ length: 15 }, () => r()) }), (q, c, p, k) => {
    const lf = growth(k).leaf;
    p.leaves.slice(0, q.fine ? 5 : 3).forEach((f, i) => { if (lf > 0.1) q.leaf([0, 0.012, 0], f.yaw + i * 0.15, near(() => f.size, 0.15, 0.2) * lf, 0.05 * lf, { up: 1.0, droop: 0.85, wide: 0.55, tone: i, rows: 3 }); });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i * 0.4), h = (i ? 0.19 + f.h * 0.05 : 0.285 + f.h * 0.03) * g.tall, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      q.stem([f.x * 0.2, 0, f.z * 0.2], at, 0.0082, { sway: f.sway, sides: q.fine ? 4 : 3 });
      cluster(q, c, i, g, q.T.face(at, f.yaw, 1.12, i ? 1.1 : 1.24), p.a.slice(i * 5, i * 5 + 5));
      if (!i) bloom = { x: at[0], y: h + 0.02, z: at[2], r: 0.105 };
    });
    return bloom;
  }, null, (q, c, f) => cluster(q, c, 0, growth(1), q.T.size(f), [0.5, 0.3, 0.7, 0.4, 0.6]));
  // A bunch of small round flowers, one in the middle and the others leaning away from it.
  function cluster(q, c, i, g, m, a) {
    const n = (i ? 4 : 5) - (q.fine ? 0 : 1);
    for (let j = 0; j < n; j++) {
      const t = TAU * (j - 1) / (n - 1) + a[0] * 2, out = j ? 0.05 : 0, open = clamp(g.open * 1.5 - j * 0.1, 0, 1), o = q.T.by(m, q.T.z(t), q.T.at(0, out * lerp(0.5, 1, g.open), j ? -0.01 : 0.014), q.T.x(j ? -0.55 : 0), q.T.z(a[j]));
      if (open < 0.1) { q.bud(q.T.by(o, q.T.at(0, 0, -0.01)), 0.0155 * g.bud, 0.034 * g.bud, c.of(i + (j % 2)), g.ripe, q.fine ? 5 : 4); continue; }
      const col = c.of(i + (j % 3 === 2 ? 1 : 0)), R = lerp(0.022, j ? 0.035 : 0.038, open);
      q.put(q.floret(5, R, 0.011, q.fine ? 4 : 2, q.fine ? 0.66 : 0.5), (x, y) => mix(0xffffff, col, hypot(x, y) / R * 1.55 - 0.1), o);
      q.put(q.dome(0.0105, 0.009, 5, 1), YOLK, q.T.by(o, q.T.at(0, 0, -0.002)));
    }
  }

  // ---------- tulip ----------
  kind('tulip', 'large', 0xff8a9b, 0.185, r => ({ heads: around(r, 3, 0.13), leaves: around(r, 4, 1) }), (q, c, p, k) => {
    const lf = growth(k).leaf;
    p.leaves.slice(0, q.fine ? 4 : 3).forEach((f, i) => { if (lf > 0.08) q.leaf([sin(f.yaw) * 0.02, 0.005, cos(f.yaw) * 0.02], f.yaw, (0.33 + f.size * 0.08) * lerp(0.35, 1, lf), 0.105 * lerp(0.5, 1, lf), { up: 1.38, droop: 0.95, wide: 0.42, blunt: 0.7, fold: 0.3, tone: i, rows: q.fine ? 5 : 3, low: i % 2 ? 0x7cb76a : 0x6dab62, tip: 0xaedb84 }); });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i * 0.45), h = (i ? 0.33 + f.h * 0.09 : 0.47 + f.h * 0.05) * g.tall, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      q.stem([f.x * 0.25, 0, f.z * 0.25], at, 0.0145, { sway: f.sway, top: 0x9cc968 });
      const m = q.T.face(at, f.yaw, i ? 1.22 : 1.3, i ? 0.86 + f.size * 0.12 : 1.12);
      if (g.ripe < 0.5 || (i && !q.fine && g.open < 0.05)) q.bud(m, 0.044 * g.bud, 0.115 * g.bud, c.of(i), g.ripe); else tulip(q, c, i, g.open, q.T.by(m, q.T.size(lerp(0.62, 1, max(g.open, g.bud * 0.4)))), f);
      if (!i) bloom = { x: at[0], y: h + 0.085, z: at[2], r: 0.1 };
    });
    return bloom;
  }, tulip, (q, c, f) => tulip(q, c, 0, 1, q.T.by(q.T.at(0, -0.066, 0.01), q.T.x(-1.05), q.T.size(f)), {}));
  function tulip(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), l = 0.178, rows = q.fine ? (i ? 4 : 5) : 3, cols = q.fine ? (i ? 2 : 4) : 2;
    for (let j = 0; j < 6; j++) {
      const inner = j < 3; if (!q.fine && inner && i) continue;
      const base = inner ? deep(tip, 0.045) : tip;
      q.put(q.cup(inner ? 0.122 : 0.134, inner ? l * 0.99 : l, { rows, cols, out: 1.32, turn: lerp(-2.4, inner ? -1.78 : -1.62, open), wide: 0.5, blunt: 0.6, d: 0.006, r0: 0.004 }), (x, y, z) => mix(mix(heart, CREAM, 0.35), mix(base, pale(tip, 0.3), (z / l - 0.6) * 1.4), z / l * 2.6 - 0.02),
        q.T.by(m, q.T.z(TAU * (j % 3) / 3 + (inner ? PI / 3 : 0) + (f.turn || 0)), q.T.size(inner ? 0.93 : 1)));
    }
    if (open > 0.4 && q.fine && !i) q.put(q.drop([[0, 0], [0.012, 0.03], [0.014, 0.075], [0, 0.085]], 5), (x, y, z) => mix(0x9cc968, YOLK, z / 0.06), m);
  }

  // ---------- sunflower ----------
  kind('sunflower', 'large', 0xffd42e, 0.41, r => ({ heads: around(r, 2, 0.16), leaves: around(r, 5, 1), side: r() < 0.5 ? -1 : 1 }), (q, c, p, k) => {
    const g0 = growth(k), a = p.heads[0], b = p.heads[1], h = (0.77 + a.h * 0.07) * g0.tall, at = [a.x * 0.6, h, a.z * 0.6];
    q.stem([0, 0, 0], at, 0.021 * lerp(0.7, 1, k), { sway: a.sway, bits: q.fine ? 4 : 2, top: 0x93c25c });
    p.leaves.slice(0, q.fine ? 5 : 4).forEach((f, i) => { if (g0.leaf < 0.08) return; const y = h * (0.12 + i * 0.135), l = (0.3 - i * 0.022) * lerp(0.45, 1, g0.leaf); q.leaf([0, y, 0], i * 2.4 + f.turn, l, l * 0.8, { up: 0.75, droop: 0.95, wide: 0.36, blunt: 0.62, heart: 0.1, tone: i }); });
    const m = q.T.face(at, a.yaw, lerp(1.2, 0.86, g0.open), 1.14);
    if (g0.open < 0.06) { if (g0.bud > 0.05) sunbud(q, m, 0.075 * g0.bud, c.of(0), g0.ripe); } else sunflower(q, c, 0, g0.open, m, a);
    const g = growth(k, 0.9);
    if (g.bud > 0.1) {
      const yaw = a.yaw + p.side * (1.7 + b.turn * 0.7), d = 0.2 * g.tall, y = (0.47 + b.h * 0.06) * g.tall, o = [sin(yaw) * d, y, cos(yaw) * d], n = q.T.face(o, yaw, lerp(1.1, 1.0, g.open), 0.72);
      q.stem([0, h * 0.42, 0], o, 0.0135, { hook: -0.3, low: STEM, top: 0x93c25c, bits: 2 });
      if (g.open < 0.06) sunbud(q, n, 0.07 * g.bud, c.of(1), g.ripe); else sunflower(q, c, 1, g.open, n, b);
    }
    return { x: at[0], y: h, z: at[2], r: 0.23 };
  }, sunflower);
  function sunbud(q, m, r, colour, ripe) {
    q.put(q.drop([[0, -r * 0.5], [r * 0.95, -r * 0.1], [r, r * 0.45], [r * 0.6, r * 0.95], [0, r * 1.1]], q.fine ? 9 : 6), (x, y, z) => mix(LEAF[1], colour, (z / r - 0.55) * 2.4 * ripe), m);
    const n = q.fine ? 9 : 5; for (let i = 0; i < n; i++) q.put(q.petal(r * 0.66, r * 1.35, { n: 4, wide: 0.42, sharp: 0.9, bend: r * 0.5, single: !q.fine }), (x, y) => mix(LEAF[0], TIP, y / r * 0.6), q.T.by(m, q.T.z(TAU * i / n), q.T.at(0, r * 0.82, -r * 0.2), q.T.x(1.15 - 0.3 * ripe)));
  }
  function sunflower(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), n = q.fine ? (i ? 11 : 13) : 9, R = 0.084, l = 0.13 * lerp(0.55, 1, open), other = c.n > 2 && parts(c.of(i + 1)).L > 0.7 ? c.of(i + 1) : deep(tip, 0.05);
    for (let layer = 0; layer < (q.fine || !i ? 2 : 1); layer++) for (let j = 0; j < n; j++) {
      if (!q.fine && layer && j % 2) continue;
      q.put(q.petal(0.068, l * (layer ? 1 : 0.94), { n: q.fine ? (i || layer ? 6 : 8) : 4, wide: 0.45, sharp: 0.85, d: 0.13, single: layer > 0 || !q.fine, bend: 0.01 }), (x, y) => mix(layer ? deep(other, 0.02) : mix(heart, tip, 0.35), layer ? other : tip, y / l * 1.3),
        q.T.by(m, q.T.z(TAU * (j + layer * 0.5 + (f.turn || 0)) / n), q.T.at(0, R * 0.86, layer ? -0.006 : 0.002), q.T.x(lerp(1.25, layer ? 0.06 : 0.22, open))));
    }
    q.put(q.dome(R, 0.034, q.fine ? 12 : 8, q.fine ? 3 : 2), (x, y, z) => { const t = hypot(x, y) / R; return t < 0.2 ? 0xa5713f : t < 0.6 ? COCOA : t < 0.9 ? 0x8d5835 : 0xb9773a; }, m);
    q.put(q.dome(q.fine ? 0.092 : 0.13, 0.04, q.fine ? 9 : 6, 1), q.fine ? LEAF[0] : deep(tip, 0.06), q.T.by(m, q.T.x(PI), q.T.at(0, 0, 0.002)));
  }

  // ---------- poppy ----------
  kind('poppy', 'large', 0xff7a55, 0.26, r => ({ heads: around(r, 3, 0.15), leaves: around(r, 6, 1) }), (q, c, p, k) => {
    const lf = growth(k).leaf;
    p.leaves.slice(0, q.fine ? 6 : 4).forEach((f, i) => { if (lf > 0.08) feather(q, [0, 0.01, 0], f.yaw, (0.19 + f.size * 0.05) * lerp(0.4, 1, lf), i); });
    let bloom = null;
    p.heads.forEach((f, i) => {
      const g = growth(k, i * 0.45), last = i === 2, open = last ? 0 : g.open, h = (i === 0 ? 0.55 + f.h * 0.05 : last ? 0.36 + f.h * 0.05 : 0.41 + f.h * 0.05) * g.tall, at = [f.x * g.tall, h, f.z * g.tall];
      if (g.bud < 0.05) return;
      if (open < 0.06) {                                                                          // a poppy's bud hangs its head until it opens
        const over = [at[0] + sin(f.yaw) * 0.045, h - 0.012, at[2] + cos(f.yaw) * 0.045];
        q.stem([f.x * 0.2, 0, f.z * 0.2], at, 0.0095, { sway: f.sway }); q.stem([at[0], h - 0.004, at[2]], over, 0.0078, { hook: 2.6, bits: q.fine ? 3 : 1, low: STEM });
        q.bud(q.T.face(over, f.yaw, -0.95), 0.036 * g.bud, 0.085 * g.bud, c.of(i), last ? max(g.ripe * 0.75, 0) : g.ripe * 0.8);
      } else { q.stem([f.x * 0.2, 0, f.z * 0.2], at, 0.0105, { sway: f.sway }); poppy(q, c, i, open, q.T.face(at, f.yaw, i ? 1.08 : 1.02, i ? 0.88 : 1.08), f); }
      if (!i) bloom = { x: at[0], y: h + 0.03, z: at[2], r: 0.13 };
    });
    return bloom;
  }, poppy);
  function feather(q, p, yaw, l, i) {
    q.leaf(p, yaw, l, l * 0.2, { up: 1.0, droop: 1.0, wide: 0.5, tone: i, rows: 3 });
    for (const [side, at] of q.fine ? [[1, 0.42], [-1, 0.5]] : []) { const t = 1.0 - at * 0.5, y = p[1] + sin(t) * l * at, d = cos(t) * l * at; q.leaf([p[0] + sin(yaw) * d, y, p[2] + cos(yaw) * d], yaw + side * 0.75, l * 0.42, l * 0.13, { up: 0.6, droop: 0.7, tone: i + 1, rows: 3 }); }
  }
  function poppy(q, c, i, open, m, f) {
    const { heart, tip } = c.duo(i), l = 0.142;
    for (let j = 0; j < 4; j++) {
      const inner = j > 1;
      q.put(q.cup(0.235, inner ? l * 0.96 : l, { rows: q.fine ? (i ? 4 : 5) : 3, cols: q.fine ? 4 : 2, out: lerp(0.75, inner ? 1.28 : 1.42, open), turn: lerp(-1.25, inner ? -0.75 : -0.5, open), wide: 0.6, blunt: 0.42, frill: 0.01, twist: j * 1.7 + (f.turn || 0) * 6, d: 0.005 }),
        (x, y, z) => { const t = hypot(x, y, z) / l; return t < 0.32 ? 0x6b4354 : mix(mix(tip, heart, 0.35), t > 0.8 ? pale(tip, 0.16) : tip, t * 1.4); }, q.T.by(m, q.T.z(PI * (j % 2) + (inner ? PI / 2 : 0) + (f.turn || 0) * 1.5), q.T.at(0, 0, inner ? 0.006 : 0)));
    }
    q.put(q.floret(q.fine ? 9 : 5, 0.047, 0.012, 2), (x, y) => (hypot(x, y) > 0.04 ? 0xffd96b : 0x6b4552), q.T.by(m, q.T.at(0, 0, 0.026)));
    q.put(q.dome(0.021, 0.026, q.fine ? 7 : 5, q.fine ? 2 : 1), (x, y, z) => (z > 0.02 ? 0xe4f0a8 : 0x9cc968), q.T.by(m, q.T.at(0, 0, 0.022)));
  }

  // ---------- lavender ----------
  kind('lavender', 'large', 0xb592f2, 0.2, r => ({ spikes: Array.from({ length: 7 }, (_, i) => ({ yaw: i * 2.4 + (r() - 0.5) * 0.6, far: i ? 0.075 + r() * 0.1 : 0.01, h: r(), turn: r() })), leaves: around(r, 7, 1) }), (q, c, p, k) => {
    const lf = growth(k).leaf, n = q.fine ? 7 : 6;
    p.leaves.slice(0, q.fine ? 7 : 4).forEach((f, i) => { if (lf > 0.08) q.leaf([0, 0.01, 0], f.yaw, (0.2 + f.size * 0.07) * lerp(0.4, 1, lf), 0.032, { up: 1.25, droop: 0.5, wide: 0.5, tone: i, rows: 3, low: 0x7fac72, tip: 0xb7d8a0 }); });
    let top = 0;
    p.spikes.slice(0, n).forEach((f, i) => {
      const g = growth(k, i ? 0.1 + i * 0.06 : 0), h = (i ? 0.31 + f.h * 0.1 - f.far * 0.4 : 0.42 + f.h * 0.03) * g.tall, far = f.far * (0.4 + 0.6 * g.tall), at = [sin(f.yaw) * far, h, cos(f.yaw) * far];
      if (g.bud < 0.05) return;
      q.stem([at[0] * 0.2, 0, at[2] * 0.2], at, 0.0072, { bits: 2, sides: 3, low: 0x7fac72, top: 0xa3c88a });
      top = max(top, h + spike(q, c, i, g, q.T.face(at, f.yaw, PI / 2 - far * 1.7), i ? 4 : 5, f.turn));
    });
    return { x: 0, y: top - 0.09, z: 0, r: 0.11 };
  }, null, (q, c) => [0, 1, 2].forEach(i => spike(q, c, i, growth(1), q.T.by(q.T.at([0, -0.022, 0.022][i], [-0.082, -0.07, -0.07][i], [0.012, 0, 0][i]), q.T.z([0, 0.42, -0.42][i]), q.T.x(-PI / 2), q.T.size(i ? 0.62 : 0.76)), i ? 4 : 5, i * 0.3)));
  // Whorls of little flowers one above the other, each smaller, the paint going up from one to the next.
  function spike(q, c, i, g, m, n, turn) {
    const step = 0.037 * lerp(0.55, 1, g.open), a = c.of(i), b = c.of(i + 1), blend = apart(parts(a).h, parts(b).h) < 1.5;
    const dye = (t, x, y, z, R) => { const col = blend ? mix(a, b, t) : t > 0.8 ? b : a; return mix(0x9cc48a, mix(deep(col, 0.075), pale(col, 0.3), hypot(x, y) / R * 0.75 - 0.05), 0.15 + clamp(g.ripe * 1.3 - t * 0.3, 0, 1) * 0.85); };
    const wide = t => lerp(0.034, 0.018, t * t) * lerp(0.5, 1, g.open) * lerp(0.5, 1, g.bud);
    if (!q.fine) {                                                                                // from afar: one lumpy drop
      const h = n * step; q.put(q.drop([[0, -0.012], [wide(0) * 1.1, 0.006], [wide(0.4) * 0.75, h * 0.3], [wide(0.5) * 1.15, h * 0.48], [wide(0.8) * 0.9, h * 0.76], [0, h]], 5), (x, y, z) => dye(clamp(z / h, 0, 1), x, y, 0, 0.03), m);
      return h + 0.02;
    }
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1), R = wide(t);
      q.put(q.drop([[0, -R * 0.55], [R * 0.9, 0], [R * 0.78, R * 0.75], [0, R * 1.5]], 8, 0.42, j > 0), (x, y, z) => dye(t, x, y, z, R), q.T.by(m, q.T.at(0, 0, j * step), q.T.z(j * 0.4 + turn * 2)));
    }
    return n * step + 0.02;
  }
})(window.Hall);
