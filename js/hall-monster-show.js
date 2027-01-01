// Hall.monsterShow — what is SEEN of the fight with the blot that eats colours, in the ateliers' village (2027-01-01). The agreement is
// js/hall-monster-plan.js, "A": read that first. No rules in here. Needs hall-core.js, hall-monster-plan.js, hall-monster-body.js (the monster itself), hall-water-show.js
// (pistols, squirts, drops, stains, the village's people who help: one of its own, "at home" in the village), hall-water-paint.js.
//
// Hall.monsterShow.create({ THREE, world, actors, settings, reduced }) -> show
//   show.enter(village) · show.leave()     which village I am in; 0 or left: all of it is broken off at once, as with end(null), and my doll is as it was; an end() under way is over. The game goes on meanwhile: begin(game) when I come back
//   show.begin(game) -> Promise            everything is made and the graphics card has its programs: nothing stops at the first shot. Also for washing a grey village: a game of phase 'wash', without a monster, with me alone and shot, miss, filled and empty for events; it is over with end(null)
//   show.update(dt, game | null)           once a frame, after actors.update and after the one game.update of this frame (its events are played here once)
//   show.end('won' | 'lost' | null) -> Promise       won: it hiccups for SWELL seconds and bursts, everybody cheers, a tiny blot runs to the sea; over about 5 s after the burst (the
//                                          tiny one may still be running: busy). lost: it laughs, and is off into the sea with two leaps, about 5 s. null: broken off, gone at once. Then begin() anew
//   show.arm(on)                           my pistol in my hand; the helpers have theirs in any case · show.kick() · show.ring(id | null) 'monster', 'm0' … · show.vivid(color)
//   show.hit(hit, event) -> id | null      whom a tap meant: 'monster', 'm0' … (so it is true for the monster). event: the pointer's, as world.onTap has it; hit may be null then (sky or sea behind it); without it hit.x, hit.z are all there is to go by
//   show.near                              { x, y, z } | null, its middle while it is less than NEAR m from me · show.busy · show.cost { calls, triangles } · show.body · show.dispose()
//
// HOW IT IS MADE. Besides the monster (1 draw call), the small ones (1) and what js/hall-water-show.js draws (5 at the most): one instanced mesh of flat pictures on the ground (its shadow, where ink is
// going to fall, splashes, rings in the dust and on the water) and one of round things (ink in the air, bubbles, clods, the drops it bursts into). The ground is shaken by moving the whole scene a few
// centimetres, for the camera is led by js/hall-world.js after this file has had its turn.
"use strict";
(function (H) {
  const M = H.monsterPlan; if (!M || !H.village) return; const SHORE = H.village.site.D / 2;      // (the village's own: it is larger than the garden)
  const { TAU, clamp, lerp, smooth, ease, turnTo, heading, hash } = H.util, { sin, cos, PI, min, max, abs, hypot, atan2 } = Math;
  const FLATS = 44, BALLS = 130, NEAR = 9, GRAVITY = 9.5, QUIET = 5;            // QUIET: s after their last shot another member's pistol is put away
  const INK = ['#8582a3', '#9d9ab4', '#bcb9cd'], FOAM = '#f3fbff', CLOD = ['#8fc25a', '#b9d97a', '#e6cf9d'];
  const WET = ['#625f6b', '#8f8c97', '#bbb9c0'];      // the same on a doll: so grey that js/hall-water-paint.js leaves them grey
  const FLAT = { shade: 0, mark: 1, splash: 2, deep: 3, ring: 4 };

  // ==================== flat pictures on the ground ====================
  function flats(THREE) {
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-PI / 2); const how = new THREE.InstancedBufferAttribute(new Float32Array(FLATS * 4), 4); how.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('how', how);      // which of them, how far it is, a number of its own, how strong
    const time = { value: 0 }, tint = { value: new THREE.Vector3(1, 1, 1) }, mat = new THREE.ShaderMaterial({      // tint: of the evening, which is laid over all that is solid only
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uT: time, uTint: tint },
      vertexShader: 'attribute vec4 how; varying vec4 vHow; varying vec2 vAt; void main() { vHow = how; vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uT; uniform vec3 uTint; varying vec4 vHow; varying vec2 vAt;
        float blot(vec2 p, float s) {
          float a = atan(p.y, p.x), r = .50 + .070 * sin(a * 3. + s) + .055 * sin(a * 5. - s * 2.3) + .10 * pow(.5 + .5 * sin(a * 7. + s * 1.7), 5.), d = length(p) - r;
          for (int i = 0; i < 5; i++) { float k = float(i) * 1.2566 + s * 1.31 + .5 * sin(s + float(i) * 2.), l = .74 + .14 * sin(s * 2.7 + float(i) * 1.9); d = min(d, length(p - l * vec2(cos(k), sin(k))) - (.045 + .045 * fract(s * 3.7 + float(i) * .618))); }
          return d;
        }
        void main() {
          float k = vHow.x, q = vHow.y, l = length(vAt), a = 0.; vec3 c = vec3(0.);
          if (k < .5) { c = vec3(.20, .13, .16); a = .50 * smoothstep(1., .25, l); }                                     // its shadow
          else if (k < 1.5) {                                                                                         // here ink comes down: a dashed ring, and one that closes in on it
            float w = fwidth(l) + .004, dash = smoothstep(-.25, .1, sin(atan(vAt.y, vAt.x) * 9. + uT * 3.)), edge = smoothstep(.055 + w, .055 - w, abs(l - .90)) * dash, in1 = smoothstep(.045 + w, .045 - w, abs(l - mix(.9, .12, q)));
            c = mix(vec3(.36, .32, .47), vec3(1., .97, .90), max(edge, in1)); a = max(max(edge, in1) * .95, smoothstep(.90 + w, .90 - w, l) * mix(.20, .55, q));
          } else if (k < 2.5) {                                                                                       // ink on the grass
            float d = blot(vAt / max(.05, min(1., q * 9.)), vHow.z) + .7 * smoothstep(.72, 1., q), w = fwidth(d) + .002; a = smoothstep(w, -w, d) * .94; c = mix(vec3(.43, .42, .53), vec3(.56, .55, .66), smoothstep(.02, -.02, length(vAt - .18 * vec2(sin(vHow.z), cos(vHow.z))) - .16)); c *= .84 + .16 * smoothstep(0., -.07, d);
            c = mix(c, vec3(1.), .45 * smoothstep(.05, .0, abs(d + .12)) * smoothstep(.5, .95, dot(normalize(vAt + 1e-4), vec2(-.6, -.8))));
          } else if (k < 3.5) { float e = l + .07 * sin(atan(vAt.y, vAt.x) * 5. + uT * 1.3); c = vec3(.10, .15, .28); a = .72 * smoothstep(1., .45, e); }      // something large under the water
          else { float r = mix(.25, .92, 1. - (1. - q) * (1. - q)), e = l + .03 * sin(atan(vAt.y, vAt.x) * 11. + vHow.z * 5.); c = vec3(1., .985, .94); a = smoothstep(.13 * (1. - q * .6), .0, abs(e - r)) * (1. - q) * .9; }      // a ring running outward
          c *= k > .5 && k < 1.5 ? mix(uTint, vec3(1.), .5) : uTint; a *= vHow.w; if (a < .004) discard; gl_FragColor = vec4(sRGBTransferEOTF(vec4(c, 1.)).rgb, a);
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.InstancedMesh(geo, mat, FLATS); mesh.name = 'monster-flats'; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.renderOrder = 2; return { mesh, how, time, tint };
  }
  function balls(THREE) {
    const geo = new THREE.IcosahedronGeometry(1, 2); { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); }
    const mat = new THREE.MeshLambertMaterial({ emissive: 0x1e1c22 }); mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += .60 * smoothstep(.945, .975, dot(normalize(vNormal), normalize(vec3(-.35, .72, .60))));\n#include <opaque_fragment>'); if (H.sunShader) H.sunShader(s); }; mat.customProgramCacheKey = () => 'monster-balls';
    const mesh = new THREE.InstancedMesh(geo, mat, BALLS); mesh.name = 'monster-balls'; mesh.frustumCulled = false; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; return mesh;
  }

  H.monsterShow = { create };

  function create({ THREE, world, actors, settings = {}, reduced = false }) {
    const me = actors.me, root = new THREE.Group(), rules = M.rules(settings), R = world.renderer, thin = reduced ? 0.4 : 1; root.name = 'monster-all'; root.visible = false; world.scene.add(root);
    const water = H.waterShow.create({ THREE, world, actors, settings, reduced, home: { seats: 12, drops: 150, jets: 24, fat: 1.2, target } });
    let village = 0, turn = 0, on = false, gone = false, body = null, few = null, F = null, B = null, clock = 0, armed = false, last = null, warm = 0, quiet = 0;      // last: how it ends
    let inks = [], marks = [], bits = [], runner = null, shake = 0, seaTime = 0, sank = true;      // ink in the air · flat pictures that pass · round things that fly · the tiny one
    let able = false;                                                                 // the graphics card has all it needs: nothing is drawn before, or the whole picture would wait for it
    const at = { x: 0, y: 0, z: 0, yaw: 0, known: false, here: false }, kids = [0, 1, 2].map(() => ({ size: 0, cover: 0, colors: INK, x: 0, y: 0, z: 0, yaw: 0, vy: 0 })), strangers = new Map(), known = new Set();      // known: whose pistols and bodies js/hall-water-show.js has been asked for
    const X = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), way = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), caster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const out = () => village > 0, rnd = (a, b) => a + (b - a) * Math.random(), wait = ms => new Promise(done => setTimeout(done, ms)), pick = l => l[Math.floor(Math.random() * l.length)];
    const safely = (f, or) => { try { return f(); } catch (e) { if (quiet++ < 4) console.error('hall monster show error:', e); return or; } };
    const floorAt = (x, z) => (hypot(x, z - 0.6) < 0.9 ? 0.62 : 0);                       // (the edge of the well)

    // ==================== where I am, beginning ====================
    function enter(n) { if (!(Number(n) > 0)) { leave(); return; } village = Number(n); root.visible = able; water.enter(1); }
    // Nobody calls update() while I am elsewhere: whatever is on my doll, and whoever waits for the end, would be left as they are.
    function leave() { village = 0; root.visible = false; water.leave(); clear(); }
    function still() { shake = 0; world.scene.position.y = 0; inks = []; marks = []; bits = []; if (runner) { runner = null; few.hide(3); } }
    function tools(monster) {
      if (!F) { F = flats(THREE); B = balls(THREE); root.add(F.mesh, B); few = H.monsterBody.small({ THREE, many: 4 }); root.add(few.mesh); }
      if (!body && monster) { body = H.monsterBody.create({ THREE, renderer: R, reduced, seed: 140 }); body.visible = false; root.add(body.group); }
    }
    const playersOf = game => (game && Array.isArray(game.players) ? game.players : [{ id: 'me', folk: false }]).map(p => ({ id: p.id, folk: !!p.folk }));
    async function begin(game) {
      clear(); const mine = ++turn, whole = !game || !/^(wash|won)$/.test(game.phase); tools(false); on = true; able = false; root.visible = false; const made = water.begin(playersOf(game)); water.hold('me', armed);
      if (whole) { await H.monsterBody.prepare(THREE); if (mine !== turn || gone) return; safely(() => tools(true)); }
      safely(() => { if (body) { body.visible = true; body.mesh.visible = true; } few.update(0, true); R.compile(root, world.camera, world.scene); if (body) body.ready(); });
      const until = performance.now() + 4000; while (performance.now() < until && (R.info.programs || []).some(p => p.isReady && !p.isReady())) await wait(30);
      if (mine !== turn || gone) return; able = true; warm = 4; root.visible = out(); await made;
    }
    function clear() {
      turn++; on = false; if (last) { const l = last; last = null; l.done(); } still(); strangers.clear(); known.clear(); at.known = at.here = false; for (const k of kids) { k.size = 0; k.cover = 0; k.colors = INK; }
      if (body) { body.dispose(); body = null; } if (few) for (let i = 0; i < 4; i++) few.hide(i); bare(); if (few) few.update(0);
    }
    function bare() { if (F) { F.mesh.count = B.count = 0; F.mesh.visible = B.visible = false; } }

    // ==================== small things that fly and pass ====================
    function ball(b) { if (bits.length >= BALLS - 10) bits.shift(); bits.push({ t: 0, life: 0.8, r: 0.06, vx: 0, vy: 0, vz: 0, g: GRAVITY, floor: 0, ...b }); }
    function burst(x, y, z, colors, n, push, r = [0.03, 0.08], more = {}) { for (let i = 0, m = Math.ceil(n * thin); i < m; i++) { const a = rnd(0, TAU), k = rnd(0.4, 1) * push; ball({ x: x + sin(a) * 0.1, y, z: z + cos(a) * 0.1, vx: sin(a) * k, vz: cos(a) * k, vy: rnd(0.7, 1.5) * push, r: rnd(...r), life: rnd(0.6, 1.1), c: pick(colors), ...more }); } }
    function mark(kind, x, z, r, life, more = {}) { if (marks.length > FLATS - 16) marks.shift(); marks.push({ kind, x, z, r, life, t: 0, seed: rnd(0, 40), a: 1, y: floorAt(x, z), ...more }); }

    // ==================== what happens ====================
    const number = id => (/^m[0-2]$/.test(id) ? Number(id[1]) : -1);
    function target(id) {
      if (id === 'monster') return at.here ? { x: at.x, y: at.y + 0.9, z: at.z, r: 1.3, tall: 2.35 + at.y, floor: floorAt(at.x, at.z) } : null;
      const k = kids[number(id)]; return k && k.size > 0.5 ? { x: k.x, y: k.y + 0.4, z: k.z, r: 0.55, tall: 1.15 + k.y, floor: 0 } : null;
    }
    const greys = on1 => ({ type: 'hit', on: on1.on, by: 'monster', dx: on1.dx, dz: on1.dz, x: on1.x, z: on1.z, color: WET[0], colors: WET });
    // The pistols' file is told what it knows how to play; what concerns the monster is played here.
    const view = { players: [], events: [] };
    function heard(game) {
      view.events = []; const list = Array.isArray(game.events) ? game.events : [];
      for (const e of list) safely(() => {
        if (e.type === 'shot') { if (!e.to || !e.from) return; stranger(game, e); view.events.push(e); }
        else if (e.type === 'miss') view.events.push(e);
        else if (e.type === 'hit') { if (e.on === 'monster' || number(e.on) >= 0) struck(e); else if (out() && Number.isFinite(e.x)) water.spray(e.x, e.y || 0.05, e.z, H.waterPaint.lively(e.colors || [e.color]), 9, 0, 0, 0.9); }
        else if (e.type === 'inked') { view.events.push(greys(e)); if (out()) splash(e.x, e.z, 0.7); }
        else if (!out()) return;
        else if (e.type === 'splash') splash(e.x, e.z, 1);
        else if (e.type === 'ink') throwInk(e);
        else if (e.type === 'land') landed(e);
        else if (e.type === 'come') arrive();
        else if (e.type === 'stage') stage(e.n);
        else if (e.type === 'pop') popped(number(e.id), e);
      });
      view.players = (game.players || []).concat([...strangers].map(([id, s]) => ({ id, shots: 9, colors: [s.color] })));
    }
    // Another member shoots: their doll is there already, as the hall has it; the pistol comes into its hand.
    function stranger(game, e) {
      if ((game.players || []).some(p => p.id === e.by)) return; if (!actors.peers || !actors.peers.has(e.by)) return; const s = strangers.get(e.by) || {}; s.till = clock + QUIET; s.color = e.color; strangers.set(e.by, s);
      if (!water.has(e.by)) water.join({ id: e.by, folk: false, remote: true, color: H.waterPlan.TEAM[hash(e.by) % H.waterPlan.TEAM.length] });
    }
    function company(game) {
      const list = game.players || []; for (const p of list) if (!water.has(p.id)) { water.join({ id: p.id, folk: !!p.folk }); known.add(p.id); } else known.add(p.id);
      for (const id of known) if (id !== 'me' && !list.some(p => p.id === id)) { water.part(id); known.delete(id); } for (const [id, s] of strangers) if (clock > s.till || !actors.peers.has(id)) { water.part(id); strangers.delete(id); }
    }
    function struck(e) {
      const colors = Array.isArray(e.colors) && e.colors.length ? [e.color || e.colors[0], ...e.colors.filter(c => c !== e.color)] : [e.color], i = number(e.on), list = H.waterPaint.lively(colors), l = hypot(e.dx || 0, e.dz || 0) || 1, dx = (e.dx || 0) / l, dz = (e.dz || 0) / l;
      if (i >= 0) { const k = kids[i]; k.cover = min(1, k.cover + 1 / (M.MINION.pops || 6)); k.colors = [list[0], k.colors === INK ? list[1] : k.colors[0]]; k.jolt = 1; if (out()) water.spray(k.x - dx * 0.3, k.y + 0.45, k.z - dz * 0.3, list, 10, -dx, -dz, 1); return; }
      if (!out() || !body || !at.here) return; const x = Number.isFinite(e.x) ? e.x : at.x - dx, z = Number.isFinite(e.z) ? e.z : at.z - dz, y = Number.isFinite(e.y) ? e.y : at.y + rnd(0.4, 1.4);
      // Out to the skin on the side it came from; a good deal of it flies back, and some of it to either side.
      const a = atan2(x - at.x, z - at.z), far = hypot(x - at.x, z - at.z) < 0.25, px = far ? at.x - dx : at.x + sin(a) * 1.05, pz = far ? at.z - dz : at.z + cos(a) * 1.05;
      body.splat({ x: px, y, z: pz, colors, dx, dz }); water.spray(px, y, pz, list, 15, -dx * 1.3, -dz * 1.3, 1.35); for (let n = 0; n < 5 * thin; n++) ball({ x: px, y, z: pz, vx: -dx * rnd(0.8, 2.6) + rnd(-1.5, 1.5), vy: rnd(1.2, 3.6), vz: -dz * rnd(0.8, 2.6) + rnd(-1.5, 1.5), r: rnd(0.024, 0.052), life: rnd(0.5, 0.9), c: pick(list), stain: n < 2 });
    }
    function splash(x, z, big) { if (!Number.isFinite(x) || !Number.isFinite(z)) return; mark(FLAT.splash, x, z, 0.85 * big, 5.5); burst(x, 0.08, z, INK, 12 * big, 2.1, [0.022, 0.055]); }
    function throwInk(e) {
      if (!e.to || !Number.isFinite(e.to.x) || !Number.isFinite(e.to.z)) return;
      if (body) body.spit(); const f = e.from || {}, a = body && at.here ? body.mouth(new THREE.Vector3()) : new THREE.Vector3(f.x, (f.y || 0) + 0.8, f.z); inks.push({ x0: a.x, y0: a.y, z0: a.z, x: e.to.x, z: e.to.z, t: 0, all: max(0.2, Number(e.t) || M.INK.t) }); if (inks.length > 6) inks.shift();
      burst(a.x, a.y, a.z, INK, 6, 1.1, [0.03, 0.06]);
    }
    function landed(e) {
      const x = Number.isFinite(e.x) ? e.x : at.x, z = Number.isFinite(e.z) ? e.z : at.z, near = clamp(1.25 - hypot(x - me.x, z - me.z) / 16, 0.15, 1); if (body) body.jolt(1.5); if (!reduced) shake = near;
      mark(FLAT.ring, x, z, 3.0, 0.7); mark(FLAT.ring, x, z, 1.9, 0.5); for (let i = 0, n = 16 * thin; i < n; i++) { const a = i / n * TAU + rnd(-0.1, 0.1); ball({ x: x + sin(a) * 1.0, y: 0.06 + floorAt(x, z), z: z + cos(a) * 1.0, vx: sin(a) * rnd(1.2, 2.6), vy: rnd(1.0, 2.6), vz: cos(a) * rnd(1.2, 2.6), r: rnd(0.025, 0.065), life: rnd(0.4, 0.7), c: pick(CLOD) }); }
    }
    // Out of the water: a fountain behind the wall.
    function arrive() { const z = -SHORE - 1.3; burst(0, 0.5, z, [FOAM, '#bfe9f2', '#7fd0dc'], 34, 3.6, [0.06, 0.16], { floor: -0.5, life: 1.3 }); }
    function stage(n) { if (!body || !at.here) return; body.jolt(1); burst(at.x, at.y + 1.2, at.z, INK, n === 2 ? 20 : 12, 2.4, [0.05, 0.11]); mark(FLAT.ring, at.x, at.z, 2.6, 0.6); }
    function popped(i, e) { const k = kids[i]; if (!k) return; const list = H.waterPaint.lively(k.colors); burst(k.x, k.y + 0.35, k.z, list, 18, 2.3, [0.03, 0.085]); water.blot(k.x, k.z, list[0], list[1], 1); k.size = 0; k.cover = 0; k.colors = INK; k.late = 0.2; }

    // ==================== every picture ====================
    // Far out it comes to and fro, always nearer: now its back and eyes are over the water, now only a shadow and bubbles. The water is where the picture of the sea has it as seen from the green.
    const SEA0 = -SHORE - 62, SEA1 = -SHORE - 14, level = z => lerp(-1.1, 0.62, (z - SEA0) / (SEA1 - SEA0));
    function coming(game, dt) {
      const all = game.gather || rules.gather, k = clamp(game.age / all, 0, 1), left = all - game.age, z = lerp(SEA0, SEA1, smooth(k * 1.04)), x = (1 - k) * 15 * sin(game.age * 0.085 + 1) + 2.5 * sin(game.age * 0.31) + M.SEA.x, y = level(z), size = lerp(2.5, 1.55, k); seaTime += dt;
      // (up for nine seconds, under for four; before it leaps it goes down for good)
      const beat = (game.age + 3) % 13, up = smooth(min(beat, 9 - beat) / 1.3) * smooth((left - 2.2) / 1.2), high = lerp(-1.75, -0.86, up) * size + 0.05 * size * sin(clock * 2.1), nx = x - at.x;
      at.x = x; at.z = z; at.y = y; at.here = false; body.visible = up > 0.01; body.water = y; body.group.position.set(x, y + high, z); body.group.scale.setScalar(size); const to = heading(x, z, 0, 2) + clamp(at.known ? -nx / max(dt, 0.01) * 0.10 : 0, -0.6, 0.6); at.yaw = at.known ? at.yaw + turnTo(to, at.yaw) * min(1, dt * 1.5) : to; at.known = true; body.group.rotation.y = at.yaw;
      body.pose({ squash: 0, mood: 'coming', look: { x: me.x, z: me.z, y: 1 }, stage: 1, done: 0, t: clock });
      put(FLAT.deep, x, y - 0.02, z, 2.6 * size, 0, 0, 1, 1.5); if (sank !== up > 0.5) { sank = up > 0.5; for (let i = 0; i < 3; i++) mark(FLAT.ring, x + rnd(-1, 1), z + rnd(-1, 1), 3.5 * size, 1.4 + i * 0.4, { y: y + 0.01 }); burst(x, y + 0.1, z, [FOAM, '#cfeff5'], 14, 2.6, [0.08, 0.20], { floor: y - 0.1 }); }
      if (seaTime > 0.11 / thin) { seaTime = 0; const a = rnd(0, TAU), r = rnd(0.2, 1.9) * size; ball({ x: x + sin(a) * r, y: y - 0.05, z: z + cos(a) * r * 0.7, vy: rnd(0.25, 0.7), g: 0, r: rnd(0.05, 0.17) * lerp(1.5, 1, k), life: rnd(0.5, 1.2), c: FOAM, pops: true, floor: -9 }); if (Math.random() < 0.10) mark(FLAT.ring, x + sin(a) * r, z + cos(a) * r, 1.6 * size, 1.3, { y: y + 0.01 }); }
    }
    function here(game, m, dt) {
      const jump = !at.here || hypot(m.x - at.x, m.z - at.z) > 4, x0 = at.x, z0 = at.z; if (jump && !at.here) sank = true; at.x = m.x; at.y = m.y || 0; at.z = m.z; at.here = true; at.known = true;
      // Whom it looks at: the nearest of those who are there, me before all others.
      let who = null, least = 13; for (const p of game.players || []) { if (p.here === false || !Number.isFinite(p.x)) continue; const d = hypot(p.x - m.x, p.z - m.z) - (p.id === 'me' ? 2 : 0); if (d < least) { least = d; who = p; } } if (!who) who = { x: me.x, z: me.z };
      const hop = m.hop != null, to = hop ? m.yaw : heading(m.x, m.z, who.x, who.z), mood = m.mood === 'coming' || !m.mood ? 'rest' : m.mood; at.yaw = jump ? (Number.isFinite(to) ? to : 0) : at.yaw + turnTo(to, at.yaw) * min(1, dt * (hop ? 9 : 2.6));
      // (the game's squash is -1 flat and 1 long; the body's pose is the other way round)
      let squash = Number.isFinite(m.squash) ? -clamp(m.squash, -1, 1) : 0; if (hop && !Number.isFinite(m.squash)) squash = -0.55 * sin(m.hop * PI) ** 0.7 * (1 - 0.5 * m.hop); body.visible = mood !== 'gone'; body.water = null; body.group.scale.setScalar(1); body.group.position.set(at.x, at.y, at.z); body.group.rotation.y = at.yaw;
      body.pose({ squash, mood, look: { x: who.x, z: who.z, y: 0.9 }, stage: game.stage || 1, done: game.done || 0, t: clock, me: { x: me.x, y: me.y || 0, z: me.z } });
      if (body.visible) shade(at.x, at.y, at.z, 1.75, squash);
    }
    // What lies under it: dark and close while it stands, pale and wide the higher it is.
    function shade(x, y, z, r, squash = 0) { const f = floorAt(x, z), up = max(0, y - f), a = 1 / (1 + up * 0.55); put(FLAT.shade, x, f + 0.014, z, r * (1 + 0.10 * up + 0.12 * squash), 0, 0, a); }
    function children(game, dt) {
      const list = (game && game.minions) || []; kids.forEach((k, i) => {
        const m = list.find(o => o.id === 'm' + i) || list[i], is = !!m && m.on !== false && Number.isFinite(m.x) && !last; k.late = max(0, (k.late || 0) - dt); if (is && !k.late) { const vx = m.x - k.x, vz = m.z - k.z; if (k.size < 0.02) { k.yaw = heading(m.x, m.z, me.x, me.z); if (out()) burst(m.x, 0.2, m.z, INK, 8, 1.4, [0.03, 0.06]); } else if (hypot(vx, vz) > 0.002) k.yaw += turnTo(atan2(-vx, -vz), k.yaw) * min(1, dt * 6); k.vy = ((m.y || 0) - k.y) / max(dt, 1e-3); k.x = m.x; k.y = m.y || 0; k.z = m.z; }
        k.size = clamp(k.size + (is && !k.late ? dt : -dt) / 0.25, 0, 1); if (!is && !k.size) k.cover = 0; k.jolt = ease(k.jolt || 0, 0, 0.35, dt); if (k.size < 0.01) { few.hide(i); return; }
        const s = smooth(k.size), ground = k.y < 0.05; few.set(i, { x: k.x, y: k.y, z: k.z, yaw: k.yaw, size: (M.MINION.r || 0.38) * 0.92 * s, squash: clamp((ground ? 0.25 : 0) - abs(k.vy) * 0.10, -0.6, 0.4) + 0.9 * k.jolt * sin(clock * 30), cover: k.cover, colors: k.colors, fright: k.cover * 0.8 }); shade(k.x, k.y, k.z, 0.58 * s);
      });
    }
    let drawn = 0;
    function put(kind, x, y, z, r, how, seed, a, long = 1) { if (drawn >= FLATS) return; X.makeScale(r * long, 1, r); X.setPosition(x, y, z); F.mesh.setMatrixAt(drawn, X); F.how.setXYZW(drawn, kind, how, seed, a); drawn++; }
    function flying(dt) {
      for (const i of inks) { i.t += dt; const k = min(1, i.t / i.all); put(FLAT.mark, i.x, floorAt(i.x, i.z) + 0.02, i.z, M.INK.hit * 1.1, k, 0, smooth(i.t / 0.15)); } inks = inks.filter(i => i.t < i.all);
      for (const m of marks) { m.t += dt; put(m.kind, m.x, m.y + 0.016, m.z, m.r, min(1, m.t / m.life), m.seed, m.a); } marks = marks.filter(m => m.t < m.life);
      for (const b of bits) { b.t += dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.floor + b.r * 0.4) { if (b.stain && b.floor === 0 && abs(b.x) < H.village.site.W / 2 - 1 && abs(b.z) < SHORE - 1) water.blot(b.x, b.z, b.c, b.c, b.r * 7); b.t = 99; } } bits = bits.filter(b => b.t < b.life);
      let n = 0; const one = (x, y, z, r, c, long = 1) => { if (n >= BALLS) return; const s = way.length(); if (s > 1e-3 && long > 1.02) q.setFromUnitVectors(UP, way.divideScalar(s)); else q.identity(); X.compose(v.set(x, y, z), q, w.set(r, r * long, r)); B.setMatrixAt(n, X); B.setColorAt(n, C.set(c)); n++; };
      for (const i of inks) {
        const arc = 0.7 + 0.13 * hypot(i.x - i.x0, i.z - i.z0), p = k => { k = clamp(k, 0, 1); return [lerp(i.x0, i.x, k), lerp(i.y0, 0.1, k) + 4 * arc * k * (1 - k), lerp(i.z0, i.z, k)]; }, k = i.t / i.all; if (k > 1) continue;
        // a fat drop, wobbling, and three small ones after it
        for (let j = 3; j >= 0; j--) { const a = p(k - j * 0.045), b = p(k - j * 0.045 + 0.02); if (k - j * 0.045 < 0) continue; way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const r = j ? 0.105 - j * 0.020 : 0.185 * smooth(i.t / 0.12 + 0.3); one(a[0], a[1], a[2], r * (1 + (j ? 0 : 0.09 * sin(clock * 24))), INK[j ? 2 : 1], j ? 1.5 : 1.42 - 0.16 * sin(clock * 24)); }
      }
      for (const b of bits) { way.set(b.vx, b.vy, b.vz); const fast = way.length(), k = b.t / b.life; one(b.x, b.y, b.z, b.r * (b.pops ? smooth(k * 5) * (k > 0.92 ? 1.25 : 1) : smooth((1 - k) * 5)), b.c, b.pops ? 1 : 1 + min(0.45, fast * 0.06)); }
      if (warm > 0 && !n) { B.setMatrixAt(0, X.makeScale(0, 0, 0)); n = 1; } B.count = n; B.visible = n > 0; if (n) { B.instanceMatrix.needsUpdate = true; B.instanceColor.needsUpdate = true; }
    }
    function update(dt, game = null) { safely(() => play(dt, game)); }      // (nothing in here is to stop the hall)
    function play(dt, game) {
      if (gone) return; dt = clamp(dt || 0, 0, 0.1); clock += dt; drawn = 0; if (!on && !last && !runner && !bits.length && !marks.length) { if (F && F.mesh.visible) bare(); if (water.busy) water.update(dt, null); return; }
      if (game && !last) { company(game); heard(game); } else view.events = [];
      water.update(dt, game && !last ? view : null);
      if (!F) return; if (!out()) { if (last) ending(dt); return; } F.time.value = clock % 600; if (world.sky && world.sky.tint) F.tint.value.fromArray(world.sky.tint); else F.tint.value.set(1, 1, 1);
      if (body) {
        if (last) ending(dt);
        else if (game && game.phase === 'coming') coming(game, dt);
        else if (game && game.phase === 'here' && game.monster) here(game, game.monster, dt);
        else if (!game || !game.monster || game.phase !== 'won') { body.visible = false; at.here = false; }
      }
      children(last ? null : game, dt); run(dt); flying(dt); few.update(dt, warm > 0);
      // The ground trembles, and dies away.
      if (shake > 0) { shake = max(0, shake - dt / 0.45); world.scene.position.y = shake > 0 ? 0.040 * shake * shake * sin(shake * 34) : 0; }
      if (warm > 0) { if (!drawn) put(0, 0, -5, 0, 0.001, 0, 0, 0); warm--; } F.mesh.count = drawn; F.mesh.visible = drawn > 0; if (drawn) { F.mesh.instanceMatrix.needsUpdate = true; F.how.needsUpdate = true; }
    }

    // ==================== the end ====================
    function end(how) {
      if (last && how) return last.promise; if (!on) return Promise.resolve(); inks = []; water.ring(null);
      if (!how || !body || !at.known) { water.end(null); clear(); return Promise.resolve(); }
      const l = last = { how, t: 0, popped: false, leapt: 0, from: { x: at.x, y: at.y, z: at.z }, done: null }; l.promise = new Promise(done => { l.done = done; });
      for (let i = 0; i < 3; i++) if (kids[i].size > 0.3) popped(i);
      if (how === 'won') body.burst(({ colors }) => pop(l, H.waterPaint.lively(colors).concat(colors))); else water.end(null);
      return l.promise;
    }
    const cheer = () => water.end({ board: [...known].map(id => ({ id, place: 1 })) });
    // It bursts: a fountain of every colour it has been given, a rain of them on the grass, and where it was there is something very small.
    function pop(l, colors) {
      if (l !== last || l.popped) return;
      l.popped = true; l.t = 0; cheer(); const { x, y, z } = at; if (out()) {
        for (let i = 0, n = 112 * (reduced ? 0.5 : 1); i < n; i++) { const a = rnd(0, TAU), k = rnd(0.3, 1), e = rnd(0.15, 1.35), p = rnd(3.2, 6.6); ball({ x: x + sin(a) * 0.5 * k, y: y + rnd(0.3, 1.5), z: z + cos(a) * 0.5 * k, vx: sin(a) * cos(e) * p, vy: sin(e) * p * 1.05, vz: cos(a) * cos(e) * p, r: 0.035 + 0.10 * Math.random() ** 2, life: rnd(1.0, 1.9), c: colors[i % colors.length], stain: i % 5 === 0 }); }
        mark(FLAT.ring, x, z, 4.4, 0.8); mark(FLAT.ring, x, z, 2.8, 0.55); if (!reduced) shake = 0.8;
      }
      // (past the bench by the sea)
      runner = { t: -0.55, k: 0, path: [[x, z], ...(hypot(x, z + 6.3) > 2.5 && z > -6.3 ? [[clamp(x * 0.35, -1.4, 1.4), -5.2], [0, -7.2]] : []), [0, -11.5], [1.9, -14.3], [1.9, -SHORE - 3]], x, z, yaw: 0, y: 0, colors: colors.slice(0, 2) };
    }
    // The tiny one: pops up out of the last splash, looks round in alarm and is off, hop by hop, over the wall and into the sea.
    function run(dt) {
      const r = runner; if (!r) return; r.t += dt; if (r.t < 0) { few.hide(3); return; } const pace = 3.1, step = 0.30; if (r.t < 0.8) { const s = smooth(r.t / 0.18); few.set(3, { x: r.x, y: 0, z: r.z, yaw: heading(r.x, r.z, me.x, me.z) + 0.5 * sin(r.t * 14), size: 0.17 * s, squash: 0.5 * cos(r.t * 18) * (1 - r.t), cover: 0, fright: 1 }); shade(r.x, 0, r.z, 0.26 * s); return; }
      const to = r.path[r.k + 1]; if (!to) { few.hide(3); runner = null; return; } const d = hypot(to[0] - r.x, to[1] - r.z), wall = SHORE, over = r.z < -wall + 1.6, go = min(d, pace * dt); if (d < 0.05) { r.k++; return; }
      r.x += (to[0] - r.x) / d * go; r.z += (to[1] - r.z) / d * go; r.yaw += turnTo(heading(r.x, r.z, ...to), r.yaw) * min(1, dt * 12); const h = (r.t % step) / step; let y = 0.16 * 4 * h * (1 - h); if (over) { const u = clamp((-r.z - wall + 1.6) / 4.4, 0, 1); y = 4 * 1.5 * u * (1 - u) - 0.5 * u; if (u > 0.96 && !r.wet) { r.wet = true; burst(r.x, 0, r.z, [FOAM, '#bfe9f2'], 16, 2.4, [0.04, 0.10], { floor: -0.6 }); } }
      few.set(3, { x: r.x, y, z: r.z, yaw: r.yaw, size: 0.17, squash: over ? -0.3 : 0.5 - 1.1 * sin(h * PI), cover: 0, fright: 1 }); if (!over) shade(r.x, y, r.z, 0.24);
    }
    function ending(dt) {
      const l = last; l.t += dt; if (!out()) { if (l.how === 'won' && !l.popped && l.t > H.monsterBody.SWELL) { l.popped = true; l.t = 0; cheer(); } }
      else if (l.how === 'won') { if (!l.popped) { body.visible = true; body.group.position.set(at.x, at.y = ease(at.y, floorAt(at.x, at.z), 0.3, dt), at.z); body.pose({ mood: 'hiccup', look: { x: me.x, z: me.z }, stage: 3, done: 1, t: clock, me: { x: me.x, y: me.y || 0, z: me.z } }); if (!l.popped) shade(at.x, at.y, at.z, 1.75); } if (l.popped) body.visible = false; at.here = !l.popped; }
      else {
        // Full and pleased with itself. Then one leap to the shore and one into the water.
        const legs = [[1.9, 1.35, [0, -8.6]], [3.5, 1.1, [0, -SHORE - 3.4]]], g = legs[l.leapt]; let squash = 0.16 * sin(l.t * 15), mood = 'glad'; if (g && l.t >= g[0]) {
          const k = min(1, (l.t - g[0]) / g[1]), d = hypot(g[2][0] - l.from.x, g[2][1] - l.from.z), end1 = l.leapt ? -1.6 : 0; mood = 'hop'; squash = -0.5 * sin(k * PI); at.x = lerp(l.from.x, g[2][0], k); at.z = lerp(l.from.z, g[2][1], k); at.y = lerp(l.from.y, end1, k) + 4 * k * (1 - k) * (1.3 + 0.17 * d); at.yaw += turnTo(heading(l.from.x, l.from.z, ...g[2]), at.yaw) * min(1, dt * 8);
          if (k >= 1) { l.from = { x: at.x, y: at.y, z: at.z }; if (l.leapt) arrive(); else landed({ x: at.x, z: at.z }); l.leapt++; }
        } else if (g && l.t > g[0] - 0.3) squash = 0.7; else if (!g) mood = 'gone';
        if (!l.leapt && l.t < 1.6) at.yaw += turnTo(heading(at.x, at.z, me.x, me.z), at.yaw) * min(1, dt * 5);
        at.here = !!g; body.visible = !!g; body.group.position.set(at.x, at.y, at.z); body.group.rotation.y = at.yaw; body.pose({ squash, mood, look: { x: me.x, z: me.z }, stage: 1, done: 0, t: clock, me: { x: me.x, y: me.y || 0, z: me.z } }); if (g) shade(at.x, at.y, at.z, 1.75);
      }
      if ((l.how === 'won' && l.popped && l.t > 5) || (l.how !== 'won' && l.t > 5.2)) { const rest = [bits, marks, runner]; clear(); [bits, marks, runner] = rest; on = false; }
    }

    // ==================== a finger on it ====================
    function hit(h, e) {
      if (!out()) return null; const o = caster.ray.origin, d = caster.ray.direction;
      if (e && Number.isFinite(e.clientX)) { const b = R.domElement.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); caster.setFromCamera(ndc, world.camera); }
      else if (h && Number.isFinite(h.x) && Number.isFinite(h.z)) { o.copy(world.camera.position); d.set(h.x, h.kind === 'floor' ? 0 : 0.6, h.z).sub(o).normalize(); } else return null;
      const gap = (x, y, z) => { v.set(x, y, z).sub(o); const t = v.dot(d); return t < 0 ? 99 : Math.sqrt(max(0, v.lengthSq() - t * t)); };
      for (let i = 0; i < 3; i++) { const k = kids[i]; if (k.size > 0.5 && gap(k.x, k.y + 0.4, k.z) < 0.55) return 'm' + i; } return at.here && !last && gap(at.x, at.y + 0.9, at.z) < 1.25 ? 'monster' : null;
    }

    return {
      enter, leave, begin, update, end, hit, vivid: water.vivid, ring: id => water.ring(id), kick: () => water.kick(), arm(is) { armed = !!is; water.hold('me', armed); if (!armed) water.wash('me'); },
      get near() { return out() && at.here && hypot(at.x - me.x, at.z - me.z) < NEAR ? { x: at.x, y: at.y + 0.95, z: at.z } : null; }, get body() { return body; }, get water() { return water; },
      get busy() { return on || !!last || !!runner || bits.length > 0 || marks.length > 0 || water.busy; },
      get cost() { const c = water.cost; if (!root.visible) return c; root.traverse(o => { if (!o.isMesh || !o.visible) return; const n = o.isInstancedMesh ? o.count : 1; if (n) { c.calls++; c.triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * n; } }); return c; },
      dispose() { if (gone) return; clear(); gone = true; water.dispose(); if (few) few.dispose(); H.dispose(root); if (F) { F.mesh.dispose(); B.dispose(); } },
    };
  }
})(window.Hall);
