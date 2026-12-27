// Hall.commonsData — what has been given to the ateliers' village, as the database knows it (2026-12-27): what
// js/hall-commons-plan.js promises, got from the functions of supabase/updates/0109_village_gifts.sql. No drawing. Needs
// supabase-client.js, common.js, auth.js, hall-core.js, hall-commons-plan.js, hall-data.js, hall-garden-data.js, hall-yard-data.js.
//
// Every function resolves, none rejects. While the site option villageGifts is off nothing is asked at all; while the SQL has not
// been applied it is asked once, and then everything says ok: false. What stands there comes along with the village
// (js/hall-garden-data.js, zone(n > 100): `gifts`): nothing is asked for it. With ?mock on a local server js/hall-atelier-mock.js
// answers, which has the things they share with the atelier.
//
//   has(settings)              whether presents can be given at all
//   give(village, spot, key)   { ok, gifts, reason }. gifts: what stands in that village now, also when it has been refused; null when
//                              that is not known. reason: js/hall-commons-plan.js, or 'error'. A lost answer is asked for once more by
//                              itself (the same thing on the same place twice is once); one press waits for the one before it
//   back(village, spot)        the same: taken back
//   count(key) · counts()      so many of my things stand on common ground: a number, or a Map of all of them. 0 while it is not known
// For js/hall-garden-data.js and js/hall-yard-data.js
//   of(rows)                   the gifts out of the rows of village()
//   heard(counts, began)       { key: n } from yard_me, or an array of gifts of the village I live in; asked for at `began` (Date.now())
//   since(village, began)      what stands there if I have given or taken back something after that: an answer from before does not
//                              undo it; else undefined
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const C = H.commons, pause = ms => new Promise(r => setTimeout(r, ms));
  H.commonsData = { has, give, back, count: key => counts().get(key) || 0, counts, of: rows => (C ? C.clean(rows) : []), heard, since };

  // ---------- asking ----------
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.atelierServer) return { off: true }; try { return { data: await H.atelierServer(fn, args) }; } catch (e) { console.error('commons mock error:', e); return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0109_village_gifts.sql has not been applied, no presents to the village'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // Asks nobody: 0109 switches the option on itself.
  function has(s) { return !!s && !!C && !!H.yardData && H.yardData.hasYards(s) && (H.mock ? !!H.mockGifts : s.villageGifts === true && !absent); }
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());
  async function stop() { return !has(await getSiteSettings()) ? 'off' : !me.id || await who() !== 'member' ? 'signin' : ''; }
  const WHY = ['signin', 'home', 'place', 'taken', 'many', 'missing', 'off'], why = r => (WHY.includes(r) ? r : 'error');

  // ---------- what is known ----------
  // own: { by, map, at }  how many of what I have given, and when I have last changed it. told: village → { by, gifts, at } the
  // answer to that change.
  let own = null, line = Promise.resolve(); const told = new Map();
  function counts() { return new Map(own && own.by === me.id ? own.map : []); }
  function heard(what, began) {
    if (!C || !me.id || !what || (own && own.by === me.id && own.at >= began)) return;
    const rows = Array.isArray(what) ? what.filter(g => g.mine).map(g => [g.key, 1]) : Object.entries(what), map = new Map();
    for (const [key, n] of rows) if (Object.hasOwn(C.KEYS, key) && Number.isInteger(n) && n > 0) map.set(key, (map.get(key) || 0) + n);
    own = { by: me.id, map, at: own && own.by === me.id ? own.at : 0 };
  }
  function since(village, began) { const t = told.get(village); return t && t.by === me.id && t.at >= began ? t.gifts.map(g => ({ ...g })) : undefined; }

  // ---------- giving and taking back ----------
  function inTurn(fn, args, village) { const by = me.id, turn = line.then(() => send(fn, args, village, by)); line = turn.catch(() => {}); return turn; }
  function give(village, spot, key) { return inTurn('village_gift', { p_village: village, p_spot: spot, p_key: key }, village); }
  function back(village, spot) { return inTurn('village_gift_back', { p_village: village, p_spot: spot }, village); }
  async function send(fn, args, village, by) {
    const no = (reason, gifts = null) => ({ ok: false, gifts, reason });
    try {
      const s = await stop(); if (s) return no(s); if (by !== me.id) return no('error');
      let r = await ask(fn, args); if (r.lost) { await pause(1200); if (by === me.id) r = await ask(fn, args); }
      if (by !== me.id) return no('error'); if (!r.data) return no(r.off ? 'off' : 'error');
      const d = r.data, ok = d.ok === true, reason = ok ? null : why(d.reason); if (!Array.isArray(d.gifts)) return no(reason || 'error');
      const gifts = C.clean(d.gifts), at = Date.now(); told.set(village, { by, gifts, at });
      // (Only in the village I live in is anything mine: a refusal from elsewhere says nothing of what I have given.)
      if (reason !== 'home') { own = null; heard(gifts, at); if (own) own.at = at; }
      return { ok, gifts: gifts.map(g => ({ ...g })), reason };
    } catch (e) { console.error('commons error:', e); return no('error'); }
  }
})(window.Hall = window.Hall || {});
