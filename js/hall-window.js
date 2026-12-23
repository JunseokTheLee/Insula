// Hall.window — the arched windows in the hall's walls and the sea of Jeju
// outside them, always moving a little (2026-12-24). Needs hall-core.js.
//
// Hall.window.SIZE   { w: 1.3, h: 2.99, sill: 0.66, depth: 0.36 } metres: the opening's width, its
//                    height up to the top of the arch, how high its bottom edge is above the
//                    floor, and how thick the wall is there
// Hall.window.hole(THREE, x = 0) -> THREE.Path
//                    the opening, centred on x, in the wall's own plane with y = 0 the floor:
//                    push it into the holes of the Shape the wall is made of
// await Hall.window.create({ THREE, reduced }) -> windows     loads the picture once
//   windows.build()  -> THREE.Group, one window: the inside of the opening, a wooden sill and
//                    the view. Its origin is on the floor below its middle, in the plane of the
//                    wall's inner face; the room is at +z, the outside at -z.
//   windows.update(dt)   moves the sea, the clouds and the glints in every window at once
//   windows.dispose()
//
// THIS IS THE SKELETON'S STAND-IN: an arch with a plain blue view. The real
// window (weavo_sub8) replaces it.
"use strict";
(function (H) {
  const SIZE = Object.freeze({ w: 1.3, h: 2.99, sill: 0.66, depth: 0.36 });
  H.window = { SIZE, hole, create };

  function arch(target, x) {
    const r = SIZE.w / 2, top = SIZE.sill + SIZE.h - r;
    target.moveTo(x - r, SIZE.sill); target.lineTo(x + r, SIZE.sill); target.lineTo(x + r, top);
    target.absarc(x, top, r, 0, Math.PI, false); target.closePath();
    return target;
  }
  function hole(THREE, x = 0) { return arch(new THREE.Path(), x); }

  async function create({ THREE }) {
    const made = [], view = new THREE.MeshBasicMaterial({ color: 0x7fc6e2 });
    return {
      build() {
        const g = new THREE.Group(), pane = new THREE.Mesh(new THREE.ShapeGeometry(arch(new THREE.Shape(), 0), 24), view);
        pane.position.z = -SIZE.depth; g.add(pane);
        const s = H.sculpt(THREE); s.box(0, SIZE.sill - 0.04, 0.06, SIZE.w + 0.12, 0.08, 0.5, 0xe3ae76); g.add(s.mesh());
        made.push(g); return g;
      },
      update() {},
      dispose() { for (const g of made.splice(0)) H.dispose(g); view.dispose(); },
    };
  }
})(window.Hall);
