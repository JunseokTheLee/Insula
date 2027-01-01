// Hall.waterNet — members find one another for a water fight, and the line between those who play (2026-12-31).
// The agreement: js/hall-water-plan.js, MEMBERS. Needs supabase-client.js, common.js, hall-core.js, hall-water-plan.js.
// No drawing, no rules: what is said belongs to js/hall-water-game.js, who may play and what it brings to the database
// (js/hall-water-data.js).
//
// Hall.waterNet.create({ settings, me, garden, data, on, server }) -> line       server: what to talk to instead of `sb`, for trying things out
//   me() → my id, null for a guest · garden() → the net of the hall (js/hall-together.js) while I am in the garden, or null
//   line.open()      → { ok, reason }   I open a round. 'alone': nobody else is in the garden, the database was not asked. Else its own reasons.
//                      Somebody has opened one in the same moment: then I am in theirs, and it is ok as well (line.lobby.mine is false)
//   line.heard(id, act)                 from js/hall.js: an act 'water' with do: 'open' that came through the garden
//   line.invite      { round, by, left, n } what I could join just now, or null · line.join() → { ok, reason } · line.decline()
//   line.lobby       { round, mine, left, players: [{ id, i }] } or null. id is null for somebody who came in after me: known when it begins
//   line.go()        → bool   whoever has opened it begins now; false: nobody else is there yet
//   line.say(messages)        what game.tell() gave: call it every frame, an empty list costs nothing. One call, one message to the others
//   line.finish(report)       → Prize | null   after the game is over. Takes up to 22 s: the card is there before it. null: not known
//   line.leave()              at any time, quietly: nothing of `on` is called for it. What was said just before it still goes out: line.say(game.tell(true)) first
//   line.players     [{ id, i }] who is still in, me too · line.phase '' | 'lobby' | 'play' | 'done' · line.online · line.sent (messages, to be counted) · line.dispose()
//   on.lobby(lobby | null, why)   whenever it has changed, and every second. why, with null: 'begin' (on.begin comes right after) · 'alone' ·
//                      'lost' my line, my page was hidden, or another tab of mine has gone in · 'failed'
//   on.begin({ round, players: [{ id, i }], late, seconds })     sorted by i, me among them; late: seconds since it was begun; seconds: how long this
//                      round lasts, as the database has it. Use that and not the site option: somebody's page may still hold the old one
//   on.message(id, m)         one of theirs, a plain object no larger than ONE; anything may stand in it
//   on.gone(id)               they do not come back in this round
//   on.lost()                 I am out of the round
//
// WHAT IS SAID in 'water:<round>', private, only for its players (0139). Everybody has their place there, 0 … 5, as the
// database has given it. No user id is ever sent, and no name. Everything has i, the place of whoever says it:
//   Presence, under the place: { k: my tab, at } · 'h' I am here (Presence takes up to three seconds) · 'g' { a } it has begun, a ms ago ·
//   'm' { m: [ … ] } the game · 'b' nothing new, but I am here · 'f' I have told the database what I counted · 'x' I am going
//
// WHAT IT COSTS. A message counts once for the sender and once for each other player. The game thins its own words out;
// here nobody says more than PER in a second whatever the game does: what is too much waits a quarter of a second at most and then
// goes as one. Somebody with nothing to say (indoors) says so every BEAT, or silence could not be told from absence.
//
// WHO IS GONE. Whoever is not heard of for GONE seconds. A goodbye, or a place Presence no longer has, only makes it DOUBT:
// anybody in the round could say goodbye for somebody else, and a phone that changes its network is away for a moment. One more
// word from them and they are there. When I hear nobody at all, of several, it is my own line that is dead.
//
// NOBODY PROVES WHO THEY ARE. Realtime does not tell who has sent something. Only the players of this round can write in here
// at all; of those the place they claim has to be on the list the DATABASE gave when it began, not be mine, and not be gone. Nothing of value
// hangs on it: the board is the median of what all have counted (0139).
"use strict";
(function (H) {
  const P = H.waterPlan; if (!P || !P.members) return;
  H.waterNet = { create };

  const TICK = 250, BEAT = 2000, DOUBT = 4500, SURE = 700, HIDDEN = 3000, NOBODY = 3000;      // ms. DOUBT: two beats; SURE: they have said goodbye and Presence says so, too.
                                       // HIDDEN: a hidden tab does not draw, so nobody there could be hit. NOBODY: my id is missing for a moment while my sign-in is renewed
  const DIAL = 8000, REDIAL = 1200;    // ms the channel may take to open; before it is tried anew
  const PER = 4, BURST = 3;            // messages a second; in a row
  const MANY = 24, ONE = 400, KEPT = 60;                           // words of the game in one message; letters of one of them, js/hall-water-game.js keeps to it; kept while the line is down
  const WAIT = 2500, TURN = 800;       // ms after the lobby's time before somebody else begins it: whoever has opened it is gone. One after the other
  const TOGETHER = 2000;               // ms in which the call of whoever was faster than me has to arrive
  const ASK = [1200, 2500, 4000, 7000, 11000, 15500, 18000, 22000];            // ms after I have told: is it settled? (after 15 s it is, whoever is missing)
  const ROUND = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  const now = () => performance.now(), wait = ms => new Promise(r => setTimeout(r, ms));
  const no = reason => ({ ok: false, reason }), seat = i => Number.isInteger(i) && i >= 0 && i < P.TEAM.length;
  const refused = e => /unauthori[sz]ed|permission/i.test(String((e && e.cause && e.cause.reason) || (e && e.message) || ''));
  // At most `burst` in a row, then one every `ms`.
  function tooMany(b, t, burst, ms) { b.n = Math.max(0, (b.n || 0) - (t - (b.t || t)) / ms); b.t = t; if (b.n > burst - 1) return true; b.n++; return false; }
  // The players as the database lists them: Map place → id.
  function listed(players) { const m = new Map(); for (const p of Array.isArray(players) ? players : []) if (p && seat(p.i) && typeof p.id === 'string' && !m.has(p.i)) m.set(p.i, p.id); return m; }

  function create({ settings, me, garden, data, on, server = sb }) {
    const tab = Math.random().toString(36).slice(2, 10), declined = new Set();
    let r = null;                      // the round I am in
    let call = null;                   // the last one I have heard of: { round, by, n, ends, at }
    let busy = false, turn = 0;        // on my way into one; what I have given up meanwhile is not waited for
    let hiddenAt = document.hidden ? now() : 0, clock = 0, sent = 0;

    const tell = (f, ...a) => { try { if (f) f(...a); } catch (e) { console.error('water net listener error:', e); } };
    const up = it => !!it && !!it.ch && it.ch.state === 'joined' && server.realtime.isConnected();
    const ask = async (name, ...a) => { try { return (await data[name](...a)) || no('failed'); } catch (e) { console.error(`water ${name} error:`, e); return no('failed'); } };

    // ================= finding one another =================
    function heard(id, act) {
      if (!act || act.do !== 'open' || !ROUND.test(act.round) || isUserBlocked(id)) return; const t = now(), same = call && call.round === act.round;
      if (same && call.by !== id) return;                                                   // (nobody else can shut it, or make it last)
      if (!(act.left > 0)) { if (same) { declined.add(act.round); call = null; } return; }
      if (declined.has(act.round) || (r && r.round === act.round) || (!same && called(t))) return;
      call = { round: act.round, by: id, n: act.n, ends: t + Math.min(act.left, P.LOBBY) * 1000, at: t };
    }
    // …while it is still open, as far as I know: whoever has opened it says so again and again.
    const called = t => (call && t < call.ends && t - call.at < 3 * P.CALL * 1000 && !isUserBlocked(call.by) ? call : null);
    const invite = () => { const t = now(), c = !busy && !(r && r.phase !== 'done') && P.members(settings) && me() ? called(t) : null; return c && { round: c.round, by: c.by, left: Math.ceil((c.ends - t) / 1000), n: c.n }; };
    function decline(round = call && call.round) { if (!round) return; declined.add(round); if (call && call.round === round) call = null; }
    // To everybody in the garden. False: not now.
    function shout(it, left) { try { const g = garden(); return !!g && g.act({ type: 'water', do: 'open', round: it.round, left, n: Math.max(1, folk(it).length) }) === true; } catch (e) { return false; } }

    async function into(f) {
      if (busy) return no('busy'); if (r) { if (r.phase !== 'done') return no('busy'); hangUp(); }
      if (!P.members(settings)) return no('off'); if (!me()) return no('signin');
      busy = true; const it = ++turn; try { return await f(() => turn === it); } finally { busy = false; }
    }
    const open = () => into(async still => {
      const g = garden(); if (!g || !g.online) return no('failed'); if (!(g.count > 1)) return no('alone');
      const a = await ask('open'); if (!still()) { if (a.ok) ask('leave', a.round); return no('left'); }
      if (a.ok) return enter(a, true, still);
      if (a.reason !== 'busy' || a.by || a.left <= P.rules(settings).seconds) return a;            // (that is one they are playing already, or the big blot)
      // Somebody was faster. If theirs has not begun yet it is what I wanted, too.
      let round = a.open && ROUND.test(a.round) ? a.round : null;
      for (const until = now() + TOGETHER; !round && still(); ) { const c = called(now()); if (c) round = c.round; else if (now() < until) await wait(100); else break; }
      return round && still() ? follow(round, still, a) : a;
    });
    const join = () => { const c = invite(); return c ? into(still => follow(c.round, still)) : Promise.resolve(no(busy || r ? 'busy' : 'late')); };
    async function follow(round, still, else1) {
      const left = call && call.round === round ? (call.ends - now()) / 1000 : P.LOBBY, a = await ask('join', round);
      if (!still()) { if (a.ok) ask('leave', round); return no('left'); }
      if (!a.ok) { if (a.reason !== 'failed') decline(round); return else1 || a; }
      return enter({ left, ...a, round }, false, still);
    }
    // The database has let me in: now the channel.
    async function enter(a, mine, still) {
      if (!ROUND.test(a.round) || !seat(a.i)) { if (a.round) ask('leave', a.round); return no('failed'); }
      const t = now(), left = Number.isFinite(a.left) ? H.util.clamp(a.left, 0, 60) : P.LOBBY;
      const it = r = { round: a.round, i: a.i, me: me(), mine, phase: 'dial', ends: t + left * 1000, at: Date.now(), names: listed(a.players), there: new Map(), players: new Map(), ch: null, dials: 0, downAt: 0, tickAt: t, said: null, callAt: 0, askAt: 0, tries: 0, anon: 0, queue: [], tokens: BURST, tokensAt: t, saidAt: t, timer: 0, told: new Set() };
      if (call && call.round === it.round) call = null; declined.add(it.round);
      dial(it); const until = t + DIAL; while (r === it && still() && !it.joined && now() < until) await wait(50);
      if (r !== it) return no(still() ? 'failed' : 'left');
      if (!it.joined || !still()) { hangUp(); ask('leave', it.round); return no(still() ? 'failed' : 'left'); }
      it.phase = 'lobby'; it.tickAt = now(); clearInterval(clock); clock = setInterval(tick, TICK); tick(); return { ok: true, reason: null };
    }

    // ================= the channel =================
    async function dial(it) {
      const n = ++it.dials, old = it.ch; it.ch = null; const mine = () => r === it && it.dials === n;
      try { await server.realtime.setAuth(); } catch (e) { /* then the server will say so */ }
      if (old) try { await server.removeChannel(old); } catch (e) { /* gone already */ }
      if (!mine()) return;
      try {
        const ch = it.ch = server.channel(`water:${it.round}`, { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: String(it.i) } } });
        ch.on('broadcast', { event: '*' }, m => { if (mine()) hear(it, m.event, m.payload); }).on('presence', { event: 'sync' }, () => { if (mine()) sync(it); })
          .subscribe((state, e) => { if (mine()) news(it, state, e); });
      } catch (e) { console.warn('water channel error:', e); later(it); }
    }
    const later = it => { const n = it.dials; setTimeout(() => { if (r === it && it.dials === n && !up(it)) dial(it); }, REDIAL); };
    function news(it, state, e) {
      if (state === 'SUBSCRIBED') {
        it.joined = true; Promise.resolve(it.ch.track({ k: tab, at: it.at })).catch(() => {}); if (it.phase !== 'play') send(it, 'h'); else flush(it); return;
      }
      // When only the line is down the library dials again and comes back in by itself. Else: anew. For how long, tick() knows.
      const cause = (e && e.cause) || {}; if (refused(e)) console.warn('water: not let into the channel (updates/0139_water_fight.sql):', String(cause.reason || e.message));
      if (state !== 'CHANNEL_ERROR' || refused(e) || (cause.reason && typeof cause.code !== 'number')) later(it);
    }
    function hangUp() { const it = r; r = null; clearInterval(clock); if (!it) return; clearTimeout(it.timer); it.dials++; if (it.ch) try { Promise.resolve(server.removeChannel(it.ch)).catch(() => {}); } catch (e) { /* gone already */ } }
    // Once it is over the database is not told that I go: whoever has left before what they have counted arrives gets no prize, and that is on its way.
    // Out of it without a word to anybody here, but for whoever has to know. keep: another tab of mine has my place now.
    function out(why, keep) {
      const it = r; if (!it) return; const play = it.phase === 'play' || it.phase === 'done'; if (!keep) { flush(it, true); send(it, 'x'); if (it.phase !== 'done') ask('leave', it.round); if (it.mine && !play && folk(it).length < 2) shout(it, 0); } hangUp();
      if (!why) return; if (play) tell(on.lost); else tell(on.lobby, null, why);
    }

    // ---------- speaking ----------
    function send(it, event, body) {
      if (!up(it)) return false; it.saidAt = now(); it.tokens -= 1; sent++;
      try { Promise.resolve(it.ch.send({ type: 'broadcast', event, payload: { i: it.i, ...body } })).catch(() => {}); } catch (e) { return false; }
      return true;
    }
    function say(messages) {
      const it = r; if (!it || (it.phase !== 'play' && it.phase !== 'done') || !Array.isArray(messages) || !messages.length) return;
      it.queue.push(...messages); if (it.queue.length > KEPT) it.queue.splice(0, it.queue.length - KEPT); flush(it);
    }
    function flush(it, last) {
      if (!it.queue.length || !up(it)) return; const t = now(); it.tokens = Math.min(BURST, it.tokens + (t - it.tokensAt) * PER / 1000); it.tokensAt = t;
      if (it.tokens >= 1 || last) send(it, 'm', { m: it.queue.splice(0, MANY) });
      if (it.queue.length && last) flush(it, last); else if (it.queue.length && !it.timer) it.timer = setTimeout(() => { it.timer = 0; if (r === it) flush(it); }, Math.max(20, (1 - it.tokens) * 1000 / PER));
    }

    // ---------- listening ----------
    function sync(it) {
      const all = it.ch.presenceState(), t = now(), here = new Set();
      for (const key of Object.keys(all)) {
        const i = Number(key); if (!seat(i) || String(i) !== key) continue;
        // Two tabs of mine have the same place. The one that came later has it.
        if (i === it.i) { if (all[key].some(m => m && m.k !== tab && Number.isFinite(m.at) && (m.at > it.at || (m.at === it.at && String(m.k) > tab)))) { out('lost', true); return; } continue; }
        here.add(i);
      }
      for (const i of here) if (!it.there.has(i) || !it.there.get(i).sure) it.there.set(i, { sure: true, at: t });
      for (const [i, p] of [...it.there]) if (p.sure && !here.has(i)) { it.there.delete(i); const p = it.players.get(i); doubt(it, i, t, p && p.bye ? SURE : DOUBT); }
      lobbyNews(it);
    }
    const doubt = (it, i, t, ms) => { const p = it.players.get(i); if (p && !p.gone) { p.heard = Math.min(p.heard, t - P.GONE * 1000 + ms); p.left = true; } };
    function hear(it, event, m) {
      if (!m || typeof m !== 'object' || !seat(m.i) || m.i === it.i) return; const t = now(), p = it.players.get(m.i);
      if (event === 'h' || (event === 'x' && !p)) { if (p || it.phase === 'play' || it.phase === 'done') return; const was = it.there.get(m.i); if (event === 'x') it.there.delete(m.i); else if (!was) it.there.set(m.i, { sure: false, at: t }); lobbyNews(it); return; }
      if (event === 'g') { if (it.phase === 'lobby' && t > it.askAt) { it.askAt = t + 1500; it.heardGo = true; begin(it); } return; }
      if (!p || p.gone || tooMany(p.talk, t, 16, 160)) return;
      if (event === 'x') { p.bye = true; doubt(it, m.i, t, it.there.has(m.i) ? DOUBT : SURE); return; }
      p.heard = t; p.left = p.bye = false;
      if (event === 'f') { it.told.add(m.i); return; }
      if (event !== 'm' || !Array.isArray(m.m) || (it.phase !== 'play' && it.phase !== 'done')) return;
      for (const w of m.m.slice(0, MANY)) if (w && typeof w === 'object' && !Array.isArray(w) && JSON.stringify(w).length <= ONE) tell(on.message, p.id, w);
    }

    // ================= who is there, and when it begins =================
    // The places of everybody who is in the channel, me too.
    function folk(it) { const t = now(); return [it.i, ...[...it.there].filter(([, p]) => p.sure || t - p.at < 6000).map(([i]) => i)].sort((a, b) => a - b); }
    const lobby = () => { const it = r; return it && (it.phase === 'lobby' || it.phase === 'starting') ? { round: it.round, mine: it.mine, left: Math.max(0, Math.ceil((it.ends - now()) / 1000)), players: folk(it).map(i => ({ id: i === it.i ? it.me : it.names.get(i) || null, i })) } : null; };
    function lobbyNews(it) { if (r !== it) return; const l = lobby(); if (!l) return; const s = `${l.left} ${l.players.map(p => p.i)}`; if (s === it.said) return; it.said = s; tell(on.lobby, l); }
    function go() { const it = r; if (!it || !it.mine || it.phase !== 'lobby' || folk(it).length < 2) return false; begin(it); return true; }
    // Asked by everybody: the list of players is what the database says, not what is said in the channel.
    async function begin(it) {
      it.phase = 'starting'; const from = now(), a = await ask('begin', it.round); if (r !== it) return; const t = now();
      if (!a.ok) {
        if (a.reason === 'alone') { out('alone'); return; }
        if (a.reason !== 'wait' && ++it.tries > 3) { out('failed'); return; }
        it.phase = 'lobby'; it.heardGo = false; it.askAt = t + 1200; return;
      }
      const list = listed(a.players); if (list.get(it.i) !== it.me || list.size < 2) { out('failed'); return; }
      const late = Math.max(0, Number(a.late) || 0) + (t - from) / 2000;
      it.phase = 'play'; it.saidAt = t; for (const [i, id] of [...list].sort((a, b) => a[0] - b[0])) if (i !== it.i) it.players.set(i, { id, i, heard: t, gone: false, left: false, bye: false, talk: {} });
      // Whoever begins it tells the rest, more than once: a word may be lost.
      if (!it.heardGo) for (const ms of [0, 700, 1600]) setTimeout(() => { if (r === it) send(it, 'g', { a: Math.round(late * 1000 + now() - t) }); }, ms);
      if (it.mine) shout(it, 0);
      tell(on.lobby, null, 'begin'); if (r === it) tell(on.begin, { round: it.round, players: [...list].sort((a, b) => a[0] - b[0]).map(([i, id]) => ({ id, i })), late, seconds: Number(a.seconds) > 0 ? Number(a.seconds) : P.rules(settings).seconds });
    }

    function tick() {
      const it = r; if (!it) return; const t = now(), slept = t - it.tickAt; it.tickAt = t; if (it.phase === 'done') return;
      if (up(it)) it.downAt = 0; else if (!it.downAt) it.downAt = t;
      const play = it.phase === 'play', most = P.GONE * 1000, id = me(); if (id === it.me) it.anon = 0; else if (!it.anon) it.anon = t;
      if (slept > most || (it.downAt && t - it.downAt > most) || (hiddenAt && t - hiddenAt > (play ? HIDDEN : most)) || (it.anon && (id || t - it.anon > NOBODY))) { out('lost'); return; }
      if (play) { listen(it, t); return; }
      lobbyNews(it); if (it.phase !== 'lobby' || r !== it) return;
      const over = t - it.ends;
      if (it.mine && over < -2000 && t > it.callAt) it.callAt = t + (shout(it, Math.round(-over / 1000)) ? P.CALL * 1000 : 1000);
      if (over < 0 || t < it.askAt) return;
      const all = folk(it); if (it.mine) { if (all.length < 2) out('alone'); else begin(it); return; }
      if (over > WAIT + all.indexOf(it.i) * TURN) { if (all.length < 2) out('alone'); else begin(it); }
    }
    // Who is silent, and a word from me when I have been.
    function listen(it, t) {
      const here = [...it.players.values()].filter(p => !p.gone), quiet = here.filter(p => t - p.heard > P.GONE * 1000);
      if (quiet.length && here.length > 1 && here.every(p => !p.left && t - p.heard > 1.7 * BEAT)) { out('lost'); return; }
      for (const p of quiet) { p.gone = true; tell(on.gone, p.id); if (r !== it) return; }
      flush(it); if (t - it.saidAt > BEAT) send(it, 'b');
    }

    // ================= the end =================
    async function finish(report) {
      const it = r; if (!it || it.phase !== 'play') return null; flush(it, true); it.phase = 'done'; const from = now(); let told = false, last = null;
      const all = () => [...it.players.values()].every(p => p.gone || it.told.has(p.i)), good = a => a && a.ok && a.done;
      const hand = async () => { const a = await ask('finish', it.round, report); if (a.ok || a.reason !== 'failed') { told = true; if (r === it) send(it, 'f'); } return a; };
      last = await hand(); let hurried = false;
      for (const ms of ASK) {
        if (good(last) || (told && !last.ok && last.reason !== 'failed')) break;
        while (now() - from < ms) { await wait(150); if (told && !hurried && all()) { hurried = true; break; } }
        last = await (told ? ask('result', it.round) : hand());
      }
      if (r === it) hangUp(); return good(last) ? last : null;
    }
    function leave() { turn++; out(''); }

    // ---------- the page ----------
    function onVisible() { if (document.hidden) { hiddenAt = hiddenAt || now(); return; } tick(); hiddenAt = 0; }
    function onHide() { leave(); }
    document.addEventListener('visibilitychange', onVisible); window.addEventListener('pagehide', onHide);
    function dispose() { leave(); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pagehide', onHide); }

    return {
      open, join, decline: () => decline(), heard, go, say, finish, leave, dispose,
      get invite() { return invite(); }, get lobby() { return lobby(); }, get online() { return up(r); }, get sent() { return sent; },
      get phase() { return !r ? '' : r.phase === 'play' || r.phase === 'done' ? r.phase : 'lobby'; },
      get players() { return r && (r.phase === 'play' || r.phase === 'done') ? [{ id: r.me, i: r.i }, ...[...r.players.values()].filter(p => !p.gone).map(p => ({ id: p.id, i: p.i }))].sort((a, b) => a.i - b.i) : []; },
    };
  }
})(window.Hall);
