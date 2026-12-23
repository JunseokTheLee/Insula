// Hall.items — a 3D model for every key in hall-catalog.js (2026-12-24).
// Needs hall-core.js and hall-catalog.js.
//
// Hall.items.build(THREE, key) -> THREE.Object3D, or null for an unknown key
//   Each model is built round the point it is attached to (Hall.RIG), y up,
//   the doll's face toward -z:
//     slot 'head', 'face'  origin = the CENTRE of the head ellipsoid
//                          (radii RIG.head.rx/ry/rz), so a hat sits at about y = +ry
//                          and glasses at z = about -rz, at the height of RIG.eye.y
//     slot 'neck'          origin = the centre of the neck ring (radius RIG.neck.r)
//     slot 'snack'         origin = the grip; the snack stands up along +y, 0.16-0.24 m
//                          tall so that it can be made out from the camera
//   Models come out of Hall.sculpt: one mesh, one draw call. A second mesh
//   only where something has to shine or be see-through (lenses, glass).
//
// THIS IS THE SKELETON'S STAND-IN: one blob per slot, coloured by key.
"use strict";
(function (H) {
  H.items = { build };

  function build(THREE, key) {
    const item = window.hallItem(key); if (!item) return null;
    const s = H.sculpt(THREE), R = H.RIG.head, hue = (item.index * 47) % 360, c = new THREE.Color(`hsl(${hue}, 60%, 62%)`);
    if (item.slot === 'head') s.ball(0, R.ry * .82, 0, R.rx * .8, .13, R.rz * .8, c);
    else if (item.slot === 'face') for (const k of [-1, 1]) s.ring(k * H.RIG.eye.x, H.RIG.eye.y, -R.rz - .01, .075, .012, c, { rx: Math.PI / 2 });
    else if (item.slot === 'neck') for (const k of [-1, 1]) s.ball(k * .07, 0, -H.RIG.neck.r - .02, .07, .05, .03, c, { rz: k * .3 });
    else s.capsule(0, .06, 0, .045, .08, c);
    return s.mesh();
  }
})(window.Hall);
