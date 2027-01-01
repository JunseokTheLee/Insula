// Hall.monsterPlan — the blot that eats colours (먹보 얼룩, 2027-01-01, by the site owner's wish): twice a day at most it
// comes out of the sea into the ateliers' village, the members are told, and together they drive it off with water pistols that
// hold the colours of artworks. If they do not manage it in time, the village is grey for a day. This file is the agreement
// between everything about it: the rules, the places, the way it goes, and what each file offers the others. Numbers and words
// only, no THREE, no DOM. Needs hall-core.js, hall-garden-plan.js, hall-village-plan.js, hall-water-plan.js.
//
// ==================== what the site owner wants ====================
//   · a MONSTER, attacked and driven off by members together, in a limited time, and a penalty if they fail: the grey village
//   · everybody is told: a push to their phone, and a line with a button wherever they are in the hall
//   · one member alone can win it (three or four minutes), several win more easily. There are often only one or two
//   · pictures stay the heart of it: the paint is the colours of real artworks, on three easels that stand on the green meanwhile
// WHAT IT IS LIKE   A big soft round blot of ash-grey ink, as high as two dolls, that hops. Two large round eyes that look at people, a
//   wide mouth it swallows colours with: it is a monster, greedy and a little silly, not horrible: no teeth like knives, no blood. Each hit
//   leaves a splat in the colours of that very picture ON it, and they stay: at the end it is colourful all over, hiccups, bursts into drops of
//   colour and runs off into the sea as a tiny blot. (Dolls have neither mouth nor moods, as ever: the monster is no doll.)
// NEVER   · a plant, a house, furniture, a cat or an artwork that is harmed, anything at all that is lost (BROKEN things mend) · a doll hurt, thrown out or sad: ink only slows it a
//     moment and leaves a grey splash on it · a ranking, a tally, who hit how often: only "5명이 함께 물리쳤어요" · a name, or who was not there · a word of
//     blame when it got away · a fight that begins by itself: one takes a pistol by pressing a button, whoever does not is not aimed at · paint on the artworks ·
//     a pistol in the hall or an atelier: it is put away outside the village
//
// ==================== an appearance ====================
// { id: uuid, village: 1…, seed: int, age: seconds since it came, need: hits it takes, hits, fighters, state: 'here' | 'won' | 'lost', mine: hits of mine the database knows of }, from the database.
// The DATABASE decides when: each day two times, chosen anew every day, one in the hours from monsterNoon on and one from monsterEvening on (monsterSpan hours each, Korea; monsterPerDay 1: the
// evening only). From that minute till the end of those hours THE FIRST MEMBER IN THE HALL who asks brings it out. So it never comes while nobody is there. Every page in the hall asks when it opens and then
// again at the moment the answer named (next, a minute at most): thus all of them know within seconds, without a message.
// AN ADMIN can call it as well (admin_monster_call, the button on the admin page), whatever the hour: gather is 180 then, whatever monsterGather says. So what counts is always the
// total and gather of the appearance, not those of the site options. The two of that day come all the same.
//   age 0 … gather         COMING: a large shadow comes nearer under the water, the sea bubbles; easels rise; pistols may be taken and filled. It cannot be hit
//   gather … total         HERE: it hops about the green from STOPS to STOPS, throws ink, can be hit
//   PHASES                 by how much of `need` is done: 1, from 1/3 on 2 (three small blots jump round it, hits on them count as well), from 2/3 on 3 (they are gone, it throws faster)
//   hits >= need           won, at once for everybody who asks next; age >= total: lost
// WHERE IT IS FOLLOWS FROM ITS SEED AND AGE ALONE (way, at below): the same on every screen, without a message. Hits, phases and who is there never change its way.
// need(n) for n fighters (whoever has hit LEAST times: one who tries it once and goes leaves nobody more to do): the database counts; the formula is here for the mock and the words.
// HELPERS   fewer than three fighters: the village's people come and shoot, too: 3 - n of them. They are for company: what they hit is not counted (need is low enough for one alone).
//
// ==================== in the garden, and from there into the hall ====================        (2027-01-02, by the site owner's wish)
// An appearance with village 0 comes to the garden all of us share (zone 1) instead of a village: monsterGarden per cent of them (site option, 50), by the DATABASE, never while a round of the water fight is on there.
// It is the same fight, with the same need, helpers, ink, small ones and prize. What is another:
//   gather … INTO          it hops about the garden. INTO = gather + 0.4 of the rest of its time. Three easels stand in the garden as on the green of a village: waterPlan.EASELS, those of the water fight
//   INTO                   it is on the stop before the hall's door just then, leaps to the door (gardenPlan.GATES.hall), makes itself thin and is through it: IN = 6 seconds, half of them on each side, in which it cannot be hit, throws nothing and is in nobody's way
//   INTO + IN … total      it has come down on the first of the stops in the FIRST MAIN ROOM (room 'main-0'), through that room's door to the garden, and hops about between the walls. There are no easels: whoever stands before any picture on a wall, or a stall,
//                          for rules.soak seconds fills up there, and again and again as long as they stay, as at an easel. Everybody in the garden is told, with a button to follow; walking through the door does as well, and THE PISTOL STAYS IN ONE'S HAND
//   won                    wherever it is then. In the hall the tiny one runs out by the garden door. No rainbow in there; in the garden there is one
//   lost                   it laughs and is off by the garden door, or into the sea. NO PENALTY: the garden and the hall never turn grey, have no stains and nothing broken. The card says so kindly
//   where(event, rules, age) → { room: 'village:N' | 'garden' | 'hall', in: 0…1 while it goes through the door, else null }       the same for everybody, from its age alone: 'hall' from in = 0.5 on
//   times(event, rules) → { gather, total, into }      in seconds of its age; for a village `into` means nothing
// PLACES. What was fixed for a village is a place now: place(event, rules, age, hall) → { key: 'village' | 'garden' | 'hall', STOPS, NEXT, EASELS, SEA | null, SHORE, W, D, from: [x, z, y] where it comes in, gate: { x, z, yaw } the door between the two | null, low: bool a ceiling, so lower leaps,
//                                                     clear(a, b), way(a, b), sight(a, b) no wall between, floor(from, to, r) where something thrown comes down: r from walls and easels }      hall: Hall.world.plan of 'main-0'. Always the same object for the same place; null in the hall without its plan
//             in the hall also: out [x, z, y] beyond its door · walks(x, z) · peace 0…5 how near to the pictures it has to come (below) · EASELS are all the PICTURES of that room, on walls and stalls: { x, z, yaw, r: 0, work, stand }
//   garden: STOPS such that R round each there is no plot, pad, bench, post, shop, basket or easel, each within WIDER (6.05 m: over the bed in the middle) of another; the last is the door's own. Chosen once and written down, measured against gardenPlan and waterPlan.EASELS:
//           WHOEVER MOVES ONE OF THOSE measures the stops again
//   hall:   hallStops(plan) works them out from the ground plan of main-0 (js/hall-world.js plan: the same for everybody), with R to walls, benches, pots, stalls and doors, and 1.6 m clear before every picture where there is room for it. At least four, mostly fourteen, 2.7 m apart.
//           When a room is too full for that, it gives way step by step (PEACE): its middle 2.75 m from whoever stands before a picture, then 2.2, 1.6, 1, and at last it only must not touch what stands there. With no spot at all it stays before the door and hops there
//   way(event, rules, hall) and at(list, age) as before, with the room each leg is in: at(…).room, .in, and .thin 0…1 how thin it has made itself for the door. For a village both give the very same numbers as they did. A leg has a and b, [x, z, y] each: take those and not STOPS[from], for
//           from and to are -1 at the door. Without `hall` the list ends there
// IN THE HALL paint never touches a picture, a frame or a wall: what misses falls on the floor and is gone after some seconds; a shot ends at the wall. Who has no pistol and looks at pictures is not aimed at, as ever, and it keeps 1.6 m away from whoever stands still before one.
// The pistols are allowed in main-0 only as long as it is there. In all other rooms, and for the water fight, the hall stays as it was.
//
// WHO MAKES WHAT OF THIS   plan and game (K) · what is seen in the garden and the hall: js/hall-monster-show.js, -body.js (A) · easels in the garden, and the water fight's: js/hall-monster-land.js, js/hall-water*.js (E) · words, banner "따라 들어가기", cards: js/hall-monster-ui.js, i18n (C) ·
//   the database 0147, its data file, the mock, the push's and the bell's words, the option and the admin's figures (D) · js/hall-monster.js, js/hall.js (main session)
// TRYING IT OUT   &monster&at=garden it has just landed in the garden · &at=hall it has just come into the hall (with room=main) · &at=door ten seconds before it goes in
//
// ==================== the grey village (the penalty) ====================
// Lost: from that moment on, for monsterGreyHours (24), houses, grass, paths, plants, fences and gifts of THAT village have lost their colour: pale, soft, washed out, still light: not
// dark, not frightening. Dolls, cats, the sky, the sea and the pictures on the easels keep theirs. STAINS (20) large blots of ink lie about. Meanwhile the FRUITS of plants in that village's yards cannot
// be picked (nothing is lost: they wait). Everything else goes on as ever. It is over when · the hours are up · all stains are washed off: anybody with a pistol, WASH hits each; the easels stand there as long · the next monster is driven off.
// With each stain that goes, colour comes back round it. BROKEN   what the village has in common (gifts on the common ground, benches, jars) leans and is cracked meanwhile, each thing with the stain nearest to it: washed, it
// hops back into its place, whole. It is only seen: nothing is gone, one walks as ever, the database knows nothing of it. Nobody's own house, yard things or plants are broken, they only lose their colour.
// WON   Whoever has hit at least LEAST times is given monsterFruits; a rainbow stands over the village for BOW seconds.
//
// ==================== who makes what ====================
//   js/hall-monster-game.js  (B)  Hall.monsterGame.create({ rules, land, rng, event, hall }) -> game      THE FIGHT AS I SEE IT. Pure: no THREE, no DOM, no clock of its own, no Math.random; runs under node
//        land: Hall.gardenLand.catLand(zone) { stands, way, clear } · rng: () => 0…1 · event: an appearance. Works like js/hall-water-game.js, whose `events` and `players` it imitates so that js/hall-water-show.js can draw the pistols and squirts
//        game.update(dt, me)      me: { x, z, yaw, vx, vz, here, room } here: I am in the room it is in (game.room); room: which of them I am in myself, 'garden' | 'hall' | 'village:N' (without: where it is). game.events: what happened in this step
//        game.room, game.place, game.in      where it is now: as where() and place() have it · game.into · game.gather      (land: what one can walk on where it comes ashore: catLand(zone(event.village)). hall: the plan of 'main-0', for an appearance with village 0)
//        game.due                 tell the database at once: need is reached, or the time is over
//        game.sync(event, told)   told: the game.mine this answer already counts (without: event.mine). The database has answered: age (corrected softly, never jumping back more than it must), need, hits, fighters, state. Hits I have and have not told yet are added to what is shown
//        game.armed = bool        I have a pistol (set by Hall.monster). Not armed: I see everything, am neither aimed at nor able to shoot
//        game.phase 'coming' | 'here' | 'won' | 'lost' · game.age · game.left seconds till the end · game.stage 1 | 2 | 3 · game.done 0…1 of need · game.fighters
//        game.monster { x, y, z, yaw, r, hop: 0…1 or null, squash: -1 flat (it lands) … 0 … 1 stretched upward (it leaps), mood ('throw' from half a second before the ink leaves it): 'coming' | 'rest' | 'hop' | 'throw' | 'hiccup' | 'gone', thin: 0…1, in: 0…1 | null }      y: how high its foot is
//        game.minions [{ id: 'm0'…'m2', x, y, z, r, on }]
//        game.players [{ id, folk, x, z, yaw, vx, vz, here, room, shots, slow, colors, doing }]   here: to be seen in the room I am in. me first as 'me', then the helpers by their key (waterPlan.WHO). Never through what cannot be walked through, never closer than they must
//        game.aim() -> { id: 'monster' | 'm0'…, x, y, z } | null · game.fire() -> bool · game.wants(work) · game.fill(work, colors) -> shots added, as often as one likes · game.give(n, colors) (the cat) · game.mult how fast I may go, 0…1
//        game.mine                how many of my shots have hit, all told: what the database is told · game.say() -> [shot, …] mine since last asked, for the others: [x, z, tx, ty, tz, seconds ago, '#rrggbb'] · game.heard(id, shots)   everything in it is checked
//        game.solid(x, z, r) -> { x, z } | null     where somebody has to step aside to who stands in the monster
//        events   { type: 'come' } · 'land' { x, z } (a hop ends: the ground shakes) · { type: 'shot', by, from: { x, z }, to: { x, y, z }, t, color, for } · { type: 'hit', by, on: 'monster' | 'm0'…, x, y, z, dx, dz, color, colors } ·
//                 { type: 'miss', by, x, z, color } · { type: 'ink', from: { x, y, z }, to: { x, z }, t } it has thrown at me or a helper · { type: 'inked', on: 'me' | key, x, z, dx, dz } · { type: 'splash', x, z } ink that hit nobody ·
//                 { type: 'stage', n } · { type: 'pop', id, x, y, z } a small blot is gone · { type: 'empty' } · { type: 'filled' } · { type: 'last' } thirty seconds left · { type: 'door' } it goes for the hall's door, once · { type: 'room', room } it is in another room now · { type: 'won' } · { type: 'lost' }
//        The rules of the pistol (GAP, tank, fill, FLY) are waterPlan's. What is thrown at me can be seen coming and stepped out of: INK. An armed player of average skill, alone, needs 3 to 4 minutes
//   js/hall-monster-body.js  (A)  Hall.monsterBody.create({ THREE, reduced, seed }) -> body       THE MONSTER ITSELF: group, pose({ squash, mood, look: { x, z } | null, stage, done, t }), splat({ x, y, z (world), colors }), burst() -> Promise, dispose(); also small() for the
//        three little ones and for the tiny one that runs off. At most 3 draw calls and 9,000 triangles for the big one, 1 for all small ones together. The splats as js/hall-water-paint.js does it: in the material, no mesh for each
//   js/hall-monster-show.js  (A)  Hall.monsterShow.create({ THREE, world, actors, settings, reduced }) -> show      WHAT IS SEEN OF THE FIGHT
//        show.enter(village) (0: elsewhere) · show.leave() · show.begin(game) -> Promise · show.update(dt, game | null) once a frame after actors.update · show.end(how: 'won' | 'lost' | null) -> Promise · show.arm(on) my pistol, and that helpers have theirs ·
//        show.kick() · show.ring(id | null) · show.vivid(color) · show.busy · show.near { x, y, z } | null where the camera should leave room for it · show.hit(hit | null, event) whether a tap meant the monster (it is not in world.pick)
//        The shadow in the sea, the bubbles, its coming, hops, shaking ground (small: with `reduced` not at all), ink in the air and on the ground, the burst, the tiny blot running to the sea; the pistols and squirts of me, the helpers and the others: those of js/hall-water-show.js
//   js/hall-monster-land.js  (E)  Hall.monsterLand.create({ THREE, world, actors, settings, reduced }) -> land       WHAT THE PLACE IS LIKE
//        land.enter(village) · land.leave() · land.update(dt) · land.busy
//        land.easels(works | null)   three works at EASELS, rising out of the grass, or away · land.before(x, z, yaw) -> { i, work, colors, wait } | null      the easel I stand before; colors: of its picture, [] till it has come · land.pick(hit or ray as world.pick has it) -> { kind: 'easel', i, work, stand } | null
//        land.grey(0…1, stains: [bool × 20] | null)   how grey it is; which stains are still there; fades over FADE s · land.stain(x, z, r) -> i | -1      the stain a shot there hits · land.splash(i, hits, color) it is being washed · land.bow(0…1)   the rainbow, over that village, whatever the sky does
//        land.blocks [{ x, z, r }] of what stands there just now
//   js/hall-monster-data.js, js/hall-monster-net.js, updates/0140_monster.sql, the mock, the push, the bell, the admin's figures   (D)  see THE DATABASE
//   js/hall-monster-ui.js, css/hall-monster.css, its words in js/i18n   (C)  Hall.monsterUi.create({ stage, mount, row, hide, sure, sound, settings, reduced, on }) -> ui       BUTTONS, CARDS, LINES
//        on: { go() to the village · arm() take a pistol · stop() put it away · fire(down) · work(work) see it large · mute(on) · join() sign up }
//        ui.news({ kind: 'come' | 'here' | 'won' | 'lost' | 'grey', left, far: bool } | null)     the small banner wherever I am: what is going on and, when far, "마을로 가기"; it can be put away, and comes up once for each of them
//        ui.offer({ wash: bool } | null) -> bool      the button in the row: "물총 들기", or "얼룩 씻기" · ui.card(rules, wash) -> Promise<bool>     the first time in this browser: three little pictures, "시작"; later not at all
//        ui.play('fight' | 'wash' | null)     the controls: what is left of the time, the monster's colour filling up (a round blot, not a bar of life with numbers), how many we are, my tank, the large button, a way to stop
//        ui.update({ phase, left, done, stage, fighters, shots, tank, colors, aim, soak: 0…1, slow, stains, cat })     every frame, cheap: writes only what has changed
//        ui.filled(work, added, shots) · ui.hit() ink on the edge of the screen, never over the middle · ui.cat(n) · ui.hint() -> text | null · ui.keep { top } what the row above must stay clear of
//        ui.over({ how: 'won' | 'lost', fighters, works, prize: Promise<{ ok, fruits, have, reason }> }) -> Promise      THE PICTURES WE USED, with title and artist, each can be opened · ui.signUp()   a guest who wants to help: js/hall-join.js's kind of words · ui.isOpen · ui.close()
//        ui.muted(on)   the line in the menu that switches the push off and on, built by ui.menu() -> element
//   js/hall-monster.js       (the main session)  Hall.monster.create(h): joins all of it; js/hall.js; the site options and their card on the admin page; CLAUDE.md, privacy pages, DevLog
//
// ==================== THE DATABASE (D) ====================
//   js/hall-monster-data.js   Hall.monsterData      none of it ever rejects; { ok: false, reason } instead
//        look(village?) -> { ok, event: Appearance | null, grey: { id, village, left, stains: [bool × 20] } | null, bow: { village, left } | null, next: seconds | null, quiet: bool, muted: bool, reason }      a member's may bring it out; a guest's only reads. next: when it is
//             worth asking again (the time it comes, or the end of this one; a minute at most, for an admin may call it). quiet: this month's messages are used up: the line stays shut, the fight goes on
//        tell(id, mine) -> { ok, event }      mine: game.mine, always the total. Every TELL seconds while I have hit something, and once at the end
//        result(id) -> { ok, state, fighters, fruits, have, reason: null | 'few' | 'off' | 'late' }      asked as often as one likes, given once
//        wash(id, i) -> { ok, grey }      stain i is gone · mute(on) -> { ok, muted } · ready: bool, 0140 is there
//   js/hall-monster-net.js    Hall.monsterNet.create({ me: () => id | null, on: { shots(id, list), n(count) } }) -> line: join(id) · say(shots) · leave() · online · n      one private channel 'monster:<id>', members only. What I have shot, together in ONE message every
//             max(SEND, n * 0.25) seconds, none when there was nothing. No places: those the village's own channel tells. Hits are never said: they go to the database
//   updates/0140_monster.sql   tables with all rights revoked; monster_look(p_village), monster_tell(p_event, p_hits), monster_result(p_event), monster_wash(p_event, p_stain), monster_mute(p_on), monster_may_join(p_topic), admin_monster_call(), admin_monster_stats(); policies for 'monster:' topics (broadcast and presence,
//             never persistence). One appearance at a time. No timer anywhere: what is over is settled by whoever asks next, as of the moment it was over
//        monster_tell takes no more than one hit for each GAP seconds since gather (and since this member's last word), and only whole numbers that do not go down
//        Notifications: type 'monster', one for every member who has finished signing up, has not muted it and is not the one who brought it out (an admin who called it is told); the one before is replaced, and all unread ones are deleted when it is over. The push lives only as long as the
//             appearance (TTL: 0140 cannot say it, functions/push reads how long is left from the row) and opens /{lang}/hall?monster
//        garden_pick and cat_fruits leave the plants of a grey village alone: reason 'grey'
//
// ==================== trying it out ====================
//   ?mock&garden&village=3&room=village&monster           it has just landed · &monster=coming · &monster=590 so old, in seconds · &monster=grey (&stains=3 left) · &monster=won · &monster=soon it comes in ten seconds, wherever I am
//   &need=20 hits it takes · &fighters=N others who hit it, too · &monsterlost: answers do not arrive · &nomonster · &guest · window.__hall.monster
//   Hall.monsterPlan.fake({ age, need, … }) -> an appearance, for trying a part by itself
"use strict";
(function (H) {
  const G = H.gardenPlan, V = H.village, P = H.waterPlan; if (!G || !V || !P) return;
  const num = (v, lo, hi, usual) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : usual);
  const on = s => !!s && s.monsterEnabled === true && s.villageEnabled === true && s.gardenEnabled === true && s.atelierEnabled === true;
  const rules = s => ({
    ...P.rules(s), total: 60 * num(s.monsterMinutes, 5, 20, 10), gather: 60 * num(s.monsterGather, 1, 5, 3), strength: num(s.monsterStrength, 25, 400, 100) / 100,
    fruits: Math.round(num(s.monsterFruits, 0, 30, 5)), greyHours: num(s.monsterGreyHours, 0, 72, 24),
  });
  const need = (fighters, strength = 1) => Math.max(10, Math.round((80 + 55 * Math.max(0, fighters - 1)) * strength));

  // Three easels on the green. yaw: as one looks who stands before it; stand: where that is.
  const easel = (x, z, yaw) => Object.freeze({ x, z, yaw, r: 0.5, stand: Object.freeze({ x: x + Math.sin(yaw) * 1.25, z: z + Math.cos(yaw) * 1.25, yaw }) });      // (one looks the way (-sin, -cos): so one stands on the other side)
  const FILL = 1.9;             // whoever stands so near the middle of an easel fills up there: from any side, whatever they look at, and as often as they like (told by the user 2027-01-01: before, only in front of the picture, facing it, and each picture once)
  const EASELS = Object.freeze([easel(-7.4, 2.5, 0), easel(7.4, 2.5, 0), easel(0, -2.9, 0)]);      // (the pictures to the houses: seen by whoever comes, and the thing and the sea are behind them while one fills up)

  // Where it comes down between two hops: each with room for R all round it. y: the edge of the well. Only what is within HOP metres of one another is one hop.
  const R = 1.15, HOP = 5.3, REST = [3.4, 2.2], LEAP = 1.15, RAGE = 120;      // seconds of rest at first and in the last RAGE seconds · seconds in the air
  const STOPS = Object.freeze([[0, -9, 0], [0, -6.4, 0], [-2.2, -5.3, 0], [2.2, -5.3, 0], [-5.6, -2.3, 0], [5.6, -2.3, 0], [-7.8, -0.5, 0], [7.8, -0.5, 0], [-9.3, 1, 0], [9.3, 1, 0], [-11.5, 0.7, 0], [11.5, 0.7, 0], [-4.7, 3.4, 0], [4.7, 3.4, 0], [0, 4.5, 0], [0, 0.6, 0.62]].map(Object.freeze));
  const NEXT = STOPS.map((a, i) => STOPS.map((b, j) => j).filter(j => j !== i && Math.hypot(a[0] - STOPS[j][0], a[1] - STOPS[j][1]) <= HOP));
  const SHORE = V.site.D / 2, SEA = Object.freeze({ x: 0, z: -SHORE - 8, r: 2.6 });      // SHORE: how far from the middle the village ends at the sea (z: -SHORE); it is larger than the garden. The shadow in the water comes from SEA, and up to there

  // ---- the garden (THE GARDEN AND THE HALL, above) ----
  // Measured against all that stands and grows there, both shops, the workshop, the basket, the pads and the easels (2.3 m from each, and from where one stands before it): 1.15 m and a little more round each. The first is where it lands, coming out of the sea; the last is before the hall's door.
  const GARDEN = Object.freeze([[1.2, -11.4, 0], [1.2, -8.5, 0], [-0.1, -6.7, 0], [1.8, -1.2, 0], [5, -7, 0], [8.9, -7.7, 0], [11.5, -6.6, 0], [5.1, -2.3, 0], [0, 2.5, 0], [-0.8, 6.7, 0], [-4.5, 9.4, 0], [-1.5, 9.6, 0], [1, 10.6, 0], [-3.6, 11.3, 0], [4.3, 7.3, 0], [3.6, 4.4, 0], [0, 13, 0]].map(Object.freeze));
  const WIDER = 6.05, links = (stops, most, may = () => true) => stops.map((a, i) => stops.map((b, j) => j).filter(j => j !== i && Math.hypot(a[0] - stops[j][0], a[1] - stops[j][1]) <= most && may(a, stops[j])));      // WIDER: so far is one hop there: over the bed in the middle
  const GNEXT = links(GARDEN, WIDER), DOORSTEP = GARDEN.length - 1, IN = 6, SHARE = 0.4, THIN = 0.8;      // THIN: s in which it makes itself thin, or wide again
  // Three easels: those of the water fight (js/hall-water-plan.js); these only as long as it has none.
  const GEASELS = Object.freeze(Array.isArray(P.EASELS) && P.EASELS.length ? P.EASELS.map(e => (e.stand && e.r ? e : easel(e.x, e.z, e.yaw || 0))) : [easel(-4.7, 5.85, 0.45), easel(6.9, 1.4, -0.5), easel(-1.1, -4.5, 0.2)]);

  // ---- the first main room ----
  // From its ground plan alone (js/hall-world.js, plan), so the same for everybody who has the same works. gap: how far a spot is from something on the floor; on: a spot before a wall.
  const gap = (b, x, z) => (b.r ? Math.hypot(x - b.x, z - b.z) - b.r : Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2)));
  const before = (w, u, d) => ({ x: w.x + w.r.x * u - w.f.x * d, z: w.z + w.r.z * u - w.f.z * d }), cm = v => Math.round(v * 100) / 100;
  const PEACE = Object.freeze([      // from the best on: how far its middle is at least from whoever looks at a picture, from a door, from somebody who sits, from where one comes in, and how far its skin from what stands there
    { art: R + 1.6, door: R + 1.5, seat: R + 0.75, enter: 2.6, free: 0.15 }, { art: 2.2, door: R + 1.2, seat: R + 0.6, enter: 2, free: 0.1 }, { art: 1.6, door: R + 0.9, seat: R + 0.45, enter: 0, free: 0.05 }, { art: 1, door: R + 0.6, seat: R + 0.3, enter: 0, free: 0 }, { art: 0, door: R, seat: R, enter: 0, free: 0 },
  ]), MANY = 14, ENOUGH = 7, FEW = 4, APART = 2.7;
  const LOW = 1.3, BENCH = 0.5;      // m: how high it leaps at most below a ceiling (its head is at 3.9 then; the ceiling at 4.6) · so high must its foot be over a bench
  const rise = (d, low) => Math.min(0.7 + 0.28 * d, low ? LOW : Infinity);
  // hallStops(plan) -> { STOPS, NEXT, peace: which of PEACE it had to put up with, from, out }. The first stop is the one nearest to the garden's door; the others grow from it, where the pictures and the sea are in sight. In a room of any size they stay
  // together: nobody runs thirty metres after it. Every number is rounded before it is compared: no screen decides otherwise because its sines end in another digit.
  function hallStops(p) {
    const gate = p.doors.find(d => d.kind === 'gate') || { wall: p.walls[0], u: 0 }, from = before(gate.wall, gate.u, 0.55), out = before(gate.wall, gate.u, -0.6);
    const arts = p.arts.map(it => standOf(it)), doors = p.doors.map(it => before(it.wall, it.u, 0)), enter = { x: p.view || 0, z: p.D / 2 - 3.3 }, W = p.W / 2, D = p.D / 2, far = (q, x, z) => Math.hypot(q.x - x, q.z - z);
    // A spot for every half metre, in a small room for every quarter; none further from the garden's door than they can come to lie.
    const spots = [], K = p.W * p.D > 300 ? 2 : 4; for (let i = Math.ceil((R - W) * K); i <= (W - R) * K; i++) for (let j = Math.ceil((R - D) * K); j <= (D - R) * K; j++) {
      const x = i / K, z = j / K, away = far(from, x, z); if (away > 17) continue; let free = Math.min(W - 0.15 - Math.abs(x), D - 0.15 - Math.abs(z)) - R; for (const b of p.blocks) { if (free < 0) break; free = Math.min(free, gap(b, x, z) - R); } free = cm(free); if (free < 0) continue;
      const least = l => { let m = 99; for (const q of l) m = Math.min(m, far(q, x, z)); return cm(m); }; spots.push({ x, z, free, art: least(arts), door: least(doors), seat: least(p.seats), enter: cm(far(enter, x, z)), gate: cm(away), near: 99, asked: 0, ok: false });
    }
    // Over benches, not over walls, easels or pots that are higher than it leaps just there.
    const easels = new Set(p.stalls.map(it => it.floor)), tallOf = k => (k.wall || easels.has(k) ? Infinity : k.r ? (k.r > 0.6 ? 0.8 : 1) : BENCH), over = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.2), top = rise(d, true); for (let i = 1; i < n; i++) { const q = i / n, x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q, y = 4 * q * (1 - q) * top; for (const k of p.blocks) if (y < tallOf(k) && gap(k, x, z) < R * 0.7) return false; } return true; };
    let best = null; for (let level = 0; level < PEACE.length; level++) {
      const q = PEACE[level], l = spots.filter(s => s.art >= q.art && s.door >= q.door && s.seat >= q.seat && s.enter >= q.enter && s.free >= q.free), stops = []; if (!l.length) continue;
      const first = l.reduce((m, s) => (s.gate + (s.gate < 3 ? 3 : 0) < m.gate + (m.gate < 3 ? 3 : 0) ? s : m)), eye = { x: first.x * 0.6, z: first.z * 0.4 };
      for (const s of l) { s.near = 99; s.asked = 0; s.ok = false; s.cost = cm(far(eye, s.x, s.z) + Math.max(0, s.art - 4) * 0.8 - Math.min(0.5, s.free)); } l.sort((a, b) => a.cost - b.cost || a.x - b.x || a.z - b.z);
      // (near: how far the nearest stop is; ok: one can get there from one of them, and asked: so many of them have been asked already)
      const take = s => { stops.push([s.x, s.z, 0]); for (const q of l) q.near = Math.min(q.near, cm(Math.hypot(s.x - q.x, s.z - q.z))); }, reached = s => { while (!s.ok && s.asked < stops.length) { const k = stops[s.asked++]; s.ok = cm(Math.hypot(k[0] - s.x, k[1] - s.z)) <= HOP && over(k, [s.x, s.z]); } return s.ok; };
      take(first); while (stops.length < MANY) { const to = l.find(s => s.near >= APART && s.near <= HOP && reached(s)); if (!to) break; take(to); }
      if (!best || stops.length > best.stops.length) best = { stops, level }; if (stops.length >= (level < 2 ? ENOUGH : FEW)) break;
    }
    // (Nothing at all: a room so full that it finds no place. It stays before the door then, and hops on the spot.)
    if (!best) best = { stops: [[cm(from.x + (out.x < from.x ? 1 : out.x > from.x ? -1 : 0) * 1.2), cm(from.z + (out.z < from.z ? 1 : out.z > from.z ? -1 : 0) * 1.2), 0]], level: PEACE.length };
    const STOPS = Object.freeze(best.stops.map(Object.freeze)); return { STOPS, NEXT: links(STOPS, HOP, over), peace: best.level, from, out };
  }
  // Where one stands to look at a picture of that room: as js/hall-world.js has it.
  const standOf = it => (it.stand ? { ...it.stand } : { ...before(it.wall, it.u - 0.25, 2.05), yaw: it.wall.yaw });

  // The floor of that room for whoever walks there without the room itself (the village's people), and for what falls on it. As catLand of js/hall-garden-land.js: way, clear; and
  //   floor(from, to, r) -> { x, z }   where something that was meant for `to` comes down: r from the walls, and not behind a wall or an easel that stands between · sight(a, b): neither of those between the two
  function hallLand(p) {
    const B = H.BODY_R, KEEP = 0.15, CELL = 0.1, W = p.W / 2, D = p.D / 2, NX = Math.ceil(p.W / CELL), NZ = Math.ceil(p.D / CELL), shut = new Uint8Array(NX * NZ), { clamp, lerp } = H.util;
    for (const b of p.blocks) { const w = (b.r || b.w / 2) + B, d = (b.r || b.d / 2) + B; for (let j = Math.max(0, Math.floor((b.z - d + D) / CELL)); j <= Math.min(NZ - 1, (b.z + d + D) / CELL); j++) for (let i = Math.max(0, Math.floor((b.x - w + W) / CELL)); i <= Math.min(NX - 1, (b.x + w + W) / CELL); i++) if (gap(b, (i + 0.5) * CELL - W, (j + 0.5) * CELL - D) < B - 0.02) shut[j * NX + i] = 1; }
    const walks = (x, z) => Math.abs(x) <= W - B - KEEP + 0.02 && Math.abs(z) <= D - B - KEEP + 0.02 && !shut[Math.floor((z + D) / CELL) * NX + Math.floor((x + W) / CELL)];
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.16); for (let i = 1; i < n; i++) if (!walks(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n))) return false; return true; };
    const tall = [...p.blocks.filter(b => b.wall), ...p.stalls.map(it => it.floor)], hangs = (x, z, r) => tall.some(b => gap(b, x, z) < r);
    const sight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12); for (let i = 1; i < n; i++) if (hangs(lerp(a.x, b.x, i / n), lerp(a.z, b.z, i / n), 0.02)) return false; return true; };
    function floor(from, to, r = 0.3) {
      const end = { x: clamp(to.x, r - W, W - r), z: clamp(to.z, r - D, D - r) }, n = Math.ceil(Math.hypot(end.x - from.x, end.z - from.z) / 0.1); let at = null;
      for (let i = 0; i <= n; i++) { const x = n ? lerp(from.x, end.x, i / n) : end.x, z = n ? lerp(from.z, end.z, i / n) : end.z; if (i && hangs(x, z, 0.02)) break; if (!hangs(x, z, r)) at = { x, z }; } return at || { x: clamp(from.x, r - W, W - r), z: clamp(from.z, r - D, D - r) };
    }
    // One turns at the corners of what stands there.
    let nodes = null, near = null; function corners() {
      nodes = []; near = []; const q = B + 0.1, add = (x, z) => { if (walks(x, z) && nodes.every(k => Math.hypot(k.x - x, k.z - z) > 0.3)) nodes.push({ x, z }); };
      for (const b of p.blocks) if (b.r) { const n = b.r > 0.6 ? 10 : 4; for (let i = 0; i < n; i++) { const a = (i + 0.5) * H.util.TAU / n, k = (b.r + q) / Math.cos(Math.PI / n); add(b.x + Math.cos(a) * k, b.z + Math.sin(a) * k); } } else for (const s of [-1, 1]) for (const t of [-1, 1]) add(b.x + s * (b.w / 2 + q), b.z + t * (b.d / 2 + q));
      for (const a of nodes) near.push([]); nodes.forEach((a, i) => { for (let j = i + 1; j < nodes.length; j++) { const d = Math.hypot(a.x - nodes[j].x, a.z - nodes[j].z); if (d < 14 && clear(a, nodes[j])) { near[i].push([j, d]); near[j].push([i, d]); } } });
    }
    function way(a, b) {
      if (clear(a, b)) return [{ x: b.x, z: b.z }]; if (!nodes) corners();
      const n = nodes.length, best = nodes.map(q => (clear(a, q) ? Math.hypot(q.x - a.x, q.z - a.z) : Infinity)), last = nodes.map(q => (clear(q, b) ? Math.hypot(q.x - b.x, q.z - b.z) : Infinity)), prev = Array(n).fill(-1), done = Array(n).fill(false); let end = -1, total = Infinity;
      for (;;) { let i = -1; for (let j = 0; j < n; j++) if (!done[j] && best[j] < total && (i < 0 || best[j] < best[i])) i = j; if (i < 0) break; done[i] = true; if (best[i] + last[i] < total) { total = best[i] + last[i]; end = i; } for (const [j, d] of near[i]) if (best[i] + d < best[j]) { best[j] = best[i] + d; prev[j] = i; } }
      if (end < 0) return null; const out = [{ x: b.x, z: b.z }]; for (let i = end; i >= 0; i = prev[i]) out.unshift({ x: nodes[i].x, z: nodes[i].z }); return out;
    }
    return { way, clear, walks, sight, floor };
  }

  // ---- where it is ----
  const garden = e => !!e && e.village === 0, times = (e, rules) => { const gather = num(e && e.gather, 0, 3600, rules.gather), total = num(e && e.total, 60, 3600, rules.total); return { gather, total, into: gather + SHARE * Math.max(0, total - gather) }; };
  // where(event, rules, age) -> { room: 'village:N' | 'garden' | 'hall', in: 0…1 | null }
  function where(event, rules, age) {
    if (!garden(event)) return { room: `village:${event.village}`, in: null }; const { into } = times(event, rules), k = (age - into) / IN; return { room: k < 0.5 ? 'garden' : 'hall', in: k >= 0 && k < 1 ? k : null };
  }
  const same = (from, to) => ({ x: to.x, z: to.z }), lazy = f => { let it = null; return () => it || (it = f()); }, outdoors = zone => lazy(() => H.gardenLand.catLand(zone)), always = () => true;
  const open = zone => { const land = outdoors(zone); return { clear: (a, b) => land().clear(a, b), way: (a, b) => land().way(a, b), sight: always, floor: same }; };
  const TOWN = V.site, yards = new Map(), rooms = new WeakMap();
  const GREEN = Object.freeze({ key: 'garden', STOPS: GARDEN, NEXT: GNEXT, EASELS: GEASELS, SEA: Object.freeze({ x: 0, z: -G.D / 2 - 8, r: 2.6 }), SHORE: G.D / 2, W: G.W, D: G.D, from: Object.freeze([0, -G.D / 2 - 1.5, -0.6]), gate: Object.freeze({ x: 0, z: G.D / 2, yaw: Math.PI }), low: false, ...open(1) });
  function indoors(p) {
    if (!rooms.has(p)) { const s = hallStops(p), gate = p.doors.find(d => d.kind === 'gate'), at3 = before(gate ? gate.wall : p.walls[0], gate ? gate.u : 0, 0);
      rooms.set(p, Object.freeze({ key: 'hall', STOPS: s.STOPS, NEXT: s.NEXT, peace: s.peace, EASELS: Object.freeze(p.arts.map(it => { const w = before(it.wall, it.u, 0); return Object.freeze({ ...w, yaw: it.wall.yaw, r: 0, work: it.work, stand: Object.freeze(standOf(it)) }); })), SEA: null, SHORE: 0, W: p.W, D: p.D, from: Object.freeze([s.from.x, s.from.z, 0]), out: Object.freeze([s.out.x, s.out.z, 0]), gate: Object.freeze({ ...at3, yaw: gate ? gate.wall.yaw : 0 }), low: true, ...hallLand(p) })); }
    return rooms.get(p);
  }
  // place(event, rules, age, hall) -> what the ground is like where it is then. hall: the plan of 'main-0' (Hall.world.plan); without one null while it is in there.
  function place(event, rules, age, hall) {
    if (!garden(event)) { const n = event && event.village ? event.village : 1; if (!yards.has(n)) yards.set(n, Object.freeze({ key: 'village', STOPS, NEXT, EASELS, SEA, SHORE, W: TOWN.W, D: TOWN.D, from: Object.freeze([0, -SHORE - 1.5, -0.6]), gate: null, low: false, ...open(V.zone(n)) })); return yards.get(n); }
    return where(event, rules, age).room === 'garden' ? GREEN : hall ? indoors(hall) : null;
  }

  // way(event, rules, hall) -> [{ t, from, to, rest, room, a, b }]: hop k leaves STOPS[from] at age t, is at STOPS[to] at t + LEAP and rests there for `rest`. The first leaves the sea. The same list for everybody.
  // a, b: those two places, [x, z, y]. STOPS are those of the place where it is then. In the garden's: `gate` on the legs through the door, with c, where it has got to by the end of the rest; from and to are -1 there where it is none of the STOPS.
  // Without `hall` the list ends at the door.
  function way(event, rules, hall) {
    const r = H.util.rng((event.seed >>> 0) || 1), list = [], { gather, total, into } = times(event, rules), inGarden = garden(event);
    // From one stop to another, till `end`.
    function wander(p, room, t, end, well = -1) {
      let at = 0, last = -1; const add = (from, to, rest) => list.push({ t, from, to, rest, room, a: from < 0 ? p.from : p.STOPS[from], b: p.STOPS[to], low: p.low }); add(-1, 0, REST[0]); t += LEAP + REST[0];
      while (t < end) {
        if (room === 'garden' && into - t <= HOMING) { home(p, t, at, last); return; }
        const all = p.NEXT[at].length ? p.NEXT[at] : [at], open = all.filter(j => j !== last), late = t > total - RAGE, go = (open.length ? open : all).filter(j => j !== well || late), to = (go.length ? go : all)[Math.floor(r() * (go.length || all.length))], rest = (late ? REST[1] : REST[0]) * (0.8 + 0.5 * r());
        add(at, to, rest); last = at; at = to; t += LEAP + rest;
      }
    }
    // The last part in the garden: by whatever way, it is before the hall's door just when it is to go in.
    function home(p, t, at, last) {
      const left0 = into - t; let n = Math.min(WALKS.length - 1, Math.max(1, Math.round(left0 / CYCLE))); while (n < WALKS.length - 1 && !WALKS[n][at]) n++; while (n > 1 && left0 / n < LEAP + 0.4) n--;
      const rest = Math.max(0.2, left0 / n - LEAP); for (let left = n; left > 0 && t < into - 0.05; left--) {
        const all = p.NEXT[at].filter(j => WALKS[left - 1][j]), open = all.filter(j => j !== last), go = open.length ? open : all.length ? all : [p.NEXT[at].reduce((m, j) => (STEPS[j] < STEPS[m] ? j : m))], to = go[Math.floor(r() * go.length)];
        list.push({ t, from: at, to, rest, room: 'garden', a: p.STOPS[at], b: p.STOPS[to], low: false }); last = at; at = to; t += LEAP + rest;
      }
    }
    if (!inGarden) { wander(place(event, rules, 0), `village:${event.village}`, gather, total, STOPS.length - 1); return list; }
    wander(GREEN, 'garden', gather, into); while (list.length > 1 && list[list.length - 1].t >= into - 0.05) list.pop(); const end = list[list.length - 1], g = GREEN.gate; end.rest = into - end.t - LEAP;
    list.push({ t: into, from: end.to, to: -1, rest: IN / 2 - LEAP, room: 'garden', a: end.b, b: [g.x, g.z - 0.75, 0], c: [g.x, g.z + 0.5, 0], low: false, gate: into }); if (!hall) return list;
    const p = indoors(hall); list.push({ t: into + IN / 2, from: -1, to: -1, rest: IN / 2 - LEAP, room: 'hall', a: p.out, b: p.out, c: p.from, low: true, gate: into });
    wander(p, 'hall', into + IN - LEAP, total); const first = list.find(k => k.room === 'hall' && !k.gate); first.gate = into; return list;
  }
  // How many hops each stop of the garden is from the hall's door, and from which of them a walk of exactly n hops ends there.
  const CYCLE = 4.6, STEPS = (() => { const d = GARDEN.map((_, i) => (i === DOORSTEP ? 0 : 99)); for (let k = 0; k < GARDEN.length; k++) GNEXT.forEach((l, i) => { for (const j of l) d[i] = Math.min(d[i], d[j] + 1); }); return d; })(), HOMING = (Math.max(...STEPS) + 1) * CYCLE;
  const WALKS = [GARDEN.map((_, i) => i === DOORSTEP)]; while (WALKS.length < Math.max(...STEPS) + 5) { const was = WALKS[WALKS.length - 1]; WALKS.push(GNEXT.map(l => l.some(j => was[j]))); }

  // at(list, age) -> { x, y, z, yaw, hop, k, room, in, thin }: hop 0…1 in the air, null at rest; k: which leg. Before the first one: null (it is still in the sea).
  // in: 0…1 while it goes through the hall's door, else null; thin: how thin it has made itself for that, 0…1.
  function at(list, age) {
    let k = -1; while (k + 1 < list.length && list[k + 1].t <= age) k++; if (k < 0) return null;
    const leg = list[k], { a, b, room } = leg, inside = leg.gate !== undefined && age < leg.gate + IN ? (age - leg.gate) / IN : null;
    if (leg.from < 0 && leg.to < 0) { const q = Math.min(1, (age - leg.t) / (IN / 2 - LEAP)), c = leg.c; return { x: b[0] + (c[0] - b[0]) * q, y: 0, z: b[1] + (c[1] - b[1]) * q, yaw: H.util.heading(b[0], b[1], c[0], c[1]), hop: null, k, room, in: inside, thin: 1 - H.util.smooth(Math.min(1, Math.max(0, (age - leg.t - (IN / 2 - LEAP - THIN)) / THIN))) }; }
    const q = Math.min(1, (age - leg.t) / LEAP), yaw = H.util.heading(a[0], a[1], b[0], b[1]);
    if (q >= 1) { const c = leg.c; if (!c) return { x: b[0], y: b[2], z: b[1], yaw, hop: null, k, room, in: inside, thin: 0 }; const w = Math.min(1, (age - leg.t - LEAP) / leg.rest), m = H.util.smooth(Math.min(1, Math.max(0, (w * leg.rest - 0.2) / THIN))); return { x: b[0] + (c[0] - b[0]) * w * w, y: 0, z: b[1] + (c[1] - b[1]) * w * w, yaw, hop: null, k, room, in: inside, thin: m }; }
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * q, z: a[1] + (b[1] - a[1]) * q, y: a[2] + (b[2] - a[2]) * q + 4 * q * (1 - q) * rise(d, leg.low), yaw, hop: q, k, room, in: inside, thin: 0 };
  }

  // The stains of a grey village: where (the same everywhere), and how large.
  const STAINS = Object.freeze([[0, -8.4, 1.1], [-2.4, -6.2, 0.8], [2.6, -6.3, 0.9], [0.3, -4.5, 0.75], [-5.4, -2.6, 1], [5.7, -2.2, 1.05], [-7.9, -0.9, 1.1], [8, -0.6, 1], [-10.9, 0.7, 1.05], [11, 1, 1.1], [-6.5, 0.9, 0.75], [6.5, 0.8, 0.8],
    [-12.7, 2.4, 0.9], [13.3, 2.9, 0.95], [-5.2, 3, 0.8], [5.3, 3.1, 0.85], [0.2, 3.6, 0.9], [-0.2, 5.6, 0.75], [-3, -8, 0.8], [-3.1, -8.5, 0.8]].map(([x, z, r]) => Object.freeze({ x, z, r })));
  const fake = (more = {}) => ({ id: '00000000-0000-4000-8000-000000000140', village: 1, seed: 140, age: 181, need: need(1), hits: 0, fighters: 0, state: 'here', ...more });

  H.monsterPlan = Object.freeze({
    on, rules, need, way, at, where, place, hallStops, times, fake, EASELS, FILL, STOPS, SEA, STAINS, R, LEAP, RAGE, TALL: 1.9, MINION: Object.freeze({ n: 3, r: 0.38, ring: 2, pops: 3 }), STAGES: Object.freeze([1 / 3, 2 / 3]),      // pops: hits after which a small one is gone for a while
    INK: Object.freeze({ every: [3.6, 2.4], range: 9, t: 1.1, hit: 0.7, slow: 1, speed: 0.5, shield: 2.5 }),      // seconds between two throws (the second in stage 3), how far, in the air, how near is a hit, how long and how slow, then safe for
    LEAST: 10, WASH: 3, FADE: 1.8, BOW: 3600, TELL: 4, SEND: 1.5, HELP: 3, IN, THIN,
    zone: v => (v === 0 ? 1 : V.zone(v)), roomOf: v => G.roomId(v === 0 ? 1 : V.zone(v)),      // (0: the garden all of us share)
  });
})(window.Hall);
