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
//   ships.uniforms    { ships, ship, hull } for the shader · ships.update(dt) · ships.call(kind)  one at once, for tests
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
      float back = -p.x * ship.y, foam = smoothstep(.022, .0, abs(p.y + .004 + .006 * sin(p.x * 60. - time * 3.))) * smoothstep(-.42, -.3, back) * smoothstep(.72, .3, back) * (.6 + .4 * sin(p.x * 34. + time * 2.));
      foam = clamp(foam, 0., 1.) * .85; c = c * (1. - foam) + vec4(foam);
      return c * ship.w;
    }`;

  // ---------- the pictures ----------
  // Each looks to the right, its waterline WATER above the bottom of its square.
  function draw() {
    const c = H.util.canvas(CELL * KINDS, CELL), g = c.getContext('2d'), INK = '#6d5548';
    const shape = (fill, f, line = INK, w = 4) => { g.beginPath(); f(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
    const poly = pts => () => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    const box = (x, y, w, h, r) => () => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const dot = (x, y, r, fill, line = null, w = 3) => shape(fill, () => g.arc(x, y, r, 0, Math.PI * 2), line, w);
    const L = CELL - WATER;                               // the waterline
    // A round little hull: from x a at the stern to b at the bow, h high, with a stripe.
    const hull = (a, b, h, top, stripe, low) => {
      const form = () => { g.moveTo(a, L - h); g.quadraticCurveTo((a + b) / 2, L - h + 13, b, L - h - 9); g.quadraticCurveTo(b - 12, L - 4, b - 34, L + 14); g.lineTo(a + 26, L + 14); g.quadraticCurveTo(a + 4, L - 2, a, L - h); g.closePath(); };
      g.save(); g.beginPath(); form(); g.clip(); g.fillStyle = top; g.fillRect(a - 5, 0, b - a + 10, CELL); g.fillStyle = stripe; g.fillRect(a - 5, L - h * 0.52, b - a + 10, h * 0.2); g.fillStyle = low; g.fillRect(a - 5, L - h * 0.2, b - a + 10, h);
      g.fillStyle = 'rgba(90,60,40,.13)'; g.fillRect(a - 5, 0, (b - a) * 0.22, CELL); g.restore(); shape(null, form);
    };
    // Somebody is on board: the visitors' own kind.
    const doll = (x, y, r) => {
      shape(null, () => { g.moveTo(x, y - r); g.lineTo(x, y - r - 6); }, '#7da667', 3); for (const s of [-1, 1]) { g.save(); g.translate(x + s * 5, y - r - 8); g.rotate(s * 0.6); shape('#9cc983', () => g.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2), null); g.restore(); }
      dot(x, y, r, '#f8dfc2', INK, 3); dot(x + 1, y + 1, 1.9, '#3a2a24'); dot(x + r * 0.62, y + 1, 1.9, '#3a2a24');
    };
    const pictures = [
      // A sailing boat.
      () => {
        shape(null, () => { g.moveTo(122, L - 34); g.lineTo(122, 22); }, '#a9764b', 7);
        shape('#fffaf0', () => { g.moveTo(130, 30); g.quadraticCurveTo(206, 92, 214, L - 52); g.quadraticCurveTo(168, L - 44, 130, L - 50); g.closePath(); });
        g.save(); g.beginPath(); g.moveTo(130, 30); g.quadraticCurveTo(206, 92, 214, L - 52); g.quadraticCurveTo(168, L - 44, 130, L - 50); g.clip(); g.fillStyle = '#ffb39f'; g.fillRect(120, 118, 100, 17); g.fillStyle = '#ffdf8c'; g.fillRect(120, 143, 100, 9); g.restore();
        shape('#ffe6ad', () => { g.moveTo(114, 44); g.quadraticCurveTo(66, 110, 46, L - 54); g.quadraticCurveTo(84, L - 46, 114, L - 52); g.closePath(); });
        shape('#ff8f79', poly([[122, 10], [156, 19], [122, 29]]), INK, 3); doll(66, L - 47, 13); hull(30, 228, 38, '#fff3dc', '#ff9b82', '#7fc4d8');
      },
      // One of Jeju's fishing boats, lamps strung along the mast.
      () => {
        shape(null, () => { g.moveTo(176, L - 40); g.lineTo(176, 58); g.moveTo(66, L - 40); g.lineTo(66, 84); }, '#a9764b', 6); shape(null, () => { g.moveTo(66, 86); g.quadraticCurveTo(122, 112, 176, 62); g.quadraticCurveTo(206, 96, 230, L - 54); }, INK, 2.6);
        for (const [x, y] of [[88, 98], [112, 101], [136, 94], [157, 80], [195, 88], [213, 121]]) dot(x, y + 6, 8, '#ffe07f', INK, 2.6);
        shape('#fffaf0', box(88, L - 98, 66, 66, 9)); shape('#ff9b82', box(80, L - 110, 82, 19, 9)); shape('#bfe6f5', box(122, L - 84, 24, 22, 5), INK, 3); doll(105, L - 70, 11); hull(22, 238, 44, '#a5dcb6', '#fffaf0', '#6fb3cf');
      },
      // A ferry to the island.
      () => {
        for (const [x, y, r] of [[60, 60, 9], [46, 48, 12], [27, 42, 9]]) dot(x, y, r, 'rgba(255,255,255,.85)');
        shape('#ffcf6e', box(72, L - 134, 28, 42, 6)); g.fillStyle = '#ff9b82'; g.fillRect(74, L - 125, 24, 9);
        shape('#fffaf0', box(54, L - 102, 122, 36, 10)); shape('#fffaf0', box(34, L - 72, 176, 40, 10)); shape('#c9dcf8', box(148, L - 94, 22, 17, 5), INK, 3);
        for (let i = 0; i < 6; i++) dot(56 + i * 27, L - 51, 8, '#9ed6ef', INK, 3); for (let i = 0; i < 3; i++) dot(74 + i * 25, L - 84, 7, '#9ed6ef', INK, 3); hull(12, 246, 37, '#fff3dc', '#8fb6e8', '#e98f7c');
      },
      // A little rowing boat with two friends.
      () => {
        shape(null, () => { g.moveTo(128, L - 40); g.lineTo(82, L + 10); }, '#a9764b', 6); doll(100, L - 46, 18); doll(154, L - 45, 18); shape('#ffb3c4', poly([[196, L - 106], [226, L - 97], [196, L - 86]]), INK, 3); shape(null, () => { g.moveTo(196, L - 30); g.lineTo(196, L - 108); }, '#a9764b', 5); hull(54, 214, 30, '#ffd97a', '#fffaf0', '#ff9b82');
      },
    ];
    pictures.forEach((f, i) => { g.save(); g.translate(i * CELL, 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.lineJoin = g.lineCap = 'round'; f(); g.restore(); });
    return c;
  }

  function create({ THREE, reach, clear, low, size, speed, first = 8 }) {
    if (!sheet) { sheet = new THREE.CanvasTexture(draw()); sheet.colorSpace = THREE.NoColorSpace; sheet.premultiplyAlpha = true; sheet.anisotropy = 2; }
    const uniforms = { ships: { value: sheet }, ship: { value: new THREE.Vector4(0, 1, 0, 0) }, hull: { value: new THREE.Vector2(low[0], size) } }, S = uniforms.ship.value;
    let wait = first * (0.6 + Math.random() * 0.8), last = -1, pace = speed;
    function set(kind) {
      const way = Math.random() < 0.5 ? 1 : -1, near = Math.random();
      if (kind == null) do kind = Math.floor(Math.random() * KINDS); while (kind === last); last = kind;
      S.set(way > 0 ? reach[0] : reach[1], way, kind, 0); uniforms.hull.value.set(low[0] + (low[1] - low[0]) * near, size * (0.86 + 0.28 * near) * [1, 1, 1.35, 0.72][kind]); pace = speed * (0.85 + 0.3 * near) * (kind === 3 ? 0.75 : 1);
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
