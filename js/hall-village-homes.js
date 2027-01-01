// Hall.villageHomes — the small houses of the ateliers' village (아뜰리에 마을, 2026-12-26), each with the fenced ground of its own
// garden before it. Where everything stands, and who uses it: js/hall-village-plan.js (LOTS, YARD, HOUSE, SPOTS).
// Needs i18n, hall-core.js, hall-garden-homes.js (its parts, and the pictures it has read), hall-village-plan.js.
//
// EVERY LOT HAS ITS OWN HOUSE FOR EVER, the same for everybody: five shapes (a straw roof as on Jeju, a mushroom, a tiled cottage,
// a round-roofed one, a small tent) in two sets of colours each (KINDS, by the number of the lot). There is no signpost: only a
// small name plate over the door, with the owner's picture. What a house says, and never by colour alone:
//   somebody lives there and I may go in    light in the windows, name and picture on the plate
//   somebody is in now     as in the lane: a doll's shadow in the windows, small lamps round the plate, a badge. Never who, never how many
//   'shut'                 at rest, not forsaken: shutters with a heart in them, a wreath on the door, a sprig on the plate, no light
//   'mine'                 over the gap of my fence stands an arch of flowers with a sprout on top, as on my own head. Only I see it. Once I have
//                          chosen a way in (below) everybody sees that instead; of the arch the sprout stays mine, the others have none
//   'free'                 only stitched corners on the grass; while I may choose a seedling in a stitched ring as well, which twinkles
//
// WHAT AN OWNER HAS CHOSEN (마당 꾸미기, js/hall-yard-plan.js): the colours of roof, walls and door, a fence, stepping stones, the way in (GATES). Where nobody
// has chosen anything everything is as it has always been: the colours and the fence of KINDS, and a few small flat stones.
//
// TWO MESHES, TWO DRAW CALLS, for all ten together. In the first are the houses, the ground of the yards, the arch and the empty lots:
// everything that may be seen is in it from the beginning; what is seen now is in the uniforms (a, b: four numbers a lot each; paint: the
// colours, which the light on them is multiplied with), so nothing of it is ever built anew. In the second are the fences, the ways in and the stones, each
// lot in a stretch of its own: whoever chooses another fence has only their own stretch written anew, once the old one has faded.
// Things come and go in dots (as in js/hall-garden-homes.js), never half clear.
// The arch that only I see is there once and is put before my house by the shader. A house between the camera and my doll goes as a whole; of a
// fence or a way in only what covers the doll.
//
// Hall.villageHomes.build({ THREE, tools, root, village, reduced }) -> homes      tools: those of js/hall-garden-land.js; village: { homes }, as the land
//                                has them ({ x, z, yaw } each, from Hall.village.home); without them they are asked for here
//   homes.lots([state × 10], choosing)      'mine' | 'open' | 'shut' | 'free'; anything else: not known, nothing is seen there. Before
//                                the first update() it is so at once, after that it changes softly
//   homes.set([person | null × 10])      { id, name, avatar }: name plate and picture, of those that are 'open' or 'mine'
//   homes.inside([bool × 10], mine)      somebody is in there now; mine: in my own
//   homes.style(i, house, soft)      i from 0; house: { roof, wall, door, fence, steps, gate }, the keys of Hall.yard.COLOURS, NEW and WAYS, null (or no
//                                such key) each = as it has always been; null = all of them. soft: it is seen to change. The same once more costs nothing
//   homes.size(i, size, soft)        how large yard i is, 0…3 (A YARD GROWS, js/hall-village-plan.js): its fence and its ground reach back as far as that, and the house stands before the
//                                back of it. soft: house and back of the fence draw back together, the sides come out from behind them, the stones from under the house. Before anybody has said anything, and where nobody lives: 0
//   homes.behind(i, eye, spots)      yard i is being arranged, seen from eye: its house is half there, no more, for as long as one of these places ([{ x, z }], in the room) is
//                                behind it, and gives way to nothing else. i -1: none is. To be said again every frame
//   homes.update(eye, me, dt) · homes.busy · homes.dispose()
//                                (while a free lot may be chosen its seedling moves with dt; busy is not on for that)
//   homes.lit(k, tint)      k 0…1: evening comes, the lights are lit; tint: [r, g, b], what the picture is multiplied with afterwards (Hall.sky's
//                                state.tint, white if left out). As often as every frame; 0: everything is as it is by day. LIGHT, below
//   homes.lamps() -> [{ x, y, z, r, color, late }]      where that light is, in the metres of the room, for js/hall-sky-lamps.js; color 0xRRGGBB. Its
//                                brightness is smoothstep(late, late + 0.35, k) × k. Lanterns beside a way in (Hall.yardLamps) are among them, without late. homes.lampsNo: another number whenever the list has become another
//   homes.bare(on)          for as long as a photo of it is drawn: nobody's name or picture on a plate, nobody's shadow in a window, neither my arch (of a chosen one: my sprout)
//                                nor the marks on free lots. bare(false) afterwards: as it was
//   homes.airy(i)          the upper part of the way into yard i gives way, for as long as something in it is being moved about, seen from above; -1: of none
//   homes.away('home', i) -> bool      i from 0: there is no house to press there now: it has given way, or there is none
// LIGHT. When evening comes the lights go on one house after the other (late: by the number of the lot, the same for everybody). What a house
// says stays what it is by day:
//   somebody lives there     the windows are honey, as from a lamp that was left on for whoever comes; name and picture stay readable
//   somebody is in now       theirs are the bright ones, nearly white, with the doll's shadow; and the small lamps round the plate shine
//   'shut'                   no light in a window: only the hearts in the closed shutters glow. At home, and at rest
//   'free'                   nothing
// The veil of the sky's colours lies over everything that has depth (js/hall-sky-plan.js): what shines is divided by it beforehand, as far as the
// screen can show it, its hue kept; the light of homes.lamps() round it, drawn after the veil, does the rest. No draw call for any of it.
//
// Hall.villageHomes.piece(THREE, key) -> Object3D | null      a metre of a fence or of a path, or a way in, for its picture in the shop
"use strict";
(function (H) {
  const V = H.village, P = H.gardenHomes && H.gardenHomes.parts; if (!V || !P) return;
  H.villageHomes = { build, building, piece };      // and kit: for the fences, paths and ways in of js/hall-atelier-more*.js
  const { clamp, rng } = H.util, { rounded, thick, arched, wedge, shade } = P, Q = Math.PI / 2, TAU = Math.PI * 2, N = V.PER;
  const { YARD, HOUSE, SPOTS, LOTS } = V;

  // Here a house is made round its own middle, front toward +z; its yard then lies from z = OUT (the gap) to z = OUT - YARD.d. That is the yard of size 0. In a
  // larger one everything is made as there, and the shader puts the house further back; only the fence and the stones are made as long as they are to be.
  const OUT = HOUSE.d, HW = 0.79, HD = 0.5, F = HD, DOOR = HOUSE.door, PLATE = { w: 1.4, h: 0.35, y: 1.545, z: F + 0.24 };
  const WOOD = 0xc98b4b, BARK = 0xa8703f, CREAM = 0xfffaf0, GLOW = 0xffdf85, SAND = 0xf0dcbb, INK = '#5a3f30', PAPER = '#fffaf0';
  const GREEN = [0x7dba4c, 0x8cc556, 0xa3d168];
  // How the lights go on: LATE from the first house to the last, each within RISE. HONEY, BRIGHT, HEART: how they are to look on the screen.
  const LATE = 0.35, RISE = 0.35, late = i => (i * 7 % 10) / 9 * LATE, HONEY = 0xffc766, BRIGHT = 0xffe9a6, HEART = 0xffb45e;
  // What a corner of the mesh is. The shader knows them by these numbers.
  const SOLID = 0, LIGHT = 1, PEOPLE = 2, SHUT = 3, MINE = 4, FENCE = 5, GROUND = 6, FREE = 7, CHOOSE = 8, STAR = 9, STEP = 10, SPROUT = 4.3, GATE = 5.3;      // (the last two are the arch's and the fence's, but come and go by themselves)
  // What an owner may colour is given one of these instead of a colour; which of the PAINTS it then has is the shader's business.
  const PAINTS = 6, TINT = { roof: 0x000101, second: 0x000201, wall: 0x000301, door: 0x000401, dark: 0x000501, rim: 0x000601 }, slotOf = c => (c & 0xff00ff) === 1 && c >> 8 <= PAINTS ? c >> 8 : 0;

  const KINDS = [
    { shape: straw, fence: stones, tones: [0xe8c581, 0xd6ab62], wall: 0xfbe9c9, door: 0x86bfae, bloom: [0xffffff, 0xff9ec4] },
    { shape: mushroom, fence: pickets, tones: [0xef8f78, 0xfff3dc], wall: 0xfff3dc, door: 0xf0bd62, bloom: [0xffcf5a, 0xffffff] },
    { shape: cottage, fence: stones, tones: [0xc3abe0, 0xb198d3], wall: 0xfff3dc, door: 0xef9a78, bloom: [0xffe28a, 0xff9b82] },
    { shape: tent, fence: pickets, tones: [0xf7d27c, 0xfffaf0], wall: 0xfff3dc, door: 0x8fcbb8, bloom: [0xff9ec4, 0xffffff] },
    { shape: vault, fence: stones, tones: [0x8fcbb8, 0x78b8a5], wall: 0xfff0dc, door: 0xf0bd62, bloom: [0xff9b82, 0xffe28a] },
    { shape: straw, fence: pickets, tones: [0xf0cf94, 0xdcb272], wall: 0xf9e0cc, door: 0xef9a78, bloom: [0xc9b0ea, 0xffffff] },
    { shape: mushroom, fence: pickets, tones: [0x9cc7e6, 0xfffaf0], wall: 0xfbe9c9, door: 0xef9a78, bloom: [0xffffff, 0xffcf5a] },
    { shape: cottage, fence: stones, tones: [0xef9a78, 0xe5866a], wall: 0xfff0dc, door: 0x86bfae, bloom: [0xffffff, 0xff9ec4] },
    { shape: vault, fence: pickets, tones: [0xdda673, 0xcb905c], wall: 0xfff3dc, door: 0xb9a0dc, bloom: [0xff9ec4, 0xffe28a] },
    { shape: tent, fence: stones, tones: [0xf4b3b6, 0xfffaf0], wall: 0xfff0dc, door: 0x8bb8dc, bloom: [0xffcf5a, 0xffffff] },
  ];

  // The six colours of house i: its roof, the darker or other half of that, its walls, its door, the lines on the door, and what is round the
  // door and in the hearts on the shutters: light, but not round a door that is as light itself.
  function paints(i, house) {
    const k = KINDS[i % KINDS.length], pick = part => (house && house[part] && H.yard ? H.yard.colour(part, house[part]) : null), roof = pick('roof'), door = pick('door') ?? k.door, two = k.shape === mushroom || k.shape === tent;
    return [roof ?? k.tones[0], roof == null || two ? k.tones[1] : shade(roof), pick('wall') ?? k.wall, door, shade(door), (door >> 16 & 255) + (door >> 8 & 255) + (door & 255) > 700 ? 0xe2b27a : CREAM];
  }

  // ==================== the shapes ==================== s.lit takes them; roofs reach from about 1.3 to HOUSE.tall
  // Something spun, but round a rounded rectangle (half sizes a, b; the higher n the squarer): rings [how far out 0…1, y] from the bottom up.
  function spun(THREE, rings, a, b, n, seg = 24) {
    const geo = new THREE.LatheGeometry(rings.map(k => new THREE.Vector2(k[0], k[1])), seg, 2 * Q), p = geo.attributes.position;      // (its seam is at the back)
    for (let i = 0; i < p.count; i++) { const t = Math.atan2(p.getX(i), p.getZ(i)), k = Math.hypot(p.getX(i), p.getZ(i)) * out(t, n); p.setXYZ(i, Math.sin(t) * k * a, p.getY(i), Math.cos(t) * k * b); }
    geo.computeVertexNormals(); return geo;
  }
  const out = (t, n) => 1 / Math.pow(Math.pow(Math.abs(Math.sin(t)), n) + Math.pow(Math.abs(Math.cos(t)), n), 1 / n);
  // Something round of only twenty faces (or eighty).
  const lump = (THREE, d = 0) => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); return g; };
  const height = (rings, k) => { for (let i = 1; i < rings.length; i++) { const [a, y] = rings[i - 1], [b, z] = rings[i]; if (k <= a && k >= b) return a === b ? z : y + (z - y) * (a - k) / (a - b); } return rings[rings.length - 1][1]; };
  const wall = (THREE, s, k, tall, n = 4) => s.lit.add(spun(THREE, [[1, 0], [1, tall]], HW, HD, n), k.wall);

  function straw(THREE, s, k) {
    const a = 0.95, b = 0.67, n = 3, R = [[1, 1.36], [1.01, 1.42], [0.92, 1.6], [0.76, 1.77], [0.52, 1.91], [0.25, 1.98], [0, 2]]; wall(THREE, s, k, 1.42);
    s.lit.add(spun(THREE, [[0.8, 1.39], [1, 1.36]], a, b, n), k.tones[1]); s.lit.add(spun(THREE, R, a, b, n), k.tones[0]);
    // Ropes hold it down against the wind.
    const edge = (x, w, d) => d * Math.pow(1 - Math.pow(Math.abs(x / w), n), 1 / n);
    const rope = at => s.lit.tube(Array.from({ length: 9 }, (_, i) => { const [x, z] = at((i / 8 - 0.5) * 1.98), q = Math.pow(Math.pow(Math.abs(x / a), n) + Math.pow(Math.abs(z / b), n), 1 / n); return [x, height(R, Math.min(1, q)) + 0.012, z]; }), 0.016, 0xb98a4a, { seg: 3, along: 9 });
    for (const x of [-0.66, -0.22, 0.22, 0.66]) rope(t => [x, edge(x, a, b) * t]); for (const z of [-0.36, 0, 0.36]) rope(t => [edge(z, b, a) * t, z]);
  }
  function mushroom(THREE, s, k) {
    const a = 0.98, b = 0.72, n = 2.5, R = [[0.98, 1.35], [1.02, 1.42], [0.99, 1.54], [0.88, 1.74], [0.68, 1.92], [0.4, 2.04], [0, 2.09]]; wall(THREE, s, k, 1.46, 3.4);
    s.lit.add(spun(THREE, [[0.78, 1.45], [0.98, 1.35]], a, b, n), 0xf6dcae); s.lit.add(spun(THREE, R, a, b, n, 28), k.tones[0]);
    for (const [t, q, r] of [[0.95, 0.8, 0.1], [-0.95, 0.82, 0.12], [1.75, 0.86, 0.12], [-1.8, 0.8, 0.09], [2.6, 0.8, 0.12], [-2.6, 0.84, 0.1], [0.35, 0.5, 0.12], [-1.2, 0.42, 0.09], [1.5, 0.45, 0.08], [2.9, 0.4, 0.11]]) { const e = q * out(t, n); s.lit.add(lump(THREE, r > 0.1 ? 1 : 0), k.tones[1], Math.sin(t) * e * a, height(R, q), Math.cos(t) * e * b, { scale: [r, r * 0.8, r] }); }
  }
  function cottage(THREE, s, k) {
    const E = 1.3, top = 2.0, over = 0.13, rows = 4, rise = top - E, lean = Math.atan2(rise, HW), full = Math.hypot(HW, rise) + 0.12, long = HD * 2 + over * 2;
    s.lit.box(0, E / 2, 0, HW * 2, E, HD * 2, k.wall); s.lit.add(wedge(THREE, HW, rise, HD * 2), k.wall, 0, E, -HD);
    for (const q of [-1, 1]) for (let i = 0; i < rows; i++) { const at = (i + 0.5) / rows * full; s.lit.box(q * at * Math.cos(lean), top - at * Math.sin(lean) + 0.035 - i * 0.002, 0, full / rows + 0.035, 0.055, long, k.tones[i % 2], { rz: -q * (lean - 0.07) }); }
    s.lit.cyl(0, top + 0.035, 0, 0.05, 0.05, long + 0.03, k.tones[1], { rx: Q, seg: 8 }); s.lit.box(-0.46, 1.86, -0.22, 0.19, 0.4, 0.19, 0xf0d2a8); s.lit.box(-0.46, 2.06, -0.22, 0.25, 0.06, 0.25, 0xd9a878);
  }
  function vault(THREE, s, k) {
    // The outline of its front, and rows of shingles over the round of it.
    const spring = 1.02, up = 0.94, rows = 10, p = new THREE.Shape(); p.moveTo(-HW, 0); p.lineTo(HW, 0); p.lineTo(HW, spring); p.absellipse(0, spring, HW, up, 0, 2 * Q, false); p.lineTo(-HW, 0); s.lit.add(thick(THREE, p, HD * 2, 14), k.wall, 0, 0, -HD);
    for (let i = 0; i < rows; i++) { const t = Math.PI * (i + 0.5) / rows, x = Math.cos(t), y = Math.sin(t), wide = Math.hypot(up * x, HW * y) * Math.PI / rows; s.lit.box(x * (HW + 0.035), spring + y * (up + 0.035), 0, 0.06, wide + 0.06, HD * 2 + 0.24, k.tones[i % 2], { rz: Math.atan2(y / up, x / HW) }); }
  }
  function tent(THREE, s, k) {
    const a = 0.93, b = 0.66, n = 2.7, seg = 16, R = [[1, 1.37], [0.78, 1.57], [0.5, 1.78], [0.24, 1.95], [0.05, 2.04]], stripe = i => k.tones[i % 2]; wall(THREE, s, k, 1.42, 3.4);
    const cloth = spun(THREE, R, a, b, n, seg).toNonIndexed(), each = (R.length - 1) * 6; let i = 0; s.lit.add(cloth, null, 0, 0, 0, { paint: () => stripe(Math.floor(i++ / each)) });
    s.lit.add(spun(THREE, [[0.8, 1.38], [1, 1.37]], a, b, n, seg), 0xf6dcae);
    // Its scalloped edge: a half round of cloth below every stripe.
    const rim = q => { const t = 2 * Q + TAU * q / seg, e = 1.005 * out(t, n); return [Math.sin(t) * e * a, Math.cos(t) * e * b]; };
    for (let j = 0; j < seg; j++) { const [x0, z0] = rim(j), [x1, z1] = rim(j + 1); s.lit.add(new THREE.CircleGeometry(1, 6, 2 * Q, 2 * Q), stripe(j), (x0 + x1) / 2, 1.385, (z0 + z1) / 2, { ry: Math.atan2(z0 - z1, x1 - x0), scale: [Math.hypot(x1 - x0, z1 - z0) / 2, 0.1, 1] }); }
    s.lit.ball(0, 2.05, 0, 0.05, 0.05, 0.05, k.tones[0], { seg: 9 });
  }

  // ==================== one lot ====================
  // s: a sculpture for each of the things a lot has, and what shows the sheet (words: [geometry, which of the numbers above])
  function house(THREE, s, i) {
    const own = KINDS[i % KINDS.length], k = { ...own, tones: [TINT.roof, TINT.second], wall: TINT.wall, door: TINT.door }, { lit, light, shut, people } = s, a = DOOR.w / 2, spring = DOOR.h - a, bead = (o, x, y, z, r, c, flat = 1) => o.add(new THREE.OctahedronGeometry(1, 0), c, x, y, z, { scale: [r, r, r * flat] });
    k.shape(THREE, s, k); if (k.shape === cottage || k.shape === vault) lit.box(0, 0.07, 0, HW * 2 + 0.06, 0.14, HD * 2 + 0.06, 0xd8bd98); else lit.add(spun(THREE, [[1, 0], [1, 0.13], [0.94, 0.15]], HW + 0.04, HD + 0.04, 4), 0xd8bd98);
    // The door: its rim, itself, a round window with the light behind it, a knob, the stone before it.
    lit.add(arched(THREE, a + 0.055, spring, 0.06), TINT.rim, 0, 0.02, F - 0.02); lit.add(arched(THREE, a - 0.02, spring, 0.05), k.door, 0, 0.05, F + 0.015);
    const dark = TINT.dark; for (const x of [-0.16, 0.16]) lit.box(x, 0.52, F + 0.067, 0.013, 0.9, 0.006, dark);
    lit.cyl(0, 0.92, F + 0.07, 0.135, 0.135, 0.02, CREAM, { rx: Q, seg: 18 }); light.cyl(0, 0.92, F + 0.08, 0.1, 0.1, 0.02, GLOW, { rx: Q, seg: 16 }); lit.box(0, 0.92, F + 0.093, 0.018, 0.2, 0.01, CREAM); lit.box(0, 0.92, F + 0.093, 0.2, 0.018, 0.01, CREAM);
    lit.add(lump(THREE), 0xffcf5a, 0.24, 0.56, F + 0.085, { scale: [0.034, 0.034, 0.034] }); lit.cyl(0, 0.035, F + 0.17, 0.42, 0.46, 0.07, SAND, { seg: 18, scale: [1, 1, 0.58] });
    // A window on either side: the light, then the cross; before it whoever is in; or its shutters.
    for (const q of [-1, 1]) {
      const x = q * 0.6, y = 0.86, z = F - 0.035; lit.box(x, y, z, 0.31, 0.47, 0.1, CREAM); light.box(x, y, z + 0.007, 0.235, 0.39, 0.1, GLOW); shown(s, new THREE.PlaneGeometry(0.235, 0.39), 0.235, 0.39, CELLS.shadow, x, y, z + 0.0645, PEOPLE); lit.box(x, y, z + 0.013, 0.02, 0.39, 0.1, CREAM); lit.box(x, y, z + 0.013, 0.235, 0.02, 0.1, CREAM);
      for (const e of [-1, 1]) { shut.box(x + e * 0.073, y, z + 0.065, 0.14, 0.45, 0.025, k.door); for (const d of [0.13, 0.17]) shut.box(x + e * 0.073, y - d, z + 0.08, 0.1, 0.016, 0.006, dark); }
      heart(THREE, shut, x, y + 0.075, z + 0.081, 0.058, TINT.rim);
    }
    // Flowers: a box below one window, a pot below the other.
    const L = i % 2 ? 1 : -1, px = -L * 0.6, pz = F + 0.13; lit.box(L * 0.6, 0.55, F + 0.07, 0.36, 0.11, 0.13, WOOD); for (let n = 0; n < 4; n++) { const x = L * 0.6 + (n - 1.5) * 0.09, y = 0.635 + (n % 2) * 0.03; bead(lit, x, y - 0.02, F + 0.08, 0.06, GREEN[n % 2]); bead(s.plain, x, y + 0.035, F + 0.115, 0.04, k.bloom[n % 2], 0.8); }
    lit.lathe([[0.08, 0], [0.12, 0.15], [0.135, 0.155], [0.135, 0.185], [0.1, 0.185], [0.001, 0.17]], k.tones[0], px, 0.01, pz, { seg: 12 }); lit.add(lump(THREE, 1), GREEN[1], px, 0.27, pz, { scale: [0.135, 0.115, 0.125] }); for (const [x, y, z, n] of [[-0.07, 0.33, 0.09, 0], [0.07, 0.36, 0.07, 1], [0.01, 0.26, 0.13, 0]]) bead(s.plain, px + x, y, pz + z, 0.042, k.bloom[n]);
    // The name plate over the door, on two small brackets.
    for (const q of [-1, 1]) lit.box(q * 0.5, PLATE.y - 0.1, (PLATE.z + F) / 2 - 0.05, 0.045, 0.045, PLATE.z - F + 0.1, BARK);
    lit.add(thick(THREE, rounded(THREE, PLATE.w + 0.08, PLATE.h + 0.08, 0.2), 0.05, 5), WOOD, 0, PLATE.y, PLATE.z - 0.035); shown(s, new THREE.ShapeGeometry(rounded(THREE, PLATE.w, PLATE.h, 0.165), 6), PLATE.w, PLATE.h, plateAt(i), 0, PLATE.y, PLATE.z + 0.021, SOLID);
    // Somebody is in.
    const w = PLATE.w + 0.09, h = PLATE.h + 0.09, lamp = (x, y) => bead(people, x, PLATE.y + y, PLATE.z + 0.03, 0.046, 0xffe066); for (const q of [-1, 1]) { for (let n = 0; n <= 8; n++) lamp((n / 8 - 0.5) * (w - 0.24), q * h / 2); for (const y of [-0.085, 0.085]) lamp(q * w / 2, y); }
    const bx = w / 2 - 0.02, by = PLATE.y + h / 2 + 0.03; people.cyl(bx, by, PLATE.z + 0.055, 0.185, 0.185, 0.02, WOOD, { rx: Q, seg: 20 }); shown(s, new THREE.CircleGeometry(0.162, 22), 0.324, 0.324, CELLS.badge, bx, by, PLATE.z + 0.07, PEOPLE); people.cyl(0, 0.073, F + 0.17, 0.4, 0.4, 0.008, 0xffeaa6, { seg: 18, scale: [1, 1, 0.56] });
    // Nobody is to come in now: a wreath on the door.
    for (let n = 0; n < 12; n++) { const t = n * TAU / 12; bead(shut, Math.cos(t) * 0.135, 0.92 + Math.sin(t) * 0.135, F + 0.11, 0.05, GREEN[n % 3], 0.7); if (n % 3 === 0) bead(shut, Math.cos(t) * 0.14, 0.92 + Math.sin(t) * 0.14, F + 0.145, 0.032, k.bloom[n % 2]); }
  }
  function heart(THREE, o, x, y, z, r, c, how) { const p = new THREE.Shape(); p.moveTo(0, -r); p.bezierCurveTo(-r * 1.7, r * 0.25, -r * 0.75, r * 1.35, 0, r * 0.45); p.bezierCurveTo(r * 0.75, r * 1.35, r * 1.7, r * 0.25, 0, -r); o.add(new THREE.ShapeGeometry(p, 5), c, x, y, z, how); }

  // ---- the yard ---- the ground of it (its colours are the shader's), the way to the door, the fence
  const A = YARD.w / 2, GAP = YARD.gap / 2;
  function yard(THREE, s) {
    const p = new THREE.Shape(); p.moveTo(-GAP, 0); p.lineTo(-A, 0); p.lineTo(-A, YARD.d); p.lineTo(A, YARD.d); p.lineTo(A, 0); p.lineTo(GAP, 0); p.quadraticCurveTo(0, -0.16, -GAP, 0);
    const g = new THREE.ShapeGeometry(p, 5), at = g.attributes.position, uv = g.attributes.uv; for (let n = 0; n < at.count; n++) { const u = at.getX(n), d = at.getY(n); uv.setXY(n, u, d); at.setXYZ(n, u, 0.012, OUT - d); } s.words.push([g, GROUND]);
  }
  // The fence, out of the gap, all round the yard and the house and back; and what one steps on.
  const round = deep => [[GAP, 0], [A, 0], [A, deep], [-A, deep], [-A, 0], [-GAP, 0]], REAR = 0.24;       // REAR: so far before its middle the back of a fence begins
  const fence = (THREE, s, i, key, deep) => (FENCES[key] || KINDS[i % KINDS.length].fence)(THREE, s, round(deep), rng(701 + i * 13));
  function steps(THREE, s, i, key, more = 0) {
    const r = rng(389 + i * 13); if (STEPS[key]) { STEPS[key](THREE, s, 0.02, OUT - F - 0.46 + more, r); return; }
    Array.from({ length: 5 + Math.round(more / 0.54) }, (_, n) => 0.28 + n * 0.54).forEach((d, n) => { const w = 0.2 + r() * 0.05; s.cyl((n % 2 ? 0.09 : -0.09) + (r() - 0.5) * 0.05, 0.022, OUT - d, w * 0.95, w, 0.03, [SAND, 0xe8d2ae, 0xf4e3c6][n % 3], { seg: 9, ry: r() * 6, scale: [1.12, 1, 0.92] }); });
  }
  // Along a line of [u, d], in steps of about `step`. f(x, z, turn, how long the step is, end: the first or last of all, front: along the street)
  const walk = (line, step, f) => { for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], long = Math.hypot(c - a, d - b), last = line.length - 1, front = i === 1 || i === last, one = typeof step === 'function' ? step(front) : step, n = Math.max(1, Math.round(long / one)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; f(a + (c - a) * t, OUT - (b + (d - b) * t), Math.atan2(d - b, c - a), long / n, (i === 1 && !k) || (i === last && k === n - 1), front); } } };
  // Where the posts of a fence stand, about `every` metres, and one in each corner: [x, z].
  const posts = (line, every) => { const out = []; line.forEach(([c, d], i) => { if (i) { const [a, b] = line[i - 1], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / every)); for (let k = 1; k < n; k++) out.push([a + (c - a) * k / n, OUT - (b + (d - b) * k / n)]); } out.push([c, OUT - d]); }); return out; };
  // From one post to the next: f(x, z of the middle, turn, how far, from, to)
  const spans = (list, f) => { for (let i = 1; i < list.length; i++) { const [a, b] = list[i - 1], [c, d] = list[i]; f((a + c) / 2, (b + d) / 2, Math.atan2(b - d, c - a), Math.hypot(c - a, d - b), list[i - 1], list[i]); } };
  // What a yard has that nobody has chosen a fence for: a low wall of field stones, warm ones, …
  function stones(THREE, o, line, r) {
    const TONE = [0xdcc6a6, 0xcfb691, 0xe6d4b8, 0xc9ae8b, 0xd6bfa6]; let k = 0;
    walk(line, 0.31, (x, z, turn, w, end) => { const h = end ? 0.23 : 0.17 + r() * 0.03, put = (x, y, z, a, b, c) => o.add(lump(THREE), TONE[k++ % 5], x, y, z, { ry: turn, rz: (r() - 0.5) * 0.3, scale: [a, b, c] }); put(x, h * 0.72, z, w * 0.62, h, 0.15); if (!end) put(x + Math.cos(turn) * w * 0.5, 0.31 + r() * 0.02, z - Math.sin(turn) * w * 0.5, w * (0.4 + r() * 0.12), 0.095, 0.12); });
  }
  // … or little boards on two rails.
  function pickets(THREE, o, line) {
    let k = 0; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i]; for (const y of [0.13, 0.27]) o.box((a + c) / 2, y, OUT - (b + d) / 2, Math.hypot(c - a, d - b), 0.035, 0.03, 0xeed3a4, { ry: Math.atan2(d - b, c - a) }); }
    walk(line, 0.255, (x, z, turn, w, end) => { const h = end ? 0.42 : 0.35 + (k++ % 2) * 0.035; if (end) { o.box(x, h / 2 - 0.02, z, 0.1, h, 0.1, WOOD, { ry: turn }); return; } const p = new THREE.Shape(); p.moveTo(-0.058, 0); p.lineTo(0.058, 0); p.lineTo(0.058, h - 0.05); p.lineTo(0.028, h); p.lineTo(-0.028, h); p.lineTo(-0.058, h - 0.05); p.closePath(); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.045, bevelEnabled: false }).translate(0, 0, -0.0225), CREAM, x, -0.01, z, { ry: turn }); });
  }

  // ---- the six fences and five paths one can choose (kinds 'fence' and 'steps' of js/hall-yard-plan.js) ---- none higher than 0.45
  // They are as light as can be, for a village has 180 m of fence: some 90 to 200 triangles a metre, more of them along the street.
  const board = (THREE, a, spring, depth, round = 4) => { const p = new THREE.Shape(); p.moveTo(-a, 0); p.lineTo(a, 0); p.lineTo(a, spring); p.absarc(0, spring, a, 0, 2 * Q, false); p.lineTo(-a, 0); return thick(THREE, p, depth, round); };
  // A flower of five round petals that looks out over the street (turn) and up a little; from behind it is not there.
  function flower(THREE, o, petal, heart, x, y, z, r, turn) {
    const g = new THREE.BufferGeometry(), at = [0, 0, 0.12], index = []; for (let i = 0; i < 15; i++) { const t = (i / 3 | 0) * TAU / 5 + [-0.63, -0.3, 0.3][i % 3], k = i % 3 ? 1 : 0.58; at.push(Math.sin(t) * k, Math.cos(t) * k, i % 3 ? 0.1 : 0); index.push(0, (i + 1) % 15 + 1, i + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(index); const how = { rx: -0.5, ry: turn, scale: [r, r, r] }; o.add(g, petal, x, y, z, how);
    o.add(new THREE.CircleGeometry(0.33, 6), heart, x + Math.sin(turn) * r * 0.2, y + r * 0.12, z + Math.cos(turn) * r * 0.2, how);
  }
  const FENCES = {
    // Two slack ropes from post to post, with a knot at each.
    fence_rope(THREE, o, line) {
      const list = posts(line, 0.86); for (const [x, z] of list) { o.cyl(x, 0.2, z, 0.045, 0.056, 0.4, WOOD, { seg: 8, open: true }); o.add(lump(THREE), 0xdca566, x, 0.4, z, { scale: [0.056, 0.04, 0.056] }); for (const y of [0.17, 0.32]) o.cyl(x, y, z, 0.063, 0.063, 0.035, 0xf7e8cb, { seg: 7, open: true }); }
      spans(list, (x, z, turn, w, [a, b], [c, d]) => { for (const [y, low] of [[0.32, 0.075], [0.17, 0.06]]) o.tube([[a, y, b], [(a * 3 + c) / 4, y - low * 0.75, (b * 3 + d) / 4], [x, y - low, z], [(a + c * 3) / 4, y - low * 0.75, (b + d * 3) / 4], [c, y, d]], 0.017, 0xf3dfba, { seg: 4, along: b === OUT && d === OUT ? 7 : 5 }); });
    },
    // Boards with round heads that rise and fall like small waves.
    fence_picket(THREE, o, line) {
      const list = posts(line, 1.16); for (const [x, z] of list) { o.box(x, 0.2, z, 0.085, 0.4, 0.085, 0xfffaf2); o.add(lump(THREE), 0xffffff, x, 0.425, z, { scale: [0.055, 0.05, 0.055] }); }
      spans(list, (x, z, turn, w, [, b], [, d]) => {
        const front = b === OUT && d === OUT; for (const y of [0.115, 0.25]) o.box(x, y, z, w - 0.06, 0.036, 0.026, 0xf6e8d2, { ry: turn }); const n = Math.max(1, Math.round((w - 0.1) / (front ? 0.165 : 0.2)));
        for (let k = 0; k < n; k++) { const e = (k + 0.5) / n - 0.5, u = e * (w - 0.08), h = 0.295 + 0.075 * Math.cos(e * TAU); o.add(board(THREE, front ? 0.052 : 0.06, h - 0.052, 0.022, front ? 4 : 2), 0xffffff, x + Math.cos(turn) * u + Math.sin(turn) * 0.013, 0, z - Math.sin(turn) * u + Math.cos(turn) * 0.013, { ry: turn }); }
      });
    },
    // Two logs lie between short thick ones; where they are cut the wood is light.
    fence_log(THREE, o, line) {
      const BROWN = [0xb87f4c, 0xc68d58, 0xab7443], list = posts(line, 0.98); let k = 0;
      const log = (x, y, z, r, long, c, how) => { o.cyl(x, y, z, r, r, long, c, { seg: 8, open: true, ...how }); };
      list.forEach(([x, z], i) => { const h = 0.37 + (i % 2) * 0.05; log(x, h / 2, z, 0.075, h, BROWN[i % 3]); o.cyl(x, h - 0.004, z, 0.052, 0.076, 0.022, 0xf3d6a4, { seg: 8 }); });
      spans(list, (x, z, turn, w) => { for (const [y, r] of [[0.115, 0.05], [0.255, 0.043]]) log(x, y, z, r, w - 0.1, BROWN[k++ % 3], { ry: turn, rz: Q }); });
    },
    // As round the fields of Jeju: black stones laid upon each other with nothing between them but the wind, and something green at their foot.
    fence_stone(THREE, o, line, r) {
      const TONE = [0x8a7f78, 0x786d67, 0x9a8e85, 0x6f655f]; let k = 0;
      walk(line, 0.27, (x, z, turn, w, end, front) => {
        const c = Math.cos(turn), s = Math.sin(turn), put = (u, y, a, b, d) => o.add(lump(THREE), TONE[(k++ * 5 + (r() * 2 | 0)) % 4], x + c * u, y, z - s * u, { ry: turn + (r() - 0.5) * 0.3, rz: (r() - 0.5) * 0.5, scale: [a, b, d] });
        put(0, 0.12, w * 0.57, 0.14 + r() * 0.025, 0.14); if (!end || w < 0.2) put(w * 0.5, 0.315, w * (0.46 + r() * 0.1), 0.108 + r() * 0.012, 0.115); else put(0, 0.32, w * 0.44, 0.1, 0.115);
        if (k % (front ? 3 : 7) === 0) o.add(lump(THREE), GREEN[k % 3], x + s * 0.13 + c * 0.06, 0.05, z + c * 0.13 - s * 0.06, { scale: [0.075, 0.075, 0.05] });
      });
    },
    // Small round bushes shoulder to shoulder, with white and yellow flowers in them.
    fence_hedge(THREE, o, line, r) {
      const LEAF = [0x8fc45a, 0x7fb84e, 0x9dcf66, 0x88bf54]; let k = 0;
      walk(line, front => (front ? 0.26 : 0.38), (x, z, turn, w, end, front) => {
        const c = Math.cos(turn), s = Math.sin(turn), h = 1 + (r() - 0.5) * 0.14 + (end ? 0.08 : 0), low = LEAF[k % 4], top = LEAF[(k + 2) % 4];
        o.lathe([[0.8, 0], [1, 0.14], [0.86, 0.27], [0.42, 0.365], [0.001, 0.385]], null, x, 0, z, { seg: front ? 9 : 7, ry: turn, scale: [w * 0.66, h, 0.165], paint: (a, y) => (y > 0.25 ? top : low) });
        for (let n = 0; n < (front ? 2 : k % 2); n++) { const e = n || (!front && k % 4 === 1) ? 1 : -1, u = (r() - 0.5) * w * 0.8, y = 0.13 + r() * 0.14; flower(THREE, o, (k + n) % 3 ? 0xfffaf0 : 0xffd76e, (k + n) % 3 ? 0xf4b83c : 0xf49a5c, x + c * u + s * e * 0.165, y, z - s * u + c * e * 0.165, 0.047, turn + (e < 0 ? 2 * Q : 0)); } k++;
      });
    },
    // A white rail that one hardly sees for all the flowers on it.
    fence_flower(THREE, o, line, r) {
      const PETAL = [0xff9ec4, 0xffd76e, 0xfffaf0, 0xf49a86, 0xc9b0ea], list = posts(line, 0.9); let k = 0;
      for (const [x, z] of list) { o.box(x, 0.17, z, 0.06, 0.34, 0.06, CREAM); o.add(lump(THREE), 0xffffff, x, 0.36, z, { scale: [0.045, 0.04, 0.045] }); }
      spans(list, (x, z, turn, w) => { o.box(x, 0.26, z, w, 0.04, 0.035, CREAM, { ry: turn }); o.box(x, 0.12, z, w, 0.035, 0.03, 0xf6e8d2, { ry: turn }); });
      walk(line, front => (front ? 0.17 : 0.32), (x, z, turn, w, end, front) => {
        const c = Math.cos(turn), s = Math.sin(turn), sway = Math.sin(k * 1.35) * 0.03, bed = (u, y, e, color, size) => { const p = PETAL[color % 5]; flower(THREE, o, p, color % 5 === 1 ? 0xfffaf0 : 0xffc24a, x + c * u + s * e, y, z - s * u + c * e, size, turn + (e < 0 ? 2 * Q : 0)); };
        o.add(lump(THREE), GREEN[k % 3], x, 0.265 + sway, z, { ry: turn, scale: [w * 0.66, 0.085, 0.09] }); if (front || k % 2) bed((r() - 0.5) * w * 0.6, 0.285 + sway + r() * 0.05, 0.095, k, 0.078); if (front || k % 2 === 0) bed((r() - 0.5) * w * 0.6, 0.285 + sway + r() * 0.05, -0.09, k + 2, 0.074); if (front && k % 2 === 0) bed(0, 0.13 + r() * 0.05, 0.03, k / 2 + 3 | 0, 0.055); k++;
      });
    },
  };
  // On the way to a door, from `a` metres behind the gap to `b`: flat, at most 0.05 high, 0.9 wide. put(side, d) as in a yard.
  const STEPS = {
    steps_round(THREE, o, a, b, r) { along(a, b, 0.56, (d, n) => { const w = 0.25 + r() * 0.03, x = (n % 2 ? 0.07 : -0.07); o.lathe([[w * 1.08, 0], [w * 1.04, 0.03], [w * 0.9, 0.046], [0.001, 0.046]], [0xf6e0c0, 0xf3cdb4, 0xefe3cb][n % 3], x, 0, OUT - d, { seg: 15, ry: r() * 6, scale: [1.1, 1, 0.9] }); o.lathe([[w * 0.62, 0.046], [w * 0.55, 0.0495], [0.001, 0.0495]], [0xfff0d8, 0xfbdfca, 0xfbf3e0][n % 3], x, 0, OUT - d, { seg: 13, scale: [1.1, 1, 0.9] }); }); },
    steps_wood(THREE, o, a, b, r) { for (const q of [-1, 1]) o.box(q * 0.25, 0.012, OUT - (a + b) / 2, 0.06, 0.024, b - a, BARK); along(a, b, 0.235, (d, n) => { const w = 0.72 + (r() - 0.5) * 0.07; o.box(0, 0.032, OUT - d, w, 0.028, 0.185, [0xd9a263, 0xcf9455, 0xe2b074][n % 3], { ry: (r() - 0.5) * 0.06 }); for (const q of [-1, 1]) o.cyl(q * 0.25, 0.048, OUT - d, 0.014, 0.014, 0.004, 0x9a6a3e, { seg: 6 }); }); },
    steps_petal(THREE, o, a, b, r) { along(a, b, 0.56, (d, n) => { const p = new THREE.Shape(), x = n % 2 ? 0.07 : -0.07, w = 0.215; for (let i = 0; i < 30; i++) { const t = i * TAU / 30, k = w * (1 + 0.24 * Math.abs(Math.cos(t * 2.5)) ** 0.8 * 1.35 - 0.1); p[i ? 'lineTo' : 'moveTo'](Math.cos(t) * k, Math.sin(t) * k); } p.closePath(); o.add(new THREE.ExtrudeGeometry(p, { depth: 0.04, bevelEnabled: false }).rotateX(-Q), [0xffc4d3, 0xfff3dc, 0xdccbf3][n % 3], x, 0.002, OUT - d, { ry: n * 0.6 + r() * 0.3 }); o.cyl(x, 0.042, OUT - d, 0.066, 0.075, 0.014, 0xffd76e, { seg: 11 }); }); },
    // Two lie side by side, the next row is moved by half a brick.
    steps_brick(THREE, o, a, b, r) { const W = 0.78, TONE = [0xe59a7c, 0xd98869, 0xeeb196, 0xdf9072]; o.box(0, 0.01, OUT - (a + b) / 2, W + 0.05, 0.02, b - a, 0xf3dfc2); let k = 0; along(a, b, 0.148, (d, n) => { const cut = n % 2 ? [[-0.325, 0.13], [-0.13, 0.26], [0.13, 0.26], [0.325, 0.13]] : [[-0.26, 0.26], [0, 0.26], [0.26, 0.26]]; for (const [x, w] of cut) o.box(x, 0.022, OUT - d, w - 0.02, 0.036, 0.126, TONE[(k++ * 7 + (r() * 2 | 0)) % 4]); }); },
    // Pale stones with a paw pressed into each, left and right, on the way to the door.
    steps_paw(THREE, o, a, b, r) { along(a, b, 0.5, (d, n) => { const q = n % 2 ? 1 : -1, x = q * 0.115, z = OUT - d, turn = -q * 0.12, c = Math.cos(turn), s = Math.sin(turn), pad = (u, v, w, h) => o.cyl(x + c * u + s * v, 0.044, z - s * u + c * v, w * 0.86, w, 0.012, 0xe39a86, { seg: 9, ry: turn, scale: [1, 1, h] }); o.lathe([[0.235, 0], [0.225, 0.03], [0.195, 0.042], [0.001, 0.042]], n % 2 ? 0xfaeacf : 0xf5dfc4, x, 0, z, { seg: 14, ry: r() * 6 }); pad(0, 0.055, 0.085, 0.8); for (const [u, v] of [[-0.115, -0.025], [-0.043, -0.1], [0.043, -0.1], [0.115, -0.025]]) pad(u, v, 0.036, 1.15); }); },
  };
  const along = (a, b, step, f) => { const n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) f(a + (b - a) * (k + 0.5) / n, k); };

  // ---- the ways in one can choose ---- (kind 'gate' of js/hall-yard-plan.js, and its WAYS) in the gap at z, front toward +z. o lies in the light, plain does not.
  // One walks through every one of them: nothing is in the way (Hall.yard.WAY) below 1.95 m, where the name plate is read through it, and what stands
  // there keeps to the ends of the fence, which nobody walks through anyway (blocks of js/hall-garden-land.js): 0.17 at most behind it, where things may stand,
  // and 0.34 before it. k: the colours of the house, so that the gate goes with it.
  const HOUSED = { roof: TINT.roof, second: TINT.second, door: TINT.door, dark: TINT.dark };
  // The same thing on either side; turn: a little toward whoever comes
  function pairOf(THREE, o, make, x, z, turn, scale) {
    for (const q of [-1, 1]) { const s = H.sculpt(THREE), c = new THREE.Color(); make(s, q); const g = s.geometry(), a = g.attributes.color; let k = 0; o.add(g, null, q * x, 0, z, { ry: -q * turn, scale, paint: () => c.fromBufferAttribute(a, k++) }); }
  }
  const GATES = {
    none() {},
    arch(THREE, o, plain, z) { arch(THREE, o, plain, z, true); },
    // Two posts under a small roof, and a door on either side that stands open.
    gate_wood(THREE, o, plain, z, k) {
      const W = 0.5, lean = 0.24, c = Math.cos(lean), s = Math.sin(lean);
      for (const q of [-1, 1]) {
        const x = q * 0.725; o.box(x, 1.02, z, 0.125, 2.04, 0.125, WOOD); o.box(x, 0.05, z, 0.19, 0.1, 0.19, 0xd8bd98); o.box(q * 0.61, 1.965, z, 0.05, 0.2, 0.07, BARK, { rz: q * 0.75 });
        const leaf = (u, y, w, h, d, color, out = 0) => o.box(q * (0.75 + (u + 0.02) * c) + q * s * out, y, z + 0.155 + (u + 0.02) * s + out * c, w, h, d, color, { ry: -q * lean });
        for (let i = 0; i < 4; i++) leaf((i + 0.5) * W / 4, 0.5 + (i % 3 ? 0.03 : 0), W / 4 - 0.012, 0.8 + (i % 3 ? 0.06 : 0), 0.035, k.door); for (const y of [0.24, 0.74]) leaf(W / 2, y, W, 0.06, 0.03, k.dark, 0.026);
        const u = W / 2 + 0.02; heart(THREE, o, q * (0.75 + u * c + 0.021 * s), 0.49, z + 0.155 + u * s + 0.021 * c, 0.062, CREAM, { ry: -q * lean });
      }
      o.box(0, 2.07, z, 1.68, 0.1, 0.13, BARK);
      for (const q of [-1, 1]) for (let i = 0; i < 2; i++) o.box(0, 2.255 - i * 0.075, z + q * (0.075 + i * 0.14), 1.8 + i * 0.03, 0.045, 0.175, i ? k.second : k.roof, { rx: q * 0.46 });
      o.cyl(0, 2.3, z, 0.05, 0.05, 1.84, k.roof, { rz: Q, seg: 8 });
    },
    // As before the houses of Jeju: two stone posts with holes for three poles. All of them are down, which means there: come in, somebody is at home.
    gate_jeongnang(THREE, o, plain, z) {
      const HOLES = [0.3, 0.55, 0.8], POLE = [0xc18a52, 0xd39d62, 0xb67d48], x = 0.695;
      for (const q of [-1, 1]) {
        o.lathe([[0.158, 0], [0.155, 0.12], [0.145, 0.9], [0.11, 1], [0.001, 1.02]], q < 0 ? 0x978c84 : 0x8d827b, q * x, 0, z, { seg: 7, ry: q });
        for (const y of HOLES) { o.cyl(q * (x - 0.138), y, z, 0.058, 0.058, 0.03, 0x5d5552, { rz: Q, seg: 9 }); o.cyl(q * x, y, z + 0.139, 0.05, 0.05, 0.03, 0x5d5552, { rx: Q, seg: 9 }); }
        for (const [u, d, w] of [[0.13, 0.1, 0.075], [-0.02, 0.15, 0.06]]) o.add(lump(THREE), GREEN[w > 0.07 ? 0 : 1], q * (x + u), 0.04, z + d, { scale: [w, w, w * 0.8] });
      }
      HOLES.forEach((y, i) => {
        const a = [x - 0.02, y, z + 0.16], b = [1.96 - i * 0.12, 0.05, z + 0.21 + i * 0.055]; o.tube([a, a.map((v, j) => (v + b[j]) / 2 - (j === 1 ? 0.012 : 0)), b], 0.042, POLE[i], { along: 3, seg: 7 }); for (const q of [a, b]) o.ball(q[0], q[1], q[2], 0.02, 0.042, 0.042, 0xf0cf9a, { seg: 7 });
      });
    },
    // The stone grandfathers who have always stood before the gates of Jeju, with the face they have there (hareubang_mini of js/hall-atelier-things5.js).
    gate_hareubang(THREE, o, plain, z) {
      const TONE = [0xaaa29b, 0x958d87, 0xb8b0a8], L = TONE[2], r = rng(19), rough = { paint: () => TONE[r() < 0.3 ? 1 : 0] };
      pairOf(THREE, o, (s, q) => {
        const bit = (d, x, y, z1, a, b, c, dye, how = {}) => s.add(lump(THREE, d), dye, x, y, z1, { ...how, scale: [a, b, c] });
        s.lathe([[0.108, 0], [0.118, 0.022], [0.115, 0.108], [0.09, 0.187], [0.07, 0.21]], null, 0, 0, 0, { seg: 12, ...rough }); s.ball(0, 0.268, 0, 0.097, 0.094, 0.09, null, { seg: 12, ...rough });
        s.lathe([[0.118, 0.308], [0.124, 0.323], [0.112, 0.338], [0.09, 0.345], [0.079, 0.388], [0.047, 0.412], [0.001, 0.42]], TONE[1], 0, 0, 0, { seg: 12 });
        for (const e of [-1, 1]) { bit(1, e * 0.036, 0.28, 0.077, 0.023, 0.023, 0.019, L); bit(1, e * 0.036, 0.28, 0.095, 0.0125, 0.0148, 0.0055, 0x5e5856); bit(0, e * 0.063, 0.251, 0.069, 0.017, 0.012, 0.012, 0xf0a593); }
        bit(1, 0, 0.255, 0.09, 0.018, 0.024, 0.019, L); bit(1, -q * 0.043, 0.15, 0.09, 0.048, 0.022, 0.03, L, { rz: -q * 0.25 }); bit(1, q * 0.043, 0.1, 0.1, 0.048, 0.022, 0.03, L, { rz: q * 0.25 });
      }, 0.765, z - 0.04, 0.14, [1.74, 2.35, 1.74]);
      // A tangerine somebody has left one of them.
      o.ball(1.02, 0.055, z + 0.15, 0.06, 0.054, 0.06, 0xffa552, { seg: 9 }); o.add(lump(THREE), GREEN[0], 1.035, 0.115, z + 0.15, { rz: 0.4, scale: [0.045, 0.012, 0.024] });
    },
    // A lantern on a post on either side, with a small roof in the colour of the house's. Where their light is: Hall.yardLamps.
    gate_lamps(THREE, o, plain, z, k) {
      pairOf(THREE, o, s => {
        s.lathe([[0.15, 0], [0.145, 0.06], [0.09, 0.1], [0.001, 0.11]], 0xd8bd98, 0, 0, 0, { seg: 10 }); s.cyl(0, 0.62, 0, 0.038, 0.046, 1.08, WOOD, { seg: 8 }); s.cyl(0, 1.17, 0, 0.1, 0.055, 0.06, BARK, { seg: 10 });
        for (let i = 0; i < 4; i++) { const t = (i + 0.5) * Q; s.box(Math.cos(t) * 0.105, 1.32, Math.sin(t) * 0.105, 0.022, 0.25, 0.022, BARK, { ry: t }); }
        s.lathe([[0.1, 1.435], [0.175, 1.43], [0.17, 1.46], [0.06, 1.55], [0.001, 1.565]], k.roof, 0, 0, 0, { seg: 10 }); s.add(lump(THREE), k.second, 0, 1.585, 0, { scale: [0.034, 0.034, 0.034] });
        for (let i = 0; i < 5; i++) { const t = i * 2.2 + 0.4; s.add(lump(THREE), GREEN[i % 3], Math.cos(t) * 0.11, 0.09, Math.sin(t) * 0.1, { scale: [0.07, 0.06, 0.06] }); }
        for (const [t, c] of [[0.5, 0xff9ec4], [2, 0xfffaf0], [3.5, 0xffd76e]]) flower(THREE, s, c, 0xf4a83c, Math.cos(t) * 0.12, 0.155, 0.075, 0.046, 0);
      }, 0.77, z, 0, [1, 1, 1]);
      for (const q of [-1, 1]) plain.ball(q * 0.77, 1.315, z, 0.088, 0.108, 0.088, 0xfffbe6, { seg: 10 });
    },
  };

  // (GATES[key].whole: something joins its two sides, so piece() leaves them where they are.)
  H.villageHomes.kit = { FENCES, STEPS, GATES, HOUSED, pairOf, walk, posts, spans, along, board, flower, thick, lump, OUT };
  // One metre of a fence or of a path, by itself, for its picture in the shop: along x, front toward +z, standing on y 0. Of the ways in all there is, but its two
  // sides nearer to one another where nothing joins them, or they would be too small to be recognized.
  function piece(THREE, key) {
    const s = H.sculpt(THREE), g = new THREE.Group(); let m = null;
    if (Object.hasOwn(GATES, key) && key !== 'none') { GATES[key](THREE, s, s, 0, { roof: 0xf08a72, second: 0xf7b09c, door: 0x8fcbb8, dark: 0x74b09d }); m = s.mesh(); if (!/^(arch|gate_wood)$/.test(key) && !GATES[key].whole) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * 0.4); } }
    else if (FENCES[key]) { FENCES[key](THREE, s, [[-0.5, OUT], [0.5, OUT]], rng(41)); m = s.mesh(); } else if (STEPS[key]) { STEPS[key](THREE, s, OUT - 0.5, OUT + 0.5, rng(41)); m = s.mesh(); m.rotation.y = -Q; } else return null;
    g.add(m); return g;
  }

  // ---- an empty lot ---- stitches in its corners, no more
  function empty(THREE, s) {
    const stitch = (o, x, z, turn, w = 0.24) => o.add(new THREE.PlaneGeometry(w, 0.062).rotateX(-Q), CREAM, x, 0.02, z, { ry: turn }), z0 = OUT - 0.12, z1 = OUT - YARD.d + 0.12;
    for (const q of [-1, 1]) for (const [z, e] of [[z0, -1], [z1, 1]]) { const x = q * (A - 0.08); for (let n = 0; n < 3; n++) { stitch(s.free, x - q * (0.36 + n * 0.38), z, 0); stitch(s.free, x, z + e * (0.36 + n * 0.38), Q); } stitch(s.free, x - q * 0.1, z + e * 0.1, -q * e * Q / 2, 0.2); }
    // While it may be chosen: a seedling in a stitched ring, in the middle of where the yard would be.
    const z = OUT - 1.7, o = s.choose; for (let n = 0; n < 12; n++) { const t = n * TAU / 12; stitch(o, Math.sin(t) * 0.62, z + Math.cos(t) * 0.62, t, 0.2); }
    o.lathe([[0.3, 0], [0.24, 0.07], [0.12, 0.11], [0, 0.12]], 0xc79a68, 0, 0, z, { seg: 14 }); o.cyl(0, 0.24, z, 0.022, 0.028, 0.28, GREEN[0], { seg: 6 }); for (const q of [-1, 1]) o.add(lump(THREE, 1), GREEN[q > 0 ? 1 : 2], q * 0.15, 0.43, z, { rz: q * 0.5, scale: [0.165, 0.04, 0.09] });
    for (const [x, y, d, r] of [[-0.44, 0.66, 0.1, 0.085], [0.42, 0.84, -0.12, 0.105], [0.08, 1.06, 0.16, 0.075]]) for (const [w, h] of [[r, r * 0.3], [r * 0.3, r]]) s.star.add(new THREE.OctahedronGeometry(1, 0), 0xffe27a, x, y, z + d, { scale: [w, h, r * 0.3] });
  }

  // ---- my arch ---- over the gap of my fence, and a sprout on top of it: high enough to read the name plate through it from the street. Made round the middle of the house, like all the rest
  const ARCH = { R: GAP + 0.05, up: 1.5, bend: 0.86 };
  // light: of a third as many triangles, for there may be ten of them
  function arch(THREE, o, plain, z, light = false) {
    const r = rng(77), { R, up, bend } = ARCH; for (const q of [-1, 1]) o.cyl(q * R, up / 2, z, 0.04, 0.05, up, WOOD, { seg: light ? 6 : 8 });
    o.tube(Array.from({ length: 9 }, (_, i) => [Math.cos(Math.PI * i / 8) * R, up + Math.sin(Math.PI * i / 8) * R * bend, z]), 0.04, WOOD, light ? { seg: 5, along: 12 } : { seg: 7, along: 18 });
    const PETAL = [0xffb3c7, 0xfffaf0, 0xffd76e, 0xf49a86, 0xcdb6ee], n = 31, long = up * 2 + Math.PI * R * 0.93, flower = (d, c, x, y, z, w, h, e) => (light ? plain.add(new THREE.ConeGeometry(1, 1, d ? 8 : 3, 1, true).translate(0, 0.5, 0).rotateX(e * Q), c, x, y, z, { scale: [w, w, h] }) : plain.add(new THREE.OctahedronGeometry(1, d), c, x, y, z, { scale: [w, w, h] }));
    const spot = m => { if (m < up) return [-R, m]; if (m > long - up) return [R, long - m]; const a = Math.PI * (1 - (m - up) / (long - up * 2)); return [Math.cos(a) * R, up + Math.sin(a) * R * bend]; };
    for (let i = 0; i < n; i++) {
      const [x, y] = spot((0.06 + 0.88 * i / (n - 1)) * long); o.add(light ? new THREE.SphereGeometry(1, 6, 4).rotateX(i * 1.3).rotateZ(i * 0.8) : new THREE.IcosahedronGeometry(1, 1), GREEN[i % 3], x + (r() - 0.5) * 0.05, y, z + (i % 2 ? 0.03 : -0.03), { scale: [0.105, 0.09, 0.095] });
      for (const e of [-1, 1]) { const fx = x + (r() - 0.5) * 0.11, fy = y + (r() - 0.5) * 0.08; flower(1, PETAL[(i + (e > 0 ? 2 : 0)) % 5], fx, fy, z + e * 0.112, 0.062, 0.035, e); flower(0, 0xf4a83c, fx, fy, z + e * 0.145, 0.02, 0.012, e); }
    }
  }
  function sprout(THREE, o, z) {
    const top = ARCH.up + ARCH.R * ARCH.bend; o.cyl(0, top + 0.09, z, 0.022, 0.03, 0.16, GREEN[0], { seg: 7 }); for (const q of [-1, 1]) o.ball(q * 0.14, top + 0.19, z, 0.16, 0.045, 0.085, GREEN[q > 0 ? 1 : 2], { seg: 12, rz: q * 0.42 });
  }

  // ==================== what is written ==================== a plate for each house, and two small pictures. In pixels
  const SHEET = { w: 1024, h: 832 }, CELL = { w: 512, h: 128 }, plateAt = i => [i % 2 * CELL.w, Math.floor(i / 2) * CELL.h, CELL.w, CELL.h], CELLS = { badge: [0, 640, 192, 192], shadow: [192, 640, 116, 192] };
  // A flat shape round (0, 0), w × h metres, that shows a cell of the sheet.
  function shown(s, geo, w, h, [cx, cy, cw, ch], x, y, z, kind) {
    const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (cx + 1 + (p.getX(i) / w + 0.5) * (cw - 2)) / SHEET.w, 1 - (cy + 1 + (0.5 - p.getY(i) / h) * (ch - 2)) / SHEET.h);
    geo.translate(x, y, z); s.words.push([geo, kind]);
  }

  // A colour as the shader has them.
  const glsl = (THREE, c) => `vec3(${new THREE.Color(c).toArray().map(v => v.toFixed(4)).join(', ')})`;

  // ==================== all of it ====================
  // building: the same, house by house, a generator that returns homes in the end (js/hall-garden-land.js, for photos).
  function build(all) { for (const steps = building(all); ;) { const k = steps.next(); if (k.done) return k.value; } }
  function* building({ THREE, tools: T, root, village, reduced }) {
    const lots = LOTS.slice(0, N), places = lots.map(lot => V.home(lot)), FADE = 0.28, GROW = 1.1, state = lots.map(() => ''), inside = lots.map(() => false), four = () => ({ value: lots.map(() => new THREE.Vector4()) });
    // a: the house has given way · its light · somebody is in · its plate is blank.   b: it is there · it is free · it may be chosen · it is at rest
    const a = four(), b = four(), mine = { value: new THREE.Vector4(0, 0, 0, 1) }, up = { value: new THREE.Vector2() }, air = { value: new THREE.Vector2(-1, 0) }, lit = { value: 0 }, veil = { value: new THREE.Vector3(1, 1, 1) }, my = { value: new THREE.Vector3(0, -50, 0) }, time = { value: 0 };
    // paint: the PAINTS of each lot, one after the other; front: how much of its fence, of its stones and of its way in is there; up: of the arch that only I see, and of the sprout
    const chosen = lots.map(() => ({})), paint = { value: lots.flatMap((_, i) => paints(i).map(c => new THREE.Vector3(...new THREE.Color(c).toArray()))) }, front = { value: lots.map(() => new THREE.Vector3(1, 1, 1)) };
    // lot: where its gap is, and sine and cosine of its turn; deep: how much further back than at first its ground reaches, how far that is, and how far back the
    // fence has been made, as long as that is further than it is to be seen (0: it is all there). ground: { now, made, to, from, t } in metres
    const lot = { value: lots.map(l => new THREE.Vector4(l.x, l.z, Math.sin(l.yaw), Math.cos(l.yaw))) }, deep = { value: lots.map(() => new THREE.Vector3(0, YARD.d, 0)) }, ground = lots.map(() => ({ now: YARD.d, made: YARD.d, to: YARD.d, from: YARD.d, t: 1 }));
    // (places: where each house would be at size 0, which everything is made from; boxes, below: where it is now.)
    const reaches = i => { const k = ground[i], on = k.now - YARD.d, { at, c, s } = boxes[i]; at.x = places[i].x - s * on; at.z = places[i].z - c * on; deep.value[i].set(k.now === YARD.d ? 0 : k.now - YARD.d, k.now, k.made > k.now ? k.made : 0); };
    const C = new THREE.Color(), sheaf = () => ({ pos: [], col: [], part: [], index: [] }), all = sheaf();
    // part: which lot, what it is, and where on the sheet (or in the yard) it is; below -8: nowhere, but which of its PAINTS it has: then
    // its colour is only the light on it
    const take = ({ pos, col, part, index }, g, i, kind, flat, slots) => { const p = g.attributes.position, c = g.attributes.color, u = g.attributes.uv, base = pos.length / 3; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); const slot = slots ? slots[k] : 0, m = slot ? 1 / PALE : 1; if (flat) col.push(1, 1, 1); else col.push(c.getX(k) * m, c.getY(k) * m, c.getZ(k) * m); part.push(i, kind, ...(flat ? [u.getX(k), u.getY(k)] : [-9, slot])); } for (const k of g.index ? g.index.array : p.array.keys()) if (g.index || k < p.count) index.push(base + k); };
    // Put in its place first, then lit: the sun comes from the same side for all of them.
    const PALE = 0.25;
    function lay(to, s, kind, i, at, sun) {
      if (s.empty) return; const o = T.pair(), g = s.geometry(), c = g.attributes.color, slots = []; let k = 0;
      (sun ? o.lit : o.plain).add(g, null, at.x, 0, at.z, { ry: at.yaw, paint: () => { const slot = slotOf(C.fromBufferAttribute(c, k++).getHex()); slots.push(slot); return slot ? C.setRGB(PALE, PALE, PALE, THREE.LinearSRGBColorSpace) : C; } });
      const m = o.mesh(); take(to, m.geometry, i, kind, false, slots); m.geometry.dispose();
    }
    for (let i = 0; i < lots.length; i++) {
      yield; const at = places[i], s = { words: [] }, WHAT = [['lit', SOLID, 1], ['plain', SOLID], ['light', LIGHT], ['people', PEOPLE], ['shut', SHUT, 1], ['free', FREE], ['choose', CHOOSE, 1], ['star', STAR]]; for (const [name] of WHAT) s[name] = H.sculpt(THREE);
      house(THREE, s, i); yard(THREE, s); empty(THREE, s); for (const [name, kind, sun] of WHAT) lay(all, s[name], kind, i, at, sun);
      for (const [g, kind] of s.words) { g.rotateY(at.yaw); g.translate(at.x, 0, at.z); take(all, g, i, kind, true); g.dispose(); }
    }
    yield;
    { const o = H.sculpt(THREE), plain = H.sculpt(THREE), at = { x: 0, z: 0, yaw: 0 }; const leaf = H.sculpt(THREE); arch(THREE, o, plain, OUT); sprout(THREE, leaf, OUT); lay(all, o, MINE, 0, at, 1); lay(all, plain, MINE, 0, at); lay(all, leaf, SPROUT, 0, at, 1); }
    const body = T.own(new THREE.BufferGeometry()); body.setAttribute('position', new THREE.Float32BufferAttribute(all.pos, 3)); body.setAttribute('color', new THREE.Float32BufferAttribute(all.col, 3)); body.setAttribute('part', new THREE.Float32BufferAttribute(all.part, 4)); body.setIndex(all.index);

    // ---- the fences, the stones and the ways in ---- edge: what they are made of; stretch: how many corners and how many triangles' ends each lot has room for
    const stands = lots.map(() => ({ fence: null, steps: null, gate: null })), edge = T.own(new THREE.BufferGeometry()), LISTS = [['position', 'pos', 3], ['color', 'col', 3], ['part', 'part', 4]]; let stretch = [0, 0];
    function made(i) {
      const s = H.sculpt(THREE), t = H.sculpt(THREE), o = H.sculpt(THREE), plain = H.sculpt(THREE), to = sheaf(), way = GATES[stands[i].gate]; fence(THREE, s, i, stands[i].fence, ground[i].made); steps(THREE, t, i, stands[i].steps, ground[i].made - YARD.d); lay(to, s, FENCE, i, places[i], 1); lay(to, t, STEP, i, places[i], 1); if (way) { way(THREE, o, plain, OUT, HOUSED); lay(to, o, GATE, i, places[i], 1); lay(to, plain, GATE, i, places[i]); } return to;
    }
    function put(i, to) {
      const [V0, N0] = stretch; for (const [name, list, n] of LISTS) { const q = edge.attributes[name]; q.array.set(to[list], i * V0 * n); q.addUpdateRange(i * V0 * n, to[list].length); q.needsUpdate = true; }
      const q = edge.index; for (let k = 0; k < N0; k++) q.array[i * N0 + k] = k < to.index.length ? to.index[k] + i * V0 : 0; q.addUpdateRange(i * N0, N0); q.needsUpdate = true;
    }
    const FRONT = ['fence', 'steps', 'gate'];
    // Lot i anew. One that needs more room than there is makes it larger for all of them; what the others have is kept as it is.
    const sizeOf = to => [to.pos.length / 3, to.index.length];
    function fresh(i) { const to = made(i), need = sizeOf(to); if (need[0] > stretch[0] || need[1] > stretch[1]) widen(need); put(i, to); }
    function widen(need) {
      const had = stretch, was = {}; for (const [name] of LISTS) was[name] = edge.attributes[name]; const order = edge.index; stretch = need.map((n, k) => Math.max(had[k], Math.ceil(n * 1.1 / 3) * 3)); edge.dispose();
      for (const [name, , n] of LISTS) { const q = new THREE.BufferAttribute(new Float32Array(stretch[0] * n * lots.length), n); if (was[name]) for (let j = 0; j < lots.length; j++) q.array.set(was[name].array.subarray(j * had[0] * n, (j + 1) * had[0] * n), j * stretch[0] * n); edge.setAttribute(name, q); }
      const q = new THREE.BufferAttribute(new Uint32Array(stretch[1] * lots.length), 1); if (order) for (let j = 0; j < lots.length; j++) for (let k = 0; k < had[1]; k++) q.array[j * stretch[1] + k] = order.array[j * had[1] + k] - j * had[0] + j * stretch[0]; edge.setIndex(q);
    }
    // All of them for the first time: not until they are about to be seen. What the owners have chosen is told in between (js/hall-world.js),
    // so that no fence is made that nobody ever sees: that took a third of the time in which one comes in.
    // raising(): the same lot by lot, for photos.
    let raised = false; function raise() { for (const step of raising()); }        // eslint-disable-line no-unused-vars
    function* raising() { if (raised) return; raised = true; const all = []; for (let i = 0; i < lots.length; i++) { for (const part of FRONT) stands[i][part] = chosen[i][part] || null; all.push(made(i)); yield; } const need = all.map(sizeOf); widen([0, 1].map(k => Math.max(...need.map(n => n[k])))); all.forEach((to, i) => put(i, to)); edges.visible = true; }
    const canvas = H.util.canvas(SHEET.w, SHEET.h), g = canvas.getContext('2d'), map = T.own(T.texture(canvas)); let gone = false; map.addEventListener('dispose', () => { gone = true; });
    const num = x => x.toFixed(3);
    const material = T.ownMat('village homes', new THREE.ShaderMaterial({
      uniforms: { a, b, paint, front, lot, deep, mine, up, air, lit, veil, my, time, map: { value: map } }, vertexColors: true,
      vertexShader: `attribute vec4 part; uniform vec4 a[${lots.length}]; uniform vec4 b[${lots.length}]; uniform vec3 paint[${lots.length * PAINTS}]; uniform vec3 front[${lots.length}]; uniform vec4 lot[${lots.length}]; uniform vec3 deep[${lots.length}]; uniform vec4 mine; uniform vec2 up; uniform vec2 air; uniform float time; uniform float lit; uniform vec3 veil;
        varying float shine; varying vec3 tint; varying vec4 at; varying vec4 spot; varying float gone; varying float past; flat varying float far;
        void main() {
          past = -1.; far = 0.;
          int i = int(part.x + .5); vec4 s = a[i], k = b[i]; float kind = part.y; vec3 p = position; tint = color; float no = 1. - k.x; int own = part.z < -8. ? int(part.w + .5) : 0; if (own > 0) tint = min(vec3(1.), color * paint[i * PAINTS + own - 1]);
          if (kind < 3.5) p.xz -= lot[i].zw * deep[i].x;
          if (kind < .5) gone = max(s.x, no);
          else if (kind < 1.5) { gone = max(s.x, no); tint = mix(vec3(.8, .6, .4), mix(color * vec3(.94, .89, 1.), color * vec3(1., 1.13, 1.18), s.z), s.y); }
          else if (kind < 2.5) gone = max(max(s.x, no), 1. - s.z);
          else if (kind < 3.5) gone = max(max(s.x, no), 1. - k.w);
          else if (kind < 4.5) { gone = 1. - (kind > 4.2 ? up.y : up.x); p = vec3(p.x * mine.w + p.z * mine.z + mine.x, p.y, p.z * mine.w - p.x * mine.z + mine.y); }
          else if (kind < 5.5) {
            gone = max(max(no, 1. - (kind > 5.2 ? front[i].z : front[i].x)), kind > 5.2 && p.y > 1.7 && abs(part.x - air.x) < .5 ? air.y : 0.);
            // A fence on its way back: its rear wall is nearer than where it has been made, and of its sides there is what is before that.
            if (kind < 5.2 && deep[i].z > 0.) { float d = -dot(lot[i].zw, p.xz - lot[i].xy), on = step(deep[i].z - ${num(REAR)}, d) * (deep[i].z - deep[i].y); p.xz += lot[i].zw * on; past = d - on - deep[i].y - ${num(REAR)}; }
          }
          else if (kind < 6.5) { gone = no; far = deep[i].y; if (part.w > 1.) p.xz -= lot[i].zw * deep[i].x; }
          else if (kind < 7.5) gone = 1. - k.y;
          else if (kind > 9.5) { gone = max(no, 1. - front[i].y); past = -dot(lot[i].zw, p.xz - lot[i].xy) - deep[i].y + ${num(YARD.d - OUT + F)}; }
          else { gone = 1. - k.z; float beat = sin(time * 2.6 + part.x * 1.7); if (kind < 8.5) { p.y *= 1. + .07 * beat; tint *= 1. + .1 * beat; } else gone = max(gone, .5 + .5 * sin(time * 3.1 + position.y * 23. + part.x)); }
          shine = 0.;
          if (lit > 0. && kind < 3.5) {
            float late = mod(part.x * 7. + .5, 10.); late = floor(late) / 9. * ${LATE}; float on = smoothstep(late, late + ${RISE}, lit);
            if (kind < .5) shine = part.z > -8. ? .8 * on * s.y * smoothstep(.12, .3, 1. - veil.g) : 0.;
            else if (kind < 1.5) { shine = on * s.y; tint = mix(tint, mix(${glsl(THREE, HONEY)}, ${glsl(THREE, BRIGHT)}, s.z), shine); }
            else if (kind < 2.5) shine = on;
            else if (own == 6) { shine = on; tint = mix(tint, ${glsl(THREE, HEART)}, shine); }
          }
          at = vec4(part.zw, step(-8., part.z), kind < .5 ? s.w : 0.); if (far > 0. && part.w > 1.) at.y += deep[i].x; vec4 eye = modelViewMatrix * vec4(p, 1.);
          spot = vec4((modelMatrix * vec4(p, 1.)).xyz, kind); if (kind < 5.5 || (kind > 6.5 && kind < 9.5)) gone = max(gone, 1. - smoothstep(1.2, 1.9, -eye.z)); gl_Position = projectionMatrix * eye;
        }`.replaceAll('PAINTS', PAINTS),
      fragmentShader: `uniform sampler2D map; uniform vec3 my; uniform vec3 veil; varying float shine; varying vec3 tint; varying vec4 at; varying vec4 spot; varying float gone; varying float past; flat varying float far;
        float two(vec2 q) { q = floor(q); return fract(q.x * .5 + q.y * q.y * .75); }
        float dots(vec2 q) { q = mod(floor(q), 4.); return two(q * .5) * .25 + two(q) + .03125; }
        float wave(vec2 q) { return sin(q.x * 3.1 + sin(q.y * 2.3) * 1.3) * sin(q.y * 2.7 + sin(q.x * 1.9) * 1.7); }
        void main() {
          float off = gone, kind = spot.w; vec3 c = tint;
          // Of the fence and the way in: what stands before my doll.
          if (kind > 3.5 && kind < 5.5 && spot.y > .06) { vec3 way = my - cameraPosition, to = spot.xyz - cameraPosition; float t = dot(to, way) / max(dot(way, way), .01); if (t > .02 && t < .96) off = max(off, 1. - smoothstep(.62, .88, length(to - way * t) / t)); }
          if (past > 0. || dots(gl_FragCoord.xy) < off) discard;
          // The ground of a yard: grass all over. Where something can be planted is shown while one plants (land.showPlots): soil lying there all the time spoilt it for furniture.
          if (kind > 5.5 && kind < 6.5) {
            float house = far - ${num(YARD.d - OUT)}, w = wave(at.xy * 1.4 + spot.xz), fine = wave(at.xy * 9. + spot.zx); c = mix(vec3(.54, .72, .26), vec3(.62, .79, .33), smoothstep(-.1, .25, w)); c = mix(vec3(.80, .70, .42), c, max(smoothstep(.3, .62, abs(at.x) + w * .1), smoothstep(house - ${num(F)}, house, at.y))); c *= 1. + .035 * fine;
            vec2 off2 = max(abs(at.xy - vec2(0., house)) - vec2(${num(HW)}, ${num(HD)}), 0.); c *= mix(.8, 1., smoothstep(.0, .3, min(${num(A)} - abs(at.x), far - at.y))) * mix(.74, 1., smoothstep(-.05, .5, length(off2)));
          } else if (at.z > .5) c = mix(texture2D(map, at.xy).rgb, vec3(1., .955, .871), at.w);
          if (shine > 0. && kind > 1.5 && at.z > .5) c = mix(c, c * c, .75 * shine);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          if (shine > 0.) { vec3 v = gl_FragColor.rgb / veil, w = v / max(1., max(v.r, max(v.g, v.b))); v = kind < .5 ? mix(w, min(v, 1.), .5) : w; gl_FragColor.rgb = mix(gl_FragColor.rgb, v, shine); }
        }`,
    }));
    root.add(new THREE.Mesh(body, material)); const edges = new THREE.Mesh(edge, material); edges.frustumCulled = edges.visible = false; root.add(edges);

    // ---- the plates ---- on[i]: what is written there now { id, name, avatar, face, mine } or { rest } (a sprig) or null; next[i]: what is to come
    const on = lots.map(() => null), next = lots.map(() => undefined), mark = lots.map(() => 0); let people = [], begun = false;
    const FACES = ['#ffd9c9', '#ffe7a8', '#cdeadf', '#e2d6f5'], same = (p, q) => (!p || !q ? p === q : p.rest === q.rest && p.id === q.id && p.name === q.name && p.avatar === q.avatar && p.mine === q.mine);
    const cell = ([x, y, w, h], color, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = color; g.fillRect(x, y, w, h); f(x + w / 2, y + h / 2, x, y); g.restore(); };
    const plate = i => {
      const o = on[i]; cell(plateAt(i), o && o.mine ? '#fff0c4' : PAPER, (mx, my, x) => {
        if (!o) return; if (o.rest) { sprig(mx, my); return; }
        const cx = x + 68; g.save(); g.beginPath(); g.arc(cx, my, 50, 0, TAU); g.fillStyle = FACES[i % 4]; g.fill(); g.clip(); if (o.face) g.drawImage(o.face, cx - 50, my - 50, 100, 100); else { g.fillStyle = INK; P.put(g, { px: 62, lines: [([...o.name][0] || '?').toUpperCase()] }, cx, my); } g.restore();
        g.fillStyle = INK; P.put(g, P.fit(g, o.name, 352, 70, 46, 44), x + 312, my);
      }); map.needsUpdate = true;
    };
    // A twig with leaves, and a small flower in the middle of it.
    function sprig(x, y) {
      g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#8bb866'; g.beginPath(); g.moveTo(x - 92, y + 8); g.quadraticCurveTo(x, y - 14, x + 92, y + 8); g.stroke(); g.fillStyle = '#a5cc7c'; for (const q of [-1, 1]) for (const [u, v, t] of [[46, -16, -0.5], [52, 20, 0.55], [86, -8, -0.35]]) { g.beginPath(); g.ellipse(x + q * u, y + v, 20, 10, q * t, 0, TAU); g.fill(); }
      g.fillStyle = '#ffb9c6'; for (let k = 0; k < 5; k++) { const t = k * TAU / 5 - Q; g.beginPath(); g.arc(x + Math.cos(t) * 14, y + Math.sin(t) * 14 - 2, 11, 0, TAU); g.fill(); } g.fillStyle = '#ffd76e'; g.beginPath(); g.arc(x, y - 2, 9, 0, TAU); g.fill();
    }
    // Somebody else's name (it may be mine, just moved in): the old one fades to paper, the new one comes out of it. The picture is
    // waited for a moment, so that not the letter comes first and then the face.
    function write() {
      lots.forEach((_, i) => {
        const who = state[i] === 'open' || state[i] === 'mine' ? people[i] : null, name = who ? String(who.name || '').replace(/\s+/g, ' ').trim() : '', o = name ? { id: who.id, name, avatar: who.avatar || '', mine: state[i] === 'mine', face: null } : state[i] === 'shut' ? { rest: true } : null;
        if (same(o, next[i] !== undefined ? next[i] : on[i])) return;
        const it = ++mark[i], still = () => !gone && it === mark[i], late = c => { if (!c || !still()) return; o.face = c; if (on[i] === o) { plate(i); homes.busy = true; } };
        const face = o && o.avatar ? P.picture(o.avatar).then(late) : Promise.resolve(), font = name && H.fontReady ? H.fontReady(name).catch(() => {}) : Promise.resolve();
        if (!begun) { on[i] = o; plate(i); font.then(() => { if (still()) { plate(i); homes.busy = true; } }); return; }
        Promise.race([Promise.all([face, font]), new Promise(r => setTimeout(r, 1500))]).then(() => { if (still()) { next[i] = o; homes.busy = true; } });
      });
    }
    cell(CELLS.badge, PAPER, (x, y) => P.doll(g, x, y + 2, 70, '#e98b6d', '#6fae45')); cell(CELLS.shadow, '#ffec9c', (x, y) => P.doll(g, x, y + 30, 74, '#9a6a48')); lots.forEach((_, i) => plate(i));

    const boxes = places.map(at => ({ at: { ...at }, c: Math.cos(at.yaw), s: Math.sin(at.yaw), w: 0.95, z0: -0.68, z1: PLATE.z + 0.05, tall: HOUSE.tall }));
    const hides = (k, eye, me) => Math.hypot(me.x - k.at.x, me.z - k.at.z) < 12 && P.between(k.at, k, eye, me);      // (the camera is never that far from me)
    let choosing = false, home = -1, airy = -1, laid = -1, half = false; const lives = i => state[i] === 'open' || state[i] === 'mine' || state[i] === 'shut';
    // What an owner has chosen: to[i] the colours it is to have. A fence, stones or a way in that are to be others go first: stale() says which.
    const to = lots.map(() => null), stale = (i, part) => stands[i][part] !== (chosen[i][part] || null), known = { fence: FENCES, steps: STEPS, gate: GATES };
    function dye(i, k) { let still = true; to[i].forEach((c, n) => { const v = paint.value[i * PAINTS + n]; if (k >= 1) v.set(c.r, c.g, c.b); else { v.x += (c.r - v.x) * k; v.y += (c.g - v.y) * k; v.z += (c.b - v.z) * k; if (Math.abs(c.r - v.x) + Math.abs(c.g - v.y) + Math.abs(c.b - v.z) > 0.006) still = false; else v.set(c.r, c.g, c.b); } }); if (still) to[i] = null; }
    function rebuild(i) { for (const part of FRONT) stands[i][part] = chosen[i][part] || null; fresh(i); }
    // Where the light of house i is: its two windows (or the hearts in their shutters) and the round one in its door.
    // And of the lanterns beside its way in, which stay where they are when the house gives way.
    function lanterns(i) { const l = lives(i) && H.yardLamps && H.yardLamps[stands[i].gate]; if (!l) return []; const { c, s } = boxes[i], at = places[i]; return l.map(k => ({ ...k, x: at.x + k.x * c + (OUT + k.z) * s, z: at.z - k.x * s + (OUT + k.z) * c })); }
    function lampsOf(i) {
      const { at, c, s } = boxes[i], put = (x, y, z, r, color) => ({ x: at.x + x * c + z * s, y, z: at.z - x * s + z * c, r, color, late: late(i) }), pair = (y, z, r, color) => [-0.6, 0.6].map(x => put(x, y, z, r, color));
      if (!lives(i) || a.value[i].x > 0.5) return []; if (state[i] === 'shut') return pair(0.935, F + 0.09, 0.15, 0x8f6535);
      const color = inside[i] ? BRIGHT : HONEY; return [...pair(0.86, F + 0.05, inside[i] ? 0.45 : 0.38, color), put(0, 0.92, F + 0.1, inside[i] ? 0.3 : 0.25, color)];
    }
    let shown1 = ''; const relight = () => { const now = state.map((k, i) => (!lives(i) || a.value[i].x > 0.5 ? '-' : k === 'shut' ? 's' : inside[i] ? 'i' : 'o') + ((lives(i) && stands[i].gate) || '') + ground[i].now.toFixed(1)).join(); if (now !== shown1) { shown1 = now; homes.lampsNo++; } };
    const homes = {
      lampsNo: 0, lamps: () => boxes.flatMap((_, i) => [...lampsOf(i), ...lanterns(i)]),
      lit(k, over) { lit.value = clamp(Number(k) || 0, 0, 1); veil.value.set(...[0, 1, 2].map(n => clamp(over && over[n] > 0 ? over[n] : 1, 0.2, 1))); },
      busy: true, away: (kind, i = 0) => kind === 'home' && (!b.value[i] || a.value[i].x > 0.5 || b.value[i].x < 0.5),
      lots(list, may) { state.forEach((_, i) => { state[i] = (list && list[i]) || ''; }); choosing = !!may; write(); relight(); homes.busy = true; },
      set(list) { people = list || []; write(); homes.busy = true; },
      style(i, house, soft) {
        if (!lots[i]) return; const h = {}; for (const part of ['roof', 'wall', 'door', ...FRONT]) { const key = house && house[part]; h[part] = typeof key === 'string' && (known[part] ? Object.hasOwn(known[part], key) : H.yard && H.yard.colour(part, key) != null) ? key : null; }
        const was = chosen[i]; if (Object.keys(h).every(part => (was[part] || null) === h[part])) return; chosen[i] = h; to[i] = paints(i, h).map(c => new THREE.Color(c));
        if (!soft || reduced || !begun) { dye(i, 1); if (begun && FRONT.some(part => stale(i, part))) rebuild(i); front.value[i].set(1, 1, 1); } homes.busy = true;
      },
      size(i, n, soft) {
        const k = ground[i]; if (!k) return; const to = V.deep(n); if (k.to === to) return; Object.assign(k, { to, from: k.now, t: 0 }); homes.busy = true;
        if (!soft || reduced || !begun) { k.t = 1; k.now = to; if (k.made !== to) { k.made = to; if (edges.visible) fresh(i); } } else if (to > k.made) { k.made = to; fresh(i); } reaches(i);
      },
      behind(i, eye, spots) { const on = !!boxes[i] && spots.some(q => P.between(boxes[i].at, boxes[i], eye, q)); if (i !== laid || on !== half) { laid = i; half = on; homes.busy = true; } },
      airy(i) { if (i === airy) return; airy = i; if (i >= 0) air.value.x = i; homes.busy = true; },
      inside(list, own) { state.forEach((k, i) => { inside[i] = !!(list && list[i]) || (k === 'mine' && !!own); }); relight(); homes.busy = true; },
      update(eye, me, dt) {
        let moving = false; const first = !begun; begun = true; if (first) try { raise(); } catch (e) { console.error('hall village fences error:', e); } if (me) my.value.set(me.x, 0.62, me.z); else my.value.set(0, -50, 0); if (!reduced) time.value = (time.value + dt) % 1000;
        const go = (s, k, to, over) => { const v = s[k]; if (v === to) return; s[k] = reduced || first ? to : clamp(v + (to > v ? dt : -dt) / over, Math.min(v, to), Math.max(v, to)); moving = true; };
        boxes.forEach((box, i) => {
          const s = a.value[i], k = b.value[i], here = lives(i), lit = here && state[i] !== 'shut';
          go(s, 'x', here && i === laid ? (half ? 0.5 : 0) : here && me && hides(box, eye, me) ? 1 : 0, FADE); go(s, 'y', lit ? 1 : 0, 0.7); go(s, 'z', lit && inside[i] ? 1 : 0, 0.8);
          if (next[i] !== undefined && (s.w === 1 || k.x === 0)) { on[i] = next[i]; next[i] = undefined; plate(i); } go(s, 'w', next[i] !== undefined ? 1 : 0, 0.45);
          // (A new fence is put up when the old one is gone, all of it that has to go.)
          const f = front.value[i], old = FRONT.map(part => stale(i, part)); if (old.some(Boolean) && ['x', 'y', 'z'].every((k, n) => !old[n] || f[k] === 0)) { rebuild(i); moving = true; }
          ['x', 'y', 'z'].forEach((k, n) => go(f, k, stale(i, FRONT[n]) ? 0 : 1, FADE)); if (to[i]) { dye(i, 1 - Math.exp(-dt / 0.13)); moving = true; }
          const e = ground[i]; if (e.t < 1) { e.t = Math.min(1, e.t + dt / GROW); e.now = e.t < 1 ? e.from + (e.to - e.from) * e.t * e.t * (3 - 2 * e.t) : e.to; if (e.t === 1 && e.made !== e.to) { e.made = e.to; fresh(i); } reaches(i); moving = true; }
          go(k, 'x', here ? 1 : 0, 0.9); go(k, 'y', state[i] === 'free' ? 1 : 0, 0.6); go(k, 'z', state[i] === 'free' && choosing ? 1 : 0, 0.6); go(k, 'w', state[i] === 'shut' ? 1 : 0, 0.7);
        });
        const i = state.indexOf('mine'); if (i >= 0 && i !== home) { home = i; const k = boxes[i]; mine.value.set(places[i].x, places[i].z, k.s, k.c); up.value.set(0, 0); }
        const way = i >= 0 ? chosen[i].gate || null : 'none'; go(up.value, 'x', way ? 0 : 1, 0.9); go(up.value, 'y', !way || way === 'arch' ? 1 : 0, 0.9);
        go(air.value, 'y', airy >= 0 ? 1 : 0, FADE); relight(); homes.busy = moving;
      },
      raising,
      bare(yes) {
        if (yes && !worn) { worn = [up.value.clone(), a.value.map(v => [v.z, v.w]), b.value.map(v => [v.y, v.z])]; up.value.set(0, 0); a.value.forEach((v, i) => { v.z = 0; if (on[i] && !on[i].rest) v.w = 1; }); for (const v of b.value) v.y = v.z = 0; }
        else if (!yes && worn) { up.value.copy(worn[0]); a.value.forEach((v, i) => { [v.z, v.w] = worn[1][i]; }); b.value.forEach((v, i) => { [v.y, v.z] = worn[2][i]; }); worn = null; }
      },
      dispose() { gone = true; },
    };
    let worn = null; return homes;
  }
})(window.Hall);
