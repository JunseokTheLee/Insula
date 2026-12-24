// Hall.patches — patchwork: pieces of artworks on the knitted body
// (2026-12-24). Whoever presses a picture in the large view wears that very
// spot from then on, cut out and sewn on. Needs hall-core.js (H.cleanPatches
// says how a piece is written); used by hall-doll.js.
//
// The pictures come from Hall.data.thumbs(ids). An artwork that is missing
// there has been removed, made private or taken out by its artist (all of
// them while the site option hallPatternEnabled is off): its piece is then
// missing from every body as well.
//
//   Hall.patches.piece(patch) => Promise<canvas | null>    what was cut out, a square
//   Hall.patches.shape(patch)     how it is cut: a name for outline()
//   Hall.patches.outline(g, shape, r)      its path round 0, 0
//   Hall.patches.sew(g, piece, shape, r)   the piece itself at 0, 0: cloth border, picture, stitches
//   const cloth = Hall.patches.cloth(THREE, uniform, fine)      one body's; uniform: { value: texture }
//       cloth.set(patches, now) => Promise    resolved when it can be seen; now: without the little pop
//       cloth.update(dt) · cloth.dispose()
//
// The bands of colour stay below (hall-doll.js, the dye): they are the
// pictures somebody has stood before. Every piece is on the body twice, once
// in front and once behind, for one sees oneself mostly from behind.
//
// COST. A texture of its own for a body that wears any, none for the others,
// and no draw call. The pictures are the thumbnails the walls hang anyway.
"use strict";
(function (H) {
  const { TAU, clamp, smooth, hash } = H.util;
  const CUT = 176;                  // texels of a piece that was cut out
  const LOW = 0.050, HIGH = 0.615;  // metres: what the texture covers from bottom to top, as in hall-doll.js (ANKLE, COLLAR)
  const POP = 0.55;                 // seconds a new piece takes to settle

  // Where the pieces go: `from` the newest, one more with every place; round
  // the body in degrees to the right of whoever looks at its front, height and
  // radius in metres, a tilt. The hollow under the arms (90) stays free, the
  // tail and the neck too, and no place reaches down to the legs: across both
  // of them a piece would look like a skirt.
  const PLACES = [
    [0, 0, 0.428, 0.142, -0.10], [0, 180, 0.445, 0.140, 0.12],
    [1, 60, 0.355, 0.106, 0.26], [1, 240, 0.350, 0.106, -0.22],
    [2, -60, 0.375, 0.106, -0.20], [2, 122, 0.375, 0.104, 0.20],
    [3, 40, 0.535, 0.066, -0.24], [3, 218, 0.540, 0.064, 0.20],
    [4, -38, 0.528, 0.062, 0.18], [4, 145, 0.530, 0.062, -0.16],
  ];
  const SHAPES = ['flower', 'heart', 'cloud', 'square', 'round'];

  const pieces = new Map();         // patch -> Promise<canvas | null>, the ones used last at the end
  H.patches = { piece, shape, outline, sew, cloth };

  function shape(patch) { return SHAPES[hash(String(patch).split('.')[0]) % SHAPES.length]; }

  function piece(patch) {
    let p = pieces.get(patch); pieces.delete(patch);
    if (!p) p = cut(patch).catch(e => { console.error('hall patch error:', e); pieces.delete(patch); return null; });
    pieces.set(patch, p); if (pieces.size > 120) pieces.delete(pieces.keys().next().value);
    return p;
  }
  async function cut(patch) {
    const [id, x, y, s] = patch.split('.').map(Number), url = (await H.data.thumbs([id])).get(id); if (!url) return null;
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = url; await im.decode();
    const W = im.naturalWidth, h = im.naturalHeight, side = Math.max(8, Math.min(W, h) * s / 100), c = H.util.canvas(CUT, CUT), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, CUT, CUT);
    g.drawImage(im, clamp(W * x / 100 - side / 2, 0, W - side), clamp(h * y / 100 - side / 2, 0, h - side), side, side, 0, 0, CUT, CUT);
    return c;
  }

  // ---------- needlework ----------
  function outline(g, name, r) {
    g.beginPath();
    if (name === 'heart') {
      g.moveTo(0, r * 0.98);
      g.bezierCurveTo(-r * 0.36, r * 0.66, -r * 1.10, r * 0.24, -r * 1.06, -r * 0.34); g.bezierCurveTo(-r * 1.02, -r * 0.98, -r * 0.26, -r * 1.10, 0, -r * 0.54);
      g.bezierCurveTo(r * 0.26, -r * 1.10, r * 1.02, -r * 0.98, r * 1.06, -r * 0.34); g.bezierCurveTo(r * 1.10, r * 0.24, r * 0.36, r * 0.66, 0, r * 0.98);
    } else {
      const [n, a] = { flower: [6, 0.10], cloud: [9, 0.055], square: [0, 0], round: [16, 0.022] }[name] || [0, 0];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72 * TAU, c = Math.cos(t), s = Math.sin(t);
        const q = name === 'square' ? 0.93 / (Math.abs(c) ** 4.5 + Math.abs(s) ** 4.5) ** (1 / 4.5) : 0.98 - a + a * Math.cos(n * t);
        g[i ? 'lineTo' : 'moveTo'](r * q * c, r * q * s);
      }
    }
    g.closePath();
  }
  function sew(g, picture, name, r) {
    const edge = r * 0.17; g.save(); g.lineJoin = 'round';
    g.save(); g.translate(0, r * 0.05); outline(g, name, r); g.fillStyle = g.strokeStyle = 'rgba(110,62,34,.30)'; g.lineWidth = edge * 0.35; g.fill(); g.stroke(); g.restore();      // it lies on the wool
    outline(g, name, r); g.fillStyle = '#fff6e4'; g.fill();
    g.save(); outline(g, name, r - edge); g.clip(); g.drawImage(picture, -r, -r, 2 * r, 2 * r); g.restore();
    outline(g, name, r - edge * 0.5); g.strokeStyle = '#e08f72'; g.lineWidth = r * 0.034; g.lineCap = 'round'; g.setLineDash([r * 0.085, r * 0.085]); g.stroke();
    g.restore();
  }

  // ---------- one body ----------
  let blank = null;
  function cloth(THREE, uniform, fine) {
    if (!blank) { blank = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true; blank.userData = { shared: true }; }
    uniform.value = blank;
    let map = null, g = null, worn = [], turn = 0, age = POP, drawn = 0, gone = false; const H0 = fine ? 512 : 256, W0 = 2 * H0;
    function draw() {
      if (!map) {
        const c = H.util.canvas(W0, H0); g = c.getContext('2d'); map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4;
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W0, H0);
      const up = H0 / (HIGH - LOW), pop = age >= POP ? 1 : 1 + 0.45 * Math.sin(age / POP * Math.PI * 2.5) * (1 - age / POP) - (1 - smooth(age / 0.16));
      // the oldest first, so that the newest is never covered
      for (let i = PLACES.length - 1; i >= 0; i--) {
        const [from, right, y, r, tilt] = PLACES[i], it = worn[from]; if (!it) continue;
        const wide = W0 / (TAU * H.RIG.body.at(y)), size = r * (from ? 1 : Math.max(0.01, pop)), x = W0 * (1 - ((right / 360) % 1 + 1) % 1);
        // Round the body the picture runs to the left of whoever looks at it: turned over, it is the right way about.
        for (const over of [-W0, 0, W0]) {
          if (Math.abs(x + over - W0 / 2) > W0 / 2 + 1.3 * r * wide) continue;
          g.setTransform(-wide, 0, 0, up, x + over, (HIGH - y) * up); g.rotate(tilt); sew(g, it.picture, shape(it.patch), size);
        }
      }
      map.needsUpdate = true; uniform.value = map;
    }
    async function set(list, now) {
      const mine = ++turn, want = H.cleanPatches(list).reverse();      // the newest first
      if (want.length === worn.length && want.every((p, i) => p === worn[i].patch)) return;
      const got = (await Promise.all(want.map(async patch => ({ patch, picture: await piece(patch) })))).filter(it => it.picture);
      if (gone || mine !== turn) return;
      const fresh = got.length && (!worn[0] || worn[0].patch !== got[0].patch); worn = got;
      if (!worn.length) { uniform.value = blank; if (map) map.dispose(); map = null; return; }
      age = now || !fresh ? POP : 0; draw();
    }
    return {
      set,
      update(dt) { if (age >= POP || !map) return; age += dt; drawn += dt; if (drawn >= 0.03 || age >= POP) { drawn = 0; draw(); } },
      dispose() { gone = true; if (map) map.dispose(); map = null; uniform.value = blank; },
    };
  }
})(window.Hall);
