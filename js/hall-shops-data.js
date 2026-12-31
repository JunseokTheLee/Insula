// Hall.shopData and Hall.basket — what the database knows of the two shops by the sea, and what I mean to buy (js/hall-shops-plan.js, "B";
// 2026-12-31). No drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-catalog.js, hall-atelier-catalog.js, hall-atelier-plan.js,
// hall-data.js (who), hall-shops-plan.js. Database: supabase/updates/0136_shops.sql, its rules are written there. With ?mock on a local server
// js/hall-mock.js answers (H.shopServer), and nothing is written anywhere.
//
// Every function resolves, none rejects. While the site options say no, nothing is asked; while the SQL has not been applied it is asked once, and
// then has() is false and everything says 'off'.
//
//   has(settings)                  whether there are shops at all
//   load(anew) -> Promise<State>   asks the database when somebody opens a shop: an answer is good for ten minutes, or until somebody else is signed in.
//                                  load(true) asks in any case. Nothing to be had (off, or no answer): an empty State with lost: true or off: true
//   state                          State | null: the last answer for whoever is here now
//        State { goods: Map<key, { buy: n | null, sell: n | null, tier }>, gifted: Map<key, n>, left, daily, after }      buy null: not sold there; sell null: not bought there
//   on(f) -> off()                 f() whenever anything of it has changed
//   buy(key)  -> { ok, qty, gifted, fruits, left, reason }         sell(key) -> the same and got
//        reason   'signin' | 'fruits' | 'has' | 'full' | 'none' | 'gift' | 'today' | 'off' | 'lost' | 'error'
//        qty      how many I have now, null when nobody can say · fruits: Hall.fruits knows it already
//        One after the other: a second press waits for the first. 'lost': nobody knows whether it was done. Pressed again for the same thing
//        the same ticket is handed in, so it is found out and not done twice
//   mayBuy(key, items) · maySell(key, items) -> null | reason      without asking anybody; items: Map<key, n>, all I have. The database decides again
//   pays(key) -> n | null          what one of it brings me now: its price while left > 0, then no more than after (updates/0137_shop_sells_on.sql; null before that
//                                  file: then what would go over left is refused, 'today'). The database is told what I have been promised, and refuses to pay less
//   giftedOf(key, items) -> n      so many of those I have were given to me and cannot be sold. A guess while things come and go: presents are
//                                  eaten and given on first, what is new counts as my own; every answer puts it right
//
//   Hall.basket                    furniture and things for the yard, no more than BASKET in all; in this browser, by account. Asks nobody
//        list() -> [{ key, n }], the oldest first · add(key, n = 1) -> how many of them went in: 0 when it is full, or there is no such thing to buy
//        take(key, n = 1) -> how many came out · count() · sum() -> fruits · clear() · on(f) -> off()
//        What a guest has put in goes along when they sign in. Another tab of this browser shows the same.
"use strict";
(function (H) {
  const PATIENCE = 12000, FRESH_FOR = 600000;        // ms; an answer that takes longer counts as lost
  const P = () => H.shopsPlan, by = () => me.id || '', pause = ms => new Promise(r => setTimeout(r, ms));
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
  const teller = name => { const all = new Set(); return { on(f) { all.add(f); return () => { all.delete(f); }; }, tell() { for (const f of [...all]) try { f(); } catch (e) { console.error(`${name} listener:`, e); } } }; };

  // ---------- asking ----------
  // { data }, { off: true }: there are no shops, or { lost: true }.
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.shopServer) return { off: true }; try { return { data: await H.shopServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0136_shops.sql has not been applied, no shops'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  const has = s => !!P() && P().on(s) && !absent;
  const who = async () => (!me.id ? 'guest' : H.mock || !H.data.who ? 'member' : H.data.who());

  // ---------- what there is ----------
  // kept: { by, at, goods, given: Map<key, { n, all }>, left, daily }. given: so many of so many were presents when the database last said so.
  let kept = null, asking = null, line = Promise.resolve(); const news = teller('shop');
  const known = () => (kept && kept.by === by() ? kept : null);
  const seen = k => ({ goods: new Map(k.goods), gifted: new Map([...k.given].filter(([, g]) => g.n > 0).map(([key, g]) => [key, g.n])), left: k.left, daily: k.daily, after: k.after });
  const empty = more => ({ goods: new Map(), gifted: new Map(), left: 0, daily: 0, ...more });
  function read(d, id) {
    const goods = new Map(), given = new Map();
    for (const [key, g] of Object.entries(d.goods || {})) if (window.hallItem(key) && Array.isArray(g)) goods.set(key, { buy: whole(g[0], 0) || null, sell: whole(g[1], 0) || null, tier: whole(g[2], 1) });
    for (const [key, g] of Object.entries(d.gifted || {})) if (Array.isArray(g) && whole(g[0], 0)) given.set(key, { n: whole(g[0], 0), all: whole(g[1], 0) });
    return { by: id, at: Date.now(), goods, given, left: whole(d.left, 0), daily: whole(d.daily, 0), after: whole(d.after, null) };
  }
  async function fetchState() {
    const id = by();
    try {
      if (!has(await getSiteSettings())) return empty({ off: true });
      const { data, off } = await ask('shop_state'), old = known();
      if (id !== by()) return fetchState();
      if (off || (data && data.ok !== true)) { kept = null; news.tell(); return empty({ off: true }); }
      if (!data) return old ? seen(old) : empty({ lost: true });
      kept = read(data, id); news.tell(); return seen(kept);
    } catch (e) { console.error('shop state error:', e); return empty({ lost: true }); }
  }
  // In line with buying and selling: an answer from before a purchase must not undo it.
  function load(anew = false) {
    const k = known(); if (k && !anew && Date.now() - k.at < FRESH_FOR) return Promise.resolve(seen(k));
    if (!asking || asking.by !== by()) { const mine = asking = { by: by(), way: null }; mine.way = line.then(fetchState).finally(() => { if (asking === mine) asking = null; }); line = mine.way.catch(() => {}); }
    return asking.way;
  }

  // ---------- buying and selling ----------
  const WHY = ['signin', 'fruits', 'has', 'full', 'none', 'gift', 'today', 'off'];
  const unsure = new Map();       // what nobody could tell me the end of: 'who fn key' → ticket
  function inTurn(fn, key) { const id = by(), turn = line.then(() => trade(fn, key, id)); line = turn.catch(() => {}); return turn; }
  async function trade(fn, key, id) {
    const no = reason => ({ ok: false, qty: null, gifted: null, fruits: null, got: 0, left: known() ? known().left : null, reason });
    try {
      if (!has(await getSiteSettings())) return no('off');
      if (id !== by()) return no('error'); if (await who() !== 'member') return no('signin');
      const name = `${id} ${fn} ${key}`, ticket = unsure.get(name) || uuid(), least = fn === 'shop_sell' && known() && known().after != null && !unsure.has(name) ? pays(key) : null, args = { p_key: key, p_ticket: ticket, ...(least && { p_least: least }) };
      let r = await ask(fn, args); if (r.lost) { await pause(1200); if (id === by()) r = await ask(fn, args); }
      if (r.off) return no('off'); if (!r.data) { unsure.set(name, ticket); return no('lost'); }
      unsure.delete(name); if (id !== by()) return no('error');
      const d = r.data, ok = d.ok === true, fruits = whole(d.fruits, null), reason = ok ? null : WHY.includes(d.reason) ? d.reason : 'error', k = known();
      if (reason === 'off' || reason === 'signin' || reason === 'error') return no(reason);
      if (fruits != null && H.fruits && H.fruits.set) H.fruits.set(fruits);
      if (k) { k.left = whole(d.left, k.left); k.given.set(key, { n: whole(d.gifted, 0), all: whole(d.qty, 0) }); news.tell(); }
      return { ok, qty: whole(d.qty, null), gifted: whole(d.gifted, 0), fruits, got: whole(d.got, 0), left: whole(d.left, null), reason };
    } catch (e) { console.error(`${fn} error:`, e); return no('error'); }
  }

  // ---------- without asking ----------
  const held = (key, items) => whole(items && items.get(key), 0);
  function giftedOf(key, items) { const k = known(), g = k && k.given.get(key), n = held(key, items); return g ? Math.min(n, Math.max(0, g.n - Math.max(0, g.all - n))) : 0; }
  function mayBuy(key, items) {
    const k = known(), g = k && k.goods.get(key), i = window.hallItem(key), n = held(key, items); if (!k) return 'off'; if (!g || !g.buy || !i) return 'none'; if (!me.id) return 'signin';
    if (!['snack', 'cat'].includes(i.slot) && n) return 'has'; if (n >= 99) return 'full';
    return H.fruits && H.fruits.have != null && H.fruits.have < g.buy ? 'fruits' : null;
  }
  function maySell(key, items) {
    const k = known(), g = k && k.goods.get(key), n = held(key, items); if (!k) return 'off'; if (!g || !g.sell) return 'none'; if (!me.id) return 'signin';
    if (!n) return 'none'; if (giftedOf(key, items) >= n) return 'gift'; return k.after == null && k.left < g.sell ? 'today' : null;
  }
  function pays(key) { const k = known(), g = k && k.goods.get(key); return !g || !g.sell ? null : k.after == null || k.left > 0 ? g.sell : Math.min(g.sell, k.after); }
  H.shopData = { has, load, get state() { const k = known(); return k ? seen(k) : null; }, on: news.on, buy: key => inTurn('shop_buy', key), sell: key => inTurn('shop_sell', key), mayBuy, maySell, pays, giftedOf };

  // ---------- the basket ----------
  // In localStorage: { [account, or 'guest']: { at, list: [[key, n], …] } }, the last few accounts of this browser.
  const KEY = 'weavo.hall.basket', ACCOUNTS = 5, stir = teller('basket'); let all = null;
  const forSale = key => { const i = window.atelierItem && window.atelierItem(key); return i && i.price > 0 && !i.made ? i : null; };
  const mostOf = i => (['paper', 'boards', 'fence', 'steps', 'gate'].includes(i.kind) ? 1 : (H.atelierPlan && H.atelierPlan.SAME) || 6), size = l => l.reduce((s, [, n]) => s + n, 0);
  // What makes no sense is left out: somebody may have written anything there, and things may have gone from the catalogue.
  function clean(l) {
    const out = new Map(); let room = P().BASKET;
    for (const e of Array.isArray(l) ? l : []) { const i = Array.isArray(e) && typeof e[0] === 'string' && !out.has(e[0]) && forSale(e[0]), n = i ? Math.min(whole(e[1], 0), mostOf(i), room) : 0; if (n) { out.set(e[0], n); room -= n; } }
    return [...out];
  }
  function readAll() { if (H.mock) return {}; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function mine() {
    if (!all) all = readAll(); const id = by(), left = id && all.guest;
    if (left) { delete all.guest; const own = clean(all[id] && all[id].list), l = new Map(own); for (const [k, n] of clean(left.list)) l.set(k, Math.max(n, l.get(k) || 0)); write([...l]); }
    const b = all[id || 'guest']; return clean(b && b.list);
  }
  function write(l) {
    const id = by() || 'guest'; l = clean(l); if (l.length) all[id] = { at: Date.now(), list: l }; else delete all[id];
    for (const old of Object.keys(all).sort((a, b) => ((all[b] || {}).at || 0) - ((all[a] || {}).at || 0)).slice(ACCOUNTS)) delete all[old];
    if (!H.mock) try { if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all)); else localStorage.removeItem(KEY); } catch (e) { /* private mode: until the page is closed */ }
  }
  function add(key, n = 1) {
    const i = forSale(key), l = new Map(mine()), have = l.get(key) || 0, more = i ? Math.min(whole(n, 0), mostOf(i) - have, P().BASKET - size([...l])) : 0; if (more < 1) return 0;
    l.set(key, have + more); write([...l]); stir.tell(); return more;
  }
  function take(key, n = 1) {
    const l = new Map(mine()), have = l.get(key) || 0, out = Math.min(have, whole(n, 0)); if (!out) return 0;
    if (out < have) l.set(key, have - out); else l.delete(key); write([...l]); stir.tell(); return out;
  }
  H.basket = {
    list: () => mine().map(([key, n]) => ({ key, n })), add, take, count: () => size(mine()), sum: () => mine().reduce((s, [k, n]) => s + forSale(k).price * n, 0),
    clear() { if (mine().length) { write([]); stir.tell(); } }, on: stir.on,
  };
  window.addEventListener('storage', e => { if (!H.mock && (e.key === KEY || e.key === null)) { all = null; stir.tell(); } });
  let was = by(); document.addEventListener('weavo:authchange', () => { if (was !== by()) { was = by(); stir.tell(); news.tell(); } });
})(window.Hall = window.Hall || {});
