// Everything a doll can wear, every snack, and the cat's treats (2026-12-24). Shared by the
// exhibition hall (js/hall*.js) and by the games' result screens
// (js/item-reward.js), so it stands alone: no dependencies, one global.
//
// The names sit here in both languages, next to the key, instead of ~190
// lines in js/i18n — the same choice as before for a long list of names that
// belongs to one object.
//
//   key   what the database stores (hall_item_catalog in supabase_hall.sql
//         must hold the same keys) and what js/hall-items.js models
//         (what is worn below the neck: js/hall-items2.js)
//   slot  'head' | 'face' | 'neck' | 'bracelet' | 'watch' | 'hands' | 'waist' |
//         'back' (H.WEAR in js/hall-core.js) — one worn per slot — or 'snack',
//         which the doll eats, or 'cat', which only the hall's cat does
//   type  snacks only: 'drink' | 'bite' | 'sweet'
//   season  'xmas' for what is only handed out round Christmas, 'made' for what is made in the workshop alone, else null. It
//         says where a thing came from, no more: whoever has it keeps it.
//   note  [ko, en] for what not everybody knows, else null: one short line on
//         what the thing is. Shown on the reward card, in the wardrobe and in
//         the bags. Only what a source worth trusting says.
//   made  (not a column) whether that is the workshop: season is 'made'.
//
// ORDER MATTERS: an item's position in this list is its cell in the picture
// sheet /hall/items.webp (HALL_SHEET.cols per row, left to right, top to
// bottom), made from the 3D models by tools/hall-items-sheet.js. Add new
// items at the END and run that tool again.
"use strict";
(function () {
  const list = [
    // ---- head: sprouts, ribbons, flowers ----
    ['sprout', 'head', '새싹', 'Sprout'],
    ['sprout_bloom', 'head', '꽃 핀 새싹', 'Blooming sprout'],
    ['clover', 'head', '네잎클로버', 'Four-leaf clover'],
    ['ribbon_red', 'head', '빨간 리본', 'Red ribbon'],
    ['ribbon_pink', 'head', '분홍 리본', 'Pink ribbon'],
    ['ribbon_sky', 'head', '하늘색 리본', 'Sky-blue ribbon'],
    ['ribbon_dot', 'head', '물방울 리본', 'Polka-dot ribbon'],
    ['hairpin_cherry', 'head', '체리 머리핀', 'Cherry hairpin'],
    ['flower_crown', 'head', '꽃 화관', 'Flower crown'],
    // ---- head: hats for every age ----
    ['fedora_brown', 'head', '갈색 중절모', 'Brown fedora'],
    ['fedora_black', 'head', '검은 중절모', 'Black fedora'],
    ['fedora_cream', 'head', '크림색 중절모', 'Cream fedora'],
    ['bowler', 'head', '둥근 중산모', 'Bowler hat'],
    ['top_hat', 'head', '실크해트', 'Top hat'],
    ['flat_cap', 'head', '헌팅캡', 'Flat cap'],
    ['beret_coral', 'head', '산호색 베레모', 'Coral beret'],
    ['beret_navy', 'head', '남색 베레모', 'Navy beret'],
    ['brim_white', 'head', '챙 넓은 흰 모자', 'White wide-brim hat'],
    ['brim_ribbon', 'head', '리본 챙모자', 'Ribboned sun hat'],
    ['cloche', 'head', '클로슈 모자', 'Cloche hat'],
    ['straw_hat', 'head', '밀짚모자', 'Straw hat'],
    ['bucket_hat', 'head', '버킷햇', 'Bucket hat'],
    ['cap_blue', 'head', '파란 야구 모자', 'Blue cap'],
    ['cap_kinder', 'head', '노란 유치원 모자', 'Yellow kindergarten hat'],
    ['beanie_pom', 'head', '방울 털모자', 'Pom-pom beanie'],
    ['beanie_mint', 'head', '민트색 비니', 'Mint beanie'],
    ['baby_bonnet', 'head', '아기 보닛', 'Baby bonnet'],
    ['headscarf', 'head', '꽃무늬 두건', 'Floral headscarf'],
    ['chef_hat', 'head', '요리사 모자', "Chef's hat"],
    ['sailor_hat', 'head', '세일러 모자', 'Sailor hat'],
    ['wizard_hat', 'head', '마법사 모자', 'Wizard hat'],
    ['party_hat', 'head', '고깔모자', 'Party hat'],
    ['crown', 'head', '작은 왕관', 'Little crown'],
    ['gat', 'head', '갓', 'Gat, a Korean horsehair hat'],
    ['jobawi', 'head', '조바위', 'Jobawi, a Korean winter bonnet'],
    ['grad_cap', 'head', '학사모', 'Graduation cap'],
    ['santa_hat', 'head', '산타 모자', 'Santa hat'],
    // ---- head: animals and the rest ----
    ['cat_ears', 'head', '고양이 귀', 'Cat ears'],
    ['bunny_ears', 'head', '토끼 귀', 'Bunny ears'],
    ['bear_ears', 'head', '곰 귀', 'Bear ears'],
    ['mushroom_hat', 'head', '버섯 모자', 'Mushroom hat'],
    ['frog_hat', 'head', '개구리 모자', 'Frog hat'],
    ['headphones', 'head', '헤드폰', 'Headphones'],
    ['earmuffs', 'head', '귀마개', 'Earmuffs'],
    // ---- face ----
    ['glasses_round', 'face', '동그란 안경', 'Round glasses'],
    ['glasses_horn', 'face', '뿔테 안경', 'Horn-rimmed glasses'],
    ['glasses_gold', 'face', '금테 안경', 'Gold-rimmed glasses'],
    ['glasses_half', 'face', '반달 돋보기', 'Half-moon readers'],
    ['glasses_cat', 'face', '캣아이 안경', 'Cat-eye glasses'],
    ['shades_black', 'face', '검은 선글라스', 'Black sunglasses'],
    ['shades_yellow', 'face', '노란 선글라스', 'Yellow sunglasses'],
    ['shades_rainbow', 'face', '무지갯빛 선글라스', 'Rainbow sunglasses'],
    ['shades_pink', 'face', '분홍 선글라스', 'Pink sunglasses'],
    ['shades_blue', 'face', '파란 선글라스', 'Blue sunglasses'],
    ['shades_heart', 'face', '하트 선글라스', 'Heart sunglasses'],
    ['glasses_3d', 'face', '3D 안경', '3-D glasses'],
    ['monocle', 'face', '외알 안경', 'Monocle'],
    ['goggles', 'face', '물안경', 'Swim goggles'],
    ['mustache', 'face', '콧수염', 'Moustache'],
    // ---- neck ----
    ['bowtie_red', 'neck', '빨간 나비넥타이', 'Red bow tie'],
    ['bowtie_navy', 'neck', '남색 나비넥타이', 'Navy bow tie'],
    ['bowtie_dot', 'neck', '물방울 나비넥타이', 'Polka-dot bow tie'],
    ['bowtie_check', 'neck', '체크 나비넥타이', 'Checked bow tie'],
    ['bowtie_mint', 'neck', '민트색 나비넥타이', 'Mint bow tie'],
    ['necktie', 'neck', '줄무늬 넥타이', 'Striped necktie'],
    ['neck_ribbon', 'neck', '리본 타이', 'Ribbon tie'],
    ['scarf_red', 'neck', '빨간 목도리', 'Red scarf'],
    ['scarf_stripe', 'neck', '줄무늬 목도리', 'Striped scarf'],
    ['bandana', 'neck', '손수건 스카프', 'Bandana'],
    ['lace_collar', 'neck', '레이스 칼라', 'Lace collar'],
    ['pearls', 'neck', '진주 목걸이', 'Pearl necklace'],
    ['bell_collar', 'neck', '방울 목걸이', 'Bell collar'],
    ['flower_lei', 'neck', '꽃목걸이', 'Flower garland'],
    ['camera', 'neck', '목에 건 카메라', 'Camera on a strap'],
    // ---- snacks ----
    ['juice_orange', 'snack', '오렌지 주스', 'Orange juice', 'drink'],
    ['milk_banana', 'snack', '바나나 우유', 'Banana milk', 'drink'],
    ['milk_strawberry', 'snack', '딸기 우유', 'Strawberry milk', 'drink'],
    ['cocoa', 'snack', '따뜻한 코코아', 'Hot cocoa', 'drink'],
    ['soda', 'snack', '레몬 소다', 'Lemon soda', 'drink'],
    ['barley_tea', 'snack', '보리차', 'Barley tea', 'drink'],
    ['cookie', 'snack', '초코칩 쿠키', 'Chocolate-chip cookie', 'bite'],
    ['chips', 'snack', '감자칩', 'Potato chips', 'bite'],
    ['popcorn', 'snack', '팝콘', 'Popcorn', 'bite'],
    ['pretzel', 'snack', '프레첼', 'Pretzel', 'bite'],
    ['donut', 'snack', '도넛', 'Doughnut', 'bite'],
    ['bungeoppang', 'snack', '붕어빵', 'Bungeoppang, a fish-shaped bun', 'bite'],
    ['tangerine', 'snack', '귤', 'Tangerine', 'bite'],
    ['macaron', 'snack', '마카롱', 'Macaron', 'sweet'],
    ['lollipop', 'snack', '막대사탕', 'Lollipop', 'sweet'],
    ['candy', 'snack', '알사탕', 'Candy', 'sweet'],
    ['cotton_candy', 'snack', '솜사탕', 'Cotton candy', 'sweet'],
    ['jelly', 'snack', '곰 젤리', 'Gummy bear', 'sweet'],
    ['chocolate', 'snack', '초콜릿', 'Chocolate', 'sweet'],
    ['ice_cream', 'snack', '아이스크림', 'Ice cream', 'sweet'],
    // ---- for the cat ----
    ['cat_fish', 'cat', '말린 생선', 'Dried fish'],
    ['cat_tuna', 'cat', '참치 캔', 'Tin of tuna'],
    ['cat_cream', 'cat', '짜 먹는 고양이 간식', 'Creamy cat treat'],
    ['cat_biscuit', 'cat', '고양이 비스킷', 'Cat biscuit'],
    ['cat_milk', 'cat', '고양이 우유', 'Cat milk'],
    ['cat_salmon', 'cat', '연어 한 조각', 'Piece of salmon'],
    // ---- Christmas (2026-12-25) ---- (\u00AD: where a long word may be broken on a narrow tile)
    ['antlers', 'head', '루돌프 뿔 머리띠', 'Reindeer antlers', null, 'xmas'],
    ['tree_hat', 'head', '트리 모자', 'Christmas-tree hat', null, 'xmas'],
    ['snowman_hat', 'head', '눈사람 모자', 'Snowman hat', null, 'xmas'],
    ['elf_hat', 'head', '요정 모자', 'Elf hat', null, 'xmas'],
    ['gift_bow', 'head', '선물 리본', 'Gift bow', null, 'xmas'],
    ['glasses_snow', 'face', '눈꽃 안경', 'Snowflake glasses', null, 'xmas'],
    ['glasses_star', 'face', '별 안경', 'Star glasses', null, 'xmas'],
    ['scarf_xmas', 'neck', '크리스마스 목도리', 'Christmas scarf', null, 'xmas'],
    ['wreath_collar', 'neck', '리스 목걸이', 'Wreath collar', null, 'xmas'],
    ['gingerbread', 'snack', '진저브레드 쿠키', 'Ginger\u00ADbread cookie', 'bite', 'xmas'],
    ['candy_cane', 'snack', '지팡이 사탕', 'Candy cane', 'sweet', 'xmas'],
    ['yule_log', 'snack', '통나무 케이크', 'Yule log', 'sweet', 'xmas'],
    ['cocoa_marsh', 'snack', '마시멜로 핫초코', 'Hot chocolate with marsh\u00ADmallows', 'drink', 'xmas'],
    ['cat_snowman', 'cat', '눈사람 쿠키', 'Snowman cookie', null, 'xmas'],
    ['cat_stocking', 'cat', '산타 양말 간식', 'Christmas-stocking treat', null, 'xmas'],
    ['cat_tree', 'cat', '트리 모양 연어', 'Salmon Christmas tree', null, 'xmas'],
    // ---- Jeju (2026-12-26) ---- the island's own words come first, what they mean after them
    ['haenyeo_scarf', 'head', '해녀 물수건', 'Haenyeo diver’s headcloth', null, null, ['물질할 때 머리를 감싸던 하얀 수건', 'The white cloth Jeju’s women divers tied round their heads']],
    ['jeongdong_hat', 'head', '정동벌립', 'Jeong\u00ADdong hat, woven of vines', null, null, ['댕댕이덩굴을 촘촘히 엮은, 챙 넓은 제주 모자', 'A broad Jeju hat, closely woven from creeper vines']],
    ['hareubang_hat', 'head', '돌하르방 모자', 'Stone grand\u00ADfather’s hat', null, null, ['돌하르방은 제주말로 ‘돌할아버지’, 마을을 지키는 석상', 'Dol hareubang, ‘stone grandfather’, keeps a Jeju village safe']],
    ['camellia_pin', 'head', '동백꽃 머리핀', 'Camellia hairpin', null, null, ['추운 겨울에 붉게 피는 꽃, 동백', 'The camellia blooms red in the cold of winter']],
    ['mask_haenyeo', 'face', '왕눈 물안경', 'Wangnun, a diver’s big goggles', null, null, ['알이 하나인 해녀의 큰 물안경, ‘큰눈’이라고도 해요', 'The haenyeo divers’ goggles with one big glass: ‘big eye’']],
    ['tewak_neck', 'neck', '테왁 목걸이', 'Tewak necklace, a diver’s float', null, null, ['테왁은 해녀가 물 위에서 몸을 기대는 둥근 부표', 'A tewak is the round float a haenyeo diver rests on']],
    ['galcheon_scarf', 'neck', '갈천 목도리', 'Galcheon scarf, persim\u00ADmon-dyed', null, null, ['갈천은 풋감 즙으로 물들인 제주의 갈색 천', 'Galcheon is Jeju cloth dyed brown with green persimmons']],
    ['omegi_tteok', 'snack', '오메기떡', 'Omegi-tteok, a Jeju rice cake', 'bite', null, ['차조로 빚어 팥고물을 묻힌 제주 떡', 'Made from millet and rolled in red beans']],
    ['bing_tteok', 'snack', '빙떡', 'Bing-tteok, a buck\u00ADwheat roll', 'bite', null, ['얇은 메밀전에 무나물을 넣고 돌돌 만 떡', 'A thin buckwheat pancake rolled round seasoned radish']],
    ['gwajeul', 'snack', '감귤과즐', 'Gwajeul, a tan\u00ADgerine crisp', 'sweet', null, ['튀긴 반죽에 감귤 시럽과 튀밥을 입힌 한과', 'Fried dough in tangerine syrup and puffed rice']],
    ['bori_gaeyeok', 'snack', '보리개역', 'Bori-gaeyeok, a barley drink', 'drink', null, ['볶은 보리를 갈아 물에 타 먹는 제주의 여름 음식', 'Roasted barley, ground and stirred into water: summer on Jeju']],
    ['dangyuja_tea', 'snack', '댕유지차', 'Daeng\u00ADyuji, a Jeju citrus tea', 'drink', null, ['댕유지는 제주 감귤류 ‘당유자’의 제주말', 'Daengyuji is the island’s word for dangyuja, a big Jeju citrus']],
    ['cat_okdom', 'cat', '옥돔', 'Okdom, a tilefish', null, null, ['제주 차례상에 오르는 귀한 분홍빛 생선', 'A pink fish for the table on Jeju’s feast days']],
    ['cat_jaridom', 'cat', '자리돔', 'Jaridom, little damsel\u00ADfish', null, null, ['제주에서 ‘자리’라고 부르는 작은 물고기', 'A little fish the island simply calls ‘jari’']],
    // ---- wigs (2026-12-26) ---- worn instead of a hat
    ['wig_bob', 'head', '단발머리 가발', 'Bob wig'],
    ['wig_bowl', 'head', '바가지머리 가발', 'Bowl-cut wig'],
    ['wig_side', 'head', '이대팔 가발', 'Side-parting wig'],
    ['wig_spiky', 'head', '삐죽머리 가발', 'Spiky wig'],
    ['wig_curly', 'head', '짧은 곱슬 가발', 'Short curly wig'],
    ['wig_pony', 'head', '포니테일 가발', 'Ponytail wig'],
    ['wig_bun', 'head', '똥머리 가발', 'Top-bun wig'],
    ['wig_braids', 'head', '양갈래 땋은 머리 가발', 'Pigtail-braids wig'],
    ['wig_buns', 'head', '만두머리 가발', 'Double-bun wig'],
    ['wig_perm', 'head', '뽀글파마 가발', 'Tight-perm wig'],
    ['wig_wave', 'head', '긴 웨이브 가발', 'Long wavy wig'],
    ['wig_silver', 'head', '은빛 파마 가발', 'Silver curls wig'],
    ['wig_daenggi', 'head', '댕기머리 가발', 'Daenggi braid wig', null, null, ['댕기는 땋은 머리 끝에 드리는 장식 헝겊', 'A daenggi is the ribbon at the end of a Korean braid']],
    ['wig_sangtu', 'head', '상투 가발', 'Topknot wig', null, null, ['머리를 정수리에 틀고 동곳을 꽂아 망건을 두른 모양', 'A Korean topknot, with its pin and a band of net']],
    ['wig_mohawk', 'head', '무지개 모히칸 가발', 'Rainbow mohawk wig'],
    ['wig_cloud', 'head', '솜사탕 구름 가발', 'Cotton-candy cloud wig'],
    // ---- on the right wrist ----
    ['bracelet_beads', 'bracelet', '알록달록 구슬 팔찌', 'Colourful bead bracelet'],
    ['bracelet_wish', 'bracelet', '소원 실팔찌', 'Wish bracelet'],
    ['bracelet_daisy', 'bracelet', '들꽃 팔찌', 'Daisy bracelet'],
    ['bracelet_pearl', 'bracelet', '진주 팔찌', 'Pearl bracelet'],
    ['bracelet_shell', 'bracelet', '조개 팔찌', 'Seashell bracelet'],
    ['bracelet_bangle', 'bracelet', '금빛 뱅글', 'Golden bangle'],
    ['bracelet_star', 'bracelet', '별 장식 팔찌', 'Star-charm bracelet'],
    // ---- on the left wrist ----
    ['watch_brown', 'watch', '갈색 가죽 시계', 'Brown leather watch'],
    ['watch_yellow', 'watch', '노란 시계', 'Yellow watch'],
    ['watch_digital', 'watch', '네모 전자시계', 'Square digital watch'],
    ['watch_flower', 'watch', '꽃 시계', 'Flower watch'],
    ['watch_cat', 'watch', '고양이 시계', 'Cat watch'],
    ['watch_gold', 'watch', '금빛 시계', 'Golden watch'],
    // ---- on both hands ----
    ['gloves_white', 'hands', '하얀 장갑', 'White gloves'],
    ['mittens_red', 'hands', '빨간 벙어리장갑', 'Red mittens'],
    ['gloves_garden', 'hands', '정원 장갑', 'Gardening gloves'],
    ['gloves_rubber', 'hands', '분홍 고무장갑', 'Pink rubber gloves'],
    ['mittens_snow', 'hands', '눈꽃 벙어리장갑', 'Snowflake mittens'],
    ['gloves_oven', 'hands', '오븐 장갑', 'Oven mitts'],
    ['gloves_lace', 'hands', '레이스 장갑', 'Lace gloves'],
    ['gloves_boxing', 'hands', '권투 장갑', 'Boxing gloves'],
    ['gloves_paws', 'hands', '고양이 발 장갑', 'Cat-paw gloves'],
    // ---- round the waist ----
    ['belt_brown', 'waist', '갈색 벨트', 'Brown belt'],
    ['belt_rope', 'waist', '밧줄 허리띠', 'Rope belt'],
    ['belt_ribbon', 'waist', '리본 허리띠', 'Ribbon belt'],
    ['belt_flower', 'waist', '꽃 허리띠', 'Flower belt'],
    ['belt_star', 'waist', '별 버클 벨트', 'Star-buckle belt'],
    ['belt_brush', 'waist', '화가의 붓 벨트', "Painter's belt"],
    ['belt_champion', 'waist', '챔피언 벨트', 'Champion belt'],
    // ---- on the back ----
    ['cape_red', 'back', '빨간 망토', 'Red cape'],
    ['cape_check', 'back', '체크 망토', 'Checked cape'],
    ['cape_rain', 'back', '노란 비옷 망토', 'Yellow rain cape'],
    ['cape_knit', 'back', '뜨개 망토', 'Knitted cape'],
    ['cape_leaf', 'back', '나뭇잎 망토', 'Leaf cape'],
    ['cape_star', 'back', '별밤 망토', 'Starry-night cape'],
    ['cape_royal', 'back', '임금님 망토', 'Royal cape'],
    ['cape_butterfly', 'back', '나비 날개 망토', 'Butterfly-wing cape'],
    // ---- made in the workshop alone (js/hall-workshop-plan.js): no game, no welcome, no walk gives it ----
    ['cat_cake', 'cat', '고양이 케이크', 'Cat cake', null, 'made'],
  ];
  const items = list.map(([key, slot, ko, en, type, season, note], index) => Object.freeze({ key, slot, ko, en, type: type || null, season: season || null, note: note || null, made: season === 'made', index }));
  const byKey = new Map(items.map(i => [i.key, i]));

  window.HALL_ITEMS = Object.freeze(items);
  // The picture sheet. Its ?v= is part of the address: raise it when the
  // sheet is made again (/hall/* is cached for a week).
  window.HALL_SHEET = Object.freeze({ url: '/hall/items.webp?v=6', cols: 10, rows: Math.ceil(items.length / 10), cell: 128 });
  window.hallItem = key => byKey.get(key) || null;
  window.hallItemName = key => {
    const i = byKey.get(key);
    return i ? (window.CURRENT_LANG === 'ko' ? i.ko : i.en) : '';
  };
  // What it is, in one line; '' for the things that need no telling.
  window.hallItemNote = key => { const i = byKey.get(key); return i && i.note ? i.note[window.CURRENT_LANG === 'ko' ? 0 : 1] : ''; };
  // A <span> showing one item's picture, `size` CSS pixels square. Decorative:
  // the caller writes the name beside it or labels the button.
  window.hallItemPic = (key, size = 64) => {
    const el = document.createElement('span');
    el.className = 'hall-item-pic'; el.setAttribute('aria-hidden', 'true');
    const i = byKey.get(key), S = window.HALL_SHEET;
    el.style.cssText = `display:inline-block;flex:none;width:${size}px;height:${size}px;`;
    if (i) {
      el.style.backgroundImage = `url("${S.url}")`;
      el.style.backgroundSize = `${S.cols * size}px ${S.rows * size}px`;
      el.style.backgroundPosition = `${-(i.index % S.cols) * size}px ${-Math.floor(i.index / S.cols) * size}px`;
    }
    return el;
  };
})();
