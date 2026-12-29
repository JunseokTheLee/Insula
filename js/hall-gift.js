// Hall.gift — giving somebody a present, and finding one (2026-12-25): the
// sheet in which a snack, a cat's treat or something to wear is chosen and
// given away, and the card with what has been given to me. Needs i18n,
// common.js, hall-core.js, hall-catalog.js, hall-viewer.js (Hall.ui). Styles:
// css/hall-gift.css (.hallpr), on top of the menu's sheet (.hallp,
// css/hall-panels.css) and the welcome present's tiles (.hallj-got,
// css/hall-join.css). Used by js/hall.js.
//
//   const gift = Hall.gift.create({ mount, sound, photo })
//       photo(p) → an element with the small picture of a Photo (Hall.photoBook's small); optional
//   gift.open({ to, name, items, look, give })  -> Promise<key | null>
//       to: 'near' (somebody beside me: never named) | 'artist' (name: whose room this is) | 'atelier' (name: whose)
//       items: Map<key, qty>, all I own; look: what I wear ({ head, face, neck, … }, H.WEAR)
//       fruits: { have, left, free }, optional: how many picture fruits (js/hall-garden-fruits.js) I have, and may still
//       give away for now; free: neither matters, any number can be given. Then one, three or five of them can be the
//       present too; their key is 'fruit:3'
//       photos: { choose }, optional: choose() → Promise<Photo | null>, out of my album (js/hall-photo-book.js); its key is 'photo:' and
//       its id. reason then also 'full' (their album), and 'has', 'many' as they are said of photos
//       goods: { load }, optional: furniture out of my store. load() → Promise<{ ok, things: [{ key, n, up }], daily, left, reason }>, as
//       Hall.atelierData.furniture says it; it is asked when its tab is opened first, and again after a refusal. Its key is the
//       furniture's own; reason then also 'placed', 'today', 'full' (they have the most there can be), as they are said of furniture
//       give(key): async () => { ok, left, reason }, asks the database. Refused, the
//       sheet stays open and says why; reason: 'has' (they own it already) | 'none' |
//       'many' (too many presents for now) | 'off' | 'away' (they have left: nothing to
//       choose again, only to close) | 'closed' (that atelier is not open to me any more) | 'error'
//       Resolves to the key once it has been given, to null when the sheet is closed.
//       Closed while give() is still at work — by the visitor, or by gift.close() — the
//       sheet goes at once and the answer waits for give(): the key if it was given after
//       all, null (and a toast that says why) if not.
//       (a present of fruits, below: { key: 'fruit', n, … })
//   gift.arrived(list, { title, line, fruits, use, den, yard })  -> Promise<key | null>   list: [{ key, by: 'near' | 'room' | 'atelier', from, who }]; from, who: the giver's id and
//       name, as far as they are known; { key: 'photo', photo } is one that is in my album now;
//       { key, furniture: true } one of the furniture, in my store now. den: I can go into my atelier; yard: I have one, for what stands only there;
//       'here': and am in that village already, so that nobody has to be brought there
//       title, line: what the card says instead of who it is from (the Christmas present)
//       fruits, use: so many picture fruits of Weavo's come on the same card, and what it says about them
//       Resolves to the key of something to be put on at once, to 'photo:' and the id of one to be looked at, to 'den' or 'yard' when I want to
//       go there and put it up, or to null.
//   gift.isOpen · gift.close()
//   gift.onClose = () => {}   whenever the sheet or the card goes away, before its promise is
//                             kept (as in Hall.panels). One of them is open at a time.
//
// The sheet makes no sound of its own when a present has been given: what the
// hall shows then (js/hall.js) brings it. The card plays 'gift'.
"use strict";
(function (H) {
  const { make, icon, button, item, still } = H.ui;
  H.gift = { create };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const CALM = 400;                 // the second tap of a double tap is no answer to what the first one brought
  const FEW = 5;                    // so many presents arrive one after the other, each with a hop; more lie there at once
  const WEAR = H.WEAR || ['head', 'face', 'neck'], wearable = i => !!i && WEAR.includes(i.slot);
  // kind: its icon and name on the tab, and what belongs to it
  const KINDS = [['snack', 'cookie', 'hallPresentSnack', i => i.slot === 'snack'], ['cat', 'cat', 'hallPresentCat', i => i.slot === 'cat'], ['wear', 'hanger', 'hallPresentWear', wearable], ['fruit', 'fruit', 'gardenFruit', i => i.slot === 'fruit'], ['furniture', 'home', 'giftFurniture', i => i.slot === 'furniture'], ['photo', 'camera', 'photoTab', i => i.slot === 'photo']];
  // A handful of fruits is offered like a thing of mine.
  const HANDFULS = [1, 3, 5].map(n => ({ key: `fruit:${n}`, slot: 'fruit', n }));
  const ALBUM = { key: 'photo', slot: 'photo' };            // stands for all of mine: which one is chosen in the album
  const GOODS = { key: 'furniture', slot: 'furniture' };     // stands for all the furniture, while it is not known yet what there is
  const nameOf = i => (i.goods ? window.atelierItemName(i.key) : i.photo ? tr('photoOne') : i.n ? tr('hallPresentFruits', { n: i.n }) : window.hallItemName(i.key));
  function drawn(i, size) {
    if (i.goods) return window.atelierItemPic(i.key, size);
    if (!i.n) return item(i.key, size);
    const s = make('span', 'hallpr-fruit'); s.setAttribute('aria-hidden', 'true'); s.dataset.n = i.n; s.style.fontSize = `${size}px`; s.append(...Array.from({ length: i.n }, () => icon('fruit'))); return s;
  }
  // Refused: what is said, and whether choosing something else, or trying once more, makes sense.
  const REFUSED = {
    __proto__: null, has: ['hallPresentHas', 'back'], none: ['hallPresentGone', 'back'], many: ['hallPresentMany', 'back close'],
    full: ['photoTheirsFull', 'back close'], off: ['hallPresentOff', 'back close'], away: ['hallPresentAway', 'close'], closed: ['atelierGiftClosed', 'close'], error: ['hallPresentFailed', 'give back'], own: ['hallPresentOff', 'back close'],
  };

  const PHOTO = { __proto__: null, has: ['photoHas', 'back'], many: ['photoMany', 'back close'] };           // said of a photo instead
  const OF_GOODS = { __proto__: null, none: ['giftFurnitureGone', 'back'], placed: ['giftFurniturePlaced', 'back'], today: ['giftFurnitureToday', 'back close'], full: ['giftFurnitureFull', 'back close'] };      // …and of furniture

  function create({ mount, sound, photo = null }) {
    const picture = (i, size) => (i.photo ? (photo ? photo(i.photo) : icon('camera')) : drawn(i, size));
    const el = make('section', 'hallp hallpr'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2'), tabRow = make('div', 'hallc-tabs hallpr-tabs'), body = make('div', 'hallp-body'), foot = make('div', 'hallpr-foot');
    el.hidden = true; el.tabIndex = -1; title.id = 'hallprTitle';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallprTitle');
    tabRow.setAttribute('role', 'group'); tabRow.setAttribute('aria-label', tr('hallPresentKinds'));
    head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close()), tabRow);
    sheet.append(head, body, foot); el.append(sheet); mount.append(el);

    // What is on screen: { answer, busy: give() is at work, back: what Escape does before it closes }
    let now = null, hideTimer = 0, calm = 0, settings = {};
    getSiteSettings().then(s => { settings = s; });
    const gift = { onClose: null, get isOpen() { return !!now; }, open, arrived, close: () => close() };

    // ---------- opening and closing, as in Hall.panels ----------
    function show(kind, name) {
      if (now) { const tell = leave(); if (tell) tell(null); }         // one at a time
      clearTimeout(hideTimer);
      const mine = now = { answer: null, busy: false, back: null }, answered = new Promise(r => { mine.answer = r; });
      title.textContent = name; body.textContent = ''; body.style.flexBasis = ''; tabRow.hidden = foot.hidden = true; foot.textContent = ''; delete el.dataset.step; el.removeAttribute('aria-describedby'); el.dataset.kind = kind; el.hidden = false; H.ui.sheet(el);
      return { mine, answered };
    }
    function enter() {
      body.scrollTop = 0; void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: () => { if (now && now.back && !now.busy) now.back(); else close(); } });
    }
    // An answer that give() still owes is kept until it is there.
    function leave() {
      const mine = now; now = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; body.textContent = foot.textContent = ''; }, still() ? 0 : FADE);
      return mine.busy ? null : mine.answer;
    }
    function close(value = null) {
      if (!now) return;
      const tell = leave();
      if (gift.onClose) gift.onClose();
      if (tell) tell(value);
    }
    // A press beside the sheet closes it: begun and ended there, and no drag.
    let pressed = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    // One step has just made room for the next, under the same finger.
    el.addEventListener('click', e => { if (performance.now() < calm) { e.preventDefault(); e.stopPropagation(); } }, true);
    const step = () => { calm = performance.now() + CALM; };

    // ---------- choosing, and giving ----------
    function open({ to, name, items, look, give, fruits = null, photos = null, goods = null }) {
      const { mine, answered } = show('give', to === 'artist' ? tr('hallPresentArtist', { name: name || tr('anonymous') }) : to === 'atelier' ? tr('atelierGiftTo', { name: name || tr('letterOwner') }) : tr('hallPresentNear'));
      const have = new Map(items || []), stock = [...window.HALL_ITEMS, ...(fruits ? HANDFULS : []), ...(goods ? [GOODS] : []), ...(photos ? [ALBUM] : [])], wears = i => wearable(i) && !!look && look[i.slot] === i.key;
      let tab = null, top = 0, store = null, asking = false;       // store: what load() has said
      // Everybody has the sprout, so it is no present; without a cat in the hall neither is its food.
      const kinds = () => KINDS.map(([id, picture, word, fits]) => ({ id, picture, word, list: stock.filter(i => fits(i) && i.key !== 'sprout' && (i === ALBUM || (i === GOODS && goods) || (i.n ? fruits.free || fruits.have > 0 : have.get(i.key) > 0))) }))
        .filter(k => k.list.length && (k.id !== 'cat' || settings.hallCatEnabled !== false || (H.catData && H.catData.has(settings))));

      function handful(i) {
        const may = fruits.free || i.n <= Math.min(fruits.have, fruits.left), b = button({ cls: `h-tile${may ? '' : ' locked'}`, text: nameOf(i) }, () => { if (!may) return; sound.play('pop'); ask(i); });
        b.dataset.slot = i.slot; b.dataset.key = i.key; b.prepend(drawn(i, 38)); if (!may) b.setAttribute('aria-disabled', 'true'); return b;
      }
      function tile(i) {
        if (i.n) return handful(i);
        const n = have.get(i.key), called = window.hallItemName(i.key), on = wears(i), counted = n > 1 || !wearable(i);
        const b = button({ cls: 'h-tile', text: called, label: [counted ? tr('hallPanelSnack', { name: called, n }) : called, on && tr('hallPresentWorn')].filter(Boolean).join(', ') }, () => { sound.play('pop'); ask(i); });
        b.dataset.slot = i.slot; b.dataset.key = i.key; b.prepend(item(i.key, 66));
        if (counted) b.append(make('span', 'h-badge', `×${n}`));
        if (on) b.append(make('span', 'h-badge hallpr-worn', tr('hallPresentWorn')));
        return b;
      }
      // Which one is chosen in the album itself, which opens over this sheet.
      let picking = false;
      async function pick() {
        if (picking || now !== mine) return; picking = true; let p = null; try { p = await photos.choose(); } catch (e) { console.error('photo choice error:', e); }
        picking = false; if (now === mine && p) ask({ key: `photo:${p.id}`, slot: 'photo', photo: p });
      }
      // My furniture. It is asked for once somebody wants to see it, so that a present of a snack costs nothing more.
      async function fetchStore() {
        if (asking || now !== mine) return; asking = true; store = null; let r = null; try { r = await goods.load(); } catch (e) { console.error('furniture gift error:', e); }
        asking = false; store = r || { ok: false, reason: 'error', things: [] }; if (store.reason === 'off') goods = null;            // (there is no such thing: its database update has not been applied)
        if (now !== mine || el.dataset.step === 'ask') return; const focus = tabRow.contains(document.activeElement) ? 'tab' : body.contains(document.activeElement) ? 'furniture' : null; choose({ steady: true, focus });
      }
      const lying = () => (store && store.ok ? store.things.filter(t => t.n > 0 || t.up > 0) : []);
      function goodsTile(t, note) {
        const i = { key: t.key, slot: 'furniture', goods: true, own: t.n }, free = t.n > 0, may = free && store.left > 0, called = nameOf(i);
        const b = button({ cls: `h-tile${may ? '' : ' locked'}`, text: called, label: [t.n > 1 ? tr('hallPanelSnack', { name: called, n: t.n }) : called, !free && tr('giftFurnitureUp')].filter(Boolean).join(', ') }, () => {
          sound.play('pop', may ? 1 : 0.4); if (may) { have.set(i.key, t.n); ask(i); return; } if (!free) { note.textContent = tr('giftFurniturePlaced'); body.scrollTop = 0; }
        });
        b.dataset.slot = i.slot; b.dataset.key = i.key; b.prepend(drawn(i, 66)); if (!may) b.setAttribute('aria-disabled', 'true');
        if (t.n > 1) b.append(make('span', 'h-badge', `×${t.n}`)); if (!free) { const chip = make('span', 'hallpr-up', tr('giftFurnitureUp')); chip.setAttribute('aria-hidden', 'true'); b.append(chip); }
        return b;
      }
      function shelf() {
        const box = make('div', 'hallpr-none'), list = lying(); body.textContent = '';
        if (list.length) {
          const note = make('p', 'h-text hallp-note hallpr-tell', store.left > 0 ? tr('giftFurniturePick', { n: store.left }) : tr('giftFurnitureToday')), grid = make('div', 'hallc-grid'); note.setAttribute('role', 'status');
          grid.append(...list.filter(t => t.n > 0).map(t => goodsTile(t, note)), ...list.filter(t => t.n < 1).map(t => goodsTile(t, note))); body.append(note, grid); return;
        }
        box.setAttribute('role', 'status'); box.append(icon('home'), make('p', '', tr(!store ? 'giftFurnitureLooking' : store.ok ? 'giftFurnitureNone' : 'giftFurnitureFailed')));
        if (store && !store.ok) box.append(button({ cls: 'h-btn', text: tr('giftFurnitureTry') }, () => { sound.play('pop'); fetchStore(); choose({ focus: 'tab' }); })); body.append(box);
      }
      function fill(kind) {
        if (kind.id === 'furniture') { shelf(); return; }
        if (kind.id === 'photo') { const box = make('div', 'hallpr-none'); box.append(icon('camera'), make('p', '', tr('photoGivePick')), button({ cls: 'h-btn main', icon: 'camera', text: tr('photoBookPick') }, () => { sound.play('pop'); pick(); })); body.textContent = ''; body.append(box); return; }
        const grid = make('div', 'hallc-grid'); grid.append(...kind.list.map(tile));
        body.textContent = ''; body.append(make('p', 'h-text hallp-note', kind.id !== 'fruit' ? tr('hallPresentPick') : fruits.free ? tr('hallPresentFruitFree') : fruits.left < 1 ? tr('hallPresentFruitMany') : tr('hallPresentFruitPick', { n: fruits.have.toLocaleString() })), grid);
      }
      // The tabs stay where they are, however many things each of them holds:
      // the sheet is as high as the fullest one asks for.
      function choose({ steady = false, focus = null } = {}) {
        const all = kinds(); mine.back = null; tabRow.textContent = ''; delete el.dataset.step;
        if (!all.length) { tabRow.hidden = true; body.style.flexBasis = ''; nothing(); if (focus) el.focus({ preventScroll: true }); return; }
        const kind = all.find(k => k.id === tab) || all[0]; if (kind.id !== tab) { tab = kind.id; top = 0; }
        if (kind.id === 'furniture' && !store) fetchStore();
        if (all.length === 1 && kind.id === 'furniture' && store && store.ok && !lying().length) { tabRow.hidden = true; body.style.flexBasis = ''; nothing(); if (focus) el.focus({ preventScroll: true }); return; }
        tabRow.hidden = all.length < 2; tabRow.dataset.n = all.length;
        for (const k of all) { const b = button({ cls: 'h-tab', icon: k.picture, text: tr(k.word) }, () => { if (tab === k.id) return; tab = k.id; top = 0; choose({ focus: 'tab' }); if (k.id === 'photo') pick(); }); b.dataset.slot = k.id; b.setAttribute('aria-pressed', String(k === kind)); tabRow.append(b); }
        if (steady || !body.style.flexBasis) {
          let most = 0; body.style.flexBasis = ''; for (const k of all) { fill(k); most = Math.max(most, body.offsetHeight); }
          body.style.flexBasis = `${most}px`;
        }
        fill(kind); body.scrollTop = top;
        if (focus) ((focus === 'tab' ? tabRow.querySelector('[aria-pressed="true"]') : body.querySelector(`[data-key="${focus}"]`)) || el).focus({ preventScroll: true });
      }
      function nothing() {
        const games = H.ui.games(settings), box = make('div', 'hallc-get'), words = make('div');
        const none = make('div', 'hallpr-none'); none.append(icon('gift'), make('p', '', tr('hallPresentNone'))); body.textContent = ''; body.append(none);
        if (!games) return;
        words.append(make('strong', '', tr('hallPresentEarn')), make('span', 'h-text', tr('hallBagHow'))); box.append(icon('puzzle'), words, games); body.append(box);
        // Down to the pads in the garden: this sheet goes first.
        games.addEventListener('click', e => { if (H.ui.toPads && H.ui.toPads() && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) close(); }, true);
      }

      // Is it this one? The answer to give() is said in the same place.
      function ask(i) {
        const n = have.get(i.key), pic = make('div', 'hallpr-pic'), words = make('div', 'hallpr-say'), row = make('div', 'hallc-row hallpr-row'), card = make('div', 'hallpr-sure');
        const says = make('p', 'hallpr-ask', tr('hallPresentAsk')), notes = make('div', 'h-text hallpr-notes');
        top = body.scrollTop; mine.back = () => { step(); choose({ focus: i.key }); };
        pic.dataset.slot = i.slot; pic.append(picture(i, i.n ? 62 : 112), icon('gift')); says.id = 'hallprAsk'; notes.id = 'hallprNotes'; says.setAttribute('role', 'status');
        if (wearable(i)) { notes.append(make('p', '', tr('hallPresentLeaves'))); if (wears(i)) notes.append(make('p', '', tr('hallPresentTakeOff'))); }
        else if (n > 1) notes.append(make('p', '', tr('hallPresentOneOf', { n })));
        else if (i.photo) notes.append(make('p', '', tr('photoGiveTell')));
        if (i.goods) notes.append(make('p', '', tr('giftFurnitureKeep')));
        if (H.namesShown && H.namesShown(settings)) notes.append(make('p', '', tr('hallPresentNamed')));
        const yes = button({ cls: 'h-btn main', icon: 'gift', text: tr('hallPresentGive') }, go), no = button({ cls: 'h-btn', text: tr('hallPresentAgain') }, () => { if (!mine.busy && now === mine) mine.back(); });
        yes.setAttribute('aria-describedby', 'hallprAsk hallprNotes');
        words.append(make('strong', 'hallpr-name', nameOf(i)), says, notes); row.append(yes, no); card.append(pic, words, row);
        step(); tabRow.hidden = true; body.style.flexBasis = ''; body.textContent = ''; body.append(card); body.scrollTop = 0; el.dataset.step = 'ask';
        yes.focus({ preventScroll: true });

        // Held, not disabled: the buttons keep the focus.
        function hold(on) { mine.busy = on; card.classList.toggle('busy', on); for (const b of [yes, no]) { if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); } }
        async function go() {
          if (mine.busy || now !== mine) return;
          hold(true); card.classList.remove('refused'); says.textContent = tr('hallPresentGiving');
          let r = null; try { r = await give(i.key); } catch (e) { console.error('hall present error:', e); }
          hold(false);
          if (r && r.ok) { if (now === mine) close(i.key); else mine.answer(i.key); return; }
          const [word, ways] = (i.photo && PHOTO[r && r.reason]) || (i.goods && OF_GOODS[r && r.reason]) || REFUSED[r && r.reason] || REFUSED.error;
          if (now !== mine) { mine.answer(null); toast(tr(word)); return; }                 // closed meanwhile
          if (i.goods) store = null;            // what there is may have changed: it is asked for again
          const left = r && typeof r.left === 'number' ? r.left : r && r.reason === 'none' ? 0 : null; if (left !== null && !i.n) have.set(i.key, left);
          refused(tr(word), ways.split(' '));
        }
        function refused(word, ways) {
          step(); card.classList.add('refused'); says.textContent = word; notes.textContent = '';
          const shut = button({ cls: 'h-btn main', text: tr('hallClose') }, () => close()), offer = { back: no, close: shut, give: yes };
          no.classList.toggle('main', ways.length === 1); if (!ways.includes('back')) mine.back = null;
          row.textContent = ''; row.append(...ways.map(w => offer[w])); offer[ways[0]].focus({ preventScroll: true });
        }
      }

      mine.fit = () => { if (el.dataset.step !== 'ask') { top = body.scrollTop; choose({ steady: true, focus: body.contains(document.activeElement) && document.activeElement.dataset.key || (tabRow.contains(document.activeElement) ? 'tab' : null) }); } };
      choose({ steady: true }); enter();
      return answered;
    }
    let width = 0; addEventListener('resize', () => { if (width === innerWidth) return; width = innerWidth; if (now && now.fit) now.fit(); });

    // ---------- something has been given to me ----------
    function arrived(list, { title: heading = null, line = null, fruits = 0, use = '', den = false, yard = false } = {}) {
      const got = (list || []).filter(g => g && g.key && (g.key !== 'photo' || g.photo)), pics = got.filter(g => g.key === 'photo'), count = new Map(), goods = new Map(); for (const { key, n, furniture } of got) if (furniture) goods.set(key, (goods.get(key) || 0) + 1); else if (key !== 'photo') count.set(key, (count.get(key) || 0) + (key === 'fruit' && n || 1));
      if (!count.size && !pics.length && !goods.size) { if (!now && gift.onClose) gift.onClose(); return Promise.resolve(null); }
      const { answered } = show('got', heading || tr('hallPresentCame')), ways = new Set(got.map(g => (['room', 'atelier'].includes(g.by) ? g.by : 'near'))), way = ways.size === 1 ? [...ways][0] : ways.has('atelier') ? 'many' : 'both'; title.prepend(icon('gift'));
      if (fruits) count.set('fruit', (count.get('fruit') || 0) + fruits);
      // Things to wear first: one of them can be tried on at once.
      const keys = [...count.keys()], wear = keys.filter(k => wearable(window.hallItem(k))), all = [...wear, ...keys.filter(k => !wear.includes(k))];
      let chosen = wear[0] || null; const picking = wear.length > 1, picks = [];
      const tiles = make('ul', 'hallj-got'), card = make('div', 'hallj-card'), row = make('div', 'hallc-row hallpr-row');
      all.forEach((key, i) => {
        // Something this page has not heard of yet is still a present.
        const known = window.hallItem(key), n = count.get(key), li = make('li'), fruit = key === 'fruit', called = make('span', 'hallj-name', fruit ? tr('gardenFruit') : window.hallItemName(key)); li.style.setProperty('--i', i); if (known) li.dataset.slot = known.slot;
        if (fruit) li.dataset.slot = 'fruit'; li.append(known ? item(key, 76) : icon(fruit ? 'fruit' : 'gift'), called);
        if (n > 1) li.append(make('span', 'h-badge', `×${n}`));
        if (picking && wear.includes(key)) {
          const b = button({ cls: 'hallpr-pick', label: window.hallItemName(key) }, () => { chosen = key; for (const p of picks) p.setAttribute('aria-pressed', String(p === b)); sound.play('pop', 0.7); });
          b.setAttribute('aria-pressed', String(key === chosen)); called.setAttribute('aria-hidden', 'true'); picks.push(b); li.append(b);
        }
        tiles.append(li);
      });
      // Every photo is one of its own.
      pics.forEach((g, i) => { const li = make('li'); li.dataset.slot = 'photo'; li.style.setProperty('--i', all.length + i); li.append(picture(g), make('span', 'hallj-name', tr('photoOne'))); tiles.append(li); });
      let last = all.length + pics.length;
      for (const [key, k] of goods) { const li = make('li'); li.dataset.slot = 'furniture'; li.style.setProperty('--i', last++); li.append(window.atelierItemPic(key, 76), make('span', 'hallj-name', window.atelierItemName(key))); if (k > 1) li.append(make('span', 'h-badge', `×${k}`)); tiles.append(li); }
      const n = all.length + pics.length + goods.size; tiles.dataset.n = Math.min(n, FEW); if (n > FEW) tiles.classList.add('many');
      // By name when that is known: the first of them, and how many more there are.
      const givers = [...new Map(got.map(g => [g.from || '', g.who || ''])).values()], name = givers.find(Boolean), rest = givers.length - 1;
      const who = make('p', 'hallpr-who', line || (name ? tr(rest ? 'hallPresentFromMany' : { room: 'hallPresentFromRoom', atelier: 'atelierGiftFrom' }[way] || 'hallPresentFrom', { name, n: rest }) : tr({ near: 'hallPresentByNear', room: 'hallPresentByRoom', atelier: 'atelierGiftBy', both: 'hallPresentByBoth', many: 'atelierGiftByMany' }[way]))), more = make('p', 'h-text hallj-text', tr(picking ? 'hallPresentPickOne' : 'hallPresentKept'));
      if (pics.length && !all.length) more.textContent = tr('photoKept'); else if (all.length && all.every(k => k === 'fruit')) more.textContent = tr('hallPresentFruitKept'); 
      // Furniture lies in my store. What is made for a yard can stand nowhere else.
      const indoors = [...goods.keys()].some(k => (window.atelierItem(k) || {}).kind !== 'yard'), where = !goods.size ? null : indoors ? (den ? 'den' : null) : yard === true ? 'yard' : null;
      if (goods.size) { const says = tr(indoors ? 'giftFurnitureKept' : yard ? 'giftFurnitureKeptYard' : 'giftFurnitureKeptNoYard'); more.textContent = all.length || pics.length ? `${more.textContent}. ${says}` : says; }
      if (fruits) more.append(make('span', 'hallj-use', use));
      if (chosen) row.append(button({ cls: 'h-btn main', icon: 'hanger', text: tr('hallPresentTry') }, () => { sound.play('pop'); close(chosen); }));
      if (pics.length) row.append(button({ cls: `h-btn${chosen ? '' : ' main'}`, icon: 'camera', text: tr('photoLook') }, () => { sound.play('pop'); close(`photo:${pics[pics.length - 1].photo.id}`); }));
      if (where && row.children.length < 2) row.append(button({ cls: `h-btn${row.children.length ? '' : ' main'}`, icon: 'home', text: tr(where === 'den' ? 'giftFurnitureGo' : 'giftFurnitureGoYard') }, () => { sound.play('pop'); close(where); }));
      const first = !row.children.length; row.append(button({ cls: `h-btn${first ? ' main' : ''}`, icon: first ? 'heart' : null, text: tr('hallPresentThanks') }, () => { sound.play('pop'); close(); }));
      // However many there are, the answers to them are never a scroll away.
      if (picking) card.append(who, more, tiles); else card.append(who, tiles, more);
      who.id = 'hallprWho'; el.setAttribute('aria-describedby', 'hallprWho'); body.append(card); foot.append(row); foot.hidden = false; enter(); sound.play('gift');
      return answered;
    }
    return gift;
  }
})(window.Hall);
