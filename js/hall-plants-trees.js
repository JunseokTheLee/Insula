// Hall.plantKinds — the four big trees of "Our Garden" (2026-12-24): cherry
// (벚꽃나무), zelkova (느티나무), blossom (a tree full of large flowers) and
// rainbow (every cloud of leaves in another colour, one running into the
// next). Needs hall-core.js; the agreement is in hall-garden-plan.js.
//
//   Hall.plantKinds.cherry = { size: 'big', build(ctx) → { height, radius, bloom, perches } }     and so on
//   ctx { THREE, s, k, stage, max, colors, r, fine }: only k (0 … 1) says how far it has grown.
//
// HOW A TREE GROWS. Everything chance decides — where the boughs go, how large
// each cloud of leaves is — is settled first and for the grown tree, whatever
// k is, so that a tree stays itself from one step to the next. k then says
// how much of it is there:
//   0      two seed leaves, the same for all four: what it will be is a surprise
//   1/6    a sapling tied to a stake, the bow in the first colour poured over it
//   1/3    a stem with its first tuft
//   1/2    boughs, a small tuft at the end of each
//   2/3    a full green crown, buds on it
//   5/6    half of it in flower or fruit
//   1      in full bloom
// and anything between, when the site owner sets another number of steps.
//
// THE GROWN TREE. 4 to 4.8 m high, the crown about 2.9 m out. No leaf hangs
// below 1.9 m: people stand and sit in its shade. The crown is a ring of
// clouds with gaps between them and a few more on top; from below, and for the
// camera behind a visitor, there is sky and branch between them.
//
// Everything of a tree goes into ctx.s as one shape. Colours are per vertex.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, rng } = H.util;
  const kinds = H.plantKinds = H.plantKinds || {};
  const PI = Math.PI;

  // ---------- numbers by k ----------
  const span = (k, a, b) => clamp((k - a) / (b - a), 0, 1);
  // A value for each of the seven steps this was drawn in, and straight lines between them.
  const by = (k, list) => { const t = clamp(k, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(t)); return lerp(list[i], list[i + 1], t - i); };
  const FORK = [0.19, 0.6, 1.02, 1.36, 1.58, 1.7, 1.78];         // where the boughs leave the trunk
  const THICK = [0.02, 0.034, 0.068, 0.125, 0.2, 0.262, 0.31];     // the trunk above its roots
  const WIDE = [0.1, 0.16, 0.34, 0.56, 0.8, 0.93, 1];              // how far out the crown has come …
  const HIGH = [0.1, 0.2, 0.34, 0.56, 0.8, 0.93, 1];               // … and up from the fork
  const FULL = FORK[FORK.length - 1];

  // ---------- vectors ----------
  const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
  const mixed = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  // Two directions square to `n` and to each other.
  function beside(n) { const u = unit(cross(Math.abs(n[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0], n)); return [u, cross(n, u)]; }

  // ---------- colours: [r, g, b], linear ----------
  const toLinear = c => (c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const hex = n => [toLinear((n >> 16 & 255) / 255), toLinear((n >> 8 & 255) / 255), toLinear((n & 255) / 255)];
  function hsl([h, s, l]) {
    const a = s * Math.min(l, 1 - l), f = n => { const t = (n + h * 12) % 12; return toLinear(l - a * Math.max(-1, Math.min(t - 3, 9 - t, 1))); };
    return [f(0), f(8), f(4)];
  }
  // Lighter (v > 0) or deeper (v < 0), keeping the hue: a deeper pink is a stronger pink, never a grey one.
  const tone = (c, v) => { const e = v < 0 ? 1 - v * 0.62 : 1 - v * 0.42; return [Math.pow(c[0], e), Math.pow(c[1], e), Math.pow(c[2], e)]; };
  // What was poured, as [h, s, l] fit for petals: muddy and dark ones come out clear and light, but in their own
  // hue. Black, white and grey have none; they become a deeper or paler shade of the tree's own colour.
  function palette(colors, own) {
    const out = [];
    for (const text of Array.isArray(colors) ? colors.slice(-H.MAX_COLORS) : []) {
      if (!/^#[0-9a-f]{6}$/i.test(text)) continue;
      const n = parseInt(text.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low, l = (top + low) / 2;
      if (d < 0.07) { out.push([own[0][0], own[0][1] * 0.8, 0.66 + 0.26 * l]); continue; }
      const h = (top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6, s = d / (1 - Math.abs(2 * l - 1));
      // Greens and cyans at full strength glare beside the others.
      const glare = Math.max(0, 1 - Math.abs(h - 0.4) / 0.2); out.push([h, clamp(0.6 + 0.28 * s, 0, 0.88) * (1 - 0.34 * glare), clamp(0.62 + 0.2 * l, 0.65, 0.79)]);
    }
    return out.length ? out : own.map(c => c.slice());
  }
  // Between two of them, the short way round the circle of hues.
  function between(a, b, t) { let d = b[0] - a[0]; d -= Math.round(d); return [(a[0] + d * t + 1) % 1, lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  // From green into a colour by way of a pale one: straight across they would meet in a brown.
  const turned = (green, c, t) => { const pale = mixed(c, [0.96, 0.9, 0.78], 0.62); return t < 0.4 ? mixed(green, pale, smooth(t / 0.4)) : mixed(pale, c, smooth((t - 0.4) / 0.6)); };

  // ---------- shapes, gathered into one ----------
  function heap() {
    const pos = [], nor = [], col = [], index = [];
    const h = {
      get count() { return pos.length / 3; },
      put(p, n, c) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; },
      tri(a, b, c) { index.push(a, b, c); },
      // Round shading for all that has been put since vertex `v` and corner `i`.
      get mark() { return [pos.length / 3, index.length]; },
      round([v, i]) {
        const at = n => [pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]];
        for (let n = v * 3; n < nor.length; n++) nor[n] = 0;
        for (; i < index.length; i += 3) {
          const a = at(index[i]), n = cross(add(at(index[i + 1]), a, -1), add(at(index[i + 2]), a, -1));
          for (let j = 0; j < 3; j++) for (let x = 0; x < 3; x++) nor[index[i + j] * 3 + x] += n[x];
        }
        for (let n = v; n < nor.length / 3; n++) { const u = unit([nor[n * 3], nor[n * 3 + 1], nor[n * 3 + 2]]); nor[n * 3] = u[0]; nor[n * 3 + 1] = u[1]; nor[n * 3 + 2] = u[2]; }
      },
      pour(THREE, s) {
        const g = new THREE.BufferGeometry(), c = new THREE.Color(); let i = 0;
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
        s.add(g, null, 0, 0, 0, { paint: () => { c.r = col[i++]; c.g = col[i++]; c.b = col[i++]; return c; } });      // asked once for every vertex, in order
      },
    };
    return h;
  }
  // The unit ball as 20 n² triangles of nearly one size, sharing their corners.
  const balls = new Map();
  function ball(n) {
    if (balls.has(n)) return balls.get(n);
    const f = (1 + Math.sqrt(5)) / 2, at = [], index = [], known = new Map();
    const V = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]];
    const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const point = p => { const u = unit(p), key = u.map(c => Math.round(c * 1e4)).join(); if (!known.has(key)) { known.set(key, at.length); at.push(u); } return known.get(key); };
    for (const [a, b, c] of F) {
      const q = (i, j) => point([0, 1, 2].map(x => V[a][x] + (V[b][x] - V[a][x]) * i / n + (V[c][x] - V[a][x]) * j / n));
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { index.push(q(i, j), q(i + 1, j), q(i, j + 1)); if (i + j < n - 1) index.push(q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); }
    }
    const out = { at, index }; balls.set(n, out); return out;
  }
  // The smooth line through four or more points, at t = 0 … 1.
  function along(points, t) {
    const n = points.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, p = j => points[clamp(j, 0, n)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    return [0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u));
  }
  // Wood: a round limb along `points`. thick(t, turn) → radius, paint(t, turn) → colour. Its far end is closed.
  function limb(h, points, thick, paint, sides, rings) {
    const from = h.mark; let u = null, last = null;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, p = along(points, t), d = unit(add(along(points, Math.min(1, t + 0.02)), along(points, Math.max(0, t - 0.02)), -1));
      u = u ? unit(add(u, d, -dot(u, d))) : beside(d)[0]; const v = cross(d, u);
      for (let j = 0; j < sides; j++) { const a = j * TAU / sides, w = thick(t, a); h.put(add(add(p, u, Math.cos(a) * w), v, Math.sin(a) * w), [0, 1, 0], paint(t, a)); }
      if (i) for (let j = 0; j < sides; j++) { const a = from[0] + (i - 1) * sides + j, b = from[0] + (i - 1) * sides + (j + 1) % sides; h.tri(a, b, a + sides); h.tri(b, b + sides, a + sides); }
      last = add(p, d, thick(t, 0) * 0.5);
    }
    const tip = h.put(last, [0, 1, 0], paint(1, 0)), top = from[0] + rings * sides;
    for (let j = 0; j < sides; j++) h.tri(top + j, top + (j + 1) % sides, tip);
    h.round(from);
  }
  // A plump leaf: from `p` along `d`, its upper side toward `up`. Round all over; for those one sees one by one.
  function plump(h, p, d, up, long, wide, colour, vein, { bend = 0.12, rings = 6, sides = 8, tip = 0.62 } = {}) {
    d = unit(d); const side = unit(cross(d, up)), n = cross(side, d), from = h.mark, first = h.put(p, n, colour);
    for (let i = 1; i < rings; i++) {
      const t = i / rings, w = wide / 2 * Math.pow(Math.sin(PI * Math.pow(t, tip)), 0.72), mid = add(add(p, d, long * t), n, (Math.sin(PI * t) * 0.6 - t * t) * bend * long);
      for (let j = 0; j < sides; j++) { const a = j * TAU / sides, c = Math.cos(a), s = Math.sin(a), rib = s > 0.9 ? 1 : 0; h.put(add(add(mid, side, c * w), n, (s * 0.24 - Math.abs(c) * -0.1) * w), n, rib ? vein : tone(colour, s * 0.3 - t * 0.1)); }
      for (let j = 0; j < sides; j++) { const a = h.count - sides + j, b = h.count - sides + (j + 1) % sides; if (i === 1) h.tri(first, a, b); else { h.tri(a - sides, a, b); h.tri(a - sides, b, b - sides); } }
    }
    const end = h.put(add(add(p, d, long), n, -bend * long), n, colour); for (let j = 0; j < sides; j++) h.tri(h.count - 1 - sides + j, end, h.count - 1 - sides + (j + 1) % sides);
    h.round(from);
  }
  // One of the many leaves on a cloud, six faces, arched along the middle. Lit like the cloud (n) it lies on.
  const RIM = [[0, 0, 0], [0.42, 0.26, 0.03], [0.44, 0.62, 0.03], [0, 1, -0.07], [-0.44, 0.62, 0.03], [-0.42, 0.26, 0.03]];
  function leaf(h, p, d, n, long, wide, colour, light) {
    const side = unit(cross(d, n)), up = unit(cross(side, d)), at = (x, y, z) => add(add(add(p, side, x * wide), d, y * long), up, z * long), soft = x => unit(add(add(n, up, 0.6), side, x));
    const m = h.put(at(0, 0.5, 0.14), soft(0), light);
    RIM.forEach(([x, y, z], i) => { h.put(at(x, y, z), soft(x), i === 3 ? light : colour); h.tri(m, m + 1 + i, m + 1 + (i + 1) % 6); });
  }
  // A flower of five round petals facing `n`, `w` from its middle to a petal's edge. deep: how far its middle lies
  // behind the edge.
  function flower(h, p, n, w, turn, petal, heart, { petals = 5, fine = true, deep = 0.3, round = false } = {}) {
    const [u, v] = beside(n), EDGE = round ? [[0, 0.42], [0.27, 0.88], [0.5, 1.04], [0.73, 0.88]] : fine ? [[0, 0.56], [0.3, 1], [0.7, 1]] : [[0, 0.62], [0.5, 1.02]], first = h.put(p, n, heart), many = petals * EDGE.length;
    for (let i = 0; i < petals; i++) for (const [at, far] of EDGE) {
      const a = turn + (i + at) * TAU / petals, c = Math.cos(a), s = Math.sin(a), out = add([u[0] * c, u[1] * c, u[2] * c], v, s);
      h.put(add(add(p, out, w * far), n, w * deep * far), unit(add(n, out, -0.35)), far > 0.8 ? petal : mixed(petal, heart, 0.3));
    }
    for (let i = 0; i < many; i++) h.tri(first, first + 1 + i, first + 1 + (i + 1) % many);
  }
  function bead(h, p, w, colour, n = 1, tall = 1) {
    const b = ball(n), from = h.count;
    for (const d of b.at) h.put([p[0] + d[0] * w, p[1] + d[1] * w * tall, p[2] + d[2] * w], d, tone(colour, d[1] * 0.45));
    for (let i = 0; i < b.index.length; i += 3) h.tri(from + b.index[i], from + b.index[i + 1], from + b.index[i + 2]);
  }

  // ---------- a cloud of leaves ----------
  // Several balls melted into one skin, seen from the middle: how far it reaches in direction d, for a size of 1.
  const FLAT = 0.92, BELLY = 0.88;
  function puff(q) {
    const lobes = [], n = 8, turn = q() * TAU;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.72, a = turn + i * 2.39996 + (q() - 0.5) * 0.5, s = Math.sqrt(Math.max(0, 1 - y * y)), c = 0.57 + q() * 0.07, w = 0.4 + q() * 0.08;
      lobes.push([Math.cos(a) * s * c, y * c, Math.sin(a) * s * c, w * w, c * c]);
    }
    return d => {
      let sum = Math.pow(0.66, 14);
      for (const o of lobes) { const m = d[0] * o[0] + d[1] * o[1] + d[2] * o[2], e = o[3] - (o[4] - m * m); if (e > 0) sum += Math.pow(Math.max(0, m + Math.sqrt(e)), 14); }
      return Math.pow(sum, 1 / 14);
    };
  }
  const surface = (c, d) => { const w = c.reach(d) * c.r; return [c.x + d[0] * w, c.y + d[1] * w * (d[1] < 0 ? FLAT * BELLY : FLAT), c.z + d[2] * w]; };
  // Which way the skin faces there.
  function facing(c, d) { const [u, v] = beside(d), p = surface(c, d), n = unit(cross(add(surface(c, unit(add(d, u, 0.12))), p, -1), add(surface(c, unit(add(d, v, 0.12))), p, -1))); return unit(add(n, d, 0.25)); }
  const inside = (c, p, room = 0.94) => { const x = p[0] - c.x, y = (p[1] - c.y) / (p[1] < c.y ? FLAT * BELLY : FLAT), z = p[2] - c.z, d = Math.hypot(x, y, z); return d < c.r * 0.6 || (d < c.r * 1.12 && d < c.reach([x / d, y / d, z / d]) * c.r * room); };
  function cloud(h, c, n, paint, hidden) {
    const b = ball(n), from = h.mark, lost = b.at.map(d => hidden(surface(c, d), c));      // what lies inside another cloud is left out
    for (const d of b.at) { const w = c.reach(d); h.put(surface(c, d), d, paint(c, d, clamp(0.12 + d[1] * 0.55 + (w - 0.94) * 4.2, -1, 1))); }
    for (let i = 0; i < b.index.length; i += 3) { const [x, y, z] = [b.index[i], b.index[i + 1], b.index[i + 2]]; if (!(lost[x] && lost[y] && lost[z])) h.tri(from[0] + x, from[0] + y, from[0] + z); }
    h.round(from);
  }

  // ---------- the four ----------
  // ring, top: how many clouds stand round and above, how far out (o), how high (y) and how large (r); between: small
  // ones that fill in last. sway: how crooked the trunk; dip: below 0 the boughs go out first and then up, above 0 the
  // other way round. lean: 1 = the clouds on top are made of fewer faces, 2 = all of them are; so many more leaves and flowers can lie on them. own: its colours when nothing (or only grey) was poured.
  const TREES = {
    cherry: { lean: 1, ring: [5, 1.78, 2.98, 1.02], top: [3, 0.78, 3.72, 0.88], between: 3, sway: 0.2, dip: -0.16, bark: 0xa8705c, leaf: 0x93d06a, own: [[0.945, 0.86, 0.8], [0.93, 0.8, 0.74], [0.96, 0.9, 0.86]] },
    zelkova: { lean: 1, ring: [6, 1.86, 2.96, 0.95], top: [3, 0.82, 3.74, 0.86], between: 2, sway: 0.09, dip: 0.2, bark: 0xb08a62, leaf: 0x78c455, own: [[0.13, 0.9, 0.66], [0.07, 0.88, 0.66]] },
    blossom: { lean: 2, ring: [5, 1.74, 2.96, 1.04], top: [3, 0.74, 3.7, 0.92], between: 3, sway: 0.15, dip: 0.02, bark: 0xb47a4e, leaf: 0x86cb5e, own: [[0.11, 0.92, 0.72], [0.82, 0.62, 0.78], [0.96, 0.82, 0.78]] },
    rainbow: { lean: 0, ring: [6, 1.84, 2.98, 0.93], top: [3, 0.78, 3.72, 0.88], between: 2, sway: 0.13, dip: -0.05, bark: 0xbb8a5c, leaf: 0x8ecf66, own: [[0.98, 0.85, 0.74], [0.1, 0.92, 0.7], [0.36, 0.6, 0.68], [0.55, 0.8, 0.72], [0.75, 0.7, 0.78]] },
  };

  function build(key, ctx) {
    const { THREE, s } = ctx, T = TREES[key], k = clamp(Number(ctx.k) || 0, 0, 1), fine = ctx.fine !== false, h = heap();
    // Chance has its say here, the same whatever k and fine are.
    const dice = [0, 0, 0, 0].map(() => rng(Math.floor(ctx.r() * 4294967296))), q = dice[0];
    const turn = q() * TAU, bend = q() * TAU, all = [];
    const place = (a, o, y, r, born, big) => all.push({ a, o: o * (0.95 + q() * 0.1), Y: y + (q() - 0.5) * 0.24, R: r * (0.93 + q() * 0.14), born, big, reach: puff(q), way: (q() - 0.5) * 0.5, i: all.length });
    { const [n, o, y, r] = T.top; for (let i = 0; i < n; i++) place(turn + 0.5 + (i + (q() - 0.5) * 0.3) * TAU / n, o, y + (i ? 0 : 0.12), r, i ? 0.44 + i * 0.03 : 0.24, 1); }
    { const [n, o, y, r] = T.ring; for (let i = 0; i < n; i++) place(turn + (i + (q() - 0.5) * 0.26) * TAU / n, o, y, r, 0.38 + (i * 2 % n) * 0.02, 2); }
    for (let i = 0; i < T.between; i++) place(turn + 1.1 + (i + (q() - 0.5) * 0.4) * TAU / T.between, 1.36, 3.62, 0.56, 0.7 + i * 0.05, 0);

    const fork = by(k, FORK), thick = by(k, THICK), spreadOut = by(k, WIDE), green = hex(T.leaf), sway = T.sway * by(k, [0.05, 0.2, 0.5, 0.8, 1, 1, 1]);
    const stem = [[0, -0.04 - thick * 0.4, 0], [Math.cos(bend) * sway * 0.6, fork * 0.36, Math.sin(bend) * sway * 0.6], [Math.cos(bend) * sway, fork * 0.68, Math.sin(bend) * sway], [Math.cos(bend) * sway * 0.4, fork, Math.sin(bend) * sway * 0.4]], head = stem[3];
    const clouds = all.filter(c => k >= c.born).map(c => {
      const size = lerp(0.36, 1, Math.pow(span(k, c.born, 1), 0.72)), wide = by(k, WIDE) * (c.i ? 1 : span(k, 0.3, 0.6)), high = by(k, HIGH) * (c.i ? 1 : 0.35 + 0.65 * span(k, 0.3, 0.6));
      return Object.assign(c, { x: head[0] * (1 - wide) + Math.cos(c.a) * c.o * wide, y: fork + (c.Y - FULL) * high, z: head[2] * (1 - wide) + Math.sin(c.a) * c.o * wide, r: c.R * size, size });
    });
    // While it is young its one tuft sits right on the stem.
    const poured = palette(ctx.colors, T.own), look = LOOKS[key](poured, green, span(k, 0.6, 0.96), dice[1]);

    // ---- earth, seed leaves, sapling ----
    const young = 1 - span(k, 0.3, 0.62);
    if (young > 0) mound(h, 0.2 + 0.16 * young + k * 0.3, fine);
    if (k < 0.3) seedLeaves(h, along(stem, by(k, [1, 0.42, 0.2, 0.1, 0.1, 0.1, 0.1])), 1 - 0.55 * span(k, 0, 0.3), fine);
    if (k > 0 && k < 0.42) sapling(h, stem, k, green, look, dice[2], fine);
    if (k > 0.08 && k < 0.42) stake(h, k, fork, thick, hsl(poured[0]), turn, fine);

    // ---- trunk and boughs ----
    const bark = hex(T.bark), stalk = hex(0x93bd58), woody = span(k, 0.06, 0.4), wood = mixed(stalk, bark, woody), roots = 4, flare = 0.52 * span(k, 0.35, 1);
    const grow = dice[3](), sides = fine ? 16 : 8;
    limb(h, stem, (t, a) => {
      const low = Math.pow(1 - t, 5), waist = 1 - 0.16 * Math.sin(PI * Math.min(1, t * 1.05)) + 0.14 * Math.pow(t, 5) - 0.62 * smooth(span(t, 0.76, 1)) * span(k, 0.4, 0.6);
      return thick * waist * (1 + low * flare * (0.72 + 0.55 * Math.cos(a * roots + grow * TAU)));
    }, (t, a) => tone(wood, -0.34 * Math.pow(1 - t, 3) - 0.12 * Math.pow(t, 8) + 0.14 * Math.cos(a * 3 + t * 5 + grow * 9) * woody), sides, fine ? 11 : 6);
    const perches = [], arms = [];
    for (const c of clouds) {
      const from = along(stem, clouds.length > 1 ? (c.big === 2 ? 0.78 : 0.86) : 1), to = [c.x, c.y - c.r * 0.3, c.z], mid = mixed(from, to, 0.5), out = [Math.cos(c.a + PI / 2) * c.way, 0, Math.sin(c.a + PI / 2) * c.way], far = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const line = [from, add(mixed(from, to, 0.28), [0, T.dip * far * 0.55, 0]), add(add(mid, out, 0.35 * spreadOut), [0, T.dip * far * 0.7, 0]), to];
      const w0 = thick * (c.big === 2 ? 0.62 : c.big ? 0.54 : 0.26), w1 = w0 * 0.42; c.line = line; c.w = t => lerp(w0, w1, Math.pow(t, 0.8));
      limb(h, line, c.w, t => tone(wood, 0.04 - 0.16 * Math.pow(1 - t, 4) + t * 0.14), fine ? (c.big === 2 ? 7 : 5) : 4, fine ? (c.big === 2 ? 6 : 4) : 3); if (c.big === 2) arms.push(c);
    }

    // ---- the crown ----
    let height = head[1] + thick;
    const hidden = (p, c) => clouds.some(o => o !== c && inside(o, p));
    for (const c of clouds) cloud(h, c, fine ? (c.big > T.lean || (c.big && !T.lean) ? 4 : 3) : (c.big ? 2 : 1), look.cloud, hidden);
    // Spreads `n` things over the crown: one after the other, evenly, on no place that lies inside a cloud.
    const spread = (n, d, low, put) => {
      const area = clouds.reduce((sum, c) => sum + c.r * c.r, 0) || 1; let done = 0;
      for (const c of clouds) {
        const m = Math.max(3, Math.round(n * c.r * c.r / area)), a0 = d() * TAU;
        for (let i = 0; i < m; i++) {
          const y = 1 - (i + 0.5) / m * (1 - low), a = a0 + i * 2.39996 + (d() - 0.5) * 0.4, w = Math.sqrt(Math.max(0, 1 - y * y)), dir = [Math.cos(a) * w, y, Math.sin(a) * w], x = [d(), d(), d()], p = surface(c, dir);
          if (hidden(p, c)) continue; const n = facing(c, dir); done++;
          // Nor where it looks into the middle of the crown: only a bird would see it.
          if (p[0] * n[0] + p[2] * n[2] > -0.12 || n[1] > 0.6) put(c, n, p, x, done);
        }
      }
    };
    const tools = { h, k, fine, clouds, spread, hidden, green, poured, d: dice[2] };
    if (clouds.length) look.dress(tools);

    // ---- what the others ask for ----
    let bloom;
    for (const c of clouds) height = Math.max(height, surface(c, [0, 1, 0])[1]);
    if (arms.length) {
      const c = arms[0], dir = unit([Math.cos(c.a), 0.72, Math.sin(c.a)]), p = surface(c, dir), w = 0.13 + 0.14 * span(k, 0.6, 1);
      if (k > 0.6) look.main(h, add(p, dir, 0.03), dir, w, fine);
      bloom = { x: p[0], y: p[1], z: p[2], r: w };
      // Two on the boughs under the crown, two on top of it.
      for (const o of [arms[1], arms[3]]) if (o) { const t = 0.44, p = along(o.line, t); if (!hidden(p, null)) perches.push({ x: p[0], y: p[1] + o.w(t), z: p[2] }); }
      for (const o of [arms[2], arms[4], arms[0], ...clouds.filter(c => c.big === 1)]) { if (perches.length > 3) break; if (!o) continue; const p = surface(o, [0, 1, 0]); if (!hidden(p, o)) perches.push({ x: p[0], y: p[1], z: p[2] }); }
    } else { const p = clouds.length ? surface(clouds[0], [0, 1, 0]) : [head[0], fork + 0.1, head[2]]; bloom = { x: p[0], y: p[1], z: p[2], r: 0.12 }; height = Math.max(height, p[1]); }
    h.pour(THREE, s);
    const radius = clouds.reduce((far, c) => Math.max(far, Math.hypot(c.x, c.z) + c.r), 0.3);
    return { height, radius, bloom, perches };
  }

  // ---------- the early days ----------
  function mound(h, w, fine) {
    const from = h.mark, n = fine ? 22 : 10, soil = hex(0x8f6444), pale = hex(0xb58560), top = h.put([0, 0.055, 0], [0, 1, 0], pale);
    for (const [o, y, c] of [[0.6, 0.044, pale], [1, -0.012, soil]]) for (let j = 0; j < n; j++) { const a = -j * TAU / n, e = 1 + 0.05 * Math.sin(j * TAU * 3 / n + 1); h.put([Math.cos(a) * w * o * e, y, Math.sin(a) * w * o * e], [0, 1, 0], c); }
    for (let j = 0; j < n; j++) { const a = top + 1 + j, b = top + 1 + (j + 1) % n; h.tri(top, a, b); h.tri(a, a + n, b); h.tri(b, a + n, b + n); }
    h.round(from);
  }
  // The two seed leaves, and the first small tip between them. No colour yet, nothing to guess from.
  function seedLeaves(h, p, size, fine) {
    const o = fine ? {} : { rings: 4, sides: 5 }, c = hex(0x86c653), vein = hex(0xb7e07c);
    for (const d of [-1, 1]) plump(h, p, [d, 0.7, 0.16], [-d * 0.45, 1, 0.5], 0.29 * size, 0.185 * size, c, vein, { bend: 0.16, tip: 0.8, ...o });
    for (const d of [-1, 1]) plump(h, add(p, [0, 0.005, 0]), [d * 0.22, 1, d * 0.2], [0, 0, 1], 0.1 * size, 0.055 * size, hex(0xa6d968), vein, { rings: 4, sides: 5 });
  }
  // Leaves in pairs along the stem, larger toward the middle, and gone when the crown takes over.
  function sapling(h, stem, k, green, look, d, fine) {
    const n = Math.round(by(k, [1, 3, 2, 1, 0, 0, 0])), size = by(k, [0.14, 0.29, 0.24, 0.16, 0.1, 0.1, 0.1]), twig = 0.09 * span(k, 0.2, 0.34), o = fine ? { rings: 5, sides: 6 } : { rings: 4, sides: 4 }, turn = d() * TAU, vein = tone(green, 0.7);
    for (let i = 0; i < n; i++) {
      const t = lerp(0.44, k < 0.24 ? 0.98 : 0.62, (i + 0.5) / n), p = along(stem, t), a = turn + i * 1.9;
      for (const e of [0, PI]) {
        const out = [Math.cos(a + e), 0.42, Math.sin(a + e)], l = size * (1.1 - Math.abs(t - 0.62) * 0.9), end = add(p, out, twig * (1.15 - t * 0.6));
        if (twig > 0.03) limb(h, [p, add(mixed(p, end, 0.5), [0, -0.02, 0]), end], w => 0.017 * (1 - w * 0.4), () => tone(hex(0xa9834f), 0.1), 4, 2);
        const c = mixed(green, look.hint(i), 0.1);
        plump(h, end, out, [-out[0] * 0.6 - out[2] * (i % 2 ? 0.7 : -0.7), 1, -out[2] * 0.6 + out[0] * (i % 2 ? 0.7 : -0.7)], l, l * 0.6, c, vein, o);
      }
    }
    const top = stem[3];
    if (k < 0.24) for (let i = 0; i < 3; i++) { const a = turn + 0.8 + i * TAU / 3; plump(h, top, [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], [-Math.cos(a), 0.6, -Math.sin(a)], size * 0.95, size * 0.56, tone(green, 0.35), vein, o); }
  }
  // A stake to lean on, tied with a bow in the first colour poured.
  function stake(h, k, fork, thick, colour, turn, fine) {
    const near = thick + 0.05, x = Math.cos(turn) * near, z = Math.sin(turn) * near, wood = hex(0xd9a869), y = fork * (k < 0.24 ? 0.3 : 0.62), out = [Math.cos(turn), 0, Math.sin(turn)], side = [-out[2], 0, out[0]], p = add([0, y, 0], out, near + 0.03), o = fine ? { rings: 5, sides: 6 } : { rings: 4, sides: 4 };
    limb(h, [[x * 1.25, -0.03, z * 1.25], [x * 1.1, fork * 0.4, z * 1.1], [x, fork * 0.86, z]], () => 0.017, t => tone(wood, t * 0.2), fine ? 6 : 4, 2);
    for (const d of [-1, 1]) { plump(h, p, [side[0] * d, 0.34, side[2] * d], out, 0.15, 0.115, colour, tone(colour, 0.4), { tip: 1.5, bend: 0, ...o }); plump(h, p, [side[0] * d * 0.5, -1, side[2] * d * 0.5], out, 0.16, 0.05, tone(colour, -0.2), colour, { tip: 1.3, bend: 0, ...o }); }
    bead(h, p, 0.032, tone(colour, -0.15), fine ? 2 : 1);
  }

  // ---------- what makes each its own ----------
  // LOOKS[key](poured [[h, s, l]], green, ripe 0 … 1, dice) → { cloud(c, dir, v) the skin's colour, dress(tools) what lies on
  // it, main(…) the one large flower, hint(i) a colour for the first leaves }
  const GOLD = hex(0xffc93c), CREAM = hex(0xfff4dc);
  // Leaves all over: outward and a little down, like scales with their tips lifted.
  function leaves({ h, spread, fine }, n, long, colour, d, low = -0.35) {
    spread(fine ? n : n * 0.36, d, low, (c, dir, p, x, i) => {
      const [u, v] = beside(dir), a = -PI / 2 + (x[0] - 0.5) * 2.4, flat = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], v, Math.sin(a)), l = long * (0.8 + x[1] * 0.45) * (fine ? 1 : 1.5) * (0.3 + 0.7 * c.size), to = unit(add(flat, dir, 0.42));
      const [body, light] = colour(c, dir, x[2], i); leaf(h, add(add(p, dir, 0.005), to, -l * 0.4), to, dir, l, l * 0.7, body, light);
    });
  }
  const LOOKS = {
    // Pink clouds, each leaning toward another of the colours, sprinkled with small open flowers.
    cherry(poured, green, ripe, d) {
      const pink = [0.945, 0.82, 0.84], base = poured.map(c => { const far = Math.abs(c[0] - pink[0]), near = Math.min(far, 1 - far); return mixed(hsl([c[0], c[1] * 0.92, Math.min(0.82, c[2] + 0.07)]), hsl(pink), 0.32 - 0.26 * span(near, 0.08, 0.25)); }), fresh = poured.map(c => mixed(hsl([c[0], 0.9, 0.9]), CREAM, 0.25)), heart = poured.map(c => tone(hsl(c), -0.55));
      const share = c => clamp(ripe * 2.6 - (c.i * 0.37 % 1) * 1.6, 0, 1), skin = c => base[c.i % base.length];
      return {
        hint: i => base[i % base.length],
        cloud: (c, dir, v) => tone(turned(green, skin(c), share(c)), v),
        dress(t) {
          leaves(t, 18 + 84 * (1 - ripe), 0.34, (c, dir, x) => [tone(green, dir[1] * 0.3 - 0.1), tone(green, 0.45)], d);
          if (ripe > 0.05) t.spread((t.fine ? 205 : 62) * (0.3 + 0.7 * ripe), t.d, -0.42, (c, dir, p, x, i) => {
            if (share(c) < 0.25 && i % 3) return; const n = (c.i + (x[2] < 0.3 ? 1 : 0)) % base.length, w = lerp(0.09, 0.185, ripe) * (0.85 + x[0] * 0.4) * (t.fine ? 1 : 1.45);
            flower(t.h, add(p, dir, 0.012), dir, w, x[1] * TAU, fresh[n], heart[n], { fine: t.fine });
          });
        },
        main: (h, p, n, w, fine) => flower(h, p, n, w, 0.3, fresh[0], heart[0], { fine }),
      };
    },
    // Green above all: broad leaves in three greens, the paint at their tips and in the berries.
    zelkova(poured, green, ripe, d) {
      const greens = [green, hex(0x98d566), hex(0x70bd5a)], tips = poured.map(c => hsl(c)), fruit = poured.map(c => tone(hsl([c[0], Math.min(0.95, c[1] + 0.08), c[2] - 0.05]), 0));
      return {
        hint: i => greens[i % 3],
        cloud: (c, dir, v) => tone(greens[c.i % 3], v * 1.05 - 0.06),
        dress(t) {
          leaves(t, 142 + 30 * ripe, 0.42, (c, dir, x, i) => [tone(greens[(c.i + (x < 0.3 ? 1 : 0)) % 3], 0.05 + dir[1] * 0.35), mixed(tone(greens[1], 0.25), tips[i % tips.length], (i % 4 === 0 ? 0.8 : 0.08) * (0.25 + 0.75 * ripe))], d, -0.6);
          if (ripe > 0.05) t.spread((t.fine ? 17 : 12) * (0.35 + 0.65 * ripe), t.d, -0.7, (c, dir, p, x, i) => {
            const [u, v] = beside(dir), w = lerp(0.045, 0.085, ripe) * (t.fine ? 1 : 1.35), col = fruit[i % fruit.length];
            for (let j = 0; j < (t.fine ? 3 : 1); j++) { const a = x[0] * TAU + j * TAU / 3, o = t.fine ? w * 1.08 : 0; bead(t.h, add(add(add(p, dir, 0.05), u, Math.cos(a) * o), v, Math.sin(a) * o), w * (0.9 + 0.2 * (j % 2)), col, 1); }
          });
        },
        main(h, p, n, w) { const [u, v] = beside(n); for (let j = 0; j < 5; j++) bead(h, add(add(add(p, n, 0.04), u, Math.cos(j * TAU / 5) * w * 0.5), v, Math.sin(j * TAU / 5) * w * 0.5), w * 0.36, fruit[j % fruit.length], 1); },
      };
    },
    // A bouquet: large double flowers, every colour poured, close together on fresh green.
    blossom(poured, green, ripe, d) {
      const outer = poured.map(c => hsl([c[0], c[1], Math.min(0.84, c[2] + 0.03)])), inner = poured.map(c => hsl([c[0], c[1], Math.min(0.9, c[2] + 0.13)])), soft = hex(0xa4dc74);
      const rose = (h, p, n, w, a, i, fine) => { flower(h, p, n, w, a, outer[i], tone(outer[i], -0.5), { fine, deep: 0.16, round: fine }); if (fine) flower(h, add(p, n, w * 0.14), n, w * 0.6, a + 0.63, inner[i], GOLD, { deep: 0.34, petals: 4 }); };
      return {
        hint: i => outer[i % outer.length],
        cloud: (c, dir, v) => tone(c.i % 2 ? green : mixed(green, soft, 0.6), v - 0.05),
        dress(t) {
          leaves(t, 120 - 70 * ripe, 0.38, (c, dir, x) => [tone(x < 0.5 ? green : soft, dir[1] * 0.3), tone(soft, 0.45)], d, -0.5);
          if (ripe > 0.05) t.spread((t.fine ? 138 : 62) * (0.35 + 0.65 * ripe), t.d, -0.45, (c, dir, p, x, i) => rose(t.h, add(p, dir, -0.02), dir, lerp(0.1, 0.28, ripe) * (0.8 + x[0] * 0.42) * (t.fine ? 1 : 1.1), x[1] * TAU, (i * 3 + c.i) % outer.length, t.fine));
        },
        main: (h, p, n, w, fine) => rose(h, p, n, w * 1.15, 0.2, 0, fine),
      };
    },
    // The colours in the order of the rainbow all the way round the crown, melting into each other; from one cloud to
    // the next it is never the same.
    rainbow(poured, green, ripe, d) {
      const list = poured.slice(0, 14).sort((a, b) => a[0] - b[0]);
      // One or two colours alone are no rainbow: their neighbours come along.
      for (let i = 0, n = list.length; list.length < 5; i++) { const c = list[i % n], e = (i % 2 ? -1 : 1) * (0.09 + 0.08 * Math.floor(i / (2 * n))); list.push([(c[0] + e + 1) % 1, c[1], c[2]]); }
      list.sort((a, b) => a[0] - b[0]);
      // Few enough for each to have room, however many were poured.
      const n = list.length, wheel = x => { const t = ((x % 1) + 1) % 1 * n, i = Math.floor(t); return between(list[i % n], list[(i + 1) % n], smooth((t - i) * 1.5 - 0.25)); };
      const at = (c, dir) => wheel((Math.atan2(c.z + dir[2] * c.r * 0.55, c.x + dir[0] * c.r * 0.55) / TAU) + (c.big === 1 ? 0.5 : 0) + dir[1] * 0.04);
      const share = c => clamp(ripe * 2.6 - (c.i * 0.37 % 1) * 1.6, 0, 1);
      const drops = list.map(c => hsl([c[0], c[1] * 0.95, clamp(c[2] - 0.05, 0.6, 0.7)]));
      return {
        hint: i => hsl(list[i % n]),
        cloud: (c, dir, v) => tone(turned(green, hsl(at(c, dir)), share(c)), v),
        dress(t) {
          leaves(t, 84, 0.34, (c, dir, x) => { const a = hsl(at(c, dir)), b = turned(green, a, share(c)); return [tone(b, 0.1 + dir[1] * 0.3), tone(b, 0.5)]; }, d, -0.5);
          if (ripe <= 0.05) return;
          t.spread((t.fine ? 56 : 24) * ripe, t.d, -0.3, (c, dir, p, x) => { const a = at(c, dir); flower(t.h, add(p, dir, 0.03), dir, lerp(0.08, 0.15, ripe) * (0.85 + x[0] * 0.4) * (t.fine ? 1 : 1.4), x[1] * TAU, mixed(hsl([a[0], 0.9, 0.9]), CREAM, 0.6), GOLD, { fine: t.fine }); });
          // Round drops of paint hanging from the outer clouds.
          for (const c of t.clouds) if (c.big === 2) for (const e of [-0.55, 0.45]) {
            const a = c.a + e, dir = unit([Math.cos(a), -1.5, Math.sin(a)]), p = surface(c, dir), w = 0.085 * ripe, y = Math.max(1.9 + w, p[1] - 0.12); if (t.hidden(p, c) || p[1] < y) continue;
            limb(t.h, [[p[0], p[1] + 0.05, p[2]], [p[0], (p[1] + y) / 2, p[2]], [p[0], y, p[2]]], () => 0.008, () => CREAM, 3, 1); bead(t.h, [p[0], y, p[2]], w, drops[(c.i * 2 + (e > 0 ? 1 : 0)) % n], t.fine ? 2 : 1, 1.08);
          }
        },
        main: (h, p, n, w, fine) => flower(h, p, n, w, 0.3, mixed(hsl([list[0][0], 0.9, 0.9]), CREAM, 0.5), GOLD, { fine }),
      };
    },
  };

  for (const key of Object.keys(TREES)) kinds[key] = { size: 'big', build: ctx => build(key, ctx) };
})(window.Hall);
