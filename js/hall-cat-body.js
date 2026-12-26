// Hall.catBody — what a cat looks like and how it moves (2026-12-26): the twelve
// kinds of js/hall-cat-plan.js, and what each of them can do with its body. Where
// a cat goes and why is decided elsewhere (js/hall-cat.js, js/hall-cat-mate.js).
// Needs hall-core.js, hall-cat-plan.js.
//
// The agreement (create, picture) is in js/hall-cat-plan.js, "who makes what".
// Besides that:
//   body.kind · body.group         the same as body.root
//   body.state                     'stand' | 'walk' | 'run' | the rest it takes | the trick that is on
//   body.at                        while body.busy the body itself turns it (at.yaw) and may move it a step (at.x, at.z);
//                                  read it again afterwards instead of writing over it
//   body.stop()                    a trick is broken off, gently
//   body.hand()                    where a palm belongs that strokes it, { x, y, z } in the world: its head
//   Hall.catBody.warm(THREE, kind) makes a kind ready before it is seen: its coat takes a moment to paint
//   Hall.catBody.parts             for js/hall-cat.js alone: the cats the hall has had since December, the
//                                  way they were, while the option is off
//
// HOW IT IS BUILT. One skinned mesh, modelled standing at the origin and tied to 29
// bones. A pose (POSES) says where spine, head, feet and tail are; puppet.apply puts
// it into the bones. A kind (LOOKS) is a shape and a coat: the shape stretches the
// same model — legs, ears, tail, muzzle, long hair — and the coat is painted once on
// a small canvas, so that stripes and rosettes stay fine on few triangles. From
// NEARBY metres on a plainer model of the same cat takes its place.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, smooth, heading, forward, hash, canvas } = H.util;
  const PI = Math.PI, TURN_R = 0.12, BREATH = 4;          // m from its middle to a foot; s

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
  const STRIDE = 0.096, TURN_REACH = 0.045;        // m a foot goes ahead of its place, walking and turning on the spot
  // The shape of the cats the hall has always had, and what the shapes of LOOKS are made from.
  const PLAIN = { leg: 0, low: 0, neck: 0, ear: EAR, perk: 1, eye: EYE, tail: 1, brush: TAIL_R };

  // ---------- the hall's cats of 2026-12-24 ----------
  // One each, in this order. Nothing grey or black: the hall is bright and warm.
  const INK = 0x3f2c22;
  const COATS = [
    { kind: 'tabby', fur: 0xf6b469, mark: 0xe08c3f, light: 0xfff0d8 },                       // cheese
    { kind: 'calico', fur: 0xfff0d8, mark: 0xf3a24f, mark2: 0x9c6845, light: 0xfff3e0 },
    { kind: 'socks', fur: 0xb5794c, mark: 0x9a613a, light: 0xfff0d8 },                       // caramel, with white socks
    { kind: 'points', fur: 0xfcecd0, mark: 0xb9855a, light: 0xfff3e0 },                      // siamese
    { kind: 'tabby', fur: 0xffe0b0, mark: 0xdf9c58, light: 0xfff5e4 },                       // cream
    { kind: 'socks', fur: 0xf0a55c, mark: 0xdb8740, light: 0xfff3e0 },                       // ginger, with white socks
    { kind: 'tabby', fur: 0xc99263, mark: 0x9d6a41, light: 0xfcebd2 },                       // cocoa
    { kind: 'calico', fur: 0xffe9cc, mark: 0xd99a63, mark2: 0xb27a4e, light: 0xfff5e6 },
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
    // The tail lies round the paws.
    sit: { mx: 0, y: 0.150, mz: 0.045, twist: 0, pitch: 1.0, arch: 0.7, bend: 0, long: 1, fat: 1, tall: 1, pear: 0.20,
      hx: 0, hy: 0.112, hz: -0.055, hyaw: 0, hpitch: 0, hroll: 0, f: [-0.036, 0, -0.080, 0, 0.036, 0, -0.080, 0, -0.098, 0, -0.035, 0, 0.098, 0, -0.035, 0],
      tyaw: 1.35, tpitch: -0.7, tcy: 0.33, tcp: 0.11, tip: 0, ears: 0, eye: 1, mouth: 0 },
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
  // Low before a leap, its eyes on the place where it will land.
  POSES.crouch = { ...POSES.stand, y: 0.122, mz: 0.012, pitch: 0.02, arch: 0.15, fat: 1.06, hy: 0.086, hz: -0.088, hpitch: 0.26, tpitch: -0.10, tcp: 0.05, tip: 0, ears: 0.1 };
  // In the air: drawn out long, front paws ahead, hind legs trailing.
  POSES.leap = { ...POSES.stand, y: 0.165, pitch: 0, long: 1.16, fat: 0.95, hy: 0.090, hz: -0.100, hpitch: 0.05, tpitch: 0.15, tcp: 0.03, tip: 0, ears: 0.45,
    f: [-0.046, 0.055, -0.250, -0.4, 0.046, 0.055, -0.250, -0.4, -0.052, 0.040, 0.235, 0.9, 0.052, 0.040, 0.235, 0.9] };
  // Head down to a treat.
  POSES.eat = { ...POSES.stand, y: 0.146, mz: 0.012, pitch: -0.30, arch: -0.15, hy: 0.040, hz: -0.108, hpitch: -0.36, tpitch: 0.30, tcp: 0.14, tip: -0.10, ears: 0.15 };
  // Pleased with somebody: the tail straight up, with a hook at its end.
  POSES.glad = { ...POSES.stand, pitch: 0.10, hy: 0.116, tpitch: 1.25, tcp: 0.03, tip: -0.09 };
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

  // A number from 0 to 1 that belongs to n; costs nothing, unlike rng.
  function dice(seed, n) { let t = Math.imul(seed ^ Math.imul(n, 0x9E3779B1), 0x85EBCA6B); t ^= t >>> 15; t = Math.imul(t, 0xC2B2AE35); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; }

  // ---------- a pose put into the bones ----------
  // One for all cats that are drawn one after the other: `pose` and `more` are what the next apply() draws.
  function puppet(THREE) {
    const me = { seed: 0 };                                                  // whose dice are thrown
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const spine = Array.from({ length: SPINE }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));
    let bones = null;                                                        // of the cat whose turn it is
    const pose = clone(POSES.stand);
    // What comes on top of a pose, set anew for every frame.
    const more = { breath: 0, earL: 0, earR: 0, flick: 0 };
    function bone(i, x, y, z, pitch, yaw, roll, sx, sy, sz) { return bones[i].matrix.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(sx, sy, sz)); }
    function onHead(i, x, y, z, pitch, roll, sx, sy, sz) { bone(i, x, y, z, pitch, 0, roll, sx, sy, sz).premultiply(bones[HEAD].matrix); }
    function next(a, b, d) {
      const yaw = (a.yaw + b.yaw) / 2, pitch = (a.pitch + b.pitch) / 2, c = Math.cos(pitch) * d;
      b.x = a.x - Math.sin(yaw) * c; b.y = a.y + Math.sin(pitch) * d; b.z = a.z - Math.cos(yaw) * c;
    }
    // K: the shape of its kind (LOOKS). What it adds is for standing upright; lying down only the girth counts.
    function apply(of, p, K = PLAIN) {
      bones = of; const up = smooth((p.y - 0.10) / 0.05), sat = clamp(p.pitch, 0, 1), lift = K.leg * up * (1 - 0.55 * sat) + K.low * (1 - up), slope = K.leg * 3 * sat;
      for (let i = 0; i < SPINE; i++) { const k = (i - MID) / (SPINE - 1); spine[i].yaw = p.twist + p.bend * k; spine[i].pitch = p.pitch + slope - p.arch * k; }
      const m = spine[MID]; m.x = p.mx; m.y = p.y + lift; m.z = p.mz;
      for (let i = MID + 1; i < SPINE; i++) next(spine[i - 1], spine[i], STEP * p.long);
      for (let i = MID - 1; i >= 0; i--) next(spine[i + 1], spine[i], -STEP * p.long);
      if (K.leg < 0) for (const b of spine) b.y = Math.max(b.y, 0.082);                     // short legs: its chest stays off the floor
      for (let i = 0; i < SPINE; i++) {
        const b = spine[i], k = (1 + more.breath * Math.exp(-(((i - 2.6) / 1.9) ** 2))) * (1 - p.pear * (i - MID) / MID);
        bone(i, b.x, b.y, b.z, b.pitch, b.yaw, 0, p.fat * k, p.tall * k, p.long);
      }
      // the head and what sits on it
      const c = spine[SPINE - 1], sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      bone(HEAD, c.x + p.hx * cs + p.hz * sn, c.y + p.hy + K.neck, c.z - p.hx * sn + p.hz * cs, p.hpitch, c.yaw + p.hyaw, p.hroll, 1, 1, 1);
      onHead(EARS, -K.ear[0], K.ear[1], K.ear[2], (p.ears * 0.9 + more.earL * 0.5) * K.perk, (p.ears * 0.55 + more.earL) * K.perk, 1, 1, 1);
      onHead(EARS + 1, K.ear[0], K.ear[1], K.ear[2], (p.ears * 0.9 + more.earR * 0.5) * K.perk, (-p.ears * 0.55 - more.earR) * K.perk, 1, 1, 1);
      const eye = clamp(p.eye, 0, 1), open = eye > 0.12, o = open ? 1 : 0, l = open ? 0 : 1, yawn = clamp(p.mouth, 0, 1.2);
      onHead(EYES, 0, K.eye[1], K.eye[2], 0, 0, o, o * eye, o); onHead(LIDS, 0, K.eye[1], K.eye[2], 0, 0, l, l, l); onHead(MOUTH, 0, JAW[1], JAW[2], 0, 0, yawn, yawn, yawn);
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
        const seg = SEG * K.tail, flat = Math.cos(pitch) * seg, dx = Math.sin(yaw) * flat, dz = Math.cos(yaw) * flat, y1 = Math.max(K.brush, y + Math.sin(pitch) * seg);
        bone(TAILS + i, x + dx / 2, (y + y1) / 2, z + dz / 2, -Math.atan2(y1 - y, flat), yaw, 0, 1, 1, 1);
        x += dx; y = y1; z += dz; yaw += p.tcy + (i > 2 ? more.flick : 0); pitch += p.tcp + (i > 3 ? p.tip * (i - 3) : 0);
      }
    }

    const blink = abs => { const k = abs % 3.7; return k < 0.2 ? Math.abs(k / 0.1 - 1) : 1; };
    const hump = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));      // rises from a to b, falls from c to d

    // The feet of a cat that has come `dist` metres and turns `spin` radians in
    // each of them; ahead: 1 walking, 0 turning on the spot (then dist is what a
    // foot TURN_R from the middle has come). Each foot stands still on the floor
    // for 64 % of its round, `reach` in front of its place to `reach` behind it,
    // and they go in this order: hind left, front left, hind right, front right.
    const PHASE = [0.75, 0.25, 0, 0.5], STANDS = 0.64;
    const stepping = (dist, size, reach, ahead, spin) => paces(dist * STANDS / (2 * reach), size, reach, ahead, spin, PHASE);
    function paces(phase, size, reach, ahead, spin, order) {
      const f = pose.f;
      for (let i = 0; i < 4; i++) {
        const p = (phase + order[i]) % 1, k = p < STANDS ? 0 : (p - STANDS) / (1 - STANDS);
        const by = reach * size * (p < STANDS ? 1 - 2 * p / STANDS : -1 + 2 * smooth(k)), x = f[i * 4], z = f[i * 4 + 2];
        f[i * 4] += by * spin * z; f[i * 4 + 2] -= by * (ahead + spin * x);
        f[i * 4 + 1] += 0.034 * size * Math.sin(PI * k); f[i * 4 + 3] -= 0.55 * size * Math.sin(TAU * k);
      }
      const a = TAU * phase, sway = size * Math.sin(a), bob = size * Math.cos(2 * a);
      pose.y += 0.0035 * bob; pose.hy -= 0.0025 * bob; pose.twist += 0.045 * sway; pose.hyaw -= 0.045 * sway; pose.tyaw += 0.16 * size * Math.sin(a + 0.8);
    }
    // Every nine seconds an ear, the tail's tip, the head or nothing at all twitches.
    function twitch(abs, side, depth) {
      const cell = Math.floor(abs / 9), what = Math.floor(dice(me.seed, cell) * 5), k = (abs - cell * 9 - 1 - 6 * dice(me.seed + 1, cell)) / 1.1; if (k <= 0 || k >= 1) return;
      const once = Math.sin(k * PI) * depth, ear = Math.abs(once * Math.sin(k * 5 * PI)) * 0.42;
      if (what === 0) more.earL += ear; else if (what === 1) more.earR += ear;
      else if (what === 2) more.flick -= side * once * Math.sin(k * TAU) * 0.16;
      else if (what === 3) { pose.hroll += side * 0.06 * once; pose.hy += 0.006 * once; }
    }
    function asleep(abs, side, depth) {
      const a = TAU * (abs % BREATH) / BREATH, s = Math.sin(a + 0.4 * Math.sin(a));
      more.breath = 0.045 * s * depth; pose.hy += 0.0035 * s * depth; twitch(abs, side, depth);
    }
    function yawn(k) { pose.mouth += k; pose.hpitch += 0.34 * k; pose.ears += 0.5 * k; pose.eye *= 1 - smooth(k * 1.6); pose.hy += 0.012 * k; }
    // The tail keeps to the floor while it swings round between the chin and the back.
    function trail(from, to, k) { pose.tpitch = lerp(from.tpitch, to.tpitch, k); pose.tcp = lerp(from.tcp, to.tcp, k); pose.tip = lerp(from.tip, to.tip, k); }
    // The whole cat tipped up or down round its middle.
    function tilt(a) {
      const c = Math.cos(a), s = Math.sin(a), f = pose.f; pose.pitch += a;
      for (let i = 0; i < 4; i++) { const y = f[i * 4 + 1] - pose.y, z = f[i * 4 + 2]; f[i * 4 + 1] = pose.y + y * c - z * s; f[i * 4 + 2] = y * s + z * c; f[i * 4 + 3] += a; }
    }
    // A cat looks here and there, at something else every two seconds or so.
    const LOOKS = 2.3, aim = (own, n) => { while (n > 0 && dice(own + 9, n) < 0.3) n--; return n; };
    function wander(own, t, keen) {
      const cell = Math.floor(t / LOOKS), k = smooth((t / LOOKS - cell) / 0.19), a = aim(own, cell - 1), b = aim(own, cell);
      const yaw = n => (n > 0 ? (dice(own, n) - 0.5) * 1.8 : 0), up = n => (n > 0 ? dice(own + 3, n) * 0.40 - 0.08 : 0);
      pose.hyaw += lerp(yaw(a), yaw(b), k) * keen; pose.hpitch += lerp(up(a), up(b), k) * keen;
    }
    return Object.assign(me, { pose, more, spine, apply, blink, hump, stepping, paces, PHASE, twitch, asleep, yawn, trail, tilt, wander, LOOKS });
  }

  // ==================== the twelve kinds ====================
  // The shape, in shares of the plain cat's unless metres are said:
  //   girth [w, h], long     the trunk · leg: m its legs are longer (its spine higher) · legs: how thick they are
  //   head [w, h, d], cheeks, snout     how round its face is and how far the muzzle stands out (m) · neck: m its head is higher
  //   ear [w, h, out, down], fold       out, down: m further apart and lower; fold: tipped forward over the brow, 0 … 1
  //   tail [thick, long], brush         brush: long hair on it · hair: long hair all over, 0 … 1
  //   eyes                    size · iris: its colour, one or [left, right]; without one the eyes are simply dark
  // The coat: fur, light (belly, bib), mark, mark2, sock (paws), nose, pad (inner ear), line (closed eyes and lips) and `coat`, one of COAT.
  const SHAPE = { girth: [1, 1], long: 1, leg: 0, legs: 1, head: [1, 1, 1], cheeks: 0.07, snout: 0, neck: 0, ear: [1, 1, 0, 0], fold: 0, tail: [1, 1], brush: 0, hair: 0, eyes: 1, iris: null };
  const LOOKS = {
    // Broad stripes, a round friendly body.
    cheese: { coat: 'tabby', fur: 0xf7b05e, mark: 0xdc7f2f, light: 0xfff1da, waves: 92, girth: [1.10, 1.06], head: [1.05, 1.02, 1.02], cheeks: 0.11 },
    // Many thin stripes on warm brown, white from chin to chest.
    mackerel: { coat: 'tabby', fur: 0xb99c7d, mark: 0x5d4536, light: 0xfff4e4, waves: 150, iris: 0xa9bd52, ear: [1, 1.08, 0, 0] },
    calico: { coat: 'calico', fur: 0xfff6e8, mark: 0xf09a45, mark2: 0x5f4537, light: 0xfff9f0, tail: [1, 1.02], pad: 0xffbfb0 },
    tuxedo: { coat: 'tuxedo', fur: 0x4d3c36, mark: 0x3f302b, light: 0xfffaf0, iris: 0xc3cf5a, line: 0x2c1f1b, girth: [1.03, 1.02] },
    // Slim and glossy, with golden eyes and a long tail.
    black: { coat: 'plain', fur: 0x4a3932, mark: 0x3b2c27, light: 0x57443b, sock: 0x43332d, iris: 0xffc53d, nose: 0x30211d, pad: 0x8a6358, line: 0x9a7d70, chin: 0x57443b, girth: [0.90, 0.92], leg: 0.012, legs: 0.9, neck: 0.008, ear: [1.05, 1.22, 0, 0], tail: [0.86, 1.18] },
    // Snow white with one blue eye and one golden.
    white: { coat: 'plain', fur: 0xfffbf3, mark: 0xf6ead9, light: 0xffffff, iris: [0x58b2e6, 0xf2ae3c], pad: 0xffb7ad, hair: 0.25, brush: 0.55, cheeks: 0.09 },
    // Slender, big ears, a dark mask, blue eyes.
    siamese: { coat: 'points', fur: 0xfbeacf, mark: 0x6e4a3a, light: 0xfff3e0, sock: 0x5f4033, iris: 0x4aa3ea, nose: 0x4a302a, pad: 0xc08a78, line: 0x4a3026, girth: [0.84, 0.88], leg: 0.024, legs: 0.84, head: [0.93, 0.98, 1.02], cheeks: -0.03, snout: 0.012, neck: 0.012, ear: [1.24, 1.42, 0.008, 0.006], tail: [0.78, 1.20], eyes: 1.02 },
    // One big ball of long hair with a flat little face.
    persian: { coat: 'cloud', fur: 0xf6d3a6, mark: 0xeab67f, light: 0xfff4e3, sock: 0xfbe4c6, iris: 0xe88a2e, girth: [1.26, 1.18], leg: -0.022, legs: 1.22, head: [1.12, 1.03, 0.94], cheeks: 0.17, snout: -0.012, ear: [0.92, 0.80, 0.004, -0.006], tail: [1.15, 0.92], brush: 1, hair: 1, eyes: 1.12 },
    // Blue-grey velvet, warm all the same; green eyes.
    russian: { coat: 'plain', fur: 0x9d959d, mark: 0x877f89, light: 0xb1a9ae, sock: 0x938b94, iris: 0x7cc25c, nose: 0x6d6069, pad: 0xc9a6a4, line: 0x54474e, chin: 0xaaa2a8, girth: [0.90, 0.94], leg: 0.016, legs: 0.9, head: [0.97, 0.98, 1], cheeks: 0.02, snout: 0.004, neck: 0.012, ear: [1.12, 1.26, 0.004, 0], tail: [0.86, 1.10] },
    // Round all over, ears folded down, big round eyes.
    fold: { coat: 'tabby', fur: 0xdfcfba, mark: 0xb39a80, light: 0xfffaf0, waves: 104, soft: 0.65, iris: 0xf0a637, girth: [1.14, 1.08], leg: -0.010, legs: 1.1, head: [1.13, 1.08, 1.04], cheeks: 0.13, ear: [1.02, 0.92, 0.012, 0.012], fold: 1, tail: [1.2, 0.84], eyes: 1.2 },
    // Very short legs under a long body.
    munchkin: { coat: 'patched', fur: 0xc98852, mark: 0xb37443, light: 0xfffaf0, leg: -0.050, legs: 1.12, girth: [0.98, 0.92], long: 1.06, head: [1.05, 1.02, 1], cheeks: 0.10, tail: [1.05, 0.96], brush: 0.25, eyes: 1.12 },
    // A little leopard: rosettes on gold, rings on the tail.
    bengal: { coat: 'leopard', fur: 0xeba550, mark: 0x5a3622, mark2: 0xc9782f, light: 0xffeccb, sock: 0xe0a35c, iris: 0x9ec24a, girth: [0.95, 0.94], leg: 0.012, long: 1.05, head: [0.98, 0.98, 1.02], cheeks: 0.04, snout: 0.005, ear: [1, 1.04, 0.002, 0], tail: [1.05, 1.08] },
  };
  for (const key of Object.keys(LOOKS)) {
    const k = LOOKS[key] = { ...SHAPE, light: 0xfff3e0, nose: 0xf58f84, pad: 0xffb9a8, line: INK, ...LOOKS[key] }; if (k.sock === undefined) k.sock = k.light; if (k.chin === undefined) k.chin = k.light;
    k.shape = { leg: k.leg, low: 0.086 * (k.girth[1] - 1), neck: k.neck + 0.124 * (k.head[1] - 1) * 0.6, ear: [(EAR[0] + k.ear[2]) * k.head[0], (EAR[1] - k.ear[3]) * k.head[1], EAR[2]], perk: 1 - 0.7 * k.fold,
      eye: [EYE[0] * k.head[0], EYE[1], EYE[2] * k.head[2]], tail: k.tail[1], brush: TAIL_R * k.tail[0] * (1 + 0.5 * k.brush) };
  }

  // ---------- coats ----------
  // Smooth noise, 0 … 1: what makes hair of a colour, and patches of a circle.
  const grain = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
    const row = (q, r) => { const m = grain(i, q, r); return m + (grain(i + 1, q, r) - m) * a; }, face = r => { const m = row(j, r); return m + (row(j + 1, r) - m) * b; }, m = face(k); return m + (face(k + 1) - m) * c;
  }
  const near = (v, w, blur) => 1 - between(Math.abs(v), w, w + blur);                                    // 1 on a line, 0 beside it
  // What colour the skin has at a point of a part, in metres from that part's middle: 'trunk', 'head', 'tail' (z: 0 at the
  // root, 1 at the tip), 'leg' (y: 0 at the paw, 1 above).
  // Each coat says it for its kind k; f is a noise of patches, slow and wide, from -1 to 1.
  const COAT = {
    tabby(k, part, x, y, z, f) {
      const deep = k.soft || 1, wave = (v, from = 0.05) => between(Math.sin(v * k.waves), from, from + 0.42) * deep;
      if (part === 'trunk') {
        const up = y / 0.1; let c = mix(k.fur, k.mark, wave(z + Math.abs(x) * 0.13 + f * 0.007) * between(up, -0.35 + 0.2 * f, 0.1));
        c = mix(c, k.mark, near(x, 0.010, 0.008) * between(up, 0.5, 0.8) * deep); return mix(c, k.light, bib(up, -z / 0.178));
      }
      if (part === 'tail') return mix(mix(k.fur, k.mark, wave(z * 0.35)), k.mark, between(z, 0.86, 0.92));
      if (part === 'leg') return mix(mix(k.fur, k.mark, near(Math.abs(y - 0.62) - 0.17, 0.055, 0.05) * 0.85 * deep), k.sock, between(-y, -0.26, -0.18));
      const lines = Math.max(near(x, 0.0055, 0.004), near(Math.abs(x) - 0.027 - Math.max(0, y - 0.06) * 0.3, 0.0050, 0.004)) * between(y, 0.040, 0.056), cheek = Math.max(near(y + 0.012 + (Math.abs(x) - 0.11) * 0.25, 0.0050, 0.004), near(y + 0.038 + (Math.abs(x) - 0.11) * 0.45, 0.0050, 0.004)) * between(Math.abs(x), 0.100, 0.112);
      return mix(mix(k.fur, k.mark, Math.max(lines, cheek * between(-z, -0.03, -0.01)) * deep), k.chin, muzzle(x, y, z));
    },
    calico(k, part, x, y, z, f) {
      const spot = (d, r) => between(r - d + f * 0.016, 0, 0.007);
      if (part === 'trunk') { let c = mix(k.fur, k.mark, spot(Math.hypot(z - 0.085, x + 0.055, (y - 0.050) * 1.1), 0.082)); c = mix(c, k.mark2, spot(Math.hypot(z + 0.030, (x - 0.070) * 1.1, (y - 0.050) * 1.1), 0.072)); return mix(c, k.mark, spot(Math.hypot(z + 0.115, x + 0.050, y - 0.065), 0.040)); }
      if (part === 'tail') return mix(mix(k.mark2, k.mark, between(z + f * 0.05, 0.36, 0.40)), k.light, between(z, 0.80, 0.85));
      if (part === 'leg') return k.fur;
      let c = mix(k.fur, k.mark, between(x + f * 0.012, 0.024, 0.032) * between(y + f * 0.01, -0.030, -0.018)); c = mix(c, k.mark2, between(-x + f * 0.012, 0.030, 0.038) * between(y + f * 0.01, -0.012, 0.000));
      return mix(c, k.chin, Math.max(muzzle(x, y, z), near(x, 0.006 + Math.max(0, 0.05 - y) * 0.10, 0.006) * between(-z, 0, 0.03)));
    },
    tuxedo(k, part, x, y, z) {
      if (part === 'trunk') { const up = y / 0.1, front = -z / 0.178; return mix(k.fur, k.light, Math.max(between(-up, 0.45, 0.60), between(front, 0.50, 0.62) * between(0.062 + 0.05 * between(-up, -0.2, 0.6) - Math.abs(x), 0, 0.010) * between(-up, -0.55, -0.35))); }
      if (part === 'tail') return mix(k.fur, k.light, between(z, 0.90, 0.94));
      if (part === 'leg') return mix(k.fur, k.sock, between(-y, -0.34, -0.28));
      return mix(k.fur, k.chin, Math.max(muzzle(x, y, z), between(0.020 - Math.abs(x) - 0.26 * Math.max(0, y + 0.012), 0, 0.006) * between(-z, 0, 0.03)));
    },
    plain(k, part, x, y, z, f) { return part === 'head' ? mix(k.fur, k.chin, 0.8 * muzzle(x, y, z)) : part === 'trunk' ? mix(mix(k.fur, k.mark, 0.35 * between(f, 0, 1)), k.light, 0.7 * bib(y / 0.1, -z / 0.178)) : part === 'leg' ? mix(k.fur, k.sock, between(-y, -0.6, 0)) : mix(k.fur, k.mark, 0.4 * z); },
    points(k, part, x, y, z, f) {
      if (part === 'trunk') return mix(mix(k.fur, 0xd9b48e, 0.55 * between(z / 0.178 + y * 2, 0.1, 1.1)), k.light, bib(y / 0.1, -z / 0.178));
      if (part === 'tail') return mix(0xd9b48e, k.mark, between(z, -0.05, 0.22));
      if (part === 'leg') return mix(k.fur, k.sock, between(-y, -0.85, -0.25));
      return mix(k.fur, k.mark, 0.94 * between(0.100 + f * 0.004 - Math.hypot(x * (y > 0.01 ? 1.25 : 1), (y + 0.022) * 1.12), 0, 0.034) * between(-z, 0, 0.05));
    },
    cloud(k, part, x, y, z, f) {
      if (part === 'trunk') return mix(mix(k.fur, k.mark, 0.8 * between(y / 0.1 + 0.4 * f, 0.35, 0.95)), k.light, bib(y / 0.1 - 0.1, -z / 0.178));
      if (part === 'tail') return mix(mix(k.mark, k.fur, z), k.light, between(z, 0.75, 1)); if (part === 'leg') return mix(k.fur, k.sock, between(-y, -0.6, -0.1));
      return mix(mix(k.fur, k.mark, 0.8 * between(y + 0.01 * f, 0.055, 0.105)), k.chin, Math.max(muzzle(x, y, z), 0.8 * between(-y, 0.03, 0.08)));
    },
    // Brown above, white below, the border in soft bays.
    patched(k, part, x, y, z, f) {
      if (part === 'trunk') return mix(k.fur, k.light, Math.max(between(-y / 0.1 + 0.55 * f, -0.12, -0.02), between(-z / 0.178 + 0.12 * f, 0.36, 0.42), near(z - 0.045 + 0.02 * f, 0.022, 0.006)));
      if (part === 'tail') return mix(k.fur, k.light, between(z, 0.72, 0.78)); if (part === 'leg') return k.sock;
      return mix(k.fur, k.chin, Math.max(muzzle(x, y, z), between(0.022 - Math.abs(x) - 0.10 * (y - 0.02), 0, 0.007) * between(-z, -0.02, 0.02)));
    },
    leopard(k, part, x, y, z, f) {
      if (part === 'trunk') {
        // Rosettes in staggered rows round the body: a broken dark ring about a middle that is a little darker than the fur.
        const up = y / 0.1, a = Math.atan2(x, y) * 0.098, row = Math.round(a / 0.037), zz = z / 0.044 + (row & 1 ? 0.5 : 0), i = Math.round(zz), jx = (grain(row, i, 3) - 0.5) * 0.010, jz = (grain(row, i, 5) - 0.5) * 0.010;
        const da = a - row * 0.037 - jx, dz = (zz - i) * 0.044 - jz, d = Math.hypot(da, dz * 0.80), turn = Math.atan2(da, dz) + grain(row, i, 7) * TAU, open = between(Math.cos(turn), 0.80, 0.93), on = between(up, -0.55, -0.35);
        let c = mix(k.fur, k.mark2, between(0.0155 - d, 0, 0.004) * on); c = mix(c, k.mark, near(d - 0.0130, 0.0030, 0.0026) * (1 - open) * on); c = mix(c, k.mark, near(x, 0.005, 0.005) * between(up, 0.5, 0.8) * between(Math.sin(z * 120), -0.5, 0));
        return mix(c, k.light, bib(up, -z / 0.178));
      }
      if (part === 'tail') return mix(mix(k.fur, k.mark, between(Math.sin(z * 38), 0.30, 0.60)), k.mark, between(z, 0.86, 0.90));
      if (part === 'leg') return mix(k.fur, k.mark, between(Math.sin(y * 21 + x * 30), 0.45, 0.75));
      const lines = Math.max(near(Math.abs(x) - 0.012, 0.0045, 0.0035), near(Math.abs(x) - 0.036 - Math.max(0, y - 0.06) * 0.3, 0.0045, 0.0035)) * between(y, 0.036, 0.050) * between(Math.sin(y * 210 + 1), -0.75, -0.4);
      const eye = near(Math.hypot(Math.abs(x) - 0.066, (y + 0.014) * 0.85) - 0.028, 0.0022, 0.003) * between(-y, -0.02, 0) * between(-z, 0.02, 0.05), cheek = Math.max(near(y + 0.004 - (Math.abs(x) - 0.12) * 0.9, 0.0042, 0.004), near(y + 0.030 - (Math.abs(x) - 0.12) * 0.7, 0.0042, 0.004)) * between(Math.abs(x), 0.106, 0.116);
      return mix(mix(k.fur, k.mark, Math.max(lines, eye * 0.6, cheek * between(-z, -0.012, 0.006))), k.chin, muzzle(x, y, z));
    },
  };
  const bib = (up, front) => Math.max(between(-up, 0.35, 0.58), between(front, 0.56, 0.76) * between(-up, -0.6, 0)), muzzle = (x, y, z) => between(0.054 - Math.hypot(x * 0.72, (y + 0.062) * 1.05), 0, 0.009) * between(-z, 0, 0.05);

  // The canvas of a coat: where each part has its place on it, x, y, w, h, in 256ths. What is modelled in plain colours takes its white from WHITE.
  const SHEET = 256, PLACE = { head: [2, 2, 156, 126], trunk: [2, 132, 156, 122], tail: [164, 2, 38, 126], leg: [208, 2, 42, 58], thigh0: [208, 66, 42, 40], thigh1: [208, 110, 42, 40] }, WHITE = [212 / 256, 1 - 210 / 256];

  // ---------- the model of a kind ----------
  // Where a point of the unit sphere goes in each of the parts that wear the coat: [x, y, z] from the part's middle.
  function parts(k) {
    const LEN = 0.178 * k.long, RX = 0.112 * k.girth[0], RY = 0.100 * k.girth[1], R = [0.150 * k.head[0], 0.124 * k.head[1], 0.124 * k.head[2]], half = SEG * k.tail[1] * TAIL / 2, thick = 0.029 * k.tail[0], hair = k.hair;
    const top = Y + JOINT[0][1], len = top - ANKLE;
    return { LEN, RX, RY, R, half, len,
      trunk(x, y, z) {
        let g = Math.pow(1 + y * y, 0.42) * (1 - 0.10 * between(y, -0.2, 0.9) + 0.03 * between(-y, 0, 0.6));
        if (hair) { const a = Math.atan2(x, -z); g *= 1 + hair * (0.030 * Math.sin(a * 7 + y * 9) + 0.10 * between(z, -0.1, 0.9) * (1 - y * y)); }                 // long hair hangs lower at its sides and belly
        return [x * RX * g, z * -RY * g * (z > 0 ? 1.05 : 1), -y * LEN];
      },
      head(x, y, z) {
        const cheeks = Math.exp(-(((z + 0.38) / 0.42) ** 2)), nose = k.snout ? k.snout * between(y, 0.72, 0.98) * between(-z, -0.15, 0.25) : 0;
        return [x * R[0] * (1 + k.cheeks * cheeks - 0.05 * between(z, 0.2, 1)), z * R[1] * (z > 0 ? 0.96 : 1), -y * R[2] * (y > 0 ? 0.95 : 1) - nose];
      },
      tail(x, y, z) {
        const t = (1 - y) / 2, brush = k.brush ? 1 + k.brush * 1.5 * Math.sin(PI * Math.pow(clamp(t, 0, 1), 0.75)) * (1 + 0.10 * Math.sin(t * 30 + Math.atan2(x, z) * 2)) : 1, g = thick * rod(y, 12) * lerp(1.08, 0.94, t) * brush; return [x * g, z * g, -y * half];
      },
      leg: hind => { const r = (hind ? 0.050 : 0.040) * k.legs; return (x, y, z) => { const g = rod(y, 4) * lerp(0.76, 1, (y + 1) / 2); return [x * r * g, y * len * 0.58, z * r * g * (hind ? 1.15 : 1)]; }; },
      thigh: (x, y, z) => [x * 0.044 * Math.sqrt(k.legs), y * 0.062, z * 0.062],
    };
  }
  const thighAt = (k, i) => [JOINT[i][0] * 1.14 * lerp(1, k.girth[0], 0.7), Y - 0.036, boneZ(HIP) * k.long + JOINT[i][2]];
  function paint(k) {
    const c = canvas(SHEET, SHEET), g = c.getContext('2d'), coat = COAT[k.coat], P = parts(k), css = n => '#' + n.toString(16).padStart(6, '0'); g.fillStyle = css(k.fur); g.fillRect(0, 0, SHEET, SHEET); g.fillStyle = '#fff'; g.fillRect(166, 156, 90, 100);
    const long = 1 + k.hair, amp = 0.045 + 0.02 * k.hair;
    // shape: that part's; look(x, y, z): the arguments its coat is asked with; ends: the rows at its ends are one point each.
    function region(name, shape, part, look) {
      const [x0, y0, w, h] = PLACE[name], W = w + 4, HH = h + 4, img = g.createImageData(W, HH), d = img.data;
      for (let j = 0; j < HH; j++) {
        const v = PI * clamp((j - 1.5) / h, 0, 1), sv = Math.sin(v), y = Math.cos(v);
        for (let i = 0; i < W; i++) {
          const u = TAU * (i - 1.5) / w, p = shape(-Math.cos(u) * sv, y, Math.sin(u) * sv), q = look ? look(p) : p, f = 2 * noise(p[0] * 26 + 40, p[1] * 26 + 40, p[2] * 26 + 40) - 1;
          let col = coat(k, part, q[0], q[1], q[2], f);
          // hair: fine strokes along the body, a little lighter and darker than the fur
          const s = 1 + amp * (2 * noise(p[0] * 190 / long + 90, p[1] * 190 / long + 90, p[2] * 62 / long + 90) - 1) * (0.7 + 0.6 * noise(p[0] * 60 + 7, p[1] * 60 + 7, p[2] * 40 + 7)), n = (j * W + i) * 4;
          d[n] = clamp(((col >> 16) & 255) * s, 0, 255); d[n + 1] = clamp(((col >> 8) & 255) * s, 0, 255); d[n + 2] = clamp((col & 255) * (s > 1 ? s : 2 * s - 1 + (1 - s) * 0.8), 0, 255); d[n + 3] = 255;
        }
      }
      g.putImageData(img, x0 - 2, y0 - 2);
    }
    region('trunk', P.trunk, 'trunk', p => [p[0] / k.girth[0], p[1] / k.girth[1], p[2] / k.long]); region('head', P.head, 'head', p => [p[0] / k.head[0], p[1] / k.head[1], p[2]]);
    region('tail', P.tail, 'tail', p => [p[0], p[1], (p[2] + P.half) / (2 * P.half)]); const leg = P.leg(false); region('leg', leg, 'leg', p => [p[0], p[1] / (P.len * 0.58), p[2]]);
    for (const i of [2, 3]) { const at = thighAt(k, i); region('thigh' + (i - 2), P.thigh, 'trunk', p => [(p[0] + at[0]) / k.girth[0], p[1] * 0.8 - 0.012, p[2] + at[2]]); }
    return c;
  }

  // Near by and from further away: how finely each part is modelled, [round, along].
  const FINE = { trunk: [26, 24], head: [32, 22], leg: [10, 8], paw: [10, 7], thigh: [10, 7], tail: [9, 24], ear: [12, 8], pad: [9, 6], eye: [12, 8], lid: [8, 4], lip: [6, 4], cheek: [10, 7], small: [8, 5] };
  const ROUGH = { trunk: [14, 13], head: [16, 11], leg: [6, 5], paw: [7, 5], thigh: [7, 5], tail: [6, 14], ear: [7, 5], pad: [5, 4], eye: [8, 5], lid: [4, 3], lip: null, cheek: [6, 4], small: [5, 3] };
  function shaped(THREE, k, N) {
    const s = H.sculpt(THREE), P = parts(k), { R } = P, S = k.shape, skins = [], uv = []; let count = 0;
    // sheet: the place of its coat; without one it has the colour `look` all over.
    function put(geo, look, x, y, z, skin, o, sheet) {
      const n = geo.attributes.position.count, r = sheet && PLACE[sheet], old = geo.attributes.uv; skins.push([count, count += n, skin]);
      for (let i = 0; i < n; i++) if (r) uv.push((r[0] + old.getX(i) * r[2]) / SHEET, 1 - (r[1] + (1 - old.getY(i)) * r[3]) / SHEET); else uv.push(WHITE[0], WHITE[1]);
      s.add(geo, look, x, y, z, o);
    }
    const made = (seg, warp) => soft(THREE, seg[0], seg[1], warp), ball = (seg, rx, ry, rz) => made(seg, (x, y, z) => [x * rx, y * ry, z * rz]);
    const run = (v, n) => { v = clamp(v, 0, n - 1.0001); const i = Math.floor(v); return [i, smooth(v - i)]; };

    put(made(N.trunk, P.trunk), 0xffffff, 0, Y, 0, (x, y, z) => { const [i, q] = run(MID - z / k.long / STEP, SPINE); return [i, i + 1, q]; }, {}, 'trunk');
    JOINT.forEach((j, i) => {
      const hind = i > 1, x = j[0] * lerp(1, k.girth[0], 0.7), z = boneZ(hind ? HIP : CHEST) + j[2];
      put(made(N.leg, P.leg(hind)), 0xffffff, x, ANKLE + P.len / 2, z, (px, py) => [LEGS + i, PAWS + i, between(ANKLE - py, -0.03, 0)], {}, 'leg');
      put(ball(N.paw, 0.041 * Math.sqrt(k.legs), 0.031, 0.052), k.sock, x, ANKLE, z - 0.012, PAWS + i);
      if (hind) { const at = thighAt(k, i); put(made(N.thigh, P.thigh), 0xffffff, ...at, HIP, {}, 'thigh' + (i - 2)); }
    });
    const tz = boneZ(0) + RUMP[2], seg = SEG * k.tail[1];
    put(made(N.tail, P.tail), 0xffffff, 0, Y + RUMP[1], tz + P.half, (x, y, z) => { const [i, q] = run((z - tz) / seg - 0.5, TAIL); return [TAILS + i, TAILS + i + 1, q]; }, {}, 'tail');

    const hx = 0, hy = Y + NECK[1] + S.neck, hz = boneZ(SPINE - 1) + NECK[2];
    put(made(N.head, P.head), 0xffffff, hx, hy, hz, HEAD, {}, 'head');
    // Something standing out from the face at (x, y), leaning as the skin leans there.
    function onFace(geo, color, x, y, out, bone = HEAD, rz = 0) {
      const a = x / R[0], b = y / R[1], q = Math.sqrt(Math.max(0, 1 - a * a - b * b)); put(geo, color, hx + x, hy + y, hz + P.head(a, q, b)[2] - out, bone, { rx: Math.atan2(b / R[1], Math.hypot(a / R[0], q / R[2])), ry: -Math.atan2(a / R[0], q / R[2]), rz });
    }
    const line = (points, r, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n[0], r, n[1]);
    const lift = 1 + (k.snout > 0 ? k.snout * 14 : 0), flat = k.snout < 0 ? 0.6 : 1, down = k.snout < 0 ? 0.010 : 0;
    [-1, 1].forEach((q, i) => {
      // An ear: narrower toward its tip. A folded one is a flap that lies on the brow, tip down.
      const [ew, eh] = k.ear, horn = (w, h, d, seg) => made(seg, (x, y, z) => { const g = 1 - 0.62 * Math.pow(clamp((y + 1) / 2, 0, 1), 1.25); return [x * w * g * 1.12, y * h, z * d * g]; });
      const ex = hx + q * S.ear[0], ey = hy + S.ear[1], ez = hz + S.ear[2], lean = { rz: -q * (0.30 + 0.1 * (k.ear[3] > 0 ? 1 : 0)), ry: -q * 0.22 }, dark = k.coat === 'points' ? k.mark : k.coat === 'calico' ? (q > 0 ? k.mark : k.mark2) : k.coat === 'cloud' ? k.mark : k.fur;
      if (k.fold) onFace(made(N.ear, (x, y, z) => { const g = 1 - 0.55 * Math.pow(clamp((1 - y) / 2, 0, 1), 1.3); return [x * 0.043 * ew * g, y * 0.036 * eh, z * 0.017 * g + 0.006 * y]; }), mix(k.fur, k.mark, 0.55), q * 0.088, 0.088, 0.010, EARS + i, q * 0.55);
      else put(horn(0.046 * ew, 0.046 * eh, 0.024, N.ear), dark, ex + q * 0.008, ey + 0.026 * eh, ez, EARS + i, lean);
      if (!k.fold) put(horn(0.030 * ew, 0.033 * eh, 0.014, N.pad), k.pad, ex + q * 0.007, ey + 0.022 * eh, ez - 0.0145, EARS + i, lean);
      const e = k.eyes, at = q * S.eye[0], iris = Array.isArray(k.iris) ? k.iris[i] : k.iris;
      onFace(ball(N.eye, 0.0195 * e * (iris ? 1.10 : 1), 0.0255 * e * (iris ? 1.06 : 1), 0.010), k.coat === 'plain' && k.fur < 0x600000 ? 0x241814 : INK, at, S.eye[1], -0.001, EYES);
      if (iris) { onFace(ball(N.eye, 0.0182 * e, 0.0232 * e, 0.0095), iris, at, S.eye[1], 0.0014, EYES); onFace(ball(N.small, 0.0132 * e, 0.0188 * e, 0.0080), 0x2c1d18, at, S.eye[1], 0.0044, EYES); }
      onFace(ball(N.small, 0.0066 * e, 0.0078 * e, 0.004), 0xffffff, at - 0.006, S.eye[1] + 0.010 * e, iris ? 0.0112 : 0.0085, EYES);
      if (N.lip) onFace(ball(N.small, 0.0032, 0.0036, 0.003), 0xffffff, at + 0.007, S.eye[1] - 0.010 * e, iris ? 0.0106 : 0.0085, EYES);
      const lid = [], lip = []; for (let j = 0; j <= 8; j++) { const a = PI * (1.12 + 0.76 * j / 8), b = PI * (1.05 + 0.90 * j / 8); lid.push([0.0235 * e * Math.cos(a), 0.0165 * Math.sin(a) + 0.008, 0]); lip.push([q * 0.0105 + 0.0105 * Math.cos(b), 0.009 * Math.sin(b), 0]); }
      onFace(line(lid, 0.0036, N.lid), k.line, at, S.eye[1] - 0.004, 0.0015, LIDS);
      if (N.lip && k.fur > 0x600000) { const g = made([10, 7], (x, y, z) => [x * 0.034, y * 0.024, z * 0.012]); onFace(g, mix(0xffa08c, k.fur, 0.5), q * 0.098 * k.head[0], -0.046, -0.0075); }
      onFace(ball(N.cheek, 0.026, 0.020, 0.016 * lift * flat), k.coat === 'points' ? mix(k.mark, k.fur, 0.35) : k.chin, q * 0.020, -0.054 + down, -0.004);
      if (N.lip) onFace(line(lip, 0.0021, N.lip), k.line === INK ? 0x8a5a48 : k.line, 0, -0.0465 + down, 0.0125 * lift * flat);
    });
    onFace(ball(N.small, 0.0115, 0.0080, 0.007), k.nose, 0, -0.036 + down, 0.008 * lift * flat);
    if (N.lip) { onFace(ball([8, 6], 0.024, 0.029, 0.012), 0x9c4a42, 0, -0.066, 0.008 * lift, MOUTH); onFace(ball([7, 5], 0.015, 0.013, 0.008), 0xff9f98, 0, -0.080, 0.014 * lift, MOUTH); }

    // ---- long hair: a ruff round the neck, tufts at the cheeks and between the ears ----
    const lock = (r, l, seg) => made(seg, (x, y, z) => { const u = (y + 1) / 2, g = Math.pow(1 - u, 0.7) * 1.25; return [x * r * g, u * l, z * r * 0.6 * g]; });
    if (k.hair > 0.5) {
      put(made(N.head, (x, y, z) => { const a = Math.atan2(x, -z), g = 1 + 0.10 * Math.cos(a * 8) * (1 - y * y); return [x * 0.142 * g, z * 0.116 * g - 0.02, -y * 0.092]; }), mix(k.light, k.fur, 0.25), 0, Y + 0.034, boneZ(SPINE - 1) + 0.016, (x, y, z) => [SPINE - 1, SPINE - 2, clamp((z - boneZ(SPINE - 1)) / 0.12 + 0.2, 0, 0.6)]);
      const seg = N.lip ? [7, 5] : [5, 3];
      for (const q of [-1, 1]) for (const [a, y, l] of [[1.75, -0.030, 0.062], [2.15, -0.060, 0.066], [1.35, 0.004, 0.044]]) put(lock(0.030, l, seg), mix(k.fur, k.light, y < -0.05 ? 0.6 : 0.2), hx + q * 0.142 * k.head[0], hy + y, hz + 0.004, HEAD, { rz: -q * a });
    }
    // A tuft on the chest of everybody with a white bib and hair to spare.
    if (k.hair > 0 || k.coat === 'patched') for (const q of [-1, 0, 1]) put(lock(0.030, 0.056, N.lip ? [7, 5] : [5, 3]), k.light, q * 0.030, Y - 0.018, boneZ(SPINE - 1) - 0.052 * k.girth[1], SPINE - 2, { rx: PI + 0.35, rz: q * 0.35 });

    // ---- the bones ----
    const rest = []; for (let i = 0; i < SPINE; i++) rest.push([0, Y, boneZ(i)]);
    rest.push([hx, hy, hz], ...[-1, 1].map(q => [hx + q * S.ear[0], hy + S.ear[1], hz + S.ear[2]]), ...[S.eye, S.eye, JAW].map(p => [hx, hy + p[1], hz + p[2]]));
    for (const top of [true, false]) JOINT.forEach((j, i) => rest.push([j[0], top ? Y + j[1] : ANKLE, boneZ(i > 1 ? HIP : CHEST) + j[2]]));
    for (let i = 0; i < TAIL; i++) rest.push([0, Y + RUMP[1], tz + (i + 0.5) * seg]);
    const geo = s.geometry(), p = geo.attributes.position, index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (const [from, to, skin] of skins) for (let i = from; i < to; i++) {
      const [a, b, q] = typeof skin === 'number' ? [skin, 0, 0] : skin(p.getX(i), p.getY(i), p.getZ(i)); index[i * 4] = a; index[i * 4 + 1] = b; weight[i * 4] = 1 - q; weight[i * 4 + 1] = q;
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.userData.shared = true;
    return { geo, rest };
  }
  // Everything that is made once of a kind and kept: two models, a coat.
  const wardrobe = new Map();
  function warm(THREE, kind) {
    const key = LOOKS[kind] ? kind : 'cheese'; if (wardrobe.has(key)) return wardrobe.get(key);
    const k = LOOKS[key], map = new THREE.CanvasTexture(paint(k)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.userData = { shared: true };
    const fine = shaped(THREE, k, FINE), rough = shaped(THREE, k, ROUGH), material = fluff(THREE).clone(); material.onBeforeCompile = fluff(THREE).onBeforeCompile; material.map = map; material.userData = { shared: true };
    const m = { key, k, S: k.shape, near: fine.geo, far: rough.geo, rest: fine.rest, material, map }; wardrobe.set(key, m); return m;
  }

  // ---------- poses only the new cats have ----------
  // Flat on its belly, chin on its paws, fast asleep.
  POSES.flat = { ...POSES.loaf, y: 0.088, pitch: 0.02, arch: 0.05, fat: 1.14, tall: 0.94, hy: 0.040, hz: -0.112, hpitch: -0.04, hroll: 0.10, eye: 0, f: [-0.050, 0, -0.170, 0, 0.050, 0, -0.170, 0, -0.096, 0, 0.050, 0, 0.096, 0, 0.050, 0] };
  // Sitting very upright, looking out.
  POSES.watch = { ...POSES.sit, pitch: 1.12, y: 0.156, hy: 0.124, hz: -0.050, hpitch: 0.06 };

  // ==================== one cat ====================
  const NEARBY = 5.5, LEAST = 0.05;          // m: from where on the plainer model does; m/s that count as walking
  const RUNNING = [0.55, 0.45, 0, 0.12], RESTS = ['stand', 'sit', 'loaf', 'sleep', 'curl', 'stretch', 'watch'], CHANGE = { stand: 0.65, sit: 0.9, loaf: 1.1, sleep: 1.3, curl: 1.7, stretch: 0.8, watch: 0.9 };
  let hands = null; const puppetOf = THREE => (hands = hands || puppet(THREE));      // one for all: cats are drawn one after the other
  const EXTRA = ['roll', 'up', 'side', 'ahead', 'turn'], NONE = { roll: 0, up: 0, side: 0, ahead: 0, turn: 0 };      // of the whole cat: rolled on its side (radians); m it is off the floor and beside its place; radians round
  let born = 0;

  function create({ THREE, kind }) {
    const made = warm(THREE, kind), { S, k: look } = made, P = puppetOf(THREE), { pose, more, blink } = P, seed = 977 * (hash(made.key + '|' + born++) % 9973 + 1), side = seed & 1 ? 1 : -1;
    const root = new THREE.Group(), tip = new THREE.Group(), mesh = new THREE.SkinnedMesh(made.near, made.material), shade = H.blob(THREE, 0.44 * look.girth[0], 0.62 * look.long, 0.8);
    const bones = made.rest.map(r => { const b = new THREE.Bone(); b.position.set(...r); b.updateMatrix(); b.matrixAutoUpdate = false; mesh.add(b); return b; });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 0.75); tip.add(mesh); root.add(shade, tip);
    // now: the pose that is drawn; old: the one it is leaving for the one it is in, since `from`, within `takes` s
    const now = clone(POSES.stand), old = clone(POSES.stand), ext = { ...NONE }, extOld = { ...NONE }, extNew = { ...NONE };
    const at = { x: 0, y: 0, z: 0, yaw: 0 }, last = { x: 0, y: 0, z: 0, yaw: 0, t: -1 };
    let t = 0, how = 'stand', before = 'stand', since = 0, from = -9, takes = 1, speed = 0, going = 0, moving = 0, phase = seed % 1000 / 1000, bend = 0, due = 0, eyes = null, watching = 0, hop = null, far = false, rough = false, state = 'stand';
    const gaze = { on: false, yaw: 0, pitch: 0, vy: 0, vp: 0 }, sticker = null;
    function change(s) { for (const n of FIELDS) old[n] = now[n]; for (let i = 0; i < 16; i++) old.f[i] = now.f[i]; Object.assign(extOld, ext); from = t; takes = s; }
    function rest(next) {
      if (next == null) next = before; if (!RESTS.includes(next) || next === how) return; before = how === 'stretch' ? before : how;
      const up = how === 'stand' || how === 'stretch' || next === 'stretch' || next === 'stand'; change(up ? CHANGE[next] : CHANGE[next] * 1.2); how = next; since = t;
    }

    // ---------- resting ----------
    // Now and then in between: `every` seconds it may, `odds` of the times it does, for `dur` seconds → 0 … dur, or -1.
    function moment(own, every, odds, dur) { const cell = Math.floor((t + own * 0.37) / every), into = (t + own * 0.37) - cell * every - (every - dur) * 0.8 * dice(seed + own, cell); return into > 0 && into < dur && dice(seed + own + 1, cell) < odds ? into : -1; }
    const REST = {
      stand(u) { P.wander(seed, u + P.LOOKS, 1); pose.eye = blink(t + seed % 7); more.flick = 0.05 * Math.sin(t * 2.1); P.twitch(t, side, 1); },
      sit(u) {
        become(pose, POSES.sit); pose.eye = blink(t + seed % 7); more.breath = 0.022 * Math.sin(t * 1.9); more.flick = 0.09 * Math.sin(t * 1.3) * Math.sin(t * 0.37); let keen = smooth(u);
        const lick = u > 4 ? moment(3, 23, 0.6, 5) : -1, nod = moment(5, 9, 0.6, 2.6);
        if (lick >= 0 && !watching) { const l = smooth(Math.min(lick, 5 - lick) / 0.7), lap = Math.sin(lick * TAU * 1.35) * l; blend(pose, POSES.lick, l); pose.hpitch -= 0.11 * lap; pose.hy += 0.006 * lap; pose.f[5] += 0.010 * lap; pose.mouth = 0.34 * Math.max(0, -lap); keen *= 1 - l; }
        else if (nod >= 0) { pose.eye *= 1 - P.hump(nod, 0, 0.8, 1.7, 2.6); keen *= 0.5; }
        P.wander(seed, u, keen); P.twitch(t, side, 1);
      },
      watch(u) {
        become(pose, POSES.watch); pose.eye = blink(t + seed % 7); more.breath = 0.020 * Math.sin(t * 1.9); more.flick = 0.16 * Math.sin(t * 1.7) * (0.5 + 0.5 * Math.sin(t * 0.31)); P.wander(seed, u, 0.75);
        const c = moment(7, 11, 0.7, 1.6); if (c >= 0) { const l = Math.sin(PI * c / 1.6); pose.hz -= 0.020 * l; pose.hy += 0.010 * l; pose.mouth = 0.22 * l * Math.abs(Math.sin(c * 22)); more.earL = more.earR = -0.15 * l; }      // something flies past: it chatters at it
      },
      loaf(u) { become(pose, POSES.loaf); P.asleep(t, side, 0.6); const dozes = smooth((u - 3) / 2) * (1 - smooth(moment(5, 13, 0.6, 3) >= 0 ? 1 : 0)); pose.eye = blink(t + seed % 7) * (1 - dozes); P.wander(seed, u, 0.35 * (1 - dozes)); },
      sleep(u) { become(pose, POSES.flat); if (side < 0) { pose.hroll *= -1; } P.asleep(t, side, smooth(u - 0.8)); },
      curl(u) { become(pose, CURLED[side]); P.asleep(t, side, smooth(u - 1)); if (u < 1.2) pose.eye = 1 - smooth(u / 1.2); },
      stretch(u) {
        const T = 3.4, k = smooth(Math.min(u / 0.9, (T - u) / 0.9)), back = smooth((u - 2.0) / 0.6), shiver = Math.sin(t * 46) * k; pose.eye = blink(t); blend(pose, POSES.stretch, k); pose.y += 0.0012 * shiver; more.flick = 0.05 * Math.sin(t * 5) * k;
        P.yawn(0.8 * P.hump(u, 0.8, 1.4, 1.9, 2.5)); pose.y += 0.02 * back * k; if (u > T) rest(before === 'stretch' ? 'stand' : before);
      },
    };
    // Turns the head toward the point it looks at, like something on a spring.
    function regard(w, dt) {
      const g = gaze, turn = at.yaw + ext.turn, body = turn + pose.twist + pose.bend / 2, d = Math.hypot(eyes.x - at.x, eyes.z - at.z); let yaw = d < 0.05 ? 0 : turnTo(heading(at.x, at.z, eyes.x, eyes.z), body);
      if (g.on && Math.abs(yaw) > 2.2 && yaw * turnTo(g.yaw, body) < 0) yaw = -yaw; yaw = clamp(yaw, -1.2, 1.2); const pitch = clamp(Math.atan2(eyes.y - at.y - pose.y - 0.15, Math.max(0.25, d)), -0.75, 0.70);
      if (g.on) { dt = Math.min(dt, 0.05); g.vy += (turnTo(body + yaw, g.yaw) * 110 - g.vy * 21) * dt; g.vp += ((pitch - g.pitch) * 110 - g.vp * 21) * dt; g.yaw += g.vy * dt; g.pitch += g.vp * dt; } else { g.on = true; g.yaw = body + yaw; g.pitch = pitch; g.vy = g.vp = 0; }
      const by = clamp(turnTo(g.yaw, body), -1.3, 1.3); pose.hyaw += (by - pose.hyaw) * w; pose.hpitch += (g.pitch - pose.hpitch) * w; pose.hroll *= 1 - 0.7 * w; if (state !== 'sleep' && state !== 'curl') pose.eye = Math.max(pose.eye, 0);
    }

    // ---------- on its feet ----------
    // Its feet follow the way it has really gone since the last time, turning on the spot included.
    function travel(dt) {
      const dx = at.x - last.x, dz = at.z - last.z, by = turnTo(at.yaw, last.yaw), len = Math.hypot(dx, dz); let v = 0;
      if (last.t >= 0 && dt > 0 && len < 0.9 && Math.abs(by) < Math.max(0.6, dt * 12) && !hop) {
        const f = forward(at.yaw), on = dx * f.x + dz * f.z, way = Math.hypot(len, Math.abs(by) * TURN_R); v = way / dt; const wide = reach(Math.max(v, speed)); if (way > 1e-6) { phase += way * 0.64 / (2 * wide); travelled.ahead = lerp(travelled.ahead, on / way, 0.35); travelled.spin = lerp(travelled.spin, clamp(by / way, -8, 8), 0.35); }
        bend = lerp(bend, clamp(by / dt * 0.30, -0.9, 0.9), 1 - Math.exp(-dt * 7));
      }
      last.x = at.x; last.y = at.y; last.z = at.z; last.yaw = at.yaw; last.t = t; going = lerp(going, v, 1 - Math.exp(-dt * 12));
      const size = clamp(Math.max(v, 0) / 0.28, 0, 1); moving = lerp(moving, v > LEAST ? Math.max(0.35, size) : 0, 1 - Math.exp(-dt * 9)); if (moving < 0.01) moving = 0;
    }
    const travelled = { ahead: 1, spin: 0 }, short = 1 + clamp(S.leg * 9, -0.45, 0.3), reach = v => (lerp(TURN_REACH, STRIDE, clamp(v / 0.45, 0, 1)) + 0.065 * smooth((v - 0.7) / 1.5)) * short;
    function walk() {
      const run = smooth((going - 1.0) / 0.7), order = P.PHASE.map((p, i) => lerp(p, RUNNING[i], run)), size = moving, wide = reach(Math.max(going, speed));
      pose.eye = blink(t + seed % 7); pose.bend += bend * size; pose.hyaw += bend * 0.35 * size; pose.hy -= 0.008 * size; pose.tpitch += 0.15 * (1 - run) * size - 0.25 * run; pose.tcp -= 0.12 * run;
      P.paces(phase, size, wide, travelled.ahead, travelled.spin, order);
      if (run > 0) { const a = TAU * phase; pose.pitch += 0.13 * Math.sin(a + 0.6) * run; pose.arch += 0.55 * Math.cos(a) * run; pose.long += 0.07 * Math.sin(a) * run; pose.y += 0.018 * Math.max(0, Math.sin(a - 0.4)) * run; pose.ears += 0.3 * run; pose.hy -= 0.012 * run; pose.hz -= 0.010 * run; }
    }
    // A leap to another place: it gathers itself, flies and lands. It is the body that moves `at` meanwhile.
    function leap() {
      const h = hop, u = t - h.from, up = h.to.y > h.y + 0.05, ready = h.ready, air = h.air, q = clamp((u - ready) / air, 0, 1), top = Math.max(h.y, h.to.y) + h.high, a = Math.sqrt(top - h.y), b = Math.sqrt(top - h.to.y), w = q * (a + b), k = up ? Math.pow(q, 1.25) : q;
      at.y = q <= 0 ? h.y : q >= 1 ? h.to.y : top - (w - a) * (w - a); at.x = lerp(h.x, h.to.x, k); at.z = lerp(h.z, h.to.z, k); at.yaw = h.yaw + h.by * smooth(u / (ready * 0.8));
      const end = ready + air, low = smooth(u / (ready * 0.6)) * (1 - smooth((u - ready) / 0.1)), flying = P.hump(u, ready - 0.02, ready + 0.12, end - 0.12, end + 0.02), land = P.hump(u, end - 0.08, end + 0.03, end + 0.05, h.dur);
      blend(pose, POSES.crouch, Math.max(low, land * 0.8)); if (up) pose.twist += 0.07 * Math.sin(u * 24) * low; blend(pose, POSES.leap, flying); P.tilt((up ? lerp(0.85, -0.30, q) : lerp(0.25, -0.5, q)) * flying); pose.eye = blink(t);
      if (u >= h.dur) { at.x = h.to.x; at.y = h.to.y; at.z = h.to.z; hop = null; Object.assign(last, at, { t }); }
    }
    function jump(to) {
      if (hop || !to) return 0; if (how !== 'stand') { rest('stand'); from = t; takes = 0.3; } const d = Math.hypot(to.x - at.x, to.z - at.z), y = Number.isFinite(to.y) ? to.y : 0, air = clamp(0.36 + 0.16 * d + 0.12 * Math.abs(y - at.y), 0.4, 0.85), ready = y > at.y + 0.05 ? 0.6 : 0.36;
      hop = { from: t, x: at.x, y: at.y, z: at.z, yaw: at.yaw, by: d > 0.05 ? turnTo(heading(at.x, at.z, to.x, to.z), at.yaw) : 0, to: { x: to.x, y, z: to.z }, high: 0.10 + 0.06 * d, ready, air, dur: ready + air + 0.3 }; return hop.dur;
    }

    // ---------- every frame ----------
    function update(dt, clock, away = 0) {
      dt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.5); t += dt; due += dt; far = away > ((H.catPlan && H.catPlan.FAR) || 14);
      const plain = away > NEARBY + (rough ? 0 : 0.6); if (plain !== rough) { rough = plain; mesh.geometry = rough ? made.far : made.near; }
      if (!hop) { root.position.set(at.x, at.y, at.z); root.rotation.y = at.yaw + ext.turn; } if (far && due < 0.11 && !hop) return;
      const step = due; due = 0; P.seed = seed; travel(step); if (moving > 0.05 && how !== 'stand') rest('stand');
      become(pose, POSES.stand); more.breath = more.earL = more.earR = more.flick = 0; Object.assign(extNew, NONE);
      if (hop) { state = 'hop'; leap(); } else { state = moving > 0.05 ? (going > 1.3 ? 'run' : 'walk') : how; REST[how](t - since); if (moving > 0) { const m = moving; walk(); pose.hpitch *= 1 - 0.6 * m; } }
      watching = lerp(watching, eyes && state !== 'sleep' && state !== 'curl' && state !== 'hop' ? 1 : 0, 1 - Math.exp(-step * 7)); if (eyes && watching > 0.01) regard(watching, step); else gaze.on = false;
      // out of what it was doing into what it does now
      const u = clamp((t - from) / takes, 0, 1);
      if (u < 1) { const k = smooth(u); for (const n of FIELDS) now[n] = old[n] + (pose[n] - old[n]) * k; for (let i = 0; i < 16; i++) now.f[i] = old.f[i]; stepTo(now, pose, u); for (const n of EXTRA) ext[n] = lerp(extOld[n], extNew[n], k); } else { become(now, pose); Object.assign(ext, extNew); }
      draw();
    }
    function draw() {
      root.position.set(at.x, at.y, at.z); root.rotation.y = at.yaw + ext.turn; P.apply(bones, now, S);
      const h = 0.10, c = Math.cos(ext.roll), s = Math.sin(ext.roll); tip.rotation.z = ext.roll; tip.position.set(h * s + ext.side, h - h * c + ext.up, ext.ahead);
      const curl = clamp(Math.abs(now.bend) / 3, 0, 1), upright = clamp(now.pitch, 0, 1), floor = hop ? Math.min(hop.y, hop.to.y) - at.y : 0, high = clamp((ext.up - floor) / 0.5, 0, 1), wide = 1 + 0.3 * high;
      shade.position.set(ext.side, floor + 0.012, 0.02 * (1 - curl) + ext.ahead); shade.scale.set(lerp(1, 1.18, curl) * wide, lerp(lerp(1, 0.74, upright), 0.84, curl) * wide, 1); shade.material.opacity = 0.8 * (1 - 0.6 * high);
    }
    const V = new THREE.Vector3();
    const body = {
      kind: made.key, root, group: root, at, onSound: null, get state() { return state; }, get busy() { return !!hop; },
      go(v) { speed = Math.max(0, Number(v) || 0); }, rest, jump,
      play: () => 0, mood() {}, stop() {}, wear() {},
      look(x, y, z) { eyes = x == null ? null : { x, y: y || 0, z }; },
      hand() { V.set(0, 0.128 * look.head[1] + 0.03, -0.02).applyMatrix4(bones[HEAD].matrix); root.updateMatrixWorld(); return tip.localToWorld(V); },
      update, dispose() { mesh.skeleton.dispose(); if (root.parent) root.parent.remove(root); shade.geometry.dispose(); shade.material.dispose(); },
    };
    draw(); return body;
  }

  H.catBody = { create, warm, LOOKS, parts: { model, soft, mix, between, puppet, POSES, FIELDS, CURLED, ROUSED, become, blend, stepTo, COATS, HEAD, CHEST, MID, TURN_R, TURN_REACH, STRIDE } };
})(window.Hall = window.Hall || {});
