// Hall.gardenLife — what moves in the garden besides its visitors (2026-12-24):
// butterflies that flutter from flower to flower, small birds that sit in the
// trees and look about, a petal coming down now and then, and the gentle light
// when a plant has grown. Needs hall-core.js and hall-garden-plan.js; the
// garden as a whole is described in the latter.
//
//   const life = Hall.gardenLife.create({ THREE, reduced });      scene.add(life.root)
//   life.set(spots, site)   [{ plant, bloom: { x, y, z, r }, perches: [{ x, y, z }] }], the grown plants of this
//                        zone, in the world (Hall.plants.spots()). Again whenever one is added or grows: nobody
//                        jumps, they fly on to where they belong now. []: one butterfly takes a walk
//                        over the beds and rounds of site (Hall.gardenPlan.site(zone); the garden's without it)
//   life.burst({ x, y, z, colors, kind })
//                        'grow' a glimmer and a few leaves · 'bloom' petals in the colours that were poured,
//                        opening softly round (x, y, z) and sinking, in light that lingers; 1.8 s either way
//   life.onSound = (name, x, z) => {}      names of Hall.sound: 'bird' it sings · 'sprout', 'bloom' with a burst.
//                        How loud that is from where I stand is for the caller to say
//   life.lively          true while a burst is in the air: worth every frame
//   life.update(dt, { camera, wall })      wall = Date.now()
//   life.root taken out of the scene and put back (another zone): all begin anew, none flies over from there
//   life.dispose()
//
// EVERYBODY SEES THE SAME ONES WITHOUT A MESSAGE. Where a butterfly or a bird is
// follows from the clock, its number and the plants alone (place): time is cut
// into turns, each has one place to sit, and at the end of a turn it flies to the
// next. When the plants change, only what is left of the way from the old place
// to the new one is this screen's own. Petals and light are everybody's own.
//
// COST. Four draw calls at most: butterflies (one instance per wing), birds (one
// each; head and wings are turned in the shader), petals and leaves, light.
// Nothing is allocated from frame to frame.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth, ease, turnTo } = H.util;
  const FLIES = 6, BIRDS = 4;              // at most
  const PETALS = 72, LIGHTS = 40;          // in the air at once
  const TURN = 15, BIRD_TURN = 38;         // seconds from one place to the next, the first of them; the others take a little longer
  const NEAR = 5, STAY = 6;                // a butterfly visits so many neighbours, for so many turns, then moves on
  const BLOOM = 1.8;                       // seconds of a burst
  const SEEN = 16;                         // m from the camera: further off no petal is worth falling
  const SHEDS = { cherry: null, blossom: null, rainbow: null, camelliatree: null, zelkova: '#a9cf6e' };      // trees that lose one now and then; a colour, or that of their flowers

  // Wings, bright: they are looked at against grass and leaves.
  const WINGS = [0x74c4ff, 0xffd95e, 0xffa3bd, 0xc6a8f7, 0xfff3e2, 0xffb878];
  const COATS = [0x6fb4ea, 0xf7bd5a, 0xf59c8c, 0x8fcfa6];      // birds
  const TALL = { tulip: 0.070, lavender: 0.050, clover: 0.04 };      // m from the middle of a flower up to where one can sit; the others are flat
  const LEAVES = ['#8fcb5c', '#a9db72', '#74b84e'];

  H.gardenLife = { create };

  // A number 0…1 out of three: the same on every screen.
  function pick(a, b, c) {
    let h = Math.imul(a + 1, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c + 7, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1540483477); h = Math.imul(h ^ (h >>> 15), 668265263); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------- shapes ----------
  // The right wing pair of a butterfly with half its body, flat, 1 = its span to
  // that side; it looks toward -z. White inside, a darker hem: the instance gives
  // the colour. No shape lies on another, so nothing flickers from afar.
  function wing(THREE) {
    const pos = [], col = [];
    const pair = (cx, cz, rim) => {
      const at = i => rim[(i + rim.length) % rim.length], inner = p => [cx + (p[0] - cx) * 0.74, cz + (p[1] - cz) * 0.74], v = (x, z, g, y = 0) => { pos.push(x, y, z); col.push(g, g * 0.97, g * 0.95); };
      for (let i = 0; i < rim.length; i++) {
        const a = at(i), b = at(i + 1), p = inner(a), q = inner(b);
        v(cx, cz, 1); v(...p, 0.96); v(...q, 0.96);
        v(...p, 0.60); v(...a, 0.50); v(...b, 0.50); v(...p, 0.60); v(...b, 0.50); v(...q, 0.60);
      }
    };
    const oval = (cx, cz, rx, rz, turn, n = 12) => Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU, k = 1 + 0.10 * Math.cos(a), x = Math.cos(a) * rx * k, z = Math.sin(a) * rz * k; return [cx + x * Math.cos(turn) - z * Math.sin(turn), cz + x * Math.sin(turn) + z * Math.cos(turn)];
    });
    pair(0.50, -0.27, oval(0.50, -0.27, 0.49, 0.33, -0.52)); pair(0.40, 0.27, oval(0.40, 0.27, 0.36, 0.25, 0.62));
    const s = H.sculpt(THREE); s.ball(0, 0, -0.04, 0.050, 0.055, 0.30, 0x8a6a58, { seg: 8 }); s.ball(0, 0.02, -0.36, 0.070, 0.070, 0.070, 0x8a6a58, { seg: 8 });
    s.tube([[0.02, 0.04, -0.40], [0.10, 0.12, -0.55], [0.17, 0.12, -0.64]], 0.014, 0x8a6a58, { seg: 4, along: 4 });
    const body = s.geometry(), flat = body.toNonIndexed(), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...flat.attributes.position.array], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([...col, ...flat.attributes.color.array], 3));
    body.dispose(); flat.dispose(); return g;
  }
  // A small round bird, 0.2 high, its feet at y 0, looking toward -z. `part`: x =
  // what the shader turns (0 body, 1 head, 2 a wing held out sideways, -2 the
  // other), y = how much of the bird's own colour it takes.
  const NECK = [0, 0.112, -0.030], SHOULDER = [0.060, 0.108, -0.012];
  function bird(THREE) {
    const s = H.sculpt(THREE), parts = []; let n = 0;
    const put = (part, own, f) => { f(); const now = s.geometry(), many = now.attributes.position.count; now.dispose(); for (; n < many; n++) parts.push(part, own); };
    const CREAM = 0xfff3e0, WHITE = 0xffffff;
    put(0, 1, () => { s.ball(0, 0.083, 0.012, 0.073, 0.068, 0.090, WHITE, { rx: 0.20, seg: 16 }); s.ball(0, 0.083, 0.128, 0.026, 0.011, 0.062, 0xe4e4e4, { rx: -0.22, seg: 10 }); });
    put(0, 0, () => { s.ball(0, 0.072, -0.022, 0.062, 0.058, 0.066, CREAM, { seg: 14 }); for (const q of [-1, 1]) { s.cyl(q * 0.024, 0.014, 0.004, 0.0055, 0.0055, 0.03, 0xf0a04c, { seg: 5 }); s.ball(q * 0.024, 0.004, -0.008, 0.011, 0.005, 0.018, 0xf0a04c, { seg: 6 }); } });
    put(1, 1, () => { s.ball(0, 0.160, -0.040, 0.063, 0.058, 0.060, WHITE, { seg: 16 }); s.ball(0, 0.218, -0.026, 0.008, 0.018, 0.012, WHITE, { rx: 0.7, seg: 6 }); });
    put(1, 0, () => {
      s.ball(0, 0.146, -0.056, 0.050, 0.040, 0.050, CREAM, { seg: 14 }); s.cone(0, 0.158, -0.110, 0.013, 0.030, 0xffab45, { rx: -Math.PI / 2, seg: 8 });
      for (const q of [-1, 1]) { s.ball(q * 0.034, 0.169, -0.088, 0.0095, 0.0115, 0.007, 0x3f2c22, { seg: 8 }); s.ball(q * 0.045, 0.150, -0.083, 0.012, 0.008, 0.006, 0xffa08e, { seg: 8 }); }
    });
    for (const q of [2, -2]) put(q, 1, () => { s.ball(Math.sign(q) * 0.058, 0, 0.010, 0.066, 0.010, 0.037, 0xdcdcdc, { ry: Math.sign(q) * -0.16, seg: 12 }); });
    const g = s.geometry(); g.setAttribute('part', new THREE.Float32BufferAttribute(parts, 2)); return g;
  }
  // `pose` of an instance: the head's turn and nod, how far the wings are raised
  // (radians), how far folded (1 = lying along the body); `tint`: its colour.
  function birdCoat(THREE) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = shader => {
      const v3 = a => `vec3(${a.map(k => k.toFixed(4)).join(',')})`;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 part; attribute vec4 pose; attribute vec3 tint;
        vec3 turned(vec3 v, vec3 a, float t) { float c = cos(t); return v * c + cross(a, v) * sin(t) + a * dot(a, v) * (1.0 - c); }
        vec3 posed(vec3 v, float w) {
          if (part.x > 0.5 && part.x < 1.5) { vec3 o = ${v3(NECK)} * w; return o + turned(turned(v - o, vec3(1.0, 0.0, 0.0), pose.y), vec3(0.0, 1.0, 0.0), pose.x); }
          if (abs(part.x) > 1.5) {
            float s = sign(part.x); v.x *= s;
            v = turned(v, vec3(0.57735), -2.0944 * pose.w); v = turned(v, vec3(0.0, 0.0, 1.0), pose.z - 0.10 * pose.w); v = turned(v, vec3(1.0, 0.0, 0.0), 0.30 * pose.w); v = turned(v, vec3(0.0, 1.0, 0.0), -0.36 * pose.w);
            v += ${v3(SHOULDER)} * w; v.x *= s;
          }
          return v;
        }`)
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(vec3(1.0), tint, part.y);')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = posed(objectNormal, 0.0);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = posed(transformed, 1.0);');
    };
    return mat;
  }
  // A petal, 1 long, a little hollow, its root at -y; narrower it is a leaf.
  function petal(THREE) {
    const rim = [[0, -0.5], [0.20, -0.28], [0.38, 0.04], [0.36, 0.32], [0.17, 0.50], [0, 0.42], [-0.17, 0.50], [-0.36, 0.32], [-0.38, 0.04], [-0.20, -0.28]], pos = [0, 0.05, -0.10], col = [1, 1, 1], index = [];
    rim.forEach(([x, y], i) => { const g = y < -0.2 ? 0.84 : 0.95; pos.push(x, y, 0.06 + 0.3 * x * x); col.push(g, g, g); index.push(0, i + 1, (i + 1) % rim.length + 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); return g;
  }
  // Soft light, added to what is behind it: black is nothing, so it can fade.
  function glow(THREE) {
    const N = 64, c = H.util.canvas(N, N), g = c.getContext('2d'), r = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    for (const [at, a] of [[0, 1], [0.16, 0.72], [0.42, 0.24], [0.72, 0.05], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = r; g.fillRect(0, 0, N, N);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
  }

  function create({ THREE, reduced = false }) {
    const root = new THREE.Group(), P = H.gardenPlan;
    const M = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), K = new THREE.Color();
    let gone = false, clock = 0, second = null;

    // ---------- the four meshes, each made when it is first needed ----------
    const meshes = {};
    function mesh(name) {
      if (meshes[name]) return meshes[name];
      const [geo, mat, most] = name === 'wing' ? [wing(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), FLIES * 2]
        : name === 'bird' ? [bird(THREE), birdCoat(THREE), BIRDS]
          : name === 'petal' ? [petal(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), PETALS]
            : [new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), LIGHTS];
      const m = meshes[name] = new THREE.InstancedMesh(geo, mat, most); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = name === 'light' ? 6 : 0;
      if (name === 'bird') { geo.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 4), 4)); geo.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 3), 3)); }
      else m.setColorAt(0, K.set(0xffffff));
      root.add(m); return m;
    }
    function drawn(name, n) {
      const m = meshes[name]; if (!m) return;
      m.count = n; m.visible = n > 0; if (!n) return;
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      else { m.geometry.attributes.pose.needsUpdate = true; m.geometry.attributes.tint.needsUpdate = true; }
    }

    // ---------- where they are ----------
    // stops: its own places to sit, nobody else's · near: for each the closest few of them, itself first
    // x, y, z: where it is · off, back, all: what is left of the way from its old place, the time that has taken and will take
    const creature = (i, flies) => ({ i, flies, stops: [], near: [], on: false, size: 0, x: 0, y: 0, z: 0, yaw: 0, air: 0, seat: null, off: { x: 0, y: 0, z: 0 }, back: 0, all: 0, rise: 0, beat: i * 1.7, flap: 0, head: 0, nod: 0, sang: null, singing: 0, seen: false });
    const flies = Array.from({ length: FLIES }, (_, i) => creature(i, true)), birds = Array.from({ length: BIRDS }, (_, i) => creature(i, false));
    const at = { x: 0, y: 0, z: 0, air: 0 }, then = { x: 0, y: 0, z: 0, air: 0 };

    const stopOf = (c, turn) => {
      if (reduced) return c.seat;           // it has sat down for good
      if (!c.flies) return c.stops[Math.floor(pick(c.i, turn, 3) * c.stops.length)];
      const near = c.near[Math.floor(pick(c.i, Math.floor(turn / STAY), 4) * c.stops.length)];
      return c.stops[near[Math.floor(pick(c.i, turn, 5) * near.length)]];
    };
    // Its place at `s` seconds, into `to`. It sits, and at the end of its turn it flies to the next stop,
    // butterflies in soft arcs up and down, birds straight and fast. If that is the same
    // stop again, a butterfly makes a little round, and a bird every other time.
    function place(c, s, to) {
      const long = c.flies ? TURN + c.i * 1.7 : BIRD_TURN + c.i * 7, k = s / long + c.i * 0.37, turn = Math.floor(k), f = (k - turn) * long, a = stopOf(c, turn), b = reduced ? a : stopOf(c, turn + 1);
      const d = Math.hypot(b.x - a.x, b.z - a.z), round = d > 1.6 ? 0 : c.flies ? 0.85 * (1 - d / 3) : pick(c.i, turn, 6) < 0.5 ? 2.2 : 0;
      const time = reduced ? 0 : c.flies ? clamp((d + round * 4) / 1.05, 3, long - 5) : d + round < 0.05 ? 0 : clamp((d + round * 4) / 3.3, 1.2, 9), u = time ? (f - long + time) / time : -1;
      if (u <= 0) { to.x = a.x; to.y = a.y; to.z = a.z; to.air = 0; if (a.air && !reduced) hover(c, s, to); return; }
      const e = smooth(u), w = Math.sin(Math.PI * u), side = c.flies ? w * (0.42 * Math.sin(f * 1.25 + c.i) + 0.16 * Math.sin(f * 3.1)) * Math.min(1, d / 2) : 0, nx = d > 0.01 ? -(b.z - a.z) / d : 0, nz = d > 0.01 ? (b.x - a.x) / d : 0, turnBy = u * TAU + pick(c.i, turn, 7) * TAU;
      const start = turnBy - u * TAU;
      to.x = lerp(a.x, b.x, e) + nx * side + round * (Math.cos(turnBy) - Math.cos(start)) * (0.4 + 0.6 * w); to.z = lerp(a.z, b.z, e) + nz * side + round * (Math.sin(turnBy) - Math.sin(start)) * (0.4 + 0.6 * w);
      to.y = lerp(a.y, b.y, e) + w * (c.flies ? 0.42 + Math.min(0.7, d * 0.07) + 0.10 * Math.sin(f * 4.3 + c.i) + 0.05 * Math.sin(f * 7.9) : 0.35 + Math.min(1.2, d * 0.08));
      to.air = Math.min(1, w * 6); if (a.air || b.air) hover(c, s, to, 1 - to.air);
    }
    // Over open ground there is nothing to sit on.
    function hover(c, s, to, k = 1) { to.x += k * 0.16 * Math.sin(s * 0.9 + c.i); to.z += k * 0.16 * Math.sin(s * 0.7); to.y += k * 0.07 * Math.sin(s * 1.9); to.air = 1; }

    function set(spots, land = P) {
      const list = (Array.isArray(spots) ? spots : []).filter(q => q && q.plant).sort((a, b) => (a.plant.id < b.plant.id ? -1 : a.plant.id > b.plant.id ? 1 : 0));
      const low = q => !P.KINDS[q.plant.kind] || ['small', 'large', 'bush'].includes(P.KINDS[q.plant.kind].size), good = p => p && Number.isFinite(p.x + p.y + p.z);
      const blooms = list.filter(q => good(q.bloom) && low(q)).map(q => {
        // On top of it, a little to one side: on the ball of a bush as on the disc of a daisy.
        const r = clamp(q.bloom.r || 0.08, 0.03, 0.6), a = pick(q.plant.plot | 0, 0, 8) * TAU, ball = P.KINDS[q.plant.kind] && P.KINDS[q.plant.kind].size === 'bush', out = r * (ball ? 0.34 : 0.12);
        return { x: q.bloom.x + Math.cos(a) * out, y: q.bloom.y + (ball ? r * 0.96 : TALL[q.plant.kind] || 0.028) + 0.010, z: q.bloom.z + Math.sin(a) * out, air: false };
      });
      const perches = [], trees = new Set(); for (const q of list) for (const p of Array.isArray(q.perches) ? q.perches : []) if (good(p)) { perches.push({ x: p.x, y: p.y, z: p.z, air: false }); trees.add(q.plant.id); }
      // Nothing in flower yet: a walk over the beds.
      if (!blooms.length) for (const b of [...land.BEDS, ...land.ROUNDS]) blooms.push({ x: b.x, y: 0.85, z: b.z, air: true });
      share(flies, blooms, blooms[0].air ? 1 : clamp(Math.floor(0.6 + Math.sqrt(blooms.length)), 1, FLIES)); share(birds, perches, Math.min(BIRDS, perches.length, trees.size < 2 ? 1 : trees.size < 4 ? 2 : trees.size < 7 ? 3 : 4));
      sheds = list.filter(q => q.plant.kind in SHEDS && (good(q.bloom) || (q.perches || []).some(good))).map(q => {
        const p = good(q.bloom) ? q.bloom : q.perches.find(good), own = SHEDS[q.plant.kind];
        return { x: p.x, y: p.y, z: p.z, r: clamp(p.r || 0.8, 0.3, 2), colors: own ? [own] : glad(q.plant.colors, ['#ffc4d6', '#ffe0ea']) };
      });
    }
    // Each has stops of its own, so that no two ever sit in the same place.
    function share(all, stops, many) {
      all.forEach((c, i) => {
        c.on = i < many; if (!c.on) { c.seat = null; return; }    // it dwindles where it is
        c.stops = stops.filter((_, k) => k % many === i);
        if (c.flies) c.near = c.stops.map(p => c.stops.map((q, k) => [Math.hypot(p.x - q.x, p.z - q.z), k]).sort((a, b) => a[0] - b[0]).slice(0, NEAR).map(q => q[1]));
        if (reduced) return;
        if (second == null || c.size < 0.02) { c.seen = false; c.all = 0; return; }
        place(c, second, at); c.off.x = c.x - at.x; c.off.y = c.y - at.y; c.off.z = c.z - at.z; c.back = 0;
        const d = Math.hypot(c.off.x, c.off.y, c.off.z); c.all = d < 0.02 ? 0 : clamp(d / (c.flies ? 1.3 : 3.5), 1, 9); c.rise = (c.flies ? 0.5 : 0.9) * Math.min(1, d);      // a flower that has grown a little only lifts it
      });
      if (reduced) settleDown(all, stops);
    }
    // Where nobody flies, each keeps its seat while that is there (it may have grown a little); who has none fades in on another.
    function settleDown(all, stops) {
      const free = new Set(stops), sits = all.filter(c => c.on), lost = [];
      for (const c of sits) {
        let best = null, d = 0.35; if (c.seat) for (const p of free) { const q = Math.hypot(p.x - c.seat.x, p.z - c.seat.z) + Math.abs(p.y - c.seat.y) * 0.3; if (q < d) { d = q; best = p; } }
        if (best) { c.seat = best; free.delete(best); } else lost.push(c);
      }
      for (const c of lost) { const left = [...free]; c.seat = left[Math.floor(pick(c.i, 0, c.flies ? 1 : 2) * left.length)]; free.delete(c.seat); c.size = 0; c.seen = false; }
    }

    // One step of a creature: its place now, which way it looks, whether it is in the air.
    function step(c, dt, s) {
      c.size = ease(c.size, c.on ? 1 : 0, 0.8, dt); if (!c.on) { c.air = 1; return c.size > 0.02; }
      place(c, s, at); place(c, s + 0.15, then); let { x, y, z, air } = at, dx = then.x - x, dz = then.z - z;
      if (c.all) {
        c.back += dt; const u = c.back / c.all, k = 1 - smooth(u), next = 1 - smooth(u + 0.15 / c.all);
        x += c.off.x * k; z += c.off.z * k; y += c.off.y * k + c.rise * Math.sin(Math.PI * Math.min(1, u)); dx += c.off.x * (next - k); dz += c.off.z * (next - k); air = Math.max(air, Math.min(1, Math.sin(Math.PI * Math.min(1, u)) * 5));
        if (u >= 1) c.all = 0;
      }
      let yaw = Math.hypot(dx, dz) > 0.02 && air > 0.1 ? Math.atan2(-dx, -dz) : null;
      if (yaw == null) {      // it sits. A bird hops round now and then; a butterfly turns a little to and fro
        const n = Math.floor(s / 6.3 + c.i * 0.3); yaw = c.flies ? c.yaw + (reduced ? 0 : 0.12 * dt * Math.sin(s * 0.5 + c.i)) : pick(c.i, reduced ? 0 : n, 9) * TAU;
        if (!c.flies && !reduced) { const f = (s / 6.3 + c.i * 0.3 - n) * 6.3; y += 0.035 * Math.max(0, Math.sin(Math.min(1, f / 0.26) * Math.PI)); }
      }
      c.yaw = c.seen ? c.yaw + turnTo(yaw, c.yaw) * (1 - Math.exp(-dt * (c.flies ? 5 : 9))) : yaw;
      c.x = x; c.y = y; c.z = z; c.air = c.seen ? ease(c.air, air, 0.3, dt) : air; c.seen = true; return true;
    }

    function flyAll(dt, s) {
      let n = 0;
      for (const c of flies) {
        if ((!c.on && c.size < 0.02) || !step(c, dt, s)) continue;
        const m = mesh('wing');
        // In the air it beats, now and then it glides; sitting, it opens and closes its wings slowly, like breathing.
        c.beat += dt * lerp(1.5, 25 + 3 * Math.sin(s * 0.8 + c.i), c.air); const glide = smooth((Math.sin(s * 1.1 + c.i * 2) - 0.62) / 0.2) * c.air;
        const up = reduced ? 0.80 : lerp(0.86 + 0.42 * Math.sin(c.beat), lerp(0.28 + 0.98 * Math.sin(c.beat), 0.22, glide), c.air), size = 0.125 * (1 - 0.05 * (c.i % 3)) * c.size;
        E.set(lerp(0.05, 0.24, c.air), c.yaw, 0); R.setFromEuler(E); V.set(c.x, c.y + size * 0.1 - c.air * 0.012 * Math.sin(c.beat), c.z);
        for (let side = 1; side >= -1; side -= 2) {
          Q.setFromAxisAngle(FORE, side * up).premultiply(R); m.setMatrixAt(n, M.compose(V, Q, S.set(side * size, size, size))); m.setColorAt(n, K.setHex(WINGS[c.i])); n++;
        }
      }
      drawn('wing', n);
    }
    const FORE = new THREE.Vector3(0, 0, 1);

    function birdAll(dt, s) {
      let n = 0;
      for (const c of birds) {
        if ((!c.on && c.size < 0.02) || !step(c, dt, s)) continue;
        const m = mesh('bird'), pose = m.geometry.attributes.pose, tint = m.geometry.attributes.tint, sits = 1 - c.air;
        // It looks here and there in quick little turns, its head on one side.
        const cell = Math.floor(s / 1.35 + c.i * 0.4), odd = pick(c.i, cell, 10);
        // It sings: three or four times a minute, and only when it sits.
        const verse = Math.floor(s / 17 + c.i * 0.29); if (verse !== c.sang) { if (c.sang != null && c.on && !reduced && sits > 0.9 && pick(c.i, verse, 11) < 0.8) { c.singing = 0.75; if (life.onSound) life.onSound('bird', c.x, c.z); } c.sang = verse; }
        c.singing = Math.max(0, c.singing - dt); const song = c.singing > 0 ? 1 : 0;
        c.head = ease(c.head, reduced ? 0.3 : (odd - 0.5) * 2.0 * sits, 0.14, dt); c.nod = ease(c.nod, song ? 0.34 + 0.12 * Math.sin(c.singing * 34) : (pick(c.i, cell, 12) - 0.45) * 0.5 * sits, 0.10, dt);
        c.beat += dt * 46; const beating = Math.sin(s * 5.5 + c.i) > -0.72 ? 1 : 0.25;               // a few beats, a short glide
        c.flap = ease(c.flap, c.air * (0.18 + 0.95 * beating * Math.sin(c.beat)), 0.02, dt);
        const size = 1.18 * c.size, puff = 1 + 0.018 * sits * Math.sin(s * 2.4 + c.i) + 0.03 * song;
        E.set(lerp(0, 0.16, c.air), c.yaw, 0); Q.setFromEuler(E); m.setMatrixAt(n, M.compose(V.set(c.x, c.y, c.z), Q, S.set(size * puff, size, size * puff)));
        pose.setXYZW(n, c.head, c.nod, c.flap, 1 - smooth(c.air * 1.6)); K.setHex(COATS[c.i]); tint.setXYZ(n, K.r, K.g, K.b); n++;
      }
      drawn('bird', n);
    }

    // ---------- petals, leaves and light ----------
    // Kept in two fixed pools; the oldest makes room. t < 0: not yet.
    const bit = () => ({ t: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 0, sink: 0, sway: 0, a: 0, b: 0, c: 0, va: 0, vb: 0, size: 0, slim: 1, color: new THREE.Color(), cx: 0, cz: 0, r: 0, turn: 0, own: false, floor: false });
    const petals = Array.from({ length: PETALS }, bit), lights = Array.from({ length: LIGHTS }, bit);
    let nextPetal = 0, nextLight = 0, sheds = [], shed = 3, bursting = 0;
    function take(list) {
      const i = list === petals ? nextPetal++ % PETALS : nextLight++ % LIGHTS, b = list[i];
      b.t = 0; b.vx = b.vy = b.vz = b.drag = b.sink = b.sway = b.va = b.vb = b.r = b.turn = 0; b.a = Math.random() * TAU; b.b = Math.random() * TAU; b.c = Math.random() * TAU; b.slim = 1; b.floor = false; return b;
    }
    const between = (a, b) => a + Math.random() * (b - a);
    // Paintings give dark and dull colours too; petals are light and clear ones of the same hue.
    function glad(colors, instead) {
      const ok = (Array.isArray(colors) ? colors : []).filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(-14), hsl = {}; if (!ok.length) return instead;
      return ok.map(c => { K.set(c).getHSL(hsl, THREE.SRGBColorSpace); return `#${K.setHSL(hsl.h, hsl.s < 0.08 ? hsl.s : clamp(hsl.s * 1.05, 0.5, 0.88), clamp(hsl.l, 0.73, 0.87), THREE.SRGBColorSpace).getHexString()}`; });
    }

    function burst({ x, y, z, colors, kind }) {
      if (gone || !Number.isFinite(x + y + z)) return;
      const bloom = kind === 'bloom', tones = glad(colors, ['#ffc4d6', '#ffe39a']), any = i => tones[i % tones.length]; bursting = BLOOM;
      for (let i = 0, many = bloom ? 16 : 6; i < many; i++) {
        const b = take(petals), a = (i + Math.random() * 0.6) / many * TAU, out = bloom ? between(0.55, 1.05) : between(0.35, 0.6), c = Math.cos(a), s = Math.sin(a);
        b.color.set(bloom ? any(i) : LEAVES[i % 3]); b.size = bloom ? between(0.075, 0.115) : between(0.055, 0.08); b.slim = bloom ? 1 : 0.62; b.life = BLOOM * between(0.85, 1.05);
        b.x = x + c * 0.04; b.y = y; b.z = z + s * 0.04;
        if (reduced) { b.x = x + c * (bloom ? 0.26 : 0.18); b.z = z + s * (bloom ? 0.26 : 0.18); b.y = y + (i % 2) * 0.07; b.size *= 0.8; b.life = BLOOM; continue; }
        b.vx = c * out; b.vz = s * out; b.vy = (bloom ? between(0.75, 1.25) : between(0.6, 0.9)); b.drag = 2.3; b.sink = bloom ? 0.24 : 0.3; b.sway = 0.05; b.va = between(-3, 3); b.vb = between(-2.4, 2.4);
      }
      // The light: one soft large one, and small ones that go round it and up.
      const big = take(lights); big.size = bloom ? 1.15 : 0.7; big.x = x; big.y = Math.max(y, big.size * 0.42); big.z = z; big.life = BLOOM; big.own = true; big.color.set(bloom ? any(0) : '#ffe9a0').lerp(K.set('#fff0b8'), 0.55).multiplyScalar(reduced ? 0.16 : 0.27);
      for (let i = 0, many = bloom ? 9 : 6; i < many; i++) {
        const b = take(lights); b.own = false; b.turn = i / many * TAU; b.r = bloom ? between(0.20, 0.36) : between(0.10, 0.20); b.cx = x; b.cz = z; b.x = x; b.z = z; b.y = y + between(-0.10, 0.12); b.vy = reduced ? 0 : between(0.10, 0.30); b.va = reduced ? 0 : 1.5;
        b.t = reduced ? 0 : -i * 0.05; b.life = BLOOM - 0.45 + i * 0.05; b.size = between(0.085, 0.14); b.color.set(i % 3 ? '#fff3c4' : any(i)).multiplyScalar(reduced ? 0.4 : 0.8);
      }
      if (life.onSound) life.onSound(bloom ? 'bloom' : 'sprout', x, z);
    }
    // From one of the trees nearby a petal or two let go.
    function shedOne(camera) {
      const e = camera.matrixWorld.elements; let from = null, seen = 0;
      for (const q of sheds) if (Math.hypot(q.x - e[12], q.z - e[14]) < SEEN && Math.random() < 1 / ++seen) from = q;
      if (!from) return;
      for (let i = Math.random() < 0.4 ? 2 : 1; i--;) {
        const b = take(petals), a = Math.random() * TAU, r = from.r * Math.sqrt(Math.random()); b.x = from.x + Math.cos(a) * r; b.z = from.z + Math.sin(a) * r; b.y = from.y - between(0, 0.4) * from.r;
        b.color.set(from.colors[Math.floor(Math.random() * from.colors.length)]); b.size = between(0.085, 0.11); b.vx = 0.14; b.vz = between(-0.06, 0.06); b.sink = between(0.34, 0.46); b.drag = 0; b.vy = -b.sink; b.sway = 0.22; b.va = between(0.8, 1.6); b.vb = between(0.5, 1.2); b.life = b.y / b.sink + 2.2; b.floor = true;
      }
    }
    function bits(dt, camera) {
      let n = 0, m = null;
      for (const b of petals) {
        if (b.t >= b.life) continue; b.t += dt; if (b.t >= b.life) continue;
        const lies = b.floor && b.y <= 0.03;
        if (!lies) { const k = Math.exp(-b.drag * dt); b.vx = b.drag ? b.vx * k : b.vx; b.vz = b.drag ? b.vz * k : b.vz; b.vy = b.drag ? (b.vy + b.sink) * k - b.sink : -b.sink; b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt; b.a += b.va * dt; b.b += b.vb * dt; }
        else b.a = ease(b.a, Math.round((b.a - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2, 0.3, dt);      // it lies down
        const size = b.size * smooth(b.t / 0.18) * smooth((b.life - b.t) / (b.floor ? 0.5 : 0.75)), w = b.sway * Math.sin(b.t * 1.9 + b.c) * (b.floor ? Math.min(1, b.y) : 1);
        m = m || mesh('petal'); E.set(b.a, b.b, reduced ? 0 : 0.5 * Math.sin(b.t * 2.2 + b.c)); m.setMatrixAt(n, M.compose(V.set(b.x + w, b.y, b.z), Q.setFromEuler(E), S.set(size * b.slim, size, size))); m.setColorAt(n, b.color); n++;
      }
      drawn('petal', n); n = 0; m = null; if (bursting > 0) camera.getWorldQuaternion(R);
      for (const b of lights) {
        if (b.t >= b.life) continue; b.t += dt; if (b.t >= b.life || b.t < 0) continue;
        const u = b.t / b.life, k = b.own ? smooth(u / 0.22) * smooth((1 - u) / 0.7) : Math.sin(Math.PI * u), size = b.own ? b.size * (0.55 + 0.45 * smooth(u * 1.6)) : b.size * (0.5 + 0.5 * k);
        if (!b.own) { b.turn += b.va * dt; b.y += b.vy * dt; const r = b.r * (0.75 + 0.6 * u); b.x = b.cx + Math.cos(b.turn) * r; b.z = b.cz + Math.sin(b.turn) * r; }
        m = m || mesh('light'); m.setMatrixAt(n, M.compose(V.set(b.x, b.y, b.z), R, S.setScalar(Math.max(1e-4, size)))); m.setColorAt(n, K.copy(b.color).multiplyScalar(k)); n++;
      }
      drawn('light', n);
    }

    const life = {
      root, onSound: null, set, burst, get lively() { return bursting > 0; },
      update(dt, { camera, wall }) {
        if (gone) return; clock += dt; second = wall / 1000; bursting = Math.max(0, bursting - dt);
        flyAll(dt, second); birdAll(dt, second);
        if (!reduced && sheds.length && (shed -= dt) <= 0) { shed = between(3.5, 8); shedOne(camera); }
        bits(dt, camera);
      },
      dispose() { if (gone) return; gone = true; life.onSound = null; for (const name in meshes) { meshes[name].dispose(); delete meshes[name]; } H.dispose(root); },
    };
    // Out of the scene: nothing of this zone comes along into the next.
    root.addEventListener('removed', () => { second = null; bursting = 0; for (const c of [...flies, ...birds]) { c.size = c.all = 0; c.seen = false; c.seat = null; } for (const b of [...petals, ...lights]) b.t = b.life; });
    set([]); return life;
  }
})(window.Hall);
