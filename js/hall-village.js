// Hall.villageLife — the visitor's side of the ateliers' village (2026-12-26):
// choosing a lot of one's own, who lives where, the doors that do not open, and
// what is said there. Where things stand, who does what and what the database
// answers: js/hall-village-plan.js. It draws nothing but a cloud of dust while a
// house is being built. Needs i18n, common.js, auth.js, hall-core.js,
// hall-viewer.js (Hall.ui), hall-garden-plan.js, hall-village-plan.js,
// hall-garden-data.js, hall-lane-people.js. The card has the looks of the one
// about letters (css/hall-atelier-letters.css). Made once by js/hall.js; while
// there is no village (gardenData.hasLots) it does nothing at all.
//
// Hall.villageLife.create({ THREE, world, actors, sound, settings, reduced, mount, row, say, ask, walk, hide, sure, anyOpen, cover, uncover, member, net, … }) -> village
//      garden()   Hall.garden's · held()   I am pouring just now · ready()   nothing else goes on
//      draft()    my yard as it is being decorated just now, or null (js/hall-yard.js): it is shown instead of what the database has
//      changed()  there are more or fewer villages than I knew, or a lot has become mine: the list of rooms is made anew
//   village.on               there is a village: known from the start, always the same
//   await village.load()     which lot is mine and how many villages there are; before the first room is entered, and for every other account
//   village.withRooms(plan)  the villages behind the garden's zones
//   village.room(id)         one of them as a Room, whether it is there or not; null: no village's address
//   await village.before(room)   → null: there is no such village · true: there are more or fewer than I knew · false
//   village.enter(room, last)    I am in it now; last: the room I was in. For every room, also elsewhere
//   village.leave()
//   village.home()           the id of the village I live in, or null · village.front(id)   { x, z } my house, if it is in that one: where
//                            one is before it who comes out of my atelier, or whom the menu sends to the village
//   await village.seek(ownerId)  looks up where somebody lives, whose atelier I am going into · village.of(ownerId)   { id, x, z } their house as known,
//                            or null: they have none, or are not to be listed (the database gives no name then, and nor do we)
//   village.settle(lot)      asks whether to build here, or asks a guest to sign in (lot: its number)
//   village.resume(lot)      back from signing in: the same once more, if it still can be had
//   village.gone(ownerId)    that door did not open: the house is dark from now on. Why is not said
//   village.heard(yard)      somebody here says that they have put up something: who lives where is read anew; yard: in their yard
//   village.repaint()        the yards are shown again as I know them · village.mineYard(yard, still)   mine is like this from now on (js/hall-yard.js):
//                            whoever is here is told, unless still; null: it has not been saved, what the database has is read again
//   village.wants() -> bool  I stand where the button to build belongs: a place is kept for it, whoever else is near
//   village.tap(hit) -> bool · village.offer(rest) -> bool · village.hint() -> text | null · village.update(dt)
//   village.isOpen · village.close()
// What is given to the village, on its common ground, is js/hall-commons.js: made here, and part of wants, offer, tap, hint, isOpen
// and close. For it h also has toSeat, fruits(n) and closeShop, as Hall.yardLife.
//
// NOBODY IS ASKED ANYTHING ON COMING IN. The free lots show themselves, and the
// button to build comes up before one of them, or in it. A lot is for good: that
// is said on the card, before the one press that takes it.
//
// WHAT IT COSTS. The lots come with the plants, in the one answer of the zone
// (kept for a minute); it is read again when I have built, when somebody else
// here has, and when the line comes back. Whether somebody is in is looked up
// for the houses near me only (CLOSE, MOST), each at most twice a minute.
"use strict";
(function (H) {
  const V = H.village, G = H.gardenPlan;
  H.villageLife = { create };
  const { clamp, smooth } = H.util;
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const CLOSE = 9.5, MOST = 4;      // metres to a house whose door is looked through, and how many at once
  const LATE = 2500;                // ms the way into the village waits for who lives there
  const AGAIN = [8, 20, 60];        // seconds until it is asked for again after having failed
  const TOLD = 'weavo.village.told';

  function create(h) {
    const { make, icon, button, dialog, endDialog, still } = H.ui;        // (that file is read after this one)
    const { world, actors, sound, settings, say } = h, D = H.gardenData, now = () => performance.now(), pause = ms => new Promise(r => setTimeout(r, ms));
    const ours = !!V && !!G && !!D && !!D.hasLots && D.hasLots(settings), on = () => ours && h.garden().on;
    // count: how many villages I know of. mine: { village, lot }, null: none, undefined: not known. lots: those of the village I am in, null: not known (yet)
    let count = 1, mine, here = 0, room = null, lots = null, coming = null, turn = 0, failed = 0, retry = 0, people = null, inside = new Map(), up = 0, since = 0, dust = null;
    let own = null;                 // { by, yard, until } my yard as I have just saved it: for a minute an answer may still be from before

    const gift = ours && H.commonsLife && H.commons ? H.commonsLife.create(h, { here: () => here, mine: () => mine, lots: () => lots, read: () => { if (here) read(); }, tell: () => { const net = h.net(); if (net && net.act && mine) net.act({ type: 'yard', lot: mine.lot }); } }) : null;

    // ---------- the villages as rooms ----------
    const kept = new Map();         // the same object for the same village, always: rooms are compared by it
    function roomNo(v) { if (!kept.has(v)) kept.set(v, D.rooms(0, v)[v - 1]); return kept.get(v); }
    const roomIn = id => { const zone = ours ? G.zoneOf(id) : 0; return G && zone && G.isVillage(zone) && on() ? roomNo(V.of(zone)) : null; };
    function withRooms(plan) {
      const not = r => !r.village, byId = new Map([...plan.byId].filter(([, r]) => not(r))), rooms = plan.rooms.filter(not); if (!on()) return { ...plan, rooms, byId };
      const more = Array.from({ length: count }, (_, i) => roomNo(i + 1)); for (const r of more) byId.set(r.id, r);
      const last = rooms.reduce((n, r, i) => (r.kind === 'garden' ? i + 1 : n), 0);
      return { ...plan, rooms: [...rooms.slice(0, last), ...more, ...rooms.slice(last)], byId };
    }
    // What an answer says of all the villages together. → whether the list of rooms is another one now.
    // (A lot is for good. An answer that has set out before I took mine can come in after that: it does not take it away again.)
    function learn(r) { if (r.ok) mine = r.mine || mine || null; const n = Math.max(1, r.villages || 1, mine ? mine.village : 1), grew = n !== count; count = n; return grew; }
    const self = () => ({ id: me.id, name: H.data.myName(), avatar: me.avatar || '' });
    const withMine = (list, v) => list.map(l => (mine && mine.village === v && mine.lot === l.lot && l.state !== 'mine' ? { ...l, state: 'mine', person: self() } : l));
    async function load() {
      if (!ours) return; const by = me.id; mine = undefined; turn++; coming = null; theirs.clear();       // (what has been asked for as somebody else is not listened to)
      const asked = D.villages().then(r => { if (by === me.id && r) return learn(r); }).catch(e => { console.error('village error:', e); });
      let early = true; asked.then(grew => { if (!early && grew && on()) h.changed(); }); await Promise.race([asked, pause(LATE)]); early = false;
    }
    const home = () => (on() && mine ? G.roomId(V.zone(mine.village)) : null);
    function front(id) { if (!mine || id !== home()) return null; const k = V.home(V.LOTS[mine.lot - 1]); return { x: k.x, z: k.z }; }

    // Somebody else's house. The villages are read one by one until it is found, the one I come from first (all are kept for a minute).
    const theirs = new Map();       // owner id → { id, x, z }
    async function seek(owner) {
      if (!on() || !owner) return; const by = me.id, was = theirs.get(owner), first = was ? V.of(G.zoneOf(was.id)) : here || 1; let sure = true;
      try {
        for (const v of [first, ...Array.from({ length: count }, (_, i) => i + 1).filter(n => n !== first)]) {
          const r = await D.zone(V.zone(v)); if (by !== me.id) return; if (!r || !r.ok || !r.lots) { sure = false; continue; }
          const l = r.lots.find(k => k.state === 'open' && k.person && k.person.id === owner); if (!l) continue;
          const k = V.home(V.LOTS[l.lot - 1]); theirs.set(owner, { id: G.roomId(V.zone(v)), x: k.x, z: k.z }); return;
        }
        if (sure) theirs.delete(owner);
      } catch (e) { console.error('village error:', e); }
    }

    // ---------- coming in ----------
    async function before(next) {
      coming = null; if (!next.village) return false; if (!on()) return null;
      const asked = D.zone(next.n); coming = asked; const r = await Promise.race([asked, pause(LATE)]); if (coming !== asked || !r) return false;
      if (next.village > Math.max(1, r.villages || 0) && (r.ok || r.villages > 0)) return null;
      const grew = r.ok || r.villages > 0 ? learn(r) : false; if (r.ok && r.lots) { tellWorld(withMine(r.lots, next.village), next); if (gift && gift.on && r.gifts) world.setCommons(r.gifts, next.id); } return grew;
    }
    function enter(next, last) {
      leave(); room = next; here = on() && next.village ? next.village : 0; if (!here) { nudge(next, last); return; }
      const it = turn, asked = coming || D.zone(next.n); coming = null; asked.then(r => { if (it === turn) take(r); }).catch(e => console.error('village error:', e));
    }
    function leave() {
      turn++; here = 0; lots = null; failed = 0; inside = new Map(); clearTimeout(retry); if (gift) gift.leave(); if (people) people.leave(); if (shown) close(); if (up) { up = 0; h.hide(build, true); }
      if (dust) { H.dispose(dust.root); dust = null; }
    }
    function take(r) {
      if (!here) return;
      if (!r || !r.ok || !r.lots || !r.lots.length) { const s = AGAIN[failed++]; if (s) retry = setTimeout(() => read(), s * 1000); return; }
      const first = !lots; failed = 0; if (learn(r)) h.changed(); lots = withMine(r.lots, here); put(); if (gift) gift.show(r.gifts || [], room); if (first) dawn();
    }
    // Nobody has built here yet, as on the village's first day: ten free lots must not look as if something were missing. So it
    // is said on every way in, below, where hints are. Never does anybody get a lot without having chosen it.
    const vacant = () => !!lots && lots.every(l => l.state === 'free');
    function dawn() { const it = turn; if (vacant()) setTimeout(() => { if (it === turn && vacant() && !up && !dust && !h.anyOpen() && h.ready()) say(tr(!choosing() ? 'lotEmpty' : me.id ? 'lotEmptyChoose' : 'lotEmptyGuest'), 9); }, 900); }
    async function read() { const it = turn, r = await D.zone(room.n, true); if (it !== turn) return false; clearTimeout(retry); take(r); return !!r && r.ok; }
    addEventListener('online', () => { if (here) { failed = 0; setTimeout(() => { if (here) read(); }, 1500); } });
    const choosing = () => mine === null;
    // Told to the world; ahead: the village I am about to enter, so that it is right from the first moment. Where a house or
    // a fence has come up under my feet I step aside.
    function tellWorld(list, ahead) {
      const id = (ahead || room).id, to = world.setLots ? world.setLots(list.map(l => ({ ...l })), { choosing: choosing(), room: id }) : null; if (!world.setYards || !H.yardData || !H.yardData.of) return to;
      const yards = H.yardData.of(list).slice(), i = mine && mine.village === (ahead || room).village ? mine.lot - 1 : -1; if (own && (own.by !== me.id || now() > own.until)) own = null;
      if (i >= 0) yards[i] = (h.draft && h.draft()) || (own && own.yard) || yards[i]; const aside = world.setYards(yards, id) || to;
      // What grows in them goes along (js/hall-village-plan.js, A SPOT CAN BE MOVED).
      if (!ahead && h.garden().yards) h.garden().yards(yards); return aside;
    }
    function repaint() { if (here) put(); }
    function mineYard(yard, still1) {
      if (!yard) { own = null; if (here) read(); return; } own = { by: me.id, yard, until: now() + 75000 };
      if (!still1 && lots && mine && here === mine.village) lots = lots.map(l => (l.lot === mine.lot ? { ...l, yard } : l)); repaint();       // (it has been saved: true for longer than that, too)
      if (!still1 && mine && here === mine.village) { const net = h.net(); if (net && net.act) net.act({ type: 'yard', lot: mine.lot }); }
    }
    function put() { if (!lots) return; const to = tellWorld(lots), m = actors.me; if (to && !m.seat) actors.place(to.x, to.z, m.yaw); light(); }
    function patch(n, more) { if (!lots) return; lots = lots.map(l => (l.lot === n ? { ...l, ...more } : l)); put(); }
    function gone(id) { const l = here && lots && lots.find(k => k.person && k.person.id === id && k.state === 'open'); if (l) patch(l.lot, { state: 'shut', person: null }); }
    // A house that somebody else has just built comes up before my eyes, too.
    // (Whatever anybody here says, it is not read more than every ten seconds, or every five for a yard: a house is there for good.)
    let hearing = false, again = false, heardAt = -1e9;
    async function heard(yard = false) {
      if (!here) return; if (hearing) { again = true; return; } hearing = true; const it = turn;
      try {
        await pause(Math.max(heardAt + (yard ? 5000 : 10000) - now(), 900 + Math.random() * 1600)); if (it !== turn) return; heardAt = now(); again = false;       // (not everybody at once)
        const had = lots, r = await D.zone(room.n, true); if (it !== turn || !r || !r.ok || !r.lots) return;
        const n = had && r.lots.filter(l => l.state !== 'free' && (had.find(k => k.lot === l.lot) || {}).state === 'free')[0]; if (n && !dust) { raise(n.lot, () => take(r)); } else take(r);
      } finally { hearing = false; if (again) { again = false; heard(yard); } }          // (said while that answer was on its way, or before I came in here)
    }

    // ---------- is somebody in ----------
    // How far in the house of lot n stands: with the size of its yard (js/hall-village-plan.js, A YARD GROWS).
    const houseIn = n => V.HOUSE.d + (world.yardDeep ? world.yardDeep(n) - V.YARD.d : 0);
    const idOf = l => H.atelierPlan.roomId(l.person.id), off = n => { const k = V.at(V.LOTS[n - 1], 0, houseIn(n)), m = actors.me; return Math.hypot(k.x - m.x, k.z - m.z); };
    const close4 = () => (lots || []).filter(l => l.person && l.state !== 'shut').map(l => ({ l, d: off(l.lot) })).filter(k => k.d < CLOSE).sort((a, b) => a.d - b.d).slice(0, MOST).map(k => idOf(k.l));
    function light() { if (world.setInside && lots) world.setInside(V.LOTS.map(q => { const l = lots.find(k => k.lot === q.n); return !!l && !!l.person && inside.get(idOf(l)) > 0; }), false); }

    // ---------- a lot of my own ----------
    // Whoever stands before the gap of a free one, or in it. (While the button is up a little further counts, too: it would flicker.)
    function at() {
      const m = actors.me, more = up ? 0.2 : 0; let best = 0, least = Infinity;
      for (const l of lots || []) {
        if (l.state !== 'free') continue; const q = V.LOTS[l.lot - 1], dx = m.x - q.x, dz = m.z - q.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw), u = c * dx - s * dz, d = -s * dx - c * dz;
        if (Math.abs(u) > V.YARD.w / 2 + more || d < -1.5 - more || d > V.HOUSE.d + 0.9) continue; const k = Math.abs(u) + Math.abs(d); if (k < least) { least = k; best = l.lot; }
      }
      return best;
    }
    const before1 = (n, d = -0.7) => { const q = V.LOTS[n - 1]; return { ...V.at(q, 0, d), yaw: q.yaw }; };
    const build = button({ cls: 'h-btn', icon: 'home', text: tr('lotHere') }, h.sure(() => settle(up || at()))); build.id = 'hallLot'; build.dataset.slot = 'visit'; build.hidden = true; if (ours && h.row) h.row.prepend(build);
    const wants = () => !!(here && choosing() && !dust && !h.held() && !actors.me.seat && at()) || (!!gift && !dust && gift.wants());
    function offer(rest) {
      const has = !!gift && gift.offer(rest && !dust); up = here && rest && choosing() && !dust && !h.held() && !actors.me.seat ? at() : 0; h.hide(build, !up); return !!up || has;
    }

    let shown = 0, busy = false, el = null, title = null, body = null, fade = 0;       // shown: the lot the card is about
    function settle(n) {
      if (!here || !n || shown || busy || dust || h.anyOpen() || !h.ready()) return;
      if (!me.id) { h.ask('lot', { plot: n }); return; } if (!h.member()) { say(tr('atelierSignupFirst'), 5); return; }
      if (mine || !lots || (lots.find(l => l.lot === n) || {}).state !== 'free') return;
      const pic = make('div', 'halllt-pic'), row = make('div', 'halllt-two'), note = make('p', 'halllt-note'); pic.append(icon('home')); note.append(icon('sprout'), make('span', '', tr('lotForGood')));
      const yes = button({ cls: 'h-btn main', icon: 'home', text: tr('lotYes') }, () => take1(n, yes)); row.append(yes, button({ cls: 'h-btn soft', text: tr('lotNo') }, () => close()));
      open(n, tr('lotAsk'), pic, make('p', 'h-text', tr('lotAskText')), note, row);
    }
    function open(n, name, ...content) {
      if (!el) {
        el = make('section', 'hallp halllt'); const sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'); title = make('h2'); body = make('div', 'hallp-body');
        el.hidden = true; el.tabIndex = -1; el.dataset.kind = 'write'; title.id = 'hallLotTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
        head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); h.mount.append(el);
        let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
      }
      clearTimeout(fade); title.textContent = name; body.replaceChildren(...content); shown = n; el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); h.cover(); dialog(el, { onEscape: close }); sound.play('pop', 0.7);
    }
    function close() { if (!shown) return; shown = 0; el.classList.remove('on'); endDialog(el); fade = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); h.uncover(); }

    async function take1(n, yes) {
      if (busy) return; busy = true; yes.setAttribute('aria-disabled', 'true'); const it = turn, by = me.id, v = here; let r = null;
      try { r = await D.settle(v, n); } catch (e) { console.error('village settle error:', e); } finally { busy = false; yes.removeAttribute('aria-disabled'); }
      if (me.id !== by) return; const why = r && r.ok ? '' : (r && r.reason) || 'error'; if (r && r.mine) mine = r.mine;
      // Gone out by the Back button meanwhile: what has been taken is mine all the same, and said wherever I am.
      if (it !== turn) { if (!why) { h.changed(); say(tr('lotBuilt'), 6); } return; }
      // The card stays: one more press. Perhaps only the answer was lost, though, and the house is there: so that is looked up.
      if (why === 'error' && shown === n) {
        busy = true; yes.setAttribute('aria-disabled', 'true'); await Promise.race([read(), pause(3000)]); busy = false; yes.removeAttribute('aria-disabled'); if (it !== turn) return;
        if (!mine) { toast(tr('lotFailed')); return; }
        const got = mine.village === v && mine.lot === n; close(); say(tr(got ? 'lotBuilt' : 'lotHas'), 7); if (got) told(); return;
      }
      close();
      if (why === 'signin') { setTimeout(() => { if (it === turn && !h.anyOpen()) h.ask('lot', { plot: n }); }, 60); return; }
      if (why) { say(tr({ taken: 'lotTaken', has: 'lotHas' }[why] || 'lotFailed'), 6); read(); return; }
      h.changed(); const fresh = D.zone(room.n, true), to = before1(n, -0.95), m = actors.me;
      await pause(FADE); if (it !== turn) return;
      if (m.seat) actors.stand(); if (Math.hypot(m.x - to.x, m.z - to.z) > 0.35) h.walk(to); else m.face = to.yaw; world.turnTo(to.yaw);
      await pause(reduced() ? 0 : Math.min(2200, 250 + 520 * Math.hypot(m.x - to.x, m.z - to.z))); if (it !== turn) return;
      raise(n, async () => {
        patch(n, { state: 'mine', person: self() });
        const z = await Promise.race([fresh, pause(4000)]); if (it !== turn) return; if (z && z.ok && z.lots && z.lots.some(l => l.state === 'mine')) take(z);
      }, () => {
        if (it !== turn) return; sound.play('gift'); if (!actors.me.walking && !actors.me.petting) actors.gesture(null, 'cheer'); say(tr('lotBuilt'), 7);
        told();
      });
    }
    const told = () => { const net = h.net(); if (net && net.act) net.act({ type: 'fit' }); };      // (whoever is here reads anew who lives where)
    const reduced = () => !!h.reduced;

    // ---- a house comes up ---- in a cloud of dust, with a few sparks: put: at its thickest, done: when it has settled.
    function raise(n, puts, done = () => {}) {
      if (reduced()) { puts(); done(); return; }
      if (dust) { H.dispose(dust.root); dust = null; }
      const T = h.THREE, q = V.LOTS[n - 1], r = H.util.rng(n * 77 + 5), root = new T.Group(), PUFFS = 34, SPARKS = 30, C = new T.Color();
      // (Its light is in the corners, as with the clouds in the sky: a flat colour would look cut out of paper.)
      const ball = new T.IcosahedronGeometry(0.62, 3), pos = ball.attributes.position, tone = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const k = smooth(clamp(0.5 + pos.getY(i) / 1.24 + pos.getX(i) * 0.12, 0, 1)); tone[i * 3] = 0.8 + 0.2 * k; tone[i * 3 + 1] = 0.7 + 0.3 * k; tone[i * 3 + 2] = 0.58 + 0.42 * k; }
      ball.setAttribute('color', new T.BufferAttribute(tone, 3));
      const cloud = new T.InstancedMesh(ball, new T.MeshBasicMaterial({ vertexColors: true }), PUFFS), sparks = new T.InstancedMesh(new T.IcosahedronGeometry(0.055, 0), new T.MeshBasicMaterial(), SPARKS);
      const puffs = Array.from({ length: PUFFS }, (_, i) => { const a = i / PUFFS * 6.283 * 3, w = 0.35 + r() * 0.95, p = V.at(q, Math.cos(a) * w * 1.15, V.HOUSE.d + Math.sin(a) * w), y = 0.25 + (i / PUFFS) * 1.85; cloud.setColorAt(i, C.setHex([0xfffaf0, 0xffefd6, 0xfbe3c4][i % 3])); return { ...p, y, wait: r() * 0.4 + (i / PUFFS) * 0.18, big: 0.85 + r() * 0.55, turn: r() * 6 }; });
      const bits = Array.from({ length: SPARKS }, (_, i) => { const a = r() * 6.283, p = V.at(q, 0, V.HOUSE.d); sparks.setColorAt(i, C.setHex([0xffd34d, 0xff9b82, 0x9bd6a8, 0xffffff, 0xc3abe0][i % 5])); return { ...p, a, out: 1.2 + r() * 1.5, high: 1.3 + r() * 1.3, wait: 0.7 + r() * 0.25 }; });
      cloud.frustumCulled = sparks.frustumCulled = false; root.add(cloud, sparks); world.scene.add(root); dust = { root, cloud, sparks, puffs, bits, t: 0, puts, done, beat: 0, M: new T.Matrix4(), E: new T.Euler(), Q: new T.Quaternion(), P: new T.Vector3(), S: new T.Vector3() }; swirl(0);
    }
    function swirl(dt) {
      const d = dust; d.t += dt; const put1 = (mesh, i, x, y, z, s, a) => mesh.setMatrixAt(i, d.M.compose(d.P.set(x, y, z), d.Q.setFromEuler(d.E.set(a, a * 1.3, 0)), d.S.setScalar(Math.max(0.0001, s))));
      d.puffs.forEach((p, i) => { const k = clamp((d.t - p.wait) / 1.25, 0, 1), s = p.big * (k < 0.3 ? smooth(k / 0.3) : 1 - smooth((k - 0.3) / 0.7)); put1(d.cloud, i, p.x, p.y + k * 0.45, p.z, s, p.turn + d.t); });
      d.bits.forEach((b, i) => { const k = clamp((d.t - b.wait) / 1.0, 0, 1), w = b.out * smooth(Math.min(1, k * 1.5)); put1(d.sparks, i, b.x + Math.cos(b.a) * w, 0.9 + b.high * 4 * k * (1 - k) * 0.7 + (k > 0.5 ? 0 : 0.2 * k), b.z + Math.sin(b.a) * w, k <= 0 || k >= 1 ? 0 : 1.2 - k * 0.7, d.t * 5 + i); });
      d.cloud.instanceMatrix.needsUpdate = d.sparks.instanceMatrix.needsUpdate = true;
      if (d.beat < 4 && d.t > 0.12 + d.beat * 0.17) { d.beat++; sound.play('pop', 0.55 + d.beat * 0.1); }
      if (d.puts && d.t > 0.66) { const go = d.puts; d.puts = null; go(); }
      if (d.t > 2) { const done = d.done; H.dispose(d.root); if (dust === d) dust = null; done(); }
    }

    // ---------- what is said ----------
    // Whoever has an atelier but no house yet hears of it once, on coming out of it.
    function nudge(next, last) {
      if (!on() || mine !== null || !last || last.kind !== 'atelier' || !last.mine || next.kind === 'atelier' || !h.member()) return; const it = turn;
      try { if (localStorage.getItem(TOLD)) return; } catch (e) { return; }
      setTimeout(() => { if (it !== turn || mine !== null || h.anyOpen() || !h.ready()) return; try { localStorage.setItem(TOLD, '1'); } catch (e) { return; } say(tr('lotTell'), 7); }, 1400);
    }
    function hint() {
      if (!here) return null; if (gift && gift.hint()) return gift.hint(); const m = actors.me, shut = (lots || []).find(l => { if (l.state !== 'shut') return false; const k = V.at(V.LOTS[l.lot - 1], 0, houseIn(l.lot) - V.HOUSE.deep / 2); return Math.hypot(k.x - m.x, k.z - m.z) < 1.2; });
      if (shut) return tr('lotShut'); if (lots && choosing() && lots.some(l => l.state === 'free')) return tr(up ? 'lotHintHere' : 'lotHintChoose'); const g = h.garden(); if (mine && mine.village === here && (g.holding || (g.paint && g.paint.full))) return null;
      return vacant() ? tr('lotEmpty') : lots && !lots.some(l => l.state === 'open' || l.state === 'shut') ? tr('lotHintMine') : tr('lotHint');        // (mine is the only house)
    }
    function tap(hit) {
      if (gift && gift.tap(hit)) return true;
      if (!here || (hit.kind !== 'lot' && hit.kind !== 'home')) return false; if (h.held()) return true;
      const i = hit.kind === 'home' ? hit.home.i + 1 : typeof hit.lot === 'object' && hit.lot ? hit.lot.n || hit.lot.lot : hit.lot, l = (lots || []).find(k => k.lot === i), m = actors.me; if (!(i >= 1 && i <= V.PER)) return true;
      if (l && l.state !== 'free') {                          // nobody opens: up to the door, and nothing about why
        const to = before1(i, houseIn(i) - V.HOUSE.deep / 2 - 0.62); h.walk(to, () => { if (!h.anyOpen()) say(tr(l.state === 'shut' ? 'lotShut' : 'hallHintStart'), 4); }); world.turnTo(to.yaw); return true;
      }
      if (l && choosing() && up === i && !m.walking) { settle(i); return true; }
      const to = before1(i); h.walk(to, () => { if (h.anyOpen() || (l && choosing())) return; if (l) say(tr('laneEmpty'), 4); else if (failed) { say(tr('laneFailed'), 5); read(); } }); world.turnTo(to.yaw); return true;
    }
    async function resume(n) {
      if (!on()) return; for (let i = 0; i < 20 && here && !lots; i++) await pause(200); if (!here) return;
      if (mine) { say(tr('lotHas'), 6); return; } if (!lots) { say(tr('laneFailed'), 5); return; }
      if (lots.some(l => l.lot === n && l.state === 'free')) settle(n); else say(tr('lotTaken'), 6);
    }

    function update(dt) {
      if (dust) swirl(Math.min(dt, 0.06)); if (!here || !lots) return; if (gift) gift.update(dt);
      if (!people && H.lanePeople && h.net()) people = H.lanePeople.create({ net: h.net(), ids: close4, near: () => h.ready() && !h.anyOpen(), each: true, onChange: map => { inside = map; light(); } });
      since += dt; if (since < 0.25) return; since = 0; if (people) people.update();
    }
    return {
      load, withRooms, room: roomIn, before, enter, leave, home, front, seek, of: owner => (on() && theirs.get(owner)) || null, settle, resume, gone, heard, repaint, mineYard, tap, wants, offer, hint, update, close: () => { close(); if (gift) gift.close(); }, gift,
      get on() { return on(); }, get here() { return here; }, get isOpen() { return !!shown || (!!gift && gift.isOpen); }, get lots() { return lots; }, get mine() { return mine; },
    };
  }
})(window.Hall);
