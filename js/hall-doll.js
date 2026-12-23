// Hall.doll — the character: a small round doll in a knitted cape that takes
// on the colours of the artworks it has stood before (2026-12-24). Needs
// hall-core.js; asks Hall.items for what it wears and holds.
//
// Hall.doll.create({ THREE }) -> doll
//   doll.root        THREE.Group; feet at its origin, face toward -z. The caller owns
//                    root.position and root.rotation.y; the doll only animates what is inside.
//   doll.setLook({ colors, head, face, neck })
//                    colors: ['#rrggbb', …] oldest first (0-7 of them; none = plain cream wool);
//                    head/face/neck: item keys (hall-catalog.js) or null. The first look is simply
//                    there; later colours soak in from the hem within about a second.
//   doll.setMotion({ speed, seat })   every frame before update(). speed in m/s (0 = standing);
//                    seat: height of the bench it sits on, or 0. Sitting, it swings its feet.
//                    The hop on and off the bench is the doll's own (0.42 s, like Hall.actors').
//   doll.play(name)  a one-off gesture -> Promise, resolved when it is over (or was cut short):
//                    'greet'  a small friendly bow of the head, about 1 s
//                    'nod'    two or three slow nods, taking a picture in
//                    'tiptoe' up on its toes, leaning in to see better, held a moment
//                    'absorb' a happy little shiver as a new colour soaks in
//                    'flower' crouches and sets a flower down
//                    'give'   holds something out · 'take' receives it
//                    One gesture at a time: a new one takes over from the old. Setting off cuts all of
//                    them short but 'absorb'. A gesture that cannot be done sitting ('tiptoe',
//                    'flower') is skipped while seated, one that needs a standstill while walking.
//   doll.hold(key)   a snack in its hands, or null · doll.eat(on)  eats it, over and over: a drink is
//                    sipped, a sweet licked, anything else bitten and chewed
//   doll.onBite = n => {}   called at the very moment the snack touches the mouth (a sip, a lick, a
//                    bite), n = 0, 1, 2… counted anew for every snack and every eat(true). For the
//                    little sound of eating.
//   doll.lookAt(x, z)   turns the head (at most ~55°) toward a world point; doll.lookAt(null) back
//   doll.update(dt)
//   doll.height()    metres from the floor to the top of whatever is on its head, standing (for the
//                    name tag; on a bench the caller adds how much higher it sits)
//   doll.dispose()
// Hall.doll.portrait({ THREE, renderer, look, size }) -> Promise<Blob>
//                    a square JPEG of the doll's face and shoulders, for the profile picture. Rejects
//                    when nothing could be drawn (the graphics context is gone).
//
// HOW IT IS MADE. Two skinned meshes on one small skeleton — the doll and its
// cape — and the soft shadow: three draw calls, whatever moves. Geometry, the
// doll's material and the knitting pattern are made once and shared by all
// dolls; a doll of its own has only its bones and a tiny picture of its dye.
"use strict";
(function (H) {
  const { RIG } = H, { TAU, clamp, lerp, ease, smooth, turnTo, heading, rng, hash } = H.util;
  const HD = RIG.head, HY = HD.y, EYE = RIG.eye;
  // Somebody who asked their device for less motion gets a calmer doll.
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  H.doll = { create: o => make(o).doll, portrait };

  // ---------- the skeleton ----------
  // Where each bone sits in the doll at rest, and what it hangs on. `rig` is
  // everything but the shadow. The feet hang on it directly, so they stay on
  // the floor while the body sways above them.
  const HIP = 0.13, NECK = 0.585;
  const BONES = {
    body: ['rig', 0, HIP, 0], trunk: ['body', 0, HIP, 0], head: ['body', 0, NECK, 0],
    // the face
    eyeL: ['head', -EYE.x, HY + EYE.y, EYE.z], eyeR: ['head', EYE.x, HY + EYE.y, EYE.z],
    arcs: ['head', 0, HY + EYE.y, EYE.z], smile: ['head', 0, HY - 0.087, -0.360], mouth: ['head', 0, HY - 0.094, -0.356],
    cheekL: ['head', -0.24, HY - 0.13, -0.24], cheekR: ['head', 0.24, HY - 0.13, -0.24], curl: ['head', 0, HY + 0.345, 0],
    // arms and legs
    armL: ['body', -0.205, 0.545, -0.005], armR: ['body', 0.205, 0.545, -0.005],
    handL: ['body', -0.372, 0.340, -0.030], handR: ['body', 0.372, 0.340, -0.030],
    legL: ['body', -0.115, 0.215, -0.010], legR: ['body', 0.115, 0.215, -0.010],
    footL: ['rig', -0.125, 0.075, -0.015], footR: ['rig', 0.125, 0.075, -0.015],
    // what hangs loose
    hem: ['trunk', 0, 0.30, 0], lap: ['trunk', 0, 0.28, -0.26], bow: ['trunk', 0, 0.556, -0.235],
    tail: ['body', 0, 0.255, 0.325], posy: ['body', 0, 0.40, -0.40],
  };
  const NAMES = Object.keys(BONES), INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i]));

  // ---------- modelling ----------
  // A closed surface from a function: at(u, v) -> [x, y, z], u once round
  // (0 = the front), v from the bottom to the top. Normals come from the
  // function itself, so there is no seam and no facet in the shading.
  function surface(THREE, at, nu, nv) {
    const pos = [], nor = [], uv = [], index = [], e = 2e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, w = clamp(v, 4e-3, 1 - 4e-3);
      const a = at(u + e, w), b = at(u - e, w), c = at(u, Math.min(1, w + e)), d = at(u, Math.max(0, w - e));
      const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
      const nx = az * cy - ay * cz, ny = ax * cz - az * cx, nz = ay * cx - ax * cy, l = Math.hypot(nx, ny, nz) || 1;
      pos.push(...at(u, v)); nor.push(nx / l, ny / l, nz / l); uv.push(u, v);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, c = a + nu + 1; index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  }
  // The unit ball, for surface().
  function ball(u, v) { const t = Math.PI * v, s = Math.sin(t); return [s * Math.sin(TAU * u), -Math.cos(t), -s * Math.cos(TAU * u)]; }
  // A smooth line through [[radius, y], …], walked at an even pace.
  function profile(points) {
    const n = points.length - 1, N = 160, P = j => points[clamp(j, 0, n)], length = [0];
    const at = v => {
      const k = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), t = k - i;
      return [0, 1].map(q => {
        const a = P(i - 1)[q], b = P(i)[q], c = P(i + 1)[q], d = P(i + 2)[q];
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      });
    };
    for (let i = 1, p = at(0); i <= N; i++) { const q = at(i / N); length.push(length[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
    return v => {
      const want = clamp(v, 0, 1) * length[N]; let i = 1; while (i < N && length[i] < want) i++;
      return at((i - 1 + (want - length[i - 1]) / (length[i] - length[i - 1] || 1)) / N);
    };
  }
  // A rod along points, thick(t) wide at t = 0..1 of its length.
  function taper(THREE, points, thick, along, seg) {
    const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(line, along, 1, seg), p = g.attributes.position;
    for (let i = 0, k = 0; i <= along; i++) {
      const o = line.getPointAt(i / along), w = thick(i / along);
      for (let j = 0; j <= seg; j++, k++) p.setXYZ(k, lerp(o.x, p.getX(k), w), lerp(o.y, p.getY(k), w), lerp(o.z, p.getZ(k), w));
    }
    return g;
  }
  // A ball of wool: round, with `n` tufts about it.
  function pompom(THREE, r, n) {
    return surface(THREE, (u, v) => {
      const tuft = Math.sin(TAU * u * n + 5 * Math.sin(v * 9)) * Math.sin(Math.PI * v * (n - 1)) * Math.sin(Math.PI * v);
      return ball(u, v).map(q => q * r * (1 + 0.075 * tuft));
    }, n * 4, n * 2);
  }
  // The head's surface under a point of the face, and the turn that lays
  // something flat on it there.
  function onFace(x, y) {
    const z = -HD.rz * Math.sqrt(Math.max(0, 1 - (x / HD.rx) ** 2 - (y / HD.ry) ** 2));
    const nx = x / HD.rx ** 2, ny = y / HD.ry ** 2, nz = z / HD.rz ** 2;
    return { z, ry: -Math.atan2(nx, -nz), rx: Math.asin(ny / Math.hypot(nx, ny, nz)) };
  }
  // Joins parts into one skinned geometry. bones: a name, or (x, y, z) =>
  // [name, weight, …] for parts that bend. extra: (i, x, y, z) => the values
  // of the attributes named in `more`.
  function joiner(THREE, more) {
    const pos = [], nor = [], si = [], sw = [], index = [], add = Object.fromEntries(Object.keys(more).map(k => [k, []]));
    return {
      part(geo, bones, extra) {
        const p = geo.attributes.position, n = geo.attributes.normal, base = pos.length / 3;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = typeof bones === 'string' ? [bones, 1] : bones(x, y, z);
          pos.push(x, y, z); nor.push(n.getX(i), n.getY(i), n.getZ(i));
          let sum = 0; for (let k = 1; k < w.length; k += 2) sum += w[k];
          for (let k = 0; k < 4; k++) { const has = k * 2 < w.length; si.push(has ? INDEX[w[k * 2]] : 0); sw.push(has ? w[k * 2 + 1] / sum : 0); }
          const e = extra(i, x, y, z); for (const k in e) add[k].push(...e[k]);
        }
        for (let i = 0; i < geo.index.count; i++) index.push(base + geo.index.getX(i));
        geo.dispose();
      },
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        for (const k in add) g.setAttribute(k, new THREE.Float32BufferAttribute(add[k], more[k]));
        g.setIndex(index); g.userData.shared = true;
        return g;
      },
    };
  }

  // ---------- the doll ----------
  const SKIN = 0xfff1d9, CHIN = 0xf9dbbb, FOOT = 0xffe3c6, SOLE = 0xffa295, WHITE = 0xfffaf0, CARAMEL = 0xdba676, HAIR = 0xc98f62;
  const INK = 0x3a2620, WARM = 0x8a5238, LINE = 0x8b4a3c;      // eyes, their warm lower edge, the mouth
  // An arm from the shoulder down: [radius, distance].
  const ARM = profile([[0, -0.045], [0.040, -0.034], [0.062, 0.004], [0.068, 0.070], [0.070, 0.150], [0.075, 0.225], [0.072, 0.275], [0.046, 0.318], [0, 0.330]]);

  function dollGeometry(THREE) {
    const J = joiner(THREE, { color: 3 });
    // One part: whatever build(sculpt) makes, hung on those bones.
    function part(bones, build) {
      const s = H.sculpt(THREE); build(s);
      const g = s.geometry(), c = g.attributes.color; J.part(g, bones, i => ({ color: [c.getX(i), c.getY(i), c.getZ(i)] }));
    }
    const both = f => { f(-1, 'L'); f(1, 'R'); };
    const color = (a, b) => { const from = new THREE.Color(a), to = new THREE.Color(b); return k => from.clone().lerp(to, k); };

    // The head: RIG's ellipsoid, a little fuller low in the cheeks, where no
    // hat reaches, and a little shaded under the chin. The cheeks have bones
    // of their own for chewing.
    const cream = color(SKIN, CHIN);
    part((x, y, z) => {
      const c = 0.85 * Math.exp(-((Math.abs(x) - 0.25) ** 2 + (y - HY + 0.13) ** 2 + (z + 0.24) ** 2) / 0.016);
      return ['head', 1 - c, x < 0 ? 'cheekL' : 'cheekR', c];
    }, s => s.add(surface(THREE, (u, v) => {
      const p = ball(u, v); let k = 1;
      for (const q of [-1, 1]) k += 0.040 * Math.exp(-((p[0] - q * 0.6) ** 2 + (p[1] + 0.4) ** 2 + (p[2] + 0.64) ** 2) / 0.2);
      return [p[0] * HD.rx * k, p[1] * HD.ry * k, p[2] * HD.rz * k];
    }, 52, 36), 0, 0, HY, 0, { paint: (x, y) => cream(smooth((-y - 0.19) / 0.15)) }));

    // Eyes: tall dark ovals that warm toward the bottom, with two lights in
    // each. A colour above 1 stays white in any shade.
    const iris = color(INK, WARM), light = k => () => new THREE.Color(k, k, k * 0.98);
    both((q, side) => part('eye' + side, s => {
      const x = q * EYE.x, l = onFace(x, EYE.y), rx = 0.045, ry = 0.059;
      s.ball(x, HY + EYE.y, l.z + 0.002, rx, ry, 0.014, 0, { seg: 22, rx: l.rx, ry: l.ry, paint: (a, b) => iris(0.55 * smooth((-b - 0.15) / 0.9)) });
      const spot = (dx, dy, r, k) => s.ball(x + dx, HY + EYE.y + dy, onFace(x + dx, EYE.y + dy).z - 0.011, r, r * 1.08, 0.006, 0, { seg: 10, ry: l.ry, paint: light(k) });
      spot(rx * 0.30, ry * 0.36, 0.0165, 2); spot(-rx * 0.36, -ry * 0.44, 0.0082, 1.7);
    }));
    // The other expressions wait inside the head, scaled away to nothing:
    // closed eyes (^ ^, or upside down) and an open mouth.
    const arc = (s, cx, cy, w, h, r, ink) => s.tube(Array.from({ length: 9 }, (_, i) => {
      const t = i / 4 - 1, x = cx + t * w, y = cy - (1 - t * t) * h; return [x, HY + y, onFace(x, y).z - 0.0015];
    }), r, ink, { along: 16, seg: 7 });
    part('arcs', s => both(q => arc(s, q * EYE.x, EYE.y - 0.018, 0.043, -0.037, 0.0082, INK)));
    part('smile', s => arc(s, 0, -0.078, 0.028, 0.018, 0.0054, LINE));
    part('mouth', s => { s.ball(0, HY - 0.094, -0.354, 0.028, 0.026, 0.012, 0xa8423c, { seg: 14 }); s.ball(0, HY - 0.104, -0.362, 0.018, 0.012, 0.007, 0xff9c92, { seg: 10 }); });
    part('curl', s => s.add(taper(THREE, [
      [0, 0.325, 0], [0.002, 0.372, -0.008], [0.018, 0.414, -0.016], [0.050, 0.428, -0.020], [0.074, 0.408, -0.020], [0.068, 0.384, -0.018], [0.047, 0.386, -0.018],
    ].map(p => [p[0], HY + p[1], p[2]]), t => 0.0175 * Math.sqrt(1 - t ** 3) * (1 - 0.35 * t) + 0.0012, 30, 9), HAIR));

    // The bottom, seen when it sits or stretches, and the tail on it.
    part('trunk', s => s.lathe([[0, 0.105], [0.12, 0.108], [0.21, 0.135], [0.262, 0.185], [0.27, 0.24]], SKIN, 0, 0, 0, { seg: 30 }));
    part('tail', s => s.add(pompom(THREE, 0.074, 7), WHITE, 0, 0.270, 0.352));
    both((q, side) => {
      // arms: one soft piece from the shoulder to the mitten, and a thumb
      const from = new THREE.Vector3(...BONES['arm' + side].slice(1)), to = new THREE.Vector3(...BONES['hand' + side].slice(1));
      const down = to.clone().sub(from), long = down.length(); down.divideScalar(long);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), down);
      part((x, y, z) => {
        const f = smooth((((x - from.x) * down.x + (y - from.y) * down.y + (z - from.z) * down.z) / long - 0.12) / 0.62);
        return ['arm' + side, 1 - f, 'hand' + side, f];
      }, s => {
        s.add(surface(THREE, (u, v) => { const [r, d] = ARM(1 - v), a = TAU * u; return [Math.sin(a) * r, -d, -Math.cos(a) * r * 0.96]; }, 20, 18)
          .applyMatrix4(new THREE.Matrix4().compose(from, turn, new THREE.Vector3(1, 1, 1))), SKIN);
        s.ball(to.x - q * 0.030, to.y + 0.016, to.z - 0.058, 0.023, 0.036, 0.024, SKIN, { seg: 9, rz: q * 0.5 });
      });
      // legs: short and stout, soft from the hip to the ankle
      part((x, y) => { const k = smooth((0.20 - y) / 0.11); return ['leg' + side, 1 - k, 'foot' + side, k]; },
        s => s.lathe([[0.070, 0.055], [0.074, 0.10], [0.078, 0.15], [0.084, 0.20], [0.070, 0.25], [0, 0.275]], SKIN, q * 0.120, 0, -0.012, { seg: 18 }));
      part('foot' + side, s => {
        s.add(surface(THREE, (u, v) => { const p = ball(u, v); return [p[0] * 0.090 * (1 + 0.10 * smooth(-p[2])), p[1] * (p[1] > 0 ? 0.086 : 0.062), p[2] * 0.128]; }, 22, 16), FOOT, q * 0.125, 0.071, -0.045, { ry: -q * 0.16 });
        s.ball(q * 0.127, 0.0135, -0.056, 0.050, 0.009, 0.070, SOLE, { seg: 12, ry: -q * 0.16 });
      });
    });
    // The strings that tie the cape, with a pom-pom each.
    part('bow', s => {
      both(q => {
        s.tube([[q * 0.010, 0.552, -0.244], [q * 0.046, 0.515, -0.283], [q * 0.055, 0.455, -0.303]], 0.0078, CARAMEL, { along: 12, seg: 6 });
        s.add(pompom(THREE, 0.037, 5), WHITE, q * 0.057, 0.428, -0.318);
      });
      s.ball(0, 0.550, -0.252, 0.017, 0.015, 0.013, CARAMEL, { seg: 10 });
    });
    // The daisy it sets down (js/hall-flowers.js makes the one that stays).
    part('posy', s => {
      s.cyl(0, 0.44, -0.44, 0.011, 0.011, 0.20, 0x86b159, { seg: 8 });
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7; s.ball(0.048 * Math.sin(a), 0.56 + 0.048 * Math.cos(a), -0.44, 0.026, 0.047, 0.016, 0xfff6df, { rz: -a, seg: 6 }); }
      s.ball(0, 0.56, -0.455, 0.032, 0.032, 0.018, 0xffb933, { seg: 10 });
    });
    return J.geometry();
  }

  // ---------- the cape ----------
  // Two maps lie on it: `uv` finds the dye (round the body, and by height
  // above the hem), `knit` counts stitches and rows.
  const HEM = 0.135, TOP = 0.655, STITCHES = 44, ROWS = 24;
  const FOLDS = 8;       // an arch over either foot
  function capeGeometry(THREE) {
    const J = joiner(THREE, { uv: 2, knit: 2 });
    const cut = profile([[0.270, 0.185], [0.296, 0.150], [0.324, 0.136], [0.347, 0.147], [0.353, 0.176], [0.345, 0.232], [0.322, 0.322], [0.292, 0.418], [0.256, 0.510], [0.220, 0.590], [0.178, 0.645], [0.110, 0.690], [0, 0.705]]);
    const g = surface(THREE, (u, v) => {
      const [r, y] = cut(v), a = TAU * u, fold = Math.cos(a * FOLDS), w = 1 + 0.026 * fold * smooth((0.42 - y) / 0.26);
      return [Math.sin(a) * r * w, y - 0.010 * fold * smooth((0.26 - y) / 0.10), -Math.cos(a) * r * w];
    }, 72, 26), p = g.attributes.uv;
    // The hem swings by itself; the front of it lies on the knees when it sits.
    J.part(g, (x, y, z) => {
      const low = smooth((0.44 - y) / 0.26), lap = low * smooth((-z - 0.02) / 0.22), hem = 0.75 * low * (1 - lap);
      return ['trunk', Math.max(0, 1 - lap - hem), 'hem', hem, 'lap', lap];
    }, (i, x, y) => ({ uv: [p.getX(i), clamp((y - HEM) / (TOP - HEM), 0.004, 0.996)], knit: [p.getX(i) * STITCHES, p.getY(i) * ROWS] }));
    return J.geometry();
  }

  // One stitch of the knitting, a tile that repeats: two strands leaning
  // together in a V, each lying on the row below. Average brightness is
  // exactly half, so the wool keeps its colour from afar.
  function knitTexture(THREE) {
    const N = 64, DEEP = 0.42, high = new Float32Array(N * N), tone = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
    const strand = (x, y, side) => {
      const c = Math.cos(0.44), s = Math.sin(0.44) * side, d = ((c * y - s * x) / 0.74) ** 2 + ((c * x + s * y) / 0.235) ** 2;
      return d < 1 ? Math.sqrt(1 - d) : 0;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N; let k = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) k = Math.max(k, strand(x - 0.27 - a, y - 0.5 - b, 1), strand(x - 0.73 - a, y - 0.5 - b, -1));
      high[j * N + i] = k;
    }
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = high[j * N + i], under = high[((j + N - 2) % N) * N + i];
      sum += tone[j * N + i] = 1 - DEEP * (0.38 - 0.38 * Math.pow(k, 0.8) + (k - under) * 0.10);
    }
    for (let i = 0; i < N * N; i++) { px.fill(clamp(Math.round(tone[i] / sum * N * N * 127.5), 0, 255), i * 4, i * 4 + 3); px[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    t.userData = { shared: true }; t.needsUpdate = true;
    return t;
  }

  // ---------- how it takes the light ----------
  // Plain Lambert turns the cream yellow where the sun falls and grey-brown
  // where it does not. The doll keeps the scene's light and shade but answers
  // it like something soft: cream in the sun, peach in the shade, and a faint
  // down along its outline. The blush and the shade the head throws on the
  // cape are painted here too, by where a point lies on the doll at rest.
  const BLUSH = `
      { vec2 c = (vec2(abs(vRest.x), vRest.y) - vec2(.238, ${(HY - 0.102).toFixed(3)})) / vec2(.062, .042);
        float pink = exp(-dot(c, c)) * step(vRest.z, -.12) * step(.6, diffuseColor.r) * step(diffuseColor.r, 1.01);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .335, .285), pink * .62); }`;
  const WOOL = `
      diffuseColor.rgb *= texture2D(uKnit, vKnit).r * 2.;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.91, .79, .71), smoothstep(.53, .66, vRest.y));`;
  // Dark dyes are shaded cooler than light ones, whose shade would turn to mustard and mauve.
  const WOOL_SHADE = `mix(vec3(.73, .60, .60), vec3(.95, .77, .63), smoothstep(.22, .80, dot(diffuseColor.rgb, vec3(.30, .60, .10))))`;
  function soften(mat, knit) {
    mat.onBeforeCompile = s => {
      if (knit) s.uniforms.uKnit = { value: knit };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vRest;${knit ? '\nattribute vec2 knit; varying vec2 vKnit;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position;${knit ? ' vKnit = knit;' : ''}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vRest;${knit ? '\nvarying vec2 vKnit; uniform sampler2D uKnit;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${knit ? WOOL : BLUSH}`)
        .replace('#include <opaque_fragment>', `
      { vec3 lit = outgoingLight / max(diffuseColor.rgb, vec3(1e-3)), shade = ${knit ? WOOL_SHADE : 'vec3(.93, .775, .645)'};
        float sun = smoothstep(.36, 1.12, dot(lit, vec3(.34, .48, .18)));
        outgoingLight = diffuseColor.rgb * mix(shade, vec3(1.03, 1.01, .985), sun);
        outgoingLight += pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * ${knit ? 'vec3(.10, .085, .07)' : 'vec3(.12, .09, .07)'}; }
      #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => (knit ? 'hall-doll-wool' : 'hall-doll-skin');
    return mat;
  }

  // ---------- the dye ----------
  // The wool is dipped: every colour is a wash from the hem up to a wavering
  // line, frayed into brush marks. The oldest reaches highest, the newest lies
  // over the others at the hem. A wash covers what is under it instead of
  // mixing with it, so that no pair of colours turns to mud. All in OKLab.
  const WIDE = 256, HIGH = 96;      // the picture, in texels: round the body, and from the hem to the neck
  const SOFT = 0.020;               // half the softness of an edge; this and the next in cape heights
  const FRAY = 0.085;               // how long the brush marks are
  const SOAK = 1.1;                 // seconds a new colour takes
  const MOST = 14;                  // washes at once, the ones that are leaving included
  const COVER = [0, 0.52, 0.65, 0.75, 0.83, 0.89, 0.94, 0.98];      // how far up n colours reach

  // Linear light (0..4095) to an sRGB byte.
  const BYTE = Uint8Array.from({ length: 4096 }, (_, i) => {
    const v = (i + 0.5) / 4096;
    return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  });
  const byte = v => BYTE[v <= 0 ? 0 : v >= 1 ? 4095 : (v * 4095) | 0];
  function oklab(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }
  // OKLab to three sRGB bytes at out[o].
  function toBytes(L, a, b, out, o) {
    let l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.291485548 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    out[o] = byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    out[o + 1] = byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    out[o + 2] = byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  }
  // Looks come from other people's screens too: take only what makes sense.
  function colorsOf(look) {
    const list = look && Array.isArray(look.colors) ? look.colors : [];
    return list.filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(-7).map(c => c.toLowerCase());
  }

  const CREAM = oklab('#fff4e2');
  // One colour as it lies on the wool. Its edge belongs to the colour, not to
  // its place in the list, so an old wash keeps its shape while it moves up.
  function wash(hex) {
    const r = rng(hash(hex) + 11), wave = new Float32Array(WIDE), mark = new Float32Array(WIDE), tint = new Float32Array(WIDE);
    const parts = [[1, 0.55], [2, 0.45], [3, 0.30], [5, 0.12]].map(([n, a]) => [n, a * (0.7 + r() * 0.6), r() * TAU]);
    for (let i = 0; i < WIDE; i++) for (const [n, a, p] of parts) wave[i] += a * Math.sin(TAU * n * i / WIDE + p);
    // brush marks, two to eight texels wide, each with a rounded end and a tone of its own
    for (let i = 0; i < WIDE;) {
      const wide = 2 + Math.floor(r() * r() * 7), long = r() * r() - 0.3, tone = (r() - 0.5) * 0.045;
      for (let q = 0; q < wide && i < WIDE; q++, i++) {
        const c = (q + 0.5) / wide * 2 - 1;
        mark[i] = long - 0.30 * c * c + (r() - 0.5) * 0.10; tint[i] = tone + (r() - 0.5) * 0.018;
      }
    }
    // Nothing gloomy on this doll: dark colours are lifted, greys turn cocoa,
    // and a little of the cream shines through everything.
    const [l, a, b] = oklab(hex), grey = clamp(1 - Math.hypot(a, b) / 0.05, 0, 1);
    const lab = [0.5 * (l + 0.46 + Math.hypot(l - 0.46, 0.12)), a + 0.014 * grey, b + 0.028 * grey].map((v, i) => lerp(v, CREAM[i], 0.10));
    // from -> to: how high its edge stands and where it is going; amp: how much that edge wavers
    return { hex, lab, wave, mark, tint, from: -0.10, to: 0, amp0: 0.02, amp: 0.02, on: true };
  }

  function dyer(THREE) {
    const px = new Uint8Array(WIDE * HIGH * 4).fill(255), edge = new Float32Array(MOST), map = new THREE.DataTexture(px, WIDE, HIGH, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping;
    map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
    let washes = [], colors = null, k = 1, drawn = 0;
    // Wool drinks quickly at first, then slower and slower.
    const soaked = () => 1 - (1 - k) ** 2.4;

    // New colours rise from the hem and push the old ones up; one that goes
    // sinks under them (or, when none are left, out at the hem).
    function set(next, now) {
      if (colors && colors.length === next.length && colors.every((c, i) => c === next[i])) return;
      const e = soaked(), n = next.length, reach = j => (j < n ? COVER[n] * (1 - j / n) ** 0.86 : 0);
      const old = washes.map(w => ({ ...w, from: lerp(w.from, w.to, e), amp0: lerp(w.amp0, w.amp, e) })), going = [], kept = [];
      const sink = w => going.push(Object.assign(w, { to: n ? Math.min(w.from, COVER[n] - 0.28) : -0.14, amp: 0.02, on: false }));
      let i = 0;
      next.forEach((hex, j) => {
        const hit = old.findIndex((w, q) => q >= i && w.on && w.hex === hex);
        if (hit >= 0) { while (i < hit) sink(old[i++]); i++; }
        kept.push(Object.assign(hit < 0 ? wash(hex) : old[hit], { to: reach(j), amp: Math.min(0.095, (reach(j) - reach(j + 1)) * 0.55) }));
      });
      while (i < old.length) sink(old[i++]);
      washes = [...going.slice(n - MOST), ...kept]; colors = next; k = now ? 1 : 0; drawn = 0;
      if (now) paint();
    }
    function paint() {
      const e = soaked(), n = washes.length, grain = kit.grain;
      for (let i = 0; i < WIDE; i++) {
        for (let j = 0; j < n; j++) { const w = washes[j]; edge[j] = lerp(w.from, w.to, e) + w.wave[i] * lerp(w.amp0, w.amp, e) + w.mark[i] * FRAY; }
        for (let y = 0; y < HIGH; y++) {
          const v = y / (HIGH - 1), o = y * WIDE + i; let L = CREAM[0], a = CREAM[1], b = CREAM[2];
          for (let j = 0; j < n; j++) {
            const d = v - edge[j]; if (d >= SOFT) continue;
            const w = washes[j], q = d <= -SOFT ? 1 : 1 - smooth((d + SOFT) / (2 * SOFT));
            L = lerp(L, w.lab[0] + w.tint[i], q); a = lerp(a, w.lab[1], q); b = lerp(b, w.lab[2], q);
          }
          toBytes(L + grain[o], a, b, px, o * 4);
        }
      }
      map.needsUpdate = true;
      if (k >= 1) washes = washes.filter(w => w.on);
    }
    return {
      map,
      set: (next, now) => set(next, now || CALM),
      update(dt) {
        if (k >= 1) return;
        k = Math.min(1, k + dt / SOAK); drawn += dt;
        if (drawn >= 0.03 || k >= 1) { drawn = 0; paint(); }      // thirty times a second is plenty
      },
    };
  }

  // ---------- shared by all dolls ----------
  // Made with the first of them, kept for the life of the page.
  let kit = null;
  function common(THREE) {
    if (kit) return kit;
    const at = n => new THREE.Vector3(...BONES[n].slice(1)), r = rng(5);
    const skin = soften(new THREE.MeshLambertMaterial({ vertexColors: true }), null), shadow = H.blob(THREE, 1.12, 0.74);
    skin.userData.shared = shadow.geometry.userData.shared = shadow.material.userData.shared = true;
    kit = {
      doll: dollGeometry(THREE), cape: capeGeometry(THREE), knit: knitTexture(THREE), skin, shadow,
      // the unevenness of the wool, as a little more or less light
      grain: Float32Array.from({ length: WIDE * HIGH }, (_, i) => {
        const u = (i % WIDE) / WIDE, v = Math.floor(i / WIDE) / HIGH;
        return (r() - 0.5) * 0.016 + 0.016 * Math.sin(TAU * 2 * u + v * 9) * Math.sin(TAU * 3 * u - v * 7);
      }),
      still: new THREE.Matrix4(), inverse: NAMES.map(n => new THREE.Matrix4().makeTranslation(at(n).negate())),
      // which way arms and legs point at rest
      rest: Object.fromEntries([['armL', 'handL'], ['armR', 'handR'], ['legL', 'footL'], ['legR', 'footR']].map(([a, b]) => [a, at(b).sub(at(a)).normalize()])),
      // big enough for anything it does, on a bench too
      reach: new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.35),
    };
    return kit;
  }

  // ---------- poses ----------
  // One pose for the whole page: every doll writes its own into it, frame by
  // frame, starting from REST. Places are in the doll's space, angles in
  // radians; bow, lean and toe are positive forward (and toe up).
  const REST = {
    // the body: where it is, how it leans, turns and tips over, how far it stretches
    x: 0, y: 0, z: 0, lean: 0, turn: 0, roll: 0, tall: 1,
    // the head: down, sideways, cocked, and where it is carried
    bow: 0, look: 0, tilt: 0, hx: 0, hy: 0, hz: 0,
    // hands; feet and the angle of their toes
    lx: BONES.handL[1], ly: BONES.handL[2], lz: BONES.handL[3], rx: BONES.handR[1], ry: BONES.handR[2], rz: BONES.handR[3],
    flx: BONES.footL[1], fly: BONES.footL[2], flz: BONES.footL[3], fla: 0, frx: BONES.footR[1], fry: BONES.footR[2], frz: BONES.footR[3], fra: 0,
    // the face: eyes closed happily (^ ^) or to savour something, a blink, the mouth open, full cheeks
    joy: 0, calm: 0, shut: 0, open: 0, puffL: 0, puffR: 0,
    // the tail wagging, the cape over the knees, the daisy in its hands
    wag: 0, lap: 0, posy: 0,
    // a snack: how firmly it is held, where before the chest, how tipped, how near the lips; a hand on the cheek (-1 left, 1 right)
    keep: 0, gy: 0.405, gz: -0.425, ga: 0, near: 0, pat: 0,
  };
  const P = { ...REST }, WAS = { ...REST };
  const atLeast = (key, v) => { if (P[key] < v) P[key] = v; };
  // Up between a and b, there until c, down again by d.
  const hill = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
  // Hands and feet, k of the way toward a place.
  function left(k, x, y, z) { P.lx = lerp(P.lx, x, k); P.ly = lerp(P.ly, y, k); P.lz = lerp(P.lz, z, k); }
  function right(k, x, y, z) { P.rx = lerp(P.rx, x, k); P.ry = lerp(P.ry, y, k); P.rz = lerp(P.rz, z, k); }
  function hands(k, x, y, z) { left(k, -x, y, z); right(k, x, y, z); }

  // Every gesture: how long it takes, where it may happen, and what it adds to
  // the pose at p = 0..1 (s = the same in seconds). k fades it out when it is
  // cut short. Each starts and ends at nothing. (No prototype: the names come
  // over the network too, and 'constructor' is not a gesture.)
  const GESTURES = {
    __proto__: null,
    greet: { T: 1.15, seated: true, pose(p, k) {
      const up = hill(p, 0, 0.09, 0.10, 0.26) * k, bow = hill(p, 0.10, 0.38, 0.50, 0.90) * k;
      P.bow += 0.52 * bow - 0.12 * up; P.hy += 0.012 * up - 0.050 * bow; P.lean += 0.11 * bow; P.wag += bow;
      atLeast('joy', hill(p, 0.12, 0.24, 0.78, 0.92) * k);
      hands(0.35 * bow, 0.40, 0.36, 0.06);
    } },
    nod: { T: 3.1, seated: true, vary: g => { g.n = Math.random() < 0.5 ? 2 : 3; g.T = 0.3 + g.n * 0.98; }, pose(p, k, s, g) {
      const q = s / 0.98, down = q < g.n ? Math.sin(Math.PI * (q % 1)) ** 2 * k : 0;
      P.bow += 0.44 * down; P.hy -= 0.042 * down; P.lean += 0.045 * down; P.tilt += 0.07 * g.side * hill(p, 0, 0.2, 0.8, 1) * k;
      atLeast('calm', 1.4 * down);
    } },
    tiptoe: { T: 3.3, pose(p, k, s, g) {
      const up = hill(p, 0.02, 0.17, 0.80, 0.94) * k, land = hill(p, 0.90, 0.95, 0.95, 1) * k;
      const peep = Math.sin((p - 0.17) / 0.63 * TAU * 1.25) * hill(p, 0.17, 0.3, 0.68, 0.8) * k * g.side;      // to this side and to that
      P.y += 0.098 * up - 0.018 * land; P.tall += 0.035 * up - 0.05 * land; P.lean += 0.20 * up;
      P.roll += (0.035 * Math.sin(s * 8.5) - 0.05 * peep) * up;      // not quite steady
      P.hz -= 0.045 * up; P.hy += 0.022 * up; P.bow -= 0.13 * up; P.look += 0.30 * peep; P.tilt -= 0.12 * peep;
      P.fly += 0.045 * up; P.flz -= 0.035 * up; P.fla -= 0.72 * up; P.fry += 0.045 * up; P.frz -= 0.035 * up; P.fra -= 0.72 * up;
      hands(0.95 * up, 0.385, 0.40, 0.150);
    } },
    absorb: { T: 1.45, seated: true, walking: true, pose(p, k, s) {
      const on = hill(p, 0, 0.14, 0.66, 0.96) * k, dip = hill(p, 0.52, 0.60, 0.60, 0.68) * k;
      const jump = Math.sin(Math.PI * clamp((p - 0.62) / 0.26, 0, 1)) * k * (CALM ? 0.3 : 1);
      const shake = CALM ? 0 : Math.sin(s * 50) * hill(p, 0.04, 0.12, 0.40, 0.66) * k;
      P.roll += 0.050 * shake; P.turn += 0.05 * shake; P.tilt -= 0.05 * shake; P.bow -= 0.10 * on; P.hy += 0.014 * on; P.wag += 1.6 * on;
      P.tall += 0.045 * on - 0.05 * dip; P.y += 0.070 * jump; P.fly += 0.045 * jump; P.fry += 0.045 * jump;
      atLeast('joy', hill(p, 0.02, 0.1, 0.86, 0.98) * k);
      hands(0.85 * on, 0.36, 0.50 + 0.05 * jump, -0.15);
    } },
    flower: { T: 2.1, pose(p, k) {
      const down = hill(p, 0, 0.30, 0.52, 0.86) * k, up = hill(p, 0.74, 0.86, 0.90, 1) * k;
      P.y -= 0.075 * down; P.tall -= 0.13 * down; P.lean += 0.46 * down; P.bow += 0.16 * down - 0.10 * up; P.hy -= 0.02 * down;
      P.flx -= 0.03 * down; P.frx += 0.03 * down; P.wag += up;
      hands(hill(p, 0, 0.14, 0.56, 0.90) * k, lerp(0.075, 0.06, down), lerp(0.42, 0.235, down), lerp(-0.40, -0.47, down));
      P.posy = p < 0.44 ? hill(p, 0.02, 0.12, 1, 2) * k : 0;      // let go while the hands are down
      atLeast('joy', hill(p, 0.58, 0.68, 0.92, 1) * k);
    } },
    give: { T: 1.25, seated: true, pose(p, k) {
      const out = hill(p, 0, 0.16, 0.50, 0.92) * k;
      hands(out, 0.085, 0.545, -0.575); P.gy = lerp(P.gy, 0.533, out); P.gz = lerp(P.gz, -0.595, out); P.near *= 1 - out; P.pat *= 1 - out;      // whatever it holds is held out
      P.lean += 0.16 * out; P.bow += 0.08 * out; P.wag += out;
      atLeast('joy', hill(p, 0.2, 0.34, 0.80, 0.95) * k);
    } },
    take: { T: 1.8, seated: true, pose(p, k) {
      const out = hill(p, 0.02, 0.20, 0.54, 0.70) * k, hug = hill(p, 0.54, 0.70, 0.84, 1) * k;
      hands(Math.min(1, out + hug), lerp(0.125, 0.085, hug), lerp(0.51, 0.43, hug), lerp(-0.565, -0.385, hug));
      P.lean += 0.14 * out; P.bow -= 0.05 * out; P.tilt += 0.16 * hug; P.tall += 0.03 * hug; P.wag += 1.4 * hug;
      atLeast('open', 0.55 * out); atLeast('joy', hug);
    } },
  };

  // How a snack is eaten, by its type (hall-catalog.js): one round lasts T
  // seconds, `touch` are the moments it meets the lips (doll.onBite is called
  // then), `reach` how far up the snack they take it (`straw`: also how far to
  // the side), and pose(e) the pose e seconds into the round.
  const MEALS = {
    // two sips with the head back, then a contented sigh
    drink: { T: 4.0, touch: [0.62, 1.36], reach: 1, straw: true, pose(e) {
      const sip = hill(e, 0.46, 0.66, 0.90, 1.16) + hill(e, 1.20, 1.40, 1.62, 1.86), sigh = hill(e, 2.16, 2.3, 2.62, 2.86);
      P.near = hill(e, 0.12, 0.56, 1.72, 2.2); P.ga += 0.24 * P.near + 0.36 * sip; P.bow -= 0.13 * sip; P.puffL += 0.10 * sip; P.puffR += 0.10 * sip;
      P.tall += 0.022 * sigh; P.tilt += 0.10 * hill(e, 2.3, 2.6, 3.1, 3.5);
      atLeast('calm', hill(e, 0.46, 0.6, 1.72, 1.9)); atLeast('open', 0.45 * sigh); atLeast('joy', hill(e, 2.1, 2.26, 3.2, 3.42));
    } },
    // a snap, then chewing with full cheeks
    bite: { T: 3.1, touch: [0.50], reach: 0.9, pose(e) {
      const chew = hill(e, 0.72, 0.88, 2.42, 2.74), c = Math.sin(e * 14.5) * chew;
      P.near = hill(e, 0.10, 0.46, 0.62, 1.02); P.bow += 0.15 * hill(e, 0.34, 0.50, 0.56, 0.86) + 0.032 * c; P.hy += 0.005 * c; P.tall += 0.010 * c; P.roll += 0.03 * Math.sin(e * 3.6) * chew;
      P.puffL += 0.24 * chew + 0.10 * c; P.puffR += 0.24 * chew - 0.10 * c;
      atLeast('open', hill(e, 0.18, 0.40, 0.45, 0.53)); atLeast('open', 0.15 * chew + 0.13 * c); atLeast('joy', hill(e, 1.2, 1.38, 2.2, 2.4));
    } },
    // two licks, then a hand to the cheek: so sweet
    sweet: { T: 3.6, touch: [0.56, 1.16], reach: 0.74, pose(e, side) {
      const lick = hill(e, 0.42, 0.56, 0.60, 0.92) + hill(e, 1.02, 1.16, 1.20, 1.52), yum = hill(e, 1.76, 2.08, 2.96, 3.36);
      P.near = hill(e, 0.12, 0.50, 1.44, 1.86); P.bow += 0.10 * hill(e, 0.3, 0.5, 1.3, 1.6) - 0.15 * lick; P.tilt += 0.17 * side * yum; P.tall += 0.018 * yum; P.wag += yum; P.pat = side * yum;
      atLeast('open', 0.62 * lick); atLeast('calm', hill(e, 0.42, 0.54, 1.42, 1.56)); atLeast('joy', hill(e, 1.72, 1.9, 3.0, 3.2));
    } },
  };

  // ---------- one doll ----------
  // Something that follows late and swings past: s = [place, speed]. In small
  // steps, or it would run away on a slow phone.
  function spring(s, to, stiff, damp, dt) {
    for (let n = Math.ceil(dt / 0.02), h = dt / n; n > 0; n--) { s[1] += ((to - s[0]) * stiff - s[1] * damp) * h; s[0] += s[1] * h; }
    return s[0];
  }

  function make({ THREE, posing = false }) {
    const K = common(THREE), dye = dyer(THREE), root = new THREE.Group(), rig = new THREE.Group(), bone = {};
    for (const n of NAMES) {
      const [on, x, y, z] = BONES[n], over = BONES[on] || [null, 0, 0, 0], b = bone[n] = new THREE.Bone();
      b.position.set(x - over[1], y - over[2], z - over[3]); (bone[on] || rig).add(b);
    }
    const skeleton = new THREE.Skeleton(NAMES.map(n => bone[n]), K.inverse), wool = soften(new THREE.MeshLambertMaterial({ map: dye.map }), K.knit);
    function skinned(geometry, material) {
      const o = new THREE.SkinnedMesh(geometry, material); o.bind(skeleton, K.still); o.boundingSphere = K.reach;
      return o;
    }
    const shadow = K.shadow.clone();
    root.add(shadow, rig, skinned(K.doll, K.skin), skinned(K.cape, wool));
    // Where things are put on: hats and glasses round the head's centre, neck
    // pieces round the ring, a snack at the grip between the hands.
    const onHead = new THREE.Group(), onNeck = new THREE.Group(), grip = new THREE.Group();
    onHead.position.y = HY - NECK; onNeck.position.y = RIG.neck.y - HIP; bone.head.add(onHead); bone.body.add(onNeck, grip);

    const motion = { speed: 0, seat: 0 }, worn = { head: null, face: null, neck: null }, acts = [];
    let dressed = false, gone = false, top = 0, target = null;
    // moving about: how much it walks, runs and sits (0..1), the stride, the landing after a hop, the head's turn
    let t = Math.random() * 60, walk = 0, run = 0, stride = 0, sit = 0, seatY = H.SEAT_Y, land = 0, turning = 0, look = 0, fresh = true;
    // by itself: when it blinks next, and when it cocks its head or glances aside
    let blinkIn = 1 + Math.random() * 4, blink = 0, restless = 3 + Math.random() * 6, tiltTo = 0, tilt = 0, glanceTo = 0, glance = 0;
    // the snack: which it should have, the one in its hands, half its width and where the lips meet it; whether it eats, and how far it has got
    const tip = new THREE.Vector3();
    let wanted = null, held = null, wide = 0.07, meal = MEALS.bite, eating = false, course = false, eatT = 0, bites = 0, keep = 0, hungry = 0;
    // what hangs loose follows the body a moment late
    const loose = { roll: [0, 0], lean: [0, 0], y: [0, 0], turn: [0, 0] };
    let yaw = 0, wagT = 0;

    const doll = {
      root, onBite: null, setLook: look => setLook(look), play, hold, lookAt, update,
      setMotion(m) { motion.speed = m.speed || 0; motion.seat = m.seat || 0; },
      eat(on) { eating = !!on; if (!on) course = false; },
      height: () => top,
      dispose() {
        if (gone) return; gone = true;
        while (acts.length) acts.pop().done();
        for (const slot in worn) wear(slot, null);
        if (held) H.dispose(held.model);
        H.dispose(root); skeleton.dispose();
      },
    };

    // ---- what it wears and holds ----
    const itemOf = key => (key && H.items && window.hallItem ? window.hallItem(key) : null);
    function wear(slot, key, parent) {
      const item = itemOf(key); if (!item || item.slot !== slot) key = null;
      if ((worn[slot] ? worn[slot].key : null) === key) return;
      if (worn[slot]) { H.dispose(worn[slot].model); worn[slot] = null; }
      const model = key ? H.items.build(THREE, key) : null; if (!model) return;
      worn[slot] = { key, model, box: new THREE.Box3().setFromObject(model) }; parent.add(model);
    }
    function setLook(l, bare) {
      l = l || {}; dye.set(colorsOf(l), !dressed); dressed = !bare;
      wear('head', l.head, onHead); wear('face', l.face, onHead); wear('neck', l.neck, onNeck);
      top = HY + (worn.head ? Math.max(HD.ry, worn.head.box.max.y) : HD.ry + 0.085);      // the curl
    }
    // Only a wish: snack() puts the old one away first, then takes the new one out.
    function hold(key) { const item = itemOf(key); wanted = item && item.slot === 'snack' ? key : null; }
    function change() {
      if (held) { H.dispose(held.model); held = null; }
      const model = wanted ? H.items.build(THREE, wanted) : null; if (!model) { wanted = null; return; }
      const box = new THREE.Box3().setFromObject(model); held = { key: wanted, model };
      meal = MEALS[itemOf(wanted).type] || MEALS.bite; wide = clamp(box.max.x * 0.7, 0.052, 0.095);
      // The lips take it `reach` of the way up, on the side toward the face: the end of a straw, the rim of a cup.
      let n = 0, x = 0, z = -1; const y = box.max.y * meal.reach;
      model.traverse(o => {
        const p = o.isMesh ? o.geometry.attributes.position : null;
        for (let i = 0; p && i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.y - y) < 0.015) { n++; x += v.x; z = Math.max(z, v.z); } }
      });
      tip.set(n && meal.straw ? x / n : 0, y, n ? z : 0); grip.add(model);
    }
    function lookAt(x, z) { target = x == null || z == null ? null : { x, z }; }

    // ---- gestures ----
    const may = G => (!motion.seat || G.seated) && (motion.speed <= 0.05 || G.walking);
    function play(name) {
      const G = GESTURES[name]; if (gone || !G || !may(G)) return Promise.resolve();
      acts.forEach(cut);
      return new Promise(done => {
        const g = { G, t: 0, T: G.T, fade: 1, cut: false, side: Math.random() < 0.5 ? -1 : 1, done };
        if (G.vary) G.vary(g);
        acts.push(g);
      });
    }
    function cut(g) { if (!g.cut) { g.cut = true; g.done(); } }
    function gestures(dt) {
      for (let i = acts.length - 1; i >= 0; i--) {
        const g = acts[i]; if (!may(g.G)) cut(g);
        g.t += dt; if (g.cut) g.fade -= dt / 0.22;
        if (g.t >= g.T || g.fade <= 0) { acts.splice(i, 1); cut(g); } else g.G.pose(g.t / g.T, smooth(g.fade), g.t, g);
      }
    }

    // ---- by itself ----
    // Breathing, swaying a little, blinking; now and then it cocks its head or
    // glances to one side.
    function idle(dt) {
      const still = 1 - walk, calm = still * (CALM ? 0.4 : 1), breath = Math.sin(t * 1.9);
      P.tall += 0.011 * breath * still; P.hy += 0.007 * breath * still; P.ly += 0.006 * breath; P.ry += 0.006 * breath;
      if ((restless -= dt) <= 0) {
        const side = Math.random() < 0.5 ? -1 : 1, back = tiltTo || glanceTo, cock = Math.random() < 0.6;
        tiltTo = back ? 0 : side * (cock ? 0.20 : -0.06); glanceTo = back || cock ? 0 : side * 0.42;
        restless = back ? 3.5 + Math.random() * 7 : 1.1 + Math.random() * 1.5;
      }
      const free = target || acts.length ? 0 : 1;
      tilt = ease(tilt, tiltTo * free, 0.5, dt); glance = ease(glance, glanceTo * free, 0.5, dt);
      P.roll += 0.018 * Math.sin(t * 0.8) * calm; P.tilt += (tilt - 0.02 * Math.sin(t * 0.8 - 0.6)) * calm; P.look += glance * calm;
      if ((blinkIn -= dt) <= 0) { blink = 0.16; blinkIn = Math.random() < 0.18 ? 0.28 : 1.8 + Math.random() * 4.2; }      // sometimes twice
      if (blink > 0) { blink -= dt; P.shut = 1.5 * Math.sin(Math.PI * clamp(blink / 0.16, 0, 1)); }
    }
    // For the portrait: head a little to one side, mittens under the chin.
    function smiling() { P.tilt = 0.085; P.turn = 0.03; P.roll = -0.015; hands(1, 0.205, 0.648, -0.300); }

    // Waddling: the feet take turns, the body tips over the one that stands
    // and the arms go the other way. Running, the arms fly up like a toddler's.
    function stepping(dt) {
      stride += (0.95 + 0.82 * motion.speed) * TAU * dt * (motion.speed > 0.05 ? 1 : walk);
      const k = walk, s = Math.sin(stride), c = Math.cos(stride), twice = stride * 2;
      P.x += 0.016 * c * k; P.y += lerp(0.030, 0.050, run) * (0.5 - 0.5 * Math.cos(twice + 0.5)) * k;
      P.roll -= lerp(0.125, 0.095, run) * c * k; P.turn -= 0.13 * s * k; P.lean += lerp(0.055, 0.20, run) * k;
      P.tilt += 0.075 * Math.cos(stride - 0.7) * k; P.look += 0.09 * s * k; P.bow += (0.030 * Math.cos(twice) - lerp(0.018, 0.09, run)) * k;
      const far = lerp(0.135, 0.165, run) * k, lift = lerp(0.062, 0.085, run) * k;
      for (let q = -1; q <= 1; q += 2) {
        const a = q * s, up = Math.max(0, -q * c), toe = (0.30 * Math.max(0, -a) * up - 0.62 * Math.max(0, a) * (0.35 + 0.65 * up)) * k;
        if (q < 0) { P.flz += far * a; P.fly += lift * up; P.fla += toe; } else { P.frz += far * a; P.fry += lift * up; P.fra += toe; }
        const swing = -0.02 - q * lerp(0.115, 0.07, run) * s, high = lerp(0.352, 0.505, run) + lerp(0.018, 0.045, run) * Math.sin(twice + q);
        (q < 0 ? left : right)(k, q * lerp(0.392, 0.440, run), high, swing);
      }
    }
    // On the bench: legs straight out like any doll's, feet swinging.
    function sitting(k) {
      const swing = smooth(0.5 + Math.sin(t * 0.37) * 1.4) * (CALM ? 0.35 : 1), w = t * 4.1;
      P.lap = k; P.lean -= 0.05 * k; P.roll += 0.012 * Math.sin(w) * swing * k; hands(k, 0.262, 0.325, -0.225);
      for (let q = -1; q <= 1; q += 2) {
        const up = Math.sin(w + q * 1.57) * swing, x = q * (0.150 + 0.012 * swing), y = 0.180 + 0.030 * up, z = -0.440, toe = 1.18 + 0.34 * up;
        if (q < 0) { P.flx = lerp(P.flx, x, k); P.fly = lerp(P.fly, y, k); P.flz = lerp(P.flz, z, k); P.fla = lerp(P.fla, toe, k); }
        else { P.frx = lerp(P.frx, x, k); P.fry = lerp(P.fry, y, k); P.frz = lerp(P.frz, z, k); P.fra = lerp(P.fra, toe, k); }
      }
    }
    // Holding a snack before the chest, and taking it to the lips over and over.
    function snack(dt) {
      if ((held && held.key) !== wanted) { course = false; if (!keep) change(); }
      const has = !!held && held.key === wanted;
      // a meal starts from the beginning; one that was broken off comes to rest first
      if (has && eating && !course && !hungry) { course = true; eatT = bites = 0; }
      keep = clamp(keep + (has ? dt : -dt) / 0.3, 0, 1); hungry = clamp(hungry + (course ? dt : -dt) / 0.35, 0, 1);
      if (hungry) { const k = smooth(hungry); Object.assign(WAS, P); mouthful(dt); for (const q in P) P[q] = lerp(WAS[q], P[q], k); }
      P.keep = smooth(keep);
    }
    function mouthful(dt) {
      eatT += dt;
      const round = Math.floor(eatT / meal.T), e = eatT - round * meal.T; meal.pose(e, round % 2 ? -1 : 1);
      let n = round * meal.touch.length; while (n < (round + 1) * meal.touch.length && e >= meal.touch[n % meal.touch.length]) n++;      // touches so far
      while (course && bites < n) { const i = bites++; if (doll.onBite) doll.onBite(i); }
    }

    // ---- every frame ----
    function update(dt) {
      dt = clamp(dt || 0, 0, 0.1); t += dt; Object.assign(P, REST);
      walk = ease(walk, motion.speed > 0.05 && !motion.seat ? 1 : 0, 0.24, dt); if (walk < 0.004) walk = 0;
      run = ease(run, smooth((motion.speed - 2.8) / 0.8), 0.35, dt);
      if (fresh && dt) { fresh = false; if (motion.seat) sit = 1; }      // it was sitting there when we came in
      const before = sit; sit = clamp(sit + (motion.seat ? dt : -dt) / 0.42, 0, 1); if (motion.seat) seatY = motion.seat;
      land = sit !== before && (sit === 0 || sit === 1) ? 1 : Math.max(0, land - dt / 0.3);      // the hop is over: a soft landing

      if (posing) smiling(); else idle(dt);
      if (walk) stepping(dt);
      if (sit) sitting(smooth(sit));
      if (wanted || held) snack(dt);
      gestures(dt);
      const hop = sit < 1 ? Math.sin(Math.PI * sit) : 0;
      P.tall += 0.05 * hop - 0.10 * Math.sin(Math.PI * land) * land; P.fly += 0.03 * hop; P.fry += 0.03 * hop; hands(0.7 * hop, 0.42, 0.50, -0.02);
      const to = target ? clamp(turnTo(heading(root.position.x, root.position.z, target.x, target.z), root.rotation.y), -0.96, 0.96) : 0;
      turning = ease(turning, to, 0.25, dt); look = ease(look, turning, 0.25, dt); P.look += look; P.tilt -= look * 0.10; P.turn += look * 0.14;

      body(hop); face(); if (held) carry(); limbs(); trailing(dt); dye.update(dt);
    }

    const v = new THREE.Vector3(), into = new THREE.Matrix4();
    let rise = 0;      // how much higher than at rest the shoulders are
    function body(hop) {
      const slim = 1 / Math.sqrt(P.tall), down = smooth(sit); rise = (P.tall - 1) * (BONES.armL[2] - HIP);
      rig.position.y = (seatY - RIG.body.bottom) * down + 0.15 * hop;
      bone.body.position.set(P.x, HIP + P.y, P.z); bone.body.rotation.set(-P.lean, P.turn, P.roll, 'YXZ');
      bone.trunk.scale.set(slim, P.tall, slim); onNeck.position.y = (RIG.neck.y - HIP) * P.tall;
      bone.head.position.set(P.hx, (NECK - HIP) * P.tall + P.hy, P.hz); bone.head.rotation.set(-P.bow, P.look, P.tilt, 'YXZ');
      // the shadow: on the floor, or on the bench, where there is less room for it
      const s = 1 - 0.35 * hop - 1.6 * Math.max(0, P.y - 0.04);
      shadow.scale.set(s * (1 - 0.28 * down), s * (1 - 0.42 * down), 1); shadow.position.y = K.shadow.position.y + (sit > 0.5 ? seatY : 0);
    }
    function face() {
      // open eyes, or the same two arcs for a laugh (^ ^) and, upside down, for savouring something
      const glad = P.joy >= P.calm, arcs = smooth((Math.max(P.joy, P.calm) - 0.35) / 0.3), laugh = glad ? arcs : 0;
      const seen = arcs > 0.99 ? 0 : 1, eye = Math.max(0.02, (1 - arcs) * clamp(1 - P.shut, 0.10, 1)) * seen, wide = (1 + 0.12 * (1 - eye) * (1 - arcs)) * seen;
      bone.eyeL.scale.set(wide, eye, seen); bone.eyeR.scale.set(wide, eye, seen);
      bone.arcs.scale.set(arcs < 0.01 ? 0 : 1, arcs, arcs < 0.01 ? 0 : 1); bone.arcs.rotation.z = glad ? 0 : Math.PI;
      const open = P.open > 0.12 ? Math.min(1, P.open) : 0, there = open ? 1 : 0;
      bone.mouth.scale.set((0.55 + 0.45 * open) * there, (0.25 + 0.75 * open) * there, there); bone.smile.scale.setScalar(open ? 0 : 1 + 0.28 * laugh);
      bone.cheekL.scale.setScalar(1 + P.puffL + 0.05 * laugh); bone.cheekR.scale.setScalar(1 + P.puffR + 0.05 * laugh);
    }
    // The snack stands before the chest or meets the lips, wherever the head is
    // turned, and the hands go along; one may lie on a cheek instead.
    const ofHead = (x, y, z) => v.set(x, y - NECK, z).applyEuler(bone.head.rotation).add(bone.head.position);      // a point of the head, from the body
    const from = new THREE.Vector3();
    function carry() {
      const k = P.keep, at = grip.position, r = grip.rotation, up = HIP - rise;
      r.set(P.ga, P.look * P.near, 0, 'YXZ'); grip.scale.setScalar(Math.max(0.01, k)); at.set(0, P.gy - up, P.gz);
      if (P.near) at.lerp(ofHead(0, HY - 0.094, -0.366).sub(from.copy(tip).applyEuler(r)), P.near);
      const x = wide * Math.cos(r.y), z = wide * Math.sin(r.y);
      left(k, at.x - x, at.y + up + 0.012, at.z + z + 0.02); right(k, at.x + x, at.y + up + 0.012, at.z - z + 0.02);
      if (P.pat < 0) { ofHead(-0.285, HY - 0.225, -0.265); left(-P.pat * k, v.x, v.y + up, v.z); }
      if (P.pat > 0) { ofHead(0.285, HY - 0.225, -0.265); right(P.pat * k, v.x, v.y + up, v.z); }
    }
    // Limbs are rubber: the near bone only points at the hand or foot, and the
    // skin between the two stretches.
    function aim(limb, end) { bone[limb].quaternion.setFromUnitVectors(K.rest[limb], v.copy(end).sub(bone[limb].position).normalize()); }
    function limbs() {
      const { armL, armR, handL, handR, footL, footR, posy } = bone;
      armL.position.y = armR.position.y = BONES.armL[2] - HIP + rise;
      handL.position.set(P.lx, P.ly - HIP + rise, P.lz); aim('armL', handL.position); handL.quaternion.copy(armL.quaternion);
      handR.position.set(P.rx, P.ry - HIP + rise, P.rz); aim('armR', handR.position); handR.quaternion.copy(armR.quaternion);
      footL.position.set(P.flx, P.fly, P.flz); footL.rotation.x = P.fla; footR.position.set(P.frx, P.fry, P.frz); footR.rotation.x = P.fra;
      bone.body.updateMatrix(); into.copy(bone.body.matrix).invert();      // the feet stand in the rig, the legs hang on the body
      aim('legL', v.copy(footL.position).applyMatrix4(into)); aim('legR', v.copy(footR.position).applyMatrix4(into));
      posy.position.set((P.lx + P.rx) / 2, P.ly - HIP + rise + 0.02, (P.lz + P.rz) / 2); posy.rotation.x = 0.35 * P.posy; posy.scale.setScalar(P.posy);
    }
    // What trails behind the body: the hem, the strings, the curl, the tail.
    function trailing(dt) {
      const { hem, lap, bow, curl, tail } = bone, spin = dt > 0 ? clamp(turnTo(root.rotation.y, yaw) / dt, -9, 9) : 0; yaw = root.rotation.y; wagT += dt * (4 + 14 * Math.min(1, P.wag));
      const roll = spring(loose.roll, P.roll, 150, 9, dt) - P.roll, lean = spring(loose.lean, P.lean + motion.speed * 0.02, 120, 9, dt) - P.lean;
      const y = spring(loose.y, P.y + P.hy, 260, 11, dt) - P.y - P.hy, turn = spring(loose.turn, spin * 0.035, 90, 8, dt);
      hem.rotation.set(clamp(-lean * 1.4, -0.3, 0.3), clamp(-turn * 0.8, -0.3, 0.3), clamp(roll * 1.5, -0.3, 0.3)); hem.position.x = clamp(-roll * 0.12, -0.03, 0.03);
      lap.position.set(0, BONES.lap[2] - BONES.trunk[2] + 0.075 * P.lap, BONES.lap[3] - 0.020 * P.lap); lap.rotation.x = 0.35 * P.lap;
      bow.scale.setScalar(worn.neck ? 0 : 1); bow.rotation.set(clamp(-lean * 3.2 - y * 2, -0.25, 0.7), 0, clamp(roll * 4 - turn, -0.6, 0.6));
      curl.scale.setScalar(worn.head ? 0 : 1); curl.rotation.set(clamp(-lean * 3 + y * 2, -0.7, 0.7), 0, clamp(roll * 5 - turn * 1.4, -0.7, 0.7));
      tail.position.x = Math.sin(wagT) * 0.020 * Math.min(1.4, P.wag) - clamp(turn * 0.05, -0.03, 0.03); tail.rotation.set(clamp(y * 4, -0.5, 0.5), 0, clamp(roll * 3, -0.5, 0.5));
    }

    setLook({}, true); update(0);
    // for the portrait: how high and how wide it is with what it wears
    const breadth = () => Math.max(HD.rx, ...['head', 'face'].map(q => (worn[q] ? Math.max(worn[q].box.max.x, -worn[q].box.min.x) : 0)));
    return { doll, top: () => top, breadth };
  }

  // ---------- the portrait ----------
  // Behind the head: a pastel that goes with the cape. The head is cream, so
  // yellows and oranges, and no colour at all, are answered with a pale sky.
  function backdrop(THREE, colors) {
    const [, a, b] = colors.map(oklab).reduce((x, y) => (Math.hypot(y[1], y[2]) >= Math.hypot(x[1], x[2]) ? y : x), [0, 0, 0]);
    let hue = Math.atan2(b, a), vivid = Math.min(0.075, Math.hypot(a, b) * 0.62);
    if (vivid < 0.02 || (hue > 0.62 && hue < 2.0)) { hue = -2.3; vivid = 0.05; }
    const pastel = (light, k) => { const c = [0, 0, 0]; toBytes(light, vivid * k * Math.cos(hue), vivid * k * Math.sin(hue), c, 0); return `rgb(${c})`; };
    const c = H.util.canvas(256, 256), g = c.getContext('2d'), glow = g.createRadialGradient(128, 118, 20, 128, 128, 182);
    glow.addColorStop(0, pastel(0.955, 0.45)); glow.addColorStop(0.55, pastel(0.90, 0.85)); glow.addColorStop(1, pastel(0.845, 1.1));
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, depthTest: false, depthWrite: false })); mesh.renderOrder = -10;
    return mesh;
  }

  async function portrait({ THREE, renderer, look, size = 512 }) {
    // Drawn twice as big on the hall's own renderer, which gets everything back
    // as it was. The target is marked the way three.js marks a headset's: then
    // the very shaders of the canvas are used, encoding and blending included,
    // and the colours come out the same as in the hall.
    const N = size * 2, px = new Uint8Array(N * N * 4), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
    const target = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); target.isXRRenderTarget = true;
    const { doll, top, breadth } = make({ THREE, posing: true }), back = backdrop(THREE, colorsOf(look)), before = renderer.getRenderTarget(), auto = renderer.autoClear;
    try {
      doll.setLook(look); doll.update(0); doll.root.rotation.y = Math.PI - 0.10;      // its face to the camera
      // From the chest to the top of whatever it wears; a wide brim may lose its edge.
      const low = 0.36, half = Math.max(0.535, (top() + 0.05 - low) / 2, breadth() * 0.92), far = half / Math.tan(cam.fov * Math.PI / 360);
      cam.position.set(0, low + half + 0.12, far); cam.lookAt(0, low + half, 0);
      back.position.z = -far - 4; back.scale.setScalar(2.02 * half * (far + 4) / far); cam.add(back);
      H.addLight(THREE, scene); scene.add(doll.root, cam);
      renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
    } finally {
      renderer.setRenderTarget(before); renderer.autoClear = auto; target.dispose(); H.dispose(back); doll.dispose();
    }
    if (px[3] !== 255) throw new Error('Hall.doll: the portrait could not be drawn');      // the backdrop is opaque: nothing came back
    const big = H.util.canvas(N, N), small = H.util.canvas(size, size), g = small.getContext('2d');
    big.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), N, N), 0, 0);
    g.imageSmoothingQuality = 'high'; g.translate(0, size); g.scale(1, -1); g.drawImage(big, 0, 0, size, size);      // WebGL counts rows from the bottom
    return new Promise((done, fail) => small.toBlob(b => (b ? done(b) : fail(new Error('Hall.doll: the portrait could not be encoded'))), 'image/jpeg', 0.9));
  }
})(window.Hall);
