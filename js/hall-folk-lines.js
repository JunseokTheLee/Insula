// Hall.folkLines — what the people of the village say (2026-12-28), Korean and
// English side by side. The agreement is js/hall-folk-plan.js. Needs hall-core.js
// and hall-folk-plan.js, and hall-folk-lines2.js and hall-folk-lines3.js before it, where the words of
// Sopo, Byeol, Mulgyeol and Dori are (js/hall-picnic-plan.js); hall-cat-plan.js, hall-cat-ways.js and hall-garden-ui.js
// (names of cats, tricks, plants) are asked for when a line needs them.
//
//   pick({ who, one, sky, mind, seed, room, colors, last }) -> line       the line for this moment
//        one: a One of Hall.folk, or null · sky: the kind of Hall.sky.at() · mind: Hall.folkData.mind, or null · seed: 0 … 1
//        room: 'main' | 'artist' | 'garden' | 'village' · colors: ['#rrggbb'] of the picture it stands before (optional)
//        next: the kind of sky that comes after this one (optional)
//        last: the line before, in the same talk: the next one is about something else if there is anything else
//   pass({ who, one, sky, mind, room, seed }) -> line | null      in passing; once per person and visit
//   bye(who, seed) -> line                                 over its head when we part
//   heard(who, line, answer)     tell me what has been said, so that it is not said again in this visit, whatever the database answers
//   values({ one, mind, colors }) -> what fill() puts in · fill(text, values) -> text or null · word(pair) -> in the page's language
//   work(line, { one, mind }) -> { id, title } | null      the picture the line speaks of: 'here' (before us) | 'flower' (where I left one)
//   told: { question: answer } as in the plan. A line that comes back to an answer waits for another visit
//   ALL, PASS, BYE      every line, for trying them out
//
// A LINE  { key, who, at, say: [ko, en], ask, do, work }. Within `at` everything must be true:
//   doing · sky · room   one of them (a word or a list); doing 'picnic': somebody has spread a mat near it (one.picnic), whatever else it does · warm: at least so well · first: we have never met
//   fact     all of: 'cat' 'nocat' 'nature:shy' 'trick' 'walked' · 'growing' (my last plant is not grown yet) 'plant' (it is) 'many'
//            'pots' · 'flower' · 'home' 'home:village' 'home:atelier' · 'guest' 'member' 'fresh' · 'again' (we have talked on another day)
//            'made' 'made:box' … (js/hall-workshop-plan.js, THINGS: what I have made in the workshop, as Hall.workshopData knows it)
//            'mail:letter' 'mail:present' 'mail:flower' (something waits for me: Facts.mail; told first of all, and once a visit) · 'next:rain' … (what the sky does next)
//   told     [question, answer]
// Its key is what is remembered: never changed, never used for something else. Small letters and digits only.
//
// HOW THEY SPEAK. Saesun is warm and easily carried away, and calls plants by name as one calls people. Yeobaek says little,
// until it is about pictures. Salgu is ignored by every cat and could not be happier. Bopul makes things, drops things, looks for the pencil behind its ear, and is
// delighted with whatever anybody else has made; never sells, never names a price. Short; nobody explains or advertises.
//
// NEVER   reproach, hurry, hurt or pity · another member · points, tasks, favours, presents, "come back tomorrow" · he or she
//         · an opinion of a picture, or what its artist meant by it: colours, air and what one feels are all there is
//         · anything that need not be true: a picture may be a photograph, a plant a sprout, a cat somebody else's
"use strict";
(function (H) {
  const ko = () => window.CURRENT_LANG === 'ko', word = pair => (pair ? pair[ko() ? 0 : 1] : '');
  // [answer key, what I say, what they say to that, how they look saying it]
  const A = (key, text, back, how) => Object.freeze({ key, text, back, do: how || 'nod' });

  // key, at, Korean, English, the rest
  const SAESUN = [
    ['hello', { first: true }, '어, 새 얼굴이다! 저는 새순이에요. 여기 풀이랑 꽃이랑 다 제 친구예요.', "Oh, a new face! I'm Saesun. Everything green around here is a friend of mine.", { do: 'greet', ask: [
      A('glad', ['반가워요', 'Nice to meet you'], ['저도요! 방금 저 꽃도 고개를 끄덕였어요. 바람 때문이라고요? 에이.', 'You too! That flower just nodded at you. The wind? Oh, come on.'], 'glad'),
      A('friends', ['꽃이 친구예요?', 'Friends with flowers?'], ['그럼요. 비밀을 얼마나 잘 지켜 주는데요.', 'Of course. Nobody keeps a secret like they do.'], 'nod')] }],

    ['water1', { doing: 'water' }, '천천히 드세요, 천천히. …아, 지금 이분한테 한 말이에요.', "Slowly now, don't gulp. …Oh, I was talking to this one here.", { do: 'laugh' }],
    ['water2', { doing: 'water' }, '목마르면 말을 하지, 정말. 식물들은 참을성이 너무 많아요.', 'You could have said you were thirsty! Honestly, plants are far too polite.'],
    ['water3', { doing: 'water' }, '또르르, 하는 소리 들려요? 물소리랑 파도 소리 중에 뭐가 더 좋아요?', 'Hear that? Drip, drip, drip. Which do you like better, this or the waves?', { ask: [
      A('water', ['물소리요', 'This'], ['그럼 한 번 더 들려줄게요. 또르르르. 앙코르예요.', "Then here's an encore. Drip, drip, drrrip."], 'show'),
      A('waves', ['파도 소리요', 'The waves'], ['파도는 바다가 물 주는 소리래요. 모래한테요.', "That's the sea doing its watering, you know. It does the sand."], 'think')] }],
    ['water4', { doing: 'water' }, '{that} 차례예요. 줄 서서 기다렸거든요. 새치기도 안 하고요.', "It's the {that}'s turn. It waited in line and everything."],
    ['prune1', { doing: 'prune' }, '싹둑. 어머, 인물이 확 사네. 거울 보여 드리고 싶다.', 'Snip. Well, look at you! I wish I had a mirror to hold up.', { do: 'glad' }],
    ['prune2', { doing: 'prune' }, '조금만 자를게요, 조금만. …미용실에서도 다 이렇게 말하죠?', "Just a little off the ends. …That's what they always say, isn't it?", { do: 'laugh' }],
    ['prune3', { doing: 'prune' }, '한 발 물러나서 볼 때가 제일 떨려요. 삐뚤어졌으면 어떡하죠?', "Stepping back to look is the scary bit. What if it's crooked?", { do: 'think', ask: [
      A('crooked', ['삐뚤어도 예뻐요', 'Crooked is lovely too'], ['그쵸? 얘가 방금 그 말 듣고 가지를 쭉 폈어요.', "Isn't it? It heard you, by the way. It's standing taller."], 'glad'),
      A('straight', ['반듯한데요?', 'Looks straight to me'], ['휴. 그럼 제 고개가 삐뚤어졌나 봐요.', 'Phew. Then it must be my head that is crooked.'], 'laugh')] }],
    ['weed1', { doing: 'weed' }, '미안해, 미안해. 너도 살려고 나온 건데…. 저쪽에 다시 심어 줄게요, 이 아이.', "Sorry, little one. You only wanted some sun too… I'll find it a spot over there.", { do: 'moved' }],
    ['weed2', { doing: 'weed' }, '사람들이 얘를 잡초라고 부른대요. 아직 소개를 못 받은 것뿐인데요.', "People call this one a weed. I'd say we just haven't been introduced."],
    ['weed3', { doing: 'weed' }, '무릎에 흙 묻은 거요? 에헴, 이거 정원사 훈장이에요.', "The mud on my knees? Ahem. That's a gardener's medal.", { do: 'show' }],
    ['whisper1', { doing: 'whisper' }, '쉿, 지금 중요한 얘기 중이에요. …어제 본 구름 얘기요.', "Shh, we're in the middle of something important. …A cloud we saw yesterday."],
    ['whisper2', { doing: 'whisper' }, '얘가 방금 뭐라고 했게요? 비밀이래요. 아, 말하고 싶어서 발이 동동거려요.', "Guess what it just told me? It's a secret. Oh, my feet won't keep still.", { do: 'glad' }],
    ['whisper3', { doing: 'whisper' }, '{that:은는} 칭찬을 좋아해요. 한마디 해 볼래요?', 'The {that} here has a weakness for compliments. Care to try one?', { do: 'show', ask: [
      A('colour', ['색이 참 고와요', 'What a lovely colour'], ['봤어요? 잎이 파르르 떨렸어요!', 'Did you see that? Its leaves went all of a flutter!'], 'glad'),
      A('grow', ['쑥쑥 자라세요', 'May you grow tall'], ['존댓말까지! 오늘 얘 잠은 다 잤네요.', "So courteous! It won't sleep a wink tonight."], 'laugh')] }],

    ['rainy1', { doing: 'rainy' }, '비 온다! 비! 저 뛰어도 되죠? 벌써 뛰고 있지만요.', "It's raining! It's raining! May I jump about? I already am.", { do: 'glad' }],
    ['rainy2', { sky: 'rain' }, '우산이요? 에이, 꽃들도 안 쓰는데요.', "An umbrella? The flowers aren't using one either."],
    ['rainy3', { sky: 'rain' }, '비 오는 날 좋아해요?', 'Do you like rainy days?', { ask: [
      A('yes', ['좋아해요', 'I do'], ['역시! 우리 같은 과네요. 식물 과.', "I knew it! We're the same family, then. The plant family."], 'glad'),
      A('sunny', ['맑은 날이 더 좋아요', 'I prefer sunshine'], ['맑은 날도 최고죠. 그래야 비가 더 반갑거든요.', 'Sunshine is splendid too. It makes the rain such a nice surprise.'], 'nod')] }],
    ['rain4', { sky: 'rain' }, '비 올 때 흙냄새 맡아 봤어요? 뿌리들은 이걸 밥 냄새라고 불러요.', "Smell the earth? To the roots, that's dinner being served."],
    ['rain5', { sky: 'rain' }, '해가 떴는데 비가 오잖아요. 하늘도 가끔 둘 다 하고 싶은 날이 있나 봐요.', "Sun and rain at once. Some days even the sky can't decide on just one thing."],
    ['bow1', { sky: 'bow' }, '무지개다! 수국 여러분, 저기 봐요! 친척 오셨어요!', 'A rainbow! Hydrangeas, look up! Your relatives are here!', { do: 'show' }],
    ['petal1', { sky: 'petals' }, '떨어지는 게 아니에요. 여행 가는 거예요. 짐도 없이, 홀가분하게.', "They aren't falling, you know. They're off travelling, with no luggage at all."],
    ['petal2', { sky: 'petals' }, '손바닥을 펴고 가만히 있어 봐요. 꽃잎이 쉬었다 가도 되는 줄 알거든요.', 'Hold your palm out and keep still. They take it for a place to rest.', { do: 'show' }],
    ['dusk1', { sky: 'dusk' }, '해님, 오늘도 수고하셨어요. 이렇게 인사해 두면 내일도 기분 좋게 온대요.', 'Good work today, sun. Say thank you and it comes back in a good mood.', { do: 'wave' }],
    ['dusk2', { sky: 'dusk' }, '노을이 지면 하얀 꽃도 분홍이 돼요. 다들 좋은 소식 들은 것 같죠?', 'At sunset even the white ones turn pink. As if they had all heard good news.'],
    ['stars1', { sky: 'stars' }, '꽃들 재우는 중이에요. 우리 작은 소리로 말해요.', "I'm putting the flowers to bed. Let's keep our voices down."],
    ['stars2', { sky: 'stars' }, '별한테도 누가 물을 줄까요? 저렇게 반짝반짝한 걸 보면요.', 'Do you think somebody waters the stars? They do look very fresh.', { do: 'think' }],
    ['dawn1', { sky: 'dawn' }, '이슬이 먼저 다녀갔네요. 제 일을 반은 해 놨어요.', 'The dew was here before me. Half my work is done already.', { do: 'glad' }],
    ['clear1', { sky: 'clear' }, '오늘 햇볕이 아주 맛있대요. 잎들이 서로 앞자리에 앉겠다고 난리예요.', "The sunshine is delicious today, I'm told. All the leaves want front-row seats."],

    ['sit1', { doing: 'sit' }, '이 벤치도 옛날엔 나무였대요. 그래서 앉을 때 인사해요. 실례합니다, 하고.', 'This bench used to be a tree. So I always say "excuse me" before I sit down.'],
    ['stretch1', { doing: 'stretch' }, '키 크는 중이에요. 식물들한테 배웠어요. 햇볕 쪽으로, 쭈욱.', "I'm growing. The plants taught me how. Toward the sun, and streeetch.", { do: 'laugh' }],
    ['village1', { room: 'village' }, '돌담 틈에 풀 난 거 봤어요? 제일 좋은 자리를 골랐더라고요. 바람 안 맞고, 구경은 다 하고.', 'Seen the grass in the cracks of that stone wall? Best spot in the village. No wind, and a view of everybody.', { do: 'show' }],
    ['village2', { room: 'village' }, '이 동네는 집마다 마당 냄새가 달라요. 저는 눈 감고도 찾아갈 수 있어요. 아마도요.', "Every yard here smells different. I could find my way with my eyes shut. Probably."],
    ['garden1', { room: 'garden' }, '바닷바람은 조금 짜거든요. 여기 아이들은 그 간이 딱 맞대요.', 'The wind off the sea is a little salty. My lot here say the seasoning is just right.'],
    ['garden2', { room: 'garden' }, '까만 돌은 햇볕을 오래 안고 있어요. 그래서 꽃들이 그 옆에 꼭 붙어 자나 봐요.', 'Black stones hold on to the sun. That must be why the flowers cuddle up to them.'],

    ['growing1', { fact: 'growing' }, '키우고 있는 그 아이요, 뭐가 될지 저도 몰라요. 물어봤는데 웃기만 해요.', "That little one of yours? I've no idea what it will be. I asked, and it only rustled at me.", { do: 'shrug' }],
    ['growing2', { fact: 'growing' }, '키우는 아이가 안부 전해 달래요. 이파리로 이렇게, 팔랑팔랑.', 'Your little one says hello. With a leaf, like so: flap, flap.', { do: 'wave' }],
    ['plant1', { fact: 'plant' }, '{plant:이가} 물 받던 날 얘기를 자꾸 해요. 저는 이제 다 외웠어요.', 'Your {plant} keeps telling me about the day you watered it. I know the story by heart.', { do: 'laugh' }],
    ['plant2', { fact: 'plant' }, '{plant:은는} 어떤 성격 같아요? 키운 사람이 제일 잘 알잖아요.', "What's your {plant} like, would you say? You raised it, you'd know.", { ask: [
      A('quiet', ['조용한 편이에요', 'The quiet type'], ['맞아요. 말없이 할 건 다 하는 아이예요.', 'Yes! Never says a word and gets everything done.'], 'nod'),
      A('cheeky', ['장난꾸러기예요', 'A little rascal'], ['역시! 어쩐지 지나갈 때마다 제 소매를 잡더라고요.', "I knew it! It grabs my sleeve every time I walk past."], 'laugh')] }],
    ['plant3', { fact: 'plant' }, '식물도 아는 발소리가 있대요. {plant:은는} 벌써 이쪽으로 살짝 기울었을걸요.', "Plants know a footstep when they've heard it before. Your {plant} will be leaning this way already."],
    ['many1', { fact: 'many' }, '이제 정원에 아는 얼굴이 많죠? 산책하면 인사하느라 바쁘겠어요.', "You know so many of them by now. Going for a stroll must be one hello after another."],
    ['pots1', { fact: 'pots' }, '화분에 담아 둔 아이들은 이사가 참 쉬워요. 흙 한 줌이면 짐 싸기 끝이잖아요.', 'Moving house is easy for the ones in pots. A handful of earth, and they are packed.'],
    ['homev', { fact: 'home:village' }, '마을 집 앞을 지나왔는데요, 흙이 푹 잔 냄새가 났어요. 좋은 뜰이에요.', 'I came past your house in the village. The earth there smells as if it had slept well.'],
    ['homea', { fact: 'home:atelier' }, '아뜰리에 창으로 바다가 보이죠? 저라면 창틀에 앉은 햇볕한테 이름부터 지어 줬을 거예요.', "You can see the sea from your atelier, can't you? I'd have given the sunbeam on the sill a name by now."],
    ['flower1', { fact: 'flower' }, '{work} 앞에 꽃을 놓았다면서요? 그 꽃, 전시장에서 제일 좋은 자리를 얻었네요.', 'So you left a flower for {work}? That flower got the best seat in the hall.', { work: 'flower', do: 'glad' }],
    ['cat1', { fact: 'cat' }, '{cat:이}는 꽃밭에 들어가도 돼요. 뒹굴지만 않으면… 아니다, 뒹굴어도 돼요.', "{cat} may go into the flower bed. As long as there's no rolling… oh, never mind, roll away."],
    ['cat2', { fact: 'walked' }, '{cat:이}랑 산책했죠? 꽃들이 다 봤대요. 꼬리가 깃발 같았다고요.', 'You took {cat} for a walk, I hear. The flowers saw it all. Tail like a flag, they said.', { do: 'laugh' }],
    ['guest1', { fact: 'guest' }, '구경 온 거예요? 꽃들이 벌써 소문냈어요. 발소리 좋은 사람이 왔다고요.', 'Just looking around? The flowers have been gossiping. Somebody with a nice footstep, they said.', { do: 'greet' }],
    ['fresh1', { fact: 'fresh' }, '저도 처음엔 꽃 이름을 하나도 몰라서 전부 "저기요" 하고 불렀어요. 그래도 다 돌아봐 줬어요.', "When I was new here I didn't know a single flower's name. I called them all \"excuse me\". They were very nice about it."],
    ['again1', { fact: 'again' }, '또 만났다! 어쩐지 오늘 꽃들이 유난히 들썩이더라니.', "It's you! I wondered why the flowers were so fidgety today.", { do: 'glad' }],

    ['friend1', { warm: 'friend' }, '이제 발소리만 들어도 알아요. 사뿐, 사뿐, 멈칫. 꽃 보느라 멈칫.', 'I know your footsteps by now. Tap, tap, pause. The pause is you looking at a flower.', { do: 'laugh' }],
    ['friend2', { warm: 'friend' }, '비밀 하나 말해 줄까요? 저 해바라기한테 말 걸 땐 조금 떨려요. 키가 너무 커서요.', 'Can I tell you a secret? Sunflowers make me nervous. They are so tall.', { do: 'think' }],
    ['close1', { warm: 'close' }, '새싹이 올라오면 누구한테 제일 먼저 말해 주고 싶은지 알아요? 여기 이 사람이요.', 'Whenever something new comes up, guess who I want to tell first? The one standing right here.', { do: 'moved' }],
    ['close2', { warm: 'close' }, '우리 사이에 인사는 생략…은 무슨. 안녕하세요! 반가워요! 와, 진짜 반갑다!', "We know each other well enough to skip the hellos… No we don't. Hello! Hello! So good to see you!", { do: 'greet' }],

    ['season', {}, '무슨 계절이 제일 좋아요? 저는 못 골라서 일 년 내내 고민 중이에요.', "Which season do you like best? I can't choose. I've been thinking about it all year.", { ask: [
      A('spring', ['봄이요', 'Spring'], ['봄! 싹들이 "내가 먼저!" 하고 밀치는 계절이죠.', 'Spring! When all the shoots are pushing to be first.'], 'glad'),
      A('autumn', ['가을이요', 'Autumn'], ['가을! 나무들이 옷 갈아입는 거 모른 척해 주는 계절이죠.', 'Autumn! When we politely look away while the trees get changed.'], 'laugh')] }],
    ['scent', {}, '꽃 향기랑 풀 향기 중에 하나만 주머니에 넣는다면요?', 'If you could put just one in your pocket, the smell of flowers or the smell of grass?', { do: 'think', ask: [
      A('flower', ['꽃 향기요', 'Flowers'], ['주머니에 벌이 따라올 텐데, 괜찮죠? 친절한 벌이에요.', "A bee might come with it. Don't worry, a friendly one."], 'laugh'),
      A('grass', ['풀 향기요', 'Grass'], ['저도요. 방금 막 누웠다 일어난 냄새잖아요.', "Me too. It smells of having just been lying down."], 'glad')] }],
    ['moss', {}, '어제 이끼한테 이름을 지어 줬어요. 폭신이요. 어때요?', 'I gave the moss a name yesterday. Cushion. What do you think?', { ask: [
      A('fits', ['딱이에요', 'Perfect'], ['폭신이가 들으면 더 폭신해지겠어요!', 'Cushion will be even softer when it hears that!'], 'glad'),
      A('need', ['이끼도 이름이 있어요?', 'Moss has a name?'], ['그럼요. 부르면 대답을 안 해서 그렇지, 다 듣고 있어요.', "Of course. It doesn't answer when you call, but it's listening."], 'nod')] }],
    ['talkto', {}, '식물한테 말 걸어 본 적 있어요?', 'Have you ever talked to a plant?', { ask: [
      A('yes', ['있어요', 'I have'], ['그럴 줄 알았어요. 식물들 사이에서 벌써 유명해요.', "I thought so. You're quite well known among them."], 'glad'),
      A('shy', ['조금 쑥스러워요', "I'd feel a bit silly"], ['처음엔 다 그래요. "안녕"만 해도 돼요. 듣는 건 걔들이 전문이거든요.', "Everybody does at first. A \"hello\" will do. They're experts at listening."], 'nod')] }],
    ['any1', {}, '오늘 지렁이 선생님을 만났어요. 땅속 일은 그분이 다 하세요. 저는 심부름꾼이고요.', "I met the earthworm today. That's who really runs this place. I just carry things.", { do: 'laugh' }],
    ['any2', {}, '귤꽃 냄새 맡아 본 적 있어요? 귤이 되기 전부터 벌써 달콤해요. 성격이 급한가 봐요.', "Ever smelled tangerine blossom? Sweet long before there's any fruit. No patience at all."],
    ['any3', {}, '신발 속에서 콩이 나왔어요. 하마터면 발가락에서 콩나무가 자랄 뻔했어요.', 'I found a bean in my shoe. One more day and I would have had a beanstalk for a toe.', { do: 'laugh' }],
    ['any4', {}, '저는 천천히 크는 아이들이 좋아요. 들려줄 이야기가 길잖아요.', 'I like the slow growers. They have the longest stories.'],

    ['trainyes', { told: ['rainy3', 'yes'], sky: 'rain' }, '비 오는 날이 좋다고 했죠? 봐요, 하늘이 다 듣고 있었어요.', 'You said you like rainy days. See? The sky was listening.', { do: 'show' }],
    ['tsunny', { told: ['rainy3', 'sunny'], sky: 'clear' }, '맑은 날이 더 좋다고 했잖아요. 오늘 하늘은 완전히 우리 편이네요.', 'You said you prefer sunshine. Today the sky is entirely on your side.', { do: 'glad' }],
    ['tspring', { told: ['season', 'spring'] }, '봄이 제일 좋다던 말, 새싹들한테 전했어요. 다들 어깨가 으쓱해졌어요. 어깨가 있다면요.', 'I told the shoots that spring is your favourite. They all stood up straighter. As far as shoots can.', { do: 'laugh' }],
    ['tautumn', { told: ['season', 'autumn'] }, '가을이 좋다고 했죠? 단풍 들 생각에 벌써 두근거리는 나무가 있어요. 누군지는 비밀이에요.', "Autumn is your favourite, you said. There's a tree that is already excited about its red leaves. I won't say which.", { do: 'glad' }],
    ['tquiet', { told: ['plant2', 'quiet'] }, '조용한 편이라던 그 아이요, 어제는 바람이랑 한참 수다를 떨던데요?', 'The one you called the quiet type? It was chatting away with the wind yesterday.', { do: 'laugh' }],
    ['tcheeky', { told: ['plant2', 'cheeky'] }, '장난꾸러기라던 그 아이, 오늘은 제 머리에 이슬을 떨어뜨렸어요. 정확하게요.', 'That little rascal of yours dropped dew on my head today. Perfect aim.', { do: 'laugh' }],
    ['tgrass', { told: ['scent', 'grass'] }, '풀 향기를 좋아한다고 했죠? 지금 이 바람, 한 주머니 담아 가도 돼요.', "You're the one who likes the smell of grass. Help yourself, this breeze is full of it.", { do: 'show' }],
    ['tflower', { told: ['scent', 'flower'] }, '꽃 향기를 고른 사람한테만 알려 주는 건데요, 꽃은 눈을 감고 맡으면 색까지 나요.', 'Only for people who chose the smell of flowers: shut your eyes, and you can smell the colour too.'],
  ];

  const YEOBAEK = [
    ['hello', { first: true }, '…아. 어서 오세요. 여백이에요. 여기 벽을 돌봐요.', "…Ah. Welcome. I'm Yeobaek. I look after the walls.", { do: 'greet', ask: [
      A('walls', ['그림이 아니고요?', 'Not the pictures?'], ['그림은 그림이 알아서 해요. 저는 그 둘레의 조용한 데를 맡아요.', 'The pictures manage by themselves. I take care of the quiet around them.'], 'think'),
      A('glad', ['반가워요', 'Nice to meet you'], ['네. …저도요. 이 정도면 길게 말한 거예요.', "Yes. …You too. That was a long speech, for me."], 'nod')] }],

    ['view1', { doing: 'view' }, '잠깐만요. 지금 눈이 산책 중이에요. 이쪽 구석에서 출발해서 저쪽 끝까지 갔다가, 마음에 드는 색 앞에서 한참 쉬었다가 와요. 서두르지만 않으면 돌아오는 길에 못 본 게 또 보여요.', "One moment. My eyes are out for a walk. They start in this corner, wander to the far side, and sit down for a while by a colour they like. If nobody hurries them, they see something new on the way back."],
    ['view2', { doing: 'view' }, '한 걸음 앞에서는 색이 보이고, 두 걸음 물러나면 공기가 보여요. 저는 그 사이가 좋아서 왔다 갔다 해요. 신발이 제일 먼저 닳는 일이에요.', "One step closer and you see colours. Two steps back and you see the air. I like it in between, so I go back and forth all day. It's very hard on the shoes.", { do: 'think' }],
    ['view3', { doing: 'view' }, '여기 {color:이가} 아까부터 저를 불러요. 큰 소리는 아니고, 옆자리를 톡톡 두드리는 정도로요. 그래서 자꾸 이 앞에 서 있게 돼요.', 'The {color} in this one keeps calling me. Not loudly. More like somebody patting the seat beside them. So here I am again.', { work: 'here' }],
    ['view4', { doing: 'view' }, '{work}. …제목을 먼저 읽어요, 그림을 먼저 봐요?', '{work}. …Do you read the title first, or look at the picture first?', { work: 'here', ask: [
      A('title', ['제목 먼저요', 'The title'], ['저는 제목을 손으로 가리고 보다가, 천천히 손을 떼요. 그림이 자기소개를 하는 것 같아서 그 순간이 좋아요.', 'I cover the title with my hand, look, and then slowly take the hand away. It feels like being introduced. I love that moment.'], 'show'),
      A('picture', ['그림 먼저요', 'The picture'], ['저도요. 제목은 나중에 와서 옆에 앉으면 돼요.', 'So do I. The title can come later and sit down beside us.'], 'nod')] }],
    ['view5', { doing: 'view' }, '이 앞에 서면 발소리가 작아져요. 그림이 시킨 것도 아닌데, 방 안의 소리가 조금씩 이쪽으로 기울어요. 저는 그걸 듣고 있었어요. 네, 조용한 걸요.', "Footsteps get softer here. The picture never asked for it, but every sound in the room leans this way a little. I was listening to that. Yes. To the quiet."],
    ['view6', { doing: 'view' }, '이 그림에서 냄새가 난다면, 무슨 냄새일까요?', 'If this picture had a smell, what would it be?', { do: 'think', ask: [
      A('sea', ['바다 냄새요', 'The sea'], ['…방금 파도 소리까지 들렸어요. 창문은 닫혀 있는데.', '…Now I can hear waves as well. And the windows are shut.'], 'moved'),
      A('bread', ['갓 구운 빵이요', 'Fresh bread'], ['…이제 그렇게밖에 안 보여요. 큰일이네. 배고파요.', "…Now I can't see anything else. Oh dear. I'm hungry."], 'laugh')] }],
    ['view7', { doing: 'view' }, '{color:은는} 멀리서 먼저 도착해요. 저는 문 앞에서 벌써 만났어요. 가까이 오니까 옆에 있던 색들도 하나씩 인사를 하네요. 이러니 제가 못 떠나죠.', 'The {color} reaches you first. I met it back at the door. Then you come closer, and the colours beside it say hello one by one. You see why I never get anywhere.', { work: 'here' }],
    ['straight1', { doing: 'straighten' }, '머리카락 한 올만큼 기울었어요. …지금은 반 올.', "It was off by a hair. …Half a hair, now."],
    ['straight2', { doing: 'straighten' }, '이제 반듯해요. 수평선한테 가서 견줘 봐도 돼요.', 'There. Level. You may compare it with the horizon.', { do: 'nod' }],
    ['straight3', { doing: 'straighten' }, '…반듯해요?', '…Is it straight?', { ask: [
      A('yes', ['네, 딱 좋아요', 'Just right'], ['…감사합니다. 오늘은 잘 자겠어요.', '…Thank you. I shall sleep well tonight.'], 'moved'),
      A('bit', ['오른쪽이 살짝…', 'The right side, a touch…'], ['…보는 눈이 있네요. 큰일이에요, 이제 어디 가든 액자부터 보일 거예요.', "…You have the eye. Careful, from now on it will be frames first, wherever you go."], 'glad')] }],
    ['dust1', { doing: 'dust' }, '그림은 안 건드려요. 먼지만 모셔 가요.', 'I never touch the picture. I only see the dust out.'],
    ['dust2', { doing: 'dust' }, '먼지도 그림을 보러 와요. 눌러앉는 게 문제죠.', 'Dust comes to see the pictures too. It just never knows when to leave.', { do: 'shrug' }],
    ['note1', { doing: 'note' }, '벽에 든 빛을 적고 있어요. 오늘은… 왼쪽이 조금 노래요.', "I'm writing down the light on the wall. Today… a little yellow on the left."],
    ['note2', { doing: 'note' }, '수첩에서 제일 마음에 드는 쪽은 아무것도 안 쓴 쪽이에요. …제 이름이 그래서요.', 'My favourite page in here is an empty one. …My name means just that.', { do: 'show' }],
    ['note3', { doing: 'note' }, '방금 뭐라고 적었게요?', 'Guess what I just wrote down?', { ask: [
      A('light', ['빛 이야기요', 'Something about the light'], ['…어떻게 알았죠.', '…How did you know.'], 'think'),
      A('lunch', ['점심 메뉴요', "What's for lunch"], ['…비밀로 해 주세요.', '…Please keep that between us.'], 'laugh')] }],
    ['sea1', { doing: 'sea' }, '쉬는 거 아니에요. 여기서 제일 큰 그림을 보는 중이에요.', "I'm not taking a break. I'm looking at the largest picture we have.", { do: 'laugh' }],
    ['sea2', { doing: 'sea' }, '수평선은 오늘도 반듯해요. 저건 제가 안 고쳐도 돼요.', "The horizon is straight again today. One thing I needn't fix."],
    ['sea3', { doing: 'sea' }, '창문은 액자랑 똑같이 생겼는데, 안에 든 그림이 하루 종일 바뀌어요. 방금 그 파도는 벌써 없고, 지금 이 파도도 곧 없어요. 그래서 자꾸 서 있게 돼요.', "A window is just a frame, except that the picture never stays the same. The wave you just saw is gone, and this one will be too in a moment. So one keeps on standing here."],

    ['rain1', { sky: 'rain' }, '비가 창을 칠하네요. …번지는 건 비가 제일 잘해요.', 'The rain is painting the windows. …Nobody does a wash quite like it.'],
    ['petal1', { sky: 'petals' }, '꽃잎이 창에 붙었다 갔어요. 관람객이에요. 짧게 보고 가는.', 'A petal stopped at the window just now. A visitor. The brief kind.'],
    ['bow1', { sky: 'bow' }, '무지개는 액자에 안 들어가요. …재 봤어요.', "A rainbow won't fit into a frame. …I measured.", { do: 'shrug' }],
    ['dusk1', { sky: 'dusk' }, '지금 벽 색이 좋아요. 말 걸지 마세요. …아니, 걸어도 돼요. 같이 봐요.', "I like the colour of the wall just now. Don't talk to me. …No, do. Let's look at it together."],
    ['stars1', { sky: 'stars' }, '밤에는 그림 속 어두운 데가 조금 더 깊어져요. 가만히 들여다보면, 저쪽에서도 이쪽을 들여다보는 것 같아요. 무섭진 않아요. 서로 궁금한 거니까.', "At night the dark parts of a picture go a little deeper. Look into them long enough and it feels as if something were looking back. Not in a frightening way. It's just curious, like us."],
    ['dawn1', { sky: 'dawn' }, '아침 빛은 그림을 깨우지 않아요. 옆에 가만히 앉아요. …그게 좋아서 일찍 나와요.', "Morning light doesn't wake the pictures. It sits down next to them. …That's why I come in early."],
    ['clear1', { sky: 'clear' }, '빛이 좋네요. …오늘은 이 말이면 충분해요.', 'Good light. …That will do for today.', { do: 'nod' }],

    ['sit1', { doing: 'sit' }, '앉아서 보면 그림이 키가 커져요. …작은 그림한테 가끔 이렇게 해 줘요.', "Sit down, and the pictures grow taller. …I do it for the small ones sometimes."],
    ['stretch1', { doing: 'stretch' }, '그림을 오래 보면 몸이 액자 모양이 돼요. …이렇게 한 번 펴 줘야 다시 동그래져요.', "Look at pictures long enough and you turn into a frame. …One good stretch and I'm round again."],
    ['artist1', { room: 'artist' }, '한 사람의 방이에요. 저는 여기서 그림들끼리 닮은 데를 찾아요. 이쪽 색이 저쪽 구석에 가서 인사를 하기도 하고, 비어 있는 데끼리 눈짓을 하기도 하고. 찾다 보면 저녁이에요. …너무 길었네요.', "This is one person's room. I like to look for family resemblances. A colour from over here turns up in a corner over there, and the empty places nod to one another. Then suddenly it's evening. …I've been going on."],
    ['artist2', { room: 'artist' }, '방마다 공기가 달라요. 문턱에서 한 번 멈춰 보세요. 거기서부터 달라져요.', 'Every room has its own air. Stop in the doorway once. That is where it changes.'],
    ['main1', { room: 'main' }, '메인 룸은 그림들이 처음 만나는 자리예요. 서로 어색할까 봐 간격을 넉넉히 뒀어요.', 'In the main room the pictures meet for the first time. I left them plenty of space, in case they were shy.'],
    ['main2', { room: 'main' }, '저기 벽이 비었죠. 실수 아니에요. 그림이 숨 쉬는 자리예요.', "See that bare bit of wall? Not a mistake. That's where the pictures breathe.", { do: 'show' }],

    ['flower1', { fact: 'flower' }, '{work} 앞에 꽃을 두었죠. 지나가다가 저도 한참 서 있었어요. 그림이랑 꽃이 서로 다른 말을 하는데, 이상하게 대화가 되더라고요.', 'You left a flower before {work}. I stood there for quite a while. A picture and a flower speak two different languages, and yet they were having a conversation.', { work: 'flower', do: 'moved' }],
    ['flower2', { fact: 'flower' }, '꽃을 받은 그림은 어깨를 편 것처럼 보여요. …그림에 어깨가 있다면요.', 'A picture that has been given a flower looks as if it had straightened its shoulders. …If pictures had any.'],
    ['cat1', { fact: 'cat' }, '{cat:이}는 그림을 볼 때 어디부터 볼까요. …고양이들은 구석을 참 잘 찾아요. 배우고 싶어요.', 'I wonder where {cat} looks first, before a picture. …Cats are so good at finding corners. I could learn from that.', { do: 'think' }],
    ['cat2', { fact: 'walked' }, '{cat:이}랑 걷는 걸 봤어요. …한 사람은 뚜벅뚜벅, 한 마리는 소리가 없더군요. 좋은 이중주였어요.', 'I saw you walking with {cat}. …One of you went tap, tap, the other made no sound at all. A lovely duet.'],
    ['plant1', { fact: 'plant' }, '정원에 {plant:이가} 있죠. …그림도 비슷해요. 물 대신 시간을 주면 자라요.', 'You have a {plant} in the garden. …Pictures are a bit like that. Give them time instead of water, and they grow.'],
    ['growing1', { fact: 'growing' }, '정원에서 뭔가 키운다면서요. 뭐가 될지 모르는 거, 좋네요. …빈 종이 같아서.', "You're growing something in the garden, I hear. And nobody knows what it will be. …Like a blank sheet. I like that."],
    ['homev', { fact: 'home:village' }, '마을에 집이 있죠. …집을 보면 저는 벽부터 봐요. 큐레이터는 어쩔 수 없어요.', "You have a house in the village. …I always look at the walls first. Curators can't help it.", { do: 'laugh' }],
    ['homea', { fact: 'home:atelier' }, '아뜰리에가 있죠. 벽에 뭐가 있는지는 말하지 마세요. …상상하는 중이에요.', "You have an atelier. Don't tell me what's on the walls. …I'm imagining it."],
    ['guest1', { fact: 'guest' }, '천천히 보세요. 여기 그림들은 시계를 안 차요.', "Take your time. None of the pictures here wears a watch."],
    ['fresh1', { fact: 'fresh' }, '다 안 봐도 돼요. 마음 가는 그림 하나만 보고 가도 좋은 날이에요. …저는 지금도 가끔 그래요.', "You needn't see everything. One picture that you take to makes it a good day. …I still have days like that.", { do: 'nod' }],
    ['again1', { fact: 'again' }, '또 왔네요. …좋네요.', "You're back. …Good."],

    ['friend1', { warm: 'friend' }, '기다린 건 아니고요. …그냥 문 쪽 벽을 자주 봤어요.', "I wasn't waiting. …I just happened to look at the wall by the door rather often.", { do: 'laugh' }],
    ['friend2', { warm: 'friend' }, '제가 오늘 말이 많죠. 이상하네. …편한가 봐요.', "I'm talking a lot today. Odd. …I must feel at ease."],
    ['close1', { warm: 'close' }, '오늘은 말 안 해도 돼요. 옆에 서 있으면 반은 말한 거니까.', "We needn't talk today. Standing here side by side, we've said half of it already.", { do: 'moved' }],
    ['close2', { warm: 'close' }, '빈 벽을 보면 뭘 걸까부터 생각했는데, 요즘은 거기 나란히 기대서 떠드는 생각을 해요. …떠드는 건 저겠죠. 그림 얘기면요.', "I used to see an empty wall and think what to hang there. These days I picture the two of us leaning on it and chattering. …Well, me chattering. If it's about pictures."],

    ['loud', {}, '조용한 그림이랑 시끄러운 그림, 어느 쪽이 좋아요?', 'Quiet pictures or loud ones, which do you like?', { ask: [
      A('quiet', ['조용한 쪽이요', 'Quiet ones'], ['그럼 구석에 오래 서 있겠네요. …저랑 자주 마주치겠어요.', "Then you'll be standing in corners a lot. …We'll be running into each other."], 'glad'),
      A('loud', ['시끄러운 쪽이요', 'Loud ones'], ['좋죠. 눈도 춤추는 날이 있어야 해요.', 'Good. Eyes need a dance now and then.'], 'nod')] }],
    ['blank', {}, '빈 종이를 보면 무슨 생각이 들어요?', 'What do you think of when you see a blank sheet of paper?', { do: 'think', ask: [
      A('draw', ['뭐든 그리고 싶어요', 'I want to draw on it'], ['…종이가 들었으면 두근거렸겠네요.', "…If the paper could hear that, its heart would be racing."], 'glad'),
      A('leave', ['그대로 두고 싶어요', "I'd leave it as it is"], ['…우리, 친해질 것 같아요.', '…I think we are going to be friends.'], 'moved')] }],
    ['near', {}, '그림은 가까이서 봐요, 멀리서 봐요?', 'Do you look at pictures from close up or from far away?', { ask: [
      A('near', ['코가 닿을 만큼이요', 'Nose to the canvas'], ['저도 그래요. 그러다 제 그림자한테 가려서 물러나요.', 'So do I. Until my own shadow gets in the way.'], 'laugh'),
      A('far', ['멀찍이서요', 'From well back'], ['멀리 서면 그림이 방이랑 같이 보이죠. 옆에 앉은 사람까지 풍경이 되고.', 'From back there you get the room as well. Even whoever is sitting there becomes part of it.'], 'nod')] }],
    ['inside', {}, '그림 속으로 들어갈 수 있다면 뭐부터 할래요?', 'If you could step into a picture, what would you do first?', { do: 'think', ask: [
      A('walk', ['끝까지 걸어가기', 'Walk to the very end'], ['저는 액자 뒤가 궁금해요. 거긴 아무도 안 그렸을 테니까요.', "I'd want to see behind the frame. Nobody will have painted that bit."], 'think'),
      A('sit', ['가만히 앉아 있기', 'Just sit there'], ['그럼 제가 앞을 지나가다 손을 흔들게요. …작게요.', "Then I'll wave when I walk past. …A small wave."], 'wave')] }],
    ['any1', {}, '“손대지 마세요”는 좀 쓸쓸한 말이에요. 그래서 저는 속으로 한 줄 더 붙여요. 눈으로는 실컷 만지세요.', '"Please do not touch" is a chilly sort of sentence. So I add a line in my head: with your eyes, as much as you like.'],
    ['any2', {}, '흰색도 여러 가지예요. 갓 접은 종이 흰색, 우유 흰색, 졸린 흰색. …이 벽은 우유예요.', 'There are many whites. Fresh paper white, milk white, sleepy white. …This wall is milk.', { do: 'show' }],
    ['any3', {}, '못 하나 박는 데 반나절 걸렸어요. …못 말고 저를 설득하느라요.', "It took me half a day to put in one nail. …The nail was fine. It was me who needed persuading."],
    ['any4', {}, '저는 크게 안 웃어요. 그림이 놀랄까 봐요. …속으로는 꽤 웃어요.', "I never laugh out loud. It might startle the pictures. …Inside I laugh quite a bit.", { do: 'laugh' }],
    ['any5', {}, '발뒤꿈치를 살짝 들고 보면 다른 그림이 돼요. 잠깐 키 큰 사람 눈을 빌리는 거예요. 무릎을 굽히면 아이 눈이고요. 저는 하루에 여러 사람이 돼요.', "Stand on tiptoe and it's a different picture. You borrow a tall person's eyes for a moment. Bend your knees and you have a child's. I'm several people a day."],
    ['any6', {}, '이름표 붙일 자리를 하루 종일 골랐어요. 그림이 말을 마치고, 숨을 한 번 고른 자리. 거기가 좋더라고요.', "I spent all day deciding where the label goes. The spot where the picture has finished speaking and taken one breath. That's the one."],

    ['ttitle', { told: ['view4', 'title'] }, '제목부터 읽는다고 했죠. 저도 어제 따라 해 봤어요. …그림이 이름을 불러 주길 기다린 것 같던데요.', 'You read the title first, you said. I tried it yesterday. …It was as if the picture had been waiting to be called by its name.', { do: 'show' }],
    ['tpicture', { told: ['view4', 'picture'] }, '그림부터 본다던 말이 생각나서, 오늘은 이름표를 한 번도 안 봤어요. …누가 누군지 모르겠지만 다 반가웠어요.', "I remembered that you look at the picture first. So today I haven't read a single label. …I've no idea who anybody is. Lovely to meet them all."],
    ['tlunch', { told: ['note3', 'lunch'] }, '오늘 수첩에는 그림 얘기만 적었어요. …점심은 두 줄뿐이에요.', 'Today I wrote about nothing but pictures. …And two lines about lunch.', { do: 'laugh' }],
    ['tloud', { told: ['loud', 'loud'] }, '시끄러운 그림이 좋다고 했죠. 오늘 큰 색 앞에 서 봤어요. …눈이 아직도 콧노래를 불러요.', 'You like the loud ones, you said. I stood before some big colours today. …My eyes are still humming.'],
    ['tquiet', { told: ['loud', 'quiet'] }, '조용한 쪽이 좋다고 했죠. …그래서 지금 이만큼만 말할게요.', "You like the quiet ones, you said. …So I'll leave it at this.", { do: 'nod' }],
    ['tdraw', { told: ['blank', 'draw'] }, '빈 종이를 보면 그리고 싶다고 했죠. 그 뒤로 제 수첩이 자꾸 이쪽을 봐요.', 'You said a blank sheet makes you want to draw. My notebook has been eyeing you ever since.', { do: 'laugh' }],
    ['tleave', { told: ['blank', 'leave'] }, '빈 종이는 그대로 두고 싶다고 했죠. …저, 그 말 수첩에 적으려다 말았어요. 비워 뒀어요.', "You'd leave a blank sheet as it is, you said. …I was going to write that down. Then I left the page empty.", { do: 'moved' }],
  ];

  const SALGU = [
    ['hello', { first: true }, '어, 안녕하세요! 살구예요. 고양이들을 돌보는… 아니, 고양이들이 봐주는 사람이에요.', "Oh, hello! I'm Salgu. I look after the cats. Well. The cats put up with me.", { do: 'greet', ask: [
      A('many', ['고양이가 많네요', 'So many cats'], ['그쵸! 다 저를 좋아해요. 티를 안 낼 뿐이에요.', "Aren't there? They all adore me. They just hide it very well."], 'glad'),
      A('listen', ['말을 잘 들어요?', 'Do they listen to you?'], ['전혀요! 그게 또 매력이에요.', "Not at all! That's the charm of it."], 'laugh')] }],

    ['call1', { doing: 'call' }, '야옹아! 이리 온! …네, 오늘도 한 마리도 안 왔어요. 완벽해요.', 'Here, kitty! Come here! …And not one of them came. Perfect, as always.', { do: 'shrug' }],
    ['call2', { doing: 'call' }, '방금 저쪽에서 귀가 움직였죠? 들었다는 뜻이에요. 안 온다는 뜻이기도 하고요.', 'Did you see that ear twitch? It means they heard me. It also means no.', { do: 'glad' }],
    ['call3', { doing: 'call' }, '어떻게 부르면 올까요?', 'How do you think I should call them?', { do: 'think', ask: [
      A('soft', ['아주 작게요', 'Very softly'], ['야옹아아…. 봤어요? 눈을 깜빡였어요! 대성공이에요!', 'Here, kitty… Did you see? A blink! What a triumph!'], 'glad'),
      A('dont', ['안 부르면 와요', "Don't, and they'll come"], ['천재예요? 저 지금 안 부르고 있어요. 이 무심한 등 보이죠?', "You're a genius. Look, I'm not calling anybody. See how much my back doesn't care?"], 'laugh')] }],
    ['call4', { doing: 'call' }, '손을 내밀고 있으면 바람이라도 와서 앉아요. 바람은 부르면 오더라고요.', "Hold your hand out long enough and at least the wind sits in it. The wind comes when I call."],
    ['toy1', { doing: 'toy' }, '봐, 깃털이야! 깃털! …지금 제 신발 보고 있죠?', "Look, a feather! A feather! …It's looking at my shoe, isn't it?", { do: 'laugh' }],
    ['toy2', { doing: 'toy' }, '이 장난감이 반응이 제일 좋아요. 방금 하품을 했거든요!', "This toy gets the best reaction yet. That was a yawn just now!", { do: 'glad' }],
    ['toy3', { doing: 'toy' }, '{kind:은는} 지금 신나게 노는 중이에요. 마음속으로요. 저는 알아요.', "The {kind} is playing its heart out. On the inside. I can tell."],
    ['toy4', { doing: 'toy' }, '깃털이랑 털실 중에 뭘 흔들어 볼까요?', 'What should I try next, the feather or the yarn?', { ask: [
      A('feather', ['깃털이요', 'The feather'], ['깃털 간다, 살랑살랑… 오, 콧수염이 움직였어요! 저 잘하죠?', "Feather it is. Swish, swish… Oh! A whisker moved! I'm good at this."], 'glad'),
      A('yarn', ['털실이요', 'The yarn'], ['좋아요, 털실! …제 발에 감겼네요. 고양이가 지금 처음으로 저를 봤어요!', "Yarn, then! …It's round my foot. And that's the first time the cat has looked at me!"], 'laugh')] }],
    ['brush1', { doing: 'brush' }, '빗질할 때는 이렇게 가만히 있어 줘요. 졸려서지만요.', 'It keeps so still for me when I brush it. Because it is nearly asleep, but still.'],
    ['brush2', { doing: 'brush' }, '털이 이만큼이나 나왔어요. 잘 뭉치면 한 마리 더 되겠어요.', 'Look at all this fur. Roll it up and we would have one more cat.', { do: 'show' }],
    ['brush3', { doing: 'brush' }, '골골골 소리 들려요? 저 지금 감동… 아, 제 배에서 난 소리네요.', "Do you hear purring? I'm so touched… Oh. That was my stomach.", { do: 'laugh' }],
    ['brush4', { doing: 'brush' }, '{kind:은는} 등보다 턱이 먼저래요. 그걸 알아내는 데 한 계절 걸렸어요. 행복한 계절이었어요.', "With the {kind} it's chin first, then the back. It took me a whole season to find that out. A happy season."],
    ['count1', { doing: 'count' }, '하나, 둘, 셋… 잠깐, 쟤 아까 센 애 아니에요?', "One, two, three… wait, haven't I counted that one?", { do: 'think' }],
    ['count2', { doing: 'count' }, '어제는 한 마리가 더 많았어요. 알고 보니 제 가방이었어요.', 'There was one too many yesterday. It turned out to be my bag.', { do: 'laugh' }],
    ['count3', { doing: 'count' }, '세다 보면 꼭 처음부터 다시 하게 돼요. 괜찮아요. 한 번씩 더 볼 수 있잖아요.', 'I always have to start again from the beginning. I don\'t mind. It means I get to look at each of them twice.', { do: 'glad' }],
    ['leaf1', { doing: 'leaf' }, '저는 괜찮아요! 이 아이만 안 젖으면… 어, 방금 잎 밖으로 나갔네요.', "Don't mind me! As long as this one stays dry… oh. It just walked out from under.", { do: 'shrug' }],
    ['leaf2', { doing: 'leaf' }, '나뭇잎 우산이에요. 저는 젖고 고양이는 저를 구경하고. 다들 즐거워요.', 'A leaf umbrella. I get wet, the cat gets to watch me get wet. Everybody is having a good time.'],

    ['rain1', { sky: 'rain' }, '비가 오면 고양이들이 싹 사라져요. 그런데 다 저를 보고 있어요. 어디선가요. 느껴져요.', "When it rains the cats all vanish. But they're watching me. From somewhere. I can feel it."],
    ['clear1', { sky: 'clear' }, '햇볕 드는 자리마다 고양이가 있어요. 햇볕은 저보다 인기가 많아요. 인정해요.', 'Wherever the sun falls there is a cat in it. The sun is more popular than I am. I accept that.'],
    ['petal1', { sky: 'petals' }, '머리에 꽃잎 얹은 고양이를 봤어요. 제가 막 웃으니까, 제가 이상하다는 듯이 보더라고요.', 'I saw a cat with a petal on its head. I laughed and laughed, and it looked at me as if I were the odd one.', { do: 'laugh' }],
    ['bow1', { sky: 'bow' }, '무지개예요! 얘들아, 저기 봐! …지금 발 핥는 중이래요.', "A rainbow! Everybody, look up there! …They're busy washing their paws.", { do: 'show' }],
    ['dusk1', { sky: 'dusk' }, '해 질 때는 고양이들이 전부 금색이 돼요. 그 순간만큼은 저 부자예요.', 'At sunset every cat turns to gold. For a few minutes I am a very rich person.'],
    ['stars1', { sky: 'stars' }, '밤에는 고양이 눈이 별이랑 섞여요. 방금 깜빡인 저건, 별일까요 고양이일까요?', 'At night their eyes get mixed up with the stars. That one that just blinked: a star or a cat?', { do: 'show', ask: [
      A('star', ['별 같아요', 'A star'], ['그럼 소원 빌어야죠! 저는 빌었어요. 다음엔 고양이이길.', "Then make a wish! I've made mine. I wished for it to be a cat."], 'glad'),
      A('cat', ['고양이요', 'A cat'], ['야옹아! …대답 없는 거 보니까 고양이 맞아요!', 'Kitty? …No answer. Definitely a cat!'], 'laugh')] }],
    ['dawn1', { sky: 'dawn' }, '아침마다 한 마리씩 인사해요. 안녕, 안녕, 안녕. 대답은 하품이에요. 이거 대화 맞죠?', "Every morning I say hello to each of them. Hello, hello, hello. They yawn back. That counts as a conversation, doesn't it?"],

    ['sit1', { doing: 'sit' }, '벤치 가운데에 앉으면 양옆에 고양이 자리가 생겨요. 아직은 자리만 있어요. 넉넉하고 좋아요.', "Sit in the middle and there's room for a cat on either side. So far there's just the room. Plenty of it. It's nice."],
    ['stretch1', { doing: 'stretch' }, '고양이한테 배운 기지개예요. 이건 친절하게 가르쳐 줬어요. 제 앞에서 하기만 하면 되니까.', 'I learnt this stretch from the cats. The one thing they were happy to teach me. All they had to do was do it.'],
    ['garden1', { room: 'garden' }, '고양이가 자는 자리만 표시해서 지도를 그렸거든요. 다 그리고 보니까 그냥 정원 지도였어요.', 'I drew a map of all the places where the cats sleep. When it was done it was simply a map of the garden.', { do: 'laugh' }],
    ['garden2', { room: 'garden' }, '돌하르방은 고양이가 옆에 가도 가만히 있잖아요. 저 요즘 그분 보고 배우는 중이에요.', "The old stone grandfather never moves a muscle when a cat comes near. I've been studying the technique."],
    ['village1', { room: 'village' }, '마을 고양이들은 돌담 위로만 다녀요. 그래서 제 인사는 늘 발바닥이 받아요.', 'The village cats only walk along the tops of the walls. So it is always the soles of their paws that I say hello to.'],
    ['village2', { room: 'village' }, '고양이들 집이 어딘지 알아보려고 마을을 한 바퀴 돌았거든요. 가는 데마다 "여기 내 집" 하는 표정이라 포기했어요.', "I went all round the village to find out where the cats live. They looked at every single doorstep as if it were theirs. I gave up.", { do: 'shrug' }],

    ['cat1', { fact: 'cat' }, '저 {cat:이}랑 눈 마주친 적 있어요. 한참 봤다니까요! …제 뒤에 나비가 있었지만요.', "{cat} and I once looked each other in the eye. For ages! …There was a butterfly behind me, but still.", { do: 'glad' }],
    ['cat2', { fact: 'cat' }, '{cat:이}는 이름을 부르면 와요? …와요? 진짜로요? 우와.', "Does {cat} come when you call? …Really? Truly? Wow.", { do: 'moved', ask: [
      A('comes', ['가끔은요', 'Now and then'], ['가끔이라니! 저한테는 전설 같은 얘기예요.', 'Now and then! To me that is the stuff of legend.'], 'moved'),
      A('mood', ['기분 좋을 때만요', 'When it feels like it'], ['아, 그 기분! 저도 그 기분이 오길 기다리는 거 참 좋아해요.', 'Ah, when it feels like it! I do so enjoy waiting for that.'], 'laugh')] }],
    ['nshy', { fact: ['cat', 'nature:shy'] }, '{cat:이}가 소심하다면서요? 괜찮아요. 저도 고양이 앞에서는 얼마나 떠는데요.', "{cat} is shy, I hear? That makes two of us. You should see me in front of a cat."],
    ['naloof', { fact: ['cat', 'nature:aloof'] }, '{cat:이}는 참 도도해요. 저를 모른 척하는 솜씨가 보통이 아니에요. 반했어요.', '{cat} is wonderfully aloof. I have been ignored by many cats, but never with such style.', { do: 'moved' }],
    ['nfunny', { fact: ['cat', 'nature:funny'] }, '{cat:이}가 꼬리를 쫓아 빙글빙글 돈다면서요? 저도 따라 돌아 봤어요. 꼬리가 없어서 금방 끝났어요.', 'I hear {cat} chases its own tail. I tried it too. It was over quickly, since I have none.', { do: 'laugh' }],
    ['nbrave', { fact: ['cat', 'nature:brave'] }, '{cat:이}는 늘 앞장서서 걷더라고요. 저는 뒤에서 응원하는 걸 잘해요. 둘이 잘 맞겠죠?', '{cat} always marches ahead. And I am very good at cheering from behind. We would make a fine team.'],
    ['ngreedy', { fact: ['cat', 'nature:greedy'] }, '{cat:이}는 맛있는 냄새를 누구보다 먼저 안다면서요? 그 코, 정말 존경해요.', '{cat} is always first to smell something good, I hear. I have the greatest respect for that nose.'],
    ['ncalm', { fact: ['cat', 'nature:calm'] }, '{cat:이}는 무슨 일이 있어도 하품부터 한다면서요? 배우고 싶다. 하아암… 어때요, 비슷해요?', "Whatever happens, {cat} yawns first, they say. I'd like to learn that. Yaaawn… How was that? Close?", { do: 'laugh' }],
    ['trick1', { fact: ['cat', 'trick'] }, '{cat:이}가 {trick:을를} 할 줄 안다고요? 저는 아직 고양이한테 {trick:을를} 배우는 중인데요.', "{cat} has learnt {trick}? I'm still at the stage where the cats try to teach it to me.", { do: 'moved' }],
    ['walked1', { fact: 'walked' }, '{cat:이}랑 산책 다녀왔죠? 나란히 난 발자국을 봤어요. 저 그 앞에서 잠깐 뭉클했어요.', "You went for a walk with {cat}. I saw your footprints, side by side. I needed a moment.", { do: 'moved' }],
    ['nocat1', { fact: 'nocat' }, '고양이한테 눈을 천천히 깜빡여 봐요. 고양이 말로 "좋아해"래요. 저는 하도 깜빡여서 졸리냐는 소리도 들었어요.', "Blink slowly at a cat. In their language it means \"I like you\". I do it so much, people ask if I'm tired."],
    ['nocat2', { fact: 'nocat' }, '자꾸 눈이 가는 고양이 있어요?', 'Is there a cat you keep looking at?', { ask: [
      A('one', ['있어요', 'There is'], ['우와, 누구…! 아니, 말하지 마요. 다른 애들이 들어요.', "Oh! Who? …No, don't say it. The others might hear."], 'glad'),
      A('all', ['다 좋아요', 'I like them all'], ['저랑 똑같네요. 우리 하루가 짧겠어요.', 'Just like me. There are never enough hours in the day, are there?'], 'laugh')] }],
    ['plant1', { fact: 'plant' }, '아까 {plant} 옆에서 고양이가 자고 있었어요. 자리 볼 줄 아는 고양이예요.', 'There was a cat asleep beside your {plant} earlier. That cat has taste.'],
    ['growing1', { fact: 'growing' }, '키우는 식물 옆에 고양이가 앉아 있던데요. 햇볕을 나눠 쓰고 있더라고요. 사이좋게요.', 'I saw a cat sitting beside that plant you are growing. They were sharing the sun, very nicely.'],
    ['flower1', { fact: 'flower' }, '{work} 앞에 꽃을 놓았다면서요? 고양이였으면 그 꽃 위에 앉았을 거예요. 제일 큰 칭찬으로요.', 'You left a flower for {work}? A cat would have sat on it. As the highest compliment, of course.', { work: 'flower', do: 'laugh' }],
    ['homev', { fact: 'home:village' }, '마을 집 앞을 지나는데 마당이 딱, 고양이 낮잠 자리더라고요. 저 잠깐 고양이가 되고 싶었어요.', 'I walked past your house in the village. That yard is made for naps. For a moment I wished I were a cat.'],
    ['guest1', { fact: 'guest' }, '놀러 왔어요? 고양이들은 손님을 좋아해요. 적어도 저보다는요.', 'Visiting? The cats like visitors. More than they like me, at any rate.', { do: 'greet' }],
    ['fresh1', { fact: 'fresh' }, '처음엔 고양이들이 멀리 있죠? 저도 그랬어요. 지금도 그래요. 그래도 어제는 한 발짝 가까웠어요!', 'They keep their distance at first, don\'t they? It was the same with me. It still is. But yesterday it was one step less!', { do: 'glad' }],
    ['again1', { fact: 'again' }, '어! 또 왔다! 방금 고양이들이 다 귀를 세웠어요. …한 마리가요. 졸면서.', "Oh! You're back! All the cats pricked up their ears. …One did. In its sleep.", { do: 'greet' }],

    ['friend1', { warm: 'friend' }, '있죠, 어제 고양이가 제 그림자 위에 앉았어요. 그림자 위에요! 해가 질 때까지 안 움직였어요, 제가.', "Guess what! Yesterday a cat sat on my shadow. On my shadow! I didn't move until sunset.", { do: 'glad' }],
    ['friend2', { warm: 'friend' }, '같이 서 있으면 고양이들이 좀 덜 도망가는 것 같아요. 기분 탓 아니에요. 제가 봤어요.', "They don't run away so much when you're standing here. I'm not imagining it. I saw it."],
    ['close1', { warm: 'close' }, '제 보물 이야기 해 줄까요? 고양이 수염 한 가닥이에요. 길에 떨어진 거요. …저한테 준 거라고 믿고 있어요.', "Shall I tell you about my treasure? It's one whisker. It was lying on the path. …I like to think it was left there for me.", { do: 'moved' }],
    ['close2', { warm: 'close' }, '고양이만큼 반가워요. 이거 제가 할 수 있는 제일 큰 말이에요.', "I'm as happy to see you as if you were a cat. I don't have a bigger compliment than that.", { do: 'moved' }],

    ['best', {}, '고양이는 어디가 제일 좋아요?', 'What do you like best about cats?', { ask: [
      A('paws', ['발바닥이요', 'Their paws'], ['젤리! 저는 본 적만 있어요. 만져 본 사람은 부자예요.', 'The little pink cushions! I have only ever seen them. Whoever has touched one is a lucky person.'], 'moved'),
      A('ears', ['귀요', 'Their ears'], ['맞아요, 제 말 안 들을 때 뒤로 살짝 접히는 그 귀!', "Yes! The way they fold back a little when I'm being ignored!"], 'glad')] }],
    ['lap', {}, '고양이가 무릎에서 잠들면 어떻게 할 거예요?', 'What would you do if a cat fell asleep on your lap?', { do: 'think', ask: [
      A('still', ['절대 안 움직여요', 'Never move again'], ['맞아요. 그건 법이에요. 어디 적혀 있지는 않지만요.', "Quite right. That's the law. It isn't written down anywhere, but it is."], 'nod'),
      A('stroke', ['살살 쓰다듬어요', 'Stroke it gently'], ['아아… 상상만 했는데 벌써 다리가 저려요. 좋아서요.', "Ohh… I only imagined it, and my legs have gone numb already. In a good way."], 'moved')] }],
    ['meow', {}, '저 고양이 말 연습해요. 들어 볼래요? 먀아옹. …어때요?', "I've been practising cat. Do you want to hear? Mrrraow. …How was it?", { do: 'show', ask: [
      A('fine', ['완벽해요', 'Flawless'], ['그쵸? 근데 고양이들은 꼭 못 들은 척해요. 너무 잘해서 그런가?', "Right? And yet they pretend not to hear. Perhaps I'm too good."], 'glad'),
      A('accent', ['사투리 같아요', 'You have an accent'], ['아! 그래서 못 알아들었구나. 여기 고양이들은 제주 고양이인데!', "Oh! That's why! These are Jeju cats, and I've been speaking mainland!"], 'laugh')] }],
    ['any1', {}, '고양이가 저를 안 따르는 게 아니에요. 제가 고양이를 따르는 거예요. 순서만 바뀐 거죠.', "It isn't that the cats don't follow me. I follow them. We've just got the order the other way round.", { do: 'laugh' }],
    ['any2', {}, '오늘 고양이가 제 옆을 지나갔어요. 그냥 지나간 거 아니에요. 옆을! 지나갔다니까요.', 'A cat walked past me today. No, listen. Past me! It could have gone anywhere!', { do: 'glad' }],
    ['any3', {}, '제 이름이 살구인데요, 고양이들은 살구를 안 좋아한대요. …이제 다 이해됐어요.', "My name means apricot. Cats don't care for apricots, it turns out. …It all makes sense now.", { do: 'shrug' }],
    ['any4', {}, '안아 본 적은 없는데 옷에는 늘 털이 묻어 있어요. 저 몰래 다녀가나 봐요. 귀엽죠?', "I've never got to hold one, and yet there's always fur on my clothes. They must come round in secret. Isn't that sweet?"],
    ['any5', {}, '꼬리를 세우면 반갑다는 뜻이래요. 저한테는 늘 등을 보여 줘서, 꼬리를 아주 잘 볼 수 있어요.', "A tail held high means they're happy to see you. They always turn their backs on me, so I get an excellent view of the tail."],

    ['tsoft', { told: ['call3', 'soft'] }, '작게 부르라고 했잖아요. 요즘 점점 작게 부르다가, 어제는 그냥 숨만 쉬었어요. 근데 고양이가 옆에 있었어요!', 'You told me to call softly. I got softer and softer, and yesterday I was only breathing. And there was a cat right beside me!', { do: 'moved' }],
    ['tdont', { told: ['call3', 'dont'] }, '안 부르면 온다고 했죠? 해 봤는데 진짜 왔어요! 제가 앉은 벤치로요. …벤치한테 온 거지만요.', "Don't call and they'll come, you said. I tried it, and one came! To the bench I was on. …It came for the bench, but still.", { do: 'glad' }],
    ['tpaws', { told: ['best', 'paws'] }, '발바닥이 좋다고 했죠? 아침에 젖은 돌 위에서 발자국을 봤어요. 꽃 같았어요. 마르기 전에 떠올라서 다행이에요.', 'You like their paws best, you said. This morning there were prints on the wet stones, like little flowers. I thought of you before they dried.', { do: 'show' }],
    ['tears', { told: ['best', 'ears'] }, '귀가 좋다고 했죠? 오늘 뒤로 접힌 귀를 잔뜩 봤어요. 제가 노래를 불렀거든요.', "You like their ears best. I saw a great many folded back today. I'd been singing.", { do: 'laugh' }],
    ['tstill', { told: ['lap', 'still'] }, '무릎에서 잠들면 절대 안 움직인다고 했죠? 저 그거 연습 중이에요. 무릎에 방석을 올려놓고요.', "You'd never move again if one fell asleep on your lap, you said. I've been practising. With a cushion.", { do: 'laugh' }],
    ['taccent', { told: ['meow', 'accent'] }, '사투리 같다고 했던 거요, 고쳤어요! 들어 봐요. 먀아옹, 예. …제주 느낌 나죠?', "You said I had an accent. I've been working on it! Listen. Mrrraow, so it is. …More local, isn't it?", { do: 'show' }],
    ['tall', { told: ['nocat2', 'all'] }, '고양이는 다 좋다고 했죠? 그 말 전했더니 다들 못 들은 척했어요. 아주 기뻐했다는 뜻이에요.', 'You said you like them all. I passed it on, and they all pretended not to hear. That means they were delighted.', { do: 'glad' }],
  ];

  // A few words in passing (no question, nothing I would have to answer). key, at, Korean, English.
  const BOPUL = [
    ['helloguest', { first: true, fact: 'guest' }, '어서 와요! 저는 보풀, 이 공방을 봐요. 상자도 만들고 털실 공도 만들고… 연필은 방금 잃어버렸고요.', "Come in, come in! I'm Bopul, I keep this workshop. I make boxes, and balls of wool, and… I've just lost my pencil.", { do: 'greet', ask: [
      A('ear', ['귀 뒤에 있어요', "It's behind your ear"], ['어디요? …아! 세상에. 처음 보는 사이에 은인이 됐네요.', 'Where? …Oh! Good heavens. We have only just met, and already you are my hero.'], 'laugh'),
      A('look', ['구경해도 돼요?', 'May I look round?'], ['그럼요! 다 만들다 만 거지만요. 만들다 만 것도 보면 재밌어요.', "Please do! It's all half finished. Half-finished things are fun to look at."], 'show')] }],
    ['hello', { first: true }, '어서 와요! 저는 보풀, 이 공방을 봐요. 풀밭에 떨어진 재료는 주워서 써도 돼요. 제가 흘린 건데, 저는 또 흘릴 거거든요.', "Come in, come in! I'm Bopul, I keep this workshop. If you find any materials in the grass, they're yours. I dropped them, and I'll be dropping more.", { do: 'greet', ask: [
      A('ear', ['귀 뒤에 연필 있어요', 'Your pencil, behind your ear'], ['네? …아! 아침부터 찾았는데! 처음 보는 사이에 은인이 됐네요.', "Pardon? …Oh! I've been looking for it since this morning! We have only just met, and already you are my hero."], 'laugh'),
      A('make', ['저도 만들 수 있어요?', 'Could I make something?'], ['그럼요! 탁자는 넓고, 저는 흘리고, 손은 두 개나 있잖아요.', "Of course! There's a big table, there's me dropping things, and you've got two hands. What more could one want?"], 'glad')] }],

    ['sew1', { doing: 'sew' }, '한 땀, 두 땀, 세…. 어머, 제 소매를 같이 꿰맸네요.', "One stitch, two stitches, three… oh dear. That's my own sleeve.", { do: 'laugh' }],
    ['sew2', { doing: 'sew' }, '바늘이 지나간 자리는 발자국 같아요. 아주 작은 누가 산책한 것 같죠?', 'Stitches look like footprints. As if somebody very small had gone for a walk.'],
    ['sew3', { doing: 'sew' }, '단추를 네 개 달았는데 구멍이 세 개예요. …하나는 장식이에요. 지금부터요.', 'Four buttons, three buttonholes. …One of them is decoration. As of now.', { do: 'think' }],
    ['sew4', { doing: 'sew' }, '실 색을 못 고르겠어요. 둘 중에 뭐가 좋아요?', "I can't decide on the thread. Which would you take?", { do: 'show', ask: [
      A('warm', ['노을 같은 색이요', 'Like a sunset'], ['그렇죠! 저녁을 한 줄 꿰매 넣을게요.', "Yes! I'll sew in a line of evening."], 'glad'),
      A('cool', ['바다 같은 색이요', 'Like the sea'], ['좋아요! 그럼 파도처럼 조금 삐뚤게 꿰매야겠다. 원래 그러려고 했어요.', 'Lovely! Then it ought to be a little wavy. I was going to do that anyway.'], 'laugh')] }],
    ['wind1', { doing: 'wind' }, '이쪽 끝을 찾으면 저쪽 끝이 없어지고…. 털실은 끝이 세 개예요?', 'I find one end and lose the other… does wool have three ends?', { do: 'think' }],
    ['wind2', { doing: 'wind' }, '잠깐만요. 지금 제가 실을 감는 건지, 실이 저를 감는 건지 확인 중이에요.', "One moment. I'm checking whether I'm winding the wool or the wool is winding me.", { do: 'laugh' }],
    ['wind3', { doing: 'wind' }, '동그랗게 감으면 고양이가 와요. 네모나게 감으면…. 안 감겨요.', "Wind it round, and the cats come. Wind it square, and… you can't, as it turns out."],
    ['paint1', { doing: 'paint' }, '한 번 더 칠할까, 그만할까. 이 고민을 하다가 벌써 세 번 더 칠했어요.', "One more coat, or stop here? I've put on three more while thinking about it.", { do: 'laugh' }],
    ['paint2', { doing: 'paint' }, '앗, 거기 덜 말랐어요! …제 팔꿈치요. 여기는 늘 덜 말라 있어요.', "Careful, that's still wet! …My elbow, I mean. It's always still wet."],
    ['paint3', { doing: 'paint' }, '이건 무슨 색으로 칠할까요?', 'What colour shall this one be?', { do: 'show', ask: [
      A('sky', ['하늘색이요', 'Sky blue'], ['그럼 맑은 날엔 안 보이겠네요! 잃어버리기 딱 좋다. …좋아요!', 'Then nobody will see it on a clear day! Perfect for losing. …I love it!'], 'laugh'),
      A('dots', ['점박이요', 'With dots'], ['점은 벌써 있어요. 튀었거든요. 저보다 먼저 알아봤네요!', "It has dots already. They got there by themselves. You've a good eye!"], 'glad')] }],
    ['hammer1', { doing: 'hammer' }, '톡. 톡톡. …못이 아니라 나뭇가지였네요. 그래서 안 들어갔구나.', "Tap. Tap, tap. …That isn't a nail, it's a twig. That explains it."],
    ['hammer2', { doing: 'hammer' }, '망치질은 살살 해요. 나무도 깜짝 놀라는 건 싫을 것 같아서요.', "I hammer softly. I shouldn't think wood cares for surprises."],
    ['hammer3', { doing: 'hammer' }, '의자를 만들었는데 다리가 하나 남았어요. 뭐, 산책 좋아하는 의자인가 보죠.', "I've made a stool, and there's a leg left over. Oh well. Perhaps it likes to walk.", { do: 'shrug' }],
    ['lost1', { doing: 'lost' }, '제 연필 못 봤어요? 방금까지 있었는데. 방금이 어제였나….', 'Have you seen my pencil? I had it just now. Unless just now was yesterday…', { do: 'think', ask: [
      A('ear', ['귀 뒤에요', 'Behind your ear'], ['여기요? …와, 또 여기 있네! 얘는 여기를 참 좋아해요.', 'Here? …Well, there it is again! It does like that spot.'], 'laugh'),
      A('pocket', ['주머니에는요?', 'In a pocket?'], ['단추, 도토리, 어제 찾던 자…. 어? 자 찾았다!', "Buttons, an acorn, the ruler I was looking for yesterday… oh! I've found my ruler!"], 'glad')] }],
    ['lost2', { doing: 'lost' }, '연필 찾다가 가위를 찾았고, 가위 찾다가 점심을 찾았어요. 연필은 아직이에요.', "Looking for the pencil I found my scissors, and looking for the scissors I found my lunch. No pencil yet."],
    ['lost3', { doing: 'lost' }, '찾을 때도 없고, 안 찾을 때도 없고. 연필은 참 한결같아요.', "It's gone when I look for it, and gone when I don't. You can rely on that pencil.", { do: 'shrug' }],
    ['gather1', { doing: 'gather' }, '하나 줍고 둘 흘리니까…. 오늘 안에 안 끝나겠네요.', 'Pick up one, drop two… I may be a while.', { do: 'laugh' }],
    ['gather2', { doing: 'gather', fact: 'member' }, '흘린 거 줍는 중이에요. 눈에 띄는 게 있으면 그냥 가져요. 저는 또 흘려요.', "I'm picking up after myself. If you come across anything, keep it. There'll be more."],
    ['gather3', { doing: 'gather' }, '이거 봐요, 하루 종일 찾던 천 조각! 제 등에 붙어 있었어요.', "Look, the scrap of cloth I've been after all day! It was stuck to my back.", { do: 'show' }],

    ['rain1', { sky: 'rain', room: 'garden' }, '천막에 비 떨어지는 소리 들려요? 저 박자에 맞춰서 바느질하면 꼭 딴 데를 꿰매요.', 'Hear the rain on the awning? Whenever I sew in time to it, I sew the wrong thing.'],
    ['rain2', { sky: 'rain' }, '비 오면 물감이 천천히 말라요. 그래서 저도 천천히 해요. 핑계 좋죠?', "Paint dries slowly in the rain. So I go slowly, too. A fine excuse, isn't it?", { do: 'laugh' }],
    ['bow1', { sky: 'bow' }, '무지개다! 색 순서를 적어 둬야 하는데, 연필이…. 연필이….', "A rainbow! I ought to write down the order of those colours. Now where's my pencil… my pencil…", { do: 'think' }],
    ['petal1', { sky: 'petals' }, '물감 통에 꽃잎이 앉았어요. 그래서 이건 이제 꽃잎색이에요. 제가 정한 거 아니에요.', "A petal has landed in the paint. So this is petal colour now. It wasn't my decision."],
    ['dusk1', { sky: 'dusk' }, '해가 지니까 실 색이 다 바뀌었어요. 아까 고른 게 이게 아닌데…. 더 좋네!', "The sun's going down and all my wool has changed colour. That's not the one I picked… it's better!", { do: 'glad' }],
    ['night1', { sky: 'stars' }, '밤에는 그림자도 같이 만들어요. 손이 네 개라 두 배로 흘려요.', 'At night my shadow helps. With four hands we drop twice as much.', { do: 'laugh' }],
    ['clear1', { sky: 'clear' }, '햇볕이 좋아서 천도 널고, 물감도 널고, 저도 널었어요. 이렇게 서서요.', "Such lovely sun. I've put the cloth out to dry, and the paint, and myself. Standing here like this."],
    ['stars1', { doing: 'stars' }, '별을 실로 이으면 뭐가 될까요? 저는 냄비 같아요.', 'If one joined the stars up with thread, what would it be? I see a saucepan.', { do: 'think' }],
    ['sunset1', { doing: 'sunset' }, '저런 색 실은 없어요. 없으니까 이렇게 보러 나오는 거겠죠.', "There's no wool in that colour. I suppose that's why one comes out to look.", { do: 'moved' }],
    ['blossom1', { doing: 'blossom' }, '꽃잎 하나만 잡으면 책갈피를 만들 텐데, 얘네가 자꾸 저를 놀려요.', "One petal, and I could make a bookmark. They keep teasing me."],
    ['sit1', { doing: 'sit' }, '쉬는 거 아니에요. 생각하는 거예요. …쉬는 생각이요.', "I'm not sitting about. I'm thinking. …About sitting about.", { do: 'laugh' }],
    ['stretch1', { doing: 'stretch' }, '으으읏차. 하루 종일 손끝만 봤더니 하늘이 있는 걸 깜빡했어요.', "Mmmf. I've been looking at my fingertips all day. I'd quite forgotten there was a sky."],

    ['hall1', { room: 'main' }, '여기 오면 손이 근질근질해요. 액자 모서리만 봐도, 누가 이렇게 딱 맞췄을까 싶고요.', 'My fingers itch when I come in here. Just look at the corners of those frames! Who fits them as neatly as that?', { do: 'show' }],
    ['hall2', { room: 'main' }, '이거 다 누가 만든 거잖아요. 아무것도 없던 데서요. 그 생각만 하면 박수가 나와요.', 'Somebody made every one of these. Where there was nothing before. It makes me want to clap, every time.', { do: 'glad' }],
    ['hall3', { room: 'main' }, '여백이 들어올 때 실 좀 털고 오래요. 털었는데요. …또 떨어졌네.', 'Yeobaek asks me to brush off the threads before I come in. I did. …There goes another.', { do: 'shrug' }],

    ['cat1', { fact: 'cat' }, '{cat:이}는 뭘 좋아해요? 만드는 사람은 그게 제일 궁금해요.', "What does {cat} like? That's what anybody who makes things wants to know.", { ask: [
      A('hide', ['숨는 거요', 'Hiding'], ['그럼 상자네! 세상에서 제일 쉬운데 세상에서 제일 사랑받아요. 가끔 상자가 부러워요.', 'A box, then! The easiest thing in the world to make, and the best loved. Sometimes I envy boxes.'], 'laugh'),
      A('roll', ['굴리는 거요', 'Rolling things'], ['털실 공! 만드는 건 한 번, 찾으러 다니는 건 열 번이에요.', 'A ball of wool! You make it once and look for it ten times.'], 'glad')] }],
    ['cat2', { fact: 'trick' }, '{cat:이}가 {trick:을를} 한다면서요? 저도 따라 해 봤어요. 실이 세 바퀴 감겼어요.', 'I hear {cat} can do {trick}? I tried it myself. I ended up with wool round me three times over.', { do: 'laugh' }],
    ['cat3', { fact: 'walked' }, '{cat:이}랑 산책했죠? 고양이들은 길에서 재료를 참 잘 찾아요. 저는 길에서 재료를 참 잘 흘리고요.', "You've been out walking with {cat}, haven't you? Cats are so good at finding things along the way. I'm so good at dropping them."],
    ['cat4', { fact: 'nature:shy' }, '{cat:이}는 부끄럼쟁이라면서요? 그럼 상자는 앞문은 작게, 뒷문은 크게 내야겠네요.', 'I hear {cat} is a shy one? Then the box wants a small door in front and a big one at the back.', { do: 'think' }],
    ['cat5', { fact: 'nature:greedy' }, '{cat:이}는 먹는 걸 좋아한다면서요? 케이크 종이 접시까지 튼튼하게 만들어야겠어요.', 'I hear {cat} likes its food? Then the paper plate under the cake had better be a strong one.', { do: 'laugh' }],
    ['nocat1', { fact: 'nocat' }, '고양이가 없어도 상자는 좋아요. 제가 들어가 봤거든요. 나오기 싫던데요.', "A box is a fine thing, cat or no cat. I tried one myself. I didn't want to come out.", { do: 'laugh' }],

    ['made1', { fact: 'made' }, '손에 실밥 묻었어요! 만드는 사람 손이네요. 잘 어울려요.', "There's a bit of thread on your hand! That's the hand of somebody who makes things. It suits you.", { do: 'glad' }],
    ['madebox', { fact: 'made:box' }, '상자 만들었죠! 저는 세 번 접으면 두 번은 제 손이 안에 있어요.', 'You made a box! When I fold one, my own hand is inside it two times out of three.', { do: 'laugh' }],
    ['madeball', { fact: 'made:ball' }, '그 털실 공, 참 동그랗더라고요. 제가 감으면 감자가 되던데.', 'That ball of wool of yours is so round! Mine always turn into potatoes.', { do: 'moved' }],
    ['madecake', { fact: 'made:cake' }, '케이크 만들 때 냄새가 여기까지 났어요. 저 고양이도 아닌데 야옹 할 뻔했어요.', "I could smell that cake from over here. I'm not even a cat, and I very nearly miaowed.", { do: 'laugh' }],
    ['madebed', { fact: 'made:bed' }, '침대 만들었죠! 누울 고양이를 생각하면서 꿰맨 티가 나요. 바늘땀이 다 말랑말랑해요.', 'You made a bed! One can tell you were thinking of the cat that would lie in it. Even the stitches look soft.', { do: 'moved' }],
    ['madewand', { fact: 'made:wand' }, '깃털 장난감 잘 있어요? 저는 만들어 놓고 제가 먼저 뛰었어요. 네 번이나요.', 'How is the feather toy? When I made mine, the first one to jump for it was me. Four times.', { do: 'laugh' }],

    ['plant1', { fact: 'plant' }, '{plant:을를} 직접 키웠다면서요? 저는 그건 못 만들어요. 아무리 잘 꿰매도 안 자라요.', "You grew a {plant} yourself? Now that I can't make. However well I sew, nothing ever grows.", { do: 'moved' }],
    ['home1', { fact: 'home' }, '집에 놓은 것들, 다 직접 고른 거죠? 저는 고르는 것도 만드는 거라고 생각해요.', 'Everything in your place, you chose it yourself, didn\'t you? If you ask me, choosing is a way of making.'],
    ['flower1', { fact: 'flower' }, '그림 앞에 꽃을 두고 왔다면서요? 좋은 걸 보면 손이 뭐라도 하고 싶어 해요. 저는 그래서 만들어요.', "So you left a flower in front of a picture? One sees something good, and one's hands want to do something about it. That's why I make things.", { do: 'moved' }],
    ['guest1', { fact: 'guest' }, '구경은 얼마든지요! 제 소매에서 나온 실만 당기지 말아요. 어디까지 풀릴지 저도 몰라요.', "Look round as long as you like! Only don't pull that thread on my sleeve. I've no idea where it ends."],
    ['again1', { fact: 'again' }, '지난번에 만들던 거요? 완성했어요! …어디 뒀더라.', 'That thing I was making last time? Finished! …Now where did I put it.', { do: 'think' }],
    ['spill1', { fact: 'member', room: 'garden' }, '발밑에 실이나 종이 보이면 가져요. 제가 흘린 건데요, 줍는 사람이 더 잘 쓰더라고요.', 'Any wool or paper down there is yours. I dropped it, but whoever picks it up puts it to better use.'],

    ['friend1', { warm: 'friend' }, '왔어요? 천은 그냥 밀고 앉아요. 그 밑에 의자가 있어요. 아마도요.', "There you are! Push the cloth aside and sit down. There's a chair under it. I think.", { do: 'show' }],
    ['friend2', { warm: 'known' }, '있잖아요, 뭐 만들다가 망친 적 있어요?', 'Tell me, have you ever spoiled something you were making?', { ask: [
      A('yes', ['많아요', 'Lots of times'], ['저도요! 망친 걸 모아 둔 상자가 있는데, 그 상자도 망친 거예요. 제일 아껴요.', "Me too! I've got a box for everything I've spoiled. I spoiled the box as well. It's my favourite."], 'laugh'),
      A('dare', ['시작을 못 하겠어요', 'I hardly dare begin'], ['괜찮아요. 첫 가위질은 누구나 삐뚤어요. 종이는 아무 말도 안 하고요.', "That's all right. Everybody's first cut is crooked. And the paper never says a word."], 'nod')] }],
    ['friend3', { told: ['friend2', 'yes'] }, '망친 거 모아 둔 상자 있잖아요. 오늘 보니까 고양이가 들어가 있었어요. 망친 게 아니었나 봐요.', "You remember my box of spoiled things? There was a cat in it today. Perhaps it wasn't spoiled after all.", { do: 'glad' }],
    ['friend4', { told: ['friend2', 'dare'] }, '시작을 못 하겠다고 했죠? 저는 제일 못난 종이부터 잘라요. 그러면 손이 먼저 웃더라고요.', 'You said you hardly dared begin. I always start with the ugliest bit of paper. It puts my hands in a good mood.'],
    ['close1', { warm: 'close' }, '이 의자, 이제 그쪽 자리예요. 다리 밑에 괴어 둔 종이만 빼지 마세요.', "That chair is yours now. Only leave the bit of paper under the wobbly leg.", { do: 'moved' }],

    ['any1', {}, '저는 만들면서 얘기하는 게 제일 좋아요. 손이 알아서 하거든요. …어, 손아? 지금 뭐 해?', "I like to talk while I work. My hands know what to do. …Hands? What are you doing?", { do: 'laugh' }],
    ['any2', {}, '만드는 방법이요? 시작하면 돼요. 그다음은 손이 알아요. 가끔은 손도 몰라요.', "How does one make things? One begins. After that the hands know. Now and then they don't."],
    ['any3', {}, '자투리가 제일 좋아요. 뭐가 될지 자기들도 아직 모르잖아요.', "I like leftovers best. They don't know yet what they're going to be.", { do: 'moved' }],
    ['any4', {}, '주머니에서 단추가 나왔어요. 옷에는 단추가 하나 없고요. 둘이 무슨 사이일까요?', "There's a button in my pocket. And there's one missing on my clothes. I wonder whether they know each other.", { do: 'think' }],
    ['any5', {}, '이거, 뭐처럼 보여요?', 'What would you say this is?', { do: 'show', ask: [
      A('hat', ['모자요', 'A hat'], ['모자! 그럼 모자예요. 방금까지는 주전자였어요.', "A hat! Then it's a hat. Until just now it was a teapot."], 'glad'),
      A('teapot', ['주전자요', 'A teapot'], ['맞혔다! 아무도 못 맞혔는데! 우리 통하네요.', 'You got it! Nobody ever gets it! We understand each other.'], 'laugh')] }],
    ['any6', {}, '저를 찾고 싶으면 실을 따라오면 돼요. 늘 어딘가에 걸려 있거든요.', "If you ever want to find me, follow the thread. It's always caught on something."],
  ];

  // The others who live here.
  const MORE = H.folkWords || { LINES: {}, PASSING: {}, PARTING: {}, PICNIC: {}, ASIDE: {} }, NEWS = 'mail:';

  const PASSING = {
    saesun: [
      ['p1', {}, '어, 안녕하세요! 꽃들도 안녕하대요.', 'Oh, hello! The flowers say hello too.'],
      ['p2', {}, '발밑에 개미 지나가요. 천천히, 천천히.', 'Mind the ants! Rush hour.'],
      ['p3', { sky: 'rain' }, '비예요, 비! 잔칫날이다!', "Rain! It's a feast day!"],
      ['p4', { sky: 'petals' }, '방금 머리에 꽃잎 앉았어요. 잘 어울려요!', 'A petal just landed on your head. It suits you!'],
      ['p5', { sky: 'stars' }, '쉿, 꽃들 자요.', 'Shh. The flowers are asleep.'],
      ['p6', { sky: 'bow' }, '저기 봐요, 무지개!', 'Look, over there! A rainbow!'],
      ['p7', { doing: 'whisper' }, '…그래서 내가 뭐랬냐면요, 쉿.', '…So then I said, shh, somebody is coming.'],
      ['p8', { warm: 'friend' }, '아는 발소리다!', 'I know those footsteps!'],
      ['p9', { fact: 'cat' }, '{cat:이}한테도 안부 전해 줘요!', 'Say hello to {cat} for me!'],
      ['p10', { doing: 'water' }, '쭉쭉 마신다, 쭉쭉!', 'Drink up, drink up!'],
    ],
    yeobaek: [
      ['p1', {}, '…안녕하세요.', '…Hello.'],
      ['p2', { doing: 'view' }, '…음. 좋네요, 이 앞.', '…Hm. Nice, standing here.'],
      ['p3', { doing: 'straighten' }, '조금만 더. …됐다.', 'A little more. …There.'],
      ['p4', { doing: 'sea' }, '…파도가 또 바뀌었어요.', '…The waves have changed again.'],
      ['p5', { sky: 'dusk' }, '지금이에요. 벽 색.', 'Now. Look at the wall.'],
      ['p6', { sky: 'rain' }, '…빗소리, 좋죠.', '…The sound of the rain. Good, isn\'t it.'],
      ['p7', { warm: 'friend' }, '아. …왔네요.', 'Ah. …There you are.'],
      ['p8', { doing: 'dust' }, '에취. …실례했어요.', 'Achoo. …I beg your pardon.'],
      ['p9', { room: 'artist' }, '천천히 보세요.', 'Take your time.'],
      ['p10', { doing: 'note' }, '…음, 노란빛, 조금.', '…Hm. Yellow light. A little.'],
    ],
    salgu: [
      ['p1', {}, '안녕하세요! 방금 고양이 못 봤어요? 아니다, 저도 못 봤어요.', "Hello! Did you see a cat just now? No? Neither did I."],
      ['p2', { doing: 'call' }, '야옹아! …어, 사람이 왔네! 반가워요!', 'Kitty! …Oh, a person came! Hello!'],
      ['p3', { doing: 'toy' }, '깃털이야, 깃털! …그래, 자렴.', 'Look, a feather! …All right, sleep then.'],
      ['p4', { doing: 'count' }, '여섯, 일곱… 앗, 움직이지 마!', 'Six, seven… oh, hold still!'],
      ['p5', { doing: 'brush' }, '쉿, 지금 역사적인 순간이에요.', 'Shh. This is a historic moment.'],
      ['p6', { sky: 'rain' }, '얘들아, 비 맞지 마! …내 말 듣는 거지?', 'Come in out of the rain, all of you! …Is anybody listening?'],
      ['p7', { sky: 'dusk' }, '와, 다들 금색이다!', "Look, they've all gone gold!"],
      ['p8', { warm: 'friend' }, '여기예요, 여기! 고양이는 없지만요!', 'Over here! No cats, but over here!'],
      ['p9', { fact: 'cat' }, '{cat:이}도 잘 있죠?', 'And how is {cat}?'],
      ['p10', { sky: 'stars' }, '저기 반짝인 거, 고양이 눈이에요!', "That glint over there? That's a cat's eye!"],
    ],
    bopul: [
      ['p1', {}, '안녕하세요! 거기 실 조심…. 아, 벌써 지나갔네요.', "Hello! Mind the thr… ah, you're past it."],
      ['p2', { doing: 'lost' }, '연필아, 연필아.', 'Pencil? Pencil, where are you?'],
      ['p3', { doing: 'sew' }, '한 땀, 두 땀, 안녕하세요, 세 땀.', 'One stitch, two stitches, hello, three.'],
      ['p4', { doing: 'wind' }, '돌돌돌…. 어, 어디까지 감았더라.', 'Round and round… now where was I?'],
      ['p5', { doing: 'hammer' }, '톡톡. …톡. 됐나?', 'Tap, tap. …Tap. Is that it?'],
      ['p6', { doing: 'gather' }, '하나 줍고, 둘 흘리고….', 'Pick up one, drop two…'],
      ['p7', { sky: 'rain', room: 'garden' }, '천막 밑으로 와요! 자리 있어요!', "Come under the awning! There's room!"],
      ['p8', { warm: 'friend' }, '왔다! 이것 좀 봐요!', "You're here! Come and see this!"],
      ['p9', { fact: 'cat' }, '{cat:이}는 발이 커요, 작아요? 그냥 궁금해서요!', "Has {cat} got big paws or small ones? Just wondering!"],
      ['p10', { room: 'main' }, '실 안 떨어뜨렸어요. …아직은요.', "I haven't dropped any thread. …Yet."],
    ],
  };
  const PARTING = {
    saesun: [['b1', '조심히 가요! 꽃들도 손 흔들어요!', 'Bye now! The flowers are waving too!'], ['b2', '또 봐요! 저는 여기 뿌리내리고 있을게요.', "See you! I'll be here. I've put down roots."], ['b3', '가는 길에 좋은 바람 만나요!', 'I hope you meet a nice breeze!']],
    yeobaek: [['b1', '…네. 또 봐요.', '…Yes. See you.'], ['b2', '좋은 그림 만나세요.', 'I hope a picture finds you.'], ['b3', '천천히 가요. …안 뛰어도 돼요.', 'Go slowly. …The pictures are in no hurry.']],
    salgu: [['b1', '또 봐요! 고양이 보면 제 얘기 잘해 줘요!', 'Bye! Put in a good word for me with the cats!'], ['b2', '안녕! 저는 하던 거 계속할게요. 무시당하는 거요!', "Bye! I'll get back to what I was doing. Being ignored!"], ['b3', '잘 가요! 고양이들도 인사… 는 안 하네요. 제가 할게요!', "Bye! The cats say… nothing. I'll say it for them!"]],
    bopul: [['b1', '또 봐요! 등에 실 붙었어요. …그냥 둬요, 예뻐요.', "See you! There's a thread on your back. …Leave it, it's pretty."], ['b2', '잘 가요! 저는 연필 마저 찾을게요!', "Bye! I'll get on with looking for my pencil!"], ['b3', '가다가 제 연필 보이면 인사 전해 줘요!', 'If you meet my pencil on the way, do say hello!']],
  };

  const freeze = o => { for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); return Object.freeze(o); };
  const made = (who, rows) => rows.map(([key, at, k, e, more = {}]) => freeze({ key, who, at, say: [k, e], ask: more.ask || null, do: more.do || null, work: more.work || null }));
  const joined = (...all) => { const o = {}; for (const part of all) for (const [w, l] of Object.entries(part || {})) o[w] = [...(o[w] || []), ...l]; return o; };
  const ALL = freeze(Object.fromEntries(Object.entries(joined({ saesun: SAESUN, yeobaek: YEOBAEK, salgu: SALGU, bopul: BOPUL }, MORE.PICNIC, MORE.LINES)).map(([w, l]) => [w, made(w, l)])));
  const PASS = freeze(Object.fromEntries(Object.entries(joined(PASSING, MORE.PASSING, MORE.ASIDE)).map(([w, l]) => [w, made(w, l)]))), BYE = freeze(Object.fromEntries(Object.entries({ ...PARTING, ...MORE.PARTING }).map(([w, l]) => [w, made(w, l.map(([k, a, b]) => [k, {}, a, b]))])));

  // ==================== words ====================
  // How the last syllable ends: 0 a vowel, 8 ㄹ, anything else another consonant, null: nobody can say. A Latin word goes by how it would be read
  // in Korean (Jun이, Emma가, Mark가), figures too; whatever stands behind it (quotes, brackets, "!") is not read.
  function ending(name) {
    const text = String(name || '').replace(/[^\p{L}\p{N}]+$/u, '').replace(/[À-ɏ]/g, c => c.normalize('NFD')[0]), last = [...text].pop() || '', code = last.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;
    if (/[0-9]/.test(last)) return { 0: 21, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8 }[last] || 0;
    if (/[a-z]/i.test(last)) {
      const w = (text.match(/[a-z]+$/i) || [''])[0], spelt = w.length === 1 || (w.length < 4 && w === w.toUpperCase());
      if (spelt) return { l: 8, r: 8, m: 16, n: 4 }[last.toLowerCase()] || 0;
      return /le?$/i.test(w) ? 8 : /([mn]e?|ng|ck|[aeiouy][bckpt]|tt|pp)$/i.test(w) ? 4 : 0;
    }
    return null;
  }
  // [after a consonant, after a vowel, when nobody can say]
  const PARTS = { 이가: ['이', '가', '이(가)'], 은는: ['은', '는', '은(는)'], 을를: ['을', '를', '을(를)'], 와과: ['과', '와', '와(과)'], 아야: ['아', '야', ''], 이: ['이', '', ''], 으로: ['으로', '로', '(으)로'], 이랑: ['이랑', '랑', '(이)랑'] };
  function fill(text, values = {}) {
    let whole = true;
    const out = String(text).replace(/\{([a-z]+)(?::([^}]+))?\}/g, (all, name, part) => {
      const v = values[name]; if (v == null || v === '') { whole = false; return ''; } if (!part) return v;
      const p = PARTS[part], end = ending(v); if (!p) { whole = false; return ''; }
      return v + (end === null ? p[2] : part === '으로' && end === 8 ? p[1] : p[end ? 0 : 1]);
    });
    return whole ? out : null;
  }
  // A colour of the picture as one would call it; null when none stands out. (The same limits as the walks', js/hall-cat-walk.js.)
  const COLOURS = [['yellow', 42, 68, 0.38, 0.5, '노랑'], ['blue', 205, 255, 0.32, 0.22, '파랑'], ['pink', 315, 350, 0.22, 0.6, '분홍'], ['green', 75, 165, 0.25, 0.2, '초록'], ['orange', 18, 41, 0.55, 0.55, '주황'], ['sky blue', 175, 215, 0.2, 0.6, '하늘색'], ['red', 350, 377, 0.55, 0.35, '빨강'], ['purple', 256, 314, 0.22, 0.22, '보라']];
  function colour(list) {
    for (const hex of list || []) {
      const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); if (!m) continue;
      const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, s = hi ? d / hi : 0; if (!d) continue;
      let h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4); if (h < 17) h += 360;
      const c = COLOURS.find(k => h >= k[1] && h <= k[2] && s >= k[3] && hi >= k[4]); if (c) return ko() ? c[5] : c[0];
    }
    return null;
  }
  // What stands in the middle of a sentence is written small, but for names.
  const small = t => (ko() ? t : t.replace(/\b(?!(?:Siamese|Persian|Russian|Blue|Scottish|Fold|Munchkin|Bengal)\b)[A-Z]/g, c => c.toLowerCase())), titled = t => { const s = String(t || '').trim(); return !s ? null : ko() ? `‘${s}’` : `“${s}”`; };
  const plantWords = () => (H.gardenUi && H.gardenUi.words) || null;
  function values({ one, mind, colors } = {}) {
    const f = (mind && mind.facts) || {}, w = plantWords(), kind = one && one.cat && H.catPlan ? H.catPlan.kind(one.cat) : null, trick = f.cat && f.cat.trick && H.catPlan ? H.catPlan.trick(f.cat.trick) : null, at = one && one.art && one.art.work;
    let that = null; try { that = w && one && one.plant ? small(w.what(one.plant)) : null; } catch (e) { /* not a plant this page knows */ }
    const art = one && one.doing && ['view', 'straighten', 'dust'].includes(one.doing) && at ? titled(at.title) : null;
    return { cat: f.cat && f.cat.name ? f.cat.name : null, trick: trick ? titled(word(trick.name)) : null, plant: w && f.plant && f.plant.grown && f.plant.kind ? w.kind(f.plant.kind) && small(w.kind(f.plant.kind)) : null, kind: kind ? small(word(kind.name)) : null, that, color: art ? colour(colors) : null, here: art, flower: f.flower ? titled(f.flower.title) : null };
  }
  const saying = (line, v) => ({ ...v, work: line.work === 'flower' ? v.flower : line.work === 'here' ? v.here : null });
  function work(line, { one, mind }) {
    if (line.work === 'here') { const w = one && one.art && one.art.work; return w ? { id: w.id, title: w.title } : null; }
    const f = line.work === 'flower' && mind && mind.facts && mind.facts.flower; return f && f.work != null ? { id: f.work && typeof f.work === 'object' ? f.work.id : f.work, title: f.title } : null;
  }

  // ==================== choosing ====================
  const DAYS = ['new', 'known', 'friend', 'close'], seen = new Map(), answered = new Set(), passed = new Set();       // of this visit
  const bondOf = (mind, who) => (mind && mind.of && mind.of[who]) || { met: false, warm: 'new', days: null, heard: [], told: {} };
  const any = (want, is) => want == null || (Array.isArray(want) ? want.includes(is) : want === is);
  function facts(mind, bond, next) {
    const f = (mind && mind.facts) || {}, s = new Set(), put = (yes, key) => { if (yes) s.add(key); };
    put(f.cat, 'cat'); put(!f.cat && !f.guest && mind, 'nocat'); put(f.cat && f.cat.nature, `nature:${f.cat && f.cat.nature}`); put(f.cat && f.cat.trick, 'trick'); put(f.cat && f.walked, 'walked');
    put(f.plant && !f.plant.grown, 'growing'); put(f.plant && f.plant.grown && f.plant.kind, 'plant'); put(f.plants >= 3, 'many'); put(f.pots, 'pots'); put(f.flower, 'flower'); put(f.home, 'home'); put(f.home, `home:${f.home}`);
    put(f.guest, 'guest'); put(mind && !f.guest, 'member'); put(f.fresh && !f.guest, 'fresh'); put(bond.met && bond.days >= 1, 'again'); put(f.mail && !f.guest, `${NEWS}${f.mail}`); put(next, `next:${next}`);
    const w = H.workshopData && H.workshopData.state, made = new Set(w ? [...(w.made || []), ...(w.wand ? ['wand'] : [])] : []); put(made.size, 'made'); for (const k of made) s.add(`made:${k}`); return s;
  }
  const mine = who => { if (!seen.has(who)) seen.set(who, []); return seen.get(who); };
  const news = l => [].concat(l.at.fact || []).some(f => f.startsWith(NEWS)), knows = new Set();           // knows: who has told me already, in this visit, that something waits for me
  // Whether all it asks for is so, and there is a word for everything it names.
  function fits(line, c) {
    const a = line.at; if (!(any(a.doing, c.doing) || (a.doing === 'picnic' && c.picnic)) || !any(a.sky, c.sky) || !any(a.room, c.room)) return false;
    if (a.warm && DAYS.indexOf(c.warm) < DAYS.indexOf(a.warm)) return false;
    if (a.fact && ![].concat(a.fact).every(f => c.facts.has(f))) return false; if (news(line) && knows.has(line.who)) return false;
    if (a.told && (c.told[a.told[0]] !== a.told[1] || answered.has(`${line.who} ${a.told[0]}`))) return false;
    if (line.ask && Object.prototype.hasOwnProperty.call(c.told, line.key)) return false;       // (I have said so already)
    const v = saying(line, c.values); return fill(word(line.say), v) !== null && (!line.ask || line.ask.every(k => fill(word(k.text), v) !== null && fill(word(k.back), v) !== null));
  }
  const about = l => (news(l) ? 'news' : l.at.doing === 'picnic' ? 'picnic' : l.at.told ? 'told' : l.at.doing ? 'doing' : l.at.fact ? 'fact' : l.at.sky ? 'sky' : l.at.warm ? 'warm' : l.at.room ? 'room' : 'any');
  // A mat beside it is not there every day, so that is said before all else. What it does just now comes first, then what it remembers and the weather, then anything: by how much more often, not always.
  const WORTH = { news: 9, picnic: 4.6, doing: 3.1, told: 2.6, fact: 2.3, sky: 2.3, warm: 1.9, room: 1.1, any: 0.9 };
  function rng(seed) { let s = Math.floor((Number(seed) || 0) * 4294967296) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function context({ who, one, sky, next, mind, room, colors }) {
    const bond = bondOf(mind, who); return { doing: one ? one.doing : null, picnic: !!one && one.picnic === true, sky: sky || null, room: room || null, warm: bond.warm || 'new', facts: facts(mind, bond, next), told: { ...(bond.told || {}) }, met: !!bond.met || mine(who).length > 0, heard: [...(bond.heard || []).filter(k => !mine(who).includes(k)), ...mine(who)], values: values({ one, mind, colors }) };
  }
  function pick(q) {
    const all = ALL[q.who], c = context(q), r = rng(q.seed == null ? Math.random() : q.seed); if (!all) return null;
    if (!c.met) return all.find(l => l.at.first && fits(l, c)) || all.find(l => l.at.first && !l.at.fact);
    // One question a talk is enough: the second line of a talk asks nothing if it can do so.
    const can = all.filter(l => !l.at.first && fits(l, c)), old = new Map(c.heard.map((k, i) => [k, i])), fresh = can.filter(l => !old.has(l.key) || news(l)), last = q.last || null;
    let list = fresh; if (!list.length) { const n = c.heard.length, long = can.filter(l => n - old.get(l.key) > Math.min(8, can.length / 2)); list = long.length ? long : can.filter(l => l.key !== c.heard[n - 1]); if (!list.length) list = can; }       // all heard: what was longest ago
    let best = null, most = -Infinity;
    for (const l of list) {
      const w = WORTH[about(l)] + (Array.isArray(l.at.fact) ? 0.7 : 0) - (last && about(last) === about(l) ? 1.6 : 0) - (last && last.ask && l.ask ? 1.2 : 0) + r() * 2.4 - (fresh.length ? 0 : old.get(l.key) / Math.max(1, c.heard.length) * 1.5);
      if (w > most) { most = w; best = l; }
    }
    return best;
  }
  function pass(q) {
    if (passed.has(q.who) || !PASS[q.who]) return null; const c = context(q), r = rng(q.seed == null ? Math.random() : q.seed); let best = null, most = -Infinity;
    for (const l of PASS[q.who]) if (fits(l, c)) { const w = WORTH[about(l)] + r() * 2.4; if (w > most) { most = w; best = l; } }
    if (best) passed.add(q.who); return best;
  }
  const bye = (who, seed) => { const l = BYE[who]; return l ? l[Math.floor(rng(seed == null ? Math.random() : seed)() * l.length)] : null; };
  function heard(who, line, answer) { const l = mine(who), i = l.indexOf(line); if (i >= 0) l.splice(i, 1); l.push(line); if (answer) answered.add(`${who} ${line}`); const said = (ALL[who] || []).find(o => o.key === line); if (said && news(said)) knows.add(who); }
  // The whole of a line, ready to be shown: null if a word is missing after all.
  const text = (line, pair, q) => fill(word(pair), saying(line, values(q)));

  H.folkLines = Object.freeze({ pick, pass, bye, heard, fill, values, word, text, work, ending, about, ALL, PASS, BYE });
})(window.Hall = window.Hall || {});
