// Hall.gardenProps — what a grown big tree gets below its crown (2026-12-24):
// a bench hewn from a log, and a small wooden sign that says whose tree it is.
// Needs hall-core.js; the agreement is in hall-garden-plan.js.
//
//   Hall.gardenProps.bench(THREE, seed) → Object3D     front toward +z, its middle at the origin, on y 0. Three seats, GAP
//            apart along x, at z 0: the wood at Hall.SEAT_Y, the cushions PAD above it — both as in hall-world.js, whose
//            seats these become; no part of it stands out in front, where the feet swing
//   Hall.gardenProps.catSign(THREE, text) → Object3D     a cat's head on a post, a plank with a fish and the text below it;
//                       on y 0, the same toward +z and -z: beside the pad whose game gives treats for the cats
//   Hall.gardenProps.sign(THREE, { line1, line2 }) → Object3D     the board faces +z, on y 0. line1 large, line2 small below
//            it; both break into two lines when they are long, and are cut in the middle ("Alexan…이 키운 나무") when even
//            that is not enough. Drawn at once and again when the letters have arrived
// Hall.dispose(…) frees either of them.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, rng, canvas } = H.util;
  H.gardenProps = { bench, sign, catSign };

  const GAP = 0.76, PAD = 0.038, SEATS = 3;                    // as SEAT_GAP and PAD in hall-world.js
  const CUSHIONS = [0xffd97a, 0xffc9c2, 0xc4e6c9, 0xbfe1ee, 0xdccff2];
  const HONEY = 0xe0a45c, PALE = 0xf6d59c, BARK = 0xb57845, DEEP = 0x9a6238, LEAF = 0x8fc552, MOSS = 0xa9d566;

  // A board with round corners and soft edges on y 0, its long side along x.
  function slab(THREE, w, d, h, r, soft, steps = 2, curve = 3) {
    const a = w / 2 - soft, b = d / 2 - soft, q = Math.min(r, a, b), s = new THREE.Shape();
    s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.absarc(a - q, -b + q, q, -Math.PI / 2, 0, false); s.lineTo(a, b - q); s.absarc(a - q, b - q, q, 0, Math.PI / 2, false);
    s.lineTo(-a + q, b); s.absarc(-a + q, b - q, q, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + q); s.absarc(-a + q, -b + q, q, Math.PI, Math.PI * 1.5, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelSegments: steps, curveSegments: curve });
    g.rotateX(-Math.PI / 2); g.translate(0, soft, 0); return g;
  }
  // A short round log standing up, year rings on its top. A little wider at the foot.
  function stump(s, x, z, r, h, turn) {
    s.lathe([[r * 1.12, 0], [r * 1.02, h * 0.3], [r, h * 0.85], [r * 0.94, h]], null, x, 0, z, { seg: 14, ry: turn, paint: (a, y) => (y > h * 0.9 ? HONEY : y < 0.02 ? DEEP : BARK) });
  }
  const shapes = THREE => Object.assign(H.sculpt(THREE), { THREE });
  // Something round and very small, of 32 faces.
  const bead = (s, x, y, z, a, b, c, color, o) => s.add(new s.THREE.OctahedronGeometry(1, 1), color, x, y, z, { ...o, scale: [a, b, c] });
  // A daisy or a leaf at the foot of the bench.
  function daisy(s, x, z, h, r, petal) {
    s.cyl(x, h / 2, z, 0.006, 0.008, h, LEAF, { seg: 5, open: true });
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; bead(s, x + Math.cos(a) * r * 0.72, h, z + Math.sin(a) * r * 0.72, r * 0.52, r * 0.2, r * 0.36, petal, { ry: -a }); }
    bead(s, x, h + r * 0.12, z, r * 0.4, r * 0.28, r * 0.4, 0xffc02e);
  }
  function blade(s, x, z, l, turn, up, color) { bead(s, x + Math.cos(turn) * l * 0.4 * Math.cos(up), Math.sin(up) * l * 0.45, z - Math.sin(turn) * l * 0.4 * Math.cos(up), l * 0.5, l * 0.07, l * 0.17, color, { ry: turn, rz: up }); }

  function bench(THREE, seed) {
    const r = rng(Number(seed) || 1), s = shapes(THREE), y = H.SEAT_Y, W = SEATS * GAP + 0.14, group = new THREE.Group();
    // Half a log, flat side up: a round belly, soft edges, the pale cut at both ends.
    const D = 0.25, deep = 0.19, n = 18, rows = 12, turn = r() * 9, pos = [], index = [], tint = [];
    const wood = new THREE.Color(HONEY), pale = new THREE.Color(PALE), bark = new THREE.Color(BARK), mix = new THREE.Color();
    // Across the log, from its front edge over the top, down the back and round the belly.
    const cut = j => {
      const t = j / n;
      if (t < 0.45) { const u = t / 0.45, z = lerp(D - 0.03, -D + 0.03, u); return [z, 0, 1]; }
      const a = (t - 0.45) / 0.55 * Math.PI; return [-Math.cos(a) * D, -0.022 - Math.pow(Math.sin(a), 0.75) * (deep - 0.022), 0];
    };
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, x = (u - 0.5) * W, end = Math.min(1, Math.min(u, 1 - u) * rows * 0.9 + 0.86), knot = 1 + 0.035 * Math.sin(u * 9 + turn) + 0.02 * Math.sin(u * 21 + turn * 2);
      for (let j = 0; j < n; j++) {
        const [z, down, top] = cut(j); pos.push(x, y + (top ? (end < 1 ? -0.012 : 0) : down * knot * (end < 1 ? 0.94 : 1)), z * end);
        const grain = 0.5 + 0.5 * Math.sin(z * 58 + Math.sin(u * 7 + turn) * 1.6); mix.copy(top ? wood : bark); if (top) mix.lerp(pale, 0.25 + grain * 0.4); else if (down > -0.05) mix.lerp(wood, 0.6); tint.push(mix.getHex());
      }
      if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * n + j, b = (i - 1) * n + (j + 1) % n; index.push(a, a + n, b, b, a + n, b + n); }
    }
    const log = new THREE.BufferGeometry(); log.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); log.setIndex(index); log.computeVertexNormals();
    { let i = 0; s.add(log, null, 0, 0, 0, { paint: () => tint[i++] }); }
    // The cut ends: rings of the years, bulging out a little.
    for (const e of [-1, 1]) {
      const p = [], c = [], q = [], rings = [[0.01, 0.03], [0.32, 0.027], [0.42, 0.025], [0.74, 0.016], [1, 0]], tone = [HONEY, PALE, HONEY, PALE, BARK];
      rings.forEach(([k, out], m) => { for (let j = 0; j < n; j++) { const [z, down, top] = cut(j), Y = top ? -0.012 : down * 0.94; p.push(e * (W / 2 + out), y + lerp(-0.075, Y, k), z * 0.86 * k); c.push(tone[m]); } if (m) for (let j = 0; j < n; j++) { const a = (m - 1) * n + j, b = (m - 1) * n + (j + 1) % n; q.push(...(e > 0 ? [a, b, a + n, b, b + n, a + n] : [a, a + n, b, b, a + n, b + n])); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); g.computeVertexNormals(); let i = 0; s.add(g, null, 0, 0, 0, { paint: () => c[i++] });
    }
    for (const e of [-1, 1]) for (const z of [-0.1, 0.09]) stump(s, e * (W / 2 - 0.36) + (r() - 0.5) * 0.05, z, 0.088, y - 0.12, r() * 6);
    // Three cushions, no two neighbours alike.
    const first = Math.floor(r() * CUSHIONS.length), step = 1 + Math.floor(r() * 2);
    for (let i = 0; i < SEATS; i++) s.add(slab(THREE, 0.56, 0.4, 0.062, 0.15, 0.03, 2), CUSHIONS[(first + i * step) % CUSHIONS.length], (i - (SEATS - 1) / 2) * GAP, y + PAD - 0.062, 0);
    // Grass and daisies by the legs, a sprout on one end of the log: behind and beside, never where the feet are.
    for (const e of [-1, 1]) {
      const x = e * (W / 2 - 0.36);
      for (let i = 0; i < 4; i++) blade(s, x + (r() - 0.5) * 0.3, -0.12 - r() * 0.1, 0.15 + r() * 0.08, r() * TAU, 0.9 + r() * 0.4, i % 2 ? LEAF : MOSS);
      daisy(s, e * (W / 2 - 0.12 - r() * 0.1), -0.06 - r() * 0.12, 0.13 + r() * 0.05, 0.05, e > 0 ? 0xfff6df : 0xffd3da);
    }
    { const e = r() < 0.5 ? -1 : 1, x = e * (W / 2 - 0.045); s.cyl(x, y + 0.025, -0.13, 0.007, 0.009, 0.06, LEAF, { seg: 5 }); for (const d of [-1, 1]) bead(s, x + d * 0.036, y + 0.068, -0.13, 0.042, 0.011, 0.025, d > 0 ? LEAF : MOSS, { rz: d * 0.5 }); }
    group.add(s.mesh(), H.blob(THREE, W * 1.18, 1.0, 0.8));
    return group;
  }

  // ---------- the sign ----------
  const BOARD = { w: 0.98, h: 0.46, d: 0.05, y: 0.52, tilt: -0.13 }, PX = 1024, SIDE = 78;
  const INK = '#5a3f30', SOFT = '#7a5a45';
  // Letters as people count them: an emoji or a letter with its accents stays whole.
  const letters = text => { try { return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), k => k.segment); } catch (e) { return [...text]; } };
  // One tidy line of what somebody else has written: no line breaks, nothing invisible that turns the writing round.
  const tidy = text => letters(String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 200).join('');
  function wrap(g, text, width) {
    const lines = []; let line = '';
    const fits = t => g.measureText(t).width <= width;
    for (const word of text.split(' ')) {
      if (fits(line ? line + ' ' + word : word)) { line = line ? line + ' ' + word : word; continue; }
      if (line) lines.push(line); line = '';
      if (fits(word)) { line = word; continue; }
      for (const c of letters(word)) { if (line && !fits(line + c)) { lines.push(line); line = ''; } line += c; }      // a word longer than the board
    }
    if (line) lines.push(line); return lines;
  }
  // As large as it goes: on one line while it is larger than `single`, then on `most`. At the smallest size its middle is left out, for the end of the sentence says
  // what it is about. → { size, lines }, the lines about equally long.
  function set(g, text, most, size, single, least) {
    const width = PX - SIDE * 2, font = px => { g.font = `400 ${px}px ${H.FONT}`; };
    for (let px = size; px > least; px -= 4) { font(px); const one = wrap(g, text, width); if (one.length <= (px > single ? 1 : most)) return even(g, text, one, px, width); }
    font(least); let lines = wrap(g, text, width);
    if (lines.length > most) { const all = letters(text), tail = all.slice(-9).join('').trimStart(); let n = all.length - 9; do { n--; lines = wrap(g, all.slice(0, n).join('').trimEnd() + '…' + tail, width); } while (lines.length > most && n > 1); return { size: least, lines }; }
    return even(g, text, lines, least, width);
  }
  function even(g, text, lines, size, width) {
    let low = width * 0.5, top = width; if (lines.length > 1) for (let i = 0; i < 7; i++) { const w = (low + top) / 2, now = wrap(g, text, w); if (now.length > lines.length) low = w; else { top = w; lines = now; } }
    return { size, lines };
  }
  function letter(c, line1, line2) {
    const g = c.getContext('2d'), w = c.width, h = c.height; g.clearRect(0, 0, w, h);
    // A cream panel let into the wood, a stitched line round it as on the hall's other signs.
    const panel = (x, r) => { const y = x, W = w - x * 2, K = h - y * 2; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + W, y, x + W, y + K, r); g.arcTo(x + W, y + K, x, y + K, r); g.arcTo(x, y + K, x, y, r); g.arcTo(x, y, x + W, y, r); g.closePath(); };
    g.fillStyle = '#fff8e6'; panel(4, 62); g.fill(); g.strokeStyle = '#e8c48c'; g.lineWidth = 5; g.setLineDash([16, 13]); panel(24, 46); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const a = line1 ? set(g, line1, 2, 148, 84, 56) : { size: 0, lines: [] }, b = line2 ? set(g, line2, 2, 66, 66, 44) : { size: 0, lines: [] };
    const step = 1.16, gap = a.lines.length && b.lines.length ? 18 : 0, tall = a.lines.length * a.size * step + gap + b.lines.length * b.size * step; let y = (h - tall) / 2 + 4;
    for (const [k, ink] of [[a, INK], [b, SOFT]]) { g.font = `400 ${k.size}px ${H.FONT}`; g.fillStyle = ink; for (const t of k.lines) { g.fillText(t, w / 2, y + k.size * step / 2); y += k.size * step; } if (k === a) y += gap; }
  }

  function sign(THREE, { line1, line2 } = {}) {
    const group = new THREE.Group(), s = shapes(THREE), B = BOARD, one = tidy(line1), two = tidy(line2), r = rng(H.util.hash(one + two));
    // Two posts into the ground, the board on them leaning back a little.
    for (const e of [-1, 1]) { s.cyl(e * 0.3, 0.31, -0.045, 0.034, 0.042, 0.66, BARK, { seg: 9, rx: B.tilt, rz: e * 0.02 }); bead(s, e * 0.3, 0.635, -0.088, 0.034, 0.026, 0.034, HONEY); }
    const back = slab(THREE, B.w, B.h, B.d, 0.11, 0.016, 2, 6); back.rotateX(Math.PI / 2);           // stands up, its face toward +z
    back.translate(0, 0, -B.d / 2); s.add(back, null, 0, B.y, 0, { rx: B.tilt, paint: (x, y) => (Math.sin(y * 46 + Math.sin(x * 5) * 1.5) > 0.55 ? 0xd3954f : HONEY) });
    // A sprout on one corner, a tuft of grass and a daisy at its feet.
    s.cyl(-B.w / 2 + 0.13, B.y + B.h / 2 + 0.02, -0.03, 0.007, 0.009, 0.07, LEAF, { seg: 5 });
    for (const d of [-1, 1]) bead(s, -B.w / 2 + 0.13 + d * 0.046, B.y + B.h / 2 + 0.07, -0.03, 0.054, 0.014, 0.032, d > 0 ? LEAF : MOSS, { rz: d * 0.55 });
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) blade(s, e * 0.3 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.1, 0.13 + r() * 0.06, r() * TAU, 0.95 + r() * 0.35, i % 2 ? LEAF : MOSS);
    daisy(s, 0.42, 0.04, 0.15, 0.05, 0xfff6df);

    const c = canvas(PX, Math.round(PX * (B.h - 0.07) / (B.w - 0.07))), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(B.w - 0.07, B.h - 0.07), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    const out = B.d / 2 + 0.003; face.position.set(0, B.y - Math.sin(B.tilt) * out, Math.cos(B.tilt) * out); face.rotation.x = B.tilt; face.renderOrder = 2;
    // The letters come in small slices and may be late: drawn now with what is there, and again with each arrival.
    let gone = false; map.addEventListener('dispose', () => { gone = true; });
    const draw = () => { if (gone) return; letter(c, one, two); map.needsUpdate = true; };
    draw();
    H.fontReady(one + two).then(draw);
    if (document.fonts) document.fonts.load('20px Jua', one + two || 'Weavo').then(draw, () => {});
    group.add(s.mesh(), face, H.blob(THREE, 1.05, 0.5, 0.6));
    return group;
  }

  // ---------- the cat on a post ----------
  // The head is the very sticker .hi-cat (css/hall-icons.css), so that the button and the sign say the same; below it
  // a plank with a fish and the words. The same from both sides.
  function catSign(THREE, text) {
    const group = new THREE.Group(), s = shapes(THREE), Q = 0.0192, Y = 0.86, at = (x, y) => [(x - 24) * Q, (24.5 - y) * Q];
    const line = steps => { const h = new THREE.Shape(), to = (k, ...p) => h[k](...p.flatMap((v, i) => (i % 2 ? [] : at(v, p[i + 1])))); for (const [k, ...p] of steps) to(k, ...p); return h; };
    const flat = (shape, deep, soft, grow) => { const g = new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelOffset: grow - soft, bevelSegments: 2, curveSegments: 7 }); g.translate(0, 0, -deep / 2 + soft); return g; };
    const head = [['moveTo', 8, 24], ['lineTo', 8.5, 9.5], ['quadraticCurveTo', 9, 7, 11.5, 8.5], ['lineTo', 18.5, 13.5], ['quadraticCurveTo', 24, 12, 29.5, 13.5], ['lineTo', 36.5, 8.5], ['quadraticCurveTo', 39, 7, 39.5, 9.5], ['lineTo', 40, 24], ['quadraticCurveTo', 43.5, 40.5, 24, 40.5], ['quadraticCurveTo', 4.5, 40.5, 8, 24]];
    const patch = [['moveTo', 8, 24], ['lineTo', 8.5, 9.5], ['quadraticCurveTo', 9, 7, 11.5, 8.5], ['lineTo', 18.5, 13.5], ['quadraticCurveTo', 17, 22, 8, 24]];
    const DARK = 0x6b4a36, CREAM = 0xfff0d2, GINGER = 0xf0ae69;
    s.cyl(0, 0.31, 0, 0.03, 0.038, 0.64, BARK, { seg: 9 });
    s.add(flat(line(head), 0.05, 0.014, 0.03), DARK, 0, Y, 0); s.add(flat(line(head), 0.066, 0.01, 0), CREAM, 0, Y, 0);
    s.add(flat(line(patch), 0.074, 0.005, -0.004), GINGER, 0, Y, 0);
    for (const e of [-1, 1]) {
      const dot = (x, y, a, b, color) => { const [u, v] = at(x, y); bead(s, u, Y + v, e * 0.033, a, b, 0.012, color); };
      for (const x of [16.6, 31.4]) { const [u, v] = at(x, 27); s.ball(u, Y + v, e * 0.034, 0.042, 0.05, 0.014, 0x4a3226, { seg: 12 }); s.ball(u - e * 0.013, Y + v + 0.018, e * 0.046, 0.012, 0.013, 0.005, 0xffffff, { seg: 6 }); }
      for (const x of [12, 36]) dot(x, 32, 0.05, 0.032, 0xffb7a6);
      dot(24, 30.6, 0.022, 0.016, 0xff8f80);
      for (const k of [-1, 1]) { const [u, v] = at(24 + k * 2.1, 32.2); s.add(new THREE.TorusGeometry(0.039, 0.0075, 5, 9, Math.PI), DARK, u, Y + v, e * 0.034, { rz: Math.PI }); }
    }
    // The plank.
    const W = 0.74, K = 0.215, low = 0.4, thick = 0.09, board = slab(THREE, W, K, thick, 0.07, 0.014, 2, 5); board.rotateX(Math.PI / 2); board.translate(0, 0, -thick / 2);          // the post goes up inside it s.add(board, null, 0, low, 0, { paint: (x, y) => (Math.sin(y * 60 + Math.sin(x * 6) * 1.5) > 0.6 ? 0xd3954f : HONEY) });
    const r = rng(7); for (let i = 0; i < 5; i++) blade(s, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0.12 + r() * 0.06, r() * TAU, 0.95 + r() * 0.35, i % 2 ? LEAF : MOSS);
    daisy(s, 0.1, 0.07, 0.13, 0.045, 0xffd3da);

    const w = W - 0.05, h = K - 0.05, words = tidy(text), c = canvas(768, Math.round(768 * h / w)), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const face = new THREE.BufferGeometry(), pos = [], uv = [];
    for (const e of [1, -1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(e * x * w / 2, low + y * h / 2, e * (thick / 2 + 0.003)); uv.push((x + 1) / 2, (y + 1) / 2); }
    face.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const panel = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); panel.renderOrder = 2;
    let gone = false; map.addEventListener('dispose', () => { gone = true; });
    const draw = () => {
      if (gone) return; const g = c.getContext('2d'), H2 = c.height, fish = H2 * 0.62; g.clearRect(0, 0, c.width, H2);
      g.fillStyle = '#fff8e6'; g.beginPath(); if (g.roundRect) g.roundRect(3, 3, c.width - 6, H2 - 6, H2 * 0.27); else g.rect(3, 3, c.width - 6, H2 - 6); g.fill();
      let px = H2 * 0.62; do { g.font = `400 ${px}px ${H.FONT}`; px -= 3; } while (g.measureText(words).width > c.width - fish * 1.3 - 100 && px > 30);
      const wide = g.measureText(words).width, x = (c.width - wide - fish * 1.3 - 26) / 2, y = H2 / 2;
      // A fish: the body, the tail, an eye.
      g.fillStyle = '#ff9b82'; g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + fish * 0.92, y); g.quadraticCurveTo(x + fish * 0.45, y - fish * 0.58, x, y); g.quadraticCurveTo(x + fish * 0.45, y + fish * 0.58, x + fish * 0.92, y); g.lineTo(x + fish * 1.26, y - fish * 0.3); g.lineTo(x + fish * 1.26, y + fish * 0.3); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(x + fish * 0.27, y - fish * 0.06, 7, 0, TAU); g.fill();
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(words, x + fish * 1.3 + 26, y + 4); map.needsUpdate = true;
    };
    draw(); H.fontReady(words).then(draw); if (document.fonts) document.fonts.load('20px Jua', words).then(draw, () => {});
    group.add(s.mesh(), panel, H.blob(THREE, 0.72, 0.42, 0.55));
    return group;
  }
})(window.Hall);
