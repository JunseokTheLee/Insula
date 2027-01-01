// Hall.yardData — the yards of the village as the database knows them (2026-12-27): what js/hall-yard-plan.js
// promises, got from the functions of supabase/updates/0099_yards.sql. No drawing. Needs supabase-client.js,
// common.js, auth.js, hall-core.js, hall-yard-plan.js, hall-data.js, hall-garden-data.js.
//
// Every function resolves, none rejects. While the site option yardEnabled is off nothing is asked at all; while the
// SQL has not been applied it is asked once, and then everything says ok: false. Everybody's yards come along with the
// village (js/hall-garden-data.js, zone(n > 100): `yard` of each of its lots, through of() here): nothing is asked for
// them. With ?mock on a local server js/hall-atelier-mock.js answers, which has the things they share with the atelier.
//
//   hasYards(settings)   whether there are yards at all
//   mine(anew)           { ok, yard, village, lot, reason }. yard is never null while ok: an empty one is { things: [], house } with
//                        every part null. reason 'signin' | 'none' (I have no lot) | 'off' | 'error'. Remembered, also from the
//                        village itself; whoever is known to have no lot is not asked about. mine(true) asks again: after atelier_save
//                        or atelier_sell has said 'missing' or 'placed' for no reason one can see (another tab, another device)
//   save(yard)           { ok, yard, reason }. yard: what the database has now, also when it has refused; null when that is not
//                        known. reason also 'missing' (not mine, or it stands in the atelier or on the village's common ground) | 'place'. Safe to be sent again: a lost answer
//                        is asked for once more by itself, and one save waits for the one before it. The yard it answers may have a larger `size` than the one that was sent. A yard without a
//                        size is taken to be as large as mine is. The database is told which size this page knows of: one that knows of a smaller one does not see all that stands there, and is refused
//   gates()              whether one may choose the way in (updates/0116_yard_gate.sql): known once mine(true) has been answered; false before
//   grows()              whether yards become larger (updates/0143_yard_size.sql): known once mine(true) or save() has been answered; false before. Without it every size is 0
//   each()               every thing counts for it, not only the kinds (updates/0144_yard_count.sql): known with grows()
//   replants()           its places for plants can be moved (updates/0148_yard_replant.sql): known with grows(). Without it every yard's spots are null
//   of(lots)             [yard | null × 10], by the number of the lot, out of the rows of village() or the lots of zone(). null: as in the beginning
// For js/hall-garden-data.js
//   heard(place, yard, began)   mine has come along with the village { village, lot }, asked for at `began` (Date.now())
//   since(place, began)         my yard there if I have saved it after that: an answer from before does not take it back; else undefined
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const PLAN = H.yard, pause = ms => new Promise(r => setTimeout(r, ms));
  let ways = false, larger = false, all = false, beds = false;
  H.yardData = { hasYards, mine, save, of, heard, since, gates: () => ways, grows: () => larger, each: () => all, replants: () => beds };

  // ---------- asking ----------
  // { data }, { off: true }: there are no yards, or { lost: true }: ask again another time.
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.atelierServer) return { off: true }; try { return { data: await H.atelierServer(fn, args || {}) }; } catch (e) { console.error('yard mock error:', e); return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0099_yards.sql has not been applied, no yards'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // Asks nobody: 0099 switches the option on itself.
  function hasYards(s) { return !!s && !!PLAN && !!H.gardenData && !!H.gardenData.hasLots && H.gardenData.hasLots(s) && (H.mock ? !!H.mockYards : s.yardEnabled === true && !absent); }
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());
  // '' when I may go on.
  async function stop() { return !hasYards(await getSiteSettings()) ? 'off' : !me.id || await who() !== 'member' ? 'signin' : ''; }

  // ---------- the database's words ----------
  // Other people have put these together, too: what makes no sense is left out.
  const whole = (v, most) => (Number.isInteger(v) && v >= 1 && v <= most ? v : 0), copy = y => ({ things: y.things.map(t => ({ ...t })), house: { ...y.house }, size: y.size || 0, spots: y.spots || null });       // (nobody changes a list of spots: there is always a new one)
  const bare = y => !y.things.length && !y.size && !y.spots && !Object.values(y.house).some(Boolean);
  const toYard = d => { const y = PLAN.clean(d); return bare(y) ? null : y; };
  function of(lots) {
    const rows = Array.isArray(lots) ? lots : [], out = [];
    for (let n = 1; n <= (H.village ? H.village.PER : 10); n++) { const l = rows.find(r => r && r.lot === n); out.push(PLAN && l && l.yard && l.state !== 'free' ? toYard(l.yard) : null); }
    return out;
  }
  const WHY = ['signin', 'none', 'missing', 'place', 'off'], why = r => (WHY.includes(r) ? r : 'error');

  // ---------- mine ----------
  // kept: { by, village, lot, yard (always a whole one), at }; at: when I have last saved it, 0: not on this page
  let kept = null, asking = null, line = Promise.resolve();
  const have = () => (kept && kept.by === me.id ? kept : null);
  const answer = k => ({ ok: true, yard: copy(k.yard), village: k.village, lot: k.lot, reason: null });
  function heard(place, yard, began) {
    if (!PLAN || !me.id || !place) return; const k = have();
    if (!k || k.at < began) kept = { by: me.id, village: place.village, lot: place.lot, yard: PLAN.clean(yard), at: k ? k.at : 0 };
  }
  function since(place, began) { const k = have(); return k && place && k.at >= began && k.village === place.village && k.lot === place.lot ? (bare(k.yard) ? null : copy(k.yard)) : undefined; }
  async function mine(anew = false) {
    const no = reason => ({ ok: false, yard: null, village: null, lot: null, reason });
    try {
      const s = await stop(); if (s) return no(s);
      await line;                                    // (what I have just saved counts)
      if (!anew) { const k = have(); if (k) return answer(k); const v = await H.gardenData.villages(); if (v.ok && !v.mine) return no('none'); if (have()) return answer(have()); }
      const by = me.id; if (!asking || asking.by !== by || anew) asking = { by, way: read(by) };
      const here = asking, r = await here.way; if (asking === here) asking = null;
      return by !== me.id ? no('error') : r === true && have() ? answer(have()) : no(r === true ? 'error' : r);
    } catch (e) { console.error('yard error:', e); return no('error'); }
  }
  // → true, or why not
  async function read(by) {
    const began = Date.now(), { data, off } = await ask('yard_me'); if (!data) return off ? 'off' : 'error'; if (by !== me.id) return 'error';
    const place = { village: whole(data.village, 99), lot: whole(data.lot, H.village.PER) };
    if (data.ok !== true || !place.village || !place.lot) return data.ok === true ? 'error' : why(data.reason);
    ways = data.gates === true && !!PLAN.WAYS; if (data.grows === true && PLAN.sizeFor) larger = true; if (data.each === true) all = true; if (data.replants === true && H.village.mayGrow) beds = true; heard(place, data.yard, began); if (H.commonsData) H.commonsData.heard(data.gifts || {}, began); return true;
  }
  function save(yard) { const by = me.id, k = have(), y = PLAN ? PLAN.clean({ ...yard, size: yard && Number.isInteger(yard.size) ? yard.size : (k && k.yard.size) || 0 }) : null, turn = line.then(() => send(y, by)); line = turn.catch(() => {}); return turn; }
  async function send(y, by) {
    const no = (reason, now = null) => ({ ok: false, yard: now, reason }), mm = v => Math.round(v * 1000) / 1000;
    try {
      const s = await stop(); if (s) return no(s); if (by !== me.id) return no('error');
      const args = { p_things: y.things.map(t => ({ key: t.key, u: mm(t.u), d: mm(t.d), yaw: t.yaw })), p_house: { ...Object.fromEntries(Object.entries(y.house).filter(([, k]) => k)), ...(y.size && { size: y.size }), ...(beds && { spots: y.spots && y.spots.map(p => p.map(mm)) }) } };
      let r = await ask('yard_save', args); if (r.lost) { await pause(1200); if (by === me.id) r = await ask('yard_save', args); }
      if (by !== me.id) return no('error'); if (!r.data) return no(r.off ? 'off' : 'error');
      const reason = r.data.ok === true ? null : why(r.data.reason); if (['off', 'none', 'signin', 'error'].includes(reason)) return no(reason);
      if (r.data.yard && Number.isInteger(r.data.yard.size) && PLAN.sizeFor) larger = true;
      const now = PLAN.clean(r.data.yard), k = have(); let place = k; if (!place) { const v = await H.gardenData.villages(); place = v.ok ? v.mine : null; }
      if (place && by === me.id) kept = { by, village: place.village, lot: place.lot, yard: now, at: Date.now() };
      return reason ? no(reason, copy(now)) : { ok: true, yard: copy(now), reason: null };
    } catch (e) { console.error('yard save error:', e); return no('error'); }
  }
})(window.Hall = window.Hall || {});
