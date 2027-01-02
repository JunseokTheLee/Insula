// /{lang}/hall — the exhibition hall page (2026-12-24): boots everything and
// joins it up. What each part does, and the functions it offers, is written
// at the top of its own file; the overview is in js/hall-core.js. Loaded last.
//
// Addresses: ?drawings opens my own drawings; ?room=<artist id | main-2> opens that room, ?artwork=<id> starts
// in front of that artwork (in whichever room it hangs), ?closet opens the
// wardrobe on arrival (where a game's reward sends its winner), ?letters shows
// the letters of invitation left in my atelier (where their notification leads).
//
// A guest may walk about freely. Signing in is asked for at the moment they
// want something that needs it (ask), and brings them back to where they were
// (window.signInReturn, js/auth.js), to do just that (arrive).
"use strict";
(function (H) {
  const { clamp, forward } = H.util;
  const $ = id => document.getElementById(id);
  const root = $('hall'); if (!root) return;
  const params = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SOAK_AFTER = 1.4;           // seconds in front of a picture before its colours soak in
  const FLIGHT = 1100;              // ms the colours are on their way
  const PER_PICTURE = 2;            // colours a picture gives; the body keeps H.MAX_COLORS, the newest last
  const SHARE_RANGE = 1.9;          // "the person beside me"
  const TELL_RANGE = 2.6;           // whom I say something kind to (js/hall-feelings.js)
  const COMPANY_RANGE = 2.3;        // somebody coming up to the bench I eat on
  const DOOR_RANGE = 0.95;
  const CAT_RANGE = 1.5, CAT_HEARD = 6;          // near enough to feed it; its miaow and purr carry this far
  const CAT_STOP = 0.85, PET_STOP = 0.62;        // how near I go to it with a treat, and to stroke it

  let THREE, settings, world, actors, flowers, cats, sound, net, viewer, closet, panels, join, garden;
  let folk = null;                  // the people who live here (js/hall-folk.js)
  let atelier = { on: false, isOpen: false, busy: false, arranging: false, covers: false, here: null, withRooms: p => p, room: () => null, before: async () => false, knock: async () => false, enter() {}, leave() {}, update() {}, tap: () => false, offers: () => 0, heard() {}, met() {}, async lettersCame() {}, writeLetter() {}, hint: () => null, close() {} };      // until js/hall-atelier.js has put it there
  let lane = { tap: () => false, offer: () => false, enter() {}, gone() {}, update() {} };       // the houses along the garden's lane and the sign at its end (js/hall-garden-homes.js)
  let village = { on: false, isOpen: false, load: async () => {}, withRooms: p => p, room: () => null, before: async () => false, enter() {}, leave() {}, home: () => null, front: () => null, resume() {}, gone() {}, heard() {}, tap: () => false, offer: () => false, hint: () => null, update() {}, close() {} };       // the ateliers' village and my lot in it (js/hall-village.js)
  let pads = { isOpen: false, any: false, busy: false, enter() {}, leave() {}, tap: () => false, offer: () => false, hint: () => null, lead() {}, update() {}, close() {} };      // until js/hall-garden-pads.js has put them there
  let book = { isOpen: false, some: false, open: null, small: null, update() {}, close() {} };       // my photos (js/hall-photo-book.js)
  let parcel = { isOpen: false, open: async () => null, arrived: async () => null, close() {} };       // choosing a present, and finding one (js/hall-gift.js)
  let greet = null;                 // waving to one another, and the names seen then (js/hall-greet.js)
  let spot = { covers: false, isOpen: false, wants: () => false, offer: () => false, heard() {}, leave() {}, close() {} };       // two before one picture pick the place they love (js/hall-spot.js)
  let hands = { wire: null, with: null, wants: () => '', offer: () => false, heard() {}, through() {}, update() {}, drop() {}, leave() {} };       // walking hand in hand with somebody (js/hall-hands.js)
  let magic = null;                 // what a snack I have eaten is doing, in words and on a sticker (js/hall-magic.js)
  let dance = { start() {}, stop() {}, heard() {}, told() {}, wire: () => null, offer: () => 0, update() {}, leave() {}, on: null, busy: false, along: null };     // js/hall-dance.js, unless it is switched off
  let jump = { press: () => false, tap: () => false, heard() {}, hint: () => null, update() {}, byKeys: true };       // js/hall-jump.js, unless it is switched off
  let talk = { isOpen: false, along: null, keep: null, tap: () => false, press: () => false, offer: () => 0, update() {}, leave() {}, close() {} };       // talking with the people of the village (js/hall-folk-talk.js)
  let feel = null, tray = null;     // a bubble over my head, and choosing what it says (js/hall-feelings.js says who does what)
  let myYard = { on: false, arranging: false, draft: null, busy: false, wants: () => false, offer: () => 0, enter() {}, leave() {}, update() {}, tap: () => false, hint: () => null };       // decorating the yard before my house there (js/hall-yard.js)
  let water = { on: false, crowd: false, busy: false, isOpen: false, enter() {}, leave() {}, drop() {}, update() {}, wants: () => false, offer: () => 0, tap: () => false, heard() {}, hint: () => null, keep: () => null, close() {} };       // the water fight (js/hall-water.js)
  let monster = { on: false, crowd: false, busy: false, isOpen: false, loft: 0, enter() {}, leave() {}, drop() {}, another() {}, update() {}, wants: () => false, offer: () => 0, tap: () => false, hint: () => null, keep: () => null, close() {}, menu: () => null, greyFruit: () => false };       // the blot that eats colours (js/hall-monster.js)
  let blots = { on: false, busy: false, isOpen: false, loft: 0, enter() {}, leave() {}, drop() {}, another() {}, update() {}, wants: () => false, offer: () => 0, tap: () => false, hint: () => null, keep: () => null, close() {} };       // its small friends that stray about (js/hall-blots.js)
  let draw = { isOpen: false, covers: false, here: 0, gaze: null, withRooms: p => p, room: () => null, before: async () => false, enter() {}, leave() {}, update() {}, another() {}, refresh() {}, heard() {}, gather() {}, tap: () => false, wants: () => '', offer: () => 0, hint: () => null, step() {}, look() {}, flower() {}, resume() {}, book: null, close() {} };       // drawing one's own pictures, and the gallery in the village (js/hall-draw.js)
  const arranging = () => atelier.arranging || myYard.arranging || water.on || monster.on || blots.on;       // (in a water fight nothing else asks for anything either)
  let box = { on: false, stand: null, at: null, view: null, enter() {}, leave() {}, near: () => false, tap: () => false, drop() {}, update() {}, lively: false };      // the present box in an artist's room, and by the door of an atelier (js/hall-giftbox.js)
  let stay = { busy: false, arrived() {}, enter() {}, leave() {}, clear() {}, update() {} };       // the surprise boxes for spending a while here (js/hall-stay.js)
  let nose = { enter() {}, leave() {}, update() {} };       // my cat goes ahead to them (js/hall-cat-nose.js)
  let treasure = { busy: false, enter() {}, leave() {}, update() {} };       // little parcels only I can see (js/hall-treasure.js)
  // Cats to make friends with (js/hall-cat-plan.js): my cat and those of the others, our walks, and what is pressed and shown. Only while
  // the option is on (friends()); otherwise the hall's own cats are all there is, and what follows them below.
  let mates = { mine: null, here: [], c: undefined, busy: false, set() {}, others() {}, heard() {}, tapped() {}, enter() {}, leave() {}, update() {} };
  let walks = { on: false, isOpen: false, enter() {}, leave() {}, update() {}, seen() {}, close() {} };
  let activity = { isOpen: false, resting: false, row: () => null, about() {}, stir() {}, arrived() {}, leave() {}, update() {}, close() {} };       // what I do adds up, quietly (js/hall-activity.js)
  let tips = { on: false, isOpen: false, resting: false, open: null, arrived() {}, met() {}, saw() {}, watch() {}, leave() {}, update() {}, close() {} };       // one thing to try, once a day (js/hall-tips.js)
  let fetcher = { enter() {}, leave() {}, update() {} };          // js/hall-cat-fruits.js
  let pals = { enter() {}, leave() {}, update() {} };             // cats that play with one another (js/hall-cat-pals.js)
  let neighbours = { here: [], busy: false, enter() {}, leave() {}, update() {}, tap: () => false, offer: () => 0, near: () => null, keep: () => null, still: () => [] };       // cats of members who are not here (js/hall-neighbours.js)
  let workshop = { busy: false, isOpen: false, enter() {}, leave() {}, update() {}, tap: () => false, resume() {}, wants: () => false, offer: () => 0, keep: () => null, close() {} };       // the little workshop in the garden (js/hall-workshop.js)
  let shops = { busy: false, isOpen: false, enter() {}, leave() {}, update() {}, tap: () => false, resume() {}, wants: () => false, offer: () => 0, keep: () => null, close() {} };       // the two shops (js/hall-shops.js)
  let picnic = { here: [], busy: false, enter() {}, leave() {}, update() {}, open: () => false, wants: () => false, offer: () => 0, heard() {}, told() {}, wire: () => null, tells: () => false, on: () => false, along: null, keep: () => null };       // a mat on the grass, and who sits at it (js/hall-picnic.js)
  let favours = { on() {}, update() {} };                         // something small one of the village has asked me for: it notices by itself when it has been done (js/hall-folk-favours.js)
  let life = { on: false, isOpen: false, cat: null, load: async () => {}, enter() {}, leave() {}, tap: () => false, offer: () => 0, hint: () => null, chosen: null, by: null, called: '', unpick() {}, whom: () => null, bag() {}, resume() {}, update() {}, close() {} };
  const friends = () => !!H.catData && H.catData.has(settings);
  let guide = { on: false, start() {}, update() {}, told() {}, takes: () => false, newcomer() {} };       // until js/hall-guide.js has put it there
  let first = { on: false, update() {}, led: () => false };       // the first steps of a guest who touches nothing (js/hall-first.js)
  let rooms = [], byId = new Map(), all = [], room = null;      // all: with those of artists I have blocked
  const WEAR = H.WEAR || ['head', 'face', 'neck'];
  let mine = { signedIn: false, ready: false, look: { colors: [], head: 'sprout', face: null, neck: null }, items: new Map(), flowers: 0 };
  let flowerInfo = new Map(), totals = null;
  let moving = true;                // between rooms: nothing may start
  let doorArmed = false;
  let given = null, soakFor = 0;    // the picture before me that has given its colours: once for every time I come to it
  let eating = null, asked = new Set();
  let craving = null;               // a snack from the menu, to be eaten as soon as I sit: { key, tries }
  let wish = null;                  // what I am on my way to a cat for: { id, key (a treat, or null: to stroke it), tries }

  // ---------- going back ----------
  // An artist's room and whatever is open over the hall are screens of their
  // own, so the browser's Back (and the phone's gesture) leaves them one at a
  // time. Each entry carries a serial number: that tells Back from Forward,
  // which is undone — nothing of ours is kept ahead.
  // Stepping back by ourselves takes a moment. `target` is the entry to end up
  // on, reached one history.back() after another: Safari carries out only the
  // last of several called in a row. An entry added meanwhile would be skipped
  // along with the others, so it waits its turn in `later`.
  // Neither is one good that is added while I do nothing but walk at somebody's hand (towed): browsers pass over
  // all of ours then, out of the hall. The first since my last press is; the others wait there for the next press.
  let towed = false, pressed = true;
  for (const type of ['pointerup', 'keydown']) addEventListener(type, e => { if (e.key === 'Escape') return; pressed = true; if (target == null) while (later.length) later.shift()(); }, true);
  const screens = [], later = []; let target = null, serial = (history.state && history.state.hall) || 0, at = serial;
  addEventListener('popstate', e => {
    const to = (e.state && e.state.hall) || 0;
    if (target == null && to > at) target = at;                    // Forward
    at = to;
    const own = target != null;
    if (own) { if (to > target) { history.back(); return; } target = null; }
    // Several at once, when somebody held the Back button down and chose.
    let left = own; while (screens.length && screens[screens.length - 1].n > to) { left = true; screens.pop().back(screens.length > 0 && screens[screens.length - 1].n > to); }       // (told whether the one below it goes as well)
    if (own) { while (later.length) later.shift()(); syncUrl(); return; }
    if (left) { syncUrl(); return; }                               // (the entry may be older than the room I am in by now)
    // After a reload the entries are still there but their functions are not:
    // on to the first one that shows something else.
    const want = roomOf(new URLSearchParams(location.search));
    if (!want && soon) { soon.then(() => { const w = roomOf(new URLSearchParams(location.search)); if (w && w !== room && !moving) enter(w, { from: room.id }); }); return; }
    if (room && want && room.kind === 'atelier' && want.id === room.id && !leaving) askOut({ back: true });
    else if (room && want && want !== room) { const way = room.kind === 'atelier' ? wayOut() : null; enter(want, { from: room.id, ...(way && way.room === want && way.how) }); } else history.back();
  });
  function pushScreen(back) {
    if (target != null || (towed && !pressed) || (later.length && !pressed)) { later.push(() => pushScreen(back)); return; } pressed = false;
    try { history.pushState({ hall: ++serial }, '', location.href); screens.push({ n: serial, from: at, back }); at = serial; syncUrl(); } catch (e) { /* no history: Back leaves the page */ }
  }
  function popScreen() {
    if (later.length) { later.pop(); return; }
    const s = screens.pop(); if (!s) return;
    const waiting = target != null; target = s.from; if (!waiting) history.back();
  }
  // The room an address means: the one it names, or the one with that artwork in it. With both, the picture hangs (or,
  // in the garden, stands) somewhere besides its artist's room.
  function roomOf(q) {
    const art = q.get('artwork'), id = q.get('room') || (art ? null : q.get('monster') === '' ? 'village' : 'main'), named = id && (byId.get(id) || village.room(id) || (/^(village|gallery)/.test(id) ? null : garden && garden.room(id)) || atelier.room(id) || draw.room(id));
    return named || (art ? rooms.find(r => r.works.some(w => String(w.id) === art)) : null);
  }
  function roomUrl(id, artwork) {
    const q = new URLSearchParams(location.search), own = byId.get(id), away = !!artwork && !!own && !own.works.some(w => String(w.id) === String(artwork)); for (const k of ['artwork', 'room', 'closet', 'letters', ...(H.mock ? [] : ['monster', 'drawings'])]) q.delete(k);
    if (artwork) q.set('artwork', artwork); if (id && (away || (!artwork && id !== 'main'))) q.set('room', id);
    return location.pathname + (String(q) ? '?' + q : '');
  }
  // (With an atelier goes the place it is left for, so that a reload — iOS does one by itself — does not lose it.)
  function syncUrl() {
    const u = roomUrl(room && room.id), { den: had, ...rest } = history.state || {}, den = room && room.kind === 'atelier' && came ? came : null;
    if (location.pathname + location.search !== u || !!had !== !!den) try { history.replaceState(den ? { ...rest, den } : history.state && rest, '', u); } catch (e) { /* address stays */ }
  }

  // The large view, the wardrobe, the menu and the cards for a guest share one
  // step of Back, however many of them follow each other.
  let covered = false;
  const anyOpen = () => viewer.isOpen || closet.isOpen || panels.isOpen || join.isOpen || garden.isOpen || pads.isOpen || parcel.isOpen || atelier.isOpen || village.isOpen || life.isOpen || walks.isOpen || activity.isOpen || book.isOpen || spot.isOpen || talk.isOpen || workshop.isOpen || shops.isOpen || water.isOpen || monster.isOpen || blots.isOpen || draw.isOpen || tips.isOpen;
  const layers = () => [viewer, garden, closet, panels, join, pads, parcel, atelier, village, life, walks, activity, book, spot, talk, workshop, shops, water, monster, blots, draw, tips];
  // (own: that is the tip of the day itself)
  function cover(own = false) { if (!covered && own !== true) tips.saw(); if (tray) tray.close(); world.enabled = false; if (!covered) { covered = true; pushScreen(() => { covered = false; for (const p of layers()) if (p.isOpen) p.close(); }); } }
  function uncover() { setTimeout(() => { if (anyOpen()) return; world.enabled = true; if (covered) { covered = false; popScreen(); } }); }

  // ---------- small talk with the visitor ----------
  const hintText = $('hallHintText'), hintLine = $('hallHintLine'); let said = '', saidUntil = 0;
  function say(text, seconds = 3) { said = text; saidUntil = performance.now() + seconds * 1000; }
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  // A button that goes away takes the keyboard's place on the page with it: on to the title, which is always there.
  function hide(el, gone) { if (el.hidden === gone) return; if (gone && el.contains(document.activeElement)) $('hallTitle').focus({ preventScroll: true }); el.hidden = gone; }

  // ---------- a guest ----------
  let known = false;                // the sign-in check has answered: until then nobody is taken for a guest
  const guest = () => known && !me.id;
  // A new account becomes a member with a username and a country (js/auth.js has opened that form by itself).
  // Both are gone for a moment whenever the session is refreshed: once it was one, it stays one.
  const member = () => mine.signedIn && (mine.ready || (!!me.username && !!me.countryId));
  // Others can be seen, and see me. (A guest, too: js/hall-together.js, which knows what each of them is told. One of the others
  // of whom only the number of this visit is known can be spoken to with js/hall-feelings.js, and nothing else.)
  const inCompany = () => settings.hallShareEnabled !== false && (member() || !!H.together), passing = H.passing || (() => false);
  const gift = () => settings.hallWelcomeGift === true && settings.hallItemsEnabled !== false;       // the welcome present may be promised
  // What this browser remembers of a guest: the pictures seen large, and what has been suggested once and is not again.
  const NOTES = 'weavo.hall.guest'; let notes = {};
  function recall() {
    try { notes = JSON.parse(localStorage.getItem(NOTES)) || notes; } catch (e) { /* private mode: for this visit */ }
    const list = l => (Array.isArray(l) ? l.map(String) : []); return { seen: list(notes.seen), asked: list(notes.asked) };
  }
  function note(what, value) { const n = recall(); if (n[what].includes(String(value))) return; n[what].push(String(value)); notes = n; try { localStorage.setItem(NOTES, JSON.stringify(n)); } catch (e) { /* as above */ } }

  // The card that asks them to sign in (js/hall-join.js). Over the large view
  // or the wardrobe it is a step of Back of its own: that takes the card away,
  // not what lies below it.
  let about = null;                 // what the card that is up is about: { kind, work, plot }
  async function ask(kind, { work = null, ...more } = {}) {
    if (join.isOpen || moving) return null;
    const over = anyOpen(); let left = false;
    if (over) pushScreen(() => { left = true; join.close(); }); else cover();
    about = { kind, work: work && work.id, plot: more.plot };
    try { return await join.ask({ kind, work, gift: gift(), ...more }); }
    finally { about = null; if (over && !left) popScreen(); }
  }
  // Where signing in brings me back to, and what I was about to do there.
  function comeBack() { const at = (about && about.work) || (gazing() || { work: {} }).work.id; return { to: roomUrl(room.id, at), want: about || (window.Guest && Guest.want) || null }; }
  function showLogin() { if ($('hallLogin')) hide($('hallLogin'), !guest()); }

  // So many pictures may a guest see large (hallGuestViews, js/common.js);
  // those seen before stay open. Inside the Weavo app nothing is held back —
  // the app stores want what needs no account to work without one — but the
  // same is suggested there, once. A yes is written down.
  function mayView(work) { const may = canView(work); if (may && limited()) note('seen', work.id); return may; }
  const limited = () => guest() && settings.hallGuestLimit !== false;
  function canView(work) {
    if (!limited()) return true;
    const n = recall(), max = Number(settings.hallGuestViews == null ? 3 : settings.hallGuestViews) || 0;
    return n.seen.includes(String(work.id)) || seenWorks(n.seen).length < max || (!!window.WeavoAppBridge && n.asked.includes('view'));
  }
  // (one that is not in the hall any more does not count)
  function seenWorks(ids = recall().seen) { const all = new Map(rooms.flatMap(r => r.works.map(w => [String(w.id), w]))); return ids.map(id => all.get(id)).filter(Boolean); }
  async function askView(art, go) {
    const seen = seenWorks(), work = art.work; if (!window.WeavoAppBridge) { ask(seen.length ? 'view' : 'viewFirst', { work, seen }); return; }
    note('asked', 'view'); await ask('viewFree', { work, seen }); if (world.arts.includes(art)) openViewer(art, go);
  }

  // Three pictures' colours on me: would I like to keep them? Asked once, at a
  // quiet moment, with my doll turned round to show them.
  // Where there is a garden the colours are paint: then it is asked when the
  // can is full, whether they would like to plant them (gardenFilled).
  const soaked = new Set(); let showAt = 0;
  function dyed(work) {
    if (!guest() || garden.on) return; soaked.add(work.id); if (first.led(work)) return;
    if ((soaked.size >= 3 || mine.look.colors.length >= 3 * PER_PICTURE) && !recall().asked.includes('look')) showAt = performance.now() + 1900;
  }
  function gardenFilled() { if (guest() && !recall().asked.includes('garden')) showAt = performance.now() + 2600; }
  async function askSow() { note('asked', 'garden'); await ask('garden', { colors: garden.paint.colors }); }
  async function askLook() { note('asked', 'look'); pose(); try { await ask('look', { colors: mine.look.colors }); } finally { unpose(); } }

  // ---------- back from signing in ----------
  let back = null;                  // { want }: I have come back from signing in, and that is still to be done
  let returned = false;             // …at any time since this page was opened
  function cameBack() { const t = typeof signInTicket === 'function' ? signInTicket() : null; if (t && !back) back = { want: t.want || null }; if (back) returned = true; return !!back; }
  function pickUp() { const want = back && back.want; back = null; if (typeof dropSignInTicket === 'function') dropSignInTicket(); return want; }
  const tried = key => { if (H.tipsData) H.tipsData.did(key); };       // I have just done it (js/hall-tips-plan.js)
  const pause = ms => new Promise(r => setTimeout(r, ms)), quiet = [];
  const calm = () => new Promise(r => quiet.push(r));      // until nothing lies over the hall (act)
  // What I was about to do, once, and the welcome present: before it if it is
  // of use there. A new account gets here when its form is filled in.
  let arrival = 0;
  async function arrive() {
    if (!member()) return;
    const turn = ++arrival, gone = () => turn !== arrival || !member(), first = /^(flower|view)/, gave = giveFruits(); fruits = null;
    gave.then(() => { if (!gone()) { activity.arrived(false); stay.arrived(false); tips.arrived(false); } });          // (one after the other: both say how many fruits I have)
    await calm(); if (gone()) return;
    if (back) say(tr('hallBack', { name: H.data.myName() }), 4);
    await pause(back ? 900 : 1800); if (gone()) return;
    if (back && back.want && first.test(back.want.kind)) { await calm(); if (gone()) return; await resume(pickUp()); await pause(2600); if (gone()) return; }
    const got = await gave; if (gone()) return; fruits = got;
    await present(gone); if (gone()) return; await christmas(gone); if (gone()) return; const opened = new Promise(r => unpack(0, r));
    if (fruits) { await opened; if (gone()) return; await calm(); if (gone()) return; const f = fruitCard(); if (f.fruits) { tips.met(); cover(); await toAtelier(await join.gift([], f)); if (gone()) return; } }
    if (back) { await calm(); if (gone()) return; await resume(pickUp()); }
    if (drawings) { await opened; await calm(); if (gone()) return; drawings = false; if (!returned && draw.book) { await draw.book(); await calm(); if (gone()) return; } }
    // Last of all who would like me to come and see them: it leads away from here.
    await opened; await pause(700); if (gone()) return; const all = letters; letters = false; if (atelier.lettersCame) { tips.watch(true); try { await atelier.lettersCame(gone, all); } finally { tips.watch(false); } } if (!gone()) { activity.arrived(true); stay.arrived(true); tips.arrived(true); }
  }
  // The picture fruits everybody gets once (updates/0100_fruit_welcome.sql). They are mine as soon as I am here; what is said
  // about them goes on the first card that comes anyway — the welcome present, Christmas, what others have given me — and
  // only when there is none it is a card of its own.
  let fruits = null;                // { n, have }: they are mine, and their card has not been up
  async function giveFruits() {
    if (!mine.ready || !mine.fruits || !H.data.fruitGift) return null;
    const r = await H.data.fruitGift(); if (!r.ok) return null; if (r.have != null && H.fruits) H.fruits.set(r.have); return r;
  }
  // Asked for as a card opens: what it says of them. That is their card, then.
  // others: that card is about what others have given me, so it says whom these are from.
  function fruitCard(others = false) {
    const f = fruits; if (!f) return {}; fruits = null; H.data.fruitGiftSeen(); mine.fruits = 0;
    if (H.fruits && f.have != null && H.fruits.have === f.have - f.n) H.fruits.set(f.have);       // (an answer from before has come in between)
    const use = tr(!atelier.on ? 'hallPresentFruitKept' : H.yardData && H.yardData.hasYards(settings) ? 'fruitGiftYard' : 'fruitGiftText');
    return { fruits: f.n, use: others ? `${tr('fruitGiftFrom', { n: f.n })} ${use}` : use, go: !!atelier.on && !(back && back.want) && !(room.kind === 'atelier' && room.mine) };
  }
  async function toAtelier(way) { if (way !== 'atelier') return; goTo('atelier'); for (let i = 0; i < 60 && (moving || !(room.kind === 'atelier' && room.mine)); i++) await pause(100); }       // (its door asks the database first)
  let drawings = params.has('drawings');    // somebody has left a flower for a drawing of mine: that is where their notification leads, to my book of them
  let letters = params.has('letters');      // that is what I have come for: also those I have seen
  async function resume(want) {
    if (!want) return;
    const { kind, work } = want, art = world.arts.find(a => String(a.work.id) === String(work));
    if (kind === 'flower') { if (art) await once(() => placeFlower(art))(); }
    else if (/^view/.test(kind)) { if (art) openViewer(art); }
    else if (kind === 'snack' || kind === 'cat') openBag(kind);
    else if (kind === 'present') toBox(true);
    else if (kind === 'garden') { if ((!garden.zone || (garden.village && want.colors && (garden.home || {}).village !== garden.village)) && garden.on) { goTo(H.gardenPlan.roomId(1)); await pause(400); while (moving) await pause(100); } garden.resume(want); }
    else if (kind === 'lot') await village.resume(want.plot);
    else if (kind === 'claim') life.resume(want.plot);
    else if (kind === 'make') await workshop.resume();
    else if (kind === 'shop') await shops.resume(want.plot || 'goods');
    else if (kind === 'letter') { if (atelier.writeLetter) atelier.writeLetter(); }
    else if (/^draw/.test(kind)) await draw.resume(want);
    else if (kind === 'atelier') goTo('atelier');        // ('polaroid': nothing more to do, I am back in that room)
    else if (kind === 'album') openBook(); else if (kind === 'items' || kind === 'photo') openCloset();
    else if (kind === 'look' && mine.brought) say(tr('hallLookKept'), 5);
  }
  async function present(gone) {
    if (!mine.ready) return;
    // What was kept for them while they were a guest comes in the same parcel (js/guest.js).
    const kept = [].concat((window.Guest && await Guest.collect()) || []), r = gift() && H.data.welcome ? await H.data.welcome() : null;
    const items = [...kept, ...(r && r.ok ? r.items : [])]; if (!items.length || gone()) return;
    for (const { key, qty } of items) mine.items.set(key, (mine.items.get(key) || 0) + qty);
    await calm(); if (gone()) return;
    tips.met(); cover(); await toAtelier(await join.gift(items, { kept: kept.length, ...fruitCard() }));
  }

  // The Christmas present (js/hall-xmas.js), after the welcome present. It is told that it has been seen once the card
  // is up: until then it comes again the next time.
  const xmas = () => !!H.christmas && H.christmas(settings) && settings.hallItemsEnabled !== false;
  async function christmas(gone) {
    if (!parcel || !xmas() || !mine.ready || !H.data.christmas) return;
    const r = await H.data.christmas(); if (!r || !r.ok || !r.items.length || gone()) return;
    if (!await recount()) for (const { key } of r.items) mine.items.set(key, mine.items.get(key) || 1);
    await pause(500); if (gone()) return; await calm(); if (gone()) return;
    tips.met(); cover(); const answer = parcel.arrived(r.items, { title: tr('hallXmasCame'), line: tr('hallXmasFrom'), ...fruitCard() }); H.data.christmasSeen(); tryOn(await answer);
  }

  // ---------- boot ----------
  function fail(key) { root.classList.remove('ready'); root.classList.add('failed'); $('hallLoading').removeAttribute('aria-hidden'); $('hallLoadingText').textContent = tr(key); }
  // An Android app multiplies all lettering on a page by the phone's font size,
  // but not the buttons it stands on: at 1.3 the words burst them and there is
  // no room left for the number of people. So the labels of the hall's own
  // buttons (--tx in css/hall.css) are taken back to the size they were drawn
  // for. Whatever is there to be read (cards, menus) stays as large as asked.
  // The factor cannot be asked for, so a word of known width is measured.
  const WORD = { text: 'Weavo', wide: 282.7 };             // how wide Jua sets it at 100px
  async function fitLetters() {
    try {
      if (!(await document.fonts.load('100px Jua', WORD.text)).length) return;
      const s = document.createElement('span'); s.textContent = WORD.text; s.style.cssText = '--font:Jua;position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font-size:100px;font-weight:400;letter-spacing:0;pointer-events:none';
      root.append(s); const k = s.getBoundingClientRect().width / WORD.wide; s.remove();
      if (k > 1.03 && k < 4) document.documentElement.style.setProperty('--tx', (1 / k).toFixed(4));
    } catch (e) { console.warn('hall lettering:', e); }
  }
  async function boot() {
    fitLetters();
    if (!window.WebGL2RenderingContext) { fail('hallUnsupported'); return; }
    try {
      // Everything is asked for at once; js/hall-open.js has done so already.
      const three = H.loadThree(); three.catch(() => {});
      settings = await getSiteSettings(); if (settings.hallEnabled === false) { fail('hallClosed'); return; }
      // Who I am decides what I wear and whether I am seen; a slow sign-in
      // check must not keep the doors shut.
      await Promise.race([window.authReady, new Promise(r => setTimeout(r, 4000))]);
      // (?mock pretends for all of the files at once. With &late they are put to use after the first room is open, as elsewhere.)
      if (H.mock) { if (H.later) await H.later.come(); await loadScript('/js/hall-mock.js'); await H.startMock(params); }
      const [plan, own, three1] = await Promise.all([H.data.loadRooms(settings), H.data.loadMine({ bring: cameBack() }), three]); THREE = three1;
      if (plan.failed) { fail('hallLoadFailed'); return; }
      ({ rooms, byId, all } = plan); mine = own;
      if (!rooms.some(r => r.works.length)) { fail('hallEmpty'); return; }
      world = H.world.create({ THREE, canvas: $('hallCanvas'), stage: root, stick: { base: $('hallStick'), knob: $('hallKnob') }, settings, reduced });
    } catch (e) { console.error('hall boot error:', e); fail('hallLoadFailed'); return; }

    sound = H.sound.create({ settings }); actors = H.actors.create({ THREE, world, sound, settings }); flowers = H.flowers.create({ THREE }); world.scene.add(flowers.root);
    net = (H.together || H.net).create({ settings, member, guest, settle: world.settle, magic: id => actors.magic(id), dance: id => dance.wire(id), floor: id => !!actors.floored && actors.floored(id), picnic: id => picnic.wire(id), on: { peer: onPeer, gone: id => { actors.gone(id); states.delete(id); mates.others(id, null); if (panels) panels.recount(); }, act: onAct, status: showPeople, heads: showPeople } });
    const mount = $('hallPanels');
    viewer = H.viewer.create({ mount, sound }); closet = H.closet.create({ mount, sound, portrait: (look, size, cream) => H.doll.portrait({ THREE, renderer: world.renderer, look, size, cream, paint: painted() }) }); panels = H.panels.create({ mount, sound });
    join = H.join ? H.join.create({ mount, sound }) : { isOpen: false, ask() { openAuthModal(); uncover(); return Promise.resolve(null); }, gift() { uncover(); return Promise.resolve(); }, close() {} };
    if (presents()) { if (H.giftbox) box = H.giftbox.create({ THREE, world, settings, reduced }); }
    if (H.greet && H.namesShown(settings)) greet = H.greet.create({ stage: root, world, actors, sound, say, send: a => net.act(a), onMet: id => atelier.met(id) });
    if (H.spot && H.spotOn(settings)) spot = H.spot.create({ mount, row: can.pet.parentElement, world, actors, sound, say, send: a => { const went = net.act(a); if (went !== false && a.type === 'spot') tried('spot'); return went; }, gazing, member, hide, sure, anyOpen, cover, uncover });
    if (H.hands && H.handsOn(settings)) hands = H.hands.create({ row: can.pet.parentElement, world, actors, sound, say, send: a => net.act(a), member, hide, sure, anyOpen, away: () => arranging() || guide.on, pouring: () => !!garden.pouring, roomOf: id => byId.get(id) || atelier.room(id), mayVisit: id => (atelier.mayVisit ? atelier.mayVisit(id) : Promise.resolve(false)), goTo: (id, still) => goTo(id, false, still), curtain });
    if (H.feel && H.feelTray && H.feelingsOn(settings)) { feel = H.feel.create({ stage: root, world, actors, sound, say, send: a => net.act(a) }); tray = H.feelTray.create({ stage: root, sound, onPick: express, dances: H.dance && H.dance.on(settings) ? H.dance.KEYS : null, onDance: key => dance.start(key), pushScreen, popScreen }); }
    if (H.jump && actors.jump && H.jump.on(settings)) jump = H.jump.create({ THREE, canvas: $('hallCanvas'), world, actors, sound, settings, send: a => net.act(a), can: mayJump, shut, cats: () => mates.here || [], holding: () => !!garden.holding });
    if (H.dance && H.dance.on(settings)) dance = H.dance.create({ THREE, stage: root, world, actors, sound, settings, reduced, row: can.pet.parentElement, hide, sure, say, send: a => net.act(a), cannot: noDance });
    actors.selfId = me.id; actors.dress(mine.look); actors.onSit = () => { asked = new Set(); }; actors.onLow = l => { if (picnic.tells(l)) return; net.act({ type: 'mate', ...l }); if (l.do === 'ground' && !l.up) tried('cat'); }; actors.resume();
    if (H.magic) { magic = H.magic.create({ stage: root, actors, sound, say }); actors.onTreat = (kind, pair, key) => magic.began(key, pair); }
    garden = H.garden.create({ THREE, world, actors, sound, settings, reduced, yard: () => myYard, stage: root, mount, row: can.pet.parentElement, hide, sure, net: () => net, say, ask, walk, goTo, anyOpen, cover, uncover, takes: name => guide.takes(name), filled: gardenFilled, mayVisit: id => (atelier.mayVisit ? atelier.mayVisit(id) : Promise.resolve(false)), view: viewWork, look: () => mine.look, dress: wear, life: () => life,
      workOf: id => { for (const r of rooms) for (const w of r.works) if (String(w.id) === String(id)) return w; return null; } });
    if (H.powers) H.powers.setup({ settings, actors, member, garden: () => garden.on });
    if (H.treasure) treasure = H.treasure.create({ THREE, world, actors, sound, stage: root, settings, reduced, ready: () => !moving && !anyOpen() && !guide.on && !arranging() && !document.hidden, give: found });
    if (H.guide) guide = H.guide.create({ THREE, world, actors, sound, settings, stage: root, mount, viewer, garden, pads: new Proxy({}, { get: (_, k) => pads[k] }), guest, canView, goTo, among: () => room.kind === 'main', toSeat, openArt: openViewer, toArt: walkToArt, walk,
      busy: () => moving || !root.classList.contains('ready') || root.classList.contains('failed') || document.hidden || !!document.querySelector('.modal-overlay.open'),
      over: () => water.on || monster.on || blots.on || [closet, panels, join, garden, pads, parcel, atelier, village, life, walks, activity, book, spot, talk, workshop, shops, water, monster, blots, draw, tips].some(p => p.isOpen),
      sure: () => known && (me.id ? mine.ready && me.id === actors.selfId : !mine.signedIn), blank, errand: kind => returned || (kind === 'hall' && (params.has('artwork') || params.has('closet') || params.has('letters') || params.has('drawings') || params.has('monster') || /^(atelier|village|gallery)/.test(params.get('room') || ''))),
      fresh: art => art !== given && hasColors(art), soaking: () => (inFlight ? 1 : soakFor > 0 ? clamp(soakFor / lookFor(), 0, 1) : 0),
      near: () => (water.asks || water.on || monster.on || blots.on ? '' : !can.pet.hidden || life.strokes ? 'cat' : beside && !can.snack.hidden && !actors.me.seat ? 'share' : '') });
    if (H.first) first = H.first.create({ world, actors, settings, stage: root, reduced, say, guest, blank, room: () => room, toArt: walkToArt, ...(guide.waits && { waits: () => guide.waits() }), stop: () => { bound = null; actors.stop(); },
      sure: () => known, errand: () => returned || ['artwork', 'closet', 'letters', 'drawings', 'monster', 'room'].some(k => params.has(k)), over: () => anyOpen() || arranging() || !$('hallAsk').hidden || !!document.querySelector('.modal-overlay.open'),
      busy: () => moving || !root.classList.contains('ready') || root.classList.contains('failed') || document.hidden, story: () => guide.on, learning: () => !!guide.state && /^(do|good|leave)$/.test(guide.state.phase),
      fresh: art => art !== given && hasColors(art), soaking: () => (inFlight ? 1 : 0), most: () => (garden.on ? garden.paint.need - 1 : 9) });       // (the last drop into the can is their own: it is what one is asked to sign in after)
    if (H.seek) seeker = H.seek.create({ world, actors, reduced, net: () => net, room: () => room, rooms: () => rooms, moving: () => moving, open: () => anyOpen() || arranging(), busy: () => !!garden.pouring || (!!actors.me.busy && !actors.me.petting && !dance.on), go: id => goTo(id, true), put: putMe, curtain, say });
    H.ui.toPads = () => (garden.on && pads.any ? toPads : null);
    actors.paintOf = () => garden.of;
    // Somebody who comes for something out there, or back from signing in to go on with what they were at, waits for all of it.
    const whole = !H.later || OUTSIDE.test(params.get('room') || '') || params.has('shop') || params.has('letters') || params.has('monster') || params.has('drawings') || returned || (H.mock && !params.has('late')) || (!friends() && settings.hallCatEnabled !== false);
    if (whole) await others(true);
    else { H.later.due = true; let open; const opened = new Promise(r => { open = r; }); soon = opened.then(() => others(false)).catch(e => console.error('hall later error:', e)).then(() => { soon = null; }); doorsOpen = open; await garden.load(); garden.wear(); joinRooms({ rooms, byId, all }); }
    wire();
    await enter(roomOf(params) || rooms[0], { at: params.get('artwork'), first: true });
    if (root.classList.contains('failed')) return;
    root.classList.add('ready'); $('hallLoading').setAttribute('aria-hidden', 'true');
    if (H.steps) H.steps.reached('ready');           // (how far guests get: js/hall-steps.js)
    expose(); requestAnimationFrame(frame);
    if (params.has('closet')) openCloset();
    if (mine.signedIn) H.data.flowerTotals().then(t => { totals = t; });
    window.signInReturn = comeBack; up = true; document.addEventListener('weavo:authchange', whoAmI); document.addEventListener('weavo:authchange', showPeople);
    Promise.resolve(window.authReady).catch(() => {}).then(() => { known = true; showLogin(); if (guest() && inCompany() && !moving) net.join(room, myState()); if (letters && guest() && atelier.letters) { letters = false; say(tr('letterSignIn'), 7); } if (drawings && guest() && draw.book) { drawings = false; if (!returned) pause(1200).then(calm).then(() => { if (guest()) draw.book(); }); } });
    if (soon) { whoAmI(); doorsOpen(); await soon; }
    if (saved && !mine.ready) readMe(); else { whoAmI(); arrive(); }          // the news may have come while the room was being built
  }
  // For looking into it on this computer.
  function expose() {
    if (H.isLocal) window.__hall = { THREE, world, actors, flowers, net, sound, viewer, closet, panels, join, garden, pads, guide, first, box, parcel, book, atelier, village, yard: myYard, treasure, stay, greet, get folk() { return folk; }, get hands() { return hands; }, feel, tray, dance, get jump() { return jump; }, get nose() { return nose; }, get mates() { return mates; }, get walks() { return walks; }, get life() { return life; }, get fetcher() { return fetcher; }, get pals() { return pals; }, get neighbours() { return neighbours; }, get workshop() { return workshop; }, get shops() { return shops; }, get favours() { return favours; }, talk, ask, goTo, enter: id => enter(byId.get(id)), get room() { return room; }, get mine() { return mine; }, get cats() { return cats; }, get rooms() { return rooms; } };
    if (H.isLocal) for (const [k, f] of [['tips', () => tips], ['picnic', () => picnic], ['water', () => water], ['monster', () => monster], ['blots', () => blots], ['draw', () => draw]]) Object.defineProperty(window.__hall, k, { get: f });
  }

  // ---------- what comes after the doors are open ----------
  // To walk through the rooms and look at pictures takes less than half of the hall's files (js/hall-open.js). All the rest
  // is made here: straight away when somebody comes for it (whole, above), else once the first room is open. Until then the
  // names at the top of this file are the ones that do nothing, and whoever wants more than the rooms waits for `soon`.
  const OUTSIDE = /^(garden|village|atelier|gallery)/;
  let soon = null, doorsOpen = () => {};           // soon: a promise while there is something to come, then null
  const states = new Map();                        // what the others had with them meanwhile: id → { cat, mat }
  const NAMES = () => ({ atelier, lane, village, pads, book, parcel, myYard, stay, nose, mates, walks, activity, tips, fetcher, pals, neighbours, workshop, shops, picnic, talk, favours, life, water, monster, blots, draw });
  // Pressed before it is here: what was pressed last is done as soon as it is.
  let press = null;
  const whenAll = f => (...how) => { if (!soon) return f(...how); const mine = press = {}; soon.then(() => { if (press === mine) { press = null; f(...how); } }); };
  const breath = () => new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });
  async function others(atOnce) {
    if (!atOnce) { await breath(); if (H.mock) await pause(Number(params.get('late')) || 0); }
    if (H.later) await H.later.come();
    if (H.gardenLand && H.gardenLand.workshop) H.gardenLand.workshop(settings);
    if (H.gardenLand && H.gardenLand.stalls) H.gardenLand.stalls(settings);
    // In here these names mean the new ones, which know one another; the hall gets all of them in one go, once they know how things stand.
    let { atelier, lane, village, pads, book, parcel, myYard, stay, nose, mates, walks, activity, tips, fetcher, pals, neighbours, workshop, shops, picnic, talk, favours, life, water, monster, blots, draw } = NAMES();
    const mount = $('hallPanels'), rest = atOnce ? () => {} : breath;
    if (H.photoBook && H.photoData && H.photoData.has(settings)) book = H.photoBook.create({ THREE, world, mount, sound, say, cover, uncover, target: photoFor, give: presents() ? givePhoto : null, wall: () => (room.kind === 'atelier' && !moving ? { ...room.owner, mine: room.mine } : null), walls: () => !!atelier.on && settings.atelierPhotos !== false, hung: photoHung });
    if (H.gift && (presents() || xmas())) { parcel = H.gift.create({ mount, sound, photo: book.small }); parcel.onClose = uncover; }
    if (H.gardenPads) pads = H.gardenPads.create({ THREE, world, actors, sound, settings, reduced, row: can.pet.parentElement, say, walk, anyOpen, cover, uncover, hide, sure, held: () => garden.holding, putDown: () => { if (garden.putDown) garden.putDown(); }, onWork: seePlayed, onItem: won, onHall: slot => { if (slot) openBag(slot); else openCloset(); } });
    if (H.atelier) atelier = H.atelier.create({ THREE, world, actors, sound, settings, reduced, stage: root, mount, net: () => net, row: can.pet.parentElement, say, ask, walk, goTo, toSeat, anyOpen, cover, uncover, hide, sure, calm, pushScreen, popScreen, member, room: () => room, moving: () => moving, goOut,
      // Left at home it comes for the photo all the same: it is on every one of mine (2026-12-27).
      pet: () => { const m = mates.mine, c = m && m.cat, k = life.cat, a = actors.me; return c && c.mine ? { kind: c.kind, wear: c.wear || {}, x: m.x, z: m.z, held: !!mates.held } : !m && k && k.mine ? { kind: k.kind, wear: k.wear || {}, x: a.x, z: a.z, held: false } : null; }, cats: () => [...(cats && cats.still ? cats.still() : []), ...(mates.still ? mates.still() : []), ...neighbours.still()], art: gazing, took: p => { tried('album'); if (typeof book !== 'undefined' && book.took) book.took(p); },
      look: () => mine.look, paint: () => (garden.on ? { of: garden.of, colors: garden.paint.colors } : null), artists: () => rooms.filter(r => r.kind === 'artist').map(r => r.artist.id), fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); } });
    await rest();
    if (H.stay && H.stay.on(settings)) stay = H.stay.create({ THREE, world, actors, sound, settings, stage: root, reduced, say, calm, member, gazing, give: found, tell: (r, line) => { if (treasure.tell) treasure.tell(r, line); }, away: () => arranging() || guide.on,
      ready: () => !guide.on && !eating && !moving && !anyOpen() && !arranging() && !atelier.covers && !garden.holding && !garden.pouring && !knocking && !(tray && tray.isOpen) && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden });
    const toLane = () => { if (H.gardenHomes && atelier.villageOn) lane = H.gardenHomes.create({ world, actors, row: can.pet.parentElement, hide, walk, anyOpen, say, held: () => !!garden.pouring, ready: () => !guide.on && !eating && !moving, village: () => atelier.village(), net: () => net, member, pass: () => { if (guide.pass) guide.pass(); } }); };
    const none = village, lots = !!H.villageLife && atelier.on && !!H.gardenData && !!H.gardenData.hasLots && H.gardenData.hasLots(settings);
    if (H.gardenLand && H.gardenLand.stalls) H.gardenLand.stalls(settings, lots);      // (now it is known whether there are villages: in those the furniture shop stands)
    if (lots) village = H.villageLife.create({ THREE, world, actors, sound, settings, reduced, mount, row: can.pet.parentElement, hide, sure, walk, anyOpen, cover, uncover, say, ask, member, garden: () => garden, net: () => net, held: () => !!garden.pouring, ready: () => !guide.on && !eating && !moving && !myYard.arranging, draft: () => myYard.draft, toSeat, closeShop: () => atelier.close(), fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); }, changed: () => joinRooms({ rooms, byId, all }) });
    if (lots && H.yardLife) myYard = H.yardLife.create({ THREE, stage: root, mount, world, actors, sound, settings, reduced, row: can.pet.parentElement, say, hide, sure, walk, toSeat, anyOpen, cover, uncover, pushScreen, popScreen, moving: () => moving, ready: () => !guide.on && !eating && $('hallAsk').hidden,
      village: () => village, garden: () => garden, closeShop: () => atelier.close(), fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); } });
    // (The lane is where the houses were before there was a village: js/hall-village-plan.js.)
    else toLane();
    const h = { THREE, world, actors, sound, settings, reduced, stage: root, mount, row: can.pet.parentElement, hide, sure, say, ask, walk, goTo, anyOpen, cover, uncover, calm, member, look: () => mine.look, wear, moving: () => moving, room: () => room, rooms: () => rooms,
      box: () => box, garden: () => garden, atelier: () => atelier, village: () => village, net: () => net, cats: () => cats, mates: () => mates, walks: () => walks, life: () => life, neighbours: () => neighbours, folk: () => folk, picnic: () => picnic, treatFace: offer3, gazing, treasure: () => treasure, quiet: () => !guide.on && !eating && !moving, arranging,
      items: () => mine.items, ready: () => mine.ready && !guide.on && !eating && !moving, stock, took, won, toCat, visit, toSeat, see: work => viewWork(work, [work]), homeOf: () => { const r = atelier.room('atelier'); return r ? r.id : null; } };       // visit(cat, key, then): up to one that may walk on meanwhile, js/hall.js "the cats"
    const spread = () => (typeof picnic === 'undefined' ? null : picnic);       // (js/hall-picnic.js)
    if (H.folkFavours && H.talePlan && H.talePlan.favours(settings)) favours = H.folkFavours.create(h);
    if (friends()) {
      if (H.catMate) mates = H.catMate.create(h); if (H.catWalk) walks = H.catWalk.create(h); if (H.catLife) life = H.catLife.create(h); if (H.catNose && mates.take) nose = H.catNose.create(h);
      if (H.catFruits) fetcher = H.catFruits.create({ ...h, quiet: () => !guide.on && !eating && !moving && !arranging() && !atelier.covers && !garden.holding && !garden.pouring && !knocking && !(tray && tray.isOpen) && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden });
      if (H.catPals && mates.feet) pals = H.catPals.create(h);
      if (H.neighbours && H.neighbours.on(settings) && mates.feet && life.cards) neighbours = H.neighbours.create(h);
    }
    if (H.workshop && H.workshop.on(settings)) workshop = H.workshop.create(h);
    if (H.shops && H.shops.on(settings)) shops = H.shops.create({ ...h, toShop, finish, putUp, pass: () => { if (guide.pass) guide.pass(); }, fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); } });
    if (H.picnic && H.picnicThings && H.picnicPlan.on(settings)) picnic = H.picnic.create(h);
    if (H.water && H.water.on(settings)) water = H.water.create({ ...h, paletteOf: colorsOf, blot: () => monster.blot || null, colorsOf: work => colorsOf(world.picture(work)), putAway, folkBack: crowds, showWork: work => viewWork(work, [work]), keysOn: () => jump.byKeys, toArt: walkToArt, closeAll,
      quiet: () => !guide.on && !quiet.length && !eating && !moving && !arranging() && !garden.pouring && !dance.on && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden && !document.querySelector('.modal-overlay.open') });
    if (lots && H.monster && H.monster.on(settings)) monster = H.monster.create({ ...h, colorsOf, waterEasels: () => !!water.easeled, putAway, folkBack: crowds, showWork: work => viewWork(work, [work]), keysOn: () => jump.byKeys, closeAll, gazing, toArt: walkToArt, hallPlan: () => H.world.plan(byId.get('main'), rooms, settings), come: params.has('monster'), toVillage: id => { if (anyOpen()) closeAll(); goTo(id, true); }, sign: () => ask('hello'), fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); },
      known: () => (me.id ? mine.ready && me.id === actors.selfId : !mine.signedIn), works: () => rooms.filter(r => r.kind === 'main' || r.kind === 'artist').flatMap(r => r.works).filter((w, i, l) => l.findIndex(k => k.id === w.id) === i),
      quiet: () => !guide.on && !quiet.length && !eating && !moving && !atelier.arranging && !myYard.arranging && !water.on && !garden.pouring && !dance.on && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden && !document.querySelector('.modal-overlay.open') });
    if (H.blots && H.blots.on(settings)) blots = H.blots.create({ ...h, colorsOf: work => colorsOf(world.picture(work)), putAway, keysOn: () => jump.byKeys, fruits: n => { if (H.fruits && H.fruits.set) H.fruits.set(n); },
      quiet: r => water.on || guide.on || garden.pouring || monster.on || !!(monster.holds && monster.holds(r)) || !!(r.village && monster.greyFruit(garden.zone || H.gardenPlan.zoneOf(r.id))) });
    if (H.draw && H.draw.on(settings)) draw = H.draw.create({ ...h, pushScreen, popScreen, putAway, byId: id => byId.get(id), colors: () => [...(garden.on ? [...garden.quilt, ...garden.paint.colors] : mine.look.colors)].reverse() });
    if (H.folkTalk && H.folkTalk.on(settings)) talk = H.folkTalk.create({ picnic: () => picnic, stage: root, mount, row: can.pet.parentElement, world, actors, sound, settings, hide, sure, walk, anyOpen, cover, uncover, folk: () => (typeof folk === 'undefined' ? null : folk), data: () => H.folkData, favours: () => (typeof favours === 'undefined' ? null : favours), took: (key, left) => { if (left == null) won({ key }); else took(key, left); }, room: () => room, moving: () => moving, busy: () => guide.on || eating || garden.holding || garden.pouring || arranging() || dance.on || !!actors.me.led || !!actors.me.petting,
      quiet: () => !guide.on && !quiet.length && !anyOpen() && !arranging() && !eating && !moving && !atelier.covers && !garden.holding && !garden.pouring && !knocking && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden && !document.querySelector('.modal-overlay.open'), colors: art => (world.picture(art.work) ? colorsOf(world.picture(art.work)) : null), workOf: id => { for (const r of rooms) for (const w of r.works) if (String(w.id) === String(id)) return w; return null; }, see: work => viewWork(work, [work]) });
    if (H.activity && H.activityData) activity = H.activity.create({ mount, sound, settings, actors, anyOpen, cover, uncover, calm, member, arranging, gazing, doing: () => (garden.pouring ? 'can' : pads.isOpen ? 'game' : life.cat), ready: () => !guide.on && !eating && !moving && !garden.holding && !garden.pouring && !knocking && !(tray && tray.isOpen) && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden });
    if (H.tips && H.tips.on(settings)) tips = H.tips.create({ ...h, calm, member, putUp, finish, openBag, guided: () => guide.on, pass: () => { if (guide.pass) guide.pass(); }, errand: () => returned || ['artwork', 'closet', 'letters', 'drawings', 'monster', 'shop', 'room'].some(k => params.has(k)), show: H.mock && params.has('tip') ? params.get('tip') || 'next' : null,
      talk: () => talk, tray: () => tray, dance: () => dance, hands: () => hands, water: () => water, monster: () => monster, draw: () => draw, workshop: () => workshop, company: () => (net.heads || 0) - (net.guests || 0) > 1 || [...actors.peers.keys()].some(id => !passing(id)),
      ready: () => !guide.on && !eating && !moving && !atelier.covers && !garden.holding && !garden.pouring && !knocking && !activity.resting && !dance.on && !hands.with && !(tray && tray.isOpen) && !(greet && greet.busy) && !life.waiting && $('hallAsk').hidden });
    await rest();
    await Promise.all([atOnce && garden.load(), village.load(), life.load()]);
    if (lots && !H.gardenData.hasLots(settings)) { if (H.gardenLand.stalls) H.gardenLand.stalls(settings, false); const no = r => !r.village; village = { ...none, withRooms: p => ({ ...p, rooms: p.rooms.filter(no), byId: new Map([...p.byId].filter(([, r]) => no(r))) }) }; toLane(); }       // (switched on, but the database does not know it yet: updates/0093_village.sql)
    // Where cats and people may walk out there takes a while to work out: one place after another, and kept (js/hall-garden-land.js). With that nothing below holds anybody up.
    if (!atOnce && H.gardenLand && H.gardenLand.catLand && H.gardenPlan && H.gardenPlan.zoneOf && garden.on) for (const r of village.withRooms(garden.withRooms({ rooms, byId, all })).rooms) if (r.kind === 'garden') { await breath(); H.gardenLand.catLand(H.gardenPlan.zoneOf(r.id)); }
    if (!atOnce) await breath();
    while (moving && !atOnce && !held) await pause(40);
    take({ atelier, lane, village, pads, book, parcel, myYard, stay, nose, mates, walks, activity, tips, fetcher, pals, neighbours, workshop, shops, picnic, talk, favours, life, water, monster, blots, draw });
    if (atOnce) garden.wear(); joinRooms({ rooms, byId, all }); if (friends() || atOnce) bringCats();
    if (atOnce) { folks(); return; }
    catsIn(room); othersIn(room, null, true); for (const [id, s] of states) { mates.others(id, s.cat); if (s.mat) picnic.told(id, s.mat); } states.clear(); if (actors.bloom) actors.bloom();
    // (The village's people last, and by themselves: that is the most work of all.)
    await breath(); while (moving && !held) await pause(40); folks(); crowds(); expose();
    function folks() { if (H.folk && H.folk.can(settings)) { folk = H.folk.create({ THREE, world, settings, actors, stage: root, garden: () => garden, cats: () => cats, picnic: spread, rooms: () => [...all.filter(r => r.kind !== 'garden'), ...rooms.filter(r => r.kind === 'garden')] }); world.scene.add(folk.root); actors.reserved = actors.reserved || (id => folk.sitsOn(id)); if (H.dori && H.dori.on(settings)) H.dori.create({ ...h, picnic: spread }); } }
  }
  function take(made) { ({ atelier, lane, village, pads, book, parcel, myYard, stay, nose, mates, walks, activity, tips, fetcher, pals, neighbours, workshop, shops, picnic, talk, favours, life, water, monster, blots, draw } = made); }
  // They hear which room I am in. late: that is where I have been for a while.
  function catsIn(next) { if (cats) cats.enter((next.kind === 'garden' && !friends()) || next.kind === 'atelier' ? null : next); }
  // (In a water fight they are players, or out of the way.)
  function crowds(next = room) { if (folk) folk.enter(next.kind === 'atelier' || water.crowd || monster.crowd ? null : next); }
  function othersIn(next, last, late = false) {
    water.enter(next); crowds(next); monster.enter(next); blots.enter(next); atelier.enter(next); draw.enter(next, last); pads.enter(garden.zone); lane.enter(next); village.enter(next, last); myYard.enter(next); mates.enter(next, last); walks.enter(next, last); nose.enter(next); fetcher.enter(next); pals.enter(next); life.enter(next, last); neighbours.enter(next, last); workshop.enter(next); if (!late) treasure.enter(); stay.enter();
    if (late) { picnic.enter(next); shops.enter(next); }
  }
  // The sign-up form is filled in (js/auth.js): this account is a member's from
  // now on. (The same is called when a photo of my doll has become my picture.)
  let up = false, saved = false;
  window.onProfileSaved = () => { saved = true; if (up && !mine.ready) readMe(); };
  // Signed in or out while inside (the sign-in check came late, or another
  // tab did it): my look, my things and my place among the others follow.
  let asking = 0;
  function whoAmI() { if (!!me.id !== mine.signedIn || me.id !== actors.selfId) readMe(); }
  async function readMe() {
    hands.leave();
    water.drop(); monster.another(); blots.another(); draw.another(); const turn = ++asking, held = (!!seeker && seeker.drop()) || masked; if (tray) { tray.close(); tray.update({}); } myYard.leave(); net.leave(); actors.clear(); states.clear(); mates.set(null); if (H.powers) H.powers.clear(); spot.leave(); if (greet) greet.leave(); if (feel) feel.leave(); dance.leave(); activity.leave(); tips.leave(); stay.clear(); if (!me.id) back = null; else if (about) join.close();
    const own = await H.data.loadMine({ bring: cameBack() }); if (turn !== asking) return;           // told twice: the later answer counts
    mine = own; actors.selfId = me.id; actors.dress(mine.look); actors.resume(); totals = null; readFlowers(room); showLogin();
    if (soon) { await soon; if (turn !== asking) return; }
    await Promise.all([garden.load(), village.load(), life.load()]); while (held && moving) await pause(60); if (turn !== asking) return; guide.newcomer(); garden.wear(); joinRooms({ rooms, byId, all });
    if (((room.kind === 'garden' && !garden.on) || room.kind === 'atelier') && !moving) { if (room.mine && inDen() && !covered) stepsBack(trail.length); await enter(room.kind === 'atelier' && !room.mine ? room : rooms[0]); arrive(); return; }      // it has been closed meanwhile
    if (closet.isOpen) closet.open(wardrobe());                                  // or it would go on dressing the guest
    if (mine.signedIn) H.data.flowerTotals().then(t => { totals = t; });
    if (rooms.some(r => r.works.some(w => isUserBlocked(w.artistId)))) {        // works of somebody I have blocked: rooms without them
      const plan = withAll(await H.data.loadRooms(settings)), stay = plan.byId.get(room.id) || plan.rooms[0];
      if (stay && (stay.works.length || stay.kind === 'garden' || stay.kind === 'gallery')) { ({ rooms, byId, all } = plan); bringCats(); await enter(stay); arrive(); return; }
    }
    if (garden.zone && !moving) { await enter(room); arrive(); return; }                // whose plants are mine is another question now
    if (inCompany() && !moving) net.join(room, myState());
    if (!moving) draw.refresh(); showPeople(); arrive();
  }
  // The garden's zones, the village and my atelier among the hall's own rooms.
  const withAll = plan => draw.withRooms(atelier.withRooms(village.withRooms(garden.withRooms(plan))));
  function joinRooms(plan) { ({ rooms, byId, all } = withAll(plan)); }
  // Nothing here is known of me yet: whether to offer to show me around (js/hall-guide.js).
  function blank() {
    const l = mine.look, n = recall(), own = [...mine.items].some(([key, qty]) => qty > 0 && key !== 'sprout');
    return !own && !mine.flowers && !l.colors.length && !(l.patches || []).length && (!l.head || l.head === 'sprout') && !WEAR.some(p => p !== 'head' && l[p]) && (!l.skin || l.skin === 'cream') && !l.flower && !n.seen.length && !n.asked.length
      && (!garden.on || (garden.first && !garden.quilt.length && !garden.paint.works.length));
  }
  const wardrobe = () => ({ look: mine.look, items: mine.items, signedIn: mine.signedIn, ready: mine.ready, paint: garden.on });
  const painted = () => (garden && garden.of ? { of: garden.of } : null);      // the garden is open: my colours are paint
  // Saved with the colours of the quilt, never with paint: paint is spent, and must not take their place.
  function keep() { H.data.saveLook(garden.on ? { ...mine.look, colors: garden.quilt } : mine.look); }
  function wear(look) { mine.look = look; actors.dress(look); if (closet.isOpen) closet.setLook(look); }
  // The cats walk from room to room, so they are told of every one there is. Those one can make friends with live out of
  // doors: they are told of the garden's zones and the villages as well.
  function bringCats() {
    if (cats) { world.scene.remove(cats.root); cats.dispose(); cats = null; world.cats = []; }
    const wild = friends(); if ((settings.hallCatEnabled === false && !wild) || !H.cats) return;
    cats = H.cats.create({ THREE, rooms: !wild ? all : H.gardenLand && H.gardenLand.catLand ? () => rooms : rooms, world, wild, settings, garden: () => garden }); world.scene.add(cats.root); world.cats = cats.here; actors.reserved = id => (!!cats && cats.sitsOn(id)) || (!!folk && folk.sitsOn(id));
    cats.onSound = (name, c) => sound.play(name, clamp(1.15 - Math.hypot(c.x - actors.me.x, c.z - actors.me.z) / CAT_HEARD, 0, 1), c.kind);
  }
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = `${src}?t=${Date.now()}`; s.onload = ok; s.onerror = no; document.head.append(s); }); }

  // ---------- rooms ----------
  let waiting = null, held = false;       // on my way out before all is here
  async function enter(next, { from = null, at = null, first = false, back = null, to = null } = {}) {
    if (!next) return;
    // Out there needs what is still to come (others, above): the curtain stays closed until it is here.
    if (soon && next.kind !== 'main' && next.kind !== 'artist') { const mine = waiting = {}; moving = held = true; root.classList.add('changing'); await soon; if (waiting !== mine) return; }
    waiting = null; held = false;
    if (next.kind === 'garden' && !H.plants) { say(tr('hallLoadFailed'), 6); moving = false; root.classList.remove('changing'); if (first || !room) await enter(byId.get('main') || rooms[0], { first }); return; }        // the files did not come
    if (leaving) { leaving = null; panels.close(); }       // the card that asks where to: I am going already
    const last = room; room = next; moving = true; root.classList.add('changing'); hideAsk(); if (said === placed) saidUntil = 0;
    const [zones, open, lots, , , shows] = await Promise.all([garden.before(next), atelier.before(next), village.before(next), next.kind === 'atelier' && !next.mine && next.owner && village.seek ? Promise.race([village.seek(next.owner.id), new Promise(r => setTimeout(r, 1500))]) : null, first ? null : new Promise(r => setTimeout(r, reduced ? 0 : 260)), draw.before(next, last)]);
    if (room !== next) return;                 // sent somewhere else meanwhile: that call goes on
    if (lots === null) { moving = false; const other = byId.get('village'); await enter((other !== next && other) || byId.get('garden') || byId.get('main'), { from, first }); return; }       // no such village (yet)
    if (zones === null && !next.village) { moving = false; await enter(byId.get('garden') || byId.get('main'), { from, first }); return; }       // no such zone (yet)
    if (shows === null) { moving = false; await enter(byId.get(village.home() || 'village') || byId.get('garden') || byId.get('main'), { from: 'gallery', first }); return; }       // no such gallery (any more)
    if (open === null) { const way = came && last ? wayOut() : null; moving = false; if (inDen()) stepsBack(1); await enter(way ? way.room : byId.get('main') || rooms[0], { ...(way && way.how), first }); return; }       // an address, and that atelier is shut
    if (zones || lots || shows) joinRooms({ rooms, byId, all });
    picnic.leave(); water.leave(); monster.leave(next); blots.leave();
    hands.through(next, last);
    if (tray) { tray.close(); tray.update({}); } myYard.leave(); talk.leave(); draw.leave(); net.leave(); actors.clear(); states.clear(); spot.leave(); if (greet) greet.leave(); if (feel) feel.leave(); dance.leave(); garden.leave(); pads.leave(); box.leave(); atelier.leave(); village.leave(); treasure.leave(); stay.leave(); life.leave(); walks.leave(); nose.leave(); fetcher.leave(); pals.leave(); neighbours.leave(); workshop.leave(); shops.leave(); mates.leave(); flowers.clear(); if (eating) stopEating(); if (cats) cats.enter(null); if (folk) folk.enter(null);
    if (next.kind === 'atelier') { if (!came) came = keptWay(next) || addressed(next); next.back = wayOut().room.id; next.exit = waysOut().length > 1 ? tr('atelierExit') : null; } else came = null;
    if (hour == null || next.kind === 'main') hour = H.turn ? H.turn() : 0;       // (the very moment the doors in there are given their artists)
    try { await world.openRoom(next, { rooms, from, at, back, to, out: next.kind === 'artist' ? outside() : null }); } catch (e) { console.error('hall room error:', e); fail('hallLoadFailed'); return; }
    if (room !== next) return;
    // Everybody comes in by the same door: a step to one side or the other, so
    // that those who stop there do not stand inside one another. Not before a
    // picture, though: the doll would turn its back to the room at once.
    const s = world.spawn, spots = [s];
    // Sent to a picture, everybody comes to stand before that one: a little apart as well, and not by a bench.
    const aim = at != null ? world.artAt(s.x, s.z) : null, wide = aim ? 0.32 : 0.7;
    for (let i = 0; i < 12 && (aim || at == null); i++) { const a = Math.random() * H.util.TAU, r = Math.random() * wide; spots.unshift(world.settle(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, H.BODY_R)); }
    const p = to && !to.wide ? s : spots.find(q => (aim ? world.artAt(q.x, q.z) === aim && world.seats.every(k => Math.hypot(k.x - q.x, k.z - q.z) > 1) : !world.artAt(q.x, q.z))) || (aim ? s : spots[0]);
    actors.place(p.x, p.z, s.yaw); doorArmed = false; soakFor = 0; bound = faced = front = seen = craving = wish = null;
    try { box.enter(next); } catch (e) { console.error('hall present box error:', e); }
    catsIn(next); garden.enter(next); othersIn(next, last); root.classList.toggle('garden', next.kind === 'garden');
    $('hallRoomName').textContent = next.title; hide($('hallHome'), next.id === 'main'); homeName = homeName || $('hallHome').getAttribute('aria-label'); $('hallHome').setAttribute('aria-label', next.kind === 'atelier' ? tr('atelierLeave') : next.kind !== 'garden' && outside() ? (outside().village ? outside().title : tr('gardenCanGo')) : homeName);
    picnic.enter(next); shops.enter(next);
    document.title = `${next.title} | ${tr('hallTitle')} | Weavo`;
    readFlowers(next);
    if (inCompany()) net.join(next, myState());
    showPeople();
    if (seeker) { await seeker.hold(next); if (room !== next) return; }
    root.classList.remove('changing'); moving = false;
  }
  function readFlowers(of) {
    // (Not only the room's own works: beside a door stands one out of the artist's room.)
    H.data.loadFlowers([...new Set([...of.works.map(w => w.id), ...world.arts.map(a => a.work.id)])]).then(map => {
      if (room !== of) return; flowerInfo = map; if (viewer.isOpen && shown) viewer.setFlowers(flowerState(shown.work));
      for (const a of world.arts) { const f = map.get(a.work.id); if (f && f.live) flowers.set(a.work.id, f.live, i => world.flowerSpot(a, i)); }
    });
  }
  // Every other room is one step from the main room: Back means the main room,
  // also from the third artist's room in a row. Only the garden lies between:
  // from an artist's room one went to out of it, Back means the garden, and
  // from there the main room. So there are never more than two steps, whichever
  // way one goes, and going back to one of the two by oneself takes away what
  // was stepped over. trail: which rooms Back leads to, the last one first in turn:
  // { id, spot, den }, spot = the arch that led out of the garden. den: that is the step into an atelier, see below.
  // Whoever went out of the garden is on a walk from there until the garden or a
  // main room is entered again: through other artists' rooms and ateliers, too.
  // outside: that garden. An artist's door and the button above lead there then.
  const trail = []; let homeName = '';
  const inVillage = () => !!(room && room.village);        // the ateliers' village: a garden zone as well (js/hall-village-plan.js)
  function outside() { const t = trail[trail.length - 1], r = t && byId.get(t.id); return r && r.kind === 'garden' ? r : null; }
  // By which door I come in: whichever of the gallery's rooms I leave, its house in the village has one.
  const doorOf = to => (room.kind === 'gallery' && !(to && to.kind === 'gallery') ? 'gallery' : room.id);
  function stepFrom(id, spot = null, den = false) {
    trail.push({ id, spot, den });
    pushScreen(() => { const t = trail.pop(), to = byId.get(t.id); if (t.den) { if (latch) unlatch(); const way = wayOut(); enter(way.room, { from: room.id, ...way.how }); } else enter(to || byId.get('main'), { from: doorOf(to), back: to ? t.spot : null }); });
  }
  function stepsBack(n) { if (n > 0 && inDen()) unlatch(); for (; n > 0; n--) { trail.pop(); popScreen(); } }
  // OUT OF AN ATELIER ONE IS ASKED WHERE TO (askOut): at its door, by Back and by the button above alike.
  // Where one was before (wayOut) is before the tree, the house or the signpost one went in by; else where one
  // stood, before the same picture. From one atelier to the next that stays what it was, so they never lead round in a
  // circle. It is one step of Back more, always the last one, and gone as soon as I am in any other room.
  // On top of it lies one for the question (latch): Back takes that away and asks, Back once more goes where one was
  // before. It is put there on the way in, not when Back is pressed: a browser passes over what a page adds by itself.
  // Whoever chose a room by its name (menu, map, village), or cannot stay, is not asked.
  // came: { id, spot: { x, z, yaw, wide } | null, work: that of the picture I stood before | null, back }; wide: everybody
  // comes out there, so a step to one side or the other. With an address
  // straight into it: before my house in the village, or the garden; somebody else's, the room of their pictures.
  let came = null;
  const inDen = () => !!trail.length && trail[trail.length - 1].den;
  function hereNow(next, menu) {
    const m = actors.me, near = k => !!k && !!k.stand && k.id === next.id && Math.hypot(k.x - m.x, k.z - m.z) < 3, by = menu ? null : world.doors.find(near) || (near(world.post) ? world.post : null), s = by ? by.stand : m;
    return { id: room.id, spot: { x: s.x, z: s.z, yaw: s.yaw, wide: !!by }, work: !by && m.art ? m.art.work.id : null };
  }
  function addressed(next) { const id = next.mine ? village.home() : next.owner.id; return byId.has(id) ? { id, spot: null, work: null, back: next.mine ? village.front(id) : null } : { id: 'garden', spot: null, work: null }; }
  // After a reload, out of the entry it was kept in. Anything may stand there.
  function keptWay(next) {
    const d = history.state && history.state.den, s = d && d.spot; if (!d || typeof d.id !== 'string' || !byId.has(d.id) || byId.get(d.id).kind === 'atelier' || next.kind !== 'atelier') return null;
    return { id: d.id, spot: s && [s.x, s.z, s.yaw].every(Number.isFinite) ? { x: s.x, z: s.z, yaw: s.yaw, wide: !!s.wide } : null, work: d.work || null, back: next.mine ? village.front(d.id) : null };
  }
  // (That room can have gone meanwhile: then the garden, as js/hall-atelier-room.js has it, or the main room.)
  function wayOut() {
    const c = came || {}, kept = byId.get(c.id), r = kept || byId.get('garden') || byId.get('main') || rooms[0];
    return { room: r, how: kept ? { at: c.work, to: c.spot, back: c.spot ? null : c.back || null } : {} };
  }
  function goOut() { return !moving && room.kind === 'atelier' ? cross(wayOut().room) : false; }
  let latch = false, leaving = null;                  // leaving: the card is up: {}
  function latchOn() { if (latch) return; latch = true; pushScreen(more => { latch = false; if (!more) askOut({ back: true }); }); }
  // The same while I am in here already. An entry added without a press — Escape is none — makes the browser pass over
  // all of ours, out of the hall: then it waits for the next one. (Until then Back goes where I was before.)
  function latchAgain() {
    const u = navigator.userActivation, here = room; if (!u || u.isActive) { latchOn(); return; }
    const on = e => { if (e.key === 'Escape') return; for (const type of ['pointerup', 'keydown']) removeEventListener(type, on, true); if (room === here && !moving && !anyOpen()) latchOn(); };
    for (const type of ['pointerup', 'keydown']) addEventListener(type, on, true);
  }
  function unlatch() { if (latch) { latch = false; popScreen(); } }
  // Where one can go from an atelier, always in this order: the yard in the village of whose atelier it is, mine or theirs; before my
  // tree in the garden; the hall — there into the room I came from, else the main room. [{ id, icon, text, note, go(), was }]; was: that
  // is where I was before. What is not there (no lot yet, a guest, somebody who is not to be listed) is left out.
  function waysOut() {
    const { room: to, how } = wayOut(), own = room.mine, yard = own ? village.home() && { id: village.home(), ...village.front(village.home()) } : room.owner && village.of ? village.of(room.owner.id) : null, name = !own && room.owner && room.owner.name, s = how.to || how.back, list = [], back = ['main', 'artist', 'gallery'].includes(to.kind), hall = back ? to : byId.get('main');
    if (yard && byId.has(yard.id)) list.push({ id: 'yard', icon: 'home', text: own ? tr('atelierWayYard') : name ? tr('atelierWayTheirs', { name }) : tr('atelierWayTheirsNoName'), note: tr(own ? 'atelierWayYardAt' : 'atelierWayTheirsAt'), was: to.id === yard.id && !!s && Math.hypot(yard.x - s.x, yard.z - s.z) < 4.6, go: () => { if (!moving) cross(byId.get(yard.id), null, false, { back: { x: yard.x, z: yard.z } }); } });
    const lane = H.gardenPlan && H.gardenPlan.LANE;
    if (byId.has('garden') && lane) list.push({ id: 'garden', icon: 'sprout', text: tr('atelierWayGarden'), note: tr(member() ? 'atelierWayGardenAt' : 'atelierWayGardenGuest'), was: to.kind === 'garden' && !to.village, go: () => { if (!moving) cross(byId.get('garden'), null, false, { ...lane.mine.stand, wide: true }); } });
    if (hall) list.push({ id: 'hall', icon: 'gallery', text: tr('atelierWayHall'), note: hall.title, was: back, go: back ? goOut : () => goTo('main') });
    return list;
  }
  // back: asked by Back, so that what it took away is laid there anew if I stay. door: I have walked up to it, and step away from it again then.
  async function askOut({ back = false, door = null } = {}) {
    if (back ? moving || room.kind !== 'atelier' : moving || knocking || anyOpen() || room.kind !== 'atelier') { if (back) history.back(); return; }
    const list = waysOut(); doorArmed = false; if (list.length < 2 || !panels.ways) { if (back) history.back(); else if (list[0]) list[0].go(); else goOut(); return; }
    if (back) { if (tray) tray.close(); world.enabled = false; } else cover();
    const here = room, card = leaving = {}, id = await panels.ways(list); if (leaving !== card) return;            // (gone meanwhile)
    leaving = null; const way = room === here && !moving ? list.find(w => w.id === id) : null; if (back && !way) latchAgain();
    if (way) way.go(); else if (door && room === here && !moving) stepIn(door);
  }
  function stepIn(d) { const f = forward(d.yaw), k = (d.reach || DOOR_RANGE) + 0.75, p = world.settle(d.x - f.x * k, d.z - f.z * k, H.BODY_R); walk({ x: p.x, z: p.z, yaw: H.util.turnTo(d.yaw + Math.PI, 0) }); }
  // menu: chosen from the list of rooms, not by a door. Then the village I live in is entered before my house.
  // still: somebody takes me along (js/hall-hands.js), as long as it says so.
  const taken = (still, f) => { towed = !!still; try { f(); } finally { towed = false; } };
  function goTo(id, menu = false, still = null) {
    const next = byId.get(id) || atelier.room(id); if (!next) { if (soon && OUTSIDE.test(id)) whenAll(goTo)(id, menu, still); return false; } if (next === room || moving) return;
    if (next.kind === 'atelier') { knock(next, menu === true, still); return; }
    taken(still, () => cross(next, null, menu === true));
  }
  // Into an atelier one is let in, or not: that is asked before the room I am in goes away.
  let knocking = false;
  async function knock(next, menu, still = null) {
    doorArmed = false; if (knocking) return; knocking = true; const here = room;
    try { const open = await atelier.knock(next); if (open === null && !next.mine) { if (world.shutHome) world.shutHome(next.owner.id); lane.gone(next.owner.id); village.gone(next.owner.id); } if (!open || room !== here || moving || anyOpen() || (still && !still())) return; } finally { knocking = false; }
    taken(still, () => cross(next, null, menu));
  }
  // spot: out of an atelier, the place in there where to stand: { x, z, yaw, wide }; or { back: { x, z } }: before the house that is there.
  function cross(next, at = null, menu = false, spot0 = null) {
    const from = room.id, yard = room.kind === 'garden', home = next.id === 'main'; if (tray) tray.close();      // its step of Back goes first, or the room's would go in its place
    if (covered) { covered = false; popScreen(); }
    if (next.kind === 'atelier' || room.kind === 'atelier') return through(next, at, menu, spot0);
    const arch = yard && world.doors.find(d => d.side && d.id === next.id), garth = outside(), ends = garth && (next.kind === 'garden' || next.kind === 'main'), spot = (menu && village.front(next.id)) || (garth === next ? trail[trail.length - 1].spot : null);
    sound.play('door'); const there = enter(next, { from: doorOf(next), at, back: spot, to: spot0 && 'x' in spot0 ? spot0 : null });                   // room is the new one from here on
    if (from === 'main') stepFrom(from);
    else if (yard && (next.kind === 'artist' || next.kind === 'gallery' || arch)) stepFrom(from, arch && { x: arch.x, z: arch.z });
    else if (home ? trail.length : ends) stepsBack(home ? trail.length : 1);
    else syncUrl();
    return there;
  }
  // Before one of the shops (js/hall-shops.js), at once: false if that cannot be now.
  function toShop(to, id) {
    const next = byId.get(id); if (!next || moving || knocking) return false;
    if (room === next) { curtain(() => { putMe(to); world.turnTo(to.yaw); }); return true; }
    cross(next, null, false, to); return true;
  }
  // Whatever lies over the hall is put away, and arranging ends as when one leaves: saved.
  function closeAll() { for (const p of layers()) if (p.isOpen) p.close(); uncover(); }
  // Whatever I am at ends, and my hands are free (js/hall-water.js).
  function putAway() { if (eating) stopEating(); dance.stop(); hands.drop(); if (tray) tray.close(); if (garden.putDown) garden.putDown(); life.unpick(); if (actors.me.seat) actors.stand(); bound = craving = wish = null; given = null; soakFor = 0; }
  function finish() {
    if (anyOpen()) closeAll(); water.drop(); monster.drop(); blots.drop();
    if (atelier.arranging && atelier.shop) atelier.shop.arrange(false); if (myYard.arranging) { myYard.leave(); myYard.enter(room); }
  }
  // Into an atelier, out of one, or from one to the next. Out to any other room than the one I came from is, for the steps
  // of Back, like going there from that one.
  function through(next, at, menu, spot = null) {
    const from = room.id, inn = room.kind === 'atelier'; sound.play('door');
    if (next.kind === 'atelier') { if (!inn) came = hereNow(next, menu); const there = enter(next, { from }); if (inn) syncUrl(); else { stepFrom(from, null, true); latch = false; latchOn(); } return there; }
    const way = wayOut(), was = way.room, step = inDen() ? 1 : 0, last = trail[trail.length - 1 - step], garth = last && (byId.get(last.id) || {}).kind === 'garden' ? byId.get(last.id) : null, front = menu || (room.mine && was !== next) ? village.front(next.id) : null;
    let how = { at }, n = step;
    if (was === next && at == null) how = front ? { back: front } : way.how;
    else {
      how.back = front || (garth === next ? last.spot : null);
      if (step && (was.id === 'main' ? next.id !== 'main' : was.kind === 'garden' && (next.kind === 'artist' || next.kind === 'gallery'))) { n = 0; trail[trail.length - 1].den = false; }
      else if (next.id === 'main') n = trail.length;
      else if (garth && next.kind === 'garden') n++;
    }
    if (spot) how = spot.back ? spot : { to: spot };
    const there = enter(next, { from, ...how }); unlatch(); if (n) stepsBack(n); else syncUrl();
    return there;
  }

  // ---------- the others ----------
  // No name in it: visitors are strangers to one another here (js/hall-net.js),
  // until both of them have waved (js/hall-greet.js).
  function myState() { const m = actors.me; return { look: mine.look, x: m.x, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, seat: m.seat ? m.seat.id : null, eat: m.eat, path: m.path || hands.path || null, c: mates.c, hand: hands.wire, mat: picnic.wire(null) }; }
  function onPeer(id, state, isNew) { actors.peer(id, state, isNew); if (state.dance !== undefined) dance.told(id, state.dance); if (soon) states.set(id, { cat: state.cat || null, mat: state.mat }); mates.others(id, state.cat || null); if (state.mat && !moving) picnic.told(id, state.mat); if (isNew && panels) panels.recount(); }
  function onAct(id, act) {
    if (act.type === 'flower') {
      const a = world.arts.find(k => String(k.work.id) === String(act.work)); if (!a) return;
      actors.gesture(id, 'flower'); flowers.plant(a.work.id, i => world.flowerSpot(a, i)); bump(a.work.id, false);
    } else if ((act.type === 'cat' || act.type === 'pet') && typeof act.cat === 'string') { if (life.visitor && life.visitor(id, act)) named(id, null, 12);      // the cat of the house (js/hall-cat-life.js)
    } else if (act.type === 'cat') {
      const spot = cats && cats.feed(act); if (spot) actors.treat(id, act.key, spot, Date.now() - act.at);
    } else if (act.type === 'pet') {
      const spot = cats && cats.pet({ ...act, who: id }); if (spot) actors.pet(id, spot);
    } else if (act.type === 'water' && act.do === 'open') water.heard(id, act);      // (a water fight; the other is the watering of plants)
    else if (act.type === 'water') garden.heard(id, act);
    else if (act.type === 'pot') { if (garden.moved) garden.moved(id, act); }
    else if (act.type === 'box') { if (!moving && box.on && boxFor().id !== id) { const p = actors.peers.get(id); actors.offer(id, box.at); intoBox(act.key, p); if (boxMine()) { named(id, null, 12); unpack(greet ? 4200 : 2200); } } }
    // What they say is only shown. Whether something is mine now the database knows.
    else if (act.type === 'present') { if (moving) return; const forMe = act.to === me.id; actors.present(id, forMe ? null : act.to, act.key); if (forMe) { named(id, null); unpack(greet ? 4200 : 1800); } }
    else if (act.type === 'invite' || act.type === 'fit') { if (!moving) { atelier.heard(id, act); if (act.type === 'fit') { village.heard(); draw.heard(id); } } }
    else if (act.type === 'yard') { if (!moving) village.heard(true); }
    else if (act.type === 'jump') { if (!moving) jump.heard(id, act); }
    else if (act.type === 'picnic') { if (!moving) picnic.heard(id, act); }
    else if (act.type === 'dance') { if (!moving) dance.heard(id, act); }
    else if (act.type === 'mate') { if (!moving && !(actors.low && actors.low(id, act))) mates.heard(id, act.do); }
    else if (act.type === 'wave') { if (greet && !moving && greet.heard(id, act, !guide.on && !anyOpen())) facing(id); }
    else if (act.type === 'spot') { if (!moving) spot.heard(id, act); }
    else if (act.type === 'hand') { if (!moving) hands.heard(id, act, !anyOpen() && !guide.on); }
    else if (act.type === 'feel') { if (feel && !moving) feel.heard(id, act, !anyOpen() && !guide.on); }
    else if (act.type === 'share') {
      const forMe = act.to === me.id, m = actors.me, p = actors.peers.get(id);
      if (!forMe) { actors.share(id, act.to, act.key); return; }
      // Mine is a share of theirs: nothing comes into my bag, I eat it here and
      // now — unless I am on my way somewhere, or have my hands full.
      if (moving || eating || !p || m.walking || m.hop || m.path || m.petting || craving || wish || Math.hypot(p.x - m.x, p.z - m.z) > COMPANY_RANGE + 1) return;
      begin(act.key, true); if (H.powers) H.powers.heard(act.deal); together(id); actors.share(id, null, act.key); named(id, null); say(tr('hallGot', { item: window.hallItemName(act.key) }), 5);
    }
  }
  // Who it is from is seen by whoever gets something, and the giver sees their own name.
  // within: metres; the box may be far from where they stand.
  function named(from, to, within) { if (greet) greet.given(from, to, within); }
  // We have both waved: the buttons make room for a moment, and the camera shows us both.
  function facing(id) {
    const m = actors.me, p = actors.peers.get(id); if (!p) return; handing = performance.now() + 2600;
    if (world.hand > 1.5 && !anyOpen()) world.across(m, p, m.seat ? m.seat.yaw : null, [...actors.peers.values()].filter(o => o !== p), true);
  }
  function hello() { const p = pal; if (p && guest()) { ask('hello'); return; } if (p && greet.wave(p.id)) facing(p.id); }
  // One of js/hall-feelings.js. With somebody beside me it is said to them, and for a kind word the camera shows us both.
  function toTell() { const n = actors.nearest(TELL_RANGE); return n ? n.id : null; }
  function express(key) {
    const to = H.feelingTold(key) ? toTell() : null, done = feel.show(key, to);
    if (done !== false && to != null && H.feeling(key).group === 'praise') facing(to);
    return done;
  }
  // Jumping (js/hall-jump.js): the hall is not what is being looked at; and I have nothing in hand that speaks against it.
  const shut = () => anyOpen() || arranging() || atelier.covers || !world.enabled || !!document.querySelector('.modal-overlay.open');
  const mayJump = () => { const m = actors.me; return !moving && !shut() && !guide.on && !eating && !m.seat && !m.hop && !m.petting && !garden.pouring && !dance.on && !(tray && tray.isOpen); };
  // Why I cannot dance just now (js/hall-dance.js), or null.
  function noDance() { const m = actors.me; return moving || m.seat || m.hop ? 'danceSeat' : eating || m.petting || garden.pouring || m.walking || m.path ? 'danceBusy' : null; }
  // The word beside the number is apart from it: a narrow phone shows the number only (css/hall.css).
  const watching = () => !!me.isAdmin && mine.signedIn;
  function openPeople() {
    if (moving || anyOpen() || arranging() || !watching()) return; cover();
    panels.people({ guests: () => net.guests || 0, go: seeker ? (id, at) => seeker.to(id, at) : null, find: async quick => {
      const here = room.id, at = quick ? new Map([me.id, ...[...actors.peers.keys()].filter(id => !passing(id))].map(id => [id, here])) : await net.whereabouts(rooms.map(r => r.id)), order = rooms.map(r => r.id);
      const rank = ([id, r]) => (id === me.id ? -2 : r === here ? -1 : r === null ? 1e6 : order.indexOf(r));
      return [...at].sort((a, b) => rank(a) - rank(b)).map(([id, r]) => ({ id, room: r, here: r === here, place: r === null ? '' : ((byId.get(r) || (r === here ? room : null)) || {}).title || '' }));
    } });
  }
  // To somebody picked from that list (js/hall-seek.js). In the room I am in already it is for a moment as if I came in anew.
  let seeker = null, masked = false;
  async function curtain(f) {
    const here = room, wait = ms => pause(reduced ? 0 : ms); moving = masked = true; root.classList.add('changing'); await wait(260); if (room !== here) { masked = false; return; }
    try { f(); } catch (e) { console.error('hall seek error:', e); } finally { await wait(340); masked = false; if (room === here) { root.classList.remove('changing'); moving = false; } }
  }
  function putMe(s) { if (eating) stopEating(); dance.stop(); hands.drop(); actors.place(s.x, s.z, s.yaw); actors.me.face = s.yaw; doorArmed = false; soakFor = 0; bound = craving = wish = null; }
  function showPeople() {
    // To an admin, how many there are in all the rooms together; pressed, it says who and where.
    const may = watching() && !!net && net.online, n = !net ? 1 : may ? Math.max(net.heads || 0, net.count) : net.count, el = $('hallPeople'), [before, after] = tr(may ? 'hallPeopleAll' : 'hallPeople', { n: '|' }).split('|'), word = document.createElement('i');
    el.hidden = n < 2 && !may; word.textContent = after || ''; el.lastElementChild.replaceChildren(before + n, word);
    const all = el.parentElement; all.classList.toggle('ask', may);
    if (may) { all.setAttribute('role', 'button'); all.tabIndex = 0; } else { all.removeAttribute('role'); all.removeAttribute('tabindex'); }
  }

  // ---------- what the visitor does ----------
  // What asks the server (a flower, a snack) is done one at a time: a second
  // tap before the answer has come would otherwise take a second snack out.
  let busy = false;
  const once = f => async () => { if (busy) return; busy = true; try { await f(); } finally { busy = false; } };
  function wire() {
    // While I am on my way to one of the lane's houses or before it, nobody else moves in (js/hall-world.js).
    // (Where one stands who has come out of it is up to 4.5 away.)
    // (In the village everybody has a house for good.)
    world.homeKept = k => { if (room.village) return false; const m = actors.me, to = m.path && m.path[m.path.length - 1], off = q => Math.hypot(q.x - k.x, q.z - k.z); return off(m) < 4.8 || (!!to && off(to) < 2.3); };
    world.catsWide = c => !garden.holding && !arranging() && (!c.mate || c.mine || c === mates.host);
    world.onTap = (hit, e) => {
      if (jump.tap(hit, e)) { sound.unlock(); return; }
      if (hit && hit.kind !== 'cat') life.unpick(); else if (hit && hit.cat.mine) knowsMine();
      if (!moving && (water.tap(hit, e) || monster.tap(hit, e) || blots.tap(hit, e))) { sound.unlock(); return; }
      if (soon && hit && hit.kind === 'post') { whenAll(world.onTap)(hit, e); return; }
      sound.unlock(); if (!hit || moving || (!arranging() && draw.tap(hit)) || myYard.tap(hit) || garden.tap(hit) || atelier.tap(hit) || pads.tap(hit) || village.tap(hit) || lane.tap(hit)) return;
      if (hit.kind === 'folk') { talk.tap(hit.key); return; }
      if (hit.kind === 'workshop') { workshop.tap(); return; }
      if (hit.kind === 'shop') { shops.tap(hit.shop); return; }
      if (box.tap(hit)) { if (atBox() && !actors.me.walking) whenAll(once(givePresent))(); else toBox(true); return; }
      if (hit.kind === 'art') { if (actors.me.art === hit.art && !actors.me.walking) openViewer(hit.art); else walkToArt(hit.art); }
      else if (hit.kind === 'cat' && hit.cat.neighbour) { life.unpick(); neighbours.tap(hit.cat); }
      else if (hit.kind === 'cat' && (hit.cat.mate || life.on)) { if (!hit.cat.mate) life.tap(hit.cat); else if (!life.tap(hit.cat.mine ? 'mine' : hit.cat)) mates.tapped(hit.cat); }
      else if (hit.kind === 'cat') { const p = actors.me.petting; if (hit.cat.eating || eating) toCat(hit.cat); else if (!p || p.cat !== hit.cat) visit(hit.cat); }      // (my hand is on it already)
      else if (hit.kind === 'seat') toSeat(actors.freeSeat(hit.seat.x, hit.seat.z, 2.2));
      else if (hit.kind === 'door') { const d = hit.door, f = forward(d.yaw); walk({ x: d.x - f.x * 0.7, z: d.z - f.z * 0.7, yaw: d.yaw }, () => { if (anyOpen()) return; if (room.kind === 'atelier') askOut({ door: d }); else goTo(d.to || d.id); }); world.turnTo(d.yaw); }      // (the menu may have been opened on the way: not from under it)
      else if (hit.kind === 'floor') walk({ x: hit.x, z: hit.z });
    };
    // On the window: walking by keys alone leaves the focus outside the hall. A
    // finger counts as a tap for the browser only when it is lifted.
    for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => sound.unlock(), { passive: true, capture: true });
    $('hallPrev').onclick = () => step(-1); $('hallNext').onclick = () => step(1);
    $('hallTitle').onclick = () => { const a = gazing(); if (a) openViewer(a); else if (draw.gaze) draw.look(); else if (!garden.zone && !atelier.here) step(1); };
    $('hallHome').onclick = () => { if (room.kind === 'atelier') { askOut(); return; } const yard = room.kind === 'garden' ? null : outside(); goTo(yard ? yard.id : 'main'); };
    const where = $('hallPeople').parentElement; where.onclick = () => { if (where.classList.contains('ask')) openPeople(); };
    where.onkeydown = e => { if ((e.key === 'Enter' || (e.key === ' ' && jump.byKeys)) && where.classList.contains('ask')) { e.preventDefault(); openPeople(); } };
    const mute = $('hallSound'), showMute = () => { mute.setAttribute('aria-pressed', String(sound.muted)); mute.setAttribute('aria-label', tr(sound.muted ? 'hallSoundOn' : 'hallSoundOff')); mute.firstElementChild.className = `hi hi-sound${sound.muted ? '-off' : ''}`; };
    mute.onclick = () => { sound.setMuted(!sound.muted); sound.unlock(); showMute(); }; showMute();
    $('hallMenu').onclick = () => { if (!guide.takes('menu')) whenAll(openMenu)(); }; $('hallCloset').onclick = () => { if (!guide.takes('closet')) openCloset(); };
    const leaveFlower = once(() => placeFlower(actors.me.art)); $('hallFlower').onclick = () => { if (draw.here) draw.flower(); else if (!guide.takes('flower')) leaveFlower(); };
    can.view.onclick = sure(() => { const a = gazing(); if (a) openViewer(a); }); can.flower.onclick = sure(() => { if (!guide.takes('flower')) leaveFlower(); });
    can.room.onclick = sure(() => { const r = leadTo(); if (r) goTo(r.id); }); can.snack.onclick = sure(once(snack)); can.give.onclick = sure(whenAll(once(givePresent))); can.wave.onclick = sure(hello); can.pet.onclick = sure(() => { if (cat) visit(cat); }); can.feed.onclick = sure(once(() => feedCat()));
    $('hallAskYes').onclick = once(async () => { const p = $('hallAsk').dataset.peer; hideAsk(); if (eating) await share(p); });
    $('hallAskNo').onclick = hideAsk;
    viewer.onClose = () => { const step = overCard; overCard = null; if (step && !step.left) popScreen(); uncover(); };
    closet.onLook = look => { mine.look = look; if (garden.on) garden.wear(); else actors.dress(look); keep(); };
    closet.onTurn = turnAway; closet.onClose = () => { unpose(); uncover(); }; closet.onSignIn = kind => { ask(kind); };
    panels.onClose = join.onClose = uncover; if ($('hallLogin')) $('hallLogin').onclick = () => { ask('hello'); };
    addEventListener('keydown', e => { if (e.key === 'Escape' && !anyOpen() && !$('hallAsk').hidden) hideAsk(); });
    // Without a pointer: Enter talks to whoever of the village is beside me, or else presses my cat, as a finger would. (Walking by keys may leave the focus on the page itself.)
    addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target !== $('hallCanvas') && e.target !== document.body)) return;
      if (moving || anyOpen() || arranging() || guide.on || garden.holding || atelier.covers || document.querySelector('.modal-overlay.open')) return; if (talk.press()) { e.preventDefault(); return; } if (!life.by) return; e.preventDefault(); knowsMine(); life.tap('mine');
    });
  }
  let bound = null;                 // the artwork I am on my way to
  function walk(to, then) { bound = craving = wish = null; actors.walkTo(to, then); }
  function toSeat(s) { if (s) walk({ x: s.x + forward(s.yaw).x * 0.6, z: s.z + forward(s.yaw).z * 0.6, yaw: s.yaw }, () => actors.sit(s)); }
  // Up to a cat, never through it: I stop `near` metres before it, on my side if there is room for me there, or only
  // turn to it when I am there already. One that lies on a bench gets me beside it.
  const beCat = c => !!actors.me.seat && c.y > 0.2 && Math.hypot(c.x - actors.me.x, c.z - actors.me.z) < 1.05;       // I sit next to it
  function toCat(c, near = CAT_STOP) {
    if (beCat(c)) return; const s = c.y > 0.2 ? actors.freeSeat(c.x, c.z, 1.1) : null; if (s) { toSeat(s); return; }
    const m = actors.me, a = Math.atan2(m.x - c.x, m.z - c.z), d = clamp(Math.hypot(m.x - c.x, m.z - c.z), 0.6, near), others = [...actors.peers.values()]; let to = null, least = Infinity;
    for (const by of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const p = world.settle(c.x + Math.sin(a + by) * d, c.z + Math.cos(a + by) * d, H.BODY_R), off = Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - d) + Math.abs(by) * 0.04 + others.reduce((n, o) => n + Math.max(0, 0.95 - Math.hypot(o.x - p.x, o.z - p.z)), 0);
      if (off < least) { least = off; to = p; }
    }
    walk({ x: to.x, z: to.z, yaw: H.util.heading(to.x, to.z, c.x, c.z) });
  }
  function walkToArt(art) { bound = art; craving = wish = null; world.turnTo(art.stand.yaw); actors.walkTo(actors.spotFor(art) || art.stand, () => { bound = null; }); }
  // The next artwork along the walls, counted from `from`: the one shown
  // large, the one I am walking to, the one before me, or the nearest. After a
  // room's last one comes the first of the next room, and so on through the
  // whole hall: the main rooms, the artists' (js/hall-core.js), and from the
  // beginning. The artists' order changes every hour; mine is that of the doors
  // I saw in the main room last, or a room would be left out, or come twice,
  // when the clock strikes on the way. -> { art } in here, { next: Room, work } in another
  // one, or null. From the middle of the floor nobody is sent out of the room.
  let hour = null;
  const tour = () => [...rooms.filter(r => r.kind === 'main'), ...(H.artistRooms ? H.artistRooms(rooms, hour) : [])].filter(r => r.works.length);
  function onward(d, from) {
    const list = world.arts, m = actors.me; if (!list.length || moving) return null;
    const i = list.indexOf(from || (m.path && bound) || m.art), round = i < 0 || list[i + d] ? [] : tour(), n = round.length, here = round.findIndex(r => r.id === room.id);
    if (n > 1 && here >= 0) { const next = round[(here + d + n) % n]; return { next, work: next.works[d > 0 ? 0 : Math.min(120, next.works.length) - 1] }; }      // (a room hangs 120 at most: MOST, js/hall-world.js)
    const near = i >= 0 ? i : list.reduce((b, a, k) => (Math.hypot(a.stand.x - m.x, a.stand.z - m.z) < Math.hypot(list[b].stand.x - m.x, list[b].stand.z - m.z) ? k : b), 0) - (d > 0 ? 1 : 0);
    return { art: list[(near + d + list.length) % list.length] };
  }
  function step(d) { if (atelier.here) { if (!moving && !anyOpen() && atelier.stroll) atelier.stroll(d); return; } if (draw.here) { draw.step(d); return; } const to = onward(d); if (!to) return; if (to.art) walkToArt(to.art); else into(to); }
  // Straight before that picture; where I am now is said once I am there.
  let placed = null;                // what was said of the room then: not in the one after it
  async function into({ next, work }) {
    await cross(next, work.id); if (room !== next || moving || viewer.isOpen) return;
    const n = next.works.length; say(placed = tr(n === 1 ? 'hallRoomWork' : 'hallRoomWorks', { room: next.title, n }), 5);
  }
  // Whether the arrows lead out of the room is seen on them: a small door.
  let signs = null;
  function showWay() {
    signs = signs || [[$('hallPrev'), -1], [$('hallNext'), 1]].map(([el, d]) => { const mark = document.createElement('span'); mark.className = 'hi hi-door hall-beyond'; mark.setAttribute('aria-hidden', 'true'); mark.hidden = true; el.append(mark); return { el, d, mark, usual: el.getAttribute('aria-label'), id: null }; });
    for (const s of signs) {
      const den = atelier.way ? atelier.way(s.d) : null, to = den ? null : onward(s.d), next = (to && to.next) || null, id = den ? `den ${den.name}` : next && next.id; if (id === s.id) continue;      // (in somebody else's atelier: to the next one in the village)
      s.id = id; s.mark.hidden = !next && !den; s.mark.className = `hi hi-${den ? 'home' : 'door'} hall-beyond`; s.el.setAttribute('aria-label', den ? tr(s.d > 0 ? 'villageNext' : 'villagePrev', { name: den.name }).replace(/:\s*$/, '') : next ? tr(s.d > 0 ? 'hallNextRoom' : 'hallPrevRoom', { room: next.title }) : s.usual);
    }
  }

  function flowerState(work) {
    const f = flowerInfo.get(work.id) || { live: 0, mine: false }, own = mine.signedIn && work.artistId === me.id;
    return { live: f.live, mine: f.mine, total: own && totals ? totals.get(work.id) || 0 : null, can: !own && !f.mine };
  }
  let shown = null;                 // the artwork in the large view
  // The place somebody pressed in the large view, sewn onto my clothes. Answers
  // with the piece and a picture of me in it, or null when it cannot be worn.
  async function sew(work, patch) {
    const piece = await H.patches.piece(patch); guide.told('sewn', !!piece); if (!piece) return null;
    mine.look = { ...mine.look, patches: H.cleanPatches([...(mine.look.patches || []), patch]) };
    actors.dress(mine.look); keep(); sound.play('absorb'); if (guest()) soaked.add(work.id);
    let photo = null; try { photo = await H.doll.portrait({ THREE, renderer: world.renderer, look: mine.look, size: 256, paint: painted() }); } catch (e) { console.error('hall portrait error:', e); }
    return { piece, photo };
  }
  function openViewer(art, go = false) {                // go: my doll walks there, too (the large view's ‹ ›)
    if (moving) return; if (!mayView(art.work)) { askView(art, go); return; }
    if (go) walkToArt(art); showLarge(art);
  }
  function showLarge(art) {
    cover(); shown = art;
    // (Coming from another room it is up before that room is: then it is only known which work it will be.)
    const work = art.work, elsewhere = work.artistId && room.id !== work.artistId && byId.has(work.artistId), here = () => world.arts.find(a => a.work.id === work.id) || art;
    viewer.open(work, {
      flowers: flowerState(work), onFlower: once(() => placeFlower(here())), onSew: settings.hallPatternEnabled === false || !H.patches ? undefined : patch => sew(work, patch),
      onRoom: elsewhere ? () => { viewer.close(); goTo(work.artistId); } : undefined,
      onStep: garden.zone ? undefined : d => { const to = onward(d, here()); if (!to) return; if (to.art) openViewer(to.art, true); else largeInto(to); },
    });
  }
  // On into the next room without the large view being closed: its first picture
  // is up at once, and the room is built behind it. The room's step of Back
  // and the view's come in the same order as ever.
  async function largeInto(to) {
    const { work } = to, app = !!window.WeavoAppBridge;
    if (!mayView(work)) {
      const seen = seenWorks(); if (app) note('asked', 'view'); await ask(app ? 'viewFree' : seen.length ? 'view' : 'viewFirst', { work, seen });
      if (!app || moving || !viewer.isOpen) return;
    }
    into(to); showLarge({ work });
  }
  // One of the artworks that have gone into a plant, seen from the garden: over
  // its card, which is there again afterwards, with my doll where it stood.
  let overCard = null;
  async function viewWork(work, works) {
    if (moving) return; const app = !!window.WeavoAppBridge;
    if (!mayView(work)) { const seen = seenWorks(); if (app) note('asked', 'view'); await ask(app ? 'viewFree' : seen.length ? 'view' : 'viewFirst', { work, seen }); if (!app || moving) return; }
    // Over a plant's card, or in a talk, the picture is a step of Back of its own: closing it leads back to the card.
    if ((garden.isOpen || talk.isOpen) && !overCard) { const step = overCard = { left: false }; pushScreen(() => { step.left = true; viewer.close(); }); }
    cover(); shown = null; const i = works.indexOf(work), home = work.artistId && byId.has(work.artistId);
    viewer.open(work, {
      flowers: { ...flowerState(work), can: false }, onSew: settings.hallPatternEnabled === false || !H.patches ? undefined : patch => sew(work, patch),
      onRoom: home ? () => { viewer.close(); garden.close(); if (talk.isOpen) talk.close(); goTo(work.artistId); } : undefined,
      onStep: works.length > 1 ? d => viewWork(works[(i + d + works.length) % works.length], works) : undefined,
    });
  }
  // ---------- the mini games on the pads of the garden (js/hall-garden-pads.js) ----------
  // From the menu, the wardrobe or a bag, wherever in the hall I am.
  function toPads() { for (const p of [closet, panels]) if (p.isOpen) p.close(); if (moving) return; pads.lead(); if (garden.zone !== 1) goTo('garden'); }
  // An artwork I have played with, seen large; one that does not hang in the hall on its own page.
  function seePlayed(row) {
    const id = String(row.id), work = rooms.flatMap(r => r.works).find(w => String(w.id) === id);
    if (work) viewWork(work, [work]); else location.href = artworkUrl(id);
  }
  // What a finished game has given is in the wardrobe, or in the bag, at once.
  function won({ key, already }) { const i = window.hallItem(key); if (i && !already) mine.items.set(key, i.slot === 'snack' || i.slot === 'cat' ? (mine.items.get(key) || 0) + 1 : 1); }

  // What lay in a little parcel (js/hall-treasure.js).
  function found(r) { if (r.kind === 'item') won({ key: r.key }); else if (r.kind === 'atelier') { if (atelier.found) atelier.found(r.key); } else if (H.fruits && r.have != null) H.fruits.set(r.have); }

  // My doll close up, turned to where nothing hides it, in the part of the
  // screen the wardrobe leaves free (or the card about the colours on it).
  // faced: the way it looked before; front: the way to the camera, once it has shown its back; seen: the way the camera
  // is told it looks, as long as that is not so — the camera would go round with it — and until it is back or there
  // (it goes half a turn round the doll: the least change on the way could send it round the other side).
  let faced = null, front = null, seen = null, seenTo = 0, seenTill = 0;
  function pose() {
    dance.stop(); bound = craving = wish = front = null; actors.stop(); actors.stand(); actors.plain = true; cover(); root.classList.add('dressing');
    const m = actors.me, was = seen != null ? seenTo : m.yaw, yaw = world.closeUp({ x: m.x, z: m.z, yaw: was }); if (yaw != null && !m.hop) { faced = was; m.face = yaw; if (seen != null) { seenTo = yaw; seenTill = performance.now() + 900; } }
  }
  // A cape is seen from behind: its back, and a little of its face.
  function turnAway(away) {
    const m = actors.me; if (!away && front == null) return;
    if (front == null) { seenTo = front = m.hop ? m.hop.to.yaw : m.face != null ? m.face : m.yaw; if (seen == null) seen = m.yaw; }
    m.face = away ? front + 2.5 : front; if (m.hop) m.hop.to = { ...m.hop.to, yaw: m.face };      // (still getting up from a bench)
  }
  function unpose() { actors.plain = false; world.closeUp(null); const to = faced != null ? faced : front; if (to != null) actors.me.face = to; if (seen != null) { seenTo = to; seenTill = performance.now() + 900; } faced = front = null; root.classList.remove('dressing'); }
  function openCloset() { if (moving) return; pose(); closet.open(wardrobe()); }
  function openMenu() {
    if (moving) return; cover();
    const own = atelier.room('atelier'), near = [own, village.home() && byId.get(village.home())].filter(Boolean), others = rooms.filter(r => !near.includes(r)), listed = [others[0], ...near, ...others.slice(1)];       // mine second, right after the main room, and then the village I live in
    panels.menu({ rooms: byId.has(room.id) ? listed : [...listed, room], current: room.id, count: net.count, signedIn: mine.signedIn, flowers: mine.signedIn && me.memberType === 'artist' ? mine.flowers : null, items: mine.items, ready: mine.ready, gift: gift(), cat: life.cat, onCat: life.on ? () => life.find() : null, onPeople: watching() ? openPeople : null,
      activity: chosen => activity.row(chosen(activity.about)), onVillage: atelier.villageOn ? atelier.village : null, onPhotos: book.open ? () => openBook() : null, onDraw: draw.book ? () => draw.book() : null, onTips: tips.open, onShop: H.shops && H.shops.on(settings) ? kind => H.shops.go(kind) : null, onShown: mine.signedIn && H.photoData && H.photoData.withPeople && H.photoData.withPeople(settings) ? on => H.photoData.shown(on) : null, monster: monster.menu(), onGuests: net.canShow ? on => net.shown(on) : null, onRoom: id => goTo(id, true), onCloset: openCloset, onBag: openBag, onSignIn: kind => { ask(typeof kind === 'string' ? kind : 'hello'); }, onStory: guide.story || null, onHelp: () => { cover(); panels.help({ garden: garden.on, atelier: atelier.on, village: rooms.some(r => r.village), drawing: !!draw.book, onGuide: settings.hallGuideEnabled === false || !H.guide ? null : kind => { if (room.kind === 'atelier' && kind === 'hall') goTo('main'); guide.start(kind); } }); } });
  }
  // My snacks, or the cat's treats: the one I pick is eaten, or taken to the cat.
  async function openBag(slot) {
    const whom = slot === 'cat' && life.on && life.whom ? life.whom() : null;            // (named in the bag, and so it stays that one)
    cover(); const key = await panels.bag({ slot, items: mine.items, ready: mine.ready, line: whom && whom.line }); uncover(); if (!key || moving) return;
    if (H.picnicPlan && key === H.picnicPlan.LUNCH) { const p = typeof picnic === 'undefined' ? null : picnic; setTimeout(() => { if (p && p.open && !moving && !anyOpen()) p.open(); }, 60); return; }        // (the panel is gone first)
    if (slot !== 'cat') { haveSnack(key); return; } if (life.on) { life.bag(key, whom || undefined); return; }
    const n = cats && cats.nearest(actors.me.x, actors.me.z); if (n) visit(n.cat, key); else say(tr('hallCatNone'), 5);
  }

  // ---------- flowers ----------
  function bump(id, byMe) { const f = flowerInfo.get(id) || { live: 0, mine: false }; flowerInfo.set(id, { ...f, live: f.live + 1, mine: f.mine || byMe }); }
  async function placeFlower(art) {
    if (!art) { say(tr('hallFlowerNear')); return; }
    if (!me.id) { ask('flower', { work: art.work }); return; }
    const work = art.work, r = await H.data.placeFlower(work.id);
    if (r.ok) {
      activity.stir(); garden.putDown(); bump(work.id, true); sound.play('flower'); say(tr('hallFlowerPlaced')); net.act({ type: 'flower', work: work.id });
      actors.gesture(null, 'flower'); if (world.arts.includes(art)) flowers.plant(work.id, i => world.flowerSpot(art, i));
    } else {
      if (r.reason === 'already') flowerInfo.set(work.id, { ...(flowerInfo.get(work.id) || { live: 1 }), mine: true });
      const text = tr({ already: 'hallFlowerAlready', own: 'hallFlowerOwn' }[r.reason] || 'hallFlowerFailed'); say(text); if (viewer.isOpen) toast(text);
    }
    if (viewer.isOpen && shown && shown.work.id === work.id) viewer.setFlowers(flowerState(work));    // (another one may be up by now)
  }

  // ---------- snacks ----------
  // How many of a kind I have, and the first of them.
  function stock(slot) { let n = 0, key = null; for (const i of window.HALL_ITEMS) if (i.slot === slot) { const own = mine.items.get(i.key) || 0; if (own > 0) { n += own; key = key || i.key; } } return { n, key }; }
  function took(key, left) { mine.items.set(key, Math.max(0, left)); }
  // One button, two uses: on a bench it takes a snack out to eat; on foot,
  // with somebody beside me, it shares one.
  async function snack() {
    if (!me.id) { ask('snack'); return; }
    if (!stock('snack').n) { say(tr('hallSnackNone'), 4); return; }
    const seated = !!actors.me.seat, near = seated ? null : beside;
    if (!seated && !near) { say(tr('hallSnackSeatFirst'), 4); return; }
    if (seated && eating) return;
    cover();
    const key = await panels.pickSnack({ items: mine.items, title: seated ? tr('hallSnackEatTitle') : tr('hallSnackShareTitle') });
    uncover(); if (!key) return;
    if (seated) await eat(key); else await share(near.id, key);
  }
  async function eat(key) {
    if (!actors.me.seat || eating) return;
    // Out it comes, and back in if the answer is no: somebody who stands up
    // before the answer would otherwise lose a snack without having seen it.
    begin(key);
    const r = await H.data.eatSnack(key);
    if (r.ok) { took(key, r.left); if (H.powers) H.powers.got(r); } else { stopEating(); say(tr('hallSnackFailed')); }
  }
  // By oneself that is done on a bench; a snack that is shared may also be eaten standing, side by side.
  function begin(key, shared = false) { eating = { key, left: H.MEAL, shared, seat: actors.me.seat }; asked = new Set(); actors.eat(key); sound.play('eat'); }
  // The camera goes round to our side, or I would only see my own back. Not out of the hand of whoever is turning it.
  function together(id) {
    const m = actors.me, p = actors.peers.get(id); if (!eating || !p) return; eating.along = id;
    if (world.hand > 1.5) world.across(m, p, m.seat ? m.seat.yaw : null, [...actors.peers.values()].filter(o => o !== p), true);
  }
  // Whom I am eating with, while they are still beside me.
  function mate() { const m = actors.me, p = !moving && eating && eating.along && actors.peers.get(eating.along); return p && Math.hypot(p.x - m.x, p.z - m.z) < COMPANY_RANGE + 1.3 ? p : null; }
  // Picked from the menu: on a bench it is eaten at once, else I sit down on the nearest one first.
  function haveSnack(key, tries = 2) {
    const m = actors.me; if (eating) { say(tr('hallSnackOne'), 4); return; }
    if (m.seat) { if (busy) craving = { key, tries }; else once(() => eat(key))(); return; }      // (as soon as the server has answered)
    const s = actors.freeSeat(m.x, m.z, 99); if (!s || !tries) { say(tr('hallSnackNoSeat'), 4); return; }
    toSeat(s); craving = { key, tries: tries - 1 }; say(tr('hallSnackToSeat', { item: window.hallItemName(key) }), 4);
  }
  function stopEating() { eating = null; actors.eat(null); hideAsk(); }
  // One snack for two: both eat it at the same time, and then it is gone. The
  // one I am eating already was paid for when it came out, and begins anew, so
  // that we finish together; standing beside somebody I take one out for us.
  // What it helps with (js/hall-treasure.js) it does for both: the database is told whom I share with.
  async function share(toId, key = null) {
    const half = !key, deal = H.powers && H.powers.on() ? H.powers.deal() : null; if (half ? !eating : eating) return;
    if (half) { key = eating.key; eating.left = H.MEAL; eating.shared = true; if (deal) H.data.eatSnack(key, toId, true).then(r => H.powers.got(r, deal)); }
    else {
      const r = await H.data.eatSnack(key, deal ? toId : null); if (!r.ok) { say(tr('hallSnackFailed')); return; }
      took(key, r.left); if (deal) H.powers.got(r, deal); const m = actors.me; if (moving || m.walking || m.hop || eating) return;
      begin(key, true);
    }
    if (!actors.peers.has(toId)) return;
    together(toId); actors.share(null, toId, key); net.act({ type: 'share', to: toId, key, half, deal }); activity.stir(); named(null, toId); say(tr('hallGave', { item: window.hallItemName(key) }), 4);
  }
  // ---------- presents ----------
  // One of my things becomes somebody else's: whoever stands beside me, or the
  // artist whose room this is, or whoever this atelier belongs to, at the box
  // there and whether they are in or not.
  // (Somebody without a room of their own has no box; the database sees to it.)
  const presents = () => H.presents(settings);
  const boxFor = () => (room.kind === 'atelier' ? room.owner : room.artist) || {}, boxMine = () => (room.kind === 'atelier' ? room.mine : room.id === me.id);       // { id, name } whose box it is
  const atBox = () => box.on && !boxMine() && !actors.me.seat && box.near(actors.me.x, actors.me.z);
  function toBox(open = false) {
    if (!box.on) return; const here = room; if (box.view != null) world.turnTo(box.view); if (boxMine() && atelier.here) say(tr('atelierGiftMine'), 5);
    walk(box.stand, () => { if (open && room === here && !boxMine() && !moving && !anyOpen()) once(givePresent)(); });
  }
  function intoBox(key, from) { box.drop(key, from ? { x: from.x, z: from.z } : undefined); setTimeout(() => sound.play('gift'), 1000 * ((H.giftbox && H.giftbox.LANDS) || 0.9)); }
  const spare = () => book.some || window.HALL_ITEMS.some(i => i.key !== 'sprout' && mine.items.get(i.key) > 0) || (nearFruits() && (H.fruits.free || Math.min(H.fruits.have, H.fruits.gifts) > 0)) || goodsOn();
  // Furniture out of my store (js/hall-atelier-data.js). What there is, is only asked when somebody wants to see it.
  const goodsOn = () => !!(H.furnitureGifts && H.furnitureGifts(settings) && atelier.on && H.atelierData.furniture && member()), goodsTickets = new Map();
  async function giveGoods(to, key, where) {
    // The same ticket until there is an answer: pressed again after a lost one it is not given twice.
    const id = `${to} ${key}`; if (!goodsTickets.has(id)) goodsTickets.set(id, crypto.randomUUID());
    const r = await H.atelierData.giveFurniture(goodsTickets.get(id), to, key, where || {}); if (!r.lost) goodsTickets.delete(id);
    if (r.ok) tried('give'); if (r.owned) atelier.stock(r.owned); return { ok: r.ok, left: r.left, reason: r.reason };
  }
  const nearFruits = () => !!H.fruits && H.fruits.near;       // fruits can be given to somebody beside me, too
  let unsure = null;                // { key, to, had }: whether this one has been given nobody could tell me; had: how many I owned before
  let handing = 0;                  // until when a present is on its way: no button stands before the two, and what was said stays
  async function givePresent() {
    const here = room, home = room.kind === 'atelier', artist = atBox() ? boxFor() : null, where = artist && home ? { atelier: true } : !!artist, isGoods = k => !!window.atelierItem && !!window.atelierItem(k), to = artist ? artist.id : friend && friend.id; if (!to) return;
    if (!me.id) { ask('present', { home }); return; }
    const there = () => !!artist || inReach(to);
    const album = book.open && mine.ready && (!artist || home) ? { choose: book.choose } : null;           // (the box in an artist's room is not for photos)
    cover(); let fruits = 0;          // so many of the garden's fruits it was (js/hall-garden-fruits.js)
    const key = await parcel.open({ to: !artist ? 'near' : home ? 'atelier' : 'artist', name: artist ? artist.name : '', items: mine.items, look: mine.look, fruits: (artist || nearFruits()) && H.fruits && H.fruits.on ? { have: H.fruits.have, left: H.fruits.gifts, free: H.fruits.free } : null, photos: album, goods: goodsOn() ? { load: () => H.atelierData.furniture() } : null, give: async k => {
      if (room !== here || moving || !there()) return { ok: false, left: mine.items.get(k) || 0, reason: 'away' };
      if (k.startsWith('photo:')) return H.photoData.give(Number(k.slice(6)), to, { atelier: !!artist });
      if (k.startsWith('fruit:')) { const r = await H.fruits.give(to, Number(k.slice(6)), artist ? where : { near: true }); fruits = r.n; return { ok: r.ok, reason: r.reason }; }
      if (isGoods(k)) return giveGoods(to, k, artist ? (home ? { atelier: true } : { room: true }) : null);
      // An answer that never came may have been a yes: what I own by now tells. It is looked up before anything is given once more.
      const left = () => mine.items.get(k) || 0, lost = async had => { if (!await recount()) { unsure = { key: k, to, had }; return false; } unsure = null; return left() < had; };
      if (unsure) {
        const u = unsure, same = u.key === k && u.to === to; if (!await recount()) return { ok: false, left: left(), reason: 'error' };
        unsure = null; if (same && left() < u.had) return { ok: true, left: left(), reason: null };
      }
      const had = left(), r = await H.data.givePresent(to, k, where);
      if (r.ok) { gave(k, r.left); return r; }
      if (r.reason === 'none') { if (!await recount()) gave(k, 0); } else if (r.reason === 'error' && await lost(had)) return { ok: true, left: left(), reason: null };
      return { ...r, left: left() };
    } });
    uncover(); if (key) activity.stir(); if (!key || room !== here || moving) return; handing = performance.now() + 2600;
    const photo = key.startsWith('photo:'); handOver(to, artist, home, fruits ? 'fruit' : photo ? 'photo' : key, fruits ? tr('hallPresentFruits', { n: fruits }) : photo ? tr('photoOne') : isGoods(key) ? window.atelierItemName(key) : window.hallItemName(key));
  }
  // What everybody here sees of it. artist: into the box of theirs, by { name }; home: that one is in an atelier.
  function handOver(to, artist, home, thing, item) {
    const m = actors.me; handing = performance.now() + 2600;
    if (artist) { actors.offer(null, box.at); intoBox(thing, m); net.act({ type: 'box', key: thing }); if (actors.peers.has(to)) named(null, to, 12); say(tr(home ? 'atelierGiftLeft' : 'hallPresentSent', { name: artist.name || tr('letterOwner'), item }), 5); return; }
    const p = actors.peers.get(to); net.act({ type: 'present', to, key: thing }); say(tr('hallPresentGiven', { item }), 5); if (!p) return;
    actors.present(null, to, thing); named(null, to); if (world.hand > 1.5) world.across(m, p, m.seat ? m.seat.yaw : null, [...actors.peers.values()].filter(o => o !== p), true);
  }
  const inReach = id => { const p = actors.peers.get(id), m = actors.me; return !!p && Math.hypot(p.x - m.x, p.z - m.z) < 6; };
  // ---------- my photos (js/hall-photo-book.js) ----------
  async function openBook(id = null) { if (moving) return; if (!me.id || !mine.signedIn) { ask('album'); return; } cover(); book.open(id); }
  // Whom I could hand one to: whose atelier this is, at the box there, or somebody beside me.
  function photoFor() {
    if (moving || !presents()) return null; if (room.kind === 'atelier' && atBox()) return { ...boxFor(), atelier: true };
    const p = actors.nearest(SHARE_RANGE + 0.4, a => !passing(a.id) && !a.walking && !a.hop); return p ? { id: p.id, name: '', atelier: false } : null;
  }
  // shut: the album goes away before the two are seen.
  async function givePhoto(photo, to, shut) {
    const here = room; if (!to.atelier && !inReach(to.id)) return { ok: false, reason: 'away' };
    const r = await H.photoData.give(photo.id, to.id, { atelier: to.atelier }); if (!r.ok) return r;
    shut(); await calm(); if (room === here && !moving) handOver(to.id, to.atelier ? to : null, to.atelier, 'photo', tr('photoOne')); else say(tr('hallPresentGiven', { item: tr('photoOne') }), 5); return r;
  }
  function photoHung(photo, owner) { if (room.kind !== 'atelier' || room.owner.id !== owner) return; if (atelier.photo && atelier.photo.hung) atelier.photo.hung(photo); if (room.mine) net.act({ type: 'fit' }); }
  // Out of my things. Something I was wearing and have no second one of comes off.
  function gave(key, left) {
    const i = window.hallItem(key); if (left > 0) mine.items.set(key, left); else mine.items.delete(key);
    if (left > 0 || !i || !(i.slot in mine.look) || mine.look[i.slot] !== key) return;
    wear({ ...mine.look, [i.slot]: i.slot === 'head' ? 'sprout' : null }); keep();
  }
  // What I really own by now. What I wear of it no more is taken off.
  async function recount(items = null) {
    items = items || await H.data.loadItems(); if (!items) return false;
    mine.items = items; for (const slot of WEAR) if (mine.look[slot] && mine.look[slot] !== 'sprout' && !items.has(mine.look[slot])) gave(mine.look[slot], 0);
    return true;
  }
  H.data.onItems = recount;         // (what I wear could not be saved: something of it is gone)
  // Something may have been given to me: the database is asked, at most every
  // few seconds, however often somebody says so.
  let unpacking = false, again = false;
  // seen: called when their card is up, or there is none.
  async function unpack(wait = 0, seen = () => {}) {
    if (!presents() || !member()) { seen(); return; } if (unpacking) { again = true; seen(); return; }
    unpacking = true;
    try {
      await pause(wait); const id = me.id, list = await H.data.openPresents();
      if (list.length && me.id === id) {
        if (list.length > 19) again = true;                      // they come twenty at a time
        if (!await recount()) for (const p of list) if (p.key !== 'fruit' && p.key !== 'photo' && !p.furniture) mine.items.set(p.key, (mine.items.get(p.key) || 0) + 1);
        if (H.fruits && list.some(p => p.key === 'fruit')) H.fruits.load(true); if (book.came && list.some(p => p.key === 'photo')) book.came(); if (list.some(p => p.furniture)) atelier.stock();
        if (greet) await Promise.race([pause(2500), Promise.all(list.map(async p => { if (p.from && !isUserBlocked(p.from)) p.who = await greet.name(p.from); }))]);
        await calm(); if (me.id !== id) return;
        tips.met(); cover(); const answer = parcel.arrived(list, { ...fruitCard(true), den: atelier.on, yard: !village.home() || !H.yardData || !H.yardData.hasYards(settings) ? false : room.id === village.home() ? 'here' : true }); seen(); tryOn(await answer);
      }
      seen(); await pause(4000);
    } catch (e) { console.error('hall presents error:', e); } finally { unpacking = false; seen(); if (again) { again = false; unpack(); } }
  }
  // The card has gone away; key: something on it that I want to wear at once, or null.
  function tryOn(key) {
    if (key === 'den' || key === 'yard') { uncover(); putUp(key); return; }
    if (key && key.startsWith('photo:')) { openBook(Number(key.slice(6))); return; }
    uncover(); const i = key && window.hallItem(key); if (!i || !(i.slot in mine.look) || !mine.items.has(key)) return;
    wear({ ...mine.look, [i.slot]: key }); keep(); if (!moving && !anyOpen()) world.turnTo(actors.me.yaw + Math.PI); actors.gesture(null, 'cheer');
  }
  // …or furniture I want to put up: into my atelier, where the arranging begins, or before my house.
  // now: the yard's arranging begins as well (js/hall-shops.js, home). Without a house yet: to the village, where one can be built.
  async function putUp(where, now = false) {
    if (where === 'yard') {
      const id = village.home() || (now && byId.has('village') ? 'village' : null), here = () => room.id === id && !moving; if (id && !moving && room.id !== id) goTo(id, true); if (!now || !id) return;
      for (let i = 0; i < 60 && !here(); i++) await pause(100); if (!here()) return; if (!village.home()) { say(tr('shopsNoYard'), 6); return; }
      await pause(900); if (!here() || anyOpen() || arranging() || !myYard.on) return; const begin = () => { if (here() && !anyOpen() && !arranging()) (myYard.start || myYard.debug.start)(); }, V = H.village, to = V.at(V.LOTS[village.mine.lot - 1], 0, 0.7);
      if (myYard.wants()) begin(); else { const p = world.settle(to.x, to.z, H.BODY_R); walk({ x: p.x, z: p.z }, begin); } return;
    }
    const there = () => room.kind === 'atelier' && room.mine && !moving; if (!there()) { await toAtelier('atelier'); if (!there()) return; await pause(1300); }
    if (there() && !anyOpen() && !atelier.arranging) atelier.decorate();
  }
  // ---------- the cats ----------
  // The cat beside me. One whose buttons are up counts until it has really gone, or they would flicker.
  function catNear() {
    const m = actors.me; if (cat && cats && cats.here.includes(cat) && Math.hypot(cat.x - m.x, cat.z - m.z) < CAT_RANGE + 0.3) return cat;
    const n = cats && cats.nearest(m.x, m.z); return n && n.d < CAT_RANGE ? n.cat : null;
  }
  // To it, and there I stroke it or give it what I have brought. If it has walked on meanwhile I go after it.
  // then(c): done there instead, by whoever sent me (js/hall-cat-life.js).
  function visit(c, key = null, then = null) { toCat(c, key ? CAT_STOP : PET_STOP); wish = { id: c.id, key, then, tries: 3 }; }
  function seek() {
    const m = actors.me, w = wish, c = (cats && cats.here.find(k => k.id === w.id)) || mates.here.find(k => k.id === w.id) || neighbours.here.find(k => k.id === w.id); if (m.path || m.hop || m.walking || (w.key && busy)) return;
    if (c && (c.state === 'hop' || (c.stroked && c.state === 'walk'))) return;                  // in the air, or on its way to somebody else's hand: in a moment
    // One that is up and about comes to my hand; to one that rests, is up on a bench or has got somebody else, I go all the way.
    const calm = c && (c.stroked || c.y > 0.2 || c.state === 'sit' || c.state === 'sleep'), near = !!c && (beCat(c) || (!m.seat && Math.hypot(c.x - m.x, c.z - m.z) < (w.key || !calm ? CAT_RANGE : PET_STOP + 0.3)));
    if (near) { wish = null; if (w.then) w.then(c); else if (w.key) once(() => feedCat(w.key))(); else stroke(c); }
    else if (c && w.tries > 0) { toCat(c, w.key ? CAT_STOP : PET_STOP); wish = { ...w, tries: w.tries - 1 }; }
    else { wish = null; if (!(w.then && c && c.mine)) say(tr('hallCatAway'), 4); }        // (mine has been called as well: js/hall-cat-life.js waits for it)
  }
  // That mine can be pressed, nothing on the screen says: beside it a line does, three times at most and for a few seconds, until I have done it once.
  const PRESSED = 'weavo.hall.cat'; let knows = true, hinted = 0, hintFor = 0; try { knows = !!localStorage.getItem(PRESSED); } catch (e) { /* private mode */ }
  function knowsMine() { if (knows) return; knows = true; try { localStorage.setItem(PRESSED, '1'); } catch (e) { /* private mode */ } }
  function mineHint(dt) {
    const m = actors.me; if (knows || m.still < 0.6 || m.petting || eating || life.chosen || garden.holding || arranging() || anyOpen() || !life.by) { hintFor = 0; return null; }
    if (!hintFor && ++hinted > 3) { hinted = 4; return null; } return (hintFor += dt) < 6 ? tr('hallHintMyCat', { name: life.called }) : null;
  }
  function stroke(c) {
    const m = actors.me, act = { cat: c.id, x: m.x, z: m.z, at: Date.now() }, spot = cats.pet({ ...act, who: actors.selfId }); if (!spot) { say(tr(c.eating ? 'hallCatBusy' : 'hallCatAway')); return; }
    actors.pet(null, spot); net.act({ type: 'pet', ...act }); saidUntil = 0; world.across(m, spot, m.seat ? m.seat.yaw : null, [...actors.peers.values()]);
  }
  let offered = null;               // a treat I have taken out and no cat has had yet
  async function feedCat(key = null) {
    const c = catNear(); if (!c || offered) return; if (c.eating) { say(tr('hallCatBusy')); return; }
    if (!key) {
      const own = window.HALL_ITEMS.filter(i => i.slot === 'cat' && mine.items.get(i.key) > 0); if (!own.length) return; key = own[0].key;
      if (own.length > 1) { cover(); key = await panels.pickSnack({ items: mine.items, title: tr('hallCatFeedTitle'), slot: 'cat' }); uncover(); if (!key) return; }
    }
    const r = await H.data.feedCat(key); if (!r.ok) { say(tr('hallCatSnackFailed')); return; }
    took(key, r.left); offered = key; offer();
  }
  // Somebody else's treat may have been quicker, or the cat has walked on: mine
  // then waits until there is a cat beside me again that is not eating (act).
  function offer() {
    const c = catNear(), m = actors.me, at = Date.now(), key = offered, spot = c && !c.eating ? cats.feed({ cat: c.id, key, x: m.x, z: m.z, at }) : null; if (!spot) return;
    offered = null; actors.treat(null, key, spot); net.act({ type: 'cat', cat: c.id, key, x: m.x, z: m.z, at }); say(tr('hallCatFed', { item: window.hallItemName(key) }), 4); seeCat(spot);
  }
  // What is right in front of me my own doll hides from the camera behind it:
  // the camera goes round to where both are to be seen — unless it looks over
  // the doll's head already, or at the whole room from afar.
  function seeCat(k) {
    const m = actors.me, c = world.camera.position, far = Math.hypot(c.x - m.x, c.z - m.z), d = Math.hypot(k.x - m.x, k.z - m.z), y = (k.y || 0) + 0.2;
    if (far > 8 || c.y - (c.y - y) * far / (far + d) > 1.35) return;
    const look = Math.atan2(c.x - m.x, c.z - m.z), to = H.util.heading(m.x, m.z, k.x, k.z), off = H.util.turnTo(to, look);
    if (Math.abs(off) < 0.8) world.turnTo(to - (off < 0 ? -1 : 1) * 0.95, true);
  }
  // Somebody whose hands are free to eat along.
  const free = a => !passing(a.id) && !a.walking && !a.hop && !a.eat && !a.petting;
  // Eating on the bench when somebody comes up: offer to share.
  function company() {
    if (!eating || eating.shared || !$('hallAsk').hidden) return;
    const p = actors.nearest(COMPANY_RANGE, a => !asked.has(a.id) && free(a)); if (!p) return;
    asked.add(p.id); $('hallAsk').firstElementChild.replaceWith(window.hallItemPic(eating.key, 76)); $('hallAskText').textContent = tr('hallAskShare', { item: window.hallItemName(eating.key) });
    $('hallAsk').dataset.peer = p.id; $('hallAsk').hidden = false; sound.play('pop');
  }
  function hideAsk() { hide($('hallAsk'), true); }

  // ---------- colours ----------
  // Up to three colours that say what a picture looks like, the most telling
  // first: the biggest groups of similar pixels, vivid ones counting for much
  // more than grey ones (an owl gives its gold, not two greys). All of them
  // fly out of it; the body keeps the first two.
  function colorsOf(img) {
    try {
      const n = 40, c = H.util.canvas(n, n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
      const px = g.getImageData(0, 0, n, n).data, bins = new Map();
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], gg = px[i + 1], b = px[i + 2], max = Math.max(r, gg, b), min = Math.min(r, gg, b), sat = max ? (max - min) / max : 0;
        const key = `${r >> 5}|${gg >> 5}|${b >> 5}`, o = bins.get(key) || { r: 0, g: 0, b: 0, n: 0, w: 0 };
        o.r += r; o.g += gg; o.b += b; o.n++; o.w += 0.12 + sat * (0.4 + 0.6 * max / 255); bins.set(key, o);
      }
      const all = [...bins.values()].map(o => ({ c: [o.r / o.n, o.g / o.n, o.b / o.n], w: o.w })).sort((a, b) => b.w - a.w), out = [];
      for (const o of all) { if (out.every(k => Math.hypot(k[0] - o.c[0], k[1] - o.c[1], k[2] - o.c[2]) > 75)) out.push(o.c); if (out.length === 3) break; }
      return out.map(soften);
    } catch (e) { return []; }
  }
  // Cloth is never black: very dark and very pale colours come nearer the middle.
  function soften(c) {
    const l = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, to = clamp(l, 0.3, 0.86), k = l > 0.02 ? to / l : 1;
    return '#' + c.map(v => clamp(Math.round(l > 0.02 ? v * k : 70), 0, 255).toString(16).padStart(2, '0')).join('');
  }
  // The picture before me. In the garden there is more to stand before. There it counts only while I look at it, or
  // looking after a plant beside it would take on its colours, and not on the pad of a game, which is what I came for.
  function gazing() { const m = actors.me, a = m.art; return a && (!garden.zone || (!pads.at && Math.abs(H.util.turnTo(H.util.heading(m.x, m.z, a.x, a.z), m.yaw)) < 0.7)) ? a : null; }
  // (After a drink half as long: js/hall-treasure.js.)
  const lookFor = () => { const k = H.powers && H.powers.has('paint') ? 0.5 : 1; return garden.on ? Math.max(0.4, garden.seconds * k - FLIGHT / 1000) : SOAK_AFTER * k; }, hasColors = art => !garden.on || garden.wants(art.work);
  let inFlight = 0;                 // colours on their way to me
  function soak(art) {
    const colors = colorsOf(world.picture(art.work)); if (!colors.length) return;
    actors.soak(art, colors); draw.gather(colors); sound.play('absorb'); inFlight++; activity.stir();
    setTimeout(() => {
      inFlight--;
      if (garden.on) {
        // Gone before the time was up: that was passing by, not looking.
        if (moving || world.artAt(actors.me.x, actors.me.z) !== art) { if (given === art) given = null; return; }
        if (!garden.soak(art.work, colors)) return; if (!garden.paint.full) say(tr('gardenSoaked', { n: garden.paint.works.length, need: garden.paint.need }));
      } else {
        mine.look = { ...mine.look, colors: [...mine.look.colors, ...colors.slice(0, PER_PICTURE)].slice(-H.MAX_COLORS) };
        actors.dress(mine.look); H.data.saveLook(mine.look); if (performance.now() > handing) say(tr('hallSoaked'));
      }
      if (!actors.me.petting) actors.gesture(null, 'absorb'); dyed(art.work); guide.told('soaked'); if (H.steps) H.steps.reached('colour');
      if (closet.isOpen) closet.setLook(mine.look);
    }, reduced && !garden.on ? 0 : FLIGHT);
  }

  // ---------- every frame ----------
  let last = 0, dark = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // Quiet moments (breathing, a flower swaying) are drawn at half pace: the
    // hall may stay open for an hour, on a battery. Behind a picture that
    // fills the screen nothing is drawn at all, but life goes on, ten times a
    // second: I still reach the artwork I was sent to, the others still walk.
    const hidden = (viewer.isOpen && viewer.covers) || pads.isOpen || atelier.covers || spot.covers || draw.covers;
    const lively = actors.lively || world.busy || garden.busy || pads.busy || atelier.busy || treasure.busy || stay.busy || box.lively || mates.busy || neighbours.busy || workshop.busy || shops.busy || picnic.busy || water.busy || monster.busy || blots.busy || myYard.busy || dance.busy || closet.isOpen || Math.hypot(world.walk().x, world.walk().z) > 0.05;
    if (now - last < (hidden && !atelier.covers ? 95 : lively ? 0 : 30)) return;
    // A slow phone draws fewer pictures, but everybody still walks as fast as
    // elsewhere: a long moment is walked in several short steps.
    const passed = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.12, passed); last = now;
    if (!moving) {
      for (let n = Math.ceil(passed / 0.05), i = 0; i < n; i++) actors.update(passed / n);
      if (cats) cats.update(dt, Date.now(), actors.people); mates.update(dt, Date.now()); walks.update(dt, Date.now()); nose.update(dt); life.update(dt, Date.now()); fetcher.update(dt); pals.update(dt); neighbours.update(dt, Date.now()); workshop.update(dt); shops.update(dt, Date.now()); hands.update(); if (friends()) world.cats = (cats ? cats.here : []).concat(mates.here, neighbours.here); if (folk) { folk.update(dt, Date.now()); if (garden.holding || arranging()) world.folk = []; } flowers.update(dt, Date.now()); act(passed); dance.update(dt); jump.update(); actors.pass = net.pass || null; if (mine.signedIn || actors.pass) net.update(myState());
    }
    if (!moving) picnic.update(dt, Date.now());
    water.update(now); monster.update(now); blots.update(now);
    if (!moving && H.steps) H.steps.walks(actors.me, world.walk());
    if (hidden) { activity.update(); stay.update(); tips.update(); if (atelier.covers) atelier.update(dt); guide.update(dt); return; }
    // A phone may take the graphics away from a page in the background. three.js
    // draws everything anew once they are back; if that never happens, say so.
    if (world.renderer.getContext().isContextLost()) { if ((dark += dt) > 6 && dark - dt <= 6) fail('hallLoadFailed'); return; }
    if (dark > 6) { root.classList.remove('failed'); root.classList.add('ready'); $('hallLoading').setAttribute('aria-hidden', 'true'); } dark = 0;
    const m = actors.me; if (seen != null) seen += H.util.turnTo(seenTo, seen) * Math.min(1, dt * 7);      // (as fast as the doll turns)
    if (seen != null && front == null && (m.walking || (performance.now() > seenTill && Math.abs(H.util.turnTo(seen, m.yaw)) < 0.005))) seen = null;
    world.follow({ x: m.x, z: m.z, yaw: seen != null ? seen : m.yaw, moving: m.walking, led: !!m.led, seated: !!m.seat, loft: water.loft || monster.loft || blots.loft, petting: moving ? null : m.petting || (m.low && m.low.at), along: talk.along || mate() || garden.beheld || dance.along || picnic.along, keep: talk.isOpen ? talk.keep : tray && tray.isOpen ? tray.keep(m) : life.keep && life.keep(above) ? life.keep(above) : neighbours.keep(above) ? neighbours.keep(above) : workshop.keep(above) ? workshop.keep(above) : shops.keep(above) ? shops.keep(above) : water.keep(above) ? water.keep(above) : monster.keep(above) ? monster.keep(above) : blots.keep(above) ? blots.keep(above) : picnic.keep(above) ? picnic.keep(above) : cat && !(can.pet.hidden && can.feed.hidden) ? { x: cat.x, y: cat.y, z: cat.z, top: above } : pads.keep ? { ...pads.keep, top: above } : room.kind === 'atelier' && box.on && !can.give.hidden && atBox() ? { ...box.at, y: 0.1, top: above } : m.size < 0.9 && !moving && root.classList.contains('can') ? { x: m.x, y: 0.12 + (m.seat ? m.seat.y : 0), z: m.z, top: above } : null }, dt); world.update(dt); garden.update(dt); pads.update(dt); atelier.update(dt); myYard.update(dt); box.update(dt); guide.update(dt); actors.closer(world.camera); actors.clearView(world.camera); world.render(); if (greet) greet.update(); if (folk) folk.place();
    if (magic) magic.update(!moving && !guide.on && !anyOpen());
    if (atelier.camera) atelier.camera(!moving && room.kind !== 'gallery' && !guide.on && !anyOpen() && !arranging() && $('hallAsk').hidden, m.walking || m.path ? 'walk' : eating || m.hop || m.petting || garden.pouring ? 'busy' : null);
    if (feel) { feel.update(); tray.update({ on: !moving && !guide.on && !anyOpen() && !arranging() && $('hallAsk').hidden, near: toTell() != null, walking: m.walking, dance: dance.on }); }
    if (seeker) seeker.update(); first.update(dt);
    book.update(dt); treasure.update(dt); lane.update(dt); village.update(dt); activity.update(); stay.update(); tips.update(); talk.update(); if (!moving) { favours.update(dt); draw.update(dt); }
  }
  // Whether a door is before me as the camera sees it, not the one I have just come through.
  function ahead(d) { const m = actors.me, c = world.camera.position; return Math.abs(H.util.turnTo(H.util.heading(m.x, m.z, d.x, d.z), H.util.heading(c.x, c.z, m.x, m.z))) < 1.4; }
  let aside = false, met = false;   // at this stop the camera has stepped aside for somebody, or for a cat
  function act(dt) {
    const m = actors.me, art = gazing(), open = anyOpen();
    // What comes by itself waits until I have been shown around, and then a moment longer.
    if (guide.on) { if (showAt) showAt = Math.max(showAt, performance.now() + 2500); }
    else if (!open && !arranging() && !activity.resting && !tips.resting && (quiet.length || showAt) && !document.querySelector('.modal-overlay.open')) {
      if (quiet.length) quiet.shift()();
      if (showAt && performance.now() > showAt && !inVillage()) {         // (in the village there is nowhere to sow before one has a lot)
        const late = performance.now() > showAt + 3000, may = guest() && m.still > 1 && !m.hop && !m.seat && !m.petting && !garden.holding, sow = garden.on; showAt = 0;
        if (!late && may) { if (sow) askSow(); else askLook(); return; }
        if (sow && guest()) showAt = performance.now() + (late ? 500 : 0);        // the can stays full: whenever they stand still next
      }
    }
    // Colours soak in while standing still in front of a picture (once it has
    // loaded) — and do so again whenever I come back to it. A step to the side
    // is not coming back.
    if (given && world.artAt(m.x, m.z) !== given) given = null;
    const fresh = art && art !== given && !arranging() && !m.seat && !!world.picture(art.work) && hasColors(art), look = lookFor();
    soakFor = fresh && m.still > 0.2 && !m.petting ? soakFor + dt : 0;
    if (soakFor >= look) { soakFor = 0; given = art; soak(art); if (H.activityData && garden.on) H.activityData.took(art.work); }
    // With a full can, or a picture whose colours I have: looking still counts, nothing of it is seen (js/hall-activity-data.js).
    if (H.activityData && garden.on && !water.on && !monster.on && !blots.on) H.activityData.gaze(art && art !== given && !fresh && !m.seat && m.still > 0.2 && !m.petting && world.picture(art.work) ? art.work : null, dt, look + FLIGHT / 1000);
    // Doors. Going up to a cat that is just by one is not going out. (In an atelier one comes in close to it, and may turn round at once.)
    const near = world.doors.reduce((b, d) => { const k = Math.hypot(d.x - m.x, d.z - m.z); return !b || k < b.k ? { d, k } : b; }, null);
    const through = near ? near.d.reach || DOOR_RANGE : 0;       // the gates of the garden are wider
    if (near) { if (m.led) doorArmed = false; else if (!doorArmed) doorArmed = near.k > through + (room.kind === 'atelier' ? 0.15 : 0.6); else if (near.k < through && m.walking && !open) { if (wish) doorArmed = false; else { if (room.kind === 'atelier') askOut({ door: near.d }); else goTo(near.d.to || near.d.id); return; } } }
    if (eating) { eating.left -= dt; if (eating.left <= 0 || (eating.seat ? !m.seat : m.walking || m.hop)) stopEating(); else company(); }
    if (!$('hallAsk').hidden) { const p = actors.peers.get($('hallAsk').dataset.peer); if (!p || Math.hypot(p.x - m.x, p.z - m.z) > COMPANY_RANGE + 0.3) hideAsk(); }
    // Standing behind somebody, as the camera sees it: it goes round a little,
    // once, or I could not see my own doll. Nor the cat I have walked up to,
    // unless it lies below a picture, which then comes first. Whoever turns
    // the camera while standing there has it where they want it.
    const c = catNear();
    if (m.walking || m.hop || m.seat) aside = met = false;
    else if (world.hand < 0.1) aside = met = true;
    else if (m.still > 0.8 && !open && !m.petting) {
      if (!aside && actors.before) { const e = world.camera.position; aside = true; world.turnTo(Math.atan2(e.x - m.x, e.z - m.z) - Math.sign(actors.before) * 0.7, true); }
      else if (!met && c && !art && m.still < 2) { met = true; seeCat(c); }
    }
    if (c && offered) offer();
    // On my way to a bench with a snack, or to a cat. Steering myself is changing my mind.
    if (Math.hypot(world.walk().x, world.walk().z) > 0.08) craving = wish = null;
    if (craving && !m.path && !m.hop && !m.walking && !busy) { const { key, tries } = craving; craving = null; haveSnack(key, tries); }
    if (wish) seek();
    const busy1 = open || moving || guide.on || arranging() || fresh || !!m.petting || !!eating || !!m.hop || garden.holding || activity.resting || performance.now() < saidUntil; skyNews(dt, busy1); guestNews(dt, busy1 || performance.now() < saidUntil);
    // The controls.
    const some = offers(m), news = fresh || performance.now() < saidUntil;
    $('hallFlower').classList.toggle('dim', draw.here ? !draw.gaze || draw.gaze.mine : !art || !flowerState(art.work).can);
    const inBar = guide.nameless ? null : art; showWay(); setText($('hallTitleText'), inBar ? inBar.work.title : draw.gaze ? draw.titleOf(draw.gaze) : room.title); $('hallTitleBy').hidden = !inBar; if (inBar) setText($('hallTitleBy'), inBar.work.artistName);
    const door = near && near.k < 2.6 && ahead(near.d) ? near.d : null;
    setText(hintText, performance.now() < saidUntil ? said : water.on ? water.hint() || '' : monster.on ? monster.hint() || '' : blots.on ? blots.hint() || '' : myYard.arranging ? myYard.hint() : m.petting ? tr('hallCatPetted') : eating ? tr(settings.hallTreatSeconds > 0 ? 'hallHintEatingTreat' : 'hallHintEating') : m.seat ? tr(stock('snack').n ? 'hallHintSeatSnack' : 'hallHintSeat') : m.path && bound ? tr('hallHintWalk')
      : fresh ? tr('hallHintSoak') : art && !garden.holding ? tr('hallHintArt') : door ? tr(door.inside ? 'hallHintDoorIn' : 'hallHintDoor', { title: door.title }) : mineHint(dt) || jump.hint(dt) || life.hint() || draw.hint() || atelier.hint() || pads.hint() || village.hint() || garden.hint() || (box.on && room.kind !== 'atelier' ? tr(room.id === me.id ? 'hallPresentBoxMine' : 'hallPresentBoxHint') : tr('hallHintStart')));
    hintLine.style.transform = `scaleX(${fresh ? clamp(soakFor / look, 0, 1) : 0})`; hintText.parentElement.classList.toggle('quiet', some && !news);
    hintText.parentElement.classList.toggle('idle', !news && known3(hintText.textContent));
  }
  // The sky has changed (js/hall-sky-plan.js): one line while I am out there and at nothing else, or never. That the stars are out is also said to whoever comes
  // out later. Of rain and petals nothing is said where neither falls. The plain sky and the morning come unannounced.
  const SKY = { ...(!reduced && { petals: 'hallSkyPetals', rain: 'hallSkyRain' }), bow: 'hallSkyBow', dusk: 'hallSkyDusk', stars: 'hallSkyStars' }, skySaid = new Map();
  let skyKind = null, skyNew = null, skyFor = 0, skyWait = 0;       // skyNew: still to be said; skyFor: for how long it could have been
  // Once, to a member: that guests and they can see each other by now, and where to switch it off. A line, never a card.
  let guestsFor = 0;
  function guestNews(dt, busy1) { if (!net.news) return; guestsFor = busy1 || !mine.ready ? 0 : guestsFor + dt; if (guestsFor < 6) return; guestsFor = 0; say(tr('guestsNews'), 9); net.heard(); }
  function skyNews(dt, busy1) {
    if (!world.sky || (skyWait -= dt) > 0) return; skyWait = 0.5;
    const { kind, since, left } = H.sky.at(settings), out = room.kind === 'garden';
    if (kind !== skyKind) { skyNew = kind === 'stars' || (out && skyKind) ? kind : null; skyKind = kind; skyFor = 0; }
    if (!skyNew || !out || since < Math.min(4, (since + left) / 5)) return;                       // (half of the change is still to come)
    const key = SKY[skyNew], n = skySaid.get(key) || 0; if (!key || n >= 3 || (skyFor += 0.5) > 15) { skyNew = null; return; }
    if (busy1 || skyFor < 2.5) return; skySaid.set(key, n + 1); skyNew = null; say(tr(key), 5);
  }
  // What is always said has been read after a few seconds, and need not come up
  // a fourth time: on an upright phone it then makes room (css/hall.css).
  const heard = new Map(); let line = '', lineAt = 0;
  function known3(text) {
    if (text !== line) { line = text; lineAt = performance.now(); heard.set(text, (heard.get(text) || 0) + 1); }
    return heard.get(text) > 3 || performance.now() - lineAt > 5000;
  }
  // What can be done right here, on big buttons below my doll: have a snack on
  // this bench or share one with somebody beside me, stroke the cat, feed it.
  // They come up when I have come to a stop, not for everybody I pass, and stay
  // up until whoever it is has really gone, or they would flicker.
  const none = html => Object.assign(document.createElement('button'), { hidden: true, innerHTML: html });      // (an older page does not have it)
  const can = { view: $('hallView') || none('<b></b>'), flower: $('hallLeave') || none('<b></b>'), room: $('hallInto') || Object.assign(document.createElement('button'), { hidden: true, innerHTML: '<b></b><b></b>' }), snack: $('hallSnack'), give: $('hallGive') || Object.assign(document.createElement('button'), { hidden: true, innerHTML: '<b></b>' }), pet: $('hallPet'), feed: $('hallFeed'), wave: $('hallGreet') || Object.assign(document.createElement('button'), { hidden: true, innerHTML: '<b></b>' }) };
  // (They make room for one another: a press meant for the one that stood there a moment ago does not count.)
  function sure(go) { return e => { if (!e.detail || performance.now() - shifted > 320) go(); }; }
  // The picture before me stands beside the door of the artist's room it is out of (js/hall-core.js): that room.
  function leadTo() { const a = garden.holding ? null : gazing(), r = a && a.lead && a.lead !== room.id ? byId.get(a.lead) : null; return r && r.works.length ? r : null; }
  let beside = null, friend = null, pal = null, cat = null, shown3 = '', shifted = 0, above = 0;      // above: where the buttons begin, and what is said over them, from the top
  function offers(m) {
    const near = (o, r) => !!o && Math.hypot(o.x - m.x, o.z - m.z) < r, rest = !m.hop && (!!m.seat || m.still > 0.25) && !craving && !wish && !m.petting && !guide.on && performance.now() > handing && $('hallAsk').hidden && !arranging() && !life.isOpen && !dance.on;
    // While the blot that eats colours is in this village, taking up a pistol has its place before everything else, wherever I am and whatever I do: walking, sitting, dancing, with the can in my hand (told by the user 2027-01-01:
    // it used to come last, and beside houses, plants, cats and shops there was no room left for it). Only what covers the screen hides it, and the few seconds in which my hands are busy.
    const arms = !!monster.first && !moving && !guide.on && !arranging() && !anyOpen() && !garden.pouring && !m.petting && !(m.busy && /^(water|flower|pet|wand)$/.test(m.busy.name)) && !life.isOpen && $('hallAsk').hidden;
    const feast = picnic.on(null);      // (at a picnic cats are all round me: what can be done with them would cover them. They can still be pressed)
    const p = beside && actors.peers.get(beside.id); beside = !rest || m.seat || eating || feast ? null : near(p, SHARE_RANGE + 0.4) && !p.eat ? beside : actors.nearest(SHARE_RANGE, free);
    // Whom I could give something: also on a bench, and to somebody with a snack in their hands.
    const f = friend && actors.peers.get(friend.id); friend = !rest || eating || !presents() ? null : near(f, SHARE_RANGE + 0.4) ? friend : actors.nearest(SHARE_RANGE, a => !passing(a.id) && !a.walking && !a.hop);
    // Whom I could wave to; while I am eating only to answer them.
    pal = (rest || (dance.on && !guide.on)) && greet ? greet.pal(SHARE_RANGE, pal) : null; const hail = !!pal && greet.hailed(pal.id); if ((eating || hands.with || dance.on) && !hail) pal = null;
    // A hand that is held out to me comes right after hello, and so does letting go for whoever leads. So does dancing along with
    // somebody. (While I dance there is only the one that ends it, and waving back.) Two of the three at most: the hand waits for an answer.
    const calmly = rest && !eating && !moving && !anyOpen(), held = hands.wants(calmly), hold = feast && held === 'ask' ? null : held, step3 = dance.offer(calmly && !(hail && hold === 'yes')), prompt = hold === 'yes' || (hold === 'let' && hands.wire.lead && !!pal + step3 < 2);
    if (((prompt && step3) || (arms && (prompt || step3))) && !hail) pal = null; const first = arms + !!pal + step3 + prompt, full = first > 2;
    cat = rest && !feast ? catNear() : null;
    const snacks = rest && ((m.seat && !eating) || beside) ? stock('snack') : { n: 0 }, treats = cat && !life.on && !cat.eating && !offered ? stock('cat') : { n: 0 };
    // (In an atelier one of the three places is kept for what can be done there: furnishing it, or a photograph, until the camera has a button of its own: js/hall-atelier-photo.js.)
    // So is one for the way into the room of the artist whose picture I stand before, and for building on a free lot of the village.
    // And one for decorating, whenever I stand in my yard there: before my cat, which can be stroked by a tap, after hello and a snack.
    const play = pads.offer(rest && !eating && !moving);         // (first: on a pad there is no picture before me)
    // Beside the cat of the house I visit, that comes first, after saying hello.
    // Mine, once I have pressed it, comes before everything but that: two at most, and in my own atelier one place stays free for furnishing it.
    const own = calmly && !!life.chosen, both = mates.held && !(atelier.photo && atelier.photo.always) ? 2 : 1, home1 = own && !!atelier.here && !!atelier.here.mine, tame = own || (calmly && !!life.host);
    const paws = own ? life.offer(clamp(3 - first - (home1 ? both : 0), full ? 0 : 1, 2)) || 0 : tame ? life.offer(clamp(3 - first, 0, 2)) || 0 : 0; if (tame && 3 - first - paws - home1 < 1) snacks.n = 0;
    let place = own ? 3 - first - paws - home1 - !!snacks.n : 9; const fits = what => (!what || --place >= 0 ? what : null);       // (what finds no room beside mine waits until I leave it alone)
    // With somebody before the same picture that comes next: a present can wait, and if need be so can a snack.
    // (Where a third is sure to come, whoever dances near me goes first: that is over in a minute.)
    const two = !!fits(spot.wants(calmly && !full && !garden.holding && !(step3 && (tame || atelier.here || atBox() || leadTo())) && !(first > 1 && (atelier.here || atBox() || leadTo()))));
    const lead = fits(rest && !eating && !moving && !m.seat ? leadTo() : null), artist = rest && !eating && atBox(), plot = !!fits(rest && !eating && !moving && !full && !!village.wants && village.wants()), deco = !!fits(calmly && !full && !(arms && plot && first > 1) && myYard.wants()), mat = !!fits(calmly && !full && !(arms && first + plot + deco > 2) && !garden.holding && !hands.with && picnic.wants()); if (mat) snacks.n = 0;       // (mat: sitting down at a picnic. There is something to eat already)
    if (first + two + !!lead + plot + deco > 2 || (first === 2 && (lead || artist || plot || deco || atelier.here)) || (two && first + !!lead + plot + deco > 1)) snacks.n = 0;       // (two of these leave room for one)
    const gives = two && first + two + !!lead + plot + deco + !!snacks.n > 2 ? false : tame && (own ? place : 3 - first - paws - !!snacks.n) < 1 ? false : artist || (!!friend && mine.ready && !((atelier.here || lead || plot || deco || step3) && pal && snacks.n) && !(step3 && (atelier.here || lead || plot || deco) && (pal || snacks.n)) && spare()), stray = !!cat && !life.on && !cat.eating && !eating;
    // There is room for three, saying hello first: that one is gone when it has been pressed. A cat can still be
    // tapped to stroke it, and fed from the menu.
    // (For holding out a hand to somebody a present waits as well, until hello has been said.)
    const most = 3 - first - two - !!lead - !!snacks.n - plot - deco - mat, give = gives && (artist || most > (hold === 'ask' ? 1 : 0));
    let left = most - !!give; const grip = prompt || (!!hold && left - (tame ? paws + home1 : atelier.here ? both : 0) > 0); if (grip && !prompt) left--; const pet = stray && left-- > 0; if (left <= 0) treats.n = 0;
    // (What can be done with a cat, js/hall-cat-life.js: two at most, three beside one that can be claimed, and in an atelier one place stays free for furnishing it.)
    // A neighbour's cat (js/hall-neighbours.js) as well: whichever of the two is nearer.
    const desk = calmly && !hands.with && (workshop.wants() || shops.wants() || water.wants() || (!arms && monster.wants()) || blots.wants() || !!draw.wants()), room4 = calmly && !feast ? clamp(left - desk - (!atelier.here ? 0 : atelier.here.mine ? both : 1), 0, 3) : 0, by = !tame && room4 && !garden.holding ? neighbours.near() : null, wild = by && cats ? cats.nearest(m.x, m.z) : null, closer = !!by && !(wild && wild.d < Math.hypot(by.x - m.x, by.z - m.z));
    let kin = tame ? paws : life.offer(closer ? 0 : room4) || 0; kin += neighbours.offer(kin ? 0 : by ? room4 : 0); left -= kin;
    hide(can.wave, !pal); can.wave.toggleAttribute('data-hail', hail); if (pal) setText(can.wave.lastElementChild, tr(hail ? 'hallGreetBack' : 'hallGreet'));
    hide(can.room, !lead); if (lead) { const n = lead.works.length, words = can.room.lastElementChild; if (words.children.length) { setText(words.firstElementChild, lead.title); setText(words.lastElementChild, tr(n === 1 ? 'hallIntoWork' : 'hallIntoWorks', { n })); } }
    spot.offer(two); hands.offer(grip); offer3(can.snack, snacks); offer3(can.feed, treats); hide(can.pet, !pet); hide(can.give, !give); if (give) setText(can.give.lastElementChild, tr(!artist ? 'hallPresent' : room.kind === 'atelier' ? 'atelierGiftLeave' : 'hallPresentForArtist'));
    if (snacks.n) setText(can.snack.children[1], tr(m.seat ? 'hallSnackEat' : 'hallSnackShare'));
    myYard.offer(deco); const spare1 = rest && !eating && !moving && left - !!treats.n > 0, homes = lane.offer(spare1) || village.offer(plot || spare1), pick = !!garden.offer && garden.offer(rest && !eating && !moving && left - !!treats.n - (homes && !plot) > 0);
    // Out in the garden the corner where a flower is left is the watering can's: before a picture there it is one of
    // these. The large view has everything, so that one comes first. Not with the can in my hand.
    const work = garden.zone && rest && !eating && !moving && !m.seat && !garden.holding ? gazing() : null, room3 = work ? 3 - arms - step3 - two - grip - pick - homes - deco - mat - kin - Object.entries(can).filter(([k, b]) => k !== 'view' && k !== 'flower' && !b.hidden).length : 0;
    hide(can.view, room3 < 1); hide(can.flower, room3 < 2 || !flowerState(work.work).can);
    // At the easel in my atelier, or before a drawing (js/hall-draw.js). In mine furnishing it and the photograph keep their places.
    const sketch = draw.offer(calmly && !(hands.with && draw.wants() === 'draw') ? 3 - arms - step3 - two - grip - pick - homes - deco - mat - kin - Object.values(can).filter(b => !b.hidden).length - (!atelier.here ? 0 : atelier.here.mine ? both : 1) : 0);
    const more = atelier.offers(rest && !eating && !moving && !anyOpen(), 3 - arms - sketch - step3 - two - grip - pick - homes - deco - mat - kin - Object.values(can).filter(b => !b.hidden).length);
    if (arms) monster.offer(1);         // (shown by now: those below count what is there)
    // The table of the workshop, if I stand at it. (Its screen puts nothing else out of my hands: the watering can may stay in them.)
    const craft = workshop.offer(calmly && !hands.with ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallWorkshop').length : 0);
    // The same before a shop by the sea.
    const trade = shops.offer(calmly && !hands.with ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallShop').length : 0);
    // And at the basket of water pistols (not on the pad of a game beside it).
    const splash = water.offer(calmly && !pads.at && !hands.with ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallWater').length : 0);
    // To drive off the blot that eats colours, or to wash off what it has left.
    const brave = arms ? 1 : monster.offer(calmly && !hands.with && !monster.first ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallMonster').length : 0);
    // A tiny blot is near: the pistol for it, where there is room.
    const tiny = blots.offer(calmly && !garden.holding && !hands.with && !brave ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallBlot').length : 0);
    // Sitting down at somebody's picnic, beside their mat.
    const lunch = picnic.offer(calmly && !garden.holding && !hands.with ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk' && b.id !== 'hallPicnic').length : 0);
    // Talking to somebody of the village comes after all of these: only where there is room for one more. (They can be pressed as well.)
    const chat = talk.offer(calmly && !garden.holding && !hands.with ? 3 - [...can.pet.parentElement.children].filter(b => !b.hidden && b.id !== 'hallFolk').length : 0);
    const some = play || chat > 0 || lunch > 0 || craft > 0 || trade > 0 || splash > 0 || brave > 0 || tiny > 0 || sketch > 0 || step3 > 0 || two || grip || homes || deco || pick || kin > 0 || more > 0 || Object.values(can).some(b => !b.hidden), now = [play, chat, lunch, craft, trade, splash, brave, tiny, sketch && draw.wants(), step3, dance.on, two, grip && hold, homes, deco, pick, kin, more, lead && lead.id, can.view.hidden, can.flower.hidden, can.wave.hidden, hail, can.snack.hidden, can.give.hidden, artist, can.pet.hidden, can.feed.hidden, innerWidth, innerHeight].join();
    if (now !== shown3) { shown3 = now; shifted = performance.now(); root.classList.toggle('can', some); const row = can.pet.parentElement; above = row.getBoundingClientRect().top - (parseFloat(getComputedStyle(row).getPropertyValue('--over')) || 0); }
    return some;
  }
  // With the thing itself on it, and how many of them I have.
  function offer3(b, { n, key }) {
    if (n) {
      const size = innerHeight <= 480 ? (innerWidth < 600 ? 25 : 28) : innerWidth <= 760 ? 34 : 40, face = key + size; if (b.dataset.face !== face) { b.dataset.face = face; b.firstElementChild.replaceWith(H.ui.item(key, size)); H.ui.sheet(b); }
      setText(b.lastElementChild, `×${n}`);
    }
    hide(b, !n);
  }

  boot().catch(e => { console.error('hall boot error:', e); fail('hallLoadFailed'); });
})(window.Hall);
