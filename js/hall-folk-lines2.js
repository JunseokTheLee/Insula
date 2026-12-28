// What Sopo, who carries the letters, and Byeolttong, who lights the lamps, say
// (2026-12-28). Only the words: how a line is written, what may never be said and
// who chooses is in js/hall-folk-lines.js, which reads Hall.folkWords and has to
// come after this file and js/hall-folk-lines3.js. The agreement: js/hall-picnic-plan.js.
//
// SOPO   out of breath, polite, proud of the bag, and always at the wrong door. Never cross about it: one gets to see so much. Tells me of what waits
//        for me when there is something (fact 'mail:letter' 'mail:present' 'mail:flower'), never who from, and never that there is nothing: not even as a joke
//        about an empty bag. Those lines have keys that begin with "mail".
// BYEOL  awake when the lamps are lit, asleep on a bench by day and talking all the same. Soft, slow, in the middle of a thought. The night is friendly:
//        nobody is ever afraid of the dark.
"use strict";
(function (H) {
  // [answer key, what I say, what they say to that, how they look saying it], as in js/hall-folk-lines.js
  const A = (key, text, back, how) => Object.freeze({ key, text, back, do: how || 'nod' });

  const SOPO = [
    ['hello', { first: true }, '안녕하세요! 저는 소포, 우체부예요. 여기가 정문 맞죠? …아니에요? 괜찮아요, 원래 한 번에 맞은 적이 없어요.', "Good day! I'm Sopo, I carry the letters. This is the front door, isn't it? …It isn't? Never mind. I have yet to get it right the first time.", { do: 'greet', ask: [
      A('lost', ['길을 잃었어요?', 'Are you lost?'], ['잃은 게 아니라 다른 길을 찾은 거예요. 오늘만 벌써 네 개째요!', "Not lost. I've found another way. My fourth today!"], 'laugh'),
      A('name', ['이름이 소포예요?', 'Is Sopo a parcel?'], ['네! 저를 받으면 서명해 주셔야 해요. …농담이에요. 도장도 괜찮아요.', "It does mean parcel, yes! You'll have to sign for me. …I'm joking. A stamp will do."], 'laugh')] }],

    ['address1', { doing: 'address' }, '빨간 문, 파란 문…. 편지에는 ‘예쁜 문’이라고 적혀 있어요. 다 예쁜데요!', 'Red door, blue door… It says “the pretty door” on this one. But they are all pretty!', { do: 'think' }],
    ['address2', { doing: 'address' }, '똑똑. …아, 이건 벽이네요. 어쩐지 대답이 없더라고요.', "Knock, knock. …Ah. This is a wall. I did wonder why nobody answered.", { do: 'laugh' }],
    ['address3', { doing: 'address' }, '이 문이 맞을까요, 저 문이 맞을까요?', 'Is it this door, do you think, or that one?', { do: 'show', ask: [
      A('this', ['이 문이요', 'This one'], ['역시! 그럼 저 문이네요. 저는 늘 반대로 가야 맞더라고요. 덕분이에요!', "I knew it! Then it's the other one. With me it's always the opposite. Thank you!"], 'glad'),
      A('that', ['저 문이요', 'That one'], ['좋아요, 저쪽으로 갈게요! …방금 저쪽에서 온 것 같은데. 기분 탓이겠죠.', "Right, over there it is! …I've a feeling I just came from there. Surely not."], 'think')] }],
    ['address4', { doing: 'address' }, '여기 아니었어요! 그래도 문고리가 참 예뻤어요. 틀린 문에도 볼 게 있다니까요.', "Wrong door! But what a lovely handle. There's always something to see at a wrong door."],
    ['address5', { doing: 'address' }, '주소가 이상하더라니, 편지를 거꾸로 들고 있었네요. …바로 들어도 이상하네.', "No wonder the address looked odd. I was holding it upside down. …It looks odd this way up, too.", { do: 'laugh' }],
    ['any5', {}, '제 지도 볼래요? 여기 동그라미 쳐진 데가 지금 우리가 있는 데예요. 커피 잔 자국일 수도 있고요.', "Would you like to see my map? This circle here is where we are. Or it's from a coffee cup."],
    ['any6', {}, '지도에는 오 분 거리래요. 지도는 참 빨리 걷나 봐요.', "Five minutes, says the map. It must walk very fast.", { do: 'shrug' }],
    ['sort1', { doing: 'sort' }, '편지는 큰 것부터 넣어요. 아니, 작은 것부터였나. 가방한테 물어봐야겠다.', "The big letters go in first. Or was it the small ones? I'd better ask the bag.", { do: 'think' }],
    ['sort2', { doing: 'sort' }, '봉투 하나에서 꽃 냄새가 나요. 저는 안 열어 봐요. 냄새만 조금, 아주 조금 맡아요.', 'One of these envelopes smells of flowers. I never open them. I only sniff a little. Only a very little.', { do: 'moved' }],
    ['sort3', { doing: 'sort' }, '이건 고양이 털이 붙어 있네요. 우표 자리에요. …통과!', "There's cat hair on this one. Just where the stamp goes. …It'll do!", { do: 'laugh' }],
    ['sort4', { doing: 'sort' }, '가방에서 샌드위치가 나왔어요. 받는 사람은… 저네요! 오늘 최고의 배달이에요.', "There's a sandwich in the bag. Addressed to… me! The best delivery of the day.", { do: 'glad' }],
    ['any7', {}, '뛰는 게 빨라요! 틀린 데까지 가는 게요.', "It's quicker if I run! Getting to the wrong place, I mean.", { do: 'laugh' }],
    ['any8', {}, '헉, 헉. 잠깐만요. 숨도 같이 배달해야 하는데 두고 왔어요.', "Phew. One moment. I ought to have brought my breath along. I've left it back there."],
    ['any9', {}, '어? 아까도 여기서 봤죠? 와, 저희 자주 마주치네요. 저는 앞으로만 뛰었는데.', "Oh! Didn't we meet here before? What a coincidence. And I've been running straight ahead the whole time.", { do: 'think' }],

    ['mailletter1', { fact: 'mail:letter' }, '맞다! 초대장이 와 있어요! 아뜰리에 문 옆 편지꽂이에 살짝 넣어 뒀어요. 이번엔 맞는 문이었어요. 세 번 확인했어요!', 'Oh! There is an invitation for you! I put it in the letter rack by the door of your atelier. It was the right door this time. I checked three times!', { do: 'show' }],
    ['mailletter2', { fact: 'mail:letter' }, '아뜰리에 편지꽂이에 초대장이 있어요. 누가 보냈는지는 봉투만 알아요. 저는 입이 무거워요. 가방만큼요.', "There's an invitation in the letter rack at your atelier. Only the envelope knows who sent it. My lips are sealed. Tighter than my bag.", { do: 'show' }],
    ['mailletter3', { fact: 'mail:letter' }, '놀러 오라는 편지를 배달했어요! 아뜰리에 문 옆에요. 이런 건 가방에 있을 때부터 따뜻해요.', "I've delivered a letter that says do come and visit! It's by the door of your atelier. Letters like that are warm even in the bag.", { do: 'glad' }],
    ['mailpresent1', { fact: 'mail:present' }, '소식이 있어요! 선물이 하나 왔는데, 받는 사람이 바로 여기더라고요. 흔들어 보지는 않았어요. …한 번밖에요.', "I've news! A present has come for you. I didn't shake it. …Not more than once.", { do: 'show' }],
    ['mailpresent2', { fact: 'mail:present' }, '이름이 딱 적힌 상자가 온 걸 봤어요! 그 상자는 길을 한 번에 찾았더라고요. 저는 그게 조금 부러웠어요.', "I saw a box arrive with your name on it! It had found the way at the first try. I was a little envious.", { do: 'glad' }],
    ['mailpresent3', { fact: 'mail:present' }, '선물이 왔다는 소식을 들고 왔어요. 누가 보냈는지는 리본만 알아요. 저는 이런 소식 나르는 날엔 발이 가벼워요. 틀린 길로 가도요.', "I've brought word that a present has come for you. Only the ribbon knows who sent it. On days with news like that my feet are light. Even going the wrong way.", { do: 'moved' }],
    ['mailflower1', { fact: 'mail:flower' }, '소식 하나 전할게요! 걸어 둔 그림 앞에 꽃이 놓여 있었어요. 제가 둔 거 아니에요. 저는 길 잃고 지나가다 봤어요.', "Here's a bit of news! Somebody has left a flower in front of a picture of yours. It wasn't me. I was only passing, on the wrong way.", { do: 'show' }],
    ['mailflower2', { fact: 'mail:flower' }, '그림 앞에 꽃이 왔어요! 우표도 없이요. 꽃은 그래도 되나 봐요.', "A flower has come for one of your pictures! Without a stamp. Flowers are allowed to do that, it seems.", { do: 'glad' }],
    ['mailflower3', { fact: 'mail:flower' }, '그림 앞에서 꽃을 봤어요. 말 대신 꽃을 두고 간 사람이 있었나 봐요. 저는 그 소식만 들고 왔어요.', "I saw a flower in front of a picture of yours. Somebody must have left it instead of words. I've only brought the news.", { do: 'moved' }],

    ['shield1', { doing: 'shield' }, '쉿, 편지들 놀라요. 괜찮아, 괜찮아. 소나기야. …저요? 저는 말리면 돼요.', "Shh, you'll startle the letters. There, there. It's only a shower. …Me? I'll dry.", { do: 'laugh' }],
    ['shield2', { doing: 'shield' }, '이렇게 안고 있으면 가방도 저를 안아 주는 것 같아요. 조금 축축하지만요.', "When I hold the bag like this, it's as if it were holding me, too. A little damply.", { do: 'moved' }],
    ['rain1', { sky: 'rain' }, '비가 와도 편지는 안 젖어요. 제가 가방을 안고 뛰거든요. 저는 젖지만, 저한테는 주소가 안 적혀 있으니까요.', "The letters stay dry in the rain. I run with my arms round the bag. I get wet, but then there's no ink on me."],
    ['bow1', { sky: 'bow' }, '무지개 끝에 사는 분한테 온 편지는 없나? 있으면 바로 갈 텐데요. 길이 저렇게 잘 보이는 건 처음이에요!', "Isn't there a letter for somebody at the end of the rainbow? I'd be off at once. I've never seen a road so well marked!", { do: 'glad' }],
    ['petal1', { sky: 'petals' }, '꽃잎이 자꾸 가방에 들어와요. 보낸 사람은 나무, 받는 사람은… 아무나인가 봐요. 자, 여기요.', "The petals keep getting into my bag. From: a tree. To: anybody, I should think. Here you are.", { do: 'show' }],
    ['dusk1', { sky: 'dusk' }, '해가 질 때는 어느 문이나 금색이에요. 그래서 다 맞는 문 같아요. 제일 많이 틀리는 시간이에요.', "At sunset every door is gold, and every one looks right. It's the hour I'm wrong most often.", { do: 'moved' }],
    ['night1', { sky: 'stars' }, '밤길은 별똥이 켜 둔 등불을 따라가요. 등불은 한 번도 틀린 적이 없는데, 제가 다른 등불을 따라가요.', "At night I follow the lamps that Byeolttong lights. The lamps are never wrong. I just follow the other ones."],
    ['clear1', { sky: 'clear' }, '날이 맑아서 멀리까지 다 보여요. 틀린 길도 아주 또렷해요.', "What a clear day. One can see for miles. All the wrong roads, sharp as anything.", { do: 'laugh' }],
    ['dawn1', { sky: 'dawn' }, '새벽 공기는 아직 아무도 안 뜯은 편지 같아요. 조심조심 숨 쉬게 돼요.', "The air at dawn is like a letter nobody has opened yet. One breathes carefully.", { do: 'moved' }],
    ['stars1', { doing: 'stars' }, '저 별까지는 우표가 몇 장이나 들까요? 저는 일단 가다가 물어볼래요.', "How many stamps would it take, to that star? I'd just set off and ask along the way.", { do: 'think' }],
    ['sunset1', { doing: 'sunset' }, '해는 날마다 저 자리로 가요. 한 번도 안 헤매고요. 존경해요.', 'The sun goes to that very spot every day. Never once takes a wrong turning. I look up to it.', { do: 'moved' }],
    ['blossom1', { doing: 'blossom' }, '꽃잎은 주소 없이 날아가는데 늘 딱 맞는 데 앉아요. 비결이 뭘까요?', "Petals fly off with no address, and they always land in just the right place. How do they do it?", { do: 'think' }],
    ['sit1', { doing: 'sit' }, '벤치는 좋은 곳이에요. 저를 볼 때마다 여기 맞다고 해 줘요.', "Benches are good places. They always tell me I've come to the right one.", { do: 'glad' }],
    ['stretch1', { doing: 'stretch' }, '으쌰. 가방을 한쪽으로만 메서요. 그래서 자꾸 그쪽으로 걸어가나?', "There. It's from carrying the bag on one side. Perhaps that's why I always drift that way?", { do: 'think' }],
    ['picnic1', { doing: 'picnic' }, '돗자리는 문이 없어서 좋아요. 틀릴 수가 없잖아요!', "What I like about a picnic mat: it hasn't got a door. There's no getting it wrong!", { do: 'glad' }],

    ['hall1', { room: ['main', 'artist'] }, '여기 액자들, 꼭 창문 같아서요. 저 아까 그림에다 대고 “계세요?” 했어요.', "These frames look so much like windows. I've just asked one of the pictures whether anybody was in.", { do: 'laugh' }],
    ['hall2', { room: ['main', 'artist'] }, '여백이 전시장에서는 뛰지 말래요. 그래서 아주 빠르게 걷는 중이에요.', "Yeobaek says no running in the hall. So I'm walking. Very fast."],
    ['hall3', { room: ['main', 'artist'] }, '이 안에서 길을 잃으면 좋은 점이 있어요. 모퉁이마다 그림이 나와요.', "There's one good thing about getting lost in here. Round every corner there's a picture.", { do: 'moved' }],
    ['garden1', { room: 'garden' }, '정원에는 문패가 없어서 꽃한테 물어봐요. 다들 바람 부는 쪽을 가리켜요.', "There are no name plates in the garden, so I ask the flowers. They all lean the way the wind is blowing.", { do: 'laugh' }],
    ['garden2', { room: 'garden' }, '새순한테 온 편지였는데, 흙에 심을 뻔했대요. 답장이 자라는 줄 알고요.', "That was a letter for Saesun, who very nearly planted it. To see whether an answer would grow.", { do: 'laugh' }],
    ['village1', { room: 'village' }, '마을 집들이 다 예뻐서, 볼 때마다 한 바퀴 더 돌아요. 길을 잃은 척하면 두 바퀴도 돌 수 있어요.', "The houses are so pretty that I always go round once more. If I pretend to be lost, I can go round twice."],
    ['village2', { room: 'village' }, '우체통은 말수가 적은 친구예요. 넣어 주면 꿀꺽하고, 그걸로 끝이에요.', 'Letter boxes are quiet company. One gulp, and that is all they have to say.', { do: 'nod' }],

    ['cat1', { fact: 'cat' }, '{cat:이}한테 온 편지는 어떻게 전하면 좋을까요?', 'If there were ever a letter for {cat}, how should I hand it over?', { ask: [
      A('read', ['읽어 주면 돼요', 'Read it aloud'], ['그럼 목소리를 가다듬어 둘게요. 흠흠. “친애하는 고양이 귀하.” 어때요?', "Then I'll practise my voice. Ahem. “To the honourable cat.” How is that?"], 'show'),
      A('box', ['상자에 담아 줘요', 'Bring it in a box'], ['아하, 편지는 버리고 상자를 가지겠네요! 고양이들은 알맹이를 아니까요.', "Aha, and the letter gets thrown out and the box gets kept! Cats know what matters."], 'laugh')] }],
    ['cat2', { fact: 'trick' }, '{cat:이}가 {trick:을를} 할 줄 안다면서요? 저도 하나 할 줄 알아요. 눈 감고 길 잃기요. 눈 떠도 돼요.', "I hear {cat} can do {trick}? I have a trick, too. Getting lost with my eyes shut. It also works with them open.", { do: 'laugh' }],
    ['cat3', { fact: 'walked' }, '{cat:이}랑 산책 다녀왔죠? 고양이가 앞장서면 길을 안 잃는대요. 저도 한 분 모셔야 할까 봐요.', "You've been for a walk with {cat}, haven't you? They say one never gets lost behind a cat. Perhaps I ought to engage one."],
    ['cat4', { fact: 'nature:brave' }, '{cat:이}는 늘 앞장선다면서요? 우체부 자리가 하나 있는데, 혹시 관심 있을까요?', "{cat} always goes first, I hear? There's an opening for a letter carrier. Would that be of interest?", { do: 'think' }],
    ['nocat1', { fact: 'nocat' }, '고양이 발자국을 따라가다가 울타리 위까지 가 봤어요. 우체부는 울타리를 못 걸어요. 이제 알아요.', "I followed a cat's footprints once and ended up on top of a fence. Letter carriers can't walk along fences. I know that now.", { do: 'laugh' }],
    ['plant1', { fact: 'plant' }, '{plant:이} 있는 정원이라고 하면 바로 찾겠어요! 역시 나무나 꽃이 주소보다 낫다니까요.', "The garden with the {plant}, now that I could find! Something that grows beats an address any day.", { do: 'glad' }],
    ['home1', { fact: 'home:village' }, '마을에 집이 있죠? 그 집 앞을 네 번 지나갔어요. 다른 집 찾다가요. 볼 때마다 반가웠어요!', "You've a house in the village, haven't you? I've been past it four times, looking for another. It was a pleasure every time!", { do: 'glad' }],
    ['home2', { fact: 'home:atelier' }, '아뜰리에 문은 제가 좋아하는 문이에요. 나무로 돼 있어서 두드리는 소리가 좋거든요.', "I'm fond of the door of your atelier. It's made of wood, and it knocks so nicely."],
    ['made1', { fact: 'made' }, '보풀네 공방에서 뭘 만들었다면서요? 포장이 필요하면 불러요! 리본은 못 묶지만 끈은 아주 많이 써요.', "I hear you've made something at Bopul's? Call me if it wants wrapping! I can't do bows, but I use a great deal of string.", { do: 'glad' }],
    ['guest1', { fact: 'guest' }, '처음 오는 길이에요? 저랑 같네요! 저는 매일 처음 오는 길이에요.', "Is this your first time along here? Mine, too! It's my first time every day.", { do: 'laugh' }],
    ['again1', { fact: 'again' }, '또 만났네요! 저를 두 번 만난 건, 제가 길을 두 번 틀렸다는 뜻이에요. 잘 틀렸다!', "We meet again! That means I've gone wrong twice. And very well done, too!", { do: 'glad' }],

    ['friend1', { warm: 'known' }, '있잖아요, 편지 쓰는 거 좋아해요?', 'Tell me, do you like writing letters?', { ask: [
      A('yes', ['좋아해요', 'I do'], ['그럴 줄 알았어요. 편지 쓰는 사람은 말하기 전에 잠깐 쉬거든요. 저는 그 잠깐이 좋아요.', "I thought so. People who write letters stop for a moment before they speak. I like that moment."], 'moved'),
      A('hard', ['첫 줄이 어려워요', 'The first line is hard'], ['그럼 둘째 줄부터 써요! 첫 줄은 제가 가다가 떨어뜨렸다고 할게요.', "Then begin with the second! I'll say I dropped the first one on the way."], 'laugh')] }],
    ['friend2', { told: ['friend1', 'yes'] }, '편지 좋아한다고 했죠? 저는 봉투 붙이는 소리가 제일 좋아요. 쓱. 하고 싶은 말이 다 들어갔다는 소리예요.', "You said you like letters. What I like best is the sound when the envelope is closed. Shhp. That's everything one wanted to say, safely inside.", { do: 'moved' }],
    ['friend3', { told: ['friend1', 'hard'] }, '첫 줄이 어렵다고 했죠? 생각해 봤는데, “안녕”이면 되더라고요. 그보다 좋은 첫 줄은 아직 못 날라 봤어요.', "You said the first line is hard. I've been thinking, and “hello” will do. I've never carried a better one."],
    ['friend4', { warm: 'friend' }, '이제 이 얼굴은 안 헷갈려요. 문은 다 헷갈려도요.', "Yours is a face I never mix up. Doors, yes. All of them.", { do: 'glad' }],
    ['close1', { warm: 'close' }, '길을 잃을 때마다 생각해요. 이러다 또 만나겠구나. 그래서 요즘은 일부러 조금 잃어요.', "Whenever I lose my way, I think: now I'll run into you again. So these days I lose it a little on purpose.", { do: 'moved' }],

    ['any1', {}, '우체부한테 제일 중요한 게 뭔지 알아요? 다리? 아니에요. 돌아서는 거예요. 아주 빠르게, 아무 일 없었던 것처럼요.', "Do you know what matters most in my trade? Legs? No. Turning round. Quickly, and as if nothing had happened.", { do: 'show' }],
    ['any2', {}, '틀린 길로 가면 맞는 길이 어딘지 하나는 알게 돼요. 저는 벌써 아주 많이 알아요.', "Every wrong way teaches one something about the right one. I know a great deal by now.", { do: 'nod' }],
    ['any3', {}, '왼쪽이랑 오른쪽 중에 어디가 좋아요?', 'Which do you like better, left or right?', { do: 'think', ask: [
      A('left', ['왼쪽이요', 'Left'], ['좋아요, 왼쪽! …이쪽이 왼쪽 맞죠? 아니에요? 이쪽도 좋네요!', "Left it is! …This is left, isn't it? No? Well, it's nice this way, too!"], 'laugh'),
      A('right', ['오른쪽이요', 'Right'], ['오른쪽! 저도 방금 그 생각했어요. 두 번 돌면 같은 데 나오더라고요.', "Right! Just what I was thinking. If one turns often enough, one comes out here again."], 'nod')] }],
    ['any4', {}, '급한 편지일수록 천천히 가요. 뛰면 더 빨리 틀리거든요.', "The more urgent the letter, the slower I walk. If I run, I only go wrong faster."],
  ];

  const BYEOL = [
    ['hello', { first: true, sky: ['dusk', 'stars'] }, '…아, 안녕하세요. 저는 별똥이에요. 등불을 켜요. 밤에는 제가 제일 잘 깨어 있어요.', "…Oh, hello. I'm Byeolttong. I light the lamps. At night nobody is more awake than I am.", { do: 'greet', ask: [
      A('star', ['별똥별이에요?', 'A shooting star?'], ['이름은 그래요. 그런데 저는 안 떨어지고 걸어왔어요. 천천히요.', "By name, yes. But I didn't fall. I walked. Slowly."], 'laugh'),
      A('many', ['등을 다 켜요?', 'All the lamps?'], ['하나씩요. 다 켰나 하고 돌아보면, 그게 예뻐서 그냥 서 있게 돼요.', "One at a time. Then I look round to see whether that's all of them, and it's so pretty that I just stand there."], 'moved')] }],
    ['helloday', { first: true }, '…으응? 아, 안녕하세요. 저는 별똥…. 등불을 켜요. 지금은 꺼져 있어요. 제가요.', "…Hm? Oh, hello. I'm Byeolttong… I light the lamps. Just now I'm out. Me, not the lamps.", { do: 'greet', ask: [
      A('sleep', ['더 자요', 'Do go on sleeping'], ['고마워요…. 이렇게 말해 주는 사람이 세상에서 제일 다정해요…. 하암.', "Thank you… People who say that are the kindest in the world… Haaah."], 'nod'),
      A('dream', ['무슨 꿈 꿨어요?', 'What did you dream?'], ['등불이 저를 켜는 꿈이요. …따뜻했어요.', "That a lamp was lighting me. …It was warm."], 'moved')] }],

    ['lamp1', { doing: 'lamp' }, '톡. …하나 켜졌다. 방금 이 자리가 “아, 여기 있었구나” 했어요.', "Click. …There's one. Did you hear? This corner just said, “Ah, so here I am.”", { do: 'moved' }],
    ['lamp2', { doing: 'lamp' }, '너무 밝지 않게 켜요. 별들이 놀라니까요.', "Not too bright. One mustn't startle the stars.", { do: 'nod' }],
    ['lamp3', { doing: 'lamp' }, '등을 켜면 나방이 먼저 와서 인사해요. 저는 이 시간에 친구가 제일 많아요.', "The moths are always the first to say good evening. This is the hour when I have the most friends.", { do: 'glad' }],
    ['lamp4', { doing: 'lamp' }, '이 등은 켤 때마다 조금 머뭇거려요. 저도 일어날 때 그래서, 재촉은 안 해요.', "This one always hesitates a little. So do I when I get up. We don't rush each other."],
    ['lamp5', { doing: 'lamp' }, '불을 켤 때 무슨 생각 하는지 알아요?', 'Do you know what I think of when I light a lamp?', { do: 'think', ask: [
      A('home', ['집에 가는 사람?', 'People going home?'], ['네. 누가 오든 안 오든, 길은 벌써 따뜻해져 있으면 좋겠어요.', "Yes. Whoever it may be, I'd like the path to be warm already."], 'moved'),
      A('bed', ['잠?', 'Sleep?'], ['…어떻게 알았어요? 아니, 그건 끌 때 생각이에요.', "…How did you know? No, no. That's what I think of when I put them out."], 'laugh')] }],
    ['snuff1', { doing: 'snuff' }, '후우. …잘 자, 밤새 수고했어. 이 등은 꺼지기 전에 꼭 한 번 깜빡여요. 인사예요.', "Pff. …Sleep well, you've been up all night. This one always gives a last little flicker. It's saying good night.", { do: 'moved' }],
    ['snuff2', { doing: 'snuff' }, '하나 끄고 하품, 하나 끄고 하품. 다 끄면 저도 꺼져요.', 'One lamp out, one yawn. One lamp out, one yawn. When they are all out, so am I.', { do: 'laugh' }],
    ['polish1', { doing: 'polish' }, '유리를 닦다가 코가 닿았어요. 그래서 여기 동그란 자국이…. 이건 달이라고 할래요.', "I touched the glass with my nose while I was polishing it. That's this round mark here… I'll say it's the moon.", { do: 'laugh' }],
    ['polish2', { doing: 'polish' }, '호오, 하고 불면 안개가 끼고, 쓱 닦으면 맑아져요. 등불마다 작은 날씨가 있어요.', "One breath and it's foggy, one wipe and it's clear. Every lamp has its own little weather."],
    ['polish3', { doing: 'polish' }, '잘 닦아 두면 저녁에 별이 한 번 더 비쳐요. 저 별 하나를 두 번 보는 거예요.', "If the glass is clean, a star shows in it in the evening. So one gets to see it twice.", { do: 'show' }],
    ['doze1', { doing: 'doze' }, '…스물하나, 스물둘…. 음? 아, 양 세고 있었어요. 아니, 등불이었나.', "…Twenty-one, twenty-two… Hm? Oh, I was counting sheep. Or was it lamps.", { do: 'think' }],
    ['doze2', { doing: 'doze' }, '안 잤어요. 눈꺼풀 안쪽을 보고 있었어요. 거기도 꽤 별이 많아요.', "I wasn't asleep. I was looking at the inside of my eyelids. There are quite a few stars in there.", { do: 'laugh' }],
    ['doze3', { doing: 'doze' }, '…네에, 다 켰어요…. 어, 낮이네. 그럼 이건 해님이 켠 거구나.', "…Yes, yes, they're all lit… Oh. It's daytime. Then the sun must have done it.", { do: 'moved' }],
    ['doze4', { doing: 'doze' }, '벤치가 저를 안 놔줘요. 저도 벤치를 안 놔주고요. 저희 사이가 좋아요.', "This bench won't let go of me. And I won't let go of the bench. We get on very well.", { do: 'laugh' }],
    ['doze5', { doing: 'doze' }, '하암…. 옆에 앉아도 돼요. 졸음은 나눠도 줄지 않거든요.', "Haaah… Do sit down. Sleepiness is one of those things that don't get less when you share them.", { do: 'show' }],
    ['any4', {}, '이 막대 끝에 있는 등은 제일 어린 등이에요. 산책을 좋아해서 데리고 다녀요.', "The one on the end of this stick is the youngest of my lamps. It likes going for walks, so I take it along.", { do: 'show' }],
    ['stars3', { doing: 'stars' }, '등불을 들고 하늘을 보면, 하늘도 등불을 들고 저를 보는 것 같아요.', "When I look at the sky with my lantern up, it feels as if the sky had one too and were looking at me.", { do: 'moved' }],
    ['night4', { sky: 'stars' }, '제 그림자가 등불보다 커요. 매일 밤 보는데 매일 밤 “어, 크다” 해요.', 'My shadow is much bigger than my lantern. I see it every night, and every night I think: goodness, that is big.', { do: 'laugh' }],

    ['stars1', { doing: 'stars' }, '…저기 하나, 방금 깜빡했죠? 졸린 거예요. 저는 알아요.', "…That one just blinked, did you see? It's sleepy. I can tell.", { do: 'show' }],
    ['stars2', { doing: 'stars' }, '별은 켤 필요가 없어서 좋아요. 이미 누가 켜 뒀잖아요. 저는 그냥 봐요.', "The nice thing about stars is that I needn't light them. Somebody has already been. I just look."],
    ['night1', { sky: 'stars' }, '밤은 까만 게 아니에요. 아주 진한 파랑이에요. 오래 보면 보여요.', "The night isn't black, you know. It's a very deep blue. One sees it after a while.", { do: 'moved' }],
    ['night2', { sky: 'stars' }, '이 시간에는 다들 목소리가 작아져요. 꽃도, 파도도, 저도요. …저는 원래 작지만요.', "At this hour everything speaks more softly. The flowers, the waves, me. …I always do, mind you."],
    ['night3', { sky: 'stars' }, '별이랑 등불 중에 뭐가 더 좋아요?', 'Which do you like better, stars or lamps?', { ask: [
      A('stars', ['별이요', 'Stars'], ['저도요. …등불한테는 비밀이에요. 듣겠다, 쉿.', "So do I. …Don't tell the lamps. Shh, they can hear us."], 'laugh'),
      A('lamps', ['등불이요', 'Lamps'], ['방금 저 등이 조금 더 밝아진 거 봤어요? 칭찬에 약해요.', "Did you see that one get a little brighter? It can't resist a compliment."], 'glad')] }],
    ['dusk1', { sky: 'dusk' }, '지금이 제일 좋아요. 해는 가고, 등은 아직이고. 하늘이 잠깐 혼자 다 해요.', "This is my favourite moment. The sun has gone, the lamps aren't lit yet, and for a little while the sky does it all by itself.", { do: 'moved' }],
    ['dusk2', { sky: 'dusk' }, '하암…. 이건 졸린 하품이 아니에요. 일어나는 하품이에요. 저한테는 아침이거든요.', "Haaah… That isn't a sleepy yawn. That's a getting-up yawn. This is my morning."],
    ['sunset1', { doing: 'sunset' }, '해가 바다에 들어가도 안 꺼지는 거, 볼 때마다 신기해요. 저 등은 누가 만들었을까요.', "The sun goes into the sea and doesn't go out. It amazes me every time. I wonder who made that lamp.", { do: 'moved' }],
    ['dawn1', { sky: 'dawn' }, '이제 등을 재울 시간이에요. 하나씩 “잘 자” 하고요. 마지막은 저예요.', "Time to put the lamps to bed. “Good night,” one after another. The last one is me."],
    ['rain1', { sky: 'rain' }, '비 오는 날엔 바닥에도 등이 켜져요. 물웅덩이마다 하나씩요. 저는 안 켰는데.', "When it rains there are lamps on the ground, too. One in every puddle. I never lit those.", { do: 'moved' }],
    ['rain2', { sky: 'rain' }, '빗소리는 이불 같아요. …눈이 감기는 건 제 탓이 아니에요. 비 탓이에요.', "The sound of rain is like a blanket. …If my eyes are closing, it isn't me. It's the rain.", { do: 'laugh' }],
    ['bow1', { sky: 'bow' }, '…무지개다. 저건 불도 없이 빛나네요. 배우고 싶어요.', "…A rainbow. It shines without any flame at all. I'd like to learn that.", { do: 'moved' }],
    ['petal1', { sky: 'petals' }, '꽃잎이 눈 위에 앉았어요. 이불이라고 생각하고 더 자려던 참이에요.', "A petal has landed on my eyelid. I was just going to take it for a blanket and sleep on.", { do: 'laugh' }],
    ['clear1', { sky: 'clear' }, '낮은 참 환하네요. 등을 이렇게 많이 켜 두다니, 해님은 아낄 줄을 몰라요.', "How bright it is by day. All that light left on. The sun has no idea of saving.", { do: 'think' }],
    ['blossom1', { doing: 'blossom' }, '꽃잎은 소리 없이 떨어지는데, 왜 꼭 고개를 들게 될까요.', "Petals fall without a sound. So why does one always look up?", { do: 'think' }],
    ['sit1', { doing: 'sit' }, '앉아 있으면 잠이 와서 옆에 앉아요. 잠도 다리가 아픈가 봐요.', "When I sit down, sleep comes and sits beside me. I suppose it's been on its feet all day, too."],
    ['stretch1', { doing: 'stretch' }, '으으음…. 이렇게 뻗으면 제일 높은 등에도 손이 닿아요. …거의요.', "Mmmm… If I stretch like this I can reach the highest lamp. …Almost."],
    ['picnic1', { doing: 'picnic' }, '돗자리는… 이불이 바닥에 있는 거죠? 정말 좋은 생각이에요.', "A picnic mat is… a blanket that lies on the ground, isn't it? What a very good idea.", { do: 'moved' }],

    ['village1', { room: 'village' }, '저녁에 창문들이 하나둘 노래지면, 마을이 천천히 눈을 뜨는 것 같아요.', "When the windows turn yellow one by one in the evening, it looks as if the village were slowly opening its eyes.", { do: 'moved' }],
    ['village2', { room: 'village' }, '저는 집마다 등을 켜고, 고양이들은 그 밑에 모여요. 저희는 말은 안 해도 같이 일하는 사이예요.', "I light a lamp, and the cats gather under it. We've never talked about it, but we work together.", { do: 'nod' }],
    ['garden1', { room: 'garden' }, '꽃도 밤에는 눈을 감아요. 새순이 알려 줬어요. 그래서 저는 발끝으로 걸어요.', "Some flowers close their eyes at night. Saesun told me. So I walk on tiptoe."],
    ['garden2', { room: 'garden' }, '여기는 파도가 자장가를 불러 줘서, 일하기가 아주 어려워요.', "Here the waves sing lullabies. It makes work very difficult.", { do: 'laugh' }],

    ['cat1', { fact: 'cat' }, '{cat:이} 눈은 밤에 반짝여요?', "Do {cat}'s eyes shine at night?", { ask: [
      A('yes', ['반짝여요', 'They do'], ['그럼 등불이 두 개 있는 집이네요. 거기는 제가 안 가도 되겠어요.', "Then there are two lamps in your house already. I needn't call there."], 'glad'),
      A('sleep', ['밤에도 자요', 'They are shut'], ['밤에도…? 낮에도 자고…? …존경스러워요.', "At night, too…? And all day as well…? …I have so much to learn."], 'moved')] }],
    ['cat2', { fact: 'trick' }, '{cat:이}가 {trick:을를} 한대서 저도 해 보려고 했는데… 생각만 하다가 잠들었어요.', "I heard that {cat} can do {trick} and meant to try it myself… but I fell asleep thinking about it.", { do: 'laugh' }],
    ['cat3', { fact: 'walked' }, '{cat:이}랑 걸었던 길, 저도 알아요. 발자국이 두 줄이면 등을 조금 천천히 꺼요.', "I know the path you walked with {cat}. When there are two sets of footprints, I'm in no hurry to put the lamps out.", { do: 'moved' }],
    ['cat4', { fact: 'nature:calm' }, '{cat:이}는 느긋하다면서요? 언제 저랑 나란히 하품 한번 했으면 좋겠어요.', "{cat} is an easygoing one, I hear? I should like us to have a yawn together some time.", { do: 'glad' }],
    ['nocat1', { fact: 'nocat' }, '자다가 깨면 가끔 배 위에 고양이가 있어요. 누군지는 몰라요. 따뜻하니까 안 물어봐요.', "Sometimes I wake up with a cat on my stomach. I don't know who it is. It's warm, so I don't ask.", { do: 'laugh' }],
    ['plant1', { fact: 'plant' }, '{plant:을를} 키웠죠? 밤에 그 옆을 지나면 잎이 등불 빛을 조금 가져가요. 그냥 둬요. 저는 많으니까요.', "You grew that {plant}, didn't you? When I pass it at night, its leaves take a little of my light. I let them. I've plenty.", { do: 'moved' }],
    ['home1', { fact: 'home' }, '창문에 불 켜진 집은 멀리서도 웃는 것 같아요. 그 집 창문도 그래요.', "A house with a light in its window looks pleased, even from far away. Yours does, too.", { do: 'moved' }],
    ['flower1', { fact: 'flower' }, '그림 앞에 꽃을 두고 왔다면서요? …꽃도 등불 같아요. 거기 누가 다녀갔다고 알려 주잖아요.', "So you left a flower in front of a picture? …Flowers are a bit like lamps. They say that somebody has been here.", { do: 'moved' }],
    ['guest1', { fact: 'guest' }, '천천히 둘러봐요. 길에는 등이 있고, 등 밑에는 대개 제가 있어요. 자고 있을 때도 있고요.', "Have a good look round. There are lamps along the paths, and under one of them there's usually me. Sometimes asleep."],
    ['again1', { fact: 'again' }, '아, 꿈에서 본 얼굴이다. …아니다. 지난번에 봤구나.', "Ah, a face from my dream. …No. From last time.", { do: 'laugh' }],

    ['friend1', { warm: 'known' }, '잠이 안 올 때 어떻게 해요?', "What do you do when you can't sleep?", { do: 'think', ask: [
      A('think', ['생각이 많아져요', 'I lie there thinking'], ['그럼 생각에 하나씩 등을 켜 줘요. 밝은 데서 보면 다들 작더라고요.', "Then light a lamp for each thought. They all turn out to be quite small."], 'nod'),
      A('drop', ['저는 바로 자요', 'I drop right off'], ['…혹시 저랑 친척이에요?', "…Might we be related?"], 'laugh')] }],
    ['friend2', { told: ['friend1', 'think'] }, '생각이 많은 밤 얘기했잖아요. 저는 그런 날 제일 먼 등까지 걸어요. 돌아올 때는 주머니가 가벼워져 있어요.', "You told me about nights full of thoughts. On those I walk to the lamp that's farthest away. My pockets are lighter coming back.", { do: 'moved' }],
    ['friend3', { told: ['friend1', 'drop'] }, '바로 잔다고 했죠? 저 그 얘기 듣고 부러워서, 하루 종일 연습했어요. 늘었어요.', "You said you drop right off. I was so impressed that I practised all day. I'm improving.", { do: 'laugh' }],
    ['friend4', { warm: 'friend' }, '…어, 왔다. 이상하네. 방금 저 등이 한 번 깜빡했거든요. 누가 온다고요.', "…Oh, it's you. How odd. That lamp blinked a moment ago. As if to say that somebody was coming.", { do: 'glad' }],
    ['close1', { warm: 'close' }, '여기 등 하나는 이름을 몰래 지었어요. …그쪽 발소리가 나면 제일 먼저 켜고 싶어지는 등이에요.', "I've secretly given one of the lamps a name. …It's the one I always want to light first when I hear your footsteps.", { do: 'moved' }],

    ['any1', {}, '하암…. 하품은 옮는대요. …방금 했죠? 미안해요.', "Haaah… They say yawns are catching. …You did just now, didn't you? I beg your pardon.", { do: 'laugh' }],
    ['any2', {}, '저는 느려요. 그래도 등은 한 번도 불평한 적이 없어요.', "I'm slow. But no lamp has ever complained."],
    ['any3', {}, '작은 불은 멀리 못 가요. 대신 가까운 데를 잘 비춰요. 저는 그게 마음에 들어요.', "A small light doesn't reach far. But it's very good at what is close by. I like that about it.", { do: 'moved' }],
  ];

  // In passing: without a question, a few words.
  const PASSING = {
    sopo: [
      ['p1', {}, '안녕하세요! 이쪽이 저쪽 맞죠?', 'Good day! This way is that way, isn\'t it?'],
      ['p2', { room: ['garden', 'village'] }, '지나갑니다! …다시 지나갑니다!', 'Coming through! …Coming back through!'],
      ['p3', { doing: 'address' }, '여기도 아니고….', "Not here, either…"],
      ['p4', { warm: 'known' }, '북쪽이… 제 앞이면 좋겠다.', "North is… in front of me, I hope."],
      ['p5', { doing: 'sort' }, '이건 이쪽 주머니, 이건… 샌드위치.', 'This goes in here, this goes… that is a sandwich.'],
      ['p6', { doing: 'shield' }, '편지들아, 꼭 붙어 있어!', 'Hold tight in there, letters!'],
      ['p7', { sky: 'stars' }, '등불 따라, 등불 따라….', 'Follow the lamps, follow the lamps…'],
      ['p8', { warm: 'friend' }, '아는 얼굴이다! 길 맞게 왔다!', "A face I know! Then I'm on the right road!"],
      ['p9', { fact: 'mail:letter' }, '어! 전할 소식 있어요!', 'Oh! I have news for you!'],
      ['p10', { fact: 'mail:present' }, '어! 전할 소식 있어요!', 'Oh! I have news for you!'],
      ['p11', { fact: 'mail:flower' }, '어! 전할 소식 있어요!', 'Oh! I have news for you!'],
      ['p12', { doing: 'picnic' }, '와, 맛있는 냄새로 배달 온 줄 알았어요!', 'My, that smells good! I followed my nose for once.'],
      ['p13', { doing: 'picnic' }, '돗자리 번지수는… 풀밭 한가운데!', 'Address: one mat, middle of the grass!'],
    ],
    byeol: [
      ['p1', {}, '…아, 안녕하세요.', '…Oh, hello.'],
      ['p2', { doing: 'doze' }, '음냐…. 다 켰어요….', 'Mm… all lit…'],
      ['p3', { doing: 'lamp' }, '톡. …안녕, 등불아.', 'Click. …Good evening, lamp.'],
      ['p4', { doing: 'polish' }, '호오. …쓱쓱.', 'Haah. …Rub, rub.'],
      ['p5', { sky: 'stars' }, '발밑, 여기 밝아요.', "Mind your step. It's light over here."],
      ['p6', { sky: 'dusk' }, '하암. …좋은 아침이에요.', 'Haaah. …Good morning.'],
      ['p7', { sky: 'stars' }, '…오늘 별 많네요.', '…So many stars tonight.'],
      ['p8', { doing: 'snuff' }, '이제 자러 가요…. 좋은 하루요.', "I'm off to bed… Have a nice day."],
      ['p9', { warm: 'friend' }, '…왔다. 불 하나 더 켤까요.', "…There you are. Shall I light one more?"],
      ['p10', { fact: 'cat' }, '{cat:이}도 잘 자죠?', 'Is {cat} sleeping well?'],
      ['p11', { doing: 'picnic' }, '…돗자리다. 폭신하겠다.', '…A mat. It looks so soft.'],
      ['p12', { doing: 'picnic', sky: ['dusk', 'stars'] }, '거기, 작은 등불. 잘 켰네요.', "That little lantern of yours. Nicely lit."],
    ],
  };
  const PARTING = {
    sopo: [['b1', '그럼 저는 이쪽으로! …아니, 저쪽으로!', "I'm off this way, then! …No, that way!"], ['b2', '또 봐요! 아마 금방요. 한 바퀴 돌면 여기더라고요!', "See you! Quite soon, I expect. It's a round trip!"], ['b3', '좋은 소식만 만나요!', 'May you meet with nothing but good news!']],
    byeol: [['b1', '…잘 가요. 길은 밝아요.', '…Goodbye. The path is lit.'], ['b2', '또 봐요. 저는 조금만 더… 하암.', "See you. I'll just stay a little… haaah."], ['b3', '좋은 꿈…. 아, 아직 안 자요? 그럼 나중에요.', "Sweet dreams… Oh, not yet? Later, then."]],
  };

  H.folkWords = H.folkWords || { LINES: {}, PASSING: {}, PARTING: {} };
  Object.assign(H.folkWords.LINES, { sopo: SOPO, byeol: BYEOL }); Object.assign(H.folkWords.PASSING, PASSING); Object.assign(H.folkWords.PARTING, PARTING);
})(window.Hall = window.Hall || {});
