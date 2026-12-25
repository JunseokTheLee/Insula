// Hall.atelier — joins the ateliers up with the hall page (2026-12-25): the way
// into one's own and into somebody else's, who may come in, inviting, and what
// can be done in there. The agreement: js/hall-atelier-plan.js. Needs i18n,
// common.js, auth.js, the other hall-atelier*.js, hall-viewer.js (Hall.ui).
// Styles: css/hall-atelier.css. Used by js/hall.js only; loaded just before it.
//
// Hall.atelier.create({ … what hall.js lends it }) -> atelier
//      besides what the garden gets: row (the buttons of what can be done here), hide, sure, calm, pushScreen, popScreen,
//      paint, room() the room I am in, member() whether I have an account that is filled in, fruits(n)
//   atelier.on                      there are ateliers at all
//   atelier.withRooms(plan)         { rooms, byId, all } with my own added: the tree in the garden and the menu lead to it
//   atelier.room(id)                the Room of an id, 'atelier' (mine) or 'atelier-<owner>'; null when it is none, or while they are off
//   await atelier.knock(room, from) → true: I may go in now. Else it has been said why not. from: the room I come from
//   await atelier.before(room, from) → before any room is built: null, one cannot go in there. An artist's room learns in here
//                                   whether the little door to their atelier is there for me
//   atelier.enter(room) · atelier.leave() · atelier.update(dt) · atelier.tap(hit) -> bool · atelier.hint() -> text | null
//   atelier.offers(may, left) -> n  its buttons in the row: may, my doll stands still with its hands free; left, how many still fit
//   atelier.met(id)                 we have both waved (js/hall-greet.js): I may ask them round, and they me
//   atelier.heard(id, act)          'invite', and 'fit': the owner has put up something, or chosen anew who may be in here
//   await atelier.mayVisit(owner)   whether there is an atelier of theirs I may enter
//   atelier.isOpen · atelier.close()        a card, the shop or the camera is open
//   atelier.arranging               furniture is being moved about: taps and buttons are the shop's
//   atelier.covers                  the camera draws the screen itself · atelier.busy  every frame counts
//
// WHO MAY COME IN is the owner's choice, made on a card the first time they
// are inside; until then nobody can. Somebody who is refused learns only that
// it is shut, never why. An invitation opens no door: whoever is asked round
// gets the button only when the database lets them in anyway.
"use strict";
(function (H) {
  H.atelier = { create };
  const MET_FOR = 90000;            // ms after waving in which one can ask the other round
  const ASKED_FOR = 45000;          // ms an invitation is there to be followed
  const NEAR = 2.6;                 // metres: farther away than that nobody is asked round
  const TELL = 4000;                // ms between two words to the visitors that something has been put up
  const FRESH = 6000;               // ms the answer at the door is good for
  const KNOWN = 300000;             // ms it is remembered which artists' little doors are there for me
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
    async function knock(r, from) {
      if (r.mine && !h.member()) { if (me.id) say(tr('atelierSignupFirst'), 5); else h.ask('atelier'); return false; }
      // (standing in it already: nothing to ask)
      const slow = setTimeout(() => say(tr('atelierKnock'), 5), 350), got = await ask(r); clearTimeout(slow);
      if (got.ok) { r.back = wayBack(r, from); return true; } answer = null; refuse(got.reason); return false;
    }
    // Out again to where I came from; with an address straight into it, to the garden, or to the owner's pictures.
    const wayBack = (r, from) => (from && from.kind === 'atelier' ? (from.back && from.back !== r.id ? from.back : r.back) : from ? from.id : r.back || (r.mine ? 'garden' : r.owner.id));
    let late = null;                // what is to be said in the room one finds oneself in instead
    async function before(next, from) {
      if (!on) return next.kind === 'atelier' ? null : false;
      if (next.kind === 'artist') { await doors(next); return false; }
      if (next.kind !== 'atelier') return false;
      if (next.mine && !h.member()) { late = () => (me.id ? say(tr('atelierSignupFirst'), 5) : h.calm().then(() => h.ask('atelier'))); return null; }
      const got = await ask(next); answer = null; if (!got.ok) { late = () => refuse(got.reason); return null; }
      if (!next.back) next.back = wayBack(next, from); return false;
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
      here = on && next.kind === 'atelier' ? next : null; turn++; answer = null; stage.classList.toggle('in-atelier', !!here); if (!here) return;
      ready = now() + 900;
      if (!photo && H.atelierPhoto) photo = guard(() => H.atelierPhoto.create({ THREE, stage, mount, world, actors, settings, sound, say, data: D, reduced, cover, uncover, look: h.look, paint: h.paint, askSignIn: () => h.ask('polaroid') }));
      if (here.mine && !shop && H.atelierShop) {
        shop = guard(() => H.atelierShop.create({ THREE, stage, mount, world, actors, settings, sound, say, data: D, reduced, cover, uncover, anyOpen: h.anyOpen }));
        if (shop) { shop.onState = refit; shop.onFruits = n => { if (own) own.fruits = n; if (h.fruits && n != null) h.fruits(n); }; }
      }
      if (shop && shop.enter) guard(() => shop.enter({ state: here.state, owned: own && own.owned, fruits: own && own.fruits, mine: here.mine }));
      hang();
      if (here.mine && !here.state.who) welcome(turn); else if (first) first = null;
    }
    const guard = f => { try { return f(); } catch (e) { console.error('hall atelier error:', e); return null; } };
    function hang() { if (photo && here) guard(() => photo.enter({ owner: here.owner, mine: here.mine, state: here.state, board: world.atelier && world.atelier.board })); }
    function leave() {
      turn++; if (!here) return; if (card.open) closeCard(); endShop(); if (photo) guard(() => photo.leave()); if (shop && shop.leave) guard(() => shop.leave());
      if (life) { life.set([]); life.root.removeFromParent(); } here = null; stage.classList.remove('in-atelier'); clearTimeout(later); later = 0;
    }
    function endShop() { if (!shop) return; if (shop.arranging) guard(() => shop.arrange(false)); if (shop.isOpen) guard(() => shop.close()); arranged(); }
    async function welcome(mine) {
      await new Promise(r => setTimeout(r, reduced ? 300 : 1400)); if (mine !== turn) return; await h.calm(); if (mine !== turn || !here || !here.mine) return;
      const gift = first; first = null; askWho(gift);
    }

    // ---------- something has been put up ----------
    let later = 0, lately = -1e9, reading = false;
    function refit(state) {
      if (!here || !state) return; here.state = own && here.mine ? (own.state = state) : state;
      const by = world.setAtelier(state, { grow: true }); if (!by) return; actors.refit(by); hang();
      if (by.up) { grown(); if (shop && shop.enter && here.mine) guard(() => shop.enter({ state, owned: null, fruits: null, mine: true, grown: true })); }
      if (here.mine && !later) later = setTimeout(() => { later = 0; lately = now(); if (here && here.mine) net().act({ type: 'fit' }); }, Math.max(0, lately + TELL - now()));
    }
    // The walls have moved apart: light and petals in every corner, and a cheer.
    function grown() {
      const mine = turn, { w, d } = P.size(here.state.level); say(tr('atelierGrown'), 7); play('grown'); if (world.overview) { world.overview(true); setTimeout(() => { if (mine === turn && !arranging) world.overview(false); }, 3600); }
      setTimeout(() => { if (mine === turn && !actors.me.seat && !actors.me.walking) actors.gesture(null, 'cheer'); }, 500);
      if (reduced || !H.gardenLife) return; if (!life) { life = guard(() => H.gardenLife.create({ THREE, reduced })); if (!life) return; } world.scene.add(life.root);
      const colors = ['#ff9b82', '#ffd67a', '#aedfc4', '#a9d8ee', '#d3c2f0', '#ffc6c2'];
      [[0, 0, 0.2], [-0.36, -0.36, 0.7], [0.36, -0.36, 1], [0.36, 0.3, 1.3], [-0.36, 0.3, 1.6]].forEach(([x, z, t]) => setTimeout(() => { if (mine === turn && life) life.burst({ x: x * w, y: 1.1, z: z * d, colors, kind: 'bloom' }); }, t * 1000));
    }
    const play = (name, ...how) => { if (sound.play) guard(() => sound.play(name, ...how)); };
    async function again() {
      if (reading || !here || here.mine) return; reading = true; const r = here, mine = turn;
      try { const got = await D.visit(r.owner.id); if (mine !== turn) return; if (got.ok) refit(got.state); else if (got.reason === 'closed') { const word = late = () => refuse('closed'); if (h.goTo(r.back || 'main') === false) h.goTo('main'); setTimeout(() => { if (late === word) late = null; }, 4000); } } finally { reading = false; }
    }

    // ---------- the card: whose door it is open to ----------
    const card = { el: null, open: false, wants: null, timer: 0 };
    function askWho(gift = null) {
      if (!here || !here.mine || card.open) return; if (!card.el) build();
      const { el, title, body } = card, now3 = here.state.who; card.wants = now3; title.textContent = tr(gift || !now3 ? 'atelierWelcome' : 'atelierWho'); body.textContent = '';
      if (gift) {
        const box = U.make('div', 'hallhm-gift'); box.append(chip('fruit', tr('atelierGiftFruits', { n: gift.fruits })), chip('sit', tr('atelierGiftStool'))); body.append(U.make('p', 'h-text', tr('atelierWelcomeText')), box);
      } else if (!now3) body.append(U.make('p', 'h-text', tr('atelierWelcomeText')));
      const q = U.make('div', 'hallhm-who'), done = U.button({ cls: 'h-btn main hallhm-done', icon: 'check', text: tr('atelierWhoDone') }, choose); q.setAttribute('role', 'radiogroup'); q.setAttribute('aria-label', tr('atelierWho'));
      const show = () => { for (const b of q.children) b.setAttribute('aria-checked', String(b.dataset.who === card.wants)); done.disabled = !card.wants; };
      for (const [who, picture, name, text] of WHO) {
        const b = U.button({ cls: 'hallhm-one', icon: picture }, () => { card.wants = who; play('pop'); show(); }), words = U.make('span'); b.setAttribute('role', 'radio'); b.dataset.who = who;
        words.append(U.make('strong', '', tr(name)), U.make('small', '', tr(text))); b.append(words); q.append(b);
      }
      if (gift || !now3) body.append(U.make('h3', '', tr('atelierWho'))); body.append(q, done); show();
      clearTimeout(card.timer); el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); card.open = true; cover(); U.dialog(el, { onEscape: closeCard }); if (gift) play('gift');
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
      const who = card.wants, mine = turn; if (!who || saving) return; if (here && here.state.who === who) { closeCard(); return; }
      saving = true; const r = await D.open(who); saving = false; if (mine !== turn || !here) return;
      if (!r.ok) { toast(tr('atelierWhoFailed')); return; }
      const had = here.state.who; here.state = { ...here.state, who }; if (own) own.state = here.state; closeCard(); if (had) net().act({ type: 'fit' });        // whoever may not be here any more is seen out
      play('pop'); say(tr({ all: 'atelierNowAll', follow: 'atelierNowFollow', me: 'atelierNowMe' }[who]), 5);
    }

    // ---------- asking one another round ----------
    const met = new Map(); let guest = null, invited = null, asked = new Set();       // guest: whom I may ask round; invited: who has asked me
    async function friends(id) {
      if (!on) return; met.set(id, now()); if (!me.id || !h.member() || asked.has(id)) return;
      if (here && here.mine) return;                               // they are here already
      if (!own || own.by !== me.id) { own = null; const by = me.id, r = await D.mine(); if (r.ok && by === me.id) own = { ...r, by }; }      // (somebody else may be signed in now)
      const who = own && own.state && own.state.who, may = who === 'all' || (who === 'follow' && await follows(id)); if (may && actors.peers.has(id)) guest = { id, until: now() + MET_FOR };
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
      add('go', 'visit', 'home', 'atelierGo', () => { if (!invited) return; const r = room(P.roomId(invited.id)); invited = null; if (r) h.goTo(r.id); });
      add('invite', 'visit', 'home', 'atelierInvite', invite);
      add('fit', 'fit', 'sit', 'atelierFit', () => { if (shop) guard(() => shop.open()); });
      add('photo', 'photo', 'camera', 'atelierPhoto', () => { if (photo) guard(() => photo.start()); });
      add('who', 'who', 'people', 'atelierDoorFor', () => askWho());
    }
    if (on) mountButtons();
    function offers(may, left) {
      if (!on) return 0; const t = now(), beside = g => { const p = g && actors.peers.get(g.id), m = actors.me; return !!p && Math.hypot(p.x - m.x, p.z - m.z) < NEAR; }, up = {};
      if (guest && (t > guest.until || !actors.peers.has(guest.id))) guest = null; if (invited && t > invited.until) invited = null;
      let n = 0; const take = (key, wants) => { up[key] = may && wants && n < left && !arranging; if (up[key]) n++; };
      take('go', !!invited); take('invite', !invited && !!guest && beside(guest));
      const inside = here && t > ready; take('fit', inside && here.mine && !!shop); take('photo', inside && !!photo && photo.can !== false); take('who', inside && here.mine && !actors.me.seat);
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
    function tap(hit) {
      if (!here) return false; if (shop && here.mine && shop.arranging) { guard(() => shop.tap(hit)); return true; }
      if (hit.kind === 'board') { if (!photo || !guard(() => photo.tap(hit))) walkUp(hit); return true; }
      if (hit.kind === 'thing') { const s = hit.seat && actors.freeSeat(hit.seat.x, hit.seat.z, 0.9); if (s) h.toSeat(s); else walkUp(hit); return true; }
      return false;
    }
    function walkUp(hit) { const m = actors.me, p = hit.point || hit, to = world.settle(p.x + (m.x - p.x) * 0.05, p.z + (m.z - p.z) * 0.05, H.BODY_R); h.walk({ x: to.x, z: to.z, yaw: Math.hypot(p.x - to.x, p.z - to.z) > 0.2 ? H.util.heading(to.x, to.z, p.x, p.z) : null }); }
    function update(dt) {
      if (!here) return; arranged(); if (shop && shop.update) guard(() => shop.update(dt)); if (photo && photo.update) guard(() => photo.update(dt)); if (life) life.update(dt, { camera: world.camera, wall: Date.now() });
    }

    return {
      on, withRooms, room, knock, before, enter, leave, update, tap, offers, met: friends, heard, mayVisit, askWho, close, refit,
      get here() { return here; }, get arranging() { return arranging; }, get covers() { return !!(photo && photo.covers); }, get shop() { return shop; }, get photo() { return photo; }, get home() { return home(); },
      get busy() { return arranging || !!(photo && photo.busy) || !!(life && here && life.lively) || !!(world.atelier && world.atelier.busy); },
      get isOpen() { return card.open || !!(shop && shop.isOpen) || !!(photo && photo.isOpen); },
      hint() { return !here ? null : tr(arranging ? 'atelierHintArrange' : here.mine ? (here.state.things.length ? 'atelierHintMine' : 'atelierHintEmpty') : 'atelierHintVisit'); },
    };
    function close() { if (card.open) closeCard(); if (shop && shop.isOpen) guard(() => shop.close()); if (photo && photo.isOpen) guard(() => photo.close()); }
  }
})(window.Hall);
