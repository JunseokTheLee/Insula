// Hall.shopGoods — the shop of small things by the sea (2026-12-31): its screen, "buy" and "sell". The agreement: js/hall-shops-plan.js (3 and "C").
// Needs i18n, common.js, auth.js (me), hall-catalog.js, hall-viewer.js (Hall.ui), hall-shops-plan.js; Hall.shopData for whatever is traded, Hall.catData, Hall.catPlan
// and Hall.catBody for what my cat wears, Hall.doll for me wearing something. Styles: css/hall-shops-goods.css (.hallgd), on top of .hallp (css/hall-panels.css),
// the wardrobe's headings (.hallc-part) and the price tags of css/hall-atelier-shop.css.
//
// Hall.shopGoods.create(h) -> goods       h: what js/hall.js lends to every screen (js/hall-cat-plan.js, THE SCREENS)
//   goods.open(tab) -> bool     tab: 'buy' | 'sell' | 'snack' | 'cat' | 'wear' | 'catwear', or none: buying, where I was last. false: not now
//   goods.close()               Back, the button in the corner, a press beside the sheet. One step of Back, as h.cover() makes it
//   goods.isOpen
// Hall.shopGoods.want = 'catwear'      the tab for the next open() that names none: for whoever only sends me here (js/hall-cat-life.js)
//
// Two panes lie in the sheet: the shelf, and the card of one thing. Both are there from the start on layers of their own and take turns (as in js/hall-workshop-table.js).
// SNACKS AND TREATS go over the counter with one press, and the same button is there for the next one. WHAT IS WORN is there once, so it is asked about before it comes or goes;
// first of all its card shows my own doll wearing it, from behind for what hangs on the back.
// THE DATABASE decides (Hall.shopData, Hall.catData): nothing here changes before its answer. When that is lost the same button asks once more, which can never take or give twice,
// even if by now there seem to be too few fruits. I may close the sheet meanwhile: what came of it is told in a line then.
// A guest may look at everything and try it on. The first press on "buy", and the tab "sell", ask them to sign in.
"use strict";
(function (H) {
  H.shopGoods = { create, want: null };
  const FADE = 220, CALM = 420;             // ms: as in css/hall-panels.css; the second tap of a double tap is no answer to what the first one brought
  const KINDS = [['snack', 'cookie', 'goodsSnack'], ['cat', 'cat', 'goodsCat'], ['wear', 'hanger', 'goodsWear'], ['catwear', 'bow', 'goodsCatWear']];
  // As in the wardrobe (js/hall-closet.js): a tab, its icon, its name, the slots under it with theirs.
  const PLACES = [
    ['head', 'hat', 'hallClosetHead', [['head']]], ['face', 'glasses', 'hallClosetFace', [['face']]], ['neck', 'bow', 'hallClosetNeck', [['neck']]],
    ['arm', 'glove', 'hallClosetHands', [['bracelet', 'bracelet', 'hallClosetBracelet'], ['watch', 'watch', 'hallClosetWatch'], ['hands', 'glove', 'hallClosetGloves']]],
    ['waist', 'belt', 'hallClosetWaist', [['waist']]], ['back', 'cape', 'hallClosetBack', [['back']]],
  ];
  const CAT_PLACES = [['neck', 'bow'], ['head', 'hat'], ['back', 'cape']];
  const FEW = 24;                           // up to so many things to wear for sale are one list, without the places
  const eaten = i => i.slot === 'snack' || i.slot === 'cat', kindOf = i => (eaten(i) ? i.slot : 'wear'), of = f => (typeof f === 'function' ? f() : f) || null;

  function create(h) {
    const P = H.shopsPlan, { make, icon, button, item } = H.ui, data = () => H.shopData || null, pop = () => h.sound.play('pop', 0.7);
    const el = make('section', 'hallp hallgd'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2', '', P.say(P.place('goods').name)), purse = make('span', 'hallas-purse'), many = make('b');
    const panes = make('div', 'hallgd-panes'), shelf = make('div', 'hallgd-shelf'), ways = make('div', 'hallgd-ways'), body = make('div', 'hallp-body hallgd-body'), card = make('div', 'hallgd-card');
    const group = (cls, label) => { const g = make('div', `hallgd-tabs ${cls}`); g.setAttribute('role', 'group'); g.setAttribute('aria-label', tr(label)); return g; };
    const modes = group('modes', 'goodsModes'), kinds = group('kinds', 'goodsKinds'), places = group('places', 'goodsPlaces');
    const back = button({ cls: 'h-round hallgd-back', icon: 'back', label: tr('goodsBack') }, () => { if (!busy) { pop(); showShelf(); } });
    el.hidden = true; el.tabIndex = -1; title.id = 'hallgdTitle'; back.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id); purse.setAttribute('role', 'img');
    purse.append(icon('fruit'), many); head.append(back, title, purse, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close()));
    ways.append(modes, kinds, places); shelf.append(ways, body); panes.append(shelf, card); sheet.append(head, panes); el.append(sheet); h.mount.append(el);

    let shown = false, visit = 0, timer = 0, mode = 'buy', kind = 'snack', place = 'head', catPlace = 'neck', tried = false;        // tried: Hall.shopData has been asked in this visit
    let one = null, busy = null, drawn = null, calm = 0;               // one: the card that is up, { key, cat: of my cat's clothes, sell, step: '' | 'sure' | 'done', note }; busy: the one an answer is awaited for
    const unsure = new Set(), photos = new Map();        // what nobody knows the end of; pictures of me trying something on, for this visit
    const goods = { open, close, get isOpen() { return shown; } };

    // ---------- what there is, and what is mine ----------
    let snap = null;                                     // (Hall.shopData makes its state anew whenever it is asked: once is enough until something has changed)
    const guest = () => !of(h.member), state = () => snap || (snap = data() ? data().state : null), offerOf = key => { const s = state(); return (s && s.goods.get(key)) || null; };
    const own = key => (h.items() && h.items().get(key)) || 0, given = key => { const D = data(), s = state(); return Math.min(own(key), D && D.giftedOf ? D.giftedOf(key, h.items()) : (s && s.gifted && s.gifted.get(key)) || 0); }, fruits = () => (H.fruits && H.fruits.have != null ? H.fruits.have : null);
    const life = () => of(h.life), pet = () => { const l = life(), c = l && l.cat; return c && c.mine && H.catData && H.catData.dresses(h.settings) ? c : null; }, clothes = key => H.catPlan.wear(key);
    const pays = key => { const D = data(), o = offerOf(key); return D && D.pays ? D.pays(key) : o ? o.sell : null; }, may = (what, key) => { const D = data(); return D && D[what] ? D[what](key, h.items()) : null; };
    const idOf = c => `${c.sell ? 'sell' : 'buy'} ${c.key}`, nameOf = c => (c.cat ? H.catPlan.say(clothes(c.key)) : window.hallItemName(c.key));
    const listOf = k => window.HALL_ITEMS.filter(i => { const o = kindOf(i) === k && offerOf(i.key); return !!o && (mode === 'sell' ? o.sell != null && own(i.key) > given(i.key) : o.buy != null && o.tier !== 3); });

    // ---------- opening and closing ----------
    function aim(tab) { if (tab === 'buy' || tab === 'sell') mode = tab; else if (KINDS.some(k => k[0] === tab)) { mode = 'buy'; kind = tab; } }
    function open(tab) {
      if (shown || h.anyOpen() || h.moving()) return false;
      mode = 'buy'; aim(tab || H.shopGoods.want); H.shopGoods.want = null;
      h.cover(); shown = true; visit++; clearTimeout(timer); one = snap = null; tried = !!state(); money(); paint(); showShelf(true); el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); H.ui.sheet(el); h.sound.play('pop');
      H.ui.dialog(el, { onEscape: () => { if (!one) close(); else if (!busy) { if (one.step === 'sure') { one.step = ''; draw(); } else showShelf(); } } }); ask(); return true;
    }
    function ask() {
      const v = visit, D = data(); if (H.fruits && H.fruits.have == null && H.fruits.load && !guest()) Promise.resolve(H.fruits.load()).catch(() => {});
      Promise.resolve(D && D.load ? D.load() : null).catch(e => console.error('hall shop error:', e)).then(() => { if (shown && v === visit) { tried = true; refresh(); } });
    }
    function close() {
      if (!shown) return; shown = false; visit++; el.classList.remove('on'); H.ui.endDialog(el); one = null; h.uncover();
      timer = setTimeout(() => { el.hidden = true; card.textContent = body.textContent = ''; for (const url of photos.values()) URL.revokeObjectURL(url); photos.clear(); }, H.ui.still() ? 0 : FADE);
    }
    let pressed = false;                                 // a press beside the sheet closes it: begun and ended there
    el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    el.addEventListener('click', e => { if (performance.now() < calm && e.detail) { e.preventDefault(); e.stopPropagation(); } }, true);
    function refresh() { snap = null; if (!shown) return; money(); if (!one) paint(); else if (!busy) draw(); }
    if (data() && data().on) data().on(refresh);
    if (H.fruits && H.fruits.onChange) H.fruits.onChange(refresh);
    document.addEventListener('weavo:authchange', () => { if (shown) { refresh(); ask(); } });
    function money() { const n = fruits(); many.textContent = n == null ? '–' : String(n); purse.setAttribute('aria-label', n == null ? tr('atelierShopFruitsNone') : tr('atelierShopFruits', { n })); }

    // ---------- the shelf ----------
    function tabsOf(box, list, now, choose) {
      const held = box.contains(document.activeElement) ? document.activeElement.dataset.key : null; box.hidden = !list.length;
      box.replaceChildren(...list.map(([key, sign, name, slot]) => { const b = button({ cls: 'h-tab', icon: sign, text: tr(name) }, () => { if (now === key) return; pop(); choose(key); body.scrollTop = 0; paint(); }); b.dataset.key = key; if (slot) b.dataset.slot = slot; b.setAttribute('aria-pressed', String(key === now)); return b; }));
      const b = held && box.querySelector(`[data-key="${held}"]`); if (b) b.focus({ preventScroll: true });
    }
    function paint() {
      const a = document.activeElement, inside = el.contains(a), held = body.contains(a) && a.dataset.key, top = body.scrollTop, sell = mode === 'sell', cat = pet(); if (kind === 'catwear' && (sell || !cat)) kind = 'snack';
      el.dataset.mode = mode;
      tabsOf(modes, [['buy', 'gift', 'goodsBuyTab'], ['sell', 'fruit', 'goodsSellTab']], mode, k => { mode = k; });
      tabsOf(kinds, guest() && sell ? [] : KINDS.filter(k => k[0] !== 'catwear' || (cat && !sell)), kind, k => { kind = k; });
      const list = kind === 'catwear' ? [] : listOf(kind), rows = PLACES.filter(p => list.some(i => p[3].some(s => s[0] === i.slot))), split = kind === 'wear' && rows.length > 1 && (!sell || list.length > FEW);
      if (split && !rows.some(p => p[0] === place)) place = rows[0][0];
      tabsOf(places, kind === 'catwear' ? CAT_PLACES.map(([k, sign]) => [k, sign, `catLifePlace_${k}`, k]) : split ? rows.map(([k, sign, name]) => [k, sign, name, k]) : [], kind === 'catwear' ? catPlace : place, k => { if (kind === 'catwear') catPlace = k; else place = k; });
      body.replaceChildren(...(sell && guest() ? [signIn()] : kind === 'catwear' ? wardrobe(cat) : !state() ? [line(tried ? 'goodsShut' : 'goodsOpening')] : sell ? forSale(list, split) : onOffer(list, split)), ...elsewhere());
      body.scrollTop = top; const b = held && body.querySelector(`[data-key="${held}"]`); if (b) b.focus({ preventScroll: true }); else if (inside && !el.contains(document.activeElement)) el.focus({ preventScroll: true });        // (what I was on has gone: the keys stay in here)
    }
    const line = (key, cls = 'hallgd-none') => make('p', cls, tr(key)), hint = (key, sign) => { const p = make('p', 'hallgd-hint'); p.append(icon(sign), make('span', '', tr(key))); return p; };
    // Furniture is sold elsewhere, in the ateliers' village (js/hall-shops-plan.js, THE PLACE): whoever looks for it here is told where, and can go there.
    const elsewhere = () => { const G = H.gardenPlan; if (!G || !G.stalls || !G.stalls(101).length || !H.shops || !H.shops.go) return []; const box = make('div', 'hallgd-far'), go = button({ cls: 'h-btn mint', icon: 'shop-mint', text: tr('furnGuideGo') }, () => { pop(); close(); setTimeout(() => H.shops.go('furniture'), 60); }); go.dataset.key = 'far'; box.append(make('p', '', tr('goodsFar')), go); return [box]; };
    const grid = tiles => { const g = make('div', 'hallgd-grid'); g.append(...tiles); return g; };
    // Under one place there may be several kinds of things: bracelets, watches and gloves.
    function parts(list, split, tile) {
      if (!split) return [grid(list.map(tile))]; const slots = PLACES.find(p => p[0] === place)[3], out = [];
      for (const [slot, sign, name] of slots) { const l = list.filter(i => i.slot === slot); if (!l.length) continue; if (name) { const t = make('strong', 'hallc-part', tr(name)); t.prepend(icon(sign)); out.push(t); } out.push(grid(l.map(tile))); }
      return out;
    }
    function onOffer(list, split) {
      const special = window.HALL_ITEMS.some(i => { const o = kindOf(i) === kind && offerOf(i.key); return !!o && o.tier === 3; });
      return [...(kind === 'wear' ? [hint('goodsTry', 'hanger')] : []), ...parts(list, split, i => tileOf({ key: i.key }, i.slot, item(i.key, 68), offerOf(i.key).buy, own(i.key), !eaten(i))), ...(special ? [hint('goodsSpecial', 'puzzle')] : [])];
    }
    function forSale(list, split) {
      const s = state(), gifts = window.HALL_ITEMS.some(i => kindOf(i) === kind && offerOf(i.key) && given(i.key) > 0), full = s.left != null && s.left <= 0;
      return [...(full && list.length ? [hint(s.after != null ? 'goodsLaterAll' : 'goodsToday', 'heart')] : []), ...(list.length ? parts(list, split, i => tileOf({ key: i.key, sell: true }, i.slot, item(i.key, 68), pays(i.key), own(i.key) - given(i.key), false)) : [line('goodsSellNone')]), ...(gifts ? [hint('goodsGift', 'gift')] : [])];
    }
    function wardrobe(cat) {
      const wear = { patches: (of(h.look) || {}).patches };
      return [grid(H.catPlan.WEAR.filter(w => w.place === catPlace && (w.price || cat.own.includes(w.key))).map(w => tileOf({ key: w.key, cat: true }, w.place, petPhoto(cat.kind, 168, { ...wear, [w.place]: w.key }), w.price, cat.own.includes(w.key) ? 1 : 0, true))), ...(H.catData.walks && H.catData.walks(h.settings) ? [hint('goodsCatGift', 'walk')] : [])];
    }
    const petPhoto = (k, size, wear) => (H.catBody && H.catBody.picture ? H.catBody.picture(k, size, wear) : icon('cat'));
    // n: how many of it are mine; once: there is only ever one of it.
    function tileOf(c, slot, pic, price, n, once) {
      const left = state() ? state().left : null, dear = c.sell ? left != null && price > left : fruits() != null && price > fruits(), mine = once && n > 0, tag = make('span', `hallas-cost${mine ? ' own' : dear ? ' dear' : ''}`);
      if (mine) tag.append(icon('check'), make('b', '', tr('goodsMine'))); else tag.append(icon('fruit'), make('b', '', `${c.sell ? '+' : ''}${price}`));
      const says = [nameOf(c), mine ? tr('atelierShopMine') : tr(c.sell ? 'atelierSellGet' : 'atelierShopFruits', { n: price }), !once && n ? tr('atelierShopHave', { n }) : ''], t = button({ cls: 'h-tile', text: nameOf(c), label: says.filter(Boolean).join(', ') }, () => { pop(); show(c); });
      t.dataset.key = c.key; t.dataset.slot = slot; t.prepend(pic); t.append(tag); if (!once && n > (c.sell ? 1 : 0)) t.append(make('span', 'h-badge', `×${n}`)); return t;
    }
    function signIn() {
      const box = make('div', 'hallgd-guest'); box.append(icon('fruit'), make('p', '', tr('goodsSellGuest')), button({ cls: 'h-btn main', icon: 'login', text: tr('hallPanelSignIn') }, () => { pop(); h.ask('shop'); })); return box;
    }

    // ---------- the card of one thing ----------
    function show(c) {
      one = { step: '', note: '', ...c }; calm = performance.now() + CALM; back.hidden = false; shelf.inert = true; card.inert = false; card.replaceChildren(); draw(true); card.scrollTop = 0; el.classList.add('one');
    }
    function showShelf(first = false) {
      const key = !first && one ? one.key : null; one = null; if (!first) calm = performance.now() + CALM; el.classList.remove('one'); back.hidden = true; shelf.inert = false; card.inert = true; if (first) return;
      paint(); (body.querySelector(`[data-key="${key}"]`) || el).focus({ preventScroll: true });
    }
    // Everything on it but the picture, which stays as it is while one goes on.
    function draw(first = false) {
      const c = one, i = c.cat ? null : window.hallItem(c.key), was = first || card.contains(document.activeElement) || document.activeElement === document.body || document.activeElement === el;
      const at = [...card.querySelectorAll('.hallgd-row button')].indexOf(document.activeElement), same = !first && drawn === c.step && !busy; drawn = busy ? null : c.step;
      let pic = card.querySelector('.hallgd-pic'), words = make('div', 'hallgd-words'), row = make('div', 'hallgd-row'); if (!pic) pic = picture(c, i);
      const about = c.sell || !i ? [] : [window.hallItemNote(c.key), i.slot === 'snack' && h.settings.hallTreatSeconds > 0 && H.magic ? H.magic.line(c.key, h.settings.hallTreatSeconds) : ''].filter(Boolean), o = terms(c, i), said = make('p', 'hallgd-ask', o.ask || ''), note = make('p', 'hallgd-note', o.note || '');
      said.id = 'hallgdAsk'; note.id = 'hallgdNote'; if (o.price != null) { const t = make('span', 'hallas-cost large'); t.append(icon('fruit'), make('b', '', o.price)); said.append(t); }
      note.classList.toggle('told', !!o.told); note.setAttribute('role', 'status'); said.setAttribute('role', 'status');
      words.append(make('strong', 'hallgd-name', nameOf(c)), ...about.map(t => make('p', 'hallgd-about', t)), said, note);
      const buttons = o.buttons.filter(Boolean); for (const b of buttons) { b.setAttribute('aria-describedby', 'hallgdAsk hallgdNote'); if (busy === c) b.setAttribute('aria-disabled', 'true'); } row.append(...buttons);
      if (pic.isConnected) for (const n of [...card.children]) { if (n !== pic) n.remove(); } card.append(...(pic.isConnected ? [] : [pic]), words, row); card.classList.toggle('waiting', busy === c);
      const next = (same && buttons[at]) || buttons[0]; if (was && next) next.focus({ preventScroll: true });       // (drawn anew by the page itself: "no" must not turn into "yes" under a finger on Enter)
    }
    const btn = (text, sign, go, cls = 'h-btn main') => button({ cls, icon: sign, text }, () => { if (!busy) go(); });
    const more = () => btn(tr(one.sell ? 'goodsBack' : 'atelierShopNo'), null, () => { pop(); showShelf(); }, 'h-btn'), to = step => { one.step = step; one.note = ''; calm = performance.now() + CALM; pop(); draw(); };
    // What the card says now, and what can be done. price: the tag instead of words; told: something has just happened
    function terms(c, i) {
      const again = unsure.has(idOf(c)), told = c.note ? { note: c.note, told: true } : {}; if (busy === c) return { ask: tr(c.sell ? 'goodsSellWait' : 'goodsWait'), buttons: [btn(tr(c.sell ? 'goodsSell' : 'goodsBuying'), null, () => {})] };
      if (c.sell) return selling(c, i, again, told);
      const price = c.cat ? clothes(c.key).price : (offerOf(c.key) || {}).buy, n = c.cat ? (pet() && pet().own.includes(c.key) ? 1 : 0) : own(c.key), once = c.cat || !eaten(i);
      if (once && n > 0) {
        const on = c.cat ? pet().wear[clothes(c.key).place] === c.key : h.look()[i.slot] === c.key;
        return { ask: tr(on ? (c.cat ? 'goodsCatWorn' : 'goodsWorn') : c.step === 'done' ? 'goodsGot' : 'atelierShopMine'), ...told, buttons: [!on && btn(tr(c.cat ? 'goodsCatPutOn' : 'goodsPutOn'), c.cat ? 'cat' : 'hanger', c.cat ? () => dressCat(c) : () => { dress({ [i.slot]: c.key }); h.sound.play('glee', 0.7); draw(); }), more()] };
      }
      if (price == null) return { ask: tr('goodsShut'), buttons: [more()] };
      if (c.step === 'sure') return { ask: tr('atelierShopSure', { n: price }), note: fruits() == null || again ? '' : tr('goodsLeft', { n: Math.max(0, fruits() - price) }), buttons: [btn(tr('goodsYes'), 'heart', () => buy(c)), btn(tr('atelierShopNotNow'), null, () => to(''), 'h-btn')] };
      const why = guest() || again ? null : c.cat ? (fruits() != null && fruits() < price ? 'fruits' : null) : may('mayBuy', c.key), lack = why === 'fruits' && fruits() != null ? price - fruits() : 0;
      const few = why && why !== 'signin' ? why === 'fruits' ? tr('atelierShopFew', { n: Math.max(1, lack) }) : reason(why, c) : '', have = n ? tr('atelierShopHave', { n }) : '';
      return { price: tr('atelierShopFruits', { n: price }), note: few || have, ...(few && c.note ? { note: `${c.note} · ${few}`, told: true } : told), buttons: [!(few && why !== 'fruits') && btn(tr('goodsBuy', { n: price }), 'fruit', () => {
        if (guest()) { pop(); h.ask('shop'); return; } if (few) { h.sound.play('pop', 0.5); nudge(); return; } if (once) to('sure'); else buy(c);
      }, few ? 'h-btn soft pale' : 'h-btn main'), more()] };
    }
    function selling(c, i, again, told) {
      const full = (offerOf(c.key) || {}).sell, price = pays(c.key), n = own(c.key), gifts = given(c.key), worn = h.look()[i.slot] === c.key && n < 2;
      if (!again && (price == null || n <= gifts)) return { ask: told.note || tr(gifts ? 'goodsGift' : 'goodsSellGone'), buttons: [more()] };
      if (c.step === 'sure') return { ask: tr(worn ? 'goodsSellWorn' : 'goodsSellAsk', { n: price }), note: [worn ? tr('goodsPays', { n: price }) : tr('goodsSellNote'), price < full ? tr('goodsLater', { n: full }) : ''].filter(Boolean).join(' · '), buttons: [btn(tr('goodsSellYes'), 'fruit', () => sell(c)), btn(tr('goodsSellNo'), null, () => to(''), 'h-btn')] };
      const why = again ? null : may('maySell', c.key), no = why && why !== 'signin' ? reason(why, c) : '', have = [tr('atelierShopHave', { n }), gifts ? tr('goodsGiftSome', { n: gifts }) : '', price < full ? tr('goodsLater', { n: full }) : ''].filter(Boolean).join(' · ');
      return { price: tr('goodsPays', { n: price }), note: no || have, ...(no && c.note ? { note: `${c.note} · ${no}`, told: true } : told), buttons: [!no && btn(tr('goodsSell'), 'fruit', () => { if (guest()) { h.ask('shop'); return; } if (eaten(i)) sell(c); else to('sure'); }), more()] };
    }
    const reason = (why, c) => tr(why === 'lost' ? (c.sell ? 'atelierSellLost' : 'goodsLost') : { today: state() && state().after != null ? 'goodsLess' : 'goodsToday', gift: 'goodsGift', full: 'goodsFull', has: 'atelierShopMine', off: 'goodsShut', kind: 'goodsShut' }[why] || (c.sell ? 'goodsSellFailed' : 'goodsFailed'));
    function nudge() { const n = card.querySelector('.hallgd-note'); n.classList.remove('hop'); void n.offsetWidth; n.classList.add('hop'); }

    // ---------- over the counter ----------
    // Asks for it and says what came of it: on the card, or in a line when that has gone. done(r) puts right what the page knows, whether or not it is seen.
    async function trade(c, go, done) {
      if (busy) return; const by = me.id, id = idOf(c); busy = c; c.note = ''; c.step = c.step === 'sure' ? 'sure' : ''; draw(); let r = null;
      try { r = await go(); } catch (e) { console.error('hall shop error:', e); } if (!r) r = { ok: false, reason: 'lost' };
      snap = null; const here = shown && one === c; if (here) calm = performance.now() + CALM / 2; if (by !== me.id) { busy = null; unsure.clear(); if (here) showShelf(); return; }
      if (r.ok && H.tipsData) H.tipsData.did('goods'); if (r.ok || r.reason !== 'lost') unsure.delete(id); else unsure.add(id);
      if (r.fruits != null && H.fruits && H.fruits.set) H.fruits.set(r.fruits); const text = done(r); busy = null; c.step = r.ok ? 'done' : ''; c.note = r.ok ? text : ['fruits', 'signin', 'has'].includes(r.reason) ? '' : reason(r.reason, c);
      if (!here) { if (shown && !one) refresh(); toast(r.ok ? text : c.note || (r.reason === 'has' ? reason('has', c) : tr(c.sell ? 'goodsSellFailed' : 'goodsFailed'))); return; }
      money(); draw(); if (r.reason === 'signin') h.ask('shop'); else if (r.ok) h.sound.play('gift', 0.8); else nudge();
    }
    function buy(c) {
      if (c.cat) { trade(c, async () => { const r = await H.catData.buy(c.key); return r.ok || r.reason === 'has' ? { ...r, ok: true } : { ...r, reason: r.reason === 'error' ? 'lost' : r.reason }; }, r => { if (r.cat && life()) life().changed(r.cat); return one === c && shown ? '' : tr('goodsCame', { name: nameOf(c) }); }); return; }
      const i = window.hallItem(c.key);
      trade(c, () => data().buy(c.key), r => {
        // ('has': bought in another window, or by the press whose answer was lost)
        if (r.qty != null) h.took(c.key, r.qty); else if (r.ok) h.took(c.key, eaten(i) ? own(c.key) + 1 : 1); else if (r.reason === 'has') h.took(c.key, Math.max(1, own(c.key)));
        return eaten(i) && one === c && shown ? tr('goodsGotOne', { n: own(c.key) }) : one === c && shown ? '' : tr('goodsCame', { name: nameOf(c) });
      });
    }
    function sell(c) {
      const i = window.hallItem(c.key), price = pays(c.key);
      trade(c, () => data().sell(c.key), r => {
        if (r.qty != null) h.took(c.key, r.qty); else if (r.ok) h.took(c.key, own(c.key) - 1);
        if ((r.ok || r.qty != null) && own(c.key) < 1 && !eaten(i) && h.look()[i.slot] === c.key) dress({ [i.slot]: null });        // (the database has taken it off already)
        return tr('atelierSellDone', { n: r.got != null ? r.got : price });
      });
    }
    // On, or off: as the wardrobe does it (js/hall.js, keep): paint is never saved in the place of my colours.
    function dress(part) { const look = { ...h.look(), ...part }, g = of(h.garden); h.wear(look); H.data.saveLook(g && g.on ? { ...look, colors: g.quilt } : look); }
    async function dressCat(c) {
      const w = clothes(c.key), by = me.id; busy = c; for (const b of card.querySelectorAll('.hallgd-row button')) b.setAttribute('aria-disabled', 'true'); let r = null;
      try { r = await H.catData.wear(w.place, w.key); } catch (e) { console.error('hall shop error:', e); }
      busy = null; if (by !== me.id) return; if (r && r.ok && life()) life().changed(r.cat); const here = shown && one === c; if (!r || !r.ok) { if (here) { c.note = tr('catLifeFailed'); draw(); } else toast(tr('catLifeFailed')); return; } h.sound.play('glee', 0.7); if (here) { c.note = ''; draw(); }
    }

    // ---------- its picture ----------
    function picture(c, i) {
      const box = make('div', 'hallgd-pic'); box.setAttribute('aria-hidden', 'true');
      if (c.cat) { const k = pet(); box.append(k ? petPhoto(k.kind, 420, { ...k.wear, patches: (of(h.look) || {}).patches, [clothes(c.key).place]: c.key }) : icon('cat')); return box; }
      box.append(item(c.key, 150)); if (c.sell || eaten(i)) return box;
      tryOn(c, i, box); return box;
    }
    // Me wearing it, drawn by the hall's own renderer. Until it is there, and if it cannot be, the thing itself is seen.
    async function tryOn(c, i, box) {
      const look = { ...h.look(), [i.slot]: c.key }, id = JSON.stringify(look), g = of(h.garden), v = visit, gone = () => !shown || v !== visit || one !== c;
      try {
        let url = photos.get(id);
        if (!url) {
          await new Promise(r => setTimeout(r, H.ui.still() ? 0 : 60)); if (gone()) return;              // (the card is up first)
          const blob = await H.doll.portrait({ THREE: h.THREE, renderer: h.world.renderer, look, paint: g && g.of ? { of: g.of } : null, size: 440, cream: true, away: i.slot === 'back' }); if (!blob || !shown || v !== visit) return;
          url = URL.createObjectURL(blob); photos.set(id, url);
        }
        const im = new Image(), small = item(c.key, 58); im.alt = ''; im.draggable = false; im.src = url; await im.decode(); if (gone()) return;
        small.classList.add('hallgd-small'); if (H.tipsData) H.tipsData.did('goods'); box.classList.add('me'); box.replaceChildren(im, small);
      } catch (e) { console.error('hall shop picture error:', e); }
    }
    return goods;
  }
})(window.Hall = window.Hall || {});
