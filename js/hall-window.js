// Hall.window — the arched windows in the hall's walls and the sea of Jeju
// outside them, always moving a little (2026-12-24). Needs hall-core.js. Uses
// hall-ships.js, when it is there: now and then a small ship sails past; and
// hall-sky-paint.js for the changing sky.
//
// Hall.window.SIZE   { w: 1.3, h: 2.99, sill: 0.66, depth: 0.36 } metres: the opening's width, its
//                    height up to the top of the arch, how high its bottom edge is above the
//                    floor, and how thick the wall is there
// Hall.window.hole(THREE, x = 0) -> THREE.Path
//                    the opening, centred on x, in the wall's own plane with y = 0 the floor:
//                    push it into the holes of the Shape the wall is made of. It is made of
//                    straight pieces, so the wall may be cut with any curveSegments and still
//                    meets the inside of the window exactly.
// await Hall.window.create({ THREE, reduced }) -> windows     loads the pictures once; never rejects
//   windows.build()  -> THREE.Group, one window: the inside of the opening, a wooden sill and
//                    the view. Its origin is on the floor below its middle, in the plane of the
//                    wall's inner face; the room is at +z, the outside at -z. The sill stands
//                    0.16 out into the room and 0.14 past the opening on either side.
//   windows.update(dt)   moves the sea, the clouds, the glints and the ship in every window at once
//   windows.sky(state)   the same sky as outdoors (js/hall-sky-plan.js, js/hall-sky-paint.js), in every window at once: evening, stars,
//                    rainbow. Uniforms only, each frame if one likes; null: a clear day
//   windows.dispose()
//
// A window is two draw calls: the frame (flat baked colours — which side of
// the opening catches the sun must not depend on which wall it is in) and the
// pane. Everything is shared between windows, so a room that is thrown away
// with Hall.dispose() costs nothing and leaves the others intact.
//
// THE VIEW is one flat pane at the back of the opening. Its shader follows the
// line of sight on to three pictures standing at different distances behind
// it — sky, coast and sea, and a stone wall with rape flowers close by — so
// what shows changes as one walks past. A true line of sight runs off to
// infinity at the edges of a window seen aslant or from very near; here it
// bends and never reaches further than two thirds of the distance it is
// aimed at (see `q` in the shader), which is why the pictures can be small and never smear or end.
// Pictures: hall/sea.webp and hall/sea-front.webp, painted by tools/hall-sea.js.
"use strict";
(function (H) {
  const SIZE = Object.freeze({ w: 1.3, h: 2.99, sill: 0.66, depth: 0.36 });
  H.window = { SIZE, hole, create };

  // The pictures' layout, in pixels as tools/hall-sea.js paints them.
  const PIC = { w: 1536, sky: 760, sea: 448, land: 160, front: 520 };
  // Next to this script, wherever that is. Raise v when a picture changes.
  const here = document.currentScript && document.currentScript.src || location.origin + '/js/';
  const FILES = ['sea.webp', 'sea-front.webp'].map(f => new URL('../hall/' + f + '?v=1', here).href);
  // How long a room waits for the pictures before opening on a plain sky; they
  // are hung whenever they do arrive.
  const PATIENCE = 6000;

  // The arch as points, anticlockwise from the lower left corner.
  const STEPS = 32;
  function outline(x = 0, grow = 0) {
    const r = SIZE.w / 2, top = SIZE.sill + SIZE.h - r, pts = [[x - r - grow, SIZE.sill - grow], [x + r + grow, SIZE.sill - grow]];
    for (let i = 0; i <= STEPS; i++) { const a = Math.PI * i / STEPS; pts.push([x + Math.cos(a) * (r + grow), top + Math.sin(a) * (r + grow)]); }
    return pts;
  }
  function trace(target, pts) {
    pts.forEach((p, i) => i ? target.lineTo(p[0], p[1]) : target.moveTo(p[0], p[1]));
    target.closePath();
    return target;
  }
  function hole(THREE, x = 0) { return trace(new THREE.Path(), outline(x)); }

  // ---------- the inside of the opening and the sill ----------
  function frameGeometry(THREE) {
    const pos = [], col = [], index = [], c = new THREE.Color(), d = new THREE.Color();
    const put = (x, y, z, color) => { pos.push(x, y, z); col.push(color.r, color.g, color.b); return pos.length / 3 - 1; };
    const quad = (a, b, e, f) => index.push(a, b, e, a, e, f);   // anticlockwise from the front
    // Jambs and arch: sunlit on the right, in soft shade on the left, turning
    // from one to the other over the top; a little lighter towards the light.
    const lit = new THREE.Color(0xffddac), mid = new THREE.Color(0xdfbe95), dim = new THREE.Color(0xcaaf91), pale = new THREE.Color(0xfff0d2);
    const pts = outline().slice(1), n = pts.length, rows = [[0, 0], [0.5, 0.06], [1, 0.2]];
    pts.push([-SIZE.w / 2, SIZE.sill]);
    const ids = pts.map(([x, y], i) => {
      const side = i === 0 ? 1 : i >= n ? -1 : Math.cos(Math.PI * (i - 1) / STEPS);
      c.copy(mid).lerp(side > 0 ? lit : dim, H.util.smooth(Math.abs(side) * 1.25));
      return rows.map(([k, glow]) => put(x, y, -SIZE.depth * k, d.copy(c).lerp(pale, glow * (0.6 + 0.4 * side))));
    });
    for (let i = 0; i < n; i++) for (let k = 0; k < rows.length - 1; k++) quad(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]);
    // A lip hidden just behind the wall: if rounding ever opens a hairline
    // between the wall and the jamb, wall colour shows through it, not the void.
    const wide = outline(0, 0.03).slice(1); wide.push([-SIZE.w / 2 - 0.03, SIZE.sill]);
    c.set(0xeac7a1);
    const lip = pts.map(([x, y], i) => [put(x, y, -0.004, c), put(wide[i][0], wide[i][1], -0.004, c)]);
    for (let i = 0; i < n; i++) quad(lip[i][0], lip[i][1], lip[i + 1][1], lip[i + 1][0]);

    // The sill: a thick board with softened edges, run along x and closed at
    // both ends. Its section, from the back over the top to the underside.
    const X = SIZE.w / 2 + 0.14, Z = 0.16, T = SIZE.sill + 0.012, B = SIZE.sill - 0.095;
    const section = [
      [[-SIZE.depth, T], [Z - 0.02, T], 0xf2b673, 0xedac67],
      [[Z - 0.02, T], [Z - 0.005, T - 0.006], 0xf6c88c, 0xf3bd7d],
      [[Z - 0.005, T - 0.006], [Z, T - 0.02], 0xf3bd7d, 0xdc9d5f],
      [[Z, T - 0.02], [Z, B + 0.012], 0xd29459, 0xca8b52],
      [[Z, B + 0.012], [Z - 0.012, B], 0xc18249, 0xb87a44],
      [[Z - 0.012, B], [0, B], 0xa66b3a, 0x9c6334],
    ];
    for (const [a, b, ca, cb] of section) {
      quad(put(-X, b[1], b[0], c.set(cb)), put(X, b[1], b[0], c.set(cb)), put(X, a[1], a[0], c.set(ca)), put(-X, a[1], a[0], c.set(ca)));
    }
    const rim = [[0, T], ...section.slice(0, 5).map(s => s[1]), [0, B]];
    for (const [x, color] of [[X, 0xd99a5c], [-X, 0xbd8049]]) {
      c.set(color);
      const e = rim.map(([z, y]) => put(x, y, z, c));
      for (let i = 1; i < e.length - 1; i++) if (x > 0) index.push(e[0], e[i + 1], e[i]); else index.push(e[0], e[i], e[i + 1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    g.userData.shared = true;
    return g;
  }

  // ---------- the view ----------
  // Where each picture starts, in its own metres, window after window: the
  // same scene from different spots, each with a piece of the coast in it.
  const SPOTS = [   // sky, coast and sea, stone wall
    [4.30, 6.30, 1.42],
    [5.30, 6.75, 3.05],
    [3.10, 5.60, 2.20],
    [6.30, 7.10, 0.35],
  ];
  function paneGeometry(THREE, spot) {
    // Tucked a little way behind the jambs, so no gap can show at the corner.
    const g = new THREE.ShapeGeometry(trace(new THREE.Shape(), outline(0, 0.02)), 1), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(spot, i * 3);
    g.setAttribute('spot', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g.userData.shared = true;
    return g;
  }

  const VERTEX = /* glsl */`
    attribute vec3 spot;
    varying vec2 vAt, vSlope;
    varying vec3 vSpot;
    void main() {
      // The line of sight in the window's own space: sideways and up, per metre outward.
      vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
      vAt = position.xy; vSpot = spot;
      vSlope = (position.xy - eye.xy) / max(eye.z - position.z, 0.06);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  // The ship keeps to the coast's own metres (`x + vSpot.y`), which run on from window to window: the one that leaves
  // this window comes into the next. They reach from about 3.3 to 9.4 in the outermost windows, seen as aslant as can be.
  const SAILS = { reach: [3, 9.7], clear: 0.5, low: [0.10, 0.22], size: 0.64, speed: 0.07, first: 10 };
  // The changing sky is measured in degrees, as the garden's is (17.07 px each in the same painting), along the coast's own metres.
  const DEG = 175 / 17.07, ORBS = { bow: 5.3 * DEG, sun: 6.55 * DEG, moon: 6.6 * DEG };
  const FRAGMENT = /* glsl */`
    uniform sampler2D sky, sea, land, front, dabs;
    uniform float time, drift;
    ${H.ships ? H.ships.GLSL : ''}
    #define SUN_UP 8.8      // over the hills of this coast
    ${H.skyPaint ? H.skyPaint.GLSL : ''}
    varying vec2 vAt, vSlope;
    varying vec3 vSpot;
    const float FAR = 2.5, SHORE = 1.1, NEAR = 0.6;    // how far behind the pane things stand, metres
    const float HORIZON = 1.75, FOOT = 0.22;           // heights above the floor: the horizon, the bottom of the front picture
    const float FAR_W = ${(PIC.w / 200).toFixed(3)}, SEA_H = ${(PIC.sea / 200).toFixed(3)};   // 200 px to the metre
    const float SKY_W = ${(PIC.w / 175).toFixed(3)}, SKY_H = ${(PIC.sky / 175).toFixed(3)};    // 175
    const float LAND_W = ${(PIC.w / 155).toFixed(3)}, LAND_H = ${(PIC.land / 155).toFixed(3)};  // 155
    const float NEAR_W = ${(PIC.w / 380).toFixed(3)}, NEAR_H = ${(PIC.front / 380).toFixed(3)};    // 380 px to the metre
    void main() {
      vec2 q = vSlope * inversesqrt(1.0 + 2.25 * dot(vSlope, vSlope));   // straight ahead a true line of sight, never longer than 1/1.5
      float up = vAt.y + q.y * FAR - HORIZON, x = vAt.x + q.x * FAR;
      float down = max(-up, 0.0), near = clamp(down / SEA_H, 0.0, 1.0), edge = max(fwidth(up), 0.004);
      float isSky = smoothstep(-edge, edge, up);

      // Sky and clouds.
      vec2 skyAt = vec2(x + vSpot.x + drift, up);
      vec3 col = texture2D(sky, vec2(skyAt.x / SKY_W, max(up, 0.0) / SKY_H)).rgb;

      // The sea: rows of swell that get closer together towards the horizon,
      // rocking the painting a little and passing light along it.
      float seaX = vAt.x + q.x * mix(FAR, SHORE, near) + vSpot.y;
      float row = 7.0 * log(down + 0.12);
      float rock = 0.15 + 1.6 * near;
      vec2 seaAt = vec2(seaX, down);
      seaAt.x += (sin(row * 1.7 + time * 0.72 + seaX * 1.3) * 0.026 + sin(row * 0.6 - time * 0.41 + seaX * 3.1) * 0.018) * rock;
      seaAt.y += (sin(seaX * 4.1 + row * 1.3 - time * 0.95) * 0.019 + sin(seaX * 2.3 - row + time * 0.63) * 0.015) * rock;
      vec3 water = texture2D(sea, vec2(seaAt.x / FAR_W, 1.0 - max(seaAt.y, 0.0) / SEA_H)).rgb;
      water *= 1.0 + 0.075 * sin(row * 2.4 + time * 0.8 + 1.6 * sin(seaX * 1.7 + time * 0.23));
      water = mix(water, vec3(0.42, 0.72, 0.90), 0.28 * exp(-down * 9.0));   // sea haze

      // The coast, and faintly its reflection.
      float landUp = up > 0.0 ? up : down * 2.6 + sin(row * 4.0 + time * 1.1) * 0.012;
      vec4 hill = texture2D(land, vec2((x + vSpot.y) / LAND_W, landUp / LAND_H));

      // The stone wall; what grows above it nods in the breeze.
      vec2 frontAt = vAt + q * NEAR;
      float loose = smoothstep(1.12, 1.55, frontAt.y);
      frontAt.x += vSpot.z + loose * (sin(time * 1.25 + frontAt.x * 3.0) * 0.014 + sin(time * 2.05 + frontAt.x * 7.0) * 0.005);
      vec4 wall = texture2D(front, vec2(frontAt.x / NEAR_W, (frontAt.y - FOOT) / NEAR_H));

      // One read of the brushwork, laid on whatever shows here:
      // r = ridges of paint, g = glints, b = when each glint has its turn.
      vec2 dabAt = wall.a > 0.5 ? frontAt * vec2(1.9, 1.7) : up > 0.0 ? skyAt * 0.72 : vec2(seaAt.x * 0.62, 1.7 * sqrt(max(seaAt.y, 0.0) + 0.03));
      vec3 dab = texture2D(dabs, dabAt).rgb;
      float turn = sin(time * 0.85 + dab.b * 25.0 + seaX * 0.8);
      water += vec3(1.0, 0.97, 0.86) * dab.g * smoothstep(0.70, 1.0, turn) * (1.0 - 0.3 * near);

      vec3 haze = vec3(0.80, 0.93, 0.99);
${H.skyPaint ? `
      if (moody()) {
        vec2 at = vec2(x + vSpot.y, up) * ${DEG.toFixed(3)}; float px = fwidth(at.y);
        // How much of what is painted here is cloud: whatever is less blue than the painting's own sky at this height.
        float red = mix(.53, mix(.45, mix(.28, .205, smoothstep(22., 44., at.y)), smoothstep(9., 22., at.y)), smoothstep(0., 9., at.y)), lum = dot(col, vec3(.3, .59, .11));
        col = paintSky(col, vec2(at.x, max(at.y, 0.)), smoothstep(.07, .30, col.r - red), smoothstep(.76, .92, lum), dab.r - .5, px, time);
        vec4 arc = rainbow(at, 0.); col = mix(col, arc.rgb, arc.a);
        water = paintSea(water, vec2(at.x, down * ${DEG.toFixed(3)}), row, texture2D(dabs, vec2(seaAt.x * .9, row * .21)).r - .5, time);
        haze = paintAir(haze); hill.rgb = mix(hill.rgb * dayLight(), haze * hill.a, .12); wall.rgb *= dayLight();
      }` : ''}

      col = mix(water * (1.0 - hill.a * 0.30 * exp(-down * 7.0)), mix(col, haze, 0.35 * exp(-max(up, 0.0) * 5.0)) * (1.0 - hill.a) + hill.rgb, isSky);
${H.ships ? `
      // A ship, in front of the coast; the air between takes a little of its colour.
      vec4 boat = aShip(vec2(x + vSpot.y, up), time);
      ${H.skyPaint ? 'if (moody()) boat.rgb *= dayLight();' : ''}
      col = col * (1.0 - boat.a) + mix(boat.rgb, haze * boat.a, 0.06);
      ${H.skyPaint && H.ships.LANTERN ? 'if (mood.y > 0.) col += aLantern(vec2(x + vSpot.y, up)) * mood.y;' : ''}` : ''}
      col = col * (1.0 - wall.a) + wall.rgb * 1.08;
      col += (dab.r - 0.5) * mix(0.17, 0.12, wall.a);
      col = mix(col, vec3(1.0, 0.95, 0.84), 0.05);   // the room's warm light in the air between

      // The pictures are mixed as painted, in sRGB; three.js wants linear light from here on.
      gl_FragColor = sRGBTransferEOTF(vec4(clamp(col, 0.0, 1.0), 1.0));
      #include <colorspace_fragment>
    }`;

  // A square of brushwork that repeats: see "One read" in the shader.
  // It takes a slow telephone a quarter of a second, so it is painted a little at a time while the hall is open already:
  // until then the sea is without it (bare). Always the same one.
  let worked = null; const brushwork = () => worked || (worked = (async () => { const work = paintBrushwork(); for (;;) { const step = work.next(); if (step.done) return step.value; await new Promise(r => setTimeout(r, 24)); } })());
  function bare() { const c = H.util.canvas(1, 1), g = c.getContext('2d'); g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 1, 1); return c; }
  function* paintBrushwork() {
    const N = 512, c = H.util.canvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), rand = H.util.rng(41);
    const wrap = (x, y, r, draw) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) { g.save(); g.translate(x + ox, y + oy); draw(); g.restore(); } };
    g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, N, N);
    g.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      if (i % 50 === 49) yield;
      const x = rand() * N, y = rand() * N, len = 18 + rand() * 44, wid = 4 + rand() * 9, turn = -0.3 + (rand() - 0.5) * 0.6, tone = Math.round(112 + rand() * 32), bend = (rand() - 0.5) * 10;
      wrap(x, y, 70, () => {
        g.rotate(turn);
        const line = (dy, w, v, a) => { g.strokeStyle = `rgba(${v},0,0,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(-len / 2, dy); g.quadraticCurveTo(0, dy + bend, len / 2, dy); g.stroke(); };
        line(0, wid, tone, 0.75);
        for (let k = -1; k <= 1; k++) line(k * wid * 0.28, 0.9, tone + (rand() < 0.5 ? -14 : 14), 0.55);
        line(-wid * 0.5, 1.5, 214, 0.55); line(wid * 0.5, 1.4, 56, 0.45);   // the ridge, and its shadow
      });
    }
    // Glints: a short horizontal lick of light somewhere in its own cell of the
    // grid; blue holds the same value all over the cell.
    const d = g.getImageData(0, 0, N, N), CELL = 32;
    for (let cy = 0; cy < N; cy += CELL) for (let cx = 0; cx < N; cx += CELL) {
      if (!cx && cy % 128 === 0) yield;
      const phase = Math.floor(rand() * 256), on = rand() < 0.42, x0 = cx + 11 + rand() * 10, y0 = cy + 10 + rand() * 12, rx = 5 + rand() * 6, ry = 2.6 + rand() * 2.4, lean = (rand() - 0.5) * 0.3;
      for (let y = cy; y < cy + CELL; y++) for (let x = cx; x < cx + CELL; x++) {
        const i = (y * N + x) * 4, k = on ? Math.max(0, 1 - ((x - x0) / rx) ** 2 - ((y - y0 + (x - x0) * lean) / ry) ** 2) * (0.7 + 0.3 * Math.sin(x * 1.9 + y * 2.3 + phase)) : 0;
        d.data[i + 1] = Math.round(255 * Math.min(1, k * 1.8)); d.data[i + 2] = phase;
      }
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  // What is outside until the pictures come, or if they never do.
  function plain(stops) {
    const c = H.util.canvas(4, 64), g = c.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 64);
    stops.forEach((s, i) => r.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = r; g.fillRect(0, 0, 4, 64);
    return c;
  }
  const picture = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('Could not load ' + src));
    img.decoding = 'async'; img.src = src;
  });
  // Asked for as soon as this file is here: the hall opens with a window (js/hall-open.js). One that did not come is asked for again.
  let asked = null;
  const pictures = () => { const p = asked || (asked = FILES.map(f => picture(f).then(async img => { if (img.decode) await img.decode().catch(() => {}); return img; }))); for (const k of p) k.catch(() => { asked = null; }); return p; };
  if (H.opening) pictures();
  function strip(img, top, h) {
    const c = H.util.canvas(PIC.w, h);
    c.getContext('2d').drawImage(img, 0, top, PIC.w, h, 0, 0, PIC.w, h);
    return c;
  }

  async function create({ THREE, reduced }) {
    let gone = false, next = 0;
    // Kept as sRGB numbers (NoColorSpace) with colour already multiplied by
    // alpha, so edges stay clean and mixing looks as it did on the easel.
    const hang = (canvas, repeatY) => {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4;
      return t;
    };
    const uniforms = {
      sky: { value: hang(plain(['#4a9dee', '#6fbdf4', '#b5e2f8'])) }, sea: { value: hang(plain(['#2a86c6', '#2bb0cf', '#6fd2d6'])) },
      land: { value: hang(H.util.canvas(2, 2)) }, front: { value: hang(H.util.canvas(2, 2)) },
      dabs: { value: hang(bare(), true) }, time: { value: 4 }, drift: { value: 0 },
    };
    const ships = H.ships ? H.ships.create({ THREE, ...SAILS }) : null;
    if (ships) Object.assign(uniforms, ships.uniforms);
    const mood = H.skyPaint ? H.skyPaint.uniforms(THREE, ORBS) : null; if (mood) Object.assign(uniforms, mood);
    const view = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, toneMapped: false });
    const wood = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    view.userData.shared = wood.userData.shared = true;
    const frame = frameGeometry(THREE), panes = SPOTS.map(s => paneGeometry(THREE, s));

    const swap = (name, canvas, repeatY) => { uniforms[name].value.dispose(); uniforms[name].value = hang(canvas, repeatY); };
    const arriving = Promise.all([
      pictures()[0].then(img => { if (!gone) { swap('sky', strip(img, 0, PIC.sky)); swap('sea', strip(img, PIC.sky, PIC.sea)); } }),
      pictures()[1].then(img => { if (!gone) { swap('land', strip(img, 0, PIC.land)); swap('front', strip(img, PIC.land, PIC.front)); } }),
    ].map(p => p.catch(e => console.warn('Hall window: ' + e.message))));
    let late;
    await Promise.race([arriving, new Promise(r => { late = setTimeout(r, PATIENCE); })]);
    clearTimeout(late); const worked = brushwork().then(c => { if (!gone) swap('dabs', c, true); }, e => console.warn('Hall window: ' + e.message));

    return {
      // For photos (js/hall-backdrop.js): the numbers the view follows, and the ships on it; which of its cut-outs the next window gets.
      uniforms, ships, arriving: Promise.all([arriving, worked]), get next() { return next; }, set next(n) { next = n; }, PANES: panes.length,
      build() {
        const n = next++ % panes.length, g = new THREE.Group(), pane = new THREE.Mesh(panes[n], view); g.userData.pane = n;
        pane.position.z = -SIZE.depth;
        g.add(new THREE.Mesh(frame, wood), pane);
        return g;
      },
      update(dt) {
        if (reduced) return;
        dt = Math.min(dt || 0, 0.1);
        uniforms.time.value += dt;
        uniforms.drift.value = (uniforms.drift.value + dt * 0.012) % (PIC.w / 175);
        if (ships) ships.update(dt);
      },
      sky(state) { if (mood) H.skyPaint.put(mood, state); },
      dispose() {
        if (gone) return;
        gone = true;
        for (const g of [frame, ...panes]) g.dispose();
        // The ships' picture goes with the rest; three.js sends it up again should the garden still sail by it.
        for (const u of Object.values(uniforms)) if (u.value.isTexture) u.value.dispose();
        view.dispose(); wood.dispose();
      },
    };
  }
})(window.Hall);
