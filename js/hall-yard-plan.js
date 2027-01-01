// Hall.yard — making the yard before one's house in the ateliers' village one's own (마당 꾸미기, 2026-12-27, by the user's
// wish: "or your house and mine are all the same"). This file is the agreement between everything about it, and plain numbers:
// it draws nothing and asks nobody. Needs hall-core.js, hall-atelier-catalog.js and hall-village-plan.js; loaded right after the latter.
//
// WHAT IT IS. Whoever has a lot can, in their own yard,
//   1 put things up       furniture of the atelier that may stand outside (OUT) and things made for a yard (kind 'yard'): chairs, tables,
//                         a swing, a pond, lamps… dragged and turned as in the atelier. MOST of them. Anybody may sit on what has seats
//   2 choose colours      of roof, walls and door (COLOURS). They cost nothing
//   3 choose a fence and stepping stones     (kinds 'fence', 'steps' of the catalog), for fruits, once each
//   4 choose the way in (입구 꾸미기, by the user's wish), what stands in the gap of the fence: WAYS, nothing at all or an arch of flowers, for nothing; or
//                         one of kind 'gate', for fruits, once each. As long as nobody has chosen, only the owner sees the arch before their house: so one
//                         finds it. Whoever has chosen 'none' knows it by the name plate; there is no other sign
// Everybody sees it, also on a house that is 'shut': it says nothing about who lives there. No ranks, no likes, no visitor counts, no real money.
//
// THE YARD IS LARGER NOW. Hall.village.YARD { w: 4.8, d: 4.9 } (was 4.2 × 3.05): the fence goes round the house, so that there is
// ground on both sides of it. No lot, house or spot has moved: what has been planted stays where it is. Between two yards there are 0.89 m left.
//
// IT GROWS (2027-01-01, by the user's wish). The more THINGS its owner has put up, the further the yard reaches back, and its house with it (Hall.village.houseAt): size 0…3, Hall.village.SIZES
// { d, need, most }. Every single one counts, also the same thing twice (2027-01-02, by the user's wish; in the atelier it is the kinds that count); fence, steps, gate and plants do not, nor does what is only being tried out. It never shrinks: what has been reached
// stays, also when everything is put away. THE DATABASE ALONE DECIDES (yard_save): while one arranges, and has as many as the next size takes, what stands is saved at once; the answer's size makes the
// yard larger before one's eyes. So nothing can be put on ground that is not there yet, and nothing is lost when the line is down.
//   worth(things, each) → how many of them count · sizeFor(that) → 0…3 · mostOf(size) → how many things · next(yard, each) → { size, need, left (still missing), d, most } | null (the largest)
//   each: Hall.yardData.each(), the database counts every one. Before updates/0144_yard_count.sql it counted the kinds: then that is what is told and sent here too, so that nothing is promised that it does not do
//   Before updates/0143_yard_size.sql: yard_me says no `grows`, every size is 0, and not a word is said of it (Hall.yardData.grows())
//
// WHAT GROWS CAN BE MOVED, TOO (내 정원 안에서 옮겨 심기, 2027-01-02, by the user's wish): a flower, the bush, the tree, and a spot where nothing grows yet, in the same way as a
// thing and among the things, saved with them. It costs nothing and nothing about the plant changes. Where a spot may be: Hall.village.mayGrow and apart, and not under a thing.
// Before updates/0148_yard_replant.sql: yard_me says no `replants`, and nothing is said or shown of it (Hall.yardData.replants())
//
// A YARD { things: [Thing], house: { roof, wall, door, fence, steps, gate }, size: 0…3, spots: [[u, d] × 6] | null }
//   spots: where its six places for plants are (js/hall-village-plan.js, A SPOT CAN BE MOVED); null: where they have always been
//   Thing { key, u, d, yaw }   places as in Hall.village.at(lot, u, d); yaw in quarter turns 0…3; 0 = its front toward the street
//   house: keys, or null each = as this lot has always looked; gate also 'none' or 'arch'. An empty yard is { things: [], house: {} }; null from the database = the same
//
// WHERE THINGS MAY STAND (Hall.yardPlace, one set of rules for everybody; the database only checks numbers and what one owns)
//   inside the fence, with a hand's breadth between; not in the house nor against its door; the way from the gap to the door stays free,
//   WAY wide (flat things may lie on it); not on one another, but small ones on tables, as in the atelier;
//   not on a spot where something grows. ON A FREE SPOT THEY MAY STAND: then nothing can be planted there until they are moved, and the spot is
//   not shown. Nobody is ever shut in: every seat and the door can be walked to from the gap
//
// WHO DOES WHAT
//   Hall.yard          hall-yard-plan.js     this file
//   Hall.yardPlace     hall-yard-place.js    where a thing may stand; plain numbers: fits(yard, i, t, planted) · spot(yard, i, t, planted) → the nearest
//                                            Thing or null · first(yard, key, planted) · boxOf(thing) · blocks(yard) · seats(yard) → [{ u, d, yaw, thing }] · lift(yard, i) · covered(yard) → [k] the
//                                            spots (0…5) taken by things. planted: [k], those where something grows
//                                            bed(yard, k, u, d, planted) → { u, d, with } | null: the nearest place for spot k itself; with: the free spot of its size it changes places with, or -1
//   Hall.yardScene     hall-yard-scene.js    all yards' things in the village, and how they become part of the world (hall-world.js):
//                                            (and so does its size: p.lots[i].resize(size) of hall-garden-land.js for what is in the way, homes.size(i, size, soft) of hall-village-homes.js for the fence)
//                                            world.setYards([yard|null × 10]) · world.yard = { hold(i|null), show(yard), pick(x, y) → { kind: 'yard-thing', index }, look(on), ground(x, y) → { u, d } | null }, for my own yard while it is arranged
//   Hall.yardThings    hall-yard-things.js   the 3D models of kind 'yard', by way of Hall.atelierThings.build(THREE, key) like all others
//   Hall.villageHomes  hall-village-homes.js homes.style(i, house, soft): colours, fence, stepping stones and way in of house i; and the larger yard
//   Hall.yardData      hall-yard-data.js     the database: hasYards(settings) · mine(anew) → { ok, yard, lot, village, reason } · save(yard) → { ok, yard, reason } · gates() whether there is a way in to choose · of(lots) reads
//                                            `yard` out of the rows of village(); and what ?mock has
//   Hall.yardLife      hall-yard.js          the visitor's side: the button "decorate the yard" in my own yard, arranging, colours, fence and stones; css/hall-yard.css.
//                                            create(h) → { offer(left) → n, enter(room), leave(), update(dt), tap(hit) → bool, isOpen, arranging, close(), heard(id, act) }
//   Hall.atelierShop   hall-atelier-shop.js  store({ owned, used, fruits, onOwned(owned, fruits), onPick(key) }): the sheet for getting things, opened outside an
//                                            atelier with what is for a yard; what stands in the yard counts as used in the atelier too, and cannot be traded for fruits
//
// ONE AND THE SAME THING. What is owned (atelier_owned) is shared: a chair stands in the atelier or in the yard. In the atelier's box are owned − up there − up in
// the yard, and the other way round. Things in the yard do not make the atelier larger. Kind 'yard' cannot stand in the atelier.
//
// THE DATABASE (updates/0099_yards.sql; site option yardEnabled, false, which it switches on; needs villageEnabled)
//   village_yards(owner_id, things, house, at)
//   yard_me()                     { ok, yard, village, lot, reason: 'signin' | 'none' (no lot) | 'off' }
//   yard_save(p_things, p_house)  { ok, yard, reason: 'signin' | 'none' | 'missing' (not mine, or it stands in the atelier) | 'place' | 'off' }
//   village(…)                    each of its lots gets `yard` as well: { things, house } or null
//   atelier_save, atelier_sell    count what stands in the yard · atelier_buy   one of a fence and of steps
//   atelier_items                 kinds 'yard', 'fence', 'steps'; column outdoors: true for OUT
//   updates/0148_yard_replant.sql village_yards.spots; yard_save takes them as p_house.spots, checks them (never against things: how large those are only the page knows) and keeps what
//                                 is there if nothing is said of them; yard_me answers `replants`: true; every plant in a yard says where it is, `at`
//   updates/0143_yard_size.sql    village_yards.size; yard_save makes it larger, checks places and numbers by it and answers it in `yard`; yard_me answers `grows`: true as well
//   updates/0116_yard_gate.sql    kind 'gate' and house.gate; yard_me answers `gates`: true as well. Before it nothing is said of a way in. Every gate costs MORE THAN
//                                 20 fruits: cheaper things are found as treasures and given in surprise boxes (0099, 0114), and a gate must not be
//
// LIVE. Whoever has saved says { type: 'yard', lot } once; the others in that village read it anew, not more than once in 5 s.
//
// LIMITS. A village with ten yards of twelve things may cost at most 12 draw calls and 60,000 triangles more than an empty one on a phone
// (ten of the largest with 26 things each: the same draw calls, and never more triangles than MOST in hall-yard-scene.js: from afar things are simpler still)
// (and at most 22,000 triangles for ten ways in, should every one of them be the heaviest), and no new layers over the canvas (Android). Everything has a form that is right before the database has been updated: then nothing of this is seen.
//
// Development: /ko/hall?mock&garden=full&village=full&room=village    &yard=0 mine is empty · &yard=mine only mine is decorated · &yard=full all ten, twelve things each · &yardsize=0…3 how large they are (&yardsize=mix one of each), &kinds=N so many things in mine, &bykinds as before 0144, &nogrow as before 0143 · &noyard as before ·
//              &gate=none|arch|wood|jeongnang|hareubang|lamps the way into every yard, mine too, and I have it · &gate=all each another one · &gate=0 nobody has chosen · &nogate as before 0116
"use strict";
(function (H) {
  const SIZES = H.village ? H.village.SIZES : [{ d: 4.9, need: 0, most: 12 }], MOST = SIZES[SIZES.length - 1].most, WAY = 1.1;       // MOST: in the largest; how many in this one: mostOf(size)
  const worth = (things, each = true) => (each ? (things || []).length : new Set((things || []).map(t => t.key)).size), sizeFor = n => SIZES.reduce((best, s, i) => (n >= s.need ? i : best), 0), size = v => (Number.isInteger(v) && v > 0 ? Math.min(v, SIZES.length - 1) : 0), mostOf = v => SIZES[size(v)].most;
  const next = (yard, each = true) => { const i = size(yard && yard.size) + 1, s = SIZES[i]; return s ? { size: i, need: s.need, left: Math.max(0, s.need - worth(yard.things, each)), d: s.d, most: s.most } : null; };
  // Of the atelier's things those that may stand outside. (Of those since 2027-01-02 the catalog says so itself: out.)
  const OUT = Object.freeze(['stool_oak', 'stool_mushroom', 'cushion_pile', 'chair_wood', 'rocking_chair', 'swing_chair', 'table_round', 'table_side', 'table_tea', 'cake_stand', 'hammock', 'tent',
    'mulheobeok', 'yarn_basket', 'easel_painting', 'easel_blank', 'paint_pots', 'brush_jar', 'statue', 'pottery_wheel', 'nambange', 'maetdol', 'hareubang_mini', 'lamp_paper', 'lamp_moon', 'candles',
    'plant_monstera', 'plant_lemon', 'plant_snake', 'plant_cactus', 'plant_tulips', 'plant_tray', 'guitar', 'gramophone', 'radio', 'telescope', 'rocking_horse', 'blocks', 'bear',
    'cat_house', 'cat_tower', 'cat_cushion', 'cat_ball', 'cat_tunnel', 'cat_scratcher', 'teu_model', 'box_paper', 'ball_wool', 'bed_cat']);
  // Free for everybody. [key, colour, ko, en]
  const COLOURS = Object.freeze({
    roof: [['straw', 0xe3b45f, '볏짚색', 'Straw'], ['coral', 0xf08a72, '산호색', 'Coral'], ['mint', 0x8fcfae, '민트색', 'Mint'], ['sky', 0x86bfe0, '하늘색', 'Sky'], ['lilac', 0xb9a3dc, '라일락색', 'Lilac'], ['berry', 0xd9708c, '산딸기색', 'Berry'], ['cocoa', 0x9c6b4c, '코코아색', 'Cocoa'], ['leaf', 0x86b356, '새싹색', 'Leaf']],
    wall: [['cream', 0xfff3dc, '크림색', 'Cream'], ['butter', 0xffe3a0, '버터색', 'Butter'], ['peach', 0xffd3bd, '복숭아색', 'Peach'], ['rose', 0xf8c9d0, '분홍색', 'Rose'], ['mint', 0xd2ecd9, '민트색', 'Mint'], ['sky', 0xcfe6f2, '하늘색', 'Sky'], ['lilac', 0xe2d8f3, '라일락색', 'Lilac'], ['sand', 0xe6cfa9, '모래색', 'Sand']],
    door: [['oak', 0xc98b4b, '참나무색', 'Oak'], ['coral', 0xe8735c, '산호색', 'Coral'], ['butter', 0xf6c14b, '노란색', 'Yellow'], ['mint', 0x5fb48e, '초록색', 'Green'], ['sky', 0x5a9fcb, '파란색', 'Blue'], ['lilac', 0x9a80cc, '보라색', 'Purple'], ['rose', 0xe58aa2, '분홍색', 'Pink'], ['milk', 0xfffaf0, '우유색', 'Milk']],
  });
  // For the end of js/hall-atelier-catalog.js, in this order (key, kind, group, price, ko, en, w, d, h, more). flat: one walks over it. group 'yard' and 'front' are new.
  const NEW = Object.freeze([
    ['parasol_table', 'yard', 'yard', 48, '파라솔 테이블', 'Parasol table', 1.7, 1.1, 2.0, { seats: 2 }], ['swing_bench', 'yard', 'yard', 64, '그네 벤치', 'Swing bench', 1.7, 0.9, 1.8, { seats: 2 }],
    ['bench_log', 'yard', 'yard', 18, '통나무 벤치', 'Log bench', 1.2, 0.42, 0.44, { seats: 2 }], ['jangdok', 'yard', 'yard', 30, '장독대', 'Jars on a stone ledge', 1.1, 0.8, 0.72, {}],
    ['pond_small', 'yard', 'yard', 58, '작은 연못', 'Little pond', 1.3, 1.1, 0.2, { low: true }], ['bird_table', 'yard', 'yard', 22, '새 모이대', 'Bird table', 0.44, 0.44, 1.25, {}],
    ['pinwheel', 'yard', 'yard', 12, '바람개비', 'Pinwheel', 0.3, 0.2, 1.0, {}], ['mailbox', 'yard', 'yard', 20, '우체통', 'Letter box', 0.36, 0.36, 1.1, {}],
    ['cat_hut', 'yard', 'yard', 36, '마당 고양이 집', 'Cat hut', 0.8, 0.7, 0.75, {}], ['garden_lamp', 'yard', 'yard', 24, '마당 등불', 'Garden lamp', 0.3, 0.3, 1.2, {}],
    ['campfire', 'yard', 'yard', 40, '모닥불', 'Campfire', 0.9, 0.9, 0.5, { low: true }], ['picnic_mat', 'yard', 'yard', 16, '소풍 돗자리', 'Picnic mat', 1.5, 1.1, 0.06, { flat: true }],
    ['flower_cart', 'yard', 'yard', 32, '꽃수레', 'Flower cart', 0.6, 1.1, 0.8, {}], ['clothesline', 'yard', 'yard', 28, '빨랫줄', 'Washing line', 1.7, 0.4, 1.5, {}],
    ['stone_cat', 'yard', 'yard', 26, '돌고양이', 'Stone cat', 0.4, 0.4, 0.6, {}],
    ['fence_rope', 'fence', 'front', 18, '밧줄 울타리', 'Rope fence', 1, 0.1, 0.42, {}], ['fence_picket', 'fence', 'front', 22, '하얀 나무 울타리', 'White picket fence', 1, 0.1, 0.42, {}], ['fence_log', 'fence', 'front', 26, '통나무 울타리', 'Log fence', 1, 0.1, 0.42, {}],
    ['fence_stone', 'fence', 'front', 30, '제주 돌담', 'Jeju stone wall', 1, 0.12, 0.42, {}], ['fence_hedge', 'fence', 'front', 30, '초록 산울타리', 'Green hedge', 1, 0.12, 0.42, {}], ['fence_flower', 'fence', 'front', 38, '꽃 울타리', 'Flower fence', 1, 0.12, 0.42, {}],
    ['steps_round', 'steps', 'front', 14, '둥근 디딤돌', 'Round stepping stones', 1, 0.5, 0.05, {}], ['steps_wood', 'steps', 'front', 14, '나무 발판', 'Wooden steps', 1, 0.5, 0.05, {}], ['steps_petal', 'steps', 'front', 18, '꽃잎 디딤돌', 'Petal stones', 1, 0.5, 0.05, {}],
    ['steps_brick', 'steps', 'front', 20, '벽돌 길', 'Brick path', 1, 0.5, 0.05, {}], ['steps_paw', 'steps', 'front', 20, '고양이 발자국 돌', 'Paw stones', 1, 0.5, 0.05, {}],
    ['gate_wood', 'gate', 'front', 32, '나무 대문', 'Wooden gate', 2, 0.6, 2.35, {}], ['gate_jeongnang', 'gate', 'front', 28, '정낭', 'Jeongnang', 2.9, 0.6, 1.02, { say: ['제주 집 입구에 걸쳐 두던 나무 막대예요. 모두 내려 두면 집에 사람이 있다는 뜻이에요', 'The poles across the way into a Jeju home. All of them down means: somebody is in'] }],
    ['gate_hareubang', 'gate', 'front', 40, '돌하르방 한 쌍', 'Stone grandfathers', 2.2, 0.5, 1, { say: ['제주에서 성문 앞을 지키던 돌 할아버지예요', 'Stone grandfathers stood before the town gates of Jeju'] }], ['gate_lamps', 'gate', 'front', 36, '등불 기둥', 'Lantern posts', 1.8, 0.35, 1.6, {}],
  ]);
  // The ways in that are for nothing: [key, ko, en]. Then come those of kind 'gate'.
  const WAYS = Object.freeze([['none', '없음', 'None'], ['arch', '꽃 아치', 'Flower arch']]);
  const V = H.village, kindOf = key => { const i = window.atelierItem ? window.atelierItem(key) : null; if (i) return i.kind; const n = NEW.find(r => r[0] === key); return n ? n[1] : null; };
  const may = key => { const k = kindOf(key); return k === 'yard' || (!!k && (OUT.includes(key) || !!(window.atelierItem && (window.atelierItem(key) || {}).out))); }, colour = (part, key) => { const c = (COLOURS[part] || []).find(r => r[0] === key); return c ? c[1] : null; };

  // A yard from anywhere, as a proper one: known keys, inside the fence, no more than MOST.
  function clean(yard) {
    const s = yard && typeof yard === 'object' ? yard : {}, h = s.house && typeof s.house === 'object' ? s.house : {}, Y = V ? V.YARD : { w: 4.8 }, big = size(s.size), deep = SIZES[big].d, num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null), things = [];
    for (const t of Array.isArray(s.things) ? s.things.slice(0, SIZES[big].most) : []) { const u = t && num(t.u, -Y.w / 2, Y.w / 2), d = t && num(t.d, 0, deep); if (t && typeof t.key === 'string' && may(t.key) && u != null && d != null) things.push({ key: t.key, u, d, yaw: ((t.yaw | 0) % 4 + 4) % 4 }); }
    const paint = part => (colour(part, h[part]) == null ? null : h[part]), piece = kind => (typeof h[kind] === 'string' && kindOf(h[kind]) === kind ? h[kind] : null), gate = WAYS.some(r => r[0] === h.gate) ? h.gate : piece('gate');
    // (without the line for it: an older js/hall-village-plan.js)
    const spots = V && V.cleanSpots ? V.cleanSpots(s.spots, big) : null;
    return { things: big && H.yardPlace && H.yardPlace.clear ? H.yardPlace.clear(things, big) : things, house: { roof: paint('roof'), wall: paint('wall'), door: paint('door'), fence: piece('fence'), steps: piece('steps'), gate }, size: big, spots };
  }
  H.yard = Object.freeze({ MOST, worth, sizeFor, mostOf, next, WAY, OUT, COLOURS, NEW, WAYS, may, colour, clean });
})(window.Hall = window.Hall || {});
