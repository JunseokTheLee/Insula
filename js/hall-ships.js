// Hall.ships — now and then a small ship crosses the sea (2026-12-25): outside
// the hall's windows (js/hall-window.js) and in the garden's bay
// (js/hall-garden-land.js). Needs hall-core.js.
//
// Hall.ships.GLSL     put into the fragment shader that paints the sea, before main():
//        vec4 aShip(vec2 at, float time)      premultiplied colour of whatever of the ship shows at
//        `at`: x along the horizon, y above it, in the view's own units
// Hall.ships.create({ THREE, reach, clear, low, size, speed, first }) -> ships
//        reach [from, to]: the stretch of sea it crosses, one way or the other
//        clear: it comes out of the haze, and goes into it, over so much of either end
//        low [a, b]: how far below the horizon it floats; the lower, the nearer and the larger
//        size: how long one is; speed: units a second; first: seconds until the first, about
//   ships.uniforms    { ships, ship, hull } for the shader · ships.update(dt), without it none ever sails
//   ships.call(kind, x)  one at once, from x on, for tests: 0 sailing boat, 1 fishing boat, 2 ferry, 3 rowing boat
//
// Every ship is one small picture drawn here, so there is nothing to download,
// and the sea's shader reads it at one spot: no draw call more. Which one comes
// and when is each visitor's own chance; nothing is sent.
"use strict";
(function (H) {
  const KINDS = 4, CELL = 256, WATER = 40;                // pictures; pixels of each; how far its waterline is from the bottom
  const WAIT = [18, 50];                                  // seconds of empty sea between two
  let sheet = null;

  const GLSL = /* glsl */`
    uniform sampler2D ships; uniform vec4 ship; uniform vec2 hull;      // ship: where, which way, which one, how clearly · hull: how low, how long
    vec4 aShip(vec2 at, float time) {
      vec2 p = vec2(at.x - ship.x, at.y + hull.x) / hull.y; if (ship.w <= 0. || abs(p.x) > .72 || p.y > .95 || p.y < -.5) return vec4(0.);
      p.y -= .012 * sin(time * 1.1); float lean = .035 * sin(time * .9 + 1.), deep = max(-p.y, 0.);
      vec2 q = p.y > 0. ? vec2(p.x + p.y * lean, p.y) : vec2(p.x + sin(p.y * 70. + time * 2.4) * (.006 + deep * .05), deep * 1.5);      // below the waterline: its reflection
      float x = q.x * ship.y + .5, y = q.y + ${(WATER / CELL).toFixed(4)}, in1 = step(.005, x) * step(x, .995) * step(y, .995);
      vec4 c = texture2D(ships, vec2((ship.z + clamp(x, .005, .995)) / ${KINDS}., clamp(y, .005, .995))) * in1;
      if (p.y < 0.) c *= .34 * exp(-deep * 5.);
      // Foam along the hull, trailing off behind it.
      float back = -p.x * ship.y, foam = (1. - smoothstep(0., .022, abs(p.y + .004 + .006 * sin(p.x * 60. - time * 3.)))) * smoothstep(-.42, -.3, back) * (1. - smoothstep(.3, .72, back)) * (.6 + .4 * sin(p.x * 34. + time * 2.));
      foam = clamp(foam, 0., 1.) * .85; c = c * (1. - foam) + vec4(foam);
      return c * ship.w;
    }`;

  // ---------- the pictures ----------
  // Each looks to the right, its waterline WATER above the bottom of its square. Soft warm outlines and visible strokes
  // of the brush, like the painted sea they sail on.
  function draw() {
    const c = H.util.canvas(CELL * KINDS, CELL), g = c.getContext('2d'), rand = H.util.rng(7), INK = '#7b5c4b', WOOD = '#b17f53';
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
    ];
    pictures.forEach((f, i) => { g.save(); g.translate(i * CELL, 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.lineJoin = g.lineCap = 'round'; f(); g.restore(); });
    return c;
  }

  function create({ THREE, reach, clear, low, size, speed, first = 8 }) {
    if (!sheet) { sheet = new THREE.CanvasTexture(draw()); sheet.colorSpace = THREE.NoColorSpace; sheet.premultiplyAlpha = true; sheet.anisotropy = 2; }
    const uniforms = { ships: { value: sheet }, ship: { value: new THREE.Vector4(0, 1, 0, 0) }, hull: { value: new THREE.Vector2(low[0], size) } }, S = uniforms.ship.value;
    let wait = Math.max(0.01, first * (0.6 + Math.random() * 0.8)), last = -1, pace = speed;
    function set(kind) {
      const way = Math.random() < 0.5 ? 1 : -1, near = Math.random();
      if (kind == null) do kind = Math.floor(Math.random() * KINDS); while (kind === last); last = kind;
      S.set(way > 0 ? reach[0] : reach[1], way, kind, 0); uniforms.hull.value.set(low[0] + (low[1] - low[0]) * near, size * (0.86 + 0.28 * near) * [1, 1, 1.3, 0.8][kind]); pace = speed * (0.85 + 0.3 * near) * (kind === 3 ? 0.75 : 1);
    }
    return {
      uniforms,
      call(kind, x) { wait = 0; set(kind); if (x != null) S.x = x; },
      update(dt) {
        if (wait > 0) { wait -= dt; if (wait <= 0) set(); return; }
        S.x += S.y * pace * dt; const left = Math.min(S.x - reach[0], reach[1] - S.x); S.w = Math.max(0, Math.min(1, left / clear));
        if ((S.y > 0 ? reach[1] - S.x : S.x - reach[0]) <= 0) { S.w = 0; wait = WAIT[0] + Math.random() * (WAIT[1] - WAIT[0]); }
      },
    };
  }
  H.ships = { GLSL, KINDS, create, draw };
})(window.Hall);
