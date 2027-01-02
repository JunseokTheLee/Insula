// Hall.monster — the blot that eats colours, all of it together (2027-01-01). What it is, its rules and who makes what:
// js/hall-monster-plan.js. Used by js/hall.js, which goes on running the hall meanwhile: walking, doors, rooms.
//
// Hall.monster.create(h) -> monster      h: as Hall.water.create has it (js/hall-water.js), and
//        come: I have come because of the push (?monster) · toVillage(id) -> there from wherever I am · sign() a guest wants to help · fruits(n) I have so many now
//   enter(room) · leave()      every room · drop()      the pistol is put away, without a word: another account, or something else begins
//   update(now)                every frame, also while a room is being built
//   on                         I have a pistol in my hand, or it is just ending before my eyes: nothing else in the hall begins by itself, and it takes nearly every tap
//   crowd                      the village's people are out of the way: some of them fight beside me
//   wants() · offer(left) -> 0 | 1      the button · first: it is in this village and I have no pistol yet: the button comes before all others, and stays while I walk · tap(hit) -> bool · hint() · keep(above) · loft · busy · isOpen, close()
//   greyFruit(zone)            fruits of this zone cannot be picked just now · holds(room) it is about in that room, or in the garden or the hall it belongs to · garden: it has the garden all of us share, so no water fight there
//
// IN THE GARDEN AND THE HALL (event.village 0, 2027-01-02): it is one appearance in two rooms, the garden's first zone and the first main room, and goes from one into the other in the middle of it.
// inIt(): I am in one of its rooms. here(): in the very one it is in. My pistol stays in my hand from one of them to the other (leave(next)), anywhere else it is put away.
//
// WHO IS ASKED WHEN. The database is asked once when the hall is open, and then at the moment it names (`next`): that is how everybody in the hall comes to
// know within seconds. While it is there: every TELL seconds by whoever has hit something, every IDLE seconds by whoever only stands in the village. A guest asks only in the village.
//
// HOW IT ENDS is the database's word. Without any answer the fight ends by itself as it looks (js/hall-monster-game.js) and is believed after UNSURE seconds. While it goes (closing)
// nothing new is listened to: what has come meanwhile is asked for right after. The card waits till nothing else is open; the fruits are given once, and said once (owed).
"use strict";
(function (H) {
  const { heading, turnTo } = H.util, P = H.monsterPlan, W = H.waterPlan;
  const on = s => !!(P && P.on(s) && H.monsterGame && H.monsterGame.create && H.monsterShow && H.monsterShow.create && H.monsterLand && H.monsterLand.create && H.monsterUi && H.monsterUi.create && H.monsterData);
  H.monster = { on, create };

  const IDLE = 7, PAUSED = 0.05, NEAR = 3.4;          // s between two questions of whoever only looks on · the longest step · m from a stain: the button to wash comes up
  const UNSURE = 10000, GOING = 12000, SOON = 2500, HOLD = 20000, LATE = 300000;      // ms: how long an end is asked for that nobody has confirmed · no end takes longer to look at · the card does not wait longer for an answer · so long all else waits for the card · then it does not come any more
  const pause = ms => new Promise(ok => setTimeout(ok, ms));

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, m = actors.me, rules = P.rules(settings), D = H.monsterData;
    const times = e => ({ total: (e && e.total) || rules.total, gather: (e && e.gather) || rules.gather });      // (one that an admin has called has its own times)
    let room = null, event = null, grey = null, bow = null, quiet = false, muted = false;              // what the database has said last
    let game = null, mode = null, asked = 0, nextAt = 0, shownAt = '', landAt = '', kept = false, asking = null, after = null, told = 0, lost = false, heard = 0, account = 0, unsure = 0, of = 0, going = false, last = 0, fireOn = false, soak = 0, at = null, come = !!h.come, used = [], closing = null, ending = false, owed = null, bad = 0, works3 = null;
    // asking: the question that is on its way · of: the village it was about · lost: the last telling has not arrived · heard: when the event was as it says · closing: it is going just now · going: on my way to it as soon as I can
    // mode: null | 'fight' | 'wash', what I have the pistol for · game: the fight as long as the thing is there, whether I am in it or not; or the little one of washing
    const show = H.monsterShow.create({ THREE, world, actors, settings, reduced }), land = H.monsterLand.create({ THREE, world, actors, settings, reduced, colorsOf: h.colorsOf });
    const ui = H.monsterUi.create({ stage: h.stage, mount: h.mount, row: h.row, hide: h.hide, sure: h.sure, sound, settings, reduced, rules,
      on: { go: toIt, arm: () => start(), stop: stop, fire: down => { fireOn = down; if (down) fire(); }, work: work => h.showWork(work), look, mute, join: () => h.sign() } });
    const aide = rules.cat && H.waterCat && H.waterCat.create ? H.waterCat.create({ ...h, yard: () => here() && !h.moving(), play: { give: (n, colors) => { const got = game && mode ? game.give(n, colors) : 0; if (got) { ui.cat(got); play('filled'); } return got; }, warn() {}, told: n => ui.cat(n) } }) : null;
    const line = H.monsterNet && H.monsterNet.create ? H.monsterNet.create({ me: () => (h.member() ? actors.selfId : null), server: H.mock && H.mockServer ? H.mockServer() : undefined, on: { shots: (id, list) => { if (game && game.heard) game.heard(id, list); }, n() {} } }) : null;
    function play(name, gain, later) { try { sound.play(name, gain, null, later); } catch (e) { /* an older sound file does not have it */ } }
    const village = () => (room && room.village) || 0, MAIN = 'main', spot = () => (!room ? '' : room.village ? `village:${room.village}` : room.id === P.roomOf(0) ? 'garden' : room.id === MAIN ? 'hall' : '');      // spot: where I am, as P.where() names it; '' anywhere it never comes
    const where = () => (!event ? '' : game && mode !== 'wash' ? game.room : P.where(event, rules, event.age + (performance.now() - heard) / 1000).room), placeOf = () => (where().startsWith('village') ? 'village' : where() || 'village');
    const inIt = () => !!event && (event.village ? village() === event.village : spot() === 'garden' || spot() === 'hall'), here = () => !!event && !!room && spot() === where(), greyHere = () => !!grey && village() === grey.village, alive = () => !!event && event.state === 'here';

    // ==================== what the database says ====================
    // One question at a time. Whoever must have a fresh answer (force) gets the next one; of those that wait there is only one.
    function one(f) { const p = asking = (async () => { const who = account, id = actors.selfId; try { await f(() => who === account && id === actors.selfId); } catch (e) { console.error('hall monster error:', e); } finally { if (asking === p) asking = null; asked = performance.now(); } })(); asked = performance.now(); return p; }
    function ask(force) {
      if (!h.known() || (!force && !h.member() && !village() && spot() !== 'garden' && !inIt() && !come)) return Promise.resolve();
      if (asking) return !force ? asking : after || (after = asking.then(() => { after = null; return ask(true); }));
      of = village(); return one(async mine => { const r = await D.look(of || undefined); if (mine()) { lost = false; learn(r); } });
    }
    function tell() {
      if (asking || closing || !game || !event || mode === 'wash' || !h.member()) return; const id = event.id, n = game.mine;
      one(async mine => { const r = await D.tell(id, n); if (!mine()) return; lost = !r.ok; if (r.ok && r.event && event && event.id === id) news(r.event, n); });
    }
    function learn(r) {
      if (!r || !r.ok) {
        const off = !!r && r.reason === 'off'; nextAt = off ? Infinity : performance.now() + 1000 * ((r && r.next) || 60);
        if (off && !alive() && !closing) { if (mode) disarm(); event = grey = bow = null; place(); } return;        // (one that is there is seen to its end)
      }
      quiet = !!r.quiet; muted = !!r.muted; nextAt = r.next == null ? performance.now() + 1800000 : performance.now() + Math.max(1, r.next) * 1000; ui.muted(muted);
      const was = grey && grey.id; bow = r.bow || null; grey = r.grey ? without(r.grey) : null; if (grey && grey.id === cleaned && !grey.stains.some(Boolean)) grey = null; news(r.event || null); place();
      if (grey && !was && !alive() && !closing && !ending) ui.news({ kind: 'grey', left: grey.left, far: !greyHere() }); if (!grey && was && mode === 'wash') clean(was);
      if (r.owed && r.owed !== owed && !closing) fruits(r.owed).then(q => { if (q && q.fruits > 0) say(tr('monsterOwed', { n: q.fruits }), 8); });        // (I had gone before it was over)
      if (come) { come = false; if (alive()) { if (!here()) going = true; } else if (!grey) say(tr('monsterGone'), 7); else if (!greyHere()) going = true; }
    }
    // What I am given for it. Asked for once; if the answer is lost, the database says at the next look that it still owes it to me.
    async function fruits(id) { owed = id; const who = account; let r = null; try { r = await D.result(id); } catch (e) { /* later then */ } if (who !== account) return null; if (!r || !r.ok) { if (owed === id) owed = null; return r; } if (r.have != null) h.fruits(r.have); return r; }
    // The game of one that is not there any more, without a word.
    function away() { if (mode === 'wash') return; if (mode) disarm(); game = null; show.end(null); h.folkBack(); }
    // An appearance, as it is just now.
    function news(e, mine) {
      if (closing) return; const same = e && event && e.id === event.id, before = same ? event.state : null;
      if (!e) {        // Over for so long that it is not spoken of any more: I have been away.
        if (!alive()) { event = null; return; } if (game && mode !== 'wash') { const how = grey && grey.id === event.id ? 'lost' : bow && bow.village === event.village ? 'won' : null; if (how) { end(how); return; } away(); }
        event = null; ui.news(null); return;
      }
      if (!same && alive()) away(); event = e; heard = performance.now(); if (same) told = Math.max(told, e.mine || 0);
      if (e.state !== 'here') { if (before !== 'here') return; if (game && mode !== 'wash') { game.sync(e, mine); end(e.state); } else if (!mode) ui.news({ kind: e.state, left: 0, far: !inIt(), id: e.id, place: placeOf() }); return; }
      if (!same) begin(); else if (!game) ready(); else if (mode !== 'wash') game.sync(e, mine);
      report();
    }
    // That it is there, and where: also when it has just gone into the hall.
    function report() {
      if (mode === 'wash' || closing || !alive()) return; const t = times(event), age = game ? game.age : event.age + (performance.now() - heard) / 1000, soon = age < t.gather;
      ui.news({ kind: soon ? 'come' : 'here', left: Math.max(0, (soon ? t.gather : t.total) - age), far: !here(), id: event.id, place: placeOf() });
    }

    // ==================== it is there ====================
    const rng = () => H.util.rng(Math.floor(Math.random() * 2 ** 31));
    function begin() { used = []; told = event.mine || 0; lost = false; if (mode === 'wash' && !inIt()) return; if (mode) disarm(); ready(); }        // (whoever washes another village goes on washing)
    // As long as it is there, there is its game, as old as it is by now.
    function ready() {
      if (game || closing || mode || !alive()) return; const now = performance.now(); event = { ...event, age: event.age + (now - heard) / 1000 }; heard = now; unsure = 0;
      game = H.monsterGame.create({ rules, land: H.gardenLand.catLand(P.zone(event.village)), rng: rng(), event, hall: event.village ? undefined : h.hallPlan() }); game.armed = false; if (inIt()) appear();
    }
    function appear() { stand(); if (!kept) show.begin(game).catch(failed); if (line && h.member() && !quiet) line.join(event.id); h.folkBack(); place(); }
    // Three artworks for the easels, the same for everybody: by the appearance, or by the day while the village is grey.
    function easels() {
      const id = inIt() ? event.id : grey ? grey.id : null; if (!id) return null; if (works3 && works3.id === id) return works3.list;
      const all = h.works(); if (!all.length) return null; const r = H.util.rng(H.util.hash ? H.util.hash(id) : [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7) >>> 0), pool = [...all].sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true })), list = [];
      while (list.length < 3 && pool.length) list.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); works3 = { id, list }; return list;
    }
    // What is seen of it, and what the place is like: in a village always, in the garden and the hall only while it is about (and as long as the tiny one runs, or the rainbow stands).
    const rain = () => spot() === 'garden' && !!bow && bow.village === 0 && bow.left > 0;
    function stand() {
      const s = spot(), there = !!s && !village() && inIt() && (alive() || !!closing), a = village() || there || (shownAt === s && show.busy) ? s : '', b = village() ? s : s === 'garden' && (there || rain() || (landAt && land.busy)) ? s : '';
      if (a !== shownAt) { shownAt = a; if (a) show.enter(a, game && mode !== 'wash' && game.room === a ? game.place || undefined : undefined); else show.leave(); }
      if (b !== landAt) { landAt = b; if (b) land.enter(village() || 'garden'); else land.leave(); }
    }
    function place(fresh) {
      stand(); if (landAt === 'garden') { land.easels(inIt() && (alive() || closing) && !(h.waterEasels && h.waterEasels()) ? easels() : null); if (!closing || fresh) land.bow(rain() ? 1 : 0); } if (!village()) return; const up = (here() && (alive() || closing)) || greyHere(); land.easels(up ? easels() : null); if (closing && !fresh) return;        // (colours come or go when it has gone)
      land.grey(greyHere() ? 1 : 0, greyHere() ? grey.stains : null); land.bow(bow && bow.village === village() && bow.left > 0 ? 1 : 0);
    }

    // ==================== with a pistol ====================
    const close = () => { if (!greyHere() || !grey.stains) return -1; let best = -1, d = NEAR; P.STAINS.forEach((q, i) => { const k = grey.stains[i] ? Math.hypot(q.x - m.x, q.z - m.z) - q.r : 99; if (k < d) { d = k; best = i; } }); return best; };
    const fight = () => here() && alive() && !closing && !!game && mode !== 'wash';
    let shown = false;
    // While it is there from any place in the village, also from a bench (h.putAway stands me up); a stain is washed where it lies.
    const wants = () => !mode && !closing && (fight() || (!m.seat && !m.hop && !(here() && alive()) && close() >= 0));
    function offer(left) { shown = left > 0 && wants(); ui.offer(shown ? { wash: !fight() } : null); return shown ? 1 : 0; }
    let starting = false;
    async function start(wanted) {        // wanted: the card at the end has been answered with "wash", wherever I stand
      if (mode || starting || closing || !h.known() || h.moving() || h.anyOpen() || !(wants() || (wanted === 'wash' && greyHere() && !m.hop)) || m.petting || (m.busy && /^(water|flower|pet|wand)$/.test(m.busy.name))) return;
      starting = true; const who = account, wash = !fight(), id = (wash ? grey : event).id; let yes = false;
      try { h.cover(); try { if (h.member()) yes = await ui.card({ ...rules, cat: !!aide }, wash, placeOf()); else await ui.signUp(wash); } finally { h.uncover(); }
        if (!yes || who !== account || mode || h.moving() || !(wash ? greyHere() && grey.id === id && !fight() : fight() && event.id === id)) return; arm(wash ? 'wash' : 'fight'); }
      catch (e) { failed(e); } finally { starting = false; }
    }
    function arm(as) {
      h.putAway(); say('', 0); mode = as; actors.brisk = true; fireOn = false; soak = 0; used = as === 'wash' ? [] : used;
      if (as === 'wash') { game = H.monster.washing({ rules, stains: () => (grey && grey.stains) || [], rng: rng(), onHit: washed }); show.begin(game).catch(failed); }
      game.armed = true; show.arm(true); if (as === 'fight') look(); ui.play(as); ui.news(null); if (aide) aide.begin(calm(game)); h.folkBack();
    }
    // (The cat's part knows a round of the water fight: for it there is one as long as I have a pistol.)
    const views = new WeakMap(); function calm(g) { if (!views.has(g)) views.set(g, Object.create(g, { phase: { get: () => 'play' } })); return views.get(g); }
    function disarm() {
      if (!mode) return; const was = mode; mode = null; fireOn = false; actors.brisk = false; actors.pace = 1; show.arm(false); show.ring(null); ui.play(null); if (aide) aide.end();
      if (game) game.armed = false; if (was === 'wash') { game = null; show.end(null); ready(); } h.folkBack();
    }
    function stop() { if (mode) { const was = mode; if (was === 'fight') tell(); disarm(); say(tr(was === 'wash' ? 'monsterWashLater' : 'monsterStopped'), 4); } }
    function drop() { come = going = false; if (mode) disarm(); if (ui.isOpen) { ui.close(); h.uncover(); } }
    function another() { const to = come || going; account++; event = null; drop(); come = to; if (line) line.leave(); event = grey = bow = game = closing = owed = cleaned = null; ending = lost = false; gone.clear(); show.end(null); nextAt = 0; asked = 0; ui.news(null); place(); }

    // Washing: a stain is gone when it has had its hits; the database hears of it then.
    // gone: what I have washed off. It stays away whatever an older answer says, unless the database has not taken it.
    const gone = new Map(), without = g => { const off = gone.get(g.id); return off ? { ...g, stains: g.stains.map((k, n) => k && !off.has(n)) } : g; };
    function washed(i, hits, color) {
      land.splash(i, hits, color); if (hits < P.WASH || !grey || !grey.stains[i]) return; const id = grey.id, who = account; if (!gone.has(id)) gone.set(id, new Set()); gone.get(id).add(i); grey = without(grey); play('point', 1, 0.05); place();
      D.wash(id, i).catch(() => ({ ok: false })).then(r => {
        if (who !== account) return; if (!r.ok) { if (gone.has(id)) gone.get(id).delete(i); if (cleaned === id) cleaned = null; ask(true); return; } if (!grey || grey.id !== id || cleaned === id) return;
        if (r.grey) { grey = without(r.grey); place(); } if (!r.grey || !grey.stains.some(Boolean)) clean(id);
      });
      if (!grey.stains.some(Boolean)) clean(id);
    }
    let cleaned = null;
    function clean(id) {
      if (cleaned === id) return; cleaned = id; const who = account; if (grey && grey.id === id) grey = { ...grey, stains: grey.stains.map(() => false) }; if (mode === 'wash') disarm(); play('horn'); say(tr('monsterClean'), 8); place();
      setTimeout(() => { if (who !== account) return; if (grey && grey.id === id) grey = null; place(); ask(true); }, 2600);
    }

    // ==================== the end ====================
    function end(how) { if (!closing && event && game && mode !== 'wash') over(how).catch(e => { console.error('hall monster error:', e); }); }
    async function over(how) {
      const at4 = placeOf(), it = closing = {}, who = account, mine = () => who === account, { id, village: home } = event, g = game, n = g.mine, took = mode === 'fight' || n > 0, at3 = here(), fighters = Math.max(event.fighters || 0, n ? 1 : 0), works = used.slice(); let prize = Promise.resolve(null);
      event = { ...event, state: how }; ending = at3; unsure = 0;
      try {
        try {
          if (mode) disarm(); if (line) line.leave(); if (at3) ui.news(null);
          if (how === 'won' && took && h.member()) { owed = id; prize = (told < n ? D.tell(id, n).catch(() => null) : Promise.resolve()).then(() => (mine() ? fruits(id) : null)); }
          const q = g.monster, c = world.camera.position; if (at3 && q && !h.anyOpen() && Math.abs(turnTo(heading(m.x, m.z, q.x, q.z), heading(c.x, c.z, m.x, m.z))) > 0.5) world.turnTo(heading(m.x, m.z, q.x, q.z), true);        // (nobody is to miss it)
          if (!at3) show.end(null); else { play(how === 'won' ? 'blotburst' : 'blotcome'); await Promise.race([show.end(how), pause(GOING)]); }
        } catch (e) { console.error('hall monster error:', e); }
        if (!mine()) return;
        closing = null; if (game === g) game = null; if (how === 'won') { bow = { village: home, left: P.BOW }; grey = null; } h.folkBack(); place(); await Promise.race([ask(true), pause(SOON)]);
        if (!took) { if (mine() && !mode) ui.news({ kind: how, left: 0, far: !inIt(), id, place: at4 }); return; }
        for (const from = performance.now(); mine() && (mode || h.anyOpen() || h.moving() || !h.quiet()); await pause(500)) { const t = performance.now() - from; if (t > HOLD) ending = false; if (t > LATE) { prize.then(r => { if (mine() && r && r.fruits > 0) say(tr('monsterOwed', { n: r.fruits }), 8); }); return; } }
        if (!mine()) return; h.cover(); let then = null; try { then = await ui.over({ how, fighters, works, prize, place: at4 }); } finally { h.uncover(); }
        if (then !== 'wash' || !mine()) return; ending = false; if (!grey) await ask(true); if (!mine() || !grey || mode) return; if (!greyHere()) { going = true; return; } await start('wash'); if (mode === 'wash') look();
      } finally { if (closing === it) closing = null; if (mine()) ending = false; }
    }

    // ==================== every picture ====================
    const mineNow = () => ({ x: m.x, z: m.z, yaw: m.yaw, vx: m.walking ? m.vx : 0, vz: m.walking ? m.vz : 0, here: !!spot() && !h.moving() && (mode === 'wash' || here()), room: spot() || 'elsewhere' });
    function fire() {
      if (!mode || !game || closing || h.moving() || h.anyOpen()) return; const to = game.aim(), my = game.players[0], had = my ? my.shots : 0;
      if (!game.fire()) { if (!had && fireOn && performance.now() - (fire.dry || 0) > 700) { fire.dry = performance.now(); play('dry'); } return; }
      if (to && !m.walking) { m.path = null; m.face = heading(m.x, m.z, to.x, to.z); } show.kick();
    }
    // In the hall there are no easels: the picture I stand before, again and again.
    let walled = null; function wall() {
      const art = h.gazing(), pic = art && world.picture(art.work); if (!pic) return null; if (!walled || walled.art !== art || walled.pic !== pic) { const c = h.colorsOf(pic); walled = { i: `w${art.work.id}`, art, pic, work: art.work, colors: c && c.length ? c : [W.COLOR.me] }; } return walled;
    }
    function fill(dt) {
      const e = mode && !h.moving() && !m.seat ? (spot() === 'hall' ? wall() : landAt ? land.before(m.x, m.z, m.yaw) : null) : null; if (!e) { soak = 0; at = null; return; } if (at !== e.i) { at = e.i; soak = 0; }
      if (!e.colors || !e.colors.length || !game.wants(e.work)) { soak = 0; return; }
      if (m.still < 0.05) return;        // (a step aside, out of the way of the ink: what has come so far stays, as long as I am near)
      soak += dt / rules.soak; if (soak < 1) return; soak = 0; const got = game.fill(e.work, e.colors); if (!got) return;
      play('filled'); if (!used.some(w => w.id === e.work.id)) used.push(e.work); const k = (village() ? P.EASELS : W.EASELS || [])[e.i] || m; actors.soak(e === walled ? e.art : { x: k.x, z: k.z, y: 1.1, work: e.work, ...(e.art || {}) }, e.colors); ui.filled(e.work, got, game.players[0].shots);
    }
    const loud = (x, z) => Math.max(0.12, 1 - Math.hypot(x - m.x, z - m.z) / 16);
    function tellAll(events) {
      for (const e of events) {
        if (e.type === 'room') { report(); if (here()) play('blotcome', 0.6); continue; } if (!here() && mode !== 'wash') continue;      // (what happens in the other room is not heard)
        if (e.type === 'come') play('blotcome', 0.8); else if (e.type === 'land') play('blotland', loud(e.x, e.z));
        else if (e.type === 'shot') play('squirt', e.by === 'me' ? 1 : 0.6 * loud(e.from.x, e.from.z)); else if (e.type === 'hit') { play('splat', e.by === 'me' ? 1 : 0.5 * loud(e.x, e.z)); if (e.by === 'me') { play('point', 0.7, 0.05); if (mode === 'fight' && H.tipsData) H.tipsData.did('monster'); } }
        else if (e.type === 'miss') play('plop', 0.6 * loud(e.x, e.z)); else if (e.type === 'ink') play('blotthrow', 0.8); else if (e.type === 'inked') { if (e.on === 'me') { play('splat'); ui.hit(); } } else if (e.type === 'splash') play('plop', 0.5 * loud(e.x, e.z));
        else if (e.type === 'stage') play('blotgulp'); else if (e.type === 'pop') play('point'); else if (e.type === 'last') play('tick');
      }
    }
    function update(now) { try { live(now); } catch (e) { failed(e); } }
    function live(now) {
      const gap = last ? Math.max(0, (now - last) / 1000) : 0; last = now; if (bow && bow.left > 0) { bow.left -= gap; if (bow.left <= 0) place(); } if (grey) { grey.left -= gap; if (grey.left <= 0) { grey = null; if (mode === 'wash') disarm(); place(); } }
      if (going && room && !h.moving()) { going = false; toIt(); }
      // ---- asking
      const there = alive() && !closing && !!game && mode !== 'wash', open = there && !game.sure && (game.phase === 'won' || game.phase === 'lost'); unsure = open ? unsure || now : 0;
      if (!asking && !closing && h.known()) {
        const since = (now - asked) / 1000, unsaid = there && h.member() && game.mine > told, due = there && (game.due || open);
        if (unsaid && !lost && (since > P.TELL || (since > 1 && due) || (since > 0.8 && game.left < 1.6))) tell(); else if (due && since > 1.5) ask(); else if (unsaid && since > P.TELL) ask();        // (what I have told was lost: is it still there?)
        else if (alive() && inIt() && since > IDLE) ask(); else if (now >= nextAt && (since > 5 || !asked) && !document.hidden) ask();
      }
      if (unsure && now - unsure > UNSURE) end(game.phase);
      const events = []; if (game && !closing) {
        // The time goes on whatever my phone is doing. A long sleep is not played back: the game goes at once to where it is by now.
        let left = Math.min(gap, 2); if (gap > 2 && mode !== 'wash') { game.update(gap, mineNow()); events.push(...game.events); left = 0; }
        while (left > 1e-4) { const dt = Math.min(PAUSED, left); const g = game; g.update(dt, mineNow()); for (const e of g.events) events.push(e); left -= dt; if (g !== game) break; }        // (the last stain is gone: there is no game any more)
        if (mode && game) { actors.pace = game.mult; fill(Math.min(gap, 0.1)); if (fireOn) fire(); for (const e of game.events) if (!events.includes(e)) events.push(e); if (mode === 'fight' && line && line.online) { const out = game.say(); if (out.length) line.say(out); } draw(); }
      }
      stand(); if (shownAt || landAt) { const seen = game ? Object.create(game, { events: { get: () => events } }) : null; if (shownAt) show.update(Math.min(gap, 0.12), inIt() || mode === 'wash' ? seen : null); if (landAt) land.update(Math.min(gap, 0.12)); if (inIt() || mode === 'wash') tellAll(events); if (aide && mode) { const v = calm(game); Object.defineProperty(v, 'events', { configurable: true, get: () => events }); aide.update(Math.min(gap, 0.12), v); } push(); }
    }
    // Where it is: the thing, or while it is still in the sea the water it comes out of. off(): from where the camera looks, to the left is more.
    const mark = () => { if (!game || !mode) return null; if (mode === 'fight') return here() ? game.monster || (game.place && game.place.SEA) || null : where() === 'hall' && spot() === 'garden' ? H.gardenPlan.GATES.hall : null; let best = null, d = 1e9; if (grey) P.STAINS.forEach((q, i) => { const k = grey.stains[i] ? Math.hypot(q.x - m.x, q.z - m.z) : 1e9; if (k < d) { d = k; best = q; } }); return best; }, off = q => { const c = world.camera.position; return turnTo(heading(c.x, c.z, q.x, q.z), heading(c.x, c.z, m.x, m.z)); };
    function look() { const q = mark(); if (q) world.turnTo(heading(m.x, m.z, q.x, q.z), true); }
    const seen = a => Math.abs(a) < Math.atan(Math.tan(world.camera.fov * Math.PI / 360) * world.camera.aspect) * 0.9;
    function draw() {
      const my = game.players[0], to = game.aim(), q = mark(), a = q ? off(q) : 0; show.ring(to ? to.id : null);
      ui.update({ ...(mode === 'wash' ? null : times(event)), phase: mode === 'wash' ? 'wash' : game.phase, left: game.left, done: game.done || 0, stage: game.stage || 1, fighters: game.fighters || 1, shots: my.shots, tank: rules.tank, colors: (my.colors || []).map(show.vivid), aim: !!to, soak: Math.min(1, soak), slow: my.slow > 0, stains: grey ? grey.stains.filter(Boolean).length : 0, cat: aide ? aide.state : null, way: q && !seen(a) ? -a : null, place: village() ? 'village' : spot() });
    }
    // Round an easel, and out of the monster's way, not through them.
    function push() {
      if (m.seat || m.hop || h.moving()) return;
      for (const b of landAt ? land.blocks : []) { const r = b.r + H.BODY_R, dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz); if (d >= r || d < 1e-3) continue; let a = Math.atan2(dx, dz); const to = m.path && m.path[0]; if (to) { const tx = to.x - b.x, tz = to.z - b.z, far = Math.hypot(tx, tz); if (far < r + 0.02) { const k = far > 1e-3 ? Math.atan2(tx, tz) : a; m.path[0] = { ...to, x: b.x + Math.sin(k) * (r + 0.03), z: b.z + Math.cos(k) * (r + 0.03) }; } a += (turnTo(Math.atan2(tx, tz), a) < 0 ? -1 : 1) * (r - d) / r; } m.x = b.x + Math.sin(a) * r; m.z = b.z + Math.cos(a) * r; }
      const out = here() && game && game.solid ? game.solid(m.x, m.z, H.BODY_R) : null; if (out) { const q = world.settle(out.x, out.z, H.BODY_R); m.x = q.x; m.z = q.z; }
    }
    function failed(e) { if (bad++ < 5) console.error('hall monster error:', e); try { if (mode) disarm(); } catch (e2) { mode = null; actors.brisk = false; actors.pace = 1; ui.play(null); } if (bad > 20) { game = null; event = null; nextAt = Infinity; } }

    // ==================== rooms, keys, taps ====================
    function toIt() { const id = alive() || !grey ? (event ? (where() === 'hall' ? MAIN : P.roomOf(event.village)) : null) : P.roomOf(grey.village); if (id && !(room && room.id === id)) h.toVillage(id); }
    async function mute(off) { const r = await D.mute(off); if (r.ok) { muted = r.muted; ui.muted(muted); } return r; }
    function enter(next) {
      room = next; const v = village(); if (kept && !inIt()) { kept = false; if (mode) disarm(); show.leave(); if (line) line.leave(); } place(true);
      if (inIt() && alive() && !closing) { if (game) appear(); else ready(); report(); } kept = false; if (v && (of !== v || performance.now() - asked > 3000)) ask(true);        // (the grey village and the bow are told of the one I am in)
    }
    // next: where I go. From the garden into the hall after it, or back, with the pistol in my hand.
    function leave(next) {
      kept = mode === 'fight' && !!event && !event.village && alive() && !closing && !!next && (next.id === MAIN || next.id === P.roomOf(0)); if (mode === 'fight') tell(); room = null; if (mode && !kept) disarm(); shown = false; fireOn = false; soak = 0; ui.offer(null); if (closing && ending) { ending = false; show.end(null); }
      if (shownAt) show.leave(kept); if (landAt) land.leave(); shownAt = landAt = ''; if (line && !kept) line.leave();
    }
    function tap(hit, ev) {
      if (!(village() || inIt()) || h.anyOpen()) return false; if (!mode && fight() && show.hit && show.hit(hit, ev)) { start(); return true; } if (!hit) return !!mode;
      if (mode && hit.kind === 'art' && spot() === 'hall') { h.toArt(hit.art); return true; }
      const e = landAt ? land.pick(hit, ev) : null; if (e) { const s = e.stand || P.EASELS[e.i].stand; if (!mode && m.still > 0.2 && Math.hypot(m.x - s.x, m.z - s.z) < 0.5) h.showWork(e.work); else { h.walk({ x: s.x, z: s.z, yaw: s.yaw }); world.turnTo(s.yaw); } return true; }
      return !!mode && !(hit.kind === 'floor' || hit.kind === 'door');
    }
    const FIRE = /^(Space|KeyF)$/;
    addEventListener('keydown', e => {
      if (!FIRE.test(e.code) || !mode || e.ctrlKey || e.metaKey || e.altKey || h.anyOpen() || document.querySelector('.modal-overlay.open')) return;
      const el = e.target && e.target.closest ? e.target : document.body; if (el.closest('input,textarea,select') || (e.code === 'Space' && h.keysOn() && el.closest('button,[role="button"]'))) return; e.preventDefault(); if (e.repeat) return; fireOn = true; fire();
    });
    addEventListener('keyup', e => { if (FIRE.test(e.code)) { if (fireOn && mode) e.preventDefault(); fireOn = false; } });
    for (const type of ['blur', 'pagehide']) addEventListener(type, () => { fireOn = false; }); addEventListener('pagehide', () => { if (line) line.leave(); }, { capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !closing && (alive() || performance.now() >= nextAt)) ask(); });

    const safe = f => (...a) => { try { return f(...a); } catch (e) { failed(e); } };        // (the hall goes on, whatever is wrong here)
    return {
      enter: safe(enter), leave: safe(leave), drop, another, update, wants, offer, tap, ask, start, hint: () => (mode || (inIt() && alive()) ? ui.hint() : null), close: () => ui.close(), menu: () => (h.member() ? ui.menu() : null), greyFruit: zone => !!grey && P.zone(grey.village) === zone, holds: r => !!r && alive() && (event.village ? r.village === event.village : r.id === P.roomOf(0) || r.id === MAIN), // For the water fight (js/hall-water.js): how long it still has the garden, and the hall, and how long until it is down there.
      get blot() { if (!event || event.village || !alive()) return null; const t = times(event), age = game && mode !== 'wash' ? game.age : event.age + (performance.now() - heard) / 1000; return { left: Math.max(0, t.total - age), lands: Math.max(0, t.gather - age) }; },
      keep: above => (shown && show.near ? { ...show.near, top: above } : null), get on() { return !!mode || ending; }, get first() { return !mode && !closing && !starting && h.known() && fight(); }, get crowd() { return inIt() && alive() && !!game && game.players.length > 1; }, get busy() { return !!mode || (!!(shownAt || landAt) && (!!show.busy || !!land.busy || (inIt() && alive()))); }, get isOpen() { return !!ui.isOpen; },
      get loft() { return mode && !closing ? (spot() === 'hall' ? 0.3 : 0.45) : 0; }, get game() { return game; }, get event() { return event; }, get grey() { return grey; }, show, land, ui, aide, line,
    };
  }

  // Washing a stain, as a game so small that it needs no file of its own: a pistol, and the ground. The same shape as Hall.monsterGame for js/hall-monster-show.js and the screen.
  H.monster.washing = ({ rules, stains, rng, onHit }) => {
    const me = { id: 'me', folk: false, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, here: true, shots: rules.tank, slow: 0, colors: [] }, hits = new Map(), air = []; let clock = 0, next = 0, events = []; const pick = () => W.TEAM[Math.floor(rng() * W.TEAM.length)]; while (me.colors.length < me.shots) me.colors.push(pick());
    const aim = () => { let best = null, least = 1e9; const now = stains(); P.STAINS.forEach((q, i) => { if (!now[i]) return; const d = Math.hypot(q.x - me.x, q.z - me.z), a = Math.abs(turnTo(heading(me.x, me.z, q.x, q.z), me.yaw)); if (d - q.r > 5 || (a > 1.1 && d - q.r > 1.2)) return; const k = d + a * 2; if (k < least) { least = k; best = { id: 's' + i, i, x: q.x, y: 0, z: q.z }; } }); return best; };
    const add = (n, colors) => { const got = Math.min(n, rules.tank - me.shots); for (let i = 0; i < got; i++) me.colors.push(colors[i % colors.length]); me.shots += got; if (got) events.push({ type: 'filled', by: 'me' }); return got; };
    return {
      monster: null, minions: [], phase: 'wash', age: null, left: 0, stage: 1, done: 0, fighters: 1, mult: 1, mine: 0, armed: true, players: [me], get events() { return events; }, aim, sync() {}, heard() {}, say: () => [], solid: () => null,
      update(dt, my) { events = []; clock += dt; next -= dt; Object.assign(me, my); for (const s of [...air]) { if (s.at > clock) continue; air.splice(air.indexOf(s), 1); events.push({ type: 'miss', by: 'me', x: s.x, z: s.z, color: s.color }); if (s.i >= 0 && stains()[s.i]) { const n = (hits.get(s.i) || 0) + 1; hits.set(s.i, n); onHit(s.i, n, s.color); } } },
      fire() {
        if (next > 0 || !me.here) return false; if (!me.shots) { events.push({ type: 'empty', by: 'me' }); return false; } next = W.GAP; me.shots--; const color = me.colors.shift() || pick(), to = aim(), f = H.util.forward(me.yaw), r = to ? P.STAINS[to.i].r * 0.5 * Math.sqrt(rng()) : 0, a = rng() * 6.283, x = to ? to.x + Math.cos(a) * r : me.x + f.x * 3, z = to ? to.z + Math.sin(a) * r : me.z + f.z * 3, t = W.FLY.base + W.FLY.per * Math.hypot(x - me.x, z - me.z);
        air.push({ at: clock + t, x, z, color, i: to ? to.i : -1 }); events.push({ type: 'shot', by: 'me', from: { x: me.x, z: me.z }, to: { x, y: 0, z }, t, color, for: null }); return true;
      },
      wants: () => me.shots < rules.tank, fill: (work, colors) => add(rules.shots, colors), give: (n, colors) => add(n, colors),
    };
  };
})(window.Hall);
