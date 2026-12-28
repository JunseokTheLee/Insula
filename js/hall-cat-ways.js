// Hall.catWays — the ways of a cat that lives with me (우리 고양이의 하루, 2026-12-28,
// by the user's wish): what it likes, the side of it one only gets to know by and
// by, what it does with the weather, and what it has been up to while I was away.
// This file is the agreement between those who make it, and the lists all of
// them read. Needs hall-core.js, hall-cat-plan.js; numbers and words, no THREE.
//
// WHAT IT IS FOR. Whoever comes back is to be curious: how is it today, what has
// it been doing? And whoever has taught it every trick still finds something new.
//   ways     every cat has five things of its own, drawn when it moves in and then never changed: a hidden NATURE (besides
//            the CHARACTER of its kind, which stays as it is), a favourite treat, PLACE, TOY and SKY. They are not told; one finds them
//            out, one after the other, by living with it: it does something it does for nothing else, and one line says so. Then the
//            card has it. How many there still are to find is not said, nor how one finds them
//   sky      with rain it sits at the window or under a tree, in the sun it sleeps, it chases blossom, watches the stars… (SKY)
//   away     no clock runs and nothing is kept up for it: when its owner comes back after some hours, the database draws what it has been
//            doing (DAYS), one to three things however long it was, and it shows: a petal on its head, sleepy, something in its mouth.
//            One bubble over its head says it in a few words; the card keeps the last ones ("콩이의 하루")
//   owner    my doll kneels down for it with open arms when we meet again, kneels to play with a toy in its hand, sits down on the grass beside it
//   habits   eight more TRICKS (js/hall-cat-plan.js, from 'wait' on), far apart: they take weeks and months
//
// NEVER (besides what js/hall-cat-plan.js forbids): that anything is lost by staying away, or missed, or that it was sad or waited
// too long; more for whoever comes every day; a window that opens by itself; a list of what is still to be found; a number or a bar;
// things to collect (that is for the workshop, later); a word about it to anybody else.
//
// ==================== who makes what ====================
// A  data and card    supabase/updates/0124_cat_ways.sql, js/hall-cat-data.js, js/hall-cat-life.js, js/hall-mock.js, admin.html, css/hall-cats.css
// B  the cat          js/hall-cat-mate.js, js/hall-cat-body.js, js/hall-cat.js
// C  the owner        js/hall-doll.js, js/hall-actors.js, js/hall-net.js
// In js/hall.js everybody touches only the line that hands their own thing over. Whatever belongs to another one may not be there
// (yet, or an old file beside a new one): ask before calling it, and do what was done until now without it.
//
//   on(settings) -> bool                catDay is on (0124 switches it on), and there are cats to make friends with
//   Cat.ways (A, from the database, for my own cat once it lives with me; else absent)
//            { nature, treat, place, toy, sky, found: ['nature' | 'treat' | 'place' | 'toy' | 'sky'] }      keys of the lists below. The page knows
//            them all, so that the cat can behave like it; only what is in found may be told
//   Hall.catData.notice(what) -> { ok, cat, new }      (A) one of FOUND has just been seen. The database takes one a day (the treat, which cat_treat
//            notices by itself, beside it); new: false when it was known or today's was another. Asks nothing when it is found already
//   Hall.catData.back() -> { ok, news: [Day] }         (A) once a visit, when it lives with me: what it has been doing since I was last here
//            Day { at, key, who, work }                at: ms; key of DAYS; who: a KIND of the cats out of doors, or null; work: the id of a public artwork, or null
//   life.noticed(what)                                 (A) called by B when the cat has shown one of FOUND (at the end of what it did, and only then)
//   life.news() -> Day | null                          (A) the one to be told now
//   mates.welcome(day | null) -> bool                  (B) it comes running and greets me; with a day it looks like it (DAYS, `look`). False: it is not here. life calls it when
//            we meet for the first time in a visit: at once where it is with me, in my atelier where it is at home
//   mates.play() -> bool                               (B) as ever; where C is there, my doll kneels and plays with one of TOYS, each time another one, and it goes wild for its own
//   actors.kneel(a, { x, z, for }) -> bool             (C) a's doll goes down on its knees toward there, arms open, for so many seconds; a step ends it
//   actors.tease(a, toy, { x, z, for }) -> { tip(): { x, y, z }, done: Promise, stop() } | null       (C) kneels and plays with one of TOYS;
//            tip(): where the toy is now, for the cat to go after. null: not now
//   actors.ground(a, on) -> bool                       (C) sits down on the floor or the grass beside it, as long as I do not walk
//   message { type: 'mate', do: key, toy }             (C) the others see kneel, tease and ground as well: do 'kneel' | 'tease' | 'ground', one message for each, within my share
//
// THE DATABASE (0124): columns of cat_friends, cat_mine and cat_treat and cat_tricks once more (the newest versions are in 0117, 0095, 0095), cat_notice(p_what), cat_back().
// The option catDay, a missing key is a no. Before 0124 everything is as it was.
//
// TRYING IT OUT   ?mock&garden&cat=mine|all: &ways=nature.treat.place.toy.sky (e.g. shy.cat_tuna.window.yarn.rain; else drawn) · &found=all|treat-toy ·
//                 &away=N (I was last here N hours ago) · &day=<key of DAYS> · &noways (without 0124)
"use strict";
(function (H) {
  // key, name, what one says of it once one knows.
  const NATURES = [
    ['aloof', ['도도함', 'Aloof'], ['모른 척하다가 슬쩍 곁에 와 앉아요', 'Pretends not to see you, then sits down beside you']],
    ['shy', ['소심함', 'Shy'], ['조심조심 다가와 내 뒤에 숨어요', 'Comes up on tiptoe and hides behind you']],
    ['funny', ['엉뚱함', 'Silly'], ['갑자기 제 꼬리를 쫓아 빙글빙글 돌아요', 'Suddenly chases its own tail']],
    ['brave', ['씩씩함', 'Brave'], ['언제나 앞장서고, 꼬리를 번쩍 들어요', 'Always goes first, tail held high']],
    ['greedy', ['먹보', 'Hungry tummy'], ['맛있는 냄새가 나면 제일 먼저 달려와요', 'The first to come when something smells good']],
    ['calm', ['느긋함', 'Easygoing'], ['무슨 일이 있어도 하품부터 해요', 'Yawns first, whatever happens']],
  ];
  // key, name, where: at home, out of doors, or in the hall.
  const PLACES = [
    ['window', ['창가', 'The window'], 'home'], ['high', ['높은 곳', 'High up'], 'home'], ['sun', ['햇볕 드는 바닥', 'A sunny spot'], 'any'], ['bench', ['벤치 위', 'On a bench'], 'any'],
    ['flowers', ['꽃밭 옆', 'By the flowers'], 'out'], ['shade', ['나무 그늘', 'Under a tree'], 'out'], ['sea', ['바다가 보이는 곳', 'Where one sees the sea'], 'out'], ['art', ['그림 앞', 'Before a picture'], 'hall'],
  ];
  const TOYS = [['feather', ['깃털', 'Feather']], ['yarn', ['털실', 'Yarn']], ['ball', ['방울 공', 'Jingle ball']], ['bubble', ['비눗방울', 'Soap bubbles']], ['leaf', ['나뭇잎', 'Leaf']]];
  // Kinds of js/hall-sky-plan.js; what one says of it.
  const SKIES = [['clear', ['맑은 날', 'Clear skies']], ['petals', ['꽃잎 날리는 날', 'Blossom on the wind']], ['rain', ['여우비', 'A sunny shower']], ['dusk', ['노을 질 때', 'Sunset']], ['stars', ['별이 뜬 밤', 'A starry night']]];
  // Those that can be found in the games all year round.
  const TREATS = ['cat_fish', 'cat_tuna', 'cat_cream', 'cat_biscuit', 'cat_milk', 'cat_salmon', 'cat_okdom', 'cat_jaridom'];
  // What it may have been doing: key, how often in all, what it looks like when we meet (look), what it says over its head, what the card says. {cat}: its name; {who}: the other cat; {work}: the title.
  // look: 'petal' | 'leaf' (on its head) · 'flower' | 'ball' (in its mouth) · 'sleepy' · 'glad' · 'proud' · null
  // likes: drawn three times as often when this is its own place, nature, toy or sky.
  const DAYS = [
    ['nap', 12, 'sleepy', ['하암… 푹 잤어요', 'Yawn… I slept so well'], ['햇볕 드는 바닥에서 길게 낮잠을 잤어요', 'Had a long nap in the sun'], 'sun'],
    ['window', 9, null, ['창밖 구경했어요', 'I looked out of the window'], ['창가에 앉아 지나가는 배를 구경했어요', 'Sat at the window and watched the ships go by'], 'window'],
    ['flowers', 9, 'petal', ['꽃밭에 다녀왔어요', 'I have been to the flowers'], ['꽃밭에서 뒹굴다 머리에 꽃잎을 얹고 왔어요', 'Rolled about in the flowers and came back with a petal on its head'], 'flowers'],
    ['tree', 9, 'leaf', ['나무 아래서 놀았어요', 'I played under the tree'], ['나무 그늘에서 나뭇잎을 쫓아다녔어요', 'Chased leaves in the shade of a tree'], 'shade'],
    ['sea', 8, 'glad', ['바다 냄새 나죠?', 'Can you smell the sea?'], ['바다가 보이는 곳까지 산책했어요', 'Walked as far as where one sees the sea'], 'sea'],
    ['friend', 14, 'glad', ['친구랑 놀았어요', 'I played with a friend'], ['{who}와 코 인사를 하고 함께 뛰어놀았어요', 'Touched noses with {who} and ran about together'], 'brave'],
    ['napwith', 8, 'sleepy', ['친구랑 낮잠 잤어요', 'I napped with a friend'], ['{who} 곁에 꼭 붙어 낮잠을 잤어요', 'Slept curled up beside {who}'], 'calm'],
    ['art', 12, 'proud', ['멋진 그림을 봤어요', 'I saw a lovely picture'], ['‘{work}’ 앞에 한참 앉아 있었어요', 'Sat before “{work}” for a long time'], 'art'],
    ['bring', 8, 'flower', ['이거, 선물이에요', 'This is for you'], ['꽃 한 송이를 물고 와 나를 기다렸어요', 'Carried a flower home for you'], null],
    ['ball', 7, 'ball', ['또 던져 주세요!', 'Throw it again!'], ['혼자 공을 굴리며 놀았어요', 'Played with its ball all by itself'], 'ball'],
    ['tail', 5, 'glad', ['꼬리를 거의 잡았어요', 'I almost caught my tail'], ['제 꼬리를 쫓아 빙글빙글 돌았어요', 'Went round and round after its own tail'], 'funny'],
    ['snack', 5, 'glad', ['맛있는 꿈을 꿨어요', 'I dreamt of something tasty'], ['맛있는 냄새를 따라 온 마을을 한 바퀴 돌았어요', 'Followed a good smell once round the village'], 'greedy'],
    ['rain', 5, null, ['빗소리 들었어요', 'I listened to the rain'], ['비가 그칠 때까지 처마 밑에서 빗방울을 셌어요', 'Counted raindrops under the eaves until it stopped'], 'rain'],
    // Never drawn (0): only when it is true (js/hall-tale-plan.js; updates/0127_neighbours.sql). Neither who nor how often is known to anybody here.
    ['petted', 0, 'glad', ['누가 머리를 쓰다듬어 줬어요', 'Somebody stroked my head'], ['혼자 산책하다가 누가 머리를 쓰다듬어 줬어요', 'Out for a stroll by itself, it was stroked by somebody'], null],
    ['stars', 5, 'sleepy', ['별을 봤어요', 'I looked at the stars'], ['밤하늘의 별을 올려다보다 잠들었어요', 'Looked up at the stars until it fell asleep'], 'stars'],
  ];
  const FOUND = ['nature', 'treat', 'place', 'toy', 'sky'];
  // [hours away, how many things of DAYS]: the last that applies. So many are kept on the card.
  const AWAY = Object.freeze([[3, 1], [8, 2], [20, 3]]), KEPT = 12;
  const list = (rows, names) => rows.map(r => Object.freeze(Object.fromEntries(names.map((n, i) => [n, r[i]])))), by = l => new Map(l.map(k => [k.key, k])), ko = () => window.CURRENT_LANG === 'ko';
  const natures = list(NATURES, ['key', 'name', 'line']), places = list(PLACES, ['key', 'name', 'where']), toys = list(TOYS, ['key', 'name']), skies = list(SKIES, ['key', 'name']), days = list(DAYS, ['key', 'share', 'look', 'say', 'line', 'likes']);
  const all = { nature: by(natures), place: by(places), toy: by(toys), sky: by(skies), day: by(days) };
  H.catWays = Object.freeze({
    NATURES: natures, PLACES: places, TOYS: toys, SKIES: skies, TREATS: Object.freeze(TREATS), DAYS: days, FOUND: Object.freeze(FOUND), AWAY, KEPT,
    on: s => !!s && s.catDay === true && s.catsEnabled === true && s.gardenEnabled === true && s.atelierEnabled === true,
    of: (what, key) => (all[what] && all[what].get(key)) || null,
    word: pair => (pair ? pair[ko() ? 0 : 1] : ''),
  });
})(window.Hall = window.Hall || {});
