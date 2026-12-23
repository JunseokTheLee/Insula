// Hall.cat — the hall's cat (2026-12-24): curled up quietly on its cushion in a
// corner; now and then it wakes, yawns, stretches, strolls round the room with
// a rest or two on the way, and curls up again. Needs hall-core.js.
//
// Hall.cat.create({ THREE, seed, home, walk, route }) -> cat
//   seed   a number; decides the coat, the cushion and the days this cat has
//   home   { x, z, yaw } its corner (world.catHome): the cushion lies here, and
//          the sleeping face looks along yaw
//   walk   [{ x, z }, …] free floor points for its strolls (world.catWalk)
//   route  (ax, az, bx, bz) => [{ x, z }, …] the way round furniture (world.route)
//   cat.root         THREE.Group, in world space (the cat moves it itself), face toward -z
//   cat.update(dt, now)   now = Date.now(). WHERE THE CAT IS DEPENDS ONLY ON `seed` AND `now`,
//                    so everybody in the room sees the same cat in the same place without a
//                    single network message. dt is not used: nothing is carried from one
//                    frame to the next, so a slow phone, a hidden tab and somebody who has
//                    just come in all show the same moment.
//   cat.state        'sleep' | 'stretch' (waking, yawning, stretching) | 'walk' | 'sit'
//   cat.dispose()
//
// HOW IT IS BUILT. One skinned mesh, modelled standing at the origin and tied
// to 29 bones. A pose (POSES) says where spine, head, feet and tail are; poses
// blend into each other, so the body never jumps. The clock is cut into slots
// of eight minutes with one stroll in each. A slot is planned when it begins
// (plan) and after that only looked up. Four draw calls: cat, cushion and
// their two shadows.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, smooth, heading, rng, hash } = H.util;
  const PI = Math.PI;

  H.cat = { create };

  // ---------- the cat's day ----------
  const SLOT = 480;                       // s; one stroll in each slot…
  const WAKE_AT = 50, WAKE_SPAN = 120;    // …beginning somewhere in these seconds of it: 6 to 10 minutes from stroll to stroll
  const STROLL_MAX = 150;                 // s from waking up to being curled up again, whatever the size of the room
  const SPEED = 0.50, RAMP = 0.55;        // m/s; seconds to get going and to stop
  const TURN = 1.9;                       // rad/s, turning on the spot
  const BREATH = 4;                       // s; a whole number of breaths fits into a slot

  // ---------- the body: measurements ----------
  const SPINE = 7, MID = 3, TAIL = 8;     // bones; the spine's middle one
  const CHEST = 5, HIP = 1;               // the spine bones the legs hang from
  const HEAD = 7, EARS = 8, EYES = 10, LIDS = 11, MOUTH = 12, LEGS = 13, PAWS = 17, TAILS = 21;
  const Y = 0.170, STEP = 0.040, SEG = 0.044;      // height of the spine; from bone to bone along it, and along the tail
  const ANKLE = 0.030, TAIL_R = 0.028;
  const NECK = [0, 0.108, -0.078];                 // the head's centre from the foremost spine bone
  const RUMP = [0, 0.046, 0.022];                  // the tail's root from the hindmost one
  const EAR = [0.086, 0.085, 0.006], EYE = [0.066, -0.014, -0.112], JAW = [0, -0.054, -0.118];     // from the head's centre
  // Front left, front right, hind left, hind right: the joint from its spine bone; the foot on the floor.
  const JOINT = [[-0.054, -0.040, -0.002], [0.054, -0.040, -0.002], [-0.058, -0.034, 0.012], [0.058, -0.034, 0.012]];
  const FOOT = [[-0.058, 0, -0.092], [0.058, 0, -0.092], [-0.064, 0, 0.098], [0.064, 0, 0.098]];
  const boneZ = i => (MID - i) * STEP;             // the spine, standing: hips behind, chest in front
  const BED_R = 0.322, BED_TOP = 0.056;            // the cushion

  // ---------- coats ----------
  // Each with the cushion it lies on. Nothing grey or black: the hall is bright and
  // warm. In this order the first main rooms have different cats, the very first the cheese one.
  const INK = 0x3f2c22;
  const COATS = [
    { kind: 'calico', fur: 0xfff0d8, mark: 0xf3a24f, mark2: 0x9c6845, light: 0xfff3e0, bed: 0xb5def0 },
    { kind: 'points', fur: 0xfcecd0, mark: 0xb9855a, light: 0xfff3e0, bed: 0xd9c8f5 },                     // siamese
    { kind: 'tabby', fur: 0xf6b469, mark: 0xe08c3f, light: 0xfff0d8, bed: 0xb9e4c2 },                      // cheese
    { kind: 'tabby', fur: 0xffe0b0, mark: 0xdf9c58, light: 0xfff5e4, bed: 0xffa48f },                      // cream
    { kind: 'socks', fur: 0xb5794c, mark: 0x9a613a, light: 0xfff0d8, bed: 0xffdc85 },                      // caramel, with white socks
  ];

  // ---------- modelling ----------
  // A unit sphere pulled into another shape by warp(x, y, z) -> [x, y, z], with
  // the normals of that shape.
  function soft(THREE, seg, rows, warp) {
    const g = new THREE.SphereGeometry(1, seg, rows), p = g.attributes.position, n = g.attributes.normal, e = 1e-3;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, z), o = warp(x, y, z);
      const ux = l > e ? z / l : 1, uz = l > e ? -x / l : 0;                                             // two directions along the sphere
      normalAt(n, i, o, warp(x + e * ux, y, z + e * uz), warp(x + e * y * uz, y + e * (z * ux - x * uz), z - e * y * ux));
      p.setXYZ(i, o[0], o[1], o[2]);
    }
    return g;
  }
  function normalAt(n, i, o, a, b) {
    const ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, m = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / m, y / m, z / m);
  }
  // A sphere drawn out into a rod with round ends: how much wider it is at t (-1..1).
  function rod(t, k) { let s = 0, q = 1; for (let i = 0; i < k; i++) { s += q; q *= t * t; } return Math.sqrt(s); }
  const between = (v, a, b) => smooth((v - a) / (b - a));
  function mix(a, b, t) {
    if (t <= 0) return a; if (t >= 1) return b;
    const f = s => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
    return (f(16) << 16) | (f(8) << 8) | f(0);
  }

  // The one material of all cats, kept when the room changes: thrown away with the
  // last cat, its shader would have to be compiled again for the next. It is not
  // H.matt, which would change its program at every draw between skinned meshes
  // and plain ones.
  // It answers the light as the doll does: its own colour in the sun, caramel
  // instead of grey in the shade, and a faint down along its outline.
  let coated = null;
  function fluff(THREE) {
    if (coated) return coated;
    coated = new THREE.MeshLambertMaterial({ vertexColors: true }); coated.userData.shared = true;
    coated.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        { vec3 lit = outgoingLight / max(diffuseColor.rgb, vec3(1e-3));
          outgoingLight = diffuseColor.rgb * mix(vec3(0.80, 0.62, 0.47), vec3(1.03, 1.01, 0.97), smoothstep(0.36, 1.12, dot(lit, vec3(0.34, 0.48, 0.18))));
          outgoingLight += pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * vec3(0.10, 0.075, 0.055); }
        #include <opaque_fragment>`);
    };
    return coated;
  }

  function model(THREE, coat) {
    const { kind, fur, mark, mark2, light } = coat, tabby = kind === 'tabby', stripes = z => between(Math.sin(z * 98), 0.05, 0.5);
    const s = H.sculpt(THREE), parts = []; let count = 0;
    // One part, in its place on the standing cat. look: a colour, or paint(x, y, z).
    // skin: a bone, or (x, y, z) => [bone, the next one, the next one's share].
    function put(geo, look, x, y, z, skin, o = {}) {
      const n = geo.attributes.position.count; parts.push([count, count += n, skin]);
      const paint = typeof look === 'function'; s.add(geo, paint ? null : look, x, y, z, paint ? { ...o, paint: look } : o);
    }
    const ball = (rx, ry, rz, seg = 12) => soft(THREE, seg, Math.round(seg * 0.7), (x, y, z) => [x * rx, y * ry, z * rz]);
    const along = (v, n) => { v = clamp(v, 0, n - 1.0001); const i = Math.floor(v); return [i, smooth(v - i)]; };

    // ---- trunk: its poles are the chest and the rump ----
    const LEN = 0.178, RX = 0.112, RY = 0.100;
    put(soft(THREE, 36, 42, (x, y, z) => {
      const k = Math.pow(1 + y * y, 0.42) * (1 - 0.10 * between(y, -0.2, 0.9) + 0.03 * between(-y, 0, 0.6));
      return [x * RX * k, z * RY * k * (z < 0 ? 1.05 : 1), -y * LEN];
    }), (x, y, z) => {
      const up = y / RY, front = -z / LEN; let c = fur;
      if (tabby) {
        // None at the very end: under the tail it would shrink to a spot.
        c = mix(c, mark, stripes(z + Math.abs(x) * 0.09 + (x > 0 ? 0.017 : 0)) * between(up, -0.25, 0.15) * between(-z, -0.170, -0.160));
        c = mix(c, mark, between(-Math.abs(x), -0.020, -0.012) * between(up, 0.5, 0.8));
      } else if (kind === 'calico') {
        c = mix(c, mark, between(-Math.hypot(z - 0.080, x + 0.055, (y - 0.050) * 1.1), -0.090, -0.070));
        c = mix(c, mark2, between(-Math.hypot(z + 0.035, (x - 0.075) * 1.1, (y - 0.050) * 1.1), -0.078, -0.058));
      } else if (kind === 'points') c = mix(c, mark, 0.35 * between(-front, 0.4, 1));
      return mix(c, light, Math.max(between(-up, 0.35, 0.62), between(front, 0.55, 0.8) * between(-up, -0.6, 0)));       // belly and bib
    }, 0, Y, 0, (x, y, z) => { const [i, k] = along(MID - z / STEP, SPINE); return [i, i + 1, k]; });

    // ---- legs, paws, haunches ----
    const sock = kind === 'points' ? mark : light;
    JOINT.forEach((j, i) => {
      const hind = i > 1, z = boneZ(hind ? HIP : CHEST) + j[2], top = Y + j[1], len = top - ANKLE, r = hind ? 0.050 : 0.040;
      put(soft(THREE, 12, 12, (px, py, pz) => { const k = rod(py, 4) * lerp(0.76, 1, (py + 1) / 2); return [px * r * k, py * len * 0.58, pz * r * k * (hind ? 1.15 : 1)]; }),
        (px, py) => (kind === 'calico' ? light : mix(fur, sock, between(-py, 0, 0.026))), j[0], ANKLE + len / 2, z,
        (px, py) => [LEGS + i, PAWS + i, between(ANKLE - py, -0.03, 0)]);
      put(ball(0.041, 0.031, 0.052, 14), sock, j[0], ANKLE, z - 0.012, PAWS + i);
      if (hind) put(ball(0.044, 0.062, 0.062, 14), kind === 'calico' && i === 3 ? light : fur, j[0] * 1.14, Y - 0.036, z, HIP);
    });

    // ---- tail ----
    const tz = boneZ(0) + RUMP[2], half = SEG * TAIL / 2;
    put(soft(THREE, 12, 34, (x, y, z) => { const k = 0.029 * rod(y, 12) * lerp(1.08, 0.94, (1 - y) / 2); return [x * k, z * k, -y * half]; }), (x, y, z) => {
      const t = (z + half) / (2 * half);
      if (kind === 'points') return mix(fur, mark, between(t, 0.1, 0.5));
      if (kind === 'calico') return mix(mark2, light, between(t, 0.72, 0.80));
      if (kind === 'socks') return mix(fur, light, between(t, 0.80, 0.86));
      return mix(mix(fur, mark, stripes(z)), mark, between(t, 0.85, 0.90));
    }, 0, Y + RUMP[1], tz + half, (x, y, z) => { const [i, k] = along((z - tz) / SEG - 0.5, TAIL); return [TAILS + i, TAILS + i + 1, k]; });

    // ---- head: its poles are the nose and the back, so the face has the finest net ----
    const hx = 0, hy = Y + NECK[1], hz = boneZ(SPINE - 1) + NECK[2], R = [0.150, 0.124, 0.124];
    const skull = (x, y, z) => {
      const cheeks = Math.exp(-(((z + 0.38) / 0.42) ** 2));
      return [x * R[0] * (1 + 0.07 * cheeks - 0.05 * between(z, 0.2, 1)), z * R[1] * (z > 0 ? 0.96 : 1), -y * R[2] * (y > 0 ? 0.95 : 1)];
    };
    put(soft(THREE, 52, 30, skull), (x, y, z) => {
      let c = fur; const face = between(-z, 0, 0.05);
      if (kind === 'points') return mix(c, mark, 0.75 * between(-Math.hypot(x, (y + 0.03) * 1.25), -0.085, -0.040) * face);
      if (kind === 'calico') { c = mix(c, mark, between(x, 0.026, 0.046) * between(y, -0.024, 0.010)); c = mix(c, mark2, between(-x, 0.032, 0.052) * between(y, -0.014, 0.020)); }
      let m = 0.052 - Math.hypot(x * 0.72, (y + 0.062) * 1.05);                                            // the muzzle…
      if (kind === 'socks') m = Math.max(m, 0.021 - Math.abs(x) - 0.24 * Math.max(0, y + 0.01));           // …and a blaze up the forehead
      return mix(c, light, between(m, 0, 0.011) * face);
    }, hx, hy, hz, HEAD);
    // Something standing out from the face at (x, y), leaning as the skin leans there.
    function onFace(geo, color, x, y, out, bone = HEAD) {
      const a = x / R[0], b = y / R[1], q = Math.sqrt(Math.max(0, 1 - a * a - b * b));
      put(geo, color, hx + x, hy + y, hz + skull(a, q, b)[2] - out, bone, { rx: Math.atan2(b / R[1], Math.hypot(a / R[0], q / R[2])), ry: -Math.atan2(a / R[0], q / R[2]) });
    }
    // A flat mark that hugs the head: an ellipse w by h round the point (x, y) of
    // the face, or of the back of the head; all in shares of the head's size.
    function onSkin(color, x, y, w, h, turn = 0, back = false) {
      const q = Math.sqrt(Math.max(1e-4, 1 - x * x - y * y)) * (back ? -1 : 1), l = Math.hypot(x, q), c = Math.cos(turn), n = Math.sin(turn);
      const t1 = [q / l, -x / l, 0], t2 = [-x * y / l, -q * y / l, l];                                    // along the skin: sideways and up
      const at = (u, v) => {
        const a = u * c - v * n, b = u * n + v * c, p = [x + t1[0] * a + t2[0] * b, q + t1[1] * a + t2[1] * b, y + t2[2] * b], m = Math.hypot(...p);
        return skull(p[0] / m, p[1] / m, p[2] / m).map(k => k * 1.010);
      };
      const g = new THREE.CircleGeometry(1, 20), p = g.attributes.position, e = 1e-3; g.index.array.reverse();
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) * w, v = p.getY(i) * h, o = at(u, v); normalAt(g.attributes.normal, i, o, at(u, v + e), at(u + e, v)); p.setXYZ(i, ...o); }
      put(g, color, hx, hy, hz, HEAD);
    }
    const line = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 12, r, 6);
    if (tabby) for (const k of [-1, 0, 1]) { onSkin(mark, k * 0.21, k ? 0.62 : 0.66, 0.050, k ? 0.17 : 0.22, k * 0.10); onSkin(mark, k * 0.26, 0.70, 0.055, k ? 0.24 : 0.30, -k * 0.16, true); }

    [-1, 1].forEach((k, i) => {
      if (tabby) { onSkin(mark, k * 0.90, -0.06, 0.15, 0.045, k * 0.10); onSkin(mark, k * 0.88, -0.26, 0.13, 0.042, k * 0.30); }
      onSkin(mix(0xffa08c, fur, 0.12), k * 0.70, -0.37, 0.135, 0.085);                                     // a blush, like the doll's
      // ears
      const horn = (w, h, d, seg) => soft(THREE, seg, 10, (x, y, z) => { const q = 1 - 0.62 * Math.pow(clamp((y + 1) / 2, 0, 1), 1.25); return [x * w * q * 1.12, y * h, z * d * q]; });
      const ex = hx + k * EAR[0], ey = hy + EAR[1], ez = hz + EAR[2], lean = { rz: -k * 0.30, ry: -k * 0.22 };
      put(horn(0.046, 0.046, 0.024, 16), kind === 'calico' ? (k > 0 ? mark : mark2) : kind === 'points' ? mark : fur, ex + k * 0.008, ey + 0.026, ez, EARS + i, lean);
      put(horn(0.030, 0.033, 0.014, 12), 0xffb9a8, ex + k * 0.007, ey + 0.022, ez - 0.0145, EARS + i, lean);
      // open eyes and closed lids: only one of the two is ever there
      onFace(ball(0.0195, 0.0255, 0.010, 16), INK, k * EYE[0], EYE[1], -0.001, EYES);
      onFace(ball(0.0066, 0.0078, 0.004, 8), 0xffffff, k * EYE[0] - 0.006, EYE[1] + 0.010, 0.0085, EYES);
      onFace(ball(0.0032, 0.0036, 0.003, 8), 0xffffff, k * EYE[0] + 0.007, EYE[1] - 0.010, 0.0085, EYES);
      const lid = [], lip = [];
      for (let j = 0; j <= 8; j++) { const a = PI * (1.12 + 0.76 * j / 8), b = PI * (1.05 + 0.90 * j / 8); lid.push([0.0235 * Math.cos(a), 0.0165 * Math.sin(a) + 0.008, 0]); lip.push([k * 0.0105 + 0.0105 * Math.cos(b), 0.009 * Math.sin(b), 0]); }
      onFace(line(lid, 0.0036), INK, k * EYE[0], EYE[1] - 0.004, 0.0015, LIDS);
      // muzzle and lips
      onFace(ball(0.026, 0.020, 0.016, 14), kind === 'points' ? mix(light, mark, 0.35) : light, k * 0.020, -0.054, -0.004);
      onFace(line(lip, 0.0021), 0x8a5a48, 0, -0.0465, 0.0125);
    });
    onFace(ball(0.0115, 0.0080, 0.007), 0xf58f84, 0, -0.036, 0.008);                                      // nose
    onFace(ball(0.024, 0.029, 0.012, 14), 0x9c4a42, 0, -0.066, 0.008, MOUTH);                             // the yawn, and the tongue in it
    onFace(ball(0.015, 0.013, 0.008), 0xff9f98, 0, -0.080, 0.014, MOUTH);

    // ---- the bones ----
    const rest = [];                                       // where each of them is on the standing cat
    for (let i = 0; i < SPINE; i++) rest.push([0, Y, boneZ(i)]);
    rest.push([hx, hy, hz], ...[-1, 1].map(k => [hx + k * EAR[0], hy + EAR[1], hz + EAR[2]]), ...[EYE, EYE, JAW].map(p => [hx, hy + p[1], hz + p[2]]));
    for (const top of [true, false]) JOINT.forEach((j, i) => rest.push([j[0], top ? Y + j[1] : ANKLE, boneZ(i > 1 ? HIP : CHEST) + j[2]]));
    for (let i = 0; i < TAIL; i++) rest.push([0, Y + RUMP[1], tz + (i + 0.5) * SEG]);
    const geo = s.geometry(), p = geo.attributes.position, index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (const [from, to, skin] of parts) for (let i = from; i < to; i++) {
      const [a, b, k] = typeof skin === 'number' ? [skin, 0, 0] : skin(p.getX(i), p.getY(i), p.getZ(i));
      index[i * 4] = a; index[i * 4 + 1] = b; weight[i * 4] = 1 - k; weight[i * 4 + 1] = k;
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    const mesh = new THREE.SkinnedMesh(geo, fluff(THREE));
    const bones = rest.map(r => { const b = new THREE.Bone(); b.position.set(...r); b.updateMatrix(); b.matrixAutoUpdate = false; mesh.add(b); return b; });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 0.75);                         // whatever the pose
    return { mesh, bones };
  }

  // The cushion: a flower with eight plump petals, dented where the cat lies.
  function cushion(THREE, color) {
    const deep = [16, 8, 0].reduce((v, k) => v | Math.round(((color >> k) & 255) ** 2 / 255) << k, 0);      // the same colour twice over: a fuller one, not a brown one
    const dark = mix(color, deep, 0.75), s = H.sculpt(THREE);
    const petal = (x, z) => Math.pow(Math.abs(Math.sin(4 * Math.atan2(z, x))), 0.62), rim = r => between(r, 0.30, 0.85);
    const cloth = soft(THREE, 96, 18, (x, y, z) => {
      const r = Math.hypot(x, z), l = r > 2e-3 ? petal(x, z) * rim(r) : 0, k = (BED_R - 0.032 + 0.032 * l) * Math.sqrt(1 + y * y);
      return [x * k, 0.036 + y * (0.034 + 0.018 * l) - (y > 0 ? 0.012 * (1 - rim(r)) : 0), z * k];
    }), n = cloth.attributes.position.count;
    s.add(cloth, null, 0, 0, 0, { paint: (x, y, z) => {
      const r = Math.hypot(x, z) / BED_R; if (y < 0.012) return dark;
      return mix(mix(dark, color, clamp(0.25 + petal(x, z) * 0.95 + 1 - rim(r), 0, 1)), dark, 0.30 * between(-r, -0.60, -0.15));
    } });
    s.ring(0, 0.062, 0, 0.188, 0.0045, 0xfffaf0, { seg: 40, tube: 5 });                                     // a cream piping
    // The hall's light is warm and would turn mint, lilac and blue grey: the cloth gets the blue it swallows on top.
    const bed = s.mesh(), c = bed.geometry.attributes.color; for (let i = 0; i < n; i++) c.setXYZ(i, c.getX(i), c.getY(i) * 1.12, c.getZ(i) * 1.40);
    return bed;
  }

  // ---------- poses ----------
  // mx, y, mz      the middle of the spine; twist: its heading
  // pitch, arch    the spine's slope, nose up; how much steeper it is at the hips than at the chest
  // bend           the yaw from hips to chest, to the left
  // long, fat, tall, pear   the trunk's stretch and thickness; pear: more of it at the hips
  // hx hy hz, hyaw hpitch hroll   the head from the foremost spine bone, in that bone's heading
  // f              the four feet: x, y, z, and how far the toes point up
  // tyaw, tpitch   the tail's first direction, from straight back; tcy, tcp: its turn from bone to bone; tip: a hook at its end
  // ears           0 up, 1 flat back · eye 0 shut, 1 open · mouth 0 shut, 1 a yawn
  const POSES = {
    stand: { mx: 0, y: Y, mz: 0, twist: 0, pitch: 0.05, arch: 0, bend: 0, long: 1, fat: 1, tall: 1, pear: 0,
      hx: 0, hy: NECK[1], hz: NECK[2], hyaw: 0, hpitch: 0, hroll: 0, f: FOOT.flatMap(p => [...p, 0]),
      tyaw: 0, tpitch: 0.35, tcy: 0, tcp: 0.26, tip: -0.16, ears: 0, eye: 1, mouth: 0 },
    // Curled up, chin on its tail. Bent to the left; to the right is the mirror image.
    sleep: { mx: -0.030, y: 0.086, mz: 0.075, twist: -PI / 2, pitch: 0, arch: 0, bend: 3.4, long: 1.2, fat: 1.14, tall: 1, pear: 0,
      hx: -0.005, hy: 0.038, hz: -0.100, hyaw: 0, hpitch: -0.03, hroll: 0.26, f: [0, 0, -0.130, 0, 0.115, 0, -0.195, 0, -0.030, 0.020, -0.060, 0, 0, 0.020, -0.040, 0],
      tyaw: 0.25, tpitch: -0.95, tcy: -0.25, tcp: 0.16, tip: 0, ears: 0.12, eye: 0, mouth: 0 },
    sit: { mx: 0, y: 0.150, mz: 0.045, twist: 0, pitch: 1.0, arch: 0.7, bend: 0, long: 1, fat: 1, tall: 1, pear: 0.20,
      hx: 0, hy: 0.112, hz: -0.055, hyaw: 0, hpitch: 0, hroll: 0, f: [-0.036, 0, -0.080, 0, 0.036, 0, -0.080, 0, -0.098, 0, -0.035, 0, 0.098, 0, -0.035, 0],
      tyaw: 0.9, tpitch: -0.7, tcy: 0.32, tcp: 0.11, tip: 0, ears: 0, eye: 1, mouth: 0 },
    // Paws out in front, chest down, bottom up.
    stretch: { mx: 0, y: 0.140, mz: 0.020, twist: 0, pitch: -0.40, arch: -0.8, bend: 0, long: 1, fat: 0.97, tall: 0.95, pear: 0,
      hx: 0, hy: 0.100, hz: -0.085, hyaw: 0, hpitch: 0.30, hroll: 0, f: [-0.050, 0, -0.265, 0, 0.050, 0, -0.265, 0, -0.066, 0, 0.112, 0, 0.066, 0, 0.112, 0],
      tyaw: 0, tpitch: 0.70, tcy: 0, tcp: 0.10, tip: -0.05, ears: 0.55, eye: 0, mouth: 0 },
  };
  // Curled up still, but with the head raised.
  POSES.awake = { ...POSES.sleep, hy: 0.088, hz: -0.086, hpitch: 0.06, hroll: 0.05, ears: 0, eye: 1 };
  // Paws tucked in, dozing.
  POSES.loaf = { ...POSES.stand, y: 0.094, pitch: 0.10, arch: 0.25, fat: 1.12, tall: 0.98, pear: 0.06, hy: 0.104, hz: -0.074,
    f: [-0.040, 0, -0.118, 0, 0.040, 0, -0.118, 0, -0.088, 0, 0.060, 0, 0.088, 0, 0.060, 0], tyaw: 0.9, tpitch: -0.75, tcy: 0.30, tcp: 0.13, tip: 0 };
  // Sitting, with a front paw at its mouth.
  POSES.lick = { ...POSES.sit, hy: 0.092, hz: -0.066, hyaw: -0.14, hpitch: -0.26, hroll: 0.14, eye: 0, f: POSES.sit.f.map((v, i) => [0.020, 0.180, -0.190, 0.7][i - 4] ?? v) };
  const FIELDS = Object.keys(POSES.stand).filter(k => k !== 'f');
  const clone = p => ({ ...p, f: p.f.slice() });
  // Copied, not blended all the way: a rounding error must not travel from frame to frame.
  function become(out, to) { for (const n of FIELDS) out[n] = to[n]; for (let i = 0; i < 16; i++) out.f[i] = to.f[i]; }
  function blend(out, to, k, feet = k) {
    for (const n of FIELDS) out[n] += (to[n] - out[n]) * k;
    for (let i = 0; i < 16; i++) out.f[i] += (to.f[i] - out.f[i]) * feet;
  }
  // The feet go where `to` has them, one after the other and each lifted on the way; u: 0..1 for all four.
  function stepTo(out, to, u) {
    for (let i = 0; i < 4; i++) {
      const k = clamp(u * 2.2 - (i ^ 2) * 0.4, 0, 1), e = smooth(k);
      for (let j = i * 4; j < i * 4 + 4; j++) out.f[j] += (to.f[j] - out.f[j]) * e;
      out.f[i * 4 + 1] += 0.022 * Math.sin(PI * k);
    }
  }
  function mirror(p) {
    const m = clone(p);
    for (const n of ['mx', 'twist', 'bend', 'hx', 'hyaw', 'hroll', 'tyaw', 'tcy']) m[n] = -p[n];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m.f[(i ^ 1) * 4 + j] = p.f[i * 4 + j] * (j ? 1 : -1);
    return m;
  }
  const CURLED = { 1: POSES.sleep, '-1': mirror(POSES.sleep) }, ROUSED = { 1: POSES.awake, '-1': mirror(POSES.awake) };

  // ---------- paths ----------
  const far = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) > d;
  // The way along `points`: corners rounded off, then cut into equal steps, so
  // that finding the cat's place for any moment is one look into an array.
  function trace(points) {
    const p = points.filter((a, i) => !i || far(a, points[i - 1], 0.02));
    if (p.length < 2) return null;
    const line = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z), ka = Math.min(0.42, la / 2) / la, kc = Math.min(0.42, lc / 2) / lc;
      const ax = lerp(b.x, a.x, ka), az = lerp(b.z, a.z, ka), cx = lerp(b.x, c.x, kc), cz = lerp(b.z, c.z, kc);
      for (let j = 0; j <= 10; j++) { const t = j / 10, u = 1 - t; line.push({ x: u * u * ax + 2 * u * t * b.x + t * t * cx, z: u * u * az + 2 * u * t * b.z + t * t * cz }); }
    }
    line.push(p[p.length - 1]);
    let len = 0; const at = line.map((q, i) => (len += i ? Math.hypot(q.x - line[i - 1].x, q.z - line[i - 1].z) : 0));
    const n = Math.max(2, Math.ceil(len / 0.05)), step = len / n, x = new Float32Array(n + 1), z = new Float32Array(n + 1), yaw = new Float32Array(n + 1);
    for (let i = 0, j = 0; i <= n; i++) {
      const s = Math.min(len, i * step); while (j < line.length - 2 && at[j + 1] < s) j++;
      const k = at[j + 1] > at[j] ? clamp((s - at[j]) / (at[j + 1] - at[j]), 0, 1) : 0; x[i] = lerp(line[j].x, line[j + 1].x, k); z[i] = lerp(line[j].z, line[j + 1].z, k);
    }
    // Headings run on without a jump at half a turn, and are smoothed a little.
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), h = heading(x[a], z[a], x[b], z[b]); yaw[i] = i ? yaw[i - 1] + turnTo(h, yaw[i - 1]) : h; }
    for (let k = 0; k < 3; k++) for (let i = 1, before = yaw[0]; i < n; i++) { const v = yaw[i]; yaw[i] = (before + v + yaw[i + 1]) / 3; before = v; }
    return { len, step, n, x, z, yaw, end: p[p.length - 1] };
  }
  function along(path, a, s) { const k = clamp(s / path.step, 0, path.n), i = Math.min(path.n - 1, Math.floor(k)); return a[i] + (a[i + 1] - a[i]) * (k - i); }
  // Setting off gently, walking, stopping gently.
  const pace = len => Math.min(SPEED, len / RAMP), timeFor = path => path.len / pace(path.len) + RAMP;

  function create({ THREE, seed = 1, home, walk = [], route }) {
    const coat = COATS[(seed >>> 0) % COATS.length], { mesh, bones } = model(THREE, coat);
    const root = new THREE.Group(), nest = new THREE.Group();             // nest: what stays at home when the cat goes
    nest.add(H.blob(THREE, 0.98, 0.98, 0.8), cushion(THREE, coat.bed)); root.add(H.blob(THREE, 0.44, 0.62, 0.8), mesh, nest);

    // ---------- a pose put into the bones ----------
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const spine = Array.from({ length: SPINE }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));
    // What comes on top of a pose, set anew for every frame.
    const more = { breath: 0, earL: 0, earR: 0, flick: 0, floor: 0 };
    function bone(i, x, y, z, pitch, yaw, roll, sx, sy, sz) { return bones[i].matrix.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(sx, sy, sz)); }
    function onHead(i, x, y, z, pitch, roll, sx, sy, sz) { bone(i, x, y, z, pitch, 0, roll, sx, sy, sz).premultiply(bones[HEAD].matrix); }
    function next(a, b, d) {
      const yaw = (a.yaw + b.yaw) / 2, pitch = (a.pitch + b.pitch) / 2, c = Math.cos(pitch) * d;
      b.x = a.x - Math.sin(yaw) * c; b.y = a.y + Math.sin(pitch) * d; b.z = a.z - Math.cos(yaw) * c;
    }
    function apply(p) {
      for (let i = 0; i < SPINE; i++) { const k = (i - MID) / (SPINE - 1); spine[i].yaw = p.twist + p.bend * k; spine[i].pitch = p.pitch - p.arch * k; }
      const m = spine[MID]; m.x = p.mx; m.y = p.y; m.z = p.mz;
      for (let i = MID + 1; i < SPINE; i++) next(spine[i - 1], spine[i], STEP * p.long);
      for (let i = MID - 1; i >= 0; i--) next(spine[i + 1], spine[i], -STEP * p.long);
      for (let i = 0; i < SPINE; i++) {
        const b = spine[i], k = (1 + more.breath * Math.exp(-(((i - 2.6) / 1.9) ** 2))) * (1 - p.pear * (i - MID) / MID);
        bone(i, b.x, b.y, b.z, b.pitch, b.yaw, 0, p.fat * k, p.tall * k, p.long);
      }
      // the head and what sits on it
      const c = spine[SPINE - 1], sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      bone(HEAD, c.x + p.hx * cs + p.hz * sn, c.y + p.hy, c.z - p.hx * sn + p.hz * cs, p.hpitch, c.yaw + p.hyaw, p.hroll, 1, 1, 1);
      onHead(EARS, -EAR[0], EAR[1], EAR[2], p.ears * 0.9 + more.earL * 0.5, p.ears * 0.55 + more.earL, 1, 1, 1);
      onHead(EARS + 1, EAR[0], EAR[1], EAR[2], p.ears * 0.9 + more.earR * 0.5, -p.ears * 0.55 - more.earR, 1, 1, 1);
      const open = p.eye > 0.12, o = open ? 1 : 0, l = open ? 0 : 1;
      onHead(EYES, 0, EYE[1], EYE[2], 0, 0, o, o * p.eye, o); onHead(LIDS, 0, EYE[1], EYE[2], 0, 0, l, l, l); onHead(MOUTH, 0, JAW[1], JAW[2], 0, 0, p.mouth, p.mouth, p.mouth);
      // legs reach from their joint to wherever the foot is
      for (let i = 0; i < 4; i++) {
        const b = spine[i > 1 ? HIP : CHEST], j = JOINT[i], cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), z = j[1] * sp + j[2] * cp;
        const x0 = b.x + j[0] * cy + z * sy, y0 = b.y + j[1] * cp - j[2] * sp, z0 = b.z - j[0] * sy + z * cy, fx = p.f[i * 4], fy = p.f[i * 4 + 1] + ANKLE, fz = p.f[i * 4 + 2];
        const len = Math.max(1e-3, V.set(fx - x0, fy - y0, fz - z0).length());
        bones[LEGS + i].matrix.compose(P.set(x0, y0, z0), Q.setFromUnitVectors(DOWN, V.divideScalar(len)), S.set(1, len / (Y + j[1] - ANKLE), 1));
        bone(PAWS + i, fx, fy, fz, p.f[i * 4 + 3], b.yaw, 0, 1, 1, 1);
      }
      // the tail, bone after bone, never below the floor
      const h = spine[0], r = RUMP[1] * Math.sin(h.pitch) + RUMP[2] * Math.cos(h.pitch);
      let x = h.x + r * Math.sin(h.yaw), y = h.y + RUMP[1] * Math.cos(h.pitch) - RUMP[2] * Math.sin(h.pitch), z = h.z + r * Math.cos(h.yaw), yaw = h.yaw + p.tyaw, pitch = p.tpitch;
      for (let i = 0; i < TAIL; i++) {
        const flat = Math.cos(pitch) * SEG, dx = Math.sin(yaw) * flat, dz = Math.cos(yaw) * flat, y1 = Math.max(more.floor + TAIL_R, y + Math.sin(pitch) * SEG);
        bone(TAILS + i, x + dx / 2, (y + y1) / 2, z + dz / 2, -Math.atan2(y1 - y, flat), yaw, 0, 1, 1, 1);
        x += dx; y = y1; z += dz; yaw += p.tcy + (i > 2 ? more.flick : 0); pitch += p.tcp + (i > 3 ? p.tip * (i - 3) : 0);
      }
    }

    // ---------- the plan for a slot ----------
    // How it lies after the stroll of a slot: bent to which side, facing where.
    // The next slot begins with it, so it has a dice of its own.
    function lying(slot) { const r = rng(hash(`${seed}/${slot}`)); return { side: r() < 0.5 ? -1 : 1, yaw: home.yaw + (r() - 0.5) * 0.5 }; }
    // The floor in front of the cushion, on the side the room is. Ways begin and end
    // here: the cushion itself counts as furniture, and in a corner a route that
    // starts on it may be pushed against the wall and never get out.
    const mean = k => walk.reduce((sum, q) => sum + q[k], 0) / (walk.length || 1), px = mean('x') - home.x, pz = mean('z') - home.z, pl = Math.hypot(px, pz) || 1;
    const porch = { x: home.x + px / pl * 0.85, z: home.z + pz / pl * 0.85 };
    // From a to b round the furniture, or as near as the route gets.
    function way(a, b) {
      const from = a === home ? porch : a, to = b === home ? porch : b; let p = null;
      try { p = route ? route(from.x, from.z, to.x, to.z) : [to]; } catch (e) { console.error('hall cat route error:', e); }
      if (!p || !p.length) return null;
      const end = p[p.length - 1], between = p.filter(q => far(q, from, 0.3) && far(q, end, 0.3));
      return trace([a, from, ...between, end, b === home ? home : end]);
    }
    function plan(slot) {
      const r = rng(hash(`${seed}:${slot}`)), before = lying(slot - 1), after = lying(slot), steps = [];
      let t = WAKE_AT + r() * WAKE_SPAN, yaw = before.yaw, at = home;
      const start = t, add = (kind, dur, o) => { steps.push({ kind, from: t, dur, x: at.x, z: at.z, yaw, ...o }); t += dur; };
      function go(path) {
        const d = turnTo(path.yaw[0], yaw); if (Math.abs(d) > 0.002) { add('turn', 0.3 + Math.abs(d) / TURN, { by: d }); yaw += d; }
        const off = yaw - path.yaw[0];                                     // whole turns made so far
        add('walk', timeFor(path), { path, off }); at = path.end; yaw = path.yaw[path.n] + off;
      }
      add('wake', 3.8, { side: before.side }); add('rise', 1.4, { side: before.side }); add('stretch', 3.2);
      // Two to four rests at free points of the room, as far as time allows.
      const points = walk.slice(); for (let i = points.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [points[i], points[j]] = [points[j], points[i]]; }
      const want = 2 + Math.floor(r() * 3), ENDING = 7 + 2.2; let back = null, rests = 0;       // ending: round and round, and curling up
      for (const point of points.slice(0, 8)) {
        if (rests >= want) break;
        if (!far(point, at, 1.2)) continue;
        const what = r(), lasts = what < 0.45 ? 5.5 + r() * 3 : what < 0.75 ? 7.5 : 9;
        const looks = Array.from({ length: 9 }, (_, i) => (i ? [(r() - 0.5) * 1.9, r() * 0.42 - 0.08] : [0, 0]));
        const out = way(at, point), again = out && way(out.end, home); if (!again) continue;
        const TURNING = 0.3 + PI / TURN;
        if (t - start + TURNING + timeFor(out) + lasts + TURNING + timeFor(again) + ENDING > STROLL_MAX) continue;      // too far for this stroll
        go(out); back = again; rests++;
        add('sit', lasts, { does: what < 0.45 ? 'look' : what < 0.75 ? 'lick' : 'loaf', looks });
      }
      if (back) go(back);
      at = home;
      // Round and round toward the side it will be bent to, one and a half to two and a half times, until it faces the right way.
      let d = turnTo(after.yaw, yaw) * after.side; while (d < 3 * PI) d += TAU; d *= after.side;
      add('round', 0.5 + Math.abs(d) / 2.6, { by: d }); yaw += d;
      add('curl', 2.2, { side: after.side });
      return { slot, before, after, steps, start, end: t };
    }

    // ---------- one moment ----------
    const pose = clone(POSES.stand), spot = { x: home.x, z: home.z, yaw: home.yaw };
    let today = null, step = 0, twitch = { cell: -1, at: 0, what: 0 };
    const blink = abs => { const k = abs % 3.7; return k < 0.2 ? Math.abs(k / 0.1 - 1) : 1; };
    const hump = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));      // rises from a to b, falls from c to d

    // The feet of a cat that has come `dist` metres and turns `spin` radians in
    // each of them; ahead: 1 walking, 0 turning on the spot (then dist is what a
    // foot TURN_R from the middle has come). Each foot stands still on the floor
    // for 64 % of its round, `reach` in front of its place to `reach` behind it,
    // and they go in this order: hind left, front left, hind right, front right.
    const PHASE = [0.75, 0.25, 0, 0.5], STANDS = 0.64, REACH = 0.096, TURN_R = 0.12, TURN_REACH = 0.045;
    function stepping(dist, size, reach, ahead, spin) {
      const phase = dist * STANDS / (2 * reach), f = pose.f;
      for (let i = 0; i < 4; i++) {
        const p = (phase + PHASE[i]) % 1, k = p < STANDS ? 0 : (p - STANDS) / (1 - STANDS);
        const by = reach * size * (p < STANDS ? 1 - 2 * p / STANDS : -1 + 2 * smooth(k)), x = f[i * 4], z = f[i * 4 + 2];
        f[i * 4] += by * spin * z; f[i * 4 + 2] -= by * (ahead + spin * x);
        f[i * 4 + 1] += 0.034 * size * Math.sin(PI * k); f[i * 4 + 3] -= 0.55 * size * Math.sin(TAU * k);
      }
      const a = TAU * phase, sway = size * Math.sin(a), bob = size * Math.cos(2 * a);
      pose.y += 0.0035 * bob; pose.hy -= 0.0025 * bob; pose.twist += 0.045 * sway; pose.hyaw -= 0.045 * sway; pose.tyaw += 0.16 * size * Math.sin(a + 0.8);
    }
    function asleep(abs, side, depth) {
      const a = TAU * (abs % BREATH) / BREATH, s = Math.sin(a + 0.4 * Math.sin(a));
      more.breath = 0.045 * s * depth; pose.hy += 0.0035 * s * depth;
      // Every nine seconds an ear, the tail's tip, the head or nothing at all twitches.
      const cell = Math.floor(abs / 9); if (twitch.cell !== cell) { const r = rng(hash(`${seed}~${cell}`)); twitch = { cell, at: 1 + r() * 6, what: Math.floor(r() * 5) }; }
      const k = (abs - cell * 9 - twitch.at) / 1.1; if (k <= 0 || k >= 1) return;
      const once = Math.sin(k * PI) * depth, ear = Math.abs(once * Math.sin(k * 5 * PI)) * 0.42;
      if (twitch.what === 0) more.earL = ear; else if (twitch.what === 1) more.earR = ear;
      else if (twitch.what === 2) more.flick = -side * once * Math.sin(k * TAU) * 0.16;
      else if (twitch.what === 3) { pose.hroll += side * 0.06 * once; pose.hy += 0.006 * once; }
    }
    function yawn(k) { pose.mouth += k; pose.hpitch += 0.34 * k; pose.ears += 0.5 * k; pose.eye *= 1 - smooth(k * 1.6); pose.hy += 0.012 * k; }

    // The tail keeps to the floor while it swings round between the chin and the back.
    function trail(from, to, k) { pose.tpitch = lerp(from.tpitch, to.tpitch, k); pose.tcp = lerp(from.tcp, to.tcp, k); pose.tip = lerp(from.tip, to.tip, k); }

    // What each step of the plan looks like at t seconds into it: they put the
    // cat's place into `spot` and its body into `pose`, which begin as the place
    // where the step begins and a cat standing there. Every step ends where the
    // next one starts.
    const act = {
      sleep(s, t, abs) { become(pose, CURLED[s.side]); asleep(abs, s.side, 1); return 'sleep'; },
      wake(s, t, abs) {
        become(pose, CURLED[s.side]); blend(pose, ROUSED[s.side], smooth(t / 1.1)); asleep(abs, s.side, 1 - smooth(t / 1.2));
        pose.eye = 0.6 * smooth((t - 0.5) / 0.6) * blink(abs); yawn(hump(t, 1.4, 2.1, 2.7, 3.4)); return 'stretch';
      },
      rise(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u); blend(pose, ROUSED[s.side], 1 - k); trail(ROUSED[s.side], POSES.stand, smooth((u - 0.55) / 0.45));
        pose.eye = lerp(0.6, 1, k) * blink(abs); pose.y += 0.012 * Math.sin(PI * u); return 'stretch';
      },
      stretch(s, t, abs) {
        const u = Math.min(t / 1.0, (s.dur - t) / 0.9), k = smooth(u), shiver = Math.sin(t * 46) * k; pose.eye = blink(abs);
        blend(pose, POSES.stretch, k, 0); stepTo(pose, POSES.stretch, u);
        pose.y += 0.0012 * shiver; pose.f[0] += 0.0015 * shiver; more.flick = 0.05 * Math.sin(t * 5) * k; return 'stretch';
      },
      turn(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u), dir = Math.sign(s.by), on = Math.sin(PI * u);
        spot.yaw = s.yaw + s.by * k; pose.bend += dir * Math.min(0.9, Math.abs(s.by) * 0.6) * on; pose.hyaw += dir * 0.25 * on; pose.eye = blink(abs);
        stepping(Math.abs(s.by) * k * TURN_R, Math.min(1, Math.min(u, 1 - u) * 5), TURN_REACH, 0, dir / TURN_R); return 'walk';
      },
      walk(s, t, abs) {
        const p = s.path, v = pace(p.len), left = s.dur - t, size = clamp(Math.min(t, left) / RAMP * 1.3, 0, 1);
        const d = t < RAMP ? v * t * t / (2 * RAMP) : left < RAMP ? p.len - v * left * left / (2 * RAMP) : v * (t - RAMP / 2);
        const yaw = along(p, p.yaw, d), ahead = along(p, p.yaw, d + 0.11), behind = along(p, p.yaw, d - 0.11);
        spot.x = along(p, p.x, d); spot.z = along(p, p.z, d); spot.yaw = yaw + s.off;
        pose.bend += clamp(ahead - behind, -1, 1); pose.hyaw += clamp((along(p, p.yaw, d + 0.35) - yaw) * 0.45, -0.5, 0.5); pose.hy -= 0.008 * size; pose.eye = blink(abs);
        stepping(d, size, REACH, 1, clamp((ahead - behind) / 0.22, -4, 4)); return 'walk';
      },
      sit(s, t, abs) {
        const loaf = s.does === 'loaf', to = loaf ? POSES.loaf : POSES.sit, u = Math.min(t / 1.1, (s.dur - t) / 1.0), k = smooth(u);
        blend(pose, to, k, 0); stepTo(pose, to, u);
        const at = (t - 0.8) / 1.5, i = clamp(Math.floor(at), 0, 7), w = smooth((at - i) / 0.42), keen = loaf ? k * 0.35 : k;       // looking here and there
        pose.hyaw += lerp(s.looks[i][0], s.looks[i + 1][0], w) * keen; pose.hpitch += lerp(s.looks[i][1], s.looks[i + 1][1], w) * keen;
        pose.eye = blink(abs); more.breath = 0.02 * Math.sin(t * 2) * k; more.flick = 0.10 * Math.sin(t * 1.7) * k;
        if (loaf) pose.eye *= 1 - 0.95 * hump(t, 2.2, 3.4, s.dur - 1.8, s.dur - 1.0);
        if (s.does === 'lick') {
          const l = hump(t, 1.4, 2.1, s.dur - 1.9, s.dur - 1.2), lap = Math.sin((t - 1.4) * TAU * 1.35) * l;
          blend(pose, POSES.lick, l); pose.hpitch -= 0.11 * lap; pose.hy += 0.006 * lap; pose.f[5] += 0.010 * lap; pose.mouth = 0.34 * Math.max(0, -lap);
        }
        return 'sit';
      },
      // Round and round on the cushion, on a small circle.
      round(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), dir = Math.sign(s.by), k = (u < 0.12 ? u * u / 0.24 : u > 0.88 ? 0.88 - (1 - u) * (1 - u) / 0.24 : u - 0.06) / 0.88, on = smooth(Math.min(u, 1 - u) * 6);
        const yaw = s.yaw + s.by * k, off = 0.07 * on * dir; spot.yaw = yaw; spot.x += Math.cos(yaw) * off; spot.z -= Math.sin(yaw) * off;
        pose.bend += dir * 1.25 * on; pose.hyaw += dir * 0.35 * on; pose.hpitch -= 0.22 * on; pose.hy -= 0.02 * on; pose.y -= 0.014 * smooth((u - 0.5) * 2);
        pose.tpitch -= 0.2 * on; pose.tcy -= dir * 0.10 * on; pose.eye = blink(abs);
        stepping(Math.abs(s.by) * k * TURN_R, on, TURN_REACH, 0.07 / TURN_R, dir / TURN_R); return 'walk';
      },
      curl(s, t, abs) {
        const down = smooth((t - 1.0) / 1.1); pose.y -= 0.014 * (1 - smooth(t / 0.8));
        blend(pose, ROUSED[s.side], smooth(t / 1.4)); trail(POSES.stand, ROUSED[s.side], smooth(t / 0.6)); pose.eye = (1 - smooth((t - 0.7) / 0.9)) * blink(abs);
        blend(pose, CURLED[s.side], down); asleep(abs, s.side, down); return 'sleep';
      },
    };
    // The cushion lifts whatever stands on it.
    const lift = (x, z) => BED_TOP * (1 - between(Math.hypot(x - home.x, z - home.z), 0.24, 0.345));
    // Stands the pose on the floor or the cushion, and the cat in the room.
    function settle() {
      const cs = Math.cos(spot.yaw), sn = Math.sin(spot.yaw), dx = home.x - spot.x, dz = home.z - spot.z, f = pose.f; more.floor = 0;
      if (dx * dx + dz * dz < 0.7) {
        let front = 0, hind = 0;
        for (let i = 0; i < 4; i++) { const x = f[i * 4], z = f[i * 4 + 2], up = lift(spot.x + x * cs + z * sn, spot.z - x * sn + z * cs); f[i * 4 + 1] += up; if (i < 2) front += up / 2; else hind += up / 2; }
        pose.y += (front + hind) / 2; pose.pitch += (front - hind) / 0.19; more.floor = lift(spot.x, spot.z);
      }
      root.position.set(spot.x, 0, spot.z); root.rotation.y = spot.yaw;
      nest.position.set(dx * cs - dz * sn, 0, dx * sn + dz * cs); nest.rotation.y = home.yaw - spot.yaw;
      apply(pose);
    }

    const still = { kind: 'sleep', from: 0, x: home.x, z: home.z, yaw: 0, side: 1 };
    function update(dt, now) {
      const abs = now / 1000, slot = Math.floor(abs / SLOT), t = abs - slot * SLOT;
      if (!today || today.slot !== slot) { today = plan(slot); step = 0; }
      const list = today.steps; let s = still;
      if (t < today.start || t >= today.end) { const how = t < today.start ? today.before : today.after; still.side = how.side; still.yaw = how.yaw; }
      else { if (t < list[step].from) step = 0; while (step < list.length - 1 && t >= list[step + 1].from) step++; s = list[step]; }
      become(pose, POSES.stand); more.breath = more.earL = more.earR = more.flick = 0;
      spot.x = s.x; spot.z = s.z; spot.yaw = s.yaw;
      cat.state = act[s.kind](s, t - s.from, abs);
      settle();
    }
    const cat = { root, state: 'sleep', update, dispose() { mesh.skeleton.dispose(); H.dispose(root); } };
    update(0, Date.now());
    return cat;
  }
})(window.Hall);
