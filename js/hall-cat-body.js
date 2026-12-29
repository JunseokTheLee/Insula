// Hall.catBody — what a cat looks like and how it moves (2026-12-26): the twelve
// kinds of js/hall-cat-plan.js, and what each of them can do with its body. Where
// a cat goes and why is decided elsewhere (js/hall-cat.js, js/hall-cat-mate.js).
// Needs hall-core.js, hall-cat-plan.js.
//
// The agreement (create, picture) is in js/hall-cat-plan.js, "who makes what".
// Besides that:
//   body.kind · body.group         the same as body.root
//   body.state                     'stand' | 'walk' | 'run' | the rest it takes ('nook' is a 'loaf', the three of the bed are 'sleep') | the trick that is on
//   body.at                        while body.busy the body itself turns it (at.yaw) and may move it a step (at.x, at.z);
//                                  read it again afterwards instead of writing over it
//   body.stop()                    a trick is broken off, gently
//   body.play('fetch')             runs a metre away from whom it plays with, and back: see that nothing is in its way there
//   body.hand()                    where a palm belongs that strokes it, { x, y, z } in the world: its head
//   body.wear(wear) -> Promise            wear.patches: its owner's (look.patches), for the scarf made of them (artscarf); without any it has
//                                  a pattern of flowers. Resolved once everything can be seen. It costs no draw call
//   body.anchor(name)              'head' (over it) 'neck' (under its chin) 'back' 'mouth'; anything else: the whole cat
//   body.rest('beside')            curled up against another cat that does the same: where that one lies (it, seen from this one, is where this one is, seen from it) says
//   Hall.catBody.beside(a, b) -> { x, z, yaw }     in the frame of the first (at = { x: x·cos yaw + z·sin yaw, z: z·cos yaw - x·sin yaw } further on, its yaw + yaw); a, b: a
//                                  kind, or { kind, wear }. body.state is 'curl', body.still 'beside'. Now and then a paw comes to lie on the other one
//   body.carry('flower' | 'ball' | 'fish' | 'gift' | 'sandwich' | 'fruit1' … 'fruit3' | null)      what it has in its mouth while it walks about
//   body.brings = 'fruit2'         what it lays down in its next 'bring' instead of a flower; 'none': it is not there any more. For that one time
//   'tails' 'tap' 'pat' 'wiggle'   with another cat (js/hall-cat-pals.js): side by side, tails swaying · one paw at what lies before it · both paws, one after the other ·
//                                  low, before it dashes off. body.play(key, to, side): -1 or 1, which paw, or which way it leans; without it as it comes
//   'chase' 'peek' 'march' 'beg' 'yawn'     what only one NATURE does (js/hall-cat-ways.js) · 'sill' 'survey' 'bask' 'sprawl' 'scent' 'dapple' 'breeze' 'wonder'
//                                  in a favourite PLACE · 'prance' 'catch' 'splash' 'glow' 'wish'     under a favourite SKY · 'petals' 'shake'     with any cat: after blossom, out of the rain
//   'swat' 'grab'                  at a toy in somebody's hand: a paw at it as high as it is (to.y), and down on it with both, a step ahead
//   'nook'                         a rest for the bottom of a cardboard box (js/hall-atelier-things6.js, BOX): down so low that only its ears and its eyes are over the
//                                  rim, and sometimes only its ears · 'peep' 'boo'   from there: up it comes for a look, paws on the rim · right up, before it leaps out
//   'tummy' 'chin' 'dangle'        rests for a bed of its own alone (BED there): on its back, paws in the air · its chin on the rail · one paw hanging down over it
//   'hugball' 'tangle'             with a ball of wool: on its back with it, kicking · sitting there with the thread round one ear.
//   body.grip() -> { x, y, z } | null      where in the room the ball is while it has hold of it; js/hall-cat-mate.js puts it there
//   'leapup'                       straight up after what hangs in the air (to.y: how high it goes) · 'hum'   swaying, eyes shut, a tune to itself
//   body.crown('petal' | 'leaf' | null)     it has come home with that on its head (on its back, if it wears a hat)
//   Hall.catBody.toy(THREE, 'ball')      one of those things by itself, a mesh: whoever asks for it moves it and takes it away again
//   'hold' and 'lap'               whoever holds it writes body.at every frame, after doll.update(): Object.assign(body.at,
//                                  doll.nest('arms' | 'lap')); doll.cradle(…) puts the arms round it (js/hall-doll.js)
//   body.rest('eat')               a treat 0.35 m before it: 0.7 s of sniffing, then a bite every 0.55 s until the next rest
//   create({ THREE, kind, posed: true })          one that keeps still for a photograph (js/hall-atelier-still.js): the same picture for everybody, every
//                                  time. Of the above it has root, at, look (its head turns there at once), wear, update, dispose; and
//   body.pose(name, now)           'sit' | 'stand' | 'held' (in somebody's arms) | 'lap', taken up in 0.3 s, or now; for a cat that happens to be
//                                  there one of Hall.catBody.STILLS. It looks at nobody while it sleeps. update(dt, clock, away) with `away`:
//                                  the plainer model from as far as ever
//   body.still                     for one that is not posed: which of STILLS comes nearest to what it is doing now
//   Hall.catBody.knows(kind)       there is such a cat: one of the kinds, or 'hall0' … 'hall7', the hall's cats of December
//   Hall.catBody.picture(kind, size, wear) -> canvas      empty at first; canvas.ready: a promise, once it is drawn
//   Hall.catBody.ready(THREE, kind) -> Promise    its coat and its shape beforehand, in portions of a few ms: await it, then create()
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
        #include <opaque_fragment>`); if (H.sunShader) H.sunShader(shader);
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
        return [-x * RX * g, z * -RY * g * (z > 0 ? 1.05 : 1), -y * LEN];      // (x turned as well: its outside stays outside)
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
  // A generator, as drawn() below: at every yield whoever asked for it may let a frame go by.
  function* paint(k) {
    const c = canvas(SHEET, SHEET), g = c.getContext('2d'), coat = COAT[k.coat], P = parts(k), css = n => '#' + n.toString(16).padStart(6, '0'); g.fillStyle = css(k.fur); g.fillRect(0, 0, SHEET, SHEET); g.fillStyle = '#fff'; g.fillRect(166, 156, 90, 100);
    const long = 1 + k.hair, amp = 0.045 + 0.02 * k.hair;
    // shape: that part's; look(x, y, z): the arguments its coat is asked with; ends: the rows at its ends are one point each.
    function* region(name, shape, part, look) {
      const [x0, y0, w, h] = PLACE[name], W = w + 4, HH = h + 4, img = g.createImageData(W, HH), d = img.data;
      for (let j = 0; j < HH; j++) {
        yield; const v = PI * clamp((j - 1.5) / h, 0, 1), sv = Math.sin(v), y = Math.cos(v);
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
    yield* region('trunk', P.trunk, 'trunk', p => [p[0] / k.girth[0], p[1] / k.girth[1], p[2] / k.long]); yield* region('head', P.head, 'head', p => [p[0] / k.head[0], p[1] / k.head[1], p[2]]);
    yield* region('tail', P.tail, 'tail', p => [p[0], p[1], (p[2] + P.half) / (2 * P.half)]); const leg = P.leg(false); yield* region('leg', leg, 'leg', p => [p[0], p[1] / (P.len * 0.58), p[2]]);
    for (const i of [2, 3]) { const at = thighAt(k, i); yield* region('thigh' + (i - 2), P.thigh, 'trunk', p => [(p[0] + at[0]) / k.girth[0], p[1] * 0.8 - 0.012, p[2] + at[2]]); }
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
  function* making(THREE, key) {
    if (OLD.includes(key)) {
      const { mesh, bones } = model(THREE, COATS[OLD.indexOf(key)]), geo = mesh.geometry; mesh.skeleton.dispose(); geo.userData.shared = true;
      return { key, k: SHAPE, S: PLAIN, near: geo, far: geo, rest: bones.map(b => b.position.toArray()), material: mesh.material, map: null };
    }
    const k = LOOKS[key], coat = yield* paint(k); yield; const fine = shaped(THREE, k, FINE); yield; const rough = shaped(THREE, k, ROUGH); yield;
    const map = new THREE.CanvasTexture(coat); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.userData = { shared: true };
    const material = fluff(THREE).clone(); material.onBeforeCompile = fluff(THREE).onBeforeCompile; material.map = map; material.userData = { shared: true };
    return { key, k, S: k.shape, near: fine.geo, far: rough.geo, rest: fine.rest, material, map };
  }
  // The hall's cats of December are kinds as well, for photographs only: 'hall' and the number of their coat.
  const OLD = COATS.map((_, i) => 'hall' + i), knows = kind => typeof kind === 'string' && (Object.prototype.hasOwnProperty.call(LOOKS, kind) || OLD.includes(kind));
  const known = kind => (knows(kind) ? kind : 'cheese');
  // At once, in one go: a phone needs some 100 ms for it.
  function warm(THREE, kind) {
    const key = known(kind); if (!wardrobe.has(key)) { const g = making(THREE, key); let r = g.next(); while (!r.done) r = g.next(); wardrobe.set(key, r.value); } return wardrobe.get(key);
  }
  // The same without anybody noticing: a few milliseconds of it at a time, one kind after the other. After it create() costs next to nothing.
  const coming = new Map(); let line = Promise.resolve();
  function ready(THREE, kind) {
    const key = known(kind); if (wardrobe.has(key)) return Promise.resolve();
    if (!coming.has(key)) coming.set(key, line = line.then(async () => { if (wardrobe.has(key)) return; const m = await gently(making(THREE, key), () => wardrobe.has(key)); if (m && !wardrobe.has(key)) wardrobe.set(key, m); }).catch(e => { console.error('hall cat coat error:', e); }).then(() => { coming.delete(key); }));
    return coming.get(key);
  }
  // A generator's work in portions, with room for a frame between them. enough(): somebody else has done it meanwhile.
  const PORTION = 5;                 // ms
  const pause = () => new Promise(r => setTimeout(r, 4));
  async function gently(work, enough = null) {
    for (;;) {
      await pause(); if (enough && enough()) return null;
      const until = performance.now() + PORTION; let r; do r = work.next(); while (!r.done && performance.now() < until); if (r.done) return r.value;
    }
  }

  // ---------- tricks and events ----------
  // Up on its hind legs, front paws before its chest.
  POSES.tall = { ...POSES.stand, y: 0.265, mz: 0.030, pitch: 1.30, arch: 0.35, pear: 0.18, hy: 0.128, hz: -0.036, f: [-0.044, 0.270, -0.115, -0.7, 0.044, 0.270, -0.115, -0.7, -0.066, 0, 0.040, 0, 0.066, 0, 0.040, 0], tpitch: -0.75, tcp: 0.17, tip: 0, ears: 0 };
  // Lying on its back once it is rolled over: paws in the air, the head as low as the body.
  POSES.belly = { ...POSES.loaf, y: 0.100, pitch: 0, arch: -0.25, bend: 0.35, fat: 1.10, hy: 0.016, hz: -0.120, hpitch: 0.10, f: [-0.060, -0.050, -0.105, 0.9, 0.060, -0.030, -0.120, 0.9, -0.085, -0.045, 0.085, -0.9, 0.085, -0.030, 0.100, -0.9], tyaw: 0.3, tpitch: 0.05, tcy: 0.10, tcp: 0.02, tip: 0, eye: 1 };
  // In somebody's arms: over their forearms, the legs hanging down before them, looking about contentedly.
  POSES.held = { ...POSES.stand, y: 0.100, pitch: 0.16, arch: 0.45, bend: 0.30, fat: 1.06, hx: -0.012, hy: 0.104, hz: -0.066, hyaw: 0.80, f: [-0.052, -0.060, -0.110, -0.5, 0.030, -0.075, -0.115, -0.5, -0.060, -0.080, 0.085, -0.6, 0.044, -0.090, 0.090, -0.6], tyaw: 0.5, tpitch: -0.95, tcy: 0.10, tcp: 0.12, tip: 0.02 };
  // In a cardboard box, gathered up small; and up against its rim, a paw to either side of its chin.
  POSES.nook = { ...POSES.loaf, mz: 0.020, y: 0.090, pitch: 0.52, arch: 0.55, long: 0.90, fat: 1.14, tall: 1, hy: 0.086, hz: -0.050, f: [-0.034, 0, -0.080, 0, 0.034, 0, -0.080, 0, -0.080, 0, 0.040, 0, 0.080, 0, 0.040, 0], tyaw: 1.25, tpitch: -0.75, tcy: 0.34, tcp: 0.13 };
  POSES.rim = { ...POSES.nook, mz: -0.030, y: 0.145, pitch: 0.95, arch: 0.40, long: 1, fat: 1.04, hy: 0.112, hz: -0.062, f: [-0.088, 0.202, -0.280, -0.45, 0.088, 0.202, -0.280, -0.45, -0.080, 0, 0.040, 0, 0.080, 0, 0.040, 0] };
  // In its own bed: the chin up on the rail, and a paw over it.
  POSES.chin = { ...POSES.loaf, y: 0.090, pitch: 0.12, arch: 0.10, fat: 1.13, tall: 0.95, hy: 0.052, hz: -0.120, hpitch: 0.02, hroll: 0.05, eye: 0, f: [-0.062, 0, -0.140, 0, 0.062, 0, -0.140, 0, -0.096, 0, 0.055, 0, 0.096, 0, 0.055, 0] };
  POSES.dangle = { ...POSES.chin, y: 0.096, pitch: 0.24, hx: -0.020, hy: 0.050, hz: -0.108, hyaw: 0.14, hroll: 0.30, hpitch: -0.10, f: [-0.055, 0.010, -0.140, 0, 0.082, 0.022, -0.272, -1.15, -0.100, 0, 0.055, 0, 0.092, 0, 0.060, 0] };
  const lifted = (f, i, k, x, y, z, toe = 0) => { const j = i * 4; f[j] = lerp(f[j], x, k); f[j + 1] = lerp(f[j + 1], y, k); f[j + 2] = lerp(f[j + 2], z, k); f[j + 3] = lerp(f[j + 3], toe, k); };
  // T: s it takes. then: the rest it is in afterwards. say: [[s, sound]]. held: whoever carries it writes at. side: radians it
  // stands turned away from whom it does it for. pose(u, c) puts the moment u into c.pose, c.more and c.ext, over a cat
  // that stands (or takes the rest `over`); c.k comes up in the first moments and goes down in the last. c.prop(key, place) shows a thing for this frame.
  const ACTS = {
    // Here I am: the tail straight up, bouncing on its paws.
    come: { T: 1.7, say: [[0.1, 'trill']], pose(u, { pose, more, ext, k }) { blend(pose, POSES.glad, k); const h = Math.abs(Math.sin(u * TAU * 1.25)) * k; ext.up = 0.045 * h; for (let i = 0; i < 4; i++) pose.f[i * 4 + 3] -= 0.35 * h; pose.y -= 0.012 * (1 - h) * k; more.flick = 0.05 * Math.sin(u * 13) * k; pose.hpitch += 0.16 * k; } },
    sit: { T: 2.4, over: 'sit', then: 'sit', say: [[0.8, 'chirp']], pose(u, { pose, more, k }) { pose.hpitch += 0.20 * k; pose.eye = 1 - hill(u, 1.3, 1.5, 1.6, 1.85); pose.hy += 0.010 * k; more.flick = 0.14 * Math.sin(u * 3) * k; } },
    // Along their legs and back again, leaning on them with its cheek first, then its whole side.
    rub: { T: 4.0, side: 1.25, say: [[0.5, 'purr']], pose(u, c) {
      const { P, pose, more, ext, k, way } = c, a = Math.sin(u * TAU / 4.0), v = Math.cos(u * TAU / 4.0); blend(pose, POSES.glad, k); ext.ahead = -0.15 * a * k; ext.side = -way * 0.05 * k;
      P.paces(1.1 * Math.sin(u * TAU / 4.0), 0.8 * k * Math.abs(v), 0.055, v < 0 ? -1 : 1, 0, P.PHASE); pose.bend += way * -0.30 * k * v; pose.twist += way * -0.08 * k; pose.hroll += way * -0.34 * k * hill(u % 2, 0.1, 0.6, 1.4, 1.9); pose.hyaw += way * -0.35 * k * Math.abs(v); pose.hz -= 0.012 * k;
      pose.eye *= 1 - hill(u, 0.4, 0.8, 3.0, 3.5); more.flick = 0.07 * Math.sin(u * 4) * k; more.earL = more.earR = 0.12 * k; } },
    paw: { T: 2.8, over: 'sit', then: 'sit', say: [[0.5, 'chirp']], pose(u, { pose, k, S }) { const q = hill(u, 0.35, 0.75, 2.0, 2.45), w = Math.sin(u * 9) * hill(u, 0.8, 1.0, 1.7, 1.9); lifted(pose.f, 1, q, 0.036, 0.165 + S.leg + 0.012 * w, -0.215, 0.55); pose.hroll -= 0.16 * q; pose.hpitch += 0.14 * k; pose.twist -= 0.10 * q; } },
    // Down on its side and over on its back, wriggling with pleasure.
    belly: { T: 5.0, say: [[1.4, 'purr'], [3.2, 'purr']], pose(u, { pose, more, ext, k, way }) {
      const q = hill(u, 0.55, 1.35, 4.0, 4.7), w = Math.sin(u * 4.4) * q; blend(pose, POSES.loaf, k); blend(pose, POSES.belly, q); ext.roll = way * (2.62 * q + 0.16 * w); ext.up = 0.030 * q; ext.side = -way * 0.05 * q;
      pose.bend += 0.55 * w; pose.hroll -= way * 2.25 * q; pose.hyaw += 0.22 * w; pose.hpitch -= 0.60 * q; pose.hy += 0.012 * q; for (let i = 0; i < 4; i++) { pose.f[i * 4 + 1] += 0.016 * Math.sin(u * 5.2 + i * 1.9) * q; pose.f[i * 4 + 2] += 0.014 * Math.cos(u * 4.1 + i * 2.3) * q; } pose.eye *= 1 - hill(u, 1.8, 2.2, 3.2, 3.6); more.flick = 0.10 * Math.sin(u * 3) * q; } },
    // Once round after its own tail.
    spin: { T: 1.9, say: [[0.2, 'trill']], pose(u, { P, pose, ext, k, way }) { const q = smooth((u - 0.15) / 1.45); ext.turn = way * TAU * q; const v = hill(u, 0.15, 0.5, 1.2, 1.6); P.paces(q * 3.2, v, TURN_REACH * 1.2, 0, way / TURN_R, P.PHASE); pose.bend += way * 0.9 * v; pose.hyaw += way * 0.45 * v; pose.tcy -= way * 0.10 * v; pose.tpitch += 0.4 * k; } },
    // Left paw, right paw, left paw: like kneading dough.
    knead: { T: 5.0, say: [[0.4, 'purr'], [2.6, 'purr']], pose(u, { pose, more, k }) {
      blend(pose, POSES.crouch, 0.8 * k); pose.pitch -= 0.10 * k; pose.hpitch -= 0.20 * k; const a = Math.sin(u * TAU * 0.9);
      for (const i of [0, 1]) { const up = Math.max(0, i ? a : -a) * k; pose.f[i * 4 + 1] += 0.050 * up; pose.f[i * 4 + 2] -= 0.030 * k + 0.012 * up; pose.f[i * 4 + 3] += 0.5 * up; } pose.twist += 0.06 * a * k; pose.hroll += 0.07 * a * k; pose.hy += 0.006 * Math.abs(a) * k; pose.eye *= 1 - 0.95 * k; pose.tpitch += 0.7 * k; more.flick = 0.06 * Math.sin(u * 2.4) * k; } },
    highfive: { T: 2.2, over: 'sit', then: 'sit', say: [[0.85, 'chirp']], pose(u, { pose, k, S }) { const q = hill(u, 0.35, 0.75, 1.25, 1.7), hit = hill(u, 0.75, 0.85, 0.9, 1.05); pose.pitch += 0.22 * q; pose.y += 0.030 * q; lifted(pose.f, 1, q, 0.060, 0.325 + S.leg, -0.205 - 0.040 * hit, 1.35); lifted(pose.f, 0, q * 0.6, -0.040, 0.09, -0.10, -0.4); pose.hpitch += 0.26 * k; pose.hroll -= 0.12 * q; } },
    lap: { T: 12, held: true, over: 'curl', then: 'curl', say: [[1.2, 'purr'], [5, 'purr'], [8.8, 'purr']], pose() {} },
    // Lays a flower down before them and looks up: is that not nice?
    bring: { T: 3.8, say: [[2.0, 'meow']], then: 'sit', pose(u, c) { const { pose, k } = c, d = hill(u, 0.5, 1.1, 1.3, 1.9), q = smooth((u - 1.9) / 0.8); blend(pose, POSES.eat, d, 0); blend(pose, POSES.sit, q, 0); stepTo(pose, POSES.sit, (u - 1.9) / 0.9); pose.hpitch += 0.26 * q; pose.hroll += 0.20 * hill(u, 2.5, 2.8, 3.3, 3.7); pose.tpitch += 0.6 * k * (1 - q); c.prop(THING[c.brings] ? c.brings : 'flower', u < 1.2 ? 'mouth' : 'floor', 0.33, 0, c.brings === 'none' ? 0 : 1); } },
    jump: { T: 1.8, say: [[0.55, 'pounce']], pose(u, { P, pose, ext }) { const low = hill(u, 0, 0.45, 0.50, 0.60), q = clamp((u - 0.55) / 0.72, 0, 1), h = 4 * q * (1 - q), land = hill(u, 1.22, 1.30, 1.34, 1.7); blend(pose, POSES.crouch, Math.max(low, 0.8 * land)); pose.twist += 0.08 * Math.sin(u * 26) * low; ext.up = 0.62 * h; blend(pose, POSES.leap, 0.85 * Math.min(1, h * 2.2)); P.tilt(lerp(0.95, -0.45, q) * Math.min(1, h * 2.2)); pose.hpitch += 0.4 * low; } },
    hold: { T: 12, held: true, over: 'held', then: 'stand', say: [[0.8, 'purr'], [5, 'purr'], [9, 'purr']], pose() {} },
    // Its forehead against them, once, eyes shut.
    bump: { T: 2.3, say: [[0.9, 'purr']], pose(u, { P, pose, more, ext, k }) { const q = hill(u, 0.35, 0.80, 1.35, 1.8), hit = hill(u, 0.74, 0.84, 0.90, 1.1); ext.ahead = -0.11 * q; P.paces(0.5 * q, 0.7 * hill(u, 0.3, 0.5, 0.7, 0.9), 0.055, 1, 0, P.PHASE); blend(pose, POSES.glad, 0.8 * k); pose.hpitch -= 0.42 * q; pose.hz -= 0.026 * q + 0.018 * hit; pose.hy -= 0.010 * q; pose.pitch += 0.05 * q; pose.eye *= 1 - q; more.earL = more.earR = 0.25 * q; } },
    // After the ball, caught, and back with it.
    fetch: { T: 5.2, say: [[1.15, 'pounce'], [4.4, 'chirp']], pose(u, c) {
      const { P, pose, ext, k, way } = c, out = smooth((u - 0.45) / 1.0), back = smooth((u - 2.45) / 1.05), half = smooth((u - 0.05) / 0.45), round = smooth((u - 1.95) / 0.5), far = 0.95, go = far * (out - back); const spun = ext.turn = way * PI * (half + round); ext.ahead = go * Math.cos(spun); ext.side = -go * Math.sin(spun);      // away from them, whichever way it looks
      
      const v = hill(u, 0.45, 0.65, 1.2, 1.4) + hill(u, 2.45, 2.65, 3.2, 3.5), spins = hill(u, 0.05, 0.15, 0.4, 0.5) + hill(u, 1.95, 2.05, 2.35, 2.45); if (v > 0.01) { P.paces((out + back) * 3.4, Math.min(1, v), 0.13, 1, 0, RUNNING); pose.tpitch -= 0.2 * v; } else P.paces((half + round) * 1.8, spins, TURN_REACH, 0, way / TURN_R, P.PHASE);
      const pounce = hill(u, 1.15, 1.35, 1.4, 1.6), grab = hill(u, 1.4, 1.6, 1.8, 1.95), drop = hill(u, 3.5, 3.9, 4.0, 4.4); pose.y += 0.05 * pounce; pose.pitch -= 0.35 * pounce; blend(pose, POSES.eat, Math.max(grab, drop), 0); pose.tpitch += 0.7 * k * (u > 1.9 ? 1 : 0.2); pose.hpitch += 0.25 * smooth((u - 4.3) / 0.4);
      c.prop('ball', u < 1.6 ? 'out' : u < 3.95 ? 'mouth' : 'floor', u < 1.6 ? 1.30 * smooth(u / 1.15) : 0.33, u); } },
    stand: { T: 3.2, say: [[0.9, 'meow']], pose(u, { pose, more, k }) { const q = hill(u, 0.15, 0.85, 2.3, 2.9); blend(pose, POSES.tall, q, 0); for (let i = 0; i < 16; i++) pose.f[i] = lerp(pose.f[i], POSES.tall.f[i], q); pose.twist += 0.05 * Math.sin(u * 5) * q; pose.pitch += 0.03 * Math.sin(u * 7) * q; pose.hpitch += 0.18 * q; pose.f[1] += 0.012 * Math.sin(u * 8) * q; pose.f[5] -= 0.012 * Math.sin(u * 8) * q; more.flick = 0.14 * Math.sin(u * 5) * q; } },
    // From one hind paw to the other, front paws waving, once round.
    dance: { T: 5.2, say: [[0.6, 'trill'], [3.0, 'trill']], pose(u, { pose, ext, k, way }) {
      const q = hill(u, 0.15, 0.8, 4.4, 5.0), a = Math.sin(u * TAU * 1.1), b = Math.abs(a); blend(pose, POSES.tall, q, 0); for (let i = 0; i < 16; i++) pose.f[i] = lerp(pose.f[i], POSES.tall.f[i], q);
      ext.turn = way * TAU * smooth((u - 1.9) / 1.7) * (q > 0 ? 1 : 0); ext.up = 0.030 * (1 - b) * q; pose.mx += 0.030 * a * q; pose.hroll += 0.20 * a * q; pose.twist += 0.14 * a * q; pose.f[9] += 0.045 * Math.max(0, a) * q; pose.f[13] += 0.045 * Math.max(0, -a) * q;
      pose.f[0] -= 0.030 * q; pose.f[4] += 0.030 * q; pose.f[1] += 0.055 * a * q; pose.f[5] -= 0.055 * a * q; pose.hpitch += 0.14 * k; pose.eye *= 1 - q * smooth(Math.sin(u * 2.2) * 2 - 1); } },
    // ---- on a walk ----
    // Something flutters over its head: it follows it with its eyes and bats at it twice.
    butterfly: { T: 5.4, say: [[1.5, 'chirp'], [2.0, 'pounce'], [3.5, 'pounce']], pose(u, c) {
      const { pose, k, way, ext } = c, x = way * 0.20 * Math.sin(u * 1.7), y = 0.47 + 0.06 * Math.sin(u * 2.9), z = -0.34 - 0.05 * Math.cos(u * 1.3), leave = smooth((u - 4.0) / 1.4), q = hill(u, 1.7, 1.95, 2.2, 2.6) + hill(u, 3.2, 3.45, 3.7, 4.1), side = u < 2.8 ? 1 : 0;
      pose.hyaw += clamp(-x * 3, -0.7, 0.7) * k; pose.hpitch += 0.42 * k; blend(pose, POSES.sit, 0.0); pose.pitch += 0.55 * q; pose.y += 0.045 * q; pose.mz += 0.03 * q; ext.up = 0.03 * q; lifted(pose.f, side, q, (side ? 1 : -1) * 0.05 + x * 0.3, 0.31, -0.20, 1.1); lifted(pose.f, 1 - side, q, (side ? -1 : 1) * 0.045, 0.16, -0.15, 0); pose.tpitch += 0.4 * k; c.more.flick = 0.12 * Math.sin(u * 6) * k;
      c.prop('butterfly', 'air', [x + way * 0.9 * leave, y + 0.9 * leave, z - 0.6 * leave], u, smooth(u / 0.4) * (1 - smooth((u - 4.9) / 0.5))); } },
    roll: { T: 3.6, say: [[0.9, 'purr']], pose(u, { pose, ext, k, way }) { const q = smooth((u - 0.6) / 2.0), on = hill(u, 0.5, 1.0, 2.2, 2.75); blend(pose, POSES.loaf, k); blend(pose, POSES.belly, on); ext.roll = way * TAU * q; ext.side = -way * 0.30 * Math.sin(PI * q) * 0.6; ext.up = 0.034 * on; pose.hroll -= way * 0.5 * Math.sin(TAU * q) * on; for (let i = 0; i < 4; i++) pose.f[i * 4 + 1] += 0.02 * Math.sin(u * 7 + i * 1.7) * on; pose.eye *= 1 - 0.95 * on; } },
    // Before a picture: the head to one side, then to the other.
    admire: { T: 5.0, over: 'sit', then: 'sit', say: [[2.6, 'chirp']], pose(u, { pose, more, k }) { pose.hroll += (0.34 * hill(u, 0.8, 1.3, 2.1, 2.6) - 0.34 * hill(u, 2.7, 3.2, 4.0, 4.5)) * k; pose.hy += 0.012 * k; pose.hz -= 0.010 * k; more.earL = more.earR = -0.12 * k; more.flick = 0.12 * Math.sin(u * 1.8) * k; } },
    // Nose to nose with another cat.
    hello: { T: 2.8, say: [[0.5, 'trill']], pose(u, { pose, more, k }) { const q = hill(u, 0.4, 0.9, 1.7, 2.2), s = Math.sin(u * 20) * q; blend(pose, POSES.glad, k); pose.hz -= 0.034 * q; pose.hy -= 0.018 * q; pose.hpitch += 0.05 * q + 0.03 * s; pose.eye *= 1 - hill(u, 1.1, 1.3, 1.5, 1.7); more.flick = 0.06 * Math.sin(u * 5) * k; } },
    // It has found something: sniffs, scrapes with both paws, and looks up proudly.
    find: { T: 4.4, say: [[1.2, 'pounce'], [3.0, 'meow']], pose(u, { pose, more, k }) { const q = hill(u, 0.1, 0.6, 2.4, 2.9), dig = hill(u, 1.0, 1.2, 2.2, 2.4), a = Math.sin(u * TAU * 2.6); blend(pose, POSES.eat, q, 0); pose.hpitch += 0.05 * Math.sin(u * 21) * q * (1 - dig); for (const i of [0, 1]) { const s = (i ? 1 : -1) * a * dig; pose.f[i * 4 + 1] += 0.030 * Math.max(0, s); pose.f[i * 4 + 2] -= 0.030 * dig + 0.040 * s; pose.f[i * 4 + 3] += 0.5 * s; } pose.tpitch += (0.5 * q + 0.8 * smooth((u - 2.7) / 0.5)) * k; pose.hpitch += 0.30 * smooth((u - 2.8) / 0.5) * k; more.flick = 0.10 * Math.sin(u * 7) * k; } },
    // A scent (js/hall-cat-nose.js): the nose along the floor to one side and the other, then up, ears and tail up as well: over there.
    sniff: { T: 3.0, say: [[2.15, 'chirp']], pose(u, { pose, more, k }) { const q = hill(u, 0.1, 0.55, 1.75, 2.2), up = hill(u, 1.95, 2.3, 2.7, 3.0); blend(pose, POSES.eat, q, 0); pose.hpitch += 0.045 * Math.sin(u * 24) * q + 0.24 * up; pose.hyaw += 0.42 * Math.sin((u - 0.35) * 3.9) * q; pose.hy += 0.020 * q + 0.010 * up; pose.hz -= 0.012 * up; pose.tpitch += 0.7 * k; more.earL = more.earR = -0.14 * up; more.flick = 0.09 * Math.sin(u * 9) * k; } },
    // ---- with another cat ----
    // Side by side: a little toward the other one, the tail up behind and swaying, eyes half shut.
    tails: { T: 6.2, over: 'sit', then: 'sit', say: [[1.2, 'purr']], pose(u, { pose, more, k, way }) { const q = hill(u, 0.2, 1.1, 5.2, 6.0), a = Math.sin(u * 2.3), late = Math.sin(u * 2.3 - 0.9); pose.hroll -= way * 0.24 * q; pose.hyaw -= way * 0.16 * q; pose.twist -= way * 0.05 * q; pose.tyaw = lerp(pose.tyaw, 0.42 * a, q); pose.tpitch = lerp(pose.tpitch, 1.05, q); pose.tcy = lerp(pose.tcy, 0.10 * late, q); pose.tcp = lerp(pose.tcp, 0.04, q); pose.tip = lerp(pose.tip, -0.10, q); pose.eye *= 1 - 0.95 * hill(u, 2.0, 2.5, 4.2, 4.7); more.flick *= 1 - q; } },
    // One paw at what lies before it.
    tap: { T: 1.0, over: 'sit', then: 'sit', pose(u, { pose, k, way, S }) { const q = hill(u, 0.08, 0.30, 0.40, 0.75), j = way < 0 ? 0 : 1; lifted(pose.f, j, q, (j ? 1 : -1) * 0.026, 0.050, -0.235, 0.35); pose.pitch -= 0.14 * q; pose.hpitch -= 0.10 * k; pose.hz -= 0.014 * q; } },
    // Paw play: up they go, left and right, and it leans back from the other's.
    pat: { T: 3.4, over: 'sit', then: 'sit', say: [[0.6, 'chirp'], [2.2, 'chirp']], pose(u, { pose, more, k, way, S }) {
      const q = hill(u, 0.25, 0.6, 2.7, 3.2), a = Math.sin(u * TAU * 0.95) * way; pose.pitch += 0.16 * q; pose.y += 0.018 * q; for (const j of [0, 1]) { const up = Math.max(0, j ? a : -a); lifted(pose.f, j, q * (0.35 + 0.65 * up), (j ? 1 : -1) * 0.040, 0.10 + 0.105 * up + 0.6 * S.leg, -0.135 - 0.085 * up, 0.5 * up); }
      pose.hz += 0.016 * Math.abs(a) * q; pose.hroll += 0.12 * a * q; pose.hpitch += 0.12 * k; more.earL = more.earR = 0.14 * Math.abs(a) * q; more.flick = 0.16 * Math.sin(u * 6) * k; } },
    // Low, its hindquarters swinging: now!
    wiggle: { T: 1.5, say: [[1.15, 'chirp']], pose(u, { pose, more, k }) { blend(pose, POSES.crouch, k); pose.twist += 0.11 * Math.sin(u * 21) * hill(u, 0.35, 0.6, 1.1, 1.35); pose.pitch -= 0.12 * k; pose.hpitch += 0.30 * k; more.flick = 0.16 * Math.sin(u * 12) * k; } },
    lapsit: { T: 14, held: true, over: 'curl', then: 'curl', say: [[1.2, 'purr'], [6, 'purr'], [10.5, 'purr']], pose() {} },
    // ---- habits: tricks that take weeks (js/hall-cat-plan.js, from 'wait' on) ----
    // Very upright, treading a little, its head to one side and the other: there you are.
    wait: { T: 3.6, over: 'sit', then: 'sit', say: [[1.7, 'meow']], pose(u, { pose, more, k }) { pose.pitch += 0.11 * k; pose.y += 0.004 * k; pose.hy += 0.012 * k; pose.hpitch += 0.20 * k; pose.hroll += 0.28 * hill(u, 0.5, 0.8, 1.4, 1.7) - 0.28 * hill(u, 2.0, 2.3, 2.9, 3.2); const w = hill(u, 0.2, 0.5, 1.3, 1.6); for (const i of [0, 1]) pose.f[i * 4 + 1] += 0.016 * Math.max(0, Math.sin(u * 8 + i * PI)) * w; more.earL = more.earR = -0.10 * k; more.flick = 0.20 * Math.max(0, Math.sin(u * 4.6)) * k; } },
    // Its eyes close slowly and open again, twice: that is how a cat says it.
    blink: { T: 4.8, over: 'sit', then: 'sit', say: [[2.9, 'purr']], pose(u, { pose, more, k }) { const s = Math.max(hill(u, 0.5, 1.4, 1.8, 2.5), hill(u, 2.8, 3.5, 3.9, 4.5)); pose.eye = 1 - s; pose.hpitch += (0.17 - 0.07 * s) * k; pose.hroll += 0.09 * k; more.flick = 0.05 * Math.sin(u * 1.6) * k; } },
    // Beside a leg, leaning on it, its tail right round it.
    tailhug: { T: 5.2, side: 1.45, say: [[0.6, 'purr'], [3.0, 'purr']], pose(u, { P, pose, more, ext, k, way }) {
      const q = hill(u, 0.5, 1.4, 4.3, 5.0), a = Math.sin(u * 1.9); blend(pose, POSES.glad, 0.8 * k); ext.side = -way * 0.045 * q; pose.bend += way * -0.22 * q; pose.hroll += way * -0.30 * q; pose.hyaw += way * -0.30 * hill(u, 1.4, 1.9, 3.4, 4.0); pose.hpitch += 0.16 * q;
      pose.tyaw = lerp(pose.tyaw, way * 1.05 + 0.05 * a, q); pose.tcy = lerp(pose.tcy, way * 0.27, q); pose.tpitch = lerp(pose.tpitch, 0.34, q); pose.tcp = lerp(pose.tcp, 0.02 + 0.015 * a, q); pose.tip = lerp(pose.tip, 0, q); more.flick *= 1 - q; pose.eye *= 1 - hill(u, 1.6, 2.1, 3.6, 4.2); } },
    // Its cheek against them, this side and that.
    nuzzle: { T: 4.0, say: [[0.5, 'purr']], pose(u, { P, pose, more, ext, k }) { const q = hill(u, 0.3, 0.8, 3.2, 3.8), a = Math.sin((u - 0.6) * TAU / 1.45) * q; ext.ahead = -0.10 * q; P.paces(0.5 * q, 0.7 * hill(u, 0.2, 0.4, 0.7, 0.9), 0.055, 1, 0, P.PHASE); blend(pose, POSES.glad, 0.9 * k); pose.hroll += 0.52 * a; pose.hyaw += 0.30 * a; pose.hx += 0.022 * a; pose.hz -= 0.028 * q; pose.hpitch += 0.12 * q; pose.twist += 0.05 * a; pose.eye *= 1 - q; more.earL = more.earR = 0.18 * q; more.flick = 0.06 * Math.sin(u * 4) * k; } },
    // A song: up goes the chin, and it means every note.
    sing: { T: 5.6, over: 'sit', then: 'sit', say: [[0.35, 'trill'], [1.25, 'meow'], [2.45, 'meow'], [3.65, 'meow'], [4.7, 'trill']], pose(u, { pose, more, k }) { const q = hill(u, 0.2, 0.8, 4.6, 5.3), open = hill(u, 1.2, 1.4, 1.65, 1.9) + hill(u, 2.4, 2.6, 2.85, 3.1) + hill(u, 3.6, 3.85, 4.3, 4.6), a = Math.sin(u * 2.6); pose.pitch += 0.08 * q; pose.hpitch += (0.24 + 0.24 * open) * q; pose.hy += 0.012 * q; pose.mouth = 0.70 * open; pose.eye *= 1 - Math.min(1, open * 1.2); pose.twist += 0.07 * a * q; pose.hroll += 0.17 * a * q; more.earL = more.earR = 0.10 * open; more.flick = 0.18 * Math.sin(u * 5.2) * q; } },
    // Paws before its eyes: now you cannot see me. And there it is again!
    hide: { T: 4.6, say: [[2.5, 'trill']], pose(u, { pose, more, ext, k }) {
      const q = hill(u, 0.15, 0.7, 2.25, 2.55), r = hill(u, 2.4, 2.65, 3.5, 4.2), h = hill(u, 2.40, 2.56, 2.60, 2.82), w = Math.sin(u * 17) * hill(u, 1.2, 1.4, 2.0, 2.2); blend(pose, POSES.loaf, q); pose.hpitch -= 0.20 * q; pose.hy -= 0.012 * q; pose.twist += 0.05 * w;
      for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * 0.050, pose.y + pose.hy - 0.012, -0.316, 1.25); pose.eye *= 1 - q; more.earL = more.earR = 0.25 * q - 0.18 * r; blend(pose, POSES.glad, 0.9 * r, 0); ext.up = 0.075 * h; pose.hpitch += 0.24 * r; more.flick = 0.16 * Math.sin(u * 9) * (r + 0.6 * q) * k; } },
    // Down on somebody's foot, and asleep.
    doze: { T: 3.2, over: 'sleep', then: 'sleep', say: [[0.5, 'purr'], [2.3, 'purr']], pose(u, { pose }) { const s = hill(u, 1.1, 1.8, 2.0, 2.9); pose.fat += 0.05 * s; pose.hy += 0.006 * s; } },
    // Up on its hind legs, both paws round them, its cheek on them.
    hug: { T: 5.2, say: [[0.7, 'purr'], [3.1, 'purr']], pose(u, { pose, more, ext, k }) {
      const q = hill(u, 0.15, 0.85, 4.2, 5.0), a = Math.sin(u * 5.5) * hill(u, 1.6, 1.9, 3.4, 3.8); blend(pose, POSES.tall, q, 0); for (let i = 0; i < 16; i++) pose.f[i] = lerp(pose.f[i], POSES.tall.f[i], q); ext.ahead = -0.115 * q; pose.pitch -= 0.10 * q;
      for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * 0.088, 0.325 + 0.014 * (i ? a : -a), -0.212, 0.15); pose.hroll += 0.36 * q; pose.hz -= 0.022 * q; pose.hy -= 0.008 * q; pose.eye *= 1 - hill(u, 0.9, 1.4, 3.8, 4.3); more.earL = more.earR = 0.14 * q; more.flick = 0.08 * Math.sin(u * 3) * k; } },
    // ---- its hidden nature ----
    // funny: whose tail is that? Three times round after it, and then the world goes on turning.
    chase: { T: 5.4, say: [[0.25, 'chirp'], [1.1, 'trill'], [3.55, 'pounce'], [4.5, 'chirp']], pose(u, { P, pose, more, ext, way }) {
      const see = hill(u, 0.1, 0.45, 0.8, 1.1), q = smooth((u - 0.8) / 2.7), v = hill(u, 0.8, 1.3, 3.0, 3.5), d = smooth((u - 3.5) / 0.5), w = Math.sin((u - 3.5) * 6.2) * d * (1 - smooth((u - 4.4) / 0.9)); ext.turn = way * TAU * 3 * q; if (v > 0.01) P.paces(q * 9.6, v, TURN_REACH * 1.25, 0, way / TURN_R, P.PHASE);
      pose.bend += way * (0.8 * see + 1.15 * v); pose.hyaw += way * (0.75 * see + 0.55 * v); pose.tcy -= way * (0.10 * see + 0.20 * v); pose.tpitch -= 0.35 * (see + v); if (d) { blend(pose, POSES.sit, d, 0); stepTo(pose, POSES.sit, (u - 3.5) / 0.6); } pose.hroll += 0.42 * w; pose.hx += 0.020 * w; pose.twist += 0.10 * w; pose.eye *= 1 - 0.55 * hill(u, 3.5, 3.8, 4.5, 4.9); more.earL = 0.2 * w; more.earR = -0.2 * w; } },
    // shy: low behind them, and out comes a head, twice.
    peek: { T: 4.6, say: [[3.2, 'meow']], pose(u, { pose, more, k, way }) { const p = hill(u, 0.6, 1.1, 1.6, 1.8) + hill(u, 2.4, 3.0, 3.9, 4.4); blend(pose, POSES.crouch, 0.8 * k, 0.8 * k); pose.mx += way * 0.045 * p; pose.bend -= way * 0.45 * p; pose.hx += way * 0.040 * p; pose.hroll += way * 0.34 * p; pose.hy += 0.016 * p; pose.hpitch += (0.10 + 0.16 * p) * k; pose.ears += 0.40 * (1 - p) * k; pose.eye = Math.max(pose.eye, p); pose.tpitch -= 0.15 * k; more.flick = 0.04 * Math.sin(u * 5) * k; } },
    // brave: chest out, tail up like a flag, left, right, left.
    march: { T: 4.0, say: [[0.4, 'trill'], [2.7, 'meow']], pose(u, { pose, more, k }) { const m = hill(u, 0.3, 0.6, 2.4, 2.7), a = Math.sin(u * TAU * 1.35); blend(pose, POSES.glad, k); pose.tpitch = lerp(pose.tpitch, 1.48, k); pose.tcp = lerp(pose.tcp, 0, k); pose.tip = lerp(pose.tip, 0, k); pose.pitch += 0.10 * k; pose.hpitch += 0.26 * k; pose.hy += 0.012 * k; for (let i = 0; i < 4; i++) { const up = Math.max(0, (i === 0 || i === 3 ? a : -a)) * m; pose.f[i * 4 + 1] += (i < 2 ? 0.065 : 0.034) * up; pose.f[i * 4 + 2] -= (i < 2 ? 0.026 : 0) * up; pose.f[i * 4 + 3] += (i < 2 ? -0.5 : 0) * up; } pose.y += 0.006 * Math.abs(a) * m; pose.hyaw += 0.50 * (hill(u, 2.5, 2.7, 3.0, 3.2) - hill(u, 3.1, 3.3, 3.6, 3.8)); more.flick *= 1 - k; } },
    // greedy: it smells it, it wants it, both paws up: please!
    beg: { T: 4.4, over: 'sit', then: 'sit', say: [[0.9, 'meow'], [2.8, 'meow']], pose(u, { pose, more, k, S }) { const s = hill(u, 0, 0.2, 0.7, 0.9), q = hill(u, 0.7, 1.1, 3.4, 3.9), a = Math.sin(u * TAU * 1.5), lick = hill(u, 3.4, 3.6, 3.7, 3.9) + hill(u, 3.9, 4.05, 4.1, 4.3); pose.hpitch += 0.22 * k + 0.04 * Math.sin(u * 24) * s; pose.hz -= 0.014 * s; pose.pitch += 0.22 * q; pose.y += 0.026 * q; for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * 0.034, 0.215 + 0.6 * S.leg + 0.026 * a, -0.185 - 0.012 * a, 0.35 + 0.35 * a); pose.hroll += 0.12 * Math.sin(u * 3) * q; pose.eye = Math.max(pose.eye, q); pose.mouth = Math.max(pose.mouth, 0.30 * lick); more.earL = more.earR = -0.14 * k; more.flick = 0.14 * Math.sin(u * 8) * k; } },
    // calm: first of all, a yawn.
    yawn: { T: 4.2, over: 'sit', then: 'sit', pose(u, { P, pose, more, k }) { const h = hill(u, 0.4, 1.3, 2.2, 2.9); P.yawn(h); pose.hpitch += 0.08 * h; pose.pitch += 0.06 * h; pose.eye *= 1 - 0.6 * hill(u, 2.7, 3.0, 3.6, 4.0); pose.hy -= 0.012 * hill(u, 2.8, 3.2, 3.6, 4.1); more.flick = 0.03 * Math.sin(u * 2) * k; } },
    // ---- in its favourite place ----
    // window: up on its hind legs at the sill, its tail sweeping the room.
    sill: { T: 6.4, say: [[1.3, 'chirp'], [4.0, 'chirp']], pose(u, { pose, more, ext, k }) { const q = hill(u, 0.15, 0.9, 5.4, 6.2), b = Math.max(0, Math.sin(u * 9)) * (hill(u, 1.2, 1.3, 1.7, 1.9) + hill(u, 3.9, 4.0, 4.4, 4.6)); blend(pose, POSES.tall, q, 0); for (let i = 0; i < 16; i++) pose.f[i] = lerp(pose.f[i], POSES.tall.f[i], q); pose.y += (0.012 + 0.012 * b) * q; for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * 0.082, 0.365, -0.165, 1.25); pose.hpitch += 0.16 * q; pose.hy += 0.012 * q; pose.hyaw += 0.55 * Math.sin((u - 1.8) * 1.5) * hill(u, 1.8, 2.3, 3.6, 4.0); pose.tpitch = lerp(pose.tpitch, -0.35, q); pose.tyaw += 0.75 * Math.sin(u * 2.1) * q; pose.mouth = 0.25 * b; more.earL = more.earR = -0.12 * q; } },
    // high: all of this is mine. A look down to one side, to the other, and up goes the chin.
    survey: { T: 6.8, over: 'watch', then: 'watch', say: [[4.9, 'chirp']], pose(u, { pose, more, k }) { const q = hill(u, 0.3, 0.9, 4.2, 4.7), p = hill(u, 4.5, 5.0, 6.0, 6.6); pose.hyaw = lerp(pose.hyaw, 0.95 * Math.sin((u - 0.6) * 1.65), q); pose.hpitch -= 0.42 * q; pose.hz -= 0.018 * q; pose.hpitch += 0.34 * p; pose.pitch += 0.08 * p; pose.hy += 0.014 * p; pose.eye *= 1 - 0.9 * hill(u, 5.0, 5.3, 5.9, 6.3); more.flick = 0.20 * Math.sin(u * 1.9) * k; } },
    // sun: down on its side, as long as it goes, down to the last toe.
    bask: { T: 8.0, then: 'sleep', say: [[1.5, 'purr'], [4.4, 'purr']], pose(u, { pose, more, ext, k, way }) {
      const q = hill(u, 0.5, 1.4, 6.6, 7.6), s = hill(u, 2.2, 3.2, 4.2, 5.2) + 0.7 * hill(u, 5.2, 5.7, 6.0, 6.5), t = Math.sin(u * 40) * s; blend(pose, POSES.loaf, k); blend(pose, POSES.belly, q); ext.roll = way * (1.52 * q + 0.10 * s); ext.up = 0.012 * q; ext.side = -way * 0.04 * q; pose.bend += way * (0.10 - 0.75 * s) * q; pose.long += 0.13 * s; pose.hroll -= way * 0.95 * q; pose.hpitch += (0.30 * s - 0.15) * q; pose.hy += 0.020 * q;
      for (let i = 0; i < 4; i++) { const front = i < 2; pose.f[i * 4 + 2] += (front ? -0.105 : 0.095) * s + 0.0015 * t; pose.f[i * 4 + 1] += 0.012 * Math.sin(u * 1.6 + i) * q; pose.f[i * 4 + 3] += (front ? 0.4 : -0.3) * s; } pose.eye *= 1 - q; more.flick = 0.07 * Math.sin(u * 1.7) * q; } },
    // bench: flat out, a paw hanging down over the edge.
    sprawl: { T: 6.6, over: 'sleep', then: 'sleep', say: [[1.0, 'purr'], [4.0, 'purr']], pose(u, { pose, more, ext, k, way }) { const q = hill(u, 0.3, 1.0, 5.8, 6.5), j = way < 0 ? 0 : 1, a = Math.sin(u * 2.4); ext.ahead = -0.070 * q; lifted(pose.f, j, q, (j ? 1 : -1) * 0.062, -0.105 + 0.006 * a, -0.225 - 0.016 * a, -0.95); pose.hroll += way * 0.12 * q; pose.eye = 1 - Math.max(hill(u, 1.6, 2.6, 9, 10), 1 - k); pose.fat += 0.03 * q; pose.tyaw = lerp(pose.tyaw, 0.35 * Math.sin(u * 1.4), q); more.flick = 0.10 * Math.sin(u * 1.4) * q; } },
    // flowers: ah… ah… choo!
    scent: { T: 5.4, say: [[3.35, 'chirp']], pose(u, { pose, more, ext, k }) { const q = hill(u, 0.2, 0.8, 2.5, 2.9), up = hill(u, 2.6, 3.15, 3.25, 3.36), choo = hill(u, 3.28, 3.38, 3.50, 3.95), w = Math.sin(u * 30) * hill(u, 3.9, 4.0, 4.4, 4.7); blend(pose, POSES.glad, 0.6 * k); pose.hz -= 0.030 * q; pose.hpitch += 0.05 * Math.sin(u * 20) * q + 0.14 * q + 0.48 * up - 0.62 * choo; pose.hroll += 0.14 * Math.sin(u * 2.1) * q + 0.32 * w; pose.hz -= 0.022 * choo; pose.y -= 0.014 * choo; ext.ahead = 0.018 * choo; pose.eye *= 1 - Math.max(0.95 * hill(u, 1.0, 1.4, 2.3, 2.7), choo, 0.7 * up); pose.mouth = 0.45 * up + 0.2 * choo; pose.ears += 0.6 * choo; more.flick = 0.08 * Math.sin(u * 4) * k; } },
    // shade: on its back, and a leaf comes down.
    dapple: { T: 6.8, say: [[1.3, 'purr'], [2.9, 'chirp'], [4.0, 'chirp']], pose(u, c) {
      const { pose, more, ext, k, way } = c, q = hill(u, 0.5, 1.3, 5.7, 6.5), hit = hill(u, 2.7, 2.9, 3.0, 3.3) + hill(u, 3.8, 4.0, 4.1, 4.4), fall = clamp((u - 1.0) / 4.4, 0, 1), x = 0.11 * Math.sin(u * 2.4), y = lerp(0.80, 0.30, Math.min(1, fall * 1.5)) + 0.13 * hill(u, 2.95, 3.2, 3.3, 3.8) + 0.10 * hill(u, 4.05, 4.3, 4.4, 4.9); blend(pose, POSES.loaf, k); blend(pose, POSES.belly, q); ext.roll = way * 2.75 * q; ext.up = 0.030 * q; ext.side = -way * 0.05 * q; pose.hroll -= way * 2.30 * q; pose.hpitch -= 0.55 * q; pose.hy += 0.012 * q; pose.bend += 0.25 * Math.sin(u * 2.4) * q;
      for (const i of [0, 1]) { pose.f[i * 4 + 1] -= (0.045 + 0.075 * (i ? hit : 0.6 * hit)) * q; pose.f[i * 4] += 0.030 * Math.sin(u * 2.4 + i) * q; } for (const i of [2, 3]) pose.f[i * 4 + 1] += 0.016 * Math.sin(u * 4 + i * 2) * q; more.flick = 0.12 * Math.sin(u * 3) * q; c.prop('leaf', 'air', [x, u > 5.4 ? Math.max(0.03, 0.30 - (u - 5.4) * 0.4) : y, -0.10 - 0.16 * smooth((u - 4.9) / 1.2)], u, smooth((u - 1.0) / 0.4) * (1 - smooth((u - 6.3) / 0.4))); } },
    // sea: its nose in the wind.
    breeze: { T: 6.4, over: 'watch', then: 'sit', say: [[4.6, 'meow']], pose(u, { pose, more, k }) { const g = (0.6 + 0.4 * Math.sin(u * 1.7)) * k; pose.hpitch += (0.20 + 0.05 * Math.sin(u * 17) * hill(u, 0.6, 0.8, 1.5, 1.8)) * k; pose.hz -= 0.012 * k; pose.eye *= 1 - 0.72 * hill(u, 1.6, 2.2, 4.2, 4.7); pose.ears += 0.38 * g; more.earL = 0.13 * Math.sin(u * 15) * g; more.earR = 0.13 * Math.sin(u * 15 + 0.8) * g; pose.tpitch += 0.34 * k; pose.tyaw = lerp(pose.tyaw, 0.55 + 0.22 * Math.sin(u * 3.1), 0.8 * k); pose.tcy = lerp(pose.tcy, 0.06 * Math.sin(u * 3.1 - 0.8), 0.8 * k); pose.hroll += 0.07 * Math.sin(u * 1.3) * k; } },
    // art: it would so like to touch it. It does not.
    wonder: { T: 6.8, over: 'sit', then: 'sit', say: [[1.6, 'chirp'], [4.8, 'purr']], pose(u, { pose, more, k, S }) { const t = hill(u, 0.5, 0.9, 1.5, 1.9), p = hill(u, 1.9, 2.5, 3.6, 4.2), end = hill(u, 4.4, 4.9, 6.0, 6.6); pose.hroll += 0.34 * t - 0.16 * p; pose.hz -= 0.016 * (t + p); pose.pitch += 0.10 * p; pose.y += 0.010 * p; lifted(pose.f, 1, p, 0.040, 0.205 + S.leg + 0.006 * Math.sin(u * 7) * p, -0.235, 0.75); pose.hpitch += 0.10 * k + 0.10 * end; pose.eye *= 1 - 0.95 * hill(u, 4.8, 5.3, 6.0, 6.4); more.earL = more.earR = -0.12 * (t + p); more.flick = 0.10 * Math.sin(u * 1.6) * k; } },
    // ---- under its favourite sky ----
    // clear: what a day! Off all fours at once, this way and that.
    prance: { T: 4.4, say: [[0.2, 'trill'], [1.55, 'pounce'], [2.65, 'pounce'], [3.7, 'chirp']], pose(u, { pose, more, ext, k, way }) { const v = clamp((u - 0.45) / 1.1, 0, 3), n = Math.floor(v), x = v - n, h = v < 3 ? 4 * x * (1 - x) : 0, s = (n % 2 ? -1 : 1) * way; blend(pose, POSES.glad, k); ext.up = 0.21 * h; ext.turn = way * 0.6 * [smooth(x), 1 - 2 * smooth(x), smooth(x) - 1, 0][n]; pose.arch += 0.55 * h; pose.bend += s * 0.35 * h; pose.hroll += s * 0.18 * h; for (let i = 0; i < 4; i++) { pose.f[i * 4 + 1] += 0.022 * h; pose.f[i * 4 + 3] -= 0.6 * h; pose.f[i * 4 + 2] += (i < 2 ? 0.022 : -0.022) * h; } pose.y -= 0.018 * (v > 0 && v < 3 ? 1 - h : 0) * k; pose.hpitch += 0.16 * k; more.flick = 0.10 * Math.sin(u * 14) * k; } },
    // petals: one sits down on the tip of its nose.
    catch: { T: 6.2, over: 'sit', then: 'sit', say: [[0.8, 'chirp'], [4.3, 'chirp'], [5.0, 'trill']], pose(u, c) {
      const { pose, more, k } = c, down = clamp((u - 0.2) / 2.2, 0, 1), on = u >= 2.4 && u < 4.25, off = smooth((u - 4.25) / 1.0), x = 0.16 * Math.sin(u * 2.6) * (1 - down), look = 1 - smooth((u - 2.2) / 0.3), choo = hill(u, 4.18, 4.28, 4.38, 4.8); pose.hyaw += clamp(-x * 3, -0.6, 0.6) * look; pose.hpitch += (0.46 * (1 - down) + 0.16) * k * look + 0.10 * (on ? 1 : 0) + 0.30 * hill(u, 3.8, 4.1, 4.15, 4.28) - 0.45 * choo; pose.hroll += 0.10 * Math.sin(u * 9) * hill(u, 2.7, 2.9, 3.5, 3.8); pose.eye = u < 2.4 || u > 4.8 ? pose.eye : 1 - 0.45 * hill(u, 2.4, 2.6, 3.8, 4.0) - 0.5 * choo; more.earL = more.earR = -0.16 * hill(u, 2.4, 2.5, 3.8, 4.1) + 0.3 * choo; more.flick = 0.14 * Math.sin(u * 3) * k;
      if (on) c.prop('petal', 'nose', 0, u); else c.prop('petal', 'air', u < 2.4 ? [x, lerp(0.86, 0.375, down), -0.31 - 0.03 * Math.sin(u * 2)] : [0.35 * off, 0.38 + 0.34 * Math.sin(PI * 0.6 * off), -0.36 - 0.4 * off], u, smooth(u / 0.4) * (1 - smooth((u - 4.9) / 0.4))); } },
    // rain: into every puddle, and then a good shake.
    splash: { T: 5.2, say: [[0.3, 'chirp'], [1.0, 'pounce'], [1.7, 'pounce'], [2.4, 'pounce'], [4.6, 'trill']], pose(u, { pose, more, ext, k, way }) { const q = hill(u, 0.3, 0.6, 2.8, 3.1), a = Math.sin((u - 0.45) * TAU / 1.4), s = Math.sin(u * 42) * hill(u, 3.1, 3.4, 4.1, 4.5); blend(pose, POSES.glad, 0.6 * k); pose.pitch += 0.10 * q; for (const i of [0, 1]) { const up = Math.max(0, i ? a : -a) * q; pose.f[i * 4 + 1] += 0.115 * up; pose.f[i * 4 + 2] -= 0.060 * up; pose.f[i * 4 + 3] += 0.4 * up; } pose.twist += 0.09 * a * q + 0.10 * s; pose.hpitch += 0.06 * q; pose.hroll += 0.10 * a * q - 0.34 * s; pose.bend += 0.12 * s; pose.tyaw += 0.35 * s; ext.up = 0.012 * Math.abs(a) * q; pose.eye *= 1 - hill(u, 3.1, 3.3, 4.2, 4.5); pose.ears += 0.4 * hill(u, 3.1, 3.3, 4.2, 4.5); more.flick = 0.12 * Math.sin(u * 8) * k; } },
    // dusk: one long note for the sun that goes down.
    glow: { T: 7.0, over: 'watch', then: 'sit', say: [[2.3, 'meow'], [4.2, 'purr']], pose(u, { pose, more, k }) { const n = hill(u, 2.2, 2.6, 3.3, 3.8), a = Math.sin(u * 1.5); pose.hroll += 0.16 * a * k; pose.twist += 0.05 * a * k; pose.hpitch += 0.12 * k + 0.30 * n; pose.mouth = 0.65 * n; pose.eye *= 1 - Math.max(n, 0.85 * hill(u, 4.2, 4.8, 6.0, 6.6)); pose.tyaw = lerp(pose.tyaw, 0.45 * Math.sin(u * 1.5 - 0.6), 0.9 * k); pose.tpitch = lerp(pose.tpitch, 0.85, 0.9 * k); pose.tcp = lerp(pose.tcp, 0.05, 0.9 * k); pose.tcy = lerp(pose.tcy, 0.05 * a, 0.9 * k); more.flick *= 1 - k; } },
    // stars: up on its toes for one of them.
    wish: { T: 6.4, then: 'sit', say: [[1.2, 'meow'], [3.0, 'chirp']], pose(u, { pose, more, k }) { const q = hill(u, 0.4, 1.1, 3.9, 4.6), r = hill(u, 1.3, 1.6, 2.0, 2.4) + hill(u, 2.7, 3.0, 3.4, 3.8), end = smooth((u - 4.5) / 0.6); blend(pose, POSES.tall, q, 0); for (let i = 0; i < 16; i++) pose.f[i] = lerp(pose.f[i], POSES.tall.f[i], q); if (end) { blend(pose, POSES.sit, end, 0); stepTo(pose, POSES.sit, (u - 4.5) / 0.7); } for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * (0.128 - 0.02 * r), 0.40 + 0.085 * r * (i ? 1 : 0.4), -0.085, 0.2); pose.y += 0.014 * r * q; pose.hpitch += 0.46 * Math.max(q, 0.7 * end * (1 - smooth((u - 5.9) / 0.5))); pose.twist += 0.05 * Math.sin(u * 5) * q; pose.eye = Math.max(pose.eye * (1 - 0.95 * hill(u, 5.0, 5.4, 5.9, 6.2)), q); more.flick = 0.12 * Math.sin(u * 4) * k; } },
    // ---- with any cat ----
    // One petal after another: up after it, up again, and it has slipped away.
    petals: { T: 5.0, say: [[1.1, 'pounce'], [2.6, 'pounce'], [3.7, 'chirp']], pose(u, c) {
      const { pose, k, way, ext } = c, second = u > 1.95, v = second ? u - 1.95 : u, fall = clamp(v / 1.3, 0, 1), x = way * (second ? -1 : 1) * (0.10 + 0.10 * Math.sin(v * 3)), y = lerp(0.82, 0.44, fall), away = smooth((v - 1.15) / 0.7), q = hill(u, 0.85, 1.1, 1.25, 1.6) + hill(u, 2.8, 3.05, 3.2, 3.6), low = hill(u, 0.45, 0.75, 0.85, 1.0) + hill(u, 2.3, 2.65, 2.8, 2.95); blend(pose, POSES.crouch, 0.8 * low); pose.hyaw += clamp(-x * 3, -0.7, 0.7) * k * (1 - away); pose.hpitch += 0.40 * k * (1 - 0.6 * away); pose.pitch += 0.75 * q; pose.y += 0.050 * q; pose.mz += 0.03 * q; ext.up = 0.13 * q; pose.twist += 0.06 * Math.sin(u * 22) * low;
      for (const i of [0, 1]) lifted(pose.f, i, q, (i ? 1 : -1) * 0.050 + x * 0.25, 0.34, -0.20, 1.0); pose.tpitch += 0.4 * k; c.more.flick = 0.14 * Math.sin(u * 7) * k; c.prop('petal', 'air', [x + way * 0.5 * away * (second ? -1 : 1), y - 0.36 * away, -0.32 - 0.25 * away], u, smooth(v / 0.3) * (1 - smooth((v - 1.6) / 0.25))); } },
    // Wet: from its ears down to its tail.
    shake: { T: 1.8, say: [[1.4, 'chirp']], pose(u, { pose, more, k }) { const a = hill(u, 0.15, 0.3, 0.8, 1.1), b = hill(u, 0.35, 0.5, 1.1, 1.4), s = Math.sin(u * 44), t = Math.sin(u * 44 - 1.6); pose.hroll += 0.42 * s * a; pose.twist += 0.11 * t * b; pose.bend += 0.16 * t * b; pose.tyaw += 0.45 * t * b; pose.y -= 0.010 * b; pose.eye *= 1 - a; pose.ears += 0.5 * a; pose.hpitch -= 0.10 * a; more.flick *= 1 - k; } },
    // ---- at a toy ----
    swat: { T: 0.95, pose(u, { pose, more, ext, k, way, high }) { const q = hill(u, 0.06, 0.26, 0.38, 0.75), j = way < 0 ? 0 : 1; pose.pitch += (0.12 + 0.70 * high) * q; pose.y += 0.055 * high * q; pose.mz += 0.024 * high * q; lifted(pose.f, j, q, (j ? 1 : -1) * 0.030, 0.07 + 0.32 * high, -0.235, 0.4 + 0.6 * high); lifted(pose.f, 1 - j, q * high, (j ? -1 : 1) * 0.045, 0.16 * high, -0.150, 0); pose.hz -= 0.012 * q; pose.tpitch += 0.3 * k; more.flick = 0.16 * Math.sin(u * 13) * k; } },
    // Down it goes, up in a bow, and on it with both paws.
    grab: { T: 1.5, say: [[0.66, 'pounce']], pose(u, { P, pose, more, ext }) { const low = hill(u, 0, 0.22, 0.32, 0.44), x = clamp((u - 0.34) / 0.36, 0, 1), h = 4 * x * (1 - x), hold = hill(u, 0.62, 0.72, 1.15, 1.45); blend(pose, POSES.crouch, low); pose.twist += 0.08 * Math.sin(u * 34) * low; ext.up = 0.17 * h; ext.ahead = -0.30 * smooth(x); blend(pose, POSES.leap, 0.8 * h); P.tilt(lerp(0.5, -0.55, x) * h); blend(pose, POSES.stretch, 0.55 * hold, 0.55 * hold); pose.eye = 1; pose.ears *= 0.4; pose.hpitch -= 0.30 * hold; more.flick = 0.16 * Math.sin(u * 14) * hold; } },
    // ---- with what has been made for it (js/hall-workshop-plan.js) ----
    // Out of the box: up come the paws and the whole head. What is going on out there?
    peep: { T: 3.0, over: 'nook', then: 'nook', say: [[0.55, 'chirp']], pose(u, { pose, more, k }) { const q = hill(u, 0.15, 0.6, 2.2, 2.8); blend(pose, POSES.rim, q); pose.hyaw += 0.42 * Math.sin((u - 0.6) * 2.5) * q; pose.hroll += 0.16 * hill(u, 1.2, 1.5, 1.9, 2.3); pose.eye = Math.max(pose.eye, q); pose.ears *= 1 - q; more.earL = more.earR = -0.14 * q; more.flick = 0.12 * Math.sin(u * 7) * k; } },
    // Down … and up!
    boo: { T: 1.5, over: 'nook', then: 'stand', say: [[0.62, 'trill']], pose(u, { pose, more, ext, k }) { const low = hill(u, 0.05, 0.25, 0.48, 0.58), q = hill(u, 0.52, 0.68, 1.2, 1.5), h = hill(u, 0.55, 0.70, 0.74, 0.95); pose.y -= 0.022 * low; pose.hy -= 0.030 * low; pose.ears += 0.5 * low; pose.twist += 0.07 * Math.sin(u * 32) * low; blend(pose, POSES.rim, q); for (const i of [0, 1]) { pose.f[i * 4 + 1] += 0.09 * h; pose.f[i * 4] += (i ? 1 : -1) * 0.035 * h; } ext.up = 0.11 * h; pose.eye = 1; more.earL = more.earR = -0.18 * q; pose.hpitch += 0.10 * q; } },
    // The ball of wool is mine: over on its back with it, both arms round it, and the hind paws at it.
    hugball: { T: 8.4, say: [[1.1, 'pounce'], [2.4, 'purr'], [5.2, 'purr'], [7.0, 'trill']], pose(u, c) {
      const { pose, more, ext, k, way } = c, q = hill(u, 0.55, 1.35, 7.2, 8.0), take = hill(u, 0.15, 0.55, 7.7, 8.2), w = Math.sin(u * 3.1) * q, kick = hill(u, 2.0, 2.3, 3.9, 4.2) + hill(u, 5.2, 5.5, 6.6, 6.9), lick = hill(u, 4.2, 4.5, 5.0, 5.2), a = Math.sin(u * TAU * 2.3); blend(pose, POSES.loaf, k); blend(pose, POSES.belly, q); ext.roll = way * (2.86 * q + 0.10 * w); ext.up = 0.030 * q; ext.side = -way * 0.05 * q;
      pose.hroll -= way * 2.45 * q; pose.hpitch -= 0.62 * q; pose.hyaw += 0.16 * w; pose.hy += 0.016 * q; pose.bend = lerp(pose.bend, 0.10 * w, q); pose.eye *= 1 - 0.95 * hill(u, 4.2, 4.6, 5.0, 5.3); pose.mouth = 0.30 * lick * Math.max(0, Math.sin(u * 17));
      const y = 0.100 - R_WOOL - 0.105, z = -0.040, f = pose.f; for (const i of [0, 1]) lifted(f, i, q, (i ? 1 : -1) * 0.088, y + 0.012, z - 0.045 + 0.010 * w, 0.5); for (const i of [2, 3]) { const s = i & 1 ? 1 : -1; lifted(f, i, q, s * 0.050, y + 0.040 - 0.030 * kick * s * a, z + 0.110 - 0.030 * kick * s * a, -0.6); }
      for (const i of [0, 1]) lifted(f, i, take * (1 - q), (i ? 1 : -1) * 0.075, 0.075, -0.245, 0.3); more.flick = 0.12 * Math.sin(u * 4) * q; more.earL = 0.10 * kick;
      // From before it onto its belly, and down beside it at the end.
      const out = u > 6, b = out ? 1 - smooth((u - 6.75) / 0.6) : q, from = out ? [-way * 0.27, R_WOOL, -0.17] : [0, R_WOOL, -0.31], on = [-way * 0.05 + 0.012 * w, 0.032 + 0.105 + R_WOOL + 0.100 - 0.026 + 0.008 * kick * a, z]; c.hold(from.map((v, i) => lerp(v, on[i], b) + (i === 1 ? 0.07 * Math.sin(PI * b) : 0)), 5 * kick);
      if (u > 1.4 && u < 7.6) c.prop('yarn', 'ear', 0, u); } },
    // There it sits, and the thread is where it should not be. It shakes its head; it stays.
    tangle: { T: 6.4, over: 'sit', then: 'sit', say: [[1.1, 'chirp'], [4.6, 'meow']], pose(u, c) { const { pose, more, k } = c, s = Math.sin(u * 27) * hill(u, 1.9, 2.1, 2.7, 3.0), up = hill(u, 0.5, 0.9, 1.6, 1.9), end = hill(u, 4.0, 4.5, 5.7, 6.2); pose.hyaw += 0.36 * up; pose.hpitch += 0.30 * up + 0.12 * end; pose.hroll += 0.30 * s + 0.22 * hill(u, 3.1, 3.5, 5.4, 5.9); pose.twist += 0.05 * s; more.earR = 0.22 * k + 0.22 * Math.abs(s); more.flick = 0.12 * Math.sin(u * 4) * k; c.prop('yarn', 'ear', s, u, smooth(u / 0.25) * (1 - smooth((u - 6.1) / 0.3))); } },
    // On two legs, up and up. How high, the thing itself says; at the top it claps its paws together.
    leapup: { T: 1.9, say: [[0.52, 'pounce']], pose(u, { P, pose, more, ext, k, goal }) { const low = hill(u, 0, 0.36, 0.44, 0.56), q = clamp((u - 0.50) / 0.78, 0, 1), h = 4 * q * (1 - q), land = hill(u, 1.24, 1.34, 1.38, 1.8), up = Math.min(1, h * 1.7), clap = hill(u, 0.78, 0.90, 0.94, 1.10); blend(pose, POSES.crouch, Math.max(low, 0.8 * land)); pose.twist += 0.08 * Math.sin(u * 28) * low; ext.up = (0.19 + 0.33 * clamp((goal - 0.5) / 0.6, 0, 1)) * h; blend(pose, POSES.tall, up); pose.y -= 0.045 * up; pose.long += 0.10 * up; for (const i of [0, 1]) lifted(pose.f, i, up, (i ? 1 : -1) * (0.085 - 0.055 * clap), 0.385 + 0.035 * clap, -0.150, 0.6); for (const i of [2, 3]) lifted(pose.f, i, up, (i & 1 ? 1 : -1) * 0.062, -0.045, 0.050, 0.9); pose.hpitch += 0.46 * Math.max(up, low) * k; pose.eye = 1; pose.ears *= 0.4; pose.tpitch -= 0.3 * up; more.flick = 0.12 * Math.sin(u * 11) * k; } },
    // La la la: its head from side to side, its tail beating time.
    hum: { T: 6.0, over: 'sit', then: 'sit', say: [[0.4, 'trill'], [1.4, 'chirp'], [1.9, 'chirp'], [2.6, 'trill'], [3.6, 'chirp'], [4.1, 'chirp'], [4.8, 'purr']], pose(u, { pose, more, k }) { const q = hill(u, 0.2, 0.8, 5.2, 5.8), a = Math.sin(u * TAU / 1.1), b = Math.abs(Math.sin(u * TAU / 1.1)); pose.pitch += 0.06 * q; pose.hroll += 0.26 * a * q; pose.hx += 0.014 * a * q; pose.hy += (0.012 - 0.010 * b) * q; pose.hpitch += 0.20 * q; pose.twist += 0.06 * a * q; pose.eye *= 1 - q; pose.tyaw = lerp(pose.tyaw, 0.55 * a, q); pose.tpitch = lerp(pose.tpitch, 0.95, q); pose.tcy = lerp(pose.tcy, 0.05 * a, q); pose.tcp = lerp(pose.tcp, 0.05, q); more.flick *= 1 - q; more.earL = 0.10 * a * k; more.earR = -0.10 * a * k; } },
    // For a photograph: chest out, chin up, one paw before the other.
    pose: { T: 4.0, over: 'sit', then: 'sit', say: [[0.9, 'chirp']], pose(u, { pose, more, k, S }) { const q = hill(u, 0.3, 0.9, 3.2, 3.8); pose.pitch += 0.12 * q; pose.hy += 0.014 * q; pose.hpitch += 0.22 * q; pose.hroll += 0.14 * q; pose.hyaw += 0.18 * q; lifted(pose.f, 1, q, 0.040, 0.070 + 0.5 * S.leg, -0.135, 0.2); pose.eye *= 1 - hill(u, 1.4, 1.7, 2.6, 2.9); more.earL = more.earR = -0.10 * k; } },
  };
  const hill = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));

  // ---------- what it feels ----------
  // e: 0 … 1 … 0 while it lasts, s: seconds into it; up: whether it stands. The sticker over its head says it once more.
  const FEEL = {
    glad(e, s, { pose, more, up }) { if (up) blend(pose, POSES.glad, e); pose.eye *= 1 - hill(s, 0.6, 1.0, 1.5, 2.0); more.flick += 0.06 * Math.sin(s * 5) * e; pose.hpitch += 0.08 * e; },
    excited(e, s, { pose, more, ext, up }) { const h = Math.abs(Math.sin(s * TAU * 1.5)) * e * (1 - smooth((s - 1.4) / 0.6)); if (up) { blend(pose, POSES.glad, e); ext.up += 0.035 * h; } pose.hy += 0.008 * h; more.earL -= 0.12 * e; more.earR -= 0.12 * e; more.flick += 0.10 * Math.sin(s * 22) * e; pose.hpitch += 0.12 * e; },
    sleepy(e, s, { pose, P }) { pose.eye *= 1 - 0.62 * e; pose.hpitch -= 0.20 * e * (0.7 + 0.3 * Math.sin(s * 1.6)); pose.hy -= 0.012 * e; P.yawn(hill(s, 0.5, 1.0, 1.4, 1.9)); },
    curious(e, s, { pose, more }) { pose.hroll += 0.36 * e; pose.hz -= 0.014 * e; pose.hy += 0.008 * e; more.earL -= 0.16 * e; more.earR -= 0.05 * e; more.flick += 0.08 * Math.sin(s * 3) * e; },
    // It turns its head away, ears low, and thumps its tail; one eye is on you all the same.
    sulky(e, s, { pose, more, way }) { pose.hyaw += way * 0.75 * e * (1 - 0.8 * hill(s, 1.4, 1.6, 2.0, 2.2)); pose.hpitch -= 0.10 * e; pose.ears += 0.85 * e; pose.eye *= 1 - 0.45 * e; more.flick += 0.22 * Math.sin(s * 9) * e; },
    love(e, s, { pose, more, up }) { if (up) blend(pose, POSES.glad, 0.8 * e); pose.eye *= 1 - e; pose.hroll += 0.16 * Math.sin(s * 2.6) * e; pose.hpitch += 0.10 * e; more.flick += 0.07 * Math.sin(s * 4) * e; },
    surprised(e, s, { pose, more, ext, up }) { const h = hill(s, 0, 0.10, 0.12, 0.30); if (up) { ext.up += 0.085 * h; pose.arch -= 0.35 * e; pose.tpitch += 0.8 * e; } pose.hy += 0.016 * e; more.earL -= 0.2 * e; more.earR -= 0.2 * e; pose.eye = Math.max(pose.eye, e); },
    proud(e, s, { pose, up }) { if (up) { pose.tpitch += 0.7 * e; pose.pitch += 0.08 * e; } pose.hpitch += 0.30 * e; pose.hy += 0.012 * e; pose.eye *= 1 - 0.65 * e; },
  };

  // The stickers: drawn once, in the hall's own hand (css/hall-icons.css): a cocoa pen, cream paper.
  const PEN = '#5a3f30', stickers = new Map(), DRAW = {
    glad(g) { note(g, 34, 60, '#ffb44d'); note(g, 62, 52, '#f58f84'); }, excited(g) { spark(g, 48, 42, 20, '#ffcf5a'); spark(g, 26, 62, 9, '#f58f84'); spark(g, 70, 64, 9, '#8fd0b0'); },
    sleepy(g) { zed(g, 24, 62, 20); zed(g, 46, 46, 16); zed(g, 63, 32, 12); }, curious(g) { word(g, '?', '#7fb6d8'); }, surprised(g) { word(g, '!', '#f58f5a'); },
    sulky(g) { g.beginPath(); g.moveTo(48, 48); for (let i = 1; i < 44; i++) { const a = i * 0.34, r = 1.4 + i * 0.50; g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r); } g.lineWidth = 6; g.stroke(); },
    love(g) { g.beginPath(); g.moveTo(48, 72); g.bezierCurveTo(10, 46, 26, 20, 48, 36); g.bezierCurveTo(70, 20, 86, 46, 48, 72); fill(g, '#ff8f96'); },
    proud(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 12 : 26; g.lineTo(48 + Math.cos(a) * r, 50 + Math.sin(a) * r); } g.closePath(); fill(g, '#ffcf5a'); },
  };
  function fill(g, color) { g.fillStyle = color; g.fill(); g.lineWidth = 4.5; g.stroke(); }
  function note(g, x, y, color) { g.beginPath(); g.ellipse(x, y, 8.5, 6.5, -0.35, 0, TAU); fill(g, color); g.beginPath(); g.moveTo(x + 8, y - 2); g.lineTo(x + 8, y - 27); g.quadraticCurveTo(x + 12, y - 18, x + 18, y - 17); g.stroke(); }
  function spark(g, x, y, r, color) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4 - PI / 2, q = i % 2 ? r * 0.36 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fill(g, color); }
  function zed(g, x, y, s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x + s, y + s); g.lineWidth = 5.5; g.strokeStyle = '#7fa6c9'; g.stroke(); g.strokeStyle = PEN; }
  function word(g, s, color) { g.font = '800 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.strokeText(s, 48, 51); g.fillStyle = color; g.fillText(s, 48, 51); }
  function stickerOf(THREE, key) {
    if (stickers.has(key)) return stickers.get(key); const c = canvas(96, 108), g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = PEN;
    g.beginPath(); g.ellipse(48, 47, 43, 41, 0, PI * 0.60, PI * 2.42); g.lineTo(48, 104); g.closePath(); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 3.5; g.stroke(); DRAW[key](g);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }); m.userData = { shared: true }; map.userData = { shared: true }; stickers.set(key, m); return m;
  }

  // ---------- small things in its mouth or before it ----------
  const props = new Map(), THING = {
    // Out of the wind, off a tree.
    petal(s) { s.ball(0, 0, 0, 0.024, 0.0045, 0.019, 0xffb3cd, { seg: 10, paint: (x, y, z) => (z > 0.35 ? 0xff93b7 : 0xffc6da) }).ball(0.010, 0.002, -0.014, 0.011, 0.004, 0.009, 0xffd6e4, { seg: 8 }); },
    leaf(s) { s.ball(0, 0, 0, 0.022, 0.0045, 0.040, 0x86bd52, { seg: 10, paint: x => (Math.abs(x) < 0.16 ? 0xc9e59a : x > 0 ? 0x86bd52 : 0x9bcf63) }).tube([[0, 0, 0.036], [0.003, 0.004, 0.054], [0.010, 0.010, 0.066]], 0.0034, 0x8a6a45, { seg: 5, along: 4 }); },
    flower(s) { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; s.ball(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0, 0.019, 0.019, 0.007, 0xfffaf0, { seg: 8 }); } s.ball(0, 0, -0.004, 0.015, 0.015, 0.010, 0xffc53d, { seg: 8 }); s.tube([[0, -0.02, 0.004], [0.004, -0.06, 0.006], [0.018, -0.10, 0.004]], 0.0042, 0x7bb661, { seg: 5, along: 6 }); },
    ball(s) { s.ball(0, 0, 0, 0.036, 0.036, 0.036, 0xf58f84, { seg: 14, paint: (x, y, z) => (Math.abs(y + x * 0.4) < 0.22 ? 0xfff3dd : 0xf07f76) }); },
    fish(s) { s.ball(0, 0, 0, 0.050, 0.024, 0.016, 0x8fc7de, { seg: 12 }); s.cone(-0.058, 0, 0, 0.024, 0.034, 0x6fb0cc, { seg: 4, rz: -PI / 2, scale: [1, 1, 0.5] }); s.ball(0.030, 0.007, -0.013, 0.005, 0.005, 0.004, INK, { seg: 6 }); },
    gift(s) { s.box(0, 0, 0, 0.066, 0.054, 0.066, 0xffd3c4); s.box(0, 0.001, 0, 0.014, 0.056, 0.068, 0xf58f84); s.box(0, 0.001, 0, 0.068, 0.056, 0.014, 0xf58f84); for (const q of [-1, 1]) s.ball(q * 0.014, 0.036, 0, 0.015, 0.010, 0.009, 0xf58f84, { seg: 8, rz: q * 0.5 }); },
    // Off a picnic's mat (js/hall-cat.js): two slices, and what sticks out between them.
    sandwich(s) { for (const [z, h, c, k] of [[-0.017, 0.012, 0xffeccb, 1], [-0.006, 0.005, 0x9ad07c, 1.08], [0.002, 0.005, 0xffd45c, 1.02], [0.010, 0.012, 0xffeccb, 1]]) s.cone(0, 0, z, 0.048 * k, h, c, { seg: 3, rx: PI / 2 }); },
    // The end of a thread, looped round its right ear and hanging down beside its cheek; measured from the middle of its head.
    yarn(s) { for (const [y, r, a] of [[0.112, 0.034, 0.30], [0.124, 0.030, -0.15]]) s.ring(0.092, y, 0.004, r, 0.0062, a > 0 ? 0xf2a0a4 : 0xe88990, { seg: 16, tube: 5, rz: -0.42 + a * 0.4, rx: a }); s.tube([[0.122, 0.104, -0.014], [0.150, 0.070, -0.050], [0.146, 0.012, -0.074], [0.128, -0.050, -0.070], [0.140, -0.100, -0.082], [0.122, -0.140, -0.098], [0.096, -0.128, -0.108], [0.104, -0.106, -0.102]], 0.0058, 0xf2a0a4, { seg: 5, along: 26 }); },
    // Picture fruits (js/hall-garden-fruits.js), by their stems.
    fruit1(s) { fruits(s, 1); }, fruit2(s) { fruits(s, 2); }, fruit3(s) { fruits(s, 3); },
    // Its wings lie flat; whoever shows it folds them by its width.
    butterfly(s) { for (const q of [-1, 1]) { s.ball(q * 0.027, 0.004, -0.010, 0.026, 0.0022, 0.021, 0xffb44d, { seg: 10, ry: q * 0.5 }); s.ball(q * 0.020, 0.003, 0.017, 0.017, 0.0022, 0.015, 0xff9a86, { seg: 8, ry: -q * 0.5 }); s.ball(q * 0.032, 0.007, -0.012, 0.009, 0.0016, 0.008, 0xfff3dd, { seg: 6 }); } s.ball(0, 0.004, 0, 0.005, 0.005, 0.026, PEN2, { seg: 7 }); },
  }, PEN2 = 0x5a3f30;
  function fruits(s, n) {
    const R = n > 1 ? 0.037 : 0.046, SKIN = [[0xffb3a1, 0xffd97a, 0xa5d9e8], [0xffd97a, 0xf58f84, 0xa8d8b9], [0xb9b4ec, 0xffd97a, 0xffb3a1]];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * R * 1.9, z = i === 1 && n === 3 ? -0.022 : 0, [a, b, c] = SKIN[i];
      s.ball(x, 0, z, R, R * 0.93, R, a, { seg: 14, paint: (u, v, w) => { const q = Math.sin(u * 3.1 + 0.6 + i) + Math.sin(v * 3.6 + 1.1) * Math.cos(w * 3); return q > 0.75 ? b : q < -0.85 ? c : a; } }).tube([[x, R * 0.8, z], [x * 0.6, R * 1.5, z * 0.6], [0, R * 2.1, 0]], 0.0034, 0x8a6a45, { seg: 5, along: 5 });
    }
    s.ball(0.020, R * 2.1, 0, 0.023, 0.006, 0.013, 0x9cc65a, { rz: -0.35, seg: 8 });
  }
  function propOf(THREE, key) { if (!props.has(key)) { const s = H.sculpt(THREE); THING[key](s); const g = s.geometry(); g.userData.shared = true; props.set(key, g); } return new THREE.Mesh(props.get(key), H.matt(THREE)); }

  // ---------- dressing ----------
  // Where things go on a cat of this shape, as it is modelled, standing (Hall.catWear.build cuts them to it):
  //   trunk(a, z, off)   a point on its body: a radians from the middle of its back to its right, z along it, off the fur
  //   neck(a, off) · tangent(a, u, v, off)      round the crease between chest and head, a from the front to its right; from there u along it and v up
  //   crown(a, y, off)   round its head, y above the middle · under, top, temple, brow(x, y), over(z)      the places things sit at, their -z to the front
  const fits = new Map();
  function fitOf(THREE, made) {
    if (fits.has(made.key)) return fits.get(made.key); const k = made.k, S = k.shape, P = parts(k), { RX, RY, LEN, R } = P, h = [0, Y + NECK[1] + S.neck, boneZ(SPINE - 1) + NECK[2]], M4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    const round = (a, z) => { const y = clamp(-z / LEN, -0.985, 0.985), r = Math.sqrt(1 - y * y), p = P.trunk(-Math.sin(a) * r, y, -Math.cos(a) * r); return [p[0], p[1]]; };
    const trunk = (a, z, off = 0) => { const [x, y] = round(a, z), nx = Math.sin(a) / RX, ny = Math.cos(a) / RY, l = Math.hypot(nx, ny); return [x + nx / l * off, Y + y + ny / l * off, z]; };
    const inTrunk = (x, y, z) => { if (Math.abs(z) > LEN * 0.98) return false; const dy = y - Y, a = Math.atan2(x / RX, dy / RY), [px, py] = round(a, z); return Math.hypot(x, dy) < Math.hypot(px, py); };
    const inHead = (x, y, z) => Math.hypot(x / (R[0] * 1.03), (y - h[1]) / R[1], (z - h[2]) / R[2]) < 1, ruff = k.hair > 0.5 ? (x, y, z) => Math.hypot(x / 0.146, (y - Y - 0.014) / 0.118, (z - boneZ(SPINE - 1) - 0.016) / 0.092) < 1 : () => false;
    // the crease: a plane between chest and head, and in every direction in it as far out as either of them reaches
    const from = [Y, boneZ(SPINE - 1) + 0.020], dl = Math.hypot(h[1] - from[0], h[2] - from[1]), d = [(h[1] - from[0]) / dl, (h[2] - from[1]) / dl], N = 40; let c = null, ring = null, least = 9;
    const cut = s => {
      const m = [from[0] + d[0] * dl * s, from[1] + d[1] * dl * s], out = []; let sum = 0;
      for (let i = 0; i < N; i++) { const a = i / N * TAU, x = Math.sin(a), f = Math.cos(a); let r = 0.03; while (r < 0.19 && (inTrunk(x * r, m[0] + d[1] * f * r, m[1] - d[0] * f * r) || inHead(x * r, m[0] + d[1] * f * r, m[1] - d[0] * f * r) || ruff(x * r, m[0] + d[1] * f * r, m[1] - d[0] * f * r))) r += 0.002; out.push(r); sum += r; }
      return { m, out, sum };
    };
    let best = 0.25; for (let s = 0.25; s < 0.62; s += 0.03) { const { sum } = cut(s); if (sum < least) { least = sum; best = s; } }
    ({ m: c, out: ring } = cut(best - 0.10));      // a little down from there, where one sees it under the chin
    ring = ring.map((_, i) => (ring[(i + N - 1) % N] + 2 * ring[i] + ring[(i + 1) % N]) / 4);
    const far = a => { const q = ((a / TAU) % 1 + 1) % 1 * N, i = Math.floor(q); return lerp(ring[i % N], ring[(i + 1) % N], q - i); };
    const neck = (a, off = 0) => { const r = far(a) + off, f = Math.cos(a) * r; return [Math.sin(a) * r, c[0] + d[1] * f, c[1] - d[0] * f]; };
    const tangent = (a, u, v, off = 0) => { const p = neck(a + u / far(a), off); return [p[0], p[1] + d[0] * v, p[2] + d[1] * v]; };
    const crown = (a, y, off = 0) => { const z = clamp(y / (R[1] * 0.96), -0.95, 0.95), r = Math.sqrt(1 - z * z), p = P.head(Math.sin(a) * r, Math.cos(a) * r, z), l = Math.hypot(p[0], p[1], p[2]) || 1; return [h[0] + p[0] * (1 + off / l), h[1] + p[1] * (1 + off / l), h[2] + p[2] * (1 + off / l)]; };
    const chin = neck(0, 0.004), up = crown(0.92, R[1] * 0.62, 0.004), run = z => { const v = clamp(MID - z / k.long / STEP, 0, SPINE - 1.0001), i = Math.floor(v); return [i, i + 1, smooth(v - i)]; };
    const fit = { RX, RY, LEN, R, trunk, neck, tangent, crown, chest: k.girth[1], headBone: HEAD, chestBone: SPINE - 1, spine: run, headUp: k.head[1],
      neckSkin: [SPINE - 1, HEAD, 0.6], under: M4(chin[0], chin[1], chin[2] - 0.004), top: M4(0, h[1] + R[1] * 0.955, h[2] + 0.004, 0.06), temple: M4(up[0], up[1], up[2], -0.30, -0.62, -0.30),
      brow: (x, y) => { const Q0 = Math.sqrt(Math.max(0, 1 - (x / R[0]) ** 2 - (y / R[1]) ** 2)); return M4(x, h[1] + y, h[2] + P.head(x / R[0], Q0, y / R[1])[2] - 0.004, Math.atan2(y / R[1], Q0) * 0.8); },
      over: z => { const e = 0.01, a = trunk(0, z - e)[1], b = trunk(0, z + e)[1]; return M4(0, trunk(0, z)[1], z, Math.atan2(a - b, 2 * e)); } };
    fits.set(made.key, fit); return fit;
  }
  // The cat's own model with what it wears sewn on: still one mesh, in one go.
  function sewn(THREE, geo, pieces, own) {
    const n0 = geo.attributes.position.count, n = pieces.reduce((s, p) => s + p.geo.attributes.position.count, n0), at = { position: 3, normal: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 }, out = {}, index = Array.from(geo.index.array);
    for (const name in at) { out[name] = name === 'skinIndex' ? new Uint16Array(n * 4) : new Float32Array(n * at[name]); out[name].set(geo.attributes[name].array); }
    if (own) for (let i = 0; i < n0; i++) out.uv[i * 2 + 1] = 0.5 + out.uv[i * 2 + 1] / 2;      // its coat is the upper half of a sheet of its own
    let from = n0;
    for (const { geo: g, skin, pattern } of pieces) {
      const p = g.attributes.position, m = p.count; for (const name of ['position', 'normal', 'color']) out[name].set(g.attributes[name].array, from * 3);
      for (let i = 0; i < m; i++) {
        const [a, b, q] = typeof skin === 'number' ? [skin, 0, 0] : Array.isArray(skin) ? skin : skin(p.getZ(i)), j = from + i; out.skinIndex[j * 4] = a; out.skinIndex[j * 4 + 1] = b; out.skinWeight[j * 4] = 1 - q; out.skinWeight[j * 4 + 1] = q;
        out.uv[j * 2] = pattern && own ? g.attributes.uv.getX(i) : WHITE[0]; out.uv[j * 2 + 1] = pattern && own ? 0.004 + 0.492 * g.attributes.uv.getY(i) : own ? 0.5 + WHITE[1] / 2 : WHITE[1];
      }
      for (const i of g.index.array) index.push(from + i); from += m; g.dispose();
    }
    const g = new THREE.BufferGeometry(); for (const name in at) g.setAttribute(name, new THREE.BufferAttribute(out[name], at[name])); g.setIndex(index); return g;
  }
  // Its owner's patchwork as a kerchief. Without any pieces (or while they come) small flowers in the hall's colours.
  function printed(THREE, made, patches) {
    const c = canvas(SHEET, SHEET * 2), g = c.getContext('2d'); g.drawImage(made.map.image, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const material = made.material.clone(); material.onBeforeCompile = made.material.onBeforeCompile; material.map = map; material.userData = {};
    // Laid out in metres on the cloth itself (kerchief() in js/hall-cat-wear.js: so far round the neck, so far down), or everything
    // would be pressed flat. The newest piece hangs in the middle, large enough to be recognised; the chin hides the uppermost bit.
    const F = fitOf(THREE, made), DOWN = 0.088, HALF = 1.25; let wide = 0; for (let i = 0; i < 24; i++) { const a = F.neck(HALF * (i / 12 - 1), 0.010), b = F.neck(HALF * ((i + 1) / 12 - 1), 0.010); wide += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
    const SPOTS = [[0, 0.043, 0.033], [-0.056, 0.021, 0.022], [0.056, 0.021, 0.022], [-0.094, 0.013, 0.014], [0.094, 0.013, 0.014]], C = ['#f4877a', '#ffdc82', '#8cc7e6', '#c9b2ea', '#9fd8bd'];
    function lay(got) {
      g.save(); g.beginPath(); g.rect(0, SHEET, SHEET, SHEET); g.clip(); g.fillStyle = '#fff6e4'; g.fillRect(0, SHEET, SHEET, SHEET); g.translate(SHEET / 2, SHEET); g.scale(SHEET / wide, SHEET / DOWN);
      for (let i = 0; i < 60; i++) { g.fillStyle = C[i % 5]; g.globalAlpha = 0.55; g.beginPath(); g.arc((((i * 47) % 256) / 256 - 0.5) * wide, ((i * 83) % 256) / 256 * DOWN, 0.0022, 0, TAU); g.fill(); } g.globalAlpha = 1;
      SPOTS.forEach(([x, y, r], i) => { const k = got[i % (got.length || 1)]; g.save(); g.translate(x, y); if (k) H.patches.sew(g, k.picture, k.shape, r); else { for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + i; g.fillStyle = C[i]; g.beginPath(); g.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.40, 0, TAU); g.fill(); } g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(0, 0, r * 0.3, 0, TAU); g.fill(); } g.restore(); }); g.restore(); map.needsUpdate = true;
    }
    lay([]); let gone = false; const list = H.cleanPatches(patches).reverse(), ready = !list.length || !H.patches ? Promise.resolve() : Promise.all(list.map(p => H.patches.piece(p).then(picture => picture && { picture, shape: H.patches.shape(p) }))).then(got => { got = got.filter(Boolean); if (!gone && got.length) lay(got); });
    return { material, ready, dispose() { gone = true; map.dispose(); material.dispose(); } };
  }
  // What a cat of this kind looks like with these things on: { near, far, material, ready, dispose }. What is not on the list is left off.
  function dressed(THREE, made, wear) {
    const plan = H.catPlan, keys = ['neck', 'head', 'back'].map(p => wear && wear[p]).filter(k => k && plan && plan.wear(k) && H.catWear && H.catWear.keys.includes(k)); if (!keys.length) return null;
    const own = keys.includes('artscarf') ? printed(THREE, made, wear.patches) : null, fit = fitOf(THREE, made), all = plain => keys.flatMap(key => H.catWear.build(THREE, key, fit, plain));
    const near = sewn(THREE, made.near, all(false), !!own); let far = null;
    return { near, get far() { return far || (far = sewn(THREE, made.far, all(true), !!own)); }, material: own ? own.material : made.material, ready: own ? own.ready : Promise.resolve(), dispose() { near.dispose(); if (far) far.dispose(); if (own) own.dispose(); } };
  }

  // Flat on its belly, chin on its paws, fast asleep.
  // Curled up against another one that does the same the other way round (BESIDE): its cheek and a paw on the other's back.
  POSES.beside = { ...POSES.sleep, hx: 0.045, hy: 0.075, hz: -0.092, hyaw: -0.22, hpitch: 0.02, hroll: -0.20 };
  const OVER = [0.225, 0.182, -0.030, -0.40];
  POSES.flat = { ...POSES.loaf, y: 0.088, pitch: 0.02, arch: 0.05, fat: 1.14, tall: 0.94, hy: 0.040, hz: -0.112, hpitch: -0.04, hroll: 0.10, eye: 0, f: [-0.050, 0, -0.170, 0, 0.050, 0, -0.170, 0, -0.096, 0, 0.050, 0, 0.096, 0, 0.050, 0] };
  // Sitting very upright, looking out.
  POSES.watch = { ...POSES.sit, pitch: 1.12, y: 0.156, hy: 0.124, hz: -0.050, hpitch: 0.06 };

  // ==================== one cat ====================
  const NEARBY = 5.5, LEAST = 0.05;          // m: from where on the plainer model does; m/s that count as walking
  const SNIFF = 0.7, BITE = 0.55;     // s: a treat is sniffed at first · from one bite to the next
  const RUNNING = [0.55, 0.45, 0, 0.12], RESTS = ['stand', 'sit', 'loaf', 'sleep', 'curl', 'stretch', 'watch', 'held', 'eat', 'beside', 'nook', 'tummy', 'chin', 'dangle'], ASLEEP = new Set(['tummy', 'chin', 'dangle']), CHANGE = { nook: 0.8, tummy: 1.8, chin: 1.2, dangle: 1.4, beside: 1.7, held: 0.6, eat: 0.45, stand: 0.65, sit: 0.9, loaf: 1.1, sleep: 1.3, curl: 1.7, stretch: 0.8, watch: 0.9 };
  let hands = null; const puppetOf = THREE => (hands = hands || puppet(THREE));      // one for all: cats are drawn one after the other
  const R_WOOL = 0.112;                      // m: the ball of wool (rolls, js/hall-atelier-catalog.js)
  const EXTRA = ['roll', 'up', 'side', 'ahead', 'turn'], NONE = { roll: 0, up: 0, side: 0, ahead: 0, turn: 0 };      // of the whole cat: rolled on its side (radians); m it is off the floor and beside its place; radians round
  let born = 0;

  // Two of them side by side, each curled up the other way round (rest 'beside'): where the one lies, seen from the other — and the other way about, the same.
  // SNUG: m from the middle of one to where they touch, for each kind; measured, so that fur touches fur and no more.
  const SNUG = { cheese: 0.175, mackerel: 0.160, calico: 0.160, tuxedo: 0.165, black: 0.150, white: 0.160, siamese: 0.145, persian: 0.215, russian: 0.150, fold: 0.185, munchkin: 0.165, bengal: 0.155 }, BESIDE = Object.freeze({ z: 0.08, yaw: PI });
  // THICK: what its clothes add.
  const THICK = { beewings: 0.015, backpack: 0.005, fishbag: 0.005, cape: 0.020, raincoat: 0.020, ladybird: 0.025, vest: 0.015, muffler: 0.005 };
  const half = c => { const k = c && c.kind ? c : { kind: c }, w = k.wear || {}; return (SNUG[k.kind] || 0.18) + Math.max(THICK[String(w.back || '').split('_')[0]] || 0, THICK[w.neck] || 0); };
  const beside = (a, b) => ({ x: half(a) + half(b), z: BESIDE.z, yaw: BESIDE.yaw });

  // How it holds still for a photograph: awake, and pleased with whoever it stands beside.
  const STILL = { __proto__: null, sit: POSES.sit, stand: POSES.glad, held: POSES.held, lap: { ...POSES.loaf, tyaw: 0.6 },
    // …and one that happens to be there, just as it is:
    loaf: POSES.loaf, sleep: POSES.flat, curl: CURLED[1], beside: POSES.beside, stretch: POSES.stretch, watch: POSES.watch, eat: POSES.eat, walk: POSES.stand, leap: POSES.leap, belly: POSES.belly, tall: POSES.tall, paw: POSES.sit };
  const STILLS = Object.freeze(Object.keys(STILL).filter(k => k !== 'held' && k !== 'lap')), SHUT = new Set(['sleep', 'curl', 'beside', 'stretch', 'eat']);
  // In the middle of a trick: which, and how many seconds into it. Tricks that look like one of these, or like nothing in particular.
  const MIDST = { belly: ['belly', 2.6], tall: ['stand', 1.6], paw: ['paw', 1.4] }, ALIKE = { belly: 'belly', stand: 'tall', dance: 'tall', paw: 'paw', highfive: 'paw', pat: 'paw', tap: 'paw', roll: 'belly', hug: 'tall', sill: 'tall', wish: 'tall', peep: 'sit', boo: 'sit', hugball: 'belly', tangle: 'sit', leapup: 'leap', hum: 'sit', hide: 'loaf', peek: 'loaf', beg: 'paw', wonder: 'paw', bask: 'belly', dapple: 'belly' };

  function create({ THREE, kind, posed = false }) {
    const made = warm(THREE, kind), { S, k: look } = made, P = puppetOf(THREE), { pose, more, blink } = P, seed = 977 * (hash(made.key + '|' + born++) % 9973 + 1), side = seed & 1 ? 1 : -1;
    const root = new THREE.Group(), tip = new THREE.Group(), mesh = new THREE.SkinnedMesh(made.near, made.material), shade = (H.contact || H.blob)(THREE, 0.48 * look.girth[0], 0.68 * look.long, 0.8);
    const bones = made.rest.map(r => { const b = new THREE.Bone(); b.position.set(...r); b.updateMatrix(); b.matrixAutoUpdate = false; mesh.add(b); return b; });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 0.75); tip.add(mesh); root.add(shade, tip);
    // now: the pose that is drawn; old: the one it is leaving for the one it is in, since `from`, within `takes` s
    const now = clone(POSES.stand), old = clone(POSES.stand), ext = { ...NONE }, extOld = { ...NONE }, extNew = { ...NONE };
    const at = { x: 0, y: 0, z: 0, yaw: 0 }, last = { x: 0, y: 0, z: 0, yaw: 0, t: -1 };
    let t = 0, how = 'stand', before = 'stand', since = 0, from = -9, takes = 1, speed = 0, going = 0, moving = 0, phase = seed % 1000 / 1000, bend = 0, due = 0, eyes = null, watching = 0, hop = null, far = false, rough = false, state = 'stand';
    const gaze = { on: false, yaw: 0, pitch: 0, vy: 0, vp: 0 };
    let act = null, feel = null, sign = null, thing = null, thingKey = null, mouth = null, topper = null, shown = false, dress = null, worn = '', bare = made;      // the trick that is on; what it feels; the sticker; a thing with it, and which; what it carries about
    function change(s) { for (const n of FIELDS) old[n] = now[n]; for (let i = 0; i < 16; i++) old.f[i] = now.f[i]; Object.assign(extOld, ext); from = t; takes = s; }
    function rest(next) {
      if (next == null) next = before; if (!RESTS.includes(next) || next === how) return; before = how === 'stretch' || how === 'eat' ? before : how;
      const up = how === 'stand' || how === 'stretch' || how === 'eat' || next === 'stretch' || next === 'stand'; change(up ? CHANGE[next] : CHANGE[next] * 1.2); how = next; since = t;
    }

    // ---------- resting ----------
    // Now and then in between: `every` seconds it may, `odds` of the times it does, for `dur` seconds → 0 … dur, or -1.
    function moment(own, every, odds, dur) { const cell = Math.floor((t + own * 0.37) / every), into = (t + own * 0.37) - cell * every - (every - dur) * 0.8 * dice(seed + own, cell); return into > 0 && into < dur && dice(seed + own + 1, cell) < odds ? into : -1; }
    const DOWN = clamp(S.leg + S.neck, -0.031, 0.034);      // m its head has to come down further than the plain cat's to reach the floor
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
      held(u) { become(pose, POSES.held); pose.eye = blink(t + seed % 7) * (1 - 0.9 * smooth(moment(5, 8, 0.7, 3) >= 0 ? 1 : 0)); more.breath = 0.022 * Math.sin(t * 1.9); more.flick = 0.10 * Math.sin(t * 1.6); P.wander(seed, u, 0.45); P.twitch(t, side, 1); },
      // What lies 0.35 m before it, on what it stands on: it sniffs at it for SNIFF s, then takes a bite every BITE s, lifting its head a little to chew.
      eat(u) {
        const v = u - SNIFF, on = smooth(v / 0.25), k = v > 0 ? v / BITE % 1 : 0, dip = Math.sin(PI * clamp(k / 0.45, 0, 1)) * on, chew = k > 0.45 ? Math.abs(Math.sin((k - 0.45) * PI * 5.4)) : 0, nose = Math.sin(u * 21) * smooth(u / 0.45) * (1 - on);
        become(pose, POSES.eat); for (let i = 0; i < 16; i++) pose.f[i] = POSES.stand.f[i];
        pose.hpitch += lerp(0.20, 0.06, on) + 0.05 * nose - 0.20 * dip + 0.05 * chew; pose.hy += lerp(0.030, 0.016, on) - 0.030 * dip - DOWN; pose.hz -= 0.006 * nose; pose.mouth = 0.30 * dip + 0.10 * chew; pose.hroll = 0.09 * Math.sin(v * 2.3) * on;
        pose.eye = blink(t + seed % 7) * (1 - smooth(v / 0.16)); more.earL = more.earR = 0.06 * chew; more.flick = 0.07 * Math.sin(t * 3.1); pose.tyaw += 0.16 * Math.sin(t * 1.5);
      },
      curl(u) { become(pose, CURLED[side]); P.asleep(t, side, smooth(u - 1)); if (u < 1.2) pose.eye = 1 - smooth(u / 1.2); },
      beside(u) {
        become(pose, POSES.beside); P.asleep(t, 1, smooth(u - 1)); if (u < 1.2) pose.eye = 1 - smooth(u / 1.2);
        // Now and then a paw is laid over the other one, or a cheek rubbed against it, all in its sleep.
        const paw = moment(9, 27, 0.65, 9), rub = moment(11, 17, 0.6, 2.4), deep = smooth((u - 4) / 1.5);
        if (paw >= 0) { const l = deep * smooth(Math.min(paw, 9 - paw) / 1.1), press = Math.max(0, Math.sin((paw - 1.4) * 5)) * P.hump(paw, 1.4, 1.8, 3.4, 3.9), f = pose.f; for (let i = 0; i < 4; i++) f[4 + i] += (OVER[i] - f[4 + i]) * l; f[5] += 0.035 * Math.sin(PI * l) - 0.010 * press * l; }
        if (rub >= 0) { const l = deep * P.hump(rub, 0, 0.6, 1.8, 2.4), w = Math.sin(rub * 6.5); pose.hx += 0.008 * l * (1 + 0.6 * w); pose.hroll -= 0.09 * l * (1 + 0.5 * w); pose.hy += 0.004 * l * w; }
      },
      // Ears and eyes over the rim; now and then it thinks it had better not be seen at all.
      nook(u) {
        become(pose, POSES.nook); pose.eye = blink(t + seed % 7); more.breath = 0.020 * Math.sin(t * 1.9); P.wander(seed, u, 0.55); P.twitch(t, side, 1); const h = moment(13, 9, 0.7, 4), d = h >= 0 ? smooth(Math.min(h, 4 - h) / 0.35) : 0;
        pose.y -= 0.016 * d; pose.hy -= 0.052 * d; pose.hz += 0.010 * d; pose.ears += 0.25 * d; more.flick = 0.10 * Math.sin(t * 2.3);
      },
      // Quite unafraid: on its back, all four in the air, and in its dream it runs.
      tummy(u) {
        become(pose, POSES.belly); P.asleep(t, side, smooth(u - 1)); pose.eye = u < 1.4 ? 1 - smooth(u / 1.4) : 0; extNew.roll = side * 2.80; extNew.up = 0.030; pose.hroll -= side * 2.36; pose.hpitch -= 0.40; pose.hyaw -= 1.50; pose.hy += 0.014; pose.mz -= 0.035; pose.bend = side * 0.16 + 0.05 * Math.sin(t * 0.5); pose.tyaw = 0.90; pose.tpitch = 0; pose.tcy = -0.26;
        const run = moment(17, 11, 0.6, 3), w = run >= 0 ? smooth(Math.min(run, 3 - run) / 0.4) : 0, sag = 0.5 + 0.5 * Math.sin(t * 0.9); for (let i = 0; i < 4; i++) { const front = i < 2; pose.f[i * 4 + 1] += (front ? 0.030 : 0.022) - 0.006 * sag + 0.014 * Math.sin(t * 9 + i * 1.7) * w; pose.f[i * 4 + 2] += (front ? -0.012 : 0.014) + 0.016 * Math.cos(t * 9 + i * 2.1) * w; pose.f[i * 4] *= 1.12; } pose.mouth = 0.10; more.flick = 0.05 * Math.sin(t * 1.1) + 0.10 * Math.sin(t * 8) * w;
      },
      // The rail carries its head.
      chin(u) { become(pose, POSES.chin); P.asleep(t, side, smooth(u - 0.8)); if (u < 1.2) pose.eye = 1 - smooth(u / 1.2); const s = moment(19, 13, 0.7, 3); if (s >= 0) { const h = P.hump(s, 0, 1.1, 1.4, 3); pose.fat += 0.04 * h; pose.hy += 0.005 * h; } const o = moment(23, 19, 0.6, 2.4); if (o >= 0) pose.eye = 0.35 * Math.sin(PI * o / 2.4); },
      dangle(u) { become(pose, POSES.dangle); P.asleep(t, side, smooth(u - 0.8)); if (u < 1.2) pose.eye = 1 - smooth(u / 1.2); const w = moment(29, 9, 0.7, 3.4), k = w >= 0 ? Math.sin(PI * w / 3.4) : 0, a = Math.sin(t * 3.6) * k; pose.f[4] += 0.014 * a; pose.f[5] += 0.004 * Math.sin(t * 1.6); pose.f[6] -= 0.012 * a; pose.f[7] += 0.25 * a; },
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
      const by = clamp(turnTo(g.yaw, body), -1.3, 1.3); const own = (act && act.on) || feel; w *= own ? 0.4 : 1; pose.hyaw += (by - pose.hyaw) * w; pose.hpitch += (g.pitch - pose.hpitch) * w; if (!own) pose.hroll *= 1 - 0.7 * w; if (state !== 'sleep' && state !== 'curl') pose.eye = Math.max(pose.eye, 0);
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
      if (hop || !to) return 0; if (act) finish(true); if (how !== 'stand') { rest('stand'); from = t; takes = 0.3; } const d = Math.hypot(to.x - at.x, to.z - at.z), y = Number.isFinite(to.y) ? to.y : 0, air = clamp(0.36 + 0.16 * d + 0.12 * Math.abs(y - at.y), 0.4, 0.85), ready = y > at.y + 0.05 ? 0.6 : 0.36;
      hop = { from: t, x: at.x, y: at.y, z: at.z, yaw: at.yaw, by: d > 0.05 ? turnTo(heading(at.x, at.z, to.x, to.z), at.yaw) : 0, to: { x: to.x, y, z: to.z }, high: 0.10 + 0.06 * d, ready, air, dur: ready + air + 0.3 }; return hop.dur;
    }

    // ---------- tricks, moods ----------
    let held3 = null, heldSpin = 0;                                 // what it has hold of, seen from itself, for this frame
    const ctx = { P, pose, more, ext: extNew, S, k: 0, way: 1, up: true, high: 0, goal: 0, prop, hold(p, spin = 0) { held3 = p; heldSpin = spin; }, brings: null };      // high: 0 on the floor … 1 as high as it reaches: where what it plays for is
    // Turns to whoever asked for it first, on its own feet.
    function play(key, to, turn = 0) {
      const A = Object.prototype.hasOwnProperty.call(ACTS, key) ? ACTS[key] : null; if (!A || hop) return 0; finish(true);
      const yaw = to && !A.held ? heading(at.x, at.z, to.x, to.z) : at.yaw, near = to ? Math.hypot(to.x - at.x, to.z - at.z) : 1, away = turnTo(yaw, at.yaw), way = turn || (A.side ? (away > 0 ? -1 : 1) : side), by = near < 0.03 ? 0 : turnTo(yaw + (A.side ? way * A.side : 0), at.yaw), aim = Math.abs(by) < 0.12 ? 0 : 0.18 + Math.abs(by) / 5;
      if (A.over !== how && !(how === 'stand' && !A.over)) { rest(aim && !A.held ? 'stand' : A.over || 'stand'); }
      act = { key, A, from: t, aim, yaw: at.yaw, by, way, said: 0, look: to && Number.isFinite(to.y) ? { x: to.x, y: to.y, z: to.z } : null, was: eyes }; ctx.goal = act.look ? to.y - at.y : 0; ctx.high = act.look ? clamp((to.y - at.y - 0.06) / 0.42, 0, 1) : 0; if (act.look) eyes = act.look; return aim + A.T;
    }
    function finish(quick) { if (!act) return; const a = act; act = null; ext.roll = extNew.roll = turnTo(ext.roll, 0); eyes = a.look && eyes === a.look ? a.was : eyes; if (!quick || extNew.turn || ext.turn) { at.yaw += ext.turn; ext.turn = extNew.turn = 0; last.yaw = at.yaw; } settle(a, quick); }
    // Where the trick has brought it is where it is now.
    function settle(a, quick) {
      ctx.brings = null;
      const f = forward(at.yaw), out = ext.ahead, off = ext.side; if (out || off) { at.x -= f.x * out - -f.z * off; at.z -= f.z * out - f.x * off; ext.ahead = ext.side = extNew.ahead = extNew.side = 0; last.x = at.x; last.z = at.z; }
      const how0 = a.A.then || 'stand'; if (how !== how0 && !quick) { before = how; how = how0; since = t; } change(quick ? 0.3 + 0.15 * Math.abs(ext.roll) : 0.5); shown = false;
    }
    function perform() {
      const a = act, u = t - a.from - a.aim; if (u < 0) { at.yaw = a.yaw + a.by * smooth((t - a.from) / a.aim); return false; }
      if (!a.on) { a.on = true; at.yaw = a.yaw + a.by; if (a.A.over && how !== a.A.over) rest(a.A.over); else if (!a.A.over) change(0.3); }
      while (a.A.say && a.said < a.A.say.length && u >= a.A.say[a.said][0]) { const name = a.A.say[a.said++][1]; if (body.onSound) body.onSound(name); }
      if (u >= a.A.T) { finish(false); return false; }
      ctx.k = smooth(Math.min(u / 0.45, (a.A.T - u) / 0.45)); ctx.way = a.way; a.A.pose(u, ctx); return true;
    }
    function mood(key) { if (key == null || !Object.prototype.hasOwnProperty.call(FEEL, key)) { feel = null; if (sign) sign.visible = false; return; } feel = { key, from: t }; if (!sign) { sign = new THREE.Sprite(stickerOf(THREE, key)); sign.center.set(0.5, 0); root.add(sign); } sign.material = stickerOf(THREE, key); }
    const LASTS = (H.catPlan && H.catPlan.STICKER) || 2.6;
    function feels() { const s = t - feel.from; if (s > LASTS + 0.5) { feel = null; return; } ctx.way = side; ctx.up = how === 'stand' && !hop && !act; FEEL[feel.key](smooth(Math.min(s / 0.35, (LASTS + 0.4 - s) / 0.45)), s, ctx); }
    // The sticker pops up over its ears, sways a little and is gone.
    function stick() {
      const s = feel ? t - feel.from : 9, k = s < LASTS ? smooth(s / 0.16) * (1 + 0.18 * hill(s, 0.08, 0.16, 0.18, 0.32)) * (1 - smooth((s - LASTS + 0.18) / 0.18)) : 0; if (!sign) return; sign.visible = k > 0.01; if (!sign.visible) return;
      V.set(0, 0.20 * look.head[1] + 0.04, 0).applyMatrix4(bones[HEAD].matrix); tip.updateMatrix(); V.applyMatrix4(tip.matrix); sign.position.set(V.x, V.y + 0.008 * Math.sin(s * 3), V.z); sign.scale.set(0.19 * k, 0.214 * k, 1);
    }
    // A thing for this frame: in its mouth, on the floor `d` m before it, rolling away from it ('out'), or at a place in the air.
    function prop(key, where, d, u = 0, size = 1) {
      if (thingKey !== key) { if (thing) tip.parent.remove(thing); thing = propOf(THREE, key); thingKey = key; root.add(thing); } shown = true; thing.visible = size > 0.01; thing.userData.at = [where, d, u, size];
    }
    function place() {
      if (!thing) return; if (mouth && !(shown && act)) prop(mouth, 'mouth'); if (!shown) { thing.visible = false; return; } const [where, d, u, size] = thing.userData.at; thing.rotation.set(0, 0, 0); thing.scale.setScalar(Math.max(size, 0.001));
      if (where === 'mouth') { V.set(0, /^fruit/.test(thingKey) ? -0.120 : -0.074, -0.150 * look.head[2]).applyMatrix4(bones[HEAD].matrix); tip.updateMatrix(); thing.position.copy(V.applyMatrix4(tip.matrix)); thing.rotation.set(0, now.hyaw, thingKey === 'flower' ? -1.35 : 0); }
      else if (where === 'ear') { tip.updateMatrix(); thing.position.set(0, 0, 0); thing.updateMatrix(); W1.multiplyMatrices(tip.matrix, bones[HEAD].matrix).decompose(thing.position, thing.quaternion, thing.scale); thing.scale.set(look.head[0], look.head[1], look.head[2]).multiplyScalar(Math.max(size, 0.001)); thing.rotateZ(0.10 * d); }
      else if (where === 'nose') { V.set(0, -0.024, -0.156 * look.head[2]).applyMatrix4(bones[HEAD].matrix); tip.updateMatrix(); thing.position.copy(V.applyMatrix4(tip.matrix)); thing.rotation.set(0.5, now.hyaw, 0.06 * Math.sin(u * 9), 'YXZ'); thing.scale.setScalar(size * 1.5); }
      else if (where === 'air' && thingKey !== 'butterfly') { thing.position.set(...d); thing.rotation.set(0.9 + 0.6 * Math.sin(u * 2.3), u * 1.2, 0.6 * Math.sin(u * 1.7), 'YXZ'); thing.scale.setScalar(Math.max(0.001, size * 1.8)); }
      else if (where === 'air') { const flap = 0.35 + 0.65 * Math.abs(Math.sin(u * 17)); thing.position.set(...d); thing.rotation.set(1.0, 0.5 * Math.sin(u * 2.1), 0.4 * Math.sin(u * 1.3), 'YXZ'); thing.scale.set(size * flap * 2, size * 2, size * 2); }
      // `out`: thrown over its back, before it has turned round
      else { const c = Math.cos(ext.turn), n = Math.sin(ext.turn), z = where === 'out' ? d : -d; thing.position.set(where === 'out' ? -n * z : 0, /^fruit/.test(thingKey) ? (thingKey === 'fruit1' ? 0.044 : 0.035) : thingKey === 'ball' ? 0.036 + (where === 'out' ? 0.10 * Math.abs(Math.sin(u * 5)) * Math.max(0, 1 - u) : 0) : 0.014, where === 'out' ? c * z : z); thing.rotation.set(thingKey === 'flower' ? -PI / 2 : where === 'out' ? d / 0.036 : 0, 0, thingKey === 'flower' ? 0.5 : 0); }
      if (!act) shown = false;
    }

    // ---------- for a photograph ----------
    // Nothing left to chance: no breath, no blink, and its head where it looks.
    let stance = posed ? { name: 'sit', k: 1 } : null;
    function still(dt) {
      const s = stance; become(pose, STILL[s.name]); more.breath = more.earL = more.earR = more.flick = 0; shade.visible = s.name !== 'held' && s.name !== 'lap' && s.name !== 'leap'; Object.assign(extNew, NONE);
      if (s.name === 'walk') { pose.hy -= 0.008; pose.tpitch += 0.15; P.paces(0.2, 1, STRIDE * short, 1, 0, P.PHASE); } else if (s.name === 'eat') REST.eat(1.2);
      const m = MIDST[s.name]; if (m) { const A = ACTS[m[0]]; become(pose, A.over ? POSES.sit : POSES.stand); ctx.k = ctx.way = 1; A.pose(m[1], ctx); }
      Object.assign(ext, extNew); pose.eye = SHUT.has(s.name) ? 0 : 1;
      if (eyes) {
        const body = at.yaw + pose.twist + pose.bend / 2, d = Math.hypot(eyes.x - at.x, eyes.z - at.z); pose.hroll *= 0.3;
        pose.hyaw = clamp(turnTo(d < 0.05 ? body : heading(at.x, at.z, eyes.x, eyes.z), body), -1.1, 1.1); pose.hpitch = clamp(Math.atan2(eyes.y - at.y - pose.y - 0.15, Math.max(0.25, d)), -0.6, 0.55) * 0.8;
      }
      if (s.k < 1) { s.k = Math.min(1, s.k + dt / 0.3); const k = smooth(s.k); for (const n of FIELDS) now[n] = old[n] + (pose[n] - old[n]) * k; for (let i = 0; i < 16; i++) now.f[i] = old.f[i] + (pose.f[i] - old.f[i]) * k; } else become(now, pose);
      draw();
    }

    // ---------- every frame ----------
    function update(dt, clock, away = 0) {
      if (stance) { if (away > NEARBY !== rough) { rough = !rough; mesh.geometry = rough ? bare.far : bare.near; } still(clamp(dt || 0, 0, 0.1)); return; }
      dt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.5); t += dt; due += dt; far = away > ((H.catPlan && H.catPlan.FAR) || 14);
      const plain = away > NEARBY + (rough ? 0 : 0.6); if (plain !== rough) { rough = plain; mesh.geometry = rough ? bare.far : bare.near; }
      if (!hop) { root.position.set(at.x, at.y, at.z); root.rotation.y = at.yaw + ext.turn; } if (far && due < 0.11 && !hop) return;
      const step = due; due = 0; P.seed = seed; shade.visible = !((act && act.A.held) || how === 'held'); if (!shade.visible || (act && act.on)) { Object.assign(last, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, t }); going = moving = bend = 0; } else travel(step); if (moving > 0.05 && how !== 'stand') rest('stand');
      become(pose, POSES.stand); more.breath = more.earL = more.earR = more.flick = 0; Object.assign(extNew, NONE); held3 = null;
      if (hop) { state = 'hop'; leap(); } else if (act && act.on && t - act.from - act.aim < act.A.T) { state = act.key; if (act.A.over) REST[act.A.over](t - since); else pose.eye = blink(t + seed % 7); perform(); } else { if (act) perform(); state = moving > 0.05 ? (going > 1.3 ? 'run' : 'walk') : how === 'beside' ? 'curl' : how === 'nook' ? 'loaf' : ASLEEP.has(how) ? 'sleep' : how; REST[how](t - since); if (moving > 0) { const m = moving; walk(); pose.hpitch *= 1 - 0.6 * m; } }
      if (feel) feels();
      watching = lerp(watching, eyes && state !== 'sleep' && state !== 'curl' && state !== 'eat' && state !== 'hop' ? 1 : 0, 1 - Math.exp(-step * 7)); if (eyes && watching > 0.01) regard(watching, step); else gaze.on = false;
      // out of what it was doing into what it does now
      const u = clamp((t - from) / takes, 0, 1);
      if (u < 1) { const k = smooth(u); for (const n of FIELDS) now[n] = old[n] + (pose[n] - old[n]) * k; for (let i = 0; i < 16; i++) now.f[i] = old.f[i]; stepTo(now, pose, u); for (const n of EXTRA) ext[n] = lerp(extOld[n], extNew[n], k); } else { become(now, pose); Object.assign(ext, extNew); }
      if (act && !act.A.over) for (const n of EXTRA) ext[n] = extNew[n] + (u < 1 ? extOld[n] * (1 - smooth(u)) : 0); draw(); place(); stick();
    }
    function draw() {
      root.position.set(at.x, at.y, at.z); root.rotation.y = at.yaw + ext.turn; P.apply(bones, now, S);
      const h = 0.10, c = Math.cos(ext.roll), s = Math.sin(ext.roll); tip.rotation.z = ext.roll; tip.position.set(h * s + ext.side, h - h * c + ext.up, ext.ahead);
      const curl = clamp(Math.abs(now.bend) / 3, 0, 1), upright = clamp(now.pitch, 0, 1), floor = hop ? Math.min(hop.y, hop.to.y) - at.y : 0, high = clamp((ext.up - floor) / 0.5, 0, 1), wide = 1 + 0.3 * high;
      shade.position.set(ext.side, floor + 0.012, 0.02 * (1 - curl) + ext.ahead); shade.scale.set(lerp(1, 1.18, curl) * wide, lerp(lerp(1, 0.74, upright), 0.84, curl) * wide, 1); shade.material.opacity = 0.8 * (1 - 0.6 * high);
    }
    const V = new THREE.Vector3(), W1 = new THREE.Matrix4(), anchors = new Map();
    const body = {
      kind: made.key, root, group: root, at, onSound: null, get state() { return state; }, get busy() { return !!(hop || act); },
      get still() { const on = act && act.on && act.key; return on ? ALIKE[on] || (STILL[act.A.over] ? act.A.over : 'stand') : hop ? 'leap' : moving > 0.05 ? 'walk' : how === 'nook' ? 'sit' : how === 'tummy' ? 'belly' : ASLEEP.has(how) ? 'sleep' : how; },
      go(v) { speed = Math.max(0, Number(v) || 0); }, rest, jump,
      play, mood, stop() { if (act) finish(true); },
      pose(name, quick = false) { if (!stance || !STILL[name] || (name === stance.name && (stance.k === 1 || !quick))) return; change(1); stance = { name, k: quick ? 1 : 0 }; },
      // Resolved once it can be seen. wear.patches: its owner's (look.patches), for the scarf made of them.
      wear(things) {
        const w = things || {}, key = [w.neck, w.head, w.back, w.neck === 'artscarf' ? (w.patches || []).join() : ''].join('|'); if (key === worn) return dress ? dress.ready : Promise.resolve();
        worn = key; const old = dress; dress = dressed(THREE, made, w); bare = dress || made; mesh.geometry = rough ? bare.far : bare.near; mesh.material = bare.material; if (old) old.dispose(); return dress ? dress.ready : Promise.resolve();
      },
      // Something of one's own that goes along: 'head' (over it), 'neck' (under its chin), 'back', 'mouth'; anything else: the whole cat.
      anchor(name) {
        if (anchors.has(name)) return anchors.get(name); const f = fitOf(THREE, made), spot = { head: [HEAD, f.top], neck: [SPINE - 1, f.under], back: [MID, f.over(0)], mouth: [HEAD, new THREE.Matrix4().setPosition(made.rest[HEAD][0], made.rest[HEAD][1] - 0.074, made.rest[HEAD][2] - 0.150 * look.head[2])] }[name]; if (!spot) return tip;
        const o = new THREE.Object3D(), r = made.rest[spot[0]]; spot[1].decompose(o.position, o.quaternion, o.scale); o.position.sub(V.set(...r)); bones[spot[0]].add(o); anchors.set(name, o); return o;
      },
      // Something it carries about in its mouth, one of 'flower' 'ball' 'fish' 'gift', or null.
      get brings() { return ctx.brings; }, set brings(key) { ctx.brings = key; },
      carry(key) { mouth = key && THING[key] ? key : null; if (mouth) prop(mouth, 'mouth'); else shown = false; },
      // What has stuck to it out there.
      crown(key) { if (topper) topper.removeFromParent(); topper = null; if (!key || !THING[key]) return; topper = propOf(THREE, key); topper.scale.setScalar(1.7); topper.position.set(0.012, 0.010, -0.012); topper.rotation.set(0.25, 0.7, 0.20); body.anchor(worn.split('|')[1] ? 'back' : 'head').add(topper); },
      look(x, y, z) { eyes = x == null ? null : { x, y: y || 0, z }; },
      grip() { if (!held3 || !act) return null; const a = root.rotation.y, c = Math.cos(a), s = Math.sin(a), [x, y, z] = held3; return { x: at.x + x * c + z * s, y: at.y + y, z: at.z - x * s + z * c, spin: heldSpin }; },
      hand() { V.set(0, 0.128 * look.head[1] + 0.03, -0.02).applyMatrix4(bones[HEAD].matrix); root.updateMatrixWorld(); return tip.localToWorld(V); },
      update, dispose() { mesh.skeleton.dispose(); if (dress) dress.dispose(); mood(null); if (root.parent) root.parent.remove(root); shade.geometry.dispose(); shade.material.dispose(); },
    };
    draw(); body.mesh = mesh; return body;
  }

  H.catBody = { create, warm, ready, picture, knows, beside, STILLS, LOOKS, toy: propOf, parts: { model, soft, mix, between, puppet, POSES, FIELDS, CURLED, ROUSED, become, blend, stepTo, COATS, HEAD, CHEST, MID, TURN_R, TURN_REACH, STRIDE } };

  // ==================== its picture ====================
  // For cards, lists and the map: it sits, a little turned, on nothing at all. Worked out here and not
  // by the graphics card, so nobody has to hand over a renderer; one after the other and in small portions,
  // so that a phone does not stop for it.
  const pictures = new Map(), queue = []; let working = false; const PICTURE = 256;
  // A canvas at once; it is filled as soon as its turn has come, a large one before all the small ones of a list (canvas.ready: a promise). The same cat, dressed the same way, is worked out once.
  function picture(kind, size = 96, wear = null) {
    const w = wear || {}, key = [LOOKS[kind] ? kind : 'cheese', w.neck, w.head, w.back, w.neck === 'artscarf' ? (w.patches || []).join() : ''].join('|'), N = Math.round(clamp(size, 16, 512)), c = canvas(N, N);
    if (!pictures.has(key)) {
      pictures.set(key, new Promise(done => queue[size > 255 ? 'unshift' : 'push'](async () => { try { done(await taken(kind, w)); } catch (e) { console.error('hall cat picture error:', e); pictures.delete(key); done(null); } }))); if (pictures.size > 60) pictures.delete(pictures.keys().next().value); if (!working) next();
    }
    c.ready = pictures.get(key).then(p => { if (p) { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, N, N); } return c; }); return c;
  }
  async function next() { working = true; while (queue.length) await queue.shift()(); working = false; }
  async function taken(kind, wear) {
    const THREE = await H.loadThree(); await ready(THREE, kind); await pause(); const body = create({ THREE, kind }); body.at.yaw = wear.back ? 1.02 : 0.42; await body.wear(wear); await pause(); if (!wear.back) body.rest('sit'); body.look(0, 0.5, -2); const open = () => body.mesh.skeleton.bones[EYES].matrix.elements[5];
    // (what it has on its back is better seen while it stands sideways; nobody blinks in a picture, and everybody looks at whoever looks at it)
    for (let i = 0; i < 4; i++) body.update(0.45, 0, 0); let wide = open(); for (let i = 0; i < 30 && !(open() >= wide && wide > 0.9); i++) { wide = Math.max(wide, open()); body.update(0.1, 0, 0); } try { return await gently(drawn(THREE, body)); } finally { body.dispose(); }
  }
  function* drawn(THREE, body) {
    const N = PICTURE * 2, { mesh, root } = body, g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color, m = p.count, v = new THREE.Vector3(), e = new THREE.Vector3(), sheet = mesh.material.map.image, W = sheet.width, D = sheet.height, coat = sheet.getContext('2d').getImageData(0, 0, W, D).data;
    root.updateMatrixWorld(true); mesh.skeleton.update(); const eye = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0.62, -2), new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 1, 0)).invert().multiply(mesh.matrixWorld), turned = new THREE.Matrix4().copy(mesh.matrixWorld), P = new Float32Array(m * 3), Q = new Float32Array(m * 3); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < m; i++) {
      if (!(i & 63)) yield; mesh.applyBoneTransform(i, v.fromBufferAttribute(p, i)); mesh.applyBoneTransform(i, e.fromBufferAttribute(p, i).addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), 0.002)); e.sub(v).transformDirection(turned); Q[i * 3] = e.x; Q[i * 3 + 1] = e.y; Q[i * 3 + 2] = e.z;
      v.applyMatrix4(eye); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const half = Math.max(x1 - x0, y1 - y0) * 0.53, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, s = N / 2 / half, deep = new Float32Array(N * N).fill(-1e9), img = new ImageData(N, N), out = img.data, lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), code = x => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.max(x, 0) ** (1 / 2.4) - 0.055);
    const L = H.LIGHT, rgb = c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }, sky = rgb(L.sky), ground = rgb(L.ground), sun = rgb(L.sun), to = new THREE.Vector3(...L.sunAt).normalize(), idx = g.index.array, sx = i => (P[i * 3] - mx + half) * s, sy = i => (half - P[i * 3 + 1] + my) * s;
    for (let t = 0; t < idx.length; t += 3) {
      if (!(t % 48)) yield; const a = idx[t], b = idx[t + 1], c = idx[t + 2], ax = sx(a), ay = sy(a), bx = sx(b), by = sy(b), cx = sx(c), cy = sy(c), area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (area >= -1e-6) continue;      // seen from behind
      const u0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), u1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), v0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), v1 = Math.min(N - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
        const px = x + 0.5, py = y + 0.5, B = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area, C = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area, A = 1 - B - C; if (A < 0 || B < 0 || C < 0) continue;
        const z = A * P[a * 3 + 2] + B * P[b * 3 + 2] + C * P[c * 3 + 2], o = y * N + x; if (z <= deep[o]) continue; deep[o] = z;
        let nx = A * Q[a * 3] + B * Q[b * 3] + C * Q[c * 3], ny = A * Q[a * 3 + 1] + B * Q[b * 3 + 1] + C * Q[c * 3 + 1], nz = A * Q[a * 3 + 2] + B * Q[b * 3 + 2] + C * Q[c * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const h = ny * 0.5 + 0.5, d = Math.max(0, nx * to.x + ny * to.y + nz * to.z), lit = i => (L.hemi * lerp(ground[i], sky[i], h) + L.sunPower * sun[i] * d) / PI, k = smooth((lit(0) * 0.34 + lit(1) * 0.48 + lit(2) * 0.18 - 0.36) / 0.76), tx = clamp(Math.floor((A * uv.getX(a) + B * uv.getX(b) + C * uv.getX(c)) * W), 0, W - 1), ty = clamp(Math.floor((1 - (A * uv.getY(a) + B * uv.getY(b) + C * uv.getY(c))) * D), 0, D - 1), q = (ty * W + tx) * 4;
        for (let i = 0; i < 3; i++) { const fur = lin[coat[q + i]] * (A * col.array[a * 3 + i] + B * col.array[b * 3 + i] + C * col.array[c * 3 + i]); out[o * 4 + i] = code(fur * lerp([0.80, 0.62, 0.47][i], [1.03, 1.01, 0.97][i], k)); } out[o * 4 + 3] = 255;
      }
    }
    yield; const big = canvas(N, N), small = canvas(PICTURE, PICTURE), G = small.getContext('2d'); big.getContext('2d').putImageData(img, 0, 0); G.imageSmoothingQuality = 'high'; G.drawImage(big, 0, 0, PICTURE, PICTURE); return small;
  }
})(window.Hall = window.Hall || {});
