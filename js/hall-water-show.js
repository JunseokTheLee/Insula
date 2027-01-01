// Hall.waterShow — what is SEEN of the water fight in the garden (2026-12-31): the basket of water pistols and its signpost, the pistols in everybody's
// hand, the squirts of paint, what they leave on the ground, the ring round whom I would hit, the shimmer of whoever cannot be hit just
// now, the gladness at the end. The agreement is js/hall-water-plan.js; read that first. No rules in here. Needs hall-core.js, hall-garden-plan.js,
// hall-water-plan.js, hall-doll.js (gun, gunAt), hall-folk-body.js; js/hall-actors.js has actors.round for it. Hall.waterPaint, the paint on the dolls, may be missing.
//
// Hall.waterShow.create({ THREE, world, actors, settings, reduced }) -> show
//   show.enter(zone) · show.leave()     what zone of the garden I am in; 0 or left: nothing of all this is drawn. The round goes on meanwhile
//   show.begin(players) -> Promise      players: [{ id, folk, remote, i, color }], me first with id 'me'. The colour of a pistol: color, or TEAM[i], or COLOR[id].
//                                       A folk player is one of Hall.folkBody's; a remote one is the doll of js/hall-actors.js with that id, whenever it is there
//   show.update(dt, game | null)        once a frame, AFTER actors.update (the pistols lie in the hands as they are now) and after the one game.update of
//                                       this frame (whose events are played here once)
//   show.end(result | null) -> Promise  everybody turns to the winner; null: broken off, all of it goes without that. Over when everything is gone
//   show.indoors(on) · show.kick() · show.busy · show.keep · show.ring(id | null)      see the agreement
//   show.veiled                         the board of the signpost is drawn with a gap just now, for my doll is behind it: a finger goes through it
//   show.vivid(color) -> color          of a picture as it is as paint: what flies, what lies in a tank and what is on a doll is of the same colour
//   show.cost                           { calls, triangles } of what is drawn by this file just now, for measuring · show.dispose()
// AT HOME SOMEWHERE ELSE: create({ …, home: { seats, drops, jets, fat, target(id) } }) for the monster in the village (js/hall-monster-show.js). Then there is no basket and no signpost, zone is
//   only 0 or 1, and somebody may be shot at who is no doll: target(id) -> { x, y, z, r, tall } | null. Besides the above it has
//   show.join(player) somebody more, also while it goes on (remote: another member, who walks as the hall has them) · show.part(id) they go · show.hold(id, on) whether they have a pistol ·
//   show.wash(id) the paint runs off one of them · show.spray(x, y, z, colors, n, dx, dz, push) · show.blot(x, z, one, two, big)     colors: '#rrggbb'. A shot with to.y flies to that height. leave() breaks off at once
//   Without `home` all of it is what it was.
// Hall.waterShow.pistol(THREE, team, paint) -> geometry      one of them with fixed colours, for H.matt (the basket; a picture for a card)
//
// HOW IT IS MADE. Of everything there is one instanced mesh, whatever the number of players: pistols, drops, stains, shimmer; and the
// ring and the basket. Six draw calls at the most, one when nobody plays, none elsewhere. What is opaque stays opaque (drops, stains and the
// tank too), so that the colour of the evening lies on it as on the grass; only the shimmer is not. The tank is not really
// see-through: the paint in it is worked out in the shader, level whichever way the pistol is held.
"use strict";
(function (H) {
  const P = H.waterPlan, G = H.gardenPlan; if (!P || !G) return;
  const { TAU, clamp, lerp, smooth, ease, turnTo, heading, forward } = H.util, { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
  const MOST = Object.freeze({ seats: 6, drops: 84 }), STAINS = 26, BLOBS = 8;       // pistols at once; drops in the air; stains on the ground; pieces of one squirt
  const TAIL = 0.085, STAY = 6.5, SOAK = 1.3, GRAVITY = 9.5;      // s from the first to the last piece of a squirt; how long a stain lies there, and how long it takes to go
  const GRIP = Object.freeze({ tank: [0, 0.232, -0.030], r: 0.094, nose: [0, 0.128, -0.335] });      // of a pistol, from the grip
  const POP = 0.3, CHEST = 0.56;

  // ==================== a water pistol ====================
  // Round and plump, as if out of a bath: a fat body in its owner's colour, cream where it is held, a daisy on either side, a mouth like a
  // little trumpet, and a ball of paint on top. The grip lies in the origin, it squirts toward -z.
  const MILK = 0xfff3dc, BUTTER = 0xffd76e, WHITE = 0xffffff, PALE = 0xf3f0e4;
  // [part, model]: 0 as painted, 1 in the owner's colour, 2 the tank
  function pieces(THREE) {
    const team = H.sculpt(THREE), plain = H.sculpt(THREE), tank = H.sculpt(THREE), PI2 = PI / 2, [, ty, tz] = GRIP.tank, y = 0.110;
    team.lathe([[0, -0.170], [0.040, -0.164], [0.066, -0.140], [0.076, -0.100], [0.077, -0.030], [0.070, 0.050], [0.056, 0.115], [0.043, 0.165], [0.036, 0.200], [0, 0.205]], WHITE, 0, y, -0.045, { rx: -PI2, seg: 16 });
    team.ring(0, y + 0.055, tz, 0.052, 0.018, WHITE, { seg: 14, tube: 5 });      // what the tank sits in
    plain.ball(0, 0, 0.008, 0.034, 0.080, 0.036, MILK, { rx: 0.20, seg: 9 });      // the grip, most of it inside the hand
    plain.tube([[0, y - 0.066, -0.100], [0, -0.012, -0.112], [0, -0.030, -0.070], [0, -0.012, -0.030]], 0.0105, BUTTER, { seg: 5, along: 10 });
    plain.lathe([[0.034, 0.185], [0.040, 0.205], [0.058, 0.250], [0.063, 0.268], [0.055, 0.276], [0.030, 0.262], [0, 0.252]], BUTTER, 0, y, -0.045, { rx: -PI2, seg: 15 });
    plain.ring(0, y, -0.225, 0.041, 0.0125, MILK, { rx: PI2, seg: 14, tube: 5 });
    plain.ball(0, y, 0.128, 0.026, 0.026, 0.020, BUTTER, { seg: 7 });
    // a flat daisy on either side
    const petals = new THREE.Shape(), N = 30; for (let i = 0; i <= N; i++) { const a = i * TAU / N, r = 0.024 + 0.0105 * cos(a * 5); petals[i ? 'lineTo' : 'moveTo'](r * cos(a), r * sin(a)); }
    for (const q of [-1, 1]) { plain.add(new THREE.ShapeGeometry(petals), MILK, q * 0.0785, y, 0.018, { ry: q * PI2, rx: 0 }); plain.add(new THREE.CircleGeometry(0.0115, 9), 0xffb930, q * 0.0805, y, 0.018, { ry: q * PI2 }); }
    plain.cyl(0, ty + GRIP.r - 0.002, tz, 0.030, 0.034, 0.026, BUTTER, { seg: 12 });
    tank.ball(0, ty, tz, GRIP.r, GRIP.r, GRIP.r, WHITE, { seg: 18 });
    return [[1, team.geometry()], [0, plain.geometry()], [2, tank.geometry()]];
  }
  function merged(THREE, list, more) {
    const g = new THREE.BufferGeometry(), index = [], out = { position: [], normal: [], color: [], part: [] }; let base = 0;
    for (const [part, one] of list) {
      for (const k of ['position', 'normal', 'color']) for (const v of one.attributes[k].array) out[k].push(v);
      const n = one.attributes.position.count; for (let i = 0; i < n; i++) out.part.push(part); for (const i of one.index.array) index.push(base + i); base += n; one.dispose();
    }
    if (more) more(out);
    for (const k in out) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], k === 'part' ? 1 : 3)); g.setIndex(index); return g;
  }
  // The same with its colours painted on, for where it only lies there.
  function pistol(THREE, team, paint) {
    const a = new THREE.Color(team), b = new THREE.Color(paint), c = new THREE.Color(PALE), [, ty] = GRIP.tank;
    return merged(THREE, pieces(THREE), o => {
      for (let i = 0; i < o.part.length; i++) { const q = o.part[i] === 1 ? a : o.part[i] === 2 ? (o.position[i * 3 + 1] < ty + 0.030 ? b : c) : null; if (q) { o.color[i * 3] = q.r; o.color[i * 3 + 1] = q.g; o.color[i * 3 + 2] = q.b; } }
      delete o.part;
    });
  }

  // ==================== the basket ====================
  // Woven, on a flat stone, as full as if somebody had just been shopping for a birthday; a drop of wood says what it is about.
  function basket(THREE) {
    const s = H.sculpt(THREE), STRAW = 0xe9bd7c, DARK = 0xd29f5c, STONE = 0xe9dcc4, weave = (x, y, z) => ((Math.round(atan2(x, z) / TAU * 26) + Math.floor(y / 0.036)) % 2 ? STRAW : DARK);
    s.lathe([[0.430, -0.02], [0.425, 0.014], [0.395, 0.030], [0, 0.034]], STONE, 0, 0, 0, { seg: 26 });
    s.lathe([[0, 0.034], [0.200, 0.034], [0.230, 0.045], ...[0.081, 0.083, 0.117, 0.119, 0.153, 0.155, 0.189, 0.191, 0.225, 0.227, 0.261, 0.263].map(y => [0.226 + 0.062 * sin(PI / 2 * y / 0.29), y]), [0.288, 0.290], [0.270, 0.292], [0.250, 0.200], [0, 0.185]], null, 0, 0, 0, { seg: 52, paint: weave });
    s.ring(0, 0.292, 0, 0.281, 0.024, STRAW, { seg: 30, tube: 6 }); s.ring(0, 0.050, 0, 0.226, 0.017, DARK, { seg: 26, tube: 5 });
    for (const q of [-1, 1]) s.tube([[q * 0.275, 0.285, -0.075], [q * 0.345, 0.345, -0.055], [q * 0.350, 0.350, 0.055], [q * 0.275, 0.285, 0.075]], 0.0165, DARK, { seg: 7, along: 14 });
    // the sign: a drop on a ribbon, before the basket (toward +z)
    s.ball(0, 0.150, 0.292, 0.066, 0.064, 0.022, 0x7fbfe6, { seg: 16, rx: -0.10 }); s.cone(0, 0.218, 0.297, 0.050, 0.090, 0x7fbfe6, { seg: 16 }); s.ball(-0.024, 0.164, 0.312, 0.013, 0.020, 0.006, 0xe9f7ff, { seg: 8, rz: 0.4 }); s.ball(0, 0.270, 0.306, 0.021, 0.017, 0.014, 0xf58f78, { seg: 10 });
    for (const q of [-1, 1]) s.ball(q * 0.034, 0.278, 0.305, 0.026, 0.017, 0.009, 0xf58f78, { seg: 9, rz: q * 0.4 });
    // a few splashes on the stone
    for (const [x, z, r, c] of [[0.31, 0.17, 0.046, 0xf08a6c], [0.35, 0.10, 0.022, 0xf08a6c], [-0.33, 0.12, 0.040, 0x9d86cf], [-0.27, 0.23, 0.024, 0xffd76e], [0.20, 0.31, 0.027, 0x6fb573]]) s.ball(x, 0.032, z, r, 0.007, r * 0.86, c, { seg: 10 });
    // the pistols, mouths up, leaning on one another
    for (const [team, paint, x, yy, z, rx, ry, rz] of [[P.TEAM[0], '#5aa7e0', -0.105, 0.335, 0.055, 1.30, 0.6, 0.20], [P.TEAM[1], '#ffd257', 0.115, 0.345, 0.035, 1.20, -0.8, -0.16], [P.TEAM[2], '#ec7f9c', 0.005, 0.350, -0.110, 1.35, 2.7, 0.04]]) {
      const e = new THREE.Euler(rx, ry, rz, 'YXZ'), g = pistol(THREE, team, paint); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e)); const c = g.attributes.color; let i = 0, q = new THREE.Color(); s.add(g, null, x, yy, z, { paint: () => q.setRGB(c.getX(i), c.getY(i), c.getZ(i++)) });
    }
    return s.geometry();
  }

  // ==================== the signpost ====================
  // Beside the basket, so that one sees from the hall's door what is played here: a board of wood, and on it, carved, two dolls who squirt at
  // one another. No words: the picture says it in every language. Its foot in the origin, its board looks toward +z.
  function signpost(THREE) {
    const s = H.sculpt(THREE), WOOD = 0xd9a05f, BARK = 0xb57845, light = (c, k) => { const o = new THREE.Color(c).multiplyScalar(k); return { paint: () => o }; }, SKY = light(0xbfe9ff, 1.32), GRASS = light(0xa8d686, 1.18), SKIN = 0xfff1da, INK = 0x4a342a, CHEEK = 0xf6a48e, LEAF = 0x7fbf5f, Q = PI / 2, Y = 1.0;
    const [CORAL, BLUE] = [P.TEAM[0], P.TEAM[1]].map(c => new THREE.Color(c).getHex());
    const plate = (w, h, r) => { const o = new THREE.Shape(), a = w / 2, b = h / 2; o.moveTo(-a + r, -b); o.lineTo(a - r, -b); o.absarc(a - r, -b + r, r, -Q, 0, false); o.lineTo(a, b - r); o.absarc(a - r, b - r, r, 0, Q, false); o.lineTo(-a + r, b); o.absarc(-a + r, b - r, r, Q, 2 * Q, false); o.lineTo(-a, -b + r); o.absarc(-a + r, -b + r, r, 2 * Q, 3 * Q, false); return o; };
    const dot = (x, y, z, r, c) => s.add(new THREE.CircleGeometry(r, 9), c, x, y, z);
    s.cyl(0, 0.05, 0, 0.080, 0.105, 0.10, 0xc9b99a, { seg: 14 }); s.cyl(0, 0.52, -0.012, 0.034, 0.042, 0.96, BARK, { seg: 10 });
    s.add(new THREE.ExtrudeGeometry(plate(1.09, 0.62, 0.13), { depth: 0.03, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2, curveSegments: 6 }), WOOD, 0, Y, 0);
    s.add(new THREE.ShapeGeometry(plate(1.01, 0.54, 0.10), 7), null, 0, Y, 0.0465, SKY);      // (a little brighter than white can be: it looks away from the sun)
    // the grass they stand on: the lower edge of the same field
    { const o = new THREE.Shape(), a = 0.505, b = -0.27, r = 0.10; o.moveTo(-a + r, b); o.lineTo(a - r, b); o.absarc(a - r, b + r, r, -Q, 0, false); o.quadraticCurveTo(0.20, b + 0.155, 0, b + 0.105); o.quadraticCurveTo(-0.20, b + 0.155, -a, b + r); o.absarc(-a + r, b + r, r, 2 * Q, 3 * Q, false); s.add(new THREE.ShapeGeometry(o, 7), null, 0, Y, 0.0485, GRASS); }
    // two pegs, and a drop of paint on top
    for (const q of [-1, 1]) dot(q * 0.488, Y + 0.252, 0.0455, 0.012, BARK);
    s.lathe([[0, 0], [0.034, 0.012], [0.052, 0.040], [0.047, 0.072], [0.024, 0.108], [0, 0.138]], 0x6fb8e4, 0, Y + 0.312, 0.016, { seg: 14 }); s.ball(-0.018, Y + 0.362, 0.060, 0.008, 0.013, 0.005, 0xf2fbff, { seg: 7, rz: 0.4 });
    // Flat shapes before the relief: what flies, and what has burst. A pale rim behind each keeps it apart from the sky.
    const flat = (points, c, z) => { const o = new THREE.Shape(); points.forEach(([x, y], i) => o[i ? 'lineTo' : 'moveTo'](x, y)); s.add(new THREE.ShapeGeometry(o), c, 0, 0, z); };
    const splat = (x, y, r, c, z, n, a0) => { for (const [k, col, dz] of [[1.16, FOAM, 0], [1, c, 0.002]]) flat(Array.from({ length: 48 }, (_, i) => { const a = i * TAU / 48, d = r * k * (0.80 + 0.19 * cos(a * n + a0) + 0.13 * sin(a * 3 + a0) + 0.07 * cos(a * 2 - a0)); return [x + d * cos(a), y + d * sin(a)]; }), col, z + dz); };
    // A squirt is never one line from mouth to mouth (that is a skipping rope): a short jet that gets thicker, then drops that fly on, point
    // behind, head first, and then it bursts on the other one. The two go past each other, one high, one low.
    const squirt = ([x0, y0], [x1, y1], c, z) => {
      const long = hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / long, uy = (y1 - y0) / long, at = (u, v) => [x0 + ux * u - uy * v, y0 + uy * u + ux * v];
      const body = (from, to, tail, r, g) => { const e = to - r, out = []; out.push(at(from - g, tail + g)); for (let i = 0; i <= 10; i++) { const a = Q - i * PI / 10; out.push(at(e + (r + g) * cos(a), (r + g) * sin(a))); } out.push(at(from - g, -tail - g)); return out; };
      for (const [from, to, tail, r, v] of [[0, 0.36, 0.007, 0.0195, 0], [0.43, 0.63, 0.001, 0.0195, 0.007], [0.69, 0.87, 0.001, 0.017, -0.004]]) { const line = (g, k) => body(from * long, to * long, tail * k, r * k, g).map(([x, y]) => [x - uy * v, y + ux * v]); flat(line(0.007, 1), FOAM, z); flat(line(0, 1), c, z + 0.002); const [x, y] = at(to * long - r * 1.1, v + r * 0.38 * Math.sign(ux)); dot(x, y, z + 0.004, r * 0.27, FOAM); }
      for (const [u, v, r] of [[0.27, 0.034, 0.0080], [0.45, -0.035, 0.0100], [0.60, 0.047, 0.0095], [0.76, -0.043, 0.0090], [0.83, 0.040, 0.0075]]) { const [x, y] = at(u * long, v); dot(x, y, z, r + 0.005, FOAM); dot(x, y, z + 0.002, r, c); }
    };
    // q: -1 the one on the left, who looks to the right; everything of it is mirrored for the other. up: its feet off the grass; aim: where
    // its hand is, and how the pistol is tilted.
    const FOAM = light(0xf4fbff, 1.25).paint(), wet = [light(0xff8f74, 1.12).paint(), light(0x58b4f2, 1.16).paint()], shots = [];
    for (const [q, own, tank, up, hand, tilt] of [[-1, CORAL, 0xffd76e, 0, [0.172, 0.192], 0.20], [1, BLUE, 0xffb9c8, 0.052, [0.150, 0.086], -0.13]]) {
      const X = q * 0.372, Z = 0.052, F = Y - 0.205 + up, at = (dx, dy) => [X - q * dx, F + dy];      // dx: toward the other
      if (up) { const o = new THREE.EllipseCurve(X, Y - 0.208, 0.082, 0.014, 0, TAU).getPoints(18).slice(0, -1); flat(o.map(p => [p.x, p.y]), light(0x86b868, 1.1).paint(), 0.050); }
      for (const [dx, dy, r] of up ? [[-0.052, 0.022, 0.028], [0.046, 0.034, 0.030]] : [[-0.036, 0.026, 0.028], [0.038, 0.026, 0.031]]) { const [x, y] = at(dx, dy); s.ball(x, y, Z + 0.004, r, 0.031, 0.025, own, { seg: 8 }); }
      { const [x, y] = at(0, 0.094); s.ball(x, y, Z, 0.073, 0.080, 0.036, null, { seg: 15, paint: (u, v) => (v < -0.12 ? own : SKIN) }); }
      const [hx, hy] = at(0.006, 0.226); s.ball(hx, hy, Z + 0.004, 0.104, 0.093, 0.046, SKIN, { seg: 17 });
      // the face looks at the other: both eyes well over to that side
      for (const [dx, r] of [[0.030, 0.0112], [0.075, 0.0100]]) s.ball(hx - q * dx, hy + 0.002, Z + 0.004 + 0.046 * Math.sqrt(1 - (dx / 0.104) ** 2) - 0.001, r, r * 1.35, 0.006, INK, { seg: 8 });
      s.ball(hx - q * 0.008, hy - 0.030, Z + 0.044, 0.015, 0.010, 0.005, CHEEK, { seg: 8 }); s.ball(hx - q * 0.086, hy - 0.028, Z + 0.024, 0.009, 0.010, 0.006, CHEEK, { seg: 7 });
      // the sprout
      s.tube([[hx, hy + 0.084, Z], [hx + q * 0.004, hy + 0.112, Z]], 0.0055, LEAF, { seg: 5, along: 3 }); for (const w of [-1, 1]) s.ball(hx + w * 0.026, hy + 0.118, Z + 0.004, 0.028, 0.013, 0.009, LEAF, { seg: 9, rz: w * 0.42 });
      // the arm, stretched out, and a pistol nobody can take for anything else: barrel, grip, a tank on top, a wide mouth
      const c = cos(tilt), n = sin(tilt), G = (u, v) => at(hand[0] + u * c - v * n, hand[1] + u * n + v * c), rz = -q * tilt, ZP = Z + 0.046;
      const block = (points, col, z, d) => { const o = new THREE.Shape(); points.forEach((p, i) => o[i ? 'lineTo' : 'moveTo'](...G(...p))); s.add(new THREE.ExtrudeGeometry(o, { depth: d, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, curveSegments: 1 }), col, 0, 0, z); };
      block([[-0.034, 0.006], [0.006, 0.006], [-0.008, -0.062], [-0.046, -0.062]], 0xffd76e, ZP - 0.012, 0.018);
      s.tube([[0.004, 0.004], [0.010, -0.024], [0.034, -0.026], [0.042, 0.004]].map(p => [...G(...p), ZP]), 0.0045, 0xffd76e, { seg: 5, along: 8 });
      block([[-0.052, 0.006], [-0.056, 0.030], [-0.040, 0.046], [0.062, 0.046], [0.074, 0.036], [0.104, 0.036], [0.104, 0.012], [0.072, 0.012], [0.062, 0.004]], own, ZP - 0.016, 0.026);
      { const [x, y] = G(0.006, 0.070), [u, v] = G(0.006, 0.103); s.ball(x, y, ZP, 0.038, 0.034, 0.026, tank, { seg: 13, rz }); s.ball(u, v, ZP, 0.014, 0.009, 0.011, 0xfff3dc, { seg: 7, rz }); }
      { const [x, y] = G(0.113, 0.024); s.cyl(x, y, ZP, 0.0225, 0.0225, 0.015, 0xffd76e, { seg: 12, rz: rz + Q }); }
      { const [ax, ay] = at(0.048, 0.126), [bx, by] = G(-0.018, -0.026); s.tube([[ax, ay, Z + 0.030], [(ax + bx) / 2, (ay + by) / 2 - 0.006, ZP + 0.006], [bx, by, ZP + 0.014]], 0.0190, SKIN, { seg: 7, along: 5 }); s.ball(bx, by, ZP + 0.016, 0.024, 0.021, 0.018, SKIN, { seg: 9 }); }
      shots.push({ from: G(0.126, 0.024), at });
    }
    // high from the left onto the other's forehead, low from the right into the first one's tummy
    for (const [me, it, dx, dy, r, n] of [[0, 1, 0.052, 0.293, 0.046, 7], [1, 0, 0.030, 0.084, 0.047, 6]]) {
      const a = shots[me], b = shots[it], q = me ? 1 : -1, [x, y] = b.at(dx, dy); squirt(a.from, [x + q * r * 0.7, y], wet[me], 0.116); splat(x, y, r, wet[me], 0.108, n, me);
      for (const [k, t, d] of [[1.55, 0.9, 0.010], [1.75, 0.35, 0.008], [1.6, -0.55, 0.009], [1.5, 2.0, 0.008]]) { const X = x + q * r * k * cos(t), V = y + r * k * sin(t); dot(X, V, 0.106, d + 0.004, FOAM); dot(X, V, 0.110, d, wet[me]); }
    }
    return s.geometry();
  }
  // Basket and signpost in one, as they stand there: one draw call. With a round gap in dots wherever they hide my doll (as the trees of the garden have it, js/hall-plants.js).
  function corner(THREE) {
    const s = H.sculpt(THREE), { BASKET: b, SIGN: k } = P, q = new THREE.Color();
    for (const [g, o, yaw] of [[basket(THREE), b, atan2(b.stand.x - b.x, b.stand.z - b.z)], ...(k ? [[signpost(THREE), k, k.yaw]] : [])]) { const c = g.attributes.color; let i = 0; s.add(g, null, o.x - b.x, 0, o.z - b.z, { ry: yaw, paint: () => q.setRGB(c.getX(i), c.getY(i), c.getZ(i++)) }); }
    const uMe = { value: new THREE.Vector3() }, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = shader => {
      shader.uniforms.uMe = uMe;
      shader.fragmentShader = `uniform vec3 uMe;
        float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
        float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float deep = vViewPosition.z, gap = smoothstep(.75, .35, deep);
          if (uMe.z > .5) gap = max(gap, (1. - smoothstep(.75, 1.15, length((-vViewPosition.xy / deep * uMe.z - uMe.xy) * vec2(1., .82)))) * smoothstep(.3, .9, uMe.z - deep));
          if (dots(gl_FragCoord.xy) < gap) discard; }`);
      if (H.sunShader) H.sunShader(shader);
    }; mat.customProgramCacheKey = () => 'water-corner';
    return { mesh: new THREE.Mesh(s.geometry(), mat), uMe };
  }

  // ==================== what it is drawn with ====================
  function kit(THREE, SEATS, DROPS) {
    const time = { value: 0 }, tall = { value: 1.3 }, broad = { value: 1 }, attr = (g, name, n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const make = (geo, mat, n, name) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = 'water-' + name; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; return m; };
    const lit = (key, o, edit) => { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = shader => { edit(shader); if (H.sunShader) H.sunShader(shader); }; m.customProgramCacheKey = () => 'water-' + key; return m; };

    // Pistols.
    const gunGeo = merged(THREE, pieces(THREE)), team = attr(gunGeo, 'team', SEATS, 3), one = attr(gunGeo, 'paintA', SEATS, 3), two = attr(gunGeo, 'paintB', SEATS, 3), fill = attr(gunGeo, 'fill', SEATS, 1);
    const guns = make(gunGeo, lit('gun', { vertexColors: true, emissive: 0x1c1a16 }, s => {
      s.uniforms.uTime = time;
      s.vertexShader = 'attribute float part, fill; attribute vec3 team, paintA, paintB; varying float vPart, vFill; varying vec3 vA, vB, vIn;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n if (part > .5 && part < 1.5) vColor.rgb *= team; vPart = part; vFill = fill; vA = paintA; vB = paintB;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n vIn = mat3(modelMatrix) * mat3(instanceMatrix) * (position - vec3(${GRIP.tank.map(v => v.toFixed(4))})); vIn /= max(1e-5, length((instanceMatrix * vec4(0., 1., 0., 0.)).xyz)) * ${GRIP.r.toFixed(4)};`);
      s.fragmentShader = 'uniform float uTime; varying float vPart, vFill; varying vec3 vA, vB, vIn;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float shine = 0., blur = fwidth(vIn.y) + .012;
        if (vPart > 1.5) {
          // The paint lies level in the tank, however that is turned; the next shot's colour on top, what comes after it below.
          float edge = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), top = vFill * 1.62 - 1. + .035 * sin(vIn.x * 5. + uTime * 5.) + .030 * sin(vIn.z * 6. - uTime * 4.), in_ = top - vIn.y;
          vec3 wet = mix(vB, vA, smoothstep(-.10, .06, vIn.y - (top - .52) + .09 * sin(vIn.x * 6. + vIn.z * 4.)));
          wet *= .90 + .16 * smoothstep(-1., .8, vIn.y); wet = mix(wet, vec3(1.), .42 * smoothstep(.13, .05, in_) * step(.004, vFill));
          vec3 dry = mix(vec3(.80, .90, .90), vec3(.97, .98, .95), edge);
          diffuseColor.rgb = mix(dry, wet, vFill < .004 ? 0. : smoothstep(-blur, blur, in_));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.99, 1., .98), .50 * pow(1. - edge, 2.4));
          shine = .75 * smoothstep(.985, .995, dot(normalize(vNormal), normalize(vec3(-.42, .55, .72)))) + .35 * smoothstep(.990, .997, dot(normalize(vNormal), normalize(vec3(-.12, .72, .68))));
        }`).replace('#include <opaque_fragment>', 'outgoingLight += shine;\n#include <opaque_fragment>');
    }), SEATS, 'pistols'); guns.userData = { team, one, two, fill };

    // Drops: also what a squirt is made of.
    const ball = new THREE.IcosahedronGeometry(1, 1); { const p = ball.attributes.position, n = ball.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); }
    const drops = make(ball, lit('drop', { emissive: 0x2b2824 }, s => {
      s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += .55 * smoothstep(.955, .985, dot(normalize(vNormal), normalize(vec3(-.35, .72, .60))));\n#include <opaque_fragment>');
    }), DROPS, 'drops'); drops.setColorAt(0, new THREE.Color(1, 1, 1)); drops.instanceColor.setUsage(THREE.DynamicDrawUsage);

    // Stains on the ground: a blot with fingers and drops round it, its edge drawn in the shader.
    const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-PI / 2); const how = attr(flat, 'how', STAINS, 3), under = attr(flat, 'under', STAINS, 3);      // how: seed, how far it has spread, how much of it has gone
    const stains = make(flat, lit('stain', { emissive: 0x1a1815, depthWrite: false, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, s => {
      s.vertexShader = 'attribute vec3 how, under; varying vec3 vHow, vUnder; varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHow = how; vUnder = under; vAt = position.xz;');
      s.fragmentShader = `varying vec3 vHow, vUnder; varying vec2 vAt;
        float blot(vec2 p, float s) {
          float a = atan(p.y, p.x), r = .46 + .070 * sin(a * 3. + s) + .055 * sin(a * 5. - s * 2.3) + .095 * pow(.5 + .5 * sin(a * 7. + s * 1.7), 5.) + .085 * pow(.5 + .5 * sin(a * 4. - s * 3.1), 9.), d = length(p) - r;
          for (int i = 0; i < 5; i++) { float k = float(i) * 1.2566 + s * 1.31 + .5 * sin(s + float(i) * 2.), l = .70 + .16 * sin(s * 2.7 + float(i) * 1.9); d = min(d, length(p - l * vec2(cos(k), sin(k))) - (.045 + .040 * fract(s * 3.7 + float(i) * .618))); }
          return d;
        }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float d = blot(vAt / max(.02, vHow.y), vHow.x) * vHow.y + vHow.z * .62, w = fwidth(d) + 1e-4, a = clamp(.5 - d / w, 0., 1.); if (a < .02) discard;
        float swirl = smoothstep(.02, -.02, min(length(vAt - .20 * vec2(sin(vHow.x * 3.), cos(vHow.x * 2.))) - .12, min(length(vAt - .27 * vec2(cos(vHow.x), sin(vHow.x * 4.))) - .060, length(vAt - .34 * vec2(-cos(vHow.x * 1.3), sin(vHow.x))) - .042)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vUnder, swirl); diffuseColor.a = a;
        diffuseColor.rgb *= .84 + .16 * smoothstep(0., -.06, d); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .30 * smoothstep(.07, .0, abs(d + .13)) * smoothstep(.55, .95, dot(normalize(vAt + 1e-4), vec2(-.6, -.8))));`);
    }), STAINS, 'stains'); stains.setColorAt(0, new THREE.Color(1, 1, 1)); stains.instanceColor.setUsage(THREE.DynamicDrawUsage); stains.userData = { how, under }; stains.renderOrder = 1;      // (after the ground, one upon the other in their order: they lie in one plane)

    // The shimmer of whoever cannot be hit: a soap bubble that is hardly there.
    const bubble = new THREE.SphereGeometry(1, 24, 16), on = attr(bubble, 'on', SEATS, 1);
    const shimmer = make(bubble, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: time },
      vertexShader: 'attribute float on; varying float vOn; varying vec3 vN, vV, vAt; void main() { vOn = on; vAt = position; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2])))); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uTime; varying float vOn; varying vec3 vN, vV, vAt;
        void main() {
          float rim = pow(1. - clamp(dot(normalize(vN), normalize(vV)), 0., 1.), 2.6), band = .5 + .5 * sin(vAt.y * 5. + vAt.x * 2. - uTime * 3.2);
          vec3 c = mix(mix(vec3(1., .86, .90), vec3(.84, .95, 1.), band), vec3(1., .98, .86), .5 + .5 * sin(vAt.x * 4. + uTime * 1.7));
          vec3 cell = floor(vAt * 5.); float star = fract(sin(dot(cell, vec3(12.98, 78.23, 37.72))) * 4375.5), tw = pow(max(0., sin(uTime * 4. + star * 40.)), 12.) * step(.80, star) * smoothstep(.30, .05, length(fract(vAt * 5.) - .5));
          gl_FragColor = vec4(c, clamp(rim * .62 + tw * .9, 0., .9) * vOn);
          #include <colorspace_fragment>
        }` }), SEATS, 'shimmer'); shimmer.renderOrder = 6; shimmer.userData = { on };

    // Round whom I would hit: stitches on the ground, and a drop above the head.
    const r = H.sculpt(THREE), n = 12; for (let i = 0; i < n; i++) { const a = i * TAU / n; r.box(sin(a) * 0.50, 0.020, cos(a) * 0.50, 0.050, 0.020, 0.160, 0xfff6df, { ry: a + PI / 2 }); }
    const low = r.geometry(), d = H.sculpt(THREE); d.lathe([[0, 0], [0.022, 0.030], [0.060, 0.100], [0.084, 0.165], [0.080, 0.205], [0.050, 0.238], [0, 0.248]], 0xf0775e, 0, 0, 0, { seg: 16 }); d.ring(0, 0.172, 0, 0.082, 0.014, 0xfff6df, { seg: 18, tube: 5 }); for (const w of [-1, 1]) d.ball(w * 0.034, 0.200, w * 0.050, 0.016, 0.020, 0.012, 0xffe9d8, { seg: 7 });
    const ring = new THREE.Mesh(merged(THREE, [[0, low], [1, d.geometry()]]), lit('ring', { vertexColors: true, emissive: 0x55504a }, s => {
      s.uniforms.uTime = time; s.uniforms.uTall = tall; s.uniforms.uBroad = broad;
      s.vertexShader = 'attribute float part; uniform float uTime, uTall, uBroad;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float a = part > .5 ? uTime * 2.6 : uTime * .8, c = cos(a), q = sin(a); if (uBroad > 1.) { if (part > .5) transformed *= 1.5; else transformed.xz += normalize(transformed.xz) * .5 * (uBroad - 1.); } transformed.xz = mat2(c, -q, q, c) * transformed.xz; if (part > .5) transformed.y += uTall + .055 * sin(uTime * 5.); }');
    })); ring.name = 'water-ring'; ring.frustumCulled = false; ring.visible = false;
    return { time, tall, broad, guns, drops, stains, shimmer, ring, all: [guns, drops, stains, shimmer] };
  }

  H.waterShow = { create, pistol, signpost };

  function create({ THREE, world, actors, settings = {}, reduced = false, home = null }) {
    const SEATS = (home && home.seats) || MOST.seats, DROPS = (home && home.drops) || MOST.drops, JETS = (home && home.jets) || 10, FAT = (home && home.fat) || 1;
    const root = new THREE.Group(), me = actors.me, B = P.BASKET; root.name = 'water'; root.visible = false; world.scene.add(root);
    let K = null, stand = null, veiled = false, zone = 0, inside = false, crew = [], turn = 0, on = false, aimed = null, last = null, clock = 0, warm = 0, gone = false, quiet = 0, prep = null, ready = false;      // crew: who plays; last: how it goes away: { t, win, done, … }
    let jets = [], bits = [], blots = [];      // squirts under way; drops; stains
    const M = new THREE.Matrix4(), v = new THREE.Vector3(), way = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), size = new THREE.Vector3(), C = new THREE.Color(), few = reduced ? 0.4 : 1;
    const hex = (c, usual = '#f08a6c') => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : usual), tint = c => new THREE.Color(hex(c)), rnd = (a, b) => a + (b - a) * Math.random();
    const out = () => zone === 1 && !inside, wait = ms => new Promise(done => setTimeout(done, ms));
    const pots = new Map(), vivid = c => { c = hex(c); let k = pots.get(c); if (!k) { k = H.waterPaint && H.waterPaint.lively ? safely(() => H.waterPaint.lively([c])[0], c) : c; if (pots.size > 300) pots.clear(); pots.set(c, k); } return k; }, wet = c => new THREE.Color(vivid(c));
    function tools() { if (!K) { K = kit(THREE, SEATS, DROPS); root.add(...K.all, K.ring); } return K; }
    // Somebody of their own must not take the round down with it: a doll older than this file, the paint, a player who is no longer there.
    const safely = (f, or) => { try { return f(); } catch (e) { if (quiet++ < 3) console.error('hall water show error:', e); return or; } };

    // The graphics card gets its programs ready beside everything else. Left to the first picture of the round, or to the first hit on a doll, nothing would move
    // until they are done: half a second here, more on a phone. (Not compileAsync: that one trips over a doll which has gone meanwhile.)
    const R = world.renderer; function compile(o) { if (R && R.compile) safely(() => R.compile(o, world.camera, world.scene)); return compiled(); }
    async function compiled(ms = 4000) { const until = performance.now() + ms; while (performance.now() < until && R && R.info && (R.info.programs || []).some(p => p.isReady && !p.isReady())) await wait(30); }
    function prepare() {
      return prep = prep || (async () => { tools(); compile(root); if (H.waterPaint && H.waterPaint.prepare) await H.waterPaint.prepare(THREE); await compiled(); ready = true; warm = 3; if (on && K) for (const m of K.all) m.visible = true; })().catch(e => { ready = true; console.error('hall water show error:', e); });
    }

    // ==================== where I am ====================
    function enter(n) {
      zone = (home ? n > 0 : n === 1) ? 1 : 0; inside = false; root.visible = !!zone; if (home) { jets = []; bits = []; blots = []; later.length = 0; }      // (what lay in the place one comes from does not come along)
      if (zone && !stand && !home) { 
        const { mesh, uMe } = corner(THREE), chest = new THREE.Vector3(), board = new THREE.Vector3(); stand = mesh; stand.position.set(B.x, 0, B.z); stand.matrixAutoUpdate = false; stand.updateMatrix(); root.add(stand);
        stand.onBeforeRender = (r, s, camera) => { chest.set(me.x, (me.y || 0) + 0.72, me.z).applyMatrix4(camera.matrixWorldInverse); uMe.value.set(chest.x, chest.y, -chest.z);
          if (P.SIGN) { board.set(P.SIGN.x, 1, P.SIGN.z).applyMatrix4(camera.matrixWorldInverse); const deep = -board.z, k = -chest.z / max(deep, 1e-3); veiled = deep < 0.6 || (-chest.z - deep > 0.6 && hypot(board.x * k - chest.x, board.y * k - chest.y) < 1.1); }
        };
      }
      seen();
    }
    function leave() { zone = 0; root.visible = false; if (home) { clear(); later.length = 0; } seen(); }      // (at home elsewhere nobody calls update() any more then: pistol and paint come off my doll here)
    function indoors(is) { inside = !!is; root.visible = out(); if (inside) aim(null); seen(); }
    function seen() { for (const c of crew) if (c.body) c.body.root.visible = out() && c.there > 0.01; }

    // ==================== who plays ====================
    const dollOf = c => (c.id === 'me' ? me.doll : c.folk ? c.body : (actors.peers.get(c.id) || {}).doll) || null;
    const placeOf = c => (c.id === 'me' ? me : c.folk ? c : actors.peers.get(c.id)) || null;
    // Whoever has come back out of the hall has a new doll: it gets its pistol, and all the paint it had.
    function outfit(c) {
      const doll = dollOf(c); if (doll === c.doll && !(c.bare && ready)) return doll; strip(c); c.doll = doll; c.bare = !ready; if (!doll || !ready) return doll;      // bare: not to be painted on yet, all of that is still being made
      c.paint = H.waterPaint && !c.plain ? safely(() => H.waterPaint.create({ THREE, doll, ready: compile }), null) : null;
      for (const s of c.marks) if (c.paint) safely(() => c.paint.splash(s)); return doll;
    }
    function strip(c) { if (c.doll && c.doll.gun) c.doll.gun(null); if (c.paint) safely(() => c.paint.dispose()); c.paint = c.doll = null; }
    const frame = () => new Promise(done => { let once = false; const go = () => { if (!once) { once = true; done(); } }; requestAnimationFrame(go); setTimeout(go, 120); });      // (a page that is hidden draws no frames)

    const person = (p, n) => ({
        id: p.id, folk: !!p.folk, team: tint(hex(p.color, P.TEAM[p.i] || P.COLOR[p.id] || P.TEAM[n % P.TEAM.length])), doll: null, body: null, paint: null, marks: [],
        held: { yaw: 0, pitch: 0, up: 0, kick: 0 }, at: null, t: 0, shots: 1, one: new THREE.Color(PALE), two: new THREE.Color(PALE), fill: 0, glow: 0, armed: true,      // at: what it points at, for t more seconds
        x: 0, z: 0, yaw: 0, there: 0, known: false, laughs: 0, merry: 0,      // laughs: seconds until it tickles; merry: seconds it still laughs, both hands on its belly
    });
    async function body(c, mine) {
      if (!c.folk || !H.folkBody) return true; await frame(); if (mine !== turn || gone) return false; if (!crew.includes(c)) return true;
      c.body = safely(() => H.folkBody.create({ THREE, who: c.id }), null); if (c.body) { c.body.root.visible = false; world.scene.add(c.body.root); } return true;
    }
    async function begin(players) {
      clear(); const mine = ++turn, { all } = tools(); on = true; warm = 3; prepare(); for (const m of all) m.visible = ready;
      crew = (players || []).slice(0, SEATS).map(person);
      if (!home && crew.some(c => !c.folk && c.id !== 'me')) actors.round = lead;
      for (const c of [...crew]) if (!await body(c, mine)) return;
      await prepare(); if (mine !== turn || gone) return; for (const c of crew) outfit(c); await compiled(2500); for (let i = 0; i < 4; i++) await frame();
    }
    // At home elsewhere: somebody comes or goes while it is under way. Of other members only the pistol is ours, and no paint is laid on them.
    function join(p) { if (!on || crew.length >= SEATS || crew.some(c => c.id === p.id)) return; const c = person(p, crew.length); c.plain = !!p.remote; crew.push(c); body(c, turn).catch(e => console.error('hall water show error:', e)); }
    function part(id) { const c = crew.find(k => k.id === id); if (c) c.left = true; }
    function parted() { for (let i = crew.length - 1; i >= 0; i--) { const c = crew[i]; if (!c.left || (c.folk && c.there > 0.01)) continue; strip(c); if (c.body) safely(() => c.body.dispose()); crew.splice(i, 1); } }
    // Everything of a round goes at once.
    function clear() {
      turn++; on = false; aim(null); if (actors.round === lead) actors.round = null; if (last) { const l = last; last = null; l.done(); }
      for (const c of crew) { strip(c); if (c.body) safely(() => c.body.dispose()); } crew = []; jets = []; bits = []; blots = [];
      if (K) for (const m of K.all) { m.count = 0; m.visible = false; }
    }
    // Other members go where the round has them (js/hall-actors.js), while they are to be seen in it.
    let playing = null; const led = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0 };
    function lead(peer) {
      if (!out() || !playing) return null; const p = playing.players.find(k => k.id === peer.id); if (!p || p.here === false || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
      led.x = p.x; led.z = p.z; led.vx = p.vx || 0; led.vz = p.vz || 0; led.yaw = p.yaw; return led;
    }

    // ==================== squirts, drops, stains ====================
    const chest = c => { const p = placeOf(c); return p ? { x: p.x, z: p.z } : null; };
    // Where the mouth of somebody's pistol is; before their belly if it is not to be seen.
    function mouth(c, from, to) {
      if (c && c.doll && c.doll.gunAt && safely(() => c.doll.gunAt(M), 0) > 0.6) { v.set(...GRIP.nose).applyMatrix4(M); if (hypot(v.x - from.x, v.z - from.z) < 1.2) return { x: v.x, y: v.y, z: v.z }; }
      const d = hypot(to.x - from.x, to.z - from.z) || 1; return { x: from.x + (to.x - from.x) / d * 0.5, y: 0.66, z: from.z + (to.z - from.z) / d * 0.5 };
    }
    function drop(b) { if (bits.length >= DROPS) bits.shift(); bits.push({ t: 0, life: 0.6, r: 0.03, wait: 0, ...b }); }
    // Paint flying off somewhere: n drops from a place, most of them the way (dx, dz) it goes back.
    function spray(x, y, z, colors, n, dx, dz, push = 1) {
      for (let i = 0, m = Math.ceil(n * few); i < m; i++) { const a = rnd(0, TAU), k = rnd(0.5, 1.7) * push; drop({ x, y, z, vx: dx * rnd(0.2, 1.5) * push + sin(a) * k * 0.8, vy: rnd(0.6, 2.7) * push, vz: dz * rnd(0.2, 1.5) * push + cos(a) * k * 0.8, r: rnd(0.014, 0.036), life: rnd(0.45, 0.85), c: colors[i % colors.length] }); }
    }
    function blot(x, z, one, two, big = 1) {
      if (blots.length >= STAINS) blots.shift(); if (!home && G.offYard(x, z) < -0.2) return;      // (nothing on the stones before the hall)
      blots.push({ x, z, seed: rnd(0, 40), a: rnd(0, TAU), r: rnd(0.34, 0.46) * big, t: 0, one, two });
    }
    function shot(e) {
      const c = crew.find(k => k.id === e.by), color = wet(e.color), next = c ? c.two.clone() : color, there = Number.isFinite(e.to.y) ? e.to.y : null; if (c) { c.at = { x: e.to.x, y: there, z: e.to.z }; c.t = 0.55; c.held.up = max(c.held.up, 0.75); c.held.kick = 1; if (c.merry) { c.merry = 0; gesture(c, 'hiccup'); } }      // (that is enough laughing)
      if (!out()) return; const a = mouth(c, e.from, e.to), high = there != null ? max(0.02, there) : e.for != null ? CHEST + rnd(-0.16, 0.34) : 0.02, d = hypot(e.to.x - a.x, e.to.z - a.z);
      const j = { by: e.by, for: e.for, aimed: there != null && e.for != null, a, x: e.to.x, y: high, z: e.to.z, t: 0, all: max(0.06, Number(e.t) || 0.3), arc: 0.06 + 0.050 * d, color, next, landed: false, met: false }; jets.push(j); if (jets.length > JETS) jets.shift();
      const w = 1 / max(0.1, d); spray(a.x, a.y, a.z, [color], 3, (e.to.x - a.x) * w * 1.6, (e.to.z - a.z) * w * 1.6, 0.6);
    }
    function along(j, s, to) { to.set(lerp(j.a.x, j.x, s), lerp(j.a.y, j.y, s) + 4 * j.arc * s * (1 - s), lerp(j.a.z, j.z, s)); return to; }
    // Its first piece is there. On a doll it splashes at once; whether that counts is somebody else's business.
    function land(j) {
      if (j.aimed) return;                  // (at somebody who is no doll: a hit or a miss says what becomes of it)
      const on_ = j.for != null ? crew.map(c => ({ c, p: placeOf(c) })).find(k => k.p && k.c.id !== j.by && k.c.there > 0.5 && hypot(k.p.x - j.x, k.p.z - j.z) < P.HIT) : null, l = hypot(j.x - j.a.x, j.z - j.a.z) || 1, dx = (j.x - j.a.x) / l, dz = (j.z - j.a.z) / l;
      if (on_) { j.met = true; spray(on_.p.x - dx * 0.30, j.y, on_.p.z - dz * 0.30, [j.color, j.color, j.next], 7, -dx * 1.1, -dz * 1.1); return; }
      // Nobody there (any more): on it goes to the ground.
      if (j.y > 0.1) { for (let i = 0; i < 4 * few; i++) drop({ x: j.x, y: j.y - i * 0.03, z: j.z, vx: dx * rnd(4, 7), vy: rnd(-3, -1.5), vz: dz * rnd(4, 7), r: rnd(0.026, 0.042), life: 0.4, c: j.color }); } else spray(j.x, 0.04, j.z, [j.color, j.next], 7, dx * 0.6, dz * 0.6, 0.9);
    }
    function miss(e) {
      const color = wet(e.color), c = crew.find(k => k.id === e.by); let k = 0, x = e.x, z = e.z; for (let i = jets.length - 1; i >= 0; i--) if (jets[i].by === e.by) { const j = jets[i]; if (j.y > 0.1) { const l = hypot(j.x - j.a.x, j.z - j.a.z) || 1; k = 0.10; if (j.aimed && out()) { j.landed = true; for (let i = 0; i < 4 * few; i++) drop({ x: j.x, y: j.y - i * 0.03, z: j.z, vx: (j.x - j.a.x) / l * rnd(4, 7), vy: rnd(-3, -1), vz: (j.z - j.a.z) / l * rnd(4, 7), r: rnd(0.026, 0.042), life: 0.5, c: j.color }); } x += (j.x - j.a.x) / l * 0.45; z += (j.z - j.a.z) / l * 0.45; } break; }
      if (out()) setLater(k, () => blot(x, z, color, c ? c.one.clone() : color));
    }
    const later = []; function setLater(t, run) { if (t) later.push({ t, run }); else run(); }
    function hit(e) {
      const c = crew.find(k => k.id === e.on); if (!c) return; const colors = (Array.isArray(e.colors) && e.colors.length ? e.colors : [e.color]).map(k => hex(k)), j = jets.slice().reverse().find(k => k.by === e.by && k.t > k.all * 0.5), y = clamp(((j ? j.y : CHEST) - 0.12) / 1.05, 0, 1), p = placeOf(c), own = hex(e.color);
      if (colors[0] !== own) colors.unshift(own); const mark = { colors, dx: Number(e.dx) || 0, dz: Number(e.dz) || 0, yaw: p ? p.yaw : 0, y }; c.marks.push(mark); if (c.marks.length > P.STAINS) c.marks.shift();
      outfit(c); if (c.paint) safely(() => c.paint.splash({ ...mark })); if (!p || !out()) return;
      const l = hypot(mark.dx, mark.dz) || 1, dx = mark.dx / l, dz = mark.dz / l, list = (H.waterPaint && H.waterPaint.lively ? H.waterPaint.lively(colors) : colors.slice(0, 3)).map(tint); spray(p.x - dx * 0.28, 0.12 + y * 1.05, p.z - dz * 0.28, list, j && j.met ? 9 : 15, -dx * 0.9, -dz * 0.9, 1.1);
      blot(p.x + dx * rnd(0.1, 0.45) + rnd(-0.2, 0.2), p.z + dz * rnd(0.1, 0.45) + rnd(-0.2, 0.2), list[0], list[1] || list[0], 0.62); c.laughs = 0.16;
    }
    // It tickles: a jolt on the run, a laugh for whoever stands.
    function tickled(c, dt) { c.merry = max(0, c.merry - dt); if (!c.laughs || (c.laughs -= dt) > 0) return; c.laughs = 0; if (last) return; const calm = !c.fast && !c.t && !(c.id === 'me' && aimed); c.merry = calm ? 2.7 : 0; gesture(c, calm ? 'laugh' : 'hiccup'); }
    function gesture(c, name) { if (c.folk) { if (c.body && c.body.play) safely(() => c.body.play(name)); } else { const p = placeOf(c); if (p && p.doll && !p.seat) safely(() => (actors.gesture ? actors.gesture(c.id === 'me' ? null : c.id, name) : p.doll.play(name))); } }

    function heard(list) { for (const e of list) safely(() => { if (e.type === 'shot') shot(e); else if (e.type === 'hit') hit(e); else if (e.type === 'miss') miss(e); }); }

    // ==================== every frame ====================
    // Those of the village: where the round has them. Their feet go the way they walk, or nearly; the rest of them looks where they aim.
    function walk(c, p, dt) {
      const body = c.body; if (!body) return; if (p) {
        const far = c.known ? hypot(p.x - c.x, p.z - c.z) : 9; c.x = p.x; c.z = p.z; const v = hypot(p.vx || 0, p.vz || 0), look = Number.isFinite(p.yaw) ? p.yaw : c.yaw; let to = look;
        if (v > 0.25) { const go = atan2(-p.vx, -p.vz); to = look + clamp(turnTo(go, look), -1.15, 1.15); if (abs(turnTo(go, look)) > 2.2) to = look; }
        c.yaw = far > 2 ? to : c.yaw + turnTo(to, c.yaw) * min(1, dt * 11); c.known = true; c.fast = v > 0.12; body.setMotion({ speed: v, seat: 0 });
      } else { c.fast = false; body.setMotion({ speed: 0, seat: 0 }); if (last && last.win && last.win !== c) { const w = placeOf(last.win); if (w) c.yaw += turnTo(heading(c.x, c.z, w.x, w.z), c.yaw) * min(1, dt * 6); } }
      const here = c.known && !c.left && (p ? p.here !== false : true) && !(last && last.t > last.fade); c.there = clamp(c.there + (here ? dt : -dt) / POP, 0, 1); const s = out() ? smooth(c.there) : 0; c.before = before(c); body.root.visible = s > 0.01 && !c.before; if (s <= 0.01) return;
      body.root.position.set(c.x, 0, c.z); body.root.rotation.y = c.yaw; body.root.scale.setScalar(max(0.01, s)); const w = last && last.win && last.win !== c ? placeOf(last.win) : c.t > 0 ? c.at : null; body.lookAt(w ? w.x : null, w ? w.z : null); body.update(dt);
    }
    // Right before the lens, or between it and me: not to be seen, as with everybody else (actors.clearView, the same two distances).
    function before(c) { const e = world.camera && world.camera.position; if (!e) return false; const d = hypot(c.x - e.x, c.z - e.z); return d < (c.before ? 3.1 : 2.8) && d < hypot(me.x - e.x, me.z - e.z) - 0.4; }
    function hold(c, p, dt) {
      const doll = outfit(c), place = placeOf(c); if (!c.folk) { c.there = place ? 1 : 0; c.fast = !!place && (place.walking || hypot(place.ux || 0, place.uz || 0) > 0.15); }
      if (c.paint) safely(() => c.paint.update(dt)); tickled(c, dt);
      const g = c.held; c.t = max(0, c.t - dt); g.kick = max(0, g.kick - dt / 0.20); if (!doll || !place) return;
      // Raised as long as there is somebody to shoot at, or it has just been fired.
      const to = c.t > 0 ? c.at : c.id === 'me' && aimed ? (crew.find(k => k.id === aimed) ? chest(crew.find(k => k.id === aimed)) : home && home.target ? home.target(aimed) : null) : null; g.up = ease(g.up, to ? 1 : 0, to ? 0.12 : 0.35, dt);
      const a = to ? turnTo(heading(place.x, place.z, to.x, to.z), place.yaw) : 0; g.yaw = ease(g.yaw, clamp(a, -1.45, 1.45), 0.10, dt); g.pitch = ease(g.pitch, to ? clamp(0.02 + 0.022 * hypot(to.x - place.x, to.z - place.z), 0, 0.2) + (to.y > 0.7 ? clamp((to.y - 0.7) / max(0.8, hypot(to.x - place.x, to.z - place.z)), 0, 0.5) : 0) : 0, 0.15, dt);
      if (doll.gun) doll.gun(c.armed && out() && !(last && last.t > last.away) ? g : null);
      if (p) { const l = Array.isArray(p.colors) ? p.colors : [], tank = P.rules(settings).tank || 18; c.fill = ease(c.fill, clamp((Number(p.shots) || 0) / tank, 0, 1), 0.18, dt); if (l.length) { C.set(vivid(l[0])); c.one.lerp(C, 1 - Math.exp(-dt * 12)); C.set(vivid(l.find(k => k !== l[0]) || l[0])); c.two.lerp(C, 1 - Math.exp(-dt * 12)); } }
      c.glow = ease(c.glow, p && p.shield > 0 && p.here !== false ? min(1, p.shield / 0.35) : 0, 0.14, dt); if (c.glow < 0.01) c.glow = 0;
    }
    function draw(dt) {
      const { guns, drops, stains, shimmer, ring, time, tall, broad } = K; time.value = clock % 600; let n = 0, u = guns.userData;
      for (const c of crew) {
        if (!c.doll || !c.doll.gunAt || !c.doll.root.visible || n >= SEATS || !(safely(() => c.doll.gunAt(M), 0) > 0.02)) continue;
        guns.setMatrixAt(n, M); c.team.toArray(u.team.array, n * 3); c.one.toArray(u.one.array, n * 3); c.two.toArray(u.two.array, n * 3); u.fill.array[n] = c.fill < 0.02 ? 0 : max(0.10, c.fill); n++;
      }
      done(guns, n, [u.team, u.one, u.two, u.fill]);

      n = 0; const put = (x, y, z, r, long, c) => { if (n >= DROPS) return; const s = way.length(); if (s > 1e-4) q.setFromUnitVectors(UP, way.divideScalar(s)); else q.identity(); M.compose(v.set(x, y, z), q, size.set(r, r * long, r)); drops.setMatrixAt(n, M); drops.setColorAt(n, c); n++; };
      for (const j of jets) for (let i = 0; i < BLOBS; i++) {
        const k = i / (BLOBS - 1), s = (j.t - k * TAIL) / j.all; if (s <= 0 || s >= 1) continue; const f = along(j, min(1, s + 0.02), new THREE.Vector3()); along(j, s, v); way.subVectors(f, v); const x = v.x, y = v.y, z = v.z, wob = 0.012 * sin(k * 9 + clock * 30);
        const l = hypot(j.x - j.a.x, j.z - j.a.z) / j.all * TAIL / (BLOBS - 1); const r = FAT * (i ? lerp(0.050, 0.020, k) * (1 + 0.16 * sin(i * 2.4 + clock * 22)) : 0.066); put(x + wob * 0.6, y + wob, z, r, i ? clamp(l * 0.86 / r, 1.15, 4.5) : 1.2, i % 3 === 2 ? j.next : j.color);
      }
      for (const b of bits) if (b.wait <= 0) { way.set(b.vx, b.vy, b.vz); const fast = way.length(); put(b.x, b.y, b.z, b.r * smooth((b.life - b.t) / 0.18), 1 + min(1.1, fast * 0.14), b.c); }
      if (drops.instanceColor) done(drops, n, [drops.instanceColor]);

      n = 0; u = stains.userData; for (const b of blots) { M.makeRotationY(b.a); M.scale(size.setScalar(b.r)); M.setPosition(b.x, 0.013, b.z); stains.setMatrixAt(n, M); stains.setColorAt(n, b.one); b.two.toArray(u.under.array, n * 3); u.how.setXYZ(n, b.seed, 0.25 + 0.75 * (1 - (1 - clamp(b.t / 0.22, 0, 1)) ** 3), smooth((b.t - STAY) / SOAK)); n++; }
      done(stains, n, [stains.instanceColor, u.how, u.under]);

      n = 0; for (const c of crew) { const p = placeOf(c); if (!c.glow || !p || c.there < 0.3 || !c.doll || !c.doll.root.visible) continue; const s = (c.doll.root.scale.x || 1) * (1 + 0.02 * sin(clock * 6)); M.makeScale(0.60 * s, 0.80 * s, 0.60 * s); M.setPosition(p.x, 0.70 * s + (c.doll.high || 0), p.z); shimmer.setMatrixAt(n, M); shimmer.userData.on.array[n] = c.glow; n++; }
      done(shimmer, n, [shimmer.userData.on]);

      const t = aimed && on && !last ? crew.find(c => c.id === aimed) : null, goal = !t && home && home.target && aimed && on && !last ? home.target(aimed) : null, p = t && t.there > 0.5 ? placeOf(t) : goal; ring.visible = ready && (!!p || warm > 0);
      if (p) { const s = ring.userData.k = min(1, (ring.userData.k || 0) + dt / 0.12); const wide = goal ? (goal.r || 0.5) / 0.5 : 1; ring.position.set(p.x, goal ? goal.floor || 0 : 0, p.z); ring.scale.setScalar(smooth(s)); broad.value = wide; tall.value = goal ? goal.tall || 1.3 : (t.doll && t.doll.height ? t.doll.height() : 1.26) + (t.folk ? 0.24 : 0.10); } else { ring.userData.k = 0; ring.scale.setScalar(0.001); }
    }
    // While it warms up everything is drawn once, too small to be seen: the first shot is not to stop the picture for a moment.
    function done(m, n, more) { if (warm > 0 && !n) { m.setMatrixAt(0, M.makeScale(0, 0, 0)); n = 1; } m.count = n; m.visible = n > 0 && ready; if (!n) return; m.instanceMatrix.needsUpdate = true; for (const a of more) a.needsUpdate = true; }

    function update(dt, game = null) {
      if (gone) return; dt = clamp(dt || 0, 0, 0.1); clock += dt; playing = game && !last ? game : null; if (!home && !prep && out() && hypot(me.x - B.x, me.z - B.z) < 4) prepare(); if (!on && !last && !jets.length && !bits.length && !blots.length && !later.length) return;
      const of = c => (playing ? playing.players.find(p => p.id === c.id) || null : null);
      for (const c of crew) { const p = of(c); if (c.folk) safely(() => walk(c, p, dt)); hold(c, p, dt); }
      if (home) parted(); if (playing && Array.isArray(game.events)) heard(game.events);
      for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].run();
      for (const j of jets) { j.t += dt; if (!j.landed && j.t >= j.all) { j.landed = true; if (out()) land(j); } } jets = jets.filter(j => j.t < j.all + TAIL + 0.25);
      for (const b of bits) { if (b.wait > 0) { b.wait -= dt; continue; } b.t += dt; b.vy -= GRAVITY * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } bits = bits.filter(b => b.t < b.life && b.y > 0);
      for (const b of blots) b.t += dt; blots = blots.filter(b => b.t < STAY + SOAK);
      if (last) ending(dt); if (K && root.visible) { draw(dt); if (warm > 0 && ready) warm--; }
    }

    // ==================== the end ====================
    // Everybody turns to whoever has won; that one jumps, the others clap; the paint runs off, and those of the village are gone.
    function end(result) {
      if (!on || last) return Promise.resolve(); aim(null); if (actors.round === lead) actors.round = null; const board = result && Array.isArray(result.board) ? result.board : [], first = board.filter(b => b.place === 1).map(b => crew.find(c => c.id === b.id)).filter(Boolean), merry = first.length > 0;
      return new Promise(finished => {
        last = { t: 0, win: first[0] || null, first, washed: false, cheers: 0, away: merry ? 0.15 : 0, wash: merry ? 2.3 : 0.1, fade: merry ? 4.0 : 0.4, over: merry ? 4.6 : 2.2, done: finished };
        const w = first[0] && placeOf(first[0]); for (const c of crew) if (!c.folk && w && !first.includes(c)) { const p = placeOf(c); if (p && !p.walking && !p.seat) p.face = heading(p.x, p.z, w.x, w.z); }
      });
    }
    function ending(dt) {
      const l = last; l.t += dt;
      if (l.first.length && l.cheers < 3 && l.t > 0.30 + l.cheers * 1.05) {
        const n = l.cheers++;
        for (const c of l.first) {
          const p = placeOf(c), d = dollOf(c); if (!p || !d || !out()) continue; if (n % 2 === 0) gesture(c, 'cheer'); if (d.leap) safely(() => d.leap(1.15));
          const all = crew.map(k => k.team); for (let i = 0; i < 16 * few; i++) { const a = i / 16 * TAU + n; drop({ x: p.x + sin(a) * 0.5, y: 0.10, z: p.z + cos(a) * 0.5, vx: sin(a) * rnd(0.3, 0.9), vy: rnd(3.0, 4.6), vz: cos(a) * rnd(0.3, 0.9), r: rnd(0.020, 0.040), life: rnd(0.7, 1.0), c: all[i % all.length] }); }
        }
        if (n === 0) for (const c of crew) if (!l.first.includes(c)) gesture(c, 'clap');
      }
      if (!l.washed && l.t > l.wash) { l.washed = true; for (const c of crew) { c.marks = []; if (c.paint && c.paint.wash) safely(() => c.paint.wash()); } }
      if (l.t > l.over) { const done = l.done; last = null; const rest = blots; clear(); blots = rest; done(); if (K) { K.stains.visible = !!rest.length; } }
    }
    function aim(id) { if (id === aimed) return; aimed = id || null; if (K) K.ring.userData.k = 0; }

    return {
      enter, leave, begin, update, end, indoors, ring: aim, vivid,
      kick() { const c = crew.find(k => k.id === 'me'); if (c) { c.held.kick = 1; c.held.up = max(c.held.up, 0.75); } },
      ...(home && { join, part, hold(id, is) { const c = crew.find(k => k.id === id); if (c) c.armed = !!is; }, wash(id) { const c = crew.find(k => k.id === id); if (!c) return; c.marks = []; if (c.paint) safely(() => c.paint.wash()); }, has: id => crew.some(c => c.id === id && !c.left), prepare, blot: (x, z, one, two, big) => { if (out()) blot(x, z, tint(one), tint(two || one), big); },
        spray: (x, y, z, colors, n, dx = 0, dz = 0, push = 1) => { if (out()) spray(x, y, z, colors.map(tint), n, dx, dz, push); } }),
      get busy() { return on || !!last || jets.length > 0 || bits.length > 0 || later.length > 0 || blots.some(b => b.t < 0.25 || b.t > STAY); },
      get keep() { return !home && out() && !on && !last && hypot(me.x - B.x, me.z - B.z) < B.reach + 0.6 ? { x: B.x, y: 0.05, z: B.z } : null; },
      get veiled() { return veiled; },
      get cost() { let calls = 0, triangles = 0; if (root.visible) root.traverse(o => { if (!o.isMesh || !o.visible) return; const n = o.isInstancedMesh ? o.count : 1; if (n) { calls++; triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * n; } }); return { calls, triangles }; },
      dispose() { if (gone) return; clear(); gone = true; H.dispose(root); if (K) for (const m of K.all) m.dispose(); K = stand = null; },
    };
  }
})(window.Hall);
