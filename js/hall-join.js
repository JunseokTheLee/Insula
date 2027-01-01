// Hall.join — the cards that ask a guest to sign in at the moment they want to
// do something that needs it, and the one that hands a new member the welcome
// present (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-viewer.js (Hall.ui). Styles: css/hall-join.css
// (.hallj), on top of the menu's sheet (.hallp, css/hall-panels.css).
//
// Hall.join.create({ mount, sound }) -> join     one card is open at a time
//   join.ask({ kind, work, seen, colors, gift, home }) => Promise<'later' | null>
//        kind:   what they were about to do —
//                'hello'      nothing in particular (the button in the top row, the menu)
//                'flower'     leave a flower in front of `work`
//                'view'       see `work` large, having seen as many as a guest may (`seen`, [Work], oldest first)
//                'viewFirst'  the same where a guest may see none
//                'viewFree'   the same inside the Weavo app, where nothing is held back: only a suggestion
//                'look'       keep the colours soaked up so far (`colors`). My doll has turned round and stands in
//                             the part of the screen the wardrobe leaves free: this card keeps to the wardrobe's place
//                'garden'     plant something, or grow it: with the `colors` they have gathered, which stay theirs
//                'atelier'    go into an atelier of my own
//                'lot'        build a house in the ateliers' village
//                'shop'       buy or sell at one of the two shops by the sea
//                'claim'      make friends with a cat of the garden
//                'polaroid'   take a photo in the atelier I am visiting
//                'album'      my photos (js/hall-photo-book.js)
//                'letter'     leave a letter of invitation in it
//                'present'    give the artist whose room this is a present; `home`: whoever this atelier belongs to
//                'snack' 'cat' 'items' 'photo'    open that bag, come by things to wear, use my doll as profile photo
//        gift:   the welcome present may be promised
//        →       'later' when they would rather look around some more, null when the card went away any other way
//        Google, Apple and Kakao call signIn() of js/auth.js, which leaves the page.
//   join.gift(items, { kept, fruits, use, go }) => Promise<'atelier' | null>    the welcome present is here: items [{ key, qty }]
//        fruits: so many picture fruits have come as well, or (no items) alone; use: the sentence that says what they are for.
//        go: there is a button to my atelier, where they are spent; 'atelier' when that was pressed
//   join.close() · join.isOpen
//   join.onClose = () => {}   whenever a card goes away, before its promise is kept (as in Hall.panels)
//
// A card may open over the large view or the wardrobe; they stay as they are
// underneath. It goes away by itself when the visitor turns out to be signed
// in (another tab did it, or the app). On a page without the site's own
// buttons to sign in there is no card: its own sign-in window opens instead,
// and the answer is null at once.
"use strict";
(function (H) {
  const { make, icon, button, item } = H.ui;
  H.join = { create };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const PATIENCE = 8000;            // a page not left within this many ms gives its buttons back
  const SEEN = 3;                   // so many of the pictures seen large are shown
  const HEX = /^#[0-9a-f]{6}$/i;

  // ---------- what is on a card ----------
  // A picture off the wall, out of the browser's cache: asked for the way the
  // wall asks (js/hall-world.js). One that will not come leaves the sticker of
  // a picture in its place.
  function photo(work, told) {
    const box = make('span', 'hallj-photo'), im = new Image(), urls = work ? [...new Set([work.thumb, work.image].filter(Boolean))] : [];
    const next = () => { const url = urls.shift(); if (url) { im.src = url; return; } im.remove(); box.classList.add('none'); box.append(icon('picture')); };
    im.alt = (told && work && work.title) || ''; im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.draggable = false; im.onerror = next;
    box.append(im); next(); return box;
  }
  const framed = (work, sticker) => { const f = make('span', 'hallj-frame'); f.append(photo(work, true), icon(sticker)); return f; };
  const small = (work, sticker, next) => { const s = make('span', `hallj-one${next ? ' next' : ''}`); s.append(photo(work, next), icon(sticker)); return s; };
  const plate = (sticker, tone) => { const p = make('span', `hallj-plate ${tone}`); p.append(icon(sticker)); return p; };

  // One of the things that fit, a different one each time.
  function thing(fits) {
    const all = window.HALL_ITEMS.filter(k => !k.made && fits(k)), i = all[Math.floor(Math.random() * all.length)]; if (!i) return '';
    const t = make('span', 'hallj-thing'); t.dataset.slot = i.slot; t.append(item(i.key, 62)); return t;
  }
  const wear = slot => thing(i => i.slot === slot && i.key !== 'sprout');           // everybody has the sprout

  // The wardrobe's drop (js/hall-closet.js), one for each colour, oldest first.
  const DROP = 'M24 5C24 5 7 23 7 35a17 17 0 0 0 34 0C41 23 24 5 24 5Z';
  function drops(colors) {
    const mine = (colors || []).filter(c => HEX.test(c)).slice(-H.MAX_COLORS), row = make('span', 'hallj-drops');
    const draw = (tag, set, into) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in set) n.setAttribute(k, set[k]); into.append(n); return n; };
    for (const fill of mine) {
      const svg = draw('svg', { viewBox: '3 1 42 55', 'aria-hidden': 'true' }, row), line = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      draw('path', { ...line, d: DROP, fill, stroke: '#5a3f30', 'stroke-width': 3.6 }, svg);
      draw('path', { ...line, d: 'M14 36a10 10 0 0 0 5 8', fill: 'none', stroke: '#fffdf7', 'stroke-width': 3.4 }, svg);
    }
    if (!mine.length) row.append(icon('drop'));
    return row;
  }

  // kind: its title, what it means, and what is above that.
  const CARDS = {
    __proto__: null,
    hello: ['hallJoinHello', 'hallNeedSignIn', () => [plate('flower', 'pink'), plate('people', 'butter'), plate('cookie', 'mint')]],
    flower: ['hallJoinFlower', 'hallJoinFlowerText', a => [framed(a.work, 'flower')]],
    view: ['hallJoinView', 'hallJoinViewText', a => [...a.seen.slice(-SEEN).map(w => small(w, 'check')), small(a.work, 'lock', true)]],
    viewFirst: ['hallJoinViewFirst', 'hallJoinViewText', a => [small(a.work, 'lock', true)]],
    viewFree: ['hallJoinViewFree', 'hallJoinViewFreeText', a => [framed(a.work, 'heart')]],
    garden: ['gardenJoinTitle', 'gardenJoinText', a => (a.colors.length ? [drops(a.colors), plate('sprout', 'mint')] : [plate('sprout', 'mint'), plate('drop', 'butter'), plate('flower', 'pink')])],
    atelier: ['hallJoinAtelier', 'hallJoinAtelierText', () => [plate('sit', 'mint'), plate('home', 'butter'), plate('people', 'pink')]],
    lot: ['lotJoin', 'lotJoinText', () => [plate('home', 'butter'), plate('sprout', 'mint'), plate('people', 'pink')]],
    claim: ['catLifeJoin', 'catLifeJoinText', () => [plate('heart', 'pink'), plate('cat', 'butter'), plate('home', 'mint')]],
    polaroid: ['hallJoinPolaroid', 'hallJoinPolaroidText', () => [plate('camera', 'lilac'), plate('heart', 'pink')]],
    album: ['photoJoin', 'photoJoinText', () => [plate('camera', 'lilac'), plate('heart', 'pink'), plate('gift', 'butter')]],
    make: ['hallJoinMake', 'hallJoinMakeText', () => [plate('gift', 'butter'), plate('cat', 'mint'), plate('heart', 'pink')]],
    shop: ['shopsJoin', 'shopsJoinText', () => [plate('shop', 'pink'), plate('fruit', 'butter'), plate('basket', 'mint')]],
    draw: ['drawJoin', 'drawJoinText', () => [plate('palette', 'pink'), plate('pencil', 'butter'), plate('heart', 'mint')]],
    drawFlower: ['drawJoinFlower', 'drawJoinFlowerText', () => [plate('flower', 'pink'), plate('picture', 'butter')]],
    drawReport: ['drawJoinReport', 'drawJoinReportText', () => [plate('picture', 'butter'), plate('help', 'mint')]],
    picnic: ['hallJoinPicnic', 'hallJoinPicnicText', () => [plate('people', 'butter'), plate('sit', 'mint'), plate('cat', 'pink')]],
    letter: ['hallJoinLetter', 'hallJoinLetterText', () => [plate('letter', 'pink'), plate('home', 'butter')]],
    look: ['hallJoinLook', 'hallJoinLookText', a => [drops(a.colors)]],
    present: ['hallJoinPresent', 'hallJoinPresentText', () => [thing(i => i.slot === 'snack'), thing(i => i.slot === 'head' && i.key !== 'sprout'), thing(i => i.slot === 'neck')]],
    presentHome: ['hallJoinPresentHome', 'hallJoinPresentHomeText', () => CARDS.present[2]()],
    snack: ['hallJoinSnack', 'hallJoinSnackText', () => ['drink', 'bite', 'sweet'].map(type => thing(i => i.type === type))],
    cat: ['hallJoinCat', 'hallJoinCatText', () => [thing(i => i.slot === 'cat' && i.index % 2), plate('cat', 'butter'), thing(i => i.slot === 'cat' && !(i.index % 2))]],
    items: ['hallJoinItems', 'hallClosetSignIn', () => [wear('face'), wear('head'), wear('neck')]],
    photo: ['hallJoinPhoto', 'hallClosetPhotoSignIn', () => [plate('camera', 'lilac')]],
  };

  function create({ mount, sound }) {
    const el = make('section', 'hallp hallj'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2'), body = make('div', 'hallp-body');
    el.hidden = true; el.tabIndex = -1; title.id = 'halljTitle';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'halljTitle'); el.setAttribute('aria-describedby', 'halljText');
    head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close()));
    sheet.append(head, body); el.append(sheet); mount.append(el);

    let shown = null, answer = null, hideTimer = 0, held = 0;          // shown: the kind of the card on screen
    const join = { onClose: null, get isOpen() { return !!shown; }, ask, gift, close: () => close() };

    // ---------- opening and closing, as in Hall.panels ----------
    function show(kind, name, ...content) {
      if (shown) { const tell = leave(); if (tell) tell(null); }       // one card at a time
      shown = kind; clearTimeout(hideTimer);
      title.textContent = name; body.textContent = ''; body.append(...content); el.dataset.ask = kind;      // (data-kind is the menu's)
      if (kind === 'gift') title.prepend(icon('gift'));
      el.hidden = false; body.scrollTop = 0; fit(); el.classList.add('on');
      if (body.querySelector('.hallu-item')) H.ui.sheet(el);                // (a picture sheet to load: not for nothing)
      H.ui.dialog(el, { onEscape: () => close() });
      return new Promise(r => { answer = r; });
    }
    function leave() {
      clearTimeout(held); held = 0; shown = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, H.ui.still() ? 0 : FADE);
      const tell = answer; answer = null; return tell;
    }
    function close(value = null) {
      if (!shown) return;
      const tell = leave();
      if (join.onClose) join.onClose();
      if (tell) tell(value);
    }
    // Nothing on a card should be a scroll away as long as a smaller picture, or
    // two buttons side by side, can prevent it (css/hall-join.css, data-fit).
    // Measured, because no media query knows how large this visitor has set the
    // letters, nor how much of the screen the phone keeps for itself.
    function fit() {
      if (!shown) return;
      const names = [...body.querySelectorAll('.hallj-go > span:not(.signin-last)')], line = document.createRange(), wide = (w, which = names) => which.forEach(n => { n.style.width = w; });
      // "Continue with Google" on two lines: no wider than its words, or the
      // logo stands far away from them. (Two lines, not two boxes: a browser may
      // make several of one line.)
      const broken = n => { line.selectNodeContents(n); const r = line.getClientRects(); return r.length > 1 && r[r.length - 1].top - r[0].top > 5; };
      const set = less => { el.dataset.fit = less; wide(''); wide('min-content', names.filter(broken)); };
      // Side by side, words wider than what is inside the button's padding would
      // run into its round ends (large letters, a very narrow screen): then they
      // stay one above the other.
      const tight = () => names.some(n => n.getBoundingClientRect().right > n.parentNode.getBoundingClientRect().right - 7.5);
      let pair = true;
      for (const less of ['', '1', '1 2', '1 2 3', '1 2 3 4', '1 2 3 4 5']) {
        set(pair ? less : less.replace(' 2', ''));
        if (pair && tight()) { pair = false; set(less.replace(' 2', '')); }
        if (body.scrollHeight <= body.clientHeight) break;
      }
    }
    addEventListener('resize', fit);
    if (document.fonts) document.fonts.addEventListener('loadingdone', fit);        // letters that arrive late take another width
    // A press beside the sheet closes it: begun and ended there, and not a
    // drag — beside the card about its clothes the doll invites one.
    let pressed = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    document.addEventListener('weavo:authchange', () => { if (shown && shown !== 'gift' && me.id) close(); });

    // ---------- off to Google, Apple or Kakao ----------
    // signIn() answers before the browser has gone anywhere, if it goes at all:
    // the Weavo app opens that page beside this one, and Back can bring this one
    // to life again just as it was left. So the buttons are held only for a
    // while, and are given back as soon as somebody looks at the page again.
    // They keep the focus meanwhile: aria-disabled, not disabled.
    let word = null, providers = [];
    function going(on, said = on ? 'hallJoinGoing' : 'hallJoinBoth') {
      clearTimeout(held); held = on ? setTimeout(() => going(false), PATIENCE) : 0;
      for (const b of providers) { if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
      if (!word || word.textContent === tr(said)) return;
      word.style.minHeight = `${word.getBoundingClientRect().height}px`;      // nothing moves for a shorter sentence
      word.textContent = tr(said); word.classList.toggle('news', said !== 'hallJoinBoth');
    }
    function go(provider) {
      if (held) return;
      going(true); const card = word;
      new Promise(r => r(signIn(provider))).then(off => { if (off === false && word === card) going(false); }).catch(e => { console.error('hall sign-in error:', e); if (word === card) going(false, 'hallJoinFailed'); });
    }
    addEventListener('pageshow', e => { if (e.persisted) going(false); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) going(false); });

    // ---------- the cards ----------
    function ask({ kind, work = null, seen = [], colors = [], gift: promised = false, home = false } = {}) {
      // The site's own buttons (js/auth.js: two, or three with Kakao), logo and
      // wording, in its order and in the hall's shape.
      const own = [...document.querySelectorAll('#auth-dialog .oauth-signin-btn[id$="-signin-btn"]')].map(b => [b.id.replace('-signin-btn', ''), b]);
      if (typeof signIn !== 'function' || own.length < 2) { openAuthModal(); if (!shown && join.onClose) join.onClose(); return Promise.resolve(null); }
      if (!CARDS[kind]) kind = 'hello'; else if (kind === 'view' && !seen.length) kind = 'viewFirst';
      const [name, text, picture] = CARDS[kind === 'present' && home ? 'presentHome' : kind], card = make('div', 'hallj-card'), say = make('div', 'hallj-say'), act = make('div', 'hallj-act');

      const pic = make('div', 'hallj-pic'), words = make('p', 'h-text hallj-text', tr(text)); words.id = 'halljText';
      pic.append(...picture({ work, seen, colors })); say.append(pic, words);
      if (promised) { const p = make('p', 'hallj-offer'); p.append(icon('gift'), make('span', '', tr('hallGiftOffer'))); say.append(p); }

      const buttons = own.map(([provider, b]) => {
        const c = b.cloneNode(true); c.removeAttribute('id'); c.type = 'button'; c.className = `hallj-go ${provider}`; c.onclick = () => go(provider);
        for (const s of c.querySelectorAll('span')) s.textContent = s.textContent.trim().replace(/ (?=.* )/g, '\u00a0');     // on two lines, the name has the second
        return c;
      });
      const both = make('p', 'h-text hallj-both', tr('hallJoinBoth')); both.setAttribute('role', 'status');
      act.append(...buttons, both, button({ cls: 'hallj-later', text: tr('hallJoinLater') }, () => close('later')));
      card.append(say, act);

      const answered = show(kind, tr(name, { n: seen.length }), card); if (window.Guest) Guest.shown(kind);
      word = both; providers = buttons; sound.play('pop', 0.7);
      return answered;
    }

    // The present. Its sound is four rising notes, 0.2 s after it has begun
    // and 0.18 s apart (js/hall-sound.js): each thing comes with one
    // (css/hall-join.css).
    // kept: so many of them, the first ones, were kept for them while they were a guest (js/guest.js).
    function gift(items, { kept = 0, fruits = 0, use = '', go: leads = false } = {}) {
      const got = (items || []).filter(i => i && i.key);
      if (!got.length && !fruits) { if (!shown && join.onClose) join.onClose(); return Promise.resolve(null); }
      const onlyKept = kept > 0 && got.length <= kept, all = got.length + (fruits ? 1 : 0), step = Math.min(1, 4 / all);       // step: however many they are, they come while the sound does
      const list = make('ul', 'hallj-got'), card = make('div', 'hallj-card'), told = got.length ? tr(onlyKept ? 'hallGiftTextOnlyKept' : kept ? 'hallGiftTextKept' : 'hallGiftText') : use, words = make('p', 'h-text hallj-text', told); words.id = 'halljText';
      got.forEach(({ key, qty }, i) => {
        // Something this page has not heard of yet is still a present.
        const known = window.hallItem(key), li = make('li'); li.style.setProperty('--i', i * step); if (known) li.dataset.slot = known.slot;
        li.append(known ? item(key, 76) : icon('gift'), make('span', 'hallj-name', window.hallItemName(key)));
        if (qty > 1) li.append(make('span', 'h-badge', `×${qty}`));
        list.append(li);
      });
      if (fruits) {
        const li = make('li'); li.style.setProperty('--i', got.length * step); li.dataset.slot = 'fruit'; li.append(icon('fruit'), make('span', 'hallj-name', tr('gardenFruit')), make('span', 'h-badge', `×${fruits}`)); list.append(li);
        if (got.length) words.append(make('span', 'hallj-use', use));
      }
      list.dataset.n = all > 5 ? 'many' : all;
      const ends = make('div', 'hallj-ends'); ends.append(button({ cls: 'h-btn main hallj-ok', text: tr(got.length ? 'hallGiftOk' : 'fruitGiftOk') }, () => { sound.play('pop'); close(); }));
      if (fruits && leads) ends.append(button({ cls: 'h-btn hallj-ok', icon: 'home', text: tr('fruitGiftGo') }, () => { sound.play('pop'); close('atelier'); }));
      card.append(list, words, ends);
      word = null; providers = [];
      const answered = show('gift', got.length ? onlyKept && !fruits ? tr(got.length > 1 ? 'itemKeptGotMany' : 'itemKeptGot', { n: got.length }) : tr('hallGiftTitle') : tr('fruitGiftTitle', { n: fruits }), card);
      sound.play('gift');
      return answered;
    }
    return join;
  }
})(window.Hall);
