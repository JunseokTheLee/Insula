// Hall.waterPaint — the paint on whoever was hit in the water fight (2026-12-31). The agreement: js/hall-water-plan.js, "F".
// Needs hall-core.js and hall-water-plan.js; put on a doll of js/hall-doll.js or a body of js/hall-folk-body.js.
//
// Hall.waterPaint.create({ THREE, doll, ready }) -> paint      ready(root) -> Promise: called once, while the doll has on what it is painted with: whoever
//                    asks lets the graphics card get its programs ready beside everything else (renderer.compile); after that it is drawn so for three pictures. Left out: at once, and they stand still for it
// Hall.waterPaint.prepare(THREE) -> Promise      the picture of the blots, a little at a time, before the first create
//   paint.splash({ colors, dx, dz, yaw, y })   a hit. colors: of the picture, the shot's own first; dx, dz: the way it was flying; yaw: the
//                    doll's just now (left out: as its root is turned); y: 0 … 1 about how high up (a little above or below,
//                    where there is still room, and not in the fold of the neck), or left out: anywhere
//   paint.wash()     it runs down and off within WASH seconds; paint.count is 0 at once. A hit meanwhile begins anew
//   paint.update(dt) every frame, after doll.update()
//   paint.count      hits that are to be seen · paint.dispose()      everything is as if it had never been there; before doll.dispose() or after it
//   A doll has one paint at a time: a second create() for it does away with the first, which does nothing any more then
// Hall.waterPaint.blots(THREE) -> texture        that picture itself, made at once if it is not there yet (js/hall-monster-body.js stamps with it)
// Hall.waterPaint.lively(colors) -> ['#rrggbb' × 3]   the three colours a hit is painted in: those of the picture, but never gloomy, never
//                    three times the same, and red ones never like blood. For the drops that fly about it as well
//
// HOW IT IS MADE. There is nothing on the doll: no mesh, no triangle, no draw call. Its materials are exchanged for twins that draw the
// paint on top of what they are, by where a point lies on the doll AT REST (the position before any bone has moved it), so it stays where it
// is however an arm swings, on wool, skin, clothes and hat alike, and its edge is sharp from close by. A stain is a place, the way out of the
// surface there, and one of four blots of a little picture of distances (blots()); how far one is from the edge gives the thick rim, the
// roundness and the gloss. Without a stain and without the flush the doll has its own materials again, and is what it always was, to the last bit.
// The materials of the hall are shared by many dolls: they themselves are never touched.
"use strict";
(function (H) {
  const PLAN = H.waterPlan || {}, HITS = PLAN.STAINS || 14, MAX = HITS * 2 + 2;      // every hit is one large stain and a smaller one round the other side; and room for the hit that is just giving way
  const HD = Object.fromEntries(Object.entries(H.RIG.head).map(([k, n]) => [k, n.toFixed(4)]));
  const FLUSH = 0.55, WASH = 2, TAU = Math.PI * 2, KINDS = 4;
  const { clamp, lerp, smooth } = H.util, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- the colours ----------
  function hsl(hex) {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    return [d ? ((hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360 : 40, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
  }
  function rgb([h, s, l]) { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
  const hexOf = c => '#' + rgb(c).map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  const warm = h => h < 52 || h > 335, bloody = c => (c[0] < 22 || c[0] > 338) && c[1] > 0.3;
  const apart = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot((p[0] - q[0]) * 0.8, p[1] - q[1], (p[2] - q[2]) * 0.6); };
  // As paint out of a pot: a dark red would be blood, a dark orange mud and a pale one a stain, so the warm ones are light and strong.
  const pot = ([h, s, l]) => s < 0.07 ? [h, s, clamp(l, 0.4, 0.93)] : [h, clamp(s * 1.12, warm(h) ? 0.84 : 0.5, 0.92), clamp(l, h < 12 || h > 338 ? 0.67 : warm(h) ? 0.62 : 0.47, warm(h) ? 0.72 : 0.81)];
  function lively(colors) {
    const list = (Array.isArray(colors) ? colors : []).filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).map(c => pot(hsl(c))), out = [list[0] || pot(hsl('#6aa9d8'))];
    if (bloody(out[0])) for (const c of list) if (c !== out[0] && c[0] >= 12 && c[0] < 42) { c[0] = 46; c[1] = 0.92; }          // (peach beside red would be skin)
    for (const c of list.slice(1)) if (out.length < 3 && out.every(o => apart(o, c) > 0.17)) out.push(c);
    // Not enough of them that can be told apart: its own neighbours, a lighter one first.
    const [h, s, l] = out[0]; for (const c of [[h + 26, Math.max(s, 0.65), l > 0.7 ? 0.58 : 0.78], [h - 34, Math.max(s, 0.65), l > 0.7 ? 0.66 : 0.7], [h + 160, 0.6, 0.72]]) if (out.length < 3 && out.every(o => apart(o, c) > 0.14)) out.push(c);
    while (out.length < 3) out.push([h + 60 * out.length, 0.7, 0.72]);
    const round1 = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180); if (bloody(out[0]) && !out.slice(1).some(c => c[1] > 0.35 && round1(c[0], out[0][0]) > 38)) { out[2] = out[1]; out[1] = [46, 0.92, 0.68]; }
    if (bloody(out[0])) for (const c of out.slice(1)) if ((c[0] % 360) >= 12 && (c[0] % 360) < 42) { c[0] = 322; c[1] = 0.8; }
    return out.map(hexOf);
  }

  // ---------- the blots ----------
  // Four of them in one picture, 2 × 2. Red: how far from the edge, inside less than half. Green: where the second colour runs through it.
  // Blue: how far from the edge of what is of the third colour, some of the fingers and drops. All in parts of the stain's size.
  const SIDE = 128; let picture = null, mixing = null;
  function blots(THREE) { mixing = mixing || mix1(THREE); while (!picture) mixing.next(); return picture; }
  // A little of it at a time, before it is needed: all at once it is a good part of a second on a phone.
  function prepare(THREE) { return new Promise(done => { const go = () => { if (picture) { done(); return; } mixing = mixing || mix1(THREE); mixing.next(); setTimeout(go, 12); }; go(); }); }
  function* mix1(THREE) {
    const N = SIDE, px = new Uint8Array(N * N * KINDS * 4), join = (a, b, k) => { const t = clamp(0.5 + (b - a) / (2 * k), 0, 1); return b + (a - b) * t - k * t * (1 - t); };
    for (let kind = 0; kind < KINDS; kind++) {
      const r = H.util.rng(77 + kind * 13), many = 6 + kind % 3, fingers = [], drops = [], lobes = [];
      for (let i = 0; i < 5; i++) { const a = (i + r() * 0.5) / 5 * TAU, d = 0.12 + r() * 0.1; lobes.push([Math.cos(a) * d, Math.sin(a) * d, 0.29 + r() * 0.1]); }
      for (let i = 0; i < many; i++) {
        const a = (i + 0.5 * r()) / many * TAU, far = 0.58 + (i % 2 ? 0 : 0.15) + r() * 0.08, tip = 0.07 + r() * 0.04, third = i % 3 === 1; fingers.push({ x: Math.cos(a), y: Math.sin(a), far, tip, third });
        if (r() < 0.75) { const b = a + (r() - 0.5) * 0.3, d = Math.min(0.93, far + tip + 0.07 + r() * 0.1); drops.push([Math.cos(b) * d, Math.sin(b) * d, 0.03 + r() * 0.036, third || r() < 0.2]); }
      }
      for (let i = 0; i < 4; i++) { const a = r() * TAU, d = 0.66 + r() * 0.24; drops.push([Math.cos(a) * d, Math.sin(a) * d, 0.018 + r() * 0.03, r() < 0.4]); }
      const p1 = r() * 9, p2 = r() * 9, p3 = r() * TAU;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (!i && j % 24 === 12) yield; const x = ((i + 0.5) / N * 2 - 1) * 1.02, y = ((j + 0.5) / N * 2 - 1) * 1.02; let d = 9, other = 9;
        for (const [lx, ly, lr] of lobes) d = join(d, Math.hypot(x - lx, y - ly) - lr, 0.05);
        for (const f of fingers) {
          // thick where it leaves the blot, thin, and round and full at its end
          const along = clamp(x * f.x + y * f.y, 0.2, f.far), t = (along - 0.2) / (f.far - 0.2), e = Math.hypot(x - f.x * along, y - f.y * along) - lerp(0.17, 0.045, Math.min(1, t * 1.4)), end = Math.hypot(x - f.x * f.far, y - f.y * f.far) - f.tip;
          d = join(d, join(e, end, 0.03), 0.045); if (f.third) other = Math.min(other, end - 0.05);
        }
        for (const [dx, dy, dr, third] of drops) { const e = Math.hypot(x - dx, y - dy) - dr; d = Math.min(d, e); if (third) other = Math.min(other, e - 0.03); }
        const gx = x * Math.cos(p3) - y * Math.sin(p3), gy = x * Math.sin(p3) + y * Math.cos(p3), flow = Math.sin(gx * 9 + p1 + 1.9 * Math.sin(gy * 4.6 + p2) + 0.8 * Math.sin(gx * 7 - gy * 8 + p1)) * 0.78 + 0.22 * Math.sin(gy * 13 + gx * 5 + p2);
        const at = ((j + (kind >> 1) * N) * N * 2 + i + (kind & 1) * N) * 4; px[at] = clamp(Math.round(127.5 + d * 255), 0, 255); px[at + 1] = clamp(Math.round(127.5 + flow * 120), 0, 255); px[at + 2] = clamp(Math.round(127.5 + other * 255), 0, 255); px[at + 3] = 255;
      }
    }
    picture = new THREE.DataTexture(px, N * 2, N * 2, THREE.RGBAFormat); picture.minFilter = picture.magFilter = THREE.LinearFilter; picture.generateMipmaps = false; picture.userData = { shared: true }; picture.needsUpdate = true;
  }

  // ---------- how it is drawn ----------
  // uStain: where it is, how large · uOut: the way out of the surface there; how it is turned, and in whole numbers which blot · uTint: its three colours,
  // each packed into one number, and how far it has run down (metres), or below 0 how much of it has gone.
  const HEAD = `
    varying vec3 vRest, vOut; uniform sampler2D uBlots; uniform vec4 uStain[${MAX}], uOut[${MAX}], uTint[${MAX}], uFlush; uniform int uMany; uniform float uOff; uniform vec3 uEyes;
    vec3 potOf(float c) { vec3 v = floor(mod(vec3(c / 65536., c / 256., c), 256.)) / 255.; return v * v * (v * .305 + .695); }
    float headOf(vec3 p) { return abs(length((p - vec3(0., ${HD.y}, 0.)) / vec3(${HD.rx}, ${HD.ry}, ${HD.rz})) - 1.); }
    float dropsOf(float a, float b, float k) { float t = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, t) - k * t * (1. - t); }`;
  const DRAW = `
      float painted = 0., gloss = 0., full = 0.;
      if (uMany > 0) {
        vec3 RX = dFdx(vRest), RY = dFdy(vRest), slope = vec3(0.); float grain = max(length(RX), length(RY)) * .75 + 1e-5, veil = 1., left = 1.; vec3 out1 = normalize(vOut), tint = vec3(0.), place = vRest; bool face = headOf(vRest) < .07 && (vRest.y > .70 || out1.y < -.05);
        // Being washed off: from the top down, in tongues, and what is left slides along.
        float round1 = atan(vRest.x, -vRest.z), gone = 0.;
        if (uOff > 0.) { float edge = mix(1.75, -.35, uOff) + .09 * abs(sin(round1 * 3. + .4)) + .035 * abs(sin(round1 * 7. + 1.7)); gone = smoothstep(edge - .03, edge + .03, vRest.y); place.y += uOff * (.16 + .05 * sin(round1 * 4.)); }
        // The newest first: under what is covered all over nothing need be looked at.
        for (int j = 0; j < ${MAX}; j++) {
          int i = uMany - 1 - j; if (i < 0 || left < .004) break;
          vec4 s = uStain[i], c = uTint[i]; vec3 d = place - s.xyz; float far = length(d), run = max(c.w, 0.); if (far > s.w + run || (face && s.y < .60)) continue;          // (what hits the body does not run up into the face)
          vec3 n = uOut[i].xyz, up = normalize(vec3(0., 1., 0.) - n * n.y), side = cross(up, n), flat1 = d - n * dot(d, n); float wide = length(flat1), deep = abs(dot(d, n)); flat1 *= length(vec2(wide, max(0., deep - .02))) / max(wide, 1e-4);          // (so far along the surface, whichever way it bends)
          vec2 p = vec2(dot(flat1, side), dot(flat1, up)); float turn = fract(uOut[i].w) * 6.2831853, kind = floor(uOut[i].w), cs = cos(turn), sn = sin(turn);
          vec2 q = clamp(mat2(cs, sn, -sn, cs) * p / s.w / 1.02, -.985, .985) * .5 + .5; q = (q + vec2(mod(kind, 2.), floor(kind / 2.))) * .5; vec3 b = textureLod(uBlots, q, 0.).rgb;
          float e = (b.r - .5) * s.w + max(0., length(p) - s.w); if (e > .03 && run <= 0.) continue;
          vec2 to = vec2(0.); bool ran = false;
          // what has run down: three threads, each with a drop at its end
          if (run > 0. && p.y < .07 - s.w * .12 && abs(p.x) < .07 + s.w * .42) for (int k = 0; k < 3; k++) {      // (nowhere else can one of them be seen)
            float f = float(k), dice = fract(turn * (1.7 + f * 2.3) + f * .37), x = s.w * (-.27 + .27 * f + .10 * (dice - .5)), len = run * (.45 + .55 * dice), low = -s.w * .30 - len, w = s.w * .042 + .0025;
            vec2 r = vec2(p.x - x - .004 * sin(p.y * 40. + f), p.y - clamp(p.y, low, -s.w * .12)); float drop = length(vec2(p.x - x, (p.y - low) * .82)) - w * 1.55;
            float thread = dropsOf(length(r) - w * .82, drop, .012); if (thread < e) { ran = true; to = normalize((drop < length(r) - w * .82 ? vec2(p.x - x, p.y - low) : r) + 1e-5); } e = dropsOf(e, thread, .014);
          }
          e += .12 * smoothstep(.0, -.4, dot(out1, n)) + .2 * max(smoothstep(.19, .27, deep), smoothstep(.04, .08, dot(d, n) - .35 * wide)) + max(-c.w, 0.) * s.w + gone * .3;
          // the eyes always look out of it
          vec2 eye = vec2(abs(vRest.x) - uEyes.x, vRest.y - uEyes.y); if (vRest.z < uEyes.z) e = max(e, (1.2 - length(eye / vec2(.026, .039))) * .03);
          float cover = smoothstep(grain, -grain, e), fat = s.w * .11, in1 = clamp(-e / fat, 0., 1.), rim = smoothstep(-.013 - grain, -.001, e);
          vec3 a = mix(potOf(c.x), potOf(c.y), smoothstep(.66, .71, b.g)); a = mix(a, potOf(c.z), smoothstep(.5 + .012, .5 - .012, b.b)); a *= 1. - .30 * rim;
          // it throws a little shade on what is under it
          float low1 = 1. - .30 * smoothstep(.016 + grain, 0., e) * (1. - cover); if (cover < .004) { veil *= low1; continue; }
          if (!ran) { to = vec2(textureLod(uBlots, q + vec2(.006, 0.), 0.).r - textureLod(uBlots, q - vec2(.006, 0.), 0.).r, textureLod(uBlots, q + vec2(0., .006), 0.).r - textureLod(uBlots, q - vec2(0., .006), 0.).r) * mat2(cs, sn, -sn, cs); to /= max(length(to), .012); }
          float here = left * cover; tint += a * veil * here; slope -= (side * to.x + up * to.y) * (1. - in1) * step(e, 0.) / fat * .034 * here; full += in1 * here; left *= 1. - cover; veil *= low1;
        }
        painted = 1. - left; outgoingLight *= veil; tint /= max(painted, 1e-3); slope /= max(painted, 1e-3); full /= max(painted, 1e-3);
        // How much light falls there, whatever the material makes of it; and never so little that it looks like dirt.
        const vec3 W = vec3(.30, .59, .11); float light = clamp(dot(shone, W) / max(dot(diffuseColor.rgb, W), .02), .82, 1.12);
        vec3 X = dFdx(vViewPosition), Y = dFdy(vViewPosition), R1 = cross(Y, normal), R2 = cross(normal, X); float det = dot(X, R1);
        vec3 bent = normalize(abs(det) * normal + sign(det) * (dot(slope, RX) * R1 + dot(slope, RY) * R2)), sees = normalize(vViewPosition), sky = normalize(vec3(-.42, .78, .46)), half1 = normalize(sky + sees);
        float relief = dot(bent, sky) - dot(normal, sky), wet = max(dot(bent, half1), 0.); gloss = .50 * smoothstep(.955, .985, wet) * smoothstep(.12, .5, full) + .16 * pow(wet, 14.) + .10 * pow(1. - max(dot(bent, sees), 0.), 3.);
        outgoingLight = mix(outgoingLight, tint * light * clamp(1. + .75 * relief, .62, 1.35) + gloss * vec3(1., .985, .95), painted);
        diffuseColor.a = max(diffuseColor.a, painted);
      }
      if (uFlush.a > 0.) outgoingLight = mix(outgoingLight, uFlush.rgb * (.42 + .72 * clamp(dot(outgoingLight, vec3(.30, .59, .11)), 0., 1.)), uFlush.a);
`;
  // A material of the doll as its twin that can be painted on: put is where its model lies on the doll at rest.
  function twin(mat, all, put) {
    const m = mat.clone(), before = mat.onBeforeCompile, key = mat.customProgramCacheKey;          // (its userData too: H.dispose throws it away, and its picture, just when it would have done so with its own)
    m.onBeforeCompile = function (s, renderer) {
      before.call(mat, s, renderer); Object.assign(s.uniforms, all, { uPut: { value: put } });
      s.vertexShader = 'uniform mat4 uPut; varying vec3 vRest, vOut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = (uPut * vec4(position, 1.)).xyz; vOut = mat3(uPut) * normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <opaque_fragment>', `${DRAW}\n#include <opaque_fragment>`);
      // The light as the material itself has made it, before anything is added to it.
      const at = s.fragmentShader.indexOf(DRAW); s.fragmentShader = `${s.fragmentShader.slice(0, at)}\n      vec3 shone = outgoingLight;\n${s.fragmentShader.slice(at)}`;
    };
    m.customProgramCacheKey = () => `${key.call(mat)}|water-paint`; return m;
  }

  // ==================== on one doll ====================
  const BAND = 24, ROWS = 36, LOW = 0, HIGH = 1.8;              // how far it reaches out, by the way round it and by height
  // (Straight from the water fight to the monster the paint of the one is still running off when the other begins: a twin of a twin is a shader with everything in it twice, and no doll to be seen.)
  const worn = new WeakMap();
  function create({ THREE, doll, ready = null }) {
    const before1 = worn.get(doll); if (before1) before1.dispose();
    const root = doll.root, RIG = H.RIG, list = [], twins = new Map();              // mesh → { of: its own material, mat: the twin }
    const many = () => Array.from({ length: MAX }, () => new THREE.Vector4()), all = {
      uBlots: { value: blots(THREE) }, uStain: { value: many() }, uOut: { value: many() }, uTint: { value: many() }, uFlush: { value: new THREE.Vector4() }, uMany: { value: 0 }, uOff: { value: 0 },
      uEyes: { value: new THREE.Vector3(RIG.eye.x, RIG.head.y + RIG.eye.y, -0.2) },
    };
    let gone = false, warm1 = ready ? 0 : 3, off = 0, flush = 0, jelly = 9, look = false, hull = null, points = null, known = '', head = 0; const v = new THREE.Vector3(), flushOf = new THREE.Color();
    const bodyOf = () => root.children.find(o => o.isSkinnedMesh), bones = (bodyOf() || {}).skeleton || null, rig = bones ? bones.bones[0].parent : null, neck = bones ? bones.bones[0].children.find(g => g.isGroup) || null : null;              // neck: what is worn there hangs in the first group of the body, the second is what it holds

    // ---- which parts there are ----
    // Its own body and clothes, and whatever sits on its head and round its neck; not its shadow, not what it carries.
    function parts() {
      const out = []; if (!bones) return out; const top = bones.bones[2];
      const ok = o => o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.geometry.attributes.normal;
      for (const o of root.children) if (o.isSkinnedMesh && o.skeleton === bones && ok(o)) out.push(o);
      for (const on of [top, bones.bones[0]]) for (const g of on.children) if (!g.isBone && (on === top || g === neck)) g.traverse(o => { if (ok(o) && !o.isSkinnedMesh) out.push(o); });
      return out;
    }
    function putOf(o) {
      const m = new THREE.Matrix4(); if (o.isSkinnedMesh) return m;
      let p = o; while (p && !p.isBone) { p.updateMatrix(); m.premultiply(p.matrix); p = p.parent; }
      return m.premultiply(new THREE.Matrix4().copy(bones.boneInverses[bones.bones.indexOf(p)]).invert());
    }
    // Its materials now: the twins, or its own again. It may have been dressed anew since.
    function wear(on) {
      const now = parts();
      for (const o of now) {
        let t = twins.get(o); const has = o.material; if (t && has !== t.mat && has !== t.of) { t.mat.dispose(); twins.delete(o); t = null; }
        if (!on) { if (t && has === t.mat) o.material = t.of; continue; }
        if (!t) { t = { of: has, mat: twin(has, all, putOf(o)) }; twins.set(o, t); } if (has !== t.mat) o.material = t.mat;
      }
      if (twins.size > now.length) for (const [o, t] of twins) if (!now.includes(o)) { forget(o, t); }
      const sign = now.map(o => o.geometry.id).join(); if (sign !== known) { known = sign; hull = null; }
      return now;
    }
    // Taken off meanwhile, with the twin on it: its own is thrown away here, as H.dispose would have done.
    function forget(o, t) { if (o.material === t.mat) { if (!t.of.userData.shared) t.of.dispose(); else o.material = t.of; } t.mat.dispose(); twins.delete(o); }

    // ---- where it hits ----
    function measure() {
      hull = new Float32Array(BAND * ROWS); head = 0; const list1 = [], n1 = new THREE.Vector3(), t1 = new THREE.Matrix3(), small = new Set();
      // Not the eyes and cheeks (small things on the head), nor the flower that it only holds now and then (it has no size).
      bones.bones.forEach((b, i) => { if (b.parent === bones.bones[2] || b.scale.x < 0.4) small.add(i); });
      for (const o of parts()) {
        const { position: p, normal: q, skinIndex: k } = o.geometry.attributes, m = putOf(o), step = p.count > 1500 ? 2 : 1; t1.setFromMatrix4(m);
        for (let i = 0; i < p.count; i += step) { if (k && small.has(k.getX(i))) continue; v.fromBufferAttribute(p, i).applyMatrix4(m); if (v.y > head) head = v.y; const r = Math.hypot(v.x, v.z), at = Math.floor(clamp((v.y - LOW) / (HIGH - LOW), 0, 0.999) * ROWS) * BAND + Math.floor(((Math.atan2(v.x, -v.z) / TAU + 1) % 1) * BAND) % BAND; if (r > hull[at]) hull[at] = r;
          if (i % (step * 2) || v.y < 0.12) continue; n1.fromBufferAttribute(q, i).applyMatrix3(t1).normalize(); if (n1.x * v.x + n1.z * v.z > -0.05 * r) list1.push(v.x, v.y, v.z, n1.x, n1.y, n1.z);
        }
      }
      // Only what is outermost there: the underside of the head lies hidden in the body.
      const shown = []; for (let i = 0; i < list1.length; i += 6) { const [x, y, z] = list1.slice(i, i + 3); if (Math.hypot(x, z) > out(Math.atan2(x, -z), y) - 0.06) shown.push(...list1.slice(i, i + 6)); } points = new Float32Array(shown);
      head = Math.min(head, 1.7);
    }
    function out(a, y) {
      const j = clamp((y - LOW) / (HIGH - LOW) * ROWS - 0.5, 0, ROWS - 1), i = Math.floor(((a / TAU + 2) % 1) * BAND) % BAND, at = k => { const row = clamp(k, 0, ROWS - 1) * BAND, r = hull[row + i]; return r || Math.max(hull[row + (i + 1) % BAND], hull[row + (i + BAND - 1) % BAND]); };
      const k = Math.floor(j), p = at(k), q = at(k + 1); return p && q ? lerp(p, q, j - k) : Math.max(p, q);
    }
    // A place on it: round it at that angle (0 the front, to its right), so high.
    function place(a, y) {
      const r = Math.max(0.05, out(a, y)); return { x: Math.sin(a) * r, y, z: -Math.cos(a) * r };
    }
    // That was about it: the very point of the surface next to it, and the way out of it there.
    function onto(p) {
      let best = -1, least = 1e9; for (let i = 0; i < points.length; i += 6) { const d = (points[i] - p.x) ** 2 + (points[i + 1] - p.y) ** 2 + (points[i + 2] - p.z) ** 2; if (d < least) { least = d; best = i; } }
      if (best < 0) return { ...p, nx: 0, ny: 0, nz: -1 }; const [x, y, z, nx, ny, nz] = points.subarray(best, best + 6), up = clamp(ny, -0.3, 0.9), flat = Math.hypot(nx, nz) < 0.3, hx = flat ? x : nx, hz = flat ? z || -1e-3 : nz, l = Math.sqrt(1 - up * up) / Math.hypot(hx, hz);
      return { x, y, z, nx: hx * l, ny: up, nz: hz * l };      // (never straight up or down, as on the brim of a hat or under the arm of glasses: it lies on the side of the doll there, and runs down it)
    }
    const near = p => list.reduce((d, s) => Math.min(d, Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) / (s.size + 0.08)), 9), pack = c => parseInt(c.slice(1), 16), dice = (lo, hi) => lo + Math.random() * (hi - lo);
    // Of two dozen places round there the one with the least paint yet.
    function choose(a, wide, height, tries = 24) {
      let best = null, most = -1; for (let i = 0; i < tries; i++) { const p = place(a + (Math.random() + Math.random() - 1) * wide, height()), d = near(p) + 0.06 * Math.random(); if (d > most) { most = d; best = p; } } return onto(best);
    }
    const anywhere = () => { const k = Math.random(); return k < 0.46 ? dice(0.70, 1.06) : k < 0.88 ? dice(0.34, 0.56) : head - dice(0.06, 0.16); };
    function add(p, size, colors, hit, late) { list.push({ ...p, size, colors: colors.map(pack), hit, t: -late, turn: Math.floor(Math.random() * KINDS) + dice(0.001, 0.999), run: dice(0.05, 0.13), off: 0 }); }
    let hits = 0;
    function splash({ colors, dx = 0, dz = 0, yaw, y } = {}) {
      if (gone || !bones) return; if (off) { off = 0; list.length = 0; }
      wear(true); if (!hull) measure();
      const a = Number.isFinite(yaw) ? yaw : root.rotation.y, x = -(Number(dx) || 0), z = -(Number(dz) || 0), from = Math.hypot(x, z) > 1e-6 ? Math.atan2(x * Math.cos(a) - z * Math.sin(a), -(x * Math.sin(a) + z * Math.cos(a))) : Math.random() * TAU;
      const c = lively(colors), told = Number.isFinite(y) ? () => { const h = clamp(lerp(0.22, head - 0.08, clamp(y, 0, 1)) + dice(-0.16, 0.16), 0.32, head - 0.06); return h > 0.56 && h < 0.72 ? h + (h < 0.63 ? -0.10 : 0.10) : h; } : anywhere,          // (not into the fold of the neck)
        id = ++hits;
      add(choose(from, 0.85, told), dice(0.36, 0.42), c, id, 0);
      // It bursts, and some of it flies round to the other side.
      add(choose(from + Math.PI, 1.5, anywhere), dice(0.30, 0.36), [c[1], c[0], c[2]], id, 0.06);
      for (const s of list) if (!s.off && s.hit <= hits - HITS) s.off = 0.001;
      while (list.length > MAX) list.shift();
      flushOf.set(c[0]); flush = 1; jelly = 0;
    }

    // ---- every picture ----
    function update(dt) {
      if (gone || !bones) return; dt = clamp(dt || 0, 0, 0.1);
      if (off) { off += dt / WASH; if (off >= 1) { off = 0; list.length = 0; } }
      for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; s.t += dt; if (s.off && (s.off += dt / 0.5) >= 1) list.splice(i, 1); }
      if (flush > 0) flush = Math.max(0, flush - dt / FLUSH);
      // Squashed flat and wide, and back past where it was, three times.
      if (jelly < 1.2) { jelly += dt; const k = jelly >= 1.2 ? 0 : Math.exp(-jelly * 4.6) * Math.cos(jelly * 21) * Math.min(1, jelly / 0.035) * (CALM ? 0.06 : 0.20); rig.scale.set(1 + k * 0.62, 1 - k, 1 + k * 0.62); }
      const busy = list.length > 0 || flush > 0 || warm1 > 0; if (busy || look) wear(busy); look = busy; if (warm1) warm1--;      // (the first pictures: so that nothing has to be made ready at the first hit)
      if (!busy) { all.uMany.value = 0; return; }
      const { uStain, uOut, uTint } = all; let n = 0;
      for (const s of list) {
        if (s.t < 0) continue; const born = Math.min(1, s.t / 0.16), grown = born < 1 ? 0.35 + 0.65 * born * (2 - born) + 0.12 * Math.sin(Math.PI * born) : 1;
        uStain.value[n].set(s.x, s.y, s.z, s.size * grown); uOut.value[n].set(s.nx, s.ny, s.nz, s.turn);
        uTint.value[n].set(...s.colors, s.off ? -s.off * 0.6 : s.run * smooth(clamp((s.t - 0.12) / 2.6, 0, 1)) + (off ? off * 0.10 : 0)); n++;
      }
      all.uMany.value = n; all.uOff.value = off; const f = flush > 0 ? smooth(flush) * (CALM ? 0.4 : 0.78) : 0; all.uFlush.value.set(flushOf.r, flushOf.g, flushOf.b, f);
    }
    function dispose() { if (gone) return; gone = true; for (const [o, t] of twins) { if (o.material === t.mat) o.material = t.of; t.mat.dispose(); } twins.clear(); list.length = 0; if (rig) rig.scale.set(1, 1, 1); }
    if (ready && bones) { wear(true); let made; try { made = ready(root); } finally { wear(false); } Promise.resolve(made).then(() => { warm1 = 3; }); }
    const paint = { splash, update, dispose, wash() { if (list.length && !off) off = 0.001; }, get count() { return off ? 0 : new Set(list.filter(s => !s.off).map(s => s.hit)).size; } }; worn.set(doll, paint); return paint;
  }
  H.waterPaint = { create, lively, prepare, blots };
})(window.Hall);
