// Hall.world — the room itself: walls, floor, light, frames, doors, benches and
// plants, plus the camera, the walking input and collisions (2026-12-24).
// Needs hall-core.js. Uses hall-window.js (the windows and the sea outside),
// hall-intro.js (whose room it is, and the hall's own words), hall-garden-easels.js (the easels beside the doors), hall-garden-land.js (the garden, a room of
// kind 'garden', and its gate in the main room) and hall-atelier-room.js (somebody's
// atelier, a room of kind 'atelier', and the little doors to it) when they are
// loaded; no other hall file is called from here.
//
// Hall.world.create({ THREE, canvas, stage, stick, settings, reduced }) -> world
//   stage   the element whose pointer events belong to the hall (the canvas's parent)
//   stick   { base, knob }: the joystick's two elements in the HUD
//
//   world.scene, world.camera, world.renderer
//   await world.openRoom(room, { rooms, from, at, out, back, to })
//        takes the old room down and builds `room` (its shape: hall-data.js).
//        rooms: every room, for the doors and their name plates. from: id of
//        the room the visitor came out of (spawn at that door). at: id of an
//        artwork to start in front of. out: the Room an artist's room is left for when that is not the main room its
//        door belongs to — the garden, for whoever came from there. Only the door's `to`, its title and what is seen
//        through it change by that, in this browser alone. back: { x, z } of the arch in the garden one went out by, to
//        come out of it again. to: { x, z, yaw } where one stood in there before; with `at` as well, the picture one
//        looked at: should that hang somewhere else by now, one starts in front of it. Resolves as soon as the room can be
//        shown; pictures may still be fading in. May be called again before
//        it has finished (the visitor went elsewhere): the last call wins.
//   world.room      the room that stands (null before the first)
//   world.spawn     { x, z, yaw }
//   world.arts      [{ work, lead, x, y, z, yaw, w, h, stand: { x, z, yaw } }] in hanging order;
//                   lead = the id of the artist's room beside whose door in a main room this picture stands on an easel,
//                   one of the works in there (js/hall-core.js, "the way to the artists' rooms"); null for the room's own;
//                   (x, y, z) = the picture's centre, yaw = heading of somebody LOOKING AT it.
//                   y, w and h follow the picture's proportions and settle when it has loaded
//   world.seats     [{ id, x, z, yaw, y, top }]; id: a short string, the same for everybody in the room;
//                   y = the bench's wood, top = the surface of the cushion on it
//   world.doors     [{ id, to, x, z, yaw, title, in, aside, shown, reach }]; id = the room behind it, the same for
//                   everybody; to = the one I get into, if that is another (`out` above); title = that one's; yaw = heading
//                   walking through. For a cat that walks out: in { x, z } is behind the opening, 0.6 m past
//                   the wall, aside { x, z } from there round the corner, where people in the room no longer
//                   see it. shown is false while the camera is behind this wall, which is then left out:
//                   nothing beyond the door may be drawn at that time, it would float in the air. reach: how near
//                   one is taken through — only a gate of the garden has one, it is wider than a door. side: true for the two
//                   beside the hall's own in the garden: only who comes `back` out of it starts there
//   world.doorTo(id, at)   the one of world.doors that leads to that room at the moment `at` (ms), or null. On which
//                   place which artist's door stands changes every hour; a room that stands keeps its own until it is
//                   opened again. What has to be the same for everybody, whenever they came in, asks this (the cats)
//   world.catSpots  [{ x, z, yaw }] 6 to 12 places on the floor to lie down for a while, the quietest first, away from
//                   where people stand, come in and sit down; yaw looks into the room. route() ends right on them
//   world.catWalk   [{ x, z }, …] 6+ free floor points
//   world.gift      where the box for presents stands in an artist's room or an atelier (js/hall-giftbox.js): { x, z, r, yaw,
//                   stand: { x, z, yaw } }, yaw = the way its front looks, stand = where one uses it; null anywhere else.
//                   An atelier's (js/hall-atelier-room.js) is smaller: also { size, tall, low, reach, view }
//   world.post      the signpost to the artist's atelier beside it (js/hall-atelier-sign.js): { x, z, r, yaw, stand, id, title, mine },
//                   id = the atelier's room; null where there is none, or none I may go into
//   world.setYards([yard | null × 10], room)   what stands in the yards of a village (js/hall-yard-plan.js) and how its houses look; room: the id
//                   of the village meant, the one I am in if left out — so it can be told before that is opened. Things are something to walk
//                   round and to sit on, for everybody. Returns { x, z } or null, as setLots does. world.covered() -> [plot]: the places in my
//                   yard where nothing can be planted because of them
//   world.setCommons(gifts, room)   what has been given to the village (js/hall-commons-plan.js): as setYards, and it returns the same.
//                   world.pick then also answers { kind: 'given', spot, key, seat, x, z, index }
//                   A yard is as large as its `size` says (A YARD GROWS, js/hall-village-plan.js): fence, ground and what one walks round reach back that
//                   far, before one's eyes if it has just grown. world.yardDeep(n) -> how many metres in from its gap yard n (1…10) ends now
//   world.yard      my own yard, while it is arranged; null where I have none: show(yard) it looks like this from now on, at once (returns what setYards
//                   returns) · hold(i | null) -> THREE.Group, thing i and what stands on it taken out to be moved about · place(thing, y) -> { x, y, z, ry }
//                   · pick(x, y) -> { kind: 'yard-thing', index } | null · ground(x, y) -> { u, d } | null, both from a pointer's place ·
//                   airy(yes) what is above the way in gives way ·
//                   look(on, part, side) the camera looks down at all of it, however large it is, with the lower part (0.4) of the screen and that much of its right
//                   side (0) covered; the house is half there as long as something stands behind it · zoom: how near it has been brought since, 1: as at first
//                   world.pick then also answers { kind: 'yard-thing', lot, index, key, seat, x, z }: x, z its middle; seat: one of
//                   world.seats, or null
//   world.homes     the houses of the garden's lane, [] where there is none; world.setHomes(list) says who lives there, world.setInside(list, mine)
//                   whether somebody is in there now (gone again with every new owner); world.sign: the
//                   sign at its end, { x, z, r, stand }, or null (THE LANE, js/hall-garden-plan.js). world.homeKept = home => bool:
//                   set by js/hall.js, nobody else moves in there now; world.shutHome(owner's id): its door did not open
//   world.lots      the ten lots of an ateliers' village (js/hall-village-plan.js), [] anywhere else: [{ n, state, person, x, z, yaw,
//                   home }], home: the one of world.homes that stands there. world.setLots(lots, { choosing, room }) says whose they
//                   are, lots: [{ lot, state, person }] as the database has them; room: the id of the village meant, the one I am
//                   in if left out — so it can be told before that is opened. Until then nothing is
//                   to be seen there (state ''). Neither such a lot nor a free one has a house, a fence or a door: one walks over it. choosing: I may take one
//                   of the free ones: then they show, and can be pressed. Returns { x, z }, where my doll has to go because
//                   there is a fence or a house now where it stands, or null. It does what setHomes does in the lane
//   world.letter    (in an atelier) where letters of invitation stand by the door: { x, z, w, d, h }, or null. Put there by
//                   js/hall-atelier-letters.js; gone with the room, and whenever that is built anew
//   world.artAt(x, z)            the art somebody standing there is looking at, or null
//   world.flowerSpot(art, i)     { x, z, yaw, s } place, turn and size of the i-th flower under an artwork
//   world.settle(x, z, r)        { x, z } the nearest free place for a body of radius r
//   world.route(ax, az, bx, bz)  [{ x, z }, …] a walkable path ending at b (or as near as it gets).
//                                It keeps clear of doors it is not meant for
//   world.entry(seat, from)      { x, z, straight } where one gets down to crawl into a tent, or null: its entrance is blocked, or there
//                                is no way to it from `from`
//   world.pick(clientX, clientY) { kind: 'art', art } | { kind: 'seat', seat } | { kind: 'door', door }
//                                | { kind: 'floor', x, z } | { kind: 'cat', cat } | { kind: 'plant', plant }
//                                | { kind: 'pad', pad } | { kind: 'gift', gift } | { kind: 'workshop', x, z } | { kind: 'shop', shop: 'goods' | 'furniture', x, z } | { kind: 'post', post } | { kind: 'basket' } (world.basket: { x, z, r, sign } of the water pistols and their signpost, or null: js/hall-water.js) | { kind: 'sign', sign } | { kind: 'home', home } | { kind: 'lot', lot, x, z } | { kind: 'letter' } | null
//   world.plants = null          the garden's Hall.plants, while one is in it: what else a tap may hit
//   world.setPlants([Plant])     what stands in this zone of the garden: from now on one walks round it, and a grown
//                                big tree has its bench (more places in world.seats) and its sign. Returns { x, z },
//                                where my doll has to go because something has come up where it stands, or null.
//                                The benches there are follow from the plants alone, the same for everybody
//   world.showPlots(on, { taken, flowerOnly })   the free places to plant show themselves; in a village those on my own lot;
//                                               world.pick goes through the things of a yard to them
//   world.setAtelier(state, { grow })   the atelier one is in looks like this from now on. When it has gone up a level it
//                                is built anew, with grow: the walls glide there. Returns { x, z, up }: by how much
//                                everything in the room has got other coordinates (the room is centred; move the dolls by
//                                it), and whether it has grown; null outside an atelier
//   world.atelier                what js/hall-atelier-room.js calls land, while one is in an atelier (lift, thingAt, board)
//   world.overview(on)           the camera draws back and up until the whole room is there, and later goes back
//   (in an atelier) world.pick also answers { kind: 'thing', index, seat, x, z }: seat, the nearest place to sit on it, or null; x, z
//                                where it was hit; and { kind: 'board' }
//   world.windows   [{ x, z, yaw }] where a window meets the floor; yaw looks out of it
//   world.folk = []              the people who live here (js/hall-folk.js), { key, x, y, z, high } each; pick answers { kind: 'folk', key, x, z }
//   world.less                   the phone cannot keep up and draws less of what is only there to be pretty (js/hall-pace.js)
//   world.cats = []              the cats in the room, { x, y, z } each: what a tap may hit besides
//   world.onTap = (hit, event) => {}   a tap or click on the scene that was not a drag
//   world.catsWide = cat => bool       may a finger just beside this one mean the cat? (Not while the floor itself is what is pressed.)
//   world.walk()                 { x, z, run } the direction being steered, in world space, length 0..1
//   world.follow({ x, z, yaw, moving, seated, petting, along, keep, loft }, dt)   keeps the camera on my doll; dragging
//                                turns the camera all the way round it. petting: { x, z } the cat I am stroking
//                                or null; the camera comes up to the two of them meanwhile. along: the same for
//                                somebody I am eating with; { x, z, gap, back }: for all who dance with me, gap metres across, and never
//                                nearer than the visitor has the camera; high: from at least so steep above (rad). keep: { x, y, z, top }
//                                a cat that is to be seen above the page's buttons, whose upper edge is top
//                                css pixels down, or null
//   world.turnTo(yaw, only, pace) glides the camera round until it looks along yaw (pace: 4.4, less is slower). only: round, and nothing
//                                else — it stays as far off and as steep as the visitor has put it
//   world.across(a, b, front, others, both)   glides round to where a and b are next to one another on the screen; front:
//                                the way a sits, to be seen from before, or null; others: [{ x, z }] who may
//                                stand in the way; both: two dolls face to face, seen from the side
//   world.hand                   seconds since the visitor has turned the camera by hand, or by keys
//   world.far                    how far off the visitor wants the camera, metres; changes when they zoom
//   world.closeUp(target|null)   target { x, z, yaw }: in front of the doll's face, for the wardrobe. Says
//                                which way the doll should look for it, so that nothing stands between.
//                                The wardrobe's sheet covers the lower 52 % of an upright screen, or
//                                the right 400 px of a wide one: the doll stands in the middle of what
//                                is left, whole, and dragging turns the camera round it a little
//   world.enabled = true|false   false: ignore input (a panel is open)
//   world.picture(work)          the loaded picture of a work, an <img> or a <canvas>, or null (for picking colours)
//   world.busy                   true while the room still moves by itself (camera glide, picture fading in)
//   world.sky                    what the changing sky (js/hall-sky-plan.js) is like at this moment, or null where that is switched off.
//                                The same object every frame: read it, do not keep it
//   world.lights = [lamp, …] | null      more lamps that stand about out of doors for a while (js/hall-sky-lamps.js, set; a picnic's): the same array as long as they are the same
//   world.carried = [lamp] | null        the one somebody of the village holds (js/hall-folk.js, set); not while world.folk is empty, for then they are not there to be seen
//   world.update(dt), world.render(), world.resize(), world.dispose()
//   world.photo                  for js/hall-backdrop.js alone: photos of all this, taken through another camera.
//                                plan: the ground plan that stands · see(camera): what that camera is behind is left out, and nothing gives way,
//                                for nobody is there · back(): as the hall's own camera has it again · bare(draw): draw() while whatever is there for me alone is gone (names, the way to an
//                                atelier, my arch of flowers, free lots: everything whose userData.unseen is set), whatever happens in it ·
//                                pictures() -> Promise: all that are to come have come; hung: they are where they belong · labels() -> Promise: the
//                                letters are there · yard(i): what stands on lot i, or null · gifts(): what stands on the village's common ground · windows, root, gapTo
//
// ONCE MORE, SMALL (js/hall-backdrop.js)
//   A photo is drawn again wherever it is looked at: Hall.world.create({ THREE, lent: renderer, settings, reduced }) is a world without a page.
//   It draws with a renderer of somebody else's, shares what every room uses with the world that renderer belongs to, and
//   hears neither keys nor fingers. Its rooms have `drawn`: what the photo knows about the room as it was then. Nothing is worked out
//   anew that could have changed since; what is not on the photo, or not public any more, keeps its place empty (GONE).
//     room.drawn   { seed, sky, … }   seed: hash of the room's id · sky: the state of the changing sky, or null
//       a room of the hall: b, what plan() found best (see hang) · doors, [Room], by rank · tints, by rank · out: a Room or null · gift: the box is there
//       the garden, a village: artists, [Room] behind the arches · xmas · pads, [key]        (js/hall-garden-land.js)
//   world.openRoom(room, { rooms, rest })   rest() -> Promise: asked for ever so often while it is built, so that nothing has to wait for it
//
// Hall.world.plan(room, rooms, settings) -> the ground plan alone, plain numbers (used here and by tests)
// Hall.world.doorsOf(room, rooms, turn) -> the rooms one can go to from there, the other main rooms first; turn: H.turn() if
//   left out. Which main room an artist's room belongs to never changes
//
// HOW A ROOM IS MADE
//   The plan (where walls, pictures, doors, windows, benches stand) follows from
//   the number of works and the list of rooms alone, so that people who see each
//   other live have the same room round them. Never from a picture's size.
//   Nor does any place in it follow from the time: the hour only says which artist is behind which door, the day which
//   of their works stands beside it (js/hall-core.js, "the way to the artists' rooms").
//   In a main room there is more wall to each picture than elsewhere (ROOMY), and beside every door to an artist's room
//   an easel with a picture out of there (STALL; drawn by js/hall-garden-easels.js, all of them together). An easel is a
//   face of its own before the wall: in plan.faces and plan.stalls, not in plan.walls, and something to walk round. It is
//   on the far side of its door and turned toward the entrance, or away from the window and the gate in the far wall.
//   A wall is a group of its own: face, frames, windows, doors. The camera turns
//   freely round the doll and may end up behind a wall; that wall is then left
//   out, like the open side of a doll's house.
//   Nothing that stands still is lit while drawing: the light is worked out once
//   into its colours, equally bright on every wall. The scene's lamps are for
//   what moves (dolls, cat, flowers), and the sun turns with the camera so that
//   those are sunlit from whichever side one looks.
//   Outdoors evening, night and rain are one colour laid over the finished picture (THE CHANGING SKY, below), which costs a draw
//   call and leaves every model as it is. What is see-through is drawn after it and keeps its own colours: such a thing
//   leaves no depth, so a speech bubble before the horizon would be dark only as far as there is land behind it. The
//   pictures on the easels come after it as well, being works of art.
//   A wall and everything on it are measured in the wall's own space: u to the
//   right along it as seen from the room, y up, d into the room.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, turnTo, ease, smooth, forward, rng, hash } = H.util;

  // ---------- measurements, in metres ----------
  const WALL = { h: 4.6, t: 0.36, edge: 0.55 };                        // edge: from a corner to the first thing on the wall
  const CELL = { art: 3.3, door: 2.3, window: 1.95, intro: 2.9, words: 2.9, gate: 3.2 };      // the length of wall each thing is given; words: the hall's own, in the first main room; gate: out into the garden
  const ROOMY = { ...CELL, art: 3.95, lead: 2.5, most: 3.65 };         // in a main room, where there is more air between the pictures; lead: the easel beside a door; most: a picture grows no wider for all that
  const PIC = { gap: 0.64, h: 2.5, area: 5.6, y: 2.24, low: 0.95, mat: 0.095, rim: 0.075 };
  const DOOR = { w: 1.5, spring: 1.75, deep: 1.25 };
  const HALO = 0.46;                                                   // so far round a frame there is some of its shadow
  const WOOD = { front: 0xf7eddf, back: 0xcfa584, lip: 0xdcbfa2, mat: 0xfffaf0, plate: 0xecd8b6 };      // the first three lie over the grain
  const STAND = { out: 2.05, left: 0.25 };                             // where one stands to look at a picture
  const FINGER = 24;                                                   // px about a cat that count as the cat
  const KEEP = 0.15;                                                   // frames and skirting: bodies stay this much further from a wall
  const PAD = 0.038;                                                   // a seat's cushion rises this much above the wood
  const SEAT_GAP = 0.76, MAX_DOORS = 8, FRONT = 2, DOOR_BERTH = 1.02;
  // The easel beside a door: so far from the door's middle and from the wall, turned that much toward whoever comes in (at the
  // far wall, at a side); what it takes of the floor, along the wall and into the room; and where one stands before it: a step
  // toward the door, so that the camera sees both past the doll. side: no further to a side than this is one before it, so
  // that whoever comes out by the door is not.
  const STALL = { off: 2.1, d: 0.78, turn: [0.16, 0.42], w: 1.56, deep: 1.2, out: 2.1, aside: 1.2, side: 1.4, L: 2.2 };
  const MOST = 120;                                                    // pictures in one room, the newest: more would not fit a phone's memory
  const WIN = (H.window && H.window.SIZE) || null;                     // no window file, no windows
  const AT = H.sky ? H.sky.TINT_AT : -20;                              // when in a frame the colour of the sky is laid over the rest

  const V = H.village || null;                                         // nor hall-village-plan.js, no ateliers' village
  const LAND = H.gardenLand || null;                                   // nor this file, no garden
  const HOME = () => H.atelierRoom || null;                            // nor this one, no atelier (it comes after the first room is open: js/hall-open.js)
  const STANDS = H.gardenEasels && H.gardenEasels.INDOORS ? H.gardenEasels : null;      // nor this one, no pictures beside the doors
  // The ways out of a plan, that little door too, whether it can be opened by this visitor or not.
  const isDoor = it => it.kind === 'door' || it.kind === 'gate', wider = it => (it.w ? (it.w - DOOR.w) / 2 : 0);      // by how much a gate is wider than a door, to either side

  // While a new version arrives, an older hall-core.js may still be the one that answers.
  const today = H.today || (() => 0), turnAt = H.turn || (() => 0), artistRooms = H.artistRooms || (rooms => rooms.filter(r => r.kind === 'artist')), leadOf = H.leadOf || (room => room.works[0] || null);

  const GONE = Object.freeze({ id: 0, title: '', thumb: '', image: '' });
  H.world = { create, plan, doorsOf, GONE };

  // ==================== the ground plan ====================
  // The main rooms, and which artists' rooms belong to each of them: the newest to the first, the next ones to the second.
  // That hangs on the list of rooms alone, never on the time. each: so many of theirs can have a door there.
  function homes(rooms) {
    const mains = rooms.filter(r => r.kind === 'main'), artists = rooms.filter(r => r.kind === 'artist');
    const each = MAX_DOORS - Math.min(4, Math.max(0, mains.length - 1)), size = Math.max(each, Math.ceil(artists.length / Math.max(1, mains.length)));
    return { mains, each, of: i => artists.slice(i * size, (i + 1) * size), at: id => Math.floor(Math.max(0, artists.findIndex(r => r.id === id)) / size), place: id => artists.findIndex(r => r.id === id) % size };
  }
  function doorsOf(room, rooms, turn = turnAt()) {
    const { mains, each, of, at } = homes(rooms);
    // With more artists than doors those whose turn it is not are in the menu, until it comes.
    if (room.kind === 'main') return [...mains.filter(r => r.id !== room.id).slice(0, 4), ...artistRooms(of(Math.max(0, mains.findIndex(r => r.id === room.id))), turn).slice(0, each)];
    const home = mains[at(room.id)]; return home ? [home] : [];
  }
  // Doors and windows spread evenly among p pictures.
  function weave(p, others) {
    const out = Array(p).fill('art'), n = others.length;
    for (let j = n - 1; j >= 0; j--) out.splice(Math.round((j + 1) * p / (n + 1) + (j + 1 < (n + 1) / 2 ? -0.01 : 0.01)), 0, others[j]);
    return out;
  }
  // Two kinds in turn, the more frequent one outside.
  function mixed(windows, doors) {
    const w = Array(windows).fill('window'), d = Array(doors).fill('door'), [a, b] = d.length >= w.length ? [d, w] : [w, d], out = [];
    a.forEach((k, i) => { out.push(k); if (i < b.length) out.push(b[i]); });
    return out;
  }
  // So deep a main room is at least with none, one and two doors in its far wall: nearer to them, a telephone held upright
  // does not show them all at once.
  const DEEP = [8, 11, 14.5], FAR_SIGN = { small: 1.2, sign: 3.07 };      // the names over those two doors are read from across the room
  // An artist's room has its one door in the middle of the near wall (with free-standing walls ASIDE to the right, before
  // the words about the artist: from there the words and the window at the end of the passage beside them are both in
  // sight, even on a telephone); what else hangs there is shared out to its two sides.
  const ASIDE = 2.2;
  function besideDoor(p, windows) {
    const left = Array(Math.ceil(p / 2)).fill('art'), right = Array(Math.floor(p / 2)).fill('art');
    if (windows) right.unshift('window'); if (windows > 1) left.push('window');
    return [left, right];
  }
  // The hall's own words (Hall.intro.foreword) hang in the first main room, in the middle of the wall behind whoever comes in: one
  // reads them on looking round, and on coming back from the garden or an artist. No wall has room to spare, and this is the
  // one with nothing but pictures and perhaps a window: those move together a little (spread), at most by about 2.2 m (1 m in a full room); every
  // other wall, the doors, easels and benches stay where they are, and so does the order of the pictures. The room is chosen
  // as if there were no words. Of two places in the middle it is the one nearer to where one comes in. view: p.view.
  function withWords(kinds, view) { const n = kinds.length / 2, i = view > 0 ? Math.floor(n) : Math.ceil(n); return [...kinds.slice(0, i), 'words', ...kinds.slice(i)]; }
  const lengthOf = (kinds, C = CELL) => kinds.flat().reduce((n, k) => n + C[k], 0);
  // How many windows each wall gets: far, right, near, left. Two or three to a room, well apart, and always one on the
  // far wall: whoever comes in has the sea before their eyes at once, on a narrow telephone too.
  const WINDOWS = {
    artist: [[1, 0, 1, 0], [1, 0, 2, 0], [1, 1, 0, 1], [1, 0, 0, 1], [1, 0, 1, 1], [1, 1, 1, 0]],
    main: [[1, 1, 0, 1], [1, 0, 0, 1], [1, 1, 0, 0], [1, 0, 1, 0]],
  };
  // What hangs left and right of that window. In an artist's room it is first in the row, next to the words about them;
  // elsewhere it is in the middle, and among free-standing walls exactly at the end of the passage between those.
  // The garden's gate is right beside it: in sight at once, too.
  // To the left and right of them stand the hour's first two doors to artists' rooms, each with its easel on the far side:
  // window, gate and both doors are in the middle of what one sees on coming in, on a telephone held upright too.
  function besideFar(p, front, intro, gate) {
    if (intro) return [[], ['intro', ...Array(p).fill('art')]];
    const left = Array(Math.ceil(p / 2)).fill('art'), right = Array(Math.floor(p / 2)).fill('art');
    if (front > 1) left.push(['lead', 'door']); if (front) right.unshift(['door', 'lead']);
    return [left, [...Array(gate).fill('gate'), ...right]];
  }
  // A main room's side wall, from the far corner to the near one: first a door and its easel, if it has such a pair, then
  // the other doors and the window among the works. An easel stands on the far side of its door, that is in the corner or
  // where one gets to last: from the entrance the door is seen past nothing, and the easel turned toward one beyond it.
  function alongSide(p, windows, doors, leads) {
    let left = leads; const pair = k => (k === 'door' && left-- > 0 ? ['lead', 'door'] : k), first = leads ? [pair('door')] : [];
    return [...first, ...weave(p, mixed(windows, doors - first.length).map(pair))];
  }
  const turned = line => line.map(k => (Array.isArray(k) ? k.slice().reverse() : k)).reverse();
  // The doors that are not in the far wall go to the two sides in turn, the right one first. The wall behind whoever comes
  // in gets one only when there is no room left.
  function doorSplits(k, front) {
    const rest = k - front, r = Math.min(3, Math.ceil(rest / 2)), l = Math.min(3, rest - r); return [[front, r, rest - r - l, l]];
  }
  // Tries every sensible way of sharing the works out over four walls (and, with many works, walls standing free in
  // the middle) and keeps the best: small, not too long, no bare stretches, windows and doors well spread.
  // settings: the site options; only the garden's pads and the box for presents ask.
  function plan(room, rooms = [], settings = {}) {
    if (room.drawn) return onceMore(room, rooms, settings);
    if (room.kind === 'atelier' && HOME()) return HOME().plan(room, rooms, settings);
    if (room.kind === 'gallery' && H.drawRoom) return furnish(H.drawRoom.plan(room, rooms, { face, tall: WALL.h }), settings);       // members' drawings: a room like any other, but for what hangs there
    if (room.kind === 'garden' && LAND) {
      const g = LAND.plan(room, rooms, settings), tree = HOME() && HOME().tree(rooms, H.gardenPlan.zoneOf(room.id));      // the tree with the door to my own
      if (tree) { g.tree = tree; g.pots.push({ kind: 'home', x: tree.x, z: tree.z, r: tree.r, tall: 2.4 }); g.blocks.push({ x: tree.x, z: tree.z, r: tree.r }); } return g;
    }
    // The first main room has the way out into the garden, once there is one.
    const yard = LAND && room.kind === 'main' && rooms.find(r => r.kind === 'main').id === room.id ? rooms.find(r => r.kind === 'garden') : null, gate = yard ? 1 : 0;
    const n = Math.min(MOST, room.works.length), artist = room.kind === 'artist', now = Date.now(), day = today(now), doors = doorsOf(room, rooms, turnAt(now)), k = doors.length;
    // A main room's doors to artists' rooms: so many of them in the far wall, the others in the right side and the left one in
    // turn (rankDoors). Each has its easel; the pictures on those are none of the room's own, and do not count when it comes
    // to walls in the middle.
    const heads = artist ? 0 : doors.filter(r => r.kind === 'artist').length, front = Math.min(FRONT, heads), others = STANDS ? heads - front : 0, beside = [STANDS ? front : 0, Math.ceil(others / 2), 0, Math.floor(others / 2)], C = artist ? CELL : ROOMY;
    const isles = [{ rows: 0, cols: 0, q: 0, hold: 0, w: 0, d: 0 }];
    if (n > 20) {
      // Always two abreast: from the entrance one looks down the passage between them, to the window at its end.
      const cols = 2;
      for (let rows = 1; rows <= 6; rows++) for (let q = 2; q <= 4; q++) {
        const face = q * C.art + 0.5, hold = rows * cols * 2 * q - (artist ? 1 : 0);
        if (hold <= n - 6 && hold >= n * 0.25) isles.push({ rows, cols, q, hold, face, w: cols * face + (cols - 1) * 2.7 + 7, d: 10 + rows * WALL.t + (rows - 1) * 5.4 });
      }
    }
    const round = v => Math.ceil(v * 2 - 0.01) / 2, A = C.art, edge = 2 * WALL.edge
    const bare = (len, L, things) => (things ? 1.2 * (L - edge - len) * (L - edge - len) / (things + 1) : 60);
    let best = null;
    for (const isle of isles) {
      const out = n - isle.hold, intro = artist && !isle.rows ? 1 : 0;
      for (const win of WINDOWS[artist ? 'artist' : 'main']) for (const ds of artist ? [[0, 0, k, 0]] : doorSplits(k, front)) {
        // What hangs on each wall besides pictures, and about how many of those bring the walls to a pleasant shape.
        const e = [0, 1, 2, 3].map(i => win[i] * CELL.window + ds[i] * CELL.door + (beside[i] && beside[i] * C.lead) + (i ? 0 : intro * CELL.intro + gate * CELL.gate)), windows = win[0] + win[1] + win[2] + win[3];
        const half = (out * A + e[0] + e[1] + e[2] + e[3]) / 2, f0 = (half * 0.53 - e[0]) / A, r0 = (half * 0.47 - e[1]) / A;
        const fixed = (isle.rows ? 40 : 0) + (artist ? ds[2] * 3 : ds[2] * 40) + (artist ? 0 : win[2] * 24);
        for (let f = Math.max(intro && out ? 1 : 0, Math.floor(f0 - 1)); f <= Math.min(9, out, Math.max(1, Math.ceil(f0 + 1.5))); f++) {
          for (let r = Math.max(0, Math.floor(r0 - 1)); r <= Math.min(9, out - f, Math.max(1, Math.ceil(r0 + 1.5))); r++) for (let l = Math.max(0, r - 1); l <= Math.min(r + 1, out - f - r); l++) {
            const m = out - f - r - l; if (m > 9) continue;
            const F = isle.rows ? CELL.window + 2 * Math.max(...besideFar(f, front, 0, gate).map(t => lengthOf(t, C))) : f * A + e[0], R = r * A + e[1], L = l * A + e[3], N = artist && k ? CELL.door + 2 * Math.max(...besideDoor(m, win[2]).map((t, i) => lengthOf(t) + (isle.rows ? (i ? -ASIDE : ASIDE) : 0))) : m * A + e[2];
            const W = Math.max(9, isle.w, round(Math.max(F, N) + edge)), D = Math.max(isle.rows ? 8 : DEEP[front], isle.d, round(Math.max(R, L) + edge)), area = W * D;
            // A main room is rather wide than deep: what is in its far wall must not be far away from whoever comes in.
            const shape = artist ? 3 * Math.abs(W - 1.12 * D) + Math.max(0, Math.max(W, D) - 20) * 25 : 5 * Math.abs(W - 1.15 * D) + Math.max(0, W - 27) * 45 + Math.max(0, D - 21) * 40 + (front > 1 ? (f % 2) * 45 : 0);
            const cost = fixed + area + shape + Math.abs(r - l) * 5 + m * 3 + Math.abs(windows - (area > 115 ? 3 : 2)) * 14
              + bare(F, W, f + win[0] + ds[0] + intro + gate + beside[0]) + bare(R, D, r + win[1] + ds[1] + beside[1]) + bare(N, W, m + win[2] + ds[2]) + bare(L, D, l + win[3] + ds[3] + beside[3]);
            if (!best || cost < best.cost) best = { cost, W, D, P: [f, r, m, l], win, ds, isle, intro, gate, yard, front, beside, day, C };
          }
        }
      }
    }
    best.words = !!H.intro && !!H.intro.foreword && settings.hallStoryEnabled !== false && room.kind === 'main' && rooms.find(r => r.kind === 'main').id === room.id;
    const p = hang(best, room, doors);
    // An artist's door has the same colour on both sides of it and wherever it stands: it is the artist's.
    const { mains, place } = homes(rooms), own = r => Math.max(0, mains.length - 1) + place(r.id);
    for (const it of p.doors) it.tint = it.kind === 'gate' ? 2 : artist ? own(room) : it.room.kind === 'artist' ? own(it.room) : it.rank;
    return furnish(p, settings);
  }
  // A room of a photo (room.drawn, above). What is gone has kept its place until all is divided up and furnished; then it is taken out.
  function onceMore(room, rooms, settings) {
    const { drawn } = room; let p;
    if (room.kind === 'garden') { p = LAND.plan(room, rooms, settings); const tree = HOME() && HOME().tree(rooms, H.gardenPlan.zoneOf(room.id)); if (tree) { p.tree = tree; p.pots.push({ kind: 'home', x: tree.x, z: tree.z, r: tree.r, tall: 2.4 }); p.blocks.push({ x: tree.x, z: tree.z, r: tree.r }); } }
    else {
      const C = room.kind === 'artist' ? CELL : ROOMY, b = drawn.b, yard = b.gate ? { id: 'garden', kind: 'garden', title: '', works: [] } : null;
      p = hang({ ...b, isle: { ...b.isle, face: b.isle.q * C.art + 0.5 }, yard, day: 0, C }, room, drawn.doors); for (const it of p.doors) it.tint = it.kind === 'gate' ? 2 : drawn.tints[it.rank] || 0; furnish(p, settings);
    }
    const there = it => it.work !== GONE, off = new Set(p.arts.filter(it => !there(it) && it.kind === 'easel').map(it => it.wall));
    for (const it of p.arts) if (!there(it)) it.work = null; for (const it of p.doors) if (it.peek === GONE) it.peek = null;
    p.arts = p.arts.filter(it => it.work); p.faces = p.faces.filter(w => !off.has(w)); if (p.stalls) p.stalls = p.stalls.filter(it => it.work); return p;
  }
  // The number everything follows from that differs from room to room and looks as if it were by chance.
  const seedOf = room => (room.drawn ? room.drawn.seed : hash(room.id));

  const face = (x, z, yaw, L, h) => { const f = forward(yaw); return { x, z, yaw, L, h, f, r: { x: -f.z, z: f.x }, items: [] }; };
  const on = (w, u, d) => ({ x: w.x + w.r.x * u - w.f.x * d, z: w.z + w.r.z * u - w.f.z * d });
  // Places things of these kinds side by side in the middle of the stretch from `a` to `b`. What is in a list of its own, a
  // door and the easel before the wall next to it, stays close together, whatever room there is between the others.
  function spread(w, kinds, a, b, C, most = 1.5) {
    const total = lengthOf(kinds, C), gap = Math.min(most, (b - a - total) / (kinds.length + 1));
    let u = (a + b) / 2 - (total + gap * (kinds.length - 1)) / 2;
    for (const k of kinds) {
      const both = [k].flat().map(kind => { const it = { kind, u: u + C[kind] / 2, wall: w, span: Math.min(C.most || Infinity, C[kind] + gap) }; u += C[kind]; return it; });
      if (both.length > 1) both.find(it => it.kind === 'lead').beside = both.find(it => it.kind === 'door'); w.items.push(...both); u += gap;
    }
  }
  function hang(b, room, doors) {
    const { W, D, isle, C } = b, q = Math.PI / 2;
    // Clockwise from the wall one faces on entering, each from left to right: the round one walks.
    const walls = [face(0, -D / 2, 0, W, WALL.h), face(W / 2, 0, -q, D, WALL.h), face(0, D / 2, Math.PI, W, WALL.h), face(-W / 2, 0, q, D, WALL.h)];
    walls.forEach((w, i) => {
      const a = -w.L / 2 + WALL.edge, z = -a;
      if (i === 0) {
        const [left, right] = besideFar(b.P[0], b.front, b.intro, b.gate), half = CELL.window / 2;
        if (isle.rows) { spread(w, left, a, -half, C); w.items.push({ kind: 'window', u: 0, wall: w }); spread(w, right, half, z, C); } else spread(w, [...left, 'window', ...right], a, z, C, b.front ? 0.35 : 1.5);
      } else if (i === 2 && room.kind === 'artist' && b.ds[2]) {
        const [left, right] = besideDoor(b.P[2], b.win[2]), half = CELL.door / 2, u = isle.rows ? -ASIDE : 0;        // this wall's left is the room's right
        spread(w, left, a, u - half, C); w.items.push({ kind: 'door', u, wall: w }); spread(w, right, u + half, z, C);
      } else if (room.kind === 'main' && i !== 2) { const line = alongSide(b.P[i], b.win[i], b.ds[i], b.beside[i]); spread(w, i === 1 ? line : turned(line), a, z, C); }
      else { const line = weave(b.P[i], mixed(b.win[i], b.ds[i])); spread(w, b.words && i === 2 ? withWords(line, facing(walls[0])) : line, a, z, C); }
    });
    const islands = [];
    for (let row = 0; row < isle.rows; row++) for (let col = 0; col < isle.cols; col++) {
      const x = (col - (isle.cols - 1) / 2) * (isle.face + 2.7), z = ((isle.rows - 1) / 2 - row) * (5.4 + WALL.t);      // row 0 is the nearest
      const near = face(x, z + WALL.t / 2, 0, isle.face, WALL.h - 0.45), far = face(x, z - WALL.t / 2, Math.PI, isle.face, WALL.h - 0.45), end = isle.face / 2 - 0.25;
      const first = room.kind === 'artist' && !row && col === 1;        // the words: right of the passage, so that the sea shows beside them
      spread(near, first ? ['intro', ...Array(isle.q - 1).fill('art')] : Array(isle.q).fill('art'), -end, end, C); spread(far, Array(isle.q).fill('art'), -end, end, C);
      islands.push({ x, z, w: isle.face, d: WALL.t, row, faces: [near, far] });
    }
    // The newest works are the first ones seen: with walls in the middle, those on the side turned to the entrance.
    const front = islands.filter(k => !k.row); if (room.kind === 'artist') front.reverse();      // beginning beside the words
    const order = [...front.map(k => k.faces[0]), ...walls];
    for (let row = 0; row < isle.rows; row++) { const line = islands.filter(k => k.row === row); if (row) order.push(...line.map(k => k.faces[0])); order.push(...line.reverse().map(k => k.faces[1])); }
    const p = { b, W, D, room, walls, islands, faces: [...walls, ...islands.flatMap(k => k.faces)], arts: [], doors: [], windows: [], stalls: [], intro: null, foreword: null };
    const works = room.works.slice(); if (room.kind === 'main') p.view = facing(walls[0]);
    // Which door leads where: `rank` is a door's place among doorsOf(room, rooms, turn), and never changes. The far wall's
    // left door is the hour's first artist's, its right one the second's; the next ones' are in the sides, from the far end on,
    // the right and the left one in turn. The other main rooms' are the last.
    const ranks = rankDoors(walls, doors);
    for (const w of order) for (const it of w.items) {
      if (it.kind === 'art' && works.length) { it.work = works.shift(); p.arts.push(it); }
      else if (it.kind === 'door' && ranks.has(it)) { it.rank = ranks.get(it); it.room = doors[it.rank]; it.peek = glimpsed(it.room, b.day); if (w === walls[0]) Object.assign(it, FAR_SIGN); p.doors.push(it); }
      else if (it.kind === 'gate') { Object.assign(it, LAND.GATE, { room: b.yard }); p.doors.push(it); }
      else if (it.kind === 'lead') { const e = stall(it, doors[ranks.get(it.beside)], b.day); if (e) { p.stalls.push(e); p.arts.push(e); p.faces.push(e.wall); } }
      else if (it.kind === 'window') { if (WIN) p.windows.push(it); } else if (it.kind === 'intro') p.intro = it; else if (it.kind === 'words') p.foreword = it;
    }
    return p;
  }
  // The easel beside a door, with the day's picture out of the room behind that. It is a face of its own, before the wall:
  // in faces, but not in walls. Near the door, whatever length of wall is left empty behind and beyond it.
  function stall({ wall: w, beside: door }, of, day) {
    const work = STANDS && of && leadOf(of, day); if (!work) return null; const s = Math.sign(w.items.find(k => k.beside === door).u - door.u), at = on(w, door.u + s * STALL.off, STALL.d);
    const e = face(at.x, at.z, turnTo(w.yaw - s * STALL.turn[w.yaw === 0 ? 0 : 1], 0), STALL.L, STANDS.INDOORS.tall), it = { kind: 'easel', u: 0, wall: e, span: STALL.L, work, of, door };
    it.stand = { ...on(e, -s * STALL.aside, STALL.out), yaw: e.yaw }; it.floor = { ...on(w, door.u + s * STALL.off, STALL.deep / 2), w: w.r.x ? STALL.w : STALL.deep, d: w.r.x ? STALL.deep : STALL.w }; e.items.push(it); return it;
  }
  // Where one stands to look at a picture.
  const before = it => it.stand || on(it.wall, it.u - STAND.left, STAND.out);
  // Every door's place in the list of rooms one can go to from here.
  function rankDoors(walls, doors) {
    const of = w => w.items.filter(it => it.kind === 'door'), heads = doors.map((r, i) => i).filter(i => doors[i].kind === 'artist'), out = new Map();
    const far = of(walls[0]), right = of(walls[1]), left = of(walls[3]).reverse(), order = [...far];
    for (let i = 0; i < Math.max(right.length, left.length); i++) { if (right[i]) order.push(right[i]); if (left[i]) order.push(left[i]); }
    order.push(...of(walls[2])); [...heads, ...doors.map((r, i) => i).filter(i => !heads.includes(i))].forEach((rank, i) => { if (order[i]) out.set(order[i], rank); });
    return out;
  }
  // One of its room's pictures is seen through a door: never the one that stands beside it.
  function glimpsed(room, day) { const lead = room.kind === 'artist' ? leadOf(room, day) : null; return room.works.find(k => k !== lead) || null; }
  // The middle of what is to be in sight at once on coming in: the window to the sea, the gate and the doors beside them.
  function facing(w) {
    const l = w.items.filter(it => it.kind === 'window' || it.kind === 'door'); if (!l.some(it => it.kind === 'door')) return l.length ? l[0].u : 0;
    const a = l[0], b = l[l.length - 1]; return (a.u - CELL[a.kind] / 2 + b.u + CELL[b.kind] / 2) / 2;
  }

  // ---------- what stands on the floor ----------
  // Low things only (nothing above 1.3 m): one looks over them at the pictures.
  function furnish(p, settings) {
    const { W, D } = p, r = rng(seedOf(p.room)), benches = [], blocks = [], pots = [], rugs = [];
    const bench = (id, x, z, yaw, n) => {
      const f = forward(yaw), w = n * SEAT_GAP + 0.1, side = Math.abs(f.x) > 0.5;
      benches.push({ kind: 'bench', id, x, z, yaw, w, d: 0.5, seats: Array.from({ length: n }, (_, k) => { const u = (k - (n - 1) / 2) * SEAT_GAP; return { id: id + k, x: x - f.z * u, z: z + f.x * u, yaw, y: H.SEAT_Y, top: H.SEAT_Y + PAD }; }) });
      blocks.push({ x, z, w: side ? 0.5 : w, d: side ? w : 0.5 });
    };
    // The four corners, and what hangs beside each: a plant for every one that has room for it.
    const corners = p.walls.map((w, i) => {
      const prev = p.walls[(i + 3) % 4], first = w.items.length ? w.items[0] : null, last = prev.items.length ? prev.items[prev.items.length - 1] : null;
      const near = (it, end) => it && Math.abs(it.u - end) < CELL[it.kind] / 2 + WALL.edge + 0.35 ? it.kind : null;
      return { i, at: d => { const a = on(w, -w.L / 2 + d, d); return a; }, kinds: [near(first, -w.L / 2), near(last, prev.L / 2)] };
    });

    const inner = Math.min(W, D) / 2;
    if (p.islands.length) {
      // At the outer ends of the free walls, out of everybody's way, facing the pictures at the side.
      for (const s of [-1, 1]) for (const k of p.islands) if (!p.islands.some(o => o.row === k.row && (o.x - k.x) * s > 0.1)) bench((s < 0 ? 'l' : 'r') + k.row, k.x + s * (k.w / 2 + 0.33), k.z, -s * Math.PI / 2, 2);
    } else if (inner >= 5.4) {
      // A round bench with a bed of flowers in it: whichever way one sits, there are pictures ahead.
      const R = inner >= 6.4 ? 1.22 : 1.02, n = inner >= 6.4 ? 8 : 6;
      benches.push({ kind: 'ring', id: 'c', x: 0, z: 0, r: R, seats: Array.from({ length: n }, (_, k) => { const yaw = turnTo(k * TAU / n, 0), f = forward(yaw); return { id: 'c' + k, x: f.x * R, z: f.z * R, yaw, y: H.SEAT_Y, top: H.SEAT_Y + PAD }; }) });
      blocks.push({ x: 0, z: 0, r: R + 0.27 }); rugs.push({ x: 0, z: 0, r: R + 0.95 });
      if (W >= 14) for (const s of [-1, 1]) bench(s < 0 ? 'l' : 'r', s * Math.min(W / 2 - 3.8, p.room.kind === 'main' ? W * 0.3 : W), 0, -s * Math.PI / 2, 3);
    } else { bench('c', 0, 0, 0, W >= 9.5 ? 3 : 2); rugs.push({ x: 0, z: 0, r: 1.75 }); }
    // One bench under each window, its back to the sea, looking across the room. Not on the entrance side, where it
    // would stand between the camera and whoever has just come in.
    p.windows.forEach((it, i) => { const at = on(it.wall, it.u, 0.72); if (it.wall !== p.walls[2]) bench('w' + i, at.x, at.z, turnTo(it.wall.yaw + Math.PI, 0), 2); });
    for (const k of p.islands) blocks.push({ x: k.x, z: k.z, w: k.w, d: k.d, wall: true });
    for (const it of p.stalls) blocks.push(it.floor);

    // Only where there is room for them; two doors side by side share the pot between them.
    const kinds = ['orange', 'sprout', 'daisy', 'bush'], from = Math.floor(r() * 4);
    const pot = (kind, at, q, tint) => {
      const seed = Math.floor(r() * 1e9);
      if (blocks.every(b => gapTo(b, at) > q + 0.04)) { pots.push({ kind, x: at.x, z: at.z, r: q, seed, tint }); blocks.push({ x: at.x, z: at.z, r: q }); }
    };
    corners.forEach((c, i) => pot(kinds[(from + i) % 4], c.at(0.45), 0.25));
    // Two small ones by every door, in the gap before the next picture.
    for (const it of p.doors) for (const s of [-1, 1]) pot('small', on(it.wall, it.u + s * (1.12 + wider(it)), 0.26), 0.14, it.tint);
    Object.assign(p, { benches, blocks, pots, rugs, seats: benches.flatMap(b => b.seats) });
    p.gift = (p.room.drawn ? p.room.drawn.gift : H.presents && H.presents(settings)) && H.giftbox && p.intro ? besideWords(p) : null; if (p.gift) blocks.push(p.gift);
    p.post = H.atelierSign && settings.atelierEnabled === true && p.intro && !p.room.drawn ? besideBox(p) : null; if (p.post) blocks.push(p.post);
    p.catSpots = p.room.drawn ? [] : restingPlaces(p, corners); return p;
  }
  // The box for presents stands below the words about the artist, where they begin: further to the right my own doll and
  // the flowers in the middle of the room would hide it from whoever has just come in. One stands a step to its right, so
  // that the camera looks past the doll at it. Never where somebody looks at a picture, comes in, or gets up from a bench,
  // and never so near a seat that stopping there would sit the doll down (SIT_RANGE in js/hall-actors.js).
  function besideWords(p) {
    const w = p.intro.wall, r = H.giftbox.R, body = H.BODY_R + 0.02, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const stands = p.arts.map(before), feet = p.seats.map(q => { const f = forward(q.yaw); return { x: q.x + f.x * 0.62, z: q.z + f.z * 0.62 }; });
    const inside = (a, k) => Math.abs(a.x) < p.W / 2 - k - KEEP && Math.abs(a.z) < p.D / 2 - k - KEEP;
    for (const u of [-1.15, -1, -0.8, -0.5, -0.2, 0.1, 0.4, 0.7, 0.92]) for (const s of [1, -1]) {
      const at = on(w, p.intro.u + u, 0.6), q = on(w, p.intro.u + u + s * 0.76, 1.22);
      if (inside(at, r) && inside(q, body) && p.blocks.every(b => b.wall || (gapTo(b, at) > r + 0.1 && gapTo(b, q) > body)) && stands.every(a => far(a, at) > r + 0.8 && far(a, q) > 0.8)
        && feet.every(a => far(a, at) > r + body && far(a, q) > 0.7) && p.seats.every(a => far(a, q) > 1) && p.doors.every(it => { const d = on(it.wall, it.u, 0); return far(d, at) > DOOR_BERTH + r && far(d, q) > DOOR_BERTH + body; })) return { ...at, r, yaw: turnTo(w.yaw + Math.PI, 0), stand: { ...q, yaw: H.util.heading(q.x, q.z, at.x, at.z) } };
    }
    return null;
  }
  // The signpost to the artist's atelier (js/hall-atelier-sign.js) stands beside that box, on whichever side there is room:
  // so far from it that whoever has just come in sees both, one on each side of their own doll; not before a picture and,
  // if it can be helped, not before a window. In every artist's room, so that everybody walks round the same.
  function besideBox(p) {
    const w = p.intro.wall, r = H.atelierSign.R, body = H.BODY_R + 0.02, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), along = a => (a.x - w.x) * w.r.x + (a.z - w.z) * w.r.z, u0 = p.gift ? along(p.gift) : p.intro.u - 0.8;
    const stands = p.arts.map(before), feet = p.seats.map(q => { const f = forward(q.yaw); return { x: q.x + f.x * 0.62, z: q.z + f.z * 0.62 }; }), inside = (a, k) => Math.abs(a.x) < p.W / 2 - k - KEEP && Math.abs(a.z) < p.D / 2 - k - KEEP;
    for (const strict of [true, false]) for (const k of [1.8, 1.65, 1.95, 1.5, 2.1, 1.35, 1.15, 0.95, 2.4, 2.8, 3.2]) for (const s of [1, -1]) for (const t of [0, 0.35, -0.35, 0.7, -0.7]) {
      const u = u0 + s * k, at = on(w, u, 0.48), q = on(w, u + t, 1.36);
      if (inside(at, r) && inside(q, body) && p.blocks.every(b => b.wall || (gapTo(b, at) > r + 0.28 && gapTo(b, q) > body)) && w.items.every(it => (it.kind === 'art' ? Math.abs(it.u - u) > 1.25 : it.kind !== 'window' || !strict || Math.abs(it.u - u) > 1.1))
        && stands.every(a => far(a, at) > r + 0.5 && far(a, q) > 0.6) && feet.every(a => far(a, at) > r + body && far(a, q) > 0.6) && p.seats.every(a => far(a, q) > 1) && p.doors.every(it => { const d = on(it.wall, it.u, 0); return far(d, at) > DOOR_BERTH + r && far(d, q) > DOOR_BERTH + body; }))
        return { ...at, r, yaw: turnTo(w.yaw + Math.PI, 0), stand: { ...q, yaw: H.util.heading(q.x, q.z, at.x, at.z) } };
    }
    return null;
  }
  // Where a cat may lie on the floor for a minute: in a corner by the plant, at the wall between two pictures, beside a
  // window in the sun, behind a bench. Never where somebody stands to look at a picture, comes through a door or gets up
  // from a bench, nor among the flowers. The quietest first; at least six, well apart.
  function restingPlaces(p, corners) {
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, a) => ({ u: (a.x - w.x) * w.r.x + (a.z - w.z) * w.r.z, d: (w.x - a.x) * w.f.x + (w.z - a.z) * w.f.z });
    const stands = [...p.arts.map(before), ...(p.gift ? [p.gift.stand] : [])], feet = p.seats.map(q => { const f = forward(q.yaw); return { x: q.x + f.x * 0.75, z: q.z + f.z * 0.75 }; });
    const room = a => Math.abs(a.x) < p.W / 2 - H.BODY_R - KEEP && Math.abs(a.z) < p.D / 2 - H.BODY_R - KEEP && p.blocks.every(b => gapTo(b, a) > H.BODY_R + 0.01);
    // k: how strictly people's places are kept free. A small room full of doors has to put up with less.
    const quiet = (a, k) => room(a) && stands.every(q => far(q, a) > 1.15 * k) && feet.every(q => far(q, a) > 0.62 * k)
      && p.doors.every(it => { const q = of(it.wall, a); return q.d > 2.3 * k || Math.abs(q.u - it.u) > 0.35 + wider(it) + 0.8 * k; })
      && p.arts.every(it => { const q = of(it.wall, a); return q.d < 0 || q.d > 0.9 || Math.abs(q.u - it.u) > 1.2 + 0.25 * k; });
    const seen = [], add = (good, yaw, ...places) => seen.push({ good, yaw, places });
    const calm = c => (c.kinds.includes('window') || c.kinds.includes('door') ? 0 : 2) + (c.kinds.includes('intro') ? 1 : 0) + (c.i < 2 ? 0.5 : 0);
    for (const c of corners) add(4 + calm(c), null, ...[0.52, 0.8, 0.9, 1, 1.1, 1.25].map(c.at));
    for (const w of p.faces) {
      w.items.forEach((it, i) => {
        const next = w.items[i + 1], back = w.yaw + Math.PI;
        if (it.kind === 'intro') add(5, back, on(w, it.u, 0.56), on(w, it.u - 0.5, 0.56));
        else if (it.kind === 'window') { if (w === p.walls[2]) add(6, back, on(w, it.u + 0.4, 1.35)); add(5, back, on(w, it.u + 1.24, 1.4), on(w, it.u + 1.3, 1.2)); add(3, back, on(w, it.u - 1.24, 1.2), on(w, it.u - 1.2, 0.56)); }
        else if (it.kind === 'art' && next && next.kind === 'art') add(3, back, on(w, (it.u + next.u) / 2, 0.56));
      });
    }
    for (const b of p.benches) if (b.kind === 'bench') { const f = forward(b.yaw); add(b.id === 'c' ? 2 : 1, b.yaw + Math.PI, { x: b.x - f.x * 0.64, z: b.z - f.z * 0.64 }); }
    for (const [x, z] of [[-0.62, 0.1], [0.62, -0.1], [0.1, 0.62], [-0.1, -0.62], [0.6, 0.6], [-0.6, -0.6], [-0.6, 0.6], [0.6, -0.6], [0.35, 0.5], [-0.35, -0.5], [0.5, -0.35], [-0.5, 0.35]]) add(0, null, { x: x * (p.W / 2 - 0.6), z: z * (p.D / 2 - 0.6) });
    const out = [];
    for (const [k, apart, enough] of [[1, 1.7, 12], [1, 1, 6], [0.85, 1, 6], [0.7, 1, 6], [0.5, 0.8, 6], [0, 0.7, 6]]) {
      while (out.length < enough) {
        let best = null, most = -1;
        for (const c of seen) { const a = c.places.find(q => quiet(q, k)); if (!a) continue; const d = Math.min(9, ...out.map(q => far(q, a))); if (d < apart) continue; const score = c.good + Math.min(5, d) * 0.8; if (score > most) { most = score; best = { ...a, yaw: turnTo(c.yaw == null ? H.util.heading(a.x, a.z, a.x * 0.3, a.z * 0.3) : c.yaw + 0.35 * Math.sign(turnTo(H.util.heading(a.x, a.z, 0, 0), c.yaw)), 0) }; } }
        if (!best) break; out.push(best);
      }
    }
    return out;
  }
  // How far a point is from the edge of something on the floor.
  // b: round { x, z, r }, square to the room { x, z, w, d }, or a rail from a to b, r thick on either side.
  const toLine = (px, pz, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? clamp(((px - a.x) * dx + (pz - a.z) * dz) / l, 0, 1) : 0; return Math.hypot(a.x + dx * t - px, a.z + dz * t - pz); };
  // …or square to a yard of the village, turned by the angle whose cosine and sine are c and s: seen from the block itself it is a square one.
  const seenFrom = (b, a) => { const x = a.x - b.x, z = a.z - b.z; return { x: b.c * x - b.s * z, z: b.s * x + b.c * z }; }, outOf = (b, q) => ({ x: b.x + b.c * q.x + b.s * q.z, z: b.z - b.s * q.x + b.c * q.z });
  const gapTo = (b, a) => (b.c != null ? Math.hypot(Math.max(0, Math.abs(seenFrom(b, a).x) - b.w / 2), Math.max(0, Math.abs(seenFrom(b, a).z) - b.d / 2)) : b.a ? toLine(a.x, a.z, b.a, b.b) - b.r : b.r ? Math.hypot(a.x - b.x, a.z - b.z) - b.r : Math.hypot(Math.max(0, Math.abs(a.x - b.x) - b.w / 2), Math.max(0, Math.abs(a.z - b.z) - b.d / 2)));

  // ==================== the world ====================
  const inUse = new WeakMap();           // renderer → what every room uses, for all the worlds that draw with it
  function create({ THREE, canvas, stage, stick, settings = {}, reduced, lent = null }) {
    if (lent) { const el = () => document.createElement('div'); canvas = document.createElement('canvas'); stage = el(); stick = { base: el(), knob: el() }; }
    const renderer = lent || new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.1, 140);
    const INDOORS = new THREE.Color(0xfff1d6), SKY = new THREE.Color(0xbfe6fa); scene.background = INDOORS;
    if (H.sunOn) H.sunOn(scene, () => (p && p.sun) || null);
    const sun = H.addLight(THREE, scene), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const keepAll = x => { x.userData = { ...x.userData, shared: true }; return x; };

    let p = null, root = null, trash = [], opening = 0;                 // the room that stands, and what to free with it
    const own = x => { trash.push(x); return x; };
    // A shader goes with the last material that uses it, and would be compiled anew in every room: the first material of
    // each kind is kept for good.
    const kept = new Map();
    const ownMat = (kind, m) => { if (kept.has(kind)) return own(m); kept.set(kind, keepAll(m)); return m; };
    let windows = null, windowsComing = null, gone = false;
    // How much of it is drawn: js/hall-pace.js. spare: what is left out just now, coming and going softly; all there while photos are taken.
    const pace = !lent && H.pace ? H.pace.create({ auto: settings.hallAutoLight !== false, store: (() => { try { return localStorage; } catch (e) { return null; } })(), force: H.isLocal ? new URLSearchParams(location.search).get('pace') : null, most: () => Math.min(devicePixelRatio || 1, roomy()) }) : { level: 0, pixels: 2, thin: 0, less: 0, frame: () => false, rest() {} };
    function roomy() { return Math.max(1, Math.sqrt(3.6e6 / (Math.max(1, stage.clientWidth) * Math.max(1, stage.clientHeight)))); }        // pixels for each of the page's own that a large screen gets at most
    const spare = { thin: pace.thin, less: pace.less, full: false };

    const world = {
      scene, camera, renderer, room: null, spawn: { x: 0, z: 0, yaw: 0 }, arts: [], seats: [], doors: [], get less() { return pace.less; },
      catSpots: [], catWalk: [], homes: [], lots: [], sign: null, gift: null, cats: [], folk: [], windows: [], plants: null, onTap: null, sky: null,
      get enabled() { return enabled; }, set enabled(v) { enabled = !!v; if (!enabled) letGo(); },
      get busy() { return moving() || fading > 0 || !!(p && ((p.land && p.land.busy) || (p.easels && p.easels.busy) || (p.yards && p.yards.busy))); },
      get hand() { return rig.hand; }, get far() { return rig.look ? yardDist(rig.look) * rig.lz : rig.want; },
      openRoom, doorTo, entry, setPlants, setHomes, setLots, setYards, yardDeep: n => deepOf(n - 1), setCommons, covered: coveredPlots, get yard() { return ownLot() ? yard : null; }, shutHome, setInside, setAtelier, overview, get atelier() { return p && p.level ? p.land : null; }, showPlots, artAt, flowerSpot, settle, route, pick, walk, follow, turnTo: lookAlong, across, closeUp, update, render, resize, dispose,
      picture(work) { const a = byWork.get(work.id); return (a && (a.sharp || a.img)) || null; },
    };

    // ---------- materials and pictures every room uses ----------
    const common = inUse.get(renderer) || {}, once = (name, make) => common[name] || (common[name] = make()); inUse.set(renderer, common);
    const flat = once('flat', () => keepAll(new THREE.MeshBasicMaterial({ vertexColors: true })));
    const quad = once('quad', () => keepAll(new THREE.PlaneGeometry(1, 1)));
    const shadowMat = once('shadowMat', () => { const blob = H.blob(THREE, 1, 1); blob.geometry.dispose(); return keepAll(blob.material); });
    const planks = once('planks', () => { const t = keepAll(texture(paintPlanks())); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
    const softMat = once('softMat', () => keepAll(frameShadow()));
    const touch = once('touch', () => keepAll(new THREE.MeshBasicMaterial({ map: keepAll(texture(paintTouch())), transparent: true, depthWrite: false, vertexColors: true })));
    // A box whose sides already carry their light, for everything flat on a wall: one call draws them all.
    const block = once('block', () => keepAll(new THREE.BoxGeometry(1, 1, 1)));
    if (!block.attributes.color) {
      const c = new Float32Array(72), side = [0.66, 1.1, 1.24, 0.5, 1, 0.6];      // right, left, top, underside, front, back
      for (let i = 0; i < 24; i++) c.fill(side[i >> 2], i * 3, i * 3 + 3);
      block.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    const frameMat = once('frameMat', () => { const grain = keepAll(texture(paintGrain())); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; return keepAll(frameMaterial(grain)); });
    // Textures that lie on the ground, seen aslant: read less finely while something is left out (coarse), for the many readings that takes.
    const flats = once('flats', () => ({ all: new Set(), coarse: false }));
    function setGrain(t) {
      t.anisotropy = flats.coarse ? Math.min(2, aniso) : aniso; const q = renderer.properties.get(t), ext = renderer.extensions.get('EXT_texture_filter_anisotropic'), gl = renderer.getContext();
      if (q.__webglTexture && ext && !gl.isContextLost()) { renderer.state.bindTexture(gl.TEXTURE_2D, q.__webglTexture); gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, t.anisotropy); }
    }
    function coarse(on) { if (flats.coarse === on) return; flats.coarse = on; flats.all.forEach(setGrain); }
    function lying(t) { if (lent) return t; flats.all.add(t); t.addEventListener('dispose', () => flats.all.delete(t)); if (flats.coarse) setGrain(t); return t; }
    lying(planks);
    function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }

    // Pale oak, 31 cm boards; the tile is four boards long and sixteen wide.
    function paintPlanks() {
      const c = H.util.canvas(2048, 1024), g = c.getContext('2d');
      for (let row = 0; row < 16; row++) for (let k = 0; k < 4; k++) {
        const r = rng(row * 91 + k * 7 + 3), shift = (row * 197) % 512, tone = `hsl(${39 + r() * 4} ${64 + r() * 8}% ${77 + r() * 3.6}%)`, seed = Math.floor(r() * 1e6);
        for (const x of [k * 512 + shift, k * 512 + shift - 2048]) {
          const q = rng(seed); g.save(); g.beginPath(); g.rect(x, row * 64, 512, 64); g.clip(); g.fillStyle = tone; g.fillRect(x, row * 64, 512, 64);
          for (let j = 0; j < 64; j++) { g.fillStyle = q() < 0.5 ? 'rgba(255,247,216,.13)' : 'rgba(150,86,28,.05)'; g.fillRect(x + q() * 470 - 20, row * 64 + q() * 62, 80 + q() * 240, 1 + q() * 1.8); }
          g.fillStyle = 'rgba(140,82,30,.2)'; g.fillRect(x, row * 64, 512, 2); g.fillRect(x, row * 64, 2.5, 64); g.restore();
        }
      }
      return c;
    }
    // Oak the colour of honey for the picture frames: four rails, one above the other, whose ends meet without a seam.
    // The year rings go from light to dark and start afresh with a hard edge; in two of the rails they close to arches.
    function paintGrain() {
      const W = 512, R = 64, c = H.util.canvas(W, R * 4), g = c.getContext('2d'), px = g.createImageData(W, R * 4), d = px.data;
      const PALE = [246, 207, 146], WARM = [226, 172, 104], DARK = [186, 124, 64], q = rng(29);
      for (let k = 0; k < 4; k++) {
        const waves = [1, 2, 3, 5].map(n => [n, (q() - 0.5) * 0.30 / Math.sqrt(n), q() * TAU]), heart = 0.25 + q() * 0.5, at = q() * TAU, fibre = Array.from({ length: R }, () => (q() - 0.5) * 0.16);
        for (let x = 0; x < W; x++) {
          const a = TAU * x / W; let bend = 0; for (const [n, size, from] of waves) bend += size * Math.sin(n * a + from);
          for (let y = 0; y < R; y++) {
            const v = y / R - heart + bend, s = k % 2 ? 4.6 * Math.sqrt(v * v + 0.34 * Math.sin((a + at) / 2) ** 2) : 4.2 * (v + 1.5), ring = s - Math.floor(s);
            const late = ring ** 2.2 * (ring > 0.93 ? (1 - ring) / 0.07 : 1), tone = clamp(late * 0.95 + fibre[y] * (0.6 + 0.4 * Math.sin(3 * a + y)) + 0.10 * Math.sin(2 * a + k), 0, 1), i = ((k * R + y) * W + x) * 4;
            for (let j = 0; j < 3; j++) d[i + j] = tone < 0.45 ? lerp(PALE[j], WARM[j], tone / 0.45) : lerp(WARM[j], DARK[j], (tone - 0.45) / 0.55);
            d[i + 3] = 255;
          }
        }
      }
      g.putImageData(px, 0, 0);
      return c;
    }
    // A frame's three boxes in one call: a dark board behind, the wooden rim and the plate the picture fades in on. On the
    // front of the rim are drawn the darker lip and the white card inside it: as boxes of their own their edges, thinner than
    // a dot of the screen from a few steps away, danced whenever the view turned. The first two are wood. Its grain runs along the rails, which meet in a mitre; which rail a
    // point belongs to follows from how far it is from the edges, so that a frame may change its size.
    function frameMaterial(map) {
      return new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, dark: { value: new THREE.Color(WOOD.lip).toArray().map((v, i) => v / new THREE.Color(WOOD.front).toArray()[i]) }, card: { value: new THREE.Color(WOOD.mat) } }, vertexColors: true,
        vertexShader: `varying vec3 tint, plain, p, side; varying vec2 most; varying float own;
          void main() {
            int part = gl_InstanceID % 3; vec3 size = vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z);
            own = part < 2 ? float(gl_InstanceID / 3) + 1.0 : 0.0; plain = part == 1 ? color : vec3(0.0); tint = (own > 0.0 ? pow(color, vec3(1.0, 1.16, 1.5)) : color) * instanceColor;     // wood is warm in the shade
            p = position * size; most = size.xy * 0.5; side = normal;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 dark, card; varying vec3 tint, plain, p, side; varying vec2 most; varying float own;
          void main() {
            vec3 c = tint;
            if (own > 0.5) {
              float n = floor(own + 0.5); vec2 in2 = most - abs(p.xy); bool upright = in2.x < in2.y; float across = min(in2.x, in2.y), along = upright ? p.y : p.x, rail = upright ? step(0.0, p.x) : 2.0 + step(0.0, p.y);
              if (abs(side.x) > 0.5) { across = p.z; along = p.y; } else if (abs(side.y) > 0.5) { across = p.z; along = p.x; }
              c *= texture2D(map, vec2(along / 1.15 + n * 0.37 + rail * 0.61, (clamp(across / WIDE, 0.0, 1.0) * 0.94 + 0.03 + mod(rail + n, 4.0)) / 4.0)).rgb;
              if (side.z > 0.5) {
                float far = in2.x - in2.y, px = max(fwidth(far), 1e-5), fine = max(0.004, px * 2.0);           // never thinner than the screen can show: it would flicker as one turns
                c *= mix(mix(1.0, 0.62, 0.004 / fine), 1.0, smoothstep(0.0, fine, abs(far)));                      // the joint
                px = max(fwidth(across), 1e-5); fine = max(0.010, px * 1.5); c *= 1.0 + 0.16 * (0.010 / fine) * (1.0 - smoothstep(0.0, fine, across)) - 0.14 * smoothstep(WIDE * 0.72, WIDE, across);      // rounded: light on the outer edge, shade toward the picture
                if (plain.g > 0.0) { px *= 1.3; float in3 = clamp((across - WIDE + 0.013) / px + 0.5, 0.0, 1.0), in4 = clamp((across - WIDE) / px + 0.5, 0.0, 1.0); c = mix(mix(c, c * dark, in3), card * plain, in4); }
              }
            }
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`.replaceAll('WIDE', PIC.rim.toFixed(4)),
      });
    }
    // What a frame throws on the wall, in metres whatever its size: a thin dark line close behind it, for it hangs a finger's
    // breadth off the plaster, and a wide faint one farther down. (The sun is up on the left.) Worked out and not a picture: it stays smooth from near and far.
    function frameShadow() {
      return new THREE.ShaderMaterial({
        uniforms: { ink: { value: new THREE.Color(0x60300c) } }, transparent: true, depthWrite: false,
        vertexShader: `varying vec2 p, most; void main() { vec2 size = vec2(instanceMatrix[0].x, instanceMatrix[1].y); p = position.xy * size; most = size * .5 - ${HALO.toFixed(2)}; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 ink; varying vec2 p, most;
          float board(vec2 q, float soft) { vec2 a = smoothstep(vec2(-soft), vec2(soft), most - abs(q)); return a.x * a.y; }
          void main() {
            float thin = .62 * board(p - vec2(.026, -.044), .052), wide = .30 * board(p - vec2(.07, -.13), .30);
            gl_FragColor = vec4(ink, 1. - (1. - thin) * (1. - wide));
            #include <colorspace_fragment>
          }`,
      });
    }
    // Where furniture stands: left a round shadow, right one with straight sides (a board, a leg).
    function paintTouch() {
      const c = H.util.canvas(256, 128), g = c.getContext('2d'); if (H.contactPaint) H.contactPaint(g, 64, 64, 60, 0.5, 0.5);
      g.shadowColor = 'rgba(72,35,8,.8)'; g.shadowBlur = 44; g.shadowOffsetX = 600; g.fillStyle = '#000'; g.fillRect(192 - 32 - 600, 32, 64, 64); g.shadowColor = 'transparent';
      return c;
    }

    // ---------- light that is worked out beforehand ----------
    // The colour a part is given is how its upright sides look; tops catch more light, undersides are in warm shade.
    function bake(geo, under = 0.42) {
      const n = geo.attributes.normal, c = geo.attributes.color;
      for (let i = 0; i < n.count; i++) {
        const y = n.getY(i), k = 0.98 + 0.05 * (n.getZ(i) - n.getX(i)) + (y > 0 ? 0.32 : under) * y, cool = Math.min(1, k);
        c.setXYZ(i, Math.min(1, c.getX(i) * k), Math.min(1, c.getY(i) * k * (0.75 + 0.25 * cool)), Math.min(1, c.getZ(i) * k * (0.55 + 0.45 * cool)));
      }
      return geo;
    }
    // One geometry out of several with the same attributes.
    function join(list) {
      const geo = new THREE.BufferGeometry(), index = []; let base = 0;
      for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3]]) {
        const all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let i = 0;
        for (const g of list) { all.set(g.attributes[name].array, i); i += g.attributes[name].array.length; }
        geo.setAttribute(name, new THREE.BufferAttribute(all, size));
      }
      for (const g of list) { for (const i of g.index.array) index.push(base + i); base += g.attributes.position.count; }
      geo.setIndex(index); return geo;
    }
    // Two sculptors in one: `lit` is shaded by bake(), `plain` keeps its colours (glowing or lying flat).
    function pair() {
      const lit = H.sculpt(THREE), plain = H.sculpt(THREE);
      return { lit, plain, mesh(under) { const list = []; if (!lit.empty) list.push(bake(lit.geometry(), under)); if (!plain.empty) list.push(plain.geometry()); return list.length ? new THREE.Mesh(own(join(list)), flat) : null; } };
    }
    // A strip of surface between two lines with the same number of points.
    function ribbon(A, B) {
      const pos = [], index = [];
      A.forEach((a, i) => { pos.push(...a, ...B[i]); if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
    }
    const arch = (a, spring, d, n = 18) => { const out = [[-a, 0, d]]; for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); out.push([Math.cos(t) * a, spring + Math.sin(t) * a, d]); } out.push([a, 0, d]); return out; };

    // ==================== opening a room ====================
    let primed = false;
    async function openRoom(room, { rooms = [], from = null, at = null, out = null, back = null, to = null, rest = null } = {}) {
      const turn = ++opening;
      close();
      const next = plan(room, rooms, settings);
      if (room.kind === 'gallery' && !room.back) { const home = rooms.find(r => r.id === from && r.village), it = next.doors.find(k => k.home); if (home && it) it.room = home; }       // back to the village one has come from
      if (out && room.kind === 'artist') for (const it of next.doors) { it.out = out; it.peek = null; }
      if (WIN && !windows && next.windows.length) {
        // The sea's picture is asked for once. A slow line must not keep the room shut: the windows are then put in later.
        if (!windowsComing) windowsComing = H.window.create({ THREE, reduced }).then(w => { if (gone) { w.dispose(); return; } windows = w; glaze(); }, e => { console.error('hall window error:', e); });
        await Promise.race([windowsComing, wait(1500)]); if (turn !== opening) return;
      }
      p = next; p.rooms = rooms; if (p.lots || village.on) { village.on = !!p.lots; readLots(); } if (p.homes && p.homes.length) { inside = lodgers.slice(); shut = null; due = false; }
      if (rest) for (const step of building()) { await rest(); if (turn !== opening) return; } else build();        // eslint-disable-line no-unused-vars
      if (p.lots) { furnishYards(false); furnishCommons(); } lodge(); tell(); if (!lent) { world.catWalk = p.catWalk || strolls(); place(from, at, back, to); }
      const sizes = hangPictures(); lettering(); introduce();
      // The graphics card gets its programs ready meanwhile, all of them at once and beside everything else. Left to the first
      // picture of the room it is asked for one after another, and nothing moves until the last is done. Later rooms have few new ones.
      const programs = primed || lent || !renderer.compileAsync ? null : renderer.compileAsync(scene, camera).catch(e => console.warn('hall programs:', e)); primed = true;
      // With their sizes known the frames need not change under the visitor's eyes. Not worth waiting long for.
      await Promise.race([p.land ? p.land.ready : sizes, wait(1100)]);
      if (programs) await Promise.race([programs, wait(2500)]);
      pace.rest();
      if (turn === opening) rig.fresh = true;        // until now `follow` was still told where I stood in the last room
    }
    // What stands is there for the others to ask for.
    function tell() {
      world.room = p.room; world.seats = p.seats; world.catSpots = p.catSpots; world.gift = p.gift || null; world.homes = p.homes || []; world.sign = p.lane ? p.lane.more : null;
      world.lots = (p.lots || []).map(k => ({ n: k.n, state: k.state, person: k.home.person, x: V.LOTS[k.i].x, z: V.LOTS[k.i].z, yaw: V.LOTS[k.i].yaw, home: k.home }));
      world.windows = p.windows.map(it => ({ ...on(it.wall, it.u, 0), yaw: it.wall.yaw }));
      world.arts = p.arts.map(it => it.art); world.doors = [...p.doors, p.tree, p.gallery, ...world.homes].filter(it => it && it.door).map(it => it.door); ways = lent ? null : graph();
    }
    // Who lives in the houses of the garden's lane, as far as is known: remembered here, for the garden is built anew each time.
    // lodgers: whom I was last told; inside: who is there now. A house I am on my way to or stand before (world.homeKept, set by
    // js/hall.js) keeps its owner until I have left it: behind the door is always whoever's name I walked up to.
    let lodgers = [], inside = [], shut = null, due = false;
    function moveIn(anew) {
      const homes = p && p.homes || [], had = inside, want = homes.map((_, i) => lodgers[i] || null), kept = homes.map((k, i) => !!world.homeKept && (!!had[i] || shut === i) && !(p.lots && !built(p.lots[i])) && !!world.homeKept(k));
      if (shut !== null && !kept[shut]) shut = null;
      kept.forEach((on, i) => {
        const who = had[i] || null, now = want[i]; if (!on || (who && now && who.id === now.id)) return;
        const j = who ? want.findIndex(o => o && o.id === who.id) : -1; if (j >= 0) want[j] = now; want[i] = who;       // nobody lives in two houses
      });
      inside = homes.length ? want : lodgers.slice(); due = homes.some((_, i) => (inside[i] || null) !== (lodgers[i] || null));
      if (homes.length && (anew || inside.some((o, i) => o !== (had[i] || null)))) { lodge(); tell(); }
    }
    // Nobody opened: dark at once, and so it stays while I am there.
    function shutHome(id) { const i = p && p.homes ? inside.findIndex(o => o && o.id === id) : -1; lodgers = lodgers.map(o => (o && o.id === id ? null : o)); if (i < 0) return; inside = inside.slice(); inside[i] = null; shut = i; due = true; lodge(); tell(); }
    // Its house stands further in now, and its door with it: the same object, for whoever has it.
    function rehang(k) { const d = k.r - 0.06; if (k.door) Object.assign(k.door, { x: k.x + Math.sin(k.yaw) * d, z: k.z + Math.cos(k.yaw) * d, in: { x: k.x, z: k.z }, aside: { x: k.x, z: k.z } }); }
    function lodge() {
      if (!p || !p.homes) return;
      for (const k of p.homes) {
        const who = inside[k.i] || null, d = k.r - 0.06; k.person = who; const x = k.x + Math.sin(k.yaw) * d, z = k.z + Math.cos(k.yaw) * d;
        k.door = who && H.atelierPlan ? { id: H.atelierPlan.roomId(who.id), side: true, home: k.i, x, z, yaw: k.yaw, stand: k.stand, title: who.title || tr('atelierOf', { name: who.name }), in: { x: k.x, z: k.z }, aside: { x: k.x, z: k.z }, reach: 0.78, berth: 0.86, shown: true } : null;
      }
      if (p.lots) try { p.land.lots(p.lots.map(k => k.state), village.choosing); } catch (e) { console.error('hall village homes error:', e); }
      if (p.land && p.land.homes) try { p.land.homes.set(inside.length ? p.homes.map(k => k.person) : []); } catch (e) { console.error('hall garden homes error:', e); }
    }
    function setHomes(list) { if (p && p.lots) return; lodgers = (list || []).slice(); moveIn(true); }       // (in a village: setLots)
    // Whose lots those of the village are, as far as I have been told: remembered here, so that it can be said before the village
    // is opened. What that means for the ground I walk on and for who is at home.
    const village = { room: null, lots: [], choosing: false, on: false };
    function readLots() {
      const told = p.lots && village.room === p.room.id ? village.lots : [], home = p.rooms.find(r => r.kind === 'atelier' && r.mine); lodgers = []; if (!p.lots) return false;
      const was = p.lots.map(built).join(); if (village.room !== p.room.id) village.choosing = false;
      for (const k of p.lots) {
        const q = told.find(o => o && o.lot === k.n), who = q && q.person; k.state = !q ? '' : /^(mine|open|free)$/.test(q.state) ? q.state : 'shut';
        lodgers.push(k.state === 'mine' && home ? { ...home.owner, ...who, id: home.owner.id, title: home.title } : k.state === 'open' && who ? who : null);
      }
      if (p.lots.map(built).join() === was) return false;
      const there = p.lots.filter(built); p.blocks = [...standing(), ...(p.grown || [])]; p.pots = [...p.pots.filter(k => k.kind !== 'house'), ...there.map(k => k.pot)]; return true;
    }
    const built = k => !!k.state && k.state !== 'free';          // somebody lives there, as far as is known
    // Everything that is in the way but what has grown.
    const standing = () => (p.lots ? [...p.fixed, ...given().flatMap(k => k.solid.blocks), ...p.lots.flatMap(k => (built(k) ? [...k.blocks, ...(k.solid ? k.solid.blocks : [])] : []))] : p.first.blocks);
    // What stands in the yards, as far as I have been told; remembered like whose they are.
    const yards = { room: null, list: [], grown: [] }, ownLot = () => (p && p.lots && p.lots.find(k => k.state === 'mine')) || null, yardOf = k => (built(k) && yards.room === p.room.id && yards.list[k.i]) || null;
    function setYards(list, room = p && p.room.id) {
      if (room && typeof room === 'object') room = room.room; if (!H.yard || !V) return null;
      yards.room = room; yards.list = V.LOTS.map((_, i) => (list && list[i] ? H.yard.clean(list[i]) : null)); if (!p || !p.lots || !root || p.room.id !== room) return null;
      if (!furnishYards(true)) return null; replan(); return aside();
    }
    // What has been given to the village (js/hall-commons-plan.js), as far as I have been told: remembered like the yards. For the
    // scene and for sitting it is two more yards; p.given: { i, things, look, solid } of each of them.
    const commons = { room: null, list: [] }, given = () => (p && p.given) || [];
    function setCommons(list, room = p && p.room.id) {
      if (!H.commons) return null; commons.room = room; commons.list = H.commons.clean(list); if (!p || !p.lots || !root || p.room.id !== room || !furnishCommons()) return null;
      replan(); return aside();
    }
    function furnishCommons() {
      const C = H.commons; if (!C || !H.yardScene) return false; const all = commons.room === p.room.id ? commons.list : [], { first, count } = C.GROUPS; let other = false;
      if (!p.given) p.given = Array.from({ length: count }, (_, n) => ({ i: first + n, things: [], look: '', solid: { blocks: [], benches: [] } }));
      for (const k of p.given) {
        const things = all.filter(g => C.groupOf(g.spot) === k.i).map(C.thing), look = things.length ? JSON.stringify(things) : ''; if (k.look === look) continue;
        try { scenery().set(k.i, things.length ? { things } : null); k.solid = C.solid(k.i, things); } catch (e) { console.error('hall commons error:', e); k.solid = { blocks: [], benches: [] }; }
        k.look = look; k.things = things; other = true;
      }
      if (other) { p.blocks = [...standing(), ...(p.grown || [])]; seatsNow(); } return other;
    }
    function scenery() { if (!p.yards) { p.yards = H.yardScene.create({ THREE, tools, root, reduced }); p.yards.onReady = sitting; } return p.yards; }
    // Each lot gets what is to stand there. soft: what has changed comes and goes slowly; now: at once, for whoever is arranging it.
    // → whether one has to walk another way than before.
    function furnishYards(soft, now = false) {
      if (!H.yardScene || !H.yard) return false; let other = false;
      for (const k of p.lots) {
        const y = yardOf(k), look = y ? JSON.stringify(y.house) : '', things = y && y.things.length ? JSON.stringify(y.things) : '', size = y ? y.size || 0 : 0; if (k.look === look && k.things === things && (k.size || 0) === size) continue;
        try {
          if ((k.size || 0) !== size) { const homes = p.land && p.land.homes; if (k.resize) k.resize(size); k.size = size; rehang(k.home); if (homes && homes.size) homes.size(k.i, size, soft); other = true; }
          if (k.look !== look && (look || k.look)) { const homes = p.land && p.land.homes; if (homes && homes.style) homes.style(k.i, (y || H.yard.clean(null)).house, soft); }
          if (k.things !== things && (things || k.things)) { scenery().set(k.i, y, now); k.solid = y ? H.yardScene.solid(k.i, y) : null; other = true; }
        } catch (e) { console.error('hall yard error:', e); k.solid = null; }
        k.look = look; k.things = things;
      }
      if (other) { p.blocks = [...standing(), ...(p.grown || [])]; seatsNow(); } return other;
    }
    // Everything there is to sit on. A seat that was there before stays the object it is.
    function seatsNow() {
      if (!p.bare) p.bare = p.benches; const old = new Map(p.seats.map(q => [q.id, q])), all = [...p.bare];
      for (const k of [...(p.lots || []), ...given()]) if (k.solid) for (const b of k.solid.benches) all.push({ ...b, seats: b.seats.map(q => { const was = old.get(q.id); return was && Math.hypot(was.x - q.x, was.z - q.z) < 0.01 && was.yaw === q.yaw ? Object.assign(was, q) : q; }) });
      p.benches = all; world.seats = p.seats = all.flatMap(b => b.seats);
    }
    // Where the seats of a thing are is known once its model is there.
    function sitting(i) {
      const g = given().find(o => o.i === i); if (g) { if (g.solid.benches.length) { g.solid = H.commons.solid(i, g.things); seatsNow(); } return; }
      const k = p && p.lots && p.lots[i], y = k && yardOf(k); if (!y || !k.solid || !k.solid.benches.length) return; k.solid = H.yardScene.solid(i, y); seatsNow();
    }
    // How far back from its gap yard i reaches, as far as is known.
    const deepOf = i => (V.deep && p && p.lots && p.lots[i] ? V.deep(p.lots[i].size || 0) : V.YARD.d);
    function replan() { ways = lent ? null : graph(); }
    const growsIn = k => yards.grown.map(n => n - V.PLOT0 - (k.n - 1) * V.EACH - 1).filter(n => n >= 0 && n < V.EACH);
    function coveredPlots() { const k = ownLot(), y = k && yardOf(k); return y && y.things.length && H.yardPlace ? H.yardPlace.covered(y, growsIn(k)).map(n => V.PLOT0 + (k.n - 1) * V.EACH + n + 1) : []; }
    // The places to plant that show themselves: whoever presses one means it, also through the box round a thing in front of it (pick).
    // By room: whoever leaves with the can in their hand leaves these behind.
    let rings = null; const RING = { flower: 0.37, bush: 0.68, tree: 0.8 }, RIM = 0.25;           // as drawn by js/hall-garden-land.js (SPOT), and a finger's breadth, or a sparkle's
    // Where the spots of my own yard are now.
    const spotsIn = k => { const y = k && V.placed && yardOf(k); return (y && y.spots) || null; };
    function showPlots(on, how = {}) {
      rings = null; if (!p || !p.land) return; if (!p.lots) { p.land.showPlots(on, how); return; }
      const k = ownLot(), lot = (k || { n: 0 }).n, spots = spotsIn(k), taken = new Set([...(how.taken || []), ...coveredPlots()]); p.land.showPlots(on, { ...how, taken, lot, spots });
      if (on) rings = { room: p, spots: V.PLOTS.filter(q => q.lot === lot && !taken.has(q.n) && (!how.flowerOnly || q.size === 'flower')).map(q => (spots ? V.placed(q.n, spots) : q)) };
    }
    const onRing = (x, z) => !!rings && rings.room === p && rings.spots.some(q => Math.hypot(q.x - x, q.z - z) < RING[q.size] + RIM);
    // My own, while I arrange it.
    const yard = {
      show(next) { const k = ownLot(); if (!k || !H.yard) return null; if (yards.room !== p.room.id) { yards.room = p.room.id; yards.list = []; } yards.list[k.i] = H.yard.clean(next); if (!furnishYards(true, true)) return null; replan(); return aside(); },
      hold(i) { const k = ownLot(); if (!k || !p.yards) return null; return p.yards.hold(i == null ? null : k.i, i); },
      place(t, y = 0) { const k = ownLot(); return k ? H.yardScene.stand(k.i, t, y) : null; },
      pick(x, y) { const k = ownLot(); if (!k || !p.yards) return null; aim(x, y); const hit = p.yards.thingAt(caster.ray.origin, caster.ray.direction); return hit && hit.yard === k.i ? { kind: 'yard-thing', index: hit.index } : null; },
      ground(x, y) { const k = ownLot(); if (!k) return null; aim(x, y); const o = caster.ray.origin, v = caster.ray.direction; if (v.y > -0.01) return null; const t = -o.y / v.y, l = V.LOTS[k.i], c = Math.cos(l.yaw), s = Math.sin(l.yaw), dx = o.x + v.x * t - l.x, dz = o.z + v.z * t - l.z; return { u: c * dx - s * dz, d: -s * dx - c * dz }; },
      get zoom() { return rig.look ? rig.lz : 1; },
      // While something in it is being moved: what is over the way in (Hall.villageHomes) hides nothing of the ground.
      airy(yes) { const k = ownLot(), homes = p && p.land && p.land.homes; if (homes && homes.airy) homes.airy(yes && k ? k.i : -1); },
      look(on, part = 0.4, side = 0) { const k = ownLot(), to = on && k ? { i: k.i, part: clamp(part, 0, 0.7), side: clamp(side, 0, 0.6) } : null; halt(); if (to && !rig.look) { rig.ly = rig.lp = 0; rig.lz = 1; } rig.vy = rig.vp = 0; if (to) rig.over = to; rig.look = to; if (p && p.yards) p.yards.first = to ? to.i : -1; },
    };
    function setLots(list, { choosing = false, room = p && p.room.id } = {}) {
      Object.assign(village, { room, lots: (list || []).slice(), choosing: !!choosing }); if (!p || !p.lots || !root || p.room.id !== room) return null;
      const other = readLots(), more = furnishYards(true); if (more) replan(); moveIn(true); return other || more ? aside() : null;
    }
    // Where my doll has to go when something stands where it does.
    function aside() { if (!rig.me || rig.me.seated || rig.fresh) return null; const s = settle(rig.me.x, rig.me.z); return Math.hypot(s.x - rig.me.x, s.z - rig.me.z) > 0.03 ? s : null; }
    // Whether somebody is in there at the moment: in each house, and in my own atelier.
    function setInside(list, mine) {
      if (!p || !p.homes || !p.homes.length) return;
      for (const k of p.homes) if (k.door) k.door.inside = !!list[k.i]; if (p.tree && p.tree.door) p.tree.door.inside = !!mine;
      if (p.land && p.land.homes && p.land.homes.inside) p.land.homes.inside(list, !!mine);
    }
    function doorTo(id, at) {
      const rank = p ? doorsOf(p.room, p.rooms, turnAt(at)).findIndex(r => r.id === id) : -1, it = rank < 0 ? null : p.doors.find(d => d.rank === rank); return (it && it.door) || null;
    }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    // Takes the room down and frees everything that was made for it.
    function close() {
      if (!root) return;
      for (const it of p.windows) if (it.pane) { it.pane.parent.remove(it.pane); if (!lent) panes.push(it.pane); it.pane = null; }
      if (p.words) { p.words.group.removeFromParent(); p.words.dispose(); }
      noWeather(); if (p.drawn) p.drawn.dispose(); if (p.land) p.land.dispose(); if (p.yards) p.yards.dispose(); rig.look = rig.over = null; rig.lk = 0; scene.background = INDOORS;
      dropPictures(); scene.remove(root);
      // Canvases count against a tight limit on iPhones until the collector comes round: emptied at once.
      for (const x of trash) { x.dispose(); if (x.isCanvasTexture) x.image.width = x.image.height = 0; }
      for (const m of kept.values()) if (m.map) m.map = m.lightMap = null;
      trash = []; root = null; p = null; sheet = null; byWork.clear(); ways = bare = null;
      world.arts = []; world.seats = []; world.doors = []; world.catSpots = []; world.catWalk = []; world.windows = []; world.homes = []; world.lots = []; world.gift = world.post = world.sign = world.letter = world.room = null;
    }
    const farWindow = () => p.windows.find(it => it.wall === p.walls[0]);
    // Into an artist's room one comes looking at whose room it is: at the edge between the words on the wall and the
    // first picture; on a narrow screen further left, until the window beside the words is in sight as well. The words
    // themselves always are, the whole of them.
    function greeting(x, z) {
      const w = p.intro.wall, u = p.intro.u, sea = farWindow(), left = sea ? on(sea.wall, sea.u - 0.68, 0) : on(w, u - CELL.intro / 2, 0), right = on(w, u + 1.32, 0), q = on(w, u + CELL.intro * 0.6, 0);
      const b = base(), half = Math.atan(Math.tan(b.fov * Math.PI / 360) * camera.aspect) * 0.94;
      const off = (k, yaw) => { const f = forward(yaw); return turnTo(H.util.heading(x - f.x * b.dist, z - f.z * b.dist, k.x, k.z), yaw); };       // how far to the left on the screen
      let yaw = p.islands.length ? -0.1 : H.util.heading(x, z, q.x, q.z);     // among free-standing walls: nearly straight down the passage
      for (let i = 0; i < 300 && off(right, yaw) < -half; i++) yaw -= 0.01;
      for (let i = 0; i < 150 && off(left, yaw) > half && off(right, yaw + 0.01) > -half; i++) yaw += 0.01;
      return turnTo(yaw, 0);
    }
    // Where the visitor stands at first.
    function place(from, at, back, to) {
      const art = at != null && world.arts.find(a => String(a.work.id) === String(at)), off = d => Math.hypot(d.x - back.x, d.z - back.z);
      const arch = (back && world.doors.filter(d => d.side && !d.stand && off(d) < 3).sort((a, b) => off(a) - off(b))[0]) || null, door = arch || world.doors.find(d => d.id === from && !d.side) || (p.room.kind !== 'main' ? world.doors[0] : null);
      // Out of a house of the garden's lane, or back from where its sign has led: before the same one, even if nobody is at home any more.
      // Out of any of the gallery's rooms: before its house, also for who has begun in there.
      const off1 = k => Math.min(off(k), k.first ? off(k.first) : Infinity), near = p.gallery && H.drawPlan.galleryOf(from) ? p.gallery : back && [...world.homes, world.sign, p.gallery].filter(k => k && off1(k) < 1.3).sort((a, b) => off1(a) - off1(b))[0], stand = (near && near.stand) || (world.post && world.post.id === from && world.post.stand) || (door && door.stand);
      const again = to && (!art || artAt(to.x, to.z) === art) ? { ...settle(to.x, to.z), yaw: to.yaw } : null;
      if (again) world.spawn = again;
      else if (art) world.spawn = { ...art.stand };
      else if (stand) world.spawn = { ...settle(stand.x, stand.z), yaw: stand.yaw };
      else if (p.enter) world.spawn = { ...settle(p.enter.x, p.enter.z), yaw: p.enter.yaw };
      else if (door) {
        // In the garden past the stone figures at its gate, which would stand before the camera.
        const f = forward(door.yaw), far = arch ? 2.6 : p.room.kind === 'garden' ? 5 : 1.75, s = settle(door.x - f.x * far, door.z - f.z * far);
        world.spawn = { x: s.x, z: s.z, yaw: turnTo(door.yaw + Math.PI, 0) };
        // Into the village one looks a little toward the sea: there the first houses are to be seen on a narrow screen, too.
        if (p.lots) world.spawn.yaw -= Math.sign(door.x) * 0.95;
        if (p.intro) world.spawn.yaw = greeting(s.x, s.z);
      }
      else {
        // Near the entrance side, looking down the room to the window: not in front of a picture there (one would be turned
        // round to it at once), nor within reach of a seat, nor on the cat.
        const clear = (x, z) => !artAt(x, z) && Math.hypot(settle(x, z).x - x, settle(x, z).z - z) < 0.01;
        const free = (x, z) => clear(x, z) && p.seats.every(q => Math.hypot(q.x - x, q.z - z) > 1.6) && p.catSpots.every(q => Math.hypot(q.x - x, q.z - z) > 1.2);
        // In a deep one further in: the doors in the far wall are to be read from there.
        const line = p.view || 0, more = p.room.kind === 'main' ? clamp(p.D - 20.5, 0, 2.2) : 0;
        let best = null; for (const x of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) for (const back of [3.3 + more, 3.3, 2.7, 2.2, 3.9]) if (!best && free(line + x, p.D / 2 - back)) best = { x: line + x, z: p.D / 2 - back };
        // A small room can be too full for all of that: then the nearest place that is at least not in front of a
        // picture, nor right by a seat if it can be helped.
        if (!best) {
          let least = Infinity;
          for (let x = 0.6 - p.W / 2; x < p.W / 2; x += 0.3) for (let z = 0.6 - p.D / 2; z < p.D / 2; z += 0.3) {
            const far = Math.hypot(x - line, z - p.D / 2 + 2.7) + (p.seats.some(q => Math.hypot(q.x - x, q.z - z) < 1.1) ? 4 : 0);
            if (far < least && clear(x, z)) { least = far; best = { x, z }; }
          }
        }
        world.spawn = { ...(best || settle(line, p.D / 2 - 2.1)), yaw: 0 };
      }
      Object.assign(rig, { x: world.spawn.x, z: world.spawn.z, yaw: world.spawn.yaw, pitch: tilt(base()), bed: null, saved: null, want: base().dist, dist: base().dist, vy: 0, vp: 0, vk: 0, align: 0, hand: 9, seat: 0, sat: false, pet: 0, cat: null, duo: 0, mate: null, up: 0, dwell: 0, fresh: false, greet: !art && !again && !!p.intro }); halt();
      reach();
    }

    // ==================== building ====================
    const TINTS = [['#ffb9a4', '#ff9b82', '#e57a60'], ['#ffe6a3', '#ffd97a', '#e9b548'], ['#dff3e1', '#b9e2bf', '#8fc79a'], ['#dcf1f8', '#b3dcea', '#86bfd6'], ['#ece4fa', '#d2c1ee', '#b19bdb'], ['#ffe4e2', '#ffc4c0', '#ef9f9a']];
    const tintOf = i => TINTS[i % TINTS.length];

    // In one go; or bit by bit, for a photo (openRoom's rest).
    function build() { for (const step of building()); }        // eslint-disable-line no-unused-vars
    function* building() {
      world.post = p.post && p.room.den ? { ...p.post, id: p.room.den.id, mine: !!p.room.den.mine, title: p.room.den.title } : null;        // (before `tell`: the signpost is built with the room)
      root = new THREE.Group(); scene.add(root);
      if (p.room.kind === 'garden') { scene.background = SKY; p.land = LAND.building ? yield* LAND.building({ THREE, p, root, tools, reduced }) : LAND.build({ THREE, p, root, tools, reduced }); for (const it of p.arts) { it.ratio = ratios.get(it.work.id) || 0.8; byWork.set(it.work.id, it); frame(it); it.pic.renderOrder = UNVEILED; } if (p.tree) root.add(p.trunk = HOME().growTree({ THREE, tools, at: p.tree, title: p.tree.room.title })); still(); weather(); return; }
      if (p.room.kind === 'atelier') { p.land = HOME().build({ THREE, p, root, tools, reduced }); glaze(); still(); drawings(); return; }
      const skin = yield* paintWalls(); yield;
      for (const w of p.walls) { buildFace(w, root, skin, true); yield; }
      for (const k of p.islands) { buildIsland(k, skin); yield; }
      if (p.stalls.length) buildEasels(); yield; buildFloor(); yield; buildCeiling(); yield; yield* buildFurniture(); yield; if (world.post) { const o = H.atelierSign.build({ THREE, own, at: world.post }); o.userData.unseen = true; root.add(o); } glaze(); still(); drawings();
    }
    // What members have drawn: on the walls of the gallery and of ateliers (js/hall-draw-room.js). None in a photo.
    function drawings() {
      if (lent || !H.drawRoom || !(p.room.kind === 'gallery' || (p.level && H.drawData && H.drawData.on && H.drawData.on(settings)))) return;
      try { p.drawn = H.drawRoom.enter({ THREE, p, root, tools, reduced }); } catch (e) { console.error('hall drawings error:', e); }
    }
    const still = () => root.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
    // What stands in the garden. Its ways are worked out anew only when there is something new in them.
    function setPlants(plants) {
      if (!p || !p.land || p.room.kind !== 'garden') return null;
      yards.grown = p.lots ? (plants || []).map(k => k.plot) : []; if (!p.first) p.first = { benches: p.bare || p.benches, blocks: p.blocks, ways: '', props: '' };
      const first = p.first, g = LAND.grown(plants, Number(settings.gardenBenchGap) || 6, first.benches), way = JSON.stringify(g.blocks), props = JSON.stringify([g.benches.map(b => b.id), g.signs.map(s => [s.x, s.plant.count, s.plant.owner])]);
      // Whoever sits below a tree goes on sitting on the same place, whatever grows elsewhere.
      if (first.props !== props) { first.props = props; const old = p.benches; p.bare = p.benches = [...first.benches, ...g.benches.map(b => old.find(o => o.id === b.id) || b)]; if (p.lots) seatsNow(); else world.seats = p.seats = p.benches.flatMap(b => b.seats); p.land.furnish(g); }
      if (first.ways === way) return null; first.ways = way; p.grown = g.blocks; p.blocks = [...standing(), ...g.blocks]; replan();
      return aside();
    }

    // An atelier in which something has been put up, moved or taken away; and one that has grown.
    function setAtelier(state, { grow = false } = {}) {
      if (!p || !p.level) return null; const room = p.room, was = p, next = H.atelierPlan.clean(state); room.state = next;
      if (next.level === was.level) { p.land.setState(next); world.seats = p.seats; ways = graph(); return { x: 0, z: 0, up: false }; }
      const hung = p.land.board.children.filter(o => o.name !== 'cork'), rooms = p.rooms; for (const o of hung) o.removeFromParent();
      opening++; close(); p = plan(room, rooms, settings); p.rooms = rooms; build(); tell(); world.catWalk = p.catWalk; lettering(); for (const o of hung) p.land.board.add(o);
      const by = { x: (was.W - p.W) / 2, z: (was.D - p.D) / 2, up: p.level > was.level }; rig.x += by.x; rig.z += by.z; if (rig.bed) rig.bed = { ...rig.bed, x: rig.bed.x + by.x, z: rig.bed.z + by.z }; reach(); if (rig.saved != null) rig.want = rig.max;
      if (grow && by.up) p.land.grow(was.level); return by;
    }
    // All of the room at once, for arranging it.
    function overview(on) {
      if (on === (rig.saved != null)) return; halt(); rig.hand = 0;
      if (on) { rig.saved = rig.want; rig.want = rig.max; } else { rig.want = Math.min(rig.saved, rig.max); rig.saved = null; }
    }

    // Plaster: one picture for all walls, a strip each. Soft shade in the corners and along the floor, brightness round the windows.
    const TONES = ['#f0cfa8', '#f4d6ae', '#f0d0aa', '#eecda5'];         // far, right, near, left: apart enough to tell the corners
    function* paintWalls() {
      const faces = p.faces.filter(w => !p.stalls.some(it => it.wall === w)), long = Math.max(...faces.map(w => w.L)), ppm = Math.min(40, 1016 / long), CW = 1024; let x = 0, y = 0, row = 0;
      for (const w of faces) { const a = Math.ceil(w.L * ppm) + 4, b = Math.ceil(w.h * ppm) + 4; if (x + a > CW) { x = 0; y += row; row = 0; } w.px = { x: x + 2, y: y + 2 }; x += a; row = Math.max(row, b); }
      const c = H.util.canvas(CW, y + row), g = c.getContext('2d', { willReadFrequently: true }), r = rng(5);
      faces.forEach((w, i) => {
        const a = w.L * ppm, b = w.h * ppm; g.save(); g.translate(w.px.x, w.px.y); g.beginPath(); g.rect(-2, -2, a + 4, b + 4); g.clip();
        g.fillStyle = TONES[i < 4 ? i : w.yaw ? 2 : 0]; g.fillRect(-2, -2, a + 4, b + 4);
        const shade = (x0, y0, x1, y1, color, strength) => { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, `rgba(${color},${strength})`); k.addColorStop(1, `rgba(${color},0)`); g.fillStyle = k; g.fillRect(-2, -2, a + 4, b + 4); };
        shade(0, b * 0.05, 0, b * 0.85, '255,240,210', 0.3); shade(0, b, 0, b - 0.75 * ppm, '150,84,30', 0.2);
        if (i < 4) { shade(0, 0, 1.5 * ppm, 0, '150,84,30', 0.15); shade(a, 0, a - 1.5 * ppm, 0, '150,84,30', 0.15); shade(0, 0, 0, 0.5 * ppm, '150,84,30', 0.1); }
        for (const it of w.items) if (it.kind === 'window' && WIN || isDoor(it)) {
          const cx = (it.u + w.L / 2) * ppm, cy = b - (isDoor(it) ? 1.4 : WIN.sill + WIN.h * 0.5) * ppm, R = (isDoor(it) ? 1.9 + wider(it) : 2.5) * ppm, k = g.createRadialGradient(cx, cy, R * 0.25, cx, cy, R);
          k.addColorStop(0, 'rgba(255,242,212,.58)'); k.addColorStop(1, 'rgba(255,242,212,0)'); g.fillStyle = k; g.fillRect(-2, -2, a + 4, b + 4);
        }
        g.restore();
      });
      // The faintest grain, so that the soft shades do not fall into visible steps.
      yield; const px = g.getImageData(0, 0, CW, c.height), d = px.data;
      for (let i = 0; i < d.length; i += 4) { const k = (r() - 0.5) * 3.4; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
      g.putImageData(px, 0, 0);
      const map = own(texture(c)), mat = ownMat('wall', new THREE.MeshBasicMaterial({ map }));
      return { mat, uv: (w, u, y2) => [(w.px.x + (u + w.L / 2) * ppm) / CW, 1 - (w.px.y + (w.h - y2) * ppm) / c.height] };
    }

    // The pictures out of the artists' rooms, each beside its door, with a bow in that door's colour.
    function buildEasels() {
      const shader = (kind, o) => ownMat(kind, new THREE.ShaderMaterial(o));
      p.easels = STANDS.build({ THREE, tools, shader, items: p.stalls, root, reduced, shape: STANDS.INDOORS, bow: it => tintOf(it.door.tint)[1] });
      for (const it of p.stalls) { it.ratio = ratios.get(it.work.id) || 0.8; byWork.set(it.work.id, it); frame(it); it.art.side = STALL.side; it.pic.renderOrder = UNVEILED; }
    }
    // A wall, or one face of a free-standing one: the plaster with its openings, skirting, frames, doors.
    function buildFace(w, parent, skin, outer) {
      const g = new THREE.Group(); g.position.set(w.x, 0, w.z); g.rotation.y = w.yaw; parent.add(g); w.group = g;
      const doors = w.items.filter(it => isDoor(it) && it.room), arts = w.items.filter(it => it.art !== null && it.work), half = w.L / 2, wide = it => it.half || DOOR.w / 2 + wider(it);
      const s = new THREE.Shape(); s.moveTo(-half, 0);
      for (const it of doors) { const a = wide(it), y = it.spring || DOOR.spring; s.lineTo(it.u - a, 0); s.lineTo(it.u - a, y); s.absarc(it.u, y, a, Math.PI, 0, true); s.lineTo(it.u + a, 0); }
      s.lineTo(half, 0); s.lineTo(half, w.h); s.lineTo(-half, w.h); s.closePath();
      for (const it of w.items) if (it.kind === 'window' && WIN) s.holes.push(H.window.hole(THREE, it.u));
      const plaster = own(new THREE.ShapeGeometry(s, 24)), xy = plaster.attributes.position, uv = plaster.attributes.uv;
      for (let i = 0; i < xy.count; i++) uv.setXY(i, ...skin.uv(w, xy.getX(i), xy.getY(i)));
      g.add(new THREE.Mesh(plaster, skin.mat));

      const { lit, plain, mesh } = pair(), far = tools.beyond = doors.length ? pair() : null;
      // Skirting, broken by the doors.
      let from = -half; for (const it of [...doors, null]) { const to = it ? it.u - wide(it) - 0.13 : half; if (to - from > 0.05) { lit.box((from + to) / 2, 0.085, 0.045, to - from, 0.17, 0.09, 0xcb8d47); lit.box((from + to) / 2, 0.182, 0.035, to - from, 0.024, 0.07, 0xe0a55c); } if (it) from = it.u + wide(it) + 0.13; }
      if (outer) {
        lit.box(0, w.h - 0.07, 0.04, w.L, 0.14, 0.08, 0xf6dcb4); lit.box(0, w.h - 0.16, 0.025, w.L, 0.05, 0.05, 0xe3b479);
        // The wall's thickness shows where a neighbouring wall is left out, and from above.
        const over = w.yaw === 0 || Math.abs(w.yaw) > 3 ? WALL.t : 0;
        plain.box(0, w.h + 0.03, -WALL.t / 2, w.L + 2 * over, 0.06, WALL.t, 0xfff0d2);
        for (const k of [-1, 1]) plain.box(k * (half + over - 0.01), w.h / 2, -WALL.t / 2, 0.02, w.h, WALL.t, 0xf3d6ab);
      }
      for (const it of doors) if (it.kind === 'gate') LAND.glimpse(tools, it, lit, plain); else buildDoor(it, g, lit, plain);
      const m = mesh(); if (m) g.add(m); const view = far && far.mesh(); if (view) { if (H.skyPaint) view.material = p.beyond || (p.beyond = ownMat('beyond', H.skyPaint.beyond(THREE))); g.add(view); }

      // Frames (frameMaterial). A door shows one picture of the room behind it.
      const hung = [...arts, ...doors.filter(it => it.peek)];
      if (hung.length) {
        const boxes = own(new THREE.InstancedMesh(block, frameMat, hung.length * 3)), soft = own(new THREE.InstancedMesh(quad, softMat, hung.length)); boxes.frustumCulled = soft.frustumCulled = false; soft.renderOrder = 1;
        hung.forEach((it, i) => { it.slot = i; [WOOD.back, WOOD.front, WOOD.plate].forEach((k, j) => boxes.setColorAt(i * 3 + j, new THREE.Color(k))); });
        g.add(soft, boxes); w.boxes = boxes; w.soft = soft;
        for (const it of hung) {
          const pic = new THREE.Mesh(quad, ownMat('picture', pictureMaterial())); g.add(pic); it.pic = pic; it.ratio = ratios.get((it.work || it.peek).id) || 0.8; it.now = null;
          if (it.work) { const f = on(w, it.u, 0.14), st = on(w, it.u - STAND.left, STAND.out); it.art = { work: it.work, lead: null, x: f.x, y: PIC.y, z: f.z, yaw: w.yaw, w: 2, h: 2.5, stand: { x: st.x, z: st.z, yaw: w.yaw } }; byWork.set(it.work.id, it); }
          frame(it);
        }
      }
    }
    function buildIsland(k, skin) {
      const g = new THREE.Group(); root.add(g); k.group = g; for (const w of k.faces) { w.island = k; buildFace(w, g, skin, false); }
      const h = k.faces[0].h, { lit, plain, mesh } = pair();
      plain.box(k.x, h + 0.02, k.z, k.w, 0.04, k.d, 0xffeecf); lit.box(k.x, h - 0.05, k.z, k.w + 0.08, 0.1, k.d + 0.1, 0xe3b479);
      for (const s of [-1, 1]) lit.box(k.x + s * (k.w / 2 + 0.005), h / 2, k.z, 0.01, h, k.d, 0xf3d6ab);
      g.add(mesh());
    }

    // An arch in the wall and a glimpse of the bright room behind it, one of its pictures on the far side.
    function buildDoor(it, g, lit, plain) {
      const u = it.u, a = DOOR.w / 2, rim = 0.14, tint = tintOf(it.tint), w = it.wall;
      const out = arch(a + rim, DOOR.spring, 0.07), inn = arch(a, DOOR.spring, 0.07), deep = arch(a, DOOR.spring, -WALL.t), foot = arch(a + rim, DOOR.spring, 0);
      lit.add(ribbon(out, inn), tint[1], u); lit.add(ribbon(foot, out), tint[2], u); lit.add(ribbon(inn, deep), tint[0], u);
      // The little room goes on round the corner behind the opening, so that a cat which walks out is gone from sight: on
      // the side that fewer people can look into, unless the little room of a door close by is there.
      const beside = s => Math.min(3.9, ...w.items.filter(o => isDoor(o) && o.room && (o.u - u) * s > 0).map(o => Math.abs(o.u - u))), l = beside(-1), r = beside(1), s = l === r ? (u > 0 ? -1 : 1) : l > r ? -1 : 1, more = clamp(Math.max(l, r) - 2.95, 0, 0.45);
      const hw = 1.4, cx = u + s * more / 2, wide = hw * 2 + more, side = k => u + k * (hw + (k === s ? more : 0)), h = 3, z0 = -WALL.t, z1 = -WALL.t - DOOR.deep, glow = (cx, cy, R, c0, c1) => { const A = new THREE.Color(c0), B = new THREE.Color(c1), C = new THREE.Color(); return (x, y) => C.copy(A).lerp(B, clamp(Math.hypot(x - cx, y - cy) / R, 0, 1)); };
      if (it.out && it.out.kind === 'garden') outdoors(tools.beyond.lit, tools.beyond.plain, { u, cx, wide, side, h, z0, z1 });
      else {
        plain.add(new THREE.PlaneGeometry(wide, h, 7, 6), null, cx, h / 2, z1, { paint: glow(u - cx, 0.1, 1.9, '#fff8e6', '#ffe0ae') });
        for (const k of [-1, 1]) plain.add(new THREE.PlaneGeometry(DOOR.deep, h), k < 0 ? 0xffe9c6 : 0xf9d9ab, side(k), h / 2, (z0 + z1) / 2, { ry: -k * Math.PI / 2 });
        plain.add(new THREE.PlaneGeometry(wide, DOOR.deep + WALL.t), 0xeed29d, cx, 0.002, z1 / 2, { rx: -Math.PI / 2 });
        plain.add(new THREE.PlaneGeometry(wide, DOOR.deep), 0xfff3da, cx, h, (z0 + z1) / 2, { rx: Math.PI / 2 });
        plain.box(cx, 0.085, z1 + 0.03, wide, 0.17, 0.05, 0xd99b52);
      }
      // Its outsides, seen when the room is looked at from above.
      const zm = (z0 + z1) / 2 - 0.04, dp = DOOR.deep + 0.08;
      for (const k of [-1, 1]) plain.add(new THREE.PlaneGeometry(dp, h + 0.4), 0xf3d6ab, side(k) + k * 0.06, h / 2 - 0.13, zm, { ry: k * Math.PI / 2 });
      plain.add(new THREE.PlaneGeometry(wide + 0.12, h + 0.4), 0xeecb9a, cx, h / 2 - 0.13, z1 - 0.08, { ry: Math.PI });
      plain.add(new THREE.PlaneGeometry(wide + 0.12, dp), 0xfff0d2, cx, h + 0.07, zm, { rx: -Math.PI / 2 });
      const f = on(w, u, 0); it.door = { id: it.room.id, to: (it.out || it.room).id, x: f.x, z: f.z, yaw: turnTo(w.yaw, 0), title: (it.out || it.room).title, in: on(w, u, -WALL.t - 0.6), aside: on(w, side(s) - s * 0.32, -WALL.t - 0.2), get shown() { return !!w.group && w.group.visible; } };
    }
    // The garden in the little room behind a door, for whoever goes back out there: sky, a strip of sea, a hedge, grass and a path.
    function outdoors(lit, plain, { u, cx, wide, side, h, z0, z1 }) {
      const A = new THREE.Color(), B = new THREE.Color(), blend = (c0, c1, k) => A.set(c0).lerp(B.set(c1), clamp(k, 0, 1)), sky = (x, y) => blend('#d9f3fb', '#6fc0f3', y / 2.7 + 0.35), mid = (z0 + z1) / 2, r = H.util.rng(41);
      plain.add(new THREE.PlaneGeometry(wide, h, 1, 8), null, cx, h / 2, z1, { paint: sky });
      plain.add(new THREE.PlaneGeometry(wide, 0.8, 1, 3), null, cx, 0.76, z1 + 0.02, { paint: (x, y) => blend('#7fe0dc', '#3aa6dc', y / 0.4) });
      for (const k of [-1, 1]) plain.add(new THREE.PlaneGeometry(DOOR.deep, h, 1, 8), null, side(k), h / 2, mid, { ry: -k * Math.PI / 2, paint: sky });
      plain.add(new THREE.PlaneGeometry(wide, DOOR.deep), 0x77c4f4, cx, h, mid, { rx: Math.PI / 2 });
      plain.add(new THREE.PlaneGeometry(wide, DOOR.deep + WALL.t, 5, 4), null, cx, 0.002, z1 / 2, { rx: -Math.PI / 2, paint: (x, y) => blend('#a9d86c', '#c9e986', 0.5 + 0.5 * Math.sin(x * 2.1 + y * 1.7)) });
      for (const [x, y, k] of [[-0.42, 2.2, 1], [-0.12, 2.12, 0.75], [0.48, 1.75, 0.7]]) plain.ball(u + x, y, z1 + 0.05, 0.27 * k, 0.12 * k, 0.03, 0xffffff, { seg: 12 });
      plain.add(new THREE.PlaneGeometry(wide, 0.44), 0x86bb4e, cx, 0.22, z1 + 0.04);
      for (let i = 0; i < 8; i++) { const q = 0.27 + r() * 0.12; lit.ball(cx + ((i + 0.5) / 8 - 0.5) * (wide - 0.5), 0.3 + r() * 0.14, z1 + 0.28 + (i % 2) * 0.15, q, q * 0.92, 0.25, [0x8cc152, 0x9ccb5c, 0x82b94c][i % 3], { seg: 14 }); }
      const left = [], right = []; for (let i = 0; i <= 10; i++) { const k = i / 10, x = u + Math.sin(k * 3) * 0.25 * k, half = 0.5 - 0.24 * k, z = (z1 + 0.42) * k; left.push([x - half, 0.006, z]); right.push([x + half, 0.006, z]); }
      plain.add(ribbon(right, left), 0xf6deb2);
      for (let i = 0; i < 8; i++) { const x = u + (i % 2 ? 1 : -1) * (0.5 + r() * 0.35), z = z0 - 0.25 - r() * (DOOR.deep - 0.8), y = 0.12 + r() * 0.08; lit.cyl(x, y / 2, z, 0.008, 0.01, y, 0x7fae48, { seg: 4 }); lit.ball(x, y + 0.02, z, 0.05, 0.05, 0.05, [0xff9ec4, 0xffd24d, 0xfffaf0, 0xc9a7ee][i % 4], { seg: 8 }); }
    }

    // ---- the floor ----
    const FLOOR = { lit: 0.85, gain: 1.2 };        // below a window the sun is a little stronger still
    function buildFloor() {
      const { W, D } = p, geo = own(new THREE.PlaneGeometry(W, D)); geo.rotateX(-Math.PI / 2);
      const xyz = geo.attributes.position, uv = geo.attributes.uv; geo.setAttribute('uv1', uv.clone());
      for (let i = 0; i < uv.count; i++) uv.setXY(i, xyz.getX(i) / 12.4, -xyz.getZ(i) / 4.96);
      const painted = paintLight(), light = lying(own(texture(painted))); light.channel = 1; p.sun = { map: own(sunlight(painted)), W, D };
      const floor = new THREE.Mesh(geo, ownMat('floor', new THREE.MeshBasicMaterial({ map: planks, lightMap: light, lightMapIntensity: Math.PI * FLOOR.gain })));
      const { lit, plain, mesh } = pair();
      lit.box(0, -0.17, 0, W + 2 * WALL.t, 0.33, D + 2 * WALL.t, 0xe6c08a);
      root.add(floor, mesh());
      const under = new THREE.Mesh(quad, shadowMat); under.scale.set(W * 1.75, D * 1.75, 1); under.rotation.x = -Math.PI / 2; under.position.y = -0.34; under.renderOrder = -1; root.add(under); p.under = under;
      const mats = pair().plain; let any = false;
      for (const r of p.rugs) { rug(mats, r); any = true; }
      for (const it of p.doors) { doormat(mats, it); any = true; }
      if (any) root.add(new THREE.Mesh(own(mats.geometry()), flat));
    }
    // A small copy of it for those who walk there (H.sunShader, js/hall-core.js): six points a metre.
    function sunlight(from) {
      let c = from; for (const k of [2, 4]) { const to = H.util.canvas(Math.max(8, Math.round(from.width / k)), Math.max(8, Math.round(from.height / k))); to.getContext('2d').drawImage(c, 0, 0, to.width, to.height); if (c !== from) c.width = c.height = 0; c = to; }
      const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
    }
    // One pane of the roof and the beams round it, as light: between them it goes over softly, for the roof is high up.
    const PANE = { w: 3.4, d: 8.2, beam: 0.36 };   // m: so far on each side of a beam's middle its shade reaches
    let pane = null;
    function paneOf(level) {
      if (pane && pane.level === level) return pane.c; const w = 96, d = 232, c = H.util.canvas(w, d), g = c.getContext('2d'), px = g.createImageData(w, d);
      const lit = (i, n, size) => { const q = ((i + 0.5) / n) * size; return smooth(clamp((Math.min(q, size - q) - 0.02) / PANE.beam, 0, 1)); };
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; px.data.fill(level, i, i + 3); px.data[i + 3] = Math.round(255 * lit(x, w, PANE.w) * lit(y, d, PANE.d)); }
      g.putImageData(px, 0, 0); pane = { c, level }; return c;
    }
    // What the sun does to the boards: broad panes of light with thin slanting bars of shade between them, as through
    // the beams of a glass roof; longer patches below the windows; shade along the walls.
    function paintLight() {
      const { W, D } = p, ppm = Math.min(30, 720 / Math.max(W, D)), c = H.util.canvas(Math.ceil(W * ppm), Math.ceil(D * ppm)), g = c.getContext('2d');
      const grey = Math.round(255 * Math.pow(FLOOR.lit, 1 / 2.2)), sunny = `rgb(${grey},${grey},${grey})`;
      g.fillStyle = `rgb(${Math.round(grey * 0.945)},${Math.round(grey * 0.872)},${Math.round(grey * 0.845)})`; g.fillRect(0, 0, c.width, c.height);
      g.save(); g.scale(ppm, ppm); g.translate(W / 2 + 1.1 + (seedOf(p.room) % 100) / 100, D / 2 + 1.6);
      const tile = paneOf(grey); g.transform(1, -0.24, 0.55, 1, 0, 0); g.scale(PANE.w / tile.width, PANE.d / tile.height); g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(-12 * tile.width, -5 * tile.height, 24 * tile.width, 10 * tile.height);
      g.restore();
      g.save(); g.scale(ppm, ppm); g.translate(W / 2, D / 2);
      const along = (w, L, deep, strength) => { const a = on(w, -L / 2, 0), b = on(w, 0, 0), e = on(w, 0, deep), k = g.createLinearGradient(b.x, b.z, e.x, e.z); k.addColorStop(0, `rgba(104,50,12,${strength})`); k.addColorStop(0.35, `rgba(104,50,12,${strength * 0.45})`); k.addColorStop(1, 'rgba(104,50,12,0)'); g.fillStyle = k; const z = on(w, L / 2, deep); g.fillRect(Math.min(a.x, z.x), Math.min(a.z, z.z), Math.abs(a.x - z.x), Math.abs(a.z - z.z)); };
      p.walls.forEach((w, i) => along(w, w.L, [1.25, 0.85, 0.7, 1.05][i], 0.5));
      for (const k of p.islands) for (const w of k.faces) along(w, w.L + 0.3, 0.8, 0.45);
      const beam = (w, u, a, d0, d1, lean, color) => {
        const q = [on(w, u - a, d0), on(w, u + a, d0), on(w, u + a * 1.25 + lean, d1), on(w, u + lean, d1 + a * 1.2), on(w, u - a * 1.25 + lean, d1)];
        g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 0.16 * ppm; g.beginPath(); g.moveTo(q[0].x, q[0].z); g.lineTo(q[1].x, q[1].z); g.lineTo(q[2].x, q[2].z); g.quadraticCurveTo(2 * q[3].x - (q[2].x + q[4].x) / 2, 2 * q[3].z - (q[2].z + q[4].z) / 2, q[4].x, q[4].z); g.closePath(); g.fill();
      };
      for (const it of p.windows) beam(it.wall, it.u, WIN.w / 2, 0.42, 3.1, 0.9, 'rgba(255,255,255,.88)');
      for (const it of p.doors) beam(it.wall, it.u, DOOR.w / 2 + wider(it), 0, 1.5, 0, 'rgba(255,250,238,.9)');
      g.restore(); return c;
    }
    const disc = (s, r, color, x, y, z, o = {}) => s.add(new THREE.CircleGeometry(r, o.seg || 40, o.from || 0, o.arc || TAU), color, x, y, z, { rx: -Math.PI / 2, rz: o.rz || 0 });
    // A round rug with a scalloped edge and a row of stitches.
    function rug(s, { x, z, r }) {
      const n = Math.round(r * 9), R = r - 0.12;
      for (let i = 0; i < n; i++) { const t = i * TAU / n; disc(s, Math.PI * R / n * 1.12, '#fff3da', x + Math.cos(t) * R, 0.004, z + Math.sin(t) * R, { seg: 14 }); }
      disc(s, R, '#fff3da', x, 0.005, z, { seg: 56 }); disc(s, R - 0.2, '#ffd9cb', x, 0.007, z, { seg: 56 }); disc(s, R - 0.5, '#fff0d3', x, 0.009, z, { seg: 56 });
      const m = Math.round(R * 22); for (let i = 0; i < m; i++) { const t = i * TAU / m, q = R - 0.1; s.add(new THREE.PlaneGeometry(0.022, TAU * q / m * 0.55), '#eec89a', x + Math.cos(t) * q, 0.0075, z + Math.sin(t) * q, { rx: -Math.PI / 2, rz: -t }); }
    }
    function doormat(s, it) {
      const w = it.wall, tint = tintOf(it.tint), n = 9, k = 1 + wider(it) / (DOOR.w / 2);
      for (let i = 0; i < n; i++) { const t = Math.PI * (i + 0.5) / n, a = on(w, it.u + Math.cos(t) * 0.78 * k, 0.1 + Math.sin(t) * 0.66 * k); disc(s, 0.15 * k, tint[0], a.x, 0.004, a.z, { seg: 12 }); }
      const pts = [], c = on(w, it.u, 0.1), shape = r => { const g = new THREE.CircleGeometry(1, 28, 0, Math.PI); g.scale(0.8 * r * k, 0.68 * r * k, 1); g.rotateX(-Math.PI / 2); g.rotateY(w.yaw + Math.PI); return g; };
      s.add(shape(1), tint[0], c.x, 0.005, c.z); s.add(shape(0.78), tint[1], c.x, 0.007, c.z); pts.length = 0;
    }

    // ---- overhead: a glass roof between cream beams ----
    function buildCeiling() {
      const { W, D } = p, g = new THREE.Group(), { lit, plain, mesh } = pair(), y = WALL.h, inX = W / 2 - 1.5, inZ = D / 2 - 1.5;
      const slab = (x0, z0, x1, z1, color, yy = y) => plain.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), color, (x0 + x1) / 2, yy, (z0 + z1) / 2, { rx: Math.PI / 2 });
      slab(-W / 2, -D / 2, W / 2, -inZ, '#fff0d6'); slab(-W / 2, inZ, W / 2, D / 2, '#fff0d6'); slab(-W / 2, -inZ, -inX, inZ, '#fdeacb'); slab(inX, -inZ, W / 2, inZ, '#fff3dc');
      const sky = new THREE.PlaneGeometry(inX * 2, inZ * 2, 8, 8), A = new THREE.Color('#ecf8fb'), B = new THREE.Color('#fff8e8'), C = new THREE.Color();
      plain.add(sky, null, 0, y + 0.32, 0, { rx: Math.PI / 2, paint: (x, z) => C.copy(A).lerp(B, clamp(Math.hypot(x / inX, z / inZ) * 0.85, 0, 1)) });
      const nx = Math.max(2, Math.round(inX * 2 / 2.9)), nz = Math.max(2, Math.round(inZ * 2 / 2.9));
      for (let i = 0; i <= nx; i++) lit.box(-inX + i * 2 * inX / nx, y + 0.1, 0, i % nx ? 0.11 : 0.2, 0.44, inZ * 2, '#f7ddb2');
      for (let i = 0; i <= nz; i++) lit.box(0, y + 0.1, -inZ + i * 2 * inZ / nz, inX * 2, i % nz ? 0.36 : 0.44, i % nz ? 0.09 : 0.2, '#f9e2ba');
      // Paper lanterns close under the beams: high enough never to come before a picture, wherever the camera is.
      const tints = ['#fff8e8', '#ffe9e2', '#fff3cf', '#eaf6ec'], lx = Math.max(1, Math.round(inX / 2.6)), lz = Math.max(1, Math.round(inZ / 2.6)); let k = 0;
      for (let i = 0; i < lx; i++) for (let j = 0; j < lz; j++) {
        if ((i + j) % 2 && lx * lz > 4) continue;
        const x = ((i + 0.5) / lx - 0.5) * 2 * inX, z = ((j + 0.5) / lz - 0.5) * 2 * inZ, q = 0.22 + (k % 3) * 0.025, c = tints[k++ % tints.length], y0 = y - 0.1 - q * 0.86;
        lit.ball(x, y0, z, q, q * 0.86, q, c, { seg: 18 }); lit.cyl(x, y0 + q * 0.86, z, q * 0.3, q * 0.34, 0.05, '#e2a55c', { seg: 14 });
      }
      g.add(mesh(0.16)); root.add(g); p.ceiling = g;
    }

    // ---- benches, flower beds, pots ----
    function* buildFurniture() {
      const { lit, plain, mesh } = pair(), shades = []; pads = 0;
      // Its shadows, all of them in one go: each as large and as dark as it is near the floor there. Round, or with straight
      // sides; ry turns them; away from the sun by a little of its size.
      const shade = (x, z, w, d, dark, o = {}) => shades.push([x, z, w, d, dark, o.square ? 1 : 0, o.ry || 0]);
      for (const b of p.benches) {
        if (b.kind === 'ring') { ringBench(lit, b); shade(b.x + 0.06, b.z - 0.03, b.r * 3.5, b.r * 3.5, 0.85); for (let i = 0; i < b.seats.length; i++) { const t = (i + 0.5) * TAU / b.seats.length, q = b.r + 0.13; shade(b.x + Math.cos(t) * q, b.z + Math.sin(t) * q, 0.42, 0.44, 0.8, { ry: -t }); } yield; continue; }
        const side = Math.abs(forward(b.yaw).x) > 0.5, ry = b.yaw, f = forward(b.yaw), put = (u, y, d, w, h, dep, c) => lit.box(b.x - f.z * u + f.x * d, y, b.z + f.x * u + f.z * d, w, h, dep, c, { ry });
        lit.add(slab(b.w, b.d, 0.09, 0.1, 0.018), 0xbd6c3d, b.x, H.SEAT_Y - 0.09, b.z, { ry }); put(0, H.SEAT_Y - 0.115, 0, b.w - 0.2, 0.05, b.d - 0.16, 0x9a5128);
        for (const k of b.w > 2 ? [-1, 0, 1] : [-1, 1]) lit.add(slab(0.085, b.d - 0.1, 0.33, 0.035, 0.012), 0x8f5027, b.x - f.z * k * (b.w / 2 - 0.17), 0, b.z + f.x * k * (b.w / 2 - 0.17), { ry });
        for (const q of b.seats) cushion(lit, q);
        shade(b.x + 0.05, b.z - 0.03, b.w * 1.62 + 0.15, b.d * 2.3 + 0.15, 0.85, { square: true, ry }); for (const k of b.w > 2 ? [-1, 0, 1] : [-1, 1]) shade(b.x - f.z * k * (b.w / 2 - 0.17), b.z + f.x * k * (b.w / 2 - 0.17), 0.34, (b.d - 0.1) * 1.85, 1, { square: true, ry });
      }
      for (const k of p.pots) { plant(lit, k); shade(k.x + k.r * 0.35, k.z - k.r * 0.18, k.r * 4.4, k.r * 4.1, 0.7); shade(k.x, k.z, k.r * 2.7, k.r * 2.7, 0.9); }
      for (const { floor: k } of p.stalls) shade(k.x, k.z, k.w * 1.1, k.d * 1.05, 0.8);
      const m = mesh(); if (m) root.add(m);
      // All their soft shadows in one go.
      const pos = [], uv = [], ink = [], index = [];
      shades.forEach(([x, z, w, d, dark, square, ry], i) => { const c = Math.cos(ry), s = Math.sin(ry); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = a * w / 2, v = b * d / 2; pos.push(x + u * c + v * s, 0.0115, z - u * s + v * c); uv.push((square + (a + 1) / 2) / 2, (1 - b) / 2); ink.push(1, 1, 1, dark); } index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
      const geo = own(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); geo.setIndex(index);
      const soft = new THREE.Mesh(geo, touch); soft.renderOrder = 1; root.add(soft);
    }
    // A board with round corners and softly broken edges, lying on y = 0; its long side runs along x.
    const slabs = new Map();
    function slab(w, d, h, r, soft) {
      const key = [w, d, h, r, soft].join(); if (slabs.has(key)) return slabs.get(key);
      const a = w / 2 - soft, b = d / 2 - soft, q = Math.min(r, a, b), s = new THREE.Shape();
      s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.absarc(a - q, -b + q, q, -Math.PI / 2, 0, false); s.lineTo(a, b - q); s.absarc(a - q, b - q, q, 0, Math.PI / 2, false);
      s.lineTo(-a + q, b); s.absarc(-a + q, b - q, q, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + q); s.absarc(-a + q, -b + q, q, Math.PI, Math.PI * 1.5, false);
      const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelSegments: soft > 0.02 ? 3 : 1, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, soft, 0); slabs.set(key, g); return g;
    }
    // A marshmallow of a cushion on every place to sit.
    const PADS = [0xffd97a, 0xffc9c2, 0xc4e6c9, 0xbfe1ee, 0xdccff2]; let pads = 0;
    function cushion(s, seat) { s.add(slab(0.56, 0.4, 0.062, 0.15, 0.03), PADS[pads++ % PADS.length], seat.x, seat.top - 0.062, seat.z, { ry: seat.yaw }); }
    // A small round thing of 32 triangles: petals, blossoms, leaves.
    const BEAD = new THREE.OctahedronGeometry(1, 1), bead = (s, x, y, z, a, b, c, color, o) => s.add(BEAD, color, x, y, z, { ...o, scale: [a, b, c] });
    function ringBench(s, b) {
      const a = b.r - 0.25, z = b.r + 0.25, y = H.SEAT_Y;
      s.lathe([[a, y - 0.1], [z - 0.03, y - 0.1], [z, y - 0.075], [z, y - 0.02], [z - 0.03, y], [z - 0.06, y], [a, y]], 0xb9683a, b.x, 0, b.z, { seg: 56 });
      s.lathe([[z - 0.1, 0.1], [z - 0.1, y - 0.1]], 0x9a5128, b.x, 0, b.z, { seg: 48 });
      const n = b.seats.length; for (let i = 0; i < n; i++) { const t = (i + 0.5) * TAU / n; s.box(b.x + Math.cos(t) * (z - 0.12), 0.16, b.z + Math.sin(t) * (z - 0.12), 0.1, 0.32, 0.12, 0x8a4d25, { ry: -t }); }
      for (const q of b.seats) cushion(s, q);
      // The bed in the middle: a pale tub heaped with Jeju's yellow rape flowers, with a few daisies among them.
      const R = a - 0.02, top = 0.52;
      s.lathe([[R - 0.05, 0], [R, 0.05], [R + 0.02, top - 0.04], [R, top], [R - 0.08, top], [R - 0.1, top - 0.06]], 0xffe2b8, b.x, 0, b.z, { seg: 48 });
      const r = rng(seedOf(p.room) + 11);
      const dome = q => 0.36 * Math.sqrt(Math.max(0, 1 - Math.pow(q / R, 2) * 0.93)), around = (i, n, wide) => { const t = i * 2.39996, q = Math.sqrt((i + 0.5) / n) * wide; return { t, q, x: b.x + Math.cos(t) * q, z: b.z + Math.sin(t) * q }; };
      s.lathe([[R - 0.09, top - 0.08], ...Array.from({ length: 9 }, (_, i) => { const q = Math.max(0.001, (R - 0.05) * (1 - i / 8)); return [q, top - 0.05 + dome(q)]; })], 0x8db24a, b.x, 0, b.z, { seg: 30 });
      const leaves = Math.round(R * 190), heads = Math.round(R * 104);
      for (let i = 0; i < leaves; i++) { const k = around(i, leaves, R + 0.01), up = 0.15 + r() * 0.5, l = 0.075 + r() * 0.045; bead(s, k.x, top - 0.03 + dome(k.q) + (r() - k.q / R * 0.9) * 0.07, k.z, l, 0.016, l * 0.5, [0x9cc055, 0xaecd68, 0x86ab46][i % 3], { ry: -k.t + (r() - 0.5) * 1.6, rz: up }); }
      for (let i = 0; i < heads; i++) {
        const k = around(i + 0.5, heads, R + 0.03), y = top + dome(k.q) + 0.03 + r() * 0.12;
        s.cyl(k.x, y - 0.07, k.z, 0.007, 0.009, 0.15, 0x86a844, { seg: 5 });
        if (i % 8 === 4) { daisy(s, k.x, y + 0.01, k.z, 0.085, r() * 6); continue; }
        for (let j = 0; j < 6; j++) { const e = j * TAU / 5 + r() * 0.8, w = j ? 0.046 : 0; bead(s, k.x + Math.cos(e) * w, y + (j ? r() * 0.022 : 0.034), k.z + Math.sin(e) * w, 0.034, 0.027, 0.034, (i + j) % 3 ? 0xffd63c : 0xffc526); }
      }
    }
    function daisy(s, x, y, z, r, turn) {
      for (let k = 0; k < 8; k++) { const t = turn + k * TAU / 8; bead(s, x + Math.cos(t) * r * 0.85, y, z + Math.sin(t) * r * 0.85, r * 0.62, r * 0.15, r * 0.36, 0xfff8e4, { ry: -t }); }
      bead(s, x, y + r * 0.1, z, r * 0.48, r * 0.28, r * 0.48, 0xffb416);
    }
    function pot(s, x, z, r, h, color, rim) {
      s.lathe([[r * 0.7, 0], [r * 0.78, 0.02], [r * 0.98, h - 0.07], [r * 1.08, h - 0.06], [r * 1.08, h], [r * 0.94, h], [r * 0.92, h - 0.05]], color, x, 0, z, { seg: 26, paint: rim ? (px, y) => (y > h - 0.075 ? rim : color) : null });
      s.lathe([[r * 0.93, h - 0.045], [0.001, h - 0.02]], 0x9c7a3f, x, 0, z, { seg: 16 });
    }
    function plant(s, k) {
      const r = rng(k.seed), { x, z } = k;
      if (k.kind === 'orange') {                                 // a small tangerine tree
        pot(s, x, z, k.r, 0.36, 0xee9a72, 0xf7b48f); s.cyl(x, 0.52, z, 0.028, 0.038, 0.36, 0x9a6a3a, { seg: 8 });
        for (const [a, y, b, q] of [[0, 0.93, 0, 0.27], [0.15, 0.86, 0.08, 0.19], [-0.15, 0.88, -0.05, 0.2], [0.02, 0.85, -0.16, 0.18], [-0.03, 0.87, 0.16, 0.18], [0.04, 1.1, 0.02, 0.17]]) s.ball(x + a, y, z + b, q, q * 0.92, q, y > 1 ? 0x9cc254 : 0x8ab548, { seg: 14 });
        for (let i = 0; i < 9; i++) { const t = i * 2.4 + r(), y = 0.76 + (i / 9) * 0.38, q = 0.285 - Math.abs(y - 0.92) * 0.32; s.ball(x + Math.cos(t) * q, y, z + Math.sin(t) * q, 0.05, 0.046, 0.05, 0xff9d2e, { seg: 9 }); }
      } else if (k.kind === 'sprout') {                          // two big leaves, like the ones on the doll's head
        pot(s, x, z, k.r, 0.4, 0xfff1d4, 0xffd9cb); s.cyl(x, 0.62, z, 0.022, 0.03, 0.5, 0x8fab43, { seg: 8 });
        for (const d of [-1, 1]) s.ball(x + d * 0.17, 0.98, z, 0.12, 0.25, 0.055, d > 0 ? 0xa3bf52 : 0xc6cb5e, { seg: 16, rz: -d * 0.72, ry: 0.35 });
        s.ball(x - 0.02, 0.66, z + 0.1, 0.05, 0.11, 0.03, 0xa3bf52, { seg: 9, rx: 0.9 });
      } else if (k.kind === 'daisy') {
        pot(s, x, z, k.r, 0.36, 0xbfe0e8, 0xe6f5f8);
        for (let i = 0; i < 9; i++) { const t = i * 2.4, q = Math.sqrt(i / 9) * k.r * 0.72, h = 0.36 + r() * 0.26, a = x + Math.cos(t) * q * 1.35, b = z + Math.sin(t) * q * 1.35; s.tube([[x + Math.cos(t) * q * 0.7, 0.33, z + Math.sin(t) * q * 0.7], [x + Math.cos(t) * q, 0.33 + h * 0.6, z + Math.sin(t) * q], [a, 0.33 + h, b]], 0.009, 0x86a844, { seg: 5, along: 6 }); daisy(s, a, 0.335 + h, b, 0.075 + r() * 0.02, r() * 6); }
        for (let i = 0; i < 7; i++) { const t = i * 0.9 + r(); s.ball(x + Math.cos(t) * k.r * 0.6, 0.42, z + Math.sin(t) * k.r * 0.6, 0.12, 0.025, 0.05, 0x9cbd52, { seg: 8, ry: -t, rz: 0.5 }); }
      } else if (k.kind === 'bush') {                            // broad soft leaves on bending stalks
        pot(s, x, z, k.r, 0.38, 0xffd97a, 0xffeab0);
        for (let i = 0; i < 11; i++) { const t = i * 2.4, up = 0.42 + (i % 4) * 0.16 + r() * 0.06, q = 0.16 + (i % 3) * 0.055, a = x + Math.cos(t) * q, b = z + Math.sin(t) * q; s.tube([[x, 0.34, z], [x + Math.cos(t) * q * 0.35, 0.34 + up * 0.7, z + Math.sin(t) * q * 0.35], [a, 0.36 + up, b]], 0.01, 0x7e9f45, { seg: 5, along: 7 }); s.ball(a + Math.cos(t) * 0.07, 0.36 + up, b + Math.sin(t) * 0.07, 0.135, 0.03, 0.09, i % 2 ? 0x8fb34e : 0xa6c65e, { seg: 11, ry: -t, rz: -0.42 }); }
      } else {                                                   // a little pot by a door, in the door's colour
        const t = tintOf(k.tint); pot(s, x, z, k.r, 0.22, t[1], t[0]);
        for (let i = 0; i < 5; i++) { const e = i * 2.4 + r(), q = i ? 0.06 : 0, h = 0.16 + r() * 0.12; s.cyl(x + Math.cos(e) * q, 0.2 + h / 2, z + Math.sin(e) * q, 0.006, 0.008, h, 0x86a844, { seg: 5 }); daisy(s, x + Math.cos(e) * q * 1.4, 0.2 + h, z + Math.sin(e) * q * 1.4, 0.048, r() * 6); }
      }
    }

    // What the garden's file borrows from here.
    const tools = { THREE, own, ownMat, pair, ribbon, arch, slab, cushion, daisy, texture, quad, shadowMat, BEAD, thick: WALL.t, tintOf, pictureMaterial, lying, spare };

    // ---- windows ----
    const panes = [];                              // windows are built once and move from room to room
    function glaze() {
      if (!p || !windows) return;
      const as = lent && p.room.drawn.panes;                       // which piece of the sea each window of a photo shows
      for (const [i, it] of p.windows.entries()) if (!it.pane && it.wall.group) { if (as) windows.next = as[i] || 0; it.pane = panes.pop() || windows.build(); it.pane.visible = true; it.pane.scale.setScalar(it.scale || 1); it.pane.position.set(it.at == null ? it.u : it.at, 0, 0); it.wall.group.add(it.pane); it.pane.updateMatrix(); }
    }
    // ---- whose room it is; in the first main room, what this place is ----
    const WORDS = 1.22;                            // a little larger than life: they are first read from the door
    async function introduce() {
      const it = p.intro || p.foreword, turn = opening; if (!it || !H.intro || lent) return;
      let words = null;
      try { words = await (it === p.foreword ? H.intro.foreword({ THREE, settings, maxW: Math.min(2.6, it.span + 0.1) / WORDS, maxH: 2.25 / WORDS }) : H.intro.build({ THREE, artist: p.room.artist, works: p.room.works.length, maxW: 2.6 / WORDS, maxH: 2.25 / WORDS })); } catch (e) { console.error('hall intro error:', e); }
      if (!words) return; if (turn !== opening) { words.dispose(); return; }
      // The block's middle at eye level; a short one hangs a little higher, in line with the picture beside it. The hall's own
      // higher still: at three metres one's doll must not hide its last line.
      const h = words.h * WORDS, w = words.w * WORDS, left = it.u - 1.3;
      p.words = words; words.group.userData.unseen = true; words.group.scale.setScalar(WORDS); words.group.position.set(it === p.foreword ? it.u : Math.max(it.u - 0.5, left + w / 2), it === p.foreword ? Math.max(1.9, 3.3 - h / 2) : Math.max(1.78, 2.95 - h / 2), 0.006); it.wall.group.add(words.group);
    }

    // ==================== pictures ====================
    const ratios = new Map(), byWork = new Map();          // proportions stay known for the whole visit
    let fading = 0, queue = [], uploads = [], sharpened = [], coming = Promise.resolve();
    // Opaque, so nothing has to be sorted: the plate's colour gives way to the thumbnail, that to the sharp copy.
    // What is see-through in a picture shows white paper.
    // gone, dots: one on an easel, that dissolves where it would hide my doll (js/hall-garden-easels.js). It counts as see-through, or it
    // could not be drawn after the colour of the evening (UNVEILED); what comes out is the same to the last bit.
    function pictureMaterial(gone = null, dots = '') {
      return new THREE.ShaderMaterial({
        uniforms: { a: { value: null }, b: { value: null }, ka: { value: 0 }, kb: { value: 0 }, plate: { value: new THREE.Color(WOOD.plate) }, ...(gone && { gone }) }, transparent: !!gone,
        vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D a, b; uniform float ka, kb; uniform vec3 plate; varying vec2 v; ${gone ? `uniform float gone; ${dots}` : ''}
          void main() {
            ${gone ? 'if (dots(gl_FragCoord.xy) < gone) discard;' : ''} vec3 c = plate;
            if (ka > 0.0) { vec4 t = texture2D(a, v); c = mix(c, mix(vec3(1.0), t.rgb, t.a), ka); }
            if (kb > 0.0) { vec4 t = texture2D(b, v); c = mix(c, mix(vec3(1.0), t.rgb, t.a), kb); }
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      });
    }
    // Pictures of different shapes take up about the same amount of wall.
    function fit(ratio, door, span) {
      if (door) { const h = Math.min(1.15, 1.05 / ratio); return { w: h * ratio, h, y: 1.52, m: 0.05, e: 0.05, d: -WALL.t - DOOR.deep }; }
      let w = Math.min(3.3, span - PIC.gap, Math.sqrt(PIC.area * ratio)), h = w / ratio; if (h > PIC.h) { h = PIC.h; w = h * ratio; }
      return { w, h, m: PIC.mat, e: PIC.rim, d: 0, y: Math.max(PIC.y, PIC.low + h / 2 + PIC.mat + PIC.rim) };
    }
    const sizeOf = it => (it.wall.easel ? it.wall.easel.size(it.ratio) : fit(it.ratio, !it.work, it.span));
    const M = new THREE.Matrix4();
    function putBox(mesh, i, x, y, z, w, h, d) { M.makeScale(w, h, d); M.setPosition(x, y, z); mesh.setMatrixAt(i, M); mesh.instanceMatrix.needsUpdate = true; }
    // Builds the frame round the size the picture has just now (it.now eases toward it).
    function frame(it, size) {
      const s = size || sizeOf(it), w = it.wall, i = it.slot * 3, u = it.u, big = 2 * (s.m + s.e), d = s.d; it.now = s;
      if (w.easel) { w.easel.fit(s); it.pic.updateMatrix(); it.art.y = s.y; it.art.w = s.w; it.art.h = s.h; return; }
      putBox(w.boxes, i, u + 0.012, s.y - 0.022, d + 0.028, s.w + big + 0.05, s.h + big + 0.05, 0.056); putBox(w.boxes, i + 1, u, s.y, d + 0.08, s.w + big, s.h + big, 0.11);
      putBox(w.boxes, i + 2, u, s.y, d + 0.1, s.w, s.h, 0.0835);
      putBox(w.soft, it.slot, u, s.y, d + 0.004, s.w + big + 2 * HALO, s.h + big + 2 * HALO, 1);
      it.pic.position.set(u, s.y, d + 0.1445); it.pic.scale.set(s.w, s.h, 1); it.pic.updateMatrix();
      if (it.art) { it.art.y = s.y; it.art.w = s.w; it.art.h = s.h; moveLabel(it); }
    }
    function loadImage(url) {
      const early = H.opening && H.opening.picture(url); if (early) return early;       // on its way since before there was a wall for it
      return new Promise((ok, no) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async'; img.onload = () => (img.decode ? img.decode().catch(() => {}).then(() => ok(img)) : ok(img)); img.onerror = () => no(new Error('image')); img.src = url; });
    }
    // An original may be many thousand pixels wide, more than a phone's graphics memory bears.
    // And it may come with colours of its own (a photo from a telephone: Display P3). three.js hands its numbers over as they are; a
    // canvas makes them what the picture looks like anywhere else on the page, when it is seen large too. Our own copies are plain already.
    function shrink(img, most, plainly = false) {
      const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight, 1)); if (k === 1 && !plainly) return img;
      const c = H.util.canvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
    }
    // The nearest first, six at a time. Resolves when the shape of every picture near the visitor is known; in the room
    // the hall opens with, that of the nearest few: whoever is still outside sees none of the others yet.
    const FEW = 8; let hung = !!lent;
    function hangPictures() {
      if (H.opening) H.opening.over();
      const s = world.spawn, dist = it => { const a = on(it.wall, it.u, 0); return Math.hypot(a.x - s.x, a.z - s.z) + (it.work ? 0 : 3); }, turn = opening;
      const all = [...p.arts, ...p.doors.filter(it => it.pic)].sort((a, b) => dist(a) - dist(b)); queue = all.slice(); uploads = []; sharpened = [];
      const near = new Set(hung ? all : all.slice(0, FEW)); hung = true; let left = near.size, done; const known = coming = new Promise(r => { done = r; }); if (!left) done();
      const next = async () => {
        const it = queue.shift(); if (!it || turn !== opening) return;
        const work = it.work || it.peek, urls = [work.thumb, work.thumb, work.image].filter(Boolean);     // an older work may have no thumbnail
        for (let tries = 0; tries < urls.length && turn === opening; tries++) {
          try {
            const full = await loadImage(urls[tries]); if (turn !== opening) return;
            const ratio = clamp(full.naturalWidth / Math.max(1, full.naturalHeight), 0.2, 5), img = shrink(full, 1024, urls[tries] === work.image); ratios.set(work.id, ratio); it.ratio = ratio; it.img = img; uploads.push({ it, img, key: 'a' }); break;
          } catch (e) { if (!tries) await wait(900); }
        }
        if (near.has(it) && !--left) done(); next();
      };
      for (let i = 0; i < 6; i++) next();
      return known;
    }
    function dropPictures() {
      for (const it of [...p.arts, ...p.doors]) { if (!it.pic) continue; for (const k of ['a', 'b']) { const t = it.pic.material.uniforms[k].value; if (t) t.dispose(); it.pic.material.uniforms[k].value = null; } it.img = it.sharp = null; }
      queue = []; uploads = []; sharpened = []; fading = 0;
    }
    function show(it, img, key) {
      const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; renderer.initTexture(t);
      const u = it.pic.material.uniforms[key]; if (u.value) u.value.dispose(); u.value = t;
    }
    const FADE = 0.45;
    // One picture a frame goes to the graphics card, so that none of them makes the walk stutter.
    function updatePictures(dt) {
      if (uploads.length) { const u = uploads.shift(); show(u.it, u.img, u.key); if (u.key === 'b') u.it.sharp = u.img; }
      fading = uploads.length;
      for (const it of [...p.arts, ...p.doors]) {
        if (!it.pic) continue; const k = it.pic.material.uniforms, goal = sizeOf(it), now = it.now;
        if (Math.abs(now.w - goal.w) + Math.abs(now.h - goal.h) > 0.004) { const e = (a, b) => (reduced ? b : ease(a, b, 0.4, dt)); frame(it, { ...goal, w: e(now.w, goal.w), h: e(now.h, goal.h), y: e(now.y, goal.y) }); fading++; }
        if (k.a.value && k.ka.value < 1) { k.ka.value = Math.min(1, k.ka.value + dt / FADE); fading++; }
        if (k.b.value && k.kb.value < 1) { k.kb.value = Math.min(1, k.kb.value + dt / FADE); fading++; }
      }
    }
    // Whoever stops in front of a picture gets it sharp. Three at most stay on the card.
    function sharpen(me, dt) {
      const art = !me.moving && !rig.close ? artAt(me.x, me.z) : null, it = art && byWork.get(art.work.id);
      rig.dwell = it && it === rig.before ? rig.dwell + dt : 0; rig.before = it;
      if (!it || rig.dwell < 0.35 || it.asked || !it.pic.material.uniforms.a.value) return;
      if (!it.work.display || it.work.display === it.work.thumb) { it.asked = true; return; }
      it.asked = true; const turn = opening;
      loadImage(it.work.display).then(img => {
        if (turn !== opening) return;
        sharpened.push(it); while (sharpened.length > 3) { const old = sharpened.shift(), k = old.pic.material.uniforms; if (k.b.value) k.b.value.dispose(); k.b.value = null; k.kb.value = 0; old.sharp = null; old.asked = false; }
        uploads.push({ it, img: shrink(img, 2048, it.work.display === it.work.image), key: 'b' });
      }, () => {});                                 // no such file (an older work): the thumbnail stays
    }

    // ---------- name plates ----------
    // All the room's writing is on one picture, drawn once its letters have arrived.
    const PLATE = { w: 0.66, h: 0.29 }, SIGN = { w: 1.86, h: 0.5, y: 3.02 };        // a door's may be of another size (small) and height (sign)
    function lettering() {
      const named = p.doors.filter(it => it.room), small = p.arts.length > 40, pw = small ? 200 : 256, ph = Math.round(pw * PLATE.h / PLATE.w), sw = 512, sh = Math.round(sw * SIGN.h / SIGN.w), per = Math.floor(1024 / pw), signs = Math.ceil(named.length / 2) * sh;
      const c = H.util.canvas(1024, Math.max(4, signs + Math.ceil(p.arts.length / per) * ph)), g = c.getContext('2d'), map = own(texture(c)), mat = ownMat('label', new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      const cells = [...named.map((it, i) => ({ it, x: (i % 2) * sw, y: Math.floor(i / 2) * sh, w: sw, h: sh })), ...p.arts.map((it, i) => ({ it, x: (i % per) * pw, y: signs + Math.floor(i / per) * ph, w: pw, h: ph }))];
      // (what hangs on easels is one mesh together, js/hall-garden-easels.js)
      const sheets = [...new Set(p.faces.map(w => (w.easel ? w.easel.sheet : w)))];
      for (const w of sheets) {
        const mine = cells.filter(k => k.it.wall === w || (k.it.wall.easel && k.it.wall.easel.sheet === w)); if (!mine.length) continue;
        const geo = own(new THREE.BufferGeometry()), uv = [], index = [];
        mine.forEach((k, i) => { k.it.label = { geo, i }; const a = k.x / c.width, b = (k.x + k.w) / c.width, t = 1 - k.y / c.height, l = 1 - (k.y + k.h) / c.height; uv.push(a, l, b, l, b, t, a, t); index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
        geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(mine.length * 12), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
        const m = new THREE.Mesh(geo, w.material ? w.material(map) : mat); m.renderOrder = 2; m.frustumCulled = false; (w.group || w.root).add(m); m.updateMatrix(); m.matrixAutoUpdate = false; for (const k of mine) moveLabel(k.it);
      }
      sheet = { cells, c, mat, map, blank: null };
      const text = cells.map(k => (k.it.work ? k.it.work.title + k.it.work.artistName : k.it.words || nameOf(k.it.out || k.it.room))).join(''), turn = opening;
      const draw = () => { if (turn !== opening) return; g.clearRect(0, 0, c.width, c.height); for (const k of cells) (k.it.work ? drawPlate : drawSign)(g, k, lent ? '' : undefined); map.needsUpdate = true; };
      // Once if its letters are here already. For the room the hall opens with they have been asked for (js/hall-open.js), and are worth the moment.
      let here = false; try { here = !!document.fonts && document.fonts.check('20px Jua', text); } catch (e) { /* then we do not know */ }
      if (here || primed) draw(); lettered = here ? Promise.resolve() : (H.fontReady ? H.fontReady(text) : Promise.resolve()).then(draw, draw);
    }
    // The same with nobody's name over a door, for photos: made when the first one is taken in this room.
    let sheet = null, lettered = Promise.resolve();
    function unnamed() {
      const k = sheet; if (!k || k.blank || lent) return k && k.blank; const c = H.util.canvas(k.c.width, k.c.height), g = c.getContext('2d');
      k.blank = own(texture(c)); for (const q of k.cells) (q.it.work ? drawPlate : drawSign)(g, q, ''); return k.blank;
    }
    const nameOf = room => (room.artist && room.artist.name) || room.title || '';
    function moveLabel(it) {
      if (!it.label) return; const q = it.wall.easel && it.wall.easel.plate;
      if (q) { const at = it.label.geo.attributes.position; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { spot.set(q.u + a * q.w / 2, q.y + b * q.h / 2, q.d).applyMatrix4(it.wall.group.matrix); at.setXYZ(it.label.i * 4 + k, spot.x, spot.y, spot.z); }); at.needsUpdate = true; return; }
      const at = it.label.geo.attributes.position, s = it.now, door = !it.work, k0 = it.small || 1, w = door ? SIGN.w * k0 : PLATE.w, h = door ? SIGN.h * k0 : PLATE.h;
      const u = door ? (it.at == null ? it.u : it.at) : it.u + s.w / 2 + s.m + s.e - w / 2 + 0.02, y = door ? it.sign || SIGN.y : s.y - s.h / 2 - s.m - s.e - 0.05 - h / 2, d = door ? 0.075 : 0.012;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => at.setXYZ(it.label.i * 4 + k, u + a * w / 2, y + b * h / 2, d)); at.needsUpdate = true;
    }
    // Writes `text` as large as it fits, then shortens it.
    function write(g, text, x, y, width, size, least, font, weight = 400) {
      const wide = px => { g.font = `${weight} ${px}px ${font}`; return g.measureText(text).width; };
      let now = wide(size); if (now > width) now = wide(Math.max(least, Math.floor(size * width / now)));
      if (now > width + 1) {
        const all = [...text], cut = n => all.slice(0, n).join('').trimEnd() + '…'; let n = Math.min(all.length, Math.ceil(all.length * width / now) + 1);
        while (n > 1 && g.measureText(cut(n)).width > width) n--; text = cut(n);
      }
      g.fillText(text, x, y);
    }
    const SANS = "'Pretendard','Noto Sans KR',sans-serif";
    // ctx.roundRect is missing in browsers that can show the hall otherwise (Safari 15).
    function card(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); for (const [a, b, c, d] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) g.arcTo(a, b, c, d, r); g.closePath(); }
    function drawPlate(g, k) {
      const s = k.w / 256, w = 256, h = k.h / s, work = k.it.work; g.save(); g.translate(k.x, k.y); g.scale(s, s);
      g.shadowColor = 'rgba(96,48,12,.35)'; g.shadowBlur = 7 * s; g.shadowOffsetY = 3 * s; g.fillStyle = '#fffcef'; card(g, 8, 6, w - 16, h - 18, 13); g.fill(); g.shadowColor = 'transparent';
      g.textBaseline = 'middle'; g.fillStyle = '#5a3f30'; write(g, String(work.title || ''), 24, h * 0.37, w - 48, 31, 20, H.FONT || SANS);
      g.fillStyle = '#86664f'; write(g, [work.artistName, work.year].filter(Boolean).join(' · '), 24, h * 0.66, w - 48, 19, 14, SANS, 500); g.restore();
    }
    function drawSign(g, k, words = k.it.words || nameOf(k.it.out || k.it.room)) {
      const { w, h } = k, t = tintOf(k.it.tint); g.save(); g.translate(k.x, k.y);
      g.shadowColor = 'rgba(96,48,12,.32)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.fillStyle = t[2]; card(g, 18, 20, w - 36, h - 38, 44); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = '#fffdf7'; card(g, 18, 12, w - 36, h - 38, 44); g.fill();
      g.strokeStyle = t[1]; g.lineWidth = 4; g.setLineDash([11, 9]); card(g, 28, 22, w - 56, h - 58, 34); g.stroke(); g.setLineDash([]);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3f30'; write(g, words || '', w / 2, h * 0.455, w - 110, 58, 30, H.FONT || SANS); g.restore();
    }

    // ==================== places on the floor ====================
    function artAt(x, z) {
      // (whoever steps onto a pad of the garden is there for its game)
      let best = null, score = 9; if (p && p.pads && p.pads.some(q => Math.hypot(q.x - x, q.z - z) < 0.8)) return null;
      for (const a of world.arts) {
        const dx = x - a.x, dz = z - a.z, f = forward(a.yaw), out = -(dx * f.x + dz * f.z), side = Math.abs(dz * f.x - dx * f.z);
        if (out < 0.2 || out > 3 || side > (a.side || 1.55)) continue;
        // In a corner two pictures are as near: the one whose place this is, or the one a body looks at.
        const s = Math.hypot(x - a.stand.x, z - a.stand.z) - (rig.me && Math.hypot(x - rig.me.x, z - rig.me.z) < 0.3 ? Math.cos(rig.me.yaw - a.yaw) * 0.6 : 0);
        if (s < score) { score = s; best = a; }
      }
      return best;
    }
    // Forty places in three rows under a picture, dealt out so that each new flower stands as far as it can from those
    // already there. The same for everybody: they hang on the work and the number alone, not on the picture's size.
    const ROW = 14, SPOTS = ROW * 3, dealt = new Map();
    function deal(first) {
      if (dealt.has(first)) return dealt.get(first);
      const at = k => [(Math.floor(k / ROW) === 1 ? 0.5 : 0) + k % ROW, Math.floor(k / ROW) * 1.15], order = [first], gap = Array(SPOTS).fill(Infinity);
      while (order.length < SPOTS) { const [x, y] = at(order[order.length - 1]); let next = 0; for (let k = 0; k < SPOTS; k++) { const [u, v] = at(k); gap[k] = Math.min(gap[k], Math.hypot(u - x, v - y)); if (gap[k] > gap[next] + 1e-6) next = k; } order.push(next); }
      dealt.set(first, order); return order;
    }
    function flowerSpot(art, i) {
      const seed = hash(art.work.id), k = deal(seed % SPOTS)[i % SPOTS], row = Math.floor(k / ROW), col = k % ROW, r = rng(seed + i * 7919);
      const u = ((col + (row === 1 ? 0.5 : 0) + 0.25) / ROW - 0.5) * 2.36 + (r() - 0.5) * 0.024, d = 0.37 + row * 0.19 + (r() - 0.5) * 0.05, f = forward(art.yaw), out = d - 0.14;
      return { x: art.x - f.x * out - f.z * u, z: art.z - f.z * out + f.x * u, yaw: turnTo(art.yaw + Math.PI + (r() - 0.5) * 1.3, 0), s: 1.1 - row * 0.09 + (r() - 0.5) * 0.12 };
    }
    // Pushes a round body out of whatever it stands in; along a wall or round a corner it slides.
    const within = (b, x, z, r) => gapTo(b, { x, z }) < r - 0.004;
    function settle(x, z, r = H.BODY_R) {
      if (!p) return { x, z };
      const mx = Math.max(0, p.W / 2 - r - KEEP), mz = Math.max(0, p.D / 2 - r - KEEP);
      for (let turn = 0; turn < 6; turn++) {
        let pushed = false; x = clamp(x, -mx, mx); z = clamp(z, -mz, mz);
        for (const b of p.blocks) {
          if (b.a) {
            // A rail: straight away from it; whoever stands right on it, to the side it is on already.
            const lx = b.b.x - b.a.x, lz = b.b.z - b.a.z, l = lx * lx + lz * lz, t = clamp(((x - b.a.x) * lx + (z - b.a.z) * lz) / l, 0, 1), cx = b.a.x + lx * t, cz = b.a.z + lz * t, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), need = b.r + r; if (d >= need - 1e-4) continue;
            const k = Math.sqrt(l), nx = d > 1e-4 ? dx / d : -lz / k, nz = d > 1e-4 ? dz / d : lx / k; x = cx + nx * need; z = cz + nz * need; pushed = true; continue;
          }
          if (b.c != null) {
            const dx = x - b.x, dz = z - b.z, far = (b.w + b.d) / 2 + r; if (dx > far || dx < -far || dz > far || dz < -far) continue;
            const q = seenFrom(b, { x, z }), hw = b.w / 2, hd = b.d / 2; if (Math.abs(q.x) >= hw + r || Math.abs(q.z) >= hd + r) continue;
            const nx = clamp(q.x, -hw, hw), nz = clamp(q.z, -hd, hd), ex = q.x - nx, ez = q.z - nz, d = Math.hypot(ex, ez);
            if (d > 1e-4) { if (d >= r - 1e-4) continue; q.x = nx + ex * r / d; q.z = nz + ez * r / d; }
            else if (hw - Math.abs(q.x) < hd - Math.abs(q.z)) q.x = (q.x < 0 ? -1 : 1) * (hw + r); else q.z = (q.z < 0 ? -1 : 1) * (hd + r);
            ({ x, z } = outOf(b, q)); pushed = true; continue;
          }
          if (b.r) {
            const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), need = b.r + r; if (d >= need - 1e-4) continue;
            const k = d > 1e-4 ? need / d : 0; x = k ? b.x + dx * k : b.x + need; z = k ? b.z + dz * k : b.z; pushed = true; continue;
          }
          const hw = b.w / 2, hd = b.d / 2, dx = x - b.x, dz = z - b.z; if (Math.abs(dx) >= hw + r || Math.abs(dz) >= hd + r) continue;
          const nx = clamp(dx, -hw, hw), nz = clamp(dz, -hd, hd), ex = dx - nx, ez = dz - nz, d = Math.hypot(ex, ez);
          if (d > 1e-4) { if (d >= r - 1e-4) continue; x = b.x + nx + ex * r / d; z = b.z + nz + ez * r / d; }
          else if (hw + r - Math.abs(dx) < hd + r - Math.abs(dz)) x = b.x + (dx < 0 ? -1 : 1) * (hw + r); else z = b.z + (dz < 0 ? -1 : 1) * (hd + r);
          pushed = true;
        }
        if (!pushed) return { x, z };
      }
      x = clamp(x, -mx, mx); z = clamp(z, -mz, mz);
      if (!p.blocks.some(b => within(b, x, z, r))) return { x, z };
      // A pocket too narrow for a body, such as the corner behind a plant: the nearest place where there is room.
      for (let q = 0.06; q < 3; q += 0.06) for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24, nx = clamp(x + Math.cos(a) * q, -mx, mx), nz = clamp(z + Math.sin(a) * q, -mz, mz);
        if (!p.blocks.some(b => within(b, nx, nz, r))) return { x: nx, z: nz };
      }
      return { x, z };
    }

    // ---- finding a way ----
    // Corners to walk round, and which of them see each other: worked out once a room. A door is walked round too, or
    // somebody on the way to a picture would be swept into the next room.
    let ways = null;
    const pointToSegment = toLine, turns = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    function clears(a, b, block, r) {
      if (block.c != null) return clears(seenFrom(block, a), seenFrom(block, b), { x: 0, z: 0, w: block.w, d: block.d }, r);
      if (block.a) {
        const { a: c, b: d } = block, need = block.r + r; if (turns(a, b, c) * turns(a, b, d) < 0 && turns(c, d, a) * turns(c, d, b) < 0) return false;
        return pointToSegment(a.x, a.z, c, d) >= need && pointToSegment(b.x, b.z, c, d) >= need && pointToSegment(c.x, c.z, a, b) >= need && pointToSegment(d.x, d.z, a, b) >= need;
      }
      if (block.r) return pointToSegment(block.x, block.z, a, b) >= block.r + r;
      const hw = block.w / 2, hd = block.d / 2; let t0 = 0, t1 = 1, hit = true;
      for (const [o, d, h] of [[a.x - block.x, b.x - a.x, hw], [a.z - block.z, b.z - a.z, hd]]) {
        if (Math.abs(d) < 1e-9) { if (Math.abs(o) > h) hit = false; continue; }
        const m = (-h - o) / d, n = (h - o) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
      }
      if (hit && t0 <= t1) return false;
      const off = q => Math.hypot(Math.max(0, Math.abs(q.x - block.x) - hw), Math.max(0, Math.abs(q.z - block.z) - hd));
      if (Math.min(off(a), off(b)) < r) return false;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (pointToSegment(block.x + sx * hw, block.z + sz * hd, a, b) < r) return false;
      return true;
    }
    const TIGHT = H.BODY_R - 0.015;
    function graph() {
      const berths = world.doors.map(d => ({ x: d.x, z: d.z, r: (d.berth || DOOR_BERTH) - H.BODY_R, door: true })), yardly = b => b.c != null && !b.shop, things = p.blocks.filter(yardly), rest = things.length ? p.blocks.filter(b => !yardly(b)) : p.blocks;
      const key = JSON.stringify([...rest, ...berths].map(b => [b.x, b.z, b.r, b.w, b.d, b.a, b.b])), open = between([...p.blocks, ...berths]);
      // The ways without what stands in the yards take the longest, and are the same whatever is moved about there.
      if (!bare || bare.of !== p || bare.key !== key) { const now = p.blocks; p.blocks = rest; try { bare = { of: p, key, ...bareWays(berths) }; } finally { p.blocks = now; } }
      if (!things.length) return { nodes: bare.nodes, links: bare.links, open, berths };
      const nodes = [...bare.nodes], clear = between(things), shut = nodes.map(q => things.some(b => gapTo(b, q) < H.BODY_R - 0.012)), links = nodes.map(() => []), link = (i, j, d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z)) => { links[i].push([j, d]); links[j].push([i, d]); };
      bare.links.forEach((list, i) => { if (!shut[i]) for (const [j, d] of list) if (j > i && !shut[j] && clear(nodes[i], nodes[j])) link(i, j, d); });
      yardWays([...p.blocks, ...berths], nodes, links, link); if (given().some(k => k.things.length)) commonWays([...p.blocks, ...berths], nodes, links, link, bare.nodes.length); return { nodes, links, open, berths };
    }
    // Most of what stands about is far from the line between two places: that is seen at once.
    const reachOf = k => { if (k.c != null) { const c = Math.abs(k.c), s = Math.abs(k.s), w = (c * k.w + s * k.d) / 2, d = (s * k.w + c * k.d) / 2; return [k.x - w - TIGHT, k.x + w + TIGHT, k.z - d - TIGHT, k.z + d + TIGHT]; } const w = k.a ? Math.abs(k.a.x - k.b.x) / 2 + k.r : k.r || k.w / 2, d = k.a ? Math.abs(k.a.z - k.b.z) / 2 + k.r : k.r || k.d / 2; return [k.x - w - TIGHT, k.x + w + TIGHT, k.z - d - TIGHT, k.z + d + TIGHT]; };
    // → (a, b, but) => whether one can walk straight from a to b between these, leaving out those in but
    function between(all) {
      const reach = all.map(reachOf);
      return (a, b, but) => {
        const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
        for (let i = 0; i < all.length; i++) { const q = reach[i]; if (q[0] > x1 || q[1] < x0 || q[2] > z1 || q[3] < z0 || (but && but.includes(all[i]))) continue; if (!clears(a, b, all[i], TIGHT)) return false; }
        return true;
      };
    }
    let bare = null;
    function bareWays(berths) {
      const all = [...p.blocks, ...berths], nodes = [];
      const free = q => { const s = settle(q.x, q.z); return Math.hypot(s.x - q.x, s.z - q.z) < 0.02 && !berths.some(b => Math.hypot(q.x - b.x, q.z - b.z) < b.r + H.BODY_R); };
      for (const k of p.lots || []) if (built(k)) for (const q of k.nodes) if (free(q)) nodes.push({ x: q.x, z: q.z });
      for (const b of all) {
        if (b.a) continue;                                          // one turns at the ends of a fence, which are among those
        const add = (x, z) => { const q = { x, z }; if (free(q)) nodes.push(q); }, R = H.BODY_R + 0.035;
        if (b.r) { const n = b.r > 0.6 ? 12 : 6, k = (b.r + R) / Math.cos(Math.PI / n); for (let i = 0; i < n; i++) add(b.x + Math.cos((i + 0.5) * TAU / n) * k, b.z + Math.sin((i + 0.5) * TAU / n) * k); }
        else for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = { x: sx * (b.w / 2 + R), z: sz * (b.d / 2 + R) }, at = b.c != null ? outOf(b, q) : { x: b.x + q.x, z: b.z + q.z }; add(at.x, at.z); }
      }
      const open = between(all);
      const links = nodes.map(() => []), link = (i, j) => { const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.z - b.z); links[i].push([j, d]); links[j].push([i, d]); };
      nodes.forEach((a, i) => { for (let j = i + 1; j < nodes.length; j++) if (open(a, nodes[j])) link(i, j); });
      return { nodes, links };
    }
    // The ways round the things in the yards, one yard at a time: with ten of them full there are four hundred corners more, and none can be
    // seen from another yard. Each belongs to its yard (node.yard), and is not asked about by whoever only goes past.
    function yardWays(all, nodes, links, link) {
      const first = nodes.length, reach = all.map(b => [b, reachOf(b)]);
      for (const k of p.lots || []) {
        if (!built(k) || !k.solid || !k.solid.blocks.length) continue; const deep = deepOf(k.i), m = V.at(V.LOTS[k.i], 0, deep / 2), wide = Math.hypot(V.YARD.w, deep) / 2 + 0.7, from = nodes.length;
        const near = reach.filter(([, q]) => q[0] < m.x + wide && q[1] > m.x - wide && q[2] < m.z + wide && q[3] > m.z - wide);
        const free = q => near.every(([b]) => gapTo(b, q) > H.BODY_R - 0.012) && inYard(k.i, q), R = H.BODY_R + 0.035;
        const add = q => { if (!free(q)) return false; nodes.push({ x: q.x, z: q.z, yard: k.i }); links.push([]); return true; };
        // Where something else is close to a corner, one still gets past right round it.
        for (const b of k.solid.blocks) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (!add(outOf(b, { x: sx * (b.w / 2 + R), z: sz * (b.d / 2 + R) }))) for (const [e, f] of [[1, 0], [0.92, 0.39], [0.71, 0.71], [0.39, 0.92], [0, 1]]) add(outOf(b, { x: sx * (b.w / 2 + R * e), z: sz * (b.d / 2 + R * f) }));
        const old = []; for (let i = 0; i < first; i++) { const q = nodes[i]; if (Math.abs(q.x - m.x) < wide && Math.abs(q.z - m.z) < wide) old.push(i); }
        const open = (a, b) => { const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z); return near.every(([o, q]) => q[0] > x1 || q[1] < x0 || q[2] > z1 || q[3] < z0 || clears(a, b, o, TIGHT)); };
        for (let i = from; i < nodes.length; i++) { for (let j = i + 1; j < nodes.length; j++) if (open(nodes[i], nodes[j])) link(i, j); for (const j of old) if (open(nodes[i], nodes[j])) link(i, j); }
      }
    }
    // The ways round what stands on the common ground: its corners, joined to one another and to what else one turns at nearby. They are
    // everybody's (no node.yard). first: so many of the nodes are the village's own, those of the yards come after them.
    function commonWays(all, nodes, links, link, first) {
      const reach = all.map(b => [b, reachOf(b)]), R = H.BODY_R + 0.035, FAR = 7, from = nodes.length;
      for (const k of given()) for (const b of k.solid.blocks) {
        const near = reach.filter(([, q]) => q[0] < b.x + 2 && q[1] > b.x - 2 && q[2] < b.z + 2 && q[3] > b.z - 2);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = outOf(b, { x: sx * (b.w / 2 + R), z: sz * (b.d / 2 + R) }); if (near.every(([o]) => gapTo(o, q) > H.BODY_R - 0.012) && Math.abs(q.x) < p.W / 2 - R && Math.abs(q.z) < p.D / 2 - R) { nodes.push({ x: q.x, z: q.z }); links.push([]); } }
      }
      const open = between(all);
      for (let i = from; i < nodes.length; i++) {
        const a = nodes[i], try1 = j => { const b = nodes[j]; if (Math.abs(a.x - b.x) < FAR && Math.abs(a.z - b.z) < FAR && open(a, b)) link(i, j); };
        for (let j = 0; j < first; j++) try1(j); for (let j = i + 1; j < nodes.length; j++) try1(j);
      }
    }
    // Whether q is within the fence of yard i.
    function inYard(i, q) {
      const l = V.LOTS[i], c = Math.cos(l.yaw), s = Math.sin(l.yaw), dx = q.x - l.x, dz = q.z - l.z, d = -s * dx - c * dz; return Math.abs(c * dx - s * dz) < V.YARD.w / 2 && d > 0 && d < deepOf(i);
    }
    function route(ax, az, bx, bz) {
      if (!ways) return [{ x: bx, z: bz }];
      const a = settle(ax, az), b = settle(bx, bz), out = Math.hypot(a.x - ax, a.z - az) > 0.03 ? [a] : [];
      // The door one is standing at, or going to, is no obstacle.
      const but = ways.berths.filter(k => [a, b].some(q => Math.hypot(q.x - k.x, q.z - k.z) < k.r + H.BODY_R));
      if (ways.open(a, b, but)) return [...out, b];
      const mine = p.lots ? p.lots.filter(k => k.solid && (inYard(k.i, a) || inYard(k.i, b))).map(k => k.i) : [], far = q => q.yard != null && !mine.includes(q.yard);
      const { nodes, links } = ways, n = nodes.length, best = nodes.map(q => (!far(q) && ways.open(a, q, but) ? Math.hypot(q.x - a.x, q.z - a.z) : Infinity)), prev = Array(n).fill(-1), done = Array(n).fill(false);
      const last = nodes.map(q => (!far(q) && ways.open(q, b, but) ? Math.hypot(q.x - b.x, q.z - b.z) : Infinity)); let end = -1, total = Infinity;
      for (;;) {
        let i = -1; for (let j = 0; j < n; j++) if (!done[j] && best[j] < total && (i < 0 || best[j] < best[i])) i = j;
        if (i < 0) break;
        done[i] = true; if (best[i] + last[i] < total) { total = best[i] + last[i]; end = i; }
        for (const [j, d] of links[i]) if (best[i] + d < best[j]) { best[j] = best[i] + d; prev[j] = i; }
      }
      // No way through: as near as one gets.
      if (end < 0) { let near = Math.hypot(a.x - b.x, a.z - b.z); for (let j = 0; j < n; j++) if (done[j]) { const d = Math.hypot(nodes[j].x - b.x, nodes[j].z - b.z); if (d < near) { near = d; end = j; } } if (end < 0) return [...out, a]; b.x = nodes[end].x; b.z = nodes[end].z; end = prev[end]; }
      const path = []; for (let i = end; i >= 0; i = prev[i]) path.unshift({ x: nodes[i].x, z: nodes[i].z });
      return [...out, ...path, b];
    }
    // Where one goes down on one's knees to get into what stands there (a tent), or null: nothing but the thing itself may be between that
    // and its entrance. Straight before it if there is room, else from the side. from: and there has to be a way to it from here.
    function entry(seat, from = null) {
      const l = seat && seat.lie; if (!l || !l.den || !p) return null; const f = forward(seat.yaw), others = p.blocks.filter(b => gapTo(b, l) > 0);
      for (const far of [0.62, 0.4, 0.2, 0]) {
        const s = settle(seat.x + f.x * far, seat.z + f.z * far); if (Math.hypot(s.x - seat.x, s.z - seat.z) > 1 || (s.x - l.x) * f.x + (s.z - l.z) * f.z < 0.2 || !others.every(b => clears(s, seat, b, 0.2))) continue;
        if (from) { const way = route(from.x, from.z, s.x, s.z), end = way[way.length - 1]; if (end && Math.hypot(end.x - s.x, end.z - s.z) > 0.1) continue; }
        return { ...s, straight: far === 0.62 && Math.hypot(s.x - seat.x - f.x * far, s.z - seat.z - f.z * far) < 0.1 };
      }
      return null;
    }
    // Where the cat likes to go: in front of pictures, into the sun by the windows, past the benches.
    function strolls() {
      const out = [], add = (x, z) => { const s = settle(x, z, 0.45); if (out.every(q => Math.hypot(q.x - s.x, q.z - s.z) > 1.1)) out.push({ x: s.x, z: s.z }); };
      for (const it of p.windows) { const a = on(it.wall, it.u + 0.7, 2.1); add(a.x, a.z); }
      const step = Math.max(1, Math.floor(p.arts.length / 8)); for (let i = 0; i < p.arts.length; i += step) { const a = on(p.arts[i].wall, p.arts[i].u + (i % 2 ? 0.7 : -0.7), 1.45); add(a.x, a.z); }
      for (const [x, z] of [[-0.55, 0.1], [0.55, -0.1], [0.1, 0.6], [-0.1, -0.6], [0.6, 0.6], [-0.6, -0.6], [-0.6, 0.6], [0.6, -0.6]]) if (out.length < 9) add(x * (p.W / 2 - 1), z * (p.D / 2 - 1));
      return out;
    }

    // ==================== the camera ====================
    // It turns round a point just above my doll. `want` is the distance asked for, `goal` and `tilt` the angles it is
    // gliding to (`told`: because the page asked for it), `face` the way the seat faces that I am on or have just left.
    const rig = { x: 0, z: 0, yaw: 0, pitch: 0.12, dist: 4.5, want: 4.5, max: 14, goal: null, tilt: 0, glide: 0, pace: 4.4, told: false, rising: false, vy: 0, vp: 0, vk: 0, align: 0, hand: 9, seat: 0, sat: false, face: 0, pet: 0, cat: null, up: 0, rises: false, loft: 0, high: 1, dwell: 0, duo: 0, mate: null, before: null, close: null, k: 0, cy: 0, cp: 0, fresh: false, greet: false, me: null, saved: null, look: null, over: null, deep: 0, lk: 0, ly: 0, lp: 0, lz: 1 };
    // From this far on, drawing back begins to show the whole room; and how steeply one looks down at the doll.
    const wideFrom = b => (p && p.level ? b.dist * 1.1 : 6.6), tilt = b => (p && p.land && p.land.tilt) || b.pitch;
    const SIT = { turn: 2.5, near: 0.78, pitch: 0.075, bed: 0.40, den: 0.27 };           // turned this far from the way the seat faces; bed: from higher up, or one would see nothing but the soles of whoever lies there
    const PETTING = { near: 0.74, y: 0.80 };                       // stroking a cat: this much nearer, and looking this low
    const TABLE = { y: 0.80, room: 0.66 };                         // eating with somebody: looking this low, metres of air beyond either
    const PITCH = [-0.17, 1.22], NEAR = 2, OVER = 0.7;             // OVER: how steeply the whole room is looked down on
    // The page's buttons above and its line of advice below leave the middle of the screen: on a short one the camera
    // stands further off, so that the picture and the doll, feet and all, fit between them. In a window up to 960px wide
    // the page's title has a second row to itself (css/hall.css), down to 116px: the picture's top stays below that too.
    let high = 800;                                                // the stage's height, in css pixels
    const base = () => {
      const two = high > 480 && high * camera.aspect < 960.5, below = (a, b) => (two ? a / Math.max(0.1, 1 - 244 / high) - b : 0);
      return camera.aspect < 1 ? { dist: Math.min(6, Math.max(2.35 / camera.aspect, 3.45 / Math.max(0.1, 1 - 330 / high) - 1.2, below(4.48, 1.62))), y: 1.34 - Math.max(0, 780 - high) * 0.0013, sit: 0.62, pitch: 0.085, fov: 60 }
        : { dist: Math.min(6, Math.max(4.5 + 0.6 * clamp((560 - high) / 170, 0, 1), below(4.77, 1.56))), y: 1.48 + 0.16 * (two ? 1 : clamp((800 - high) / 200, 0, 1)), sit: 0.9, pitch: 0.122, fov: 52 };
    };
    const moving = () => held.size > 0 || rig.goal != null || Math.abs(rig.vy) + Math.abs(rig.vp) + Math.abs(rig.vk) + Math.abs(rig.align) > 0.004 || Math.abs(rig.want - rig.dist) > 0.01 || (rig.pet > 0.004 && rig.pet < 0.996) || (rig.duo > 0.004 && rig.duo < 0.996) || rig.rises || (rig.close ? rig.k < 0.999 : rig.k > 0.001) || (rig.look ? rig.lk < 1 : rig.lk > 0);
    // From how far away the whole room fits the screen.
    function reach() {
      if (!p) return;
      // The first distance at which the room, taken as a round one, is on the screen from its near edge to the far wall's top.
      const v = Math.tan(base().fov * Math.PI / 360), h = v * camera.aspect, R = (Math.max(p.W, p.D) / 2 + Math.hypot(p.W, p.D) / 2) / 2, s = Math.sin(OVER), c = Math.cos(OVER);
      const seen = (d, x, y, z) => { const a = y - 0.7 - d * s, b = z - d * c, deep = -a * s - b * c; return deep > 0.5 && Math.abs(x) < 0.97 * h * deep && Math.abs(a * c - b * s) < 0.86 * v * deep; };
      let d = p.level ? wideFrom(base()) + 1.4 : 9; for (; d < 70; d += 0.5) { let ok = true; for (let i = 0; i < 24 && ok; i++) { const x = Math.cos(i * TAU / 24) * R, z = Math.sin(i * TAU / 24) * R; ok = seen(d, x, z < 0 ? p.walls[0].h : 0, z); } if (ok) break; }
      rig.max = d; rig.want = Math.min(rig.want, rig.max);
    }
    function glide(yaw, pitch, only, pace = 4.4) {
      const b = base(); halt(); rig.vy = rig.vp = 0; rig.hand = 9; rig.pace = pace; if (!only) rig.want = clamp(rig.want, b.dist * 0.72, b.dist * 1.15);
      if (reduced) { rig.yaw = yaw; rig.pitch = pitch; } else { rig.goal = yaw; rig.tilt = pitch; rig.glide = 0; }
    }
    function halt() { rig.goal = null; rig.told = rig.rising = false; }
    function lookAlong(yaw, only, pace) { glide(yaw, only ? rig.pitch : tilt(base()), only, pace); rig.told = rig.goal != null; }
    // Which of these ways of looking at somebody is the best, from d away: one with no plant between, that does not need
    // the camera outside the room (`shy` of that, per metre), and that is the shortest turn. seat: the one they sit on,
    // if any; also: what else speaks against the i-th of them.
    function choose(at, d, yaws, seat, shy = 3, also = () => 0) {
      let best = rig.yaw, least = Infinity;
      for (let i = 0; i < yaws.length; i++) {
        const yaw = turnTo(yaws[i], 0), f = forward(yaw), c = { x: at.x - f.x * d, z: at.z - f.z * d };
        const out = Math.max(0, Math.abs(c.x) + 0.3 - p.W / 2) + Math.max(0, Math.abs(c.z) + 0.3 - p.D / 2), hidden = p.pots.some(k => k.kind !== 'small' && !clears(c, at, k, 0.35)) || p.benches.some(k => k.kind === 'ring' && !k.seats.includes(seat) && !clears(c, at, k, 0.1)) || (!!p.gift && !p.gift.low && !clears(c, at, p.gift, 0.1));
        const cost = (hidden ? 10 : 0) + out * shy + Math.abs(turnTo(yaw, rig.yaw)) * 0.5 + also(yaw, i, c); if (cost < least) { least = cost; best = yaw; }
      }
      return best;
    }
    // Sitting, one is seen from the front and a little to the side: the face, the snack in the hand, the dangling feet.
    const facing = seat => choose(seat, base().dist * SIT.near, [seat.yaw + SIT.turn, seat.yaw - SIT.turn], seat);
    // A doll and the cat it strokes: past the cat at the doll's face, or at least from the side — from behind, its back
    // would hide it all.
    function across(a, b, front = null, others = [], both = false) {
      if (!p || rig.dist > 6.6 || rig.close) return; const to = H.util.heading(a.x, a.z, b.x, b.z);
      const against = (yaw, i, c) => (i >> 1) * 0.35 + (front != null && Math.cos(yaw - front) > (both ? 0.25 : -0.3) ? 5 : 0) + (others.some(o => !clears(c, b, { x: o.x, z: o.z, r: 0.3 }, 0)) ? 3 : 0);
      glide(choose(a, rig.dist * PETTING.near, (both ? [1.57, -1.57, 1.85, -1.85, 1.3, -1.3] : [2.35, -2.35, 1.95, -1.95, 1.55, -1.55]).map(off => to + off), a.seat || null, 1.5, against), rig.pitch, true, 2.8); rig.told = rig.goal != null;
    }
    // How far off the wardrobe's camera stands: the whole doll in the part of the screen the sheet leaves free.
    const freeRoom = (w0, h0) => (w0 <= h0 ? h0 * 0.48 - 56 : h0 - 70);
    function closeDist() {
      const w0 = stage.clientWidth, h0 = stage.clientHeight, v = Math.tan(camera.fov * Math.PI / 360);
      return Math.max(1.95 / 2 / v * h0 / Math.max(120, freeRoom(w0, h0)), 1.5 / 2 / (v * camera.aspect) * w0 / Math.max(160, w0 <= h0 ? w0 : w0 - 400));
    }
    // The way the doll should look for it: as it does now, or the least turn away from that with neither the flowers
    // in the middle nor a large plant nor the box for presents (nor, in the garden, the back of a bench it is not sitting on or the toy of a game's pad) between it and the camera.
    function openView(t) {
      const d = closeDist(), high = [...p.benches.filter(k => k.kind === 'ring').map(k => ({ x: k.x, z: k.z, r: k.r })), ...p.pots.filter(k => k.kind !== 'small'), ...(p.gift ? [p.gift] : []), ...p.blocks.filter(k => k.shop), ...(world.post ? [{ ...world.post, r: 0.4 }] : []), ...(p.lane ? [p.lane.fork, p.lane.more] : []), ...(p.land ? p.benches.map(k => k.block).filter(k => k && Math.hypot(k.x - t.x, k.z - t.z) > 1) : []), ...(p.pads || []).flatMap(k => [k.toy, k.cat]).filter(Boolean).map(k => ({ ...k, r: 0.25 }))];
      for (let i = 0; i <= 24; i++) {
        const yaw = turnTo(t.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 24, 0), f = forward(yaw), c = { x: t.x + f.x * d, z: t.z + f.z * d };
        if (high.every(k => clears(c, t, k, k.r ? Math.min(0.3, Math.hypot(t.x - k.x, t.z - k.z) - k.r - 0.02) : 0.12))) return yaw;      // it may be standing right beside one
      }
      return t.yaw;
    }
    function closeUp(target) { if (target && !rig.close) { rig.cy = rig.cp = 0; } rig.close = target || null; rig.vy = rig.vp = 0; return target && p ? openView(target) : null; }

    // From how far away the whole yard with its house fits the free part of the screen; BAR: css pixels of buttons above.
    const ASLANT = 0.82, BAR = 58; let fits = null;
    function yardDist({ part, side }, deep) {
      const w0 = stage.clientWidth, h0 = stage.clientHeight, id = [w0, h0, part, side, camera.fov, deep].join(); if (fits && fits.id === id) return fits.d;
      const v = Math.tan(camera.fov * Math.PI / 360), h = v * w0 / Math.max(1, h0) * (1 - side), tall = Math.max(0.2, 1 - part - BAR / h0), s = Math.sin(ASLANT), c = Math.cos(ASLANT), { YARD, HOUSE } = V, house = deep - YARD.d + HOUSE.d, half = deep * 0.5, at = []; let d = 4;
      for (const u of [-YARD.w / 2, YARD.w / 2]) at.push([u, 0.4, 0], [u, 0.4, deep]); at.push([-0.9, HOUSE.tall, house], [0.9, HOUSE.tall, house]);
      for (; d < 30; d += 0.2) if (at.every(([u, y, z]) => { const a = y - 0.35 - d * s, b = half - z - d * c, deep = -a * s - b * c; return deep > 0.5 && Math.abs(u) < 0.96 * h * deep && Math.abs(a * c - b * s) < 0.95 * tall * v * deep; })) break;
      fits = { id, d }; return d;
    }

    const spot = new THREE.Vector3();
    function follow(me, dt) {
      rig.me = me;
      // Every step would shake the picture: the camera trails the doll a little.
      const jump = rig.fresh || Math.hypot(me.x - rig.x, me.z - rig.z) > 5;
      rig.x = jump ? me.x : ease(rig.x, me.x, 0.3, dt); rig.z = jump ? me.z : ease(rig.z, me.z, 0.3, dt);
      if (rig.fresh && p) { rig.fresh = false; if (rig.greet) rig.yaw = greeting(me.x, me.z); }      // I may have been put a step beside the spawn
      const b = base(), w = walk(), steering = Math.hypot(w.x, w.z) > 0.1, held0 = held.size > 0;
      // Keys that turn the camera.
      const turn = !enabled ? 0 : (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0) - (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0);
      if (turn) { halt(); rig.hand = 0; } rig.vk = ease(rig.vk, turn * 1.9, reduced ? 0.01 : 0.28, dt); if (!turn && Math.abs(rig.vk) < 0.004) rig.vk = 0;
      // What a finger threw keeps turning for a moment.
      if (!held0) { rig.hand += dt; if (reduced) rig.vy = rig.vp = 0; const drag = Math.exp(-dt * 7); if (rig.look) { rig.ly += rig.vy * dt; rig.lp += rig.vp * dt; } else if (rig.k < 0.5) { rig.yaw += rig.vy * dt; rig.pitch += rig.vp * dt; } else { rig.cy += rig.vy * dt; rig.cp += rig.vp * dt; } rig.vy *= drag; rig.vp *= drag; if (Math.abs(rig.vy) + Math.abs(rig.vp) < 0.004) rig.vy = rig.vp = 0; }
      // Walking brings the camera round behind the doll, slowly; walking toward it does not, and a hand that has just
      // turned the camera is left its way for a while.
      const led = me.led && me.moving && !steering, lag = (steering || led) && !held0 && !turn && rig.hand > 2.2 && !reduced ? Math.sin(turnTo(led ? me.yaw : Math.atan2(-w.x, -w.z), rig.yaw)) * 0.85 : 0;       // (led: at somebody's hand, js/hall-hands.js)
      rig.align = ease(rig.align, lag, 0.7, dt); if (!lag && Math.abs(rig.align) < 0.004) rig.align = 0;
      rig.yaw += (rig.vk + rig.align) * dt;
      // Down on the bench: round to the front. Up again: back behind the doll, unless the page has asked for another view.
      if (me.seated && !rig.sat && p) { const q = p.seats.find(k => Math.hypot(k.x - me.x, k.z - me.z) < 0.08); if (q) { rig.sat = true; rig.face = q.yaw; rig.bed = q.lie || null; if (!held0) glide(facing(q), q.lie ? (q.lie.den ? SIT.den : SIT.bed) : SIT.pitch); } }
      else if (!me.seated && rig.sat) { rig.sat = false; if (!rig.told) { glide(rig.face, tilt(b)); rig.rising = rig.goal != null; } }
      if (rig.goal != null) {
        rig.glide += dt; const d = turnTo(rig.goal, rig.yaw), go = 1 - Math.exp(-dt * rig.pace * smooth(rig.glide / 0.4)); rig.yaw += d * go; rig.pitch += (rig.tilt - rig.pitch) * go;
        if (Math.abs(d) < 0.004 && Math.abs(rig.tilt - rig.pitch) < 0.004) halt();
      }
      rig.pitch = clamp(rig.pitch, ...PITCH); rig.cy = clamp(rig.cy, -1.25, 1.25); rig.cp = clamp(rig.cp, -0.12, 0.5);
      rig.dist = reduced ? rig.want : ease(rig.dist, rig.want, 0.4, dt); if (Math.abs(rig.dist - rig.want) < 0.004) rig.dist = rig.want;
      rig.seat = reduced ? +rig.sat : ease(rig.seat, rig.sat ? 1 : 0, 0.9, dt); rig.k = reduced ? (rig.close ? 1 : 0) : clamp(rig.k + (rig.close ? dt : -dt) / 0.7, 0, 1);
      if (me.petting) rig.cat = { x: me.petting.x, z: me.petting.z }; rig.pet = reduced ? +!!me.petting : ease(rig.pet, me.petting ? 1 : 0, 0.7, dt); if (rig.pet < 0.004) rig.pet = 0; else if (rig.pet > 0.996) rig.pet = 1;
      if (me.along) rig.mate = { x: me.along.x, z: me.along.z, gap: me.along.gap, back: me.along.back, high: me.along.high || 0 }; rig.duo = reduced ? +!!me.along : ease(rig.duo, me.along ? 1 : 0, 0.7, dt); if (rig.duo < 0.004) rig.duo = 0; else if (rig.duo > 0.996) rig.duo = 1;

      // Drawing back shows more and more of the room, from higher up, until it is all there.
      const from = wideFrom(b), wide = smooth((rig.dist - from) / Math.max(1, rig.max - from)), seat = rig.seat;
      // In a water fight a little from above, or my own head hides whoever I am at (js/hall-water.js).
      rig.loft = reduced ? me.loft || 0 : ease(rig.loft, me.loft || 0, 0.6, dt); if (rig.loft < 0.004 && !me.loft) rig.loft = 0; if (me.loft) rig.high = me.loft;
      let yaw = rig.yaw, pitch = lerp(rig.pitch + clamp(rig.high - rig.pitch, 0, 0.3) * Math.min(1, rig.loft / rig.high), Math.max(rig.pitch, OVER), wide), dist = rig.dist * lerp(1, SIT.near, seat), x = lerp(rig.x, 0, wide), z = lerp(rig.z, 0, wide);
      let y = lerp(lerp(lerp(b.y, b.sit, seat), lerp(0.85, b.sit, seat), smooth((pitch - 0.16) / 0.85)), 0.7, wide), ox = 0, oy = 0;
      if (rig.bed && seat > 0.002) { const q = (rig.bed.den ? 0.35 : 0.6) * seat * (1 - wide); x += (rig.bed.x - x) * q; z += (rig.bed.z - z) * q; }      // (on a bed: toward the middle of it)
      if (rig.pet && rig.cat) { const q = rig.pet * (1 - wide); dist *= lerp(1, PETTING.near, q); y = lerp(y, Math.min(y, PETTING.y), q); x += (rig.cat.x - x) * 0.4 * q; z += (rig.cat.z - z) * 0.4 * q; }
      if (rig.duo && rig.mate) {
        // Both of us, from head to foot and side by side, as large as the screen allows.
        const q = rig.duo * (1 - wide), gap = rig.mate.gap || Math.hypot(rig.mate.x - x, rig.mate.z - z), v = Math.tan(camera.fov * Math.PI / 360);
        dist = lerp(dist, clamp(Math.max((gap / 2 + TABLE.room) / (v * camera.aspect), 1.5 / v * (high > 480 ? 0.95 : 1.1), rig.mate.back ? Math.min(dist, 7.4) : 0), 2.6, rig.mate.back ? 7.4 : 6.2), q); y = lerp(y, TABLE.y, q); x += (rig.mate.x - x) * 0.5 * q; z += (rig.mate.z - z) * 0.5 * q; if (rig.mate.high > pitch) pitch = lerp(pitch, rig.mate.high, q);
      }
      if (rig.k > 0) {
        // Before the doll's face, for the wardrobe: the whole doll in the part of the screen the sheet leaves free.
        const q = smooth(rig.k), w0 = stage.clientWidth, h0 = stage.clientHeight, upright = w0 <= h0, room = freeRoom(w0, h0);
        yaw += turnTo(me.yaw + Math.PI + rig.cy, yaw) * q; pitch = lerp(pitch, 0.07 + rig.cp, q); dist = lerp(dist, closeDist(), q); x = lerp(x, me.x, q); z = lerp(z, me.z, q); y = lerp(y, 0.74, q);
        ox = upright ? 0 : 200 * q; oy = upright ? (h0 / 2 - (56 + room / 2)) * q : -8 * q;
      }
      rig.lk = reduced ? +!!rig.look : clamp(rig.lk + (rig.look ? dt : -dt) / 0.8, 0, 1);
      if (rig.lk > 0 && rig.over && p && p.lots) {
        const ends = deepOf(rig.over.i); if (rig.deep === ends || reduced || rig.lk < 0.02 || Math.abs(rig.deep - ends) < 0.01) rig.deep = ends; else rig.deep = ease(rig.deep, ends, 0.5, dt);      // (it grows while one looks at it)
        // My yard, all of it, from over the street and aslant from above, in the part of the screen that is left free.
        const q = smooth(rig.lk), lot = V.LOTS[rig.over.i], m = V.at(lot, 0, rig.deep * 0.5), h0 = stage.clientHeight; rig.ly = clamp(rig.ly, -1.2, 1.2); rig.lp = clamp(rig.lp, -0.35, 0.45);
        yaw += turnTo(lot.yaw + rig.ly, yaw) * q; pitch = lerp(pitch, ASLANT + rig.lp, q); dist = lerp(dist, yardDist(rig.over, rig.deep) * rig.lz, q); x = lerp(x, m.x, q); z = lerp(z, m.z, q); y = lerp(y, 0.35, q); ox += stage.clientWidth * rig.over.side / 2 * q; oy += (h0 / 2 - (BAR + h0 * (1 - rig.over.part)) / 2) * q;
      }
      const f = forward(yaw), c = Math.cos(pitch);
      if (p && p.land) dist = lerp(p.land.within(x, z, f, dist * c) / c, dist, Math.max(wide, smooth(rig.k), smooth(rig.lk)));      // under the open sky: not far beyond the stone wall, which is left out while it is there (openSides)
      camera.position.set(x - f.x * dist * c, Math.max(0.3, y + dist * Math.sin(pitch)), z - f.z * dist * c); camera.lookAt(x, y, z);
      const up = me.keep && !rig.close && wide < 0.5 ? covered(me.keep, f) : 0;
      rig.up = reduced ? up : ease(rig.up, up, 0.45, dt); rig.rises = Math.abs(rig.up - up) > 0.5; if (!rig.rises) rig.up = up; oy += rig.up * (1 - smooth(rig.k));
      if (ox || oy) camera.setViewOffset(stage.clientWidth, stage.clientHeight, ox, oy, stage.clientWidth, stage.clientHeight); else if (camera.view) camera.clearViewOffset();
      sunFor(f); if (p) { openSides(camera.position, { x, z, bed: rig.sat ? rig.bed : null }, dt); sharpen(me, dt); }
    }
    function sunFor(f) { const s = H.LIGHT.sunAt; sun.position.set(-f.z * s[0] - f.x * s[2], s[1], f.x * s[0] - f.z * s[2]); }
    // How many css pixels the picture has to move up for this cat to stand clear of what is below `top`.
    function covered({ x, y, z, top }, f) {
      camera.updateMatrixWorld(); const at = spot.set(x - f.x * 0.2, y, z - f.z * 0.2).applyMatrix4(camera.matrixWorldInverse), h = stage.clientHeight; if (at.z > -0.3) return 0;
      return clamp((1 + at.y / at.z / Math.tan(camera.fov * Math.PI / 360)) / 2 * h + 6 - top, 0, h * 0.16);
    }
    // While I arrange my yard: what of it is behind my house, and whether that hides it from up there.
    function behindHouse(c) {
      const homes = p.land.homes; if (!homes || !homes.behind) return; const i = rig.look && deepOf(rig.look.i) > V.YARD.d ? rig.look.i : -1, y = i < 0 ? null : yardOf(p.lots[i]), held = H.yardScene && H.yardScene.inHand, out = [];
      if (i >= 0) { for (const t of (y && y.things) || []) if (t.d > V.houseAt(p.lots[i].size || 0)) { const w = H.yardPlace.boxOf(t).w * 0.35; for (const u of [-w, 0, w]) out.push(V.at(V.LOTS[i], t.u + u, t.d)); } if (held) out.push({ x: held.position.x, z: held.position.z }); }
      homes.behind(i, c, out);
    }
    // Leaves out the walls the camera is behind, and the free walls between it and the doll.
    // c: the camera, me: { x, z }, or null for a photo, on which nothing gives way.
    function openSides(c, me, dt) {
      for (const w of p.walls) { const inside = (w.x - c.x) * w.f.x + (w.z - c.z) * w.f.z; w.group.visible = inside > (w.group.visible ? 0.22 : 0.3); }
      if (p.land) { if (due && me) moveIn(); if (p.lots && me) behindHouse(c); p.land.open(c, me, dt); if (p.yards) try { p.yards.update(c, me, dt); } catch (e) { console.error('hall yard error:', e); p.yards.dispose(); p.yards = null; } return; } if (p.easels) p.easels.update(c, me, dt);
      p.ceiling.visible = c.y < WALL.h - 0.12; p.under.visible = c.y > 0.5;
      for (const k of p.islands) {
        const inWay = !!me && c.y < k.faces[0].h + 1.5 && !clears(c, me, k, 0.12); k.hide = inWay ? 0.3 : Math.max(0, (k.hide || 0) - dt); k.group.visible = !k.hide;
      }
    }

    // ==================== what is under the finger ====================
    const caster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    // Worked out by hand rather than on the meshes: those are merged, and a frame should be easy to hit.
    function aim(cx, cy) { const b = canvas.getBoundingClientRect(); ndc.set((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2); caster.setFromCamera(ndc, camera); }
    function pick(cx, cy) {
      if (!p) return null; aim(cx, cy);
      const o = caster.ray.origin, v = caster.ray.direction; let near = Infinity, hit = null;
      const take = (t, what) => { if (t > 0.05 && t < near) { near = t; hit = what; } };
      for (const w of p.faces) {
        if (!(w.island ? w.island.group : w.group).visible) continue;
        const dn = v.x * w.f.x + v.z * w.f.z; if (dn < 1e-4) continue;
        const t = ((w.x - o.x) * w.f.x + (w.z - o.z) * w.f.z) / dn, y = o.y + v.y * t, u = (o.x + v.x * t - w.x) * w.r.x + (o.z + v.z * t - w.z) * w.r.z;
        if (t <= 0.05 || t >= near || Math.abs(u) > w.L / 2 || y < 0 || y > w.h) continue;
        let what = null;
        for (const it of w.items) {
          if (it.art) { const s = it.now, e = s.m + s.e + 0.1; if (Math.abs(u - it.u) < s.w / 2 + e && y < s.y + s.h / 2 + e && y > s.y - s.h / 2 - e - 0.3) what = { kind: 'art', art: it.art }; }
          else if (it.door && Math.abs(u - it.u) < (it.kind === 'den' ? 0.62 : 0.98 + wider(it)) && y < (it.sign || SIGN.y) + 0.33) what = { kind: 'door', door: it.door };
        }
        if (p.board && p.board.wall === w && Math.abs(u - p.board.u) < p.board.w / 2 + 0.08 && Math.abs(y - p.board.y) < p.board.h / 2 + 0.08) what = { kind: 'board', point: new THREE.Vector3(o.x + v.x * t, o.y + v.y * t, o.z + v.z * t) };
        if (p.drawn) what = p.drawn.at(w, u, y) || what;
        take(t, what);
      }
      const box = (x0, y0, z0, x1, y1, z1) => { let t0 = 0, t1 = Infinity; for (const [q, d, lo, hi] of [[o.x, v.x, x0, x1], [o.y, v.y, y0, y1], [o.z, v.z, z0, z1]]) { const m = (lo - q) / d, n = (hi - q) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } return t0 <= t1 ? t0 : -1; };
      for (const k of p.benches) {
        if (k.thing != null) continue;                // an atelier's: below
        const side = Math.abs(forward(k.yaw || 0).x) > 0.5, hx = k.r ? k.r + 0.3 : (side ? k.d : k.w) / 2 + 0.08, hz = k.r ? k.r + 0.3 : (side ? k.w : k.d) / 2 + 0.08, t = box(k.x - hx, 0, k.z - hz, k.x + hx, k.r ? 1.0 : 0.5, k.z + hz); if (t < 0) continue;
        // On the round one the point on the seat itself decides, not where the ray enters its box.
        const s = k.r ? Math.max(t, (0.45 - o.y) / v.y) : t, x = o.x + v.x * s, z = o.z + v.z * s; if (k.r && Math.hypot(x - k.x, z - k.z) > k.r + 0.4) continue;
        take(t, { kind: 'seat', seat: k.seats.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a)) });
      }
      // The tree in the garden at Christmas: a finger on it means as near to it as one gets on this side.
      for (const k of p.pots) if (k.kind === 'xmas' && p.land.tree && !p.land.tree.away() && Math.hypot(o.x - k.x, o.z - k.z) > k.r + 0.3) {
        let from = 0; for (const [q, to] of H.xmas.STEPS) { const t = box(k.x - q, from, k.z - q, k.x + q, to, k.z + q); from = to; if (t < 0) continue; const x = o.x + v.x * t - k.x, z = o.z + v.z * t - k.z, d = Math.hypot(x, z) || 1, far = k.r + H.BODY_R + 0.12; take(t, { kind: 'floor', x: k.x + x / d * far, z: k.z + z / d * far }); }
      }
      const veiled = (kind, i) => !!p.land && !!p.land.homes && p.land.homes.away(kind, i);      // between the camera and me: seen through, and pressed through
      for (const k of p.homes || []) { if (veiled('home', k.i) || (p.lots && !built(p.lots[k.i]))) continue; const t = box(k.x - k.r, 0, k.z - k.r, k.x + k.r, 2.5, k.z + k.r); if (t >= 0) take(t, k.door ? { kind: 'door', door: k.door } : { kind: 'home', home: k }); }
      for (const k of p.pots) if (k.kind !== 'xmas' && k.kind !== 'house') { const t = box(k.x - k.r, 0, k.z - k.r, k.x + k.r, k.tall || (k.kind === 'small' ? 0.5 : 1.15), k.z + k.r); if (t >= 0) take(t, null); }
      if (p.level) {
        const k = p.land.thingAt(o, v), b = k && p.benches.find(q => q.thing === k.index); if (k) { const x = o.x + v.x * k.t, z = o.z + v.z * k.t, easel = p.drawn && p.drawn.thing(k.index); take(k.t, { ...easel, kind: easel ? 'easel' : 'thing', index: k.index, x, z, seat: b ? b.seats.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a)) : null }); }
      }
      // Something in a yard. x, z: its middle; seat: the place to sit on it that is nearest to the finger, or null.
      if (p.yards && !(v.y < -1e-4 && onRing(o.x - v.x * o.y / v.y, o.z - v.z * o.y / v.y))) {
        const k = p.yards.thingAt(o, v), b = k && p.benches.find(q => q.yard === k.yard && q.thing === k.index); if (k) { const x = o.x + v.x * k.t, z = o.z + v.z * k.t, t = k.thing, m = t.spot ? t : V.at(V.LOTS[k.yard], t.u, t.d); take(k.t, { ...(t.spot ? { kind: 'given', spot: t.spot } : { kind: 'yard-thing', lot: k.yard + 1 }), index: k.index, key: t.key, x: m.x, z: m.z, seat: b ? b.seats.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a)) : null }); }
      }
      if (p.tree) { const k = p.tree, t = box(k.x - k.r - 0.05, 0, k.z - k.r - 0.05, k.x + k.r + 0.05, 2.45, k.z + k.r + 0.05); if (t >= 0) take(t, { kind: 'door', door: k.door }); }
      // The little workshop and the two shops by the sea: all of each, in its own metres; not what is left out before my doll.
      const stall = (k, tall, what) => {
        const x = o.x - k.x, z = o.z - k.z, q = { x: k.c * x - k.s * z, z: k.s * x + k.c * z }, w = { x: k.c * v.x - k.s * v.z, z: k.s * v.x + k.c * v.z }; let t0 = 0, t1 = Infinity;
        for (const [a, d, h, l] of [[q.x, w.x, k.w / 2, -k.w / 2], [o.y, v.y, tall, 0], [q.z, w.z, k.d / 2, -k.d / 2]]) { const m = (l - a) / d, n = (h - a) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        if (t0 <= t1) take(t0, { ...what, x: k.x, z: k.z });
      };
      if (p.shop && p.land && p.land.awning && p.land.awning() < 0.5) stall(p.shop, p.shop.tall, { kind: 'workshop' });
      if (p.gallery && p.land && p.land.gallery > 0.5) stall(p.gallery, p.gallery.tall, p.gallery.door ? { kind: 'door', door: p.gallery.door } : { kind: 'floor' });
      if (p.land && p.land.stalls) for (const k of p.land.stalls) if (k.model && k.away < 0.5) stall(k.place, H.shopsPlan.TALL, { kind: 'shop', shop: k.kind });
      if (p.gift) { const k = p.gift, t = box(k.x - k.r, 0, k.z - k.r, k.x + k.r, k.tall || H.giftbox.TALL, k.z + k.r); if (t >= 0) take(t, { kind: 'gift', gift: k }); }
      if (world.post) { const k = world.post, t = box(k.x - 0.48, 0, k.z - 0.48, k.x + 0.48, H.atelierSign.TALL, k.z + 0.48); if (t >= 0) take(t, { kind: 'post', post: k }); }
      if (world.basket) { const k = world.basket, t = box(k.x - k.r - 0.06, 0, k.z - k.r - 0.06, k.x + k.r + 0.06, 0.75, k.z + k.r + 0.06); if (t >= 0) take(t, { kind: 'basket', x: k.x, z: k.z });
        const s = k.sign, u = s ? box(s.x - s.half, s.low, s.z - 0.2, s.x + s.half, s.tall, s.z + 0.2) : -1; if (u >= 0) take(u, { kind: 'basket', x: k.x, z: k.z }); }
      if (world.sign && !veiled('sign')) { const k = world.sign, t = box(k.x - 0.8, 0, k.z - 0.45, k.x + 0.8, 1.7, k.z + 0.45); if (t >= 0) take(t, { kind: 'sign', sign: k }); }      // (all of the board, the little houses on it, and a finger's breadth)
      if (world.letter) { const k = world.letter, t = box(k.x - k.w / 2, 0, k.z - k.d / 2, k.x + k.w / 2, k.h, k.z + k.d / 2); if (t >= 0) take(t, { kind: 'letter', x: k.x, z: k.z }); }
      // A pad of the garden: its flat top, and the toy behind it.
      for (const k of p.pads || []) {
        const t = v.y < -1e-4 ? (0.05 - o.y) / v.y : -1; if (t > 0 && Math.hypot(o.x + v.x * t - k.x, o.z + v.z * t - k.z) < 0.66) take(t, { kind: 'pad', pad: k });
        const u = box(k.toy.x - 0.3, 0, k.toy.z - 0.3, k.toy.x + 0.3, 0.5, k.toy.z + 0.3); if (u >= 0) take(u, { kind: 'pad', pad: k });
      }
      // A cat is a ball about its middle. Without this a tap on one would mean the floor or the wall behind it.
      for (const c of world.cats) {
        const x = c.x - o.x, y = c.y + 0.17 - o.y, z = c.z - o.z, along = x * v.x + y * v.y + z * v.z, in2 = 0.28 * 0.28 - (x * x + y * y + z * z - along * along);
        if (in2 < 0) continue; const t = along - Math.sqrt(in2);
        // Furniture is taken by a box about it, larger than what is seen of it: the cat one sees past its edge is still the one that is meant.
        if (hit && t > near && /^(thing|easel|yard-thing|given|seat)$/.test(hit.kind) && (!world.catsWide || world.catsWide(c)) && ((hit.kind === 'thing' || hit.kind === 'easel') && p.land.covers ? !p.land.covers(caster, t) : t - near < 0.5)) near = t + 0.001;
        take(t, { kind: 'cat', cat: c });
      }
      // (whoever keeps the workshop stands in it: a finger on them means them)
      for (const k of world.folk) { const t = box(k.x - 0.32, k.y, k.z - 0.32, k.x + 0.32, k.y + k.high, k.z + 0.32); if (t >= 0 && hit && hit.kind === 'workshop' && k.at === 'table') near = t + 0.001; if (t >= 0) take(t, { kind: 'folk', key: k.key, x: k.x, z: k.z }); }
      if (p.land && world.plants) { const k = world.plants.pick(o, v); if (k && k.plant) take(k.t, { kind: 'plant', plant: k.plant, x: o.x + v.x * k.t, z: o.z + v.z * k.t }); }
      if (v.y < -1e-4) { const t = -o.y / v.y, x = o.x + v.x * t, z = o.z + v.z * t; if (Math.abs(x) < p.W / 2 && Math.abs(z) < p.D / 2) take(t, freeLot(x, z) || { kind: 'floor', x, z }); }
      // Far off a cat is smaller than a fingertip: on the bare floor or wall beside it the cat is meant. Whatever else can be pressed there comes first.
      if (!hit || hit.kind === 'floor') {
        const f = canvas.clientHeight / 2 / Math.tan(camera.fov * Math.PI / 360), wall = !hit; let best = FINGER;
        for (const c of world.cats) {
          const x = c.x - o.x, y = c.y + 0.17 - o.y, z = c.z - o.z, along = x * v.x + y * v.y + z * v.z; if (along < 0.5 || (wall && along > near) || (world.catsWide && !world.catsWide(c))) continue;
          const px = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along)) * f / along; if (px < best) { best = px; hit = { kind: 'cat', cat: c }; }
        }
      }
      return hit;
    }

    // A free lot of the village, while I am looking for one.
    function freeLot(x, z) {
      if (!p.lots || !village.choosing) return null; const { YARD } = V;
      const i = p.lots.findIndex((k, j) => { const l = V.LOTS[j], c = Math.cos(l.yaw), s = Math.sin(l.yaw), dx = x - l.x, dz = z - l.z, d = -s * dx - c * dz; return k.state === 'free' && Math.abs(c * dx - s * dz) < YARD.w / 2 && d > 0 && d < YARD.d; });
      return i < 0 ? null : { kind: 'lot', lot: world.lots[i], x, z };
    }

    // ==================== input ====================
    let enabled = true;
    const keys = new Set(), held = new Map(), stickAt = { id: null, x: 0, y: 0 };
    let press = null, pinch = 0;                     // the press that may turn out to be a tap; the fingers' last distance
    const canTurn = () => enabled || !!rig.close || !!rig.look;
    function letGo() { keys.clear(); held.clear(); press = null; stickOff(); canvas.style.cursor = ''; }
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') || e.target.isContentEditable;
    function walk() {
      if (!enabled || rig.look) return { x: 0, z: 0, run: false };
      const on1 = (...k) => (k.some(c => keys.has(c)) ? 1 : 0), side = on1('KeyD') - on1('KeyA') + stickAt.x, ahead = on1('KeyW', 'ArrowUp') - on1('KeyS', 'ArrowDown') - stickAt.y;
      const len = Math.max(1, Math.hypot(side, ahead)), f = forward(rig.sat || rig.rising ? rig.face : rig.yaw);      // off a bench, ahead is where the bench faces
      return { x: (f.x * ahead - f.z * side) / len, z: (f.z * ahead + f.x * side) / len, run: on1('ShiftLeft', 'ShiftRight') > 0 || Math.hypot(stickAt.x, stickAt.y) > 0.95 };
    }
    // By e.code: the keys' places, so they also work while a Korean keyboard is on.
    const onKey = e => {
      if (e.key === 'Meta') keys.clear();            // the system swallows the key-ups that follow
      if (!enabled || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
      else if (/^(Equal|NumpadAdd)$/.test(e.code)) zoom(0.85); else if (/^(Minus|NumpadSubtract)$/.test(e.code)) zoom(1.18);
    };
    const offKey = e => keys.delete(e.code), away = () => letGo(), hidden = () => { if (document.hidden) letGo(); };
    function zoom(k) { if (rig.close) return; if (rig.look) { rig.lz = clamp(rig.lz * k, 0.5, 1.2); return; } rig.want = clamp(rig.want * k, NEAR, rig.max); }

    const SLIP = e => (e.pointerType === 'mouse' ? 5 : 10);        // further than this and it is a drag, not a tap
    const down = e => {
      if (e.isPrimary) held.clear();                 // the first finger: none can be left from before, even if its lifting went unheard
      if (!canTurn() || (e.pointerType === 'mouse' && e.button !== 0) || held.size > 1) return;
      held.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ }
      rig.vy = rig.vp = 0; if (held.size === 1) press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; else { press = null; pinch = apart(); }
    };
    const apart = () => { const [a, b] = [...held.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    const move = e => {
      const h = held.get(e.pointerId); if (!h) { if (e.pointerType === 'mouse' && !e.buttons) hover = e; return; }
      const dx = e.clientX - h.x, dy = e.clientY - h.y, now = performance.now(), dt = Math.max(0.008, (now - h.t) / 1000);
      if (press && !press.moved) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLIP(e)) return; press.moved = true; halt(); h.x = e.clientX; h.y = e.clientY; h.t = now; return; }
      h.x = e.clientX; h.y = e.clientY; h.t = now;
      if (large && held.size > 1) { pinch = 0; return; }        // these two are bringing the page back to its size
      const part = 1 / held.size, ty = dx * 0.0052 * part, tp = dy * 0.0036 * part;
      if (held.size > 1) { const d = apart(); if (pinch > 0 && d > 0) zoom(pinch / d); pinch = d; }
      halt(); rig.hand = 0;
      if (rig.close) { rig.cy += ty; rig.cp += tp; } else if (rig.look) { rig.ly += ty; rig.lp += tp; } else { rig.yaw += ty; rig.pitch += tp; }
      const mix = Math.min(1, dt * 14); rig.vy = lerp(rig.vy, clamp(ty / dt, -4.5, 4.5), mix); rig.vp = lerp(rig.vp, clamp(tp / dt, -2, 2), mix);
    };
    const up = e => {
      const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); pinch = 0;
      if (performance.now() - h.t > 70 || held.size) rig.vy = rig.vp = 0;               // held still before letting go: no throw
      const tap = press && press.id === e.pointerId && !press.moved && e.type === 'pointerup' && performance.now() - press.t < 700; press = null;
      if (tap && enabled && world.onTap) world.onTap(pick(e.clientX, e.clientY), e);
    };
    const wheel = e => { if (large && e.ctrlKey) return; e.preventDefault(); if (enabled) zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -140, 140) * (e.ctrlKey ? 0.009 : 0.0016))); };
    let hover = null;                                // the mouse moved: what is under it is looked up once a frame
    function showHover() { if (!hover) return; const e = hover; hover = null; const hit = enabled ? pick(e.clientX, e.clientY) : null; canvas.style.cursor = hit && hit.kind !== 'floor' ? 'pointer' : ''; }

    const stickDown = e => { if (!enabled || (stickAt.id != null && !e.isPrimary)) return; stickAt.id = e.pointerId; try { stick.base.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } e.preventDefault(); stickMove(e); };
    const stickMove = e => {
      if (stickAt.id !== e.pointerId) return;
      const b = stick.base.getBoundingClientRect(), R = b.width / 2, x = (e.clientX - b.left - R) / (R * 0.82), y = (e.clientY - b.top - R) / (R * 0.82), d = Math.hypot(x, y), k = d < 0.14 ? 0 : 1 / Math.max(1, d);
      stickAt.x = x * k; stickAt.y = y * k; stick.knob.style.transform = `translate(${(x / Math.max(1, d) * R * 0.56).toFixed(1)}px,${(y / Math.max(1, d) * R * 0.56).toFixed(1)}px)`;
    };
    function stickOff(e) { if (e && e.pointerId !== stickAt.id) return; stickAt.id = null; stickAt.x = stickAt.y = 0; stick.knob.style.transform = ''; }
    const listeners = [
      [window, 'keydown', onKey], [window, 'keyup', offKey], [window, 'blur', away], [document, 'visibilitychange', hidden], [window, 'resize', () => resize()],
      [canvas, 'pointerdown', down], [canvas, 'pointermove', move], [canvas, 'pointerup', up], [canvas, 'pointercancel', up], [canvas, 'lostpointercapture', up], [canvas, 'wheel', wheel, { passive: false }],
      [stick.base, 'pointerdown', stickDown], [stick.base, 'pointermove', stickMove], [stick.base, 'pointerup', stickOff], [stick.base, 'pointercancel', stickOff], [stick.base, 'lostpointercapture', stickOff],
    ];
    if (lent) listeners.length = 0; for (const [el, type, fn, o] of listeners) el.addEventListener(type, fn, o);

    // ---- the page enlarged ----
    // Over the hall two fingers mean the camera's distance. Yet the page itself can be enlarged, on a card with small
    // words, and is still so when the card is closed: then the buttons are off the screen and the canvas is all there is.
    // Until it has its size again two fingers on the canvas (or on a trackpad: ctrl + wheel) are the browser's (.magnified,
    // css/hall.css), one finger goes on looking round, and once somebody is told how to get back, in the middle of what can
    // be seen.
    let large = false, told = false, tipTimer = 0;
    const tip = document.createElement('p'); tip.className = 'hall-unzoom'; tip.setAttribute('role', 'status'); stage.append(tip);
    function placeTip(eye) { tip.style.transform = `translate3d(${(eye.offsetLeft + eye.width / 2).toFixed(1)}px,${(eye.offsetTop + eye.height * 0.72).toFixed(1)}px,0) scale(${(eye.width / document.documentElement.clientWidth).toFixed(4)}) translate(-50%,-50%)`; }
    function sayHow(eye) {
      if (!large || told) return; if (!enabled || !stage.classList.contains('ready')) { tipTimer = setTimeout(sayHow, 500, eye); return; }      // a card is being read, or the hall is not here yet
      told = true; tip.textContent = tr('hallUnzoom'); placeTip(eye); tip.classList.add('on'); tipTimer = setTimeout(() => tip.classList.remove('on'), 6000);
    }
    const unwatch = lent || typeof watchMagnified !== 'function' ? () => {} : watchMagnified(stage, (on, eye) => {
      large = on;
      if (!on) { clearTimeout(tipTimer); tip.classList.remove('on'); } else if (!told) { clearTimeout(tipTimer); tipTimer = setTimeout(sayHow, 600, eye); } else placeTip(eye);
    });

    // ==================== the changing sky ====================
    // js/hall-sky-plan.js says what it is like; here everybody who draws something of it is told, once a frame, and its colour is
    // laid over what is no sky. The veil lies at the far end of space and is drawn where something is nearer than that:
    // nothing of the sky has left any depth. The numbers are the screen's own, as those of what it covers are by then.
    const UNVEILED = AT + 3;                       // the pictures on the easels: after the light of the lamps as well, which comes right behind the veil
    const veil = new THREE.Mesh(quad, keepAll(new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Vector3(1, 1, 1) } }, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'void main() { gl_Position = vec4(position.xy * 2., 1., 1.); }', fragmentShader: 'uniform vec3 tint; void main() { gl_FragColor = vec4(tint, 1.); }',
    })));
    veil.frustumCulled = veil.matrixAutoUpdate = false; veil.renderOrder = AT; veil.visible = false; veil.userData.still = { kind: 'veil' }; scene.add(veil); let warm = 2;
    // What belongs to a room under the open sky: rain and petals round the camera, the light of the lamps.
    function weather() {
      if (lent ? !p.room.drawn.sky : !H.sky || !H.sky.on(settings)) return;
      const make = (name, file) => { try { const o = file && file.create({ THREE, own, tools, reduced }); if (o) root.add(o.group); return o || null; } catch (e) { console.error('hall sky ' + name + ' error:', e); return null; } };
      p.sky = { air: make('air', H.skyAir), lamps: make('lamps', H.skyLamps), told: null };
    }
    function noWeather() { const k = p && p.sky; if (!k) return; p.sky = null; for (const o of [k.air, k.lamps]) if (o) try { o.dispose(); } catch (e) { console.error('hall sky error:', e); } }
    // All the lamps there are, whenever other houses have been built, other things stand in the yards (those come late, one after the
    // other) or the hall's front has come or gone, with the lamps in its arches (land.lampsNo).
    function lampsOf(sky, land, homes, tree, yards) {
      const mine = yards && yards.lamps ? yards.lamps() : null, held = world.folk && world.folk.length ? world.carried || null : null, now = [mine, homes && homes.lampsNo, land && land.lampsNo, world.lights, held]; if (sky.told && now.every((v, i) => v === sky.told[i])) return;
      sky.told = now; sky.lamps.set([land, homes, tree].flatMap(o => (o && o.lamps && o.lamps()) || []).concat(mine || [], world.lights || [], held || []));
    }
    const laid = [1, 1, 1];                         // the colour that is laid over it just now
    function changeSky(dt) {
      const s = world.sky = lent ? (p && p.room.drawn.sky) || null : H.sky && H.sky.on(settings) ? H.sky.at(settings) : null, out = !!p && p.room.kind === 'garden'; veil.visible = false; if (!s || !p) return;
      const { land, yards, sky } = p, homes = land && land.homes, tree = p.trunk && p.trunk.userData;
      if (out && !(land && land.sky)) { world.sky = null; return; }           // an older garden, whose sky stays blue: then no evening falls on its ground either
      // Before the wardrobe's mirror it is as light as ever: there one chooses colours.
      const k = 1 - smooth(rig.k); for (let i = 0; i < 3; i++) laid[i] = lerp(1, s.tint[i], k);
      // Whoever fails at it is asked no more: the hall goes on without.
      if (!p.mute) try { if (!out) { if (windows && windows.sky) windows.sky(s); if (p.beyond) p.beyond.sky(s); } else { if (land.sky) land.sky(s); if (homes && homes.lit) homes.lit(s.lamps, laid); if (tree && tree.lit) tree.lit(s.lamps, laid); } } catch (e) { console.error('hall sky error:', e); p.mute = true; }
      if (!out) return;
      if (sky) try {
        if (sky.lamps) { lampsOf(sky, land, homes, tree, yards); sky.lamps.update(dt, s); } if (sky.air) sky.air.update(dt, s, camera.position, rig.me);
      } catch (e) { console.error('hall sky error:', e); noWeather(); }
      // Drawn once at the start in any case, which changes nothing: so its shader is made while the room opens.
      veil.material.uniforms.tint.value.fromArray(laid); veil.visible = laid.some(v => v !== 1) || (warm > 0 && warm-- > 0);
    }

    // ==================== a photo ====================
    // Through js/hall-backdrop.js. What is changed here the hall's own next frame puts right again: it says each time what is to be seen.
    const AT_ONCE = 1000;                          // seconds: whatever comes or goes softly has come or gone
    world.photo = {
      get plan() { return p; }, get root() { return root; }, get windows() { return windows; }, gapTo, tools, pictures: () => coming, get hung() { return !uploads.length && !fading; }, labels: () => lettered, yard: i => (p && p.lots && yardOf(p.lots[i])) || null, gifts: () => given().flatMap(k => k.things),
      see(cam) {
        if (!p || !root) return; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, c = cam.position, s = world.sky; sunFor({ x: -e[8] / l, z: -e[10] / l });
        openSides(c, null, AT_ONCE); if (p.land) p.land.update(0, cam, null);
        if (s && p.sky) try { if (p.sky.lamps) { lampsOf(p.sky, p.land, p.land && p.land.homes, p.trunk && p.trunk.userData, p.yards); p.sky.lamps.update(lent ? AT_ONCE : 0, s); } if (p.sky.air) p.sky.air.update(0, s, c, null); } catch (x) { console.error('hall sky error:', x); noWeather(); }
      },
      full() { spare.full = true; spare.thin = spare.less = 0; },       // a photo is as fine on every phone
      back() {
        Object.assign(spare, { full: false, thin: pace.thin, less: pace.less }); if (!p || !root) return; const f = new THREE.Vector3(); camera.getWorldDirection(f); const l = Math.hypot(f.x, f.z) || 1; sunFor({ x: f.x / l, z: f.z / l }); openSides(camera.position, rig.me || { x: rig.x, z: rig.z }, AT_ONCE); if (p.land) p.land.update(0, camera, rig.me);
      },
      bare(draw) {
        const off = [], homes = p && p.land && p.land.homes, map = sheet && unnamed(), rough = flats.coarse;
        try {
          coarse(false);
          if (root) root.traverse(o => { if (o.userData.unseen && o.visible) { o.visible = false; off.push(o); } }); if (homes && homes.bare) homes.bare(true); if (map) sheet.mat.map = map;
          return draw();
        } finally { coarse(rough); for (const o of off) o.visible = true; if (homes && homes.bare) homes.bare(false); if (map && sheet) sheet.mat.map = sheet.map; }
      },
    };

    // ==================== every frame ====================
    function lighten(dt) {
      if (lent) return; for (const k of ['thin', 'less']) { const to = spare.full ? 0 : pace[k], by = to - spare[k]; if (by) spare[k] = Math.abs(by) <= dt / 1.6 ? to : spare[k] + Math.sign(by) * dt / 1.6; }
      coarse(spare.thin >= 1);
    }
    function update(dt) {
      lighten(dt); if (windows) windows.update(dt); changeSky(dt);
      if (p) { if (p.land) p.land.update(dt, camera, rig.me); if (p.drawn) try { p.drawn.update(dt, camera, rig.me); } catch (e) { console.error('hall drawings error:', e); p.drawn.dispose(); p.drawn = null; } updatePictures(dt); showHover(); }
    }
    // A telephone that cannot keep up gets a lighter hall, step by step: js/hall-pace.js. Only frames drawn while something
    // moves count (a quiet hall is drawn at half pace on purpose).
    const walking = () => { const w = walk(); return Math.abs(w.x) + Math.abs(w.z) > 0.05; };
    function render() { const px = pace.pixels; if (pace.frame(performance.now(), (moving() || walking()) && !fading) && pace.pixels !== px) resize(); renderer.render(scene, camera); }
    function resize() {
      if (lent) return; const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight), was = base().dist;
      renderer.setPixelRatio(Math.min(pace.pixels, devicePixelRatio || 1, pace.pixels < 1 ? 9 : roomy())); renderer.setSize(w, h, false);
      high = h; camera.aspect = w / h; camera.fov = base().fov; camera.updateProjectionMatrix();
      const k = base().dist / was; if (k !== 1) { rig.want *= k; rig.dist *= k; } reach();
      if (p) renderer.render(scene, camera);         // the canvas was wiped by its new size
    }
    function dispose() {
      gone = true; opening++; for (const [el, type, fn, o] of listeners) el.removeEventListener(type, fn, o);
      unwatch(); clearTimeout(tipTimer); tip.remove(); close(); if (windows) windows.dispose(); for (const x of [veil.material, ...kept.values(), ...(lent ? [] : [flat, quad, shadowMat, planks, softMat, touch.map, touch, block])]) x.dispose(); if (lent) return; inUse.delete(renderer); renderer.dispose();
    }

    resize();
    if (H.isLocal) world.debug = { rig, get plan() { return p; }, pace, spare };       // for trying things out on one's own computer
    return world;
  }
})(window.Hall);
