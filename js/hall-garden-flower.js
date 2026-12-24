// Hall.gardenFlower — a flower somebody has grown in the garden, worn on the
// doll's head (2026-12-24). Needs hall-core.js and hall-garden-plan.js; the
// flower itself is modelled by Hall.plantKinds (hall-plants-flowers.js,
// hall-plants-bushes.js). The garden as a whole is described in
// js/hall-garden-plan.js.
//
//   Hall.gardenFlower.clean(text)   'kind.rrggbb.rrggbb', small letters: the same text, or null when it is anything
//                                   else or no flower of the garden (trees are not worn). What other browsers and
//                                   the database say goes through here first
//   Hall.gardenFlower.of(plant)     that text for a plant: its kind and the first two colours poured over it, those of
//                                   its main flower (garden_wear in 0063_garden.sql says the same); or null
//   Hall.gardenFlower.build(THREE, text)
//                                   THREE.Object3D for the group round the head's centre, where hats go (one mesh, one
//                                   draw call), or null. The flower sits aslant beside the crown, on the doll's right,
//                                   clear of eyes and cheeks; hall-doll.js moves it when a hat is in its way.
//                                   Everybody with the same text shares one geometry (userData.shared:
//                                   Hall.dispose leaves it alone), so build again rather than clone()
"use strict";
(function (H) {
  const { rng, hash, clamp } = H.util;
  const FORM = /^([a-z]{3,16})\.([0-9a-f]{6})\.([0-9a-f]{6})$/, WORN = { small: 1, large: 1, bush: 1 };
  const MOST = 48;                         // geometries kept
  const AT = [0.52, 0.79, -0.33], OUT = 0.036;      // where: seen from the head's centre (the first place in hall-doll.js, blossom); m off the skin
  const SIZE = 1.46;                       // of the flower the kinds make, 0.16 across
  const PLAIN = '#ffc4d6', HEART = '#ffd766';

  H.gardenFlower = { clean, of, build };

  function clean(text) {
    const m = typeof text === 'string' ? FORM.exec(text) : null, kinds = H.gardenPlan.KINDS;
    return m && Object.prototype.hasOwnProperty.call(kinds, m[1]) && WORN[kinds[m[1]].size] ? text : null;
  }

  function of(plant) {
    const c = (plant && Array.isArray(plant.colors) ? plant.colors : []).filter(q => /^#[0-9a-f]{6}$/i.test(q)).map(q => q.slice(1).toLowerCase());
    return plant ? clean(`${plant.kind}.${c[0] || PLAIN.slice(1)}.${c[1] || c[0] || HEART.slice(1)}`) : null;
  }

  // Six round petals and a heart: when a kind has no flower of its own to give.
  function plain(s, colors) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; s.ball(Math.cos(a) * 0.047, Math.sin(a) * 0.047, 0, 0.033, 0.027, 0.013, colors[0], { rz: a, seg: 10 }); }
    s.ball(0, 0, 0.010, 0.025, 0.025, 0.017, HEART, { seg: 12 });
  }
  function flowerOf(THREE, kind, colors, text) {
    const make = H.plantKinds && H.plantKinds[kind] && H.plantKinds[kind].head;
    if (make) {
      const s = H.sculpt(THREE);
      try { make({ THREE, s, k: 1, stage: 1, max: 1, colors, r: rng(hash(text)), fine: true }); if (!s.empty) return s; } catch (e) { console.warn('gardenFlower: no head for', kind, e); }
    }
    const s = H.sculpt(THREE); plain(s, colors); return s;
  }
  // Two small leaves behind it, a little hollow, their tips up and out.
  function leaves(THREE, s) {
    for (const [turn, long, color, tip] of [[2.50, 0.135, 0x86b94a, 0xb4d873], [-0.62, 0.120, 0x74a843, 0xa3cc64]]) {
      const N = 7, pos = [], index = [], g = new THREE.BufferGeometry();
      for (let i = 0; i <= N; i++) {
        const u = i / N, w = 0.036 * Math.sin(Math.PI * Math.pow(u, 0.8)) ** 0.8, z = 0.034 * Math.sin(u * 2.2) - 0.014;
        pos.push(u * long, w, z + 0.010, u * long, 0, z, u * long, -w, z + 0.010);
        if (i < N) for (const k of [0, 1]) { const a = i * 3 + k; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
      const a = new THREE.Color(color), b = new THREE.Color(tip), c = new THREE.Color();
      s.add(g, null, 0, 0, -0.012, { rz: turn, paint: x => c.copy(a).lerp(b, clamp(x / long, 0, 1)) });
    }
  }

  const made = new Map();
  function geometry(THREE, text) {
    let g = made.get(text);
    if (g) { made.delete(text); made.set(text, g); return g; }
    const [, kind, one, two] = FORM.exec(text), s = flowerOf(THREE, kind, [`#${one}`, `#${two}`], text); leaves(THREE, s); g = s.geometry(); g.userData.shared = true; made.set(text, g);
    // Freed on the graphics card only: whoever still wears it uploads it again with the next frame.
    if (made.size > MOST) { const [old, last] = made.entries().next().value; made.delete(old); last.dispose(); }
    return g;
  }
  function build(THREE, text) {
    if (!clean(text)) return null;
    const R = H.RIG.head, p = new THREE.Vector3(...AT); p.multiplyScalar(1 / Math.hypot(p.x / R.rx, p.y / R.ry, p.z / R.rz));
    const n = new THREE.Vector3(p.x / R.rx ** 2, p.y / R.ry ** 2, p.z / R.rz ** 2).normalize(), root = new THREE.Group(), mesh = new THREE.Mesh(geometry(THREE, text), H.matt(THREE, true));
    mesh.position.copy(p).addScaledVector(n, OUT);
    // It looks away from the head, and a little more to where the doll looks: seen from the front it is a flower, not its edge.
    n.z -= 0.38; n.normalize(); const up = new THREE.Vector3(0, 1, 0), side = up.clone().cross(n).normalize(); up.copy(n).cross(side);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, n)); mesh.scale.setScalar(SIZE); root.add(mesh); return root;
  }
})(window.Hall);
