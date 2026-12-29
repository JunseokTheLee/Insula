// Hall.folkTales — tales in two halves (조각 이야기), and what the people of the
// village say when they ask a small favour (2026-12-28), Korean and English side
// by side. The agreement is js/hall-tale-plan.js; what may never be said is in
// js/hall-folk-lines.js and holds here as well. Needs hall-core.js,
// hall-folk-plan.js, hall-tale-plan.js, hall-folk-lines.js (Korean particles), and
// hall-folk-tales2.js before it: Sopo, Byeol, Mulgyeol, Dori, and picnics.
//
//   TALES   [{ key, folk, likes, work, cat, rest, whole, do }]      cat, rest, whole: [ko, en] · likes: a nature, place or sky of js/hall-cat-ways.js, or null
//           · work: it speaks of a picture ({work}), so one has to be drawn with it · do: how they look telling it (folk.once)
//   of(key) -> tale | null
//   begin({ ways, seen, works, seed, settings }) -> { key, folk, work } | null      draws the next one: three times as often what is like the cat (ways: Cat.ways),
//           never one of seen (keys, the latest last) until all of them have been. works: [Work or id] of the pictures there are to choose from;
//           without any there are only the tales without a picture. work: the id, or null. seed: 0 … 1. settings: without them, or while the workshop is off, none of Bopul's; the same with those of js/hall-picnic-plan.js: the other four (more), picnics (on)
//   say(key, part, { cat, title }) -> text | null      part: 'cat' | 'rest' | 'whole'; cat: its name as it is read out; title: of the picture. null: a word is missing
//
//   FAVOURS   [{ key, folk, ask, yes, no, done, do, glad }]      ask … done: [ko, en] · do, glad: how they look asking, and when it has been done
//   favour(folk, key) -> one of FAVOURS | null
//   text(pair, { color, cat }) -> text | null      color: a key of COLOURS, or null
//   YES, NO, THANKS      what I say to it · WILL, LEAVE: the same when it has said it once more, which begins with AGAIN[folk] · GIFTS[folk]: { fruits, treat, mats }: handing it over
//   NOTICE[folk], HINT[folk]      over their head when I come near and it has been done | when they know the other half
//   COLOURS   { key of js/hall-cat-walk.js: [ko, en] }
//
// A TALE. The cat remembers what suits it, in a few words; whoever was there knows what it really was. The two do not fit, and that is why they
// do. Funny by the cat being serious. Nobody was ever told off, hurt, lost or afraid. Another cat may be in it ("a neighbour's cat"),
// never whose it is. Of a picture nothing is said but its title: what is on it, or what it means, nobody here knows. Keys are remembered: never changed.
//
// A FAVOUR is a small wish with a silly reason, never a task: nothing to be fetched, no reward beforehand. "Another time" is as good an answer
// as "gladly" and is taken with a smile, never with a sigh. It is not asked again.
"use strict";
(function (H) {
  // key, likes, a picture?, how they look, the cat's half, the other half, the whole
  const YEOBAEK = [
    ['blanket', 'calm', true, 'think',
      ['저 어제 혼났어요…', 'I got told off yesterday…'],
      ['{cat:이}요? 문을 닫으려는데 {work} 앞에서 자고 있더라고요. 깨우기 미안해서 담요를 덮어 줬어요. …아, 그때 ‘쉿!’ 했거든요. 제 발소리한테요.', "{cat}? I was closing up, and there was somebody asleep in front of {work}. So I fetched a blanket. …Ah. I did say “shh!” To my own feet."],
      ['{work} 앞에서 잠든 {cat:이}에게 여백이 담요를 덮어 줬어요. ‘쉿!’은 여백이 제 발소리한테 한 말이었대요.', "{cat} fell asleep in front of {work}, and Yeobaek fetched a blanket. The “shh!” was meant for Yeobaek's own feet."]],
    ['guard', 'brave', false, 'nod',
      ['밤새 전시장을 지켰어요!', 'I guarded the hall all night!'],
      ['지켰죠. …제 의자를요. 아침에 와 보니 거기 앉아서 꼼짝을 안 하길래, 저는 하루 종일 서서 일했어요. 정말 안전한 의자였어요.', "It did. …It guarded my chair. I came in the morning, it wouldn't budge, and I worked standing up all day. A very safe chair, that."],
      ['{cat:이}가 밤새 지킨 건 여백의 의자였어요. 여백은 하루 종일 서서 일했지만, 세상에서 제일 안전한 의자였대요.', "What {cat} guarded all night was Yeobaek's chair. Yeobaek worked standing up all day, beside the safest chair in the world."]],
    ['stare', 'aloof', true, 'laugh',
      ['그림이 먼저 눈을 깜빡였어요', 'The picture blinked first'],
      ['{cat:이}가 눈싸움을 하고 있었어요. …{work:이랑}요. 그래서 제가 심판을 봤죠. 음, 제 기록은 조금 달라요. {cat:이}가 하품을 했거든요.', "{cat} was having a staring match. …With {work}. So I was the referee. Hm. My notes differ a little. Somebody yawned."],
      ['{cat:이}와 {work:이가} 눈싸움을 했어요. 심판 여백의 기록에 따르면, {cat:이}가 하품을 해서 그림이 이겼대요.', "{cat} and {work} had a staring match. According to Yeobaek, the referee, the picture won. {cat} yawned."]],
    ['crooked', 'high', false, 'think',
      ['비뚤어진 액자를 고쳐 줬어요', 'I put a crooked frame right'],
      ['…아, 그거요. 제가 반나절 걸려 맞춘 액자예요. {cat:이}가 지나가다 꼬리로 톡 치더라고요. 얼른 자를 대 봤더니, 이번엔 정말 반듯했어요. 제 반나절은 뭐였을까요.', '…Ah, that. It had taken me half a day to hang it straight. {cat} went by and gave it a tap with its tail. I ran for my ruler, and now it really was straight. What was I doing all that time?'],
      ['여백이 반나절 걸려 맞춘 액자를 {cat:이}가 꼬리로 톡 쳤더니, 그제야 정말 반듯해졌대요.', "Yeobaek spent half a day hanging a frame straight. Then {cat}'s tail gave it one tap, and it really was."]],
    ['shadow', 'dusk', false, 'moved',
      ['벽 속에 커다란 친구가 살아요', 'A big friend lives in the wall'],
      ['해 질 때 벽에 비친 그림자예요. {cat:이}가 앞발을 들면, 그 친구도 들더라고요. …둘이 인사가 안 끝나길래, 저는 커튼을 조금 늦게 내렸어요.', "That's a shadow, at sunset. {cat} lifted a paw, and the big friend lifted a paw. …They were still saying goodbye, so I let the curtains down a little late."],
      ['해 질 무렵, {cat:이}는 제 그림자와 앞발 인사를 나눴어요. 인사가 끝날 때까지 여백이 커튼을 늦게 내려 줬대요.', '{cat} and its own shadow waved to one another at sunset. Yeobaek kept the curtains open until they had finished.']],
    ['author', 'funny', false, 'show',
      ['저 글도 쓸 줄 알아요', 'I can write, too'],
      ['제 수첩 얘기군요. 물그릇에 발을 담갔다가 그대로 수첩 위를 걸어갔어요. …그날 제가 적은 말 중에서, 그 발자국 한 줄이 제일 좋았어요.', "That would be my notebook. Somebody stepped out of its water bowl and walked straight across the page. …I wrote a lot that day. The line of paw prints is the best of it."],
      ['{cat:이}가 젖은 발로 여백의 수첩 위를 걸어갔어요. 여백은 그 발자국 한 줄이 그날 적은 것 가운데 제일 좋았대요.', "{cat} walked across Yeobaek's notebook with wet paws. Yeobaek thinks that line of prints is the best thing written that day."]],
    ['lunchbox', 'greedy', false, 'laugh',
      ['저 오늘 처음으로 장을 봤어요', 'I went shopping today, all alone'],
      ['제 도시락에서요. …열어 보니 생선만 없고, 그 자리에 나뭇잎이 한 장 놓여 있었어요. 값을 치르고 간 거죠. 참 예의 바른 손님이었어요.', "In my lunch box. …I opened it, the fish was gone, and in its place lay a leaf. It had paid, you see. Such a well-mannered customer."],
      ['{cat:이}가 여백의 도시락에서 생선을 가져가고, 값으로 나뭇잎 한 장을 두고 갔어요.', "{cat} took the fish out of Yeobaek's lunch box and paid for it with a leaf."]],
    ['warm', 'bench', false, 'glad',
      ['그 벤치는 저절로 따뜻해져요', 'That bench warms up by itself'],
      ['{cat:이}가 오기 바로 전까지, 거기서 이웃 고양이가 자거든요. 하나가 일어나면 하나가 와서 누워요. …둘은 아직 서로를 몰라요. 벤치만 알죠.', "That's because a neighbour's cat sleeps there until just before {cat} arrives. One gets up, the other lies down. …They have no idea of each other. Only the bench knows."],
      ['{cat:이}가 좋아하는 따뜻한 벤치는, 이웃 고양이가 방금까지 자던 자리였어요. 그걸 아는 건 벤치와 여백뿐이래요.', "{cat}'s warm bench is where a neighbour's cat has just been sleeping. Only the bench and Yeobaek know."]],
    ['follow', 'art', true, 'laugh',
      ['발소리가 저를 졸졸 따라왔어요', 'Some footsteps followed me about'],
      ['그 발소리, 저예요. {cat:이}가 {work} 앞에서 자꾸 돌아보길래 따라오라는 줄 알았거든요. …전시장을 한 바퀴 돌고 알았어요. 저도 {cat:이}도, 서로 안내받는 줄 알았던 거예요.', "The footsteps were mine. {cat} kept looking round at me in front of {work}, so I thought I was to follow. …We went once round the hall before it dawned on me. Each of us thought the other was the guide."],
      ['{work} 앞에서 시작해 전시장을 한 바퀴. {cat:이}도 여백도, 상대가 안내해 주는 줄 알았대요.', "Once round the hall, starting from {work}. {cat} and Yeobaek each thought the other was the guide."]],
  ];
  const SAESUN = [
    ['biscuit', 'funny', false, 'laugh',
      ['땅에 심으면 간식이 열린대요', 'Plant a snack and it grows'],
      ['제가 씨앗 심는 걸 보더니, {cat:이}도 옆에 비스킷을 묻더라고요! 그러고는 물을 달라고 야옹야옹. …줬죠! 혹시 모르잖아요!', "{cat} watched me sowing seeds, and then buried a biscuit right beside them! And miaowed at me until I watered it. …Of course I did! You never know!"],
      ['{cat:이}가 새순을 따라 비스킷을 땅에 심었어요. 새순은 혹시 몰라서 물도 줬대요.', '{cat} saw Saesun sowing seeds and planted a biscuit. Saesun watered it, just in case.']],
    ['nest', 'high', false, 'laugh',
      ['구름 위에서 낮잠 잤어요', 'I had a nap on a cloud'],
      ['그 구름, 제 밀짚모자예요! 잠깐 벗어 뒀더니 {cat:이}가 쏙. 그래서 오후 내내 맨머리로 다녔는데요, 꽃들이 저를 못 알아보고 “누구세요?” 하던데요.', "That cloud was my straw hat! I took it off for one second, and in went {cat}. So I walked about bareheaded all afternoon, and the flowers went, “Excuse me, who are you?”"],
      ['{cat:이}가 낮잠을 잔 구름은 새순의 밀짚모자였어요. 모자 없는 새순을 꽃들이 못 알아봤대요.', "The cloud {cat} napped on was Saesun's straw hat. Without it, the flowers didn't recognise Saesun."]],
    ['tailrain', 'rain', false, 'moved',
      ['제 꼬리에만 비가 왔어요', 'It rained on my tail and nowhere else'],
      ['으악, 그거 저예요! 꽃밭에 물을 주는데, 못 보던 꽃이 하나 있는 거예요. 복슬복슬한 게요. 정성껏 물을 줬더니… 그 꽃이 저를 돌아보던데요.', "Oh no, that was me! I was watering the flowers, and there was one I'd never seen before. A fluffy one. So I gave it plenty… and it turned round and looked at me."],
      ['새순이 새로 핀 꽃인 줄 알고 정성껏 물을 준 것은, 꽃밭에 숨은 {cat:이}의 꼬리였어요.', "Saesun lovingly watered a new flower. It was {cat}'s tail, sticking out of the flower bed."]],
    ['butterfly', 'flowers', false, 'glad',
      ['제 코에 꽃이 피었어요', 'A flower came up on my nose'],
      ['나비가 앉은 거예요! {cat:이} 코에요. 둘 다 꼼짝을 안 하니까 저도 숨을 꾹 참았죠. 온 정원이 조용했는데… 에취! 네, 그건 저였어요.', "It was a butterfly! Right on {cat}'s nose. Neither of them moved, so I held my breath, and the whole garden went quiet, and then… achoo! Yes. That was me."],
      ['{cat:이} 코에 나비가 앉았어요. 온 정원이 숨을 참았는데, 새순이 그만 재채기를 했대요.', "A butterfly sat down on {cat}'s nose. The whole garden held its breath, until Saesun sneezed."]],
    ['digger', 'brave', false, 'glad',
      ['제가 보물을 묻어 놨어요', 'I have buried a treasure'],
      ['어쩐지! {cat:이}가 파 놓은 구덩이가 딱 좋길래, 고맙습니다 하고 꽃을 심었거든요. 어제 그 꽃이 피었는데요… 뿌리 옆에서 방울 공이 딸랑, 하던데요?', "So that's it! {cat} had dug such a perfect hole that I said thank you and put a flower in. It opened yesterday. And down by the roots something goes jingle…"],
      ['{cat:이}가 방울 공을 묻은 자리에 새순이 꽃을 심었어요. 그 꽃은 바람이 불면 딸랑 소리가 난대요.', "Saesun planted a flower right where {cat} had buried its jingle ball. When the wind blows, that flower jingles."]],
    ['salad', 'greedy', false, 'shrug',
      ['여기 식당, 샐러드는 별로예요', "The salad here isn't up to much"],
      ['그거 제 잔디예요! 한입 먹더니 {cat:이}가 저를 이렇게 올려다봤어요. “이걸… 직접 키우셨다고요?” 하는 얼굴로요. 네, 제가 키웠습니다. 다음엔 소스도 준비할게요.', "That was my lawn! {cat} took one bite and looked up at me like this. “And you grew it… yourself?” Yes. Yes, I did. Next time there will be a dressing."],
      ['{cat:이}가 식당 샐러드인 줄 알고 맛본 것은 새순이 키운 잔디였어요. 새순은 다음엔 소스를 준비하겠대요.', "The salad {cat} tried was Saesun's lawn. Saesun has promised a dressing for next time."]],
    ['backtoback', 'shade', false, 'moved',
      ['등이 따뜻한 나무를 찾았어요', 'I found a tree with a warm back'],
      ['그 나무 뒤에요, 이웃 고양이가 있었어요! {cat:이}는 이쪽, 그 고양이는 저쪽. 덤불 사이로 등을 꼭 붙이고 자더라고요. 둘 다 나무인 줄 알고요. …저요? 저도 모른 척했죠!', "Behind that tree there was a neighbour's cat! {cat} on this side, the other one on that side, asleep back to back through the bush. Each thought the other was the tree. …Me? I never said a word!"],
      ['{cat:이}가 등을 기댄 따뜻한 나무는 이웃 고양이였어요. 이웃 고양이도 {cat:이}를 나무인 줄 알았대요.', "The tree with the warm back was a neighbour's cat. The neighbour's cat thought {cat} was the tree."]],
    ['blossoms', 'petals', false, 'laugh',
      ['제가 봄을 한 번 더 틀었어요', 'I switched spring on again'],
      ['맞아요, 진짜로 그랬어요! 떨어진 꽃잎을 하루 종일 쓸어서 산처럼 모아 놨는데, {cat:이}가 그 위로 풍덩! 온 정원에 꽃잎이 다시 날렸어요. …빗자루요? 그냥 내려놨어요. 너무 예뻐서.', "It really did! I'd been sweeping up petals all day into one great heap, and {cat} went splash, right into it! It was snowing blossom all over the garden again. …The broom? I put it down. It was too lovely."],
      ['새순이 하루 종일 모은 꽃잎 더미에 {cat:이}가 풍덩 뛰어들었어요. 그날 정원에는 봄이 두 번 왔대요.', '{cat} jumped into the heap of petals Saesun had been sweeping up all day. The garden had spring twice that day.']],
    ['visitor', 'art', true, 'glad',
      ['꽃을 데리고 그림 보러 갔어요', 'I took a flower to see a picture'],
      ['{cat:이} 등에 민들레 하나가 딱 붙어 있었거든요. 그대로 {work} 앞까지 다녀왔대요! 그 민들레, 화단에 돌아와서 어찌나 자랑을 하던지… 이제 화단에서 그 그림 모르는 꽃이 없어요.', "There was a dandelion stuck to {cat}'s back, and off it went like that, all the way to {work}! You should have heard that dandelion when it came home. There isn't a flower in the bed now that hasn't been told about it."],
      ['{cat:이} 등에 붙은 민들레가 {work:을를} 보고 왔어요. 화단에 돌아와서 한참 자랑했대요.', "A dandelion on {cat}'s back went to see {work}. Back in the flower bed it talked of nothing else."]],
  ];
  const SALGU = [
    ['hide', 'shy', false, 'laugh',
      ['살구랑 숨바꼭질해서 제가 이겼어요', 'I beat Salgu at hide-and-seek'],
      ['이긴 거 맞아요! 온 마을을 뒤져도 {cat:이}가 없는 거예요. 화분 밑도 보고, 우체통도 보고. 그런데 알고 보니까요… 제 뒤에서 저랑 같이 찾고 있었어요.', "Fair and square! I searched the whole village. Under the flowerpots, behind the letter box. No {cat}. And then it turned out… it had been right behind me all along, helping me look."],
      ['숨바꼭질에서 살구가 {cat:이}를 못 찾은 까닭은, {cat:이}가 살구 뒤를 따라다니며 같이 찾고 있었기 때문이에요.', "Salgu couldn't find {cat} at hide-and-seek, because {cat} was walking right behind Salgu, helping to look."]],
    ['playmate', 'aloof', false, 'think',
      ['오늘은 제가 살구랑 놀아 줬어요', 'I kept Salgu amused today'],
      ['에이, 제가 놀아 준 거죠! 제가 깃털을 이렇게 흔들면 {cat:이}는 앉아서 보고, 저는 이리 뛰고, 저리 뛰고, 구르고, 숨이 차고… 어?', "Oh no, I was the one amusing {cat}! I waved the feather, like this, and {cat} sat and watched while I ran this way, and that way, and rolled over, and got all out of breath, and… oh."],
      ['살구가 깃털을 흔들며 뛰고 구르는 동안 {cat:이}는 앉아서 구경했어요. 누가 누구와 놀아 준 건지, 살구도 이제 안대요.', 'Salgu ran and rolled about with a feather while {cat} sat and watched. Salgu has now worked out who was amusing whom.']],
    ['mansion', 'calm', false, 'glad',
      ['살구가 멋진 집을 줬어요', 'Salgu gave me a splendid house'],
      ['제가 고양이 집을 지었거든요. 지붕도 있고, 창문도 있고, 문패까지! {cat:이}가 한 바퀴 둘러보더니 아주 마음에 든대요. …나무판이 담겨 온 상자가요.', "I built a cat house. With a roof, and a window, and a name on the door! {cat} walked all round it and was delighted. …With the box the planks came in."],
      ['살구가 지붕과 창문이 있는 고양이 집을 지어 줬어요. {cat:이}는 그 재료가 담겨 온 상자를 골랐대요.', 'Salgu built a cat house with a roof and a window. {cat} chose the box the planks had come in.']],
    ['socks', 'greedy', false, 'glad',
      ['걸어 다니는 생선을 봤어요', 'I saw a fish go for a walk'],
      ['아, 그거 제 양말이에요! 생선 무늬 양말을 신고 왔더니, {cat:이}가 하루 종일 제 뒤만 졸졸 따라왔어요. 꿈만 같았어요. 저 이제 양말은 다 생선으로 살 거예요.', "Oh, those were my socks! I had my fish socks on, and {cat} trotted after me all day long. It was like a dream. From now on I'm only buying fish."],
      ['{cat:이}가 하루 종일 따라다닌 생선은 살구의 양말 무늬였어요. 살구는 이제 양말은 다 생선 무늬로 산대요.', "The fish {cat} followed about all day was on Salgu's socks. Salgu isn't buying any other kind now."]],
    ['star', 'stars', false, 'show',
      ['제가 별을 하나 잡았어요', 'I have caught a star'],
      ['밤에 제가 손전등을 켰는데, 바닥에 생긴 동그란 빛을 {cat:이}가 앞발로 꾹! 그런데 딱 그때 건전지가 다 된 거예요. …네, 불이 꺼졌어요. 잡은 거 맞죠, 그럼.', "I had my torch on one night, and there was this round light on the ground, and {cat} went pounce! And at that very moment the battery ran out. …So yes, the light went out. I'd call that caught."],
      ['{cat:이}가 앞발로 누르는 순간 살구의 손전등 불이 꺼졌어요. 그래서 {cat:이}는 별을 잡은 고양이가 됐답니다.', "Salgu's torch went out at the very moment {cat} pounced on its light. And that is how {cat} caught a star."]],
    ['waves', 'sea', false, 'laugh',
      ['제가 바다를 쫓아냈어요', 'I chased the sea away'],
      ['봤어요! 파도가 오면 {cat:이}가 “야옹!” 하고, 파도가 물러나면 이렇게 가슴을 쭉! 그런데 금방 또 오는 거예요. 그래서 저도 옆에서 같이 “야옹!” 했어요. 우리 둘이 해 질 때까지 지켰어요.', "I saw it! A wave came, {cat} went “miaow!”, the wave went away, and out went {cat}'s chest, like this! Only it kept coming back. So I stood beside it and went “miaow!” too. We held that beach until sunset."],
      ['파도가 올 때마다 {cat:이}와 살구가 나란히 “야옹!” 했어요. 바다는 그때마다 물러났대요.', 'Whenever a wave came in, {cat} and Salgu stood side by side and miaowed. The sea went back every single time.']],
    ['breathing', 'sun', false, 'moved',
      ['숨 쉬는 방석을 찾았어요', 'I found a cushion that breathes'],
      ['그거 이웃 고양이예요! 햇볕 자리에서 자고 있었는데, {cat:이}가 그 위에 그대로 포개 눕더라고요. 깰까 봐 저는 까치발로 살금살금 지나갔어요. …보고 싶어서 다시 살금살금 돌아왔고요. 또 갔고요.', "That was a neighbour's cat! It was asleep in the sun, and {cat} simply lay down on top. I tiptoed past so as not to wake them. …And tiptoed back, to have another look. And past again."],
      ['{cat:이}가 찾은 숨 쉬는 방석은 햇볕에서 자던 이웃 고양이였어요. 살구는 그 앞을 까치발로 자꾸 지나다녔대요.', "The breathing cushion was a neighbour's cat, asleep in the sun. Salgu kept tiptoeing past to have another look."]],
    ['ticket', 'art', true, 'think',
      ['그림 보고 관람료를 냈어요', 'I paid to see a picture'],
      ['여백한테 들었어요. {work} 앞에 방울 공이 하나 놓여 있더래요. {cat:이}가 제일 아끼는 거요! 감동해서 잘 간직하려고 했더니… {cat:이}가 와서 거스름돈처럼 도로 물고 갔대요.', "Yeobaek told me. There was a jingle ball lying in front of {work}. {cat}'s very own favourite! Yeobaek was so touched and was going to treasure it… and then {cat} came back and collected it. As change, I suppose."],
      ['{cat:이}가 {work} 앞에 아끼는 방울 공을 관람료로 두었어요. 그리고 거스름돈으로 방울 공을 받아 갔대요.', '{cat} left its favourite jingle ball in front of {work} as the entrance fee. And took a jingle ball home as change.']],
    ['queue', 'brave', false, 'shrug',
      ['제가 모두를 줄 세웠어요', 'I made everybody queue up'],
      ['정말이에요! 간식 시간에 {cat:이}가 맨 앞에 딱 서니까, 이웃 고양이가 그 뒤에 서고, 저도 얼떨결에 맨 뒤에 섰어요. 그런데 줄이 안 줄어요. …생각해 보니 간식 주는 사람이 저더라고요.', "It did! At snack time {cat} stood at the front, a neighbour's cat stood behind it, and before I knew it I was standing at the end. And the queue didn't move. …Then I remembered who gives out the snacks. Me."],
      ['{cat:이}, 이웃 고양이, 그리고 살구가 간식을 먹으려고 줄을 섰어요. 간식 주는 사람이 맨 뒤에 서 있어서 줄이 안 줄었대요.', "{cat}, a neighbour's cat and Salgu queued up for snacks. Nothing happened. The one who gives them out was last in the queue."]],
  ];

  // Only while there is a workshop (js/hall-workshop-plan.js): begin() draws one of these only when it is told so.
  const BOPUL = [
    ['helper', 'funny', false, 'laugh',
      ['저 오늘 취직했어요', "I've got a job now"],
      ['맞아요, 실 잡아 주는 일이요! 첫날부터 어찌나 열심히 했는지, 실을 다 감았어요. 실패 말고, 의자랑 탁자랑 저한테요. …퇴근은 제가 풀려나고 나서 같이 했어요.', "It has, it holds the wool for me! It worked so hard on its first day that all of it got wound. Not onto the spool. Round the chair, the table and me. …We both went home once I'd been unwound."],
      ['{cat:이}가 보풀의 공방에서 실 잡아 주는 일을 했어요. 실은 의자와 탁자와 보풀에게 아주 꼼꼼하게 감겼대요.', '{cat} got a job holding the wool in the workshop. The wool was wound very neatly round the chair, the table and Bopul.']],
    ['shell', 'sea', false, 'moved',
      ['바닷가에서 예쁜 조개를 주웠어요', 'I found a lovely shell by the sea'],
      ['그 조개, 제 단추예요! 한참 찾던 건데요. 그런데 세상에서 제일 자랑스러운 얼굴로 들고 왔길래, 저도 “와, 조개다!” 했어요. …그래서 지금 제 옷에는 조개가 다섯 개 달려 있어요.', "That shell is my button! I'd been looking for it for ages. But it came along with the proudest face in the world, so I said, “Oh, a shell!” …And that's why there are five shells on my clothes now."],
      ['{cat:이}가 바닷가에서 주운 조개는 보풀이 잃어버린 단추였어요. 보풀은 이제 단추를 모두 조개라고 부른대요.', 'The shell {cat} found by the sea was a button Bopul had lost. Bopul calls all buttons shells now.']],
    ['pencil', 'aloof', false, 'laugh',
      ['연필이 어디 있는지 저는 알아요', 'I know where the pencil is'],
      ['아, 그래서였구나! {cat:이}가 하루 종일 제 귀만 쳐다보더라고요. 저는 제 귀가 예쁜가 보다 하고… 머리를 세 번이나 빗었어요.', "So that's what it was! {cat} kept looking at my ear all day long. I thought, what a nice ear I must have… and combed my hair three times."],
      ['{cat:이}는 보풀의 연필이 귀 뒤에 있는 걸 알고 하루 종일 쳐다봤어요. 보풀은 귀가 예뻐서 그런 줄 알았대요.', "{cat} knew the pencil was behind Bopul's ear and stared at it all day. Bopul thought it was because the ear was so pretty."]],
    ['basket', 'shy', false, 'glad',
      ['아무도 못 찾는 자리를 찾았어요', "I've found a spot nobody can find"],
      ['제 천 바구니요! 천을 하나 꺼내려는데 그 천이 하품을 하는 거예요. 그래서 살짝 덮어 주고 다른 색을 쓰기로 했어요. 오늘 만든 게 알록달록한 건 다 그래서예요.', "My basket of cloth! I was going to take out a piece, and it yawned. So I tucked it in again and used another colour. That's why everything I made today is so very colourful."],
      ['{cat:이}가 찾은 비밀 자리는 보풀의 천 바구니였어요. 깨우지 않으려고 다른 천을 쓰는 바람에, 그날 만든 건 모두 알록달록했대요.', "{cat}'s secret spot was Bopul's basket of cloth. Bopul used other colours so as not to wake it, and everything made that day came out very colourful."]],
    ['footprints', 'art', true, 'show',
      ['저도 전시장에 작품이 있어요', 'I have a work in the hall, too'],
      ['물감 밟고 간 발자국이요! 제 탁자에서 {work} 앞까지 쭉 이어졌거든요. 여백이 걸레를 들고 왔는데, 한참 보더니 도로 들고 갔어요. 옆에 이름표만 붙이고요. ‘산책’이라고요.', "It walked through my paint! There were prints all the way from my table to {work}. Yeobaek came with a mop, looked at them for a long while, and took the mop away again. There's only a label beside them now. It says “A Walk”."],
      ['{cat:이}가 물감 묻은 발로 {work} 앞까지 걸어갔어요. 여백은 발자국을 지우는 대신 ‘산책’이라는 이름표를 붙였대요.', '{cat} walked all the way to {work} with paint on its paws. Instead of mopping it up, Yeobaek put a label beside it: “A Walk”.']],
    ['ruler', 'calm', false, 'think',
      ['오늘은 제가 자였어요', 'I was a ruler today'],
      ['진짜예요! 자를 잃어버려서, 낮잠 자는 {cat:이} 옆에 나무를 대고 쟀거든요. 머리부터 꼬리까지 딱 한 고양이. 그런데 재는 도중에 몸을 동그랗게 마는 바람에… 의자 다리 하나가 짧아요.', "It really was! I'd lost mine, so I held the wood up against {cat}, who was having a nap. One cat long, from nose to tail. Only it curled up halfway through… and now the stool has one short leg."],
      ['보풀이 낮잠 자는 {cat:이}로 의자 다리를 쟀어요. 도중에 {cat:이}가 몸을 동그랗게 말아서, 다리 하나가 짧아졌대요.', 'Bopul measured the legs of a stool against {cat}, who was asleep. {cat} curled up halfway through, so one leg is short.']],
    ['awning', 'high', false, 'moved',
      ['지붕이 저를 안아 줬어요', 'The roof gave me a hug'],
      ['천막 위에서 잤거든요! 천이 폭 꺼져서, 밑에서 올려다보면 동그란 배가 그대로 보였어요. 저는 하루 종일 그 밑에서 일했어요. 해는 가려지고, 가끔 드르렁 소리도 나고, 참 좋더라고요.', "It slept on top of the awning! The cloth sank in, and from below one could see a perfectly round tummy. I worked under it all day. Plenty of shade, and a snore now and then. It was lovely."],
      ['{cat:이}가 공방 천막 위에서 낮잠을 잤어요. 보풀은 하루 종일 그 동그란 배 그늘에서 일했대요.', "{cat} had a nap on top of the workshop's awning. Bopul worked all day in the shade of its round tummy."]],
    ['pawshake', 'brave', false, 'laugh',
      ['거울 속 고양이랑 악수했어요', 'I shook hands with the cat in the mirror'],
      ['우리 공방엔 거울이 없어요! 구멍 난 천을 한 장 널어 놨는데, 이쪽엔 {cat:이}, 저쪽엔 이웃 고양이가 앉아서 구멍으로 앞발을 내민 거예요. 둘 다 얼마나 정중하던지, 저까지 허리 숙여 인사했어요.', "There is no mirror in the workshop! I'd hung up a cloth with a hole in it, {cat} was sitting on this side and a neighbour's cat on that, and each put a paw through the hole. They were so formal about it that I bowed as well."],
      ['{cat:이}가 악수한 거울 속 고양이는, 널어 둔 천 건너편에 앉은 이웃 고양이였어요. 보풀도 옆에서 같이 인사했대요.', "The cat in the mirror was a neighbour's cat, sitting on the other side of a cloth with a hole in it. Bopul stood by and bowed."]],
    ['ribbon', 'flowers', false, 'show',
      ['제가 정원을 묶어 놨어요', 'I have tied up the garden'],
      ['그거 {cat:이}였어요? 꽃에서 벤치로, 벤치에서 나무로 제 털실이…. 풀려고 따라갔더니 맨 끝에 {cat:이}가 앉아 있더라고요. ‘이제 알았어?’ 하는 얼굴로요. …그날 하루는 그냥 뒀어요. 리본 같잖아요.', "So that was {cat}? My wool went from a flower to the bench, and from the bench to a tree… I followed it to undo it, and there at the very end sat {cat}, with a face that said, “Noticed at last?” …I left it up for the day. It looked like a ribbon."],
      ['{cat:이}가 보풀의 털실로 꽃과 벤치와 나무를 이어 놓았어요. 정원은 하루 동안 리본을 달고 있었대요.', "{cat} joined a flower, a bench and a tree with Bopul's wool. For a whole day the garden wore a ribbon."]],
  ];

  // What js/hall-tale-plan.js lets them ask. key, how they look asking, and when it is done; asking, to "gladly", to "another time", when it has been done.
  const ASKED = {
    saesun: [
      ['water', 'think', 'glad',
        ['비밀인데요, 식물들은 제가 물감을 주면 “어, 왔어요?” 하는데 키운 사람이 주면 춤을 춰요. 저 그 춤 한번 보고 싶은데… 키우는 식물한테 물감 한번 부어 줄래요?', "Can you keep a secret? When I pour the paint, the plants go “oh, it's you”. When it's whoever raised them, they dance. I'd love to see that once… Would you pour some for one of yours?"],
        ['야호! 저는 멀리서 보고 있을게요. 식물들은 누가 보면 부끄러워하거든요.', "Hooray! I'll watch from over here. They get shy with an audience."],
        ['그럼요, 그럼요! 덕분에 저도 춤을 좀 배워 둘 수 있겠다.', 'Of course, of course! That leaves me time to learn a few steps myself.'],
        ['봤어요! 잎이 요렇게, 요렇게! 방금 그거 춤 맞죠? 와, 저 오늘 꿈에서도 볼 것 같아요.', "I saw it! The leaves went like this, and like this! That was dancing, wasn't it? Oh, I'll be seeing that in my sleep."]],
      ['smell', 'laugh', 'glad',
        ['저는 코가 하나잖아요. 이 꽃 향기를 맡으면 저 꽃이 “저는요?” 하고, 저 꽃한테 가면 또… 다 자란 식물 곁에 잠깐 서서 제 코 대신 향기 좀 맡아 줄래요?', "I've only got the one nose, you see. I smell this flower, and that one goes “and me?”, and when I get there… Would you stand beside a grown plant for a moment and be my second nose?"],
        ['코가 두 개가 됐다! 든든해요.', "Two noses! We're a proper team now."],
        ['괜찮아요! 향기는 도망 안 가요. 가끔 산책은 나가지만요.', "That's fine! A scent never runs away. It does go for the odd walk."],
        ['어, 풀 냄새 난다! 다녀왔구나! 걔 지금 어깨가 으쓱으쓱해요. 잎이 어깨거든요.', "Oh, you smell all green! You've been! That one is so proud, look at its shoulders. The leaves are its shoulders."]],
      ['look', 'think', 'glad',
        ['수국이 자꾸 물어봐요. 전시장에는 어떤 {color:이가} 사냐고요. 저는 맨날 흙만 보니까 할 말이 없어서… {color:이가} 있는 그림 앞에 잠깐 서 있다가 와 줄래요?', "The hydrangea keeps asking me what sort of {color} lives up in the hall. And I look at soil all day, so what do I know… Would you go and stand before a picture with some {color} in it?"],
        ['고마워요! 수국한테 귀 쫑긋하고 있으라고 할게요. 귀가 어디인지는 모르지만요.', "Thank you! I'll tell the hydrangea to prick up its ears. Wherever those are."],
        ['좋아요! 그동안 수국한테는 제가 아는 갈색 얘기를 해 줄게요. 많이 알거든요.', "All right! Meanwhile I'll tell it about brown. I know a great deal about brown."],
        ['보고 왔죠! 눈 속에 {color:이가} 아직 조금 남아 있어요. 수국아, 여기 봐, 여기!', "You've been to see it! There's still a bit of {color} in your eyes. Hydrangea, look! Look here!"]],
      ['sea', 'think', 'glad',
        ['해바라기들이 바다 얘기를 듣고 싶대요. 그런데 뿌리가 있어서 못 가잖아요. 바깥 벤치에 앉아서, 대신 바다 좀 보고 와 줄래요?', "The sunflowers would love to hear about the sea. Only they've got roots, so they can't go. Would you sit on a bench outside and look at it for them?"],
        ['와! 해바라기들이 벌써 고개를 이쪽으로 돌렸을걸요. 귀가 밝거든요.', "Oh! I bet they've all turned their heads this way already. They've got very sharp ears."],
        ['그럼 오늘은 제가 파도 소리를 내 줄게요. 쏴아아. …어때요, 비슷하죠?', "Then I'll do the waves for them today. Whoosh. …Quite like it, isn't it?"],
        ['바닷바람 냄새다! 해바라기 여러분, 다녀오셨습니다! …다들 지금 엄청 좋아하는 거예요. 조용히요.', "You smell of sea breeze! Sunflowers, our traveller is back! …They're wild with joy. In their quiet way."]],
      ['game', 'laugh', 'glad',
        ['땅속에 있는 씨앗들이요, 심심하대요. 아래엔 놀 게 없거든요. 게임 한 판 하고 와서, 신난 발걸음으로 이 위를 콩콩 지나가 줄래요?', "The seeds are bored down there. There's nothing to do underground. Would you play one of the games, and then come back over here with a spring in your step?"],
        ['씨앗들이 벌써 들썩들썩해요. 흙이 움직이는 거 봤어요?', "They're wriggling already. Did you see the soil move?"],
        ['좋아요, 그럼 제가 자장가를 불러 줄게요. 노래 실력은… 씨앗들이 이해해 줘요.', "All right, then I'll sing them a lullaby. As for my singing… seeds are very understanding."],
        ['콩콩, 이 발소리! 씨앗들이 다 깼어요. 봄인 줄 아나 봐요. 어떡해, 너무 귀여워!', "Hop, hop, there it is! You've woken them all up. They think it's spring. Oh, bless them!"]],
    ],
    yeobaek: [
      ['bench', 'think', 'moved',
        ['벤치가 오래 비어 있으면, 저는 자꾸 벤치한테 말을 걸게 돼요. …남들이 보면 좀 그렇잖아요. 전시장 벤치에 잠깐만 앉아 줄래요?', "When a bench stands empty for long, I start talking to it. …It doesn't look very good. Would you sit down on one in the hall for a little while?"],
        ['…고마워요. 벤치도 저도 체면이 서겠어요.', "…Thank you. That will save my face. And the bench's."],
        ['네, 괜찮아요. 오늘은 제가 앉을게요. …말은 작게 걸고.', "Quite all right. I'll sit there myself today. …And talk quietly."],
        ['벤치가 따뜻하던데요. …덕분에 오늘은 말을 안 걸었어요. 인사만 했어요. 조금 길게.', "The bench was warm. …So I didn't talk to it at all today. I only said hello. At some length."]],
      ['room', 'nod', 'glad',
        ['작가 방 하나가 오늘 유난히 조용해요. 제가 가 봤자… 저는 발소리도 조용해서요. 아무 방이나 한번 들어가 봐 줄래요?', "One of the artists' rooms is very quiet today. It's no use my going… I walk quietly, too. Would you look into one? Any of them."],
        ['…평소처럼 걸으면 돼요. 그 발소리가 좋은 거예요.', '…Just walk the way you do. That is the nice part.'],
        ['네. 조용한 것도 방이 잘하는 일이에요. …제일 잘하죠.', 'Yes. Being quiet is something rooms do well. …Best of all, really.'],
        ['어느 방에 다녀왔죠. …문턱에 발소리가 조금 남아 있었어요. 그런 건 안 쓸어요. 아껴 둬요.', "You have been in one of the rooms. …There was a bit of footstep left on the doorstep. I don't sweep those up. I keep them."]],
      ['look', 'think', 'moved',
        ['오늘 {color:을를} 한 번도 못 봤어요. …수첩을 넘기다 알았어요. 저 대신 {color:이가} 있는 그림 앞에 잠깐 서 있다가 와 줄래요?', "I haven't seen any {color} today. …I noticed it going through my notebook. Would you stand before a picture with some {color} in it for a moment, for me?"],
        ['…벌써 조금 본 기분이에요.', '…I feel as if I had seen a little already.'],
        ['괜찮아요. 눈을 감으면 {color:이가} 하나쯤 있어요. …있네요.', "That's all right. If I close my eyes there is usually a bit of {color}. …Yes, there it is."],
        ['…보고 왔군요. 말 안 해도 돼요. 걸음걸이에 {color:이가} 조금 묻었어요. …수첩에 적어 둘게요. 오늘, {color}, 잘 봄.', "…You've been to see it. No need to tell me. There's a trace of {color} in the way you walk. …I'll write it down. Today, {color}: seen."]],
      ['sea', 'think', 'moved',
        ['저는 바다를 늘 창으로 봐요. 그래서 바다가 네모난 줄 알아요. …바깥 벤치에 앉아서, 정말 그런지 보고 와 줄래요?', "I always see the sea through a window. So to me it is square. …Would you sit on a bench outside and see whether that's right?"],
        ['…네모면 네모라고 해 주세요. 괜찮아요. 익숙하니까.', "…If it is square, do say so. That's all right. I'm used to it."],
        ['네. 그럼 오늘도 바다는 네모예요. 네모도 꽤 좋아요.', 'Very well. Then the sea is square for today. I am rather fond of it square.'],
        ['…네모가 아니었군요. 얼굴 보니까 알겠어요. 어디까지가 바다인지 못 정하고 온 얼굴이에요. 부럽네요.', "…Not square, then. I can tell by your face. You couldn't make out where it ends. How lovely."]],
      ['game', 'shrug', 'laugh',
        ['저는 노는 게 서툴러요. 연습을 안 했거든요. …게임 한 판 하고 와서, 재미있을 때 얼굴이 어떻게 되는지 보여 줄래요?', "I'm not very good at playing. I never practised. …Would you play one of the games and then show me what one's face does?"],
        ['…고마워요. 잘 보고 배울게요. 필기도 할게요.', "…Thank you. I'll study it closely. I'll take notes."],
        ['괜찮아요. 저도 오늘은… 안 노는 연습을 할게요. 그건 잘해요.', "That's fine. Today I'll practise… not playing. I'm good at that."],
        ['아, 그 얼굴이군요. 가만히 있는데 웃고 있어요. …이렇게요? 이렇게. …어렵네요.', "Ah, so that's the face. It keeps quite still, and yet it's smiling. …Like this? Like this. …It's harder than it looks."]],
    ],
    salgu: [
      ['stroke', 'shrug', 'moved',
        ['고양이들이 제 손은 다 알아요. 그래서 오면 다 알고 피해요! 모르는 손이 필요해요. 아무 고양이나 한 마리만 쓰다듬어 줄래요? 저는 옆에서 상상할게요.', "The cats all know my hand. They see it coming, and off they go! What we need is a hand they don't know. Would you stroke one of them, any of them? I'll stand by and imagine it."],
        ['아싸! 저 눈 감고 있을게요. 보들보들… 벌써 좋아요.', "Yes! I'll close my eyes. Soft, soft… it's lovely already."],
        ['괜찮아요! 저 상상은 진짜 잘해요. 연습을 매일 하거든요.', "No problem! I'm brilliant at imagining. I practise every day."],
        ['쓰다듬었죠! 손에서 행복한 냄새 나요! 저 잠깐만 옆에 서 있을게요. …아, 좋다. 됐어요.', "You stroked one! Your hand smells of happiness! Let me just stand next to you for a second. …Ahh. That'll do."]],
      ['walkcat', 'glad', 'moved',
        ['고양이랑 나란히 걷는 거, 어떤 기분이에요? 저는 늘 뒤에서 걸어요. 아주 한참 뒤에서요. {cat:이}랑 산책하는 거 한번 구경시켜 줄래요?', "What's it like, walking side by side with a cat? I'm always behind. A long way behind. Would you and {cat} go for a walk, so I can see how it's done?"],
        ['우와, 진짜요? 저 안 보는 척하고 볼게요. 고양이들이 저한테 하는 것처럼요!', "Really? I'll pretend I'm not looking. The way the cats do with me!"],
        ['좋아요! 산책은 고양이가 가자고 할 때가 제일이래요. 저한테는 아직 아무도 안 그랬지만요!', "All right! The best time for a walk is when the cat says so, they tell me. None of them has said so to me yet!"],
        ['봤어요! 나란히! 발자국도 나란히! 저 지금 일기 쓰러 가야 돼요. 오늘 건 길어요.', "I saw you! Side by side! Even the footprints were side by side! I have to go and write my diary. It'll be a long one."]],
      ['look', 'think', 'glad',
        ['고양이가 제일 좋아하는 색을 조사하고 있어요. 오늘은 {color} 차례예요! 그런데 제가 그림을 보러 가면 고양이들이 딴 데로 가 버려요. 대신 {color:이가} 있는 그림을 보고 와 줄래요?', "I'm finding out which colour cats like best. Today it's the turn of {color}! Only, when I go off to look at a picture, the cats go off as well. Would you go and see one with some {color} in it for me?"],
        ['조사원이 둘이 됐다! 고양이들은 관심 없지만요!', "Now we're two researchers! The cats couldn't care less!"],
        ['좋아요! 조사는 천천히 할수록 오래 재밌거든요.', 'Fine by me! The slower the research, the longer the fun.'],
        ['보고 왔군요! 고양이한테 바로 전했어요. {color}, 어때? 했더니 하품을 이만큼 했어요. 이 정도면 아주 마음에 든 거예요!', "You've seen it! I passed it on at once. How about {color}, I asked, and got a yawn this big. That's about as good as it gets!"]],
      ['sea', 'laugh', 'laugh',
        ['고양이들은 바다를 보면 생선 생각만 해요. 바다를 그냥 바다로 봐 줄 사람이 한 명은 있어야 하잖아요. 바깥 벤치에 앉아서 잠깐 봐 줄래요?', "When cats look at the sea they think of fish, and nothing else. Somebody ought to look at it just because it's the sea. Would you sit on a bench outside and do that for a bit?"],
        ['생선 생각하면 안 돼요! …아, 제가 말해 버렸다.', "Mind you don't think of fish! …Oh. Now I've said it."],
        ['괜찮아요! 바다는 넓으니까요. 내일도 넓을걸요.', "That's all right! It's a big sea. I expect it'll be big tomorrow."],
        ['바다 보고 왔죠? 생선 생각 했어요, 안 했어요? …저는 했어요. 바다는 보지도 않았는데.', "You've been looking at the sea! Did you think of fish or didn't you? …I did. And I wasn't even there."]],
      ['game', 'think', 'laugh',
        ['제가 놀자고 하면 고양이들이 꼭 바쁘대요. 그런데 게임은 다들 재밌어하잖아요. 비결이 뭘까요? 한 판만 하고 와서 알려 줄래요?', "Whenever I ask the cats to play, they're terribly busy. But everybody has fun with those games. What's the secret? Would you play one and let me know?"],
        ['와, 비밀 요원 같아요! 아무한테도 말 안 할게요. 고양이들한테만 빼고요.', "Ooh, like a secret agent! I won't tell a soul. Except the cats."],
        ['좋아요! 비결은 천천히 알아도 돼요. 고양이들은 어차피 바쁘고요.', "All right! There's no hurry about the secret. The cats are busy anyway."],
        ['아, 알겠다! 그 얼굴! 비결은 그냥 재밌는 거네요! …그걸 어떻게 하지?', "Oh, I see! That face! The secret is, it's simply fun! …Now how do I do that?"]],
    ],
    bopul: [
      ['look', 'think', 'laugh',
        ['{color} 실을 어디 뒀는지 모르겠어요. 색이라도 떠올리면 찾을 것 같은데…. 저 대신 {color:이가} 있는 그림 앞에 잠깐 서 있다가 와 줄래요?', "I've mislaid the {color} wool. If I could only call the colour to mind, I'd find it… Would you stand before a picture with some {color} in it for a moment, for me?"],
        ['고마워요! 그동안 저는 {color} 실이 없는 데를 다 찾아 놓을게요.', "Thank you! Meanwhile I'll look in all the places where it isn't."],
        ['괜찮아요! 잃어버린 건 안 찾을 때 제일 잘 나와요.', "No matter! Things turn up best when nobody's looking."],
        ['보고 왔죠! 눈에 {color:이가} 반짝…. 어? 잠깐. 제 주머니! {color} 실, 여기 있었네! 와, 정말 보고만 와도 되는 거였어요.', "You've been! There's a bit of {color} in your… wait. My pocket! The {color} wool was in here all along! So looking at it really was all it took."]],
      ['sea', 'show', 'glad',
        ['파도 모양으로 바느질을 하고 싶은데, 자꾸 산이 돼요. 바깥 벤치에 앉아서 바다 좀 보고 와 줄래요? 파도가 어떻게 생겼는지 알고 싶어요.', "I'm trying to sew waves, and they keep coming out as mountains. Would you sit on a bench outside and have a look at the sea? I'd like to know how waves go."],
        ['좋아요! 저는 바늘에 실 꿰고 있을게요. …꿰려고 하고 있을게요.', "Splendid! I'll thread the needle meanwhile. …I'll be trying to."],
        ['그럼 오늘은 산으로 할게요! 산도 파도 같은 날이 있어요.', 'Then mountains it is for today! Some days they look just like waves.'],
        ['알겠다! 방금 걸어오는 모습이 딱 파도였어요. 왔다가, 살짝 쉬고, 또 오고. 이대로 꿰맬게요!', "I've got it! The way you came walking up just now, that's a wave. Here it comes, a little rest, and here it comes again. I'll sew it just like that!"]],
      ['game', 'shrug', 'glad',
        ['주사위를 만들었는데, 굴러가서 안 멈춰요. 공을 만들었나 봐요. 노는 게 어떤 거였는지 감을 잃었어요. 게임 한 판 하고 와서 얼굴 좀 보여 줄래요?', "I made some dice, and they roll and roll and never stop. I think I've made balls. I've lost my feeling for games. Would you play one and come and show me your face?"],
        ['야호! 저는 주사위에 모서리를 달아 놓을게요.', "Hooray! I'll put some corners on them meanwhile."],
        ['괜찮아요! 어차피 주사위가 아직 굴러가는 중이에요.', "That's fine! The dice are still rolling anyway."],
        ['그 얼굴! 그거예요, 그거! 아, 이제 알겠다. 놀이에 필요한 건 모서리가 아니었네요.', "That face! That's the one! Now I see. It wasn't corners they needed."]],
    ],
  };
  // Handing it over: a few picture fruits, something for a cat, or materials for the workshop.
  const GIFTS = {
    saesun: { fruits: ['자, 이거요! 제일 잘 익은 애들이 서로 가겠다고 손을 들어서, 다 데려왔어요.', 'Here, for you! The ripest ones all put their hands up, so I brought the lot.'], treat: ['그리고 이거요! 주머니에 있길래 씨앗인 줄 알고 심을 뻔했어요. 고양이 만나면 주세요.', "And this! It was in my pocket. I took it for a seed and nearly planted it. For the next cat you meet."], mats: ['화단에서 나왔어요. 심어도 안 자라길래 보풀한테 물어봤더니, 만들기 재료래요!', "These came up in my flower bed. They wouldn't grow, so I asked Bopul, and it turns out one makes things with them!"] },
    yeobaek: { fruits: ['이건… 고맙다는 말인데, 열매 모양이에요.', 'This is… a thank-you. It just happens to be shaped like fruit.'], treat: ['고양이가 좋아하는 거예요. …저는 고맙다는 말을 이렇게 해요.', "Cats like these. …It's how I say thank you."], mats: ['전시장 바닥에 있었어요. …보풀이 다녀갔나 봐요. 잘 써 줄 사람한테 가는 게 좋겠어요.', "These were on the floor of the hall. …Bopul must have been in. They had better go to somebody who will use them well."] },
    salgu: { fruits: ['이거 받아요! 고양이들 주려고 땄는데 냄새만 맡고 가더라고요. 임자가 따로 있었네!', "Take these! I picked them for the cats, and they had one sniff and left. Turns out they were yours all along!"], treat: ['제 비상용 간식이에요! 이거 들고 있으면 고양이들이 막 와요. 간식한테요!', "It's my emergency snack! Hold it up and the cats come running. To the snack!"], mats: ['고양이들이 저한테 놓고 간 거예요! …버리고 간 건가? 아무튼, 만들기 재료래요!', 'The cats left these for me! …Or did they throw them away? Anyway, one can make things with them!'] },
    bopul: { fruits: ['바구니를 새로 짰는데 담을 게 없어서 담아 봤어요. 딱 맞아요! 가져가요. 바구니는 두고요!', 'I wove a new basket and had nothing to put in it but these. It holds them perfectly! Take them. Leave the basket!'], treat: ['주머니에서 나왔어요! 단추인 줄 알고 꿰매려다가, 냄새 맡고 알았어요. 고양이 간식이래요.', "It was in my pocket! I took it for a button and nearly sewed it on. Then I smelled it. It's for cats."], mats: ['재료는 재료 좋아하는 사람한테 가야죠! 제가 흘리기 전에 얼른 받아요.', 'These belong with somebody who likes making things! Quick, take them before I drop them.'] },
  };
  // Over their head, when I come near.
  const NOTICE = { saesun: ['어, 왔다! 저 다 봤어요!', 'There you are! I saw it all!'], yeobaek: ['…아. 잠깐만요.', '…Ah. One moment.'], salgu: ['저기요! 여기요! 저 봤어요!', 'Hey! Over here! I saw you!'], bopul: ['앗, 왔다! 잠깐, 손 좀 비우고요!', "Oh, it's you! Wait, let me put this down!"] };
  const HINT = { saesun: ['{cat:이} 얘기, 저 알아요!', 'I know something about {cat}!'], yeobaek: ['…{cat:이} 말인데요.', '…About {cat}.'], salgu: ['저 그때 {cat:이}랑 있었어요!', 'I was there with {cat}, you know!'], bopul: ['{cat:이} 얘기요? 그거 저도 봤어요!', 'About {cat}? I saw that, too!'] };
  const COLOURS = { yellow: ['노랑', 'yellow'], blue: ['파랑', 'blue'], pink: ['분홍', 'pink'], green: ['초록', 'green'], orange: ['주황', 'orange'], sky: ['하늘색', 'sky blue'], red: ['빨강', 'red'], purple: ['보라', 'purple'] };
  // Before the same words once more, when I come back without having done it: no hurry, no reproach.
  const AGAIN = {
    saesun: ['제가 부탁한 거요? 그럼요, 또 말해 줄게요!', "What I asked you? Of course, here it is again!"], yeobaek: ['…제 부탁, 한 번 더 말할게요.', '…What I asked you. Let me say it once more.'],
    salgu: ['제 부탁이요? 몇 번이든 또 말해 줄 수 있어요!', 'What I asked you? I can say it as often as you like!'], bopul: ['제가 뭘 부탁했더라…. 아, 맞다!', 'What was it I asked you… Ah, yes!'],
  };
  const YES = ['좋아요', 'Gladly'], NO = ['다음에요', 'Another time'], THANKS = ['고마워요!', 'Thank you!'], WILL = ['할게요', 'I will'], LEAVE = ['이번엔 다음에요', 'Not this time'];

  const ko = () => window.CURRENT_LANG === 'ko', word = pair => (pair ? pair[ko() ? 0 : 1] : ''), fill = (t, v) => H.folkLines.fill(t, v), titled = t => { const s = String(t || '').trim(); return !s ? null : ko() ? `‘${s}’` : `“${s}”`; };
  const MORE = H.folkTaleWords || {}, told = (all, when) => Object.entries(all || {}).flatMap(([folk, rows]) => rows.map(([key, likes, work, how, cat, rest, whole]) => Object.freeze({ key, folk, likes, work, cat, rest, whole, do: how, when })));        // when: 'shop' 'more' 'picnic', what has to be switched on for it
  const TALES = Object.freeze([...told({ yeobaek: YEOBAEK, saesun: SAESUN, salgu: SALGU }, null), ...told({ bopul: BOPUL }, 'shop'), ...told(MORE.TALES, 'more'), ...told(MORE.PICNIC, 'picnic')]), byKey = new Map(TALES.map(t => [t.key, t]));
  const FAVOURS = Object.freeze(Object.entries({ ...ASKED, ...MORE.ASKED }).flatMap(([folk, rows]) => rows.map(([key, how, glad, ask, yes, no, done]) => Object.freeze({ key, folk, ask, yes, no, done, do: how, glad }))));
  const of = key => byKey.get(key) || null;

  function begin({ ways, seen, works, seed, settings } = {}) {
    const roll = H.util.rng(Math.floor((seed == null ? Math.random() : Number(seed) || 0) * 4294967295) || 1), has = new Set(ways ? [ways.nature, ways.place, ways.sky] : []), pictures = works || [];
    const W = H.workshopPlan, K = H.picnicPlan, on = { shop: !!W && W.on(settings), more: !!K && K.more(settings), picnic: !!K && K.on(settings) }, old = (seen || []).filter(k => byKey.has(k)), can = TALES.filter(t => (!t.work || pictures.length) && (!t.when || on[t.when]));
    let list = can.filter(t => !old.includes(t.key)); if (!list.length) { const late = old.slice(-Math.floor(can.length / 2)); list = can.filter(t => !late.includes(t.key)); }       // all of them told: one of long ago
    const share = t => (t.likes && has.has(t.likes) ? 3 : 1); let at = roll() * list.reduce((n, t) => n + share(t), 0), tale = list[list.length - 1]; for (const t of list) { at -= share(t); if (at < 0) { tale = t; break; } }
    const w = tale.work ? pictures[Math.floor(roll() * pictures.length)] : null; return { key: tale.key, folk: tale.folk, work: w == null ? null : typeof w === 'object' ? w.id : w };
  }
  function say(key, part, { cat, title } = {}) { const t = of(key); return t && ['cat', 'rest', 'whole'].includes(part) ? fill(word(t[part]), { cat: cat || null, work: titled(title) }) : null; }
  const text = (pair, { color, cat } = {}) => fill(word(pair), { color: word(COLOURS[color]) || null, cat: cat || null });
  H.folkTales = Object.freeze({ TALES, FAVOURS, COLOURS: Object.freeze(COLOURS), GIFTS: { ...GIFTS, ...MORE.GIFTS }, NOTICE: { ...NOTICE, ...MORE.NOTICE }, HINT: { ...HINT, ...MORE.HINT }, AGAIN: { ...AGAIN, ...MORE.AGAIN }, YES, NO, THANKS, WILL, LEAVE, of, begin, say, text, word, favour: (folk, key) => FAVOURS.find(f => f.folk === folk && f.key === key) || null });
})(window.Hall = window.Hall || {});
