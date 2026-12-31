// Hall.waterPlan — the water fight in the garden (물총 싸움, 2026-12-31, by the user's wish). This file is the
// agreement between everything about it: the rules, the places, and what each file offers the others. Numbers and words
// only, no THREE. Needs hall-core.js and hall-garden-plan.js.
//
// WHAT IT IS. By the paths of the garden's first zone stands a basket of water pistols. Whoever stops at it may begin a round:
// some minutes long, everybody for themselves. A hit is a point, whoever has most at the end has won this round. The pistols do not
// hold water but the COLOURS OF ARTWORKS: when one is empty its owner runs into the hall, stands before a picture for a second,
// takes its colours in, and before another one, and runs out again. So a round leads past a dozen artworks.
//   STEP 1 (now): the others are people of the village (js/hall-folk-plan.js), played by this browser alone. Nothing is sent, nothing is
//   asked of the database, no prize. Whoever else is in the garden sees me run about as ever, and is no target. Guests may play too.
//   STEP 2 (later, NOT now, nor a button for it): members against one another, picture fruits for the first.
//
// WHAT THE SITE OWNER WANTS   · WHOEVER IS HIT IS SEEN TO BE HIT: the paint of the picture it came from splashes over that very
//     place of the doll and STAYS there till the round is over, splash upon splash, in the colours of whoever shot — mine as well
//   · a cat at my side is a real help: it warns me and fetches paint (CATS)
//   · one thumb is enough on a phone: walking with one, one large button for the other; the aim is helped
//
// NEVER   · anybody out of the round, hurt or sad: whoever is hit is slowed for a moment and laughs · a cat or a plant that is hit: cats
//     get out of the way · a shot in the hall, or at or from the paved place before it (safe) · shots at somebody who is not in the round
//   · a ranking beyond the round, a tally of wins, an average, "you have lost" · anything that looks like a real weapon: they are toys,
//     round and plump, with a see-through tank in which the paint is seen · a word that hurts · a fight that begins by itself
//   · paint on artworks: a filled pistol is put away indoors
//
// ==================== the rules ====================
// waterPlan.on(settings) -> bool · waterPlan.rules(settings) -> { seconds, shots, tank, soak, folk, level, cat }
//   seconds a round lasts · shots one picture gives · tank: so many fit in · soak: seconds before a picture · folk: how many of the village play ·
//   level: 1 easy, 2, 3 how well they do · cat: whether a cat helps
// Everybody begins with a full tank. A picture gives its shots once in a round (once all in that room are used, all of it may be used again).
// GAP seconds between two shots. A shot flies FLY.base + FLY.per * metres seconds and lands where it was aimed: whoever then stands
// within HIT metres of that place is hit, but for the one who shot. AIM: it is aimed at the nearest other player no farther than AIM.range and within
// AIM.angle of where I look, at where they will be if they go on like that (AIM.lead of it); with nobody there straight ahead, AIM.blank metres.
// Hit: SLOW.seconds at SLOW.speed of one's pace, and from then on SHIELD seconds in which one cannot be hit (that is seen: a faint shimmer).
// Safe: safe(x, z), the paved place before the hall and its gate, and everywhere but the garden's first zone: neither hit nor shoot there.
// The order at the end: more hits first, then hit less often, then in the order of the list, me first. Same hits and same got: same place.
//
// ==================== who makes what ====================
//   js/hall-water-game.js   (B)  Hall.waterGame.create({ rules, land, rng, players }) -> game        THE ROUND ITSELF, and the people of the village as players. Pure: no THREE,
//        no DOM, no clock of its own, no Math.random; runs under node with `land` made up (tools below).
//        land: { stands(x, z), way(a, b), clear(a, b) } of Hall.gardenLand.catLand(1) · rng: () => 0 … 1 · players: [{ id, folk: bool }], me first with id 'me'
//        game.update(dt, me)      me: { x, z, yaw, vx, vz, here } here: I am in the garden's first zone. Everything of the last step is in game.events afterwards
//        game.phase 'count' (COUNT seconds, nobody shoots) | 'play' | 'over' · game.left seconds
//        game.players             [{ id, folk, x, z, yaw, vx, vz, here, shots, hits, got, slow, shield, safe, colors, doing }]      slow, shield: seconds left; here: to be seen in the garden;
//                                 colors: ['#rrggbb', …] what is in the pistol, the next shot's first; doing: 'chase' | 'dodge' | 'off' (to the hall) | 'back' | 'idle' …
//        game.aim() -> { id, x, z } | null      whom I would hit now · game.fire() -> bool      false: empty, too soon, slowed is allowed, safe, not in play
//        game.wants(work) -> bool · game.fill(work, colors) -> shots added (0: full, or used already) · game.give(n, colors) -> shots added (the cat)
//        game.mult                 how fast I may go just now, 0 … 1 (SLOW)
//        game.events               { type: 'count', n } · 'start' · { type: 'shot', by, from: { x, z }, to: { x, z }, t, color, for: id | null } · { type: 'hit', by, on, color, colors, x, z, dx, dz }      dx, dz: the way
//                                 it was flying · { type: 'miss', by, x, z, color } · { type: 'empty', by } · { type: 'filled', by } · { type: 'near', id }    one who comes at me from behind and has me in reach ·
//                                 { type: 'off', id } · { type: 'back', id } · { type: 'last' } ten seconds left · { type: 'over' }
//        game.result() -> { board: [{ id, hits, got, place }], works: [work, …] those I have used, fired, best: the most hits I had without being hit }
//        The village plays like people: comes near, circles, dodges to the side, misses now and then, runs to the hall's gate when empty and is away about as long as I
//        would be (three pictures), hunts everybody and not only me, never all at once at me, gives somebody who has just been hit a moment. Never through what cannot be walked through.
//        level 2: a grown-up who plays for the first time wins about as often as not (four players: first in 35 … 45 rounds of a hundred, last in fewer than 20)
//   js/hall-water-show.js   (A)  Hall.waterShow.create({ THREE, world, actors, settings, reduced }) -> show        WHAT IS SEEN. No rules in here
//        show.enter(zone) · show.leave()        the basket stands at BASKET in zone 1, round or no round; zone 0: anywhere else
//        show.begin(players) -> Promise         the village's dolls (Hall.folkBody, one a frame so that nothing jerks), everybody's pistol, mine in the right hand of actors.me.doll
//        show.update(dt, game | null)           moves the village's dolls after game.players, plays game.events (shot, hit, miss …), the falling drops, what is wet; also with no round
//        show.end(result)                       everybody turns to the winner and is glad, the winner jumps; the paint runs off within a few seconds, pistols and dolls go
//        show.indoors(on)                       I am in the hall: my pistol is put away; what is on me stays to be seen
//        show.kick()                            my pistol recoils · show.busy · show.keep: { x, y, z } the basket, when the buttons must not hide it, or null · show.ring(id | null)       round whom I would hit
//        It puts Hall.waterPaint on every doll that plays, and tells it of the hits.
//   js/hall-water-paint.js  (F)  Hall.waterPaint.create({ THREE, doll }) -> paint        THE PAINT ON WHOEVER WAS HIT. doll: any of js/hall-doll.js or js/hall-folk-body.js (mine, the village's; other members' in step 2)
//        paint.splash({ colors, dx, dz, yaw, y }) · paint.wash() (it runs off in 2 s) · paint.update(dt) · paint.dispose() · paint.count       colors: of the picture, the shot's own first; dx, dz: the way
//             it was flying, yaw: the doll's just now, so that it lands on the side it came from; y: 0 … 1 how high up, or left out
//             a hit is a real splat of thick paint, a large blot with fingers and drops round it, on the side it came from, on head, body, arms or hat; two or three colours of the picture in it; it runs down a little and stays.
//             As many as STAINS, then the oldest gives way: after five hits a doll is plainly a mess of colours from the front and from behind. For half a second all of it takes on the colour, and it squashes like jelly.
//             No draw call more than one for each doll, whatever the number
//   js/hall-water-ui.js, css/hall-water.css, its words in js/i18n   (C)  Hall.waterUi.create({ stage, mount, row, hide, sure, sound, settings, reduced, onStart, onFire(down), onStop, onWork(work) }) -> ui        BUTTONS AND CARDS
//        ui.offer(on) -> bool       the button at the basket (in the row, js/hall.js offers) · ui.card(rules, who) -> Promise<bool>      what it is about, three little pictures, "시작"; the long version only the first time in this browser
//        ui.count(n)                3, 2, 1, 시작! (n 0) · ui.play(on)      the fight's own controls: time, the players with their hits, my shots, the large button, a way to stop
//        ui.update({ left, shots, tank, colors, players: [{ id, name, color, hits, place }], where: 'garden' | 'hall' | 'safe', aim: bool, soak: 0 … 1, slow: bool, cat: { n, in } | null })      every frame, cheap: writes only what has changed
//        ui.filled(work, added, shots) · ui.behind(angle)   for a second: from there · ui.cat(n) · ui.hit(color)       I am hit: drops on the edge of the screen, never over the middle
//        ui.over(result, names) -> Promise<'again' | 'close'>      this round's places, gentle and merry, and THE PICTURES I HAVE USED with title and artist, each can be opened (onWork)
//        ui.isOpen (a card) · ui.close() · ui.hint() -> text | null        the line at the lower edge: what to do now
//   js/hall-water-cat.js    (D)  Hall.waterCat.create(h) -> aide        MY CAT HELPS (CATS). h: js/hall-cat-plan.js, THE SCREENS, and play: { give(n), warn(id), told(n) }
//        aide.begin(game) · aide.update(dt, game) · aide.end() · aide.state { n, in } | null: shots a delivery has, seconds until the next; null: no cat with me, or it does not know how
//   js/hall-water.js        (E, the main session)  Hall.water.create(h): joins all of it, across the rooms; js/hall.js, the site options
//
// ==================== trying it out ====================
//   ?mock&garden&room=garden&water      I stand at the basket · &water=30 a round of so many seconds · &nowater · &waterfolk=N · &guest · &cat=all
//   window.__hall.water: { game, show, ui, aide, start() }
"use strict";
(function (H) {
  const G = H.gardenPlan; if (!G) return;
  const num = (v, lo, hi, usual) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : usual);
  const on = s => !!s && s.waterFight === true && s.gardenEnabled === true && s.folkEnabled === true;
  const rules = s => ({
    seconds: 60 * num(s.waterMinutes, 1, 5, 3), shots: Math.round(num(s.waterShots, 1, 10, 4)), tank: Math.round(num(s.waterTank, 4, 30, 12)), soak: num(s.waterSoak, 0.5, 5, 1),
    folk: Math.round(num(s.waterFolk, 1, 3, 3)), level: Math.round(num(s.waterLevel, 1, 3, 2)), cat: s.waterCat !== false && s.catsEnabled === true,
  });
  // On the grass beside the way from the hall to the middle, clear of plots, pads, seats and the view from the hall's door.
  // r: how thick it is; reach: from how far away the button comes up; stand: where somebody goes who has pressed it; yaw: the way it is looked at from there.
  const BASKET = Object.freeze({ zone: 1, x: 2.2, z: 6.35, r: 0.34, reach: 1.35, stand: Object.freeze({ x: 1.35, z: 6.9 }), yaw: Math.atan2(-(2.2 - 1.35), -(6.35 - 6.9)) });
  const GATE = G.GATES.hall, SAFE = 5.2;                // metres round the gate; and the paved place
  const safe = (x, z) => Math.hypot(x - GATE.x, z - GATE.z) < SAFE || G.offYard(x, z) < 0.3;
  H.waterPlan = Object.freeze({
    on, rules, safe, BASKET, GATE,
    COUNT: 3, GAP: 0.42, HIT: 0.62, SHIELD: 2.5,         // SHIELD counts from the hit on, the slow second included
    FLY: Object.freeze({ base: 0.16, per: 0.045 }), AIM: Object.freeze({ range: 7, angle: 0.95, lead: 0.75, blank: 5 }), SLOW: Object.freeze({ seconds: 1, speed: 0.5 }),
    STAINS: 14,
    // Who comes along, in this order: never one that js/hall-folk-body.js cannot make. color: theirs in the list of players, and of their pistol. me: mine.
    WHO: Object.freeze(['salgu', 'saesun', 'sopo', 'byeol', 'bopul', 'yeobaek']), COLOR: Object.freeze({ me: '#f08a6c', salgu: '#e9b23c', saesun: '#6fb573', sopo: '#6aa9d8', byeol: '#9d86cf', bopul: '#ea8fa8', yeobaek: '#7a6a5c' }),
    // CATS, by the tricks it has learnt. It looks out from the first day: 'near' of the game, a miaow, a sticker, its head toward them. From `fetch` on it brings paint:
    // every `every` seconds of play, [tricks, seconds], `load` shots, while it is with me in the garden. It is off for a moment and comes back with a drop of paint in its mouth.
    CATS: Object.freeze({ fetch: 3, load: 3, every: Object.freeze([[3, 40], [8, 30]]) }),
  });
})(window.Hall);
