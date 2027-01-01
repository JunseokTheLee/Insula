// Hall.atelierData — ateliers as the database knows them (2026-12-25): what
// js/hall-atelier-plan.js, "THE FUNCTIONS", promises, got from the functions
// of supabase/updates/0070_atelier.sql, 0078_atelier_village.sql, 0082_atelier_village_open.sql
// 0085_atelier_letters.sql and 0132_gift_furniture.sql. No drawing. Needs supabase-client.js, common.js, auth.js, i18n, hall-core.js, hall-atelier-plan.js, hall-data.js.
//
// Every function resolves, none rejects. While the site option atelierEnabled
// is off nothing is asked at all; while the SQL has not been applied it is
// asked once, and then everything says ok: false. With ?mock&atelier on a
// local server js/hall-atelier-mock.js answers instead of the database.
//
// Beyond the agreement
//   there()          Promise of whether there are ateliers at all: for guests, too
//   mine({ enter })  also signedIn, off. enter: true when I really walk in: the first time ever it gives ten fruits,
//                    once per account, and says so: gift: { fruits, key } (key: the stool everybody has)
//   owned            of everything I have, also what is free (n 1); what stands in the room is counted in it
//   visit(id)        reason also 'signin' (a guest, and it is not open to all). My own id: like anybody's
//   look(ids)        answers are remembered for a minute; look(ids, true) asks again
//   save, open, buy  the state in the answer is the database's, also when it refused. reason of all of them also 'signin', 'off'
//   buy              reason 'fruits' (too few) | 'full' (H.atelierPlan.SAME of it, or it is free: everybody has just one) |
//                    'none' (there is no such thing)
//   hang             reason 'signin' | 'closed' | 'today' (enough for one day in this atelier) | 'full' (the album) | 'off' | 'error'
//   mine()           also village: { who, listed, told }, or null while there is no village. listed and not told: it is shown there and
//                    its owner does not know yet; neither: 0082 has not been applied, and it is not shown
//   village(anew)    missing: true = there is no village (its option is off, or 0078 has not been applied): show nothing of it. An
//                    answer is remembered for a minute; village(true) asks again. After it look() knows those homes, too
//   neighbours()     { ok, homes: [{ person: { id, name, avatar } }] }: the ateliers open to all, the same for everybody, my own
//                    among them (js/hall-garden-homes.js). What a guest is told, so that is how it is asked: with an account the answer
//                    leaves out my own and has those in it that are open to me alone. Remembered for a quarter of an
//                    hour: whose turn it is changes with the hour only, and a door that has been shut says so itself
//   list(on)         reason 'signin' | 'off' | 'error'
//   leaveLetter(id)  reason 'closed' also for my own atelier and when one of us has blocked the other; 'name': signing up is not finished
//   letters(anew)    ok: false for a guest, too. What lettersSeen and letterGone have been told counts at once, whatever becomes of the request.
//                    After it look() knows those homes, too
//   photos(id, all)  those for the wall, and .more: there are others; with all, every one. null when they could not be read. Not those of people I have blocked
//   furniture()      { ok, things: [{ key, n, up }], daily, left, reason }: what I could give away. n of it lie in my store, up stand somewhere;
//                    left: how many of the daily ones I may still give. reason 'off': there is none of this (0132 has not been applied, either)
//   giveFurniture(ticket, to, key, { room, atelier })   { ok, left, owned, reason, lost }   left: how many of it still lie in my store. reason 'none' |
//                    'placed' | 'today' | 'many' | 'full' (they have the most there can be) | 'closed' | 'own' | 'off' | 'error'. lost: no answer,
//                    so the same ticket has to ask again
//   giftedOf(key)    how many of mine came as presents, as far as the last answer about my things said: those cannot be traded for fruits
//   sellable(key, have)      so many of `have` are left for that · onlyGifts(key)   true: known for sure that all of mine are presents
//   sell             reason also 'gift': all I have of it are presents
//   came(key)        one more is mine, found in the hall: no answer of the database has said so yet
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const LOOK_FOR = 60000;                            // ms it is remembered whose atelier I may enter
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const plan = () => H.atelierPlan;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  H.atelierData = { there, mine, visit, look, save, open, buy, sell, photos, hang, unhang, hasVillage, village, neighbours, list, hasLetters, leaveLetter, letters, lettersSeen, letterGone, furniture, giveFurniture, giftedOf, sellable, onlyGifts, came };

  // ---------- asking ----------
  // { data }, { off: true }: there are no ateliers, or { lost: true }: ask again another time.
  let absent = false;
  const LETTERS = ['atelier_letter_leave', 'atelier_letters', 'atelier_letters_seen', 'atelier_letter_gone'];
  const LATER = ['atelier_sell', 'atelier_village', 'atelier_list', 'furniture_spare', 'furniture_gift', ...LETTERS], unknown = new Set();       // came with later files: without them there are ateliers all the same
  async function ask(fn, args) {
    if (H.mock) { if (!H.atelierServer) return { off: true }; try { return { data: await H.atelierServer(fn, args || {}) }; } catch (e) { console.error('atelier mock error:', e); return { lost: true }; } }
    if (absent || unknown.has(fn)) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error) && LATER.includes(fn)) { unknown.add(fn); return { off: true }; }
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0070_atelier.sql has not been applied, no ateliers'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // The same without my account, whoever is signed in.
  async function askAsGuest(fn) {
    if (H.mock) return H.atelierServer ? H.atelierServer(fn, {}, true) : null; if (absent || unknown.has(fn)) return null;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}', signal: stop.signal });
      if (r.ok) return await r.json(); console.error(`${fn} error:`, r.status);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return null;
  }
  async function enabled() { const s = await getSiteSettings(); return (s.atelierEnabled === true || !!H.mockAtelier) && s.hallEnabled !== false && !absent && !!plan(); }
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());
  const known = id => typeof id === 'string' && (UUID.test(id) || (!!H.mock && plan().ownerOf(plan().roomId(id)) === id));

  // ---------- the database's words ----------
  // Much of it other people have put together: what makes no sense is left out.
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const toState = d => (d && typeof d === 'object' ? plan().clean(d) : null);
  function toOwned(d) {
    const out = new Map(); for (const i of window.ATELIER_ITEMS || []) { const n = whole(d && d[i.key], 0); if (n) out.set(i.key, n); else if (i.price === 0 && !i.told) out.set(i.key, 1); }
    return out;
  }
  function toPerson(d) {
    const o = d && typeof d === 'object' ? d : {}, id = known(o.id) ? o.id : null;
    return { id, name: !id || isUserBlocked(id) ? '' : String(shownName(o) || o.name || '').slice(0, 60) };
  }
  const toListing = d => (d && typeof d === 'object' ? { who: ['all', 'follow', 'me'].includes(d.who) ? d.who : null, listed: d.listed === true, told: d.told === true } : null);
  // (Whom I have blocked is still somebody here: who comes after them must not depend on it.)
  function toNeighbour(d) {
    const o = (d && d.person) || {}, id = known(o.id) ? o.id : null, name = id ? String(shownName(o) || o.name || '').slice(0, 60).trim() : '', face = o.avatar;
    return name ? { person: { id, name, avatar: typeof face === 'string' && face.length < 2000 && safeHref(face) ? face : '' } } : null;
  }
  // What the village and the letters both say of somebody else's atelier.
  function toPlace(d) {
    const o = d && typeof d === 'object' ? d : {}, person = toPerson(o.person); if (!person.name || person.id === me.id) return null;
    const at = Date.parse(o.at) ? o.at : null, face = o.person.avatar, avatar = typeof face === 'string' && face.length < 2000 && safeHref(face) ? face : '';
    return { person: { ...person, avatar }, things: whole(o.things, 0), level: Math.min(plan().LEVELS.length, Math.max(1, whole(o.level, 1))), at };
  }
  const toHome = d => { const p = toPlace(d); return p && { ...p, photos: whole(d.photos, 0), follow: d.follow === true }; };
  const toLetter = d => { const p = toPlace(d), id = whole(d && d.id, 0); return p && id ? { id, ...p, seen: d.seen === true } : null; };
  function toPhoto(d) {
    if (!d || typeof d !== 'object' || !whole(d.id, 0) || !d.scene || typeof d.scene !== 'object' || ![1, 2].includes(d.scene.v)) return null;       // (2: js/hall-photo-plan.js)
    const by = toPerson(d.by); if (by.id && isUserBlocked(by.id)) return null;
    return { id: whole(d.id, 0), by, at: d.at || null, scene: d.scene, mine: d.mine === true };
  }
  const WHY = ['signin', 'closed', 'none', 'off', 'missing', 'place', 'fruits', 'full', 'today', 'placed', 'free', 'already', 'many', 'name', 'gift', 'own'], why = r => (WHY.includes(r) ? r : 'error');
  // One of the functions that need an account and may say no.
  async function act(fn, args, more = () => ({})) {
    try {
      if (!await enabled()) return { ok: false, ...more({}), reason: 'off' };
      if (!me.id || await who() !== 'member') return { ok: false, ...more({}), reason: 'signin' };
      const by = me.id, { data, off } = await ask(fn, args);
      if (!data) return { ok: false, ...more({}), reason: off ? 'off' : 'error', lost: !off };
      if (data.owned) learn(data, by);
      return { ok: data.ok === true, ...more(data), reason: data.ok === true ? null : why(data.reason) };
    } catch (e) { console.error(`${fn} error:`, e); return { ok: false, ...more({}), reason: 'error' }; }
  }

  // ---------- ateliers ----------
  async function there() { try { return !!await enabled() && !(await ask('atelier_look', { p_owners: [] })).off; } catch (e) { return false; } }
  async function mine({ enter = false } = {}) {
    const r = await act('atelier_me', { p_enter: enter }, d => ({ state: toState(d.state), owned: toOwned(d.owned), fruits: whole(d.fruits, null), first: d.first === true, village: toListing(d.village), gift: d.gift && whole(d.gift.fruits, 0) ? { fruits: whole(d.gift.fruits, 0), key: String(d.gift.key || '') } : null }));
    return { ...r, ok: r.ok && !!r.state, signedIn: r.reason !== 'signin', off: r.reason === 'off' };
  }
  async function visit(ownerId) {
    const no = reason => ({ ok: false, state: null, owner: { id: ownerId, name: '' }, reason });
    try {
      if (!known(ownerId)) return no('none'); if (!await enabled()) return no('off');
      const { data, off } = await ask('atelier_visit', { p_owner: ownerId }); if (!data) return no(off ? 'off' : 'error');
      const may = data.ok === true && !isUserBlocked(ownerId), state = may ? toState(data.state) : null; told.set(ownerId, { at: Date.now(), by: me.id, may });
      return may && state ? { ok: true, state, owner: { ...toPerson(data.owner), id: ownerId }, reason: null } : no(data.ok === true ? 'closed' : why(data.reason));
    } catch (e) { console.error('atelier visit error:', e); return no('error'); }
  }
  const told = new Map();                            // owner id → { at, by, may }
  async function look(ownerIds, anew = false) {
    const ids = [...new Set(ownerIds || [])].filter(known).slice(0, 60), out = new Set(), t = Date.now(), fresh = id => { const k = told.get(id); return !!k && k.by === me.id && t - k.at < LOOK_FOR; };
    try {
      if (!ids.length || !await enabled()) return out;
      const open = ids.filter(id => anew || !fresh(id)), by = me.id;
      if (open.length) { const { data } = await ask('atelier_look', { p_owners: open }); if (Array.isArray(data)) for (const id of open) told.set(id, { at: t, by, may: data.includes(id) }); }
      for (const id of ids) if (fresh(id) && told.get(id).may && !isUserBlocked(id)) out.add(id);
    } catch (e) { console.error('atelier look error:', e); }
    return out;
  }

  // ---------- the village ----------
  // Known without asking the database: 0078 switches the option on itself.
  function hasVillage(settings) { return !!settings && (H.mock ? !!H.mockVillage : settings.atelierVillage === true && settings.atelierEnabled === true && settings.hallEnabled !== false && !absent && !unknown.has('atelier_village')); }
  let seen = null, turn = 0;                         // seen: { at, by, answer }. turn: one more whenever what is on its way is out of date
  const forget = () => { seen = null; turn++; };
  async function village(anew = false) {
    const no = more => ({ ok: false, homes: [], me: null, missing: false, ...more });
    try {
      if (!await enabled() || !hasVillage(await getSiteSettings())) return no({ missing: true });
      const by = me.id, t = Date.now(), n = turn, own = l => l.filter(h => !isUserBlocked(h.person.id));
      if (!anew && seen && seen.by === by && t - seen.at < LOOK_FOR) return { ...seen.answer, homes: own(seen.answer.homes) };
      const { data, off } = await ask('atelier_village'); if (!data) return no({ missing: !!off });
      if (data.ok !== true) return no({ missing: data.reason === 'off' });
      const homes = (Array.isArray(data.homes) ? data.homes : []).map(toHome).filter(Boolean).slice(0, 40), answer = { ok: true, homes, me: toListing(data.me), missing: false };
      if (by !== me.id) return no(); if (n === turn) { seen = { at: t, by, answer }; for (const h of homes) told.set(h.person.id, { at: t, by, may: true }); }
      return { ...answer, homes: homes.slice() };
    } catch (e) { console.error('atelier village error:', e); return no(); }
  }
  let public1 = null;                                // { at, homes }
  async function neighbours() {
    const no = { ok: false, homes: [] };
    try {
      if (!await enabled() || !hasVillage(await getSiteSettings())) return no;
      if (public1 && Date.now() - public1.at < 900000) return { ok: true, homes: public1.homes.slice() };
      const at = Date.now(), data = await askAsGuest('atelier_village'); if (!data || data.ok !== true) return no;
      const homes = (Array.isArray(data.homes) ? data.homes : []).map(toNeighbour).filter(Boolean).slice(0, 40); public1 = { at, homes }; return { ok: true, homes: homes.slice() };
    } catch (e) { console.error('atelier neighbours error:', e); return no; }
  }
  async function list(on) {
    if (!hasVillage(await getSiteSettings())) return { ok: false, me: null, reason: 'off' };
    forget(); const r = await act('atelier_list', { p_on: !!on }, d => ({ me: toListing(d.me) })); forget(); public1 = null; return { ok: r.ok, me: r.me || null, reason: r.reason };
  }

  // ---------- letters of invitation ----------
  // Known without asking the database: 0085 switches the option on itself.
  function hasLetters(settings) { return !!settings && (H.mock ? !!H.mockLetters : settings.atelierLetters === true && settings.atelierEnabled === true && settings.hallEnabled !== false && !absent && !LETTERS.some(fn => unknown.has(fn))); }
  async function leaveLetter(ownerId) {
    try {
      if (!hasLetters(await getSiteSettings())) return { ok: false, reason: 'off' };
      if (!known(ownerId) || ownerId === me.id) return { ok: false, reason: 'closed' };
      if (me.id && await who() === 'unfinished') return { ok: false, reason: 'name' };
      const r = await act('atelier_letter_leave', { p_owner: ownerId }); return { ok: r.ok, reason: r.reason };
    } catch (e) { console.error('atelier letter error:', e); return { ok: false, reason: 'error' }; }
  }
  let post = null;                                   // { by, way }: the letters for me, on their way or here
  const read = new Set(), gone = new Set();          // ids; a letter left anew has a new one
  async function letters(anew = false) {
    const no = { ok: false, letters: [] };
    try {
      if (!me.id || !await enabled() || !hasLetters(await getSiteSettings())) return no;
      const by = me.id; if (!by) return no;
      if (anew || !post || post.by !== by) post = { by, way: fetchLetters(by) };
      const mail = post, all = await mail.way; if (!all) { if (post === mail) post = null; return no; }
      if (by !== me.id) return no;
      return { ok: true, letters: all.filter(l => !gone.has(l.id) && !isUserBlocked(l.person.id)).map(l => ({ ...l, seen: l.seen || read.has(l.id) })) };
    } catch (e) { console.error('atelier letters error:', e); post = null; return no; }
  }
  async function fetchLetters(by) {
    if (await who() !== 'member') return null;
    const t = Date.now(), { data } = await ask('atelier_letters'); if (!data || data.ok !== true || by !== me.id) return null;
    const all = (Array.isArray(data.letters) ? data.letters : []).map(toLetter).filter(Boolean).slice(0, 20);
    for (const l of all) told.set(l.person.id, { at: t, by, may: true }); return all;
  }
  async function lettersSeen(ids) {
    const l = [...new Set(ids || [])].filter(id => whole(id, 0)).slice(0, 60); if (!l.length) return { ok: true };
    for (const id of l) read.add(id); return { ok: (await act('atelier_letters_seen', { p_ids: l })).ok };
  }
  async function letterGone(id) {
    if (!whole(id, 0)) return { ok: false };
    gone.add(id); return { ok: (await act('atelier_letter_gone', { p_id: id })).ok };
  }

  // ---------- my own ----------
  const withState = d => ({ state: toState(d.state) });
  function save({ things, wall, floor }) { return act('atelier_save', { p_things: things, p_wall: wall, p_floor: floor }, withState); }
  function open(to) { forget(); public1 = null; return act('atelier_open', { p_who: to }, withState).finally(forget); }
  // The same ticket is never paid twice, so after a lost answer asking again is the way to find out.
  async function buy(key, ticket) {
    const go = () => act('atelier_buy', { p_key: key, p_ticket: ticket }, d => ({ owned: d.owned ? toOwned(d.owned) : null, fruits: whole(d.fruits, null) }));
    const r = await go(); if (!r.lost) return r; await pause(1200); return go();
  }

  // One of it for half its price; the ticket as above.
  async function sell(key, ticket) {
    const go = () => act('atelier_sell', { p_key: key, p_ticket: ticket }, d => ({ owned: d.owned ? toOwned(d.owned) : null, fruits: whole(d.fruits, null), got: whole(d.got, 0) }));
    const r = await go(); if (!r.lost) return r; await pause(1200); return go();
  }

  // ---------- presents among it (supabase/updates/0132_gift_furniture.sql) ----------
  // An older database says nothing of them, and then there are none.
  let stock = null;                                  // { by, owned, gifted }: what the last answer about my things said
  function learn(d, by) {
    const gifted = new Map(); if (d.gifted && typeof d.gifted === 'object') { for (const key of Object.keys(d.gifted)) { const n = whole(d.gifted[key], 0); if (n) gifted.set(key, n); } } else if (stock && stock.by === by) for (const [key, n] of stock.gifted) gifted.set(key, n);
    stock = { by, owned: toOwned(d.owned), gifted };
  }
  const ours = () => (stock && stock.by === me.id ? stock : null);
  function giftedOf(key) { const s = ours(); return (s && s.gifted.get(key)) || 0; }
  function sellable(key, have) { return Math.max(0, (have || 0) - giftedOf(key)); }
  function onlyGifts(key) { const s = ours(), n = giftedOf(key); return !!s && n > 0 && (s.owned.get(key) || 0) <= n; }
  function came(key) { const s = ours(); if (s) s.owned.set(key, (s.owned.get(key) || 0) + 1); }
  function furniture() {
    return act('furniture_spare', {}, d => ({ things: (Array.isArray(d.things) ? d.things : []).filter(t => t && window.atelierItem(t.key)).map(t => ({ key: t.key, n: whole(t.n, 0), up: whole(t.up, 0) })), daily: whole(d.daily, 0), left: whole(d.left, 0) }));
  }
  async function giveFurniture(ticket, to, key, { room = false, atelier = false } = {}) {
    const go = () => act('furniture_gift', { p_ticket: ticket, p_to: to, p_key: key, p_room: !!room && !atelier, p_atelier: !!atelier }, d => ({ left: whole(d.left, null), owned: d.owned ? toOwned(d.owned) : null }));
    const r = await go(); if (!r.lost) return r; await pause(1200); return go();
  }

  // ---------- polaroids ----------
  async function photos(ownerId, all = false) {
    try {
      if (!known(ownerId) || !await enabled()) return null;
      const { data } = await ask('atelier_photos', { p_owner: ownerId, p_all: !!all }); if (!Array.isArray(data)) return null;
      const most = all ? plan().ALBUM : plan().WALL_PHOTOS, list = data.map(toPhoto).filter(Boolean).slice(0, most); list.more = !all && data.length > most; return list;
    } catch (e) { console.error('atelier photos error:', e); return null; }
  }
  function hang(ownerId, scene) { return act('atelier_hang', { p_owner: ownerId, p_scene: scene }, d => ({ photo: toPhoto(d.photo) })); }
  function unhang(photoId) { return act('atelier_unhang', { p_photo: photoId }); }
})(window.Hall);
