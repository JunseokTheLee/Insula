// Hall.shopFurniture — the furniture shop by the sea: buying, selling, the basket (2026-12-31); and Hall.tryOuts, what trying
// things out while one decorates has in common for the atelier, the yard and the village. The agreement: js/hall-shops-plan.js
// ("D" and 5). Needs i18n, common.js, auth.js, hall-core.js, hall-viewer.js (Hall.ui), hall-atelier-catalog.js, -plan.js,
// -place.js, -data.js, -shop.js, hall-village-plan.js, hall-yard-plan.js, -place.js, -data.js, hall-commons-plan.js and -data.js,
// hall-shops-plan.js, hall-shops-data.js (Hall.basket). Styles: css/hall-shops-furniture.css on top of css/hall-atelier-shop.css.
//
// Hall.shopFurniture.create(h) -> { open(tab) -> Promise<bool>, close(), isOpen }       tab: 'buy' (default) | 'sell' | 'basket'
//     h: js/hall-cat-plan.js, THE SCREENS
// The screen is the sheet of the atelier's shop (Hall.atelierShop.store): its grid and its cards, and what it says of its market:
//     market: { first, bar, page(id), basket(body), none(), may(), gates(), places(key), where(item) }
//     places(key) -> [{ chip, name, note, clear, take() -> Promise<undo | null> }]     where a thing of mine stands. take: it is taken away
//                    there, and saved; undo() -> Promise<bool> puts it back where it was
//
// NOTHING IS EVER LOST. "Take away and sell" is two steps for the database: the place is saved without the thing, and only then the
// thing is sold. When the selling is refused the place is saved as it was; when even that does not work the thing lies in the box.
// "Buy all" pays for one after the other, each with a ticket of its own that is kept in this browser until the answer is known: a page
// that goes in the middle of it leaves what has not been bought in the basket, and what nobody knows the end of is asked again with the same ticket.
//
// Hall.tryOuts   on(settings) -> bool · count(key) · add(key) -> bool · take(key) · MOST
//   keep(Map<key, n>, say)      decorating is over: so many of each were only tried out. The basket has at least so many of them now (a draft that
//                               comes back does not fill it twice), and it is said
//   mark(tile, n) -> tile       the little basket on a tile; n: with how many
//   show({ THREE, world }, [{ x, y, z }] | null, who)      little baskets hanging over what is tried out. One draw call for each who
//   ticket(key) -> id | null · ticket(key, id | null)      a purchase whose end is not known, by account, in this browser
//   go                          () => to the furniture shop, or null: nobody knows the way
"use strict";
(function (H) {
  const TICKETS = 'weavo.shop.tickets', SLOW = 400;
  const make = (...a) => H.ui.make(...a), named = key => window.atelierItemName(key), itemOf = key => window.atelierItem(key);
  const inBasket = key => { const e = H.basket ? H.basket.list().find(l => l.key === key) : null; return e ? e.n : 0; };

  // ==================== trying things out ====================
  const store = f => { try { return f(localStorage); } catch (e) { return null; } }, unsure = () => { const all = store(s => JSON.parse(s.getItem(TICKETS) || '{}')); return all && typeof all === 'object' ? all : {}; };
  const memory = new Map();         // where nothing can be kept, for as long as the page is there
  function ticket(key, id) {
    const by = me.id || '', all = unsure(), mine = all[by] || {}, at = `${by} ${key}`; if (id === undefined) return mine[key] || memory.get(at) || null;
    if (id) { mine[key] = id; memory.set(at, id); } else { delete mine[key]; memory.delete(at); }
    if (Object.keys(mine).length) all[by] = mine; else delete all[by]; store(s => (Object.keys(all).length ? s.setItem(TICKETS, JSON.stringify(all)) : s.removeItem(TICKETS))); return id;
  }
  function add(key, n = 1) { const was = inBasket(key); H.basket.add(key, n); return inBasket(key) - was; }
  function keep(had, say) {
    let all = 0, lost = 0; for (const [key, n] of had) { all += n; const more = n - inBasket(key); if (more > 0) lost += more - add(key, more); }
    if (all) say(lost ? tr('furnKeptSome', { n: all - lost, lost }) : tr(had.size === 1 ? 'furnKeptOne' : 'furnKept', { n: had.size }), 6);
  }
  function mark(b, n = 0) {
    const m = make('span', 'furn-mark'); m.setAttribute('aria-hidden', 'true'); m.append(H.ui.icon('basket')); if (n > 1) m.append(make('b', '', String(n))); b.append(m); b.classList.add('furn-has');
    b.setAttribute('aria-label', `${b.getAttribute('aria-label') || b.textContent}, ${n ? tr('furnInBasket', { n }) : tr('furnTried')}`); return b;
  }
  const flags = new Map(); let picture = null;
  function show(o, list, who = 'room') {
    let f = flags.get(who); if (!list || !list.length) { if (f) { flags.delete(who); f.removeFromParent(); f.geometry.dispose(); } return; }
    const { THREE, world } = o;
    if (!picture) {
      const N = 128, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#5a3f30';
      g.fillStyle = '#fffaf0'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.fill(); g.stroke();
      g.lineWidth = 8; g.beginPath(); g.arc(64, 60, 24, Math.PI, 0); g.stroke();
      g.fillStyle = '#ffd98a'; g.beginPath(); g.moveTo(31, 60); g.lineTo(97, 60); g.lineTo(88, 96); g.lineTo(40, 96); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 5; for (const x of [52, 64, 76]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(64 + (x - 64) * 0.8, 87); g.stroke(); }
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; picture = new THREE.PointsMaterial({ map, size: 0.58, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, alphaTest: 0.05 });
    }
    if (!f) { f = new THREE.Points(new THREE.BufferGeometry(), picture); f.frustumCulled = false; f.renderOrder = 9; f.userData.unseen = true; f.raycast = () => {}; flags.set(who, f); }
    if (f.parent !== world.scene) world.scene.add(f);
    f.geometry.dispose(); f.geometry = new THREE.BufferGeometry(); f.geometry.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(p => [p.x, p.y + 0.27, p.z]), 3));
  }
  H.tryOuts = {
    on: s => !!(H.shopsPlan && H.shopsPlan.only(s) && H.basket), get MOST() { return H.shopsPlan.BASKET; }, count: inBasket, add: key => add(key) > 0, take: key => H.basket.take(key), keep, mark, show, ticket,
    get go() { return H.shops && H.shops.go ? () => H.shops.go('furniture') : null; },
  };

  // ==================== the shop ====================
  H.shopFurniture = { create };
  const BUILT = ['fence', 'steps', 'gate'], PAGES = [['buy', 'home', 'furnBuy'], ['sell', 'fruit', 'furnSell'], ['basket', 'basket', 'furnBasket']];
  function create(h) {
    const { icon, button } = H.ui, { settings, say } = h, A = H.atelierPlan, P = H.atelierPlace, D = H.atelierData, play = (n, g) => h.sound.play(n, g);
    const yards = () => !!(H.yard && H.yardData && H.yardData.hasYards(settings)), commons = () => yards() && !!H.commonsData && H.commonsData.has(settings), gates = () => yards() && !!H.yardData.gates && H.yardData.gates();
    // What I have, as the database has it. guest: nobody, or somebody who has not finished signing up.
    let guest = true, owned = new Map(), room = null, first = false, yard = null, village = null, lot = false, fruits = null;
    let open1 = false, busy = false, asked = 0, page = 'buy', off = null, sure = false, body = null, came = null, buying = 0;       // came: what has just been bought; buying: so far with it

    // ---------- where my things stand ----------
    const inRoom = key => (room ? room.things.reduce((n, t) => n + (t.key === key), 0) + Number(room.wall === key || room.floor === key) : 0);
    const inYard = key => (yard ? yard.things.reduce((n, t) => n + (t.key === key), 0) + Number(BUILT.some(k => yard.house[k] === key)) : 0);
    const inVillage = key => (commons() && village ? H.commonsData.count(key) : 0), used = key => inRoom(key) + inYard(key) + inVillage(key);
    async function read(anew = false) {
      const by = me.id, [a, y] = await Promise.all([D.mine(), yards() ? H.yardData.mine(true) : null]); if (by !== me.id) return false; if (!a || !a.ok) return false;
      owned = new Map(a.owned || []); first = !!a.first && !anew; fruits = a.fruits; room = P.tidy(A.clean(a.state || {})); if (h.fruits && fruits != null) h.fruits(fruits);
      yard = y && y.ok ? H.yard.clean(y.yard) : null; village = y && y.ok ? y.village : null; lot = y ? (y.ok ? true : y.reason === 'none' ? false : null) : false;
      return !y || y.ok || y.reason === 'none';                    // (not knowing what stands in the yard, nothing could be said of what may be sold)
    }
    // The room without one of them: what stands on it comes down beside it, or goes into the box.
    function without(list, i, spot, riders) {
      const kids = riders(list, i).map(n => list[n]); let rest = list.filter((_, n) => n !== i);
      for (const k of kids) { const n = rest.indexOf(k), to = spot(rest, n, k); rest = to ? rest.map((t, m) => (m === n ? to : t)) : rest.filter(t => t !== k); }
      return rest;
    }
    const last = (list, key, riders) => { let best = -1; list.forEach((t, i) => { if (t.key === key && (best < 0 || !riders(list, i).length || riders(list, best).length)) best = i; }); return best; };      // one with nothing on it, if there is one
    async function saveRoom(next) { const r = await D.save({ things: next.things, wall: next.wall, floor: next.floor }).catch(() => null); if (!r || !r.ok) return false; room = P.tidy(A.clean(r.state || next)); return true; }
    async function saveYard(next) { const r = await H.yardData.save(next).catch(() => null); if (!r || !r.ok) return false; yard = H.yard.clean(r.yard || next); if (h.village && h.village() && h.village().mineYard) h.village().mineYard(yard); return true; }
    // Saved without it; no answer, or a no: what is really there is asked, for the next press.
    async function apart(save, was, next) { if (await save(next)) return async () => { const ok = await save(was); if (!ok) await read(true).catch(() => false); return ok; }; await read(true).catch(() => false); return null; }
    const roomRiders = (list, i) => P.riders(list, i), yardRiders = (list, i) => (H.yardPlace && H.yardPlace.riders ? H.yardPlace.riders({ things: list, house: yard.house, size: yard.size }, i) : []);
    function places(key) {
      const out = [], i = itemOf(key), note = is => (is ? tr('furnRiders') : '');
      if (inRoom(key)) {
        const at = last(room.things, key, roomRiders);
        out.push({ chip: tr('furnChipRoom'), name: tr('furnInRoom'), clear: tr('furnClearRoom'), note: i.kind === 'paper' || i.kind === 'boards' ? tr('furnPlainAgain') : note(at >= 0 && roomRiders(room.things, at).length), take() {
          const was = room, n = last(was.things, key, roomRiders); if (!inRoom(key)) return null;
          if (n < 0) return apart(saveRoom, was, { ...was, [i.kind === 'paper' ? 'wall' : 'floor']: i.kind === 'paper' ? 'paper_cream' : 'boards_oak' });
          return apart(saveRoom, was, { ...was, things: without(was.things, n, (rest, m, t) => P.spot({ ...was, things: rest }, m, t), roomRiders) });
        } });
      }
      if (inYard(key)) {
        const at = last(yard.things, key, yardRiders), built = BUILT.find(k => yard.house[k] === key);
        out.push({ chip: tr('furnChipYard'), name: tr('furnInYard'), clear: tr('furnClearYard'), note: built ? tr('furnYardPlain') : note(at >= 0 && yardRiders(yard.things, at).length), take() {
          const was = yard; if (!inYard(key)) return null; const k = BUILT.find(b => was.house[b] === key), n = last(was.things, key, yardRiders);
          if (k) return apart(saveYard, was, { ...was, house: { ...was.house, [k]: k === 'gate' ? 'arch' : null } });
          // (which places are planted is not known here: nothing is put down on any of them)
          return apart(saveYard, was, { ...was, things: without(was.things, n, (rest, m, t) => H.yardPlace.spot({ things: rest, house: was.house, size: was.size }, m, t, [...Array(H.village.EACH).keys()]), yardRiders) });
        } });
      }
      if (inVillage(key)) out.push({ chip: tr('furnChipVillage'), name: tr('furnInVillage'), clear: tr('furnClearVillage'), note: '', async take() {
        const v = village, z = await H.gardenData.zone(H.village.zone(v), true).catch(() => null), g = z && z.ok && (z.gifts || []).find(t => t.mine && t.key === key); if (!g) return null;
        const r = await H.commonsData.back(v, g.spot).catch(() => null); if (!r || !r.ok) return null;
        return async () => { const b = await H.commonsData.give(v, g.spot, key).catch(() => null); return !!b && b.ok; };
      } });
      return out;
    }
    // Where it is put up, for those who have no such place yet.
    function where(i) {
      if (i.kind === 'yard' || BUILT.includes(i.kind)) return tr(lot === true ? 'furnForYard' : lot === false ? 'furnForYardNoLot' : 'atelierForYard');
      return guest || first ? tr('furnForRoom') : '';
    }

    // ---------- the three pages ----------
    const bar = make('div', 'furn-bar'), tabs = PAGES.map(([id, pic, key]) => { const b = button({ cls: 'h-tab', icon: pic, text: tr(key) }, () => { if (page === id && !came) return; if (buying) return; play('pop', 0.6); came = null; H.atelierShop.turn(id); }); b.dataset.page = id; bar.append(b); return b; }), many = make('b', 'h-badge furn-many');
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', tr('furnPages')); tabs[2].append(many);
    function count() { const n = H.basket.count(); many.textContent = String(n); many.hidden = !n; tabs[2].setAttribute('aria-label', n ? `${tr('furnBasket')}, ${tr('furnInBasket', { n })}` : tr('furnBasket')); }
    function turnTo(id) { page = id; sure = false; if (id !== 'basket') { came = null; body = null; } for (const b of tabs) b.setAttribute('aria-pressed', String(b.dataset.page === id)); count(); }
    const may = () => { if (!guest) return true; h.ask('shop'); return false; };
    function none() {
      if (!guest) return null; const box = make('div', 'furn-empty'); box.append(make('p', 'play-none', tr('furnGuestSell')), button({ cls: 'h-btn main', icon: 'heart', text: tr('furnSignIn') }, () => h.ask('shop'))); return box;
    }

    // ---------- the basket ----------
    const kindMost = i => (i.kind === 'paper' || i.kind === 'boards' || BUILT.includes(i.kind) ? 1 : A.SAME), forYard = key => { const i = itemOf(key); return i.kind === 'yard' || BUILT.includes(i.kind); };
    const sold = i => !!i && i.price > 0 && !i.made && (!forYard(i.key) || (yards() && (i.kind !== 'gate' || gates())));
    // What there is to pay for. over: more of it than one can have; it stays out of the sum. unsure: perhaps paid for already.
    function bill() {
      const rows = H.basket.list().map(({ key, n }) => { const i = itemOf(key), room1 = sold(i) ? Math.max(0, kindMost(i) - (guest ? 0 : owned.get(key) || 0)) : 0; return { key, i, n, can: Math.min(n, room1), over: Math.max(0, n - room1), unsure: H.tryOuts.ticket(key) ? 1 : 0 }; }).filter(r => r.i);
      const sum = rows.reduce((s, r) => s + r.i.price * r.can, 0), must = rows.reduce((s, r) => s + r.i.price * Math.max(0, r.can - r.unsure), 0); return { rows, sum, lack: fruits == null || guest ? 0 : Math.max(0, must - fruits), things: rows.reduce((s, r) => s + r.can, 0) };
    }
    // The least one could leave out: of one kind, the cheapest that is enough; otherwise the dearest first, until it is enough.
    function leaveOut(b) {
      const one = b.rows.map(r => ({ key: r.key, n: Math.ceil(b.lack / r.i.price), r })).filter(o => o.n <= o.r.can - o.r.unsure).sort((x, y) => x.n * x.r.i.price - y.n * y.r.i.price)[0]; if (one) return [one];
      const out = []; let left = b.lack; for (const r of [...b.rows].sort((x, y) => y.i.price - x.i.price)) { const n = Math.min(r.can - r.unsure, Math.ceil(left / r.i.price)); if (n > 0 && left > 0) { out.push({ key: r.key, n }); left -= n * r.i.price; } } return out;
    }
    function draw(focus = null) {
      const into = body; if (!into || !open1 || page !== 'basket') return; const top = into.scrollTop, had = into.contains(document.activeElement) ? document.activeElement.dataset.at : null; count();
      if (came) { arrived(into); return; }
      const b = bill(); if (!b.rows.length) { const box = make('div', 'furn-empty'); box.append(make('p', 'play-none', tr('furnNone')), button({ cls: 'h-btn main', icon: 'home', text: tr('furnLook') }, () => H.atelierShop.turn('buy'))); into.replaceChildren(box); if (had || focus) box.lastElementChild.focus({ preventScroll: true }); return; }
      const out = b.lack ? leaveOut(b) : [], list = make('ul', 'furn-list');
      for (const r of b.rows) {
        const li = make('li', 'furn-row'), pic = make('span', 'furn-pic'), words = make('span', 'furn-words'), note = r.over ? (sold(r.i) ? tr((owned.get(r.key) || 0) >= kindMost(r.i) && kindMost(r.i) === 1 ? 'furnHave' : 'furnOver', { n: r.over, most: kindMost(r.i) }) : tr('atelierShopSoon')) : forYard(r.key) && lot === false && !guest ? tr('furnNeedLot') : '', cost = make('span', 'hallas-cost');
        const less = button({ cls: 'h-btn small', text: tr('furnLess'), label: `${named(r.key)}, ${tr('furnLess')}` }, () => { if (buying) return; play('pop', 0.6); H.basket.take(r.key); }); less.dataset.at = r.key; if (buying) less.setAttribute('aria-disabled', 'true');
        cost.append(icon('fruit'), make('b', '', String(r.i.price))); pic.append(window.atelierItemPic(r.key, 54)); const name = make('strong', '', named(r.key)); words.append(name, cost); if (r.n > 1) cost.after(make('span', 'furn-n', `×${r.n}`)); if (note) words.append(make('span', 'furn-note', note)); li.append(pic, words, less);
        if (r.over || out.some(o => o.key === r.key)) li.classList.add('out'); list.append(li);
      }
      const foot = make('div', 'furn-foot'), total = make('p', 'furn-sum'), word = make('p', 'h-text furn-word'), row = make('div', 'hallc-row furn-acts'), cost = make('span', 'hallas-cost large'); word.setAttribute('role', 'status');
      cost.append(icon('fruit'), make('b', '', tr('atelierShopFruits', { n: b.sum }))); total.append(make('span', '', tr('furnSum', { n: b.things })), cost); foot.append(total, word, row);
      const btn = (text, cls, pic, go, at) => { const k = button({ cls, icon: pic, text }, go); k.dataset.at = at; return k; };
      if (buying) word.textContent = tr('furnBuying', { n: buying, all: buying + b.things - 1 });
      else if (guest) { word.textContent = tr('furnGuestBuy'); row.append(btn(tr('furnAll'), 'h-btn main', 'fruit', () => h.ask('shop'), 'all')); }
      else if (!b.things) word.textContent = tr('furnAllOver');
      else if (b.lack) { const n1 = out.reduce((s, o) => s + o.n, 0) >= b.things; word.textContent = `${tr('furnLack', { n: b.lack })} ${n1 ? tr('furnLackMore') : tr('furnLackOut', { what: out.map(o => (o.n > 1 ? `${named(o.key)} ×${o.n}` : named(o.key))).join(', ') })}`; foot.classList.add('few'); const k = btn(tr('furnAll'), 'h-btn main', 'fruit', () => {}, 'all'); k.setAttribute('aria-disabled', 'true'); row.append(k); }
      else if (sure) { word.textContent = tr('furnSure', { n: b.sum, left: fruits == null ? '' : Math.max(0, fruits - b.sum) }); row.append(btn(tr('furnYes'), 'h-btn main', 'heart', () => all(), 'yes'), btn(tr('atelierShopNotNow'), 'h-btn', null, () => { sure = false; draw('all'); }, 'no')); }
      else { if (b.rows.some(r => r.over)) word.textContent = tr('furnSomeOver'); row.append(btn(tr('furnAll'), 'h-btn main', 'fruit', () => { sure = true; calm = performance.now() + 450; draw('yes'); }, 'all')); }
      into.replaceChildren(list, foot); into.scrollTop = top; const f = focus || had, el = f && (into.querySelector(`[data-at="${f}"]`) || into.querySelector('.furn-acts .h-btn') || into.querySelector('.h-btn')); if (el) el.focus({ preventScroll: true });
      foot.classList.toggle('asks', sure && !buying);
    }
    let calm = 0;                   // (the second tap of a double one is no yes)
    async function all() {
      if (buying || performance.now() < calm) return; const it = asked, got = new Map(), not = new Set(); let why = null; sure = false; buying = 1; draw();            // not: refused for good; the others can still come
      for (;;) {
        const r = bill().rows.find(k => k.can > 0 && !not.has(k.key)); if (!r || it !== asked || !open1) break;
        let a = null; try { a = await H.atelierShop.pay(r.key); } catch (e) { console.error('furniture shop error:', e); a = { ok: false, lost: true }; }
        if (a.fruits != null) fruits = a.fruits; if (a.owned) owned = new Map(a.owned);
        if (!a.ok && ['full', 'none'].includes(a.reason)) { why = 'failed'; not.add(r.key); continue; }
        if (!a.ok) { why = a.reason === 'fruits' ? 'fruits' : a.lost ? 'lost' : 'failed'; break; }
        got.set(r.key, (got.get(r.key) || 0) + 1); buying++; H.basket.take(r.key);
      }
      buying = 0; const n = [...got.values()].reduce((s, k) => s + k, 0); if (n) play('gift', 0.8);
      if (it !== asked || !open1) { if (n) toast(tr('furnCameSome', { n })); return; }
      if (why || !n) { draw('all'); const w = body && body.querySelector('.furn-word'); if (w && why !== 'fruits') w.textContent = `${n ? `${tr('furnCameSome', { n })} ` : ''}${tr(why === 'lost' ? 'furnLost' : 'furnFailed')}`; if (n) toast(tr('furnCameSome', { n })); return; }
      came = got; if (page === 'basket') draw('home'); else toast(tr('furnCameSome', { n }));
    }
    // All of it has come: and now home with it.
    function arrived(into) {
      const box = make('div', 'furn-came'), pics = make('div', 'furn-pics'), n = [...came.values()].reduce((s, k) => s + k, 0), to = [...came.keys()].every(forYard) && lot === true ? 'yard' : 'atelier', row = make('div', 'hallc-row furn-acts'), can = H.shops && H.shops.home && !([...came.keys()].every(forYard) && lot !== true);
      [...came].slice(0, 8).forEach(([key, k]) => { const p = make('span', 'furn-pic'); p.append(window.atelierItemPic(key, 54)); if (k > 1) p.append(make('b', 'h-badge', `×${k}`)); p.title = named(key); pics.append(p); });
      const more = button({ cls: can ? 'h-btn' : 'h-btn main', text: tr('furnLookMore') }, () => { came = null; H.atelierShop.turn('buy'); }), go = can && button({ cls: 'h-btn main', icon: to === 'yard' ? 'yard' : 'home', text: tr(to === 'yard' ? 'furnGoYard' : 'furnGoRoom') }, () => { close(); setTimeout(() => H.shops.home(to), 80); });
      row.append(...[go, more].filter(Boolean)); box.append(pics, make('strong', 'hallas-called', tr('furnCame', { n })), make('p', 'h-text', tr('furnCameText')), row); into.replaceChildren(box); into.scrollTop = 0; row.firstElementChild.focus({ preventScroll: true });
    }

    // ---------- in and out ----------
    async function open(tab = 'buy') {
      if (open1 || busy || buying || !H.atelierShop || !H.basket) { if (buying) say(tr('furnWait'), 4); return false; } if (h.anyOpen()) return false;
      const here = h.room ? h.room() : null; busy = true; const it = ++asked, slow = setTimeout(() => say(tr('furnWait'), 5), SLOW); guest = !(me.id && h.member()); let ok = true;
      try { if (guest) { owned = new Map(); room = yard = village = fruits = null; lot = first = false; } else ok = await read(); } catch (e) { console.error('furniture shop error:', e); ok = false; } finally { clearTimeout(slow); if (it === asked) busy = false; }
      if (it !== asked || h.anyOpen() || (h.moving && h.moving()) || (h.room && h.room() !== here)) return false;           // (gone somewhere else meanwhile)
      if (!ok) { say(tr('furnClosed'), 5); return false; }
      came = null; const is = H.atelierShop.store({
        owned: new Map(owned), used, saved: used, fruits, title: tr('furnTitle'), placed: used, take: () => null,
        onOwned: (next, n) => { owned = new Map(next); if (n != null) { fruits = n; if (h.fruits) h.fruits(n); } }, onPick: () => {},
        onClose: () => { open1 = false; asked++; body = null; if (off) off(); off = null; },
        market: { first: PAGES.some(p => p[0] === tab) ? tab : 'buy', bar, page: turnTo, basket: into => { body = into; draw(); }, none, may, gates, places, where },
      });
      if (!is) { say(tr('furnClosed'), 5); return false; }
      open1 = true; off = H.basket.on(() => { if (!open1) return; count(); sure = false; if (page === 'basket') draw(); }); if (page === 'basket') draw(); return true;
    }
    function close() { asked++; busy = false; if (!open1) return; const s = H.atelierShop.from && H.atelierShop.from(); if (s) s.close(); }
    return { open, close, get isOpen() { return open1; }, get debug() { return { owned, room, yard, village, used, places, bill }; } };
  }
})(window.Hall);
