// Hall.gardenRing — what paint leaves round a plant that is already grown
// (2026-12-25): one small wild flower for every pour, in two colours of the
// pictures of that filling; with time a ring of pebbles, a butterfly that
// stays, a bird house with its bird, petals that drift down. What is counted
// and when is in hall-garden-plan.js, "TENDING". Needs hall-core.js and
// hall-garden-plan.js; used by hall-garden.js.
//
//   const ring = Hall.gardenRing.create({ THREE, reduced, slow });      scene.add(ring.root)
//            slow: true, or a function that says so by now: details are only drawn close by
//   ring.set([Plant], spots)     all plants of the zone; spots: plants.spots(), or nothing yet. Again whenever one of
//                        them changes: only what is new is made anew. A plant no longer in the list loses its ring
//   ring.add(plant)      it has just been given paint, `plant` as it is now: its newest flower opens within a second
//                        (from the thirteenth on the old one in that place goes first), what the count has reached
//                        comes with it, and a few butterflies circle there and leave. Before or after set() with the
//                        same plant, both are right.
//                        The same pour told twice opens once; a plant that set() has not named yet is left to set()
//   ring.lively          true while something is still being made, opens or flies up to it: worth every frame
//   ring.update(dt, { camera, wall })      wall = Date.now()
//   ring.wall            the last one it was told (js/hall-backdrop.js)
//   ring.dispose()
//   Hall.gardenRing.next(tended) → { what: 'stones' | 'butterfly' | 'house' | 'petals', left } | null
//                        what comes next and after how many more pours; null: all of it is there
//
// ROOM. Everything keeps within 0.45 m of a flower's middle, 0.79 of a tree's, 0.88
// of a big tree's, 1.02 of a bush's: less than the way to a path, a pad or the bench
// below a big tree, and never as far as the next ring (measured for all 70 plots; 0.89 m
// is the least between two flowers). In the yards of the village (js/hall-village-plan.js), where places are closer still,
// bushes and trees are smaller (Hall.plants.fit) and so are their rings (YARD, below): 0.70 and 0.59 there. It is looked at, not walked into: nobody's way changes.
//
// THE SAME FOR EVERYBODY from the plant's seed, tended and posies; butterflies,
// birds and petals follow the clock. Only the opening and the visitors after
// add() are this screen's own.
//
// COST. Three draw calls for the whole zone: flowers, pebbles, houses and birds
// are one mesh, wings one, petals one. In the first each plant has a fixed
// piece of the buffers, so one that changes is written alone; how finely it is
// drawn, or whether at all, is only a matter of which triangles are listed. The
// breeze is in the shader; a ring that just stands there costs nothing per frame.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, rng } = H.util, PLAN = H.gardenPlan;
  const { stones: STONES, butterfly: BUTTERFLY, house: HOUSE, petals: PETALS } = PLAN.TENDED, POSIES = PLAN.POSIES;

  // By the size of the plot, in metres from its middle. at: the flowers, head: how wide one is (half), tall: how high;
  // edge, pebble, many: the ring of pebbles; post: where the bird house stands, high: its floor, big: its size;
  // over: from how high petals fall, and wide: how far out, where the plant itself does not say.
  const SIZES = {
    flower: { at: 0.315, head: 0.056, tall: 0.145, edge: 0.402, pebble: 0.036, many: 17, post: 0.325, high: 0.40, big: 1, over: 0.95, wide: 0.30 },
    bush: { at: 0.860, head: 0.072, tall: 0.200, edge: 0.955, pebble: 0.046, many: 32, post: 0.850, high: 0.66, big: 1.4, over: 1.35, wide: 0.75 },
    tree: { at: 0.590, head: 0.072, tall: 0.205, edge: 0.715, pebble: 0.050, many: 23, post: 0.620, high: 0.52, big: 1.4, over: 1.75, wide: 1.0 },
    big: { at: 0.690, head: 0.078, tall: 0.225, edge: 0.805, pebble: 0.052, many: 25, post: 0.700, high: 0.74, big: 1.5, over: 3.2, wide: 2.2 },
  };
  // In a yard: a bush has a flower 1.12 m beside it, a tree 1.04, and the fence is 0.90 away.
  const YARD = {
    bush: { ...SIZES.bush, at: 0.580, head: 0.064, tall: 0.170, edge: 0.645, pebble: 0.040, many: 25, post: 0.560, high: 0.50, big: 1.15, over: 0.95, wide: 0.52 },
    tree: { ...SIZES.tree, at: 0.440, head: 0.064, tall: 0.175, edge: 0.535, pebble: 0.042, many: 20, post: 0.445, high: 0.46, big: 1.1, over: 1.40, wide: 0.80 },
  };
  const sizeOf = q => (q.lot && YARD[q.size]) || SIZES[q.size];
  const FINE = 5, PLAIN = 10;               // m from the camera: every triangle; stems and all but simpler; beyond that dabs of colour
  const MOST = 10000;                       // triangles of flowers, pebbles, houses and birds: where more are close together, details end nearer by
  const WINGED = 11, WINGS = 32;            // m within which butterflies are drawn, and how many at most
  const FALLS = 15, FALLING = 54;           // the same for petals
  const OPENS = 1.0, FADES = 0.35, VISIT = 6.5, GUESTS = 3;      // seconds
  const CAP = 1400;                         // vertices a plant can need at most
  const COATS = [0x74c4ff, 0xffd95e, 0xffa3bd, 0xc6a8f7, 0xfff3e2, 0xffb878], PLUMES = [0x6fb4ea, 0xf7bd5a, 0xf59c8c, 0x8fcfa6];      // as in hall-garden-life.js
  const PEBBLES = [0xfaecd6, 0xf2d8bd, 0xe8c9ae, 0xfbe0d0, 0xe3d2bb, 0xf6e6c4], ROOFS = [0xf48f7c, 0x7fb8dc, 0xf2b44c, 0x86bd74, 0xc39ade];
  const STEM = 0x6faa45, LEAF = 0x93c95a, WOOD = 0xf0c98e, POST = 0xc08a56, DARK = 0x6d4630;

  H.gardenRing = { create, next };

  function next(tended) {
    const t = Math.max(0, Math.floor(Number(tended) || 0));
    for (const what of ['stones', 'butterfly', 'house', 'petals']) if (t < PLAN.TENDED[what]) return { what, left: PLAN.TENDED[what] - t };
    return null;
  }

  // A number 0…1 out of three: the same on every screen.
  function pick(a, b, c) {
    let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 5, 668265263) ^ Math.imul(c + 7, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1540483477); h = Math.imul(h ^ (h >>> 15), 668265263); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // The wing pair of one side with half the body, flat, 1 = its span; it looks toward -z.
  function wing(THREE) {
    const pos = [], col = [], v = (x, z, g, y = 0) => { pos.push(x, y, z); col.push(g, g * 0.97, g * 0.95); };
    const oval = (cx, cz, rx, rz, turn, n = 9) => {
      const rim = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, x = Math.cos(a) * rx, z = Math.sin(a) * rz; return [cx + x * Math.cos(turn) - z * Math.sin(turn), cz + x * Math.sin(turn) + z * Math.cos(turn)]; });
      for (let i = 0; i < n; i++) { const a = rim[i], b = rim[(i + 1) % n]; v(cx, cz, 1); v(...a, 0.70); v(...b, 0.70); }
    };
    oval(0.50, -0.27, 0.49, 0.33, -0.52); oval(0.40, 0.27, 0.36, 0.25, 0.62);
    for (const [x0, z0, x1, z1, x2, z2] of [[0, -0.46, 0.06, -0.10, 0, 0.30], [0.01, -0.42, 0.15, -0.64, 0.04, -0.40]]) { v(x0, z0, 0.34, 0.03); v(x1, z1, 0.34, 0.03); v(x2, z2, 0.34, 0.03); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }
  function petal(THREE) {
    const rim = [[0, -0.5], [0.32, -0.05], [0.30, 0.36], [0, 0.46], [-0.30, 0.36], [-0.32, -0.05]], pos = [0, 0.02, -0.10], col = [1, 1, 1], index = [];
    rim.forEach(([x, y], i) => { const g = y < -0.2 ? 0.85 : 0.96; pos.push(x, y, 0.05 + 0.3 * x * x); col.push(g, g, g); index.push(0, i + 1, (i + 1) % 6 + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); return g;
  }

  function create({ THREE, reduced = false, slow = false }) {
    const root = new THREE.Group(), recs = new Map(), K = new THREE.Color(), hsl = {};
    const isSlow = () => !!(typeof slow === 'function' ? slow() : slow);
    const known = new Set();                             // every plant set() has named, with paint or without
    const waiting = new Map(), tops = new Map();         // rings still to be made, and from how high petals fall: by plant id
    let gone = false, look = 0, stale = true, guests = [];

    // ---------- colours ----------
    // Pictures give dark and dull colours, too. A flower keeps the hue and which of two was the lighter one, and is
    // bright all the same. What has no hue at all is a cream one, darker where the picture was dark.
    function glad(hex, low, high, least) {
      K.set('#' + hex).getHSL(hsl, THREE.SRGBColorSpace); const grey = hsl.s * (1 - Math.abs(2 * hsl.l - 1)) < 0.055;
      return grey ? K.setHSL(0.09, 0.62, lerp(0.74, 0.94, hsl.l), THREE.SRGBColorSpace).getHex() : K.setHSL(hsl.h, clamp(hsl.s * 1.1, least, 0.92), lerp(low, high, hsl.l), THREE.SRGBColorSpace).getHex();
    }
    function tones(text) {
      const [a, b] = /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(text) ? text.split('.') : ['f2a0b4', 'ffd45e'], petals = glad(a, 0.60, 0.86, 0.58); let heart = glad(b, 0.52, 0.80, 0.66);
      const d = K.setHex(petals).getHSL({}, THREE.SRGBColorSpace), e = K.setHex(heart).getHSL({}, THREE.SRGBColorSpace), turn = Math.abs(d.h - e.h), apart = Math.min(turn, 1 - turn) * 3 + Math.abs(d.l - e.l) * 2;
      if (apart < 0.32) heart = K.setHSL(e.h, Math.min(0.95, e.s + 0.1), d.l > 0.70 ? d.l - 0.24 : d.l + 0.22, THREE.SRGBColorSpace).getHex();      // the two of a picture may be nearly the same
      return { petals, heart };
    }

    // ---------- the shapes of one plant's ring ----------
    // Everything is put into plain arrays first. lists: triangles for close by, for further off, for far away.
    // piece: what grows as one, out of the ground at (x, y, z).
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
    function book() {
      const pos = [], nor = [], col = [], sway = [], lists = [[], [], []], pieces = [], at = () => pos.length / 3;
      function v(p, n, color, shade = 1, bend = 0) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); K.setHex(color); col.push(K.r * shade, K.g * shade, K.b * shade); sway.push(bend); return at() - 1; }
      function tri(level, ...i) { for (let l = 0; l <= level; l++) lists[l].push(...i); }      // level: how far off it is still drawn
      const only = (l, ...i) => lists[l].push(...i);
      function piece(name, x, y, z, make) { const from = at(); make(); pieces.push({ name, x, y, z, from, many: at() - from, k: 1, late: 0 }); }
      return { pos, nor, col, sway, lists, pieces, v, tri, only, piece };
    }

    // A wild flower: a bent stem, two leaves, four sorts of heads that look up and a little outward.
    function flower(b, size, q, a, i, text, r) {
      const d = size.at + (r() - 0.5) * size.head * 0.7, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, h = size.tall * (0.78 + 0.46 * r()), R = size.head * (0.86 + 0.26 * r()), sort = Math.floor(r() * 4), { petals, heart } = tones(text);
      const out = a + (r() - 0.5) * 1.5, lean = 0.10 + 0.22 * r(), tx = x + Math.sin(out) * h * lean * 0.45, tz = z + Math.cos(out) * h * lean * 0.45, tip = 0.42 + 0.38 * r();
      b.piece('flower' + i, x, 0, z, () => {
        const thick = size.head * 0.085, ring = [];
        for (let l = 0; l < 3; l++) { const u = l / 2, cx = lerp(x, tx, u * u), cz = lerp(z, tz, u * u); ring.push([0, 1, 2].map(j => { const w = j / 3 * TAU; N.set(Math.sin(w), 0, Math.cos(w)); return b.v(V.set(cx + N.x * thick * (1.25 - 0.45 * u), h * u - 0.01 * (1 - u), cz + N.z * thick * (1.25 - 0.45 * u)), N, STEM, 0.72 + 0.28 * u, u * u * h); })); }
        for (let l = 0; l < 2; l++) for (let j = 0; j < 3; j++) { const k = (j + 1) % 3, [p, s, t, w] = [ring[l][j], ring[l][k], ring[l + 1][k], ring[l + 1][j]]; b.only(0, p, s, t, p, t, w); }
        b.only(1, ring[0][0], ring[0][1], ring[2][2]);
        for (let j = 0; j < 2; j++) {
          const w = out + 0.9 + j * 2.7 + r() * 0.5, y0 = h * (0.10 + 0.14 * j), long = h * (0.42 + 0.16 * r()), wide = long * 0.24, sx = Math.sin(w), sz = Math.cos(w); N.set(-sx * 0.45, 0.89, -sz * 0.45);
          const [p, s, t, u] = [[0, 0, 0], [0.55, 0.40, 1], [0.55, 0.40, -1], [1, 0.52, 0]].map(([f, y, side]) => b.v(V.set(x + sx * long * f + sz * wide * side, y0 + long * y, z + sz * long * f - sx * wide * side), N, LEAF, f ? 0.94 + 0.10 * f : 0.72, (y0 + long * y) * 0.4));
          b.only(0, p, s, t, s, u, t); if (!j) b.only(1, p, s, t, s, u, t);
        }
        // The head's own axes: N out of its middle, X and Y in it.
        N.set(Math.sin(out) * Math.sin(tip), Math.cos(tip), Math.cos(out) * Math.sin(tip)); X.set(Math.cos(out), 0, -Math.sin(out)); Y.crossVectors(N, X);
        const axis = N.clone(), [many, wide, flat, curl] = [[5, 1.04, 0.56, 0.10], [8, 0.66, 0.44, 0.02], [6, 0.88, 0.46, 0.34], [4, 1.26, 0.62, 0.14]][sort], spin = r() * TAU, bend = h;
        const put = (w, f, side, up, color, shade) => { const c = Math.cos(w), s = Math.sin(w); A.copy(X).multiplyScalar(c * f - s * side).addScaledVector(Y, s * f + c * side); V.set(tx, h, tz).addScaledVector(A, R).addScaledVector(axis, R * up); B.copy(axis).addScaledVector(A, 0.30 - curl).normalize(); return b.v(V, B, color, shade, bend); };
        for (let j = 0; j < many; j++) {
          const w = spin + (j + (r() - 0.5) * 0.16) / many * TAU, p = put(w, 0.08, 0, 0, petals, 0.80), l1 = put(w, 0.55, wide * 0.40, 0.05 + curl * 0.45, petals, 0.96), l2 = put(w, 1, wide * flat * 0.62, curl, petals, 1.05), r2 = put(w, 1, -wide * flat * 0.62, curl, petals, 1.05), r1 = put(w, 0.55, -wide * 0.40, 0.05 + curl * 0.45, petals, 0.96);
          b.only(0, p, l1, l2, p, l2, r2, p, r2, r1); b.only(1, p, l1, r2, p, l2, r1); b.only(2, p, l1, r2);
        }
        const top = put(0, 0, 0, 0.24, heart, 1.06), rim = [0, 1, 2, 3, 4].map(j => put(spin + j / 5 * TAU, 0.27, 0, 0.09, heart, 0.86));
        for (let j = 0; j < 5; j++) b.only(0, top, rim[j], rim[(j + 1) % 5]); b.only(1, rim[0], rim[1], rim[2], rim[0], rim[2], rim[4]);
      });
      return { x: tx, y: h + R * 0.24, z: tz, petals };
    }

    // Pebbles side by side, none like the other, a little sunk into the ground.
    function pebbles(b, size, q, r) {
      const start = r() * TAU;
      for (let i = 0; i < size.many; i++) {
        const a = start + (i + (r() - 0.5) * 0.30) / size.many * TAU, d = size.edge + (r() - 0.5) * size.pebble * 0.16, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, along = Math.PI * size.edge / size.many * (0.86 + 0.24 * r()), across = size.pebble * (0.78 + 0.30 * r()), h = size.pebble * (0.72 + 0.42 * r()), color = PEBBLES[Math.floor(r() * PEBBLES.length)], turn = a + (r() - 0.5) * 0.5, c = Math.cos(turn), s = Math.sin(turn);
        b.piece('pebble', x, 0, z, () => {
          const [lo, hi] = [[1, -0.05, 0.10, 0.70], [0.80, 0.68, 0.62, 0.98]].map(([w, y, up, shade], l) => Array.from({ length: 6 }, (_, j) => {
            const t = (j + l * 0.5) / 6 * TAU, u = Math.cos(t), n = Math.sin(t); N.set((u * c + n * s) * (1 - up), up + 0.12, (-u * s + n * c) * (1 - up)).normalize();
            return b.v(V.set(x + (u * along * c + n * across * s) * w, h * y, z + (-u * along * s + n * across * c) * w), N, color, shade);
          })), top = b.v(V.set(x, h, z), N.set(0, 1, 0), color, 1.05);
          for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; b.only(0, lo[j], lo[k], hi[j], lo[k], hi[k], hi[j], hi[j], hi[k], top); b.only(1, lo[j], lo[k], top); } b.only(2, lo[0], lo[2], top, lo[3], lo[5], top);
        });
      }
    }

    // Two eggs and little else. It looks toward -z, its feet at y 0; `sway` says here what turns with the head.
    function bird(b, size, seat, coat) {
      const egg = (cx, cy, cz, rx, ry, rz, turns) => {
        const R = 4, C = 8, rows = [];
        for (let j = 0; j <= R; j++) { const u = j / R * Math.PI, y = Math.cos(u), w = Math.sin(u); rows.push(Array.from({ length: j % R ? C : 1 }, (_, i) => { const t = i / C * TAU, x = Math.sin(t) * w, z = Math.cos(t) * w; N.set(x / rx, y / ry, z / rz).normalize(); return b.v(V.set(cx + x * rx, cy + y * ry, cz + z * rz), N, z < -0.25 && y < 0.35 ? 0xfff3e0 : coat, 0.90 + 0.12 * y, turns); })); }
        const at = (j, i) => rows[j][i % rows[j].length];
        for (const [list, step] of [[0, 1], [1, 2]]) for (let j = 0; j < R; j++) for (let i = 0; i < C; i += step) { if (j) b.only(list, at(j, i), at(j + 1, i), at(j, i + step)); if (j < R - 1) b.only(list, at(j, i + step), at(j + 1, i), at(j + 1, i + step)); }
      };
      const k = 0.62 * size.big, point = (list, color, shade, turns) => { const [p, q, s] = list.map(([x, y, z]) => new THREE.Vector3(x * k, y * k, z * k)); N.crossVectors(A.subVectors(q, p), B.subVectors(s, p)).normalize(); if (N.y < 0) N.negate(); return [p, q, s].map(w => b.v(w, N, color, shade, turns)); };
      b.piece('bird', seat.x, seat.y, seat.z, () => {
        egg(0, 0.072 * k, 0.012 * k, 0.066 * k, 0.062 * k, 0.082 * k, 0); egg(0, 0.146 * k, -0.034 * k, 0.056 * k, 0.052 * k, 0.054 * k, 1);
        b.tri(1, ...point([[-0.026, 0.080, 0.06], [0.026, 0.080, 0.06], [0, 0.108, 0.175]], coat, 0.86, 0));
        for (const s of [-1, 1]) {
          b.only(0, ...point([[s * 0.064, 0.106, -0.022], [s * 0.074, 0.052, 0.012], [s * 0.050, 0.082, 0.100]], coat, 0.80, 0)); b.only(0, ...point([[s * 0.013, 0.142, -0.080], [0, 0.133, -0.080], [0, 0.140, -0.112]], 0xffa63f, 1, 1)); b.only(0, ...point([[s * 0.013, 0.142, -0.080], [0, 0.152, -0.080], [0, 0.140, -0.112]], 0xffab45, 1.05, 1));
          b.only(0, ...point([[s * 0.026, 0.160, -0.081], [s * 0.040, 0.160, -0.074], [s * 0.034, 0.146, -0.081]], 0x3f2c22, 1, 1));
        }
      });
    }

    // Flat faces, each with its own corners. (u, v, t): to its side, up from its floor, out of its front.
    function house(b, size, q, a, seed, coat) {
      const g = size.big, x = q.x + Math.sin(a) * size.post, z = q.z + Math.cos(a) * size.post, y = size.high, w = 0.062 * g, d = 0.056 * g, h = 0.115 * g, ridge = 0.185 * g, face = front(q) + (pick(seed, 1, 21) - 0.5) * 0.9, s = Math.sin(face), c = Math.cos(face), roof = ROOFS[Math.floor(pick(seed, 2, 21) * ROOFS.length)];
      const P = (u, v, t) => new THREE.Vector3(x + u * c + t * s, y + v, z - u * s + t * c);
      const flat = (points, color, shade, level) => { N.crossVectors(A.subVectors(points[1], points[0]), B.subVectors(points[2], points[0])).normalize(); const i = points.map(p => b.v(p, N, color, shade)); for (let j = 2; j < i.length; j++) b.tri(level, i[0], i[j - 1], i[j]); };
      b.piece('house', x, 0, z, () => {
        const e = 0.011 * g, foot = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([u, t]) => [P(u, -y - 0.02, t), P(u, 0.005, t)]);
        for (let i = 0; i < 4; i++) { const [p, p2] = foot[i], [o, o2] = foot[(i + 1) % 4]; flat([p, p2, o2, o], POST, i % 2 ? 0.86 : 1, 2); }
        for (const t of [-1, 1]) { const front = [P(-w, 0, d * t), P(w, 0, d * t), P(w, h, d * t), P(0, ridge, d * t), P(-w, h, d * t)]; flat(t > 0 ? front : front.reverse(), WOOD, t > 0 ? 1 : 0.9, 2); }
        for (const u of [-1, 1]) { const wall = [P(w * u, 0, d), P(w * u, 0, -d), P(w * u, h, -d), P(w * u, h, d)]; flat(u > 0 ? wall : wall.reverse(), WOOD, 0.90, 1); }
        flat([P(-w, 0, -d), P(w, 0, -d), P(w, 0, d), P(-w, 0, d)], WOOD, 0.70, 0);
        // Two boards, a little wider than the walls and with an edge one can see.
        const over = 1.42, thin = 0.017 * g, D = d * 1.40, up = ridge + thin * 0.2, lo = up - (ridge - h) * over;
        for (const u of [-1, 1]) {
          const T = [P(0, up + thin, D), P(0, up + thin, -D), P(w * over * u, lo + thin, -D), P(w * over * u, lo + thin, D)], U = [P(0, up, D), P(0, up, -D), P(w * over * u, lo, -D), P(w * over * u, lo, D)], way = f => (u > 0 ? f : f.reverse());
          flat(way([T[3], T[2], T[1], T[0]]), roof, u > 0 ? 1.04 : 0.96, 2); flat(way([U[0], U[1], U[2], U[3]]), roof, 0.62, 0); flat(way([T[3], U[3], U[2], T[2]]), roof, 0.80, 1);
          flat(way([T[0], U[0], U[3], T[3]]), roof, 0.84, 1); flat(way([T[1], T[2], U[2], U[1]]), roof, 0.84, 1);
        }
        const out = d + 0.0015 * g; N.set(s, 0, c); const m = b.v(P(0, h * 0.62, out), N, DARK, 0.8), edge = Array.from({ length: 8 }, (_, i) => { const t = i / 8 * TAU; return b.v(P(Math.cos(t) * 0.024 * g, h * 0.62 + Math.sin(t) * 0.024 * g, out), N, DARK); });
        for (let i = 0; i < 8; i++) b.only(0, m, edge[i], edge[(i + 1) % 8]); b.only(1, edge[0], edge[2], edge[4], edge[0], edge[4], edge[6]);
        const k = 0.005 * g, py = h * 0.27, far = d + 0.034 * g; flat([P(-k, py, far), P(k, py, far), P(k, py, d), P(-k, py, d)], POST, 1.05, 0); flat([P(-k, py - k, far), P(k, py - k, far), P(k, py, far), P(-k, py, far)], POST, 0.8, 0);
      });
      const top = P(0, ridge + 0.020 * g, 0); bird(b, size, top, coat); return { x: top.x, y: top.y, z: top.z, yaw: face + Math.PI };
    }

    // Which way the house stands from the plant: in a gap between two flowers, beside the plant for those who come from
    // the middle of the garden or, in a yard, from the street (before it, it would hide it), and not where a big tree has
    // its bench or its sign.
    const front = q => (q.lot ? H.village.LOTS[q.lot - 1].yaw : Math.atan2(-q.x, -q.z));
    function side(q, plant, first) {
      const blocks = q.size === 'big' && H.gardenLand && H.gardenLand.grown ? H.gardenLand.grown([{ ...plant, stage: 2, max: 2 }], 0, []).blocks.filter(k => Math.hypot(k.x - q.x, k.z - q.z) > 0.3) : [], home = front(q) + (pick(plant.seed, 3, 21) < 0.5 ? -1 : 1) * (1.5 + 0.7 * pick(plant.seed, 5, 21));
      let best = 0, most = -Infinity;
      for (let i = 0; i < POSIES; i++) { const a = first + (i + 0.5) / POSIES * TAU, near = Math.min(...blocks.map(k => { const u = Math.atan2(k.x - q.x, k.z - q.z) - a; return Math.abs(Math.atan2(Math.sin(u), Math.cos(u))); }), 9), good = Math.cos(a - home) + Math.min(0, near - 1.2) * 4; if (good > most) { most = good; best = a; } }
      return best;
    }

    // All of a ring as plain numbers. The flowers fill up evenly: each next one five places on.
    function shapes(plant, q) {
      const size = sizeOf(q), b = book(), seed = plant.seed, n = Math.min(POSIES, plant.tended, plant.posies.length), first = pick(seed, 0, 20) * TAU, heads = []; let seat = null;
      for (let i = 0; i < n; i++) { const r = rng(Math.floor(pick(seed, i, 22 + Math.floor((plant.tended - 1 - i) / POSIES)) * 2147483646) + 1); heads.push(flower(b, size, q, first + (i * 5 % POSIES + (r() - 0.5) * 0.22) / POSIES * TAU, i, String(plant.posies[i]), r)); }
      if (plant.tended >= STONES) pebbles(b, size, q, rng(Math.floor(pick(seed, 0, 23) * 2147483646) + 1));
      if (plant.tended >= HOUSE) seat = house(b, size, q, side(q, plant, first), seed, PLUMES[Math.floor(pick(seed, 4, 21) * PLUMES.length)]);
      return { b, heads, seat };
    }

    // ---------- the one mesh ----------
    const time = { value: 0 }, breeze = { value: reduced ? 0 : 1 };
    const matt = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    matt.onBeforeCompile = shader => {
      shader.uniforms.time = time; shader.uniforms.breeze = breeze;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float time, breeze;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float gust = 0.65 + 0.35 * sin(time * 0.43 + position.x * 0.21);
          transformed.xz += breeze * gust * sway * vec2(0.16 * sin(time * 1.9 + position.x * 1.3 + position.z * 0.9), 0.10 * sin(time * 1.5 + position.z * 1.7));`);
      // A petal seen from behind is as bright as from the front: the light goes by the corners alone.
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    let mesh = null, room = 0; const spare = [];      // room: for how many plants there is some; spare: free pieces of the buffers
    function widen(many) {
      const old = mesh && mesh.geometry, g = new THREE.BufferGeometry(), had = room; room = Math.ceil(many / 8) * 8;
      for (const [name, Kind, size] of [['position', Float32Array, 3], ['normal', Int8Array, 4], ['color', Uint16Array, 4], ['sway', Float32Array, 1]]) { const a = new Kind(room * CAP * size); if (old) a.set(old.attributes[name].array); g.setAttribute(name, new THREE.BufferAttribute(a, size, size === 4).setUsage(THREE.DynamicDrawUsage)); }
      g.setIndex(list(old ? old.index.count : 6000)); g.setDrawRange(0, 0);
      for (let i = room - 1; i >= had; i--) spare.push(i);
      if (mesh) { mesh.geometry = g; old.dispose(); } else { mesh = new THREE.Mesh(g, matt); mesh.frustumCulled = false; mesh.visible = false; root.add(mesh); }
      stale = true;
    }
    function list(many) { return new THREE.BufferAttribute(new Uint32Array(many), 1).setUsage(THREE.DynamicDrawUsage); }
    const changed = (name, from, many) => { const a = mesh.geometry.attributes[name]; a.addUpdateRange(from * a.itemSize, many * a.itemSize); a.needsUpdate = true;
      if (a.updateRanges.length > 80) { const lo = Math.min(...a.updateRanges.map(r => r.start)), hi = Math.max(...a.updateRanges.map(r => r.start + r.count)); a.clearUpdateRanges(); a.addUpdateRange(lo, hi - lo); }      // nobody has drawn it for a while
    };
    // A piece at its present size; the bird turned and hopping as rec.pose says.
    function lay(rec, p) {
      const { pos, sway } = rec.b, a = mesh.geometry.attributes.position.array, base = rec.slot * CAP, k = Math.max(p.k, 0);
      if (p.name === 'bird') {
        const { yaw, head, hop } = rec.pose, c = Math.cos(yaw), s = Math.sin(yaw), hc = Math.cos(head), hs = Math.sin(head);
        for (let i = p.from; i < p.from + p.many; i++) { const j = i * 3, o = (base + i) * 3, y = pos[j + 1]; let x = pos[j], z = pos[j + 2]; if (sway[i]) { const w = x * hc + z * hs; z = z * hc - x * hs; x = w; } a[o] = p.x + (x * c + z * s) * k; a[o + 1] = p.y + (y + hop) * k; a[o + 2] = p.z + (z * c - x * s) * k; }
      } else for (let i = p.from; i < p.from + p.many; i++) { const j = i * 3, o = (base + i) * 3; a[o] = p.x + (pos[j] - p.x) * k; a[o + 1] = p.y + (pos[j + 1] - p.y) * k; a[o + 2] = p.z + (pos[j + 2] - p.z) * k; }
      changed('position', base + p.from, p.many);
    }
    // All of a ring into its place of the buffers.
    function write(rec) {
      const { b } = rec, many = b.sway.length, base = rec.slot * CAP, at = mesh.geometry.attributes, n = at.normal.array, c = at.color.array, s = at.sway.array;
      if (many > CAP) { console.error('garden ring: too many vertices', many); rec.lists = [[], [], []]; stale = true; return; }
      for (let i = 0; i < many; i++) { const o = (base + i) * 4, j = i * 3; for (let l = 0; l < 3; l++) { n[o + l] = Math.round(clamp(b.nor[j + l], -1, 1) * 127); c[o + l] = Math.round(clamp(b.col[j + l], 0, 1) * 65535); } c[o + 3] = 65535; s[base + i] = b.sway[i]; }
      for (const p of b.pieces) { if (p.name === 'bird') s.fill(0, base + p.from, base + p.from + p.many); lay(rec, p); }
      changed('normal', base, many); changed('color', base, many); changed('sway', base, many); rec.lists = b.lists.map(l => Uint32Array.from(l, i => i + base)); stale = true;
    }

    // ---------- one ring ----------
    const clean = p => ({ id: p.id, plot: p.plot, seed: Number(p.seed) | 0, tended: Math.max(0, Math.floor(Number(p.tended) || 0)), posies: Array.isArray(p.posies) ? p.posies.slice(0, POSIES) : [] });
    const sign = p => p.plot + '|' + p.seed + '|' + p.tended + '|' + p.posies.join();
    const has = one => !!one && one.id != null && one.tended > 0 && !!PLAN.plot(one.plot) && !!SIZES[PLAN.plot(one.plot).size];
    function put(plant) {
      let rec = recs.get(plant.id);
      if (!rec) { if (!spare.length) widen(room + 1 + waiting.size); rec = { id: plant.id, slot: spare.pop(), opens: null, shower: null, level: -1, grown: null, told: 0 }; recs.set(plant.id, rec); }
      rec.q = PLAN.plot(plant.plot); return make(rec, plant);
    }
    function make(rec, plant) {
      const { b, heads, seat } = shapes(plant, rec.q); Object.assign(rec, { plant, sign: sign(plant), b, heads, seat, opens: null }); if (seat) rec.pose = { yaw: seat.yaw, head: 0, hop: 0 }; return rec;
    }
    function drop(rec) { recs.delete(rec.id); spare.push(rec.slot); guests = guests.filter(g => g.rec !== rec); stale = true; }

    function set(plants, spots) {
      if (gone) return; const here = new Set(); known.clear(); for (const p of Array.isArray(plants) ? plants : []) if (p && p.id != null) known.add(p.id);
      for (const s of Array.isArray(spots) ? spots : []) { const p = s && s.plant && (s.bloom || (s.perches || [])[0]); if (p && Number.isFinite(p.y)) tops.set(s.plant.id, Math.max(p.y, 0.5)); }
      for (const one of Array.isArray(plants) ? plants : []) {
        if (!has(one)) continue; const plant = clean(one); here.add(plant.id); const rec = recs.get(plant.id), was = rec ? rec.plant : waiting.get(plant.id);
        // It only ever becomes more: a list that is a moment old takes nothing away again.
        if (was && plant.tended < was.tended) continue; if (!rec) waiting.set(plant.id, plant); else if (rec.sign !== sign(plant)) write(put(plant));
      }
      for (const rec of [...recs.values()]) if (!here.has(rec.id)) drop(rec);
      for (const m of [waiting, tops]) for (const id of [...m.keys()]) if (!here.has(id)) m.delete(id);
    }
    // A zone full of them would be felt in one go: some in each frame.
    function some() { const t = performance.now(); for (const [id, plant] of waiting) { waiting.delete(id); write(put(plant)); if (performance.now() - t > 4) return; } }

    function add(one) {
      if (gone || !has(one) || !known.has(one.id)) return; const plant = clean(one), late = waiting.get(plant.id); if (late) { waiting.delete(plant.id); if (late.tended < plant.tended) write(put(late)); }
      const had = recs.get(plant.id), place = (plant.tended - 1) % POSIES; if (had && (plant.tended < had.plant.tended || plant.tended <= had.told)) return;
      if (reduced) { const rec = put(plant); rec.told = plant.tended; write(rec); return; }
      if (had && had.opens) finish(had);
      // What is there for the first time now. After a sweet it may be two flowers further on (updates/0089_snack_powers.sql).
      const before = had ? had.plant.tended : plant.tended - 1, born = at => before < at && plant.tended >= at, two = plant.tended - before === 2;
      if (had && had.sign !== sign(plant) && had.b.pieces.some(p => p.name === 'flower' + place)) { had.opens = { t: 0, place, born, news: [], next: plant }; had.sign = sign(plant); had.plant = { ...had.plant, tended: plant.tended }; } else open(put(plant), place, born, two);
      const rec = recs.get(plant.id), from = pick(plant.seed, plant.tended, 30) * TAU; guests = guests.filter(g => g.rec !== rec); rec.told = plant.tended;
      for (let i = 0; i < GUESTS; i++) guests.push({ rec, place, t: -0.35 * i, a: from + i * 2.2, i, coat: COATS[Math.floor(pick(plant.seed + i, plant.tended, 31) * COATS.length)] });
      if (born(PETALS)) rec.shower = 0; if (born(BUTTERFLY)) rec.grown = -0.9;
    }
    // Which pieces come up now; everything else simply stands.
    function open(rec, place, born, two = false) {
      const news = rec.b.pieces.filter(p => p.name === 'flower' + place || (two && p.name === 'flower' + (place + POSIES - 1) % POSIES) || (born(STONES) && p.name === 'pebble') || (born(HOUSE) && (p.name === 'house' || p.name === 'bird')));
      news.forEach((p, i) => { p.k = 0; p.late = p.name === 'pebble' ? 0.25 + 0.75 * i / news.length : p.name === 'house' ? 0.35 : p.name === 'bird' ? 1.15 : 0; }); rec.opens = { t: 0, place, news, next: null }; write(rec);
    }
    // At once to where it was going.
    function finish(rec) { const o = rec.opens; rec.opens = null; if (o.next) write(make(rec, o.next)); else for (const p of o.news) if (p.k !== 1) { p.k = 1; lay(rec, p); } }
    const pop = u => (u >= 1 ? 1 : u <= 0 ? 0 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);
    function opening(rec, dt) {
      const o = rec.opens; o.t += dt;
      if (o.next) {      // the old one goes first
        const p = rec.b.pieces.find(k => k.name === 'flower' + o.place), u = o.t / FADES; if (u < 1) { p.k = 1 - smooth(u); lay(rec, p); return; }
        open(make(rec, o.next), o.place, o.born); return;
      }
      let left = false;
      for (const p of o.news) { const u = (o.t - p.late) / (p.name === 'pebble' ? 0.4 : p.name === 'bird' ? 0.5 : OPENS), k = pop(u); if (k !== p.k) { p.k = k; lay(rec, p); } if (u < 1) left = true; }
      if (!left) rec.opens = null;
    }

    // ---------- what is drawn, and how finely ----------
    const eye = { x: 0, z: 0, dx: 0, dz: -1, wide: 1 };
    function see(camera) { const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; eye.x = e[12]; eye.z = e[14]; eye.dx = -e[8] / l; eye.dz = -e[10] / l; eye.wide = Math.atan(1 / Math.max(0.2, camera.projectionMatrix.elements[0])) + 0.45; }
    // Not far outside of the picture: with a little to spare, so that not every turn of the head asks for a new list.
    const inside = (q, far) => { const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); return d <= far && (d < 3.5 || Math.acos(clamp((dx * eye.dx + dz * eye.dz) / d, -1, 1)) < eye.wide); };
    const had = { x: 0, z: 0, dx: 0, dz: 0 }, moved = () => eye.dx * had.dx + eye.dz * had.dz < 0.97 || Math.hypot(eye.x - had.x, eye.z - had.z) > 1;
    function choose() {
      Object.assign(had, { x: eye.x, z: eye.z, dx: eye.dx, dz: eye.dz });
      let any = stale, many = 0;
      const seen = [...recs.values()].map(rec => ({ rec, d: inside(rec.q, 99) ? Math.hypot(rec.q.x - eye.x, rec.q.z - eye.z) : Infinity }));
      for (let near = isSlow() ? 0.6 : 1, tries = 0; tries < 5; tries++, near *= 0.75) {
        many = 0;
        for (const one of seen) {
          const { rec, d } = one, slack = l => (rec.level >= 0 && rec.level <= l ? 0.5 : 0);      // coarser again only a little farther away
          one.level = d === Infinity ? 3 : d < (FINE + slack(0)) * near ? 0 : d < (PLAIN + slack(1)) * near ? 1 : 2; if (one.level < 3) many += rec.lists[one.level].length;
        }
        if (many <= MOST * 3) break;
      }
      for (const { rec, level } of seen) if (level !== rec.level) { rec.level = level; any = true; }
      if (!any || !mesh) return; stale = false; const g = mesh.geometry;
      if (g.index.count < many) { g.dispose(); g.setIndex(list(Math.ceil(many * 1.3))); }      // disposed of first, or the old list would stay on the graphics card
      let n = 0; for (const rec of recs.values()) if (rec.level < 3) { g.index.array.set(rec.lists[rec.level], n); n += rec.lists[rec.level].length; }
      if (n) { g.index.clearUpdateRanges(); g.index.addUpdateRange(0, n); g.index.needsUpdate = true; } g.setDrawRange(0, n); mesh.visible = n > 0;
    }

    // ---------- the bird on its roof ----------
    // It looks about in quick little turns and hops round now and then. Only written while it moves.
    function turned(seed, s, long, by, way) { const u = s / long + pick(seed, 0, by), n = Math.floor(u), f = clamp((u - n) * long / 0.20, 0, 1); return { v: lerp(way(n - 1), way(n), smooth(f)), f }; }
    function perch(rec, s) {
      const p = rec.b.pieces[rec.b.pieces.length - 1], { seed } = rec.plant; if (p.name !== 'bird' || p.k <= 0) return;
      const body = turned(seed, s, 5.7, 40, n => (pick(seed, n, 41) - 0.5) * 2.6), head = turned(seed, s, 1.4, 42, n => (pick(seed, n, 43) < 0.35 ? 0 : (pick(seed, n, 44) - 0.5) * 1.7)).v, yaw = rec.seat.yaw + body.v, hop = 0.026 * Math.sin(Math.PI * body.f), was = rec.pose;
      if (Math.abs(yaw - was.yaw) + Math.abs(head - was.head) + Math.abs(hop - was.hop) > 1e-3) { was.yaw = yaw; was.head = head; was.hop = hop; lay(rec, p); }
    }

    // ---------- butterflies ----------
    const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), FORE = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3();
    let wings = null, petals = null, winged = 0, falling = 0;
    const swarm = (geo, most) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), most); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, K.setHex(0xffffff)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); return m; };
    function shown(m, n) { if (!m || (!n && !m.visible)) return; m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    function flutter({ x, y, z, air }, yaw, beat, size, coat) {
      if (winged >= WINGS || size < 0.02) return; wings = wings || swarm(wing(THREE), WINGS * 2);
      const up = reduced ? 0.80 : lerp(0.90 + 0.40 * Math.sin(beat * 1.7), 0.28 + 0.98 * Math.sin(beat * 24), air), span = 0.092 * size; E.set(lerp(0.05, 0.24, air), yaw, 0); R.setFromEuler(E); P.set(x, y + span * 0.12, z); K.setHex(coat);
      for (let q = 0; q < 2; q++) { const w = q ? -1 : 1; Q.setFromAxisAngle(FORE, w * up).premultiply(R); wings.setMatrixAt(winged * 2 + q, M.compose(P, Q, S.set(w * span, span, span))); wings.setColorAt(winged * 2 + q, K); } winged++;
    }
    // How far the breeze has moved a flower's head: as in the shader. Who sits on it moves along.
    function blown(to, still) {
      if (reduced) return; const t = time.value, g = (0.65 + 0.35 * Math.sin(t * 0.43 + to.x * 0.21)) * to.y * still, x = to.x;
      to.x += g * 0.16 * Math.sin(t * 1.9 + x * 1.3 + to.z * 0.9); to.z += g * 0.10 * Math.sin(t * 1.5 + to.z * 1.7);
    }
    // The one that stays: from flower to flower round the plant, never through it.
    const here = { x: 0, y: 0, z: 0, air: 0 }, soon = { x: 0, y: 0, z: 0, air: 0 };
    const FLIGHT = 2.8;      // seconds from one to the next
    function stroll({ heads, q, plant: { seed } }, s, to) {
      const long = 9 + 4 * pick(seed, 0, 50), k = s / long + pick(seed, 1, 50), n = Math.floor(k), f = to.sat = (k - n) * long, stop = i => heads[Math.floor(pick(seed, i, 51) * heads.length)], a = stop(reduced ? 0 : n), b = stop(n + 1), u = clamp((f - long + FLIGHT) / FLIGHT, 0, 1); to.left = long - f;
      if (u <= 0 || reduced) { to.x = a.x; to.y = a.y; to.z = a.z; to.air = 0; return; }
      const a0 = Math.atan2(a.x - q.x, a.z - q.z), d0 = Math.hypot(a.x - q.x, a.z - q.z), d1 = Math.hypot(b.x - q.x, b.z - q.z); let turn = Math.atan2(b.x - q.x, b.z - q.z) - a0; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); if (Math.abs(turn) < 0.2) turn += turn < 0 ? -TAU : TAU;      // the same one again: once round
      const w = Math.sin(Math.PI * u), t = a0 + turn * smooth(u), d = lerp(d0, d1, u) + w * (0.10 + 0.05 * Math.sin(f * 5));
      to.x = q.x + Math.sin(t) * d; to.z = q.z + Math.cos(t) * d; to.y = lerp(a.y, b.y, u) + w * (0.24 + 0.07 * Math.sin(f * 6.1)); to.air = Math.min(1, w * 5);
    }
    // Those that come to see the new flower: in from a little way off, round it, and away.
    function visit(g, t, to) {
      const h = g.rec.heads[g.place] || { x: g.rec.q.x, y: 0.15, z: g.rec.q.z }, u = clamp(t / VISIT, 0, 1), come = smooth(u / 0.26), go = smooth((u - 0.70) / 0.30), d = 1.6 * (1 - come) + 2.0 * go + 0.15 + 0.05 * Math.sin(t * 2.3 + g.i), a = g.a + t * (1.9 + 0.3 * g.i) * (g.i % 2 ? -1 : 1);
      to.x = h.x + Math.sin(a) * d; to.z = h.z + Math.cos(a) * d; to.y = h.y + 0.13 + 0.09 * g.i + 0.05 * Math.sin(t * 4.7 + g.i * 2) + 0.55 * (1 - come) + 1.3 * go; to.air = 1;
    }
    function flyAll(dt, s) {
      winged = 0;
      for (const g of guests) { g.t += dt; if (g.t < 0 || !inside(g.rec.q, WINGED + 4)) continue; visit(g, g.t, here); visit(g, g.t + 0.06, soon); flutter(here, Math.atan2(here.x - soon.x, here.z - soon.z), g.t + g.i, Math.min(1, g.t / 0.4, (VISIT - g.t) / 0.5), g.coat); }
      if (guests.length) guests = guests.filter(g => g.t < VISIT);
      for (const rec of recs.values()) {
        const { seed, tended } = rec.plant; if (tended < BUTTERFLY || !rec.heads.length) continue; if (rec.grown != null && (rec.grown += dt) >= 1) rec.grown = null; if (!inside(rec.q, WINGED)) continue;
        // It sits as it came, and turns into its way while it takes off.
        const way = t => { stroll(rec, t, soon); const { x, z } = soon; stroll(rec, t + 0.12, soon); return Math.atan2(x - soon.x, z - soon.z); };
        stroll(rec, s, here); let yaw = reduced ? pick(seed, 2, 50) * TAU : way(s - here.sat - 0.2); const up = FLIGHT - here.left;
        if (here.air > 0) { const first = way(s - up + 0.25), short = v => Math.atan2(Math.sin(v), Math.cos(v)); yaw += (short(first - yaw) + short(way(Math.min(s, s + here.left - 0.2)) - first)) * smooth(up / 0.5); }
        blown(here, 1 - here.air); flutter(here, yaw, s % 1000 + pick(seed, 4, 50) * 7, (rec.grown == null ? 1 : Math.max(0, rec.grown)) * clamp((WINGED - Math.hypot(rec.q.x - eye.x, rec.q.z - eye.z)) / 1.5, 0, 1), COATS[Math.floor(pick(seed, 3, 50) * COATS.length)]);
      }
      shown(wings, winged * 2);
    }

    // ---------- petals ----------
    // Time is cut into turns; in about every other one a few come down, in the colours of the flowers below.
    function drift({ q, heads, id, plant: { seed } }, t, i, by) {
      const size = sizeOf(q), small = q.size === 'flower', top = tops.get(id) || size.over, a = pick(seed + i, by, 60) * TAU, d = size.wide * Math.sqrt(pick(seed + i, by, 61)), sink = 0.30 + 0.10 * pick(seed + i, by, 62), fall = (top - 0.02) / sink, all = fall + 1.6; if (t <= 0 || t >= all || falling >= FALLING) return;
      petals = petals || swarm(petal(THREE), FALLING);
      const down = Math.min(t, fall), air = Math.min(1, (fall - down) * 1.5), k = smooth(t / 0.4) * smooth((all - t) / 0.7) * (0.040 + 0.012 * (i % 3)) * (small ? 1 : 1.4), sway = small ? 0.08 : 0.13;
      E.set(lerp(Math.PI / 2, t * (1.0 + 0.2 * i), air), down * 0.7 + i, 0.5 * Math.sin(t * 2.2 + i) * air); K.setHex(heads[(by + i) % heads.length].petals);
      petals.setMatrixAt(falling, M.compose(P.set(q.x + Math.sin(a) * d + sway * Math.sin(down * 1.9 + i), top - sink * down, q.z + Math.cos(a) * d + sway * Math.cos(down * 1.6 + i)), Q.setFromEuler(E), S.setScalar(k))); petals.setColorAt(falling++, K);
    }
    function fallAll(dt, s) {
      falling = 0; if (reduced) return;
      for (const rec of recs.values()) {
        const { seed, tended } = rec.plant; if (tended < PETALS || !rec.heads.length) continue; if (rec.shower != null && (rec.shower += dt) > 20) rec.shower = null; if (!inside(rec.q, FALLS)) continue;
        if (rec.shower != null) { for (let i = 0; i < 9; i++) drift(rec, rec.shower - 0.8 - i * 0.22, i, 1); continue; }
        const long = 17 + 6 * pick(seed, 0, 63), k = s / long + pick(seed, 1, 63), n = Math.floor(k), f = (k - n) * long; if (pick(seed, n, 64) < 0.55) for (let i = 0; i < 4; i++) drift(rec, f - i * 0.8, i, n % 100000);
      }
      shown(petals, falling);
    }

    const ring = {
      root, set, add, wall: 0, get lively() { if (guests.length || waiting.size) return true; for (const r of recs.values()) if (r.opens) return true; return false; },
      update(dt, { camera, wall }) {
        if (gone) return; ring.wall = wall; const s = wall / 1000; if (!reduced) time.value = s % 3600; see(camera); if (waiting.size) some();
        for (const rec of recs.values()) { if (rec.opens) opening(rec, dt); if (rec.seat && !reduced && rec.level === 0) perch(rec, s); }
        if ((look -= dt) <= 0 || stale || moved()) { look = 0.2; choose(); }
        flyAll(dt, s); fallAll(dt, s);
      },
      dispose() {
        if (gone) return; gone = true; for (const m of [recs, known, waiting, tops]) m.clear(); guests = []; for (const m of [wings, petals]) if (m) { m.dispose(); m.geometry.dispose(); m.material.dispose(); }
        if (mesh) mesh.geometry.dispose(); matt.dispose(); root.clear(); root.removeFromParent(); mesh = wings = petals = null;
      },
    };
    root.userData.still = { kind: 'ring', of: ring };                  // it is on photos: js/hall-backdrop.js
    return ring;
  }
})(window.Hall);
