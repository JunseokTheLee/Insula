// Hall.tipsData — the tip of the day (js/hall-tips-plan.js), as far as the database is asked: what I have tried already, which cards I have been shown, and
// whether one may come today. No drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-data.js (who), hall-tips-plan.js.
// Database: supabase/updates/0149_tips.sql, its rules are written there. With ?mock on a local server js/hall-mock.js answers (H.tipsServer), and nothing is
// written anywhere.
//
// Every function resolves, none rejects. While the option tipsEnabled is off nothing is asked at all; while 0149 has not been applied it is asked for once.
//
//   on(settings) -> bool     whether there is this at all. Known without asking anybody
//   mine() -> { ok, due, tried: Set, shown: Set, muted, reason }      a copy each time. Asked for once a visit, then only what is remembered; what did() has been told
//                            of since is in it at once. After no answer the next call asks again
//       due      a card may come by itself today (never while muted)
//       reason   with ok: false: 'signin' (a guest, or signing up is not finished) | 'off' | 'error'
//   shown(key) -> bool       CALL IT RIGHT BEFORE THE CARD, AND WAIT. true: today's card is this one, show it. false: show none on this visit: another device has had
//                            one today, or this card before, or they are muted, or there was no answer. Of two devices in the same moment one gets true
//   did(key)                 I have just done it. As often as you like: what is known already is not told again, the rest is told a few seconds later, several together
//   mute(is) -> bool         no cards by themselves, or again. true: it is written down; if not, it will be told later
//
// NOTHING OF IT IS LOST ON THE WAY. What did() and mute() could not tell waits, and goes with whatever is told next: at the latest when the line is back, the page is
// looked at again, or after a minute, then two … It waits in this browser too (STORE, with the account it belongs to), for a page that is closed
// before. Another account, or none any more: all of it is forgotten.
"use strict";
(function (H) {
  const PATIENCE = 10000, SOON = 5000, AGAIN = 60000, SELDOM = 960000, STORE = 'weavo.hall.tips', KEY = /^[a-z]{2,20}$/;      // ms: an answer that takes longer counts as lost · before telling · until the next try, doubled each time · at most
  const api = H.tipsData = { on, mine, shown, did, mute };

  // ---------- asking ----------
  let absent = false;                                // 0149 has not been applied
  // { data }, { off: true }: there is no such thing, or { lost: true }.
  async function ask(fn, args) {
    if (H.mock) { if (!H.tipsServer) return { off: true }; try { return { data: await H.tipsServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0149_tips.sql has not been applied, no tips'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  function on(s) { return !!s && s.tipsEnabled === true && s.hallEnabled !== false && (H.mock ? !!H.tipsServer : !absent); }
  async function closed() {
    if (!on(await getSiteSettings())) return 'off';
    if (!me.id) return 'signin'; if (H.mock || !H.data.who) return '';
    const who = await H.data.who(); return who === 'member' ? '' : who === 'unknown' ? 'error' : 'signin';
  }

  // ---------- what is known of me ----------
  // got: what the database has said, null: nothing yet. wait, mute: what it has not been told. off: it has said that there are none. spent: a card has been asked for on this
// visit, whatever came of it: no other one.
  const fresh = by => ({ by, got: null, wait: new Set(), mute: null, off: false, spent: false, fails: 0 });
  let now = fresh('');
  function mineNow() {
    const by = me.id || ''; if (by === now.by) return now;
    const was = now; now = fresh(by);
    if (by) {
      if (!was.by) for (const k of was.wait) now.wait.add(k);      // (who I am became known only after I had done something)
      const s = stored(); if (s.by === by) { for (const k of s.tried) now.wait.add(k); now.mute = s.mute; }
    }
    if (by) keep(now); else if (was.by) forget();
    if (waits(now)) later(SOON); return now;
  }
  const waits = a => !!a.by && !a.off && (a.wait.size > 0 || a.mute != null);
  const has = (a, key) => a.wait.has(key) || !!a.got && a.got.tried.has(key);

  // In this browser. Two pages of it share the place: each adds what it has and takes out what it has told.
  function stored() {
    let s = null; if (!H.mock) try { s = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* private mode, or not ours */ }
    const fine = s && typeof s === 'object' && typeof s.by === 'string'; return { by: fine ? s.by : '', tried: fine && Array.isArray(s.tried) ? s.tried.filter(k => typeof k === 'string' && KEY.test(k)).slice(0, 60) : [], mute: fine && typeof s.mute === 'boolean' ? s.mute : null };
  }
  function forget() { if (!H.mock) try { localStorage.removeItem(STORE); } catch (e) { /* as above */ } }
  function keep(a, told = [], toldMute = null) {
    if (H.mock) return; const s = stored(), mine = s.by === a.by, tried = new Set([...(mine ? s.tried : []), ...a.wait]); for (const k of told) if (!a.wait.has(k)) tried.delete(k);
    let mute = a.mute != null ? a.mute : mine ? s.mute : null; if (a.mute == null && mute === toldMute) mute = null;
    if (!tried.size && mute == null) { if (s.by) forget(); return; }
    try { localStorage.setItem(STORE, JSON.stringify({ by: a.by, tried: [...tried], mute })); } catch (e) { /* as above */ }
  }

  // One after the other: an answer that is overtaken by the next would say how it was before.
  let line = Promise.resolve();
  const inLine = f => { const p = line.then(f); line = p.catch(() => {}); return p; };
  const set = l => new Set((Array.isArray(l) ? l : []).filter(k => typeof k === 'string'));

  // '' when it is known, else the reason.
  async function read(a) {
    if (a.off) return 'off'; const why = await closed(); if (a !== now || a.by !== (me.id || '')) return 'error'; if (why) return why; if (a.got) return '';
    const { data, off } = await ask('tips_mine'); if (a !== now || a.by !== (me.id || '')) return 'error';
    if (off || (data && data.reason === 'off')) { a.off = true; return 'off'; }
    if (!data || data.ok !== true) return data && data.reason === 'signin' ? 'signin' : 'error';
    a.got = { due: data.due === true, tried: set(data.tried), shown: set(data.shown), muted: data.muted === true };
    const told = [...a.wait].filter(k => a.got.tried.has(k)), same = a.mute === a.got.muted ? a.mute : null; for (const k of told) a.wait.delete(k); if (same != null) a.mute = null;
    if (told.length || same != null) keep(a, told, same); return '';
  }
  // Tells what waits, and with it that this card is to be shown. → what the database has answered, or null.
  async function tell(a, card) {
    const tried = [...a.wait].slice(0, 60), mute = a.mute, args = {}; if (card) args.p_shown = card; if (tried.length) args.p_tried = tried; if (mute != null) args.p_muted = mute;
    const { data, off } = await ask('tips_note', args); if (a !== now || a.by !== (me.id || '')) return null;
    if (off || (data && data.reason === 'off')) { a.off = true; return null; } if (!data || data.ok !== true) return null;
    for (const k of tried) { a.wait.delete(k); if (a.got) a.got.tried.add(k); } if (a.mute === mute) a.mute = null; a.fails = 0;
    if (a.got) { a.got.due = data.due === true; a.got.muted = data.muted === true; } keep(a, tried, mute); return data;
  }

  // ---------- when to tell ----------
  let timer = 0, at = 0;                             // the timer, and when it rings
  function later(ms) { const t = performance.now() + ms; if (timer && at <= t) return; clearTimeout(timer); at = t; timer = setTimeout(go, ms); }
  function go() {
    clearTimeout(timer); timer = 0; if (document.hidden) return;      // (looked at again: below)
    return inLine(async () => {
      const a = mineNow(); if (!waits(a)) return; const why = await read(a); if (a !== now || !waits(a)) return;      // (read first: most of it may be known there)
      if (why === 'off' || why === 'signin') return; if (why !== 'error' && await tell(a)) { if (waits(a)) later(SOON); return; }
      if (waits(a)) later(Math.min(SELDOM, AGAIN * 2 ** a.fails++));
    }).catch(e => console.error('tips error:', e));
  }
  const wake = () => { if (!document.hidden && waits(now)) later(1500); };
  window.addEventListener('online', wake); document.addEventListener('visibilitychange', wake); document.addEventListener('weavo:authchange', () => mineNow());

  // ---------- for the others ----------
  const no = (a, reason) => ({ ok: false, due: false, tried: new Set(a.wait), shown: new Set(), muted: a.mute === true, reason });
  function mine() {
    return inLine(async () => {
      const a = mineNow(), why = await read(a); if (why) return no(now, why); if (waits(a)) later(SOON);
      const muted = a.mute != null ? a.mute : a.got.muted; return { ok: true, due: a.got.due && !a.spent && !muted, tried: new Set([...a.got.tried, ...a.wait]), shown: new Set(a.got.shown), muted, reason: null };
    }).catch(e => { console.error('tips error:', e); return no(now, 'error'); });
  }
  function shown(key) {
    return inLine(async () => {
      const a = mineNow(); if (!KEY.test(key) || await read(a) || !a.got.due || a.spent || a.mute === true || a.got.shown.has(key)) return false;
      a.spent = true; const data = await tell(a, key); if (waits(a)) later(AGAIN);      // (no answer: it may be used up all the same, so none on this visit)
      if (!data || data.card !== true) return false; a.got.shown.add(key); return true;
    }).catch(e => { console.error('tips error:', e); return false; });
  }
  function did(key) {
    if (typeof key !== 'string' || !KEY.test(key) || (H.tipsPlan && !H.tipsPlan.KEYS.includes(key))) return; const a = mineNow(); if (a.off || has(a, key)) return;
    a.wait.add(key); if (!a.by) return; keep(a); later(SOON);
  }
  function mute(is) {
    const a = mineNow(); if (!a.by || a.off) return Promise.resolve(false); a.mute = !!is; keep(a);
    return inLine(async () => { if (a !== now) return false; if (a.mute == null) return true; const why = await closed(); const ok = !why && !!await tell(a); if (!ok && waits(a)) later(AGAIN); return ok; }).catch(e => { console.error('tips error:', e); return false; });
  }
})(window.Hall);
