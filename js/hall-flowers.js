// Hall.flowers — the flowers visitors have left under the artworks of the room
// that stands (2026-12-24): daisies, tulips, cosmos, roses, hydrangeas and
// little bunches of wild flowers. Needs hall-core.js.
//
// Hall.flowers.create({ THREE }) -> flowers
//   flowers.root                 THREE.Group in world space; add it to the scene once
//   flowers.clear()              when the room changes; they are gone at once
//   flowers.set(id, count, spot) `count` flowers stand under artwork `id`; those that were not there yet
//                                come up out of the floor. spot(i) => { x, z, yaw, s }, the place of the
//                                i-th (world.flowerSpot), 0 <= i < 40; its face turns toward forward(yaw)
//   flowers.plant(id, spot)      one more: it grows, buds and opens in front of everybody, with a few sparkles
//   flowers.count(id)            how many are standing there
//   flowers.total(id)            how many there have been, as set() and plant() were told
//   flowers.update(dt, now)      they sway a little
//   flowers.clock                seconds since the room was opened; may be set (js/hall-backdrop.js)
//
// One artwork shows at most 40; the numbers are told in the large view. Beyond
// that a new flower takes the place of the oldest, so that whoever leaves one
// sees it grow. Which kind, colour and size a flower has follows from the
// artwork's id and the flower's number alone: everybody sees the same bed.
//
// HOW IT IS DRAWN. One instanced mesh for each kind, one for the shadows, one
// for the sparkles: eight draw calls at most, however many flowers there are.
// Growing, opening and swaying happen in the vertex shader, from the moment
// each flower was born, so standing flowers cost no work per frame.
"use strict";
(function (H) {
  const { TAU, clamp, rng, hash } = H.util;
  const PI = Math.PI;

  H.flowers = { create };

  const MOST = 40;                        // under one artwork
  const GROW = 1.1;                       // s from the first tip to an open flower
  // The greens, the golden middle and the cream of the daisy are those of the user's own design.
  const STEM = 0x568449, LEAF = 0x87a144, TIP = 0xaec45c, YOLK = 0xffb416, CREAM = 0xfff6df;

  // ---------- modelling ----------
  function mix(a, b, t) {
    t = clamp(t, 0, 1); const f = s => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
    return (f(16) << 16) | (f(8) << 8) | f(0);
  }
  function shape(THREE, pos, nor, index) {
    const g = new THREE.BufferGeometry(); g.setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
  }
  // A plump petal or leaf of 2n triangles: its base at the origin, its tip at
  // (0, l, 0), its upper side toward -z. wide: where along it it is widest;
  // notch: how deep the tip is cut in; bend: how far the tip curls toward +z;
  // belly: how far its middle bulges toward +z. egg: round as an egg instead,
  // ends and upper side, for another 2n triangles.
  function petal(THREE, w, l, d, { n = 10, wide = 0.62, notch = 0, bend = 0, belly = 0, egg = false } = {}) {
    const pos = [], nor = [], index = [], a = Math.log(0.5) / Math.log(wide), mid = 0.56;
    const z = t => bend * t * t + belly * Math.sin(PI * t), k = (2 * bend * mid + belly * PI * Math.cos(PI * mid)) / l, m = Math.hypot(1, k);
    pos.push(0, mid * l, z(mid) - d, 0, mid * l, z(mid) + d); nor.push(0, k / m, -1 / m, 0, -k / m, 1 / m);
    for (let i = 0; i < n; i++) {
      const u = TAU * i / n, t = (1 - Math.cos(u)) / 2, side = Math.sin(u) < 0 ? -1 : 1;
      const x = side * w / 2 * Math.pow(Math.max(0, Math.sin(PI * Math.pow(t, a))), egg ? 0.5 : 0.75), y = t * l - notch * Math.exp(-(((u - PI) / 0.4) ** 2));
      const nx = x / (w * w), ny = (y - mid * l) / (l * l), q = Math.hypot(nx, ny) || 1;
      pos.push(x, y, z(t)); nor.push(nx / q, ny / q, 0); index.push(...(egg ? [] : [0, 2 + (i + 1) % n, 2 + i]), 1, 2 + i, 2 + (i + 1) % n);
    }
    if (egg) for (let i = 0; i < n; i++) {                                 // a ring half way up
      const x = pos[6 + i * 3] * 0.68, y = (pos[7 + i * 3] - mid * l) * 0.68, j = (i + 1) % n, o = 2 + n, v = [x / (w * w / 4), y / (l * l / 4), -0.73 / d], q = Math.hypot(...v);
      pos.push(x, mid * l + y, -0.73 * d); nor.push(...v.map(c => c / q)); index.push(0, o + j, o + i, o + i, o + j, 2 + j, o + i, 2 + j, 2 + i);
    }
    return shape(THREE, pos, nor, index);
  }
  // A small flower in one piece, facing -z: `lobes` round petals, r wide, its
  // middle raised by d. back: it can be seen from behind as well.
  function floret(THREE, lobes, r, d, back) {
    const pos = [0, 0, -d, 0, 0, 0], nor = [0, 0, -1, 0, 0, 1], index = [], n = lobes * 4;
    for (let i = 0; i < n; i++) {
      const u = TAU * i / n, k = r * (0.52 + 0.48 * Math.pow(Math.abs(Math.sin(u * lobes / 2)), 0.6)), x = Math.sin(u), y = Math.cos(u);
      pos.push(x * k, y * k, 0); nor.push(x * 0.75, y * 0.75, -0.66);
      index.push(0, 2 + i, 2 + (i + 1) % n); if (back) index.push(1, 2 + (i + 1) % n, 2 + i);
    }
    return shape(THREE, pos, nor, index);
  }

  // Puts one kind of flower together. Every part is modelled twice, open and
  // still shut, and knows the point it grows from; a stem grows from the floor.
  function assemble(THREE, make) {
    const open = H.sculpt(THREE), shut = H.sculpt(THREE), from = [], dyed = [], stems = [], soft = [];
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), k = new THREE.Vector3();
    const M = {
      at: (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), size: (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z),
      x: a => new THREE.Matrix4().makeRotationX(a), y: a => new THREE.Matrix4().makeRotationY(a), z: a => new THREE.Matrix4().makeRotationZ(a),
      by: (first, ...more) => more.reduce((a, b) => a.multiply(b), first.clone()),
    };
    function put(s, geo, look, m) {
      m.decompose(p, q, k); e.setFromQuaternion(q);
      const paint = typeof look === 'function', o = { rx: e.x, ry: e.y, rz: e.z, scale: [k.x, k.y, k.z] };
      s.add(geo, paint ? null : look, p.x, p.y, p.z, paint ? { ...o, paint: look } : o);
    }
    // look: a colour, or paint(x, y, z) · at, closed: where it is when open and when shut · root: what it
    // grows from (none: it is a stem) · dye: how much of the flower's own colour it takes on · round: how
    // much it is shaded as if it were part of one ball, which makes many petals look like one soft flower.
    function part(geo, look, at, closed, root, dye = 0, round = 0) {
      const first = from.length / 3, n = geo.attributes.position.count;
      if (!root) stems.push([first, n]); if (round) soft.push([first, n, root, round]);
      for (let i = 0; i < n; i++) { from.push(...(root || [0, 0, 0])); dyed.push(dye); }
      put(shut, geo.clone(), look, closed || at); put(open, geo, look, at);
    }
    make(THREE, {
      M, part,
      // A stem from the floor to (x, h, z), swinging out to the side on the way.
      stem(x, h, z, r, sides = 6, swing = 0.02) {
        const line = [[0, -0.004, 0], [x * 0.35 + swing, h * 0.5, z * 0.35], [x, h, z]].map(v => new THREE.Vector3(...v));
        part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), sides, r, sides), (a, b) => mix(STEM, LEAF, b / h * 0.6), M.at(0, 0, 0));
      },
      // A leaf growing at height y toward the heading `turn`, `up` radians steep; fat: plump as an egg.
      leaf(y, turn, up, w, l, bend = l * 0.28, fat = 0) {
        const place = rise => M.by(M.at(0, y, 0), M.y(turn), M.x(rise - PI / 2));
        const geo = fat ? new THREE.SphereGeometry(1, 9, 7).scale(w / 2, l / 2, fat).translate(0, l / 2, 0) : petal(THREE, w, l, 0.012, { wide: 0.45, bend });
        part(geo, (a, b) => mix(LEAF, TIP, b / l * 0.7), place(up), place(PI / 2 - 0.05), [0, y, 0]);
      },
      // `n` petals round a middle at `head`, in a flower that looks up from the horizontal by `tilt`:
      // `r` from its middle, leaning forward by `cup` when open and by `bud` when shut.
      petals(head, tilt, n, make, look, { r = 0.02, cup = 0.14, bud = 1.4, turn = 0, out = 0, round = 0 }) {
        const place = (i, lean) => M.by(M.at(...head), M.x(tilt), M.z(turn + TAU * i / n), M.at(0, r, out), M.x(-lean));
        for (let i = 0; i < n; i++) part(make(), look, place(i, cup), place(i, bud), head, 1, round);
      },
      // The dome in the middle; it hides in the bud until the petals open.
      heart(head, tilt, r, d, color, out, sides = 10) {
        const at = M.by(M.at(...head), M.x(tilt), M.at(0, 0, out));
        part(new THREE.SphereGeometry(1, sides, 4, 0, TAU, 0, PI * 0.55).rotateX(-PI / 2).scale(r, r, d), color, at, M.by(at, M.size(0.3, 0.3, 0.6)), head);
      },
      // What holds the petals from behind.
      calyx(head, tilt, r, d) {
        part(new THREE.ConeGeometry(r, d, 7, 1, true).rotateX(PI / 2), (x, y, z) => mix(LEAF, STEM, z / d + 0.5), M.by(M.at(...head), M.x(tilt), M.at(0, 0, d / 2 + 0.002)), null, head);
      },
    });
    const g = open.geometry(), at = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (const [first, n] of stems) for (let i = first; i < first + n; i++) v.fromBufferAttribute(at, i).toArray(from, i * 3);
    for (const [first, n, root, round] of soft) for (let i = first; i < first + n; i++) {
      v.fromBufferAttribute(at, i).sub(w.set(...root)).normalize(); w.fromBufferAttribute(nor, i).lerp(v, round).normalize(); nor.setXYZ(i, w.x, w.y, w.z);
    }
    g.setAttribute('bud', shut.geometry().attributes.position);
    g.setAttribute('from', new THREE.Float32BufferAttribute(from, 3)); g.setAttribute('dyed', new THREE.Float32BufferAttribute(dyed, 1));
    return g;
  }

  // ---------- the six kinds ----------
  // Knee to waist high beside a doll of 1.26 m, with heads as large as in the
  // user's design. Petals are modelled nearly white and take on the flower's
  // colour; what is warmer near the middle stays so.
  const KINDS = {
    daisy(THREE, f) {
      const head = [0, 0.355, 0], tilt = 0.40;
      f.stem(...head, 0.0115); f.leaf(0.085, 1.45, 0.55, 0.062, 0.155, 0, 0.027);
      f.petals(head, tilt, 7, () => petal(THREE, 0.088, 0.138, 0.028, { n: 14, wide: 0.54, egg: true }), (x, y) => mix(0xfbe3bd, 0xffffff, y / 0.05), { r: 0.018, cup: 0.10 });
      f.heart(head, tilt, 0.053, 0.036, YOLK, -0.008, 14); f.calyx(head, tilt, 0.036, 0.030);
    },
    tulip(THREE, f) {
      const head = [0, 0.300, 0], up = PI / 2 - 0.10, paint = (x, y) => mix(0xffe9a8, mix(0xf3d6c8, 0xffffff, Math.abs(x) / 0.032), (y - 0.007) / 0.042);
      f.stem(...head, 0.0115); f.leaf(0.01, 0.9, 1.16, 0.062, 0.24, 0.055); f.leaf(0.01, -2.0, 1.08, 0.062, 0.21, 0.055);
      f.petals(head, up, 3, () => petal(THREE, 0.112, 0.148, 0.013, { n: 14, wide: 0.50, belly: 0.030 }), paint, { r: 0.010, cup: 1.38, bud: 1.62, round: 0.6 });
      f.petals(head, up, 3, () => petal(THREE, 0.115, 0.141, 0.013, { n: 14, wide: 0.50, belly: 0.032 }), paint, { r: 0.017, cup: 1.32, bud: 1.62, turn: PI / 3, round: 0.6 });
      f.heart(head, up, 0.040, 0.046, mix(LEAF, YOLK, 0.5), -0.005);
    },
    cosmos(THREE, f) {
      const head = [0, 0.405, 0], tilt = 0.52;
      f.stem(...head, 0.0085, 5, -0.022); f.leaf(0.17, 2.0, 0.8, 0.024, 0.14, 0.02); f.leaf(0.10, -1.1, 0.7, 0.024, 0.15, 0.02); f.leaf(0.15, -2.6, 0.9, 0.022, 0.12, 0.02);
      f.petals(head, tilt, 8, () => petal(THREE, 0.086, 0.104, 0.013, { n: 12, wide: 0.70, notch: 0.014 }), (x, y) => mix(0xf0a0b4, 0xffffff, (y - 0.014) / 0.052), { r: 0.015, cup: 0.16 });
      f.heart(head, tilt, 0.033, 0.022, YOLK, -0.006); f.calyx(head, tilt, 0.040, 0.032);
    },
    rose(THREE, f) {
      const head = [0, 0.285, 0], tilt = 0.98, paint = (x, y) => mix(0xe9b0a0, 0xffffff, (y - 0.015) / 0.06);
      f.stem(...head, 0.011); f.leaf(0.16, 1.0, 0.55, 0.076, 0.120); f.leaf(0.12, -1.7, 0.5, 0.076, 0.120); f.leaf(0.05, 2.6, 0.6, 0.066, 0.115);
      f.petals(head, tilt, 5, () => petal(THREE, 0.132, 0.102, 0.013, { n: 12, wide: 0.60, bend: 0.020, belly: 0.016 }), paint, { r: 0.015, cup: 0.66, bud: 1.55, round: 0.5 });
      f.petals(head, tilt, 4, () => petal(THREE, 0.120, 0.097, 0.012, { wide: 0.58, belly: 0.018 }), paint, { r: 0.015, cup: 1.05, bud: 1.58, turn: 0.6, out: -0.005, round: 0.5 });
      f.petals(head, tilt, 3, () => petal(THREE, 0.090, 0.092, 0.010, { n: 8, wide: 0.55, belly: 0.015 }), (x, y) => mix(0xe2a090, 0xffeee2, (y - 0.025) / 0.06), { r: 0.013, cup: 1.36, bud: 1.62, turn: 0.2, out: -0.008, round: 0.4 });
      f.part(new THREE.SphereGeometry(1, 8, 5).rotateX(PI / 2).scale(0.040, 0.040, 0.052), 0xe0988a, f.M.by(f.M.at(...head), f.M.x(tilt), f.M.at(0, 0, -0.030)), null, head, 1);
    },
    // A ball covered with little four-petalled flowers.
    hydrangea(THREE, f) {
      const head = [0, 0.315, 0], R = 0.112, N = 16, ball = f.M.at(...head);
      f.stem(...head, 0.012); f.leaf(0.17, 0.7, 0.35, 0.105, 0.175); f.leaf(0.14, -2.2, 0.35, 0.105, 0.170); f.leaf(0.12, -0.8, 0.30, 0.100, 0.155);
      f.part(new THREE.SphereGeometry(R * 0.96, 12, 8), (x, y) => mix(0xdfc9bf, 0xf4e6dc, y / R + 0.4), ball, f.M.by(ball, f.M.size(0.6)), head, 1);
      for (let i = 0; i < N; i++) {
        const y = 1 - 1.55 * (i + 0.5) / N, light = (i % 3) / 2, at = out => f.M.by(ball, f.M.y(i * 2.39996), f.M.x(Math.asin(y)), f.M.at(0, 0, -R * out), f.M.z(i * 0.7));
        f.part(floret(THREE, 4, 0.054, 0.024), (a, b) => mix(0xffe9b0, mix(0xf3e6de, 0xffffff, light), Math.hypot(a, b) / 0.032), at(0.87), f.M.by(at(0.3), f.M.size(0.4)), head, 1, 0.45);
      }
    },
    // Five little flowers on stems of their own; two of them are always white.
    wild(THREE, f) {
      f.leaf(0.01, 0.4, 1.05, 0.028, 0.18, 0.05); f.leaf(0.01, 2.4, 1.0, 0.028, 0.17, 0.05); f.leaf(0.01, -1.7, 1.0, 0.028, 0.19, 0.05);
      [[0.000, 0.420, 0.015, 0.070], [-0.092, 0.360, -0.010, 0.064], [0.088, 0.335, -0.015, 0.066], [-0.030, 0.275, -0.075, 0.061], [0.062, 0.235, -0.065, 0.055]].forEach(([x, h, z, r], i) => {
        const head = [x, h, z], white = i === 1 || i === 4; f.stem(x, h, z, 0.0065, 4, 0);
        const at = f.M.by(f.M.at(...head), f.M.y(-x * 5), f.M.x(0.50 + (i % 3) * 0.14)), shut = f.M.by(f.M.at(...head), f.M.x(1.4), f.M.size(0.3, 0.3, 1.6));
        f.part(floret(THREE, 5, r, 0.017, true), white ? CREAM : (a, b) => mix(0xfff0c0, 0xffffff, Math.hypot(a, b) / 0.036), at, shut, head, white ? 0 : 1);
        f.part(new THREE.ConeGeometry(0.021, 0.017, 6, 1, true).rotateX(-PI / 2), YOLK, f.M.by(at, f.M.at(0, 0, -0.018)), shut, head);
      });
    },
  };

  // ---------- beds ----------
  // Sets of colours that go together, two colours for each kind. An artwork has
  // one of these sets, a flower it is known for and a second one, with daisies
  // and wild flowers between them.
  const THEMES = [
    { daisy: [CREAM, 0xffe38f], tulip: [0xffcb42, 0xff8f6e], cosmos: [0xffa0b8, CREAM], rose: [0xff9c78, 0xffd793], hydrangea: [0xffaec0, 0xffefcc], wild: [0xffcf36, 0xff9c62] },
    { daisy: [CREAM, 0xffe9ad], tulip: [0xffefcf, 0xffd257], cosmos: [0xcaa6ff, CREAM], rose: [0xffeccb, 0xffae9d], hydrangea: [0x92d2ff, 0xc9b4ff], wild: [0x86c0ff, 0xffd650] },
    { daisy: [CREAM, 0xffcdb4], tulip: [0xff7c66, 0xffb352], cosmos: [0xff8aae, 0xffc8d2], rose: [0xff777b, 0xffa684], hydrangea: [0xff9ab4, 0xffc3a2], wild: [0xff9478, 0xffd650] },
    { daisy: [CREAM, 0xffd0d6], tulip: [0xd9a6ff, 0xffa6bc], cosmos: [0xff9cc0, 0xdcb6ff], rose: [0xff9eb0, 0xffd3de], hydrangea: [0xdcb4ff, 0x9ad8ff], wild: [0xcd9aff, 0xffdc62] },
  ];
  const SHOWY = ['tulip', 'cosmos', 'rose', 'hydrangea'], ORDER = [2, 0, 1, 0, 3, 2, 0, 1];        // a daisy, the first, the second, the first, wild, …
  // What the flower with the number n under an artwork is like.
  function looks(id, n) {
    const bed = rng(hash(`bed ${id}`)), theme = THEMES[Math.floor(bed() * THEMES.length)];
    const one = Math.floor(bed() * SHOWY.length), two = (one + 1 + Math.floor(bed() * (SHOWY.length - 1))) % SHOWY.length;
    const r = rng(hash(`${id} flower ${n}`)), kind = [SHOWY[one], SHOWY[two], 'daisy', 'wild'][ORDER[n % ORDER.length]];
    return { kind, color: theme[kind][r() < 0.62 || !n ? 0 : 1], size: 0.92 + r() * 0.14, turn: (r() - 0.5) * 0.4, lean: (r() - 0.5) * 0.22, nod: (r() - 0.5) * 0.18, phase: r() * 1.4, late: r() };
  }

  // ---------- shaders ----------
  // live = (when it was born, its place in the breeze). A flower shoots up,
  // its parts swell, it opens, each a little over the mark and back.
  const LIVING = `
    attribute vec2 live;
    uniform float uClock;
    float spring(float t) { t = clamp(t, 0.0, 1.0) - 1.0; return 1.0 + t * t * (2.7 * t + 1.7); }
    float since(float from, float to) { return (uClock - live.x - from) / (to - from); }
  `;
  const GROWN = `
    float age = clamp(uClock - live.x, 0.0, 9.0), size = spring(since(0.22, 0.75));
    vec3 root = from * spring(since(0.0, 0.62));
    vec3 transformed = root + (mix(bud, position, spring(since(0.50, ${GROW.toFixed(1)}))) - from) * size;
    vec2 air = vec2(0.055 * sin(uWind.x + live.y) + 0.022 * sin(uWind.y + live.y * 1.7), 0.034 * cos(uWind.y + live.y * 1.3)) + vec2(0.24, 0.10) * exp(-3.4 * age) * sin(12.0 * age);
    vec2 slope = air * root.y * 4.8;                                       // the higher, the more it sways, like a bent rod
    transformed.xz += slope * root.y * 0.5 + slope * (transformed.y - root.y);
    transformed.y -= dot(slope, transformed.xz - root.xz - slope * root.y * 0.5);
  `;

  function create({ THREE }) {
    const root = new THREE.Group(), beds = new Map(), kinds = {};
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;     // no swaying, no growing
    const uClock = { value: 0 }, uWind = { value: new THREE.Vector2() };
    let clock = 0;                                                         // s since the room was opened: small numbers stay exact in the shader

    const matt = new THREE.MeshLambertMaterial({ vertexColors: true });
    matt.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uClock, uWind });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n attribute vec3 bud; attribute vec3 from; attribute vec3 tint; attribute float dyed; uniform vec2 uWind;\n${LIVING}`)
        .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= mix(vec3(1.0), tint, dyed);')
        .replace('#include <begin_vertex>', GROWN);
      // Petals let the warm light through: their shaded side is golden, never grey. And full sun makes a colour bright, not white.
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.22, 0.15, 0.09);')
        .replace('#include <opaque_fragment>', 'outgoingLight /= 1.0 + 0.5 * max(0.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - 1.0);\n#include <opaque_fragment>');
    };
    const shade = H.blob(THREE, 1, 1, 0.42);
    shade.geometry.rotateX(-PI / 2).translate(0, shade.position.y, 0);
    shade.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uClock });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LIVING}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.xz *= spring(since(0.1, 0.8));');
    };

    // ---------- instances ----------
    // Everything of one shape, in one draw call. Whoever leaves is replaced by
    // the last one, so the list never has gaps; it only ever grows, by doubling.
    // An empty pool stays in the scene: it draws nothing, but its shader and its
    // shape are ready before the first flower comes, which would hold up a frame.
    function pool(geometry, material, order) {
      const list = []; let room = 32, mesh = null;
      const columns = () => [mesh.instanceMatrix, geometry.attributes.live, geometry.attributes.tint];
      function make() {
        const old = mesh && columns(); if (old) { geometry.dispose(); root.remove(mesh); mesh.dispose(); }          // the graphics card gets its buffers back
        mesh = new THREE.InstancedMesh(geometry, material, room); mesh.frustumCulled = mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
        geometry.setAttribute('live', new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2)); geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3));
        if (old) columns().forEach((c, i) => c.array.set(old[i].array));
        root.add(mesh);
      }
      function touch() { mesh.count = list.length; for (const c of columns()) c.needsUpdate = true; }
      make(); touch();
      return {
        add(one, matrix, born, phase, color) {
          if (list.length === room) { room *= 2; make(); }
          const i = one.i = list.push(one) - 1, [place, live, tint] = columns();
          matrix.toArray(place.array, i * 16); live.setXY(i, born, phase); tint.setXYZ(i, color.r, color.g, color.b); touch();
        },
        drop(one) {
          const last = list.pop(), i = one.i, n = list.length;
          if (last !== one) { list[i] = last; last.i = i; for (const { array, itemSize: k } of columns()) array.copyWithin(i * k, n * k, n * k + k); }
          touch();
        },
        clear() { list.length = 0; touch(); },
      };
    }
    for (const name in KINDS) kinds[name] = pool(assemble(THREE, KINDS[name]), matt, 0);
    const shades = pool(shade.geometry, shade.material, shade.renderOrder);

    // ---------- sparkles ----------
    const STARS = 14, LAST = 1.7;                                          // for each flower; s until its last one has gone out
    const stars = new THREE.InstancedBufferGeometry(), GLOW = [0xfffaba, 0xffd76a, 0xfff3dc, 0xffc2cf].map(c => new THREE.Color(c));
    let nextStar = 0, dark = 0;
    {
      const pos = [0, 0, 0], index = [];
      for (let i = 0; i < 8; i++) { const a = TAU * i / 8, r = i % 2 ? 0.34 : 1; pos.push(Math.sin(a) * r, Math.cos(a) * r, 0); index.push(0, 1 + (i + 1) % 8, 1 + i); }
      stars.setIndex(index); stars.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); stars.instanceCount = 0;
      for (const k of ['at', 'way', 'hue', 'glow']) stars.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(STARS * 4 * 3), 3));       // four flowers at a time
      const mesh = new THREE.Mesh(stars, new THREE.ShaderMaterial({
        uniforms: { uClock }, side: THREE.DoubleSide,
        vertexShader: `attribute vec3 at; attribute vec3 way; attribute vec3 hue; attribute vec3 glow; uniform float uClock; varying vec3 vHue;
          void main() {                                                    // glow = (from when, for how long, how large); all 0: none
            float t = clamp((uClock - glow.x) / max(glow.y, 0.01), 0.0, 1.0), turn = 2.4 * t + glow.x; vHue = hue;
            vec4 p = viewMatrix * vec4(at + way * (1.0 - (1.0 - t) * (1.0 - t)), 1.0);
            p.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * glow.z * sin(3.1416 * t);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `varying vec3 vHue; void main() { gl_FragColor = vec4(vHue, 1.0);\n#include <colorspace_fragment>\n}`,
      }));
      mesh.frustumCulled = mesh.matrixAutoUpdate = false; root.add(mesh);
    }
    function sparkle(x, z, s) {
      const { at, way, hue, glow } = stars.attributes;
      for (let k = 0; k < STARS; k++) {
        const i = nextStar, a = TAU * (k + Math.random() * 0.7) / STARS, out = 0.16 + Math.random() * 0.16, c = GLOW[k % GLOW.length]; nextStar = (nextStar + 1) % at.count;
        at.setXYZ(i, x + Math.sin(a) * 0.05, (0.28 + Math.random() * 0.10) * s, z + Math.cos(a) * 0.05); way.setXYZ(i, Math.sin(a) * out, 0.10 + Math.random() * 0.22, Math.cos(a) * out);
        hue.setXYZ(i, c.r, c.g, c.b); glow.setXYZ(i, clock + 0.42 + Math.random() * 0.35, 0.6 + Math.random() * 0.3, 0.018 + Math.random() * 0.016);
      }
      at.needsUpdate = way.needsUpdate = hue.needsUpdate = glow.needsUpdate = true; stars.instanceCount = at.count; dark = clock + LAST;
    }

    // ---------- planting ----------
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color();
    // The hall's light is warm and turns blue and lilac grey: those get more blue than any paint has.
    function dye(color) { C.set(color); const cold = clamp((C.b - C.r) * 1.5, 0, 1); C.g *= 1 + 0.15 * cold; C.b *= 1 + 0.6 * cold; return C; }
    function bedOf(id) { id = String(id); let b = beds.get(id); if (!b) beds.set(id, b = { id, total: 0, standing: 0, places: new Array(MOST).fill(null) }); return b; }
    // The flower with the number n stands in the place n % MOST. It comes up some time within the next `within` seconds.
    function put(bed, n, spot, within) {
      const place = n % MOST, { x, z, yaw = 0, s: size = 1 } = spot(place), look = looks(bed.id, n), s = size * look.size, born = calm ? -9 : clock + look.late * within;
      if (bed.places[place]) take(bed, place);
      const one = { kind: look.kind, n, i: 0, shade: { i: 0 } }; bed.places[place] = one; bed.standing++;
      M.compose(P.set(x, 0, z), Q.setFromEuler(E.set(look.nod, yaw + look.turn, look.lean)), S.setScalar(s)); kinds[look.kind].add(one, M, born, x * 1.1 + z * 0.8 + look.phase, dye(look.color));
      M.compose(P, Q.identity(), S.set(0.46 * s, 1, 0.36 * s)); shades.add(one.shade, M, born, 0, C);
      return { x, z, s };
    }
    function take(bed, place) { const one = bed.places[place]; kinds[one.kind].drop(one); shades.drop(one.shade); bed.places[place] = null; bed.standing--; }

    const flowers = {
      root, total: id => (beds.has(String(id)) ? beds.get(String(id)).total : 0), get clock() { return clock; }, set clock(s) { clock = s; },
      clear() {
        beds.clear(); for (const name in kinds) kinds[name].clear(); shades.clear(); clock = uClock.value = 0;
        stars.instanceCount = 0; stars.attributes.glow.array.fill(0);                // or the old ones would shine again when the new clock gets there
      },
      set(id, count, spot) {
        const bed = bedOf(id), total = Math.max(0, Math.floor(count) || 0);
        for (let place = 0; place < MOST; place++) {
          const n = place + MOST * Math.floor((total - 1 - place) / MOST), one = bed.places[place];         // the newest of the flowers with this place
          if (n < 0) { if (one) take(bed, place); } else if (!one || one.n !== n) put(bed, n, spot, 0.5);
        }
        bed.total = total;
      },
      plant(id, spot) { const bed = bedOf(id), p = put(bed, bed.total++, spot, 0); if (!calm) sparkle(p.x, p.z, p.s); },
      count: id => (beds.has(String(id)) ? beds.get(String(id)).standing : 0),
      update(dt) {
        clock += dt; uClock.value = clock; if (!calm) uWind.value.set(clock * 1.5 % TAU, clock * 0.93 % TAU);
        if (stars.instanceCount && clock > dark) stars.instanceCount = 0;
      },
    };
    root.userData.still = { kind: 'flowers', of: flowers };            // it is on photos: js/hall-backdrop.js
    return flowers;
  }
})(window.Hall);
