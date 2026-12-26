// Hall.atelierSign — the little signpost beside the present box in an artist's
// room (2026-12-26): a tap on it leads to that artist's atelier. It took the
// place of the small door that used to be in the wall there. Needs hall-core.js,
// i18n; used by js/hall-world.js, which knows where it stands (besideBox).
//
//   Hall.atelierSign.R, .TALL               metres: what bodies keep clear of, and how high it is
//   Hall.atelierSign.build({ THREE, own, at }) -> THREE.Group      at: { x, z, yaw }, yaw = the way its board looks;
//                                           own(x) frees geometry, material and texture together with the room
//
// The place is kept free in every artist's room, whether there is a sign or not:
// where the others and the cats walk has to be the same for everybody. The sign
// itself is only there for somebody who may go in (room.den, js/hall-atelier.js).
// Two draw calls: the wood, and one picture with the words and the soft shadow.
"use strict";
(function (H) {
  const R = 0.15, TALL = 1.28;
  const BOARD = { w: 0.84, h: 0.29, d: 0.04, y: 0.83, z: 0.045 };
  const PX = { w: 1024, words: 354, h: 610 };        // the picture: the words above, the shadow in a corner below
  const BARK = 0xb57845, WOOD = 0xe0a45c, CREAM = 0xfff6e2, CORAL = 0xef9a78, LIGHT = 0xffd66e;
  H.atelierSign = { build, R, TALL };

  const round = (THREE, w, h, r) => {
    const s = new THREE.Shape(), a = w / 2, b = h / 2, Q = Math.PI / 2;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Q, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Q, false);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Q, 2 * Q, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, 2 * Q, 3 * Q, false); return s;
  };
  function wood(THREE) {
    const s = H.sculpt(THREE), B = BOARD, top = B.y + B.h / 2;
    s.cyl(0, 0.02, 0, 0.19, 0.2, 0.04, WOOD, { seg: 28 }); s.cyl(0, 0.5, 0, 0.036, 0.044, 0.94, BARK, { seg: 12 });
    const back = new THREE.ExtrudeGeometry(round(THREE, B.w - 0.02, B.h - 0.02, 0.09), { depth: B.d - 0.02, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 });
    s.add(back, WOOD, 0, B.y, B.z - B.d / 2);
    // A tiny house on top of the board, with a light in its door: where one gets to from here.
    s.box(0, top + 0.055, 0.03, 0.17, 0.12, 0.12, CREAM);
    const roof = new THREE.Shape(); roof.moveTo(-0.125, 0); roof.lineTo(0.125, 0); roof.lineTo(0, 0.11); roof.closePath();
    s.add(new THREE.ExtrudeGeometry(roof, { depth: 0.17, bevelEnabled: false }), CORAL, 0, top + 0.112, -0.055);
    s.box(0, top + 0.045, 0.092, 0.055, 0.085, 0.008, LIGHT);
    return s.mesh();
  }
  function paint(c, text) {
    const g = c.getContext('2d'), w = PX.w, h = PX.words; g.clearRect(0, 0, c.width, c.height);
    const panel = (x, r) => { g.beginPath(); g.moveTo(x + r, x); g.arcTo(w - x, x, w - x, h - x, r); g.arcTo(w - x, h - x, x, h - x, r); g.arcTo(x, h - x, x, x, r); g.arcTo(x, x, w - x, x, r); g.closePath(); };
    g.fillStyle = '#fffaf0'; panel(6, 100); g.fill(); g.strokeStyle = '#f0a893'; g.lineWidth = 7; g.setLineDash([22, 17]); panel(28, 80); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3f30';
    for (let px = 170; px > 60; px -= 4) { g.font = `400 ${px}px ${H.FONT}`; if (g.measureText(text).width <= w - 130) break; } g.fillText(text, w / 2, h / 2 + 6);
    const m = h + 128, k = g.createRadialGradient(128, m, 2, 128, m, 126); k.addColorStop(0, 'rgba(72,35,8,.55)'); k.addColorStop(1, 'rgba(72,35,8,0)'); g.fillStyle = k; g.fillRect(0, h, 256, 256);
  }
  function build({ THREE, own, at }) {
    const root = new THREE.Group(), body = wood(THREE), c = H.util.canvas(PX.w, PX.h), map = own(new THREE.CanvasTexture(c)), B = BOARD, text = tr('atelierSign'), pos = [], uv = []; let gone = false;
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.addEventListener('dispose', () => { gone = true; });
    const quad = (points, x, y, w, h) => { pos.push(...points.flat()); const a = x / PX.w, b = (x + w) / PX.w, t = 1 - y / PX.h, l = 1 - (y + h) / PX.h; uv.push(a, l, b, l, b, t, a, t); };
    const q = 0.4, a = B.w / 2 - 0.025, b = B.h / 2 - 0.025, z = B.z + B.d / 2 + 0.003;
    quad([[-q, 0.011, q], [q, 0.011, q], [q, 0.011, -q], [-q, 0.011, -q]], 0, PX.words, 256, 256); quad([[-a, B.y - b, z], [a, B.y - b, z], [a, B.y + b, z], [-a, B.y + b, z]], 0, 0, PX.w, PX.words);
    const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const words = new THREE.Mesh(geo, own(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))); words.renderOrder = 1;
    // Drawn now with the letters that are there, and again when the round ones have come.
    const draw = () => { if (gone) return; paint(c, text); map.needsUpdate = true; }; draw(); H.fontReady(text).then(draw, () => {});
    own(body.geometry); root.add(body, words); root.position.set(at.x, 0, at.z); root.rotation.y = at.yaw + Math.PI; return root;
  }
})(window.Hall = window.Hall || {});
