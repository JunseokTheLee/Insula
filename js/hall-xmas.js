// Hall.xmas — Christmas in the garden (2026-12-25): a tree in the round place
// in the middle of the first zone, where the yellow flowers grow the rest of
// the year. Needs hall-core.js (Hall.christmas says whether it is Christmas).
// Low enough that the sea is seen past it from the way in (SIZE).
// Used by hall-garden-land.js, hall-world.js (a finger on the tree) and
// hall-garden-map.js.
//
//   Hall.xmas.stands(settings, zone) -> bool     is there a tree in this zone?
//   Hall.xmas.BLOCK, Hall.xmas.TALL              metres nobody walks into, from its middle; its height
//   Hall.xmas.STEPS                              [[radius, up to this height], …] roughly its outline, for a finger
//   Hall.xmas.build({ THREE, tools, shader, time, x, z }) -> { root, update(me), away() }
//        tools, shader: hall-garden-land.js's own ways of making things, which are freed with the room;
//        time: its { value }, which stands still for somebody who prefers less motion: then nothing twinkles
//        me: { x, z } where my doll is. The tree makes way where it comes between it and the camera, as what
//        grows here does (js/hall-plants.js); away(): it does so right now, and a finger goes through it
//
// Two draw calls: everything solid is one mesh of baked colours, the lights
// are one more. Its shadow lies in the garden's own. The same for everybody:
// all chance in it comes from one seed.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, rng } = H.util;
  // It is drawn 4.35 high and put up at SIZE of that, with all that hangs on it and lies round it: every number from
  // reach down to the lights is as drawn, those said to others and those about the camera are metres in the garden.
  const SIZE = 0.5, DRAWN = 4.35, BLOCK = 1.5 * SIZE, TALL = DRAWN * SIZE;
  const STEPS = Object.freeze([[1.05, 1.1], [0.85, 2], [0.55, 3], [0.25, DRAWN]].map(s => Object.freeze(s.map(v => v * SIZE))));
  H.xmas = Object.freeze({ BLOCK, TALL, STEPS, stands: (settings, zone) => zone === 1 && !!H.christmas && H.christmas(settings), build });

  // The outline: how far the tips of the boughs reach at height y. No head of a doll beside it (1.09 m from the middle,
  // 0.41 wide) ever touches one.
  const FOOT = 0.72, TOP = 3.72, reach = y => lerp(1.32, 0.2, Math.pow((y - FOOT) / (TOP - FOOT), 0.92));
  const FIR = [0x3f9a5c, 0x37905a, 0x4aa562, 0x449c55], SNOW = 0xf4f6f2;
  const BALLS = [0xf0564a, 0xffc23d, 0xfff2d8, 0xf0564a, 0xffc23d, 0xff8fae], LIGHTS = [0xffcf4d, 0xffe9a8, 0xff8a6b, 0xffcf4d, 0xffa3c4, 0x9fe3f5];
  const PAPER = [[0xf0665a, 0xfff2d8], [0xfff2d8, 0xe4574c], [0x6dbf8b, 0xffd35c], [0xffd35c, 0xf0665a], [0xc8b2ee, 0xfff6e4], [0x86c9ea, 0xfff6e4], [0xf0665a, 0xffd35c]];

  function build({ THREE, tools: T, shader, time, x, z }) {
    const root = new THREE.Group(), r = rng(1225), both = T.pair(), { lit } = both, C = new THREE.Color(), A = new THREE.Color(), B = new THREE.Color();
    root.position.set(x, 0, z); root.scale.setScalar(SIZE);
    const pick = l => l[Math.floor(r() * l.length)], out = (t, d) => ({ x: Math.sin(t) * d, z: Math.cos(t) * d });
    // Something made on its own, looking toward +z, put up at height y looking outward at angle t and leaning back by `back`.
    function hang(s, t, y, d, back = 0) {
      const g = s.geometry(), col = g.attributes.color, q = out(t, d); let i = 0; if (back) g.rotateX(-back);
      lit.add(g, null, q.x, y, q.z, { ry: t, paint: () => C.fromBufferAttribute(col, i++) });
    }

    // ---- snow round its foot, the tub, the trunk ----
    lit.lathe([[1.4, 0], [1.3, 0.035], [0.9, 0.06], [0, 0.07]], SNOW, 0, 0, 0, { seg: 26 });
    lit.lathe([[0.36, 0.05], [0.44, 0.44], [0.49, 0.46], [0.49, 0.54], [0.4, 0.54], [0, 0.5]], 0xf0665a, 0, 0, 0, { seg: 16 });
    lit.cyl(0, 0.3, 0, 0.455, 0.43, 0.09, 0xfff2d8, { seg: 16, open: true });
    lit.cyl(0, 0.75, 0, 0.13, 0.17, 0.6, 0x9a6a42, { seg: 8, open: true });
    lit.cyl(0, 2.15, 0, 0.06, 0.74, 2.9, 0x2c7549, { seg: 12, open: true });                 // the dark within

    // ---- boughs: plump, their tips drooping, some with snow on them ----
    const bough = new THREE.SphereGeometry(1, 7, 5), cap = new THREE.SphereGeometry(1, 7, 4);
    for (const [g, droop] of [[bough, 0.42], [cap, 0.3]]) {
      const v = g.attributes.position; for (let i = 0; i < v.count; i++) { const a = v.getZ(i); v.setXYZ(i, v.getX(i) * (1 - 0.42 * Math.max(0, a)), v.getY(i) - droop * Math.max(0, a) ** 2, a); }
      g.computeVertexNormals();
    }
    const ROWS = [14, 13, 12, 10, 9, 7, 6, 4], tips = [];
    ROWS.forEach((n, row) => {
      const y = lerp(FOOT + 0.1, TOP - 0.1, row / (ROWS.length - 1)), far = reach(y), long = lerp(0.46, 0.24, row / 7), wide = lerp(0.36, 0.19, row / 7), thick = lerp(0.24, 0.17, row / 7);
      for (let i = 0; i < n; i++) {
        const t = (i + (row % 2) * 0.5 + (r() - 0.5) * 0.22) * TAU / n, k = 0.94 + r() * 0.1, h = y + (r() - 0.5) * 0.09, q = out(t, (far - long * 0.86) * k), c = pick(FIR), tilt = 0.3 + r() * 0.12;
        A.set(c).multiplyScalar(0.62); B.set(c).lerp(C.set(0xb4dd7c), 0.34);
        const g = bough.clone(); g.scale(wide, thick, long); g.rotateX(tilt);
        const from = A.clone(), to = B.clone(); lit.add(g, null, q.x, h, q.z, { ry: t, paint: (u, v, w) => C.copy(from).lerp(to, Math.min(1, Math.max(0, w / long * 0.62 + 0.38 + v * 0.5))) });
        tips.push({ t, y: h, far: far * k });
        if (r() < 0.56) { const s = cap.clone(); s.scale(wide * 0.74, thick * 0.4, long * 0.6); s.translate(0, thick * 0.66, long * 0.3); s.rotateX(tilt); lit.add(s, SNOW, q.x, h, q.z, { ry: t }); }
      }
    });
    lit.cone(0, TOP + 0.1, 0, 0.17, 0.42, 0x4aa562, { seg: 7 });

    // ---- what hangs on it: along its outline, each in a place of its own ----
    const hung = [];
    function place(y0, y1, room) {
      for (let i = 0; i < 90; i++) { const y = lerp(y0, y1, r()), t = r() * TAU, d = reach(y); if (hung.every(q => Math.hypot(q.y - y, Math.sin((q.t - t) / 2) * 2 * d) > room + q.room)) { hung.push({ y, t, room }); return { y, t, d }; } }
      return null;
    }
    function biscuit(dress) {
      const s = H.sculpt(THREE), D = 0xc98048, L = 0xfff8ea, bead = (u, y, d, a, b, c, color, rz = 0) => s.add(T.BEAD, color, u, y, d, { rz, scale: [a, b, c] }), dot = new THREE.OctahedronGeometry(1, 0), drop = (u, y, a, color) => s.add(dot, color, u, y, 0.045, { scale: [a, a, 0.022] });
      bead(0, 0.12, 0, 0.115, 0.105, 0.05, D); bead(0, -0.045, 0, 0.1, 0.12, 0.05, D);
      for (const k of [-1, 1]) { bead(k * 0.115, 0, 0, 0.085, 0.045, 0.042, D, k * 0.35); bead(k * 0.06, -0.165, 0, 0.048, 0.085, 0.042, D, k * 0.2); drop(k * 0.042, 0.13, 0.017, 0x5a3f30); drop(k * 0.15, 0.015, 0.018, L); drop(k * 0.075, -0.205, 0.018, L); }
      drop(0, -0.02, 0.02, dress); drop(0, -0.085, 0.02, dress); s.box(0, 0.045, 0.02, 0.15, 0.032, 0.075, dress); return s;
    }
    function bow(color, k = 1) {
      const s = H.sculpt(THREE), dark = C.set(color).multiplyScalar(0.8).getHex();
      for (const e of [-1, 1]) { s.add(T.BEAD, color, e * 0.1 * k, 0.012 * k, 0, { rz: e * 0.35, scale: [0.105 * k, 0.07 * k, 0.045 * k] }); s.box(e * 0.055 * k, -0.105 * k, 0, 0.05 * k, 0.16 * k, 0.018, dark, { rz: e * 0.32 }); }
      s.add(T.BEAD, dark, 0, 0, 0.012 * k, { scale: Array(3).fill(0.038 * k) }); return s;
    }
    const lean = 0.3;
    for (let i = 0; i < 6; i++) { const q = place(0.95, 2.7, 0.24); if (q) hang(biscuit(i % 2 ? 0xffd35c : 0xf0564a), q.t, q.y, q.d + 0.02, lean); }
    for (let i = 0; i < 7; i++) { const q = place(0.95, 3.2, 0.2); if (q) hang(bow(i % 3 ? 0xf0564a : 0xffc23d, 1.12), q.t, q.y, q.d + 0.01, lean); }
    for (let i = 0; i < 36; i++) {
      const q = place(0.85, 3.45, 0.1); if (!q) continue; const a = lerp(0.092, 0.06, (q.y - 0.85) / 2.6), at = out(q.t, q.d - 0.02), c = BALLS[i % BALLS.length];
      lit.add(T.BEAD, null, at.x, q.y - 0.05, at.z, { scale: [a, a, a], paint: (u, v, w) => C.set(c).lerp(A.set(0xffffff), Math.max(0, v * 0.55 + 0.1) ** 2 * 0.9) });
    }

    // ---- the star ----
    {
      const pos = [], index = [], n = 10; for (const d of [1, -1]) { const b = pos.length / 3; pos.push(0, 0, d * 0.1); for (let i = 0; i < n; i++) { const t = i * TAU / n, q = i % 2 ? 0.125 : 0.275; pos.push(Math.sin(t) * q, Math.cos(t) * q, 0); } for (let i = 0; i < n; i++) index.push(b, ...(d > 0 ? [b + 1 + (i + 1) % n, b + 1 + i] : [b + 1 + i, b + 1 + (i + 1) % n])); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); const sharp = g.toNonIndexed(); sharp.computeVertexNormals();
      for (const ry of [0, Math.PI / 2]) lit.add(sharp, null, 0, DRAWN - 0.27, 0, { ry, paint: (u, v) => C.set(0xffc52e).lerp(A.set(0xfff0a8), Math.max(0, v * 1.6 + 0.35)) });
    }

    // ---- presents at its foot ----
    [[0.35, 0.36, 0.3], [0.98, 0.27, 0.42], [1.75, 0.4, 0.26], [2.6, 0.3, 0.32], [3.5, 0.34, 0.3], [4.35, 0.28, 0.4], [5.3, 0.38, 0.26]].forEach(([t, w, h], i) => {
      const s = H.sculpt(THREE), [paper, band] = PAPER[i]; s.box(0, h / 2, 0, w, h, w * 0.86, paper); s.box(0, h / 2 + 0.004, 0, w * 0.2, h + 0.012, w * 0.86 + 0.014, band); s.box(0, h / 2 + 0.003, 0, w + 0.014, h + 0.01, w * 0.18, band);
      for (const e of [-1, 1]) s.add(T.BEAD, band, e * w * 0.17, h + 0.045, 0, { rz: e * 0.5, scale: [w * 0.2, 0.05, w * 0.12] });
      const q = out(t, 1.12), g = s.geometry(), col = g.attributes.color; let k = 0; lit.add(g, null, q.x, 0.03, q.z, { ry: t + (r() - 0.5) * 0.9, paint: () => C.fromBufferAttribute(col, k++) });
    });

    // ---- drawn with a round gap wherever it hides my doll ----
    // — and not at all where it stands right between the two, or while the camera is among its boughs: what was left round
    // the gap would fill the screen of a telephone.
    const uMe = { value: new THREE.Vector3() }, uIn = { value: 0 };
    const GAP = `uniform vec3 uMe; uniform float uIn;
      float open(vec3 at) {
        float deep = -at.z, gap = max(uIn, smoothstep(.75, .35, deep));
        if (uMe.z > .5) gap = max(gap, max((1. - smoothstep(.85, 1.5, length((at.xy / deep * uMe.z - uMe.xy) * vec2(1., .82)))) * smoothstep(.3, .9, uMe.z - deep), 1. - smoothstep(.36, .6, deep / min(uMe.z, 9.))));
        return gap;
      }`;
    const body = both.mesh();
    body.material = shader('xmas tree', {
      uniforms: { uMe, uIn }, vertexColors: true,
      vertexShader: 'varying vec3 tint, at; void main() { tint = color; vec4 e = modelViewMatrix * vec4(position, 1.); at = e.xyz; gl_Position = projectionMatrix * e; }',
      fragmentShader: `varying vec3 tint, at; ${GAP}
        float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
        float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }
        void main() { if (dots(gl_FragCoord.xy) > 1. - open(at)) discard; gl_FragColor = vec4(tint, 1.);
          #include <colorspace_fragment>
        }`,
    });
    root.add(body);

    // ---- the lights: a string of them going round and up, each with a rhythm of its own ----
    // In the matrix of each: where it is; [0].x its size (in metres), [1].x where in its rhythm it begins, [2].x how fast it goes.
    const N = 84, glow = new THREE.InstancedMesh(T.quad, shader('xmas light', {
      uniforms: { time, uMe, uIn }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 v; varying float k; varying vec3 tint, at; uniform float time;
        void main() {
          float beat = .5 + .5 * sin(time * instanceMatrix[2].x + instanceMatrix[1].x); k = .3 + .7 * beat * beat; tint = instanceColor; v = uv * 2. - 1.;
          vec4 e = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); e.xy += position.xy * instanceMatrix[0].x * (.82 + .3 * k); e.z += ${(0.07 * SIZE).toFixed(3)}; at = e.xyz; gl_Position = projectionMatrix * e;
        }`,
      fragmentShader: `varying vec2 v; varying float k; varying vec3 tint, at; ${GAP}
        void main() {
          float d = length(v); if (d >= 1.) discard; float core = smoothstep(.38, .16, d), halo = pow(1. - d, 1.7);
          gl_FragColor = vec4(mix(tint, vec3(1., .985, .9), core * (.2 + .5 * k)), max(core, halo * (.4 + .6 * k)) * (1. - open(at)));
          #include <colorspace_fragment>
        }`,
    }), N), M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const top = i === N - 1, k = i / (N - 2), y = top ? DRAWN - 0.27 : lerp(0.86, 3.6, k ** 0.86), t = k * TAU * 6.3 + r() * 0.1, d = top ? 0 : reach(y) + 0.03, q = out(t, d), size = top ? 1.25 : 0.25 + r() * 0.07;
      M.set(size * SIZE, r() * TAU, top ? 0.9 : 0.9 + r() * 1.7, q.x, 0, 0, 0, y + (top ? 0 : (r() - 0.5) * 0.08), 0, 0, 0, q.z, 0, 0, 0, 1); glow.setMatrixAt(i, M); glow.setColorAt(i, C.set(top ? 0xffdd70 : LIGHTS[i % LIGHTS.length]));
    }
    T.own(glow); glow.renderOrder = 3; glow.frustumCulled = false; root.add(glow);

    // Asked just before drawing, when the camera has its place for this frame.
    let me = null; const chest = new THREE.Vector3();
    body.onBeforeRender = (renderer, scene, camera) => {
      const e = camera.position, side = Math.max(0, Math.hypot(e.x - x, e.z - z) - reach(clamp(e.y / SIZE, FOOT, TOP)) * SIZE); uIn.value = 1 - smooth((Math.hypot(side, Math.max(0, e.y - TALL)) - 0.45) / 0.6);
      if (me) {
        const u = me.x - e.x, w = me.z - e.z, s = clamp(((x - e.x) * u + (z - e.z) * w) / (u * u + w * w || 1), 0, 1);
        // (a doll beside it is 1.09 from the middle; and from high above one looks over it)
        uIn.value = Math.max(uIn.value, (1 - smooth((Math.hypot(e.x + u * s - x, e.z + w * s - z) - 0.95 * SIZE) / (0.75 * SIZE))) * (1 - smooth((e.y + (0.72 - e.y) * s - TALL) / 0.3)));
        chest.set(me.x, 0.72, me.z).applyMatrix4(camera.matrixWorldInverse); uMe.value.set(chest.x, chest.y, -chest.z);
      } else uMe.value.set(0, 0, 0);
    };
    return { root, update(at) { me = at || null; }, away: () => uIn.value > 0.5 };
  }
})(window.Hall);
