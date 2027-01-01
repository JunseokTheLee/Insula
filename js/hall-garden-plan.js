// Hall.gardenPlan — "Our Garden" (우리의 정원), the open-air part of the hall
// (2026-12-24): its ground plan as plain numbers, and the agreement every
// garden file keeps to. Needs hall-core.js. No three.js, no drawing.
//
// WHAT THE GARDEN IS. Looking at artworks fills my doll with their colours —
// five different ones, five seconds each. Full, it may walk out into the garden
// that everybody shares, and pour the paint out: on a free spot a seedling
// comes up, a plant of mine grows by one step. The doll is cream again, and
// the artworks stay with the plant: tap it and see them.
//   Artists create the mosaic. Visitors grow the garden.
//   Every tree belongs to someone. Its shade belongs to everyone.
// Everything begins with looking at art. No levels, ranks, shop, missions,
// wilting or pushes; nobody else can touch my plant.
//
// THE ROOMS. The garden is made of zones, each a room of the hall like any
// other (own live channel, same walking, benches, snacks):
//   { id: 'garden' | 'garden-2' | …, kind: 'garden', n: 1, 2, …, title, artist: null, works: [] }
// All zones have the ground plan below. The next one opens when the last is
// four fifths full, or its flower beds are (the database decides). They are offered only while the
// site option gardenEnabled is on; without it nothing of the hall changes.
//
// WHO DOES WHAT (one file, one job; all on window.Hall, called only as said here)
//   Hall.gardenPlan   hall-garden-plan.js     this
//   Hall.gardenData   hall-garden-data.js     paint, plants, cards: the RPCs of supabase/updates/0063_garden.sql
//   Hall.gardenLand   hall-garden-land.js     ground, paths, walls, sea, benches; the gate in the main room
//   Hall.plantKinds   hall-plants-flowers.js, hall-plants-bushes.js, hall-plants-trees.js     what each kind looks like
//   Hall.plants       hall-plants.js          draws every plant of a zone: growing, wind, few draw calls
//   Hall.gardenHomes  hall-garden-homes.js    the little houses of the lane, whose they are, and its two signs (THE LANE, below)
//   Hall.gardenEasels hall-garden-easels.js   two pictures out of artists' rooms, on easels beside those rooms' doors
//   Hall.gardenProps  hall-garden-props.js    the bench and the wooden sign below a grown big tree
//   Hall.gardenLife   hall-garden-life.js     butterflies, birds, petals, light
//   Hall.gardenFlower hall-garden-flower.js   a flower I have grown, worn on the head
//   Hall.gardenPads   hall-garden-pads.js     the five pads one steps on to play a mini game, and the game over the garden
//   Hall.xmas         hall-xmas.js            the tree in the middle of the first zone, at Christmas only
//   Hall.gardenUi     hall-garden-ui.js       the watering-can button, plant card, "my plants"; css/hall-garden.css
//   Hall.gardenMap    hall-garden-map.js      the map of my plants, and which of them to go to
//   Hall.fruits       hall-garden-fruits.js   the fruits my grown plants bear, and how many I have; its functions are listed there
//   Hall.gardenRing   hall-garden-ring.js     what my paint leaves round a grown plant: wild flowers, pebbles, a bird house
//   the doll (paint in waves, watering can)   hall-doll.js        the visitor's clicks and all joins   hall.js
//
// SHAPES
//   Site     gardenPlan.site(zone): { village, hall, W, D, WIDE, PATHS, ROUNDS, BEDS, GATES, PLOTS }: the garden's (with the ways to the two shops, while they are open), or a village's
//   Plot     { n, size, x, z }     a place to plant; n: 1…, size: 'flower' | 'bush' | 'tree' | 'big'. Where a plant stands is
//            read from here by its plot's number, never from the database, so that a plot can be moved (LIST, below)
//   Plant    { id, zone, plot, kind, stage, max, colors: ['#rrggbb', …], seed, mine, owner: { id, name }, count }
//            at: [u, d] as well, in a yard whose owner has moved its spot. WHERE A PLANT STANDS: gardenPlan.at(plant), never plot(plant.plot)
//            stage 1 = seedling … max = grown. colors: what was poured over it, oldest first, at most 14.
//            seed: a whole number, the same for everybody. count: how many different artworks are in it.
//            owner.name is null when the owner must not be shown (blocked, or no name).
//            tended, posies: see TENDING below; 0 and [] before updates/0076_garden_tend.sql
//   Paint    { works: [ids], colors: ['#rrggbb', …], need, seconds, full, charge }     charge: the ticket of this filling
//   KINDS below: key → { size, hues }. The database has the same list (0063_garden.sql).
//
// TENDING (2026-12-25, updates/0076_garden_tend.sql, site option gardenTendEnabled). A grown plant of mine takes paint at
// any time: with fruit on it or without, today's basket full or not. Something always stays:
//   plant.posies   ['rrggbb.rrggbb', …]   small wild flowers at its foot, petals.centre in two colours of the pictures of
//                  that very filling; at most POSIES = 12, place by place round the plant. Pour number t (t = 1, 2, …) is
//                  the flower in place (t - 1) % 12: from the thirteenth on the oldest one blooms anew in today's colours
//   plant.tended   how often it has been given paint since it was grown. What it adds up to is seen, never called a level:
//                  TENDED = { stones: 3, butterfly: 12, house: 20, petals: 35 }: a ring of pebbles; the bed is full and a
//                  butterfly stays; a small bird house with a bird; now and then petals drift down
//   And from the first step on, before it is grown: grass and small flowers round it, with every pour further out, thicker and a little taller
//                  (2026-12-31). LUSH = { start: 2, cover: 20, full: 35 }: when it is grown there is as much as after `start` pours; `cover`
//                  pours later the earth round it is no longer to be seen, half way to the next plants and to the edge of the bed; until
//                  `full` it becomes thicker still. By stage, tended and seed alone, nothing is stored for it
//   If it has been picked bare, it bears again at once as well (0072), whether or not I may still pick today.
//   …water() then answers gave: 'plant' (a new one) | 'step' (it grew) | 'fruits' (bears again, and a flower) | 'posy' (a
//   flower); 'ripe' and 'grown' are no longer answered while the option is on. With it off all is as in 0072.
//   Hall.gardenRing.create({ THREE, reduced, slow, land }) → ring    root · set([Plant], spots) (all of the zone; spots as from
//            plants.spots()) · add(plant) (its newest flower comes up, and whatever the count has just reached; a few
//            butterflies come and circle) · update(dt, { camera, wall: ms }) · dispose()
//            The same for everybody from id, seed, tended and posies alone. Four draw calls at most for the whole zone
//   Hall.gardenRing.next(tended) → { what: 'stones' | 'butterfly' | 'house' | 'petals', left } | null, for the plant card
//
// POTS (2026-12-27, updates/0113_garden_pots.sql, site option gardenPots). A plant of mine, seedling or grown, can be lifted
// into a pot: from its card, after one more question. Its place is free at once, for me (a bench in my yard) or in the garden
// for anybody; the plant waits in my box, at most gardenPotsMax of them. Out of it I plant it again on a free place of its
// size, in the garden or in my own yard, without paint; or away with it for good, asked once more, from the box only.
// It stays what it was. In a pot it bears nothing and takes no paint; planted again its fruit begins to ripen anew, and what
// hung on it is lost: nothing is ever won by it. Nobody can lift another's plant.
//   Hall.gardenPots   hall-garden-pots.js     the box: what is in it, where it can go, away with it
//   In my hand it is a little pot instead of the watering can, never both; only places where it fits show themselves.
//   js/hall-garden.js has the way from the one to the other: lift, carry, set down. Others hear of either with one message,
//   { type: 'pot', zone, plot, plant }: where it has happened, and which plant to ask the database about.
//
// THE WAY TO THE ARTISTS' ROOMS (2026-12-26; what it is for: js/hall-core.js, the part of the same name). In the first
// zone only. The two arches beside the hall's door lead straight into two artists' rooms, and on the far side of each,
// before the hall's front, stands an easel with a picture out of the very room behind that arch. Coming out one has the
// whole garden open before one; the pictures are there for whoever turns round. Of whom and which is the same for
// everybody, from the rooms and the hour alone:
//   Hall.gardenPlan.artists(rooms, turn) -> [Room], two at most: those whose turn comes next after the two whose doors stand
//            in the main room's far wall. With three artists the second is one of those two again, with two it is they
//   Hall.gardenPlan.lead(room, turn, day) -> Work, or null: a random one of the room's, but not the one on its easel in a main
//            room on that day (Hall.leadOf), unless there is no other
//            turn, day: Hall.turn() and Hall.today() if left out
//   world.doors       has those two as well, side: true: whoever went into the artist's room from here comes out before the same arch (js/hall.js), and
//            whoever comes into the garden from anywhere begins before the hall's own door
//   world.arts        the two pictures, in the shape of those indoors, lead: the id of the artist's room
//
// THE LANE (2026-12-26). On the garden's left side a path of its own leaves the round one, passes my own big tree with the
// little door and then three small houses, and comes back to the round path. Each house is the atelier of a real neighbour,
// open to visitors at this moment: one walks in through its door, without any list. At the end a sign leads to all the
// others (atelier.village()). In the first zone only, and only while there is a village:
//   Hall.gardenPlan.lane(settings, zone) -> LANE or null      asks nobody; the same for everybody
//   LANE     { mine, homes: [Home, Home, Home], fork, more }   where things stand, as plain numbers, never changed while the page is open
//            mine   { x, z, r, yaw, stand }   my big tree: hall-atelier-room.js builds it, there whenever I have an atelier, lane or not
//            Home   { x, z, r, yaw, stand }      r: round (x, z) all of its walls, steps and pots lie within it: that circle is what
//                   one walks round. The eaves reach 1.4 at most, the roof 2.6 high. The door is in the middle of the front, r - 0.06 before
//                   (x, z). yaw: the way one looks when going in, as for every door; a model that faces +z is turned by rotation.y = yaw
//                   stand: where one is who has come out of it, and which way one looks (along the lane, the house not before the camera)
//            fork, more  { x, z, r, yaw, stand }   the two signs, at most 1.4 high: where the lane begins; where it ends. yaw as above
// WHO LIVES THERE is only known when the network has answered, and differs from visitor to visitor. Nothing waits for it,
// and nothing but lights and names depends on it: the houses stand there from the first moment, dark and without a name,
// and everybody walks round them (blocks, the cats' places, the way to a spot are the same for all).
//   world.homes            [{ i, x, z, r, yaw, stand, person }]   [] where there is no lane. person: { id, name } or null = dark, its door leads nowhere
//   world.setHomes(list)   list[i]: { id, name, … } or null for each place; may be called at any time, any number of times: a house I am walking to or stand
//                          before keeps its owner until I am away from it (homes[i].person is who is there now). A house with
//                          somebody in it gets a door in world.doors: { id: 'atelier-<owner>', side: true, home: i, stand, … }, and hall.js does the
//                          rest: walking up to it knocks, coming out one stands before the same house
//                          Others have their turn every ten minutes, by the clock, the same for everybody
//   world.setInside(list, mine)   whether somebody is in there now, in each house and in my own atelier: door.inside, and homes.inside.
//                          Never who or how many (js/hall-lane-people.js). Forgotten with every new owner, said again by the lane
//   world.sign             LANE.more or null · world.pick() also answers { kind: 'sign', sign } and { kind: 'home', home } (a dark one)
//   Hall.gardenHomes.build({ THREE, tools, root, lane, reduced }) -> homes    used by hall-garden-land.js only; made with tools.own, freed with the room
//        homes.set(list)          as world.setHomes: lights, names. Is called again after every build with what was last set
//        homes.update(eye, me, dt)   one that stands between the camera and my doll gives way · homes.busy: something is still moving
//        Four draw calls at most for all of it, nothing made after build() but the letters on the plates. The shadows on the ground are the land's
//   Hall.gardenHomes.create(h) -> lane      in hall.js: finds the neighbours, calls world.setHomes, has the sign's button
//        lane.tap(hit) -> bool · lane.offer(rest) -> bool · lane.enter(room) after every change of room
//        lane.gone(ownerId)       nobody opened (closed meanwhile; not when the network failed): that house goes dark, or somebody else moves in later; no reason is given
//
// THE FUNCTIONS
//   Hall.gardenData.load()                 { ok, paint, first, flower }   ok: the garden's tables answer.
//                     first: I have no plant yet. flower: what I wear, 'kind.rrggbb.rrggbb', or null. A guest has a
//                     paint kept in the browser and ok: true, signedIn: false
//   …zone(n)          { ok, zones, plants: [Plant] }   zones: how many are open. For guests, too
//   …collect(workId, colors)               { ok, paint, reason }   an artwork has been looked at long enough
//   …water({ zone, plot, plantId })        { ok, plant, reason, paint, first }   plantId null: plant on that plot; the
//                     paint is only gone when ok. Safe to call again after a lost answer: never waters twice
//                     reason: 'signin' | 'paint' | 'taken' | 'notmine' | 'grown' | 'place' | 'off' | 'error'
//   …card(plantId)    { ok, plant, works: [ids] }   newest first, only works that may be seen right now
//   …plant(plantId)   Plant | null         one plant anew (somebody has just watered it)
//   …mine()           [{ id, zone, plot, kind, stage, max }]
//   …wear(plantId | null)                  { ok, flower, reason }
//   …rooms(n)         [Room]               the first n zones as rooms, titles in the page's language
//   Hall.gardenLand.build({ THREE, room, rooms, scene, renderer, tools, reduced }) → land    used by hall-world.js only
//   world.openRoom(gardenRoom, …)          works like every other room: spawn, seats, doors, settle, route, pick, follow
//   world.setPlants([Plant])               tells the room which plants stand there: trunks are walked round, a grown big
//                     tree gets its bench (three seats more in world.seats, ids 't<plot>0'…) and its sign
//   world.pick() also answers { kind: 'plant', plant } and, on open ground, { kind: 'floor', x, z }
//   Hall.plantKinds[key] = { size, build(ctx) → { height, radius, bloom?, perches? }, head(ctx) }
//            ctx  { THREE, s, k, stage, max, colors, r, fine }     s: Hall.sculpt(THREE) to put the shapes into, standing on
//                 y 0 round (0, 0); k = (stage - 1) / (max - 1), 0 seedling … 1 grown: decide by k, never by stage, the
//                 number of steps can be changed; r: a seeded random() 0…1, call it in the same order for the same plant;
//                 fine: false = seen from afar or a slow phone, use about a third of the triangles
//            At k 0 every kind of one size looks like the same kind of seedling: what it will be is a surprise.
//            bloom { x, y, z, r }: where the main flower is; perches [{ x, y, z }]: where a bird may sit
//            head(ctx): only the flower itself, 0.16 across, facing +z round (0, 0, 0): to be worn. Flowers and bushes only
//            Triangles, grown and fine: flower 700, big flower 1,100, bush 2,600, small tree 3,600, big tree 6,500
//   Hall.plants.create({ THREE, reduced, slow }) → plants     root · set([Plant]) · grow(plant, { pour }) → Promise (the new
//            step comes up in 1.6 s) · shine(ids, seconds) · update(dt, { me, camera }) · pick(origin, direction) → { plant, t } ·
//            spots() → [{ plant, bloom, perches }] in the world, grown ones only · of(id) → { x, z, height } · dispose()
//   Hall.gardenProps.bench(THREE, seed), .sign(THREE, { line1, line2 }) → Object3D, front toward +z; seats at Hall.SEAT_Y
//   Hall.gardenLife.create({ THREE, reduced }) → life     root · set(spots) · burst({ x, y, z, colors, kind: 'bloom' | 'grow' }) ·
//            onSound = (name, x, z) => {} · update(dt, { camera, wall: ms }) · dispose()
//   Hall.gardenFlower.build(THREE, 'kind.rrggbb.rrggbb') → Object3D on the doll's head, round Hall.RIG.head's centre · clean(text)
//            → the same text or null (what other browsers send is checked with this) · of(plant) → text
//   doll.setPaint({ colors, of } | null)   the colours stand in the body in waves, `of` = how many colours are full; null: as before
//   doll.play('water', { colors, seconds, onPour })   can in both hands, leans over, pours · doll.play('cheer') · doll.can(on)
//   Look.flower       'kind.rrggbb.rrggbb' or null: part of the look, live for everybody
//   Hall.gardenUi.create({ root, onCan, onFind, onWork, picture }) → ui     can(state | null) · find(on) · card(data | null) ·
//            pointer({ x, y, angle } | null) · isOpen · onClose
//   Hall.net act      { type: 'water', zone, plot, plant: id | null, colors }     somebody pours; what grew is read with plant(id)
//
// SITE OPTIONS (js/common.js, admin page)
//   gardenEnabled false · gardenSeconds 5 · gardenWorks 5 · gardenStepsSmall 2 · gardenStepsLarge 3 · gardenStepsBush 4 ·
//   gardenStepsTree 5 · gardenStepsBig 7 · gardenBenchGap 6 (metres between two benches below trees) ·
//   gardenFruitEnabled false · gardenFruitRefill false · gardenFruitHours 24 · gardenFruitDaily 40 · gardenTendEnabled false · gardenFruitGiftDaily 10
//
// Development: /ko/hall?mock&garden   a garden in memory; &garden=full  every plot planted, all kinds and steps
"use strict";
(function (H) {
  // Metres; the hall lies behind the near side (z = +D/2), the sea beyond the far one.
  const W = 36, D = 32;
  // Middle lines of the paths, WIDE across; each a smooth curve through its points.
  const WIDE = 1.7, PATHS = [
    [[0, 16], [0, 11], [-0.9, 5.4], [0, 0]],
    [[0, 0], [0.9, -5.4], [0, -12]],
    [[0, 8.6], [-6.6, 7.6], [-11.2, 1.2], [-8, -6.4], [0.7, -7.4]],
    [[0, 8.6], [6.8, 7.2], [11.4, 0.4], [8.4, -6.6], [0.7, -7.4]],
    [[11.4, 0.4], [18, 0]],
    [[-11.2, 1.2], [-18, 1]],
    [[-7.3, 7.25], [-10.2, 7.0], [-12.9, 6.4], [-14.15, 3.4], [-14.05, -1.4], [-12.6, -4.3], [-9.4, -4.9]],      // the lane; new ones at the end: hall-garden-land.js knows the others by their place in the list
  ];
  const ROUNDS = [{ x: 0, z: 0, r: 2.7 }, { x: 0, z: -12, r: 1.9 }];       // two round places: the middle, and where one looks at the sea
  // Beds of open earth, oval: every 'flower' plot lies in one of them.
  const BEDS = [{ x: -7.66, z: 3.31 }, { x: -10.05, z: -8.13 }, { x: 7.44, z: -4.27 }, { x: 13.5, z: -2.89 }, { x: 6.4, z: 10.08 }, { x: 6.11, z: 4.35 }, { x: -3.17, z: -9.7 }], BED = { rx: 2.05, rz: 1.9 };
  // Ways out: to the hall, and to the zones before and after this one.
  const GATES = { hall: { x: 0, z: D / 2 }, next: { x: W / 2, z: 0 }, back: { x: -W / 2, z: 1 } };
  // The paved place before the hall, from arch to arch: half its width, where it begins, how round its corners are; and how
  // far outside it a spot is, in metres (below 0 on it).
  const YARD = Object.freeze({ x: 7.5, z: 12.75, r: 1.3 });
  const offYard = (x, z) => { const a = Math.abs(x) - YARD.x + YARD.r, b = YARD.z + YARD.r - z; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - YARD.r; };
  // The two easels, before the hall's front beyond the arch of the same artist, turned a little toward the middle: none of
  // them reaches over the way into its arch. yaw: the way one looks at the picture. r: how thick it is to walk round;
  // out, aside: where one stands to look, that far before it and that far toward the arch, so that my doll does not hide it.
  const EASELS = [{ x: -7.2, z: 14.9, yaw: -Math.PI + 0.12 }, { x: 7.2, z: 14.9, yaw: Math.PI - 0.12 }].map(Object.freeze), EASEL = Object.freeze({ r: 0.42, out: 1.6, aside: 1.15 });
  const standAt = ({ x, z, yaw }) => { const c = Math.cos(yaw), s = Math.sin(yaw), u = -Math.sign(x * c) * EASEL.aside; return { x: x + s * EASEL.out + c * u, z: z + c * EASEL.out - s * u, yaw }; };
  // THE LANE, above. From wall to wall three metres and more, each house turned a little another way, all of them clear of whatever can grow.
  const LANE = Object.freeze({
    mine: Object.freeze({ x: -10.3, z: 11.3, r: 0.92, yaw: 1.95, stand: { x: -7.19, z: 11.14, yaw: -0.59 } }),
    homes: Object.freeze([
      { x: -15.4, z: 10.3, r: 1.15, yaw: 2.39, stand: { x: -13.15, z: 6.44, yaw: -1.15 } },
      { x: -16.6, z: 4.75, r: 1.15, yaw: 1.28, stand: { x: -13.27, z: 6, yaw: -1.16 } },
      { x: -16.35, z: -2.8, r: 1.15, yaw: 0.92, stand: { x: -14.14, z: -0.17, yaw: -1.62 } },
    ].map(Object.freeze)),
    fork: Object.freeze({ x: -10.15, z: 5.7, r: 0.16, yaw: 1.29, stand: { x: -8.9, z: 6.6, yaw: 0.95 } }),
    more: Object.freeze({ x: -14.4, z: -5, r: 0.2, yaw: 0.22, stand: { x: -13.65, z: -4.15, yaw: 0.72 } }),
  });
  // The three houses and both signs were taken out of the garden again (2026-12-26): the neighbours live in the
  // ateliers' village (js/hall-village-plan.js). What is left of the lane here is its path and my own tree (LANE.mine).
  const lane = () => null;
  // Where something can be planted. The numbers (n = place in this list, from 1) are in the database, and somebody's plant
  // is on them: never reorder, resize or remove one, only add at the end — there and here (tools/garden-plots.js writes the
  // SQL from this list). One may be moved: its plant goes along. The database keeps a copy of x and z that nothing reads;
  // it is told in a new file all the same (4, 10 and 13, moved on 2026-12-26 out of the view of whoever comes in:
  // supabase/updates/0081_garden_plots_moved.sql; 3, 20 and 21 on the same day out of the way of the lane: 0092_garden_plots_lane.sql; 1, the great tree by the middle, two metres further out: 0094_garden_tree_moved.sql). What stands between x -6 and 6, z 7 and 12.7 is in the way of that view.
  const LIST = [
    ['big', -7.3, -0.2], ['big', 13.2, -11.2], ['big', -12.5, -12.6], ['tree', 6, -0.2], ['tree', 8.16, -10.54], ['tree', -6.81, -10.05],
    ['tree', 12.32, 7.65], ['tree', 15.93, 2.33], ['tree', -12.32, -6.23], ['tree', -11.8, 5.2], ['tree', -7.23, -4.85], ['bush', 9.81, 8.27],
    ['bush', 10.6, 12.4], ['bush', 3, -5.09], ['bush', 12.78, 3.6], ['bush', 4.85, -9.71], ['bush', 8.98, 0.73], ['bush', -8.27, 8.68],
    ['bush', -3.38, -5.37], ['bush', -16.5, -6.3], ['bush', -14.9, -8.5], ['flower', -7.4, 4.55], ['flower', -8.39, 3.64], ['flower', -7.83, 2.03],
    ['flower', -6.96, 3.22], ['flower', -8.68, 2.5], ['flower', -6.61, 2.37], ['flower', -6.31, 3.93], ['flower', -9.26, -7.3], ['flower', -11.2, -7.94],
    ['flower', -8.93, -8.79], ['flower', -11.26, -9.05], ['flower', -10.29, -8.09], ['flower', -10.36, -9.07], ['flower', -10.14, -7.1], ['flower', 7.98, -3.55],
    ['flower', 7.05, -5.3], ['flower', 6.18, -4.95], ['flower', 8.13, -5.05], ['flower', 7.21, -3.1], ['flower', 6.53, -4.1], ['flower', 8.88, -3.74],
    ['flower', 14.35, -3.56], ['flower', 12.58, -2.65], ['flower', 13, -1.6], ['flower', 13.4, -3.47], ['flower', 14.32, -1.74], ['flower', 14.97, -2.76],
    ['flower', 13.68, -2.57], ['flower', 5.53, 10.24], ['flower', 7.21, 9.34], ['flower', 5, 9.47], ['flower', 6.83, 11.21], ['flower', 7.72, 10.89],
    ['flower', 6.86, 10.21], ['flower', 5.52, 11.26], ['flower', 5.94, 4.52], ['flower', 6.8, 3.5], ['flower', 7.52, 4.28], ['flower', 5.35, 5.2],
    ['flower', 6.16, 5.62], ['flower', 5.24, 3.31], ['flower', 7.03, 5.08], ['flower', -2.34, -8.93], ['flower', -4.76, -9.73], ['flower', -3.58, -9.43],
    ['flower', -2.07, -9.8], ['flower', -3.97, -10.57], ['flower', -3, -10.34], ['flower', -4.32, -8.84],
  ];
  const PLOTS = LIST.map(([size, x, z], i) => Object.freeze({ n: i + 1, size, x, z }));
  // How much room a grown plant takes: its crown, and the part nobody can walk through.
  const ROOM = { flower: { crown: 0.4, block: 0 }, bush: { crown: 0.9, block: 0.55 }, tree: { crown: 1.5, block: 0.24 }, big: { crown: 3.2, block: 0.5 } };

  // The five pads the mini games are played on (js/hall-garden-pads.js), in the first zone only, gathered round the
  // middle of the garden, none further than some five metres from it (the user's wish, 2026-12-26; for a day they lay all along the paths):
  // two on this side, one by the bench, two beyond. None in the view kept free before the hall (above). The easiest game is met first, the hardest last. Clear of every crown that can grow, of every seat and of the cats' places. yaw: the way to the toy that stands behind the pad and says which game it is; that one is solid.
  const PADS = [
    { key: 'match', x: 1.3, z: 4.7, yaw: -0.15 }, { key: 'swap', x: -2.5, z: 4.4, yaw: 0.2 }, { key: 'bubble', x: 2.5, z: 2.45, yaw: -0.45 },
    { key: 'brick', x: -2.6, z: -2.5, yaw: 0.35 }, { key: 'land', x: 2.35, z: -2.95, yaw: -0.3 },
  ].map(Object.freeze), PAD = { r: 0.62, toy: 0.84, block: 0.17 };
  // Those that are there: none where the site options have switched the game off (the same rule as Mini.on, js/mini-core.js).
  const pads = (s, zone) => (zone !== 1 || s.miniGamesEnabled === false ? [] : PADS.filter(p => s[`mini${p.key[0].toUpperCase() + p.key.slice(1)}Enabled`] !== false).map(p => ({ ...p })));

  // THE LITTLE WORKSHOP (js/hall-workshop-plan.js), in the first zone only: the middle of its ground, how it is turned (as three.js turns
  // things: 0 looks at the hall; c and s are that angle's cosine and sine), how wide and deep it is, and the places that belong to it:
  // the table's top, where its keeper stands behind that, where it goes in and out at the back, where somebody stands who has come to make
  // something. at(u, d): a point of its own ground, u to the side and d toward its front.
  const SHOP = (() => {
    const W0 = H.workshopPlan; if (!W0 || !W0.PLACE) return null; const { zone, x, z, w, d, toward } = W0.PLACE, turn = Math.atan2(toward.x - x, toward.z - z), c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => ({ x: x + c * u + s * v, z: z - s * u + c * v });
    return Object.freeze({ zone, x, z, w: 2 * w, d: 2 * d, c, s, turn, tall: W0.TALL, at, table: Object.freeze({ ...at(0, 0.3), y: 0.46 }), keeper: Object.freeze({ ...at(0, -0.36), yaw: turn + Math.PI }), back: Object.freeze(at(0, -d - 0.5)), stand: Object.freeze({ ...at(0, d + 0.42), yaw: turn }) });
  })();
  // The workshop, if it stands in that zone just now; otherwise null.
  const shop = (settings, zone) => (SHOP && zone === SHOP.zone && H.workshopPlan.on(settings) && H.workshopTent && H.workshopTent.build ? SHOP : null);

  // THE SHOPS (js/hall-shops-plan.js): one by the sea in the first zone, one in every village; without a village both by the sea. A paved way leads to each,
  // with a small round place before the counter. None of it is in PATHS and ROUNDS, which are the ground without them: site(zone) has it while they are open,
  // at the end of its lists. openStalls(settings, town) says so, before anybody asks for a ground (hall-garden-land.js, stalls); town: there are villages.
  let trading = false, inTown = false; const openStalls = (settings, town = !!(H.gardenData && H.gardenData.hasLots && H.gardenData.hasLots(settings))) => { trading = !!(H.shopsPlan && H.shopsPlan.on(settings) && H.shopStalls && H.shopStalls.build); inTown = town; return trading; };
  const stalls = zone => (trading ? H.shopsPlan.at(zone, inTown) : []);

  // What can come up on a plot of each size. 'flower' plots take small and large flowers; a visitor's very first plant
  // is always a small one. hues: the colours that call for it, in degrees; [] = many colours at once.
  const KINDS = {
    daisy: { size: 'small', hues: [45, 330] }, dandelion: { size: 'small', hues: [50] }, violet: { size: 'small', hues: [270] }, clover: { size: 'small', hues: [120] }, forgetmenot: { size: 'small', hues: [215] },
    tulip: { size: 'large', hues: [340, 0] }, sunflower: { size: 'large', hues: [48] }, poppy: { size: 'large', hues: [15] }, lavender: { size: 'large', hues: [265] },
    hydrangea: { size: 'bush', hues: [220, 250] }, rose: { size: 'bush', hues: [350] }, camellia: { size: 'bush', hues: [330, 5] },
    tangerine: { size: 'tree', hues: [28] }, apple: { size: 'tree', hues: [0, 110] }, lemon: { size: 'tree', hues: [55] }, camelliatree: { size: 'tree', hues: [345] },
    cherry: { size: 'big', hues: [335] }, zelkova: { size: 'big', hues: [110] }, blossom: { size: 'big', hues: [40, 300] }, rainbow: { size: 'big', hues: [] },
  };
  const ON = { small: 'flower', large: 'flower', bush: 'bush', tree: 'tree', big: 'big' };       // which plots a kind's size grows on

  // A smooth curve through points, eight steps between two of them.
  function curve(points, steps = 8) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i - 1] || points[i], b = points[i], c = points[i + 1], d = points[i + 2] || c;
      for (let k = 0; k < steps; k++) { const t = k / steps, at = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push({ x: at(0), z: at(1) }); }
    }
    const z = points[points.length - 1]; out.push({ x: z[0], z: z[1] }); return out;
  }
  // The free plot nearest to a place, or null when none is within reach. taken: Set of numbers. flowerOnly: my first plant. from: the plots there are, here the garden's.
  function nearest(x, z, taken, { reach = 2.2, flowerOnly = false, from = PLOTS } = {}) {
    let best = null, least = reach;
    for (const q of from) { if (taken.has(q.n) || (flowerOnly && q.size !== 'flower')) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < least) { least = d; best = q; } }
    return best;
  }
  // A zone's number out of its room's id, or 0.
  // The zones above 100 are the ateliers' villages (js/hall-village-plan.js), with plots, paths and ground of their own.
  const zoneOf = id => { const m = /^(garden|village)(?:-([2-9]|[1-9]\d))?$/.exec(String(id)); return m ? Number(m[2] || 1) + (m[1] === 'village' ? 100 : 0) : 0; };
  const isVillage = zone => zone > 100, roomId = n => { const name = isVillage(n) ? 'village' : 'garden', k = n % 100; return k > 1 ? `${name}-${k}` : name; };
  const plot = n => (n > 100 ? (H.village ? H.village.plot(n) : null) : PLOTS[n - 1] || null);
  // Where a plant stands: in a yard its owner may have moved its spot (js/hall-village-plan.js, A SPOT CAN BE MOVED). Never ask plot() for a plant that is there.
  const at = plant => (!plant ? null : plant.at && plant.plot > 100 && H.village && H.village.placedAt ? H.village.placedAt(plant.plot, plant.at) : plot(plant.plot));
  const OURS = Object.freeze({ village: false, hall: true, W, D, WIDE, PATHS, ROUNDS, BEDS, GATES, PLOTS });
  // sold: the shops that stand in it ([]: none), as it is on this page if nothing is said. The same object for the same ground.
  const withShops = new Map(), site = (zone, sold = stalls(zone)) => {
    const own = isVillage(zone) && H.village ? H.village.site : OURS; if (!sold.length) return own; const key = `${own.village ? 'town' : 'garden'} ${sold.map(q => q.kind)}`;
    if (!withShops.has(key)) withShops.set(key, Object.freeze({ ...own, PATHS: [...own.PATHS, ...sold.map(q => q.way)], ROUNDS: [...own.ROUNDS, ...sold.map(q => q.round)] })); return withShops.get(key);
  };

  // Whose rooms one gets into from here, and what shows them (THE WAY TO THE ARTISTS' ROOMS, above).
  // (While a new version arrives, an older hall-core.js may still be the one that answers: then the arches stay as they were.)
  const now = () => (H.turn ? H.turn() : 0);
  function artists(rooms, turn = now()) {
    const all = H.turn && H.artistRooms ? H.artistRooms(rooms, turn) : [], main = rooms.find(r => r.kind === 'main'); if (all.length < 3) return all;
    const front = (main && H.world && H.world.doorsOf ? H.world.doorsOf(main, rooms, turn).filter(r => r.kind === 'artist') : all).slice(0, 2), next = all.filter(r => !front.includes(r));
    return [...next, ...front].slice(0, 2);
  }
  function lead(room, turn = now(), day = H.today()) {
    const hung = H.leadOf(room, day), free = room.works.filter(w => w !== hung), list = free.length ? free : room.works;
    return list.length ? list[Math.floor(H.util.rng(H.util.hash(`${room.id}|${day}|${turn}`))() * list.length)] : null;
  }

  const POSIES = 12, TENDED = Object.freeze({ stones: 3, butterfly: 12, house: 20, petals: 35 }), LUSH = Object.freeze({ start: 2, cover: 20, full: 35 });      // TENDING, above
  H.gardenPlan = Object.freeze({ POSIES, TENDED, LUSH, W, D, WIDE, PATHS, ROUNDS, BEDS, BED, GATES, YARD, offYard, EASELS, EASEL, LANE, lane, standAt, artists, lead, PLOTS, ROOM, PADS, PAD, pads, SHOP, shop, openStalls, stalls, KINDS, ON, curve, nearest, zoneOf, roomId, isVillage, site, plot, at });
})(window.Hall);
