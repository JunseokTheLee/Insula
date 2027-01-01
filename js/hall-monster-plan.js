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
//   INTO                   it leaps to the door of the hall (gardenPlan.GATES.hall), makes itself thin and is through it: IN seconds, in which it cannot be hit
//   INTO + IN … total      it is in the FIRST MAIN ROOM (room 'main-0'), comes in by that room's door to the garden and hops about between the walls. There are no easels: whoever stands before any picture on a wall, or a stall,
//                          for rules.soak seconds fills up there, and again and again as long as they stay, as at an easel. Everybody in the garden is told, with a button to follow; walking through the door does as well, and THE PISTOL STAYS IN ONE'S HAND
//   won                    wherever it is then. In the hall the tiny one runs out by the garden door. No rainbow in there; in the garden there is one
//   lost                   it laughs and is off by the garden door, or into the sea. NO PENALTY: the garden and the hall never turn grey, have no stains and nothing broken. The card says so kindly
//   where(event, rules, age) → { room: 'village:N' | 'garden' | 'hall', in: 0…1 while it goes through the door }       the same for everybody, from its age alone
// PLACES. What was fixed for a village is a place now: place(event, rules, age, hall) → { key: 'village' | 'garden' | 'hall', STOPS, NEXT, EASELS, SEA | null, SHORE, W, D, from: [x, z, y] where it comes in, low: bool a ceiling, so lower leaps, clear(a, b) }
//   garden: STOPS such that R round each there is no plot, pad, bench, post, shop, basket or easel, each within HOP of another; also the door's own. Chosen once and written down, measured against gardenPlan
//   hall:   hallStops(plan) works them out from the ground plan of main-0 (js/hall-world.js plan: the same for everybody), with R to walls, benches, pots, stalls and doors, and 1.6 m clear before every picture where there is room for it. At least four; what cannot be placed there stays away from it
//   way(event, rules, hall) and at(list, age) as before, with the room each leg is in: at(…).room. For a village both give the very same numbers as they did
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
//   js/hall-monster-game.js  (B)  Hall.monsterGame.create({ rules, land, rng, event }) -> game      THE FIGHT AS I SEE IT. Pure: no THREE, no DOM, no clock of its own, no Math.random; runs under node
//        land: Hall.gardenLand.catLand(zone) { stands, way, clear } · rng: () => 0…1 · event: an appearance. Works like js/hall-water-game.js, whose `events` and `players` it imitates so that js/hall-water-show.js can draw the pistols and squirts
//        game.update(dt, me)      me: { x, z, yaw, vx, vz, here } here: I am in that village. game.events: what happened in this step
//        game.due                 tell the database at once: need is reached, or the time is over
//        game.sync(event, told)   told: the game.mine this answer already counts (without: event.mine). The database has answered: age (corrected softly, never jumping back more than it must), need, hits, fighters, state. Hits I have and have not told yet are added to what is shown
//        game.armed = bool        I have a pistol (set by Hall.monster). Not armed: I see everything, am neither aimed at nor able to shoot
//        game.phase 'coming' | 'here' | 'won' | 'lost' · game.age · game.left seconds till the end · game.stage 1 | 2 | 3 · game.done 0…1 of need · game.fighters
//        game.monster { x, y, z, yaw, r, hop: 0…1 or null, squash: -1 flat (it lands) … 0 … 1 stretched upward (it leaps), mood ('throw' from half a second before the ink leaves it): 'coming' | 'rest' | 'hop' | 'throw' | 'hiccup' | 'gone' }      y: how high its foot is
//        game.minions [{ id: 'm0'…'m2', x, y, z, r, on }]
//        game.players [{ id, folk, x, z, yaw, vx, vz, here, shots, slow, colors, doing }]   me first as 'me', then the helpers by their key (waterPlan.WHO). Never through what cannot be walked through, never closer than they must
//        game.aim() -> { id: 'monster' | 'm0'…, x, y, z } | null · game.fire() -> bool · game.wants(work) · game.fill(work, colors) -> shots added, as often as one likes · game.give(n, colors) (the cat) · game.mult how fast I may go, 0…1
//        game.mine                how many of my shots have hit, all told: what the database is told · game.say() -> [shot, …] mine since last asked, for the others: [x, z, tx, ty, tz, seconds ago, '#rrggbb'] · game.heard(id, shots)   everything in it is checked
//        game.solid(x, z, r) -> { x, z } | null     where somebody has to step aside to who stands in the monster
//        events   { type: 'come' } · 'land' { x, z } (a hop ends: the ground shakes) · { type: 'shot', by, from: { x, z }, to: { x, y, z }, t, color, for } · { type: 'hit', by, on: 'monster' | 'm0'…, x, y, z, dx, dz, color, colors } ·
//                 { type: 'miss', by, x, z, color } · { type: 'ink', from: { x, y, z }, to: { x, z }, t } it has thrown at me or a helper · { type: 'inked', on: 'me' | key, x, z, dx, dz } · { type: 'splash', x, z } ink that hit nobody ·
//                 { type: 'stage', n } · { type: 'pop', id, x, y, z } a small blot is gone · { type: 'empty' } · { type: 'filled' } · { type: 'last' } thirty seconds left · { type: 'won' } · { type: 'lost' }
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
  // way(event, rules) -> [{ t, from, to, rest }]: hop k leaves STOPS[from] at age t, is at STOPS[to] at t + LEAP and rests there for `rest`. The first leaves the sea. The same list for everybody.
  function way(event, rules) {
    const r = H.util.rng((event.seed >>> 0) || 1), list = []; let t = rules.gather, at = 0, last = -1; list.push({ t, from: -1, to: 0, rest: REST[0] }); t += LEAP + REST[0];
    while (t < rules.total) {
      const all = NEXT[at], open = all.filter(j => j !== last), well = STOPS.length - 1, late = t > rules.total - RAGE, go = (open.length ? open : all).filter(j => j !== well || late), to = (go.length ? go : all)[Math.floor(r() * (go.length || all.length))], rest = (late ? REST[1] : REST[0]) * (0.8 + 0.5 * r());
      list.push({ t, from: at, to, rest }); last = at; at = to; t += LEAP + rest;
    }
    return list;
  }
  // at(list, age) -> { x, y, z, yaw, hop, k }: hop 0…1 in the air, null at rest; k: which leg. Before the first one: null (it is still in the sea).
  function at(list, age) {
    let k = -1; while (k + 1 < list.length && list[k + 1].t <= age) k++; if (k < 0) return null;
    const leg = list[k], b = STOPS[leg.to], a = leg.from < 0 ? [0, -SHORE - 1.5, -0.6] : STOPS[leg.from], q = Math.min(1, (age - leg.t) / LEAP), yaw = H.util.heading(a[0], a[1], b[0], b[1]); if (q >= 1) return { x: b[0], y: b[2], z: b[1], yaw, hop: null, k };
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * q, z: a[1] + (b[1] - a[1]) * q, y: a[2] + (b[2] - a[2]) * q + 4 * q * (1 - q) * (0.7 + 0.28 * d), yaw, hop: q, k };
  }

  // The stains of a grey village: where (the same everywhere), and how large.
  const STAINS = Object.freeze([[0, -8.4, 1.1], [-2.4, -6.2, 0.8], [2.6, -6.3, 0.9], [0.3, -4.5, 0.75], [-5.4, -2.6, 1], [5.7, -2.2, 1.05], [-7.9, -0.9, 1.1], [8, -0.6, 1], [-10.9, 0.7, 1.05], [11, 1, 1.1], [-6.5, 0.9, 0.75], [6.5, 0.8, 0.8],
    [-12.7, 2.4, 0.9], [13.3, 2.9, 0.95], [-5.2, 3, 0.8], [5.3, 3.1, 0.85], [0.2, 3.6, 0.9], [-0.2, 5.6, 0.75], [-3, -8, 0.8], [-3.1, -8.5, 0.8]].map(([x, z, r]) => Object.freeze({ x, z, r })));
  const fake = (more = {}) => ({ id: '00000000-0000-4000-8000-000000000140', village: 1, seed: 140, age: 181, need: need(1), hits: 0, fighters: 0, state: 'here', ...more });

  H.monsterPlan = Object.freeze({
    on, rules, need, way, at, fake, EASELS, FILL, STOPS, SEA, STAINS, R, LEAP, RAGE, TALL: 1.9, MINION: Object.freeze({ n: 3, r: 0.38, ring: 2, pops: 3 }), STAGES: Object.freeze([1 / 3, 2 / 3]),      // pops: hits after which a small one is gone for a while
    INK: Object.freeze({ every: [3.6, 2.4], range: 9, t: 1.1, hit: 0.7, slow: 1, speed: 0.5, shield: 2.5 }),      // seconds between two throws (the second in stage 3), how far, in the air, how near is a hit, how long and how slow, then safe for
    LEAST: 10, WASH: 3, FADE: 1.8, BOW: 3600, TELL: 4, SEND: 1.5, HELP: 3, zone: v => V.zone(v), roomOf: v => G.roomId(V.zone(v)),
  });
})(window.Hall);
