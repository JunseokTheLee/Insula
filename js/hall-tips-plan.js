// Hall.tipsPlan — the tip of the day (오늘의 팁, 2027-01-02): what it can tell, and who does what. No drawing, no asking.
// Needs nothing. Fetched after the door is open (data-late).
//
// A MEMBER who comes into the hall for the first time that day is shown ONE card, when it is quiet: something they have not tried
// yet, in two pictures ("do this" → "this happens") and two lines. All of them can be read again from the menu.
//
//   js/hall-tips-data.js     H.tipsData: what I have tried and been shown (database: supabase/updates/0149_tips.sql)
//   js/hall-tips.js          H.tips: the card, the list in the menu, when the card comes, where "Try it" leads
//   css/hall-tips.css        both of them
//   hall/tips/<key>.webp     the two pictures side by side, SIZE high and twice as wide, without any lettering: one file
//                            serves both languages. Made by `node tools/tip-pictures.js`; raise V when they are made again
//
// H.tipsData (every function resolves, none rejects; asks nothing while the option tipsEnabled is off, for a guest, or after the
// database has said there is no such thing):
//   on(settings) -> bool
//   mine() -> { ok, due, tried: Set, shown: Set, muted }    asked for once a visit. due: the database allows a card today
//   shown(key)      its card is up: it does not come by itself again, and no other one comes today
//   did(key)        I have just done it. Call it as often as you like: told to the database once for each key, several together
//   mute(is)        no cards by themselves (the list stays)
//
// A TIP: { key, at, go, press, tap, title, one, two, text }
//   at      where it belongs, for the list: one of PLACES
//   go      where "Try it" leads (js/hall-tips.js, lead): 'yard' 'atelier' 'garden' 'village' 'shop' 'workshop' 'water' 'dance' 'cat' 'camera'
//           'adopt' 'folk'; null: it takes somebody beside me, there is nowhere to lead to
//   press   [icon, key of js/i18n, how]: the button of the hall that does it, drawn onto the first picture in the visitor's language.
//           how: none, a large one of the row below; 'small', one on a card; 'round', only its sticker
//   tap     [x, y] in the first picture, 0..1: the spot to press, a ring (TAPS below; not together with press)
//   title, one, two, text     [ko, en]. one and two stand below the pictures, text below both
//
// The order is the order in which they come. RULES: no number of how many are done or left, no reward, no days in a row, nothing that
// hurries; never on a visit that has already brought a card by itself; only what this member can do now (a yard tip needs a
// yard). A key once used is never renamed or used for something else: the database remembers it.
"use strict";
(function (H) {
  const T = (key, at, go, press, title, one, two, text) => ({ key, at, go, press, tap: null, title, one, two, text });
  const LIST = [
    T('lot', 'home', 'village', ['home', 'lotHere'], ['마을에 내 집 짓기', 'Build your home'], ['빈 집터를 골라요', 'Choose an empty lot'], ['내 집이 생겨요', 'Your home is there'],
      ['아뜰리에 마을에 작은 집과 나만의 정원이 생겨요. 한번 고른 자리는 옮길 수 없어요.', 'You get a little house with a garden of your own in the village. The place cannot be changed later.']),
    T('adopt', 'more', 'adopt', ['heart', 'catLifeClaim', 'small'], ['고양이 찜하고 키우기', 'Make a cat your own'], ['고양이를 찜해요', 'Choose a cat'], ['함께 살아요', 'Live together'],
      ['정원과 마을의 고양이 한 마리를 찜하고 간식을 주며 친해지면 내 아뜰리에에서 함께 살아요.', 'Choose one cat outside, make friends with treats, and it comes to live in your atelier.']),
    T('tent', 'home', 'yard', null, ['텐트에서 쉬기', 'Rest in a tent'], ['텐트를 눌러요', 'Press the tent'], ['쏙 들어가 쉬어요', 'Crawl in and rest'],
      ['마당이나 아뜰리에에 놓은 텐트를 누르면 안으로 들어가 얼굴을 내밀고 쉬어요.', 'Press a tent in your yard or atelier to crawl in and rest with your face peeking out.']),
    T('water', 'garden', 'water', ['squirt', 'waterOffer'], ['물총 싸움', 'Paint splash'], ['바구니 앞에 서요', 'Stand at the basket'], ['물총을 쏘며 놀아요', 'Squirt and play'],
      ['정원의 물총 바구니에서 시작해요. 이젤 곁에 서면 물감이 몇 번이고 다시 차요.', 'It starts at the basket in the garden. Stand by an easel to fill up again, as often as you like.']),
    T('dance', 'together', 'dance', ['dance', 'danceGo'], ['춤추기', 'Dance'], ['표현하기에서 춤을 골라요', 'Choose a dance'], ['함께 춤춰요', 'Dance together'],
      ['춤 네 가지가 있어요. 곁의 사람도 한 번 눌러 같은 박자로 함께 출 수 있어요.', 'There are four dances, and somebody beside you can join in to the same beat.']),
    T('tend', 'garden', 'garden', ['can', 'gardenCanWater'], ['다 자란 꽃 가꾸기', 'Care for a grown plant'], ['다 자란 꽃에 물을 줘요', 'Water a grown plant'], ['둘레가 풍성해져요', 'It grows lush around it'],
      ['다 자란 뒤에도 물을 줄 때마다 들꽃과 풀이 늘어 꽃밭이 점점 풍성해져요.', 'Even when it is fully grown, every watering adds wildflowers and grass around it.']),
    T('draw', 'home', 'atelier', ['palette', 'drawHere'], ['이젤에 그림 그리기', 'Draw at the easel'], ['이젤 앞에 서요', 'Stand at the easel'], ['내 벽에 걸어요', 'Hang it on your wall'],
      ['손가락으로 그린 그림을 아뜰리에 벽에 걸거나 마을 전시장에 전시해 보세요.', 'Draw with a finger, then hang it in your atelier or show it in the village gallery.']),
    T('blot', 'garden', 'garden', ['squirt', 'blotArm'], ['꼬마 얼룩 물들이기', 'Color a little blot'], ['꼬마 얼룩을 만나요', 'Meet a little blot'], ['색이 돌아와 기뻐해요', 'It is happy in color'],
      ['정원과 마을에 가끔 나타나요. 물총으로 물들이면 그림열매를 줘요.', 'They turn up in the garden and village now and then. Color one and it leaves picture fruits.']),
    T('album', 'more', 'camera', ['camera', 'cameraButton', 'round'], ['사진 찍고 모으기', 'Take and keep photos'], ['카메라를 눌러요', 'Press the camera'], ['사진첩에 간직해요', 'Keep it in your album'],
      ['전시실과 정원, 마을 어디서나 찍을 수 있어요. 사진은 휴대폰에도 저장돼요.', 'Take photos anywhere in the hall, garden and village, and save them to your phone.']),
    T('grow', 'home', 'yard', ['yard', 'yardFit'], ['마당 넓히기', 'A bigger yard'], ['소품을 놓아요', 'Put things out'], ['마당이 넓어져요', 'The yard grows'],
      ['마당에 소품을 6개, 10개, 15개 놓을 때마다 넓어져요. 같은 것도 모두 세요.', 'Your yard grows at 6, 10 and 15 things. Several of the same count, too.']),
    T('folk', 'more', 'folk', ['talk', 'folkTalk'], ['주민과 이야기하기', 'Talk with a villager'], ['주민 곁에 서요', 'Stand by a villager'], ['이야기를 나눠요', 'Have a chat'],
      ['새순, 여백, 살구처럼 저마다 다른 주민들이 나눈 이야기를 기억해 줘요.', 'Each villager is different, and remembers what you have talked about.']),
    T('theme', 'home', 'atelier', ['sit', 'atelierFit'], ['테마로 꾸미기', 'Decorate by theme'], ['테마를 골라요', 'Choose a theme'], ['나만의 방이 돼요', 'Make it your own'],
      ['휴양지, 한옥, 우주 등 12가지 테마로 어울리는 가구를 한데 모아 볼 수 있어요.', 'Resort, hanok, space and more: 12 themes bring furniture that goes together.']),
    T('workshop', 'garden', 'workshop', null, ['작은 공방', 'The little workshop'], ['재료를 주워요', 'Pick up materials'], ['고양이 물건을 만들어요', 'Make things for cats'],
      ['정원의 공방에서 보풀과 함께 상자, 침대, 케이크 같은 고양이 물건을 만들어요.', 'Make a box, a bed or a cake for cats with Bopul at the workshop in the garden.']),
    T('hands', 'together', null, ['hands', 'hallHands'], ['손잡고 걷기', 'Walk hand in hand'], ['손을 내밀어요', 'Hold out your hand'], ['나란히 걸어요', 'Walk side by side'],
      ['곁에 다른 회원이 있을 때 손을 내밀어 보세요. 잡아 주면 함께 그림을 보러 가요.', 'When another member is beside you, hold out your hand and see the pictures together.']),
    T('bed', 'home', 'atelier', null, ['침대에 눕기', 'Lie down in bed'], ['침대를 눌러요', 'Press the bed'], ['편하게 누워요', 'Lie down and rest'],
      ['아뜰리에의 침대나 해먹을 누르면 올라가서 편하게 누워 쉬어요.', 'Press a bed or a hammock in your atelier to climb in and lie down.']),
    T('picnic', 'garden', 'garden', ['people', 'picnicOpen'], ['피크닉', 'A picnic'], ['도시락을 준비해요', 'Bring a lunch'], ['함께 둘러앉아요', 'Sit down together'],
      ['공방에서 만든 도시락을 내 간식에서 꺼내면 풀밭에 돗자리를 펴고 넷까지 앉아요.', 'Take a lunch from the workshop out of your snacks: up to four can sit on the blanket.']),
    T('goods', 'garden', 'shop', null, ['바닷가 소품 상점', 'The shop by the sea'], ['상점에 들러요', 'Visit the shop'], ['새 옷을 입어 봐요', 'Try something on'],
      ['그림열매로 간식과 꾸미기, 고양이 옷을 사고, 안 쓰는 것은 팔 수도 있어요.', 'Buy snacks, clothes and cat wear with picture fruits, or sell what you do not use.']),
    T('monster', 'garden', 'village', ['squirt', 'monsterArm'], ['먹보 얼룩 물리치기', 'Beat the Greedy Blot'], ['물총을 들어요', 'Take a squirter'], ['함께 물리쳐요', 'Beat it together'],
      ['하루 두 번쯤 마을이나 정원에 올라와요. 이젤 곁에서 물감을 채우며 함께 쏴요.', 'It comes up in a village or the garden about twice a day. Fill up at an easel and squirt together.']),
    T('tryout', 'home', 'atelier', ['sit', 'atelierFit'], ['놓아 보고 바로 사기', 'Try it, then buy it'], ['가구를 먼저 놓아 봐요', 'Try it in place first'], ['마음에 들면 사요', 'Buy it if you like it'],
      ['꾸미는 동안에는 가지지 않은 가구도 놓아 볼 수 있어요. 산 것만 방에 남아요.', 'While decorating you can place furniture you do not own yet. Only what you buy stays.']),
    T('spot', 'together', null, ['heart', 'hallSpot'], ['마음에 든 곳 함께 고르기', 'Favorite spots together'], ['같은 그림 앞에 서요', 'Stand at the same picture'], ['서로의 하트를 봐요', 'See both hearts'],
      ['곁의 회원과 같은 그림 앞에 서서 마음에 드는 곳을 하나씩 골라 보세요.', 'Stand at a picture with another member and each choose the spot you like.']),
    T('replant', 'home', 'yard', ['sprout', 'gardenShiftGo', 'small'], ['내 정원에서 옮겨 심기', 'Move a plant in your yard'], ['내 식물을 눌러요', 'Press your plant'], ['원하는 곳에 옮겨요', 'Move it where you like'],
      ['집 앞 꽃과 나무를 마당 안 어디로든 끌어 옮겨요. 자란 모습은 그대로예요.', 'Drag flowers and trees anywhere in your yard. They stay just as they have grown.']),
    T('cat', 'more', 'cat', ['sit', 'catLifeSit', 'small'], ['고양이와 나란히 앉기', 'Sit with your cat'], ['내 고양이를 눌러요', 'Press your cat'], ['곁에 함께 앉아요', 'Sit side by side'],
      ['내 고양이를 한 번 더 누르면 카드가 열려요. 거기서 “나란히 앉기”를 골라 보세요.', 'Press your cat once more to open its card, and choose to sit side by side.']),
    T('gate', 'home', 'yard', ['yard', 'yardFit'], ['집 입구 바꾸기', 'Change your gate'], ['입구를 골라요', 'Choose a gate'], ['집이 달라 보여요', 'A new look for home'],
      ['꽃 아치, 나무 대문, 제주 정낭 등으로 바꿔 보세요. 없앨 수도 있어요.', 'A flower arch, a wooden gate, a Jeju jeongnang and more, or none at all.']),
    T('give', 'together', null, ['gift', 'hallPresent'], ['가구 선물하기', 'Give furniture'], ['선물하기를 눌러요', 'Press the present'], ['가구를 건네요', 'Hand it over'],
      ['보관함에 있는 가구를 곁의 회원에게 줄 수 있어요. 꾸미기 아이템도 좋아요.', 'Give furniture from your store to a member beside you, or something to wear.']),
    T('pot', 'garden', 'garden', ['pot', 'gardenPotLiftGo', 'small'], ['식물을 화분에 담기', 'Put a plant in a pot'], ['내 식물을 눌러요', 'Press your plant'], ['다른 곳에 다시 심어요', 'Plant it somewhere else'],
      ['담아 둔 식물은 지도의 보관함에서 기다려요. 물감 없이 다시 심을 수 있어요.', 'It waits in the store on the map, and can be planted again without any paint.']),
    T('commons', 'together', 'village', ['gift', 'commonsGive'], ['마을에 선물하기', 'A gift for the village'], ['빈자리 앞에 서요', 'Stand at an empty place'], ['이웃과 함께 써요', 'Share it with neighbors'],
      ['마을 광장과 길가에 벤치나 가로등을 놓아 보세요. 언제든 다시 거둘 수 있어요.', 'Put a bench or a lamp on the square or by the road. You can take it back any time.']),
  ];
  // Where to press in the first picture (made together with it by tools/tip-pictures.js).
  const TAPS = { tent: [0.71, 0.5], workshop: [0.65, 0.7], bed: [0.65, 0.5], goods: [0.32, 0.49] };
  for (const t of LIST) if (TAPS[t.key]) t.tap = TAPS[t.key];
  const V = 1, SIZE = 360;
  H.tipsPlan = Object.freeze({
    LIST: Object.freeze(LIST.map(Object.freeze)), KEYS: Object.freeze(LIST.map(t => t.key)),
    PLACES: Object.freeze([['home', '내 마당·아뜰리에', 'Your yard and atelier'], ['garden', '정원과 마을', 'Garden and village'], ['together', '함께하기', 'Together'], ['more', '고양이와 그 밖', 'Cats and more']]),
    SIZE, V, file: key => `/hall/tips/${key}.webp?v=${V}`, of: key => LIST.find(t => t.key === key) || null,
    say: pair => pair[window.CURRENT_LANG === 'ko' ? 0 : 1],
  });
})(window.Hall = window.Hall || {});
