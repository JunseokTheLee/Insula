// Hall.shopsPlan — THE TWO SHOPS (2026-12-31): one for small things by the sea, in the garden's first zone; one for furniture, since 2027-01-01 in the ateliers' village.
// This file is the agreement: what there is, who makes what. It draws nothing. Needs hall-core.js.
//
// WHAT THE SITE OWNER WANTS   "우리의 정원의 바닷가 쪽 양쪽에 소품 상점과 가구 상점." At the shop of small things one buys and sells snacks, cat treats and what a doll wears
//   (and buys what a cat wears); at the furniture shop furniture for the atelier and things for the yard. SELLING HAPPENS AT THE SHOPS ONLY, and so does buying small things.
//   FURNITURE IS BOUGHT WHERE IT IS PUT UP (2027-01-02, the owner's wish): while decorating the atelier or the yard, and for the village's common ground. The furniture shop sells it as well.
//
// NEVER   · real money · running out, "only today", a clock, a price that changes from day to day · a queue, or waiting · a ranking, how much somebody has · a card that opens by itself ·
//         a push · other people's purchases · grey, gradients, glass, colour emoji
//
// 1 THE PLACE   SMALL THINGS: by the sea in the garden's zone 1, left of the way there, inside of the great tree (PLACES).
//     FURNITURE: in every village the same (TOWN), in its middle, right of the way down to the sea, for what it sells is for the houses there (the site owner's wish, 2027-01-01). Its sign is seen
//     as soon as one comes in, the way keeps its view of the sea, and the blot's ways pass it by. (Beside the gate it stood right behind whoever came in, before the camera.) While there is no village (gardenData.hasLots) it stands by the sea in the garden, on the right, where it was: PLACES has both.
//     at(zone, town) says which stand in a zone; town: there are villages. gardenPlan.stalls(zone) is the same for this page. A place says itself by which way one gets there: way, round, from.
//     What one sees on coming in stays free: the middle of the sea (x -6 … 6). Their ground is blocked for walking, for cats and for the people of the village alike, the same for everybody.
//     A paved way leads from the round place by the sea to each front. No more than 4 draw calls and 9,000 triangles for each shop, all of it; js/hall-pace.js must not hide them.
// 2 THE STALLS  small wooden houses like toys: a striped awning (coral and cream left, mint and cream right), a counter, a hanging sign with the name in the page's language, a brass bell. In the open front
//     TODAY'S DISPLAY: six real things, chosen by the day in Korea, the same for everybody: P.display(kind, day). Nothing is cheaper or gone tomorrow for it; every other thing can be had just as well.
//     At night lamps (Hall.sky). When I step up the bell rings once, softly.
// 3 SMALL THINGS (kind 'goods')
//     BUY   snacks, cat treats, wearables of tiers 1 and 2; clothes for my cat (the prices and the function they have: js/hall-cat-plan.js WEAR, Hall.catData.buy). Wearables one each.
//     SELL  my own snacks, cat treats and wearables. Tier 3 (special: only games give it) is bought by the shop but never sold there.
//     NOT TRADED   season 'xmas' and 'made', the sprout, flowers, cats' clothes, and whatever somebody has GIVEN me (hall_items_owned.gifted). What is eaten or given on goes from the gifts first,
//           what is sold only from my own.
//     TRY ON   the card of a wearable shows MY doll wearing it (Hall.doll.portrait), before anything is paid.
//     Selling is never refused for the day's sake (0137): in 24 hours sales bring full prices up to shopSellDaily fruits, after that one fruit for each thing.
// 4 FURNITURE (kind 'furniture')
//     BUY   everything of js/hall-atelier-catalog.js that has a price, with fences, stepping stones and gates. SELL as today: half its price, not what was given, not what was made.
//           What stands in my atelier, in my yard or on the village's common ground is in the list as well: "치우고 팔기" takes it away there first, then sells it.
//     THE BASKET (Hall.basket)   keys of furniture I mean to buy, in this browser, by account. Filled from the shop's own cards and while decorating. "모두 사기" buys one after the other; what there are not enough
//           fruits for stays in it. Afterwards one button: "내 아뜰리에로 가서 놓기" (or the yard, when all of it is for the yard).
// 5 WHILE DECORATING (P.only(settings))   the sheet of things to get stays as it is, its cards say "열매 n개로 사기" and "놓아 보기", and "열매로 바꾸기" says that this is done at the shop, with a button that goes there.
//     A thing tried out stands in the draft like any other, marked with a small basket, and is bought where it stands: from the button beside its name, or on "done", which asks once for all of them (Hall.atelierShop, bill). What is not bought comes out again by itself and lies in the basket of the furniture shop. The room as it is saved never has it.
//     With P.only false everything there is as it was before the shops.
// 6 GUESTS   may go in, look and try on. "사기" and "팔기" ask them to sign in: h.ask('shop').
//
// WHO MAKES WHAT        h: js/hall-cat-plan.js, THE SCREENS. Every worker has i18n keys of their own prefix, on their own line in js/i18n/{ko,en}.js ("shops: X").
//   (A) js/hall-shops.js   Hall.shops   [prefix shops]     going there and stepping up; wired into js/hall.js, js/hall-panels.js (menu), js/hall-join.js (the card 'shop'), css/hall-shops.css top part
//         .on(settings) -> bool · .create(h) -> shops      enter(room) · leave() · update(dt, now) · tap(kind) · wants() · offer(left) -> 0 | 1 ("들어가기"; opens the screen of that shop) · keep(above) · isOpen · close() · busy · resume(kind)
//         .go(kind, zone) from anywhere: to where that shop stands (the one where I am, else in the village I live in; zone: that very one) and up to it, then its screen. Leaving a room that is being decorated saves it first. Set by create; does nothing before
//         .home(where)   'atelier' | 'yard': there, and decorating begins, for the button after buying
//         the ground: js/hall-garden-plan.js, js/hall-garden-land.js (blocks, paths, rocks out of the way, cats and people of the village walk round), js/hall-world.js world.pick -> { kind: 'shop', shop: 'goods' | 'furniture' },
//         js/hall-garden-map.js (on the map, pressed: go there), js/hall-backdrop.js (photographs), the menu's two lines with the number in the basket
//   (B) js/hall-shops-data.js   Hall.shopData, Hall.basket; updates/0136_shops.sql, js/hall-mock.js, js/common.js, admin pages (options; the flow of fruits), js/guest.js KIND 'shop'   [prefix shopData]
//         .has(settings) · load() -> Promise<State>, once a visit, never rejects · state: State | null · on(f)
//             State { goods: Map<key, { buy: n | null, sell: n | null, tier }>, gifted: Map<key, n>, left: how many fruits sales may still bring at full price today, daily, after }       for guests too (gifted empty)
//         buy(key) -> { ok, qty, fruits, reason }     'signin' | 'fruits' | 'has' | 'full' | 'none' | 'off' | 'lost' | 'error'
//         sell(key) -> { ok, qty, fruits, got, left, reason }     also 'gift' (only given ones left) | 'today'. What I wear is taken off by the database when the last one goes; the caller tells the page through h.took / h.wear
//         mayBuy(key, items) · maySell(key, items) -> null | reason     without asking anybody
//         Hall.basket: list() -> [{ key, n }] · add(key, n = 1) · take(key, n = 1) · count() · sum() -> fruits · clear() · on(f)     furniture only, at most BASKET things in all; localStorage by account; never asks the database
//   (C) js/hall-shops-goods.js  Hall.shopGoods.create(h) -> { open(tab), close(), isOpen }   css/hall-shops-goods.css   [prefix goods]     the screen of small things: "사기" | "팔기", inside of it 간식 · 고양이 간식 · 꾸미기 · 고양이 옷
//         js/hall-cat-life.js: with P.only the cat's own sheet dresses it but sends one here for new clothes
//   (D) js/hall-shops-furniture.js  Hall.shopFurniture.create(h) -> the same   css/hall-shops-furniture.css   [prefix furn]     the furniture shop on top of Hall.atelierShop.store: buy | sell | basket; "치우고 팔기"
//         js/hall-atelier-shop.js, js/hall-yard.js, js/hall-commons.js: section 5
//   (E) js/hall-shops-stalls.js  Hall.shopStalls.build({ THREE, kind, day, settings }) -> { root, update(dt, now, { night, open, away }), ring(), lamps: [{ x, y, z }], dispose }     no words but the sign; root stands at the middle of its ground, front toward -z
//         (like the workshop's tent, js/hall-workshop-tent.js); models of the display from Hall.items and Hall.atelierThings, made small enough for the counter and for the budget
//
// THE DATABASE (0136, B)   hall_items_owned.gifted; hall_gift marks what it gives; table shop_sales (rights revoked): who, when, how much, for the day's limit; shop_state(), shop_buy(p_key, p_ticket), shop_sell(p_key, p_ticket).
//   Prices come from the site options below; the shop never pays more than half of what it takes. The options shopsEnabled and shopsOnly are switched on by 0136. A missing key is a no.
//
// TRYING IT OUT   ?mock&garden&room=garden: &shop=goods | furniture (opens that screen) · &fruit=N · &basket=key,key · &noshops · &shopsfree (P.only false) · &soldout (sales bring no more today) · &gifted (half of what I have was given) · &day=N (the display)
"use strict";
(function (H) {
  const spot = (x, z, turn) => { const c = Math.cos(turn), s = Math.sin(turn), at = (u, d) => ({ x: x + c * u + s * d, z: z - s * u + c * d }); return { x, z, turn, c, s, at }; };
  // turn: as three.js turns things, 0 looks at the hall (+z). w, d: all of its ground. stand: where one stands to buy. A may move them by some centimetres.
  const W = 2.6, D = 1.7;
  // way: the paved way to it, from one that is there already; round: the small round place before the counter; from: where one is put who comes from anywhere, for the last steps.
  const place = (kind, x, z, turn, name, way, round, from) => { const q = spot(x, z, turn); return Object.freeze({ kind, ...q, w: W, d: D, stand: Object.freeze({ ...q.at(0, D / 2 + 0.55), yaw: turn }), name: Object.freeze(name), way: Object.freeze(way), round: Object.freeze(round), from: Object.freeze(from) }); };
  const SHOP = [['소품 상점', 'Little Things'], ['가구 상점', 'Furniture']];
  const PLACES = Object.freeze([
    place('goods', -8, -14.1, 0.32, SHOP[0], [[0, -12], [-3.6, -12.72], [-7.5, -12.72]], { x: -7.5, z: -12.72, r: 1.12 }, { x: -4.56, z: -12.77 }),
    place('furniture', 8, -14.1, -0.32, SHOP[1], [[0, -12], [3.6, -12.72], [7.5, -12.72]], { x: 7.5, z: -12.72, r: 1.12 }, { x: 4.56, z: -12.77 }),
  ]);
  // (Measured: 0.6 m and more between it and the nearest street, lot, thing on the common ground, and way of the blot. The ground is V.site's; whatever is moved there is to be measured again.)
  const TOWN = Object.freeze([place('furniture', 3.25, -8.65, 0, SHOP[1], [[3.25, -6.1], [3.25, -6.65], [3.25, -7.19]], { x: 3.25, z: -7.19, r: 1.12 }, { x: 1.5, z: -4.9 })]);
  const at = (zone, town) => (zone > 100 ? (town ? TOWN : []) : zone === 1 ? (town ? PLACES.filter(p => p.kind !== 'furniture') : PLACES) : []);
  const on = s => !!s && s.shopsEnabled === true && s.gardenEnabled === true && s.gardenFruitEnabled === true && s.hallEnabled !== false;
  const today = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);          // the day in Korea, as a number
  // Six things of the shop's own for the display, by the day. Only what stands well on a counter: E says what that is (small).
  function display(kind, day, from) { const r = H.util.rng(H.util.hash(`shop|${kind}|${day}`)), left = from.slice(), out = []; while (left.length && out.length < 6) out.push(left.splice(Math.floor(r() * left.length), 1)[0]); return out; }
  H.shopsPlan = Object.freeze({
    PLACES, TOWN, at, TALL: 2.15, BASKET: 30, DISPLAY: 6, KINDS: Object.freeze(['goods', 'furniture']),
    place: kind => PLACES.find(p => p.kind === kind) || null, on, only: s => on(s) && s.shopsOnly === true, today, display,
    say: pair => (pair ? pair[window.CURRENT_LANG === 'ko' ? 0 : 1] : ''),
  });
})(window.Hall = window.Hall || {});
