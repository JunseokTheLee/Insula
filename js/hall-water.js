// Hall.water — the water fight in the garden, all of it together (2026-12-31). What it is, its rules and who
// makes what: js/hall-water-plan.js. Used by js/hall.js, which goes on running the hall meanwhile: walking,
// doors, rooms. A round goes with me from the garden into the hall and back, so it is not part of any room.
//
// Hall.water.create(h) -> water      h: as js/hall-cat-plan.js has it, THE SCREENS, and
//        colorsOf(work) -> ['#rrggbb', …] · put away() what I am at: eating, dancing, a hand, the can · folkBack() the village's people may be seen
//        again, or not (water.crowd) · showWork(work) seen large · keysOn() the focus came to where it is by the keyboard · paletteOf(img) -> ['#rrggbb', …], left out: one colour a picture
//        blot() -> null | { left, lands }   the big blot (js/hall-monster-plan.js) is in the garden's appearance: coming, in the garden, or gone on from there into the hall. left: seconds it stays at most; lands: till it is on
//        the grass, 0 from then on. Asked every frame; left out: there is none. As long as it is there nothing begins, and the practice that is on ends when it lands (the database sees to the rounds among members)
//   enter(room) · leave()      every room · drop()      out of the round, without a word: another account, somewhere the round cannot go
//   update(now)                every frame, also while a room is being built: a round among members does not wait for anybody
//   on                         a round is under way (its countdown, its end): nothing else in the hall begins by itself
//   crowd                      the village's people are players now, or simply out of the way: js/hall.js hides them
//   wants() · offer(left) -> 0 | 1     the button at the basket · tap(hit, ev) -> bool     while a round is on it takes nearly every tap
//   asks                       one of the two small cards before a round is there: no other word comes up in its place · heard(id, act)             somebody opens one: { type: 'water', do: 'open', … } · hint() · keep(above) · busy · isOpen, close()
//   easeled                    my three easels stand, or are still going down: the blot's are in the same places (waterPlan.EASELS) and wait till this is false
"use strict";
(function (H) {
  const { heading } = H.util, P = H.waterPlan, G = H.gardenPlan;
  const on = s => !!(P && P.on(s) && H.waterGame && H.waterGame.create && H.waterShow && H.waterShow.create && H.waterUi && H.waterUi.create);
  H.water = { on, create };

  const CHEER = 2600;                 // ms everybody is glad before the card comes up
  const LONG = 0.5;                   // s: a longer gap was a phone in a pocket: practice waits for me
  const PAUSED = 0.05;

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, m = actors.me, rules = P.rules(settings), asked = new URLSearchParams(location.search);
    if (H.mock) { const s = Number(asked.get('water')), n = Number(asked.get('waterfolk')); if (s >= 10) rules.seconds = Math.min(300, s); if (n >= 1) rules.folk = Math.min(3, n); }
    const inside = () => !!room && (room.kind === 'main' || room.kind === 'artist'), outdoors = () => !!room && room.kind === 'garden' && !room.village && G.zoneOf(room.id) === P.BASKET.zone;
    const same = room => !!room && (room.kind === 'main' || room.kind === 'artist' || (room.kind === 'garden' && !room.village));       // where a round can go
    let room = null, round = null, last = 0, calm = 0, fireOn = false, turn = 0, held = null;
    // round: { kind: 'folk' | 'members', game, names, seen: a view of the game with all the events of one picture, soak, art, over }

    const show = H.waterShow.create({ THREE, world, actors, settings, reduced });
    const ui = H.waterUi.create({ stage: h.stage, mount: h.mount, row: h.row, hide: h.hide, sure: h.sure, sound, settings, reduced, onStart: start, onFire: down => { fireOn = down; if (down) fire(); }, onStop: stop, onWork: work => h.showWork(work),
      onJoin: join, onDecline: () => { if (line) line.decline(); ui.invite(null); }, onGo: () => { if (line) line.go(); } });
    const aide = rules.cat && H.waterCat && H.waterCat.create ? H.waterCat.create({ ...h, play: { give: (n, colors) => { if (round) { const got = round.game.give(n, colors); if (got) { ui.cat(got); play('filled'); } return got; } return 0; }, warn: id => warn(id), told: n => ui.cat(n) } }) : null;
    // Members against one another (js/hall-water-net.js); null: practice is all there is.
    const line = P.members(settings) && H.waterNet && H.waterNet.create && H.waterData ? H.waterNet.create({ settings, me: () => (h.member() ? actors.selfId : null), garden: h.net, data: H.waterData, server: H.mock && H.mockServer ? H.mockServer() : undefined,
      on: { lobby: showLobby, begin: beginMembers, message: (id, msg) => { if (round && round.kind === 'members') round.game.heard(id, msg); }, gone: id => { if (round && round.kind === 'members') round.game.gone(id); }, lost: () => { held = null; if (round && round.kind === 'members' && !round.over) { say(tr('waterLost'), 6); drop(); } } } }) : null;
    // The three easels in the garden, as long as a round goes on (js/hall-monster-land.js). Made with the first round: till then they cost nothing.
    let easels = null; const stands = () => easels || (easels = H.monsterLand && H.monsterLand.easels ? H.monsterLand.easels({ THREE, world, actors, reduced, colorsOf: h.paletteOf }) : null);
    // Their pictures: out of all that hang in the hall, by the round's name alone, so that everybody in it has the same. A work only some may see (somebody they have blocked) changes nothing about the others.
    function three(name) {
      const had = new Set(), l = h.rooms().filter(r => r.kind === 'main' || r.kind === 'artist').flatMap(r => r.works).filter(w => w && !had.has(w.id) && had.add(w.id));
      return l.map(w => ({ w, k: H.util.rng(H.util.hash(`${name}|${w.id}`))() })).sort((a, b) => a.k - b.k || (String(a.w.id) < String(b.w.id) ? -1 : 1)).slice(0, 3).map(q => q.w);
    }
    const canMeet = () => !!line && H.waterData.ready !== false && h.member();
    function play(name, gain, later) { try { sound.play(name, gain, null, later); } catch (e) { /* an older sound file does not have it */ } }

    // ==================== beginning ====================
    const near = r => outdoors() && Math.hypot(m.x - P.BASKET.x, m.z - P.BASKET.z) < r;
    let shown = false;
    const blot = () => { try { const b = h.blot ? h.blot() : null; return b && b.left > 0 ? b : null; } catch (e) { return null; } }, landed = () => { const b = blot(); return !!b && !(b.lands > 0); };
    const wants = () => !round && !blot() && !m.seat && !m.hop && near(P.BASKET.reach + (shown ? 0.3 : 0)) && !(line && line.lobby);
    function offer(left) { shown = left > 0 && wants(); return ui.offer(shown) ? 1 : shown ? 1 : 0; }
    // (whoever has no cat with them is not told of one that helps)
    const helps = () => { try { return !!aide && !!h.mates().mine; } catch (e) { return false; } };
    let asking = false;
    const taken = () => { const b = blot(); if (b) sorry({ reason: 'busy', left: b.left, by: 'monster' }); return !!b; };
    async function start() {
      if (round || asking || h.moving() || h.anyOpen() || !outdoors() || (line && line.lobby)) return; if (taken()) return; asking = true; const mark = turn;
      try {
        let how = 'folk'; h.cover();
        if (canMeet()) { how = await ui.pick(); if (!how || mark !== turn) return; }
        const yes = await ui.card({ ...rules, cat: helps() }, how); if (!yes || mark !== turn) return;
        h.uncover(); if (taken()) return; if (how === 'members') await open(); else await practice();
      } catch (e) { console.error('hall water error:', e); drop(); } finally { asking = false; h.uncover(); }
    }
    // Up to the basket, and then what its button does.
    function toBasket() { const s = P.BASKET.stand, mark = turn; if (wants() && !m.walking) { start(); return; } h.walk({ x: s.x, z: s.z, yaw: P.BASKET.yaw }, () => { if (mark === turn && !round) start(); }); }

    const rng = () => H.util.rng(Math.floor(Math.random() * 2 ** 31));
    const colorOf = id => P.COLOR[id] || P.COLOR.me, nameOf = key => { const f = H.folkPlan.of(key); return f ? H.folkPlan.word(f.name) : key; };
    async function practice() {
      if (taken()) return;
      const all = P.WHO.filter(k => H.folkPlan.of(k)), who = all.slice(0, Math.max(1, rules.folk)), names = new Map([['me', { name: tr('waterMe'), color: P.COLOR.me }], ...who.map(k => [k, { name: nameOf(k), color: colorOf(k) }])]);
      await begin('folk', [{ id: 'me', folk: false, color: P.COLOR.me }, ...who.map(id => ({ id, folk: true, color: colorOf(id) }))], names, 0, 0, `${Date.now()}`);
    }
    async function begin(kind, players, names, late, seconds, name) {
      if (round) return; const mark = ++turn, one = round = { kind, game: null, names, events: [], seen: null, soak: 0, art: null, over: false, works: stands() ? three(name) : [], players, rules: seconds > 0 ? { ...rules, seconds } : rules };
      h.putAway(); actors.brisk = true; h.folkBack(); fireOn = false; ui.invite(null);
      if (line && kind === 'folk') { line.leave(); ui.lobby(null); }                   // (on my way into one with members: they would count on me)
      const land = H.gardenLand.catLand(P.BASKET.zone);
      // The village's people are made one after another before anything is counted. Among members the others do not wait.
      const made = show.begin(players); upright(); if (kind === 'folk') { await made; if (mark !== turn || round !== one) return; }
      one.game = H.waterGame.create({ rules: one.rules, land, rng: rng(), players, late, ...(one.works.length ? { tint: i => easels.colors(i) } : { easels: [] }) });
      one.seen = Object.create(one.game, { events: { get: () => one.events } });
      ui.play(true); if (late < 1) ui.count(P.COUNT); if (aide) aide.begin(one.game); last = performance.now(); place();
    }

    // ==================== among members ====================
    const WHY = { off: 'waterNoOff', signin: 'waterNoSignIn', busy: 'waterNoBusy', full: 'waterNoFull', late: 'waterNoLate', month: 'waterNoMonth', alone: 'waterAlone' };
    const sorry = r => { if (r.reason !== 'left') say(tr(r.by === 'monster' ? 'waterNoBlot' : WHY[r.reason] || 'waterNoFailed', { n: Math.max(1, Math.ceil((r.left || 60) / 60)) }), 6); };
    async function open() { const mark = turn, r = await line.open(); if (mark === turn && !r.ok) sorry(r); }
    async function join() { if (round || !line || !line.invite || taken()) return; const mark = turn; ui.invite(null); const r = await line.join(); if (mark === turn && !r.ok) sorry(r); }
    const seat = lobby => { const p = lobby.players.find(k => k.id === actors.selfId); return p ? p.i : undefined; };
    // Out of it, and not without the last of what I have counted: it is everybody's board.
    function bye() { if (!line) return; if (round && round.kind === 'members' && round.game && !round.over) line.say(round.game.tell(true)); line.leave(); }
    function showLobby(lobby, why) {
      if (round) return; ui.lobby(lobby ? { left: lobby.left, players: lobby.players.map(p => p.i), mine: lobby.mine, me: seat(lobby) } : null);
      if (!lobby && why === 'alone') say(tr('waterAlone'), 7);
    }
    function beginMembers(a) {
      if (!room) { held = { a, at: performance.now() }; return; }                      // (between two rooms: as soon as I am in the next one)
      const { players, late = 0, seconds, round: id } = a;
      const mineId = actors.selfId, me1 = players.find(p => p.id === mineId); ui.lobby(null); if (!me1 || round || !same(room)) { if (line) line.leave(); return; }
      if (h.anyOpen()) h.closeAll();
      const name = i => tr('waterTeam' + i), names = new Map([['me', { name: tr('waterMe'), color: P.TEAM[me1.i] }]]), list = [{ id: 'me', i: me1.i, folk: false, color: P.TEAM[me1.i] }];
      for (const p of players) if (p.id !== mineId) { names.set(p.id, { name: name(p.i), color: P.TEAM[p.i] }); list.push({ id: p.id, i: p.i, folk: false, remote: true, color: P.TEAM[p.i] }); }
      begin('members', list, names, late, seconds, id).catch(e => { console.error('hall water error:', e); drop(); });
    }
    function heard(id, act) { if (line) line.heard(id, act); }

    // ==================== the round ====================
    const mineNow = () => ({ x: m.x, z: m.z, yaw: m.yaw, vx: m.walking ? m.vx : 0, vz: m.walking ? m.vz : 0, here: outdoors() && !h.moving() });
    const step = dt => { const g = round.game; g.update(dt, mineNow()); for (const e of g.events) round.events.push(e); };
    function fire() {
      const r = round; if (!r || !r.game || r.over || h.moving() || h.anyOpen()) return; const g = r.game, to = g.aim(), had = g.players[0] ? g.players[0].shots : 0;
      if (!g.fire()) { if (!had && fireOn && g.phase === 'play' && performance.now() - (r.dry || 0) > 700) { r.dry = performance.now(); play('dry'); } return; }
      if (to && !m.walking) { m.path = null; m.face = heading(m.x, m.z, to.x, to.z); } show.kick();
    }
    function warn(id) {
      const p = round && round.game.players.find(k => k.id === id); if (!p) return; const c = world.camera.position;
      ui.behind(H.util.turnTo(heading(m.x, m.z, p.x, p.z), heading(c.x, c.z, m.x, m.z)), (round.names.get(id) || {}).color);
    }
    const all = () => world.arts.map(a => a.work);
    const upright = now => { if (easels) easels.set(outdoors() && round && !round.over && round.works.length && !landed() ? round.works : null, now); };
    // At an easel: every second as many shots again, whatever I look at, as long as I stand there.
    function dip(dt) {
      const r = round, e = easels && outdoors() && !h.moving() ? easels.before(m.x, m.z) : null; if (!e) return false; if (r.art !== 'e' + e.i) { r.art = 'e' + e.i; r.soak = 0; }
      if (m.seat || !e.colors.length || r.game.full) { r.soak = 0; return true; } if (m.still < 0.05) return true;        // (a step aside: what has come so far stays)
      r.soak += dt / rules.soak; if (r.soak < 1) return true; r.soak = 0; const got = r.game.refill(e.work, e.colors); if (!got) return true; const mine = r.game.players[0];
      actors.soak(e.art, e.colors); play('filled'); ui.filled(e.work, got, mine ? mine.shots : 0); return true;
    }
    // Before a picture in the hall: a second, and its colours are in the pistol. Where I am from one picture to the next nothing else asks for anything.
    function fill(dt) {
      const r = round; r.easel = dip(dt); if (r.easel) return; const art = inside() && !h.moving() ? h.gazing() : null; if (!art) { r.soak = 0; r.art = null; return; }
      if (art !== r.art) { r.art = art; r.soak = 0; }
      if (m.seat || m.still < 0.05 || !world.picture(art.work) || !r.game.wants(art.work, all())) { r.soak = 0; return; }
      r.soak += dt / rules.soak; if (r.soak < 1) return; r.soak = 0;
      const colors = h.colorsOf(art.work); const got = r.game.fill(art.work, colors && colors.length ? colors : [P.COLOR.me], all()); if (!got) return;
      actors.soak(art, colors.length ? colors : [P.COLOR.me]); play('filled'); const mine = r.game.players[0]; ui.filled(art.work, got, mine ? mine.shots : 0);
    }
    const order = l => [...l].sort((a, b) => b.hits - a.hits || a.got - b.got);
    function draw() {
      const r = round, g = r.game, mine = g.players[0], sorted = order(g.players), to = g.aim(), ways = p => 1 + sorted.findIndex(q => q.hits === p.hits && q.got === p.got);
      show.ring(to ? to.id : null);
      ui.update({ left: g.left, shots: mine.shots, tank: rules.tank, colors: (mine.colors || []).map(show.vivid), players: g.players.map(p => ({ id: p.id, ...r.names.get(p.id), hits: p.hits, place: ways(p) })), where: inside() ? 'hall' : outdoors() && !P.safe(m.x, m.z) ? 'garden' : 'safe',
        aim: !!to, easel: !!r.easel, soak: Math.min(1, r.soak), slow: mine.slow > 0, cat: aide ? aide.state : null });
    }
    const loud = (x, z) => Math.max(0.12, 1 - Math.hypot(x - m.x, z - m.z) / 14);
    function tell(events) {
      const r = round, g = r.game;
      for (const e of events) {
        if (e.type === 'count') { ui.count(e.n); if (e.n > 0) play('tick', 1); }
        else if (e.type === 'start') { ui.count(0); play('horn'); }
        else if (e.type === 'shot') { if (outdoors() || e.by === 'me') play('squirt', e.by === 'me' ? 1 : 0.7 * loud(e.from.x, e.from.z)); }
        else if (e.type === 'hit') { if (outdoors()) play('splat', e.by === 'me' || e.on === 'me' ? 1 : 0.6 * loud(e.x, e.z)); if (e.on === 'me') ui.hit(show.vivid(e.color)); else if (e.by === 'me') play('point', 1, 0.05); }
        else if (e.type === 'miss') { if (outdoors()) play('plop', 0.6 * loud(e.x, e.z)); }
        else if (e.type === 'last') play('tick', 1);
        else if (e.type === 'over') over().catch(failed);
      }
    }
    async function over() {
      const r = round, mark = turn; if (r.over) return; r.over = true; fireOn = false; actors.pace = 1; upright(); const result = r.game.result(), prize = r.kind === 'members' && line ? line.finish(r.game.report(actors.selfId)) : null;
      play('horn'); show.ring(null); show.end(result); if (aide) aide.end(); await new Promise(ok => setTimeout(ok, CHEER)); if (mark !== turn || round !== r) return;
      const kind = r.kind; ui.play(false); if (h.anyOpen()) h.closeAll(); h.cover(); let next = 'close';
      try { next = await ui.over(result, Object.fromEntries(r.names), prize); } catch (e) { console.error('hall water error:', e); }
      if (mark !== turn) return; quit(); h.uncover();
      // Once more: among members that is a new round for all of them, which has to be opened at the basket again; with the village it begins at once.
      if (next !== 'again') return; await new Promise(ok => setTimeout(ok, 80)); if (round || h.moving()) return;
      if (kind === 'folk' && same(room)) practice().catch(e => { console.error('hall water error:', e); drop(); }); else if (outdoors() && canMeet()) open();
    }
    function quit() { round = null; turn++; upright(); fireOn = false; actors.brisk = false; actors.pace = 1; h.stage.classList.remove('water-in'); h.folkBack(); }
    // I have had enough: everybody else goes on without me.
    function stop() { if (!(round && round.kind === 'folk')) bye(); if (!round) { ui.lobby(null); return; } drop(); say(tr('waterStopped'), 4); }
    function drop() {
      held = null; bye(); ui.lobby(null); ui.invite(null); if (!round) { turn++; return; }
      const open = ui.isOpen; if (aide) aide.end(); show.end(null); ui.play(false); if (open) { ui.close(); h.uncover(); } quit();
    }

    // Something of it does not work: the round is given up, the hall goes on.
    let bad = 0;
    function failed(e) { if (bad++ < 5) console.error('hall water error:', e); try { drop(); } catch (e2) { if (bad < 6) console.error('hall water error:', e2); quit(); } }

    // ==================== every picture ====================
    function update(now) { try { live(now); } catch (e) { failed(e); } }
    function live(now) {
      if (held && room && !h.moving()) { const { a, at } = held; held = null; beginMembers({ ...a, late: (a.late || 0) + (now - at) / 1000 }); }
      const gap = Math.max(0, (now - last) / 1000); last = now; if (round && round.kind === 'folk' && !round.over && landed()) { drop(); say(tr('waterBlotEnds'), 7); } const r = round;
      if (r && r.game && !r.over) {
        // Among members the time goes on whatever my phone is doing; practice waits.
        let left = r.kind === 'members' ? Math.min(gap, r.rules.seconds) : gap > LONG ? PAUSED : gap; r.events = [];
        while (left > 1e-4 && round === r && r.game.phase !== 'over') { const dt = Math.min(PAUSED, left); step(dt); left -= dt; }
        actors.pace = r.game.mult; fill(Math.min(gap, 0.1)); if (fireOn) fire();
        for (const e of r.game.events) if (!r.events.includes(e)) r.events.push(e);            // (what a shot just now has made)
        if (r.kind === 'members') { const out = r.game.tell(); if (out.length) line.say(out); }
        draw(); tell(r.events);
      }
      // The others may be a moment behind: what I have to say is still said while everybody is glad.
      else if (r && r.game && r.kind === 'members') { r.game.update(Math.min(gap, 1), mineNow()); const out = r.game.tell(); if (out.length) line.say(out); }
      show.update(Math.min(gap, 0.12), r && r.game ? r.seen : null); if (easels) easels.update(Math.min(gap, 0.1)); if (r) r.events = [];
      if (r && r.game && aide && !r.over) aide.update(Math.min(gap, 0.12), r.game);
      if (!r && line) {
        // Somebody has opened one: asked in passing, only while I am at nothing else.
        const inv = line.lobby || blot() ? null : line.invite, quiet = !!inv && inv.left > 1.5 && outdoors() && !h.moving() && !h.anyOpen() && h.quiet() && !m.seat; calm = quiet ? calm + gap : 0; ui.invite(calm > 0.4 ? { left: inv.left, n: inv.n } : null);
        if (line.lobby) { const l = line.lobby; ui.lobby({ left: l.left, players: l.players.map(p => p.i), mine: l.mine, me: seat(l) }); }
      }
      push();
    }
    // Round the basket and its signpost, and round an easel, not through them. On a way of its own the doll goes on beside it: straight towards it, or to a place within it, it would walk on the spot for good.
    function push() {
      if (!outdoors() || m.seat || m.hop) return; round1(P.BLOCK || P.BASKET); if (easels && !h.moving()) for (const b of easels.blocks) round1(b);
    }
    function round1(b) {
      const r = b.r + H.BODY_R, dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz); if (d >= r || d < 1e-3) return;
      let a = Math.atan2(dx, dz); const to = m.path && m.path[0];
      if (to) {
        const tx = to.x - b.x, tz = to.z - b.z, far = Math.hypot(tx, tz); if (far < r + 0.02) { const k = far > 1e-3 ? Math.atan2(tx, tz) : a; m.path[0] = { ...to, x: b.x + Math.sin(k) * (r + 0.03), z: b.z + Math.cos(k) * (r + 0.03) }; }
        a += (H.util.turnTo(Math.atan2(tx, tz), a) < 0 ? -1 : 1) * (r - d) / r;
      }
      m.x = b.x + Math.sin(a) * r; m.z = b.z + Math.cos(a) * r;
    }

    // ==================== rooms, keys, taps ====================
    function place() { world.basket = outdoors() ? { x: P.BASKET.x, z: P.BASKET.z, r: P.BASKET.r, get sign() { return show.veiled ? null : P.SIGN; } } : null; show.indoors(inside()); h.stage.classList.toggle('water-in', !!round && inside()); }
    function enter(next) { room = next; if (!same(next)) drop(); show.enter(next && next.kind === 'garden' && !next.village ? G.zoneOf(next.id) : 0); place(); upright(true); }
    function leave() { room = null; shown = false; ui.offer(false); ui.invite(null); show.leave(); if (easels) easels.forget(); world.basket = null; if (round) round.soak = 0; }
    function tap(hit, ev) {
      if (!round) { if (hit && hit.kind === 'basket') { toBasket(); return true; } return false; }
      const e = easels && outdoors() ? easels.pick(hit, ev) : null; if (e) { h.walk({ x: e.stand.x, z: e.stand.z, yaw: e.stand.yaw }); return true; }
      if (!hit || hit.kind === 'floor' || hit.kind === 'door') return false; if (hit.kind === 'art' && inside()) { h.toArt(hit.art); return true; }
      return true;                       // (nothing else is pressed in the middle of a fight)
    }
    const FIRE = /^(Space|KeyF)$/;
    addEventListener('keydown', e => {
      if (!FIRE.test(e.code) || !round || round.over || !round.game || e.ctrlKey || e.metaKey || e.altKey || h.anyOpen() || document.querySelector('.modal-overlay.open')) return;
      const at = e.target && e.target.closest ? e.target : document.body; if (at.closest('input,textarea,select') || (e.code === 'Space' && h.keysOn() && at.closest('button,[role="button"]'))) return;
      e.preventDefault(); if (e.repeat) return; fireOn = true; fire();
    });
    addEventListener('keyup', e => { if (FIRE.test(e.code)) { if (fireOn && round) e.preventDefault(); fireOn = false; } });
    for (const type of ['blur', 'pagehide']) addEventListener(type, () => { fireOn = false; });
    addEventListener('pagehide', () => { if (line && (line.lobby || (round && round.kind === 'members'))) bye(); }, { capture: true });       // (before the line says goodbye by itself: js/hall-water-net.js)

    return {
      enter, leave, drop, update, wants, offer, tap, heard, start: () => practice(),
      hint: () => (round || (line && line.lobby) ? ui.hint() : null), keep: above => (shown && show.keep ? { ...show.keep, top: above } : null), close: () => ui.close(),
      get on() { return !!round; }, get crowd() { return !!round; }, get busy() { return !!round || !!show.busy || !!(easels && easels.busy); }, get asks() { return !!ui.asks; }, get isOpen() { return !!ui.isOpen; },
      get loft() { return round && outdoors() && !round.over ? 0.36 : 0; }, get game() { return round && round.game; }, get easels() { return easels; }, get easeled() { return !!easels && (easels.wanted || easels.up > 0); }, show, ui, aide, line,
    };
  }
})(window.Hall);
