// Hall.picnicPlan — step 4 of the people of the village (2026-12-28): THE PICNIC, and the other four who live here.
// This file is the agreement: what there is, who makes what. It draws nothing. Needs hall-core.js. Read js/hall-folk-plan.js,
// js/hall-tale-plan.js, js/hall-workshop-plan.js and js/hall-cat-ways.js first: all that must never be there holds here as well.
//
// WHAT THE SITE OWNER WANTS   a lunch made at the workshop; one spreads a mat in the garden, eats there with one's cat, and the cats round about come along too.
//   And four more people, so that somebody is always about. Nothing one has today changes.
//
// NEVER   · a timer, a score, a list of guests, who has had how many picnics · losing the lunch without having had a picnic · a push, a card that opens by itself
//         · a new button that is always there (the row .hall-can has three places; the lunch is opened from where it is made and from "내 간식")
//         · real food pressed on a member: whoever sits down with me does it themselves, and nobody hears that somebody did not
//         · more real-time messages than written here
//
// 1 THE LUNCH   one more thing of the workshop: 'lunch' ("피크닉 도시락" / "Picnic lunch"), takes cloth 1, paper 1, twig 1 and 3 picture fruits; no cat treats, so that whoever has
//     no cat can have one. Kept as a number with the workshop (LUNCHES at the most), not in the bag, not to be given, sold or found. One picnic takes one: at the moment the mat lies there, and an
//     answer that got lost gives it back or opens the picnic, never neither. The mat itself is always there again
// 2 THE PLACE   garden (every zone) and village, on grass, where one stands: the nearest free ground of MAT size (1.7 × 1.5 m) within REACH that is no path, bed, plot, pad, yard, the workshop's ground,
//     nor within 2.5 m of a door; all four sides can be walked to. None there: a kind word where there is more room. At most two mats in one place: a third says "저쪽에 함께 앉아도 좋아요"
// 3 THE PICNIC   the mat is spread with a shake, the lunch opened, and I sit on the ground at one side of it (actors: ground, js/hall-actors.js). My cat lies down on the mat. SEATS four people in all: others who
//     come within 2.2 m are offered "같이 앉기", also guests to look at, but only members sit down (as everywhere, js/hall-together.js). Those who sit eat, each a bite now and then (sounds of js/hall-bites.js).
//     It lasts as long as somebody sits, LONGEST at the most; I get up: whoever is left has it on. Then the mat is folded up, by itself, and nobody is told anything
//     Weather: with rain a big leaf umbrella stands on it; with stars a small lantern; petals land on it
// 4 CATS COME   one after another, at their own pace, up to CATS on or beside the mat (my own with them): first a neighbour's cat that knows me (js/hall-neighbours.js, on my screen only, as always), then the cats
//     of the garden and village that are nearest (js/hall-cat.js). Those must be the same for everybody: which ones and when follows from the message that opened the picnic (its place and its number), and
//     afterwards they are back in their day where the clock has them, out of sight if they can. A cat that is being petted, eating, or somebody's mate on a walk does not come. They sit down, are given a
//     morsel, sniff at the basket, one steals a sandwich and walks off with it, two of them doze against each other. What each does: js/hall-cat-body.js as it is, two or three new poses at the most
//     A neighbour's cat that was there remembers it as a day with me (as one treat does), my own cat's bond grows once a day. No number anywhere
// 5 THE PEOPLE   whoever of the village is near says something in passing (js/hall-folk-lines.js, at.doing 'picnic'), Salgu and Sopo may stop by and look at it. They do not sit down on it
//
// 6 FOUR MORE PEOPLE   while folkMore is on. As the first four in all things (name plate, no face but the doll's, neither he nor she, the clock alone). STILL TWO AT MOST in one place at once.
//     sopo      소포    우체부 / Postie            all places   a cap, a big bag of letters across the back. Brings word of what waits for me (a letter of invitation, a flower on a picture of mine, a present) if there is any,
//                                                               never who from, and never that there is nothing. Always takes the wrong way: goes to one door, looks at the letter, turns round, goes to another
//     byeol     별똥    등불지기 / Lamplighter      village, garden     a small lantern on a stick, a night-blue hooded cape down to the waist, no lower. At dusk and at night goes from lamp to lamp; by day asleep on a bench
//     mulgyeol  물결    은퇴한 해녀 / Retired sea diver    garden, at the edge toward the sea     a round diving mask pushed up on the head, a net bag with a float (테왁). Tells of the sea, and always knows what the sky does next: js/hall-sky-plan.js
//                                                               knows it. Only what is true of haenyeo (they dive without air tanks, 숨비소리 is their long whistling breath, 물질 the diving, 테왁 the float)
//     dori      돌이    걷는 돌하르방 / Walking stone grandfather    another place every day     no doll: a stone figure 1.05 m high, two draw calls at the most with its shadow, the stone face the hareubang things of the site have.
//                                                               NEVER MOVES WHILE IT IS IN THE PICTURE. Out of my sight it comes a little nearer (30–60 cm, never closer than 1.6 m, never onto a path's middle, before a door, a picture or
//                                                               a pad), its head turned toward me: that is on my screen only. Where it stands at first follows from the day, the same for everybody. Beside the two of a place, not one of them.
//                                                               One sentence a day; asked again: "…". Must be funny and kind, never creepy: small steps, a flower on its hat now and then, in the rain a leaf, at night it never comes nearer
//
// WHO MAKES WHAT
//   (A) js/hall-folk.js: the days of sopo, byeol and mulgyeol among those of the others (two at most; the shares of the first four may shrink, Bopul stays at the table most of the time); js/hall-folk-plan.js: FOLK, DOINGS.
//       js/hall-dori.js     Hall.dori.create(h) -> dori     enter(room) · leave() · update(dt, now) · here: { x, z, yaw } | null · talks through js/hall-folk-talk.js like the others (key 'dori'); wiring into js/hall.js, js/hall-world.js (pick, blocks nobody)
//   (B) updates/0129_picnic.sql, js/hall-workshop-data.js, js/hall-folk-data.js, js/hall-neighbour-data.js, js/hall-mock.js, js/common.js, admin page (three options, the flow of fruits), words for privacy.html
//         Hall.workshopData   state.lunch: how many · make('lunch') · picnic() -> { ok, state, reason: 'none' | 'off' | 'signin' | 'error' }: takes one; pressed twice is once
//         Hall.taleData.shared(stroll) or whatever it is called there today: a neighbour's cat has been at my picnic, three a picnic at the most, once a day each; my own cat: once a day with the picnic itself
//         Facts.mail: 'letter' | 'present' | 'flower' | null   what waits for me or came since I was last told; never from whom. The first four's functions know the new keys (favour_take, tales)
//   (C) js/hall-picnic-things.js   Hall.picnicThings: mat(THREE, seed) -> { root, open(k: 0…1), update(dt, now, { rain, night }), basket: { x, y, z }, plates: [{ x, z }], dispose } (cloth in patchwork, basket, sandwiches, fruit, leaf umbrella, lantern) ·
//         bite(THREE, n): what is in the hand · dori(THREE) -> { root, head, high, wear('flower' | 'leaf' | null), dispose }
//         js/hall-folk-body.js: how sopo, byeol and mulgyeol look, their doings and how they talk · picture of the lunch in hall/workshop.webp (tools/workshop-sheet.js), Hall.workshopTent.picture('lunch', px)
//   (D) js/hall-folk-lines.js: sopo, byeol, mulgyeol 60 lines each, dori 40 (one sentence, no question), what everybody says of a picnic · js/hall-folk-tales.js: 6 tales each for sopo, byeol, mulgyeol, 3 for dori · the thing in
//         js/hall-workshop-plan.js THINGS and on the table's screen, its button "돗자리 펴기" · an entry in "내 간식" (js/hall-panels.js) while I have a lunch · all words of the picnic in js/i18n
//   (E) js/hall-picnic.js     Hall.picnic.create(h) -> picnic     enter(room) · leave() · update(dt, now) · open() -> bool · offer(left) -> 0 | 1 ("같이 앉기") · on(id): somebody sits at one · keep(above) · busy · here: [{ x, z, by, seats }]
//         wiring into js/hall.js, js/hall-net.js; the cats that come: js/hall-cat.js, js/hall-cat-mate.js, js/hall-neighbours.js, js/hall-cat-body.js; js/hall-backdrop.js: photographs show the mat; js/hall-pace.js leaves it alone
//
// MESSAGES   { type: 'picnic', do: 'open', n, x, z, yaw } once, { do: 'sit', at } once for each who sits down. Getting up is seen from the steps. Whoever comes later is told with what is sent anyway (a field `p` of the state).
//   Checked for shape and size like every message; a place that cannot be one is ignored. Nothing to guests' channels but the state they have today.
// BUDGET   a mat with everything on it: 2 draw calls, 3,000 triangles; dori: 2 and 2,000; the people as today (5 each at the most). No new file larger than 60 KB
// OPTIONS   picnicEnabled (false until 0129; needs the workshop), folkMore (false until 0129; needs folkEnabled). A missing key is a no.
// TRYING IT OUT   ?mock&garden: &lunch=N · &picnic (one is open where I come in, by bot-0) · Hall.mockPicnic('bot-0') · &nopicnic · &nomorefolk · &folkat=<doing> · &mail=letter|present|flower · &dori=near
"use strict";
(function (H) {
  H.picnicPlan = Object.freeze({
    LUNCH: 'lunch', TAKES: Object.freeze({ cloth: 1, paper: 1, twig: 1, fruit: 3 }), LUNCHES: 5,
    MAT: Object.freeze({ w: 1.7, d: 1.5 }), REACH: 3.5, SEATS: 4, CATS: 4, LONGEST: 480, MATS: 2,          // m, people, cats, seconds, mats in one place
    on: s => !!s && s.picnicEnabled === true && !!H.workshopPlan && H.workshopPlan.on(s),
    more: s => !!s && s.folkMore === true && !!H.folkPlan && H.folkPlan.on(s),
  });
})(window.Hall = window.Hall || {});
