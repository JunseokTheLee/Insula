// Hall.shopStalls — how the two shops by the sea look (2026-12-31): small wooden houses like toys, a striped awning, a counter
// with six real things on it, a hanging sign, a brass bell. The agreement is js/hall-shops-plan.js ("E", section 2). It says no
// words but the sign's. Needs hall-core.js, hall-shops-plan.js, hall-workshop-tent.js (its kit); for the display hall-catalog.js,
// hall-items.js, hall-atelier-catalog.js, hall-atelier-things.js and its models. A thing that cannot be made is left out, no more.
//
// Hall.shopStalls.build({ THREE, kind, day, settings, reduced }) -> stall       kind 'goods' | 'furniture' · day: P.today() if left out. In metres of its own:
//                              the middle of its ground is 0, its front looks to -z (as the workshop's tent; whoever puts it up turns it by turn + PI)
//   stall.root                 3 draw calls: the house 1, the display 1, the words on the sign and the shadow on the ground 1
//   stall.update(dt, now, { night, open, away })      night 0…1: Hall.sky.at().lamps · open: its screen is open, a little more light on the display ·
//                              away 0…1 (or a bool): somebody is hidden behind it: all of the house but its foot melts away, soft and in the same draw calls
//   stall.ring()               the bell swings once and comes to rest (its sound is somebody else's). With reduced motion nothing sways and nothing swings
//   stall.lamps                [{ id, x, y, z, r, halo, color, flick }] for js/hall-sky-lamps.js, in its own metres
//   stall.shown                the six keys · stall.triangles · stall.dispose()
// Hall.shopStalls.FROM         { goods: [key], furniture: [key] }: what stands well on a counter, P.display chooses from it
//
// THE DISPLAY   What a doll wears has 1,000 to 4,000 triangles, much too many for something the size of a hand: slim() lays a grid over the model and keeps one
//   point for each of its cells. Furniture has models of its own for far away (Hall.atelierThings.build … far). No special things (tier 3), none of Christmas,
//   none from the workshop, nothing that has no price or is of glass.
"use strict";
(function (H) {
  const P = H.shopsPlan, { TAU, clamp, smooth } = H.util, { sin, cos, abs, min, max, PI, floor, round, sqrt } = Math, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!P || !H.workshopTent || !H.workshopTent.kit) return;       // (an older file while a new version arrives: whoever builds looks whether there is a Hall.shopStalls)
  const CREAM = 0xfffaf0, WOOD = 0xe3b57e, PALE = 0xeec793, DARK = 0xc48d57, COCOA = 0x8b5a3b, BRASS = 0xffc94f;
  const LOOK = {
    goods: { stripe: 0xffa793, deep: 0xf58f78, wall: [0xffe9df, 0xfff3ea], front: [0xfff6ea, 0xffeee0], trim: 0xffc4bd, ink: '#8a4a3c', line: '#f5a08c', lamp: 0xfff0c4 },
    furniture: { stripe: 0x93d9b9, deep: 0x5fbf98, wall: [0xe9bf88, 0xf0cc9a], front: [0xdba56a, 0xe3b57e], trim: 0xaee3ca, ink: '#5a4632', line: '#7ccaa8', lamp: 0xffeeb4 },
  };

  // ==================== what may stand there ====================
  const FROM = Object.freeze({
    goods: Object.freeze([
      'fedora_brown', 'fedora_cream', 'bowler', 'beret_coral', 'beret_navy', 'brim_white', 'straw_hat', 'cap_blue', 'cap_kinder', 'chef_hat', 'sailor_hat', 'party_hat',
      'milk_banana', 'milk_strawberry', 'cocoa', 'chips', 'pretzel', 'tangerine', 'macaron', 'lollipop', 'candy', 'chocolate', 'omegi_tteok', 'dangyuja_tea', 'cat_fish', 'cat_tuna', 'cat_milk', 'cat_salmon', 'cat_okdom']),
    furniture: Object.freeze([
      'stool_mushroom', 'cushion_pile', 'chair_wood', 'armchair_butter', 'rocking_chair', 'sofa_cream', 'sofa_shell', 'sofa_cloud', 'table_side', 'table_tea', 'bed_cozy', 'drawers', 'jeju_gwe', 'books', 'yarn_basket', 'easel_painting', 'paint_pots',
      'statue', 'lamp_desk', 'lamp_moon', 'lamp_paper', 'candles', 'plant_cactus', 'plant_tulips', 'plant_tray', 'radio', 'rocking_horse', 'blocks', 'bear', 'cat_house', 'cat_tower', 'hareubang_mini', 'teu_model', 'mailbox', 'stone_cat', 'cat_hut', 'bench_painted']),
  });
  const MOST = { goods: 600, furniture: 660 };           // triangles for each of the six

  // All triangles of a model, in its own space: { pos, nor, col, tri }.
  function flat(THREE, model) {
    const out = { pos: [], nor: [], col: [], tri: [] }, v = new THREE.Vector3(), nm = new THREE.Matrix3(); model.updateMatrixWorld(true);
    model.traverse(m => {
      if (!m.isMesh || (m.material.transparent && m.material.opacity < 0.9)) return; const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, base = out.pos.length / 3; nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); out.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); out.nor.push(v.x, v.y, v.z); if (c) out.col.push(c.getX(i), c.getY(i), c.getZ(i)); else out.col.push(1, 1, 1); }
      if (g.index) for (const i of g.index.array) out.tri.push(base + i); else for (let i = 0; i < p.count; i++) out.tri.push(base + i);
    });
    return out;
  }
  // The same with no more than `most` triangles. Each part of it by itself (a ribbon stays on its hat), one place for each cell, so that
  // nothing gapes; within that a corner of its own for each colour and for each way a surface looks, so that patterns and edges stay crisp.
  function slim(s, most) {
    if (s.tri.length / 3 <= most) return s; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], n = s.pos.length / 3; for (let i = 0; i < s.pos.length; i++) { lo[i % 3] = min(lo[i % 3], s.pos[i]); hi[i % 3] = max(hi[i % 3], s.pos[i]); }
    // Which corners hang together: those of one triangle, and those in the same place.
    const boss = Int32Array.from({ length: n }, (_, i) => i), top = i => { while (boss[i] !== i) i = boss[i] = boss[boss[i]]; return i; }, spot = new Map(); for (let i = 0; i < n; i++) { const key = `${round(s.pos[i * 3] * 5e3)},${round(s.pos[i * 3 + 1] * 5e3)},${round(s.pos[i * 3 + 2] * 5e3)}`, j = spot.get(key); if (j === undefined) spot.set(key, i); else boss[top(i)] = top(j); }
    for (let i = 0; i < s.tri.length; i += 3) { boss[top(s.tri[i])] = top(s.tri[i + 1]); boss[top(s.tri[i + 2])] = top(s.tri[i + 1]); } for (let i = 0; i < n; i++) top(i);
    let cell = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 24;
    for (let go = 0; go < 12; go++) {
      const cells = new Map(), at = [], sum = [], kinds = [], of = new Int32Array(n), home = [], pos = [], nor = [], col = [], num = [];
      for (let i = 0; i < n; i++) {
        const a = i * 3, x = s.pos[a], y = s.pos[a + 1], z = s.pos[a + 2], key = top(i) * 262144 + floor((x - lo[0]) / cell + 0.5) * 4096 + floor((y - lo[1]) / cell + 0.5) * 64 + floor((z - lo[2]) / cell + 0.5); let c = cells.get(key);
        if (c === undefined) { c = at.length; cells.set(key, c); at.push([0, 0, 0]); sum.push(0); kinds.push([]); } const q = at[c]; q[0] += x; q[1] += y; q[2] += z; sum[c]++;
        let k = -1; for (const j of kinds[c]) { const b = j * 3; if (abs(col[b] - s.col[a]) + abs(col[b + 1] - s.col[a + 1]) + abs(col[b + 2] - s.col[a + 2]) > 0.12) continue; const l = sqrt(nor[b] ** 2 + nor[b + 1] ** 2 + nor[b + 2] ** 2) || 1; if ((nor[b] * s.nor[a] + nor[b + 1] * s.nor[a + 1] + nor[b + 2] * s.nor[a + 2]) / l > 0.35) { k = j; break; } }
        if (k < 0) { k = num.length; kinds[c].push(k); home.push(c); num.push(0); nor.push(0, 0, 0); col.push(s.col[a], s.col[a + 1], s.col[a + 2]); }
        num[k]++; nor[k * 3] += s.nor[a]; nor[k * 3 + 1] += s.nor[a + 1]; nor[k * 3 + 2] += s.nor[a + 2]; of[i] = k;
      }
      const tri = [], seen = new Set(), many = num.length;
      for (let i = 0; i < s.tri.length; i += 3) {
        const a = of[s.tri[i]], b = of[s.tri[i + 1]], c = of[s.tri[i + 2]], x = home[a], y = home[b], z = home[c]; if (x === y || y === z || x === z) continue;
        const m = min(x, y, z), id = m === x ? [x, y, z] : m === y ? [y, z, x] : [z, x, y], key = (id[0] * many + id[1]) * many + id[2]; if (seen.has(key)) continue; seen.add(key); 
        // A triangle that has tipped over looks the way its corners do again.
        const p = at[x], q = at[y], t = at[z], sx = sum[x], sy = sum[y], sz = sum[z], ux = q[0] / sy - p[0] / sx, uy = q[1] / sy - p[1] / sx, uz = q[2] / sy - p[2] / sx, vx = t[0] / sz - p[0] / sx, vy = t[1] / sz - p[1] / sx, vz = t[2] / sz - p[2] / sx, A = a * 3, B = b * 3, C = c * 3;
        if ((uy * vz - uz * vy) * (nor[A] + nor[B] + nor[C]) + (uz * vx - ux * vz) * (nor[A + 1] + nor[B + 1] + nor[C + 1]) + (ux * vy - uy * vx) * (nor[A + 2] + nor[B + 2] + nor[C + 2]) < 0) tri.push(a, c, b); else tri.push(a, b, c);
      }
      const n3 = tri.length / 3; if (n3 > most) { cell *= max(1.03, sqrt(n3 / most) * 0.98); continue; }
      for (let k = 0; k < many; k++) { const c = home[k], q = at[c], l = sqrt(nor[k * 3] ** 2 + nor[k * 3 + 1] ** 2 + nor[k * 3 + 2] ** 2) || 1; pos.push(q[0] / sum[c], q[1] / sum[c], q[2] / sum[c]); for (let j = 0; j < 3; j++) nor[k * 3 + j] /= l; }
      return { pos, nor, col, tri };
    }
    return null;            // (nothing in FROM is that heavy)
  }

  // ==================== the house ====================
  // The counter: its top, and how far it reaches to each side. Whoever has stepped up to it is as high as the counter and its things, and as wide as its
  // middle, and the camera looks from right behind: so three things stand on either side, one of them on a step, and the middle has only what one may miss.
  const HALF = 1.27, FRONT = -0.84, RIDGE = -0.02, BACK = 0.80, EDGE = 1.44, TOP = 1.79, REAR = 1.50, SIDE = 1.06, REST = 0.665, COUNTER = { z: -0.475, d: 0.44, top: 0.50 }, STEP = { x: 0.765, z: -0.085, d: 0.33, w: 0.52, top: 0.80 };
  const SPOTS = [[-STEP.x, STEP.top, STEP.z], [STEP.x, STEP.top, STEP.z], ...[-0.915, 0.915, -0.615, 0.615].map(x => [x, COUNTER.top, COUNTER.z - 0.02])];
  const SIGN = { w: 1.60, h: 0.285, y: 1.945, z: -0.115, d: 0.036 }, BELL = [0, 1.315, FRONT + 0.05], LAMPS = [[-1.02, 1.13, FRONT + 0.07], [1.02, 1.13, FRONT + 0.07]], N = 9;
  function roof(u, v) {
    const x = (u * 2 - 1) * HALF, front = v < 0.5, q = front ? v * 2 : (v - 0.5) * 2, z = front ? FRONT + (RIDGE - FRONT) * q : RIDGE + (BACK - RIDGE) * q, y = front ? EDGE + (TOP - EDGE) * q : TOP + (REAR - TOP) * q;
    return [x, y - 0.028 * sin(PI * q) - 0.018 * sin(PI * u) * (front ? 1 - q : q), z];
  }
  function cloth(k, kind) {
    const L = LOOK[kind], dye = i => (i % 2 ? CREAM : L.stripe), round1 = a => 0.40 + 0.60 * sqrt(max(0, 1 - (a * 2 - 1) ** 2)), point = a => 0.34 + 0.66 * (1 - abs(a * 2 - 1));
    k.surf(N * 2, 6, roof, u => dye(min(N - 1, floor(u * N))));
    // What hangs down: round tongues at the shop of small things, pennants at the other.
    const hang = kind === 'goods' ? round1 : point, fine = kind === 'goods' ? 6 : 2;
    for (const [v, drop, out] of [[0, 0.140, -0.014], [1, 0.095, 0.014]]) for (let i = 0; i < N; i++) k.surf(fine, 1, (a, w) => { const p = roof((i + a) / N, v); return [p[0], p[1] + 0.004 - w * drop * hang(a), p[2] + out * (1 + w)]; }, dye(i + 1), { flip: v === 1 });
    k.surf(9, 2, (u, w) => { const p = roof(u, 0.5); return [p[0], p[1] + 0.010 - abs(w - 0.5) * 0.020, p[2] + (w - 0.5) * 0.055]; }, CREAM);
  }
  const boards = (k, n, w, make) => { for (let i = 0; i < n; i++) make((i + 0.5) / n * w - w / 2, w / n, i); };
  function house(k, kind) {
    const L = LOOK[kind], goods = kind === 'goods', post = goods ? CREAM : WOOD, beam = goods ? L.trim : DARK;
    // Back and sides: upright boards, two shades in turn; a rail on top of the low sides.
    boards(k, 8, SIDE * 2, (x, w, i) => k.block(x, 0.74, REST, w, 1.48, 0.035, 0, L.wall[i % 2])); for (const y of [0.30, 1.06]) k.block(0, y, REST + 0.026, SIDE * 2, 0.07, 0.022, 0, beam);
    for (const s of [-1, 1]) {
      boards(k, 5, 1.24, (z, w, i) => k.block(s * SIDE, 0.41, z + 0.055, 0.035, 0.82, w, 0, L.wall[(i + 1) % 2])); k.block(s * SIDE, 0.835, 0.055, 0.075, 0.05, 1.27, 0.014, beam);
      k.bar([[s * (HALF - 0.12), 0, FRONT + 0.14], [s * (HALF - 0.12), EDGE + 0.03, FRONT + 0.14]], 0.030, post); k.bar([[s * SIDE, 0, REST], [s * SIDE, REAR + 0.01, REST]], 0.034, post);
      k.bar([[s * (HALF - 0.12), EDGE + 0.005, FRONT + 0.14], [s * (HALF - 0.12), TOP - 0.095, RIDGE], [s * (HALF - 0.12), REAR + 0.012, REST - 0.02]], 0.018, beam);
      k.ball(s * (HALF - 0.12), 0.045, FRONT + 0.14, 0.060, 0.05, 0.060, beam, { seg: 8 });
    }
    k.bar([[-HALF + 0.06, EDGE - 0.018, FRONT + 0.13], [HALF - 0.06, EDGE - 0.018, FRONT + 0.13]], 0.018, beam);
    k.block(0, 0.012, 0.03, SIDE * 2, 0.024, 1.24, 0, goods ? PALE : WOOD);
    // The counter: at the shop of small things painted boards with three hearts, at the other a chest of drawers with brass knobs.
    const face = COUNTER.z - COUNTER.d / 2 + 0.045; k.block(0, COUNTER.top - 0.026, COUNTER.z, SIDE * 2 + 0.10, 0.052, COUNTER.d, 0.018, goods ? PALE : 0xf0cc9a); k.block(0, 0.03, face, SIDE * 2, 0.06, 0.055, 0, beam);
    if (goods) {
      boards(k, 9, SIDE * 2 - 0.02, (x, w, i) => k.block(x, 0.25, face, w, 0.44, 0.035, 0, L.front[i % 2])); const heart = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return [sin(a) ** 3, (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16]; });
      for (const [x, s, c] of [[-0.70, 0.085, L.trim], [0, 0.105, L.stripe], [0.70, 0.085, L.trim]]) k.group(x, 0.255, face - 0.020, { ry: PI }, g => g.puff(heart.map(([a, b]) => [a * s, b * s]), 0.016, c, { rows: 2 }));
      // Along the edge of the board a cloth with scallops.
      for (let i = 0; i < 14; i++) k.surf(4, 1, (a, w) => [(-SIDE - 0.03 + (i + a) * (SIDE * 2 + 0.06) / 14), COUNTER.top - 0.045 - w * 0.062 * (0.3 + 0.7 * sin(PI * a)), COUNTER.z - COUNTER.d / 2 - 0.004], i % 2 ? CREAM : L.trim);
    } else {
      k.block(0, 0.25, face + 0.01, SIDE * 2 - 0.02, 0.44, 0.030, 0, L.front[0]);
      for (const y of [0.155, 0.345]) boards(k, 4, SIDE * 2 - 0.06, (x, w, i) => { k.block(x, y, face - 0.014, w - 0.022, 0.160, 0.030, 0.010, (i + (y > 0.2 ? 1 : 0)) % 2 ? L.trim : CREAM); k.ball(x, y, face - 0.038, 0.020, 0.020, 0.017, BRASS, { seg: 7 }); });
    }
    // A step on either side; in the middle a shelf with what a shop has standing about, and flowers on the counter.
    for (const q of [-1, 1]) {
      const x = q * STEP.x; k.block(x, STEP.top - 0.022, STEP.z, STEP.w, 0.044, STEP.d, 0.014, goods ? PALE : 0xf0cc9a); k.block(x, STEP.top / 2, STEP.z - 0.12, STEP.w - 0.05, STEP.top - 0.04, 0.03, 0, goods ? L.trim : L.stripe); k.block(q * (STEP.x - STEP.w / 2 + 0.04), STEP.top / 2, STEP.z, 0.03, STEP.top - 0.04, STEP.d - 0.06, 0, goods ? L.trim : L.stripe);
    }
    k.block(0, 0.86, REST - 0.12, SIDE * 2 - 0.04, 0.03, 0.19, 0, beam);
    (goods ? [0xffd873, 0xaee3ff, 0xffb1a6, 0xbfe6c8, 0xdccdf3] : [0x9fc8f2, 0xffe19a, 0xffb9a8, 0xbfe6c8, 0xffe19a]).forEach((c, i) => {
      const x = (i - 2) * 0.175, z = REST - 0.12, high = i % 2 * 0.024;
      if (goods) { k.lathe([[0.050, 0], [0.056, 0.05], [0.052, 0.105], [0.036, 0.12]], c, x, 0.875, z, { seg: 8 }); k.cyl(x, 1.003, z, 0.040, 0.044, 0.022, i % 2 ? L.deep : DARK, { seg: 8 }); }
      else { k.cyl(x, 0.930 + high / 2, z, 0.052, 0.052, 0.11 + high, c, { seg: 9 }); k.cyl(x, 0.990 + high, z, 0.056, 0.056, 0.014, CREAM, { seg: 9 }); }
    });
    k.lathe([[0, 0], [0.036, 0], [0.050, 0.040], [0.026, 0.085], [0.034, 0.100]], goods ? 0xbfe0f2 : CREAM, 0, COUNTER.top, COUNTER.z, { seg: 8 });
    for (const [x, z, h, c] of [[-0.036, 0, 0.175, 0xffd45c], [0.030, 0.014, 0.200, goods ? 0xff9b8c : 0xb79be6], [0.004, -0.028, 0.155, CREAM]]) { k.bar([[0, COUNTER.top + 0.07, COUNTER.z], [x, COUNTER.top + h, COUNTER.z + z]], 0.005, 0x7fb95c, { seg: 3 }); k.ball(x, COUNTER.top + h, COUNTER.z + z, 0.030, 0.024, 0.030, c, { seg: 6 }); }
  }
  // On both sides of the house, on its own ground.
  function about(k, kind) {
    const L = LOOK[kind], pot = (x, z, r, c, make) => k.group(x, 0, z, {}, g => { g.lathe([[0, 0], [r * 0.72, 0], [r, r * 1.5], [r * 1.12, r * 1.55], [r * 1.10, r * 1.85], [r * 0.9, r * 1.85], [0, r * 1.7]], c, 0, 0, 0, { seg: 11 }); make(g, r * 1.75); });
    if (kind === 'goods') {
      pot(1.175, -0.33, 0.105, CREAM, (g, y) => { for (const [x, z, a, c] of [[0, 0, 0.16, 0xff9b8c], [-0.065, 0.045, 0.10, 0xffd45c], [0.062, 0.040, 0.11, 0xffb9d0], [0.02, -0.070, 0.09, 0xfffaf0]]) { g.bar([[x * 0.4, y - 0.03, z * 0.4], [x, y + a, z]], 0.007, 0x7fb95c, { seg: 4 }); g.ball(x, y + a + 0.02, z, 0.040, 0.034, 0.040, c, { seg: 7 }); g.ball(x, y + a + 0.045, z, 0.016, 0.013, 0.016, 0xffc94f, { seg: 5 }); } for (const a of [0.3, 1.9, 3.4, 5]) g.ball(cos(a) * 0.055, y + 0.025, sin(a) * 0.055, 0.050, 0.034, 0.030, a > 3 ? 0x8fce6d : 0x7fb95c, { seg: 6, ry: -a }); });
      // Three hat boxes on top of one another.
      let y = 0; for (const [r, h, c, b, dx] of [[0.115, 0.15, 0xffc4bd, 0xf58f78, 0], [0.102, 0.12, 0xfff1d6, 0xffc94f, 0.006], [0.082, 0.10, 0xbfe6d8, 0x5fbf98, -0.006]]) { const x = -1.175 + dx; k.cyl(x, y + h / 2, -0.33, r, r, h, c, { seg: 14 }); k.cyl(x, y + h + 0.012, -0.33, r + 0.008, r + 0.008, 0.030, b, { seg: 14 }); y += h + 0.027; }
      for (const s of [-1, 1]) k.ball(-1.181 + s * 0.032, y + 0.018, -0.33, 0.034, 0.020, 0.018, 0xf58f78, { seg: 7, rz: s * 0.5 }); k.ball(-1.181, y + 0.014, -0.33, 0.014, 0.014, 0.014, 0xf58f78, { seg: 5 });
    } else {
      pot(1.175, -0.33, 0.105, 0xe9a27e, (g, y) => { g.bar([[0, y - 0.03, 0], [0.01, y + 0.17, 0]], 0.014, 0xa8744a, { seg: 6 }); for (const [x, h, z, r, c] of [[0, 0.24, 0, 0.105, 0x8fce6d], [-0.045, 0.18, -0.03, 0.075, 0x7fb95c], [0.045, 0.31, 0.02, 0.070, 0xa9d97c]]) g.ball(x, y + h, z, r, r * 0.92, r, c, { seg: 9 }); });
      // Rugs rolled up, in a crate.
      k.group(-1.18, 0, -0.33, {}, g => {
        for (const s of [-1, 1]) for (const y of [0.05, 0.15]) { g.block(0, y, s * 0.115, 0.215, 0.066, 0.014, 0, PALE); g.block(s * 0.100, y, 0, 0.014, 0.066, 0.23, 0, PALE); } g.block(0, 0.012, 0, 0.20, 0.02, 0.22, 0, DARK);
        for (const [x, z, a, b, h, r, c, d] of [[-0.040, 0.045, 0.05, 0.08, 0.58, 0.046, 0xffb1a6, 0xfff1d6], [0.042, 0.030, -0.07, 0.05, 0.50, 0.042, 0x9ed7c0, 0xfffaf0], [0.004, -0.050, 0.02, -0.10, 0.64, 0.046, 0xffd873, 0xf08f85]]) g.group(x, 0.02, z, { rz: a, rx: b }, t => { t.cyl(0, h / 2, 0, r, r, h, c, { seg: 9 }); for (const y of [0.78, 0.90]) t.cyl(0, h * y, 0, r + 0.003, r + 0.003, 0.024, d, { seg: 9, open: true }); t.cyl(0, h + 0.001, 0, r * 0.62, r * 0.62, 0.004, d, { seg: 8 }); });
      });
    }
  }
  // Two posts on the ridge, a bar across them, the board hung from it. Its words are laid on both of its faces (words, below).
  function board(k, kind) {
    const L = LOOK[kind], high = 2.112, far = SIGN.w / 2 - 0.20, goods = kind === 'goods', c = goods ? L.deep : DARK;
    for (const s of [-1, 1]) { k.bar([[s * (far + 0.12), TOP - 0.06, RIDGE], [s * (far + 0.12), high, SIGN.z + 0.03]], 0.020, goods ? CREAM : WOOD); k.ball(s * (far + 0.12), high + 0.008, SIGN.z + 0.03, 0.029, 0.029, 0.029, BRASS, { seg: 7 }); k.bar([[s * (far - 0.10), high, SIGN.z], [s * (far - 0.10), SIGN.y + SIGN.h / 2 - 0.02, SIGN.z]], 0.010, COCOA, { seg: 5 }); }
    k.bar([[-far - 0.12, high, SIGN.z + 0.03], [far + 0.12, high, SIGN.z + 0.03]], 0.018, goods ? CREAM : WOOD);
    k.add(new k.THREE.ExtrudeGeometry(rounded(k.THREE, SIGN.w, SIGN.h, goods ? SIGN.h / 2 : 0.055), { depth: SIGN.d, bevelEnabled: false, curveSegments: goods ? 5 : 2 }), c, 0, SIGN.y, SIGN.z - SIGN.d / 2);
  }
  const rounded = (THREE, w, h, r) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r, Q = PI / 2; s.absarc(a, -b, r, -Q, 0, false); s.absarc(a, b, r, 0, Q, false); s.absarc(-a, b, r, Q, 2 * Q, false); s.absarc(-a, -b, r, 2 * Q, 3 * Q, false); s.closePath(); return s; };
  function lantern(k, kind, [x, y, z]) {
    k.bar([[x, EDGE - 0.02, z], [x, y + 0.08, z]], 0.006, COCOA, { seg: 4 });
    if (kind === 'goods') for (const s of [-1, 1]) k.cyl(x, y + s * 0.080, z, 0.034, 0.034, 0.018, LOOK.goods.deep, { seg: 8 });
    else { for (const s of [-1, 1]) k.block(x, y + s * 0.080, z, 0.125, 0.018, 0.125, 0, DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) k.block(x + a * 0.053, y, z + b * 0.053, 0.014, 0.15, 0.014, 0, DARK); }
  }
  const glass = (k, kind, [x, y, z]) => (kind === 'goods' ? k.ball(x, y, z, 0.078, 0.074, 0.078, LOOK.goods.lamp, { seg: 10 }) : k.block(x, y, z, 0.092, 0.142, 0.092, 0, LOOK.furniture.lamp));
  function bell(k, kind) {
    const [x, y, z] = BELL; k.bar([[x, y + 0.10, z], [x, y - 0.035, z]], 0.007, COCOA, { seg: 4 }); k.lathe([[0.076, 0], [0.079, 0.012], [0.060, 0.040], [0.050, 0.085], [0.034, 0.112], [0, 0.120]], BRASS, x, y - 0.155, z, { seg: 14 }); k.lathe([[0, 0.055], [0.055, 0.035], [0.074, 0]], 0xc98f35, x, y - 0.153, z, { seg: 12 });
    k.ball(x, y - 0.163, z, 0.020, 0.020, 0.020, 0xd99a3d, { seg: 7 }); for (const s of [-1, 1]) k.ball(x + s * 0.032, y - 0.022, z - 0.010, 0.033, 0.019, 0.014, LOOK[kind].deep, { seg: 7, rz: s * 0.45 }); k.ball(x, y - 0.022, z - 0.014, 0.013, 0.013, 0.013, LOOK[kind].deep, { seg: 5 });
  }

  // One geometry of all of it. air: x how far a point moves in the wind (below 0: how far it swings with its lamp), y 0 nothing else, 2 the light in a lamp, 3 the bell; 1 inside of the house, where
  // the light falls at night (the only one that may fade over a face, so the others are the same all over their part).
  const kept = new Map();
  function shape(THREE, kind) {
    if (kept.has(kind)) return kept.get(kind); const Q = [], M = [], C = [], A = [], I = [];
    const part = (make, air) => { const k = H.workshopTent.kit(THREE); make(k, kind); const g = k.geometry(), p = g.attributes.position, base = Q.length / 3; for (let i = 0; i < p.count; i++) A.push(...air(p.getX(i), p.getY(i), p.getZ(i))); for (const [to, from] of [[Q, p], [M, g.attributes.normal], [C, g.attributes.color]]) for (const v of from.array) to.push(v); for (const i of g.index.array) I.push(base + i); g.dispose(); };
    part(house, (x, y, z) => [0, abs(x) < SIDE + 0.06 && y > COUNTER.top - 0.02 && z < REST - 0.01 && z > FRONT + 0.2 ? 1 : 0]); part(about, () => [0, 0]); part(board, () => [0, 0]);
    part(cloth, (x, y, z) => { const hung = z < RIDGE ? EDGE - 0.02 - y : REAR - 0.02 - y; return [clamp(hung / 0.12, 0, 1), 0]; });
    const swing = y => -clamp((EDGE - y) / 0.3, 0, 1); for (const at of LAMPS) { part(k => lantern(k, kind, at), (x, y) => [swing(y), 0]); part(k => glass(k, kind, at), (x, y) => [swing(y), 2]); } part(bell, () => [0, 3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('air', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 0.1;
    kept.set(kind, g); return g;
  }

  // ==================== the display ====================
  // What a thing stands on: a hat on a stand of its own, what one eats on a plate with a foot, furniture on a round board.
  function under(k, kind, slot, x, y, z) {
    if (kind === 'furniture') { k.cyl(x, y + 0.009, z, 0.138, 0.142, 0.018, 0xfff1d6, { seg: 16 }); return 0.018; }
    if (slot === 'head') { k.lathe([[0.066, 0], [0.066, 0.010], [0.015, 0.024], [0.013, 0.095], [0.060, 0.120], [0.078, 0.150], [0.060, 0.185], [0, 0.200]], 0xe9bf83, x, y, z, { seg: 8 }); return 0.110; }
    k.lathe([[0.070, 0], [0.066, 0.008], [0.019, 0.020], [0.018, 0.040], [0.130, 0.056], [0, 0.058]], CREAM, x, y, z, { seg: 13 }); return 0.058;
  }
  function display(THREE, kind, day) {
    const keys = P.display(kind, day, FROM[kind]), things = [], Q = [], M = [], C = [], I = [];
    for (const key of keys) try {
      const goods = kind === 'goods', item = goods ? window.hallItem(key) : window.atelierItem(key); if (!item) continue;
      // (picture: without the strings that hold it on a doll; a model of its own each time, so it is thrown away again)
      const model = goods ? H.items.build(THREE, key, { picture: true }) : H.atelierThings.build(THREE, key, { far: true }); if (!model) continue;
      const s = slim(flat(THREE, model), MOST[kind]); if (goods) model.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); if (!s || !s.tri.length) continue;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < s.pos.length; i++) { lo[i % 3] = min(lo[i % 3], s.pos[i]); hi[i % 3] = max(hi[i % 3], s.pos[i]); } const [w, h, d] = [0, 1, 2].map(i => hi[i] - lo[i]);
      const room = item.slot === 'head' ? [0.30, 0.20, 0.33] : goods ? [0.25, 0.25, 0.24] : [0.30, 0.32, 0.30], size = min(room[0] / w, room[1] / h, room[2] / d); things.push({ key, s, lo, hi, size, high: h * size, slot: item.slot, back: !goods });
    } catch (e) { console.error('hall shop display error:', key, e); }
    // The two highest stand on the step.
    things.map((t, i) => [t, i]).sort((a, b) => b[0].high - a[0].high || a[1] - b[1]).forEach(([t], i) => {
      const [x, y, z] = SPOTS[i], k = H.workshopTent.kit(THREE), up = under(k, kind, t.slot, x, y, z), turn = clamp(x * 0.40, -0.35, 0.35) + (t.back ? PI + (i % 2 ? 0.35 : -0.35) : 0), c = cos(turn), n = sin(turn), { s, lo, hi, size } = t, mx = (lo[0] + hi[0]) / 2, mz = (lo[2] + hi[2]) / 2;
      const g = k.geometry(); let base = Q.length / 3; for (const [to, name] of [[Q, 'position'], [M, 'normal'], [C, 'color']]) for (const v of g.attributes[name].array) to.push(v); for (const j of g.index.array) I.push(base + j); g.dispose(); base = Q.length / 3;
      for (let j = 0; j < s.pos.length; j += 3) { const a = (s.pos[j] - mx) * size, b = (s.pos[j + 2] - mz) * size; Q.push(x + a * c + b * n, y + up + (s.pos[j + 1] - lo[1]) * size, z - a * n + b * c); M.push(s.nor[j] * c + s.nor[j + 2] * n, s.nor[j + 1], -s.nor[j] * n + s.nor[j + 2] * c); }
      for (const v of s.col) C.push(v); for (const j of s.tri) I.push(base + j);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return { geo: g, shown: things.map(t => t.key) };
  }

  // ==================== the sign ====================
  const PX = { w: 1024, h: 182, all: 438 };            // the words above, the shadow on the ground in a corner below
  function paint(c, kind, text) {
    const g = c.getContext('2d'), L = LOOK[kind], { w, h } = PX, r = kind === 'goods' ? h / 2 : 34, css = v => '#' + v.toString(16).padStart(6, '0'); g.clearRect(0, 0, c.width, c.height);
    const panel = (x, q) => { g.beginPath(); g.moveTo(x + q, x); g.arcTo(w - x, x, w - x, h - x, q); g.arcTo(w - x, h - x, x, h - x, q); g.arcTo(x, h - x, x, x, q); g.arcTo(x, x, w - x, x, q); g.closePath(); };
    g.fillStyle = '#fffaf0'; panel(11, r - 11); g.fill(); g.strokeStyle = L.line; g.lineWidth = 5; g.setLineDash([18, 13]); panel(22, max(8, r - 22)); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = L.ink; let px = 128; for (; px > 40; px -= 3) { g.font = `400 ${px}px ${H.FONT}`; if (g.measureText(text).width <= w - 330) break; } g.fillText(text, w / 2, h / 2 + 5);
    for (const s of [-1, 1]) {
      g.save(); g.translate(w / 2 + s * (w / 2 - 98), h / 2); g.scale(s, 1); g.lineJoin = g.lineCap = 'round';
      if (kind === 'goods') {        // a sweet in its paper
        g.fillStyle = css(L.trim); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 24, 0); g.lineTo(k * 56, -27); g.quadraticCurveTo(k * 47, 0, k * 56, 27); g.closePath(); g.fill(); }
        g.fillStyle = css(L.deep); g.beginPath(); g.arc(0, 0, 33, 0, TAU); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 9; for (const k of [-13, 13]) { g.beginPath(); g.moveTo(k - 7, -26); g.quadraticCurveTo(k + 9, 0, k - 7, 26); g.stroke(); }
      } else {                       // a chair
        g.strokeStyle = css(COCOA); g.lineWidth = 10; g.beginPath(); g.moveTo(-28, -48); g.lineTo(-25, 50); g.moveTo(28, 12); g.lineTo(31, 50); g.moveTo(-28, -40); g.lineTo(-27, 10); g.stroke();
        g.fillStyle = css(L.deep); g.beginPath(); g.roundRect ? g.roundRect(-34, 2, 72, 18, 8) : g.rect(-34, 2, 72, 18); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(-26, -12); g.lineTo(-26, -40); g.stroke(); g.fillStyle = css(L.stripe); g.beginPath(); g.ellipse(-6, -7, 27, 11, 0, 0, TAU); g.fill();
      }
      g.restore();
    }
    const m = h + 128, k = g.createRadialGradient(128, m, 2, 128, m, 126); k.addColorStop(0, 'rgba(72,35,8,.55)'); k.addColorStop(0.55, 'rgba(72,35,8,.34)'); k.addColorStop(1, 'rgba(72,35,8,0)'); g.fillStyle = k; g.fillRect(0, h, 256, 256);
  }
  function words(THREE, kind) {
    const c = H.util.canvas(PX.w, PX.all), map = new THREE.CanvasTexture(c), text = P.say((P.place(kind) || { name: null }).name), pos = [], uv = [], a = SIGN.w / 2, b = SIGN.h / 2, z = SIGN.d / 2 + 0.004; let gone = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const quad = (points, x, y, w, h) => { pos.push(...points.flat()); const l = x / PX.w, r = (x + w) / PX.w, t = 1 - y / PX.all, u = 1 - (y + h) / PX.all; uv.push(l, u, r, u, r, t, l, t); };
    quad([[-1.62, 0.013, 1.15], [1.62, 0.013, 1.15], [1.62, 0.013, -1.20], [-1.62, 0.013, -1.20]], 0, PX.h, 256, 256);
    for (const s of [-1, 1]) quad([[-s * a, -b], [s * a, -b], [s * a, b], [-s * a, b]].map(([x, y]) => [x, SIGN.y + y, SIGN.z + s * z]), 0, 0, PX.w, PX.h);        // (whoever looks at the front has +x on the left)
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([0, 4, 8].flatMap(n => [n, n + 1, n + 2, n, n + 2, n + 3]));
    // Drawn now with the letters that are there, and again when the round ones have come.
    const draw = () => { if (gone) return; paint(c, kind, text); map.needsUpdate = true; }; draw(); if (H.fontReady) H.fontReady(text).then(draw, () => {});
    return { geo, map, drop() { gone = true; map.dispose(); geo.dispose(); } };
  }

  // ==================== together ====================
  // Their fronts look away from the sun: like what a doll wears (SOFT, js/hall-items.js) they show their colours as painted, warm in the shade, never grey.
  const SOFT = `{ vec3 fell = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float sun = smoothstep(.34, 1.10, dot(fell / max(diffuseColor.rgb, vec3(1e-3)), vec3(.34, .48, .18)));
      outgoingLight += diffuseColor.rgb * mix(vec3(.86, .74, .69), vec3(1.02, 1., .97), sun) - fell; }
    #include <opaque_fragment>`;
  const HIDE = 'if (gone > 0. && vHigh > .07) { vec2 q = mod(gl_FragCoord.xy, 4.); float d = fract(q.x * .5 + q.y * .25 + floor(q.y * .5) * .375 + floor(q.x * .5) * .1875); if (d < gone) discard; }';
  function build({ THREE, kind = 'goods', day = P.today(), reduced = CALM }) {
    if (!LOOK[kind]) kind = 'goods'; const root = new THREE.Group(), u = { windTime: { value: 0 }, night: { value: 0 }, gone: { value: 0 }, more: { value: 0 }, bell: { value: 0 } };
    const matt = (double, name, vertex, light) => {
      const m = H.matt(THREE, double).clone(); m.userData = {}; m.customProgramCacheKey = () => name;
      m.onBeforeCompile = s => { Object.assign(s.uniforms, u); const own = 'uniform float night; uniform float gone; uniform float more; varying float vHigh; varying float vPart;\n';
        s.vertexShader = 'uniform float windTime; uniform float bell; varying float vHigh; varying float vPart;\n' + vertex[0] + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHigh = position.y; ' + vertex[1]);
        s.fragmentShader = own + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + HIDE).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + light).replace('#include <opaque_fragment>', SOFT); };
      return m;
    };
    const wood = matt(true, 'shop stall', ['attribute vec2 air;\n', `vPart = air.y;
      if (air.x > 0.) { float w = sin(windTime * 1.9 + position.x * 5.2) * .6 + sin(windTime * 3.1 + position.x * 9.1 + 1.3) * .4; float gust = .65 + .35 * sin(windTime * .37); transformed.z += w * gust * air.x * .016; transformed.y += w * gust * air.x * .005; }
      else if (air.x < 0.) { transformed.x += air.x * .012 * sin(windTime * 1.35 + position.x); transformed.z += air.x * .008 * sin(windTime * 1.05 + 1.); }
      if (vPart > 2.5 && vPart < 3.5) { vec2 r = transformed.xy - vec2(${BELL[0].toFixed(3)}, ${BELL[1].toFixed(3)}); float c = cos(bell), s = sin(bell); if (r.y < 0.) transformed.xy = vec2(${BELL[0].toFixed(3)}, ${BELL[1].toFixed(3)}) + vec2(c * r.x - s * r.y, s * r.x + c * r.y); }`],
      'if (vPart > 1.5 && vPart < 2.5) totalEmissiveRadiance += diffuseColor.rgb * (.14 + night * 1.4 + more * .3); else if (vPart <= 1.) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .86, .62) * vPart * (night * .55 + more * .10);');
    const show = matt(false, 'shop display', ['', 'vPart = 0.;'], 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .9, .72) * (.05 + night * .6 + more * .16);');
    const geo = shape(THREE, kind), body = new THREE.Mesh(geo, wood); body.name = 'shop ' + kind; root.add(body);
    const today = display(THREE, kind, day), goods = new THREE.Mesh(today.geo, show); goods.name = 'shop display'; if (today.shown.length) root.add(goods);
    const w = words(THREE, kind), paper = new THREE.MeshBasicMaterial({ map: w.map, transparent: true, depthWrite: false }); paper.customProgramCacheKey = () => 'shop sign';
    paper.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying float vHigh;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHigh = position.y;'); s.fragmentShader = 'uniform float gone; uniform float night; varying float vHigh;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + HIDE + ' if (vHigh > .56) diffuseColor.rgb *= 1. + night * .45;'); };
    const sign = new THREE.Mesh(w.geo, paper); sign.name = 'shop sign'; sign.renderOrder = 1; root.add(sign);

    let off = 0, bright = 0, rung = 9;
    return {
      root, kind, shown: today.shown, triangles: geo.index.count / 3 + today.geo.index.count / 3 + 6,
      lamps: LAMPS.map(([x, y, z], i) => ({ id: `shop ${kind} ${i}`, x, y, z, r: 1.7, halo: 0.5, color: 0xffd27a, flick: 0.2 })),
      ring() { if (!reduced) rung = 0; },
      update(dt, now, { night = 0, open = false, away = 0 } = {}) {
        dt = clamp(Number(dt) || 0, 0, 0.1); if (!reduced) u.windTime.value = (u.windTime.value + dt) % 3600; u.night.value = clamp(Number(night) || 0, 0, 1);
        const to = clamp(Number(away) || 0, 0, 1); off = to > off ? min(to, off + dt / 0.25) : max(to, off - dt / 0.25); u.gone.value = smooth(off) * 0.88; bright = clamp(bright + (open ? dt : -dt) / 0.5, 0, 1); u.more.value = smooth(bright);
        if (rung < 3.2) { rung += dt; u.bell.value = rung < 3.2 ? 0.55 * sin(rung * 9.5) * Math.exp(-rung * 1.7) : 0; }
      },
      dispose() { root.removeFromParent(); geo.dispose(); wood.dispose(); show.dispose(); today.geo.dispose(); paper.dispose(); w.drop(); },
    };
  }

  H.shopStalls = Object.freeze({ build, FROM });
})(window.Hall = window.Hall || {});
