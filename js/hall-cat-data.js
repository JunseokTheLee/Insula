// Hall.catData — a cat of one's own, as the database knows it (2026-12-26): what
// js/hall-cat-plan.js, "Hall.catData", promises, got from the functions of
// supabase/updates/0095_cats.sql and 0096_cat_walks.sql. No drawing. Needs supabase-client.js,
// common.js, auth.js, hall-core.js, hall-catalog.js, hall-cat-plan.js, hall-data.js.
//
// Every function resolves, none rejects. While the option catsEnabled is off nothing is asked at all; while
// 0095 has not been applied it is asked once, and then everything says ok: false. Without 0096 alone only
// walks and dressing are off. My cat is asked for once a visit, everything else answers with it anew. With ?mock on a local server
// js/hall-mock.js answers instead of the database (H.catServer).
//
// Beyond the agreement
//   mine(anew)       also reason: 'signin' | 'off' | 'error'; ok: true with cat null: none claimed yet. mine(true) asks again
//   Cat              also need: { treats, pets }, what it takes until it trusts me (site option catTreats), and most: { treats,
//                    pets, plays, walks }, how much of each counts in a day. today is empty again once it is another day in Korea.
//                    treats and pets stop growing when it trusts me. tricks are learnt from then on, also while it waits for a larger room
//   every answer     a copy: change it as you like. cat is what is true now, also with ok: false
//   treat(key)       left: null when it is not known. A lost answer ('error') may have taken the treat: ask Hall.data.loadItems()
//   claim(kind, instead)   instead: the kind of the one I give up for it, once I have been asked. 'has': there is another one that has been given
//                    something and that this page did not know of, cat says which; nothing has changed
//   pet, play        'full' is answered without asking: a cat may be stroked as often as one likes, it only counts no more.
//                    play: 'trust' as long as it does not trust me
//   name(key)        it moves in with its first name: 'trust', or 'room' while the atelier is too small. Later: another name
//   out(on)          'room' also when it could move in and has no name yet. On or off already: nothing is asked
//   walked()         BEFORE out(false). 'busy': it has not been out for WALK seconds yet, or is not out at all. The next walk begins
//                    at once, it stays out. gift.fruits may be more than two: what it should have brought is mine already, its price instead
//   hungry(from)     (updates/0117_cat_hungry.sql, site option catHungrySteps; Cat has hungry, the steps it takes, 0 without it.) 'other': today.treats is
//                    not from any more, cat says what it is. 'busy': not out, or too soon
//   buy(key)         'none': it only comes as a gift; 'has': mine already. wear(place, key) 'none': not mine
//   fruits           how many I have now, or null when that has not changed
//   of(owner)        ok: true with cat null: none there, or none I am to know of. Remembered for a minute. Its out: true: it is with its owner
//   first()          -> { n, items: [{ key, left }] } | null     the treats I was given for my first cat (updates/0102_cat_first_treats.sql, site option
//                    catFirstTreats), until told(): said again the next time if I was not told. They come with an answer of mine or claim;
//                    items: how many of each I have by that answer, said once only, or it would undo what I have given since
//   may()            how many I would be given if I claimed a cat now; 0 also when I have had them, or nothing is known yet
//   'kind'           something that is not on the lists; and any care while I have claimed no cat
//
// Treats for the cat of an atelier I visit (updates/0098_cat_guest_treat.sql, site option catGuestTreats):
//   hosts(settings)  whether there is that
//   give(owner, key) -> { ok, reason, left }     'full': it has had one of me today; 'closed': it is not at home, or I may not go in; 'none' | 'signin' | 'off' | 'error'
//   fed(owner)       that I know, in this browser, that it has had one of me today: its button is pale then
//   photos(settings) whether my cat can be on a polaroid with me (updates/0107_cat_photos.sql, site option catPhotos; js/hall-atelier-photo.js)
//   guests() -> { ok, who: [name], more }        who has given mine one since I last looked, for its card. Asked anew each time
//
// The ways of mine (js/hall-cat-ways.js; updates/0124_cat_ways.sql, site option catDay). Without it Cat has no ways and nothing here asks for anything:
//   lives(settings)  whether there is that
//   Cat.ways         also open: one of them may still be found today (the treat does not count)
//   notice(what)     also reason. Asks nothing when it is found already or today's was another; the treat is noticed by treat(key), whose answer
//                    has found: 'treat' then, and null else
//   back()           asked once a visit, remembered after that; a lost answer: whoever asks next asks again · heard()   what is news has been told: it is said again
//                    (here or on the next visit) until then, and kept in this browser so that no question of its own is needed for it
//   roams(on)        -> { ok, on }     whether it strolls by itself where others may meet it (js/hall-tale-plan.js, updates/0127_neighbours.sql; "Cat.roams" is absent
//                    without that); on null: only how it is now
//   got(d) -> answer     for js/hall-workshop-data.js: d has come from elsewhere and has my cat along (a picnic, updates/0129_picnic.sql); the same as from act: for life.heard
//   back, walked, play   also mats: { feather: 1 }: something for the workshop (js/hall-workshop-plan.js, updates/0128_workshop.sql); {} without. H.workshopData knows it already
//   days()           the last twelve of what it has been doing, for its card, the newest first; null: not known (yet). An artwork is only its id
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const LOOK_FOR = 60000;                            // ms it is remembered who lives in somebody's atelier
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const PLACES = ['neck', 'head', 'back'], COUNTS = ['treats', 'pets', 'plays', 'walks'];
  const plan = () => H.catPlan;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  H.catData = { has, walks, dresses, hosts, photos, mine, first, told, may, claim, treat, pet, play, name, out, walked, hungry, wear, buy, of, give, fed, guests, lives, notice, back, heard: heardNews, days, roams, got };

  // ---------- asking ----------
  // { data }, { off: true }: there is no such thing, or { lost: true }: nobody knows whether it was done.
  let absent = false, early = false, shut = false;   // early: 0095 is there, 0096 is not; shut: 0098 is not
  const LATER = ['cat_walked', 'cat_buy', 'cat_wear'], VISITS = ['cat_guest_treat', 'cat_guests'];
  async function ask(fn, args) {
    if (H.mock) { if (!H.catServer) return { off: true }; try { return { data: await H.catServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent || (early && LATER.includes(fn)) || (shut && VISITS.includes(fn))) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error) && LATER.includes(fn)) { console.warn('hall: updates/0096_cat_walks.sql has not been applied, no walks with a cat'); early = true; return { off: true }; }
      if (isSchemaMismatchError(error) && ['cat_hungry', 'cat_notice', 'cat_back', 'cat_roams'].includes(fn)) return { off: true };
      if (isSchemaMismatchError(error) && VISITS.includes(fn)) { console.warn('hall: updates/0098_cat_guest_treat.sql has not been applied, no treats for the cats one visits'); shut = true; return { off: true }; }
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0095_cats.sql has not been applied, no cats to make friends with'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // Known without asking the database: each file switches its options on itself.
  function has(s) { return !!s && !!plan() && (H.mock ? !!H.mockCats : s.catsEnabled === true && s.gardenEnabled === true && s.atelierEnabled === true && s.hallEnabled !== false && !absent); }
  function walks(s) { return has(s) && s.catWalksEnabled === true && !early; }
  function dresses(s) { return has(s) && s.catWearEnabled === true && !early; }
  function hosts(s) { return has(s) && s.catGuestTreats === true && !shut; }
  function lives(s) { return has(s) && !!H.catWays && H.catWays.on(s); }
  function photos(s) { return has(s) && s.catPhotos === true && s.atelierPhotos !== false; }

  // ---------- the database's words ----------
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const list = (v, known) => [...new Set((Array.isArray(v) ? v : []).filter(k => typeof k === 'string' && known(k)))];
  const counts = (d, or) => Object.fromEntries(COUNTS.map(k => [k, whole(d && d[k], or[k])]));
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);         // in Korea, where there is no summer time
  // Whole, or not at all: a page that is older than the lists would tell half of it.
  function toWays(d) {
    const W = H.catWays; if (!d || typeof d !== 'object' || !W || !W.TREATS.includes(d.treat) || !['nature', 'place', 'toy', 'sky'].every(k => W.of(k, d[k]))) return null;
    return { nature: d.nature, treat: d.treat, place: d.place, toy: d.toy, sky: d.sky, found: list(d.found, k => W.FOUND.includes(k)), open: d.open === true };
  }
  function toCat(d) {
    const P = plan(); if (!d || typeof d !== 'object' || !P.kind(d.kind)) return null;
    const mine = d.mine === true, worn = {}; for (const p of PLACES) { const w = d.wear && P.wear(d.wear[p]); if (w && w.place === p) worn[p] = w.key; }
    const ways = mine ? toWays(d.ways) : null;
    return {
      kind: d.kind, mine, name: P.name(d.name) ? d.name : null, treats: whole(d.treats, 0), pets: whole(d.pets, 0), trusts: mine || d.trusts === true, room: d.room === true,
      today: counts(d.today, { treats: 0, pets: 0, plays: 0, walks: 0 }), tricks: list(d.tricks, P.trick), out: mine && d.out === true, walks: whole(d.walks, 0), own: list(d.own, P.wear), wear: worn,
      need: { treats: whole(d.need && d.need.treats, 0) || P.NEED.treats, pets: whole(d.need && d.need.pets, P.NEED.pets) }, most: counts(d.most, P.DAY), hungry: whole(d.hungry, 0), ...(ways ? { ways } : null), ...(mine && typeof d.roams === 'boolean' ? { roams: d.roams } : null),
    };
  }
  function toGift(d) {
    if (!d || typeof d !== 'object') return null;
    const treat = typeof d.treat === 'string' ? window.hallItem(d.treat) : null, wear = plan().wear(d.wear), n = whole(d.fruits, 0);
    return n ? { fruits: n } : treat && treat.slot === 'cat' ? { treat: treat.key } : wear ? { wear: wear.key } : typeof d.thing === 'string' && window.atelierItem && window.atelierItem(d.thing) ? { thing: d.thing } : null;
  }

  // ---------- mine ----------
  let kept = null;                                   // { by, day, cat }: what the database last said of my account
  let since = null;                                  // performance.now() from which on it has surely been out
  const copy = cat => (cat ? JSON.parse(JSON.stringify(cat)) : null), known = () => (kept && kept.by === me.id ? kept : null);
  function now() {
    const k = known(); if (!k) return null;
    if (k.cat && k.day !== day()) { k.cat.today = counts(null, { treats: 0, pets: 0, plays: 0, walks: 0 }); if (k.cat.ways) k.cat.ways.open = true; }
    k.day = day(); return copy(k.cat);
  }
  function keep(by, cat) { if (by !== me.id) return; if (!cat || !cat.out || !known() || !kept.cat || !kept.cat.out) since = null; kept = { by, day: day(), cat }; }
  // One after the other: an answer that is overtaken by the next would say how it was before.
  let line = Promise.resolve();
  const inLine = f => { const p = line.then(f); line = p.catch(() => {}); return p; };
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());
  async function closed(may = has) { return !may(await getSiteSettings()) ? 'off' : !me.id || await who() !== 'member' ? 'signin' : ''; }
  // ---------- the treats for my first cat ----------
  // That I have been told is kept here and handed in with the next question about my cat: no question of its own.
  const TOLD = 'weavo.cat.first'; let gift = null, knows = '';           // gift: { by, may, n, items } as last answered; knows: who has been told on this page
  const heard = by => { if (knows === by) return true; try { return !H.mock && localStorage.getItem(TOLD) === by; } catch (e) { return false; } };
  function learnGift(by, d, said = false) {
    if (by !== me.id || !d || !('may' in d)) return; const f = d.first, items = (f && Array.isArray(f.items) ? f.items : []).filter(i => i && (window.hallItem(i.key) || {}).slot === 'cat' && whole(i.left, null) != null).map(i => ({ key: i.key, left: whole(i.left, 0) }));
    if (said && !f) { knows = ''; try { localStorage.removeItem(TOLD); } catch (e) { /* private mode */ } }        // (the database knows it now)
    gift = { by, may: whole(d.may, 0), n: items.length ? whole(f.n, 0) : 0, items };
  }
  function first() { if (!gift || gift.by !== me.id || !gift.n || heard(me.id)) return null; const items = gift.items; gift.items = []; return { n: gift.n, items }; }
  function told() { if (!gift || gift.by !== me.id || !gift.n) return; gift.n = 0; knows = me.id; if (!H.mock) try { localStorage.setItem(TOLD, me.id); } catch (e) { /* as above */ } }
  function may() { return gift && gift.by === me.id && !known()?.cat ? gift.may : 0; }
  // '' when it has been read.
  async function read() {
    const by = me.id, said = heard(by), { data, off } = await ask('cat_me', said ? { p_told: true } : undefined);
    if (by !== me.id) return 'error'; if (!data || data.ok !== true) return off || (data && data.reason === 'off') ? 'off' : data && data.reason === 'signin' ? 'signin' : 'error';
    keep(by, toCat(data.cat)); learnGift(by, data, said); return '';
  }
  function mine(anew = false) {
    return inLine(async () => {
      const no = await closed() || (known() && !anew ? '' : await read()); return { ok: !no, cat: no ? null : now(), reason: no || null };
    }).catch(e => { console.error('cat error:', e); return { ok: false, cat: null, reason: 'error' }; });
  }

  // ---------- caring for it ----------
  const WHY = ['signin', 'off', 'none', 'full', 'mine', 'kind', 'room', 'trust', 'fruits', 'has', 'busy', 'other'];
  const answer = (reason, d = {}) => ({ ok: !reason, cat: now(), reason: reason || null, trusts: !reason && d.trusts === true, learnt: !reason && plan() && plan().trick(d.learnt) ? d.learnt : null, left: whole(d.left, null), gift: reason ? null : toGift(d.gift), mats: reason ? {} : toMats(d.mats), fruits: whole(d.fruits, null) });
  const toMats = d => (H.workshopData ? H.workshopData.mats(d) : {}), stored = (from, d) => { if (H.workshopData) H.workshopData.got(from, d); };
  // may: which option it needs. first(): a reason to refuse without asking, or true: it is done already.
  // again: harmless to hand in twice, so after a lost answer that is how to find out; a word: the refusal that then means the first time has counted.
  function act(fn, args, { may = has, first = () => '', again = false } = {}) {
    return inLine(async () => {
      const no = await closed(may); if (no) return answer(no);
      if (!known()) { const failed = await read(); if (failed) return answer(failed); }
      const skip = first(now()); if (skip) return answer(skip === true ? '' : skip);
      const by = me.id; let r = await ask(fn, args), twice = false; if (r.lost && again) { await pause(1200); if (by === me.id) { r = await ask(fn, args); twice = true; } }
      if (by !== me.id) return answer('error');
      if (!r.data) { if (r.lost) { kept = null; await read(); } return answer(r.off ? 'off' : 'error'); }      // (what has become of it, that at least)
      const d = r.data; if ('cat' in d) keep(by, toCat(d.cat)); learnGift(by, d); stored(fn === 'cat_walked' ? 'walk' : 'play', d);
      return answer(d.ok === true || (twice && d.reason === again) ? '' : WHY.includes(d.reason) ? d.reason : 'error', d);
    }).catch(e => { console.error(`${fn} error:`, e); return answer('error'); });
  }
  function got(d) { const by = me.id; return inLine(async () => { if (by === me.id && d && d.cat) keep(by, toCat(d.cat)); return answer('', d || {}); }); }
  const enough = what => cat => (cat && cat.today[what] >= cat.most[what] ? 'full' : '');
  function claim(kind, instead = null) { return act('cat_claim', { p_kind: kind, p_instead: instead }, { again: true, first: cat => (!plan().kind(kind) ? 'kind' : cat && cat.mine && cat.kind !== kind ? 'mine' : '') }); }
  // Which of its ways I have found by it is seen by what is known before and after: that holds after a lost answer, too.
  const finds = (cat, what) => !!cat && !!cat.ways && cat.ways.found.includes(what);
  async function treat(key) {
    let was = true; const r = await act('cat_treat', { p_key: key }, { first: cat => { was = !cat || !cat.ways || finds(cat, 'treat'); return cat ? enough('treats')(cat) : 'kind'; } });
    return { ...r, found: !was && finds(r.cat, 'treat') ? 'treat' : null };
  }
  async function notice(what) {
    let was = true; const r = await act('cat_notice', { p_what: what }, { may: lives, again: true, first: cat => {
      if (!cat || !cat.mine || !cat.ways || !H.catWays.FOUND.includes(what)) return 'kind'; was = finds(cat, what); return was || !cat.ways.open || what === 'treat' ? true : '';
    } });
    return { ok: r.ok, cat: r.cat, new: !was && finds(r.cat, what), reason: r.reason };
  }
  function pet() { return act('cat_pet', {}, { first: cat => (cat ? enough('pets')(cat) : 'kind') }); }
  function play() { return act('cat_play', {}, { first: cat => (!cat ? 'kind' : !cat.trusts ? 'trust' : enough('plays')(cat)) }); }
  function name(key) { return act('cat_name', { p_name: key }, { again: true, first: () => (plan().name(key) ? '' : 'kind') }); }
  async function out(on) {
    on = !!on; const r = await act('cat_out', { p_on: on }, { again: true, first: cat => (cat && cat.mine && cat.out === on ? true : '') });
    if (r.ok) since = on ? since ?? performance.now() : null; return r;
  }
  async function roams(on = null) {
    const can = s => has(s) && !!H.talePlan && H.talePlan.neighbours(s), is = cat => (cat && cat.mine && 'roams' in cat ? cat.roams : null);
    const r = on === null ? await mine() : await act('cat_roams', { p_on: !!on }, { may: can, again: true, first: cat => (is(cat) === null ? 'off' : is(cat) === !!on ? true : '') }), now2 = is(r.cat); return { ok: r.ok && now2 !== null, on: now2 === true };
  }
  // (Asked again after a lost answer: 'busy' then means that this walk has counted. What it brought is in my things, but goes untold.)
  async function walked() {
    const r = await act('cat_walked', {}, { may: walks, again: 'busy', first: cat => (cat && cat.mine && (!cat.out || (since != null && performance.now() - since < plan().WALK * 1000)) ? 'busy' : '') });
    if (r.ok) since = performance.now(); return r;
  }
  // (Asked again after a lost answer: 'other' then means that the first time has counted.)
  function hungry(from) { return act('cat_hungry', { p_from: from }, { again: 'other', first: cat => (!cat || !cat.mine ? 'kind' : !cat.hungry ? 'off' : !cat.out ? 'busy' : cat.today.treats !== from || !from ? 'other' : '') }); }
  function wear(place, key) { return act('cat_wear', { p_slot: place, p_key: key || null }, { may: dresses, again: true, first: cat => { const w = key ? plan().wear(key) : null; return !PLACES.includes(place) || (key && (!w || w.place !== place)) ? 'kind' : cat && (cat.wear[place] || null) === (key || null) ? true : ''; } }); }
  function buy(key) { return act('cat_buy', { p_key: key }, { may: dresses, again: 'has', first: cat => { const w = plan().wear(key); return !w ? 'kind' : cat && cat.own.includes(key) ? 'has' : !w.price ? 'none' : ''; } }); }

  // ---------- what it has been doing while I was away ----------
  const NEWS = 'weavo.cat.news'; let gone = null;          // gone: { by, news, days } as answered on this page
  function toDays(l) {
    const W = H.catWays, P = plan(); return (Array.isArray(l) ? l : []).filter(d => d && W.of('day', d.key) && whole(d.at, 0)).slice(0, W.KEPT)
      .map(d => ({ at: Number(d.at), key: d.key, who: P.kind(d.who) ? d.who : null, work: d.work != null ? String(d.work) : null }));
  }
  const heardOf = () => { try { const v = JSON.parse(localStorage.getItem(NEWS) || 'null'); return !H.mock && v && v.by === me.id ? whole(v.at, null) : null; } catch (e) { return null; } };
  function back() {
    return inLine(async () => {
      const no = { ok: false, news: [], mats: {} }; if (await closed(lives)) return no; if (gone && gone.by === me.id) return { ok: true, news: copy(gone.news), mats: {} };
      if (!known() && await read()) return no; const cat = known().cat; if (!cat || !cat.mine || !cat.ways) return no;
      const by = me.id, at = heardOf(), args = at ? { p_told: at } : {}; let r = await ask('cat_back', args); if (r.lost) { await pause(1200); if (by === me.id) r = await ask('cat_back', args); }
      if (by !== me.id || !r.data || r.data.ok !== true) return no;
      gone = { by, news: toDays(r.data.news), days: toDays(r.data.days) }; if (H.taleData) H.taleData.got('back', r.data, await getSiteSettings()); stored('back', r.data); return { ok: true, news: copy(gone.news), mats: toMats(r.data.mats) };
    }).catch(e => { console.error('cat_back error:', e); return { ok: false, news: [], mats: {} }; });
  }
  function heardNews() { const g = gone; if (!g || g.by !== me.id || !g.news.length) return; const at = g.news[0].at; g.news = []; if (!H.mock) try { localStorage.setItem(NEWS, JSON.stringify({ by: me.id, at })); } catch (e) { /* private mode: it may be told once more */ } }
  function days() { return gone && gone.by === me.id ? copy(gone.days) : null; }

  // ---------- somebody else's ----------
  const homes = new Map();                           // owner id → { at, by, cat }
  async function of(owner) {
    const no = { ok: false, cat: null };
    try {
      if (typeof owner !== 'string' || !(UUID.test(owner) || H.mock) || !has(await getSiteSettings())) return no;
      if (isUserBlocked(owner)) return { ok: true, cat: null };
      const by = me.id || null, h = homes.get(owner); if (h && h.by === by && Date.now() - h.at < LOOK_FOR) return { ok: true, cat: copy(h.cat) };
      const { data } = await ask('cat_of', { p_owner: owner }); if (!data || data.ok !== true || by !== (me.id || null)) return no;
      const cat = toCat(data.cat), told = cat && cat.mine ? { kind: cat.kind, mine: true, name: cat.name, tricks: cat.tricks, out: cat.out, wear: cat.wear } : null;
      homes.set(owner, { at: Date.now(), by, cat: told }); return { ok: true, cat: copy(told) };
    } catch (e) { console.error('cat of error:', e); return no; }
  }
  // Whom I have given a treat today is remembered here, so that nobody is asked for it; the database knows it as well.
  const FED = 'weavo.cat.fed'; let given = null;           // { by, day, to: [owner id] }
  function today() {
    if (!given) try { given = JSON.parse(localStorage.getItem(FED) || 'null'); } catch (e) { /* private mode: for this visit */ }
    if (!given || given.by !== me.id || given.day !== day() || !Array.isArray(given.to)) given = { by: me.id, day: day(), to: [] }; return given;
  }
  function fed(owner) { return !!me.id && today().to.includes(owner); }
  function note(owner) { const g = today(); if (!g.to.includes(owner)) g.to.push(owner); if (!H.mock) try { localStorage.setItem(FED, JSON.stringify(g)); } catch (e) { /* as above */ } }
  // Handed in twice it is one treat: after a lost answer 'full' says that the first time has counted.
  function give(owner, key) {
    return inLine(async () => {
      const no = await closed(hosts); if (no) return { ok: false, reason: no, left: null }; const by = me.id, args = { p_owner: owner, p_key: key };
      let r = await ask('cat_guest_treat', args), twice = false; if (r.lost) { await pause(1200); if (by === me.id) { r = await ask('cat_guest_treat', args); twice = true; } }
      if (by !== me.id || !r.data) return { ok: false, reason: r.off ? 'off' : 'error', left: null }; const d = r.data, ok = d.ok === true || (twice && d.reason === 'full');
      if (ok || d.reason === 'full') note(owner); return { ok, reason: ok ? null : [...WHY, 'closed'].includes(d.reason) ? d.reason : 'error', left: whole(d.left, null) };
    }).catch(e => { console.error('cat_guest_treat error:', e); return { ok: false, reason: 'error', left: null }; });
  }
  async function guests() {
    const no = { ok: false, who: [], more: false };
    try {
      if (await closed(hosts)) return no; const by = me.id, { data } = await ask('cat_guests'); if (!data || data.ok !== true || by !== me.id) return no;
      const who = (Array.isArray(data.who) ? data.who : []).filter(p => p && !isUserBlocked(p.id)).map(shownName).filter(Boolean); return { ok: true, who, more: data.more === true };
    } catch (e) { console.error('cat guests error:', e); return no; }
  }
})(window.Hall);
