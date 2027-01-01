// What there is for an atelier (2026-12-25): furniture, small things, things
// for the walls, rugs, wallpapers and floorings. Plain data without any
// dependency: the hall reads it, and so does tools/atelier-items.js, which
// prints the rows of the database's own list (key, kind, price) from it.
// The agreement on the fields is in js/hall-atelier-plan.js; besides those:
//
//   small   a small thing: it may also stand ON a table (js/hall-atelier-place.js)
//   top     the height of the surface small things may stand on, as large as w by d
//   low     0.5 m or lower: nothing to look over
//   over    a wall thing that goes round a window (nothing else may cover one)
//   cat     [x, y, z] where a cat lies on it, in the thing's own space (front +z)
//   flat    one walks over it
//   made    made in the workshop (js/hall-workshop-plan.js) and to be had nowhere else: its price is null, and no shop, no treasure, no
//           present box has it; nobody takes it back either
//   told    nobody has one before the database says so, though it costs nothing: what it is for comes with an update of the database
//           (toOwned in js/hall-atelier-data.js), and until then a room with it in it could not be saved
//   theme   which of ATELIER_THEMES it belongs to: a room, a house and a yard of one piece (2027-01-02, by the site owner's wish: every home with a character of its own)
//   out     it may stand in the yard as well (js/hall-yard-plan.js, may)
//   rolls   its radius: a cat rolls it about, so it is drawn by itself while it lies on the floor (js/hall-atelier-room.js, land.loose)
//   say     [ko, en] a line on what it is, for things not everybody knows; shown
//           where one looks at it alone. Only what is sure
//
// Kinds 'yard', 'fence', 'steps' and 'gate' are for the yard of one's house and cannot
// stand in the atelier (window.atelierIndoors).
//
// The names sit here in both languages, as in js/hall-catalog.js.
//
// ORDER MATTERS: a thing's position is its cell in the picture sheets
// (ATELIER_SHEET: 150 to a sheet, one file each, fetched when one of them is shown). Add new ones at the END, model them in
// js/hall-atelier-things*.js or -more*.js, run `node tools/atelier-items.js` and raise the
// sheets' ?v=. A key once sold is never renamed or taken out.
"use strict";
(function () {
  const list = [
    // key, kind, group, price, ko, en, w, d, h, more
    // ---- to sit on ----
    ['stool_oak', 'floor', 'seat', 0, '참나무 스툴', 'Oak stool', 0.42, 0.42, 0.44, { seats: 1 }],
    ['stool_mushroom', 'floor', 'seat', 12, '버섯 스툴', 'Mushroom stool', 0.52, 0.52, 0.44, { seats: 1 }],
    ['cushion_pile', 'floor', 'seat', 10, '방석 더미', 'Pile of cushions', 0.64, 0.64, 0.46, { seats: 1 }],
    ['chair_wood', 'floor', 'seat', 20, '나무 의자', 'Wooden chair', 0.48, 0.56, 0.94, { seats: 1 }],
    ['armchair_butter', 'floor', 'seat', 34, '버터색 안락의자', 'Butter armchair', 1.02, 0.86, 0.84, { seats: 1 }],
    ['rocking_chair', 'floor', 'seat', 38, '흔들의자', 'Rocking chair', 0.62, 1, 1.1, { seats: 1 }],
    ['swing_chair', 'floor', 'seat', 66, '라탄 그네 의자', 'Rattan swing chair', 1, 1, 1.96, { seats: 1 }],
    ['sofa_cream', 'floor', 'seat', 60, '포근한 크림 소파', 'Cosy cream sofa', 1.8, 0.86, 0.84, { seats: 2 }],
    ['sofa_shell', 'floor', 'seat', 76, '조개 소파', 'Seashell sofa', 1.74, 0.9, 1.04, { seats: 2 }],
    ['sofa_cloud', 'floor', 'seat', 90, '구름 소파', 'Cloud sofa', 2.48, 1, 1.06, { seats: 3 }],
    // ---- tables ----
    ['table_round', 'floor', 'table', 24, '둥근 탁자', 'Round table', 0.9, 0.9, 0.7, { top: 0.68 }],
    ['table_side', 'floor', 'table', 15, '작은 곁탁자', 'Little side table', 0.5, 0.5, 0.54, { top: 0.54 }],
    ['table_tea', 'floor', 'table', 26, '찻상', 'Tea table', 0.86, 0.68, 0.52, { low: true }],
    ['desk', 'floor', 'table', 40, '서랍 달린 책상', 'Desk with drawers', 1.3, 0.66, 0.72, { top: 0.72 }],
    ['cake_stand', 'floor', 'table', 36, '케이크 진열대', 'Cake display', 0.84, 0.56, 1.14, {}],
    // ---- beds ----
    ['bed_cozy', 'floor', 'bed', 80, '포근한 침대', 'Cosy bed', 1.2, 2, 0.94, { seats: 1 }],
    ['bed_canopy', 'floor', 'bed', 100, '캐노피 침대', 'Canopy bed', 1.44, 2.04, 2.04, { seats: 1 }],
    ['hammock', 'floor', 'bed', 62, '해먹', 'Hammock', 2.3, 0.86, 1.2, { seats: 1 }],
    ['tent', 'floor', 'bed', 70, '놀이 텐트', 'Play tent', 1.28, 1.32, 1.78, {}],
    // ---- to keep things in ----
    ['bookcase', 'floor', 'shelf', 45, '책장', 'Bookcase', 0.98, 0.34, 1.66, {}],
    ['drawers', 'floor', 'shelf', 36, '서랍장', 'Chest of drawers', 0.92, 0.5, 0.84, { top: 0.84 }],
    ['coat_rack', 'floor', 'shelf', 20, '옷걸이', 'Coat stand', 0.58, 0.58, 1.58, {}],
    ['paint_shelf', 'floor', 'shelf', 40, '물감 선반', 'Paint shelf', 0.94, 0.34, 1.36, {}],
    ['books', 'floor', 'shelf', 6, '책 더미', 'Pile of books', 0.32, 0.26, 0.3, { small: true }],
    ['yarn_basket', 'floor', 'shelf', 9, '털실 바구니', 'Basket of yarn', 0.36, 0.36, 0.38, { small: true }],
    // ---- for making things ----
    ['easel_painting', 'floor', 'art', 30, '그림이 놓인 이젤', 'Easel with a painting', 0.68, 0.72, 1.5, {}],
    ['easel_blank', 'floor', 'art', 22, '빈 캔버스 이젤', 'Easel with a blank canvas', 0.64, 0.72, 1.5, {}],
    ['brush_jar', 'floor', 'art', 7, '붓통', 'Jar of brushes', 0.18, 0.18, 0.44, { small: true }],
    ['paint_pots', 'floor', 'art', 8, '물감통 더미', 'Pots of paint', 0.44, 0.26, 0.32, { small: true }],
    ['palette_wall', 'wall', 'art', 10, '벽걸이 팔레트', 'Palette for the wall', 0.62, 0.06, 0.5, {}],
    ['workbench', 'floor', 'art', 48, '목공 작업대', 'Workbench', 1.48, 0.8, 0.96, {}],
    ['statue', 'floor', 'art', 44, '석고 조각상', 'Plaster statue', 0.52, 0.5, 1.3, {}],
    ['pottery_wheel', 'floor', 'art', 46, '물레', "Potter's wheel", 0.8, 0.64, 0.92, {}],
    ['sewing_machine', 'floor', 'art', 50, '발재봉틀', 'Treadle sewing machine', 1, 0.5, 1.04, {}],
    ['dress_form', 'floor', 'art', 30, '재봉 마네킹', "Dressmaker's dummy", 0.46, 0.52, 1.44, {}],
    ['loom', 'floor', 'art', 40, '직조틀', 'Weaving loom', 0.94, 0.5, 1.26, {}],
    // ---- light ----
    ['lamp_floor', 'floor', 'light', 26, '스탠드 조명', 'Floor lamp', 0.52, 0.52, 1.52, {}],
    ['lamp_desk', 'floor', 'light', 14, '탁상 조명', 'Table lamp', 0.22, 0.3, 0.44, { small: true }],
    ['lamp_paper', 'floor', 'light', 22, '한지 등', 'Paper lantern', 0.4, 0.4, 0.94, {}],
    ['candles', 'floor', 'light', 6, '초 세 자루', 'Three candles', 0.32, 0.22, 0.3, { small: true }],
    ['lamp_moon', 'floor', 'light', 15, '초승달 조명', 'Moon lamp', 0.3, 0.18, 0.4, { small: true }],
    ['string_lights', 'wall', 'light', 16, '줄전구', 'String lights', 1.78, 0.06, 0.44, {}],
    ['fireplace', 'floor', 'light', 95, '벽난로', 'Fireplace', 1.42, 0.52, 1.16, { top: 1.16 }],
    // ---- plants ----
    ['plant_monstera', 'floor', 'plant', 22, '몬스테라 화분', 'Monstera', 0.66, 0.68, 1.2, {}],
    ['plant_lemon', 'floor', 'plant', 28, '레몬나무', 'Lemon tree', 0.72, 0.72, 1.4, {}],
    ['plant_snake', 'floor', 'plant', 16, '산세베리아', 'Snake plant', 0.34, 0.34, 0.84, {}],
    ['plant_cactus', 'floor', 'plant', 8, '꽃 핀 선인장', 'Blooming cactus', 0.26, 0.18, 0.34, { small: true }],
    ['plant_tulips', 'floor', 'plant', 9, '튤립 꽃병', 'Vase of tulips', 0.26, 0.22, 0.46, { small: true }],
    ['plant_tray', 'floor', 'plant', 10, '다육이 삼 형제', 'Three little succulents', 0.46, 0.18, 0.18, { small: true }],
    ['plant_hanging', 'wall', 'plant', 15, '벽걸이 아이비', 'Hanging ivy', 0.5, 0.4, 0.8, {}],
    // ---- music, play, animals ----
    ['piano', 'floor', 'play', 100, '피아노', 'Piano', 1.46, 1.04, 1.34, { seats: 1 }],
    ['guitar', 'floor', 'play', 24, '기타', 'Guitar', 0.38, 0.4, 1.02, {}],
    ['gramophone', 'floor', 'play', 42, '축음기', 'Gramophone', 0.6, 0.54, 1.32, {}],
    ['radio', 'floor', 'play', 14, '옛날 라디오', 'Old radio', 0.44, 0.22, 0.36, { small: true }],
    ['aquarium', 'floor', 'play', 56, '어항', 'Fish tank', 0.92, 0.46, 1.12, {}],
    ['globe', 'floor', 'play', 13, '지구본', 'Globe', 0.34, 0.28, 0.4, { small: true }],
    ['telescope', 'floor', 'play', 48, '망원경', 'Telescope', 0.68, 0.78, 1.36, {}],
    ['rocking_horse', 'floor', 'play', 36, '흔들 목마', 'Rocking horse', 0.4, 0.98, 0.9, {}],
    ['toy_train', 'floor', 'play', 30, '장난감 기차', 'Toy train', 1.18, 0.86, 0.28, { low: true }],
    ['blocks', 'floor', 'play', 7, '나무 블록', 'Building blocks', 0.38, 0.28, 0.32, { small: true }],
    ['bear', 'floor', 'play', 12, '곰 인형', 'Teddy bear', 0.36, 0.34, 0.42, { small: true }],
    ['cat_house', 'floor', 'play', 44, '고양이 집', 'House for the cat', 0.84, 0.74, 0.82, { cat: [0, 0.12, 0.06] }],
    ['cat_tower', 'floor', 'play', 58, '캣타워', 'Cat tower', 0.82, 0.6, 1.52, { cat: [0.22, 1.40, -0.05] }],
    // ---- for the wall ----
    ['clock_wall', 'wall', 'wall', 14, '고양이 벽시계', 'Cat wall clock', 0.42, 0.1, 0.56, {}],
    ['mirror_wall', 'wall', 'wall', 26, '물결 거울', 'Wavy mirror', 0.62, 0.08, 0.9, {}],
    ['shelf_wall', 'wall', 'wall', 20, '벽 선반', 'Wall shelf', 0.92, 0.2, 0.32, {}],
    ['garland', 'wall', 'wall', 10, '깃발 가랜드', 'Bunting', 1.74, 0.04, 0.4, {}],
    ['poster_shapes', 'wall', 'wall', 8, '도형 포스터', 'Poster of shapes', 0.6, 0.04, 0.8, {}],
    ['poster_waves', 'wall', 'wall', 8, '물결 포스터', 'Poster of waves', 0.6, 0.04, 0.8, {}],
    ['kite_wall', 'wall', 'wall', 12, '방패연', 'Korean shield kite', 0.54, 0.02, 0.88, {}],
    ['curtain', 'wall', 'wall', 30, '창문 커튼', 'Window curtains', 2.1, 0.14, 2.84, { over: true }],
    // ---- rugs ----
    ['rug_round', 'rug', 'rug', 18, '동그란 러그', 'Round rug', 1.8, 1.8, 0.02, {}],
    ['rug_stripe', 'rug', 'rug', 16, '줄무늬 러그', 'Striped rug', 1.9, 1.2, 0.02, {}],
    ['rug_flower', 'rug', 'rug', 24, '꽃 러그', 'Flower rug', 1.7, 1.7, 0.02, {}],
    ['rug_cloud', 'rug', 'rug', 22, '구름 러그', 'Cloud rug', 2.0, 1.25, 0.02, {}],
    ['rug_heart', 'rug', 'rug', 20, '하트 러그', 'Heart rug', 1.4, 1.25, 0.02, {}],
    // ---- wallpapers and floorings ----
    ['paper_cream', 'paper', 'surface', 0, '크림색 벽', 'Cream walls', 0, 0, 0, {}],
    ['paper_stripe', 'paper', 'surface', 20, '줄무늬 벽지', 'Striped wallpaper', 0, 0, 0, {}],
    ['paper_dots', 'paper', 'surface', 20, '물방울 벽지', 'Polka-dot wallpaper', 0, 0, 0, {}],
    ['paper_flower', 'paper', 'surface', 28, '꽃무늬 벽지', 'Flowered wallpaper', 0, 0, 0, {}],
    ['paper_leaf', 'paper', 'surface', 28, '나뭇잎 벽지', 'Leafy wallpaper', 0, 0, 0, {}],
    ['paper_star', 'paper', 'surface', 34, '별구름 벽지', 'Star and cloud wallpaper', 0, 0, 0, {}],
    ['boards_oak', 'boards', 'surface', 0, '참나무 마루', 'Oak boards', 0, 0, 0, {}],
    ['boards_white', 'boards', 'surface', 24, '우윳빛 마루', 'Milk-white boards', 0, 0, 0, {}],
    ['boards_herring', 'boards', 'surface', 32, '헤링본 마루', 'Herringbone floor', 0, 0, 0, {}],
    ['tiles_check', 'boards', 'surface', 28, '체크 타일', 'Chequered tiles', 0, 0, 0, {}],
    ['tiles_terra', 'boards', 'surface', 28, '테라코타 타일', 'Terracotta tiles', 0, 0, 0, {}],
    // ---- of old Jeju (updates/0077_jeju_items.sql) ----
    ['mulheobeok', 'floor', 'shelf', 18, '물허벅', 'Jeju water jar', 0.41, 0.41, 0.4, { say: ['제주에서 물을 길어 나르던 항아리예요. 대바구니에 담아 등에 졌어요', 'A jar for fetching water on Jeju, carried on the back in a bamboo basket'] }],
    ['aegi_gudeok', 'floor', 'bed', 34, '애기구덕', 'Jeju bamboo cradle', 0.99, 0.43, 0.44, { say: ['아기를 눕히고 흔들어 재우던 제주의 대나무 요람이에요', 'The bamboo cradle babies were rocked to sleep in on Jeju'] }],
    ['jeju_gwe', 'floor', 'shelf', 38, '제주궤', 'Jeju wooden chest', 0.88, 0.46, 0.6, { top: 0.6, say: ['옷이나 책을 넣어 두던 제주의 나무 궤예요. 앞이 반만 열려요', 'A wooden chest of Jeju for clothes and books; the upper half of its front opens'] }],
    ['nambange', 'floor', 'art', 36, '남방애', 'Jeju wooden mortar', 1.08, 1.08, 1.08, { say: ['여럿이 둘러서서 곡식을 찧던 제주의 커다란 나무 방아예요', 'A great wooden mortar of Jeju, where several people pounded grain together'] }],
    ['maetdol', 'floor', 'art', 16, '맷돌', 'Basalt hand mill', 0.44, 0.44, 0.32, { small: true, say: ['윗돌을 돌려 곡식을 갈아요. 제주에서는 현무암으로 만들었어요', 'Turn the upper stone and it grinds grain. On Jeju they were made of basalt'] }],
    ['hareubang_mini', 'floor', 'art', 24, '작은 돌하르방', 'Little stone grandfather', 0.27, 0.25, 0.42, { small: true, say: ['옛 제주의 성문 앞에 서 있던 돌하르방을 작게 만들었어요', 'A small dol hareubang, the stone figure that stood before the old town gates of Jeju'] }],
    ['teu_model', 'floor', 'play', 20, '테우 모형', 'Model of a Jeju raft', 0.48, 0.24, 0.44, { small: true, say: ['통나무를 엮어 만든 제주의 뗏목 배, 테우의 모형이에요', 'A model of a teu, the log raft people of Jeju went fishing on'] }],
    ['tewak_wall', 'wall', 'wall', 15, '테왁과 망사리', "Haenyeo's float and net", 0.4, 0.27, 0.88, { say: ['해녀가 안고 헤엄치는 테왁과, 딴 것을 담는 그물 망사리예요', 'The float a haenyeo holds on to as she swims, and the net for what she gathers'] }],
    ['galcheon_rug', 'rug', 'rug', 24, '갈천 조각 러그', 'Persimmon-dyed patchwork rug', 1.9, 1.3, 0.02, { say: ['풋감 물을 들인 제주의 갈색 천, 갈천을 조각조각 이었어요', 'Pieced together from galcheon, the brown cloth of Jeju dyed with green persimmons'] }],
    // ---- for the cat (js/hall-cat-plan.js THINGS; updates/0096_cat_walks.sql) ----
    ['cat_cushion', 'floor', 'play', 14, '고양이 방석', 'Cat cushion', 0.64, 0.64, 0.23, { cat: [0, 0.10, 0] }],
    ['cat_ball', 'floor', 'play', 7, '고양이 공', 'Balls for the cat', 0.32, 0.3, 0.16, { small: true }],
    ['cat_rod', 'floor', 'play', 9, '고양이 낚싯대', 'Feather on a rod', 0.52, 0.34, 0.92, {}],
    ['cat_tunnel', 'floor', 'play', 26, '고양이 터널', 'Cat tunnel', 1.2, 0.54, 0.52, { cat: [0, 0.035, 0] }],
    ['cat_scratcher', 'floor', 'play', 20, '긁는 기둥', 'Scratching post', 0.46, 0.46, 0.79, {}],
    ['cat_perch', 'wall', 'wall', 22, '창가 고양이 선반', 'Window perch for the cat', 0.66, 0.34, 0.34, { cat: [0, 0.09, 0.17] }],
    // ---- for the yard before one's house in the village (js/hall-yard-plan.js; updates/0099_yards.sql) ----
    ['parasol_table', 'yard', 'yard', 48, '파라솔 테이블', 'Parasol table', 1.7, 1.34, 2.12, { seats: 2 }],
    ['swing_bench', 'yard', 'yard', 64, '그네 벤치', 'Swing bench', 1.72, 0.92, 1.92, { seats: 2 }],
    ['bench_log', 'yard', 'yard', 18, '통나무 벤치', 'Log bench', 1.34, 0.42, 0.44, { seats: 2 }],
    ['jangdok', 'yard', 'yard', 30, '장독대', 'Jars on a stone ledge', 1.1, 0.8, 0.66, {}],
    ['pond_small', 'yard', 'yard', 58, '작은 연못', 'Little pond', 1.3, 1.1, 0.28, { low: true }],
    ['bird_table', 'yard', 'yard', 22, '새 모이대', 'Bird table', 0.52, 0.46, 1.32, {}],
    ['pinwheel', 'yard', 'yard', 12, '바람개비', 'Pinwheel', 0.52, 0.2, 1.02, {}],
    ['mailbox', 'yard', 'yard', 20, '우체통', 'Letter box', 0.36, 0.4, 1.2, {}],
    ['cat_hut', 'yard', 'yard', 36, '마당 고양이 집', 'Cat hut', 0.84, 0.84, 0.74, {}],
    ['garden_lamp', 'yard', 'yard', 24, '마당 등불', 'Garden lamp', 0.36, 0.42, 1.16, {}],
    ['campfire', 'yard', 'yard', 40, '모닥불', 'Campfire', 0.9, 0.9, 0.54, { low: true }],
    ['picnic_mat', 'yard', 'yard', 16, '소풍 돗자리', 'Picnic mat', 1.5, 1.1, 0.06, { flat: true }],
    ['flower_cart', 'yard', 'yard', 32, '꽃수레', 'Flower cart', 0.6, 1.06, 0.72, {}],
    ['clothesline', 'yard', 'yard', 28, '빨랫줄', 'Washing line', 1.7, 0.4, 1.5, {}],
    ['stone_cat', 'yard', 'yard', 26, '돌고양이', 'Stone cat', 0.4, 0.4, 0.6, {}],
    // its fence and its stepping stones: one each, drawn by js/hall-village-homes.js; w is a metre of it
    ['fence_rope', 'fence', 'front', 18, '밧줄 울타리', 'Rope fence', 1, 0.1, 0.42, {}],
    ['fence_picket', 'fence', 'front', 22, '하얀 나무 울타리', 'White picket fence', 1, 0.1, 0.42, {}],
    ['fence_log', 'fence', 'front', 26, '통나무 울타리', 'Log fence', 1, 0.1, 0.42, {}],
    ['fence_stone', 'fence', 'front', 30, '제주 돌담', 'Jeju stone wall', 1, 0.12, 0.42, {}],
    ['fence_hedge', 'fence', 'front', 30, '초록 산울타리', 'Green hedge', 1, 0.12, 0.42, {}],
    ['fence_flower', 'fence', 'front', 38, '꽃 울타리', 'Flower fence', 1, 0.12, 0.42, {}],
    ['steps_round', 'steps', 'front', 14, '둥근 디딤돌', 'Round stepping stones', 1, 0.5, 0.05, {}],
    ['steps_wood', 'steps', 'front', 14, '나무 발판', 'Wooden steps', 1, 0.5, 0.05, {}],
    ['steps_petal', 'steps', 'front', 18, '꽃잎 디딤돌', 'Petal stones', 1, 0.5, 0.05, {}],
    ['steps_brick', 'steps', 'front', 20, '벽돌 길', 'Brick path', 1, 0.5, 0.05, {}],
    ['steps_paw', 'steps', 'front', 20, '고양이 발자국 돌', 'Paw stones', 1, 0.5, 0.05, {}],
    // ---- for the village's common ground (js/hall-commons-plan.js), and for a yard ----
    ['lamp_globe', 'yard', 'yard', 28, '둥근 가로등', 'Globe street lamp', 0.48, 0.4, 1.85, {}],
    ['lamp_twin', 'yard', 'yard', 42, '쌍둥이 등불', 'Twin lantern post', 0.56, 0.34, 1.76, {}],
    ['lamp_stone', 'yard', 'yard', 34, '돌 등불', 'Stone lantern', 0.54, 0.54, 0.82, {}],
    ['planter_round', 'yard', 'yard', 16, '수국 화분', 'Tub of hydrangeas', 0.52, 0.52, 0.68, {}],
    ['bench_painted', 'yard', 'yard', 26, '바다색 벤치', 'Sea-coloured bench', 1.52, 0.62, 0.88, { seats: 2 }],
    // ---- the way into a yard (js/hall-yard-plan.js); more than 20 fruits each, so that none is ever found ----
    ['gate_wood', 'gate', 'front', 32, '나무 대문', 'Wooden gate', 2, 0.6, 2.35, {}],
    ['gate_jeongnang', 'gate', 'front', 28, '정낭', 'Jeongnang', 2.9, 0.6, 1.02, { say: ['제주 집 입구에 걸쳐 두던 나무 막대예요. 모두 내려 두면 집에 사람이 있다는 뜻이에요', 'The poles across the way into a Jeju home. All of them down means: somebody is in'] }],
    ['gate_hareubang', 'gate', 'front', 40, '돌하르방 한 쌍', 'Stone grandfathers', 2.2, 0.5, 1, { say: ['제주에서 성문 앞을 지키던 돌 할아버지예요', 'Stone grandfathers stood before the town gates of Jeju'] }],
    ['gate_lamps', 'gate', 'front', 36, '등불 기둥', 'Lantern posts', 1.8, 0.35, 1.6, {}],
    // ---- made in the workshop (js/hall-workshop-plan.js) ----
    ['box_paper', 'floor', 'play', null, '종이상자', 'Cardboard box', 0.74, 0.74, 0.25, { made: true, cat: [0, 0.06, -0.03] }],
    ['ball_wool', 'floor', 'play', null, '털실 공', 'Ball of wool', 0.3, 0.3, 0.24, { made: true, rolls: 0.112, small: true }],
    ['bed_cat', 'floor', 'play', null, '고양이 침대', 'Cat bed', 0.94, 0.66, 0.46, { made: true, cat: [0.04, 0.17, 0.05] }],
    // ---- for drawing oneself (js/hall-draw-plan.js, THE EASEL): everybody has one from the start ----
    ['easel_mine', 'floor', 'art', 0, '내 그림 이젤', 'My drawing easel', 0.8, 0.72, 1.56, { told: true, say: ['손가락으로 그림을 그리는 이젤이에요. 그리던 그림은 나에게만 보여요', 'An easel for drawing with a finger. Only you can see a drawing you have not finished'] }],

    // ==================== by theme (updates/0146_more_things.sql) ====================
    // ---- resort (js/hall-atelier-more1.js) ----



    // ---- end of more1 ----
    // ---- hanok, library, cabin (js/hall-atelier-more2.js) ----



    // ---- end of more2 ----
    // ---- space, fairy, circus (js/hall-atelier-more3.js) ----



    // ---- end of more3 ----
    // ---- music, garden, retro (js/hall-atelier-more4.js) ----



    // ---- end of more4 ----
    // ---- forest, cafe (js/hall-atelier-more5.js) ----
    ['forest_stump', 'floor', 'seat', 22, '나무 그루터기 의자', 'Tree-stump chair', 0.66, 0.64, 0.96, { theme: 'forest', seats: 1, out: true }],
    ['forest_acorn', 'floor', 'seat', 14, '도토리 스툴', 'Acorn stool', 0.56, 0.58, 0.62, { theme: 'forest', seats: 1, out: true }],
    ['forest_table', 'floor', 'table', 30, '나이테 탁자', 'Tree-ring table', 0.96, 0.94, 0.66, { theme: 'forest', top: 0.66, out: true }],
    ['forest_bed', 'floor', 'bed', 84, '나뭇잎 해먹 침대', 'Leaf hammock bed', 2.42, 0.96, 1.88, { theme: 'forest', seats: 1, lie: [-0.08, 0.5, 0, 1.571] }],
    ['forest_shelf', 'floor', 'shelf', 52, '나무 구멍 책장', 'Hollow-tree bookcase', 1.16, 0.7, 1.84, { theme: 'forest' }],
    ['forest_fireflies', 'floor', 'light', 13, '반딧불 유리병', 'Jar of fireflies', 0.28, 0.28, 0.31, { theme: 'forest', small: true, out: true }],
    ['forest_lamp', 'floor', 'light', 34, '도토리 등 나뭇가지', 'Branch with acorn lamps', 0.66, 0.44, 1.62, { theme: 'forest', out: true }],
    ['forest_fern', 'floor', 'plant', 24, '고사리와 이끼 통나무', 'Ferns in a mossy log', 1, 0.64, 0.66, { theme: 'forest', out: true }],
    ['forest_squirrel', 'floor', 'play', 14, '다람쥐 인형', 'Toy squirrel', 0.32, 0.4, 0.44, { theme: 'forest', small: true, out: true }],
    ['forest_finds', 'floor', 'art', 12, '숲에서 주운 것들', 'Finds from the forest', 0.47, 0.35, 0.12, { theme: 'forest', small: true, out: true }],
    ['forest_run', 'floor', 'play', 32, '도토리 굴리기 나무', 'Acorn run', 0.58, 0.58, 1.2, { theme: 'forest', out: true }],
    ['forest_clock', 'wall', 'wall', 24, '새집 시계', 'Nesting-box clock', 0.48, 0.28, 0.8, { theme: 'forest' }],
    ['forest_mobile', 'wall', 'wall', 15, '솔방울 모빌', 'Pine-cone mobile', 1.1, 0.12, 0.75, { theme: 'forest' }],
    ['forest_moss', 'wall', 'wall', 18, '이끼 액자', 'Framed moss', 0.7, 0.22, 0.74, { theme: 'forest' }],
    ['forest_rug', 'rug', 'rug', 24, '이끼 러그', 'Moss rug', 1.96, 1.38, 0.02, { theme: 'forest' }],
    ['paper_forest', 'paper', 'surface', 30, '아침 숲 벽지', 'Morning forest wallpaper', 0, 0, 0, { theme: 'forest' }],
    ['boards_rings', 'boards', 'surface', 32, '나이테 바닥', 'Tree-ring floor', 0, 0, 0, { theme: 'forest' }],
    ['forest_bench', 'yard', 'yard', 32, '이끼 벤치', 'Moss bench', 1.54, 0.58, 1.02, { theme: 'forest', seats: 2 }],
    ['forest_treehouse', 'yard', 'yard', 62, '작은 나무집', 'Little tree house', 1.16, 1, 2.1, { theme: 'forest' }],
    ['forest_spring', 'yard', 'yard', 48, '옹달샘', 'Forest spring', 1.14, 1.08, 0.78, { theme: 'forest' }],
    ['forest_store', 'yard', 'yard', 34, '다람쥐 도토리 창고', "Squirrel's acorn store", 0.78, 0.86, 0.92, { theme: 'forest' }],
    ['fence_twig', 'fence', 'front', 24, '나뭇가지 울타리', 'Twig fence', 1, 0.1, 0.43, { theme: 'forest' }],
    ['steps_slice', 'steps', 'front', 16, '나무 단면 디딤돌', 'Log-slice steps', 1, 0.7, 0.05, { theme: 'forest' }],
    ['gate_branch', 'gate', 'front', 38, '나뭇가지 아치', 'Arch of branches', 2.2, 0.46, 2.56, { theme: 'forest' }],
    ['cafe_barstool', 'floor', 'seat', 20, '바 의자', 'Bar stool', 0.46, 0.46, 0.76, { theme: 'cafe', seats: 1, out: true }],
    ['cafe_chair', 'floor', 'seat', 24, '둥근 등 카페 의자', 'Bentwood café chair', 0.5, 0.54, 0.98, { theme: 'cafe', seats: 1, out: true }],
    ['cafe_table', 'floor', 'table', 30, '대리석 탁자', 'Marble café table', 0.72, 0.72, 0.68, { theme: 'cafe', top: 0.68, out: true }],
    ['cafe_bed', 'floor', 'bed', 90, '라테 침대', 'Latte bed', 1.96, 1.8, 0.8, { theme: 'cafe', seats: 1, lie: [0, 0.45, 0.06, 0] }],
    ['cafe_case', 'floor', 'shelf', 56, '빵집 유리 진열장', 'Bakery glass case', 1.14, 0.54, 1.2, { theme: 'cafe' }],
    ['cafe_pendant', 'wall', 'light', 20, '벽걸이 펜던트 등', 'Pendant lamp for the wall', 0.44, 0.46, 0.7, { theme: 'cafe' }],
    ['cafe_lamp', 'floor', 'light', 16, '찻잔 탑 조명', 'Teacup-tower lamp', 0.28, 0.28, 0.4, { theme: 'cafe', small: true, out: true }],
    ['cafe_plant', 'floor', 'plant', 26, '커피나무 화분', 'Coffee tree', 0.96, 1.02, 1.28, { theme: 'cafe', out: true, say: ['빨갛게 익은 열매 속의 씨앗이 커피콩이에요', 'The seeds inside its ripe red cherries are the coffee beans'] }],
    ['cafe_machine', 'floor', 'art', 36, '커피 머신', 'Coffee machine', 0.48, 0.34, 0.42, { theme: 'cafe', small: true }],
    ['cafe_grinder', 'floor', 'art', 14, '원두 그라인더', 'Coffee grinder', 0.28, 0.24, 0.37, { theme: 'cafe', small: true }],
    ['cafe_bread', 'floor', 'play', 15, '빵 바구니', 'Basket of bread', 0.44, 0.36, 0.5, { theme: 'cafe', small: true, out: true }],
    ['cafe_menu', 'wall', 'wall', 14, '분필 메뉴판', 'Chalk menu board', 0.6, 0.1, 0.9, { theme: 'cafe' }],
    ['cafe_cups', 'wall', 'wall', 26, '찻잔 벽 선반', 'Shelf of cups', 0.94, 0.19, 0.55, { theme: 'cafe' }],
    ['cafe_pretzel', 'wall', 'wall', 16, '프레첼 벽 장식', 'Pretzel for the wall', 0.7, 0.14, 0.82, { theme: 'cafe' }],
    ['cafe_rug', 'rug', 'rug', 22, '체크 식탁보 러그', 'Checked tablecloth rug', 1.58, 1.58, 0.02, { theme: 'cafe' }],
    ['paper_brick', 'paper', 'surface', 28, '크림 벽돌 벽지', 'Cream brick wallpaper', 0, 0, 0, { theme: 'cafe' }],
    ['tiles_cafe', 'boards', 'surface', 30, '카페 모자이크 타일', 'Café mosaic tiles', 0, 0, 0, { theme: 'cafe' }],
    ['cafe_bench', 'yard', 'yard', 60, '차양 벤치', 'Awning bench', 1.82, 0.74, 1.92, { theme: 'cafe', seats: 2 }],
    ['cafe_cart', 'yard', 'yard', 64, '커피 수레', 'Coffee cart', 1.36, 0.78, 1.76, { theme: 'cafe' }],
    ['cafe_terrace', 'yard', 'yard', 44, '야외 카페 테이블', 'Pavement café table', 1.74, 0.6, 0.9, { theme: 'cafe', seats: 2 }],
    ['cafe_oven', 'yard', 'yard', 66, '빵 굽는 화덕', 'Clay bread oven', 1.18, 1.04, 1.6, { theme: 'cafe' }],
    ['fence_pots', 'fence', 'front', 32, '화분 울타리', 'Flowerpot fence', 1, 0.2, 0.43, { theme: 'cafe' }],
    ['steps_tile', 'steps', 'front', 20, '타일 디딤돌', 'Painted tile steps', 1, 0.5, 0.05, { theme: 'cafe' }],
    ['gate_awning', 'gate', 'front', 44, '줄무늬 차양 입구', 'Striped awning entrance', 2.24, 0.54, 2.58, { theme: 'cafe' }],
    // ---- end of more5 ----
  ];
  const items = list.map(([key, kind, group, price, ko, en, w, d, h, more], index) => Object.freeze({ key, kind, group, price, ko, en, w, d, h, seats: 0, low: h <= 0.5, small: false, top: 0, over: false, cat: null, say: null, made: false, told: false, rolls: 0, theme: null, out: false, ...more, index }));
  const byKey = new Map(items.map(i => [i.key, i]));
  window.ATELIER_ITEMS = Object.freeze(items);
  // The tabs of the shop, in this order: [group, icon].
  window.ATELIER_GROUPS = Object.freeze([['seat', 'sit'], ['table', 'drink'], ['bed', 'heart'], ['shelf', 'hanger'], ['art', 'palette'], ['light', 'sun'], ['plant', 'sprout'], ['play', 'puzzle'], ['wall', 'picture'], ['rug', 'flower'], ['surface', 'home'], ['yard', 'yard']]);
  // The themes, in this order: [key, ko, en]. What has none goes with all of them.
  window.ATELIER_THEMES = Object.freeze([['resort', '휴양지', 'Resort'], ['hanok', '한옥', 'Hanok'], ['library', '책방', 'Library'], ['cabin', '겨울 산장', 'Winter cabin'], ['space', '우주', 'Space'], ['fairy', '동화 나라', 'Fairy tale'], ['circus', '축제', 'Carnival'],
    ['music', '음악', 'Music'], ['garden', '꽃집', 'Flower shop'], ['retro', '레트로', 'Retro'], ['forest', '숲속', 'Forest'], ['cafe', '카페', 'Café']]);
  // Its ?v= is part of the address: raise it when the sheets are made again. One file for every `cols` by `rows` things: atelier.webp, atelier2.webp, …
  const SHEET = window.ATELIER_SHEET = Object.freeze({ v: 8, cols: 10, rows: 15, cell: 128, file: n => `hall/atelier${n ? n + 1 : ''}.webp`, of: index => Math.floor(index / 150) });
  // What the atelier itself can hold.
  window.atelierIndoors = item => !!item && ['floor', 'wall', 'rug', 'paper', 'boards'].includes(item.kind);
  window.atelierItem = key => byKey.get(key) || null;
  window.atelierItemName = key => { const i = byKey.get(key); return i ? (window.CURRENT_LANG === 'ko' ? i.ko : i.en) : ''; };
  window.atelierItemSay = key => { const i = byKey.get(key); return i && i.say ? i.say[window.CURRENT_LANG === 'ko' ? 0 : 1] : ''; };
  // Its picture, `size` css pixels square. Decorative: the caller writes the name beside it or labels the button.
  window.atelierItemPic = (key, size = 64) => {
    const el = document.createElement('span'), i = byKey.get(key), S = SHEET;
    el.className = 'atelier-item-pic'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `display:inline-block;flex:none;width:${size}px;height:${size}px;`;
    if (i) {
      const at = i.index % (S.cols * S.rows); el.style.backgroundImage = `url("/${S.file(S.of(i.index))}?v=${S.v}")`; el.style.backgroundSize = `${S.cols * size}px ${S.rows * size}px`;
      el.style.backgroundPosition = `${-(at % S.cols) * size}px ${-Math.floor(at / S.cols) * size}px`;
    }
    return el;
  };
})();
