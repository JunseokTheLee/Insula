// Hall.blotPlan — the tiny blots (꼬마 얼룩, 2027-01-02, by the site owner's wish): small friends of the blot that eats colours
// (js/hall-monster-plan.js) stray about the garden and the ateliers' villages now and then. Squirt one with a water pistol, two or three
// times, and it is colourful again, is glad, and leaves picture fruits. This file is the agreement between everything about it: when and where they are, the rules, and what each file offers
// the others. Numbers and words only, no THREE, no DOM. Needs hall-core.js, hall-garden-plan.js, hall-village-plan.js, hall-water-plan.js.
//
// ==================== what the site owner wants ====================
//   · little monsters that come and go at random, out of doors; caught with the water pistol they give fruits
//   · three kinds: the slow one 1 fruit, the bouncy one 2, the rare golden one 3. At most blotsDaily fruits in 24 hours; after that they can be caught all the same
//   · everybody sees them in the same places. WHAT I CATCH IS GONE FOR ME ALONE: nobody is first, nobody is too late, nothing is sent to anybody
// NEVER   · one that attacks, or anything lost · a dead or hurt one: it gets its colours back, hops for joy and is off · a count of how many, a ranking, a list of kinds to complete, "n left", a word that one got away · a push, a bell, a card that opens by itself ·
//     a pistol indoors · while a water fight is on, while the large blot is in that village, or while that village is grey: then there are none · fruits promised to a guest: for them it is a pleasure without a prize
//
// ==================== when and where ====================
// Worked out from the time and the number of the zone alone (now(zone, ms, rules)), the same for everybody, without a message and without asking the database. In each zone there are `most` LANES; in every TURN seconds
// each of them has one that comes (CHANCE of them do), some seconds into it, stays STAY seconds and sinks into the grass again. So there are none, two or three at a time.
//   An appearance  { id: 'lane:turn', zone, lane, turn, kind: 'slow' | 'bouncy' | 'gold', seed, from, till }      from, till: ms since 1970
//   kindOf(zone, lane, turn, gold)     THE SAME SUM IS IN updates/0144_tiny_blots.sql: the database says by it what one is worth. Whole numbers only
// WHERE IT GOES (js/hall-blot-game.js) follows from its seed and its age as long as nobody here has anything to do with it. Once I come near with a pistol it is mine alone: it runs from me, on my screen only.
//
// ==================== the paint ====================
// The pistol is that of js/hall-water-plan.js. My tank is full the first time. It is remembered while the page is open, and filled by LOOKING AT PICTURES: whoever has stood before one for `soak` seconds has shots more in it, in its
// colours, also without a pistol in the hand, in the hall or at an easel in the garden. Each picture once, until all there are have been used or it is another one's turn (the last one never twice in a row).
// My cat brings some too, as in the water fight (js/hall-water-cat.js).
//
// ==================== who makes what ====================
//   js/hall-blot-game.js  (main session)  Hall.blotGame.create({ rules, land, zone, rng }) -> game        pure, as js/hall-monster-game.js
//        game.update(dt, me, ms) · game.events · game.armed = bool · game.aim() -> { id, x, y, z } | null · game.fire() -> bool · game.fill(colors, n) -> added · game.give(n, colors) · game.near -> the nearest one and how far | null
//        game.blots   [{ id, kind, seed, x, y, z, yaw, hop: 0…1 in the air | null, squash: -1 flat … 0 … 1 stretched, size: 0…1 (it comes out of the grass and sinks into it), fright: 0…1, cover: 0…1 how colourful, colors: ['#rrggbb', '#rrggbb'], state: 'here' | 'glad' }]
//                     y: how high its foot is. 'glad': it has had enough paint, hops on the spot for GLAD seconds, then size goes to 0. x, z: the same one keeps its id as long as it is there
//        game.players [{ id: 'me', folk: false, x, z, yaw, vx, vz, here: true, shots, slow: 0, colors }]      so that js/hall-water-show.js can draw my pistol
//        events       { type: 'shot', by: 'me', from: { x, z }, to: { x, y, z }, t, color, for: id | null } · { type: 'hit', by: 'me', on: id, x, y, z, dx, dz, color, colors } · { type: 'miss', by, x, z, color } · { type: 'empty', by } · { type: 'filled', by } ·
//                     { type: 'rise', id, x, z } · { type: 'sink', id, x, z } · { type: 'land', id, x, z } after a hop · { type: 'glad', id, kind, x, y, z, colors } it has all its colours: the moment of the catch
//   js/hall-blot-show.js  (A)  Hall.blotShow.create({ THREE, world, actors, settings, reduced }) -> show        WHAT IS SEEN. No rules in here
//        show.enter() out of doors, where there may be some · show.leave() · show.begin() -> Promise: the graphics card has all it needs, nothing stops at the first shot · show.arm(on) my pistol · show.kick() · show.ring(id | null) whom I would hit · show.vivid(color)
//        show.update(dt, game | null)   once a frame, after actors.update and the one game.update of this frame (its events are played here once)
//        show.gift(x, z, n)             n picture fruits hop out of the grass there and fly to my doll (the database has given them) · show.hit(hit, event) -> id | null      whom a tap meant (they are not in world.pick), generous on a phone
//        show.busy · show.near { x, y, z } | null the one that the camera and the buttons should leave room for · show.cost { calls, triangles } · show.dispose()
//        The blots are Hall.monsterBody.small() (js/hall-monster-body.js), all of them one draw call, drawn by kind: 'slow' size SIZE.slow, calm; 'bouncy' smaller, leaps high; 'gold' golden from the start with a few sparks round it. A soft shadow under each. Coming: the grass
//        bulges, it pops up; going: it sinks. Hit: a splat in the picture's colours, and it is that much more colourful. Glad: two or three leaps, a turn, drops of colour. The pistol, squirts and stains: js/hall-water-show.js with `home`, as js/hall-monster-show.js does
//        At most 2 draw calls while nobody has a pistol, 8 with one; 6,000 triangles. Without `reduced` nothing blinks. Nothing of it in photographs (userData.unseen)
//   js/hall-blot-ui.js, css/hall-blot.css, its words in js/i18n/{ko,en}.js  (B)  Hall.blotUi.create({ stage, mount, row, hide, sure, sound, settings, reduced, rules, member: () => bool, on: { arm(), stop(), fire(down), look() } }) -> ui
//        ui.offer(on) -> bool      the button in the row: "물총 들기", id hallBlot, dataset.slot 'blot' · ui.card() -> Promise<bool>      the first time in this browser only: three little pictures, "시작"; later true at once. To a guest not a word of fruits
//        ui.play(on)               the controls: my tank, the large button, a way to stop (js/hall-monster-ui.js and css/hall-water.css, as in washing) · ui.update({ shots, tank, colors, aim: bool, soak: 0…1, way: where the nearest one is from where the camera looks, 0 ahead, π / 2 right, null: in sight or none, cat }) every frame, cheap
//        ui.filled(work, added, shots) · ui.caught({ kind, fruits: n | null, reason: null | 'daily' | 'lost' | 'guest' })      one short line with the fruit's sticker, gone by itself; 'daily' said once a visit, kindly, after that only that it is glad
//        ui.hint() -> text | null · ui.keep { top } | null · ui.isOpen · ui.close()
//   js/hall-blot-data.js, updates/0144_tiny_blots.sql, the mock, the site options and their card on the admin pages, the flow of fruits  (C)
//        Hall.blotData.has(settings) · .catch1({ zone, lane, turn }) -> { ok, fruits, have, reason: null | 'daily' | 'soon' | 'gone' | 'off' | 'signin' | 'lost' | 'error' }      never rejects; asked again after a lost answer it says the same and gives nothing twice
//        THE DATABASE  table blot_catches (user, zone, lane, turn, kind, fruits, at; one row for each of them; all rights revoked; a member's rows older than two days go with their next catch); blot_catch(p_zone, p_lane, p_turn), security definer, for members who have finished signing up
//             the zone is one there is, the lane < blotsMost, the turn is the one of now or the one before (by the database's clock, turnAt below); no two within GAP seconds ('soon'); worth by kindOf; no more than blotsDaily in 24 hours: what is left of it, then 0 and 'daily'.
//             fruit_change(user, n, 'blot'); fruit_flow_kind as in 0140 and 'blot' -> 'blot', with its words on the admin page. It switches blotsEnabled on unless an admin has already said something
//   js/hall-blots.js  (main session)  Hall.blots.create(h): joins all of it; js/hall.js, CLAUDE.md, DevLog
//
// SITE OPTIONS   blotsEnabled (false until 0144) · blotsMost lanes in a zone, 0 … 5 (3) · blotsGold per cent that are golden, 0 … 50 (5) · blotsDaily fruits in 24 hours, 0 … 100 (10)
// TRYING IT OUT  ?mock&garden&room=garden (or village): &blots=slow | bouncy | gold   one of them is right before me, and stays · &noblots · &blotfull today's fruits have all been given · &blotlost the first answer does not arrive · &guest · window.__hall.blots
"use strict";
(function (H) {
  const G = H.gardenPlan, V = H.village, W = H.waterPlan; if (!G || !V || !W) return;
  const num = (v, lo, hi, usual) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : usual);
  const on = s => !!s && s.blotsEnabled === true && s.gardenEnabled === true;
  const rules = s => ({ ...W.rules(s), most: Math.round(num(s.blotsMost, 0, 5, 3)), gold: Math.round(num(s.blotsGold, 0, 50, 5)), daily: s.gardenFruitEnabled === true ? Math.round(num(s.blotsDaily, 0, 100, 10)) : 0 });

  const TURN = 240, STAY = [100, 190], CHANCE = 0.85, SHIFT = 79;          // s: a turn of a lane, how long one stays, how much later the next lane begins
  const KINDS = Object.freeze({        // need: hits · fruits · size: of Hall.monsterBody.small · rest: s between two hops · leap: metres of a hop, high: how high · air: s · flee: how near I may come before it runs
    slow: Object.freeze({ need: 2, fruits: 1, size: 0.34, rest: [1.6, 3.4], leap: 0.9, high: 0.22, air: 0.5, flee: 2.6 }),
    bouncy: Object.freeze({ need: 3, fruits: 2, size: 0.27, rest: [0.5, 1.3], leap: 1.5, high: 0.75, air: 0.62, flee: 3.6 }),
    gold: Object.freeze({ need: 3, fruits: 3, size: 0.31, rest: [0.35, 0.9], leap: 1.6, high: 0.5, air: 0.5, flee: 4.2 }),
  });
  // Also in the database, updates/0144: whole numbers only. 0 … 99: below gold it is golden, below gold + 30 bouncy, else slow.
  const lot = (zone, lane, turn) => (((turn % 1000003) * 7919 + lane * 104729 + zone * 1299709) % 9973) % 100;
  const kindOf = (zone, lane, turn, gold) => { const n = lot(zone, lane, turn); return n < gold ? 'gold' : n < gold + 30 ? 'bouncy' : 'slow'; };
  const turnAt = (lane, ms) => Math.floor((ms / 1000 - lane * SHIFT) / TURN);
  // The one of this lane and turn, or null: this time none comes.
  function one(zone, lane, turn, rules) {
    const r = H.util.rng(H.util.hash(`blot|${zone}|${lane}|${turn}`)); if (r() > CHANCE) return null;
    const stay = STAY[0] + (STAY[1] - STAY[0]) * r(), from = (turn * TURN + lane * SHIFT + r() * (TURN - stay)) * 1000; return { id: `${lane}:${turn}`, zone, lane, turn, kind: kindOf(zone, lane, turn, rules.gold), seed: Math.floor(r() * 2 ** 31), from, till: from + stay * 1000 };
  }
  // Those that are there at this moment.
  const now = (zone, ms, rules) => Array.from({ length: rules.most }, (_, lane) => one(zone, lane, turnAt(lane, ms), rules)).filter(a => a && a.from <= ms && ms < a.till);

  H.blotPlan = Object.freeze({ on, rules, KINDS, TURN, SHIFT, STAY, turnAt, one, now, kindOf, GAP: 4, GLAD: 2.2, NEAR: 8, RISE: 0.7 });      // GAP: s, the database · GLAD: s · NEAR: metres at which the button comes up · RISE: s it takes to come out or to sink
})(window.Hall);
