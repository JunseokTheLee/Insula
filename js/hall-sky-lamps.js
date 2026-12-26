// Hall.skyLamps — the light of the lamps when evening comes (2026-12-27): a warm
// glow round each of them and a soft pool of it on the ground below. The
// agreement is in js/hall-sky-plan.js. Needs hall-core.js; used by hall-world.js.
//
//   const lamps = Hall.skyLamps.create({ THREE, own, tools, reduced })      root.add(lamps.group)
//   lamps.set(list)             all the lamps there are now. The same array once more: nothing to do. Cheap enough for every frame while
//                               one of them is being moved about
//   lamps.update(dt, state)     state: Hall.sky.at(...) or null; only state.lamps is read
//   lamps.dispose()             lamps.count, lamps.drawn (for tests)
//
// A LAMP { x, y, z, r, color } where the light itself is, in the room; r: how far it reaches over the ground, in metres; color: any three.js
// knows, usually 0xffd27a. And, where it is wanted:
//   id      the same lamp keeps it while it is moved: its light goes along. Without one it is known by where it is. One that is not known, but has the
//           colour of one that is gone and stands where that was, is the same lamp still: taken up, or put down
//   halo    how far the glow in the air reaches (0.36 of r) · floor: how high the ground is there (0)
//   pool    false: no light on the ground · flick: how much it stirs, 0…1 (0.3; a fire 1)
//   late    (0…0.35) THIS IS A WINDOW, { x, y, z, r, color, late } as homes.lamps() has them: r is its glow then, even as far as half of it, there is no pool and
//           nothing stirs; and it is lit a little later than others: state.lamps × smoothstep(late, late + 0.35, state.lamps)
//
// HOW IT LOOKS RIGHT. The night is one colour laid over the picture (Hall.sky.TINT_AT); this comes right after it, and before the pictures on the easels,
// which are works of art: no lamp changes their colours. The pool does not lie on the ground like
// paint: it multiplies what is there, so that grass becomes green grass again and a path a path, as by day but warmer. The glow is added. Where the
// pools of many lie on one another each gives less, or ten lamps in one yard would burn a white hole into it. Both are held a little nearer to the eye
// than they are: the glow covers the lamp it comes from, the pool also what lies flat on the ground; whatever really stands before them hides them.
//
// COST. Two draw calls for all lamps together, eight corners a lamp, no picture, no light that three.js would have to reckon with; nothing at
// all is drawn while state.lamps is 0. By day everything is exactly as it was.
"use strict";
(function (H) {
  H.skyLamps = { create };
  const { clamp } = H.util, COME = 0.7, LEAST = 0.004, NEAR = 0.5;            // seconds a new lamp takes to light up; dimmer than this nobody sees; m: so near it is the same
  const KEPT = [['spot', 4], ['tone', 4], ['more', 4], ['share', 2]];
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HEAD = `attribute vec4 spot; attribute vec4 tone; attribute vec4 more; attribute vec2 share; uniform float level; uniform float time; varying vec2 v; varying vec3 light; varying float even;
    // (share.y: when a window is lit; -1: this is none)
    float lit() { return share.y < 0. ? level : level * smoothstep(share.y, share.y + .35, level); }
    float stir() { float t = time + tone.w * 40.; return 1. + more.y * (.055 * sin(t * 2.3) + .04 * sin(t * 5.1 + 1.7) + .03 * sin(t * 9.7 + .6)); }
    // Nearer to the eye by so much, and still in the same place of the picture.
    vec4 nearer(vec4 eye, float far, float by) { return projectionMatrix * vec4(eye.xyz * (1. - min(.45, by / max(far, .01))), 1.); }`;
  const POOL = HEAD + `
    void main() {
      v = position.xy; vec3 at = vec3(spot.x + v.x * spot.w, more.w, spot.z + v.y * spot.w); vec4 eye = modelViewMatrix * vec4(at, 1.); float on = level * more.z * share.x * stir(); even = 0.;
      light = pow(tone.rgb, vec3(2.4)) * on * .9; gl_Position = nearer(eye, length((modelViewMatrix * vec4(spot.x, more.w, spot.z, 1.)).xyz), .16);
      if (on <= 0.) gl_Position = vec4(2., 2., 2., 1.);
    }`;
  const GLOW = HEAD + `
    void main() {
      v = position.xy; vec4 eye = modelViewMatrix * vec4(spot.xyz, 1.); float far = length(eye.xyz), on = lit() * more.z * stir() * smoothstep(.5, 1.6, -eye.z);
      // (over a night that is blue: more red than one would think, or it turns white)
      even = share.y < 0. ? 0. : 1.; light = mix(pow(tone.rgb, vec3(1.7)), tone.rgb, even) * on; eye.xy += v * more.x; gl_Position = nearer(eye, far, more.x * .7 + .08);
      if (on <= 0.) gl_Position = vec4(2., 2., 2., 1.);
    }`;

  function create({ THREE, own = x => x, tools = {}, reduced = CALM }) {
    const group = new THREE.Group(), keep = tools.ownMat || ((kind, m) => own(m)), level = { value: 0 }, time = { value: 0 }; group.visible = false; group.matrixAutoUpdate = false;
    const paint = (kind, vertexShader, main, blend) => {
      const m = keep(kind, new THREE.ShaderMaterial({ vertexShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, ...blend, uniforms: { level, time },
        fragmentShader: `varying vec2 v; varying vec3 light; varying float even; void main() { float d = 1. - dot(v, v); if (d <= 0.) discard; ${main} }` })); m.uniforms.level = level; m.uniforms.time = time; return m;
    };
    // What comes out is in the screen's own numbers already, as the tint is.
    const pool = paint('lamp pools', POOL, 'gl_FragColor = vec4(light * d * d, 1.);', { blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }), glow = paint('lamp glow', GLOW, 'gl_FragColor = vec4(light * mix(.62 * pow(d, 7.) + .2 * d * d * d, .42 * smoothstep(0., .75, d), even), 1.);', { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    for (const m of [pool, glow]) { m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
    let geo = null, room = 0, lamps = [], last = null, warm = 3, coming = false, dead = false; const meshes = [], hue = new THREE.Color();
    function build(n) {
      if (geo) geo.dispose(); room = Math.max(16, Math.ceil(n * 1.4)); geo = new THREE.InstancedBufferGeometry(); geo.setIndex([0, 1, 2, 0, 2, 3]);
      geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); for (const [k, n] of KEPT) { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
      if (!meshes.length) [pool, glow].forEach((m, i) => { m.side = THREE.DoubleSide; const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ((H.sky && H.sky.TINT_AT) || 0) + 0.2 + i / 10; group.add(o); meshes.push(o); }); else for (const o of meshes) o.geometry = geo;
    }
    const nameOf = q => (q.id != null ? 'i' + q.id : `${q.x.toFixed(2)},${q.y.toFixed(2)},${q.z.toFixed(2)}`);
    function set(list) {
      if (dead || list === last) return; last = list; const first = !lamps.length, had = new Map(lamps.map(q => [q.name, q]));
      const now = (list || []).filter(q => q && Number.isFinite(q.x + q.y + q.z)).map(q => {
        const r = Math.max(0.05, q.r || 1), name = nameOf(q), color = q.color == null ? 0xffd27a : q.color, c = hue.set(color).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), window = q.late != null, was = had.get(name) || null; had.delete(name);
        return { name, x: q.x, y: q.y, z: q.z, r, c, color, late: window ? clamp(q.late, 0, 0.6) : -1, halo: q.halo != null ? q.halo : window ? r : r * 0.36, floor: q.floor || 0, pool: q.pool == null ? !window : !!q.pool, flick: q.flick == null ? (window ? 0 : 0.3) : clamp(q.flick, 0, 1), on: 0, part: 1, share: 1, seed: 0, was };
      });
      for (const q of now) {
        if (!q.was && !first) for (const o of had.values()) if (o.color === q.color && Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) < NEAR) { q.was = o; had.delete(o.name); break; }
        q.on = q.was ? q.was.on : first || reduced ? 1 : 0; q.part = q.was && !reduced ? q.was.part : -1; q.seed = q.was ? q.was.seed : Math.abs(Math.sin(q.x * 12.9898 + q.z * 78.233)); q.was = null;
      }
      // Pools that lie on the same ground share it.
      const lit = now.filter(q => q.pool); for (const q of lit) { let sum = 0; for (const o of lit) if (o !== q) { const d = Math.hypot(o.x - q.x, o.z - q.z) / (o.r + q.r); if (d < 1) sum += (1 - d) * (1 - d); } q.share = 1 / (1 + 0.8 * sum); if (q.part < 0) q.part = q.share; }
      // The others go out, not all at once.
      const going = level.value && !reduced ? [...had.values()] : []; for (const q of going) q.out = true;
      lamps = [...now, ...going]; if (!lamps.length) return; if (!geo || lamps.length > room) build(lamps.length); write();
    }
    function write() {
      const A = geo.attributes, s = A.spot.array, t = A.tone.array, m = A.more.array, p = A.share.array; coming = false;
      lamps.forEach((q, i) => {
        const k = i * 4; s.set([q.x, q.y, q.z, q.r], k);
        t.set([q.c.r, q.c.g, q.c.b, q.seed], k); m.set([q.halo, q.flick, q.on, q.floor + 0.03], k); p[i * 2] = q.pool ? q.part : 0; p[i * 2 + 1] = q.late; if (q.out || q.on < 1 || (q.pool && q.part !== q.share)) coming = true;
      });
      geo.instanceCount = lamps.length; for (const [k] of KEPT) A[k].needsUpdate = true;
    }
    function update(dt, state) {
      if (dead) return; const to = state && lamps.length ? clamp(state.lamps || 0, 0, 1) : 0; level.value = to > LEAST ? to : 0;
      // The first pictures of the room have it in them, too small to be seen: so it is compiled with the room, not when evening falls.
      if (warm && lamps.length) warm--; group.visible = lamps.length > 0 && (level.value > 0 || warm > 0); if (!level.value) return;
      if (!reduced) time.value = (time.value + Math.min(dt, 0.1)) % 6283; if (coming) { for (const q of lamps) { q.on = clamp(q.on + (q.out ? -dt : dt) / COME, 0, 1); q.part += clamp(q.share - q.part, -dt / COME, dt / COME); } lamps = lamps.filter(q => !q.out || q.on > 0); write(); }
    }
    return { group, set, update, get count() { return lamps.length; }, get drawn() { return group.visible && level.value > 0; }, dispose() { dead = true; group.removeFromParent(); if (geo) geo.dispose(); geo = null; lamps = []; } };
  }
})(window.Hall);
