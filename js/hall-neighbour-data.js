// Hall.neighbourData and Hall.taleData — what the database and this browser know of the neighbours' cats, of the tales in two halves and
// of the small favours (js/hall-tale-plan.js, "B"). No drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-cat-plan.js, hall-data.js (who), hall-folk-plan.js, hall-tale-plan.js; hall-folk-data.js and hall-cat-data.js hand
// in what comes with their own answers, so that tales and favours need no question of their own. Database: updates/0127_neighbours.sql.
//
// Every function resolves, none rejects; while an option is off, or 0127 has not been applied, nothing is asked. With ?mock on a local
// server js/hall-mock.js answers (H.nearServer) and nothing is written anywhere.
//
// Hall.neighbourData
//   near() -> Promise<[Near]>        once an hour a page at most, the same ones until then (five at the most, in no order that means anything but one: those that
//                                    know me come first). Again for somebody else. A lost answer: [], and whoever asks a minute later asks again
//        Near { id, kind, name, wear: { neck, head, back }, knows }        kind, name and wear: keys of js/hall-cat-plan.js, as in Cat; knows: a word of KNOWS.
//        id: a word made for me and these cats alone: somebody else is given another one for the same cat, and a guest another one every hour. Nobody is
//        told whose a cat is, nor why one is not (or no longer) there: 'gone' is all there is to know
//   list                             what near() last said, as it is now, or null
//   buddy                            the friend of my cat { id, kind, name, wear } | null; known once near() has answered. It need not be among those of near()
//   stroked(id) -> { ok, left: null, knows, reason }        asked once a day for each, else answered from here. A guest may stroke, too: nothing is asked or kept
//   fed(id, key) -> { ok, left, knows, reason }        left: treats of that sort I have now, or null: not known. reason: 'none' | 'gone' (it was not taken out of the bag) | 'signin' | 'off' | 'error'
//        (it may have been taken all the same: Hall.data.loadItems())
//   shared(id) -> { ok, knows, reason }        it has been at my picnic (js/hall-picnic-plan.js, updates/0129_picnic.sql) and remembers that as a day with me, as it does a treat. Only at a picnic I have opened
//        myself (Hall.workshopData.picnic): SHARE of them at the most, 15 minutes from then on; a cat that has met me today already is one of them and knows me no better for it.
//        'none' (there is no picnic of mine) | 'many' | 'gone' | 'signin' | 'off' | 'error'. Nobody is told; asked in the background, nobody waits for it
//   roams(on) -> { ok, on }          my own cat strolls by itself; on null: how it is now. The same as Cat.roams (js/hall-cat-data.js)
//
// Hall.taleData                      known once Hall.folkData.load() has answered, tales also with what my cat has been doing
//   tale                             { key, folk, work: number | null, at: ms, heard } | null      the newest one · tales: all that are kept, the newest first, for the card.
//                                    One that is not the newest is told in full there, heard or not
//   due                              a new one may begin: my cat lives with me, and the last one is AWAY hours old
//   begin(tale) -> { ok, tale }      { key, folk, work } from Hall.folkTales; work: the id of a public artwork, or null. Told to nobody before it is ok
//   hear(key) -> Promise             the other half has been told. Known here at once
//   favour                           { folk, key, what, done, soon } | null      soon: I have done it, only the database has not taken it yet
//   may(folk) -> bool                it may ask me for one now: it knows me, there is none, and I have not been asked as often as may be today (option folkFavoursPerDay). false as long as that is not known
//   take(folk, key, what) -> { ok }  I have said yes. what: a word (a colour) or null. Known here at once
//   drop() -> Promise                "next time": also when none has been taken. It counts as one of today's
//   did() -> Promise                 it has been done. The database takes it once MIN seconds have gone by: that is waited for here, and only then does favour say done.
//                                    It could not be told: soon stays, done does not come, and did() may be called again
//   thanks(folk) -> { ok, gift: { fruits } | { treat } | { mats: { yarn: 1, … } } | null, have, left }    mats: for the workshop (js/hall-workshop-plan.js), two of them, known to H.workshopData already. It is over then, also with ok: false (thank me all the same). gift null: a guest, or today's have been
//        given. Fruits are counted in Hall.fruits already; a treat: h.took(treat, left) puts it into the bag. Twice is once: the same answer, nothing more
//   got(from, data, settings)        for js/hall-folk-data.js ('mind', 'guest') and js/hall-cat-data.js ('back') only
//   GUESTS: favours out of this browser alone (localStorage weavo.favour), no tales, no presents, no request at all.
"use strict";
(function (H) {
  const PATIENCE = 12000, AGAIN = 60000, SHELF = 'weavo.favour', KEY = /^[A-Za-z0-9_-]{1,40}$/, WHAT = /^[A-Za-z0-9_-]{1,24}$/, ID = /^[0-9a-f]{32}$/, MOST = 5, SHARE = 3;
  const T = () => H.talePlan, P = () => H.catPlan, F = () => H.folkPlan, pause = ms => new Promise(r => setTimeout(r, ms));
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);      // in Korea, where there is no summer time
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; }, copy = v => (v ? JSON.parse(JSON.stringify(v)) : null), by = () => me.id || '';

  // ---------- asking ----------
  // { data }, { off: true }: there is no such thing, or { lost: true }: nobody knows whether it was done.
  let absent = false;
  async function ask(fn, args = {}) {
    if (H.mock) { if (!H.nearServer) return { off: true }; try { return { data: await H.nearServer(fn, args) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error) && fn === 'picnic_shared') return { off: true };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0127_neighbours.sql has not been applied, no neighbours\' cats, tales and favours'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // All of them may be asked twice: the second time says what the first one has done.
  async function twice(fn, args) { const id = by(); let r = await ask(fn, args); if (r.lost) { await pause(1200); if (id === by()) r = await ask(fn, args); } return id === by() ? r : { lost: true }; }
  const who = async () => (!me.id ? 'guest' : H.mock ? 'member' : H.data.who());

  // ==================== the neighbours' cats ====================
  let round = null, asking = null, strokes = { by: '', day: 0, ids: new Set() };        // round: { by, at, sure, list, buddy }
  const known = () => (round && round.by === by() ? round : null), hour = () => T().SPELL * 1000;
  function toNear(d) {
    const p = P(); if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !ID.test(d.id) || !p.kind(d.kind) || !p.name(d.name)) return null;
    const wear = {}; for (const at of ['neck', 'head', 'back']) { const w = d.wear && p.wear(d.wear[at]); if (w && w.place === at) wear[at] = w.key; } return { id: d.id, kind: d.kind, name: d.name, wear, knows: T().KNOWS.some(([k]) => k === d.knows) ? d.knows : 'new' };
  }
  function near() {
    const id = by(), k = known(); if (k && performance.now() - k.at < (k.sure ? hour() : AGAIN)) return Promise.resolve(copy(k.list));
    if (!asking || asking.by !== id) {
      const mine = asking = { by: id, p: (async () => {
        let list = [], buddy = null, sure = false;
        try {
          if (!T().neighbours(await getSiteSettings()) || !P()) sure = true;
          else { const r = await ask('cat_near'), d = r.data; if (r.off || (d && d.ok !== true)) sure = true; else if (d) { sure = true; list = (Array.isArray(d.cats) ? d.cats : []).map(toNear).filter(Boolean).slice(0, MOST); buddy = toNear(d.buddy); } }
        } catch (e) { console.error('cat_near error:', e); }
        if (asking === mine) asking = null; if (id !== by()) return near(); round = { by: id, at: performance.now(), sure, list, buddy }; return copy(list);
      })() };
    }
    return asking.p;
  }
  // How well it knows me now; or it is not there any more.
  function learn(id, knows) { const k = known(), c = k && k.list.find(o => o.id === id); if (c && T().KNOWS.some(([w]) => w === knows)) c.knows = knows; return c ? c.knows : knows || 'new'; }
  function lose(id) { const k = known(); if (!k) return; k.list = k.list.filter(o => o.id !== id); if (k.buddy && k.buddy.id === id) k.buddy = null; }
  const today = () => { if (strokes.by !== by() || strokes.day !== day()) strokes = { by: by(), day: day(), ids: new Set() }; return strokes.ids; };
  async function stroked(id) {
    const no = reason => ({ ok: false, left: null, knows: learn(id), reason });
    try {
      if (typeof id !== 'string' || !ID.test(id)) return no('gone'); if (!T().neighbours(await getSiteSettings())) return no('off');
      if (await who() !== 'member' || today().has(id)) return { ok: true, left: null, knows: learn(id), reason: null };
      const ids = today(); ids.add(id); const r = await ask('cat_near_stroke', { p_cat: id }), d = r.data; if (!d || d.ok !== true) { ids.delete(id); if (d && d.reason === 'gone') lose(id); return no(r.off ? 'off' : (d && d.reason) || 'error'); }
      return { ok: true, left: null, knows: learn(id, d.knows), reason: null };
    } catch (e) { console.error('cat_near_stroke error:', e); return no('error'); }
  }
  let line = Promise.resolve();                      // one treat after the other
  function fed(id, key) {
    const p = line.then(async () => {
      const no = (reason, left = null) => ({ ok: false, left, knows: learn(id), reason });
      if (typeof id !== 'string' || !ID.test(id)) return no('gone'); if (!T().neighbours(await getSiteSettings())) return no('off'); if (await who() !== 'member') return no('signin');
      const r = await ask('cat_near_treat', { p_cat: id, p_key: key }), d = r.data; if (!d) return no(r.off ? 'off' : 'error');
      if (d.ok !== true) { if (d.reason === 'gone') lose(id); return no(['none', 'gone', 'signin', 'off'].includes(d.reason) ? d.reason : 'error', whole(d.left, null)); }
      return { ok: true, left: whole(d.left, null), knows: learn(id, d.knows), reason: null };
    }).catch(e => { console.error('cat_near_treat error:', e); return { ok: false, left: null, knows: 'new', reason: 'error' }; });
    line = p; return p;
  }
  function shared(id) {
    const p = line.then(async () => {
      const no = reason => ({ ok: false, knows: learn(id), reason }), s = await getSiteSettings();
      if (typeof id !== 'string' || !ID.test(id)) return no('gone'); if (!T().neighbours(s) || !H.picnicPlan || !H.picnicPlan.on(s)) return no('off'); if (await who() !== 'member') return no('signin');
      const r = await twice('picnic_shared', { p_cat: id }), d = r.data; if (!d) return no(r.off ? 'off' : 'error');
      if (d.ok !== true) { if (d.reason === 'gone') lose(id); return no(['none', 'many', 'gone', 'signin', 'off'].includes(d.reason) ? d.reason : 'error'); } return { ok: true, knows: learn(id, d.knows), reason: null };
    }).catch(e => { console.error('picnic_shared error:', e); return { ok: false, knows: 'new', reason: 'error' }; });
    line = p; return p;
  }
  const roams = async (on = null) => (H.catData && H.catData.roams ? H.catData.roams(on) : { ok: false, on: false });
  H.neighbourData = { near, stroked, fed, shared, SHARE, roams, get list() { const k = known(); return k ? copy(k.list) : null; }, get buddy() { const k = known(); return k ? copy(k.buddy) : null; } };

  // ==================== tales and favours ====================
  // guest: out of this browser. sure: whether there is a favour is known. asked: the day somebody has asked me, times: how often on it, most: how often that may be. mine: it has changed here, what comes later is older.
  let kept = null; const heard = new Set();         // heard: tales whose other half was told on this page
  // A favour: ready: the database knows that it has been done, only then does anybody notice.
  const now = () => (kept && kept.by === by() ? kept : null), blank = () => ({ by: by(), guest: false, sure: false, mine: false, on: { tales: false, favours: false }, tales: [], told: false, favour: null, asked: 0, times: 0, most: 1 });
  const asks = k => (k.asked === day() ? k.times : 0), count = k => { k.times = asks(k) + 1; k.asked = day(); };
  const toFavour = d => { const o = d && T().FAVOURS.find(f => f.key === d.key); return o && F().of(d.folk) && (d.what == null || (typeof d.what === 'string' && WHAT.test(d.what))) ? { folk: d.folk, key: d.key, what: d.what ?? null, done: d.done === true, ready: d.done === true, at: 0 } : null; };
  function toTale(d) {
    if (!d || typeof d.key !== 'string' || !KEY.test(d.key) || !F().of(d.folk) || !whole(d.at, 0)) return null; const at = Number(d.at); return { key: d.key, folk: d.folk, work: whole(d.work, 0) || null, at, heard: d.heard === true || heard.has(`${by()} ${at}`) };
  }
  function got(from, d, settings) {
    const k = now() || blank(); if (settings) { k.on = { tales: T().tales(settings), favours: T().favours(settings) }; k.most = Math.round(H.util.clamp(Number(settings.folkFavoursPerDay ?? 1) || 0, 0, 10)); }
    if (from === 'guest') Object.assign(k, { guest: true, tales: [] }, k.mine ? null : { sure: true, ...take0() });
    else if (d && typeof d === 'object') {
      if (Array.isArray(d.tales)) { k.told = true; k.tales = d.tales.map(toTale).filter(Boolean); }
      if (from === 'mind' && !k.mine && 'favour' in d) { k.sure = true; k.favour = toFavour(d.favour); k.times = whole(d.asks, d.asked === true ? 1 : 0); k.asked = k.times ? day() : 0; }           // (asks: 0130)
    }
    kept = k; if (k.favour && !k.guest && !k.favour.done && !k.mine && marked() === mark(k.favour)) did();
  }
  // A guest's: { asked: day, times, favour: { folk, key, what, done, on: day } }
  function take0() {
    let v = null; try { v = H.mock ? H.mockFavourShelf : JSON.parse(localStorage.getItem(SHELF) || 'null'); } catch (e) { /* private mode, or not ours */ }
    const f = toFavour(v && v.favour), on = f ? whole(v.favour.on, 0) : 0; const asked = whole(v && v.asked, 0); return { asked, times: whole(v && v.times, asked ? 1 : 0), favour: f && day() - on < T().KEEP ? { ...f, on } : null };
  }
  function put(k) { if (k.guest && !H.mock) try { localStorage.setItem(SHELF, JSON.stringify({ asked: k.asked, times: k.times, favour: k.favour })); } catch (e) { /* only until the page is left, then */ } }
  // Done, but the page was left before the database could be told: that is made up for on the next visit.
  const DONE = 'weavo.favour.done', mark = f => `${by()} ${f.folk} ${f.key}`, marked = () => { try { return H.mock ? null : localStorage.getItem(DONE); } catch (e) { return null; } };
  function keepMark(f) { if (!H.mock) try { if (f) localStorage.setItem(DONE, mark(f)); else localStorage.removeItem(DONE); } catch (e) { /* as above */ } }
  const newest = () => { const k = now(); return (k && k.on.tales && k.tales[0]) || null; }, wish = () => { const k = now(); return (k && k.on.favours && k.favour) || null; };

  async function begin(t) {
    const no = { ok: false, tale: null };
    try {
      const k = now(); if (!t || !k || !k.on.tales || !k.told || k.guest || !F().of(t.folk) || typeof t.key !== 'string' || !KEY.test(t.key)) return no;
      const { data: d } = await twice('tale_begin', { p_key: t.key, p_folk: t.folk, p_work: whole(t.work, 0) || null }); if (!d || !Array.isArray(d.tales)) return no;
      got('back', d); const n = newest(); return d.ok === true && n && n.key === t.key ? { ok: true, tale: copy(n) } : no;
    } catch (e) { console.error('tale_begin error:', e); return no; }
  }
  async function hear(key) {
    const t = newest(); if (!t || t.key !== key || t.heard) return; t.heard = true; heard.add(`${by()} ${t.at}`); try { await twice('tale_heard', { p_key: key }); } catch (e) { console.error('tale_heard error:', e); }
  }

  function may(folk) { const k = now(), m = H.folkData && H.folkData.mind, b = m && m.of && m.of[folk]; return !!k && k.on.favours && k.sure && !k.favour && asks(k) < k.most && !!b && b.warm !== 'new'; }
  // In turn: whoever takes, does, and is thanked quickly is heard in that order.
  let turn = Promise.resolve(); const next = f => { const p = turn.then(f); turn = p.catch(e => { console.error('favour error:', e); }); return p; };
  async function take(folk, key, what = null) {
    const k = now(), f = toFavour({ folk, key, what }), o = f && T().FAVOURS.find(n => n.key === key); if (!k || !f || (o.who && o.who !== folk) || !may(folk)) return { ok: false };
    k.mine = true; count(k); k.favour = { ...f, at: performance.now(), on: day() }; put(k); if (k.guest) return { ok: true }; const mine = k.favour;
    return next(async () => {
      const { data: d } = await twice('favour_take', { p_folk: folk, p_key: key, p_what: what }); if (!d || d.ok === true || now() !== k || k.favour !== mine) return { ok: !!d && d.ok === true };
      k.favour = toFavour(d.favour); return { ok: false };           // (another page of mine was quicker: that one holds)
    }).catch(() => ({ ok: false }));
  }
  async function drop() { const k = now(); if (!k || !k.on.favours) return; k.mine = true; count(k); k.favour = null; put(k); if (!k.guest) await next(() => twice('favour_drop')).catch(() => {}); }
  async function did() {
    const k = now(), f = wish(); if (!f || (f.done && !f.lost)) return; k.mine = f.done = true; f.lost = false; if (k.guest) { f.ready = true; put(k); return; } keepMark(f);
    await next(async () => {
      for (let i = 0; i < 4; i++) {
        const left = f.at ? f.at + (T().MIN + 1) * 1000 - performance.now() : 0; if (left > 0) await pause(left); if (now() !== k || k.favour !== f) return;
        const { data: d } = await twice('favour_done'); if (!d) return; if (d.reason !== 'soon') { f.ready = true; keepMark(null); return; } f.at = 0; await pause(6000);
      }
    }).catch(() => {}); if (!f.ready) f.lost = true;
  }
  function toGift(g) { const i = g && typeof g.treat === 'string' ? window.hallItem(g.treat) : null, n = whole(g && g.fruits, 0); const mats = g && H.workshopData ? H.workshopData.mats(g.mats) : {}; return n ? { fruits: n } : i && i.slot === 'cat' ? { treat: i.key } : Object.keys(mats).length ? { mats } : null; }
  let thanking = null;
  function thanks(folk) {
    if (thanking) return thanking; const no = { ok: false, gift: null, have: null, left: null }, k = now(), f = wish(); if (!f || f.folk !== folk || !f.ready) return Promise.resolve(no);
    const over = () => { k.mine = true; k.favour = null; put(k); }; if (k.guest) { over(); return Promise.resolve({ ok: true, gift: null, have: null, left: null }); }
    thanking = next(async () => {
      const { data: d } = await twice('favour_thanks', { p_folk: folk }); if (now() === k && k.favour === f) over(); if (!d || d.ok !== true) return no;
      const have = whole(d.have, null); if (have != null && H.fruits && H.fruits.set) H.fruits.set(have); if (H.workshopData) H.workshopData.got('thanks', d); return { ok: true, gift: toGift(d.gift), have, left: whole(d.left, null) };
    }).catch(() => no).then(r => { thanking = null; return r; }); return thanking;
  }
  H.taleData = {
    got, begin, hear, may, take, drop, did, thanks,
    get tale() { return copy(newest()); }, get tales() { const k = now(); return k && k.on.tales ? copy(k.tales) : []; },
    get due() { const k = now(), t = newest(); return !!k && k.on.tales && k.told && !k.guest && (!t || Date.now() - t.at > T().AWAY * 36e5); },
    get favour() { const f = wish(); return f ? { folk: f.folk, key: f.key, what: f.what, done: f.ready, soon: f.done && !f.ready } : null; },
  };
})(window.Hall = window.Hall || {});
