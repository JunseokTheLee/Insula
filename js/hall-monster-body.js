// Hall.monsterBody — the blot that eats colours, as it looks (2027-01-01). The agreement is js/hall-monster-plan.js, "A": read that first.
// Needs hall-core.js, hall-monster-plan.js, hall-water-paint.js (its lively colours and its picture of blots). Used by js/hall-monster-show.js.
//
// Hall.monsterBody.create({ THREE, renderer, reduced, seed }) -> body       the big one. Its foot is the origin, it looks toward -z; about TALL high, no wider than R
//   body.group              put where it is (position, rotation.y) by whoever has it; a shadow on the ground is theirs, too
//   body.pose({ squash, mood, look, stage, done, t, me, thin })      once a frame, after the group has been placed
//        squash -1 … 1: 1 flat, -1 long (game.monster.squash is the other way round: js/hall-monster-show.js turns it) · mood 'coming' | 'rest' | 'hop' | 'throw' | 'hiccup' | 'gone' (gone: not drawn) · look { x, z, y } in the world, or null · stage 1 … 3: how cross it
//        is · done 0 … 1: how much of it has to be covered with paint by now (hits this screen has not seen are made up for, in colours it has had) · t seconds · me: a place in
//        the world that it must not hide from the camera, { x, y, z } or null · thin 0 … 1: it has drawn itself in to get through a door: half as wide and taller, its arms at its sides
//   body.splat({ x, y, z, colors, dx, dz })    a hit at that place in the world: the paint stays there · body.jolt(k) it lands, or is knocked · body.spit() it throws
//   body.burst(onPop) -> Promise     swells with hiccups for SWELL seconds and is gone; onPop({ colors }) at that very moment
//   body.water = y | null   it stands in the sea: nothing of it below that height is drawn · body.mouth(v) -> v: where its mouth is, in the world
//   body.ready() its programs are made, those for stamping paint as well: to be called once, then wait until they are · body.visible = false: not drawn · body.cost { calls, triangles } · body.dispose()
// Hall.monsterBody.prepare(THREE) -> Promise      what takes long of it, a little at a time and once only: before the first create
// Hall.monsterBody.small({ THREE, many }) -> few        all the small ones, one draw call: few.mesh · few.set(i, { x, y, z, yaw, size, squash, cover 0 … 1, colors, look, fright }) · few.hide(i) · few.update(dt) · few.dispose()
//        small({ …, tiny: true }) for the tiny blots of the garden (js/hall-blot-show.js): set() also takes gold 0 … 1 of golden ink, glad 0 … 1 its eyes shut with joy, its mouth open and its cheeks pink, tilt and roll (radians), and a third
//        colour. It has a few triangles less. Without it the shader, the shape and every pixel are what they were
//
// HOW IT IS MADE. One mesh, one draw call: body, horns, arms, eyes, teeth and tongue know by `kind` what they are. Its whole surface bends in the vertex shader like a jelly (squash, sway,
// a dent and a ring of waves where it has just been hit), the normals with it. The mouth is a place on that surface that opens and sinks in, its edge is drawn.
// THE PAINT lies in a picture of its skin laid out flat (SKIN): each hit is stamped into it once and stays, so a thousand hits cost as much to draw as one. Red, green, blue: the colour;
// alpha: how far inside a splat a point is, a half at its edge, so that the edge is sharp from close by. The blots and colours are those of js/hall-water-paint.js.
"use strict";
(function (H) {
  const M = H.monsterPlan; if (!M) return;
  const { TAU, clamp, lerp, smooth, ease, turnTo, rng } = H.util, { sin, cos, PI, min, max, abs, hypot, exp, sqrt, atan2 } = Math;
  const SKIN = [1536, 768], FULL = 165, SWELL = 2.1, DENTS = 4, BATCH = 24, GRID = [20, 10];      // FULL: as many splats and there is no grey left
  // From the middle of its underside over the foot up to the crown: [radius, height].
  const LINE = [[0, 0.11], [0.50, 0.05], [0.88, 0.02], [1.02, 0.065], [0.985, 0.17], [0.985, 0.32], [1.045, 0.52], [1.045, 0.76], [0.985, 0.98], [0.89, 1.18], [0.75, 1.37], [0.56, 1.52], [0.31, 1.62], [0, 1.65]];
  const LIP = { y: 0.70, w: 0.66, h: 0.155, up: 0.13 };                     // the mouth when nothing is pulling at it: middle, half its width, half its height, how much higher its corners are
  const EYES = [{ x: -0.335, y: 1.245, r: 0.285 }, { x: 0.325, y: 1.275, r: 0.245 }];
  const lipY = x => LIP.y + LIP.up * (x / LIP.w) ** 2;

  // ==================== its shape ====================
  // v: 0 … 1 along that line, by length. a: round it, 0 the front.
  const curve = (() => {
    const at = t => { const k = min(LINE.length - 2, Math.floor(t)), q = t - k, p = i => LINE[clamp(i, 0, LINE.length - 1)], f = j => { const [a, b, c, d] = [p(k - 1)[j], p(k)[j], p(k + 1)[j], p(k + 2)[j]]; return 0.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q * q * q); }; return [max(0, f(0)), f(1)]; };
    const N = 480, list = [[0, ...at(0)]]; for (let i = 1; i <= N; i++) { const p = at(i / N * (LINE.length - 1)), q = list[i - 1]; list.push([q[0] + hypot(p[0] - q[1], p[1] - q[2]), ...p]); }
    const long = list[N][0]; return { long, at(v) { const s = clamp(v, 0, 1) * long; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (list[m][0] <= s) a = m; else b = m; } const k = (s - list[a][0]) / max(1e-9, list[b][0] - list[a][0]); return [lerp(list[a][1], list[b][1], k), lerp(list[a][2], list[b][2], k)]; } };
  })();
  // Lumps, so that it is a blot and no bell: [round, height, how far out, how wide].
  const LUMPS = [[2.35, 0.95, 0.10, 0.30], [-2.6, 0.55, 0.09, 0.26], [3.0, 1.30, 0.10, 0.25], [-1.75, 1.16, 0.06, 0.20], [1.55, 0.50, 0.05, 0.22], [0.42, 1.50, 0.05, 0.20], [-0.42, 1.50, 0.05, 0.22], [0.62, 0.84, 0.045, 0.20], [-0.62, 0.84, 0.045, 0.20]];
  function surface(a, v) {
    let [r, y] = curve.at(v); const low = exp(-((max(0, y - 0.06)) ** 2) / 0.020) * smooth((r - 0.3) / 0.6);      // the foot runs out in lobes
    r += low * (0.060 * cos(a * 7 + 0.6) + 0.035 * cos(a * 4 - 1.1));
    for (const [la, ly, out, w] of LUMPS) { const d = turnTo(a, la) * max(0.3, r), e = y - ly; if (v > 0.3) r += out * exp(-(d * d + e * e) / (w * w * 0.6)); }
    return [sin(a) * r, y, -cos(a) * r];
  }
  function across(a, v) { const e = 0.004, p = surface(a + e, v), q = surface(a - e, v), s = surface(a, min(1, v + e)), t = surface(a, max(0, v - e)), x = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], y = [s[0] - t[0], s[1] - t[1], s[2] - t[2]], n = [y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]], l = hypot(...n); return l < 1e-9 ? [0, v > 0.5 ? 1 : -1, 0] : n.map(k => -k / l); }
  // That place of the surface: round it a, so high (of the part one sees from the side).
  function heightAt(y) { let a = 0.30, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (curve.at(m)[1] < y) a = m; else b = m; } return (a + b) / 2; }

  const KIND = { body: 0, left: 1, right: 2, horn: 3, eyeL: 4, eyeR: 5, tongue: 6, tooth: 7 };
  function geometry(THREE) {
    const out = { position: [], normal: [], kind: [], spot: [], root: [], tone: [] }, index = []; let base = 0;
    const put = (p, n, kind, spot, root, tone = 1) => { out.position.push(...p); out.normal.push(...n); out.kind.push(kind); out.spot.push(...spot); out.root.push(...root); out.tone.push(tone); };
    // The body: closer together in front, where the mouth is.
    const U = 68, V = 36, turn = s => PI * (0.60 * s + 0.40 * s * s * s), rise = t => t < 0.24 ? t / 0.24 * 0.33 : 0.33 + (t - 0.24) / 0.76 * 0.67;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = turn(i / U * 2 - 1), v = rise(j / V); put(surface(a, v), across(a, v), KIND.body, [a / TAU + 0.5, v], [0, 0, 0]); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; if (j) index.push(a, c, b); if (j < V - 1) index.push(b, c, d); }
    base = (U + 1) * (V + 1);
    const more = (g, kind, root, tone = () => 1, spot = (x, y, z) => [atan2(x, -z) / TAU + 0.5, heightAt(clamp(y, 0.25, 1.6))]) => {
      const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; put(q, [n.getX(i), n.getY(i), n.getZ(i)], kind, spot(...q), root, tone(...q)); }
      for (const i of g.index.array) index.push(base + i); base += p.count; g.dispose();
    };
    // Two stumps of horns, pale at their round ends, and a drop that has not quite let go on the very top.
    for (const q of [-1, 1]) {
      const s = H.sculpt(THREE), path = new THREE.CatmullRomCurve3([[q * 0.42, 1.36, 0.06], [q * 0.62, 1.53, 0.06], [q * 0.83, 1.64, 0.03], [q * 0.93, 1.80, -0.03], [q * 0.885, 1.95, -0.08]].map(k => new THREE.Vector3(...k))), N = 12, S = 10, pos = [], nor = [], idx = [];
      const f = path.computeFrenetFrames(N, false); for (let i = 0; i <= N; i++) { const t = i / N, c = path.getPoint(t), r = i === N ? 0 : 0.215 * (1 - t) ** 0.72 * (1 + 0.055 * cos(t * TAU * 4)) + 0.030 * sqrt(1 - t * t); for (let k = 0; k <= S; k++) { const w = k / S * TAU, n = f.normals[i].clone().multiplyScalar(cos(w)).addScaledVector(f.binormals[i], sin(w)); pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); if (i === N) n.copy(f.tangents[i]); nor.push(n.x, n.y, n.z); } }
      for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); s.add(g, 0xffffff); more(s.geometry(), KIND.horn, [0, 0, 0], (x, y) => 1 + clamp((y - 1.50) / 0.22, 0, 1));
    }
    { const s = H.sculpt(THREE); s.lathe([[0.15, -0.05], [0.085, 0.05], [0.050, 0.11], [0.062, 0.17], [0.070, 0.215], [0.050, 0.262], [0, 0.280]], 0xffffff, 0.03, 1.62, 0.02, { seg: 10, rz: -0.22 }); more(s.geometry(), KIND.horn, [0, 0, 0]); }
    // Arms: short and thick, three round fingers.
    for (const q of [-1, 1]) {
      const s = H.sculpt(THREE); s.ball(q * 0.92, 0.84, -0.27, 0.150, 0.135, 0.135, 0xffffff, { seg: 9 }); s.tube([[q * 0.80, 0.86, -0.22], [q * 1.00, 0.79, -0.34], [q * 1.15, 0.64, -0.46]], 0.112, 0xffffff, { seg: 8, along: 6 }); s.ball(q * 1.16, 0.60, -0.48, 0.150, 0.140, 0.140, 0xffffff, { seg: 11 });
      for (const [x, y, z] of [[1.27, 0.55, -0.45], [1.21, 0.49, -0.55], [1.11, 0.50, -0.60]]) s.ball(q * x, y, z, 0.066, 0.072, 0.066, 0xffffff, { seg: 7 });
      more(s.geometry(), q < 0 ? KIND.left : KIND.right, [0, 0, 0]);
    }
    // Eyes: balls that sit in the skin and stay round whatever it does.
    EYES.forEach((e, i) => { const a = atan2(e.x, 1), v = heightAt(e.y), [x, y, z] = surface(a * 1.25, v), g = new THREE.SphereGeometry(1, 20, 13); g.scale(e.r, e.r, e.r); more(g, KIND.eyeL + i, [x * 0.90, y, z * 0.90], () => 1, () => [a / TAU + 0.5, v]); });
    { const s = H.sculpt(THREE); s.ball(0, LIP.y - 0.095, -0.72, 0.31, 0.062, 0.21, 0xffffff, { seg: 14 }); more(s.geometry(), KIND.tongue, [0, 0, 0]); }
    // Two blunt teeth, as a hippopotamus has them, and a little one.
    for (const [x, r, h, top] of [[-0.30, 0.078, 0.150, 0], [0.27, 0.070, 0.125, 0], [0.11, 0.050, 0.085, 1]]) {
      const s = H.sculpt(THREE), q = top ? -1 : 1, v = heightAt(lipY(x) - q * LIP.h * 0.86), a = atan2(x, 0.95), p = surface(a, v); s.lathe([[r, -0.03], [r * 1.02, h * 0.45], [r * 0.86, h * 0.80], [r * 0.45, h * 0.97], [0, h]], 0xffffff, 0, 0, 0, { seg: 9, rx: top ? PI : 0 });
      more(s.geometry(), KIND.tooth, [p[0], lipY(x) - q * LIP.h * 0.86, p[2] + 0.045], () => 1, () => [0, 0]);
    }
    const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['kind', 1], ['spot', 2], ['root', 3], ['tone', 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], n)); g.setIndex(index); return g;
  }

  // ==================== how it is drawn ====================
  const N = v => Number(v).toFixed(4);
  const BEND = `
    attribute float kind, tone; attribute vec2 spot; attribute vec3 root;
    uniform float uT, uSway; uniform vec3 uMouth, uLook; uniform vec2 uTall, uLean, uArm; uniform vec4 uDent[${DENTS}], uPush[${DENTS}], uLids;
    varying vec3 vRest, vEye; varying vec2 vSpot; varying float vKind, vTone, vDeep;
    float lipAt(float x) { float k = x / ${N(LIP.w)}; return ${N(LIP.y)} + ${N(LIP.up)} * min(k * k, 1.6); }
    vec3 jelly(vec3 p) {
      float up = clamp(p.y / 1.7, 0., 1.3), my = p.y - lipAt(p.x), near = exp(-p.x * p.x * 1.55 - my * my * 7.) * smoothstep(-.15, -.55, p.z);
      vec3 q = p; q.y += my * near * uMouth.x; q.x *= 1. + uMouth.y * near;
      for (int i = 0; i < ${DENTS}; i++) {
        vec4 d = uDent[i]; if (d.w < 0. || d.w > 1.1) continue; vec3 o = p - d.xyz; float r = length(o), age = d.w, k = uPush[i].w * exp(-age * 4.2);
        q += uPush[i].xyz * k * (exp(-r * r * 9.) * cos(age * 17.) * .20 + exp(-pow(r - age * 2.6, 2.) * 14.) * .055 * smoothstep(0., .15, age) * -1.);
      }
      q.xz *= uTall.x * (1. + (uTall.x - 1.) * .55 * (1. - up)); q.y *= uTall.y;
      q.xz += uLean * up * up; float w = uSway * up; q.x += w * .060 * sin(uT * 7.3 - p.y * 3.4); q.z += w * .045 * sin(uT * 6.1 - p.y * 3. + 1.);
      q.xz *= 1. + uSway * .030 * sin(uT * 9. - p.y * 6.) + .010 * sin(uT * 2.1 - p.y * 4.2) + .012 * (1. - up) * sin(uT * 1.7 + atan(p.x, p.z) * 5.);
      return q;
    }
    vec3 swing(vec3 p) {
      if (kind < .5 || kind > 2.5) return p; float s = kind < 1.5 ? -1. : 1., a = (kind < 1.5 ? uArm.x : uArm.y); vec3 o = vec3(s * .80, .84, -.22), d = p - o; float c = cos(a * s), n = sin(a * s);
      d.xy = mat2(c, n, -n, c) * d.xy; return o + d;
    }`;
  const PLACE = `
      vec3 rest = swing(position), bent, objectNormal = normal; vKind = kind; vTone = tone; vSpot = spot; vRest = rest; vEye = vec3(0.); vDeep = 0.;
      if (kind > 3.5 && (kind < 5.5 || kind > 6.5)) {
        vec3 off = position; if (kind < 5.5) { float side = kind < 4.5 ? -1. : 1.; vEye = normalize(off); float l = uLids.x + uLids.z * vEye.x * side; off *= uLids.w * (1. + .075 * smoothstep(l - .06, l + .10, vEye.y) * smoothstep(.3, -.1, vEye.z)); }
        bent = jelly(root) + off;
      } else {
        vec3 n0 = kind > .5 && kind < 2.5 ? normalize(swing(position + normal * .05) - rest) : normal, t1 = normalize(cross(abs(n0.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), n0)), b1 = cross(n0, t1);
        bent = jelly(rest); objectNormal = normalize(cross(jelly(rest + t1 * .04) - bent, jelly(rest + b1 * .04) - bent));
        if (kind < .5 && position.z < -.2) { vec2 m = vec2(rest.x / ${N(LIP.w)}, (rest.y - lipAt(rest.x)) / ${N(LIP.h)}); float in1 = 1. - dot(m, m); if (in1 > 0.) { vDeep = smoothstep(0., .8, in1); bent.z += uMouth.z * vDeep; } }
        if (kind > 5.5) bent.z += .30 - uMouth.z * .8;
      }`;
  const LOOK = `
    uniform sampler2D uPaint; uniform vec4 uFlush, uLids; uniform vec3 uFlushAt, uLook, uMe, uMouth; uniform float uT, uSea, uCross, uPupil, uGrey;
    varying vec3 vRest, vEye, vAt; varying vec2 vSpot; varying float vKind, vTone, vDeep;
    vec3 pot(vec3 v) { return v * v * (v * .305 + .695); }
    float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
    float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }
    float lipAt(float x) { float k = x / ${N(LIP.w)}; return ${N(LIP.y)} + ${N(LIP.up)} * min(k * k, 1.6); }
    // Ink that is never quite still: pale and dark running through one another.
    vec3 inkAt(vec3 p) {
      float a = sin(p.x * 3.7 + 2.1 * sin(p.y * 3.1 + uT * .35) + 1.5 * sin(p.z * 3.9 - uT * .22)), b = sin(p.y * 6.4 - p.z * 2.9 + 1.9 * sin(p.x * 4.3 + uT * .3) + a * 1.5), w = fwidth(b) + .05;
      vec3 c = mix(pot(vec3(.400, .395, .530)), pot(vec3(.495, .490, .630)), smoothstep(.05 - w, .05 + w, b)); c = mix(c, pot(vec3(.640, .635, .765)), smoothstep(.80 - w, .80 + w, b * .6 + a * .5));
      return c * mix(.72, 1.06, smoothstep(.0, 1.1, p.y));
    }`;
  const PAINT = `
      float shine = 1., painted = 0., lit1 = 0.; vec3 ink = inkAt(vRest);
      { float deep = vViewPosition.z, gap = smoothstep(.9, .4, deep); if (uMe.z > .5) gap = max(gap, (1. - smoothstep(.8, 1.25, length((-vViewPosition.xy / deep * uMe.z - uMe.xy) * vec2(1., .82)))) * smoothstep(.3, 1., uMe.z - deep) * .94); if (dots(gl_FragCoord.xy) < gap) discard; }
      if (vAt.y < uSea + .03 * sin(vAt.x * 7. + uT * 3.)) discard;
      vec3 X = dFdx(vRest), Y = dFdy(vRest); float grain = max(length(X), length(Y)) + 1e-4;
      bool skin = vKind < 3.5; float open = 0.;
      if (vKind > 3.5 && vKind < 5.5) {
        float side = vKind < 4.5 ? -1. : 1., w = fwidth(vEye.y) + .012, up1 = uLids.x + uLids.z * vEye.x * side + .10 * vEye.x * vEye.x, lo1 = uLids.y + .22 * vEye.x * vEye.x;
        float lid = max(smoothstep(up1 - w, up1 + w, vEye.y), smoothstep(lo1 + w, lo1 - w, vEye.y)), d = length(vEye - uLook), fine = fwidth(d) + .008;
        vec3 ball = mix(pot(vec3(1., .985, .93)), pot(vec3(.90, .88, .90)), smoothstep(.2, -.9, vEye.y)); ball = mix(ball, pot(vec3(.84, .80, .88)), smoothstep(.30, .0, up1 - vEye.y) * .9);
        vec3 iris = mix(pot(vec3(1., .80, .26)), pot(vec3(.93, .52, .20)), smoothstep(.34, .66, d)); ball = mix(ball, iris, smoothstep(.66 + fine, .66 - fine, d)); ball = mix(ball, pot(vec3(.16, .11, .20)), max(smoothstep(uPupil + fine, uPupil - fine, d), .8 * smoothstep(.07, .03, abs(d - .665)) ));
        vec3 g1 = normalize(uLook + vec3(-.24, .30, 0.)), g2 = normalize(uLook + vec3(.22, -.20, 0.)); lit1 = smoothstep(.155 + fine, .155 - fine, length(vEye - g1)) + .8 * smoothstep(.070 + fine, .070 - fine, length(vEye - g2)); lit1 *= 1. - lid;
        diffuseColor.rgb = mix(ball, ink * mix(.80, .62, smoothstep(.09, .0, abs(vEye.y - up1) )), lid); shine = .35; if (lid > .5) skin = true;
      } else if (vKind > 6.5) { diffuseColor.rgb = pot(vec3(1., .965, .87)); shine = .6; }
      else if (vKind > 5.5) { diffuseColor.rgb = mix(pot(vec3(.93, .47, .52)), pot(vec3(.80, .33, .42)), smoothstep(.05, .0, abs(vRest.x)) * .7); shine = .8; }
      else {
        diffuseColor.rgb = mix(ink, pot(vec3(.80, .78, .85)), clamp(vTone - 1., 0., 1.) * .75);
        if (vKind < .5 && vRest.z < -.2) {
          vec2 m = vec2(vRest.x / ${N(LIP.w)}, (vRest.y - lipAt(vRest.x)) / ${N(LIP.h)}); float e = length(m), w = fwidth(e) + .01; open = smoothstep(1. + w, 1. - w, e);
          diffuseColor.rgb *= 1. - .42 * smoothstep(1.34, 1.02, e) * (1. - open) - .0 * uCross;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(pot(vec3(.47, .20, .33)), pot(vec3(.19, .09, .20)), smoothstep(.0, .75, vDeep)), open); shine = 1. - .8 * open; skin = skin && open < .5;
        }
      }
      vec3 bump = vec3(0.);
      if (skin) {
        vec4 p = texture2D(uPaint, vSpot); float w = clamp(fwidth(p.a) * .8, .02, .45); painted = smoothstep(.5 - w, .5 + w, p.a); if (vKind > 3.5) painted *= .0;
        diffuseColor.rgb *= 1. - .35 * smoothstep(.12, .46, p.a) * (1. - painted); diffuseColor.rgb = mix(diffuseColor.rgb, pot(p.rgb), painted);
        bump = vec3(dFdx(p.a), dFdy(p.a), 0.) * painted;
      }`;
  const LIGHT = `
      { vec3 n = normalize(normal + vec3(-bump.xy * 1.1 / max(length(bump.xy) * 2.5, .6), 0.)), v = normalize(vViewPosition), sky = normalize(vec3(-.42, .78, .46)), h1 = normalize(sky + v);
        float s = max(dot(n, h1), 0.), rim = pow(1. - max(dot(n, v), 0.), 2.6);
        float floor1 = dot(outgoingLight, vec3(.30, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.30, .59, .11)), .02); if (painted > 0.) outgoingLight = mix(outgoingLight, diffuseColor.rgb * clamp(floor1, .80, 1.15), painted);
        outgoingLight += shine * (vec3(1., .99, .97) * (.50 * smoothstep(.962, .985, s) + .20 * pow(s, 9.) + .16 * smoothstep(.965, .982, dot(n, normalize(vec3(.62, .46, .64)))) + .05 * smoothstep(.2, .9, n.y)) + vec3(.74, .76, .95) * .12 * rim * smoothstep(.0, .8, n.y) * (1. - .7 * painted)) + lit1;
        if (uFlush.a > 0.) { float r = distance(vRest, uFlushAt), k = uFlush.a * (1. - .9 * lit1) * (.14 + .86 * exp(-r * r * 2.4)); outgoingLight = mix(outgoingLight, mix(uFlush.rgb, vec3(1.), .34) * (.80 + .35 * clamp(dot(outgoingLight, vec3(.30, .59, .11)), 0., 1.)), k); }
      }`;
  function skin(THREE, all) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, all);
      s.vertexShader = `${BEND}\n varying vec3 vAt;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', PLACE).replace('#include <begin_vertex>', 'vec3 transformed = bent; vAt = (modelMatrix * vec4(bent, 1.)).xyz;');
      s.fragmentShader = `${LOOK}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`).replace('#include <opaque_fragment>', `${LIGHT}\n#include <opaque_fragment>`);
      if (H.sunShader) H.sunShader(s);
    }; m.customProgramCacheKey = () => 'monster'; return m;
  }

  // Its shape and where on it each point of that picture lies are worked out once. The card forgets them with each body, they stay here.
  let shape = null, spots = null; const SPOTS = [128, 96];
  const shaped = THREE => shape || (shape = geometry(THREE)), spotted = THREE => { if (spots) return spots; const [w, h] = SPOTS, half = THREE.DataUtils.toHalfFloat; spots = new Uint16Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = surface(((i + 0.5) / w - 0.5) * TAU, (j + 0.5) / h), k = (j * w + i) * 4; spots[k] = half(p[0]); spots[k + 1] = half(p[1]); spots[k + 2] = half(p[2]); spots[k + 3] = half(1); } return spots; };
  async function prepare(THREE) { const rest = () => new Promise(done => setTimeout(done, 16)); await H.waterPaint.prepare(THREE); if (shape && spots) return; await rest(); shaped(THREE); await rest(); spotted(THREE); await rest(); }

  // ==================== the picture of its skin ====================
  const STAMP = {
    vertex: `attribute vec4 box, place, out1, tints, how; varying vec2 vU; varying vec4 vP, vO, vT, vH;
      void main() { vU = mix(box.xy, box.zw, position.xy + .5); vP = place; vO = out1; vT = tints; vH = how; gl_Position = vec4(vU * 2. - 1., 0., 1.); }`,
    // how: how far it had run down and how far it has now; 1: only what has run down since
    fragment: `uniform sampler2D uWhere, uBlots; varying vec2 vU; varying vec4 vP, vO, vT, vH;
      vec3 potOf(float c) { return floor(mod(vec3(c / 65536., c / 256., c), 256.)) / 255.; }
      float join1(float a, float b, float k) { float t = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, t) - k * t * (1. - t); }
      void main() {
        float size = vP.w, run = vH.y, was = vH.x; vec3 d = texture2D(uWhere, vec2(fract(vU.x), vU.y)).xyz - vP.xyz, n = vO.xyz; float far = length(d); if (far > size + run + .04) discard;
        vec3 up = normalize(vec3(0., 1., 0.) - n * n.y), side = cross(up, n), flat1 = d - n * dot(d, n); float wide = length(flat1), deep = abs(dot(d, n)); flat1 *= length(vec2(wide, max(0., deep - .02))) / max(wide, 1e-4);
        vec2 p = vec2(dot(flat1, side), dot(flat1, up)); float turn = fract(vO.w) * 6.2831853, kind = floor(vO.w), cs = cos(turn), sn = sin(turn);
        vec2 q = clamp(mat2(cs, sn, -sn, cs) * p / size / 1.02, -.985, .985) * .5 + .5; q = (q + vec2(mod(kind, 2.), floor(kind / 2.))) * .5; vec3 b = texture2D(uBlots, q).rgb;
        float e = (b.r - .5) * size + max(0., length(p) - size), line = 9.;
        if (run > 0.) for (int k = 0; k < 3; k++) {
          float f = float(k), dice = fract(turn * (1.7 + f * 2.3) + f * .37), x = size * (-.28 + .28 * f + .12 * (dice - .5)), len = .35 + .65 * dice, low = -size * .30 - run * len, top = vH.z > .5 ? -size * .30 - was * len : -size * .12, w = size * .046 + .004;
          float thread = length(vec2(p.x - x - .006 * sin(p.y * 34. + f), p.y - clamp(p.y, low, top))) - w * .85, drop = length(vec2(p.x - x, (p.y - low) * .82)) - w * 1.6; line = min(line, join1(thread, drop, .016));
        }
        bool only = vH.z > .5; e = only ? line : join1(e, line, .016);
        float cover = clamp(.5 - e / .034, 0., 1.); if (cover <= 0.) discard;
        vec3 a = mix(potOf(vT.x), potOf(vT.y), smoothstep(.64, .70, b.g)); a = mix(a, potOf(vT.z), smoothstep(.512, .488, b.b)); if (only) a = potOf(vT.x);
        // thick paint: darker at its edge, and a wet glint along the upper one
        float rim = smoothstep(-.022, -.002, e); a *= 1. - .22 * rim; vec2 to = p / max(length(p), 1e-3);
        a = mix(a, vec3(1.), .55 * smoothstep(.016, .004, abs(e + .052)) * smoothstep(.60, .93, dot(to, normalize(vec2(-.55, .83)))) * (only ? 0. : 1.));
        gl_FragColor = vec4(a, cover);
      }`,
  };
  function canvas(THREE, renderer) {
    const [W, D] = SKIN, target = new THREE.WebGLRenderTarget(W, D, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping });
    // Where on the body each of its points lies.
    const where = new THREE.DataTexture(spotted(THREE), ...SPOTS, THREE.RGBAFormat, THREE.HalfFloatType); where.magFilter = where.minFilter = THREE.LinearFilter; where.wrapS = THREE.RepeatWrapping; where.needsUpdate = true;
    const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), at = {}; geo.setAttribute('position', quad.attributes.position); geo.setIndex(quad.index); for (const k of ['box', 'place', 'out1', 'tints', 'how']) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 4), 4); at[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, at[k]); }
    const mat = new THREE.ShaderMaterial({ uniforms: { uWhere: { value: where }, uBlots: { value: H.waterPaint.blots(THREE) } }, vertexShader: STAMP.vertex, fragmentShader: STAMP.fragment, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(), camera = new THREE.Camera(), was = new THREE.Color(); mesh.frustumCulled = false; scene.add(mesh); const queue = [];
    function into(draw) { const t = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.setRenderTarget(target); renderer.autoClear = false; try { draw(); } finally { renderer.setRenderTarget(t); renderer.autoClear = auto; } }
    function clear() { queue.length = 0; into(() => { renderer.getClearColor(was); const a = renderer.getClearAlpha(); renderer.setClearColor(new THREE.Color(0x77738a), 0); renderer.clear(true, false, false); renderer.setClearColor(was, a); }); }
    function add(s) {
      // The part of the picture it can reach; over the edge, once more from the other side.
      const reach = s.size * 1.06 + 0.03, hi = min(1, s.v + reach / curve.long), lo = max(0, s.v - (reach + s.run) / curve.long); let r = 9; for (let i = 0; i <= 4; i++) r = min(r, curve.at(lerp(lo, hi, i / 4))[0]); const wide = r < reach * 0.55 ? 0.5 : min(0.5, reach / (TAU * r) * 1.35);
      for (const k of [0, -1, 1]) if (s.u + k + wide > 0 && s.u + k - wide < 1) queue.push([[s.u + k - wide, lo, s.u + k + wide, hi], [s.x, s.y, s.z, s.size], [s.nx, s.ny, s.nz, s.turn], [...s.colors, 0], [s.was, s.run, s.only ? 1 : 0, 0]]);
    }
    function flush() {
      if (!queue.length) return; into(() => { while (queue.length) { const list = queue.splice(0, BATCH); list.forEach((q, i) => q.forEach((v, j) => at[['box', 'place', 'out1', 'tints', 'how'][j]].array.set(v, i * 4))); for (const k in at) at[k].needsUpdate = true; geo.instanceCount = list.length; renderer.render(scene, camera); } });
    }
    // (made for this target, whose colours are kept otherwise than those of the screen: compiled without it they would be made once more at the first hit)
    const ready = () => into(() => renderer.compile(scene, camera));
    return { texture: target.texture, clear, add, flush, ready, mesh, scene, dispose() { target.dispose(); where.dispose(); geo.dispose(); quad.dispose(); mat.dispose(); } };
  }

  // ==================== the big one ====================
  // How it looks in each mood: mouth open, how wide, upper lids (up 1, closed -0.2), lower lids, how much they slant (cross above 0, woeful below), arms up, pupils.
  const MOODS = {
    coming: { open: 0.05, wide: 0, lid: 0.72, low: -1, slant: 0, arms: 0.1, pupil: 0.36 }, rest: { open: 0.16, wide: 0.02, lid: 0.50, low: -0.95, slant: 0.34, arms: 0.12, pupil: 0.40 }, hop: { open: 0.60, wide: -0.06, lid: 0.95, low: -1.2, slant: 0.10, arms: 1.25, pupil: 0.33 },
    throw: { open: 1, wide: -0.22, lid: 0.42, low: -0.80, slant: 0.52, arms: 1.0, pupil: 0.30 }, hiccup: { open: 0.24, wide: -0.20, lid: 0.66, low: -0.55, slant: -0.42, arms: 0.55, pupil: 0.24 }, glad: { open: 0.85, wide: 0.10, lid: 0.62, low: -0.62, slant: 0.10, arms: 0.9, pupil: 0.44 },
  };
  function create({ THREE, renderer, reduced = false, seed = 1 }) {
    const group = new THREE.Group(), paint = canvas(THREE, renderer), r = rng((seed >>> 0) || 1), calm = reduced ? 0.25 : 1, dice = (a, b) => a + (b - a) * r();
    const V4 = (n, w) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, w)), U = {
      uPaint: { value: paint.texture }, uT: { value: 0 }, uSway: { value: 0 }, uMouth: { value: new THREE.Vector3(-0.8, 0, 0) }, uTall: { value: new THREE.Vector2(1, 1) }, uLean: { value: new THREE.Vector2() }, uArm: { value: new THREE.Vector2() }, uLook: { value: new THREE.Vector3(0, 0, -1) },
      uDent: { value: V4(DENTS, -1) }, uPush: { value: V4(DENTS, 0) }, uLids: { value: new THREE.Vector4(0.5, -1, 0.3, 1) }, uFlush: { value: new THREE.Vector4() }, uFlushAt: { value: new THREE.Vector3(0, 1, 0) }, uMe: { value: new THREE.Vector3() }, uSea: { value: -99 }, uCross: { value: 0 }, uPupil: { value: 0.4 }, uGrey: { value: 0 },
    };
    const geo = shaped(THREE), mat = skin(THREE, U), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'monster'; group.add(mesh); group.name = 'monster-group';
    const now = { ...MOODS.rest }, look = new THREE.Vector3(0, 0, -1), to = new THREE.Vector3(), inv = new THREE.Matrix4(), C = new THREE.Color(), seen = new THREE.Vector3(); let last = null, me = null, dent = 0, gone = false, shown = true;
    let spring = 0, speed = 0, sway = 0, blink = 2, wince = 0, flash = 0, hic = 0, chew = 0, spitting = 0, boom = null, puff = 0;
    const wet = [], log = [], grid = new Float32Array(GRID[0] * GRID[1]), had = []; let many = 0, owed = 0;

    mesh.onBeforeRender = (_, scene, camera) => { if (me) { seen.set(me.x, (me.y || 0) + 0.72, me.z).applyMatrix4(camera.matrixWorldInverse); U.uMe.value.set(seen.x, seen.y, -seen.z); } else U.uMe.value.set(0, 0, 0); };
    const again = () => { paint.clear(); for (const s of log) paint.add({ ...s, was: 0, run: s.end, only: false }); };
    const el = renderer.domElement; if (el && el.addEventListener) el.addEventListener('webglcontextrestored', again); paint.clear();

    // ---- the paint ----
    const cell = (u, v) => min(GRID[1] - 1, max(0, Math.floor(v * GRID[1]))) * GRID[0] + (Math.floor(u * GRID[0]) + GRID[0]) % GRID[0], pack = c => parseInt(c.slice(1), 16);
    function stamp(a, v, colors, size) {
      // Of a few places round there the one with the least paint yet: it is to be all colours in the end.
      let best = null, least = 1e9; for (let i = 0; i < 6; i++) { const q = i ? a + dice(-0.22, 0.22) : a, w = clamp(i ? v + dice(-0.055, 0.055) : v, 0.33, 0.97), n = grid[cell(q / TAU + 0.5, w)] + i * 0.12; if (n < least) { least = n; best = [q, w]; } }
      const u = ((best[0] / TAU + 0.5) % 1 + 1) % 1, w = best[1], [x, y, z] = surface((u - 0.5) * TAU, w), [nx, ny, nz] = across((u - 0.5) * TAU, w), s = { u, v: w, x, y, z, nx, ny, nz, size, turn: Math.floor(r() * 4) + dice(0.002, 0.998), colors: colors.map(pack), t: 0, step: 0, was: 0, run: 0, end: dice(0.06, 0.24) * smooth((w - 0.33) / 0.2) };
      wet.push(s); log.push(s); if (log.length > 240) log.shift(); many++; for (const [du, dv, k] of [[0, 0, 1], [0.045, 0, 0.5], [-0.045, 0, 0.5], [0, 0.09, 0.5], [0, -0.09, 0.5]]) grid[cell(u + du, w + dv)] += k;
      return s;
    }
    const sizes = [[0, 0.62], [0.045, 0.88], [0.09, 1.04]];
    function dry(dt) {
      for (let i = wet.length - 1; i >= 0; i--) {
        const s = wet[i]; s.t += dt; while (s.step < sizes.length && s.t >= sizes[s.step][0]) { if (s.step === sizes.length - 1 || s.t < sizes[s.step + 1][0]) paint.add({ ...s, size: s.size * sizes[s.step][1], was: 0, run: 0, only: false }); s.step++; }
        if (s.step >= sizes.length) { const run = s.end * smooth((s.t - 0.15) / 1.9); if (run - s.run > 0.012 || (s.t > 2.1 && run > s.run)) { paint.add({ ...s, was: max(0, s.run - 0.01), run, only: true }); s.run = run; } if (s.t > 2.1) wet.splice(i, 1); }
      }
      paint.flush();
    }
    const lively = c => H.waterPaint.lively(c);
    function splat({ x, y, z, colors, dx = 0, dz = 0 }) {
      if (gone || boom && boom.done) return; const c = lively(colors && colors.length ? colors : ['#6aa9d8']); had.push(c); if (had.length > 24) had.shift();
      group.updateMatrixWorld(); inv.copy(group.matrixWorld).invert(); to.set(x, y, z).applyMatrix4(inv); let a = atan2(to.x, -to.z); const tall = U.uTall.value.y, v = heightAt(clamp(to.y / tall, 0.14, 1.60));
      // Not on its eyes, nor in its mouth, where nothing stays: beside them.
      const yy = curve.at(v)[1]; if (abs(a) < 0.62 && yy > 1.02 && yy < 1.5) a += (a < 0 ? -1 : 1) * dice(0.25, 0.5);
      stamp(a, v, c, dice(0.30, 0.38)); stamp(a + dice(-0.6, 0.6), clamp(v + dice(-0.10, 0.10), 0.33, 0.96), [c[1], c[0], c[2]], dice(0.13, 0.19)); many--;
      const [px, py, pz] = surface(a, v), n = across(a, v), k = dent++ % DENTS; U.uDent.value[k].set(px, py, pz, 0); U.uPush.value[k].set(-n[0], -n[1], -n[2], calm);
      to.set(dx, 0, dz).transformDirection(inv); speed += 1.5 * calm; sway = min(1.5, sway + 0.5); U.uLean.value.x += to.x * 0.10 * calm; U.uLean.value.y += to.z * 0.10 * calm; wince = 0.24; C.set(c[0]); flash = reduced ? 0.35 : 1; U.uFlush.value.set(C.r, C.g, C.b, flash); U.uFlushAt.value.set(px, py, pz);
    }
    // Hits nobody has told this screen of, from others: paint comes by itself until there is as much as there ought to be.
    function due(done, dt) {
      const lack = clamp(done, 0, 1) * FULL - many; if (lack < 1) { owed = 0; return; } const jump = lack > 12; owed += jump ? 6 : dt * (2 + lack);
      for (; owed >= 1; owed--) { const c = had.length ? had[Math.floor(r() * had.length)] : lively([['#f4a63c', '#4fa8d8', '#7cc45a', '#ec7f9c', '#9d86cf', '#ffd257'][Math.floor(r() * 6)]]); let best = null, least = 1e9; for (let i = 0; i < 9; i++) { const u = r(), v = 0.33 + 0.64 * sqrt(1 - r()) , n = grid[cell(u, 1.30 - v)] ; if (n < least) { least = n; best = [(u - 0.5) * TAU, 1.30 - v]; } } const s = stamp(best[0], best[1], c, dice(0.28, 0.36)); if (jump) { s.t = 9; s.step = 2; s.run = 0; s.t = 3; } }
    }

    // ---- every picture ----
    function pose({ squash = 0, mood = 'rest', look: at = null, stage = 1, done = 0, t = 0, me: near = null, thin = 0 } = {}) {
      if (gone) return; const dt = clamp(last == null ? 0 : t - last, 0, 0.1); last = t; me = near; U.uT.value = t % 3600; if (boom && !boom.done) mood = 'hiccup';
      mesh.visible = shown && mood !== 'gone' && !(boom && boom.done); due(done, dt); dry(dt);
      // a spring: what lands on it or is done to it goes on for a while
      const pull = -190 * spring - 9.5 * speed; speed += pull * dt; spring = clamp(spring + speed * dt, -0.45, 0.45); sway = ease(sway, mood === 'hop' ? 0.25 : 0, 1.1, dt); U.uSway.value = sway * calm; U.uLean.value.multiplyScalar(exp(-dt * 6));
      for (const d of U.uDent.value) if (d.w >= 0) { d.w += dt; if (d.w > 1.1) d.w = -1; }
      const m = MOODS[mood] || MOODS.rest, quick = mood === 'throw' ? 0.16 : 0.32; for (const k in now) now[k] = ease(now[k], m[k] + (k === 'slant' && mood === 'rest' ? 0.10 * (stage - 1) : 0), quick, dt);
      // it smacks its lips now and then, blinks, and screws up its eyes when it is hit
      chew -= dt; if (chew < -dice(2.2, 4)) chew = 0.9; const munch = mood === 'rest' && chew > 0 ? 0.5 - 0.5 * cos(chew / 0.9 * TAU * 2) : 0; blink -= dt; if (blink < -0.16) blink = dice(1.6, 4.2); wince = max(0, wince - dt); spitting = max(0, spitting - dt / 0.30); flash = max(0, flash - dt / 0.30); U.uFlush.value.w = smooth(flash) * 0.85;
      const shut = max(blink < 0 ? sin(clamp(-blink / 0.16, 0, 1) * PI) : 0, wince > 0 ? 0.72 : 0), open = clamp(now.open + munch * 0.30 + 0.9 * spitting + 0.035 * sin(t * 2.1) + (wince > 0 ? 0.28 : 0), 0, 1.25);
      let wide = now.wide - 0.12 * spitting, tall = 1 - 0.34 * clamp(squash, -1, 1) * (squash < 0 ? 0.75 : 1) - spring + 0.014 * sin(t * 2.3), fat = 1;
      hic = max(0, hic - dt); if (boom && !boom.done) tall += swell(dt); else if (mood === 'hiccup') { if (!hic) { hic = 0.8; speed -= 2.2 * calm; } } fat += puff;
      tall = clamp(tall, 0.5, 1.5); U.uTall.value.set(fat * (1 + (1 / sqrt(tall) - 1) * 0.85), tall * fat); if (thin) { U.uTall.value.x *= 1 - 0.38 * thin; U.uTall.value.y *= 1 + 0.24 * thin; } U.uMouth.value.set(lerp(-0.86, 1.55, open), wide, 0.04 + 0.34 * min(1, open));
      U.uLids.value.set(lerp(now.lid, -0.12, shut), lerp(now.low, -0.14, shut), now.slant * (wince > 0 ? -0.6 : 1), (1 + 0.07 * (1 - tall) + (boom ? 0.10 * puff * 4 : 0)) * (1 - 0.26 * thin)); U.uPupil.value = now.pupil * (1 + 0.04 * sin(t * 3));
      const wave = sin(t * (mood === 'hop' || mood === 'hiccup' ? 15 : 2.2)) * (mood === 'rest' ? 0.13 : 0.10); U.uArm.value.set(now.arms + wave + 0.5 * spitting, now.arms - wave * 0.8 + 0.5 * spitting); if (thin) { U.uArm.value.x = lerp(U.uArm.value.x, -0.55, thin); U.uArm.value.y = lerp(U.uArm.value.y, -0.55, thin); }
      // It looks at somebody; its eyes get there before it has turned.
      if (at) { group.updateMatrixWorld(); inv.copy(group.matrixWorld).invert(); to.set(at.x, at.y == null ? 0.8 : at.y, at.z).applyMatrix4(inv); to.y -= 1.25; to.normalize(); to.z = min(to.z, -0.45); } else to.set(0.35 * sin(t * 0.8), 0.05 * sin(t * 1.3), -1);
      to.normalize(); look.lerp(to, 1 - exp(-dt * 9)).normalize(); U.uLook.value.copy(look);
    }
    // Three hiccups, each worse than the one before, and then there is no holding it.
    function swell(dt) { const b = boom; b.t += dt; const k = b.t / SWELL, n = Math.floor(k * 3.6); if (n > b.n) { b.n = n; speed -= (2.2 + n) * calm; sway = 1.4; flash = 0.5; const c = had.length ? had[Math.floor(r() * had.length)][0] : '#ffd257'; C.set(c); U.uFlush.value.set(C.r, C.g, C.b, flash); } puff = 0.05 * b.n + 0.16 * smooth((k - 0.8) / 0.2); if (b.t >= SWELL) { b.done = true; mesh.visible = false; try { b.pop({ colors: had.length ? had.flat() : lively(['#6aa9d8']) }); } catch (e) { console.error('hall monster error:', e); } b.over(); } return 0; }

    const body = {
      group, mesh, pose, splat, jolt(k = 1) { speed += 3.4 * k * calm; sway = min(1.5, sway + 0.6 * k); }, spit() { spitting = 1; speed += 1.6 * calm; },
      burst: (pop = () => {}) => new Promise(over => { boom = { t: 0, n: 0, done: false, pop, over }; }),
      mouth(v) { group.updateMatrixWorld(); const k = U.uTall.value; return v.set(0, LIP.y * k.y, -1.02 * k.x).applyMatrix4(group.matrixWorld); },
      get water() { return U.uSea.value < -50 ? null : U.uSea.value; }, set water(y) { U.uSea.value = y == null ? -99 : y; }, get visible() { return shown; }, set visible(v) { shown = !!v; if (!shown) mesh.visible = false; },
      ready: () => paint.ready(), get splats() { return many; }, get cost() { return { calls: mesh.visible ? 1 : 0, triangles: geo.index.count / 3 }; }, stamps: paint.scene,
      dispose() { if (gone) return; gone = true; if (el && el.removeEventListener) el.removeEventListener('webglcontextrestored', again); if (group.parent) group.parent.remove(group); geo.dispose(); mat.dispose(); paint.dispose(); },
    };
    return body;
  }

  // ==================== the small ones ====================
  // A drop of ink with two eyes. All of them in one mesh; what paint is on one is worked out from two colours and how much.
  function smallGeometry(THREE, seg = 18, eye = [12, 8]) {
    const pos = [], nor = [], kind = [], index = []; let base = 0; const more = (g, k) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); kind.push(k); } for (const i of g.index.array) index.push(base + i); base += p.count; g.dispose(); };
    const s = H.sculpt(THREE); s.lathe([[0, 0.05], [0.72, 0.01], [1.0, 0.14], [1.04, 0.42], [0.93, 0.82], [0.70, 1.20], [0.40, 1.48], [0.18, 1.68], [0.13, 1.84], [0.17, 1.98], [0.10, 2.10], [0, 2.13]], 0xffffff, 0, 0, 0, { seg }); more(s.geometry(), 0);
    for (const q of [-1, 1]) { const g = new THREE.SphereGeometry(0.30, ...eye); g.translate(q * 0.34, 0.98, -0.66); more(g, 1 + (q > 0)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(index); return g;
  }
  function small({ THREE, many = 4, tiny = false }) {
    const geo = tiny ? smallGeometry(THREE, 14, [10, 6]) : smallGeometry(THREE), at = {}; for (const [k, n] of [['one', 3], ['two', 3], ['how', 4], ...(tiny ? [['three', 3], ['more', 2]] : [])]) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(many * n), n); at[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, at[k]); }      // how: how much paint, a number of its own, blinking, fright
    const time = { value: 0 }, mat = new THREE.MeshLambertMaterial(), all = Array.from({ length: many }, () => null), X = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), z = new THREE.Vector3(), C = new THREE.Color(), lean = new THREE.Quaternion(), E = new THREE.Euler();
    const T = (a, b = '') => (tiny ? a : b);
    mat.onBeforeCompile = s => {
      s.uniforms.uT = time;
      s.vertexShader = T('attribute vec3 three; attribute vec2 more; varying vec3 vThree; varying vec2 vMore;\n') + 'attribute float kind; attribute vec3 one, two; attribute vec4 how; uniform float uT; varying float vKind; varying vec3 vRest, vOne, vTwo; varying vec4 vHow;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        ${T('vThree = three; vMore = more; ')}vKind = kind; vRest = position; vOne = one; vTwo = two; vHow = how; { float h = position.y; transformed.x += .10 * h * h * .3 * sin(uT * 6. + how.y * 7. - h * 2.); transformed.z += .08 * h * h * .3 * cos(uT * 5. + how.y * 5. - h * 2.); transformed.xz *= 1. + .03 * sin(uT * 8. + how.y * 9. - h * 4.); if (kind > .5) transformed += (position - vec3(kind < 1.5 ? -.34 : .34, .98, -.66)) * .35 * how.w; }`);
      s.fragmentShader = `${T('varying vec3 vThree; varying vec2 vMore;\n')}uniform float uT; varying float vKind; varying vec3 vRest, vOne, vTwo; varying vec4 vHow;
        vec3 pot(vec3 v) { return v * v * (v * .305 + .695); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float shine = 1., lit1 = 0.;
        if (vKind > .5) {
          vec3 e = normalize(vRest - vec3(vKind < 1.5 ? -.34 : .34, .98, -.66)), to = normalize(vec3(.10 * sin(uT * 1.3 + vHow.y), .06 + .2 * vHow.w, -1.)); float d = length(e - to), w = fwidth(d) + .01, p = mix(.60, .34, vHow.w), lid = smoothstep(.55 - w, .55 + w, e.y * (1. - vHow.w) + vHow.z * 1.6);
          diffuseColor.rgb = mix(pot(vec3(1., .985, .94)), pot(vec3(.16, .11, .20)), smoothstep(p + w, p - w, d)); lit1 = smoothstep(.17 + w, .17 - w, length(e - normalize(to + vec3(-.28, .32, 0.)))) * (1. - lid); diffuseColor.rgb = mix(diffuseColor.rgb, pot(vec3(.42, .40, .49)), lid); shine = .3;${T(`
          // (its lids are of its own colour; shut with joy they are two bows)
          { vec3 own = mix(mix(pot(vec3(.42, .40, .49)), pot(vec3(.86, .56, .14)), vMore.x), vOne * .92, smoothstep(.45, .8, vHow.x)); if (lid > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, own, lid); float bow = abs(e.y - .34 + 1.15 * e.x * e.x), b1 = fwidth(bow) + .01; vec3 shut = mix(own, pot(vec3(.16, .11, .20)), smoothstep(.13 + b1, .13 - b1, bow) * step(abs(e.x), .66) * step(e.z, 0.)); float on1 = smoothstep(.4, .6, vMore.y); diffuseColor.rgb = mix(diffuseColor.rgb, shut, on1); lit1 *= 1. - on1; }`)}
        } else {
          vec3 p = vRest + vHow.y; float b = sin(p.y * 4.3 + 1.5 * sin(p.x * 3.1 + uT * .5) + 1.2 * sin(p.z * 3.7)), w = fwidth(b) + .05; diffuseColor.rgb = mix(pot(vec3(.42, .40, .49)), pot(vec3(.56, .54, .62)), smoothstep(.1 - w, .1 + w, b)) * mix(.8, 1.05, smoothstep(0., 1.2, vRest.y));
          ${T(`{ vec3 gold = mix(pot(vec3(.93, .60, .13)), pot(vec3(1., .82, .30)), smoothstep(.1 - w, .1 + w, b)) * mix(.80, 1.08, smoothstep(0., 1.3, vRest.y)); gold = mix(gold, pot(vec3(1., .95, .68)), smoothstep(.86 - w, .86 + w, b)); diffuseColor.rgb = mix(diffuseColor.rgb, gold, vMore.x); shine = 1. + .5 * vMore.x; }
          `)}float n = .5 + .25 * sin(p.x * 3.9 + 2.1 * sin(p.y * 2.3 + vHow.y)) + .25 * sin(p.z * 4.3 - p.y * 2.9 + vHow.y * 3.), f = fwidth(n) + .02, on = vHow.x < .01 ? 0. : smoothstep(1. - vHow.x * 1.05 - f, 1. - vHow.x * 1.05 + f, n); diffuseColor.rgb = mix(diffuseColor.rgb, ${T('mix(', '')}mix(vOne, vTwo, smoothstep(-.1, .1, sin(p.x * 5. + p.y * 6. + p.z * 4.)))${T(', vThree, smoothstep(.34, .50, sin(p.y * 5.3 - p.x * 4.1 + 1.3 * sin(p.z * 3.3))))', '')}, on);
          // a small round mouth
          float m = length(vec2(vRest.x, (vRest.y - .56) * (1.15 - .5 * vHow.w))) / .17, g = fwidth(m); ${T(`float wide = length(vec2(vRest.x / .25, (vRest.y - .68) / .27)), g2 = fwidth(wide), blush = length(vec2(abs(vRest.x) - .60, (vRest.y - .70) * 1.25)) / .15; m = mix(m, max(wide, 1. + (vRest.y - .67) / .05), step(.5, vMore.y)); g = mix(g, max(g2, fwidth(vRest.y) / .05), step(.5, vMore.y)); if (vRest.z < 0.) diffuseColor.rgb = mix(diffuseColor.rgb, pot(vec3(1., .60, .60)), .75 * smoothstep(1.15, .75, blush) * smoothstep(.4, .7, vMore.y));
          `)}if (vRest.z < 0.) diffuseColor.rgb = mix(diffuseColor.rgb, pot(vec3(.24, .11, .22)), smoothstep(1. + g, 1. - g, m));${T(`
          if (vRest.z < 0. && vMore.y > .5) diffuseColor.rgb = mix(diffuseColor.rgb, pot(vec3(.95, .50, .55)), smoothstep(1. + g, 1. - g, m) * smoothstep(1.05, .95, length(vec2(vRest.x / .15, (vRest.y - .44) / .10))));`)}
        }`).replace('#include <opaque_fragment>', `{ vec3 n = normalize(normal), h1 = normalize(normalize(vec3(-.42, .78, .46)) + normalize(vViewPosition)); float s = max(dot(n, h1), 0.); outgoingLight += shine * vec3(1., .99, .97) * (.45 * smoothstep(.95, .98, s) + .14 * pow(s, 8.)) + lit1; }\n#include <opaque_fragment>`);
      if (H.sunShader) H.sunShader(s);
    }; mat.customProgramCacheKey = () => T('monster-tiny', 'monster-small');
    const mesh = new THREE.InstancedMesh(geo, mat, many); mesh.frustumCulled = false; mesh.name = 'monster-small'; mesh.count = 0; mesh.visible = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); let clock = 0;
    return {
      mesh, set(i, s) { if (i >= 0 && i < many) all[i] = { ...(all[i] || { cover: 0, colors: ['#8a8698', '#8a8698'] }), ...s }; }, hide(i) { all[i] = null; }, get: i => all[i],
      // warm: drawn once too small to be seen, so that its shader is there
      update(dt, warm = false) {
        clock += dt; time.value = clock % 3600; let n = 0; all.forEach((s, i) => {
          if (!s || !(s.size > 0.001)) return; const k = clamp(1 - 0.4 * (s.squash || 0), 0.4, 1.7), f = 1 / sqrt(k); X.compose(v.set(s.x, s.y || 0, s.z), q.setFromAxisAngle(UP, s.yaw || 0), z.set(s.size * f, s.size * k, s.size * f)); if (tiny && (s.tilt || s.roll)) X.compose(v, q.multiply(lean.setFromEuler(E.set(s.tilt || 0, 0, s.roll || 0))), z); mesh.setMatrixAt(n, X); C.set(s.colors[0]).toArray(at.one.array, n * 3); C.set(s.colors[1] || s.colors[0]).toArray(at.two.array, n * 3);
          const b = (clock + i * 1.37) % 3.1; at.how.setXYZW(n, clamp(s.cover || 0, 0, 1), i * 2.3 + 0.7, b < 0.14 ? sin(b / 0.14 * PI) : 0, s.fright || 0); if (tiny) { C.set(s.colors[2] || s.colors[0]).toArray(at.three.array, n * 3); at.more.setXY(n, s.gold || 0, s.glad || 0); } n++;
        });
        if (warm && !n) { mesh.setMatrixAt(0, X.makeScale(0, 0, 0)); n = 1; } mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; for (const k in at) at[k].needsUpdate = true; }
      },
      get cost() { return { calls: mesh.visible ? 1 : 0, triangles: geo.index.count / 3 * mesh.count }; }, dispose() { if (mesh.parent) mesh.parent.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); },
    };
  }

  H.monsterBody = { create, small, prepare, SWELL };
})(window.Hall);
