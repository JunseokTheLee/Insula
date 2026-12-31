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
// They play like the people of the village: `auto` of js/hall-water-game.js.
"use strict";
(function (H) {
  const P = H.waterPlan; if (!P) return;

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
      const id = `bot-${i}`, r = { id, line: null, game: null, state: null, asked: 0, asleep: false, end: null, leave() { if (r.game) r.line.say(r.game.tell(true)); r.line.leave(); stop(r); }, sleep(on) { r.asleep = on !== false; } };
      r.line = H.waterNet.create({ settings, me: () => id, garden: () => net(r), data: ask(id), server, on: {
        lobby() {}, gone: who => r.game && r.game.gone(who), lost: () => stop(r), message: (who, m) => r.game && !r.asleep && r.game.heard(who, m),
        begin({ players, late, seconds }) {
          const mine = players.find(p => p.id === id), rng = H.util.rng(1000 + i * 77 + ++turn), land = H.gardenLand.catLand(1);
          r.game = H.waterGame.create({ rules: { ...P.rules(settings), seconds }, land, rng, late, auto: true, players: [{ id: 'me', i: mine.i }, ...players.filter(p => p.id !== id).map(p => ({ ...p, remote: true }))] });
          r.state = r.game.players[0]; r.at = performance.now(); r.told = false; r.shown = null;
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
        for (let left = dt; left > 1e-4 && r.game; left -= 1 / 30) { const d = Math.min(left, 1 / 30); r.game.update(d); r.line.say(r.game.tell()); }
        show(r); if (r.game.phase === 'over' && !r.told) { r.told = true; const g = r.game; r.line.finish(r.last = g.report(r.id)); setTimeout(() => { if (r.game === g) stop(r); }, 4000); }
      }
    }, 33);
  }
  H.waterRivals = { start };
})(window.Hall);
