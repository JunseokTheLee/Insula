// Hall.activityData — how active I have been in the hall and its garden (활동 레벨, 2026-12-27): points for looking at
// pictures, looking after plants, games, my cat, flowers and presents; every so many of them a level, and picture fruits
// with it. Only I ever see mine. No drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-data.js (who).
// Database: supabase/updates/0101_activity.sql, where the rules are written. THE DATABASE COUNTS, by itself, whatever it is
// told anyway (a pour, a game that is finished …); this page never says how many points something is worth.
//
// Every function resolves, none rejects. While the site option activityEnabled is off nothing is asked at all; while 0101 has
// not been applied it is asked once, and then everything says ok: false. With ?mock on a local server js/hall-mock.js answers
// (H.activityServer).
//
//   on(settings) -> bool     whether there is this at all. Known without asking anybody
//   mine(anew) -> { ok, points, level, into, need, news, fruits, gives, reason }      a copy: change it as you like
//       points  all of mine, ever · level  1 for somebody new, never less than it was · into  how many of this level I have, of
//       need    so many from one level to the next: need - into are still missing · gives  fruits that the next level brings
//       news    { level, fruits }: I have risen to this level and no card has said so; several levels at once are one news,
//               fruits those of all of them together. They are in my purse already. null: nothing to say
//       fruits  how many I have now, all in all: for Hall.fruits.set(). Only with an answer that has just come and has news in it; else
//               null: what is only remembered may be from before I spent some or was given some
//       reason  with ok: false: 'signin' (a guest, or signing up is not finished) | 'off' | 'error'
//     Asked for once a visit, on the way in; then only what is remembered. mine(true) asks again
//   seen(level) -> { ok }    the card was seen. Until then the same news come again, also on another device and tomorrow
//   stir()                   something has just been done that may count (watered, played, given …). Call it as often as you like:
//                            WHEN to ask is decided here: a little later, never within SELDOM of the last time, and not in a hidden tab
//   onNews = fn              fn(what mine() says, news in it): I have risen, found out by stir(). Once for each level; not called for what
//                            mine() itself brings: whoever called that has it already
//   gaze(work, dt, seconds)  every frame, by js/hall.js: the artwork I stand still before while my colours are full (or have those of
//                            this picture), else null. A look of so many seconds counts, too. work: { id }
//   took(work)               its colours have just soaked in: it has been counted by that, and need not be told by gaze() again today
//   Before mine() has been asked for once, stir() and gaze() do nothing.
//
// LOOKING WITH A FULL CAN. Looking is told to the database as paint is gathered (garden_collect); a full can takes no more, but
// looking is what the hall is for. So such a look is told on its own (activity_look), under the same rules: the same pause between two,
// one at a time, public artworks. Each picture once a day; when the day's number is reached nothing more is asked until tomorrow.
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const SELDOM = H.mock ? 8000 : 60000, SOON = 4000;                 // ms at least between two questions of stir(); and after what was done, so that the database knows of it
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const api = H.activityData = { on, mine, seen, stir, gaze, took, onNews: null };

  // ---------- asking ----------
  // { data }, { off: true }: there is no such thing, or { lost: true }.
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.activityServer) return { off: true }; try { return { data: await H.activityServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0101_activity.sql has not been applied, no levels'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  function on(s) { return !!s && (H.mock ? !!H.mockActivity : s.activityEnabled === true && s.gardenEnabled === true && s.gardenFruitEnabled === true && s.hallEnabled !== false && !absent); }
  async function closed() { return !on(await getSiteSettings()) ? 'off' : !me.id || (!H.mock && H.data.who && await H.data.who() !== 'member') ? 'signin' : ''; }

  // ---------- mine ----------
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);      // in Korea, where there is no summer time
  let kept = null;                                   // { by, day, looks, now }: what the database last said of my account; looks: pictures that still count today
  let askedAt = -Infinity, told = 0;                 // told: the level onNews has last been called for
  const known = () => (kept && kept.by === me.id ? kept : null), no = reason => ({ ok: false, points: 0, level: 0, into: 0, need: 0, news: null, fruits: null, gives: 0, reason });
  const copy = just => { const n = known().now; return { ...n, news: n.news && { ...n.news }, fruits: just && n.news ? n.fruits : null }; };
  function keep(by, d) {
    const level = Math.max(1, whole(d.level, 1)), need = Math.max(1, whole(d.need, 1)), n = d.news && whole(d.news.level, 0);
    if (!known() || by !== kept.by) told = 0;
    kept = { by, day: day(), looks: whole(d.looks, 0), now: { ok: true, points: whole(d.points, 0), level, into: Math.min(whole(d.into, 0), need - 1), need, news: n > 1 ? { level: n, fruits: whole(d.news.fruits, 0) } : null, fruits: whole(d.fruits, null), gives: whole(d.gives, 0), reason: null } };
  }
  // One after the other: an answer that is overtaken by the next would say how it was before.
  let line = Promise.resolve();
  const inLine = f => { const p = line.then(f); line = p.catch(() => {}); return p; };
  // '' when it has been read.
  async function read() {
    const by = me.id; askedAt = performance.now(); const { data, off } = await ask('activity_mine');
    if (by !== me.id) return 'error'; if (!data || data.ok !== true) return off || (data && data.reason === 'off') ? 'off' : data && data.reason === 'signin' ? 'signin' : 'error';
    keep(by, data); return '';
  }
  function mine(anew = false) {
    return inLine(async () => {
      const why = await closed(); if (why) return no(why); const just = !known() || anew, lost = just ? await read() : ''; if (lost) return no(lost);
      if (kept.now.news) told = Math.max(told, kept.now.news.level); return copy(just);
    }).catch(e => { console.error('activity error:', e); return no('error'); });
  }
  function seen(level) {
    return inLine(async () => {
      const n = whole(level, 0); if (!n || await closed()) return { ok: false }; const by = me.id;
      let r = await ask('activity_seen', { p_level: n }); if (r.lost) { await pause(1200); if (by === me.id) r = await ask('activity_seen', { p_level: n }); }
      const ok = by === me.id && !!r.data && r.data.ok === true; if (ok && known() && kept.now.news && kept.now.news.level <= n) kept.now.news = null; return { ok };
    }).catch(e => { console.error('activity_seen error:', e); return { ok: false }; });
  }

  // ---------- when to ask again ----------
  let due = 0;                                       // the timer, 0: nothing has been done since I last asked
  function stir() { if (!due && known()) due = setTimeout(look4, Math.max(SOON, askedAt + SELDOM - performance.now())); }
  async function look4() {
    if (document.hidden) { document.addEventListener('visibilitychange', look4, { once: true }); return; }
    due = 0; if (!known()) return; const by = me.id;
    try {
      await inLine(async () => { if (by === me.id && !await closed()) await read(); });
      const n = known() && kept.now.news; if (n && n.level > told) { told = n.level; if (api.onNews) api.onNews(copy(true)); }
    } catch (e) { console.error('activity error:', e); }
  }

  // ---------- looking with a full can ----------
  let before = null, since = 0, had = { day: 0, by: null, works: new Set() };      // had: those that need not be told again today
  function today(k) {
    if (k.day !== day()) { k.day = day(); k.looks = Infinity; }              // (another day: how many count, the first answer says)
    if (had.day !== k.day || had.by !== k.by) had = { day: k.day, by: k.by, works: new Set() };
  }
  function took(work) { const k = known(); if (k && work) { today(k); had.works.add(String(work.id)); } }
  function gaze(work, dt, seconds) {
    const k = known(), id = work ? String(work.id) : null; if (!id || !k) { before = null; return; }
    today(k);
    if (k.looks < 1 || had.works.has(id)) { before = null; return; }
    if (before !== id) { before = id; since = 0; }
    since += dt; if (since >= seconds) { before = null; had.works.add(id); tell(id, had); }
  }
  async function tell(id, day0) {
    const by = me.id;
    for (let i = 0; i < 3; i++) {
      const { data, lost } = await ask('activity_look', { p_work: Number(id) }); if (by !== me.id) return;
      if (data && known()) kept.looks = whole(data.looks, 0); if (data && data.ok === true) { stir(); return; }
      if (!lost && !(data && data.reason === 'soon')) return;        // counted already, no such artwork, nothing more today
      await pause(2500);
    }
    day0.works.delete(id);                           // the next time I stand before it
  }
})(window.Hall);
