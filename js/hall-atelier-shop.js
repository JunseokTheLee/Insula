// Hall.atelierShop — getting furniture for one's atelier with the fruits of the
// garden, and moving it about in the room itself (2026-12-25). The agreement:
// js/hall-atelier-plan.js. Needs i18n, common.js, hall-core.js, hall-viewer.js
// (Hall.ui), hall-atelier-catalog.js, -plan.js, -place.js (where things may
// stand) and -things*.js (the models). Styles: css/hall-atelier-shop.css
// (.hallas), the sheet on top of the menu's (.hallp, css/hall-panels.css).
// Used by js/hall-atelier.js only.
//
// Hall.atelierShop.create({ THREE, stage, mount, world, actors, sound, say, data, reduced, cover, uncover }) -> shop
//   shop.found(key)       one more of it is in the box: found in the hall (js/hall-treasure.js)
//   shop.stock(owned)     what is mine has changed otherwise, by a present given or got (js/hall-gift.js): a Map
//   shop.enter({ state, owned, fruits, mine })   I am in an atelier: what the database said of it; owned, fruits: null when unchanged
//   shop.leave()
//   shop.open(tab)          what the button "decorate" does: arranging begins; with a tab, or for somebody who has nothing
//                           else to put up, the sheet of things to get opens over it
//   shop.arrange(on)        arranging begins, or ends. Ended from outside (Back, leaving the room) what has been changed is
//                           kept: it is saved while one goes on. Only the button "cancel" throws it away
//   shop.arranging · shop.isOpen (the sheet) · shop.close() (the sheet)
//   shop.tap(hit)           a tap on the scene while arranging that did not meet a thing
//   shop.update(dt)         every frame, after the camera has been put where it belongs
//   shop.onState = (state, done) => {}    once the database has it, never before; done: by the button "done" · shop.onFruits = n => {}
//
// Hall.atelierShop.store({ owned, used, fruits, onOwned, onPick, onClose, key }) -> bool       the same sheet, opened in my yard
//   (js/hall-yard-plan.js) with what may stand there, things made for a yard first. false: not now (something of it is open).
//   owned     Map<key, n> (or a plain object), all I have of everything      fruits    how many, or null: as Hall.fruits says
//   used      key → n, a Map or a function: of those so many stand somewhere already, in the atelier and in the yard as it is on the screen
//   may(key), title, put, allUp   for the village's common ground (js/hall-commons.js): what else than a yard's things is offered, and the words
//   onOwned(owned, fruits)    after a purchase, a new Map; also when the sheet has been closed meanwhile
//   onPick(key)               this one is to be put up. The sheet is closed by then. It comes after onOwned
//   onClose()                 the sheet has been closed, before onPick
//   key       only the card of this one thing: the way to get a fence, stepping stones or a gate (they are not in the sheet). Closing the
//             card closes the sheet; onPick(key) for one that is mine already, or has just been got
//   sell      true: what of it can be given back instead, fences, stepping stones and gates as well. used counts what is chosen of those, too;
//             saved: key → n, the same for the yard as the database has it, a function;
//             save() -> Promise<bool>: has the yard saved as it is shown, before something goes that was put away a moment ago. onPick is never called then
//             placed(key) -> n, take(key) -> undo() | null, standing: what stands there can be given back without being put away first (2026-12-30): so many
//             of it do, take one away, and what the card says of it. undo puts it back should the database refuse. used has to be a function then
//             part: key: only the card of this one, and it is the one standing there that goes
//   mayTry(key), onTry(key)   while things are bought at the shop only (js/hall-shops-plan.js, 5): whether one more may be tried out there, and do it
//   market    the furniture shop itself (js/hall-shops-furniture.js, which says what is in it): buy, sell and basket in this sheet
// Hall.atelierShop.turn(page)       'buy' | 'sell' | 'basket', while it is open for the market · .pay(key) → what Hall.atelierData.buy answers, the ticket and the purse seen to
//   Back, Escape and Hall.atelier's isOpen and close() know it like the sheet in the atelier.
//
// ARRANGING. `work` is a draft; the room shows it (world.atelier.setState) and
// nothing is sent until "done". A thing that is being dragged is taken out of
// the room together with what stands on it and hangs in the air as models of
// its own (`held`), so the room is put together anew twice for each move
// however long it takes. Below it a pad shows where it would come to stand:
// always a place where it fits (Hall.atelierPlace), so nothing is ever put up
// wrongly, and nobody is told off.
//
// Dragging begins on a thing; anywhere else the finger turns the room as
// always. By keyboard: Tab to a thing in the tray, arrows move it, R turns it,
// Delete puts it away, Escape lets go of it.
//
// GIVING THINGS BACK. The tile "trade for fruits" in the tray opens the same
// sheet with what is in the box; one of it goes for half its price. What
// counts is the room as it was saved: a thing put away a moment ago has to be
// saved away first. A room never gets smaller for it.
//
// FRUITS ARE TAKEN BY THE DATABASE. Every purchase has a ticket; it is kept
// until there is an answer, so that pressing again after a lost one can never
// take them twice. What has come with the page but not yet with the database
// (its row in updates/ has not been applied) answers 'none': "not ready yet".
//
// ONE AND THE SAME THING stands in here or in my yard (js/hall-yard-plan.js). What stands out there is counted
// off what is in the box (`out`): it is still shown there, faint, but cannot be put up or traded. What is made
// for a yard can be got in here, too, and lies in the box in the same way; a fence and stepping stones are
// chosen in the yard only. While there are no yards nothing of this is seen, and nothing counted.
//
// TRYING THINGS OUT (js/hall-shops-plan.js, 5; Hall.tryOuts, js/hall-shops-furniture.js). While things are sold at the shop
// only, one that is not mine can be put up all the same, and be bought where it stands: from its own button, or all of them
// on "done" (bill). Nothing marks it in the draft: of each key as many as I have
// are mine, and the last ones beyond that are only being tried out (extra, tried). So whatever is sent is what is mine by
// its own counting (real), and one that becomes mine meanwhile simply is.
"use strict";
(function (H) {
  // from: () => the shop of this page, made when it is wanted first (js/hall-atelier.js sets it).
  H.atelierShop = { create, from: null, store(o) { const s = this.from && this.from(); return !!s && s.store(o); }, turn(page) { const s = this.from && this.from(); if (s) s.turn(page); }, async pay(key) { const s = this.from && this.from(); return s ? s.pay(key) : { ok: false, reason: 'off' }; } };
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const CALM = 400;                 // the second tap of a double tap is no answer to what the first one brought
  const SLIP = { mouse: 4, other: 8 };       // css pixels: further than this and it is a drag
  const AIR = 0.1;                  // so high a thing is held, metres
  const FALL = 0.2;                 // seconds until it stands
  const NEAR = 26;                  // css pixels round a thing that still count as it, for a finger
  const KEPT = 'weavo.atelier.draft';
  const WORD = { seat: 'Seat', table: 'Table', bed: 'Bed', shelf: 'Shelf', art: 'Art', light: 'Light', plant: 'Plant', play: 'Play', wall: 'Wall', rug: 'Rug', surface: 'Surface', yard: 'Yard' }, FRONT = 'front';      // (only at the furniture shop)
  const Q = Math.PI / 2;

  function create({ THREE, stage, mount, world, actors, settings, sound, say, data, reduced, cover, uncover, anyOpen = () => false }) {
    const { make, icon, button, dialog, endDialog, still } = H.ui, A = H.atelierPlan, P = H.atelierPlace, M = H.atelierThings;
    const itemOf = window.atelierItem, named = window.atelierItemName, { clamp, ease } = H.util, play = (name, gain) => sound.play(name, gain);
    let room = null, owned = new Map(), fruits = null, turn = 0;          // room: { state }, my atelier as the database has it, while I am in it
    let work = null, held = null, press = null, busy = false, shown = 0, straight = 0, then = null, eye = null, whole = 0;    // shown 0…1: how far the picture has moved over for the tray
    let yard = null, lot = null, asked = 0;             // yard: mine, as the database has it, or null; lot: whether I have one (null: not known)
    let outside = null;                                 // what store() has been given, while the sheet is open for my yard
    const shop = {
      onState: null, onFruits: null, store: openStore, turn: leafTo, pay, enter, leave, open, arrange, update, found: key => { owned.set(key, (owned.get(key) || 0) + 1); }, stock(next) { if (outside) return; owned = keepOrder(next, null); if (work && !work.saving && !press) fill(); }, close: () => closeSheet(), tap() { if (work && !held) select(-1); return true; },
      get arranging() { return !!work; }, get isOpen() { return !!sheet.open; }, get draft() { return work; },
    };

    // ==================== the room and what I have ====================
    function enter(o) {
      if (!o.mine) { leave(); return; }
      room = { state: P.tidy(A.clean(o.state)) }; if (o.owned) owned = new Map(o.owned); if (o.fruits != null) fruits = o.fruits; turn++; if (o.owned) loadYard();
    }
    function leave() { if (work) end(); if (sheet.open) closeSheet(); room = null; turn++; asked++; world.camera.clearViewOffset(); shown = 0; }
    const yards = () => !!(H.yard && H.yardData && H.yardData.hasYards(settings));
    // Not known, or there are none: nothing is counted. The database does it anyway.
    async function loadYard(anew = false) {
      const n = ++asked; if (!yards()) { yard = null; lot = null; return; }
      let r = null; try { r = await H.yardData.mine(anew); } catch (e) { console.error('hall atelier yard error:', e); } if (n !== asked) return;
      const had = work ? extra(work.things) : null; yard = r && r.ok ? H.yard.clean(r.yard) : null; lot = r ? (r.ok ? true : r.reason === 'none' ? false : null) : null; if (!work || work.saving) return;
      if (fitting(work.things, had).length !== work.things.length) { settle(); work.things = fitting(work.things, had); select(-1); paint(); tell(); } if (!press) fill();
    }
    // So many of it stand in my yard.
    const inYard = key => (yard ? yard.things.reduce((n, t) => n + (t.key === key), 0) + Number(yard.house.fence === key || yard.house.steps === key || yard.house.gate === key) : 0);
    // So many have been given to the village (js/hall-commons-plan.js), and so many are out there in all.
    const given = key => (yard && H.commonsData && H.commonsData.has(settings) ? H.commonsData.count(key) : 0), out = key => inYard(key) + given(key);
    // Of these things those that can be up in here at the same time as what stands in the yard; more: and so many of a key beyond that.
    function fitting(things, more = null) { const n = new Map(); return things.filter(t => { n.set(t.key, (n.get(t.key) || 0) + 1); return n.get(t.key) <= Math.max(0, (owned.get(t.key) || 0) - out(t.key)) + ((more && more.get(t.key)) || 0); }); }
    // ---- trying things out ----
    const T = H.tryOuts, tries = () => !!T && T.on(settings), beyond = (things, i) => tries() && things.slice(0, i + 1).filter(t => t.key === things[i].key).length > (owned.get(things[i].key) || 0) - out(things[i].key), tried = i => beyond(work.things, i);
    // key → so many of it are up that are not mine; null while there is none of this.
    function extra(things) { if (!tries()) return null; const n = new Map(); things.forEach((t, i) => { if (beyond(things, i)) n.set(t.key, (n.get(t.key) || 0) + 1); }); return n; }
    function trial(w) { const n = extra(w.things); if (n) for (const k of [w.wall, w.floor]) if (!owned.get(k)) n.set(k, 1); return n; }
    // The draft without them: what stood on one of them comes down beside it. This and nothing else is sent.
    function real(w) {
      if (!tries()) return w; let things = w.things; for (;;) { const i = things.findLastIndex((_, n) => beyond(things, n)); if (i < 0) break; things = without(things, i); }
      return { things, wall: owned.get(w.wall) ? w.wall : w.own.wall, floor: owned.get(w.floor) ? w.floor : w.own.floor };
    }
    // One more of it would not be more than there can be.
    const mayTry = i => tries() && i.price > 0 && !i.made && (surface(i) ? !owned.get(i.key) : inHere(i) && placed(i.key) + out(i.key) < most(i));
    const placed = key => (work ? work.things.reduce((n, t) => n + (t.key === key), 0) : 0), left = key => (owned.get(key) || 0) - (outside ? outside.used(key) : placed(key) + out(key));
    const surface = i => i.kind === 'paper' || i.kind === 'boards', front = i => i.kind === 'fence' || i.kind === 'steps' || i.kind === 'gate', single = i => surface(i) || front(i), most = i => (single(i) || i.price === 0 ? 1 : A.SAME);
    const inHere = i => i.kind === 'floor' || i.kind === 'wall' || i.kind === 'rug';
    // To be given back for half: whatever has a price and is not up in the draft. saved: not in the room as it was saved, either.
    const worth = i => Math.max(1, Math.floor(i.price / 2)), inUse = (i, s) => (surface(i) ? Number(s.wall === i.key || s.floor === i.key) : s.things.reduce((n, t) => n + (t.key === i.key), 0));
    // (What has been given to me is not traded, js/hall-atelier-data.js.)
    const mayGo = i => (data.sellable ? data.sellable(i.key, owned.get(i.key)) : owned.get(i.key) || 0);
    const spare = (i, saved = false) => (outside ? (i.price ? (owned.get(i.key) || 0) - Math.max(outside.used(i.key), saved ? outside.saved(i.key) : 0) : 0) : i.price ? (owned.get(i.key) || 0) - Math.max(inUse(i, work), saved ? inUse(i, room.state) : 0) - out(i.key) : 0), stands = i => (outside && outside.take && i.price ? outside.placed(i.key) || 0 : 0), ready = i => Math.min(mayGo(i), Math.max(0, spare(i)) + stands(i));
    // (what lies in the box first)
    const forSale = () => window.ATELIER_ITEMS.filter(i => (!outside || market() || front(i) || H.yard.may(i.key)) && ready(i) > 0).sort((a, b) => (spare(a) < 1) - (spare(b) < 1));
    // The things without one of them: what stood on it comes down beside it, or goes into the box as well.
    function without(things, i) {
      const kids = P.riders(things, i).map(n => things[n]); let rest = things.filter((_, n) => n !== i);
      for (const k of kids) { const n = rest.indexOf(k), to = P.spot(draft(rest), n, k); rest = to ? rest.map((t, m) => (m === n ? to : t)) : rest.filter(t => t !== k); }
      return rest;
    }
    const sign = s => JSON.stringify([s.wall, s.floor, s.things.map(t => (t.wall ? [t.key, t.wall, t.u, t.y] : [t.key, t.x, t.z, t.yaw]))]);
    const draft = (things = work.things) => ({ ...room.state, wall: work.wall, floor: work.floor, things });
    const changed = () => !!work && sign(work) !== work.was;
    const paint = things => { if (world.atelier) world.atelier.setState(draft(things)); };

    function open(tab) {
      if (!room || sheet.open) return; const fresh = !work; if (fresh) arrange(true); if (!work) return;
      const nothing = !work.things.length && ![...owned.keys()].some(key => itemOf(key) && inHere(itemOf(key)) && left(key) > 0); if (tab || nothing) { if (fresh) then = () => openSheet(tab); else openSheet(tab); }
    }
    function arrange(on) {
      if (on) { if (room && !work && !busy && world.atelier) begin(); return; }
      if (!work) return; then = null; if (sheet.open) closeSheet(); settle(); if (!changed()) { end(); refresh(); return; }
      // Somebody else has ended it: what has been done is saved on the way out. (What was only tried out goes into the basket.)
      const w = real(work), base = room, mine = turn, had = trial(work), same = !!had && sign(w) === work.was; if (same) forget(); else keep(); end(); if (had) T.keep(had, say); if (same) { refresh(); return; } world.setAtelier({ ...base.state, wall: w.wall, floor: w.floor, things: w.things }); busy = true;
      send(w).then(r => {
        busy = false; if (r.ok) forget(); if (mine !== turn) { if (!r.ok) toast(tr('atelierArrangeLost')); return; }
        if (r.ok) saved(r.state); else { refresh(); toast(tr('atelierArrangeLost')); }
      });
    }
    // The room as the database has it, with everything that belongs to it (seats, ways, where I stand).
    function refresh() { if (!room || !world.atelier) return; const by = world.setAtelier(room.state); if (by) actors.refit(by); }
    function saved(state, done = false) { const s = P.tidy(A.clean(state)); if (room) room.state = s; if (shop.onState) shop.onState(s, done); }
    async function send(w) { try { return await data.save({ things: w.things, wall: w.wall, floor: w.floor }); } catch (e) { console.error('hall atelier save error:', e); return { ok: false, reason: 'error' }; } }

    function begin(from = null) {
      const s = room.state; work = { things: s.things.slice(), wall: s.wall, floor: s.floor, was: sign(s), sel: -1, tab: 'box', saving: false, own: { wall: s.wall, floor: s.floor } };       // own: the last of mine that were chosen
      const old = from || recall(); if (old) { Object.assign(work, old); paint(); say(tr('atelierResumed'), 5); }
      hud.el.inert = false; hud.el.classList.add('on'); hud.done.removeAttribute('aria-disabled'); hud.el.classList.remove('saving'); measure(); fill(); tell(); straight = 0.12;
    }
    function end() {
      drop(true); if (held) unhold(); work = null; press = null; hidePad(); if (T) marks(); hud.el.classList.remove('on', 'chosen'); hud.el.inert = true;
      if (document.activeElement && hud.el.contains(document.activeElement)) document.activeElement.blur();
    }
    function cancel() { if (!work || work.saving) return; forget(); end(); refresh(); play('pop', 0.7); }
    async function done(asked = false) {
      if (!work || work.saving) return; settle(); if (!changed()) { forget(); end(); refresh(); play('pop'); return; }
      const w = work, mine = turn, sent = real(w), had = trial(w); if (asked !== true && had && had.size) { openSheet('bill', { bill: { had: () => (work === w ? trial(w) : null), done } }); if (sheet.open) return; } if (had && sign(sent) === w.was) { forget(); end(); refresh(); play('pop'); T.keep(had, say); return; }
      select(-1); w.saving = true; hud.el.classList.add('saving'); hud.done.setAttribute('aria-disabled', 'true'); hud.word.textContent = tr('atelierArrangeSaving'); const r = await send(sent); w.saving = false;
      if (r.ok) { forget(); if (had && had.size) { const grows = room && r.state && r.state.level > room.state.level; setTimeout(() => T.keep(had, say), grows ? 4200 : 160); } } if (mine !== turn || work !== w) { if (r.ok && mine === turn && !work) saved(r.state); return; }
      hud.el.classList.remove('saving'); hud.done.removeAttribute('aria-disabled'); hud.word.textContent = tr('atelierArrangeDone');
      // A moment later: the camera has to be told first that the arranging is over, or it would not stay up there to see the room grow.
      if (r.ok) { end(); play('gift', 0.6); setTimeout(() => { if (mine === turn) saved(r.state, true); }, 80); return; }
      toast(tr(r.reason === 'missing' ? 'atelierArrangeMissing' : 'atelierArrangeFailed')); if (r.reason === 'missing') recount();
    }
    // Something here is no longer mine as far as the database knows: ask what is, and put the rest away.
    async function recount() {
      const w = work, had = trial(w), [r] = await Promise.all([data.mine(), loadYard(true)]); if (!r.ok || work !== w) return; owned = new Map(r.owned); if (r.fruits != null) fruits = r.fruits;
      settle(); work.things = fitting(work.things, had); if (!owned.get(work.wall) && !(had && had.has(work.wall))) work.wall = room.state.wall; if (!owned.get(work.floor) && !(had && had.has(work.floor))) work.floor = room.state.floor; select(-1); paint(); fill(); tell();
    }

    // A page that is thrown away in the middle of it (a phone short of memory, a reload) finds the draft again.
    const store = f => { try { return f(sessionStorage); } catch (e) { return null; } };
    function keep() { if (changed()) store(s => s.setItem(KEPT, JSON.stringify({ me: me.id || '', was: work.was, things: work.things, wall: work.wall, floor: work.floor, ...(tries() && { tried: [...trial(work)] }) }))); }
    function forget() { store(s => s.removeItem(KEPT)); }
    function recall() {
      const d = store(s => JSON.parse(s.getItem(KEPT) || 'null')); if (!d || d.me !== (me.id || '') || d.was !== work.was) return null;
      const c = P.tidy(A.clean({ ...room.state, things: d.things, wall: d.wall, floor: d.floor }));
      const had = tries() ? new Map(Array.isArray(d.tried) ? d.tried : []) : null, may = key => owned.get(key) || (had && had.has(key));       // (tried out before the page went)
      return { things: fitting(c.things, had), wall: may(c.wall) ? c.wall : work.wall, floor: may(c.floor) ? c.floor : work.floor, own: { wall: owned.get(c.wall) ? c.wall : work.wall, floor: owned.get(c.floor) ? c.floor : work.floor } };
    }
    addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (press) letGo(); keep(); } });

    // ==================== the tray and the buttons ====================
    // All of it is there from the start and only slides and fades (Android).
    const hud = (() => {
      const el = make('section', 'hallas'), top = make('div', 'hallas-top'), pill = make('div', 'hallas-pill'), count = make('strong'), how = make('span'), tray = make('div', 'hallas-tray'), tabs = make('div', 'hallas-tabs'), list = make('div', 'hallas-list'), tools = make('div', 'hallas-tools'), name = make('span', 'hallas-name'), live = make('p', 'hallu-sr');
      el.inert = true; el.setAttribute('aria-label', tr('atelierArrange')); pill.setAttribute('role', 'status'); live.setAttribute('role', 'status'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', tr('atelierTray')); tools.setAttribute('role', 'group');
      const no = button({ cls: 'h-btn small', text: tr('atelierArrangeCancel') }, cancel), yes = button({ cls: 'h-btn main small', icon: 'check', text: tr('atelierArrangeDone') }, done);
      const round = button({ cls: 'h-btn small blue', icon: 'turn', text: tr('atelierArrangeTurn') }, () => turnIt()), away = button({ cls: 'h-btn small pink', icon: 'box', text: tr('atelierArrangeAway') }, () => putAway()), buy = button({ cls: 'h-btn small main', icon: 'fruit', text: '' }, () => { const t = work && work.things[work.sel]; if (!t || work.saving) return; play('pop'); openSheet(undefined, { only: itemOf(t.key), tried: true }); }); buy.hidden = true;
      const kinds = [['box', 'atelierTrayBox', 'box'], ['up', 'atelierTrayUp', 'home'], ['paper', 'atelierTrayPaper', 'picture'], ['boards', 'atelierTrayBoards', 'fit']].map(([id, word, pic]) => { const b = button({ cls: 'h-tab', icon: pic, text: tr(word) }, () => { if (!work || work.tab === id) return; work.tab = id; play('pop', 0.6); fill(); list.scrollTo(0, 0); }); b.dataset.tab = id; return b; });
      pill.append(count, how); top.append(no, pill, yes); tabs.append(...kinds); tools.append(name, round, away, buy); tray.append(tabs, list); el.append(top, tools, tray, live); mount.append(el);
      return { el, top, count, how, tray, list, tools, name, round, away, buy, kinds, live, done: yes, word: yes.lastElementChild };
    })();
    let size = { w: 0, h: 0, side: false, room: 0, top: 0 };
    function measure() { const w = stage.clientWidth, h = stage.clientHeight, side = w > h, t = hud.tray; size = { w, h, side, room: side ? t.offsetWidth : t.offsetHeight, top: hud.top.offsetHeight + hud.top.offsetTop }; }
    addEventListener('resize', () => { if (work || shown) measure(); });

    // A tile: its picture, and its name.
    function tile(key, { n = 0, label = '', on = null } = {}, go) {
      const b = button({ cls: 'h-tile', text: named(key), label: [named(key), label].filter(Boolean).join(', ') }, go); b.dataset.key = key; b.prepend(window.atelierItemPic(key, 66)); if (n > 1) b.append(make('span', 'h-badge', `×${n}`)); if (on !== null) b.setAttribute('aria-pressed', String(on)); return b;
    }
    function fill() {
      if (!work) return; const { list } = hud, tab = work.tab, focus = list.contains(document.activeElement) ? document.activeElement.dataset.at || document.activeElement.dataset.key : null, at = [list.scrollLeft, list.scrollTop], list1 = [];
      for (const b of hud.kinds) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
      if (tab === 'up') {
        work.things.forEach((t, i) => { const b = tile(t.key, { on: i === work.sel }, () => { play('pop', 0.6); select(i === work.sel ? -1 : i); }); b.dataset.at = `at${i}`; if (tried(i)) T.mark(b); list1.push(b); }); if (!list1.length) list1.push(make('p', 'hallas-none', tr('atelierTrayNone')));
      } else {
        const more = button({ cls: 'h-tile hallas-more', text: tr('atelierTrayMore') }, () => { play('pop'); openSheet(tab === 'box' ? undefined : 'surface'); }); more.prepend(icon('plus')); more.dataset.key = 'more'; list1.push(more);
        // (There with everything put up as well: the sheet says then what to do.)
        if (window.ATELIER_ITEMS.some(i => i.price && owned.get(i.key) > out(i.key) && mayGo(i) > 0 && (tab === 'box' ? !surface(i) : i.kind === tab))) { const trade = button({ cls: 'h-tile hallas-trade', text: tr('atelierSell') }, () => { play('pop'); openSheet('sell'); }); trade.prepend(icon('fruit')); trade.dataset.key = 'trade'; list1.push(trade); }
        if (tab === 'box') {
          // What has come last stands first.
          const have = [...owned.keys()].reverse().filter(k => { const i = itemOf(k); return i && inHere(i) && left(k) > 0; }), away = [...owned.keys()].reverse().filter(k => { const i = itemOf(k); return i && ((i.kind === 'yard' && yards()) || (inHere(i) && out(k) > 0)); }); for (const k of have) list1.push(tile(k, { n: left(k), label: left(k) > 1 ? tr('atelierShopHave', { n: left(k) }) : '' }, () => put(k)));
          if (!have.length && !away.length) list1.push(make('p', 'hallas-none', tr('atelierTrayEmpty')));
          // What stands in the yard, or can stand nowhere else: here to be seen, not to be put up.
          for (const k of away) {
            const n = out(k), away1 = !inYard(k) && given(k), word = n ? tr(away1 ? 'commonsUp' : 'atelierInYard') : tr(lot === false ? 'atelierForYardNoLot' : 'atelierForYard'), b = tile(k, { label: word }, () => { play('pop', 0.6); say(n ? tr(away1 ? 'commonsUpHow' : 'atelierInYardOf', { name: named(k) }) : word, 5); });
            b.dataset.key = `yard-${k}`; b.classList.add('away'); const chip = make('span', 'hallas-where', tr(away1 ? 'commonsChip' : 'atelierGroupYard')); chip.setAttribute('aria-hidden', 'true'); b.append(chip); list1.push(b);
          }
        } else for (const i of window.ATELIER_ITEMS) if (i.kind === tab && owned.get(i.key)) list1.push(tile(i.key, { on: (tab === 'paper' ? work.wall : work.floor) === i.key }, () => dress(i))); else if (i.kind === tab && (work.wall === i.key || work.floor === i.key)) list1.push(T.mark(tile(i.key, { on: true, label: tr('atelierShopFruits', { n: i.price }) }, () => { if (work.saving) return; play('pop'); openSheet(undefined, { only: i, tried: true }); })));
      }
      list.textContent = ''; list.append(...list1); list.scrollTo(...at); if (focus) { const b = list.querySelector(`[data-at="${focus}"],[data-key="${focus}"]`) || list.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    }
    // How far it is to a larger room.
    function tell() {
      if (!work) return; const n = P.kinds(tries() ? fitting(work.things) : work.things), next = A.next(room.state.most);
      hud.count.textContent = next ? tr('atelierGrowCount', { n: Math.min(n, next.most), most: next.most }) : tr('atelierGrowAll', { n }); hud.how.textContent = next ? tr(n >= next.most ? 'atelierGrowReady' : 'atelierGrowHow') : ''; hud.el.classList.toggle('ready', !!next && n >= next.most);
    }
    function select(i) {
      if (!work) return; work.sel = i; const t = work.things[i]; hud.el.classList.toggle('chosen', !!t); hud.tools.inert = !t;
      if (t) { const it = itemOf(t.key), wall = it.kind === 'wall'; hud.name.textContent = named(t.key); hud.tools.setAttribute('aria-label', named(t.key)); hud.tools.classList.toggle('tried', tried(i)); hud.buy.hidden = !tried(i); if (tried(i)) hud.buy.lastElementChild.textContent = tr('furnBuyFor', { n: it.price }); hud.round.toggleAttribute('hidden', wall); showPad(t, it, P.lift(work.things, i)); } else hidePad();
      if (work.tab === 'up') { hud.list.querySelectorAll('[data-at]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); const b = hud.list.children[i]; if (t && b && b.dataset.at) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }

    // ==================== putting up, turning, putting away ====================
    function put(key, trying = false) {
      if (!work || work.saving) return; settle(); const it = itemOf(key); if (!it || !inHere(it) || (left(key) < 1 && !(trying && mayTry(it)))) return;
      if (work.things.length >= A.MOST_THINGS) { say(tr('atelierMostThings', { n: A.MOST_THINGS }), 5); return; }
      const t = P.first(draft(), key); if (!t) { say(tr('atelierNoRoomFor', { name: named(key) }), 6); return; }
      if (left(key) < 1 && H.tipsData) H.tipsData.did('tryout'); work.things = [...work.things, t]; const i = work.things.length - 1; hold(i); held.from = { x: held.at.x, y: held.at.y + (it.kind === 'wall' ? 0.12 : 0.55), z: held.at.z }; fly(i, t); fill(); tell(); play('sit', 0.8);
    }
    function dress(i) {
      if (!work || work.saving) return; settle(); const at = i.kind === 'paper' ? 'wall' : 'floor'; work[at] = i.key; if (owned.get(i.key)) work.own = { ...work.own, [at]: i.key }; paint(); play('pop'); fill();
    }
    function turnIt() {
      const i = work ? work.sel : -1, t = work && work.things[i]; if (!t || t.wall || work.saving) return; settle();
      // The nearest place for it as it stands then; a quarter further on if there is none.
      for (const by of [1, 2, 3]) { const to = P.spot(draft(), i, { ...t, yaw: (t.yaw + by) % 4 }); if (to && Math.hypot(to.x - t.x, to.z - t.z) < 1.6) { work.things = P.move(work.things, i, to); paint(); select(i); step(); play('pop'); if (work.tab === 'up') fill(); return; } }
      say(tr('atelierNoTurn'), 4);
    }
    function putAway(i = work ? work.sel : -1) {
      if (!work || !work.things[i] || work.saving) return; settle(); const name = named(work.things[i].key), things = without(work.things, i);
      const focus = hud.tools.contains(document.activeElement); work.things = things; select(-1); paint(); step(); fill(); tell(); play('pop'); hud.live.textContent = tr('atelierPutAway', { name }); if (focus) { const b = hud.list.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    }
    // My doll makes way for what has been put where it stands.
    function step() {
      const m = actors.me; if (!work || m.seat || m.hop) return; const s = room.state.level, at = A.toRoom(s, m.x, m.z), q = P.reach(draft(), at.x, at.z); if (Math.hypot(q.x - at.x, q.z - at.z) < 0.02) return;
      const to = A.toWorld(s, q.x, q.z); actors.place(to.x, to.z, m.yaw);
    }

    // ==================== a thing in the hand ====================
    // Where in the world a Thing is; ry: the way its front looks.
    function spotOf(t, y) {
      const S = A.size(room.state.level); if (!t.wall) { const w = A.toWorld(room.state.level, t.x, t.z); return { x: w.x, y, z: w.z, ry: t.yaw * Q }; }
      return t.wall === 'n' ? { x: t.u - S.w / 2, y: t.y, z: -S.d / 2, ry: 0 } : { x: (t.wall === 'w' ? -1 : 1) * S.w / 2, y: t.y, z: t.u - S.d / 2, ry: t.wall === 'w' ? Q : -Q };
    }
    function hold(i) {
      if (held) unhold(); const group = [i, ...P.riders(work.things, i)], t = work.things[i], y = P.lift(work.things, i), at = spotOf(t, y), root = new THREE.Group();
      for (const n of group) { const o = work.things[n], m = M.build(THREE, o.key, { fine: true }), q = n === i ? at : spotOf(o, P.lift(work.things, n)); if (!m) continue; m.position.set(q.x - at.x, q.y - at.y, q.z - at.z); m.rotation.y = q.ry; root.add(m); }
      root.position.set(at.x, at.y, at.z); held = { i, root, at, thing: t, to: t, want: null, from: null, time: 0, wall: t.wall || null, main: root.children[0] }; world.scene.add(root);
      paint(work.things.filter((_, n) => !group.includes(n)));
    }
    function unhold() { if (held) held.root.removeFromParent(); held = null; }
    // From where it is to its place; there it becomes part of the room.
    function fly(i, t) {
      const y = heightOf(t), to = spotOf(t, y); work.things = P.move(work.things, i, t); held.to = t; held.goal = to; held.from = held.from || { x: held.root.position.x, y: held.root.position.y, z: held.root.position.z }; held.time = 0; if (held.main) held.main.rotation.y = to.ry; showPad(t, itemOf(t.key), y);
      select(i); if (reduced) settle();
    }
    const heightOf = t => (t.wall ? 0 : P.lift(work.things.map((o, n) => (n === held.i ? t : o)), held.i));
    // Whatever is still in the air is where it belongs, at once.
    function settle() { if (held && held.goal) { unhold(); paint(); step(); if (work.sel >= 0) select(work.sel); } else if (held) drop(true); }

    // Where the finger points: on the floor, or on the wall it is over.
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function aim(x, y) { const b = stage.getBoundingClientRect(); ndc.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); world.camera.updateMatrixWorld(); ray.setFromCamera(ndc, world.camera); return ray.ray; }
    function seenWalls() { const S = A.size(room.state.level), c = world.camera.position; return [c.z > -S.d / 2 && 'n', c.x > -S.w / 2 && 'w', c.x < S.w / 2 && 'e'].filter(Boolean); }
    function onWall({ origin: o, direction: v }, off) {
      const S = A.size(room.state.level); let best = null;
      for (const side of seenWalls()) {
        const t = side === 'n' ? (-S.d / 2 - o.z) / v.z : ((side === 'w' ? -1 : 1) * S.w / 2 - o.x) / v.x; if (!(t > 0)) continue;
        const u = side === 'n' ? o.x + v.x * t + S.w / 2 : o.z + v.z * t + S.d / 2, y = o.y + v.y * t, L = side === 'n' ? S.w : S.d, out = Math.max(0, -u, u - L) + Math.max(0, -y, y - A.H_WALL);
        if (!best || out < best.out - 0.01) best = { out, wall: side, u: clamp(u, 0, L) - off.u, y: clamp(y, 0, A.H_WALL) - off.y };
      }
      return best;
    }
    function follow(e) {
      const r = aim(e.clientX, e.clientY), S = A.size(room.state.level), g = press.grip, t = held.thing;
      if (t.wall) { const w = onWall(r, g); if (w) held.want = { key: t.key, wall: w.wall, u: w.u, y: w.y }; } else if (r.direction.y < -0.02) {
        const k = (g.h - r.origin.y) / r.direction.y, x = r.origin.x + r.direction.x * k - g.x, z = r.origin.z + r.direction.z * k - g.z, q = A.toRoom(room.state.level, x, z); if (k > 0) held.want = { ...t, x: clamp(q.x, 0, S.w), z: clamp(q.z, 0, S.d) };
      }
      const b = hud.tray.getBoundingClientRect(), over = e.clientX > b.left && e.clientY > b.top && e.clientX < b.right && e.clientY < b.bottom; press.away = over; hud.el.classList.toggle('over', over);
    }

    // ---------- fingers ----------
    // Everything a ray goes through, the nearest first; for a finger also what is only just beside it.
    function under(x, y, soft) {
      const { origin: o, direction: v } = aim(x, y), S = A.size(room.state.level), seen = seenWalls(), hits = [];
      // A wall seen from behind is left out, and with it what hangs on it and what stands tall against it (js/hall-atelier-room.js).
      const there = (t, b) => (t.wall ? seen.includes(t.wall) : itemOf(t.key).h <= 0.95 || !((b.x0 < 0.3 && !seen.includes('w')) || (S.w - b.x1 < 0.3 && !seen.includes('e')) || (b.z0 < 0.3 && !seen.includes('n'))));
      work.things.forEach((t, i) => {
        const b = P.box(work.things, i, room.state.level); if (!there(t, b)) return; let t0 = 0, t1 = Infinity;
        for (const [q, d, lo, hi] of [[o.x, v.x, b.x0 - S.w / 2, b.x1 - S.w / 2], [o.y, v.y, b.y0, b.y1], [o.z, v.z, b.z0 - S.d / 2, b.z1 - S.d / 2]]) { const m = (lo - q) / d, n = (hi - q) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        if (t0 <= t1) hits.push({ i, t: t0, flat: itemOf(t.key).kind === 'rug' });
      });
      // A small thing just beside the finger is meant rather than the rug under it.
      if (soft && !hits.some(h => !h.flat)) {
        const p = new THREE.Vector3(), r = stage.getBoundingClientRect(); let best = null, far = NEAR;
        work.things.forEach((t, i) => { const b = P.box(work.things, i, room.state.level); if (itemOf(t.key).kind === 'rug' || !there(t, b)) return; p.set((b.x0 + b.x1 - S.w) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1 - S.d) / 2).project(world.camera); const d = Math.hypot((p.x + 1) / 2 * r.width + r.left - x, (1 - p.y) / 2 * r.height + r.top - y); if (p.z < 1 && d < far) { far = d; best = i; } });
        if (best !== null) hits.push({ i: best, t: 0, flat: false });
      }
      return hits.sort((a, b) => a.flat - b.flat || a.t - b.t).map(h => h.i);
    }
    const fingers = new Set(); let again = false;          // who else is on the canvas; again: a press that is handed on to the camera
    const live = () => work && !work.saving && !sheet.open && room;
    function down(e) {
      if (again || e.target.tagName !== 'CANVAS') return; const others = fingers.size; fingers.add(e.pointerId); if (!live() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (press && press.moved) { e.stopPropagation(); return; }                // a second finger while something is held: not for the camera
      if (press) {
        // Two fingers turn the room and bring it nearer, wherever they are put down: the first one is the camera's after all.
        const p = press; press = null; again = true; p.on.dispatchEvent(new PointerEvent('pointerdown', { pointerId: p.id, pointerType: p.type, clientX: p.x, clientY: p.y, button: 0, buttons: 1, bubbles: true })); again = false; return;
      }
      if (others) return;
      settle(); const hits = under(e.clientX, e.clientY, e.pointerType !== 'mouse'); if (!hits.length) return;
      e.stopPropagation(); e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ }
      press = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, hits, i: hits.includes(work.sel) ? work.sel : hits[0], far: SLIP[e.pointerType] || SLIP.other, moved: false, grip: null, away: false, on: e.target };
      if (document.activeElement && hud.el.contains(document.activeElement)) document.activeElement.blur();
    }
    function move(e) {
      if (!press || e.pointerId !== press.id) return; e.stopPropagation(); if (!work) return;
      if (!press.moved) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < press.far) return; press.moved = true;
        // It hangs on the finger by the point it was taken at, so nothing jumps.
        const { origin: o, direction: v } = aim(press.x, press.y), t = work.things[press.i], b = P.box(work.things, press.i, room.state.level); hold(press.i); hud.el.classList.add('moving'); play('pop', 0.6);
        if (t.wall) { const w = onWall({ origin: o, direction: v }, { u: 0, y: 0 }); press.grip = w && w.wall === t.wall ? { u: w.u - t.u, y: w.y - t.y } : { u: 0, y: 0 }; } else {
          const S = A.size(room.state.level), top = b.y1; let h = top; const at = k => ({ x: o.x + v.x * k, z: o.z + v.z * k }); let q = at((h - o.y) / v.y);
          const inside = p => p.x > b.x0 - S.w / 2 - 0.02 && p.x < b.x1 - S.w / 2 + 0.02 && p.z > b.z0 - S.d / 2 - 0.02 && p.z < b.z1 - S.d / 2 + 0.02;
          if (!inside(q)) { h = b.y0 + (b.y1 - b.y0) * 0.4; q = at((h - o.y) / v.y); } press.grip = { x: clamp(q.x - held.at.x, -1.2, 1.2), z: clamp(q.z - held.at.z, -1.2, 1.2), h };
        }
      }
      follow(e);
    }
    function up(e) {
      fingers.delete(e.pointerId); if (!press || e.pointerId !== press.id) return; e.stopPropagation(); if (!work) { press = null; return; }
      const p = press; if (p.moved) { if (e.type === 'pointercancel') letGo(); else drop(); return; }
      press = null; if (e.type !== 'pointerup') return;
      // Tapped again: the next one behind it, for whatever stands in front of something else.
      const k = p.hits.indexOf(work.sel), i = k < 0 ? p.hits[0] : p.hits.length > 1 ? p.hits[(k + 1) % p.hits.length] : p.hits[0]; play('pop', 0.6); select(i);
    }
    // The finger is gone. quiet: without a flight and without the tray.
    function drop(quiet = false) {
      const p = press; press = null; hud.el.classList.remove('moving', 'over'); if (!held || held.goal) return;
      const i = held.i; if (p && p.away && !quiet) { unhold(); paint(); putAway(i); return; }
      const to = held.want ? P.spot(draft(), i, held.want) : held.thing; if (held.want && !to) say(tr('atelierNoRoom'), 4);
      if (quiet) { work.things = P.move(work.things, i, to || held.thing); unhold(); paint(); return; }
      fly(i, to || held.thing); tell(); play('sit', 0.7);
    }
    function letGo() { fingers.clear(); if (held && !held.goal) { held.want = null; drop(true); hidePad(); if (work) select(held ? held.i : work.sel); } press = null; hud.el.classList.remove('moving', 'over'); }
    for (const [type, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up]]) stage.addEventListener(type, fn, true);
    addEventListener('blur', letGo);

    // ---------- keys ----------
    addEventListener('keydown', e => {
      if (!live() || anyOpen() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-overlay.open') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
      const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code], t = work.things[work.sel]; let mine = true;
      if (t && go) nudge(...go); else if (t && e.code === 'KeyR') turnIt(); else if (t && (e.code === 'Delete' || e.code === 'Backspace')) putAway(); else if (t && e.key === 'Escape') { select(-1); }
      else mine = !!go && go[1] !== 0 || /^Key[WASD]$/.test(e.code);              // nobody walks meanwhile
      if (mine) { e.stopPropagation(); if (go || t) e.preventDefault(); }
    }, true);
    // One step the way the arrow points on the screen; over whatever stands there, to the next free place.
    function nudge(dx, dy) {
      settle(); const i = work.sel, t = work.things[i], s = draft(), S = A.size(s.level), it = itemOf(t.key); let to = null;
      if (t.wall) {
        const way = t.wall === 'e' ? -1 : 1, x = t.wall === 'w' ? -dx : dx * way;
        for (let k = 1; k < 90 && !to; k++) { const n = { ...t, u: t.u + x * k * P.FINE, y: t.y - dy * k * P.FINE }; if (n.u < 0 || n.y < 0 || n.u > Math.max(S.w, S.d) || n.y > A.H_WALL) break; const q = P.spot(s, i, n); if (q && q.wall === t.wall && (dx ? Math.sign(q.u - t.u) === Math.sign(x) && Math.abs(q.y - t.y) < 0.2 : Math.sign(q.y - t.y) === -dy && Math.abs(q.u - t.u) < 0.3)) to = q; }
      } else {
        const d = new THREE.Vector3(); world.camera.getWorldDirection(d); const a = Math.round(Math.atan2(-d.x, -d.z) / Q), c = Math.round(Math.cos(a * Q)), k0 = Math.round(Math.sin(a * Q)), vx = dx * c + dy * k0, vz = dy * c - dx * k0, g = it.small ? P.FINE : P.GRID;
        for (let k = 1; k * g < 11 && !to; k++) { const n = { ...t, x: t.x + vx * k * g, z: t.z + vz * k * g }; if (n.x < -g || n.z < -g || n.x > S.w + g || n.z > S.d + g) break; const q = P.spot(s, i, n); if (q && (vx ? Math.sign(q.x - t.x) === vx && Math.abs(q.z - t.z) < g * 1.1 : Math.sign(q.z - t.z) === vz && Math.abs(q.x - t.x) < g * 1.1)) to = q; }
      }
      if (!to) { play('pop', 0.3); return; }
      work.things = P.move(work.things, i, to); paint(); select(i); step(); tell(); play('pop', 0.5); hud.live.textContent = t.wall ? tr('atelierMovedWall', { name: named(t.key), u: to.u.toFixed(1), y: to.y.toFixed(1) }) : tr('atelierMoved', { name: named(t.key), x: to.x.toFixed(1), z: to.z.toFixed(1) });
    }

    // ---------- the pad: where it stands, or would ----------
    const padMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), pad = new THREE.Mesh(new THREE.BufferGeometry(), padMat); pad.renderOrder = 4; pad.visible = false; pad.frustumCulled = false; let padOf = '', rimAt = 0;
    function rounded(w, d, r, o) { const s = o, a = w / 2, b = d / 2; r = Math.min(r, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; }
    function showPad(t, it, y) {
      const w = it.w, h = it.kind === 'wall' ? it.h : it.d, id = `${w} ${h}`; if (!pad.parent) world.scene.add(pad);
      if (padOf !== id) {
        padOf = id; pad.geometry.dispose(); const e = 0.09, rim = rounded(w + e * 2, h + e * 2, 0.16, new THREE.Shape()), inner = new THREE.ShapeGeometry(rounded(w + e, h + e, 0.13, new THREE.Shape()), 5); rim.holes.push(rounded(w + e, h + e, 0.13, new THREE.Path())); const outer = new THREE.ShapeGeometry(rim, 5);
        const C = new THREE.Color(), geo = new THREE.BufferGeometry(), pos = [], col = [], index = []; for (const [g, c] of [[inner, '#ffe08a'], [outer, '#ff9b82']]) { C.set(c); const base = pos.length / 3, p = g.attributes.position; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), 0); col.push(C.r, C.g, C.b); } for (const k of g.index.array) index.push(base + k); g.dispose(); }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(index); pad.geometry = geo; rimAt = inner.index.count;
      }
      // A rug that is lying there is seen itself: only a line round it.
      if (it.kind === 'rug' && !held) pad.geometry.setDrawRange(rimAt, Infinity); else pad.geometry.setDrawRange(0, Infinity);
      const q = spotOf(t, y); pad.rotation.order = 'YXZ'; pad.rotation.set(t.wall ? 0 : -Q, q.ry, 0); const f = t.wall ? 0.012 : 0; pad.position.set(q.x + Math.sin(q.ry) * f, t.wall ? q.y : q.y + (y ? 0.008 : 0.034), q.z + Math.cos(q.ry) * f); pad.visible = true;
    }
    function hidePad() { pad.visible = false; if (!work) pad.removeFromParent(); }

    // Over whatever is only being tried out hangs a little basket; counted anew only when something is different.
    let marked = [];
    function marks() {
      const on = !!work && tries(), now = on ? [work.things, owned, held ? held.i : -1, yard] : []; if (now.length === marked.length && now.every((v, i) => v === marked[i])) return; marked = now; if (!on) { T.show(null); return; }
      const S = A.size(room.state.level); T.show({ THREE, world }, work.things.map((t, i) => { if (!tried(i) || (held && held.i === i)) return null; const b = P.box(work.things, i, room.state.level); return { x: (b.x0 + b.x1 - S.w) / 2, y: b.y1, z: (b.z0 + b.z1 - S.d) / 2 }; }).filter(Boolean));
    }

    // ==================== every frame ====================
    function update(dt) {
      if (!room) return; if (then) { const f = then; then = null; f(); }        // (js/hall-atelier.js has just laid down the step of Back for the arranging)
      const to = work ? 1 : 0; shown = reduced ? to : Math.abs(shown - to) < 0.004 ? to : ease(shown, to, 0.32, dt);
      // Straight at the far wall, once the camera has set out for its place high up: so all of the room fits, and the arrows go the way they show.
      if (straight > 0 && (straight -= dt) <= 0 && work && world.turnTo) { world.turnTo(0, true); whole = world.far; }
      // The room moves over into the part of the screen the tray leaves free.
      if (shown) {
        const { w, h, side } = size, k = shown, near = whole ? clamp((1 - world.far / whole) * 2.2, 0, 1) : 0; let x = side ? size.room / 2 * k : 0, y = side ? -size.top * 0.25 * k : (size.room - size.top) / 2 * k;
        // Brought nearer, what one is busy with stays in the middle.
        const t = work && !press && !held && work.things[work.sel]; if (t) { const b = P.box(work.things, work.sel, room.state.level), S = A.size(room.state.level), to = new THREE.Vector3((b.x0 + b.x1 - S.w) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1 - S.d) / 2); if (!eye) eye = to; else eye.lerp(to, reduced ? 1 : 1 - Math.exp(-dt * 6)); }
        if (near && eye) { world.camera.updateMatrixWorld(); const p = eye.clone().project(world.camera); if (p.z < 1) { x += clamp(p.x, -1.6, 1.6) / 2 * w * near * k; y -= clamp(p.y, -1.6, 1.6) / 2 * h * near * k; } }
        if (w) world.camera.setViewOffset(w, h, x, y, w, h);
      } else eye = null;
      if (T) marks();
      if (!held) return;
      const at = held.root.position;
      if (held.goal) {
        held.time += dt; const k = clamp(held.time / FALL, 0, 1), e = 1 - (1 - k) ** 3, f = held.from, g = held.goal; at.set(f.x + (g.x - f.x) * e, f.y + (g.y - f.y) * k * k, f.z + (g.z - f.z) * e);
        if (k >= 1) settle(); return;
      }
      if (!held.want) return;
      const t = held.want; if (held.seen !== t) { held.seen = t; held.spot = P.spot(draft(), held.i, t); } const to2 = held.spot, y = t.wall ? t.y : to2 ? heightOf(to2) : 0, q = spotOf(t, y);
      if (t.wall && t.wall !== held.wall) { held.wall = t.wall; held.main.rotation.y = q.ry; }
      const lift = t.wall ? 0 : AIR, out = t.wall ? 0.1 : 0; at.set(ease(at.x, q.x + Math.sin(q.ry) * out, 0.05, dt), ease(at.y, q.y + lift, 0.08, dt), ease(at.z, q.z + Math.cos(q.ry) * out, 0.05, dt));
      if (to2 && !(press && press.away)) showPad(to2, itemOf(to2.key), y); else pad.visible = false;
    }

    // ==================== the sheet: what there is to get ====================
    const sheet = (() => {
      const el = make('section', 'hallp hallas-shop'), box = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2', '', tr('atelierShop')), purse = make('span', 'hallas-purse'), many = make('b'), tabs = make('div', 'hallas-kinds'), body = make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; title.id = 'hallasTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallasTitle'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', tr('atelierShopKinds'));
      // By kind, or by theme: a whole room and yard of one piece (window.ATELIER_THEMES). Which it is stays as it was while the page is open.
      const by = make('div', 'hallas-by'); by.setAttribute('role', 'group'); by.setAttribute('aria-label', tr('atelierShopBy')); for (const [id, word] of [['kind', 'atelierShopKinds'], ['theme', 'atelierShopThemes']]) { const b = button({ cls: 'h-tab', text: tr(word) }, () => { if (s.by === id) return; s.by = id; if (id === 'theme' && H.tipsData) H.tipsData.did('theme'); play('pop', 0.6); browse(); }); b.dataset.by = id; by.append(b); }
      purse.append(icon('fruit'), many); head.append(title, purse, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => closeSheet()), tabs, by); box.append(head, body); el.append(box); mount.append(el);
      const s = { el, body, tabs, rule: by, by: 'kind', theme: window.ATELIER_THEMES[0][0], many, purse, title, open: false, selling: false, back: null, tab: window.ATELIER_GROUPS[0][0], outTab: 'yard', marketTab: window.ATELIER_GROUPS[0][0], page: 'buy', timer: 0, busy: false, calm: 0 };
      for (const [id, pic] of [...window.ATELIER_GROUPS, [FRONT, 'gate']]) { if (!WORD[id] && id !== FRONT) continue; const b = button({ cls: 'h-tab', icon: pic, text: tr(id === FRONT ? 'furnGroupFront' : `atelierGroup${WORD[id]}`) }, () => { if (tabNow() === id) return; s[tabOf()] = id; play('pop', 0.6); browse(); }); b.dataset.group = id; b.hidden = id === FRONT; tabs.append(b); }
      for (const [id, nameKo, nameEn, sign] of window.ATELIER_THEMES) { const b = button({ cls: 'h-tab', text: window.CURRENT_LANG === 'ko' ? nameKo : nameEn }, () => { if (s.theme === id) return; s.theme = id; if (H.tipsData) H.tipsData.did('theme'); play('pop', 0.6); browse(); }); b.dataset.theme = id; b.hidden = true; if (sign) b.prepend(window.atelierItemPic(sign, 34)); tabs.append(b); }
      let pressed = null; el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; }); el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) closeSheet(); });
      el.addEventListener('click', e => { if (performance.now() < s.calm) { e.preventDefault(); e.stopPropagation(); } }, true);
      return s;
    })();
    const tickets = new Map();                          // key → the ticket of a purchase nobody knows the end of
    function ticket() {
      if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join('');
    }
    function purse() { sheet.many.textContent = fruits == null ? '–' : String(fruits); sheet.purse.setAttribute('role', 'img'); sheet.purse.setAttribute('aria-label', fruits == null ? tr('atelierShopFruitsNone') : tr('atelierShopFruits', { n: fruits })); }
    const market = () => (outside && outside.market) || null, tabOf = () => (!outside ? 'tab' : market() ? 'marketTab' : 'outTab'), tabNow = () => sheet[tabOf()];
    // What is to be seen in the sheet: outside whatever may stand in a yard, in here everything but a fence and stepping stones.
    // At the furniture shop whatever has a price, for the room and for the yard.
    const offered = i => (market() ? i.price > 0 && !i.made && (i.kind === 'yard' || front(i) ? yards() && (i.kind !== 'gate' || market().gates()) : true) && !later(i.key) : !front(i) && (outside ? (outside.may || H.yard.may)(i.key) : i.kind !== 'yard' || yards()) && !i.made && (owned.get(i.key) > 0 || !later(i.key)));      // (what is made in the workshop is in no shop: it lies in the store)
    function sortTabs() {
      const groups = window.ATELIER_GROUPS.map(g => g[0]), order = market() ? [...groups, FRONT] : outside ? ['yard', ...groups.filter(g => g !== 'yard')] : groups, kinds = new Set(window.ATELIER_ITEMS.filter(offered).map(i => i.group));
      for (const id of order) { const b = sheet.tabs.querySelector(`[data-group="${id}"]`); if (b) { b.hidden = !kinds.has(id); sheet.tabs.append(b); } } if (!market()) sheet.tabs.querySelector(`[data-group="${FRONT}"]`).hidden = true; if (!kinds.has(tabNow())) sheet[tabOf()] = order.find(id => WORD[id] && kinds.has(id)) || groups[0];
    }
    function openStore(o) {
      if (sheet.open || work || !H.yard) return false; const used = o.used, only = o.key ? itemOf(o.key) : null; if (o.key && !only) return false;
      const counted = n => (typeof n === 'function' ? k => n(k) || 0 : k => (n instanceof Map ? n.get(k) : (n || {})[k]) || 0);
      outside = { ...o, only, used: counted(used), saved: counted(o.saved) }; owned = new Map(o.owned instanceof Map ? o.owned : Object.entries(o.owned || {})); fruits = o.fruits == null ? null : o.fruits;
      openSheet(o.sell ? 'sell' : o.bill ? 'bill' : undefined, { only, tried: !!o.tried, bill: o.bill }); return sheet.open;
    }
    // ---- at the furniture shop ----
    // One page of it after the other, in the same sheet.
    function leafTo(page) { if (!sheet.open || !market() || sheet.busy) return; show(page); }
    function show(page) {
      const m = market(); sheet.page = page; sheet.selling = page === 'sell'; sheet.back = null; m.page(page);
      if (page === 'buy') { browse(); return; } if (page === 'sell') { sale(); return; }
      sheet.tabs.hidden = true; sheet.el.dataset.step = 'basket'; purse(); sheet.body.textContent = ''; sheet.body.scrollTop = 0; m.basket(sheet.body);
    }
    // One of it is paid for. A ticket nobody knows the end of is kept beyond this page as well (T.ticket): it is sent again, and never paid twice.
    async function pay(key) {
      const from = outside, m = market(), kept = m || tries(), id = tickets.get(key) || (kept && T.ticket(key)) || ticket(); tickets.set(key, id); if (kept) T.ticket(key, id);
      let r = null; try { r = await data.buy(key, id); } catch (e) { console.error('hall atelier shop error:', e); r = { ok: false, lost: true }; }
      if (kept ? r.ok || ['fruits', 'full', 'none'].includes(r.reason) : !r.lost) { tickets.delete(key); if (kept) T.ticket(key, null); }
      if (r.owned) owned = keepOrder(r.owned, r.ok ? key : null); if (r.fruits != null) { fruits = r.fruits; if (shop.onFruits) shop.onFruits(fruits); }
      if (from && r.owned && from.onOwned) from.onOwned(new Map(owned), fruits); if (m && sheet.open && outside === from) purse(); return r;
    }
    // only: the card of this one and nothing else; tried: it stands there already; bill: what has been tried out, on "done" (bill).
    function openSheet(tab, { only = null, tried = false, bill: due = null } = {}) {
      if (sheet.open || (!outside && (!work || work.saving))) return; settle(); select(-1); if (H.fruits && H.fruits.have != null) fruits = H.fruits.have;
      sheet.only = only; sheet.tried = tried; if (tab && WORD[tab]) sheet.tab = tab; sheet.selling = tab === 'sell'; if (market()) { sheet.el.dataset.market = ''; sheet.tabs.before(market().bar); } else delete sheet.el.dataset.market; sheet.title.textContent = outside && outside.title ? outside.title : tr(sheet.selling ? 'atelierSell' : due ? 'furnBill' : outside ? 'yardStore' : 'atelierShop'); sheet.open = true; clearTimeout(sheet.timer); sheet.el.hidden = false; sortTabs(); if (market()) show(market().first); else if (sheet.selling && tries()) guide(); else if (due) bill(due); else if (only) { purse(); look(only); } else if (sheet.selling && outside && outside.part) { purse(); part(itemOf(outside.part)); } else if (sheet.selling) sale(); else browse(); void sheet.el.offsetWidth; sheet.el.classList.add('on'); cover(); dialog(sheet.el, { onEscape: () => { if (sheet.back && !sheet.busy) sheet.back(); else closeSheet(); } }); seeTab();
    }
    function closeSheet() {
      if (!sheet.open) return; const o = outside; outside = null; sheet.open = false; sheet.back = null; sheet.el.classList.remove('on'); endDialog(sheet.el); sheet.timer = setTimeout(() => { sheet.el.hidden = true; sheet.body.textContent = ''; if (o && o.market) o.market.bar.remove(); }, still() ? 0 : FADE); uncover(); fill(); tell(); if (o && o.onClose) o.onClose();
    }
    function seeTab() { const b = sheet.tabs.querySelector('[aria-pressed="true"]'); if (!b) return; const r = sheet.tabs.getBoundingClientRect(), q = b.getBoundingClientRect(); sheet.tabs.scrollLeft += q.left - r.left - (r.width - q.width) / 2; }      // (the switch stands before them: offsetLeft would count it)
    // The things for a cat of one's own can be had once the walks with it are there (js/hall-cat-plan.js): until then the database does not know them.
    // So with those that have been made for the village's common ground.
    const later = key => (!!H.catPlan && H.catPlan.THINGS.includes(key) && !(H.catData && H.catData.walks(settings))) || (!!H.commons && H.commons.NEW.includes(key) && !(H.commonsData && H.commonsData.has(settings))) || (key === 'easel_mine' && !(H.drawData && H.drawData.on && H.drawData.on(settings)));
    function browse(focus = null, top = 0) {
      sheet.back = null; delete sheet.el.dataset.step; sheet.tabs.hidden = !!outside && !!outside.may; purse(); const grid = make('div', 'hallas-grid'), all = window.ATELIER_ITEMS.filter(offered), themes = new Set(all.map(i => i.theme).filter(Boolean)), groups = new Set(all.map(i => i.group)), styled = sheet.by === 'theme' && themes.size > 0;
      sheet.rule.hidden = !themes.size; for (const b of sheet.rule.children) b.setAttribute('aria-pressed', String((b.dataset.by === 'theme') === styled)); if (styled && !themes.has(sheet.theme)) sheet.theme = [...themes][0];
      for (const b of sheet.tabs.children) { b.hidden = b.dataset.theme ? !styled || !themes.has(b.dataset.theme) : styled || !groups.has(b.dataset.group); b.setAttribute('aria-pressed', String(styled ? b.dataset.theme === sheet.theme : b.dataset.group === tabNow())); } seeTab();
      for (const i of all) {
        const n = owned.get(i.key) || 0; if (styled ? i.theme !== sheet.theme : i.group !== tabNow()) continue; const says = [i.price ? tr('atelierShopFruits', { n: i.price }) : tr('atelierShopFree'), n && i.price ? tr('atelierShopHave', { n }) : ''].filter(Boolean).join(', ');
        const b = button({ cls: 'h-tile', text: named(i.key), label: `${named(i.key)}, ${says}` }, () => { play('pop'); look(i); }); b.dataset.key = i.key; b.prepend(window.atelierItemPic(i.key, 84));
        const cost = make('span', 'hallas-cost'); if (i.price) cost.append(icon('fruit'), make('b', '', String(i.price))); else cost.append(make('b', '', tr('atelierShopBasic'))); if (fruits != null && i.price > fruits) cost.classList.add('dear'); b.append(cost);
        if (n && i.price) { const h = make('span', 'h-badge'); if (single(i)) h.append(icon('check')); else h.textContent = `×${n}`; b.append(h); } if (tries() && T.count(i.key)) T.mark(b, T.count(i.key)); grid.append(b);
      }
      sheet.body.textContent = ''; sheet.body.append(grid); sheet.body.scrollTop = top; if (focus) (sheet.body.querySelector(`[data-key="${focus}"]`) || sheet.el).focus({ preventScroll: true });
    }

    // What can be given back, and what for.
    function sale(focus = null, top = 0) {
      sheet.back = null; sheet.el.dataset.step = 'sell'; sheet.tabs.hidden = true; purse(); const m = market(); if (m && m.none()) { sheet.body.replaceChildren(m.none()); return; } const grid = make('div', 'hallas-grid'), list = forSale();
      for (const i of list) {
        const n = ready(i), b = button({ cls: 'h-tile', text: named(i.key), label: [named(i.key), n > 1 ? tr('atelierShopHave', { n }) : '', tr('atelierSellGet', { n: worth(i) })].filter(Boolean).join(', ') }, () => { play('pop'); part(i); });
        b.dataset.key = i.key; b.prepend(window.atelierItemPic(i.key, 84)); const get = make('span', 'hallas-cost'); get.append(icon('fruit'), make('b', '', `+${worth(i)}`)); b.append(get); if (n > 1) b.append(make('span', 'h-badge', `×${n}`)); if (m && spare(i) < 1) { const at = m.places(i.key)[0], chip = make('span', 'furn-at', at ? at.chip : ''); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, ${at ? at.name : ''}`); chip.setAttribute('aria-hidden', 'true'); if (at) b.append(chip); } grid.append(b);
      }
      sheet.body.textContent = ''; sheet.body.append(list.length ? grid : make('p', 'hallas-none', tr(m ? 'furnSellNone' : outside ? 'yardSellNone' : 'atelierSellNone'))); if (data.giftedOf && window.ATELIER_ITEMS.some(i => data.giftedOf(i.key))) sheet.body.append(make('p', 'h-text hallas-given', tr('giftFurnitureNoTrade'))); sheet.body.scrollTop = top; if (focus) (sheet.body.querySelector(`[data-key="${focus}"]`) || sheet.body.querySelector('button') || sheet.el).focus({ preventScroll: true });
    }
    // While I decorate, and things are sold at the shop only: where that is.
    function guide() {
      const card = make('div', 'hallas-one'), pic = make('div', 'furn-emblem'), words = make('div', 'hallas-say'), row = make('div', 'hallc-row hallas-row'), stay = button({ cls: 'h-btn', text: tr('furnGuideStay') }, () => closeSheet()), go = T.go && button({ cls: 'h-btn main', icon: 'walk', text: tr('furnGuideGo') }, () => { closeSheet(); setTimeout(T.go, 80); });
      pic.append(window.atelierItemPic('armchair_butter', 104)); words.append(make('strong', 'hallas-called', tr('furnGuide')), make('p', 'h-text hallas-about', tr(H.gardenPlan && H.gardenPlan.stalls && H.gardenPlan.stalls(101).length ? 'furnGuideTown' : 'furnGuideText'))); row.append(...[go, stay].filter(Boolean)); card.append(pic, words, row);
      sheet.back = null; sheet.calm = performance.now() + CALM; sheet.tabs.hidden = true; sheet.el.dataset.step = 'one'; purse(); sheet.body.replaceChildren(card); sheet.body.scrollTop = 0; (go || stay).focus({ preventScroll: true });
    }
    // "Done", and some of what stands there is not mine yet: all of it for fruits now, or done without. { had(): Map<key, n> | null, as it is now · done(true) }
    function bill(due) {
      const card = make('div', 'hallas-one'), pic = make('div', 'furn-bill'), words = make('div', 'hallas-say'), ask = make('p', 'hallas-ask'), note = make('p', 'h-text hallas-note'), row = make('div', 'hallc-row hallas-row');
      ask.setAttribute('role', 'status'); ask.id = 'hallasAsk'; note.id = 'hallasNote'; words.append(ask, note); card.append(pic, words, row);
      sheet.back = null; sheet.calm = performance.now() + CALM; sheet.tabs.hidden = true; sheet.el.dataset.step = 'one'; purse(); sheet.body.replaceChildren(card); sheet.body.scrollTop = 0;
      const list = () => [...(due.had() || [])], sum = l => l.reduce((n, [k, q]) => n + itemOf(k).price * q, 0), over = () => { closeSheet(); due.done(true); };
      const no = button({ cls: 'h-btn', text: tr('furnBillNot') }, () => { if (!sheet.busy) over(); }), stay = button({ cls: 'h-btn', text: tr('furnGuideStay') }, () => { if (!sheet.busy) closeSheet(); });
      function draw(word = '') {
        const l = list(), cost = sum(l), n = l.reduce((a, [, q]) => a + q, 0), lack = fruits == null ? 0 : cost - fruits, few = lack > 0 && !l.some(([k]) => tickets.has(k) || T.ticket(k));
        pic.replaceChildren(...l.slice(0, 6).map(([k, q]) => { const b = make('span', 'furn-billed'); b.append(window.atelierItemPic(k, 66)); if (q > 1) b.append(make('span', 'h-badge', `×${q}`)); return b; }));
        ask.textContent = tr(n === 1 ? 'furnBillOne' : 'furnBillAsk', { n, name: named(l[0][0]) }); note.textContent = [word, few ? tr('furnBillFew', { cost, n: lack }) : tr('furnBillSum', { cost }), tr('furnBillLater')].filter(Boolean).join(' '); card.classList.toggle('few', few);
        const yes = few ? null : button({ cls: 'h-btn main', icon: 'fruit', text: tr('furnBuyFor', { n: cost }) }, go); if (yes) yes.setAttribute('aria-describedby', 'hallasAsk hallasNote');
        row.replaceChildren(...[yes, no, stay].filter(Boolean)); row.firstElementChild.focus({ preventScroll: true });
      }
      // One after the other, each with a ticket of its own; the first that is refused ends it, and what has come by then is mine.
      async function go() {
        if (sheet.busy || performance.now() < sheet.calm) return; sheet.busy = true; card.classList.add('busy'); for (const b of row.children) b.setAttribute('aria-disabled', 'true'); note.textContent = '';
        const mine = turn, all = list().flatMap(([k, q]) => Array(q).fill(k)); let r = { ok: true }, n = 0;
        for (const k of all) { ask.textContent = tr('furnBuying', { n: ++n, all: all.length }); r = await pay(k); if (!r.ok) break; if (T.count(k)) T.take(k); if (!sheet.open || !card.isConnected || mine !== turn) break; }
        sheet.busy = false; card.classList.remove('busy'); if (!sheet.open || !card.isConnected || mine !== turn) return; purse();
        if (!list().length) { play('gift', 0.8); over(); return; }
        sheet.calm = performance.now() + CALM; draw(tr(r.lost ? 'atelierShopLost' : 'atelierShopFailed'));
      }
      draw();
    }
    // One of them, large: gone for good, so it is asked once more.
    function part(i) {
      if (market()) { partAt(i); return; }
      const top = sheet.body.scrollTop, card = make('div', 'hallas-one sure'), pic = make('div', 'hallas-pic'), words = make('div', 'hallas-say'), ask = make('p', 'hallas-ask'), note = make('p', 'h-text hallas-note'), row = make('div', 'hallc-row hallas-row'), id = `sell ${i.key}`;
      const alone = !!outside && !!outside.part, up = stands(i) > 0 && (alone || spare(i) < 1);            // up: it stands there still, and is taken away for it
      const back = () => { if (alone) { closeSheet(); return; } sheet.calm = performance.now() + CALM; sale(i.key, top); }, no = button({ cls: 'h-btn', text: tr('atelierSellNo') }, () => { if (!sheet.busy) back(); });
      ask.setAttribute('role', 'status'); ask.id = 'hallasAsk'; note.id = 'hallasNote'; words.append(make('strong', 'hallas-called', named(i.key)), ask, note); card.append(pic, words, row); pic.append(window.atelierItemPic(i.key, 128)); portrait(i, pic);
      sheet.calm = performance.now() + CALM; sheet.back = back; sheet.tabs.hidden = true; sheet.el.dataset.step = 'one'; sheet.body.textContent = ''; sheet.body.append(card); sheet.body.scrollTop = 0;
      // Put away, but the room as it was saved still has it.
      const first = spare(i, true) < 1;
      if (first && !(outside && outside.save)) { ask.textContent = tr(outside ? 'atelierSellPlaced' : given(i.key) ? 'commonsSellUp' : out(i.key) ? 'atelierSellInYard' : 'atelierSellPlaced'); row.append(no); no.focus({ preventScroll: true }); return; }
      ask.textContent = tr('atelierSellAsk', { n: worth(i) }); note.textContent = [tr('atelierSellNote', { have: owned.get(i.key) || 0 }), up ? outside.standing : first ? tr('yardSellSave') : '', data.giftedOf && data.giftedOf(i.key) ? tr('giftFurnitureSome', { n: data.giftedOf(i.key) }) : ''].filter(Boolean).join(' · ');
      const yes = button({ cls: 'h-btn main', icon: 'fruit', text: tr('atelierSellYes') }, go); yes.setAttribute('aria-describedby', 'hallasAsk hallasNote'); row.append(yes, no); yes.focus({ preventScroll: true });
      async function go() {
        if (sheet.busy) return; sheet.busy = true; card.classList.add('busy'); for (const b of row.children) b.setAttribute('aria-disabled', 'true'); ask.textContent = tr('atelierSellWait'); note.textContent = '';
        const mine = turn, from = outside; if (!tickets.has(id)) tickets.set(id, ticket()); let r = null, undo = null;
        try { if (up && !(undo = from.take(i.key))) r = { ok: false }; else r = from && from.save && (up || spare(i, true) < 1) && !await from.save() ? { ok: false } : await data.sell(i.key, tickets.get(id)); } catch (e) { console.error('hall atelier shop error:', e); r = { ok: false, lost: true }; }
        if (undo && !r.ok && !r.lost) undo();            // (no answer: it may be gone. It stays in the box, and the same ticket asks once more)
        sheet.busy = false; if (!r.lost) tickets.delete(id); if (r.owned) owned = keepOrder(r.owned, null); if (r.fruits != null) { fruits = r.fruits; if (shop.onFruits) shop.onFruits(fruits); }
        if (from && r.owned && from.onOwned) from.onOwned(new Map(owned), fruits);
        const here = sheet.open && card.isConnected && mine === turn; card.classList.remove('busy'); for (const b of row.children) b.removeAttribute('aria-disabled'); if (here) purse(); else if (work) fill();
        if (r.ok) { play('gift', 0.8); toast(tr('atelierSellDone', { n: r.got })); if (here) back(); return; }
        const word = tr(r.lost ? 'atelierSellLost' : r.reason === 'gift' ? 'giftFurnitureNoTrade' : r.reason === 'placed' ? (!from && given(i.key) ? 'commonsSellUp' : yards() ? 'atelierSellInYard' : 'atelierSellPlaced') : 'atelierSellFailed'); if (!here) { toast(word); return; }
        sheet.calm = performance.now() + CALM; ask.textContent = word;
      }
    }

    // The same at the furniture shop. What stands somewhere is taken away from there first; which place, where there are several, is mine to say.
    function partAt(i) {
      const m = market(), top = sheet.body.scrollTop, card = make('div', 'hallas-one sure'), pic = make('div', 'hallas-pic'), words = make('div', 'hallas-say'), ask = make('p', 'hallas-ask'), note = make('p', 'h-text hallas-note'), row = make('div', 'hallc-row hallas-row'), id = `sell ${i.key}`, lies = spare(i) > 0, at = lies ? [] : m.places(i.key);
      const back = () => { sheet.calm = performance.now() + CALM; sale(i.key, top); }, no = button({ cls: 'h-btn', text: tr('atelierSellNo') }, () => { if (!sheet.busy) back(); }), given1 = data.giftedOf ? data.giftedOf(i.key) : 0;
      ask.setAttribute('role', 'status'); ask.id = 'hallasAsk'; note.id = 'hallasNote'; words.append(make('strong', 'hallas-called', named(i.key)), ask, note); card.append(pic, words, row); pic.append(window.atelierItemPic(i.key, 128)); portrait(i, pic);
      sheet.calm = performance.now() + CALM; sheet.back = back; sheet.tabs.hidden = true; sheet.el.dataset.step = 'one'; sheet.body.replaceChildren(card); sheet.body.scrollTop = 0;
      const says = () => { ask.textContent = tr('furnSellAsk', { n: worth(i) }); note.textContent = [tr('furnSellNote', { have: owned.get(i.key) || 0 }), at.length === 1 ? at[0].name : '', ...new Set(at.map(k => k.note).filter(Boolean)), given1 ? tr('giftFurnitureSome', { n: given1 }) : ''].filter(Boolean).join(' · '); };
      const add = (text, place, cls) => { const b = button({ cls, icon: 'fruit', text }, () => go(place)); b.setAttribute('aria-describedby', 'hallasAsk hallasNote'); row.append(b); };
      if (lies) add(tr('furnSellYes'), null, 'h-btn main'); else at.forEach((k, n) => add(at.length > 1 ? k.clear : tr('furnSellClear'), k, n ? 'h-btn' : 'h-btn main')); row.append(no); says(); row.firstElementChild.focus({ preventScroll: true });
      let cleared = false;                             // it has been taken away for this, and no answer has come since
      async function go(place) {
        if (sheet.busy) return; sheet.busy = true; card.classList.add('busy'); for (const b of row.children) b.setAttribute('aria-disabled', 'true'); ask.textContent = tr(place && !cleared ? 'furnSellClearing' : 'atelierSellWait'); note.textContent = '';
        const from = outside; if (!tickets.has(id)) tickets.set(id, ticket()); let r = null, undo = null;
        try {
          if (place && !cleared) { undo = await place.take(); if (!undo) r = { ok: false }; else { cleared = true; ask.textContent = tr('atelierSellWait'); } }
          if (!r) r = await data.sell(i.key, tickets.get(id));
        } catch (e) { console.error('hall atelier shop error:', e); r = { ok: false, lost: true }; }
        // Refused: back to where it stood. (No answer: it may be gone. It stays in the box, and the same ticket asks once more.)
        const again = !r.ok && !r.lost && undo ? await undo().catch(() => false) : null; if (again) cleared = false;
        sheet.busy = false; if (!r.lost) tickets.delete(id); if (r.owned) owned = keepOrder(r.owned, null); if (r.fruits != null) { fruits = r.fruits; if (shop.onFruits) shop.onFruits(fruits); } if (from.onOwned && r.owned) from.onOwned(new Map(owned), fruits);
        const here = sheet.open && card.isConnected && outside === from; card.classList.remove('busy'); for (const b of row.children) b.removeAttribute('aria-disabled'); if (here) purse();
        if (r.ok) { play('gift', 0.8); toast(tr('atelierSellDone', { n: r.got })); if (here) back(); return; }
        const word = tr(again === false ? 'furnSellInBox' : r.lost ? 'atelierSellLost' : r.reason === 'gift' ? 'giftFurnitureNoTrade' : r.reason === 'placed' ? 'furnSellPlaced' : 'furnSellFailed'); if (!here) { toast(word); return; }
        sheet.calm = performance.now() + CALM; ask.textContent = word; if (again === false) { row.replaceChildren(no); no.focus({ preventScroll: true }); }
      }
    }

    // One of them, large: what it costs, and whether it comes along.
    function look(i) {
      const top = sheet.body.scrollTop, card = make('div', 'hallas-one'), pic = make('div', 'hallas-pic'), words = make('div', 'hallas-say'), ask = make('p', 'hallas-ask'), note = make('p', 'h-text hallas-note'), row = make('div', 'hallc-row hallas-row');
      const alone = !!sheet.only, back = () => { if (alone) { closeSheet(); return; } sheet.calm = performance.now() + CALM; browse(i.key, top); }, no = button({ cls: 'h-btn', text: tr(alone ? 'atelierShopNotNow' : 'atelierShopNo') }, () => { if (!sheet.busy) back(); });
      ask.setAttribute('role', 'status'); ask.id = 'hallasAsk'; note.id = 'hallasNote'; words.append(make('strong', 'hallas-called', named(i.key)), ask, note);
      // What it is, where that is not known to everybody.
      // And where it stands, or may.
      const where = market() ? market().where(i) : outside ? '' : i.kind === 'yard' ? tr(lot === false ? 'atelierForYardNoLot' : 'atelierForYard') : out(i.key) ? tr('atelierInYardN', { n: out(i.key) }) : '', about = [window.atelierItemSay && window.atelierItemSay(i.key), where, !outside && given(i.key) ? tr('commonsUpN', { n: given(i.key) }) : ''].filter(Boolean).join(' · '); if (about) { const p = make('p', 'h-text hallas-about', about); p.id = 'hallasAbout'; ask.before(p); } card.append(pic, words, row); pic.append(window.atelierItemPic(i.key, 128)); portrait(i, pic);
      sheet.calm = performance.now() + CALM; sheet.back = back; sheet.tabs.hidden = true; sheet.el.dataset.step = 'one'; sheet.body.textContent = ''; sheet.body.append(card); sheet.body.scrollTop = 0;
      const offer = (...list) => { row.textContent = ''; row.append(...list); list[0].focus({ preventScroll: true }); };
      const btn = (text, go, pic2 = null, cls = 'h-btn main') => { const b = button({ cls, icon: pic2, text }, go); b.setAttribute('aria-describedby', 'hallasAbout hallasAsk hallasNote'); return b; };
      function price() { ask.textContent = ''; const c = make('span', 'hallas-cost large'); c.append(icon('fruit'), make('b', '', tr('atelierShopFruits', { n: i.price }))); ask.append(c); }
      // Put up, wherever that is: in here, or in the yard I am standing in.
      const pick = () => { const o = outside; closeSheet(); if (o) { o.onPick(i.key); return; } work.tab = surface(i) ? i.kind : 'box'; if (surface(i)) dress(i); else put(i.key); };
      // At the shop: for fruits at once, or into the basket. While decorating: for fruits at once, or tried out first (js/hall-shops-plan.js, 5).
      const into = () => { const b = btn(tr('furnInto'), () => { if (market() && !market().may()) return; const ok1 = T.add(i.key); play(ok1 ? 'gift' : 'pop', 0.5); first(); ask.textContent = tr(ok1 ? 'furnIntoDone' : 'furnFull', { n: T.count(i.key), most: T.MOST }); }, 'basket', 'h-btn'); return b; };
      const main = b => { b.classList.add('main'); return b; }, basketful = () => { const n = T.count(i.key); return n ? tr('furnInBasket', { n }) : ''; };
      function deal() {
        const n = owned.get(i.key) || 0, full = n >= most(i), lack = fruits == null ? 0 : i.price - fruits, room1 = n + T.count(i.key) < most(i); card.classList.remove('sure', 'few'); price(); note.textContent = [n ? tr('atelierShopHave', { n }) : '', basketful()].filter(Boolean).join(' · ');
        if (full) { ask.textContent = tr(single(i) ? 'atelierShopMine' : 'atelierShopFull', { n: most(i) }); offer(no); return; }
        if (lack > 0 && !tickets.has(i.key) && !T.ticket(i.key)) { note.textContent = [note.textContent, tr('atelierShopFew', { n: lack })].filter(Boolean).join(' · '); card.classList.add('few'); offer(...[room1 && main(into()), no].filter(Boolean)); return; }
        offer(...[btn(tr('furnBuyFor', { n: i.price }), () => { if (market().may()) sure(); }, 'fruit'), room1 && into(), no].filter(Boolean));
      }
      let asked = false;           // what stands there already has been looked at: its button goes straight to the question
      function first() {
        if (market()) { deal(); return; }
        const n = owned.get(i.key) || 0, spare = !single(i) && (outside || inHere(i)) && left(i.key) > 0, use = single(i) && n > 0 && (outside || surface(i)), full = n >= most(i); card.classList.remove('sure'); const allUp = outside && !single(i) && n && !spare ? outside.allUp || tr('yardAllUp') : '', join = (...l) => l.filter(Boolean).join(' · '); const wish = tries() ? basketful() : ''; note.textContent = join(n && i.price && tr('atelierShopHave', { n }), allUp, wish);
        if (i.price) price(); else ask.textContent = tr('atelierShopFree');
        const put1 = use ? btn(tr('atelierShopUse'), pick, 'check') : spare ? btn(outside && outside.put ? outside.put : tr(outside ? 'yardPut' : 'atelierShopPut'), pick, outside ? 'sprout' : 'home') : null;
        const may = tries() && !put1 && !sheet.tried && (outside ? !!outside.onTry && (!outside.mayTry || outside.mayTry(i.key)) : mayTry(i)), test = may && btn(tr('furnTry'), () => { const o = outside; closeSheet(); if (o) o.onTry(i.key); else if (surface(i)) { work.tab = i.kind; dress(i); } else { work.tab = 'box'; put(i.key, true); } }, 'eye', 'h-btn');
        if (use || !i.price) { offer(...[put1, no].filter(Boolean)); if (use && i.price) ask.textContent = tr('atelierShopMine'); if (use) note.textContent = ''; return; }
        if (full) { ask.textContent = tr('atelierShopFull', { n: most(i) }); offer(...[put1, no].filter(Boolean)); return; }
        const lack = fruits == null ? 0 : i.price - fruits; if (lack > 0 && !tickets.has(i.key) && !(tries() && T.ticket(i.key))) { note.textContent = join(allUp, tr('atelierShopFew', { n: lack }), wish); card.classList.add('few'); offer(...[put1, test && main(test), no].filter(Boolean)); return; }
        const buy = btn(tr(tries() ? 'furnBuyFor' : 'atelierShopBuy', { n: i.price }), sure, 'fruit'); if (sheet.tried && !asked) { asked = true; sure(); return; } if (put1) put1.classList.remove('main'); offer(...[buy, put1, test, no].filter(Boolean));
      }
      function sure() {
        sheet.calm = performance.now() + CALM; card.classList.add('sure'); ask.textContent = tr('atelierShopSure', { n: i.price }); note.textContent = fruits == null ? '' : tr('atelierShopLeft', { n: Math.max(0, fruits - i.price) }); const yes = btn(tr('atelierShopYes'), go, 'heart'); sheet.back = () => { if (sheet.tried) { back(); return; } sheet.calm = performance.now() + CALM; sheet.back = back; first(); };
        offer(yes, button({ cls: 'h-btn', text: tr('atelierShopNotNow') }, () => { if (!sheet.busy) sheet.back(); }));
        async function go() {
          if (sheet.busy) return; sheet.busy = true; card.classList.add('busy'); for (const b of row.children) b.setAttribute('aria-disabled', 'true'); ask.textContent = tr('atelierShopWait'); note.textContent = '';
          const mine = turn, from = outside, r = await pay(i.key); sheet.busy = false;
          const here = sheet.open && card.isConnected && mine === turn; card.classList.remove('busy'); for (const b of row.children) b.removeAttribute('aria-disabled'); if (here) purse();
          if (r.ok && from && from.market) { if (T.count(i.key)) T.take(i.key); play('gift', 0.8); toast(tr('furnBought', { name: named(i.key) })); if (here) back(); return; }       // (what was meant in the basket has come home)
          if (r.ok && tries() && T.count(i.key)) T.take(i.key);
          if (r.ok && here && sheet.tried && !single(i)) { play('gift', 0.8); toast(tr('furnMine', { name: named(i.key) })); closeSheet(); return; }          // (it stands there already)
          if (r.ok) { play('gift', 0.8); if (here && (outside || inHere(i) || surface(i))) pick(); else { toast(tr('atelierShopCame', { name: named(i.key) })); if (here) back(); else if (work) fill(); } return; }
          const word = tr(r.lost ? 'atelierShopLost' : r.reason === 'full' ? 'atelierShopFull' : r.reason === 'none' ? 'atelierShopSoon' : 'atelierShopFailed', { n: most(i) }); if (!here) { toast(word); return; }
          sheet.calm = performance.now() + CALM; if (r.reason === 'fruits' || (r.reason === 'full' && owned.get(i.key) && single(i))) { sheet.back = back; first(); return; } ask.textContent = word; note.textContent = ''; if (r.reason === 'full' || r.reason === 'none') { sheet.back = back; offer(no); }
        }
      }
      first();
    }
    // What has just come is the last in the list, and so the first in the tray.
    function keepOrder(next, key) { const out = new Map(); for (const k of owned.keys()) if (k !== key && next.has(k)) out.set(k, next.get(k)); for (const [k, n] of next) if (k !== key && !out.has(k)) out.set(k, n); if (key && next.has(key)) out.set(key, next.get(key)); return out; }

    // ---------- its picture, as large as the card ----------
    // Drawn by the hall's own renderer into a picture of its own, as js/hall-doll.js does it for a portrait. The
    // cell of the sheet stands there until it has been drawn, and stays if it cannot be.
    function portrait(i, into) {
      const N = 440, c = H.util.canvas(N, N), g = c.getContext('2d');
      try {
        if (surface(i)) {
          const s = M.surface(THREE, i.key); if (!s) return; g.fillStyle = `#${new THREE.Color(s.color).getHexString()}`; g.fillRect(0, 0, N, N); if (s.map && s.map.image) { g.globalCompositeOperation = 'multiply'; g.drawImage(s.map.image, 0, 0, N, N); }
        } else {
          const model = M.build(THREE, i.key, { fine: true }); if (!model) return; const scene = new THREE.Scene(), hang = new THREE.Group(), spin = new THREE.Group(), r = world.renderer; H.addLight(THREE, scene); scene.background = new THREE.Color('#fff1d2'); scene.add(hang); hang.add(spin); spin.add(model); spin.rotation.y = i.kind === 'wall' ? -0.35 : -0.5; hang.rotation.x = i.kind === 'rug' || i.flat ? 0.95 : i.kind === 'wall' ? 0.08 : 0.32; scene.updateMatrixWorld(true);
          const seen = new THREE.Box3().setFromObject(model, true), mid = seen.getCenter(new THREE.Vector3()), s = seen.getSize(new THREE.Vector3()), half = Math.max(s.x, s.y) / 2 * 1.14, cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20); cam.position.set(mid.x, mid.y, mid.z + 8); cam.updateMatrixWorld(true);
          const px = new Uint8Array(N * N * 4), target = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }), was = r.getRenderTarget(), auto = r.autoClear; target.isXRRenderTarget = true;
          try { r.autoClear = true; r.setRenderTarget(target); r.render(scene, cam); r.readRenderTargetPixels(target, 0, 0, N, N, px); } finally { r.setRenderTarget(was); r.autoClear = auto; target.dispose(); }
          if (px[3] !== 255) return; const im = g.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(im, 0, 0);
        }
        c.setAttribute('aria-hidden', 'true'); into.textContent = ''; into.append(c);
      } catch (e) { console.error('hall atelier picture error:', e); }
    }
    return shop;
  }
})(window.Hall);
