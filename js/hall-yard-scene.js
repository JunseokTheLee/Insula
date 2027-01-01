// Hall.yardScene — what stands in the yards of the ateliers' village
// (2026-12-27): all of it, in all ten, in few draw calls. The agreement is in
// js/hall-yard-plan.js. Needs hall-core.js, hall-atelier-things.js (the
// models), hall-village-plan.js, hall-yard-plan.js, hall-yard-place.js. Used by
// hall-world.js alone; everybody else asks world.setYards and world.yard.
//
// Hall.yardScene.create({ THREE, tools, root, reduced }) -> scene      tools: { own, ownMat }, as hall-world.js has them
//   scene.set(i, yard, now)     yard i (0…9) is this one from now on, or none (null). It is put together over several frames and
//                               comes softly; what stood there before stays until then. now: at once, for whoever is arranging it
//   scene.hold(i, n) -> THREE.Group      thing n of yard i and what stands on it leave the yard, to be moved about: the group stands
//                               where they stood, its rotation.y is theirs. scene.hold(null): it is gone, and they are back
//   scene.thingAt(o, v) -> { yard, index, thing, t } | null      what a ray meets first. Not what has just given way
//   scene.onReady = i => {}     yard i stands there now: where the seats of its things are is known from now on (yardPlace.know)
//   scene.first = i | -1        that yard is drawn as finely as can be: it is looked at (only what is furthest back in it is plainer, and only where the limit would be passed)
//   scene.lamps() -> [lamp]      the lights in what stands there now, in the room (Hall.yardLamps, js/hall-sky-lamps.js), and in what is in
//                               the hand. The same array until something has changed
//   scene.update(eye, me, dt)   me: { x, z, bed } or null; bed: where I lie, or look out of a tent: that thing stays · scene.busy · scene.dispose()
// Hall.yardScene.inHand = THREE.Object3D | null    what somebody has taken out of their yard and moves about (js/hall-yard.js): models made by Hall.atelierThings
// Hall.yardScene.stand(i, thing, y = 0) -> { x, y, z, ry }      where a thing stands in the world
// Hall.yardScene.solid(i, yard) -> { blocks, benches }          what is in the way there and what one can sit on, as hall-world.js
//                               has them for a room. A block of a yard is turned: { x, z, w, d, c, s, yard } (c, s: cosine and sine of its turn)
//
// WHAT STANDS ON THE VILLAGE'S COMMON GROUND (js/hall-commons-plan.js) is in here as well, as two more yards behind the ten
// (Hall.commons.GROUPS). Their things say themselves where they are: { key, spot, x, z, yaw }, yaw an angle, and none stands on another.
//
// ONE MESH FOR A YARD, and one for all the shadows: thirteen draw calls at the most. A model has up to 2,500 triangles, 120 of
// them more than the rest of the village together. So each is there in four makings, fine, the plain one the models have for this, and two coarse ones (coarser(), below; the last for
// ten large yards with twenty-six things in each),
// and each thing shows the one that is enough for how far away it is; there is a limit for all of them together (MOST),
// and where it would be passed the finer ones begin nearer by. From one to the next they go in dots, both in the same draw call:
// what is drawn is a matter of which triangles are listed. Nothing here is lit while drawing: the light is in the colours.
"use strict";
(function (H) {
  const V = H.village, Y = H.yard, P = H.yardPlace; if (!V || !Y || !P) return;
  const { clamp, turnTo } = H.util, Q = Math.PI / 2, N = Y.MOST, LOTS = V.LOTS, MORE = H.commons ? H.commons.GROUPS.count : 0, PAD = 0.038, itemOf = key => (window.atelierItem ? window.atelierItem(key) : null);
  H.yardScene = { create, stand, solid, shapeOf, inHand: null };

  // ==================== numbers ====================
  const out = i => i >= LOTS.length, lift = (i, yard, n) => (out(i) ? 0 : P.lift(yard, n)), sign = t => [t.key, t.spot, t.u, t.d, t.yaw].join();
  function stand(i, t, y = 0) { if (out(i)) return { x: t.x, y, z: t.z, ry: t.yaw }; const lot = LOTS[i], q = V.at(lot, t.u, t.d); return { x: q.x, y, z: q.z, ry: lot.yaw + (t.yaw | 0) * Q }; }
  function solid(i, yard) {
    const blocks = [], benches = [], lot = LOTS[i], c = Math.cos(lot.yaw), s = Math.sin(lot.yaw), things = (yard && yard.things) || []; if (!things.length) return { blocks, benches };
    for (const b of P.blocks(yard)) blocks.push({ ...V.at(lot, b.u, b.d), w: Math.max(0.08, b.w - 0.04), d: Math.max(0.08, b.l - 0.04), c, s, h: b.h, yard: i, index: b.index });
    // A seat is known by where it is: the same for everybody, whatever else has been moved there.
    const on = new Map(); for (const q of P.seats(yard)) { if (!on.has(q.thing)) on.set(q.thing, []); on.get(q.thing).push(q); }
    for (const [n, list] of on) {
      const t = things[n], b = P.boxOf(t), m = V.at(lot, t.u, t.d), cm = v => String(Math.round((v + 4) * 100)).padStart(3, '0'), id = `y${i + 1}-${cm(t.u)}${cm(t.d)}`;
      benches.push({ kind: 'bench', id, yard: i, thing: n, x: m.x, z: m.z, yaw: turnTo(lot.yaw + t.yaw * Q + Math.PI, 0), w: b.w, d: b.l, seats: list.map((q, j) => ({ id: `${id}-${j}`, yard: i, thing: n, ...V.at(lot, q.u, q.d), yaw: turnTo(lot.yaw + q.yaw * Q + Math.PI, 0), y: q.y || H.SEAT_Y, top: (q.y || H.SEAT_Y) + PAD, near: q.near ?? 0.6, lie: q.lie ? { ...q.lie, ...V.at(lot, q.lie.u, q.lie.d), yaw: turnTo(lot.yaw + q.lie.yaw * Q + Math.PI, 0) } : null })) });
    }
    return { blocks, benches };
  }

  // ==================== the makings of a thing ====================
  // { pos, nor, col, look, index }: look 0 lit, 1 gives light itself, 2 glass.
  const shapes = new Map(), CELL = [0.085, 0.17, 0.35], TINY = 0.55;
  function* shapeOf(THREE, key) {
    if (shapes.has(key)) return shapes.get(key);
    const make = far => { try { return H.atelierThings.build(THREE, key, { far }); } catch (e) { console.error('hall yard thing error:', key, e); return null; } };
    const o = make(false); if (!o) { shapes.set(key, null); return null; } P.know(key, o.userData.seats); yield; const a = taken(THREE, o); yield;
    const far = make(true); yield; let b = far ? taken(THREE, far) : a; yield; if (b.index.length > a.index.length * 0.75) { b = coarser(a, CELL[0]); yield; }
    const c = coarser(b, CELL[1]); yield; let e = coarser(b, CELL[2], 0.75); if (e.index.length < 24 || e.index.length > c.index.length) e = c;
    const it = itemOf(key), s = { levels: [a, b, c, e], small: !!it && Math.max(it.w, it.d, it.h) < TINY }; shapes.set(key, s); return s;
  }
  // The meshes of a model as plain numbers.
  function taken(THREE, o) {
    o.updateMatrixWorld(true); const parts = []; o.traverse(m => { if (m.isMesh && m.geometry && m.geometry.attributes.color) parts.push(m); });
    const points = parts.reduce((n, m) => n + m.geometry.attributes.position.count, 0), corners = parts.reduce((n, m) => n + (m.geometry.index || m.geometry.attributes.position).count, 0);
    const a = { pos: new Float32Array(points * 3), nor: new Float32Array(points * 3), col: new Float32Array(points * 3), look: new Uint8Array(points), index: new Uint16Array(corners) }, v = new THREE.Vector3(), nm = new THREE.Matrix3(); let base = 0, end = 0;
    for (const m of parts) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, look = m.material.transparent ? 2 : m.material.isMeshBasicMaterial ? 1 : 0; nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < p.count; i++) { const k = (base + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(a.pos, k); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(a.nor, k); a.col[k] = c.getX(i); a.col[k + 1] = c.getY(i); a.col[k + 2] = c.getZ(i); a.look[base + i] = look; }
      const many = (g.index || p).count; for (let i = 0; i < many; i++) a.index[end++] = base + (g.index ? g.index.getX(i) : i); base += p.count;
    }
    return a;
  }
  // The same with fewer triangles: corners that lie in one cube and look the same way become one. (Which way they look has a say in it,
  // or the legs of a chair, thinner than a cube, would become lines.) Corners in the same place stay together: there are no cracks.
  // turned: how far one has to look another way to stay apart; more of it, and fewer corners are left.
  function coarser(a, cell, turned = 0.4) {
    const n = a.look.length, spots = new Map(), spot = new Uint32Array(n), way = [], N3 = v => Math.round(v / 0.004) + 1024;
    for (let i = 0; i < n; i++) {
      const k = i * 3, id = (N3(a.pos[k]) * 2048 + N3(a.pos[k + 1])) * 2048 + N3(a.pos[k + 2]); let q = spots.get(id); if (q === undefined) { q = way.length / 3; spots.set(id, q); way.push(0, 0, 0); }
      spot[i] = q; way[q * 3] += a.nor[k]; way[q * 3 + 1] += a.nor[k + 1]; way[q * 3 + 2] += a.nor[k + 2];
    }
    const cubes = new Map(), cube = new Int32Array(way.length / 3).fill(-1), sum = [], C = v => Math.floor(v / cell + 0.5) + 64, side = (v, l) => (v > turned * l ? 2 : v < -turned * l ? 0 : 1);
    for (let i = 0; i < n; i++) {
      const q = spot[i], k = i * 3; let m = cube[q];
      if (m < 0) { const x = way[q * 3], y = way[q * 3 + 1], z = way[q * 3 + 2], l = Math.hypot(x, y, z) || 1, id = ((C(a.pos[k]) * 128 + C(a.pos[k + 1])) * 128 + C(a.pos[k + 2])) * 27 + side(x, l) * 9 + side(y, l) * 3 + side(z, l); m = cubes.get(id); if (m === undefined) { m = sum.length / 4; cubes.set(id, m); sum.push(0, 0, 0, 0); } cube[q] = m; sum[m * 4] += a.pos[k]; sum[m * 4 + 1] += a.pos[k + 1]; sum[m * 4 + 2] += a.pos[k + 2]; sum[m * 4 + 3]++; }
    }
    // One corner for each cube and colour.
    const seen = new Map(), of = new Uint32Array(n), pos = [], nor = [], col = [], look = [], many = [];
    for (let i = 0; i < n; i++) {
      const m = cube[spot[i]], k = i * 3, id = ((m * 8 + Math.min(7, a.col[k] * 8 | 0)) * 8 + Math.min(7, a.col[k + 1] * 8 | 0)) * 32 + Math.min(7, a.col[k + 2] * 8 | 0) * 4 + a.look[i]; let j = seen.get(id);
      if (j === undefined) { j = look.length; seen.set(id, j); const w = sum[m * 4 + 3]; pos.push(sum[m * 4] / w, sum[m * 4 + 1] / w, sum[m * 4 + 2] / w); nor.push(0, 0, 0); col.push(0, 0, 0); look.push(a.look[i]); many.push(0); }
      of[i] = j; many[j]++; for (let e = 0; e < 3; e++) { nor[j * 3 + e] += a.nor[k + e]; col[j * 3 + e] += a.col[k + e]; }
    }
    for (let j = 0; j < look.length; j++) { const k = j * 3, l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; for (let e = 0; e < 3; e++) { nor[k + e] /= l; col[k + e] /= many[j]; } }
    const index = [], had = new Set(), M = sum.length / 4;
    for (let i = 0; i < a.index.length; i += 3) {
      const [p, q, r] = [a.index[i], a.index[i + 1], a.index[i + 2]], x = cube[spot[p]], y = cube[spot[q]], z = cube[spot[r]]; if (x === y || y === z || x === z) continue;
      const id = x < y && x < z ? (x * M + y) * M + z : y < z ? (y * M + z) * M + x : (z * M + x) * M + y; if (had.has(id)) continue; had.add(id); index.push(of[p], of[q], of[r]);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), look: new Uint8Array(look), index: new Uint16Array(index) };
  }
  // One of them into the arrays `out` from corner `base` on, turned and moved, its light worked out: as hall-world.js does it for everything
  // that stands still. Colours are kept as their roots, or the dark ones would show steps.
  function lay(a, out, base, at, thing, level) {
    const c = Math.cos(at.ry), s = Math.sin(at.ry), n = a.look.length, hue = v => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255);
    for (let i = 0; i < n; i++) {
      const k = i * 3, j = (base + i) * 3, f = (base + i) * 4, x = a.pos[k], z = a.pos[k + 2]; out.pos[j] = at.x + c * x + s * z; out.pos[j + 1] = at.y + a.pos[k + 1]; out.pos[j + 2] = at.z - s * x + c * z;
      let r = a.col[k], g = a.col[k + 1], b = a.col[k + 2];
      if (!a.look[i]) { const nx = c * a.nor[k] + s * a.nor[k + 2], ny = a.nor[k + 1], nz = c * a.nor[k + 2] - s * a.nor[k], w = 0.98 + 0.05 * (nz - nx) + (ny > 0 ? 0.32 : 0.42) * ny, cool = Math.min(1, w); r *= w; g *= w * (0.75 + 0.25 * cool); b *= w * (0.55 + 0.45 * cool); }
      out.col[f] = hue(r); out.col[f + 1] = hue(g); out.col[f + 2] = hue(b); out.col[f + 3] = 255; out.info[f] = thing; out.info[f + 1] = level; out.info[f + 2] = a.look[i] === 2 ? 1 : 0;
    }
  }

  // ==================== the ten yards, and the common ground ====================
  const DOTS = `float two(vec2 q) { q = floor(q); return fract(q.x * .5 + q.y * q.y * .75); }
    float dots(vec2 q) { q = mod(floor(q), 4.); return two(q * .5) * .25 + two(q) + .03125; }`;
  const LAST = 4;                                    // what is too small to be seen from there: nothing
  function create({ THREE, tools, root, reduced }) {
    const small = Math.min(window.innerWidth, window.innerHeight) < 620, MOST = small ? 36000 : 90000, FAR = [5.6, 10.5, 18], GONE = 15, OVER = 0.45, COME = 0.6;
    const yards = Array.from({ length: LOTS.length + MORE }, (_, i) => { const m = out(i) ? { x: 0, z: 0 } : V.at(LOTS[i], 0, V.YARD.d / 2); return { i, x: m.x, z: m.z, things: [], put: null, mesh: null, geo: null, next: null, there: 0, state: Array.from({ length: N }, () => new THREE.Vector2(0, 0)), listed: '', boxes: [] }; });
    const here = { value: yards.map(() => 0) }; let near = 1, held = null, dead = false, count = 0, clock = 1;

    const paint = () => new THREE.ShaderMaterial({
      uniforms: { of: { value: null }, there: { value: 0 } },
      vertexShader: `attribute vec4 hue; attribute vec4 info; uniform vec2 of[${N}]; uniform float there; varying vec3 tint; varying vec4 cut;
        void main() {
          vec2 k = of[int(info.x + .5)]; float a = floor(k.x), f = k.x - a, l = info.y;
          tint = hue.rgb * hue.rgb; vec4 eye = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * eye;
          cut = l == a ? vec4(f, 2., 0., 0.) : l == a + 1. ? vec4(0., f, 0., 0.) : vec4(2., 0., 0., 0.); cut.z = max(max(k.y, 1. - there), 1. - smoothstep(.9, 1.5, -eye.z)); cut.w = info.z;
          if (cut.x > 1.5 || cut.z >= 1.) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying vec3 tint; varying vec4 cut; ${DOTS}
        void main() { float d = dots(gl_FragCoord.xy); if (d < cut.x || d >= cut.y || dots(gl_FragCoord.yx + 1.) < cut.z || (cut.w > .5 && dots(gl_FragCoord.xy + vec2(2., 1.)) > .4)) discard; gl_FragColor = vec4(tint, 1.);
        #include <colorspace_fragment>
        }`,
    });
    const shade = tools.ownMat('yard shadows', new THREE.ShaderMaterial({
      uniforms: { there: here }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 at; uniform float there[${yards.length}]; varying vec3 v; void main() { v = vec3(at.xy, there[int(at.z + .5)]); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 v; void main() { float a = 1. - length(v.xy); if (a <= 0.) discard; gl_FragColor = vec4(.065, .017, .0024, a * .5 * v.z);
        #include <colorspace_fragment>
        }`,
    })); shade.uniforms.there = here;
    // The first of them is compiled with the room, not when the first yard comes: a speck that covers nothing.
    const mats = yards.map(k => { const m = tools.ownMat('yard things', paint()); m.uniforms.of.value = k.state; m.uniforms.there.value = 0; return m; });
    const speck = new THREE.Mesh(tools.own(new THREE.BufferGeometry()), mats[0]); { const g = speck.geometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); for (const k of ['hue', 'info']) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(12), 4)); } speck.frustumCulled = false; root.add(speck);
    let floor = null;

    const boxOf = (i, t, y) => { const it = itemOf(t.key), b = out(i) ? { w: it.w, l: it.d } : P.boxOf(t), q = stand(i, t), turn = out(i) ? t.yaw : LOTS[i].yaw; return { x: q.x, z: q.z, c: Math.cos(turn), s: Math.sin(turn), w: b.w / 2, l: b.l / 2, y0: y, y1: y + (it ? it.h : 0.4), flat: !!it && !!it.flat }; };
    // Everything of a yard in one mesh. Goes on over several frames; its last step puts the new one in the place of the old.
    function* assemble(k, yard, now) {
      const list = yard ? yard.things.slice(0, N) : [], shown = []; for (const t of list) { const s = yield* shapeOf(THREE, t.key); shown.push(s); }
      const gone = held && held.yard === k.i ? held.out : []; let points = 0, corners = 0; shown.forEach((s, n) => { if (s && !gone.includes(n)) for (const a of s.levels) { points += a.look.length; corners += a.index.length; } });
      const made = { pos: new Float32Array(points * 3), col: new Uint8Array(points * 4), info: new Uint8Array(points * 4), index: points > 65535 ? new Uint32Array(corners) : new Uint16Array(corners), parts: [] }; let base = 0, end = 0;
      for (let n = 0; n < shown.length; n++) {
        const s = shown[n], part = []; made.parts.push(part); if (!s || gone.includes(n)) continue; const at = stand(k.i, list[n], lift(k.i, yard, n));
        s.levels.forEach((a, l) => { lay(a, made, base, at, n, l); for (let e = 0; e < a.index.length; e++) made.index[end + e] = base + a.index[e]; part.push([end, a.index.length]); end += a.index.length; base += a.look.length; }); part.small = s.small; yield;
      }
      // What has not been moved keeps the making it is shown in.
      const was = k.things.map((t, n) => [sign(t), k.state[n].x, k.state[n].y]); drop(k); k.put = yard; k.things = list; k.parts = made.parts; k.index = made.index; k.listed = '';
      k.boxes = list.map((t, n) => (gone.includes(n) || !shown[n] ? null : boxOf(k.i, t, lift(k.i, yard, n))));
      list.forEach((t, n) => { const i = was.findIndex(o => o && o[0] === sign(t)), v = k.state[n]; if (i >= 0) { v.set(was[i][1], was[i][2]); was[i] = null; } else v.set(-1, now || !k.there ? 0 : 1); });
      if (points) {
        const g = k.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(made.pos, 3)); g.setAttribute('hue', new THREE.BufferAttribute(made.col, 4, true)); g.setAttribute('info', new THREE.BufferAttribute(made.info, 4)); g.setIndex(new THREE.BufferAttribute(new made.index.constructor(corners), 1)); g.computeBoundingSphere();
        k.mesh = new THREE.Mesh(g, mats[k.i]); k.mesh.matrixAutoUpdate = false; root.add(k.mesh);
      }
      shadows(); clock = 1; stale = true; if (yard && scene.onReady) scene.onReady(k.i);
    }
    // ---- the lights in them ----
    let lights = [], stale = true, handAt = '';
    function lamps() {
      const all = H.yardLamps || {}, held = H.yardScene.inHand, hand = held && held.children.some(m => all[m.userData.key]) ? held : null, at = hand ? hand.uuid + [hand.position.x, hand.position.y, hand.position.z, ...hand.children.map(m => m.rotation.y)].join() : ''; if (dead || (!stale && at === handAt)) return lights;
      stale = false; handAt = at; lights = [];
      const add = (key, id, x, y, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); (all[key] || []).forEach((o, j) => lights.push({ ...o, id: `${id}-${j}`, x: x + c * o.x + s * o.z, y: y + o.y, z: z - s * o.x + c * o.z, floor: Math.max(0, y) })); };
      for (const k of yards) if (k.put && k.next) k.things.forEach((t, n) => { if (!all[t.key] || !k.boxes[n]) return; const q = stand(k.i, t, lift(k.i, k.put, n)); add(t.key, `y${k.i}-${sign(t)}`, q.x, q.y, q.z, q.ry); });
      if (hand) hand.children.forEach((m, n) => add(m.userData.key, `yhand${hand.id}-${n}`, hand.position.x + m.position.x, hand.position.y + m.position.y, hand.position.z + m.position.z, m.rotation.y));
      return lights;
    }
    function drop(k) { if (k.mesh) k.mesh.removeFromParent(); if (k.geo) k.geo.dispose(); k.mesh = k.geo = null; }
    // Their soft shadows, all in one. Nothing flat has one, nor what stands on a table.
    function shadows() {
      const pos = [], at = [], index = []; let n = 0;
      for (const k of yards) for (const b of k.boxes) if (b && !b.flat && b.y0 < 0.01) { const w = b.w * 1.42 + 0.06, l = b.l * 1.42 + 0.06; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(b.x + b.c * e * w + b.s * f * l, 0.03, b.z - b.s * e * w + b.c * f * l); at.push(e, f, k.i); } index.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4; }
      if (floor) { floor.removeFromParent(); floor.geometry.dispose(); floor = null; } if (!n) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); floor = new THREE.Mesh(g, shade); floor.renderOrder = 1; floor.matrixAutoUpdate = false; root.add(floor);
    }

    // Work that is to be done, a few milliseconds a frame, the nearest yard first.
    const waiting = new Map(), slice = small ? 4 : 5;
    function work(me) {
      const until = performance.now() + slice; do {
        let k = null, far = Infinity; for (const i of waiting.keys()) { const y = yards[i], d = me ? Math.hypot(y.x - me.x, y.z - me.z) : i; if (d < far) { far = d; k = y; } } if (!k) return;
        step(k);
      } while (performance.now() < until);
    }
    function step(k) { try { if (waiting.get(k.i).next().done) waiting.delete(k.i); } catch (e) { waiting.delete(k.i); console.error('hall yard error:', e); } }
    function set(i, yard, now = false) {
      const k = yards[i]; if (!k || dead) return; k.next = yard && yard.things.length ? yard : null; stale = true; if (!k.next && k.mesh && !now) { waiting.delete(i); return; }      // (it goes softly first: update)
      waiting.set(i, assemble(k, k.next, now)); if (now) { while (waiting.has(i)) step(k); if (k.things.length) k.there = 1; }
    }

    // ---- taken out, to be moved about ----
    function hold(i, n) {
      if (held) { const k = yards[held.yard]; held.group.removeFromParent(); for (const m of held.group.children) { m.geometry.dispose(); m.material.dispose(); } held = null; if (i == null) set(k.i, k.next, true); }
      if (i == null) return null; const k = yards[i], yard = k.next, t = yard && yard.things[n]; if (!t) return null;
      const out = [n, ...P.riders(yard, n)], group = new THREE.Group(), at = stand(i, t, P.lift(yard, n)); group.position.set(at.x, at.y, at.z); group.rotation.y = at.ry;
      for (const j of out) {
        const o = yard.things[j]; let s; for (const run = shapeOf(THREE, o.key); ;) { const r = run.next(); if (r.done) { s = r.value; break; } } if (!s) continue;
        const a = s.levels[0], q = stand(i, o, P.lift(yard, j)), dx = q.x - at.x, dz = q.z - at.z, c = Math.cos(at.ry), z = Math.sin(at.ry), made = { pos: new Float32Array(a.pos.length), col: new Uint8Array(a.look.length * 4), info: new Uint8Array(a.look.length * 4) };
        lay(a, made, 0, { x: c * dx - z * dz, y: q.y - at.y, z: z * dx + c * dz, ry: q.ry - at.ry }, 0, 0);
        const g = new THREE.BufferGeometry(), m = paint(); g.setAttribute('position', new THREE.BufferAttribute(made.pos, 3)); g.setAttribute('hue', new THREE.BufferAttribute(made.col, 4, true)); g.setAttribute('info', new THREE.BufferAttribute(made.info, 4)); g.setIndex(new THREE.BufferAttribute(a.index, 1));
        m.uniforms.of.value = Array.from({ length: N }, () => new THREE.Vector2(0, 0)); m.uniforms.there.value = 1; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh);
      }
      held = { yard: i, out, group }; root.add(group); set(i, yard, true); return group;
    }

    // ---- every frame ----
    // Which making is enough from there; it does not go back and forth at the border.
    function wish(k, n, d, now) { if (k.parts[n].small && d > GONE * near * (now === LAST ? 0.93 : 1.07)) return LAST; let l = 0; while (l < FAR.length && d > FAR[l] * near * (l < now ? 0.93 : 1.07)) l++; return l; }
    function choose(eye, look) {
      let sum = 0; for (const k of yards) if (k.mesh) k.things.forEach((t, n) => {
        const b = k.boxes[n], v = k.state[n]; if (!b || !k.parts[n].length) { k.want[n] = 0; if (v.x < 0) v.x = 0; return; }
        const d = Math.hypot(b.x - eye.x, b.y0 + 0.4 - eye.y, b.z - eye.z), l = scene.first === k.i ? (near < 1 ? wish(k, n, d / 2.2, Math.round(k.want[n])) : 0) : wish(k, n, d, v.x < 0 ? 9 : Math.round(k.want[n])); k.want[n] = l; if (v.x < 0) v.x = l;
        if (l < LAST && (!look || (b.x - eye.x) * look.x + (b.z - eye.z) * look.z > -1)) sum += k.parts[n][l][1] / 3;
      });
      count = sum; if (sum > MOST) near = Math.max(0.35, near * 0.9); else if (near < 1 && sum < MOST * 0.72) near = Math.min(1, near * 1.05);
    }
    function list(k) {
      let id = ''; for (let n = 0; n < k.things.length; n++) { const v = k.state[n].x; id += Math.floor(v) + (v % 1 ? '+' : '.'); } if (id === k.listed) return; k.listed = id;
      const a = k.geo.index.array; let end = 0; k.parts.forEach((part, n) => { const v = k.state[n].x, l = Math.floor(v); for (const q of v % 1 ? [l, l + 1] : [l]) if (part[q]) { a.set(k.index.subarray(part[q][0], part[q][0] + part[q][1]), end); end += part[q][1]; } });
      k.geo.index.needsUpdate = true; k.geo.setDrawRange(0, end); k.mesh.visible = end > 0;
    }
    // Whether something stands on the line from the camera to the middle of my doll. Not what I sit on or in.
    const holds = (b, q) => { const x = q.x - b.x, z = q.z - b.z; return Math.abs(x * b.c - z * b.s) < b.w && Math.abs(x * b.s + z * b.c) < b.l; };
    function covers(b, eye, me) {
      if (b.flat || b.y1 < 0.3) return false; const mx = me.x - b.x, mz = me.z - b.z; if (Math.abs(b.c * mx - b.s * mz) < b.w && Math.abs(b.s * mx + b.c * mz) < b.l) return false; let t0 = 0.02, t1 = 0.97; const ox = eye.x - b.x, oz = eye.z - b.z, vx = me.x - eye.x, vz = me.z - eye.z, soft = 0.22;
      for (const [o, v, lo, hi] of [[b.c * ox - b.s * oz, b.c * vx - b.s * vz, -b.w - soft, b.w + soft], [b.s * ox + b.c * oz, b.s * vx + b.c * vz, -b.l - soft, b.l + soft], [eye.y, 0.55 - eye.y, b.y0, b.y1 + 0.08]]) { if (Math.abs(v) < 1e-6) { if (o < lo || o > hi) return false; continue; } const m = (lo - o) / v, n = (hi - o) / v; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
      return t0 <= t1;
    }
    for (const k of yards) k.want = Array(N).fill(0);
    let ahead = null, eyeWas = null, frames = 0;
    function update(eye, me, dt) {
      if (dead) return; if (speck.parent && ++frames > 3) speck.removeFromParent(); if (waiting.size) work(me); let moving = waiting.size > 0; clock += dt; if (me) { const l = Math.hypot(me.x - eye.x, me.z - eye.z) || 1; ahead = { x: (me.x - eye.x) / l, z: (me.z - eye.z) / l }; }
      if (clock > 0.2 && (clock > 1 || !eyeWas || Math.hypot(eye.x - eyeWas.x, eye.y - eyeWas.y, eye.z - eyeWas.z) > 0.1 || near < 1)) { clock = 0; eyeWas = { x: eye.x, y: eye.y, z: eye.z }; choose(eye, ahead); }
      for (const k of yards) {
        const to = k.next ? 1 : 0; if (!to && !k.there && k.mesh && !waiting.has(k.i)) waiting.set(k.i, assemble(k, null)); if (k.there !== to) { k.there = reduced ? to : clamp(k.there + (to ? k.mesh ? dt : 0 : -dt) / COME, 0, 1); moving = moving || !!k.mesh; } here.value[k.i] = k.there; mats[k.i].uniforms.there.value = k.there; if (!k.mesh) continue;
        for (let n = 0; n < k.things.length; n++) {
          const v = k.state[n], w = k.want[n], b = k.boxes[n]; if (!b) continue;
          if (v.x !== w) { const l = Math.floor(v.x), step = dt / OVER; v.x = v.x < w ? Math.min(v.x + step, v.x % 1 ? l + 1 : w, v.x + 1) : Math.max(v.x - step, v.x % 1 ? l : w); moving = true; }
          const gone = me && scene.first !== k.i && !(me.bed && holds(b, me.bed)) && covers(b, eye, me) ? 1 : 0; if (v.y !== gone) { v.y = reduced ? gone : clamp(v.y + (gone ? dt : -dt) / 0.28, 0, 1); moving = true; }
        }
        list(k);
      }
      scene.busy = moving;
    }
    function thingAt(o, v) {
      let best = null; const soft = 0.03;
      for (const k of yards) if (k.mesh || k.boxes.length) k.boxes.forEach((b, index) => {
        if (!b || k.state[index].y > 0.5) return; const ox = o.x - b.x, oz = o.z - b.z; let t0 = 0, t1 = Infinity;
        for (const [a, d, lo, hi] of [[b.c * ox - b.s * oz, b.c * v.x - b.s * v.z, -b.w - soft, b.w + soft], [b.s * ox + b.c * oz, b.s * v.x + b.c * v.z, -b.l - soft, b.l + soft], [o.y, v.y, b.y0, Math.max(b.y1, b.y0 + 0.03)]]) { const m = (lo - a) / d, n = (hi - a) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        if (t0 <= t1 && t0 > 0.05 && (!best || t0 < best.t)) best = { yard: k.i, index, thing: k.things[index], t: t0 };
      });
      return best;
    }
    const scene = {
      set, hold, thingAt, update, lamps, first: -1, busy: true, get triangles() { return count; }, get nearer() { return near; },
      dispose() { dead = true; lights = []; waiting.clear(); if (held) for (const m of held.group.children) { m.geometry.dispose(); m.material.dispose(); } held = null; for (const k of yards) drop(k); if (floor) floor.geometry.dispose(); floor = null; },
    };
    return scene;
  }
})(window.Hall);
