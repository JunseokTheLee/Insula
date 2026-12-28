// What Mulgyeol, who used to dive for a living, and Dori, who is made of stone,
// say; and what the first four say of a picnic (2026-12-28). Only the words: how a
// line is written, what may never be said and who chooses is in js/hall-folk-lines.js,
// which has to come after this file. The agreement: js/hall-picnic-plan.js.
//
// MULGYEOL   a retired haenyeo. Calm, dry, fond of the sea as of an old workmate. ALWAYS RIGHT about the sky: the lines with 'next:rain' and so on are
//            said only when js/hall-sky-plan.js has that next (js/hall-folk-talk.js asks it), so they may promise it, but never a time.
//            Nothing about haenyeo that is not so: they dive without air tanks, on one breath of a minute or two, to about ten metres; 숨비소리 is the
//            long whistling breath on coming up; 물질 the diving itself; 테왁 the float one holds on to and rests on, with a net (망사리) below for what one
//            has gathered; 불턱 the fireplace on the shore where they warm themselves, change and talk; 상군 the most experienced. UNESCO has had their
//            culture on its list since 2016. No customs, songs or tides beyond that, and nothing of accidents.
// DORI       a walking stone grandfather who denies walking. ONE SENTENCE A DAY, no question, in the solemn manner of a stone; asked again it says
//            "…" (js/hall-folk-talk.js). Funny and kind. Never that it watches, follows or waits for anybody.
"use strict";
(function (H) {
  // [answer key, what I say, what they say to that, how they look saying it], as in js/hall-folk-lines.js
  const A = (key, text, back, how) => Object.freeze({ key, text, back, do: how || 'nod' });

  const MULGYEOL = [
    ['hello', { first: true }, '혼저 옵서예. 어서 오라는 제주 말이에요. 저는 물결, 바다에서 일하다가 이제는 바다를 구경해요.', "Honjeo opseoye. That is how one says “do come in” on Jeju. I'm Mulgyeol. I used to work in the sea. Now I sit and look at it.", { do: 'greet', ask: [
      A('work', ['바다에서 무슨 일요?', 'What work was that?'], ['물질이요. 산소통 없이, 숨 하나 들고 들어가서 소라를 안고 나오는 일이에요.', 'Diving. No air tank. One goes in with a single breath and comes out with an armful of conches.'], 'show'),
      A('miss', ['지금도 들어가고 싶어요?', "Don't you want to go in?"], ['발은 매일 들어가요. 나머지는 구경하고요. 발이 제일 용감해요.', 'My feet go in every day. The rest of me looks on. The feet were always the brave ones.'], 'laugh')] }],

    ['gaze1', { doing: 'gaze' }, '바다는 하루도 같은 얼굴인 적이 없어요. 그런데 매번 “어, 왔어?” 하는 건 똑같아요.', "The sea never has the same face two days running. But it always says, “Oh, it's you,” in the same way.", { do: 'moved' }],
    ['gaze2', { doing: 'gaze' }, '저기 반짝이는 데 보여요? 거기는 얕아요. 진한 데는 깊고요. 바다는 다 적어 두거든요, 색깔로.', "See where it glitters? That's shallow. Where it's dark it is deep. The sea writes everything down, in colours.", { do: 'show' }],
    ['gaze3', { doing: 'gaze' }, '바다를 보고 있으면 뭐가 들려요?', 'What do you hear when you look at the sea?', { ask: [
      A('waves', ['파도 소리요', 'The waves'], ['맞아요. 그 사이사이에 조용한 데가 있죠? 저는 거기가 제일 좋아요.', "Yes. And there's a quiet place between one and the next, isn't there? That's the part I like best."], 'nod'),
      A('nothing', ['아무것도요', 'Nothing at all'], ['그것도 잘 들은 거예요. 물속이 꼭 그래요.', "Then you've listened well. That is just how it is under water."], 'moved')] }],
    ['gaze4', { doing: 'gaze' }, '일할 때는 바다 밑만 봤어요. 위가 이렇게 넓은 줄은 그만두고 알았네요.', "When I worked, I only ever looked at the bottom. That there was so much on top I found out when I retired.", { do: 'laugh' }],
    ['breath1', { doing: 'breath' }, '호오이…. 숨비소리예요. 물에서 올라와서 참았던 숨을 내쉬는 소리요. 새소리 같죠?', "Hoo-ee… That's sumbisori, the breath one lets go on coming up from a dive. Doesn't it sound like a bird?", { do: 'show' }],
    ['breath2', { doing: 'breath' }, '호오이…. 이 소리가 들리면 다들 알아요. 아, 저기 한 사람 잘 올라왔구나.', "Hoo-ee… When one hears that, one knows: ah, somebody over there is up again, safe and sound.", { do: 'moved' }],
    ['breath3', { doing: 'breath' }, '숨은 참는 것보다 내쉬는 게 더 시원해요. 한번 해 볼래요?', "Holding one's breath is one thing. Letting it go is the lovely part. Would you like to try?", { do: 'show', ask: [
      A('try', ['호오이!', 'Hoo-ee!'], ['어이구, 바다가 돌아봤어요. 처음인데 소질이 있네요.', "Goodness, the sea turned round. You've a talent for it."], 'glad'),
      A('listen', ['듣고 싶어요', "I'd rather listen"], ['그럼 한 번 더. 호오이…. 이건 덤이에요.', "Then once more. Hoo-ee… That one's on the house."], 'nod')] }],
    ['mend1', { doing: 'mend' }, '망사리 구멍을 기워요. 이제 담을 것도 없는데 손이 심심해서요. 바람은 아주 잘 담겨요.', "I'm mending my net. There's nothing to put in it any more, but my hands like to be busy. It holds the wind very well.", { do: 'laugh' }],
    ['mend2', { doing: 'mend' }, '그물코는 하나하나 보면 구멍인데, 다 모이면 가방이에요. 재미있죠.', "Look at a net bit by bit and it's nothing but holes. Put them together and it's a bag. Funny, that.", { do: 'think' }],
    ['mend3', { doing: 'mend' }, '보풀이 이 매듭을 가르쳐 달래요. 세 번 보여 줬더니 세 번 다 자기 소매를 묶었어요.', "Bopul wants to learn this knot. I've shown it three times, and three times it was Bopul's own sleeve that got tied.", { do: 'laugh' }],
    ['tewak1', { doing: 'tewak' }, '이건 테왁이에요. 물 위에서 가슴에 안고 쉬는 거요. 저보다 바다에서 더 오래 쉬었어요.', "This is my tewak. One rests on it, out on the water. It has had more rest at sea than I ever did.", { do: 'show' }],
    ['tewak2', { doing: 'tewak' }, '테왁은 어디서든 떠요. 웅덩이에서도 떠요. 비 온 날 해 봤어요.', "A tewak will float anywhere. In a puddle, too. I tried it once when it had rained.", { do: 'laugh' }],
    ['tewak3', { doing: 'tewak' }, '이걸 안고 있으면 땅에서도 조금 흔들리는 것 같아요. 몸이 기억하나 봐요.', "When I hold it I seem to sway a little, even on dry land. The body remembers.", { do: 'moved' }],

    ['weather1', { doing: 'weather' }, '젖은 손가락 하나면 돼요. 바람이 어느 쪽 손등을 간지럽히는지 보는 거예요. …음, 알았어요.', "One wet finger is all it takes. One feels which side the wind tickles. …Ah. I see.", { do: 'show' }],
    ['weather2', { doing: 'weather' }, '하늘은 비밀을 못 지켜요. 바람한테 말하고, 바람은 저한테 말하거든요.', "The sky can't keep a secret. It tells the wind, and the wind tells me.", { do: 'laugh' }],
    ['nextrain1', { fact: 'next:rain' }, '바람이 살짝 젖었네요. 다음은 비예요. 해가 나와 있는데 오는 비라, 맞아도 웃음이 나요.', "The wind has gone a little damp. Rain is next. The sort that falls while the sun is out, so one can't help laughing.", { do: 'show' }],
    ['nextrain2', { fact: 'next:rain' }, '지금은 맑아도 다음은 비예요. 갈매기들이 벌써 자리를 바꿨어요.', "It's fine just now, but rain is next. The gulls have changed places already."],
    ['nextbow1', { fact: 'next:bow' }, '이 비가 지나가면 무지개가 떠요. 틀리면 제 테왁을 드릴게요. 아직 한 번도 안 드렸어요.', "When this rain has gone by there will be a rainbow. If I'm wrong, you may have my tewak. I still have it.", { do: 'show' }],
    ['nextbow2', { fact: 'next:bow' }, '비가 그치면 하늘을 봐요. 볼 게 하나 있을 거예요. 색이 많은 걸로요.', "When it stops, look up. There'll be something to see. Something with a good many colours.", { do: 'nod' }],
    ['nextpetal1', { fact: 'next:petals' }, '다음 바람은 꽃잎을 데리고 와요. 바다 냄새에 단 게 조금 섞였거든요.', "The next wind brings petals with it. There's something sweet in the smell of the sea.", { do: 'glad' }],
    ['nextpetal2', { fact: 'next:petals' }, '조금 있으면 꽃잎이 날려요. 새순한테는 말 안 했어요. 놀라는 얼굴이 좋아서요.', "Soon there will be petals in the air. I haven't told Saesun. I like that look of surprise.", { do: 'laugh' }],
    ['nextdusk1', { fact: 'next:dusk' }, '해가 슬슬 내려올 준비를 하네요. 다음은 노을이에요. 앉을 자리부터 봐 둬요.', "The sun is getting ready to come down. Sunset is next. I'd pick a seat if I were you.", { do: 'show' }],
    ['nextdusk2', { fact: 'next:dusk' }, '물빛이 조금 무거워졌어요. 곧 온 바다가 귤색이 돼요.', "The water has grown a little heavier. Before long the whole sea will be the colour of tangerines.", { do: 'moved' }],
    ['nextstar1', { fact: 'next:stars' }, '저 노을이 다 식으면 별이 나와요. 오늘도 하나도 안 빠지고요.', "When that glow has cooled the stars come out. All of them, today as well.", { do: 'moved' }],
    ['nextstar2', { fact: 'next:stars' }, '다음은 별이에요. 별똥이 저기서 하품하는 걸 보니 틀림없어요.', "Stars are next. Byeolttong is getting up with a yawn, and that settles it.", { do: 'laugh' }],
    ['nextdawn1', { fact: 'next:dawn' }, '별 다음은 새벽이에요. 하늘 끝이 제일 먼저 옅어지는데, 바다가 저보다 늘 조금 먼저 알아요.', "After the stars comes dawn. It begins with a paler edge out there, and the sea always knows a little before I do.", { do: 'nod' }],
    ['nextclear1', { fact: 'next:clear' }, '다음은 맑은 하늘이에요. 이건 쉬워요. 바다가 콧노래를 부르고 있거든요.', "Clear skies are next. That was an easy one. The sea is humming.", { do: 'glad' }],
    ['nextclear2', { fact: 'next:clear' }, '이다음은 활짝 개어요. 빨래를 널어도 좋아요. 빨래가 있다면요.', "After this it clears up nicely. A good time to hang out the washing. If one has any.", { do: 'laugh' }],

    ['rain1', { sky: 'rain' }, '비 오는 날 물에 들어가면 좋은 게 하나 있어요. 더 젖을 걱정이 없어요.', "There's one good thing about diving in the rain. One can't get any wetter.", { do: 'laugh' }],
    ['rain2', { sky: 'rain' }, '물속에서 올려다보면, 비는 동그라미로 내려요.', "Seen from under the water, rain comes down as rings.", { do: 'moved' }],
    ['bow1', { sky: 'bow' }, '무지개 한쪽 발은 늘 바다에 있어요. 쟤도 발부터 담그나 봐요.', "A rainbow always has one foot in the sea. It likes to dip its toes in first, I suppose.", { do: 'laugh' }],
    ['petal1', { sky: 'petals' }, '꽃잎이 물에 앉으면 아주 작은 테왁 같아요. 누가 안고 쉬나 들여다보게 돼요.', "A petal on the water looks like a very small tewak. I always look whether there's anybody resting on it.", { do: 'think' }],
    ['dusk1', { sky: 'dusk' }, '이 시간이면 다들 뭍으로 올라왔어요. 등에 노을을 하나씩 지고요.', "This was the hour when we all came ashore. With a bit of sunset on every back.", { do: 'moved' }],
    ['night1', { sky: 'stars' }, '밤바다는 별을 다 비추지는 않아요. 몇 개는 자기가 가져요. 저는 못 본 척해요.', "The sea doesn't show all the stars at night. It keeps a few. I pretend not to notice.", { do: 'laugh' }],
    ['dawn1', { sky: 'dawn' }, '새벽 바다는 아직 잠이 덜 깼어요. 그래서 파도도 조그맣게 말해요.', "At dawn the sea isn't quite awake. That's why the waves speak so low."],
    ['clear1', { sky: 'clear' }, '이런 날 물속은 창문 많은 집 같아요. 빛이 바닥까지 내려와서 어른거려요.', "On a day like this it's like a house with many windows down there. The light comes right to the floor and dances.", { do: 'moved' }],
    ['stars1', { doing: 'stars' }, '별이 저렇게 많은데 소라는 하나도 없네요. 직업병이에요.', "So many stars, and not a single conch. Forgive me. One never quite stops working.", { do: 'laugh' }],
    ['sunset1', { doing: 'sunset' }, '해는 숨도 안 참고 들어가네요. 저도 저렇게 편하게 들어가 보고 싶었어요.', "In it goes, and doesn't even hold its breath. I always envied the sun that.", { do: 'moved' }],
    ['blossom1', { doing: 'blossom' }, '꽃잎은 바람에 숨을 맡기네요. 잘하는 거예요.', "The petals leave the breathing to the wind. Quite right, too.", { do: 'nod' }],
    ['sit1', { doing: 'sit' }, '저는 바다 쪽으로 앉아야 마음이 놓여요. 등을 돌리면 바다가 삐져요.', "I like to sit facing the sea. Turn your back on it and it sulks.", { do: 'laugh' }],
    ['stretch1', { doing: 'stretch' }, '어이구구. 물속에서는 이 어깨가 깃털이었는데, 뭍에서는 돌이네요.', "Oh dear, oh dear. In the water these shoulders were feathers. On land they're rocks.", { do: 'laugh' }],
    ['picnic1', { doing: 'picnic' }, '바닷가에는 불턱이 있었어요. 불 피우고 둘러앉는 자리요. 돗자리를 보니 그 생각이 나네요. 둘러앉으면 다 맛있어요.', "We had a bulteok on the shore, a place with a fire where everybody sat round. Your mat reminds me of it. Everything tastes good when one sits in a circle.", { do: 'moved' }],

    ['sea1', {}, '숨 하나로 얼마나 들어가 있었냐고요? 노래 한 곡 못 부를 만큼요. 저는 노래가 길거든요.', "How long does one breath last? Not quite as long as a song. My songs are long, though.", { do: 'laugh' }],
    ['sea2', {}, '바다에서는 욕심내면 안 돼요. 숨이 조금 남았을 때 올라오는 거예요. 저는 밥도 그렇게 먹어요. …거짓말이에요.', "One mustn't be greedy at sea. One comes up while there's still a little breath left. I eat the same way. …That's not true.", { do: 'laugh' }],
    ['sea3', {}, '제일 깊이 들어가는 사람을 상군이라고 해요. 깊이 들어가는 사람일수록 뭍에서는 말을 살살 하더라고요.', "Those who dive deepest are called sanggun. The deeper they went, I noticed, the more gently they spoke on land.", { do: 'nod' }],
    ['sea4', {}, '불턱에서는 별 얘기를 다 했어요. 바다 얘기, 저녁 반찬 얘기. 불은 다 들었는데 한 번도 소문을 안 냈어요.', "At the bulteok, round the fire, we talked about everything. The sea, and what was for dinner. The fire heard it all and never told a soul.", { do: 'laugh' }],
    ['sea5', {}, '해녀 문화가 유네스코 목록에 올랐대요. 그날도 바다는 평소처럼 철썩했어요. 저는 두 번 철썩한 것 같았지만요.', "The culture of the haenyeo is on UNESCO's list. That day the sea went splash, just as always. Though I thought I heard two.", { do: 'glad' }],
    ['sea6', {}, '성게는 까칠해 보여도 속이 노을색이에요. 저는 사람도 그런 사람을 좋아해요.', "A sea urchin looks prickly, but inside it's the colour of sunset. I like people of that kind, too.", { do: 'nod' }],
    ['sea7', {}, '바다에 들어가 본 적 있어요?', 'Have you ever been in the sea?', { ask: [
      A('yes', ['있어요', 'I have'], ['그럼 바다가 얼굴을 알겠네요. 한 번 본 사람은 안 잊어요. 짠 기억이라 오래가요.', "Then it knows you. The sea never forgets anybody. Salted memories keep."], 'glad'),
      A('look', ['보는 게 좋아요', "I'd rather look"], ['저도 요즘은 그래요. 보는 것도 물질이에요. 눈으로 하는 물질.', 'So would I, these days. Looking is diving, too. One does it with the eyes.'], 'nod')] }],

    ['cat1', { fact: 'cat' }, '{cat:이}는 물을 좋아해요?', 'Does {cat} like water?', { ask: [
      A('no', ['싫어해요', 'Not at all'], ['현명해요. 그러면서 생선은 좋아하죠? 바다랑은 편지로만 사귀는 사이네요.', "Wise. But fond of fish, I dare say? So they know each other by post, those two."], 'laugh'),
      A('drink', ['마시는 것만요', 'Only to drink'], ['그것도 작은 물질이에요. 혀로 하는 물질.', "That's a small sort of diving, too. One does it with the tongue."], 'laugh')] }],
    ['cat2', { fact: 'trick' }, '{cat:이}가 {trick:을를} 한다면서요? 저는 한 가지밖에 못 해요. 숨 참기요. 딸꾹질이 나면 그것도 못 하고요.', "I hear {cat} can do {trick}? I know only one trick, holding my breath. And not even that when I have the hiccups.", { do: 'laugh' }],
    ['cat3', { fact: 'walked' }, '{cat:이}랑 바다 쪽으로도 걸어 봤어요? 고양이들은 파도를 보면 꼭 한 발만 내밀어요. 인사는 하는 거죠.', "Have you and {cat} walked down toward the sea? Cats always hold out one paw to the waves. It's only polite."],
    ['nocat1', { fact: 'nocat' }, '물질하고 나오면 바위에 고양이들이 앉아 있었어요. 마중은 아니에요. 소라를 보러 온 거예요.', "When we came out of the water there were cats sitting on the rocks. Not to welcome us. To see the conches.", { do: 'laugh' }],
    ['plant1', { fact: 'plant' }, '바닷바람에 {plant:이가} 자라는 걸 보면 신통해요. 짠 바람도 마다하지 않잖아요.', "A {plant}, growing in the wind from the sea. I take my hat off to it. It doesn't mind a bit of salt.", { do: 'moved' }],
    ['made1', { fact: 'made' }, '손으로 뭘 만들었다면서요? 저도 테왁 끈은 꼭 제가 맸어요. 제가 맨 매듭은 물속에서도 믿음직하거든요.', "So you've made something by hand? I always tied the cords of my tewak myself. One can trust one's own knots, even under water.", { do: 'nod' }],
    ['guest1', { fact: 'guest' }, '바다가 처음이면 가만히 서 있어 봐요. 바다가 먼저 말을 걸어요. 좀 수다스러워요.', "If you're new here, just stand still for a while. The sea will speak first. It's a bit of a chatterbox."],
    ['again1', { fact: 'again' }, '왔네요. 파도도 한 번 왔다가 가면 꼭 다시 오지요. 저는 그래서 파도가 좋아요.', "There you are. Waves go, and they always come again. That is why I like waves.", { do: 'glad' }],

    ['friend1', { warm: 'known' }, '마음이 출렁거리는 날이 있어요?', 'Do you have days when everything inside you goes up and down?', { do: 'think', ask: [
      A('yes', ['있어요', 'I do'], ['그런 날은 가만히 떠 있어도 돼요. 헤엄은 잔잔해지면 치고요.', "On days like that it's quite enough to float. One can swim when it's calm again."], 'nod'),
      A('no', ['저는 잔잔해요', "I'm rather calm"], ['좋네요. 잔잔한 바다에는 하늘이 다 비쳐요.', "How nice. A calm sea has the whole sky in it."], 'moved')] }],
    ['friend2', { told: ['friend1', 'yes'] }, '출렁거리는 날 얘기했잖아요. 오늘 바다한테 물어봤더니, 자기도 그렇대요. 그것도 매일요.', "You told me about the days that go up and down. I asked the sea today. It says it has them, too. Every day, in fact.", { do: 'laugh' }],
    ['friend3', { told: ['friend1', 'no'] }, '잔잔하다고 했죠? 그 말 듣고 바다를 보니까, 바다가 조금 따라 하고 있더라고요.', "You said you were rather calm. When I looked at the sea after that, it was trying to do the same.", { do: 'glad' }],
    ['friend4', { warm: 'friend' }, '여기 옆자리는 비워 뒀어요. 바다가 제일 잘 보이는 자리라, 아무한테나 안 알려 줘요.', "I've kept the place beside me free. It has the best view of the sea, and I don't tell just anybody.", { do: 'show' }],
    ['close1', { warm: 'close' }, '물 위로 올라왔을 때 뭍에 아는 얼굴이 보이면 그렇게 좋았어요. 요즘은 가만히 앉아서도 그 기분이 나네요.', "When one came up and saw a face one knew on the shore, there was nothing like it. These days I get that feeling just sitting here.", { do: 'moved' }],
  ];

  // One sentence each. A stone does not say more.
  const DORI = [
    ['hello', { first: true }, '저는 돌이고, 돌이라서 여기 가만히 있습니다.', 'I am Dori, I am made of stone, and I am standing perfectly still.'],
    ['still1', {}, '저는 움직이지 않았습니다, 정원이 조금 걸어왔을 뿐입니다.', 'I did not move; the garden has come a little closer, that is all.'],
    ['still2', {}, '방금 저쪽에 있던 돌은 저와 닮은 다른 돌입니다.', 'The stone that was over there a moment ago was another stone, which looks like me.'],
    ['still3', {}, '걸어 다니는 돌하르방 이야기는 저도 들었는데, 참 재미있는 소문입니다.', 'I, too, have heard of a stone grandfather who walks about, and I find it a most amusing rumour.'],
    ['still4', {}, '발자국이요, 그건 바람이 찍은 겁니다.', 'Footprints, you say; those were made by the wind.'],
    ['still5', {}, '숨이 조금 찬 것처럼 보인다면, 햇빛 때문입니다.', 'If I seem a little out of breath, it is the light.'],
    ['still6', {}, '산책은 좋아하지 않습니다, 아주 조금만 좋아합니다.', 'I do not care for walks; or only very slightly.'],
    ['still7', {}, '저는 하루에 한 걸음도 걷지 않으며, 어제는 특히 그랬습니다.', 'I do not take a single step all day, and yesterday I took especially few.'],
    ['still8', {}, '돌은 서두르지 않습니다, 그래서 아무도 못 봅니다.', 'Stones never hurry, and that is why nobody notices.'],
    ['nose1', {}, '코가 커서 봄 냄새를 남들보다 먼저 맡습니다.', 'My nose is large, and so I smell the spring before anybody else.'],
    ['nose2', {}, '제 코에 앉았던 나비가 간지러웠지만, 돌이라서 참았습니다.', 'The butterfly on my nose tickled, but I am stone, and I bore it.'],
    ['hat1', {}, '이 모자는 벗을 수 없으니, 인사는 마음으로 했습니다.', 'This hat does not come off, so I have raised it to you in my heart.'],
    ['hat2', {}, '모자 위에 새가 앉으면 저는 잠깐 나무인 척합니다.', 'When a bird sits on my hat, I pretend to be a tree for a while.'],
    ['think1', {}, '생각을 하나 하고 있는데, 다 하면 알려 드리겠습니다.', 'I am having a thought, and I shall let you know when it is finished.'],
    ['think2', {}, '어제 하던 생각을 오늘 마쳤는데, 좋은 생각이었습니다.', 'Today I finished the thought I began yesterday, and it was a good one.'],
    ['think3', {}, '삼백 년 가까이 서 있어 보니, 앉는 것도 나쁘지 않겠다는 생각이 듭니다.', 'Having stood for nearly three hundred years, I begin to think there may be something in sitting.'],
    ['soft1', {}, '겉은 단단하지만, 속도 단단하고, 마음만 말랑합니다.', 'I am hard on the outside, and hard on the inside, and only my heart is soft.'],
    ['soft2', {}, '햇볕을 오래 쬐어서 지금은 아주 따뜻한 돌입니다.', 'I have been standing in the sun, and am now a very warm stone.'],
    ['joke1', {}, '농담을 하나 알고 있지만, 듣고 나면 돌처럼 굳는다고들 합니다.', 'I know one joke, but people say it leaves them petrified.'],
    ['joke2', {}, '가위바위보를 하면 저는 늘 바위를 냅니다.', 'When I play rock, paper, scissors, I always choose rock.'],
    ['joke3', {}, '숨바꼭질은 제가 제일 잘합니다, 큰 돌 옆에만 서면 됩니다.', 'I am the best at hide-and-seek; all I need is a rock to stand beside.'],
    ['kind1', {}, '오늘 하루도 잘 서 계셨습니다.', 'You have stood very well today.'],
    ['kind2', {}, '천천히 가도 됩니다, 돌이 하는 말이니 믿으셔도 좋습니다.', 'There is no harm in going slowly, and you may take a stone\'s word for it.'],
    ['kind3', {}, '가만히 있는 것도 무언가를 하는 겁니다, 제가 잘 압니다.', 'Doing nothing is also doing something; I ought to know.'],

    ['clear1', { sky: 'clear' }, '하늘이 맑아서, 가만히 있기에 아주 좋은 날입니다.', 'The sky is clear, and it is an excellent day for keeping still.'],
    ['rain1', { sky: 'rain' }, '이 잎사귀는 제가 쓴 게 아니라, 잎사귀가 저를 고른 겁니다.', 'I did not put this leaf on; the leaf chose me.'],
    ['rain2', { sky: 'rain' }, '비를 맞으면 색이 조금 진해지는데, 저는 그쪽이 더 멋있다고 생각합니다.', 'I turn a little darker in the rain, and I believe it suits me.'],
    ['bow1', { sky: 'bow' }, '무지개를 보려고 고개를 든 것이 아니라, 원래 이 각도였습니다.', 'I did not raise my head to see the rainbow; it was always at this angle.'],
    ['petal1', { sky: 'petals' }, '모자에 꽃잎이 앉았지만, 무거우니 내려 달라는 말은 하지 않겠습니다.', 'A petal has settled on my hat, and I shall not complain of the weight.'],
    ['dusk1', { sky: 'dusk' }, '노을이 지면 저도 잠깐 분홍색 돌입니다.', 'At sunset I, too, am a pink stone for a little while.'],
    ['night1', { sky: 'stars' }, '밤에는 정말로 움직이지 않습니다, 저도 잡니다.', 'At night I truly do not move; I am asleep as well.'],
    ['night2', { sky: 'stars' }, '별을 세다가 하나를 두 번 센 것 같아 처음부터 다시 세고 있습니다.', 'I believe I counted one of the stars twice, and am beginning again.'],
    ['dawn1', { sky: 'dawn' }, '새벽이슬로 세수를 했는데, 손을 쓰지는 않았습니다.', 'I have washed my face in the dew, without the use of my hands.'],

    ['garden1', { room: 'garden' }, '저 꽃이 피는 것을 처음부터 다 보았고, 눈은 한 번도 깜빡이지 않았습니다.', 'I saw that flower open from beginning to end, and did not blink once.'],
    ['garden2', { room: 'garden' }, '정원 돌담에 사촌이 많은데, 다들 서로 붙어 있어서 부럽습니다.', 'I have many cousins in the garden wall, and they are all wonderfully close.'],
    ['village1', { room: 'village' }, '마을에서 제가 문패 없이 사는 유일한 어른입니다.', 'I am the only grown-up in the village without a front door.'],
    ['hall1', { room: ['main', 'artist'] }, '전시장에서는 저도 작품인 줄 알까 봐 일부러 조금 구석에 섰습니다.', 'I am standing a little to one side, lest anybody take me for one of the exhibits.'],
    ['picnic1', { doing: 'picnic' }, '도시락은 괜찮습니다, 저는 돌이라서 냄새만으로 배가 부릅니다.', 'No lunch for me, thank you; I am stone, and the smell alone is quite filling.'],
    ['cat1', { fact: 'cat' }, '{cat:이}가 제 발등에 기대 주면 저는 그날 하루 의자입니다.', 'Should {cat} care to lean against my foot, I shall be a chair for the day.'],
    ['nocat1', { fact: 'nocat' }, '고양이가 모자에 올라오면 저는 아주 자랑스러운 받침대가 됩니다.', 'When a cat climbs onto my hat, I become a very proud pedestal.'],
    ['flower1', { fact: 'flower' }, '그림 앞에 꽃을 두셨다는 이야기를 바람에게 들었는데, 돌도 마음이 간질간질했습니다.', 'The wind tells me that you left a flower in front of a picture, and even a stone felt a flutter.'],
    ['friend1', { warm: 'friend' }, '저희는 이제 꽤 단단한 사이입니다.', 'I think I may say that our friendship is rock solid.'],
    ['close1', { warm: 'close' }, '사실은 조금 걸을 줄 압니다, 이건 저희 둘만의 이야기입니다.', 'The truth is that I can walk a little, and that stays between the two of us.'],
  ];

  // What the first four say when somebody has spread a mat nearby.
  const PICNIC = {
    saesun: [
      ['picnic1', { doing: 'picnic' }, '풀들이 그러는데, 돗자리는 간지럽지만 싫지 않대요. 고양이까지 앉으면 더 좋고요!', "The grass says a mat tickles, but it doesn't mind. Even less with a cat on top!", { do: 'glad' }]],
    yeobaek: [
      ['picnic1', { doing: 'picnic' }, '…돗자리 무늬요. 조각마다 색이 달라서, 한참 봤어요. 걸어 두고 싶네요. 드시고 나면요.', "…The pattern of that mat. Every patch another colour. I've been looking for some time. I'd like to hang it up. When everybody has finished.", { do: 'moved' }]],
    salgu: [
      ['picnic1', { doing: 'picnic' }, '비결이 뭐예요? 제가 부르면 안 오던 고양이들이 샌드위치가 부르니까 줄을 서요!', "What's the secret? I call the cats and nobody comes. A sandwich calls them, and they form a queue!", { do: 'laugh' }]],
    bopul: [
      ['picnic1', { doing: 'picnic' }, '저 돗자리 조각 중에 하나는 제 바지였어요. 어느 건지는… 아무도 안 물어봤으면 좋겠어요.', "One of the patches in that mat used to be my trousers. Which one… I'd rather nobody asked.", { do: 'laugh' }]],
  };
  const PASSING = {
    saesun: [['p11', { doing: 'picnic' }, '맛있게 먹어요! 꽃들도 군침 흘려요!', "Enjoy your lunch! The flowers are quite jealous!"], ['p12', { doing: 'picnic' }, '와, 풀밭이 식탁 됐다!', 'Look, the meadow is a table!']],
    yeobaek: [['p11', { doing: 'picnic' }, '…맛있게 드세요.', '…Enjoy your lunch.'], ['p12', { doing: 'picnic' }, '…좋은 구도예요. 샌드위치까지.', '…A fine composition. Sandwiches and all.']],
    salgu: [['p11', { doing: 'picnic' }, '저기 고양이 와요! 샌드위치 조심!', 'Here comes a cat! Mind the sandwiches!'], ['p12', { doing: 'picnic' }, '와, 저보다 돗자리가 인기 많다!', 'That mat is more popular than I am!']],
    bopul: [['p11', { doing: 'picnic' }, '돗자리 모서리 접힌 거, 제가 한 거 아니에요!', "That folded corner on the mat? It wasn't me!"], ['p12', { doing: 'picnic' }, '도시락이 밖에 나왔네! 출세했다!', "The lunch has gone out into the world! I'm so proud!"]],
    mulgyeol: [
      ['p1', {}, '어서 와요. 바다도 인사하네요.', 'Welcome. The sea says hello as well.'],
      ['p2', { doing: 'gaze' }, '…오늘은 파란색이 다섯 가지네요.', '…Five kinds of blue today.'],
      ['p3', { doing: 'breath' }, '호오이….', 'Hoo-ee…'],
      ['p4', { doing: 'mend' }, '한 코, 두 코….', 'One loop, two loops…'],
      ['p5', { doing: 'tewak' }, '둥글둥글, 잘 있었니.', 'There you are, my round one.'],
      ['p6', { fact: 'next:rain' }, '조금 있으면 비예요.', 'Rain, before long.'],
      ['p7', { fact: 'next:bow' }, '이따가 하늘 봐요.', 'Look up when it stops.'],
      ['p8', { fact: 'next:stars' }, '곧 별이 나와요.', 'The stars will be out soon.'],
      ['p9', { fact: 'next:dusk' }, '곧 노을이에요.', 'Sunset before long.'],
      ['p10', { warm: 'friend' }, '왔네요. 여기 바람 좋아요.', "There you are. There's a good breeze here."],
      ['p11', { doing: 'picnic' }, '둘러앉으면 다 맛있지요.', 'Everything tastes good in a circle.'],
      ['p12', { doing: 'picnic' }, '바다 반찬이 최고예요.', 'Nothing seasons a lunch like the sea.'],
    ],
  };
  const PARTING = {
    mulgyeol: [['b1', '잘 가요. 파도처럼 또 와요.', 'Goodbye. Waves always come again.'], ['b2', '바다한테 안부 전할게요.', "I'll give the sea your regards."], ['b3', '숨 크게 한번 쉬고 가요. 호오이.', 'Take a good deep breath before you go. Hoo-ee.']],
    dori: [['b1', '…', '…'], ['b2', '…안녕히 가십시오.', '…Good day to you.'], ['b3', '…저는 여기 있겠습니다.', '…I shall stay right here.']],
  };

  H.folkWords = H.folkWords || { LINES: {}, PASSING: {}, PARTING: {} };
  Object.assign(H.folkWords.LINES, { mulgyeol: MULGYEOL, dori: DORI }); Object.assign(H.folkWords.PARTING, PARTING); H.folkWords.PICNIC = PICNIC; H.folkWords.ASIDE = PASSING;
})(window.Hall = window.Hall || {});
