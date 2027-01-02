// Hall.panels — the hall's menu with its list of rooms, the bags with my
// snacks and the cat's treats, the word on how to get around, and the snack
// picker (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-viewer.js (Hall.ui). Styles: css/hall-panels.css (.hallp).
//
// Hall.panels.create({ mount, sound }) -> panels     one panel is open at a time
//   panels.menu({ rooms, current, count, signedIn, gift, flowers, items, ready,
//                 cat, onCat(), onVillage(), onShop(kind), onRoom(id), onCloset(), onBag(slot), onSignIn(kind), onHelp(), onStory(), onPeople() })
//        onCat: to the cat I have made friends with, or am going to (js/hall-cat-life.js); null while there are none. cat: that Cat, or null
//        activity(chosen): the line about what I have done here (js/hall-activity.js), or null; chosen(go) => what a press on it does
//        onPeople: for an admin, who is here; else null · onVillage: to other people's ateliers; null while there is no village
//        onShop: to one of the shops, 'goods' | 'furniture' (js/hall-shops.js); null while there are none. On the second is written how much lies in the basket
//        onShown: on => Promise<{ ok, on }>, whether I am on other people's photos (js/hall-photo-data.js, shown); null while nobody is
//        monster: a line of its own, ready made (js/hall-monster-ui.js), or null · onGuests: the same for whether guests see me, and I see them (js/hall-together.js, shown); null while there are none to see
//        rooms: [Room]; current: id of the room we are in; count: people in it;
//        flowers: how many my artworks have been given in all (null: not an artist, or signed out);
//        items: Map<key, qty> of what I have; ready: it could be read;
//        gift: a guest may be promised the welcome present (said above the button to sign in);
//        onSignIn: 'hello' that button, 'snack' | 'cat' a bag, which a guest sees with a lock on it —
//        as long as there is a game to fill it (Hall.ui.games)
//   panels.bag({ slot, items, ready, line }) => Promise<key | null>    what I have of one kind, 'snack' or
//                                       'cat', to pick one from, and how to come by more; null when
//                                       dismissed
//   panels.help()                       how to walk, look, sit, share, take on colours: for fingers
//                                       on a touch screen, for the keyboard and mouse elsewhere
//   panels.pickSnack({ items, title, slot }) => Promise<key | null>    items: Map<key, qty>; the
//                                       snacks I have, with their numbers (slot 'cat': the treats for
//                                       the cat instead); null when dismissed. Answers at once when
//                                       there is only one kind.
//   panels.ways([{ id, icon, text, note, was }]) => Promise<id | null>    where to, out of an atelier: a big button for
//                                       each, note: where that is, in small letters; the one with `was`, else the first, stands
//                                       out and has the focus; null when dismissed
//   panels.people({ find, go, guests })    everybody in the hall, with photo, name and the room they are in; for admins only.
//                                       find(quick) => Promise<[{ id, room, place, here }]>, me first; quick: what is known at once ·
//                                       guests(): how many are here without having signed in; no more than that is known of them
//                                       (room: its id, or null: in none of those one can look into; place: its name, or '') ·
//                                       go(id, room): one of them has been pressed, and the panel is gone · panels.recount()  somebody
//                                       has come or gone: look again if it is open
//   panels.close() · panels.isOpen
//   panels.onClose = () => {}   whenever a panel goes away (not when another one takes its place);
//                               when it goes because something was chosen, before that choice's own
//                               callback runs
//
// All three are the same cloud-edged sheet: at the bottom of an upright
// screen, in the middle of a wide one. The rooms hang in it as door plates,
// each with its artist's photo.
"use strict";
(function (H) {
  const { make, icon, button, face, item, still } = H.ui;
  H.panels = { create };

  const FADE = 220;                                       // as in css/hall-panels.css (.hallp)
  const PLATES = ['butter', 'pink', 'mint', 'blue', 'lilac'], BAGS = ['snack', 'cat'];

  function create({ mount, sound }) {
    const t = key => escapeHtml(tr(key));
    const el = make('section', 'hallp'); el.hidden = true; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallpTitle');
    el.innerHTML = `
      <div class="h-sheet hallp-sheet">
        <header class="hallp-head"><h2 id="hallpTitle"></h2><button type="button" class="h-round hallp-x" aria-label="${t('hallClose')}"><span class="hi hi-close" aria-hidden="true"></span></button></header>
        <div class="hallp-body"></div>
      </div>`;
    mount.append(el);
    const sheet = el.querySelector('.hallp-sheet'), title = el.querySelector('#hallpTitle'), body = el.querySelector('.hallp-body');
    let refill = null, shown = false, answer = null, hideTimer = 0, settings = {};
    getSiteSettings().then(s => { settings = s; });

    const panels = { onClose: null, get isOpen() { return shown; }, menu, bag, help, people, recount, pickSnack, ways, close };

    // ---------- opening and closing ----------
    function show(kind, name, ...content) {
      if (shown) { const tell = leave(); if (tell) tell(null); }       // one panel at a time
      shown = true; clearTimeout(hideTimer);
      title.textContent = name; body.textContent = ''; body.append(...content); el.dataset.kind = kind;
      el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on');       // a hidden box keeps its old scroll position
      H.ui.dialog(el, { onEscape: close });
    }
    function leave() {
      shown = false; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); refill = null;
      const tell = answer; answer = null; return tell;
    }
    function close(value = null) {
      if (!shown) return;
      const tell = leave();
      if (panels.onClose) panels.onClose();
      if (tell) tell(value);
    }
    el.querySelector('.hallp-x').onclick = () => close();
    // A press beside the sheet closes it — begun and ended there, so that a
    // scroll that slips off the sheet does not.
    let pressed = false;
    el.addEventListener('pointerdown', e => { pressed = e.target === el; });
    el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    const chosen = go => () => { sound.play('pop'); close(); if (go) go(); };

    // ---------- the menu ----------
    function menu({ rooms, current, count = 1, signedIn, gift, flowers, items, ready, onRoom, onCloset, onBag, onSignIn, onHelp, onStory = null, onPeople = null, onVillage = null, onShop = null, cat = null, onCat = null, activity = null, onPhotos = null, onDraw = null, onShown = null, onGuests = null, onTips = null, monster = null }) {
      const here = rooms.find(r => r.id === current) || rooms[0], side = make('div', 'hallp-side'), main = make('div', 'hallp-main');

      const place = make('div', 'h-card hallp-here'), words = make('div');
      words.append(make('small', '', tr('hallPanelHere')), make('strong', '', here.title));
      const people = make('span', 'hallp-people'); people.append(icon('people'), make('span', '', count > 1 ? tr('hallPanelTogether', { n: count }) : tr('hallPanelAlone'))); words.append(people);
      // A narrow phone has no room for the number at the top: an admin gets to the list from here, too.
      if (onPeople) words.append(button({ cls: 'h-btn small blue', icon: 'people', text: tr('hallWhoOpen') }, chosen(onPeople)));
      place.append(portraitOf(here), words); side.append(place);

      if (!signedIn) {
        const box = make('div', 'hallp-join'); box.append(make('p', 'h-text', tr(gift ? 'hallGiftOffer' : 'hallNeedSignIn')), button({ cls: 'h-btn main', icon: 'login', text: tr('hallPanelSignIn') }, chosen(() => onSignIn('hello'))));
        side.append(box);
      }
      if (typeof flowers === 'number') {
        const f = make('div', 'hallp-flowers'); f.append(icon('flower'), make('span', '', tr('hallPanelFlowers')), make('strong', '', tr('hallPanelFlowersN', { n: flowers.toLocaleString() }))); side.append(f);
      }
      const doing = make('div', 'hallp-doing'); if (onVillage) doing.append(button({ cls: 'h-btn hallp-village', icon: 'home', text: tr('villageTitle') }, chosen(onVillage)));
      const shops = onShop && make('div', 'hallp-shops'); if (shops) doing.append(shops);
      if (shops) for (const kind of H.shopsPlan.KINDS) {
        const n = kind === 'furniture' && H.basket ? H.basket.count() : 0, name = H.shopsPlan.say(H.shopsPlan.place(kind).name), b = button({ cls: 'h-btn hallp-shop', icon: kind === 'goods' ? 'shop' : 'shop-mint', text: name, label: n ? tr('shopsMenuBasket', { name, n }) : name }, chosen(() => onShop(kind)));
        b.dataset.shop = kind; if (n) { const many = make('span', 'h-badge'); many.append(icon('basket'), String(n)); b.append(many); } shops.append(b);
      }
      if (onCat) doing.append(friend(cat, chosen(onCat)));
      if (signedIn || H.ui.games(settings)) for (const slot of BAGS) if (slot !== 'cat' || settings.hallCatEnabled !== false || (H.catData && H.catData.has(settings))) doing.append(signedIn ? bagOf(slot, ready ? items : null, chosen(() => onBag(slot))) : lockedBag(slot, chosen(() => onSignIn(slot))));
      if (onPhotos) doing.append(button({ cls: 'h-btn hallp-photos', icon: 'camera', text: tr('photoBook') }, chosen(onPhotos)));
      if (onDraw) doing.append(button({ cls: 'h-btn hallp-draw pink', icon: 'palette', text: tr('drawMenu') }, chosen(onDraw)));
      if (onShown) doing.append(toggle('photoShown', 'people', onShown));
      if (onGuests) doing.append(toggle('guestsShown', 'sprout', onGuests, tr('guestsShownNote'))); if (monster) doing.append(monster);
      doing.append(button({ cls: 'h-btn hallp-dress', icon: 'hanger', text: tr('hallClosetTitle') }, chosen(onCloset)), button({ cls: 'h-btn hallp-how', icon: 'help', text: tr('hallHelp') }, chosen(onHelp)));
      if (onTips) doing.append(button({ cls: 'h-btn hallp-tips', icon: 'sparkle', text: tr('tipsMenu') }, chosen(onTips)));       // what one can do here (js/hall-tips.js)
      if (onStory) doing.append(button({ cls: 'h-btn hallp-story', icon: 'heart', text: tr('hallStoryName') }, chosen(onStory)));       // what this place is, once more (js/hall-guide.js)
      side.append(doing); const mine = activity && activity(chosen); if (mine) side.append(mine); H.ui.sheet(el);

      const h = make('h3', '', tr('hallPanelRooms')); h.append(make('span', 'h-badge', String(rooms.length)));
      const plates = make('div', 'hallp-rooms'); let n = 0;
      for (const r of rooms) plates.append(plate(r, r.id === here.id, r.kind === 'artist' ? PLATES[n++ % PLATES.length] : r.kind === 'atelier' ? 'butter' : 'milk', chosen(() => onRoom(r.id))));
      main.append(h, plates);

      const away = make('nav', 'hallp-away'); away.setAttribute('aria-label', 'Weavo');
      away.append(link(`/${CURRENT_LANG}/`, 'home', 'hallPanelHome'), link(`/${CURRENT_LANG}/artworks`, 'gallery', 'hallPanelArtworks'));
      show('menu', tr('hallMenu'), side, main, away);
    }
    // A switch: whether I may be on the photos other people take, or be seen by guests. note: what it does, for the pointer and for being read out.
    function toggle(name, picture, ask, note = '') {
      const says = make('span', 'h-badge'), b = button({ cls: 'h-btn hallp-shown', icon: picture, text: tr(name) }, async () => {
        if (on === null || b.getAttribute('aria-busy')) return; sound.play('pop'); b.setAttribute('aria-busy', 'true'); const r = await ask(!on); b.removeAttribute('aria-busy'); if (r.ok) set(r.on); else toast(tr('photoShownFailed'));
      });
      let on = null; const set = v => { on = v; b.setAttribute('aria-checked', String(v)); says.textContent = tr(v ? 'photoShownOn' : 'photoShownOff'); }; b.setAttribute('role', 'switch'); if (note) b.title = note; b.setAttribute('aria-checked', 'false'); says.textContent = '…'; says.setAttribute('aria-hidden', 'true'); b.append(says);
      ask(null).then(r => { if (r.ok) set(r.on); else b.remove(); }); return b;
    }
    // My cat by its name and face; one I am still making friends with, or none yet: the way to it.
    function friend(cat, go) {
      const P = H.catPlan, b = button({ cls: 'h-btn hallp-friend', icon: cat ? null : 'cat', text: cat && cat.mine && cat.name ? P.say(P.name(cat.name)) : tr(cat ? 'catLifeMenuFind' : 'catLifeMenu') }, go);
      if (cat) b.prepend(H.catBody && H.catBody.picture ? H.catBody.picture(cat.kind, 96, cat.wear) : icon('cat')); return b;
    }
    // The button of a bag: the first thing in it, what it is, how many there are. items null: nobody knows.
    const bagName = slot => tr(slot === 'cat' ? 'hallBagCat' : 'hallBagSnack');
    function bagOf(slot, items, go) {
      const mine = items ? owned(slot, items) : [], n = mine.reduce((sum, i) => sum + items.get(i.key), 0), name = bagName(slot);
      const b = button({ cls: 'h-btn hallp-bag', text: name, label: items ? tr('hallPanelSnack', { name, n }) : name }, go);
      b.dataset.slot = slot; b.prepend(mine.length ? item(mine[0].key, 40) : icon(slot === 'cat' ? 'cat' : 'cookie')); if (items) b.append(make('span', 'h-badge', `×${n}`));
      return b;
    }
    // A guest's: as bright as anybody's, for it does open — to the way of getting something into it.
    function lockedBag(slot, go) {
      const name = bagName(slot), b = button({ cls: 'h-btn hallp-bag shut', icon: slot === 'cat' ? 'cat' : 'cookie', text: name, label: `${name}, ${tr('hallLocked')}` }, go);
      b.dataset.slot = slot; b.append(icon('lock')); return b;
    }
    const portraitOf = r => { if (r.artist) return face(r.artist.name, r.artist.avatar); const s = make('span', 'hallu-face hallp-hall'); s.append(icon(r.village ? 'village' : r.kind === 'garden' ? 'sprout' : r.kind === 'atelier' ? 'home' : 'gallery')); return s; };
    // A room's door plate. What is written on it is the artist's name; what is
    // read out is the whole of it.
    function plate(r, current, colour, go) {
      const works = r.village ? tr('lotRoom') : r.kind === 'garden' ? tr('gardenRoom') : r.kind === 'atelier' ? tr('atelierPlate') : r.kind === 'gallery' ? tr('drawGalleryPlate') : tr('hallPanelWorks', { n: r.works.length }), b = make('button', `hallp-plate ${colour}`); b.type = 'button';
      b.append(portraitOf(r), make('span', 'hallp-name', r.artist ? r.artist.name : r.title), make('small', '', works));
      b.setAttribute('aria-label', [r.title, works].join(', '));
      if (current) { b.setAttribute('aria-current', 'true'); b.append(make('span', 'h-badge', tr('hallPanelHereShort'))); }
      b.onclick = go; return b;
    }
    function link(href, picture, name) { const a = make('a', 'h-btn soft'); a.href = href; a.append(icon(picture), make('span', '', tr(name))); return a; }

    // ---------- how to get around ----------
    function help({ garden = false, atelier = false, village = false, drawing = false, onGuide = null } = {}) {
      const keys = matchMedia('(hover: hover) and (pointer: fine)').matches, way = key => tr(key + (keys ? 'Keys' : 'Touch'));
      const list = make('ul', 'hallp-help');
      const say = (picture, colour, name, text) => {
        const li = make('li'), pic = make('span', `hallp-pic ${colour}`), words = make('div'), p = make('p', 'h-text'); pic.append(icon(picture));
        // [W] in a sentence is a key on the keyboard
        for (const bit of text.split(/(\[[^\]]+\])/)) if (bit) p.append(/^\[.+\]$/.test(bit) ? make('kbd', '', bit.slice(1, -1)) : bit);
        words.append(make('h3', '', tr(name)), p); li.append(pic, words); list.append(li);
      };
      say('walk', 'butter', 'hallHelpWalk', way('hallHelpWalk'));
      say('look', 'blue', 'hallHelpLook', way('hallHelpLook'));
      say('picture', 'pink', 'hallHelpPicture', tr('hallHelpPictureText'));
      say('drop', 'lilac', 'hallHelpColor', tr('hallHelpColorText'));
      const tend = settings.gardenTendEnabled === true, pots = settings.gardenPots === true && !!H.gardenPots;
      if (garden) say('sprout', 'mint', 'gardenHelp', tr('gardenHelpText') + (tend ? ` ${tr('gardenTendHelp')}` : '') + (pots ? ` ${tr('gardenPotHelp')}` : ''));
      if (garden && settings.gardenFruitEnabled === true) say('fruit', 'pink', 'gardenFruit', tr('gardenFruitHelp') + (H.fruits && H.fruits.near && H.presents(settings) ? ` ${tr('gardenFruitHelpNear')}` : '') + (tend || settings.gardenFruitRefill === true ? ` ${tr('gardenFruitHelpFeed')}` : ''));
      if (atelier) say('home', 'butter', 'atelierHelp', tr('atelierHelpText'));
      if (village) say('village', 'mint', 'lotHelp', tr('lotHelpText'));
      if (drawing) say('palette', 'pink', 'drawHelp', tr(village && settings.drawGallery === true ? 'drawHelpText' : 'drawHelpTextAlone'));
      if (settings.hallPatternEnabled !== false) say('hanger', 'pink', 'hallHelpSew', tr('hallHelpSewText'));
      say('sit', 'mint', 'hallHelpSit', tr('hallHelpSitText'));
      if (settings.hallShareEnabled !== false) say('cookie', 'butter', 'hallHelpShare', tr('hallHelpShareText'));
      if (H.namesShown && H.namesShown(settings)) say('wave', 'lilac', 'hallHelpGreet', tr('hallHelpGreetText'));
      if (H.hands && H.handsOn(settings)) say('hands', 'mint', 'hallHandsHelp', tr('hallHandsHelpText'));
      if (H.spot && H.spotOn(settings)) say('heart', 'pink', 'hallSpotHelp', tr('hallSpotHelpText'));
      if (H.feelingsOn && H.feelingsOn(settings) && H.feelTray) say('feel', 'butter', 'feelHelp', tr('feelHelpText'));
      if (H.dance && H.dance.on(settings) && H.feelTray && H.feelingsOn(settings)) say('dance', 'lilac', 'danceHelp', tr('danceHelpText'));
      if (H.jump && H.jump.on(settings)) say('walk', 'mint', 'jumpHelp', tr('jumpHelpText'));
      if (H.presents(settings)) say('gift', 'pink', 'hallHelpPresent', [tr('hallHelpPresentText'), settings.atelierGifts === true && settings.atelierEnabled === true && tr('atelierGiftHelp'), H.furnitureGifts && H.furnitureGifts(settings) && tr('giftFurnitureHelp')].filter(Boolean).join(' '));
      say('flower', 'pink', 'hallHelpFlower', tr('hallHelpFlowerText'));
      if (H.catData && H.catData.has(settings)) {
        say('cat', 'lilac', 'catWalkHelpCat', tr('catWalkHelpCatText') + (settings.catHungrySteps > 0 ? ` ${tr('catHungryHelp')}` : '')); if (H.catWalk && H.catData.walks(settings)) say('walk', 'butter', 'catWalkHelp', tr('catWalkHelpText'));
      } else if (settings.hallCatEnabled !== false) say('cat', 'lilac', 'hallHelpCat', tr('hallHelpCatText'));
      say('door', 'blue', 'hallHelpDoor', tr('hallHelpDoorText'));
      // Being shown around once more, by doing it (js/hall-guide.js).
      const again = make('div', 'hallp-again');
      if (onGuide) {
        again.append(button({ cls: 'h-btn blue', icon: 'walk', text: tr('hallGuideAgain') }, chosen(() => onGuide('hall'))));
        if (garden) again.append(button({ cls: 'h-btn mint', icon: 'sprout', text: tr('hallGuideAgainGarden') }, chosen(() => onGuide('garden'))));
      }
      show('help', tr('hallHelp'), ...(onGuide ? [again] : []), list, button({ cls: 'h-btn main hallp-done', icon: 'check', text: tr('hallHelpDone') }, () => close()));
    }

    // ---------- who is here, for admins ----------
    // Nobody sees names in the hall; whoever looks after the site may (the owner's decision, 2026-12-25; the privacy page says so).
    const known = new Map();
    function people({ find, go = null, guests = () => 0 }) {
      const list = make('ul', 'hallp-who'), note = make('p', 'h-text hallp-whonote', tr('hallWhoNote')); let was = '', timer = 0, busy = false, again = false, down = null;
      const passers = make('p', 'h-text hallp-guests'), tell = () => { const n = guests(); passers.hidden = !n; if (n) passers.textContent = tr(n === 1 ? 'hallWhoGuest' : 'hallWhoGuests', { n }); }; tell();
      // A row does not change under the finger that is on it.
      list.onpointerdown = () => { let up; const own = down = new Promise(r => { up = r; }); const end = () => { for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, end, true); setTimeout(() => { if (down === own) down = null; up(); }, 60); }; for (const k of ['pointerup', 'pointercancel']) addEventListener(k, end, true); };
      const draw = async all => {
        tell(); if (!all.length) return;                         // the line went down while I was looking: what is there stays
        const miss = all.map(p => p.id).filter(id => !known.has(id));
        const got = miss.length ? await H.data.people(miss) : []; if (refill !== look) return;
        if (!got) { if (!list.children.length) list.replaceChildren(make('li', 'hallp-whofail', tr('hallWhoFail'))); return; }
        for (const p of got) known.set(p.id, p);
        title.textContent = tr('hallWhoTitle', { n: all.length });
        const now = JSON.stringify(all); if (now === was) return; while (down) { await down; if (refill !== look) return; } was = now;       // the same again keeps the place of whoever reads it
        const held = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
        list.replaceChildren(...all.map(({ id, room, place, here }, i) => {
          // Pressed, it takes me to them; where they are has to be known for that.
          const p = known.get(id) || { id, name: '', avatar: '', bio: '', type: '' }, li = make('li'), me = !i, can = !!go && !me, a = make(can ? 'button' : 'div', 'hallp-man'), words = make('span', 'hallp-words'), name = make('strong', '', p.name || tr('hallWhoNoName'));
          const tags = make('span', 'hallp-whotags'); if (me) tags.append(make('span', 'h-badge', tr('hallWhoMe')));
          if (p.type === 'artist' || p.type === 'member') tags.append(make('span', `h-badge ${p.type}`, tr(p.type === 'artist' ? 'memberTypeArtist' : 'memberTypeMember'))); if (p.admin) tags.append(make('span', 'h-badge admin', tr('adminRoleAdmin')));
          const where = make('span', `hallp-where${here ? ' here' : ''}`); where.append(icon(place === '' ? 'walk' : 'door'), make('span', '', place === null ? tr('hallWhoSeek') : place || tr('hallWhoAway')));
          words.append(name, tags, where); if (p.bio) words.append(make('span', 'hallp-bio', p.bio)); a.append(face(p.name || '?', p.avatar), words); li.append(a);
          if (can) {
            const there = room != null; a.type = 'button'; a.dataset.id = id; words.append(make('span', 'sr-only', `. ${tr(there ? 'hallWhoGo' : 'hallWhoCannot')}`)); if (!there) a.setAttribute('aria-disabled', 'true');
            if (there) { const to = make('span', 'hallp-go'); to.append(icon('walk')); a.append(to); }
            a.onclick = there ? chosen(() => go(id, room)) : () => toast(tr('hallWhoCannot'));
          }
          return li;
        }));
        if (held) { const all = [...list.querySelectorAll('button')], b = all.find(k => k.dataset.id === held) || all[0] || title.closest('[role="dialog"]')?.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
      };
      // Again when somebody has come or gone, and now and then: from room to room they walk without a word.
      const look = async () => {
        if (busy) { again = true; return; } busy = true; clearTimeout(timer);
        try { if (!was) await draw(await find(true)); if (refill === look) await draw(await find(false)); } catch (e) { console.error('hall whereabouts error:', e); }
        busy = false; if (refill === look) { timer = setTimeout(look, again ? 3000 : 15000); again = false; }
      };
      show('people', tr('hallWhoTitle', { n: '…' }), passers, list, note); refill = look; look();
    }
    function recount() { if (refill) refill(); }

    // ---------- snacks, and the cat's treats ----------
    const owned = (slot, items) => window.HALL_ITEMS.filter(i => i.slot === slot && items.get(i.key) > 0);
    function tiles(slot, mine, items) {
      const grid = make('div', 'hallc-grid');
      for (const i of mine) {
        const n = items.get(i.key), name = window.hallItemName(i.key), b = button({ cls: 'h-tile', text: name, label: tr('hallPanelSnack', { name, n }) }, () => { sound.play('pop'); close(i.key); });
        b.dataset.slot = slot; b.prepend(item(i.key, 66)); b.append(make('span', 'h-badge', `×${n}`)); grid.append(b);
        // What it will do is known before it is chosen (js/hall-magic.js).
        const does = slot === 'snack' && H.magic && settings.hallTreatSeconds > 0 ? H.magic.tags(i.key) : []; if (does.length) { const box = make('span', 'hallp-does'); box.append(...does.map(d => make('span', '', d))); b.append(box); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}. ${does.join(', ')}`); }
      }
      return grid;
    }
    // One line on each of those here that not everybody knows. Below everything
    // else, for a press on a tile is the answer already.
    function about(mine) {
      const list = make('ul', 'hallp-about');
      for (const i of mine) { const text = window.hallItemNote ? window.hallItemNote(i.key) : ''; if (text) { const li = make('li'); li.append(make('strong', '', window.hallItemName(i.key)), make('span', '', text)); list.append(li); } }
      return list.children.length ? [list] : [];
    }
    // A picnic lunch is no snack: it is in no bag but in the workshop (Hall.workshopData, js/hall-picnic-plan.js), and pressing it spreads the mat: 'lunch'. Nothing at all while I have none.
    const packed = () => { const s = H.picnicPlan && H.picnicPlan.on(settings) && H.workshopData ? H.workshopData.state : null; return s && Number(s.lunch) > 0 ? Number(s.lunch) : 0; };
    function lunch(n) {
      const b = button({ cls: 'h-btn hallp-lunch', text: tr('picnicLunch'), label: tr('picnicLunchLabel', { n }) }, () => { sound.play('pop'); close(H.picnicPlan.LUNCH); }), words = b.lastElementChild;
      words.append(make('small', '', tr('picnicLunchText'))); b.prepend(H.workshopTable ? H.workshopTable.picture('lunch', 56) : icon('people')); b.append(make('span', 'h-badge', `×${n}`)); return b;
    }
    const asked = () => { H.ui.sheet(el); return new Promise(r => { answer = r; }); };
    function pickSnack({ items, title: question, slot = 'snack' }) {
      const mine = owned(slot, items); if (mine.length < 2) return Promise.resolve(mine.length ? mine[0].key : null);
      show('snack', question, tiles(slot, mine, items), ...about(mine)); return asked();
    }
    // The same tiles, looked at for their own sake: with a word on what a press does, and on where such things come from.
    // line: said instead, for the cat's: which cat it is going to be.
    function bag({ slot, items, ready = true, line = null }) {
      const cat = slot === 'cat', mine = ready ? owned(slot, items) : [], games = ready ? H.ui.games(settings) : null, parts = [];
      if (mine.length) parts.push(make('p', 'h-text hallp-note', line || tr(cat ? 'hallBagCatText' : 'hallBagSnackText')), tiles(slot, mine, items));
      else parts.push(make('p', 'hallc-none', tr(ready ? 'hallClosetNone' : 'hallClosetNotReady')));
      if (games) { const box = make('div', 'hallc-get'), words = make('div'); words.append(make('strong', '', tr(mine.length ? 'hallBagMore' : 'hallBagEarn')), make('span', 'h-text', tr('hallBagHow'))); box.append(icon('gift'), words, games); parts.push(box); }
      parts.push(...about(mine)); const n = cat || !ready ? 0 : packed(); if (n) parts.unshift(lunch(n));
      show('snack', tr(cat ? 'hallBagCat' : 'hallBagSnack'), ...parts); const said = asked();
      // (I may not have been near the workshop in this visit: then nobody has asked yet what lies there.)
      if (!cat && ready && !n && me.id && H.workshopData && !H.workshopData.state && H.picnicPlan && H.picnicPlan.on(settings)) { const first = body.firstChild; H.workshopData.load().then(() => { const k = packed(); if (k && shown && body.firstChild === first) body.prepend(lunch(k)); }, () => {}); }
      return said;
    }
    function ways(list) {
      const box = make('div', 'hallp-ways'), likely = list.find(w => w.was) || list[0]; let first = null;
      for (const w of list) {
        const b = button({ cls: `h-btn${w === likely ? ' main' : ''}`, icon: w.icon, text: w.text }, () => { sound.play('pop'); close(w.id); });
        b.dataset.way = w.id; if (w.note) b.lastElementChild.append(make('small', '', w.note)); if (w === likely) first = b; box.append(b);
      }
      show('ways', tr('atelierWhere'), box); first.focus({ preventScroll: true }); return asked();
    }

    return panels;
  }
})(window.Hall);
