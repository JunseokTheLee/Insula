// Hall.blots — the tiny blots in the garden and in the villages, all of it together (2027-01-02). What they are, the rules and who makes what: js/hall-blot-plan.js. Used by js/hall.js,
// which goes on running the hall meanwhile. Nothing is sent to anybody; the database is asked once for each one that is caught (Hall.blotData.catch1).
//
// Hall.blots.create(h) -> blots      h: as js/hall-monster.js has it, and quiet(room) -> bool: something larger is going on there just now (a water fight, the blot that eats colours, a grey village): then there are none
//   enter(room) · leave() · drop() the pistol away without a word · another() another account · update(now) every frame
//   wants() · offer(left) -> 0 | 1      the button, where there is room for one more · tap(hit, event) -> bool · hint() · keep(above)
//   on                                  I have the pistol in my hand: nothing else in the hall begins by itself · busy · isOpen, close()
"use strict";
(function (H) {
  const { heading, turnTo } = H.util, P = H.blotPlan, G = H.gardenPlan;
  const on = s => !!(P && P.on(s) && H.blotGame && H.blotShow && H.blotShow.create && H.blotUi && H.blotUi.create && H.blotData && H.gardenLand);
  H.blots = { on, create };

  const PAUSED = 0.05, ALONE = 9, AGAIN = 600000;         // the longest step · s without one to shoot at: the pistol goes away by itself · ms the database is not asked again once the day's fruits are given
  const WAITS = [1500, 4000, 9000];                       // ms until a catch is told again whose answer was lost
  const pause = ms => new Promise(ok => setTimeout(ok, ms));

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, m = actors.me, rules = P.rules(settings), D = H.blotData, asked = new URLSearchParams(location.search);
    let room = null, zone = 0, game = null, mode = false, fireOn = false, last = 0, empty = 0, soak = 0, art = null, works = null, tank = null, full = 0, account = 0, told = Promise.resolve(), lastTold = -1e9, bad = 0, hintUp = 0;
    const caught = new Map(), used = [];                  // what I have caught in each zone: it does not come back, also if I do · pictures whose paint I have had, the last of them at the end
    const show = H.blotShow.create({ THREE, world, actors, settings, reduced });
    const ui = H.blotUi.create({ stage: h.stage, mount: h.mount, row: h.row, hide: h.hide, sure: h.sure, sound, settings, reduced, rules, member: h.member, on: { arm: () => start(), stop: () => { if (mode) { disarm(); say('', 0); } }, fire: down => { fireOn = down; if (down) fire(); }, look } });
    const aide = rules.cat && H.waterCat && H.waterCat.create ? H.waterCat.create({ ...h, yard: () => !!game && !h.moving(), play: { give: (n, colors) => { const got = game && mode ? game.give(n, colors) : 0; if (got) play('filled'); return got; }, warn() {}, told() {} } }) : null;
    function play(name, gain, later) { try { sound.play(name, gain, null, later); } catch (e) { /* an older sound file does not have it */ } }
    const rng = () => H.util.rng(Math.floor(Math.random() * 2 ** 31)), idle = () => !zone || h.quiet(room);

    // ==================== there, or not just now ====================
    function begin() {
      if (game || idle()) return; if (!caught.has(zone)) caught.set(zone, new Set());
      game = H.blotGame.create({ rules, land: H.gardenLand.catLand(zone), zone, rng: rng(), done: caught.get(zone) }); if (tank) game.load(tank); show.begin().catch(failed);
      const k = H.mock && asked.get('blots'); if (k && P.KINDS[k]) { game.update(0, mineNow(), Date.now()); const f = H.util.forward(m.yaw); game.stay(k, m.x + f.x * 2.6, m.z + f.z * 2.6); }
    }
    function over() { if (!game) return; if (mode) disarm(); tank = game.players[0].colors.slice(); game = null; show.update(0, null); }

    // ==================== the pistol ====================
    const near = r => { const q = game && game.near; return q && q.d < r ? q : null; };
    let shown = false, starting = false;
    const wants = () => !mode && !!game && !m.seat && !m.hop && !!near(P.NEAR + (shown ? 1 : 0));
    function offer(left) { shown = left > 0 && wants(); return ui.offer(shown) || shown ? (shown ? 1 : 0) : 0; }
    async function start() {
      if (mode || starting || !game || h.moving() || h.anyOpen() || m.petting || (m.busy && /^(water|flower|pet|wand)$/.test(m.busy.name))) return; starting = true; const who = account, at = zone;
      try { h.cover(); let yes = false; try { yes = await ui.card(); } finally { h.uncover(); } if (yes && who === account && at === zone && game && !mode && !h.moving() && !idle()) arm(); } catch (e) { failed(e); } finally { starting = false; }
    }
    function arm() { h.putAway(); say('', 0); mode = true; game.armed = true; actors.brisk = true; fireOn = false; empty = 0; show.arm(true); ui.play(true); if (aide) aide.begin(calm(game)); look(); }
    // (The cat's part knows a round of the water fight: for it there is one as long as I have the pistol.)
    const views = new WeakMap(); function calm(g) { if (!views.has(g)) views.set(g, Object.create(g, { phase: { get: () => 'play' } })); return views.get(g); }
    function disarm() { if (!mode) return; mode = false; fireOn = false; if (game) game.armed = false; actors.brisk = false; actors.pace = 1; show.arm(false); show.ring(null); ui.play(false); if (aide) aide.end(); }
    function drop() { if (mode) disarm(); if (ui.isOpen) { ui.close(); h.uncover(); } }
    function another() { account++; drop(); caught.clear(); full = 0; over(); }
    function fire() {
      if (!mode || !game || h.moving() || h.anyOpen()) return; const to = game.aim(), had = game.players[0].shots;
      if (!game.fire()) { if (!had && fireOn && performance.now() - (fire.dry || 0) > 700) { fire.dry = performance.now(); play('dry'); } return; }
      if (to && !m.walking) { m.path = null; m.face = heading(m.x, m.z, to.x, to.z); } show.kick();
    }
    function look() { const q = game && game.near; if (q) world.turnTo(heading(m.x, m.z, q.x, q.z), true); }

    // ==================== paint from the pictures ====================
    // In the hall as well, and without the pistol: whoever has used some gets it back by looking at pictures. The same one only when another has been looked at in between.
    function fill(dt) {
      const a = !h.moving() && !m.seat ? h.gazing() : null, shots = game ? game.players[0].shots : tank ? tank.length : rules.tank; if (!a || shots >= rules.tank || used[used.length - 1] === a.work.id) { soak = 0; art = a; return; }
      if (a !== art) { art = a; soak = 0; } const pic = world.picture(a.work); if (!pic || m.still < 0.05) return; soak += dt / rules.soak; if (soak < 1) return; soak = 0;
      const colors = h.colorsOf(a.work), list = colors && colors.length ? colors : [H.waterPlan.COLOR.me]; let got = 0;
      if (game) got = game.fill(list); else { const was = tank.length; while (tank.length < Math.min(rules.tank, was + rules.shots)) tank.push(list[(tank.length - was) % list.length]); got = tank.length - was; }
      if (!got) return; used.push(a.work.id); if (used.length > 3) used.shift(); play('filled', 0.7); actors.soak(a, list); ui.filled(a.work, got, game ? game.players[0].shots : tank.length);
    }

    // ==================== one is caught ====================
    // One after another, never closer together than the database takes them; what nobody has answered is told again, and never counts twice.
    function won(e) {
      const who = account; play('gift', 0.8); play('point', 1, 0.05); if (!h.member()) { ui.caught({ kind: e.kind, fruits: null, reason: 'guest' }); return; } if (rules.daily <= 0) { ui.caught({ kind: e.kind, fruits: null, reason: null }); return; }
      if (performance.now() < full) { ui.caught({ kind: e.kind, fruits: 0, reason: 'daily' }); return; }
      told = told.then(async () => {
        let r = null; for (let i = 0; i <= WAITS.length; i++) {
          const rest = (P.GAP + 0.3) * 1000 - (performance.now() - lastTold); if (rest > 0) await pause(rest); if (who !== account) return; lastTold = performance.now();
          r = await D.catch1({ zone: e.zone, lane: e.lane, turn: e.turn }); if (r.ok || !['lost', 'soon', 'error'].includes(r.reason) || i === WAITS.length) break; await pause(WAITS[i]);
        }
        if (who !== account) return; if (r.have != null) h.fruits(r.have); if (r.reason === 'daily') full = performance.now() + AGAIN;
        if (r.ok && r.fruits > 0 && game && e.zone === zone) show.gift(e.x, e.z, r.fruits); ui.caught({ kind: e.kind, fruits: r.ok ? r.fruits : null, reason: r.ok || r.reason === 'daily' ? r.reason || null : 'lost' });
      }).catch(failed);
    }

    // ==================== every picture ====================
    const mineNow = () => ({ x: m.x, z: m.z, yaw: m.yaw, vx: m.walking ? m.vx : 0, vz: m.walking ? m.vz : 0, here: !!zone && !h.moving() }), loud = (x, z) => Math.max(0, 1 - Math.hypot(x - m.x, z - m.z) / 11);
    function tell(events) {
      for (const e of events) {
        const k = e.x === undefined ? 1 : loud(e.x, e.z); if (e.type === 'shot') play('squirt'); else if (e.type === 'hit') { play('splat', 0.9); play('point', 0.6, 0.05); } else if (e.type === 'miss') play('plop', 0.5 * k); else if (e.type === 'rise' && k > 0.2) play('pop', 0.5 * k); else if (e.type === 'land' && k > 0.35) play('plop', 0.14 * k);
        else if (e.type === 'glad') won(e); else if (e.type === 'empty') ui.update({ shots: 0 });
      }
    }
    const off = q => { const c = world.camera.position; return turnTo(heading(c.x, c.z, q.x, q.z), heading(c.x, c.z, m.x, m.z)); }, seen = a => Math.abs(a) < Math.atan(Math.tan(world.camera.fov * Math.PI / 360) * world.camera.aspect) * 0.9;
    function update(now) { try { live(now); } catch (e) { failed(e); } }
    function live(now) {
      const gap = last ? Math.max(0, (now - last) / 1000) : 0; last = now; if (!room || h.moving()) return; if (rules.most) { if (idle()) over(); else begin(); } fill(Math.min(gap, 0.1)); if (!game) return;
      const events = []; let left = Math.min(gap, 0.5); do { const dt = Math.min(PAUSED, left); game.update(dt, mineNow(), Date.now() - (left - dt) * 1000); events.push(...game.events); left -= dt; } while (left > 1e-4);
      if (mode) {
        if (fireOn) fire(); const q = game.near, to = game.aim(), my = game.players[0], a = q ? off(q) : 0; show.ring(to ? to.id : null); empty = game.blots.length ? 0 : empty + gap; if (empty > ALONE) { disarm(); say(tr('blotGone'), 4); }
        else ui.update({ shots: my.shots, tank: rules.tank, colors: my.colors.map(show.vivid), aim: !!to, soak: Math.min(1, soak), way: q && q.d < 16 && !seen(a) ? -a : null, cat: aide ? aide.state : null });
      }
      const view = Object.create(game, { events: { get: () => events } }); show.update(Math.min(gap, 0.12), view); tell(events); if (aide && mode) { const v = calm(game); Object.defineProperty(v, 'events', { configurable: true, get: () => events }); aide.update(Math.min(gap, 0.12), v); }
    }
    function failed(e) { if (bad++ < 5) console.error('hall blots error:', e); try { if (mode) disarm(); } catch (e2) { mode = false; actors.brisk = false; actors.pace = 1; } if (bad > 20) { room = null; game = null; } }

    // ==================== rooms, keys, taps ====================
    function enter(next) { room = next; zone = next && next.kind === 'garden' ? G.zoneOf(next.id) || 0 : 0; if (zone && rules.most) { show.enter(); begin(); } }
    function leave() { shown = false; ui.offer(false); over(); if (zone) show.leave(); room = null; zone = 0; }
    function tap(hit, ev) {
      if (!game || h.anyOpen()) return false; const id = show.hit ? show.hit(hit, ev) : null;
      if (!mode) { if (!id || !near(P.NEAR + 3)) return false; start(); return true; }
      if (id) { const b = game.blots.find(k => k.id === id); if (b && !m.walking) m.yaw = heading(m.x, m.z, b.x, b.z); fire(); return true; } return !!hit && !(hit.kind === 'floor' || hit.kind === 'door');
    }
    const FIRE = /^(Space|KeyF)$/;
    addEventListener('keydown', e => {
      if (!FIRE.test(e.code) || !mode || e.ctrlKey || e.metaKey || e.altKey || h.anyOpen() || document.querySelector('.modal-overlay.open')) return;
      const el = e.target && e.target.closest ? e.target : document.body; if (el.closest('input,textarea,select') || (e.code === 'Space' && h.keysOn() && el.closest('button,[role="button"]'))) return; e.preventDefault(); if (e.repeat) return; fireOn = true; fire();
    });
    addEventListener('keyup', e => { if (FIRE.test(e.code)) { if (fireOn && mode) e.preventDefault(); fireOn = false; } });
    for (const type of ['blur', 'pagehide']) addEventListener(type, () => { fireOn = false; });

    const safe = f => (...a) => { try { return f(...a); } catch (e) { failed(e); } };        // (the hall goes on, whatever is wrong here)
    return {
      enter: safe(enter), leave: safe(leave), drop, another, update, wants, offer, tap: safe(tap), start, hint: () => (mode ? ui.hint() : null), close: () => ui.close(),
      keep: above => (mode && show.near ? { ...show.near, top: above } : null), get on() { return mode; }, get isOpen() { return !!ui.isOpen; }, get busy() { return mode || !!show.busy || !!near(14); }, get loft() { return mode ? 0.25 : 0; }, get game() { return game; }, show, ui, aide,
    };
  }
})(window.Hall);
