// Hall.monsterNet — the line between the members who fight the blot together (js/hall-monster-plan.js; 2027-01-01). Needs supabase-client.js, common.js,
// hall-core.js, hall-monster-plan.js. No drawing, no rules, and nothing that counts: who has hit how often goes to the database (js/hall-monster-data.js).
//
// Hall.monsterNet.create({ me, on, server }) -> line       me: () => my id | null · server: what to talk to instead of `sb`, for trying things out
//   on.shots(id, list)   somebody has shot: [[x, z, tx, ty, tz, seconds ago, '#rrggbb'], …] as game.say() gave it, for game.heard(id, list). Only its shape and size have been looked at
//   on.n(count)          how many are on the line, me among them, whenever it has changed
//   line.join(id)        the appearance I have taken a pistol for. Again with the same one: nothing. With another: that one instead. While the month's messages are used up (monsterData.quiet): not at all
//   line.say(shots)      call it every frame, an empty list costs nothing
//   line.leave()         what was still to be said goes out first · line.online · line.n (0 while it is shut) · line.sent messages, to be counted · line.dispose()
//
// WHAT IS SAID in 'monster:<id>', private, for members only and only while it is there (0140, monster_may_join): event 's' { u: my id, s: [shot, …] }, and Presence under my id.
// Where people are is not said: the village's own channel has that (js/hall-net.js), with the same ids, and members know those from there.
//
// WHAT IT COSTS   A message counts once for whoever says it and once for everybody who hears it: n. Each says one every max(SEND, n * 0.25) seconds at most, and none without a shot: n * n / that in a second, 32 for six and 48 for
// twelve. Shots that come faster wait and go together, so many at most; a page nobody looks at lets go of the line after HIDDEN and comes back with its owner.
//
// NOBODY PROVES WHO THEY ARE: Realtime does not tell who has sent something, a member could write another one's id. All that comes of it is a squirt that is drawn from where that one stands.
"use strict";
(function (H) {
  const P = H.monsterPlan; if (!P) return;
  H.monsterNet = { create };
  const MANY = 16, OLD = 6000, HIDDEN = 12000, REDIAL = [1200, 2500, 5000, 10000, 15000], REFUSED = 3;      // shots in one message · ms after which one is no longer worth saying · … · so often turned away, then no more
  const now = () => performance.now(), finite = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1000;
  const refused = e => /unauthori[sz]ed|permission/i.test(String((e && e.cause && e.cause.reason) || (e && e.message) || ''));
  const shot = s => Array.isArray(s) && s.length === 7 && s.slice(0, 6).every(finite) && /^#[0-9a-f]{6}$/i.test(s[6]);

  function create({ me: mine, on = {}, server = H.mock && H.mockServer ? H.mockServer() : sb }) {
    const tab = Math.random().toString(36).slice(2, 10), tell = (f, ...a) => { try { if (f) f(...a); } catch (e) { console.error('monster net listener error:', e); } };
    let it = null, queue = [], sentAt = -1e9, timer = 0, hidden = 0, sent = 0, count = 0;
    const up = () => !!it && !!it.ch && it.ch.state === 'joined' && server.realtime.isConnected();
    const counted = n => { if (n !== count) { count = n; tell(on.n, n); } };

    // ---------- the channel ----------
    function join(id) {
      if (it && it.id === id) return; hangUp(); const by = mine(); if (!by || typeof id !== 'string' || !id || (H.monsterData && H.monsterData.quiet)) return;
      it = { id, by, ch: null, dials: 0, tries: 0, no: 0, talk: new Map() }; if (!document.hidden) dial(it);
    }
    async function dial(l) {
      const n = ++l.dials, old = l.ch, still = () => it === l && l.dials === n; l.ch = null;
      try { await server.realtime.setAuth(); } catch (e) { /* then the server will say so */ }
      if (old) try { await server.removeChannel(old); } catch (e) { /* gone already */ }
      if (!still()) return;
      try {
        const ch = l.ch = server.channel(`monster:${l.id}`, { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: l.by } } });
        ch.on('broadcast', { event: 's' }, m => { if (still()) hear(l, m.payload); }).on('presence', { event: 'sync' }, () => { if (still()) counted(Object.keys(ch.presenceState()).length || 1); })
          .subscribe((state, e) => { if (still()) news(l, state, e); });
      } catch (e) { console.warn('monster channel error:', e); again(l); }
    }
    function again(l) { const n = l.dials, ms = REDIAL[Math.min(l.tries++, REDIAL.length - 1)]; setTimeout(() => { if (it === l && l.dials === n && !up() && !document.hidden) dial(l); }, ms); }
    function news(l, state, e) {
      if (state === 'SUBSCRIBED') { l.tries = l.no = 0; Promise.resolve(l.ch.track({ k: tab })).catch(() => {}); counted(Math.max(1, count)); flush(); return; }
      const no = refused(e), cause = (e && e.cause) || {}; if (no) { console.warn('monster: not let into the channel (updates/0140_monster.sql):', String(cause.reason || e.message)); if (++l.no >= REFUSED) { hangUp(); return; } }
      // When only the line is down the library dials again and comes back in by itself.
      if (state !== 'CHANNEL_ERROR' || no || (cause.reason && typeof cause.code !== 'number')) again(l);
    }
    function hangUp() { const l = it; it = null; clearTimeout(timer); timer = 0; queue = []; if (l) { l.dials++; if (l.ch) try { Promise.resolve(server.removeChannel(l.ch)).catch(() => {}); } catch (e) { /* gone already */ } } counted(0); }
    function leave() { if (it && queue.length) speak(); hangUp(); }

    // ---------- speaking ----------
    const every = () => 1000 * Math.max(P.SEND, count * 0.25);
    function say(shots) { if (!it || !Array.isArray(shots) || !shots.length) return; const t = now(); for (const s of shots) if (shot(s)) queue.push({ s, t }); if (queue.length > MANY) queue.splice(0, queue.length - MANY); flush(); }
    function flush() {
      if (!queue.length || timer) return; const wait = sentAt + every() - now();
      if (wait > 0) { timer = setTimeout(() => { timer = 0; flush(); }, wait); return; } if (up()) speak(); else { const t = now(); queue = queue.filter(q => t - q.t < OLD); }
    }
    // (The seconds ago: as of now, not of when it was given to me.)
    function speak() {
      const t = now(), s = queue.filter(q => t - q.t < OLD).map(q => [...q.s.slice(0, 5).map(v => Math.round(v * 100) / 100), Math.round((q.s[5] + (t - q.t) / 1000) * 100) / 100, q.s[6]]); queue = []; if (!s.length || !up()) return;
      sentAt = t; sent++; try { Promise.resolve(it.ch.send({ type: 'broadcast', event: 's', payload: { u: it.by, s } })).catch(() => {}); } catch (e) { /* the next one then */ }
    }

    // ---------- listening ----------
    function hear(l, m) {
      if (!m || typeof m.u !== 'string' || m.u.length > 60 || m.u === l.by || !Array.isArray(m.s) || (typeof isUserBlocked === 'function' && isUserBlocked(m.u))) return;
      // Nobody can speak more often than this; whoever does is not heard.
      const t = now(), b = l.talk.get(m.u) || { n: 0, t }; b.n = Math.max(0, b.n - (t - b.t) / 1000); b.t = t; if (l.talk.size < 200 || l.talk.has(m.u)) l.talk.set(m.u, b); else return; if (b.n > 3) return; b.n++;
      const list = m.s.slice(0, MANY).filter(s => shot(s) && s[5] >= 0 && s[5] < 12); if (list.length) tell(on.shots, m.u, list);
    }

    // ---------- the page ----------
    function onVisible() {
      clearTimeout(hidden); hidden = 0; if (!it) return;
      if (document.hidden) hidden = setTimeout(() => { const l = it; if (!l || !document.hidden) return; l.dials++; const ch = l.ch; l.ch = null; queue = []; if (ch) try { Promise.resolve(server.removeChannel(ch)).catch(() => {}); } catch (e) { /* gone already */ } counted(0); }, HIDDEN);
      else if (!it.ch || !up()) dial(it);
    }
    document.addEventListener('visibilitychange', onVisible); window.addEventListener('pagehide', hangUp);
    function dispose() { leave(); clearTimeout(hidden); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pagehide', hangUp); }
    return { join, say, leave, dispose, get online() { return up(); }, get n() { return count; }, get sent() { return sent; } };
  }
})(window.Hall);
