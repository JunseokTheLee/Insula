// Hall.blotData — the tiny blots (js/hall-blot-plan.js), as far as the database is asked: what one that I have caught brings. Where and when they are, nobody asks:
// every page works it out by itself. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-blot-plan.js.
// Database: supabase/updates/0145_tiny_blots.sql, its rules are written there. With ?mock on a local server js/hall-mock.js answers (H.mockBlotServer), and
// nothing is written anywhere.
//
//   has(settings)                    bool: there may be some. False while the option is off, and once the database has said that 0145 is not there
//   catch1({ zone, lane, turn })     Promise, never rejects: { ok, fruits, have, reason }
//        ok true     it counts. fruits: what it has brought; 0 with reason 'daily': those of today have all been given. have: all I have now (Hall.fruits knows of it already)
//        ok false    fruits 0, have null, and the reason: 'signin' (a guest, or signing up is not finished) · 'off' (there are no fruits for them just now: say only that it is glad) · 'gone' (no such one by the
//                    database's clock: that of this device is minutes off, or I was very late) · 'soon' (several pages of mine at once) · 'lost' (no answer: the fruits may have been given all the same) · 'error'
//
// Each member's catches have to lie GAP seconds apart. So they go one after the other here, and whoever is too early is asked again when the time has come: catch as many as you like, each of them gets
// its answer. The same one twice at once is one question; asked for again later it gets the same answer. Nothing is given twice, so what has been lost on the way is asked for again.
"use strict";
(function (H) {
  const P = H.blotPlan; if (!P) return;
  const PATIENCE = 8000, AGAIN = [700, 2000], EARLY = 4;      // ms: an answer that takes longer counts as lost · before asking once more · how often 'soon' is waited out
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const whole = (v, hi, or) => { const n = Number(v); return v != null && v !== '' && Number.isSafeInteger(n) && n >= 0 && n <= hi ? n : or; };
  const no = reason => ({ ok: false, fruits: 0, have: null, reason });

  let absent = false;                                         // 0145 has not been applied
  const has = s => !absent && P.on(s) && (!H.mock || !!H.mockBlotServer);

  // { data }, { off: true }: there is no such thing here, { lost: true } or { failed: true }: it has answered, with an error.
  async function once(args) {
    if (H.mock) { try { return { data: await H.mockBlotServer('blot_catch', args) }; } catch (e) { return { lost: true }; } }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc('blot_catch', args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0145_tiny_blots.sql has not been applied, no tiny blots'); absent = true; return { off: true }; }
      console.error('blot_catch error:', error); return error.code ? { failed: true } : { lost: true };
    } catch (e) { console.error('blot_catch error:', e); return { lost: true }; } finally { clearTimeout(timer); }
  }
  async function ask(by, args) {
    let reason = 'error';
    for (let k = 0, early = 0; k <= AGAIN.length;) {
      if (me.id !== by) return no('signin');                  // (somebody else has signed in, or nobody is, any more)
      const { data, off, lost } = await once(args); if (off) return no('off'); if (me.id !== by) return no('signin');
      if (data && data.ok === true) {
        const fruits = whole(data.fruits, 100, 0), have = whole(data.have, 1e9, null); if (fruits && have != null && H.fruits && H.fruits.set) H.fruits.set(have);
        return { ok: true, fruits, have, reason: fruits ? null : 'daily' };
      }
      if (data && data.reason === 'soon') { if (++early > EARLY) return no('soon'); await pause(Math.min(P.GAP, Math.max(0.2, Number(data.wait) || P.GAP)) * 1000 + 60); continue; }
      if (data) return no(['signin', 'off', 'gone'].includes(data.reason) ? data.reason : 'error');
      reason = lost ? 'lost' : 'error'; if (k < AGAIN.length) await pause(AGAIN[k]); k++;
    }
    return no(reason);
  }

  const asked = new Map(); let last = Promise.resolve();      // those on their way or waiting for their turn: 'who|zone:lane:turn' → promise
  async function catch1(it) {
    try {
      const by = me.id; if (!by) return no('signin');
      const s = await getSiteSettings(); if (!has(s) || !P.rules(s).daily) return no('off');
      const { zone, lane, turn } = it || {}; if (![zone, lane, turn].every(n => Number.isInteger(n) && n >= 0 && n < 2 ** 31)) return no('gone');
      const key = `${by}|${zone}:${lane}:${turn}`; if (asked.has(key)) return asked.get(key);
      const p = last.then(() => ask(by, { p_zone: zone, p_lane: lane, p_turn: turn })).catch(e => { console.error('blot_catch error:', e); return no('error'); });
      asked.set(key, p); last = p; p.then(() => asked.delete(key)); return p;
    } catch (e) { console.error('blot_catch error:', e); return no('error'); }
  }

  H.blotData = Object.freeze({ has, catch1 });
})(window.Hall);
