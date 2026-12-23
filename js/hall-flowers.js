// Hall.flowers — the flowers visitors have left under the artworks of the room
// that stands (2026-12-24). Needs hall-core.js.
//
// Hall.flowers.create({ THREE }) -> flowers
//   flowers.root                 THREE.Group in world space; add it to the scene once
//   flowers.clear()              when the room changes
//   flowers.set(id, count, spot) `count` flowers stand under artwork `id`. spot(i) =>
//                                { x, z, yaw, s }, the place of the i-th (world.flowerSpot)
//   flowers.plant(id, spot)      one more, growing out of the floor in front of everybody
//   flowers.count(id)
//   flowers.update(dt, now)      they sway a little
// However many flowers there are, they are drawn in a handful of calls
// (instancing), and one artwork shows at most 40; the numbers are told in the
// large view.
//
// THIS IS THE SKELETON'S STAND-IN: the reference design's daisy, one mesh each.
"use strict";
(function (H) {
  H.flowers = { create };

  function create({ THREE }) {
    const root = new THREE.Group(), standing = new Map(); let geo = null;
    function daisy() {
      if (!geo) {
        const s = H.sculpt(THREE); s.box(0, .19, 0, .022, .38, .024, 0x568449); s.ball(.062, .13, 0, .09, .035, .034, 0x87a144, { rz: .55 });
        for (let j = 0; j < 7; j++) { const t = j * Math.PI * 2 / 7; s.ball(.08 * Math.sin(t), .38 + .08 * Math.cos(t), 0, .046, .082, .028, 0xfff6df, { rz: -t, seg: 10 }); }
        s.ball(0, .38, .041, .057, .057, .03, 0xffb416, { seg: 12 }); geo = s.geometry(); geo.userData = { shared: true };
      }
      return new THREE.Mesh(geo, H.matt(THREE));
    }
    function put(id, spot) {
      const list = standing.get(id) || []; standing.set(id, list); if (list.length >= 40) return null;
      const p = spot(list.length), m = daisy(); m.position.set(p.x, 0, p.z); m.rotation.y = p.yaw; m.scale.setScalar(p.s); root.add(m); list.push(m); return m;
    }
    return {
      root, count: id => (standing.get(id) || []).length, update() {},
      clear() { for (const l of standing.values()) for (const m of l) root.remove(m); standing.clear(); },
      set(id, count, spot) { for (const m of standing.get(id) || []) root.remove(m); standing.delete(id); for (let i = 0; i < count; i++) put(id, spot); },
      plant(id, spot) { put(id, spot); },
    };
  }
})(window.Hall);
