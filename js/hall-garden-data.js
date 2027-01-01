// Hall.gardenData — the garden's paint, plants and cards (2026-12-24): what
// js/hall-garden-plan.js, "THE FUNCTIONS", promises, got from the functions of
// supabase/updates/0063_garden.sql. No drawing. Needs supabase-client.js,
// common.js, auth.js, i18n, hall-core.js, hall-garden-plan.js, hall-data.js.
//
// Every function resolves, none rejects. While the site option gardenEnabled
// is off nothing is asked at all; while the SQL has not been applied it is
// asked once, and then everything says ok: false.
//
// THE ATELIERS' VILLAGE (js/hall-village-plan.js, supabase/updates/0093_village.sql): its lots and yards are read and
// written here, too. While hasLots() says no, not one question is asked about it, and nothing of zones above 100 is
// answered. How many villages there are and which lot is mine comes along with every zone of the garden and every
// village: villages() asks only if neither has been read yet. An older database, which does not know the village, is
// asked once.
//
// Beyond the agreement
//   load()           also signedIn, for members too
//   zone(n, fresh)   remembered for a minute; fresh true asks again (somebody has planted there). ok: false
//                    with zones > 0: there is no zone n yet
//   collect()        answers at once, the database hears of it behind the scenes. reason: 'already' (it is in the
//                    paint), 'full', 'off', 'error' (no such artwork, no colour)
//   water()          the plant in the answer is the one that got the paint. After a lost answer that may be the one
//                    of the first try: look at plant.zone and plant.plot, not at what was asked for
//                    A grown plant that has been picked bears again (updates/0072_garden_refill.sql); reason also 'ripe': there
//                    still is fruit on it
//                    gave: what the paint has become, 'plant' | 'step' | 'fruits' | 'posy' (updates/0076_garden_tend.sql), or
//                    null: the database does not say so yet
//                    twice: a sweet has made it count twice (updates/0089_snack_powers.sql)
//   zone(n > 100)    ok: false with villages > 0: there is no such village (yet). lots: always the ten of them, in order:
//                    { lot, state, person: { id, name, avatar } | null }, name in the page's language, avatar '' without one;
//                    the person is given with 'open', and with 'mine'. zones: how many the garden has. A lot also has `yard`, what its
//                    owner has made of it (js/hall-yard-plan.js), or null (nothing at all before 0099); what I have just saved is in it at once
//   villages()       villages: 1 at least while hasLots(); mine null for a guest. ok: false: it could not be read, ask again
//   settle()         reason 'signin' | 'taken' | 'has' (mine: the one I have) | 'place' | 'off' | 'error'. Handing it in again after
//                    a lost answer does no harm: the lot I have got meanwhile is ok: true
//   wear()           reason also 'young' (not grown yet), 'kind' (nobody wears a tree)
//   POTS (updates/0113_garden_pots.sql; without it hasPots() is false, and nothing is asked)
//   pots(fresh)      { ok, max, pots }: remembered for a minute; potsNow() what is remembered, at once. A Plant in there has zone and plot 0
//   pot(id), potGone(id)     { ok, reason, max, pots }   reason 'full' | 'notmine' | 'planted' | 'off' | 'signin' | 'error'
//   replant(id, zone, plot)  the same and plant, as it stands there now. reason also 'taken' | 'place'; 'planted': it stands
//                    somewhere else by now. All three may be asked again after a lost answer
//   seek(id)         { ok, plant }   where somebody's plant is now, plant null: nowhere (in a pot, or gone for good)
//   onPaint = paint => {}     set by hall.js: the paint has changed without collect or water being called — the
//                    database refused an artwork, another tab has poured, a guest's paint is in the account now
//
// PAINT IS NEVER LOST ON THE WAY. An artwork that was looked at goes into a
// list in this browser (one for each account) and leaves it when the database
// has answered; what is shown is the database's paint with that list on top.
// The database takes no more than one artwork in four fifths of gardenSeconds,
// so the list is sent one by one with that pause in between: whoever looks at
// pictures never waits, five of a guest's take about twenty seconds.
// paint.full is only said when at most the last artwork is still on its way:
// water() waits for that one.
// A guest's paint is kept in this browser alone, and joins the account's list
// at the first load() after signing in.
"use strict";
(function (H) {
  const GUEST_KEY = 'weavo.garden.paint';          // [{ w: artwork id, c: ['#rrggbb', …] }, …]: a guest's
  const WAIT_KEY = 'weavo.garden.waiting.';        // + user id: the same, on its way to the account
  const PATIENCE = 12000;                          // ms; an answer that takes longer counts as lost
  const ZONE_FOR = 60000;                          // ms a zone is remembered
  const PER_WORK = 2, MOST_WORKS = 20;             // colours an artwork gives, as on the doll (PER_PICTURE in hall.js) and in the database
  const plan = () => H.gardenPlan;
  const pause = ms => new Promise(r => setTimeout(r, ms));

  const api = H.gardenData = { load, readAhead, zone, collect, water, card, plant, mine, wear, rooms, hasLots, villages, settle: settleOn, hasPots, pots, potsNow: () => inBox(), pot: lift, replant, potGone, seek, onPaint: null };

  // ---------- the database's words ----------
  // Everything that knows how an answer is written is in this block. Much of
  // it was typed in or chosen by other people: what does not make sense is
  // left out rather than drawn.
  const whole = (v, least, most, or) => { const n = Number(v); return v != null && v !== '' && Number.isInteger(n) && n >= least && n <= most ? n : or; };
  const idOf = v => { const n = whole(v, 1, Number.MAX_SAFE_INTEGER, 0); return n || (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null); };
  const hexes = (list, most) => (Array.isArray(list) ? list : []).filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, most).map(c => c.toLowerCase());
  const ids = list => [...new Set((Array.isArray(list) ? list : []).map(v => whole(v, 1, Number.MAX_SAFE_INTEGER, 0)).filter(Boolean))];
  const limits = s => ({ need: whole(s.gardenWorks, 1, MOST_WORKS, 5), seconds: Math.min(60, Math.max(1, Number(s.gardenSeconds) || 5)) });
  function toPaint(d, own) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.works)) return null;
    const works = ids(d.works), need = whole(d.need, 1, 50, own.need);
    return { works, colors: hexes(d.colors, 40), need, seconds: Number(d.seconds) > 0 ? Number(d.seconds) : own.seconds, full: d.full == null ? works.length >= need : d.full === true, charge: d.charge == null ? null : d.charge };
  }
  // A place to plant: the garden's in its zones, the yards' in the villages. (Without H.village: an older js/hall-village-plan.js.)
  const inVillage = zone => (H.village && zone > 100 ? H.village.of(zone) : 0), zoneNo = v => whole(v, 1, 99, 0) || (inVillage(whole(v, 101, 199, 0)) ? Number(v) : 0);
  const spot = (zone, n) => { const z = zoneNo(zone), q = z ? plan().plot(whole(n, 1, 999, 0)) : null; return q && (z > 100) === (q.n > 100) ? q : null; };
  function toPlant(d) {
    if (!d || typeof d !== 'object') return null;
    const id = idOf(d.id), zone = zoneNo(d.zone), at = spot(d.zone, d.plot), kind = typeof d.kind === 'string' ? plan().KINDS[d.kind] : null;
    if (!id || !at || !kind || plan().ON[kind.size] !== at.size) return null; const plot = at.n;
    const max = whole(d.max, 2, 50, 2), o = d.owner && typeof d.owner === 'object' ? d.owner : {}, whose = typeof o.id === 'string' ? o.id : null;
    // Whom I have blocked is known here, too: the database may have answered before I did it.
    const name = !whose || isUserBlocked(whose) ? '' : shownName(o) || o.name || '';
    return {
      id, zone, plot, kind: d.kind, stage: Math.min(max, whole(d.stage, 1, 50, 1)), max, colors: hexes(d.colors, 14), seed: whole(d.seed, -2147483648, 4294967295, 0) >>> 0,
      mine: d.mine === true, owner: { id: whose, name: name ? String(name).slice(0, 60) : null }, count: whole(d.count, 0, 1e6, 0),
      tended: whole(d.tended, 0, 1e6, 0), posies: posiesOf(d.posies), ...placeOf(d),
    };
  }
  // Where its spot is in a yard whose owner has moved it (js/hall-village-plan.js, A SPOT CAN BE MOVED).
  const placeOf = d => (d.zone > 100 && Array.isArray(d.at) && d.at.length === 2 && d.at.every(Number.isFinite) && H.village && H.village.placedAt ? { at: [d.at[0], d.at[1]] } : null);
  // One that makes no sense must not move the others out of their places.
  const posiesOf = list => (Array.isArray(list) ? list : []).slice(0, 12).map(t => (typeof t === 'string' && /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(t) ? t.toLowerCase() : 'f6c6d4.f2c14e'));
  // Lots. Somebody without a name, or whom I have blocked: a closed door like any other, whatever the database says.
  function toLot(d, n) {
    const o = d && typeof d === 'object' && d.lot === n ? d : {}, state = ['mine', 'open', 'free'].includes(o.state) ? o.state : 'shut', p = o.person && typeof o.person === 'object' ? o.person : {}, face = p.avatar;
    const id = typeof p.id === 'string' ? p.id : null, name = !id || isUserBlocked(id) ? '' : String(shownName(p) || p.name || '').trim().slice(0, 60), shows = !!name && (state === 'open' || state === 'mine');
    return { lot: n, state: state === 'open' && !shows ? 'shut' : state, person: shows ? { id, name, avatar: typeof face === 'string' && face.length < 2000 && safeHref(face) ? face : '' } : null };
  }
  const toMine = d => { const village = d ? whole(d.village, 1, 99, 0) : 0, lot = d ? whole(d.lot, 1, H.village.PER, 0) : 0; return village && lot ? { village, lot } : null; };
  // One in a pot (0113): a plant that stands nowhere, always mine.
  function toPotted(d) {
    const id = d && typeof d === 'object' ? idOf(d.id) : null; if (!id || d.zone != null || d.mine !== true || typeof d.kind !== 'string' || !Object.prototype.hasOwnProperty.call(plan().KINDS, d.kind)) return null; const max = whole(d.max, 2, 50, 2);
    return { id, zone: 0, plot: 0, kind: d.kind, stage: Math.min(max, whole(d.stage, 1, 50, 1)), max, colors: hexes(d.colors, 14), seed: whole(d.seed, -2147483648, 4294967295, 0) >>> 0, mine: true, owner: { id: null, name: null }, count: whole(d.count, 0, 1e6, 0), tended: whole(d.tended, 0, 1e6, 0), posies: posiesOf(d.posies) };
  }
  const flowerOf = text => H.data.cleanLook({ flower: text }).flower || null;
  const WHY = ['signin', 'paint', 'taken', 'notmine', 'ripe', 'grown', 'place', 'off', 'young', 'kind'], why = r => (WHY.includes(r) ? r : 'error'), GAVE = ['plant', 'step', 'fruits', 'posy'];

  // ---------- asking ----------
  // { data }, { off: true }: there is no garden, { refused: true }: the
  // question itself is wrong, or { lost: true }: ask again another time (no
  // answer, or a sign-in that is just being renewed).
  let absent = false, lotless = false;               // lotless: the garden is there, the village is not
  const LOTS = ['village', 'village_settle'], POTS = ['garden_pots', 'garden_pot', 'garden_replant', 'garden_pot_gone']; let potless = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.gardenServer) return { off: true }; try { return { data: await H.gardenServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent || (lotless && LOTS.includes(fn)) || (potless && POTS.includes(fn))) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error) && LOTS.includes(fn)) { console.warn('hall: updates/0093_village.sql has not been applied, no village'); lotless = true; return { off: true }; }
      if (isSchemaMismatchError(error) && POTS.includes(fn)) { console.warn('hall: updates/0113_garden_pots.sql has not been applied, no pots'); potless = true; return { off: true }; }
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0063_garden.sql has not been applied, no garden'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
      if (/^2[23]...$/.test(String(error.code))) return { refused: true };
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  async function options() { const s = await getSiteSettings(); return (s.gardenEnabled === true || H.mockGarden) && !absent && plan() ? s : null; }
  // (Without H.data.who: a js/hall-data.js from before it, for the minute after a release.)
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());

  // ---------- kept in this browser ----------
  const memory = new Map(); let shut = false;       // shut: private mode, or it is full. Then this page alone remembers
  function read(key) { if (shut) return memory.get(key) || null; try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return memory.get(key) || null; } }
  function keep(key, value) {
    memory.set(key, value);
    try { if (!value || !value.length) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { shut = true; }
  }
  // A list of artworks as it should be, whatever lies there.
  function works(key) {
    const list = read(key), had = new Set(), out = [];
    for (const it of Array.isArray(list) ? list.slice(0, 50) : []) {
      const w = it && whole(it.w, 1, Number.MAX_SAFE_INTEGER, 0), c = it ? hexes(it.c, PER_WORK) : [];
      if (w && c.length && !had.has(w)) { had.add(w); out.push({ w, c }); }
    }
    return out;
  }
  const waiting = id => works(WAIT_KEY + id);
  // Read, changed and written in one go: another tab may have added to it.
  const enqueue = (id, more) => keep(WAIT_KEY + id, [...waiting(id), ...more]);
  const dequeue = (id, w) => keep(WAIT_KEY + id, waiting(id).filter(i => i.w !== w));

  // ---------- my paint ----------
  // What the database last said about the account that is signed in.
  //   known: it has answered; unsure: water() was called and nobody knows how it ended; v: counts the answers
  let account = null, own = { need: 5, seconds: 5 };
  const current = () => (account && account.id === me.id ? account : null);
  function settle(a, data) {
    const paint = toPaint(data && data.paint, own); if (!paint) return false;
    a.paint = paint; a.known = true; a.unsure = false; a.v++; if (typeof data.first === 'boolean') a.first = data.first;
    return true;
  }

  // The paint as it is shown: the database's, and on top what is on its way.
  function view() {
    const a = current(), base = a ? a.paint : { works: [], colors: [], need: own.need, seconds: own.seconds, charge: null, full: false };
    const more = (a ? waiting(a.id) : works(GUEST_KEY)).filter(i => !base.works.includes(i.w)).slice(0, Math.max(0, base.need - base.works.length));
    const all = [...base.works, ...more.map(i => i.w)];
    return { works: all, colors: [...base.colors, ...more.flatMap(i => i.c)], need: base.need, seconds: base.seconds, full: base.full || (all.length >= base.need && (!a || (a.known && more.length <= 1))), charge: base.charge };
  }
  let told = '';                                     // the paint the page last heard of
  const words = p => JSON.stringify({ ...p, charge: null });
  function shown() { const p = view(); told = words(p); return p; }
  function tell() { const p = view(), text = words(p); if (text === told) return; told = text; if (api.onPaint) try { api.onPaint(p); } catch (e) { console.error('garden onPaint error:', e); } }

  // Asks how things stand. An answer that has been overtaken by another (an
  // artwork was taken in meanwhile) is thrown away.
  async function refresh(a) {
    for (let i = 0; i < 3; i++) {
      const v = a.v, { data, off, lost } = await ask('garden_me');
      if (off || lost || !data) return off ? 'off' : lost ? 'lost' : 'refused';
      if (a.v !== v && i < 2) continue;
      if (!settle(a, data)) return 'lost';
      a.flower = flowerOf(data.flower); return '';
    }
  }

  // The same, asked for before the garden is there to be told (js/hall-open.js): the next load() gets this answer.
  let early = null;
  function readAhead() { if (!early) early = { id: me.id, answer: askAll() }; }
  function load() { const e = early; early = null; return e && e.id === me.id ? e.answer : askAll(); }
  async function askAll() {
    const none = { ok: false, signedIn: false, paint: null, first: false, flower: null };
    try {
      for (;;) {
        const s = await options(); if (!s) return { ...none, signedIn: !!me.id };
        own = limits(s);
        const id = me.id, member = await who() === 'member'; if (me.id !== id) continue;          // signed in or out meanwhile
        if (!member) {
          // Nobody else asks for a guest whether the garden is there at all (0063_garden.sql has been applied).
          account = null; if ((await ask('garden_plant', { p_id: 1 })).off) return none; if (me.id !== id) continue;
          return { ...none, ok: true, paint: shown(), first: true };
        }
        const a = current() || { id, paint: { works: [], colors: [], ...own, full: false, charge: null }, known: false, unsure: false, v: 0, first: false, flower: null };
        const failed = await refresh(a); if (me.id !== id) continue;
        if (failed === 'off') { account = null; return { ...none, signedIn: true }; }
        account = a; if (a.known) bringGuest(a); drain();
        return { ok: !failed || failed === 'lost', signedIn: true, paint: shown(), first: a.first, flower: a.flower };
      }
    } catch (e) { console.error('garden load error:', e); return none; }
  }
  // What the guest of this browser has looked at, as far as there is room.
  function bringGuest(a) {
    const guest = works(GUEST_KEY); if (!guest.length) return;
    const p = view(), more = guest.filter(i => !p.works.includes(i.w)).slice(0, Math.max(0, p.need - p.works.length));
    if (more.length) enqueue(a.id, more);
    keep(GUEST_KEY, null);
  }

  async function collect(workId, colors) {
    const no = (reason, paint) => ({ ok: false, paint: paint || null, reason });
    try {
      const w = whole(workId, 1, Number.MAX_SAFE_INTEGER, 0), c = hexes(colors, PER_WORK);
      const s = await options(); if (!s) return no('off');
      if (pouring) await pouring;                    // this artwork belongs to the next filling
      if (me.id && !current() && await who() === 'member') await load();
      if (current() && current().unsure) await refresh(current());
      if (!me.id || !current()) own = limits(s);
      if (absent) return no('off');
      const a = current(), p = view();
      if (!w || !c.length) return no('error', p);
      if (p.works.includes(w)) return no('already', p);
      if (p.works.length >= p.need) return no('full', p);
      if (a) { enqueue(a.id, [{ w, c }]); drain(); } else keep(GUEST_KEY, [...works(GUEST_KEY), { w, c }]);
      return { ok: true, paint: shown(), reason: null };
    } catch (e) { console.error('garden collect error:', e); return no('error'); }
  }

  // ---- sending what is on its way ----
  // One artwork after the other. Resolves when the list is empty, or when it
  // has to wait for better times; `again` then knocks once more.
  let sending = null, more = false, again = 0, tries = 0, takenAt = 0;      // more: something was added while the list was being sent
  function drain() {
    clearTimeout(again); again = 0;
    if (sending) more = true;
    else sending = send().catch(e => { console.error('garden send error:', e); }).then(() => { sending = null; tell(); if (more) { more = false; return drain(); } });
    return sending;
  }
  async function send() {
    let early = 0;
    for (;;) {
      const a = current(); if (!a) return;
      const it = waiting(a.id)[0]; if (!it) { tries = 0; return; }
      // (After a drink the database takes them twice as fast: js/hall-treasure.js.)
      const gap = a.paint.seconds * (H.powers && H.powers.has('paint') ? 400 : 800) + 500, wait = Math.min(gap, takenAt + gap - Date.now());
      if (wait > 0) { await pause(wait); if (current() !== a) continue; }
      const { data, off, lost, refused } = await ask('garden_collect', { p_work: it.w, p_colors: it.c });
      if (off) return;
      const reason = data ? data.reason : '';
      if (lost || (!data && !refused)) { again = setTimeout(drain, Math.min(300000, 3000 * 2 ** tries++)); return; }
      // Too soon after the last one: another tab or device of mine has sent one.
      if (reason === 'soon') { if (++early < 4) { takenAt = Date.now(); continue; } again = setTimeout(drain, 30000); return; }
      early = tries = 0; if (data && data.ok) takenAt = Date.now();
      if (data) settle(a, data);
      if (reason === 'off' || reason === 'signin') return;             // not now: it stays in the list
      dequeue(a.id, it.w);
      if (reason === 'full') for (const rest of waiting(a.id)) dequeue(a.id, rest.w);
      if (waiting(a.id).length) tell();
    }
  }
  addEventListener('online', () => { if (current()) drain(); });

  // ---------- pouring ----------
  let pouring = null;
  function water(at) {
    if (!pouring) pouring = pour(at || {}).catch(e => { console.error('garden water error:', e); return { ok: false, plant: null, reason: 'error', paint: view(), first: false }; }).then(r => { pouring = null; return r; });
    return pouring;                                  // pressed twice: the same answer for both
  }
  async function pour({ zone: z, plot, plantId = null }) {
    const no = reason => ({ ok: false, plant: null, reason, paint: absent ? null : shown(), first: !!(current() || { first: true }).first });
    if (!await options()) return { ...no('off'), paint: null };
    if (!me.id || await who() !== 'member') return no('signin');
    if (!current()) await load();
    const a = current(); if (!a) return no(me.id ? 'off' : 'signin');
    const id = plantId == null ? null : idOf(plantId);
    if (plantId != null ? !id : !spot(z, plot)) return no('place');
    if (!a.unsure) {                                 // (else the paint may be gone already, and only the old ticket can tell)
      if (!a.known) await refresh(a);
      if (waiting(a.id).length) await Promise.race([drain(), pause(PATIENCE)]);
      if (current() !== a) return no('error');
      if (!a.known || waiting(a.id).length) return no('error');
      if (!a.paint.full) return no('paint');
    }
    const args = { p_charge: a.paint.charge, p_zone: zoneNo(z) || null, p_plot: (spot(z, plot) || { n: null }).n, p_plant: id };
    // The same ticket waters once, however often it is handed in. So when the
    // answer is lost, asking again is the way to find out.
    let r = await ask('garden_water', args);
    if (r.lost && current() === a) { await pause(1200); if (current() === a) r = await ask('garden_water', args); }
    if (r.off) return no('off');
    const d = r.data, grown = d && d.ok === true ? toPlant(d.plant) : null;
    if (grown) remember(grown); else zones.clear();       // refused or unknown: what I see of the garden is out of date
    const gave = d && GAVE.includes(d.gave) ? d.gave : null, twice = !!d && d.twice === true;
    if (current() !== a) return grown ? { ok: true, plant: grown, reason: null, gave, twice, paint: shown(), first: false } : no('error');
    if (!d) { if (r.lost) a.unsure = true; return no('error'); }
    a.unsure = false; settle(a, d);
    if (d.ok !== true) return no(why(d.reason));
    return { ok: true, plant: grown, reason: null, gave, twice, paint: shown(), first: a.first };
  }

  // ---------- the garden ----------
  const zones = new Map(), fresh = new Map();        // n → { at, by, value, asked }; plant id → { at, plant }: read or watered by itself
  function put(plants, p) { const old = plants.findIndex(o => o.id === p.id && o.plot !== p.plot); if (old >= 0) plants.splice(old, 1); const i = plants.findIndex(o => o.id === p.id || o.plot === p.plot); if (i < 0) plants.push(p); else if (plants[i].id !== p.id || (plants[i].stage <= p.stage && plants[i].tended <= p.tended)) plants[i] = p; }
  function remember(p) {
    fresh.delete(p.id); fresh.set(p.id, { at: Date.now(), plant: p }); if (fresh.size > 100) fresh.delete(fresh.keys().next().value);
    const z = zones.get(p.zone); if (z && z.value) put(z.value.plants, p);
    for (const [n, o] of zones) if (n !== p.zone && o.value) o.value.plants = o.value.plants.filter(k => k.id !== p.id);      // (it has been planted elsewhere)
    cards.delete(p.id);
  }
  // It stands nowhere any more: also not in an answer that is still on its way.
  const lifted = new Map();                          // plant id → when I have heard of it
  function forget(id) { lifted.delete(id); lifted.set(id, Date.now()); if (lifted.size > 100) lifted.delete(lifted.keys().next().value); fresh.delete(id); cards.delete(id); for (const z of zones.values()) if (z.value) z.value.plants = z.value.plants.filter(p => p.id !== id); }
  async function zone(n, anew = false) {
    const none = { ok: false, zones: 0, plants: [], ...(n > 100 && { village: n % 100, villages: 0, lots: [], mine: null }) };
    try {
      n = zoneNo(n); const s = n ? await options() : null; if (!s || (n > 100 && !hasLots(s))) return none;
      let z = zones.get(n); if (z && z.by !== me.id) { zones.delete(n); z = null; }
      if (!z) zones.set(n, z = { at: 0, by: me.id, value: null, asked: null });
      if (z.asked && anew) await z.asked;            // that answer may be older than what I want to see
      if (!z.asked && (anew || !z.value || Date.now() - z.at > ZONE_FOR)) z.asked = readZone(n, z).then(() => { z.asked = null; });
      if (z.asked) await z.asked;
      const lots = z.value && z.value.lots ? z.value.lots.map(l => withYard(l, z)) : null;
      return z.value ? { ...z.value, plants: lots ? z.value.plants.map(p => stands(p, lots)) : [...z.value.plants], ...(lots && { lots }), ...(z.value.gifts && { gifts: H.commonsData.since(z.value.village, z.began) || z.value.gifts.map(g => ({ ...g })) }) } : none;       // (an older answer, if there is no new one)
    } catch (e) { console.error('garden zone error:', e); return none; }
  }
  const withYard = (l, z) => { const own = l.state === 'mine' && H.yardData && H.yardData.since ? H.yardData.since({ village: z.value.village, lot: l.lot }, z.began) : undefined; return own !== undefined ? { ...l, yard: own } : l.yard ? { ...l, yard: { things: l.yard.things.map(t => ({ ...t })), house: { ...l.yard.house }, size: l.yard.size || 0, spots: l.yard.spots || null } } : { ...l }; };
  // Every plant is where its yard says, and so is the same on every screen that shows this yard: also when I have moved it after that plant was last heard of.
  function stands(p, lots) {
    const V = H.village, l = V && V.placedAt && p.plot > 100 ? lots[V.lotOf(p.plot) - 1] : null; if (!l || !l.yard) return p;
    const s = l.yard.spots, at = s ? s[(p.plot - V.PLOT0 - 1) % V.EACH] : null; if (!at && !p.at) return p; const { at: _, ...rest } = p; return at ? { ...rest, at } : rest;
  }
  async function readZone(n, z) {
    const began = Date.now(), v = inVillage(n), by = me.id, turn = moves, { data } = await (v ? ask('village', { p_village: v }) : ask('garden_zone', { p_zone: n })); if (!data) return;
    if (by === me.id && turn === moves) learn(v ? data : data.village);
    const plants = [], plots = new Set();
    for (const row of Array.isArray(data.plants) ? data.plants : []) { const p = toPlant(row); if (p && p.zone === n && !plots.has(p.plot) && !(lifted.get(p.id) >= began)) { plots.add(p.plot); plants.push(p); } }
    for (const f of fresh.values()) if (f.at >= began && f.plant.zone === n) put(plants, f.plant);
    const ok = data.ok !== false, rows = Array.isArray(data.lots) ? data.lots : []; z.value = { ok, zones: whole(data.zones, 1, 99, 1), plants }; z.at = ok ? Date.now() : 0; z.began = began;
    if (v) Object.assign(z.value, { village: v, villages: whole(data.villages, 1, 99, 1), mine: toMine(data.mine), lots: ok ? Array.from({ length: H.village.PER }, (_, i) => toLot(rows.find(r => r && r.lot === i + 1), i + 1)) : [] });
    if (v && H.yardData && H.yardData.of && rows.some(l => l && 'yard' in l)) {
      const yards = H.yardData.of(rows); z.value.lots.forEach((l, i) => { l.yard = l.state === 'free' ? null : yards[i] || null; });
      const own = z.value.lots.find(l => l.state === 'mine'); if (own && by === me.id) H.yardData.heard({ village: v, lot: own.lot }, own.yard, began);
    }
    // What has been given to the village (js/hall-commons-plan.js).
    if (v && H.commonsData && Array.isArray(data.gifts)) {
      z.value.gifts = H.commonsData.of(data.gifts); if (by === me.id && z.value.mine && z.value.mine.village === v) H.commonsData.heard(z.value.gifts, began);
    }
  }

  // ---------- the village ----------
  // Asks nobody: 0093 switches the option on itself.
  function hasLots(s) { return !!s && !!H.village && (H.mock ? !!H.mockLots : s.villageEnabled === true && s.gardenEnabled === true && s.atelierEnabled === true && s.hallEnabled !== false && !absent && !lotless); }
  let known = null, asking = null, moves = 0;        // known: { by, villages, mine }, from whatever answer came last; moves: how often I have (tried to) settle: an answer from before that is not learnt from
  function learn(d) { if (!d || typeof d !== 'object' || !H.village || !whole(d.villages, 1, 99, 0)) return; known = { by: me.id, villages: d.villages, mine: toMine(d.mine) }; }
  const heard = () => (known && known.by === me.id ? { ok: true, villages: known.villages, mine: known.mine && { ...known.mine } } : null);
  async function villages() {
    const none = { ok: false, villages: 0, mine: null };
    try {
      if (!hasLots(await options())) return none;
      for (const z of zones.values()) if (z.asked && !heard()) await z.asked;       // a zone is on its way, and says it as well
      while (!heard() && asking) await asking;
      if (!heard()) {
        const by = me.id, turn = moves; asking = ask('village', { p_village: null }).then(({ data }) => { if (data && by === me.id && turn === moves) learn(data); }).finally(() => { asking = null; }); await asking;
      }
      return heard() || { ...none, villages: hasLots(await options()) ? 1 : 0 };
    } catch (e) { console.error('village error:', e); return none; }
  }
  async function settleOn(village, lot) {
    const no = reason => ({ ok: false, mine: known && known.by === me.id && known.mine ? { ...known.mine } : null, reason });
    try {
      if (!hasLots(await options())) return no('off');
      if (!me.id || await who() !== 'member') return no('signin');
      const v = whole(village, 1, 99, 0), n = whole(lot, 1, H.village.PER, 0), by = me.id; if (!v || !n) return no('place');
      moves++; const { data, off } = await ask('village_settle', { p_village: v, p_lot: n }); moves++;
      for (const k of [...zones.keys()]) if (k > 100) zones.delete(k);          // whatever came of it, what I knew of the lots is out of date
      if (by !== me.id) return no('error'); if (!data) return no(off ? 'off' : 'error');
      const mine = toMine(data.mine); if (mine || data.ok === true) known = { by, villages: Math.max(known && known.by === by ? known.villages : 1, mine ? mine.village : 1), mine };
      return data.ok === true && mine ? { ok: true, mine: { ...mine }, reason: null } : no(['signin', 'taken', 'has', 'place', 'off'].includes(data.reason) ? data.reason : 'error');
    } catch (e) { console.error('village settle error:', e); return no('error'); }
  }

  const cards = new Map();                           // plant id → { at, by, value }
  async function card(plantId) {
    const none = { ok: false, plant: null, works: [] };
    try {
      const id = idOf(plantId); if (!id || !await options()) return none;
      const had = cards.get(id); if (had && had.by === me.id && Date.now() - had.at < ZONE_FOR) return had.value;
      const by = me.id, { data } = await ask('garden_card', { p_plant: id }), p = data && data.ok !== false ? toPlant(data.plant) : null;
      if (!p) return none;
      const value = { ok: true, plant: p, works: ids(data.works) };
      remember(p); cards.set(id, { at: Date.now(), by, value }); if (cards.size > 40) cards.delete(cards.keys().next().value);
      return value;
    } catch (e) { console.error('garden card error:', e); return none; }
  }
  async function plant(plantId) {
    try {
      const id = idOf(plantId); if (!id || !await options()) return null;
      const { data } = await ask('garden_plant', { p_id: id }), p = toPlant(data);
      if (p) remember(p); return p;
    } catch (e) { console.error('garden plant error:', e); return null; }
  }
  // Where somebody's plant is now: { ok, plant }, plant null when it stands nowhere. ok false: nobody has answered.
  async function seek(plantId) {
    const no = { ok: false, plant: null };
    try {
      const id = idOf(plantId); if (!id || !await options()) return no;
      const { data } = await ask('garden_plant', { p_id: id }); if (data === undefined) return no;
      if (data === null || data.zone == null) { forget(id); return { ok: true, plant: null }; }
      const p = toPlant(data); if (p) remember(p); return p ? { ok: true, plant: p } : no;
    } catch (e) { console.error('garden seek error:', e); return no; }
  }

  // ---------- in pots (js/hall-garden-plan.js, POTS) ----------
  // Asks nobody: 0113 switches the option on itself.
  function hasPots(s) { return !!s && s.gardenPots === true && s.gardenEnabled === true && !absent && !potless; }
  let box = null, boxing = null; const WHY_POT = ['full', 'notmine', 'off', 'signin', 'taken', 'place', 'planted'];       // box: { by, at, max, pots }
  function boxed(d, by) { if (by !== me.id || !d || !Array.isArray(d.pots)) return; box = { by, at: Date.now(), max: whole(d.max, 1, 1000, 10), pots: d.pots.map(toPotted).filter(Boolean) }; }
  const inBox = () => (box && box.by === me.id ? { ok: true, max: box.max, pots: [...box.pots] } : { ok: false, max: 0, pots: [] });
  // → { ok, max, pots: [Plant with zone and plot 0] }, the one lifted last first
  async function pots(anew = false) {
    try {
      if (!me.id || !hasPots(await options()) || await who() !== 'member') return { ok: false, max: 0, pots: [] };
      if (!boxing && (anew || !box || box.by !== me.id || Date.now() - box.at > ZONE_FOR)) { const by = me.id; boxing = ask('garden_pots').then(({ data }) => { if (data && data.ok === true) boxed(data, by); }).finally(() => { boxing = null; }); }
      if (boxing) await boxing; return inBox();
    } catch (e) { console.error('garden pots error:', e); return { ok: false, max: 0, pots: [] }; }
  }
  // All three answer { ok, reason, max, pots }. Each can be asked again after a lost answer: it is done once.
  async function handle(fn, args) {
    const no = reason => ({ ...inBox(), ok: false, reason }), by = me.id;
    try {
      if (!hasPots(await options())) return no('off'); if (!by || await who() !== 'member') return no('signin');
      let r = await ask(fn, args); if (r.lost && by === me.id) { await pause(1200); if (by === me.id) r = await ask(fn, args); }
      if (by !== me.id || !r.data) { box = null; return no(r.off ? 'off' : 'error'); }
      boxed(r.data, by); if (current() && typeof r.data.first === 'boolean') current().first = r.data.first; if (r.data.ok !== true) return no(WHY_POT.includes(r.data.reason) ? r.data.reason : 'error');
      return { ...inBox(), ok: true, reason: null, first: r.data.first === true, data: r.data };
    } catch (e) { console.error(`${fn} error:`, e); return no('error'); }
  }
  async function lift(plantId) { const id = idOf(plantId), r = await handle('garden_pot', { p_plant: id }); if (r.ok) forget(id); return r; }
  async function replant(plantId, z, n) {
    const id = idOf(plantId), q = spot(z, n); if (!id || !q) return { ...inBox(), ok: false, reason: 'place' };
    const r = await handle('garden_replant', { p_plant: id, p_zone: Number(z), p_plot: q.n }), p = r.ok ? toPlant(r.data.plant) : null;
    if (p) remember(p); else if (!r.ok) zones.clear(); return { ...r, plant: p };
  }
  async function potGone(plantId) { const id = idOf(plantId), r = await handle('garden_pot_gone', { p_plant: id }); if (r.ok) forget(id); return r; }

  async function mine() {
    try {
      const s = await options(); if (!me.id || !s || await who() !== 'member') return [];
      const { data } = await ask('garden_mine');
      // (Those in my yard: only while one can go there.)
      return (Array.isArray(data) ? data : []).map(toPlant).filter(p => p && (p.zone < 100 || hasLots(s))).map(({ id, zone: z, plot, kind, stage, max, at }) => ({ id, zone: z, plot, kind, stage, max, ...(at && { at }) }));
    } catch (e) { console.error('garden mine error:', e); return []; }
  }
  async function wear(plantId) {
    const a = current(), had = a ? a.flower : null, no = reason => ({ ok: false, flower: had, reason });
    try {
      if (!await options()) return no('off');
      if (!me.id || await who() !== 'member') return no('signin');
      const id = plantId == null ? null : idOf(plantId); if (plantId != null && !id) return no('error');
      const { data, off } = await ask('garden_wear', { p_plant: id });
      if (!data) return no(off ? 'off' : 'error');
      if (data.ok !== true) return no(why(data.reason));
      const flower = id == null ? null : flowerOf(data.flower); if (a) a.flower = flower;
      return { ok: true, flower, reason: null };
    } catch (e) { console.error('garden wear error:', e); return no('error'); }
  }

  function rooms(n, more = 0) {
    const lots = H.village ? Array.from({ length: whole(more, 0, 99, 0) }, (_, i) => ({ id: plan().roomId(H.village.zone(i + 1)), kind: 'garden', n: H.village.zone(i + 1), village: i + 1, title: i ? tr('lotVillageN', { n: i + 1 }) : tr('lotVillage'), artist: null, works: [] })) : [];
    return Array.from({ length: whole(n, 0, 99, 0) }, (_, i) => ({ id: plan().roomId(i + 1), kind: 'garden', n: i + 1, title: i ? tr('hallGardenN', { n: i + 1 }) : tr('hallGarden'), artist: null, works: [] })).concat(lots);
  }
})(window.Hall);
