// Hall.skyAir — what is in the air under the changing sky (2026-12-27): a shower with the sun
// out, and cherry blossom on the wind. Needs hall-core.js and hall-sky-plan.js, which says when
// there is how much of it. Used by js/hall-world.js in the garden and the village.
//
// Hall.skyAir.create({ THREE, own, reduced }) -> air
//      own(thing): the room's way of freeing things · reduced: neither falls
//   air.group                         to be put into the scene
//   air.update(dt, state, eye, me)    each frame. state: Hall.sky.at(), or null: nothing falls · eye: not needed, the
//                                     shader knows the camera · me: { x, z } where my doll is, or null
//   air.dispose()
//
// HOW. Nothing is moved here: a drop or a petal is a number between 0 and 1, and the shader says
// where it is at this moment, in a box that goes along with the camera. The box is laid over the
// world like a tile, so whoever walks passes the drops and does not carry them along.
// Everything comes round after TURN seconds, to the same place: the clock never grows, and there
// is no jump. One draw call for the rain with its rings on the ground, one for the petals, and
// none while there is none.
//
// It is to be pretty and never in the way: nothing within NEAR metres of the camera, no petal
// between it and my doll, and less of it towards the edge of the box. What comes down on a roof
// goes on behind it: the houses hide it.
//
// COLOURS. Drawn after the tint of the evening (Hall.sky.TINT_AT), so state.tint is worked in here.
"use strict";
(function (H) {
  const TURN = 120;                          // seconds until everything is as it was
  const BOX = [15, 7.5, 15];                 // metres: how far round the camera, and how high
  const NEAR = [2.4, 3.4];                   // rain, petals
  const DROPS = 520, RINGS = 60, PETALS = 230;
  const FAST = [6.2, 7.6], SLOW = [0.34, 0.58];      // metres a second: rain, petals
  const PUDDLE = 9.4;                        // across: the rings are round my doll, where the ground is even
  const AFTER = 20;                          // renderOrder

  H.skyAir = { create };

  // A tile of the world that is before the camera: more of the box lies ahead of it than behind.
  const COMMON = `uniform float turn, much; uniform vec3 me; varying vec2 p; varying vec3 kind; varying float shown;
    const vec3 box = vec3(${BOX.map(n => n.toFixed(2)).join()});
    float hash(float n) { return fract(sin(n) * 43758.5453); }
    float lap(float n, float rounds) { return n > rounds - .5 ? n - rounds : n; }        // (mod(n, n) is n and not 0 on some chips)
    vec3 ahead() { vec3 f = -vec3(viewMatrix[0][2], 0., viewMatrix[2][2]); return cameraPosition + f / max(length(f), .2) * box.x * .36; }
    vec2 tile(vec2 at, vec2 about, float wide) { return about + mod(at - about + wide * .5, wide) - wide * .5; }
    // Softly less towards the edge of the box and before the camera.
    float place(vec3 w, vec2 about, float near) { return smoothstep(.5, .34, length(w.xz - about) / box.x) * smoothstep(near, near + 1.3, distance(w, cameraPosition)); }
  `;
  const RAIN = `attribute vec4 seed; ${COMMON}
    void main() {
      p = position.xy * 2.; kind = vec3(seed.w, 0., 0.); vec3 w; shown = 0.;
      if (seed.w >= 0.) {
        // A streak: along its way, and turned to the camera. Never thinner than what a screen can show.
        vec2 about = ahead().xz; float rounds = floor(mix(${(TURN * FAST[0] / BOX[1]).toFixed(1)}, ${(TURN * FAST[1] / BOX[1]).toFixed(1)}, seed.w)), t = seed.y + turn * rounds, down = fract(t), n = lap(floor(t), rounds);
        vec3 way = normalize(vec3(.09, -1., .05)); float high = box.y * (1. - down);
        w = vec3(0., high, 0.); w.xz = tile(vec2(hash(seed.x * 91.7 + n * 1.37), hash(seed.z * 57.3 + n * 2.11)) * box.x + way.xz * box.y * down, about, box.x);
        vec3 to = w - cameraPosition; float far = length(to); vec3 side = normalize(cross(way, to) + vec3(1e-4, 0., 0.));
        shown = place(w, about, ${NEAR[0].toFixed(2)}) * smoothstep(0., .5, high) * smoothstep(0., .05, down) * step(seed.x, much) * mix(.55, 1., seed.z); kind.y = 1.;
        w += way * p.y * mix(.17, .32, seed.x) + side * p.x * max(.009, far * .0024);
      } else {
        // A ring on the ground, each time in another place.
        float rounds = floor(mix(105., 150., seed.x)), t = seed.y + turn * rounds, k = fract(t), n = lap(floor(t), rounds);
        w = vec3(0., .035, 0.); w.xz = tile(vec2(hash(seed.x * 33.1 + n * 1.93), hash(seed.z * 71.9 + n * 2.71)) * ${PUDDLE.toFixed(1)}, me.xz, ${PUDDLE.toFixed(1)});
        shown = place(w, me.xz, ${NEAR[0].toFixed(2)}) * me.y * step(seed.x, much); kind = vec3(-1., 0., k); w.xz += p * mix(.05, .17, sqrt(k));
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (shown < .004) gl_Position = vec4(0., 0., 2., 1.);
    }`;
  // The sun is out: a drop is a bright thread that glitters now and then, blue at its rim so that it can be seen before white, too.
  const RAIN_LOOK = `uniform vec3 tint; uniform float turn; varying vec2 p; varying vec3 kind; varying float shown;
    void main() {
      float a; vec3 c;
      if (kind.y > .5) {
        float s = 1. - abs(p.x), end = smoothstep(1., .1, abs(p.y + .25) / 1.25), glint = smoothstep(.93, 1., sin(6.28318 * turn * floor(mix(20., 58., kind.x)) + kind.x * 80.));
        a = smoothstep(0., .8, s) * end * (.62 + .38 * glint); c = mix(vec3(.55, .77, .97), vec3(1., 1., .96), clamp(smoothstep(.3, .8, s) * .8 + glint, 0., 1.));
      } else {
        float l = length(p), e = fwidth(l) * 1.2; a = smoothstep(.74 - e, .84, l) * smoothstep(1., .92 - e, l) * (1. - kind.z) * .85; c = mix(vec3(.62, .82, .96), vec3(1.), smoothstep(.80, .88, l));
      }
      a *= shown; if (a < .004) discard;
      gl_FragColor = sRGBTransferEOTF(vec4(c * tint, 1.)); gl_FragColor.a = a;
      #include <colorspace_fragment>
    }`;
  const BLOSSOM = `attribute vec4 seed; ${COMMON}
    void main() {
      p = position.xy * 2.; vec2 about = ahead().xz;
      float rounds = floor(mix(${(TURN * SLOW[0] / BOX[1]).toFixed(1)}, ${(TURN * SLOW[1] / BOX[1]).toFixed(1)}, seed.w) * 1.2), t = seed.y + turn * rounds, k = fract(t), n = lap(floor(t), rounds), life = ${TURN.toFixed(1)} / rounds;
      // It comes down, lies there for a moment and is gone.
      float down = min(1., k * 1.22), lies = smoothstep(.97, 1., down), secs = min(k, .82) * life, a = seed.x * 6.283, b = seed.z * 6.283;
      vec3 w = vec3(0., box.y * .62 * (1. - down) + .02, 0.);
      vec2 blown = vec2(.62, .2) * secs + vec2(sin(secs * 1.15 + a), cos(secs * .83 + b)) * .3;
      w.xz = tile(vec2(hash(seed.x * 91.7 + n * 1.37), hash(seed.z * 57.3 + n * 2.11)) * box.x + blown, about, box.x); w.y += sin(secs * 1.7 + b) * .07 * (1. - lies);
      // It tumbles about an axis of its own, slowly; on the ground it is flat.
      float roll = (secs * mix(.9, 1.7, seed.z) + a) * (seed.z > .5 ? 1. : -1.), lean = sin(secs * 1.3 + b) * .9;
      vec3 u = vec3(cos(roll), sin(lean) * .5, sin(roll)), v = vec3(-sin(roll) * sin(lean + 1.), cos(lean), cos(roll) * sin(lean + 1.));
      u = normalize(mix(u, vec3(cos(a), 0., sin(a)), lies)); v = normalize(mix(v, vec3(-sin(a), 0., cos(a)), lies)); v = normalize(v - u * dot(u, v));
      vec3 to = w - cameraPosition; float far = length(to);
      shown = place(w, about, ${NEAR[1].toFixed(2)}) * smoothstep(0., .06, k) * smoothstep(1., .93, k) * smoothstep(seed.w - .12, seed.w + .02, much);
      // Not between the camera and my doll: its face, and what I am looking at, stay free.
      if (me.y > 0.) { vec3 at = vec3(me.x, 1., me.z) - cameraPosition; float span = length(at), on = dot(to, at) / span; if (on < span + .3) shown *= smoothstep(.55, .95, length(to - at / span * on)); }
      kind = vec3(seed.x, abs(dot(normalize(cross(u, v)), to / far)), 0.);
      float size = mix(.058, .09, seed.z) * sqrt(shown); w += (u * p.x * .82 + v * p.y) * size + cross(u, v) * p.x * p.x * size * .35;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (shown < .01) gl_Position = vec4(0., 0., 2., 1.);
    }`;
  // One petal: narrow where it grew, round, with the small notch of a cherry's at the other end.
  const BLOSSOM_LOOK = `uniform vec3 tint; varying vec2 p; varying vec3 kind; varying float shown;
    void main() {
      float y = p.y * .5 + .5, wide = sqrt(max(0., y * (1.06 - y))) * 1.86 * mix(.62, 1., smoothstep(0., .6, y)), notch = (y - .84) * 1.5 - abs(p.x) * 1.3;
      float d = min(wide - abs(p.x), -notch), e = max(fwidth(d), .02), a = smoothstep(-e * .5, e * .5, d) * smoothstep(0., .4, shown); if (a < .01) discard;
      vec3 c = mix(vec3(.98, .62, .74), vec3(1., .86, .90), smoothstep(-.05, .62, y + abs(p.x) * .12)); c = mix(c, vec3(1., .965, .97), kind.x * .4); c *= mix(.93, 1.02, kind.y);
      gl_FragColor = sRGBTransferEOTF(vec4(min(c, 1.) * tint, 1.)); gl_FragColor.a = a * .96;
      #include <colorspace_fragment>
    }`;

  function create({ THREE, own = x => x, reduced }) {
    const group = new THREE.Group(), made = [], keep = x => { made.push(x); own(x); return x; };
    const u = { turn: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, me: { value: new THREE.Vector3() } };       // me.y: 1, or 0: there is nobody
    group.name = 'sky air';
    // Many squares in one: a seed each, w < 0 for the rings.
    function many(name, count, rings, vertexShader, fragmentShader) {
      const r = H.util.rng(count), square = keep(new THREE.PlaneGeometry(1, 1)), g = keep(new THREE.InstancedBufferGeometry()), seeds = new Float32Array((count + rings) * 4); g.index = square.index; g.setAttribute('position', square.getAttribute('position'));
      for (let i = 0; i < seeds.length; i++) seeds[i] = i % 4 === 3 && i >= count * 4 ? -1 : r();
      g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count + rings;
      const much = { value: 0 }, mesh = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ name, uniforms: { ...u, much }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
      mesh.name = name; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = AFTER; mesh.visible = false; group.add(mesh);
      return { mesh, much };
    }
    let rain = null, petals = null;
    return {
      group, get turn() { return u.turn.value; }, set turn(n) { u.turn.value = n; },          // (how far they have fallen, 0…1: js/hall-backdrop.js)
      update(dt, state, eye, me) {
        const wet = (!reduced && state && state.rain) || 0, blown = (!reduced && state && state.petals) || 0;
        if (wet > 0.01 && !rain) rain = many('sky rain', DROPS, RINGS, RAIN, RAIN_LOOK);
        if (blown > 0.01 && !petals) petals = many('sky petals', PETALS, 0, BLOSSOM, BLOSSOM_LOOK);
        if (rain) { rain.mesh.visible = wet > 0.01; rain.much.value = wet; } if (petals) { petals.mesh.visible = blown > 0.01; petals.much.value = blown * 1.14; }
        if (wet <= 0.01 && blown <= 0.01) return;
        u.turn.value = (u.turn.value + Math.min(dt || 0, 0.25) / TURN) % 1; u.tint.value.fromArray(state.tint); u.me.value.set(me ? me.x : 0, me ? 1 : 0, me ? me.z : 0);
      },
      dispose() { group.removeFromParent(); for (const x of made) x.dispose(); made.length = 0; rain = petals = null; },
    };
  }
})(window.Hall);
