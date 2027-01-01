// Hall.plants — every plant of a zone, drawn (the garden, 2026-12-24): what
// stands there, growing by a step, the breeze, my own plants. What it has to
// offer: js/hall-garden-plan.js, "THE FUNCTIONS". Needs hall-core.js and
// hall-garden-plan.js; Hall.plantKinds (hall-plants-flowers/-bushes/-trees.js)
// says what each kind looks like, and a kind that is missing or fails is drawn
// as a plain flower, bush or tree from here.
//
// Hall.plants.create({ THREE, reduced, slow, site }) -> plants       slow: true, or a function that says so by now
//                                    site: Hall.gardenPlan.site(zone), whose plots they stand on: the garden's without it. What
//                                    stands anywhere else is left out: the garden and the village each have their own
//   plants.root                      THREE.Group in world space; add it to the scene once
//   plants.set([Plant])              what stands in the zone now -> Promise: all of it can be seen (spots() is complete then)
//   plants.grow(plant, { pour })     this plant has just been watered: its new step comes up. pour: the colours poured
//                                    -> Promise, 1.6 s; it always ends, also when nothing is drawn or the room is left
//   plants.carry(id, { x, y, z })    it is in my hand, over there (js/hall-yard.js): until set() says where it stands, or null: back where it was -> bool
//   plants.shine(ids, seconds = 5)   "find my plants": a warm rim, a gentle swelling, little stars and a heart above. [] ends it
//   plants.update(dt, { me, camera })   every frame. me { x, z }: plants of mine turn their flower to me, crowns make way
//   plants.pick(origin, direction)   { plant, t } | null        plants.of(id)   { x, z, height } | null
//   plants.spots()                   [{ plant, bloom: { x, y, z, r } | null, perches: [{ x, y, z }] }]   grown ones, in the world
//   plants.twigs(id, n)              n places in the world, { x, y, z, a }, where something can hang from a grown bush or tree:
//                                    its outermost leaves, evenly round it (js/hall-garden-fruits.js). a: which way out
//   plants.clock                     seconds, by which they sway; may be set. plants.settle(): none is on its way to anything any more: no flower
//                                    of mine looks at me, near and far are where they will be (js/hall-backdrop.js)
//   plants.all()                     the plants that stand there, [Plant]
//   plants.dispose()
// Hall.plants.fit(plot) -> 0…1       how large a plant is there: in the yards of the village (js/hall-village-plan.js), where
//                                    places are close together, bushes and trees stay smaller
//
// HOW IT IS DRAWN. The plants of one bed, one big tree, or a few trees and
// bushes that stand together are ONE mesh (in the village: all of one yard): 15 for a full zone, one more for all
// shadows. Every vertex knows whose it is (`who`), and what a plant is doing —
// its size, which way it turns, how much of it shows — stands in a small
// texture, five numbers of four for each plant. So one plant can be taken out,
// swell or look round without touching its mesh, and standing plants cost
// nothing per frame. Meshes are put together a few milliseconds at a time.
// Each mesh exists far (a third of the triangles) and near; one dissolves into
// the other dot by dot, which needs no sorting. The same dots open a tree or
// bush that stands between the camera and my doll.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, ease, smooth, rng } = H.util;
  const PLAN = H.gardenPlan;

  const SMALLER = { bush: 0.68, tree: 0.8 };      // in a yard: a bush keeps off the fence and the flowers before it, a tree off the roof
  const fit = q => (q.lot && SMALLER[q.size]) || 1;
  H.plants = { create, fit };

  // Where it stands. (In a yard its owner may have moved it; without that function: an older js/hall-garden-plan.js.)
  const at1 = plant => (PLAN.at ? PLAN.at({ plot: Number(plant.plot), at: plant.at }) : PLAN.plot(Number(plant.plot)));
  const LAST = 1.6;                       // s a step takes to come up
  const NEAR = 8, SLACK = 3;              // m from the camera to a mesh: finer than this, and coarser again only so much farther away
  const MOST = 105000;                    // triangles all meshes together may have; the farthest stay coarse
  const FADE = 0.4;                       // s from far to near, and for a plant that was not there before
  const SPARE = 8;                        // plants that can grow at the same moment; one more simply stands there
  const REACH = 2.4;                      // m within which a flower of mine notices me
  const COLS = 5;                         // texels for each plant in the texture, see write()
  const CLUMPS = [[12.7, 5.5], [5.5, -8.5], [-6, -7], [-13.5, -1.5], [0, 9.5]];          // trees and bushes go with the nearest of these
  // How much each sort of plot sways (radians at the top), its leaves tremble (metres) and it bounces when it grows.
  const AIR = { flower: [0.075, 0, 0.34], bush: [0.024, 0.007, 0.22], tree: [0.022, 0.016, 0.13], big: [0.013, 0.028, 0.09] };
  const HEX = /^#[0-9a-f]{6}$/i, GOLD = [1, 0.72, 0.26];

  // ---------- plain shapes, for a kind nobody has drawn yet ----------
  const mix = (a, b, t) => { const f = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(t, 0, 1))); return (f(16) << 16) | (f(8) << 8) | f(0); };
  const GREEN = 0x7fae4a, LEAF = 0x9cc65a, BARK = 0x9a6b45;
  function plain(size, { s, k, colors, r, fine }) {
    const seg = fine ? 14 : 7, hue = i => parseInt(colors[i % colors.length].slice(1), 16), turn = r() * TAU;
    if (k < 0.08) {
      s.cyl(0, 0.05, 0, 0.012, 0.016, 0.10, GREEN, { seg: 6 });
      for (const a of [0, Math.PI]) s.ball(Math.sin(turn + a) * 0.06, 0.125, Math.cos(turn + a) * 0.06, 0.036, 0.014, 0.066, LEAF, { ry: turn + a, rx: -0.45, seg: Math.max(8, seg) });
      return { height: 0.17, radius: 0.13 };
    }
    if (size === 'flower') {
      const h = 0.22 + 0.26 * k + r() * 0.05, open = smooth((k - 0.4) / 0.6), R = 0.05 + 0.05 * open;
      s.cyl(0, h / 2, 0, 0.011, 0.015, h, GREEN, { seg: 6 });
      for (const a of [0.6, 3.5]) s.ball(Math.sin(turn + a) * 0.07, 0.10, Math.cos(turn + a) * 0.07, 0.034, 0.012, 0.075, LEAF, { ry: turn + a, rx: -0.6, seg });
      for (let i = 0; i < 6; i++) { const a = TAU * i / 6; s.ball(Math.sin(a) * R, h + Math.cos(a) * R, 0.012, 0.036 + 0.014 * open, 0.05, 0.022, hue(0), { rz: -a, seg }); }
      s.ball(0, h, 0.028, 0.036, 0.036, 0.024, 0xffc23c, { seg }); return { height: h + 0.12, radius: 0.17, bloom: { x: 0, y: h, z: 0.03, r: 0.12 } };
    }
    if (size === 'bush') {
      const R = 0.3 + 0.5 * k, n = fine ? 9 : 6;
      for (let i = 0; i < n; i++) { const a = turn + i * 2.4, d = R * 0.5 * Math.sqrt(i / n); s.ball(Math.sin(a) * d, R * (0.55 + 0.25 * r()), Math.cos(a) * d, R * 0.55, R * 0.5, R * 0.55, mix(GREEN, LEAF, r()), { seg }); }
      if (k > 0.5) for (let i = 0; i < (fine ? 16 : 9); i++) { const a = i * 2.4, u = 0.25 + 0.7 * r(), c = Math.sqrt(1 - u * u); s.ball(Math.sin(a) * c * R * 0.95, R * (0.45 + 0.75 * u), Math.cos(a) * c * R * 0.95, 0.09, 0.08, 0.09, hue(i), { seg: 7 }); }
      return { height: R * 1.3, radius: R, bloom: { x: 0, y: R * 1.2, z: 0, r: 0.2 } };
    }
    const big = size === 'big', h = (big ? 4.6 : 2.3) * (0.25 + 0.75 * k), R = (big ? 2.7 : 1.2) * (0.25 + 0.75 * k), t = (big ? 0.34 : 0.13) * (0.3 + 0.7 * k), n = fine ? 12 : 7;
    s.cyl(0, h * 0.32, 0, t * 0.7, t, h * 0.64, BARK, { seg });
    for (let i = 0; i < n; i++) { const a = turn + i * 2.4, d = R * 0.62 * Math.sqrt(i / n); s.ball(Math.sin(a) * d, h * (0.72 + 0.14 * r()), Math.cos(a) * d, R * 0.46, R * 0.36, R * 0.46, mix(GREEN, LEAF, r()), { seg }); }
    if (k > 0.6) for (let i = 0; i < (fine ? 22 : 12); i++) { const a = i * 2.4, u = r() * 1.4 - 0.5, c = Math.sqrt(1 - u * u); s.ball(Math.sin(a) * c * R * 0.95, h * 0.78 + u * R * 0.42, Math.cos(a) * c * R * 0.95, 0.09, 0.09, 0.09, hue(i), { seg: 7 }); }
    return { height: h * 0.8 + R * 0.45, radius: R, bloom: null, perches: k > 0.9 ? [{ x: R * 0.5, y: h * 0.8 + R * 0.38, z: 0 }] : [] };
  }

  // ---------- shaders ----------
  // The texture: (x, y, z, its place in the breeze) (width, height as a factor, height in metres, how much shows)
  //              (leaning x, z, turn of the head, turn of the whole) (sway, tremble, share of the near mesh, glow) (glow's colour, bounce)
  const HEAD = `
    attribute vec2 who; uniform highp sampler2D uState; uniform vec4 uWind; uniform float uBreeze;
    varying vec4 vShow; varying vec4 vGlow;
    vec4 state(int i) { return texelFetch(uState, ivec2(i, int(who.x + 0.5)), 0); }
  `;
  const NORMAL = `
    vec4 s0 = state(0), s1 = state(1), s2 = state(2), s3 = state(3), s4 = state(4);
    float up = clamp(position.y / max(s1.z, 0.01), 0.0, 1.3), about = s2.w + s2.z * smoothstep(0.05, 0.75, up);
    mat2 round2 = mat2(cos(about), -sin(about), sin(about), cos(about));
    vec3 objectNormal = normalize(normal / vec3(s1.x, s1.y, s1.x)); objectNormal.xz = round2 * objectNormal.xz;
  `;
  const PLACE = `
    vec3 transformed = position * s1.xyx; transformed.xz = round2 * transformed.xz;
    transformed.y *= 1.0 + uBreeze * s4.w * sin(uWind.w + s0.w * 2.0);
    vec2 air = uBreeze * s3.x * vec2(sin(uWind.x + s0.w) + 0.4 * sin(uWind.y + s0.w * 1.7), 0.6 * cos(uWind.y + s0.w * 1.3)) + s2.xy, slope = air * up;
    transformed.y -= dot(slope, transformed.xz); transformed.xz += slope * transformed.y * 0.5;     // like a rod, bent the more the higher
    transformed += uBreeze * s3.y * min(1.0, length(position.xz)) * vec3(0.7, 1.0, 0.7) * sin(uWind.z + s0.w + dot(position, vec3(2.3, 1.9, 2.7)));
    transformed += s0.xyz;
    float near = mod(who.y, 2.0);
    vShow = vec4(near, s3.z, s1.w, step(1.5, who.y)); vGlow = vec4(s4.rgb, s3.w);
  `;
  // Which dots of the screen are left out. uMe: my doll as the camera sees it, z 0 = nobody.
  const DOTS = `
    varying vec4 vShow; varying vec4 vGlow; uniform vec3 uMe;
    float two(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
    float dots(vec2 a) { a = mod(floor(a), 4.0); return two(a * 0.5) * 0.25 + two(a) + 0.03125; }
  `;
  const LEAVE = `
    float dotAt = dots(gl_FragCoord.xy), shows = vShow.z;
    if (vShow.x > 0.5 ? dotAt > vShow.y : dotAt < vShow.y) discard;
    float deep = vViewPosition.z; shows *= smoothstep(0.35, 0.75, deep);
    if (vShow.w > 0.5 && uMe.z > 0.5) {
      vec2 off = -vViewPosition.xy / deep * uMe.z - uMe.xy;
      float open = (1.0 - smoothstep(0.85, 1.5, length(off * vec2(1.0, 0.82)))) * smoothstep(0.3, 0.9, uMe.z - deep);
      shows *= 1.0 - max(open, 1.0 - smoothstep(0.36, 0.6, deep / min(uMe.z, 9.0)));
    }
    if (dotAt > shows) discard;
  `;
  const GLOW = `
    if (vGlow.a > 0.0) totalEmissiveRadiance += vGlow.a * vGlow.rgb * (0.10 + 0.7 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0));
  `;

  function create({ THREE, reduced = false, slow = false, site = PLAN.site ? PLAN.site(1) : PLAN }) {
    const root = new THREE.Group(); root.matrixAutoUpdate = false;
    const isSlow = () => !!(typeof slow === 'function' ? slow() : slow);
    const N = site.PLOTS.length, place = new Map(site.PLOTS.map((q, i) => [q.n, i])), HEART = N, RING = 2 * N, FREE = 3 * N, rows = FREE + SPARE;
    const S = new Float32Array(rows * COLS * 4), state = new THREE.DataTexture(S, COLS, rows, THREE.RGBAFormat, THREE.FloatType); state.needsUpdate = true;
    const uniforms = { uState: { value: state }, uWind: { value: new THREE.Vector4() }, uBreeze: { value: reduced ? 0 : 1 }, uMe: { value: new THREE.Vector3() } };
    const plants = new Map(), at = new Array(N).fill(null);               // id → record; its place among the plots → the same record
    const growing = new Map(), waiting = [], spare = Array.from({ length: SPARE }, (_, i) => FREE + i), told = new Set();
    let clock = 0, gone = false, moved = false, look = 0, fading = null, me = null, eye = null, shining = [], shineT = 0, shineFor = 0;

    const matt = H.matt(THREE).clone(); matt.userData = {};
    matt.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      const swap = (text, pairs) => pairs.reduce((a, [name, code]) => a.replace(`#include <${name}>`, code), text);
      shader.vertexShader = swap(shader.vertexShader, [['common', `#include <common>\n${HEAD}`], ['beginnormal_vertex', NORMAL], ['begin_vertex', PLACE], ['color_vertex', '#include <color_vertex>\n vColor.rgb = color.rgb * color.rgb;']]);
      shader.fragmentShader = swap(shader.fragmentShader, [['common', `#include <common>\n${DOTS}`], ['clipping_planes_fragment', `#include <clipping_planes_fragment>\n${LEAVE}`], ['emissivemap_fragment', `#include <emissivemap_fragment>\n${GLOW}`]]);
    };
    matt.customProgramCacheKey = () => 'hall-plants';

    // ---------- the texture ----------
    // Everything the shaders know about a plant. slot: its row; the other numbers as said above.
    function write(slot, q, { phase = 0, wide = 1, tall = 1, height = 1, show = 1, y = 0, lx = 0, lz = 0, twist = 0, yaw = 0, sway = 0, tremble = 0, near = 0, glow = 0, hue = GOLD, bob = 0 }) {
      let i = slot * COLS * 4; const w = Math.max(wide, 0.001), h = Math.max(tall, 0.001);
      S[i++] = q.x; S[i++] = y; S[i++] = q.z; S[i++] = phase; S[i++] = w; S[i++] = h; S[i++] = height; S[i++] = show;
      S[i++] = lx; S[i++] = lz; S[i++] = twist; S[i++] = yaw; S[i++] = sway; S[i++] = tremble; S[i++] = near; S[i++] = glow; S[i++] = hue[0]; S[i++] = hue[1]; S[i++] = hue[2]; S[i] = bob;
      moved = true;
    }
    const hide = slot => { S[slot * COLS * 4 + 7] = 0; moved = true; };
    // A record's row, with what it is doing at the moment. o: a growing plant's own size.
    function show(r, slot, o) {
      const [sway, tremble] = AIR[r.q.size], tiny = 1 - smooth(r.k / 0.3), m = (o && o.meta) || r.meta;
      const one = own; one.phase = r.phase; one.height = m.height; one.near = o ? 0 : r.group.near;
      one.sway = (sway + (r.q.size === 'flower' ? 0.06 : 0.09) * tiny) * (o ? o.shake : 1); one.tremble = tremble * (1 - tiny) * (o ? o.shake : 1); one.bob = 0.045 * tiny + (r.q.size === 'flower' ? 0.012 : 0);
      one.show = o ? 1 : r.shown; one.wide = (o ? o.wide : 1) * r.swell; one.tall = (o ? o.tall : 1) * r.swell; one.yaw = o ? o.yaw : 0;
      one.twist = r.twist; one.lx = r.lx; one.lz = r.lz; one.glow = Math.max(r.glow, o ? o.glow : 0); one.hue = o && o.glow > r.glow ? o.hue : GOLD;
      one.y = r.air || 0; write(slot, r.q, one); shade(r.q, m.shade * one.wide * (o ? 1 : r.shown));
    }
    const own = {};

    // ---------- shadows ----------
    const soft = H.blob(THREE, 1, 1, 0.42), shadows = soft; soft.geometry.dispose(); soft.rotation.set(0, 0, 0); soft.position.set(0, 0, 0); soft.matrixAutoUpdate = false; soft.updateMatrix(); soft.frustumCulled = false; soft.visible = false;
    {
      const g = soft.geometry = new THREE.BufferGeometry(), index = [], uv = [];
      for (let i = 0; i < N; i++) { const b = i * 4; index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); uv.push(0, 0, 1, 0, 0, 1, 1, 1); }
      g.setIndex(index); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3)); root.add(soft);
      Object.assign(soft.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    }
    function shade(q, r) {
      const a = shadows.geometry.attributes.position; r *= 1.2;
      for (let j = 0; j < 4; j++) a.setXYZ(place.get(q.n) * 4 + j, q.x + (j % 2 ? r : -r), 0.016, q.z + (j > 1 ? r : -r));
      a.needsUpdate = true;
    }

    // ---------- one plant's shape ----------
    // The numbers three.js wants, in a third of the room: colours as square roots, so that dark ones keep their steps.
    function pack(g, f = 1) {
      const pos = g.attributes.position.array, n = pos.length / 3, nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), gn = g.attributes.normal.array, gc = g.attributes.color.array;
      let top = 0, wide = 0; if (f !== 1) for (let i = 0; i < pos.length; i++) pos[i] *= f;
      for (let i = 0; i < n; i++) {
        const a = i * 3, b = i * 4;
        for (let j = 0; j < 3; j++) { nor[b + j] = Math.round(clamp(gn[a + j], -1, 1) * 127); col[b + j] = Math.round(Math.sqrt(clamp(gc[a + j], 0, 1)) * 255); }
        col[b + 3] = 255; const d = Math.hypot(pos[a], pos[a + 2]); if (!(d < 40 && pos[a + 1] > -5 && pos[a + 1] < 40)) return null;      // also when one is not a number
        if (d > wide) wide = d; if (pos[a + 1] > top) top = pos[a + 1];
      }
      return { n, pos, nor, col, index: g.index.array, tris: g.index.count / 3, top, wide };
    }
    // Of a tree: the box round its leaves, to be found with a finger.
    function crownOf({ pos, n, top }) {
      const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
      for (let i = 0; i < n; i++) if (pos[i * 3 + 1] > top * 0.45) for (let j = 0; j < 3; j++) { const v = pos[i * 3 + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; }
      return { x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2, rx: (hi[0] - lo[0]) / 2, ry: (hi[1] - lo[1]) / 2, rz: (hi[2] - lo[2]) / 2 };
    }
    const point = p => p && [p.x, p.y, p.z].every(Number.isFinite);
    function shape(r, near) {
      if (r.packs[near]) return r.packs[near];
      const { kind, stage, max, seed } = r.plant, made = H.plantKinds && Object.prototype.hasOwnProperty.call(H.plantKinds, kind) ? H.plantKinds[kind] : null;
      let p = null, m = null; const f = fit(r.q);
      for (const build of [made && made.build && (c => made.build(c)), c => plain(r.q.size, c)]) {
        if (!build) continue;
        const s = H.sculpt(THREE);
        try { m = build({ THREE, s, k: r.k, stage, max, colors: r.colors.slice(), r: rng(seed), fine: !!near }) || {}; p = s.empty ? null : pack(s.geometry(), f); } catch (e) { p = null; if (!told.has(kind)) console.warn('garden: cannot build', kind, e); }
        if (p) break; told.add(kind);
      }
      if (!p) p = { n: 0, pos: new Float32Array(0), nor: new Int8Array(0), col: new Uint8Array(0), index: new Uint16Array(0), tris: 0, top: 0.1, wide: 0.1 };
      const height = Number.isFinite(m.height) && m.height > 0.02 ? m.height * f : p.top, radius = Number.isFinite(m.radius) && m.radius > 0.02 ? m.radius * f : p.wide;
      if (!r.meta || near) r.meta = {
        height, radius, shade: Math.max(0.1, Math.min(radius, p.wide || radius)), crown: (r.q.size === 'tree' || r.q.size === 'big') && r.k > 0.15 && p.n ? crownOf(p) : null,
        bloom: point(m.bloom) ? { x: m.bloom.x * f, y: m.bloom.y * f, z: m.bloom.z * f, r: (Number.isFinite(m.bloom.r) ? m.bloom.r : 0.1) * f } : null, perches: (Array.isArray(m.perches) ? m.perches : []).filter(point).map(({ x, y, z }) => ({ x: x * f, y: y * f, z: z * f })),
      };
      return (r.packs[near] = p);
    }
    // A mesh of one or many shapes. list: [{ p, slot, q, tall }]   tall: it can hide my doll
    function join(list, near) {
      let n = 0, m = 0; for (const { p } of list) { n += p.n; m += p.index.length; }
      const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), who = new Uint16Array(n * 2), index = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
      let a = 0, b = 0;
      for (const { p, slot, tall } of list) {
        pos.set(p.pos, a * 3); nor.set(p.nor, a * 4); col.set(p.col, a * 4);
        for (let i = 0, w = near + (tall ? 2 : 0); i < p.n; i++) { who[(a + i) * 2] = slot; who[(a + i) * 2 + 1] = w; }
        for (let i = 0; i < p.index.length; i++) index[b + i] = a + p.index[i];
        a += p.n; b += p.index.length;
      }
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(index, 1));
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('who', new THREE.BufferAttribute(who, 2));
      // The vertices are where they are in the plant, not in the room: say where the room has them, with some space to sway and swell.
      const box = new THREE.Box3(), v = new THREE.Vector3();
      for (const { p, q } of list) { const w = p.wide * 1.15 + 0.12, h = p.top * 1.15 + 0.12; box.expandByPoint(v.set(q.x - w, 0, q.z - w)).expandByPoint(v.set(q.x + w, h, q.z + w)); }
      g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return g;
    }
    const chest = new THREE.Vector3();
    function mesh(g) {
      const o = new THREE.Mesh(g, matt); o.matrixAutoUpdate = false; root.add(o);
      // Asked just before drawing, when the camera has its place for this frame.
      o.onBeforeRender = (renderer, scene, camera) => { if (me) { chest.set(me.x, (me.y || 0) + 0.72, me.z).applyMatrix4(camera.matrixWorldInverse); uniforms.uMe.value.set(chest.x, chest.y, -chest.z); } else uniforms.uMe.value.set(0, 0, 0); };
      return o;
    }

    // ---------- meshes for many ----------
    // near: which of the two is seen (0…1 while one dissolves into the other), goal: which one should be.
    const groups = [], groupOf = new Array(N);
    {
      const closest = (q, list) => list.reduce((best, c, i) => (Math.hypot(c[0] - q.x, c[1] - q.z) < Math.hypot(list[best][0] - q.x, list[best][1] - q.z) ? i : best), 0), found = new Map();
      for (const q of site.PLOTS) {
        const name = q.lot ? `yard${q.lot}` : q.size === 'big' ? `big${q.n}` : q.size === 'flower' ? `bed${closest(q, site.BEDS.map(b => [b.x, b.z]))}` : `clump${closest(q, CLUMPS)}`;
        if (!found.has(name)) { const g = { name, plots: [], near: 0, goal: 0, version: 0, meshes: [null, null], built: [0, 0], tris: [0, 0], x: 0, z: 0, r: 0, d: 0 }; found.set(name, g); groups.push(g); }
        const g = found.get(name); g.plots.push(q); groupOf[place.get(q.n)] = g;
      }
      for (const g of groups) { for (const q of g.plots) { g.x += q.x / g.plots.length; g.z += q.z / g.plots.length; } g.r = Math.max(...g.plots.map(q => Math.hypot(q.x - g.x, q.z - g.z) + PLAN.ROOM[q.size].crown)); }
    }
    const living = g => g.plots.map(q => at[place.get(q.n)]).filter(Boolean);
    const seen = g => { for (const i of [0, 1]) if (g.meshes[i]) g.meshes[i].visible = g.tris[i] > 0 && (i ? g.near > 0 : g.near < 1); };
    function turnNear(g, near) { g.near = near; for (const r of living(g)) if (r.standing && !r.grows) show(r, r.slot); seen(g); }
    // The next bit of work on this group, or false when there is none.
    function step(g) {
      const i = g.goal; if (g.built[i] === g.version) { if (g.near === i || fading) return false; if (reduced) turnNear(g, i); else fading = g; return true; }
      const list = living(g); for (const r of list) if (!r.packs[i]) { shape(r, i); return true; }
      const at0 = list.map(r => ({ p: r.packs[i], slot: r.slot, q: r.q, tall: r.q.size !== 'flower' })), old = g.meshes[i];
      if (fading === g) fading = null;
      if (old) old.geometry.dispose(); const geo = join(at0, i); if (old) { old.geometry = geo; old.frustumCulled = !list.some(r => r.home); } else g.meshes[i] = mesh(geo);
      const stale = g.built[1 - i] !== g.version; g.built[i] = g.version; g.tris[i] = geo.index.count / 3;
      // What was seen till now is out of date, or this is it: from here on, this one.
      if (stale || g.near === i || g.near % 1) {
        g.near = i;
        for (const r of list) { if (!r.standing) { r.standing = true; r.shown = r.known || reduced ? 1 : 0; r.known = true; } if (!r.grows) show(r, r.slot); }
      }
      seen(g); shadows.visible = true; return true;
    }
    // Works for some milliseconds, the nearest first; at least one bit, so that it always comes to an end.
    function work(ms) {
      const end = performance.now() + ms;
      for (const g of groups) { let more = true; while (more && (g.goal !== g.near || g.built[g.goal] !== g.version)) { more = step(g); if (more && performance.now() >= end) return; } }
      for (const done of waiting.splice(0)) done();                        // got through all of them
    }
    // Which groups are near enough to be worth more triangles.
    function choose() {
      if (!eye) return;
      const poor = isSlow(); let sum = 0; for (const g of groups) { g.d = Math.hypot(g.x - eye.x, g.z - eye.z) - g.r - (g.goal ? SLACK : 0); sum += g.tris[0]; }
      groups.sort((a, b) => a.d - b.d);
      for (const g of groups) {
        const more = g.tris[1] && g.built[1] === g.version ? g.tris[1] - g.tris[0] : g.tris[0] * 2, fine = !poor && g.d < NEAR && sum + more <= MOST; if (fine) sum += more;
        if (g.goal !== +fine) { if (fading === g) { fading = null; turnNear(g, g.goal); } g.goal = +fine; }
      }
    }

    // ---------- what stands there ----------
    function record(plant) {
      if (!plant || plant.id == null || typeof plant !== 'object') return null; const q = at1(plant), slot = q ? place.get(q.n) : undefined; if (slot === undefined) return null;
      const max = clamp(Math.round(Number(plant.max)) || 1, 1, 99), stage = clamp(Math.round(Number(plant.stage)) || 1, 1, max), seed = (Number(plant.seed) || 0) >>> 0;
      const colors = (Array.isArray(plant.colors) ? plant.colors : []).filter(c => HEX.test(c)).slice(-14); if (!colors.length) colors.push('#f7a8b8');
      return {
        plant, q, k: max > 1 ? (stage - 1) / (max - 1) : 1, stage, max, colors, key: [plant.kind, stage, max, seed, colors.join()].join('|'), slot, group: groupOf[slot], packs: [null, null], meta: null,
        phase: (q.x * 0.5 + q.z * 0.37 + (seed % 628) / 300) % TAU, standing: false, known: false, shown: 1, grows: false, swell: 1, glow: 0, twist: 0, lx: 0, lz: 0,
      };
    }
    function put(r) { const old = at[r.slot]; if (old && old !== r) { plants.delete(old.plant.id); if (old.plant.id !== r.plant.id) { stop(old); hide(old.slot); shade(old.q, 0); } } const was = plants.get(r.plant.id); if (was && was.slot !== r.slot) drop(was); at[r.slot] = r; plants.set(r.plant.id, r); r.group.version++; }
    function drop(r) { stop(r); if (at[r.slot] === r) at[r.slot] = null; plants.delete(r.plant.id); hide(r.slot); shade(r.q, 0); r.group.version++; }
    // Ends sooner or later whatever happens: also when nothing is drawn for a while, or ever again.
    function promise(list, most) { return new Promise(resolve => { const t = setTimeout(end, most); function end() { clearTimeout(t); resolve(); } list.push(end); }); }

    // It stands somewhere else in its yard now. Its shape stays as it is, only the box round the yard's mesh is another one. A group whose plants are all
    // where they always were has the middle it always had.
    function shift(r, q, air = 0) { r.q = q; r.air = air; if (r.standing && !r.grows) show(r, r.slot); else shade(q, r.meta && r.standing ? r.meta.shade : 0); }
    function centre(g) {
      const all = g.plots.map(q => { const r = at[place.get(q.n)]; return r ? r.q : q; }); g.x = g.z = 0; for (const q of all) { g.x += q.x / all.length; g.z += q.z / all.length; }
      g.r = Math.max(...all.map(q => Math.hypot(q.x - g.x, q.z - g.z) + PLAN.ROOM[q.size].crown));
    }
    // In somebody's hand: it is drawn at { x, z }, y over the ground, until set() is told where it stands; null: back to where it was. Nothing is built for it.
    function carry(id, to) {
      const r = plants.get(id); if (!r || gone) return false; if (r.grows) stop(r); if (!to) { if (r.home) { shift(r, r.home); r.home = null; r.group.version++; } return true; }
      if (!r.home) r.home = r.q; for (const o of r.group.meshes) if (o) o.frustumCulled = false; shift(r, { ...r.home, x: to.x, z: to.z }, to.y || 0); return true;
    }

    function set(list) {
      if (gone) return Promise.resolve();
      const next = new Map(); for (const plant of Array.isArray(list) ? list : []) { const r = record(plant); if (r && !next.has(r.slot)) next.set(r.slot, r); }
      for (const old of [...plants.values()]) { const r = next.get(old.slot); if (!r || r.plant.id !== old.plant.id) drop(old); }
      for (const r of next.values()) {
        const old = plants.get(r.plant.id);
        if (old && old.q !== r.q) { if (old.grows) stop(old); old.home = null; shift(old, r.q); old.group.version++; }
        // The same shape, or news older than what has just been watered (a plant never shrinks): only who it belongs to can be new.
        if (old && (old.key === r.key || (old.max === r.max && old.stage > r.stage))) { old.plant = old.key === r.key ? r.plant : { ...r.plant, stage: old.stage, colors: old.plant.colors, count: old.plant.count }; continue; }
        if (old) { stop(old); r.known = true; r.shown = old.shown; r.twist = old.twist; r.lx = old.lx; r.lz = old.lz; }
        put(r);
      }
      for (const g of groups) { const off = living(g).some(r => r.q !== PLAN.plot(r.q.n)); if (off || g.off) centre(g); g.off = off; }
      const done = promise(waiting, 6000); choose(); work(24); return done;
    }

    // ---------- growing ----------
    // One plant leaves its mesh for a moment: what it was crouches, what it is now springs up. Its new shape is put into
    // the mesh meanwhile, unseen, and takes over in the frame in which this ends.
    function grow(plant, { pour } = {}) {
      const r = gone ? null : record(plant); if (!r) return Promise.resolve();
      let old = plants.get(r.plant.id); if (old && old.slot !== r.slot) old = null;
      if (old && old.grows && old.key === r.key) return growing.get(old).promise;
      const stood = !!old && (old.standing || old.grows);
      if (old) { stop(old); r.twist = old.twist; r.lx = old.lx; r.lz = old.lz; r.swell = old.swell; }
      const near = isSlow() ? 0 : r.group.goal, before = stood ? shape(old, old.packs[near] ? near : old.packs[1 - near] ? 1 - near : near) : null;
      const slot = spare.pop(); r.known = true; put(r); if (slot === undefined) return Promise.resolve();       // too many at once: it simply stands there
      shape(r, near); r.grows = true;
      const make = p => { const o = mesh(join([{ p, slot, q: r.q, tall: r.q.size !== 'flower' }], 0)); o.frustumCulled = false; o.visible = false; return o; };
      const list = [], g = {
        r, slot, t: 0, was: before && { mesh: make(before), meta: old.meta }, now: { mesh: make(r.packs[near]), meta: r.meta }, first: r.k >= 1 && !(old && old.k >= 1), ends: list, stars: null,
        hue: Array.isArray(pour) && HEX.test(pour[pour.length - 1]) ? new THREE.Color(pour[pour.length - 1]).lerp(new THREE.Color(1, 0.9, 0.6), 0.35).toArray() : GOLD, promise: promise(list, LAST * 1000 + 1500),
      };
      growing.set(r, g); hide(r.slot); if (g.first && !reduced) mark(); pose(g); return g.promise;
    }
    const act = { wide: 1, tall: 1, yaw: 0, glow: 0, shake: 1, hue: GOLD, meta: null };
    function pose(g) {
      const { r, t } = g, size = r.q.size, soften = size === 'flower' || size === 'bush' ? 1 : 0.42, down = g.was ? 0.36 : 0.1, u = t - down; act.yaw = act.glow = 0; act.shake = 1; act.hue = g.hue; act.wide = act.tall = 1;
      const crouch = !!g.was && u < 0; g.now.mesh.visible = !crouch; if (g.was) g.was.mesh.visible = crouch; act.meta = crouch ? g.was.meta : g.now.meta;
      if (reduced) { act.glow = 0.5 * (1 - smooth(t / LAST)); return show(r, g.slot, act); }
      if (crouch) { const c = smooth(t / down); act.tall = 1 - 0.32 * soften * c; act.wide = 1 + 0.18 * soften * c; act.glow = 0.55 * c; act.shake = 1 + c; } else {
        // From as large as it was a moment ago to its own size, a little over the mark and back; what goes up gets slimmer.
        const from = g.was ? clamp(g.was.meta.height * (1 - 0.32 * soften) / g.now.meta.height, 0.1, 1) : 0.02, thick = g.was ? clamp(g.was.meta.radius * (1 + 0.18 * soften) / g.now.meta.radius, 0.1, 1.15) : 0.02;
        const rise = 1 - Math.pow(1 - clamp(u / 0.5, 0, 1), 3), calm = 1 - smooth((t - LAST + 0.3) / 0.3), v = Math.max(0, u);
        let q = AIR[size][2] * Math.exp(-4.2 * v) * Math.sin(12 * v); const hop = v - 0.62;
        if (g.first) { if (hop > 0) q += 0.55 * AIR[size][2] * Math.exp(-5.5 * hop) * Math.sin(13 * hop); if (size === 'flower') act.yaw = -TAU * Math.pow(1 - clamp(v / 0.95, 0, 1), 3); else if (size === 'bush') act.yaw = 0.35 * Math.exp(-3.4 * v) * Math.sin(10 * v) * calm; }
        q = 1 + q * calm; act.tall = lerp(from, 1, rise) * q; act.wide = lerp(thick, 1, rise) / Math.sqrt(q);
        act.glow = (g.first ? 0.9 : 0.55) * (1 - smooth(v / (g.first ? 1.15 : 0.8))); act.shake = 1 + (g.first ? 3 : 1.6) * Math.exp(-3 * v) * calm;
      }
      show(r, g.slot, act);
    }
    function grows(dt) {
      for (const g of growing.values()) {
        g.t += dt; if (g.t < LAST) { pose(g); continue; }
        for (const end of g.ends.splice(0)) end();
        if (g.r.group.built[g.r.group.near] === g.r.group.version && g.r.standing) stop(g.r); else { g.t = LAST; pose(g); }
      }
    }
    // Back into its mesh — or out of the way, when something else has happened to it.
    function stop(r) {
      const g = growing.get(r); if (!g) return; growing.delete(r); r.grows = false; r.shown = 1;
      for (const x of [g.was, g.now]) if (x) { root.remove(x.mesh); x.mesh.geometry.dispose(); }
      hide(g.slot); spare.push(g.slot); if (r.standing) show(r, r.slot); for (const end of g.ends.splice(0)) end(); if (g.first) mark();
    }

    // ---------- hearts and little stars ----------
    // Over the plants that shine, and round one that has just opened for the first time.
    let marks = null;
    function mark() {
      if (marks) { root.remove(marks); marks.geometry.dispose(); marks = null; }
      const list = [], add = (r, heart) => {
        const m = r.meta, s = H.sculpt(THREE), R = Math.min(m.radius, 2.6) + 0.14, count = clamp(Math.round(R * 9), 5, 12), z = clamp(0.038 + m.height * 0.014, 0.04, 0.09);
        for (let i = 0; i < count; i++) { const a = TAU * i / count, y = m.height * (0.3 + 0.75 * ((i * 0.618) % 1)); s.add(new THREE.OctahedronGeometry(z * (0.7 + 0.5 * ((i * 0.37) % 1))), i % 3 ? 0xffe39a : 0xfff6dc, Math.sin(a) * R, y, Math.cos(a) * R, { scale: [0.62, 1.25, 0.62] }); }
        list.push({ p: pack(s.geometry()), slot: RING + r.slot, q: r.q, tall: false });
        if (heart) { const h = H.sculpt(THREE); h.add(heartShape(), 0xf2796b); list.push({ p: pack(h.geometry()), slot: HEART + r.slot, q: r.q, tall: false }); }
      };
      for (const r of shining) if (r.meta) add(r, true);
      for (const g of growing.values()) if (g.first && !shining.includes(g.r)) add(g.r, false);
      if (!list.length) return; for (const { slot } of list) hide(slot);
      marks = mesh(join(list, 0)); marks.frustumCulled = false;
    }
    function heartShape() {
      const g = new THREE.SphereGeometry(1, 12, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x * 0.085, (0.74 * y + 0.62 * Math.sqrt(Math.abs(x)) - 0.25) * 0.085, p.getZ(i) * 0.045); }
      g.computeVertexNormals(); return g;
    }
    function shine(ids, seconds = 5) {
      if (gone) return; for (const r of shining) { r.glow = 0; r.swell = 1; if (r.standing && !r.grows && plants.get(r.plant.id) === r) show(r, r.slot); }
      const wanted = ids == null ? [] : typeof ids === 'object' ? [...ids] : [ids]; shining = [...new Set(wanted)].map(id => plants.get(id)).filter(Boolean);
      shineT = 0; shineFor = clamp(Number(seconds) || 5, 0.5, 60); for (const r of shining) if (!r.meta) shape(r, 0); mark();
    }
    function shines(dt) {
      if (shining.length) {
        shineT += dt; if (shineT >= shineFor || shining.some(r => plants.get(r.plant.id) !== r)) { const left = shineFor - shineT, ids = shining.map(r => r.plant.id); shine(left > 0.1 ? ids : [], left); if (left > 0.1) shines(0); return; }
        const come = smooth(shineT / 0.5) * smooth((shineFor - shineT) / 0.6), beat = reduced ? 0.5 : 0.5 - 0.5 * Math.cos(shineT * 4.2);
        for (const r of shining) {
          r.glow = come * (0.55 + 0.45 * beat); r.swell = reduced ? 1 : 1 + come * beat * (r.q.size === 'flower' ? 0.11 : r.q.size === 'big' ? 0.025 : 0.05); if (r.standing && !r.grows) show(r, r.slot);
          const face = eye ? Math.atan2(eye.x - r.q.x, eye.z - r.q.z) : 0;
          write(HEART + r.slot, r.q, { y: r.meta.height * r.swell + 0.2 + (reduced ? 0 : 0.035 * Math.sin(shineT * 3.1)), wide: come * (r.meta.height > 1.6 ? 2.2 : 1.15), tall: come * (r.meta.height > 1.6 ? 2.2 : 1.15), yaw: face, show: come, glow: 0.35 });
          write(RING + r.slot, r.q, { wide: 1 + 0.05 * beat, yaw: reduced ? 0 : shineT * 0.5, show: come, glow: 0.75 });
        }
      }
      for (const g of growing.values()) if (g.first && !g.r.glow && !reduced) { const u = (g.t - 0.5) / 1.0; write(RING + g.r.slot, g.r.q, { wide: 0.4 + 0.85 * (1 - Math.pow(1 - clamp(u, 0, 1), 3)), tall: 0.75 + 0.35 * clamp(u, 0, 1), y: 0.12 * clamp(u, 0, 1), yaw: 0.8 * u, show: smooth(u * 5) * (1 - smooth((u - 0.45) / 0.55)), glow: 0.8 }); }
    }

    // ---------- every frame ----------
    // A flower of mine looks at me when I am near: its head turns, and it leans over a little.
    function greet(dt) {
      for (const r of plants.values()) {
        if (r.q.size !== 'flower' || !r.plant.mine && !r.twist && !r.lx && !r.lz) continue;
        const dx = me ? me.x - r.q.x : 9, dz = me ? me.z - r.q.z : 9, d = Math.hypot(dx, dz), here = r.plant.mine && d < REACH && d > 0.05;
        let turn = 0, lx = 0, lz = 0;
        if (here) {
          const b = r.meta && r.meta.bloom, face = b && Math.hypot(b.x, b.z) > 0.05 ? Math.atan2(b.x, b.z) : 0; turn = turnTo(Math.atan2(dx, dz), face);
          if (Math.abs(turn) > 2.5 && r.twist * turn < 0) turn = Math.sign(r.twist) * Math.PI; turn = clamp(turn, -2.5, 2.5); lx = dx / d * 0.13; lz = dz / d * 0.13;
        }
        if (Math.abs(turn - r.twist) + Math.abs(lx - r.lx) + Math.abs(lz - r.lz) < 0.002) { if (here || !r.twist && !r.lx && !r.lz) continue; r.twist = r.lx = r.lz = 0; } else { const t = reduced ? 0.01 : 1.3; r.twist = ease(r.twist, turn, t, dt); r.lx = ease(r.lx, lx, t, dt); r.lz = ease(r.lz, lz, t, dt); }
        if (r.standing && !r.grows) show(r, r.slot);
      }
    }
    function update(dt, { me: body = null, camera = null } = {}) {
      if (gone) return; dt = clamp(dt || 0, 0, 0.25); clock += dt; me = body; if (camera) eye = camera.position;
      if (!reduced) uniforms.uWind.value.set(clock * 1.25 % TAU, clock * 0.78 % TAU, clock * 1.9 % TAU, clock * 2.6 % TAU);
      look -= dt; if (look <= 0) { look = 0.35; choose(); }
      work(growing.size ? 3 : 5);
      if (fading) { const g = fading, to = g.goal, n = to ? Math.min(1, g.near + dt / FADE) : Math.max(0, g.near - dt / FADE); turnNear(g, n); if (n === to) fading = null; }
      for (const r of plants.values()) if (r.standing && r.shown < 1 && !r.grows) { r.shown = Math.min(1, r.shown + dt / FADE); show(r, r.slot); }
      greet(dt); grows(dt); shines(dt);
      if (moved) { moved = false; state.needsUpdate = true; }
    }

    // ---------- what is under a finger, and where things are ----------
    // Worked out on simple bodies, not on the meshes: a daisy should be as easy to hit as a bush.
    function pick(origin, direction) {
      const l = Math.hypot(direction.x, direction.y, direction.z) || 1, dx = direction.x / l, dy = direction.y / l, dz = direction.z / l; let best = null, least = Infinity;
      // Near to an upright rod from the ground to h? The distance along the ray, or -1. Fingers are as wide far away as near by.
      let miss = 0;
      const rod = (x, z, y0, h, r) => {
        const wx = origin.x - x, wz = origin.z - z, a = dx * dx + dz * dz; let t = a > 1e-6 ? -(wx * dx + wz * dz) / a : 0; let y = clamp(origin.y + dy * t, y0, h);
        t = (x - origin.x) * dx + (y - origin.y) * dy + (z - origin.z) * dz; y = clamp(origin.y + dy * t, y0, h); t = (x - origin.x) * dx + (y - origin.y) * dy + (z - origin.z) * dz;
        miss = Math.hypot(origin.x + dx * t - x, origin.y + dy * t - y, origin.z + dz * t - z); return t > 0.2 && miss < r + t * 0.012 ? Math.max(0.05, t - Math.min(r, miss < r ? Math.sqrt(r * r - miss * miss) : 0)) : -1;
      };
      const egg = (x, y, z, rx, ry, rz) => {
        const ox = (origin.x - x) / rx, oy = (origin.y - y) / ry, oz = (origin.z - z) / rz, ex = dx / rx, ey = dy / ry, ez = dz / rz, a = ex * ex + ey * ey + ez * ez, b = ox * ex + oy * ey + oz * ez, c = ox * ox + oy * oy + oz * oz - 1, d = b * b - a * c;
        return c <= 0 || d < 0 ? -1 : (-b - Math.sqrt(d)) / a;       // from within a crown one means what is outside it
      };
      // Where a crown has opened to show my doll, one points at what is behind it.
      const far = me ? Math.hypot(me.x - origin.x, 0.72 + (me.y || 0) - origin.y, me.z - origin.z) : 0, aside = me ? Math.hypot(origin.x + dx * far - me.x, origin.y + dy * far - 0.72 - (me.y || 0), origin.z + dz * far - me.z) : 9;
      for (const r of plants.values()) {
        if (!r.meta) continue; const { x, z, size } = r.q, m = r.meta; let t, more = 0;
        if (m.crown) {
          const c = m.crown, trunk = rod(x, z, 0, c.y, Math.max(0.16, PLAN.ROOM[size].block * r.k)), leaves = egg(x + c.x, c.y, z + c.z, c.rx * 0.94, c.ry * 0.94, c.rz * 0.94);
          t = trunk > 0 && leaves > 0 ? Math.min(trunk, leaves) : Math.max(trunk, leaves);
        } else if (size === 'bush' && r.k > 0.15) t = egg(x, m.height * 0.5, z, m.radius * 1.02, m.height * 0.56, m.radius * 1.02);
        else { t = rod(x, z, 0.05, Math.max(0.16, m.height * 0.9), Math.max(0.2, m.radius)); more = miss * 7; }                   // of two flowers, the one more nearly meant, though it be the farther
        if (size !== 'flower' && me && (aside < 1.15 && t < far - 0.6 || t < Math.min(far, 9) * 0.35)) continue;
        if (t > 0 && t + more < least) { least = t + more; best = { plant: r.plant, t }; }
      }
      return best;
    }
    const of = id => { const r = plants.get(id); return r ? { x: r.q.x, z: r.q.z, height: r.meta ? r.meta.height : 0.2 } : null; };
    const spots = () => [...plants.values()].filter(r => r.k >= 1 && r.meta).map(({ plant, q, meta: { bloom, perches } }) => ({ plant, bloom: bloom && { x: q.x + bloom.x, y: bloom.y, z: q.z + bloom.z, r: bloom.r }, perches: perches.map(p => ({ x: q.x + p.x, y: p.y, z: q.z + p.z })) }));
    function twigs(id, n) {
      const r = plants.get(id), p = r && r.meta && (r.packs[1] || r.packs[0]); if (!p || !p.n || r.k < 1) return [];
      const m = r.meta, c = m.crown || { x: 0, y: m.height * 0.5, z: 0, ry: m.height * 0.5 }, y = c.y - c.ry * (m.crown ? 0.3 : -0.12), out = [];
      for (let i = 0; i < n; i++) {
        const a = r.plant.seed % 628 / 100 + i / n * TAU, sx = Math.sin(a), sz = Math.cos(a); let best = 0, most = -Infinity;
        for (let j = 0; j < p.n; j++) {
          const px = p.pos[j * 3] - c.x, pz = p.pos[j * 3 + 2] - c.z, s = px * sx + pz * sz - Math.abs(px * sz - pz * sx) * 1.4 - Math.abs(p.pos[j * 3 + 1] - y) * 1.6; if (s > most) { most = s; best = j; }
        }
        out.push({ x: r.q.x + p.pos[best * 3], y: p.pos[best * 3 + 1], z: r.q.z + p.pos[best * 3 + 2], a });
      }
      return out;
    }

    function dispose() {
      if (gone) return; for (const r of [...growing.keys()]) stop(r); gone = true; for (const done of waiting.splice(0)) done();
      if (root.parent) root.parent.remove(root); root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); root.clear(); shadows.material.dispose(); matt.dispose(); state.dispose(); plants.clear(); at.fill(null); shining = []; marks = null;
    }

    function settle() {
      for (const r of plants.values()) if (r.twist || r.lx || r.lz) { r.twist = r.lx = r.lz = 0; if (r.standing && !r.grows) show(r, r.slot); }
      for (const r of plants.values()) if (r.standing && r.shown < 1 && !r.grows) { r.shown = 1; show(r, r.slot); }
    }
    const api = { get clock() { return clock; }, set clock(s) { clock = s; }, get resting() { return !fading && !growing.size && groups.every(g => g.built[g.goal] === g.version && g.near === g.goal); }, settle, all: () => [...plants.values()].map(r => r.plant), root, set, grow, carry, shine, update, pick, spots, of, twigs, dispose };
    root.userData.still = { kind: 'plants', of: api };                 // it is on photos: js/hall-backdrop.js
    if (H.isLocal) api.debug = { groups, plants, growing, get busy() { return groups.some(g => g.built[g.goal] !== g.version || g.near !== g.goal); }, uniforms };       // for trying things out on one's own computer
    return api;
  }
})(window.Hall);
