// Hall.cats — the hall's cats (2026-12-24), one for every four artists' rooms
// and at home in all of them. A cat goes from the main room into an artist's
// room, out again and into the next. Wherever it is, it sits or sleeps for half
// a minute to a minute, on the floor or up on a bench, strolls through the room
// and rests somewhere else. It looks up at whoever comes close, or gets up for
// them, comes for a treat and likes to be stroked. Needs hall-core.js,
// hall-items.js, hall-world.js.
//
// Hall.cats.create({ THREE, rooms, world }) -> cats        one for the page
//   rooms   every room there is ({ id, kind, works }: `all` of hall-data.js), also those this visitor is
//           not shown. The cats go there all the same: without them somebody who has blocked an artist
//           would see the cats elsewhere than the others
//   world   Hall.world, for the doors, benches, quiet corners and ways of the room that stands
//   cats.root                      THREE.Group in world space: into the scene, once
//   cats.enter(room | null)        I am in this room now (after world.openRoom); null: in none
//   cats.update(dt, now, people)   now = Date.now(); people: [{ id, x, z, seat, up }] everybody in the room, me
//                                  too; seat: the id of the seat they sit on, or null; up: metres it lifts them
//   cats.here                      the cats in my room: [{ id, x, y, z, eating, stroked, state }], id 0, 1, 2 …
//                                  state 'sleep' | 'sit' | 'stand' | 'walk' | 'stretch' | 'hop' | 'eat'
//   cats.nearest(x, z)             { cat, d } or null
//   cats.feed({ cat, key, x, z, at })   a treat thrown at `at` (Date.now()) by somebody at x, z -> { x, y, z },
//                                  the place before the cat's nose where it lands 0.8 s later and is drawn
//                                  HERE from then on; or null: that cat is eating, or not near them
//   cats.pet({ cat, x, z, at, who })    who, one of people, puts a hand on it at `at`, standing at x, z -> { x, y, z,
//                                  from, to, cat, hand, stop }: where it is stroked, from when to when (Date.now()),
//                                  the cat as in cats.here, hand() = where the palm belongs at this moment ({ x, y,
//                                  z }, or null when it is over or the cat gone), and stop() for when it is taken
//                                  away early. One that rests stays as it is; one that is up and about comes to
//                                  them. Or null: that cat is eating, or not near them
//   cats.sitsOn(seatId)            a cat is on that seat or about to jump up: no place for a person
//   cats.onSound = (name, cat) => {}    'meow' it has seen the treat, or comes to be stroked · 'catEat' a bite ·
//                                  'purr' after the last, and under a hand
//   cats.dispose()
//
// EVERYBODY SEES THE SAME CATS WITHOUT A MESSAGE. Which room a cat is in follows
// from the clock (tour, roomAt), and what it does there for its STAY seconds from
// the clock, its number and the room (stay): that plan is worked out once, when it
// comes in, and after that only looked up. What people do changes it for a moment —
// a treat, a hand, somebody coming close, somebody on its seat — in the same way on
// every screen, and then the cat walks back to where the plan has it (rejoin). It
// never jumps from one place to another.
//
// HOW IT IS BUILT. One skinned mesh, modelled standing at the origin and tied to
// 29 bones. What a cat does is a script: steps, each with the place and moment it
// begins at. A pose (POSES) says where spine, head, feet and tail are; `act` says
// what a step makes of it. Two draw calls each: the cat and its shadow.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, smooth, heading, forward, rng, hash } = H.util;
  const PI = Math.PI;

  H.cats = { create };

  // ---------- a cat's day ----------
  const ROOMS_EACH = 4;                   // one cat for so many artists' rooms
  const STAY = 220, AWAY = 0.8;           // s in a room; the last of them it is between two rooms
  const REST = [30, 60], BENCH = 0.4;     // s in one place; how often that is a bench
  const SPEED = 0.52, TROT = 0.78, RAMP = 0.55;      // m/s strolling, and when it has somewhere to be; seconds to get going and to stop
  const TURN = 1.9, TURN_R = 0.12;        // rad/s, turning on the spot; m from its middle to a foot
  const BREATH = 4;                       // s
  const NEAR = 1.4, FAR = 2.1, AGAIN = 45;           // m: somebody has come close, has left again; s until it reacts to the same one again
  const REACH = 4;                        // m: a treat thrown from further off is none
  const FLIGHT = 0.8;                     // s a treat is in the air (js/hall-actors.js)
  const BITES = 8, BITE = 0.55;           // of a treat; s each
  const EAT = 0.35;                       // m from the middle of the cat to the treat it is eating
  const PET = 6, STROKE = 1.5;            // s: how long it is stroked; once down its back and to its head again
  const KNEE = 0.52, HAND = 1.8;          // m: where it stands before whoever strokes it; how far it comes for that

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

  // ---------- coats ----------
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
  const FIELDS = Object.keys(POSES.stand).filter(k => k !== 'f'), PLACE = ['x', 'y', 'z', 'yaw'], TOP = ['breath', 'earL', 'earR', 'flick'];
  const ROW = FIELDS.length + 24, YAW = FIELDS.length + 19;                // everything that is drawn of a cat as one row of numbers: pose, feet, PLACE, TOP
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
    // Headings run on without a jump at half a turn, and are smoothed: it swings round a sharp corner.
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), h = heading(x[a], z[a], x[b], z[b]); yaw[i] = i ? yaw[i - 1] + turnTo(h, yaw[i - 1]) : h; }
    for (let k = 0, most = 1; k < 8 || (most > 0.34 && k < 60); k++) { most = 0; for (let i = 1, before = yaw[0]; i < n; i++) { const v = yaw[i]; yaw[i] = (before + v + yaw[i + 1]) / 3; most = Math.max(most, Math.abs(yaw[i] - yaw[i - 1])); before = v; } }
    return { len, step, n, x, z, yaw, end: p[p.length - 1] };
  }
  function along(path, a, s) { const k = clamp(s / path.step, 0, path.n), i = Math.min(path.n - 1, Math.floor(k)); return a[i] + (a[i + 1] - a[i]) * (k - i); }
  // Setting off gently, walking, stopping gently.
  const pace = (len, v) => Math.min(v, len / RAMP), timeFor = (len, v) => len / pace(len, v) + RAMP;
  // How far it has come t seconds into this step.
  function covered(s, t) { const len = s.path.len, v = pace(len, s.v), left = s.dur - t; return t < RAMP ? v * t * t / (2 * RAMP) : left < RAMP ? len - v * left * left / (2 * RAMP) : v * (t - RAMP / 2); }

  // ---------- scripts ----------
  // What a cat does from the moment t on, step after step; each begins where the one before has brought it. `p` is
  // where it is at the end of it all. Set while steps are added, and noted in them: `seat`, the seat of a bench it is
  // on or is getting on to, and `rest`, the rest they belong to. `bench`: the one it is up on by now.
  function script(t, place) {
    const p = { x: place.x, y: place.y || 0, z: place.z, yaw: place.yaw || 0 };
    let eyes = null, seen = 0, on = 0, since = 0;                           // whom its head follows; how much until `since` and from then on
    const sc = {
      steps: [], from: t, p, seat: null, rest: null, bench: null, before: null, get end() { return t; },
      add(kind, dur, o) {
        dur = Math.max(0, dur); sc.steps.push({ kind, from: t, dur, x: p.x, y: p.y, z: p.z, yaw: p.yaw, seat: sc.seat, rest: sc.rest, eyes: seen || on ? eyes : null, seen, on, since, ...o });
        t += dur; return sc;
      },
      watch(who) { seen = lerp(seen, on, smooth((t - since) / 0.35)); since = t; if (who) eyes = who; on = who ? 1 : 0; return sc; },
      // `to`: where it stands afterwards, a step or two from here.
      turn(yaw, quick = 1, to = p) {
        const by = turnTo(yaw, p.yaw), dx = to.x - p.x, dz = to.z - p.z, len = Math.hypot(dx, dz);
        if (Math.abs(by) > 0.002 || len > 0.005) { sc.add('turn', Math.max((0.3 + Math.abs(by) / TURN) / quick, len ? 0.3 + len / 0.45 : 0), { by, dx, dz, way: Math.abs(by) * TURN_R + len }); p.yaw += by; p.x += dx; p.z += dz; } return sc;
      },
      go(path, v = SPEED) {
        if (Array.isArray(path)) { for (const p of path) sc.go(p, v); return sc; } if (!path) return sc;
        sc.turn(path.yaw[0], v > SPEED ? 1.5 : 1); const off = p.yaw - path.yaw[0];           // whole turns made so far
        sc.add('walk', timeFor(path.len, v), { path, v, off }); p.x = path.end.x; p.z = path.end.z; p.yaw = path.yaw[path.n] + off; return sc;
      },
      // Stops on the way, t seconds into the walking step w.
      halt(w, t) {
        const dur = clamp(w.dur - t, 0.01, 0.4), d = covered(w, t), slow = Math.max(0, covered(w, t + 0.01) - d) * 100, a = w.path, to = d + slow * dur / 2;
        sc.add('halt', dur, { path: a, off: w.off, d, slow, size: clamp(Math.min(t, w.dur - t) / RAMP * 1.3, 0, 1) }); p.x = along(a, a.x, to); p.z = along(a, a.z, to); p.yaw = along(a, a.yaw, to) + w.off; return sc;
      },
      // A leap to a place at another height. The first part of it is a crouch.
      hop(to, y) { const up = y > p.y; sc.add('hop', up ? 1.6 : 1.25, { tx: to.x, ty: y, tz: to.z, ready: up ? 0.66 : 0.36 }); p.x = to.x; p.y = y; p.z = to.z; return sc; },
    };
    return sc;
  }
  // The step for this moment. Time mostly runs on, so the last one found is tried first.
  function stepAt(sc, t) {
    const l = sc.steps; let i = sc.i || 0; if (t < l[i].from) i = 0;
    while (i < l.length - 1 && t >= l[i + 1].from) i++;
    sc.i = i; return l[i];
  }

  // ---------- which room when ----------
  // All cats go the same round through the whole hall, each at another place of it: through the doors there are, into
  // every artist's room equally often, in an order that looks like none. Every artist's room is linked to the main room it
  // belongs to, whether it has a door there at this hour or not: the round must be the same for somebody who has had the
  // page open for hours.
  function tour(rooms) {
    const mains = rooms.filter(r => r.kind === 'main').map(r => r.id), next = new Map(rooms.map(r => [r.id, new Set()])), main = mains[0] ?? rooms[0].id;
    const link = (a, b) => { if (a !== b && next.has(a) && next.has(b)) { next.get(a).add(b); next.get(b).add(a); } };
    for (const r of rooms) { let doors = []; try { doors = H.world.doorsOf(r, rooms, 0); } catch (e) { console.error('hall cat doors error:', e); } for (const to of doors) link(r.id, to.id); }
    for (const [id, to] of next) if (!to.size) link(main, id);               // only the menu leads there
    // The rooms after a as far as b; from a to a: out and in again.
    function way(a, b) {
      const from = new Map(), line = [a], out = [];
      for (let i = 0; i < line.length && !from.has(b); i++) for (const n of next.get(line[i])) if (!from.has(n)) { from.set(n, line[i]); line.push(n); }
      for (let id = b; ;) { out.unshift(id); id = from.get(id); if (id === a || id === undefined) return out; }
    }
    // Main rooms lie on the way anyway, unless no artist's door is in them.
    let goals = [...next.keys()].filter(id => !mains.includes(id) || [...next.get(id)].every(n => mains.includes(n))).sort(); if (!goals.length) goals = [main];
    const r = rng(hash(goals.join())), order = [], out = [];
    for (let rounds = clamp(Math.floor(240 / goals.length), 1, 4); rounds > 0; rounds--) {
      const l = goals.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      if (l.length > 1 && l[0] === order[order.length - 1]) l.push(l.shift());
      order.push(...l);
    }
    let at = order[order.length - 1]; for (const id of order) { out.push(...way(at, id)); at = id; }
    return out;
  }
  // n numbers from a to b that add up to `sum` — out of that range only if there are no others.
  function share(n, sum, a, b, r) {
    const q = clamp((sum / n - a) / (b - a), 0, 1), w = Array.from({ length: n }, r), m = w.reduce((x, y) => x + y, 0) / n;
    const out = w.map(x => a + (b - a) * (m > q ? x * q / m : 1 - (1 - x) * (1 - q) / Math.max(1e-6, 1 - m))), off = (sum - out.reduce((x, y) => x + y, 0)) / n;
    return out.map(x => x + off);
  }
  // No two cats go through the doors at the same moment: how much of a stay cat i is ahead of cat 0. Little for the
  // first few, so that one comes into the main room about when the other leaves it.
  const ahead = i => (i * 0.16) % 1;
  // The place of the round each cat begins at: spread evenly, then shifted until two of them share a room as seldom as can be.
  function spread(round, n) {
    const T = round.length, names = [...new Set(round)], r = round.map(id => names.indexOf(id)), at = [], most = Math.min(24, T - 1, Math.floor(2e7 / (n * n * T)));
    for (let i = 0; i < n; i++) {
      const mid = Math.round(i * T / n); let best = mid % T, least = Infinity;
      for (let d = 0; d <= most; d++) {
        const p = (mid + (d % 2 ? -1 : 1) * ((d + 1) >> 1) + T * 2) % T; let cost = d * 0.01;
        // Each stay of cat i falls into two of cat j's.
        for (let j = 0; j < i; j++) {
          const early = ahead(i) - ahead(j), other = early > 0 ? T - 1 : 1, k1 = Math.abs(early);
          for (let k = 0; k < T; k++) { const a = r[(k + p) % T]; if (a === r[(k + at[j]) % T]) cost += 1 - k1; if (a === r[(k + at[j] + other) % T]) cost += k1; }
        }
        if (cost < least) { least = cost; best = p; }
      }
      at.push(best);
    }
    return at;
  }
  // A number from 0 to 1 that belongs to n; costs nothing, unlike rng.
  function dice(seed, n) { let t = Math.imul(seed ^ Math.imul(n, 0x9E3779B1), 0x85EBCA6B); t ^= t >>> 15; t = Math.imul(t, 0xC2B2AE35); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; }
  // What there is to see of a cat that sits somewhere for `dur` seconds, one little thing after the other: it closes
  // its eyes slowly and opens them again, licks a paw, tucks its paws in and dozes.
  function sitting(seed, dur) {
    const r = rng(seed), acts = []; let t = 2.4 + r() * 2.5, licked = false, dozed = false;
    while (t < dur - 4) {
      const q = r(), left = dur - 1.6 - t; let kind = 'nod', len = 2.6;
      if (!dozed && left > 13 && q < 0.30) { kind = 'loaf'; len = Math.min(left, 13 + r() * 12); dozed = true; }
      else if (!licked && left > 6.5 && q < 0.62) { kind = 'lick'; len = 5 + r() * 1.5; licked = true; }
      acts.push({ kind, from: t, to: t + len }); t += len + 1.5 + r() * 4.5;
    }
    return { seed, acts };
  }

  // ==================== the cats ====================
  function create({ THREE, rooms, world }) {
    const N = Math.max(1, Math.floor(rooms.filter(r => r.kind === 'artist').length / ROOMS_EACH));
    const round = tour(rooms), T = round.length, first = spread(round, N);
    const stayAt = (id, t) => Math.floor(t / STAY + ahead(id)), stayFrom = (id, k) => (k - ahead(id)) * STAY, roomAt = (id, k) => round[(((k + first[id]) % T) + T) % T];
    const root = new THREE.Group();
    const all = Array.from({ length: N }, (_, id) => ({
      id, out: { id, x: 0, y: 0, z: 0, eating: false, stroked: false, state: 'sit' },             // out: what the page is given
      body: null, at: { x: 0, y: 0, z: 0, yaw: 0 }, script: null,                                 // where it was drawn last, and what it was doing
      row: new Float64Array(ROW), past: new Float64Array(ROW), gap: new Float64Array(ROW), changed: -9,      // all of it, in the last frame and the one before (draw)
      detour: null, meal: null, hands: [], look: null, met: new Map(), gaze: { on: false, yaw: 0, pitch: 0, vy: 0, vp: 0 },
    }));

    // ---------- a pose put into the bones ----------
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const spine = Array.from({ length: SPINE }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));
    let bones = null;                                                        // of the cat whose turn it is
    // What comes on top of a pose, set anew for every frame.
    const more = { breath: 0, earL: 0, earR: 0, flick: 0 };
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
      const eye = clamp(p.eye, 0, 1), open = eye > 0.12, o = open ? 1 : 0, l = open ? 0 : 1, yawn = clamp(p.mouth, 0, 1.2);
      onHead(EYES, 0, EYE[1], EYE[2], 0, 0, o, o * eye, o); onHead(LIDS, 0, EYE[1], EYE[2], 0, 0, l, l, l); onHead(MOUTH, 0, JAW[1], JAW[2], 0, 0, yawn, yawn, yawn);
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
        const flat = Math.cos(pitch) * SEG, dx = Math.sin(yaw) * flat, dz = Math.cos(yaw) * flat, y1 = Math.max(TAIL_R, y + Math.sin(pitch) * SEG);
        bone(TAILS + i, x + dx / 2, (y + y1) / 2, z + dz / 2, -Math.atan2(y1 - y, flat), yaw, 0, 1, 1, 1);
        x += dx; y = y1; z += dz; yaw += p.tcy + (i > 2 ? more.flick : 0); pitch += p.tcp + (i > 3 ? p.tip * (i - 3) : 0);
      }
    }

    // ---------- one moment of a step ----------
    // Each act puts the cat's place into `spot` and its body into `pose`, which begin as the place where the step
    // begins and a cat standing there. Every step ends where the next one starts. t: seconds into the step.
    const pose = clone(POSES.stand), spot = { x: 0, y: 0, z: 0, yaw: 0, floor: 0 };              // floor: the height of what is under it
    let seed = 0, calm = 0;                                                   // whose dice are thrown; how much a hand is on it
    const blink = abs => { const k = abs % 3.7; return k < 0.2 ? Math.abs(k / 0.1 - 1) : 1; };
    const hump = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));      // rises from a to b, falls from c to d

    // The feet of a cat that has come `dist` metres and turns `spin` radians in
    // each of them; ahead: 1 walking, 0 turning on the spot (then dist is what a
    // foot TURN_R from the middle has come). Each foot stands still on the floor
    // for 64 % of its round, `reach` in front of its place to `reach` behind it,
    // and they go in this order: hind left, front left, hind right, front right.
    const PHASE = [0.75, 0.25, 0, 0.5], STANDS = 0.64, STRIDE = 0.096, TURN_REACH = 0.045;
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
    // Walking, d metres along the path of step s. size: how big its steps are, and how much it leans into the bends.
    function stride(s, d, size) {
      const p = s.path, keen = smooth(size), yaw = along(p, p.yaw, d), ahead = along(p, p.yaw, d + 0.11), behind = along(p, p.yaw, d - 0.11), small = clamp(p.len / 0.5, 0.45, 1);
      spot.x = along(p, p.x, d); spot.z = along(p, p.z, d); spot.yaw = yaw + s.off;
      pose.bend += clamp(ahead - behind, -1, 1) * keen; pose.hyaw += clamp((along(p, p.yaw, d + 0.35) - yaw) * 0.45, -0.5, 0.5) * keen; pose.hy -= 0.008 * size;
      stepping(d, size * small, STRIDE * small, 1, clamp((ahead - behind) / 0.22, -4, 4));
    }
    // Every nine seconds an ear, the tail's tip, the head or nothing at all twitches.
    function twitch(abs, side, depth) {
      const cell = Math.floor(abs / 9), what = Math.floor(dice(seed, cell) * 5), k = (abs - cell * 9 - 1 - 6 * dice(seed + 1, cell)) / 1.1; if (k <= 0 || k >= 1) return;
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

    const act = {
      still(s, t, abs) { const k = smooth(Math.min(t, s.dur - t) / 0.5); wander(s.seed || 1, t + LOOKS, k * (1 - calm)); pose.eye = blink(abs); more.flick = 0.05 * Math.sin(t * 2.1) * k; return 'stand'; },
      turn(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u), dir = Math.sign(s.by), on = Math.sin(PI * u) ** 2;
        spot.yaw = s.yaw + s.by * k; spot.x += s.dx * k; spot.z += s.dz * k; pose.bend += dir * Math.min(0.9, Math.abs(s.by) * 0.6) * on; pose.hyaw += dir * 0.25 * on; pose.eye = blink(abs);
        stepping(s.way * k, Math.min(1, Math.min(u, 1 - u) * 5), clamp(0.17 * s.way / s.dur, TURN_REACH, 0.095), -(s.dx * Math.sin(spot.yaw) + s.dz * Math.cos(spot.yaw)) / s.way, s.by / s.way); return 'walk';
      },
      walk(s, t, abs) { stride(s, covered(s, t), clamp(Math.min(t, s.dur - t) / RAMP * 1.3, 0, 1)); pose.eye = blink(abs); return 'walk'; },
      // Comes to a stop on the way.
      halt(s, t, abs) { const u = clamp(t / s.dur, 0, 1), k = 1 - smooth(u); stride(s, s.d + s.slow * s.dur * (u - u * u / 2), s.size * k); pose.eye = blink(abs); return 'walk'; },
      // On to a bench or down from it: low first, then through the air like something thrown.
      hop(s, t, abs) {
        const up = s.ty > s.y, air = up ? 0.54 : 0.48, go = s.ready, end = go + air, u = clamp((t - go) / air, 0, 1), y0 = s.y, y1 = s.ty, top = Math.max(y0, y1) + (up ? 0.17 : 0.10);
        const a = Math.sqrt(top - y0), b = Math.sqrt(top - y1), w = u * (a + b), k = up ? Math.pow(u, 1.25) : u;
        spot.y = top - (w - a) * (w - a); spot.x = lerp(s.x, s.tx, k); spot.z = lerp(s.z, s.tz, k);
        const low = smooth(t / (go * 0.6)) * (1 - smooth((t - go) / 0.10)), flying = hump(t, go - 0.02, go + 0.12, end - 0.12, end + 0.02), land = hump(t, end - 0.08, end + 0.03, end + 0.05, s.dur);
        blend(pose, POSES.crouch, Math.max(low, land * 0.8));
        if (up) pose.twist += 0.07 * Math.sin(t * 24) * hump(t, 0.25, 0.4, go - 0.12, go); else pose.hpitch -= 0.55 * low;       // the bottom wiggles; or it looks where it will land
        blend(pose, POSES.leap, flying); tilt((up ? lerp(0.85, -0.30, u) : lerp(0.10, -0.62, u)) * flying); pose.eye = blink(abs);
        // The seat reaches a quarter of a metre round its middle.
        spot.floor = Math.hypot(spot.x - (up ? s.tx : s.x), spot.z - (up ? s.tz : s.z)) < 0.26 ? Math.max(y0, y1) : Math.min(y0, y1); return 'hop';
      },
      sit(s, t, abs) {
        const u = Math.min(t / 1.1, (s.dur - t) / 0.9), k = smooth(u); let keen = k;                                             // keen: how much it looks about
        blend(pose, POSES.sit, k, 0); stepTo(pose, POSES.sit, u); pose.eye = blink(abs); more.breath = 0.022 * Math.sin(t * 1.9) * k; more.flick = 0.09 * Math.sin(t * 1.3) * Math.sin(t * 0.37) * k;
        for (const a of s.acts) {
          if (t <= a.from || t >= a.to) continue;
          const w = Math.min(t - a.from, a.to - t);
          if (a.kind === 'nod') { pose.eye *= 1 - hump(t, a.from, a.from + 0.8, a.to - 0.9, a.to); pose.hpitch -= 0.05 * smooth(w / 0.8); keen *= 1 - 0.7 * smooth(w / 0.5); }
          else if (a.kind === 'loaf') { const q = smooth(w / 1.3); blend(pose, POSES.loaf, q, 0); stepTo(pose, POSES.loaf, w / 1.3); keen *= 1 - 0.75 * q; pose.eye *= 1 - smooth((w - 2.2) / 1.2); }
          else {
            const l = smooth(w / 0.7) * (1 - calm), lap = Math.sin((t - a.from) * TAU * 1.35) * l;
            blend(pose, POSES.lick, l); pose.hpitch -= 0.11 * lap; pose.hy += 0.006 * lap; pose.f[5] += 0.010 * lap; pose.mouth = 0.34 * Math.max(0, -lap); keen *= 1 - l;
          }
        }
        wander(s.seed, t, keen * (1 - calm)); twitch(abs, 1, k); return 'sit';
      },
      // Round and round on the place where it will lie, on a small circle.
      round(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), dir = Math.sign(s.by), k = (u < 0.12 ? u * u / 0.24 : u > 0.88 ? 0.88 - (1 - u) * (1 - u) / 0.24 : u - 0.06) / 0.88, on = smooth(Math.min(u, 1 - u) * 6);
        const wide = s.y > 0.05 ? 0.03 : 0.07, yaw = s.yaw + s.by * k, off = wide * on * dir; spot.yaw = yaw; spot.x += Math.cos(yaw) * off; spot.z -= Math.sin(yaw) * off;
        pose.bend += dir * 1.25 * on; pose.hyaw += dir * 0.35 * on; pose.hpitch -= 0.22 * on; pose.hy -= 0.02 * on; pose.y -= 0.014 * smooth((u - 0.5) * 2);
        pose.tpitch -= 0.2 * on; pose.tcy -= dir * 0.10 * on; pose.eye = blink(abs);
        stepping(Math.abs(s.by) * k * TURN_R, on, TURN_REACH, wide / TURN_R, dir / TURN_R); return 'walk';
      },
      curl(s, t, abs) {
        const low = smooth((t - 1.0) / 1.1); pose.y -= 0.014 * (1 - smooth(t / 0.8));
        blend(pose, ROUSED[s.side], smooth(t / 1.4)); trail(POSES.stand, ROUSED[s.side], smooth(t / 0.6)); pose.eye = (1 - smooth((t - 0.7) / 0.9)) * blink(abs);
        blend(pose, CURLED[s.side], low); asleep(abs, s.side, low); return 'sleep';
      },
      sleep(s, t, abs) { become(pose, CURLED[s.side]); asleep(abs, s.side, 1); return 'sleep'; },
      wake(s, t, abs) {
        become(pose, CURLED[s.side]); blend(pose, ROUSED[s.side], smooth(t / 1.1)); asleep(abs, s.side, 1 - smooth(t / 1.2));
        pose.eye = 0.6 * smooth((t - 0.5) / 0.6) * blink(abs); yawn(hump(t, 1.4, 2.1, 2.7, 3.4)); return 'sleep';
      },
      // Somebody has woken it: the head comes up at once.
      rouse(s, t, abs) { become(pose, CURLED[s.side]); blend(pose, ROUSED[s.side], smooth(t / 0.55)); pose.eye = 0.6 * smooth((t - 0.1) / 0.35) * blink(abs); return 'sleep'; },
      rise(s, t, abs) {
        const u = clamp(t / s.dur, 0, 1), k = smooth(u); blend(pose, ROUSED[s.side], 1 - k); trail(ROUSED[s.side], POSES.stand, smooth((u - 0.55) / 0.45));
        pose.eye = lerp(0.6, 1, k) * blink(abs); pose.y += 0.012 * Math.sin(PI * u); return 'stand';
      },
      stretch(s, t, abs) {
        const u = Math.min(t / 1.0, (s.dur - t) / 0.9), k = smooth(u), shiver = Math.sin(t * 46) * k; pose.eye = blink(abs);
        blend(pose, POSES.stretch, k, 0); stepTo(pose, POSES.stretch, u);
        pose.y += 0.0012 * shiver; pose.f[0] += 0.0015 * shiver; more.flick = 0.05 * Math.sin(t * 5) * k; return 'stretch';
      },
      // From sitting on to its feet.
      up(s, t, abs) { const u = 1 - t / s.dur; blend(pose, POSES.sit, smooth(u), 0); stepTo(pose, POSES.sit, u); pose.eye = blink(abs); return 'stand'; },
      // Pleased: the tail straight up, eyes closed slowly at the one it likes.
      glad(s, t, abs) {
        const k = smooth(Math.min(t / 0.6, (s.dur - t) / 0.6)), n = s.dur * 0.42; blend(pose, POSES.glad, k); more.flick = 0.06 * Math.sin(t * 5.2) * k; pose.tyaw += 0.10 * Math.sin(t * 2.6) * k;
        pose.eye = blink(abs) * (1 - hump(t, n, n + 0.5, n + 1.1, n + 1.7)); return 'stand';
      },
      sniff(s, t, abs) { const k = smooth(t / 0.45), nose = Math.sin(t * 21) * k * smooth((s.dur - t) / 0.2); blend(pose, POSES.eat, k, 0); pose.hpitch += 0.20 * k + 0.05 * nose; pose.hy += 0.030 * k; pose.hz -= 0.006 * nose; pose.eye = blink(abs); return 'eat'; },
      // A bite every BITE seconds; in between it lifts its head a little and chews.
      eat(s, t, abs) {
        const n = t / BITE, k = n - Math.floor(n), on = smooth(t / 0.25), out = smooth((s.dur - t) / 0.4), dip = Math.sin(PI * clamp(k / 0.45, 0, 1)) * on, chew = k > 0.45 ? Math.abs(Math.sin((k - 0.45) * PI * 5.4)) : 0;
        become(pose, POSES.eat); for (let i = 0; i < 16; i++) pose.f[i] = POSES.stand.f[i];
        pose.hpitch += lerp(0.20, 0.06, on) - 0.20 * dip + 0.05 * chew; pose.hy += lerp(0.030, 0.016, on) - 0.030 * dip; pose.mouth = 0.30 * dip + 0.10 * chew; pose.hroll = 0.09 * Math.sin(t * 2.3) * on * out;
        pose.eye = blink(abs) * (1 - smooth(t / 0.16)); more.earL = more.earR = 0.06 * chew; more.flick = 0.07 * Math.sin(t * 3.1) * out; pose.tyaw += 0.16 * Math.sin(t * 1.5) * out; return 'eat';
      },
      // It licks its lips, looks up at whoever it was and closes its eyes slowly.
      thank(s, t, abs) {
        const k = 1 - smooth(t / 0.55); act.glad(s, t, abs); blend(pose, POSES.eat, k, 0); pose.hy += 0.016 * k; pose.hpitch += 0.06 * k; pose.eye *= smooth((t - 0.25) / 0.2);
        pose.mouth = 0.26 * hump(t, 0.35, 0.5, 1.0, 1.2) * (0.5 + 0.5 * Math.sin(t * 19));
        if (s.by) { const u = clamp((t - 0.15) / 1.2, 0, 1), q = smooth(u); spot.yaw = s.yaw + s.by * q; stepping(Math.abs(s.by) * q * TURN_R, Math.min(1, Math.min(u, 1 - u) * 5), TURN_REACH, 0, Math.sign(s.by) / TURN_R); }
        return 'eat';
      },
    };
    // Turns the head toward a point, w of the way there.
    function regard(c, x, y, z, w, dt) {
      const g = c.gaze, d = Math.hypot(x - spot.x, z - spot.z), body = spot.yaw + pose.twist + pose.bend / 2, now = turnTo(g.yaw, body);
      let yaw = d < 0.05 ? 0 : turnTo(heading(spot.x, spot.z, x, z), body); if (g.on && Math.abs(yaw) > 2.2 && yaw * now < 0) yaw = -yaw;             // right behind it: it does not swing round to the other side
      yaw = clamp(yaw, -1.2, 1.2); const pitch = clamp(Math.atan2(y - spot.y - pose.y - 0.15, Math.max(0.25, d)), -0.75, 0.62);
      // The head swings there like something on a spring; g.yaw is where it points in the room, whatever the body does meanwhile.
      if (g.on) { dt = Math.min(dt, 0.05); g.vy += (turnTo(body + yaw, g.yaw) * 110 - g.vy * 21) * dt; g.vp += ((pitch - g.pitch) * 110 - g.vp * 21) * dt; g.yaw += g.vy * dt; g.pitch += g.vp * dt; }
      else { g.on = true; g.yaw = body + yaw; g.pitch = pitch; g.vy = g.vp = 0; }
      const by = turnTo(g.yaw, body), over = Math.abs(by) - 0.95, neck = over > 0 ? Math.sign(by) * (0.95 + 0.35 * Math.tanh(over / 0.35)) : by;      // as far as the neck goes
      pose.hyaw += (neck - pose.hyaw) * w; pose.hpitch += (g.pitch - pose.hpitch) * w; pose.hroll *= 1 - 0.7 * w;
    }
    // The pose as a row of numbers, and a row added to it.
    function read(row) { let i = 0; for (const n of FIELDS) row[i++] = pose[n]; for (let j = 0; j < 16; j++) row[i++] = pose.f[j]; for (const n of PLACE) row[i++] = spot[n]; for (const n of TOP) row[i++] = more[n]; }
    function add(row, k) { let i = 0; for (const n of FIELDS) pose[n] += row[i++] * k; for (let j = 0; j < 16; j++) pose.f[j] += row[i++] * k; for (const n of PLACE) spot[n] += row[i++] * k; for (const n of TOP) more[n] += row[i++] * k; }
    function start(s) { become(pose, POSES.stand); more.breath = more.earL = more.earR = more.flick = 0; spot.x = s.x; spot.y = spot.floor = s.y; spot.z = s.z; spot.yaw = s.yaw; }
    // Where a cat that follows this script is at the moment t, and in which step of it.
    function probe(sc, t) { const step = stepAt(sc, t); start(step); act[step.kind](step, clamp(t - step.from, 0, step.dur), t); return { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, step }; }

    // ==================== the room I am in ====================
    let room = null, spots = [], benches = [], strolls = [], doors = [], plans = new Map(), ways = new Map(), last = -1, crowd = [], hearts = null, took = 0, rate = 0;                    // last: when it was drawn; took: s the last frame lasted; rate: this one compared with it
    const free = (x, z, r) => { const s = world.settle(x, z, r); return Math.hypot(s.x - x, s.z - z) < 0.02; };
    // How far through a door somebody at x, z has gone, in metres; below 0: they are in the room. `through`: that door.
    let through = null;
    function beyond(x, z) { let most = -9; for (const k of doors) { const b = (x - k.x) * k.fx + (z - k.z) * k.fz; if (b > most) { most = b; through = k; } } return most; }
    function enter(next) {
      for (const c of all) { if (c.meal) clear(c); c.detour = c.look = c.script = null; c.hands = []; c.met.clear(); c.out.eating = false; if (c.body) c.body.group.visible = false; }
      if (hearts) hearts.visible = false; plans.clear(); ways.clear(); cats.here.length = 0; spots = []; benches = []; strolls = []; doors = []; last = -1; room = next || null; if (!room) return;
      doors = world.doors.map(d => {
        const f = forward(d.yaw), at = (out, side) => ({ x: d.x + f.x * out - f.z * side, z: d.z + f.z * out + f.x * side });
        return { key: 'd' + d.id, id: d.id, x: d.x, z: d.z, fx: f.x, fz: f.z, in: d.in || at(0.96, 0), aside: d.aside || at(0.56, 1.08), door: d };
      });
      strolls = (world.catWalk || []).map((q, i) => ({ key: 'w' + i, x: q.x, z: q.z, yaw: i * 2.4, seat: null }));
      spots = world.catSpots && world.catSpots.length ? world.catSpots.map((q, i) => ({ key: 's' + i, x: q.x, z: q.z, yaw: q.yaw, seat: null })) : strolls;
      // On to a bench it jumps from the floor in front of the seat: that is what x and z are.
      benches = (world.seats || []).map(s => { const f = forward(s.yaw); return { key: 'b' + s.id, x: s.x + f.x * 0.62, z: s.z + f.z * 0.62, yaw: s.yaw, seat: s, top: s.top || s.y }; }).filter(q => free(q.x, q.z, H.BODY_R - 0.03));
    }
    // The way from one place to another. If both have a key it is worked out only once.
    function way(a, b, via) {
      const key = a.key && b.key ? `${a.key}>${via ? via.key : ''}>${b.key}` : null; if (key && ways.has(key)) return ways.get(key);
      const line = a.in ? [a.aside, a.in] : [a];
      for (const [p, q] of via ? [[a, via], [via, b]] : [[a, b]]) { let r = null; try { r = world.route(p.x, p.z, q.x, q.z); } catch (e) { console.error('hall cat route error:', e); } line.push(...(r && r.length ? r : [{ x: q.x, z: q.z }])); }
      if (b.in) line.push(b.in, b.aside);
      // A corner a hand's breadth after it has set off or before it stops would only make it fidget.
      const end = line.length - 1, l = line.filter((q, i) => !(i === 1 && end > 1 && !far(q, line[0], 0.25)) && !(i === end - 1 && i > 1 && !far(q, line[end], 0.25)));
      // Where it goes back nearly the way it has come, it stops and turns round: there one path ends and the next begins.
      const path = []; for (let i = 1, from = 0; i < l.length; i++) if (i === l.length - 1 || Math.abs(turnTo(heading(l[i].x, l[i].z, l[i + 1].x, l[i + 1].z), heading(l[i - 1].x, l[i - 1].z, l[i].x, l[i].z))) > 2) { path.push(trace(l.slice(from, i + 1))); from = i; }
      if (key) { if (ways.size > 160) ways.clear(); ways.set(key, path); }
      return path;
    }

    // ---------- the plan for one stay ----------
    // Where it comes in or goes out: the door to that room. A room without one here (only the menu leads there, or I
    // have blocked its artist) gets another, the same for everybody. A hall of one room has no doors: there a stay
    // begins where the last one ended.
    function gate(id, n, other) {
      const q = hash(`${id}|${n}`); if (other === room.id || !doors.length) return spots[q % spots.length];
      // The door that leads there when the n-th stay begins: whoever came in before the full hour has other names over the doors.
      const to = world.doorTo ? world.doorTo(other, stayFrom(id, n) * 1000) : world.doors.find(d => d.id === other); return doors.find(k => k.door === to) || doors[q % doors.length];
    }
    // It takes aim first. The seat counts as its own from then on; if somebody sits there, it does not jump (makeWay).
    function onto(sc, q) { sc.seat = q.seat.id; sc.turn(q.yaw + PI); sc.watch({ x: q.seat.x, y: q.top, z: q.seat.z }); sc.add('still', 0.7); sc.watch(null); sc.hop(q.seat, q.top); sc.bench = q; }
    function off(sc) { const q = sc.bench; sc.turn(q.yaw); sc.hop(q, 0); sc.seat = sc.bench = null; }
    // Resting at q for how.dur seconds. What it leaves in sc.rests: when (`to`) and where the cat stands again
    // afterwards, and when it is back on the floor (`down`) if that was a bench.
    function rest(sc, q, how) {
      const m = { q, n: sc.rests.length, from: sc.end, to: 0, down: 0, x: 0, y: 0, z: 0, yaw: 0 }, side = how.side; sc.rests.push(m); sc.rest = m;
      if (q.seat) onto(sc, q);
      if (how.sleeps) {
        // Round and round toward the side it will be bent to, until it faces the right way.
        let by = turnTo(q.yaw + how.off, sc.p.yaw) * side; while (by < PI * 1.4) by += TAU; by *= side;
        sc.add('round', 0.5 + Math.abs(by) / 2.6, { by }); sc.p.yaw += by;
        sc.add('curl', 2.2, { side }); sc.add('sleep', how.dur - 6, { side }); sc.add('wake', 3.8, { side }); sc.add('rise', 1.4, { side }); if (how.stretch && !q.seat) sc.add('stretch', 3.2);
      } else { sc.turn(q.yaw + how.off); sc.add('sit', how.dur, sitting(how.seed, how.dur)); }
      if (q.seat) sc.turn(q.yaw);
      m.to = sc.end; m.x = sc.p.x; m.y = sc.p.y; m.z = sc.p.z; m.yaw = sc.p.yaw; if (q.seat) off(sc);
      m.down = sc.end; sc.rest = null;
    }
    // Two places too near each other for two cats: a metre from one to the other, and room to jump down beside somebody asleep.
    const crowds = (a, b) => { const p = a.seat || a, q = b.seat || b; return !far(p, q, 1) || !far(a, q, 0.7) || !far(p, b, 0.7); };
    // Whether the cat of plan a walks over the one of plan b while that one rests on the floor.
    const over = (a, b) => a.steps.some(s => s.path && b.rests.some(m => !m.q.seat && s.from < m.to && m.from < s.from + s.dur && s.path.x.some((x, i) => Math.hypot(x - m.x, s.path.z[i] - m.z) < 0.36)));
    // What cat `id` does in its k-th stay, which must be one in this room.
    function stay(id, k) {
      const key = id + '/' + k; if (plans.has(key)) return plans.get(key);
      plans.set(key, null); if (!spots.length) return null;
      const from = stayFrom(id, k), r = rng(hash(`${id}/${k}/${room.id}`)), others = new Set();
      // Two in one room keep out of each other's way: the one with the higher number does, knowing the plans of the others.
      for (let j = 0; j < id; j++) for (const n of [stayAt(j, from + 1), stayAt(j, from + STAY - 1)]) { const o = roomAt(j, n) === room.id && stay(j, n); if (o) others.add(o); }
      const theirs = [...others].flatMap(o => o.rests), taken = (q, a, b) => theirs.some(m => a < m.down + 3 && m.from < b + 3 && crowds(m.q, q));
      const faults = sc => 100 * sc.rests.filter(m => taken(m.q, m.from, m.down)).length + 0.1 * [...others].filter(o => over(sc, o) || over(o, sc)).length;
      const a = gate(id, k, roomAt(id, k - 1)), z = gate(id, k + 1, roomAt(id, k + 1)), begin = a.in ? { ...a.aside, yaw: heading(a.aside.x, a.aside.z, a.in.x, a.in.z) } : a;
      // One of the places of a list that are not in `but`, nor somebody else's then; in a hurry one of the nearest.
      const pick = (list, but, near, then) => {
        let l = list.filter(q => but.every(o => o !== q && far(o, q, 1.2)) && !taken(q, then - 8, then + 60)); if (near) l = l.sort((p, q) => Math.hypot(p.x - near.x, p.z - near.z) - Math.hypot(q.x - near.x, q.z - near.z)).slice(0, 4);
        return l.length ? l[Math.floor(r() * l.length)] : null;
      };
      const total = STAY - (z.in ? AWAY : 0), some = 3 + Math.floor(r() * 2), wrong = (sum, n) => Math.max(0, sum - REST[1] * n, REST[0] * n - sum);
      let best = null, least = Infinity, built = 0, detours = 1.08;
      for (let go = 0; go < 150 && least > 0 && built < 12; go++) {
        // Three or four rests; if that will not do, any number, and then short ways.
        const n = go < 8 ? some : go < 16 ? 7 - some : 1 + go % 5, list = [], legs = []; let sleeps = r() < 0.5, at = a, walks = 0;
        for (let i = 0; i <= n; i++) {
          let q = z; const near = go > 30 ? at : null, then = from + walks + i * 45;
          if (i < n) {
            const but = [...list.map(e => e.q), at], one = (l, but) => pick(l, but, near, then); q = (r() < BENCH ? one(benches, but) : null) || one(spots, but) || one(benches, but) || one(spots, [at]) || one(strolls, [at]) || spots[Math.floor(r() * spots.length)];
            list.push({ q, sleeps, off: (r() - 0.5) * 0.6, side: r() < 0.5 ? -1 : 1, stretch: r() < 0.7, seed: hash(`${key}.${go}.${i}`), dur: 45 }); walks += (q.seat ? 8 : 1) + (sleeps ? 6 : 0); if (r() < 0.7) sleeps = !sleeps;
          }
          // From one place to the next it strolls: straight there or past some other place, where it may stop and look about.
          const via = go < 30 && r() < 0.55 ? pick(strolls, [at, q], null, then) : null, stop = via && r() < 0.5 ? 1.8 + r() * 1.8 : 0; legs.push([at, q, via, stop]);
          const long = (p, o) => Math.hypot(p.x - o.x, p.z - o.z) * detours; walks += (via ? long(at, via) + long(via, q) : long(at, q)) / SPEED + 1.8 + (stop ? stop + 2 : 0) + (at.in ? 3 : 0) + (q.in ? 3 : 0); at = q;
        }
        // Finding the ways takes long: only for what looks as if there were time for it.
        if (wrong(total - walks, n) > (go < 100 ? 0 : 25)) continue;
        built++; const ways = legs.map(([p, q, via, stop]) => (stop ? [way(p, via), stop, way(via, q)] : [way(p, q, via)]));
        const build = () => {
          const sc = script(from, begin), walk = leg => leg.forEach(p => (typeof p === 'number' ? sc.add('still', p, { seed: list[0].seed }) : sc.go(p)));
          Object.assign(sc, { rests: [], gate: z, k }); list.forEach((e, i) => { walk(ways[i]); rest(sc, e.q, e); }); walk(ways[n]); if (!z.in) sc.turn(z.yaw); return sc;
        };
        // The time that is not spent walking is shared out between the rests.
        const sum = total - (build().end - from - 45 * n); detours *= clamp((total - sum) / walks, 0.8, 1.4); share(n, sum, REST[0], REST[1], r).forEach((dur, i) => { list[i].dur = Math.max(8, dur); });
        const sc = build(), miss = wrong(sum, n) + faults(sc); if (miss < least) { least = miss; best = sc; }
      }
      plans.set(key, best); return best;
    }
    // What a cat is following at the moment t; null if it is not in this room.
    function active(c, t) {
      for (let d = c.detour; d; d = d.before) if (t >= d.from) { if (t < d.end) return d; break; }
      const k = stayAt(c.id, t), sc = roomAt(c.id, k) === room.id ? stay(c.id, k) : null; return sc && t < sc.end ? sc : null;
    }

    // ---------- when somebody interrupts ----------
    // A detour is a script that begins where the cat is and brings it back to its plan. It may begin a moment from now
    // (the cat is in the air): until then the cat follows what it was following, `before`.
    function detour(c, d, before) { d.before = before; before.before = null; c.detour = d; }
    // The stay it belongs to. One that has outlasted its stay still goes out by that stay's door; without doors the next stay has simply begun.
    function homeOf(c, sc, t) { const home = sc.home || sc; return home.gate.in ? home : stay(c.id, stayAt(c.id, t)) || home; }
    const someone = p => ({ id: p.id, x: p.x, z: p.z, up: p.up || 0 });
    // A new script for a cat that is called away at the moment t from what script sc has it do; eyes: whoever calls. In
    // the air it cannot turn round, walking it comes to a stop first, and from resting it gets up.
    function interrupt(c, sc, t, eyes) {
      const s = stepAt(sc, t), from = s.kind === 'hop' && t > s.from + s.ready - 0.1 ? s.from + s.dur : t, l = script(from, probe(sc, from));
      l.home = homeOf(c, sc, t); l.watch(eyes); if (l.p.y > 0.05) { l.seat = s.seat; l.bench = benches.find(q => q.seat.id === s.seat) || null; }
      if (s.kind === 'walk') l.halt(s, t - s.from); else if (s.kind === 'sit') l.add('up', 0.75);
      else if (['sleep', 'curl', 'wake', 'rouse'].includes(s.kind)) { l.add('rouse', 0.75, { side: s.side }); l.add('rise', 1.05, { side: s.side }); }
      return l;
    }
    // Sits until there is just time for `after`, which then ends on the dot.
    function sitUntil(sc, end, after) {
      const dry = script(0, sc.p); dry.bench = sc.bench; after(dry); const left = end - sc.end - dry.end, own = hash(`${sc.home.k}.${Math.round(sc.end)}`);
      if (left > 4) sc.add('sit', left, sitting(own, left)); else if (left > 0) sc.add('still', left, { seed: own });
      after(sc);
    }
    // From wherever a script has brought the cat back to its plan: to where it is resting now or, if there is no time
    // left for that, to the next place; and out of the room if that was the last.
    function rejoin(c, sc) {
      const home = sc.home, on = home.gate.in ? null : stay(c.id, home.k + 1);
      for (const m of on ? [...home.rests, ...on.rests] : home.rests) {
        const here = sc.bench && sc.bench === m.q; if ((here ? m.to : m.down) < sc.end + 6) continue;
        if (here) { sc.rest = m; if (far(sc.p, m, 0.03)) sc.go(trace([sc.p, m]), 0.4); sitUntil(sc, m.to, s => s.turn(m.yaw)); sc.rest = null; return; }
        if (sc.bench) off(sc);
        const path = way(sc.p, m.q), v = arrival(sc, path, SPEED) + 12 < Math.max(m.from + 4, m.down - 25) ? SPEED : TROT; if (arrival(sc, path, TROT) + 6 > m.down) continue;
        sc.go(path, v); sc.rest = m;
        if (m.q.seat && m.to - sc.end > 20) { onto(sc, m.q); sitUntil(sc, m.to, s => s.turn(m.yaw)); } else sitUntil(sc, m.down, s => s.turn(m.q.seat ? m.q.yaw : m.yaw));
        sc.rest = null; return;
      }
      if (sc.bench) off(sc);
      // Not before its time is up: the plan has it in the room until then.
      const path = way(sc.p, home.gate); if (arrival(sc, path, SPEED) < home.end) sitUntil(sc, home.end, s => s.go(path)); else sc.go(path, arrival(sc, path, TROT) < home.end ? SPEED : TROT);
      if (!home.gate.in) sc.turn(home.gate.yaw);
    }
    const arrival = (sc, path, v) => script(sc.end, sc.p).go(path, v).end;
    // Somebody has come close. It gets up for them, stretches or puts its tail up, and after a while sits down again; or
    // it stays as it is and only looks at them. Which of the two follows from who they are and where it rests.
    function react(c, sc, s, who, t) {
      const m = s.rest, resting = m && (s.kind === 'sit' || s.kind === 'sleep'), home = homeOf(c, sc, t), roll = hash(`${c.id}.${home.k}.${m ? m.n : 0}.${who.id}`) % 100;
      if (!resting || roll < 45 || m.to - t < 17 || t - s.from < 1.2) { c.look = { who: someone(who), from: t, to: t + (resting ? 5 : 2.4), keen: resting ? 1 : 0.7 }; return; }
      const d = interrupt(c, sc, t, someone(who)), yaw = heading(d.p.x, d.p.z, who.x, who.z); if (Math.abs(turnTo(yaw, d.p.yaw)) > 0.5) d.turn(yaw, 1.2);
      if (roll > 74 && !d.bench) d.add('stretch', 3.2); d.add('glad', 3.6); d.watch(null);
      rejoin(c, d); detour(c, d, sc);
    }
    // Somebody sits on the seat it was about to jump on or is lying on: it rests on the floor beside them instead.
    function makeWay(c, sc, s, who, t) {
      const m = s.rest; if (!m || !m.q.seat || (s.kind === 'hop' && s.ty < s.y)) return;             // on its way down already
      const q = m.q, f = forward(q.yaw), d = interrupt(c, sc, t, someone(who)); d.rest = m; if (d.bench) off(d);
      const near = crowd.slice(); for (const o of all) { const on = o !== c && active(o, t); if (on) near.push(probe(on, t)); }
      const by = [[-0.62, 0.12], [0.62, 0.12], [-0.45, 0.5], [0.45, 0.5], [0, 0.6]].map(([u, out]) => ({ x: q.x - f.z * u + f.x * out, z: q.z + f.x * u + f.z * out })).find(o => free(o.x, o.z, 0.26) && near.every(p => far(p, o, 0.5)));
      const back = o => { if (by) o.go(trace([o.p, q])); o.turn(q.yaw); };
      if (by && m.down - d.end > 14) { d.go(trace([d.p, by])); d.turn(heading(by.x, by.z, who.x, who.z)); } else if (!far(d.p, q, 0.05)) d.turn(q.yaw + PI);
      d.watch(null); sitUntil(d, m.down, back); d.rest = null; detour(c, d, sc);
    }

    // ---------- a treat ----------
    // Where it lands: before the nose of a cat standing at `me`, d metres from the giver.
    function landing(me, bench, who, d) {
      if (bench) {
        // On the wood beside the cushion, to the giver's side: between two cushions or just before the end of the bench.
        const o = bench.seat, f = forward(bench.yaw), side = (who.x - o.x) * -f.z + (who.z - o.z) * f.x < -0.05 ? -0.365 : 0.365;
        return { x: o.x - f.z * side + f.x * 0.03, y: o.y, z: o.z + f.x * side + f.z * 0.03 };
      }
      // On the floor toward the giver, but not at their feet: the first such place with nothing in the way.
      const dir = d > 0.1 ? heading(me.x, me.z, who.x, who.z) : me.yaw, list = [];
      for (const r of [clamp(d - 0.45, EAT, 0.75), EAT]) for (let i = 0; i < 12; i++) { const f = forward(dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 6); list.push({ x: me.x + f.x * r, z: me.z + f.z * r }); }
      const ok = o => Math.hypot(o.x - who.x, o.z - who.z) > 0.34 && beyond(o.x, o.z) < -0.2 && [0.4, 0.7, 1].every(k => free(lerp(me.x, o.x, k), lerp(me.z, o.z, k), 0.13));
      const f = forward(me.yaw), to = list.find(ok) || world.settle(me.x + f.x * EAT, me.z + f.z * EAT, 0.13); return { x: to.x, y: 0, z: to.z };
    }
    function feed({ cat: id, key, x, z, at } = {}) {
      // Heard of late (at < now), it may find my cat a little behind theirs, still giving thanks for the last one.
      const c = all[id], t = at / 1000; if (!room || !c || ![x, z, t].every(Number.isFinite) || (c.meal && t < (t < last ? c.meal.thanks : c.meal.over))) return null;
      let sc = active(c, t); if (!sc) return null;
      const who = world.settle(Math.round(x * 100) / 100, Math.round(z * 100) / 100, H.BODY_R), eyes = { id: null, x: who.x, z: who.z, up: 0 };      // rounded as the message to the others is
      for (const p of crowd) if (Math.hypot(p.x - x, p.z - z) < 0.6) eyes.id = p.id;
      let l = interrupt(c, sc, t, eyes); const d = Math.hypot(who.x - l.p.x, who.z - l.p.z); if (d > REACH || beyond(l.p.x, l.p.z) > -0.45) return null;
      const m = landing(l.p, l.bench, who, d); m.land = t + FLIGHT;
      // It waits for the treat to land, then goes up to it.
      function approach(l) {
        const gap = Math.hypot(m.x - l.p.x, m.z - l.p.z), yaw = gap > 0.02 ? heading(l.p.x, l.p.z, m.x, m.z) : l.p.yaw, f = forward(yaw), to = { x: m.x - f.x * EAT, z: m.z - f.z * EAT };
        if (l.end < m.land + 0.12) l.add('still', m.land + 0.12 - l.end);
        l.watch({ x: m.x, y: m.y, z: m.z }); if (Math.abs(gap - EAT) < 0.35) l.turn(yaw, 1.5, to); else { l.go(gap > 1 ? way(l.p, to) : trace([l.p, to]), gap > 1 ? TROT : 0.45); l.turn(heading(l.p.x, l.p.z, m.x, m.z), 1.5); }
        l.watch(null); return l.end;
      }
      const bites = approach(l) + 0.9;
      // The news may have come late: then it sets out from where it is by now, and catches up with the others' clock if
      // it can. If it has jumped up or down since, the treat goes there, too.
      if (last > l.from) {
        const on = active(c, last), now = on && interrupt(c, on, last, eyes); if (!now) return null;
        if (now.bench !== l.bench) Object.assign(m, landing(now.p, now.bench, who, Math.hypot(who.x - now.p.x, who.z - now.p.z)));
        approach(now); l = now; sc = on;
      }
      l.add('sniff', Math.max(0.5, bites - l.end)); m.bites = l.end; l.add('eat', BITES * BITE); l.watch(eyes); m.thanks = l.end;
      const by = l.bench || !far(l.p, who, 0.25) ? 0 : turnTo(heading(l.p.x, l.p.z, who.x, who.z), l.p.yaw), turn = Math.abs(by) > 0.9 ? by - Math.sign(by) * 0.4 : 0; l.add('thank', 3.2, { by: turn }); l.p.yaw += turn; l.watch(null); m.over = l.end;
      m.yaw = l.bench ? l.bench.yaw : heading(m.x, m.z, who.x, who.z);
      m.cues = [[t + 0.3, 'meow'], ...Array.from({ length: BITES }, (_, i) => [m.bites + (i + 0.25) * BITE, 'catEat']), [m.thanks + 0.7, 'purr']];
      rejoin(c, l); detour(c, l, sc); if (c.meal) clear(c); for (const h of c.hands) h.to = Math.min(h.to, t + 0.4);
      m.model = serve(key, m); c.meal = m; c.look = null; c.out.eating = true; return { x: m.x, y: m.y, z: m.z };
    }
    // The treat itself: a model of js/hall-items.js, or a little ball if there is none.
    function serve(key, at) {
      let m = null; try { m = H.items && H.items.build ? H.items.build(THREE, key) : null; } catch (e) { console.error('hall cat treat error:', e); }
      if (!m) { const s = H.sculpt(THREE); s.ball(0, 0.035, 0, 0.045, 0.035, 0.045, 0xf0a55c); m = s.mesh(); }
      const g = new THREE.Group(); g.add(m); g.visible = false; g.userData.food = m.userData.food || null; g.position.set(at.x, at.y, at.z); root.add(g); return g;
    }
    function clear(c) { H.dispose(c.meal.model); c.meal = null; }
    function drawMeal(c, t) {
      const m = c.meal, g = m.model, food = g.userData.food;
      while (m.cues.length && t >= m.cues[0][0]) { const [when, name] = m.cues.shift(); if (t - when < 0.6 && cats.onSound) cats.onSound(name, c.out); }
      if (t > m.over) { clear(c); return; }
      // Less with every bite. A dish stays until the cat has said thank you.
      const bite = clamp((t - m.bites) / BITE - 0.2, 0, BITES), n = Math.floor(bite), left = 1 - (n + smooth((bite - n) / 0.25)) / BITES, size = Math.sqrt(clamp(left, 0, 1)), land = 1 + 0.16 * Math.sin(PI * clamp((t - m.land) / 0.22, 0, 1));
      if (food) { food.visible = left > 0.01; food.scale.setScalar(Math.max(0.001, size)); }
      const all = land * (food ? 1 - smooth((t - m.over + 0.6) / 0.5) : size); g.visible = t >= m.land && all > 0.02; g.scale.setScalar(Math.max(0.001, all));
      g.rotation.y = m.yaw - 1.2 * (1 - smooth((t - m.land) / 0.35 / 2 + 0.5)) * 2;                 // out of the spin it has flown in with
    }

    // ---------- a hand on its fur ----------
    const RESTS = new Set(['sit', 'curl', 'sleep', 'wake']);
    function pet({ cat: id, x, z, at, who: by } = {}) {
      const c = all[id], t = Math.max(at / 1000, last); if (!room || !c || ![x, z, t].every(Number.isFinite) || (c.meal && t < c.meal.over)) return null;
      const sc = active(c, t); if (!sc) return null;
      const p = crowd.find(o => o.id === by), who = { id: by, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, up: (p && p.up) || 0 };
      const first = c.hands.find(o => o.who.id !== by && o.to > t + 0.5);                 // whose hand it has got already
      let place = probe(sc, t); const l = sc.steps, h = { who, from: t + 0.35, to: 0, down: 1, cues: [], on: 0 }; if (far(place, who, HAND)) return null;
      let end = 0; for (let i = l.indexOf(place.step); i < l.length && RESTS.has(l[i].kind); i++) end = l[i].from + l[i].dur;
      if (end > t + PET + 1.8) {
        // It stays as it is and only looks up. Whoever sits before it reaches its head but not its back.
        const rel = Math.abs(turnTo(heading(place.x, place.z, who.x, who.z), place.yaw)); if (place.step.kind === 'sit') h.down = 0.25 + 0.75 * smooth((rel - 0.6) / 0.9);
        c.look = { who, from: t, to: t + 1.8, keen: 0.8 };
      } else if (first && first.from > t) {
        // It is on its way to somebody else's hand, and goes there. Whoever stands near enough joins in when it has arrived.
        place = probe(sc, first.from); if (far(place, who, 1.2)) return null; h.from = first.from;
      } else {
        // It comes to them — unless somebody else's hand is on it — and stands at their knee, its side to them and its tail up.
        const d = interrupt(c, sc, t, who); if (beyond(d.p.x, d.p.z) > -0.45 || far(d.p, who, HAND)) return null;
        if (!first) {
          const to = d.bench ? null : knee(d.p, who), gap = to ? Math.hypot(to.x - d.p.x, to.z - d.p.z) : 0; if (!to && far(d.p, who, 1.1)) return null;
          if (gap > 0.35) d.go(straight(d.p, to) ? trace([d.p, to]) : way(d.p, to), TROT);
          const near = gap > 0.05 && gap <= 0.35 ? to : undefined, at = near || d.p, yaw = heading(at.x, at.z, who.x, who.z);
          d.turn([yaw + 1.15, yaw - 1.15].sort((a, b) => Math.abs(turnTo(a, d.p.yaw)) - Math.abs(turnTo(b, d.p.yaw)))[0], 1.4, near);
        }
        h.from = d.end; place = { ...d.p }; d.add('glad', PET + 0.6); d.watch(null); rejoin(c, d); detour(c, d, sc); c.look = null; h.cues.push([t + 0.3, 'meow']);
      }
      h.to = h.from + PET; h.cues.push([h.from + 0.6, 'purr'], [h.from + 3.3, 'purr']); for (const o of c.hands) if (o.who.id === by) o.to = Math.min(o.to, t); c.hands = [...c.hands.slice(-5), h];
      return { x: place.x, y: place.y, z: place.z, from: h.from * 1000, to: h.to * 1000, cat: c.out, hand: () => palm(c, h), stop() { h.to = Math.min(h.to, last + 0.4); } };
    }
    // Where it stands before whoever strokes it: on the side it comes from, or as near to that as there is room.
    function knee(from, who) {
      const yaw = heading(from.x, from.z, who.x, who.z);
      return [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9].map(by => { const f = forward(yaw + by); return { x: who.x - f.x * KNEE, z: who.z - f.z * KNEE }; }).find(q => free(q.x, q.z, 0.13) && beyond(q.x, q.z) < -0.2);
    }
    // Whether nothing stands between the two places.
    const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15); for (let i = 1; i < n; i++) if (!free(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), 0.13)) return false; return true; };
    // How far down its back that hand is, 0..1, and how high above the fur: it goes back to the head through the air.
    function passing(h, t) { const u = (((t - h.from) / STROKE) % 1 + 1) % 1; return u < 0.64 ? { at: smooth(u / 0.64), up: 0 } : { at: 1 - smooth((u - 0.64) / 0.36), up: Math.sin(PI * (u - 0.64) / 0.36) }; }
    // Crown, back of the head, shoulders, middle of the back: a bone, and the fur above it in that bone's own space.
    const FUR = [[HEAD, 0, 0.128, -0.020], [HEAD, 0, 0.105, 0.070], [CHEST, 0, 0.104, 0], [MID, 0, 0.104, 0], [MID - 1, 0, 0.104, 0]], W = new THREE.Vector3(), W2 = new THREE.Vector3();
    function palm(c, h) {
      if (!c.body || !c.body.group.visible || last > h.to + 0.05) return null;
      const n = passing(h, last), s = n.at * h.down * (FUR.length - 1), i = Math.min(FUR.length - 2, Math.floor(s)), on = (q, o) => o.set(q[1], q[2], q[3]).applyMatrix4(c.body.bones[q[0]].matrix);
      on(FUR[i], W).lerp(on(FUR[i + 1], W2), s - i); const { x, y, z, yaw } = c.at, cs = Math.cos(yaw), sn = Math.sin(yaw);
      return { x: x + W.x * cs + W.z * sn, y: y + W.y + 0.030 + 0.07 * n.up, z: z - W.x * sn + W.z * cs };
    }
    // The hand on this cat just now, the one that is there the most.
    function held(c, t) {
      let most = null;
      for (const h of c.hands) {
        const p = crowd.find(o => o.id === h.who.id); if (t > h.from && (!p || far(p, c.at, 1.4))) h.to = Math.min(h.to, t + 0.5);        // they have walked off
        h.on = smooth(Math.min(t - h.from + 0.1, h.to - t) / 0.6); if (h.on > 0 && (!most || h.on > most.on)) most = h;
      }
      return most;
    }
    // Eyes shut, chin up, its head pushed into the hand as it comes and its ears flat under it; the tail's tip curls.
    function enjoy(h, t) {
      const n = passing(h, t), rel = clamp(turnTo(heading(spot.x, spot.z, h.who.x, h.who.z), spot.yaw + pose.twist + pose.bend / 2), -1, 1), head = calm * (1 - n.up) * (1 - smooth(n.at * h.down / 0.45)), back = calm * (1 - n.up) * smooth((n.at * h.down - 0.3) / 0.3);
      pose.eye *= 1 - smooth(calm * 1.5 - 0.35); pose.mouth *= 1 - calm; pose.hpitch += 0.15 * calm - 0.05 * head; pose.hy += 0.012 * calm - 0.010 * head; pose.hyaw += 0.20 * rel * calm; pose.hroll += (0.12 * rel + 0.07 * Math.sin(t * 2.1)) * calm;
      pose.ears += 0.55 * head; pose.y += 0.005 * back; more.flick += 0.09 * Math.sin(t * 3.3) * calm;
    }

    // ---------- hearts ----------
    // Three of them rise from a cat that has eaten up, one after the other from one that is stroked.
    const O = new THREE.Object3D(), HEARTS = 3, MOST = 12, LIVES = 1.7;
    function heart() {
      const s = H.sculpt(THREE);
      s.add(soft(THREE, 24, 16, (x, y, z) => [x, 1.15 * y + Math.abs(x) * Math.sqrt(Math.max(0, 1.7 - Math.abs(x))) * 0.72 - 0.35, z * 0.52]), null, 0, 0, 0, { paint: (x, y, z) => mix(0xff7f86, 0xffb3ae, between(y - x * 0.6 + z * 0.3, -0.4, 1.2)) });
      const m = new THREE.InstancedMesh(s.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), MOST); m.frustumCulled = false; root.add(m); return m;
    }
    function drawHearts(t) {
      let n = 0;
      for (const c of all) { for (let i = 0; i < HEARTS && c.meal; i++) rising(c, t - c.meal.thanks - 0.5 - i * 0.42, i); for (const h of c.hands) for (let i = 0; i < 4; i++) if (h.from + 1.1 + i * 1.45 < h.to) rising(c, t - h.from - 1.1 - i * 1.45, i % HEARTS); }
      function rising(c, age, i) {
        const u = age / LIVES; if (u <= 0 || u >= 1 || n >= MOST) return;
        const f = forward(c.at.yaw), side = (i - 1) * 0.09 + Math.sin(i * 2.4 + age * 2.2) * 0.03; hearts = hearts || heart();
        O.position.set(c.at.x + f.x * 0.16 - f.z * side, c.at.y + 0.50 + 0.34 * (1 - (1 - u) * (1 - u)), c.at.z + f.z * 0.16 + f.x * side);
        O.rotation.set(0, Math.atan2(world.camera.position.x - O.position.x, world.camera.position.z - O.position.z), 0.16 * Math.sin(age * 3 + i));
        O.scale.setScalar(Math.max(1e-4, 0.050 * (1 + 0.25 * (i % 2)) * smooth(age / 0.22) * (1 - smooth((u - 0.68) / 0.32)))); O.updateMatrix(); hearts.setMatrixAt(n++, O.matrix);
      }
      if (hearts) { hearts.visible = n > 0; hearts.count = n; if (n) hearts.instanceMatrix.needsUpdate = true; }
    }

    // ==================== every frame ====================
    function body(c) {
      const m = model(THREE, COATS[c.id % COATS.length]), group = new THREE.Group(), shade = H.blob(THREE, 0.44, 0.62, 0.8);
      group.add(shade, m.mesh); root.add(group); c.body = { ...m, group, shade }; return c.body;
    }
    // Whoever has just come near this cat: once, and again only when they have been away and some time has passed.
    function comer(c, t) {
      let who = null;
      for (const p of crowd) {
        const d = Math.hypot(p.x - c.at.x, p.z - c.at.z), m = c.met.get(p.id);
        if (d > NEAR) { if (m && d > FAR) m.near = false; } else if (m && (m.near || t - m.at < AGAIN)) m.near = true; else { c.met.set(p.id, { near: true, at: t }); who = who || p; }
      }
      return who;
    }
    function draw(c, t, dt) {
      let sc = active(c, t); if (!sc) { c.script = null; if (c.body) c.body.group.visible = false; return; }
      const fresh = !c.script || t < last || t - last > 0.7; seed = 977 * (c.id + 1);              // nobody has seen what it did before
      if (!fresh && sc === c.script && !c.meal && !(c.detour && c.detour.from > t)) {
        const s = stepAt(sc, t), sitter = s.seat != null && crowd.find(p => p.seat === s.seat), who = c.hands.some(h => t < h.to) ? null : comer(c, t);
        if (sitter) makeWay(c, sc, s, sitter, t); else if (who) react(c, sc, s, who, t);
        sc = active(c, t) || sc;
      }
      const s = stepAt(sc, t), into = clamp(t - s.from, 0, s.dur), abs = t + c.id * 1.7, hand = c.hands.length ? held(c, t) : null; calm = hand ? hand.on : 0; start(s); c.out.state = act[s.kind](s, into, abs); calm = hand ? hand.on : 0;
      // whom or what it looks at
      let eyes = s.eyes, on = lerp(s.seen, s.on, smooth((t - s.since) / 0.35));
      if (c.look) {
        const l = c.look, k = l.keen * hump(t, l.from, l.from + 0.5, l.to - 0.9, l.to), lies = s.kind === 'sleep' || s.kind === 'wake' ? 1 : s.kind === 'curl' ? smooth(into - 1) : 0;
        if (t > l.to || t < l.from) c.look = null; else { if (k > on) eyes = l.who; on += (1 - on) * k; if (lies) blend(pose, ROUSED[s.side], k * lies); pose.eye = Math.max(pose.eye, smooth((k - 0.35) / 0.4) * blink(abs)); }
      }
      if (calm && (s.kind === 'sleep' || s.kind === 'wake')) blend(pose, ROUSED[s.side], 0.5 * calm);
      if (eyes && on > 0) { const p = (eyes.id != null && crowd.find(o => o.id === eyes.id)) || eyes; regard(c, p.x, p.y != null ? p.y + 0.05 : 0.92 + (p.up || 0), p.z, on * (1 - 0.55 * calm), dt); } else c.gaze.on = false;
      if (calm) enjoy(hand, t); calm = 0;
      // Out of what it was doing into what it does now: the gap between where it would be by now, going by how it moved
      // last, and where the new script has it closes within half a second.
      if (sc !== c.script) {
        c.script = sc; c.changed = fresh || far(c.at, spot, 0.8) ? -9 : t;
        if (c.changed === t) { const { row, past, gap } = c; read(gap); for (let i = 0; i < ROW; i++) gap[i] = row[i] + (i === YAW ? turnTo(row[i], past[i]) : row[i] - past[i]) * rate - gap[i]; gap[YAW] = turnTo(gap[YAW], 0); }
      }
      const left = 1 - smooth((t - c.changed) / 0.45); if (left > 0) add(c.gap, left);
      const old = c.past; c.past = c.row; c.row = old; read(old); if (fresh) c.past.set(old);
      c.at.x = spot.x; c.at.y = spot.y; c.at.z = spot.z; c.at.yaw = spot.yaw;

      const b = c.body || body(c), o = c.out, gone = beyond(spot.x, spot.z); o.x = spot.x; o.y = spot.y; o.z = spot.z; o.eating = !!c.meal && t < c.meal.over; o.stroked = c.hands.some(h => t < h.to); if (gone < 0) cats.here.push(o);
      // Behind a wall that is left out just now there is no floor to walk on.
      const size = gone <= 0 ? 1 : smooth(through.door.shown === false ? 1 - gone / 0.25 : Math.min(t - sc.from, sc.end - t) / 0.3); b.group.visible = size > 0.01; if (!b.group.visible) return;
      b.group.position.set(spot.x, spot.y, spot.z); b.group.rotation.y = spot.yaw; b.group.scale.setScalar(size); bones = b.bones; apply(pose);
      const curl = clamp(Math.abs(pose.bend) / 3, 0, 1), upright = clamp(pose.pitch, 0, 1), high = clamp((spot.y - spot.floor) / 0.5, 0, 1), wide = 1 + 0.3 * high;
      b.shade.position.set(0, spot.floor - spot.y + 0.012, 0.02 * (1 - curl)); b.shade.scale.set(lerp(1, 1.18, curl) * wide, lerp(lerp(1, 0.74, upright), 0.84, curl) * wide, 1); b.shade.material.opacity = 0.8 * (1 - 0.6 * high);
    }
    function update(dt, now, people) {
      const t = now / 1000; crowd = people || []; cats.here.length = 0; if (!room) return;
      if (plans.size > 40) for (const [key, sc] of plans) if (!sc || sc.end < t - STAY || sc.from > t + 2 * STAY) plans.delete(key);
      rate = took > 0.001 ? clamp((t - last) / took, 0, 2) : 0;
      for (const c of all) {
        draw(c, t, dt || 0.016); if (c.meal) drawMeal(c, t); if (!c.hands.length) continue;
        for (const h of c.hands) while (h.cues.length && t >= h.cues[0][0]) { const [when, name] = h.cues.shift(); if (t - when < 0.6 && when < h.to && cats.onSound) cats.onSound(name, c.out); }
        if (c.hands.some(h => t > h.to + LIVES + 1)) c.hands = c.hands.filter(h => t <= h.to + LIVES + 1);
      }
      drawHearts(t); took = t - last; last = t;
    }
    function nearest(x, z) { let cat = null, d = Infinity; for (const c of cats.here) { const e = Math.hypot(c.x - x, c.z - z); if (e < d) { d = e; cat = c; } } return cat ? { cat, d } : null; }
    // From a moment before it jumps up until it is down again.
    function sitsOn(id) { if (room && last >= 0) for (const c of all) for (const t of [last, last + 4]) { const sc = active(c, t); if (sc && stepAt(sc, t).seat === id) return true; } return false; }
    const cats = {
      root, here: [], onSound: null, enter, update, nearest, feed, pet, sitsOn,
      dispose() { enter(null); for (const c of all) if (c.body) { c.body.mesh.skeleton.dispose(); H.dispose(c.body.group); c.body = null; } if (hearts) { hearts.dispose(); hearts = null; } H.dispose(root); },
    };
    return cats;
  }
})(window.Hall);
