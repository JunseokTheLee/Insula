// Hall.treatModels — what js/hall-treats.js puts into the room that has a body
// of its own (2026-12-26): the cookie and the kitten that come along, the cloud
// under somebody who floats, the flowers that come up where somebody walks, and
// the ribbon between two who have eaten together. Needs hall-core.js.
//
//   const models = Hall.treatModels.create({ THREE, root, calm })
//   models.cookies(list) · models.kittens(list) · models.clouds(list)       every frame, whoever is there now
//       cookie: [{ x, y, z, pitch, yaw, roll, size }]
//       kitten: [{ x, z, yaw, size, step, go, sit, t, coat }]   step: how far its legs have got, go: 0 stands … 1 trots,
//               sit: 0 up … 1 sitting, t: its own clock, coat: 0, 1, 2
//       cloud:  [{ x, y, z, size, color }]
//   models.flower() -> { bloom, stalk }     two geometries for instanced meshes, one metre high; the bloom is white, to be
//       tinted. Its face looks up and toward +z
//   models.ribbons(list, camera)            [{ a, b, k, t, colors }]    a, b: { x, y, z }; k: how much of it is there (0 … 1);
//       colors: two of the one's snack, two of the other's
//
// COST. Everything is instanced: a cookie, a cloud or four parts of a kitten
// are as many draw calls for twelve people as for one, and all ribbons are one.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth } = H.util;
  const MOST = 24;                     // of each at once: more people than a room holds
  H.treatModels = { create };

  // The cookie: round as a wheel, with the doll's own eyes and cheeks, on two
  // feet. Like everything here it looks toward -z, the floor is at y = 0.
  function cookie(THREE) {
    const s = H.sculpt(THREE), y = 0.19, up = { rx: Math.PI / 2 };
    s.cyl(0, y, 0, 0.128, 0.128, 0.050, 0xecbd82, up); s.ring(0, y, 0, 0.126, 0.026, 0xdba062, up);
    for (const [x, h, r] of [[-0.062, 0.082, 0.019], [0.040, 0.092, 0.017], [0.098, 0.050, 0.013], [0.030, -0.088, 0.018], [-0.050, -0.078, 0.014]])
      for (const z of [-0.026, 0.026]) s.ball(x, y + h, z, r, r, 0.012, 0x6b4129, { seg: 8 });
    for (const q of [-1, 1]) {
      s.ball(q * 0.040, y + 0.012, -0.030, 0.014, 0.021, 0.008, 0x3d2a22, { seg: 10 }); s.ball(q * 0.072, y - 0.016, -0.028, 0.017, 0.011, 0.005, 0xff9d8a, { seg: 10 });
      s.ball(q * 0.050, 0.032, -0.010, 0.032, 0.030, 0.042, 0xdba062, { seg: 10 });
    }
    return s.geometry();
  }

  // The kitten, in four parts that turn about where they are joined on. A
  // little ginger tabby with white socks; the instance's colour makes it
  // creamier or browner.
  const FUR = 0xf8c07c, MARK = 0xe29a4e, MILK = 0xfff4e2, INK = 0x3f2c22, ROSE = 0xff9d8a;
  const KITTEN = {
    // about its middle
    body(s) {
      const striped = (x, y, z) => (y < -0.45 ? MILK : y > 0.1 && Math.sin(z * 7.5 + 0.6) > 0.35 ? MARK : FUR);
      s.ball(0, 0, 0.004, 0.064, 0.060, 0.100, null, { seg: 16, paint: striped }); s.ball(0, -0.006, -0.060, 0.050, 0.052, 0.046, null, { seg: 12, paint: (x, y, z) => (z < -0.35 && y < 0.35 ? MILK : FUR) });
    },
    // about the neck
    head(s) {
      s.ball(0, 0.030, -0.022, 0.092, 0.078, 0.076, null, { seg: 18, paint: (x, y, z) => (y > 0.45 && z < 0.45 && Math.abs(Math.sin(x * 9)) < 0.32 ? MARK : FUR) });
      s.ball(0, 0.006, -0.082, 0.036, 0.025, 0.020, MILK, { seg: 10 }); s.ball(0, 0.016, -0.102, 0.0085, 0.006, 0.005, ROSE, { seg: 6 });
      for (const q of [-1, 1]) {
        s.cone(q * 0.056, 0.106, -0.014, 0.031, 0.058, FUR, { rz: -q * 0.30, seg: 8 }); s.cone(q * 0.056, 0.101, -0.026, 0.018, 0.040, ROSE, { rz: -q * 0.30, seg: 6 });
        s.ball(q * 0.041, 0.032, -0.088, 0.0125, 0.0165, 0.007, INK, { seg: 8 }); s.ball(q * 0.0375, 0.039, -0.0945, 0.0042, 0.0050, 0.003, 0xffffff, { seg: 5 });
        s.ball(q * 0.064, 0.010, -0.074, 0.013, 0.0085, 0.005, ROSE, { seg: 6 });
      }
    },
    // from the joint down to the paw: 0.09
    leg(s) { s.cyl(0, -0.036, 0, 0.0215, 0.0185, 0.072, FUR, { seg: 8 }); s.ball(0, -0.076, -0.005, 0.0225, 0.0150, 0.0265, MILK, { seg: 8 }); },
    // from its root, up and back, the tip a little forward
    tail(s) { s.tube([[0, 0, 0], [0, 0.034, 0.034], [0, 0.082, 0.050], [0, 0.128, 0.034]], 0.0145, null, { seg: 6, along: 10, paint: (x, y) => (y > 0.098 ? MILK : Math.sin(y * 95) > 0.4 ? MARK : FUR) }); s.ball(0, 0.129, 0.033, 0.0150, 0.0150, 0.0150, MILK, { seg: 6 }); },
  };
  const COATS = ['#ffffff', '#fff1dc', '#f2d6c0'];

  function cloud(THREE) {
    const s = H.sculpt(THREE);
    for (const [x, y, z, r, h] of [[0, 0.02, 0, 0.27, 0.105], [-0.24, -0.005, 0.06, 0.17, 0.088], [0.25, 0, 0.02, 0.17, 0.092], [0.04, -0.01, 0.23, 0.17, 0.082], [-0.06, -0.005, -0.24, 0.17, 0.086], [0.20, -0.02, -0.18, 0.13, 0.070], [-0.20, -0.02, -0.15, 0.13, 0.070]])
      s.ball(x, y, z, r, h, r, null, { seg: 10, paint: (a, b) => (b > 0.1 ? 0xffffff : b > -0.45 ? 0xf3ebe6 : 0xe2d5cd) });
    return s.geometry();
  }

  // Five petals like little spoons round a golden button; a stalk and two leaves.
  // Few triangles: a walk of twenty seconds is a hundred of them.
  function flower(THREE) {
    const TILT = 0.95, at = [], normals = [], c = Math.cos(TILT), s = Math.sin(TILT), top = 0.84;
    const put = (x, y, z) => { at.push(x, top + y * c - z * s, y * s + z * c); normals.push(0, c, s); };      // the face, made lying flat, leans toward +z
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, rim = [[0.05, -0.05], [0.22, -0.155], [0.36, -0.10], [0.40, 0], [0.36, 0.10], [0.22, 0.155], [0.05, 0.05]].map(([r, w]) => [Math.cos(a) * r - Math.sin(a) * w, 0.10 * r, Math.sin(a) * r + Math.cos(a) * w]);
      for (let k = 1; k < rim.length - 1; k++) for (const q of [rim[0], rim[k + 1], rim[k]]) put(...q);
    }
    const bloom = new THREE.BufferGeometry(); bloom.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); bloom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    bloom.setAttribute('color', new THREE.Float32BufferAttribute(at.map(() => 1), 3));
    const m = H.sculpt(THREE); m.cyl(0, top / 2, 0, 0.018, 0.024, top, 0x86b356, { seg: 3, open: true }); m.add(new THREE.SphereGeometry(1, 6, 3), 0xffc83d, 0, top + 0.035 * c, 0.035 * s, { scale: [0.105, 0.060, 0.105], rx: TILT });
    for (const q of [-1, 1]) m.add(new THREE.CircleGeometry(1, 4), 0x9cc765, q * 0.13, 0.26, 0, { scale: [0.15, 0.060, 1], rz: q * 0.7, rx: -0.4 });
    return { bloom, stalk: m.geometry() };
  }

  const SEGMENTS = 24, STRIPES = 5, WIDTH = 0.17, LINES = 8;      // of a ribbon; how many of them at once

  function create({ THREE, root, calm }) {
    const M = new THREE.Matrix4(), N = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), K = new THREE.Color(), WHITE = new THREE.Color('#ffffff');
    // Not H.matt itself: that one is drawn uninstanced all over the room, and would change its program at every turn.
    let fur = null; const matt = () => fur || (fur = Object.assign(H.matt(THREE).clone(), { side: THREE.DoubleSide }));
    const crowds = {};
    function crowd(name, make, most = MOST) {
      if (crowds[name]) return crowds[name];
      const m = crowds[name] = new THREE.InstancedMesh(make(THREE), matt(), most); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, WHITE); root.add(m); return m;
    }
    const seen = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
    const none = names => { for (const n of names) if (crowds[n]) seen(crowds[n], 0); };
    const placed = (out, x, y, z, pitch, yaw, roll, sx, sy = sx, sz = sx) => out.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(sx, sy, sz));

    function cookies(list) {
      below('cookie', list.map(f => ({ x: f.x, z: f.z, r: 0.17 * f.size * (1 - 1.5 * f.y) })));
      if (!list.length) { none(['cookie']); return; }
      const m = crowd('cookie', cookie), n = Math.min(MOST, list.length); for (let i = 0; i < n; i++) { const f = list[i]; m.setMatrixAt(i, placed(M, f.x, f.y, f.z, f.pitch, f.yaw, f.roll, Math.max(1e-3, f.size))); m.setColorAt(i, WHITE); }
      seen(m, n);
    }

    function kittens(list) {
      below('kitten', list.map(f => ({ x: f.x, z: f.z, r: 0.17 * f.size })));
      if (!list.length) { none(['body', 'head', 'leg', 'tail']); return; }
      const part = name => crowd(name, T => { const s = H.sculpt(T); KITTEN[name](s); return s.geometry(); }, name === 'leg' ? 4 * MOST : MOST), m = { body: part('body'), head: part('head'), leg: part('leg'), tail: part('tail') }, n = Math.min(MOST, list.length);
      for (let i = 0; i < n; i++) {
        const f = list[i], k = smooth(f.sit), go = f.go * (1 - k), w = f.step, bob = 0.010 * Math.abs(Math.sin(w)) * go, breath = calm ? 0 : 0.0025 * Math.sin(f.t * 2.4) * (1 - go);
        placed(M, f.x, 0, f.z, 0, f.yaw, 0, Math.max(1e-3, f.size)); K.set(COATS[f.coat % COATS.length]);
        const set = (mesh, at, ...place) => { mesh.setMatrixAt(at, placed(N, ...place).premultiply(M)); mesh.setColorAt(at, K); };
        set(m.body, i, 0, lerp(0.112, 0.104, k) + bob, lerp(0, 0.022, k), 0.80 * k + 0.05 * Math.sin(w * 2) * go, 0, 0.06 * Math.sin(w) * go, 1, 1 + breath * 8, 1);
        const look = calm ? 0 : 0.34 * Math.sin(f.t * 0.7) * Math.sin(f.t * 0.23) * k, tilt = calm ? 0 : 0.12 * Math.sin(f.t * 0.9) * k;
        set(m.head, i, 0, lerp(0.150, 0.196, k) + bob * 1.4 + breath, lerp(-0.092, -0.052, k), 0.06 * Math.sin(w * 2 + 0.6) * go + 0.10 * k, look, tilt, 1);
        for (let l = 0; l < 4; l++) {
          const side = l % 2 ? 1 : -1, hind = l > 1, swing = 0.62 * Math.sin(w + (l === 0 || l === 3 ? 0 : Math.PI)) * go;
          if (hind) set(m.leg, i * 4 + l, side * lerp(0.036, 0.058, k), lerp(0.090, 0.028, k) + bob, lerp(0.062, 0.050, k), lerp(swing, 1.42, k), -side * 0.22 * k, 0, 1, lerp(1, 0.95, k), 1);
          else set(m.leg, i * 4 + l, side * lerp(0.036, 0.028, k), lerp(0.090, 0.124, k) + bob, lerp(-0.056, -0.058, k), swing, 0, 0, 1, lerp(1, 1.36, k), 1);
        }
        const wag = calm ? 0 : 0.30 * Math.sin(f.t * (1.7 + 3 * go));
        set(m.tail, i, 0, lerp(0.128, 0.040, k) + bob, lerp(0.082, 0.082, k), lerp(-0.12, 1.05, k), 0.5 * k, wag + 0.5 * k, 1);
      }
      seen(m.body, n); seen(m.head, n); seen(m.leg, n * 4); seen(m.tail, n);
    }

    // Soft shadows on the floor, below all of them together: somebody on a cloud would not be seen to fly without.
    let shade = null; const under = {}, dim = () => { const o = H.blob(THREE, 1, 1, 0.55), g = o.geometry; g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, o.material, MOST); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; root.add(m); return m; };
    function below(who, list) {      // [{ x, z, r }]
      under[who] = list; const all = Object.values(under).flat().slice(0, MOST); if (!all.length) { if (shade) shade.visible = false; return; }
      if (!shade) shade = dim(); shade.count = all.length; shade.visible = true; all.forEach((o, i) => shade.setMatrixAt(i, placed(M, o.x, 0.012, o.z, 0, 0, 0, Math.max(1e-3, 2 * o.r)))); shade.instanceMatrix.needsUpdate = true;
    }
    function clouds(list) {
      below('cloud', list.map(f => ({ x: f.x, z: f.z, r: 0.40 * f.size }))); if (!list.length) { none(['cloud']); return; }
      const m = crowd('cloud', cloud), n = Math.min(MOST, list.length); for (let i = 0; i < n; i++) { const f = list[i]; m.setMatrixAt(i, placed(M, f.x, f.y, f.z, 0, f.yaw || 0, 0, Math.max(1e-3, f.size))); m.setColorAt(i, K.set(f.color).lerp(WHITE, 0.45)); }
      seen(m, n);
    }

    // ---- the ribbon ----
    // Five stripes: the one's two colours, cream between, the other's two. It
    // hangs in a bow over the way between the two, turned so that its broad
    // side is always seen, and ripples.
    let line = null; const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3();
    function band() {
      const g = new THREE.BufferGeometry(), n = LINES * (SEGMENTS + 1) * STRIPES * 2, index = [];
      for (let l = 0; l < LINES; l++) for (let i = 0; i < SEGMENTS; i++) for (let s = 0; s < STRIPES; s++) { const o = (l * (SEGMENTS + 1) + i) * STRIPES * 2 + s * 2, u = o + STRIPES * 2; index.push(o, u, o + 1, o + 1, u, u + 1); }
      for (const k of ['position', 'color']) { const a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
      g.setIndex(index); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m); return m;
    }
    function ribbons(list, camera) {
      const n = Math.min(LINES, list.length); if (!n) { if (line) line.visible = false; return; }
      if (!line) line = band(); const at = line.geometry.attributes.position, tint = line.geometry.attributes.color;
      const point = (r, u, out) => { const h = Math.sin(Math.PI * u); return out.set(lerp(r.a.x, r.b.x, u), lerp(r.a.y, r.b.y, u) + h * r.high + (calm ? 0 : 0.045 * h * Math.sin(u * 9 - r.t * 2.6)), lerp(r.a.z, r.b.z, u)); };
      for (let l = 0; l < n; l++) {
        const r = list[l]; r.high = (0.16 + 0.07 * Math.min(4, Math.hypot(r.a.x - r.b.x, r.a.z - r.b.z))) * smooth(r.k); const wide = WIDTH * smooth(r.k), stripes = [r.colors[0], r.colors[1], '#fff6e4', r.colors[3], r.colors[2]].map(c => { K.set(c); return [K.r, K.g, K.b]; });
        for (let i = 0; i <= SEGMENTS; i++) {
          const u = i / SEGMENTS; point(r, u, A); point(r, u < 1 ? u + 0.02 : 0.98, B); T.copy(B).sub(A);
          V.copy(camera.position).sub(A); W.crossVectors(T, V).normalize(); if (W.y < 0) W.negate();
          const w = wide * (0.45 + 0.55 * smooth(Math.min(u, 1 - u) * 6));
          for (let s = 0; s < STRIPES; s++) for (const e of [0, 1]) {
            const o = ((l * (SEGMENTS + 1)) + i) * STRIPES * 2 + s * 2 + e, off = (0.5 - (s + e) / STRIPES) * w; at.setXYZ(o, A.x + W.x * off, A.y + W.y * off, A.z + W.z * off); tint.setXYZ(o, ...stripes[s]);
          }
        }
      }
      at.needsUpdate = tint.needsUpdate = true; line.geometry.setDrawRange(0, n * SEGMENTS * STRIPES * 6); line.visible = true;
    }
    return { cookies, kittens, clouds, ribbons, flower: () => flower(THREE), material: matt };
  }
})(window.Hall);
