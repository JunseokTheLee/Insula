// /{lang}/hall — the exhibition hall page (2026-12-24): boots everything and
// joins it up. What each part does, and the functions it offers, is written
// at the top of its own file; the overview is in js/hall-core.js. Loaded last.
//
// Addresses: ?room=<artist id | main-2> opens that room, ?artwork=<id> starts
// in front of that artwork (in whichever room it hangs), ?closet opens the
// wardrobe on arrival (where a game's reward sends its winner).
"use strict";
(function (H) {
  const { clamp, forward } = H.util;
  const $ = id => document.getElementById(id);
  const root = $('hall'); if (!root) return;
  const params = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SOAK_AFTER = 1.4;           // seconds in front of a picture before its colours soak in
  const PER_PICTURE = 2;            // colours a picture gives; the body keeps H.MAX_COLORS, the newest last
  const EAT_FOR = 16;               // seconds a snack lasts
  const SHARE_RANGE = 1.9;          // "the person beside me"
  const COMPANY_RANGE = 2.3;        // somebody coming up to the bench I eat on
  const DOOR_RANGE = 0.95;
  const CAT_RANGE = 1.5, CAT_HEARD = 6;          // near enough to feed it; its miaow and purr carry this far

  let THREE, settings, world, actors, flowers, cats, sound, net, viewer, closet, panels;
  let rooms = [], byId = new Map(), room = null;
  let mine = { signedIn: false, ready: false, look: { colors: [], head: 'sprout', face: null, neck: null }, items: new Map(), flowers: 0 };
  let flowerInfo = new Map(), totals = null;
  let moving = true;                // between rooms: nothing may start
  let doorArmed = false;
  const soaked = [];                // ids of the works whose colours the body shows
  let soakFor = 0, eating = null, asked = new Set();

  // ---------- going back ----------
  // An artist's room and whatever is open over the hall are screens of their
  // own, so the browser's Back (and the phone's gesture) leaves them one at a
  // time. Each entry carries a serial number: that tells Back from Forward,
  // which is undone — nothing of ours is kept ahead.
  // Stepping back by ourselves takes a moment, and an entry added meanwhile
  // would be skipped with it: it waits its turn in `later`.
  const screens = [], later = []; let ownPops = 0, serial = (history.state && history.state.hall) || 0, at = serial;
  addEventListener('popstate', e => {
    const to = (e.state && e.state.hall) || 0, ahead = to > at; at = to;
    if (ahead) { ownPops++; history.back(); return; }
    if (ownPops) { ownPops--; if (!ownPops) while (later.length) later.shift()(); syncUrl(); return; }
    const back = screens.pop(); if (back) { back(); return; }
    // After a reload the entries are still there but their functions are not.
    const want = byId.get(new URLSearchParams(location.search).get('room') || 'main'); if (room && want && want !== room) enter(want, { from: room.id });
  });
  function pushScreen(onBack) {
    if (ownPops) { later.push(() => pushScreen(onBack)); return; }
    try { history.pushState({ hall: ++serial }, '', location.href); at = serial; screens.push(onBack); syncUrl(); } catch (e) { /* no history: Back leaves the page */ }
  }
  function popScreen() {
    if (later.length) { later.pop(); return; }
    if (!screens.length) return;
    screens.pop(); ownPops++; try { history.back(); } catch (e) { ownPops--; }
  }
  function roomUrl(id) {
    const q = new URLSearchParams(location.search); for (const k of ['artwork', 'room', 'closet']) q.delete(k); if (id && id !== 'main') q.set('room', id);
    return location.pathname + (String(q) ? '?' + q : '');
  }
  function syncUrl() { const u = roomUrl(room && room.id); if (location.pathname + location.search !== u) try { history.replaceState(history.state, '', u); } catch (e) { /* address stays */ } }

  // The large view, the wardrobe and the menu share one step of Back, however
  // many of them follow each other.
  let covered = false;
  const anyOpen = () => viewer.isOpen || closet.isOpen || panels.isOpen;
  function cover() { world.enabled = false; if (!covered) { covered = true; pushScreen(() => { covered = false; for (const p of [viewer, closet, panels]) if (p.isOpen) p.close(); }); } }
  function uncover() { setTimeout(() => { if (anyOpen()) return; world.enabled = true; if (covered) { covered = false; popScreen(); } }); }

  // ---------- small talk with the visitor ----------
  const hintText = $('hallHintText'), hintLine = $('hallHintLine'); let said = '', saidUntil = 0;
  function say(text, seconds = 3) { said = text; saidUntil = performance.now() + seconds * 1000; }
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function askSignIn() { toast(tr('hallNeedSignIn')); openAuthModal(); }

  // ---------- boot ----------
  function fail(key) { root.classList.remove('ready'); root.classList.add('failed'); $('hallLoading').removeAttribute('aria-hidden'); $('hallLoadingText').textContent = tr(key); }
  async function boot() {
    if (!window.WebGL2RenderingContext) { fail('hallUnsupported'); return; }
    try {
      [THREE, settings] = await Promise.all([H.loadThree(), getSiteSettings()]);
      if (settings.hallEnabled === false) { fail('hallClosed'); return; }
      // Who I am decides what I wear and whether I am seen; a slow sign-in
      // check must not keep the doors shut.
      await Promise.race([window.authReady, new Promise(r => setTimeout(r, 4000))]);
      if (H.mock) { await loadScript('/js/hall-mock.js'); await H.startMock(params); }
      const [plan, own] = await Promise.all([H.data.loadRooms(settings), H.data.loadMine()]);
      if (plan.failed) { fail('hallLoadFailed'); return; }
      rooms = plan.rooms; byId = plan.byId; mine = own;
      if (!rooms.some(r => r.works.length)) { fail('hallEmpty'); return; }
      world = H.world.create({ THREE, canvas: $('hallCanvas'), stage: root, stick: { base: $('hallStick'), knob: $('hallKnob') }, settings, reduced });
    } catch (e) { console.error('hall boot error:', e); fail('hallLoadFailed'); return; }

    sound = H.sound.create({ settings }); actors = H.actors.create({ THREE, world, sound }); flowers = H.flowers.create({ THREE }); world.scene.add(flowers.root);
    if (settings.hallCatEnabled !== false && H.cats) {
      cats = H.cats.create({ THREE, rooms, world }); world.scene.add(cats.root); actors.reserved = id => cats.sitsOn(id);
      cats.onSound = (name, c) => sound.play(name, clamp(1.15 - Math.hypot(c.x - actors.me.x, c.z - actors.me.z) / CAT_HEARD, 0, 1));
    }
    net = H.net.create({ settings, on: { peer: onPeer, gone: actors.gone, act: onAct, status: showPeople } });
    const mount = $('hallPanels');
    viewer = H.viewer.create({ mount, sound }); closet = H.closet.create({ mount, sound, portrait: (look, size) => H.doll.portrait({ THREE, renderer: world.renderer, look, size }) }); panels = H.panels.create({ mount, sound });
    actors.selfId = me.id; actors.dress(mine.look); actors.onSit = () => { asked = new Set(); };
    wire();
    const art = params.get('artwork'), wanted = art ? rooms.find(r => r.works.some(w => String(w.id) === art)) : byId.get(params.get('room'));
    await enter(wanted || rooms[0], { at: art, first: true });
    if (root.classList.contains('failed')) return;
    root.classList.add('ready'); $('hallLoading').setAttribute('aria-hidden', 'true');
    if (H.isLocal) window.__hall = { THREE, world, actors, flowers, net, sound, viewer, closet, panels, enter: id => enter(byId.get(id)), get room() { return room; }, get mine() { return mine; }, cats, rooms };
    requestAnimationFrame(frame);
    if (params.has('closet')) openCloset();
    if (mine.signedIn) H.data.flowerTotals().then(t => { totals = t; });
    document.addEventListener('weavo:authchange', whoAmI);
    whoAmI();                    // the news may have come while the room was being built
  }
  // Signed in or out while inside (the sign-in check came late, or another
  // tab did it): my look, my things and my place among the others follow.
  async function whoAmI() {
    if (!!me.id === mine.signedIn && me.id === actors.selfId) return;
    net.leave(); actors.clear(); mine = await H.data.loadMine(); actors.selfId = me.id; actors.dress(mine.look); totals = null;
    if (mine.signedIn) H.data.flowerTotals().then(t => { totals = t; });
    if (rooms.some(r => r.works.some(w => isUserBlocked(w.artistId)))) {        // works of somebody I have blocked: rooms without them
      const plan = await H.data.loadRooms(settings), stay = plan.byId.get(room.id) || plan.rooms[0];
      if (stay && stay.works.length) { rooms = plan.rooms; byId = plan.byId; await enter(stay); return; }
    }
    if (mine.signedIn && settings.hallShareEnabled !== false && !moving) net.join(room, myState());
    showPeople();
  }
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = `${src}?t=${Date.now()}`; s.onload = ok; s.onerror = no; document.head.append(s); }); }

  // ---------- rooms ----------
  async function enter(next, { from = null, at = null, first = false } = {}) {
    if (!next) return;
    room = next; moving = true; root.classList.add('changing'); hideAsk();
    if (!first) await new Promise(r => setTimeout(r, reduced ? 0 : 260));
    if (room !== next) return;                 // sent somewhere else meanwhile: that call goes on
    net.leave(); actors.clear(); flowers.clear(); if (eating) stopEating(); if (cats) cats.enter(null);
    try { await world.openRoom(next, { rooms, from, at }); } catch (e) { console.error('hall room error:', e); fail('hallLoadFailed'); return; }
    if (room !== next) return;
    // Everybody comes in by the same door: a step to one side or the other, so
    // that those who stop there do not stand inside one another.
    const s = world.spawn, a = Math.random() * H.util.TAU, r = at ? 0 : Math.random() * 0.7, p = world.settle(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, H.BODY_R);
    actors.place(p.x, p.z, s.yaw); doorArmed = false; soakFor = 0; bound = null;
    if (cats) cats.enter(next);
    $('hallRoomName').textContent = next.title; $('hallHome').hidden = next.id === 'main';
    document.title = `${next.title} | ${tr('hallTitle')} | Weavo`;
    H.data.loadFlowers(next.works.map(w => w.id)).then(map => {
      if (room !== next) return; flowerInfo = map;
      for (const a of world.arts) { const f = map.get(a.work.id); if (f && f.live) flowers.set(a.work.id, f.live, i => world.flowerSpot(a, i)); }
    });
    if (mine.signedIn && settings.hallShareEnabled !== false) net.join(next, myState());
    showPeople();
    root.classList.remove('changing'); moving = false;
  }
  // Into an artist's room and out again; between two artists' rooms Back still
  // means the main room.
  function goTo(id) {
    const next = byId.get(id); if (!next || next === room || moving) return;
    const came = room, inside = room.kind === 'artist';
    if (covered) { covered = false; popScreen(); }
    sound.play('door'); enter(next, { from: came.id });          // room is the new one from here on
    if (next.kind === 'artist' && !inside) pushScreen(() => enter(came, { from: room.id }));
    else if (next.kind !== 'artist' && inside && screens.length) popScreen();
    else syncUrl();
  }

  // ---------- the others ----------
  // Only the username: me.name is the sign-in account's real name, which nobody here agreed to show.
  function myState() { const m = actors.me; return { name: me.username || '', look: mine.look, x: m.x, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, seat: m.seat ? m.seat.id : null, eat: m.eat, path: m.path }; }
  function onPeer(id, state, isNew) { actors.peer(id, state, isNew); }
  function onAct(id, act) {
    if (act.type === 'flower') {
      const a = world.arts.find(k => String(k.work.id) === String(act.work)); if (!a) return;
      actors.gesture(id, 'flower'); flowers.plant(a.work.id, i => world.flowerSpot(a, i)); bump(a.work.id, false);
    } else if (act.type === 'cat') {
      const spot = cats && cats.feed(act); if (spot) actors.treat(id, act.key, spot, Date.now() - act.at);
    } else if (act.type === 'gift' && window.hallItem(act.key)) {
      const forMe = act.to === me.id; actors.gift(id, forMe ? null : act.to, act.key);
      if (forMe) {
        const p = actors.peers.get(id); say(tr('hallGot', { name: (p && p.name) || '', item: window.hallItemName(act.key) }), 5);
        // The database moved the snack; ask it, rather than trust the message.
        H.data.loadMine().then(m => { if (m.ready) mine.items = m.items; });
      }
    }
  }
  function showPeople() { const n = net ? net.count : 1, el = $('hallPeople'); el.hidden = n < 2; el.lastChild.textContent = tr('hallPeople', { n }); }

  // ---------- what the visitor does ----------
  // What asks the server (a flower, a snack) is done one at a time: a second
  // tap before the answer has come would otherwise take a second snack out.
  let busy = false;
  const once = f => async () => { if (busy) return; busy = true; try { await f(); } finally { busy = false; } };
  function wire() {
    world.onTap = hit => {
      sound.unlock(); if (!hit || moving) return;
      if (hit.kind === 'art') { if (actors.me.art === hit.art && !actors.me.walking) openViewer(hit.art); else walkToArt(hit.art); }
      else if (hit.kind === 'seat') { const s = actors.freeSeat(hit.seat.x, hit.seat.z, 2.2); if (s) actors.walkTo({ x: s.x + forward(s.yaw).x * 0.6, z: s.z + forward(s.yaw).z * 0.6, yaw: s.yaw }, () => actors.sit(s)); }
      else if (hit.kind === 'door') { const d = hit.door, f = forward(d.yaw); actors.walkTo({ x: d.x - f.x * 0.7, z: d.z - f.z * 0.7, yaw: d.yaw }, () => goTo(d.id)); world.turnTo(d.yaw); }
      else actors.walkTo({ x: hit.x, z: hit.z });
    };
    for (const type of ['pointerdown', 'keydown']) root.addEventListener(type, () => sound.unlock(), { passive: true });
    $('hallPrev').onclick = () => step(-1); $('hallNext').onclick = () => step(1);
    $('hallTitle').onclick = () => { const a = actors.me.art; if (a) openViewer(a); else step(1); };
    $('hallHome').onclick = () => goTo('main');
    const mute = $('hallSound'), showMute = () => { mute.setAttribute('aria-pressed', String(sound.muted)); mute.setAttribute('aria-label', tr(sound.muted ? 'hallSoundOn' : 'hallSoundOff')); mute.firstElementChild.className = `hi hi-sound${sound.muted ? '-off' : ''}`; };
    mute.onclick = () => { sound.setMuted(!sound.muted); sound.unlock(); showMute(); }; showMute();
    $('hallMenu').onclick = openMenu; $('hallCloset').onclick = openCloset;
    $('hallFlower').onclick = once(() => placeFlower(actors.me.art));
    $('hallSnack').onclick = once(snack); $('hallFeed').onclick = once(feedCat);
    $('hallAskYes').onclick = once(async () => { const p = $('hallAsk').dataset.peer; hideAsk(); if (eating) await give(p, eating.key, true); });
    $('hallAskNo').onclick = hideAsk;
    viewer.onClose = uncover;
    closet.onLook = look => { mine.look = look; actors.dress(look); H.data.saveLook(look); };
    closet.onClose = () => { world.closeUp(null); root.classList.remove('dressing'); uncover(); };
    panels.onClose = uncover;
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && !anyOpen() && !$('hallAsk').hidden) hideAsk(); });
  }
  let bound = null;                 // the artwork I am on my way to
  function walkToArt(art) { bound = art; world.turnTo(art.stand.yaw); actors.walkTo(actors.spotFor(art) || art.stand, () => { bound = null; }); }
  // The next artwork along the walls, counted from `from`: the one shown
  // large, the one I am walking to, the one before me, or the nearest.
  function step(d, from) {
    const list = world.arts, m = actors.me; if (!list.length || moving) return null;
    let i = list.indexOf(from || (m.path && bound) || m.art);
    if (i < 0) i = list.reduce((b, a, k) => (Math.hypot(a.stand.x - m.x, a.stand.z - m.z) < Math.hypot(list[b].stand.x - m.x, list[b].stand.z - m.z) ? k : b), 0) - (d > 0 ? 1 : 0);
    const art = list[(i + d + list.length) % list.length]; walkToArt(art); return art;
  }

  function flowerState(work) {
    const f = flowerInfo.get(work.id) || { live: 0, mine: false }, own = mine.signedIn && work.artistId === me.id;
    return { live: f.live, mine: f.mine, total: own && totals ? totals.get(work.id) || 0 : null, can: !own && !f.mine };
  }
  function openViewer(art) {
    if (moving) return; cover();
    const work = art.work, elsewhere = work.artistId && room.id !== work.artistId && byId.has(work.artistId);
    viewer.open(work, {
      flowers: flowerState(work), onFlower: once(() => placeFlower(art)),
      onRoom: elsewhere ? () => { viewer.close(); goTo(work.artistId); } : undefined,
      onStep: d => { const next = step(d, art); if (next) openViewer(next); },
    });
  }
  function openCloset() {
    if (moving) return; actors.stand(); cover(); root.classList.add('dressing');
    world.closeUp({ x: actors.me.x, z: actors.me.z, yaw: actors.me.yaw });
    closet.open({ look: mine.look, items: mine.items, signedIn: mine.signedIn, ready: mine.ready });
  }
  function openMenu() {
    if (moving) return; cover();
    panels.menu({ rooms, current: room.id, count: net.count, signedIn: mine.signedIn, flowers: mine.signedIn && me.memberType === 'artist' ? mine.flowers : null,
      onRoom: goTo, onCloset: openCloset, onSignIn: openAuthModal, onHelp: () => { cover(); panels.help(); } });
  }

  // ---------- flowers ----------
  function bump(id, byMe) { const f = flowerInfo.get(id) || { live: 0, mine: false }; flowerInfo.set(id, { ...f, live: f.live + 1, mine: f.mine || byMe }); }
  async function placeFlower(art) {
    if (!art) { say(tr('hallFlowerNear')); return; }
    if (!mine.signedIn) { askSignIn(); return; }
    const work = art.work, r = await H.data.placeFlower(work.id);
    if (r.ok) {
      bump(work.id, true); sound.play('flower'); say(tr('hallFlowerPlaced')); net.act({ type: 'flower', work: work.id });
      actors.gesture(null, 'flower'); if (world.arts.includes(art)) flowers.plant(work.id, i => world.flowerSpot(art, i));
    } else {
      if (r.reason === 'already') flowerInfo.set(work.id, { ...(flowerInfo.get(work.id) || { live: 1 }), mine: true });
      const text = tr({ already: 'hallFlowerAlready', own: 'hallFlowerOwn' }[r.reason] || 'hallFlowerFailed'); say(text); if (viewer.isOpen) toast(text);
    }
    viewer.setFlowers(flowerState(work));
  }

  // ---------- snacks ----------
  const countOf = slot => window.HALL_ITEMS.reduce((n, i) => n + (i.slot === slot ? mine.items.get(i.key) || 0 : 0), 0), snackCount = () => countOf('snack');
  function took(key, left) { mine.items.set(key, Math.max(0, left)); }
  // One button, two uses: on a bench it takes a snack out to eat; on foot,
  // with somebody beside me, it shares one.
  async function snack() {
    if (!mine.signedIn) { askSignIn(); return; }
    if (!snackCount()) { say(tr('hallSnackNone'), 4); return; }
    const seated = !!actors.me.seat, near = seated ? null : actors.nearest(SHARE_RANGE);
    if (!seated && !near) { say(tr('hallSnackSeatFirst'), 4); return; }
    if (seated && eating) return;
    cover();
    const key = await panels.pickSnack({ items: mine.items, title: seated ? tr('hallSnackEatTitle') : tr('hallSnackShareTitle', { name: near.name }) });
    uncover(); if (!key) return;
    if (!seated) { await give(near.id, key, false); return; }
    if (!actors.me.seat) return;
    const r = await H.data.eatSnack(key); if (!r.ok) { say(tr('hallSnackFailed')); return; }
    took(key, r.left); eating = { key, left: EAT_FOR, shared: false }; asked = new Set(); actors.eat(key); sound.play('eat');
  }
  function stopEating() { eating = null; actors.eat(null); hideAsk(); }
  async function give(toId, key, half) {
    const p = actors.peers.get(toId); if (!p) return;
    const r = await H.data.giveSnack(toId, key, half); if (!r.ok) { say(tr('hallSnackFailed')); return; }
    took(key, r.left); if (half && eating) eating.shared = true;
    actors.gift(null, toId, key); net.act({ type: 'gift', to: toId, key, half });
    say(tr('hallGave', { name: p.name, item: window.hallItemName(key) }), 4);
  }
  // ---------- the cats ----------
  const catNear = () => { const n = cats && cats.nearest(actors.me.x, actors.me.z); return n && n.d < CAT_RANGE ? n.cat : null; };
  let offered = null;               // a treat I have taken out and no cat has had yet
  async function feedCat() {
    const c = catNear(); if (!c || offered) return; if (c.eating) { say(tr('hallCatBusy')); return; }
    const own = window.HALL_ITEMS.filter(i => i.slot === 'cat' && mine.items.get(i.key) > 0); if (!own.length) return;
    let key = own[0].key;
    if (own.length > 1) { cover(); key = await panels.pickSnack({ items: mine.items, title: tr('hallCatFeedTitle'), slot: 'cat' }); uncover(); if (!key) return; }
    const r = await H.data.feedCat(key); if (!r.ok) { say(tr('hallCatSnackFailed')); return; }
    took(key, r.left); offered = key; offer();
  }
  // Somebody else's treat may have been quicker, or the cat has walked on: mine
  // then waits until there is a cat beside me again that is not eating (act).
  function offer() {
    const c = catNear(), m = actors.me, at = Date.now(), key = offered, spot = c && !c.eating ? cats.feed({ cat: c.id, key, x: m.x, z: m.z, at }) : null; if (!spot) return;
    offered = null; actors.treat(null, key, spot); net.act({ type: 'cat', cat: c.id, key, x: m.x, z: m.z, at }); say(tr('hallCatFed', { item: window.hallItemName(key) }), 4);
  }
  // Eating on the bench when somebody comes up: offer to share.
  function company() {
    if (!eating || eating.shared || !$('hallAsk').hidden) return;
    const p = actors.nearest(COMPANY_RANGE); if (!p || asked.has(p.id) || p.actor.walking) return;
    asked.add(p.id); $('hallAsk').firstElementChild.replaceWith(window.hallItemPic(eating.key, 76)); $('hallAskText').textContent = tr('hallAskShare', { name: p.name, item: window.hallItemName(eating.key) });
    $('hallAsk').dataset.peer = p.id; $('hallAsk').hidden = false; sound.play('pop');
  }
  function hideAsk() { $('hallAsk').hidden = true; }

  // ---------- colours ----------
  // Up to three colours that say what a picture looks like, the most telling
  // first: the biggest groups of similar pixels, vivid ones counting for more
  // than grey ones. All of them fly out of it; the body keeps the first two.
  function colorsOf(img) {
    try {
      const n = 40, c = H.util.canvas(n, n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
      const px = g.getImageData(0, 0, n, n).data, bins = new Map();
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], gg = px[i + 1], b = px[i + 2], max = Math.max(r, gg, b), min = Math.min(r, gg, b), sat = max ? (max - min) / max : 0;
        const key = `${r >> 5}|${gg >> 5}|${b >> 5}`, o = bins.get(key) || { r: 0, g: 0, b: 0, n: 0, w: 0 };
        o.r += r; o.g += gg; o.b += b; o.n++; o.w += 0.25 + sat * (0.4 + 0.6 * max / 255); bins.set(key, o);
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
  function soak(art) {
    const img = world.picture(art.work), colors = img ? colorsOf(img) : []; if (!colors.length) return false;
    soaked.push(art.work.id); if (soaked.length > H.MAX_COLORS / PER_PICTURE) soaked.shift();
    actors.soak(art, colors); sound.play('absorb');
    setTimeout(() => {
      mine.look = { ...mine.look, colors: [...mine.look.colors, ...colors.slice(0, PER_PICTURE)].slice(-H.MAX_COLORS) };
      actors.dress(mine.look); actors.gesture(null, 'absorb'); H.data.saveLook(mine.look); say(tr('hallSoaked'));
    }, reduced ? 0 : 1100);
    return true;
  }

  // ---------- every frame ----------
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // Quiet moments (breathing, a flower swaying) are drawn at half pace: the
    // hall may stay open for an hour, on a battery. Behind a picture that
    // fills the screen nothing is drawn at all, but life goes on, ten times a
    // second: I still reach the artwork I was sent to, the others still walk.
    const hidden = viewer.isOpen && viewer.covers;
    const lively = actors.lively || world.busy || closet.isOpen || Math.hypot(world.walk().x, world.walk().z) > 0.05;
    if (now - last < (hidden ? 95 : lively ? 0 : 30)) return;
    const dt = Math.min(hidden ? 0.12 : 0.05, (now - last) / 1000 || 0.016); last = now;
    if (!moving) { actors.update(dt); if (cats) cats.update(dt, Date.now(), actors.people); flowers.update(dt, Date.now()); act(dt); if (mine.signedIn) net.update(myState()); }
    if (hidden) return;
    const m = actors.me; world.follow({ x: m.x, z: m.z, yaw: m.yaw, moving: m.walking, seated: !!m.seat }, dt); world.update(dt); actors.clearView(world.camera); world.render();
  }
  function act(dt) {
    const m = actors.me, art = m.art, open = anyOpen();
    // Colours soak in while standing still in front of a picture.
    const fresh = art && !soaked.includes(art.work.id);
    soakFor = fresh && m.still > 0.2 && !m.seat ? soakFor + dt : 0;
    if (soakFor >= SOAK_AFTER) { soakFor = 0; if (!soak(art)) soaked.push(art.work.id); }
    // Doors.
    const near = world.doors.reduce((b, d) => { const k = Math.hypot(d.x - m.x, d.z - m.z); return !b || k < b.k ? { d, k } : b; }, null);
    if (near) { if (!doorArmed) doorArmed = near.k > DOOR_RANGE + 0.6; else if (near.k < DOOR_RANGE && m.walking && !open) { goTo(near.d.id); return; } }
    if (eating) { eating.left -= dt; if (eating.left <= 0 || !m.seat) stopEating(); else company(); }
    if (!$('hallAsk').hidden) { const p = actors.peers.get($('hallAsk').dataset.peer); if (!p || Math.hypot(p.x - m.x, p.z - m.z) > COMPANY_RANGE + 1) hideAsk(); }
    // The controls.
    const beside = m.seat ? null : actors.nearest(SHARE_RANGE), sn = $('hallSnack');
    sn.hidden = !(m.seat && !eating && snackCount()) && !(beside && snackCount());
    if (!sn.hidden) { const t = tr(m.seat ? 'hallSnackEat' : 'hallSnackShare'); setText(sn.lastElementChild, t); }
    const c = catNear(); $('hallFeed').hidden = !c || c.eating || !!offered || !countOf('cat');
    if (c && offered) offer();
    $('hallFlower').classList.toggle('dim', !art || !flowerState(art.work).can);
    setText($('hallTitleText'), art ? art.work.title : room.title); $('hallTitleBy').hidden = !art; if (art) setText($('hallTitleBy'), art.work.artistName);
    const door = near && near.k < 2.6 ? near.d : null;
    setText(hintText, performance.now() < saidUntil ? said : m.seat ? tr(eating ? 'hallHintEating' : snackCount() ? 'hallHintSeatSnack' : 'hallHintSeat') : m.path && m.then == null && m.face != null ? tr('hallHintWalk')
      : fresh ? tr('hallHintSoak') : art ? tr('hallHintArt') : door ? tr('hallHintDoor', { title: door.title }) : tr('hallHintStart'));
    hintLine.style.transform = `scaleX(${fresh ? clamp(soakFor / SOAK_AFTER, 0, 1) : 0})`;
  }

  boot();
})(window.Hall);
