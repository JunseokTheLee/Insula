// Hall.cat — the hall's cat (2026-12-24): curled up quietly in its corner, now
// and then it gets up, strolls round the room and curls up again. Needs
// hall-core.js.
//
// Hall.cat.create({ THREE, seed, home, walk, route }) -> cat
//   home   { x, z, yaw } its corner (world.catHome)
//   walk   [{ x, z }, …] free floor points for its strolls (world.catWalk)
//   route  (ax, az, bx, bz) => [{ x, z }, …] the way round furniture (world.route)
//   cat.root         THREE.Group, in world space (the cat moves it itself), face toward -z
//   cat.update(dt, now)   now = Date.now(). WHERE THE CAT IS DEPENDS ONLY ON `seed` AND `now`,
//                    so everybody in the room sees the same cat in the same place without a
//                    single network message.
//   cat.state        'sleep' | 'stretch' | 'walk' | 'sit'
//   cat.dispose()
//
// THIS IS THE SKELETON'S STAND-IN: a sleeping lump.
"use strict";
(function (H) {
  H.cat = { create };

  function create({ THREE, home }) {
    const root = new THREE.Group(), s = H.sculpt(THREE);
    s.ball(0, .13, 0, .27, .14, .22, 0xe8a765); s.ball(.17, .15, -.1, .11, .1, .1, 0xe8a765);
    root.add(H.blob(THREE, .9, .7), s.mesh()); root.position.set(home.x, 0, home.z); root.rotation.y = home.yaw;
    return { root, state: 'sleep', update() {}, dispose: () => H.dispose(root) };
  }
})(window.Hall);
