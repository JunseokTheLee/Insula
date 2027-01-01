// Hall.gardenEasels — pictures out of the artists' rooms, standing on easels of
// honey-coloured wood beside the doors into those rooms (2026-12-26): two
// before the hall's front in the garden, and one by every such door in a main
// room. Whose they are and where they stand: js/hall-garden-plan.js, THE WAY
// TO THE ARTISTS' ROOMS, and stall() in js/hall-world.js. Needs hall-core.js
// and hall-garden-plan.js. Used by hall-garden-land.js and hall-world.js only.
//
// Hall.gardenEasels.place(faces, artists, turn, day)   puts the easels into the ground plan: a face for each into `faces`, with
//                             the picture as the one thing on it -> [item], in the shape of a picture indoors (the garden's two)
// Hall.gardenEasels.INDOORS   the shape of those in a main room, { most, tall, leg }
// Hall.gardenEasels.BOTH      the shape of half an easel with a picture on either side: no third leg, the two halves lean on one another
// Hall.gardenEasels.build({ THREE, tools, shader, items, root, reduced, shape, bow }) -> easels
//                             items: { work, of: the artist's Room, wall: the face, stand: where one stands before it (without: as
//                             in the garden) }; shape: that of the garden's if left out; bow(item, i) -> the colour of its bow
//                             tools, shader: those hall-garden-land.js has. Hangs an empty picture (item.pic) and says where
//                             it is (item.art); hall-world.js fills it, as it does indoors, and asks its face's `easel`. twin: the other half's place in items; the two dissolve together:
//   easel.size(ratio)         the size of a picture of these proportions: { w, h, y, m, e, d }
//   easel.fit(size)           the frame is that large from now on
//   easel.plate               where the name plate is: { u, y, d, w, h }
//   easel.sheet               { root, material(map) }: the plates of all easels are drawn in one call
//   easels.update(eye, me, dt)   eye: the camera, me: my doll. An easel between the two dissolves, so that I always see
//                             myself; gone altogether, it cannot be pressed either
//   easels.busy               one is dissolving or coming back
//
// Two draw calls for the wood and the plates of all easels, and one for each picture. The frame's size is known only when the
// picture has come, so a point of the wood says how it moves with it (grow) and the shader does the rest.
"use strict";
(function (H) {
  const { clamp, forward } = H.util, G = H.gardenPlan; if (!G) return;
  const LEAN = 0.13;                                            // radians a picture leans back
  // most: the largest picture, metres and square metres; tall: as high as it all gets; leg: how far the third one goes back.
  // In the garden no higher than the line where sea and sky meet, for whoever stands before it; indoors as large as beside a
  // door it can be, and close to the wall.
  const OUTSIDE = { most: { w: 1.5, h: 1.02, area: 1.2 }, tall: 1.95, leg: 0.85 }, INDOORS = Object.freeze({ most: { w: 1.5, h: 1.42, area: 1.8 }, tall: 2.3, leg: 0.6 }), BOTH = Object.freeze({ ...OUTSIDE, leg: 0 });
  const TRAY = 0.5, MAT = 0.05, RIM = 0.055, B = MAT + RIM;      // metres: where the frame stands; white card and wood round the picture
  const FADE = 0.28;
  const HONEY = 0xe3ab63, PALE = 0xefc07c, DEEP = 0xc48746, CARD = 0xfffaf0;
  const BOWS = [0xff9b82, 0x86bfd6];                            // a bow in the colour of the artist's arch (js/hall-garden-land.js)

  H.gardenEasels = { place, build, INDOORS, BOTH };

  function place(faces, artists, turn, day) {
    return artists.map((of, i) => {
      const { x, z, yaw } = G.EASELS[i], f = forward(yaw), work = G.lead(of, turn, day); if (!work) return null;
      const w = { x, z, yaw, L: 2.2, h: OUTSIDE.tall, f, r: { x: -f.z, z: f.x }, items: [] }, it = { kind: 'easel', u: 0, wall: w, span: 2.2, work, of, n: i }; w.items.push(it); faces.push(w); return it;
    }).filter(Boolean);
  }

  function build({ THREE, tools: T, shader, items, root, reduced, shape = OUTSIDE, bow: colour = (it, n) => BOWS[n % BOWS.length] }) {
    const { most: MOST, tall: TALL, leg: LEG } = shape;
    const state = { value: items.map(() => new THREE.Vector3(1, 1, 0)) };      // of each: the picture's width and height, how far it is gone
    const N = Math.max(1, items.length), places = { value: items.map(() => new THREE.Matrix4()) };
    const DOTS = `float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
        float dots(vec2 a) { a = mod(floor(a), 4.); return two(a * .5) * .25 + two(a) + .03125; }`;

    // ---- the wood ----
    // Three sorts of points: those that stay, those that go up with the picture's top, those that follow its corners.
    function wood(n) {
      const stay = T.pair(), up = T.pair(), out = T.pair(), rise = TRAY + 2 * B;
      for (const k of [-1, 1]) stay.lit.box(k * 0.3, 0.87, -0.03, 0.06, 1.76, 0.045, HONEY, { rz: k * 0.195 });
      stay.lit.box(0, 0.27, -0.02, 0.86, 0.055, 0.035, DEEP); if (!LEG) for (const k of [-1, 1]) stay.lit.box(k * 0.36, 0.3, -0.15, 0.032, 0.032, 0.28, DEEP); else stay.lit.tube([[0, 1.62, -0.06], [0, 0.85, -0.06 - (LEG - 0.06) / 2], [0, 0.11, -LEG]], 0.028, DEEP, { seg: 6, along: 2 });
      stay.lit.box(0, TRAY - 0.03, 0.045, 1.04, 0.05, 0.17, PALE); stay.lit.box(0, TRAY - 0.005, 0.122, 1.04, 0.05, 0.022, HONEY);
      up.lit.box(0, rise - 0.2, -0.055, 0.075, 0.64, 0.035, PALE); up.lit.box(0, rise + 0.02, 0.012, 0.17, 0.07, 0.12, HONEY);
      const bow = colour(items[n], n); for (const k of [-1, 1]) { up.lit.add(T.BEAD, bow, k * 0.085, rise + 0.075, 0.075, { rz: k * 0.38, scale: [0.09, 0.058, 0.035] }); up.lit.box(k * 0.045, rise - 0.03, 0.08, 0.04, 0.12, 0.012, bow, { rz: k * 0.3 }); }
      up.lit.add(T.BEAD, 0xfff3dc, 0, rise + 0.07, 0.092, { scale: [0.034, 0.034, 0.03] });
      // The frame of a picture without any size: its corners go where the picture's are. The rails meet in a mitre, the upper
      // and the left one in the light.
      out.lit.box(0, TRAY + B, 0.02, 2 * B, 2 * B, 0.05, HONEY);
      const quad = (a, b, z, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b].flatMap(([x, y]) => [x, y, z]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); out.plain.add(g, color); };
      const y0 = TRAY, y1 = TRAY + 2 * B, r = RIM, c = 0.0001;      // c: on which side of the middle a point is
      quad([[-B, y0], [B, y0]], [[B - r, y0 + r], [-B + r, y0 + r]], 0.05, 0xd19a55); quad([[B, y0], [B, y1]], [[B - r, y1 - r], [B - r, y0 + r]], 0.05, 0xdca55f);
      quad([[B, y1], [-B, y1]], [[-B + r, y1 - r], [B - r, y1 - r]], 0.05, 0xf3c987); quad([[-B, y1], [-B, y0]], [[-B + r, y0 + r], [-B + r, y1 - r]], 0.05, 0xe9b974);
      quad([[-B + r - 0.012, y0 + r - 0.012], [B - r + 0.012, y0 + r - 0.012]], [[B - r + 0.012, y1 - r + 0.012], [-B + r - 0.012, y1 - r + 0.012]], 0.055, 0xb77d3f);
      quad([[-B + r, y0 + r], [B - r, y0 + r]], [[B - r, y1 - r], [-B + r, y1 - r]], 0.06, CARD); quad([[-c, y0 + B - c], [c, y0 + B - c]], [[c, y0 + B + c], [-c, y0 + B + c]], 0.065, 0xecd8b6);
      return [[stay, () => [0, 0]], [up, () => [0, 1]], [out, (x, y) => [Math.sign(x) / 2, y > TRAY + B ? 1 : 0]]].map(([s, grow]) => ({ geo: s.mesh().geometry, grow, n }));
    }
    const pos = [], col = [], grow = [], index = [];
    for (const { geo, grow: by, n } of items.flatMap((_, n) => wood(n))) {
      const p = geo.attributes.position, c = geo.attributes.color, base = pos.length / 3;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i)); grow.push(...by(p.getX(i), p.getY(i)), n); }
      for (const i of geo.index.array) index.push(base + i);
    }
    const body = T.own(new THREE.BufferGeometry()); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); body.setAttribute('grow', new THREE.Float32BufferAttribute(grow, 3)); body.setIndex(index);
    const mesh = new THREE.Mesh(body, shader('garden easel ' + N, {
      uniforms: { state, places }, vertexColors: true,
      vertexShader: `attribute vec3 grow; uniform vec3 state[${N}]; uniform mat4 places[${N}]; varying vec3 tint; varying float gone;
        void main() { int n = int(grow.z + .5); tint = color; gone = state[n].z; gl_Position = projectionMatrix * modelViewMatrix * places[n] * vec4(position + vec3(grow.xy * state[n].xy, 0.), 1.); }`,
      fragmentShader: `varying vec3 tint; varying float gone; ${DOTS}
        void main() { if (dots(gl_FragCoord.xy) < gone) discard; gl_FragColor = vec4(tint, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    // (its points are only put in their places by the shader)
    { const box = new THREE.Box3(); for (const { wall: w } of items) box.expandByPoint(new THREE.Vector3(w.x, 0, w.z)).expandByPoint(new THREE.Vector3(w.x, TALL, w.z)); body.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); body.boundingSphere.radius += 1.1; }
    root.add(mesh);

    // The plates: four corners an easel, in the order of the easels.
    const material = map => shader('garden easel plate ' + N, {
      uniforms: { map: { value: map }, state }, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 state[${N}]; varying vec2 v; varying float here; void main() { v = uv; here = 1. - state[gl_VertexID / 4].z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying float here; void main() { gl_FragColor = texture2D(map, v); gl_FragColor.a *= here;
        #include <colorspace_fragment>
        }`,
    }), sheet = { root, material };

    const all = items.map((it, n) => {
      const w = it.wall, g = new THREE.Group(), s = state.value[n], at = it.stand || G.standAt(w); g.position.set(w.x, 0, w.z); g.rotation.order = 'YXZ'; g.rotation.y = w.yaw; g.rotation.x = -LEAN; root.add(g); w.group = g; g.updateMatrix(); places.value[n].copy(g.matrix);
      const gone = { value: 0 }; it.pic = new THREE.Mesh(T.quad, T.ownMat('garden picture', T.pictureMaterial(gone, DOTS))); it.pic.position.z = 0.07; g.add(it.pic);
      it.art = { work: it.work, lead: it.of.id, x: w.x, y: 1, z: w.z, yaw: w.yaw, w: 1, h: 1, stand: at };
      w.easel = { sheet, plate: { u: 0, y: TRAY - 0.15, d: 0.15, w: 0.56, h: 0.246 }, size, fit(k) { s.x = k.w; s.y = k.h; it.pic.position.y = k.y; it.pic.scale.set(k.w, k.h, 1); const p = it.pic.position.clone().applyMatrix4(g.matrix); it.art.x = p.x; it.art.z = p.z; } };
      return { w, g, s, gone, to: 0, twin: null };
    });
    items.forEach((it, n) => { if (it.twin != null) all[n].twin = all[it.twin]; });
    function size(ratio) { let w = Math.min(MOST.w, Math.sqrt(MOST.area * ratio)), h = w / ratio; if (h > MOST.h) { h = MOST.h; w = h * ratio; } return { w, h, m: MAT, e: RIM, d: 0, y: TRAY + B + h / 2 }; }

    // Whether an easel stands between the camera and my doll, or the camera in it.
    function hides({ w, s }, eye, me) {
      const of = q => ({ u: (q.x - w.x) * w.r.x + (q.z - w.z) * w.r.z, d: -(q.x - w.x) * w.f.x - (q.z - w.z) * w.f.z }), a = of(eye), b = of(me), wide = s.x / 2 + 0.4;
      if (Math.hypot(a.u, a.d) < 1.1 && eye.y < TALL + 0.4) return true; if (a.d * b.d >= 0) return false;
      const t = a.d / (a.d - b.d); return Math.abs(a.u + (b.u - a.u) * t) < wide && eye.y + (0.6 - eye.y) * t < TALL;
    }
    // One with two sides is as deep as it is wide: seen from its edge, too, it may be in the way.
    function amid(k, eye, me) {
      const x = (k.w.x + k.twin.w.x) / 2, z = (k.w.z + k.twin.w.z) / 2, lx = me.x - eye.x, lz = me.z - eye.z, l = lx * lx + lz * lz, t = l ? ((x - eye.x) * lx + (z - eye.z) * lz) / l : 0;
      return t > 0 && t < 1 && Math.hypot(eye.x + lx * t - x, eye.z + lz * t - z) < 0.55 && eye.y + (0.6 - eye.y) * t < TALL;
    }
    const easels = {
      busy: false,
      update(eye, me, dt) {
        easels.busy = false;
        for (const k of all) {
          k.to = me && (hides(k, eye, me) || (k.twin && (hides(k.twin, eye, me) || amid(k, eye, me)))) ? 1 : 0; if (k.s.z === k.to) continue;
          k.s.z = reduced ? k.to : clamp(k.s.z + (k.to ? dt : -dt) / FADE, 0, 1); k.gone.value = k.s.z; k.g.visible = k.s.z < 1; easels.busy = easels.busy || k.s.z !== k.to;
        }
      },
    };
    return easels;
  }
})(window.Hall);
