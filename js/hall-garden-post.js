// Hall.gardenPost — the letter box beside the door to my atelier, in the first
// zone of the garden (2026-12-26): whoever stops at it may go and see the
// ateliers that are open to everybody. The list itself is the village's
// (js/hall-atelier-village.js, opened by js/hall-atelier.js); without a village
// there is no letter box. Needs i18n, hall-core.js. Used by hall-world.js,
// hall-atelier-room.js, hall-garden-land.js and hall.js.
//
// Hall.gardenPost.plan(settings) -> { x, z, r, stand: { x, z, yaw } } or null
// Hall.gardenPost.build(THREE, lit, x, z)     into the mesh of the big tree beside it, so that it costs no draw call
// Hall.gardenPost.create({ world, actors, row, hide, sure, walk, anyOpen, held, ready, on, open }) -> post
//      held()    a plant is in my hands · ready()   nothing else goes on (the first steps are not being taught)
//      on        there is a village · open() -> bool   shows it
//   post.tap(hit) -> bool        walks up to it; when I stand there already, opens the village
//   post.offer(rest) -> bool     its button in the row; rest: my doll stands still with its hands free and there is room for one
"use strict";
(function (H) {
  // Between the tree and the path: away from the plants, the cats and where one stands before the door.
  const AT = Object.freeze({ x: -2.55, z: 6.98, r: 0.2 }), NEAR = 1.1, TALL = 1.36;
  H.gardenPost = { plan, build, create, TALL };

  function plan(settings) {
    const D = H.atelierData; if (!H.atelierVillage || !D || !D.hasVillage || !D.hasVillage(settings)) return null;
    const x = AT.x + 0.74, z = AT.z + 0.32; return { ...AT, stand: { x, z, yaw: H.util.heading(x, z, AT.x, AT.z) } };       // at its side: from behind, my doll would hide it
  }

  // Honey-coloured wood under a little roof, and in front three letters that did not fit in.
  function build(THREE, lit, x, z) {
    const WOOD = 0xe0a55e, PALE = 0xf6dcae, DARK = 0xb97a3c, ROOF = 0xef9a78, Q = Math.PI / 2;
    const slab = (points, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(k => new THREE.Vector2(...k))), { depth: thick, bevelEnabled: false });
    lit.cyl(x, 0.36, z, 0.05, 0.065, 0.74, DARK, { seg: 10 });
    for (const [a, b, k] of [[-0.13, 0.05, 1], [0.12, 0.09, 0.85], [0.03, -0.14, 0.9]]) lit.ball(x + a, 0.03, z + b, 0.085 * k, 0.06 * k, 0.075 * k, 0xc9bfb4, { seg: 8 });
    for (const k of [-1, 1]) lit.box(x + k * 0.1, 0.66, z, 0.2, 0.035, 0.05, DARK, { rz: k * 0.75 });
    // The house: its front has a gable and an opening.
    const w = 0.24, low = 0.73, high = 1.08, top = 1.27;
    lit.add(slab([[-w, low], [w, low], [w, high], [0, top], [-w, high]], 0.36), WOOD, x, 0, z - 0.18);
    lit.add(slab([[-w + 0.035, low + 0.035], [w - 0.035, low + 0.035], [w - 0.035, high - 0.01], [0, top - 0.05], [-w + 0.035, high - 0.01]], 0.012), PALE, x, 0, z + 0.18);
    lit.box(x, 1.045, z + 0.195, 0.3, 0.05, 0.012, 0x7c5136);
    const lean = Math.atan2(top - high, w); for (const k of [-1, 1]) lit.box(x + k * 0.147, 1.192, z + 0.015, 0.375, 0.05, 0.5, ROOF, { rz: -k * lean });
    lit.cyl(x, 1.31, z + 0.015, 0.035, 0.035, 0.51, 0xd97f60, { rx: Q, seg: 10 });
    // The letters, in a tray of their own.
    lit.box(x, low + 0.015, z + 0.25, 0.46, 0.03, 0.13, DARK); lit.box(x, low + 0.05, z + 0.31, 0.46, 0.09, 0.022, WOOD);
    for (const [u, y, d, turn, paper, fold, seal] of [[-0.115, 0.895, 0.225, 0.2, 0xffc3c8, 0xf0a0a8, 0xfffaf0], [0.12, 0.89, 0.237, -0.22, 0xbfe3f0, 0x97c9dc, 0xffcf5a], [0.005, 0.92, 0.262, 0.04, 0xfffaf0, 0xf0dcbb, 0xe8705c]]) {
      const c = Math.cos(turn), s = Math.sin(turn), put = (geo, color, a, b, e) => lit.add(geo, color, x + u + a * c - b * s, y + a * s + b * c, z + d + e, { rz: turn });
      put(slab([[-0.115, -0.08], [0.115, -0.08], [0.115, 0.08], [-0.115, 0.08]], 0.012), paper, 0, 0, 0); put(slab([[-0.115, 0.08], [0, -0.02], [0.115, 0.08]], 0.005), fold, 0, 0, 0.012);
      put(slab([[0, -0.034], [0.036, 0.004], [0.034, 0.024], [0.017, 0.031], [0, 0.017], [-0.017, 0.031], [-0.034, 0.024], [-0.036, 0.004]], 0.006), seal, 0, -0.012, 0.016);
    }
    // Its little flag is up: there is something in it.
    lit.cyl(x + 0.262, 1.0, z - 0.04, 0.012, 0.012, 0.34, DARK, { seg: 8 }); lit.box(x + 0.262, 1.125, z + 0.025, 0.018, 0.1, 0.13, 0xe8705c); lit.ball(x + 0.262, 1.18, z - 0.04, 0.02, 0.02, 0.02, 0xffcf5a, { seg: 8 });
  }

  function create(h) {
    const { world, actors } = h, button = H.ui.button({ cls: 'h-btn', icon: 'home', text: tr('villageTitle') }, h.sure(open)); button.type = 'button'; button.id = 'hallPost'; button.dataset.slot = 'visit'; button.hidden = true; if (h.row) h.row.prepend(button);
    const away = k => Math.hypot(k.x - actors.me.x, k.z - actors.me.z), here = () => (h.on && world.post) || null;
    // Where to stop at it: in front of it instead when somebody stands at its side already.
    function place(k) { const s = k.stand; return [...actors.peers.values()].some(o => Math.hypot(o.x - s.x, o.z - s.z) < 0.62) ? { x: k.x, z: k.z + 0.78, yaw: 0 } : { ...s }; }
    let up = false;
    function open() { if (here() && !h.held() && !h.anyOpen()) h.open(); }
    function tap(hit) {
      if (hit.kind !== 'post') return false; const k = here(), m = actors.me; if (!k) return true;
      if (!m.walking && !m.seat && away(k) < NEAR && h.ready()) open(); else { h.walk(place(k)); world.turnTo(0); } return true;
    }
    // (While it is up a little further counts, too: it would flicker.)
    function offer(rest) { const k = here(); up = !!k && rest && !actors.me.seat && !h.held() && away(k) < NEAR + (up ? 0.12 : 0); h.hide(button, !up); return up; }
    return { tap, offer, button };
  }
})(window.Hall);
