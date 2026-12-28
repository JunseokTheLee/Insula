// Hall.folkPlan — the people of the village (마을 주민, 2026-12-28): a gardener, a curator and
// somebody who looks after the cats live here, so that garden, hall and village are alive when
// nobody else is there. This file is the agreement: who they are, what they do, and what each
// file offers the others. It draws nothing. Needs hall-core.js.
//
// WHAT THE SITE OWNER WANTS   people with a character, each with a day of their own that goes with the weather; one talks with
//   them in a sentence or two; they remember what I did here and my cat; no quests, no tasks, no hurry. More of them come later,
//   and so do small favours, presents and what cat and people tell of the time I was away (step 2): NOT now, nor any button for it.
//
// NEVER   · to be taken for a member: each has a name plate that is always there, is in no count of people, in no list, and nothing of
//             js/hall-greet.js, hall-gift.js, hall-hands.js, hall-dance.js, hall-spot.js, hall-seek.js, photographs of whoever is beside me
//             (js/hall-photo-plan.js) knows them. actors.peers does not have them
//         · a number, a bar, a level, "3 more to go", a list of what there is to do, a push, a bell, a card that comes by itself
//         · a word that hurts, hurries or reproaches ("where have you been so long?"), or that speaks of another member
//         · a face other than the doll's: no mouth, no brows. Neither he nor she: no Korean or English line says so
//         · anything that looks like a skirt or an apron hanging below the waist
//         · a text made by a machine while one waits: all lines are written down in js/hall-folk-lines.js
//
// THE SAME FOR EVERYBODY, WITHOUT A MESSAGE. Where they are and what they do follows from the clock, their number and the ground
//   plan alone, as with the cats (js/hall-cat.js). Nothing about them is ever sent. Only my screen shows them turning to me and
//   talking; meanwhile they stay where they are, and afterwards they catch up on their way, out of my sight if they can.
//
// AT MOST TWO of them at once in one place. The garden's first zone, the first village and the hall's first main room and the
//   artists' rooms are where they live; without a village the garden is home to those of the village.
//
// THE FILES
//   js/hall-folk-body.js     (C) Hall.folkBody.create({ THREE, who }) -> body       a doll of js/hall-doll.js in the clothes of `who`, with what they hold
//        body.root · update(dt) · dispose() · setMotion · lookAt · height() · high       as the doll's
//        body.do(name | null, { at, hand, seat }) -> the seconds it takes, or Infinity: one of DOINGS (below), over and over until something else is said; null: just
//             stands. at: { x, y, z } what it is about (a plant, a frame, a cat) or null; hand(): a point that moves (as in doll.play('pet')). Tools come into its
//             hands and go again by themselves. Walking cuts it short; after that it has to be said again
//        body.once('greet' | 'nod' | 'laugh' | 'think' | 'shrug' | 'show' | 'glad' | 'moved' | 'wave') -> Promise       while talking; a doing goes on afterwards
//        body.cost     draw calls just now: 5 at most, tools and shadow with it
//   js/hall-folk.js          (A) Hall.folk.create({ THREE, world, rooms, settings, garden, cats, actors, stage }) -> folk       what they do all day. rooms, garden: functions
//        folk.root · enter(room | null) · update(dt, now) · dispose()
//        folk.here     [One] in my room: { key, x, y, z, yaw, doing, art, cat, plant, walking, sky }       art: the artwork (world.arts) it is about,
//                      at: 'table' while the keeper of the workshop is on its ground, else null ·
//                      picnic: a mat is spread within 4.5 m of it (js/hall-picnic.js), true or false ·
//                      cat: a kind of js/hall-cat-plan.js, plant: a Plant; or null; seat: the yaw of the bench it sits on, or null
//        folk.nearest(x, z) -> { one, d } | null · folk.where(key, now) -> { room, zone, x, z }        wherever I am
//        folk.hold(key | null)     it stops what it does, turns to me and stays: we talk. null: on with the day
//        folk.say(key, text, seconds)      a bubble over its head: a passing remark. One at a time, never over my own doll
//        folk.once(key, name)      see body.once
//        folk.next(key) -> { x, z, yaw }   where I stand to talk to it (walkable, not in the way of a picture or a gate)
//        world.folk = [{ key, x, y, z, high }] and world.pick -> { kind: 'folk', key, x, z } · the name plate: always there, small, its job before its name,
//                      fading out beyond 9 m; in a layer of its own from the start (CLAUDE.md §7, Android), css/hall-folk.css
//   js/hall-folk-data.js     (B) Hall.folkData       what they remember of me; 0125 and js/hall-mock.js as well
//        load() -> Promise<Mind>       once a visit, when it is first needed; never rejects; again after signing in
//        mind          Mind | null, as it is now
//             Mind { of: { saesun: Bond, … }, facts: Facts }
//             Bond { met: bool, warm: one of WARM, days: whole days since we last talked, or null, heard: [line keys, the newest last, 40 at most], told: { question key: answer key } }
//             Facts { cat: { kind, name, nature | null, trick | null } | null       mine, once it lives with me. name: in my language already. nature: only once I have found it out
//                     plant: { kind | null, stage, max, grown, days } | null        the one I have watered or planted last; kind only when it is grown: it is a secret before
//                     plants: how many of mine are grown, 0…3 (3: "many") · flower: { work, title } | null    a public artwork I gave a flower to last
//                     home: 'atelier' | 'village' | null · walked: bool      I have been for a walk with my cat in the last two days
//                     pots: bool · guest: bool · fresh: bool                 this is my first week here }
//        talk(who, line, answer | null) -> Promise       I have heard that line, and chosen that answer. Told once each, in the background: nobody waits for it
//        Guests: the same Mind out of this browser alone (localStorage weavo.folk), no request at all
//   js/hall-folk-lines.js    (D) Hall.folkLines       what they say, Korean and English side by side
//        line { key, who, at: { doing, sky, room, warm, fact, first }, say: [ko, en], ask: null | [{ key, text: [ko, en], back: [ko, en], do }] }      ask: two answers, never three.
//             do: one of body.once. Keys never change once they have been used: they are what is remembered
//        pick({ who, one, sky, mind, seed }) -> line       what fits this moment best and has not been heard lately: what they are just doing, the weather, what they know of me, then
//             anything. first: the first time we meet. Never the same twice in a row
//        pass({ who, one, sky, mind }) -> line | null      a few words said in passing when I come near (folk.say): without a question, at most once per person and visit
//        fill(text, values) -> text        {cat} {plant} {work} …; with {cat:이가} {cat:은는} {cat:을를} {cat:와과} {cat:아야} {cat:이} (a name ending in a consonant is
//             called 콩이 only where the line writes {cat:이}) the right Korean particle. null if a value is missing: that line is not for now
//   js/hall-folk-talk.js     (D) Hall.folkTalk.create(h) -> talk       the talking itself; css/hall-folk-talk.css
//        talk.offer(room) -> 0 | 1      the button "이야기하기", if there is room for one more in the row (.hall-can, js/hall.js offers)
//        talk.start(key) · talk.isOpen · talk.close() · talk.tap(key) (walks there, then starts) · talk.update()
//        A card at the lower edge, my doll and theirs both to be seen above it (world.follow, along). What it says, at most two
//        answers, a picture it speaks of can be pressed and is seen large. One exchange, one more if I ask ("하나 더"), then goodbye: 20 seconds.
//        A step ends it, and so do back, Escape and whatever opens. Read aloud: role dialog, the line in an aria-live region
//
// THE DATABASE (0125, B): folk_bonds (user_id, folk, met_at, last_on, day_count, heard text[], told jsonb), all rights revoked; folk_mind() and folk_talk(p_folk, p_line, p_answer),
//   security definer. Keys are checked for their shape and length, not against a list, so that lines can be added without the database; heard is
//   cut to 40, told to 30. WARM follows from the days on which we talked, on the server. Site option folkEnabled: a missing key is a no; 0125 switches it on.
//
// TRYING IT OUT   ?mock&garden: they are there; &nofolk · &warm=new|known|friend|close · &facts=cat-plant-flower-home|none · &guest · &folkat=<doing> (every one that can does that)
//                 · __hall.folk.debug
"use strict";
(function (H) {
  // key, name, what they are, where they can be met, one sentence, more: only while folkMore is on (Hall.picnicPlan.more).
  const FOLK = [
    ['saesun', ['새순', 'Saesun'], ['정원사', 'Gardener'], ['garden', 'village'], ['식물마다 말을 걸고, 비가 오면 가장 신이 나요', 'Talks to every plant and is happiest in the rain']],
    ['yeobaek', ['여백', 'Yeobaek'], ['큐레이터', 'Curator'], ['main', 'artist'], ['말수가 적지만 그림 앞에서만은 수다쟁이예요', 'Quiet, except in front of a picture']],
    ['salgu', ['살구', 'Salgu'], ['고양이 돌봄이', 'Cat keeper'], ['garden', 'village'], ['고양이들을 사랑하지만, 고양이들은 말을 전혀 듣지 않아요', 'Loves the cats, who never listen']],
    // Only while the little workshop stands in the garden (js/hall-workshop-plan.js).
    ['bopul', ['보풀', 'Bopul'], ['공방 주인', 'Workshop keeper'], ['garden', 'main'], ['언제나 무언가를 만들고, 언제나 무언가를 잃어버려요', 'Always making something, and always losing something']],
    // Only while folkMore is on (js/hall-picnic-plan.js).
    ['sopo', ['소포', 'Sopo'], ['우체부', 'Postie'], ['garden', 'village', 'main', 'artist'], ['소식을 들고 다니지만, 언제나 엉뚱한 문부터 찾아가요', 'Carries word about, and always tries the wrong door first'], true],
    ['byeol', ['별똥', 'Byeolttong'], ['등불지기', 'Lamplighter'], ['village', 'garden'], ['밤이면 등불을 돌보고, 낮에는 벤치에서 졸아요', 'Looks after the lamps at night and nods off on benches by day'], true],
    ['mulgyeol', ['물결', 'Mulgyeol'], ['은퇴한 해녀', 'Retired sea diver'], ['garden'], ['바다를 바라보며, 하늘이 다음에 무엇을 할지 언제나 알아요', 'Watches the sea and always knows what the sky does next'], true],
    // No doll, does none of the DOINGS and is no part of js/hall-folk.js: js/hall-dori.js.
    ['dori', ['돌이', 'Dori'], ['걷는 돌하르방', 'Walking stone grandfather'], ['garden', 'village'], ['한 번도 움직이는 걸 본 사람이 없는데, 어느새 가까이 있어요', 'Nobody has ever seen it move, and yet it is nearer than before'], true],
  ];
  // key, who can (null: all of them), where: 'plant' 'bed' 'path' 'bench' 'art' 'wall' 'window' 'cat' 'table' (the workshop's) 'door' (of a room, a zone, a house: from the side) 'lamp' 'shore' (the edge toward the sea) 'any', only under these skies (null: always), how it looks.
  const DOINGS = [
    ['water', 'saesun', 'plant', ['clear', 'petals', 'bow', 'dusk', 'dawn'], 'waters it with a can'],
    ['prune', 'saesun', 'plant', null, 'small shears, a snip here and there, steps back to look'],
    ['weed', 'saesun', 'bed', null, 'on its knees at the edge of a bed, pulls something out, looks at it, is sorry for it'],
    ['whisper', 'saesun', 'plant', null, 'bends down to a plant, a hand beside its cheek, tells it something, listens'],
    ['rainy', 'saesun', 'path', ['rain'], 'arms wide open to the rain, turns round once, a hop'],
    ['view', 'yeobaek', 'art', null, 'before a picture, a hand at its chin, leans in, steps back'],
    ['straighten', 'yeobaek', 'art', null, 'both hands to the frame, a hair to the left, back, a nod'],
    ['dust', 'yeobaek', 'art', null, 'a feather duster along the frame, never on the picture'],
    ['note', 'yeobaek', 'wall', null, 'writes into a small book, looks up, writes on'],
    ['sea', 'yeobaek', 'window', null, 'looks out of the window for a long time'],
    ['call', 'salgu', 'path', null, 'crouches with a hand held out, waits; nobody comes; a shrug'],
    ['toy', 'salgu', 'cat', null, 'a feather on a stick before a cat, which does not look'],
    ['brush', 'salgu', 'cat', null, 'brushes a cat that is lying down'],
    ['count', 'salgu', 'path', null, 'counts cats on its fingers, begins again'],
    ['leaf', 'salgu', 'cat', ['rain'], 'holds a big leaf over a cat, and gets wet'],
    ['sew', 'bopul', 'table', null, 'sews two scraps together, holds them up, sews on'],
    ['wind', 'bopul', 'table', null, 'winds wool into a ball'],
    ['paint', 'bopul', 'table', null, 'paints a small pot, the brush dipped again and again'],
    ['hammer', 'bopul', 'table', null, 'taps something together, softly'],
    ['lost', 'bopul', 'table', null, 'looks everywhere for the pencil behind its own ear'],
    ['gather', 'bopul', 'path', ['clear', 'petals', 'bow', 'dusk', 'stars', 'dawn'], 'picks up what has fallen into the grass'],
    ['address', 'sopo', 'door', null, 'reads a letter, looks up at the door, turns the letter the right way up, a shake of the head: the wrong door'],
    ['sort', 'sopo', 'path', null, 'the bag before it, leafs through the letters, one of them goes back in elsewhere'],
    ['shield', 'sopo', 'path', ['rain'], 'both arms round the bag, bent over it: the letters are to stay dry'],
    ['lamp', 'byeol', 'lamp', ['dusk', 'stars'], 'lifts the stick with its little lantern to a lamp, waits until it burns, a nod'],
    ['snuff', 'byeol', 'lamp', ['dawn'], 'on tiptoe before a lamp, a puff, a yawn'],
    ['polish', 'byeol', 'path', null, 'breathes on its lantern and rubs it'],
    ['doze', 'byeol', 'bench', ['clear', 'petals', 'bow'], 'asleep on a bench: the head sinks, comes up with a jerk, sinks again'],
    ['gaze', 'mulgyeol', 'shore', null, 'a hand above its eyes, far out to sea'],
    ['mend', 'mulgyeol', 'shore', null, 'mends its net bag, knot after knot, pulls at it'],
    ['breath', 'mulgyeol', 'shore', null, 'a deep breath, the head back, and out again slowly: the long whistle of those who come up from below'],
    ['tewak', 'mulgyeol', 'shore', null, 'holds its float up, taps it, listens'],
    ['weather', 'mulgyeol', 'path', null, 'a wet finger up into the wind; a nod: it knows what is coming'],
    ['sit', null, 'bench', null, 'sits, feet swinging'],
    ['stretch', null, 'any', null, 'a long stretch'],
    ['stars', null, 'path', ['stars'], 'head back, looks up at the stars'],
    ['sunset', null, 'path', ['dusk'], 'looks at the evening sky over the sea'],
    ['blossom', null, 'path', ['petals'], 'follows a petal with its head, holds out a hand'],
  ];
  // How well we know each other: from so many days on which we have talked. Told by how they speak to me, never shown.
  const WARM = [['new', 0], ['known', 1], ['friend', 4], ['close', 10]];
  const NEAR = 2.2;                 // m: we can talk
  const PASS = 4.5;                 // m: a few words in passing
  const list = (rows, names) => Object.freeze(rows.map(r => Object.freeze(Object.fromEntries(names.map((n, i) => [n, r[i]]))))), ko = () => window.CURRENT_LANG === 'ko';
  const folk = list(FOLK.map(r => (r[5] ? r : [...r, false])), ['key', 'name', 'job', 'rooms', 'line', 'more']), doings = list(DOINGS, ['key', 'who', 'where', 'skies', 'looks']), of = new Map(folk.map(f => [f.key, f]));
  H.folkPlan = Object.freeze({
    FOLK: folk, DOINGS: doings, WARM: Object.freeze(WARM), NEAR, PASS, MOST: 2,
    on: s => !!s && s.folkEnabled === true && s.hallEnabled !== false,
    of: key => of.get(key) || null,
    word: pair => (pair ? pair[ko() ? 0 : 1] : ''),
    warm: days => WARM.filter(([, n]) => days >= n).pop()[0],
  });
})(window.Hall = window.Hall || {});
