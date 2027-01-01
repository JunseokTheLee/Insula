// The database of the ateliers, played in memory: local development only,
// loaded by js/hall-mock.js for /ko/hall?mock&atelier and never on the real
// site. The rules are those of supabase/updates/0070_atelier.sql, 0078_atelier_village.sql, 0082_atelier_village_open.sql,
// 0085_atelier_letters.sql and, for the yards of the village, which have the same things, 0099_yards.sql (&yard, &noyard: js/hall-mock.js).
//   ?mock&garden          as &atelier: the garden has the houses of the neighbours' lane (not with &novillage alone)
//   ?mock&atelier         an atelier nobody has been in yet, and 200 fruits
//   ?mock&atelier=2 … 5   as it is on that level, with things in it; =full  level 5 and 60 things; with &cat=mine or =all it is 2 without it
//   &made                 a cardboard box, a ball of wool and a cat bed (js/hall-workshop-plan.js) stand in mine, one more of each lies in the store
//   &room=atelier         begins in it (atelier-<my id>); &room=atelier-bot-0 … in that of a stroller
//   &guest                looking on
//   &gifts, &nogifts      what has been given to the village (js/hall-commons-plan.js): js/hall-mock.js
//   &village=0            nobody in the village (=1, 2 …: only the first so many of the eight homes: bot-0 I follow, bot-20 a very long name, every other one without a picture, bot-21 nothing in it,
//                         bot-22 open only to those it follows, me among them); &novillage as before 0078
//                         (=N is as well how many lots of the village itself are taken: js/hall-mock.js)
//   &untold               mine is open to all, and I have not been told about the list; =old  as before 0082: not on it, either
//   &hidden               mine is open to all, and I have taken it off the list
//   &mail                 two letters of invitation nobody has shown me yet: from bot-0, and from bot-1, whose door is shut to everybody else;
//                         =seen  both have been on the card already; =many  I have left ten today; without it (or =0) nobody has written
//                         to me; &nomail as before 0085. (?letters is the real site's: open the card, seen or not)
//   &nofurnituregift      furniture cannot be given, as before 0132. &furniture=today: as much as one may in a day has been given; =full: whoever gets it
//                         has the most of it already; =N: N pieces lie in the store, the first two of them presents (6 with =today and =full);
//                         without it nothing more than the rest of the address says. &present=furniture: two pieces have arrived
//                         Hall.mockPresent('bot-0', 'sofa_cream', 'near' | 'room' | 'atelier') gives me one
//   &noateliergift        no present can be left in one, as before 0091. (&present=atelier: two that were left in mine, js/hall-mock.js)
// Whose may be entered: bot-0, 2, 3 … yes; bot-1 has shut it ('closed'; not with &mail), bot-4 has none. Every artist with a room has
// one, but for every third.
"use strict";
(function (H) {
  H.startAtelierMock = function (params, settings, myId) {
    // Stand-ins until js/hall-atelier-catalog.js is there (js/hall-atelier-room.js draws them as plain boxes).
    if (!window.ATELIER_ITEMS) window.ATELIER_ITEMS = [
      ['paper_cream', 'paper', 0, 0, 0, 0], ['paper_pink', 'paper', 8, 0, 0, 0], ['paper_mint', 'paper', 8, 0, 0, 0], ['boards_oak', 'boards', 0, 0, 0, 0], ['boards_honey', 'boards', 8, 0, 0, 0], ['stool_oak', 'floor', 0, 0.4, 0.4, 0.42, 1],
      ['sofa_x', 'floor', 14, 1.5, 0.75, 0.8, 2], ['chair_x', 'floor', 6, 0.5, 0.5, 0.85, 1], ['bed_x', 'floor', 20, 1.1, 1.9, 0.7, 1], ['table_x', 'floor', 8, 1, 0.7, 0.6], ['shelf_x', 'floor', 10, 0.9, 0.35, 1.7], ['easel_x', 'floor', 9, 0.7, 0.6, 1.5], ['lamp_x', 'floor', 5, 0.35, 0.35, 1.4], ['plant_x', 'floor', 4, 0.4, 0.4, 0.9], ['cart_x', 'floor', 6, 0.5, 0.4, 0.7], ['toy_x', 'floor', 3, 0.3, 0.3, 0.4], ['books_x', 'floor', 2, 0.3, 0.25, 0.3], ['drum_x', 'floor', 7, 0.45, 0.45, 0.5],
      ...Array.from({ length: 14 }, (_, i) => ['thing_' + 'abcdefghijklmn'[i], 'floor', 3, 0.3 + (i % 4) * 0.12, 0.3 + (i % 3) * 0.1, 0.3 + (i % 5) * 0.2]),
      ['rug_x', 'rug', 7, 1.6, 1.1, 0.02], ['mat_x', 'rug', 4, 0.8, 0.5, 0.02], ['frame_x', 'wall', 3, 0.5, 0.05, 0.4], ['clock_x', 'wall', 5, 0.35, 0.08, 0.35], ['board_x', 'wall', 6, 0.8, 0.05, 0.6], ['lights_x', 'wall', 6, 1.2, 0.06, 0.25],
    ].map(([key, kind, price, w, d, h, seats = 0]) => ({ key, kind, group: 'play', price, ko: key, en: key, w, d, h, seats }));
    const member0 = myId; let guest = false; myId = () => (guest ? '' : member0());          // guest: this one question is asked without an account
    const P = H.atelierPlan, how = params.get('atelier') || (/^(mine|all)$/.test(params.get('cat') || '') ? '2' : null), full = how === 'full', items = () => (window.ATELIER_ITEMS || []).filter(i => !i.told || settings.drawEnabled === true), found = key => items().find(i => i.key === key), of = key => found(key) || forYard.find(i => i.key === key);
    const forYard = (H.yard ? H.yard.NEW : []).map(([key, kind, group, price, ko, en, w, d, h, more]) => ({ key, kind, group, price, ko, en, w, d, h, ...more }));       // (until they are in js/hall-atelier-catalog.js)
    settings.atelierEnabled = H.mockAtelier = true; if (settings.atelierPhotos == null) settings.atelierPhotos = true;
    settings.atelierVillage = H.mockVillage = !params.has('novillage');
    settings.atelierLetters = H.mockLetters = !params.has('nomail'); settings.atelierGifts = !params.has('noateliergift');
    const r = H.util.rng(20261225), any = l => l[Math.floor(r() * l.length)];
    let purse = 200, been = !!how, lastPhoto = 0; const paid = new Map(), owned = new Map(), all = new Map(), album = new Map();
    // Which of mine came as presents (updates/0132_gift_furniture.sql).
    const gifted = new Map(), GOODS = settings.giftFurniture = !params.has('nofurnituregift') && !params.has('nogift'); if (settings.giftFurnitureDaily == null) settings.giftFurnitureDaily = 3; let handed = params.get('furniture') === 'today' ? settings.giftFurnitureDaily : 0;
    const givable = i => !!i && i.price > 0 && !i.made && (['floor', 'wall', 'rug'].includes(i.kind) || (i.kind === 'yard' && H.mockYards)), giftedNow = () => Object.fromEntries([...gifted].filter(([k, n]) => n > 0 && owned.get(k) > 0));
    const out = key => ours().things.filter(t => t.key === key).length + inYard(key);
    H.mockGoods = key => { if (owns(key) >= P.SAME) return false; owned.set(key, owns(key) + 1); gifted.set(key, (gifted.get(key) || 0) + 1); return true; };
    const have = () => (H.fruits && H.fruits.have != null ? H.fruits.have : purse);
    const plain = { level: 1, most: 0, wall: 'paper_cream', floor: 'boards_oak', things: [], who: null };

    // A room of that level with so many things in it, nothing inside another one and the middle left free.
    function furnish(level, count, seed, first = []) {
      const q = H.util.rng(seed), { w, d } = P.size(level), stand = items().filter(i => ['floor', 'rug', 'wall'].includes(i.kind)), things = first.slice(), taken = first.map(t => { const k = of(t.key); return { x: t.x, z: t.z, a: (t.yaw % 2 ? k.d : k.w) + 0.5, b: (t.yaw % 2 ? k.w : k.d) + 0.5, on: 'floor' }; });
      const free = (x, z, a, b, on) => x - a / 2 > 0.12 && x + a / 2 < w - 0.12 && z - b / 2 > 0.12 && z + b / 2 < d - 0.12 && !(on === 'floor' && ((Math.hypot(x - w / 2, z - d / 2) < 1) || (x < 2.2 && z > d - 1.5))) && !taken.some(t => t.on === on && Math.abs(t.x - x) < (t.a + a) / 2 + 0.06 && Math.abs(t.z - z) < (t.b + b) / 2 + 0.06);
      const wins = P.size(level).windows.map(([side, at]) => ({ side, u: at * (side === 'n' ? w : d) }));
      for (let i = 0; i < 4000 && things.length < count && stand.length; i++) {
        const k = things.length < stand.length ? stand[(things.length + (i % 7 ? 0 : i)) % stand.length] : stand[Math.floor(q() * stand.length)];
        if (things.filter(t => t.key === k.key).length >= P.SAME || (k.price === 0 && things.some(t => t.key === k.key))) continue;
        if (k.kind === 'wall') {
          const side = ['n', 'w', 'e'][Math.floor(q() * 3)], along = side === 'n' ? w : d, u = 0.4 + q() * (along - 0.8), y = 1.45 + q() * 0.7;
          if (wins.some(o => o.side === side && Math.abs(o.u - u) < 0.95 + k.w / 2) || things.some(t => t.wall === side && Math.abs(t.u - u) < (of(t.key).w + k.w) / 2 + 0.08)) continue;
          things.push({ key: k.key, wall: side, u: Math.round(u * 100) / 100, y: Math.round(y * 100) / 100 }); continue;
        }
        // Most furniture stands along a wall, its front to the room.
        const edge = k.kind === 'floor' && q() < 0.75 ? Math.floor(q() * 3) : -1, yaw = edge === 1 ? 1 : edge === 2 ? 3 : edge === 0 ? 0 : Math.floor(q() * 4), a = yaw % 2 ? k.d : k.w, b = yaw % 2 ? k.w : k.d;
        const x = edge === 1 ? a / 2 + 0.14 : edge === 2 ? w - a / 2 - 0.14 : q() * w, z = edge === 0 ? b / 2 + 0.14 : q() * d;
        if (!free(x, z, a, b, k.kind)) continue; taken.push({ x, z, a, b, on: k.kind }); things.push({ key: k.key, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw });
      }
      return things;
    }
    const COUNT = [0, 3, 8, 16, 24, 34], PEOPLE = { 'bot-0': ['달빛수채화', 'Moonlight Watercolour'], 'bot-1': ['하늘을 그리는 사람', null], 'bot-2': ['Mellow Kim', null], 'bot-3': ['초록고양이', 'Green Cat'],
      'bot-20': ['바람이 머무는 언덕 위의 작은 화실에서 고래를 그리는 수채화가 하늘별', 'Haneulbyeol, Who Paints Whales in a Small Studio on a Windy Hill'], 'bot-21': ['첫눈', null], 'bot-22': ['Lena Park', null], 'bot-23': ['귤따는오후', 'Tangerine Afternoon'], 'bot-24': ['모래알', 'Grain of Sand'] };
    // The village: who, how long ago it was arranged (hours). bot-21 has never been.
    const VILLAGE = [['bot-0', 700], ['bot-2', 3], ['bot-22', 9], ['bot-20', 26], ['bot-3', 50], ['bot-23', 200], ['bot-24', 2000], ['bot-21', null]].slice(0, /^\d+$/.test(params.get('village') || '') ? Number(params.get('village')) : 8);
    const FACES = { 'bot-0': 'cheer', 'bot-2': 'color', 'bot-20': 'find', 'bot-23': 'rest' };       // the others have no picture
    let listed = params.has('hidden') ? false : params.has('untold') ? null : how ? true : null;
    // The letters: those for me, and to whom I have left one (when).
    const LETTERS = params.get('mail'), DAY = 864e5, left = new Map(LETTERS === 'many' ? Array.from({ length: 10 }, (_, i) => [`bot-${40 + i}`, Date.now() - i * 36e5]) : []);
    const mail = !H.mockLetters || LETTERS == null || LETTERS === '0' || LETTERS === 'many' ? [] : [['bot-0', 5], ['bot-1', 40]].map(([from, h], i) => ({ id: i + 1, from, at: Date.now() - h * 36e5, seen: LETTERS === 'seen', gone: false }));
    const papers = kind => { const l = items().filter(i => i.kind === kind); return l.length ? any(l).key : null; };
    function other(id) {
      if (all.has(id)) return all.get(id); if (id === 'bot-4') return null;
      const n = H.util.hash(id); if (!id.startsWith('bot-') && n % 3 === 0) return null;
      const level = id === 'bot-21' ? 1 : 1 + n % 5, s = { level, most: P.LEVELS[level - 1].most, wall: papers('paper') || 'paper_cream', floor: papers('boards') || 'boards_oak', things: id === 'bot-21' ? [] : furnish(level, COUNT[level], n), who: id === 'bot-1' ? 'me' : id === 'bot-22' ? 'follow' : 'all' };
      all.set(id, s); return s;
    }
    function made(level) { if (!params.has('made')) return []; const { w, d } = P.size(level); for (const k of ['box_paper', 'ball_wool', 'bed_cat']) owned.set(k, 1); return [{ key: 'box_paper', x: w - 1.2, z: d - 1.3, yaw: 0 }, { key: 'ball_wool', x: w / 2 - 0.9, z: d / 2 + 0.6, yaw: 0 }, { key: 'bed_cat', x: w / 2 + 0.5, z: 0.9, yaw: 0 }]; }
    function ours() {
      const id = myId(); if (all.has(id)) return all.get(id);
      const level = full ? 5 : P.levelOf(P.LEVELS[Math.min(5, Math.max(1, how | 0)) - 1].most), s = { ...plain };
      if (full || how > 1) { Object.assign(s, { level, most: P.LEVELS[level - 1].most, things: furnish(level, full ? P.MOST_THINGS : COUNT[level], 7, made(level)), who: 'all' }); for (const t of s.things) owned.set(t.key, (owned.get(t.key) || 0) + 1); }
      else if (how) s.who = 'all';
      if (params.has('untold') || params.has('hidden')) { been = true; s.who = 'all'; }
      all.set(id, s); return s;
    }
    const mineOf = id => id === myId(), stateOf = id => (mineOf(id) ? ours() : other(id));
    const owns = key => { const i = of(key); return Math.max(owned.get(key) || 0, i && i.price === 0 ? 1 : 0); };
    // ---- the yards ----
    // Whose → { things, house, size }; 'me' is mine. What has been made of one is made up when somebody first looks at it.
    const yards = new Map(), YARD = params.get('yard') || '', SHARED = ['chair_wood', 'plant_lemon', 'lamp_paper', 'table_side', 'stool_mushroom', 'plant_tulips', 'bear', 'candles', 'brush_jar', 'plant_cactus', 'lamp_moon', 'yarn_basket', 'blocks', 'radio'];
    // So many things that stand well: one or two to sit on, for which there is no room later on, then the larger ones first, each with
    // its back to the fence if it can. size: how far back the yard reaches (js/hall-yard-plan.js, IT GROWS).
    // (reaches: js/hall-yard-place.js knows of larger yards. While it does not, what is further back is only looked at here.)
    const GROWS = !params.has('nogrow') && !!H.yard.sizeFor, EACH = !params.has('bykinds'), LARGE = params.get('yardsize'), KINDS = /^\d+$/.test(params.get('kinds') || '') ? Math.min(H.yard.MOST, Number(params.get('kinds'))) : -1;
    // Its places for plants moved about (the rules of updates/0148_yard_replant.sql): &respot everybody's, &respot=mine only mine; &noreplant as before 0148.
    const BEDS = !params.has('noreplant') && !!H.village.mayGrow, RESPOT = params.get('respot'), stray = (y, n, planted) => {
      const q = H.util.rng(n + 5); let now = y; if (H.yardPlace && H.yardPlace.bed) for (const k of [5, 4, 0, 1, 2, 3]) { const to = H.yardPlace.bed(now, k, (q() - 0.5) * 4.4, q() * H.village.deep(y.size || 0), planted); if (to) now = { ...now, spots: H.yardPlace.bedTo(now, k, to) }; } return now;
    };
    H.mockBed = (id, k) => { const y = BEDS && H.mockYards ? H.mockYardOf(id) : null; return (y && y.spots && y.spots[k]) || null; };
    const sized = i => (!GROWS || LARGE === null ? null : LARGE === 'mix' ? i % H.village.SIZES.length : Math.min(H.village.SIZES.length - 1, Math.max(0, Number(LARGE) || 0)));
    let reaches = null; const reach = () => (reaches === null ? (reaches = !!H.yardPlace && !!H.yardPlace.fits && H.yardPlace.fits({ things: [], house: {}, size: 3 }, 0, { key: 'pinwheel', u: 1, d: 8, yaw: 0 }, [])) : reaches);
    function lay(count, seed, planted, size = 0) {
      let best = []; for (const [turn, share] of (size ? [0.6, 0.3, 0.1, 0.3, 0.1, 0, 0] : [0.6]).entries()) { const l = lay1(count, seed + turn * 977, planted, size, share); if (l.length > best.length) best = l; if (best.length >= count) break; }        // (fewer large ones, if so many have no room)
      return best;
    }
    function lay1(count, seed, planted, size, share) {
      const deep = GROWS ? H.village.deep(size) : H.village.YARD.d;
      const q = H.util.rng(seed), V = H.village, big = forYard.filter(i => i.kind === 'yard').sort((a, b) => b.w * b.d - a.w * a.d), things = [], taken = [], shift = Math.floor(q() * big.length);
      const keys = [...big.map((_, i) => big[(i + shift) % big.length].key).slice(0, Math.ceil(count * share)).sort((a, b) => of(b).w * of(b).d - of(a).w * of(a).d), ...SHARED.map((_, i) => SHARED[(i + shift) % SHARED.length])].filter(k => of(k));
      const sit = [...big.filter(i => i.seats).map(i => i.key), 'chair_wood', 'stool_mushroom'].filter(k => of(k)), from = Math.floor(q() * sit.length), wanted = count > 3 ? 2 : 1; let sat = 0;
      const order = [...sit.map((_, i) => sit[(i + from) % sit.length]), ...keys, ...(size ? H.yard.OUT.filter(k => of(k) && !keys.includes(k) && !sit.includes(k)) : [])];
      const over = (a, b, air) => Math.abs(a.u - b.u) < (a.a + b.a) / 2 + air && Math.abs(a.d - b.d) < (a.b + b.b) / 2 + air, at1 = V.houseAt(size), house = { u: 0, d: at1, a: V.HOUSE.w, b: V.HOUSE.deep }, way = { u: 0, d: (at1 - V.HOUSE.deep / 2) / 2, a: H.yard.WAY, b: at1 - V.HOUSE.deep / 2 };
      for (const [turn, key] of order.entries()) {
        if (things.length >= count) break; const i = of(key), first = turn < sit.length; if (first ? sat >= wanted : things.some(t => t.key === key)) continue;
        for (let n = 0; n < (size ? 70 : 160); n++) {
          const yaw = Math.floor(q() * 4), a = yaw % 2 ? i.d : i.w, b = yaw % 2 ? i.w : i.d, side = q() < 0.5 ? -1 : 1, u = Math.round((q() < 0.6 ? side * (V.YARD.w / 2 - a / 2 - 0.14) : (q() - 0.5) * (V.YARD.w - a - 0.28)) * 100) / 100, d = Math.round((0.14 + b / 2 + q() * (deep - b - 0.28)) * 100) / 100, box = { u, d, a, b };
          if (over(box, house, 0.08) || (!i.flat && over(box, way, 0.02)) || taken.some(t => over(box, t, 0.06)) || planted.some(k => Math.abs(V.SPOTS[k][1] - u) < a / 2 + 0.42 && Math.abs(V.SPOTS[k][2] - d) < b / 2 + 0.42)) continue;
          const t = { key, u, d, yaw }; if (H.yardPlace && H.yardPlace.fits && (d + b / 2 < V.YARD.d - 0.14 || reach()) && !H.yardPlace.fits({ things: [...things, t], house: {}, size }, things.length, t, planted)) continue;
          things.push(t); taken.push(box); if (first) sat++; break;
        }
      }
      return things;
    }
    // The way into a yard: `n` picks one. Asked for in the address it is the same everywhere (&gate=…), or another one each time.
    const WAY = params.get('gate'), ways = H.mockGates ? [...H.yard.WAYS.map(w => w[0]), ...forYard.filter(i => i.kind === 'gate').map(i => i.key)] : [], wayOf = (n, some) => { const k = !ways.length || WAY === '0' ? null : WAY === 'all' ? ways[yards.size % ways.length] : WAY ? ways.find(w => w === WAY || w === 'gate_' + WAY) : some ? ways[n % ways.length] : null; return k ? { gate: k } : {}; };
    // H.mockYardOf(whose, the spots where something grows, what another tab says of it) → { things, house, size } | null. size: what was asked for (&yardsize), else
    // what the things in it are worth, as the database has filled it in; not there at all with &nogrow
    H.mockYardOf = (id, planted, told) => {
      if (told !== undefined) { yards.set(id, told); return told; }
      if (!yards.has(id)) {
        const n = H.util.hash(String(id) + 'yard'), mine = id === 'me', full = YARD === 'full', C = H.yard.COLOURS, one = (l, k) => l[(n >>> k) % l.length], kind = k => one(forYard.filter(i => i.kind === k), 5).key, spots = planted || (H.mockLot() || { planted: [] }).planted;
        const some = mine && KINDS >= 0, does = some ? KINDS > 0 : full || (mine ? YARD === 'mine' : YARD !== 'mine' && n % 2 === 0), want = sized(yards.size), big = some && GROWS ? Math.max(want || 0, H.yard.sizeFor(KINDS)) : want || 0;
        const y = !does ? null : { things: lay(some ? KINDS : full ? (GROWS ? H.yard.mostOf(big) : 12) : mine ? 8 : 2 + n % 6, n, spots, big), house: { roof: one(C.roof, 0)[0], wall: one(C.wall, 3)[0], door: one(C.door, 6)[0], ...((full || n % 3) && { fence: kind('fence') }), ...((full || n % 5) && { steps: kind('steps') }), ...wayOf(n >>> 7, full || mine || n % 2) } } , way = y ? {} : wayOf(0, false), bare = y || (way.gate || big ? { things: [], house: way } : null), all1 = bare && GROWS ? { ...bare, size: want === null || some ? Math.max(big, H.yard.sizeFor(H.yard.worth(bare.things, EACH))) : want } : bare;
        yards.set(id, BEDS && RESPOT !== null && (RESPOT !== 'mine' || mine) ? stray(all1 || { things: [], house: {}, ...(GROWS && { size: 0 }) }, n, spots) : all1); if (mine && all1) { for (const t of all1.things) own1(t.key); for (const k of ['fence', 'steps', 'gate']) if (all1.house[k]) own1(all1.house[k]); }
      }
      return yards.get(id);
    };
    const own1 = key => { const i = of(key); if (i && (i.price || i.made)) owned.set(key, (owned.get(key) || 0) + 1); };
    // Somebody has changed theirs: another one than before.
    H.mockYardNew = (id, planted) => { const q = Math.floor(Math.random() * 1e9), C = H.yard.COLOURS, one = l => l[q % l.length], size = GROWS ? (H.mockYardOf(id, planted) || {}).size || 0 : 0, things = lay(3 + q % 8, q, planted, size), y = { things, ...(GROWS && { size: Math.max(size, H.yard.sizeFor(H.yard.worth(things, EACH))) }), house: { roof: one(C.roof)[0], wall: one(C.wall)[0], door: one(C.door)[0], fence: one(forYard.filter(i => i.kind === 'fence')).key, ...wayOf(q >>> 4, true) } }; yards.set(id, y); return y; };
    // ---- what has been given to the village (js/hall-commons-plan.js, the rules of updates/0110_village_gifts.sql) ----
    // village → Map(place → { key, lot }); whose it is, is who lives on that lot. One of them is made up when somebody first looks at it.
    const presents = new Map(), GIFTS = params.get('gifts'), here1 = () => (H.mockGifts && myId() && H.mockLot ? H.mockLot() : null);
    // lots: those somebody lives on
    H.mockGiven = (village, lots) => {
      if (!presents.has(village)) {
        const C = H.commons, map = new Map(), at = here1(), mine = at && at.village === village ? at.lot : 0, others = lots.filter(n => n !== mine), keys = Object.keys(C.KEYS); presents.set(village, map);
        C.SPOTS.forEach((q, i) => {
          if (GIFTS === '0' || !lots.length || (GIFTS !== 'full' && (i * 7 + village) % 3)) return; const lot = GIFTS === 'full' && mine && (i === 3 || i === 5) ? mine : others[i % others.length]; if (!lot) return;
          const fit = keys.filter(k => C.fits(k, q) && C.KEYS[k] === q.size), key = fit[(i + (q.size === 'large' ? 2 : 0)) % fit.length]; map.set(q.n, { key, lot }); if (lot === mine) own1(key);
        });
      }
      return presents.get(village);
    };
    const mineThere = () => { const at = here1(); return at ? [...H.mockGiven(at.village, H.mockLived(at.village))].filter(([, g]) => g.lot === at.lot) : []; }, inVillage = key => mineThere().filter(([, g]) => g.key === key).length;
    const inYard = H.mockYardUsed = key => inVillage(key) + inFront(key), inFront = key => { const y = H.mockYards && myId() && H.mockLot && H.mockLot() ? H.mockYardOf('me') : null; return y ? y.things.filter(t => t.key === key).length + (y.house.fence === key || y.house.steps === key || y.house.gate === key) : 0; };
    const list = () => { inYard(''); return Object.fromEntries([...items(), ...forYard.filter(i => !found(i.key))].filter(i => owns(i.key)).map(i => [i.key, owns(i.key)])); };       // (what stands in the yard is mine from the beginning)
    const member = () => { if (!myId()) throw new Error('sign-in required'); };
    const may = id => { if (mineOf(id)) return ''; const s = stateOf(id); return !s ? 'none' : s.who === 'all' || (id === 'bot-22' && myId()) || (myId() && mail.some(l => l.from === id)) ? '' : 'closed'; };
    if (GOODS && params.has('furniture')) { const l = [...items(), ...forYard.filter(i => !found(i.key))].filter(givable), n = Number(params.get('furniture')) || 6; ours(); for (let j = 0; j < n; j++) { const key = l[(j * 17 + 3) % l.length].key; owned.set(key, Math.min(P.SAME, (owned.get(key) || 0) + 1 + Number(j === 1))); if (j < 2) gifted.set(key, 1); } if (n > 2) { const y = l.find(i => i.kind === 'yard'); if (y) owned.set(y.key, 1); } }
    H.mockMay = id => !may(id);        // (for a present left there, and for the houses of the village: js/hall-mock.js)
    H.mockHang = (id, p) => { photosOf(id).unshift({ id: ++lastPhoto, by: p.by.id, at: p.at, scene: p.scene }); };        // (js/hall-photo-mock.js)
    H.mockPerson = id => (PEOPLE[id] ? faced(id) : null);
    H.mockLevel = () => ours().level; H.mockThing = key => { if (owns(key) >= P.SAME) return false; owned.set(key, owns(key) + 1); return true; };       // (for my cat: js/hall-mock.js)
    const listing = () => ({ who: ours().who, listed: params.get('untold') === 'old' ? listed === true : listed !== false, told: listed !== null }), distinct = s => new Set(s.things.map(t => t.key)).size;
    const names = id => (id === member0() ? { id, username: '나', name_en: 'Me' } : { id, username: (PEOPLE[id] || ['도자기굽는밤'])[0], name_en: (PEOPLE[id] || [0, 'Night Potter'])[1] });
    function photosOf(id) {
      if (!album.has(id)) album.set(id, how || !mineOf(id) ? Array.from({ length: id === 'bot-21' ? 0 : full ? 14 : 3 }, (_, i) => {
        const s = stateOf(id), { w, d } = P.size(s.level), tint = () => '#' + ['f2a48f', 'f7dc8c', 'b9b4ec', 'b9d8a0', '8ec5e6', 'e98fb0'][Math.floor(r() * 6)];
        return { id: ++lastPhoto, by: `bot-${i % 4}`, at: new Date(Date.now() - (i + 1) * 7.3e7).toISOString(), scene: { v: 1, look: { colors: [tint(), tint(), tint()], head: any((window.HALL_ITEMS || []).filter(k => k.slot === 'head').map(k => k.key)) || 'sprout', face: null, neck: null, skin: H.SKINS ? H.SKINS[(i * 3 + 1) % H.SKINS.length].key : 'cream', patches: [], flower: null, paint: null }, pose: P.POSES[i % P.POSES.length], x: w / 2, z: d / 2, yaw: Math.PI, camera: { x: w / 2 + 0.5, y: 1.3, z: d - 0.4, tx: w / 2, ty: 0.8, tz: d / 2 }, room: { level: s.level, wall: s.wall, floor: s.floor, things: s.things } } };
      }) : []);
      return album.get(id);
    }
    const faced = id => ({ ...names(id), avatar: FACES[id] ? `/hall/play-${FACES[id]}.webp` : null });
    const toPhoto = (p, owner) => ({ id: p.id, by: names(p.by), at: p.at, scene: p.scene, mine: p.by === myId(), owner });
    const rpc = {
      atelier_look: ({ p_owners: ids }) => ids.filter(id => !may(id)),
      atelier_me: ({ p_enter: enter }) => {
        member(); const first = !been, gift = first && enter; if (gift) { been = true; purse = have() + 10; }
        return { ok: true, state: ours(), owned: list(), ...(GOODS && { gifted: giftedNow() }), fruits: gift ? purse : have(), first, village: H.mockVillage ? listing() : null, gift: gift ? { fruits: 10, key: 'stool_oak' } : null };
      },
      atelier_village: () => ({
        ok: true, reason: null, me: myId() ? listing() : null,
        homes: [...VILLAGE, ...(guest && member0() && listed !== false && all.has(member0()) ? [[member0(), 1]] : [])].filter(([id]) => !may(id)).map(([id, h]) => { const s = stateOf(id); return { person: faced(id), things: distinct(s), level: s.level, photos: photosOf(id).length, at: h == null ? null : new Date(Date.now() - h * 36e5).toISOString(), follow: id === 'bot-0' && !!myId() }; })
          .sort((a, b) => b.follow - a.follow || (b.at || '').localeCompare(a.at || '')),
      }),
      atelier_list: ({ p_on: on }) => { member(); listed = on === true; return { ok: true, me: listing(), reason: null }; },
      atelier_letters: () => {
        member(); return { ok: true, letters: mail.filter(l => !l.gone && !may(l.from)).map(l => { const s = stateOf(l.from); return { id: l.id, person: faced(l.from), things: distinct(s), level: s.level, at: new Date(l.at).toISOString(), seen: l.seen }; }), reason: null };
      },
      // (Choosing 'me' takes mine back, which nobody here notices: the seven days go on all the same.)
      atelier_letter_leave: ({ p_owner: id }) => {
        member(); const no = reason => ({ ok: false, reason }), t = Date.now();
        if (mineOf(id) || may(id)) return no('closed'); if (t - (left.get(id) || 0) < 7 * DAY) return no('already'); if ([...left.values()].filter(at => t - at < DAY).length >= 10) return no('many');
        ours(); left.set(id, t); return { ok: true, reason: null };
      },
      atelier_letters_seen: ({ p_ids: ids }) => { member(); for (const l of mail) if (ids.includes(l.id)) l.seen = true; return { ok: true }; },
      atelier_letter_gone: ({ p_id: id }) => { member(); const l = mail.find(m => m.id === id); if (l) l.gone = l.seen = true; return { ok: !!l }; },
      atelier_visit: ({ p_owner: id }) => { const no = may(id); return no ? { ok: false, state: null, reason: no } : { ok: true, state: stateOf(id), owner: names(id), reason: null }; },
      atelier_save: ({ p_things: things, p_wall: wall, p_floor: floor }) => {
        member(); const s = ours(), used = new Map(), no = reason => ({ ok: false, state: s, reason });
        if (!Array.isArray(things) || things.length > P.MOST_THINGS) return no('place');
        for (const t of things) used.set(t.key, (used.get(t.key) || 0) + 1);
        for (const [key, n] of used) if (n > owns(key) - inYard(key) || !['floor', 'rug', 'wall'].includes((of(key) || {}).kind)) return no('missing');
        if (!owns(wall) || !owns(floor)) return no('missing');
        const most = Math.max(s.most, used.size), next = P.clean({ ...s, things, wall, floor, most, level: P.levelOf(most) }); if (next.things.length !== things.length) return no('place');
        all.set(myId(), next); return { ok: true, state: next, reason: null };
      },
      atelier_open: ({ p_who: to }) => { member(); if (['all', 'follow', 'me'].includes(to)) ours().who = to; return { ok: ours().who === to, state: ours() }; },
      atelier_buy: ({ p_key: key, p_ticket: ticket }) => {
        member(); const i = of(key), n = have(), no = reason => ({ ok: false, owned: list(), fruits: n, reason });
        if (paid.has(ticket)) return { ok: true, owned: list(), fruits: n, reason: null };
        if (!i || i.made || (!H.mockYards && ['yard', 'fence', 'steps'].includes(i.kind)) || (!H.mockGates && i.kind === 'gate')) return no('none'); if (i.price === 0 || owns(key) >= (['paper', 'boards', 'fence', 'steps', 'gate'].includes(i.kind) ? 1 : P.SAME)) return no('full'); if (n < i.price) return no('fruits');
        paid.set(ticket, key); owned.set(key, owns(key) + 1); purse = n - i.price; return { ok: true, owned: list(), fruits: purse, reason: null };
      },
      atelier_sell: ({ p_key: key, p_ticket: ticket }) => {
        member(); const i = of(key), s = ours(), got = Math.max(1, Math.floor(((i || {}).price || 0) / 2)), no = reason => ({ ok: false, owned: list(), ...(GOODS && { gifted: giftedNow() }), fruits: have(), got: 0, reason });
        if (paid.has(ticket)) return { ok: true, owned: list(), fruits: have(), got, reason: null };
        if (!i || i.made || !owns(key)) return no('none'); if (i.price === 0) return no('free'); if ((gifted.get(key) || 0) >= owns(key)) return no('gift'); if (owns(key) <= s.things.filter(t => t.key === key).length + (s.wall === key || s.floor === key) + inYard(key)) return no('placed');
        paid.set(ticket, key); if (owns(key) > 1) owned.set(key, owns(key) - 1); else owned.delete(key); purse = have() + got; return { ok: true, owned: list(), fruits: purse, got, reason: null };
      },
      furniture_spare: () => {
        member(); if (!GOODS) return { ok: false, things: [], daily: 0, left: 0, reason: 'off' }; const all1 = list();
        return { ok: true, things: Object.keys(all1).filter(k => givable(of(k)) && owned.get(k) > 0).map(k => ({ key: k, n: Math.max(0, owned.get(k) - out(k)), up: Math.min(owned.get(k), out(k)) })), daily: settings.giftFurnitureDaily, left: Math.max(0, settings.giftFurnitureDaily - handed), reason: null };
      },
      // (Everybody has the most there can be of the second thing with &furniture=full.)
      furniture_gift: ({ p_ticket: ticket, p_to: to, p_key: key, p_atelier: home }) => {
        member(); const i = of(key), say1 = (ok1, reason) => ({ ok: ok1, left: Math.max(0, (owned.get(key) || 0) - out(key)), owned: list(), gifted: giftedNow(), reason }), no = reason => say1(false, reason);
        if (!GOODS) return no('off'); if (to === myId()) return no('own'); if (home && may(to)) return no('closed'); if (paid.has(ticket)) return say1(true, null);
        if (!givable(i) || !(owned.get(key) > 0)) return no('none'); if (owned.get(key) <= out(key)) return no('placed'); if (handed >= settings.giftFurnitureDaily) return no('today'); if (params.get('furniture') === 'full') return no('full');
        paid.set(ticket, key); handed++; gifted.set(key, Math.max(0, (gifted.get(key) || 0) - 1)); if (owned.get(key) > 1) owned.set(key, owned.get(key) - 1); else owned.delete(key); return say1(true, null);
      },
      yard_me: () => {
        member(); const at = H.mockYards && H.mockLot ? H.mockLot() : null; return at ? { ok: true, yard: H.mockYardOf('me'), village: at.village, lot: at.lot, reason: null, ...(GROWS && { grows: true, each: EACH }), ...(BEDS && { replants: true }), ...(H.mockGates && { gates: true }), ...(H.mockGifts && { gifts: Object.fromEntries(mineThere().map(([, g]) => [g.key, inVillage(g.key)])) }) } : { ok: false, yard: null, village: null, lot: null, reason: H.mockYards ? 'none' : 'off' };
      },
      yard_save: ({ p_things: things, p_house: house }) => {
        member(); const at = H.mockYards && H.mockLot ? H.mockLot() : null, no = reason => ({ ok: false, yard: at ? H.mockYardOf('me') : null, reason }); if (!H.mockYards) return no('off'); if (!at) return no('none');
        if (!Array.isArray(things) || things.length > H.yard.MOST) return no('place'); H.mockYardOf('me');
        const up = ours().things, used = new Map(); for (const t of things) used.set(t.key, (used.get(t.key) || 0) + 1);
        for (const [key, n] of used) if (!H.yard.may(key) || n > owns(key) - up.filter(t => t.key === key).length - inVillage(key)) return no('missing');
        // (As updates/0143_yard_size.sql: a page that knows of no such size does not see all that is there, and may not write over it.)
        const was = H.mockYardOf('me'), size = GROWS ? Math.max((was && was.size) || 0, H.yard.sizeFor(H.yard.worth(things, EACH))) : 0, knows = GROWS ? Math.max(0, Number(house && house.size) || 0) : 0;
        if (GROWS && (things.length > H.yard.mostOf(size) || things.some(t => t.d > H.village.deep(size)) || (was && (was.things.length > H.yard.mostOf(knows) || was.things.some(t => t.d > H.village.deep(knows)))))) return no('place');
        if (!GROWS && things.length > 12) return no('place');
        const h = { ...house }; if (!H.mockGates) delete h.gate; else if (!h.gate) h.gate = (was && was.house.gate) || null;
        // Where its spots are: nothing said of them, and they stay; null, and they are where they always were.
        const beds = !BEDS ? null : house && 'spots' in house ? house.spots : (was && was.spots) || null; if (beds && !H.village.cleanSpots(beds, size) && JSON.stringify(beds) !== JSON.stringify(H.village.SPOTS.map(s => s.slice(1)))) return no('place');
        const spots = beds ? H.village.cleanSpots(beds, size) : null, next = H.yard.clean({ things, house: h, size }), free = k => k === 'none' || k === 'arch'; for (const k of ['fence', 'steps', 'gate']) if (h[k] && ((!owns(h[k]) && !(k === 'gate' && free(h[k]))) || next.house[k] !== h[k])) return no('missing');
        if (next.things.length !== things.length || ['roof', 'wall', 'door'].some(k => h[k] && next.house[k] !== h[k])) return no('place');
        const y = { things: next.things, house: Object.fromEntries(Object.entries(next.house).filter(([, k]) => k)), ...(GROWS && { size }), ...(spots && { spots }) }; yards.set('me', y.things.length || Object.keys(y.house).length || size || spots ? y : null); if (H.mockYardTold) H.mockYardTold(yards.get('me')); return { ok: true, yard: yards.get('me'), reason: null };
      },
      village_gift: ({ p_village: v, p_spot: n, p_key: key }) => {
        const at = here1(), no = reason => ({ ok: false, gifts: H.mockGifts ? H.mockGiftRows(v) : [], reason }); if (!myId()) return no('signin'); if (!H.mockGifts) return no('off'); if (!at || at.village !== v) return no('home'); if (!H.commons.fits(key, n)) return no('place');
        const map = H.mockGiven(v, H.mockLived(v)), was = map.get(n), all1 = { ok: true, reason: null }; if (was && was.lot !== at.lot) return no('taken'); if (was && was.key === key) return { ...all1, gifts: H.mockGiftRows(v) };
        if (params.has('gifttwo') && !was && mineThere().length >= 2) return no('many'); if (owns(key) - ours().things.filter(t => t.key === key).length - inYard(key) < 1) return no('missing');
        map.set(n, { key, lot: at.lot }); return { ...all1, gifts: H.mockGiftRows(v) };
      },
      village_gift_back: ({ p_village: v, p_spot: n }) => {
        const at = here1(); if (!at || at.village !== v) return { ok: false, gifts: H.mockGifts ? H.mockGiftRows(v) : [], reason: !H.mockGifts ? 'off' : myId() ? 'home' : 'signin' };
        const map = H.mockGiven(v, H.mockLived(v)), g = map.get(n); if (g && g.lot === at.lot) map.delete(n); return { ok: true, gifts: H.mockGiftRows(v), reason: null };
      },
      atelier_photos: ({ p_owner: id, p_all: all }) => (may(id) ? [] : photosOf(id).slice(0, all ? P.ALBUM : P.WALL_PHOTOS + 1).map(p => toPhoto(p, id))),
      atelier_hang: ({ p_owner: id, p_scene: c }) => {
        member(); const s = stateOf(id), l = photosOf(id), no = may(id) || (l.length >= P.ALBUM ? 'full' : l.filter(p => p.by === myId() && Date.now() - new Date(p.at) < 864e5).length >= 5 ? 'today' : ''); if (no) return { ok: false, photo: null, reason: no };
        const look = (window.__hall && window.__hall.mine.look) || {}, cat = H.mockCatPhoto ? H.mockCatPhoto(c.cat, P.size(s.level)) : null, p = { id: ++lastPhoto, by: myId(), at: new Date().toISOString(), scene: { v: 1, look: { colors: look.colors || [], head: look.head || null, face: look.face || null, neck: look.neck || null, patches: look.patches || [], ...Object.fromEntries([...(H.WEAR || []).slice(3), 'skin'].map(k => [k, look[k] || null])), flower: c.flower || null, paint: c.paint || null }, pose: c.pose, x: c.x, z: c.z, yaw: c.yaw, camera: c.camera, room: { level: s.level, wall: s.wall, floor: s.floor, things: s.things }, ...(cat && { cat }) } };
        l.unshift(p); return { ok: true, photo: toPhoto(p, id), reason: null };
      },
      atelier_unhang: ({ p_photo: pid }) => { member(); for (const [id, l] of album) { const i = l.findIndex(p => p.id === pid && (mineOf(id) || p.by === myId())); if (i >= 0) { l.splice(i, 1); return { ok: true }; } } return { ok: false, reason: 'none' }; },
    };
    H.atelierServer = async (fn, args, asGuest) => { await new Promise(go => setTimeout(go, 120)); guest = !!asGuest; try { return JSON.parse(JSON.stringify(rpc[fn](JSON.parse(JSON.stringify(args))))); } finally { guest = false; } };
  };
})(window.Hall);
