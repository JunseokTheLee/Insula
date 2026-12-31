// Local development only (js/hall-core.js, Hall.mock), loaded by js/hall-mock.js: members to have a water fight with, who
// are only there on this computer (js/hall-water-plan.js, MEMBERS). Each of them has a line of their own (js/hall-water-net.js), a
// game of their own (js/hall-water-game.js) and answers of their own from the pretended database (Hall.mockWaterServer, js/hall-mock.js): what they say to one
// another and to me are the real messages, over the pretended Realtime of js/hall-together-mock.js. So two tabs of this
// browser can play each other as well, with or without them.
//
//   ?mock&garden&room=garden&water&rivals=N    N of the strollers (1 … 5) come along when I open a round. mock=N has to be as many at least: it is made so
//   Hall.mockWaterOpen(0)     the first of them opens one: I am asked · Hall.mockRivals = 'no'  nobody comes along
//   Hall.mockRival(0)         { id, line, game, state, last: the board it has told } of the first · .leave() goes, quietly · .sleep(true) says nothing any more, as when a phone is put away
//
// Hall.waterRivals.brain({ game, land, rng, soak }) -> step(dt) → { x, z, yaw, vx, vz, here }     moves a player's own doll as somebody would who plays for the
// second time, shoots and gets paint. No page needed: the trials under node use it as well.
"use strict";
(function (H) {
  const P = H.waterPlan; if (!P) return;
  const { forward, heading, turnTo } = H.util, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), SPEED = 2.9;
  const PAINTS = [['#e86a5c', '#f4b860', '#3f7f93'], ['#4f86c6', '#9ad1d4', '#f2c14e'], ['#7a9e4f', '#dfe38e', '#c95d4a'], ['#9a6fb0', '#f0a6ca', '#5a7fc0']];

  function brain({ game, land, rng, soak = 1 }) {
    const b = P.BASKET.stand, me = { x: b.x + (rng() - 0.5) * 5, z: b.z - rng() * 5, yaw: rng() * 6, vx: 0, vz: 0, here: true }; let path = null, pathAt = 0, wait = 1, inside = 0, pictures = 0, side = 1, turn = 0, work = 0;
    const spot = () => { for (let k = 0; k < 30; k++) { const q = { x: (rng() - 0.5) * 14, z: rng() * 13 - 4 }; if (!P.safe(q.x, q.z) && land.way(me, q)) return q; } return b; }; let goal = null;
    return dt => {
      const mine = game.players[0]; me.vx = me.vz = 0; if (game.phase === 'over') return me;
      if (inside > 0) { inside -= dt; if (pictures && inside < pictures * (soak + 1.6)) { pictures--; game.fill(`rival-${++work}`, PAINTS[work % PAINTS.length]); } if (inside <= 0) { me.here = true; me.x = P.GATE.x; me.z = P.GATE.z + (me.z > P.GATE.z ? 0.6 : -0.6); } return me; }
      if (game.phase === 'count') return me;
      const others = game.players.slice(1).filter(p => p.here && !p.safe).sort((p, q) => far(p, me) - far(q, me)), t = mine.shots ? others.find(p => p.shield <= 0) || others[0] : null; let to;
      if (!mine.shots) { to = P.GATE; if (far(me, P.GATE) < 1.1) { me.here = false; pictures = 3; inside = pictures * (soak + 1.6) + 2; path = null; return me; } }
      else if (t && far(t, me) < 4.6 && land.clear(me, t)) {
        // Round them, now this way, now the other.
        if ((turn -= dt) <= 0) { turn = 0.8 + rng() * 1.6; side = rng() < 0.5 ? -1 : 1; } const a = Math.atan2(me.x - t.x, me.z - t.z) + side * 0.5; to = { x: t.x + Math.sin(a) * 3.4, z: t.z + Math.cos(a) * 3.4 }; if (P.safe(to.x, to.z) || !land.clear(me, to)) { side = -side; to = null; } path = null;
      } else if (t) to = t; else { if (!goal || far(goal, me) < 0.6) goal = spot(); to = goal; }
      if (to) {
        if (far(to, me) > 0.15 && !land.clear(me, to)) { if (!path || (pathAt -= dt) <= 0) { path = land.way(me, to) || null; pathAt = 0.9; } while (path && path.length > 1 && far(path[0], me) < 0.3) path.shift(); to = path && path[0]; } else path = null;
        const d = to ? far(to, me) : 0; if (d > 0.08) { const v = Math.min(SPEED * game.mult, d / dt); me.vx = (to.x - me.x) / d * v; me.vz = (to.z - me.z) / d * v; me.x += me.vx * dt; me.z += me.vz * dt; me.yaw += turnTo(heading(0, 0, me.vx, me.vz), me.yaw) * Math.min(1, dt * 8); }
      }
      if (t && far(t, me) < P.AIM.range) { me.yaw += turnTo(heading(me.x, me.z, t.x, t.z), me.yaw) * Math.min(1, dt * 10); if ((wait -= dt) <= 0 && game.aim() && game.fire()) wait = 0.5 + rng() * 1.1; }
      return me;
    };
  }

  // What Hall.waterData is for me, for one of them.
  const ask = as => { const rpc = (fn, args) => H.mockWaterServer(fn, args, as).catch(() => ({ ok: false, reason: 'failed' })), of = fn => round => rpc(fn, { p_round: round }); return { open: () => rpc('water_open', {}), join: of('water_join'), begin: of('water_begin'), result: of('water_result'), leave: of('water_leave'), finish: (round, report) => rpc('water_finish', { p_round: round, p_report: report }) }; };

  // params, settings: as in js/hall-mock.js. server: what plays Realtime.
  function start({ params, settings, server }) {
    const n = Math.max(0, Math.min(5, Number(params.get('rivals')) || 0)), rivals = []; let turn = 0;
    const net = r => ({ online: true, count: 2, act: a => { hear(r.id, a); if (H.mockAct) H.mockAct(r.id, a); return true; } });
    // What is called out in the garden is heard by all of them.
    function hear(by, a) { for (const r of rivals) if (r.id !== by) r.line.heard(by, a); }
    H.mockWaterCall = a => hear(me.id, a);
    function rival(i) {
      const id = `bot-${i}`, r = { id, line: null, game: null, state: null, asked: 0, asleep: false, end: null, leave() { r.line.leave(); stop(r); }, sleep(on) { r.asleep = on !== false; } };
      r.line = H.waterNet.create({ settings, me: () => id, garden: () => net(r), data: ask(id), server, on: {
        lobby() {}, gone: who => r.game && r.game.gone(who), lost: () => stop(r), message: (who, m) => r.game && !r.asleep && r.game.heard(who, m),
        begin({ players, late, seconds }) {
          const mine = players.find(p => p.id === id), rng = H.util.rng(1000 + i * 77 + ++turn), land = H.gardenLand.catLand(1);
          r.game = H.waterGame.create({ rules: { ...P.rules(settings), seconds }, land, rng, late, players: [{ id: 'me', i: mine.i }, ...players.filter(p => p.id !== id).map(p => ({ ...p, remote: true }))] });
          r.think = brain({ game: r.game, land, rng, soak: P.rules(settings).soak }); r.at = performance.now(); r.told = false; r.shown = null;
        },
      } }); return r;
    }
    function stop(r) { r.game = null; const w = H.mockWalker && H.mockWalker(r.id); if (w && w.free) w.free(); }
    // Their doll goes where their game has them, as if the garden's own channel said so.
    function show(r) {
      const w = H.mockWalker && H.mockWalker(r.id), h = window.__hall, s = r.state; if (!w || !w.play || !h || !h.room) return; const there = h.room.kind === 'garden' && !h.room.village && s.here; w.play(there ? s : null);
    }
    for (let i = 0; i < n; i++) rivals.push(rival(i));
    H.mockRival = i => rivals[i]; H.mockWaterOpen = (i = 0) => rivals[i].line.open();
    setInterval(() => {
      const t = performance.now();
      for (const r of rivals) {
        const v = r.line.invite; if (!r.game && v && H.mockRivals !== 'no') { if (r.asked !== v.round) { r.asked = v.round; setTimeout(() => { if (r.line.invite) r.line.join(); }, 700 + Math.random() * 5000); } }
        if (!r.game || r.asleep) continue; const dt = Math.min(1, (t - r.at) / 1000); r.at = t;
        for (let left = dt; left > 1e-4 && r.game; left -= 1 / 30) { const d = Math.min(left, 1 / 30); r.state = { ...r.think(d) }; r.game.update(d, r.state); r.line.say(r.game.tell()); }
        show(r); if (r.game.phase === 'over' && !r.told) { r.told = true; const g = r.game; r.line.finish(r.last = g.report(r.id)); setTimeout(() => { if (r.game === g) stop(r); }, 4000); }
      }
    }, 33);
  }
  H.waterRivals = { brain, start };
})(window.Hall);
