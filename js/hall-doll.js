// Hall.doll — the character: a small round doll in a cape that takes on the
// colours of the artworks it has stood before (2026-12-24). Needs
// hall-core.js; asks Hall.items for what it wears and holds.
//
// Hall.doll.create({ THREE }) -> doll
//   doll.root        THREE.Group; feet at its origin, face toward -z. The caller owns
//                    root.position and root.rotation.y; the doll only animates what is inside.
//   doll.setLook({ colors, head, face, neck })
//                    colors: ['#rrggbb', …] oldest first (0-7 of them; none = the bare cream cape);
//                    head/face/neck: item keys (hall-catalog.js) or null
//   doll.setMotion({ speed, seat })   every frame before update(). speed in m/s (0 = standing);
//                    seat: height of the bench it sits on, or 0. Sitting, it swings its feet.
//   doll.play(name)  a one-off gesture -> Promise, resolved when it is over (or was cut short):
//                    'greet'  a small friendly bow of the head, about 1 s
//                    'nod'    two or three slow nods, taking a picture in
//                    'tiptoe' up on its toes, leaning in to see better, held a moment
//                    'absorb' a happy little shiver as a new colour soaks in
//                    'flower' crouches and sets a flower down
//                    'give'   holds something out · 'take' receives it
//                    A gesture that cannot be done sitting is skipped while seated.
//   doll.hold(key)   a snack in its hand, or null · doll.eat(on)  bites or sips it, over and over
//   doll.lookAt(x, z)   turns the head (at most ~55°) toward a world point; doll.lookAt(null) back
//   doll.update(dt)
//   doll.height()    metres from the floor to the top of whatever is on its head (for the name tag)
//   doll.dispose()
// Hall.doll.portrait({ THREE, renderer, look, size }) -> Promise<Blob>
//                    a square JPEG of the doll's face and shoulders, for the profile picture
//
// THIS IS THE SKELETON'S STAND-IN: the shapes of the reference design, no
// gestures. The real, cuter doll replaces it.
"use strict";
(function (H) {
  const { RIG } = H, CREAM = 0xffefd7;

  H.doll = { create, portrait };

  function create({ THREE }) {
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), hand = new THREE.Group();
    root.add(H.blob(THREE, 1.18, 0.72), body); body.add(head, hand);
    head.position.y = RIG.head.y; hand.position.set(-0.27, 0.42, -0.2);
    const cloth = H.util.canvas(256, 256), map = new THREE.CanvasTexture(cloth); map.colorSpace = THREE.SRGBColorSpace;
    const cape = new THREE.Mesh(new THREE.LatheGeometry([[.03, .12], [.306, .12], [.34, .15], [.33, .21], [.21, .63], [.12, .72]].map(v => new THREE.Vector2(...v)), 48),
      new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
    body.add(cape);
    const s = H.sculpt(THREE), R = RIG.head, E = RIG.eye;
    s.ball(0, 0, 0, R.rx, R.ry, R.rz, CREAM, { seg: 28 });
    for (const k of [-1, 1]) { s.ball(k * E.x, E.y, E.z, .028, .042, .024, 0x423226); s.ball(k * .22, -.085, -.305, .046, .024, .022, 0xffac92); }
    head.add(s.mesh());
    const a = H.sculpt(THREE); for (const k of [-1, 1]) a.ball(k * .27, .46, 0, .084, .165, .095, CREAM, { rz: k * .45 }); body.add(a.mesh());
    const feet = [-1, 1].map(k => { const f = H.sculpt(THREE); f.ball(0, 0, 0, .104, .105, .138, 0xffdfc0); const m = f.mesh(); m.position.set(k * .135, .109, 0); body.add(m); return m; });
    const worn = {}, motion = { speed: 0, seat: 0 };
    let held = null, t = Math.random() * 9, step = 0;

    const doll = {
      root, setLook, hold, lookAt() {}, eat() {}, dispose: () => H.dispose(root),
      setMotion(m) { Object.assign(motion, m); }, play: () => Promise.resolve(), height: () => 1.55,
      update(dt) {
        t += dt; const v = motion.speed; if (v > .05) step += v * dt * 11;
        body.position.y = motion.seat ? motion.seat - RIG.body.bottom : v > .05 ? Math.abs(Math.sin(step)) * .034 : Math.sin(t * 2) * .009;
        feet.forEach((f, i) => { f.position.z = motion.seat ? -.26 + Math.sin(t * 3 + i * 1.8) * .05 : v > .05 ? Math.sin(step + i * Math.PI) * .106 : 0; });
      },
    };
    function wear(slot, key, parent, y) {
      if (worn[slot] && worn[slot].key === key) return;
      if (worn[slot]) { H.dispose(worn[slot].model); worn[slot] = null; }
      const model = key && H.items ? H.items.build(THREE, key) : null;
      if (model) { model.position.y = y; parent.add(model); worn[slot] = { key, model }; }
    }
    function setLook({ colors = [], head: h = null, face = null, neck = null }) {
      const g = cloth.getContext('2d'), rand = H.util.rng(7);
      g.fillStyle = '#fff8e7'; g.fillRect(0, 0, 256, 256);
      colors.forEach((c, j) => { g.fillStyle = c; for (let k = 0; k < 256; k++) { const q = k * Math.PI / 128; g.fillRect(k, 61 + j * 77 / colors.length + Math.sin(q * 3 + j) * 10 + Math.cos(q + j) * 8 + rand() * 8, 1, 200); } });
      map.needsUpdate = true;
      wear('head', h, head, 0); wear('face', face, head, 0); wear('neck', neck, body, RIG.neck.y);
    }
    function hold(key) { if (held) { H.dispose(held); held = null; } if (key && H.items) { held = H.items.build(THREE, key); if (held) hand.add(held); } }
    setLook({});
    return doll;
  }

  async function portrait({ THREE, renderer, look, size = 512 }) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 20); scene.background = new THREE.Color(H.LIGHT.background); H.addLight(THREE, scene);
    const d = create({ THREE }); d.setLook(look); d.root.rotation.y = Math.PI; scene.add(d.root);
    cam.position.set(0, 1.0, 3); cam.lookAt(0, .92, 0);
    const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace }); renderer.setRenderTarget(target); renderer.render(scene, cam);
    const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(target, 0, 0, size, size, px); renderer.setRenderTarget(null);
    const c = H.util.canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(im, 0, 0); target.dispose(); d.dispose();
    return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
  }
})(window.Hall);
