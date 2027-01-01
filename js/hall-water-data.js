// Hall.waterData — the water fight among members, as far as the database is asked (js/hall-water-plan.js, MEMBERS, "H"; 2026-12-31). No drawing, no
// line between the players: that is js/hall-water-net.js. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-data.js (who), hall-water-plan.js.
// Database: supabase/updates/0139_water_fight.sql, its rules are written there. With ?mock on a local server js/hall-mock.js answers
// (H.mockWaterServer), and nothing is written anywhere.
//
// Every function resolves, none rejects: { ok: false, reason } instead. While the site options say no, nothing is asked; while the SQL has not been applied
// it is asked once, and then ready is false and everything says 'off': there is practice with the people of the village.
//
//   ready                    bool: members can play one another here. (Whoever is not signed in hears 'signin' when they try)
//   open() · join(round)     { ok, reason, round, i, mine, players: [{ id, i }], left, seats, seconds }
//        i: my place in waterPlan.TEAM · mine: I have opened it, or whoever did has gone and it is mine now · left: seconds until it can begin without a word
//        reason 'off' | 'signin' | 'busy' (left: about so many seconds till the garden is free; by: 'monster' when it is the big blot that is there, js/hall-monster-plan.js, and not another round) | 'full' | 'late' | 'month' | 'failed'
//   begin(round)             { ok, reason, round, i, mine, players, seconds, late }      players: those who play. late: it began so many seconds ago, 0.37 for one
//        reason also 'alone' (after the 20 seconds that has closed it) | 'wait' (not mine, and they are not over)
//   finish(round, report)    a Prize. report: game.report(), { [id]: { hits, got } }. Only the first counts, so it may be told again
//   result(round)            a Prize { ok, done, left, place, fruits, have, kind: 'first' | 'part' | null, reason, board: [{ id, i, hits, got, place }] }
//        done false: ask again in left seconds. reason null | 'daily' | 'same' | 'few' | 'odds' | 'late' (told after it was settled); ok false: 'early' | 'late' | 'failed' | 'off'
//        Hall.fruits knows of the fruits already.
//   leave(round)             { ok }. Also while the page is going away: then nobody need wait for the answer
//
// ALL OF THEM MAY BE ASKED TWICE: the database gives the same answer again and does nothing a second time. So whatever is lost on the way is asked for again here.
"use strict";
(function (H) {
  const PATIENCE = 8000, AGAIN = [700, 2000];          // ms; an answer that takes longer counts as lost, and is asked for again after so long
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const NO = ['off', 'signin', 'busy', 'full', 'late', 'month', 'alone', 'wait', 'early'], WHY = ['daily', 'same', 'few', 'odds', 'late'];
  const pause = ms => new Promise(r => setTimeout(r, ms)), whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const known = id => typeof id === 'string' && id.length < 80 && (UUID.test(id) || !!H.mock);

  let settings = null, absent = false, token = '';
  if (typeof getSiteSettings === 'function') getSiteSettings().then(s => { settings = s; }).catch(() => {});
  const on = () => !!settings && !absent && !!H.waterPlan && H.waterPlan.members(settings) && (!H.mock || !!H.mockWaterServer);

  // ---------- asking ----------
  // { data }, { off: true }: there is no such thing here, or { lost: true }.
  async function once(fn, args) {
    if (H.mock) { if (!H.mockWaterServer) return { off: true }; try { return { data: await H.mockWaterServer(fn, args) }; } catch (e) { return { lost: true }; } }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0139_water_fight.sql has not been applied, no water fight among members'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // tries: how often in all. begun: a round that is on is seen to its end, whatever the options have come to say meanwhile.
  async function ask(fn, args, read, { tries = 2, begun = false } = {}) {
    const no = reason => ({ ok: false, reason });
    try {
      settings = await getSiteSettings(); if (begun ? absent : !on()) return no('off');
      const by = me.id; if (!by || (!H.mock && H.data && H.data.who && await H.data.who() !== 'member')) return no('signin');
      for (let k = 0; k < tries; k++) {
        if (k) await pause(AGAIN[Math.min(k, AGAIN.length) - 1]);
        const { data, off } = await once(fn, args); if (by !== me.id) return no('failed'); if (off) return no('off');
        if (data && typeof data === 'object') return data.ok === true ? { ok: true, reason: null, ...read(data) } : { ...no(NO.includes(data.reason) ? data.reason : 'failed'), ...(whole(data.left, 0) && { left: whole(data.left, 0) }), ...(data.by === 'monster' && { by: 'monster' }) };
      }
    } catch (e) { console.error(`${fn} error:`, e); }
    return no('failed');
  }
  // For leaving while the page goes away: there is no time then to ask who I am.
  async function keepToken() { if (H.mock) return; try { const { data } = await sb.auth.getSession(); token = (data && data.session && data.session.access_token) || ''; } catch (e) { token = ''; } }

  // ---------- the database's words ----------
  const players = l => (Array.isArray(l) ? l : []).filter(p => p && known(p.id) && whole(p.i, 9) < 6).map(p => ({ id: p.id, i: p.i }));
  const lobby = d => ({ round: d.round, i: whole(d.i, 0), mine: d.mine === true, players: players(d.players), seconds: whole(d.seconds, 180), ...('seats' in d && { seats: whole(d.seats, 6), left: whole(d.left, 0) }), ...('late' in d && { late: Math.max(0, Number(d.late) || 0) }) });
  function prize(d) {
    const done = d.done === true, have = whole(d.have, null);
    if (done && have != null && whole(d.fruits, 0) && H.fruits && H.fruits.set) H.fruits.set(have);
    return { done, left: whole(d.left, 0), place: done ? whole(d.place, null) : null, fruits: done ? whole(d.fruits, 0) : 0, have, kind: done && ['first', 'part'].includes(d.kind) ? d.kind : null, reason: done && WHY.includes(d.reason) ? d.reason : null,
      board: (Array.isArray(d.board) ? d.board : []).filter(p => p && known(p.id)).map(p => ({ id: p.id, i: whole(p.i, 0), hits: whole(p.hits, 0), got: whole(p.got, 0), place: whole(p.place, 1) })) };
  }

  // ---------- what can be asked ----------
  const failed = { ok: false, reason: 'failed' }, late = { ok: false, reason: 'late' };
  async function open() { const r = await ask('water_open', {}, lobby); if (r.ok) keepToken(); return r; }
  async function join(round) { if (!known(round)) return { ...late }; const r = await ask('water_join', { p_round: round }, lobby); if (r.ok) keepToken(); return r; }
  async function begin(round) { if (!known(round)) return { ...late }; const r = await ask('water_begin', { p_round: round }, lobby, { tries: 3 }); if (r.ok) keepToken(); return r; }
  async function result(round) { return known(round) ? ask('water_result', { p_round: round }, prize, { begun: true }) : { ...late }; }
  async function finish(round, report) {
    if (!known(round)) return { ...late }; if (!report || typeof report !== 'object') return { ...failed };
    const said = {}; for (const [id, r] of Object.entries(report)) if (known(id) && r && whole(r.hits, null) != null && whole(r.got, null) != null) said[id] = { hits: Number(r.hits), got: Number(r.got) };
    return ask('water_finish', { p_round: round, p_report: said }, prize, { tries: 3, begun: true });
  }
  async function leave(round) {
    if (!known(round) || !me.id) return { ok: false, reason: 'late' };
    if (H.mock || !token) return ask('water_leave', { p_round: round }, () => ({}), { begun: true });
    try {
      const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/water_leave', { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_round: round }) });
      if (r.ok) return { ok: true, reason: null }; if (r.status !== 401) return { ...failed };
    } catch (e) { return { ...failed }; }
    token = ''; return ask('water_leave', { p_round: round }, () => ({}), { begun: true });        // (the sign-in had been renewed meanwhile)
  }

  H.waterData = { get ready() { return on(); }, open, join, begin, finish, result, leave };
})(window.Hall);
