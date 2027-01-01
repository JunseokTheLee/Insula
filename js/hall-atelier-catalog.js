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
    // to sit and to lie on
    ['resort_sofa', 'floor', 'seat', 64, '라탄 소파', 'Rattan sofa', 1.83, 0.84, 0.99, { theme: 'resort', seats: 2, out: true }],
    ['resort_peacock', 'floor', 'seat', 48, '공작 의자', 'Peacock chair', 1.11, 0.8, 1.48, { theme: 'resort', seats: 1, out: true, say: ['등받이가 공작의 꼬리처럼 펼쳐진 라탄 의자예요', 'A rattan chair whose back opens like the tail of a peacock'] }],
    ['resort_pineapple', 'floor', 'seat', 42, '파인애플 안락의자', 'Pineapple armchair', 0.92, 0.96, 1.46, { theme: 'resort', seats: 1 }],
    ['resort_lounger', 'floor', 'seat', 24, '줄무늬 해변 의자', 'Striped deck chair', 0.72, 0.96, 0.99, { theme: 'resort', seats: 1, out: true }],
    ['resort_coconut', 'floor', 'seat', 13, '코코넛 스툴', 'Coconut stool', 0.52, 0.56, 0.44, { theme: 'resort', seats: 1, out: true }],
    ['resort_daybed', 'floor', 'bed', 90, '라탄 둥지 데이베드', 'Rattan nest daybed', 1.61, 1.56, 1.26, { theme: 'resort', seats: 2, lie: [0, 0.44, 0.2, -1.5708], out: true }],
    ['resort_bed', 'floor', 'bed', 98, '하늘하늘 모기장 침대', 'Bed under a net', 1.49, 2.01, 2.12, { theme: 'resort', seats: 1, lie: [0, 0.43, -0.25, 0] }],
    // tables, and to keep things in
    ['resort_table', 'floor', 'table', 28, '유목 유리 탁자', 'Driftwood and glass table', 1.03, 1.03, 0.46, { theme: 'resort', top: 0.45 }],
    ['resort_side', 'floor', 'table', 15, '라탄 곁탁자', 'Rattan side table', 0.48, 0.47, 0.5, { theme: 'resort', top: 0.5, out: true }],
    ['resort_bar', 'floor', 'table', 56, '대나무 간이 바', 'Bamboo bar', 1.52, 0.62, 1.17, { theme: 'resort' }],
    ['resort_boat', 'floor', 'shelf', 50, '나룻배 선반', 'Rowing-boat shelf', 0.8, 0.32, 1.87, { theme: 'resort' }],
    ['resort_cases', 'floor', 'shelf', 34, '여행 가방 탑', 'Tower of suitcases', 0.86, 0.54, 0.75, { theme: 'resort', top: 0.74 }],
    // light
    ['resort_lamp', 'floor', 'light', 30, '라탄 스탠드 조명', 'Rattan floor lamp', 0.59, 0.58, 1.53, { theme: 'resort', out: true }],
    ['resort_lamp_shell', 'floor', 'light', 14, '소라 조명', 'Sea-snail lamp', 0.31, 0.23, 0.25, { theme: 'resort', small: true }],
    ['resort_lamp_jelly', 'floor', 'light', 32, '해파리 조명', 'Jellyfish lamp', 0.47, 0.56, 1.37, { theme: 'resort' }],
    ['resort_lantern', 'floor', 'light', 12, '바닷가 등불', 'Seaside lantern', 0.26, 0.3, 0.43, { theme: 'resort', small: true, out: true }],
    // plants
    ['resort_palm', 'floor', 'plant', 28, '바구니 야자', 'Palm in a basket', 1.14, 1.17, 1.18, { theme: 'resort', out: true }],
    ['resort_banana', 'floor', 'plant', 32, '바나나 나무', 'Banana tree', 1.22, 1.26, 1.5, { theme: 'resort', out: true }],
    ['resort_strelitzia', 'floor', 'plant', 24, '극락조화 화분', 'Bird-of-paradise flower', 0.5, 0.37, 1.27, { theme: 'resort', out: true, say: ['날아오르는 새를 닮은 꽃이 피어요', 'Its flowers look like birds about to fly off'] }],
    ['resort_island', 'floor', 'plant', 13, '유리 속 작은 섬', 'Little island under glass', 0.32, 0.32, 0.41, { theme: 'resort', small: true }],
    // for making things, music, company
    ['resort_ukulele', 'floor', 'play', 20, '바다색 우쿨렐레', 'Sea-blue ukulele', 0.28, 0.32, 0.77, { theme: 'resort' }],
    ['resort_parrot', 'floor', 'play', 36, '앵무새 횃대', 'Parrot on a ring', 0.68, 0.4, 1.46, { theme: 'resort', out: true }],
    ['resort_easel', 'floor', 'art', 32, '바닷가 화구 이젤', 'Easel for the beach', 0.65, 0.7, 1.45, { theme: 'resort' }],
    // for the wall
    ['resort_surf', 'wall', 'wall', 24, '벽걸이 서프보드', 'Surfboard for the wall', 0.59, 0.12, 1.67, { theme: 'resort' }],
    ['resort_mirror', 'wall', 'wall', 24, '햇살 라탄 거울', 'Sunburst mirror', 0.82, 0.08, 0.8, { theme: 'resort' }],
    ['resort_macrame', 'wall', 'wall', 18, '마크라메 벽걸이', 'Macramé hanging', 0.96, 0.05, 1.03, { theme: 'resort', say: ['굵은 실을 손으로 매듭지어 만든 벽 장식이에요', 'A hanging made by knotting thick cord by hand'] }],
    ['resort_hats', 'wall', 'wall', 16, '밀짚모자 세 개', 'Three straw hats', 1.07, 0.16, 0.61, { theme: 'resort' }],
    ['resort_rug', 'rug', 'rug', 24, '몬스테라 잎 러그', 'Monstera-leaf rug', 1.96, 1.55, 0.02, { theme: 'resort' }],
    ['paper_palm', 'paper', 'surface', 30, '야자잎 벽지', 'Palm-leaf wallpaper', 0, 0, 0, { theme: 'resort' }],
    ['tiles_azul', 'boards', 'surface', 32, '바다 꽃무늬 타일', 'Painted sea-flower tiles', 0, 0, 0, { theme: 'resort' }],
    // for the yard
    ['resort_bench_bali', 'yard', 'yard', 44, '꽃을 새긴 나무 벤치', 'Carved flower bench', 1.53, 0.65, 1.08, { theme: 'resort', seats: 2 }],
    ['resort_bench_tile', 'yard', 'yard', 46, '모로코 타일 벤치', 'Moroccan tile bench', 1.75, 0.72, 1.02, { theme: 'resort', seats: 2 }],
    ['resort_bench_arch', 'yard', 'yard', 60, '하양 파랑 아치 벤치', 'White and blue arch bench', 1.97, 0.7, 1.66, { theme: 'resort', seats: 2 }],
    ['resort_bench_peacock', 'yard', 'yard', 56, '라탄 공작 벤치', 'Peacock bench', 1.73, 0.8, 1.44, { theme: 'resort', seats: 2 }],
    ['resort_bench_palm', 'yard', 'yard', 62, '야자 그늘 벤치', 'Bench under a palm', 1.99, 1.55, 2.18, { theme: 'resort', seats: 2 }],
    ['resort_bench_canoe', 'yard', 'yard', 46, '카누 벤치', 'Canoe bench', 2.28, 0.68, 0.89, { theme: 'resort', seats: 2 }],
    ['resort_bench_sail', 'yard', 'yard', 80, '돛 그늘 데이베드', 'Daybed under a sail', 2.03, 1.23, 2.02, { theme: 'resort', seats: 2, lie: [-0.03, 0.43, 0.17, 1.5708] }],
    ['resort_bench_shell', 'yard', 'yard', 54, '왕조개 벤치', 'Giant-clam bench', 1.8, 1.04, 1.27, { theme: 'resort', seats: 2 }],
    ['resort_sunbed', 'yard', 'yard', 66, '선베드와 파라솔', 'Sunbed and parasol', 1.8, 2.3, 2.22, { theme: 'resort', seats: 1, lie: [0.44, 0.43, 0.42, 0] }],
    ['resort_hammock', 'yard', 'yard', 84, '야자수 해먹', 'Hammock between palms', 2.68, 1.2, 1.93, { theme: 'resort', seats: 1, lie: [0.02, 0.52, 0, 1.5708, 0.1] }],
    ['resort_pool', 'yard', 'yard', 72, '작은 물놀이장', 'Paddling pool', 1.84, 1.35, 0.52, { theme: 'resort', low: true }],
    ['resort_hut', 'yard', 'yard', 78, '야자 지붕 바', 'Palm-roofed bar', 1.96, 1.46, 2.2, { theme: 'resort', seats: 2 }],
    ['resort_boards', 'yard', 'yard', 42, '서프보드 세우개', 'Rack of surfboards', 1.48, 0.83, 1.71, { theme: 'resort' }],
    ['resort_torch', 'yard', 'yard', 26, '대나무 횃불', 'Bamboo torches', 0.78, 0.5, 1.62, { theme: 'resort' }],
    ['resort_fountain', 'yard', 'yard', 58, '파도 분수', 'Wave fountain', 1.21, 1.12, 1.02, { theme: 'resort' }],
    ['resort_castle', 'yard', 'yard', 20, '모래성', 'Sandcastle', 1.04, 0.86, 0.77, { theme: 'resort' }],
    ['resort_shower', 'yard', 'yard', 34, '바깥 샤워', 'Garden shower', 1.27, 1, 1.91, { theme: 'resort' }],
    ['resort_cocopalm', 'yard', 'yard', 38, '코코넛 야자나무', 'Coconut palm', 1.43, 1.42, 2.44, { theme: 'resort' }],
    ['fence_bamboo', 'fence', 'front', 24, '대나무 울타리', 'Bamboo fence', 1, 0.13, 0.44, { theme: 'resort' }],
    ['fence_wave', 'fence', 'front', 34, '하얀 물결 담', 'White wave wall', 1, 0.17, 0.42, { theme: 'resort' }],
    ['steps_shell', 'steps', 'front', 18, '조개 디딤돌', 'Shell stones', 1, 0.66, 0.04, { theme: 'resort' }],
    ['steps_mosaic', 'steps', 'front', 22, '푸른 모자이크 길', 'Blue mosaic path', 1, 0.94, 0.05, { theme: 'resort' }],
    ['gate_thatch', 'gate', 'front', 44, '야자 지붕 대문', 'Palm-roofed gate', 2, 0.66, 2.4, { theme: 'resort' }],
    ['gate_azul', 'gate', 'front', 42, '하얀 아치 꽃문', 'White arch with flowers', 2.2, 0.5, 2.5, { theme: 'resort' }],
    // ---- end of more1 ----
    // ---- hanok, library, cabin (js/hall-atelier-more2.js) ----
    ['hanok_boryo', 'floor', 'seat', 64, '보료와 안석', 'Silk floor seat', 1.78, 0.92, 0.82, { theme: 'hanok', seats: 2, lie: [-0.1, 0.43, 0.13, 1.5708], say: ['한옥 방에 깔고 앉던 두툼한 요가 보료, 등을 기대는 것이 안석이에요', 'A thick silk mattress to sit on in a Korean room, with a cushion to lean against'] }],
    ['hanok_celadon', 'floor', 'seat', 24, '청자 걸상', 'Celadon stool', 0.42, 0.42, 0.44, { theme: 'hanok', seats: 1, out: true, say: ['고려에는 북 모양으로 구워 만든 청자 걸상이 있었어요', 'In the time of Goryeo there were stools of celadon, shaped like a drum'] }],
    ['hanok_soban', 'floor', 'table', 22, '다과 소반', 'Little tray table', 0.64, 0.64, 0.43, { theme: 'hanok', out: true, say: ['음식을 차려 들고 나르던 작은 상이에요', 'A small table on which food was carried in and served'] }],
    ['hanok_pyeongsang', 'floor', 'bed', 68, '대나무 평상', 'Summer day bed', 1.9, 1.07, 0.66, { theme: 'hanok', seats: 2, lie: [-0.11, 0.42, 0.13, 1.5708], out: true, cat: [-0.1, 0.42, 0.1], say: ['걸터앉거나 누워 쉬던 평상이에요. 둥근 것은 더운 밤에 안고 자던 죽부인이에요', 'For sitting and lying on in summer. The round basket of bamboo was hugged on hot nights to keep cool'] }],
    ['hanok_mungap', 'floor', 'shelf', 42, '문갑', 'Low document chest', 1.34, 0.36, 0.48, { theme: 'hanok', top: 0.48, say: ['문서와 문방구를 넣어 두던 낮고 긴 가구예요', 'A long low chest for papers and things to write with'] }],
    ['hanok_lantern', 'floor', 'light', 34, '청사초롱', 'Red and blue silk lantern', 0.54, 0.38, 1.56, { theme: 'hanok', out: true, say: ['붉은 천과 푸른 천을 이어 만든 등이에요. 혼례 때 길을 밝혔어요', 'A lantern of red and blue silk. It lit the way at weddings'] }],
    ['hanok_window', 'wall', 'light', 32, '불 켜진 한지 창', 'Paper window, lit', 1.02, 0.08, 1.06, { theme: 'hanok' }],
    ['hanok_moonjar', 'floor', 'plant', 36, '매화 꽂은 달항아리', 'Moon jar with plum blossom', 0.62, 0.48, 1.27, { theme: 'hanok', say: ['보름달처럼 둥근 조선의 백자 항아리를 달항아리라고 불러요', 'The round white porcelain jars of Joseon are called moon jars'] }],
    ['hanok_screen', 'floor', 'art', 70, '꽃 병풍', 'Folding flower screen', 1.87, 0.18, 1.42, { theme: 'hanok' }],
    ['hanok_gayageum', 'floor', 'play', 52, '가야금', 'Gayageum', 1.62, 0.34, 0.25, { theme: 'hanok', say: ['열두 줄을 손가락으로 뜯고 튕겨 소리를 내는 현악기예요', 'A string instrument: its twelve strings are plucked with the fingers'] }],
    ['hanok_dadeumi', 'floor', 'art', 15, '다듬잇돌', 'Stone for smoothing cloth', 0.56, 0.33, 0.3, { theme: 'hanok', small: true, out: true, say: ['옷감을 올려놓고 방망이로 두드려 구김을 펴던 돌이에요', 'Cloth was laid on this stone and beaten smooth with two clubs'] }],
    ['hanok_norigae', 'wall', 'wall', 16, '삼작노리개', 'Three-tasselled norigae', 0.45, 0.06, 0.98, { theme: 'hanok', say: ['한복의 고름이나 치마허리에 달던 장신구예요', 'An ornament worn on the ribbon or at the waist of a hanbok'] }],
    ['hanok_fan', 'wall', 'wall', 14, '접는 부채', 'Folding fan', 1.08, 0.06, 0.62, { theme: 'hanok' }],
    ['hanok_jogakbo', 'wall', 'wall', 20, '조각보', 'Jogakbo patchwork', 0.92, 0.05, 1.04, { theme: 'hanok', say: ['쓰고 남은 천 조각을 이어 만든 보자기예요', 'A wrapping cloth pieced together from leftover scraps'] }],
    ['hanok_mat', 'rug', 'rug', 26, '화문석', 'Flowered sedge mat', 1.96, 1.3, 0.02, { theme: 'hanok', say: ['왕골로 꽃무늬를 넣어 짠 돗자리예요', 'A mat woven from sedge, with flowers in the weave'] }],
    ['paper_hanji', 'paper', 'surface', 26, '꽃잎 한지 벽지', 'Mulberry paper with petals', 0, 0, 0, { theme: 'hanok' }],
    ['boards_jangpan', 'boards', 'surface', 28, '장판 바닥', 'Oiled paper floor', 0, 0, 0, { theme: 'hanok', say: ['기름을 먹인 두꺼운 종이를 온돌방 바닥에 이어 발랐어요', 'Thick oiled paper was laid, sheet by sheet, on the heated floors of Korean rooms'] }],
    ['hanok_maru', 'yard', 'yard', 36, '툇마루 벤치', 'Porch bench', 1.64, 0.86, 0.47, { theme: 'hanok', seats: 2 }],
    ['hanok_sotdae', 'yard', 'yard', 26, '솟대', 'Poles with wooden birds', 0.93, 0.44, 1.9, { theme: 'hanok', say: ['마을의 안녕을 빌며 장대 끝에 나무 새를 올려 세웠어요', 'Tall poles with a wooden bird on top, put up to wish a village well'] }],
    ['hanok_basin', 'yard', 'yard', 28, '연꽃 물확', 'Stone basin with a lotus', 0.84, 0.8, 0.59, { theme: 'hanok', say: ['돌을 우묵하게 파서 물을 담아 두는 그릇이에요', 'A hollowed stone that holds water'] }],
    ['hanok_tuho', 'yard', 'yard', 24, '투호 놀이', 'Arrow-throwing jar', 0.57, 0.64, 1.02, { theme: 'hanok', say: ['화살을 던져 항아리에 넣는 놀이예요', 'A game: throw the arrows so that they land in the jar'] }],
    ['fence_giwa', 'fence', 'front', 36, '기와 담장', 'Tiled wall', 1, 0.2, 0.44, { theme: 'hanok' }],
    ['steps_giwa', 'steps', 'front', 20, '연꽃 기와 디딤돌', 'Lotus tile stones', 1, 0.5, 0.05, { theme: 'hanok' }],
    ['gate_ilgak', 'gate', 'front', 44, '일각문', 'Little tiled gate', 2, 0.6, 2.5, { theme: 'hanok', say: ['기둥 두 개에 기와지붕을 얹은 작은 문이에요', 'A small gate: two posts under a roof of tiles'] }],
    ['library_nook', 'floor', 'seat', 92, '책장 속 소파', 'Sofa in a bookcase', 1.9, 0.76, 1.86, { theme: 'library', seats: 2 }],
    ['library_chair', 'floor', 'seat', 42, '책 읽는 안락의자', 'Reading armchair', 1.03, 0.8, 1.16, { theme: 'library', seats: 1 }],
    ['library_table', 'floor', 'table', 30, '책 기둥 탁자', 'Table on a pile of books', 0.9, 0.9, 0.68, { theme: 'library', top: 0.68 }],
    ['library_bed', 'floor', 'bed', 90, '펼친 책 침대', 'Open book bed', 1.5, 2.09, 0.9, { theme: 'library', seats: 1, lie: [-0.33, 0.45, -0.2, 0] }],
    ['library_ladder', 'floor', 'shelf', 88, '사다리 책장', 'Bookcase with a ladder', 1.72, 0.78, 2.18, { theme: 'library' }],
    ['library_lamp', 'floor', 'light', 18, '초록 갓 책상등', 'Green reading lamp', 0.42, 0.3, 0.44, { theme: 'library', small: true }],
    ['library_glass', 'floor', 'light', 44, '스테인드글라스 등', 'Stained glass lamp', 0.6, 0.6, 1.56, { theme: 'library' }],
    ['library_plant', 'floor', 'plant', 34, '책에서 자란 나무', 'Tree out of a book', 0.84, 0.66, 1.14, { theme: 'library' }],
    ['library_turning', 'floor', 'shelf', 46, '돌림 책꽂이', 'Revolving bookcase', 0.74, 0.74, 1.28, { theme: 'library' }],
    ['library_typewriter', 'floor', 'art', 22, '타자기', 'Typewriter', 0.42, 0.36, 0.42, { theme: 'library', small: true }],
    ['library_compass', 'floor', 'play', 18, '지도와 나침반', 'Map and compass', 0.49, 0.38, 0.17, { theme: 'library', small: true }],
    ['library_map', 'wall', 'wall', 24, '탐험 지도', "Explorer's map", 1.3, 0.08, 0.96, { theme: 'library' }],
    ['library_owl', 'wall', 'wall', 18, '안경 쓴 올빼미', 'Owl with glasses', 0.58, 0.21, 0.74, { theme: 'library' }],
    ['library_pen', 'wall', 'wall', 14, '커다란 만년필', 'Giant fountain pen', 0.98, 0.14, 0.29, { theme: 'library' }],
    ['library_rug', 'rug', 'rug', 28, '서재 양탄자', 'Study carpet', 2.0, 1.34, 0.02, { theme: 'library' }],
    ['paper_books', 'paper', 'surface', 32, '책장 그림 벽지', 'Bookshelf wallpaper', 0, 0, 0, { theme: 'library' }],
    ['boards_parquet', 'boards', 'surface', 32, '바둑판 쪽마루', 'Parquet squares', 0, 0, 0, { theme: 'library' }],
    ['library_bench', 'yard', 'yard', 34, '책 벤치', 'Book bench', 1.5, 0.68, 0.95, { theme: 'library', seats: 2 }],
    ['library_box', 'yard', 'yard', 28, '길거리 책 상자', 'Street book box', 0.6, 0.47, 1.44, { theme: 'library' }],
    ['library_cart', 'yard', 'yard', 36, '헌책 수레', 'Cart of old books', 1.19, 0.66, 1.15, { theme: 'library' }],
    ['library_reader', 'yard', 'yard', 32, '책 읽는 가로등', 'Street lamp that reads', 0.6, 0.72, 1.49, { theme: 'library' }],
    ['fence_books', 'fence', 'front', 34, '책 울타리', 'Fence of books', 1, 0.16, 0.44, { theme: 'library' }],
    ['steps_books', 'steps', 'front', 20, '펼친 책 디딤돌', 'Open book stones', 1, 0.5, 0.05, { theme: 'library' }],
    ['gate_books', 'gate', 'front', 42, '책 기둥 문', 'Gate of books', 2, 0.6, 2.5, { theme: 'library' }],
    ['cabin_sofa', 'floor', 'seat', 66, '담요 덮은 통나무 소파', 'Log sofa with a blanket', 1.81, 0.92, 0.94, { theme: 'cabin', seats: 2 }],
    ['cabin_chair', 'floor', 'seat', 36, '나무통 양털 의자', 'Hollow log armchair', 0.84, 0.8, 0.95, { theme: 'cabin', seats: 1, out: true }],
    ['cabin_table', 'floor', 'table', 28, '코코아 탁자', 'Cocoa table', 0.86, 0.74, 0.64, { theme: 'cabin', out: true }],
    ['cabin_bed', 'floor', 'bed', 88, '통나무 침대', 'Log bed', 1.5, 2.05, 1.16, { theme: 'cabin', seats: 1, lie: [0.3, 0.44, -0.17, 0] }],
    ['cabin_wood', 'floor', 'shelf', 30, '둥근 장작 선반', 'Ring of firewood', 1.02, 0.38, 1.05, { theme: 'cabin', out: true }],
    ['cabin_stove', 'floor', 'light', 72, '무쇠 난로', 'Iron stove', 0.8, 0.7, 1.93, { theme: 'cabin' }],
    ['cabin_lantern', 'floor', 'light', 15, '산장 손등', 'Storm lantern', 0.24, 0.22, 0.44, { theme: 'cabin', small: true, out: true }],
    ['cabin_fir', 'floor', 'plant', 30, '눈 내린 전나무', 'Fir tree in the snow', 0.87, 0.86, 1.52, { theme: 'cabin', out: true }],
    ['cabin_skis', 'floor', 'play', 32, '스키와 폴', 'Skis and poles', 0.79, 0.47, 1.64, { theme: 'cabin', out: true }],
    ['cabin_sled', 'floor', 'play', 34, '나무 썰매', 'Wooden sled', 0.47, 1.09, 0.48, { theme: 'cabin', out: true }],
    ['cabin_globe', 'floor', 'play', 16, '눈 내리는 유리 구슬', 'Snow globe', 0.3, 0.3, 0.36, { theme: 'cabin', small: true }],
    ['cabin_cuckoo', 'wall', 'wall', 28, '뻐꾸기시계', 'Cuckoo clock', 0.56, 0.28, 0.96, { theme: 'cabin' }],
    ['cabin_mittens', 'wall', 'wall', 12, '장갑 말리는 줄', 'Mittens on a line', 1.3, 0.11, 0.48, { theme: 'cabin' }],
    ['cabin_quilt', 'wall', 'wall', 20, '눈꽃 퀼트', 'Snowflake quilt', 0.96, 0.06, 0.98, { theme: 'cabin' }],
    ['cabin_rug', 'rug', 'rug', 26, '양털 러그', 'Fleece rug', 1.84, 1.27, 0.02, { theme: 'cabin' }],
    ['paper_knit', 'paper', 'surface', 30, '눈꽃 뜨개 벽지', 'Snowflake knit wallpaper', 0, 0, 0, { theme: 'cabin' }],
    ['boards_pine', 'boards', 'surface', 28, '옹이 소나무 마루', 'Knotty pine boards', 0, 0, 0, { theme: 'cabin' }],
    ['cabin_bench', 'yard', 'yard', 30, '눈 쌓인 통나무 벤치', 'Snowy log bench', 1.59, 0.66, 0.9, { theme: 'cabin', seats: 2 }],
    ['cabin_snowman', 'yard', 'yard', 26, '눈사람', 'Snowman', 0.76, 0.52, 1.17, { theme: 'cabin' }],
    ['cabin_igloo', 'yard', 'yard', 54, '얼음집', 'Igloo', 1.24, 1.44, 1.03, { theme: 'cabin' }],
    ['cabin_snowlamp', 'yard', 'yard', 24, '눈덩이 등불', 'Snowball lantern', 0.72, 0.72, 0.62, { theme: 'cabin', say: ['눈덩이를 둥글게 쌓고 그 안에 촛불을 켜요', 'Snowballs piled up in a ring, with a candle burning inside'] }],
    ['fence_snow', 'fence', 'front', 28, '눈 쌓인 울타리', 'Snowy fence', 1, 0.14, 0.44, { theme: 'cabin' }],
    ['steps_snow', 'steps', 'front', 18, '나이테 디딤돌', 'Log slice stones', 1, 0.5, 0.05, { theme: 'cabin' }],
    ['gate_cabin', 'gate', 'front', 40, '산장 통나무 문', 'Cabin gate', 2, 0.6, 2.5, { theme: 'cabin' }],
    // ---- end of more2 ----
    // ---- space, fairy, circus (js/hall-atelier-more3.js) ----



    // ---- end of more3 ----
    // ---- music, garden, retro (js/hall-atelier-more4.js) ----
    ['music_chair', 'floor', 'seat', 30, '음표 의자', 'Music note chair', 1.03, 0.64, 1.21, { theme: 'music', out: true, seats: 1 }],
    ['music_bench', 'floor', 'seat', 38, '건반 긴 의자', 'Piano key bench', 1.43, 0.49, 0.45, { theme: 'music', out: true, seats: 2 }],
    ['music_xylo', 'floor', 'table', 34, '실로폰 탁자', 'Xylophone table', 1.2, 0.66, 0.53, { theme: 'music' }],
    ['music_bed', 'floor', 'bed', 92, '첼로 케이스 침대', 'Cello case bed', 1.7, 2.01, 1.58, { theme: 'music', seats: 1, lie: [0.2, 0.46, -0.3, 0] }],
    ['music_records', 'floor', 'shelf', 46, '레코드 선반', 'Record cabinet', 1, 0.46, 1.07, { theme: 'music' }],
    ['music_metronome', 'floor', 'light', 14, '메트로놈 조명', 'Metronome lamp', 0.27, 0.21, 0.41, { theme: 'music', small: true }],
    ['music_trumpet', 'floor', 'light', 32, '트럼펫 스탠드 조명', 'Trumpet floor lamp', 0.45, 0.45, 1.48, { theme: 'music' }],
    ['music_tuba', 'floor', 'plant', 32, '튜바 화분', 'Tuba planter', 0.74, 0.59, 1.42, { theme: 'music', out: true }],
    ['music_drums', 'floor', 'play', 90, '드럼 세트', 'Drum kit', 1.52, 0.89, 1.21, { theme: 'music' }],
    ['music_cello', 'floor', 'play', 48, '첼로', 'Cello', 0.48, 0.4, 1.38, { theme: 'music' }],
    ['music_stage', 'floor', 'play', 62, '마이크와 작은 무대', 'Microphone on a little stage', 1.44, 1.42, 1.54, { theme: 'music' }],
    ['music_horn', 'wall', 'wall', 24, '벽걸이 호른', 'French horn for the wall', 0.6, 0.33, 0.7, { theme: 'music' }],
    ['music_staff', 'wall', 'wall', 18, '오선 음표 장식', 'Notes on a staff', 1.7, 0.07, 0.66, { theme: 'music' }],
    ['music_clock', 'wall', 'wall', 16, '레코드 시계', 'Record clock', 0.47, 0.06, 0.47, { theme: 'music' }],
    ['music_rug', 'rug', 'rug', 24, '건반 러그', 'Piano key rug', 2.04, 1.02, 0.02, { theme: 'music' }],
    ['paper_notes', 'paper', 'surface', 28, '오선 벽지', 'Staff and notes wallpaper', 0, 0, 0, { theme: 'music' }],
    ['boards_hall', 'boards', 'surface', 32, '연주회장 마루', 'Concert hall floor', 0, 0, 0, { theme: 'music' }],
    ['music_harp', 'yard', 'yard', 62, '하프 벤치', 'Harp bench', 1.6, 0.6, 1.66, { theme: 'music', seats: 2 }],
    ['music_bandstand', 'yard', 'yard', 84, '야외 무대', 'Bandstand', 1.75, 1.75, 2.21, { theme: 'music' }],
    ['music_chimes', 'yard', 'yard', 24, '바람 종', 'Wind chimes', 0.86, 0.22, 1.56, { theme: 'music' }],
    ['music_frogs', 'yard', 'yard', 28, '개구리 합창단', 'Frog choir', 1.13, 0.33, 0.67, { theme: 'music' }],
    ['fence_notes', 'fence', 'front', 34, '음표 울타리', 'Music note fence', 1, 0.1, 0.42, { theme: 'music' }],
    ['steps_keys', 'steps', 'front', 20, '건반 디딤돌', 'Piano key steps', 1, 0.5, 0.05, { theme: 'music' }],
    ['gate_notes', 'gate', 'front', 40, '오선 아치', 'Arch of music', 2, 0.5, 2.4, { theme: 'music' }],
    ['bloom_chair', 'floor', 'seat', 36, '꽃잎 의자', 'Petal chair', 0.96, 0.85, 1.03, { theme: 'garden', out: true, seats: 1 }],
    ['bloom_stool', 'floor', 'seat', 16, '해바라기 스툴', 'Sunflower stool', 0.69, 0.67, 0.46, { theme: 'garden', out: true, seats: 1 }],
    ['bloom_table', 'floor', 'table', 40, '꽃 포장대', 'Flower wrapping table', 1.3, 0.72, 1.18, { theme: 'garden' }],
    ['bloom_bed', 'floor', 'bed', 90, '꽃바구니 침대', 'Flower basket bed', 1.38, 2.03, 1.59, { theme: 'garden', seats: 1, lie: [0, 0.46, -0.24, 0] }],
    ['bloom_shelf', 'floor', 'shelf', 52, '꽃 진열대', 'Flower stand', 1.32, 0.79, 1.67, { theme: 'garden', out: true }],
    ['bloom_lily', 'floor', 'light', 34, '은방울꽃 조명', 'Lily of the valley lamp', 0.77, 0.52, 1.48, { theme: 'garden' }],
    ['bloom_lotus', 'floor', 'light', 15, '수련 등', 'Water lily light', 0.35, 0.36, 0.13, { theme: 'garden', small: true, out: true }],
    ['bloom_orchid', 'floor', 'plant', 26, '난초 화분', 'Orchid', 0.7, 0.53, 1.04, { theme: 'garden' }],
    ['bloom_bench', 'floor', 'art', 48, '화분 작업대', 'Potting bench', 1.2, 0.59, 1.5, { theme: 'garden', out: true }],
    ['bloom_can', 'floor', 'art', 9, '물뿌리개', 'Watering can', 0.49, 0.2, 0.32, { theme: 'garden', small: true, out: true }],
    ['bloom_glass', 'floor', 'art', 42, '유리 온실 상자', 'Little glasshouse on legs', 0.69, 0.48, 1.19, { theme: 'garden' }],
    ['bloom_press', 'wall', 'wall', 16, '압화 액자', 'Pressed flowers in frames', 0.88, 0.04, 0.66, { theme: 'garden' }],
    ['bloom_wreath', 'wall', 'wall', 18, '꽃 리스', 'Flower wreath', 0.63, 0.15, 0.75, { theme: 'garden' }],
    ['bloom_dried', 'wall', 'wall', 15, '말린 꽃다발', 'Drying bouquets', 1.08, 0.16, 0.62, { theme: 'garden' }],
    ['bloom_rug', 'rug', 'rug', 24, '나뭇잎 러그', 'Big leaf rug', 1.76, 1.59, 0.02, { theme: 'garden' }],
    ['paper_vine', 'paper', 'surface', 28, '덩굴 벽지', 'Climbing vine wallpaper', 0, 0, 0, { theme: 'garden' }],
    ['tiles_bloom', 'boards', 'surface', 32, '온실 꽃 타일', 'Conservatory tiles', 0, 0, 0, { theme: 'garden' }],
    ['bloom_arbor', 'yard', 'yard', 66, '장미 아치 벤치', 'Rose arbour bench', 1.8, 0.77, 2.15, { theme: 'garden', seats: 2 }],
    ['bloom_greenhouse', 'yard', 'yard', 88, '작은 온실', 'Little greenhouse', 1.7, 1.44, 1.9, { theme: 'garden' }],
    ['bloom_mill', 'yard', 'yard', 60, '물레방아', 'Water wheel', 1.53, 0.85, 1.46, { theme: 'garden' }],
    ['bloom_clock', 'yard', 'yard', 34, '꽃 시계', 'Floral clock', 1.22, 1.17, 0.68, { theme: 'garden' }],
    ['fence_tulip', 'fence', 'front', 34, '튤립 울타리', 'Tulip fence', 1, 0.1, 0.42, { theme: 'garden' }],
    ['steps_leaf', 'steps', 'front', 18, '나뭇잎 디딤돌', 'Leaf stones', 1, 0.5, 0.05, { theme: 'garden' }],
    ['gate_bloom', 'gate', 'front', 34, '커다란 꽃 한 쌍', 'Two giant flowers', 2, 0.5, 1.9, { theme: 'garden' }],
    ['retro_sofa', 'floor', 'seat', 84, '부채꼴 소파', 'Fan-back sofa', 2.06, 0.99, 0.95, { theme: 'retro', seats: 3 }],
    ['retro_ball', 'floor', 'seat', 58, '공 모양 의자', 'Ball chair', 1.25, 1.11, 1.54, { theme: 'retro', seats: 1 }],
    ['retro_table', 'floor', 'table', 38, '밀크셰이크 탁자', 'Milkshake table', 1.15, 0.69, 1.16, { theme: 'retro' }],
    ['retro_bed', 'floor', 'bed', 98, '자동차 침대', 'Car bed', 1.34, 2.15, 0.78, { theme: 'retro', seats: 1, lie: [0, 0.47, -0.3, 0] }],
    ['retro_fridge', 'floor', 'shelf', 50, '둥근 냉장고', 'Rounded fridge', 0.7, 0.62, 1.6, { theme: 'retro' }],
    ['retro_neon', 'wall', 'light', 26, '네온 별 등', 'Neon star', 0.95, 0.07, 0.74, { theme: 'retro' }],
    ['retro_lava', 'floor', 'light', 14, '라바 램프', 'Lava lamp', 0.18, 0.18, 0.5, { theme: 'retro', small: true }],
    ['retro_plant', 'floor', 'plant', 24, '다리 달린 화분', 'Planter on three legs', 0.57, 0.59, 1.21, { theme: 'retro' }],
    ['retro_arcade', 'floor', 'play', 74, '오락기', 'Arcade machine', 0.65, 0.78, 1.6, { theme: 'retro' }],
    ['retro_jukebox', 'floor', 'play', 84, '주크박스', 'Jukebox', 0.92, 0.49, 1.46, { theme: 'retro' }],
    ['retro_tv', 'floor', 'play', 42, '브라운관 텔레비전', 'Old television', 0.86, 0.44, 1.4, { theme: 'retro' }],
    ['retro_phone', 'wall', 'wall', 18, '다이얼 전화', 'Dial telephone', 0.35, 0.15, 0.5, { theme: 'retro' }],
    ['retro_skates', 'wall', 'wall', 16, '롤러스케이트', 'Roller skates', 0.45, 0.14, 0.61, { theme: 'retro' }],
    ['retro_clock', 'wall', 'wall', 18, '햇살 시계', 'Sunburst clock', 0.83, 0.08, 0.83, { theme: 'retro' }],
    ['retro_rug', 'rug', 'rug', 24, '무지개 물결 러그', 'Rainbow wave rug', 2, 1.3, 0.02, { theme: 'retro' }],
    ['paper_retro', 'paper', 'surface', 28, '겹동그라미 벽지', 'Circles in circles wallpaper', 0, 0, 0, { theme: 'retro' }],
    ['tiles_diner', 'boards', 'surface', 30, '빨간 체크 바닥', 'Red chequered floor', 0, 0, 0, { theme: 'retro' }],
    ['retro_crates', 'yard', 'yard', 26, '우유 상자 벤치', 'Milk crate bench', 1.38, 0.42, 0.45, { theme: 'retro', seats: 2 }],
    ['retro_icecream', 'yard', 'yard', 60, '아이스크림 수레', 'Ice cream cart', 1.22, 0.96, 1.97, { theme: 'retro' }],
    ['retro_bicycle', 'yard', 'yard', 44, '자전거', 'Bicycle', 1.54, 0.55, 0.97, { theme: 'retro' }],
    ['retro_booth', 'yard', 'yard', 76, '공중전화 부스', 'Telephone booth', 0.98, 0.98, 2.1, { theme: 'retro' }],
    ['fence_diamond', 'fence', 'front', 28, '마름모 울타리', 'Diamond fence', 1, 0.1, 0.42, { theme: 'retro' }],
    ['steps_check', 'steps', 'front', 18, '체크 디딤돌', 'Chequered stones', 1, 0.5, 0.05, { theme: 'retro' }],
    ['gate_stars', 'gate', 'front', 44, '별 전구 기둥', 'Star light posts', 1.9, 0.4, 2, { theme: 'retro' }],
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
    ['cafe_bench', 'yard', 'yard', 60, '차양 벤치', 'Awning bench', 1.82, 0.75, 2.14, { theme: 'cafe', seats: 2 }],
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
  // The themes, in this order: [key, ko, en, the thing whose picture stands for it]. What has none goes with all of them.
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
