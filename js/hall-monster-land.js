// Hall.monsterLand — what the ateliers' village is like because of the blot that eats colours (먹보 얼룩, 2027-01-01): grey where
// it has eaten, with blots of ink lying about, three easels with a picture on either side that come up out of the green, and a rainbow once it is gone. Part E of
// js/hall-monster-plan.js, which says what all of this is for. Needs hall-core.js, hall-garden-plan.js, hall-village-plan.js,
// hall-water-plan.js, hall-monster-plan.js, hall-garden-easels.js; asks js/hall-world.js for the room that stands (world.photo).
//
// Hall.monsterLand.create({ THREE, world, actors, settings, reduced, colorsOf }) -> land
//        colorsOf(img) -> ['#rrggbb', …]   js/hall.js's own, so that a picture gives the same colours here as anywhere else
//   land.enter(village)              I am in that village, or 'garden': in the garden's first zone, where the easels stand on waterPlan.EASELS and nothing ever turns grey. May be called before its room stands, and again
//   land.leave()                     somewhere else: nothing is grey any more, no easel, no rainbow
//   land.update(dt)                  once a frame, after world.update
//   land.busy                        something of all this is moving: worth every frame
//   land.easels(works | null)        three works (as js/hall-data.js has them) on EASELS, rising out of the grass; or away, back into it
//   land.before(x, z, yaw)           { i, work, colors, wait, art } | null      the easel somebody there stands at, on whichever side and wherever they look: within FILL of its middle, as the stitches round it show. wait: its picture has not come yet (colors []); art: as in world.arts, for actors.soak
//   land.pick(hit, ev)               { kind: 'easel', i, work, stand, d } | null      hit: what world.pick has answered, or null; ev: the pointer event, or { clientX, clientY }: then an easel behind what was hit is
//                                    not meant. Without ev, hit may be a ray { origin, direction } or the floor ({ kind: 'floor', x, z }: the easel may have been in between). d: metres from the camera. stand: before it or behind it, whichever is nearer to me and free
//   land.picture(i)                  the picture on that easel as it has come, an <img> or a <canvas>, or null
//   land.grey(k, stains)             how grey it is, 0 … 1, and which stains are still there ([bool × 20]; null: all of them). What changes while I am there changes
//                                    softly: ink drains the colours round it, and where a stain has gone they come back from there. What I find on coming in is simply there
//   land.stain(x, z, r = 0.35)       the stain a shot there hits, or -1
//   land.splash(i, hits, color)      it has been hit so often now, in that colour; WASH times and it dissolves, here at once, whatever the database still says for a moment
//   land.broken(seat)                the bench that seat (its id) belongs to is broken just now: for actors.reserved, if nobody is to sit down there
//   land.bow(k)                      the rainbow over the village, 0 … 1, whatever the sky does
//   land.blocks                      [{ x, z, r }] of what stands there just now
//   land.dispose()
// Hall.monsterLand.easels({ THREE, world, actors, reduced, colorsOf }) -> easels        the easels alone, in the garden (waterPlan.EASELS, FILL), for the water fight: js/hall-water.js
//   easels.set(works | null, now)    as land.easels; now: they are simply there (I come back into the garden) · update(dt) once a frame after world.update, wherever I am · before, pick, picture, blocks, busy, dispose as above · colors(i) of that picture, [] while it has not come · forget() at once, without going down
//
// HOW THE COLOURS GO. No veil over the picture: dolls, cats, sky, sea and works of art keep theirs, so it is done in the materials of what is
// the village's — ground, houses, fences, plants, all that stands in the yards and on the green. None of those files knows of it, and
// NOTHING of theirs is touched before it is grey for the first time: only then a last line is added to each of their shaders (dress), which
// asks one number and a small chart of the village how much colour is left at that place. Where a point is follows from where it lands on the
// screen, so it does not matter how a shader has put it there. Once all of the colours are back (and on leaving) the line is taken out again (undress).
// A material others use as well (the matt one of every doll, the flat one of every room and of the photos) is not dressed but
// replaced, on these things alone, by a twin that is.
// The programs are made beforehand, a few at a time, while the easels stand or as one comes in (warm), and only then put on.
// What is see-through (shadows, letters, sparkles) only loses its hue: made paler, a shadow would shine.
//
// WHAT IS BROKEN   What the village has in common (the gifts on its common ground, its benches, the jar by the well, the two heaps of stones) leans and is cracked meanwhile, each with the stain
// nearest to it: washed, it hops back into its place, whole and in its colours. It is only seen, and no mesh of its own: a thing is a part of some large mesh, so the same added lines turn all the
// corners that lie in its place (breaks). What is in the way, what one can press or sit on stays where it was; a bench somebody sits on stands straight as long.
// Nobody's own house, yard things or plants are broken. The light of a lamp leans with it.
//
// DRAW CALLS   the easels' wood 1, a picture on each of their six sides, the stitches round them 1, the stains 1, the rainbow and what is broken none (they are the sky's and the village's own).
"use strict";
(function (H) {
  const P = H.monsterPlan, G = H.gardenPlan, V = H.village; if (!P || !G || !V) return;
  const { clamp, smooth, forward, turnTo, rng } = H.util, N = P.STAINS.length, WASH = P.WASH;
  const AT = H.sky ? H.sky.TINT_AT : -20;                         // the colour of the evening is laid over all that is drawn before (js/hall-sky-plan.js)
  const MINE = 20, LATE = 1200, COMING = 1.2, RISE = 1.5, DOWN = 2.25, BOW = 4;      // seconds the database may still say that a stain I have washed off is there · ms after which the curtain is open · just come in: nothing moves · an easel takes to come up, and from how deep · the rainbow
  const DRAIN = P.FADE, BACK = P.FADE * 1.5;                      // seconds for the colours to go, and to come back

  // ==================== grey ====================
  // The chart: how grey each spot is, a point every 70 cm. Round the village it ends: the hills beyond the walls keep their colours.
  const W = V.site.W, D = V.site.D, CHART = { w: 72, h: 68, x: W / 2 + 5, z: D / 2 + 5 }, SOFT = 1.9;
  const spot = (i, j) => [((i + 0.5) / CHART.w * 2 - 1) * CHART.x, ((j + 0.5) / CHART.h * 2 - 1) * CHART.z];
  // To which stains a spot belongs: the nearest three, softly. Worked out once.
  let near = null;
  function share() {
    if (near) return near; const n = CHART.w * CHART.h, who = new Uint8Array(n * 3), much = new Float32Array(n * 3), far = new Float32Array(n * 3), edge = new Float32Array(n), reach = new Float32Array(N);
    for (let j = 0, t = 0; j < CHART.h; j++) for (let i = 0; i < CHART.w; i++, t++) {
      const [x, z] = spot(i, j), all = P.STAINS.map((s, k) => [Math.hypot(s.x - x, s.z - z), k]).sort((a, b) => a[0] - b[0]).slice(0, 3); let sum = 0;
      all.forEach(([d, k], q) => { const w = Math.exp((all[0][0] ** 2 - d * d) / 5); who[t * 3 + q] = k; far[t * 3 + q] = d; much[t * 3 + q] = w; sum += w; });
      for (let q = 0; q < 3; q++) { much[t * 3 + q] /= sum; if (much[t * 3 + q] > 0.02) reach[who[t * 3 + q]] = Math.max(reach[who[t * 3 + q]], far[t * 3 + q]); }
      edge[t] = 1 - smooth((Math.max(Math.abs(x) - W / 2, Math.abs(z) - D / 2) - 0.2) / 3.6);
    }
    return (near = { who, much, far, edge, reach });
  }

  const VARYING = 'varying vec3 vGreyAt; varying vec4 vGreyOf;\n';      // where it is (or would be, were it whole) · is it one of the things that break; how grey that one is, and how cracked; where along it
  // Where on earth this point is, out of where it is on the screen.
  const WHERE = () => `
    { float w_ = gl_Position.w; vec3 v_ = vec3((gl_Position.x + projectionMatrix[2][0] * w_) / projectionMatrix[0][0], (gl_Position.y + projectionMatrix[2][1] * w_) / projectionMatrix[1][1], -w_);
      vGreyAt = cameraPosition + vec3(dot(viewMatrix[0].xyz, v_), dot(viewMatrix[1].xyz, v_), dot(viewMatrix[2].xyz, v_)); vGreyOf = vec4(0.);
      #if GREY_MOVES
        // (a corner some shader has thrown out of the picture stays out of it)
        vec2 cell_ = vGreyAt.xz / vec2(${(CHART.x * 2).toFixed(2)}, ${(CHART.z * 2).toFixed(2)}) + .5;
        if (uGreyK > 0. && gl_Position != vec4(2., 2., 2., 1.) && cell_ == clamp(cell_, 0., .9999)) {
          int n_ = int(texelFetch(uGreyCells, ivec2(cell_ * vec2(${CELLS.w}., ${CELLS.h}.)), 0).r * 255. + .5) - 1;
          if (n_ >= 0) {
            vec4 a_ = texelFetch(uGreyHow, ivec2(0, n_), 0), b_ = texelFetch(uGreyHow, ivec2(1, n_), 0), c_ = texelFetch(uGreyHow, ivec2(2, n_), 0), d_ = texelFetch(uGreyHow, ivec2(3, n_), 0);
            vec2 o_ = vGreyAt.xz - a_.xy, l_ = vec2(a_.z * o_.x - a_.w * o_.y, a_.w * o_.x + a_.z * o_.y);
            if (abs(l_.x) < b_.x && abs(l_.y) < b_.y) {
              vGreyOf = vec4(1., b_.z, b_.w, b_.x > b_.y ? l_.x : l_.y); float ct_ = cos(d_.z), st_ = sin(d_.z), y_ = vGreyAt.y * d_.w; o_ = vec2(ct_ * o_.x + st_ * o_.y, ct_ * o_.y - st_ * o_.x);
              float s_ = dot(o_, c_.xy) - d_.x; vec2 side_ = o_ - c_.xy * (s_ + d_.x); o_ = side_ + c_.xy * (d_.x + s_ * c_.w + y_ * c_.z); y_ = y_ * c_.w - s_ * c_.z + d_.y;
              if (c_.z != 0. || d_.y != 0. || d_.z != 0. || d_.w != 1.) gl_Position = projectionMatrix * viewMatrix * vec4(a_.x + o_.x, y_, a_.y + o_.y, 1.);
            }
          }
        }
      #endif
    }
  `;
  // The things that break: which one a spot belongs to (a point every 25 cm), and how each of them stands just now, four points a thing:
  // x, z, cos, sin · half its width and depth, how grey, how cracked · the way it leans, sin and cos of how far · what it turns over, how high it is, turned by, squeezed to.
  const CELLS = { w: 200, h: 192 }, MANY = 32;
  const HEAD = 'uniform float uGreyK; uniform sampler2D uGreyCells; uniform sampler2D uGreyHow;\n';
  // A drawing in pencil that was never coloured in: light paper, soft grey, a few strokes where it is darker.
  const GREYED = `
    uniform float uGreyK; uniform sampler2D uGreyMap;
    vec3 greyed(vec3 c) {
      float left = texture2D(uGreyMap, vGreyAt.xz / vec2(${(CHART.x * 2).toFixed(2)}, ${(CHART.z * 2).toFixed(2)}) + .5).r; if (vGreyOf.x > .5) left = vGreyOf.y; if (left <= 0.) return c;
      vec2 q = vGreyAt.xz + vGreyAt.y * vec2(.5, .35); float rag = sin(q.x * 2.3 + sin(q.y * 1.7) * 1.4) * sin(q.y * 2.9 + sin(q.x * 2.1) * 1.2), m = uGreyK * smoothstep(.18, .82, left + rag * .3 * left * (1. - left) * 2.);
      bool screen = linearToOutputTexel(vec4(.5)).r > .6; vec3 s = screen ? c : pow(max(c, 0.), vec3(1. / 2.2)); float l = dot(s, vec3(.30, .59, .11));
      #if GREY_PALE
        // Strokes in patches, each patch its own way, and each stroke lifted now and then.
        float turn = sin(q.x * .9 + 1.7 * sin(q.y * .6)) + sin(q.y * 1.1 + 1.3 * sin(q.x * .7)); vec2 way = turn > 0. ? vec2(.78, .62) : vec2(.5, -.86);
        float y = dot(q, way) * 44. + vGreyAt.y * 30. + 1.6 * sin(dot(q, way.yx) * 1.9), f = fwidth(y), lift = sin(dot(q, vec2(-way.y, way.x)) * 3.1 + floor(y / 6.2832) * 2.4);
        float line = smoothstep(.1, .95, sin(y)) * smoothstep(2., .6, f) * smoothstep(-.55, .25, lift) * smoothstep(.08, .7, abs(turn));
        float p = .36 + .62 * l; p *= 1. - .17 * line * smoothstep(.95, .35, l); 
        // Cracks: a jagged line a little beside the middle (a thin post has none), and one more every 70 cm along what is long; each only here and there.
        if (vGreyOf.x > .5 && vGreyOf.z > 0.) {
          float h = vGreyAt.y * 4.1 + dot(vGreyAt.xz, vec2(1.9, 2.3)), zig = (abs(fract(h) - .5) - .25) * .24 + (abs(fract(h * 2.7 + .3) - .5) - .25) * .09, a = vGreyOf.w + .21, d = abs(mod(a + zig, .7) - .35), w = fwidth(a + zig);
          float twig = abs(mod(a + zig + (fract(h * .5) - .3) * .5, .7) - .35), crack = max(smoothstep(.008 + w, .004, d), .8 * step(.3, fract(h * .5)) * step(fract(h * .5), .62) * smoothstep(.005 + w, .002, twig)); p *= 1. - .46 * crack * vGreyOf.z * smoothstep(.05, .012, w) * smoothstep(-.35, .1, sin(h * 1.37 + 9. * floor(a / .7)));
        }
        vec3 g = p * vec3(1., .988, .968);
      #else
        vec3 g = vec3(l);
      #endif
      s = mix(s, mix(g, s, .07), m); return screen ? s : pow(s, vec3(2.2));
    }
  `;

  // A picture all of them share. Whoever clears a room away empties every place for a picture its materials have: this one stays filled (and a picture thrown away comes again by itself).
  const kept = t => ({ get value() { return t; }, set value(v) { /* not theirs */ } });
  function greys({ THREE, world, more = {} }) {
    const data = new Uint8Array(CHART.w * CHART.h), map = new THREE.DataTexture(data, CHART.w, CHART.h, THREE.RedFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    const U = { uGreyK: { value: 0 }, uGreyMap: kept(map), ...more }, dressed = new Map(), worn = new Map(), swapped = new Map(), warmed = new Map(), R = world.renderer;
    const last = (code, add) => { const i = code.lastIndexOf('}'); return code.slice(0, i) + add + code.slice(i); };
    function dress(m, moves = 0) {
      if (dressed.has(m)) return m; const own = k => (Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null); dressed.set(m, { f: own('onBeforeCompile'), key: own('customProgramCacheKey') }); const before = m.onBeforeCompile, key = m.customProgramCacheKey(), pale = m.transparent ? 0 : 1;
      m.onBeforeCompile = function (s, r) {
        before.call(m, s, r); Object.assign(s.uniforms, U);
        s.vertexShader = `#define GREY_MOVES ${moves}\n` + HEAD + VARYING + last(s.vertexShader, WHERE()); s.fragmentShader = `#define GREY_PALE ${pale}\n` + VARYING + GREYED + last(s.fragmentShader, '\n if (uGreyK > 0.) gl_FragColor.rgb = greyed(gl_FragColor.rgb);\n');
      };
      m.customProgramCacheKey = () => key + '|grey' + pale + moves; m.needsUpdate = true; return m;
    }
    const twins = () => [...worn.values()].flat().filter(Boolean);
    // As it was: three.js still has its own program of it and goes back to that.
    function undress() {
      for (const [o, [m, t]] of swapped) if (o.material === t) o.material = m; swapped.clear(); const spare = new Set([...twins(), ...warmed.values()]);
      for (const [m, { f, key }] of dressed) { if (spare.has(m)) continue; if (f) m.onBeforeCompile = f; else delete m.onBeforeCompile; if (key) m.customProgramCacheKey = key; else delete m.customProgramCacheKey; m.needsUpdate = true; dressed.delete(m); }
    }
    // The same material once more, not dressed yet: with the very uniforms of the first, never a copy of them.
    function copy(m) {
      if (m.isShaderMaterial) { const t = new THREE.ShaderMaterial(); for (const k of ['vertexShader', 'fragmentShader', 'defines', 'glslVersion', 'side', 'transparent', 'vertexColors', 'blending', 'depthWrite', 'depthTest', 'depthFunc', 'toneMapped', 'premultipliedAlpha', 'polygonOffset', 'forceSinglePass']) t[k] = m[k]; t.uniforms = { ...m.uniforms }; return t; }
      const was = m.userData; let t; try { m.userData = {}; t = m.clone(); } finally { m.userData = was; } const key = m.customProgramCacheKey(), before = m.onBeforeCompile; t.onBeforeCompile = (s, r) => before.call(m, s, r); t.customProgramCacheKey = () => key; return t;
    }
    // (what belongs to the sky, adds light or is laid over things is left alone)
    const mine = m => !!m && !Array.isArray(m) && m.blending === THREE.NormalBlending && m.visible !== false && !(m.uniforms && (m.uniforms.orb || m.uniforms.puffs));
    // What lies flat on the ground, and what is see-through, does not lean with what stands there.
    const high = o => { if (o.material.transparent) return 0; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.max.y - g.boundingBox.min.y > 0.06 ? 1 : 0; };
    const wear = o => { const m = o.material; if (!mine(m) || dressed.has(m)) return; if (m.isShaderMaterial || !m.userData.shared) dress(m, high(o)); else { const k = high(o), two = worn.get(m) || [null, null]; worn.set(m, two); const t = two[k] || (two[k] = dress(copy(m), k)); swapped.set(o, [m, t]); o.material = t; } count++; }; let count = 0;

    // All that is the village's: its room, and what grows there.
    const fruit = o => o.isMesh && !!o.material && !Array.isArray(o.material) && o.material.customProgramCacheKey().startsWith('hall-fruits');
    function each(f) {
      const photo = world.photo, p = photo && photo.plan, root = photo && photo.root; if (!p || !root) return; const not = new Set([p.land && p.land.heaps && p.land.heaps.group, p.sky && p.sky.air && p.sky.air.group, p.sky && p.sky.lamps && p.sky.lamps.group]);
      const go = o => { if (not.has(o) || (o.userData.unseen && o.isInstancedMesh)) return; if (o.isMesh && o.material) f(o); for (const k of o.children) go(k); }; go(root);
      for (const o of world.scene.children) { const kind = o.userData.still && o.userData.still.kind; if (kind === 'plants' || kind === 'ring' || o.children.some(fruit)) go(o); }
    }
    // Programs are kept by three.js under the text they are made of: a spare material that has one keeps it for all that will want it.
    const sort = o => { const m = o.material; return [m.type, high(o), m.customProgramCacheKey(), m.vertexShader, m.fragmentShader, m.transparent, m.side, !!m.map, m.vertexColors, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, !!(o.geometry && o.geometry.attributes.color && o.geometry.attributes.color.itemSize === 4)].join('|'); };
    let queue = null, ready = false, since = 0;
    function warm() { if (queue || ready) return; queue = []; since = performance.now(); each(o => { if (!mine(o.material) || dressed.has(o.material)) return; const k = sort(o); if (!warmed.has(k)) { warmed.set(k, null); queue.push([k, o]); } }); }
    function warming(many) {
      for (; many > 0 && queue.length; many--) {
        const [k, o] = queue.shift(), m = o.material; if (!mine(m) || dressed.has(m)) continue; const t = dress(copy(m), high(o)); warmed.set(k, t);
        try { o.material = t; if (R && R.compile) R.compile(o, world.camera, world.scene); } catch (e) { console.warn('hall monster land program:', e); } finally { o.material = m; }
      }
      if (queue.length) return;
      const open = [...warmed.values()].some(t => { const q = t && R && R.properties && R.properties.get(t), g = q && q.currentProgram; return !!g && !!g.isReady && !g.isReady(); });
      if (!open || performance.now() - since > 5000) { ready = true; queue = null; }
    }
    return {
      U, data, map, warm, get ready() { return ready; }, get warming() { return !!queue; }, step(hurry) { if (queue && !ready) warming(hurry ? 99 : 1); },
      wear() { count = 0; each(wear); return count; }, undress, get on() { return dressed.size > twins().length + [...warmed.values()].filter(Boolean).length || swapped.size > 0; },
      // For one picture that is to be without any of it: the number down, and everything in its own material.
      off(yes) { for (const [o, [m, t]] of swapped) if (o.material === (yes ? t : m)) o.material = yes ? m : t; }, anew() { queue = null; ready = false; for (const [k, t] of warmed) if (!t) warmed.delete(k); }, get programs() { return warmed.size; },
      dispose() { U.uGreyK.value = 0; undress(); map.dispose(); for (const t of [...warmed.values(), ...twins()]) if (t) t.dispose(); },
    };
  }

  // ==================== what is broken ====================
  // How each of them leans: degrees, and turned askew by how many. What is long leans along itself, as if it had lost a leg; the rest to some side, always the same one.
  const LEAN = { lamp_globe: [15, 0], lamp_twin: [13, 20], lamp_stone: [13, 14], garden_lamp: [17, 0], planter_round: [26, 0], pinwheel: [23, 10], bird_table: [18, 0], stone_cat: [20, 18], bench_painted: [8, 9], bench_log: [9, 12], swing_bench: [7, 5], parasol_table: [11, 8],
    flower_cart: [13, 10], jangdok: [10, 8], campfire: [7, 15], bench: [7, 7], jar: [27, 0], tower: [7, 0] }, OTHER = [11, 8], LONG = /bench|cart/;
  const FALL = 0.75, MEND = 1.25;                                 // seconds it takes to lose its footing, and to hop back
  function breaks({ THREE, actors, world, reduced }) {
    const cells = new Uint8Array(CELLS.w * CELLS.h), which = new THREE.DataTexture(cells, CELLS.w, CELLS.h, THREE.RedFormat), how = new Float32Array(MANY * 16), stand = new THREE.DataTexture(how, 4, MANY, THREE.RGBAFormat, THREE.FloatType); which.needsUpdate = stand.needsUpdate = true;
    let list = [], sign = '', stale = true, lit = null;            // lit: { lamps, set, all }: the lamps of the sky while some lean
    const itemOf = key => (window.atelierItem ? window.atelierItem(key) : null);
    function gather() {
      const photo = world.photo, p = photo && photo.plan; if (!p) return []; const out = [], put = (id, key, x, z, yaw, w, d, seats) => out.push({ id, key, x, z, yaw, w: w / 2, d: d / 2, seats });
      for (const b of p.benches) if (b.kind === 'bench' && b.yard === undefined) put('b' + b.id, 'bench', b.x, b.z, b.yaw, b.w + 0.08, 0.74, b.seats.map(q => q.id));
      for (const k of p.pots) if (k.kind === 'jar' || k.kind === 'tower') put(k.kind + k.x, k.kind, k.x, k.z, 0, k.r * 2 + (k.kind === 'jar' ? 0.16 : 0.1), k.r * 2 + (k.kind === 'jar' ? 0.16 : 0.1), []);
      const seats = p.seats || []; for (const t of photo.gifts ? photo.gifts() : []) { const it = itemOf(t.key); if (it) put('g' + t.spot + t.key, t.key, t.x, t.z, t.yaw, it.w + 0.16, it.d + 0.16, seats.filter(q => String(q.id).startsWith(`g${t.spot}-`)).map(q => q.id)); }
      return out.slice(0, MANY);
    }
    // long: the stains that have been there for a while. What I find there (on coming in, or a present put up just now) is broken already; otherwise I see it fall.
    function look(long) {
      const all = gather(), is = all.map(k => k.id).join(); if (is === sign) return; sign = is; const was = new Map(list.map(k => [k.id, k]));
      list = all.map(k => {
        let stain = 0, least = Infinity; P.STAINS.forEach((s, i) => { const d = Math.hypot(s.x - k.x, s.z - k.z) - s.r; if (d < least) { least = d; stain = i; } });
        const old = was.get(k.id), r = rng(Math.round((k.x + 40) * 100) * 7919 + Math.round((k.z + 40) * 100)), [deg, turn] = LEAN[k.key] || OTHER, flip = r() < 0.5 ? -1 : 1, t = LONG.test(k.key) ? k.yaw + (k.w >= k.d ? 0 : Math.PI / 2) + (flip > 0 ? 0 : Math.PI) : r() * Math.PI * 2, D = { x: Math.cos(t), z: -Math.sin(t) };
        const c = Math.cos(k.yaw), s = Math.sin(k.yaw), reach = Math.abs(c * D.x - s * D.z) * (k.w - 0.08) + Math.abs(s * D.x + c * D.z) * (k.d - 0.08);
        return { ...k, c, s, stain, D, far: deg * Math.PI / 180, turn: (r() < 0.5 ? -1 : 1) * turn * Math.PI / 180, over: reach * 0.55, wait: 0.2 + 0.35 * r(), on: old ? old.on : long[stain], t: old ? old.t : 1, up: old ? old.up : 0 };
      });
      cells.fill(0); list.forEach((k, n) => {
        const R = Math.hypot(k.w, k.d) + 0.3, px = x => (x / (CHART.x * 2) + 0.5) * CELLS.w, pz = z => (z / (CHART.z * 2) + 0.5) * CELLS.h;
        for (let j = Math.max(0, Math.floor(pz(k.z - R))); j <= Math.min(CELLS.h - 1, pz(k.z + R)); j++) for (let i = Math.max(0, Math.floor(px(k.x - R))); i <= Math.min(CELLS.w - 1, px(k.x + R)); i++) {
          const x = ((i + 0.5) / CELLS.w - 0.5) * CHART.x * 2 - k.x, z = ((j + 0.5) / CELLS.h - 0.5) * CHART.z * 2 - k.z; if (Math.abs(k.c * x - k.s * z) < k.w + 0.19 && Math.abs(k.s * x + k.c * z) < k.d + 0.19) cells[j * CELLS.w + i] = n + 1;
        }
      }); which.needsUpdate = true; stale = true;
    }
    // Somebody sits there: it stands straight for them.
    const sat = k => k.seats.length > 0 && ((actors && actors.people) || []).some(a => a.seat && k.seats.includes(a.seat)) || (k.seats.length > 0 && (world.folk || []).some(a => a.y > 0.1 && Math.hypot(a.x - k.x, a.z - k.z) < 1.3));
    // Where it is in falling or hopping back: how far it leans (1: all of it), how high, squeezed to, how grey, how cracked.
    function pose(k) {
      const t = k.t; if (k.on) { if (t >= 1) return [1, 0, 1, 1, 1]; const q = t; return [q < 0.55 ? 1.25 * smooth(q / 0.55) : 1 + 0.25 * Math.cos((q - 0.55) / 0.45 * Math.PI * 2.5) * (1 - (q - 0.55) / 0.45), 0, 1, smooth(q / 0.6), smooth((q - 0.35) / 0.2)]; }
      if (t >= 1) return [0, 0, 1, 0, 0]; const hop = (a, b) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0), press = (a, w) => Math.max(0, 1 - Math.abs(t - a) / w);
      return [1 - smooth((t - 0.12) / 0.34) * 1.12 + 0.12 * smooth((t - 0.46) / 0.3), 0.42 * hop(0.12, 0.56) + 0.13 * hop(0.62, 0.86), 1 - 0.2 * press(0.08, 0.09) + 0.1 * hop(0.16, 0.5) - 0.17 * press(0.59, 0.07) - 0.07 * press(0.89, 0.07), 1 - smooth((t - 0.1) / 0.4), t < 0.3 ? 1 : 0];
    }
    function update(dt, on, k1) {
      let busy = stale; stale = false;
      for (const k of list) {
        if (!!on[k.stain] !== k.on) { k.on = !!on[k.stain]; k.t = reduced ? 1 : -(k.on ? k.wait : k.wait + 0.25) / (k.on ? FALL : MEND); busy = true; if (k.on) k.hold = false; }
        if (k.t < 1) { k.t = Math.min(1, k.t + dt / (k.on ? FALL : MEND)); busy = true; } const to = k.on && sat(k) ? 1 : 0; if (k.up !== to) { k.up = reduced ? to : clamp(k.up + (to > k.up ? dt : -dt) / 0.4, 0, 1); busy = true; }
      }
      if (!busy) return false;
      list.forEach((k, n) => {
        const before = k.t < 0, [a, lift, tall, grey, crack] = before ? (k.on ? [0, 0, 1, 0, 0] : [1, 0, 1, 1, 1]) : pose(k), m = a * (1 - smooth(k.up)) * k1, w = k.far * m, sw = Math.sin(w), cw = Math.cos(w);
        how.set([k.x, k.z, k.c, k.s, k.w, k.d, grey, crack, k.D.x, k.D.z, sw, cw, k.over, lift, k.turn * m, tall], n * 16);
      });
      stand.needsUpdate = true; shine(); return true;
    }
    // ---- the light of its lamp ----
    function moved(q) {
      for (let n = 0; n < list.length; n++) {
        const k = list[n], o = n * 16, x = q.x - k.x, z = q.z - k.z; if (!how[o + 10] && !how[o + 13] && !how[o + 14]) continue; if (Math.abs(k.c * x - k.s * z) >= k.w || Math.abs(k.s * x + k.c * z) >= k.d) continue;
        const c = Math.cos(how[o + 14]), s = Math.sin(how[o + 14]), y = q.y * how[o + 15], a = c * x + s * z, b = c * z - s * x, e = a * k.D.x + b * k.D.z - k.over, go = k.over + e * how[o + 11] + y * how[o + 10] - (e + k.over); return { ...q, x: k.x + a + k.D.x * go, y: y * how[o + 11] - e * how[o + 10] + how[o + 13], z: k.z + b + k.D.z * go };
      }
      return q;
    }
    function shine() {
      const sky = world.photo && world.photo.plan && world.photo.plan.sky, lamps = sky && sky.lamps; if (!lamps) return; if (lit && lit.lamps !== lamps) lit = null;
      if (!lit) { const set = lamps.set; lit = { lamps, set, sky, all: null }; lamps.set = all => { if (!lit) return set(all); lit.all = all; set(all.map(moved)); }; sky.told = null; } else if (lit.all) lit.set(lit.all.map(moved));
    }
    return {
      uniforms: { uGreyCells: kept(which), uGreyHow: kept(stand) }, look, update, get list() { return list; }, again() { stale = true; },
      broken: id => { const k = list.find(o => o.seats.includes(id)); return !!k && k.on; },
      // Everything stands as ever: js/hall-world.js is asked for its lamps once more.
      straight(yes) { if (lit && lit.all && list.length) lit.set(yes ? lit.all.slice() : lit.all.map(moved)); },
      whole() { if (lit) { lit.lamps.set = lit.set; lit.sky.told = null; lit = null; } list = []; sign = ''; },
      dispose() { which.dispose(); stand.dispose(); },
    };
  }

  // ==================== the stains ====================
  // One flat piece each, drawn as ink is: a round blot with a ragged rim, drops flung out round it, wet light on it. What it is washed
  // with lies on it in the colours of that picture, and with the last of it all becomes colour, runs out and sinks into the grass.
  function inks({ THREE }) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = N;
    const at = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const place = at('place', 4), grow = at('grow', 4), here = at('here', 1), hue = ['ca', 'cb', 'cc'].map(k => at(k, 3)), r = rng(77); P.STAINS.forEach((s, i) => place.setXYZW(i, s.x, s.z, s.r, r() * 50));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 place, grow; attribute float here; attribute vec3 ca, cb, cc; varying vec2 v; varying vec4 vGrow; varying vec2 vMore; varying vec3 a, b, c;
        void main() { v = position.xz * 1.75; vGrow = grow; vMore = vec2(here, place.w); a = ca; b = cb; c = cc; vec3 p = vec3(place.x + v.x * place.z, .024, place.y + v.y * place.z); gl_Position = here <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec2 v; varying vec4 vGrow; varying vec2 vMore; varying vec3 a, b, c;
        float dice(float n) { return fract(sin(n * 12.9898 + vMore.y * 3.7) * 437.585); }
        // How far inside a splash of that size a point is: lobes, and fingers that run out of it.
        float splash(vec2 p, float s, float n) { float l = length(p), t = atan(p.y, p.x); return s * (.84 + .07 * sin(t * 3. + n) + .06 * sin(t * 5. + n * 2.3) + .035 * sin(t * 9. + n * 4.1) + .20 * pow(max(0., sin(t * 4. + n * 1.7) * .6 + .4 * sin(t * 7. + n * 3.1)), 5.)) - l; }
        float joined(float d, float e) { float k = .11, h = clamp(.5 + .5 * (d - e) / k, 0., 1.); return mix(e, d, h) + k * h * (1. - h); }
        vec3 rgb(float r, float g, float b) { return vec3(r, g, b) / 255.; }
        void main() {
          float gone = vGrow.w, big = .25 + .75 * vMore.x, d = splash(v, big * (1. + .5 * gone), vMore.y);
          for (int i = 0; i < 7; i++) { float n = float(i), t = (n + .7 * dice(n)) * .8976, far = (1.02 + .42 * dice(n + 9.)) * big * (1. + .35 * gone), s = .05 + .09 * dice(n + 21.); d = joined(d, s * vMore.x - length(v - vec2(cos(t), sin(t)) * far)); }
          float px = fwidth(d) + .004, on = smoothstep(-px, px, d); if (on <= 0.) discard;
          // Ink: darkest where it is deep, a lighter rim where it thins out, and the sky in it.
          vec3 col = mix(rgb(132., 127., 150.), rgb(108., 102., 128.), smoothstep(.0, .13, d)); col = mix(col, rgb(90., 84., 110.), smoothstep(.16, .75, d + .07 * sin(v.x * 5. + vMore.y) * sin(v.y * 4.3)));
          vec2 n = normalize(v + 1e-4); float side = dot(n, vec2(-.53, .85)), band = smoothstep(.07, .11, d) * smoothstep(.19, .14, d);
          col = mix(col, rgb(214., 212., 232.), .78 * band * smoothstep(.55, .9, side)); col = mix(col, rgb(214., 212., 232.), .7 * smoothstep(.085, .06, length((v - vec2(.16, .42) * big) * vec2(1., 1.35))));
          // What has hit it: three splashes of paint, one over the other.
          float wet = 0.; vec3 paint = col;
          for (int i = 0; i < 3; i++) {
            float k = vGrow[i], n1 = float(i); if (k <= 0.) continue; float t = vMore.y + n1 * 2.25; vec2 o = vec2(cos(t), sin(t)) * .33 * big;
            float e = splash(v - o, (.34 + .32 * k) * min(1., k * 1.6) * big + gone * 1.5, vMore.y * 1.3 + n1 * 5.), q = smoothstep(-px, px, e); vec3 c1 = i == 0 ? a : i == 1 ? b : c;
            paint = mix(paint, mix(c1, c1 * .86 + .14, smoothstep(.02, .3, e)) * mix(.84, 1., smoothstep(.0, .07, e)), q); wet = max(wet, q);
          }
          col = mix(col, paint, wet); col = mix(col, vec3(1.), .5 * wet * band * smoothstep(.55, .9, side));
          float left = on * (1. - smoothstep(.25, 1., gone)) * mix(1., .9, wet); gl_FragColor = vec4(sRGBTransferEOTF(vec4(col, 1.)).rgb, left);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, m), C = new THREE.Color(), box = { r: 0, g: 0, b: 0 }; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = AT - 1; mesh.visible = false; mesh.name = 'monster stains';
    return { mesh, grow, here, color(i, k, c) { C.set(c).getRGB(box, THREE.SRGBColorSpace); hue[k].setXYZ(i, box.r, box.g, box.b); hue[k].needsUpdate = true; }, dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); } };
  }

  // ==================== how near is near enough ====================
  // Round each easel a seam in the grass, cream thread with a shade of its own: whoever is within it fills up. One piece for all three.
  function seams({ THREE, T, shader, r, at }) {
    const pos = [], mid = [], index = [], R1 = r + 0.12; at.forEach((e, n) => { for (const [x, z] of [[-R1, -R1], [R1, -R1], [R1, R1], [-R1, R1]]) { pos.push(e.x + x, 0.022, e.z + z); mid.push(x, z); } const k = n * 4; index.push(k, k + 2, k + 1, k, k + 3, k + 2); });
    const g = T.own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 2)); g.setIndex(index); const n = Math.round(Math.PI * 2 * r / 0.46);
    const k = { value: 0 }, m = shader('monster easel seam', { uniforms: { k, r: { value: r }, n: { value: n } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      vertexShader: 'attribute vec2 mid; varying vec2 v; void main() { v = mid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float k, r, n; varying vec2 v;
        void main() {
          // A stitch is a short thread along the circle with round ends; a darker one under it, a little larger, is its shade. (w: from afar no thinner than can be seen)
          float l = length(v), to = r * (.86 + .14 * k), turn = atan(v.y, v.x) / 6.2831853 * n, half1 = 3.1415927 * to / n; vec2 q = vec2(max(0., abs(fract(turn) - .5) * 2. * half1 - half1 * .52), l - to);
          float d = length(q), px = fwidth(l) + .002, w = max(.034, px * .8), thread = smoothstep(w + px, w - px, d), under = smoothstep(w + .028 + px, w + .016 - px, d), within = .1 * smoothstep(to, to - .5, l) + .07 * smoothstep(to + px, to - px, l);
          float a = max(max(thread, .55 * under), within) * k; if (a < .004) discard; vec3 c = mix(mix(vec3(1., .96, .84), vec3(.55, .37, .24), under), vec3(1., .975, .9), thread);
          gl_FragColor = vec4(sRGBTransferEOTF(vec4(c, 1.)).rgb, a);
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.renderOrder = AT + 2.5; mesh.name = 'monster easel seams'; return { mesh, k };
  }

  // ==================== the easels ====================
  // Three of them, each with its picture on either side, that come up out of the grass while they are wanted. room() -> the plan of the room they belong in while that one stands, or null;
  // at() -> { EASELS, FILL }, where they stand there: js/hall-monster-plan.js for a village, js/hall-water-plan.js for the garden.
  function stands({ THREE, world, actors, reduced = false, colorsOf = meanColor, room, at }) {
    const R = world.renderer; let plan = null, clock = 0, moving = false, dead = false;
    // Each is two halves that lean on one another, APART from the middle. What hangs on the other half is the very same: one material for both pictures.
    let set3 = null, up = 0, goal = 0;      // set3: { root, rise, seam, easels, items: the halves to the houses, sides: all six }, as long as this room stands
    const APART = 0.3, BOWS = [0xff9b82, 0x86bfd6], reach = () => at().FILL || 1.9;
    function buildEasels() {
      const T = world.photo.tools, E = H.gardenEasels; if (!T || !E) return null; const root = new THREE.Group(); root.name = 'monster easels'; root.visible = false; const rise = new THREE.Group(); root.add(rise);
      const side = (e, n, back) => { const yaw = e.yaw + (back ? Math.PI : 0), f = forward(yaw), far = Math.hypot(e.stand.x - e.x, e.stand.z - e.z); return { n, twin: n + (back ? 0 : at().EASELS.length), kind: 'easel', u: 0, work: null, of: { id: null }, stand: { x: e.x - f.x * far, z: e.z - f.z * far, yaw: turnTo(yaw, 0) }, wall: { x: e.x - f.x * APART, z: e.z - f.z * APART, yaw, f, r: { x: -f.z, z: f.x }, items: [] }, img: null, colors: null, fade: 0, sharp: 0, asked: false }; }, items = at().EASELS.map((e, n) => side(e, n, false)), sides = [...items, ...at().EASELS.map((e, n) => side(e, n, true))];
      const shader = (kind, o) => T.ownMat(kind, new THREE.ShaderMaterial(o)), easels = E.build({ THREE, tools: T, shader, items: sides, root: rise, reduced, shape: E.BOTH, bow: it => BOWS[it.n % 2] }); for (const it of sides) it.pic.renderOrder = AT + 3; for (const it of items) { it.back = sides[it.twin]; it.back.pic.material = it.pic.material; size(it, 0.8); }
      const seam = seams({ THREE, T, shader, r: reach(), at: at().EASELS }); root.add(seam.mesh);
      world.scene.add(root); try { if (R.compile) R.compile(root, world.camera, world.scene); } catch (e) { /* then with the first picture of them */ } return { root, rise, seam, easels, items, sides, since: clock, ready: false };
    }
    function size(it, ratio) { const s = it.wall.easel.size(ratio); it.wall.easel.fit(s); it.back.wall.easel.fit(s); }
    function show(it, key, img) { const u = it.pic.material.uniforms[key], t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); t.needsUpdate = true; R.initTexture(t); if (u.value) u.value.dispose(); u.value = t; }
    function bare(it) { for (const [k, v] of [['a', 'ka'], ['b', 'kb']]) { const u = it.pic.material.uniforms; if (u[k].value) u[k].value.dispose(); u[k].value = null; u[v].value = 0; } it.img = it.colors = null; it.asked = false; }
    function hang(it, work) {
      if (it.work && work && it.work.id === work.id && (it.loading || it.colors)) { it.work = work; return; } bare(it); it.work = work; it.of.id = work && (work.artistId || null); const mine = it.loading = {};
      if (!work) { it.loading = null; return; } const urls = [work.thumb, work.thumb, work.image].filter(Boolean);
      (async () => {
        for (let n = 0; n < urls.length; n++) try { const full = await load(urls[n]); if (it.loading !== mine || dead) return; const img = small(full, 1024, urls[n] === work.image); it.loading = null; it.img = img; size(it, clamp(full.naturalWidth / Math.max(1, full.naturalHeight), 0.2, 5)); show(it, 'a', img); let c = []; try { c = colorsOf(img) || []; } catch (e) { /* then the mean of it */ } it.colors = c.length ? c : meanColor(img); return; } catch (e) { if (it.loading !== mine || dead) return; if (!n) await new Promise(done => setTimeout(done, 900)); }
        if (it.loading === mine) { it.loading = null; it.colors = ['#f08a6c']; }      // no picture to be had: it must not stop the fight
      })();
    }
    let quick = false;
    function set(works, now = false) {
      quick = now && up < 1;
      const list = Array.isArray(works) ? works.filter(Boolean).slice(0, 3) : []; if (!list.length) { goal = 0; pending = null; return; } goal = 1; pending = list;
    }
    let pending = null;
    // Once a frame, after world.update. A room built anew has none of them yet: the same pictures come up there again.
    function update(dt) {
      if (dead) return; const p = room(); moving = false; if (p !== plan) { const works = set3 && goal ? set3.items.map(it => it.work).filter(Boolean) : pending; forget(); plan = p; if (works && works.length) pending = works; } if (!p) return; clock += dt; if (pending && !set3) { try { set3 = buildEasels(); } catch (e) { console.error('hall monster easels error:', e); } if (!set3) { pending = null; return; } }
      if (!set3) return; if (pending) { set3.items.forEach((it, i) => hang(it, pending[i % pending.length])); pending = null; }
      // Not before the graphics card has their programs: or nothing would move for a moment just as they come up.
      if (!set3.ready) { set3.ready = clock - set3.since > 1.5 || !(R.info && R.info.programs || []).some(q => q.isReady && !q.isReady()); moving = true; return; }
      if (up !== goal) { const was = up; up = reduced || (quick && goal) ? goal : clamp(up + (goal ? dt : -dt * 1.4) / RISE, 0, 1); moving = true; if (!up && was) for (const it of set3.items) { it.loading = null; bare(it); it.work = null; } }
      // Up with a little more than it needs, and down again at once.
      const k = up, e = goal ? 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 : k * k * (3 - 2 * k), root = set3.root; root.visible = up > 0; set3.rise.position.y = -DOWN * (1 - e); set3.seam.k.value = smooth(up); if (!up) return;
      set3.easels.update(world.camera.position, actors && actors.me, dt); if (set3.easels.busy) moving = true;
      for (const it of set3.items) { const u = it.pic.material.uniforms; for (const [k1, v] of [['a', 'ka'], ['b', 'kb']]) if (u[k1].value && u[v].value < 1) { u[v].value = Math.min(1, u[v].value + dt / 0.45); moving = true; } }
      // Whoever stands before one gets it sharp, as indoors.
      const me = actors && actors.me, by = me && !me.moving ? nearest(me.x, me.z) : null; if (!by || by.asked || !by.img) return; by.asked = true; const w = by.work; if (!w.display || w.display === w.thumb) return;
      load(w.display).then(img => { if (!dead && by.work === w && by.img && set3 && set3.items.includes(by)) show(by, 'b', small(img, 2048, w.display === w.image)); }, () => {});
    }
    function nearest(x, z) {
      if (!set3 || !goal || up < 0.55 || !room()) return null; let best = null, least = reach();
      for (const it of set3.items) { const e = at().EASELS[it.n], d = Math.hypot(x - e.x, z - e.z); if (it.work && d <= least) { least = d; best = it; } }
      return best;
    }
    const before = (x, z) => { const it = nearest(x, z); if (!it) return null; const w = it.wall, side = (x - w.x) * w.f.x + (z - w.z) * w.f.z < 0 ? it : it.back; return { i: it.n, work: it.work, colors: it.colors || [], wait: !it.colors, art: { ...side.art, work: it.work } }; };
    // Where I go to when I press one: the side I am on, unless something stands there.
    function standAt(it) {
      const me = actors && actors.me, far = s => (me ? Math.hypot(me.x - s.x, me.z - s.z) : 0), free = s => { const q = world.settle(s.x, s.z); return Math.hypot(q.x - s.x, q.z - s.z) < 0.25; }, [a, b] = [it.stand, it.back.stand].sort((p, q) => far(p) - far(q));
      return { ...(free(a) || !free(b) ? a : b) };
    }
    const caster = new THREE.Raycaster(), V2 = new THREE.Vector2(), O = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4();
    function pick(hit, ev) {
      const q = ev && Number.isFinite(ev.clientX) ? ev : hit; if (!q || !set3 || !goal || up < 0.55 || !room()) return null; const ray = q.ray || q;
      if (ray.origin && ray.direction) { O.copy(ray.origin); D.copy(ray.direction); }
      else if (Number.isFinite(q.clientX) && Number.isFinite(q.clientY)) { const b = R.domElement.getBoundingClientRect(); caster.setFromCamera(V2.set((q.clientX - b.left) / b.width * 2 - 1, 1 - (q.clientY - b.top) / b.height * 2), world.camera); O.copy(caster.ray.origin); D.copy(caster.ray.direction); }
      else if (q.kind === 'floor' && Number.isFinite(q.x + q.z)) { O.copy(world.camera.position); D.set(q.x, 0, q.z).sub(O).normalize(); } else return null;
      let best = null, far = Infinity; const o = new THREE.Vector3(), d = new THREE.Vector3();
      for (const it of set3.sides) {
        if (!it.pic.parent.visible) continue; it.pic.parent.updateWorldMatrix(true, false); M.copy(it.pic.parent.matrixWorld).invert(); o.copy(O).applyMatrix4(M); d.copy(D).transformDirection(M); const t = (0.07 - o.z) / d.z; if (!(t > 0.1) || t > far) continue;
        const x = o.x + d.x * t, y = o.y + d.y * t, s = it.pic.scale, top = it.pic.position.y + s.y / 2 + 0.25; if (Math.abs(x) > Math.max(0.45, s.x / 2 + 0.16) || y < 0.1 || y > top) continue; far = t; best = it;
      }
      // From its edge there is no picture to be pressed: then it is a post, as thick as it is deep.
      const flat = Math.hypot(D.x, D.z); if (flat > 0.05) for (const it of set3.items) {
        if (!it.pic.parent.visible) continue; const e = at().EASELS[it.n], t = ((e.x - O.x) * D.x + (e.z - O.z) * D.z) / flat ** 2, y = O.y + D.y * t; if (t > 0.1 && t < far && y > 0.1 && y < 1.75 && Math.hypot(O.x + D.x * t - e.x, O.z + D.z * t - e.z) < 0.34) { far = t; best = it; }
      }
      best = best && set3.items[best.n];
      // (somebody or something else that stands nearer was meant)
      if (best && q !== hit && hit && hit.kind !== 'floor' && Number.isFinite(hit.x + hit.z) && Math.hypot(hit.x - O.x, hit.z - O.z) < Math.hypot(best.wall.x - O.x, best.wall.z - O.z) - 0.2) return null;
      return best && best.work ? { kind: 'easel', i: best.n, work: best.work, stand: standAt(best), d: far } : null;
    }
    function forget() { if (set3) { for (const it of set3.items) { it.loading = null; try { bare(it); } catch (e) { /* gone with its room */ } } set3.root.removeFromParent(); set3 = null; } up = 0; plan = null; clock = 0; }
    return {
      set, update, before, pick, forget, picture: i => (set3 && set3.items[i] && set3.items[i].img) || null, colors: i => (set3 && set3.items[i] && set3.items[i].colors) || [], get wanted() { return !!goal; }, get busy() { return moving; }, get up() { return up; }, get set3() { return set3; },
      get blocks() { return set3 && goal && up > 0.15 && room() ? at().EASELS.map(({ x, z, r }) => ({ x, z, r })) : []; }, dispose() { set(null); forget(); dead = true; },
    };
  }

  // ==================== all of it ====================
  function create({ THREE, world, actors, settings = {}, reduced = false, colorsOf = meanColor }) {
    const broke = breaks({ THREE, actors, world, reduced }), shade = greys({ THREE, world, more: broke.uniforms }), ink = inks({ THREE }), R = world.renderer; let village = 0, garden = false, plan = null, clock = 0, look = 0, born = 0, late = false, dead = false, moving = false;
    world.scene.add(ink.mesh);
    const room = () => { const p = world.photo && world.photo.plan; return !p ? null : garden ? (inGarden(p) ? p : null) : p.lots && village && G.zoneOf(p.room.id) === P.zone(village) ? p : null; };
    const easels = stands({ THREE, world, actors, reduced, colorsOf, room, at: () => (garden ? H.waterPlan : P) });

    // ---------- grey ----------
    // t: 0 … 1, how far ink has drained the colours round a stain that is here, or how far they have come back round one that is gone. hits, wash: what I have washed.
    const stains = P.STAINS.map(() => ({ here: false, t: 1, hits: 0, paint: [0, 0, 0], gone: 0, size: 0, until: 0 })); let want = 0, much = 0, stale = true;
    function chart() {
      const { who, much: w, far, edge, reach } = share(), R1 = stains.map((s, i) => (s.t >= 1 ? 99 : s.t <= 0 ? -99 : s.t * (reach[i] + SOFT))), d = shade.data;
      for (let t = 0, n = d.length; t < n; t++) {
        if (!edge[t]) { d[t] = 0; continue; } let sum = 0;
        for (let q = t * 3, e = q + 3; q < e; q++) { const i = who[q], k = smooth((R1[i] - far[q]) / SOFT); sum += w[q] * (stains[i].here ? k : 1 - k); }
        d[t] = Math.round(255 * sum * edge[t]);
      }
      shade.map.needsUpdate = true; stale = false;
    }
    function set(i, on, now) { const s = stains[i]; if (s.here === on) return; s.here = on; s.t = now ? 1 : 1 - s.t; if (on) { s.hits = 0; s.paint.fill(0); s.gone = 0; if (now) s.size = 1; } else if (now) s.size = 0; stale = true; }
    function grey(k, list = null) {
      if (garden) return;                                                            // (nothing ever turns grey there)
      const now = reduced || clock < COMING, to = clamp(Number(k) || 0, 0, 1); if (to > 0 && !want && !much) { for (const s of stains) { s.here = false; s.t = 1; s.size = 0; s.gone = 0; s.until = 0; } stale = true; }
      for (let i = 0; i < N; i++) { const on = to > 0 && (!list || !!list[i]); if (on && stains[i].until > clock) continue; if (on !== stains[i].here) set(i, on, now); }
      if (to > 0) { much = now || !much ? to : much; warm(); } want = to; if (!to && !shade.on) { much = 0; for (const s of stains) { s.t = 1; s.size = 0; } }      // (over before any of it was to be seen)
    }
    // Which stain lies there: one that is being washed off at this moment no longer counts.
    function stain(x, z, r = 0.35) { let best = -1, least = 0; if (much <= 0 || !room()) return -1; P.STAINS.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z) - s.r - r; if (stains[i].here && d < least) { least = d; best = i; } }); return best; }
    function splash(i, hits, color) {
      const s = stains[i]; if (!s || !s.here) return; const n = clamp(Math.round(hits) || 1, 1, WASH); if (n <= s.hits) return;
      for (let k = Math.floor(s.hits * 3 / WASH); k < Math.floor(n * 3 / WASH); k++) { ink.color(i, k, hex(color)); s.paint[k] = Math.max(s.paint[k], 1e-3); } s.hits = n; if (n >= WASH) { s.until = clock + MINE; set(i, false, false); }
    }
    const warm = () => { if (garden || !plan || shade.ready || shade.warming) return; share(); shade.warm(); try { if (R.compile) R.compile(ink.mesh, world.camera, world.scene); } catch (e) { /* then with the first of them */ } };      // (without a room yet: as soon as it stands)
    const plain = () => { shade.U.uGreyK.value = 0; shade.undress(); broke.whole(); };
    function greyed(dt) {
      const on = room(), fast = clock < COMING; if (!on || (!want && !much)) { if (shade.U.uGreyK.value) plain(); ink.mesh.visible = false; if (!want) much = 0; return; }
      shade.step(fast); let busy = false;
      // Before its programs are there nothing of it shows, neither grey nor ink: then both begin together.
      if (!shade.ready) { moving = true; late = performance.now() - born > LATE; return; }
      // A slow phone had them only after the curtain had opened: then what I find there comes softly too.
      if (late) { late = false; if (!reduced && stains.every(s => s.t >= 1)) { much = Math.min(much, 1e-3); for (const s of stains) s.size = 0; } }
      if (shade.wear() || stale || look <= 0) { broke.look(stains.map(s => s.here && s.t >= 1)); look = 0.6; } look -= dt;       // (every frame: what is built anew, a yard being furnished, is grey from its first picture on)
      for (let i = 0; i < N; i++) {
        const s = stains[i]; if (s.t < 1) { s.t = Math.min(1, s.t + dt / (reduced ? 0.01 : s.here ? DRAIN : BACK)); stale = busy = true; }
        const size = s.here ? 1 : 0; for (let k = 0; k < 3; k++) if (s.paint[k] > 0 && s.paint[k] < 1) { s.paint[k] = reduced ? 1 : Math.min(1, s.paint[k] + dt / 0.35); busy = true; }
        if (s.here) { if (s.size < 1) { s.size = reduced ? 1 : Math.min(1, s.size + dt / 0.5); busy = true; } } else if (s.size > size) { s.gone = reduced ? 1 : Math.min(1, s.gone + dt / 1.1); busy = true; if (s.gone >= 1) s.size = 0; }
        ink.here.setX(i, s.size <= 0 ? 0 : s.here ? 0.02 + 0.98 * (1 - (1 - s.size) ** 3) : Math.max(0.02, s.size)); ink.grow.setXYZW(i, ease(s.paint[0]), ease(s.paint[1]), ease(s.paint[2]), s.gone);
      }
      if (busy || stale) { ink.here.needsUpdate = ink.grow.needsUpdate = true; } if (stale) { chart(); stale = busy; }
      if (want && much !== want) { much = reduced ? want : much + clamp(want - much, -dt / P.FADE, dt / P.FADE); busy = true; }
      if (broke.update(dt, stains.map(s => s.here && want > 0), 1)) busy = true; if (!want && !busy) much = 0;
      if (much > 0) shade.U.uGreyK.value = much; else plain(); ink.mesh.visible = much > 0 && stains.some(s => s.size > 0); moving = moving || busy;
    }

    // ---------- the rainbow ----------
    // The sky's own (js/hall-sky-paint.js). Its number is put in only while the sky is being drawn, and taken out again: js/hall-world.js, who sets it once a frame, need not know.
    let arc = 0, arch = 0, dome = null;
    function bowed(dt) {
      if (arc !== arch) { arc = reduced ? arch : clamp(arc + (arch > arc ? dt : -dt) / BOW, Math.min(arc, arch), Math.max(arc, arch)); moving = true; }
      if (dome || !room() || !(arc > 0)) return; world.photo.root.traverse(o => { if (!dome && o.isMesh && o.material && o.material.uniforms && o.material.uniforms.orb && o.material.uniforms.sea) dome = o; }); if (!dome) return;
      const { orb } = dome.material.uniforms; let was = 0; dome.onBeforeRender = (r, s, cam) => { was = orb.value.w; if (cam === world.camera && arc > was && room()) orb.value.w = smooth(arc); }; dome.onAfterRender = () => { orb.value.w = was; };
    }

    // ---------- photos ----------
    // A photo (js/hall-backdrop.js) is taken of this very scene through a camera of its own, and drawn again from a few numbers wherever it is looked at later. They know nothing of a monster:
    // so there is nothing of it in the first picture either.
    const scene = world.scene, sun = [scene.onBeforeRender, scene.onAfterRender]; let held = 0;
    scene.onBeforeRender = function (r, s, cam, to) {
      sun[0].call(this, r, s, cam, to); held = 0; if (cam === world.camera || !(shade.U.uGreyK.value > 0)) return; held = shade.U.uGreyK.value; shade.U.uGreyK.value = 0; shade.off(true); broke.straight(true);
    };
    scene.onAfterRender = function (r, s, cam) { sun[1].call(this, r, s, cam); if (!held) return; shade.U.uGreyK.value = held; held = 0; shade.off(false); broke.straight(false); };

    // ---------- here and away ----------
    function forget() {
      dome = null; look = 0; stale = true; shade.undress(); broke.whole(); shade.anew(); for (const s of stains) { s.until = Math.max(0, s.until - clock); s.t = 1; s.size = s.here ? 1 : 0; s.gone = 0; } clock = 0;
    }
    const calm = () => { plain(); ink.mesh.visible = false; for (const s of stains) { s.here = false; s.t = 1; s.size = 0; s.hits = 0; s.gone = 0; s.until = 0; s.paint.fill(0); } want = much = 0; easels.set(null); arc = arch = 0; moving = false; };
    const land = {
      enter(n) { const g = n === 'garden', v = g ? 0 : Math.max(0, Math.floor(Number(n)) || 0); if (v === village && g === garden) return; if (village || garden) land.leave(); village = v; garden = g; clock = 0; },
      leave() { if (!village && !garden) return; calm(); easels.forget(); forget(); plan = null; village = 0; garden = false; },
      update(dt) {
        if (dead || (!village && !garden)) return; dt = clamp(dt || 0, 0, 0.1); const p = room(); moving = false; if (p !== plan) { forget(); plan = p; born = performance.now(); late = false; if (want) much = want; if (p && (want || easels.wanted)) warm(); } if (!p) { easels.update(dt); plain(); ink.mesh.visible = false; return; }
        clock += dt; if (!want && !much && shade.warming) shade.step(false); greyed(dt); easels.update(dt); bowed(dt);
      },
      get busy() { return !dead && (!!village || garden) && (moving || easels.busy); },
      easels(works) { easels.set(works); if (easels.wanted) warm(); }, before: easels.before, pick: easels.pick, picture: easels.picture, grey, stain, splash, broken: id => much > 0 && broke.broken(id), bow(k) { arch = clamp(Number(k) || 0, 0, 1); if (clock < COMING) arc = arch; },
      get blocks() { return easels.blocks; },
      dispose() { if (dead) return; land.leave(); dead = true; easels.dispose(); [scene.onBeforeRender, scene.onAfterRender] = sun; ink.dispose(); shade.dispose(); broke.dispose(); },
    };
    if (H.isLocal) land.debug = { shade, stains, ink, broke, get set() { return easels.set3; }, get up() { return easels.up; } };
    return land;
  }

  // The garden all of us share, its first zone, as it stands just now.
  const inGarden = p => !p.lots && !!p.land && G.zoneOf(p.room.id) === 1;
  // For the water fight (js/hall-water.js): the same easels, in the garden, and nothing else of all this.
  const inTheGarden = o => stands({ ...o, room: () => { const p = world(o); return p && inGarden(p) ? p : null; }, at: () => H.waterPlan }), world = o => o.world.photo && o.world.photo.plan;

  const ease = k => (k <= 0 ? 0 : 1 - (1 - k) ** 3), hex = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#f08a6c');
  function load(url) { return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}).then(() => ok(i)) : ok(i)); i.onerror = () => no(new Error('image')); i.src = url; }); }
  // As js/hall-world.js does it: no larger than a phone bears; an original through a canvas, so that its colours are what the page shows elsewhere.
  function small(img, most, plainly) { const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight, 1)); if (k === 1 && !plainly) return img; const c = H.util.canvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
  function meanColor(img) { try { const c = H.util.canvas(1, 1), g = c.getContext('2d'); g.drawImage(img, 0, 0, 1, 1); return ['#' + [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')]; } catch (e) { return ['#f08a6c']; } }

  H.monsterLand = { create, easels: inTheGarden };
})(window.Hall);
