// Hall.talePlan — step 2 of the people of the village (2026-12-28): THE NEIGHBOURS' CATS, TALES IN TWO HALVES, SMALL FAVOURS.
// This file is the agreement: what there is, who makes what. It draws nothing. Needs hall-core.js. Read
// js/hall-folk-plan.js, js/hall-cat-plan.js and js/hall-cat-ways.js first: all that must never be there holds here as well.
//
// 1 THE NEIGHBOURS' CATS (이웃 고양이)   cats that live with other members go for a stroll by themselves while their owners are not here. So one meets cats
//     with names and clothes though nobody else is in. MOST of them in a place (garden's first zone, my village or else the first, the first main room); every hour (SPELL) others.
//     Those that remember me come first: they run up to me, one brings a flower. One that does not know me yet looks, and lets itself be stroked.
//     WHOSE they are is never told, not on a card, not in an answer of the database. A cat out with its owner, of somebody blocked either way, or whose owner has
//     switched it off is not among them. The owner's switch: on the card of their own cat ("혼자 산책하기"), on unless they say no; it says what others see: kind, name, clothes.
//     Nothing about a cat changes by it: neither trust nor hunger nor tricks. No messages: which ones I meet is worked out for me alone, others may meet others.
//     Buttons beside one: stroke, give a cat treat out of my bag (as to a strange cat: as many as I like). Its card: name, kind, clothes, one line on how it knows me (KNOWS), no owner, no number.
//     BUDDY   my cat makes friends with one of them of itself. In my atelier that one is there now and then (never when I have just come in and it would be in the way), and the two sleep side by side.
// 2 TALES (조각 이야기)   something happened while I was away. My cat knows one half, one of the people the other. When we meet again after AWAY hours or more, now and then (SHARE)
//     the news over my cat's head is its half; the card's page of days keeps it, with a small face of who else was there, no "task". The next time I talk with that person it begins with the other half.
//     Then the whole tale is on the card. A picture in it is a real public one and can be pressed. Whoever never asks misses nothing: a new tale takes the old one's place, both halves stay to be read then.
// 3 FAVOURS (작은 부탁)   somebody I know (warm: 'known' or more) may ask one thing, so often a day as the option folkFavoursPerDay says (1; 0130 makes it 5), all of them together: something one does here anyway (FAVOURS).
//     "좋아요" or "다음에요", and both are fine. One at a time. No list, no counter, no time shown, nothing that reminds. When I have done it nothing pops up: the next time I come near that person
//     they notice by themselves, are glad and give me something (GIFT). After KEEP days it is simply forgotten, without a word.
//     Until then nobody else asks for anything. So whoever has asked says it once more when I talk to them, and I may leave it be; somebody else may ask then.
// 4 PRESENTS   a day one at most, all together (option folkGiftsPerDay): a few picture fruits or a cat treat, handed over by hand. Not for guests, and guests are promised nothing: they are asked favours without one.
//
// WHO MAKES WHAT
//   (A) js/hall-neighbours.js     Hall.neighbours.create(h) -> neighbours       h as in js/hall-cat-plan.js, THE SCREENS
//         walks them about: ways of js/hall-cat.js (trace, along), ground of gardenLand.catLand, world.catSpots, bodies of Hall.catBody; js/hall.js as well
//         enter(room, last) · leave() · update(dt, now) · tap(cat) · offer(left) -> n · here: [{ id, kind, name, wear, knows, x, y, z, yaw }], joined to world.cats so that one can press them and the camera sees them
//         home(on)   in my atelier: the buddy comes in, lies down beside mine (C: body.rest('beside')), leaves again. Never while furnishing
//         At most 2 draw calls each. js/hall-pace.js level 'less': one fewer
//   (B) js/hall-neighbour-data.js     Hall.neighbourData, Hall.taleData; js/hall-mock.js; js/hall-cat-life.js (switch, page of days, the tale over its head); admin pages; 0127
//         near() -> [{ id, kind, name, wear, knows }]      once an hour a page at most. id: made for this and nothing else, never a member's. Guests: the same, knows always 'new'
//         stroked(id) · fed(id, key) -> { ok, left, knows }      a stroke counts once a day towards KNOWS
//         roams(on) -> { ok, on } · buddy -> { id, kind, name, wear } | null
//         tale -> { key, folk, work, at, heard } | null      heard: the other half has been told · begin(tale) · hear(key)
//         favour -> { folk, key, what, done } | null · take(folk, key, what) · did() · thanks(folk) -> { ok, gift: { fruits } | { treat: key } | null } · drop()
//         may(folk) -> bool      nobody has asked today and there is none
//   (C) js/hall-folk-favours.js     Hall.folkFavours.create(h) -> favours      notices that it has been done: h.on(what, detail) from js/hall.js and the screens; update(dt)
//         body.rest('beside') of js/hall-cat-body.js: two cats curled up into one another, sleeping · folk.once('give', { thing }) of js/hall-folk-body.js and actors: a present from their hands into mine
//   (D) js/hall-folk-tales.js     Hall.folkTales: TALES (24 or more, 8 a person), words of every favour (asking, both answers, thanks) in js/hall-folk-lines.js style; js/hall-folk-talk.js: the other half first, asking, thanking
//         tale { key, folk, likes, cat: [ko, en], rest: [ko, en], whole: [ko, en], work: bool, do }      cat: over its head and on the card, 45 letters at most · likes: a nature, place, sky of js/hall-cat-ways.js
//         begin() -> tale      drawn when there is news and it is time for one
//
// THE DATABASE (0127, B)   cat_friends: roams (true), stroll_id (uuid, random), buddy; table cat_knows (member, cat, days, last_on); table folk_favours (one row a member); tale on cat_friends.
//   All rights revoked; functions: cat_near() (anon too), cat_near_stroke, cat_near_treat, cat_roams, tale_begin, tale_heard, favour_take, favour_done, favour_thanks, favour_drop. A new word of fruit_change ('folk_gift') goes into
//   fruit_flow_kind, too. Whether a favour has really been done nobody can know: at least MIN seconds after it was taken, one present a day. Options catNeighbours, folkTales, folkFavours, false until 0127; folkGiftsPerDay 1.
//   Three new words for days: my cat has been stroked by somebody while it strolled ("누가 머리를 쓰다듬어 줬어요"): said without who and how often, only when it is true.
//
// TRYING IT OUT   ?mock&garden&cat=mine: &near=N (0: none) · &knows=new|knows|friend · &tale=<key> (&heard) · &favour=<key> (&done) · &buddy · &noneighbours · &notales · &nofavours
"use strict";
(function (H) {
  // key, what is asked, what tells that it has been done. {color}: drawn, a word of js/hall-cat-walk.js's colours. None asks for a flower before a picture (its artist would be told), for money, or to be anywhere at a time.
  const FAVOURS = [
    ['look', null, 'stand before a picture that has that colour, long enough for its colours to come'],
    ['sea', null, 'look at the sea from a bench out of doors for ten seconds'],
    ['stroke', 'salgu', 'stroke any cat but my own'],
    ['walkcat', 'salgu', 'walk with my own cat (only who has one)'],
    ['water', 'saesun', 'water a plant of mine (only who has one)'],
    ['smell', 'saesun', 'stand beside a grown plant for five seconds'],
    ['bench', 'yeobaek', 'sit on a bench in the hall for ten seconds'],
    ['room', 'yeobaek', 'go into an artist\'s room'],
    ['game', null, 'finish one of the games'],
  ].map(([key, who, how]) => Object.freeze({ key, who, how }));
  const KNOWS = [['new', 0], ['knows', 1], ['friend', 4]];          // from so many days on which I have stroked or fed it
  H.talePlan = Object.freeze({
    FAVOURS: Object.freeze(FAVOURS), KNOWS: Object.freeze(KNOWS),
    MOST: Object.freeze({ garden: 2, village: 2, main: 1 }), SPELL: 3600, AWAY: 3, SHARE: 0.5, KEEP: 2, MIN: 20, GIFT: Object.freeze({ fruits: 3, treats: 1 }),
    neighbours: s => !!s && s.catNeighbours === true && s.catsEnabled === true && s.gardenEnabled === true && s.hallEnabled !== false,
    tales: s => !!s && s.folkTales === true && s.folkEnabled === true && s.catDay === true && s.catsEnabled === true,
    favours: s => !!s && s.folkFavours === true && s.folkEnabled === true,
    knows: days => KNOWS.filter(([, n]) => days >= n).pop()[0],
  });
})(window.Hall = window.Hall || {});
