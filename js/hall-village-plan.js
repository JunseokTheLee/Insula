// Hall.village — the ateliers' village (아뜰리에 마을, 2026-12-26): a place of its
// own beyond the garden's left gate. Every member has one lot there that never
// changes: a small house, whose door is their atelier's, and before it a little
// garden of their own (개인 정원) that only they plant and look after. Everybody
// sees the same house in the same place. This file is the contract between the
// files below, and plain numbers: it draws nothing and asks nobody. Needs
// hall-core.js and hall-garden-plan.js, and is loaded right after the latter.
//
// WHO DOES WHAT
//   Hall.village        hall-village-plan.js    where the lots, houses, fences, plots and paths are (this file)
//   Hall.gardenLand     hall-garden-land.js     the ground, the walls, the gates: for the garden and for the village, from site(zone)
//   Hall.villageHomes   hall-village-homes.js   the houses, fences, name plates and empty lots, in as few draw calls as can be
//   Hall.villageLife    hall-village.js         the visitor's side: choosing a lot, who lives where, doors, what is said
//   Hall.gardenData     hall-garden-data.js     villages, lots and the plants in them (the database: updates/0093_village.sql)
//   Hall.garden         hall-garden.js          planting and watering there as in the garden, but only in my own yard
//   Hall.gardenMap      hall-garden-map.js      the village has a map, too
//
// IT IS A GARDEN ZONE. A village is a room { id: 'village' | 'village-2' | …, kind: 'garden', n: 101, 102, …, village: 1, 2, …,
// title, artist: null, works: [] }, after the zones of the garden in the list of rooms (the first room of kind 'garden' stays
// the garden). gardenPlan.zoneOf / roomId know both. A zone above 100 is a village: Hall.village.of(zone) = its number, or 0.
// Its plants are garden plants like all others { zone: 101, plot: 101… }: they grow, bear fruit and are tended by the same rules.
//   Plots 1…100    the garden's (hall-garden-plan.js, LIST), in zones 1…99
//   Plots 101…160  the yards', in villages: plot 100 + (lot - 1) * 6 + k, k = 1…6. The same numbers in every village.
//                  gardenPlan.plot(n) knows both kinds. NEVER reorder, resize or remove one: they are in the database. One may
//                  be moved. More of them could only go behind the last
// So `zone === 1`, `zone > 1` and the like mean the garden alone: ask gardenPlan.isVillage(zone) first.
//
// A LOT { n: 1…10, x, z, yaw }: (x, z) is the gap in its fence, on the street's edge; yaw: the way one looks who goes in. Inside,
// places are u (to the right) and d (metres in from the gap): at(lot, u, d) -> { x, z }.
//   YARD  { w, d, gap }      the fenced ground: |u| < w / 2, 0…d metres in; the fence goes round the house as well and is open only at
//                            the gap. It is low (0.42) and solid. Until 2026-12-27 it ended at the house (4.2 × 3.05): no lot, house or spot has moved
//   SIZES, deep(size), DEEP  A YARD GROWS (2027-01-01, by the user's wish): with the things its owner has put up it reaches further back,
//                            size 0…3, and never shrinks (js/hall-yard-plan.js, IT GROWS). The back of the fence moves and THE HOUSE WITH IT (the same day, by the user's wish: behind
//                            a house that stayed nobody saw what stood there): all that is new lies before the house. The gap, the spots and the width stay.
//                            houseAt(size): how far in the middle of the house is, home(lot, size) where; HOUSE.d is that of size 0, never to be used for a yard that is there. YARD.d is size 0; deep(size) metres in is the back of one of that size, DEEP that of the largest. Ask for the size of the
//                            lot, never for YARD.d, wherever a yard that is there is meant
//                            THE GROUND BEHIND EVERY LOT IS KEPT FREE up to DEEP, whatever size it has now: nothing that is built, grows, or is the same for everybody
//                            (cats, people of the village, the blot, presents, treasures) has its place or its way there. Only I walk on what is not fenced yet
//   HOUSE { d, w, deep, r, tall, door }   its middle is at u 0, depth d. Small: twice the doll at most, never a mansion. It is within a
//                            circle r; one walks on both sides of it (hall-garden-land.js, lotOf), never behind it: the fence is right there. The door is in the middle of the front, facing the street
//   THE VILLAGE IS LARGER THAN THE GARDEN: site.W × site.D (40 × 38, the garden 36 × 32), the same middle. Never use gardenPlan.W, D for it: groundOf(zone) / site(zone) say it
//   home(lot) -> { x, z, r, yaw, stand }  in the very shape of a home of the lane (hall-garden-plan.js, THE LANE), so that
//                            world.homes, setHomes, setInside, homeKept, shutHome do the rest: stand: where one is who has come
//                            out (whoever builds the land may turn it so that it looks best)
//   Spots (SPOTS): four for flowers, one for a bush, one for a small tree; the way from the gap to the door stays free
//
// A SPOT CAN BE MOVED (2027-01-02, by the user's wish): the owner of a yard puts what grows in it, and its free spots, wherever they like there. The
// six spots stay six, with their numbers and sizes: only where they are is the yard's own, yard.spots = [[u, d] × 6], or null: as in SPOTS. So
// PLOTS and plot(n) are only where a spot is IN A YARD NOBODY HAS CHANGED. Of a plant that is there ask Hall.gardenPlan.at(plant): it knows its own
// place, { …, at: [u, d] }, which the database says with it. Of a spot, free or not: placed(n, yard.spots)
//   placed(n, spots) -> plot     as plot(n), at its place in that yard. The same place is always the same object, and one that is where it always was is the one of PLOTS
//   placedAt(n, [u, d]) -> plot  the same, for a plant that knows its own
//   spotsOf(spots) -> [[size, u, d] × 6]      as SPOTS
//   mayGrow(k, u, d, size) -> bool            whether spot k (0…5) may be there in a yard of that size: BEDS says how far from the fence, the way in and the
//                            house. Never behind the house. What may be there in a small yard may be there in a larger one. apart(list, k, u, d, among) -> bool: and far enough from the others
//   cleanSpots(spots, size) -> [[u, d] × 6] | null     from anywhere, as proper ones. The same rules as in updates/0148_yard_replant.sql: WHOEVER CHANGES ONE CHANGES THE OTHER
// What is the same for everybody and has its way there (cats, people of the village) keeps clear of a whole lot, so nothing of theirs has to know.
//
// WHO SEES WHAT. What the database says of a lot, { lot, state, person }:
//   'mine'   it is mine · 'open'   I may go in now; person { id, name, name_en, avatar }
//   'shut'   somebody lives there and I may not go in, or they are not to be listed: person null, no name anywhere, also not on
//            the cards of the plants in that yard. Why is never said. The house is dark, the garden before it can be seen
//   'free'   nobody's. person null. Whoever has no lot yet can choose this one
// A lot is for good: nobody moves house, and a door that is closed for a while keeps its place. It becomes free only with the account.
//
// THE DATABASE (updates/0093_village.sql, site option villageEnabled, which it switches on; needs gardenEnabled and atelierEnabled)
//   village(p_village)              { ok, village, villages, lots: [the ten of them], mine: { village, lot } | null, plants: [Plant], reason }
//                                   villages: how many there are: one more as soon as the last one is full. reason 'place' | 'off'. Guests, too
//   village_settle(p_village, p_lot)   { ok, mine, reason }   reason 'signin' | 'taken' | 'has' (I have one: mine says which) | 'place' | 'off'
//   garden_water(…)                 zone 101… and plot 101…: only in my own lot, else 'place'. A visitor's very first plant is a small flower there, too
//   Nobody is given a lot: at first all of them are free, and everybody chooses their own, also those who have an atelier already
// AND ITS BROWSER SIDE, Hall.gardenData
//   hasLots(settings) -> bool   the option is on (or the mock's); while it is not, the garden is what it was, lane and all
//   zone(n) for n > 100             as for the garden { ok, zones, plants }, and { village, villages, lots, mine }
//   villages() -> Promise<{ ok, villages, mine }>   once per visit, kept; mine: { village, lot } | null
//   settle(village, lot) -> { ok, mine, reason }
//   rooms(n, villages)              the garden's zones, and after them the villages
//
// THE WAY THERE. In the garden's first zone the gate in the left wall (GATES.back) is open and leads to the village's right
// side; from there on every further village lies beyond the left gate of the one before. While there is a village the lane's
// three houses and both its signs are gone from the garden (gardenPlan.lane() -> null): the houses are here. My big tree stays, as a short cut.
//
// IN hall-world.js. p.homes are the ten houses; world.lots = [{ n, state, person, x, z, yaw, home }]. world.setLots(lots, { choosing,
// room }) says whose they are (it can be told before that room is opened): names, lights and doors of the houses, what is in the way,
// and that free ones show a small seedling in a stitched ring while I may choose. Until then they are '': nothing is to be
// seen there, and one walks over them as over free ones. world.pick() also answers { kind: 'lot', lot, x, z } on a free lot while I may choose, and 'home'
// or 'door' as in the lane. One goes in and out of a yard through its gap only: the fence is rails in p.lots[i].blocks { a, b, r }.
//
// Hall.villageHomes.build({ THREE, tools, root, village, reduced }) -> homes      the interface of Hall.gardenHomes.build
//        (set, inside, update, away, busy, dispose), and lots([state × 10], choosing): the fence and house of each: 'free' = only stitched
//        corners on the grass, no house, no fence. (And then it is not in the way: world leaves its blocks out.)
// Hall.villageLife.create(h) -> village      in hall.js: enter(room) · update(dt) · tap(hit) -> bool · offer(rest) -> bool ·
//        home() -> room id of the village I live in, or null · settle(lot) · gone(ownerId)
//
// Development: /ko/hall?mock&garden&village=N&room=village   a village with N of its ten lots taken, one of them mine; &nolot: I have none yet
"use strict";
(function (H) {
  const G = H.gardenPlan; if (!G) return;
  const FIRST = 101, PER = 10, EACH = 6, PLOT0 = 100;
  // How far back each size reaches, how many things in it that takes, and how many may stand in it. The same numbers as in updates/0143_yard_size.sql and 0144_yard_count.sql.
  const SIZES = Object.freeze([[4.9, 0, 12], [6.3, 6, 16], [7.7, 10, 20], [9.2, 15, 26]].map(([d, need, most]) => Object.freeze({ d, need, most }))), DEEP = SIZES[SIZES.length - 1].d, deep = size => (SIZES[size] || SIZES[0]).d;
  const W = 40, D = 38, YARD = Object.freeze({ w: 4.8, d: SIZES[0].d, gap: 1.25 }), HOUSE = Object.freeze({ d: 3.95, w: 1.7, deep: 1.25, r: 0.98, tall: 2.1, door: Object.freeze({ w: 0.72, h: 1.34 }) });
  // Six on the hall's side of the green, four toward the sea with the middle left open: from anywhere on the street one looks out at the water.
  const LOTS = [
    [-14.1, 7.1, Math.PI - 0.3], [-8.6, 8.75, Math.PI - 0.1], [-2.95, 9.35, Math.PI - 0.02], [2.95, 9.35, Math.PI + 0.02], [8.6, 8.75, Math.PI + 0.1], [14.1, 7.1, Math.PI + 0.3],
    [13.7, -5.7, -0.26], [7.9, -7.1, -0.08], [-7.9, -7.1, 0.08], [-13.7, -5.7, 0.26],
  ].map(([x, z, yaw], i) => Object.freeze({ n: i + 1, x, z, yaw }));
  const SPOTS = Object.freeze([['flower', -1.42, 0.62], ['flower', -1.42, 1.58], ['flower', 1.42, 0.62], ['flower', 1.42, 1.58], ['bush', -1.42, 2.7], ['tree', 1.5, 2.62]].map(Object.freeze));
  // edge: from the line of the fence; way: from the middle of the yard; roof: from the walls and the roof of the house; own: from another spot, together with that one's own.
  const BEDS = Object.freeze({ flower: { edge: 0.55, way: 0.85, roof: 0.35, own: 0.45 }, bush: { edge: 0.72, way: 1.15, roof: 0.45, own: 0.62 }, tree: { edge: 0.8, way: 0.97, roof: 0.7, own: 0.55 } }), EAVES = { u: 1.03, d: 0.78 };
  const at = (lot, u, d) => { const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw); return { x: lot.x + c * u - s * d, z: lot.z - s * u - c * d }; };
  // Out of the door one stands in the gap and looks at the street; the house, which is between the camera and me then, dissolves.
  const houseAt = size => deep(size) - (SIZES[0].d - HOUSE.d), home = (lot, size = 0) => { const m = at(lot, 0, houseAt(size)), o = at(lot, 0, 0.35); return { x: m.x, z: m.z, r: HOUSE.r, yaw: lot.yaw, stand: { ...o, yaw: lot.yaw + Math.PI } }; };
  const PLOTS = Object.freeze(LOTS.flatMap(lot => SPOTS.map(([size, u, d], k) => Object.freeze({ n: PLOT0 + (lot.n - 1) * EACH + k + 1, size, ...at(lot, u, d), lot: lot.n }))));
  const plot = n => PLOTS[n - PLOT0 - 1] || null, lotOf = n => (plot(n) || { lot: 0 }).lot, spots = lot => PLOTS.filter(q => q.lot === lot);
  // ---- spots that have been moved ----
  const TINY = 0.0015, mm = v => Math.round(v * 1000) / 1000, pair = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite), moved = new Map();
  function placedAt(n, p) {
    const q = plot(n); if (!q || !pair(p)) return q; const s = SPOTS[(n - PLOT0 - 1) % EACH], u = mm(Math.min(YARD.w / 2, Math.max(-YARD.w / 2, p[0]))), d = mm(Math.min(DEEP, Math.max(0, p[1]))); if (u === s[1] && d === s[2]) return q;
    const id = `${n} ${u} ${d}`; if (!moved.has(id)) { if (moved.size > 600) moved.clear(); moved.set(id, Object.freeze({ n, size: q.size, ...at(LOTS[q.lot - 1], u, d), lot: q.lot, u, d })); } return moved.get(id);
  }
  const placed = (n, list) => placedAt(n, list ? list[(n - PLOT0 - 1) % EACH] : null), spotsOf = list => (list ? SPOTS.map(([size, u, d], k) => (pair(list[k]) ? [size, ...list[k]] : [size, u, d])) : SPOTS);
  function mayGrow(k, u, d, size = 0) {
    const s = SPOTS[k], b = s && BEDS[s[0]], deepest = deep(size), front = houseAt(size) - EAVES.d; if (!b || !(Math.abs(u) <= YARD.w / 2 - b.edge + TINY) || !(d >= b.edge - TINY) || !(d <= deepest - b.edge + TINY) || Math.abs(u) < b.way - TINY) return false;
    return Math.hypot(Math.max(0, Math.abs(u) - EAVES.u), Math.max(0, front - d)) >= b.roof - TINY;
  }
  // among: only those (numbers 0…5); without it all of them.
  const apart = (list, k, u, d, among = null) => list.every(([size, a, b], j) => j === k || (among && !among.includes(j)) || Math.hypot(a - u, b - d) >= BEDS[size].own + BEDS[SPOTS[k][0]].own - TINY);
  function cleanSpots(list, size = 0) {
    if (!Array.isArray(list) || list.length !== EACH || !list.every(pair)) return null; const l = list.map(([u, d]) => [mm(u), mm(d)]), all = spotsOf(l); if (l.every(([u, d], k) => u === SPOTS[k][1] && d === SPOTS[k][2])) return null;
    return l.every(([u, d], k) => mayGrow(k, u, d, size) && apart(all, k, u, d)) ? l : null;
  }

  const of = zone => (zone >= FIRST && zone < FIRST + 99 ? zone - FIRST + 1 : 0), zone = village => FIRST - 1 + village;

  // The streets: along the gaps of the lots, from gate to gate; across the green; and down to the sea.
  const out = g => Object.freeze({ ...g, x: Math.sign(g.x) * W / 2 }), GATES = Object.freeze({ next: out(G.GATES.next), back: out(G.GATES.back) }), before = i => { const q = at(LOTS[i], 0, i % 5 ? (i === 6 || i === 9 ? -1.25 : -0.95) : -1.25); return [q.x, q.z]; }, R = [GATES.next.x, GATES.next.z], L = [GATES.back.x, GATES.back.z];
  const PATHS = Object.freeze([
    [R, ...[5, 4, 3, 2, 1, 0].map(before), L], [R, before(6), before(7), [0, -6.3], before(8), before(9), L],
    [[0, 8.45], [0.5, 5], [0, 0.6]], [[0, 0.6], [-0.5, -3.2], [0, -6.3]], [[0, -6.3], [0.4, -9.2], [0, -12]],
  ]), ROUNDS = Object.freeze([{ x: 0, z: 0.6, r: 2.7 }, { x: 0, z: -12, r: 1.9 }]);
  // What hall-garden-land.js builds: the same for the garden (gardenPlan.site) and here. hall: whether the hall's front stands on the near side.
  const site = Object.freeze({ village: true, hall: false, W, D, WIDE: G.WIDE, PATHS, ROUNDS, BEDS: Object.freeze([]), GATES, PLOTS });
  H.village = Object.freeze({ FIRST, PER, EACH, PLOT0, YARD, SIZES, DEEP, deep, houseAt, HOUSE, LOTS, SPOTS, PLOTS, site, at, home, plot, lotOf, spots, of, zone, BEDS, placed, placedAt, spotsOf, mayGrow, apart, cleanSpots });
})(window.Hall);
