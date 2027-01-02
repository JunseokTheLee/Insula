// Hall.yardLife — decorating the yard before one's own house in the ateliers' village (2026-12-27): the button for it, moving
// things about in the yard itself, the colours of the house, its fence and stepping stones, the way in; and what is said to whoever taps a
// thing in somebody's yard. The agreement: js/hall-yard-plan.js. Needs i18n, common.js, auth.js, hall-core.js, hall-viewer.js
// (Hall.ui), hall-atelier-catalog.js, hall-atelier-things*.js (the models), hall-village-plan.js, hall-yard-plan.js, -place.js
// (where things may stand) and -data.js. Styles: the tray is the atelier's (css/hall-atelier-shop.css, .hallas), the rest is
// css/hall-yard.css. Made once by js/hall.js, which also does what is seen of it in the row of buttons.
//
// Hall.yardLife.create({ THREE, stage, mount, world, actors, sound, settings, reduced, row, say, hide, sure, walk, toSeat, anyOpen, cover, uncover,
//                        pushScreen, popScreen, moving, ready, village, garden, fruits, closeShop }) -> yard
//      ready()   nothing else goes on · village(), garden()   Hall.villageLife's and Hall.garden's · fruits(n)   how many I have now
//      closeShop()   the sheet of things to get (Hall.atelierShop.store: it is the atelier's own and among what is open there)
//   yard.on                  yards can be decorated at all
//   yard.wants() -> bool     I am in my own yard: a place in the row is kept for its button
//   yard.offer(may) -> n     the button: 0 or 1
//   yard.start(k)            begin; with k (0…5): to move what grows on that spot of mine, chosen already, wherever in the village I stand
//   yard.enter(room) · yard.leave() · yard.update(dt)   every frame, after the camera has been put where it belongs
//   yard.tap(hit) -> bool    before everybody else's: while arranging every tap is for this
//   yard.arranging · yard.draft   what is shown of my yard meanwhile, or null
//   yard.busy                something moves · yard.hint() -> text | null
//
// ARRANGING works as in the atelier (js/hall-atelier-shop.js, where all of it is explained): `work` is a draft, the yard shows
// it, nothing is sent until "done"; a thing being dragged is out of the yard and hangs in the air as a model of its own, and the
// pad below it is always a place where it fits. Ended from outside (Back, a change of room) what has been done is saved. By
// keyboard: Tab to a thing in the tray, arrows move it, R turns it, Delete puts it away, Escape lets go of it.
//
// THE WAY IN is there to be chosen once the database has said so (Hall.yardData.gates). As long as nobody has chosen, the arch that only I see is
// shown as the chosen one, and "done" makes it so: from then on everybody sees it.
//
// IT GROWS (js/hall-yard-plan.js). As soon as what stands here is as many KINDS of mine as the next size takes, it is saved by itself, while one goes on arranging (ripe,
// growing): nobody waits for it. Only the answer makes the yard larger; without one it stays as it is, and "done" asks again. Nobody has asked for that saving: "cancel"
// puts back what stood there before it (work.base), and the yard keeps its size. What is traded meanwhile cannot be taken back: from there on that is the base.
// Made larger on another device meanwhile, it has things in it that are not known here, and nothing is saved over them: then what stands there now is shown instead
// (theirs), and what has just been put up here is in the box again.
//
// WHAT GROWS here is moved like a thing (js/hall-yard-plan.js, WHAT GROWS CAN BE MOVED, TOO), and so is a spot where nothing does yet: work.spots, null while none has been. work.bed: the spot
// that is chosen (0…5), -1: none; then no thing is. In the hand it is the plant itself (held.bed, held.plant). What is shown of it goes through Hall.garden: respot, lifting. Dropped on a
// free spot of its own size the two change places. Before updates/0148_yard_replant.sql there is nothing of this: moves().
//
// A thing that stands in the atelier or on the village's common ground cannot stand here as well: it is in the tray all the same and says where it is.
//
// TRIED OUT. While things are sold at the shop only (js/hall-shops-plan.js, 5) what is not mine can stand here all the same until "done",
// and goes into the basket then. It is told apart by counting, as in the atelier: js/hall-atelier-shop.js, "TRYING THINGS OUT".
"use strict";
(function (H) {
  H.yardLife = { create };
  const SLIP = { mouse: 4, other: 8 }, AIR = 0.1, FALL = 0.2, NEAR = 26, Q = Math.PI / 2, GRID = 0.25;      // as in js/hall-atelier-shop.js
  const KEPT = 'weavo.yard.draft', TOLD = 'weavo.yard.told', GREW = 'weavo.yard.grows.each', PARTS = ['roof', 'wall', 'door'], FRONT = ['fence', 'steps'], GATE = 'gate', BUILT = [...FRONT, GATE];

  function create(h) {
    const { make, icon, button } = H.ui, { THREE, stage, mount, world, actors, sound, settings, say } = h, V = H.village, Y = H.yard, P = H.yardPlace, D = H.yardData, M = H.atelierThings;
    const { clamp, ease } = H.util, itemOf = window.atelierItem, named = window.atelierItemName, play = (name, gain) => sound.play(name, gain), reduced = !!h.reduced;
    const ours = !!(V && Y && Y.mostOf && P && D && M && D.hasYards && D.hasYards(settings)), on = () => ours && !!world.yard && h.village().on;
    let room = null, turn = 0, busy = false, told = false, work = null, held = null, press = null, owned = new Map(), up = new Map(), given = new Map(), fruits = null, planted = [], lot = null, plantOf = new Map();           // planted: [k], the spots (0…5) where something grows; plantOf: k → that plant
    let shown = 0, eye = null, screen = false, can = false;           // up: key → how many of it stand in my atelier; given: on the village's common ground; shown 0…1: how far the picture has moved over for the tray

    // ==================== where I am ====================
    const mine = () => { const v = h.village(), k = v.mine; return room && k && v.here === k.village && v.lots ? V.LOTS[k.lot - 1] : null; };
    const inside = (q, x, z) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw); return { u: c * dx - s * dz, d: -s * dx - c * dz }; };
    function wants() {
      if (!on() || work || busy || h.garden().pouring || h.garden().carrying) return false;       // (the watering can is no reason: with a full one it is in my hand by itself as soon as I come here)
      const q = mine(); if (!q) return false;
      const k = inside(q, actors.me.x, actors.me.z), more = go.hidden ? 0 : 0.25;
      return Math.abs(k.u) < V.YARD.w / 2 + more && k.d > -0.15 - more && k.d < deep() + more;
    }
    // How far back mine reaches, as far as anybody has said.
    const deep = () => V.deep(work ? work.size : sizeNow());
    function sizeNow() { const v = h.village(), k = v.mine, l = k && (v.lots || []).find(q => q.lot === k.lot); return (l && l.yard && l.yard.size) || 0; }
    const go = button({ cls: 'h-btn', icon: 'yard', text: tr('yardFit') }, h.sure(() => { start(); })); go.id = 'hallYard'; go.dataset.slot = 'fit'; go.hidden = true; if (ours && h.row) h.row.append(go);
    function offer(may) {
      const is = !!may && wants(); h.hide(go, !is); if (!is) return 0;
      // The very first time it is said in words as well, once on this browser.
      if (!told) {
        told = true; let had = false;
        try { had = !!localStorage.getItem(TOLD); localStorage.setItem(TOLD, '1'); } catch (e) { /* once per visit, then */ }
        if (!had) say(tr('yardTell'), 7);
      }
      return 1;
    }
    function enter(next) { leave(); room = ours && next.village ? next : null; }       // (a lot may be chosen only when I am here)
    function leave() {
      if (work) finish(); if (sheetOpen()) closeSheet();
      if (shown) { shown = 0; world.camera.clearViewOffset(); }
      if (!room) return; room = null; turn++; busy = false; h.hide(go, true);
    }

    // ==================== what I have ====================
    const counts = list => list.reduce((n, t) => n.set(t.key, (n.get(t.key) || 0) + 1), new Map());
    const placed = key => (work ? work.things.reduce((n, t) => n + (t.key === key), 0) : 0), left = key => (owned.get(key) || 0) - (up.get(key) || 0) - (given.get(key) || 0) - placed(key);
    // Not what has been given to me (js/hall-atelier-data.js).
    const mayGo = key => (H.atelierData.sellable ? H.atelierData.sellable(key, owned.get(key)) : owned.get(key) || 0) > 0;
    const sign = w => JSON.stringify([w.things.map(t => [t.key, t.u, t.d, t.yaw]), [...PARTS, ...BUILT].map(k => w.house[k] || null), ...[w.spots && V.cleanSpots ? V.cleanSpots(w.spots, w.size) : null].filter(Boolean)]);
    const ways = () => !!(D.gates && D.gates()), free = key => (Y.WAYS || []).some(w => w[0] === key), mineStill = key => free(key) || !!owned.get(key);
    // What is sent: what is shown as chosen is.
    const meant = w => ({ things: w.things, house: ways() && !w.house.gate ? { ...w.house, gate: 'arch' } : w.house, size: w.size, spots: w.spots });
    // (loose: what has been sent may have arrived although no answer has; growing: it is on its way)
    const draft = (things = work.things) => ({ things, house: work.house, size: work.size, spots: work.spots }), changed = () => !!work && (!!work.growing || work.loose || sign(work) !== work.was);
    const paint = things => { if (!world.yard) return; world.yard.show(draft(things)); if (moves()) { h.garden().respot(lot.n, work.spots); spare(); } };
    const riders = i => (P.riders ? P.riders(draft(), i) : []), moved = (i, t) => (P.move ? P.move(draft(), i, t) : work.things.map((o, n) => (n === i ? t : o)));
    const lift = (i, things = work.things) => P.lift(draft(things), i);
    // Of my things only those that are really there: what stands in the atelier is not.
    const here = key => Math.max(0, (owned.get(key) || 0) - (up.get(key) || 0) - (given.get(key) || 0));       // so many of it can be in this yard
    function keepOwn(things, more = null) { const n = new Map(); return things.filter(t => { n.set(t.key, (n.get(t.key) || 0) + 1); return n.get(t.key) <= here(t.key) + ((more && more.get(t.key)) || 0); }); }
    // ---- trying things out ----
    const T = H.tryOuts, tries = () => !!T && T.on(settings), beyond = (things, i) => tries() && things.slice(0, i + 1).filter(t => t.key === things[i].key).length > here(things[i].key);
    // key → so many of it are here that are not mine; null while there is none of this.
    function trial(w) { if (!tries()) return null; const n = new Map(); w.things.forEach((t, i) => { if (beyond(w.things, i)) n.set(t.key, (n.get(t.key) || 0) + 1); }); for (const k of BUILT) if (w.house[k] && !mineStill(w.house[k])) n.set(w.house[k], 1); return n; }
    // The draft without them, and that is what is sent: what stood on one of them comes down beside it.
    function real(w) {
      if (!tries()) return w; let things = w.things; const house = { ...w.house }; for (const k of BUILT) if (house[k] && !mineStill(house[k])) house[k] = w.own[k] || null;
      for (;;) { const i = things.findLastIndex((_, n) => beyond(things, n)); if (i < 0) return { things, house, size: w.size, spots: w.spots }; things = without(things, i, house); }
    }
    function without(things, i, house = work.house) {
      const kids = (P.riders ? P.riders({ things, house, size: work.size, spots: work.spots }, i) : []).map(n => things[n]); let list = things.filter((_, n) => n !== i);
      for (const k of kids) { const n = list.indexOf(k), to = P.spot({ things: list, house, size: work.size, spots: work.spots }, n, k, planted); list = to ? list.map((t, j) => (j === n ? to : t)) : list.filter(t => t !== k); }
      return list;
    }
    function mayTry(key) { const i = itemOf(key); if (!work || !tries() || !i || !(i.price > 0) || i.made) return false; return BUILT.includes(i.kind) ? !owned.get(key) && (i.kind !== GATE || ways()) : Y.may(key) && (up.get(key) || 0) + (given.get(key) || 0) + placed(key) < H.atelierPlan.SAME; }
    function learn(r) { owned = new Map(r.owned || []); up = counts((r.state && r.state.things) || []); given = H.commonsData && H.commonsData.has(settings) ? H.commonsData.counts() : new Map(); if (r.fruits != null) { fruits = r.fruits; if (h.fruits) h.fruits(fruits); } }

    // ==================== begin and end ====================
    // k: to move what grows on that spot (or a free one), from its card (js/hall-garden.js). Then I need not stand in the yard.
    async function start(k = -1) {
      if (busy || work || !(k >= 0 ? on() && mine() && !h.garden().pouring : wants()) || h.anyOpen() || h.moving() || !h.ready()) return;
      busy = true; const it = turn, by = me.id, slow = setTimeout(() => say(tr('yardWait'), 5), 400); let r = null, a = null;
      try { [r, a] = await Promise.all([D.mine(true), H.atelierData.mine()]); } catch (e) { console.error('hall yard error:', e); } finally { clearTimeout(slow); if (it === turn) busy = false; }
      if (it !== turn || by !== me.id || h.moving() || h.anyOpen() || !mine()) return;
      if (!r || !r.ok || !a || !a.ok) { say(tr('yardFailed'), 5); return; }
      learn(a); begin(r.yard, moves() ? k : -1);
    }
    function begin(yard, k1 = -1) {
      const s = Y.clean(yard), k = h.village().mine, m = actors.me; lot = V.LOTS[k.lot - 1]; can = !!h.garden().holding; if (h.garden().putDown) h.garden().putDown();
      plantOf = new Map((h.garden().plants || []).map(p => [p.plot - V.PLOT0 - (k.lot - 1) * V.EACH - 1, p]).filter(([n]) => n >= 0 && n < V.EACH)); planted = [...plantOf.keys()];
      work = { things: s.things, house: s.house, size: s.size, spots: s.spots || null, bed: -1, was: sign(s), kept: s, base: s, growing: null, loose: false, auto: false, due: true, alone: false, sel: -1, tab: 'things', saving: false, by: me.id, own: { ...s.house } };         // own: the last fence, steps and way in of mine that were chosen
      const old = recall(); if (old) Object.assign(work, old); if (old || k1 >= 0 || !howItGrows()) say(old ? tr('atelierResumed') : k1 >= 0 ? tr('yardHintPlant') : hint(), 4);
      actors.stop(); if (m.seat) actors.stand(); stage.classList.add('arranging'); hud.el.inert = false; hud.el.classList.add('on'); quiet(false); measure(); select(-1); fill(); tell(); paint(); h.hide(go, true); aside(true); play('pop'); hud.kinds[0].focus({ preventScroll: true });
      screen = true; h.pushScreen(() => { screen = false; if (work) finish(); });
      // My doll waits in the gap of the fence, where nothing can be put, and looks on.
      const to = { ...V.at(lot, 0, -0.55), yaw: lot.yaw }; setTimeout(() => { if (work && !m.seat && !m.hop) h.walk(to); }, 120);
      look(); if (k1 >= 0) choose(k1);
    }
    // What cannot be seen while I arrange cannot be reached with the keyboard either.
    let away = [];
    function aside(is) {
      for (const e of away) e.inert = false;
      away = is ? [...stage.querySelectorAll('.hall-top,.hall-stick,.hall-can,.hall-acts,.hallg-purse,.hallf')].filter(e => !e.inert) : []; for (const e of away) e.inert = true;
    }
    // From above; how much of the screen the tray covers, below or at the right.
    function look() { const { w, h: tall, side, room: r } = size; world.yard.look(true, side || !tall ? 0 : r / tall, side && w ? r / w : 0); }
    function quiet(is) { hud.el.classList.toggle('saving', is); if (is) hud.done.setAttribute('aria-disabled', 'true'); else hud.done.removeAttribute('aria-disabled'); hud.word.textContent = tr(is ? 'atelierArrangeSaving' : 'atelierArrangeDone'); }
    function end() {
      if (sheetOpen()) closeSheet(); drop(true); if (held) unhold(); const again = can && !h.moving() && work.by === me.id; can = false;
      work = null; press = null; hidePad(); if (T) marks(); if (moves() && world.showPlots) world.showPlots(false); plantOf = new Map(); hud.el.classList.remove('on', 'chosen', 'moving', 'over'); hud.el.inert = true; stage.classList.remove('arranging'); delete stage.dataset.yard; aside(false);
      if (document.activeElement && hud.el.contains(document.activeElement)) document.activeElement.blur();
      if (world.yard) { world.yard.look(false); if (world.yard.airy) world.yard.airy(false); }
      if (screen) { screen = false; h.popScreen(); }
      if (again && h.garden().takeUp) h.garden().takeUp();            // the can I had to put away for it
    }
    const refresh = (w = null) => { if (w && w.auto) saved(w.kept); else h.village().repaint(); };       // (what has been saved by itself is known to nobody yet)
    async function send(w) { try { return await D.save(w); } catch (e) { console.error('hall yard save error:', e); return { ok: false, reason: 'error' }; } }
    // Kept with the lots I know, and told to whoever is here.
    function saved(yard) { h.village().mineYard(Y.clean(yard)); }
    const elsewhere = (w, r) => !r.ok && r.reason === 'place' && !!r.yard && (r.yard.size || 0) > w.size;
    function theirs(w, r) {
      if (!elsewhere(w, r)) return false; const y = Y.clean(r.yard); settle(); select(-1); saved(y); forget();
      // (the database has just said that all of it is mine: what has been got over there is not known here yet)
      const n = new Map(); for (const t of y.things) n.set(t.key, (n.get(t.key) || 0) + 1); for (const k of BUILT) if (y.house[k]) n.set(y.house[k], 1); for (const [k, v] of n) owned.set(k, Math.max(owned.get(k) || 0, v + (BUILT.includes((itemOf(k) || {}).kind) ? 0 : (up.get(k) || 0) + (given.get(k) || 0))));
      Object.assign(w, { things: y.things, house: y.house, own: { ...y.house }, size: y.size, spots: y.spots || null, was: sign(y), kept: y, base: y, auto: false, loose: false, due: false, anew: (w.anew || 0) + 1 });
      paint(); fill(); look(); tell(false); toast(tr('yardElsewhere')); return true;
    }
    // What was to be saved on the way out has not been: then it is as it was saved last.
    const lost = w => { if (w.auto) saved(w.kept); else h.village().mineYard(null); };
    const larger = (w, yard) => { const was = w.size; w.size = Math.max(was, (yard && yard.size) || 0); return w.size > was; };       // (it never shrinks)
    // Saved in the middle of it, for something to be traded that has just been put away. "Cancel" takes back what comes after.
    async function keepNow() {
      const w = work, by = me.id; if (!w || w.saving) return false; const left1 = real(w), sent = meant(left1); w.saving = true; const r = await send(sent); w.saving = false;
      if (by !== me.id) return false; if (!r.ok) { if (work === w) theirs(w, r); return false; } const y = Y.clean(r.yard || sent); saved(y); if (work !== w) return true;
      w.kept = w.base = y; w.was = sign(left1); w.auto = w.loose = false; forget(); if (larger(w, y)) grown(); else paint(); return true;
    }
    // So many things of mine stand here now that the yard becomes larger: saved on the side, and nobody is kept from going on.
    const own1 = w => w.things.filter((_, i) => !beyond(w.things, i)), grows = () => !!(Y.worth && D.grows && D.grows()), each = () => !!(D.each && D.each()), ahead = w => (grows() ? Y.next({ things: own1(w), size: w.size }, each()) : null);
    // (alone: it has been refused for another reason. Then it is not tried again by itself: "done" says what is the matter.)
    function ripe() {
      const w = work; if (!w || !w.due || w.alone || w.growing || w.saving || held || press || sheetOpen()) return; w.due = false; const to = ahead(w); if (!to || to.left > 0) return;
      const sent = real(w), by = me.id; if (Y.sizeFor(Y.worth(sent.things, each())) <= w.size) return; w.growing = grow(w, sent, by).finally(() => { w.growing = null; if (work === w) tell(false); }); tell(false);
    }
    async function grow(w, sent, by) {
      const r = await send(sent); if (by !== me.id) return; if (!r.ok && !r.yard) w.loose = true; if (work !== w) return;       // (ended meanwhile: whatever has ended it has sent what it is to be)
      if (r.ok) { const y = Y.clean(r.yard || sent); w.kept = y; w.was = sign(sent); w.auto = true; w.loose = false; keep(); }
      else if (r.yard) { if (w.saving || theirs(w, r)) return; w.alone = true; }       // (saving: what is sent after it is refused as well, and sees to it)
      if (larger(w, r.yard)) grown();
    }
    // It reaches further back now. Nothing is taken out of anybody's hand for it.
    function grown() { paint(held ? work.things.filter((_, n) => !held.group.includes(n)) : work.things); look(); tell(); play('gift', 0.7); say(tr('yardGrown'), 6); if (!actors.me.walking && !actors.me.seat) actors.gesture(null, 'cheer'); }
    // Once in this browser: what makes it grow, and what does not.
    function howItGrows() { if (!ahead(work) || !each()) return false; try { if (localStorage.getItem(GREW)) return false; localStorage.setItem(GREW, '1'); } catch (e) { if (howItGrows.said) return false; } howItGrows.said = true; say(tr('yardGrowTell'), 10); return true; }
    // Ended from outside. What has been done is saved on the way out; should that fail, the draft is still there next time.
    function finish() {
      settle(); if (work.by !== me.id) { end(); return; } if (!changed()) { const w0 = work; forget(); end(); refresh(w0); return; }       // (signed in as somebody else meanwhile: this is not their yard)
      const w1 = work, left1 = real(work), w = meant(left1), it = turn, by = me.id, had = trial(work), same = !!had && !work.growing && !work.loose && sign(left1) === work.was; if (same) forget(); else keep(); end(); if (had) T.keep(had, say); if (same) { refresh(w1); return; } busy = true; h.village().mineYard(w, true);
      send(w).then(r => {
        if (it === turn) busy = false; if (by !== me.id) return;
        if (r.ok) { forget(); saved(r.yard || w); if (it === turn && r.yard && r.yard.size > w.size) say(tr('yardGrown'), 6); } else if (elsewhere(w, r)) { forget(); saved(r.yard); toast(tr('yardElsewhere')); } else { lost(w1); toast(tr('yardLost')); }
      });
    }
    function cancel() {
      if (!work || work.saving) return; const w = work, it = turn, by = me.id, back = (w.auto || w.growing || w.loose) && by === w.by ? { ...w.base, size: w.size } : null; forget(); end(); play('pop', 0.7); if (!back) { refresh(); return; }
      // What has been saved by itself meanwhile is taken back as well.
      busy = true; h.village().mineYard(back, true); send(back).then(r => { if (it === turn) busy = false; if (by !== me.id) return; if (r.ok || elsewhere(back, r)) saved(r.yard || back); else lost(w); });
    }
    async function done(asked = false) {
      if (!work || work.saving) return; settle(); const w = work; if (!changed() && (!ways() || w.house.gate)) { forget(); end(); refresh(w); play('pop'); if (w.auto) say(tr('yardSaved'), 5); return; }
      // Some of it is not mine yet: now, for fruits, or done without (js/hall-atelier-shop.js, bill).
      const had0 = asked !== true && canGet() && trial(w); if (had0 && had0.size && !sheetOpen()) { openSheet({ bill: { had: () => (work === w ? trial(w) : null), done } }); if (sheetOpen()) return; }
      const by = me.id, left1 = real(w), sent = meant(left1), had = trial(w), tell2 = ms => { if (had && had.size) setTimeout(() => T.keep(had, say), ms); };
      if (had && !w.growing && !w.loose && sign(left1) === w.was && (!ways() || left1.house.gate)) { forget(); end(); refresh(w); play('pop'); tell2(0); return; }
      select(-1); w.saving = true; quiet(true); const r = await send(sent); w.saving = false;
      if (by !== me.id) return; if (r.ok) { forget(); tell2(160); }
      if (work !== w) { if (r.ok) saved(r.yard || sent); return; }
      quiet(false);
      if (r.ok) { const more = !!r.yard && r.yard.size > w.size; end(); play('gift', 0.6); saved(r.yard || sent); say(tr(more ? 'yardGrown' : 'yardSaved'), more ? 6 : 5); if (!actors.me.walking && !actors.me.seat) actors.gesture(null, 'cheer'); return; }
      if (theirs(w, r)) return; if (r.yard && larger(w, r.yard)) { paint(); look(); tell(false); }
      toast(tr(r.reason === 'missing' ? 'atelierArrangeMissing' : 'atelierArrangeFailed')); if (r.reason === 'missing') recount();
    }
    // Something here is not mine as far as the database knows, or has been put up in the atelier meanwhile, on another device.
    async function recount() {
      const w = work, had = trial(w); let r = null, q = null; try { [r, q] = await Promise.all([H.atelierData.mine(), D.mine(true)]); } catch (e) { console.error('hall yard error:', e); }
      if (!r || !r.ok || work !== w) return;
      learn(r); settle(); if (q && q.ok && larger(w, q.yard)) look(); w.things = keepOwn(w.things, had); for (const k of BUILT) if (w.house[k] && !mineStill(w.house[k]) && !(had && had.has(w.house[k]))) w.house = { ...w.house, [k]: null };
      select(-1); paint(); fill(); tell();
    }
    // A page that is thrown away in the middle of it finds the draft again.
    const session = f => { try { return f(sessionStorage); } catch (e) { return null; } };
    function keep() { if (changed()) session(s => s.setItem(KEPT, JSON.stringify({ me: work.by, was: work.was, things: work.things, house: work.house, spots: work.spots, ...(tries() && { tried: [...trial(work)] }) }))); }
    function forget() { session(s => s.removeItem(KEPT)); }
    function recall() {
      const d = session(s => JSON.parse(s.getItem(KEPT) || 'null')); if (!d || d.me !== (me.id || '') || d.was !== work.was) return null;
      const had = tries() ? new Map(Array.isArray(d.tried) ? d.tried : []) : null, c = Y.clean({ ...d, size: work.size }), mine1 = keepOwn(c.things, had), house = { ...c.house }, own = { ...work.own };
      for (const k of BUILT) if (house[k] && !mineStill(house[k])) { if (!(had && had.has(house[k]))) house[k] = null; } else own[k] = house[k];
      // (something may have been planted since)
      const spots = moves() && V.cleanSpots ? V.cleanSpots(c.spots, work.size) : work.spots; return { things: mine1.filter((t, i) => P.fits({ things: mine1, house, size: work.size, spots }, i, t, planted)), house, own, spots };
    }
    if (ours) { addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (press) letGo(); keep(); } }); }

    // ==================== the tray and the buttons ====================
    const hud = (() => {
      const el = make('section', 'hallas hallyd'), top = make('div', 'hallas-top'), pill = make('div', 'hallas-pill'), count = make('strong'), more = make('span'), tray = make('div', 'hallas-tray'), tabs = make('div', 'hallas-tabs'), list = make('div', 'hallas-list'), tools = make('div', 'hallas-tools'), name = make('span', 'hallas-name'), live = make('p', 'hallu-sr');
      el.inert = true; el.setAttribute('aria-label', tr('yardFit')); pill.setAttribute('role', 'status'); live.setAttribute('role', 'status'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', tr('atelierTray')); tools.setAttribute('role', 'group');
      const no = button({ cls: 'h-btn small', text: tr('atelierArrangeCancel') }, cancel), yes = button({ cls: 'h-btn main small', icon: 'check', text: tr('atelierArrangeDone') }, done);
      const round = button({ cls: 'h-btn small blue', icon: 'turn', text: tr('atelierArrangeTurn') }, () => turnIt()), away = button({ cls: 'h-btn small pink', icon: 'box', text: tr('atelierArrangeAway') }, () => putAway()), swap = button({ cls: 'h-btn small', icon: 'fruit', text: tr('atelierSell') }, () => sellThis()), buy = button({ cls: 'h-btn small main', icon: 'fruit', text: '' }, () => { const t = work && work.things[work.sel]; if (!t || work.saving) return; play('pop'); openSheet({ key: t.key, tried: true }); }); buy.hidden = true;
      const kinds = [['things', 'yardTabThings', 'box'], ['colours', 'yardTabColours', 'palette'], ['front', 'yardTabFront', 'yard'], [GATE, 'yardTabGate', 'gate']].map(([id, word1, pic]) => {
        const b = button({ cls: 'h-tab', icon: pic, text: tr(word1) }, () => { if (!work || work.saving || work.tab === id) return; settle(); if (id !== 'things') select(-1); work.tab = id; play('pop', 0.6); fill(); list.scrollTo(0, 0); reveal(BUILT); say(hint(), 3); });
        b.dataset.tab = id; return b;
      });
      pill.append(count, more); top.append(no, pill, yes); tabs.append(...kinds); tools.append(name, round, away, swap, buy); tray.append(tabs, list); el.append(top, tools, tray, live); if (ours) mount.append(el);
      return { el, top, count, more, tray, list, tools, name, round, away, swap, buy, kinds, live, done: yes, word: yes.lastElementChild };
    })();
    let size = { w: 0, h: 0, side: false, room: 0, top: 0 };
    function measure() { const w = stage.clientWidth, t = hud.tray, tall = stage.clientHeight, side = w > tall; size = { w, h: tall, side, room: side ? t.offsetWidth : t.offsetHeight, top: hud.top.offsetHeight + hud.top.offsetTop }; }
    if (ours) addEventListener('resize', () => { if (work || shown) { measure(); if (work) look(); } });

    function tile(key, { n = 0, label = '', pressed = null } = {}, press1) {
      const b = button({ cls: 'h-tile', text: named(key), label: [named(key), label].filter(Boolean).join(', ') }, press1); b.dataset.key = key; b.prepend(window.atelierItemPic(key, 66));
      if (n > 1) b.append(make('span', 'h-badge', `×${n}`)); if (pressed !== null) b.setAttribute('aria-pressed', String(pressed)); return b;
    }
    const word = text => make('p', 'hallyd-word', text), canGet = () => !!(H.atelierShop && H.atelierShop.store);
    function fill() {
      if (!work) return;
      const { list } = hud; hud.kinds.find(b => b.dataset.tab === GATE).hidden = !ways(); hud.el.classList.toggle('four', ways()); const focus = list.contains(document.activeElement) ? document.activeElement.dataset.at || document.activeElement.dataset.key : null, at = [list.scrollLeft, list.scrollTop];
      for (const b of hud.kinds) b.setAttribute('aria-pressed', String(b.dataset.tab === work.tab)); list.dataset.tab = stage.dataset.yard = work.tab;
      list.replaceChildren(...(work.tab === 'things' ? things() : work.tab === 'colours' ? colours() : work.tab === GATE ? gates() : front())); list.scrollTo(...at);
      if (focus) { const b = list.querySelector(`[data-at="${focus}"],[data-key="${focus}"]`) || list.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    }
    function things() {
      const out = [], keys = [...owned.keys()].reverse().filter(k => Y.may(k) && owned.get(k) > 0), box = keys.filter(k => left(k) > 0), away = keys.filter(k => left(k) <= 0 && (up.get(k) || 0) + (given.get(k) || 0) > 0).sort((a, b) => !!given.get(a) - !!given.get(b));
      if (canGet()) { const more = button({ cls: 'h-tile hallas-more', text: tr('atelierTrayMore') }, () => { play('pop'); openSheet({}); }); more.prepend(icon('plus')); more.dataset.key = 'more'; out.push(more); }
      out.push(...trade());
      for (const k of box) out.push(tile(k, { n: left(k), label: left(k) > 1 ? tr('atelierShopHave', { n: left(k) }) : '' }, () => put(k)));
      if (!box.length && !work.things.length && !away.length) out.push(make('p', 'hallas-none', tr('yardNothing')));
      if (work.things.length) {
        out.push(word(tr('yardUp')));
        work.things.forEach((t, i) => { const b = tile(t.key, { pressed: i === work.sel }, () => { play('pop', 0.6); settle(); select(i === work.sel ? -1 : i); }); b.dataset.at = `at${i}`; if (beyond(work.things, i)) T.mark(b); out.push(b); });
      }
      // What grows here, and the places where nothing does yet: they can be moved as well.
      if (moves()) { out.push(word(tr('yardPlants'))); for (const k of [...planted, ...SPOT.filter(n => !planted.includes(n))]) out.push(bedTile(k)); }
      if (away.length) {
        let last = '';
        for (const k of away) { const at = given.get(k) ? 'commonsUp' : 'yardUpstairs'; if (at !== last) out.push(word(tr(last = at))); const b = tile(k, { label: tr(at) }, () => { play('pop', 0.4); say(tr(at === 'commonsUp' ? 'commonsUpHow' : 'yardUpstairsHow', { name: named(k) }), 6); }); b.classList.add('hallyd-off'); out.push(b); }
      }
      return out;
    }
    const SPOT = V ? V.SPOTS.map((_, k) => k) : [], bedName = k => (plantOf.has(k) ? H.gardenUi.words.what(plantOf.get(k)) : tr('yardSpot_' + V.SPOTS[k][0]));
    function bedTile(k) {
      const p = plantOf.get(k), b = button({ cls: 'h-tile hallyd-bed', text: bedName(k) }, () => { play('pop', 0.6); settle(); if (k === work.bed) select(-1); else choose(k); });
      b.prepend(p ? H.gardenUi.draw.emblem(p) : icon('sprout')); if (!p) b.classList.add('free'); b.dataset.at = `bed${k}`; b.setAttribute('aria-pressed', String(k === work.bed)); return b;
    }
    // The way to give things back for half their price. (There with everything put up as well: the sheet says then what to do.)
    function trade(kinds = null) {
      if (!canGet() || !window.ATELIER_ITEMS.some(i => i.price && (kinds ? kinds.includes(i.kind) && owned.get(i.key) > 0 : Y.may(i.key) && owned.get(i.key) > (up.get(i.key) || 0) + (given.get(i.key) || 0) && mayGo(i.key)))) return [];
      const b = button({ cls: 'h-tile hallas-trade', text: tr('atelierSell') }, () => { play('pop'); openSheet(dealing()); }); b.prepend(icon('fruit')); b.dataset.key = 'trade'; return [b];
    }
    // Also what stands here: it is taken away for it, and the yard saved. at: this one of several.
    function dealing(at = -1) {
      const none = { things: [], house: {} }, built = key => BUILT.find(k => work.house[k] === key), take = key => {
        const w = work, k = w && built(key); if (!w || w.saving) return null; const { things: had, house } = w, i = had[at] && had[at].key === key ? at : had.findLastIndex(t => t.key === key);
        if (k) dress({ [k]: null }); else if (i >= 0) putAway(i); else return null; const { anew } = w;
        return () => { if (work !== w || w.anew !== anew) return; w.things = had; w.house = house; paint(); fill(); tell(); };
      };
      return { sell: true, used: k => used(work || none, true).get(k), saved: k => used(work ? work.kept : none, true).get(k), save: keepNow, placed: k => (work ? placed(k) + Number(!!built(k)) : 0), take, standing: tr('yardSellPlaced') };
    }
    function sellThis() { const i = work ? work.sel : -1, t = work && work.things[i]; if (!t || work.saving) return; play('pop'); openSheet({ ...dealing(i), part: t.key }); }
    const plainOf = (word1, pic, press1) => { const b = button({ cls: 'h-tile hallyd-first', text: word1 }, press1); b.prepend(icon(pic)); return b; };
    function colours() {
      const now = work.house, ko = window.CURRENT_LANG === 'ko', plain = plainOf(tr('yardFirstLook'), 'home', () => { if (!work.saving) dress({ roof: null, wall: null, door: null }); }); plain.dataset.key = 'first'; plain.setAttribute('aria-pressed', String(!PARTS.some(p => now[p])));
      return [plain, ...PARTS.map(part => {
        const box = make('div', 'hallyd-paint'), dots = make('div', 'hallyd-dots'), title = make('strong', '', tr({ roof: 'yardRoof', wall: 'yardWall', door: 'yardDoor' }[part])); title.id = `hallyd-${part}`; dots.setAttribute('role', 'group'); dots.setAttribute('aria-labelledby', title.id);
        for (const [key, colour, nameKo, nameEn] of Y.COLOURS[part]) {
          const b = button({ cls: 'hallyd-dot', label: ko ? nameKo : nameEn }, () => { if (!work.saving) dress({ [part]: work.house[part] === key ? null : key }); });
          b.style.setProperty('--dot', `#${colour.toString(16).padStart(6, '0')}`); b.dataset.key = `${part} ${key}`; b.title = ko ? nameKo : nameEn; b.setAttribute('aria-pressed', String(now[part] === key)); b.append(icon('check')); dots.append(b);
        }
        box.append(title, dots); return box;
      })];
    }
    function front() {
      const out = trade(FRONT);
      for (const kind of FRONT) {
        const plain = plainOf(tr(kind === 'fence' ? 'yardPlainFence' : 'yardPlainSteps'), kind === 'fence' ? 'yard' : 'walk', () => { if (!work.saving) dress({ [kind]: null }); }); plain.dataset.key = `plain ${kind}`; plain.setAttribute('aria-pressed', String(!work.house[kind]));
        out.push(word(tr(kind === 'fence' ? 'yardFence' : 'yardSteps')), plain);
        out.push(...choices(kind));
      }
      return out;
    }
    // All there are of a kind of which one has one of each: those that are not mine yet say what they cost, and open their card.
    function choices(kind) {
      const out = [];
      for (const i of window.ATELIER_ITEMS.filter(k => k.kind === kind)) {
        const have = (owned.get(i.key) || 0) > 0; if (!have && !canGet()) continue;
        const b = tile(i.key, { label: have ? '' : tr('atelierShopFruits', { n: i.price }), pressed: work.house[kind] === i.key }, () => { if (work.saving) return; if (owned.get(i.key)) dress({ [kind]: i.key }); else { play('pop'); openSheet({ key: i.key, tried: tries() && work.house[kind] === i.key }); } });
        if (!have) { const cost = make('span', 'hallas-cost'); cost.append(icon('fruit'), make('b', '', String(i.price))); if (fruits != null && i.price > fruits) cost.classList.add('dear'); b.append(cost); b.classList.add('hallyd-get'); if (tries() && work.house[kind] === i.key) T.mark(b); }
        out.push(b);
      }
      return out;
    }
    function gates() {
      const now = work.house.gate || 'arch', ko = window.CURRENT_LANG === 'ko';
      return [...trade([GATE]), ...Y.WAYS.map(([key, nameKo, nameEn]) => { const b = plainOf(ko ? nameKo : nameEn, key === 'none' ? 'nogate' : 'gate', () => { if (!work.saving) dress({ gate: key }); }); b.dataset.key = key; b.setAttribute('aria-pressed', String(now === key)); return b; }), ...choices(GATE)];
    }
    function dress(more) { settle(); work.house = { ...work.house, ...more }; for (const k of BUILT) if (k in more && (!more[k] || mineStill(more[k]))) work.own = { ...work.own, [k]: more[k] }; paint(); play('pop'); fill(); reveal(Object.keys(more)); }
    // What has been chosen is to be seen in the tray.
    function reveal(kinds) { if (work.tab !== 'front' && work.tab !== GATE) return; kinds = kinds.filter(k => (k === GATE) === (work.tab === GATE)); const key = kinds.map(k => work.house[k]).find(Boolean), b = key && hud.list.querySelector(`[data-key="${key}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    // due: something is different, and it may be enough for a larger yard.
    function tell(due = true) {
      const w = work, most = w ? Y.mostOf(w.size) : 0, to = w && ahead(w); if (w) { if (due) w.due = true; hud.count.textContent = tr('yardCount', { n: w.things.length, most }); }
      hud.more.textContent = !to ? '' : to.left ? tr(to.left === 1 ? 'yardGrowOne' : 'yardGrowMore', { n: to.left }) : w.growing ? '' : tr('yardGrowReady'); hud.el.classList.toggle('full', !!w && w.things.length >= most);
    }
    function select(i) {
      if (!work) return; work.sel = i; work.bed = -1; for (const b of [hud.round, hud.away]) b.hidden = false; const t = work.things[i]; if (world.yard.airy) world.yard.airy(!!t); hud.el.classList.toggle('chosen', !!t); hud.tools.inert = !t;
      hud.tools.classList.toggle('tried', !!t && beyond(work.things, i)); hud.buy.hidden = !t || !canGet() || !beyond(work.things, i); if (!hud.buy.hidden) hud.buy.lastElementChild.textContent = tr('furnBuyFor', { n: itemOf(t.key).price }); if (t) { hud.swap.hidden = !canGet() || beyond(work.things, i) || !itemOf(t.key).price || !mayGo(t.key); hud.name.textContent = named(t.key); hud.tools.setAttribute('aria-label', named(t.key)); showPad(t, itemOf(t.key), lift(i)); } else hidePad();
      if (work.tab === 'things') hud.list.querySelectorAll('[data-at]').forEach(b => { const is = b.dataset.at === `at${i}`; b.setAttribute('aria-pressed', String(is)); if (is) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    }
    // A plant, or a place for one, instead of a thing: it can be moved, and nothing else.
    function choose(k) {
      select(-1); if (!work || !moves() || !V.SPOTS[k]) return; if (work.tab !== 'things') { work.tab = 'things'; fill(); } work.bed = k; if (world.yard.airy) world.yard.airy(true); hud.el.classList.add('chosen'); hud.tools.inert = false;
      for (const b of [hud.round, hud.away, hud.swap, hud.buy]) b.hidden = true; hud.name.textContent = bedName(k); hud.tools.setAttribute('aria-label', bedName(k)); ringPad(bedAt(k), k);
      hud.list.querySelectorAll('[data-at]').forEach(b => { const is = b.dataset.at === `bed${k}`; b.setAttribute('aria-pressed', String(is)); if (is) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    }
    const again1 = () => { if (!work) return; if (work.bed >= 0) choose(work.bed); else if (work.sel >= 0) select(work.sel); };

    // ==================== what grows here ====================
    const moves = () => !!(P && P.bed && D && D.replants && D.replants() && h.garden().respot && H.gardenUi && H.gardenUi.draw);
    const bedAt = (k, list = work.spots) => { const s = V.spotsOf(list)[k]; return { u: s[1], d: s[2] }; };
    // The places where nothing grows show themselves as they do for planting; not the one that is in my hand.
    function spare() { if (!world.showPlots || !work) return; const n0 = V.PLOT0 + (lot.n - 1) * V.EACH + 1; world.showPlots(true, { taken: [...planted, ...(held && held.bed >= 0 ? [held.bed] : [])].map(k => n0 + k) }); }
    const WIDE = { flower: 0.3, bush: 0.52, tree: 0.42 }, wideOf = k => WIDE[V.SPOTS[k][0]], tallOf = k => { const p = plantOf.get(k), o = p && h.garden().drawn && h.garden().drawn.of(p.id); return p ? clamp((o && o.height) || 0.4, 0.25, 2.2) : 0; };
    function ringPad(at, k) { const w = wideOf(k) * 2; showPad({ key: '', u: at.u, d: at.d, yaw: 0 }, { w, d: w, round: true }, 0); }

    // ==================== putting up, turning, putting away ====================
    const grownThere = () => tr(moves() ? 'yardPlantMove' : 'yardPlantHere'), mayClear = () => moves() || settings.gardenPots === true;
    // It would stand at t if nothing grew there (got: where it stands instead): a plant can be moved into a pot meanwhile.
    const growing = (i, t, got) => { if (!mayClear() || !planted.length) return false; const q = P.spot(draft(), i, t, []); return !!q && (!got || Math.hypot(q.u - got.u, q.d - got.d) > 0.3); };
    // It would stand there if one could still walk past: beside the house nobody is to sit who cannot get there.
    const barred = (i, t, got) => { const q = P.spot(draft(), i, t, planted, true); return !!q && Math.hypot(q.u - t.u, q.d - t.d) < 0.5 && (!got || Math.hypot(q.u - got.u, q.d - got.d) > 0.6); };
    function put(key, trying = false) {
      if (!work || work.saving) return; settle(); const it = itemOf(key); if (!it || (left(key) < 1 && !(trying && mayTry(key)))) return;
      if (work.things.length >= Y.mostOf(work.size)) { say(tr('yardMost', { n: Y.mostOf(work.size) }), 6); return; }
      const t = P.first(draft(), key, planted); if (!t) { say(P.first(draft(), key, planted, true) ? tr('yardNoWay') : mayClear() && planted.length && P.first(draft(), key, []) ? grownThere() : tr('atelierNoRoomFor', { name: named(key) }), 6); return; }
      if (left(key) < 1 && H.tipsData) H.tipsData.did('tryout'); work.things = [...work.things, t]; const i = work.things.length - 1; hold(i); held.from = { x: held.at.x, y: held.at.y + 0.55, z: held.at.z }; if (held.root) held.root.position.y += 0.55; fill(); tell(); fly(i, t); play('sit', 0.8);
    }
    function turnIt() {
      if (work) settle(); const i = work ? work.sel : -1, t = work && work.things[i]; if (!t || work.saving) return;
      for (const by of [1, 2, 3]) {
        const to = P.spot(draft(), i, { ...t, yaw: (t.yaw + by) % 4 }, planted);
        if (to && Math.hypot(to.u - t.u, to.d - t.d) < 1.6) { work.things = moved(i, to); paint(); select(i); play('pop'); return; }
      }
      say(mayClear() && [1, 2, 3].some(by => { const t2 = { ...t, yaw: (t.yaw + by) % 4 }, q = P.spot(draft(), i, t2, []); return q && Math.hypot(q.u - t.u, q.d - t.d) < 1.6; }) ? grownThere() : tr('atelierNoTurn'), 4);
    }
    function putAway(i = work ? work.sel : -1) {
      if (!work || !work.things[i] || work.saving) return; settle();
      const name = named(work.things[i].key), list = without(work.things, i);          // (what stood on it comes down beside it, or goes into the box as well)
      const focus = hud.tools.contains(document.activeElement); work.things = list; select(-1); paint(); fill(); tell(); play('pop'); hud.live.textContent = tr('atelierPutAway', { name });
      if (focus) { const b = hud.list.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    }

    // ==================== a thing in the hand ====================
    function spotOf(t, y) { const w = V.at(lot, t.u, t.d); return { x: w.x, y, z: w.z, ry: lot.yaw + t.yaw * Q }; }
    function hold(i) {
      if (held) unhold(); const group = [i, ...riders(i)], t = work.things[i], at = spotOf(t, lift(i)), root = new THREE.Group();
      for (const n of group) { const o = work.things[n], m = M.build(THREE, o.key, { fine: true }), q = n === i ? at : spotOf(o, lift(n)); if (!m) continue; m.position.set(q.x - at.x, q.y - at.y, q.z - at.z); m.rotation.y = q.ry; root.add(m); }
      root.position.set(at.x, at.y, at.z); held = { i, bed: -1, group, root, at, thing: t, want: null, goal: null, from: null, time: 0, main: root.children[0] }; world.scene.add(root); if (H.yardScene) H.yardScene.inHand = root; paint(work.things.filter((_, n) => !group.includes(n)));
    }
    // A plant stays the one it is: it is only drawn where my finger is (Hall.plants, carry). Of a free spot there is nothing to see but the pad.
    function holdBed(k) {
      if (held) unhold(); const p = plantOf.get(k), s = bedAt(k), q = V.at(lot, s.u, s.d), root = new THREE.Group(); root.position.set(q.x, 0, q.z);
      held = { i: -1, bed: k, plant: p ? p.id : null, group: [], root, at: root.position, thing: s, want: null, goal: null, from: null, time: 0, main: null }; if (p) h.garden().lifting(p.id); spare();
    }
    function carried() { if (held && held.plant != null) h.garden().drawn.carry(held.plant, held.root.position); }
    function unhold() {
      if (held) held.root.removeFromParent(); const bed = held && held.bed >= 0 ? held : null; held = null; if (H.yardScene) H.yardScene.inHand = null;
      if (bed) { if (bed.plant != null) { h.garden().drawn.carry(bed.plant, null); h.garden().lifting(null); } if (work) spare(); }
    }
    function flyBed(k, to) {
      const q = V.at(lot, to.u, to.d), f = held.root.position; if (to.u !== held.thing.u || to.d !== held.thing.d) work.spots = P.bedTo(draft(), k, to);
      held.goal = { x: q.x, y: 0, z: q.z }; held.from = { x: f.x, y: f.y, z: f.z }; held.time = 0; choose(k); if (reduced) settle();
    }
    function fly(i, t) {
      const y = heightOf(t), to = spotOf(t, y); work.things = moved(i, t); held.goal = to; held.from = held.from || { x: held.root.position.x, y: held.root.position.y, z: held.root.position.z }; held.time = 0; if (held.main) held.main.rotation.y = to.ry;
      select(i); if (reduced) settle();
    }
    const heightOf = t => lift(held.i, work.things.map((o, n) => (n === held.i ? t : o)));
    function settle() { if (held && held.goal) { unhold(); paint(); again1(); } else if (held) drop(true); }

    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    // The ray through a point of the screen as the yard sees it: u to the right, y up, d into it.
    function aim(x, y) {
      const b = stage.getBoundingClientRect(); ndc.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); world.camera.updateMatrixWorld(); ray.setFromCamera(ndc, world.camera);
      const { origin: o, direction: v } = ray.ray, a = inside(lot, o.x, o.z), c = Math.cos(lot.yaw), s = Math.sin(lot.yaw); return { o: [a.u, o.y, a.d], v: [c * v.x - s * v.z, v.y, -s * v.x - c * v.z] };
    }
    function boxAt(i) { const t = work.things[i], s = P.boxOf(t), y = lift(i); return { lo: [s.u0, y, s.d0], hi: [s.u1, y + s.h, s.d1] }; }
    const middle = i => { const t = work.things[i], b = boxAt(i), w = V.at(lot, t.u, t.d); return new THREE.Vector3(w.x, (b.lo[1] + b.hi[1]) / 2, w.z); };
    const flat = t => { const i = itemOf(t.key); return !!i && (!!i.flat || i.kind === 'rug'); };
    const downTo = (r, y) => { const k = (y - r.o[1]) / r.v[1]; return r.v[1] < -0.02 && k > 0 ? { u: r.o[0] + r.v[0] * k, d: r.o[2] + r.v[2] * k } : null; };
    function follow(e) {
      if (held.bed >= 0) { const q = downTo(aim(e.clientX, e.clientY), press.grip.h); if (q) held.want = { u: clamp(q.u - press.grip.u, -V.YARD.w / 2, V.YARD.w / 2), d: clamp(q.d - press.grip.d, 0, deep()) }; return; }
      const q = downTo(aim(e.clientX, e.clientY), press.grip.h); if (q) held.want = { ...held.thing, u: clamp(q.u - press.grip.u, -V.YARD.w / 2, V.YARD.w / 2), d: clamp(q.d - press.grip.d, 0, deep()) };
      const b = hud.tray.getBoundingClientRect(), over = e.clientX > b.left && e.clientY > b.top && e.clientX < b.right && e.clientY < b.bottom; press.away = over; hud.el.classList.toggle('over', over);
    }

    // ---------- fingers ----------
    // Everything the ray goes through, the nearest first; for a finger also what is only just beside it.
    // Plants and free spots are in the list as BED - k.
    const BED = -2;
    function under(x, y, soft) {
      const r = aim(x, y), hits = [];
      work.things.forEach((t, i) => {
        const b = boxAt(i); let t0 = 0, t1 = Infinity;
        for (let k = 0; k < 3; k++) { const a = (b.lo[k] - r.o[k]) / r.v[k], c = (b.hi[k] - r.o[k]) / r.v[k]; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
        if (t0 <= t1) hits.push({ i, t: t0, flat: flat(t) });
      });
      if (moves()) for (const k of SPOT) {
        const s = bedAt(k), w = wideOf(k), p = plantOf.has(k), lo = [s.u - w, 0, s.d - w], hi = [s.u + w, p ? tallOf(k) : 0.02, s.d + w]; let t0 = 0, t1 = Infinity;
        for (let j = 0; j < 3; j++) { const a = (lo[j] - r.o[j]) / r.v[j], c = (hi[j] - r.o[j]) / r.v[j]; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
        if (t0 <= t1) hits.push({ i: BED - k, t: t0, flat: !p });
      }
      if (soft && !hits.some(k => !k.flat)) {
        const b = stage.getBoundingClientRect(); let best = null, far = NEAR;
        work.things.forEach((t, i) => { if (flat(t)) return; const p = middle(i).project(world.camera), d = Math.hypot((p.x + 1) / 2 * b.width + b.left - x, (1 - p.y) / 2 * b.height + b.top - y); if (p.z < 1 && d < far) { far = d; best = i; } });
        if (best !== null) hits.push({ i: best, t: 0, flat: false });
      }
      return hits.sort((a, b) => a.flat - b.flat || a.t - b.t).map(k => k.i);
    }
    const fingers = new Set(), live = () => !!work && !work.saving && !sheetOpen(); let again = false;
    function down(e) {
      if (again || e.target.tagName !== 'CANVAS') return; const others = fingers.size; fingers.add(e.pointerId); if (!live() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (press && press.moved) { e.stopPropagation(); return; }                // a second finger while something is held: not for the camera
      if (press) { const p = press; press = null; again = true; p.on.dispatchEvent(new PointerEvent('pointerdown', { pointerId: p.id, pointerType: p.type, clientX: p.x, clientY: p.y, button: 0, buttons: 1, bubbles: true })); again = false; return; }       // two fingers: both the camera's
      if (others) return; settle(); const hits = under(e.clientX, e.clientY, e.pointerType !== 'mouse'); if (!hits.length) return;
      e.stopPropagation(); e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ }
      const now = work.bed >= 0 ? BED - work.bed : work.sel; press = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, hits, i: hits.includes(now) ? now : hits[0], far: SLIP[e.pointerType] || SLIP.other, moved: false, grip: null, away: false, on: e.target };
      if (document.activeElement && hud.el.contains(document.activeElement)) document.activeElement.blur();
    }
    function move(e) {
      if (!press || e.pointerId !== press.id) return; e.stopPropagation(); if (!work) return;
      if (!press.moved) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < press.far) return; press.moved = true;
        if (press.i <= BED) {
          const k = BED - press.i, s = bedAt(k), y = Math.min(0.5, tallOf(k) * 0.4), q = downTo(aim(press.x, press.y), y); press.grip = { u: q ? clamp(q.u - s.u, -0.8, 0.8) : 0, d: q ? clamp(q.d - s.d, -0.8, 0.8) : 0, h: y };
          choose(k); holdBed(k); hud.el.classList.add('moving'); play('pop', 0.6); follow(e); return;
        }
        // It hangs on the finger by the point it was taken at, so nothing jumps.
        const r = aim(press.x, press.y), t = work.things[press.i], b = boxAt(press.i), within = q => q && q.u > b.lo[0] - 0.02 && q.u < b.hi[0] + 0.02 && q.d > b.lo[2] - 0.02 && q.d < b.hi[2] + 0.02; let y = b.hi[1], q = downTo(r, y);
        if (!within(q)) { y = b.lo[1] + (b.hi[1] - b.lo[1]) * 0.4; q = downTo(r, y); }
        press.grip = { u: q ? clamp(q.u - t.u, -1.2, 1.2) : 0, d: q ? clamp(q.d - t.d, -1.2, 1.2) : 0, h: y };
        hold(press.i); if (work.sel !== press.i) select(press.i); hud.el.classList.add('moving'); play('pop', 0.6);
      }
      follow(e);
    }
    function lifted(e) {
      fingers.delete(e.pointerId); if (!press || e.pointerId !== press.id) return; e.stopPropagation(); if (!work) { press = null; return; }
      const p = press; if (p.moved) { if (e.type === 'pointercancel') letGo(); else drop(); return; }
      press = null; if (e.type !== 'pointerup') return;
      // Tapped again: the next one behind it.
      const k = p.hits.indexOf(work.bed >= 0 ? BED - work.bed : work.sel), i = k < 0 ? p.hits[0] : p.hits[(k + 1) % p.hits.length]; play('pop', 0.6); if (i <= BED) { choose(BED - i); return; } if (work.tab !== 'things') { work.tab = 'things'; fill(); } select(i);
    }
    function drop(still = false) {
      const p = press; press = null; hud.el.classList.remove('moving', 'over'); if (!held || held.goal) return;
      if (held.bed >= 0) { dropBed(still); return; }
      const i = held.i; if (p && p.away && !still) { unhold(); paint(); putAway(i); return; }
      const to = held.want ? P.spot(draft(), i, held.want, planted) : held.thing; if (held.want && !still) { if (growing(i, held.want, to)) say(grownThere(), 6); else if (barred(i, held.want, to)) say(tr('yardNoWay'), 6); else if (!to) say(tr('atelierNoRoom'), 4); }
      if (still) { work.things = moved(i, to || held.thing); unhold(); paint(); return; }
      fly(i, to || held.thing); tell(); play('sit', 0.7);
    }
    function dropBed(still) {
      const k = held.bed, w = held.want, now = held.thing, to = w ? P.bed(draft(), k, w.u, w.d, planted) : null, off = q => (q ? Math.hypot(q.u - w.u, q.d - w.d) : Infinity);
      if (w && !still && off(to) > 0.5) { const bare = P.bed({ ...draft(), things: [] }, k, w.u, w.d, planted); if (off(bare) < Math.min(off(to), 0.5)) say(tr(off(P.bed(draft(), k, w.u, w.d, planted, true)) < 0.5 ? 'yardNoWay' : 'yardBedUnder'), 6); else if (!to) say(tr('atelierNoRoom'), 4); }
      if (still) { if (to && off(to) < 1) work.spots = P.bedTo(draft(), k, to); unhold(); paint(); return; }
      flyBed(k, to || { ...now, with: -1 }); tell(); play('sit', 0.7);
    }
    function letGo() { fingers.clear(); if (held && !held.goal && held.bed >= 0) { held.want = null; drop(true); again1(); } else if (held && !held.goal) { held.want = null; const i = held.i; drop(true); if (work) select(i); } press = null; hud.el.classList.remove('moving', 'over'); }
    if (ours) { for (const [type, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', lifted], ['pointercancel', lifted], ['lostpointercapture', lifted]]) stage.addEventListener(type, fn, true); addEventListener('blur', letGo); }

    // ---------- keys ----------
    if (ours) addEventListener('keydown', e => {
      if (!live() || h.anyOpen() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-overlay.open') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code], t = work.things[work.sel]; let mine1 = true;
      if (way && work.bed >= 0) nudge(...way); else if (work.bed >= 0 && e.key === 'Escape') select(-1); else if (t && way) nudge(...way); else if (t && e.code === 'KeyR') turnIt(); else if (t && (e.code === 'Delete' || e.code === 'Backspace')) putAway(); else if (t && e.key === 'Escape') select(-1);
      else mine1 = (!!way && way[1] !== 0) || /^Key[WASD]$/.test(e.code);              // nobody walks meanwhile
      if (mine1) { e.stopPropagation(); if (way || t || work.bed >= 0) e.preventDefault(); }
    }, true);
    // One step the way the arrow points on the screen; over whatever stands there, to the next free place.
    function nudge(dx, dy) {
      settle(); const bed = work.bed, i = work.sel, t = bed >= 0 ? bedAt(bed) : work.things[i], it = bed >= 0 ? { small: false } : itemOf(t.key), f = world.camera.getWorldDirection(new THREE.Vector3()), n = Math.hypot(f.x, f.z) || 1, x = (-f.z * dx - f.x * dy) / n, z = (f.x * dx - f.z * dy) / n;
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw), a = c * x - s * z, b = -s * x - c * z, vu = Math.abs(a) >= Math.abs(b) ? Math.sign(a) : 0, vd = vu ? 0 : Math.sign(b), g = it.small ? GRID / 2 : GRID; let to = null;
      for (let k = 1; k * g < deep() + 1 && !to; k++) {
        const w = { ...t, u: t.u + vu * k * g, d: t.d + vd * k * g }; if (Math.abs(w.u) > V.YARD.w / 2 + g || w.d < -g || w.d > deep() + g) break;
        const q = bed >= 0 ? P.bed(draft(), bed, w.u, w.d, planted) : P.spot(draft(), i, w, planted); if (q && (vu ? Math.sign(q.u - t.u) === vu && Math.abs(q.d - t.d) < g * 1.1 : Math.sign(q.d - t.d) === vd && Math.abs(q.u - t.u) < g * 1.1)) to = q;
      }
      if (!to) { play('pop', 0.3); return; }
      if (bed >= 0) work.spots = P.bedTo(draft(), bed, to); else work.things = moved(i, to); paint(); if (bed >= 0) choose(bed); else select(i); tell(); play('pop', 0.5); hud.live.textContent = tr(to.u < 0 ? 'yardMovedLeft' : 'yardMovedRight', { name: bed >= 0 ? bedName(bed) : named(t.key), u: Math.abs(to.u).toFixed(1), d: to.d.toFixed(1) });
    }

    // ---------- the pad: where it stands, or would ----------
    const pad = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); pad.renderOrder = 4; pad.visible = false; pad.frustumCulled = false; let padOf = '';
    function rounded(w, d, r, s) { const a = w / 2, b = d / 2; r = Math.min(r, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; }
    function showPad(t, it, y) {
      if (!lot || !it) return; const id = `${it.w} ${it.d}${it.round ? ' o' : ''}`, R = it.round ? 9 : 0; if (!pad.parent) world.scene.add(pad);
      if (padOf !== id) {
        padOf = id; pad.geometry.dispose(); const e = 0.09, W = it.w + e, B = it.d + e, rim = rounded(W + e, B + e, R || 0.16, new THREE.Shape()), inner = new THREE.ShapeGeometry(rounded(W, B, R || 0.13, new THREE.Shape()), R ? 10 : 5); rim.holes.push(rounded(W, B, R || 0.13, new THREE.Path()));
        const outer = new THREE.ShapeGeometry(rim, R ? 10 : 5), C = new THREE.Color(), geo = new THREE.BufferGeometry(), pos = [], col = [], index = [];
        for (const [g, c] of [[inner, '#ffe08a'], [outer, '#ff9b82']]) { C.set(c); const base = pos.length / 3, p = g.attributes.position; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), 0); col.push(C.r, C.g, C.b); } for (const k of g.index.array) index.push(base + k); g.dispose(); }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(index); pad.geometry = geo;
      }
      const q = spotOf(t, y); pad.rotation.order = 'YXZ'; pad.rotation.set(-Q, q.ry, 0); pad.position.set(q.x, q.y + (y ? 0.008 : 0.05), q.z); pad.visible = true;
    }
    function hidePad() { pad.visible = false; if (!work) pad.removeFromParent(); }

    // Over whatever is only being tried out hangs a little basket; counted anew only when something is different.
    let marked = [];
    function marks() {
      const now = work && tries() ? [work.things, owned, held] : []; if (now.length === marked.length && now.every((v, i) => v === marked[i])) return; marked = now; if (!now.length) { T.show(null, null, 'yard'); return; }
      T.show({ THREE, world }, work.things.map((t, i) => { if (!beyond(work.things, i) || (held && held.group.includes(i))) return null; const q = V.at(lot, t.u, t.d); return { x: q.x, y: boxAt(i).hi[1], z: q.z }; }).filter(Boolean), 'yard');
    }

    // ==================== every frame ====================
    function update(dt) {
      if (T && work) marks(); if (work && work.due) ripe();
      if (!room || (!work && !shown)) return; const to = work ? 1 : 0; shown = reduced || Math.abs(shown - to) < 0.004 ? to : ease(shown, to, 0.32, dt);
      // The yard moves over into the part of the screen the tray leaves free; brought nearer, what one is busy with stays in the middle.
      if (shown) {
        const { w, h: tall, side } = size, k = shown, near = clamp((1 - (world.yard.zoom || 1)) * 2.2, 0, 1); let x = side ? size.room / 2 * k : 0, y = side ? -size.top * 0.25 * k : (size.room - size.top) / 2 * k;
        if (work && !press && !held && (work.things[work.sel] || work.bed >= 0)) { const s = work.bed >= 0 && bedAt(work.bed), q = s && V.at(lot, s.u, s.d), p = s ? new THREE.Vector3(q.x, 0.2, q.z) : middle(work.sel); if (!eye) eye = p; else eye.lerp(p, reduced ? 1 : 1 - Math.exp(-dt * 6)); }
        if (near && eye) { world.camera.updateMatrixWorld(); const p = eye.clone().project(world.camera); if (p.z < 1) { x += clamp(p.x, -1.6, 1.6) / 2 * w * near * k; y -= clamp(p.y, -1.6, 1.6) / 2 * tall * near * k; } }
        if (w) world.camera.setViewOffset(w, tall, x, y, w, tall);
      } else { eye = null; world.camera.clearViewOffset(); }
      if (!held) return; const at = held.root.position;
      if (held.goal) { held.time += dt; const k = clamp(held.time / FALL, 0, 1), e = 1 - (1 - k) ** 3, f = held.from, g = held.goal; at.set(f.x + (g.x - f.x) * e, f.y + (g.y - f.y) * k * k, f.z + (g.z - f.z) * e); carried(); if (k >= 1) settle(); return; }
      if (held.bed >= 0) {
        const w = held.want, k = held.bed; if (!w) { carried(); return; } if (held.seen !== w && performance.now() > (held.rest || 0)) { const t0 = performance.now(); held.seen = w; held.spot = P.bed(draft(), k, w.u, w.d, planted); const ms = performance.now() - t0; held.rest = ms > 10 ? t0 + ms * 4 : 0; }
        const s = held.spot || w, q = V.at(lot, s.u, s.d); at.set(ease(at.x, q.x, 0.05, dt), ease(at.y, AIR, 0.08, dt), ease(at.z, q.z, 0.05, dt)); carried(); if (held.spot) ringPad(held.spot, k); else pad.visible = false; return;
      }
      if (!held.want) return; const t = held.want; if (held.seen !== t && performance.now() > (held.rest || 0)) { const t0 = performance.now(); held.seen = t; held.spot = P.spot(draft(), held.i, t, planted); const ms = performance.now() - t0; held.rest = ms > 10 ? t0 + ms * 4 : 0; }      // (in a full yard on a slow phone it takes longer: then less often)
      const free = held.spot, y = free ? heightOf(free) : 0, q = spotOf(t, y);
      at.set(ease(at.x, q.x, 0.05, dt), ease(at.y, q.y + AIR, 0.08, dt), ease(at.z, q.z, 0.05, dt)); if (free && !(press && press.away)) showPad(free, itemOf(free.key), y); else pad.visible = false;
    }

    // ==================== getting things ====================
    let sheet = false; const sheetOpen = () => sheet, closeSheet = () => { if (sheet && h.closeShop) h.closeShop(); sheet = false; };
    // Of each so many stand somewhere: upstairs, in the village, and in this yard; built: with its fence, stones and gate.
    function used(w = work, built = false) { const n = new Map(up), one = (k, c = 1) => n.set(k, (n.get(k) || 0) + c); for (const [k, c] of given) one(k, c); for (const t of w.things) one(t.key); if (built) for (const k of BUILT) if (w.house[k]) one(w.house[k]); return n; }
    function openSheet(more) {
      if (!work || work.saving || !canGet() || sheetOpen()) return; settle(); select(-1);
      sheet = H.atelierShop.store({
        owned: new Map(owned), used: used(), fruits, ...more, onClose: () => { sheet = false; fill(); tell(); },
        onOwned: (next, n) => { owned = new Map(next); if (n != null) { fruits = n; if (h.fruits) h.fruits(n); } fill(); },
        onPick: key => { if (!work) return; const i = itemOf(key); if (i && BUILT.includes(i.kind)) { if (owned.get(key)) dress({ [i.kind]: key }); } else { work.tab = 'things'; fill(); put(key); } },
        mayTry, onTry: key => { if (!work) return; const i = itemOf(key); if (i && BUILT.includes(i.kind)) dress({ [i.kind]: key }); else { work.tab = 'things'; fill(); put(key, true); } },
      });
      if (!sheet) say(tr('yardFailed'), 5);
    }

    // ==================== in somebody's yard, and in mine ====================
    const hint = () => (!work ? null : work.bed >= 0 ? tr('yardHintPlant') : tr({ things: work.things.length ? 'yardHintThings' : 'yardHintFirst', colours: 'yardHintColours', front: 'yardHintFront', gate: 'yardHintGate' }[work.tab]));
    function tap(hit) {
      if (work) { if (!held) select(-1); return true; }
      if (!room || hit.kind !== 'yard-thing') return false; if (h.garden().pouring) return true;
      const seat = hit.seat && actors.freeSeat(hit.seat.x, hit.seat.z, 0.9); if (seat && actors.opens(seat)) { if (seat.lie && seat.lie.den) actors.enter(seat, h.walk); else h.toSeat(seat); return true; }
      const m = actors.me, l = (h.village().lots || []).find(k => k.lot === hit.lot), thing = named(hit.key), who = l && l.state === 'mine' ? tr('yardThingMine', { thing }) : l && l.person ? tr('yardThingOf', { name: l.person.name, thing }) : thing;
      const near = Math.hypot(hit.x - m.x, hit.z - m.z), to = near > 1.3 ? world.settle(hit.x + (m.x - hit.x) * 0.05, hit.z + (m.z - hit.z) * 0.05, H.BODY_R) : null, tellIt = () => { if (thing && !h.anyOpen()) say(seat ? tr('tentShut') : hit.seat ? tr(hit.seat.lie && hit.seat.lie.den ? 'tentTaken' : 'yardSeatTaken') : who, 4); };
      if (to && Math.hypot(to.x - m.x, to.z - m.z) > 0.25) h.walk({ x: to.x, z: to.z, yaw: H.util.heading(to.x, to.z, hit.x, hit.z) }, tellIt); else { if (!m.seat) m.face = H.util.heading(m.x, m.z, hit.x, hit.z); tellIt(); }
      return true;
    }
    return {
      enter, leave, update, tap, wants, offer, hint, start,
      get on() { return on(); }, get arranging() { return !!work; }, get draft() { return work ? draft(held ? work.things.filter((_, n) => !held.group.includes(n)) : work.things) : null; }, get busy() { return !!work || !!shown; },
      debug: { start, put, select, choose, moveBed(k, u, d) { const to = P.bed(draft(), k, u, d, planted); if (to) { work.spots = P.bedTo(draft(), k, to); paint(); choose(k); tell(); } return to; }, get planted() { return planted; }, get held() { return held; }, dress, turnIt, putAway, done, cancel, get work() { return work; }, get up() { return up; }, get owned() { return owned; } },
    };
  }
})(window.Hall);
