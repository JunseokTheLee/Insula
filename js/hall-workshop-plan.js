// Hall.workshopPlan — step 3 of the people of the village (2026-12-28): THE LITTLE WORKSHOP in the garden, and Bopul who keeps it.
// This file is the agreement: what there is, who makes what. It draws nothing. Needs hall-core.js. Read js/hall-folk-plan.js,
// js/hall-cat-plan.js, js/hall-cat-ways.js and js/hall-tale-plan.js first: all that must never be there holds here as well.
//
// WHAT THE SITE OWNER WANTS   an awning in pastel colours, a wooden table, paint pots and a basket of wool in a corner of the garden: no house, no room. Pressing the table
//   opens the screen on which one makes things. What is made is really there afterwards, and cat and owner do something with it that they do with nothing else.
//   Nothing one has today changes: games, treats, fruits and their rewards stay as they are.
//
// NEVER   · waiting, failing, luck: whoever has what it takes has the thing at once · clothes or anything of the wardrobe as a material
//         · more for whoever comes every day, or anything lost by staying away · a list of tasks, a push, a card that opens by itself
//         · real money, buying materials, selling what was made for fruits (nor its materials)
//         · anything the shop of js/hall-atelier-catalog.js or the games already give
//
// 1 MATERIALS (MATS)   five: twig, feather, yarn, cloth, paper. Kept with the account, MOST of each at the most; what is too much is simply not found. They come from
//     walk    a walk with my cat (cat_walked): one or two, for as many walks a day as bring presents
//     away    what my cat brings home from its own day (cat_back): as many as things it tells (1, 2, 3), so never more than one day's worth however long I was gone
//     play    the first two games a day with my cat (cat_play): one each
//     spill   Bopul drops things: SPILLS pieces a day lie in the grass round the workshop, seen by me alone, picked up by walking over them. Bopul wants none of it back ("가져요, 저는 또 흘려요").
//             The one way that needs no cat: so everybody who has signed up can make things. The pieces of a day are drawn by the database
//     thanks  instead of its other present a favour may bring two of them (favour_thanks, js/hall-tale-plan.js)
//     One line says it where it happens ("깃털 하나를 물어 왔어요"), like what a walk brings today; no window. DAILY of all together at the most.
// 2 THE THINGS (THINGS below)   made of materials, and some of cat treats or picture fruits. How often one likes, but the wand, which one has once.
//     box      a cardboard box: the cat jumps in and hides, two ears and two eyes over the rim; when I come by it looks out, or jumps out at me
//     ball     a ball of wool: it rolls it about all by itself, lies on its back with it, and sits there with a thread round one ear
//     bed      a cat's own bed: naps there are nothing but there: on its back, chin on the rim, one paw hanging out
//     cake     a treat (slot 'cat', only from here): it stands up for it, turns round, hums, and is all over me for some minutes. For any cat, as all treats are; counts as one
//     wand     a feather on a string: my doll holds it, and the two of us jump for it together (three jumps, the last one the highest). Not a thing to put down
//     box, ball and bed are things of js/hall-atelier-catalog.js with made: true: in no shop, no treasure, no present box, nothing to sell; they lie in the store
//     and can be put into the atelier or the yard, each in one place only, like all others. (The picnic basket comes with step 4.)
// 3 THE PLACE   garden, zone 1 only: PLACE below, left of the round bed, turned toward whoever comes from the hall. Nothing higher than TALL, so that the sea stays to be seen; its ground is blocked
//     for walking, for cats and for the people of the village alike (the same for everybody). At night a lamp (Hall.sky). Budget: 3 draw calls, 6,000 triangles, all of it; js/hall-pace.js must not hide it.
// 4 BOPUL (보풀, key 'bopul', "공방 주인" / "Workshop keeper")   always making something and always losing something: threads on the sleeves, a pencil behind the ear that is looked for all day. Warm, scatterbrained,
//     enthusiastic about everybody's things, never sells anything. As the others in all things (js/hall-folk-plan.js). At the table most of the time; now and then in the hall or on the bench, then the table says so and works all the same.
//     STILL TWO AT MOST in one place: while Bopul is there only one of Saesun and Salgu is in the garden's first zone.
//     Doings: sew, wind (wool), paint (a pot), hammer (a tap, soft), lost (looks for the pencil behind its own ear), gather (picks up what has fallen); with rain under the awning, with stars the lamp.
//
// WHO MAKES WHAT
//   (A) js/hall-workshop.js     Hall.workshop.create(h) -> workshop      h as in js/hall-cat-plan.js, THE SCREENS. Wires all of it into js/hall.js
//         enter(room) · leave() · update(dt, now) · tap() (walks up, then opens) · offer(left) -> 0 | 1 ("만들기") · busy · keep(above)
//         the pieces in the grass (models of C, places that can be walked to, not within 2.5 m of the hall's door and not on a path's middle); found by walking within 0.6 m: Hall.workshopData.pick(n)
//         js/hall-garden-plan.js, js/hall-garden-land.js: the ground (blocks, cat walks and spots, routes of the people), world.pick -> { kind: 'workshop' }; js/hall-folk.js: Bopul's day; js/hall-backdrop.js: photographs show the workshop
//   (B) js/hall-workshop-data.js     Hall.workshopData; updates/0128_workshop.sql, js/hall-mock.js, the lines where cat_walked, cat_back, cat_play and favour_thanks bring something (js/hall-cat-data.js, hall-cat-life.js, hall-cat-walk.js), admin pages
//         load() -> Promise<State>   once a visit, never rejects · state: State | null, as it is now
//             State { mats: { twig: n, … }, wand: bool, made: [key, …], spill: [{ n, mat }] }      spill: what still lies there today. Guests: empty, spill []
//         make(key) -> { ok, state, left, reason }      'signin' | 'short' | 'has' (the wand) | 'off' | 'error'. left: of treats and fruits, so that bag and purse are right. Pressed twice is once (a ticket)
//         pick(n) -> { ok, mat, state } · can(key) -> bool · has(what) -> how many of a MAT, of 'treat' (any cat treat) or 'fruit'
//         got(from, data)      for the other data files: an answer of theirs has brought mats: { twig: 1 }
//         on(f)                told when anything of it changes
//   (C) js/hall-workshop-tent.js     Hall.workshopTent: build({ THREE }) -> { root, update(dt, now, { night, making }), table: { x, z, yaw } , dispose } (awning, table, pots, basket, lamp); piece(THREE, mat) -> a small model for the grass and a hand
//         js/hall-folk-body.js: Bopul's look and the six doings · tools/workshop-sheet.js -> hall/workshop.webp: pictures of the five materials and the wand; Hall.workshopTent.picture(key, px) -> element
//   (D) js/hall-workshop-table.js     Hall.workshopTable.create(h) -> { open(), close(), isOpen }: the screen; css/hall-workshop.css. js/hall-folk-lines.js (60 lines), js/hall-folk-tales.js (9 tales, words of its favours) for Bopul
//         materials as things in a drawer with how many I have; a card for each thing: picture, one line on what the cat does with it, what it takes; "만들기" is grey when something is missing and then says kindly where it is found.
//         After making: my doll and Bopul are glad (folk.once), the thing in large, and one button for what comes next: "아뜰리에에 놓기", "우리 고양이에게 주기", "같이 뛰어놀기", as far as I can do it now
//   (E) box, ball, bed, cake, wand themselves     js/hall-atelier-catalog.js (made: true, at the very end), js/hall-atelier-things6.js, tools/atelier-items.js sheet; cake: js/hall-catalog.js, hall-items.js, tools/hall-items-sheet.js;
//         what cats do with them: js/hall-cat-body.js, js/hall-cat-mate.js; the wand in my hand and jumping together: js/hall-actors.js, one message ('mate', do 'wand')
//         mates.wand() -> bool      play with it now · keys: box_paper, ball_wool, bed_cat, cat_cake
//
// THE DATABASE (0128, B)   table workshops (one row a member: mats, wand, day counters, the last answer to a ticket), all rights revoked; workshop_mine(), workshop_make(p_ticket, p_key), workshop_pick(p_n). What a thing takes is
//   decided there (RECIPES below, the same). Rows of atelier_items (price null or never sold: atelier_buy, atelier_sell, treasures, stay gifts and hall presents must all leave them out) and of hall_item_catalog (cat_cake: no game, welcome,
//   thanks or treasure gives it). Options workshopEnabled (false until 0128), workshopSpills (3), workshopDaily (12). A missing key is a no.
//
// TRYING IT OUT   ?mock&garden&room=garden: &mats=N (so many of each; 0) · &wand · &noworkshop · &spill=N · &folkat=<doing>
"use strict";
(function (H) {
  // key, name, where it comes from in a few words.
  const MATS = [
    ['twig', ['나뭇가지', 'Twig']], ['feather', ['깃털', 'Feather']], ['yarn', ['털실', 'Wool']], ['cloth', ['천 조각', 'Scrap of cloth']], ['paper', ['종이', 'Paper']],
  ].map(([key, name]) => Object.freeze({ key, name: Object.freeze(name) }));
  // key, the item it becomes (null: the wand, and the lunch, which stays here until there is a picnic: js/hall-picnic-plan.js), name, what it takes ('treat': any cat treats, 'fruit': picture fruits), what the cat does with it.
  const THINGS = [
    ['box', 'box_paper', ['종이상자', 'Cardboard box'], { paper: 3 }, ['쏙 들어가 숨어요', 'It hides inside']],
    ['ball', 'ball_wool', ['털실 공', 'Ball of wool'], { yarn: 3 }, ['혼자 데굴데굴 굴리며 놀아요', 'It rolls it about all by itself']],
    ['cake', 'cat_cake', ['고양이 케이크', 'Cat cake'], { paper: 1, treat: 2, fruit: 2 }, ['한 입에 애교가 쏟아져요', 'One bite, and it is all over you']],
    ['wand', null, ['깃털 장난감', 'Feather toy'], { twig: 1, feather: 2, yarn: 1 }, ['둘이 함께 폴짝폴짝 뛰어요', 'You jump for it together']],
    ['bed', 'bed_cat', ['고양이 침대', 'Cat bed'], { cloth: 3, yarn: 1, twig: 1 }, ['여기서만 자는 낮잠이 있어요', 'There are naps it takes only here']],
    ['lunch', null, ['피크닉 도시락', 'Picnic lunch'], null, ['돗자리를 펴고 다 같이 먹어요', 'For everybody, on a mat on the grass']],
  ].map(([key, item, name, takes, does]) => Object.freeze({ key, item, name: Object.freeze(name), get takes() { return takes || (H.picnicPlan ? H.picnicPlan.TAKES : {}); }, does: Object.freeze(does) }));         // (what a lunch takes is written down once, in js/hall-picnic-plan.js, which comes later)
  const mat = new Map(MATS.map(m => [m.key, m])), thing = new Map(THINGS.map(t => [t.key, t]));
  H.workshopPlan = Object.freeze({
    MATS: Object.freeze(MATS), THINGS: Object.freeze(THINGS), MOST: 50, SPILLS: 3, DAILY: 12, KEEPER: 'bopul',
    // The middle of its ground, half its width and depth, and where its front looks (to the entrance and the round bed). A (js/hall-garden-plan.js) may move it by some centimetres, not more.
    PLACE: Object.freeze({ zone: 1, x: -3.3, z: 1.2, w: 1.15, d: 0.8, toward: Object.freeze({ x: 0.2, z: 5.2 }) }), TALL: 1.75,
    things: s => THINGS.filter(t => t.key !== 'lunch' || (!!H.picnicPlan && H.picnicPlan.on(s))),          // what can be made just now
    mat: key => mat.get(key) || null, thing: key => thing.get(key) || null, say: pair => (pair ? pair[window.CURRENT_LANG === 'ko' ? 0 : 1] : ''),
    on: s => !!s && s.workshopEnabled === true && s.gardenEnabled === true && s.hallEnabled !== false,
  });
})(window.Hall = window.Hall || {});
