// Hall.items — a 3D model for every key in hall-catalog.js (2026-12-24).
// Needs hall-core.js and hall-catalog.js.
//
// Hall.items.build(THREE, key[, { picture }]) -> THREE.Object3D, or null for an unknown key
//   Each model is built round the point it is attached to (Hall.RIG), y up,
//   the doll's face toward -z:
//     slot 'head', 'face'  origin = the CENTRE of the head ellipsoid
//                          (radii RIG.head.rx/ry/rz), so a hat sits at about y = +ry
//                          and glasses at z = about -rz, at the height of RIG.eye.y
//     slot 'neck'          origin = the centre of the neck ring (radius RIG.neck.r)
//     slot 'bracelet'      origin = the middle of the RIGHT wrist (RIG.wrist), y up the arm
//                          toward the shoulder, -z the front, +x away from the body. The skin is
//                          an oval, RIG.wrist.at(y) = [rx, rz] = about [0.080, 0.091]; stay within
//                          y -0.022..0.022
//     slot 'watch'         the same on the LEFT wrist: there -x is away from the body, which is
//                          where the dial belongs. (Not mirrored: a dial stays a dial.)
//     slot 'hands'         a glove for the RIGHT hand; the doll makes the left one of it, mirrored.
//                          origin = the middle of the hand (RIG.hand), y up the arm; the fingertips
//                          are at y = RIG.hand.tip (-0.06), the skin at RIG.hand.at(y). About 0.012
//                          thick. Bracelet and watch are worn over it: from y 0.03 up at most 0.008.
//                          It bends with the arm. k.thumb = its colour where a thumb is put up; null: no
//                          thumb of its own (a glove without fingers); left out: the colour at the tip
//     slot 'waist'         origin = the middle of the waist (RIG.waist), a true circle of radius
//                          RIG.waist.at(y), the buckle toward -z; stay within y -0.035..0.05
//     slot 'back'          origin = the neck's ring, like 'neck' (RIG.back). A cape: hangs down behind
//                          (+z), no lower than y = RIG.back.hem, nowhere further round to the sides than
//                          RIG.back.wide radians from straight behind, or the arms go through it; only
//                          its collar goes all the way round, at y -0.055..0, at most 0.02 off the body so
//                          that a scarf lies over it. Cloth 0.015-0.05 off the body (Hall.items.more's onBack
//                          makes room for the tail). Closed on the side toward the body. It hangs from y -0.05
//                          and swings below that: the doll does it, the model is made at rest
//     The five of them are sewn onto the bones, all five of a doll together one mesh for each
//     material: use k (matt or gloss) and k.glass, no k.food. Aim at 1,200 triangles
//     (bracelet, watch, one glove), 1,800 (belt, cape).
//     slot 'snack'         origin = the grip; the snack stands up along +y, 0.16-0.24 m
//                          tall so that it can be made out from the camera
//     slot 'cat'           origin = the middle of its underside: it is put down on the
//                          floor, 0.14-0.20 m long, its front toward -z
//   Models come out of Hall.sculpt: one mesh, one draw call. A second mesh
//   only where something shines, is see-through (lenses, glass) or gets eaten.
//   Geometry and materials are made the first time a key is asked for (a few
//   milliseconds) and shared from then on (userData.shared, so Hall.dispose
//   leaves them alone); every call returns meshes of its own, for next to
//   nothing: build again rather than clone().
//   model.userData.food: the part of a cat's treat that gets less while it is
//   eaten (the tuna in its tin, the milk, the cream, what lies on a dish), a
//   mesh whose origin is the point it shrinks to: scale it from 1 down to 0.
//   Without it (the dried fish) the whole thing is eaten: scale the model.
//   picture: the thing by itself, for tools/hall-items-sheet.js — without what
//   only holds it on a doll, the arms of glasses straight. Made anew each time,
//   and the caller's to dispose of.
// Hall.items.keys() -> the keys that have a model; the sheet tool compares them
//   with the catalog.
// Hall.items.more((M, T) => { … })   models from another file (hall-items2.js): M.<key> = k => { … } as
//   below; T: the shapes and colours of this one. T.picture: true while the picture sheet is made
//
// A new item: its line at the END of hall-catalog.js, M.<key> = k => { … }
// below (k is the kit, whose shapes are described where they are made), then
// tools/hall-items-sheet.js for its picture. Aim at 3,000 triangles or fewer.
"use strict";
(function (H) {
  const TAU = Math.PI * 2, PI = Math.PI, { sin, cos, abs, min, max, round, sqrt, hypot, sign } = Math;
  const { lerp, clamp, smooth, rng } = H.util;
  const R = H.RIG.head, E = H.RIG.eye, N = H.RIG.neck, B = H.RIG.body;
  // The head is wider than it is deep. Things spun round it use the mean
  // radius and are stretched back into its oval by EX and EZ.
  const RM = sqrt(R.rx * R.rz), EX = R.rx / RM, EZ = R.rz / RM;

  H.items = { build, keys: () => Object.keys(M) };

  // ---------- colours ----------
  // The hall is a bright, warm room: soft clear colours, and cocoa where
  // something is called black.
  const C = {
    leaf: 0x8fab43, leafDeep: 0x6f9a45, stem: 0x7d9a40,
    red: 0xe25a4e, rose: 0xe26a80, coral: 0xf59a78, pink: 0xffa5b2, blush: 0xffc9ca, berry: 0xc9536c,
    sky: 0x86d0fb, blue: 0x5a9ce0, navy: 0x5468a3, mint: 0xa4e2cc, violet: 0xa98be0, lilac: 0xcfb8f0,
    yellow: 0xffcf4d, butter: 0xffdc85, daisy: 0xffb930, gold: 0xf3b83e, cocoa: 0x74503f,
    ink: 0x5e4840, cream: 0xfff0d2, white: 0xfffaf1,
  };
  // Colours are mixed as plain sRGB numbers: quick, and what the eye expects.
  const ch = (c, i) => (c >> i) & 255;
  const mix = (a, b, t) => (round(lerp(ch(a, 16), ch(b, 16), t)) << 16) | (round(lerp(ch(a, 8), ch(b, 8), t)) << 8) | round(lerp(ch(a, 0), ch(b, 0), t));
  const tone = (c, k) => (k < 1 ? mix(0, c, k) : mix(c, 0xffffff, k - 1));
  // paint for sculpt: from colour a at height y0 to b at y1.
  const fade = (a, b, y0, y1) => (x, y) => mix(a, b, smooth((y - y0) / (y1 - y0)));

  // ---------- where the head is ----------
  // A point on the head: `a` = azimuth from the face round to the doll's
  // right (+x), `t` = angle down from the crown, `up` = metres off the skin.
  const onHead = (a, t, up = 0) => { const q = sin(t); return [(R.rx + up) * q * sin(a), (R.ry + up) * cos(t), -(R.rz + up) * q * cos(a)]; };
  // The mean radius of the head at height y.
  const girth = y => RM * sqrt(max(0, 1 - (y / R.ry) ** 2));

  // ---------- profiles ----------
  // Rounds the corners of a polyline: each is replaced by a curve that starts
  // r before it. A third number in a point is its own r; 0 = a hard edge.
  // Gentle bends (under 25 degrees) get one cut, or none (under 14).
  function soft(pts, r = 0.02, n = 3) {
    const out = [pts[0].slice(0, 2)];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], own = b.length > 2 ? b[2] : r;
      if (!own) { out.push([b[0], b[1]], [b[0], b[1]]); continue; }
      const la = hypot(a[0] - b[0], a[1] - b[1]) || 1e-6, lc = hypot(c[0] - b[0], c[1] - b[1]) || 1e-6, d = min(own, la * 0.49, lc * 0.49);
      const bend = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (la * lc), m = bend > 0.97 ? 0 : bend > 0.906 ? 1 : n;
      if (!m) { out.push([b[0], b[1]]); continue; }
      const p = [lerp(b[0], a[0], d / la), lerp(b[1], a[1], d / la)], q = [lerp(b[0], c[0], d / lc), lerp(b[1], c[1], d / lc)];
      for (let j = 0; j <= m; j++) {
        const w = j / m, i0 = (1 - w) ** 2, i1 = 2 * w * (1 - w), i2 = w * w; out.push([i0 * p[0] + i1 * b[0] + i2 * q[0], i0 * p[1] + i1 * b[1] + i2 * q[1]]);
      }
    }
    out.push(pts[pts.length - 1].slice(0, 2));
    return out;
  }
  // The outline of a dome h high: from the full radius (1) in to 0. e < 1
  // is boxier, > 1 more pointed.
  const dome = (h, n = 7, e = 0.9) => Array.from({ length: n }, (_, i) => {
    const a = (i + 1) / n * PI / 2; return i === n - 1 ? [0, h] : [cos(a) ** e, h * sin(a) ** e];
  });
  const ngon = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
  const heart = (s, n = 28) => ngon(n, a =>
    [s * 1.0032 * sin(a) ** 3, s * 0.066 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]).reverse();
  const star = (r, inner = 0.5, n = 5, m = 1) => ngon(n * 2 * m, (a, i) => {
    const q = (i / m) % 2, f = lerp(1, inner, q > 1 ? 2 - q : q) * r; return [sin(a) * f, cos(a) * f];
  }).reverse();
  // The outline of a flower of radius 1, n round petals of m points each:
  // [azimuth, radius, how far out on its petal (0..1)].
  const petals = (n, m = 6) => {
    const half = PI / n, c = 1 / (1 + sin(half)), q = 1 - c, out = [];
    for (let p = 0; p < n; p++) for (let i = 0; i < m; i++) {
      const f = lerp(-1.92, 1.92, (i - 1) / (m - 2)), x = c + q * cos(f), y = q * sin(f);
      out.push(i ? [half * (2 * p + 1) + Math.atan2(y, x), hypot(x, y), (1 + cos(f)) / 2] : [half * 2 * p, c * cos(half), 0]);
    }
    return out;
  };
  // The angle down from the crown at which the head is y high.
  const ang = y => Math.acos(clamp(y / R.ry, -1, 1));
  // How far round an azimuth is from the face (0) toward the back (π).
  const away = a => abs(((a + PI) % TAU) - PI);

  // ---------- the kit ----------
  // Hall.sculpt with more shapes. Everything ends up in one mesh.
  function kit(THREE) {
    const s = H.sculpt(THREE), alpha = [], k = { THREE, alpha, material: 'matt', glass: null };
    k.add = (geo, color, x, y, z, o = {}) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) alpha.push(typeof o.alpha === 'function' ? o.alpha(p.getX(i), p.getY(i), p.getZ(i)) : o.alpha == null ? 1 : o.alpha);
      s.add(geo, color, x, y, z, o); return k;
    };
    k.geometry = () => s.geometry();
    k.ball = (x, y, z, rx, ry, rz, color, o = {}) => k.add(new THREE.SphereGeometry(1, o.seg || 16, max(5, round((o.seg || 16) * 0.6))), color, x, y, z,
      { ...o, scale: [rx, ry, rz] });
    // A bead: few triangles, for the small and many.
    k.bead = (x, y, z, r, color, o = {}) => k.ball(x, y, z, r, r, r, color, { seg: 9, ...o });

    // Parts made in their own space, then placed together.
    k.group = (x, y, z, o, make) => { const g = kit(THREE); make(g); return k.stamp(g, x, y, z, o); };
    k.stamp = (g, x, y, z, o = {}) => {
      const geo = g.geometry(), c = geo.attributes.color, t = new THREE.Color(); let i = 0;
      // sculpt.add asks paint once per vertex, in order: that is how the colours come along.
      s.add(geo, null, x, y, z, { ...o, paint: () => t.fromBufferAttribute(c, i++) }); for (const a of g.alpha) alpha.push(a);
      return k;
    };
    // The turn that points a part's own +y along n, after spinning it round y.
    k.aim = (n, spin = 0) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(...n).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
      const e = new THREE.Euler().setFromQuaternion(q); return { rx: e.x, ry: e.y, rz: e.z };
    };

    // Parts made around (0, 0, 0) and put on the doll. sit(): on the skin of
    // the head at (a, t), `up` metres off it; their +y points away from it and
    // their -z up to the crown. pin(): on something round, at azimuth a,
    // radius r and height y; their +z looks outward, `lean` radians up.
    k.sit = (a, t, up, spin, make) => {
      const p = onHead(a, t, up), y = new THREE.Vector3(p[0] / R.rx ** 2, p[1] / R.ry ** 2, p[2] / R.rz ** 2).normalize(),
        z = new THREE.Vector3(0, -1, 0).addScaledVector(y, y.y);
      if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
      const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z.normalize()), y, z));
      return k.group(...p, { rx: e.x, ry: e.y, rz: e.z }, g => g.group(0, 0, 0, { ry: spin }, make));
    };
    k.pin = (a, r, y, lean, make) => k.group(sin(a) * r * EX, y, -cos(a) * r * EZ, { ry: PI - a }, g => g.group(0, 0, 0, { rx: lean }, make));

    // A sheet of nu x nv quads through f(u, v) -> [x, y, z], u and v 0..1,
    // smoothly shaded. Seen from its front, v runs up and u to the left.
    // loop: the ends of u meet; closed: those of v do. A colour may be
    // (u, v, i, j) => colour: one per quad, for crisp patterns; o.tint is the
    // same per point, for soft ones. A row whose points are repeated is a hard edge.
    k.surf = (nu, nv, f, color, o = {}) => {
      const w = o.loop ? nu : nu + 1, n = w * (nv + 1), P = new Float32Array(n * 3), A = new Float32Array(n * 3), tri = [], tint = [];
      for (let j = 0, q = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const p = f(i / nu, j / nv); P[q++] = p[0]; P[q++] = p[1]; P[q++] = p[2]; }
      const face = (a, b, c, col) => {
        a *= 3; b *= 3; c *= 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-16) return;
        for (const i of [a, b, c]) { A[i] += x; A[i + 1] += y; A[i + 2] += z; }
        tri.push(a / 3, b / 3, c / 3); tint.push(col);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const i1 = o.loop ? (i + 1) % nu : i + 1, a = j * w + i, b = j * w + i1, c = b + w, d = a + w;
        const col = typeof color === 'function' ? color((i + 0.5) / nu, (j + 0.5) / nv, i, j) : color; if (col == null && !o.paint && !o.tint) continue;
        if (o.flip) { face(a, b, d, col); face(b, c, d, col); } else { face(a, d, b, col); face(b, d, c, col); }
      }
      if (o.closed) for (let i = 0, q = nv * w * 3; i < w * 3; i++) A[i] = A[q + i] = A[i] + A[q + i];
      // Where a whole row is one point (a pole), its vertices share a normal.
      for (const j of [0, nv]) {
        const q = j * w * 3; let same = true, x = 0, y = 0, z = 0;
        for (let i = 0; i < w; i++) {
          if (abs(P[q + i * 3] - P[q]) + abs(P[q + i * 3 + 1] - P[q + 1]) + abs(P[q + i * 3 + 2] - P[q + 2]) > 1e-6) same = false;
          x += A[q + i * 3]; y += A[q + i * 3 + 1]; z += A[q + i * 3 + 2];
        }
        if (same) for (let i = 0; i < w; i++) { A[q + i * 3] = x; A[q + i * 3 + 1] = y; A[q + i * 3 + 2] = z; }
      }
      for (const col of new Set(tint)) {
        const map = new Int32Array(n).fill(-1), src = [], pos = [], nor = [], idx = [];
        for (let t = 0; t < tint.length; t++) if (tint[t] === col) for (let e = 0; e < 3; e++) {
          const v = tri[t * 3 + e];
          if (map[v] < 0) {
            map[v] = src.length;
            src.push(v);
            pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
            const l = hypot(A[v * 3], A[v * 3 + 1], A[v * 3 + 2]) || 1; nor.push(A[v * 3] / l, A[v * 3 + 1] / l, A[v * 3 + 2] / l);
          }
          idx.push(map[v]);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
        let t = 0; const tinted = () => { const v = src[t++]; return o.tint((v % w) / nu, Math.floor(v / w) / nv); };
        k.add(g, col, o.x || 0, o.y || 0, o.z || 0, o.tint ? { ...o, paint: tinted } : o);
      }
      return k;
    };
    // Spins a profile [[r, y], …] — from the lower outside edge up and in to
    // the top — round the head's oval (o.circle: a true circle). Azimuth 0 is
    // the face, a quarter turn the doll's right. warp(x, y, z, a, i) bends it.
    k.turn = (pts, color, o = {}) => {
      const ex = o.circle ? 1 : EX, ez = o.circle ? 1 : EZ, m = pts.length - 1;
      return k.surf(o.seg || 32, m, (u, v) => {
        const a = u * TAU, i = round(v * m), x = sin(a) * pts[i][0] * ex, y = pts[i][1], z = -cos(a) * pts[i][0] * ez;
        return o.warp ? o.warp(x, y, z, a, i) : [x, y, z];
      }, color, { ...o, loop: true });
    };
    // Cloth that follows the head: from its edge — edge(a) = the angle down
    // from the crown at azimuth a — to the top, up(a, w) off the skin (w 0 at
    // the edge, 1 on top). The edge is rolled in to the skin.
    k.hood = (edge, up, color, o = {}) => {
      const rows = (o.rows || 9) + 4, LIP = [[-0.2, -0.1], [0.55, 0.1], [0.9, 0.5], [0.55, 0.9]], U = typeof up === 'function' ? up : () => up,
        T = typeof edge === 'function' ? edge : () => edge;
      return k.surf(o.seg || 32, rows, (u, v) => {
        const a = u * TAU, j = round(v * rows), t = T(a); let p;
        if (j < 4) {
          const h = U(a, 0); p = onHead(a, t + LIP[j][0] * h * 2, LIP[j][1] * h);
        } else { const q = (j - 4) / (rows - 4); p = onHead(a, t * (1 - q), U(a, q)); }
        return o.warp ? o.warp(...p, a, j < 4 ? 0 : (j - 4) / (rows - 4)) : p;
      }, color, { ...o, loop: true });
    };
    // A rounded rod through points; r: a number, or t => radius along it.
    // open: no cap on its first end (a sack, a sock).
    k.rod = (pts, r, color, o = {}) => {
      const closed = !!o.closed, line = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.5);
      const n = o.along || max(4, pts.length * 4), F = line.computeFrenetFrames(n, closed),
        at = Array.from({ length: n + 1 }, (_, i) => line.getPointAt(i / n)), rr = typeof r === 'function' ? r : () => r;
      const END = [[0, -1], [0.75, -0.66]], skip = o.open ? 2 : 0, rows = closed ? n : n + 4;
      return k.surf(o.seg || 7, rows - skip, (u, v) => {
        const j = round(v * (rows - skip)) + skip, i = closed ? j : clamp(j - 2, 0, n), rad = rr(i / n);
        const c = closed || (j > 1 && j < rows - 1) ? [1, 0] : j < 2 ? END[j] : [END[rows - j][0], -END[rows - j][1]];
        const p = at[i], t = F.tangents[i], e = F.normals[i], b = F.binormals[i];
        const a = -u * TAU, x = cos(a) * rad * c[0], y = sin(a) * rad * c[0], l = rad * c[1];
        return [p.x + t.x * l + e.x * x + b.x * y, p.y + t.y * l + e.y * x + b.y * y, p.z + t.z * l + e.z * x + b.z * y];
      }, color, { ...o, loop: true });
    };
    // A flat band through points, w wide and h thick (numbers or t => …);
    // out(x, y, z) = the way its broad side looks, by default away from the axis.
    // notch: how deep the swallowtail at its far end is.
    k.strap = (pts, w, h, color, o = {}) => {
      const closed = !!o.closed, line = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), n = o.along || max(4, pts.length * 4);
      const fw = typeof w === 'function' ? w : () => w, fh = typeof h === 'function' ? h : () => h, out = o.out || ((x, y, z) => [x, 0, z]);
      const at = Array.from({ length: n + 1 }, (_, i) => {
        const t = closed ? (i % n) / n : i / n, p = line.getPointAt(t), d = line.getTangentAt(t), q = new THREE.Vector3(...out(p.x, p.y, p.z, t));
        q.addScaledVector(d, -q.dot(d)).normalize();
        return { p, q, side: new THREE.Vector3().crossVectors(d, q), d };
      });
      const rows = closed ? n : n + 2, S = [[1, 0], [0.86, 0.8], [0, 1], [-0.86, 0.8], [-1, 0], [-0.86, -0.8], [0, -1], [0.86, -0.8]];
      return k.surf(8, rows, (u, v) => {
        const j = round(v * rows), i = closed ? j : clamp(j - 1, 0, n), g = at[i], e = !closed && (j === 0 || j === rows) ? 0 : 1, a = S[round(u * 8) % 8],
          x = a[0] * fw(i / n) / 2 * (e || 0.9), y = a[1] * fh(i / n) / 2 * e;
        const l = (e ? 0 : (j ? 1 : -1) * fh(i / n) * 0.4) + (o.notch && j >= rows - 1 ? (abs(a[0]) - 0.5) * o.notch : 0);
        return [g.p.x + g.side.x * x + g.q.x * y + g.d.x * l, g.p.y + g.side.y * x + g.q.y * y + g.d.y * l, g.p.z + g.side.z * x + g.q.z * y + g.d.z * l];
      }, color, { ...o, loop: true });
    };
    // A cushion with the outline pts ([x, y], …, anticlockwise from +z), d
    // thick. edge: 1 = a pillow, 0.4 = a biscuit.
    k.puff = (pts, d, color, o = {}) => {
      const e = o.edge || 1, rows = o.rows || 6, cx = o.cx || 0, cy = o.cy || 0;
      return k.surf(pts.length, rows, (u, v) => {
        const p = pts[round(u * pts.length) % pts.length], f = v * PI, q = sin(f) ** e, c = cos(f);
        return [cx + (p[0] - cx) * q, cy + (p[1] - cy) * q, -sign(c) * abs(c) ** e * d / 2 + (o.bend ? o.bend(p[0] * q, p[1] * q) : 0)];
      }, color, { ...o, loop: true, flip: !o.flip });
    };
    // A box with round edges.
    k.block = (x, y, z, w, h, d, r, color, o = {}) => {
      const g = new THREE.BoxGeometry(2, 2, 2, 5, 5, 5), p = g.attributes.position, q = g.attributes.normal, half = [w / 2, h / 2, d / 2],
        rr = min(r, w / 2, h / 2, d / 2);
      // The five steps of each side: two for the round edge, one long, two again.
      const step = [-1, -0.6, -0.2, 0.2, 0.6, 1], ang = [0, 0.42, 1];
      for (let i = 0; i < p.count; i++) {
        const v = [p.getX(i), p.getY(i), p.getZ(i)], c = [], m = [];
        for (let e = 0; e < 3; e++) {
          const j = step.findIndex(t => abs(t - v[e]) < 1e-3), near = min(j, 5 - j), sg = j < 3 ? -1 : 1;
          c[e] = sg * (half[e] - rr); m[e] = sg * (near > 1 ? 0 : 1 - ang[near]);
        }
        const l = hypot(...m) || 1; p.setXYZ(i, c[0] + m[0] / l * rr, c[1] + m[1] / l * rr, c[2] + m[2] / l * rr); q.setXYZ(i, m[0] / l, m[1] / l, m[2] / l);
      }
      return k.add(g, color, x, y, z, o);
    };
    // A round patch that lies on the sheet f (as given to surf) at (u, v), r
    // metres big and `up` metres proud of it: dots, prints, buttons.
    // o.lobes makes a flower of it.
    k.spot = (f, u, v, r, color, up = 0.004, o = {}) => {
      const e = 1e-3, V = p => new THREE.Vector3(...p), len = (du, dv) => V(f(u + du, v + dv)).distanceTo(V(f(u - du, v - dv))) / (2 * e) || 1,
        ru = r / len(e, 0), rv = r / len(0, e);
      const at = (a, b) => {
        const p = V(f(a, b)), du = V(f(a + e, b)).sub(p), dv = V(f(a, b + e)).sub(p), n = dv.cross(du).normalize(); return [p, o.flip ? n.negate() : n];
      };
      const out = o.lobes ? petals(o.lobes) : ngon(o.seg || 12, a => [a, 1]);
      return k.surf(out.length, o.rows || (o.lobes ? 1 : 2), (q, w) => {
        const [a, far] = out[round(q * out.length) % out.length], s = (1 - w) * far, [p, n] = at(u + cos(a) * s * ru, v + sin(a) * s * rv);
        p.addScaledVector(n, w ? up : up * 0.3); return [p.x, p.y, p.z];
      }, color, { ...o, loop: true, flip: !!o.flip });
    };

    // ---------- things that turn up on many items ----------
    // A leaf from the origin up along +y, its face toward +z and -z. fold: a
    // crease down the middle; bend: its tip leans toward -z; arc: toward +x.
    k.leaf = (L, W, color, o = {}) => k.surf(o.seg || 12, o.rows || 9, (u, v) => {
      const a = u * TAU, w = W * sin(PI * v ** (o.belly || 0.72)) ** lerp(0.72, o.tip || 1.3, v), x = cos(a) * w;
      const d = (o.thick || W * 0.42) * sqrt(max(0, 1 - (2 * v - 1) ** 4)), c = o.arc || 0, q = Math.atan(2 * c * v);
      const z = sin(a) * d * (0.55 + 0.45 * abs(cos(a))) - (o.fold || 0) * abs(x) - (o.bend || 0) * L * v * v;
      return [x * cos(q) + c * L * v * v, L * v * (1 - 0.3 * c * c * v * v) - x * sin(q), z];
    }, color, { loop: true, paint: o.paint, ...o.at });
    // A flower lying flat, facing +y: n round petals in one piece and a heart
    // (none if it has no colour). thick, heart: shares of r; cup: how far the
    // petals rise outward; back: closed underneath, for one that is seen from there.
    k.flower = (r, n, color, heartColor, o = {}) => {
      const out = petals(n), cup = o.cup || 0, rows = [[0.14, 0.5], [0.6, 1], [0.94, 0.62], [1, 0], ...(o.back ? [[0.14, -0.15]] : [])];
      k.surf(out.length, rows.length - 1, (u, v) => {
        const [a, far, mid] = out[round(u * out.length) % out.length], [q, h] = rows[round(v * (rows.length - 1))];
        const rad = r * q * lerp(1, far, min(1, q * 1.15));
        return [sin(a) * rad, r * (h * (o.thick || 0.26) * (0.4 + 0.6 * mid) + cup * q * q), -cos(a) * rad];
      }, color, { loop: true, paint: o.paint, flip: true });
      if (heartColor != null) k.ball(0, r * (o.thick || 0.26) * 0.55, 0, r * (o.heart || 0.3), r * 0.24, r * (o.heart || 0.3), heartColor, { seg: 9 });
      return k;
    };
    // One full loop of a ribbon bow, from the knot at the origin out to L.
    k.loop = (L, W, D, color, o = {}) => {
      const TM = 0.6, folds = o.pleat == null ? 0.45 : o.pleat, f = (u, v) => {
        // Half the rows open the loop, the other half close its round end.
        const a = u * TAU, t = v < 0.5 ? v * 2 * TM : TM + (1 - TM) * sin((v - 0.5) * PI), cap = v < 0.5 ? 1 : cos((v - 0.5) * PI);
        const h = W * (v < 0.5 ? 0.3 + 0.7 * sin(v * PI) ** 1.15 : cap ** 0.85), y = sin(a), pleat = max(0, 1 - t / 0.7);
        const d = D * (0.5 + 0.5 * sin(PI / 2 * min(1, t / 0.5))) * cap ** 0.7 * (1 - folds * pleat * (0.5 + 0.5 * cos(y * PI * 3)));
        return [L * t, y * h + (o.lift || 0) * L * t * t, sign(cos(a)) * abs(cos(a)) ** 0.8 * d];
      };
      k.surf(o.seg || 14, o.rows || 8, f, color, { loop: true, paint: o.paint });
      return f;
    };
    // A bow in the plane z = 0: two loops, a knot, two tails. wrap turns its
    // ends back toward +z, for one that is worn round something.
    k.bow = (o) => {
      const { L = 0.2, W = 0.1, D = 0.05, color, knot = tone(color, 0.86), tail = 0, lift = 0.12, tilt = 0, wrap = 0, seg, rows } = o;
      for (const side of [-1, 1]) {
        k.group(0, 0, 0, { ry: side < 0 ? PI + wrap : -wrap, rz: side * tilt }, g => {
          const f = g.loop(L, W, D, null, { lift, seg, rows, paint: x => mix(tone(color, 0.74), color, smooth(x / (L * 0.45))) });
          if (o.dots) dots(g, f, o.dots);
        });
        if (tail)
          k.group(side * L * 0.06, -W * 0.2, 0, { rz: side * (o.spread == null ? 0.5 : o.spread) },
            g => g.tail(tail, o.tailW || W * 0.62, tone(color, 0.93), o));
      }
      return k.ball(0, 0, 0, L * (o.knotW || 0.17), W * 0.5, D * 0.95, knot, { seg: 11 });
    };
    function dots(g, f, d) { for (const [u, v, r] of d.at) g.spot(f, u, v, r, d.color, 0.004, { seg: 10 }); }
    // The hanging end of a ribbon: from the origin down, wavy, with a notch.
    k.tail = (L, W, color, o = {}) => k.surf(8, 7, (u, v) => {
      const a = u * TAU, t = 1 - v, x = cos(a), w = W * (0.45 + 0.55 * smooth(t * 1.6)) / 2, notch = t > 0.99 ? (1 - abs(x)) * W * 0.55 : 0;
      const sway = sin(t * PI * 1.6) * (o.wave == null ? min(0.02, L * 0.12) : o.wave) + (o.out || 0) * t * t;
      return [x * w, -L * t + notch, sin(a) * min(0.012, W * 0.2) * (0.6 + 0.4 * abs(x)) + sway];
    }, color, { loop: true });
    return hatter(k);
  }

  // Shapes several hats are made of, part of every kit.
  function hatter(k) {
    // A hat with a crown and a brim, its foot y above the head's middle.
    // crown: [[share of the foot's radius, height above the foot, own rounding], …] up to the
    // middle of the top; brim: how far it stands out; lift(a, q): how much it
    // rises toward its edge (q 0..1); dent(x, y, z, a): dimples in the crown;
    // band: [height, colour].
    k.hat = o => {
      const y0 = o.y == null ? 0.17 : o.y, r = o.r || girth(y0) + 0.014, th = o.thick || 0.022, w = o.brim, C0 = o.crown;
      const under = [[r - 0.03, y0 - th * 0.5, 0], [r + w * 0.5, y0 - th * 0.5]], edge = [[r + w, y0 - th * 0.5, th * 0.5], [r + w, y0 + th * 0.5, th * 0.5]],
        over = [[r + w * 0.66, y0 + th * 0.5], [r + w * 0.33, y0 + th * 0.5], [r * C0[0][0] + 0.002, y0 + th * 0.5, 0.02]];
      const up = C0.map(([q, h, own]) => (own == null ? [r * q, y0 + h] : [r * q, y0 + h, own]));
      const pts = soft([...under, ...edge, ...over, ...up], o.round == null ? 0.03 : o.round, o.steps || 2);
      const warp = (x, y, z, a, i) => {
        const q = clamp((hypot(x / EX, z / EZ) - r) / w, 0, 1.1); if (q > 0 && y < y0 + 0.06 && o.lift) y += o.lift(a, q);
        return o.dent && y > y0 + 0.06 ? o.dent(x, y, z, a) : [x, y, z];
      };
      k.turn(pts, o.color, { seg: o.seg || 32, warp, paint: o.paint });
      if (o.band)
        k.belt(h => {
          const c = C0, i = max(0, c.findIndex(p => p[1] >= h) - 1), a = c[i], b = c[min(i + 1, c.length - 1)];
          return r * lerp(a[0], b[0], clamp((h - a[1]) / (b[1] - a[1] || 1), 0, 1));
        }, y0 + th * 0.5, o.band[0], o.band[1], o.band[2] || 0.009, o.seg);
      return { y0, r };
    };
    // A band hugging a crown whose radius at height h above y is at(h).
    k.belt = (at, y, h, color, out = 0.009, seg = 32) => k.turn(soft([[at(0) - 0.004, y - 0.002, 0], [at(0) + out, y + 0.002, 0.006],
      [at(h / 2) + out, y + h / 2], [at(h) + out, y + h - 0.002, 0.006], [at(h) - 0.004, y + h + 0.002, 0]], 0.006, 1), color, { seg });
    // The peak of a cap: a crescent standing out from the front of the head,
    // thin where it runs out at the temples.
    k.visor = (y, half, len, color, o = {}) => {
      const { thick = 0.026, up = 0.02, rise = 0, curl = 0.05 } = o, base = girth(y) + up;
      const S = [[0, -1], [0.45, -1], [0.88, -1], [0.97, -0.6], [1, 0], [0.97, 0.6], [0.88, 1], [0.45, 1], [0, 1]];
      return k.surf(22, S.length - 1, (u, v) => {
        const [q, side] = S[round(v * (S.length - 1))], t = 1 - 2 * u, a = t * half, p = max(0, 1 - abs(t) ** 2.4) ** 0.6;
        const rad = base - 0.03 * (1 - p), l = len * p * q, dx = sin(a) * 0.35, n = hypot(dx, 1);
        return [sin(a) * rad * EX + dx / n * l, y + rise * q * p - curl * t * t + side * thick / 2 * min(1, p * 1.6), -cos(a) * rad * EZ - l / n];
      }, color, { ...o, flip: true });
    };
    // Something fluffy: a ball whose skin is all small tufts; a ring of it.
    k.fluff = (x, y, z, r, color, o = {}) => {
      const nu = o.seg || 16, nv = o.rows || 11, amp = o.amp || 0.085, rnd = rng(o.seed || 7),
        h = Array.from({ length: (nu + 1) * (nv + 1) }, () => rnd() * 2 - 1);
      return k.surf(nu, nv, (u, v) => {
        const a = u * TAU, t = (1 - v) * PI, i = round(u * nu) % nu, j = round(v * nv);
        const q = r * (1 + (j === 0 || j === nv ? 0 : ((i + j) % 2 ? 0.45 : -0.45) + h[j * nu + i] * 0.75) * amp);
        return [x + sin(a) * sin(t) * q, y + cos(t) * q * (o.squash || 1), z - cos(a) * sin(t) * q];
      }, color, { loop: true, paint: o.paint });
    };
    k.fluffRing = (rad, y, r, color, o = {}) => {
      const nu = o.seg || 40, rnd = rng(5), h = Array.from({ length: nu * 8 }, () => rnd() * 2 - 1);
      return k.surf(nu, 8, (u, v) => {
        const a = u * TAU, b = -PI / 2 + v * TAU, i = round(u * nu) % nu, j = round(v * 8) % 8;
        const q = r * (1 + ((i + j) % 2 ? 0.05 : -0.05) + h[j * nu + i] * 0.07), d = rad + cos(b) * q;
        return [sin(a) * d * EX, y + sin(b) * q * (o.tall || 1), -cos(a) * d * EZ];
      }, color, { loop: true });
    };
    // An elastic or a tie from the side of the head down under the chin.
    k.chinstrap = (r, color, o = {}) => {
      if (picture) return;
      for (const side of [-1, 1])
        k.rod([0, 1, 2, 3, 4, 5].map(i => onHead(side * lerp(o.a0 || 1.5, 1.05, i / 5), lerp(o.from || 1.25, 2.95, i / 5), r * 0.8)), r, color,
          { along: 14, seg: 5 });
    };
    return k;
  }

  // ---------- materials ----------
  // Plain Lambert under the hall's strong, warm sun turns blue to grey and the
  // shaded side brown. What a doll wears should look as soft as the doll: keep
  // the scene's light and shade, but show the colour as it was painted where
  // the sun falls, peach-tinted where it does not, and a faint down along the
  // outline.
  const SOFT = `{
      vec3 lit = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(1e-3));
      float sun = smoothstep(.36, 1.12, dot(lit, vec3(.34, .48, .18)));
      vec3 shade = mix(vec3(.70, .56, .56), vec3(.90, .75, .66), smoothstep(.10, .80, dot(diffuseColor.rgb, vec3(.30, .59, .11))));
      outgoingLight += diffuseColor.rgb * mix(shade, vec3(1.03, 1.01, .985), sun) - reflectedLight.directDiffuse - reflectedLight.indirectDiffuse;
      outgoingLight += pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * vec3(.10, .085, .07);
    }
    #include <opaque_fragment>`;
  // Materials, made once and shared by everything: `matt` cloth, `gloss` for
  // what has a sheen (glazed, golden, wet), `glass`, see-through, its alpha
  // stored per vertex, so that lenses, tumblers and jelly need no materials of
  // their own — and `rainbow`, a mirror lens whose colour depends on the angle
  // it is seen at.
  const mats = new Map();
  function shimmer(THREE) {
    const c = H.util.canvas(128, 128), g = c.getContext('2d'), a = g.createLinearGradient(6, 30, 122, 98);
    ['#ff8fb4', '#ffb27d', '#ffe27a', '#a5e59a', '#7fd6f0', '#8fa4f7', '#d79af2', '#ff9ccb'].forEach((h, i, all) => a.addColorStop(i / (all.length - 1), h));
    g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    const sky = g.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, 'rgba(255,255,255,.55)');
    sky.addColorStop(0.4, 'rgba(255,255,255,0)'); sky.addColorStop(0.7, 'rgba(90,40,120,0)'); sky.addColorStop(1, 'rgba(90,40,120,.28)');
    g.fillStyle = sky; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { shared: true };
    return t;
  }
  function material(THREE, name) {
    if (!mats.has(name)) {
      const m = name === 'matt' ? new THREE.MeshLambertMaterial({ vertexColors: true })
        : name === 'gloss' ? new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x6e675c, shininess: 42 })
          : name === 'rainbow' ? new THREE.MeshMatcapMaterial({ vertexColors: true, matcap: shimmer(THREE) })
          : new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, depthWrite: false, specular: 0xffffff, shininess: 90 });
      if (name !== 'rainbow') {
        m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', SOFT); if (H.sunShader) H.sunShader(s); };
        m.customProgramCacheKey = () => 'hall-item-soft';
      }
      m.userData.shared = true; mats.set(name, m);
    }
    return mats.get(name);
  }

  // ---------- building ----------
  // Each model is worked out once; every doll that wears it shares the result.
  const cache = new Map();
  // True while a model is made for the picture sheet: without what only holds
  // it on a doll, which would make the thing itself small in its picture.
  let picture = false;
  function build(THREE, key, o = {}) {
    const make = window.hallItem(key) && M[key]; if (!make) return null;
    let parts = o.picture ? null : cache.get(key);
    if (!parts) {
      picture = !!o.picture;
      try { parts = carve(THREE, make); } finally { picture = false; }
      if (!o.picture) { for (const p of parts) p.geometry.userData.shared = true; cache.set(key, parts); }
    }
    const [main, ...more] = parts.map(p => { const m = new THREE.Mesh(p.geometry, p.material); m.renderOrder = p.order; return m; });
    parts.slice(1).forEach((p, i) => { main.add(more[i]); if (p.food) { more[i].position.set(...p.food); main.userData.food = more[i]; } });
    return main;
  }
  function carve(THREE, make) {
    const k = kit(THREE); make(k);
    const parts = [{ geometry: k.geometry(), material: material(THREE, k.material), order: 0 }]; parts[0].geometry.userData.thumb = k.thumb;
    if (k.glass) {
      const g = k.glass.geometry(), name = k.glass.material === 'matt' ? 'glass' : k.glass.material;
      if (name === 'glass') {
        const c = g.attributes.color, rgba = new Float32Array(c.count * 4);
        for (let i = 0; i < c.count; i++) rgba.set([c.getX(i), c.getY(i), c.getZ(i), k.glass.alpha[i]], i * 4);
        g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
      }
      parts.push({ geometry: g, material: material(THREE, name), order: name === 'glass' ? 2 : 0 });
    }
    if (k.food) parts.push({ geometry: k.food.geometry(), material: material(THREE, k.food.material), order: 0, food: k.food.at });
    return parts;
  }

  // ====================================================================
  const M = {};
  const TOP = R.ry;
  // For the models in hall-items2.js: what this file has to work with, and points on the other places
  // of the body — a: azimuth from the front (0) to the doll's right; y: from that place; up: metres off the skin.
  H.items.more = define => {
    const oval = at => (a, y, up = 0) => { const [rx, rz] = at(y); return [sin(a) * (rx + up), y, -cos(a) * (rz + up)]; }, waist = H.RIG.waist.at;
    define(M, { get picture() { return picture; }, RIG: H.RIG, C, X, J, ch, mix, tone, fade, soft, dome, ngon, heart, star, petals, away, girth, onHead, kit, twoLeaves, pw, both, prints, crisp, citrus, torso, onBody, band, wear, clasp, holly, frost, hull, chain, paw, kitty,
      onWrist: oval(H.RIG.wrist.at), onHand: oval(H.RIG.hand.at), onWaist: oval(y => [waist(y), waist(y)]),
      // behind the neck and the body, out over the tail (at y -0.34, 0.37 behind the middle)
      onBack: (a, y, up = 0.02) => { const d = abs(away(a) - PI), r = torso(y) + up + 0.085 * smooth((-0.14 - y) / 0.16) * (1 - smooth((d - 0.12) / 0.6)); return [sin(a) * r, y, -cos(a) * r]; } });
  };

  // ---------- sprouts, ribbons, flowers ----------
  // Two leaves on a stalk, one in the light and one in the shade.
  const twoLeaves = (k, L, W, y, spread = 0.52) => {
    const o = { fold: 0.12, bend: 0.06, thick: W * 0.6, belly: 0.9, tip: 0.72, seg: 14, rows: 12 };
    // Each leaf arches outward: dark near the stalk, a paler rim, a groove down the middle.
    const green = (a, b, c) => (x, v) => {
      const e = x - c * v * v / L; return mix(a, b, clamp(0.1 + v / L * 0.65 + abs(e) / W * 0.4 - (abs(e) < W * 0.14 && v < L * 0.72 ? 0.3 : 0), 0, 1));
    };
    k.group(0, y, 0, { rz: spread, ry: 0.3 }, g => g.leaf(L, W, null, { ...o, arc: -0.42, paint: green(0xacb54a, 0xd8e07f, -0.42) }));
    k.group(0, y, 0, { rz: -spread, ry: -0.3 }, g => g.leaf(L * 0.95, W * 0.98, null, { ...o, arc: 0.42, paint: green(0x82a63f, 0xb0d067, 0.42) }));
  };
  M.sprout = k => {
    k.rod([[0, TOP - 0.03, 0], [0.004, TOP + 0.02, 0], [0, TOP + 0.055, 0]], 0.022, C.stem);
    twoLeaves(k, 0.265, 0.078, TOP + 0.03);
  };
  M.sprout_bloom = k => {
    k.rod([[0, TOP - 0.03, 0], [0.012, TOP + 0.06, 0], [-0.006, TOP + 0.15, 0], [0, TOP + 0.2, 0]], 0.02, C.stem);
    twoLeaves(k, 0.18, 0.064, TOP + 0.05, 1.02);
    k.group(0, TOP + 0.27, 0, { rx: PI / 2 - 0.35 }, g => {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU; g.ball(sin(a) * 0.086, 0, cos(a) * 0.086, 0.057, 0.03, 0.076, i % 2 ? 0xffb9bd : 0xffcfcb, { ry: a, seg: 12 });
      }
      g.ball(0, 0, 0, 0.055, 0.052, 0.055, C.yellow, { seg: 14 });
    });
  };
  M.clover = k => {
    k.rod([[0, TOP - 0.03, 0], [0.02, TOP + 0.05, 0], [0, TOP + 0.13, 0]], 0.017, C.leafDeep);
    // Four hearts, their points together, daylight between them.
    const leaf = soft([[0, 0], [0.04, 0.034, 0.02], [0.074, 0.088, 0.045], [0.052, 0.142, 0.04], [0.018, 0.136, 0.02], [0, 0.118, 0.006], [-0.018, 0.136, 0.02],
      [-0.052, 0.142, 0.04], [-0.074, 0.088, 0.045], [-0.04, 0.034, 0.02], [0, 0]], 0.02, 3).slice(1);
    k.group(0, TOP + 0.18, 0, { rz: 0.1, rx: -0.1 }, g => {
      for (let i = 0; i < 4; i++)
        g.group(0, 0, i % 2 ? 0.006 : -0.006, { rz: i * PI / 2 + PI / 4 }, q => {
          q.puff(leaf, 0.05, null, { rows: 6, cy: 0.088, paint: (x, y) => mix(0x5fa853, 0x97d177, smooth((y - 0.02) / 0.12)) });
          for (const s of [-1, 1])
            q.rod([[-0.042, 0.068, s * 0.0185], [-0.024, 0.088, s * 0.0225], [0, 0.094, s * 0.0225], [0.024, 0.088, s * 0.0225], [0.042, 0.068, s * 0.0185]],
              0.0065, 0xc4e59a, { along: 10, seg: 4 });
        });
      g.ball(0, 0, 0, 0.02, 0.02, 0.026, 0x55a04c, { seg: 10 });
    });
  };
  // The end of a ribbon lying on the head, from (a0, t0) to (a1, t1).
  const drape = (k, a0, t0, a1, t1, w, color, up = 0.013) =>
    k.strap([0, 1, 2, 3, 4].map(i => onHead(lerp(a0, a1, i / 4), lerp(t0, t1, i / 4), up)), t => w * (0.55 + 0.45 * smooth(t * 2)), 0.02, color,
      { along: 14, notch: w * 0.5, out: (x, y, z) => [x / R.rx ** 2, y / R.ry ** 2, z / R.rz ** 2] });
  M.ribbon_red = k => {
    k.group(0, TOP + 0.06, 0.02, { rx: 0.12 }, g => g.bow({ L: 0.27, W: 0.13, D: 0.07, color: C.red, seg: 18, rows: 10 }));
    for (const s of [-1, 1]) drape(k, PI + s * 0.5, 0.1, PI + s * 0.62, 1.05, 0.115, tone(C.red, 0.93));
  };
  // Pink is edged with white, and worn on one side.
  M.ribbon_pink = k => {
    k.group(0.215, TOP * 0.87, 0, { rz: picture ? 0 : -0.5 }, g => {
      g.group(0, 0.003, 0, {}, q => q.bow({ L: 0.232, W: 0.12, D: 0.03, color: C.white, knot: C.white, seg: 16 }));
      g.bow({ L: 0.214, W: 0.108, D: 0.066, color: C.pink, knot: C.rose, seg: 16, rows: 10, tail: picture ? 0.25 : 0, tailW: 0.09, spread: 0.5 });
    });
    if (!picture) for (const s of [-1, 1]) drape(k, PI / 2 + s * 0.3, 0.5, PI / 2 + s * 0.62, 1.22, 0.09, tone(C.pink, 0.95));
  };
  M.ribbon_sky = k => {
    k.group(0, TOP * 0.86, 0.205, { rx: 0.5 }, g => g.bow({ L: 0.27, W: 0.13, D: 0.062, color: C.sky, seg: 18, rows: 10 }));
    for (const s of [-1, 1]) drape(k, PI + s * 0.12, 0.6, PI + s * 0.5, 1.72, 0.12, tone(C.sky, 0.94), 0.028);
  };
  M.ribbon_dot = k => k.group(0, TOP + 0.07, 0, { rx: -0.1 }, g => {
    const at = [];
    for (const [u, v] of [[0, 0.36], [0.105, 0.6], [-0.105, 0.6], [0, 0.82], [0.17, 0.38], [-0.17, 0.38]]) at.push([u, v, 0.026], [0.5 - u, v, 0.026]);
    g.bow({ L: 0.285, W: 0.14, D: 0.075, color: C.violet, dots: { color: C.white, at }, seg: 18, rows: 10 });
  });
  M.hairpin_cherry = k => {
    k.material = 'gloss';
    k.group(0.2, TOP * 0.83, -0.06, { rz: -0.5 }, g => {
      g.rod([[-0.1, 0.012, 0], [0, 0.024, 0], [0.1, 0.0, 0]], 0.013, C.yellow);
      for (const [x, y, z] of [[-0.02, -0.02, -0.1], [0.12, -0.03, 0.03]]) {
        g.rod([[0, 0.07, 0], [x * 0.5, 0.1, z * 0.5], [x, y + 0.13, z]], 0.008, C.leafDeep);
        g.ball(x, y + 0.075, z, 0.07, 0.066, 0.07, 0xd8303c, { seg: 18 }); g.ball(x - 0.03, y + 0.115, z - 0.02, 0.014, 0.011, 0.014, 0xffd9d6, { seg: 8 });
      }
      g.group(0, 0.07, 0, { rz: 0.9 }, q => q.leaf(0.13, 0.04, C.leaf, { fold: 0.3 }));
    });
  };
  M.flower_crown = k => {
    const n = 8, y = 0.19, r = girth(y) + 0.02, cols = [[0xfff2ea, C.daisy], [C.pink, 0xfff1c9], [0xffcf5e, 0xd9793a], [0xc9a9e6, C.yellow]];
    k.rod(ngon(14, a => [sin(a) * r * EX, y - 0.012 + sin(a * 3) * 0.008, -cos(a) * r * EZ]), 0.022, C.leafDeep, { closed: true, along: 36, seg: 5 });
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * TAU, big = i % 3 === 0, p = [sin(a) * r * EX, y, -cos(a) * r * EZ], nrm = [sin(a), 0.75, -cos(a)], c = cols[i % 4];
      k.group(p[0] + sin(a) * 0.018, y + 0.016, p[2] - cos(a) * 0.018, k.aim(nrm, i),
        g => g.flower(big ? 0.112 : 0.095, 5, c[0], c[1], { cup: 0.12, back: true }));
      const b = (i + 1) / n * TAU, q = [sin(b) * (r + 0.012) * EX, y + (i % 2 ? 0.02 : -0.02), -cos(b) * (r + 0.012) * EZ];
      k.group(q[0], q[1], q[2], k.aim([sin(b + 0.5) * 0.8, i % 2 ? 0.9 : -0.35, -cos(b + 0.5) * 0.8]),
        g => g.leaf(0.11, 0.034, i % 2 ? C.leaf : C.leafDeep, { seg: 6, rows: 6 }));
    }
  };

  // ---------- hats for every age ----------
  // The felt hats share a crown pinched at the front, with a crease along the
  // top; what tells them apart is colour, band, brim and how they are worn.
  const crease = (y1, depth, pinch) => (x, y, z) => {
    const h = smooth((y - y1) / 0.12), front = smooth((0.06 - z) / 0.3);
    y -= depth * Math.exp(-(x * x) / 0.0065) * h * (0.75 + 0.5 * front);
    return [x * (1 - pinch * front * h), y, z];
  };
  const FELT = [[1, 0.03], [0.97, 0.12], [0.9, 0.24, 0.05], [0.78, 0.335, 0.07], [0.52, 0.342], [0.36, 0.34], [0.2, 0.335], [0.09, 0.33], [0, 0.33]];
  M.fedora_brown = k => k.group(0, 0, 0, { rx: 0.1, rz: -0.07 }, g => {
    g.hat({ crown: FELT, brim: 0.145, thick: 0.034, color: 0xb98a5f, band: [0.066, 0x74503f], lift: (a, q) => q * q * (0.035 - 0.055 * cos(a)),
      dent: crease(0.36, 0.08, 0.3) });
    g.group(-0.362, 0.21, 0.06, { rz: 0.36, rx: 0.34 }, q => q.leaf(0.27, 0.045, null,
      { paint: (x, y) => mix(0x4fae9f, 0xf59640, smooth((y - 0.1) / 0.06)), thick: 0.016 }));
    g.group(-0.36, 0.205, 0.03, { rz: 0.3, rx: -0.05 }, q => q.leaf(0.2, 0.034, 0xffe3ae, { thick: 0.014 }));
  });
  M.fedora_black = k => k.group(0, 0, 0, { rx: 0.08, rz: 0.15 }, g => {
    g.hat({ crown: FELT.map(([a, b, c]) => [a, b * 1.08, c]), brim: 0.17, thick: 0.034, color: C.ink, band: [0.088, C.cream],
      lift: (a, q) => q * q * (0.004 - 0.03 * cos(a)), dent: crease(0.38, 0.095, 0.36) });
  });
  M.fedora_cream = k => k.group(0, 0, 0, { rx: 0.13 }, g => {
    g.hat({ crown: FELT, brim: 0.2, thick: 0.03, color: 0xfff0d3, band: [0.074, 0xa36e48], lift: (a, q) => 0.05 * q * q * sin(a) ** 2 - 0.01 * q,
      dent: crease(0.36, 0.07, 0.22) });
    g.pin(1.75, 0.375, 0.222, -0.1, q => q.bow({ L: 0.07, W: 0.036, D: 0.018, color: 0x8b5a3b }));
  });
  M.bowler = k => k.group(0, 0, 0, { rx: 0.07, rz: -0.07 }, g => {
    g.hat({ y: 0.175, crown: [[0.97, 0.03], [0.985, 0.08], ...dome(0.32, 7, 0.8).map(([a, b]) => [a * 0.985, max(0.1, b)])], brim: 0.108, thick: 0.04,
      color: 0x885f6a, band: [0.066, C.berry], lift: (a, q) => q * q * (0.032 + 0.036 * sin(a) ** 2), round: 0.02 });
    g.pin(2.45, 0.352, 0.225, -0.1, q => q.group(0, 0, 0, { rx: PI / 2 }, t => t.flower(0.062, 6, C.cream, C.daisy, { thick: 0.22, heart: 0.38 })));
  });
  M.top_hat = k => {
    k.material = 'gloss';
    k.group(0, 0, 0, { rx: 0.09, rz: -0.13 }, g => {
      g.hat({ y: 0.21, crown: [[0.93, 0.02], [0.9, 0.16], [0.98, 0.36, 0.03], [0.5, 0.367], [0, 0.367]], brim: 0.11, color: 0x735069,
        band: [0.09, C.red, 0.011], lift: (a, q) => q * q * (0.016 + 0.045 * sin(a) ** 2), thick: 0.034 });
    });
  };
  M.flat_cap = k => k.group(0, 0, 0, { rx: -0.02, rz: 0.05 }, g => {
    // Checked cloth: pale lines crossing on caramel.
    const A = 0xd9a56f, L = 0xecc896, X = 0xfff0d2, r0 = girth(0.15) + 0.012;
    const f = (x, y, z, a, i) => {
      const front = smooth((-z - 0.02) / 0.4);
      return [x * (1 + 0.03 * front), y - 0.055 * front * smooth((y - 0.2) / 0.1) + (i > 3 ? 0.03 * smooth(z / 0.3) : 0), z - 0.06 * front * (i > 2 ? 1 : 0.4)];
    };
    g.turn(soft([[r0 - 0.012, 0.12, 0], [r0 + 0.014, 0.125], [r0 + 0.02, 0.16], [0.44, 0.235, 0.05], [0.42, 0.325, 0.06], [0.3, 0.385], [0.18, 0.402],
      [0.09, 0.408], [0, 0.41]], 0.03, 2), (u, v, i, j) => {
      const p = i % 5 === 0, q = j % 4 === 3; return p && q ? X : p || q ? L : A;
    }, { seg: 40, warp: f });
    g.visor(0.15, 1.1, 0.185, 0xb9814f, { rise: -0.045, curl: 0.03, up: 0.03, thick: 0.036 });
    g.ball(0, 0.412, 0.0, 0.032, 0.02, 0.032, 0xb9814f, { seg: 10 });
  });
  const beret = (k, r, h, color, o = {}) => k.turn(soft([[girth(0.17) - 0.004, 0.155, 0], [girth(0.17) + 0.018, 0.16], [girth(0.17) + 0.016, 0.2],
    [r, 0.232, 0.07], [r * 0.97, 0.232 + h * 0.5, 0.08], [r * 0.6, 0.232 + h * 0.96], [r * 0.3, 0.232 + h * 1.04], [0, 0.232 + h]], 0.04, 3), color,
      { seg: 36, paint: fade(tone(color, 0.84), color, 0.17, 0.3), ...o });
  M.beret_coral = k => k.group(0, 0, 0, { rz: -0.15, rx: 0.05 }, g => {
    beret(g, 0.455, 0.165, 0xfb9566, { warp: (x, y, z) => [x + 0.015, y - 0.03 * smooth((x - 0.1) / 0.35) * smooth((y - 0.2) / 0.04), z] });
    g.rod([[0.0, 0.38, 0], [0.004, 0.43, 0], [0.018, 0.455, 0]], 0.024, 0xb85a3c, { seg: 8 });
  });
  M.beret_navy = k => k.group(0, 0, 0, { rz: 0.17, rx: 0.04 }, g => {
    beret(g, 0.445, 0.14, C.navy, { warp: (x, y, z) => {
      const d = smooth((-x - 0.02) / 0.4) * smooth((y - 0.19) / 0.05); return [x - 0.03 * d, y - 0.06 * d, z];
    } });
    g.belt(() => girth(0.17) + 0.016, 0.142, 0.052, 0x8b5a3b, 0.012, 36);
    g.pin(0.55, 0.447, 0.285, 0.1, q => q.puff(star(0.07, 0.52), 0.04, C.gold));
    g.pin(2.7, 0.447, 0.285, 0.1, q => q.puff(star(0.055, 0.52), 0.036, C.gold));
    g.ball(0, 0.375, 0, 0.026, 0.018, 0.026, tone(C.navy, 0.8), { seg: 10 });
  });
  M.brim_white = k => k.group(0, 0, 0, { rx: 0.14, rz: 0.08 }, g => {
    g.hat({ y: 0.165, crown: [[0.98, 0.03], [0.96, 0.1], ...dome(0.28, 6, 0.82).map(([a, b]) => [a * 0.96, max(0.11, b)])], brim: 0.28, thick: 0.024,
      color: C.white, seg: 36, band: [0.075, C.navy, 0.011],
      lift: (a, q) => q * q * (0.03 * sin(a * 3 + 0.6) + 0.02 * sin(a * 2 - 0.5) - 0.03) });
    g.pin(2.2, 0.375, 0.222, -0.05, q => q.bow({ L: 0.085, W: 0.045, D: 0.022, color: C.navy }));
  });
  M.brim_ribbon = k => k.group(0, 0, 0, { rx: 0.12 }, g => {
    g.hat({ y: 0.17, crown: [[1, 0.03], [0.99, 0.1], ...dome(0.29, 6, 0.86).map(([a, b]) => [a * 0.99, max(0.11, b)])], brim: 0.205, thick: 0.028,
      color: 0xffdcd2, seg: 32, band: [0.078, C.rose, 0.012], lift: (a, q) => q * q * (0.012 * sin(a * 4) - 0.03) });
    g.group(0, 0.25, 0.4, { rx: 0.25 }, q => q.bow({ L: 0.215, W: 0.105, D: 0.055, color: C.rose, tail: 0.34, spread: 0.3, tailW: 0.09, out: 0.13,
      wave: 0.03 }));
  });
  M.cloche = k => {
    const col = 0xc98aa6, T = a => ang(lerp(0.1, -0.12, smooth((away(a) - 0.35) / 1.5)));
    k.hood(T, (a, w) => 0.03 + 0.055 * max(0, 1 - w / 0.17) ** 1.7 + 0.022 * smooth((w - 0.3) / 0.5), col,
      { seg: 36, rows: 12, paint: fade(tone(col, 0.88), col, -0.1, 0.25) });
    // A satin band that dips with the brim, and a felt flower over the ear.
    k.strap(ngon(16, a => onHead(a, T(a) * 0.78, 0.038)), 0.06, 0.024, C.cream, { closed: true, along: 36, out: (x, y, z) => [x, y * 0.8, z] });
    k.sit(1.95, 1.34, 0.056, 0.4, g => {
      g.flower(0.125, 6, 0xffbf9e, null, { cup: 0.1, thick: 0.32, back: true });
      g.group(0, 0.03, 0, {}, q => q.flower(0.08, 5, 0xffdcc0, C.yellow, { thick: 0.34, heart: 0.36 }));
    });
  };
  M.straw_hat = k => k.group(0, 0, 0, { rx: 0.12, rz: -0.06 }, g => {
    // Plaited straw: two tones that nearly match, quad by quad.
    g.hat({ y: 0.17, crown: [[1, 0.03], [0.985, 0.1], [0.96, 0.17], [0.9, 0.24, 0.05], [0.72, 0.29], [0.45, 0.305], [0.2, 0.31], [0, 0.31]], brim: 0.22,
      thick: 0.028, seg: 48, steps: 1, color: (u, v, i, j) => ((i + j) % 2 ? 0xf8d88f : 0xeec577), band: [0.074, C.sky, 0.012],
      lift: (a, q) => q * q * (0.022 * sin(a * 2 + 1) + 0.012 * sin(a * 5) - 0.012) + (q > 0.9 ? 0.005 * sin(a * 24) : 0) });
    g.pin(2.45, 0.37, 0.225, -0.05, q => q.bow({ L: 0.13, W: 0.062, D: 0.034, color: C.sky, tail: 0.14, spread: 0.5, tailW: 0.05, out: 0.06 }));
  });
  M.bucket_hat = k => k.group(0, 0, 0, { rx: 0.07 }, g => {
    const A = 0xafcb8d, D = 0x8fb06e, r = girth(0.185) + 0.016;
    const pts = [[r - 0.02, 0.17], [r + 0.02, 0.135], [r + 0.095, 0.082], [r + 0.145, 0.05], [r + 0.158, 0.057], [r + 0.152, 0.074], [r + 0.112, 0.098],
      [r + 0.1, 0.105], [r + 0.066, 0.13], [r + 0.054, 0.138], [r + 0.02, 0.163], [r + 0.004, 0.188], [r - 0.002, 0.202], [r - 0.022, 0.28], [r - 0.042, 0.355],
        [r - 0.052, 0.38], [r - 0.07, 0.398], [r - 0.095, 0.406], [r * 0.45, 0.414], [r * 0.2, 0.416], [0, 0.417]];
    // Stitching shows as thin darker rounds.
    g.turn(pts, (u, v, i, j) => ([6, 8, 11].includes(j) ? D : A), { seg: 36 });
    for (const [a, h] of [[2.5, 0.29], [-0.5, 0.29]])
      g.pin(a, girth(0.185) - 0.006, h, -0.24, q => q.group(0, 0, 0, { rx: PI / 2 }, t => t.flower(0.098, 7, C.cream, C.daisy, { thick: 0.2, heart: 0.38 })));
  });
  M.cap_blue = k => k.group(0, 0, 0, { rx: 0.05 }, g => {
    const A = C.blue, B = tone(C.blue, 0.86), seg = 48;
    // The back is cut out in an arch, as on every cap that can be made tighter.
    const T = a => ang(0.1 + 0.02 * cos(a) + 0.13 * sqrt(max(0, 1 - ((away(a) - PI) / 0.42) ** 2)));
    g.hood(T, (a, w) => 0.028 + 0.034 * smooth(w * 1.6), (u, v, i, j) => (i % 8 === 0 && j > 3 ? B : u < 1 / 6 || u >= 5 / 6 ? C.white : A), { seg, rows: 9 });
    g.strap([-1, -0.5, 0, 0.5, 1].map(t => onHead(PI + t * 0.5, ang(0.115), 0.028)), 0.038, 0.016, B, { along: 10 });
    g.visor(0.135, 1.05, 0.24, B, { rise: -0.035, curl: 0.04, up: 0.022, thick: 0.032 });
    g.ball(0, R.ry + 0.06, 0, 0.03, 0.02, 0.03, B, { seg: 10 });
    g.sit(0, ang(0.235), 0.062, 0, q => q.group(0, 0, 0, { rx: -PI / 2 }, t => t.puff(star(0.085, 0.54), 0.036, C.yellow)));
  });
  M.cap_kinder = k => k.group(0, 0, 0, { rx: 0.1 }, g => {
    g.hat({ y: 0.17, crown: [[1, 0.03], [1.01, 0.08], ...dome(0.27, 6, 0.86).map(([a, b]) => [a * 1.01, max(0.09, b)])], brim: 0.11, thick: 0.034,
      color: 0xffd24a, seg: 32, band: [0.064, C.navy, 0.011], lift: (a, q) => q * q * (0.012 - 0.026 * cos(a)) });
    g.chinstrap(0.011, C.white, { from: ang(0.13) });
    g.group(0, 0.232, 0.385, { rx: 0.1 }, q => q.bow({ L: 0.125, W: 0.062, D: 0.03, color: C.navy, tail: 0.24, spread: 0.24, tailW: 0.062, out: 0.13 }));
  });
  // Knitwear: ribs all round, a turned-up cuff.
  const knit = (k, o) => {
    k.hood(o.edge, (a, w) => o.up(a, w) + 0.006 * cos(a * o.ribs) * (1 - w * 0.9), o.color, { seg: o.ribs * 4, rows: o.rows || 9, warp: o.warp });
    const n = o.ribs * 4, T = a => ang(o.cuff[0]) + (o.dip || 0) * (1 - cos(a)) * 0.5;
    k.surf(n, 6, (u, v) => {
      const a = u * TAU, b = v * TAU, rib = cos(a * o.ribs) * 0.007;
      return onHead(a, T(a) + cos(b) * 0.5 * o.cuff[1] / R.ry, 0.03 + 0.026 * sin(b) + (sin(b) > 0 ? rib : 0));
    }, o.cuffColor, { loop: true });
  };
  M.beanie_pom = k => {
    const A = C.red, W = C.white, n = 18;
    // A zigzag and a row of dots knitted in.
    const zig = (i, j) => { const q = i % 8, t = q < 4 ? q : 7 - q; return j >= 6 && j <= 9 && t === j - 6 ? W : j === 11 && (q === 3 || q === 4) ? W : A; };
    knit(k, { ribs: n, edge: a => ang(0.15) + 0.06 * (1 - cos(a)) * 0.5, up: (a, w) => 0.036 + 0.036 * smooth(w * 1.3), cuff: [0.15, 0.125], cuffColor: W,
      color: (u, v, i, j) => zig(i, j), rows: 12, dip: 0.12 });
    k.fluff(0, TOP + 0.15, 0, 0.118, W);
  };
  M.beanie_mint = k => {
    const A = C.mint, D = tone(C.mint, 0.92);
    knit(k, { ribs: 17, edge: a => ang(0.17) + 0.07 * (1 - cos(a)) * 0.5, up: (a, w) => 0.034 + 0.055 * smooth(w * 1.2) + 0.007 * sin(w * 22),
      cuff: [0.165, 0.14], cuffColor: D, color: A, rows: 11, dip: 0.14,
      warp: (x, y, z) => { const q = smooth((y - 0.2) / 0.25); return [x, y + 0.05 * q * smooth((z + 0.3) / 0.6), z + 0.09 * q]; } });
    // A little leather heart sewn to the cuff.
    k.sit(2.55, ang(0.1), 0.066, 0, g => g.group(0, 0, 0, { rx: -PI / 2 }, q => q.puff(heart(0.062, 20), 0.026, 0xd99561, { rows: 4 })));
  };
  M.baby_bonnet = k => {
    const P = 0xffc6c4, W = C.white;
    // Built round an axis that points backwards: a from the top round to the
    // doll's right, t from the back of the head to the face opening.
    const at = (a, t, up) => [(R.rx + up) * sin(t) * sin(a), (R.ry + up) * sin(t) * cos(a), (R.rz + up) * cos(t)];
    const T = a => lerp(2.0, 1.05, smooth((away(a) - 1.85) / 1.0)), LIP = [[0, 0.004], [0.03, 0.012], [0.03, 0.034], [0, 0.04]];
    // The back is a round panel, the rest gathered onto it.
    k.surf(36, 15, (u, v) => {
      const a = u * TAU, j = round(v * 15), t = T(a);
      if (j < 4) return at(a, t + LIP[j][0], LIP[j][1]);
      const q = (j - 4) / 11, g = q < 0.55 ? sin(q / 0.55 * PI) : 0; return at(a, lerp(t, 0, q), 0.04 + 0.03 * g + 0.005 * cos(a * 12) * g);
    }, P, { loop: true });
    k.surf(24, 5, (u, v) => { const a = u * TAU; return at(a, T(a) * v, 0.004); }, tone(P, 0.9), { loop: true });
    // Lace: round the back panel, and round the face.
    const lace = (t0, up, w, n, tip) => k.surf(n * 5, 5, (u, v) => {
      const a = u * TAU, j = round(v * 5), b = [0, 0.75, 1, 1, 0.75, 0][j], s = j < 3 ? 1 : -1, c = 0.62 + 0.38 * abs(sin(a * n / 2)) ** 0.6;
      return at(a, t0(a) + b * c * w * tip, up + b * c * w * R.ry * 0.8 + s * 0.008);
    }, W, { loop: true, flip: true });
    lace(T, 0.03, 0.17, 14, 1); lace(() => 0.8, 0.05, 0.11, 10, 1);
    k.group(0, -0.31, 0.3, { rx: -0.5 }, g => g.bow({ L: 0.16, W: 0.078, D: 0.042, color: C.rose, tail: 0.18, spread: 0.34, tailW: 0.062 }));
    k.group(0.235, -0.285, -0.13, { ry: -0.9, rz: 0.1 }, g => g.bow({ L: 0.085, W: 0.042, D: 0.024, color: C.rose, tail: 0.08, spread: 0.4, tailW: 0.034 }));
  };
  M.headscarf = k => {
    const A = 0xf0745f, F = [[C.white, C.daisy], [C.butter, C.white]], T = a => ang(lerp(0.15, -0.16, smooth((away(a) - 0.5) / 2.1)));
    const up = (a, w) => 0.024 + 0.022 * sin(w * PI * 0.5), f = (u, v) => onHead(u * TAU, T(u * TAU) * (1 - v), up(0, v));
    k.hood(T, up, A, { seg: 36, rows: 9 });
    let n = 0;
    const print = (h, u, v, r) => {
      const c = F[n++ % 2]; k.spot(h, u, v, r, c[0], 0.005, { lobes: 5 }); k.spot(h, u, v, r * 0.34, c[1], 0.01, { seg: 8, rows: 1 });
    };
    for (const [u, v] of [[0.07, 0.22], [0.93, 0.22], [0.2, 0.32], [0.8, 0.32], [0.33, 0.24], [0.67, 0.24], [0.41, 0.46], [0.59, 0.46], [0.5, 0.26], [0, 0.56],
      [0.25, 0.62], [0.75, 0.62], [0.5, 0.72]])
      print(f, u, v, 0.068);
    // The corner that hangs down the back, tied over with a knot.
    const g = (u, v) => {
      const t = 1 - v, w = 0.54 * (1 - t ** 1.3 * 0.94), x = (0.5 - u) * w;
      return [x, 0.02 - 0.38 * t, 0.425 - 0.5 * x * x - 0.05 * t * t + 0.03 * sin(t * PI)];
    };
    k.surf(12, 8, g, A); k.surf(12, 8, (u, v) => { const p = g(u, v); return [p[0], p[1], p[2] - 0.018]; }, tone(A, 0.86), { flip: true });
    k.rod([g(0, 1), g(0, 0.7), g(0, 0.4), g(0.5, 0), g(1, 0.4), g(1, 0.7), g(1, 1)].map(p => [p[0], p[1], p[2] - 0.009]), 0.013, tone(A, 0.96),
      { along: 26, seg: 6 });
    print(g, 0.5, 0.36, 0.055); print(g, 0.18, 0.84, 0.05); print(g, 0.82, 0.84, 0.05);
    k.group(0, -0.105, 0.45, { rx: 0.05 }, q => q.bow({ L: 0.125, W: 0.064, D: 0.05, color: tone(A, 1.08), tail: 0.14, spread: 0.85, tailW: 0.07 }));
  };
  M.chef_hat = k => k.group(0, 0, 0, { rx: 0.07, rz: -0.06 }, g => {
    const r = girth(0.17) + 0.016, W = C.white, D = 0xf3e4d6;
    g.turn(soft([[r - 0.016, 0.142, 0], [r + 0.006, 0.146], [r + 0.012, 0.2], [r + 0.008, 0.3, 0.012], [r - 0.03, 0.305, 0]], 0.012, 2), W, { seg: 32 });
    // Gathered into the band: shaded in every fold.
    g.turn(soft([[r - 0.02, 0.29, 0], [r + 0.04, 0.315], [r + 0.13, 0.43], [r + 0.1, 0.56], [r * 0.72, 0.635], [r * 0.4, 0.645], [r * 0.16, 0.64], [0, 0.638]],
      0.1, 2), W, { seg: 50, warp: (x, y, z, a) => {
      const q = smooth((y - 0.29) / 0.12), d = hypot(x, z), e = smooth((d - 0.05) / 0.25), p = 1 + 0.075 * cos(a * 10) * q * e;
      return [x * p + 0.02 * q, y + 0.014 * cos(a * 10 + 1) * q * e + 0.02 * sin(a * 2) * q * e, z * p];
    }, paint: (x, y, z) => mix(D, W, clamp((0.5 + 0.5 * cos(Math.atan2(x / EX, -z / EZ) * 10)) * 0.8 + smooth((y - 0.3) / 0.2) * 0.45, 0, 1)) });
  });
  M.sailor_hat = k => k.group(0, 0, 0, { rx: 0.06, rz: 0.09 }, g => {
    const r = girth(0.17) + 0.014, W = C.white;
    g.belt(() => r, 0.145, 0.088, C.navy, 0.013, 32);
    g.turn(soft([[r - 0.006, 0.222, 0], [r + 0.02, 0.228], [r + 0.11, 0.29, 0.05], [r + 0.085, 0.36, 0.05], [r * 0.7, 0.392], [r * 0.35, 0.4], [0, 0.402]],
      0.03, 3), W, { seg: 36, paint: fade(tone(W, 0.93), W, 0.22, 0.29) });
    g.fluff(0, 0.445, 0, 0.066, C.red, { seg: 14, rows: 9 });
    g.group(0, 0.19, 0.385, { rx: 0.1 }, q => q.bow({ L: 0.11, W: 0.055, D: 0.028, color: C.navy, tail: 0.25, spread: 0.2, tailW: 0.065, out: 0.07 }));
    // An anchor on the band.
    g.pin(0, 0.378, 0.188, 0, q => {
      q.rod([[0, -0.036, 0], [0, 0.026, 0]], 0.008, C.gold, { seg: 6, along: 2 });
      q.rod([[-0.034, -0.012, 0], [-0.02, -0.034, 0], [0, -0.041, 0], [0.02, -0.034, 0], [0.034, -0.012, 0]], 0.008, C.gold, { seg: 6, along: 8 });
      q.rod(ngon(6, a => [sin(a) * 0.011, 0.036 + cos(a) * 0.011, 0]), 0.005, C.gold, { closed: true, seg: 5, along: 10 });
    });
  });
  M.wizard_hat = k => k.group(0, 0, 0, { rx: 0.1, rz: -0.05 }, g => {
    const V = 0x8d78d6, r = girth(0.17) + 0.014, bend = (x, y, z) => {
      const t = max(0, (y - 0.26) / 0.5); return [x + 0.17 * t * t, y - 0.1 * t * t * t, z + 0.12 * t * t];
    };
    g.hat({
      y: 0.17, brim: 0.2, thick: 0.034, color: V, seg: 32, band: [0.07, C.yellow, 0.011],
      crown: [[1, 0.03], [0.94, 0.1], [0.8, 0.18], [0.71, 0.24], [0.62, 0.3], [0.49, 0.38], [0.38, 0.45], [0.26, 0.53], [0.15, 0.6], [0.06, 0.645], [0, 0.65]],
      lift: (a, q) => q * q * (0.026 * sin(a * 2 + 0.8) - 0.012),
      dent: (x, y, z) => { const c = 1 + 0.05 * sin((y - 0.2) * 34); return bend(x * c, y, z * c); },
    });
    for (const [a, h, fr, sz] of [[0.35, 0.36, 0.82, 0.075], [-0.95, 0.47, 0.67, 0.055], [2.75, 0.36, 0.83, 0.08], [-2.3, 0.45, 0.7, 0.062],
      [1.6, 0.44, 0.71, 0.06], [3.5, 0.58, 0.46, 0.045]]) {
      const p = bend(sin(a) * r * fr * EX, h, -cos(a) * r * fr * EZ);
      g.group(p[0], p[1], p[2], { ry: PI - a }, q => q.group(0, 0, 0, { rx: -0.45 }, t => t.puff(star(sz, 0.52), 0.036, 0xffe07a, { rows: 4 })));
    }
  });
  M.party_hat = k => k.group(0.02, 0, 0, { rz: -0.16, rx: 0.03 }, g => {
    // The stripes wind round because the sheet itself is twisted.
    const cols = [C.pink, C.butter, C.sky, C.white], y = 0.275, r = 0.235, h = 0.4;
    g.surf(32, 10, (u, v) => {
      const a = u * TAU - v * 2.2, q = r * (1 - v); return [sin(a) * q, y + h * v, -cos(a) * q];
    }, (u, v, i) => cols[(i >> 2) % 4], { loop: true });
    g.surf(56, 4, (u, v) => {
      const a = u * TAU, w = [0, 0.7, 1, 0.7, 0][round(v * 4)], s = v < 0.5 ? -1 : 1, d = r - 0.006 + w * 0.058;
      return [sin(a) * d, y + 0.012 + s * 0.006 - w * 0.012 + 0.014 * w * sin(a * 14), -cos(a) * d];
    }, C.white, { loop: true });
    g.fluff(0, y + h + 0.012, 0, 0.074, C.pink, { seg: 14, rows: 9, amp: 0.13 });
    g.chinstrap(0.008, C.white, { from: 0.72, a0: 1.6 });
  });
  M.crown = k => {
    k.material = 'gloss';
    k.group(0.06, 0, 0, { rz: -0.2, rx: 0.02 }, g => {
      const n = 5, y = 0.29, r = 0.225, G = 0xf8c04a, tip = a => abs(((a * n / TAU) % 1) * 2 - 1), H0 = a => 0.08 + 0.115 * tip(a) ** 1.15;
      const prof = [[-0.018, 0], [0.008, 0], [0.018, 0.014], [0.008, 0.034], [0.01, 0.5], [0.03, 1], [0.018, 1.04], [0.002, 1], [-0.016, 0.5], [-0.018, 0.03],
        [-0.018, 0]];
      g.surf(60, prof.length - 1, (u, v) => {
        const a = u * TAU, [d, h] = prof[round(v * (prof.length - 1))], q = r + d; return [sin(a) * q, y + (h < 0.035 ? h : h * H0(a)), -cos(a) * q];
      }, G, { loop: true });
      const jewel = [C.red, C.sky, C.mint, C.pink, C.violet];
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, q = r + 0.024;
        g.bead(sin(a) * q, y + 0.212, -cos(a) * q, 0.034, 0xffe19a, { seg: 12 });
        g.ball(sin(a) * (r + 0.012), y + 0.078, -cos(a) * (r + 0.012), 0.032, 0.032, 0.032, jewel[i], { seg: 12 });
      }
    });
  };
  M.gat = k => {
    const g = k.glass = kit(k.THREE), y = 0.272, r = 0.262, B = 0x5a4032;
    // Horsehair is see-through: brim and crown are the second, glassy mesh.
    const lift = (x, yy, z) => { const q = clamp((hypot(x / EX, z / EZ) - r) / 0.36, 0, 1); return [x, yy - 0.03 * q * q, z]; };
    k.group(0, 0, 0, { rx: 0.05 }, m => {
      for (const [rad, yy, t] of [[r + 0.345, y - 0.028, 0.011], [r + 0.004, y + 0.006, 0.013], [r * 0.85, y + 0.29, 0.011]])
        m.rod(ngon(14, a => [sin(a) * rad * EX, yy, -cos(a) * rad * EZ]), t, 0x4d392f, { closed: true, along: rad > 0.5 ? 44 : 30, seg: 4 });
      m.belt(h => girth(0.09 + h) + 0.004, 0.09, 0.105, 0x654b3e, 0.01, 32);
      m.ball(0, 0.145, -0.372, 0.034, 0.026, 0.014, 0xf0a04b, { seg: 12 });
    });
    g.group(0, 0, 0, { rx: 0.05 }, m => {
      m.turn([[r - 0.01, y - 0.004], [r + 0.12, y - 0.004], [r + 0.24, y - 0.004], [r + 0.34, y - 0.004], [r + 0.34, y + 0.004], [r + 0.24, y + 0.004],
        [r + 0.12, y + 0.004], [r, y + 0.004]], B, { seg: 40, warp: lift, alpha: 0.6 });
      m.turn([[r, y], [r * 0.95, y + 0.1], [r * 0.9, y + 0.2], [r * 0.85, y + 0.29], [r * 0.85, y + 0.29], [r * 0.4, y + 0.292], [0, y + 0.292]], B,
        { seg: 40, alpha: 0.82 });
    });
    // The strap of beads: down the cheeks and under the chin.
    for (const s of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const t = lerp(1.0, 2.75, i / 10), p = onHead(s * lerp(1.55, 1.15, i / 10), t, 0.012), big = i % 3 === 1;
        k.ball(p[0], p[1], p[2], big ? 0.03 : 0.02, big ? 0.035 : 0.022, big ? 0.03 : 0.02, big ? 0xf0a04b : 0x6b5248, { seg: big ? 8 : 6 });
      }
  };
  M.jobawi = k => {
    const S = 0x8a68a8, T = a => { const d = away(a); return ang(0.15 - 0.27 * Math.exp(-(((d - 1.45) / 0.52) ** 2)) - 0.1 * smooth((d - 1.9) / 1.0)); };
    const up = (a, w) => 0.032 + 0.014 * sin(w * PI), f = (u, v) => onHead(u * TAU, T(u * TAU) * (1 - v), up(0, v));
    k.hood(T, up, S, { seg: 40, rows: 9 });
    k.rod(ngon(26, a => onHead(a, T(a) + 0.02, 0.028)), 0.022, C.red, { closed: true, along: 48, seg: 6 });
    // Embroidered flowers between gold-leaf ones.
    const sew = (u, v, r, a, b, lobes) => { k.spot(f, u, v, r, a, 0.006, { lobes }); k.spot(f, u, v, r * 0.34, b, 0.011, { seg: 8, rows: 1 }); };
    for (const [u, v] of [[0.25, 0.32], [0.75, 0.32], [0.5, 0.3], [0, 0.34]]) sew(u, v, 0.085, C.blush, C.yellow, 5);
    for (const [u, v] of [[0.37, 0.42], [0.63, 0.42], [0.13, 0.4], [0.87, 0.4]]) sew(u, v, 0.055, C.yellow, C.red, 4);
    // Tassels at the two ends of the crown, joined by a string of coral beads.
    for (const s of [-1, 1])
      k.group(0, 0.4, s * 0.17, { ry: s < 0 ? 0 : PI }, g => {
        g.bead(0, 0, 0, 0.034, C.gold, { seg: 10 });
        g.group(0, -0.004, -0.02, { rx: 0.86 }, q => q.turn([[0.02, -0.17], [0.044, -0.168], [0.037, -0.085], [0.02, -0.012], [0, -0.004]],
          (u, v, i) => (i % 2 ? C.red : tone(C.red, 0.86)), { seg: 12, circle: true }));
      });
    for (let i = 1; i < 10; i++) {
      const z = lerp(-0.17, 0.17, i / 10); k.bead(0, 0.398 + 0.045 * (1 - (z / 0.17) ** 2), z, 0.02, i % 2 ? C.coral : C.white, { seg: 8 });
    }
  };
  M.grad_cap = k => k.group(0, 0, 0, { rx: 0.07, rz: 0.05 }, g => {
    const A = 0x5f6da6, D = 0x4e5b90;
    g.hood(a => ang(0.12 + 0.03 * cos(a)), (a, w) => 0.026 + 0.014 * w, D, { seg: 32, rows: 7 });
    g.block(0, 0.41, 0, 0.6, 0.042, 0.6, 0.02, A, { ry: PI / 4 });
    g.ball(0, 0.436, 0, 0.034, 0.02, 0.034, C.yellow, { seg: 10 });
    // The cord runs to the corner behind the right ear, where everybody can see it swing.
    g.rod([[0, 0.441, 0], [0.09, 0.44, 0.09], [0.2, 0.438, 0.195], [0.236, 0.414, 0.23], [0.24, 0.35, 0.235]], 0.011, C.yellow, { seg: 6, along: 14 });
    g.group(0.24, 0.352, 0.235, {}, q => {
      q.bead(0, 0, 0, 0.029, C.yellow, { seg: 10 });
      q.turn([[0.02, -0.172], [0.046, -0.17], [0.038, -0.09], [0.022, -0.022], [0, -0.014]], (u, v, i) => (i % 2 ? C.yellow : C.gold),
        { seg: 14, circle: true });
    });
  });
  M.santa_hat = k => {
    const W = C.white, T = 0.16, base = girth(T) + 0.012;
    // The bag of the hat falls to the doll's right, its bobble by the ear.
    const line = [[0, 0.17, 0.012], [0, 0.31, 0.01], [0.03, 0.44, 0.01], [0.14, 0.54, 0.03], [0.29, 0.52, 0.06], [0.41, 0.4, 0.075], [0.46, 0.26, 0.08]],
      rr = [base * 0.985, 0.33, 0.25, 0.165, 0.105, 0.07, 0.048];
    k.rod(line, t => { const i = min(5, Math.floor(t * 6)), q = t * 6 - i; return lerp(rr[i], rr[i + 1], q); }, C.red, { seg: 28, along: 26, open: true });
    k.group(0, 0, 0, { rx: 0.05 }, g => g.fluffRing(base + 0.012, T, 0.064, W, { tall: 1.12 }));
    k.fluff(0.465, 0.215, 0.08, 0.09, W);
  };

  // ---------- animals and the rest ----------
  const headband = (k, color, a = 1.45, up = 0.008) => k.strap([-3, -2, -1, 0, 1, 2, 3].map(i => onHead(PI / 2, i / 3 * a, up)), 0.056, 0.026, color,
    { along: 22, out: (x, y) => [x / R.rx / R.rx, y / R.ry / R.ry, 0] });
  M.cat_ears = k => {
    const A = 0x7d5a4a, P = 0xffb3b0; headband(k, A);
    for (const s of [-1, 1]) k.group(s * 0.22, 0.27, 0, { rz: -s * 0.34, ry: -s * 0.12 }, g => {
      const ear = q => soft([[-0.135, 0], [0, 0.27], [0.135, 0], [0, -0.03], [-0.135, 0]], 0.065, 3).slice(0, -1).map(([x, y]) => [x * q, y * q]).reverse();
      g.puff(ear(1), 0.12, A, { cy: 0.08, edge: 0.8 }); g.group(0, 0.022, -0.045, {}, h => h.puff(ear(0.66), 0.05, P, { cy: 0.06 }));
    });
  };
  M.bunny_ears = k => {
    const W = C.white, P = 0xffb9b6; headband(k, W);
    const wide = f => t => f * (t < 0.55 ? 0.62 + 0.38 * sin(t / 0.55 * PI / 2) : sqrt(max(0.02, 1 - ((t - 0.55) / 0.45) ** 2.6))), out = () => [0, 0, -1];
    const ears = [[[0.14, 0.3, 0], [0.165, 0.42, 0.005], [0.185, 0.58, 0], [0.19, 0.74, -0.01]],
      [[-0.14, 0.3, 0], [-0.175, 0.44, 0], [-0.205, 0.57, -0.005], [-0.28, 0.625, -0.03], [-0.365, 0.565, -0.045], [-0.4, 0.45, -0.05]]];
    const thick = f => t => f * (t < 0.8 ? 1 : lerp(1, 0.3, (t - 0.8) / 0.2)), inner = t => wide(0.082)(clamp(t * 1.12, 0, 1)) * min(1, 0.08 + t / 0.14);
    for (const pts of ears) {
      k.strap(pts, wide(0.155), thick(0.085), W, { along: 18, out });
      k.strap(pts.map(([x, y, z]) => [x, y, z - 0.03]), inner, thick(0.038), P, { along: 16, out });
    }
  };
  M.bear_ears = k => {
    const A = 0xb57c52, P = 0xf3cda0; headband(k, A);
    for (const s of [-1, 1])
      k.group(s * 0.25, 0.315, 0, { rz: -s * 0.5 }, g => {
        g.ball(0, 0.03, 0, 0.13, 0.13, 0.08, A, { seg: 20 }); g.ball(0, 0.026, -0.046, 0.08, 0.08, 0.048, P, { seg: 14 });
      });
  };
  M.mushroom_hat = k => k.group(0, 0, 0, { rx: 0.09, rz: -0.05 }, g => {
    const y = 0.13, r = girth(0.15) + 0.01, Rm = 0.55, pts = soft([[r - 0.02, y + 0.03, 0], [r + 0.06, y + 0.012], [Rm - 0.03, y + 0.004, 0.02],
      [Rm, y + 0.03, 0.03], [Rm - 0.015, y + 0.1], [Rm * 0.86, y + 0.225], [Rm * 0.62, y + 0.33], [Rm * 0.32, y + 0.39], [0, y + 0.405]], 0.05, 2),
        m = pts.length - 1;
    g.turn(pts, (u, v, i, j) => (j < 5 ? (i % 2 ? 0xfbe8c8 : 0xefd2ab) : C.red), { seg: 36 });
    const f = (u, v) => {
      const a = u * TAU, q = clamp(v, 0, 1) * m, i = min(m - 1, Math.floor(q)), p = [0, 1].map(e => lerp(pts[i][e], pts[i + 1][e], q - i));
      return [sin(a) * p[0] * EX, p[1], -cos(a) * p[0] * EZ];
    };
    // Dots, spaced by hand so that none of the four sides is bare.
    for (const [u, v, q] of [[0.03, 0.62, 0.07], [0.21, 0.6, 0.058], [0.37, 0.63, 0.074], [0.53, 0.6, 0.06], [0.68, 0.63, 0.075], [0.86, 0.6, 0.056],
      [0.12, 0.81, 0.07], [0.45, 0.8, 0.086], [0.78, 0.81, 0.07]])
      g.spot(f, u, v, q, C.cream, 0.013, { seg: 14 });
  });
  M.frog_hat = k => {
    const A = 0x9ccb5a, D = 0x82b345, T = a => ang(0.1 - 0.05 * (1 - cos(a)) * 0.5);
    k.hood(T, (a, w) => 0.032 + 0.036 * smooth(w * 1.4), A, { seg: 32, rows: 8 });
    k.rod(ngon(20, a => onHead(a, T(a), 0.024)), 0.028, D, { closed: true, along: 36, seg: 7 });
    for (const s of [-1, 1]) {
      k.ball(s * 0.175, 0.39, -0.1, 0.11, 0.11, 0.104, A, { seg: 17 });
      const disc = (x, y, z, rx, ry, d, c, n) => k.group(x, y, z, {}, g => g.puff(ngon(n, a => [cos(a) * rx, sin(a) * ry]), d, c, { rows: 6 }));
      disc(s * 0.178, 0.396, -0.184, 0.075, 0.075, 0.056, C.white, 20);
      disc(s * 0.17, 0.396, -0.206, 0.039, 0.045, 0.03, 0x5a4036, 14); k.bead(s * 0.17 - 0.012, 0.414, -0.221, 0.012, C.white, { seg: 7 });
      const p = onHead(s * 0.55, ang(0.165), 0.05); k.ball(...p, 0.044, 0.029, 0.022, 0xffa390, { ry: -s * 0.55, seg: 10 });
    }
    k.rod([-2, -1, 0, 1, 2].map(i => onHead(i * 0.16, ang(0.185 + 0.012 * i * i), 0.056)), 0.0095, 0x5f7f33, { seg: 6 });
  };
  M.headphones = k => {
    k.material = 'gloss'; const A = C.coral, W = C.cream, D = 0x8b6353;
    k.strap([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => onHead(PI / 2, i / 4 * 1.42, 0.037)), t => 0.07 + 0.03 * sin(t * PI), 0.036, A,
      { along: 26, out: (x, y) => [x, y, 0] });
    k.strap([-2, -1, 0, 1, 2].map(i => onHead(PI / 2, i / 2 * 0.62, 0.02)), 0.066, 0.034, D, { along: 14, out: (x, y) => [x, y, 0] });
    for (const s of [-1, 1]) k.group(s * (R.rx + 0.012), -0.02, 0, { rz: -s * PI / 2 }, g => {
      g.turn(soft([[0.07, -0.03, 0], [0.135, -0.03], [0.152, 0.0], [0.135, 0.036], [0.09, 0.04, 0]], 0.03, 2), D, { circle: true, seg: 22 });
      g.turn(soft([[0.12, 0.024, 0], [0.134, 0.045], [0.124, 0.095], [0.06, 0.112], [0, 0.114]], 0.035, 2), A, { circle: true, seg: 22 });
      g.group(0, 0.112, 0, { rx: PI / 2 }, q => q.puff(heart(0.06, 20), 0.026, W, { rows: 4 }));
    });
  };
  M.earmuffs = k => {
    k.strap([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => onHead(PI / 2, i / 4 * 1.4, 0.022)), 0.058, 0.028, C.rose, { along: 26, out: (x, y) => [x, y, 0] });
    for (const s of [-1, 1])
      k.group(s * (R.rx + 0.04), -0.03, 0, { rz: -s * PI / 2 }, g => {
        g.fluff(0, 0, 0, 0.155, C.pink, { seg: 20, rows: 12, squash: 0.68, amp: 0.1, seed: s + 9 });
      });
  };

  // ---------- glasses ----------
  // Spectacles are drawn flat, in metres from the middle between the eyes, and
  // then bent round the face, d in front of the rims.
  const onFace = (x, y, d = 0) => [x, E.y + y, -(R.rz + 0.03 + d) * sqrt(max(0.05, 1 - (x / 0.47) ** 2)) - y * 0.1];
  const pair = pts => [pts, pts.map(([x, y]) => [-x, y]).reverse()];
  // A lens outline round the doll's right eye: w x h, e = 1 round … 0.5 square.
  // Beyond w = 0.1 the two rims meet over the nose; small ones leave more of
  // the cheeks to be seen.
  const pw = (v, e) => sign(v) * abs(v) ** e;
  const lens = (w, h, e = 1, more, n = 26) => ngon(n, a => {
    const c = pw(sin(a), e), s = pw(cos(a), e), m = more ? more(c, s) : [0, 0]; return [E.x + w * c + m[0], h * s + m[1]];
  });
  // The arms of glasses that lie on a table: straight back, not round a head.
  const straight = (s, x, y) => [onFace(s * x, y), [s * (x + 0.008), E.y + y, -0.16], [s * (x + 0.006), E.y + y, 0.04], [s * x, E.y + y - 0.03, 0.17],
    [s * (x - 0.012), E.y + y - 0.11, 0.24]];
  function optician(k) {
    k.rim = (pts, r, color, o = {}) => k.rod(pts.map(([x, y]) => onFace(x, y)), r, color, { closed: true, along: 30, seg: 6, ...o });
    // The glass inside a rim, bulging a little.
    k.pane = (pts, color, o = {}) => {
      const n = pts.length, mid = i => pts.reduce((sum, p) => sum + p[i], 0) / n, { cx = mid(0), cy = mid(1), bulge = 0.014, d = 0 } = o;
      return k.surf(n, o.rows || 3, (u, v) => {
        const p = pts[round(u * n) % n], q = 1 - v;
        return onFace(cx + (p[0] - cx) * q, cy + (p[1] - cy) * q, d + bulge * (1 - q * q));
      }, color, { ...o, loop: true, flip: true });
    };
    // A slanting streak of light on a lens.
    k.glint = (x, y, len, w, o = {}) => k.surf(2, 5, (u, v) => {
      const wide = w * sin(PI * lerp(0.06, 0.94, v)) ** 0.6;
      return onFace(x + (v - 0.5) * len * 0.62 + (u - 0.5) * wide, y + (v - 0.5) * len, o.d == null ? 0.017 : o.d);
    }, 0xffffff, o);
    k.bridge = (x, y, r, color, arch = 0.018) =>
      k.rod([[x, 0], [x * 0.5, 0.8], [0, 1], [-x * 0.5, 0.8], [-x, 0]].map(([a, b]) => onFace(a, y + arch * b)), r, color, { along: 10, seg: 6 });
    // The arms, from (x, y) on the rim round to behind the ears.
    k.arms = (x, y, r, color) => {
      const T = Math.acos((E.y + y) / R.ry);
      for (const s of [-1, 1])
        k.rod(picture ? straight(s, x, y) : [onFace(s * x, y), onHead(s * 0.98, T, 0.022), onHead(s * 1.35, T, 0.015), onHead(s * 1.72, T + 0.03, 0.013),
          onHead(s * 2.02, T + 0.15, 0.013), onHead(s * 2.18, T + 0.36, 0.013)], r, color, { along: 18, seg: 6 });
    };
    return k;
  }
  // The common run of a pair of glasses. rim: [radius, colour]; tint: null for
  // clear glass or [colour (or paint), alpha]; streaks: where light plays.
  function glasses(k, pts, o) {
    optician(k);
    const [r, col] = o.rim, both = pair(pts), xs = pts.map(p => p[0]);
    for (const p of both) k.rim(p, r, col, o.rimLook);
    k.bridge(min(...xs) + r * 0.4, o.nose == null ? 0.02 : o.nose, r, col, o.arch);
    k.arms(max(...xs), o.ear == null ? 0.02 : o.ear, o.armR || max(0.011, r * 0.8), col);
    const g = o.solid ? k : (k.glass = optician(kit(k.THREE)));
    for (const p of both)
      g.pane(p, typeof o.tint[0] === 'number' ? o.tint[0] : null,
        { paint: typeof o.tint[0] === 'function' ? o.tint[0] : undefined, alpha: o.tint[1], bulge: o.bulge });
    for (const s of [-1, 1])
      for (const [x, y, len, w] of o.streaks || [[-0.026, 0.026, 0.06, 0.0175], [0.003, 0.03, 0.038, 0.009]])
        g.glint(s * E.x + x, y, len, w, { alpha: o.solid ? 1 : 0.85, d: o.bulge == null ? 0.017 : o.bulge + 0.004 });
  }
  M.glasses_round = k => glasses(k, lens(0.087, 0.087), { rim: [0.012, C.cocoa], tint: [0xffffff, 0.14] });
  // Tortoiseshell: amber clouds in dark brown.
  const shell = (x, y, z) => mix(0x6b4433, 0xc98a4b, smooth(0.5 + 0.9 * sin(x * 47 + y * 21) * sin(y * 53 - x * 17 + z * 9)));
  M.glasses_horn = k => {
    optician(k); const pts = lens(0.093, 0.079, 0.62, (c, s) => [0.007 * s, 0.006 * c]);
    for (const p of pair(pts)) k.rim(p, 0.019, null, { paint: shell });
    k.bridge(0.044, 0.026, 0.0165, 0x7a5038, 0.014); k.arms(0.232, 0.032, 0.017, 0x7a5038);
    const g = k.glass = optician(kit(k.THREE)); for (const p of pair(pts)) g.pane(p, 0xffffff, { alpha: 0.14 });
    for (const s of [-1, 1]) { g.glint(s * E.x - 0.024, 0.019, 0.056, 0.0175, { alpha: 0.85 }); g.glint(s * E.x + 0.004, 0.024, 0.036, 0.009, { alpha: 0.85 }); }
  };
  M.glasses_gold = k => {
    k.material = 'gloss';
    glasses(k, lens(0.09, 0.08, 0.86, (c, s) => [0.006 * c * s, 0]), { rim: [0.0115, C.gold], tint: [0xffffff, 0.13], arch: 0.006, nose: 0.002 });
    k.bridge(0.07, 0.054, 0.0095, C.gold, 0.01);
  };
  M.glasses_half = k => {
    optician(k);
    const y0 = -0.034, r = 0.084, bow = Array.from({ length: 9 }, (_, i) => PI * (i + 1) / 10).map(a => [E.x - r * cos(a), y0 - r * sin(a)]);
    const pts = soft([[E.x - r, y0, 0.011], ...bow, [E.x + r, y0, 0.011], [E.x, y0 + 0.004]], 0.011, 1).slice(1).reverse();
    for (const p of pair(pts)) k.rim(p, 0.0125, C.berry, { along: 26 });
    k.bridge(0.052, y0 - 0.004, 0.0115, C.berry, 0.02); k.arms(0.214, y0, 0.0115, C.berry);
    // The bead chain that keeps them from getting lost hangs round the back.
    for (let i = 0; i < 25; i++) {
      const q = i / 24, low = sin(q * PI), p = picture ? [0.25 * cos(q * PI), E.y - 0.07 - 0.17 * low, 0.2 + 0.1 * low]
        : onHead(lerp(1.75, TAU - 1.75, q), 1.72 + 0.46 * low, 0.02 + 0.03 * low);
      k.bead(...p, i % 3 ? 0.0115 : 0.018, i % 3 ? C.gold : [C.sky, C.pink][i % 2], { seg: i % 3 ? 5 : 7 });
    }
    const g = k.glass = optician(kit(k.THREE)); for (const p of pair(pts)) g.pane(p, 0xffffff, { alpha: 0.2 });
    for (const s of [-1, 1]) g.glint(s * E.x - 0.016, y0 - 0.036, 0.044, 0.016, { alpha: 0.85 });
  };
  M.glasses_cat = k => {
    glasses(k, lens(0.092, 0.07, 0.88, (c, s) => [0.026 * max(0, c) * max(0, s), 0.052 * max(0, c) ** 1.6 * (s > 0 ? 1 : 0.4)]),
      { rim: [0.0165, C.rose], tint: [0xffffff, 0.14], nose: 0.012, ear: 0.05, armR: 0.0135 });
    for (const s of [-1, 1])
      for (const [x, y, r] of [[0.217, 0.089, 0.0135], [0.193, 0.095, 0.0105], [0.231, 0.067, 0.0105]])
        k.bead(...onFace(s * x, y, 0.018), r, C.butter, { seg: 8 });
  };
  M.shades_black = k => {
    k.material = 'gloss';
    glasses(k, lens(0.1, 0.08, 0.62, (c, s) => [0.009 * s * abs(c), 0.011 * c]),
      { solid: true, rim: [0.017, 0x5a443b], armR: 0.0155, nose: 0.03, ear: 0.04, tint: [fade(0xa8866f, 0x4f3b33, E.y - 0.068, E.y + 0.045)] });
  };
  M.shades_yellow = k => {
    k.material = 'gloss'; glasses(k, lens(0.09, 0.09), { rim: [0.0115, C.gold], tint: [fade(0xffe27a, 0xffb52e, E.y - 0.072, E.y + 0.072), 0.8] });
  };
  M.shades_pink = k => glasses(k, lens(0.103, 0.095, 0.62), { rim: [0.0155, C.pink], armR: 0.014, nose: 0.036, ear: 0.044,
    tint: [fade(0xffb9c9, 0xf0618a, E.y - 0.063, E.y + 0.072), (x, y) => lerp(0.5, 0.86, smooth((y - E.y + 0.08) / 0.135))] });
  M.shades_blue = k => {
    k.material = 'gloss'; const pts = lens(0.097, 0.088, 0.9, (c, s) => [0.018 * c * max(0, -s) - 0.004 * s, s > 0 ? -0.013 * s * s : -0.01 * s * s]);
    glasses(k, pts, { rim: [0.0115, C.sky], armR: 0.0115, arch: 0.004, nose: 0.004, ear: 0.038,
      tint: [fade(0x8fd3ff, 0x2f7fe0, E.y - 0.08, E.y + 0.062), (x, y) => lerp(0.62, 0.92, smooth((y - E.y + 0.08) / 0.135))] });
    k.bridge(0.08, 0.056, 0.0095, C.sky, 0.004);
  };
  // A heart whose tip is round, so that the rim runs round it smoothly.
  const plump = [[0.032, 0.105, 0.045], [0.107, 0.092, 0.062], [0.109, 0.004, 0.053], [0, -0.112, 0.044]],
    loving = soft([[0, 0.061], ...plump, ...plump.slice(0, 3).reverse().map(([x, y, r]) => [-x, y, r]), [0, 0.061]], 0.044, 5).slice(1);
  M.shades_heart = k => glasses(k, loving.map(([x, y]) => [x * cos(0.12) + y * sin(0.12) + E.x, y * cos(0.12) - x * sin(0.12)]),
    { rim: [0.0155, C.red], rimLook: { along: 48, seg: 7 }, armR: 0.014, nose: 0.026, ear: 0.036, tint: [fade(0xff9aa2, 0xf2405a, E.y - 0.07, E.y + 0.07), 0.82],
      streaks: [[-0.044, 0.04, 0.045, 0.016], [-0.023, 0.044, 0.028, 0.008]] });
  // One sweeping lens that shimmers from colour to colour as the doll turns.
  M.shades_rainbow = k => {
    optician(k);
    const half = [[0, 0.064], [0.125, 0.08], [0.232, 0.065], [0.262, 0.012], [0.226, -0.058], [0.15, -0.088], [0.068, -0.075], [0.028, -0.034], [0, -0.018]];
    const pts = soft([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y]), half[0]], 0.031, 2).slice(1), W = C.white;
    k.rim(pts, 0.0155, W, { along: 60 }); k.arms(0.254, 0.018, 0.0155, W);
    for (const s of [-1, 1])
      k.ball(...(picture ? [s * 0.262, E.y + 0.018, -0.1] : onHead(s * 1.28, ang(E.y + 0.018), 0.02)), 0.02, 0.024, 0.024, C.pink, { seg: 10 });
    const g = k.glass = optician(kit(k.THREE)); g.material = 'rainbow'; g.pane(pts, 0xffffff, { rows: 5, cx: 0, cy: 0.01, bulge: 0.03 });
  };
  M.glasses_3d = k => {
    optician(k); const W = C.white;
    k.strap([-3, -2, -1, 0, 1, 2, 3].map(i => onFace(i * 0.085, 0.004)), 0.156, 0.016, W, { along: 18 });
    for (const [s, c] of [[1, 0xf0605c], [-1, 0x45bfe0]]) {
      const p = lens(0.08, 0.05, 0.45);
      k.pane(s > 0 ? p : pair(p)[1], c, { d: 0.019, bulge: 0.003 }); k.glint(s * E.x - 0.03, 0.01, 0.044, 0.016, { d: 0.026 });
    }
    const T = ang(E.y + 0.025);
    for (const s of [-1, 1])
      k.strap(picture ? straight(s, 0.246, 0.025) : [onFace(s * 0.246, 0.025), onHead(s * 1.0, T, 0.02), onHead(s * 1.4, T, 0.014),
        onHead(s * 1.8, T + 0.03, 0.014), onHead(s * 2.12, T + 0.12, 0.014)], 0.05, 0.014,
        (u, v, i, j) => (j > 7 && j < 10 ? 0xf0605c : j > 10 && j < 13 ? 0x45bfe0 : W), { along: 18 });
  };
  M.monocle = k => {
    k.material = 'gloss'; optician(k); const r = 0.093, pts = lens(r, r);
    k.rim(pts, 0.0155, C.gold); k.bead(...onFace(E.x + r, -0.018, 0.004), 0.0175, C.gold);
    // A chain looped over the ear and pinned at the back.
    const line = [onFace(E.x + r, -0.028), onHead(0.95, 1.98, 0.02), onHead(1.35, 2.2, 0.03), onHead(1.85, 2.16, 0.026), onHead(2.3, 1.92, 0.022),
      onHead(2.62, 1.66, 0.02)];
    k.rod(line, t => 0.0062 + 0.0052 * abs(sin(t * 34 * PI / 2)), C.gold, { along: 68, seg: 5 });
    k.group(...line[5], { ry: 0.5 }, g => g.ball(0, 0, 0, 0.032, 0.032, 0.02, C.gold, { seg: 12 }));
    const g = k.glass = optician(kit(k.THREE));
    g.pane(pts, 0xffffff, { alpha: 0.24 }); g.glint(E.x - 0.026, 0.026, 0.064, 0.019, { alpha: 0.9 }); g.glint(E.x + 0.007, 0.031, 0.041, 0.01, { alpha: 0.9 });
  };
  M.goggles = k => {
    k.material = 'gloss'; optician(k); const pts = lens(0.096, 0.073, 0.84), A = C.coral, B = C.yellow;
    for (const p of pair(pts)) { k.rim(p, 0.0235, A, { seg: 7 }); k.pane(p, null, { paint: fade(0xbdeaff, 0x5db4ea, E.y - 0.053, E.y + 0.062), bulge: 0.028 }); }
    for (const s of [-1, 1]) { k.glint(s * E.x - 0.026, 0.016, 0.054, 0.02, { d: 0.032 }); k.glint(s * E.x + 0.005, 0.021, 0.036, 0.01, { d: 0.032 }); }
    k.bridge(0.044, 0.008, 0.0125, B, 0.01);
    const T = a => 1.6 - 0.16 * smooth((away(a) - 1) / 1.6);
    k.strap([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => {
      const a = lerp(0.6, TAU - 0.6, i / 12); return onHead(a, T(a), 0.009 + 0.026 * smooth((0.95 - away(a)) / 0.35));
    }), 0.062, 0.014, B, { along: 36 });
    for (const s of [-1, 1]) k.ball(...onHead(s * 0.84, 1.62, 0.026), 0.03, 0.05, 0.03, A, { seg: 10 });
    k.sit(PI, T(PI), 0.0135, 0, g => g.block(0, 0, 0, 0.1, 0.014, 0.086, 0.006, A));
  };
  M.mustache = k => {
    const skin = (x, y, up) => [x, y, -R.rz * sqrt(max(0.05, 1 - (x / R.rx) ** 2 - (y / R.ry) ** 2)) - up],
      rr = [0.022, 0.031, 0.028, 0.02, 0.0135, 0.009, 0.006];
    for (const s of [-1, 1])
      k.rod([[0.005, -0.086], [0.037, -0.1], [0.074, -0.117], [0.109, -0.123], [0.139, -0.114], [0.151, -0.096],
        [0.137, -0.087]].map(([x, y]) => skin(s * x, y, 0.013)), t => {
        const q = t * 6, i = min(5, Math.floor(q)); return lerp(rr[i], rr[i + 1], q - i);
      }, 0x9a6848, { seg: 10, along: 22 });
    k.ball(...skin(0, -0.088, 0.016), 0.0185, 0.0185, 0.0165, 0x8d5d40, { seg: 10 });
  };

  // ---------- round the neck ----------
  // How far the body stands out y above (below: -) the neck ring. Below its
  // widest point it draws in again, but what hangs there hangs straight down.
  const belly = B.cut.reduce((m, p) => (p[1] > m[1] ? p : m))[0] - N.y;
  const torso = y => (y > 0 ? N.r - y * 0.7 : max(N.r, B.at(N.y + max(y, belly))));
  const onBody = (a, y, up = 0.02) => { const r = torso(y) + up; return [sin(a) * r, y, -cos(a) * r]; };
  // The band of a tie or a collar, low enough to be seen under the head.
  const band = (k, color, o = {}) => {
    const { y = -0.036, h = 0.052, up = 0.02 } = o;
    return k.turn(soft([[torso(y - h / 2) - 0.006, y - h / 2, 0], [torso(y - h / 2) + up, y - h / 2 + 0.001, 0.01], [torso(y) + up + 0.003, y],
      [torso(y + h / 2) + up, y + h / 2 - 0.001, 0.01], [torso(y + h / 2) - 0.02, y + h / 2, 0]], 0.01, 1), color,
        { circle: true, seg: o.seg || 36, paint: o.paint });
  };
  // A piece made round (0, 0, 0) with its back toward +z, laid on the body at
  // azimuth a and height y.
  const wear = (k, a, y, up, make) => { const p = onBody(a, y, up); return k.group(...p, { ry: -a }, g => g.group(0, 0, 0, { rx: -0.32 }, make)); };
  // A clasp at the nape: that is the side everybody sees.
  const clasp = (k, color, y = -0.036) => wear(k, PI, y, 0.03, g => g.ball(0, 0, 0, 0.026, 0.026, 0.016, color, { seg: 12 }));
  // What a bow tie hangs on.
  const collar = (k, color, metal) => { if (!picture) { band(k, color); clasp(k, metal); } };
  M.bowtie_red = k => {
    collar(k, tone(C.red, 0.93), C.gold);
    wear(k, 0, -0.07, 0.036, g => g.bow({ L: 0.205, W: 0.1, D: 0.056, color: C.red, wrap: 0.3, lift: 0.06, knotW: 0.19 }));
  };
  // Pointed ends, and cream piping round the edge.
  M.bowtie_navy = k => {
    collar(k, C.navy, C.white);
    const half = [[0, -0.03, 0.004], [0.125, -0.098, 0.026], [0.225, 0, 0.014], [0.125, 0.098, 0.026], [0, 0.03, 0.004]];
    const wing = soft([[0, 0], ...half, [0, 0]], 0.02, 3).slice(1, -1);
    wear(k, 0, -0.07, 0.038, g => {
      for (const s of [-1, 1]) g.group(0, 0, 0, { ry: s < 0 ? PI + 0.28 : -0.28 }, q => {
        q.puff(wing, 0.062, null, { rows: 8, cx: 0.1, edge: 0.8, paint: x => mix(0x3f4f86, 0x6079b8, smooth(x / 0.13)) });
        q.rod(wing.map(([x, y]) => [x, y, 0]), 0.0085, C.white, { closed: true, along: 34, seg: 5 });
      });
      g.ball(0, 0, 0, 0.036, 0.048, 0.044, 0x4a5b96, { seg: 14 });
    });
  };
  M.bowtie_dot = k => {
    collar(k, tone(C.sky, 0.95), C.white);
    const at = [];
    for (const [u, v] of [[0.5, 0.42], [0.4, 0.66], [0.6, 0.66], [0.5, 0.88], [0.33, 0.45], [0.67, 0.45]]) at.push([u, v, 0.02], [0.5 - u, v, 0.02]);
    wear(k, 0, -0.072, 0.036, g => g.bow({ L: 0.2, W: 0.11, D: 0.055, color: C.sky, wrap: 0.3, lift: 0.04, knotW: 0.19, dots: { color: C.white, at } }));
  };
  M.bowtie_check = k => {
    const A = 0xf07a62, B = 0xfbbba6, W = C.white, weave = (u, v, i, j) => { const p = (i >> 1) % 2, q = (j >> 1) % 2; return p && q ? A : p || q ? B : W; };
    collar(k, A, W);
    wear(k, 0, -0.07, 0.036, g => {
      for (const s of [-1, 1])
        g.group(0, 0, 0, { ry: s < 0 ? PI + 0.3 : -0.3 }, q => q.loop(0.205, 0.102, 0.052, weave, { lift: 0.06, seg: 20, rows: 14, pleat: 0.25 }));
      g.ball(0, 0, 0, 0.038, 0.05, 0.054, A, { seg: 14 });
    });
  };
  M.bowtie_mint = k => {
    const A = 0x9fdcc6; collar(k, tone(A, 0.95), C.butter);
    wear(k, 0, -0.078, 0.036, g => {
      g.bow({ L: 0.205, W: 0.115, D: 0.075, color: A, wrap: 0.32, lift: -0.05, knotW: 0.18, tail: 0.15, spread: 0.5, tailW: 0.085 });
      g.ball(0, 0, -0.07, 0.026, 0.026, 0.014, C.butter, { seg: 12 });
    });
  };
  M.necktie = k => {
    const A = 0x5f93d6, S = C.butter, W = C.white, hw = y => (y > -0.31 ? lerp(0.03, 0.066, clamp((-0.08 - y) / 0.23, 0, 1)) : 0.066);
    // A white shirt collar, its points in front.
    if (!picture) {
      k.turn(soft([[torso(-0.075) - 0.004, -0.078, 0], [torso(-0.075) + 0.018, -0.076, 0.008], [torso(-0.03) + 0.024, -0.03], [torso(0) + 0.018, 0.004, 0.01],
        [torso(0) - 0.02, 0.004, 0]], 0.012, 1), W, { circle: true, seg: 36 });
      for (const s of [-1, 1])
        k.surf(6, 2, (u, v) => {
          const q = s > 0 ? u : 1 - u, a = s * lerp(0.05, 0.62, q), y = lerp(lerp(-0.13, -0.075, abs(q * 2 - 0.55) / 1.45), 0.002, v);
          return onBody(a, y, 0.036 - 0.01 * v);
        }, W);
    }
    // The stripes run along the rows of the sheet, which is why they lean.
    const Z = [[1, 0], [0.86, 0.8], [0, 1], [-0.86, 0.8], [-1, 0], [-0.86, -0.8], [0, -1], [0.86, -0.8]];
    k.surf(8, 19, (u, v) => {
      const [x0, z0] = Z[round(u * 8) % 8], y0 = lerp(-0.4, -0.06, v), x = x0 * hw(y0), y = min(-0.05, max(y0 + x * 0.62, -0.385 + abs(x) * 0.95));
      return [x, y, -(torso(y) + 0.032 + z0 * 0.011)];
    }, (u, v, i, j) => (j % 4 === 1 ? S : A), { loop: true, flip: true });
    wear(k, 0, -0.06, 0.044, g => g.puff(soft([[-0.028, -0.034], [0.028, -0.034], [0.044, 0.03], [-0.044, 0.03], [-0.028, -0.034]], 0.014, 2), 0.056, A,
      { edge: 0.7, rows: 6 }));
  };
  M.neck_ribbon = k => {
    const A = 0xc75d7c; band(k, A, { h: 0.032, up: 0.014 });
    wear(k, 0, -0.062, 0.028, g => {
      g.bow({ L: 0.135, W: 0.062, D: 0.034, color: A, wrap: 0.25, tilt: -0.12, knotW: 0.18 }); g.ball(0, 0, -0.032, 0.019, 0.019, 0.014, C.white, { seg: 10 });
    });
    for (const s of [-1, 1])
      k.strap([-0.07, -0.14, -0.22, -0.3, -0.37].map((y, i) => onBody(s * (0.06 + 0.07 * i), y, 0.022 + 0.006 * sin(i * 2))), t => 0.034 + 0.018 * t, 0.013,
        tone(A, 0.96), { along: 14, notch: 0.034 });
    wear(k, PI, -0.036, 0.026, g => g.bow({ L: 0.06, W: 0.032, D: 0.018, color: A, wrap: -0.2 }));
  };
  // Knitted scarves: a fat roll whose ribs slant like twisted wool, and ends
  // that hang down the jumper. color(i): the colour of the i-th rib. fringe: its
  // colour, or null for none.
  const roll = (k, color, o = {}) => {
    const ribs = o.ribs || 24, slant = o.slant == null ? 2 : o.slant, r = 0.062;
    return k.surf(9, ribs * 4, (u, v) => {
      const a = v * TAU, b = -u * TAU, y = -0.044 - 0.012 * cos(a), q = r * (1 + 0.1 * cos(a * ribs + slant * b)), d = torso(y) + 0.032 + cos(b) * q;
      return [sin(a) * d, y + sin(b) * q * 0.94, -cos(a) * d];
    }, slant ? null : (u, v, i, j) => tone(color((j + 2) >> 2), (j + 2) % 4 === 1 || (j + 2) % 4 === 2 ? 1 : 0.94),
      { loop: true, closed: true, tint: slant ? (u, v) => tone(color(0), 0.95 + 0.08 * cos((v * ribs - slant * u) * TAU)) : null });
  };
  const hang = (k, a0, a1, y1, w, color, fringe, rows = 20) => {
    const n = 5, pts = Array.from({ length: n }, (_, i) => { const q = i / (n - 1); return onBody(lerp(a0, a1, q), lerp(-0.05, y1, q), 0.05 - 0.016 * q); });
    k.strap(pts, w, t => 0.048 * (1 + 0.13 * cos(t * PI * rows)), null, { along: rows, tint: (u, v) => {
      const j = round(v * (rows + 2)); return tone(color(j), j % 2 ? 1 : 0.86);
    } });
    const e = pts[n - 1], d = e.map((x, i) => x - pts[n - 2][i]), l = hypot(...d);
    if (fringe != null) for (let i = 0; i < 5; i++) {
      const x = (i - 2) * w * 0.2, c = [e[0] + cos(a1) * x, e[1], e[2] + sin(a1) * x];
      k.rod([-0.01, 0.055].map(q => c.map((p, m) => p + d[m] / l * q)), 0.0125, fringe, { seg: 5, along: 2 });
    }
  };
  M.scarf_red = k => {
    roll(k, () => C.red);
    hang(k, 0.34, 0.42, -0.31, 0.125, () => C.red, C.white); hang(k, PI - 0.3, PI - 0.36, -0.3, 0.125, () => C.red, C.white);
  };
  M.scarf_stripe = k => {
    const S = [C.sky, C.sky, C.white, C.yellow, C.yellow, C.white];
    roll(k, i => S[i % 6], { slant: 0 });
    // Both ends thrown over the shoulder, one longer.
    hang(k, PI + 0.42, PI + 0.5, -0.37, 0.13, j => S[(j >> 1) % 6], C.sky, 24);
    hang(k, PI + 0.1, PI - 0.06, -0.24, 0.12, j => S[((j >> 1) + 3) % 6], C.yellow, 16);
  };
  M.bandana = k => {
    // A square folded in half: its corner in front, the ends tied at the back.
    const A = 0x6fa6e3, W = C.white, f = (u, v) => {
      const t = 1 - v, s = (u - 0.5) * 1.97 * (1 - t * 0.985), a = Math.asin(s) * 1.1;
      return onBody(a, -0.02 - 0.31 * t - 0.012 * (1 - s * s) * (1 - t), 0.016 + 0.022 * smooth(t / 0.3) + 0.009 * cos(a * 7) * smooth(t / 0.25) * (1 - t));
    };
    k.surf(26, 11, f, (u, v, i) => (i === 1 || i === 24 ? W : A));
    k.surf(26, 11, (u, v) => { const p = f(u, v), q = 1 - 0.015 / hypot(p[0], p[2]); return [p[0] * q, p[1], p[2] * q]; }, tone(A, 0.9), { flip: true });
    for (const [u, v, r] of [[0.5, 0.5, 0.038], [0.5, 0.22, 0.018], [0.33, 0.78, 0.024], [0.67, 0.78, 0.024], [0.36, 0.55, 0.017], [0.64, 0.55, 0.017],
      [0.5, 0.79, 0.019], [0.21, 0.83, 0.018], [0.79, 0.83, 0.018]])
      k.spot(f, u, v, r, W, 0.005, { rows: 1, ...(r > 0.03 ? { lobes: 5 } : { seg: 12 }) });
    band(k, tone(A, 0.97), { h: 0.056, up: 0.032 });
    wear(k, PI, -0.05, 0.05, g => {
      for (const s of [-1, 1]) g.group(0, 0, 0, { rz: s * 2.2 }, q => q.leaf(0.2, 0.056, tone(A, 1.05), { belly: 0.72, tip: 1.5, thick: 0.022, bend: 0.1 }));
      g.ball(0, 0, 0, 0.044, 0.04, 0.038, tone(A, 0.95), { seg: 14 });
    });
  };
  M.lace_collar = k => {
    const W = C.white, n = 13, f = (u, v) => {
      const a = u * TAU, t = 1 - v, c = abs(sin(a * n / 2)) ** 0.7, y = -0.002 - (0.078 + 0.034 * c) * t;
      return onBody(a, y, 0.018 + 0.05 * sin(t * PI * 0.62));
    };
    k.surf(n * 6, 5, f, W, { loop: true });
    k.surf(n * 6, 2, (u, v) => { const p = f(u, v); return [p[0] * 0.955, p[1] - 0.012, p[2] * 0.955]; }, 0xf1dccb, { loop: true, flip: true });
    // The holes in the lace.
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      k.spot(f, u, 0.3, 0.017, 0xf3c9b6, 0.003, { seg: 9, rows: 1 }); k.spot(f, u + 0.5 / n, 0.56, 0.0115, 0xf3c9b6, 0.003, { seg: 7, rows: 1 });
    }
    band(k, C.pink, { y: -0.016, h: 0.028, up: 0.02 });
    wear(k, 0, -0.03, 0.05, g => g.bow({ L: 0.085, W: 0.045, D: 0.026, color: C.pink, wrap: 0.2 }));
    wear(k, PI, -0.03, 0.05, g => g.bow({ L: 0.075, W: 0.04, D: 0.024, color: C.pink, wrap: -0.2 }));
  };
  M.pearls = k => {
    k.material = 'gloss'; const n = 25;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, front = max(0, cos(a)) ** 3, r = 0.0295 + 0.0125 * front;
      k.ball(...onBody(a, -0.036 - 0.055 * front, 0.026), r, r, r, i % 2 ? 0xfff3ea : 0xf5d5da, { seg: 9 });
    }
    wear(k, PI, -0.04, 0.036, g => g.puff(heart(0.052, 16), 0.038, C.gold, { rows: 4 }));
  };
  M.bell_collar = k => {
    k.material = 'gloss'; band(k, C.red, { h: 0.058 });
    for (let i = 0; i < 14; i++) {
      const a = (i + 0.5) / 14 * TAU; if (away(a) > 0.3 && away(a) < 2.9) k.bead(...onBody(a, -0.036, 0.024), 0.0125, C.butter, { seg: 7 });
    }
    wear(k, 0, -0.112, 0.052, g => {
      g.ball(0, 0, 0, 0.066, 0.064, 0.064, C.gold, { seg: 20 });
      g.rod(ngon(10, a => [sin(a) * 0.0665, -0.006, -cos(a) * 0.0665]), 0.0075, 0xd99a2c, { closed: true, along: 22, seg: 5 });
      g.rod([[0, -0.03, -0.0585], [0, -0.05, -0.045]], 0.0085, 0x8b5a3b, { seg: 6, along: 3 });
      g.ball(0, -0.026, -0.0575, 0.013, 0.013, 0.008, 0x8b5a3b, { seg: 9 });
      g.rod(ngon(6, a => [sin(a) * 0.017, 0.07 + cos(a) * 0.017, 0]), 0.0075, C.gold, { closed: true, along: 12, seg: 5 });
    });
    wear(k, PI, -0.036, 0.032, g => {
      g.rod([[-0.034, -0.03], [0.034, -0.03], [0.034, 0.03], [-0.034, 0.03]].map(([x, y]) => [x, y, 0]), 0.008, C.gold, { closed: true, along: 20, seg: 5 });
    });
  };
  M.flower_lei = k => {
    const n = 11, cols = [[C.coral, C.butter], [C.yellow, 0xf08a5a], [C.pink, C.white], [C.white, C.daisy], [C.lilac, C.butter]];
    k.rod(ngon(12, a => onBody(a, -0.056, 0.02)), 0.026, C.leaf, { closed: true, along: 26, seg: 5 });
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, c = cols[i % 5], p = onBody(a, -0.058 - 0.012 * (i % 2), 0.05);
      k.group(...p, k.aim([sin(a), 0.5, -cos(a)], i), g => g.flower(0.086, 5, c[0], c[1], { thick: 0.4, cup: 0.12, heart: 0.32 }));
    }
  };
  M.camera = k => {
    k.material = 'gloss'; const A = C.mint, W = C.white, y = -0.205, z = -torso(y) - 0.072;
    if (!picture)
      for (const s of [-1, 1])
        k.strap([onBody(s * PI, -0.03, 0.022), onBody(s * 2.3, -0.028, 0.022), onBody(s * 1.5, -0.03, 0.024), onBody(s * 0.8, -0.08, 0.03),
          [s * 0.106, y + 0.05, z]], 0.034, 0.014, 0xc98a5a, { along: 18 });
    wear(k, 0, y, 0.062, g => {
      g.block(0, 0, 0, 0.2, 0.125, 0.075, 0.026, A); g.block(0, 0.052, 0, 0.196, 0.034, 0.08, 0.014, W); g.block(-0.05, 0.075, 0, 0.056, 0.03, 0.05, 0.01, W);
      g.group(0.012, -0.012, -0.034, { rx: -PI / 2 }, q => {
        q.turn(soft([[0.052, 0, 0], [0.052, 0.034, 0.008], [0.036, 0.036, 0.004], [0.034, 0.026, 0]], 0.008, 1), W, { circle: true, seg: 22 });
        q.ball(0, 0.024, 0, 0.036, 0.013, 0.036, 0x587bb2, { seg: 16 });
      });
      g.ball(-0.002, 0.004, -0.0675, 0.0105, 0.0105, 0.004, 0xffffff, { seg: 8 });
      g.ball(-0.068, 0.05, -0.04, 0.016, 0.0115, 0.006, C.butter, { seg: 8 }); g.ball(0.068, 0.074, 0, 0.018, 0.012, 0.018, C.red, { seg: 10 });
      for (const s of [-1, 1]) g.ball(s * 0.104, 0.036, 0, 0.012, 0.014, 0.014, C.gold, { seg: 8 });
    });
    if (!picture) wear(k, PI, -0.03, 0.03, g => g.block(0, 0, 0, 0.06, 0.046, 0.016, 0.008, C.mint));
  };

  // ---------- snacks ----------
  // Held up by the origin in both hands, looked at from either side.
  const both = make => { for (const ry of [0, PI]) make(ry); };
  // Something printed or stuck on the front (z = -d) and on the back.
  const prints = (k, d, make) => both(ry => k.group(0, 0, 0, { ry }, g => g.group(0, 0, -d, { ry: PI }, make)));
  const straw = (k, pts, a, b, r = 0.0088) => k.rod(pts, r, (u, v, i, j) => ((j >> 1) % 2 ? a : b), { along: 22, seg: 7 });
  // A slice of citrus standing in the plane z = 0.
  const citrus = (k, r, th, peel, flesh, n = 40) => {
    const Q = [0, 0.2, 0.74, 0.84, 1, 1, 0.84, 0.74, 0.2, 0];
    k.surf(n, 9, (u, v) => {
      const j = round(v * 9), a = u * TAU; return [cos(a) * Q[j] * r, sin(a) * Q[j] * r, (j < 5 ? -1 : 1) * th / 2 * (j === 4 || j === 5 ? 0.6 : 1)];
    }, (u, v, i, j) => { const m = min(j, 8 - j); return m > 2 ? peel : m === 2 || (i % 5 === 0 && m < 2) ? 0xfff3d6 : flesh; }, { loop: true, flip: true });
  };
  M.juice_orange = k => {
    const r = y => lerp(0.058, 0.074, (y + 0.055) / 0.21), y1 = 0.155;
    k.turn(soft([[0, -0.046], [r(-0.046) - 0.006, -0.046, 0.012], [r(0.115) - 0.006, 0.115, 0.004], [0, 0.115]], 0.01, 2), null,
      { circle: true, seg: 28, paint: fade(0xffa03a, 0xffc65a, -0.05, 0.11) });
    straw(k, [[0.02, 0.06, 0], [-0.004, 0.14, 0], [-0.016, 0.185, 0], [-0.034, 0.208, 0], [-0.062, 0.214, 0]], C.white, C.coral);
    k.group(0.066, y1 - 0.004, 0, { rz: 0.35 }, g => citrus(g, 0.05, 0.016, 0xff9a36, 0xffb655));
    k.ball(-0.03, 0.118, 0.02, 0.022, 0.02, 0.022, 0xfff0c8, { seg: 8 }); k.ball(0.012, 0.118, -0.034, 0.022, 0.018, 0.02, 0xfff0c8, { seg: 8 });
    const g = k.glass = kit(k.THREE);
    g.turn(soft([[0, -0.057], [r(-0.055), -0.057, 0.016], [r(y1), y1, 0]], 0.016, 3), 0xffffff, { circle: true, seg: 28, alpha: 0.24 });
    g.rod(ngon(14, a => [sin(a) * r(y1), y1, -cos(a) * r(y1)]), 0.0052, 0xffffff, { closed: true, along: 28, seg: 5, alpha: 0.75 });
    both(ry => g.group(0, 0, 0, { ry: ry + 0.55 }, q => q.surf(2, 6, (u, v) => {
      const y = lerp(-0.025, 0.11, v), a = (u - 0.5) * 0.3 * sin(PI * lerp(0.08, 0.92, v)) ** 0.5;
      return [sin(a) * (r(y) + 0.002), y, -cos(a) * (r(y) + 0.002)];
    }, 0xffffff, { alpha: 0.6 })));
  };
  M.milk_banana = k => {
    k.material = 'gloss'; const B = 0xffeeb4;
    k.turn(soft([[0, -0.062], [0.05, -0.062, 0.01], [0.062, -0.04], [0.079, 0.012, 0.03], [0.079, 0.034, 0], [0.084, 0.036, 0.002], [0.084, 0.046, 0.002],
      [0.079, 0.048, 0], [0.079, 0.07, 0.03], [0.062, 0.122], [0.056, 0.13, 0]], 0.014, 2), B, { circle: true, seg: 28 });
    k.turn(soft([[0.054, 0.126, 0], [0.064, 0.127, 0.003], [0.064, 0.137, 0.003], [0.052, 0.14, 0.004], [0, 0.138]], 0.004, 1), 0x8ecb86,
      { circle: true, seg: 28 });
    straw(k, [[0.018, 0.12, 0], [0.012, 0.165, 0], [0.004, 0.196, 0], [-0.014, 0.215, 0], [-0.042, 0.222, 0]], C.white, 0x9ad692);
    // A banana on the front, and one on the back.
    prints(k, 0.077, g => g.rod([[-0.044, 0.024, 0.006], [-0.03, -0.002, 0], [-0.002, -0.016, -0.003], [0.028, -0.008, 0], [0.044, 0.012, 0.006]],
      t => lerp(0.006, 0.0165, sin(PI * clamp(t, 0.04, 0.96)) ** 0.7), null,
        { along: 12, seg: 8, paint: x => (x < -0.04 || x > 0.043 ? 0xa3763f : 0xffc83a) }));
  };
  M.milk_strawberry = k => {
    const P = 0xffb4bf, W = C.white, w = 0.058, y0 = 0.062, y1 = 0.118, q0 = w * 1.03,
      flat = (a, b, c, d, color) => k.surf(1, 1, (u, v) => (v ? (u ? c : d) : (u ? b : a)), color, { flip: true });
    k.block(0, 0, 0, w * 2, 0.124, w * 2, 0.012, P);
    // The gable: two slopes, two folded ends, and the crimped fin.
    for (const s of [-1, 1]) {
      flat([-s * q0, y0, s * q0], [s * q0, y0, s * q0], [s * w * 0.97, y1, s * 0.004], [-s * w * 0.97, y1, s * 0.004], W);
      flat([s * q0, y0, s * q0], [s * q0, y0, -s * q0], [s * w * 0.55, y1, 0], [s * w * 0.55, y1, 0], tone(P, 1.35));
    }
    k.block(0, y1 + 0.012, 0, w * 2 - 0.002, 0.034, 0.014, 0.006, P);
    const wall = u => {
      const n = Math.floor(u * 4) % 4, t = (u * 4 % 1) * 2 - 1, x = clamp(t * q0, 0.004 - q0, q0 - 0.004), z = q0 - (abs(t) === 1 ? 0.004 : 0);
      return [[x, -z], [z, x], [-x, z], [-z, -x]][n];
    };
    k.surf(56, 1, (u, v) => { const [x, z] = wall(u); return [x, v ? y0 : 0.028 + 0.009 * cos(u * TAU * 8), z]; }, W, { loop: true });
    prints(k, w + 0.001, g => {
      g.puff(soft([[0, -0.046], [0.03, -0.012, 0.02], [0.034, 0.012, 0.014], [0, 0.017, 0.01], [-0.034, 0.012, 0.014], [-0.03, -0.012, 0.02], [0, -0.046]],
        0.016, 3), 0.024, 0xf0606a, { rows: 6, cy: -0.012 });
      g.group(0, 0.014, 0.006, { rz: PI }, q => q.puff(star(0.026, 0.45), 0.014, 0x7fb45a, { rows: 4 }));
      for (const [x, y] of [[-0.013, -0.004], [0.011, -0.007], [-0.002, -0.02], [0.017, 0.004], [-0.021, 0.005], [0.002, -0.034]])
        g.ball(x, y, 0.011, 0.0024, 0.0036, 0.003, 0xffe9a8, { seg: 5 });
    });
    straw(k, [[0.026, 0.07, -0.02], [0.03, 0.14, -0.034], [0.034, 0.18, -0.042], [0.05, 0.2, -0.048], [0.074, 0.204, -0.054]], W, C.rose);
  };
  M.cocoa = k => {
    k.material = 'gloss'; const A = 0xf07f6a, W = C.white, y1 = 0.09;
    k.turn(soft([[0, -0.056], [0.058, -0.056, 0.016], [0.075, -0.01], [0.077, y1, 0.007], [0.066, y1, 0.007], [0.064, 0.06, 0]], 0.02, 3), null,
      { circle: true, seg: 30, paint: (x, y, z) => (hypot(x, z) < 0.0725 && y > 0.05 ? 0xffe9dc : A) });
    k.turn([[0.066, 0.068], [0.03, 0.07], [0, 0.07]], 0x8a5638, { circle: true, seg: 24 });
    k.rod([[0.07, 0.066, 0], [0.108, 0.062, 0], [0.122, 0.026, 0], [0.106, -0.014, 0], [0.068, -0.022, 0]], 0.0125, A, { along: 18, seg: 8 });
    prints(k, 0.0735, g => g.puff(heart(0.034, 20).map(([x, y]) => [x, y + 0.012]), 0.013, W, { rows: 4, cy: 0.012, bend: x => -x * x * 7 }));
    // Marshmallows, bobbing.
    for (const [x, z, ry, rx, c] of [[-0.028, 0.014, 0.3, 0.35, W], [0.02, 0.026, 1.2, -0.4, 0xffc9cf], [0.008, -0.026, 2.1, 0.3, W],
      [-0.032, -0.032, 0.9, -0.2, 0xffc9cf], [0.043, -0.01, 0, 0.5, W]])
      k.group(x, 0.074, z, { ry, rx }, g => g.turn(soft([[0, -0.012], [0.0195, -0.012, 0.007], [0.0195, 0.02, 0.007], [0, 0.02]], 0.007, 2), c,
        { circle: true, seg: 12 }));
    k.rod([[0.03, 0.07, 0.04], [0.05, 0.13, 0.054], [0.062, 0.168, 0.062]], 0.0095, 0xb9764a, { along: 6, seg: 7 });
  };
  M.soda = k => {
    k.material = 'gloss'; const S = 0xf4ede2, Y = 0xffd648, r = 0.062;
    k.turn(soft([[0, -0.062], [0.048, -0.064, 0.004], [r, -0.046, 0.006], [r, 0.122, 0.006], [0.052, 0.14, 0.004], [0.053, 0.147, 0.002], [0.047, 0.147, 0.002],
      [0.046, 0.139, 0], [0, 0.139]], 0.004, 2), null, { circle: true, seg: 28, paint: (x, y) => (y < -0.05 || y > 0.124 ? S : Y) });
    // A white wave round the foot of the can.
    k.surf(36, 3, (u, v) => {
      const a = u * TAU, y = lerp(-0.046, 0.0 + 0.012 * sin(a * 3), v); return [sin(a) * (r + 0.0016), y, -cos(a) * (r + 0.0016)];
    }, (u, v, i, j) => (j === 2 ? C.white : 0x9ed98f), { loop: true });
    prints(k, r - 0.005, g => {
      g.group(0, 0.058, 0, {}, q => citrus(q, 0.041, 0.014, 0xf6bd2a, 0xffe579));
      g.group(0.02, 0.094, 0.004, { ry: 0.45, rz: -0.8 }, q => q.leaf(0.036, 0.014, 0x7fb45a, { thick: 0.01, seg: 8, rows: 6 }));
    });
    k.group(0, 0.142, 0, { rx: -PI / 2 }, g => g.puff(ngon(12, a => [cos(a) * 0.014, 0.012 + sin(a) * 0.021]), 0.006, 0xdccfbe, { rows: 4, cy: 0.012 }));
    straw(k, [[0.0, 0.12, -0.026], [0.012, 0.176, -0.03], [0.016, 0.203, -0.03], [0.032, 0.222, -0.03], [0.058, 0.228, -0.03]], C.white, C.rose);
  };
  M.barley_tea = k => {
    const shape = d => soft([[0, -0.062 + d], [0.054 - d, -0.062 + d, 0.014], [0.057 - d, -0.02], [0.053 - d, 0.012, 0.01], [0.053 - d, 0.056, 0.01],
      [0.057 - d, 0.086, 0.02], [0.044 - d, 0.128, 0.02], [0.024 - d, 0.146, 0.012], [0.024 - d, 0.166, 0]], 0.012, 1);
    const tea = shape(0.005).filter(p => p[1] < 0.118);
    k.turn([...tea, [0, 0.118]], null, { circle: true, seg: 26, paint: fade(0xbc6f30, 0xe8a955, -0.05, 0.12) });
    k.turn(soft([[0.024, 0.158, 0], [0.0305, 0.158, 0.003], [0.0305, 0.186, 0.005], [0, 0.187]], 0.004, 1), (u, v, i) => (i % 2 ? C.yellow : 0xf2b838),
      { circle: true, seg: 24 });
    k.turn([[0.0545, 0.002], [0.0565, 0.004], [0.0565, 0.062], [0.0545, 0.064]], C.cream, { circle: true, seg: 26 });
    // An ear of barley on the label.
    prints(k, 0.0565, g => {
      g.rod([[0, 0.008, 0], [0, 0.034, 0.002], [0.002, 0.06, 0.001]], 0.0022, 0xa27c34, { along: 4, seg: 4 });
      for (let i = 0; i < 7; i++) {
        const s = i % 2 ? 1 : -1; g.ball(s * (i === 6 ? 0 : 0.0095), 0.02 + i * 0.006, 0.0015, 0.0062, 0.0094, 0.0042, 0xe3a838, { seg: 6, rz: -s * 0.5 });
      }
    });
    const g = k.glass = kit(k.THREE); g.turn(shape(0), 0xfff2dc, { circle: true, seg: 26, alpha: 0.26 });
    both(ry => g.group(0, 0, 0, { ry: ry + 0.6 }, q => q.surf(2, 5, (u, v) => {
      const y = lerp(0.068, 0.114, v), a = (u - 0.5) * 0.36 * sin(PI * lerp(0.1, 0.9, v)) ** 0.5;
      const d = y > 0.086 ? lerp(0.0585, 0.05, (y - 0.086) / 0.03) : 0.0585;
      return [sin(a) * d, y, -cos(a) * d];
    }, 0xffffff, { alpha: 0.7 })));
  };
  M.cookie = k => {
    const r = 0.098, cy = 0.066, bites = [[0.06, 0.09, 0.033], [0.094, 0.05, 0.031]];
    // Along each ray from the middle, stop where a bite begins.
    const edge = ngon(52, a => {
      const x = cos(a), y = sin(a);
      let d = r * (1 + 0.016 * sin(a * 5 + 1) + 0.01 * sin(a * 9));
      for (const [bx, by, br] of bites) {
        const m = x * bx + y * by, h = br * br - (bx * bx + by * by - m * m); if (h > 0 && m > 0) d = min(d, m - sqrt(h));
      } return [x * d, y * d];
    });
    k.group(0, cy, 0, { rz: 0.1 }, g => {
      g.puff(edge, 0.052, null, { edge: 0.55, rows: 8, paint: (x, y) => mix(0xf3c98a, 0xd9994f, smooth((hypot(x, y) / r - 0.6) / 0.42)) });
      let n = 0;
      prints(g, 0.0235, q => {
        for (const [x, y, s] of [[-0.05, 0.03, 1.1], [0.0, 0.052, 0.95], [-0.012, 0.004, 1.15], [0.036, 0.0, 1], [-0.056, -0.022, 0.95], [0.018, -0.046, 1.1],
          [-0.026, -0.058, 0.9], [0.058, -0.034, 0.85]])
          q.ball(n ? -x : x, y, 0, 0.0155 * s, 0.0135 * s, 0.012, 0x74472f, { seg: 8, rz: x * 30 });
        n++;
      });
    });
  };
  // A crisp: an oval bent up at its ends.
  const crisp = (k, x, y, z, o) => k.group(x, y, z, o, g => {
    const f = (u, v) => { const a = u * TAU, q = 1 - v, X = cos(a) * q * 0.04, Y = sin(a) * q * 0.052; return [X, Y, 9 * (Y * Y - X * X)]; };
    for (const s of [-1, 1])
      g.surf(20, 3, (u, v) => {
        const p = f(u, v); return [p[0], p[1], p[2] + s * 0.003];
      }, null, { loop: true, flip: s > 0, tint: (u, v) => mix(0xf3bd5c, 0xffe39a, smooth(v * 2.2)) });
  });
  M.chips = k => {
    k.material = 'gloss'; const A = C.yellow, W = C.white, T = 0xf07a5c;
    const bag = (d, top) => (u, v) => {
      const a = u * TAU, t = v, i = round(u * 36), hx = 0.07 + 0.005 * cos(t * PI * 2) - d;
      const hz = lerp(0.003, 0.043, sin(min(1, t * 1.5) * PI / 2)) * (t > 0.75 ? lerp(1, 0.86, (t - 0.75) * 4) : 1) - d;
      return [sin(a) * hx, lerp(-0.066, 0.11, t) + (v === 1 ? top * (i % 2 ? 1 : -1) : 0) + 0.004 * sin(a * 2) * t, -cos(a) * hz * (1 + 0.05 * cos(a * 5) * t)];
    };
    k.surf(36, 12, bag(0, 0.0045), (u, v, i, j) => (j < 1 || j > 10 ? T : j === 1 || j === 10 ? W : A), { loop: true });
    k.surf(36, 3, (u, v) => bag(0.004, 0.0045)(u, 1 - v * 0.4), 0xf2d9b0, { loop: true });
    // The badge: one crisp, as if printed.
    prints(k, 0.0425, p => p.group(0, 0.014, 0, { rx: 0.17 }, w => w.group(0, -0.014, 0, {}, g => {
      g.puff(ngon(22, a => [cos(a) * 0.043, 0.014 + sin(a) * 0.036]), 0.012, W, { rows: 4, cy: 0.014 });
      g.group(0, 0.014, 0.005, { rz: -0.35 }, q => {
        q.puff(ngon(18, a => [cos(a) * 0.03, sin(a) * 0.022]), 0.012, null,
          { rows: 5, paint: (x, y) => mix(0xffdf8e, 0xf2b24c, smooth((hypot(x / 0.03, y / 0.022) - 0.6) / 0.4)) });
        for (const [x, y] of [[-0.012, 0.005], [0.01, 0.007], [0.002, -0.008]]) q.ball(x, y, 0.0055, 0.0028, 0.0022, 0.0015, 0xd98f35, { seg: 5 });
      });
    })));
    crisp(k, -0.032, 0.122, 0.008, { rz: 0.42, ry: 0.25 });
    crisp(k, 0.032, 0.126, -0.008, { rz: -0.42, ry: -0.25 }); crisp(k, 0.002, 0.146, 0.001, { rz: 0.05, ry: 0.06 });
  };
  M.popcorn = k => {
    const R0 = 0.052, R1 = 0.077, y0 = -0.062, y1 = 0.078, wall = (u, v) => {
      const a = u * TAU, r = lerp(R0, R1, v); return [sin(a) * r, lerp(y0, y1, v) + (v === 1 ? 0.011 * abs(sin(a * 8)) ** 0.6 : 0), -cos(a) * r];
    };
    k.surf(64, 3, wall, (u, v, i) => ((i >> 2) % 2 ? C.white : 0xec6a5c), { loop: true });
    k.turn([[0, y0], [R0, y0]], C.white, { circle: true, seg: 16 });
    const rnd = rng(4), at = [[0, 0.142, 0, 1.15]];
    for (let i = 0; i < 6; i++) at.push([sin(i * TAU / 6) * 0.036, 0.124, cos(i * TAU / 6) * 0.036, 1.05]);
    for (let i = 0; i < 10; i++) at.push([sin(i * TAU / 10 + 0.3) * 0.063, 0.093 + 0.008 * (i % 2), cos(i * TAU / 10 + 0.3) * 0.063, 1]);
    at.push([0.084, 0.114, -0.02, 0.8]);    // one that is getting away
    at.forEach(([x, y, z, s], i) => k.fluff(x + (rnd() - 0.5) * 0.008, y, z, 0.026 * s, [0xfff6dc, 0xffe39a, 0xfffaf0][i % 3],
      { seg: 9, rows: 7, amp: 0.13, seed: i + 3 }));
    prints(k, 0.066, g => g.group(0, 0.006, 0, { rx: 0.177 }, q => {
      q.puff(ngon(20, a => [cos(a) * 0.034, sin(a) * 0.027]), 0.014, 0xffd766, { rows: 4 });
      q.fluff(0, 0, 0.008, 0.015, 0xfffaf0, { seg: 8, rows: 6, amp: 0.15 });
    }));
  };
  const exp2 = x => Math.exp(-x * x);
  M.pretzel = k => {
    k.material = 'gloss';
    const half = [[-0.066, -0.036, 0.022], [-0.036, 0.004, 0.018], [0.004, 0.042, 0.015], [0.03, 0.088, 0.004], [0.066, 0.124, 0], [0.108, 0.098, 0],
      [0.12, 0.044, 0], [0.098, -0.014, 0], [0.05, -0.05, 0]];
    // The two halves pass each other in the middle, one in front.
    const path = [...half, [0, -0.06, 0], ...half.slice().reverse().map(([x, y, z], i) => [-x, y, i > 5 ? -z : z])];
    k.group(0, 0.03, 0, { scale: [0.94, 0.94, 0.94] }, g => {
      g.rod(path, t => 0.0205 + 0.0075 * exp2((t - 0.5) / 0.13), null,
        { along: 92, seg: 8, paint: (x, y, z) => mix(0xa7602f, 0xd18c4a, clamp(0.5 + y * 4 + abs(z) * 4, 0, 1)) });
      const c = new k.THREE.CatmullRomCurve3(path.map(p => new k.THREE.Vector3(...p)), false, 'catmullrom', 0.5);
      for (let i = 0; i < 17; i++) {
        const p = c.getPointAt(0.05 + i * 0.056), s = i % 2 ? 1 : -1;
        g.ball(p.x, p.y + 0.004 * s, p.z + s * 0.021, 0.0058, 0.0058, 0.0046, 0xfffaf0, { seg: 5 });
      }
    });
  };
  M.donut = k => {
    k.material = 'gloss'; const R0 = 0.062, r = 0.0375, P = 0xff9fb4, cols = [C.white, C.yellow, 0x7fd0f0, 0x9adf9a, 0xf0646a, C.violet], rnd = rng(9);
    k.group(0, 0.066, 0, { rz: 0.2 }, g => {
      g.rod(ngon(12, a => [sin(a) * R0, cos(a) * R0, 0]), r, 0xe3a75f, { closed: true, along: 32, seg: 10 });
      both(ry => g.group(0, 0, 0, { ry }, q => {
        // Icing that has run a little, inside and out.
        q.surf(44, 6, (u, v) => {
          const a = u * TAU, w = v * 2 - 1, b = PI / 2 - w * (1.22 + (w < 0 ? 0.2 * sin(a * 7) : 0.1 * sin(a * 5))), d = r - 0.003 + 0.0105 * (1 - w ** 6),
            m = R0 + cos(b) * d;
          return [sin(a) * m, cos(a) * m, -sin(b) * d];
        }, P, { loop: true });
        for (let i = 0; i < 12; i++) {
          const a = (i + rnd() * 0.6) / 12 * TAU, b = PI / 2 + (i % 3 - 1) * 0.62 + (rnd() - 0.5) * 0.3, m = R0 + cos(b) * (r + 0.0085);
          q.ball(sin(a) * m, cos(a) * m, -sin(b) * (r + 0.0085), 0.0105, 0.0042, 0.0042, cols[i % 6], { seg: 5, rz: rnd() * PI });
        }
      }));
    });
  };
  M.bungeoppang = k => {
    const A = 0xecb468, D = 0xc4833f, L = 0xf6cf8d;
    k.group(0, 0.012, 0, { rz: -0.12 }, g => {
      // Tail first, then the body, its head up.
      g.puff(soft([[0, 0.0], [0.024, 0.006, 0.006], [0.058, -0.052, 0.016], [0.026, -0.056, 0.01], [0, -0.042, 0.008], [-0.026, -0.056, 0.01],
        [-0.058, -0.052, 0.016], [-0.024, 0.006, 0.006], [0, 0.0]], 0.012, 2).slice(1), 0.046, null,
          { rows: 6, cy: -0.026, edge: 0.7, flip: true, paint: (x, y) => mix(A, D, smooth(abs(x) / 0.06)) });
      const body = ngon(32, a => {
        const c = cos(a), s = sin(a); return [c * 0.069 * (1 - 0.16 * s * s * (s > 0 ? 1 : 1.4)), 0.075 + s * (s > 0 ? 0.098 : 0.088)];
      });
      g.puff(body, 0.084, null, { rows: 9, cy: 0.075, edge: 0.8, paint: (x, y) => mix(L, D, smooth((hypot(x / 0.069, (y - 0.075) / 0.095) - 0.5) / 0.55)) });
      const skin = (x, y) => 0.0415 * sqrt(max(0.02, 1 - (x / 0.069) ** 2 - ((y - 0.075) / 0.098) ** 2)) + 0.0005;
      const line = (q, pts, r = 0.0042) => q.rod(pts.map(([x, y]) => [x, y, skin(x, y)]), r, 0xb87638, { along: 7, seg: 4 });
      prints(g, 0, q => {
        // Baked in: the eye, the gill, the mouth and three rows of scales.
        q.ball(0.012, 0.132, 0.0315, 0.0135, 0.0135, 0.006, 0xffe3ad, { seg: 10 }); q.ball(0.012, 0.132, 0.0345, 0.0082, 0.0082, 0.005, 0x5d3a26, { seg: 8 });
        line(q, [[-0.05, 0.11], [-0.022, 0.097], [0.014, 0.095], [0.048, 0.108]], 0.0048); line(q, [[-0.016, 0.157], [-0.008, 0.15], [-0.002, 0.158]], 0.0036);
        for (const [x, y] of [[-0.026, 0.07], [0.022, 0.07], [-0.002, 0.046], [-0.036, 0.044], [0.034, 0.044], [-0.018, 0.02], [0.018, 0.02]])
          line(q, [[x - 0.016, y + 0.007], [x - 0.008, y - 0.006], [x + 0.008, y - 0.006], [x + 0.016, y + 0.007]], 0.0036);
      });
    });
  };
  M.tangerine = k => {
    k.material = 'gloss'; const cy = 0.046;
    k.turn(soft([[0, cy - 0.07], [0.03, cy - 0.072], [0.075, cy - 0.052], [0.094, cy - 0.002, 0.05], [0.077, cy + 0.05], [0.034, cy + 0.071],
      [0.012, cy + 0.068], [0, cy + 0.062]], 0.034, 3), null, { circle: true, seg: 32, warp: (x, y, z, a) => {
      const q = 1 + 0.014 * cos(a * 9); return [x * q, y, z * q];
    }, paint: fade(0xff9326, 0xffb347, cy - 0.06, cy + 0.06) });
    k.group(0, cy + 0.066, 0, { rx: -PI / 2 }, g => g.puff(star(0.026, 0.42), 0.012, 0x7da345, { rows: 4 }));
    k.rod([[0, cy + 0.064, 0], [0.003, cy + 0.082, 0], [0.009, cy + 0.094, 0]], 0.0062, 0x8a6a3c, { along: 5, seg: 6 });
    k.group(0.004, cy + 0.076, 0, { rz: -1.05, ry: 0.35 }, g => g.leaf(0.105, 0.034, null,
      { fold: 0.3, bend: 0.12, thick: 0.014, paint: (x, y) => (abs(x) < 0.004 ? 0xb9d67c : mix(0x6fa345, 0x96c25a, clamp(y / 0.1, 0, 1))) }));
    k.group(-0.002, cy + 0.076, 0, { rz: 0.95, ry: -0.5 }, g => g.leaf(0.07, 0.025, 0x86b450, { fold: 0.3, bend: 0.1, thick: 0.012, seg: 10, rows: 7 }));
  };
  M.macaron = k => {
    const one = (y, color, cream, o) => k.group(0, y, 0, o, g => {
      // Smooth on top, frilly at the foot; two of them round the cream.
      const r = 0.082, F = tone(color, 0.9), up = [[r - 0.012, 0.009], [r + 0.004, 0.012], [r, 0.018], [r, 0.018], [r - 0.001, 0.026], [r - 0.008, 0.036],
        [r * 0.74, 0.044], [r * 0.4, 0.0465], [0, 0.047]];
      for (const s of [1, -1])
        g.turn(s > 0 ? up : up.map(([a, b]) => [a, -b]).reverse(), (u, v, i, j) => ((s > 0 ? j : 7 - j) < 2 ? F : color),
          { circle: true, seg: 34, warp: (x, yy, z, a) => {
          const q = abs(yy) < 0.0185 && hypot(x, z) > r * 0.9 ? 1 + 0.022 * cos(a * 17 + yy * 300) : 1; return [x * q, yy, z * q];
        } });
      g.turn([[0.06, -0.01], [0.078, -0.006], [0.079, 0.006], [0.06, 0.01]], cream, { circle: true, seg: 26 });
    });
    one(-0.008, 0xa8e0c8, C.white, { rz: 0.03 }); one(0.083, 0xffb0be, C.cream, { rz: -0.1, ry: 0.4 });
    k.group(0.008, 0.139, 0, { rx: 0.25, rz: 0.1 }, g => g.puff(heart(0.024, 26), 0.017, 0xf0707c, { rows: 4 }));
  };
  M.lollipop = k => {
    k.material = 'gloss'; const r = 0.08, cy = 0.122, cols = [0xff93a8, C.white, 0xffd566, C.white, 0x8fd4f2, C.white];
    k.rod([[0, -0.078, 0], [0, 0.0, 0], [0, 0.07, 0]], 0.0085, C.white, { along: 4, seg: 8 });
    // The swirl is in the sheet itself: every ring of it is turned a little further.
    k.surf(36, 14, (u, v) => {
      const f = v * PI, q = sin(f) ** 0.62, c = cos(f), a = u * TAU + (c < 0 ? -1 : 1) * (1 - q) * 3.4;
      return [cos(a) * q * r, cy + sin(a) * q * r, -sign(c) * abs(c) ** 0.7 * 0.019];
    }, (u, v, i) => cols[(i / 3 | 0) % 6], { loop: true, flip: true });
    k.group(0, 0.032, -0.004, {}, g => g.bow({ L: 0.055, W: 0.03, D: 0.018, color: C.rose, tail: 0.05, spread: 0.45, tailW: 0.022, knotW: 0.2 }));
  };
  M.candy = k => {
    k.material = 'gloss'; const A = 0xff8a80, W = C.white;
    k.group(0, 0.062, 0, { rz: 0.62 }, g => {
      g.surf(32, 12, (u, v) => {
        const t = v * PI, a = u * TAU + (v - 0.5) * 2.4; return [cos(t) * 0.074, sin(t) * cos(a) * 0.072, sin(t) * sin(a) * 0.072];
      }, (u, v, i) => ((i >> 2) % 2 ? W : A), { loop: true });
      // The twisted ends of the wrapper.
      for (const s of [-1, 1]) {
        const fan = (u, v) => {
          const a = u * TAU, t = v, r = lerp(0.014, 0.053, t ** 0.75) * (1 + 0.13 * cos(a * 8) * t);
          return [s * (0.068 + 0.062 * t + 0.004 * cos(a * 8) * t), cos(a) * r, s * sin(a) * r];
        };
        g.surf(32, 5, fan, (u, v, i, j) => (j === 3 ? W : 0xffa79c), { loop: true, flip: true });
        g.surf(32, 3, (u, v) => { const p = fan(u, v); return [p[0] + s * 0.004, p[1] * 0.93, p[2] * 0.93]; }, 0xffc9c0, { loop: true });
        g.ball(s * 0.072, 0, 0, 0.012, 0.019, 0.019, C.yellow, { seg: 10 });
      }
    });
  };
  M.cotton_candy = k => {
    k.turn(soft([[0, -0.082], [0.008, -0.08], [0.026, 0.03], [0.024, 0.034, 0]], 0.004, 1), (u, v, i) => ((i >> 1) % 2 ? C.white : 0xffa7b6),
      { circle: true, seg: 16 });
    // Spun sugar: one soft cloud, pink running into lilac and sky blue.
    const sugar = (x, y) => {
      const t = clamp((y - 0.04) / 0.18 + x * 1.6, 0, 1); return t < 0.5 ? mix(0xffb3c6, 0xe9c3f0, t * 2) : mix(0xe9c3f0, 0xb4e0fb, t * 2 - 1);
    };
    for (const [x, y, z, r, sd] of [[0, 0.102, 0, 0.082, 1], [-0.056, 0.084, 0.01, 0.05, 2], [0.056, 0.088, -0.008, 0.051, 3], [-0.036, 0.15, -0.004, 0.05, 4],
      [0.036, 0.15, 0.006, 0.05, 5], [0.002, 0.186, 0, 0.038, 6], [0.012, 0.094, 0.05, 0.044, 8], [-0.01, 0.094, -0.052, 0.044, 9]])
      k.group(x, y, z, {}, g => g.fluff(0, 0, 0, r, null, { seg: 14, rows: 9, amp: 0.06, seed: sd, paint: (a, b) => sugar(a + x, b + y) }));
  };
  M.jelly = k => {
    k.material = 'gloss'; const g = k.glass = kit(k.THREE);
    // A dark heart inside a clear skin: that is what makes it wobble.
    const parts = [[0, 0.03, 0, 0.056, 0.06, 0.045], [0, 0.122, 0, 0.05, 0.045, 0.043], [0, 0.112, -0.038, 0.022, 0.017, 0.015]];
    for (const s of [-1, 1])
      parts.push([s * 0.036, 0.162, 0, 0.0195, 0.0195, 0.015], [s * 0.05, 0.062, -0.022, 0.018, 0.028, 0.02], [s * 0.034, -0.024, -0.03, 0.026, 0.021, 0.03]);
    parts.push([0, -0.006, 0.044, 0.015, 0.015, 0.013]);
    for (const [x, y, z, a, b, c] of parts) {
      const m = a > 0.04;
      k.ball(x, y, z, a - 0.008, b - 0.008, c - 0.007, 0xf4506a, { seg: m ? 14 : 7 }); g.ball(x, y, z, a, b, c, 0xff9aa6, { seg: m ? 18 : 11, alpha: 0.62 });
    }
    for (const s of [-1, 1]) k.ball(s * 0.019, 0.129, -0.0405, 0.0062, 0.0075, 0.005, 0x7c2438, { seg: 7 });
    k.ball(0, 0.1175, -0.0535, 0.007, 0.005, 0.004, 0x7c2438, { seg: 7 });
  };
  M.chocolate = k => {
    k.material = 'gloss'; const D = 0x8a5638, L = 0x9c6645, W = 0.112, top = 0.168, s = W / 3;
    k.block(0, 0.058, 0, W, 0.22, 0.02, 0.006, tone(D, 0.92));
    const sq = ngon(12, a => { const c = pw(cos(a), 0.4), t = pw(sin(a), 0.4); return [c * (s / 2 - 0.0025), t * (s / 2 - 0.0025)]; });
    prints(k, 0.0095, g => {
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) g.group((c - 1) * s, top - s * (r + 0.5), 0, {}, q => q.puff(sq, 0.018, (r + c) % 2 ? D : L, { rows: 4, edge: 0.55 }));
    });
    // Gold foil, torn open, and the paper sleeve.
    const box = (hx, hz, a) => { const c = pw(sin(a), 0.28), t = pw(cos(a), 0.28); return [c * hx, -t * hz]; };
    k.surf(44, 3, (u, v) => {
      const a = u * TAU, i = round(u * 44), q = box(0.0605 + 0.004 * v, 0.0165 + 0.006 * v, a);
      return [q[0], lerp(0.02, 0.066, v) + (v === 1 ? 0.013 * (i % 4 === 0 ? 1 : i % 2 ? 0 : -0.8) : 0), q[1]];
    }, 0xf6cd68, { loop: true });
    k.surf(44, 3, (u, v) => {
      const a = u * TAU, i = round(u * 44), q = box(0.0585 + 0.004 * (1 - v), 0.0145 + 0.006 * (1 - v), a);
      return [q[0], lerp(0.066, 0.03, v) + (v === 0 ? 0.013 * (i % 4 === 0 ? 1 : i % 2 ? 0 : -0.8) : 0), q[1]];
    }, 0xffe3a0, { loop: true });
    k.block(0, -0.014, 0, 0.13, 0.094, 0.042, 0.014, 0xf07f7a);
    k.surf(44, 1, (u, v) => { const q = box(0.0662, 0.0222, u * TAU); return [q[0], lerp(-0.034, 0.008, v), q[1]]; }, C.cream, { loop: true });
    prints(k, 0.0225, g => g.puff(heart(0.0165, 18).map(([x, y]) => [x, y - 0.012]), 0.01, 0xf0606a, { rows: 4, cy: -0.012 }));
  };
  M.ice_cream = k => {
    const A = 0xf3c27b, B = 0xdc9f55, y0 = 0.036;
    // The wafer's lattice, wound round the cone.
    k.surf(24, 9, (u, v) => {
      const a = u * TAU + v * 0.8, r = lerp(0.006, 0.053, v); return [sin(a) * r, lerp(-0.092, y0, v), -cos(a) * r];
    }, (u, v, i, j) => (i % 3 === 0 || j % 3 === 2 ? B : A), { loop: true });
    k.rod(ngon(12, a => [sin(a) * 0.053, y0 + 0.001, -cos(a) * 0.053]), 0.0085, B, { closed: true, along: 22, seg: 5 });
    // A scoop: a ball with a skirt where the spoon let go of it.
    const scoop = (y, r, color, n, ph) => k.turn([[r * 0.66, y - r * 0.62], [r * 1.06, y - r * 0.6], [r * 1.14, y - r * 0.44], [r * 1.04, y - r * 0.26],
      ...[-0.12, 0.25, 0.6, 0.95, 1.27].map(t => [r * cos(t), y + r * sin(t)]), [0, y + r]], color, { circle: true, seg: 28, warp: (x, yy, z, a) => {
      const low = smooth((y - r * 0.2 - yy) / (r * 0.3)), q = 1 + 0.07 * cos(a * n + ph) * low;
      return [x * q, yy - 0.011 * low * (0.5 + 0.5 * cos(a * n + ph)), z * q];
    } });
    scoop(0.074, 0.059, 0xffadbb, 6, 0); scoop(0.148, 0.05, 0xfff0c9, 5, 1);
    // Chocolate running down the top scoop, sprinkles, and a cherry.
    k.surf(30, 4, (u, v) => {
      const a = u * TAU, t = (1 - v) * (0.95 + 0.34 * sin(a * 5)), d = 0.05 + 0.0055 * (v ? 1 : 0.2);
      return [sin(t) * sin(a) * d, 0.148 + cos(t) * d, -sin(t) * cos(a) * d];
    }, 0x8a5638, { loop: true });
    const cols = [C.yellow, 0x8fd4f2, C.white, 0x9adf9a];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, t = 1.3 + 0.4 * ((i * 7) % 5) / 5;
      k.ball(sin(t) * sin(a) * 0.06, 0.074 + cos(t) * 0.06, -sin(t) * cos(a) * 0.06, 0.0092, 0.0038, 0.0038, cols[i % 4], { seg: 5, rz: i, ry: -a });
    }
    k.ball(0, 0.212, 0, 0.0205, 0.0195, 0.0205, 0xf0525c, { seg: 12 });
    k.rod([[0, 0.226, 0], [0.006, 0.245, 0], [0.02, 0.256, 0]], 0.0034, 0x8fab43, { along: 5, seg: 5 });
  };

  // ---------- for the cat ----------
  // Laid on the floor, seen from a little above and from any side. k.food is
  // what gets less while the cat eats, made round the point it shrinks to.
  const meal = (k, x, y, z) => { const f = k.food = kit(k.THREE); f.at = [x, y, z]; f.material = 'gloss'; return f; };
  // A pen for the sheet f (as given to surf): it draws in metres round (u, v),
  // x to the right and y up as seen from outside.
  const pen = (k, f, u = 0, v = 0) => {
    const e = 1e-3, V = p => new k.THREE.Vector3(...p), len = (du, dv) => V(f(u + du, v + dv)).distanceTo(V(f(u - du, v - dv))) / (2 * e);
    const lu = len(e, 0), lv = len(0, e), at = (x, y) => [u - x / lu, v + y / lv];
    return {
      dot: (x, y, r, color, up = 0.002) => k.spot(f, ...at(x, y), r, color, up, { seg: r > 0.005 ? 11 : 8, rows: 1 }),
      line: (pts, r, color) => k.rod(pts.map(p => f(...at(...p))), r, color, { along: max(4, pts.length * 2), seg: 4 }),
    };
  };
  // A paw print, r to either side.
  const paw = (p, x, y, r, color, turn = 0) => {
    for (const [a, b, q] of [[0, -0.36, 0.52], [-0.74, 0.18, 0.25], [-0.27, 0.62, 0.27], [0.27, 0.62, 0.27], [0.74, 0.18, 0.25]])
      p.dot(x + (a * cos(turn) - b * sin(turn)) * r, y + (a * sin(turn) + b * cos(turn)) * r, q * r, color);
  };
  // A contented cat's face, w to either side.
  const kitty = (p, x, y, w, ink = C.cocoa) => {
    for (const s of [-1, 1]) {
      p.line([[x + s * w * 0.6, y], [x + s * w * 0.43, y + w * 0.17], [x + s * w * 0.26, y]], w * 0.065, ink);
      p.dot(x + s * w * 0.7, y - w * 0.27, w * 0.16, 0xff9c8a);
      p.line([[x, y - w * 0.16], [x + s * w * 0.1, y - w * 0.27], [x + s * w * 0.22, y - w * 0.18]], w * 0.05, ink);
    }
    p.dot(x, y - w * 0.11, w * 0.1, 0xf0707c, 0.003);
  };
  // A cat's ear standing on the origin, to be seen from the front and from behind.
  const ear = (k, s, color, inner) => {
    const at = q => soft([[-0.6 * q, 0], [0.6 * q, 0, 0.1 * q], [0.12 * q, 1.05 * q, 0.3 * q], [-0.12 * q, 1.05 * q, 0.3 * q], [-0.6 * q, 0]], 0.2 * q, 3).slice(1);
    k.puff(at(s), s * 0.42, color, { rows: 5, cy: s * 0.4 });
    both(ry => k.group(0, s * 0.14, 0, { ry }, g => g.group(0, 0, s * 0.13, {}, q => q.puff(at(s * 0.6), s * 0.22, inner, { rows: 3, cy: s * 0.25 }))));
  };
  // A shallow dish; what is on it lies at y = DISH.
  const DISH = 0.0085, dish = (k, rim, well, o = {}) => k.turn(soft([[0, 0.001], [0.048, 0, 0.004], [0.056, 0.004], [0.076, 0.0125, 0.004], [0.0765, 0.0165, 0.002],
    [0.073, 0.0168, 0.003], [0.054, 0.0095, 0.008], [0, DISH]], 0.006, 2), null, { circle: true, seg: 28, paint: (x, y, z) => (hypot(x, z) < 0.056 && y > 0.008 ? well : rim), ...o });
  const onDish = (u, v) => [u, DISH + 0.0002, v];
  // A fish dried the way they are sold, tied by the tail with a red cord.
  M.cat_fish = k => {
    const x0 = -0.088, x1 = 0.046, back = 0x8fbfe8, side = 0xe2eef0, gold = 0xffdf9a, fin = 0x6fa3d6;
    const axis = x => 0.0519 + 1.9 * (x + 0.03) ** 2, along = x => clamp((x - x0) / (x1 - x0), 0, 1);
    const tall = t => hypot(0.0525 * sin(PI * t ** 0.62) ** 0.66, 0.0125 * smooth(t * 1.6 - 0.6)), slim = t => lerp(0.78, 0.55, t);
    k.surf(26, 16, (u, v) => {
      const a = u * TAU, t = v ** 1.5, h = tall(t), x = lerp(x0, x1, t); return [x, axis(x) + sin(a) * h, -cos(a) * h * slim(t)];
    }, null, { loop: true, flip: true, paint: (x, y) => {
      const q = (y - axis(x)) / max(0.004, tall(along(x))); return q > 0 ? mix(side, back, smooth(q * 1.8 - 0.1)) : mix(side, gold, smooth(-q * 1.9));
    } });
    k.group(x1, axis(x1), 0, { rz: 0.2 }, g => g.puff(soft([[-0.01, 0.01], [-0.01, -0.01, 0.004], [0.014, -0.016, 0.01], [0.05, -0.042, 0.02], [0.036, 0, 0.012],
      [0.05, 0.042, 0.02], [0.014, 0.016, 0.01], [-0.01, 0.01]], 0.012, 3).slice(1), 0.018, null,
        { rows: 5, cx: 0.014, paint: x => mix(back, fin, smooth(x / 0.036)) }));
    k.puff(soft([[-0.052, 0.094], [0.012, 0.086, 0.006], [0.018, 0.106, 0.014], [-0.012, 0.121, 0.018], [-0.052, 0.094]], 0.012, 3).slice(1), 0.014, fin,
      { rows: 5, cx: -0.014, cy: 0.1 });
    // Both of its sides: s = 1 the one toward the front.
    for (const s of [1, -1]) {
      const f = (u, y) => {
        const x = s * u, t = along(x), h = tall(t), q = clamp((y - axis(x)) / h, -1, 1); return [x, y, -s * (sqrt(1 - q * q) * h * slim(t) + 0.0004)];
      }, p = pen(k, f, -0.03 * s, 0.053), at = (x, y) => [(-0.03 - x) * s, y];
      p.line([at(-0.07, 0.007), at(-0.061, 0.018), at(-0.052, 0.007)], 0.0032, C.cocoa);
      p.dot(...at(-0.054, -0.0075), 0.0085, 0xff9c8a);
      p.line([at(-0.078, -0.01), at(-0.0735, -0.0155), at(-0.068, -0.0145)], 0.0024, C.cocoa);
      p.line([at(-0.036, 0.026), at(-0.029, 0.006), at(-0.036, -0.016)], 0.0026, 0x7cabd8);
      for (const x of [-0.012, 0.006, 0.023]) { const h = tall(along(x)), y = axis(x) - 0.053; p.line([at(x - 0.004, y + h * 0.72), at(x + 0.002, y + h * 0.4), at(x - 0.004, y + h * 0.08)], 0.0026, fin); }
      const z = f(-0.016 * s, 0.043)[2]; k.group(-0.02, 0.042, z, { ry: s * 0.4, rz: -2.0 }, g => g.leaf(0.032, 0.0115, fin, { thick: 0.0075, seg: 8, rows: 6 }));
    }
    k.group(x1 - 0.002, axis(x1 - 0.002), 0, { rz: 0.16 }, g => {
      for (const x of [-0.0036, 0.0036]) g.rod(ngon(10, a => [x, cos(a) * 0.0145, sin(a) * 0.0095]), 0.0036, C.red, { closed: true, along: 14, seg: 5 });
      g.group(0, 0.017, 0, {}, q => q.bow({ L: 0.03, W: 0.0165, D: 0.013, color: C.red, tail: 0.028, tailW: 0.011, spread: 0.75, knotW: 0.2, seg: 10, rows: 6 }));
    });
  };
  // Opened, its lid bent back.
  M.cat_tuna = k => {
    k.material = 'gloss'; const r = 0.068, h = 0.06, S = 0xf4dfae, A = 0x86cdf0, W = C.white;
    k.turn(soft([[0, 0.002], [r - 0.004, 0, 0.004], [r + 0.0035, 0.002, 0.003], [r + 0.0035, 0.009, 0.002], [r, 0.01, 0], [r, h - 0.01, 0], [r + 0.0035, h - 0.009, 0.002],
      [r + 0.0035, h, 0.003], [r - 0.004, h, 0.003], [r - 0.005, 0.012, 0.004], [0, 0.009]], 0.003, 1), null,
        { circle: true, seg: 34, paint: (x, y, z) => (y > 0.0095 && y < h - 0.0095 && hypot(x, z) > r - 0.001 ? A : S) });
    // The label: a white wave, a cat in front, a paw print behind.
    const wall = (u, y) => [sin(u * TAU) * (r + 0.001), y, -cos(u * TAU) * (r + 0.001)];
    k.surf(36, 2, (u, v) => wall(u, v ? 0.0165 + 0.003 * sin(u * TAU * 6) + (v > 0.7 ? 0.004 : 0) : 0.0105), (u, v, i, j) => (j ? 0x5fb4e2 : W), { loop: true });
    k.group(0, 0.0305, -r - 0.001, { ry: PI }, g => {
      const pts = soft([[0.0255, -0.003, 0.018], [0.0235, 0.0235, 0.005], [0.012, 0.0155, 0.004], [-0.012, 0.0155, 0.004], [-0.0235, 0.0235, 0.005], [-0.0255, -0.003, 0.018],
        [-0.012, -0.0185, 0.014], [0.012, -0.0185, 0.014], [0.0255, -0.003]], 0.01, 3).slice(1);
      g.puff(pts, 0.007, 0xffd58a, { rows: 4, bend: x => -x * x * 7 }); kitty(pen(g, (u, v) => [-u, v, 0.0033 - u * u * 7]), 0, 0, 0.021);
    });
    paw(pen(k, wall, 0.5, 0.037), 0, 0, 0.0145, W);
    const L = r - 0.003, curl = (x, y) => 1.9 * (y + L) ** 2;
    k.group(0, h - 0.018, r + 0.0015, { rx: 0.2 }, g => g.group(0, L, 0, {}, q => {
      q.puff(ngon(28, a => [cos(a) * L, sin(a) * L]), 0.005, null, { rows: 5, edge: 0.4, bend: curl, paint: (x, y, z) => (z - curl(x, y) > 0.002 ? A : S) });
      const inside = (u, v) => [u, v, curl(u, v) - 0.0026];
      q.rod(ngon(14, a => inside(cos(a) * L * 0.8, sin(a) * L * 0.8)), 0.0018, 0xe3c88f, { closed: true, along: 28, seg: 4 });
      paw(pen(q, inside), 0, -0.002, 0.034, 0xffab93);
      q.group(0, 0.028, curl(0, 0.028) + 0.0045, { rx: 0.35 }, w => w.rod(ngon(10, a => [cos(a) * 0.014, sin(a) * 0.018, 0.002]), 0.0034, S, { closed: true, along: 18, seg: 5 }));
    }));
    // Flakes of tuna, heaped up: a few thin leaves of it each.
    const f = meal(k, 0, 0.01, 0), rnd = rng(12), T = [0xffd3b8, 0xf3b094, 0xffe2ce];
    f.turn([[r - 0.0055, 0.024], [r * 0.72, 0.034], [r * 0.3, 0.04], [0, 0.041]], 0xf0b398, { circle: true, seg: 22 });
    for (const [n, d, y, lean] of [[1, 0, 0.049, 0.12], [6, 0.034, 0.041, 0.42]])
      for (let i = 0; i < n; i++) {
        const a = (i + rnd() * 0.35) / n * TAU, q = 1 + rnd() * 0.18;
        f.group(sin(a) * d, y, cos(a) * d, { ry: a }, g => g.group(0, 0, 0, { rx: lean, ry: rnd() * PI }, w => {
          for (let j = 0; j < 3; j++) w.group((rnd() - 0.5) * 0.006, (j - 1) * 0.0068, (rnd() - 0.5) * 0.006, { rx: PI / 2, rz: rnd() * 0.4 }, e => e.puff(ngon(9, (b, m) => {
            const o = 0.0185 * q * (m % 3 ? 1 : 0.84); return [cos(b) * o * 1.12, sin(b) * o * 0.86];
          }), 0.0092, T[(j + i) % 3], { rows: 3, edge: 0.6 }));
        }));
      }
  };
  // A stick of cream, torn open: it lies there with its mouth up.
  M.cat_cream = k => {
    k.material = 'gloss'; const A = 0xffdc7a, P = 0xf58f78, W = C.white, V = k.THREE.Vector3, n = 22;
    const line = new k.THREE.CatmullRomCurve3([[0.095, 0.0206], [0.05, 0.0238], [0, 0.0248], [-0.042, 0.0323], [-0.068, 0.0483], [-0.082, 0.0693]].map(([x, y]) => new V(x, y, 0)));
    // Half as broad (a) and half as thick (b) as it is there: flat where it is sealed, round where it is full.
    const a = t => lerp(0.0285, 0.0225, smooth(t * 3)) - 0.006 * smooth(t * 3 - 2), b = t => lerp(0.0014, 0.0205, smooth((t - 0.1) * 3.4)) - 0.007 * smooth(t * 3 - 2);
    // Its broad side is turned half to the front and half up.
    const skin = (u, t) => {
      const c = line.getPointAt(t), d = line.getTangentAt(t), w = u * TAU, x = cos(w) * a(t), y = sin(w) * b(t), p = x * 0.72 - y * 0.69;
      return [c.x + d.y * p, c.y - d.x * p, c.z + x * 0.69 + y * 0.72];
    };
    k.surf(22, n, (u, v) => {
      const p = skin(u, v); if (v === 0) p[0] += round(u * 22) % 2 ? 0.004 : -0.001; return p;      // the notched edge of the seal
    }, (u, v, i, j) => (j < 3 || j === n - 1 ? (j === 1 ? tone(P, 1.25) : P) : j === 3 || j === n - 2 ? W : A), { loop: true });
    k.surf(22, 2, (u, v) => { const p = skin(u, 1), m = line.getPointAt(1), q = [1, 0.86, 0.8][round(v * 2)]; return [m.x + (p[0] - m.x) * q + v * 0.004, m.y + (p[1] - m.y) * q - v * 0.008, p[2] * q]; }, 0xf9c9a4, { loop: true });
    // Its front: a cat between two paw prints. Behind, only the prints.
    const front = pen(k, (u, v) => skin(0.75 + v, 0.5 - u), 0, 0), rear = pen(k, (u, v) => skin(0.03 - v, 0.5 + u), 0, 0);
    kitty(front, 0, -0.001, 0.024);
    for (const [p, all] of [[front, [-1, 1]], [rear, [-1, 0, 1]]]) for (const i of all) paw(p, i * 0.046, 0, 0.0115, P, i * -0.2);
    // What has been squeezed out of it, with a curl on top.
    const f = meal(k, -0.081, 0.0673, 0), pts = Array.from({ length: 19 }, (_, i) => {
      const q = i / 18, w = q * TAU * 2.3, r = 0.0125 * (1 - q) ** 0.8; return [cos(w) * r - 0.003 * q, 0.004 + q * 0.03, sin(w) * r];
    });
    f.rod(pts, t => lerp(0.0098, 0.0036, t ** 1.4), null, { along: 40, seg: 8, paint: (x, y) => mix(0xf9c296, 0xffe2c4, smooth(y / 0.03)) });
    f.ball(0, 0.003, 0, 0.0165, 0.0115, 0.0165, 0xf9c296, { seg: 14 });
  };
  // A little heap of them, shaped like fishes, one leaning against the rest.
  // The dish keeps them apart from the wooden floor.
  M.cat_biscuit = k => {
    const A = 0xf7cd8c, D = 0xd6954e, I = 0x9c6038, d = 0.022, P = 0xc3adf0;
    dish(k, P, 0xe9e0ff); paw(pen(k, onDish), 0, 0, 0.034, P); const f = meal(k, 0, DISH, 0); f.material = 'matt';
    const fish = soft([[-0.057, 0], [-0.038, -0.028, 0.024], [0.0, -0.033, 0.026], [0.03, -0.0165, 0.016], [0.057, -0.028, 0.013], [0.05, 0, 0.008], [0.057, 0.028, 0.013],
      [0.03, 0.0165, 0.016], [0.0, 0.033, 0.026], [-0.038, 0.028, 0.024], [-0.057, 0]], 0.02, 3).slice(1);
    const one = (g, sides) => {
      g.puff(fish, d, null, { rows: 6, edge: 0.6, cx: -0.004, paint: (x, y, z) => mix(A, D, smooth((hypot((x + 0.008) / 0.056, y / 0.034) - 0.55) / 0.55) * (abs(z) < 0.004 ? 1 : 0.8)) });
      for (const s of sides) g.group(0, 0, 0, { ry: s > 0 ? 0 : PI }, q => {
        const p = pen(q, (u, v) => [-u, v, d / 2 * (1 - 0.13 * ((u / 0.056) ** 2 + (v / 0.034) ** 2)) - 0.0002]);
        p.dot(-0.036 * s, 0.0075, 0.0048, I); paw(p, -0.004 * s, 0, 0.0165, I);
        for (const y of [-0.0085, 0, 0.0085]) p.line([[0.036 * s, y * 0.8], [0.047 * s, y * 1.35]], 0.0017, 0xb97a45);
      });
    };
    f.group(0.015, 0.011, 0.01, { rx: -PI / 2, rz: 0.35 }, g => one(g, [1]));
    f.group(-0.015, 0.033, 0.014, { rx: -PI / 2 + 0.05, rz: PI - 0.45 }, g => one(g, [1]));
    f.group(0.005, 0.0355, -0.032, { rx: 0.52, rz: -0.1 }, g => one(g, [-1, 1]));
  };
  // A bowl with ears.
  M.cat_milk = k => {
    k.material = 'gloss'; const A = 0xffafb6, W = C.white, top = 0.056, y0 = 0.011, y1 = 0.0455;
    const out = y => 0.079 * sqrt(1 - ((y - 0.028) / (y > 0.028 ? 0.076 : 0.0315)) ** 2), lip = out(top);
    // Its inside is a cone, so that the milk still fills it as it gets less.
    k.turn([[0, 0.001], [0.036, 0], ...[0.003, 0.009, 0.018, 0.028, 0.038, 0.047, top].map(y => [out(y), y]), [lip - 0.002, top + 0.003], [lip - 0.0055, top + 0.0035],
      [lip - 0.009, top + 0.001], [lip - 0.0105, y1 + 0.006], [lip - 0.0105, y1 + 0.006], [0.03, lerp(y0, y1, 0.5)], [0, y0]], null,
        { circle: true, seg: 36, paint: (x, y, z) => (y > 0.02 && hypot(x, z) < lip - 0.004 ? 0xffd3d2 : y > top ? tone(A, 1.3) : A) });
    for (const s of [-1, 1]) k.group(s * 0.049, top - 0.007, -0.045, { ry: -s * 0.35, rz: -s * 0.2, rx: 0.1 }, g => ear(g, 0.037, A, 0xf2808f));
    const wall = (u, y) => [sin(u * TAU) * (out(y) + 0.0004), y, -cos(u * TAU) * (out(y) + 0.0004)];
    kitty(pen(k, wall, 0, 0.0365), 0, 0, 0.036); paw(pen(k, wall, 0.5, 0.034), 0, 0, 0.019, W);
    const f = meal(k, 0, y0, 0), r = 0.0595, h = y1 - y0;
    f.turn([[r, h], [r - 0.003, h + 0.0012], [r - 0.008, h], [r * 0.4, h], [0, h]], null, { circle: true, seg: 30, paint: (x, y, z) => (hypot(x, z) > r - 0.006 ? 0xf6eee0 : 0xfffdf8) });
    f.rod(ngon(14, a => [sin(a) * 0.026, h + 0.0002, -cos(a) * 0.026]), 0.0013, 0xf1e7d8, { closed: true, along: 26, seg: 4 });
  };
  // On a dish that has ears too, and a face for when it is empty.
  M.cat_salmon = k => {
    k.material = 'gloss'; const A = 0x9fe0c9, B = 0xd4f5e6, W = 0xfff2e6, seg = 48;
    const prick = a => { let q = 0; for (const s of [-1, 1]) q = max(q, 1 - abs(a - (PI + s * TAU * 5 / seg)) / (TAU * 3.2 / seg)); return max(0, q); };
    dish(k, A, B, { seg, warp: (x, y, z, a) => {
      const far = smooth((hypot(x, z) - 0.054) / 0.02), q = prick(a) * far; return [x * (1 + q * 0.38), y + q * 0.011, z * (1 + q * 0.38)];
    } });
    kitty(pen(k, onDish), 0, 0.004, 0.034);
    // A thick slice, white lines bending through it.
    const f = meal(k, 0, DISH, -0.004), H2 = 0.041, D2 = 0.066, X = [-0.0585, -0.0585, -0.055], ink = [0, 0]; let x = -0.055;
    for (let i = 0; i < 7; i++) { x += i === 0 || i === 6 ? 0.0115 : 0.0135; X.push(x); ink.push(0); if (i < 6) { x += 0.0034; X.push(x); ink.push(1); } }
    X.push(x + 0.0035, x + 0.0035); ink.push(0, 0); const n = X.length - 1;
    f.surf(26, n, (u, v) => {
      const j = round(v * n), a = u * TAU, e = j === 0 || j === n ? 0 : j === 1 || j === n - 1 ? 0.84 : 1, z = -pw(cos(a), 0.6) * D2 / 2 * e;
      const y = H2 / 2 + pw(sin(a), 0.6) * H2 / 2 * e, q = X[j] / 0.06; return [X[j] + 0.012 * (1 - (z / D2 * 2) ** 2) - 0.006, y * (1.04 - 0.16 * q * q), z];
    }, (u, v, i, j) => (ink[j] ? W : 0xff8f6e), { loop: true, flip: true });
  };

  // ====================================================================
  // ---------- Christmas (2026-12-25) ----------
  // Fir green, berry red, snow and a little gold. Snow is a shade bluer than
  // the cream of the room, or it would be lost before the walls.
  const X = { pine: 0x58a46b, pineDeep: 0x41875a, pineLight: 0x8cc98f, red: 0xe04f4a, snow: 0xf8fcff, ice: 0xcfe6f5, berry: 0xe2433f, wood: 0xa9744b };
  // The outline, seen from (cx, cy), of circles [x, y, r] melted into one: for
  // k.puff, whose shapes have to be seen whole from their middle.
  const hull = (cx, cy, circles, n = 56) => ngon(n, a => {
    const x = cos(a), y = sin(a); let d = 0;
    for (const [px, py, r] of circles) { const m = x * (px - cx) + y * (py - cy), h = r * r - ((px - cx) ** 2 + (py - cy) ** 2 - m * m); if (h > 0) d = max(d, m + sqrt(h)); }
    return [cx + x * d, cy + y * d];
  });
  const chain = (x0, y0, x1, y1, r0, r1 = r0, n = 7) => Array.from({ length: n }, (_, i) => { const q = i / (n - 1); return [lerp(x0, x1, q), lerp(y0, y1, q), lerp(r0, r1, q)]; });
  // Holly: two leaves with a wavy edge and three berries, flat against +z.
  const holly = (g, s, berries = 3) => {
    for (const q of [-1, 1]) g.group(0, 0, 0, { rz: -q * 1.15 }, h => h.surf(14, 6, (u, v) => {
      const a = u * TAU, w = s * 0.34 * sin(PI * v ** 0.8) ** 0.7 * (0.8 + 0.2 * cos(v * PI * 6)), x = cos(a) * w;
      return [x, s * v, sin(a) * s * 0.07 * sqrt(max(0, 1 - (2 * v - 1) ** 4)) - abs(x) * 0.22 + s * 0.05];
    }, q < 0 ? X.pine : X.pineDeep, { loop: true }));
    for (let i = 0; i < berries; i++) g.bead(cos(i / berries * TAU + 0.5) * s * 0.16, sin(i / berries * TAU + 0.5) * s * 0.16, s * 0.15, s * 0.15, X.berry, { seg: 8 });
  };
  // A snowflake of rods in the plane z = 0, r to its tips.
  const frost = (g, r, thick, color, n = 6, seg = 5) => {
    for (let i = 0; i < n; i++) g.group(0, 0, 0, { rz: i / n * TAU }, h => {
      h.rod([[0, 0, 0], [0, r, 0]], thick, color, { along: 1, seg });
      h.rod([[-r * 0.26, r * 0.84, 0], [0, r * 0.56, 0], [r * 0.26, r * 0.84, 0]], thick * 0.9, color, { along: seg < 5 ? 2 : 4, seg });
    });
  };

  M.antlers = k => {
    const A = 0xb98457, L = 0xe3bd8b, B = 0x8f5f40; headband(k, B);
    for (const s of [-1, 1]) {
      const horn = (pts, r, along, seg) => k.rod(pts.map(([x, y, z]) => [s * x, y, z]), t => r * lerp(1, 0.72, t), null, { along, seg, paint: fade(A, L, 0.34, 0.62) });
      horn([[0.13, 0.31, 0], [0.18, 0.41, 0.005], [0.285, 0.49, 0.01], [0.335, 0.6, 0], [0.3, 0.7, -0.01]], 0.037, 12, 8);
      horn([[0.18, 0.41, 0.005], [0.15, 0.49, -0.01], [0.155, 0.56, -0.02]], 0.031, 5, 7);
      horn([[0.29, 0.5, 0.01], [0.375, 0.51, 0], [0.435, 0.565, -0.01]], 0.029, 5, 7);
      // Soft ears, a little below.
      k.group(s * 0.285, 0.265, 0, { rz: -s * 1.12, ry: -s * 0.2 }, g => {
        g.leaf(0.17, 0.056, A, { belly: 0.85, tip: 0.8, thick: 0.034, seg: 10, rows: 7 });
        g.group(0, 0.03, -0.022, {}, q => q.leaf(0.11, 0.034, 0xffc3b4, { belly: 0.85, tip: 0.8, thick: 0.02, seg: 8, rows: 6 }));
      });
    }
    // Holly where the band crosses the crown.
    for (const ry of [0, PI]) k.group(0, TOP + 0.026, 0, { ry }, g => g.group(0, 0, 0.02, { rx: -0.55 }, q => holly(q, 0.12)));
  };
  M.tree_hat = k => k.group(0, 0, 0, { rx: 0.06, rz: -0.06 }, g => {
    const y = 0.145, r = girth(y) + 0.012, n = 9;
    // Three skirts of branches, one above the other: [radius, height, tier, how far out on its skirt].
    const P = [[r - 0.012, y, 0, 0], [0.45, y - 0.012, 0, 1], [0.462, y + 0.014, 0, 1], [0.385, y + 0.09, 0, 0.3], [0.27, y + 0.2, 0, 0],
      [0.35, y + 0.182, 1, 1], [0.36, y + 0.206, 1, 1], [0.29, y + 0.272, 1, 0.3], [0.175, y + 0.365, 1, 0],
      [0.245, y + 0.345, 2, 1], [0.253, y + 0.367, 2, 1], [0.185, y + 0.43, 2, 0.3], [0.075, y + 0.52, 2, 0], [0, y + 0.55, 2, 0]];
    const wave = (a, tier) => abs(cos(a * n / 2 + tier * PI / 2)) ** 1.5, m = P.length - 1;
    g.turn(P.map(p => [p[0], p[1]]), null, { seg: 54, warp: (x, yy, z, a, i) => {
      const [, , tier, far] = P[i], w = wave(a, tier), q = 1 + (w - 0.5) * 0.1 * far; return [x * q, yy - 0.05 * far * w, z * q];
    }, tint: (u, v) => { const [, , tier, far] = P[round(v * m)]; return far === 1 ? mix(X.pine, X.snow, 0.72) : mix(tone(X.pineDeep, 0.96), X.pine, far * 2 + tier * 0.12); } });
    // Baubles at the tips of the branches.
    const cols = [X.berry, C.butter, C.sky, C.pink];
    for (const [tier, rad, h, every, off] of [[0, 0.462, y - 0.052, 1, 0], [1, 0.368, y + 0.14, 2, 1], [2, 0.262, y + 0.303, 3, 0]])
      for (let i = off; i < n; i += every) { const a = (i * 2 + (tier % 2)) * PI / n; g.bead(sin(a) * rad * EX, h, -cos(a) * rad * EZ, 0.031 - tier * 0.002, cols[(i + tier) % 4], { seg: 9 }); }
    g.group(0, y + 0.625, 0, {}, q => q.puff(star(0.105, 0.52, 5, 2), 0.06, C.yellow, { rows: 6 }));
  });
  M.snowman_hat = k => {
    // A cap of fresh snow, and somebody has built a snowman on it.
    const T = a => ang(0.155 + 0.032 * sin(a * 5 + 0.7) + 0.014 * sin(a * 3)), snow = fade(X.ice, X.snow, 0.12, 0.33);
    k.hood(T, (a, w) => 0.042 + 0.03 * sin(w * PI * 0.6), null, { seg: 36, rows: 7, paint: snow });
    k.ball(0, TOP + 0.115, 0, 0.158, 0.128, 0.15, null, { seg: 18, paint: (x, y) => mix(X.ice, X.snow, smooth((y + 0.9) / 1.1)) });
    k.ball(0, TOP + 0.285, 0, 0.112, 0.104, 0.108, null, { seg: 16, paint: (x, y) => mix(X.ice, X.snow, smooth((y + 0.9) / 1.1)) });
    // A red muffler with one end hanging, a bowler of its own, twigs for arms.
    k.rod(ngon(10, a => [sin(a) * 0.092, TOP + 0.208 + 0.006 * cos(a), -cos(a) * 0.09]), 0.027, X.red, { closed: true, along: 20, seg: 6 });
    k.strap([[0.05, TOP + 0.2, -0.105], [0.072, TOP + 0.15, -0.152], [0.08, TOP + 0.095, -0.158]], 0.046, 0.022, X.red, { along: 5 });
    k.group(0.012, TOP + 0.362, 0.006, { rz: -0.14 }, g => {
      g.turn([[0.05, -0.006], [0.104, -0.004], [0.108, 0.006], [0.07, 0.013], [0.07, 0.013], [0.068, 0.06], [0.058, 0.088], [0.03, 0.098], [0, 0.099]],
        (u, v, i, j) => (j === 4 ? X.pine : 0x6b4a3c), { circle: true, seg: 18 });
    });
    for (const s of [-1, 1]) {
      k.ball(s * 0.037, TOP + 0.302, -0.1, 0.0125, 0.016, 0.009, C.ink, { seg: 8 }); k.ball(s * 0.066, TOP + 0.268, -0.09, 0.016, 0.01, 0.009, 0xffab9b, { seg: 8 });
      k.rod([[s * 0.135, TOP + 0.13, 0], [s * 0.205, TOP + 0.185, -0.01], [s * 0.25, TOP + 0.255, -0.015]], 0.0125, X.wood, { along: 4, seg: 5 });
      k.rod([[s * 0.212, TOP + 0.195, -0.01], [s * 0.262, TOP + 0.2, -0.015]], 0.0105, X.wood, { along: 2, seg: 5 });
    }
    k.rod([[0, TOP + 0.28, -0.1], [0, TOP + 0.274, -0.165]], t => lerp(0.019, 0.005, t), 0xff9a48, { along: 3, seg: 7 });
    for (const [h, z] of [[0.135, -0.151], [0.085, -0.147]]) k.bead(0, TOP + h, z, 0.0135, C.ink, { seg: 7 });
  };
  M.elf_hat = k => {
    // A pointed hood in two greens whose tip rolls up at the doll's left; the
    // Santa hat falls to the right.
    const base = girth(0.17) + 0.012, line = [[0, 0.17, 0.012], [0, 0.31, 0.012], [-0.025, 0.45, 0.012], [-0.095, 0.585, 0.02], [-0.225, 0.66, 0.03], [-0.345, 0.61, 0.035], [-0.35, 0.51, 0.035], [-0.275, 0.485, 0.035]],
      rr = [base * 0.985, 0.325, 0.23, 0.145, 0.092, 0.06, 0.042, 0.026];
    k.rod(line, t => { const q = t * 7, i = min(6, Math.floor(q)); return lerp(rr[i], rr[i + 1], q - i); }, (u, v, i, j) => ((j >> 2) % 2 ? X.pineLight : X.pine), { seg: 24, along: 30, open: true });
    // Its collar hangs down in points, a little bell on each.
    const n = 9, tip = a => 1 - abs(((a * n / TAU + 0.5) % 1) * 2 - 1), low = a => 0.185 - 0.105 * tip(a), S = [[0, 0.004], [0.02, 0.05], [0.5, 0.054], [1, 0.05], [1, 0.012]];
    k.surf(n * 6, 4, (u, v) => { const a = u * TAU, [q, up] = S[round(v * 4)]; return onHead(a, ang(lerp(low(a), 0.262, q)), up); }, X.red, { loop: true });
    for (let i = 0; i < n; i++) { const a = (i + 0) / n * TAU; k.bead(...onHead(a, ang(low(a) - 0.012), 0.05), 0.026, C.gold, { seg: 8 }); }
    k.bead(-0.25, 0.487, 0.035, 0.05, C.gold, { seg: 12 });
  };
  M.gift_bow = k => {
    // The doll is the present: a broad ribbon round it both ways, and the bow the shops stick on top.
    const A = X.red, D = tone(X.red, 0.84), G = 0xffd76a;
    const end = (v, w) => (v === 0 ? 1 : v === 1 ? -1 : 0) * (1 - abs(w) / 0.062) * 0.13;      // the ends are cut to a swallow's tail
    const ribbon = (at, n, flip) => k.surf(6, n, (u, v) => { const q = u * 2 - 1; return at(v, q * 0.062, abs(q) === 1 ? 0.002 : 0.017); }, (u, v, i) => (i === 0 || i === 5 ? G : A), { flip });
    ribbon((v, w, up) => { const b = lerp(-1.48, 1.48, v) + end(v, w), p = onHead(PI / 2, b, up); return [p[0], p[1], w + p[2]]; }, 22, true);
    ribbon((v, w, up) => { const b = lerp(-1.55, 0.98, v) + end(v, w), p = onHead(0, b, up); return [w, p[1], p[2]]; }, 20, true);
    // One loop of ribbon standing out along +x, plump. Its open sides are closed a
    // little way in with a deeper red, or one could look through it.
    const S = [[0.3, 0, D], [0.86, 0.86, G], [1, 1, A], [0, 1.08, A], [-1, 1, G], [-0.86, 0.86, D], [-0.3, 0, D]];
    const petal = (g, L, H, W) => g.surf(12, 6, (u, v) => {
      const [q, r] = S[round(v * 6)], a = u * TAU, x = lerp(0.6, 0.5 - 0.5 * cos(a), min(1, r)), wide = W * (0.45 + 0.55 * sin(PI * min(1, x * 0.62 + 0.16)));
      return [L * x, H * (0.36 * x + 0.5 * sin(a) * sqrt(x) * r), q * wide];
    }, (u, v, i, j) => S[j][2], { loop: true, flip: true });
    const ring = (n, y, tilt, L, H, W, off) => { for (let i = 0; i < n; i++) k.group(0, y, 0, { ry: (i + off) / n * TAU }, g => g.group(0.01, 0, 0, { rz: tilt }, q => petal(q, L, H, W))); };
    ring(6, TOP + 0.03, 0.02, 0.27, 0.165, 0.086, 0.5); ring(5, TOP + 0.075, 0.5, 0.215, 0.145, 0.07, 0.2); ring(3, TOP + 0.12, 1.02, 0.16, 0.12, 0.054, 0.4);
      };
  // Two snowflakes to look through.
  M.glasses_snow = k => {
    const A = 0x62b4ea, r = 0.077; glasses(k, lens(r, r, 1, null, 20), { rim: [0.0125, A], rimLook: { along: 24 }, tint: [0xd9f1ff, 0.2], arch: 0.006, nose: 0, ear: 0, armR: 0.0115 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, at = (d, o) => onFace(s * E.x + cos(a) * d - sin(a) * o, sin(a) * d + cos(a) * o, 0.002), out = i === (s > 0 ? 3 : 0) ? 0.121 : 0.132;
      k.rod([at(r, 0), at(out, 0)], 0.0105, A, { along: 1, seg: 6 });
      if (out > 0.13) k.rod([at(0.127, -0.031), at(0.1, 0), at(0.127, 0.031)], 0.0095, A, { along: 2, seg: 5 });
      if (out > 0.13) k.bead(...at(0.136, 0), 0.0145, X.snow, { seg: 5 });
    }
  };
  M.glasses_star = k => {
    k.material = 'gloss'; const tips = star(0.139, 0.56), mid = tips.map((p, i) => [(p[0] + tips[(i + 1) % 10][0]) / 2, (p[1] + tips[(i + 1) % 10][1]) / 2]);
    const pts = soft([mid[9], ...tips, mid[9]], 0.022, 2).slice(1).map(([x, y]) => [x * 0.93 + E.x, y - 0.006]).reverse();
    glasses(k, pts, { rim: [0.0145, C.gold], rimLook: { along: 50 }, tint: [fade(0xfff0b0, 0xffcf52, E.y - 0.08, E.y + 0.09), 0.24], nose: 0.028, ear: 0.036, arch: 0.006, armR: 0.0125,
      streaks: [[-0.024, 0.03, 0.05, 0.0165], [0.002, 0.036, 0.03, 0.0085]] });
  };
  M.scarf_xmas = k => {
    const S = [X.pine, X.pine, X.snow, X.red, X.red, X.snow]; roll(k, i => S[i % 6], { slant: 0 });
    // Both ends in front, one longer, a pompom on each.
    for (const [a0, a1, y1, w] of [[0.3, 0.4, -0.29, 0.122], [-0.12, -0.26, -0.2, 0.116]]) {
      hang(k, a0, a1, y1, w, j => S[((j >> 1) + 1) % 6], null, 18); const p = onBody(a1, y1 - 0.03, 0.04); k.fluff(...p, 0.05, a1 > 0 ? X.red : X.pine, { seg: 11, rows: 7, amp: 0.12, seed: 3 });
    }
  };
  M.wreath_collar = k => {
    // A thick ring of fir twigs, rough all over.
    const nu = 48, rnd = rng(21), h = Array.from({ length: nu * 7 }, () => rnd()), G = [X.pine, X.pineDeep, 0x74b878];
    k.surf(nu, 7, (u, v) => {
      const a = u * TAU, b = -PI / 2 + v * TAU, i = round(u * nu) % nu, j = round(v * 7) % 7, q = 0.05 * (1 + ((i + j) % 2 ? 0.17 : -0.13) + (h[j * nu + i] - 0.5) * 0.16), d = torso(-0.05) + 0.034 + cos(b) * q;
      return [sin(a) * d, -0.05 + sin(b) * q, -cos(a) * d];
    }, (u, v, i, j) => G[(i * 5 + j * 3) % 3], { loop: true });
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * TAU, s = i % 2 ? 1 : -1, p = onBody(a, -0.052 + s * 0.012, 0.084);
      if (away(a) > 0.35 && away(a) < 2.8) k.group(...p, k.aim([sin(a) * 0.35 + cos(a) * s, 0.25 * s, -cos(a) * 0.35 + sin(a) * s]), g => g.leaf(0.075, 0.021, 0x3c7f52, { seg: 6, rows: 5, thick: 0.012 }));
    }
    for (let i = 0; i < 15; i++) { const a = (i + 0.2) / 15 * TAU; if (away(a) > 0.3 && away(a) < 2.85) k.bead(...onBody(a, -0.045 + 0.026 * sin(i * 2.3), 0.083), 0.0175, i % 5 === 2 ? C.gold : X.berry, { seg: 7 }); }
    wear(k, 0, -0.078, 0.092, g => g.bow({ L: 0.125, W: 0.064, D: 0.036, color: X.red, tail: 0.12, tailW: 0.045, spread: 0.42, knotW: 0.2, seg: 12, rows: 7 }));
    wear(k, PI, -0.05, 0.086, g => g.bow({ L: 0.085, W: 0.046, D: 0.026, color: X.red, knotW: 0.2, seg: 10, rows: 6 }));
  };

  M.gingerbread = k => {
    const A = 0xe5aa69, D = 0xb87842, cy = 0.066, W = 0xfffaf0;
    const man = [[0, 0.126, 0.047], [0, 0.05, 0.04], ...chain(0, 0.07, 0.074, 0.078, 0.024, 0.0235), ...chain(0, 0.07, -0.074, 0.078, 0.024, 0.0235), ...chain(0.014, 0.03, 0.038, -0.04, 0.027), ...chain(-0.014, 0.03, -0.038, -0.04, 0.027)];
    k.group(0, 0.004, 0, { rz: 0.07 }, g => {
      g.puff(hull(0, cy, man, 72), 0.044, null, { edge: 0.5, rows: 8, cy, paint: (x, y, z) => mix(D, A, smooth(abs(z) / 0.017)) });
      prints(g, 0.0195, q => {
        const ice = (pts, r = 0.0042) => q.rod(pts.map(([x, y]) => [x, y, 0]), r, W, { along: pts.length + 3, seg: 5 });
        for (const s of [-1, 1]) {
          ice([[s * 0.066, 0.1], [s * 0.074, 0.09], [s * 0.064, 0.08], [s * 0.075, 0.07], [s * 0.067, 0.058]].map(([x, y]) => [x, y])); ice([[s * 0.012, -0.03], [s * 0.025, -0.024], [s * 0.034, -0.035], [s * 0.046, -0.028], [s * 0.056, -0.034]]);
          q.ball(s * 0.0165, 0.133, 0.001, 0.0062, 0.0078, 0.004, 0x5d3a26, { seg: 8 }); q.ball(s * 0.029, 0.118, 0.0005, 0.0075, 0.005, 0.0035, 0xff9d8a, { seg: 8 });
        }
        q.rod([[-0.011, 0.114, 0.001], [0, 0.108, 0.002], [0.011, 0.114, 0.001]], 0.003, W, { along: 5, seg: 4 });
        for (const [y, c] of [[0.074, X.berry], [0.05, X.pine], [0.026, X.berry]]) q.ball(0, y, 0.001, 0.0085, 0.0085, 0.006, c, { seg: 9 });
      });
    });
  };
  M.candy_cane = k => {
    k.material = 'gloss'; const r = 0.0185, X0 = 0.03, Y0 = -0.075, Y1 = 0.108, Q = 0.044, L1 = Y1 - Y0, L2 = PI * Q, L3 = 0.018, L = L1 + L2 + L3, nv = 38;
    const at = l => (l < L1 ? [X0, Y0 + l, 0, 1] : l < L1 + L2 ? [X0 - Q + cos((l - L1) / Q) * Q, Y1 + sin((l - L1) / Q) * Q, -sin((l - L1) / Q), cos((l - L1) / Q)] : [X0 - Q * 2, Y1 - (l - L1 - L2), 0, -1]);
    // The stripes wind because the sheet does.
    k.surf(16, nv + 4, (u, v) => {
      const j = round(v * (nv + 4)), [c, e] = j < 2 ? [[0, -1], [0.72, -0.7]][j] : j > nv + 2 ? [[0.72, 0.7], [0, 1]][j - nv - 3] : [1, 0], l = clamp(j - 2, 0, nv) / nv * L, [x, y, tx, ty] = at(l);
      const a = -u * TAU - (l + e * r) / 0.0165 * 0.62, q = cos(a) * r * c; return [x + ty * q + tx * e * r, y - tx * q + ty * e * r, sin(a) * r * c];
    }, (u, v, i) => ((i >> 2) % 2 ? 0xe5484a : 0xfffaf4), { loop: true, flip: true });
    k.group(X0, 0.036, 0, {}, g => both(ry => g.group(0, 0, 0, { ry }, q => q.group(0, 0, 0.016, {}, h => holly(h, 0.05)))));
    k.group(X0, 0.022, 0, {}, g => g.bow({ L: 0.052, W: 0.028, D: 0.03, color: X.pine, tail: 0.048, spread: 0.45, tailW: 0.02, knotW: 0.42, seg: 10, rows: 6 }));
  };
  M.yule_log = k => {
    const B = 0x9a6242, D = 0x7d4c33, r = 0.054, half = 0.076, cy = 0.044, W = 0xfffdf8;
    k.turn(soft([[0, -0.02], [0.086, -0.02, 0.004], [0.1, -0.014, 0.004], [0.1, -0.008, 0.003], [0.086, -0.0105], [0, -0.0105]], 0.004, 1), C.gold, { circle: true, seg: 26 });
    k.group(0, cy, 0, { ry: 0.72 }, g => {
      const ring = (a, x) => r * (1 + 0.035 * cos(a * 8 + sin(x * 60) * 0.8));
      // Bark: chocolate cream drawn out with a fork.
      g.surf(32, 7, (u, v) => { const a = u * TAU, x = lerp(-half, half, v), q = ring(a, x); return [x, cos(a) * q, sin(a) * q]; }, (u, v, i, j) => (i % 4 === 0 && (i + j) % 5 ? D : B), { loop: true, flip: true });
      // The two ends: sponge rolled up with cream.
      for (const s of [-1, 1]) g.surf(20, 7, (u, v) => { const q = 1 - v, a = u * TAU + q * 4.4; return [s * (half + 0.006 * sin(PI * min(1, v * 3) / 2)), cos(a) * q * r, sin(a) * q * r]; }, (u, v, i, j) => (j === 0 ? D : (i / 5 | 0) % 2 ? 0xfff0cf : 0xc98a55), { loop: true, flip: s > 0 });
      // A sawn-off branch on either side, and snow along the top.
      both(ry => g.group(0, 0, 0, { ry }, h => h.group(0.03, 0.012, -r + 0.004, { rx: -PI / 2 + 0.25 }, q => {
        q.turn([[0.021, -0.004], [0.019, 0.022], [0.019, 0.026], [0.019, 0.026], [0.011, 0.027], [0, 0.027]], (u, v, i, j) => (j < 3 ? B : j === 4 ? 0xfff0cf : 0xc98a55), { circle: true, seg: 12 });
      })));
      g.surf(26, 6, (u, v) => {
        const a = u * TAU, q = [1, 1.04, 1, 0.7, 0.35, 0.1, 0][round(v * 6)], up = [0, 0.004, 0.0085, 0.011, 0.012, 0.012, 0.012][round(v * 6)], w = 1 + 0.12 * sin(a * 5), x = cos(a) * q * w * half * 0.84, b = sin(a) * q * w * 0.98, d = r * 1.02 + up;
        return [x, cos(b) * d, sin(b) * d];
      }, W, { loop: true });
      g.group(-0.012, r + 0.012, 0, { rx: -PI / 2 }, q => holly(q, 0.056)); g.group(-0.012, r + 0.02, 0, { ry: 0.3 }, q => q.bead(0, 0.004, 0, 0.011, X.berry));
      // A mushroom of meringue.
      g.group(0.048, r + 0.008, 0.004, { rz: -0.16 }, q => {
        q.turn([[0.009, -0.004], [0.0075, 0.018], [0, 0.02]], 0xffeed3, { circle: true, seg: 9 }); q.turn([[0, 0.013], [0.021, 0.014], [0.0225, 0.02], [0.016, 0.031], [0.007, 0.036], [0, 0.037]], X.red, { circle: true, seg: 14 });
        for (let i = 0; i < 5; i++) q.bead(sin(i * TAU / 5) * 0.0165, 0.0285, cos(i * TAU / 5) * 0.0165, 0.0042, W, { seg: 6 });
      });
    });
  };
  M.cocoa_marsh = k => {
    k.material = 'gloss'; const A = X.pine, W = 0xfffaf4, y1 = 0.086, r = y => lerp(0.066, 0.079, (y + 0.056) / 0.142);
    k.turn(soft([[0, -0.056], [0.06, -0.056, 0.014], [r(-0.03), -0.03], [r(y1), y1, 0.006], [0.067, y1, 0.006], [0.064, 0.06, 0]], 0.014, 2), null, { circle: true, seg: 24, paint: (x, y, z) => (hypot(x, z) < 0.0735 && y > 0.05 ? 0xe9f6e6 : A) });
    k.turn([[0.067, 0.07], [0, 0.073]], 0x8a5638, { circle: true, seg: 20 });
    k.rod([[-0.07, 0.064, 0], [-0.108, 0.06, 0], [-0.122, 0.026, 0], [-0.106, -0.012, 0], [-0.068, -0.02, 0]], 0.0125, A, { along: 12, seg: 6 });
    // A knitted cosy: red between two white rounds.
    const band = (a, b, up, c) => k.surf(24, 3, (u, v) => { const q = u * TAU, t = round(v * 3), y = lerp(a, b, [0, 0.12, 0.88, 1][t]), d = r(y) + (t % 3 ? up : -0.001); return [sin(q) * d, y, -cos(q) * d]; }, c, { loop: true });
    band(-0.04, 0.052, 0.004, X.red); band(-0.044, -0.032, 0.007, W); band(0.044, 0.056, 0.007, W);
    prints(k, 0.0775, g => g.group(0, 0.006, 0, { rx: 0.09 }, q => frost(q, 0.03, 0.0036, W, 6, 3)));
    // Whipped cream, and a snowman made of two marshmallows sitting in it.
    k.rod(Array.from({ length: 15 }, (_, i) => { const q = i / 14, a = q * TAU * 1.75; return [cos(a) * 0.046 * (1 - q * 0.75), 0.086 + q * 0.026, sin(a) * 0.046 * (1 - q * 0.75)]; }), t => lerp(0.0225, 0.017, t), W, { along: 20, seg: 6 });
    k.group(-0.012, 0.112, 0, { rz: 0.1 }, g => {
      const puffy = (y, q, h) => g.turn(soft([[0, y], [q, y, 0.009], [q, y + h, 0.009], [0, y + h]], 0.009, 1), 0xfffdfa, { circle: true, seg: 14 });
      puffy(0, 0.0295, 0.032); puffy(0.031, 0.0245, 0.034);
      g.rod(ngon(9, a => [sin(a) * 0.0265, 0.032, -cos(a) * 0.0265]), 0.0052, X.red, { closed: true, along: 12, seg: 4 });
      // It has the same face on both sides: a snack is seen from either.
      both(ry => g.group(0, 0, 0, { ry }, q => {
        for (const s of [-1, 1]) q.ball(s * 0.0092, 0.053, -0.0228, 0.0032, 0.0042, 0.0026, C.ink, { seg: 6 });
        q.rod([[0, 0.047, -0.022], [0, 0.046, -0.037]], t => lerp(0.0044, 0.0014, t), 0xff9440, { along: 2, seg: 5 });
        q.bead(0, 0.0165, -0.0288, 0.0032, C.ink, { seg: 6 });
      }));
    });
    k.rod([[0.034, 0.08, 0.01], [0.054, 0.142, 0.012], [0.062, 0.17, 0.012], [0.078, 0.182, 0.012], [0.09, 0.17, 0.012]], 0.0078, (u, v, i, j) => ((j >> 1) % 2 ? X.red : W), { along: 16, seg: 5 });
  };

  // An iced snowman propped up against two stars.
  M.cat_snowman = k => {
    const P = 0x8cc6ee, A = 0xe7b071, D = 0xc98a4a, W = X.snow; dish(k, P, 0xe3f3ff);
    k.group(0, DISH + 0.001, 0, { rx: -PI / 2 }, g => frost(g, 0.036, 0.0024, P));
    const f = meal(k, 0, DISH, 0); f.material = 'matt';
    const body = (q, hat = []) => [[0, -0.028, 0.04 * q], [0, 0.027, 0.0315 * q], ...hat];
    const back = (x, z, turn) => f.group(x, 0.0095, z, { rx: -PI / 2, rz: turn }, g => { g.puff(star(0.036, 0.6, 5, 2), 0.018, null, { rows: 4, edge: 0.55, paint: (x, y) => mix(A, D, smooth(hypot(x, y) / 0.034)) }); g.puff(star(0.025, 0.6, 5, 2).map(p => [p[0], p[1]]), 0.024, W, { rows: 3, edge: 0.55 }); });
    back(-0.026, 0.03, 0.2); back(0.03, 0.026, 0.9);
    f.group(0, 0.036, -0.006, { rx: -PI / 2 - 0.62, rz: PI }, g => {
      g.puff(hull(0, 0, body(1, chain(-0.013, 0.0535, 0.013, 0.0535, 0.0145, 0.0145, 5)), 32), 0.018, null, { rows: 6, edge: 0.55, paint: () => A }); g.group(0, 0, 0.004, {}, q => q.puff(hull(0, 0, body(0.86), 32), 0.018, W, { rows: 4, edge: 0.55 }));
      g.group(0, 0, 0.013, {}, q => {
        for (const s of [-1, 1]) { q.ball(s * 0.0095, 0.033, 0, 0.0034, 0.0044, 0.0024, C.ink, { seg: 6 }); q.ball(s * 0.0175, 0.025, -0.0004, 0.0046, 0.003, 0.002, 0xffa294, { seg: 6 }); }
        q.ball(0, 0.0265, 0.001, 0.0034, 0.0058, 0.003, 0xff9440, { seg: 6 });
        q.rod([[-0.0225, 0.007, -0.002], [0, 0.0025, 0.001], [0.0225, 0.007, -0.002]], 0.0052, X.red, { along: 6, seg: 5 }); q.rod([[0.012, 0.004, 0.0005], [0.016, -0.014, 0.0005]], 0.0052, X.red, { along: 3, seg: 6 });
        q.puff(ngon(16, a => [pw(cos(a), 0.5) * 0.0255, 0.0545 + pw(sin(a), 0.6) * 0.0115]), 0.009, 0x6f5fb0, { rows: 3, cy: 0.0545 });
        for (const y of [-0.022, -0.043]) q.bead(0, y, 0, 0.0042, X.pine, { seg: 6 });
      });
    });
  };
  // Left out on Christmas Eve, and something has been put in it.
  M.cat_stocking = k => {
    const A = X.red, W = X.snow, G = X.pineLight, y = 0.036;
    k.group(0.018, 0, 0.012, {}, g => {
      g.rod([[-0.062, y, 0.004], [-0.02, y, 0.006], [0.024, y, 0.004], [0.045, y, -0.02], [0.042, y - 0.002, -0.066]], t => (t > 0.86 ? lerp(0.034, 0.031, (t - 0.86) / 0.14) : t > 0.5 ? 0.0345 : lerp(0.031, 0.0345, t * 2)),
        (u, v, i, j) => (j > 23 ? G : j === 23 || j === 22 ? W : j > 12 && j < 17 && (i > 2 && i < 9) ? G : A), { along: 26, seg: 14, open: true });
      // The dark inside, for when everything has been eaten.
      g.ball(-0.057, y, 0.004, 0.004, 0.029, 0.029, 0xa63a3a, { seg: 12 });
      g.group(-0.058, y, 0.004, { rz: PI / 2 }, q => {
        const n = 26; q.surf(n, 8, (u, v) => { const a = u * TAU, b = v * TAU, i = round(u * n) % n, j = round(v * 8) % 8, w = 1 + ((i + j) % 2 ? 0.07 : -0.05), d = 0.033 + sin(b) * -0.0105 * w; return [sin(a) * d, cos(b) * -0.0155 * w, -cos(a) * d]; }, W, { loop: true, flip: true });
      });
      g.rod(ngon(8, a => [-0.052 + cos(a) * 0.009, y + 0.046 + sin(a) * 0.012, 0.004]), 0.0032, G, { closed: true, along: 12, seg: 5 });
      paw(pen(g, (u, v) => [u, y + sqrt(max(0, 0.0345 ** 2 - (v - 0.005) ** 2)) + 0.0006, 0.005 - v + 0.005], -0.008, 0.005), 0, 0, 0.0165, W);
    });
    // Fish biscuits, a star of cheese and a little heart, all looking out.
    const f = meal(k, -0.04, y, 0.016); f.material = 'matt';
    const fish = hull(0.006, 0, [...chain(0, 0, 0.02, 0, 0.0135, 0.0155), ...chain(0, 0, -0.022, 0.011, 0.007, 0.0065), ...chain(0, 0, -0.022, -0.011, 0.007, 0.0065)], 30);
    const biscuit = (x, h, z, o, c) => f.group(x, h, z, o, g => { g.puff(fish, 0.0125, null, { rows: 5, edge: 0.55, cx: 0.006, paint: (x, y, q) => mix(tone(c, 0.82), c, smooth(abs(q) / 0.005)) }); for (const s of [-1, 1]) g.bead(0.021, 0.0045, s * 0.0062, 0.0026, C.cocoa, { seg: 6 }); });
    biscuit(-0.03, 0.006, -0.014, { rz: PI + 0.1, ry: 0.25 }, 0xf2bd78); biscuit(-0.026, -0.008, 0.013, { rz: PI - 0.2, ry: -0.2 }, 0xf6cf8d);
    f.group(-0.03, 0.02, 0.006, { ry: 0.5, rz: 0.3 }, g => g.puff(star(0.0165, 0.55, 5, 2), 0.011, C.yellow, { rows: 4, edge: 0.6 }));
    f.group(-0.07, -y + 0.0065, -0.018, { rx: -PI / 2, rz: 2.4 }, g => { g.puff(fish, 0.0125, null, { rows: 5, edge: 0.55, cx: 0.006, paint: () => 0xf2bd78 }); g.bead(0.021, 0.0045, 0.0062, 0.0026, C.cocoa, { seg: 6 }); });
  };
  // Slices of salmon folded into three frills, one upon the other.
  M.cat_tree = k => {
    k.material = 'gloss'; dish(k, X.pine, 0xe6f5df); kitty(pen(k, onDish), 0, 0.004, 0.034);
    const f = meal(k, 0, DISH, 0), S = 0xff8f6e, W = 0xfff0e4;
    const tier = (y, rad, h, top, n, off) => f.surf(n * 5, 5, (u, v) => {
      const a = u * TAU + off, j = round(v * 5), w = 0.5 + 0.5 * cos((a - off) * n), q = [0.55, 0.96, 1, 0.8, 0.5, 0][j], d = lerp(top, rad, q) * (q ? 1 : 0) * (1 + (w - 0.5) * 0.17 * q);
      return [sin(a) * d, y + [0.006, 0, 0.0055, h * 0.45, h * 0.88, h][j] + 0.007 * (1 - w) * (q > 0.7 ? 1 : 0), -cos(a) * d];
    }, (u, v, i, j) => (j === 2 || j === 4 ? (i % 5 === 0 ? W : S) : j === 1 ? tone(S, 1.12) : i % 5 === 2 ? W : S), { loop: true });
    tier(0.0005, 0.055, 0.04, 0.01, 9, 0); tier(0.03, 0.042, 0.036, 0.008, 8, 0.3); tier(0.057, 0.029, 0.034, 0.003, 7, 0.1);
    for (const [y, d, n, o] of [[0.012, 0.0545, 5, 0.35], [0.041, 0.041, 4, 0.9], [0.068, 0.028, 3, 0.2]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + o; f.bead(sin(a) * d, y, -cos(a) * d, 0.0058, i % 2 ? 0x9ccb5a : C.yellow, { seg: 6 }); }
    f.group(0, 0.0985, 0, {}, g => g.puff(star(0.0175, 0.52, 5, 2), 0.011, C.yellow, { rows: 5 }));
  };

  // ---------- Jeju (2026-12-26) ----------
  // Things of the island, in the colours they have there: sun-bleached cotton,
  // persimmon-dyed cloth, brown vine, basalt, camellias and tangerines.
  const J = { basalt: 0xa19a96, pit: 0x6a6361, vine: 0xb98f56, vineDeep: 0x94703f, persimmon: 0xb8733f, float: 0xff8a3d, camellia: 0xe0383f, millet: 0xe6c18c };

  // The divers' cotton cloth: wound round the brow and tied at the back.
  M.haenyeo_scarf = k => {
    const W = 0xfffefa, S = 0xcfdfe8, T = a => ang(lerp(0.13, -0.17, smooth((away(a) - 0.6) / 1.9)));
    // Its folds all run to the knot.
    const fold = (a, w) => cos(a * 9) * smooth((away(a) - 1.1) / 1.6) * sin(PI * min(1, w * 1.25));
    k.hood(T, (a, w) => 0.026 + 0.02 * sin(w * PI * 0.5) + 0.006 * fold(a, w), null, { seg: 54, rows: 9, tint: (u, v) => mix(S, W, clamp(0.78 + 0.42 * fold(u * TAU, max(0, v * 13 - 4) / 9), 0, 1)) });
    // The edge, folded over twice: a flat band with a crease, one end of it laid across the other.
    k.surf(12, 60, (u, v) => {
      const a = v * TAU, b = -u * TAU, t = T(a) - 0.085, wave = 0.004 * sin(a * 7 + 1) + 0.003 * sin(a * 13);
      return onHead(a, t + pw(cos(b), 0.7) * (0.036 + wave) / R.ry, 0.036 + pw(sin(b), 0.8) * 0.017 - 0.007 * Math.exp(-(((cos(b) - 0.15) / 0.2) ** 2)));
    }, null, { loop: true, closed: true, tint: (u, v) => mix(S, W, clamp(0.3 + 0.8 * abs(cos(-u * TAU) - 0.15), 0, 1)) });
    k.group(0, -0.115, 0.402, { rx: 0.1 }, q => {
      q.ball(0, 0, 0.014, 0.05, 0.043, 0.04, 0xeaf2f6, { seg: 12 });
      for (const [s, L] of [[-1, 0.24], [1, 0.2]]) q.group(s * 0.026, -0.012, 0.012, { rz: s * 0.5 }, g => g.tail(L, 0.128, W, { out: 0.05, wave: 0.018 }));
      for (const s of [-1, 1]) q.group(s * 0.036, 0.016, 0.004, { rz: s * -0.45 }, g => g.ball(s * 0.03, 0, 0, 0.05, 0.03, 0.022, W, { seg: 10 }));
    });
  };
  // Plaited from the stems of a creeper, close enough to keep the rain out.
  M.jeongdong_hat = k => k.group(0, 0, 0, { rx: 0.08, rz: 0.03 }, g => {
    const A = J.vine, D = J.vineDeep, L = tone(A, 1.13), seg = 50;
    // Stems out from the middle, others round them: over one, under the next.
    g.hat({ y: 0.185, crown: [[1, 0.03], [1.0, 0.065], [0.985, 0.1], [0.955, 0.135], [0.9, 0.168], [0.82, 0.196], [0.7, 0.219], [0.55, 0.236], [0.38, 0.247], [0.2, 0.252], [0, 0.253]], brim: 0.285, thick: 0.024, seg, steps: 1, round: 0.012,
      color: (u, v, i, j) => (j < 3 ? D : (i + j) % 2 ? (j % 5 === 0 ? D : A) : L), lift: (a, q) => -0.085 * q * q + 0.006 * sin(a * 3 + 1) * q });
    const r = girth(0.185) + 0.014;
    // The rim is bound with a double stem, and so is the edge of the top.
    for (const [d, y, w] of [[r + 0.283, 0.101, 0.0125], [r + 0.01, 0.221, 0.0125], [r * 0.71, 0.413, 0.0085]])
      g.surf(5, 50, (u, v) => {
        const a = v * TAU, b = -u * TAU, wob = d > r + 0.1 ? 0.006 * sin(a * 3 + 1) * (d - r) / 0.285 : 0; return [sin(a) * (d + cos(b) * w) * EX, y + wob + sin(b) * w, -cos(a) * (d + cos(b) * w) * EZ];
      }, (u, v, i, j) => ((j >> 1) % 2 ? D : tone(D, 1.16)), { loop: true, closed: true });
  });
  // The round hat of the stone grandfathers: basalt, full of little holes.
  M.hareubang_hat = k => k.group(0, 0, 0, { rx: 0.05 }, g => {
    const rnd = rng(23), r = girth(0.15) + 0.016, A = J.basalt;
    const pts = soft([[r - 0.03, 0.128, 0], [r + 0.05, 0.12, 0.02], [r + 0.082, 0.146, 0.022], [r + 0.052, 0.178, 0.02], [r + 0.006, 0.19, 0.02], [r + 0.004, 0.26], [r - 0.01, 0.34], [r - 0.04, 0.41], [r - 0.09, 0.47], [r - 0.17, 0.512], [r - 0.27, 0.53], [0, 0.534]], 0.02, 2);
    // Hewn, not turned: nowhere quite round, lighter where the sun has bleached it.
    const rough = (a, y) => 0.006 * sin(a * 5 + y * 23) + 0.0045 * sin(a * 11 - y * 31) + 0.003 * cos(a * 17 + y * 57);
    g.turn(pts, null, { seg: 37, warp: (x, y, z, a) => { const q = 1 + rough(a, y) * min(1, hypot(x, z) / 0.2) / 0.36; return [x * q, y + rough(a + 2, y) * 0.5, z * q]; },
      paint: (x, y, z) => { const a = Math.atan2(x, -z); return tone(A, clamp(0.97 + 9 * rough(a + 1, y * 1.7) + 0.16 * (y - 0.3), 0.86, 1.14)); } });
    // The holes: dark hollows, spread like seeds over the crown and the rim.
    const pit = (a, i, q, size) => {
      const p = pts[i], n = pts[i + 1], d = lerp(p[0], n[0], q), y = lerp(p[1], n[1], q), k1 = 1 + rough(a, y) * min(1, d / 0.2) / 0.36, m = hypot(n[0] - p[0], n[1] - p[1]) || 1;
      g.ball(sin(a) * d * EX * k1, y + rough(a + 2, y) * 0.5, -cos(a) * d * EZ * k1, size, 0.0032, size * lerp(0.7, 1, rnd()), J.pit, { seg: 6, ...g.aim([sin(a) * (n[1] - p[1]) / m, (p[0] - n[0]) / m, -cos(a) * (n[1] - p[1]) / m], rnd() * 3) });
    };
    const from = pts.findIndex(p => p[1] > 0.2);
    for (let i = 0; i < 40; i++) {
      const h = lerp(0.225, 0.52, rnd()), j = max(from, pts.findIndex(p => p[1] > h) - 1), q = clamp((h - pts[j][1]) / (pts[j + 1][1] - pts[j][1] || 1), 0, 1);
      pit(i * 2.4, j, q, lerp(0.008, 0.023, rnd() ** 1.8));
    }
    for (let i = 0; i < 9; i++) pit(i * 0.7 + rnd() * 0.4, 5, rnd(), lerp(0.007, 0.011, rnd()));
  });
  // One red camellia with its leaves, over the ear.
  M.camellia_pin = k => {
    k.material = 'gloss';
    k.sit(0.78, 0.8, 0.004, 0.5, g => {
      const shine = (x, v) => mix(0x3f7d46, 0x6fae5c, clamp(v / 0.16 * 0.7 + (abs(x) < 0.006 ? 0.5 : 0), 0, 1));
      for (const [ry, L] of [[2.35, 0.155], [-2.5, 0.145], [0.35, 0.125]]) g.group(0, 0.014, 0, { ry }, q => q.group(0, 0, -0.045, { rx: -PI / 2 + 0.16 }, w => w.leaf(L, 0.048, null, { fold: 0.22, bend: -0.06, paint: shine })));
      // Five broad petals, four smaller ones inside, cupped round the stamens.
      const petal = (n, r, up, lean, c, off) => { for (let i = 0; i < n; i++) g.group(0, up, 0, { ry: i / n * TAU + off }, q => q.group(0, 0, -r * 0.52, { rx: lean }, w =>
        w.surf(16, 4, (u, v) => { const a = u * TAU, d = sin(v * PI), x = cos(a), z = sin(a), notch = 1 - 0.13 * max(0, -z) ** 12; return [x * r * 0.56 * d, -cos(v * PI) * 0.0085 + 0.24 * (x * x * 0.55 + z * z * 0.4) * r * d * d, z * r * 0.6 * d * notch]; }, null, { loop: true, flip: true, paint: (x, y, z) => mix(tone(c, 0.8), c, smooth((-z / r + 0.5) / 0.7)) }))); };
      petal(5, 0.108, 0.018, 0.2, J.camellia, 0); petal(4, 0.082, 0.032, 0.5, 0xf04c50, 0.6);
      g.turn([[0.024, 0.018], [0.022, 0.05], [0.029, 0.066], [0.014, 0.068], [0, 0.058]], 0xfff0c4, { circle: true, seg: 16 });
      for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, d = i % 2 ? 0.03 : 0.0235; g.ball(sin(a) * d, 0.071 + (i % 2 ? 0 : 0.004), cos(a) * d, 0.0078, 0.0068, 0.0078, i % 3 ? 0xffc832 : 0xffdc62, { seg: 6 }); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.bead(sin(a) * 0.011, 0.07, cos(a) * 0.011, 0.0068, 0xffb928, { seg: 6 }); }
    });
  };

  // One big round glass, brass round it and black rubber round that.
  M.mask_haenyeo = k => {
    k.material = 'gloss'; optician(k); const K = 0x57514f, B = 0xe6b257;
    const oval = (w, h) => ngon(34, a => [w * pw(sin(a), 0.86), 0.004 + h * pw(cos(a), 0.9)]), pts = oval(0.236, 0.122);
    k.rim(pts, 0.031, K, { along: 48, seg: 8 }); k.rod(oval(0.226, 0.112).map(([x, y]) => onFace(x, y, 0.0225)), 0.0125, B, { closed: true, along: 48, seg: 6 });
    const T = a => 1.6 - 0.1 * smooth((away(a) - 1) / 1.6);
    if (picture) for (const s of [-1, 1]) k.strap([[s * 0.262, E.y, -0.34], [s * 0.36, E.y, -0.2], [s * 0.375, E.y + 0.02, 0.02], [s * 0.27, E.y + 0.035, 0.24], [0, E.y + 0.04, 0.33]], 0.056, 0.016, K, { along: 20 });
    else k.strap(Array.from({ length: 13 }, (_, i) => { const a = lerp(0.66, TAU - 0.66, i / 12); return onHead(a, T(a), 0.01 + 0.03 * smooth((1.05 - away(a)) / 0.4)); }), 0.056, 0.015, K, { along: 36 });
    // The brass screw on either side.
    for (const s of [-1, 1]) k.group(...onFace(s * 0.266, 0.004, 0.012), { ry: -s * 0.72 }, g => { g.block(0, 0, 0, 0.034, 0.062, 0.03, 0.009, B); g.ball(0, 0, -0.018, 0.0095, 0.0095, 0.006, 0xfff0c0, { seg: 8 }); });
    const g = k.glass = optician(kit(k.THREE)); g.pane(oval(0.224, 0.11), null, { rows: 4, cx: 0, cy: 0.004, bulge: 0.034, alpha: 0.17, paint: fade(0xbfe8f4, 0x8fd2ee, E.y - 0.1, E.y + 0.1) });
    g.glint(-0.135, 0.044, 0.075, 0.024, { d: 0.03, alpha: 0.85 }); g.glint(-0.1, 0.052, 0.048, 0.011, { d: 0.034, alpha: 0.85 }); g.glint(0.165, -0.05, 0.04, 0.012, { d: 0.02, alpha: 0.6 });
  };

  // The float the divers rest on between two dives, small enough for a cord.
  M.tewak_neck = k => {
    k.material = 'gloss'; const rope = 0xf4e3bd;
    k.surf(6, 84, (u, v) => { const a = v * TAU, b = -u * TAU, y = -0.036 - 0.014 * max(0, cos(a)) ** 4, r = 0.0145, d = torso(y) + 0.018; return [sin(a) * (d + cos(b) * r), y + sin(b) * r, -cos(a) * (d + cos(b) * r)]; }, null,
      { loop: true, closed: true, tint: (u, v) => mix(0xd9bd85, rope, 0.5 + 0.5 * cos((v * 42 - u * 2) * TAU)) });
    wear(k, 0, -0.132, 0.058, g => {
      const r = 0.078, h = 0.054, on = (a, t, up = 0) => [sin(t) * sin(a) * (r + up), sin(t) * cos(a) * (r + up), -cos(t) * (h + up)];
      g.ball(0, 0, 0, r, r, h, null, { seg: 24, paint: (x, y) => mix(0xf4701f, 0xffa256, smooth((y + 0.05) / 0.11)) });
      // A rope round it, and the cords it is tied with, two this way and two that.
      g.rod(ngon(16, a => on(a, PI / 2, 0.002)), 0.0105, rope, { closed: true, along: 28, seg: 6 });
      for (const c of [-0.4, 0.4]) for (const m of [0, 1]) g.rod([-1, -0.6, -0.2, 0.2, 0.6, 1].map(t => { const w = t * sqrt(1 - c * c), z = -(h + 0.0015) * sqrt(max(0, 1 - w * w - c * c)); return m ? [w * r, c * r, z] : [c * r, w * r, z]; }), 0.0056, rope, { along: 12, seg: 5 });
      g.rod(ngon(8, a => [sin(a) * 0.0155, r + 0.014 + cos(a) * 0.0165, 0]), 0.0066, rope, { closed: true, along: 14, seg: 5 });
      g.ball(-0.012, 0.012, -h, 0.0115, 0.0085, 0.003, 0xffd9b8, { seg: 8, rz: 0.7 });
    });
    wear(k, PI, -0.036, 0.024, g => { g.ball(0, 0, 0, 0.022, 0.02, 0.018, rope, { seg: 10 }); for (const s of [-1, 1]) g.rod([[s * 0.008, -0.01, 0], [s * 0.022, -0.036, 0.002], [s * 0.026, -0.06, 0.006]], 0.0078, rope, { along: 5, seg: 5 }); });
  };
  // A long piece of cloth dyed with green persimmons, wound once round.
  M.galcheon_scarf = k => {
    const A = J.persimmon, D = 0x8f5227, L = 0xd39a62, r = 0.054;
    // The dye never takes evenly: that is what it is loved for.
    const dye = (u, v) => sin(u * 7 + v * 13) * 0.5 + sin(u * 17 - v * 9 + 2) * 0.35;
    k.surf(12, 96, (u, v) => {
      const a = v * TAU, b = -u * TAU, y = -0.04 - 0.014 * cos(a), q = r * (1 + 0.1 * cos(b * 3 + a * 2) + 0.045 * cos(b * 5 - a * 3)), d = torso(y) + 0.028 + cos(b) * q; return [sin(a) * d, y + sin(b) * q * 0.96, -cos(a) * d];
    }, null, { loop: true, closed: true, tint: (u, v) => mix(D, mix(A, L, clamp(0.3 + 0.3 * dye(v * TAU, u * 3), 0, 1)), clamp(0.62 + 0.5 * cos(-u * TAU * 3 + v * TAU * 2), 0, 1)) });
    const end = (a0, a1, y1, w) => {
      const n = 5, pts = Array.from({ length: n }, (_, i) => { const q = i / (n - 1); return onBody(lerp(a0, a1, q), lerp(-0.05, y1, q), 0.046 - 0.018 * q); });
      k.strap(pts, t => w * lerp(0.72, 1, smooth(t * 1.4)), t => 0.026 + 0.006 * cos(t * 9), null, { along: 14, tint: (u, v) => (v > 0.76 && v < 0.84 ? L : mix(A, D, clamp(0.35 + 0.4 * dye(u * 5, v * 5) + (v > 0.84 ? 0.25 : 0), 0, 1))) });
    };
    end(0.62, 0.72, -0.27, 0.118); end(PI - 0.36, PI - 0.44, -0.28, 0.124);
    // The knot over the shoulder.
    wear(k, 0.6, -0.052, 0.074, g => g.ball(0, 0, 0, 0.05, 0.045, 0.036, null, { seg: 14, paint: (x, y) => mix(D, A, 0.6 + 0.4 * cos(x * 90 + y * 40)) }));
  };

  // Round cakes of glutinous millet, rolled in crushed red beans.
  M.omegi_tteok = k => {
    const rnd = rng(31), G = 0xa9d48a;
    // They sit on a broad leaf.
    k.turn(soft([[0, -0.054], [0.05, -0.054, 0.02], [0.1, -0.03, 0.01], [0.103, -0.022, 0.003], [0.052, -0.045, 0.02], [0, -0.046]], 0.012, 2), null, { circle: true, seg: 30, warp: (x, y, z, a) => { const q = 1 + 0.07 * cos(a * 5) * smooth((hypot(x, z) - 0.05) / 0.05); return [x * q, y, z * q]; }, paint: (x, y, z) => mix(0x7fb566, G, smooth(hypot(x, z) / 0.09)) });
    const cake = (x, y, z, r, n) => {
      k.fluff(x, y, z, r, null, { seg: 14, rows: 9, amp: 0.06, squash: 0.86, seed: 3 + round(x * 900), paint: () => mix(0x8d4a3f, 0xc4806a, rnd()) });
      for (let i = 0; i < n; i++) { const a = i * 2.4, t = Math.acos(1 - 1.7 * (i + 0.5) / n), d = r * 0.93; k.ball(x + sin(t) * sin(a) * d, y + cos(t) * d * 0.86, z + sin(t) * cos(a) * d, 0.0125, 0.0088, 0.0088, [0x9a4a40, 0x833c37, 0xb06555][i % 3], { seg: 5, rz: i, ry: a }); }
    };
    cake(-0.05, 0.004, 0.018, 0.051, 13); cake(0.05, 0.004, 0.018, 0.051, 13); cake(0, 0.004, -0.05, 0.05, 13); cake(0, 0.082, 0, 0.053, 17);
  };
  // A thin buckwheat pancake rolled round seasoned radish.
  M.bing_tteok = k => {
    const A = 0xf0e2c4, W = 0xfffdf2, r = 0.042, y0 = -0.05, y1 = 0.15, rnd = rng(8);
    k.group(0, 0, 0, { rz: -0.1 }, g => {
      // The sheet: once and a half round, its edge standing proud down one side.
      const wrap = (u, v) => { const a = u * TAU * 1.42 + 0.35, y = lerp(y0, y1, v), q = r + 0.0085 * u + 0.0022 * sin(a * 3 + v * 7), pinch = 1 - 0.2 * (1 - smooth(v / 0.1)); return [sin(a) * q * 1.12 * pinch, y + 0.003 * sin(a * 2), -cos(a) * q * 0.92 * pinch]; };
      const fleck = (u, v) => { const n = sin(u * 41 + v * 17) * sin(v * 47 - u * 23) + 0.5 * sin(u * 83 + v * 71); return mix(A, 0xbd8a50, smooth((n - 0.3) / 0.6) * 0.8); };
      g.surf(44, 14, wrap, null, { tint: fleck }); g.surf(36, 8, (u, v) => { const p = wrap(u, v), d = hypot(p[0], p[2]); return [p[0] * (1 - 0.0052 / d), p[1], p[2] * (1 - 0.0052 / d)]; }, 0xe6d3ab, { flip: true });
      const rim = Array.from({ length: 24 }, (_, i) => { const p = wrap(i / 23, 1), d = hypot(p[0], p[2]); return [p[0] * (1 - 0.0026 / d), p[1], p[2] * (1 - 0.0026 / d)]; });
      g.rod(rim, 0.0038, 0xf8edd4, { along: 30, seg: 5 }); g.rod(Array.from({ length: 6 }, (_, i) => wrap(1, i / 5)), 0.0042, 0xf8edd4, { along: 10, seg: 5 });
      // Radish, cut into sticks, with a little spring onion.
      g.turn([[0.038, 0.126], [0.036, 0.14], [0, 0.146]], 0xf3efdc, { circle: true, seg: 14 });
      for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.031 * sqrt((i + 0.5) / 12), h = 0.16 + rnd() * 0.02 - d * 0.3; g.rod([[sin(a) * d, 0.13, cos(a) * d], [sin(a) * d * 1.12, h, cos(a) * d * 1.12], [sin(a + 0.4) * d * 1.5, h + 0.008, cos(a + 0.4) * d * 1.5]], 0.0052, i % 5 === 2 ? 0x8cc26a : i % 2 ? W : 0xf2eed8, { along: 4, seg: 5 }); }
      // A paper napkin round the lower half, a wave of sea printed on it.
      const paper = (u, v) => { const a = u * TAU, y = lerp(y0 - 0.008, 0.022 + 0.022 * cos(a + 0.7), v), q = r + lerp(0.0115, 0.0185, v); return [sin(a) * q * 1.1, y, -cos(a) * q * 0.95]; };
      g.surf(33, 6, paper, (u, v, i, j) => (j === 4 ? 0xffffff : 0x8fd3cf), { loop: true }); g.surf(33, 6, (u, v) => { const p = paper(u, v); return [p[0] * 0.95, p[1], p[2] * 0.95]; }, 0xd9f1ee, { loop: true, flip: true });
      g.turn([[0, y0 - 0.008], [r + 0.012, y0 - 0.008]], 0x7cc4c0, { circle: true, seg: 24 });
    });
  };
  // Fried dough brushed with tangerine syrup, puffed rice all over it.
  M.gwajeul = k => {
    const rnd = rng(17), S = 0.082, sq = (s, e = 0.42) => ngon(36, a => [pw(cos(a), e) * s, pw(sin(a), e) * s]);
    const sheet = (x, y, z, o, c, face) => k.group(x, y, z, o, g => {
      g.puff(sq(S), 0.03, null, { rows: 5, edge: 0.5, paint: (px, py) => mix(c, tone(c, 0.86), smooth((max(abs(px), abs(py)) / S - 0.7) / 0.3)), bend: (px, py) => 0.4 * px * py });
      for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
        if (s !== face && i < 19) continue;        // nobody sees between the two
        const q = sqrt((i + 0.5) / 24), a = i * 2.4 + s, px = pw(cos(a), 0.7) * q * S * 0.93, py = pw(sin(a), 0.7) * q * S * 0.93, w = lerp(0.0095, 0.0135, rnd());
        g.ball(px, py, 0.4 * px * py + s * 0.0148 * sqrt(max(0.1, 1 - q ** 5)), w, w * 0.72, w * 0.72, [0xfffaf0, 0xfff1d6, 0xffe2ae][i % 3], { seg: 5, rz: rnd() * 6 });
      }
    });
    sheet(0.018, 0.03, 0.026, { rz: -0.14 }, 0xf7ae4c, 1); sheet(-0.01, 0.036, -0.018, { rz: 0.12 }, 0xffbd5e, -1);
    // A dried slice of tangerine stuck to it on either side.
    for (const [x, y, z, ry] of [[-0.03, 0.062, -0.042, 0], [0.034, 0.058, 0.05, PI]]) k.group(x, y, z, { ry, rz: 0.4 }, g => citrus(g, 0.035, 0.0105, 0xf47f24, 0xffa53c, 30));
  };
  // Roasted barley, ground, stirred into cold water.
  M.bori_gaeyeok = k => {
    const r = y => lerp(0.06, 0.077, (y + 0.058) / 0.186), y1 = 0.128, A = 0xc99a68;
    k.turn(soft([[0, -0.047], [r(-0.047) - 0.006, -0.047, 0.012], [r(0.094) - 0.006, 0.094, 0.004], [0, 0.094]], 0.01, 2), null, { circle: true, seg: 28, paint: (x, y) => (y > 0.08 ? mix(A, 0xf4e0bd, smooth((y - 0.08) / 0.008)) : mix(0xb98553, 0xdab283, smooth((y + 0.05) / 0.12))) });
    for (const [x, z, ry, rz] of [[-0.026, 0.02, 0.3, 0.3], [0.024, -0.024, 1, -0.24], [0.0, 0.034, 2, 0.5]]) k.group(x, 0.099, z, { ry, rz }, g => g.block(0, 0, 0, 0.037, 0.034, 0.035, 0.008, 0xf6fbff));
    // Flour that has not gone under yet, and a wooden spoon.
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.018 + 0.036 * (i / 9); k.ball(sin(a) * d, 0.095, cos(a) * d, 0.006, 0.0026, 0.006, 0xb07c49, { seg: 6 }); }
    k.rod([[0.008, 0.03, 0.01], [0.034, 0.12, 0.012], [0.062, 0.212, 0.014]], t => lerp(0.0062, 0.0092, t), 0xa9713f, { along: 8, seg: 6 }); k.ball(0.0625, 0.214, 0.014, 0.0125, 0.0145, 0.008, 0xa9713f, { seg: 9, rz: -0.3 });
    // An ear of barley on either side of the glass.
    prints(k, r(0.03) + 0.0015, g => g.group(0, 0.002, 0, { rx: -0.09, rz: -0.12 }, q => {
      q.rod([[0, -0.034, 0], [0.002, 0.0, 0.0015], [0, 0.05, 0.001]], 0.0026, 0xb98a35, { along: 5, seg: 4 });
      for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, top = i === 8; q.ball(s * (top ? 0 : 0.0115), 0.004 + i * 0.0066, 0.0015, 0.0074, 0.0112, 0.0048, i % 3 ? 0xf4c04a : 0xffd676, { seg: 6, rz: -s * 0.5 * (top ? 0 : 1) }); q.rod([[s * (top ? 0 : 0.015), 0.012 + i * 0.0066, 0.002], [s * (top ? 0.002 : 0.026), 0.034 + i * 0.0072, 0.003]], 0.0012, 0xeec05c, { along: 2, seg: 3 }); }
    }));
    const g = k.glass = kit(k.THREE); g.turn(soft([[0, -0.059], [r(-0.057), -0.059, 0.016], [r(y1), y1, 0]], 0.016, 3), 0xffffff, { circle: true, seg: 28, alpha: 0.2 });
    g.rod(ngon(14, a => [sin(a) * r(y1), y1, -cos(a) * r(y1)]), 0.0052, 0xffffff, { closed: true, along: 28, seg: 5, alpha: 0.75 });
    both(ry => g.group(0, 0, 0, { ry: ry + 0.75 }, q => q.surf(2, 6, (u, v) => { const y = lerp(-0.03, 0.09, v), a = (u - 0.5) * 0.28 * sin(PI * lerp(0.08, 0.92, v)) ** 0.5; return [sin(a) * (r(y) + 0.002), y, -cos(a) * (r(y) + 0.002)]; }, 0xffffff, { alpha: 0.55 })));
  };
  // Slices of the island's old big citrus, kept in honey, in hot water.
  M.dangyuja_tea = k => {
    k.material = 'gloss'; const A = 0xfdf6e6, y1 = 0.076, r = y => 0.05 + 0.036 * smooth((y + 0.06) / 0.1) ** 0.8, P = 0xffc93b, F = 0xffe27d;
    k.turn(soft([[0, -0.062], [0.036, -0.062, 0.004], [0.036, -0.05, 0.004], [0.056, -0.042, 0.012], [r(-0.01), -0.01], [r(0.03), 0.03], [r(y1), y1, 0.005], [r(y1) - 0.009, y1, 0.005], [r(y1) - 0.012, 0.05, 0]], 0.012, 2), null, { circle: true, seg: 28, paint: (x, y, z) => (hypot(x, z) < r(y1) - 0.006 && y > 0.045 ? 0xfffaf0 : y > y1 - 0.012 ? 0xf2b53a : A) });
    k.turn([[r(y1) - 0.011, 0.06], [0, 0.0615]], 0xf3b23c, { circle: true, seg: 24 });
    k.rod([[0.078, 0.052, 0], [0.112, 0.05, 0], [0.126, 0.02, 0], [0.11, -0.008, 0], [0.07, -0.012, 0]], 0.0115, A, { along: 14, seg: 7 });
    // Afloat: two slices and some peel. One more sits on the rim.
    for (const [x, z, q, ry] of [[-0.026, -0.016, 0.034, 0.3], [0.028, 0.022, 0.03, 1.1]]) k.group(x, 0.0655, z, { ry }, g => g.group(0, 0, 0, { rx: PI / 2 + 0.06 }, w => citrus(w, q, 0.009, P, F, 20)));
    for (const [x, z, a] of [[0.03, -0.03, 0.4], [-0.03, 0.036, 2], [-0.056, 0.012, 1.2]]) k.group(x, 0.065, z, { ry: a }, g => g.rod([[-0.014, 0, 0], [0, 0.003, 0.004], [0.014, 0, 0]], 0.004, 0xf59f2a, { along: 4, seg: 5 }));
    k.group(-0.062, y1 + 0.02, 0.004, { rz: 0.3, ry: 0.2 }, g => citrus(g, 0.04, 0.012, P, F, 30));
    // The fruit itself, with a leaf, painted on both sides.
    prints(k, r(0.004) + 0.001, g => g.group(0, 0.004, 0, { rx: 0.24 }, q => { q.ball(0, -0.002, 0, 0.0235, 0.0215, 0.006, P, { seg: 14 }); q.ball(0, 0.0165, 0.001, 0.009, 0.009, 0.005, P, { seg: 9 }); q.group(0.002, 0.022, 0.002, { rz: -1.0 }, w => w.leaf(0.026, 0.0085, 0x6fa851, { thick: 0.004, seg: 8, rows: 6 })); q.ball(-0.009, 0.005, 0.0052, 0.0042, 0.003, 0.0014, 0xfff1b8, { seg: 6, rz: 0.6 }); }));
  };

  // A fish on its side on a dish. o: L long from nose to the root of the tail,
  // tall: half its height, eye, fin colour; paint(q, w): q 0 at the nose … 1 at
  // the tail, w -1 belly … 1 back.
  const laid = (f, x, z, turn, o) => f.group(x, 0, z, { ry: turn }, g => g.group(0, o.y || 0, 0, { rx: -PI / 2 }, q => {
    const { L, tall, fin, tail = 0.3, blunt = 0.55 } = o, n = o.n || 20, half = t => tall * max(0.001, sin(PI * t ** blunt)) ** 0.72 * (t > 0.6 ? lerp(1, 0.86, (t - 0.6) / 0.4) : 1) + tall * 0.17 * smooth((t - 0.7) / 0.3), X = t => L / 2 - t * L;
    const T = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return t ** 1.7; });
    const thick = t => lerp(0.62, 0.42, t) * half(t);
    // Fins under the body, the tail behind it.
    q.puff(soft([[X(0.24), half(0.24) * 0.8], [X(0.95), half(0.95) * 0.7], [X(0.93), half(0.93) + tall * 0.36, 0.006], [X(0.6), half(0.6) + tall * 0.3, 0.01], [X(0.34), half(0.34) + tall * 0.34, 0.008], [X(0.24), half(0.24) * 0.8]], 0.004, 2).slice(1).reverse(), 0.006, fin, { rows: 4, cx: X(0.6), cy: half(0.6) });
    q.puff(soft([[X(0.95), -half(0.95) * 0.7], [X(0.6), -half(0.6) * 0.8], [X(0.62), -half(0.62) - tall * 0.28, 0.006], [X(0.9), -half(0.9) - tall * 0.3, 0.006], [X(0.95), -half(0.95) * 0.7]], 0.004, 2).slice(1).reverse(), 0.006, fin, { rows: 4, cx: X(0.78), cy: -half(0.78) });
    const e = X(1), w = half(1); q.puff(soft([[e + 0.004, w], [e + 0.004, -w, 0.002], [e - L * tail, -tall * 0.86, 0.006], [e - L * tail * 0.66, 0, 0.006], [e - L * tail, tall * 0.86, 0.006], [e + 0.004, w]], 0.004, 3).slice(1), 0.007, o.tailColor || fin, { rows: 4, cx: e - L * tail * 0.4 });
    q.surf(o.seg || 18, n, (u, v) => { const t = T[round(v * n)], a = u * TAU; return [X(t), sin(a) * half(t), -cos(a) * thick(t)]; }, null, { loop: true, paint: (px, py) => { const t = clamp((L / 2 - px) / L, 0, 1); return o.paint(t, clamp(py / half(t), -1, 1)); } });
    const face = (px, py) => { const t = clamp((L / 2 - px) / L, 0, 1), c = clamp(py / half(t), -1, 1); return thick(t) * sqrt(1 - c * c); };
    const ex = X(0.17), ey = half(0.17) * 0.3, er = tall * 0.17; q.ball(ex, ey, face(ex, ey), er, er, er * 0.5, 0xfffdf6, { seg: 10 }); q.ball(ex, ey, face(ex, ey) + er * 0.35, er * 0.6, er * 0.6, er * 0.4, C.ink, { seg: 8 });
    if (o.spot) { const sx = X(0.86), sy = half(0.86) * 0.45; q.ball(sx, sy, face(sx, sy), er * 0.95, er * 0.8, er * 0.3, o.spot, { seg: 8 }); }
    const gx = X(0.33); q.rod([0.55, 0.2, -0.2, -0.55].map(c => { const d = gx - L * 0.045 * (1 - c * c * 2), py = half(0.33) * c; return [d, py, face(d, py) + 0.0002]; }), tall * 0.045, o.gill, { along: 8, seg: 4 });
    const px = X(0.47), py = -half(0.47) * 0.12; q.group(px, py, face(px, py) + 0.001, { rz: PI / 2 + 0.3 }, h => h.leaf(L * 0.17, tall * 0.2, fin, { thick: tall * 0.09, seg: 8, rows: 5 }));
  }));
  // Rose-pink with bands of gold: the fish that is saved for special days.
  M.cat_okdom = k => {
    k.material = 'gloss'; dish(k, 0x7fb6e8, 0xe4f1fb); kitty(pen(k, onDish), 0, 0.002, 0.025);
    const f = meal(k, 0, DISH, 0);
    laid(f, 0.012, 0, 0.35, { y: 0.0125, L: 0.108, tall: 0.0275, tail: 0.26, blunt: 0.46, fin: 0xffd06a, tailColor: 0xff9f86, gill: 0xe76f72, paint: (t, w) => {
      const body = mix(0xffe3da, 0xf6808a, smooth((w + 0.65) / 1.2)), band = t > 0.36 && t < 0.93 ? smooth((cos((t - 0.42) * TAU * 5.4) - 0.3) / 0.4) * smooth((w + 0.75) / 0.5) : 0; return mix(body, 0xffd45e, band * 0.9);
    } });
    // A little parsley beside it.
    f.group(-0.036, 0.0045, 0.034, { ry: 0.6 }, g => { for (const a of [-0.7, 0, 0.7]) g.group(0, 0, 0, { ry: a }, q => q.group(0, 0, 0, { rx: -PI / 2 }, w => w.leaf(0.024, 0.0075, 0x7dbb5c, { thick: 0.004, seg: 8, rows: 5 }))); });
  };
  // Three little damselfish, brown with a pale spot by the tail.
  M.cat_jaridom = k => {
    k.material = 'gloss'; dish(k, 0x9fdcc0, 0xeefaf2); kitty(pen(k, onDish), 0, 0.002, 0.025);
    const f = meal(k, 0, DISH, 0);
    for (const [x, z, a, y] of [[0.004, -0.033, 0.16, 0.0085], [-0.004, 0.031, -0.2, 0.0085], [0.008, 0, 0.0, 0.0195]])
      laid(f, x, z, a, { y, n: 12, seg: 14, L: 0.062, tall: 0.0205, tail: 0.34, blunt: 0.62, fin: 0x85674d, gill: 0x6d533f, spot: 0xfffaf0, paint: (t, w) => mix(mix(0xf0dcb4, 0xa98561, smooth((w + 0.8) / 1.1)), 0x8fb4c4, 0.3 * smooth((cos(t * 40) - 0.2) / 0.6) * smooth((w + 0.3) / 0.6)) });
  };

  // Baked in the workshop (js/hall-workshop-plan.js): two layers with a filling of salmon, cream on it, two ears of biscuit, and
  // where people have a candle stands a little fish.
  M.cat_cake = k => {
    k.material = 'gloss'; dish(k, 0xffc46b, 0xfff3d6); kitty(pen(k, onDish), 0, 0.002, 0.025);
    const f = meal(k, 0, DISH, 0), R1 = 0.047, H1 = 0.046, SPONGE = 0xf2c078, FILL = 0xff9a7c, W = 0xfffaf0;
    f.material = 'matt'; f.turn([[0, 0], [R1 - 0.002, 0], [R1, 0.002], [R1, 0.0158], [R1 - 0.001, 0.0172], [R1 - 0.001, 0.0238], [R1, 0.0252], [R1, H1 - 0.006]], null, { circle: true, seg: 22, paint: (x, y) => (y > 0.0165 && y < 0.0245 ? FILL : SPONGE) });
    // The cream has run down a little here and there.
    f.surf(35, 5, (u, v) => { const a = u * TAU, run = 0.010 + 0.0075 * smooth(0.5 + 0.5 * sin(a * 7 + 0.8 * sin(a * 2))), q = v, r = q < 0.5 ? R1 + 0.0028 : lerp(R1 + 0.0028, 0, smooth((q - 0.5) / 0.5)), y = q < 0.5 ? lerp(H1 - run, H1 + 0.001, q * 2) : H1 + 0.001 + 0.0032 * smooth((q - 0.5) / 0.25); return [sin(a) * r, y, -cos(a) * r]; }, W, { loop: true });
    for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * TAU; f.ball(sin(a) * 0.036, H1 + 0.0065, -cos(a) * 0.036, 0.0078, 0.0068, 0.0078, i % 3 ? W : 0xffb7a4, { seg: 7 }); }
    for (const s of [-1, 1]) f.group(s * 0.022, H1 + 0.001, 0.012, { ry: -s * 0.3, rz: -s * 0.16 }, g => ear(g, 0.021, 0xe9a95c, 0xffc9b8));
    // The fish, upright on its tail.
    f.group(0, H1 + 0.030, -0.008, { rz: 0.12 }, g => { g.ball(0, 0.004, 0, 0.0105, 0.0185, 0.0062, 0x8fc7de, { seg: 10, paint: (x, y) => mix(0xcfeaf3, 0x7dbad6, smooth((y + 0.7) / 1.4)) }); for (const s of [-1, 1]) g.ball(s * 0.0062, -0.0185, 0, 0.0072, 0.0052, 0.0034, 0x6fb0cc, { seg: 8, rz: s * 0.7 }); for (const s of [-1, 1]) g.ball(0.0035, 0.0125, s * 0.0052, 0.0020, 0.0020, 0.0014, C.cocoa, { seg: 7 }); });
    paw(pen(f, (u, v) => [sin(u * TAU) * (R1 + 0.0006), v, -cos(u * TAU) * (R1 + 0.0006)], 0, 0.013), 0, 0, 0.0095, C.red);
  };

  // ====================================================================
  // ---------- wigs (2026-12-26) ----------
  // Hair as one would knead it: a few thick, round locks with a crease between
  // two of them, in one plain colour. Worn instead of a hat. None hides the
  // eyes or the cheeks, and what is long falls behind the shoulders, outside
  // the scarves and clear of the arms.
  {
    const ease = (x, a, b) => smooth((x - a) / (b - a));
    // The hairline: front(y over the forehead), side, back = heights on the
    // head's skin, metres from its middle; a0..a1 = where the forehead ends.
    const line = (front, side, back, a0 = 0.8, a1 = 1.05) => a => { const d = away(a); return d < 1.6 ? lerp(front, side, ease(d, a0, a1)) : lerp(side, back, ease(d, 1.7, 2.6)); };
    const unit = v => { const l = hypot(...v) || 1; return v.map(c => c / l); };

    // The hair on the head: locks that run from the crown to the hairline.
    //   color, or (lock) => colour      locks, per  how many, and columns in each
    //   hem(a)   height of the hairline at azimuth a
    //   up(w, a, y)  how thick: w 0 at the hairline … 1 where the locks begin
    //   tip, lean    the crown, radians toward the back and toward the doll's right
    //   part     radians: the locks begin along a parting this long, front to back · valley  0..1: how soon they sink toward it
    //   amp      how round a lock is · jag  how much its end sticks out · hang  0..1: below the
    //   middle of the head it falls straight down instead of following the skin · rnd  uneven locks
    const mop = (k, o) => {
      const n = o.locks, m = o.per || 3, rows = o.rows || 9, c = m + 1, nu = n * c, rnd = rng(o.seed || 4), amp = o.amp == null ? 0.014 : o.amp, jag = o.jag == null ? 0.05 : o.jag;
      const cut = Array.from({ length: n }, (_, i) => (i + (rnd() - 0.5) * (o.rnd == null ? 0.35 : o.rnd) + (o.off || 0)) / n * TAU), up = typeof o.up === 'function' ? o.up : () => o.up;
      const turn = (x, y, z, tip, lean) => { const y1 = y * cos(tip) - z * sin(tip), z1 = y * sin(tip) + z * cos(tip); return [x * cos(lean) + y1 * sin(lean), y1 * cos(lean) - x * sin(lean), z1]; };
      const tip = o.tip || 0, lean = o.lean || 0, at = (f, q) => turn(sin(q) * sin(f), cos(q), -sin(q) * cos(f), tip, lean), azi = d => Math.atan2(d[0], -d[2]), over = d => d[1] * R.ry > o.hem((azi(d) + TAU) % TAU);
      const ends = Array.from({ length: nu }, (_, i) => {
        const l = Math.floor(i / c), e = (i % c) / m, f = lerp(cut[l], cut[(l + 1) % n] + (l === n - 1 ? TAU : 0), e), round1 = sin(PI * e) ** 0.65; let q = 0.2; while (q < 3 && over(at(f, q))) q += 0.05;
        let a = q - 0.05, b = q; for (let j = 0; j < 7; j++) { const h = (a + b) / 2; if (over(at(f, h))) a = h; else b = h; }
        const s = o.part ? turn(0, 1, 0, tip - cos(f) * o.part / 2, lean) : at(0, 0); return { end: at(f, a * (1 - jag * (1 - round1))), s, bump: round1, l };
      });
      const LIP = [[0, 0], [0.55, 0.12], [0.9, 0.5], [0.55, 0.9]];
      const put = (d, u, hang) => { const a = azi(d), t = Math.acos(clamp(d[1], -1, 1)), q = t > PI / 2 ? lerp(sin(t), 1, hang) : sin(t); return [(R.rx + u) * q * sin(a), (R.ry + u) * d[1], -(R.rz + u) * q * cos(a)]; };
      return k.surf(nu, rows + 4, (u, v) => {
        const e = ends[round(u * nu) % nu], j = round(v * (rows + 4)), w = j < 4 ? 0 : (j - 4) / rows, d = unit(e.end.map((x, i) => lerp(x, e.s[i], w))), a = (azi(d) + TAU) % TAU;
        const h = up(w, a, d[1] * R.ry) * (o.part ? 1 - 0.8 * ease(w, o.valley || 0.84, 1) : 1) + amp * (e.bump - 0.5) * (1 - ease(w, 0.72, 1));
        if (j > 3) return put(d, h, o.hang || 0);
        const p = put(d, j ? LIP[j][1] * h : -0.006, j ? o.hang || 0 : 0); return [p[0], p[1] - LIP[j][0] * h * 0.7, p[2]];
      }, typeof o.color === 'function' ? (u, v, i) => o.color(Math.floor(i / c)) : o.color, { loop: true });
    };
    // A lock by itself: thick, running out into a round tip. tip: how thin it ends.
    const lock = (k, pts, r, color, o = {}) => k.rod(pts, t => r * (o.shape ? o.shape(t) : lerp(1, o.tip == null ? 0.25 : o.tip, t ** 1.6) * (0.75 + 0.25 * smooth(t * 5))), color, { seg: 7, ...o });
    // A plait: two rows of lumps, one leaning over the next, along the points.
    const plait = (k, pts, r, n, color, o = {}) => {
      const c = new k.THREE.CatmullRomCurve3(pts.map(p => new k.THREE.Vector3(...p))), side = unit(o.side || [1, 0, 0]);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, p = c.getPointAt(t), q = r * lerp(1, o.end || 0.72, t), s = i % 2 ? 1 : -1, d = q * 0.36 * s;
        k.group(p.x + side[0] * d, p.y, p.z + side[2] * d, { ry: Math.atan2(-side[2], side[0]) }, g => g.ball(0, 0, 0, q * 0.86, q * 0.68, q * 0.8, color, { seg: 9, rz: s * 0.62 }));
      }
    };
    // A knot of hair wound round itself, its axis along +y.
    const bun = (k, r, color, o = {}) => k.surf(o.seg || 24, o.rows || 9, (u, v) => {
      const t = (1 - v) * PI * 0.94, a = u * TAU, g = 1 + 0.085 * (abs(cos(a * 2.5 + t * 2.6)) ** 0.7 - 0.6) * sin(t) ** 0.6; return [sin(a) * sin(t) * r * g, cos(t) * r * (o.tall || 0.8) * (0.96 + 0.04 * g), -cos(a) * sin(t) * r * g];
    }, color, { loop: true });
    const band = (k, r, thick, color) => k.rod(ngon(10, a => [sin(a) * r, 0, -cos(a) * r]), thick, color, { closed: true, along: 18, seg: 6 });
    const seeds = (n, f) => { for (let i = 0; i < n; i++) f(i * 2.39996, (i + 0.5) / n, i); };

    M.wig_bob = k => mop(k, { color: 0x86583f, locks: 14, per: 5, rows: 12, tip: 0.22, hang: 0.8, jag: 0.035, amp: 0.018, hem: line(0.105, -0.27, -0.28, 0.82, 0.98), up: (w, a, y) => 0.05 + 0.03 * sin(PI * clamp(w * 1.15, 0, 1)) - 0.02 * ease(-y, 0.16, 0.3) });
    M.wig_bowl = k => {
      // Cropped close below the rim of the bowl.
      const A = 0x60483d; k.hood(a => ang(line(0.12, -0.03, -0.2)(a)), 0.024, tone(A, 1.22), { seg: 40, rows: 5 });
      mop(k, { color: A, locks: 20, per: 3, rows: 9, tip: 0.12, hang: 1, jag: 0.012, amp: 0.009, rnd: 0.2, hem: line(0.088, 0.03, 0.0, 0.9, 1.5), up: w => 0.062 + 0.02 * sin(PI * w) });
    };
    M.wig_side = k => {
      mop(k, { color: 0x6d4a38, locks: 16, per: 4, rows: 11, tip: 0.02, lean: -0.5, part: 0.95, valley: 0.68, jag: 0.02, amp: 0.013, rnd: 0.2, hem: line(0.185, 0.0, -0.17, 0.9, 1.2),
        up: (w, a, y) => 0.03 + 0.03 * sin(PI * w) + 0.05 * Math.exp(-(((a > PI ? a - TAU : a) - 0.15) ** 2) / 0.55) * smooth((y - 0.12) / 0.12) });
      // The parting shows, straight as a ruler.
      k.rod([-0.6, -0.3, 0, 0.3, 0.52].map(b => { const c = cos(b), u = 0.014; return [-(R.rx + u) * sin(0.5) * c, (R.ry + u) * cos(0.5) * c, (R.rz + u) * sin(b)]; }), t => 0.019 * sqrt(sin(PI * lerp(0.1, 0.9, t))), 0xf2d8b6, { along: 14, seg: 6 });
    };
    M.wig_spiky = k => {
      const A = 0xc48a52, rnd = rng(12); mop(k, { color: tone(A, 0.93), locks: 10, per: 2, rows: 5, tip: 0.3, amp: 0.01, hem: line(0.16, -0.05, -0.17), up: 0.03 });
      // Rows of thick tufts, the upper over the lower, all standing off at the tip.
      const tuft = (a, t, L, r, s = 0) => lock(k, [onHead(a, max(0.02, t - 0.3), 0.0), onHead(a, t, 0.05), onHead(a + s * 0.5, t + 0.16, 0.06 + L * 0.45), onHead(a + s, t + 0.24, 0.05 + L)], r, A, { along: 5, seg: 7, shape: q => (0.72 + 0.28 * smooth(q * 3)) * (1 - 0.92 * smooth((q - 0.3) / 0.75)) });
      for (const [n, t, L, r, off] of [[5, 0.32, 0.2, 0.1, 0.3], [8, 0.78, 0.17, 0.105, 0], [10, 1.24, 0.14, 0.1, 0.5], [9, 1.64, 0.1, 0.088, 0]]) for (let i = 0; i < n; i++) {
        const a = (i + off) / n * TAU, d = away(a); if (d < 0.9 && t > 0.7 || d < 1.35 && t > 1.5) continue; tuft(a, t, L * lerp(0.85, 1.15, rnd()), r, (rnd() - 0.5) * 0.3);
      }
      for (const [a, y, s] of [[-0.74, 0.12, -0.12], [-0.42, 0.1, 0.12], [-0.08, 0.115, 0.14], [0.28, 0.1, -0.14], [0.64, 0.11, 0.12]]) lock(k, [onHead(a * 0.7, 0.42, 0.02), onHead(a, ang(0.23), 0.06), onHead(a + s * 0.5, ang(0.155), 0.062), onHead(a + s, ang(y), 0.055)], 0.088, A, { tip: 0.1, along: 6, seg: 7 });
    };
    M.wig_curly = k => {
      const A = 0xb8683f; mop(k, { color: tone(A, 0.92), locks: 10, per: 2, rows: 5, amp: 0, hem: line(0.17, -0.06, -0.19), up: 0.034 });
      // Plump commas lying close, row over row, each turned in at its end.
      const curl = (a, t, s, r = 0.098) => { const w = s / max(0.55, sin(t)); return lock(k, [onHead(a, max(0.03, t - 0.24), 0.0), onHead(a - w * 0.04, t - 0.08, 0.042), onHead(a + w * 0.05, t + 0.07, 0.046), onHead(a + w * 0.2, t + 0.09, 0.05), onHead(a + w * 0.27, t - 0.02, 0.066)], r, A, { along: 5, seg: 6, shape: q => (0.62 + 0.38 * smooth(q * 3.5)) * (1 - 0.68 * smooth((q - 0.42) / 0.58)) }); };
      for (const [n, t, off] of [[4, 0.3, 0.1], [8, 0.7, 0.4], [10, 1.08, 0.1], [10, 1.46, 0.6]]) for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU, d = away(a); if (d < 1.0 && t > 1 || d < 1.35 && t > 1.4) continue; curl(a, t, i % 2 ? 1 : -1); }
      for (const [a, s] of [[-0.72, -1], [-0.36, 1], [0.02, -1], [0.38, 1], [0.74, 1]]) curl(a, ang(0.2), s * 0.9, 0.086);
      for (const a of [-1.15, -0.7, -0.24, 0.24, 0.7, 1.15]) curl(PI + a, 1.86, a > 0 ? 1 : -1, 0.09);
    };
    M.wig_pony = k => {
      const A = 0xe6b25e, P = [0, 0.335, 0.3];
      mop(k, { color: A, locks: 15, per: 3, rows: 8, tip: 0.76, jag: 0, amp: 0.011, rnd: 0.25, hem: line(0.17, 0.0, -0.18, 0.85, 1.2), up: w => 0.026 + 0.026 * smooth(w * 1.4) });
      // Everything runs to one tie; what hangs from it swings out and down.
      k.group(...P, { rx: 0.86 }, g => { band(g, 0.066, 0.03, 0xf2857a); });
      for (const [x, z, r] of [[-0.045, 0.01, 0.075], [0.05, 0.0, 0.078], [0, 0.055, 0.075]]) lock(k, [[P[0] + x * 0.4, P[1], P[2]], [x, P[1] + 0.09, P[2] + 0.13 + z], [x * 1.6, P[1] - 0.02, P[2] + 0.235 + z], [x * 1.7, P[1] - 0.24, P[2] + 0.245 + z], [x * 0.7, P[1] - 0.47, P[2] + 0.2 + z * 0.6]], r, A, { along: 13, seg: 8, shape: t => (0.62 + 0.38 * smooth(t * 3)) * (1 - 0.88 * smooth((t - 0.55) / 0.45)) });
      for (const s of [-1, 1]) lock(k, [onHead(s * 0.72, ang(0.24), 0.02), onHead(s * 0.98, ang(0.1), 0.04), onHead(s * 1.12, ang(-0.08), 0.034), onHead(s * 1.06, ang(-0.15), 0.05)], 0.03, A, { tip: 0.2, along: 7, seg: 6 });
    };
    M.wig_bun = k => {
      const A = 0x9a6a48; mop(k, { color: A, locks: 16, per: 3, rows: 8, tip: 0.1, jag: 0, amp: 0.011, rnd: 0.25, hem: line(0.17, 0.0, -0.19, 0.85, 1.2), up: w => 0.026 + 0.02 * smooth(w * 1.4) });
      k.group(0, TOP + 0.05, 0.035, { rx: 0.1 }, g => { band(g, 0.105, 0.03, 0xa4d8c4); g.group(0, 0.1, 0, {}, q => bun(q, 0.172, A, { tall: 0.84 })); });
      // The hairs that never stay up.
      const wisp = (pts, r = 0.017) => lock(k, pts, r, A, { tip: 0.2, along: 6, seg: 5 });
      for (const s of [-1, 1]) { wisp([onHead(s * 0.8, ang(0.2), 0.02), onHead(s * 1.03, ang(0.06), 0.045), onHead(s * 1.1, ang(-0.1), 0.04), onHead(s * 1.02, ang(-0.16), 0.055)], 0.024); if (!picture) wisp([onHead(PI + s * 0.34, ang(-0.15), 0.02), onHead(PI + s * 0.42, ang(-0.23), 0.035), onHead(PI + s * 0.3, ang(-0.28), 0.06)], 0.02); }
    };
    M.wig_braids = k => {
      const A = 0xec8b4c, T = 0x6fb7a6;
      mop(k, { color: A, locks: 14, per: 3, rows: 9, tip: 0.12, part: 1.5, jag: 0.02, amp: 0.013, hem: line(0.125, -0.13, -0.2, 0.8, 1.05), up: w => 0.034 + 0.02 * sin(PI * w) });
      for (const s of [-1, 1]) {
        const p = [[s * 0.39, -0.1, 0.13], [s * 0.455, -0.21, 0.16], [s * 0.465, -0.34, 0.17], [s * 0.445, -0.46, 0.16]]; plait(k, p, 0.088, 8, A, { side: [0.55, 0, -s * 0.8] });
        k.group(s * 0.442, -0.475, 0.16, {}, g => band(g, 0.034, 0.021, T)); lock(k, [[s * 0.442, -0.47, 0.16], [s * 0.445, -0.53, 0.162], [s * 0.455, -0.585, 0.165]], 0.052, A, { along: 5, shape: t => 0.6 + 0.55 * sin(PI * min(1, t * 1.1)) ** 0.8 - 0.4 * t });
      }
    };
    M.wig_buns = k => {
      const A = 0x5b6389; mop(k, { color: A, locks: 14, per: 3, rows: 9, tip: 0.05, part: 1.5, jag: 0.03, amp: 0.013, hem: line(0.112, -0.04, -0.19, 0.82, 1.05), up: w => 0.034 + 0.02 * sin(PI * w) });
      for (const s of [-1, 1]) k.group(s * 0.265, 0.315, 0.03, { rz: -s * 0.66 }, g => { band(g, 0.098, 0.027, 0xf07f76); g.group(0, 0.085, 0, { ry: s }, q => bun(q, 0.15, A, { tall: 0.86, seg: 25 })); });
    };
    M.wig_perm = k => {
      const A = 0x7a5140; mop(k, { color: tone(A, 0.88), locks: 10, per: 2, rows: 5, amp: 0, hem: line(0.17, -0.1, -0.2), up: 0.05 });
      const puff = (a, t, r, up) => k.ball(...onHead(a, t, up), r, r * 0.95, r, A, { seg: 8 });
      // A row along the hairline first, then the rest like the seeds of a sunflower.
      for (let i = 0; i < 11; i++) { const a = lerp(-1.27, 1.27, i / 10); puff(a, ang(lerp(0.2, -0.09, ease(abs(a), 0.62, 1.27))), 0.064, 0.052); }
      seeds(70, (a, q, i) => { const t = 0.08 + 2.0 * sqrt(q); if (R.ry * cos(t) > line(0.232, -0.1, -0.21, 0.8, 1.3)(a)) puff(a, t, 0.082 + 0.012 * sin(i * 5), 0.074 + 0.016 * sin(i * 3.1)); });
    };
    M.wig_wave = k => {
      const A = 0xcfa27c; mop(k, { color: A, locks: 13, per: 3, rows: 9, tip: 0.1, lean: 0.1, part: 1.2, jag: 0.02, amp: 0.014, hem: line(0.16, -0.12, -0.16, 0.6, 1.0), up: w => 0.04 + 0.026 * sin(PI * w) });
      // Long locks down the back, each waving a little later than the one before.
      const n = 9; for (let i = 0; i < n; i++) {
        const f = lerp(-1, 1, i / (n - 1)), a = PI + f * 1.72, inner = i % 2, L = lerp(0.62, 0.5, f * f) - inner * 0.03, at = (q, up) => { const y = lerp(0.06, -L + 0.06, q), w = 0.032 * sin(q * 9.5 + abs(f) * 2) * smooth(q * 3); const d = lerp(1, 0.94, q); return [sin(a + w * 1.4 * sign(f || 1)) * (R.rx + up + w) * d, y, -cos(a + w * 1.4 * sign(f || 1)) * (R.rz + up + w) * d]; };
        lock(k, [0, 0.16, 0.32, 0.48, 0.64, 0.8, 0.92, 1].map(q => at(q, (inner ? 0.002 : 0.022) - 0.05 * (1 - smooth(q * 3.4)))), 0.086, A, { along: 13, seg: 7, shape: t => (0.5 + 0.5 * smooth(t * 3.4)) * (1 - 0.8 * smooth((t - 0.62) / 0.38)) });
      }
    };
    M.wig_silver = k => {
      const A = 0xecdfd8, D = 0xd2bfb8; mop(k, { color: D, locks: 10, per: 2, rows: 5, amp: 0, hem: line(0.18, -0.07, -0.2), up: 0.04 });
      // Fresh out of the curlers: row upon row of small rolls, laid like bricks.
      const roller = (a, t, tilt, r = 1) => k.sit(a, t, 0.042, tilt, g => g.ball(0, 0, 0, 0.116 * r, 0.068 * r, 0.074 * r, A, { seg: 9 }));
      [-0.96, -0.58, -0.2, 0.2, 0.58, 0.96].forEach((a, i) => roller(a, ang(lerp(0.205, 0.1, ease(abs(a), 0.6, 1.1))), i % 2 ? 0.3 : -0.3, 0.98));
      [[0.02, 1, 0], [0.35, 4, 0], [0.66, 7, 0], [0.98, 8, 0.86], [1.3, 9, 1.16], [1.6, 8, 1.3], [1.88, 7, 1.48]].forEach(([t, n, from], j) => { for (let i = 0; i < n; i++) roller(from ? lerp(from, TAU - from, (i + 0.5) / n) : (i + 0.5) / n * TAU, t, j % 2 ? 0.34 : -0.34); });
    };
    M.wig_daenggi = k => {
      const A = 0x5a4741, S = 0xdc4a45, G = 0xffd27a;
      mop(k, { color: A, locks: 16, per: 3, rows: 9, tip: 0.0, part: 1.7, jag: 0, amp: 0.009, rnd: 0.2, hem: line(0.175, -0.02, -0.235, 0.6, 1.25), up: w => 0.026 + 0.012 * sin(PI * w) });
      const p = [[0, -0.11, 0.385], [0, -0.22, 0.42], [0, -0.36, 0.425], [0, -0.505, 0.405]]; plait(k, p, 0.108, 9, A, { end: 0.7 });
      // The ribbon: tied round the end, its two halves hanging side by side.
      k.group(0, -0.492, 0.41, {}, g => { g.ball(0, 0, 0, 0.066, 0.036, 0.06, S, { seg: 12 }); g.ball(0, 0.0, 0.05, 0.03, 0.028, 0.022, tone(S, 0.88), { seg: 8 }); });
      for (const s of [-1, 1]) { const q = [[s * 0.012, -0.495, 0.435], [s * 0.034, -0.565, 0.437], [s * 0.05, -0.655, 0.427]]; k.strap(q, t => 0.07 + 0.03 * t, 0.022, s < 0 ? S : tone(S, 0.92), { along: 7, notch: 0.05, out: () => [0, 0, 1] }); k.ball(s * 0.041, -0.607, 0.446, 0.016, 0.016, 0.006, G, { seg: 8 }); }
    };
    M.wig_sangtu = k => {
      const A = 0x6b554c, N = 0x453833;
      mop(k, { color: A, locks: 18, per: 2, rows: 8, tip: 0.0, jag: 0, amp: 0.009, rnd: 0.2, hem: line(0.15, -0.02, -0.18, 0.85, 1.25), up: w => 0.024 + 0.014 * smooth(w * 1.4) });
      // The headband of fine net, a ring on either side for its string.
      const mid = a => ang(lerp(0.2, 0.06, ease(away(a), 0.6, 1.8))); k.strap(ngon(16, a => onHead(a, mid(a), 0.036)), 0.088, 0.02, N, { closed: true, along: 40, out: (x, y, z) => [x / R.rx ** 2, y / R.ry ** 2, z / R.rz ** 2] });
      for (const s of [-1, 1]) k.sit(s * 1.42, mid(1.42), 0.048, 0, g => band(g, 0.02, 0.0095, 0xf3b84e));
      // The topknot, tied at its foot, and the pin that keeps it.
      k.group(0, TOP + 0.02, 0.01, { rx: 0.05 }, g => {
        band(g, 0.062, 0.022, N); g.group(0, 0.095, 0, {}, q => bun(q, 0.098, A, { tall: 1.12, seg: 20 }));
        g.rod([[0.01, 0.16, -0.03], [0.03, 0.212, -0.062]], 0.0135, 0xf3b84e, { along: 2, seg: 7 }); g.ball(0.032, 0.22, -0.066, 0.026, 0.024, 0.026, 0xf3b84e, { seg: 10 });
      });
    };
    M.wig_mohawk = k => {
      const C7 = [0xf58a8a, 0xf9ab72, 0xfbd46d, 0xa8d684, 0x7fcfc4, 0x82b4ec, 0xa99be6, 0xd896d8, 0xf58fb4], n = C7.length;
      k.hood(a => ang(line(0.18, 0.0, -0.18, 0.85, 1.2)(a)), 0.014, 0x8a6b5e, { seg: 30, rows: 7 });
      C7.forEach((c, i) => {
        // Each a thick flame standing on the middle line of the head, seen from the side.
        const q = i / (n - 1), L = 0.15 + 0.16 * sin(PI * min(1, q * 0.95 + 0.12)), at = (b, up) => [0, (R.ry + up) * cos(b), (R.rz + up) * sin(b)], b = lerp(-0.86, 1.98, q);
        const p = at(b, -0.05); k.group(...p, { rx: b + 0.16 }, g => g.group(0, 0, 0, { ry: PI / 2 }, h => h.puff(ngon(20, e => [-0.128 * sin(e) * (1 - 0.3 * cos(e)), (L + 0.08) * (0.5 + 0.5 * cos(e))]), 0.2, c, { cy: (L + 0.08) * 0.42, rows: 6 })));
      });
    };
    M.wig_cloud = k => {
      const P = 0xffc0d3, S = 0xb4dcf8; mop(k, { color: P, locks: 10, per: 2, rows: 5, amp: 0, hem: line(0.18, -0.1, -0.2), up: 0.05 });
      const puff = (a, t, r, up, c) => k.ball(...onHead(a, t, up), r, r * 0.94, r, c, { seg: 12 });
      [-1.16, -0.8, -0.4, 0, 0.4, 0.8, 1.16].forEach((a, i) => puff(a, ang(lerp(0.25, 0.04, ease(abs(a), 0.5, 1.16))), 0.108, 0.06, i % 2 ? S : P));
      seeds(26, (a, q, i) => { const t = 0.05 + 1.98 * sqrt(q); if (R.ry * cos(t) > line(0.27, -0.12, -0.24, 0.85, 1.35)(a)) puff(a, t, 0.158 + 0.018 * sin(i * 4), 0.09, i % 2 ? P : S); });
    };
  }
})(window.Hall);
