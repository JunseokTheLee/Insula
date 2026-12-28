// Hall.workshopData — what the database knows of my things in the little workshop (js/hall-workshop-plan.js, "B"): materials, the wand, and
// what Bopul has dropped today. No drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-catalog.js, hall-data.js (who),
// hall-workshop-plan.js. hall-cat-data.js and hall-neighbour-data.js hand in what comes with their own answers. Database: updates/0128_workshop.sql.
//
// Every function resolves, none rejects. While the option is off, or 0128 has not been applied, and for guests nothing is asked. With ?mock on
// a local server js/hall-mock.js answers (H.workshopServer) and nothing is written anywhere.
//
//   load() -> Promise<State>       once a visit, and again for somebody else, after a day has ended (in Korea) or half a minute after a lost answer
//   state                          State | null, as it is now: a copy
//        State { mats: { twig: n, … all five }, wand: bool, lunch: how many, made: [key, …], spill: [{ n, mat }] }      made: what I have made at least once, the first of it first. spill: what may still be picked up now. Guests and "off": nothing at all.
//             What I could not keep (js/hall-workshop-plan.js, MOST and DAILY) is not in it: so it may get shorter while I have picked up nothing. Whoever
//             shows the pieces goes by it after every on()
//   on(f) -> off()                 f() whenever anything of it has changed. off() ends that
//   has(what) -> n                 of a material, of 'treat' (all cat treats together, but the cake, which is not baked of itself) or 'fruit'
//   can(key) -> bool               I have all it takes (js/hall-workshop-plan.js, THINGS), and it is not a second wand
//   make(key) -> { ok, state, left, reason }      'signin' | 'short' | 'has' (the wand) | 'full' (six of that thing, or LUNCHES lunches, are mine: as many as one may have) | 'off' | 'error'
//        left        { treats: { key: n }, things: { key: n }, fruits: n | null }: how many I have now of whatever has changed. Bag and purse know it already;
//                    a thing for the atelier (things) has to be told to h.atelier.found(key) by whoever shows it
//        Pressed twice at once is once. After 'error' it may have been made all the same: pressing again finds that out and does not make a second one
//   pick(n) -> { ok, mat, state }  the piece is out of state.spill at once, before there is an answer; a lost answer puts it back
//   picnic() -> { ok, state, reason, cat }      the mat lies there (js/hall-picnic-plan.js, updates/0129_picnic.sql): takes one lunch. 'none' | 'off' | 'signin' | 'error'. Pressed twice is once.
//        cat         the answer for life.heard(cat, wait), js/hall-cat-life.js: my cat was out with me, and today's first picnic has brought us closer (it may have learnt something); else null
//        'error'     nobody knows whether it was taken: pressed again it opens without taking another one, and whoever does not press gets it back by itself, soon or on the next visit
//        A picnic is mine for SHARE (js/hall-neighbour-data.js, shared) from here on
//   bag(f)                         js/hall.js or js/hall-workshop.js: f() is the Map of what I own (h.items). Without it has('treat') is what the database said last
//   got(from, data)                from: 'walk' | 'back' | 'play' | 'thanks', data: that answer as it came. It has the whole State along (workshop)
//   found(mats) -> text | ''       { feather: 1, yarn: 2 } in words: "깃털, 털실 2개"
"use strict";
(function (H) {
  const PATIENCE = 12000, AGAIN = 30000;             // ms; an answer that takes longer counts as lost, and is not asked for again before
  const P = () => H.workshopPlan, by = () => me.id || '';
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);         // in Korea, where there is no summer time
  const pause = ms => new Promise(r => setTimeout(r, ms)), who = async () => (!me.id ? 'guest' : H.mock ? 'member' : H.data.who());

  // ---------- asking ----------
  // { data }, { off: true }: there is no such thing, or { lost: true }: nobody knows whether it was done.
  let absent = false; const LATER = ['picnic_open', 'picnic_back'];         // LATER: updates/0129_picnic.sql, without which there is a workshop all the same
  async function ask(fn, args) {
    if (H.mock) { if (!H.workshopServer) return { off: true }; try { return { data: await H.workshopServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error) && LATER.includes(fn)) { console.warn('hall: updates/0129_picnic.sql has not been applied, no picnics'); return { off: true }; }
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0128_workshop.sql has not been applied, no workshop'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // All three may be handed in twice: the database answers the second time as it did the first.
  async function twice(fn, args) { const id = by(); let r = await ask(fn, args); if (r.lost) { await pause(1500); if (id === by()) r = await ask(fn, args); } return id === by() ? r : { lost: true }; }

  // ---------- what is mine ----------
  // kept: { by, at, sure, day, seq, mats, wand, lunch, made, spill, treats }. seq: the database counts every change, so that an answer that was overtaken is known.
  let kept = null, asking = null, items = () => null; const listeners = new Set(), out = new Set();       // out: pieces I am just picking up
  const known = () => (kept && kept.by === by() ? kept : null);
  const none = (sure = false) => ({ by: by(), at: performance.now(), sure, day: day(), seq: -1, mats: Object.fromEntries(P().MATS.map(m => [m.key, 0])), wand: false, lunch: 0, made: [], spill: [], treats: 0 });
  const tell = () => { for (const f of [...listeners]) try { f(); } catch (e) { console.error('workshop listener:', e); } };
  function seen(k) { return { mats: { ...k.mats }, wand: k.wand, lunch: k.lunch, made: [...k.made], spill: k.day === day() ? k.spill.filter(s => !out.has(s.n)).map(s => ({ ...s })) : [] }; }
  // Whole, as the database says it; id: whose it is.
  function take(d, id) {
    if (!d || typeof d !== 'object' || id !== by() || !P()) return false; const seq = whole(d.seq, 0), k = known(); if (k && k.sure && seq < k.seq) return false;
    kept = {
      by: id, at: performance.now(), sure: true, day: day(), seq, wand: d.wand === true, lunch: whole(d.lunch, 0), treats: whole(d.treats, 0), mats: Object.fromEntries(P().MATS.map(m => [m.key, whole(d.mats && d.mats[m.key], 0)])),
      made: (Array.isArray(d.made) ? d.made : []).filter(m => typeof m === 'string' && P().thing(m)),
      spill: (Array.isArray(d.spill) ? d.spill : []).filter(s => s && whole(s.n, 0) > 0 && P().mat(s.mat)).map(s => ({ n: Number(s.n), mat: s.mat })),
    };
    tell(); return true;
  }
  async function read(id) {
    try {
      if (!P() || !P().on(await getSiteSettings())) return none(true); const w = await who(); if (w === 'guest' || w === 'unfinished') return none(true); if (w !== 'member') return none();
      const p = pending(id), b = p ? (await twice('picnic_back', { p_ticket: p })).data : null; if (b) forget(id); if (p && !b) mend(); if (b && b.ok === true && take(b.workshop, id)) return kept;
      const r = await twice('workshop_mine'), d = r.data; if (r.off || (d && d.ok !== true)) return none(true); if (d && take(d.workshop, id)) return kept;
    } catch (e) { console.error('workshop_mine error:', e); }
    return known() || none();
  }
  function load() {
    const id = by(), k = known(); if (k && k.day === day() && (k.sure || performance.now() - k.at < AGAIN)) return Promise.resolve(seen(k));
    if (!asking || asking.by !== id) {
      const mine = asking = { by: id, p: read(id).then(r => {
        if (asking === mine) asking = null; if (id !== by()) return load();
        // (What a walk or a game has brought while this was on its way is newer.)
        const now = known(); if (r !== now && !(now && now.sure && now.day === day())) { r.at = performance.now(); r.by = id; kept = r; tell(); } else if (now) now.at = performance.now();
        return seen(kept);
      }) };
    }
    return asking.p;
  }

  // ---------- using it ----------
  function treats() { const own = items(), k = known(); return own instanceof Map ? window.HALL_ITEMS.reduce((n, i) => n + (i.slot === 'cat' && i.key !== P().thing('cake').item ? whole(own.get(i.key), 0) : 0), 0) : k ? k.treats : 0; }
  function has(what) { const k = known(); return what === 'treat' ? treats() : what === 'fruit' ? whole(H.fruits && H.fruits.have, 0) : k ? k.mats[what] || 0 : 0; }
  function can(key) { const t = P() && P().thing(key), k = known(); return !!t && !!k && k.sure && !(key === 'wand' && k.wand) && Object.entries(t.takes).every(([what, n]) => has(what) >= n); }
  const amounts = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, n]) => ok(k) && whole(n, null) != null).map(([k, n]) => [k, Number(n)]));

  // One after the other; a ticket is used again until its answer has come.
  let line = Promise.resolve(); const inLine = f => { const p = line.then(f); line = p.catch(() => {}); return p; }, making = new Map(), tickets = new Map();
  function make(key) {
    if (making.has(key)) return making.get(key);
    const id = by(), mark = `${id} ${key}`, left = d => ({ treats: amounts(d && d.treats, k => !!window.hallItem(k)), things: amounts(d && d.things, k => /^[a-z][a-z0-9_]{1,30}$/.test(k)), fruits: whole(d && d.fruits, null) });
    const answer = (reason, d) => { const k = known(); return { ok: !reason, state: k ? seen(k) : null, left: left(d), reason: reason || null }; };
    const p = inLine(async () => {
      if (!P() || !P().thing(key)) return answer('error'); if (!P().on(await getSiteSettings())) return answer('off'); const w = await who(); if (w !== 'member') return answer(w === 'guest' || w === 'unfinished' ? 'signin' : 'error');
      const again = tickets.has(mark), ticket = again ? tickets.get(mark) : crypto.randomUUID(); tickets.set(mark, ticket);
      const r = await twice('workshop_make', { p_ticket: ticket, p_key: key }), d = r.data; if (!d) { if (r.off) tickets.delete(mark); return answer(r.off ? 'off' : 'error'); }
      tickets.delete(mark); take(d.workshop, id); const l = left(d.left), own = items(); if (d.ok !== true) return answer(['signin', 'short', 'has', 'full', 'off'].includes(d.reason) ? d.reason : 'error', d.left);
      if (own instanceof Map) for (const [k, n] of Object.entries(l.treats)) own.set(k, n); if (l.fruits != null && H.fruits && H.fruits.set) H.fruits.set(l.fruits); tell(); return answer('', d.left);
    }).catch(e => { console.error('workshop_make error:', e); return answer('error'); }).then(r => { making.delete(key); return r; });
    making.set(key, p); return p;
  }
  function pick(n) {
    const id = by(), k = known(), s = k && seen(k).spill.find(o => o.n === n), answer = (ok, mat) => { const now = known(); return { ok, mat: ok ? mat : null, state: now ? seen(now) : null }; };
    if (!s) return Promise.resolve(answer(false)); out.add(n); tell();
    return inLine(async () => {
      const r = await twice('workshop_pick', { p_n: n }), d = r.data; if (!d) return answer(false);
      take(d.workshop, id); return answer(d.ok === true, P().mat(d.mat) ? d.mat : s.mat);
    }).catch(e => { console.error('workshop_pick error:', e); return answer(false); }).then(r => { out.delete(n); if (r.state) r.state = known() ? seen(known()) : null; tell(); return r; });
  }

  // ---------- the lunch ----------
  // The ticket of a picnic stays in this browser until its answer has come. Then nothing is lost: it is used again, or the lunch is asked back.
  const SHELF = 'weavo.picnic', TICKET = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i; let here = null, opening = null, mending = 0;
  function pending(id) { if (here && here.by === id) return here.ticket; try { const v = H.mock ? null : JSON.parse(localStorage.getItem(SHELF) || 'null'); return v && v.by === id && TICKET.test(v.ticket) ? v.ticket : null; } catch (e) { return null; } }
  function remember(id, ticket) { here = { by: id, ticket }; if (!H.mock) try { localStorage.setItem(SHELF, JSON.stringify(here)); } catch (e) { /* only until the page is left, then */ } }
  function forget(id) { if (pending(id) == null) return; here = null; if (!H.mock) try { localStorage.removeItem(SHELF); } catch (e) { /* as above */ } }
  function mend(left = 4) {
    clearTimeout(mending); const id = by(); mending = setTimeout(() => inLine(async () => {
      const t = id === by() ? pending(id) : null; if (!t) return; const { data: d } = await ask('picnic_back', { p_ticket: t }); if (id !== by()) return; if (!d) { if (left > 1) mend(left - 1); return; }
      forget(id); if (d.ok === true) take(d.workshop, id);
    }).catch(e => console.error('picnic_back error:', e)), AGAIN);
  }
  function picnic() {
    if (opening) return opening;
    const id = by(), answer = (reason, cat = null) => { const k = known(); return { ok: !reason, state: k ? seen(k) : null, reason: reason || null, cat }; };
    const p = opening = inLine(async () => {
      if (!H.picnicPlan || !H.picnicPlan.on(await getSiteSettings())) return answer('off'); const w = await who(); if (w !== 'member') return answer(w === 'guest' || w === 'unfinished' ? 'signin' : 'error');
      const old = pending(id), k = known(); if (!old && k && k.sure && !k.lunch) return answer('none'); const ticket = old || crypto.randomUUID(); remember(id, ticket);
      const r = await twice('picnic_open', { p_ticket: ticket }), d = r.data; if (id !== by()) return answer('error');      // (the ticket waits for whoever it belongs to)
      if (!d) { if (r.off) forget(id); else mend(); return answer(r.off ? 'off' : 'error'); }
      forget(id); take(d.workshop, id); if (d.ok !== true) return answer(['none', 'off', 'signin'].includes(d.reason) ? d.reason : 'error');
      return answer('', d.cat && H.catData && H.catData.got ? await H.catData.got(d) : null);
    }).catch(e => { console.error('picnic_open error:', e); return answer('error'); }).then(r => { opening = null; return r; });
    return p;
  }

  // ---------- what others bring ----------
  const mats = d => (d && typeof d === 'object' && P() ? Object.fromEntries(P().MATS.map(m => [m.key, whole(d[m.key], 0)]).filter(([, n]) => n > 0)) : {});
  function got(from, d) { if (d && typeof d === 'object' && d.workshop) take(d.workshop, by()); }
  const found = d => Object.entries(mats(d)).map(([k, n]) => { const name = P().say(P().mat(k).name); return n < 2 ? name : window.CURRENT_LANG === 'ko' ? `${name} ${n}개` : `${name} ×${n}`; }).join(', ');
  H.workshopData = {
    load, make, pick, picnic, can, has, got, found, mats, bag: f => { items = typeof f === 'function' ? f : () => null; }, on: f => { listeners.add(f); return () => listeners.delete(f); },
    get state() { const k = known(); return k ? seen(k) : null; },
  };
})(window.Hall = window.Hall || {});
