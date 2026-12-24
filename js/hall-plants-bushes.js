// Hall.plantKinds — bushes and small trees (the garden, 2026-12-24):
//   hydrangea · rose · camellia                    bushes
//   tangerine · apple · lemon · camelliatree       small trees
// What build(ctx) and head(ctx) are given and give back: js/hall-garden-plan.js, "THE FUNCTIONS". Needs hall-core.js.
//
// How they are made. A plant is a heap of soft round "puffs" of foliage, chubby leaves on the outside of that heap, and
// flowers or fruit on its skin; a tree carries each puff on a branch. Everything grows out of k alone (0 … 1): every part
// has a stretch of k in which it appears, so any number of steps gives a sensible plant. All of it is written into ONE
// geometry with a colour per corner; what lies hidden inside a neighbouring puff is not drawn.
//
// ctx.r is asked exactly once. Each part has its own generator made from that number, so a plant keeps its shape from
// step to step (the branch that sprouted on the left stays on the left), and near and far models are the same plant.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, rng, smooth } = H.util;
  const kinds = H.plantKinds = H.plantKinds || {};
  const ramp = (v, a, b) => smooth((v - a) / (b - a));
  const GOLD = 2.39996;                                          // the turn that never lines up

  // ---------- colour ----------
  // Colours are mixed as OKLab [lightness, a, b]: half way between orange and blue is not mud, and "as bright as" means
  // the same for yellow and for violet.
  function toLab(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(typeof hex === 'number' ? hex.toString(16).padStart(6, '0') : String(hex)); if (!m) return null;
    const n = parseInt(m[1], 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), p = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * p - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * p + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * p - 0.808675766 * s];
  }
  // OKLab → linear [r, g, b]; a colour the screen has not got loses a little of its strength until it has.
  function toRgb([L, a, b]) {
    for (let t = 1; ; t -= 0.1) {
      const l = (L + 0.3963377774 * a * t + 0.2158037573 * b * t) ** 3, m = (L - 0.1055613458 * a * t - 0.0638541728 * b * t) ** 3, s = (L - 0.0894841775 * a * t - 1.291485548 * b * t) ** 3;
      const c = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (t < 0.05 || c.every(v => v > -0.004 && v < 1.004)) return c.map(v => clamp(v, 0, 1));
    }
  }
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const tone = (c, dL, more = 1) => [clamp(c[0] + dL, 0, 0.985), c[1] * more, c[2] * more];
  const polar = (L, C, h) => [L, C * Math.cos(h * TAU / 360), C * Math.sin(h * TAU / 360)];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // How light and how strong a petal of each hue looks best: a yellow one is light, a violet one may be deeper,
  // and a green one must be pale, or it is lost among the leaves.
  const BEST = [[0, 0.73, 0.165], [28, 0.69, 0.18], [55, 0.78, 0.155], [88, 0.88, 0.15], [120, 0.945, 0.105], [150, 0.92, 0.09], [195, 0.82, 0.125], [245, 0.73, 0.15], [285, 0.7, 0.16], [325, 0.74, 0.15], [360, 0.73, 0.165]];
  // Paint → petal: the hue stays, what was dark or dull becomes as clear as a flower. own: the kind's natural colour,
  // which stands in for black and gives a touch of itself to all the others.
  function petal(c, own, keep) {
    const C = Math.hypot(c[1], c[2]);
    if (C < 0.03) {                                              // no hue: white stays white, grey turns silvery lilac, black takes the kind's own colour
      if (c[0] > 0.8) return mix([0.965, 0.002, 0.014], own, 0.04);
      return c[0] > 0.45 ? mix([0.87, 0.016, -0.03], own, 0.1) : tone(own, -0.03);
    }
    const h = (Math.atan2(c[2], c[1]) / TAU * 360 + 360) % 360, i = BEST.findIndex(k => k[0] > h), p = BEST[i - 1], q = BEST[i], t = (h - p[0]) / (q[0] - p[0]);
    const L = lerp(p[1], q[1], t), S = lerp(p[2], q[2], t), strong = c[0] > L ? clamp(C / S, 0.4, 1) : clamp(C / S, 0.9, 1.1);     // a pastel may stay a pastel
    const it = polar(clamp(c[0], L - 0.03, Math.max(L + 0.1, 0.9)), S * strong, h), m = mix(it, own, keep), back = Math.min(1.5, S * strong / Math.max(0.01, Math.hypot(m[1], m[2])));
    return [m[0], m[1] * back, m[2] * back];                     // leaning toward the kind's own hue must not make it grey
  }
  // The colours of this plant's flowers, at least three: with one or two of paint their lighter and warmer sisters join in.
  function palette(ctx, own, keep) {
    const list = [];
    for (const hex of (Array.isArray(ctx.colors) ? ctx.colors : []).slice(-14)) { const c = toLab(hex); if (!c) continue; const p = petal(c, own, keep); if (list.every(q => far(p, q) > 0.035)) list.push(p); }
    if (!list.length) list.push(own);
    for (let i = 0, n = list.length; list.length < 3; i++) { const c = list[i % n], s = i < n ? 1 : -1, a = 0.2 * s; list.push([clamp(c[0] + (s > 0 ? 0.055 : -0.03), 0, 0.97), c[1] * Math.cos(a) - c[2] * Math.sin(a), c[1] * Math.sin(a) + c[2] * Math.cos(a)]); }
    return list;
  }
  // The second colour of a flower: the next relative of its first in the palette. Two strangers (blue and orange) would
  // meet in grey, so a colour without a relative gets one of its own.
  function kin(pal, c) {
    let best = null, least = 0.17; for (const p of pal) { const d = far(p, c); if (d > 0.01 && d < least) { least = d; best = p; } }
    return best || [clamp(c[0] + 0.05, 0, 0.97), c[1] * 0.92 + c[2] * 0.39, c[2] * 0.92 - c[1] * 0.39];
  }
  const lab = toLab;
  const YOUNG = [lab(0x73b84f), lab(0x8fd062), lab(0xacdf7c)];   // deep, middle, light: every seedling, whatever it will be
  const BARK = [lab(0x9a6c46), lab(0xb98a5e)], SOIL = [lab(0x8f6444), lab(0xa97c57)], WHITE = lab(0xfffaf0), YOLK = lab(0xffcf4a), CREAM = lab(0xfff0c4);

  // ---------- vectors ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plus = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
  const times = (a, t) => [a[0] * t, a[1] * t, a[2] * t];
  // A place to put a part: its own z is `n` (a flower looks that way, a leaf shows its face), its x as near `along` as can be.
  function frame(at, n, along, size = 1) {
    n = unit(n); let x = plus(along, n, -dot(along, n));
    if (Math.hypot(...x) < 1e-3) { x = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; x = plus(x, n, -dot(x, n)); }
    x = unit(x); return { at, x, y: cross(n, x), z: n, size };
  }
  const turn3 = (F, v) => [0, 1, 2].map(i => F.x[i] * v[0] + F.y[i] * v[1] + F.z[i] * v[2]);
  const place = (F, p) => plus(F.at, turn3(F, p), F.size);
  const spun = (F, t) => { const c = Math.cos(t), s = Math.sin(t); return { ...F, x: plus(times(F.x, c), F.y, s), y: plus(times(F.y, c), F.x, -s) }; };

  // Round balls out of even triangles, 20·f² of them; made once each.
  const balls = new Map();
  function round(f) {
    if (balls.has(f)) return balls.get(f);
    const g = (1 + Math.sqrt(5)) / 2, V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
    const T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const v = [], t = [], seen = new Map(), put = p => { p = unit(p); const key = p.map(k => Math.round(k * 1e4) + 0).join(); if (!seen.has(key)) { seen.set(key, v.length); v.push(p); } return seen.get(key); };
    for (const [a, b, c] of T) {
      const at = (i, j) => put([0, 1, 2].map(q => (V[a][q] * (f - i - j) + V[b][q] * i + V[c][q] * j) / f));
      for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) { t.push([at(i, j), at(i + 1, j), at(i, j + 1)]); if (j < f - i - 1) t.push([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]); }
    }
    const out = { v, t }; balls.set(f, out); return out;
  }

  // ---------- the sheet everything is written on ----------
  function sheet() {
    const P = [], N = [], C = [], T = [];
    const point = (p, n, c) => { P.push(p); N.push(n); C.push(c); return P.length - 1; };
    // A bent sheet of nu × nv fields in F: at(u, v) → [x, y, z] with u, v 0…1; colour(u, v) → linear rgb. back: seen from
    // behind, too. toward/much: how far its light leans to a common direction — soft petals instead of facets. floor: what would
    // go lower comes to rest there.
    function patch(F, nu, nv, at, colour, { back = true, toward = F.z, much = 0.45, floor = -9 } = {}) {
      const p = [], n = [], c = [], t = [], w = nu + 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = place(F, at(i / nu, j / nv)); q[1] = Math.max(floor, q[1]); p.push(q); n.push([0, 0, 0]); c.push(colour(i / nu, j / nv)); }
      const face = (a, b, d) => { const q = cross(plus(p[b], p[a], -1), plus(p[d], p[a], -1)); if (Math.hypot(...q) < 1e-9) return; for (const k of [a, b, d]) n[k] = plus(n[k], q); t.push([a, b, d]); };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; if (i * 2 < nu) { face(a, a + 1, a + w + 1); face(a, a + w + 1, a + w); } else { face(a, a + 1, a + w); face(a + 1, a + w + 1, a + w); } }
      for (const s of back ? [1, -1] : [1]) {                    // a back is lit like the front, not from below: no brown undersides
        const lean = s > 0 ? much : Math.max(much, 0.75), base = P.length; for (let i = 0; i < p.length; i++) point(p[i], unit(plus(times(unit(n[i]), s * (1 - lean)), toward, lean)), c[i]);
        for (const [a, b, d] of t) T.push(s > 0 ? [base + a, base + b, base + d] : [base + a, base + d, base + b]);
      }
    }
    // A ball in F with half axes r, bent by warp(p, d) → p; colour(d, p), d its own direction. hide(world point, its normal):
    // triangles whose three corners are hidden are left out. heart/much: its light leans away from a common centre, so
    // that many puffs look like one crown.
    function ball(F, r, f, colour, { warp, hide, heart, much = 0 } = {}) {
      const { v, t } = round(f), base = P.length, out = [];
      for (const d of v) {
        let p = [d[0] * r[0], d[1] * r[1], d[2] * r[2]]; if (warp) p = warp(p, d);
        const w = place(F, p); let n = unit(turn3(F, [d[0] / r[0], d[1] / r[1], d[2] / r[2]]));
        if (heart) n = unit(plus(times(n, 1 - much), unit(plus(w, heart, -1)), much));
        point(w, n, colour(d, p)); out.push(hide ? hide(w, n) : false);
      }
      for (const [a, b, c] of t) if (!(out[a] && out[b] && out[c])) T.push([base + a, base + b, base + c]);
    }
    // A rod along points, thick r[i] at each. Its ends stay open: they are always inside something.
    function rod(points, r, seg, colour) {
      const base = P.length, n = points.length;
      for (let i = 0; i < n; i++) {
        const t = unit(plus(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)], -1)), x = unit(cross(Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t)), z = cross(t, x);
        for (let j = 0; j < seg; j++) { const a = j / seg * TAU, d = plus(times(x, Math.cos(a)), z, Math.sin(a)); point(plus(points[i], d, r[i]), d, colour(i / (n - 1), j)); }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * seg + j, b = base + i * seg + (j + 1) % seg; T.push([a, b, a + seg], [b, b + seg, a + seg]); }
    }
    return {
      patch, ball, rod,
      write(ctx) {                                               // everything into ctx.s; → { height, radius }
        const { THREE, s } = ctx, geo = new THREE.BufferGeometry(), used = new Int32Array(P.length).fill(-1), p = [], n = [], c = [], index = [], ink = new THREE.Color(); let i = 0, height = 0, radius = 0;
        for (const tri of T) for (const k of tri) { if (used[k] < 0) { used[k] = c.length; p.push(...P[k]); n.push(...N[k]); c.push(C[k]); height = Math.max(height, P[k][1]); radius = Math.max(radius, Math.hypot(P[k][0], P[k][2])); } index.push(used[k]); }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setIndex(index);
        s.add(geo, null, 0, 0, 0, { paint: () => { const q = c[i++]; return ink.setRGB(q[0], q[1], q[2]); } });
        return { height, radius };
      },
    };
  }

  // ---------- parts ----------
  const LEAF = [[0, 0], [0.3, 0.92], [0.7, 0.86], [1, 0]], AWAY = [[0, 0], [0.48, 1], [1, 0]];     // [how far along, how wide there], near and from afar
  // A chubby leaf in F, growing along x, 1 long; greens: [middle, edge]. droop: how far the tip hangs.
  function leaf(o, F, wide, greens, fine, back = true, droop = 0.22) {
    const W = fine ? LEAF : AWAY, n = W.length - 1, a = toRgb(greens[0]), b = toRgb(greens[1]);
    o.patch(F, 2, n, (u, j) => { const q = 1 - u * 2, [v, much] = W[Math.round(j * n)], w = much * wide * 0.5; return [v, q * w, Math.sin(v * 2.4) * 0.16 - v * v * droop + Math.abs(q) * w * 0.38]; }, u => (u === 0.5 ? a : b), { back, much: 0.4, floor: 0.02 });
  }
  // A thick shiny seed leaf, like the two on the doll's head.
  function seedLeaf(o, F, wide, c, vein) {
    const a = toRgb(c), b = toRgb(vein);
    o.ball(F, [0.5, wide * 0.5, 0.085], 3, d => (d[2] > 0.2 && Math.abs(d[1]) < 0.22 && d[0] < 0.7 ? b : a), { warp: ([x, y, z]) => { const t = x + 0.5; return [t, y * (0.62 + 0.5 * Math.sin(Math.min(1, t * 1.05) * 2.5)), z + Math.sin(t * 2.2) * 0.2 - t * t * 0.12 + Math.abs(y) * 0.25]; } });
  }
  // The little star flower of hydrangeas and fruit trees: n round petals flat on F, 1 in radius. few: seen from afar.
  const RIM = [0.4, 0.84, 1, 0.84], STEP = [0, 0.22, 0.5, 0.78];
  function star(o, F, n, c, middle, heart, few) {
    const m = few ? 2 : 4, seg = n * m, tip = toRgb(c), mid = toRgb(middle), rim = few ? [0.74, 1] : RIM, step = few ? [0, 0.5] : STEP, toward = unit(plus(F.z, [0, 0.7, 0]));
    o.patch(F, seg, 1, (u, v) => { const i = Math.round(u * seg) % seg, a = (Math.floor(i / m) + step[i % m]) / n * TAU, r = v ? 0 : rim[i % m]; return [Math.cos(a) * r, Math.sin(a) * r, v ? 0 : i % m ? 0.2 : 0.02]; }, (u, v) => (v ? mid : tip), { back: false, much: 0.72, toward });
    if (heart) { const y = toRgb(heart); o.patch({ ...F, at: place(F, [0, 0, 0.1]) }, 5, 1, (u, v) => { const a = u * TAU; return v ? [0, 0, 0.2] : [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0]; }, () => y, { back: false, much: 0.4, toward }); }
  }
  // Rings of petals round a middle, each { n, turn, from, to, low, high, wide, bend, curl, c, deep, back }: a petal reaches
  // from radius `from` at height `low` out to `to` at `high`; wide: half its width as an angle. nu × nv: fields of one petal.
  function petals(o, F, rings, nu, nv) {
    for (const g of rings) {
      const a = toRgb(g.deep), b = toRgb(g.c);
      for (let i = 0; i < g.n; i++) {
        const Q = spun(F, (i + (g.turn || 0)) / g.n * TAU), toward = unit(plus(plus(times(Q.x, 0.4), F.z), [0, 0.45, 0]));
        o.patch(Q, nu, nv, (u, v) => {                           // narrow at the foot, broad from the middle on, a round end
          const q = 1 - u * 2, w = nv < 2 ? (v ? 0.86 : 0.3) : 0.3 + 0.7 * Math.sin(Math.min(1, v * 1.7) * Math.PI / 2) - 0.16 * Math.max(0, v - 0.6) / 0.4, r = lerp(g.from, g.to, v * (1 - 0.15 * q * q * v)) * (1 + 0.04 * q), s = q * w * g.wide;
          return [r * Math.cos(s), r * Math.sin(s), lerp(g.low, g.high, Math.pow(v, g.bend || 1.4)) + (g.curl || 0) * v * v * v + 0.03 * q];
        }, (u, v) => [0, 1, 2].map(k => lerp(a[k], b[k], v)), { back: g.back !== false, toward, much: 0.5 });
      }
    }
  }
  // A closed bud in F: green below, the flower's colour above. open 0…1.
  function bud(o, F, c, green, f, open) {
    const a = toRgb(c), l = toRgb(tone(c, 0.05)), g = toRgb(green);
    o.ball({ ...F, at: place(F, [0, 0, 0.45]) }, [0.55, 0.55, 0.85], f, d => (d[2] < 0.25 - open * 0.5 ? g : d[2] > 0.7 ? l : a), { warp: ([x, y, z]) => [x * (1 - Math.max(0, z) * 0.35), y * (1 - Math.max(0, z) * 0.35), z] });
  }

  // The garden's three bush flowers, looking along F.z, about 1 in radius. c, c2: two of the plant's own colours; all: seen
  // from every side and close by (worn on a head).
  const FLOWERS = {
    hydrangea(o, F, c, c2, fine, seed, all, buried) {            // a mop head: a ball full of little stars
      const r = rng(seed), deep = toRgb(tone(c, -0.04, 1.03)), sepal = toRgb(YOUNG[0]), n = all ? 30 : fine ? 11 : 7, low = all ? -0.4 : -0.08, size = all ? 0.4 : fine ? 0.52 : 0.72;
      o.ball(F, [0.86, 0.86, 0.74], all ? 3 : fine ? 2 : 1, d => (all && d[2] < -0.6 ? sepal : deep), { hide: all ? null : (p, n) => dot(n, F.z) < -0.5 || (buried && buried(p)) });
      for (let i = 0; i < n; i++) {
        const z = 1 - (i + 0.4) / n * (1 - low), q = Math.sqrt(Math.max(0, 1 - z * z)), a = i * GOLD, at = place(F, [q * Math.cos(a) * 0.9, q * Math.sin(a) * 0.9, z * 0.8]);
        const t = clamp(0.5 + 0.55 * q * Math.cos(a - 1) + (r() - 0.5) * 0.5, 0, 1), k = tone(mix(c, c2, t * 0.8), (r() - 0.35) * 0.09), turn = [r() - 0.5, r() - 0.5, r() - 0.5];
        if (!buried || !buried(at)) star(o, frame(at, plus(at, F.at, -1), turn, F.size * size), 4, k, tone(k, 0.1, 0.6), all ? CREAM : null, !fine);
      }
    },
    rose(o, F, c, c2, fine, seed, all) {                         // cups in cups, the inmost still rolled up
      const deep = tone(mix(c, c2, 0.35), -0.08, 1.12), mid = tone(mix(c, c2, 0.15), -0.01), out = tone(c, 0.045, 0.92), d = toRgb(deep), e = toRgb(mid);
      if (!fine) petals(o, F, [{ n: 5, from: 0.1, to: 0.98, low: -0.1, high: 0.34, wide: 0.75, c: out, deep: mid, back: false }, { n: 3, turn: 0.4, from: 0.2, to: 0.6, low: 0, high: 0.66, wide: 1.1, c: mid, deep }], 2, 1);
      else petals(o, F, [
        { n: 5, from: 0.05, to: 1, low: -0.05, high: 0.42, wide: 0.82, curl: -0.16, bend: 0.9, c: out, deep: mid, back: !!all },
        ...(all ? [{ n: 5, turn: 0.5, from: 0.2, to: 0.84, low: 0, high: 0.58, wide: 0.8, curl: -0.08, bend: 0.9, c: tone(out, 0.01), deep: mid }] : []),
        { n: 4, turn: 0.4, from: 0.26, to: 0.68, low: 0, high: 0.7, wide: 1, bend: 0.8, c: tone(out, -0.01), deep },
        { n: 3, turn: 0.2, from: 0.26, to: 0.42, low: 0.2, high: 0.86, wide: 1.4, bend: 0.8, c: mid, deep },
      ], all ? 4 : 2, all ? 3 : 2);
      o.ball({ ...F, at: place(F, [0, 0, 0.42]) }, [0.22, 0.22, 0.4], all ? 3 : 1, n => (Math.sin(Math.atan2(n[1], n[0]) * 2 + n[2] * 5) > 0.2 ? e : d));
    },
    camellia(o, F, c, c2, fine, seed, all) {                     // broad open petals round a big golden brush
      const deep = tone(mix(c, c2, 0.3), -0.05, 1.08), out = tone(c, 0.02), y = toRgb(tone(YOLK, -0.09, 1.15)), y2 = toRgb(tone(YOLK, 0.06)), back = !!all, n = all ? 14 : fine ? 8 : 5;
      if (!fine) petals(o, F, [{ n: 6, from: 0.05, to: 1, low: 0, high: 0.24, wide: 0.62, c: out, deep, back: false }], 2, 1);
      else petals(o, F, [
        { n: 6, from: 0.08, to: 1, low: 0, high: 0.2, wide: 0.66, bend: 1.6, c: out, deep, back },
        { n: 5, turn: 0.5, from: 0.08, to: 0.74, low: 0.05, high: 0.4, wide: 0.74, bend: 1.5, c: tone(out, 0.035), deep, back },
      ], all ? 4 : 2, all ? 3 : 2);
      const B = { ...F, at: place(F, [0, 0, 0.06]) }, rim = (u, h) => { const i = Math.round(u * n), a = u * TAU, r = h ? 0.27 : 0.2; return [Math.cos(a) * r, Math.sin(a) * r, h ? (i % 2 && fine ? 0.32 : 0.4) : 0]; };
      o.patch(B, n, 1, (u, v) => rim(u, v), (u, v) => (v ? y2 : y), { back: false, much: 0.3 });
      o.patch(B, n, 1, (u, v) => (v ? [0, 0, 0.24] : rim(u, 1)), (u, v) => (v ? y : y2), { back: false, much: 0.5 });
    },
  };
  // What holds a worn flower together behind.
  const calyx = (o, F) => { const g = toRgb(YOUNG[0]); o.ball({ ...F, at: place(F, [0, 0, -0.02]) }, [0.34, 0.34, 0.14], 2, () => g, { hide: (p, n) => dot(n, F.z) > 0.6 }); };

  // ---------- the heap of puffs ----------
  // puffs: [{ i, c: [x, y, z], r: [rx, ry, rz] }]. skin(dir): where a ray from the heart leaves the heap, and how it looks there.
  function heap(puffs, heart) {
    const inside = (p, but) => puffs.some(k => k !== but && ((p[0] - k.c[0]) / k.r[0]) ** 2 + ((p[1] - k.c[1]) / k.r[1]) ** 2 + ((p[2] - k.c[2]) / k.r[2]) ** 2 < 0.9);
    function skin(d) {
      d = unit(d); let best = null, t = 0;
      for (const k of puffs) {
        const a = [0, 1, 2].map(i => (heart[i] - k.c[i]) / k.r[i]), v = [0, 1, 2].map(i => d[i] / k.r[i]), A = dot(v, v), B = dot(a, v), D = B * B - A * (dot(a, a) - 1);
        if (D >= 0) { const s = (-B + Math.sqrt(D)) / A; if (s > t) { t = s; best = k; } }
      }
      if (!best) return null;
      const p = plus(heart, d, t); return { p, n: unit([0, 1, 2].map(i => (p[i] - best.c[i]) / best.r[i] ** 2)), puff: best };
    }
    return { puffs, heart, inside, skin };
  }
  // Draws the puffs: light above, deeper below, softly uneven like a cloud. under: what faces down more than this is left out.
  function foliage(o, h, greens, f, seed, under) {
    const lo = Math.min(...h.puffs.map(k => k.c[1] - k.r[1])), hi = Math.max(...h.puffs.map(k => k.c[1] + k.r[1]));
    for (const k of h.puffs) {
      const q = rng(seed + k.i * 97), a = q() * 9, b = q() * 9, G = greens(k);
      o.ball(frame(k.c, [0, 0, 1], [1, 0, 0]), k.r, f, (d, p) => {
        const t = clamp(0.06 + 0.42 * (k.c[1] + p[1] - lo) / (hi - lo) + 0.22 * (d[1] + 1) + 0.12 * Math.sin(d[0] * 7 + a) * Math.sin(d[2] * 6 + b), 0, 1);
        return toRgb(t < 0.45 ? mix(G[0], G[1], t / 0.45) : mix(G[1], G[2], (t - 0.45) / 0.55));
      }, {
        warp: (p, d) => { const w = 1 + 0.075 * Math.sin(d[0] * 5 + a) * Math.cos(d[1] * 5 + b) + 0.05 * Math.sin(d[2] * 8 + a); return [p[0] * w, p[1] * w * (d[1] < -0.3 ? 0.86 : 1), p[2] * w]; },
        hide: (p, n) => h.inside(p, k) || n[1] < under, heart: h.heart, much: 0.3,
      });
    }
  }
  // n directions spread evenly over the part of a ball between two heights (1 top … -1 bottom), each nudged a little.
  function spread(n, top, low, r, turn) {
    return Array.from({ length: n }, (_, i) => { const y = clamp(lerp(top, low, (i + 0.5) / n) + (r() - 0.5) * 0.08, -1, 1), q = Math.sqrt(1 - y * y), a = turn + i * GOLD + (r() - 0.5) * 0.35; return [q * Math.cos(a), y, q * Math.sin(a)]; });
  }
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Leaves standing out of the heap's skin, every puff its share of n, none where a flower is. low: how far down they reach;
  // under: below this they are drawn from behind, too.
  function dress(o, h, { n, low, size, wide, greens, fine, busy, r, lift, under }) {
    const all = h.puffs.reduce((sum, k) => sum + k.r[0] ** 2, 0);
    for (const puff of h.puffs) {
      const G = greens(puff);
      for (const d of spread(Math.max(3, Math.round(n * puff.r[0] ** 2 / all)), 0.97, low, r, puff.i * 1.7)) {
        const z = 0.85 + r() * 0.35, a = r() * TAU, tilt = r(), g = r(), p = [0, 1, 2].map(i => puff.c[i] + d[i] * puff.r[i]); if (p[1] < 0.03 || h.inside(p, puff) || busy.some(b => gap(b.p, p) < b.r)) continue;
        const m = unit([0, 1, 2].map(i => d[i] / puff.r[i])), side = unit(cross(m, [Math.cos(a), 0.4, Math.sin(a)])), out = unit(plus(plus(side, m, lift + tilt * 0.4), [0, 1, 0], 0.15));
        const c = tone(G[Math.round(clamp(m[1] * 0.8 + 0.7 + (g - 0.5) * 0.9, 0, 1) * 2)], 0.015);
        leaf(o, frame(plus(p, m, 0.012), plus(m, [0, 1, 0], 0.4), out, size * z), wide, [tone(c, 0.035), c], fine, fine && m[1] < under);
      }
    }
  }
  const leaning = (n, d) => { const l = Math.hypot(d[0], d[2]) || 1; return plus(n, [d[0] / l, 0.12, d[2] / l], 0.7 * Math.max(0.1, n[1])); };
  const UPRIGHT = at => frame(at, [0, 0, 1], [1, 0, 0]);
  function mound(o, r, h, fine) {                                // a little heap of earth: these stand on the lawn
    const a = toRgb(SOIL[0]), b = toRgb(SOIL[1]);
    o.ball(UPRIGHT([0, 0, 0]), [r, h, r], fine ? 2 : 1, d => (d[1] > 0.5 ? b : a), { warp: (p, d) => { const w = 1 + 0.07 * Math.sin(d[0] * 6 + d[2] * 4); return [p[0] * w, Math.max(0, p[1]), p[2] * w]; }, hide: p => p[1] < 0.001, heart: [0, -1, 0], much: 0.8 });
  }

  // The start of every bush and of every small tree: two seed leaves on a stem; a tree's stands a little higher and shows
  // a second pair. Nothing here may tell the kinds apart. fade 1 … 0: it makes room for what comes after.
  function seedling(o, q, tree, tint, fade) {
    const r = rng(q ^ 0x51), a = r() * TAU, h = (tree ? 0.25 : 0.15) + r() * 0.03, [deep, mid, light] = YOUNG.map(c => mix(c, [c[0], tint[1], tint[2]], 0.035)), size = tree ? 0.29 : 0.3;
    const top = [Math.cos(a) * 0.02, h, Math.sin(a) * 0.02], stalk = toRgb(deep), tip = toRgb(light);
    o.rod([[0, 0, 0], [top[0] * 0.2, h * 0.5, top[2] * 0.2], top], [0.024, 0.019, 0.018], 6, () => stalk);
    const pair = (at, turn, size, up, wide, c) => { for (const s of [0, 1]) { const b = turn + s * Math.PI, rise = up + r() * 0.12; seedLeaf(o, frame(at, [-Math.cos(b) * up, 1, -Math.sin(b) * up], [Math.cos(b), rise, Math.sin(b)], size * (s ? 0.9 : 1.04)), wide, c, tone(c, 0.05)); } };
    if (fade > 0.05) pair(tree ? [top[0] * 0.5, h * 0.62, top[2] * 0.5] : top, a, size * fade, 0.5, 0.86, mid);
    if (tree) pair(top, a + 1.45, size * 0.72 * lerp(0.8, 1, fade), 0.95, 0.74, light);
    o.ball(frame(plus(top, [0, 0.02, 0]), [0, 1, 0], [1, 0, 0]), [0.022, 0.022, 0.045], 2, () => tip);
  }
  // [deep, middle, light] for one puff: young green turns into the kind's own, with a breath of one of the plant's colours.
  function greensOf(three, pal, k, much) {
    const base = YOUNG.map((c, i) => mix(c, lab(three[i]), ramp(k, 0.1, 0.6))), made = new Map();
    return ({ i }) => { if (!made.has(i)) { const p = pal[i % pal.length]; made.set(i, base.map(c => mix(c, [c[0], p[1], p[2]], much))); } return made.get(i); };
  }
  const xyz = n => ({ x: n[0], y: n[1], z: n[2] });
  const setup = (ctx, own, keep) => { const q = Math.floor(ctx.r() * 4294967296) >>> 0, k = Number.isFinite(ctx.k) ? clamp(ctx.k, 0, 1) : 1, pal = palette(ctx, own, keep); return { q, k, pal, take: i => pal[(i + q % pal.length) % pal.length], o: sheet(), fine: ctx.fine !== false }; };
  // The flower most in view: high up and on the front side.
  const showiest = list => list.reduce((a, b) => (!a || b.p[1] + b.p[2] * 0.5 + b.r > a.p[1] + a.p[2] * 0.5 + a.r ? b : a), null);

  // ---------- bushes ----------
  // spec: flower · own colour, keep: how much of it stays · greens (deep, middle, light) · tall, broad (metres, grown) · n flowers
  // of radius r from `high` to `low`, sitting `sit` out of the skin · leaves (how many), leaf (length), wide
  function bush(spec) {
    return {
      size: 'bush',
      build(ctx) {
        const { q, k, pal, take, o, fine } = setup(ctx, spec.own, spec.keep), r = rng(q ^ 0xb1), g = lerp(0.3, 1, ramp(k, 0.04, 1)), up = lerp(0.72, 1, ramp(k, 0.2, 0.75));
        mound(o, lerp(0.17, 0.23, ramp(k, 0, 0.5)), 0.03, fine);
        const young = 1 - ramp(k, 0.1, 0.3); if (young > 0) seedling(o, q, false, pal[pal.length - 1], young);
        if (k < 0.06) { const m = o.write(ctx); return { ...m, bloom: { x: 0, y: m.height, z: 0, r: 0.1 }, perches: [] }; }
        // the heap: a middle and five round it, the five a little different in every plant
        const T = spec.tall * g * up, B = spec.broad * g, puffs = [{ i: 0, c: [0, T * 0.56, 0], r: [B * 0.66, T * 0.42, B * 0.66] }], turn = r() * TAU;
        for (let i = 1; i < 6; i++) {
          const a = turn + i / 5 * TAU + (r() - 0.5) * 0.3, R = B * 0.46 * (0.88 + r() * 0.24) * lerp(0.75, 1, ramp(k, 0.03 + i * 0.07, 0.43 + i * 0.07)), y = T * (0.3 + r() * 0.12);
          puffs.push({ i, c: [Math.cos(a) * B * 0.5, y, Math.sin(a) * B * 0.5], r: [R, Math.min(R * 0.95, y * 1.02), R] });
        }
        const h = heap(puffs, [0, T * 0.32, 0]), greens = greensOf(spec.greens, pal, k, 0.035);
        foliage(o, h, greens, fine ? 3 : 2, q, -0.55);
        // flowers: buds first, then one after the other opens
        const buds = ramp(k, 0.4, 0.62), bloom = ramp(k, 0.66, 0.99), flowers = [], n = spec.n + (r() > 0.5 ? 1 : 0), fr = rng(q ^ 0xf1);
        spread(n, spec.high, spec.low, fr, turn + 0.4).forEach((d, i) => {
          const z = 0.9 + fr() * 0.2, spin = fr() * TAU, s = h.skin(d); if (!s || buds <= 0) return;
          const late = ((i * 7) % n) / n, open = ramp(bloom, late * 0.5, late * 0.5 + 0.5), c = take(i), R = spec.r * z * lerp(0.42, 1, open);
          const F = frame(plus(s.p, s.n, spec.sit * R), leaning(s.n, d), [Math.cos(spin), 0.2, Math.sin(spin)], R);
          if (open > 0.12) FLOWERS[spec.flower](o, F, c, kin(pal, c), fine, q + i, false, h.inside);
          else if (spec.flower === 'hydrangea') {                // still a green ball of closed little buds
            const G = mix(lab(0xcfe39a), c, 0.38), a = toRgb(G), b = toRgb(tone(G, 0.06)), knob = d => Math.sin(d[0] * 11) * Math.sin(d[1] * 11);
            o.ball({ ...F, size: spec.r * 0.62 * lerp(0.4, 1, buds) }, [0.8, 0.8, 0.6], 3, d => (knob(d) > 0 ? a : b), { warp: (p, d) => times(p, 1 + 0.09 * knob(d)), hide: (p, m) => dot(m, F.z) < -0.4 });
          } else bud(o, { ...F, size: spec.r * 0.72 * lerp(0.4, 1, buds) }, c, greens(s.puff)[1], 2, buds);
          flowers.push({ p: F.at, r: R * lerp(0.8, 1.02, open) });
        });
        dress(o, h, { n: Math.round(spec.leaves * (fine ? 1 : 0.4) * lerp(0.8, 1, g)), size: spec.leaf * lerp(0.95, 1, g) * (fine ? 1 : 1.3), wide: spec.wide, low: -0.12, greens, fine, busy: flowers, r: rng(q ^ 0x1e), lift: lerp(0.75, 0.5, k), under: -2 });
        const m = o.write(ctx), b = showiest(flowers), top = h.skin([0.1, 1, 0.1]), side = h.skin([Math.cos(turn), 0.75, Math.sin(turn)]);
        return { ...m, bloom: b ? { ...xyz(b.p), r: b.r } : { x: 0, y: top.p[1], z: 0, r: 0.15 }, perches: k > 0.3 ? [xyz(plus(top.p, [0, 1, 0], flowers.length ? 0.02 : 0)), xyz(side.p)] : [] };
      },
      // One flower to be worn: the last two colours that were poured.
      head(ctx) {
        const { q, pal, o, fine } = setup(ctx, spec.own, spec.keep), c = pal[toLab((ctx.colors || [])[1]) ? pal.length - 1 : 0], F = frame([0, 0, spec.face], [0, 0, 1], [0, 1, 0], 0.08 / spec.span);
        FLOWERS[spec.flower](o, F, c, kin(pal, c), fine, q, true); if (spec.flower !== 'hydrangea') calyx(o, F);
        return { ...o.write(ctx), radius: 0.08 };
      },
    };
  }
  kinds.hydrangea = bush({ flower: 'hydrangea', own: lab(0x9aa2ee), keep: 0.16, greens: [0x68ad58, 0x8cc964, 0xb8e482], tall: 0.76, broad: 0.62, n: 7, r: 0.215, high: 1, low: 0.12, sit: 0.12, leaves: 28, leaf: 0.27, wide: 0.78, face: -0.01, span: 1.045 });
  kinds.rose = bush({ flower: 'rose', own: lab(0xf2788f), keep: 0.12, greens: [0x5fa35a, 0x80bd64, 0xaed97b], tall: 0.86, broad: 0.56, n: 9, r: 0.155, high: 0.88, low: 0.02, sit: 0.1, leaves: 100, leaf: 0.19, wide: 0.7, face: -0.02, span: 0.98 });
  kinds.camellia = bush({ flower: 'camellia', own: lab(0xf0647c), keep: 0.12, greens: [0x489a5c, 0x64b466, 0x98d279], tall: 0.92, broad: 0.54, n: 10, r: 0.165, high: 0.88, low: -0.02, sit: 0.12, leaves: 150, leaf: 0.18, wide: 0.6, face: -0.02, span: 1 });

  // ---------- small trees ----------
  // Fruit round `at`, about r in radius: [deep, itself, shine] by height, and its own bend.
  const FRUIT = {
    tangerine: { r: [1, 0.88, 1], shade: y => (y > 0.45 && y < 0.92 ? 2 : y < -0.45 ? 0 : 1), warp: (p, d, r) => [p[0], p[1] - Math.max(0, d[1] - 0.8) * r * 0.7, p[2]] },
    apple: { r: [1, 0.95, 1], shade: y => (y > 0.35 && y < 0.9 ? 2 : y < -0.3 ? 0 : 1), warp: (p, d, r) => { const w = 1.04 + d[1] * 0.12; return [p[0] * w, p[1] - Math.max(0, d[1] - 0.8) * r * 0.7 + Math.max(0, -d[1] - 0.8) * r * 0.6, p[2] * w]; } },
    lemon: { r: [0.82, 1.12, 0.82], shade: y => (y < -0.8 ? 0 : y > 0.25 && y < 0.7 ? 2 : 1), warp: (p, d, r) => [p[0], p[1] - Math.max(0, -d[1] - 0.82) * r * 1.9 + Math.max(0, d[1] - 0.85) * r * 0.9, p[2]] },
  };
  function fruit(o, kind, at, r, c, f, hide) {
    const K = FRUIT[kind], C = [toRgb(tone(c, -0.035, 1.06)), toRgb(c), toRgb(tone(c, 0.045, 0.86))];
    o.ball(UPRIGHT(at), times(K.r, r), f, d => C[K.shade(d[1])], { warp: (p, d) => K.warp(p, d, r), hide });
  }
  // spec: own, keep · natural: every how-many-th fruit keeps the kind's own colour · greens · bark · fork: where the branches begin ·
  // thick · heart: height of the crown's middle · puffs [turn, out, height, radius, flat], the first is the top · fruit or flower: n of
  // radius r from `high` to `low` · stem: how far above the fruit its leaf sits · stars: small flowers, in white · leaves, leaf, wide
  function tree(spec) {
    return {
      size: 'tree',
      build(ctx) {
        const { q, k, pal, take, o, fine } = setup(ctx, spec.own, spec.keep), r = rng(q ^ 0x7e), turn = r() * TAU, big = 0.96 + r() * 0.08, bend = (0.05 + r() * 0.06) * 1.2;
        mound(o, lerp(0.17, 0.3, ramp(k, 0, 0.6)), 0.04, fine);
        const young = 1 - ramp(k, 0.06, 0.2); if (young > 0) seedling(o, q, true, pal[pal.length - 1], young);
        if (k < 0.05) { const m = o.write(ctx); return { ...m, bloom: { x: 0, y: m.height, z: 0, r: 0.1 }, perches: [] }; }
        const greens = greensOf(spec.greens, pal, k, 0.035), bark = BARK.map(c => toRgb(mix(mix(c, spec.bark, 0.35), YOUNG[0], 0.75 * (1 - ramp(k, 0.2, 0.5)))));
        // the trunk: a green stem first, then stout and a little bent
        const tall = lerp(0.3, spec.fork, ramp(k, 0, 0.62)), thick = lerp(0.024, spec.thick, ramp(k, 0.04, 0.9)), crown = ramp(k, 0.3, 0.92), top = lerp(tall + 0.34 * ramp(k, 0, 0.25), spec.puffs[0][2] * big, ramp(k, 0.26, 0.85));
        const line = t => [Math.cos(turn) * bend * Math.sin(t * 3), tall * t, Math.sin(turn) * bend * Math.sin(t * 3)], fork = line(1);
        o.rod([[0, -0.02, 0], line(0.09), line(0.4), line(0.72), fork, [fork[0] * 0.5, lerp(tall, top, 0.6), fork[2] * 0.5]], [1.75, 1.18, 0.92, 0.84, 0.86, 0.42].map(v => v * thick), fine ? 7 : 5, (t, j) => bark[(j + Math.round(t * 5)) % 3 ? 0 : 1]);
        // branches, each with its puff
        const puffs = [];
        spec.puffs.forEach(([a, out, y, R, flat], i) => {
          const j = [r(), r(), r()], own = i ? ramp(k, 0.27 + i * 0.03, 0.8 + i * 0.03) : ramp(k, 0.3, 0.9); if (own <= 0.01) return;
          const b = turn + a * TAU + (j[0] - 0.5) * 0.4, d = out * big * lerp(0.62, 1, own), Y = i ? lerp(tall + 0.12, y * big + (j[1] - 0.5) * 0.12, lerp(0.45, 1, own)) : top, S = R * big * (0.94 + j[2] * 0.12) * lerp(0.3, 1, own), c = [Math.cos(b) * d, Y, Math.sin(b) * d];
          puffs.push({ i, c, r: [S, S * flat, S] });
          if (i) o.rod([line(0.9), [c[0] * 0.55 + fork[0] * 0.45, lerp(tall, Y, 0.3), c[2] * 0.55 + fork[2] * 0.45], c], [0.62, 0.5, 0.3].map(v => v * thick), fine ? 5 : 4, (t, n) => bark[n % 3 ? 0 : 1]);
        });
        // leaves up the young stem, gone when there is a crown
        const lone = 1 - ramp(k, 0.3, 0.5);
        if (lone > 0.3 && k > 0.1) {
          const s = rng(q ^ 0x3a);
          for (let i = 0; i < 9; i++) {
            const t = (i + 1) / 9, a = turn + i * GOLD + s() * 0.4, p = t < 0.75 ? line(0.42 + t * 0.77) : [fork[0] * 0.7, lerp(tall, top, (t - 0.75) * 2.4), fork[2] * 0.7], up = 0.35 + t * 0.9, c = tone(greens({ i })[i % 2 ? 2 : 1], 0.01);
            if (p[1] > 0.22) leaf(o, frame(p, [-Math.cos(a) * up, 1, -Math.sin(a) * up], [Math.cos(a), up, Math.sin(a)], lerp(0.3, 0.36, t) * lone * ramp(k, 0.04, 0.24)), 0.62, [tone(c, 0.05), c], fine, true, 0.3);
          }
        }
        if (!puffs.length) { const m = o.write(ctx); return { ...m, bloom: { x: 0, y: m.height * 0.9, z: 0, r: 0.12 }, perches: [] }; }
        const h = heap(puffs, [0, lerp(tall, spec.heart, crown), 0]), busy = [], fr = rng(q ^ 0xf2), blossom = ramp(k, 0.52, 0.72), ripe = ramp(k, 0.76, 0.98);
        foliage(o, h, greens, fine ? 3 : 2, q, fine ? -2 : -0.7);
        const hide = (p, m) => dot(m, unit(plus(p, h.heart, -1))) < -0.3 || h.inside(p);
        const small = (s, size, a) => { const F = frame(plus(s.p, s.n, 0.03), plus(s.n, [0, 1, 0], 0.25), [Math.cos(a), 0, Math.sin(a)], size); star(o, F, 5, spec.white, spec.white, YOLK); busy.push({ p: F.at, r: size * 0.8, small: true }); };
        spread(spec.n, spec.high, spec.low, fr, turn + 0.7).forEach((d, i) => {
          const s = h.skin(d), z = 0.9 + fr() * 0.2, w = fr(), late = ((i * 5) % spec.n) / spec.n; if (!s || blossom <= 0) return;
          if (spec.flower) {                                     // a flowering tree: buds, a few open ones, then all of them
            const open = ramp(ripe * 0.8 + blossom * 0.42, late * 0.75, late * 0.75 + 0.3), R = spec.r * z * lerp(0.45, 1, open), F = frame(plus(s.p, s.n, 0.1 * R), leaning(s.n, d), [Math.cos(w * TAU), 0.2, Math.sin(w * TAU)], R);
            if (open > 0.15) FLOWERS[spec.flower](o, F, take(i), kin(pal, take(i)), fine, q + i); else bud(o, { ...F, size: spec.r * 0.62 * lerp(0.4, 1, blossom) }, take(i), greens(s.puff)[1], fine ? 2 : 1, 0.8);
            busy.push({ p: F.at, r: R * 0.95 }); return;
          }
          const grown = ramp(ripe, late * 0.5, late * 0.5 + 0.5);
          if (grown < 0.08) { if (w > 0.12) small(s, 0.11 * z * lerp(0.4, 1, blossom), w * TAU); return; }
          const R = spec.r * z * lerp(0.5, 1, grown), at = plus(plus(s.p, s.n, R * 0.66), [0, -1, 0], R * 0.3 * (1 - Math.max(0, s.n[1]))), c = (i + q) % spec.natural ? take(i) : spec.own, green = greens(s.puff)[1], a = Math.atan2(s.n[2], s.n[0]) + (w > 0.5 ? 1.3 : -1.3);
          fruit(o, spec.fruit, at, R, mix(lab(0xb4d36a), c, ramp(grown, 0.1, 0.7)), fine ? 3 : 2, hide);
          if (spec.twig && fine) o.rod([plus(at, [0, 1, 0], R * 0.7), plus(at, [w * 0.02, 1, 0.02], R * 1.35)], [R * 0.1, R * 0.12], 4, () => bark[1]);
          leaf(o, frame(plus(at, [0, 1, 0], R * spec.stem), [0, 1, 0], [Math.cos(a), 0.7, Math.sin(a)], R * 1.3), 0.6, [tone(green, 0.07), tone(green, 0.03)], false, true, 0.5);
          busy.push({ p: at, r: R * 1.05 });
        });
        // small flowers between the leaves: many before the fruit, a few with it
        const most = Math.round(spec.stars * (fine ? 1 : 0.4)), now = Math.round(most * blossom * lerp(1, 0.4, ripe));
        spread(most, 0.95, -0.1, fr, turn + 2).forEach((d, i) => { const w = fr(), s = i < now ? h.skin(d) : null; if (s && busy.every(b => gap(b.p, s.p) > b.r + 0.07)) small(s, 0.095, w * TAU); });
        dress(o, h, { n: Math.round(spec.leaves * (fine ? 1 : 0.28) * lerp(0.7, 1, crown)), size: spec.leaf * (fine ? 1 : 1.3), wide: spec.wide, low: -0.55, greens, fine, busy, r: rng(q ^ 0x1f), lift: 0.55, under: -0.4 });
        if (spec.fallen && ripe > 0.3) {                         // camellias drop whole flowers: a few lie below
          const s = rng(q ^ 0xfa); for (let i = 0; i < (fine ? 3 : 2); i++) { const a = s() * TAU, d = 0.42 + s() * 0.28; FLOWERS[spec.flower](o, frame([Math.cos(a) * d, 0.02, Math.sin(a) * d], [s() - 0.5, 2, s() - 0.5], [1, 0, 0], spec.r * 0.72 * ramp(ripe, 0.3, 0.9)), take(i * 2), kin(pal, take(i * 2)), false, 0); }
        }
        const m = o.write(ctx), b = showiest(busy.filter(v => !v.small)) || showiest(busy), perches = [];
        if (k > 0.4) for (const d of [[0.12, 1, 0.1], [Math.cos(turn + 1), 0.7, Math.sin(turn + 1)], [Math.cos(turn + 3.4), 0.6, Math.sin(turn + 3.4)]]) { const s = h.skin(d); if (s) perches.push(xyz(plus(s.p, [0, 1, 0], -0.01))); }
        return { ...m, bloom: b ? { ...xyz(b.p), r: Math.max(0.08, b.r) } : { x: 0, y: m.height * 0.9, z: 0, r: 0.15 }, perches };
      },
    };
  }
  kinds.tangerine = tree({                                       // broad, round and low, full of big round fruit: Jeju
    own: lab(0xff9b2f), keep: 0.16, natural: 2, bark: lab(0xb5835a), greens: [0x58a856, 0x7ac261, 0xaadb77], fork: 0.95, thick: 0.085, heart: 1.4,
    puffs: [[0, 0.03, 1.72, 0.52, 0.86], [0, 0.5, 1.42, 0.46, 0.86], [0.2, 0.52, 1.36, 0.45, 0.86], [0.4, 0.5, 1.45, 0.47, 0.86], [0.6, 0.52, 1.35, 0.45, 0.86], [0.8, 0.5, 1.42, 0.46, 0.86]],
    fruit: 'tangerine', n: 10, r: 0.155, high: 0.8, low: -0.32, stem: 0.8, white: WHITE, stars: 12, leaves: 185, leaf: 0.25, wide: 0.62,
  });
  kinds.apple = tree({                                           // a forked trunk with clouds at different heights
    own: lab(0xf25f55), keep: 0.12, natural: 3, bark: lab(0xa67c5c), greens: [0x6bae58, 0x92cb67, 0xc0e687], fork: 0.9, thick: 0.09, heart: 1.5,
    puffs: [[0.05, 0.12, 1.87, 0.42, 0.88], [0, 0.6, 1.52, 0.42, 0.84], [0.36, 0.58, 1.36, 0.4, 0.84], [0.66, 0.56, 1.62, 0.42, 0.84], [0.85, 0.3, 1.45, 0.34, 0.84]],
    fruit: 'apple', twig: true, n: 10, r: 0.12, high: 0.75, low: -0.42, stem: 0.62, white: lab(0xffeaf0), stars: 12, leaves: 100, leaf: 0.24, wide: 0.72,
  });
  kinds.lemon = tree({                                           // upright, egg-shaped, long fruit hanging
    own: lab(0xffdc3c), keep: 0.16, natural: 3, bark: lab(0xb5835a), greens: [0x62b064, 0x89cb74, 0xbce890], fork: 0.88, thick: 0.075, heart: 1.5,
    puffs: [[0, 0.03, 1.9, 0.33, 1.05], [0, 0.34, 1.36, 0.4, 0.9], [0.25, 0.34, 1.42, 0.4, 0.9], [0.5, 0.34, 1.34, 0.4, 0.9], [0.75, 0.34, 1.42, 0.4, 0.9], [0.4, 0.08, 1.66, 0.46, 0.9]],
    fruit: 'lemon', n: 10, r: 0.13, high: 0.78, low: -0.5, stem: 1, white: WHITE, stars: 10, leaves: 195, leaf: 0.23, wide: 0.52,
  });
  kinds.camelliatree = tree({                                    // a deep green dome, large open flowers, some already on the ground
    own: lab(0xee5a75), keep: 0.12, bark: lab(0xb39a83), greens: [0x43955b, 0x5eae64, 0x92ce77], fork: 0.92, thick: 0.08, heart: 1.42,
    puffs: [[0, 0.02, 1.77, 0.5, 0.92], [0, 0.42, 1.36, 0.44, 0.92], [0.25, 0.42, 1.3, 0.44, 0.92], [0.5, 0.42, 1.38, 0.44, 0.92], [0.75, 0.42, 1.31, 0.44, 0.92]],
    flower: 'camellia', n: 13, r: 0.185, high: 0.95, low: -0.42, fallen: true, white: WHITE, stars: 0, leaves: 205, leaf: 0.23, wide: 0.6,
  });
})(window.Hall);
