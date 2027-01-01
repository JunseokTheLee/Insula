// Hall.waterPlan — the water fight in the garden (물총 싸움, 2026-12-31, by the user's wish). This file is the
// agreement between everything about it: the rules, the places, and what each file offers the others. Numbers and words
// only, no THREE. Needs hall-core.js and hall-garden-plan.js.
//
// WHAT IT IS. By the paths of the garden's first zone stands a basket of water pistols. Whoever stops at it may begin a round:
// some minutes long, everybody for themselves. A hit is a point, whoever has most at the end has won this round. The pistols do not
// hold water but the COLOURS OF ARTWORKS: as long as the round goes on three easels stand in the garden, each with a picture on either side
// (EASELS, 2027-01-02, by the user's wish: till then one had to run into the hall). Whoever is near one of them takes its colours in, a second for so many shots, again and again.
// The pictures on the walls of the hall fill a pistol as well, each of them once in a round.
//   PRACTICE: the others are people of the village (js/hall-folk-plan.js), played by this browser alone. Nothing is sent, nothing is
//   asked of the database, no prize. Whoever else is in the garden sees me run about as ever, and is no target. Guests may play too.
//   AMONG MEMBERS (updates/0139_water_fight.sql switches it on, option waterMembers): two to six members who are in the garden's first zone, picture
//   fruits for the first and for everybody who stays to the end. No people of the village then. See MEMBERS below.
//
// WHAT THE SITE OWNER WANTS   · WHOEVER IS HIT IS SEEN TO BE HIT: the paint of the picture it came from splashes over that very
//     place of the doll and STAYS there till the round is over, splash upon splash, in the colours of whoever shot — mine as well
//   · a cat at my side is a real help: it warns me and fetches paint (CATS)
//   · one thumb is enough on a phone: walking with one, one large button for the other; the aim is helped
//
// NEVER   · anybody out of the round, hurt or sad: whoever is hit is slowed for a moment and laughs · a cat or a plant that is hit: cats
//     get out of the way · a shot in the hall, or at or from the paved place before it (safe) · shots at somebody who is not in the round
//   · a member's name: here as everywhere in the hall nobody has one. They are "the blue pistol", "the green pistol" (TEAM) · a member whom I have blocked or who has blocked me, nor a word about it
//   · a ranking beyond the round, a tally of wins, an average, "you have lost" · anything that looks like a real weapon: they are toys,
//     round and plump, with a see-through tank in which the paint is seen · a word that hurts · a fight that begins by itself
//   · paint on artworks: a filled pistol is put away indoors
//
// ==================== the rules ====================
// waterPlan.on(settings) -> bool · waterPlan.rules(settings) -> { seconds, shots, tank, soak, folk, level, cat }
//   seconds a round lasts · shots one picture gives · tank: so many fit in · soak: seconds before a picture · folk: how many of the village play ·
//   level: 1 easy, 2, 3 how well they do · cat: whether a cat helps
// Everybody begins with a full tank. An easel in the garden gives its shots every soak seconds to whoever is within FILL metres of its middle, from any side, whatever they look at, as often as they like.
// A picture in the hall gives them once in a round (once all in that room are used, all of it may be used again).
// GAP seconds between two shots. A shot flies FLY.base + FLY.per * metres seconds (slow enough to be seen coming, and to step aside) and lands where it was aimed: whoever then stands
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
//        More of it: at the head of js/hall-water-game.js. create also takes late, palettes; wants and fill a third thing, room: all the works that hang where this one does, without which none can be used twice.
//        game.update(dt, me)      me: { x, z, yaw, vx, vz, here } here: I am in the garden's first zone. Everything of the last step is in game.events afterwards
//        game.phase 'count' (COUNT seconds, nobody shoots) | 'play' | 'over' · game.left seconds
//        game.players             [{ id, folk, x, z, yaw, vx, vz, here, shots, hits, got, slow, shield, safe, colors, doing }]      slow, shield: seconds left; here: to be seen in the garden;
//                                 colors: ['#rrggbb', …] what is in the pistol, the next shot's first; doing: 'chase' | 'dodge' | 'fill' (to an easel, and at it) | 'off' (to the hall: only where there are no easels) | 'back' | 'idle' …
//        game.aim() -> { id, x, z } | null      whom I would hit now · game.fire() -> bool      false: empty, too soon, slowed is allowed, safe, not in play
//        game.wants(work) -> bool · game.fill(work, colors) -> shots added (0: full, or used already) · game.give(n, colors) -> shots added (the cat)
//        game.refill(work, colors) -> shots added       out of an easel's picture: as fill, as often as one likes, and the same picture in the hall is none the worse for it · game.full       nothing more fits in, or it is over
//        game.mult                 how fast I may go just now, 0 … 1 (SLOW)
//        game.events               { type: 'count', n } · 'start' · { type: 'shot', by, from: { x, z }, to: { x, z }, t, color, for: id | null } · { type: 'hit', by, on, color, colors, x, z, dx, dz }      dx, dz: the way
//                                 it was flying · { type: 'miss', by, x, z, color, on } (on: among members, whose doll it seems to have reached: a 'hit' may follow when they say so) · { type: 'empty', by } · { type: 'filled', by } · { type: 'near', id }    one who comes at me from behind and has me in reach ·
//                                 { type: 'off', id } · { type: 'back', id } · { type: 'last' } ten seconds left · { type: 'over' }
//        game.result() -> { board: [{ id, hits, got, place }], works: [work, …] those I have used, fired, best: the most hits I had without being hit }
//        The village plays like people: comes near, circles, dodges to the side, misses now and then, runs to an easel when empty, where nobody is yet rather, and fills up there about as quickly as I
//        do, and can be hit meanwhile as well as I, hunts everybody and not only me, never all at once at me, gives somebody who has just been hit a moment. Never through what cannot be walked through.
//        level 2: a grown-up who plays for the first time wins about as often as not (four players: first in 35 … 45 rounds of a hundred, last in fewer than 20)
//   js/hall-water-show.js   (A)  Hall.waterShow.create({ THREE, world, actors, settings, reduced }) -> show        WHAT IS SEEN. No rules in here
//        show.enter(zone) · show.leave()        the basket stands at BASKET in zone 1, round or no round; zone 0: anywhere else
//        show.begin(players) -> Promise         the village's dolls (Hall.folkBody, one a frame so that nothing jerks), everybody's pistol, mine in the right hand of actors.me.doll
//        show.update(dt, game | null)           moves the village's dolls after game.players, plays game.events (shot, hit, miss …), the falling drops, what is wet; also with no round
//        show.end(result)                       everybody turns to the winner and is glad, the winner jumps; the paint runs off within a few seconds, pistols and dolls go
//        (The easels are not the show's: Hall.monsterLand.easels of js/hall-monster-land.js, which js/hall-water.js puts up when a round begins, and takes down after it. The three works are chosen out of all
//        that hang in the hall by the round's own name, so they are the same for all its players.)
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
//        ui.update({ left, shots, tank, colors, players: [{ id, name, color, hits, place }], where: 'garden' | 'hall' | 'safe', easel: bool (I am at one of them), aim: bool, soak: 0 … 1, slow: bool, cat: { n, in } | null })      every frame, cheap: writes only what has changed
//        ui.filled(work, added, shots) · ui.behind(angle)   for a second: from there · ui.cat(n) · ui.hit(color)       I am hit: drops on the edge of the screen, never over the middle
//        ui.over(result, names) -> Promise<'again' | 'close'>      this round's places, gentle and merry, and THE PICTURES I HAVE USED with title and artist, each can be opened (onWork)
//        ui.over takes a third thing among members: prize, a Promise<Prize | null>: the card is there at once, the fruits come in when they are known; 'daily', 'same' and 'odds' are told kindly in one line
//        ui.pick() -> Promise<'members' | 'folk' | null>      at the basket, only while members can play one another · ui.invite({ left, n } | null) a small bubble with "같이 할래요?" and two buttons, never a window over the garden;
//        onJoin, onDecline · ui.lobby({ left, players: [i], mine } | null) who is there by the colours of their pistols, the seconds, "지금 시작" for whoever has opened it (onGo), "그만두기" (onStop)
//        ui.isOpen (a card) · ui.close() · ui.hint() -> text | null        the line at the lower edge: what to do now
//   js/hall-water-cat.js    (D)  Hall.waterCat.create(h) -> aide        MY CAT HELPS (CATS). h: js/hall-cat-plan.js, THE SCREENS, and play: { give(n), warn(id), told(n) }
//        aide.begin(game) · aide.update(dt, game) · aide.end() · aide.state { n, in } | null: shots a delivery has, seconds until the next; null: no cat with me, or it does not know how
//   js/hall-water-net.js    (G)  Hall.waterNet: finding one another, and the line between the players of a round. MEMBERS, below
//   js/hall-water-data.js, updates/0139_water_fight.sql, the mock, the admin's figures   (H)  Hall.waterData: what the database is asked. MEMBERS, below
//   js/hall-water.js        (E, the main session)  Hall.water.create(h): joins all of it, across the rooms; js/hall.js, the site options
//
// ==================== MEMBERS ====================
// THE LINE. A round has a private channel of its own, 'water:<round uuid>' (Realtime), which only its players may enter (0139). What is said in there costs
// one message for the sender and one for each other player, so: a place SEND times a second while one moves out of doors, once on stopping, nothing indoors; a shot, a hit, a full pistol at once.
// Nothing of a fight is said in the garden's own channel but that one is being opened. Bystanders see the players run about as ever.
// WHO DECIDES. Everybody moves themselves and shoots themselves; WHETHER A SHOT HAS HIT IS DECIDED ON THE SCREEN OF WHOEVER IT WAS TO HIT, who says so to all. Till then the shooter sees it splash
// on the ground or on the doll, and counts nothing. A hit that is not possible (no such shot, twice, inside SHIELD, from too far) nobody counts.
//   game.join(id) …  Hall.waterGame knows remote players: players: [{ id, folk: false, remote: true }]
//        game.tell()              → [message, …] what has to be said since last asked, small plain objects, already thinned out to SEND · game.heard(id, message)      one of theirs; anything may stand in it: it is
//                                 checked. tell(true): I am leaving, say it all once more (then line.leave). players need i as well, 0 … 5, me too. When the time is over (left 0) the phase stays 'play' for 1.6 s, till everybody's
//                                 list has come; then 'over'. Whoever was a moment ago (LINE.back s) within LINE.hit metres of where a shot came down is hit: what one shoots at is a little old. Between two places they are led on and brought back softly (as js/hall-actors.js does), never jump about
//        game.gone(id)            they have left: out of the list of those one can hit; what they had stays on the board
//        game.report(id)          id: mine, instead of 'me' → { [id]: { hits, got } } as I have counted them, for the database
//        Two or more of these games wired together under node, with 60 … 250 ms between them and messages lost, must end with the same board
// FINDING ONE ANOTHER   js/hall-water-net.js   Hall.waterNet.create({ settings, me: () => id | null, garden: () => net, data: Hall.waterData, on }) -> line
//        line.open() -> Promise<{ ok, reason }>      I open a round: the database first (water_open), then everybody in the garden hears of it every CALL seconds until it begins (net.act { type: 'water', do: 'open', round, left, n }; without `do` it is the watering of plants) ·
//        line.heard(id, act)      from js/hall.js, on.act · line.invite: { round, by, left, n } | null what I could join just now · line.join() -> Promise<{ ok, reason }> · line.decline() I am not asked about that one again
//        line.lobby: { round, mine, left, players: [{ id, i }] } | null       i: 0 … 5, the place in TEAM, given by the database · line.go() whoever has opened it begins before LOBBY seconds are over ·
//        line.say(messages) · line.leave() · line.players · line.online       · line.finish(report) -> Promise<Prize | null>
//        on: { lobby(lobby | null, why), begin({ round, players: [{ id, i }], late }), message(id, m), gone(id), lost() }      why: 'alone' nobody came: practice is offered instead; late: seconds since the others have begun
//        It holds the channel (config private), presence tells who is there, somebody not heard of for GONE seconds is gone. A tab that is hidden, a phone that loses its line: leave quietly, the others go on
//   js/hall-water-data.js   Hall.waterData       none of it ever rejects; { ok: false, reason } instead
//        open() · join(round) · begin(round) · finish(round, report) · result(round) -> Prize { ok, done, place, fruits, have, kind: 'first' | 'part' | null, reason: null | 'daily' | 'same' | 'few' | 'odds' } · leave(round)
//        reasons of open and join: 'off' 'signin' 'busy' (with left: seconds) 'full' 'late' 'month' (this month's messages are used up) 'failed' · ready: bool, 0139 is there
// THE DATABASE (H)   water_rounds, water_players; all rights revoked; security definer functions water_open, water_join, water_begin, water_finish, water_result, water_leave, water_may_join(topic), admin_water_stats; policies for
//        'water:' topics on realtime.messages (broadcast and presence, never persistence). One round at a time in the garden, by a row lock; one that was never begun is void after a minute, one that was never finished after the round's time and a minute.
//        month: messages a round may cost (n * n * 3.6 a second) are added up when it begins; above waterMonthly none can be opened until the next month (Korea).
//        PRIZES. Everybody tells what they have counted. Settled when all have, or 15 s after the time is over. The board is the median of what was told, of those who told; for a first prize more than half of them must have the same
//        first. First: waterFirst2 with two players, waterFirst4 with three or four, waterFirst6 above that; everybody else who has told: waterPart. Two or more share the first place: each gets the first prize halved, rounded up.
//        At most waterFirstDaily first prizes and waterPartDaily others in 24 hours; the same two alone against one another are given prizes twice in 24 hours at most; nothing before four fifths of the time have really passed,
//        nothing with fewer than two who told. By fruit_change(user, n, 'water'); fruit_flow_kind as in 0136 and 'water' → 'water' (js/admin*.js knows its words).
//
// ==================== trying it out ====================
//   ?mock&garden&room=garden&water      I stand at the basket · &water=30 a round of so many seconds · &nowater · &waterfolk=N · &guest · &cat=all
//   &rivals=N        N members to play against who are only there on this computer, over the real messages (H.mockWater, js/hall-water-mock.js or js/hall-mock.js: G and H agree) · &nomembers
//   window.__hall.water: { game, show, ui, aide, start() }
"use strict";
(function (H) {
  const G = H.gardenPlan; if (!G) return;
  const num = (v, lo, hi, usual) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : usual);
  const on = s => !!s && s.waterFight === true && s.gardenEnabled === true && s.folkEnabled === true;
  const rules = s => ({
    seconds: 60 * num(s.waterMinutes, 1, 5, 3), shots: Math.round(num(s.waterShots, 1, 10, 6)), tank: Math.round(num(s.waterTank, 4, 30, 18)), soak: num(s.waterSoak, 0.5, 5, 1),
    folk: Math.round(num(s.waterFolk, 1, 3, 3)), level: Math.round(num(s.waterLevel, 1, 3, 2)), cat: s.waterCat !== false && s.catsEnabled === true,
  });
  // On the grass beside the way from the hall to the middle, clear of plots, pads, seats and the view from the hall's door.
  // r: how thick it is; reach: from how far away the button comes up; stand: where somebody goes who has pressed it; yaw: the way it is looked at from there.
  const BASKET = Object.freeze({ zone: 1, x: 2.2, z: 6.35, r: 0.34, reach: 1.35, stand: Object.freeze({ x: 1.35, z: 6.9 }), yaw: Math.atan2(-(2.2 - 1.35), -(6.35 - 6.9)) });
  // The signpost on the edge of the basket's stone, toward the way (on the other side the round buttons of an upright phone would hide it); yaw as three.js turns things: its board looks between the hall's door and
  // whoever stands at the basket. BLOCK: what nobody walks through, basket and post in one (two circles would leave a nook to be caught in).
  const SIGN = Object.freeze({ x: 1.72, z: 6.10, yaw: -0.28, tall: 1.4, half: 0.56, low: 0.68 }), BLOCK = Object.freeze({ x: 2.080, z: 6.288, r: 0.48 });
  // Three easels round the middle of the garden, each ten metres and more from the others. In the same shape as those of js/hall-monster-plan.js, and the big blot fills pistols here as well when it comes to the garden.
  // Measured against gardenPlan with every plot grown, both shops, the workshop and the tree of Christmas (scratch: 2027-01-02): from the edge of what one walks round (r) 1.1 m and more to anything solid, 1.0 to the nearest path, 1.1 to the
  // earth of a bed, 1.8 to a pad, 4 to a seat; all of them outside the view kept free before the hall, and outside safe(). Where one is sent to stand there is a pace free all round; for the second only so, looked at from the middle of the garden (a flower's plot is south of it).
  // The places where the big blot lands (monsterPlan.GARDEN) keep clear of these: whoever moves one measures those again. FILL: as there.
  const easel = (x, z, yaw) => Object.freeze({ x, z, yaw, r: 0.5, stand: Object.freeze({ x: x + Math.sin(yaw) * 1.25, z: z + Math.cos(yaw) * 1.25, yaw }) });      // yaw: the way one looks who stands before it
  const EASELS = Object.freeze([easel(-4.7, 5.85, 0.45), easel(6.9, 1.4, -1.2), easel(-1.1, -4.5, 0.2)]), FILL = 1.9;
  const GATE = G.GATES.hall, SAFE = 5.2;                // metres round the gate; and the paved place
  const safe = (x, z) => Math.hypot(x - GATE.x, z - GATE.z) < SAFE || G.offYard(x, z) < 0.3;
  H.waterPlan = Object.freeze({
    on, rules, safe, BASKET, SIGN, BLOCK, GATE, EASELS, FILL,
    // Among members: by the place the database gives them. The names of the colours are in js/i18n: waterTeam0 … waterTeam5.
    TEAM: Object.freeze(['#f08a6c', '#6aa9d8', '#6fb573', '#e9b23c', '#9d86cf', '#ea8fa8']), SEND: 4, LOBBY: 20, CALL: 4, GONE: 7,
    members: s => on(s) && s.waterMembers === true && s.hallShareEnabled !== false && s.gardenFruitEnabled === true,
    COUNT: 3, GAP: 0.42, HIT: 0.55, SHIELD: 2.5, LINE: Object.freeze({ hit: 0.75, back: 0.15 }),         // SHIELD counts from the hit on, the slow second included
    FLY: Object.freeze({ base: 0.25, per: 0.08 }), AIM: Object.freeze({ range: 7, angle: 0.95, lead: 0.5, blank: 5 }), SLOW: Object.freeze({ seconds: 1, speed: 0.5 }),
    STAINS: 14,
    // Who comes along, in this order: never one that js/hall-folk-body.js cannot make. color: theirs in the list of players, and of their pistol. me: mine.
    WHO: Object.freeze(['salgu', 'saesun', 'sopo', 'byeol', 'bopul', 'yeobaek']), COLOR: Object.freeze({ me: '#f08a6c', salgu: '#e9b23c', saesun: '#6fb573', sopo: '#6aa9d8', byeol: '#9d86cf', bopul: '#ea8fa8', yeobaek: '#7a6a5c' }),
    // CATS, by the tricks it has learnt. It looks out from the first day: 'near' of the game, a miaow, a sticker, its head toward them. From `fetch` on it brings paint:
    // every `every` seconds of play, [tricks, seconds], `load` shots, while it is with me in the garden. It is off for a moment and comes back with a drop of paint in its mouth.
    CATS: Object.freeze({ fetch: 3, load: 3, every: Object.freeze([[3, 20], [8, 15]]) }),
  });
})(window.Hall);
