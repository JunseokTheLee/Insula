// Hall.monsterData — the blot that eats colours, as far as the database is asked (js/hall-monster-plan.js, THE DATABASE; 2027-01-01). No drawing, no line between
// those who fight: that is js/hall-monster-net.js. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-monster-plan.js.
// Database: supabase/updates/0140_monster.sql and 0147_monster_garden.sql, the rules are written there. With ?mock on a local server js/hall-mock.js answers
// (H.mockMonsterServer), and nothing is written anywhere.
//
// Every function resolves, none rejects: { ok: false, reason } instead. While the site options say no, nothing is asked; while the SQL has not been applied it is
// asked once, and then ready is false and everything says 'off'.
//
//   ready            bool: 0140 is there and switched on
//   village 0        is the garden all of us share, and with it the hall, into which that one goes later (0147). In a grey village it is never 0
//   look(village?)   { ok, event, grey, bow, next, quiet, muted, owed, reason }      a member's may bring it out, a guest's only reads. village: whose grey and rainbow; without it, wherever there is some
//        event       an Appearance { id, village, seed, age, need, hits, fighters, state, total, gather, mine } or null. mine: how many of the hits are mine, as far as the database knows. total, gather: in seconds, as they were when it came: use them instead of
//                    those of the site options, somebody's page may still hold the old ones. It is still there for five minutes after it is over (state 'won' | 'lost'; age then stands still)
//        grey        { id, village, left, stains: [bool × 20] } or null · bow { village, left } or null: seconds
//        next        seconds until it is worth asking again, a minute at most: an admin may call it at any moment. Ask then whatever it was for. While one is here: soon, for it may be driven off at any moment
//        owed        the id of one I have helped to drive off within the last three days without having been given its fruits (I had gone, or the answer was lost): ask its result. Or null
//        reason      with ok false: 'off' | 'failed' (next says when to try once more)
//   tell(id, mine)   { ok, event, reason }      mine: the total of my hits. One at a time; of those that wait only the newest goes out. ok false: 'off' | 'signin' | 'late' (there is no such one) | 'failed'
//   result(id)       { ok, state, fighters, fruits, have, reason }      state 'here': not over yet. reason 'few': I have hit too seldom · 'off': there are no picture fruits just now · 'late': too long ago.
//                    The fruits are given once, and the same answer as often as it is asked for. Hall.fruits knows of them already
//   wash(id, i)      { ok, grey, reason }      grey null: that was the last stain. reason 'late': it is over, or another one is grey now
//   mute(on)         { ok, muted, reason } · muted, quiet: as they were said last
//
// ALL OF THEM MAY BE ASKED TWICE: the database does nothing a second time. So whatever is lost on the way is asked for again here.
"use strict";
(function (H) {
  const P = H.monsterPlan; if (!P) return;
  const PATIENCE = 8000, AGAIN = [700, 2000], SOON = 900, RETRY = 30;      // ms; an answer that takes longer counts as lost · washed too soon after the last · s after which to look again when it failed
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, STAINS = P.STAINS.length;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const number = (v, lo, hi, or) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or; }, whole = (v, lo, hi, or) => { const n = number(v, lo, hi, null); return n == null ? or : Math.round(n); };
  const known = id => typeof id === 'string' && UUID.test(id);

  let settings = null, absent = false, muted = false, quiet = false;
  if (typeof getSiteSettings === 'function') getSiteSettings().then(s => { settings = s; }).catch(() => {});
  const on = () => !!settings && !absent && P.on(settings) && (!H.mock || !!H.mockMonsterServer);

  // ---------- asking ----------
  // { data, took }, { off: true }: there is no such thing here, or { lost: true }.
  async function once(fn, args) {
    const from = performance.now(), took = () => (performance.now() - from) / 1000;
    if (H.mock) { if (!H.mockMonsterServer) return { off: true }; try { return { data: await H.mockMonsterServer(fn, args), took: took() }; } catch (e) { return { lost: true }; } }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data, took: took() };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0140_monster.sql has not been applied, no blot comes to the village'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // guest: whoever is not signed in may ask it, too. begun: what has begun is seen to its end, whatever the options have come to say meanwhile.
  async function ask(fn, args, read, { tries = 2, guest = false, begun = false } = {}) {
    const no = reason => ({ ok: false, reason });
    try {
      settings = await getSiteSettings(); if (begun ? absent : !on()) return no('off');
      const by = me.id; if (!by && !guest) return no('signin');
      for (let k = 0; k < tries; k++) {
        if (k) await pause(AGAIN[Math.min(k, AGAIN.length) - 1]);
        const { data, off, took } = await once(fn, args); if (by !== me.id) return no('failed'); if (off) return no('off');
        if (data && typeof data === 'object') return data.ok === true ? { ok: true, reason: null, ...read(data, took) } : no(['off', 'signin', 'late', 'soon'].includes(data.reason) ? data.reason : 'failed');
      }
    } catch (e) { console.error(`${fn} error:`, e); }
    return no('failed');
  }

  // ---------- the database's words ----------
  const STATES = ['here', 'won', 'lost'];
  // took: how long the answer was on its way, there and back: it is older by half of that.
  function appearance(e, took = 0) {
    if (!e || !known(e.id) || !STATES.includes(e.state)) return null; const total = number(e.total, 60, 3600, P.rules(settings).total), age = number(e.age, 0, 7200, 0);
    return { id: e.id, village: whole(e.village, 0, 99, 1), seed: whole(e.seed, 1, 4294967295, 1), age: e.state === 'here' ? Math.min(total, age + Math.min(took, 4) / 2) : age, need: whole(e.need, 1, 1e6, P.need(1)), hits: whole(e.hits, 0, 1e6, 0), fighters: whole(e.fighters, 0, 1e4, 0), state: e.state, total, gather: number(e.gather, 0, total, P.rules(settings).gather), mine: whole(e.mine, 0, 9999, 0) };
  }
  const greyOf = g => (g && known(g.id) && Number(g.left) > 0 && Array.isArray(g.stains) ? { id: g.id, village: whole(g.village, 1, 99, 1), left: number(g.left, 0, 1e6, 0), stains: Array.from({ length: STAINS }, (_, i) => g.stains[i] === true) } : null);
  const bowOf = b => (b && Number(b.left) > 0 ? { village: whole(b.village, 0, 99, 1), left: number(b.left, 0, 1e6, 0) } : null);
  function seen(d, took) {
    quiet = d.quiet === true; muted = d.muted === true;
    return { event: appearance(d.event, took), grey: greyOf(d.grey), bow: bowOf(d.bow), next: d.next == null ? null : Math.max(0.5, number(d.next, 0, 864e3, RETRY)), quiet, muted, owed: known(d.owed) ? d.owed : null };
  }

  // ---------- what can be asked ----------
  async function look(village = null) {
    const r = await ask('monster_look', { p_village: Number.isInteger(village) && village >= 0 && village < 100 ? village : null }, seen, { guest: true });
    return r.ok ? r : { ...r, event: null, grey: null, bow: null, next: r.reason === 'failed' ? RETRY : null, quiet, muted, owed: null };
  }
  // One at a time. Whoever asks while one is on its way waits for it, and then goes along with everybody else who waits.
  let going = null, queue = null;
  function tell(id, mine) {
    const n = Math.floor(Number(mine)); if (!known(id) || !(n >= 0)) return Promise.resolve({ ok: false, reason: 'late' });
    const send = (i, hits) => { const p = ask('monster_tell', { p_event: i, p_hits: Math.min(hits, 9999) }, (d, took) => ({ event: appearance(d.event, took) }), { begun: true }); going = p; p.then(() => { if (going === p) going = null; }); return p; };
    if (!going) return send(id, n);
    if (queue && queue.id === id) { queue.n = Math.max(queue.n, n); return queue.p; }
    const q = queue = { id, n }; q.p = going.then(() => { if (queue === q) queue = null; return send(q.id, q.n); }); return q.p;
  }
  async function result(id) {
    if (!known(id)) return { ok: false, reason: 'late' };
    return ask('monster_result', { p_event: id }, d => {
      const have = whole(d.have, 0, 1e9, null), fruits = whole(d.fruits, 0, 1000, 0); if (fruits && have != null && H.fruits && H.fruits.set) H.fruits.set(have);
      return { state: STATES.includes(d.state) ? d.state : 'here', fighters: whole(d.fighters, 0, 1e4, 0), fruits, have, reason: ['few', 'off'].includes(d.reason) ? d.reason : null };
    }, { tries: 3, begun: true });
  }
  async function wash(id, i) {
    if (!known(id) || !Number.isInteger(i) || i < 0 || i >= STAINS) return { ok: false, grey: null, reason: 'late' };
    for (let k = 0; ; k++) { const r = await ask('monster_wash', { p_event: id, p_stain: i }, d => ({ grey: greyOf(d.grey) }), { begun: true }); if (r.reason === 'soon' && k < 3) { await pause(SOON); continue; } return r.ok ? r : { ...r, grey: null }; }
  }
  async function mute(want) { const r = await ask('monster_mute', { p_on: want === true }, d => { muted = d.muted === true; return {}; }); return { ...r, muted }; }

  H.monsterData = { get ready() { return on(); }, get muted() { return muted; }, get quiet() { return quiet; }, look, tell, result, wash, mute };
})(window.Hall);
