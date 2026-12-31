// Hall.catPlan — cats to make friends with (2026-12-26, by the user's wish). This
// file is the agreement between everything about them, and the lists all of it
// reads. Needs hall-core.js only; numbers and words, no THREE.
//
// WHAT IT IS. Twelve cats live out of doors, one of every kind: eight in the first
// zone of the garden, four in the ateliers' village (all twelve in the garden while
// there is no village). None lives in the hall any more. Each has a CHARACTER. A member may take ONE of
// them to their heart (찜). Any number of people may choose the same one: each of
// them wins it over for themselves, and in the end each has a cat of their own that
// looks just like it. The one out of doors stays there for everybody else; only on
// my own screen it is gone once it has moved in with me.
//   1 claim    a tap on a cat: its card (kind, character), "take it to my heart". The card also says beforehand what it
//              takes to live together: an atelier that has grown once (ROOM.level). It may be changed as
//              long as the cat is not mine yet; what the old one had been given is lost, and that is asked first
//   2 woo      NEED.treats treats and NEED.pets strokes, so many a day at most (DAY).
//              At first it backs away, then it stays, at last it comes to meet me (trust)
//   3 mine     when it trusts me and my atelier is of ROOM.level: a name from NAMES, and it moves in. Until the room has grown it
//              comes to meet me out of doors all the same and nothing is lost. It never leaves again
//   4 home     it lives there by itself: sleeps, stretches, looks out of the window, comes to greet me, uses its house, tower, cushion, toys
//   5 care     treats, strokes, playing and walks; with time it learns TRICKS, one after the other, for good. Every time it shows that it liked it
//   6 walks    see below
// WHAT MATTERS MOST: it does things OF ITSELF. It comes to me, rubs against me, brings something, asks for a walk, without my
// pressing anything; the more it trusts me and the more it has learnt, the more often and the more different. It is never a pile of buttons.
// FINDING IT. Like "find my plants": a button goes to the cat I have claimed, it is on the garden's map as well.
//
// HUNGER (2026-12-27, by the user's wish). So many treats a day and it is full. Walking with me makes it hungry again, one treat's
// worth at a time, and then it takes another; a new day begins hungry as well. That is all hunger is: a chance to give it something.
// It is told by one line and its voice, and on its card in words. A hungry cat never suffers, asks for food again and again, or trusts me less.
//
// NEVER: a cat that suffers from hunger, illness, a cat that runs away or forgets, anything lost by staying
// away; numbers, bars or levels of care or of happiness (only "it has learnt something new"); daily
// tasks, time limits, rankings, real money; names somebody types; a cat of another member that
// can be harmed or taken away. A cat has no mouth that smiles and no human face: what
// it feels is shown by ears, tail, eyes, how it stands, its voice, and a sticker over its head.
//
// ==================== walks ====================
// Whoever has a cat may set out at any time; or it asks: a bubble over its head, never a window, at most ONCE a visit, and "not
// now" is an answer it does not mind. Before setting out one line says where it would like to go today: one of COURSES, drawn by its
// share (eight in ten lead through the hall), not the same twice running, one to three minutes long.
//   the way    small paw prints on the floor show the way ahead, one after the other, and fade; again at a door or a fork, or when I have stood still for a while
//   the cat    has no lead. It goes ahead; when I fall behind it looks round, then sits down and waits. When I go another way it
//              comes back and walks with me: that is the walk then, and just as good. While I look at a picture, water a plant or sit it waits or looks on beside me
//   lost       too far away or behind something: it turns up near me, out of sight if possible. The call button: it comes running from anywhere
//   doors      it goes in before me and is there when I come in
//   the end    says nothing but that it was nice. Any way counts once it has lasted WALK seconds; no course has to be finished, none can fail
//   EVENTS     now and then one of them, more of them the more it has learnt
// New pictures and those I have not looked at yet: which ones I have seen is remembered in this browser only (weavo.cat.seen); nothing about it is sent anywhere.
// A course never says that it dislikes a picture, and favours no artist: a colour of the day, drawn, and pictures that have it.
//
// ==================== who makes what ====================
//   Hall.catBody    hall-cat-body.js    what a cat looks like and how it moves: all kinds, poses, TRICKS, MOODS, EVENTS, WEAR
//   Hall.catData    hall-cat-data.js    the database, below; the pretended one is in hall-mock.js
//   Hall.cats       hall-cat.js         the cats out of doors (wild). While the option is off: the hall's cats, as ever
//   Hall.catMate    hall-cat-mate.js    a cat that belongs to somebody: at home in an atelier, and beside or ahead of its owner; others' cats, too
//   Hall.catWalk    hall-cat-walk.js    walks: the courses, the paw prints, the events, what has been seen
//   Hall.catNose    hall-cat-nose.js    a cat that has learnt NOSE.from tricks scents the parcels of js/hall-treasure.js and goes ahead to them
//   Hall.catFruits  hall-cat-fruits.js  once a day it fetches ripe picture fruits from my plants
//   Hall.catPals    hall-cat-pals.js    two cats whose owners stand near one another touch noses and play; after all of the above
//   Hall.waterCat   hall-water-cat.js   in a water fight (js/hall-water-plan.js) it looks out for me and brings paint; before all of the above, as long as a round lasts
//   Hall.catLife    hall-cat-life.js    the visitor's side: card, buttons, finding, naming, bubble, what it has learnt, dressing
//
// Hall.catBody.create({ THREE, kind }) -> body           one skinned mesh and a soft shadow; at most 2 draw calls
//   body.root                      THREE.Group in world space
//   body.at                        { x, y, z, yaw }: set by whoever moves it, before update
//   body.go(speed)                 m/s it is walking at; 0: it stands. The feet follow the way it has really gone
//   body.rest(how)                 'stand' | 'sit' | 'loaf' | 'sleep' | 'curl' | 'stretch' | 'watch' (out of a window) | null (as before)
//   body.play(key, { x, z, y }) -> seconds     one of TRICKS or EVENTS now, toward that point (whoever asked for it); 0: it cannot, just now
//   body.mood(key | null)          one of MOODS: ears, tail, eyes, and the sticker for STICKER seconds
//   body.look(x, y, z) · body.look(null)
//   body.jump({ x, y, z }) -> seconds     up onto a tower, a sofa, a window sill, and down again
//   body.busy                      true while a trick or a jump is on: then the body moves `at` itself. Do not write it; read it when that is over
//   body.stop()                    ends a trick early · body.state what it is doing · body.hand() where the palm of whoever strokes it belongs
//   Hall.catBody.warm(THREE, kind) paints its coat beforehand (some 15 to 40 ms): several cats are made one in a frame, never all at once
//   body.wear({ neck, head, back })            keys of WEAR or null; body.anchor(name) -> THREE.Object3D that goes along
//   body.onSound = name => {}      'meow' | 'purr' | 'trill' | 'chirp' | 'pounce'
//   body.update(dt, now, far)      far: metres from the camera; beyond 5.5 it is a lighter model, beyond FAR it moves in bigger steps as well. Always pass it
//   body.carry('flower' | 'ball' | 'fish' | 'gift' | null)     in its mouth · body.wear's patches: my look.patches, for 'artscarf' only
//   fetch runs some 1 m out and back: whoever asks for it sees to it that there is room. picture() is filled a moment later (canvas.ready)
//   doll.cradle('arms' | 'lap' | null), then every frame after doll.update: Object.assign(body.at, doll.nest('arms' | 'lap')) (js/hall-doll.js)
//   in the atelier: cat: [x, y, z] in js/hall-atelier-catalog.js is where it lies on a thing
//   body.dispose()
//   Hall.catBody.picture(kind, size, wear) -> canvas      for cards, lists and the map; made once for each kind
//   hall-cat.js draws its cats with the same bodies: nothing about how a cat looks is anywhere else.
//   'hold' is the doll's as well (js/hall-doll.js): the cat lies in both its arms; 'lap' only while it sits.
//
// THE SCREENS are made once by js/hall.js, each with the same h (as the village's and the atelier's), and are left out if the file or the option is not there:
//   h = { THREE, world, actors, sound, settings, reduced, stage, mount, row, hide, sure, say, ask, walk, goTo, anyOpen, cover, uncover, member, look, wear, moving(), ready(), room(), rooms(),
//         garden(), atelier(), village(), net(), cats(), mates(), walks(), life(), neighbours(), folk(), treasure(), quiet(), gazing(), treatFace(button, { n, key }) }        the last ones are functions, for they may come after one another; quiet(): no guide, no snack, no door just now
//   each has enter(room, last) · leave() · update(dt, now) · isOpen · close(), whichever it needs; only js/hall.js calls them
//
// Hall.cats.create({ THREE, rooms, world, wild: true }) -> cats       as in js/hall-cat.js (here, nearest, feed, pet, sitsOn, onSound), and
//   each cat in here has kind; which cat is where follows from the clock as before: KINDS[n].village in the village's first zone, all in the garden's while there is no village
//   cats.mine(cat | null)          the Cat I have claimed: gone from there for me alone once cat.mine; before that it keeps its distance or comes to me by trust(cat), and returns to its plan
//   cats.where(kind) -> { zone, x, z }     now, also in a zone I am not in: for finding it and for the map
//
// Hall.catLife.create(h) -> life
//   await life.load() · life.cat  the Cat or null · life.changed(cat)    called by whoever got a new answer from Hall.catData: it tells cats.mine, mates.set and the net
//   life.tap(cat) -> bool         a cat out of doors or my own was tapped (cat as in cats.here, or 'mine')
//   life.chosen · life.by · life.unpick()   MINE HAS BUTTONS ONLY ONCE IT IS PRESSED (pressed again: its card), any other cat as soon as I stop beside it, js/hall-cat-life.js
//   life.offer(left) -> n         puts up to left buttons into the row, as garden.offer. A treat it cannot have now: the button is pale and says why · life.find()   goes to the cat I have claimed · life.whom()   who would get a cat treat out of the menu · life.bag(key, whom)   one was chosen there
//   life.ask(line) -> Promise<bool>     the bubble over my cat's head with "yes, let us go" and "not now"
//
// Hall.catWalk.create(h) -> walks
//   walks.on                      we are out · walks.start(key | null) · walks.stop() · walks.offer() -> { key, line }   today's wish
//   walks.steps(dt)               the paw prints; walks.seen(work)   I have looked at it
//
// Hall.catMate.create(h) -> mates
//   mates.mine                     { body, x, z, yaw, doing } or null; mates.set(cat | null), mates.others(id, Cat | null)
//   mates.enter(room) · mates.leave() · mates.update(dt, now)
//   mates.lead({ x, z, firm } | null)    go ahead to there (js/hall-cat-walk.js; firm: to that very spot, even where my doll hides it); null: beside me. mates.call() · mates.trick(key) · mates.near() -> bool
//   mates.pet({ x, z, at, who }) · mates.feed({ key, x, z, at })     my own cat stroked and fed: the same answers as cats.pet and cats.feed of js/hall-cat.js, null when it cannot
//   mates.task · mates.take(name) · mates.free(name)      who moves it just now: 'water' before 'walk' before 'nose' before 'fetch', or null
//   mates.home(state)              what stands in the atelier it lives in: it uses it by itself
//
// Hall.catData       every function resolves, none rejects; nothing is asked while the option is off or the SQL missing
//   (somebody else's cat, by who visits its atelier: a treat a day and strokes. Nothing about the cat changes; js/hall-cat-data.js, updates/0098_cat_guest_treat.sql)
//   has(settings) -> bool          there are cats to make friends with: catsEnabled, gardenEnabled, atelierEnabled, hallEnabled
//   walks(settings) · dresses(settings) -> bool     catWalksEnabled, catWearEnabled as well
//   mine() -> { ok, cat }          Cat or null; kept, asked for once a visit
//   first() · told() · may()       treats for whoever has claimed their first cat, once an account (js/hall-cat-data.js)
//   claim(kind, instead) · treat(key) · pet() · play() · name(key) · out(on) · walked() · wear(slot, key | null) · buy(key)
//        -> { ok, cat, reason, trusts, learnt, left, gift, fruits }      trusts: it has just come to trust me; learnt: the TRICK it has just learnt, or null; left: treats
//                                  of that sort; gift: { fruits } | { treat: key } | { wear: key } | { thing: key } that a walk or a new trick has brought, or null
//   of(owner) -> { ok, cat }       the cat at home in an atelier I may enter (without what only its owner is told)
//   hungry(from) -> { ok, cat, reason }     I have walked cat.hungry steps with it since it last ate or grew hungrier: one off today.treats, if that is still from
//   Cat { kind, mine, name, treats, pets, trusts, room, today: { treats, pets, plays, walks }, tricks: [key], out: bool, walks, own: [WEAR key], wear: {}, hungry }
//                                  hungry: how many steps with me make it hungry for one more treat; 0: there is no such thing
//                                  room: my atelier is large enough. need { treats, pets } and most { treats, pets, plays, walks } a day: as the site options have them now
//   walked() is asked BEFORE out(false): the cat stays out and the next walk begins at once. A present I have already got comes as fruits instead
//
// THE DATABASE (needs 0093)
//   updates/0095_cats.sql          switches catsEnabled on. Table cat_friends: one row a member (rights revoked, functions only)
//     cat_me() · cat_claim(p_kind, p_instead) · cat_treat(p_key) · cat_pet() · cat_play() · cat_name(p_name) · cat_out(p_on) · cat_of(p_owner)
//   updates/0096_cat_walks.sql     switches catWalksEnabled and catWearEnabled on, once those screens are there
//     cat_out notes when it set out · cat_walked() · cat_buy(p_key) · cat_wear(p_slot, p_key) · the things of THINGS in atelier_items
//   updates/0102_cat_first_treats.sql     sets catFirstTreats to 3; cat_me and cat_claim give that many treats, once an account, and say so (first, may)
//   updates/0117_cat_hungry.sql    sets catHungrySteps to 300; cat_hungry(p_from). The steps are counted by the page (js/hall-cat-life.js), the
//                                  database only knows how long they take whoever runs, and that the cat is out
//   updates/0118_cat_fruits.sql    switches catFruits on; cat_fruits(p_ticket, p_plant), asked by js/hall-garden-fruits.js. How many: FRUITS
//   A treat is taken out of the bag (hall_items_owned, slot 'cat') in the same transaction. What is over the day's number is
//   refused with 'full' and NOT taken. A day is a day in Korea. A walk counts once the cat has been out for WALK seconds by the server's
//   clock; every one counts for care (up to DAY.walks) and for GIFTS, but only the first DAY.gifts of a day bring fruits or a treat, for nobody can know whether somebody has
//   really walked. The server knows the kinds, names, tricks and things to wear; it answers with the tricks learnt, never with the number behind them.
//   Whoever has claimed a cat finds cat treats in the games twice as often (hall_claim_item reads miniCatTreat).
//   reason: 'signin' | 'off' | 'none' (no such treat left) | 'full' (enough for today) | 'mine' (already has one) | 'kind' | 'room' (the atelier is too small) | 'trust' | 'fruits' | 'has' | 'busy'
//
// THE OTHERS SEE IT without messages of its own: what somebody already says of themselves (js/hall-net.js) has c: 'kind.name.wear'
// while their cat is out (write, read). Each browser works out where it walks from its owner's way, so it is near them everywhere but not always on the
// same spot. Only a trick is a message ({ type: 'mate', do: key }, one, within my share). Everything that comes in is checked against the lists here.
//
// SITE OPTIONS   catNose, catFriends true (no SQL) · catsEnabled · catWalksEnabled · catWearEnabled false (the SQL switches them on) · catTreats 5 · catTreatsPerDay 3 · catWalkGifts 2 · catFirstTreats 0 (the SQL: 3) · catHungrySteps 0 (the SQL: 300) · catFruits false (the SQL switches it on)
//
// TRYING IT OUT   ?mock&garden: no cat yet; &cat=new (none, and no treats: the first one brings some) · &first with any other &cat (it was claimed before there were any) · &cat=wild (claimed, one treat to go) · &cat=small (trusts me, the atelier too small) · &cat=mine · &cat=all (every trick, everything to wear) ·
//                 &fullcat (mine is out with me and full) · &hungry=20 (so many steps instead of 300) · &nohungry (without 0117) · &nocatfruits (without 0118) ·
//                 &course=<key> (that one is proposed, at once) · &nonose (it scents nothing) · &pals=N (N strollers with cats round me; &nopals) · &nocats (the option is off)
"use strict";
(function (H) {
  // How they are, and what they do more often of themselves than others.
  const CHARACTERS = [
    ['sweet', ['애교쟁이', 'Cuddler'], ['사람 곁을 가장 좋아해요', 'Likes nothing better than your company']],
    ['playful', ['장난꾸러기', 'Rascal'], ['뛰고 쫓고, 가만히 있지 못해요', 'Runs, chases, never sits still']],
    ['sleepy', ['잠꾸러기', 'Sleepyhead'], ['햇볕 드는 곳이면 어디든 누워요', 'Lies down wherever the sun shines']],
    ['curious', ['호기심쟁이', 'Explorer'], ['새로운 그림과 길을 좋아해요', 'Loves new pictures and new ways']],
  ].map(([key, name, text]) => Object.freeze({ key, name, text }));
  // key, character, what it is called [ko, en]. Never reorder, rename or remove: the keys are in the database, the places are the cats' numbers.
  const KINDS = [
    ['cheese', 'playful', ['치즈 고양이', 'Ginger tabby']], ['mackerel', 'curious', ['고등어 고양이', 'Mackerel tabby']], ['calico', 'sweet', ['삼색 고양이', 'Calico']],
    ['tuxedo', 'playful', ['턱시도 고양이', 'Tuxedo cat']], ['black', 'curious', ['까만 고양이', 'Black cat']], ['white', 'sleepy', ['하얀 고양이', 'White cat']],
    ['siamese', 'sweet', ['샴', 'Siamese']], ['persian', 'sleepy', ['페르시안', 'Persian']],
    ['russian', 'curious', ['러시안 블루', 'Russian Blue']], ['fold', 'sleepy', ['스코티시폴드', 'Scottish Fold']], ['munchkin', 'sweet', ['먼치킨', 'Munchkin']], ['bengal', 'playful', ['벵갈', 'Bengal']],
  ].map(([key, character, name], n) => Object.freeze({ key, character, name, n, village: n >= 8 }));
  // In the order they are learnt; care: how much of it, known to nobody (a treat 2, a walk 3, a stroke 1, playing 1). sort: what the card calls it.
  const TRICKS = [
    ['come', 'charm', 4, ['부르면 달려오기', 'Comes when called']], ['sit', 'skill', 9, ['앉아', 'Sit']], ['rub', 'charm', 16, ['몸 비비기', 'Rubs against you']],
    ['paw', 'skill', 25, ['손', 'Paw']], ['belly', 'charm', 36, ['배 보이기', 'Shows its belly']], ['spin', 'skill', 48, ['빙글 돌기', 'Twirl']],
    ['knead', 'charm', 62, ['꾹꾹이', 'Kneads']], ['highfive', 'skill', 78, ['하이파이브', 'High five']], ['lap', 'charm', 96, ['무릎에 앉기', 'Sits on your lap']],
    ['bring', 'charm', 115, ['선물 물어오기', 'Brings you something']], ['jump', 'skill', 135, ['높이 뛰기', 'High jump']], ['hold', 'charm', 156, ['품에 안기', 'Lets you carry it']],
    ['bump', 'charm', 178, ['이마 콩', 'Head bump']], ['fetch', 'skill', 201, ['공 물어 오기', 'Fetches a ball']], ['stand', 'skill', 225, ['두 발로 서기', 'Stands up tall']], ['dance', 'skill', 250, ['춤추기', 'Dances']],
    // habits that take weeks and months (js/hall-cat-ways.js; care as in updates/0124_cat_ways.sql)
    ['wait', 'charm', 290, ['문 앞에서 기다리기', 'Waits by the door']], ['blink', 'charm', 340, ['천천히 눈 깜박이기', 'Slow blink']], ['tailhug', 'charm', 410, ['꼬리로 감싸기', 'Wraps its tail round you']], ['nuzzle', 'charm', 500, ['볼 비비기', 'Rubs its cheek on you']],
    ['sing', 'charm', 610, ['노래하듯 야옹', 'Sings']], ['hide', 'skill', 740, ['숨바꼭질', 'Hide and seek']], ['doze', 'charm', 900, ['발등에서 잠들기', 'Falls asleep on your feet']], ['hug', 'charm', 1100, ['앞발로 꼭 안기', 'Hugs you with both paws']],
  ].map(([key, sort, care, name]) => Object.freeze({ key, sort, care, name }));
  const MOODS = ['glad', 'excited', 'sleepy', 'curious', 'sulky', 'love', 'surprised', 'proud'];
  // Where it would like to go: how often in a hundred, whether that leads through the hall, what it says.
  const COURSES = [
    ['fresh', 30, true, ['처음 보는 그림을 찾으러 가요', 'Let us find a picture we have not seen']], ['colour', 20, true, ['오늘은 {color} 그림이 보고 싶어요', 'Today I would like to see something {color}']],
    ['round', 20, true, ['전시장을 한 바퀴 돌아요', 'Once round the hall']], ['rest', 10, true, ['전시장 벤치에서 같이 쉬어요', 'Let us sit on a bench in the hall']],
    ['flowers', 7, false, ['꽃밭 구경 가요', 'To the flower beds']], ['trees', 7, false, ['열매가 열린 나무를 보러 가요', 'To the trees with fruit on them']], ['sea', 6, false, ['바다가 보이는 벤치로 가요', 'To the bench by the sea']],
  ].map(([key, share, hall, line]) => Object.freeze({ key, share, hall, line }));
  // On the way; from: how many tricks it must have learnt.
  const EVENTS = [['butterfly', 0], ['roll', 0], ['admire', 0], ['hello', 2], ['find', 3], ['lapsit', 9], ['pose', 5]].map(([key, from]) => Object.freeze({ key, from }));
  // What it can wear, one thing a place: key, place, fruits it costs (0: only as a gift), name.
  const WEAR = [
    ['bell', 'neck', 0, ['방울 목걸이', 'Bell collar']], ['ribbon', 'neck', 8, ['리본', 'Ribbon']], ['bowtie', 'neck', 10, ['나비넥타이', 'Bow tie']], ['scarf', 'neck', 12, ['스카프', 'Neckerchief']],
    ['garland', 'neck', 14, ['꽃목걸이', 'Flower garland']], ['pearls', 'neck', 20, ['진주 목걸이', 'Pearls']], ['citrus', 'neck', 16, ['감귤 목걸이', 'Tangerine necklace']], ['chime', 'neck', 14, ['작은 종', 'Little chime']],
    ['pendant', 'neck', 18, ['별 펜던트', 'Star pendant']], ['muffler', 'neck', 16, ['뜨개 목도리', 'Knitted muffler']], ['tag', 'neck', 0, ['이름표', 'Name tag']], ['artscarf', 'neck', 0, ['내 그림 무늬 스카프', 'Scarf with my picture\u2019s pattern']],
    ['beret', 'head', 14, ['베레모', 'Beret']], ['straw', 'head', 14, ['밀짚모자', 'Straw hat']], ['wreath', 'head', 16, ['꽃 화관', 'Flower wreath']], ['crown', 'head', 40, ['왕관', 'Crown']], ['tangerine', 'head', 18, ['감귤 모자', 'Tangerine hat']],
    ['goggles', 'head', 20, ['해녀 물안경', 'Haenyeo goggles']], ['santa', 'head', 16, ['산타 모자', 'Santa hat']], ['bow', 'head', 8, ['작은 리본', 'Little bow']], ['sprout', 'head', 0, ['새싹', 'Sprout']], ['mushroom', 'head', 16, ['버섯 모자', 'Mushroom hat']],
    ['beewings', 'back', 24, ['꿀벌 날개', 'Bee wings']], ['angel', 'back', 30, ['천사 날개', 'Angel wings']], ['backpack', 'back', 22, ['작은 배낭', 'Little backpack']], ['cape', 'back', 20, ['망토', 'Cape']], ['raincoat', 'back', 22, ['우비', 'Raincoat']],
    ['ladybird', 'back', 24, ['무당벌레 등껍질', 'Ladybird shell']], ['fishbag', 'back', 22, ['물고기 가방', 'Fish bag']],
    // the vests last and side by side, in the order of the rainbow (2026-12-27)
    ['vest', 'back', 18, ['뜨개 조끼', 'Knitted vest']], ['vest_red', 'back', 18, ['빨강 조끼', 'Red vest']], ['vest_orange', 'back', 18, ['주황 조끼', 'Orange vest']], ['vest_yellow', 'back', 18, ['노랑 조끼', 'Yellow vest']], ['vest_green', 'back', 18, ['초록 조끼', 'Green vest']],
    ['vest_sky', 'back', 18, ['하늘색 조끼', 'Sky blue vest']], ['vest_navy', 'back', 18, ['남색 조끼', 'Navy vest']], ['vest_purple', 'back', 18, ['보라 조끼', 'Purple vest']], ['vest_pink', 'back', 18, ['분홍 조끼', 'Pink vest']],
    ['vest_cream', 'back', 18, ['크림색 조끼', 'Cream vest']], ['vest_choco', 'back', 18, ['초코색 조끼', 'Chocolate vest']], ['vest_rainbow', 'back', 24, ['무지개 조끼', 'Rainbow vest']], ['vest_flower', 'back', 24, ['꽃무늬 조끼', 'Flowery vest']],
  ].map(([key, place, price, name]) => Object.freeze({ key, place, price, name }));
  // New things for the cat in the atelier (js/hall-atelier-catalog.js), besides the cat's house and tower that are there already.
  // On the floor, in fruits: cushion 14, ball 7, rod 9, tunnel 26, scratcher 20; on the wall: perch 22 (the same in 0096).
  const THINGS = ['cat_cushion', 'cat_ball', 'cat_rod', 'cat_tunnel', 'cat_scratcher', 'cat_perch'];
  // What so many walks in all have brought, once each: [walks, 'wear' | 'thing', key].
  const GIFTS = [[1, 'wear', 'bell'], [3, 'wear', 'tag'], [6, 'thing', 'cat_cushion'], [10, 'wear', 'artscarf'], [15, 'thing', 'cat_ball'], [21, 'wear', 'sprout'], [28, 'thing', 'cat_scratcher'], [36, 'wear', 'wreath'], [45, 'thing', 'cat_tunnel'], [55, 'wear', 'angel'], [70, 'thing', 'cat_tower'], [90, 'wear', 'crown']];
  const NAMES = [
    ['nabi', '나비', 'Nabi'], ['kong', '콩이', 'Bean'], ['choco', '초코', 'Choco'], ['mango', '망고', 'Mango'], ['gureum', '구름', 'Cloud'], ['byeol', '별이', 'Star'], ['dal', '달이', 'Moon'], ['haru', '하루', 'Haru'],
    ['bori', '보리', 'Bori'], ['tteok', '찹쌀떡', 'Mochi'], ['hodu', '호두', 'Walnut'], ['ddangkong', '땅콩', 'Peanut'], ['kkul', '꿀이', 'Honey'], ['mint', '민트', 'Mint'], ['coco', '코코', 'Coco'], ['ruru', '루루', 'Lulu'],
    ['momo', '모모', 'Momo'], ['toto', '토토', 'Toto'], ['nuri', '누리', 'Nuri'], ['sol', '솔이', 'Pine'], ['bom', '봄이', 'Spring'], ['gaeul', '가을', 'Autumn'], ['nun', '눈송이', 'Snowflake'], ['haetsal', '햇살', 'Sunny'],
    ['bada', '바다', 'Ocean'], ['pado', '파도', 'Wave'], ['jeju', '제주', 'Jeju'], ['gyul', '감귤', 'Tangerine'], ['danchu', '단추', 'Button'], ['somsa', '솜사탕', 'Candyfloss'], ['pudding', '푸딩', 'Pudding'], ['waffle', '와플', 'Waffle'],
    ['cookie', '쿠키', 'Cookie'], ['latte', '라떼', 'Latte'], ['mocha', '모카', 'Mocha'], ['cream', '크림', 'Cream'], ['peach', '복숭아', 'Peach'], ['jadu', '자두', 'Plum'], ['aengdu', '앵두', 'Cherry'], ['daechu', '대추', 'Jujube'],
    ['yuja', '유자', 'Yuzu'], ['bam', '밤톨', 'Chestnut'], ['gamja', '감자', 'Potato'], ['goguma', '고구마', 'Sweet Potato'], ['mandu', '만두', 'Dumpling'], ['hobak', '호박', 'Pumpkin'], ['dotori', '도토리', 'Acorn'], ['kkot', '꽃님', 'Blossom'],
    ['mongsil', '몽실', 'Fluffy'], ['boksil', '복실', 'Fuzzy'], ['bangul', '방울', 'Bell'], ['banjjak', '반짝', 'Twinkle'], ['mumu', '무무', 'Mumu'], ['pipi', '피피', 'Pippi'], ['leo', '레오', 'Leo'], ['luna', '루나', 'Luna'],
    ['picasso', '피카소', 'Picasso'], ['monet', '모네', 'Monet'], ['palette', '팔레트', 'Palette'], ['crayon', '크레용', 'Crayon'],
  ].map(([key, ko, en]) => Object.freeze({ key, name: [ko, en] }));
  const NEED = Object.freeze({ treats: 5, pets: 2 }), ROOM = Object.freeze({ level: 2 }), DAY = Object.freeze({ treats: 3, pets: 1, plays: 2, walks: 3, gifts: 2 }), WALK = 60, STEPS = Object.freeze({ second: 1.9, metre: 1.64 }), FAR = 14, STICKER = 2.6;
  // Scenting the little parcels (js/hall-cat-nose.js): from how many tricks on it does so, from how many it knows the very place, and so many metres before it the others stop.
  const NOSE = Object.freeze({ from: 3, sure: 8, short: 2.5 });
  // [tricks learnt, fruits it brings]: the last that applies. The same in updates/0118_cat_fruits.sql.
  const FRUITS = Object.freeze([[0, 1], [5, 2], [10, 3]]);
  // STEPS: how many the doll takes in a second of walking, and how many more for each metre (js/hall-doll.js, stride: two steps a turn).
  // 5.8 a second at H.WALK, 8.1 at H.RUN; updates/0117_cat_hungry.sql reckons with 9 at most.
  const by = list => new Map(list.map(k => [k.key, k])), kinds = by(KINDS), tricks = by(TRICKS), names = by(NAMES), wears = by(WEAR), characters = by(CHARACTERS), courses = by(COURSES);
  const say = k => (k ? k.name[window.CURRENT_LANG === 'ko' ? 0 : 1] : '');
  // How far it trusts me, 0 … 1, from what it has been given: how near it lets me come and whether it comes itself.
  const trust = cat => { if (!cat) return 0; const n = cat.need || NEED; return cat.mine || cat.trusts ? 1 : Math.min(1, 0.8 * Math.min(1, cat.treats / (n.treats || NEED.treats)) + 0.2 * Math.min(1, cat.pets / (n.pets || NEED.pets))); };
  // 'cheese.kong.bell-beret' as others send it → { kind, name, wear } or null. What is not on the lists is left out. A key goes without its
  // '_' ('vestred'): a page from before the vests would take the whole text for nonsense and not show the cat at all.
  const sent = key => key.replace(/_/g, ''), told = new Map(WEAR.map(k => [sent(k.key), k]));
  function read(text) {
    const m = /^([a-z]{2,12})(?:\.([a-z]{0,12}))?(?:\.([a-z]{2,12}(?:-[a-z]{2,12}){0,2}))?$/.exec(typeof text === 'string' && text.length < 70 ? text : ''); if (!m || !kinds.has(m[1])) return null;
    const wear = {}; for (const key of (m[3] || '').split('-')) { const k = told.get(key); if (k) wear[k.place] = k.key; }
    return { kind: m[1], name: names.has(m[2]) ? m[2] : null, wear };
  }
  function write(cat) {
    if (!cat || !cat.mine || !cat.out || !kinds.has(cat.kind)) return undefined;
    const name = names.has(cat.name) ? cat.name : '', worn = ['neck', 'head', 'back'].map(p => cat.wear && cat.wear[p]).filter(k => wears.has(k)).map(sent).join('-');
    return cat.kind + (name || worn ? '.' + name : '') + (worn ? '.' + worn : '');
  }
  H.catPlan = Object.freeze({ CHARACTERS, KINDS, TRICKS, MOODS, COURSES, EVENTS, NAMES, WEAR, THINGS, GIFTS, NEED, ROOM, DAY, WALK, STEPS, FRUITS, FAR, STICKER, NOSE,
    kind: k => kinds.get(k) || null, trick: k => tricks.get(k) || null, name: k => names.get(k) || null, wear: k => wears.get(k) || null, character: k => characters.get(k) || null, course: k => courses.get(k) || null, say, trust, read, write });
})(window.Hall = window.Hall || {});
