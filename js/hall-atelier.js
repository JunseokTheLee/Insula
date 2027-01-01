// Hall.atelier — joins the ateliers up with the hall page (2026-12-25): the way
// into one's own and into somebody else's, who may come in, inviting, and what
// can be done in there. The agreement: js/hall-atelier-plan.js. Needs i18n,
// common.js, auth.js, the other hall-atelier*.js, hall-viewer.js (Hall.ui).
// Styles: css/hall-atelier.css. Used by js/hall.js only; loaded just before it.
//
// Hall.atelier.create({ … what hall.js lends it }) -> atelier
//      besides what the garden gets: row (the buttons of what can be done here), hide, sure, calm, pushScreen, popScreen,
//      paint, room() the room I am in, member() whether I have an account that is filled in, fruits(n),
//      goOut() out to where I was before (where that is only js/hall.js knows)
//   atelier.on                      there are ateliers at all
//   atelier.withRooms(plan)         { rooms, byId, all } with my own added: the tree in the garden and the menu lead to it
//   atelier.room(id)                the Room of an id, 'atelier' (mine) or 'atelier-<owner>'; null when it is none, or while they are off
//   await atelier.knock(room) → true: I may go in now. Else it has been said why not: null, that door is shut; false, it could not be asked
//   await atelier.before(room) → before any room is built: null, one cannot go in there. An artist's room learns in here
//                                   whether the signpost to their atelier is there for me (room.den)
//   atelier.enter(room) · atelier.leave() · atelier.update(dt) · atelier.tap(hit) -> bool · atelier.hint() -> text | null
//   atelier.offers(may, left) -> n  its buttons in the row: may, my doll stands still with its hands free; left, how many still fit
//   atelier.met(id)                 we have both waved (js/hall-greet.js): I may ask them round, and they me
//   atelier.heard(id, act)          'invite', and 'fit': the owner has put up something, or chosen anew who may be in here
//   await atelier.mayVisit(owner)   whether there is an atelier of theirs I may enter
//   atelier.isOpen · atelier.close()        a card, the village, the shop or the camera is open
//   atelier.villageOn               there is a village: the ateliers open to everybody, to look through (js/hall-atelier-village.js).
//                                   Known from the start and always the same
//   atelier.village() -> bool       opens it, with its own step of Back; false: not now (a room is changing, something else is open)
//   await atelier.lettersCame(gone, all)   the letters of invitation left for me, the last thing that comes up on arriving
//                                   (js/hall-atelier-letters.js); all: also those I have seen, for /hall?letters
//   atelier.writeLetter()           asks whether to leave one in the atelier I am in
//   atelier.way(d) -> { name } | null     in somebody else's: d 1 or -1 leads on to another one ('' while it is not known whose)
//   atelier.stroll(d)               and goes there; whoever has shut the door meanwhile is passed over
//   atelier.found(key)              one more of it is mine: found in the hall (js/hall-treasure.js)
//   atelier.stock(owned)            what is mine has changed by a present of furniture: a Map, or nothing to have it asked for anew.
//                                   Outside of my atelier nothing has to be done: it is asked for on the way in
//   atelier.decorate()              what its button does, for somebody who is in there (a present is to be put up)
//   atelier.arranging               furniture is being moved about: taps and buttons are the shop's
//   atelier.covers                  the camera draws the screen itself · atelier.busy  every frame counts
//
// WHO MAY COME IN is the owner's choice, made on a card the first time they
// are inside; until then nobody can. Somebody who is refused learns only that
// it is shut, never why. An invitation opens no door: whoever is asked round
// gets the button only when the database lets them in anyway. Whoever closes the
// card without choosing is asked once more on this browser, after they have
// furnished the room and saved it (askLater). In the village are those open to
// everybody, unless their owner would rather not; whoever opened theirs before
// there was a village is told so once, and can take it off there and then.
"use strict";
(function (H) {
  H.atelier = { create };
  const MET_FOR = 90000;            // ms after waving in which one can ask the other round
  const ASKED_FOR = 45000;          // ms an invitation is there to be followed
  const NEAR = 2.6;                 // metres: farther away than that nobody is asked round
  const TELL = 4000;                // ms between two words to the visitors that something has been put up
  const FRESH = 6000;               // ms the answer at the door is good for
  const KNOWN = 300000;             // ms it is remembered which artists' little doors are there for me
  const TRIES = 4;                  // doors knocked at in a row, when some have been shut meanwhile
  // + my id: what has come up by itself once on this browser and does not again.
  const ONCE = { told: 'weavo.hall.village.told.', who: 'weavo.hall.atelier.asked.' };       // mine is in the village · who may come in, after saving
  const WHO = [['all', 'people', 'atelierWhoAll', 'atelierWhoAllText'], ['follow', 'heart', 'atelierWhoFollow', 'atelierWhoFollowText'], ['me', 'lock', 'atelierWhoMe', 'atelierWhoMeText']];

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, stage, mount, net, say, cover, uncover } = h, P = H.atelierPlan, D = H.atelierData, U = H.ui;
    const on = !!(P && D && H.atelierRoom && (settings.atelierEnabled === true || H.mockAtelier)), now = () => performance.now();
    const rooms = new Map();        // owner id, or '' for a guest's → Room: always the same object, for rooms are compared by it
    let here = null, turn = 0, answer = null, own = null, shop = null, photo = null, life = null;       // own: what the database said of mine { state, fruits, owned }
    let first = null, screen = false, ready = 0;

    // ---------- the rooms ----------
    const homeId = () => (me.id ? P.roomId(me.id) : 'atelier');
    function make(owner, mine) {
      if (!rooms.has(owner)) rooms.set(owner, { id: mine ? homeId() : P.roomId(owner), kind: 'atelier', title: mine ? tr('atelierMine') : tr('atelierRoom'), artist: null, works: [], owner: { id: owner, name: mine ? H.data.myName() : '' }, mine, state: null, back: null });
      const r = rooms.get(owner); r.mine = mine; return r;
    }
    const home = () => make(me.id || '', true);
    function room(id) {
      if (!on || !/^atelier(-|$)/.test(String(id))) return null; if (id === 'atelier' || id === homeId()) return home();
      const owner = P.ownerOf(id); return owner ? make(owner, false) : null;
    }
    function withRooms(plan) {
      const rest = plan.rooms.filter(r => r.kind !== 'atelier'), byId = new Map([...plan.byId].filter(([, r]) => r.kind !== 'atelier')); if (!on) return { ...plan, rooms: rest, byId };
      const r = home(); byId.set(r.id, r); return { ...plan, rooms: [...rest, r], byId };
    }
    const named = (r, name) => { r.owner.name = name || r.owner.name; r.title = r.mine ? tr('atelierMine') : r.owner.name ? tr('atelierOf', { name: r.owner.name }) : tr('atelierRoom'); };

    // ---------- at the door ----------
    // The answer is asked for once and used when the room is built.
    async function ask(r) {
      if (answer && answer.room === r && now() - answer.at < FRESH) return answer.r;
      const got = r.mine ? await D.mine({ enter: true }) : await D.visit(r.owner.id);
      if (got.ok) {
        r.state = got.state; if (!r.mine) named(r, got.owner.name); else { own = { ...got, by: me.id }; if (got.gift) first = got.gift; if (h.fruits && got.fruits != null) h.fruits(got.fruits); }
      }
      answer = { room: r, r: got, at: now() }; return got;
    }
    const refuse = reason => say(tr({ closed: 'atelierClosed', none: 'atelierNone', signin: 'atelierClosed' }[reason] || 'atelierFailed'), 5);
    async function knock(r) {
      if (r.mine && !h.member()) { if (me.id) say(tr('atelierSignupFirst'), 5); else h.ask('atelier'); return false; }
      // (standing in it already: nothing to ask)
      const slow = setTimeout(() => say(tr('atelierKnock'), 5), 350), got = await ask(r); clearTimeout(slow);
      if (got.ok) return true; answer = null; if (letters && !r.mine && ['closed', 'none'].includes(got.reason)) letters.shut(r.owner.id); refuse(got.reason); return ['closed', 'none'].includes(got.reason) ? null : false;
    }
    let late = null;                // what is to be said in the room one finds oneself in instead
    async function before(next) {
      if (!on) return next.kind === 'atelier' ? null : false;
      if (next.kind === 'artist') { await doors(next); return false; }
      if (next.kind !== 'atelier') return false;
      if (next.mine && !h.member()) { late = () => (me.id ? say(tr('atelierSignupFirst'), 5) : h.calm().then(() => h.ask('atelier'))); return null; }
      const got = await ask(next); answer = null; if (!got.ok) { late = () => refuse(got.reason); return null; }
      return false;
    }
    // Which artists' ateliers are there for me: asked for all of them at once, when I first go to see one of them.
    let told = { at: -1e9, by: null, open: new Set() };
    async function doors(next) {
      const id = next.artist && next.artist.id; if (!id) return;
      if (told.by !== (me.id || '') || now() - told.at > KNOWN) {
        const all = h.artists(), ids = [id, ...all.filter(a => a !== id)].slice(0, 60), mark = { at: now(), by: me.id || '', open: new Set() };
        const got = await Promise.race([D.look(ids), new Promise(ok => setTimeout(() => ok(null), 1500))]); if (got) { mark.open = got; told = mark; } else told = { ...mark, at: -1e9 };
      }
      const may = id === me.id || told.open.has(id), r = may ? room(P.roomId(id)) : null; if (r && !r.mine && !r.owner.name) named(r, next.artist.name); next.den = r;
    }
    async function mayVisit(owner) { return on && !!owner && owner !== me.id && (await D.look([owner])).has(owner); }

    // ---------- inside ----------
    function enter(next) {
      if (late) { setTimeout(late, 1100); late = null; }
      here = on && next.kind === 'atelier' ? next : null; turn++; answer = null; stage.classList.toggle('in-atelier', !!here); if (!here) { if (photo) guard(() => photo.enter({ room: next })); return; }
      ready = now() + 900; if (!here.mine && village) village.been(here.owner.id); strolls();
      theCamera();
      if (here.mine) theShop();
      if (shop && shop.enter) guard(() => shop.enter({ state: here.state, owned: own && own.owned, fruits: own && own.fruits, mine: here.mine }));
      hang(); if (letters) guard(() => letters.enter(here));
      if (here.mine && !here.state.who) welcome(turn); else { first = null; if (here.mine) inVillage(turn); } opening = false;
    }
    // One for all rooms, from the start, when photos can be kept (js/hall-photo-plan.js); else made in the first atelier.
    function theCamera() {
      if (!photo && H.atelierPhoto) photo = guard(() => H.atelierPhoto.create({ THREE, stage, mount, world, actors, settings, sound, say, data: D, reduced, cover, uncover, look: h.look, paint: h.paint, pet: h.pet, cats: h.cats, art: h.art, took: h.took, member: h.member, askSignIn: () => h.ask(here ? 'polaroid' : 'album') }));
    }
    // Made when it is wanted first: in my atelier, or in my yard (Hall.atelierShop.store).
    function theShop() {
      if (shop || !H.atelierShop) return shop;
      shop = guard(() => H.atelierShop.create({ THREE, stage, mount, world, actors, settings, sound, say, data: D, reduced, cover, uncover, anyOpen: h.anyOpen }));
      if (shop) { shop.onState = (state, done) => { const was = here && here.state.level; refit(state); if (done && here) askLater(turn, here.state.level > was); }; shop.onFruits = n => { if (own) own.fruits = n; if (h.fruits && n != null) h.fruits(n); }; }
      return shop;
    }
    if (on && H.atelierShop) H.atelierShop.from = theShop;
    const guard = f => { try { return f(); } catch (e) { console.error('hall atelier error:', e); return null; } };
    if (H.photoData && H.backdrop && H.photoData.has(settings)) theCamera();
    function hang() { if (photo && here) guard(() => photo.enter({ owner: here.owner, mine: here.mine, state: here.state, board: world.atelier && world.atelier.board })); }
    function leave() {
      turn++; if (!here) { if (photo) guard(() => photo.leave()); if (shop && shop.isOpen) guard(() => shop.close()); return; } if (card.open) closeCard(); endShop(); if (photo) guard(() => photo.leave()); if (shop && shop.leave) guard(() => shop.leave()); if (letters) guard(() => letters.leave());
      if (life) { life.set([]); life.root.removeFromParent(); } here = null; stage.classList.remove('in-atelier', 'strolling'); clearTimeout(later); later = 0;
    }
    function endShop() { if (!shop) return; if (shop.arranging) guard(() => shop.arrange(false)); if (shop.isOpen) guard(() => shop.close()); arranged(); }
    async function welcome(mine) {
      await new Promise(r => setTimeout(r, reduced ? 300 : 1400)); if (mine !== turn) return; await h.calm(); if (mine !== turn || !here || !here.mine) return;
      const gift = first; first = null; askWho(gift);
    }

    // ---------- the village ----------
    const villageOn = on && !!H.atelierVillage && !!D.hasVillage && D.hasVillage(settings);
    const village = villageOn ? H.atelierVillage.create({ mount, sound, data: D, cover, uncover, here: () => here && here.owner.id, onVisit: visitOne, onHome }) : null;
    let seeking = false, opening = false;                  // opening: I am going home to open the door
    function openVillage() { if (!village || h.moving() || h.anyOpen()) return false; village.open(); return true; }
    function onHome() { if (here && here.mine) { askWho(); return; } opening = true; setTimeout(() => { opening = false; }, 20000); h.goTo('atelier'); }
    // The first of them that lets me in. Whoever is not there any more is passed over without a word.
    async function visitOne(ids) {
      if (seeking || !ids.length) return; seeking = true; const from = h.room(), slow = setTimeout(() => say(tr('atelierKnock'), 5), 350);
      try {
        for (const id of ids.slice(0, TRIES)) {
          const r = room(P.roomId(id)); if (!r || r === from) continue;
          const got = await ask(r); if (h.room() !== from || h.moving() || h.anyOpen()) return;
          if (got.ok) { h.goTo(r.id); return; }            // (the answer is still good: it is not asked for again)
          answer = null; if (!['closed', 'none', 'signin'].includes(got.reason)) { refuse(got.reason); return; } village.gone(id);
        }
        clearTimeout(slow); if (ids.length > 1) say(tr('villageShut'), 5); else refuse('closed');
      } finally { clearTimeout(slow); seeking = false; }
    }
    // From one to the next, by the arrows that lead from picture to picture elsewhere.
    const way = d => { if (!village || !here || here.mine) return null; const name = village.peek(d); return name === null ? null : { name }; };
    function strolls() { stage.classList.toggle('strolling', !!way(1)); }
    async function stroll(d) {
      if (!way(d) || seeking) return; const mine = turn, ids = await village.around(d); if (mine !== turn || h.anyOpen()) return;
      if (!ids) say(tr('atelierFailed'), 5); else if (!ids.length) say(tr('villageOnlyThis'), 5); else await visitOne(ids);
      if (mine === turn) strolls();
    }
    // Mine has been open to everybody since before there was a village, and is in there: its owner is told once.
    // Closed without an answer it does not come again on this browser: the card of who may come in has it, too.
    const ups = new Set(), wasUp = what => { try { return ups.has(what + me.id) || !!localStorage.getItem(ONCE[what] + me.id); } catch (e) { return ups.has(what + me.id); } };
    function isUp(what) { ups.add(what + me.id); try { localStorage.setItem(ONCE[what] + me.id, '1'); } catch (e) { /* once per visit, then */ } }
    async function putUp(on2) { const r = await village.list(on2); if (r.ok && own) own.village = r.me || { who: 'all', listed: on2, told: true }; return r; }
    // It is shown there, and its owner does not know. (Not before 0082 has been applied: until then it is not listed.)
    const untold = () => !!village && !!own && !!own.village && own.village.listed && !own.village.told;
    async function inVillage(mine) {
      const gone = () => mine !== turn || !here || !here.mine; if (!village) return;
      if (here.state.who !== 'all' || (opening && own && own.village && !own.village.listed)) { if (opening) { await new Promise(r => setTimeout(r, 1200)); await h.calm(); if (!gone()) askWho(); } return; }
      if (!untold() || wasUp('told')) return;
      await new Promise(r => setTimeout(r, reduced ? 300 : 1400)); if (gone()) return; await h.calm(); if (gone() || card.open || here.state.who !== 'all' || !untold() || wasUp('told')) return;
      isUp('told'); tellVillage();
    }
    // Furnished and saved, and nobody can come to see it, for it has not been said who may. Once the room has grown.
    async function askLater(mine, grew) {
      const gone = () => mine !== turn || !here || !here.mine || !!here.state.who || wasUp('who'); if (gone()) return;
      await new Promise(r => setTimeout(r, grew ? 4600 : 1600)); if (gone()) return; await h.calm(); if (gone() || card.open) return;
      isUp('who'); askWho(null, true);
    }

    // ---------- letters of invitation ----------
    // Left behind in somebody's atelier for whenever they come back. Not the invitation below, which is for somebody who
    // stands beside me at this moment.
    const lettersOn = on && !!H.atelierLetters && !!D.hasLetters && D.hasLetters(settings);
    const letters = lettersOn ? guard(() => H.atelierLetters.create({ THREE, world, actors, settings, sound, mount, data: D, reduced, say, cover, uncover, calm: h.calm, member: h.member, walk: h.walk, goTo: h.goTo, petals,
      ask: h.ask, busy: () => h.moving() || h.anyOpen() || arranging, open: async () => { const k = await knowOwn(); return k && k.state ? k.state.who : undefined; } })) : null;
    async function lettersCame(gone, all) { if (letters) await letters.came(gone, all); }

    // ---------- something has been put up ----------
    let later = 0, lately = -1e9, reading = false;
    function refit(state) {
      if (!here || !state) return; here.state = own && here.mine ? (own.state = state) : state;
      const by = world.setAtelier(state, { grow: true }); if (!by) return; actors.refit(by); hang(); if (letters) guard(() => letters.place());
      if (by.up) { grown(); if (shop && shop.enter && here.mine) guard(() => shop.enter({ state, owned: null, fruits: null, mine: true, grown: true })); }
      if (here.mine && !later) later = setTimeout(() => { later = 0; lately = now(); if (here && here.mine) net().act({ type: 'fit' }); }, Math.max(0, lately + TELL - now()));
    }
    // The walls have moved apart: light and petals in every corner, and a cheer.
    function grown() {
      const mine = turn, { w, d } = P.size(here.state.level); say(tr('atelierGrown'), 7); play('grown'); if (world.overview) { world.overview(true); setTimeout(() => { if (mine === turn && !arranging) world.overview(false); }, 3600); }
      setTimeout(() => { if (mine === turn && !actors.me.seat && !actors.me.walking) actors.gesture(null, 'cheer'); }, 500);
      const colors = ['#ff9b82', '#ffd67a', '#aedfc4', '#a9d8ee', '#d3c2f0', '#ffc6c2'];
      [[0, 0, 0.2], [-0.36, -0.36, 0.7], [0.36, -0.36, 1], [0.36, 0.3, 1.3], [-0.36, 0.3, 1.6]].forEach(([x, z, t]) => setTimeout(() => { if (mine === turn) petals({ x: x * w, y: 1.1, z: z * d }, colors); }, t * 1000));
    }
    function petals(at, colors) {
      if (reduced || !H.gardenLife) return; if (!life) { life = guard(() => H.gardenLife.create({ THREE, reduced })); if (!life) return; }
      if (life.root.parent !== world.scene) world.scene.add(life.root); life.burst({ ...at, colors, kind: 'bloom' });
    }
    const play = (name, ...how) => { if (sound.play) guard(() => sound.play(name, ...how)); };
    async function again() {
      if (reading || !here || here.mine) return; reading = true; const r = here, mine = turn;
      try { const got = await D.visit(r.owner.id); if (mine !== turn) return; if (got.ok) refit(got.state); else if (got.reason === 'closed') { const word = late = () => refuse('closed'); if (h.goOut() === false) h.goTo('main'); setTimeout(() => { if (late === word) late = null; }, 4000); } } finally { reading = false; }
    }

    // ---------- the card: whose door it is open to ----------
    const card = { el: null, open: false, wants: null, timer: 0 };
    function askWho(gift = null, saved = false) {
      if (!here || !here.mine || card.open) return; if (!card.el) build();
      // (whether it is to be in the village: a no from before stays one)
      const { title, body } = card, now3 = here.state.who, begins = !now3 && !saved; card.wants = now3; card.listed = now3 === 'all' && own && own.village ? own.village.listed : null; const v = own && own.village; card.shows = !v || v.listed || (!v.told && now3 !== 'all'); title.textContent = tr(gift || begins ? 'atelierWelcome' : 'atelierWho'); body.textContent = '';
      if (gift) {
        const box = U.make('div', 'hallhm-gift'); box.append(chip('fruit', tr('atelierGiftFruits', { n: gift.fruits })), chip('sit', tr('atelierGiftStool'))); body.append(U.make('p', 'h-text', tr('atelierWelcomeText')), box);
      } else if (!now3) body.append(U.make('p', 'h-text', tr(saved ? 'atelierWhoYet' : 'atelierWelcomeText')));
      const q = U.make('div', 'hallhm-who'), done = U.button({ cls: 'h-btn main hallhm-done', icon: 'check', text: tr('atelierWhoDone') }, choose); q.setAttribute('role', 'radiogroup'); q.setAttribute('aria-label', tr('atelierWho'));
      const show = () => { for (const b of q.children) b.setAttribute('aria-checked', String(b.dataset.who === card.wants)); done.disabled = !card.wants; if (list) showList(); };
      for (const [who, picture, name, text] of WHO) {
        const b = U.button({ cls: 'hallhm-one', icon: picture }, () => { card.wants = who; play('pop'); show(); }), words = U.make('span'); b.setAttribute('role', 'radio'); b.dataset.who = who;
        words.append(U.make('strong', '', tr(name)), U.make('small', '', tr(who === 'me' && letters ? 'letterWhoMeText' : text))); b.append(words); q.append(b);
      }
      // Open to everybody: and to be found in the village, unless I would rather not.
      const list = village && U.button({ cls: 'hallhm-list', icon: 'check', text: tr('villageShow') }, () => { card.shows = !card.shows; play('pop'); showList(); });
      function showList() {
        const all = card.wants === 'all', known = now3 !== 'all' || card.listed !== null; list.hidden = !all || !known; list.setAttribute('aria-checked', String(card.shows));
        q.querySelector('[data-who="all"] small').textContent = tr(known && card.shows ? 'villageWhoAllText' : 'atelierWhoAllText');
      }
      if (list) list.setAttribute('role', 'checkbox');
      if (gift || begins) body.append(U.make('h3', '', tr('atelierWho'))); body.append(q, ...(list ? [list] : []), done); show(); showCard(); if (gift) play('gift');
    }
    function showCard() { const { el, body } = card; clearTimeout(card.timer); el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); card.open = true; cover(); U.dialog(el, { onEscape: closeCard }); }
    function tellVillage() {
      if (!here || !here.mine || card.open) return; if (!card.el) build(); const { title, body } = card, row = U.make('div', 'hallhm-two');
      const fine = () => { if (saving) return; closeCard(); play('pop'); putUp(true); };       // (nothing changes by it: no need to wait, nor to hear that it failed)
      const off = async () => { if (saving) return; const mine = turn; saving = true; const r = await putUp(false); saving = false; if (mine !== turn) return; if (!r.ok) { toast(tr('atelierWhoFailed')); return; } closeCard(); play('pop'); say(tr('villageNowOut'), 5); };
      title.textContent = tr('villageTold'); row.append(U.button({ cls: 'h-btn main', icon: 'check', text: tr('villageToldYes') }, fine), U.button({ cls: 'h-btn soft', text: tr('villageToldNo') }, off));
      body.replaceChildren(U.make('p', 'h-text', tr('villageToldText')), row); showCard();
    }
    function chip(picture, text) { const c = U.make('span', 'hallhm-chip'); c.append(U.icon(picture), U.make('span', '', text)); return c; }
    function build() {
      const el = card.el = U.make('section', 'hallp hallhm-card'), sheet = U.make('div', 'h-sheet hallp-sheet'), head = U.make('header', 'hallp-head'); card.title = U.make('h2'); card.body = U.make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; card.title.id = 'hallhmTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallhmTitle');
      head.append(card.title, U.button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => closeCard())); sheet.append(head, card.body); el.append(sheet); mount.append(el);
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) closeCard(); });
    }
    function closeCard() {
      if (!card.open) return; card.open = false; card.el.classList.remove('on'); U.endDialog(card.el); card.timer = setTimeout(() => { card.el.hidden = true; card.body.textContent = ''; }, U.still() ? 0 : 220); uncover();
    }
    let saving = false;
    async function choose() {
      const who = card.wants, mine = turn; if (!who || saving) return; const same = here && here.state.who === who && !(who === 'me' && letters), shows = card.shows, tell = !!village && who === 'all' && (!same || (card.listed !== null && card.listed !== shows));
      if (same) { if (tell) { saving = true; const { ok } = await putUp(shows); saving = false; if (mine !== turn || !here) return; if (!ok) { toast(tr('atelierWhoFailed')); return; } play('pop'); say(tr(shows ? 'villageNowIn' : 'villageNowOut'), 5); } else if (who === 'all' && untold()) putUp(true); closeCard(); return; }        // (it has just been read there)
      // What is not to be in the village is kept out of it before the door opens: an open one is in there by itself.
      saving = true; const no = tell && !shows ? await putUp(false) : null, r = no && !no.ok && no.reason !== 'off' ? no : await D.open(who), listed = r.ok && tell && shows && (await putUp(true)).ok; saving = false; if (mine !== turn || !here) return;
      if (!r.ok) { toast(tr('atelierWhoFailed')); return; } if (village) village.stale();
      const had = here.state.who; here.state = { ...here.state, who }; if (own) own.state = here.state; if (who === 'me' && letters) letters.recalled(); closeCard(); if (had) net().act({ type: 'fit' });        // whoever may not be here any more is seen out
      play('pop'); say(tr({ all: listed ? 'villageNowAll' : 'atelierNowAll', follow: 'atelierNowFollow', me: 'atelierNowMe' }[who]), 5);
    }

    // ---------- asking one another round ----------
    const met = new Map(); let guest = null, invited = null, asked = new Set();       // guest: whom I may ask round; invited: who has asked me
    async function friends(id) {
      if (!on) return; met.set(id, now()); if (!me.id || !h.member() || asked.has(id)) return;
      if (here && here.mine) return;                               // they are here already
      await knowOwn(); const who = own && own.state && own.state.who, may = who === 'all' || (who === 'follow' && await follows(id)); if (may && actors.peers.has(id)) guest = { id, until: now() + MET_FOR };
    }
    async function knowOwn() {
      if (!own || own.by !== me.id) { own = null; const by = me.id, r = await D.mine(); if (r.ok && by === me.id) own = { ...r, by }; }      // (somebody else may be signed in now)
      return own;
    }
    async function follows(id) { if (H.mock) return true; try { return await fetchIsFollowing(me.id, id); } catch (e) { return false; } }
    function invite() {
      if (!guest) return; const { id } = guest; guest = null; asked.add(id);
      if (net().act({ type: 'invite', to: id }) === false) { asked.delete(id); say(tr('hallGreetLost'), 4); return; }
      actors.wave(null, id); play('greet'); say(tr('atelierInvited'), 5);
    }
    async function heard(id, act) {
      if (!on) return;
      if (act.type === 'fit') { if (here && !here.mine && id === here.owner.id) again(); return; }
      if (act.type !== 'invite' || act.to !== actors.selfId || now() - (met.get(id) || -1e9) > MET_FOR + 15000) return;
      met.delete(id); if (!await mayVisit(id) || (here && here.owner.id === id)) return; invited = { id, until: now() + ASKED_FOR }; play('greet'); say(tr('atelierInvitation'), 7);
    }

    // ---------- the buttons ----------
    const bs = {};
    function mountButtons() {
      const add = (key, slot, picture, text, go) => { const b = bs[key] = U.button({ cls: 'h-btn', icon: picture, text: tr(text) }, h.sure(go)); b.dataset.slot = slot; b.hidden = true; h.row.append(b); };
      add('go', 'visit', 'home', 'atelierGo', () => { if (!invited) { if (atPost()) follow(world.post); return; } const r = room(P.roomId(invited.id)); invited = null; if (r) h.goTo(r.id); });
      add('invite', 'visit', 'home', 'atelierInvite', invite);
      add('letter', 'letter', 'letter', 'letterLeave', () => { if (letters) letters.write(); });
      add('fit', 'fit', 'sit', 'atelierFit', () => { if (shop) guard(() => shop.open()); });
      add('photo', 'photo', 'camera', 'atelierPhoto', () => { if (photo) guard(() => photo.start()); });
      add('who', 'who', 'people', 'atelierDoorFor', () => askWho());
      add('letters', 'letter', 'letter', 'letterOpen', () => { if (letters) letters.show(); });          // (last: it comes up in the place of the one before, and nothing else moves)
    }
    if (on) mountButtons();
    function offers(may, left) {
      if (!on) return 0; const t = now(), beside = g => { const p = g && actors.peers.get(g.id), m = actors.me; return !!p && Math.hypot(p.x - m.x, p.z - m.z) < NEAR; }, up = {};
      if (guest && (t > guest.until || !actors.peers.has(guest.id))) guest = null; if (invited && t > invited.until) invited = null;
      let n = 0; const take = (key, wants) => { up[key] = may && wants && n < left && !arranging; if (up[key]) n++; };
      take('go', !!invited || (atPost() && !world.post.mine)); take('invite', !up.go && !invited && !!guest && beside(guest));
      const inside = here && t > ready, shoots = !!photo && photo.can !== false && !photo.always; take('fit', inside && here.mine && !!shop);
      // (A photograph keeps its place beside the letter, unless the camera has a button of its own. At my own rack that takes the one of who may come in.)
      take('letter', inside && !!letters && letters.can && left - n > (shoots ? 1 : 0)); take('photo', inside && shoots);
      take('letters', inside && !!letters && letters.near()); take('who', inside && here.mine && !actors.me.seat);
      for (const key in bs) h.hide(bs[key], !up[key]); return n;
    }

    // ---------- moving furniture about ----------
    // The shop does it on the canvas; here it only gets its step of Back.
    let arranging = false;
    function arranged() {
      const is = !!(shop && shop.arranging); if (is === arranging) return; arranging = is; stage.classList.toggle('arranging', is);
      if (is) { screen = true; actors.stop(); actors.stand(); h.pushScreen(() => { screen = false; if (shop && shop.arranging) guard(() => shop.arrange(false)); }); } else if (screen) { screen = false; h.popScreen(); }
      if (world.overview) world.overview(is);
    }
    // The signpost beside the present box in an artist's room (js/hall-atelier-sign.js): one tap, I walk there and go in.
    const atPost = () => { const k = world.post, m = actors.me; return !!k && !here && !m.seat && Math.hypot(k.x - m.x, k.z - m.z) < 1.45; };
    function follow(k) {
      const go = () => { if (world.post === k && !h.moving() && !h.anyOpen()) h.goTo(k.id); };
      if (atPost() && !actors.me.walking) go(); else { world.turnTo(k.stand.yaw); h.walk(k.stand, go); }
    }
    function tap(hit) {
      if (hit.kind === 'post') { if (on) follow(hit.post); return true; }
      if (!here) return false; if (shop && here.mine && shop.arranging) { guard(() => shop.tap(hit)); return true; }
      if (letters && guard(() => letters.tap(hit))) return true;
      if (hit.kind === 'board') { if (!photo || !guard(() => photo.tap(hit))) walkUp(hit); return true; }
      // (An easel of mine is for drawing, js/hall-draw.js, which comes first; where one cannot draw it is a piece of furniture like any other.)
      if (hit.kind === 'thing' || hit.kind === 'easel') { const s = hit.seat && actors.freeSeat(hit.seat.x, hit.seat.z, 0.9); if (s && actors.opens(s)) { if (s.lie && s.lie.den) actors.enter(s, h.walk); else h.toSeat(s); } else { walkUp(hit); if (hit.seat && hit.seat.lie && hit.seat.lie.den) h.say(tr(s ? 'tentShut' : 'tentTaken'), 4); } return true; }
      return false;
    }
    function walkUp(hit) { const m = actors.me, p = hit.point || hit, to = world.settle(p.x + (m.x - p.x) * 0.05, p.z + (m.z - p.z) * 0.05, H.BODY_R); h.walk({ x: to.x, z: to.z, yaw: Math.hypot(p.x - to.x, p.z - to.z) > 0.2 ? H.util.heading(to.x, to.z, p.x, p.z) : null }); }
    function update(dt) {
      if (!here) { if (photo) guard(() => photo.update(dt)); return; } arranged(); if (shop && shop.update) guard(() => shop.update(dt)); if (photo && photo.update) guard(() => photo.update(dt)); if (letters) guard(() => letters.update(dt)); if (life) life.update(dt, { camera: world.camera, wall: Date.now() });
    }

    return {
      on, withRooms, room, knock, before, enter, leave, update, tap, offers, met: friends, heard, mayVisit, askWho, close, refit, villageOn, village: openVillage, way, stroll, lettersCame, writeLetter() { if (letters) letters.write(); }, get letters() { return letters; },
      found(key) { if (own && own.owned) own.owned.set(key, (own.owned.get(key) || 0) + 1); if (shop && shop.found) shop.found(key); if (D.came) D.came(key); },
      async stock(owned = null) {
        if (!here || !here.mine) return; const it = turn; if (!owned) { const r = await D.mine(); if (!r.ok || it !== turn) return; owned = r.owned; }
        if (own) own.owned = new Map(owned); if (shop && shop.stock) guard(() => shop.stock(owned));
      },
      decorate() { if (here && here.mine && shop && !arranging) guard(() => shop.open()); },
      camera(on, why) { if (photo) photo.offer(on, why); },         // its button, js/hall-atelier-photo.js: every frame
      get here() { return here; }, get arranging() { return arranging; }, get covers() { return !!(photo && photo.covers); }, get shop() { return shop; }, get photo() { return photo; }, get home() { return home(); },
      get busy() { return arranging || !!(photo && photo.busy) || !!(life && here && life.lively) || !!(here && letters && letters.lively) || !!(world.atelier && world.atelier.busy); },
      get isOpen() { return card.open || !!(village && village.isOpen) || !!(letters && letters.isOpen) || !!(shop && shop.isOpen) || !!(photo && photo.isOpen); },
      hint() { return !here ? null : (!arranging && letters && letters.hint()) || tr(arranging ? 'atelierHintArrange' : here.mine ? (here.state.things.length ? 'atelierHintMine' : 'atelierHintEmpty') : 'atelierHintVisit'); },
    };
    function close() { if (card.open) closeCard(); if (village && village.isOpen) village.close(); if (letters && letters.isOpen) letters.close(); if (shop && shop.isOpen) guard(() => shop.close()); if (photo && photo.isOpen) guard(() => photo.close()); }
  }
})(window.Hall);
