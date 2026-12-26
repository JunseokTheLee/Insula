// Hall.activity — my activity (나의 활동, 2026-12-27), the visitor's side of it:
// one quiet line in the menu, a card that says what it is, and the card with the
// picture fruits when I have grown. What counts, and for how much, is the
// database's business (js/hall-activity-data.js). Needs i18n, common.js, auth.js,
// hall-core.js, hall-viewer.js (Hall.ui), hall-activity-data.js. Styles:
// css/hall-activity.css and the menu's sheet (.hallp, css/hall-panels.css). Made
// and used by js/hall.js only.
//
// Hall.activity.create(h) -> activity
//   h: { mount, sound, settings, actors, anyOpen, cover, uncover, calm, member, arranging,
//        ready()   nothing else is going on (being shown around, eating, at a door, choosing a feeling, being waved to)
//        gazing()  the picture before me, or null
//        doing()   what I am at, of what may count and says nothing itself when it is over: a watering can, a game, my cat }
//   activity.arrived(is)     false: I am here, as a member, and what is known of my activity is read; true: everything that comes up on
//                            arriving has been up (js/hall.js, arrive) · activity.leave()   somebody else, or signed out
//   activity.row(open)       the line for the menu, or null (a guest, switched off, not known); it keeps itself up to date
//   activity.stir()          something that may count has just been done (a flower, a present, a picture's colours)
//   activity.about()         what it is, in a few words
//   activity.update()        every frame: whether this is the moment for the fruits
//   activity.resting         a card has just gone away: whatever else comes by itself waits a little (act, js/hall.js)
//   activity.isOpen · activity.close()
//
// WHAT IT MUST NEVER BECOME: a list of things to do, how many are left today, a
// tick, a bar that fills, a ranking, somebody else's level, days in a row, a
// push, a word that hurries. Looking at the pictures is what the hall is for.
"use strict";
(function (H) {
  H.activity = { create };
  const { make, icon, button, dialog, endDialog, still } = H.ui;
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const PICTURES = 6;               // so many levels have a picture and a name of their own; after that the last one, and a number
  const APART = 20000, FIRST = 6000;              // ms between any card and the one with the fruits; and after all that comes up on arriving
  const REST = 7000;                // ms after it in which nothing else comes up by itself
  const PAUSE = 1.6, HANDS = 3000;  // s: I stand still, and not only for a moment; ms: and have touched nothing, nor been busy with anything
  const LATEST = 90000;             // ms after coming in at which arriving is over whatever has become of it
  const AGAIN = 60000;              // ms until what could not be read is asked for once more

  const picture = level => `lv${Math.max(1, Math.min(PICTURES, level))}`;
  const name = level => (level > PICTURES ? tr('activityLevelMore', { n: level }) : tr(`activityLevel${Math.max(1, level)}`));

  function create(h) {
    const D = H.activityData, { mount, sound, settings, actors } = h, now = () => performance.now();
    const on = () => D.on(settings) && h.member();
    let state = null, turn = 0, rowNow = null, came = false, last = 0, rest = 0, asking = false, news = null, told = 0, owed = 0, since = 0, busy = 0, asked = 0;       // news: { level, fruits }: they are mine already, and no card has said so; told: for that level one has; owed: and the database has not heard of it; busy: when I last did something

    // ---------- the card ----------
    const el = make('section', 'hallp hallac'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2'), body = make('div', 'hallp-body');
    el.hidden = true; el.tabIndex = -1; title.id = 'hallacTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
    head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); mount.append(el);
    let shown = false, timer = 0;
    function show(kind, heading, ...parts) {
      if (shown) endDialog(el); shown = true; clearTimeout(timer); el.dataset.kind = kind; title.textContent = heading; body.replaceChildren(...parts);
      el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); dialog(el, { onEscape: () => close() });
    }
    function close() {
      if (!shown) return; shown = false; if (el.dataset.kind === 'gift') rest = now() + REST;
      el.classList.remove('on'); endDialog(el); timer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); h.uncover();
    }
    // A press beside the sheet closes it: begun and ended there.
    let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });

    const badge = level => { const b = make('span', 'hallac-pic'); b.append(icon(picture(level))); return b; };
    const until = () => (state.gives ? tr('activityNext', { n: state.next }) : '');       // (the site may give no fruits for it)
    function about() {
      if (!state || h.anyOpen()) return; h.cover();
      const me1 = make('div', 'h-card hallac-me'), words = make('div'); words.append(make('strong', '', name(state.level)), make('span', '', until())); me1.append(badge(state.level), words);
      // Moments, not tasks: names side by side, in no order, with nothing to count and nothing to tick.
      const list = make('ul', 'hallac-list'), garden = settings.gardenEnabled === true, cats = !!(H.catData && H.catData.has(settings));
      for (const [pic, key, is] of [['picture', 'activityLook', true], ['can', 'activityGarden', garden], ['puzzle', 'activityGame', settings.miniGamesEnabled !== false], ['cat', 'activityCat', cats], ['flower', 'activityFlower', true], ['gift', 'activityGive', !!(H.presents && H.presents(settings))]])
        if (is) { const li = make('li'); li.append(icon(pic), make('span', '', tr(key))); list.append(li); }
      show('about', tr('activityTitle'), me1, make('p', 'h-text hallac-text', state.gives ? tr('activityText', { n: state.gives }) : ''), list, make('p', 'hallac-note', tr('activityNote')), button({ cls: 'h-btn main hallac-ok', text: tr('activityOk') }, () => { sound.play('pop'); close(); }));
    }
    function gift(r) {
      h.cover(); const pics = make('div', 'hallac-got'), fruit = make('span', 'hallac-fruit'); fruit.append(icon('fruit'), make('span', 'h-badge', `×${r.fruits}`)); fruit.setAttribute('role', 'img'); fruit.setAttribute('aria-label', tr('activityFruits', { n: r.fruits }));
      pics.append(badge(r.level), fruit); const line = make('p', 'h-text hallac-text', tr('activityGiftText', { n: r.fruits }));
      show('gift', tr('activityGiftTitle'), pics, make('strong', 'hallac-name', name(r.level)), line, button({ cls: 'h-btn main hallac-ok', text: tr('hallPresentThanks') }, () => { sound.play('pop'); close(); })); sound.play('gift');
    }

    // ---------- the line in the menu ----------
    function write() {
      if (!rowNow || !rowNow.b.isConnected || !state) return; const { b, pic, words } = rowNow;
      const line = tr('activityLine', { level: name(state.level) }), then = until(); pic.replaceChildren(icon(picture(state.level))); words.replaceChildren(make('strong', '', line), make('small', '', then)); b.setAttribute('aria-label', [line, then].filter(Boolean).join(', '));
    }
    function row(open) {
      if (!on() || !state) { look(); return null; }
      const b = make('button', 'hallac-row'), pic = make('span', 'hallac-dot'), words = make('span', 'hallac-words'); b.type = 'button'; b.append(pic, words); b.onclick = open; rowNow = { b, pic, words };
      queueMicrotask(write); look(true); return b;
    }

    // ---------- what is known ----------
    // The fruits are mine as soon as the database says so, and the number at the top with them; the card comes when it is welcome.
    function learn(r) {
      state = { level: r.level, next: r.need - r.into, gives: r.gives };
      if (r.news && r.news.level > told) { if (!news || news.level !== r.news.level) { if (r.fruits != null && H.fruits) H.fruits.set(r.fruits); } news = r.news.fruits > 0 ? { ...r.news } : null; }
      write();
    }
    async function look(anew = false) { if (!on()) return; const t = turn, id = me.id, r = await D.mine(anew); if (t === turn && id === me.id && r.ok) learn(r); }
    D.onNews = r => { if (on() && r.ok) learn(r); };
    // I stand somewhere, or sit on a bench, with nothing before me and nothing in my hands.
    function moment() {
      const m = actors.me; return (came || (since && now() - since > LATEST)) && h.ready() && !h.anyOpen() && !h.arranging() && !document.hidden && !document.querySelector('.modal-overlay.open') && now() - last > APART && now() - busy > HANDS
        && !m.walking && !m.hop && !m.petting && m.still > PAUSE && (!!m.seat || !h.gazing());
    }
    // Something that may count has been done. What the database has not heard goes first, or the next news would tell of the same fruits.
    function stir() {
      if (!state) { if (came && now() - asked > AGAIN) { asked = now(); look(); } return; }
      if (owed) seen(owed); D.stir();
    }
    function seen(level) { const t = turn; owed = 0; D.seen(level).then(r => { if (!r.ok && t === turn && D.on(settings)) owed = Math.max(owed, level); }); }
    // Turning the camera, or about to press something: no moment for a card, though my doll stands still.
    const touched = e => { if (e.type !== 'pointermove' || e.buttons) busy = now(); };
    for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown']) addEventListener(kind, touched, { capture: true, passive: true });
    let was = null;
    function update() {
      const at = h.doing(); if (at !== was) { was = at; if (at !== 'can' && at !== 'game') stir(); }       // (when it is over, not as it begins)
      if (!h.ready()) busy = now();
      if (h.anyOpen()) { last = now(); return; } if (!news || asking || !on() || !moment()) return;
      // In turn with whatever else waits for a quiet moment, and only if it is one still.
      const t = turn; asking = true; h.calm().then(() => { asking = false; if (t !== turn || !news || !moment()) return; const n = news; news = null; told = n.level; gift(n); seen(n.level); });
    }
    const activity = {
      get isOpen() { return shown; }, get resting() { return now() < rest; }, close, row, about, update, stir,
      arrived(is) { came = is; if (!is) since = asked = now(); else last = Math.max(last, now() - APART + FIRST); if (!is || !state) look(); },
      leave() { turn++; state = null; news = null; told = owed = since = 0; came = false; if (rowNow) { rowNow.b.remove(); rowNow = null; } if (shown) close(); rest = 0; },
    };
    return activity;
  }
})(window.Hall);
