// Hall.commons — presents to the village (마을에 선물하기, 2026-12-27): whoever
// has a house in an ateliers' village puts lamps, benches and the like out on
// its common ground, for everybody. This file is the contract between the files
// below, and plain numbers: it draws nothing and asks nobody. Needs
// hall-core.js, hall-atelier-catalog.js, hall-village-plan.js, hall-yard-plan.js.
//
// WHO DOES WHAT
//   Hall.commons        hall-commons-plan.js    the places, what may stand there, the checks (this file)
//   Hall.commonsData    hall-commons-data.js    the database (updates/0110_village_gifts.sql), or the mock
//   Hall.commonsLife    hall-commons.js         the visitor's side: the rings on free places, the button, the cards. Made by js/hall-village.js
//   Hall.yardScene      hall-yard-scene.js      draws them: two more "yards" (GROUPS) beside the ten, the same models in the same three makings
//   Hall.world          hall-world.js           setCommons(gifts, room): what is in the way, what one can sit on, what a tap meets
//   Hall.atelierShop    hall-atelier-shop.js    store({ …, may, title, put, allUp }): the sheet of things, as for a yard
//
// THE PLACES (SPOTS) { n: 1…20, x, z, yaw, size }: the same twenty in every village: round the green's middle, along the streets, by the
// sea. Off every path, before nobody's gap, on no place for a plant; what is tall stands to the side of the open view of the sea.
// yaw: which way the front of what stands there looks, as a model is turned: { sin yaw, cos yaw }. A thing has no other way to
// stand, so putting one up is one press. The database knows the same twenty (village_gift_size): NEVER reorder, resize or take one
// out. One may be moved.
//   size 'small'   up to SMALL [w, d] · 'large'   up to LARGE, and everything small as well
//
// WHAT MAY STAND THERE (KEYS): fifteen of the things for a yard (kind 'yard' of js/hall-atelier-catalog.js; atelier_items.commons in the
// database), each 'small' or 'large'. They cost fruits as ever and can stand in one's yard instead.
//   fits(key, spot) -> bool
//   NEW     those that have come with it: the database knows them since 0110, so until then they are not offered anywhere
//
// A GIFT, as the village's answer has it: { spot, key, lot, mine }     lot: whose it is, given only where the houses say who lives
// there ('open'); the name is that of the lot. null: "a neighbour", and nothing about why. Nobody is told how many somebody has given.
//   clean(gifts) -> the same without what makes no sense: at most one on a place, only what fits there
//   thing(gift)  -> { key, spot, x, z, yaw }     as Hall.yardScene wants one that is on common ground
//   solid(group, things) -> { blocks, benches }  what is in the way and what one can sit on, as Hall.yardScene.solid says it of a yard
//   GROUPS: the first of the scene's extra yards, and how many: places 1…10 are yard 10, places 11…20 are yard 11
//
// THE RULES (all of them are the database's)
//   Only in the village one lives in, as many as there are places free. A place that is taken stays taken until whoever gave
//   it takes it back or exchanges it; then it lies among their things again. The same chair stands in the atelier, in the
//   yard or here, in one place only, and is not to be sold from here. If two press at once, one is told it has just been taken.
//   With the account everything that was given goes.
//   No ranking, no sums, no hearts, no notifications: a present to everybody, not a contest.
//
// THE DATABASE (site options villageGifts, which 0110 switches on, ; yardEnabled has to be on as well)
//   village(…)                               also `gifts`: [{ spot, key, lot?, mine? }]
//   yard_me()                                also `gifts`: { key: n }, mine
//   village_gift(p_village, p_spot, p_key)   { ok, gifts, reason }   put up, or exchanged for what I have there. gifts: that village's, as
//                                            they are now. reason 'signin' | 'home' (I do not live there) | 'place' | 'taken' | 'many' | 'missing' | 'off'
//   village_gift_back(p_village, p_spot)     { ok, gifts, reason }
// Hall.commonsData: see there.
//
// Whoever else is here is told with one { type: 'yard' } as for a yard (js/hall-village.js, heard), and reads the village anew.
//
// Development: /ko/hall?mock&garden&village=N&room=village   a few places are taken; &gifts=0 none, &gifts=full all twenty (two of them mine),
//        &nogifts as before 0110. Hall.mockGift(7, 'pinwheel'): somebody else puts one there.
"use strict";
(function (H) {
  const V = H.village, PI = Math.PI; if (!V) return;
  const SMALL = Object.freeze([0.56, 0.56]), LARGE = Object.freeze([1.76, 1.36]);
  const S = 'small', L = 'large', SPOTS = Object.freeze([
    // round the middle of the green
    [-2.2, -1.95, PI * 0.25, S], [2.3, -1.95, -PI * 0.25, S], [-2.45, 3.05, PI * 0.75, S], [2.45, 3.05, -PI * 0.75, S], [-3.75, 0.6, PI / 2, L],
    // along the street before the houses, looking over the green to the sea
    [-10.1, 5.05, PI - 0.24, L], [-6.1, 5.95, PI - 0.12, L], [-1.95, 6.95, PI, S], [1.95, 6.95, PI, S], [6.1, 5.95, PI + 0.12, L],
    [10.1, 5.05, PI + 0.24, L],
    // along the street on the sea's side, looking back over the green
    [-10.4, -3.6, 0.27, L], [-4.6, -4.95, 0, S], [4.6, -4.95, 0, S], [10.4, -3.6, -0.27, L],
    // where one comes in from the garden
    [16.7, 0.3, PI / 2, S],
    // by the sea
    [-2.4, -10.75, PI * 0.75, S], [2.4, -10.75, -PI * 0.75, S], [-3.65, -13.1, PI, L], [3.75, -13.1, PI, L],
  ].map(([x, z, yaw, size], i) => Object.freeze({ n: i + 1, x, z, yaw, size })));
  const KEYS = Object.freeze({
    lamp_globe: S, lamp_twin: S, lamp_stone: S, garden_lamp: S, planter_round: S, pinwheel: S, bird_table: S, stone_cat: S,
    bench_painted: L, bench_log: L, swing_bench: L, parasol_table: L, flower_cart: L, jangdok: L, campfire: L,
  });
  const NEW = Object.freeze(['lamp_globe', 'lamp_twin', 'lamp_stone', 'planter_round', 'bench_painted']);
  const PER = V.PER, GROUPS = Object.freeze({ first: PER, each: 10, count: 2 }), Q = PI / 2, itemOf = key => (window.atelierItem ? window.atelierItem(key) : null);
  const spot = n => SPOTS[n - 1] || null, fits = (key, n) => { const q = typeof n === 'object' ? n : spot(n); return !!q && Object.hasOwn(KEYS, key) && !!itemOf(key) && (q.size === L || KEYS[key] === S); };
  function clean(gifts) {
    const out = [], had = new Set();
    for (const g of Array.isArray(gifts) ? gifts : []) {
      if (!g || !Number.isInteger(g.spot) || had.has(g.spot) || !fits(g.key, g.spot)) continue; had.add(g.spot);
      out.push({ spot: g.spot, key: g.key, lot: Number.isInteger(g.lot) && g.lot >= 1 && g.lot <= PER ? g.lot : null, mine: g.mine === true });
    }
    return out.sort((a, b) => a.spot - b.spot);
  }
  const thing = g => { const q = spot(g.spot); return { key: g.key, spot: g.spot, x: q.x, z: q.z, yaw: q.yaw }; }, groupOf = n => GROUPS.first + Math.floor((n - 1) / GROUPS.each);
  // Each place is taken for a lot of its own with the thing in its gap: so js/hall-yard-place.js does the sums.
  function solid(group, things) {
    const blocks = [], benches = [], P = H.yardPlace; if (!P) return { blocks, benches };
    things.forEach((t, index) => {
      const one = { things: [{ key: t.key, u: 0, d: 0, yaw: 0 }], house: {} }, c = Math.cos(t.yaw), s = Math.sin(t.yaw), it = itemOf(t.key); if (!it) return;
      for (const b of P.blocks(one)) blocks.push({ x: t.x, z: t.z, w: Math.max(0.08, b.w - 0.04), d: Math.max(0.08, b.l - 0.04), c, s, h: b.h, yard: group, index });
      const seats = P.seats(one); if (!seats.length) return; const id = `g${t.spot}`;
      benches.push({ kind: 'bench', id, yard: group, thing: index, x: t.x, z: t.z, yaw: H.util.turnTo(t.yaw + PI, 0), w: it.w, d: it.d, seats: seats.map((q, j) => ({ id: `${id}-${j}`, yard: group, thing: index, ...V.at(t, q.u, q.d), yaw: H.util.turnTo(t.yaw + q.yaw * Q + PI, 0), y: H.SEAT_Y, top: H.SEAT_Y + 0.038, near: 0.6, lie: q.lie ? { ...V.at(t, q.lie.u, q.lie.d), y: q.lie.y, feet: q.lie.feet, yaw: H.util.turnTo(t.yaw + q.lie.yaw * Q + PI, 0), only: q.lie.only } : null })) });
    });
    return { blocks, benches };
  }
  H.commons = Object.freeze({ SPOTS, SMALL, LARGE, KEYS, NEW, GROUPS, spot, fits, clean, thing, groupOf, solid });
})(window.Hall);
