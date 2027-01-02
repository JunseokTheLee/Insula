// Hall.garden — joins the garden up with the hall page (2026-12-24): when an
// artwork's colours fill my doll, what a tap in the garden means, and what the
// others in it are seen doing. The parts it joins and the rules of the garden:
// js/hall-garden-plan.js. Used by js/hall.js only; loaded just before it.
//
// Hall.garden.create({ … what hall.js lends it }) -> garden
//   await garden.load()             my paint; garden.on says whether there is a garden at all
//   garden.withRooms(plan)          { rooms, byId, all } with the garden's zones added
//   await garden.before(room)       the plants of the zone I am about to enter · garden.enter(room) once it is built
//   garden.leave()                  the room is being left
//   garden.quilt                    the colours I had collected without the garden: kept as they are, not shown
//   garden.seconds                  how long a picture is looked at · garden.wants(work)  has it colours for me?
//   garden.soak(work, colors)       its colours are in: they are mine, and the can is a little fuller
//   garden.room(id)                 a zone as a Room, open or not; null when it is none
//   garden.tap(hit) -> bool         a tap in the garden that is not just walking there
//   garden.heard(id, act)           somebody else watered something
//   garden.hint() -> text | null · garden.update(dt, camera) · garden.busy
//   garden.resume(want)             back from signing in: what they wanted to plant is planted, on want.plot or near by
//   garden.beheld                   { x, z } the plant of mine I have been led to and stand before: the camera has us both in view
//   garden.map                      the map of my plants (js/hall-garden-map.js), or null · garden.isOpen, close()  it or a plant's card
//   garden.offer(may) -> bool       the button to pick the fruit of the plant beside me (js/hall-garden-fruits.js)
//   garden.first                    I have no plant yet · garden.paint · garden.plants  the zone's
//   garden.holding                  the watering can is in my hand, or a potted plant, or pouring · garden.putDown()  puts it away · garden.takeUp()  the can again, if there is paint for it
//   garden.moved(id, act)           somebody else has lifted a plant of theirs into a pot, or planted it again
//   garden.pouring                  only the latter
//
// IN THE VILLAGE (js/hall-village-plan.js; zone 101, 102, …) all of this is as in the garden, but only in the yard before my
// own house: there my free places twinkle, and nobody plants in somebody else's. With a full can it comes into my hand by
// itself when I come to my yard, and is put away again when I go: whoever walks through the village or in at a door is not
// about to water. Taken up by hand it stays up. Members without a lot are told to choose one first; guests plant in the garden.
// What grows there stands where its owner has put it (A SPOT CAN BE MOVED, js/hall-village-plan.js); my own I move in js/hall-yard.js, which create() is given as yard().
//   garden.yards([yard | null × 10])     the world has been told of these yards: what grows in them goes along (js/hall-village.js)
//   garden.respot(lot, spots)       mine while I arrange it · garden.lifting(id | null)  that plant is in my hand: nothing lies round it · garden.drawn  the plants (Hall.plants)
//   garden.village                  its number while I am in one, else 0 · garden.home  { village, lot }, mine, as far as it is known
"use strict";
(function (H) {
  const { forward, heading, turnTo, clamp } = H.util;
  const REACH = 0.8;                // metres before a plant from which it is watered (more for a trunk)
  const POUR = 3;                   // seconds the whole gesture takes
  const FOUND = 5;                  // seconds a plant of mine still shines once I am there
  const LOST = 12;                  // and is still pointed out when I have gone another way
  H.garden = { create };

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, net, say, look, dress } = h, P = H.gardenPlan, D = H.gardenData, F = H.fruits;
    let on = false, quilt = [], paint = { works: [], colors: [], need: 5, seconds: 5, full: false, charge: null }, first = true, signedIn = false;
    let zones = 1, villages = 0, home = null, lots = [], site = P, room = null, zone = 0, list = [], plants = null, life = null, ring = null, ui = null, bears = null, gathering = false;
    let planting = false, pouring = false, ready = false, told = false, seeking = null, card = null, turn = 0;
    const per = () => (paint.need > 7 ? 1 : 2), of = () => paint.need * per();
    const slow = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4;
    const play = (name, ...how) => { if (sound.play) sound.play(name, ...how); };

    // ---------- the village ----------
    const V = H.village && P.site ? H.village : null, villageNo = n => (V ? V.of(n) : 0), village = () => villageNo(zone), hasLots = () => !!V && on && !!D.hasLots && D.hasLots(settings);
    // What the last answer has said: how many villages there are, and which lot is mine. (Asks nobody once there has been one.)
    async function learn() { if (!hasLots()) { villages = 0; home = null; return; } const v = await D.villages(); villages = Math.max(1, v.villages || 0); if (v.ok) home = v.mine; }
    // My lot in the village I am in, or 0. One I have just chosen is in the world before anybody asks for it again.
    function myLot() {
      const v = village(); if (!v) return 0; if (home) return home.village === v ? home.lot : 0;
      const l = signedIn && (world.lots || []).find(k => k.state === 'mine'); if (l) home = { village: v, lot: l.n }; return l ? home.lot : 0;
    }
    // Whose yard (x, z) is in, and where there: { n, u, d } (u to the right, d in from the gap), or null.
    // A yard is as large as it is now (A YARD GROWS, js/hall-village-plan.js).
    function yardAt(x, z, more = 0) {
      for (const l of V.LOTS) { const a = x - l.x, b = z - l.z, c = Math.cos(l.yaw), s = Math.sin(l.yaw), u = a * c - b * s, d = -a * s - b * c; if (Math.abs(u) < V.YARD.w / 2 + more && d > -more && d < (world.yardDeep ? world.yardDeep(l.n) : V.YARD.d) + more) return { n: l.n, u, d }; }
      return null;
    }
    // WHERE THINGS GROW. In a yard its owner may have moved its spots (js/hall-village-plan.js, A SPOT CAN BE MOVED). All of this room goes by what the world has
    // been told of the yards, so that plants, free spots and things always fit together: beds, lot → its spots. Ask whereIs(plant) and plotOf(n), never P.plot here.
    let beds = new Map(), inHand = null;
    const bedOf = n => (V && V.placed && n > 100 ? (beds.get(V.lotOf(n)) || [])[(n - V.PLOT0 - 1) % V.EACH] || null : null);
    const plotOf = n => (bedOf(n) && village() ? V.placedAt(n, bedOf(n)) : P.plot(n)), plots = () => (village() && beds.size ? V.PLOTS.map(q => plotOf(q.n)) : site.PLOTS);
    function stand(p) {
      if (!p || !(p.plot > 100) || p.zone !== zone) return p; const at = bedOf(p.plot); if (String(at || '') === String(p.at || '')) return p;
      const { at: _, ...rest } = p; return at ? { ...rest, at } : rest;
    }
    const whereIs = p => { const k = stand(p); return P.at ? P.at(k) : P.plot(k.plot); };
    const bedsIn = yards => new Map(yards.map((y, i) => [i + 1, y && y.spots]).filter(k => k[1]));
    // [yard | null × 10], as the world has just been told.
    function yards(all) {
      if (!village()) return; const next = bedsIn(all), same = next.size === beds.size && [...next].every(([n, s]) => String(beds.get(n)) === String(s)); if (same) return;
      beds = next; mineNow = null; if (list.some(p => stand(p) !== p)) settle(); else if (planting || carry) marks();
    }
    // Mine while I arrange it, and what of it is in my hand just now: nothing lies round that, or hangs on it.
    function respot(n, spots) { const all = V.LOTS.map(l => ({ spots: l.n === n ? spots : beds.get(l.n) || null })); yards(all); }
    function lifting(id) { if (inHand === id) return; inHand = id; if (zone) alive(); }
    const stateOf = n => ((lots.find(k => k.lot === n) || {}).state || '');
    // Nobody's name where a door is shut.
    const veiled = p => (villageNo(p.zone) && !p.mine && p.zone === zone && stateOf(V.lotOf(p.plot)) === 'shut' ? { ...p, owner: null } : p);
    // Coming to my yard with a full can, and leaving it.
    let atHome = false, byHand = false;
    function homeward() {
      if (!village() || pouring || carry || h.anyOpen()) return; const n = myLot(), q = n && V.LOTS[n - 1], m = actors.me; if (!q) return;
      const y = yardAt(m.x, m.z, atHome ? 2.6 : 1.4), now = !!y && y.n === n; if (now === atHome) return; atHome = now;
      if (now) { if (paint.full && !planting) { byHand = false; plan(true); } } else if (planting && !byHand) plan(false);
    }

    // ---------- the paint ----------
    async function load() {
      const may = (settings.gardenEnabled === true || H.mockGarden) && D && H.gardenLand && (H.plants || (H.later && H.later.pending)), r = may ? await D.load() : null;
      on = !!(r && r.ok); h.stage.classList.toggle('garden-off', !on); home = null; villages = hasLots() ? Math.max(1, villages) : 0; if (!on) return;
      quilt = look().colors.slice(); signedIn = r.signedIn !== false; first = r.first !== false; take(r.paint); told = paint.full; mountUi(); show(); if (F && signedIn) F.load(); if (bear() && zone) hang();
      D.onPaint = next => { if (!on || pouring) return; take(next); if (!paint.full) told = false; if (planting && !paint.full) plan(false); wear(); show(); if (paint.full && ready) resume(); };
    }
    const potsOn = () => signedIn && !!H.gardenPots && !!D.hasPots && D.hasPots(settings);
    function take(next) { if (next) paint = { works: [], colors: [], ...next, works: (next.works || []).map(String) }; }
    // My body is the paint: whatever the wardrobe had kept of older colours gives way to it.
    function wear() { const l = look(); dress({ ...l, colors: paint.colors.slice(-H.MAX_COLORS) }); }
    function show() {
      if (!on || !ui) return;
      ui.can({ have: Math.min(paint.works.length, paint.need), need: paint.need, full: paint.full, where: zone && !(village() && !signedIn) ? 'garden' : 'hall', on: planting }); ui.find(!!zone, touring() ? tour : null);
    }
    const paler = c => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (255 - v) * 0.35).toString(16).padStart(2, '0'); }).join('');
    const enough = () => paint.works.length >= paint.need;      // full, or as good as: a guest's paint is still on its way into the account
    const wants = work => !enough() && !paint.works.includes(String(work.id));
    function soak(work, colors) {
      // A picture of a single colour gives a lighter one with it, or five of them would not fill me.
      const add = colors.slice(0, per()); if (!wants(work) || !add.length) return false; if (add.length < per()) add.push(paler(add[0]));
      paint = { ...paint, works: [...paint.works, String(work.id)], colors: [...paint.colors, ...add] }; paint.full = paint.works.length >= paint.need;
      wear(); show();
      D.collect(work.id, add).then(r => { if (r && r.ok && r.paint && r.paint.works.length >= paint.works.length) { take(r.paint); show(); } });
      if (paint.full && !told) { told = true; play('gardenFull'); say(tr('gardenFull'), 6); if (!signedIn && h.filled) h.filled(); }
      return true;
    }

    // ---------- the zones as rooms ----------
    function withRooms(plan) {
      if (!on) return zones && plan.rooms.some(r => r.kind === 'garden') ? { ...plan, rooms: plan.rooms.filter(r => r.kind !== 'garden'), byId: new Map([...plan.byId].filter(([, r]) => r.kind !== 'garden')) } : plan;
      const more = [...Array.from({ length: zones }, (_, i) => i + 1), ...Array.from({ length: villages }, (_, i) => V.zone(i + 1))].map(roomNo), rooms = [...plan.rooms.filter(r => r.kind !== 'garden'), ...more], byId = new Map(plan.byId);
      for (const r of more) byId.set(r.id, r);
      return { ...plan, rooms, byId };
    }
    // The same object for the same zone, always: rooms are compared by it.
    const kept = new Map();
    function roomNo(n) { if (!kept.has(n)) kept.set(n, villageNo(n) ? D.rooms(0, villageNo(n)).pop() : D.rooms(n)[n - 1]); return kept.get(n); }
    // Asked for before the room is built: how many zones and villages there are decides its gates.
    // → null when there is no such zone, else whether there are more or fewer than I knew.
    let coming = null;
    async function before(next) {
      const n = on ? P.zoneOf(next.id) : 0, v = n > 100 ? villageNo(n) : 0, had = zones + '|' + villages; coming = null; if (!n) return false; if (n > 100 && !(v && villages)) return null;
      const r = await D.zone(n); if (r && !r.ok && (v ? r.villages > 0 && v > r.villages : r.zones > 0 && n > r.zones)) return null;
      const got = r && r.ok ? r : { ok: false, plants: [] };
      if (!v && got.ok && n > got.zones && n > 1) return null;
      if (got.ok && villages) await learn(); if (v) villages = Math.max(villages, v);
      coming = got; zones = Math.max(1, v ? 1 : n, got.zones || zones); return zones + '|' + villages !== had;
    }
    const crops = new Map();           // a site's plots → what draws its plants: the garden's, and the village's once I have been there
    function enter(next) {
      room = next; zone = on ? P.zoneOf(next.id) : 0; list = []; planting = false; atHome = byHand = false; turn++;
      const to = seeking && seeking.zone === zone && performance.now() - seeking.at < 30000 ? seeking : null, here = turn; seeking = null;
      const plant = bring && bring.by === me.id && potsOn() ? bring.plant : null; bring = null; if (carry && (!zone || !plant)) carrying(null);
      if (!zone) { seen.clear(); tour = mineNow = null; show(); return; }
      site = P.site ? P.site(zone) : P; if (!crops.has(site.PLOTS)) crops.set(site.PLOTS, H.plants.create({ THREE, reduced, slow, site })); plants = crops.get(site.PLOTS);
      if (!life && H.gardenLife) { life = H.gardenLife.create({ THREE, reduced }); life.onSound = (name, x, z) => near(name, x, z); }
      world.scene.add(plants.root); if (life) world.scene.add(life.root); world.plants = plants;
      if (tending() && H.gardenRing) { ring = H.gardenRing.create({ THREE, reduced, slow, land: () => (world.photo && world.photo.plan && world.photo.plan.land) || null }); world.scene.add(ring.root); }
      list = coming ? coming.plants : []; lots = (coming && coming.lots) || []; beds = bedsIn(Array.from({ length: V ? V.PER : 0 }, (_, i) => (lots.find(l => l.lot === i + 1) || {}).yard)); inHand = null; settle();
      if (coming && !coming.ok) say(tr('gardenLoadFailed'), 5);
      if (sound.garden) sound.garden(true);
      if (plant) { carrying(plant); say(tr(nowhere ? 'gardenPotNoneHere' : 'gardenPotHint'), 6); } else if (paint.full && !village()) plan(true); show();
      if (to) setTimeout(() => { if (here === turn && !h.anyOpen()) onwards(to); }, 700);
    }
    function leave() {
      turn++; pouring = false; planting = false; bring = carry && { plant: carry, by: holder }; endTrip(); beheld = null; if (ui) ui.card(null); if (map) map.close(); if (box) box.close();
      if (bears) bears.clear(); if (!zone) return; if (sound.garden) sound.garden(false);
      zone = 0; list = []; world.plants = null;
      if (plants) { plants.set([]); plants.root.removeFromParent(); } if (life) { life.set([]); life.root.removeFromParent(); }
      if (ring) { ring.root.removeFromParent(); ring.dispose(); ring = null; }
    }
    function settle() { const here = turn; list = list.map(stand); plants.set(list).then(() => { if (here === turn) alive(); }); ground(); }
    // A trunk has come up where I stand: I step aside.
    function ground() { const to = world.setPlants(list), m = actors.me; if (to && !m.seat) actors.place(to.x, to.z, m.yaw); if (planting || carry) marks(); }
    const grounded = () => (inHand == null ? list : list.filter(p => p.id !== inHand));
    function alive() { const spots = plants.spots().filter(s => s.plant.id !== inHand); if (life) life.set(spots, site); if (ring) ring.set(grounded(), spots); hang(); }
    // The fruit on what is mine and grown here. Whether there is any is asked every five minutes at most.
    async function hang() {
      if (!bears) return; const here = turn; if (!await F.load() || here !== turn || !zone) return;
      bears.badge(true); bears.hang(grounded().filter(p => p.mine && p.stage >= p.max));
    }
    // One plant's, { plant: id }, or all of it in this zone, { zone }. from: the button on a card it was asked for with.
    async function gather(what, from = null) {
      if (gathering || !bears) return; gathering = true; const here = turn, on = card, start = bears.starts(what, from); let r = { ok: false, reason: 'error' };
      bears.hold(); try { r = await F.pick(what); } catch (e) { console.error('garden fruit error:', e); } gathering = false;
      if (r.ok && here === turn) bears.fly(r.sum, start); else bears.let(); if (here !== turn) return;
      const words = F.told(r, what.zone ? list.filter(p => p.mine) : null);
      if (on && card === on) showCard({ fruitNote: words }); else { if (r.ok && !actors.me.seat && !actors.me.path && !h.anyOpen()) actors.gesture(null, 'cheer'); say(words, 5); }
    }
    const near = (name, x, z) => { const k = clamp(1.1 - Math.hypot(x - actors.me.x, z - actors.me.z) / 12, 0, 1); if (k > 0) play(name, k); };
    // (In the village every place that is not in my own yard is as good as taken.)
    const taken = () => { const all = new Set(list.map(p => p.plot)), n = myLot(); if (village()) for (const q of V.PLOTS) if (q.lot !== n) all.add(q.n); if (village() && world.covered) for (const k of world.covered()) all.add(k); return all; };      // (…nor is one free that has something standing on it)
    const free = (x, z, { taken: not = taken(), ...more } = {}) => P.nearest(x, z, not, { from: plots(), ...more });
    const marks = () => { if (world.showPlots) world.showPlots(planting || !!carry, { taken: carry ? unfit() : taken(), flowerOnly: !carry && first }); };
    // Free places show themselves while I have a full can in my hand.
    function plan(yes) {
      planting = !!yes && !carry && paint.full && !!zone && (!village() || !!myLot()); marks(); if (!carry) actors.can(planting); show();
    }

    // ---------- what a tap means ----------
    function onPath(x, z) {
      const own = site || P; if (own.ROUNDS.some(r => Math.hypot(r.x - x, r.z - z) < r.r)) return true;
      if (onPath.of !== own) { onPath.of = own; onPath.lines = own.PATHS.flatMap(p => P.curve(p)); }
      return onPath.lines.some(q => Math.hypot(q.x - x, q.z - z) < P.WIDE / 2);
    }
    // A grown plant of mine takes paint at any time, and a wild flower stays beside it.
    const tending = () => settings.gardenTendEnabled === true;
    // Without that option only one that has been picked does, and bears again at once. Not offered while
    // today's basket is full: the new fruit could not be picked.
    const refill = () => !!bears && settings.gardenFruitRefill === true && (tending() || F.left > 0), bare = p => { const f = refill() && p.stage >= p.max ? F.of(p.id) : null; return !!f && !f.n; };
    // With the can in my hand a tap pours. While fruit hangs on a grown one its card comes up instead: to pick, or to pour.
    const thirsty = p => p.stage < p.max || (tending() ? !(bears && (F.of(p.id) || {}).n) : bare(p));
    function tap(hit) {
      if (!zone) return false; if (pouring) return pouring !== 'asking';          // the can is empty, only the answer is still out: one may walk on
      if (hit.kind === 'plant') {
        const p = list.find(k => k.id === hit.plant.id) || hit.plant;
        if (planting && p.mine && thirsty(p)) go(p.plot, p); else open(p); return true;
      }
      if (carry) {
        if (hit.kind !== 'floor' || (village() ? notHere(hit.x, hit.z) : onPath(hit.x, hit.z))) return false;
        const q = free(hit.x, hit.z, { taken: unfit() }); if (q) { toPlot(q.n); return true; }
        if (free(hit.x, hit.z)) { say(tr('gardenPotSize_' + sizeOf(carry)), 4); return true; } return false;
      }
      if (hit.kind === 'floor' && planting && !(village() ? notHere(hit.x, hit.z) : onPath(hit.x, hit.z))) {
        const q = free(hit.x, hit.z, { flowerOnly: first });
        if (q) { go(q.n, null); return true; }
        if (first && free(hit.x, hit.z)) { say(tr(village() ? 'lotFirstFlower' : 'gardenFirstFlower'), 4); return true; }
      }
      return false;
    }
    // In the village: the streets, the green, the way to my door. In somebody else's yard it is said why nothing comes up.
    function notHere(x, z) {
      const y = yardAt(x, z); if (y && y.n === myLot()) return Math.abs(y.u) < V.YARD.gap / 2;
      if (y && /^(open|shut)$/.test(stateOf(y.n))) say(tr('lotNotMine'), 4); return true;
    }
    // Where one stands before a plot, on my side of it if there is room; not so near a bench that I would sit down on it.
    // In a yard: on the way to the door but not in at it, within the fence, and on nobody's flowers.
    function beside(q) {
      const lot = q.lot && V ? V.LOTS[q.lot - 1] : null, m = lot ? V.at(lot, 0, Math.min(q.d == null ? V.SPOTS[(q.n - 1 - V.PLOT0) % V.EACH][2] : q.d, (world.yardDeep ? world.yardDeep(lot.n) : V.YARD.d) - 2.15)) : actors.me, d = REACH + P.ROOM[q.size].block, a = Math.atan2(m.x - q.x, m.z - q.z);
      const cramped = s => { if (!lot) return 0; const y = yardAt(s.x, s.z); return (y && y.n === lot.n && Math.abs(y.u) < V.YARD.w / 2 - 0.3 ? 0 : 3) + (plots().some(k => k.lot === lot.n && k !== q && Math.hypot(k.x - s.x, k.z - s.z) < 0.6) ? 1 : 0) + (world.doors.some(k => Math.hypot(k.x - s.x, k.z - s.z) < (k.reach || 0.9) + 0.3) ? 2 : 0); }; let to = null, least = Infinity;
      for (const by of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5, Math.PI]) {
        const s = world.settle(q.x + Math.sin(a + by) * d, q.z + Math.cos(a + by) * d, H.BODY_R);
        const off = Math.abs(Math.hypot(s.x - q.x, s.z - q.z) - d) + Math.abs(by) * 0.05 + cramped(s) + (world.seats.some(k => Math.hypot(k.x - s.x, k.z - s.z) < 1) ? 1 : 0); if (off < least) { least = off; to = s; }
      }
      return { x: to.x, z: to.z, yaw: heading(to.x, to.z, q.x, q.z) };
    }
    // To the plot and pour. A guest is asked to sign in first: what they have gathered stays theirs.
    function go(n, plant) {
      const q = plant ? whereIs(plant) : plotOf(n); if (!q) return;
      if (!signedIn) { h.ask('garden', { plot: plant ? null : n, colors: paint.colors }); return; }
      endTrip(); beheld = null; h.walk(beside(q), () => { if (planting && !h.anyOpen()) pour(n, plant); });       // unless I have put the can away meanwhile
    }
    // From its card, with the can still put away.
    function feed(p) { ui.card(null); if (pouring || !paint.full) return; if (carry) carrying(null); plan(true); go(p.plot, p); }
    // Arriving, a doll is still taking its last step, and one that walks pours nothing.
    async function stopped(a) { for (let i = 0; a && i < 60 && (a.walking || a.still < 0.1); i++) await new Promise(r => setTimeout(r, 25)); }
    async function pour(n, plant) {
      if (pouring || !zone || !paint.full || (!plant && taken().has(n))) return;
      const me = actors.me, colors = paint.colors.slice(), here = turn, q = plant ? whereIs(plant) : plotOf(n); pouring = true; planting = false; if (world.showPlots) world.showPlots(false); show();
      actors.can(false);
      await stopped(me); if (here !== turn) return;
      // Seen from the side: from behind, my own back would hide the paint running out and what comes up.
      world.across(me, { x: q.x, z: q.z }, null, [], true);
      const asked = D.water({ zone, plot: n, plantId: plant ? plant.id : null });
      let landed; const down = new Promise(r => { landed = r; });
      play('pour'); const done = actors.gesture(null, 'water', { colors, seconds: POUR, onPour: landed });
      Promise.resolve(done).then(() => { if (pouring && here === turn) pouring = 'asking'; });
      let r = null;
      try {
        asked.then(r => { if (r && r.ok && r.plant && here === turn) net().act({ type: 'water', zone: r.plant.zone, plot: n, plant: r.plant.id, colors }); });
        await Promise.race([down, done]);
        r = await asked;
        if (r && r.ok) {
          take(r.paint || { ...paint, works: [], colors: [], full: false }); first = false; told = false;
          // Told by the plant that got the paint, not by the one I pressed: after a lost answer it can be the one before.
          const had = r.plant && list.find(p => p.id === r.plant.id && p.stage >= p.max), again = r.gave ? r.gave === 'fruits' : !!had; if (had || r.gave === 'posy' || r.gave === 'fruits') { if (H.tipsData) H.tipsData.did('tend'); } if (again && F) { if (F.again) F.again(r.plant); else F.load(true); }
          if (here === turn && !r.plant) { const z = await D.zone(zone, true); if (z && z.ok && here === turn) { list = z.plants; settle(); } wear(); }
          else if (here === turn && (r.gave === 'posy' || (had && r.plant.tended > had.tended))) { await up(r.plant, colors); if (here === turn) { wear(); actors.gesture(null, 'cheer'); say((H.gardenUi.words.poured || H.gardenUi.words.bloomed)(r.plant, again ? 'fruits' : 'posy', r.twice), 6); } }
          else if (here === turn && again) { const s = whereIs(r.plant); if (life) life.burst({ x: s.x, y: 0.12, z: s.z, colors, kind: 'grow' }); wear(); actors.gesture(null, 'cheer'); say(tr('gardenFruitAgain'), 6); }
          else if (here === turn) { await up(r.plant, colors); if (here === turn) { wear(); actors.gesture(null, 'cheer'); say(r.plant.stage >= r.plant.max ? (r.twice ? tr('gardenGrewTwice') + ' ' : '') + H.gardenUi.words.bloomed(r.plant) : tr(r.twice ? (r.gave === 'plant' ? 'gardenPlantedTwice' : 'gardenGrewTwice') : r.plant.stage === 1 ? 'gardenPlanted' : 'gardenGrew'), 6); } } else wear();
        } else {
          if (r && r.paint) take(r.paint); await done; if (here !== turn) return elsewhere();
          actors.repaint(); say(tr({ signin: 'gardenNoSignin', paint: 'gardenNoPaint', taken: 'gardenNoTaken', notmine: 'gardenNoMine', grown: 'gardenNoGrown', ripe: 'gardenNoRipe', place: village() ? 'lotNoPlace' : 'gardenNoPlace', off: 'gardenNoOff' }[r && r.reason] || 'gardenNoError'), 6);
          if (r && r.reason === 'ripe' && F) F.load(true);
          if (r && /^(taken|grown|error)$/.test(r.reason)) { const z = await D.zone(zone, true); if (z && z.ok && here === turn) { list = z.plants; settle(); } }
        }
      } catch (e) { console.error('garden pour error:', e); }
      if (here !== turn) return elsewhere();
      pouring = false; if (r && r.ok) await done; if (paint.full && here === turn) plan(true); show();
    }
    // The answer has come, but I have gone to another room: how I look, and the can, go by the paint there is.
    function elsewhere() { wear(); actors.repaint(); if (paint.full) show(); else plan(false); }
    // A plant as it is now takes the place of what stood there, and comes up.
    // moved: it has been planted again, out of a pot. Then it bears nothing yet.
    async function up(plant, colors, moved = false) {
      plant = stand(plant);
      if (list.some(p => p.id === plant.id && p.plot !== plant.plot)) off(plant.id);      // (it has been moved, and I was not told)
      const here = turn, i = list.findIndex(p => p.plot === plant.plot), was = i < 0 ? null : list[i]; if (was && was.id === plant.id && was.stage >= plant.stage) { tend(was, plant, colors); return; }
      if (i < 0) list = [...list, plant]; else list = list.map((p, k) => (k === i ? plant : p));
      if (plant.mine !== false) mineNow = null;                                   // there may be one more of mine, or it has grown
      const q = whereIs(plant), grown = plant.stage >= plant.max, up = plants.grow(plant, { pour: colors });
      // Light out of the earth for a step; for the last one petals, from where the flower has opened (life makes the sound).
      if (grown) await new Promise(r => setTimeout(r, reduced ? 0 : 800)); if (here !== turn) return;
      const at = grown && (plants.spots().find(s => s.plant.id === plant.id) || {}).bloom || { x: q.x, y: 0.12, z: q.z };
      if (life) life.burst({ x: at.x, y: at.y, z: at.z, colors, kind: grown ? 'bloom' : 'grow' });
      await up; if (here !== turn) return;
      ground(); if (F && grown && plant.mine && !moved) F.grown(plant); alive();
    }
    // A grown one has been given paint: its newest wild flower opens (or two).
    function tend(was, plant, colors) {
      if (!(plant.tended > was.tended)) return; const q = whereIs(was), now = { ...was, tended: plant.tended, posies: plant.posies };
      list = list.map(p => (p.id === now.id ? now : p)); if (ring) ring.add(now); if (life) life.burst({ x: q.x, y: 0.12, z: q.z, colors, kind: 'grow' });
    }
    const lately = new Map();          // who has watered, and when: nobody can do it twice in four seconds
    async function heard(id, act) {
      if (!zone || act.zone !== zone || performance.now() - (lately.get(id) || -1e9) < 4000) return; const here = turn; lately.set(id, performance.now());
      const colors = act.colors, q = P.plot(act.plot); if (!q) return;
      await stopped(actors.peers.get(id)); if (here !== turn) return;
      let landed; const down = new Promise(r => { landed = r; }), done = actors.gesture(id, 'water', { colors, seconds: POUR, onPour: landed });
      const asked = D.plant(act.plant); await Promise.race([down, done]); const p = await asked;
      if (!p || here !== turn || p.zone !== zone) return; await up({ ...p, mine: false }, colors); actors.gesture(id, 'cheer');
    }

    // ---------- in pots (js/hall-garden-plan.js, POTS) ----------
    // carry: the potted plant in my hand. bring: the same on its way into another zone. It stays in the box until it stands
    // somewhere, whatever happens to me on the way: putting it away needs nobody.
    let carry = null, bring = null, holder = null, box = null, nowhere = false, setting = false; const sizeOf = p => P.ON[P.KINDS[p.kind].size];
    // What it cannot be planted on here: taken, not mine, or another size.
    const unfit = (p = carry) => { const all = taken(); if (p) for (const q of site.PLOTS) if (q.size !== sizeOf(p)) all.add(q.n); return all; };       // (by their numbers)
    function carrying(plant) { carry = plant && zone ? plant : null; if (carry) holder = me.id; aimAt = 0; if (!trip && ui) ui.pointer(null); planting = false; byHand = false; nowhere = !!carry && !free(0, 0, { taken: unfit(), reach: 1e3 }); marks(); actors.can(!!carry, 'pot'); if (ui && ui.pot) ui.pot(!!carry); show(); }
    // It is gone from here: mine into a pot, or somebody else's.
    function off(id) {
      const p = list.find(k => k.id === id); if (!p) return; const q = whereIs(p);
      list = list.filter(k => k.id !== id); if (trip && trip.plant.id === id) endTrip(); beheld = null; seen.delete(id); if (life) life.burst({ x: q.x, y: 0.12, z: q.z, colors: p.colors, kind: 'grow' }); near('pop', q.x, q.z); settle();
    }
    // → '' when it is in its pot, else why not. The card it was asked for on is closed by it.
    async function lift(p) {
      const here = turn, r = await D.pot(p.id);
      if (!r.ok) { if (r.reason === 'notmine') zoneAnew(); return tr({ full: 'gardenPotFull', notmine: 'gardenPotMoved', off: 'gardenPotOff', signin: 'gardenPotOff' }[r.reason] || 'gardenPotFailed'); }
      if (H.tipsData) H.tipsData.did('pot'); mineNow = null; tour = null; if (F && F.lifted) F.lifted(p.id); if (here !== turn) return ''; net().act({ type: 'pot', zone: p.zone, plot: p.plot, plant: p.id });
      if (card && card.plant.id === p.id) ui.card(null); off(p.id); show(); if (!actors.me.seat && !actors.me.path) actors.gesture(null, 'cheer'); say(tr('gardenPotted'), 6); return '';
    }
    async function zoneAnew() { const here = turn, z = await D.zone(zone, true); if (z && z.ok && here === turn) { list = z.plants; settle(); } }
    function openBox() { if (!box || !zone || pouring) return; endTrip(); h.cover(); if (ui) ui.card(null); box.open(); }
    // Why nothing of that size can come into my yard just now, and what one can do about it. there: what grows in that village.
    function why(size, there) {
      if (!V.SPOTS.some(s => s[0] === size)) return tr('gardenPotYardBig'); const first = V.PLOT0 + (home.lot - 1) * V.EACH + 1, full = V.SPOTS.every((s, k) => s[0] !== size || there.some(p => p.plot === first + k));
      return full ? tr('gardenPotYardFull_' + size) : tr(H.yardData && H.yardData.hasYards(settings) ? 'gardenPotYardThings' : 'gardenPotFull0', { title: tr('gardenPotYard') });
    }
    // Where it could go: here, my yard, and the garden. [{ zone, title, n, here }], n: how many free places of its size.
    async function places(p) {
      const out = [], size = sizeOf(p), add = async z => {
        const v = villageNo(z), s = P.site ? P.site(z) : P; let not = null;
        if (z === zone) not = taken(); else {
          const r = await D.zone(z); if (!r.ok) return 0; not = new Set(r.plants.map(k => k.plot));
          if (v) {
            for (const q of V.PLOTS) if (!home || q.lot !== home.lot) not.add(q.n);
            const l = home && r.lots.find(k => k.lot === home.lot), first = home ? V.PLOT0 + (home.lot - 1) * V.EACH + 1 : 0; if (l && l.yard && H.yardPlace) for (const k of H.yardPlace.covered(l.yard, r.plants.filter(o => o.plot >= first && o.plot < first + V.EACH).map(o => o.plot - first))) not.add(first + k);
          }
        }
        const n = s.PLOTS.filter(q => q.size === size && !not.has(q.n)).length, yard = v && home && home.village === v; out.push({ zone: z, title: yard ? tr('gardenPotYard') : roomNo(z).title, n, here: z === zone, ...(yard && !n && { why: why(size, z === zone ? list : (await D.zone(z)).plants) }) }); return n;
      };
      if (hasLots() && !home) await learn(); const mineV = home ? V.zone(home.village) : 0; myLot();
      const now = village() && zone !== mineV ? 0 : await add(zone); if (mineV && mineV !== zone) await add(mineV);
      // Of the garden the first zone where there is room; the last ones are the emptiest.
      if (village() || !now) for (const z of [...new Set([1, 2, zones, zones - 1])].filter(z => z >= 1 && z <= zones && z !== zone).slice(0, 4)) if (await add(z)) break;
      return out;
    }
    function takeOut(p, to) {
      if (pouring) return; endTrip(); if (to === zone) { carrying(p); say(tr('gardenPotHint'), 6); return; }
      carrying(p); h.goTo(P.roomId(to), to > 100);
    }
    function toPlot(n) { endTrip(); beheld = null; h.walk(beside(plotOf(n)), () => { if (carry && !h.anyOpen()) setDown(n); }); }
    async function setDown(n) {
      if (pouring || !zone || !carry || unfit().has(n)) return; const p = carry, me = actors.me, here = turn, q = plotOf(n); pouring = 'pot'; setting = true; carrying(null);
      await stopped(me); if (here !== turn) { setting = false; return; } world.across(me, { x: q.x, z: q.z }, null, [], true);
      const asked = D.replant(p.id, zone, n), done = Promise.resolve(actors.gesture(null, 'flower')); play('flower'); let r = null;
      done.then(() => { if (here === turn && pouring === 'pot') pouring = 'asking'; });          // slow to answer: one may walk on meanwhile
      try {
        r = await asked; if (r.ok) { mineNow = null; first = false; } if (here !== turn) return;
        if (r.ok && r.plant && r.plant.plot === n && r.plant.zone === zone) {
          net().act({ type: 'pot', zone, plot: n, plant: r.plant.id }); await Promise.race([done, new Promise(k => setTimeout(k, 1000))]); if (here !== turn) return;
          await up(r.plant, r.plant.colors, true); if (here !== turn) return; if (F) F.load(true).then(() => { if (here === turn) hang(); });
          if (!me.path && !me.seat) actors.gesture(null, 'cheer'); say(tr(r.plant.stage >= r.plant.max && bears ? 'gardenReplantedFruit' : 'gardenReplanted'), 6);
        } else {
          await done; if (here !== turn) return; const why = r.ok ? 'planted' : r.reason; await zoneAnew(); if (here !== turn) return;
          // Planted after all, and only the answer was lost.
          const stands = why === 'error' && list.some(k => k.id === p.id && k.plot === n);
          if (stands) { mineNow = null; net().act({ type: 'pot', zone, plot: n, plant: p.id }); D.pots(true); if (F) F.load(true).then(() => { if (here === turn) hang(); }); say(tr('gardenReplanted'), 6); }
          else say(tr({ taken: 'gardenPotTaken', place: 'gardenPotNoPlace', planted: 'gardenPotMoved', notmine: 'gardenPotMoved', off: 'gardenPotOff', signin: 'gardenPotOff' }[why] || 'gardenPotFailed'), 6);
          if (!stands && /^(taken|place|error)$/.test(why)) { pouring = false; carrying(p); }
        }
      } catch (e) { console.error('garden replant error:', e); } finally { setting = false; if (here === turn) pouring = false; }
      if (!carry && paint.full && !village()) plan(true); show();
    }
    async function away(p) {
      const r = await D.potGone(p.id); if (r.ok) { mineNow = null; first = r.first; if (carry && carry.id === p.id) carrying(null); return ''; }
      return tr({ planted: 'gardenPotMoved', notmine: 'gardenPotMoved', off: 'gardenPotOff', signin: 'gardenPotOff' }[r.reason] || 'gardenPotFailed');
    }
    // The button beside a place where it fits.
    function here2() { const m = actors.me, q = carry && P.nearest(m.x, m.z, unfit(), { from: plots(), reach: 1.9 }); return q || null; }
    // Somebody else's. Only what the database says of that plant counts: a message alone moves nothing. One question
    // at a time for each plant; what is said meanwhile asks once more.
    const asking = new Map();
    async function moved(id, act) {
      if (!zone || act.zone !== zone) return; if (asking.has(act.plant)) { asking.set(act.plant, true); return; } if (asking.size > 7) return; const here = turn; asking.set(act.plant, false);
      try {
        for (let i = 0; i < 3 && here === turn; i++) {
          asking.set(act.plant, false); const r = await D.seek(act.plant); if (here !== turn || !r.ok) return; const p = r.plant, was = list.find(k => k.id === act.plant);
          if (was && was.mine) return; if (was && (!p || p.zone !== zone || p.plot !== was.plot)) { if (card && card.plant.id === was.id) ui.card(null); off(was.id); }
          if (p && p.zone === zone && !list.some(k => k.id === p.id)) {
            const a = p.owner && p.owner.id === id && actors.peers.get(id); if (a) { await stopped(a); if (here !== turn) return; actors.gesture(id, 'flower'); await new Promise(k => setTimeout(k, 900)); if (here !== turn) return; }
            await up(veiled({ ...p, mine: false }), p.colors, true);
          }
          if (!asking.get(act.plant)) return; await new Promise(k => setTimeout(k, 600));
        }
      } finally { asking.delete(act.plant); }
    }

    // ---------- the card of a plant, and its artworks ----------
    async function open(plant) {
      endTrip(); h.cover(); plant = veiled(plant); card = { plant, works: null }; ui.card({ plant, works: null }); const mine = card;
      const here = turn, r = await D.card(plant.id); if (card !== mine) return;
      const ids = r && r.ok ? r.works.map(String) : []; card.works = ids.map(k => h.workOf(k)).filter(Boolean);
      if (r && r.ok && r.plant) card.plant = veiled(r.plant); card.failed = !r || !r.ok; card.read = true; showCard();
      // Gone from here since I last heard, into a pot or to another place?
      const elsewhere = now => {
        if (here !== turn || (now && now.zone === zone && now.plot === plant.plot) || !list.some(k => k.id === plant.id && k.plot === plant.plot)) return false;
        if (card === mine) ui.card(null); mineNow = null; off(plant.id); if (now && now.zone === zone) up(veiled(now), now.colors, true); return true;
      };
      if (card.failed) D.seek(plant.id).then(s => { if (s.ok) elsewhere(s.plant); }); else if (r.plant && elsewhere(r.plant)) return;
      if (!wondered && mayShift(card.plant) === null) { wondered = true; H.yardData.mine(true).then(() => { if (card === mine) showCard(); }); }
      if (card.plant.mine && potsOn()) D.pots().then(() => { if (card === mine) showCard(); });
      // Whether its owner has an atelier I may see (js/hall-atelier.js): a button more, a moment later.
      const owner = card.plant.owner && card.plant.owner.id; if (h.mayVisit && !card.plant.mine && owner && await h.mayVisit(owner) && card === mine) { card.visit = true; showCard(); }
    }
    // To another place in my own yard, in the picture of it from above (js/hall-yard.js). null: nobody has said yet whether that can be done; asked once.
    let wondered = false;
    function mayShift(p) {
      const Y = h.yard && h.yard(); if (!p || !p.mine || p.zone !== zone || !village() || V.lotOf(p.plot) !== myLot() || !Y || !Y.on || !H.yardData.replants) return false;
      return H.yardData.replants() ? true : null;
    }
    function shift(p) { ui.card(null); if (carry) carrying(null); h.yard().start((p.plot - V.PLOT0 - 1) % V.EACH); }
    const showCard = more => ui.card({ plant: card.plant, works: card.works, failed: card.failed, worn: card.read ? look().flower || null : undefined, visit: !!card.visit, ...more });
    // Seen large over the garden; closing it leads back to the card, and to where I stood.
    function onWork(work) { if (card) h.view(work, card.works || []); }
    async function onWear(plant) {
      const r = await D.wear(plant ? plant.id : null); if (!r || !r.ok) { say(tr('gardenWearFailed')); return false; }
      dress({ ...look(), flower: r.flower || null }); if (plant) actors.gesture(null, 'cheer'); say(tr(plant ? 'gardenWorn' : 'gardenUnworn'), 4); return true;
    }

    // ---------- my plants ----------
    // The button opens the map (js/hall-garden-map.js): from there to one of them, or from one to the next. While I am
    // being led round them it is "the next one", and the small button at its corner opens the map; after the last it is
    // the map's again. With a single plant there is nothing to choose: it leads there at once.
    let trip = null, mineNow = null, seen = new Set(), tour = null, looking = false, beheld = null, map = null; const v = new THREE.Vector3();
    const at = p => whereIs(p), touring = () => !!tour && tour.n < tour.of;
    // All of mine, asked for once a minute at most. null: there is nothing to be done with them (now).
    async function mineAll(none = false) {
      if (!zone || pouring || looking) return null; if (!signedIn) { h.ask('garden'); return null; }
      const here = turn; let now = mineNow;
      if (!now || Date.now() - now.at > 60000) { looking = true; try { now = mineNow = { at: Date.now(), all: (await D.mine() || []).filter(at) }; } finally { looking = false; } if (here !== turn || pouring || h.anyOpen()) return null; }
      if (!now.all.length) { mineNow = null; if (none) return []; say(tr('gardenNoneYet'), 5); return null; } return now.all;
    }
    function find() { return touring() || !map ? next() : chart(); }
    async function chart() {
      // (The village's has the houses on it as well, whatever grows there.)
      const here = !!map && !!village(), boxed = map && potsOn() ? D.pots() : null, now = turn, all = await mineAll(here || !!boxed); if (!all) return;
      const kept = boxed ? (await boxed).pots.length : 0; if (boxed && (now !== turn || pouring || h.anyOpen())) return;
      if (!all.length && !here) { if (kept) openBox(); else say(tr('gardenNoneYet'), 5); return; }
      if ((all.length === 1 && !here && !kept) || !map) { lead(all[0], all); return; }
      const m = actors.me; h.cover();
      // (what has been poured over them is known of those in this zone only)
      map.open({ plants: all.map(p => ({ ...p, colors: (list.find(k => k.id === p.id) || {}).colors })), zone, zones, villages, home, me: { x: m.x, z: m.z, yaw: m.yaw }, tour: touring() ? tour : null, ...(boxed && { potted: kept }), cats: h.life && h.life().map ? h.life().map() : [] });
    }
    // The next: the nearest I have not been led to yet, those in this zone first, and round again after the last.
    // `seen` is kept through the zones, until I leave the garden.
    async function next() {
      const all = await mineAll(); if (!all) return;
      const m = actors.me, last = trip && trip.plant.id, off = p => Math.hypot(at(p).x - m.x, at(p).z - m.z); let left;
      // The one I stand before already is the first of them.
      if (!seen.size && beheld) for (const p of all) if (p.zone === zone && at(p).x === beheld.x && at(p).z === beheld.z) seen.add(p.id);
      left = all.filter(p => !seen.has(p.id));
      if (!left.length) { seen.clear(); left = all; if (left.length > 1) left = left.filter(p => p.id !== last); }
      lead(left.filter(p => p.zone === zone).sort((a, b) => off(a) - off(b))[0] || [...left].sort((a, b) => a.zone - b.zone)[0], all, true);
    }
    // I am in the zone now where the plant is that I was on my way to.
    async function onwards(to) { if (to.id == null) { next(); return; } const all = await mineAll(), p = all && all.find(k => k.id === to.id && k.zone === zone); if (p) lead(p, all); }
    // To this one. round: as one of all of them, one after the other.
    function lead(p, all, round = false) {
      if (!zone || pouring) return; if (p.zone !== zone) { seeking = { zone: p.zone, id: round ? null : p.id, at: performance.now() }; h.goTo(P.roomId(p.zone)); return; }
      const m = actors.me, q = at(p), to = beside(q), many = (round || touring()) && all.length > 1;
      if (many) { seen.add(p.id); tour = { n: all.filter(k => seen.has(k.id)).length, of: all.length }; } else { seen.clear(); tour = null; } show();
      play('found'); plants.shine(many ? all.filter(k => k.zone === zone).map(k => k.id) : [p.id], 60); say(many ? tr('gardenWalkNth', tour) : tr('gardenWalk'), 4);
      if (Math.hypot(q.x - m.x, q.z - m.z) > 2.5) world.turnTo(heading(m.x, m.z, q.x, q.z), true);
      beheld = null; trip = { plant: p, x: q.x, z: q.z, left: Infinity, there: false, path: null }; const mine = trip;
      h.walk(to, () => {
        if (trip !== mine) return; trip.there = true; trip.left = FOUND; plants.shine([p.id], FOUND); say(tr('gardenHere'), 4);
        // Seen from the side and with no bench before it, or my own head would hide it — unless the visitor is just turning the camera.
        if (world.hand > 1 && !h.anyOpen()) { world.across(m, { x: q.x, z: q.z }, null, world.seats, true); beheld = { x: q.x, z: q.z, far: world.far }; }
      });
      if (!mine.there) mine.path = m.path;
    }
    function endTrip() { if (!trip) return; trip = null; if (plants) plants.shine([]); if (ui) ui.pointer(null); }
    // The sprout over it: always as large, over everything that stands in between, until I am there. Going somewhere
    // else on the way leaves it up for a while.
    function mark(dt) {
      if (!trip) { toward(); return; } if (!trip.there && trip.left === Infinity && actors.me.path !== trip.path) { trip.left = LOST; plants.shine([trip.plant.id], LOST); }
      if ((trip.left -= dt) <= 0) { endTrip(); return; }
      const one = plants.of(trip.plant.id), high = clamp((one && one.height) || 0.5, 0.2, 1.7);
      point(trip.x, high + 0.12, trip.z);
    }
    // With a potted plant in my hand the same sprout is over the nearest place where it fits, until I am beside it.
    let aimAt = 0, aim = null;
    function toward() {
      if (!carry) return; const now = performance.now(), m = actors.me; if (now > aimAt) { aimAt = now + 400; aim = P.nearest(m.x, m.z, unfit(), { from: plots(), reach: 1e3 }); nowhere = !aim; if (aim && Math.hypot(aim.x - m.x, aim.z - m.z) < 1.9) aim = null; }
      if (aim) point(aim.x, 0.3, aim.z); else ui.pointer(null);
    }
    function point(x, y, z) {
      const c = world.camera, w = h.stage.clientWidth, t = h.stage.clientHeight; v.set(x, y, z).applyMatrix4(c.matrixWorldInverse); const behind = v.z > -0.1; v.applyMatrix4(c.projectionMatrix);
      // Behind the camera everything is the other way round, and nowhere on the screen.
      if (behind) { const k = 4 / Math.max(Math.abs(v.x), Math.abs(v.y), 1e-3); v.x *= -k; v.y *= -k; }
      ui.pointer({ x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * t });
    }

    // The button with the can: out into the garden, or, there, the can in my hand or put away.
    function onCan() {
      if (pouring) return;
      if (!paint.full && enough()) { ready = true; say(tr('gardenCarrying'), 5); return; }
      if (!paint.full) { say(tr(zone ? 'gardenMore' : 'gardenGather', { n: Math.max(1, paint.need - paint.works.length) }), 5); if (zone) h.goTo('main'); return; }
      if (!zone || (village() && !signedIn)) { h.goTo(P.roomId(1)); return; }
      if (village() && !myLot()) { noLot(); return; }
      plan(!planting); byHand = planting; say(tr(planting ? 'gardenChoose' : 'gardenLater'), 5);
    }
    // A full can in a village where I have no yard: which one is mine, or that there is none yet.
    async function noLot() {
      const here = turn; await learn(); if (here !== turn) return; if (myLot()) { onCan(); return; }
      if (home) { say(tr('lotElsewhere', { title: roomNo(V.zone(home.village)).title }), 5); h.goTo(P.roomId(V.zone(home.village))); } else say(tr('lotChooseFirst'), 5);
    }
    // Back from signing in with a full can: it is in my hand again, once all of the paint has come over.
    // With `want` it is planted without a further word: that is what they have signed in for. The paint comes over a
    // picture at a time, so it can take half a minute; whoever does something else meanwhile finds the can in their hand.
    function resume(want = null) {
      ready = zone > 0 && !paint.full && enough(); if (village()) atHome = false; else if (zone && paint.full) plan(true);
      if (!want || !zone || !signedIn || !enough() || (village() && !myLot())) return;
      if (ready) say(tr('gardenBringing'), 8); sow(want.plot);
    }
    async function sow(plot) {
      const here = turn, until = performance.now() + 60000, m = actors.me, x = m.x, z = m.z; let calm = 0;
      while (performance.now() < until) {
        await new Promise(r => setTimeout(r, 250)); if (here !== turn || pouring || Math.hypot(m.x - x, m.z - z) > 1.5) return;       // they have walked on by themselves
        if (!paint.full || !planting || h.anyOpen() || m.walking || m.seat || document.querySelector('.modal-overlay.open')) { calm = 0; continue; }
        if (++calm < 4) continue;
        const wish = plot ? plotOf(plot) : null, to = wish && (wish.n > 100) === !!village() && !taken().has(plot) && (!first || wish.size === 'flower') ? wish : free(m.x, m.z, { flowerOnly: first, reach: 60 });
        if (to) go(to.n, null); return;
      }
    }
    // Whoever came in as a guest can turn out to be a member later on: so this is tried again whenever there is news.
    const fruity = () => !!F && settings.gardenFruitEnabled === true && !!h.row;
    let hereGo = null;
    function bear() {
      if (bears || !fruity() || !signedIn) return false;
      bears = F.create({ THREE, stage: h.stage, row: h.row, world, actors, plants: () => plants, sound, reduced, hide: h.hide, sure: h.sure, say, onPick: p => gather({ plant: p.id }) });
      return true;
    }
    function mountUi() {
      if (ui || !H.gardenUi) return;
      bear();
      if (H.gardenMap) {
        map = H.gardenMap.create({ root: h.stage, mount: h.mount, sound, settings, onGo: p => lead(p, mineNow ? mineNow.all : [p]), onTour: next, onCat: h.life ? () => h.life().find() : null, lotsOf: n => D.zone(n).then(r => (r && r.ok && r.lots) || []), onFruits: fruity() ? () => gather({ zone }) : null, onBox: H.gardenPots ? openBox : null, onShop: (kind, n) => { if (H.shops) H.shops.go(kind, n); } });
        map.onClose = () => h.uncover();
      }
      if (H.gardenPots) {
        box = H.gardenPots.create({ root: h.stage, mount: h.mount, sound, load: () => D.pots(), places, onTake: takeOut, onGone: away }); box.onClose = () => h.uncover();
        hereGo = H.ui.button({ cls: 'h-btn', icon: 'sprout', text: tr('gardenPotHere') }); hereGo.type = 'button'; hereGo.dataset.slot = 'pot'; hereGo.hidden = true; if (h.row) h.row.append(hereGo);
        hereGo.onclick = h.sure(() => { const q = here2(); if (q) { play('pop'); toPlot(q.n); } });
      }
      ui = H.gardenUi.create({ root: h.stage, onPotDown: () => { carrying(null); say(tr('gardenPotBack'), 4); }, pots: box ? { may: potsOn, box: () => { const b = D.potsNow(); return b.ok ? { n: b.pots.length, max: b.max } : null; }, fruit: p => (bears && (F.of(p.id) || {}).n) || 0, lift, open: openBox } : null, shift: V ? { may: p => mayShift(p) === true, go: shift } : null, mount: h.mount, sound, onFruit: fruity() ? (p, from) => gather({ plant: p.id }, from) : null, feed: { may: refill, tend: tending, left: () => Math.max(0, paint.need - paint.works.length), full: () => paint.full && !pouring, go: feed }, onCan: () => { if (!(h.takes && h.takes('can'))) onCan(); }, onFind: () => { if (!(h.takes && h.takes('find'))) find(); }, onMap: map ? () => { if (!(h.takes && h.takes('find'))) chart(); } : null, onWork, onWear, onVisit: h.mayVisit ? p => { const id = p.owner.id; ui.card(null); h.goTo(`atelier-${id}`); } : null, picture: id => h.workOf(id) });
      ui.onClose = () => { card = null; h.uncover(); };
    }

    return {
      load, moved, yards, respot, lifting, get drawn() { return plants; }, withRooms, room: id => (on && P.zoneOf(id) ? roomNo(P.zoneOf(id)) : null), before, enter, leave, wants, soak, tap, heard, onCan, find,
      wear() { if (on) wear(); },
      get on() { return on; }, get quilt() { return quilt; }, get zone() { return zone; }, get village() { return village(); }, get home() { return home; }, get seconds() { return clamp(Number(paint.seconds) || 5, 1, 60); }, get of() { return on ? of() : 0; }, get paint() { return paint; }, get first() { return first; }, get plants() { return list; },
      get bears() { return bears; }, get lot() { return myLot(); }, restock() { if (card) showCard(); },          // (js/hall-cat-fruits.js)
      get carrying() { return carry; }, get box() { return box; }, get holding() { return planting || !!carry || !!pouring; }, get pouring() { return !!pouring; }, putDown() { if (carry) carrying(null); if (planting) plan(false); }, takeUp() { if (!planting && !carry && !pouring) plan(true); },
      get beheld() { return beheld; }, offer(may) { if (hereGo) { const q = may && carry && !pouring ? here2() : null; h.hide(hereGo, !q); if (carry) { if (bears) bears.offer(false); return !!q; } } return !!bears && bears.offer(may && !!zone && !planting && !pouring && !gathering); },
      get busy() { return !!pouring || !!trip || (!!zone && ((!!life && !!life.lively) || (!!ring && !!ring.lively))); }, get isOpen() { return (!!ui && ui.isOpen) || (!!map && map.isOpen) || (!!box && box.isOpen); }, get map() { return map; },
      close() { card = null; if (ui) ui.card(null); if (map) map.close(); if (box) box.close(); },
      hint() { return !zone ? null : setting ? tr('gardenPotHintDown') : carry ? tr(nowhere ? 'gardenPotNoneHere' : 'gardenPotHint') : pouring ? tr('gardenHintPour') : planting ? tr(village() ? (first ? 'lotHintFirst' : 'lotHintPlant') : first ? 'gardenHintFirst' : 'gardenHintPlant') : tr(paint.full && !(village() && !myLot()) ? 'gardenHintFull' : 'gardenHint'); },
      update(dt) { if (!zone) return; homeward(); plants.update(dt, { me: actors.me, camera: world.camera }); if (life) life.update(dt, { camera: world.camera, wall: Date.now() }); if (ring) ring.update(dt, { camera: world.camera, wall: Date.now() }); if (bears) bears.update(dt); mark(dt); if (map && map.isOpen) map.me(actors.me); if (beheld && (actors.me.walking || actors.me.seat || actors.me.path || world.far !== beheld.far || Math.hypot(actors.me.x - beheld.x, actors.me.z - beheld.z) > 4)) beheld = null; },
      resume,
    };
  }
})(window.Hall);
