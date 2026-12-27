// Hall.clouds — the garden's clouds that never keep their shape (2026-12-25):
// the wind carries them along, they billow from one shape into another, and now
// and then one before the visitor's eyes is an animal for a while. Needs
// hall-core.js. Used by js/hall-garden-land.js only.
//
// Hall.clouds.create({ THREE, brush, time, reduced, shader, own, mood }) -> clouds
//      brush: the garden's tile of brushwork (b: soft noise, g: grains) · time: its uniform
//      shader(kind, options), own(thing): the garden's ways of making a material and freeing things
//      thin: a uniform, 0 … 1: so much of them has gone, for a phone that cannot keep up (js/hall-pace.js); at 1 none is drawn
//      mood: { mood, orb }, the uniforms of the changing sky (js/hall-sky-paint.js), shared with the sky; without it they stay as by day
//   clouds.group              to be drawn after the sky, which lies behind everything
//   clouds.spots              Vector4 each: direction, height, half width, half height, in degrees.
//                             The painted clouds give way there (the sky's shader)
//   clouds.update(dt, camera) · clouds.turn(name)     an animal right now, for tests
//   clouds.settle()           whichever is changing its shape has done so
//   clouds.now() -> [[…numbers]]       those before the camera just now, once they are settled; clouds.be(them): these and no others (js/hall-backdrop.js)
// Hall.clouds.ANIMALS
//
// HOW. A cloud is PUFFS round balls, and so is an animal: from one shape to the
// next every ball travels to its new place. The shader lays them into one
// another, roughens the edge like a brush would and gives them the painting's
// four tones, light from the upper right. One draw call for each cloud in
// sight, of which there are one or two. Every visitor sees shapes of their own.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, turnTo } = H.util, PUFFS = 22, COUNT = 9, DEG = Math.PI / 180;
  const WIND = 0.42;                         // degrees a second
  const CHANGE = 3.6;                        // seconds from one shape to the next
  const STAY = 12;                           // seconds an animal can be seen
  const FIRST = [60, 90], AGAIN = [90, 180]; // seconds until the first animal, and between two: rare enough to be a find (the site
                                             // owner's wish: one to two minutes). A little more when no cloud is before the visitor's eyes
  const DRIFT = [14, 30];                    // seconds a plain shape lasts

  // x to the right, y up, r. face: [x, y, r] of the eyes, the cheeks and the nose, or beak; r 0: there is none.
  const pair = l => l.flatMap(([x, y, r]) => [[-x, y, r], [x, y, r]]), O = [0, 0, 0];
  const ANIMALS = {
    rabbit: { k: 0.66, y: 0.1, balls: [[0, 0.02, 0.45], ...pair([[0.18, -0.08, 0.36], [0.27, -0.66, 0.3], [0.3, -0.88, 0.16]]), [-0.2, 0.48, 0.16], [-0.24, 0.68, 0.165], [-0.27, 0.88, 0.15], [-0.28, 1.04, 0.115], [0.2, 0.48, 0.16], [0.26, 0.68, 0.16], [0.38, 0.82, 0.15], [0.54, 0.82, 0.125], [0, -0.55, 0.42], [0.62, -0.7, 0.17]], face: [[-0.17, 0.03, 0.052], [0.17, 0.03, 0.052], [-0.32, -0.1, 0.085], [0.32, -0.1, 0.085], [0, -0.06, 0.04]] },
    cat: { k: 0.72, y: -0.08, balls: [[0, 0.1, 0.47], ...pair([[0.2, 0.04, 0.39], [0.31, 0.43, 0.17], [0.37, 0.56, 0.115], [0.405, 0.67, 0.065], [0.22, -0.66, 0.3], [0.26, -0.88, 0.15]]), [0, -0.52, 0.4], [0.52, -0.76, 0.14], [0.69, -0.66, 0.135], [0.79, -0.49, 0.125], [0.8, -0.3, 0.125], [0.72, -0.15, 0.13]], face: [[-0.18, 0.1, 0.052], [0.18, 0.1, 0.052], [-0.33, -0.03, 0.085], [0.33, -0.03, 0.085], [0, 0.01, 0.038]] },
    bear: { k: 0.72, y: -0.1, balls: [[0, 0.1, 0.48], ...pair([[0.18, 0.04, 0.4], [0.43, 0.5, 0.185], [0.27, -0.6, 0.36], [0.5, -0.38, 0.17], [0.32, -0.9, 0.19]]), [0, -0.55, 0.48], [0, -0.04, 0.3]], face: [[-0.19, 0.13, 0.052], [0.19, 0.13, 0.052], [-0.34, 0.0, 0.085], [0.34, 0.0, 0.085], [0, 0.02, 0.06]] },
    puppy: { k: 0.72, y: -0.12, balls: [[0, 0.1, 0.46], ...pair([[0.16, 0.02, 0.38], [0.47, 0.32, 0.17], [0.58, 0.14, 0.17], [0.61, -0.05, 0.155], [0.24, -0.66, 0.3], [0.28, -0.88, 0.16]]), [0, -0.52, 0.4], [0.55, -0.62, 0.12], [0.68, -0.5, 0.1], [0.74, -0.37, 0.075]], face: [[-0.17, 0.12, 0.052], [0.17, 0.12, 0.052], [-0.31, -0.03, 0.085], [0.31, -0.03, 0.085], [0, 0.0, 0.06]] },
    whale: { k: 0.94, y: 0.08, balls: [[-0.36, -0.05, 0.48], [-0.02, -0.08, 0.46], [0.28, -0.1, 0.35], [0.52, -0.05, 0.24], [0.7, 0.07, 0.165], [0.83, 0.22, 0.13], [0.99, 0.4, 0.13], [0.72, 0.41, 0.12], [1.1, 0.46, 0.085], [0.6, 0.47, 0.08], [-0.5, -0.22, 0.36], [-0.14, -0.28, 0.33], [0.02, -0.56, 0.14], [0.13, -0.65, 0.1], [-0.34, 0.53, 0.07], [-0.36, 0.65, 0.075], [-0.52, 0.76, 0.1], [-0.2, 0.77, 0.1], [-0.65, 0.67, 0.07], [-0.07, 0.68, 0.07]], face: [[-0.54, 0.02, 0.048], O, [-0.44, -0.12, 0.075], O, O] },
    elephant: { k: 0.86, y: -0.12, balls: [[0.32, -0.1, 0.45], [0.1, -0.12, 0.4], [0.52, -0.2, 0.36], [-0.36, 0.16, 0.37], [-0.08, 0.3, 0.27], [-0.02, 0.1, 0.27], [-0.65, 0.02, 0.165], [-0.77, -0.15, 0.135], [-0.83, -0.33, 0.12], [-0.92, -0.48, 0.105], [-1.05, -0.5, 0.09], [0.04, -0.6, 0.175], [0.04, -0.78, 0.175], [0.58, -0.6, 0.175], [0.58, -0.78, 0.175], [0.9, 0.02, 0.07], [0.99, -0.1, 0.065], [1.04, -0.22, 0.08]], face: [[-0.48, 0.22, 0.045], O, [-0.4, 0.07, 0.07], O, O] },
    duck: { k: 0.84, y: 0.04, balls: [[-0.42, 0.4, 0.32], [-0.78, 0.33, 0.1], [-0.9, 0.31, 0.075], [-0.36, 0.1, 0.28], [-0.26, -0.24, 0.42], [0.02, -0.28, 0.45], [0.3, -0.24, 0.38], [0.54, -0.07, 0.25], [0.7, 0.1, 0.165], [0.81, 0.23, 0.1], [0.12, -0.1, 0.33], [-0.05, -0.5, 0.26], [0.25, -0.48, 0.24], [-0.3, -0.45, 0.25]], face: [[-0.52, 0.47, 0.046], O, [-0.41, 0.31, 0.07], O, [-0.86, 0.32, 0.1]] },
  };
  const NAMES = Object.keys(ANIMALS);
  H.clouds = { create, ANIMALS: NAMES };

  const any = ([a, b]) => a + Math.random() * (b - a);
  // Heaped up higher in one place than in another, flat below.
  // n: which one; the same number, the same cloud.
  function plain(n = Math.floor(Math.random() * 1e9)) {
    const r = H.util.rng(n), peak = (r() - 0.5) * 0.9, second = -Math.sign(peak || 1) * (0.35 + r() * 0.3), tall = 0.42 + r() * 0.24, balls = [];
    const top = x => tall * Math.exp(-(((x - peak) / 0.36) ** 2)) + tall * 0.55 * Math.exp(-(((x - second) / 0.3) ** 2));
    for (let i = 0; i < 9; i++) { const x = -0.94 + i * 0.235 + (r() - 0.5) * 0.08; balls.push([x, -0.2 + r() * 0.06, lerp(0.13, 0.25, smooth(1 - Math.abs(x)) ) + r() * 0.04]); }
    for (let i = 0; i < 8; i++) { const x = -0.7 + i * 0.2 + (r() - 0.5) * 0.1, h = top(x); balls.push([x, -0.12 + h * 0.62, 0.13 + h * 0.26 + r() * 0.04]); }
    for (let i = 0; i < 5; i++) { const x = peak + (i - 2) * 0.13; balls.push([x, -0.06 + top(x) * (0.82 + r() * 0.2), 0.12 + r() * 0.07]); }
    return { balls, half: [1.05, 0.62], n };
  }
  function animal(name, flip = Math.random() < 0.5 ? -1 : 1) {
    const a = ANIMALS[name], fit = ([x, y, r]) => [x * a.k * flip, (y - a.y) * a.k, r * a.k], balls = a.balls.map(fit), big = [...balls].sort((p, q) => q[2] - p[2]);
    for (let i = 0; balls.length < PUFFS; i++) balls.push([...big[i % 4]]);       // whoever has no place of their own is inside a large one
    return { balls, face: a.face.map(fit), n: (NAMES.indexOf(name) + 1) * -flip, half: [Math.max(...balls.map(b => Math.abs(b[0]) + b[2])), Math.max(...balls.map(b => Math.abs(b[1]) + b[2]))] };
  }
  // Which ball goes where: the large places choose first, whoever is nearest.
  function matched(from, to) {
    const free = new Set(from.map((_, i) => i)), out = [];
    for (const b of [...to].sort((p, q) => q[2] - p[2])) { let best = -1, least = Infinity; for (const i of free) { const d = Math.hypot(from[i][0] - b[0], from[i][1] - b[1]) + Math.abs(from[i][2] - b[2]); if (d < least) { least = d; best = i; } } free.delete(best); out[best] = b; }
    return out;
  }

  const VERTEX = `uniform vec2 at, size; varying vec2 p;
    void main() {
      p = position.xy; float a = radians(at.x), u = radians(at.y);
      vec3 out0 = vec3(sin(a) * cos(u), sin(u), -cos(a) * cos(u)), right = vec3(cos(a), 0., sin(a)), upward = vec3(-sin(a) * sin(u), cos(u), cos(a) * sin(u));
      vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * (out0 + (right * p.x + upward * p.y) * size.x) * 100., 1.); gl_Position = vec4(q.xy, q.w * .9999, q.w);
    }`;
  const FRAGMENT = `${H.skyPaint ? H.skyPaint.GLSL : ''}
    uniform sampler2D brush; uniform vec3 puffs[${PUFFS}]; uniform vec3 face[5]; uniform float rough, shown, seed, time, thin; varying vec2 p;
    float mark(vec2 q, vec3 m) { return m.z > 0. ? smoothstep(1.12, .88, length((q - m.xy) / m.z)) : 0.; }
    void main() {
      vec2 w = p * .21 + seed; float t = time * .0035;
      vec2 wide = vec2(texture2D(brush, w + vec2(t, 0.)).b, texture2D(brush, w.yx + vec2(.37, -t)).b) - .5, fine = vec2(texture2D(brush, w * 3.1 + vec2(-t, t)).b, texture2D(brush, w.yx * 3.1 + vec2(t, .61)).b) - .5;
      vec2 q = p + (wide * .3 + fine * .11) * rough;
      float all = 0., near = 0.; vec3 n = vec3(0.);
      for (int i = 0; i < ${PUFFS}; i++) {
        vec3 b = puffs[i]; vec2 d = q - b.xy; float r = b.z, l = length(d), e = r - l; if (e < -.25) continue;
        float z = sqrt(max(e * (r + l), 0.)), k = exp(max(z, e) * 15.); near += exp(e * 42.); all += k; n += vec3(d, z) / r * k;
      }
      float out1 = log(near + 1e-6) / 42. - .006;                    // the balls run into one another where they meet
      float a = smoothstep(-.004, .02 + .03 * rough, out1); if (a < .004) discard;
      n = normalize(n / max(all, 1e-4) + vec3(0., 0., 1e-3));
      // Four tones with ragged borders, as in the painting: bright above, lilac below.
      float dabs = texture2D(brush, p * vec2(.42, .62) + seed).b - .5, light = dot(n, normalize(vec3(.32, .8, .42))) * .62 + .3 + p.y * .2 + dabs * .42 + fine.x * .22;
      vec3 col = mix(vec3(.63, .73, .95), vec3(.76, .80, .96), smoothstep(.10, .20, light)); col = mix(col, vec3(.90, .89, .955), smoothstep(.34, .42, light)); col = mix(col, vec3(.965, .945, .945), smoothstep(.54, .62, light)); col = mix(col, vec3(1., .985, .965), smoothstep(.78, .86, light));
      col *= 1. + (texture2D(brush, p * vec2(.9, 1.5) + seed).b - .5) * .07;
      ${H.skyPaint ? 'if (moody()) col = paintCloud(col, smoothstep(.08, .9, light)) * (1. + dabs * .12);' : ''}
      if (shown > 0.) {
        vec2 f = p + fine * .02;
        col = mix(col, vec3(1., .72, .72), .62 * shown * max(mark(f, face[2]), mark(f, face[3]))); col = mix(col, face[4].z > .07 ? vec3(1., .78, .47) : vec3(.55, .54, .72), .85 * shown * mark(f, face[4]));
        col = mix(col, vec3(.29, .29, .46), .9 * shown * max(mark(f, face[0]), mark(f, face[1])));
      }
      gl_FragColor = sRGBTransferEOTF(vec4(clamp(mix(col, vec3(.75, .9, .99), .06), 0., 1.), 1.)); gl_FragColor.a = a * (1. - thin);
      #include <colorspace_fragment>
    }`;

  function create({ THREE, brush, time, reduced, shader, own, mood, thin = { value: 0 } }) {
    if (!mood && H.skyPaint) mood = H.skyPaint.uniforms(THREE);
    const half = c => [0, 1].map(i => lerp(c.from.half[i], c.to.half[i], smooth(c.t)));
    const group = new THREE.Group(), square = own(new THREE.PlaneGeometry(2.7, 2.2)), list = [], spots = [], dir = new THREE.Vector3(), bag = []; let wait = any(FIRST), look = 0;
    for (let i = 0; i < COUNT; i++) {
      const s = plain(), c = { az: -168 + i * 360 / COUNT + (Math.random() - 0.5) * 12, up: 9.7 + Math.random() * 1.4, size: 7.6 + Math.random() * 1.6, from: s, to: s, t: 1, left: any(DRIFT) * Math.random(), beast: false, turn: Math.random() * TAU, spot: new THREE.Vector4() };
      const u = { brush: { value: brush }, puffs: { value: s.balls.map(b => new THREE.Vector3(...b)) }, face: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) }, rough: { value: 1 }, shown: { value: 0 }, seed: { value: Math.random() }, time, thin, ...mood, at: { value: new THREE.Vector2(c.az, c.up) }, size: { value: new THREE.Vector2(Math.tan(c.size * DEG), 0) } };
      c.u = u; c.mesh = new THREE.Mesh(square, shader('garden cloud', { uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false })); c.mesh.frustumCulled = false; c.mesh.renderOrder = 10; group.add(c.mesh); list.push(c); spots.push(c.spot); shape(c, 0);
    }
    function become(c, s, beast) { c.from = { balls: c.u.puffs.value.map(v => [v.x, v.y, v.z]), half: half(c) }; c.to = { ...s, balls: matched(c.from.balls, s.balls) }; c.was = c.beast; c.beast = beast; c.t = 0; if (beast) s.face.forEach((f, i) => c.u.face.value[i].set(...f)); c.left = beast ? STAY + CHANGE : CHANGE + any(DRIFT); }
    function shape(c, dt) {
      c.t = Math.min(1, c.t + dt / CHANGE); c.turn += dt; const still = c.beast ? 0.4 : 1;
      for (let i = 0; i < PUFFS; i++) {
        const a = c.from.balls[i], b = c.to.balls[i], k = c.t >= 1 ? 1 : smooth(clamp((c.t * 1.35 - (i * 7 % PUFFS) / PUFFS * 0.35), 0, 1));        // not all at once
        c.u.puffs.value[i].set(lerp(a[0], b[0], k) + Math.sin(c.turn * 0.5 + i * 2.1) * 0.022 * still, lerp(a[1], b[1], k) + Math.cos(c.turn * 0.42 + i * 1.7) * 0.016 * still, lerp(a[2], b[2], k) * (1 + Math.sin(c.turn * 0.6 + i) * 0.05 * still));
      }
      const e = smooth(c.t); c.u.rough.value = lerp(c.was ? 0.34 : 1, c.beast ? 0.34 : 1, e); c.u.shown.value = c.beast ? smooth((c.t - 0.7) / 0.3) : c.was ? smooth(1 - c.t / 0.25) : 0;
      const h = half(c); c.u.at.value.set(c.az, c.up); c.spot.set(c.az, c.up, c.size * h[0] * 1.18, c.size * h[1] * 1.2);
    }
    // The one that will be before the visitor's eyes for the while an animal lasts.
    function pick() {
      let best = null, least = Infinity;
      for (const c of list) { const off = turnTo(c.az * DEG, look) / DEG, d = Math.abs(off - WIND * (STAY / 2 + CHANGE)); if (d < least && Math.abs(off) < wide + 4 && Math.abs(off - WIND * (STAY + CHANGE)) < wide + 3) { least = d; best = c; } }
      return best;
    }
    let wide = 20, met = false;
    return {
      group, spots, list,
      settle() { for (const c of list) if (c.t < 1) { c.t = 1; shape(c, 0); } },
      // direction, height, size, how far it has wobbled, its brushwork, animal or not, which one of them
      now: () => list.filter(c => c.mesh.visible).map(c => [c.az, c.up, c.size, c.turn, c.u.seed.value, c.beast ? 1 : 0, c.to.n]),
      be(them) {
        list.forEach((c, i) => {
          const k = them[i]; c.off = !k; if (!k) { c.spot.set(0, -90, 1, 1); return; }
          c.az = k[0]; c.up = k[1]; c.size = k[2]; c.turn = k[3]; c.u.seed.value = k[4]; c.u.size.value.x = Math.tan(c.size * DEG); c.beast = !!k[5]; c.was = false;
          const s = c.beast ? animal(NAMES[Math.min(NAMES.length, Math.max(1, Math.abs(k[6]))) - 1], k[6] > 0 ? -1 : 1) : plain(k[6]); if (c.beast) s.face.forEach((f, j) => c.u.face.value[j].set(...f)); c.from = c.to = s; c.t = 1; shape(c, 0);
          c.left = 1e9;
        }); met = true; wait = 1e9;
      },
      turn(name, c = pick() || list[0]) { become(c, animal(name), true); wait = 1e9; return c.az; },
      update(dt, camera) {
        if (camera) { camera.getWorldDirection(dir); look = Math.atan2(dir.x, -dir.z); wide = Math.max(3, Math.atan(Math.tan(camera.fov * DEG / 2) * camera.aspect) / DEG - 7); }
        // Whoever comes out here has one of them before their eyes.
        if (camera && !met) { met = true; const by = look / DEG + 9 - list[0].az; for (const c of list) { c.az = turnTo((c.az + by) * DEG, 0) / DEG; shape(c, 0); } }
        for (const c of list) c.mesh.visible = !c.off && (!camera || Math.abs(turnTo(c.az * DEG, look)) / DEG < wide + 24);
        group.visible = thin.value < 1; if (reduced || !group.visible) return;
        for (const c of list) {
          if (c.off) continue; c.az -= WIND * dt; if (c.az < -180) c.az += 360; c.left -= dt;
          if (c.left <= 0) become(c, plain(), false);
          shape(c, dt);
        }
        if ((wait -= dt) <= 0) {
          const c = list.some(k => k.beast) ? null : pick(); if (!c) { wait = 1.5; return; }
          if (!bag.length) bag.push(...Object.keys(ANIMALS).sort(() => Math.random() - 0.5)); become(c, animal(bag.pop()), true); wait = STAY + CHANGE * 2 + any(AGAIN);
        }
      },
    };
  }
})(window.Hall);
