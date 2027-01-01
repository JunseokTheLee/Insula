// Hall.monster — the blot that eats colours, all of it together (2027-01-01). What it is, its rules and who makes what:
// js/hall-monster-plan.js. Used by js/hall.js, which goes on running the hall meanwhile: walking, doors, rooms.
//
// Hall.monster.create(h) -> monster      h: as Hall.water.create has it (js/hall-water.js), and
//        come: I have come because of the push (?monster) · toVillage(id) -> there from wherever I am · sign() a guest wants to help · fruits(n) I have so many now
//   enter(room) · leave()      every room · drop()      the pistol is put away, without a word: another account, or something else begins
//   update(now)                every frame, also while a room is being built
//   on                         I have a pistol in my hand, or it is just ending before my eyes: nothing else in the hall begins by itself, and it takes nearly every tap
//   crowd                      the village's people are out of the way: some of them fight beside me
//   wants() · offer(left) -> 0 | 1      the button · tap(hit) -> bool · hint() · keep(above) · loft · busy · isOpen, close()
//   greyFruit(zone)            fruits of this zone cannot be picked just now
//
// WHO IS ASKED WHEN. The database is asked once when the hall is open, and then at the moment it names (`next`): that is how everybody in the hall comes to
// know within seconds. While it is there: every TELL seconds by whoever has hit something, every IDLE seconds by whoever only stands in the village. A guest asks only in the village.
"use strict";
(function (H) {
  const { heading, turnTo } = H.util, P = H.monsterPlan, W = H.waterPlan;
  const on = s => !!(P && P.on(s) && H.monsterGame && H.monsterGame.create && H.monsterShow && H.monsterShow.create && H.monsterLand && H.monsterLand.create && H.monsterUi && H.monsterUi.create && H.monsterData);
  H.monster = { on, create };

  const IDLE = 7, PAUSED = 0.05, NEAR = 3.4;          // s between two questions of whoever only looks on · the longest step · m from a stain: the button to wash comes up

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, m = actors.me, rules = P.rules(settings), D = H.monsterData;
    let room = null, event = null, grey = null, bow = null, quiet = false, muted = false;              // what the database has said last
    let game = null, mode = null, asked = 0, nextAt = 0, asking = false, told = 0, last = 0, turn = 0, fireOn = false, soak = 0, at = null, come = !!h.come, used = [], closing = false, ending = false, owed = null, bad = 0, works3 = null;
    // mode: null | 'fight' | 'wash', what I have the pistol for · game: the fight as long as the thing is there, whether I am in it or not; or the little one of washing
    const show = H.monsterShow.create({ THREE, world, actors, settings, reduced }), land = H.monsterLand.create({ THREE, world, actors, settings, reduced, colorsOf: h.colorsOf });
    const ui = H.monsterUi.create({ stage: h.stage, mount: h.mount, row: h.row, hide: h.hide, sure: h.sure, sound, settings, reduced, rules,
      on: { go: toIt, arm: () => start(), stop: stop, fire: down => { fireOn = down; if (down) fire(); }, work: work => h.showWork(work), look, mute, join: () => h.sign() } });
    const aide = rules.cat && H.waterCat && H.waterCat.create ? H.waterCat.create({ ...h, yard: () => here() && !h.moving(), play: { give: (n, colors) => { const got = game && mode ? game.give(n, colors) : 0; if (got) { ui.cat(got); play('filled'); } return got; }, warn() {}, told: n => ui.cat(n) } }) : null;
    const line = H.monsterNet && H.monsterNet.create ? H.monsterNet.create({ me: () => (h.member() ? actors.selfId : null), server: H.mock && H.mockServer ? H.mockServer() : undefined, on: { shots: (id, list) => { if (game && game.heard) game.heard(id, list); }, n() {} } }) : null;
    function play(name, gain, later) { try { sound.play(name, gain, null, later); } catch (e) { /* an older sound file does not have it */ } }
    const village = () => (room && room.village) || 0, here = () => !!event && village() === event.village, greyHere = () => !!grey && village() === grey.village, alive = () => !!event && event.state === 'here';

    // ==================== what the database says ====================
    async function ask(force) {
      if (asking || (!force && !h.member() && !village())) return; asking = true; asked = performance.now(); const mark = actors.selfId;
      try { const r = await D.look(village() || undefined); if (mark === actors.selfId) learn(r); } catch (e) { console.error('hall monster error:', e); } finally { asking = false; asked = performance.now(); }
    }
    async function tell() {
      if (asking || !game || !event || mode === 'wash') return; asking = true; told = game.mine; asked = performance.now(); const id = event.id;
      try { const r = await D.tell(id, told); if (r.ok && event && event.id === id) news(r.event, told); } catch (e) { console.error('hall monster error:', e); } finally { asking = false; asked = performance.now(); }
    }
    function learn(r) {
      if (!r || !r.ok) { nextAt = performance.now() + 60000; if (r && r.reason === 'off') nextAt = Infinity; return; }
      quiet = !!r.quiet; muted = !!r.muted; bow = r.bow || null; nextAt = r.next == null ? performance.now() + 1800000 : performance.now() + Math.max(1, r.next) * 1000; ui.muted(muted);
      const was = grey && grey.id; grey = r.grey || null; news(r.event || null); place();
      if (grey && !was && !alive() && !ending) ui.news({ kind: 'grey', left: grey.left, far: !greyHere() }); if (!grey && was && mode === 'wash') clean();
      if (r.owed && r.owed !== owed && !closing) { owed = r.owed; D.result(owed).then(q => { if (q && q.ok && q.fruits > 0) { if (q.have != null) h.fruits(q.have); say(tr('monsterOwed', { n: q.fruits }), 8); } }).catch(() => {}); }        // (I had gone before it was over)
      if (come) { come = false; if (alive()) { if (!here()) toIt(); } else if (!grey) say(tr('monsterGone'), 7); else if (!greyHere()) toIt(); }
    }
    // An appearance, as it is just now.
    function news(e, mine) {
      const same = e && event && e.id === event.id;
      if (!e) { if (game && mode !== 'wash' && !closing) { if (alive()) { end('lost'); } } if (!closing) event = null; return; }
      const before = same ? event.state : null; event = e;
      if (e.state !== 'here') { if (game && same && before === 'here' && mode !== 'wash') { game.sync(e, mine); end(e.state); } return; }
      if (!same) begin(); else if (game && mode !== 'wash') game.sync(e, mine);
      ui.news({ kind: e.age < rules.gather ? 'come' : 'here', left: Math.max(0, (e.age < rules.gather ? rules.gather : rules.total) - e.age), far: !here(), id: e.id });
    }

    // ==================== it is there ====================
    const rng = () => H.util.rng(Math.floor(Math.random() * 2 ** 31));
    function begin() {
      if (mode === 'wash') disarm(); turn++; closing = false; used = []; told = event.mine || 0;
      game = H.monsterGame.create({ rules, land: H.gardenLand.catLand(P.zone(event.village)), rng: rng(), event }); game.armed = false;
      if (here()) appear();
    }
    function appear() { show.begin(game).catch(failed); if (line && h.member() && !quiet) line.join(event.id); h.folkBack(); place(); }
    // Three artworks for the easels, the same for everybody: by the appearance, or by the day while the village is grey.
    function easels() {
      const id = event ? event.id : grey ? grey.id : null; if (!id) return null; if (works3 && works3.id === id) return works3.list;
      const all = h.works(); if (!all.length) return null; const r = H.util.rng(H.util.hash ? H.util.hash(id) : [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7) >>> 0), pool = [...all].sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true })), list = [];
      while (list.length < 3 && pool.length) list.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); works3 = { id, list }; return list;
    }
    function place() {
      if (!village()) return; const up = (here() && (alive() || closing)) || greyHere();
      land.easels(up ? easels() : null); land.grey(greyHere() ? 1 : 0, greyHere() ? grey.stains : null); land.bow(bow && bow.village === village() && bow.left > 0 ? 1 : 0);
    }

    // ==================== with a pistol ====================
    const close = () => { if (!greyHere() || !grey.stains) return -1; let best = -1, d = NEAR; P.STAINS.forEach((q, i) => { const k = grey.stains[i] ? Math.hypot(q.x - m.x, q.z - m.z) - q.r : 99; if (k < d) { d = k; best = i; } }); return best; };
    const fight = () => here() && alive() && !closing && !!game && mode !== 'wash';
    let shown = false;
    const wants = () => !mode && !m.seat && !m.hop && (fight() || (!alive() && close() >= 0));
    function offer(left) { shown = left > 0 && wants(); ui.offer(shown ? { wash: !fight() } : null); return shown ? 1 : 0; }
    let starting = false;
    async function start(wanted) {        // wanted: the card at the end has been answered with "wash", wherever I stand
      if (mode || starting || h.moving() || h.anyOpen() || !(wants() || (wanted === 'wash' && greyHere() && !m.seat && !m.hop))) return; if (!h.member()) { ui.signUp(); return; }
      starting = true; const mark = turn, wash = !fight();
      try { h.cover(); const yes = await ui.card({ ...rules, cat: !!aide }, wash); h.uncover(); if (!yes || mark !== turn || !village()) return; if (wash ? !greyHere() : !fight()) return; arm(wash ? 'wash' : 'fight'); }
      catch (e) { failed(e); } finally { starting = false; h.uncover(); }
    }
    function arm(as) {
      h.putAway(); say('', 0); mode = as; actors.brisk = true; fireOn = false; soak = 0; used = as === 'wash' ? [] : used;
      if (as === 'wash') { turn++; game = H.monster.washing({ rules, stains: () => (grey && grey.stains) || [], rng: rng(), onHit: washed }); show.begin(game).catch(failed); }
      game.armed = true; show.arm(true); if (as === 'fight') look(); ui.play(as); ui.news(null); if (aide) aide.begin(calm(game)); h.folkBack();
    }
    // (The cat's part knows a round of the water fight: for it there is one as long as I have a pistol.)
    const views = new WeakMap(); function calm(g) { if (!views.has(g)) views.set(g, Object.create(g, { phase: { get: () => 'play' } })); return views.get(g); }
    function disarm() {
      if (!mode) return; const was = mode; mode = null; fireOn = false; actors.brisk = false; actors.pace = 1; show.arm(false); show.ring(null); ui.play(null); if (aide) aide.end();
      if (game) game.armed = false; if (was === 'wash') { game = null; show.end(null); if (here() && alive()) begin(); } h.folkBack();
    }
    function stop() { if (mode) { const was = mode; if (was === 'fight') tell(); disarm(); say(tr(was === 'wash' ? 'monsterWashLater' : 'monsterStopped'), 4); } }
    function drop() { come = false; if (mode) disarm(); if (ui.isOpen) { ui.close(); h.uncover(); } }
    function another() { drop(); if (line) line.leave(); event = grey = bow = null; game = null; turn++; closing = false; show.end(null); nextAt = 0; asked = 0; ui.news(null); place(); }

    // Washing: a stain is gone when it has had its hits; the database hears of it then.
    function washed(i, hits, color) {
      land.splash(i, hits, color); if (hits < P.WASH || !grey) return; const id = grey.id; grey = { ...grey, stains: grey.stains.map((k, n) => k && n !== i) }; play('point', 1, 0.05); place();
      D.wash(id, i).then(r => { if (!r.ok || !grey || grey.id !== id) return; const mine = grey.stains; grey = r.grey ? { ...r.grey, stains: r.grey.stains.map((k, n) => k && mine[n]) } : null; if (!grey) clean(); else place(); }).catch(() => {});
      if (!grey.stains.some(Boolean)) clean();
    }
    let cleaned = null;
    function clean() { const id = grey && grey.id; if (id && cleaned === id) return; cleaned = id; if (grey) grey = { ...grey, stains: grey.stains.map(() => false) }; if (mode === 'wash') disarm(); play('horn'); say(tr('monsterClean'), 8); setTimeout(() => { if (grey && grey.id === id) grey = null; place(); ask(true); }, 2600); place(); }

    // ==================== the end ====================
    async function end(how) { if (closing || !event || !game) return; ending = here(); try { await over(how); } finally { ending = false; } }
    async function over(how) {
      closing = true; const mark = turn, id = event.id, mine = game.mine, took = mode === 'fight' || mine > 0, at3 = here(), fighters = Math.max(event.fighters || 0, mine ? 1 : 0), works = used.slice(); if (mode === 'fight') disarm(); if (line) line.leave();
      const prize = how === 'won' && took && h.member() ? (told < mine ? D.tell(id, mine).catch(() => null) : Promise.resolve()).then(() => D.result(id)).then(r => { if (r && r.ok && r.have != null) h.fruits(r.have); return r; }) : Promise.resolve(null);
      const q = game.monster; const c = world.camera.position; if (at3 && q && !h.anyOpen() && Math.abs(turnTo(heading(m.x, m.z, q.x, q.z), heading(c.x, c.z, m.x, m.z))) > 0.5) world.turnTo(heading(m.x, m.z, q.x, q.z), true);        // (nobody is to miss it)
      if (at3) { play(how === 'won' ? 'blotburst' : 'blotcome'); await show.end(how).catch(() => {}); } if (mark !== turn) return;
      game = null; closing = false; h.folkBack(); nextAt = 0; if (how === 'won' && at3) bow = { village: event.village, left: P.BOW }; await ask(true); place();
      if (mark !== turn) return;
      if (!took) { ui.news({ kind: how, left: 0, far: !at3, id }); return; }
      for (let i = 0; i < 40 && (h.anyOpen() || h.moving() || !h.quiet()); i++) await new Promise(ok => setTimeout(ok, 500)); if (mark !== turn) return;
      h.cover(); let then = null; try { then = await ui.over({ how, fighters, works, prize }); } catch (e) { console.error('hall monster error:', e); } h.uncover();
      if (then === 'wash' && mark === turn) { ending = false; await start('wash'); if (mode === 'wash') look(); }
    }

    // ==================== every picture ====================
    const mineNow = () => ({ x: m.x, z: m.z, yaw: m.yaw, vx: m.walking ? m.vx : 0, vz: m.walking ? m.vz : 0, here: !!village() && !h.moving() && (mode === 'wash' || here()) });
    function fire() {
      if (!mode || !game || closing || h.moving() || h.anyOpen()) return; const to = game.aim(), my = game.players[0], had = my ? my.shots : 0;
      if (!game.fire()) { if (!had && fireOn && performance.now() - (fire.dry || 0) > 700) { fire.dry = performance.now(); play('dry'); } return; }
      if (to && !m.walking) { m.path = null; m.face = heading(m.x, m.z, to.x, to.z); } show.kick();
    }
    function fill(dt) {
      const e = mode && !h.moving() && !m.seat ? land.before(m.x, m.z, m.yaw) : null; if (!e) { soak = 0; at = null; return; } if (at !== e.i) { at = e.i; soak = 0; }
      const all = (works3 && works3.list) || [e.work]; if (m.still < 0.05 || !e.colors || !e.colors.length || !game.wants(e.work, all)) { soak = 0; return; }
      soak += dt / rules.soak; if (soak < 1) return; soak = 0; const got = game.fill(e.work, e.colors, all); if (!got) return;
      play('filled'); if (!used.some(w => w.id === e.work.id)) used.push(e.work); actors.soak({ x: P.EASELS[e.i].x, z: P.EASELS[e.i].z, y: 1.1, work: e.work, ...(e.art || {}) }, e.colors); ui.filled(e.work, got, game.players[0].shots);
    }
    const loud = (x, z) => Math.max(0.12, 1 - Math.hypot(x - m.x, z - m.z) / 16);
    function tellAll(events) {
      for (const e of events) {
        if (e.type === 'come') play('blotcome', 0.8); else if (e.type === 'land') play('blotland', loud(e.x, e.z));
        else if (e.type === 'shot') play('squirt', e.by === 'me' ? 1 : 0.6 * loud(e.from.x, e.from.z)); else if (e.type === 'hit') { play('splat', e.by === 'me' ? 1 : 0.5 * loud(e.x, e.z)); if (e.by === 'me') play('point', 0.7, 0.05); }
        else if (e.type === 'miss') play('plop', 0.6 * loud(e.x, e.z)); else if (e.type === 'ink') play('blotthrow', 0.8); else if (e.type === 'inked') { if (e.on === 'me') { play('splat'); ui.hit(); } } else if (e.type === 'splash') play('plop', 0.5 * loud(e.x, e.z));
        else if (e.type === 'stage') play('blotgulp'); else if (e.type === 'pop') play('point'); else if (e.type === 'last') play('tick');
      }
    }
    function update(now) { try { live(now); } catch (e) { failed(e); } }
    function live(now) {
      const gap = Math.min(30, Math.max(0, (now - last) / 1000)); last = now; if (bow && bow.left > 0) { bow.left -= gap; if (bow.left <= 0) place(); } if (grey) { grey.left -= gap; if (grey.left <= 0) { grey = null; if (mode === 'wash') disarm(); place(); } }
      // ---- asking
      if (!asking && !closing && h.known()) {
        const since = (now - asked) / 1000;
        if (alive() && game && mode !== 'wash' && ((game.mine > told && (since > P.TELL || (game.left < 1.6 && since > 0.8))) || (game.due && since > 1))) tell(); else if (alive() && here() && since > IDLE) ask(); else if (now >= nextAt && (since > 5 || !asked) && !document.hidden) ask();
      }
      const events = []; if (game) {
        // The time goes on whatever my phone is doing. A long sleep is not played back: the game is told how late it is.
        let left = Math.min(gap, 2); if (gap > 2 && event && game.sync && mode !== 'wash') { event = { ...event, age: event.age + gap }; game.sync(event); left = PAUSED; }
        while (left > 1e-4) { const dt = Math.min(PAUSED, left); const g = game; g.update(dt, mineNow()); for (const e of g.events) events.push(e); left -= dt; if (g !== game) break; }        // (the last stain is gone: there is no game any more)
        if (mode && game) { actors.pace = game.mult; fill(Math.min(gap, 0.1)); if (fireOn) fire(); for (const e of game.events) if (!events.includes(e)) events.push(e); if (mode === 'fight' && line && line.online) { const out = game.say(); if (out.length) line.say(out); } draw(); }
      }
      const inVillage = !!village(); if (inVillage) { const seen = game ? Object.create(game, { events: { get: () => events } }) : null; show.update(Math.min(gap, 0.12), here() || mode === 'wash' ? seen : null); land.update(Math.min(gap, 0.12)); if (here() || mode === 'wash') tellAll(events); if (aide && mode) { const v = calm(game); Object.defineProperty(v, 'events', { configurable: true, get: () => events }); aide.update(Math.min(gap, 0.12), v); } push(); }
      if (game && game.age != null && alive() && game.age >= rules.total + 1.5 && !asking && !closing && now - asked > 2500) ask(true);       // it should be over by now
    }
    // Where it is: the thing, or while it is still in the sea the water it comes out of. off(): from where the camera looks, to the left is more.
    const mark = () => { if (!game || !mode) return null; if (mode === 'fight') return game.monster || P.SEA; let best = null, d = 1e9; if (grey) P.STAINS.forEach((q, i) => { const k = grey.stains[i] ? Math.hypot(q.x - m.x, q.z - m.z) : 1e9; if (k < d) { d = k; best = q; } }); return best; }, off = q => { const c = world.camera.position; return turnTo(heading(c.x, c.z, q.x, q.z), heading(c.x, c.z, m.x, m.z)); };
    function look() { const q = mark(); if (q) world.turnTo(heading(m.x, m.z, q.x, q.z), true); }
    const seen = a => Math.abs(a) < Math.atan(Math.tan(world.camera.fov * Math.PI / 360) * world.camera.aspect) * 0.9;
    function draw() {
      const my = game.players[0], to = game.aim(), q = mark(), a = q ? off(q) : 0; show.ring(to ? to.id : null);
      ui.update({ phase: mode === 'wash' ? 'wash' : game.phase, left: game.left, done: game.done || 0, stage: game.stage || 1, fighters: game.fighters || 1, shots: my.shots, tank: rules.tank, colors: (my.colors || []).map(show.vivid), aim: !!to, soak: Math.min(1, soak), slow: my.slow > 0, stains: grey ? grey.stains.filter(Boolean).length : 0, cat: aide ? aide.state : null, way: q && !seen(a) ? -a : null });
    }
    // Round an easel, and out of the monster's way, not through them.
    function push() {
      if (m.seat || m.hop || h.moving()) return;
      for (const b of land.blocks) { const r = b.r + H.BODY_R, dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz); if (d >= r || d < 1e-3) continue; let a = Math.atan2(dx, dz); const to = m.path && m.path[0]; if (to) { const tx = to.x - b.x, tz = to.z - b.z, far = Math.hypot(tx, tz); if (far < r + 0.02) { const k = far > 1e-3 ? Math.atan2(tx, tz) : a; m.path[0] = { ...to, x: b.x + Math.sin(k) * (r + 0.03), z: b.z + Math.cos(k) * (r + 0.03) }; } a += (turnTo(Math.atan2(tx, tz), a) < 0 ? -1 : 1) * (r - d) / r; } m.x = b.x + Math.sin(a) * r; m.z = b.z + Math.cos(a) * r; }
      const out = here() && game && game.solid ? game.solid(m.x, m.z, H.BODY_R) : null; if (out) { const q = world.settle(out.x, out.z, H.BODY_R); m.x = q.x; m.z = q.z; }
    }
    function failed(e) { if (bad++ < 5) console.error('hall monster error:', e); try { if (mode) disarm(); } catch (e2) { mode = null; actors.brisk = false; actors.pace = 1; ui.play(null); } if (bad > 20) { game = null; event = null; nextAt = Infinity; } }

    // ==================== rooms, keys, taps ====================
    function toIt() { const v = event ? event.village : grey ? grey.village : 0; if (v) h.toVillage(P.roomOf(v)); }
    async function mute(off) { const r = await D.mute(off); if (r.ok) { muted = r.muted; ui.muted(muted); } return r; }
    function enter(next) {
      room = next; const v = village(); if (v) { land.enter(v); show.enter(v); } place();
      if (here() && game && alive()) { appear(); const soon = game.phase === 'coming'; ui.news({ kind: soon ? 'come' : 'here', left: Math.max(0, (soon ? rules.gather : rules.total) - game.age), far: false, id: event.id }); } if (v && performance.now() - asked > 3000) ask(true);
    }
    function leave() { if (mode) { if (mode === 'fight') tell(); disarm(); } shown = false; ui.offer(null); if (village()) { show.leave(); land.leave(); if (line) line.leave(); } room = null; }
    function tap(hit, ev) {
      if (!village() || h.anyOpen()) return false; if (!mode && fight() && show.hit && show.hit(hit, ev)) { start(); return true; } if (!hit) return !!mode;
      const e = land.pick(hit, ev); if (e) { const s = P.EASELS[e.i].stand; if (!mode && m.still > 0.2 && Math.hypot(m.x - s.x, m.z - s.z) < 0.5) h.showWork(e.work); else { h.walk({ x: s.x, z: s.z, yaw: s.yaw }); world.turnTo(s.yaw); } return true; }
      return !!mode && !(hit.kind === 'floor' || hit.kind === 'door');
    }
    const FIRE = /^(Space|KeyF)$/;
    addEventListener('keydown', e => {
      if (!FIRE.test(e.code) || !mode || e.ctrlKey || e.metaKey || e.altKey || h.anyOpen() || document.querySelector('.modal-overlay.open')) return;
      const el = e.target && e.target.closest ? e.target : document.body; if (el.closest('input,textarea,select') || (e.code === 'Space' && h.keysOn() && el.closest('button,[role="button"]'))) return; e.preventDefault(); if (e.repeat) return; fireOn = true; fire();
    });
    addEventListener('keyup', e => { if (FIRE.test(e.code)) { if (fireOn && mode) e.preventDefault(); fireOn = false; } });
    for (const type of ['blur', 'pagehide']) addEventListener(type, () => { fireOn = false; }); addEventListener('pagehide', () => { if (line) line.leave(); }, { capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && (alive() || performance.now() >= nextAt)) ask(); });

    return {
      enter, leave, drop, another, update, wants, offer, tap, ask, start, hint: () => (mode || (here() && alive()) ? ui.hint() : null), close: () => ui.close(), menu: () => (h.member() ? ui.menu() : null), greyFruit: zone => !!grey && P.zone(grey.village) === zone,
      keep: above => (shown && show.near ? { ...show.near, top: above } : null), get on() { return !!mode || ending; }, get crowd() { return here() && alive() && !!game && game.players.length > 1; }, get busy() { return !!mode || (!!village() && (!!show.busy || !!land.busy || (here() && alive()))); }, get isOpen() { return !!ui.isOpen; },
      get loft() { return mode && !closing ? 0.45 : 0; }, get game() { return game; }, get event() { return event; }, get grey() { return grey; }, show, land, ui, aide, line,
    };
  }

  // Washing a stain, as a game so small that it needs no file of its own: a pistol, and the ground. The same shape as Hall.monsterGame for js/hall-monster-show.js and the screen.
  H.monster.washing = ({ rules, stains, rng, onHit }) => {
    const me = { id: 'me', folk: false, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, here: true, shots: rules.tank, slow: 0, colors: [] }, hits = new Map(), air = []; let clock = 0, next = 0, used = new Set(), events = []; const pick = () => W.TEAM[Math.floor(rng() * W.TEAM.length)]; while (me.colors.length < me.shots) me.colors.push(pick());
    const aim = () => { let best = null, least = 1e9; const now = stains(); P.STAINS.forEach((q, i) => { if (!now[i]) return; const d = Math.hypot(q.x - me.x, q.z - me.z), a = Math.abs(turnTo(heading(me.x, me.z, q.x, q.z), me.yaw)); if (d - q.r > 5 || (a > 1.1 && d - q.r > 1.2)) return; const k = d + a * 2; if (k < least) { least = k; best = { id: 's' + i, i, x: q.x, y: 0, z: q.z }; } }); return best; };
    const add = (n, colors) => { const got = Math.min(n, rules.tank - me.shots); for (let i = 0; i < got; i++) me.colors.push(colors[i % colors.length]); me.shots += got; if (got) events.push({ type: 'filled', by: 'me' }); return got; };
    return {
      monster: null, minions: [], phase: 'wash', age: null, left: 0, stage: 1, done: 0, fighters: 1, mult: 1, mine: 0, armed: true, players: [me], get events() { return events; }, aim, sync() {}, heard() {}, say: () => [], solid: () => null,
      update(dt, my) { events = []; clock += dt; next -= dt; Object.assign(me, my); for (const s of [...air]) { if (s.at > clock) continue; air.splice(air.indexOf(s), 1); events.push({ type: 'miss', by: 'me', x: s.x, z: s.z, color: s.color }); if (s.i >= 0 && stains()[s.i]) { const n = (hits.get(s.i) || 0) + 1; hits.set(s.i, n); onHit(s.i, n, s.color); } } },
      fire() {
        if (next > 0 || !me.here) return false; if (!me.shots) { events.push({ type: 'empty', by: 'me' }); return false; } next = W.GAP; me.shots--; const color = me.colors.shift() || pick(), to = aim(), f = H.util.forward(me.yaw), r = to ? P.STAINS[to.i].r * 0.5 * Math.sqrt(rng()) : 0, a = rng() * 6.283, x = to ? to.x + Math.cos(a) * r : me.x + f.x * 3, z = to ? to.z + Math.sin(a) * r : me.z + f.z * 3, t = W.FLY.base + W.FLY.per * Math.hypot(x - me.x, z - me.z);
        air.push({ at: clock + t, x, z, color, i: to ? to.i : -1 }); events.push({ type: 'shot', by: 'me', from: { x: me.x, z: me.z }, to: { x, y: 0, z }, t, color, for: null }); return true;
      },
      wants: (work, all) => me.shots < rules.tank && (!used.has(work.id) || all.every(w => used.has(w.id))), fill(work, colors, all) { if (used.has(work.id) && all.every(w => used.has(w.id))) used = new Set(); used.add(work.id); return add(rules.shots, colors); }, give: (n, colors) => add(n, colors),
    };
  };
})(window.Hall);
