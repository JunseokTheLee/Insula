// Hall.gardenLand — the ground of "Our Garden" and everything on it that is not
// a plant (2026-12-24): grass, paths, Jeju's walls of black stone, the sea and
// the sky, the hall's white front with its arches, benches, and the gate in the
// main room through which one sees the garden. Needs hall-core.js and
// hall-garden-plan.js (what the garden is and where things are). Used by
// hall-world.js only.
//
// Hall.gardenLand.plan(room, rooms, settings) -> the ground plan, plain numbers, in the shape
//      hall-world.js gives a room (W, D, walls, doors, benches, blocks, seats, catSpots,
//      catWalk …), so that walking, finding a way and sitting work out here as they do
//      indoors. The gates are doors in short walls. pads: those of the mini games that
//      are there (js/hall-garden-pads.js puts them up). arts: the two pictures on easels
//      (js/hall-garden-easels.js); each hangs on a face of its own, in faces but not in walls
//      For an ateliers' village (js/hall-village-plan.js) the same, with its own paths and gates and
//      without the hall; there also village: Hall.village with n, its number, and homes; and lots: [{ n, blocks, nodes, pot,
//      home, size, resize }], what stands on each lot while it is somebody's, and fixed: the blocks without those. resize(size) -> bool: the yard has grown
//      (js/hall-village-plan.js, SIZES); true: blocks and nodes are others now, and whoever keeps them has to read them again
// Hall.gardenLand.grown(plants, gap, benches) -> { blocks, trees, benches, signs }
//      what the plants of a zone add to it: pure, the same list gives everybody the same
//      benches. gap: metres between two of them; benches: those that stand there anyway
// Hall.gardenLand.build({ THREE, p, root, tools, reduced }) -> land
//      p: the plan above; root: the room's group; tools: hall-world.js's own ways of making
//      things; what is made with tools.own is freed with the room
//   land.ready               the sky's pictures have come, or will not
//   land.within(x, z, f, d)  how far back from (x, z), against f, the camera may stand if it
//                            would like to be d away
//   land.open(eye, me, dt)   leaves out the side of the wall the camera at `eye` stands behind, and an easel or a tower that would hide
//                            my doll, which is at `me`
//   land.homes               the houses of the lane (js/hall-garden-homes.js) or of the village
//                            (js/hall-village-homes.js), or null
//   land.lots(states, choosing)   which of the village's lots are somebody's: the free ones, and those that are '' (not known), have neither house nor fence
//   land.furnish(grown)      puts up the benches and signs of grown()
//   land.showPlots(on, { taken, flowerOnly, lot })    the free places to plant: soil in a
//                            stitched ring, and a twinkle over it. lot: in a village, those of this one only
//   land.turf(reach)         grass over the bare earth of the beds: reach(n) = how many metres round plot n it has come, 0: not at all. Each plot has the
//                            earth that is nearer to it than to any other, whatever the reach, give or take a tuft. Only numbers for the shader: every frame if one likes
//   land.less                0 … 1: how much less grass a telephone that cannot keep up is to draw (js/hall-pace.js)
//   land.busy, land.update(dt, camera, me), land.dispose()      me: where my doll is, or null
//   land.sky(state)          the changing sky (js/hall-sky-plan.js; its colours: js/hall-sky-paint.js) over garden and village, with sea, clouds and
//                            ships. Uniforms only, each frame if one likes; null: a clear day
//   land.lamps()             [{ id, x, y, z, r, halo, color, flick }] where there is light already, for js/hall-sky-lamps.js: the arches of the
//                            hall's front and its round windows. In a village none: there the houses have it
//   land.lampsNo             another number whenever lamps() gives something else
//   land.heaps, land.boats   the clouds (js/hall-clouds.js) and the ships and divers (js/hall-ships.js)
//   land.time                seconds, by which the grass nods and the painted clouds go by; may be set (js/hall-backdrop.js)
// Hall.gardenLand.building(…)   the same as build, bit by bit: a generator that rests between two of its steps and returns land in the end
//      For a photo (room.drawn, js/hall-world.js) the plan has the artists, the tree of Christmas and the pads it had then, and
//      nothing is written on the signs under the trees
// Hall.gardenLand.catLand(zone) -> { spots, way, clear, played, stands, lies }     where the cats that live out of doors may be (js/hall-cat.js); from
//      the ground plan alone, the same for everybody, also of a zone one is not in; worked out when it is first asked for
//   spots                    [{ x, z, yaw, kind, sun, open, look, seat, top }]   kind 'bench': seat is one of the plan's seats, x and z the floor before it ·
//                            'look': there is something to see at look { x, y, z, what } · 'path': by the wayside · 'grass'. sun: no crown will ever be
//                            over it; open: there is room to romp. Never on a path, where something can be planted, in a bed or a yard, before a door,
//                            a bench, an easel or a pad, nor in the view of whoever comes in from the hall
//   way(a, b)                the points on the way from a to b, b the last: straight over the grass if it is near, else along the paths; null: none
//   clear(a, b)              nothing stands or grows between the two, and no pad lies there
//   played({ x, z }, r)      that is on a pad (gardenPlan.PADS), or within r metres of its rim: no place for a cat to stop
//   stands(x, z)             somebody as large as a visitor can stay there for a while and is in nobody's way (js/hall-folk.js)
//   lies(x, z, r)            grass where nothing is, grows or can be planted within r metres, off the paths and the pads: a mat fits there (js/hall-picnic.js)
// Hall.gardenLand.open(zone) -> (x, z) => bool       nothing stands there (but for what is planted) and nobody sits, stands or plays there, neither path nor bed: grass may grow a
//      little higher (js/hall-garden-ring.js). In a yard always false
// Hall.gardenLand.lawn(x, z, more = 0) -> [r, g, b]     the colour of the grass at that spot, 0 … 1 (sRGB); more: that much sunnier
// Hall.gardenLand.workshop(settings)     whether the little workshop stands in the garden (js/hall-workshop-plan.js; gardenPlan.SHOP): said once, before anybody asks
//      for a catLand, since cats and people walk round it. The plan has it by its settings: p.shop; land.shop is its tent (js/hall-workshop-tent.js), or null
//                            (and by these settings also whether the gallery's little house stands in a village, js/hall-draw-room.js: p.gallery, land.gallery)
// Hall.gardenLand.stalls(settings, town) the same for the shops (js/hall-shops-plan.js; gardenPlan.openStalls), in the garden and in the village. The plan has p.shops, those
//      that are there; land.stalls is [{ kind, place, away, model }]: away 0…1, how much is left out before my doll; model: Hall.shopStalls.build's, or null.
//      A photo says by drawn.shops which day's display was in them (js/hall-shops-plan.js, today), and without it they were not there; drawn.town: in the garden there was only that of small things
// Hall.gardenLand.glimpse(tools, item, lit, plain)   the garden as seen through its gate in
//      the main room; item: the gate in that wall. tools.beyond { lit, plain }, where there is one: the garden itself goes into that
//      instead, to be drawn with Hall.skyPaint.beyond (js/hall-sky-paint.js), so that evening comes there too
// At Christmas a tree stands in the middle instead of the flower bed: js/hall-xmas.js
// Hall.gardenLand.GATE       that gate's size: w, spring (where the arch begins), sign (its
//      height), deep, reach (how near one is taken through), berth (how wide others pass)
//
// HOW IT IS DRAWN. One sheet of ground, painted by its shader from a small chart (how
// far each spot is from a path or a bed) and one tile of brushwork, so that edges stay
// clean however near the camera comes. Stones, tufts, little flowers and leaves are
// instanced; the rest is one mesh of baked colours. Nothing casts a shadow or is lit
// while drawing; what moves (grass, water) moves in the shader.
"use strict";
(function (H) {
  const G = H.gardenPlan; if (!G) return;
  const { TAU, clamp, lerp, smooth, forward, turnTo, heading, rng, canvas } = H.util;
  const PI = Math.PI, sizeOf = site => ({ W: site.W || G.W, D: site.D || G.D });      // the garden's ground, or the larger one of a village (js/hall-village-plan.js): never G.W, G.D where it might be a village's
  const GATE = Object.freeze({ w: 2.2, spring: 1.85, sign: 3.52, deep: 2.6, reach: 1.25, berth: 1.32 }), SIDE = Object.freeze({ ...GATE, w: 1.9, spring: 1.6, sign: 2.98 });
  const FRONT = { L: 15.4, h: 4.3, deep: 3.4, arch: 4.7 };      // the hall's front; arch: how far to each side its other two are
  const ARCH = Object.freeze({ ...GATE, w: 2.7, spring: 1.7, sign: 3.53, side: true }), ARCH_TINT = [0, 3];      // those two lead into two artists' rooms (js/hall-garden-plan.js, THE WAY TO THE ARTISTS' ROOMS); the colour of each
  // In the first zone, where one goes in and out, the middle arch is plainly the hall's own: larger than the two into the artists' rooms, as far as the guards
  // before it and the roof allow, and its name larger, too. Only what one sees: where the doors are, how near one goes in, what a cat keeps clear of
  // (reach, berth, THINGS) are the same in every zone. vine: where flowers hang between the arches; crown: how much higher they lie over the middle one's name;
  // sea: how much larger the picture behind it is; lamps: [height, radius] of the light in the middle one and in the others.
  const FRONTS = [{ main: Object.freeze({ ...GATE, w: 2.6, spring: 2.05, sign: 3.81, small: 1.12 }), arch: Object.freeze({ ...ARCH, w: 2.1, spring: 1.45, sign: 3, small: 0.92 }), vine: 2.45, crown: 0.28, sea: 1.2, lamps: [[2.65, 2], [2.15, 1.55]] },
    { main: GATE, arch: ARCH, vine: 2.25, crown: 0, sea: 1, lamps: [[2.5, 1.7], [2.5, 1.9]] }], frontOf = n => FRONTS[n === 1 ? 0 : 1];
  const VERGE = 5.5;                                           // metres of even ground beyond the stone walls: the camera may stand there
  const PAD = 0.038, GAP = 0.76;                                // cushions and places of a bench, as in hall-world.js
  H.gardenLand = { plan, grown, build, building, glimpse, GATE, catLand, workshop, stalls, open, lawn: (x, z, more = 0) => grass(clamp(sunny(x, z) + more, 0, 1)) };

  // ==================== the plan ====================
  const on = (w, u, d) => ({ x: w.x + w.r.x * u - w.f.x * d, z: w.z + w.r.z * u - w.f.z * d });
  const face = (x, z, yaw, L, h) => { const f = forward(yaw); return { x, z, yaw, L, h, f, r: { x: -f.z, z: f.x }, items: [] }; };
  // Benches stand square to the garden, like those indoors. dir: which way one looks from it: 0 the sea, 1 right, 2 the hall, 3 left.
  const YAW = [0, -PI / 2, PI, PI / 2];
  function bench(id, x, z, dir, n) {
    const yaw = YAW[dir], f = forward(yaw), side = dir % 2 === 1, w = n * GAP + 0.1;
    return { kind: 'bench', id, x, z, yaw, w, d: 0.5, block: { x, z, w: side ? 0.5 : w, d: side ? w : 0.5 },
      seats: Array.from({ length: n }, (_, k) => { const u = (k - (n - 1) / 2) * GAP; return { id: id + k, x: x - f.z * u, z: z + f.x * u, yaw, y: H.SEAT_Y, top: H.SEAT_Y + PAD }; }) };
  }
  // Those that are there from the first day: before the sea, and by the round place in the middle.
  const BENCHES = [['s', 0, -14.95, 2, 3], ['c', 3.3, 0, 3, 3]];
  // Below a grown big tree, by its plot's number: the bench's middle and the way it looks, the sign beside it.
  const SHADE = { 1: { x: -6.13, z: -0.2, dir: 1, sign: [-6.15, 1.42] }, 2: { x: 13.2, z: -10.02, dir: 2, sign: [11.55, -10.12] }, 3: { x: -12.5, z: -11.42, dir: 2, sign: [-10.85, -11.52] } };
  // What else stands about: [kind, x, z, radius]. Before the hall all of it is at the piers and beyond the outer two: the ways into its three arches
  // are as wide as the arches.
  const THINGS = [['bed', 0, 0, 0.92], ['guard', -1.74, 15.2, 0.36], ['guard', 1.74, 15.2, 0.36],
    ['tub', -2.68, 15.45, 0.34], ['tub', 2.68, 15.45, 0.34], ['tub', -8.75, 15.3, 0.34], ['tub', 8.75, 15.3, 0.34],
    ['rock', -16.7, -13.9, 0.62], ['rock', -15.7, -14.7, 0.42], ['rock', 16.75, 14.1, 0.6], ['rock', 15.85, 14.95, 0.38], ['rock', 6.2, -14.75, 0.5],
    ['rock', -8.4, -14.7, 0.55], ['rock', -9.35, -14.95, 0.36], ['rock', 16.9, -5.4, 0.45], ['rock', -16.9, -8.4, 0.5],
    ['tower', -16.7, -11.4, 0.72], ['tower', 16.7, 10.6, 0.72]];      // bangsatap, the round heaps of black stone that keep a Jeju village safe: by the walls, and no higher than the line where sea and sky meet
  // Jeongnang, what a Jeju house has for a gate, at the ways to the other zones: two stone posts with three holes each, and
  // three poles. Across the way while it leads nowhere; where it leads on they are drawn out to one side and lie along the
  // stone wall (side: which, the end toward the sea). u, d: where a post stands, to the side and into the garden.
  const POST = { u: 1.36, d: 0.44, r: 0.13, tall: 0.98, holes: [0.28, 0.54, 0.8], long: 1.95 }, seaward = w => (w.f.x > 0 ? -1 : 1);
  function posts(w) {
    const s = seaward(w), m = on(w, s * (POST.u + POST.long / 2), POST.d + 0.02), a = on(w, -s * POST.u, POST.d), b = on(w, s * POST.u, POST.d);
    return [{ ...a, r: POST.r }, { ...b, r: POST.r }, { ...m, w: 0.32, d: POST.long }];
  }

  // The little workshop, as something to walk round.
  const shopBlock = k => ({ x: k.x, z: k.z, w: k.w, d: k.d, c: k.c, s: k.s, shop: true });
  let told = null;                                              // the site's options, as they were said last
  // The little house of the village's gallery (js/hall-draw-plan.js, HOUSE), or null. Everybody has the same options: so for everybody it is there or not.
  const hutOf = () => (told && H.drawRoom && H.drawRoom.hut ? H.drawRoom.hut(told) : null), hutBlock = k => ({ ...shopBlock(k), hut: true });
  // Before its door nobody of the village and no cat stays: a tap on the door is meant for the door.
  const hutFeet = k => [k.stand, ...[1.4, 2.4].map(v => ({ x: k.x + k.s * v, z: k.z + k.c * v }))];
  let shopOn = false; function workshop(settings) { told = settings; shopOn = !!(G.shop && G.SHOP && G.shop(settings, G.SHOP.zone)); }

  // The two shops by the sea, the same way. The rocks that lie where they stand are taken out, and only then.
  function stalls(settings, town) { if (G.openStalls) G.openStalls(settings, town); }
  const stallsOf = zone => (G.stalls ? G.stalls(zone) : []), inTheWay = (places, x, z, r) => places.some(q => gapTo(shopBlock(q), x, z) < r + 0.12);

  // Where the toy behind a pad stands.
  function beyond(k) { const f = forward(k.yaw); return { x: k.x + f.x * G.PAD.toy, z: k.z + f.z * G.PAD.toy }; }

  const TALL = { bed: 0.45, well: 0.62, jar: 0.62, guard: 1.17, tub: 0.95, tower: 1.68, get xmas() { return H.xmas ? H.xmas.TALL : 0; } };      // (js/hall-xmas.js and js/hall-commons-plan.js come later than this file: js/hall-open.js)

  // ---- the ateliers' village (js/hall-village-plan.js) ----
  // In the middle of its green a low stone well with a jar beside it, as every village of Jeju had where the water comes up; a bench there
  // and one before the sea.
  const V = H.village || null, FENCE = 0.06, SIDE_BY = { u: 0.34, r: 0.59 };      // FENCE: half as thick as one walks round it
  const SMALL = { bush: 0.25, tree: 0.19 };      // how wide a bush and a tree are in a yard, where they are smaller (Hall.plants.fit): one gets past them to the ground beside the house
  const VBENCHES = [['s', 0, -14.95, 2, 3], ['c', 3.3, 0.6, 3, 3]];
  // (None of it on the ground a yard may reach one day: V.DEEP.)
  const TOWERS = [[18.85, 5.35], [-18.85, -17.85]], VTHINGS = [['well', 0, 0.6, 0.72], ['jar', -0.98, 0.98, 0.24], ...TOWERS.map(([x, z]) => ['tower', x, z, 0.72]),
    ['rock', 19.05, -17.9, 0.6], ['rock', 18.1, -18.35, 0.4], ['rock', -19.1, 8.3, 0.6], ['rock', -19.35, 9.35, 0.4], ['rock', 4.9, -18.05, 0.5], ['rock', 5.75, -18.3, 0.32], ['rock', -17.5, -18.3, 0.42], ['rock', -19.2, -3.9, 0.45]];
  // What stands on a lot as long as somebody lives there: the house, and the fence round it with its gap. nodes: where one turns on the way
  // round it, in, and past the door to either side of the house. SIDE_BY: how thick the house is there, half as much and half as long as it is.
  // resize(size): the fence reaches as far back as a yard of that size; true if that is another than before (then blocks and nodes are new ones, and
  // the house, which is always right before the back of the fence, is further in: home and pot say where). home.first: where it was at size 0, by which it is known.
  function lotOf(k, i) {
    const { YARD, HOUSE } = V, a = YARD.w / 2, g = YARD.gap / 2 + FENCE, at = (u, d) => V.at(k, u, d), home = V.home(k), out = 0.44;
    const rail = (u0, d0, u1, d1, r = FENCE) => { const p = at(u0, d0), q = at(u1, d1); return { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, a: p, b: q, r }; };
    const sized = (d, h = HOUSE.d, on = h - HOUSE.d) => ({
      blocks: [rail(-SIDE_BY.u, h, SIDE_BY.u, h, SIDE_BY.r), rail(-a, 0, -g, 0), rail(g, 0, a, 0), rail(-a, 0, -a, d), rail(a, 0, a, d), rail(-a, d, a, d)],
      nodes: [at(-a - out, -out), at(a + out, -out), at(-a - out, d + out), at(a + out, d + out), at(0, -0.6), at(0, 0.6), ...[-1, 1].flatMap(q => [at(q * 0.73, 2.35 + on), at(q * 0.92, 3.18 + on), at(q * 1.6, h)])],
    }), it = { n: k.n, i, state: '', size: 0, home: { i, lot: k.n, ...home, first: { x: home.x, z: home.z }, person: null }, pot: { kind: 'house', x: home.x, z: home.z, r: home.r, tall: HOUSE.tall }, ...sized(YARD.d),
      resize(size) { const s = V.SIZES && V.SIZES[size] ? size : 0; if (s === it.size) return false; it.size = s; Object.assign(it, sized(V.deep(s), V.houseAt(s))); const { x, z } = V.home(k, s); Object.assign(it.home, { x, z }); Object.assign(it.pot, { x, z }); return true; } };
    return it;
  }
  // On somebody's ground or right before it: m metres round all that the yard may be one day, whatever it is now (js/hall-village-plan.js: THE GROUND BEHIND
  // EVERY LOT IS KEPT FREE). So it is the same for everybody, and no blade stands in what somebody puts there later.
  const LARGEST = V ? V.DEEP || V.YARD.d : 0, REACH = V ? Math.hypot(V.YARD.w / 2, LARGEST) + 0.1 : 0;
  const onOne = (k, x, z, m) => { const ex = x - k.x, ez = z - k.z, far = REACH + 1.5 * Math.max(0, m); if (ex * ex + ez * ez > far * far) return false; const c = Math.cos(k.yaw), s = Math.sin(k.yaw), u = c * (x - k.x) - s * (z - k.z), d = -s * (x - k.x) - c * (z - k.z); return Math.abs(u) < V.YARD.w / 2 + m && d > -m && d < LARGEST + m; }, onLot = (x, z, m) => V.LOTS.some(k => onOne(k, x, z, m));

  function plan(room, rooms = [], settings = {}) {
    const { drawn } = room, n = G.zoneOf(room.id) || 1, trade = !drawn ? stallsOf(n) : drawn.shops && H.shopsPlan && H.shopStalls && H.shopStalls.build ? H.shopsPlan.at(n, n > 100 || !!drawn.town) : [], zone = k => rooms.find(r => r.kind === 'garden' && G.zoneOf(r.id) === k), looks = frontOf(n), main = rooms.find(r => r.kind === 'main'), doors = [], { site } = groundOf(n, trade), { W, D } = sizeOf(site), wares = () => ({ settings, day: (drawn && drawn.shops) || (H.today || H.shopsPlan.today)() });
    const wall = (name, yaw, L, h, to, size, tint) => {
      const at = site.GATES[name], w = face(at.x, at.z, yaw, L, h); w.gate = name;
      if (to) { const it = { kind: 'gate', u: 0, wall: w, room: to, tint, ...size }; w.items.push(it); doors.push(it); }
      return w;
    };
    if (site.village) return villagePlan(room, n, zone, wall, doors, drawn ? (drawn.gallery && H.drawRoom && H.drawRoom.PLACE) || null : hutOf(), drawn ? null : rooms.find(r => r.kind === 'gallery'), trade, trade.length ? wares() : null);
    const walls = [wall('hall', PI, FRONT.L, FRONT.h, main, looks.main, 1), wall('next', -PI / 2, 2.6, 2.9, zone(n + 1), SIDE, 2), wall('back', PI / 2, 2.6, 2.9, zone(n > 1 ? n - 1 : 101), SIDE, 4)];      // (the first zone's left gate leads to the ateliers' village, once there is one)
    // In the first zone the arches to either side are doors, too, and beside each stands a picture. The hall's own
    // door stays the first in the list: whoever comes in from anywhere else begins there.
    const at = Date.now(), turn = H.turn ? H.turn(at) : 0, artists = drawn ? drawn.artists : n === 1 ? G.artists(rooms, turn) : [];
    artists.forEach((to, i) => { const w = walls[0], it = { kind: 'gate', u: (i ? -1 : 1) * FRONT.arch, wall: w, room: to, tint: ARCH_TINT[i], ...looks.arch }; w.items.push(it); doors.push(it); });      // (that wall is seen from the sea: its right is where x is below 0)
    const faces = walls.slice(), arts = H.gardenEasels ? H.gardenEasels.place(faces, artists, turn, H.today ? H.today(at) : 0) : [];
    const xmas = !!H.xmas && (drawn ? drawn.xmas : H.xmas.stands(settings, n)), stuff = xmas ? [['xmas', 0, 0, H.xmas.BLOCK], ...THINGS.slice(1)] : THINGS;      // (the bed is the first of them)
    const benches = BENCHES.map(b => bench(...b)), pots = stuff.map(([kind, x, z, r]) => ({ kind, x, z, r, tall: TALL[kind] || r }));
    // no: a rock's number, by which it is turned and coloured: those that stay look as they always did. cleared: where nothing grew by lot because of those taken out.
    let no = 0; const cleared = []; if (trade.length) for (let i = 0; i < pots.length; i++) { const k = pots[i]; if (k.kind !== 'rock') continue; k.no = no++; if (inTheWay(trade, k.x, k.z, k.r)) { cleared.push({ x: k.x, z: k.z, r: k.r }); pots.splice(i--, 1); } }
    const p = { W, D, room, walls, islands: [], faces, arts, doors, windows: [], intro: null, benches, rugs: [], pots, pads: (drawn ? G.PADS.filter(k => drawn.pads.includes(k.key)) : G.pads ? G.pads(settings, n) : []).map(k => ({ ...k, toy: beyond(k) })), seats: benches.flatMap(b => b.seats) };
    // The lane (js/hall-garden-plan.js): its houses are walked round from the first moment, whoever may live there.
    const lane = G.lane && !drawn ? G.lane(settings, n) : null, signs = lane ? [lane.fork, lane.more] : []; p.lane = lane; p.homes = (lane ? lane.homes : []).map((k, i) => ({ i, ...k, person: null }));
    pots.push(...p.homes.map(k => ({ kind: 'house', x: k.x, z: k.z, r: k.r, tall: 2.5, home: k })));
    p.shop = !G.shop ? null : drawn ? (drawn.shop && G.SHOP && n === G.SHOP.zone ? G.SHOP : null) : G.shop(settings, n);
    p.shops = trade; if (trade.length) { p.cleared = cleared; p.trade = wares(); }
    p.blocks = [...signs.map(k => ({ x: k.x, z: k.z, r: k.r })), ...(p.shop ? [shopBlock(p.shop)] : []), ...trade.map(q => ({ ...shopBlock(q), stall: q.kind })), ...benches.map(b => b.block), ...walls.filter(w => w.gate !== 'hall' && w.items.length).flatMap(posts), ...arts.map(it => ({ x: it.wall.x, z: it.wall.z, r: G.EASEL.r })), ...pots.map(k => ({ x: k.x, z: k.z, r: k.r })), ...p.pads.map(k => ({ ...k.toy, r: G.PAD.block }))];
    return Object.assign(p, places(n, trade));
  }
  // No hall, no beds, no pads. To the right one goes back to the garden, or to the village before this one; to the left on to the next.
  // hut: the gallery's little house, if there is one; inside: its first room, if one can go in; trade: the shops that stand here, wares: what is in them.
  function villagePlan(room, n, zone, wall, doors, hut = null, inside = null, trade = [], wares = null) {
    const { W, D } = sizeOf(groundOf(n, trade).site), walls = [wall('next', -PI / 2, 2.6, 2.9, zone(n > 101 ? n - 1 : 1), SIDE, 2), wall('back', PI / 2, 2.6, 2.9, zone(n + 1), SIDE, 4)];
    const benches = VBENCHES.map(b => bench(...b)), pots = VTHINGS.map(([kind, x, z, r]) => ({ kind, x, z, r, tall: TALL[kind] || r })), lots = V.LOTS.map(lotOf), homes = lots.map(k => k.home);
    const fixed = [...benches.map(b => b.block), ...walls.filter(w => w.items.length).flatMap(posts), ...pots.map(k => ({ x: k.x, z: k.z, r: k.r })), ...(hut ? [hutBlock(hut)] : []), ...trade.map(q => ({ ...shopBlock(q), stall: q.kind }))];
    return Object.assign({ shops: trade, ...(wares ? { trade: wares } : {}), gallery: hut ? { ...hut, door: inside ? H.drawRoom.doorOf(inside) : null } : null, W, D, room, walls, islands: [], faces: walls.slice(), arts: [], doors, windows: [], intro: null, benches, rugs: [], pots, pads: [], seats: benches.flatMap(b => b.seats), lane: null, lots, homes, village: { ...V, n: V.of(n), homes },
      fixed, blocks: fixed }, places(n, trade));                                    // (what stands on the lots comes with world.setLots)
  }

  // ---- how far a spot is from things ----
  function toLine(x, z, a, b) { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? clamp(((x - a.x) * dx + (z - a.z) * dz) / l, 0, 1) : 0; return Math.hypot(a.x + dx * t - x, a.z + dz * t - z); }
  // Metres from the nearest path's edge, and from the nearest bed's; below 0 on it.
  const SITE = Object.freeze({ village: false, hall: true, PATHS: G.PATHS, ROUNDS: G.ROUNDS, BEDS: G.BEDS, GATES: G.GATES, PLOTS: G.PLOTS });       // (the garden's own, should an older hall-garden-plan.js still be the one that answers)
  const grounds = new Map();
  // The ground of a zone: what is on it (site: gardenPlan.site), its paths as lines, how far a spot is from them. sold: the shops that stand there ([]: none).
  function groundOf(zone, sold = stallsOf(zone)) {
    const site = G.site ? G.site(zone, sold) : SITE, shop = shopOn && zone === G.SHOP.zone ? G.SHOP : null, trade = sold, hut = site.village ? hutOf() : null, key = `${site.village ? 'town' : 'garden'} ${trade.map(q => q.kind)}${shop ? ' workshop' : ''}${hut ? ' gallery' : ''}`; if (grounds.has(key)) return grounds.get(key);
    const lines = site.PATHS.map(l => G.curve(l));
    // (asked some ten thousand times: what is surely further off than the nearest so far is not worked out)
    const pieces = lines.flatMap(l => l.slice(1).map((b, i) => { const a = l[i]; return { a, b, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: Math.hypot(b.x - a.x, b.z - a.z) / 2 + G.WIDE / 2 }; }));
    function offPath(x, z) { let d = 99; for (const q of pieces) { const ex = x - q.x, ez = z - q.z, most = d + q.r + 1e-6; if (ex * ex + ez * ez < most * most) d = Math.min(d, toLine(x, z, q.a, q.b) - G.WIDE / 2); } for (const r of site.ROUNDS) d = Math.min(d, Math.hypot(x - r.x, z - r.z) - r.r); return site.hall ? Math.min(d, G.offYard(x, z)) : d; }
    const it = { site, shop, trade, hut, lines, offPath, offBed: site.BEDS.length ? offBed : () => 99, known: null }; grounds.set(key, it); return it;
  }
  function offBed(x, z) { let d = 99; for (const b of G.BEDS) d = Math.min(d, (Math.hypot((x - b.x) / G.BED.rx, (z - b.z) / G.BED.rz) - 1) * G.BED.rz); return d; }
  const gapTo = (b, x, z) => (b.c != null ? Math.hypot(Math.max(0, Math.abs(b.c * (x - b.x) - b.s * (z - b.z)) - b.w / 2), Math.max(0, Math.abs(b.s * (x - b.x) + b.c * (z - b.z)) - b.d / 2)) : b.a ? toLine(x, z, b.a, b.b) - b.r : b.r ? Math.hypot(x - b.x, z - b.z) - b.r : Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2)));

  // Where a cat lies down and where it strolls. Worked out once, for a garden in which everything that can grow has
  // grown: the same for everybody whatever is planted, and never in the middle of somebody's flowers.
  const LANE = G.LANE ? [G.LANE.mine, ...G.LANE.homes, G.LANE.fork, G.LANE.more] : [];       // always, whether there is a lane at the moment or not
  // (And as if every place on the village's common ground had been taken: js/hall-commons-plan.js.)
  const commons = () => (H.commons ? H.commons.SPOTS : []).map(q => ({ x: q.x, z: q.z, r: q.size === 'large' ? 0.95 : 0.34 }));
  function around(land) {
    const { site, shop, trade, hut } = land, town = site.village, { W, D } = sizeOf(site);
    const fixed = town ? VBENCHES.map(b => bench(...b)) : [...BENCHES.map(b => bench(...b)), ...Object.entries(SHADE).map(([n, s]) => bench('t' + n, s.x, s.z, s.dir, 3))];
    const arches = [['next', -PI / 2], ['back', PI / 2]].flatMap(([k, yaw]) => posts(face(site.GATES[k].x, site.GATES[k].z, yaw, 2.6, 2.9)));
    const stuff = town ? [...fixed.map(b => b.block), ...VTHINGS.map(([, x, z, r]) => ({ x, z, r })), ...arches, ...V.LOTS.flatMap((k, i) => { const l = lotOf(k, i); l.resize(V.SIZES ? V.SIZES.length - 1 : 0); return l.blocks; }), ...commons(), ...(hut ? [hutBlock(hut)] : []), ...trade.map(shopBlock)] : [...fixed.map(b => b.block), ...G.EASELS.map(q => ({ x: q.x, z: q.z, r: G.EASEL.r })), ...THINGS.map(([, x, z, r]) => ({ x, z, r })).filter(k => !inTheWay(trade, k.x, k.z, k.r)), ...arches, ...Object.values(SHADE).map(s => ({ x: s.sign[0], z: s.sign[1], r: 0.2 })), ...LANE.map(({ x, z, r }) => ({ x, z, r })), ...(shop ? [shopBlock(shop)] : []), ...trade.map(shopBlock)];
    const feet = fixed.flatMap(b => b.seats).map(q => { const f = forward(q.yaw); return { x: q.x + f.x * 0.75, z: q.z + f.z * 0.75 }; }).concat(town ? V.LOTS.map(k => V.at(k, 0, -0.9)) : G.EASELS.map(G.standAt), LANE.map(k => k.stand), LANE.map(k => ({ x: k.x + Math.sin(k.yaw) * (k.r + 0.9), z: k.z + Math.cos(k.yaw) * (k.r + 0.9) })), shop ? [shop.stand, shop.back] : [], trade.map(q => q.stand), hut ? hutFeet(hut) : []), gates = [...Object.values(site.GATES), ...(site.hall ? [-1, 1].map(k => ({ x: k * FRONT.arch, z: D / 2 })) : [])];
    const free = (x, z, r) => Math.abs(x) < W / 2 - r - 0.2 && Math.abs(z) < D / 2 - r - 0.2 && stuff.every(b => gapTo(b, x, z) > r + 0.02) && !(town && onLot(x, z, r)) && site.PLOTS.every(q => Math.hypot(q.x - x, q.z - z) > Math.max(G.ROOM[q.size].block, 0.25) + r);
    return { fixed, stuff, feet, gates, free };
  }
  function open(zone) {
    const land = groundOf(zone); if (land.open) return land.open; const { offPath, offBed } = land, { W, D } = sizeOf(land.site), { feet, stuff } = around(land), pads = land.site.village ? [] : G.PADS.flatMap(k => [{ x: k.x, z: k.z, r: G.PAD.r }, { ...beyond(k), r: G.PAD.block }]);
    return (land.open = (x, z) => Math.abs(x) < W / 2 - 0.25 && Math.abs(z) < D / 2 - 0.25 && !(land.site.village && onLot(x, z, 0.05)) && stuff.every(b => gapTo(b, x, z) > 0.05) && offBed(x, z) > 0.05 && offPath(x, z) > 0.05 && pads.every(k => Math.hypot(k.x - x, k.z - z) > k.r + 0.08) && feet.every(q => Math.hypot(q.x - x, q.z - z) > 0.3));
  }
  function places(zone, sold) {
    const land = groundOf(zone, sold), { lines, offPath, offBed } = land, { W, D } = sizeOf(land.site);
    if (!land.known) {
      const { stuff, feet, gates, free } = around(land), seen = [];
      for (let x = 1 - W / 2; x <= W / 2 - 1; x += 0.5) for (let z = 1 - D / 2; z <= D / 2 - 1; z += 0.5) {
        if (gates.some(q => Math.hypot(q.x - x, q.z - z) < 2.6) || !free(x, z, H.BODY_R + 0.04) || feet.some(q => Math.hypot(q.x - x, q.z - z) < 0.75) || offBed(x, z) < 0.3) continue;
        const off = offPath(x, z); if (off < 0.45) continue;           // (last: it takes the longest to find out)
        // Best beside something: a bench, a rock, the edge of a bed, the foot of the wall — but where it is seen from a path.
        const by = Math.min(...stuff.map(b => gapTo(b, x, z))), wall = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
        seen.push({ x, z, good: (by < 0.75 ? 2 : 0) + (offBed(x, z) < 0.7 ? 1.4 : 0) + (wall < 1.2 ? 0.8 : 0) - Math.max(0, off - 1.8) * 0.7 });
      }
      const spots = [];
      while (spots.length < 12) {
        let best = null, most = -99;
        for (const c of seen) { const d = Math.min(9, ...spots.map(q => Math.hypot(q.x - c.x, q.z - c.z))); if (d < 3) continue; const score = c.good + Math.min(7, d) * 0.45; if (score > most) { most = score; best = c; } }
        if (!best) break; spots.push({ x: best.x, z: best.z, yaw: heading(best.x, best.z, best.x * 0.3, best.z * 0.3) });
      }
      // It strolls along the paths, a little to one side of their middle.
      const walk = [];
      for (const l of lines) for (let i = 3; i < l.length - 2; i += 6) {
        const a = l[i], b = l[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, s = (walk.length % 2 ? 1 : -1) * 0.4, x = a.x - (b.z - a.z) / d * s, z = a.z + (b.x - a.x) / d * s;
        if (free(x, z, 0.5) && walk.every(q => Math.hypot(q.x - x, q.z - z) > 1.6)) walk.push({ x, z });
      }
      land.known = { spots, walk };
    }
    const { known } = land; return { catSpots: known.spots.map(q => ({ ...q })), catWalk: known.walk.map(q => ({ ...q })) };
  }

  // What a cat that wants to know everything goes to see: [what it is, x, height, z, how thick it is].
  const SIGHTS = town => (town ? TOWERS.map(([x, z]) => ['tower', x, 0.9, z, 0.72])
    : [...G.EASELS.map(q => ['picture', q.x, 1.1, q.z, G.EASEL.r]), ...G.PADS.map(k => { const q = beyond(k); return ['toy', q.x, 0.35, q.z, G.PAD.block]; }), ['tower', -16.7, 0.9, -11.4, 0.72], ['tower', 16.7, 0.9, 10.6, 0.72]]);
  // The view from the hall's door over the paths and the bed in the middle to the sea stays as it is.
  const inView = (x, z) => Math.abs(x) < 6.2 && z > 6.8 && z < 12.9;
  function catLand(zone) {
    const land = groundOf(zone); if (land.cats) return land.cats;
    const { site, lines, offPath, offBed } = land, town = site.village, { W, D } = sizeOf(site), { fixed, stuff, feet, gates, free } = around(land), pads = town ? [] : G.PADS, solid = [...stuff, ...pads.map(k => ({ ...beyond(k), r: G.PAD.block }))];
    const room = site.PLOTS.map(q => ({ x: q.x, z: q.z, r: Math.max(G.ROOM[q.size].block, 0.2) })), big = site.PLOTS.filter(q => G.ROOM[q.size].crown > 1).map(q => ({ x: q.x, z: q.z, r: G.ROOM[q.size].crown + 0.2 })), near = (l, x, z, d) => l.some(q => Math.hypot(q.x - x, q.z - z) < d);
    // Where a cat may not tread, a hand's breadth to a square: looked up many thousand times.
    const CELL = 0.1, NX = Math.round(W / CELL), NZ = Math.round(D / CELL), shut = new Uint8Array(NX * NZ);
    const paint = (x, z, r, inside) => { for (let j = Math.max(0, Math.floor((z - r + D / 2) / CELL)); j <= Math.min(NZ - 1, (z + r + D / 2) / CELL); j++) for (let i = Math.max(0, Math.floor((x - r + W / 2) / CELL)); i <= Math.min(NX - 1, (x + r + W / 2) / CELL); i++) if (inside((i + 0.5) * CELL - W / 2, (j + 0.5) * CELL - D / 2)) shut[j * NX + i] = 1; };
    for (const b of solid) paint(b.x, b.z, (b.r || Math.hypot(b.w, b.d) / 2) + (b.a ? Math.hypot(b.a.x - b.b.x, b.a.z - b.b.z) / 2 : 0) + 0.2, (x, z) => gapTo(b, x, z) < 0.16);
    for (const q of room) paint(q.x, q.z, q.r + 0.16, (x, z) => Math.hypot(q.x - x, q.z - z) < q.r + 0.15);
    // Round the pads as well, though one could walk over them: there people play.
    for (const k of pads) paint(k.x, k.z, G.PAD.r + 0.2, (x, z) => Math.hypot(k.x - x, k.z - z) < G.PAD.r + 0.12);
    if (town) for (const k of V.LOTS) { const m = V.at(k, 0, LARGEST / 2); paint(m.x, m.z, Math.hypot(V.YARD.w, LARGEST) / 2 + 0.3, (x, z) => onOne(k, x, z, 0.15)); } else for (const b of site.BEDS) paint(b.x, b.z, G.BED.rx + 0.1, (x, z) => offBed(x, z) < 0.08);
    const walks = (x, z) => Math.abs(x) < W / 2 - 0.3 && Math.abs(z) < D / 2 - 0.3 && !shut[Math.floor((z + D / 2) / CELL) * NX + Math.floor((x + W / 2) / CELL)];
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.16); for (let i = 1; i < n; i++) if (!walks(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n))) return false; return true; };

    // ---- the ways: the middle of the paths, and round the two round places ----
    const nodes = []; for (const l of lines) for (const q of l) if (walks(q.x, q.z) && !near(nodes, q.x, q.z, 0.45)) nodes.push({ x: q.x, z: q.z });
    for (let i = 0; i < 14; i++) { const r = site.ROUNDS[0], a = i * TAU / 14, x = r.x + Math.cos(a) * 1.85, z = r.z + Math.sin(a) * 1.85; if (walks(x, z)) nodes.push({ x, z }); }
    // In a village also along the sea, behind the yards, and past the bench to there: no street leads so far.
    if (town) { const z = 1.8 - D / 2; for (const q of [[-1, -12.9], [-1.9, -13.9], [-1.9, -15.1], [-1.9, -16.2]].map(k => ({ x: k[0], z: k[1] }))) if (walks(q.x, q.z)) nodes.push(q); for (let x = 2 - W / 2; x <= W / 2 - 2; x += 1.2) if (walks(x, z)) nodes.push({ x, z }); }
    const links = nodes.map((a, i) => nodes.flatMap((b, j) => { const d = Math.hypot(a.x - b.x, a.z - b.z); return i !== j && d < 1.5 && clear(a, b) ? [[j, d]] : []; }));
    // The nodes one gets to from a spot: the nearest few with nothing in between.
    function doors(q) { const out = []; for (const [i, d] of nodes.map((k, i) => [i, Math.hypot(k.x - q.x, k.z - q.z)]).filter(k => k[1] < 7).sort((a, b) => a[1] - b[1])) if (clear(q, nodes[i])) { out.push([i, d]); if (out.length > 3) break; } return out; }
    function way(a, b) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < 7 && clear(a, b)) return [{ x: b.x, z: b.z }];
      const n = nodes.length, best = Array(n).fill(Infinity), last = Array(n).fill(Infinity), prev = Array(n).fill(-1), done = Array(n).fill(false); for (const [i, d] of doors(a)) best[i] = d * 1.2; for (const [i, d] of doors(b)) last[i] = d * 1.2;
      let end = -1, total = Infinity;
      for (;;) { let i = -1; for (let j = 0; j < n; j++) if (!done[j] && best[j] < total && (i < 0 || best[j] < best[i])) i = j; if (i < 0) break; done[i] = true; if (best[i] + last[i] < total) { total = best[i] + last[i]; end = i; } for (const [j, d] of links[i]) if (best[i] + d < best[j]) { best[j] = best[i] + d; prev[j] = i; } }
      if (end < 0) return null; const out = [{ x: b.x, z: b.z }]; for (let i = end; i >= 0; i = prev[i]) out.unshift({ x: nodes[i].x, z: nodes[i].z }); return out;
    }

    // ---- the places ----
    const played = (p, r = 0) => near(pads, p.x, p.z, G.PAD.r + r), fits = (x, z) => !(!town && inView(x, z)) && free(x, z, 0.3) && !near(gates, x, z, 2.6) && !near(feet, x, z, 0.8) && !played({ x, z }, 0.4) && offBed(x, z) > 0.2;
    const kind = (x, z) => ({ sun: !big.some(q => Math.hypot(q.x - x, q.z - z) < q.r), open: free(x, z, 0.85) && offBed(x, z) > 0.7 }), spots = [];
    for (const b of fixed) if (b.id[0] !== 't') for (const q of b.seats) { const f = forward(q.yaw), x = q.x + f.x * 0.62, z = q.z + f.z * 0.62; if (doors({ x, z }).length) spots.push({ x, z, yaw: q.yaw, kind: 'bench', sun: true, open: false, look: null, seat: q, top: q.top }); }
    const add = (x, z, kindOf, look, yaw) => { if (!near(spots, x, z, 1.1) && fits(x, z) && offPath(x, z) > 0.22 && doors({ x, z }).length) { spots.push({ x, z, yaw, kind: kindOf, ...kind(x, z), look, seat: null, top: 0 }); return true; } return false; };
    for (const [what, x, y, z, r] of SIGHTS(town)) for (let i = 0, had = 0; i < 36 && had < 2; i++) { const a = (i % 12) * TAU / 12, d = r + 0.75 + 0.35 * Math.floor(i / 12), sx = x + Math.sin(a) * d, sz = z + Math.cos(a) * d; if (add(sx, sz, 'look', { x, y, z, what }, heading(sx, sz, x, z))) had++; }
    // Along the wall on the sea's side: from there one sees the ships.
    for (let x = 5 - W / 2; x <= W / 2 - 5; x += 2.6) add(x, 1.7 - D / 2, 'look', { x: x * 1.6, y: 0.2, z: -60, what: 'sea' }, 0);
    const list = []; for (let x = 1 - W / 2; x <= W / 2 - 1; x += 0.5) for (let z = 1 - D / 2; z <= D / 2 - 1; z += 0.5) list.push({ x, z });
    // By the wayside first, then everywhere else; each as far from the others as there is room, always in the same order.
    const r = rng(zone * 7919 + 17); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    for (const [name, gap, from, to] of [['path', 2.6, 0, 0.62], ['grass', 2.4, 0.5, 3.6]]) for (const q of list) if (walks(q.x, q.z) && !near(spots, q.x, q.z, gap) && (q.off ??= offPath(q.x, q.z)) >= from && q.off < to) add(q.x, q.z, name, null, heading(q.x, q.z, q.x * 0.3, q.z * 0.3));
    // Whether somebody as large as a visitor may stand there for a while and be in nobody's way.
    const stands = (x, z) => fits(x, z) && walks(x, z) && free(x, z, H.BODY_R);
    // Whether something flat can lie there (js/hall-picnic.js): on grass, r metres from all that is or can be there, and from paths and beds.
    // (Nor where the easels come up while there is a water fight: js/hall-water-plan.js, which comes later than this file.)
    const gifts = town && H.commons ? H.commons.SPOTS : [], easels = () => (!town && zone === 1 && H.waterPlan && H.waterPlan.EASELS) || [], lies = (x, z, r = 0) => !(!town && inView(x, z)) && !near(easels(), x, z, r + 0.95) && free(x, z, r) && !near(gates, x, z, 2.5) && !played({ x, z }, r + 0.1) && !near(gifts, x, z, r + 0.75) && !near(feet, x, z, r + 0.3) && offBed(x, z) > r + 0.04 && offPath(x, z) > r;
    return (land.cats = { spots, way, clear, played, stands, lies });
  }

  // ---- what grows ----
  // A seedling and what little comes after it can be stepped over; after that the trunk is as wide as the plant is old.
  function grown(plants, gap = 6, standing = []) {
    const out = { blocks: [], trees: [], benches: [], signs: [] }, taken = standing.slice(), had = new Set();
    for (const plant of (plants || []).slice().sort((a, b) => a.plot - b.plot)) {
      const q = G.at ? G.at(plant) : G.plot(plant.plot); if (!q || had.has(q.n)) continue; had.add(q.n);
      const room = G.ROOM[q.size], k = plant.max > 1 ? clamp((plant.stage - 1) / (plant.max - 1), 0, 1) : 1;
      if (!room.block || !(k >= 0.5)) continue;
      const r = ((q.lot && SMALL[q.size]) || room.block) * (0.4 + 0.6 * k); out.blocks.push({ x: q.x, z: q.z, r });
      if (q.size !== 'bush') out.trees.push({ id: plant.id, x: q.x, z: q.z, r, crown: room.crown * k });
      const s = SHADE[q.n]; if (q.size !== 'big' || k < 1 || !s) continue;
      out.signs.push({ x: s.sign[0], z: s.sign[1], yaw: YAW[s.dir], plant }); out.blocks.push({ x: s.sign[0], z: s.sign[1], r: 0.16 });
      if (taken.some(b => Math.hypot(b.x - s.x, b.z - s.z) < gap)) continue;
      const b = bench('t' + q.n + '-', s.x, s.z, s.dir, 3); b.seed = plant.seed; b.seats.forEach((k1, i) => { k1.id = 't' + q.n + i; });
      out.benches.push(b); out.blocks.push(b.block); taken.push(b);
    }
    return out;
  }

  // ==================== shapes shared by the garden and its gate ====================
  // Nothing here is lit by lamps, so the ground's colours are written down once, for the shader and for what grows on it.
  const GREEN = [[0x79, 0xb8, 0x4e], [0x9a, 0xce, 0x62], [0xc6, 0xe4, 0x7e]];      // shade, plain, sun
  const grass = t => { const [a, b, i] = t < 0.5 ? [0, 1, t * 2] : [1, 2, t * 2 - 1]; return GREEN[a].map((v, k) => lerp(v, GREEN[b][k], clamp(i, 0, 1)) / 255); };
  const BLOOMS = [0xff9ec4, 0xff86b3, 0xffb8d2, 0xfff4ea], LEAVES = [0x86b94c, 0x9ccb5c, 0x74a844, 0xb3d96e];
  function shape(THREE, pts, index) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(index); g.computeVertexNormals(); return g; }
  // A leaf of six triangles, folded a little along its middle, and a flower of five round petals. Both look toward +z.
  const leaf = THREE => shape(THREE, [0, 0.48, -0.05, 0, 0, 0, 0.33, 0.2, 0.08, 0.36, 0.62, 0.09, 0, 1, 0.03, -0.36, 0.62, 0.09, -0.33, 0.2, 0.08], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 1]);
  function bloom(THREE, petals = 5) {
    const pts = [0, 0, 0], index = [];
    for (let i = 0; i < petals; i++) { const t = i * TAU / petals, w = PI / petals, k = 1 + i * 4; for (const [a, r, z] of [[t - w, 0.62, 0.12], [t - w * 0.55, 0.97, 0.22], [t + w * 0.55, 0.97, 0.22], [t + w, 0.62, 0.12]]) pts.push(Math.cos(a) * r, Math.sin(a) * r, z); index.push(0, k, k + 1, 0, k + 1, k + 2, 0, k + 2, k + 3); }
    return shape(THREE, pts, index);
  }
  // Without the triangles below `low`, of something that lies on the ground. geo: not indexed.
  function lying(THREE, geo, low) {
    const y = geo.attributes.position, keep = [], g = new THREE.BufferGeometry(); for (let i = 0; i < y.count; i += 3) if (y.getY(i) + y.getY(i + 1) + y.getY(i + 2) > low * 3) keep.push(i, i + 1, i + 2);
    for (const [name, a] of Object.entries(geo.attributes)) { const n = a.itemSize, out = new Float32Array(keep.length * n); keep.forEach((k, i) => { for (let j = 0; j < n; j++) out[i * n + j] = a.array[k * n + j]; }); g.setAttribute(name, new THREE.BufferAttribute(out, n)); }
    return g;
  }
  // Leaves and flowers along a line on a wall. s: a sculptor; at(t): { x, y, z } for t 0…1; thick: how far they spread.
  // side: ±1 on a wall that looks toward ±x; there they spread along z.
  function vine(THREE, s, at, { n, blooms, thick, seed, size = 1, side = 0 }) {
    const put = (g, c, x, y, out, q, k, o) => s.add(g, c, side ? q.x + side * out : q.x + x, q.y + y, side ? q.z + x : q.z + out, side ? { ...o, rx: 0, ry: side * PI / 2 + (o.rx || 0), scale: Array(3).fill(k) } : { ...o, scale: Array(3).fill(k) });
    const r = rng(seed), L = leaf(THREE), F = bloom(THREE);
    for (let i = 0; i < n; i++) { const q = at(r()), a = r() * TAU, k = Math.sqrt(r()) * thick; put(L, LEAVES[Math.floor(r() * 4)], Math.cos(a) * k, Math.sin(a) * k, 0.02 + r() * 0.08, q, (0.13 + r() * 0.08) * size, { rz: r() * TAU, rx: (r() - 0.5) * 0.7 }); }
    for (let i = 0; i < blooms; i++) {
      const q = at((i + r()) / blooms), a = r() * TAU, k = Math.sqrt(r()) * thick * 0.9, c = BLOOMS[Math.floor(r() * 4)]; let first = true;
      put(F, null, Math.cos(a) * k, Math.sin(a) * k, 0.1 + r() * 0.05, q, (0.085 + r() * 0.045) * size, { rz: r() * TAU, rx: (r() - 0.5) * 0.6, ry: (r() - 0.5) * 0.6, paint: () => { const k1 = first ? 0xffe27a : c; first = false; return k1; } });
    }
  }
  // The line of an arch with its two posts, as a function of 0…1.
  function archLine(u, a, spring, z) {
    const bow = PI * a, all = spring * 2 + bow;
    return t => { const d = t * all; if (d < spring) return { x: u - a, y: d, z }; if (d > spring + bow) return { x: u + a, y: all - d, z }; const b = (d - spring) / bow * PI; return { x: u - Math.cos(b) * a, y: spring + Math.sin(b) * a, z }; };
  }
  // A moulding round an arched opening; gives back its inner line.
  function rim(T, s, u, a, spring, w, deep, colors) {
    const { arch, ribbon } = T, out = arch(a + w, spring, deep), inn = arch(a, spring, deep), foot = arch(a + w, spring, 0);
    s.add(ribbon(out, inn), colors[0], u); s.add(ribbon(foot, out), colors[1], u); return inn;
  }
  // What the page is told of a gate. A wall is not drawn from behind: nothing beyond the gate may be then, either.
  function door(it, inn, aside) { const w = it.wall, f = on(w, it.u, 0); return { id: it.room.id, x: f.x, z: f.z, yaw: turnTo(w.yaw, 0), title: it.room.title, in: inn, aside, reach: it.reach, berth: it.berth, side: !!it.side, get shown() { return !!w.group && w.group.visible; } }; }

  // ---- the gate in the main room ----
  // Behind the opening a little box of garden: grass, a winding path, the sea and an island. Like the rooms behind the
  // other doors it goes on round the corner, where a cat that has walked out is no longer seen.
  function glimpse(T, it, lit, plain) {
    const { THREE } = T, u = it.u, a = it.w / 2, wall = it.wall, sp = it.spring, z0 = -T.thick, z1 = z0 - it.deep, x0 = u - 2.05, x1 = u + 1.3, wide = x1 - x0, cx = (x0 + x1) / 2, h = 3.9, r = rng(77);
    const inn = rim(T, lit, u, a, sp, 0.17, 0.08, [0xfff3dc, 0xf0d2a4]); lit.add(T.ribbon(inn, T.arch(a, sp, z0)), 0xfbe6c4, u);
    // All of the garden itself goes into T.beyond, where there is one: a mesh of its own that has the colours of the changing sky.
    const { lit: grown, plain: air } = T.beyond || { lit, plain };
    const A = new THREE.Color(), B = new THREE.Color(), blend = (c0, c1, k) => A.set(c0).lerp(B.set(c1), clamp(k, 0, 1));
    air.add(new THREE.PlaneGeometry(wide, h - 1.2, 1, 6), null, cx, (h + 1.2) / 2, z1, { paint: (x, y) => blend('#d9f3fb', '#6fc0f3', y / 2.7 + 0.42) });
    const sea = (x, y) => blend('#7fe0dc', '#3aa6dc', y / 0.5 + 0.5); air.add(new THREE.PlaneGeometry(wide, 0.5, 1, 3), null, cx, 1.0, z1 + 0.05, { paint: sea });
    for (const [x, k] of [[x0, 1], [x1, -1]]) { air.add(new THREE.PlaneGeometry(it.deep, h, 1, 6), null, x, h / 2, (z0 + z1) / 2, { ry: k * PI / 2, paint: (q, y) => blend('#d9f3fb', '#6fc0f3', y / 2.7 + 0.2) }); air.add(new THREE.PlaneGeometry(it.deep, 0.5, 1, 3), null, x + k * 0.02, 1.0, (z0 + z1) / 2, { ry: k * PI / 2, paint: sea }); }
    air.add(new THREE.PlaneGeometry(wide, it.deep), 0x77c4f4, cx, h, (z0 + z1) / 2, { rx: PI / 2 });
    // An island on the horizon, clouds, a hedge at the bottom of the garden and a tangerine tree by it.
    for (const [x, w, y] of [[0.36, 0.5, 0.17], [0.05, 0.34, 0.09]]) grown.ball(u + x, 1.25, z1 + 0.02, w, y, 0.015, 0x7fb79a, { seg: 14 });
    for (const [x, y, k] of [[-0.62, 2.55, 1], [-0.25, 2.45, 0.8], [-0.95, 2.44, 0.7], [0.72, 2.95, 0.8], [0.98, 2.88, 0.6]]) air.ball(u + x, y, z1 + 0.06, 0.27 * k, 0.13 * k, 0.03, 0xffffff, { seg: 12 });
    for (let i = 0; i < 9; i++) { const q = 0.32 + r() * 0.14; grown.ball(x0 + (i + 0.5) / 9 * wide, 0.34 + r() * 0.14, z1 + 0.3 + (i % 2) * 0.14, q, q * 0.92, 0.26, [0x8cc152, 0x9ccb5c, 0x82b94c][i % 3], { seg: 14 }); }
    grown.cyl(u - 0.86, 0.55, z1 + 0.85, 0.05, 0.07, 1.1, 0x9a6a3e, { seg: 8 });
    for (const [x, y, z, q] of [[0, 1.42, 0, 0.42], [0.27, 1.22, 0.1, 0.28], [-0.28, 1.25, 0.05, 0.28]]) grown.ball(u - 0.86 + x, y, z1 + 0.85 + z, q, q * 0.92, q, y > 1.4 ? 0x9ccb5c : 0x84b84c, { seg: 14 });
    for (const [x, y, z] of [[-0.3, 1.3, 0.3], [0.05, 1.18, 0.4], [0.33, 1.33, 0.34], [-0.1, 1.52, 0.4], [0.2, 1.62, 0.33], [-0.32, 1.58, 0.25], [0.44, 1.12, 0.22]]) grown.ball(u - 0.86 + x, y, z1 + 0.85 + z, 0.062, 0.058, 0.062, 0xff9a3c, { seg: 8 });
    // Grass with a path that winds away from the threshold.
    air.add(new THREE.PlaneGeometry(wide, it.deep + T.thick, 6, 6), null, cx, 0.002, z1 / 2, { rx: -PI / 2, paint: (x, y) => blend('#a9d86c', '#c9e986', 0.5 + 0.5 * Math.sin(x * 2.1 + y * 1.7)) });
    const left = [], right = [], at = k => u + Math.sin(k * 3.4) * 0.42 * k, half = k => lerp(0.82, 0.34, k), deep = k => lerp(0, z1 + 0.42, k);
    for (let i = 0; i <= 14; i++) { const k = i / 14; left.push([at(k) - half(k), 0.006, deep(k)]); right.push([at(k) + half(k), 0.006, deep(k)]); }
    air.add(T.ribbon(right, left), 0xf6deb2);
    for (let i = 0; i < 16; i++) {
      const k = 0.12 + r() * 0.8, w = half(k) + 0.1 + r() * 0.3, x = at(k) + (i % 2 ? w : -w), z = deep(k), y = 0.12 + r() * 0.1, turn = r() * 6; if (x < x0 + 0.15 || x > x1 - 0.15) continue;
      grown.cyl(x, y / 2, z, 0.008, 0.01, y, 0x7fae48, { seg: 4 }); if (i % 3) T.daisy(grown, x, y, z, 0.07, turn); else grown.ball(x, y + 0.02, z, 0.05, 0.06, 0.05, [0xff9ec4, 0xffd24d, 0xc9a7ee][i % 9 / 3], { seg: 8 });
    }
    // Its outsides, seen when the room is looked at from above.
    const zm = (z0 + z1) / 2 - 0.04, dp = it.deep + 0.08;
    for (const [x, k] of [[x0 - 0.06, -1], [x1 + 0.06, 1]]) plain.add(new THREE.PlaneGeometry(dp, h + 0.3), 0xf3d6ab, x, h / 2 - 0.13, zm, { ry: k * PI / 2 });
    plain.add(new THREE.PlaneGeometry(wide + 0.12, h + 0.3), 0xeecb9a, cx, h / 2 - 0.13, z1 - 0.08, { ry: PI }); plain.add(new THREE.PlaneGeometry(wide + 0.12, dp), 0xfff0d2, cx, h + 0.03, zm, { rx: -PI / 2 });
    vine(THREE, lit, archLine(u, a + 0.2, sp, 0.09), { n: 150, blooms: 46, thick: 0.17, seed: 5 });
    it.door = door(it, on(wall, u, z0 - 0.6), on(wall, x0 + 0.32, z0 - 0.2));
  }

  // ==================== the garden itself ====================
  const here = document.currentScript && document.currentScript.src || location.origin + '/js/';
  const FILES = ['sea.webp', 'sea-front.webp'].map(f => new URL('../hall/' + f + '?v=1', here).href);        // the pictures of the hall's windows (js/hall-window.js)
  const CHART = { beyond: 9, per: 10, far: 1.2 };                // metres beyond the walls, points to the metre, the greatest distance it knows

  // How sunny a spot of grass is, 0…1: broad soft patches.
  const LATTICE = (() => { const r = rng(20); return Array.from({ length: 64 * 64 }, r); })();
  function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), at = (a, b) => LATTICE[(a & 63) + (b & 63) * 64]; return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); }
  const sunny = (x, z) => clamp(0.5 + (noise(x * 0.32 + z * 0.12 + 9, z * 0.34 + 5) - 0.5) * 1.15 + (noise(x * 0.95 + 31, z * 0.95 + 17) - 0.5) * 0.4, 0, 1);
  // Beyond the walls: even for a few metres, then low hills to the sides and behind the hall, and down to the sea in front.
  const heightOf = ({ W, D }) => (x, z) => {
    const o = Math.hypot(Math.max(0, Math.abs(x) - W / 2 - 6.5), Math.max(0, z - D / 2 - 6.5)), up = smooth(o / 15) * (2.7 + 1.1 * Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11)) * smooth((z + D / 2 + 9) / 16);
    return up - 6 * smooth((-z - D / 2 - 4.5) / 7);
  };

  // In one go. (A photo's is put together bit by bit, or the page would stand still for as long as it takes.)
  function build(all) { for (const steps = building(all); ;) { const k = steps.next(); if (k.done) return k.value; } }
  let painted = null;
  function* building({ THREE, p, root, tools: T, reduced }) {
    const { own, ownMat, pair } = T, made = [], time = { value: 0 }, r = rng(4242);
    const add = (mesh, group = root) => { group.add(mesh); return mesh; };
    const shader = (kind, options) => { const m = ownMat(kind, new THREE.ShaderMaterial(options)); made.push(m); return m; };
    let gone = false; const fewer = [], xmas = p.pots.find(k => k.kind === 'xmas'), bed = p.pots.find(k => k.kind === 'bed'), zone = G.zoneOf(p.room.id) || 1, facade = frontOf(zone), trade = p.shops || [], { site, lines } = groundOf(zone, trade), { site: bare, lines: before, offPath, offBed } = groundOf(zone, []), { W, D } = p, height = heightOf(p), wider = (W - G.W) / 2, longer = (D - G.D) / 2, solid = (p.fixed || p.blocks).filter(b => !b.shop);
    // (Where the workshop, the two shops and the gallery's house stand, and on the ways to those, the grass is drawn by lot like everywhere else and taken out afterwards: all the rest stays where it was.)
    const under = [...(p.shop ? [p.shop] : []), ...trade, ...(p.gallery ? [{ ...p.gallery, x: p.gallery.x + p.gallery.s * 1.35, z: p.gallery.z + p.gallery.c * 1.35, w: 0.66, d: 1 }, p.gallery] : [])].map(shopBlock), wild1 = p.cleared ? [...solid, ...p.cleared] : solid, ahead = lines.slice(before.length), rounds = site.ROUNDS.slice(bare.ROUNDS.length);
    const offNew = (x, z) => Math.min(99, ...rounds.map(q => Math.hypot(x - q.x, z - q.z) - q.r), ...ahead.flatMap(l => l.slice(1).map((b, i) => toLine(x, z, l[i], b) - G.WIDE / 2)));
    const kept = list => (under.length ? list.filter(k => k.stays || (under.every(b => gapTo(b, k.x, k.z) > 0.04) && offNew(k.x, k.z) > -0.02)) : list);

    // ---------- the ground ----------
    // The chart: r how far inside a path, g how far inside a bed, b how sunny, a how much light reaches it.
    function chart() {
      const { per, far } = CHART, X = W / 2 + CHART.beyond, Z = D / 2 + CHART.beyond, w = X * 2 * per, h = Z * 2 * per, path = new Float32Array(w * h).fill(-far), bed = new Float32Array(w * h).fill(-far), light = new Float32Array(w * h).fill(1), data = new Uint8Array(w * h * 4);
      const each = (x0, z0, x1, z1, f) => { const a = clamp(Math.floor((x0 + X) * per), 0, w), b = clamp(Math.ceil((x1 + X) * per), 0, w), c = clamp(Math.floor((z0 + Z) * per), 0, h), d = clamp(Math.ceil((z1 + Z) * per), 0, h); for (let j = c; j < d; j++) for (let i = a; i < b; i++) f(j * w + i, (i + 0.5) / per - X, (j + 0.5) / per - Z); };
      const half = G.WIDE / 2, m = half + far;
      const ways = Object.values(site.GATES), on1 = q => { const w = ways.find(k => k.x === q.x && k.z === q.z); return w ? [Math.abs(w.x) === W / 2 ? { x: Math.sign(w.x) * (W / 2 + 3), z: w.z } : { x: w.x, z: 21 }] : []; };
      lines.forEach(l => {
        const line = [...on1(l[0]), ...l, ...on1(l[l.length - 1])];      // out of a gate a path runs on a little
        for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; each(Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m, (n, x, z) => { const d = half - toLine(x, z, a, b); if (d > path[n]) path[n] = d; }); }
      });
      for (const q of site.ROUNDS) each(q.x - q.r - far, q.z - q.r - far, q.x + q.r + far, q.z + q.r + far, (n, x, z) => { path[n] = Math.max(path[n], q.r - Math.hypot(x - q.x, z - q.z)); });
      if (site.hall) each(-G.YARD.x - far, G.YARD.z - far, G.YARD.x + far, D / 2 + 1.5, (n, x, z) => { path[n] = Math.max(path[n], -G.offYard(x, z)); });
      for (const b of site.BEDS) each(b.x - 3.4, b.z - 3.3, b.x + 3.4, b.z + 3.3, (n, x, z) => { bed[n] = Math.max(bed[n], (1 - Math.hypot((x - b.x) / G.BED.rx, (z - b.z) / G.BED.rz)) * G.BED.rz); });
      // Soft shade at the foot of the walls, of benches and of what stands about.
      const dim = (x, z, w2, d2, reach, strength) => each(x - w2 - reach, z - d2 - reach, x + w2 + reach, z + d2 + reach, (n, a, b) => { const g = Math.hypot(Math.max(0, Math.abs(a - x) - w2), Math.max(0, Math.abs(b - z) - d2)); light[n] = Math.min(light[n], 1 - strength * (1 - smooth(g / reach))); });
      for (const s of [-1, 1]) { dim(0, s * (D / 2 + 0.15), W / 2 + 0.5, 0.2, 0.75, 0.32); dim(s * (W / 2 + 0.15), 0, 0.2, D / 2 + 0.5, 0.75, 0.32); }
      for (const k of p.pads) dim(k.x, k.z, G.PAD.r * 0.62, G.PAD.r * 0.62, 0.42, 0.3);
      for (const b of solid) dim(b.x, b.z, b.r ? b.r * 0.7 : b.w / 2, b.r ? b.r * 0.7 : b.d / 2, 0.45, 0.34);
      for (let n = 0, j = 0; j < h; j++) for (let i = 0; i < w; i++, n++) { data[n * 4] = (clamp(path[n] / far, -1, 1) * 0.5 + 0.5) * 255; data[n * 4 + 1] = (clamp(bed[n] / far, -1, 1) * 0.5 + 0.5) * 255; data[n * 4 + 2] = sunny((i + 0.5) / per - X, (j + 0.5) / per - Z) * 255; data[n * 4 + 3] = light[n] * 255; }
      const t = own(new THREE.DataTexture(data, w, h)); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
    }
    // Brushwork that repeats: r blades of grass, g grains and pebbles, b soft clouds. It is painted once: always the same one.
    // (no CanvasTexture: js/hall-world.js empties the canvas of such a one when the room is closed)
    function brush() { const like = T.texture(painted || (painted = paintBrush())), t = own(new THREE.Texture(painted)); t.anisotropy = like.anisotropy; t.needsUpdate = true; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return T.lying ? T.lying(t) : t; }
    function paintBrush() {
      const N = 512, c = canvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), q = rng(8);
      const wrap = (x, y, m, f) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) if (x + a > -m && x + a < N + m && y + b > -m && y + b < N + m) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
      const spot = (rx, ry, turn, fill, x = 0, y = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fill(); };
      g.fillStyle = 'rgb(118,128,0)'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
      for (let i = 0; i < 1700; i++) { const len = 9 + q() * 15, lean = (q() - 0.5) * 10, v = Math.round(84 + q() * 112), w = 1.6 + q() * 1.6; wrap(q() * N, q() * N, 28, () => { g.strokeStyle = `rgba(${v},128,0,.75)`; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(lean * 0.2, -len * 0.6, lean, -len); g.stroke(); }); }
      const blades = g.getImageData(0, 0, N, N), d = blades.data; g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 900; i++) { const s = 1 + q() * 2.4, v = Math.round(70 + q() * 130), turn = q() * 3; wrap(q() * N, q() * N, 8, () => spot(s * 1.3, s, turn, `rgba(${v},${v},${v},.6)`)); }
      for (let i = 0; i < 60; i++) { const s = 4 + q() * 7; wrap(q() * N, q() * N, 18, () => { spot(s * 1.25, s, 0, 'rgba(70,70,70,.5)', 0.8, 1.6); spot(s * 1.2, s * 0.92, 0, 'rgba(224,224,224,.9)'); }); }
      const grains = g.getImageData(0, 0, N, N).data, at = n => (x, y) => LATTICE[((x + n) % n) + ((y + n) % n) * 64], big = at(8), small = at(32);
      const soft = (x, y, s, f) => { const i = Math.floor(x / s), j = Math.floor(y / s), u = smooth(x / s - i), v = smooth(y / s - j); return lerp(lerp(f(i, j), f(i + 1, j), u), lerp(f(i, j + 1), f(i + 1, j + 1), u), v); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i + 1] = grains[i]; d[i + 2] = 255 * (0.62 * soft(x, y, N / 8, big) + 0.38 * soft(x, y, N / 32, small)); }
      g.putImageData(blades, 0, 0); return c;
    }
    const mood = H.skyPaint ? H.skyPaint.uniforms(THREE, site.village ? { bow: -33, sun: -45, moon: -43 } : { bow: 4, sun: -9, moon: -8 }) : null;        // the changing sky: the ground, the sky and the clouds share its numbers. Rainbow, sun and moon stand where one looks first on coming in
    yield; const strokes = brush(); yield; const charted = chart(); yield; const rgb = k => `rgb(${k.map(v => v.toFixed(1)).join()})`, SPAN = (CHART.far * 2).toFixed(1);
    // The flower plots, bed by bed, PER of them in each: x, z, how far the grass has come from there (land.turf).
    const turfed = site.BEDS.map((b, i) => site.PLOTS.filter(q => q.size === 'flower' && site.BEDS.every((o, j) => j === i || Math.hypot(q.x - o.x, q.z - o.z) >= Math.hypot(q.x - b.x, q.z - b.z)))), PER = Math.max(0, ...turfed.map(l => l.length));
    const slots = turfed.flatMap(l => Array.from({ length: PER }, (_, i) => l[i] || null)), turf = new Float32Array(slots.length * 4); slots.forEach((q, i) => turf.set(q ? [q.x, q.z, 0, 0] : [999, 999, 0, 0], i * 4));
    const ground = shader('garden ground', {
      uniforms: { ...(PER && { turf: { value: turf }, beds: { value: Float32Array.from(site.BEDS.flatMap(b => [b.x, b.z])) } }), chart: { value: charted }, brush: { value: strokes }, paved: { value: site.hall ? G.YARD.z : 999 }, ...(mood && { mood: mood.mood }) },       // from where on it is paved
      vertexShader: `varying vec3 at; varying float lit;
        void main() { at = position; lit = clamp(dot(normal, normalize(vec3(-.45, 1., .3))), 0., 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D chart, brush; uniform float paved; ${mood ? 'uniform vec4 mood;' : ''} ${PER ? `uniform vec4 turf[${slots.length}]; uniform vec2 beds[${site.BEDS.length}];` : ''} varying vec3 at; varying float lit;
        vec3 rgb(float r, float g, float b) { return vec3(r, g, b) / 255.; }
        void main() {
          vec2 p = at.xz; vec4 c = texture2D(chart, vec2(p.x / ${(W + CHART.beyond * 2).toFixed(1)}, p.y / ${(D + CHART.beyond * 2).toFixed(1)}) + .5);
          vec3 near = texture2D(brush, p * .36).rgb, wide = texture2D(brush, mat2(.8, .6, -.6, .8) * p * .071).rgb; float away = length(at - cameraPosition), fine = smoothstep(26., 6., away);
          float path = (c.r - .5) * ${SPAN}, bed = (c.g - .5) * ${SPAN}, edge = max(fwidth(path), .012), rim = max(fwidth(bed), .012);
          float sun = clamp(mix(c.b, .5, smoothstep(${W / 2 + 3}., ${W / 2 + 8}., max(abs(p.x), abs(p.y) + ${(W - D) / 2}.))) + (wide.b - .5) * .55, 0., 1.);      // beyond the chart: none of its last points drawn out
          vec3 col = sun < .5 ? mix(${rgb(GREEN[0])}, ${rgb(GREEN[1])}, sun * 2.) : mix(${rgb(GREEN[1])}, ${rgb(GREEN[2])}, sun * 2. - 1.);
          col *= 1. + (near.r - .46) * mix(.16, .46, fine);
          // Earth: soft, a little darker toward its edge, with crumbs.
          bed += (near.b - .5) * .3; vec3 soil = mix(rgb(168., 118., 78.), rgb(196., 146., 100.), near.b) * (1. + (near.g - .5) * .5) * mix(.86, 1., smoothstep(.0, .35, bed));
          // …until grass has come over it, from the plants that are looked after: a ragged edge, tuft by tuft, also half way to one that is not (no sharp line there).
          float bare = 1.; ${PER ? `if (bed > -.2) {
            vec2 q = p + (vec2(near.b, wide.b) - .5) * .3; int b = 0; float least = 1e6, r = 0.;
            for (int i = 0; i < ${site.BEDS.length}; i++) { vec2 v = q - beds[i]; float d = dot(v, v); if (d < least) { least = d; b = i; } } least = 1e6; float all = 0.;
            for (int i = 0; i < ${PER}; i++) { vec4 t = turf[b * ${PER} + i]; float d = distance(q, t.xy), w = exp(-8. * d); least = min(least, d); r += t.z * w; all += w; } r /= max(all, 1e-6);
            if (r > 0.) bare = 1. - smoothstep(-.035 - rim, .035 + rim, r - least + (near.r - .46) * .34 + (near.b - .5) * .2);
          }` : ''}
          col = mix(col, col * .84, smoothstep(-.16, .0, bed) * bare); col = mix(col, soil, smoothstep(-rim, rim, bed) * bare);
          // The path: cream sand with pebbles, blades of grass leaning over its edge.
          path += (near.b - .5) * .26 + (near.r - .46) * .16 * fine; vec3 sand = mix(rgb(238., 211., 164.), rgb(250., 231., 192.), smoothstep(.3, .75, wide.b * .6 + near.b * .4)) * (1. + (near.g - .5) * mix(.08, .26, fine));
          // Before the hall it is paved: flat stones of the cream and honey of its walls, no two alike, sand between them.
          if (p.y > paved && abs(p.x) < YARDX) {
            vec2 q = p * vec2(1.28, 1.42), cell = floor(q), off = q - cell; float one = 9., two = 9.; vec2 mine = cell;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = fract(sin(vec2(dot(cell + g, vec2(127.1, 311.7)), dot(cell + g, vec2(269.5, 183.3)))) * 437.585) * .56 + .22, v = g + h - off; float d = max(abs(v.x), abs(v.y)) * .62 + length(v) * .38; if (d < one) { two = one; one = d; mine = cell + g; } else two = min(two, d); }
            float gap = two - one, soft = fwidth(q.x) * .9, tone = fract(sin(dot(mine, vec2(41.3, 289.1))) * 951.13), far2 = smoothstep(.75, .25, soft);
            vec3 stone2 = mix(mix(rgb(236., 205., 160.), rgb(252., 234., 202.), tone), rgb(226., 205., 184.), step(.8, tone)) * (1. + (near.g - .5) * .16);
            stone2 *= mix(1., 1.05 - .16 * smoothstep(.20, .05, gap), far2);
            sand = mix(sand, mix(sand * vec3(.80, .77, .70), stone2, mix(.72, smoothstep(.035 - soft * .5, .075 + soft * .5, gap), far2)), smoothstep(.02, .22, min(path, p.y - paved)) * smoothstep(.0, .3, YARDX - abs(p.x)));
          }
          sand *= mix(.88, 1., smoothstep(.0, .24, path)); col = mix(col, col * .88, smoothstep(-.12, .0, path)); col = mix(col, sand, smoothstep(-edge, edge, path));
          col *= mix(vec3(.62, .66, .74), vec3(1.), c.a) * mix(.72, 1.03, smoothstep(.55, .92, lit));
          // The haze far off has the colour of the sky down there. The light of the evening is laid over all this later, and reckoned with.
          vec3 haze = rgb(206., 236., 226.), shoal = rgb(120., 214., 218.); ${mood ? 'if (mood.x + mood.y > 0.) { haze = mix(mix(haze, vec3(1., .96, .90), mood.x), vec3(1., .98, 1.), mood.y); shoal = mix(mix(shoal, vec3(1., .86, .86), mood.x), vec3(.72, .78, .98), mood.y); }' : ''}
          col = mix(col, haze, .42 * smoothstep(34., 95., away));
          // Down at the sea: sand, and the edge of the water.
          float low = -at.y + (near.b - .5) * 1.1; col = mix(col, sand, smoothstep(1.7, 2.3, low)); col = mix(col, shoal, smoothstep(4.6, 5.3, low)); col = mix(col, vec3(1.), .8 * smoothstep(4.2, 4.6, low) * smoothstep(5.1, 4.8, low));
          gl_FragColor = sRGBTransferEOTF(vec4(clamp(col, 0., 1.), 1.));
          #include <colorspace_fragment>
        }`.replaceAll('YARDX', G.YARD.x.toFixed(2)),
    });
    {
      const off = more => v => v + (Math.abs(v) > 10 ? Math.sign(v) * more : 0), X = [-64, -54, -46, -40, -35, -31, -28, -26, -24, -21, -10, 0, 10, 21, 24, 26, 28, 31, 35, 40, 46, 54, 64].map(off(wider)), Z = [-28.5, -27.5, -26, -24.5, -23, -21.8, -20.6, -19.5, -10, 0, 10, 20, 22, 24, 26, 28, 31, 35, 40, 47, 56].map(off(longer)), pos = [], nor = [], index = [], v = new THREE.Vector3();
      Z.forEach((z, j) => X.forEach((x, i) => {
        pos.push(x, height(x, z), z); v.set(height(x - 0.5, z) - height(x + 0.5, z), 1, height(x, z - 0.5) - height(x, z + 0.5)).normalize(); nor.push(v.x, v.y, v.z);
        if (i && j) { const b = j * X.length + i, a = b - X.length; index.push(a - 1, b - 1, a, a, b - 1, b); }
      }));
      const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); add(new THREE.Mesh(g, ground));
    }

    // ---------- the sky, the sea, the island ----------
    yield;
    // The picture of sea and sky (js/hall-window.js) stands once round the horizon, four times over; the strip of land in
    // front, straight ahead. Degrees, not metres: however far one walks, the sea stays far away.
    // The painted clouds go by with the wind, melting here and gathering there; where one of the clouds that change their
    // shape floats (js/hall-clouds.js) they give way to clear sky. thin: for a phone that cannot keep up (js/hall-pace.js) they only go by. At times a ship or a diver: js/hall-ships.js.
    const Ships = H.ships, Sky = H.skyPaint || null, boats = Ships ? Ships.create({ THREE, reach: [-46, 46], clear: 6, low: [0.95, 1.6], size: 5.2, speed: 0.95, first: 9 }) : null, thin = { value: (T.spare && T.spare.thin) || 0 }, heaps = H.clouds ? H.clouds.create({ THREE, brush: strokes, time, reduced, shader, own, mood, thin }) : null;
    const GAPS = heaps ? heaps.spots.length : 0;
    const blank = () => { const t = own(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)); t.needsUpdate = true; return t; };
    const sky = shader('garden sky', {
      uniforms: { sea: { value: blank() }, land: { value: blank() }, here: { value: 0 }, coast: { value: 0 }, brush: { value: strokes }, ...(GAPS && { gaps: { value: heaps.spots } }), ...(boats && boats.uniforms), ...mood, time, thin }, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * .99999, p.w); }',
      fragmentShader: `uniform sampler2D sea, land, brush; uniform float here, coast, time, thin; varying vec3 way; ${GAPS ? `uniform vec4 gaps[${GAPS}];` : ''}
        ${Ships ? Ships.GLSL : 'vec4 aShip(vec2 at, float time) { return vec4(0.); }'}
        ${Sky ? Sky.GLSL : ''}
        void main() {
          vec3 d = normalize(way); float az = degrees(atan(d.x, -d.z)), up = degrees(asin(clamp(d.y, -1., 1.))), down = max(-up, 0.), row = 7. * log(down * .06 + .12);
          vec3 high = vec3(.27, .60, .93), low = vec3(.71, .89, .98), deep = vec3(.16, .55, .80), shoal = vec3(.36, .82, .84);
          vec3 col = up > 0. ? mix(low, high, smoothstep(0., 46., up)) : mix(deep, shoal, smoothstep(0., 24., down));
          vec2 puff = up > 0. && thin < 1. ? (vec2(texture2D(brush, vec2(az / 90. + time * .0011, up / 60.)).b, texture2D(brush, vec2(az / 90. - time * .0009, up / 60. + .43)).b) - .5) * (1. - thin) : vec2(0.);
          vec2 q = vec2((az + 24.) / 90. + (up > 0. ? time * .0022 + puff.x * .034 : sin(row * 1.7 + time * .6 + az * .35) * .0009 * (1. + down * .2)), up > 0. ? 760. - up * 17.07 + puff.y * 58. * smoothstep(1., 9., up) : 760. + min(down * 17.07 + sin(az * .8 + row * 1.3 - time * .8) * .35 * min(down, 6.), 440.));
          vec3 pic = texture2D(sea, vec2(q.x, 1. - clamp(q.y, 1., 1207.) / 1208.)).rgb; if (up < 0.) pic *= 1. + .07 * sin(row * 2.4 + time * .8 + 1.6 * sin(az * .3 + time * .23));
          if (up > 0. && thin < 1.) {
            // The painting's own blue, without its clouds; then how much of a cloud there is here, and how much of it stays.
            vec3 blue = mix(vec3(.53, .84, 1.), mix(vec3(.45, .775, .97), mix(vec3(.28, .645, .955), vec3(.205, .575, .93), smoothstep(22., 44., up)), smoothstep(9., 22., up)), smoothstep(0., 9., up)) * (1. + (texture2D(brush, mat2(.94, .34, -.34, .94) * vec2(az * .011, up * .045)).b - .5) * .16);
            float gone = smoothstep(.54, .80, texture2D(brush, vec2(az / 180. + time * .0016, up / 104. + time * .0005)).b) * smoothstep(5., 9., up);
            ${GAPS ? `for (int i = 0; i < ${GAPS}; i++) { vec4 g = gaps[i]; float off = az - g.x; off -= 360. * floor(off / 360. + .5); gone = max(gone, smoothstep(1.7, .9, length(vec2(off / g.z, (up - g.y) / g.w)))); }` : ''}
            gone = smoothstep(.44, .53, gone + ((texture2D(brush, vec2(az, up * 1.2) / 45. + time * .0004).b - .5) * 1.1 + (texture2D(brush, vec2(az, up * 1.5) / 15.).b - .5) * .4) * step(.001, gone));      // torn, not faded
            pic = mix(pic, blue, gone * smoothstep(.03, .11, pic.r - blue.r));
          }
          col = mix(col, pic, here * (up > 0. ? 1. - smoothstep(34., 43., up) : 1. - smoothstep(15., 25., down)));
          vec3 haze = vec3(.86, .95, .98);
          ${Sky ? `if (moody()) {
            // How much of a cloud is painted here: what is less blue than the painting's own sky at this height.
            float red = mix(.53, mix(.45, mix(.28, .205, smoothstep(22., 44., up)), smoothstep(9., 22., up)), smoothstep(0., 9., up)), n = (texture2D(brush, mat2(.94, .34, -.34, .94) * vec2(az * .011, up * .045)).b - .5) * smoothstep(180., 160., abs(az)), cloud = smoothstep(.07, .30, pic.r - red) * here * (1. - smoothstep(34., 43., up)), px = fwidth(up);
            if (up > 0.) col = paintSky(col, vec2(az, up), cloud, smoothstep(.76, .92, dot(pic, vec3(.3, .59, .11))), n, px, time);
            else col = paintSea(col, vec2(az, down), row, texture2D(brush, vec2(az * .043, row * .23 - time * .006)).b - .5, time);
            haze = paintAir(haze);
          }` : ''}
          col = mix(col, haze, .5 * exp(-abs(up) * (up > 0. ? .16 : .9)));
          ${Sky ? 'if (orb.w > 0.) { vec4 arc = rainbow(vec2(az, up), texture2D(brush, vec2(az * .02, up * .06)).b - .5); col = mix(col, arc.rgb, arc.a); }' : ''}
          vec2 l = vec2((az + 21.) / 44., up / 4.6); float inside = step(0., l.x) * step(l.x, 1.) * step(l.y, 1.);
          vec4 hill = texture2D(land, vec2(l.x, clamp(abs(l.y) * (up > 0. ? 1. : 3.), 0., 1.))) * coast * inside * (up > 0. ? 1. : .25 * exp(-down * .9));      // below the line: its reflection
          vec4 boat = aShip(vec2(az, up), time); ${Sky ? `if (moody()) {
            hill.rgb = mix(hill.rgb * dayLight(), haze * hill.a, .12); boat.rgb *= dayLight();
            // At night there is light in the villages over there.
            if (mood.y > 0. && up > 0. && up < .7) { vec2 c = vec2(az, up - .06) / vec2(.62, .30), i = floor(c), k = skyDice(i + 7.); hill.rgb += vec3(1., .80, .42) * mood.y * hill.a * step(k.x, .5) * step(az, -3.) * smoothstep(.17, .03, length((c - i - .3 - .4 * k.yx) * vec2(.62, .30) * 1.6)); }
          }` : ''}
          col = col * (1. - hill.a) + hill.rgb; col = col * (1. - boat.a) + boat.rgb; ${Sky && Ships && Ships.LANTERN ? 'if (mood.y > 0.) col += aLantern(vec2(az, up)) * mood.y;' : ''} col = mix(col, vec3(1., .97, .88), .06);
          gl_FragColor = sRGBTransferEOTF(vec4(clamp(col, 0., 1.), 1.));
          #include <colorspace_fragment>
        }`,
    });
    const dome = add(new THREE.Mesh(own(new THREE.SphereGeometry(100, 24, 16)), sky)); dome.frustumCulled = false; dome.renderOrder = 9;       // last: only where nothing else is
    if (heaps) add(heaps.group);
    const picture = src => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });
    // Without mipmaps: where the picture meets itself behind the visitor there would be a line.
    const hang = (img, h) => { const c = canvas(1536, h); c.getContext('2d').drawImage(img, 0, 0); const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
    const U = sky.uniforms, put = (file, h, name, flag) => picture(file).then(i => { if (gone) return; U[name].value = hang(i, h); U[flag].value = 1; }).catch(e => console.warn('hall garden picture:', e.message));
    const ready = Promise.all([put(FILES[0], 1208, 'sea', 'here'), put(FILES[1], 160, 'land', 'coast')]);

    // ---------- many small things ----------
    yield;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    // list: [{ x, y, z, rx, ry, rz, s: [x, y, z], c }]; c: a hex colour, or [r, g, b] from 0 to 1.
    function many(geo, mat, list) {
      const m = own(new THREE.InstancedMesh(geo, mat, list.length));
      list.forEach((k, i) => { M.compose(P.set(k.x, k.y || 0, k.z), Q.setFromEuler(E.set(k.rx || 0, k.ry || 0, k.rz || 0)), S.set(...k.s)); m.setMatrixAt(i, M); m.setColorAt(i, Array.isArray(k.c) ? C.setRGB(...k.c, THREE.SRGBColorSpace) : C.set(k.c)); });
      m.computeBoundingSphere(); return add(m);
    }
    // Light worked out beforehand, into the colours: bright on top, in warm shade below.
    function shaded(geo, top, low) { const n = geo.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const k = lerp(low, top, clamp(n.getY(i) * 0.5 + 0.5 + (n.getZ(i) - n.getX(i)) * 0.06, 0, 1)); c.set([k, k * lerp(0.95, 1, k), k * lerp(0.9, 1, k)], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; }
    function print(size, paint) { const c = canvas(size, size); paint(c.getContext('2d'), size, rng(size + 3)); const t = own(T.texture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
    const blot = (g, x, y, a, b, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };

    // The four edges: toward the sea, right, the hall, left. The one the camera has gone over is left out, like the walls
    // of a room; so is what grows behind it (hedge: its first and last in the list of leafy things).
    const edges = [[0, -1, D / 2], [1, 0, W / 2], [0, 1, D / 2], [-1, 0, W / 2]].map(([x, z, far]) => ({ x, z, far, wall: null, hedge: null, open: false })); let leafy = null, rest = null, lampsNo = 1;
    function open(c) {
      let moved = false;
      for (const e of edges) { const yes = c.x * e.x + c.z * e.z > e.far + (e.open ? -0.1 : 0) && c.y < 7; if (yes === e.open) continue; moved = true; if (e === edges[2]) lampsNo++; e.open = yes; e.wall.visible = !yes; if (yes) leafy.instanceMatrix.array.fill(0, e.hedge[0] * 16, e.hedge[1] * 16); else leafy.instanceMatrix.array.set(rest.subarray(e.hedge[0] * 16, e.hedge[1] * 16), e.hedge[0] * 16); }
      if (moved) leafy.instanceMatrix.needsUpdate = true;
    }

    // A tower of stones between the camera and my doll draws its stones in, so that I always see myself.
    const towers = []; let boulders = null, whole = null, drawing = false;
    function giveWay(c, me, dt) {
      drawing = false;
      for (const k of towers) {
        const dx = me ? me.x - c.x : 0, dz = me ? me.z - c.z : 0, t = clamp(((k.x - c.x) * dx + (k.z - c.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), to = me && Math.hypot(c.x + dx * t - k.x, c.z + dz * t - k.z) < k.r + 0.3 && c.y + (0.6 - c.y) * t < TALL.tower + 0.1 ? 1 : 0;
        if (k.gone === to) continue; k.gone = reduced ? to : clamp(k.gone + (to ? dt : -dt) / 0.25, 0, 1); drawing = drawing || k.gone !== to; k.pot.tall = to ? 0.01 : TALL.tower;      // (nor is a finger stopped by it)
        const a = boulders.instanceMatrix.array; for (let i = k.from; i < k.to; i++) for (let j = 0; j < 12; j++) a[i * 16 + j] = whole[i * 16 + j] * (1 - k.gone); boulders.instanceMatrix.needsUpdate = true;
      }
      // The workshop's awning, too: it is told how much of it to leave out.
      const veil = (was, q, block, tall) => {
        const dx = me ? me.x - c.x : 0, dz = me ? me.z - c.z : 0, t = clamp(((q.x - c.x) * dx + (q.z - c.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), to = me && t < 0.98 && gapTo(block, c.x + dx * t, c.z + dz * t) < 0.2 && c.y + (0.7 - c.y) * t < tall + 0.05 ? 1 : 0;
        if (was === to) return was; const now = reduced ? to : clamp(was + (to ? dt : -dt) / 0.25, 0, 1); drawing = drawing || now !== to; return now;
      };
      if (shop) veiled = veil(veiled, p.shop, under[0], p.shop.tall); for (const o of markets) if (o.model) o.away = veil(o.away, o.place, o.under, H.shopsPlan.TALL); if (hut) hidden = veil(hidden, p.gallery, under[under.length - 1], p.gallery.tall);
    }

    // ---- walls of round black stone, as they stand between Jeju's fields ----
    yield;
    {
      const geo = own(lying(THREE, new THREE.IcosahedronGeometry(1, 1), -0.5)), xyz = geo.attributes.position, v = new THREE.Vector3(), square = a => Math.sign(a) * Math.abs(a) ** 0.78;
      for (let i = 0; i < xyz.count; i++) { v.fromBufferAttribute(xyz, i); const k = 0.94 * (1 + 0.07 * Math.sin(v.x * 3.7 + 1) * Math.sin(v.y * 4.1 + 2) + 0.05 * Math.sin(v.z * 5.3 + v.x * 2)); xyz.setXYZ(i, square(v.x) * k, square(v.y) * k, square(v.z) * k); }
      shaded(geo, 1.3, 0.5);
      const map = print(128, (g, n, q) => { g.fillStyle = '#f0ebe4'; g.fillRect(0, 0, n, n); for (let i = 0; i < 46; i++) { const x = q() * n, y = q() * n, s = 7 + q() * 12, light = i % 2 ? 'rgba(255,252,244,.3)' : 'rgba(150,140,134,.16)'; for (const a of [-n, 0, n]) blot(g, x + a, y, s, s * 0.7, light); } for (let i = 0; i < 120; i++) { const x = q() * n, y = q() * n, s = 0.7 + q() * q() * 2.4, dark = `rgba(104,92,88,${0.28 + q() * 0.26})`; for (const a of [-n, 0, n]) { blot(g, x + a + 0.6, y + 0.8, s, s * 0.85, 'rgba(255,255,255,.55)'); blot(g, x + a, y, s, s * 0.8, dark); } } });
      const mat = ownMat('garden stone', new THREE.MeshBasicMaterial({ map, vertexColors: true })), TONE = [0x978f8b, 0xa69d96, 0x8a8380, 0xb0a69c, 0x93968f, 0x9ea583];      // the last with a little moss
      // Two rows from a to b, along x or z, at `at` on the other axis.
      const line = (a, b, along, at) => {
        const out = [], x = along === 'x';
        for (const row of [0, 1]) for (let u = a + (row ? 0.25 : 0.05); u < b - (row ? 0.25 : 0.05);) {
          const w = Math.min(0.76 + r() * 0.48, Math.max(0.4, b - u)), h = row ? 0.4 + r() * 0.13 : 0.5, y = row ? 0.6 + r() * 0.03 : 0.2, c = u + w * 0.46, d = at + (r() - 0.5) * 0.07, lift = (r() - 0.5) * 0.16; u += w * 0.93;
          if (row && r() < 0.05) continue;
          out.push({ x: x ? c : d, y, z: x ? d : c, rx: x ? 0 : lift, ry: (x ? 0 : PI / 2) + (r() - 0.5) * 0.3, rz: x ? lift : 0, s: [w * 0.56, h * 0.56, 0.27 + r() * 0.05], c: TONE[Math.floor(r() * 6)] });
        }
        return out;
      };
      const X = W / 2 + 0.24, Z = D / 2 + 0.24, gap = 1.12, F = FRONT.L / 2, z1 = site.GATES.back.z, z2 = site.GATES.next.z;
      const rocks = p.pots.filter(k => k.kind === 'rock').map((k, j) => [k, k.no == null ? j : k.no]).map(([k, i]) => ({ x: k.x, y: k.r * 0.5, z: k.z, ry: i * 1.3, rz: 0.12, s: [k.r * 1.1, k.r * 0.95, k.r * 0.95], c: TONE[i % 5] }));
      // The towers: ring upon ring of stones, each a little smaller than the one below, and on top one that looks like a bird.
      for (const k of p.pots) if (k.kind === 'tower') {
        const q = rng(Math.round(k.x * 10) + 900), from = rocks.length, put = (x, y, z, ry, rz, s, c = TONE[Math.floor(q() * 6)]) => rocks.push({ x: k.x + x, y, z: k.z + z, ry, rz, s, c });
        for (const [y, w, h] of [[0.3, 0.5, 0.34], [0.72, 0.4, 0.34], [1.08, 0.27, 0.22]]) put(0, y, 0, 0, 0, [w, h, w], 0x5f5855);      // dark between the stones
        for (let j = 0; j < 6; j++) { const far = lerp(0.56, 0.27, j / 5), n = Math.round(TAU * far / 0.36), from = q() * TAU; for (let i = 0; i < n; i++) { const t = from + (i + (q() - 0.5) * 0.2) * TAU / n; put(Math.cos(t) * far, 0.13 + j * 0.215, Math.sin(t) * far, PI / 2 - t, (q() - 0.5) * 0.2, [TAU * far / n * (0.56 + q() * 0.06), 0.135 + q() * 0.025, 0.17]); } }
        const turn = k.x > 0 ? 2.5 : 0.4; put(0, 1.3, 0, 1, 0.04, [0.31, 0.09, 0.28]); put(0, 1.42, 0, turn, 0.14, [0.22, 0.12, 0.13]); put(Math.cos(turn) * 0.17, 1.55, -Math.sin(turn) * 0.17, turn, 0, [0.09, 0.08, 0.08]); put(Math.cos(turn) * 0.27, 1.54, -Math.sin(turn) * 0.27, turn, 0, [0.05, 0.026, 0.03], 0xe0a860);
        k.tall = TALL.tower; towers.push({ x: k.x, z: k.z, r: k.r, pot: k, from, to: rocks.length, gone: 0 });
      }
      // One mesh a side: from most places two of them are not on the screen.
      edges[0].wall = many(geo, mat, line(-X, X, 'x', -Z)); edges[1].wall = many(geo, mat, [...line(-Z, z2 - gap, 'z', X), ...line(z2 + gap, Z, 'z', X)]);
      edges[2].wall = many(geo, mat, site.hall ? [...line(-X, -F - 0.1, 'x', Z), ...line(F + 0.1, X, 'x', Z)] : line(-X, X, 'x', Z)); boulders = many(geo, mat, rocks); whole = boulders.instanceMatrix.array.slice(); edges[3].wall = many(geo, mat, [...line(-Z, z1 - gap, 'z', -X), ...line(z1 + gap, Z, 'z', -X)]);
    }

    // ---- leafy things: hedges outside, trees on the hills, tubs of hydrangea ----
    yield;
    {
      const map = print(256, (g, n, q) => {
        g.fillStyle = '#c9cfbd'; g.fillRect(0, 0, n, n);
        for (let i = 0; i < 520; i++) { const x = q() * n, y = q() * n, s = 9 + q() * 7, a = q() * TAU, v = Math.round(178 + q() * 60 * (i / 520 + 0.28)); for (const o of [-n, 0, n]) for (const u of [-n, 0, n]) { if (x + o < -20 || x + o > n + 20 || y + u < -20 || y + u > n + 20) continue; g.save(); g.translate(x + o, y + u); g.rotate(a); blot(g, 1.5, 2.5, s, s * 0.55, 'rgba(110,128,92,.35)'); blot(g, 0, 0, s, s * 0.52, `rgb(${v},${v},${Math.round(v * 0.94)})`); g.restore(); } }
      });
      map.repeat.set(2, 1);
      const mat = ownMat('garden leaves', new THREE.MeshBasicMaterial({ map, vertexColors: true })), list = [], puff = (x, y, z, q, c, k = 0.9) => list.push({ x, y, z, ry: r() * TAU, s: [q, q * k, q], c }), GREENS = [0x9bcf63, 0x86bd52, 0xb2dc74, 0x78b04c];
      // Low growth just beyond the walls, leaving the sea free.
      const outside = (x, z) => { const q = 0.5 + r() * 0.42; puff(x, q * 0.35, z, q, GREENS[Math.floor(r() * 4)], 0.85); };
      const behind = (i, f) => { const from = list.length; f(); edges[i].hedge = [from, list.length]; };
      for (const s of [-1, 1]) behind(s > 0 ? 1 : 3, () => { for (let z = 3 - D / 2; z < D / 2 - 1; z += 1.7 + r() * 1.5) if (Math.abs(z - (s > 0 ? site.GATES.next.z : site.GATES.back.z)) > 2) outside(s * (W / 2 + 0.95 + r() * 0.5), z); });
      behind(2, () => { for (const s of [-1, 1]) for (let x = site.hall ? FRONT.L / 2 + 0.9 : 0.8; x < W / 2; x += 1.5 + r()) outside(s * x, D / 2 + 1 + r() * 0.4); });
      behind(0, () => { for (const s of [-1, 1]) { outside(s * (W / 2 - 1.5), -D / 2 - 1); outside(s * (W / 2 - 3.6), -D / 2 - 0.9); } });
      // Trees a good way off, so that no camera ever gets into one.
      const { lit, mesh } = pair(), TREES = [[-26.5, -9.5, 1.1], [-28, 4.8, 1.35], [-25.8, 13.6, 1], [27, -8, 1.2], [26, 6.8, 1.05], [28.6, 14.5, 1.4], [-18, 25.5, 1.25], [-10.8, 27, 1], [11.5, 26.5, 1.3], [19.5, 24.8, 1.05], ...(site.hall ? [] : [[-3.6, 25.2, 1.1], [3.4, 27.6, 1.35]])].map(([x, z, k]) => [x + Math.sign(x) * wider, z > 20 ? z + longer : z, k]);
      TREES.forEach(([x, z, k], i) => {
        const y = height(x, z); lit.cyl(x, y + 0.9 * k, z, 0.14 * k, 0.22 * k, 2 * k, 0x9a6c42, { seg: 7 });
        for (const [a, b, c, q] of [[0, 2.7, 0, 1.25], [0.85, 2.15, 0.25, 0.85], [-0.8, 2.2, -0.2, 0.9]]) puff(x + a * k, y + b * k, z + c * k, q * k, i % 3 ? GREENS[i % 4] : 0x86bd52);
        if (i % 2 === 0) for (let j = 0; j < 9; j++) { const t = j * 2.4 + i, q = 1.22 * k, up = -0.35 + (j % 4) * 0.25, h = Math.sqrt(1 - up * up); lit.add(T.BEAD, 0xff9d3a, x + Math.cos(t) * q * h, y + 2.65 * k + up * q * 0.9, z + Math.sin(t) * q * h, { scale: Array(3).fill(0.14 * k) }); }
      });
      const HYDRA = [0xc9b6f2, 0xa9c4f6, 0xf6b9d6];
      p.pots.forEach((k, i) => { if (k.kind === 'tub') for (let j = 0; j < 4; j++) { const t = j * 2.4 + i; puff(k.x + (j ? Math.cos(t) * 0.18 : 0), 0.62 + (j ? 0 : 0.16), k.z + (j ? Math.sin(t) * 0.18 : 0), j ? 0.19 : 0.21, HYDRA[(i + j) % 3], 0.92); } });
      if (bed) puff(0, 0.2, 0, 0.8, 0x8fc658, 0.42);                    // the flower bed in the middle
      leafy = many(own(shaded(new THREE.SphereGeometry(1, 10, 6), 1.2, 0.62)), mat, list); rest = leafy.instanceMatrix.array.slice(); add(mesh());
    }

    // ---- grass and small wild flowers, nodding ----
    yield;
    const sway = shader('garden sway', {
      uniforms: { time }, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: `attribute float own; varying vec3 col; uniform float time;
        void main() {
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); float free = w.y - instanceMatrix[3].y;
          w.x += (sin(time * 1.5 + w.x * .8 + w.z * .5) * .13 + sin(time * 2.7 + w.z * 1.7) * .05) * free; w.z += sin(time * 1.2 + w.x * .6) * .06 * free;
          col = mix(color, color * instanceColor, own); gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `varying vec3 col; void main() { gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
        }`,
    });
    // tris: [three points, their colours, own]; own 1: grey, to be tinted by the instance's colour.
    function strand(tris) {
      const pos = [], col = [], mine = [];
      for (const [pts, colors, o] of tris) pts.forEach((q, i) => { pos.push(...q); if (o) C.setScalar(colors[i]); else C.set(colors[i]); col.push(C.r, C.g, C.b); mine.push(o); });
      const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(mine, 1)); return g;
    }
    // No blade grows on the village's lots: they are somebody's garden, or might be one day.
    const clear = (x, z, m) => offPath(x, z) > m && offBed(x, z) > m && wild1.every(b => gapTo(b, x, z) > 0.02) && !(p.lots && onLot(x, z, 0.05)) && p.pads.every(k => Math.hypot(k.x - x, k.z - z) > G.PAD.r + 0.06);
    {
      const blades = [], list = [];
      for (let i = 0; i < 5; i++) { const a = i * 2.4, w = 0.13, lean = 0.32 + (i % 3) * 0.16, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, px = -Math.sin(a) * w, pz = Math.cos(a) * w; blades.push([[[x - px, -0.05, z - pz], [x + px, -0.05, z + pz], [x + Math.cos(a) * lean, 0.8 + (i % 2) * 0.35, z + Math.sin(a) * lean]], [0.8, 0.8, 1.32], 1]); }
      const tuft = (x, z, k) => { const q = (0.1 + r() * 0.075) * k; list.push({ x, z, ry: r() * TAU, s: [q, q * (0.85 + r() * 0.4), q], c: grass(clamp(sunny(x, z) + (r() - 0.45) * 0.3, 0, 1)) }); };
      // Most of it grows along the paths and beds and at the foot of the walls, where a hard edge would show.
      for (const l of before) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(d * 5.5); for (let j = 0; j < n; j++) { const t = r(), s = (j % 2 ? 1 : -1) * (G.WIDE / 2 + 0.02 + r() * r() * 0.5), x = lerp(a.x, b.x, t) - (b.z - a.z) / d * s, z = lerp(a.z, b.z, t) + (b.x - a.x) / d * s; if (clear(x, z, -0.02)) tuft(x, z, 1.05); } }
      if (site.hall) for (let j = 0; j < 100; j++) { const t = r() * 2 - 1, side = Math.abs(t) > 0.72, s = Math.sign(t), e = 0.03 + r() * r() * 0.4, x = side ? s * (G.YARD.x + e) : t / 0.72 * G.YARD.x, z = side ? lerp(G.YARD.z, D / 2, (Math.abs(t) - 0.72) / 0.28) : G.YARD.z - e; if (clear(x, z, -0.02)) tuft(x, z, 1.05); }
      for (const b of site.BEDS) for (let j = 0; j < 34; j++) { const t = r() * TAU, k = 1.03 + r() * 0.12, x = b.x + Math.cos(t) * G.BED.rx * k, z = b.z + Math.sin(t) * G.BED.rz * k; if (offPath(x, z) > 0) tuft(x, z, 1.05); }
      for (let j = 0; j < 190; j++) { const s = r() < 0.5 ? -1 : 1, e = r() * 0.4 + 0.05, side = r() < 0.5, x = side ? s * (W / 2 - e) : (r() - 0.5) * W, z = side ? (r() - 0.5) * D : s * (D / 2 - e); if (clear(x, z, 0.1)) tuft(x, z, 1.35); }
      for (let j = 0; j < 1500 && list.length < 1000; j++) { const x = (r() - 0.5) * (W - 0.6), z = (r() - 0.5) * (D - 0.6); if (noise(x * 0.7 + 3, z * 0.7) + r() * 0.5 > 0.62 && clear(x, z, 0.05)) tuft(x, z, 1); }
      // Along the ways to the two shops, with a lot of its own.
      const beside = []; if (ahead.length) {
        const q = rng(3101), put = (x, z) => { const k = (0.1 + q() * 0.075) * 1.05, by = q(), ry = q() * TAU, tall = 0.85 + q() * 0.4; if (offNew(x, z) > -0.02 && offNew(x, z) < 0.6 && clear(x, z, -0.02)) beside.push({ x, z, ry, s: [k, k * tall, k], c: grass(clamp(sunny(x, z) + (by - 0.45) * 0.3, 0, 1)) }); };
        for (const l of ahead) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(d * 5.5); for (let j = 0; j < n; j++) { const t = q(), s = (j % 2 ? 1 : -1) * (G.WIDE / 2 + 0.02 + q() * q() * 0.5); put(lerp(a.x, b.x, t) - (b.z - a.z) / d * s, lerp(a.z, b.z, t) + (b.x - a.x) / d * s); } }
        for (const o of rounds) for (let j = 0; j < 40; j++) { const t = q() * TAU, k = o.r + 0.02 + q() * q() * 0.4; put(o.x + Math.cos(t) * k, o.z + Math.sin(t) * k); }
      }
      const grown = many(strand(blades), sway, kept([...list, ...beside])); if (H.pace) fewer.push(H.pace.sparse(grown, 0.5));

      // A daisy of six petals on its stalk; the petals take the colour of each, the middle stays yellow.
      const f = [[[[-0.05, 0, 0], [0.05, 0, 0], [0, 1, 0]], [0x86b84e, 0x86b84e, 0x9ccb5c], 0]];
      for (let i = 0; i < 6; i++) { const t = i * TAU / 6, at = (a, q, y) => [Math.cos(a) * q, y, Math.sin(a) * q]; f.push([[at(t, 0.05, 1), at(t - 0.42, 0.42, 1.07), at(t, 0.56, 1.1)], [0.9, 0.97, 1], 1], [[at(t, 0.05, 1), at(t, 0.56, 1.1), at(t + 0.42, 0.42, 1.07)], [0.9, 1, 0.97], 1]); }
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5, b = a + TAU / 5; f.push([[[0, 1.17, 0], [Math.cos(b) * 0.17, 1.1, Math.sin(b) * 0.17], [Math.cos(a) * 0.17, 1.1, Math.sin(a) * 0.17]], [0xffd23f, 0xffbd2e, 0xffbd2e], 0]); }
      const wild = [], TINT = [0xffffff, 0xffffff, 0xfff6e0, 0xffc4dc, 0xffe07a, 0xd9c6f7];
      for (let j = 0; j < 46; j++) { const x0 = (r() - 0.5) * (W - 2), z0 = (r() - 0.5) * (D - 2), c = TINT[Math.floor(r() * 6)]; for (let i = 0; i < 4; i++) { const x = x0 + (r() - 0.5) * 1.1, z = z0 + (r() - 0.5) * 1.1, q = 0.13 + r() * 0.05; if (Math.abs(x) < W / 2 - 0.3 && Math.abs(z) < D / 2 - 0.3 && clear(x, z, 0.12)) wild.push({ x, z, ry: r() * 6, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, s: [q, q, q], c }); } }
      // The bed in the middle: Jeju's yellow rape flowers.
      if (bed) for (let j = 0; j < 58; j++) { const t = j * 2.39996, q = Math.sqrt((j + 0.5) / 58) * 0.72, y = 0.12 + 0.36 * Math.sqrt(1 - (q / 0.8) ** 2); wild.push({ x: Math.cos(t) * q, y, z: Math.sin(t) * q, ry: j, rx: Math.sin(t) * 0.5, rz: -Math.cos(t) * 0.5, s: [0.17, 0.15 + r() * 0.07, 0.17], c: j % 9 === 4 ? 0xffffff : j % 2 ? 0xffd93b : 0xffc82e, stays: true }); }
      // On the village's meadows they stand together in drifts, each of its own colour: on the first day, when nobody lives here yet, they
      // are what makes it a place to come to. One walks through them, and none is on a lot.
      if (p.lots) {
        const q = rng(1226), DRIFT = [[0xffd93b, 0xffc82e, 0xffe98a], [0xffa9cb, 0xffc4dc, 0xffffff], [0xc9b3f2, 0xb79fe8, 0xf1eaff], [0xff9b82, 0xffb9a4, 0xfff6e0]], drifts = [];
        for (let j = 0; j < 900 && drifts.length < 20; j++) { const x = (q() - 0.5) * (W - 3), z = (q() - 0.5) * (D - 3); if (clear(x, z, 0.75) && drifts.every(o => Math.hypot(o.x - x, o.z - z) > 3.4)) drifts.push({ x, z, ry: q() * TAU, c: DRIFT[drifts.length % 4] }); }
        for (const o of drifts) for (let j = 0; j < 26; j++) {
          const t = j * 2.39996, k = Math.sqrt((j + 0.5) / 26), u = Math.cos(t) * k * 1.25 + (q() - 0.5) * 0.3, v = Math.sin(t) * k * 0.62 + (q() - 0.5) * 0.24, x = o.x + Math.cos(o.ry) * u + Math.sin(o.ry) * v, z = o.z - Math.sin(o.ry) * u + Math.cos(o.ry) * v, s = 0.2 - 0.05 * k + q() * 0.05;
          if (clear(x, z, 0.12)) wild.push({ x, z, ry: q() * 6, rx: (q() - 0.5) * 0.4, rz: (q() - 0.5) * 0.4, s: [s, s * (1 + q() * 0.4), s], c: o.c[j % 3] });
        }
      }
      // Round the village's well, too.
      for (const k of p.pots) if (k.kind === 'well') for (let j = 0; j < 40; j++) { const t = j * 2.39996, q = k.r + 0.02 + r() * 0.14, x = k.x + Math.cos(t) * q, z = k.z + Math.sin(t) * q; if (p.pots.some(o => o.kind === 'jar' && Math.hypot(o.x - x, o.z - z) < 0.36)) continue; wild.push({ x, y: -0.04, z, ry: j, rx: Math.sin(t) * 0.3, rz: -Math.cos(t) * 0.3, s: [0.15, 0.15 + r() * 0.09, 0.15], c: j % 7 === 3 ? 0xffffff : j % 2 ? 0xffd93b : 0xffc82e, stays: true }); }
      const blown = kept(wild), flowers = many(strand(f), sway, blown); if (H.pace) fewer.push(H.pace.sparse(flowers, 0.5, i => !!blown[i].stays));
    }

    // ---------- what is built ----------
    yield;
    const shades = [], stone = pair(), { lit } = stone;
    function benchOf(s, b) {
      const f = forward(b.yaw), side = Math.abs(f.x) > 0.5, put = (u, y, d, w, h, dep, c) => s.box(b.x - f.z * u + f.x * d, y, b.z + f.x * u + f.z * d, w, h, dep, c, { ry: b.yaw });
      for (const d of [-0.17, 0, 0.17]) s.add(T.slab(b.w, 0.155, 0.07, 0.05, 0.016), 0xd39a5f, b.x + f.x * d, H.SEAT_Y - 0.07, b.z + f.z * d, { ry: b.yaw });
      for (const y of [0.62, 0.8]) put(0, y, -0.33, b.w, 0.13, 0.05, 0xd9a269);
      for (const u of [-1, 1]) { const k = u * (b.w / 2 - 0.16); put(k, 0.44, -0.29, 0.08, 0.88, 0.06, 0xa9713f); put(k, 0.17, 0.19, 0.08, 0.35, 0.07, 0xa9713f); put(k, 0.31, -0.05, 0.07, 0.06, 0.46, 0xa9713f); }
      for (const q of b.seats) T.cushion(s, q);
      shades.push([b.x, b.z, (side ? 0.62 : b.w) * 1.5 + 0.2, (side ? b.w : 0.62) * 1.5 + 0.2]);
    }
    for (const b of p.benches) benchOf(lit, b);
    const easels = p.arts.length ? H.gardenEasels.build({ THREE, tools: T, shader, items: p.arts, root, reduced }) : null; for (const { wall: w } of p.arts) shades.push([w.x, w.z, 1.9, 1.7]);
    // Two of Jeju's stone grandfathers greet at the hall's door, small and round. Rough stone, so they are shaped together
    // first and then placed with the colours they have.
    function guard(x, z, turn) {
      const s = H.sculpt(THREE), C1 = 0xaaa29b, C2 = 0x958d87, C3 = 0xb8b0a8;
      s.lathe([[0, 0], [0.3, 0], [0.33, 0.06], [0.32, 0.3], [0.25, 0.52], [0.2, 0.58]], C1, 0, 0, 0, { seg: 16 }); s.ball(0, 0.75, 0, 0.27, 0.26, 0.25, C1, { seg: 14 });
      s.lathe([[0.33, 0.86], [0.345, 0.9], [0.31, 0.94], [0.25, 0.96], [0.22, 1.08], [0.13, 1.15], [0, 1.17]], C2, 0, 0, 0, { seg: 16 });
      const dot = (u, y, d, a, b, c, color, rz = 0) => s.add(T.BEAD, color, u, y, d, { rz, scale: [a, b, c] });
      for (const k of [-1, 1]) { dot(k * 0.1, 0.78, 0.215, 0.064, 0.064, 0.052, C3); dot(k * 0.1, 0.78, 0.264, 0.031, 0.033, 0.014, 0x5e5856); dot(k * 0.175, 0.7, 0.19, 0.047, 0.031, 0.032, 0xf0a593); }
      dot(0, 0.71, 0.25, 0.05, 0.064, 0.052, C3); dot(-0.12, 0.42, 0.24, 0.135, 0.062, 0.085, C3, -0.25); dot(0.12, 0.28, 0.27, 0.135, 0.062, 0.085, C3, 0.25);
      const g = s.geometry(), col = g.attributes.color; let i = 0; lit.add(g, null, x, 0, z, { ry: turn, paint: () => C.fromBufferAttribute(col, i++) });
    }
    // Two rings of black stone, no two alike, a rim one could sit on, water that shows the sky, and a dipper made of a gourd.
    function well(x, z) {
      const q = rng(515), TONE = [0xa39a92, 0x8f8884, 0xb0a79d, 0x979088];
      lit.cyl(x, 0.2, z, 0.6, 0.62, 0.4, 0x655e5a, { seg: 20 });
      for (const [far, y, n, h] of [[0.62, 0.1, 13, 0.125], [0.6, 0.31, 12, 0.12]]) for (let i = 0; i < n; i++) { const t = (i + (y > 0.2 ? 0.5 : 0) + (q() - 0.5) * 0.12) * TAU / n; lit.add(T.BEAD, TONE[Math.floor(q() * 4)], x + Math.cos(t) * far, y, z + Math.sin(t) * far, { ry: -t, scale: [0.11, h, TAU * far / n * 0.56] }); }
      lit.lathe([[0.5, 0.36], [0.5, 0.47], [0.54, 0.5], [0.68, 0.5], [0.72, 0.46], [0.7, 0.4], [0.6, 0.39]], 0xcfc6ba, x, 0, z, { seg: 26 });
      const A = new THREE.Color(0x4fb6cf), B = new THREE.Color(0xbdeef0), K = new THREE.Color(); stone.plain.add(new THREE.CircleGeometry(0.505, 26, 0, TAU), null, x, 0.425, z, { rx: -PI / 2, paint: (a, b) => K.copy(A).lerp(B, clamp(0.45 + (a + b) * 0.8, 0, 1)) });
      for (const [a, b, s] of [[-0.12, -0.1, 0.09], [0.16, 0.08, 0.055]]) stone.plain.add(new THREE.CircleGeometry(s, 14), 0xeafafa, x + a, 0.428, z + b, { rx: -PI / 2 });
      lit.lathe([[0, 0.505], [0.075, 0.51], [0.125, 0.545], [0.135, 0.585], [0.115, 0.58], [0.06, 0.53], [0, 0.525]], 0xe9b96b, x + 0.36, 0, z + 0.44, { seg: 14 }); lit.tube([[x + 0.47, 0.565, z + 0.5], [x + 0.57, 0.58, z + 0.56], [x + 0.68, 0.565, z + 0.6]], 0.02, 0xd6a356, { along: 4, seg: 6 });
    }
    // Mulheobeok, the round jar the water was carried home in, on its flat stone.
    function jar(x, z) {
      lit.cyl(x, 0.05, z, 0.27, 0.3, 0.1, 0xa39a92, { seg: 12 });
      lit.lathe([[0, 0.1], [0.12, 0.1], [0.21, 0.2], [0.235, 0.32], [0.19, 0.44], [0.085, 0.5], [0.075, 0.54], [0.12, 0.58], [0.115, 0.6], [0.06, 0.57], [0, 0.55]], 0x9a5a3c, x, 0, z, { seg: 18 });
      lit.lathe([[0.236, 0.33], [0.238, 0.345], [0.23, 0.36]], 0xc98a62, x, 0, z, { seg: 18 });
    }
    for (const k of p.pots) {
      if (k.kind === 'guard') guard(k.x, k.z, PI + Math.sign(k.x) * 0.25);
      else if (k.kind === 'tub') { lit.lathe([[0.2, 0], [0.23, 0.02], [0.3, 0.38], [0.33, 0.4], [0.33, 0.46], [0.28, 0.46], [0.27, 0.42]], 0xf3dcc0, k.x, 0, k.z, { seg: 14 }); lit.lathe([[0.275, 0.43], [0.001, 0.45]], 0x9c7a4f, k.x, 0, k.z, { seg: 12 }); }
      else if (k.kind === 'bed') { for (let i = 0; i < 15; i++) { const t = i * TAU / 15; lit.add(T.BEAD, [0xa39a92, 0x8f8884, 0xb0a79d][i % 3], k.x + Math.cos(t) * 0.82, 0.09, k.z + Math.sin(t) * 0.82, { ry: -t, scale: [0.12, 0.14, 0.185] }); } }
      else if (k.kind === 'well') well(k.x, k.z);
      else if (k.kind === 'jar') jar(k.x, k.z);
      if (p.lots && k.kind === 'house') continue; const s = k.r * (k.kind === 'tower' || k.kind === 'well' ? 2.5 : 3.2); shades.push([k.x, k.z, s, s]);
    }
    if (p.lane) for (const k of [p.lane.fork, p.lane.more]) shades.push([k.x, k.z, 1, 0.85]);
    if (p.shop) shades.push([p.shop.x, p.shop.z, 3.5, 3.3]);
    yield; let homes = null; if (p.lane) try { homes = H.gardenHomes.build({ THREE, tools: T, root, lane: p.lane, reduced }); } catch (e) { console.error('hall garden homes error:', e); }
    if (p.village && H.villageHomes && H.villageHomes.build) try { const all = { THREE, tools: T, root, village: p.village, reduced }; homes = H.villageHomes.building ? yield* H.villageHomes.building(all) : H.villageHomes.build(all); } catch (e) { console.error('hall village homes error:', e); }
    // A tree that cannot be made is no reason to keep the garden shut.
    yield; let tree = null; if (xmas) try { tree = H.xmas.build({ THREE, tools: T, shader, time, x: xmas.x, z: xmas.z }); add(tree.root); } catch (e) { console.error('hall christmas tree error:', e); }
    // The little workshop: made to look toward -z, as whatever has yaw 0. Its lamp is one of the garden's (lamps, below).
    yield; let shop = null, dark = 0, veiled = 0; if (p.shop && H.workshopTent) try { shop = H.workshopTent.build({ THREE }); shop.root.position.set(p.shop.x, 0, p.shop.z); shop.root.rotation.y = p.shop.turn + PI; add(shop.root); } catch (e) { shop = null; console.error('hall workshop error:', e); }
    // The shops that stand here (js/hall-shops-stalls.js), the same way round.
    const markets = []; for (const q of trade) {
      yield; const o = { kind: q.kind, place: q, away: 0, model: null, under: shopBlock(q), told: { night: 0, open: false, away: 0 } }; markets.push(o);
      try { const m = H.shopStalls.build({ THREE, kind: q.kind, day: p.trade.day, settings: p.trade.settings }); if (!m || !m.root) continue; m.root.position.set(q.x, 0, q.z); m.root.rotation.y = q.turn + PI; o.model = m; add(m.root); shades.push([q.x, q.z, q.w * 1.45, q.d * 1.9]); } catch (e) { console.error('hall shop error:', e); }
    }
    yield; let hut = null, hidden = 0; if (p.gallery) try { hut = H.drawRoom.house({ THREE }); if (hut) { hut.root.position.set(p.gallery.x, 0, p.gallery.z); hut.root.rotation.y = p.gallery.yaw; add(hut.root); shades.push([p.gallery.x, p.gallery.z, p.gallery.w * 1.5, p.gallery.d * 1.9]); } } catch (e) { hut = null; console.error('hall gallery house error:', e); }
    function trades(dt) { for (const o of markets) if (o.model && o.model.update) { o.told.night = dark; o.told.away = o.away; try { o.model.update(dt, time.value, o.told); } catch (e) { console.error('hall shop error:', e); o.model.update = null; } } }
    const doing = { night: 0, making: false, away: 0 };
    function craft(dt) { if (!shop || !shop.update) return; doing.night = dark; doing.away = veiled; try { shop.update(dt, time.value, doing); } catch (e) { console.error('hall workshop error:', e); shop.update = null; } }
    // A row of small stones round every bed, with gaps to step through.
    const PEBBLE = lying(THREE, T.BEAD, -0.35);
    for (const b of site.BEDS) for (let i = 0; i < 21; i++) { const t = (i + r() * 0.4) * TAU / 21; if (r() < 0.2) continue; const q = 0.085 + r() * 0.055; lit.add(PEBBLE, [0xcdbfae, 0xb5a99d, 0xdccdb8][i % 3], b.x + Math.cos(t) * G.BED.rx * 1.02, q * 0.35, b.z + Math.sin(t) * G.BED.rz * 1.02, { ry: r() * 3, scale: [q * 1.25, q * 0.8, q] }); }
    // The posts and poles beside a gate, in its own metres (POST, above); side 0: the way leads nowhere yet, and they are across it.
    function jeongnang(s, side) {
      const POLE = [0xc18a52, 0xd39d62, 0xb67d48], at = side ? POST.u : 1.03, d = side ? POST.d : 0;
      for (const k of [-1, 1]) {
        s.lathe([[0.155, 0], [0.15, 0.1], [0.135, POST.tall - 0.1], [0.1, POST.tall - 0.02], [0.001, POST.tall]], 0xa39a92, k * at, 0, d, { seg: 7, ry: k });
        for (const y of POST.holes) s.cyl(k * (at - 0.128), y, d, 0.062, 0.062, 0.035, 0x5d5552, { rz: PI / 2, seg: 10 });
      }
      POST.holes.forEach((y, i) => {
        const a = side ? [side * (at - 0.2), y + 0.015, d] : [-at - 0.24, y + 0.012 * (i - 1), d], b = side ? [side * (at + POST.long - i * 0.09), 0.05, d - 0.1 + i * 0.11] : [at + 0.24, y - 0.012 * (i - 1), d];
        s.tube([a, a.map((v, j) => (v + b[j]) / 2 - (j === 1 ? 0.012 : 0)), b], 0.046, POLE[i], { along: 3, seg: 7 }); for (const q of [a, b]) s.ball(q[0], q[1], q[2], 0.02, 0.046, 0.046, 0xf0cf9a, { seg: 8 });
      });
    }
    yield; add(stone.mesh()); yield;
    // (The shade of the village's houses is on the ground of their yards: js/hall-village-homes.js.)
    {
      const pos = [], uv = [], index = [];
      shades.forEach(([x, z, w, d], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * w / 2, 0.0115, z + b * d / 2); uv.push((a + 1) / 2, (1 - b) / 2); } index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
      const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); add(new THREE.Mesh(g, T.shadowMat)).renderOrder = 1;
    }
    function lots(states, choosing) { if (homes && homes.lots) homes.lots(states, choosing); }

    // ---- the gates: the hall's front, and the arches of flowers on either side ----
    for (const w of p.walls) {
      const g = new THREE.Group(); g.position.set(w.x, 0, w.z); g.rotation.y = w.yaw; root.add(g); w.group = g; const it = w.items[0], out = pair();
      if (w.gate === 'hall') front(w, out);
      else if (!it) jeongnang(out.lit, 0);
      else {
        const a = it.w / 2 + 0.1, line = archLine(0, a, it.spring, 0);
        for (const d of [0.16, -0.16]) out.lit.tube(Array.from({ length: 24 }, (_, i) => { const q = line(i / 23); return [q.x, q.y, d]; }), 0.05, 0xf6e6cd, { along: 40, seg: 6 });
        for (let i = 1; i < 12; i++) { const q = line(i / 12); out.lit.box(q.x, q.y, 0, 0.05, 0.05, 0.36, 0xead2ac); }
        jeongnang(out.lit, seaward(w)); vine(THREE, out.lit, archLine(0, a, it.spring, 0.17), { n: 145, blooms: 48, thick: 0.17, seed: w.x > 0 ? 31 : 32 }); it.door = door(it, on(w, 0, -0.96), on(w, 1.75, -0.75));
      }
      yield; const m = out.mesh(); if (m) add(m, g); yield;
    }
    function front(w, { lit, plain }) {
      const { L, h, deep, arch: far } = FRONT, half = L / 2, z0 = -T.thick, z1 = -deep, { main, arch, vine: hang, crown, sea } = facade, ma = main.w / 2, aa = arch.w / 2, gates = [[-far, aa, arch.spring], [0, ma, main.spring], [far, aa, arch.spring]], doorAt = u => w.items.find(it => it.side && it.u === u);
      const s = new THREE.Shape(); s.moveTo(-half, 0); for (const [u, a, sp] of gates) { s.lineTo(u - a, 0); s.lineTo(u - a, sp); s.absarc(u, sp, a, PI, 0, true); s.lineTo(u + a, 0); } s.lineTo(half, 0); s.lineTo(half, h); s.lineTo(-half, h); s.closePath();
      plain.add(new THREE.ShapeGeometry(s, 20), 0xfff1da);
      for (const [u, a, sp] of gates) { const it = doorAt(u), t = it && T.tintOf(it.tint); lit.add(T.ribbon(rim(T, lit, u, a, sp, 0.15, 0.06, t ? [t[0], t[1]] : [0xfffaf0, 0xf1d8b4]), T.arch(a, sp, z0)), t ? t[0] : 0xf7dfba, u); }
      // Piers, a cornice and a flat roof with a little depth, for whoever looks from the sea or from above.
      lit.box(0, h + 0.06, z0 / 2 + 0.04, L + 0.3, 0.16, 0.5, 0xfff6e6); lit.box(0, h - 0.12, 0.05, L, 0.08, 0.1, 0xf5dcb8); plain.add(new THREE.PlaneGeometry(L, deep), 0xf6dfc0, 0, h + 0.02, z1 / 2, { rx: -PI / 2 });
      const foot = (k, a, b) => lit.box(k * (a + b) / 2, 0.13, 0.05, b - a, 0.26, 0.1, 0xecd0a6);      // along the wall, from arch to arch
      for (const k of [-1, 1]) { lit.box(k * (half - 0.09), h / 2, z1 / 2 - 0.01, 0.18, h - 0.02, deep - 0.02, 0xf3dbb6); foot(k, ma + 0.15, far - aa - 0.15); foot(k, far + aa + 0.15, half); }
      // Inside, in the light of the lamps: paintings on a warm wall, benches, wooden boards.
      const A = new THREE.Color(0xfff3dc), B = new THREE.Color(0xffdcaa), K = new THREE.Color(), N = new THREE.Color();
      plain.add(new THREE.PlaneGeometry(L - 0.3, h, 20, 6), null, 0, h / 2, z1, { paint: (x, y) => K.copy(A).lerp(B, clamp(0.35 + 0.4 * Math.abs(Math.sin(x * 0.67)) - y * 0.1, 0, 1)) });
      plain.add(new THREE.PlaneGeometry(L - 0.3, deep), 0xe9c48c, 0, 0.004, z1 / 2, { rx: -PI / 2 }); plain.add(new THREE.PlaneGeometry(L - 0.3, deep), 0xfbe7c6, 0, h - 0.2, z1 / 2, { rx: PI / 2 }); plain.box(0, 0.09, z1 + 0.03, L - 0.3, 0.18, 0.05, 0xd2a064);
      const hung = (u, y, a, b, paint) => { lit.box(u, y, z1 + 0.05, a + 0.2, b + 0.2, 0.08, 0xd9a55c); plain.box(u, y, z1 + 0.07, a + 0.06, b + 0.06, 0.07, 0xfffaf0); plain.add(new THREE.PlaneGeometry(a, b, 1, 6), null, u, y, z1 + 0.115, { paint: (x, q) => paint(q / b + 0.5) }); };
      const seaside = k => (k > 0.5 ? K.set('#8fd0f3').lerp(N.set('#ddf3fa'), (1 - k) * 2) : K.set('#2f9fcf').lerp(N.set('#66d0d2'), 1 - k * 2)), meadow = k => K.set(k > 0.45 ? '#ffe7ae' : '#a9d56e'), evening = k => K.set('#ffc6a8').lerp(N.set('#cdb6ee'), k);
      hung(0.05, 1.95 + (sea - 1) * 0.7, 1.5 * sea, 1.05 * sea, seaside); hung(-far - 0.35, 1.9, 1.05, 1.3, meadow); hung(-far + 0.95, 1.9, 0.7, 0.9, evening); hung(far - 0.55, 1.9, 0.95, 1.2, evening); hung(far + 0.65, 1.95, 1.05, 0.8, seaside);
      for (const [x, y, c] of [[-0.25, 0.1, 0xff8a7a], [0.1, 0.32, 0xffc53d], [0.24, 0, 0xff9ec4], [-0.1, -0.15, 0xffffff]]) plain.add(new THREE.CircleGeometry(0.11, 12), c, -far - 0.35 + x, 1.95 + y, z1 + 0.12);
      plain.add(new THREE.CircleGeometry(0.16, 16), 0xfff3c4, far - 0.55, 2.1, z1 + 0.12);
      // Into an artist's room: a runner in the colour of the arch, from out on the stones to the end of what one sees; where
      // there is no such room, a bench.
      for (const u of [-far, far]) if (doorAt(u)) {
        const t = T.tintOf(doorAt(u).tint), run = (k, y, c) => plain.add(new THREE.PlaneGeometry((arch.w - 1) * k, deep + 0.35 - 0.3 * (1 - k)), c, u, y, z1 / 2 + 0.35, { rx: -PI / 2 });
        run(1, 0.012, t[1]); run(0.84, 0.016, 0xfff3da); run(0.72, 0.02, t[0]);
      } else { lit.box(u, 0.4, z1 + 1.1, 1.3, 0.08, 0.4, 0xb9683a); for (const k of [-1, 1]) lit.box(u + k * 0.5, 0.18, z1 + 1.1, 0.08, 0.36, 0.34, 0x8f5027); }
      // Bougainvillea over all of it: along the roof, hanging down between the arches and at the corners.
      vine(THREE, lit, t => ({ x: (t - 0.5) * (L - 0.4), y: h - 0.02 - 0.16 * Math.abs(Math.sin(t * 23)) + crown * smooth(clamp((1.9 - Math.abs((t - 0.5) * L)) / 0.9, 0, 1)), z: 0.07 }), { n: 260, blooms: 92, thick: 0.3, seed: 11, size: 1.3 });
      for (const [u, seed] of [[-hang, 12], [hang, 13], [-half + 0.35, 14], [half - 0.35, 15]]) vine(THREE, lit, t => ({ x: u + Math.sin(t * 5 + seed) * 0.24, y: h - 0.1 - t * (2.1 + (seed % 3) * 0.35), z: 0.07 }), { n: 78, blooms: 29, thick: 0.28, seed, size: 1.25 });
      // Its sides, seen from the corners of the garden: a round window, and flowers here too.
      for (const k of [-1, 1]) {
        const x = k * half, z = z1 / 2 - 0.1; for (const [a, d, c] of [[0.62, 0.05, 0xfffaf0], [0.5, 0.07, 0x9ed6ee]]) lit.cyl(x + k * d / 2, 2.35, z, a, a, d, c, { rz: PI / 2, seg: 24 });
        lit.box(x + k * 0.05, 2.35, z, 0.07, 1.04, 0.07, 0xfffaf0); lit.box(x + k * 0.05, 2.35, z, 0.07, 0.07, 1.04, 0xfffaf0); lit.box(x + k * 0.02, 0.13, z1 / 2, 0.08, 0.26, deep, 0xecd0a6);
        vine(THREE, lit, t => ({ x: x + k * 0.03, y: h - 0.05 - 0.14 * Math.abs(Math.sin(t * 9)), z: -t * deep }), { n: 62, blooms: 22, thick: 0.26, seed: 20 + k, size: 1.3, side: k });
        vine(THREE, lit, t => ({ x: x + k * 0.03, y: h - 0.2 - t * 2.3, z: -0.4 - Math.sin(t * 4) * 0.2 }), { n: 50, blooms: 18, thick: 0.24, seed: 23 + k, size: 1.25, side: k });
      }
      for (const it of w.items) it.door = door(it, on(w, it.u, z0 - 0.6), on(w, it.u + (it.u < 0 ? -2.05 : 2.05), z0 - 0.35));      // the ways in; a cat goes on behind the pier beside it
    }

    // ---------- where something can be planted ----------
    // Soil in a stitched ring and a twinkle over it: a shape, not only a colour, and as large as what can grow there.
    const SPOT = { flower: 0.74, bush: 1.35, tree: 1.6, big: 2.3 }, seen = { value: 0 }; let marks = null, shown = false;
    function mark() {
      const n = 256, m = n / 2, c = canvas(n, n), g = c.getContext('2d'), q = rng(3), k = g.createRadialGradient(m, m, 10, m, m, 96);
      k.addColorStop(0, 'rgba(150,98,58,.95)'); k.addColorStop(0.72, 'rgba(164,110,68,.85)'); k.addColorStop(1, 'rgba(164,110,68,0)'); g.fillStyle = k; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 90; i++) { const a = q() * TAU, d = Math.sqrt(q()) * 74; blot(g, m + Math.cos(a) * d, m + Math.sin(a) * d, 2 + q() * 4, 2 + q() * 3, i % 2 ? 'rgba(112,70,40,.55)' : 'rgba(214,164,112,.6)'); }
      g.lineCap = 'round'; g.setLineDash([17, 21]); for (const [w, color] of [[17, 'rgba(120,76,42,.4)'], [11, '#fffbe6']]) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(m, m, 109, 0, TAU); g.stroke(); }
      const soil = new THREE.InstancedMesh(T.quad, shader('garden plot', {
        uniforms: { map: { value: own(T.texture(c)) }, seen }, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D map; uniform float seen; varying vec2 v; void main() { gl_FragColor = texture2D(map, v); gl_FragColor.a *= seen;
          #include <colorspace_fragment>
          }`,
      }), site.PLOTS.length);
      const star = new THREE.InstancedMesh(T.quad, shader('garden twinkle', {
        uniforms: { time, seen }, transparent: true, depthWrite: false,
        vertexShader: `varying vec2 v; varying float k; uniform float time;
          void main() { vec3 p = instanceMatrix[3].xyz; float t = time * 1.9 + p.x * 3.1 + p.z * 5.3; k = .55 + .45 * sin(t); p.y += .05 * sin(t * .5); v = uv * 2. - 1.; vec4 e = viewMatrix * modelMatrix * vec4(p, 1.); e.xy += position.xy * instanceMatrix[0].x * (.7 + .3 * k); gl_Position = projectionMatrix * e; }`,
        fragmentShader: `varying vec2 v; varying float k; uniform float seen;
          void main() { vec2 a = abs(v); float s = sqrt(a.x) + sqrt(a.y), core = smoothstep(1., .86, s); if (core <= 0.) discard; gl_FragColor = vec4(mix(vec3(1., .72, .16), vec3(1., .98, .82), smoothstep(.86, .5, s)), core * seen * (.45 + .55 * k));
          #include <colorspace_fragment>
          }`,
      }), site.PLOTS.length * 3);
      soil.renderOrder = 1; star.renderOrder = 3; for (const o of [soil, star]) { own(o); o.frustumCulled = false; o.visible = false; o.userData.unseen = true; root.add(o); } marks = { soil, star };
    }
    // spots: where they are in that lot's yard (js/hall-village-plan.js, A SPOT CAN BE MOVED); else where they always were.
    function showPlots(yes, { taken = null, flowerOnly = false, lot = 0, spots = null } = {}) {
      shown = !!yes; if (!shown) return; if (!marks) mark();
      const has = taken instanceof Set ? taken : new Set(taken || []); let n = 0, m = 0;
      for (const q0 of site.PLOTS) {
        const q = spots && q0.lot === lot ? H.village.placed(q0.n, spots) : q0; if (has.has(q.n) || (site.village && q.lot !== lot) || (flowerOnly && q.size !== 'flower')) continue; const s = SPOT[q.size], few = q.size === 'flower', w = few ? 0.24 : 0.34;
        M.compose(P.set(q.x, 0.02 + (q.n % 5) * 0.0012, q.z), Q.setFromEuler(E.set(-PI / 2, 0, q.n)), S.set(s, s, 1)); marks.soil.setMatrixAt(n++, M);
        for (let i = 0; i < (few ? 1 : 3); i++) { const t = q.n + i * 2.1, k = s * (few ? 0.18 : 0.36); M.makeScale(w, w, w); M.setPosition(q.x + Math.cos(t) * k, 0.27 + (i % 2) * 0.2, q.z + Math.sin(t) * k); marks.star.setMatrixAt(m++, M); }
      }
      marks.soil.count = n; marks.star.count = m; for (const o of [marks.soil, marks.star]) { o.instanceMatrix.needsUpdate = true; o.visible = true; }
    }

    // ---------- below the grown trees ----------
    // Called whenever something has grown: what has not changed stays the object it is.
    const props = new Map();
    function clearProps() { for (const o of props.values()) H.dispose(o); props.clear(); }
    function furnish(g) {
      const K = H.gardenProps, words = H.gardenUi && H.gardenUi.words, wanted = new Map(); if (!K) return;      // what a sign says: hall-garden-ui.js
      if (K.bench) for (const b of g.benches) wanted.set(b.id + b.seed, [b, () => K.bench(THREE, b.seed)]);
      if (K.sign && words) for (const q of g.signs) { const text = p.room.drawn ? { line1: '', line2: '' } : words.sign(q.plant); wanted.set(JSON.stringify([q.x, text]), [q, () => K.sign(THREE, text)]); }
      for (const [key, o] of props) if (!wanted.has(key)) { H.dispose(o); props.delete(key); }
      for (const [key, [q, make]] of wanted) if (!props.has(key)) try { const o = make(); if (!o) continue; o.position.set(q.x, 0, q.z); o.rotation.y = q.yaw + PI; root.add(o); props.set(key, o); } catch (e) { console.error('hall garden props error:', e); }      // they are made to face +z
    }

    // ---------- every frame ----------
    // The camera draws nearer before it goes over the wall; beyond the wall it stays on even ground.
    const room = (x, z, f, mx, mz) => { const a = f.x > 0 ? (x + mx) / f.x : f.x < 0 ? (x - mx) / f.x : Infinity, b = f.z > 0 ? (z + mz) / f.z : f.z < 0 ? (z - mz) / f.z : Infinity; return Math.max(0, Math.min(a, b)); };
    function within(x, z, f, d) { return Math.min(d, Math.max(room(x, z, f, W / 2 - 0.5, D / 2 - 0.5), Math.min(d * 0.92, room(x, z, f, W / 2 + VERGE, D / 2 + VERGE)))); }
    function update(dt, camera, me) {
      if (T.spare) { thin.value = T.spare.thin; for (const f of fewer) f(T.spare.less); }       // js/hall-pace.js
      if (tree) tree.update(me); craft(Math.min(dt || 0, 0.1)); if (markets.length) trades(Math.min(dt || 0, 0.1)); if (hut) hut.update(dt, time.value, { night: dark, away: hidden });
      if (!reduced) { const t = Math.min(dt || 0, 0.1); time.value += t; if (boats) boats.update(t); } if (heaps) heaps.update(Math.min(dt || 0, 0.1), camera);
      if (marks && seen.value !== +shown) { seen.value = reduced ? +shown : clamp(seen.value + (shown ? dt : -dt) / 0.35, 0, 1); if (!seen.value) marks.soil.visible = marks.star.visible = false; }
    }
    // The first material of each kind outlives the room for its shader; it must not hold on to this room's pictures.
    function dispose() { gone = true; clearProps(); if (hut) hut.dispose(); for (const o of markets) if (o.model && o.model.dispose) try { o.model.dispose(); } catch (e) { console.error('hall shop error:', e); } for (const m of made) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value = null; }
    // The changing sky (js/hall-sky-plan.js): only its own numbers. The colour of evening over everything that is no sky is laid on by js/hall-world.js.
    function skyNow(state) { dark = (state && state.lamps) || 0; if (mood) H.skyPaint.put(mood, state); }
    // Where there is light already: the three arches of the hall, lit from within, and the round windows in its sides.
    // None while the hall's front is left out: they would float in the air.
    function lamps() {
      const out = [], half = FRONT.L / 2, far = FRONT.arch; for (const k of (shop && shop.lamps) || []) out.push({ ...k, ...p.shop.at(-k.x, -k.z) });
      for (const o of markets) ((o.model && o.model.lamps) || []).forEach((k, i) => out.push({ r: 1.25, halo: 0.6, color: 0xffcf85, flick: 0.12, ...k, id: `${o.kind}${i}`, ...o.place.at(-k.x, -k.z) }));
      for (const k of (hut && hut.lamps) || []) out.push({ ...k, x: p.gallery.x + p.gallery.c * k.x + p.gallery.s * k.z, z: p.gallery.z - p.gallery.s * k.x + p.gallery.c * k.z });
      if (edges[2].open) return out;
      for (const w of p.walls) if (w.gate === 'hall') {
        const [mid, side] = facade.lamps; for (const [u, [y, r]] of [[-far, side], [0, mid], [far, side]]) out.push({ id: 'arch' + u, ...on(w, u, -0.3), y, r, halo: 1.05, color: 0xffcf85, flick: 0.12 });
        for (const k of [-1, 1]) out.push({ id: 'round' + k, ...on(w, k * (half + 0.12), -FRONT.deep / 2 - 0.1), y: 2.35, r: 1.3, halo: 0.8, color: 0xffd48a, flick: 0.12 });
      }
      return out;
    }
    return { get time() { return time.value; }, set time(s) { time.value = s; }, sky: skyNow, lamps, get lampsNo() { return lampsNo; }, ready, within, open(eye, me, dt) { open(eye); giveWay(eye, me, dt); if (easels) easels.update(eye, me, dt); if (homes) homes.update(eye, me, dt); }, furnish, showPlots, lots, update, dispose, turf(reach) { slots.forEach((q, i) => { turf[i * 4 + 2] = q ? Math.max(0, reach(q.n) || 0) : 0; }); }, get less() { return (T.spare && T.spare.less) || 0; }, boats, heaps, tree, homes, shop, get making() { return doing.making; }, set making(yes) { doing.making = !!yes; }, awning: () => (shop ? veiled : 1), get gallery() { return hut ? 1 - hidden : 0; }, stalls: markets, get busy() { return (!!marks && seen.value !== +shown) || (!!easels && easels.busy) || (!!homes && !!homes.busy) || drawing; } };
  }
})(window.Hall);
