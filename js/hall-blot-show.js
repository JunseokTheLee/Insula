// Hall.blotShow — what is SEEN of the tiny blots in the garden and in the ateliers' village (2027-01-02). The agreement is js/hall-blot-plan.js, "(A)": read that first. No rules in here.
// Needs hall-core.js, hall-blot-plan.js, hall-monster-body.js (small), hall-water-show.js (my pistol, squirts, stains: one of its own, "at home" out of doors), hall-water-paint.js.
//
// Hall.blotShow.create({ THREE, world, actors, settings, reduced }) -> show
//   show.enter() · show.leave()     out of doors, where there may be some; left: all of it is gone at once, my doll is as it was. To be called for another zone as well. Whoever comes back with the pistol still in the hand (arm) has it again
//   show.begin() -> Promise         the pistol, the paint and the fruits are made and the graphics card has their programs: nothing stops at the first shot. Asked twice, done once. arm(true) begins by itself
//   show.update(dt, game | null)    once a frame, after actors.update and after the one game.update of this frame (its events are played here once)
//   show.arm(on) · show.kick() · show.ring(id | null) · show.vivid(color)
//   show.gift(x, z, n)              n picture fruits hop out of the grass there and fly to my doll (five at the most are drawn)
//   show.hit(hit, event) -> id | null      whom a tap meant; as large as a finger at least, however far away it is
//   show.near { x, y, z } | null    whom the camera leaves room for: the ringed one, else the nearest within CLOSE metres; its height is that of one on the ground, so that the picture does not hop with it
//   show.busy                       something moves that is worth a whole frame rate: my pistol is out, one of them is within sight of me, something flies · show.cost { calls, triangles } · show.dispose()
//
// HOW THE THREE ARE TOLD APART, also without their colours: 'slow' is broad and flat, breathes deeply and rocks; 'bouncy' slim and upright, never stands still, stretches as it leaps; 'gold' quivers, whirls round in every leap, and sparks float about it.
// GLAD belongs to this file alone: from the event 'glad' on, its own y, squash and yaw are not looked at any more (x, z and size are); it comes down, turns to me, leaps three times and whirls once round in the second leap.
// TWO DRAW CALLS without a pistol: the blots (js/hall-monster-body.js, small) and one instanced mesh of small pieces for all the rest: shadows, the bulge of grass, tufts, drops, sparks, rings of dust. Pieces that are off the screen are not drawn.
"use strict";
(function (H) {
  const P = H.blotPlan; if (!P) return;
  const { TAU, clamp, lerp, smooth, ease, turnTo, heading, rng, hash } = H.util, { sin, cos, PI, min, max, abs, hypot, floor } = Math;
  const MANY = 8, BITS = 96, FRUITS = 5, SIGHT = 9, CLOSE = 3.5, FINGER = 26, GRAVITY = 8.5;      // blots and pieces at once; SIGHT, CLOSE: metres; FINGER: CSS pixels, half across
  const BIT = { shade: 0, bulge: 1, tuft: 2, drop: 3, spark: 4, ring: 5 };
  const GRASS = ['#8cc455', '#a5d569', '#76b047'], GOLD = ['#ffdf70', '#fff3c0', '#ffc94a'], GREY = ['#77738a', '#9a97ab', '#bcb9cd'];
  // flat: how broad it is at rest (the squash of small: 1 flat, -1 long) · leap: m, as it is glad
  const MANNER = { slow: { flat: 0.62, leap: 0.26 }, bouncy: { flat: -0.50, leap: 0.60 }, gold: { flat: 0, leap: 0.46 } };
  const LEAPS = [[0.16, 0.50], [0.74, 0.56], [1.38, 0.50]];                // of a glad one: when, and how long it is in the air

  // ==================== the small pieces ====================
  // One flat hexagon each, round its middle a smaller one, so that the bulge can be round. What it is, is worked out in the shader.
  function pieces(THREE) {
    const geo = new THREE.InstancedBufferGeometry(), pos = [0, 0, 0], index = []; for (const r of [0.55, 1.155]) for (let i = 0; i < 6; i++) pos.push(r * cos(i / 6 * TAU), r * sin(i / 6 * TAU), 0); for (let i = 1; i < 7; i++) { const j = i % 6 + 1; index.push(0, i, j, i, i + 6, j + 6, i, j + 6, j); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.instanceCount = 0; const attr = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(BITS * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; };
    const place = attr('place', 4), how = attr('how', 4), tone = attr('tone', 3), tint = { value: new THREE.Vector3(1, 1, 1) };      // place: where, and how large · how: what it is, how far on, a number of its own, how strong
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uTint: tint },
      vertexShader: `attribute vec4 place, how; attribute vec3 tone; varying vec4 vHow; varying vec3 vTone; varying vec2 vAt;
        void main() {
          vHow = how; vTone = tone; vAt = position.xy; float k = how.x, r = place.w; vec3 p = place.xyz;
          if (k < 1.5 || k > 4.5) { vec2 q = vAt; float h = pow(max(0., 1. - dot(q, q)), .8); p += vec3(q.x, k > .5 && k < 1.5 ? h * how.y * .55 : 0., -q.y) * r; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }
          else if (k < 2.5) {                                     // a tuft stands upright and turns to the camera
            vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); p += side * vAt.x * r * .8 + vec3(0., (vAt.y + 1.) * r * .62, 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          } else { vec4 v = modelViewMatrix * vec4(p, 1.); float a = k > 3.5 ? how.z : 0.; v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * vAt * r; gl_Position = projectionMatrix * v; }
        }`,
      fragmentShader: `uniform vec3 uTint; varying vec4 vHow; varying vec3 vTone; varying vec2 vAt;
        void main() {
          float k = vHow.x, q = vHow.y, l = length(vAt), a = 0.; vec3 c = vTone, t = uTint;
          if (k < .5) { c = vec3(.20, .17, .16); a = .46 * smoothstep(1., .22, l); }                            // its shadow
          else if (k < 1.5) {                                                                                  // the grass is pushed up
            float w = atan(vAt.y, vAt.x), edge = .80 + .09 * sin(w * 9. + vHow.z) + .06 * sin(w * 17. - vHow.z * 2.), f = fwidth(l) + .02; a = smoothstep(edge + f, edge - f, l);
            float blades = .5 + .5 * sin(w * 31. + 2.4 * sin(l * 9. + vHow.z)), lit = dot(normalize(vec3(vAt * l * 1.6, 1.)), normalize(vec3(-.45, .25, .85)));
            c *= .80 + .26 * lit + .10 * blades * smoothstep(.15, .6, l); c = mix(c, c * .80, smoothstep(edge - .22, edge, l));
          } else if (k < 2.5) {                                                                                // five blades, leaning outward
            float y = vAt.y * .5 + .5, best = -1.; for (int i = 0; i < 5; i++) { float n = float(i) - 2., tall = .96 - .11 * abs(n) - .10 * fract(vHow.z * 3.7 + n * .37), x = vAt.x - n * .15 - (n * .17 + .10 * sin(vHow.z + n)) * y * y * 1.5; float e = .105 * (1. - y / tall) * (.55 + y) - abs(x); if (y < tall) best = max(best, e); }
            float f = fwidth(vAt.x) * .8 + .002; a = smoothstep(-f, f, best); c *= .78 + .38 * y;
          } else if (k < 3.5) {                                                                                // a drop: a small ball with a glint
            float f = fwidth(l); a = smoothstep(1., 1. - f * 1.5, l); float z = sqrt(max(0., 1. - l * l)), lit = dot(vec3(vAt, z), normalize(vec3(-.35, .75, .55))); c = c * (.74 + .34 * max(lit, 0.)) + .55 * smoothstep(.93, .97, lit);
          } else if (k < 4.5) {                                                                                // a spark: four points and a glow. It shines by itself: hardly darker at night
            vec2 p = abs(vAt); float star = pow(p.x + .004, .55) + pow(p.y + .004, .55), f = fwidth(star) + .02; a = max(smoothstep(.98 + f, .98 - f, star), .42 * pow(max(0., 1. - l), 2.)); c = mix(c, vec3(1., 1., .94), smoothstep(.62, .30, star)); t = mix(uTint, vec3(1.), .8);
          } else { float r = mix(.30, .92, 1. - (1. - q) * (1. - q)); a = smoothstep(.15 * (1. - q * .6), 0., abs(l - r)) * (1. - q) * .75; }      // dust running outward where it came down
          a *= vHow.w; if (a < .004) discard; gl_FragColor = vec4(sRGBTransferEOTF(vec4(min(c, 1.) * t, 1.)).rgb, a);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'blot-bits'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2; mesh.raycast = () => {}; mesh.matrixAutoUpdate = false; return { mesh, geo, place, how, tone, tint };
  }

  // The picture fruit of js/hall-garden-fruits.js (model), the same sizes and colours with a third of its triangles: three of them fly at once.
  const fruit = THREE => H.sculpt(THREE).ball(0, 0, 0, 0.12, 0.112, 0.12, 0xffb3a1, { seg: 13 }).ball(0.05, 0.03, 0.082, 0.05, 0.045, 0.03, 0xffd97a, { seg: 6 }).ball(-0.06, -0.03, 0.083, 0.042, 0.04, 0.026, 0xa5d9e8, { seg: 6 }).cyl(0, 0.125, 0, 0.01, 0.012, 0.06, 0x8a6a45, { seg: 4, open: true }).add(new THREE.SphereGeometry(1, 7, 4), 0x7fc26a, 0.05, 0.13, 0, { rz: -0.3, scale: [0.052, 0.012, 0.03] }).geometry();

  H.blotShow = { create };

  function create({ THREE, world, actors, settings = {}, reduced = false }) {
    const me = actors.me, R = world.renderer, root = new THREE.Group(), thin = reduced ? 0.4 : 1, rnd = (a, b) => a + (b - a) * Math.random(), pick = l => l[floor(Math.random() * l.length)], wait = ms => new Promise(done => setTimeout(done, ms));
    root.name = 'blots'; root.visible = false; root.userData.unseen = true; world.scene.add(root);
    let out = false, gone = false, few = null, F = null, able = false, making = null, warm = 0, clock = 0, quiet = 0;      // able: the card has what the blots need
    let water = null, begun = null, armed = false, ring = null, pear = null, fruits = [], kept = null;                     // pear: the fruits' mesh; kept: whom the camera leaves room for
    const all = new Map(); let bits = [];                                                                                 // the blots by id; drops, sparks and rings that pass
    const C = new THREE.Color(), v = new THREE.Vector3(), w = new THREE.Vector3(), X = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), Y = new THREE.Matrix4(), cone = new THREE.Frustum(), ball = new THREE.Sphere(), caster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const safely = (f, or) => { try { return f(); } catch (e) { if (quiet++ < 4) console.error('hall blot show error:', e); return or; } };
    const lively = list => { const l = (Array.isArray(list) ? list : []).filter(c => /^#[0-9a-f]{6}$/i.test(c)); return l.length ? (H.waterPaint && H.waterPaint.lively ? safely(() => H.waterPaint.lively(l), l) : l) : ['#f4a63c', '#4fa8d8', '#7cc45a']; };

    // ==================== getting ready ====================
    // (Until the card has its programs nothing of it is drawn: else the whole picture would wait for them.)
    async function compiled(ms = 4000) { const until = performance.now() + ms; while (!gone && performance.now() < until && R && R.info && (R.info.programs || []).some(p => p.isReady && !p.isReady())) await wait(30); }
    function prepare() {
      return making = making || (async () => {
        F = pieces(THREE); few = H.monsterBody.small({ THREE, many: MANY, tiny: true }); few.mesh.raycast = () => {}; root.add(F.mesh, few.mesh); safely(() => { few.update(0, true); R.compile(root, world.camera, world.scene); }); await compiled(); if (gone) return; able = true; warm = 3; root.visible = out;
      })().catch(e => { able = !!few; root.visible = out && able; console.error('hall blot show error:', e); });
    }
    function enter() { if (gone || out) return; out = true; root.visible = able; prepare(); if (armed) begin(); }
    function leave() { if (!out) return; out = false; root.visible = false; begun = null; kept = null; ring = null; bits = []; fruits = []; all.clear(); if (few) for (let i = 0; i < MANY; i++) few.hide(i); if (water) water.leave(); }
    // The pistol is js/hall-water-show.js's. I am "a remote one" to it, so that no paint is got ready for my doll: nobody squirts at me here.
    function begin() {
      if (gone || !out) return Promise.resolve(); if (begun) return begun;
      return begun = (async () => {
        if (!water) water = H.waterShow.create({ THREE, world, actors, settings, reduced, home: { seats: 2, drops: 60, jets: 6, target } });
        water.enter(1); const made = water.begin([]); mine(); water.ring(ring); fruitful(); safely(() => R.compile(root, world.camera, world.scene)); await Promise.all([made, prepare()]); await compiled(); warm = max(warm, 3);
      })().catch(e => console.error('hall blot show error:', e));
    }
    function fruitful() {
      if (pear) return; pear = new THREE.InstancedMesh(fruit(THREE), H.matt(THREE), FRUITS); pear.name = 'blot-fruits'; pear.frustumCulled = false; pear.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pear.raycast = () => {}; pear.count = 0; pear.visible = false; root.add(pear);
    }
    // Put away, I am taken out of it altogether: my doll's hand may be another file's by then (the water fight, the large blot), and two of them would pull at it.
    function mine() { if (armed && !water.has('me')) water.join({ id: 'me', folk: false, remote: true }); else if (!armed && water.has('me')) water.part('me'); }
    function arm(on) { armed = !!on; if (armed) begin(); if (!armed) aim(null); }
    function aim(id) { ring = id || null; if (water) water.ring(ring); }

    // ==================== what flies and passes ====================
    function bit(kind, o) { if (bits.length >= BITS - 30) bits.shift(); bits.push({ kind, t: 0, life: 0.7, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: GRAVITY, r: 0.03, c: '#ffffff', a: 1, seed: rnd(0, 40), ...o }); }
    // (dx, dz: most of them fly that way)
    function shower(x, y, z, colors, n, push, r = [0.018, 0.042], dx = 0, dz = 0) { for (let i = 0, m = Math.ceil(n * thin); i < m; i++) { const a = (i + Math.random()) / m * TAU, k = rnd(0.45, 1) * push, go = rnd(0.3, 1.5); bit(BIT.drop, { x: x + sin(a) * 0.12, y, z: z + cos(a) * 0.12, vx: sin(a) * k + dx * go, vz: cos(a) * k + dz * go, vy: rnd(1.0, 1.7) * push, r: rnd(...r), life: rnd(0.55, 0.95), c: colors[i % colors.length] }); } }
    const dust = (x, z, r) => bit(BIT.ring, { x, y: 0.02, z, r, life: 0.45, g: 0, c: '#fff8e4' });

    // ==================== the blots ====================
    const slot = () => { for (let i = 0; i < MANY; i++) { let free = true; for (const s of all.values()) if (s.i === i) { free = false; break; } if (free) return i; } return -1; };
    function known(b) {
      let s = all.get(b.id); if (s) return s; const i = slot(); if (i < 0) return null; const r = rng((Number(b.seed) || hash(String(b.id))) >>> 0 || 1);
      s = { i, id: b.id, kind: MANNER[b.kind] ? b.kind : 'slow', x: b.x, y: 0, z: b.z, yaw: b.yaw || 0, size: 0, cover: 0, glad: 0, since: null, from: 0, jolt: 0, push: 0, hop: null, leapt: 0, phase: r() * TAU, paint: null, colors: b.colors, here: true, state: b.state, next: 0, fright: 0, tilt: 0, roll: 0, sq: 0, seed: r() * 40 };
      all.set(b.id, s); return s;
    }
    const sizeOf = s => P.KINDS[s.kind].size;
    function target(id) { const s = all.get(id); return s && s.size > 0.5 && s.since == null ? { x: s.x, y: s.y + 0.34, z: s.z, r: 0.5, tall: s.y + sizeOf(s) * 2.13 * (1 - 0.4 * MANNER[s.kind].flat) + 0.10, floor: 0 } : null; }

    const view = { players: [], events: [] };
    function heard(game) {
      view.events = []; view.players = Array.isArray(game.players) ? game.players : []; for (const e of Array.isArray(game.events) ? game.events : []) safely(() => {
        if (e.type === 'shot') { if (e.to && e.from) view.events.push(e); } else if (e.type === 'hit') struck(e); else if (e.type === 'glad') caught(e); else if (!Number.isFinite(e.x) || !Number.isFinite(e.z)) return;
        else if (e.type === 'miss') view.events.push(e);
        else if (e.type === 'rise') { const s = all.get(e.id); shower(e.x, 0.05, e.z, GRASS, 9, 1.15, [0.014, 0.03]); if (s) s.push = 1; }
        else if (e.type === 'sink') shower(e.x, 0.05, e.z, GRASS, 6, 0.9, [0.014, 0.028]);
        else if (e.type === 'land') { const s = all.get(e.id); if (s && s.since != null) return; if (s) s.push = 0.55; dust(e.x, e.z, 0.5); shower(e.x, 0.04, e.z, GRASS, s && s.kind === 'slow' ? 5 : 3, 0.7, [0.011, 0.022]); }
      });
    }
    function struck(e) {
      const s = all.get(e.on), colors = Array.isArray(e.colors) && e.colors.length ? [e.color || e.colors[0], ...e.colors.filter(c => c !== e.color)] : [e.color], list = lively(colors), l = hypot(e.dx || 0, e.dz || 0) || 1, dx = (e.dx || 0) / l, dz = (e.dz || 0) / l, x = Number.isFinite(e.x) ? e.x : s ? s.x : null, z = Number.isFinite(e.z) ? e.z : s ? s.z : null; if (x == null || z == null) return;
      // The paint of this hit first, what it had from others after it.
      if (s) { s.paint = [...new Set([...list.slice(0, 2), ...(s.paint || []), ...list])].slice(0, 3); s.jolt = 1; s.dx = dx; s.dz = dz; }
      shower(x - dx * 0.12, Number.isFinite(e.y) ? max(0.1, e.y) : 0.35, z - dz * 0.12, list, 12, 1.15, [0.018, 0.044], -dx, -dz); if (water) water.blot(x + dx * 0.35 + rnd(-0.15, 0.15), z + dz * 0.35 + rnd(-0.15, 0.15), list[0], list[1] || list[0], 0.6);
    }
    function caught(e) { const s = all.get(e.id), list = s && s.paint ? s.paint : lively(e.colors), x = s ? s.x : e.x, z = s ? s.z : e.z; if (!Number.isFinite(x) || !Number.isFinite(z)) return; if (s) joy(s); shower(x, (s ? s.y : 0) + 0.45, z, list, 18, 1.9); if (water) water.blot(x, z, list[0], list[1] || list[0], 0.95); }
    function joy(s) { if (s.since != null) return; s.since = 0; s.from = s.y; s.leapt = 0; if (!s.paint) s.paint = lively(s.colors); }

    // How one of them holds itself when nobody makes it do anything: y more, squash, roll, tilt and a turn.
    function manner(s, b, dt) {
      const t = clock + s.phase, k = reduced ? 0.25 : 1, m = MANNER[s.kind], air = b.hop != null, still = air ? 0 : 1; let y = 0, sq = m.flat, roll = 0, tilt = 0, turn = 0;
      if (s.kind === 'slow') { sq += still * k * 0.16 * sin(t * 1.7); roll = still * k * 0.085 * sin(t * 0.85); }
      else if (s.kind === 'bouncy') { const beat = abs(sin(t * 5.2)); y = still * k * 0.055 * beat; sq += still * k * (0.22 - 0.44 * beat); roll = still * k * 0.07 * (sin(t * 5.2) > 0 ? 1 : -1) * beat; tilt = air ? -0.22 * cos(b.hop * PI) * k : 0; }
      else { roll = still * k * 0.030 * sin(t * 27); sq += still * k * 0.09 * sin(t * 6.3); turn = air && !reduced ? TAU * smooth(clamp(b.hop, 0, 1)) : 0; tilt = air ? -0.16 * k : 0; }
      return { y, sq, roll, tilt, turn };
    }
    // Three leaps for joy. Where it is in them by itself, from the moment it had all its colours.
    function rejoicing(s, dt) {
      const m = MANNER[s.kind], t = s.since += dt, k = reduced ? 0.45 : 1; let y = max(0, s.from - 4.5 * t * t), sq = m.flat * 0.5 + (y ? 0 : 0.5 * Math.exp(-t * 9)), turn = 0, roll = 0;
      LEAPS.forEach(([at, long], i) => {
        const a = (t - at) / long; if (a > -0.24 && a <= 0 && !y) sq += 0.55 * (1 + a / 0.24) * k;      // it crouches, flies, and is flat for a moment
        else if (a > 0 && a < 1) { y = max(y, 4 * a * (1 - a) * m.leap * k); sq += (-0.75 * sin(a * PI) + 0.1) * k; if (i === 1 && !reduced) turn = TAU * smooth(a); else roll = 0.20 * k * sin(a * PI) * (i ? -1 : 1); }
        else if (a >= 1 && a < 1.5) sq += 0.55 * (1 - (a - 1) / 0.5) * k;
        if (t >= at && s.leapt === i) { s.leapt++; shower(s.x, 0.1, s.z, s.paint, 9, 1.55); }
      });
      if (t > 1.95) roll = 0.12 * k * sin((t - 1.95) * 9); return { y, sq, roll, tilt: 0, turn };
    }
    function blots(list, dt) {
      for (const s of all.values()) s.here = false;
      for (const b of list) {
        if (!b || b.id == null || !Number.isFinite(b.x) || !Number.isFinite(b.z)) continue; const s = known(b); if (!s) continue; s.here = true; if (b.state === 'glad') joy(s);
        s.x = b.x; s.z = b.z; s.yaw = s.since != null ? s.yaw + turnTo(heading(s.x, s.z, me.x, me.z), s.yaw) * min(1, dt * 9) : Number.isFinite(b.yaw) ? b.yaw : s.yaw; s.size = clamp(Number.isFinite(b.size) ? b.size : 1, 0, 1); s.state = b.state; s.colors = b.colors; s.fright = s.since == null ? clamp(b.fright || 0, 0, 1) : 0;
        s.cover = ease(s.cover, s.since != null ? 1 : clamp(b.cover || 0, 0, 1), 0.10, dt); s.glad = ease(s.glad, s.since != null ? 1 : 0, 0.06, dt); s.jolt = max(0, s.jolt - dt / 0.5); s.push = max(0, s.push - dt / 0.35);
        const m = s.since == null ? manner(s, b, dt) : rejoicing(s, dt); s.y = s.since == null ? max(0, b.y || 0) + m.y : m.y;
        s.sq = clamp(m.sq - (s.since == null && Number.isFinite(b.squash) ? clamp(b.squash, -1, 1) * 0.9 : 0) + 0.45 * s.push + (reduced ? 0.3 : 0.7) * s.jolt * s.jolt * sin(s.jolt * 21), -1.3, 1.35); s.turn = m.turn; s.tilt = m.tilt; s.roll = m.roll;
      }
      // One that is not in the list any more: if it was still to be seen it sinks by itself.
      for (const s of [...all.values()]) if (!s.here) { s.size -= dt / 0.3; s.y = ease(s.y, 0, 0.1, dt); if (s.size <= 0.01) { all.delete(s.id); if (few) few.hide(s.i); } }
    }

    // ==================== every picture ====================
    let drawn = 0; const seen = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return cone.intersectsSphere(ball); };
    function put(kind, x, y, z, r, how, seed, a, color) { if (drawn >= BITS) return; F.place.setXYZW(drawn, x, y, z, r); F.how.setXYZW(drawn, kind, how, seed, a); if (typeof color === 'string') { let c = tones.get(color); if (!c) { C.set(color); C.convertLinearToSRGB(); c = [C.r, C.g, C.b]; if (tones.size > 200) tones.clear(); tones.set(color, c); } F.tone.setXYZ(drawn, c[0], c[1], c[2]); } else F.tone.setXYZ(drawn, 1, 1, 1); drawn++; }
    const tones = new Map();
    function draw(dt) {
      const cam = world.camera; cam.updateMatrixWorld(); cone.setFromProjectionMatrix(Y.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); drawn = 0; if (world.sky && world.sky.tint) F.tint.value.fromArray(world.sky.tint); else F.tint.value.set(1, 1, 1);
      for (const s of all.values()) {
        const full = sizeOf(s), k = smooth(s.size); if (!seen(s.x, s.y + 0.4, s.z, 1.5)) { few.hide(s.i); continue; }
        // It comes up out of the ground and goes down into it: what is below is hidden by the grass. Just over it, it is thin and long.
        const sunk = (1 - k) * full * 2.15, near = 1 - k, mine = s.paint && s.paint.length ? s.paint : s.colors && s.colors.length ? s.colors : GREY;
        few.set(s.i, { x: s.x, y: s.y - sunk, z: s.z, yaw: s.yaw + (s.turn || 0), size: s.size > 0.01 ? full * (0.72 + 0.28 * k) : 0, squash: s.sq - 0.5 * near * (reduced ? 0 : 1), cover: s.cover, colors: mine, fright: s.fright, gold: s.kind === 'gold' ? 1 : 0, glad: s.glad, tilt: s.tilt, roll: s.roll });
        const wide = full * (1 + 0.16 * s.sq), high = max(0, s.y); put(BIT.shade, s.x, 0.016, s.z, wide * (1.55 + 0.35 * high), 0, 0, k / (1 + high * 0.9));
        const up = sin(min(1, s.size * 1.02) * PI); if (up > 0.02) {
          put(BIT.bulge, s.x, 0.012, s.z, full * (1.0 + 0.75 * up), 0.62 * up, s.seed, min(1, up * 3), GRASS[0]);
          for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + s.seed, d = full * (0.95 + 0.35 * up); put(BIT.tuft, s.x + sin(a) * d, -0.02, s.z + cos(a) * d, 0.16 * smooth(up * 1.6) * (0.8 + 0.4 * ((i * 0.618 + s.seed) % 1)), 0, i + s.seed, 1, GRASS[i % 3]); }
        }
        // (with reduced motion the sparks only float)
        if (s.kind === 'gold' && s.size > 0.4 && s.since == null) for (let i = 0; i < 5; i++) { const t = clock * (reduced ? 0.10 : 0.55) + i / 5 + s.seed, n = floor(t), f = t - n, a = (i * 2.4 + n * 1.9 + s.seed) + 0.5 * f, d = full * (1.25 + 0.35 * sin(n * 3.1 + i)); put(BIT.spark, s.x + sin(a) * d, s.y + full * (0.35 + 2.0 * ((n * 0.618 + i * 0.37) % 1)) + 0.16 * f, s.z + cos(a) * d, (i % 2 ? 0.058 : 0.085) * (reduced ? 1 : sin(f * PI)), 0, 0.25 * sin(t), reduced ? 0.9 * smooth(min(f, 1 - f) * 5) : 1, GOLD[i % 3]); }
      }
      for (const b of bits) { b.t += dt; if (b.t >= b.life) continue; const f = b.t / b.life; if (b.g) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0) { b.t = 99; continue; } } if (!seen(b.x, b.y, b.z, b.r)) continue; put(b.kind, b.x, b.y, b.z, b.kind === BIT.ring ? b.r : b.r * smooth((1 - f) * 4), f, b.seed, b.a, b.c); }
      bits = bits.filter(b => b.t < b.life);
      if (warm > 0 && !drawn) put(0, 0, -50, 0, 0.0001, 0, 0, 0); F.geo.instanceCount = drawn; F.mesh.visible = drawn > 0; if (drawn) for (const a of [F.place, F.how, F.tone]) { a.clearUpdateRanges(); a.addUpdateRange(0, drawn * a.itemSize); a.needsUpdate = true; }
      few.update(dt, warm > 0);
    }

    // ==================== fruits ====================
    // Each hops out of the grass, comes down once beside it, and is off to me; where I am by then.
    const HOP = 0.62, FLY = 0.55;
    function gift(x, z, n) {
      n = min(FRUITS, floor(Number(n) || 0)); if (!out || gone || n < 1 || !Number.isFinite(x) || !Number.isFinite(z)) return; fruitful(); prepare(); shower(x, 0.05, z, GRASS, 6, 1, [0.014, 0.028]);
      const a0 = heading(x, z, me.x, me.z); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.95; fruits.push({ t: -0.13 * i, x, z, tx: x - sin(a) * 0.48, tz: z - cos(a) * 0.48, spin: rnd(-3, 3) }); } while (fruits.length > FRUITS) fruits.shift();
    }
    function flying(dt) {
      if (!pear) { fruits = []; return; } let n = 0;
      for (const f of fruits) {
        f.t += dt; if (f.t <= 0) continue; let x, y, z, r = smooth(f.t / 0.14) * 0.92;
        if (f.t < HOP) { const k = f.t / HOP; x = lerp(f.x, f.tx, k); z = lerp(f.z, f.tz, k); y = 0.10 + 4 * k * (1 - k) * 0.62; }
        else { const k = (f.t - HOP) / FLY, e = k * k * (3 - 2 * k); x = lerp(f.tx, me.x, e); z = lerp(f.tz, me.z, e); y = lerp(0.10, (me.y || 0) + 0.66, e) + 4 * k * (1 - k) * 0.50; r *= 1 - 0.62 * smooth((k - 0.55) / 0.45); if (k >= 1) { f.done = true; for (let i = 0; i < 4 * thin; i++) bit(BIT.spark, { x: x + rnd(-0.22, 0.22), y: y + rnd(-0.05, 0.3), z: z + rnd(-0.22, 0.22), vy: rnd(0.5, 0.9), g: 0.8, r: rnd(0.05, 0.08), life: 0.5, c: pick(GOLD), seed: 0 }); continue; } }
        pear.setMatrixAt(n++, X.compose(v.set(x, y, z), q.setFromAxisAngle(UP, f.spin * f.t), w.setScalar(r)));
      }
      fruits = fruits.filter(f => !f.done); if (warm > 0 && !n) { pear.setMatrixAt(0, X.makeScale(0, 0, 0)); n = 1; } pear.count = n; pear.visible = n > 0; if (n) pear.instanceMatrix.needsUpdate = true;
    }

    function update(dt, game = null) { safely(() => play(dt, game)); }      // (nothing in here is to stop the hall)
    function play(dt, game) {
      if (gone || !out) return; dt = clamp(dt || 0, 0, 0.1); clock += dt; view.events = []; const list = game && Array.isArray(game.blots) ? game.blots : [];
      blots(list, dt); if (game) heard(game); if (water && begun) { mine(); water.update(dt, game ? view : null); } if (!able) return;
      flying(dt); draw(dt); if (warm > 0) warm--;
    }

    // ==================== a finger on one, and the camera ====================
    function hit(h, e) {
      if (!out) return null; const o = caster.ray.origin, d = caster.ray.direction, cam = world.camera, box = R.domElement.getBoundingClientRect();
      if (e && Number.isFinite(e.clientX) && box.width) { ndc.set((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2); caster.setFromCamera(ndc, cam); }
      else if (h && Number.isFinite(h.x) && Number.isFinite(h.z)) { o.copy(cam.position); d.set(h.x, h.kind === 'floor' ? 0 : 0.35, h.z).sub(o).normalize(); } else return null;
      const pixel = 2 * Math.tan((cam.fov || 45) * PI / 360) / max(1, box.height) / (cam.zoom || 1); let best = null, least = 1;
      for (const s of all.values()) { if (!target(s.id)) continue; const full = sizeOf(s); v.set(s.x, s.y + full, s.z).sub(o); const t = v.dot(d); if (t < 0.3) continue; const far = Math.sqrt(max(0, v.lengthSq() - t * t)) / max(full * 1.35, FINGER * pixel * t); if (far < least) { least = far; best = s.id; } }
      return best;
    }
    function near() {
      if (!out) return null; const far = s => hypot(s.x - me.x, s.z - me.z), fit = (s, r) => s && target(s.id) && far(s) < r; let s = ring ? all.get(ring) : null; if (!fit(s, SIGHT)) { s = all.get(kept); if (!fit(s, CLOSE + 1)) { s = null; let least = CLOSE; for (const k of all.values()) if (target(k.id) && far(k) < least) { least = far(k); s = k; } } }
      kept = s ? s.id : null; return s ? { x: s.x, y: sizeOf(s), z: s.z } : null;
    }

    return {
      enter, leave, begin, arm, update, gift, hit, ring: aim, kick() { if (water) water.kick(); }, vivid: c => (water ? water.vivid(c) : lively([c])[0]),
      get near() { return near(); }, get water() { return water; },
      get busy() { if (!out) return false; if (armed || bits.length || fruits.length) return true; for (const s of all.values()) if (hypot(s.x - me.x, s.z - me.z) < SIGHT || (s.size > 0 && s.size < 1)) return true; return false; },
      get cost() { const c = water ? water.cost : { calls: 0, triangles: 0 }; if (root.visible) for (const m of root.children) { const n = m === (F && F.mesh) ? F.geo.instanceCount : m.count; if (m.visible && n) { c.calls++; c.triangles += m.geometry.index.count / 3 * n; } } return c; },
      dispose() { if (gone) return; leave(); gone = true; if (water) water.dispose(); if (few) few.dispose(); if (F) { F.geo.dispose(); F.mesh.material.dispose(); } if (pear) { pear.geometry.dispose(); pear.dispose(); } root.removeFromParent(); },
    };
  }
})(window.Hall);
