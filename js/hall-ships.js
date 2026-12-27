// Hall.ships — now and then a small ship crosses the sea (2026-12-25): outside
// the hall's windows (js/hall-window.js) and in the garden's bay
// (js/hall-garden-land.js). Now and then, too, one of Jeju's haenyeo, the women
// who dive for shells, comes up beside the orange float she holds on to between
// two dives, and goes down again (2026-12-26). Needs hall-core.js.
//
// Hall.ships.GLSL     put into the fragment shader that paints the sea, before main():
//        vec4 aShip(vec2 at, float time)      premultiplied colour of whatever of the ship or the diver shows
//        at `at`: x along the horizon, y above it, in the view's own units
//        vec3 aLantern(vec2 at)     to be added after dark: the ship's lantern and its light on the water
// Hall.ships.create({ THREE, reach, clear, low, size, speed, first }) -> ships
//        reach [from, to]: the stretch of sea it crosses, one way or the other
//        clear: it comes out of the haze, and goes into it, over so much of either end
//        low [a, b]: how far below the horizon it floats; the lower, the nearer and the larger
//        size: how long one is; speed: units a second; first: seconds until the first, about
//        A diver comes up in the middle half of that stretch, a little nearer than the ships, a quarter as long as one
//   ships.uniforms    { ships, ship, hull, diver, dive } for the shader · ships.update(dt), without it none ever sails
//   ships.call(kind, x)  one at once, from x on, for tests: 0 sailing boat, 1 fishing boat, 2 ferry, 3 rowing boat,
//                     4 teu, the raft of logs Jeju's fishermen went out on
//   ships.surface(x, low)  a diver at once, for tests
//   ships.now() -> [number] | null       what is to be seen of them just now, null: nothing. ships.be(numbers) makes it so again (js/hall-backdrop.js)
//
// Every ship and the diver is one small picture drawn here, so there is nothing to download,
// and the sea's shader reads it at one spot: no draw call more. Which one comes
// and when is each visitor's own chance; nothing is sent.
"use strict";
(function (H) {
  const KINDS = 5, CELL = 256, WATER = 40;                // ships; pixels of each picture; how far its waterline is from the bottom
  const WAIT = [18, 50], REST = [100, 220];                // seconds of empty sea between two; between two divers
  const HALF = CELL / 2, FOOT = 14;                       // the diver's own pictures are quarters of one more square, their waterline so far from the bottom
  let sheet = null;

  const GLSL = /* glsl */`
    uniform sampler2D ships; uniform vec4 ship; uniform vec2 hull;      // ship: where, which way, which one, how clearly · hull: how low, how long
    uniform vec4 diver; uniform vec3 dive;      // diver: where, how low, how large, how clearly · dive: how far out of the water her head is, and her feet; which way she looks
    vec4 aPart(vec2 q, vec2 cell) {
      vec2 k = q + vec2(.5, ${(FOOT / HALF).toFixed(4)}), c = clamp(k, .02, .98);
      return texture2D(ships, vec2((${KINDS}. + (cell.x + c.x) * .5) / ${KINDS + 1}., (cell.y + c.y) * .5)) * step(abs(k.x - .5), .48) * step(abs(k.y - .5), .48);
    }
    vec4 aDiver(vec2 at, float time) {
      vec2 p = vec2(at.x - diver.x, at.y + diver.y) / diver.z; if (diver.w <= 0. || abs(p.x) > 1.1 || abs(p.y) > .95) return vec4(0.);
      p.y -= .025 * sin(time * 1.4); float deep = max(-p.y, 0.), side = p.x * dive.z;
      vec2 q = p.y > 0. ? vec2(side, p.y) : vec2(side + sin(p.y * 36. + time * 2.6) * (.02 + deep * .1), deep * 1.4);
      vec4 c = aPart(vec2(q.x - .2, q.y + (1. - dive.x) * .86), vec2(1., 1.)), f = aPart(vec2(q.x - .3, q.y + (1. - dive.y) * .86), vec2(0.)), b = aPart(vec2(q.x + .34, q.y - .012 * sin(time * 1.9)), vec2(0., 1.));
      c = c * (1. - f.a) + f; c = c * (1. - b.a) + b; if (p.y < 0.) c *= .32 * exp(-deep * 5.);
      // A ring of ripples that widens round her, and a little foam where float and swimmer lie in the water.
      float t = fract(time * .24), ring = 1. - smoothstep(0., .05, abs(length(vec2(p.x, p.y * 4.6)) - .45 - t * .5)), near = max(1. - smoothstep(.16, .28, abs(side + .34)), max(dive.x, dive.y) * (1. - smoothstep(.2, .34, abs(side - .22))));
      float foam = max(ring * (1. - t) * .4 * step(p.y, 0.), near * .7 * (1. - smoothstep(0., .04, abs(p.y + .012 + .012 * sin(p.x * 26. + time * 2.4)))));
      return (c * (1. - foam) + vec4(foam)) * diver.w;
    }
    vec4 oneShip(vec2 at, float time) {
      vec2 p = vec2(at.x - ship.x, at.y + hull.x) / hull.y; if (ship.w <= 0. || abs(p.x) > .72 || p.y > .95 || p.y < -.5) return vec4(0.);
      p.y -= .012 * sin(time * 1.1); float lean = .035 * sin(time * .9 + 1.), deep = max(-p.y, 0.);
      vec2 q = p.y > 0. ? vec2(p.x + p.y * lean, p.y) : vec2(p.x + sin(p.y * 70. + time * 2.4) * (.006 + deep * .05), deep * 1.5);      // below the waterline: its reflection
      float x = q.x * ship.y + .5, y = q.y + ${(WATER / CELL).toFixed(4)}, in1 = step(.005, x) * step(x, .995) * step(y, .995);
      vec4 c = texture2D(ships, vec2((ship.z + clamp(x, .005, .995)) / ${KINDS + 1}., clamp(y, .005, .995))) * in1;
      if (p.y < 0.) c *= .34 * exp(-deep * 5.);
      // Foam along the hull, trailing off behind it.
      float back = -p.x * ship.y, foam = (1. - smoothstep(0., .022, abs(p.y + .004 + .006 * sin(p.x * 60. - time * 3.)))) * smoothstep(-.42, -.3, back) * (1. - smoothstep(.3, .72, back)) * (.6 + .4 * sin(p.x * 34. + time * 2.));
      foam = clamp(foam, 0., 1.) * .85; c = c * (1. - foam) + vec4(foam);
      return c * ship.w;
    }
    vec4 aShip(vec2 at, float time) { vec4 d = aDiver(at, time); return oneShip(at, time) * (1. - d.a) + d; }
    vec3 aLantern(vec2 at) {
      vec2 p = vec2((at.x - ship.x) * ship.y, at.y + hull.x) / hull.y; if (ship.w <= 0. || abs(p.x) > 1.2 || abs(p.y) > 1.2) return vec3(0.);
      vec2 d = p.y > 0. ? p - vec2(.16, .24) : vec2(p.x - .16, (p.y + .20) * .55); float l = dot(d, d);
      return vec3(1., .80, .45) * (p.y > 0. ? .85 * exp(-l * 260.) + .30 * exp(-l * 14.) : .34 * exp(-l * 34.)) * ship.w;
    }`;

  // ---------- the pictures ----------
  // Each looks to the right, its waterline WATER above the bottom of its square. Soft warm outlines and visible strokes
  // of the brush, like the painted sea they sail on.
  function draw() {
    const c = H.util.canvas(CELL * (KINDS + 1), CELL), g = c.getContext('2d'), rand = H.util.rng(7), INK = '#7b5c4b', WOOD = '#b17f53';
    const L = CELL - WATER;                               // the waterline
    // A form, what is painted inside it, and its outline on top.
    const shape = (fill, form, line = INK, w = 3.4, inside = null) => {
      g.beginPath(); form(); if (fill) { g.fillStyle = fill; g.fill(); }
      if (inside) { g.save(); g.clip(); inside(); g.restore(); g.beginPath(); form(); }
      if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); }
    };
    const path = (...pts) => () => { pts.forEach((p, i) => (!i ? g.moveTo(...p) : p.length > 2 ? g.quadraticCurveTo(...p) : g.lineTo(...p))); g.closePath(); };
    const rod = (line, w, ...pts) => shape(null, () => pts.forEach((p, i) => (!i ? g.moveTo(...p) : p.length > 2 ? g.quadraticCurveTo(...p) : g.lineTo(...p))), line, w);
    const box = (x, y, w, h, r) => () => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };      // (roundRect is missing in older Safaris)
    const oval = (x, y, rx, ry, fill, line = null, w = 3, turn = 0) => shape(fill, () => g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2), line, w);
    const band = (y, h, color) => { g.fillStyle = color; g.fillRect(0, y, CELL, h); };
    // Strokes of the brush, light above and to the right, warm shade below and to the left.
    const strokes = (x, y, w, h, n, turn = 0.05) => {
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const u = rand(), v = rand(), light = u - v + (rand() - 0.5) * 0.7 > 0, len = 7 + rand() * 13, a = turn + (rand() - 0.5) * 0.35, px = x + u * w, py = y + v * h, dx = Math.cos(a) * len, dy = Math.sin(a) * len;
        g.strokeStyle = light ? 'rgba(255,250,235,.2)' : 'rgba(140,74,50,.13)'; g.lineWidth = 3 + rand() * 4; g.beginPath(); g.moveTo(px - dx, py - dy); g.lineTo(px + dx, py + dy); g.stroke();
      }
    };
    // A round little hull from a at the stern to b at the bow, h high amidships, with a stripe.
    const hull = (a, b, h, top, stripe, low) => shape(top, path([a, L - h - 3], [(a + b) / 2, L - h + 13, b, L - h - 13], [b - 9, L - 6, b - 36, L + 18], [a + 26, L + 18], [a + 3, L - 2, a, L - h - 3]), INK, 3.6, () => {
      band(L - h * 0.56, h * 0.18, stripe); band(L - h * 0.24, h, low); strokes(a, L - h, b - a, h, 34);
      const s = g.createLinearGradient(a, 0, b, 0); s.addColorStop(0, 'rgba(120,70,50,.24)'); s.addColorStop(0.4, 'rgba(120,70,50,0)'); s.addColorStop(1, 'rgba(255,240,205,.22)'); g.fillStyle = s; g.fillRect(a, 0, b - a, CELL);
    });
    // Somebody is on board, one of the visitors' own kind: x, y the middle of the head, r how large, and the jumper.
    const doll = (x, y, r, jumper) => {
      oval(x, y + r * 1.5, r * 0.8, r * 0.95, jumper, INK, 2.8);
      rod('#7fa662', 2.8, [x, y - r * 0.8], [x, y - r * 1.25]);
      for (const s of [-1, 1]) oval(x + s * r * 0.42, y - r * 1.38, r * 0.46, r * 0.25, s > 0 ? '#a9d184' : '#8fc073', '#6f9a58', 1.6, s * -0.42);
      shape('#fbe3c6', () => g.ellipse(x, y, r * 1.12, r, 0, 0, Math.PI * 2), INK, 2.8, () => { oval(x - r * 0.5, y + r * 0.75, r * 1.1, r * 0.5, 'rgba(226,160,116,.3)'); oval(x + r * 0.35, y - r * 0.5, r * 0.6, r * 0.3, 'rgba(255,255,255,.45)'); });
      for (const s of [-1, 1]) { oval(x + r * (0.22 + s * 0.38), y + r * 0.08, r * 0.1, r * 0.15, '#3b2a23'); oval(x + r * (0.22 + s * 0.62), y + r * 0.4, r * 0.17, r * 0.11, '#f79a86'); }
    };
    const lamp = (x, y) => { oval(x, y, 11, 11, 'rgba(255,226,130,.35)'); oval(x, y, 7, 7.6, '#ffe28a', INK, 2.4); oval(x + 1.6, y - 2, 2.2, 2.4, '#fffbe6'); };
    const pictures = [
      // A sailing boat.
      () => {
        rod(WOOD, 7, [136, L - 34], [136, 20]);
        shape('#fffaf0', path([129, 27], [96, 118, 22, L - 62], [78, L - 47, 129, L - 52]), INK, 3.4, () => { band(96, 24, '#ff8f78'); band(128, 11, '#ffcd5e'); strokes(20, 27, 112, 140, 40, -0.9); });
        shape('#ffd573', path([144, 40], [196, 100, 232, L - 58], [184, L - 46, 144, L - 52]), INK, 3.4, () => strokes(142, 40, 90, 124, 28, 0.9));
        shape('#ff8d77', path([138, 9], [154, 9, 170, 20], [154, 23, 138, 30]), INK, 2.8); doll(76, L - 60, 20, '#8fc9dd'); hull(26, 236, 40, '#ff8a70', '#fff6e2', '#e2684f');
      },
      // One of Jeju's fishing boats, its lamps strung from mast to mast.
      () => {
        rod(WOOD, 6, [190, L - 40], [190, 40]); rod(WOOD, 6, [38, L - 40], [38, 62]); rod(INK, 2.4, [38, 64], [112, 98, 190, 43], [212, 96, 238, L - 60]);
        for (const [x, y] of [[62, 80], [89, 86], [117, 84], [145, 76], [170, 63], [207, 84], [222, 117]]) lamp(x, y);
        shape('#fffaf0', box(56, L - 100, 70, 72, 8), INK, 3.4, () => strokes(56, L - 100, 70, 72, 16, 1.4)); shape('#ff9b82', box(47, L - 112, 88, 19, 9), INK, 3.4, () => strokes(47, L - 112, 88, 19, 9));
        shape('#a9dcef', box(94, L - 84, 24, 23, 5), INK, 2.8, () => rod('rgba(255,255,255,.8)', 4, [97, L - 64], [112, L - 82])); oval(74, L - 72, 9, 9, '#a9dcef', INK, 2.8);
        doll(158, L - 64, 20, '#ffd27a'); hull(16, 242, 46, '#74c795', '#fffaf0', '#3f8f9e');
        for (const x of [62, 104, 146]) oval(x, L - 21, 7.5, 7.5, '#ff9b82', INK, 2.6);
      },
      // A ferry to the island.
      () => {
        for (const [x, y, r] of [[74, 46, 10], [56, 36, 13], [33, 32, 9]]) { oval(x, y, r * 1.25, r, 'rgba(255,255,255,.78)'); oval(x + 2, y - 3, r * 0.8, r * 0.55, 'rgba(255,255,255,.7)'); }
        shape('#ffcf6e', path([72, L - 98], [74, L - 146], [102, L - 146], [106, L - 98]), INK, 3.4, () => { band(L - 136, 13, '#ff9b82'); strokes(72, L - 146, 32, 48, 8); }); rod(WOOD, 4.5, [170, L - 100], [170, L - 134]); shape('#ff8d77', path([171, L - 134], [184, L - 132, 195, L - 126], [184, L - 122, 171, L - 119]), INK, 2.4);
        doll(196, L - 84, 14, '#ffd27a');
        shape('#fffaf0', box(52, L - 106, 124, 42, 10), INK, 3.4, () => strokes(52, L - 106, 124, 42, 18)); shape('#fffaf0', box(30, L - 73, 190, 46, 10), INK, 3.4, () => { band(L - 72, 6, '#ffe3a3'); strokes(30, L - 73, 190, 46, 22); });
        for (let i = 0; i < 6; i++) oval(52 + i * 28, L - 50, 7.5, 7.5, '#8fd0ea', INK, 2.8); for (let i = 0; i < 3; i++) shape('#8fd0ea', box(66 + i * 26, L - 96, 17, 14, 4), INK, 2.6); shape('#8fd0ea', box(146, L - 96, 23, 14, 4), INK, 2.6);
        hull(10, 246, 40, '#6f9fe0', '#fffaf0', '#e9705a');
      },
      // A little rowing boat with two friends.
      () => {
        rod(WOOD, 5, [206, L - 30], [206, L - 112]); shape('#ffb3c4', path([208, L - 112], [224, L - 110, 238, L - 101], [224, L - 96, 208, L - 91]), INK, 2.6);
        doll(90, L - 62, 26, '#ffa48d'); doll(158, L - 62, 26, '#8fc9dd'); hull(34, 230, 36, '#ffc94d', '#fffaf0', '#f4805f');
        rod(INK, 9, [138, L - 46], [104, L + 4]); rod('#c8935f', 5, [138, L - 46], [104, L + 4]); shape('#c8935f', () => g.ellipse(100, L + 8, 7, 15, 0.6, 0, Math.PI * 2), INK, 2.6);
      },
      // A teu: logs side by side, a low rack to stand on, a sail dyed with persimmons, and an oar at the stern.
      () => {
        rod(WOOD, 6, [166, L - 30], [166, 26]);
        shape('#e2a05c', path([112, 40], [164, 32, 216, 38], [228, 88, 218, 142], [166, 150, 116, 144], [128, 92, 112, 40]), INK, 3.4, () => { for (const y of [66, 92, 118]) rod('rgba(140,82,44,.45)', 3, [108, y], [168, y - 6, 226, y - 1]); strokes(108, 32, 114, 116, 34, 1.3); }); rod(WOOD, 5.5, [106, 40], [164, 32, 222, 38]);
        rod(INK, 9, [92, L - 62], [14, L + 6]); rod('#c8935f', 5, [92, L - 62], [14, L + 6]);
        doll(84, L - 74, 23, '#c98a55'); shape('#ecca86', () => g.ellipse(84, L - 90, 36, 8.5, -0.04, 0, Math.PI * 2), INK, 2.8); shape('#f3d79a', path([64, L - 92], [66, L - 118, 84, L - 118], [102, L - 118, 104, L - 92]), INK, 2.8);
        for (const x of [62, 104, 146, 188]) rod(INK, 8, [x, L - 14], [x, L - 34]), rod(WOOD, 4.5, [x, L - 14], [x, L - 34]); shape('#d9a061', box(48, L - 42, 156, 11, 5), INK, 3, () => strokes(48, L - 42, 156, 11, 10));
        for (const [y, a, b, tone] of [[L - 12, 26, 238, '#c48c55'], [L + 2, 18, 230, '#b27a47']]) shape(tone, path([a, y - 8], [120, y - 5, b - 34, y - 8], [b - 12, y - 11, b, y - 24], [b + 6, y - 8, b - 20, y + 7], [120, y + 10, a, y + 8], [a - 7, y, a, y - 8]), INK, 3.2, () => strokes(a, y - 10, b - a, 20, 16));
        for (const [x, y] of [[24, L - 12], [16, L + 2]]) oval(x, y, 6.5, 8.5, '#eecb94', INK, 2.6); for (const x of [70, 150]) rod('#f3dfb4', 5, [x, L - 22], [x - 5, L + 10]);
      },
      // Not a ship: the quarters are the float with its net, the diver, and her feet as she goes down.
      () => {
        const at = (x, y, f) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, HALF, HALF); g.clip(); f(HALF - FOOT); g.restore(); };
        at(0, 0, l => { oval(64, l - 14, 34, 31, '#ff8a3c', INK, 5); oval(74, l - 27, 13, 8, 'rgba(255,240,205,.75)', null, 0, 0.4); rod('rgba(255,244,220,.9)', 4, [31, l - 14], [64, l - 1, 97, l - 14]); rod('rgba(255,244,220,.9)', 4, [58, l - 44], [50, l - 14, 57, l + 14]); });
        at(HALF, 0, l => {
          oval(66, l + 4, 35, 27, '#fffaf0', INK, 5); shape('#fffaf0', path([48, l - 16], [18, l - 20, 4, l - 6], [2, l + 6, 16, l + 6], [34, l + 2, 50, l + 8]), INK, 4.5); oval(9, l - 4, 8, 8, '#fbe3c6', INK, 3.5);
          oval(66, l - 48, 33, 31, '#fffaf0', INK, 5); shape('#fffaf0', path([94, l - 56], [114, l - 62, 116, l - 48], [108, l - 40, 94, l - 44]), INK, 4); oval(60, l - 43, 25, 21, '#fbe3c6', INK, 3.5); shape('#5b6f7d', () => g.ellipse(59, l - 48, 21, 12.5, 0, 0, Math.PI * 2), INK, 3.5); shape('#aee3f2', () => g.ellipse(59, l - 48, 15.5, 8, 0, 0, Math.PI * 2), null); oval(65, l - 51, 5, 2.6, 'rgba(255,255,255,.9)');
        });
        at(0, HALF, l => { for (const [x, lean] of [[52, -0.16], [76, 0.2]]) { g.save(); g.translate(x, l + 8); g.rotate(lean); shape('#fffaf0', box(-10, -46, 20, 52, 9), INK, 5); shape('#fbe3c6', () => g.ellipse(-3, -56, 15, 11, -0.35, 0, Math.PI * 2), INK, 4.5); g.restore(); } });
      },
    ];
    pictures.forEach((f, i) => { g.save(); g.translate(i * CELL, 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.lineJoin = g.lineCap = 'round'; f(); g.restore(); });
    return c;
  }

  function create({ THREE, reach, clear, low, size, speed, first = 8 }) {
    if (!sheet) { sheet = new THREE.CanvasTexture(draw()); sheet.colorSpace = THREE.NoColorSpace; sheet.premultiplyAlpha = true; sheet.anisotropy = 2; }
    const uniforms = { ships: { value: sheet }, ship: { value: new THREE.Vector4(0, 1, 0, 0) }, hull: { value: new THREE.Vector2(low[0], size) }, diver: { value: new THREE.Vector4(0, 0, 1, 0) }, dive: { value: new THREE.Vector3(0, 0, 1) } }, S = uniforms.ship.value;
    let wait = Math.max(0.01, first * (0.6 + Math.random() * 0.8)), last = -1, pace = speed;
    function set(kind) {
      const way = Math.random() < 0.5 ? 1 : -1, near = Math.random();
      if (kind == null) do kind = Math.floor(Math.random() * KINDS); while (kind === last); last = kind;
      S.set(way > 0 ? reach[0] : reach[1], way, kind, 0); uniforms.hull.value.set(low[0] + (low[1] - low[0]) * near, size * (0.86 + 0.28 * near) * [1, 1, 1.3, 0.8, 0.9][kind]); pace = speed * (0.85 + 0.3 * near) * (kind > 2 ? 0.75 : 1);
    }

    // The diver: her float comes out of the haze, she comes up beside it, gets her breath back and goes down again, two or
    // three times, and then both are gone.
    const D = uniforms.diver.value, V = uniforms.dive.value, mid = (reach[0] + reach[1]) / 2, half = (reach[1] - reach[0]) / 4, deep = low[1] - low[0], some = ([a, b]) => a + Math.random() * (b - a), step1 = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
    let rest = some([18, 60]), up = false, left = 0, dives = 0, under = 0;
    function surface(x = some([mid - half, mid + half]), at = low[0] + deep * some([0.75, 1.65])) { D.set(x, at, size * (0.17 + 0.07 * (at - low[0]) / deep), 0); V.set(0, 0, Math.random() < 0.5 ? 1 : -1); rest = 0; up = false; dives = 2 + Math.floor(Math.random() * 2); under = 9; left = 2.5; }
    function swim(dt) {
      if (rest > 0) { rest -= dt; if (rest <= 0) surface(); return; }
      left -= dt; D.w = step1(D.w, dives > 0 || up ? 1 : 0, dt / 2.5); if (!up) under += dt;
      if (left <= 0) { if (!up && dives > 0) { up = true; dives--; left = some([7, 12]); } else if (up) { up = false; under = 0; left = some([5, 9]); } }
      V.x = step1(V.x, up ? 1 : 0, dt / (up ? 1.1 : 0.7)); V.y = under > 0.45 && under < 2.25 ? Math.sin((under - 0.45) / 1.8 * Math.PI) : 0;      // head first, then her feet for a moment
      if (!up && !dives && D.w <= 0) rest = some(REST);
    }
    return {
      uniforms,
      now() { const H1 = uniforms.hull.value; return S.w > 0 || D.w > 0 ? [S.x, S.y, S.z, S.w, H1.x, H1.y, D.x, D.y, D.z, D.w, V.x, V.y, V.z] : null; },
      be(n) { if (!n) { S.w = D.w = 0; return; } S.set(...n.slice(0, 4)); uniforms.hull.value.set(n[4], n[5]); D.set(...n.slice(6, 10)); V.set(...n.slice(10, 13)); },
      call(kind, x) { wait = 0; set(kind); if (x != null) S.x = x; }, surface,
      update(dt) {
        swim(dt);
        if (wait > 0) { wait -= dt; if (wait <= 0) set(); return; }
        S.x += S.y * pace * dt; const left = Math.min(S.x - reach[0], reach[1] - S.x); S.w = Math.max(0, Math.min(1, left / clear));
        if ((S.y > 0 ? reach[1] - S.x : S.x - reach[0]) <= 0) { S.w = 0; wait = WAIT[0] + Math.random() * (WAIT[1] - WAIT[0]); }
      },
    };
  }
  H.ships = { GLSL, LANTERN: true, KINDS, create, draw };
})(window.Hall);
