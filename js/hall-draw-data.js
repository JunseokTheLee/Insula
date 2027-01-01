// Hall.drawData — drawings as the database knows them, and what this browser remembers of them (2027-01-01): what js/hall-draw-plan.js, "Hall.drawData",
// promises, got from the functions of supabase/updates/0142_drawings.sql. It draws nothing. Needs supabase-client.js, common.js, auth.js, i18n, hall-core.js,
// hall-draw-plan.js, hall-data.js; hall-draw-ink.js for draft() alone.
//
// Every function returns a promise (but on and gallery), and none of them rejects. While the site options say no, nothing is asked; while the SQL has not been applied it is asked once, and then
// everything says 'off'. With ?mock on a local server js/hall-draw-mock.js answers (H.drawServer), and nothing is written but in this browser.
//
// Beyond the agreement
//   draft()          { strokes, at, from: 'here' | 'there', kept } or null: THE ONE TO OPEN. Looks at both, this browser's and the database's; one that has been finished on another device
//                    does not come back. Use it instead of comparing at. With one in this browser it waits four seconds for the database and no longer (TWO DEVICES, below)
//   keepDraft(strokes)   → bool: false when this browser keeps nothing (a private window); it is remembered for as long as the page is open then. May be called after every stroke: only what
//                    is new is written. The strokes must not be changed afterwards, an undone one left out and not emptied. [] is an empty sheet, not none
//   saveDraft(ink)   also at, kept; the same ink twice in a row is asked only once. At most once in two seconds: of several that wait the last is sent, and all of them get its answer.
//                    reason 'empty' | 'big' | 'full' (there is another drawing on the easel, from another device, and no room for it in the book: this one stays in this browser)
//   dropDraft()      throws away the one that draft() has given, or that has been saved since, and no other. { empty: true }: because everything on it has been undone; when there is
//                    something on the sheet by then, that stays in this browser
//   finish(ink)      needs no ticket: the same strokes are one drawing, on whatever device they are finished, until it is thrown away. Then there is only one, and it is the answer
//                    (also hung or on show already, when a copy has been finished without a change). What is on the sheet beyond this ink stays there as the draft
//   mine(anew)       also blocked: I may draw and keep but not show (profiles.upload_blocked), exhibited: I have shown one before, so I need not be told again what that means.
//                    Remembered for five minutes and put right with every answer of the others; mine(true) asks. drawings: newest first. The draft is brought along once only
//   Drawing          also stays: an admin has looked at it and it stays hidden (hidden is true then as well). flowers: of all time; null for those of others
//   finish           the same ticket is never kept twice. On an answer that was lost it is asked again here; lost: true when that was in vain, too: ask with the same ticket later on.
//                    left: true: there is another draft in the database, from another device, and it is still there. reason also 'many' (40 in a day)
//   What is drawn while dropDraft() or finish() waits for its answer is a sheet of its own, and stays: keepDraft() it as always
//   Saving, throwing away and finishing have an answer after 15 seconds, if only 'error'. Nothing is lost then: it lies in this browser
//   hang             reason also 'blocked' | 'hidden' | 'none' (not mine, or it is gone). Hanging one that hangs moves it
//   exhibit          reason also 'hidden' | 'none'. One that is shown already: ok, with its slot
//   hang, unhang, exhibit, withdraw      also drawing: as it is now
//   wall, hall       remembered for a minute; a second argument true asks anew. Mine that is hidden is among them, hidden: true; those of others that are hidden are not
//   wall(ownerId)    reason also 'gone': I may not come in there, or there is none. Nobody is told which
//   hall(n)          also rooms
//   flower           reason also 'gone': it is not to be seen any more
//   report           reason also 'many' (enough for one day) | 'gone' | 'mine'. Ids reported here: isGone(id)
//   ink(ids)         leaves out what I may not see and what did not arrive
//   kept, keep       size is part of the name: another size is another picture. Each account has its own; those of another one go
//
// TWO DEVICES. There is one easel, and somebody may draw at it on a phone and on a tablet. Every save, and every finish, says which draft of the database it has come from (base, its `at`).
// When there is another one by then, the database changes nothing and says 'changed', and here it is settled, without asking and WITHOUT EVER THROWING ANYTHING AWAY:
//   the one is the beginning of the other        the longer one is gone on with
//   they are two different drawings              the later one stays on the easel; the other one goes into the book as it is, finished, seen by its artist alone: kept: true, and the
//                                                artist is to be told so. What is being drawn on right now is the later one, and never changes under one's hands
//   the book is full, or there is no answer      both stay where they are, the one here in this browser
"use strict";
(function (H) {
  const P = H.drawPlan; if (!P) return;
  const PATIENCE = 15000, UPLOAD = 40000, AGAIN = 1200, HASTE = 4000, GAP = 2050;       // ms; an answer that takes longer counts as lost. HASTE: for the draft, when there is one here. GAP: between two saves
  const MINE_FOR = 300000, WALL_FOR = 60000, AT_ONCE = 12, PICTURES = 200, INKS = 400, GONE = 300;
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
  const WHY = ['signin', 'name', 'off', 'full', 'empty', 'big', 'place', 'many', 'blocked', 'hidden', 'none', 'mine', 'already', 'gone', 'changed', 'soon'], why = r => (WHY.includes(r) ? r : 'error');
  const pause = ms => new Promise(r => setTimeout(r, ms));
  H.drawData = { on, gallery, mine, ink, draft, saveDraft, dropDraft, finish, keepDraft, draftHere, remove, hang, unhang, exhibit, withdraw, wall, rooms, hall, flower, report, isGone: id => goneOf().has(id), kept, keep };

  // ---------- asking ----------
  let absent = false;                                              // 0142 has not been applied
  function on(s) { return !!s && !absent && s.drawEnabled === true && s.hallEnabled !== false && (!H.mock || !!H.drawServer); }
  function gallery(s) { return on(s) && s.drawGallery === true && s.villageEnabled === true && s.gardenEnabled === true && s.atelierEnabled === true; }
  const who = async () => (H.mock || !H.data || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());

  // { data }, { off: true }: there is no such thing here, or { lost: true }.
  async function once(fn, args, patience) {
    if (H.mock) { if (!H.drawServer) return { off: true }; try { return { data: await H.drawServer(fn, args) }; } catch (e) { return { lost: true }; } }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), patience);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal); if (!error) return { data };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0142_drawings.sql has not been applied, no drawings'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  // All of them may be asked a second time, before `until` if there is one: the database does nothing twice. told: what it says with a no. guest: whoever is not signed in may, too. always: also while the option is off (what is
  // shown can be taken down whatever the options say).
  async function ask(fn, args = {}, more = () => ({}), { guest = false, always = false, patience = PATIENCE, until = Infinity } = {}) {
    const no = reason => ({ ok: false, reason });
    try {
      const s = await getSiteSettings(); if (always ? absent : !on(s)) return no('off');
      const by = me.id; if (!guest) { if (!by) return no('signin'); const w = await who(); if (w !== 'member') return no(w === 'unfinished' ? 'name' : w === 'guest' ? 'signin' : 'error'); }
      for (let k = 0; k < 2; k++) {
        if (k) { if (until - Date.now() < AGAIN * 2) break; await pause(AGAIN); } const left = Math.min(patience, until - Date.now()); if (left <= 0) break;
        const { data, off } = await once(fn, args, left); if (off) return no('off'); if (by !== me.id) return no('error');
        if (data && typeof data === 'object') return data.ok === true ? { ok: true, ...more(data), reason: null } : { ...no(why(data.reason)), again: k > 0, told: data };
      }
    } catch (e) { console.error(`${fn} error:`, e); return no('error'); }
    return { ...no('error'), lost: true };
  }

  // ---------- the database's words ----------
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const known = id => typeof id === 'string' && (UUID.test(id) || !!H.mock);
  const number = id => whole(id, 0) > 0;
  const isInk = t => typeof t === 'string' && t.length > 8 && t.length <= P.BYTES && t.length % 4 === 0 && BASE64.test(t);
  function toHung(h) {
    const u = h && Number(h.u), y = h && Number(h.y), size = h && Number(h.size);
    return h && ['n', 'w', 'e'].includes(h.wall) && Number.isFinite(u) && Number.isFinite(y) && u >= 0 && u <= 20 && y >= 0 && y <= 4 && P.SIZES.includes(size) ? { wall: h.wall, u, y, size } : null;
  }
  function toDrawing(d) {
    const o = d && typeof d === 'object' ? d : {}, p = o.by && typeof o.by === 'object' ? o.by : {}, id = whole(o.id, 0); if (!id || !known(p.id)) return null;
    const mine = p.id === me.id, slot = whole(o.slot, 0); if (!mine && (isUserBlocked(p.id) || goneOf().has(id))) return null;
    return { id, by: { id: p.id, name: String(shownName(p) || p.name || '').slice(0, 60) }, at: Date.parse(o.at) ? o.at : null, ink: null, mine, hung: toHung(o.hung), slot: slot || null, hidden: mine && o.hidden === true, stays: mine && o.stays === true, flowers: mine ? whole(o.flowers, 0) : null };
  }
  const toList = l => (Array.isArray(l) ? l : []).map(toDrawing).filter(Boolean);

  // ---------- this browser ----------
  // draft   [by, i] → stroke i of that account's draft · about   by → { at, n, base, dirty, pen }
  //         base: when the database kept the one this has come from or was last saved as · dirty: changed since · pen: the page that has written it
  // inks    by|id → the strokes of a finished one · pictures   by|id|size → it, drawn
  // Any of this may not work at all (a private window, a full disk). Then the draft is in this page, and the rest is asked for and drawn again.
  const NAME = 'weavo-draw', STORES = ['draft', 'about', 'inks', 'pictures'], pen = Math.random().toString(36).slice(2);
  let opened = null, swept = null;
  const whose = () => me.id || 'guest';
  const done = q => new Promise((yes, no) => { q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
  const finished = t => new Promise((yes, no) => { t.oncomplete = () => yes(); t.onabort = t.onerror = () => no(t.error || new Error('aborted')); });
  function open() {
    if (!opened) opened = new Promise((yes, no) => {
      const q = indexedDB.open(NAME, 1);
      q.onupgradeneeded = () => { const db = q.result; db.createObjectStore('draft', { keyPath: ['by', 'i'] }); db.createObjectStore('about', { keyPath: 'by' }); for (const s of ['inks', 'pictures']) db.createObjectStore(s, { keyPath: 'key' }).createIndex('age', ['by', 'at']); };
      q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked'));
      q.onsuccess = () => { q.result.onversionchange = q.result.onclose = () => { q.result.close(); opened = null; }; yes(q.result); };
    }).catch(e => { opened = null; throw e; });
    return opened;
  }
  async function begin(stores, mode) { const db = await Promise.race([open(), pause(2500).then(() => { throw new Error('too slow'); })]); return db.transaction(stores, mode); }

  const memory = new Map();                                        // by → { strokes, at, base, dirty }: where nothing can be written
  // The draft in the database that the sheet of THIS PAGE goes back to (its `at`, null: none). Not the one in `about`: another tab may have saved since.
  let root = null; const baseOf = by => (root && root.by === by ? root.base : null), rootAt = (by, base) => { root = { by, base }; const m = memory.get(by); if (m) m.base = base; };
  const all = by => IDBKeyRange.bound([by, 0], [by, Infinity]);
  const packed = s => { const a = new Uint16Array(s.points.length * 3); s.points.forEach((p, i) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }); return a; };
  const unpacked = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);

  let seen = null;                                                 // `at` of the sheet in this browser as this page knows it: another tab may have written another one
  let last = null;                                                 // { by, list }: the strokes this page has written down, as they were handed over
  let owner = null, changes = 0, line = Promise.resolve(), waiting = null;       // owner: whose sheet it is, also when the sign-in goes while drawing
  const inLine = job => { const p = line.then(job, job); line = p.catch(() => {}); return p; };
  function keepDraft(strokes) {
    if (me.id) owner = me.id; if (!owner || !Array.isArray(strokes)) return Promise.resolve(false); changes++;
    const list = strokes.slice(), by = owner, at = new Date().toISOString();
    memory.set(by, { strokes: list, at, base: baseOf(by), dirty: true });
    // Of those that wait only the newest is written.
    if (waiting && waiting.by === by) { waiting.list = list; waiting.at = at; return waiting.p; }
    const w = waiting = { by, list, at }; w.p = inLine(async () => { if (waiting === w) waiting = null; return write(w.by, w.list, { at: w.at, dirty: true, base: baseOf(w.by) }); }); return w.p;
  }
  // list null: the sheet as it is, and only what is said about it. base undefined: as it was.
  async function write(by, list, { at, dirty, base }) {
    try {
      const t = await begin(['draft', 'about'], 'readwrite'), end = finished(t), sheet = t.objectStore('draft'), about = t.objectStore('about'), was = await done(about.get(by));
      if (!list && (!was || was.at !== seen)) { await end; return true; }
      if (list) {
        let from = 0; if (was && was.pen === pen && last && last.by === by) while (from < list.length && from < last.list.length && list[from] === last.list[from]) from++;
        sheet.delete(IDBKeyRange.bound([by, from], [by, Infinity]));
        for (let i = from; i < list.length; i++) { const s = list[i]; sheet.put({ by, i, tool: s.tool, color: Array.from(s.color || [0, 0, 0]), width: s.width, points: packed(s) }); }
      }
      about.put({ ...(was || { base: null }), by, pen, ...(at && { at }), ...(list && { n: list.length }), ...(dirty !== undefined && { dirty }), ...(base !== undefined && { base }) });
      await end; if (list) { last = { by, list }; seen = at; } return true;
    } catch (e) { if (list) last = null; return false; }
  }
  async function forgetDraft(by) {
    memory.delete(by); last = null; waiting = null; changes++; root = { by, base: null };
    return inLine(async () => { try { const t = await begin(['draft', 'about'], 'readwrite'), end = finished(t); t.objectStore('draft').delete(all(by)); t.objectStore('about').delete(by); await end; } catch (e) { /* nothing was there */ } });
  }
  async function readHere(by) {
    await line;
    try {
      const t = await begin(['draft', 'about'], 'readonly'), a = await done(t.objectStore('about').get(by)), l = a ? await done(t.objectStore('draft').getAll(all(by))) : [];
      if (a && l.length === a.n && l.every((s, i) => s.i === i && P.TOOLS.includes(s.tool) && s.points.length)) return { at: a.at, base: a.base, dirty: a.dirty, strokes: l.map(s => ({ tool: s.tool, color: s.color, width: s.width, points: unpacked(s.points) })) };
    } catch (e) { /* as if there were none */ }
    const m = memory.get(by); return m ? { at: m.at, base: m.base || null, dirty: m.dirty, strokes: m.strokes.slice() } : null;
  }
  async function draftHere() { if (!me.id) return null; const d = await readHere(me.id); return d && { strokes: d.strokes, at: d.at }; }

  // ---------- two devices ----------
  const alike = (a, b) => a === b || (a.tool === b.tool && a.width === b.width && a.points.length === b.points.length && (a.tool === 'eraser' || a.color.every((c, i) => c === b.color[i])) && a.points.every((p, i) => p[0] === b.points[i][0] && p[1] === b.points[i][1] && p[2] === b.points[i][2]));
  const begins = (a, b) => a.length <= b.length && a.every((s, i) => alike(s, b[i]));       // a is how b began
  const strokesOf = async text => { try { return (H.drawInk && await H.drawInk.read(text)) || null; } catch (e) { return null; } };
  // What is stored has points a little to the side and no more than so many colours: only two that have both been stored can be compared.
  const inkOf = async strokes => { try { return (await H.drawInk.write(strokes)).ink || null; } catch (e) { return null; } };
  // The same drawing has the same ticket, whoever finishes it, on whatever device and however often: it is in the book once, until it is thrown away. Made from the strokes, not from
  // the ink: browsers pack the same strokes differently.
  async function ticketOf(text) {
    const l = await strokesOf(text), t = l ? JSON.stringify(l.map(s => [s.tool, s.width, s.tool === 'eraser' ? 0 : Array.from(s.color), s.points])) : text;
    let out = ''; for (let k = 0; k < 4; k++) { let h = Math.imul(k + 1, 0x9e3779b9) ^ t.length; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193 + k * 2); h ^= h >>> 15; out += (h >>> 0).toString(16).padStart(8, '0'); }
    return `${out.slice(0, 8)}-${out.slice(8, 12)}-4${out.slice(13, 16)}-8${out.slice(17, 20)}-${out.slice(20, 32)}`;
  }
  // Into the book as it is. base: the draft in the database that it is, which goes from the easel with that; null: it is none of those.
  async function shelve(by, text, base, until) {
    if (!text || text.length > P.BYTES) return { ok: false, reason: 'big' };
    const r = await ask('drawing_finish', { p_ink: text, p_ticket: await ticketOf(text), p_base: base }, d => ({ drawing: toDrawing(d.drawing) }), { until }); if (!r.ok || by !== me.id) return { ok: false, reason: r.reason };
    learn(r.drawing); const o = ours(); if (base && o && o.draft && o.draft.at === base) o.draft = null; return { ok: true };
  }

  async function draft() {
    const by = me.id; if (!by) return null;
    const way = saving.then(() => mine(!!asked)), here = await readHere(by), own = here && here.strokes.length ? here : null, m = own ? await Promise.race([way, pause(HASTE).then(() => null)]) : await way; if (by !== me.id) return null;
    const stay = (base, more) => { rootAt(by, base); seen = here.at; return { strokes: here.strokes, at: here.at, from: 'here', ...more }; };
    if (!m || !m.ok) return own && stay(here.base);                // (when there is another one in the database after all, the next save finds out)
    const there = m.draft;
    if (here && there && here.base === there.at) return stay(there.at);                      // also an empty one: everything on it has been undone here
    if (!there) { if (own && here.dirty) return stay(null); await forgetDraft(by); return null; }       // saved, and nothing since: it has been finished or thrown away elsewhere
    const strokes = await strokesOf(there.ink); if (by !== me.id) return null; if (!strokes) return own && stay(here.base);
    const take = more => { rootAt(by, there.at); memory.set(by, { strokes, at: there.at, base: there.at, dirty: false }); inLine(() => write(by, strokes, { at: there.at, base: there.at, dirty: false })); return { strokes, at: there.at, from: 'there', ...more }; };
    if (!own || !here.dirty) return take();
    const text = await inkOf(here.strokes), mineToo = text && await strokesOf(text); if (by !== me.id) return null; if (!mineToo) return stay(here.base);
    if (begins(strokes, mineToo)) return stay(there.at); if (begins(mineToo, strokes)) return take();
    const until = Date.now() + PATIENCE;
    if (Date.parse(here.at) - skew >= Date.parse(there.at)) { const r = await shelve(by, there.ink, there.at, until); return by !== me.id ? null : r.ok ? stay(null, { kept: true }) : stay(here.base); }
    const r = await shelve(by, text, null, until); return by !== me.id ? null : r.ok ? take({ kept: true }) : stay(here.base);
  }

  // ---------- finished ones, in this browser ----------
  // Those of another account, and the oldest above so many.
  async function sweep(store, by, most) {
    const t = await begin([store], 'readwrite'), end = finished(t), s = t.objectStore(store);
    if (swept !== by) for (const k of await done(s.getAllKeys())) if (!k.startsWith(by + '|')) s.delete(k);
    const mine = await done(s.index('age').getAllKeys(all(by))); for (const k of mine.slice(0, Math.max(0, mine.length - most))) s.delete(k); await end;
  }
  async function clear() { const by = whose(); if (swept === by) return; try { await sweep('inks', by, INKS); await sweep('pictures', by, PICTURES); } catch (e) { /* there is nothing */ } swept = by; }
  document.addEventListener('weavo:authchange', () => { if (swept !== null && swept !== whose()) clear(); });
  async function get(store, key) { await clear(); const by = whose(), r = await done((await begin([store], 'readonly')).objectStore(store).get(by + '|' + key)); return r && whose() === by ? r : null; }
  async function put(store, key, what, most) { const by = whose(), t = await begin([store], 'readwrite'), end = finished(t); t.objectStore(store).put({ key: by + '|' + key, by, at: Date.now(), ...what }); await end; await sweep(store, by, most); }

  async function kept(id, size) {
    let url = null;
    try {
      const k = number(id) && await get('pictures', `${id}|${size}`); if (!k) return null;
      url = URL.createObjectURL(k.blob); const i = new Image(); i.src = url; await i.decode();
      const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c;
    } catch (e) { return null; } finally { if (url) URL.revokeObjectURL(url); }
  }
  async function keep(id, size, canvas) {
    if (!number(id) || !canvas) return; const by = whose();
    try { const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92)); if (blob && whose() === by) await put('pictures', `${id}|${size}`, { blob }, PICTURES); } catch (e) { /* drawn again next time */ }
  }

  // ---------- the strokes of finished ones ----------
  const near = new Map(), coming = new Map();                      // by|id → ink, the last 60 · by|id → on its way
  const remember = (key, text) => { near.delete(key); near.set(key, text); if (near.size > 60) near.delete(near.keys().next().value); };
  async function ink(ids) {
    const out = new Map(), by = whose(), want = [...new Set(ids || [])].filter(number).map(Number), open1 = [];
    for (const id of want) { const key = by + '|' + id; if (near.has(key)) { out.set(id, near.get(key)); remember(key, near.get(key)); } else if (!coming.has(key)) open1.push(id); }
    const others = want.filter(id => coming.has(by + '|' + id)).map(id => coming.get(by + '|' + id).then(t => { if (t) out.set(id, t); }));
    if (open1.length) {
      const way = fetchInks(open1, by); for (const id of open1) { const key = by + '|' + id, p = way.then(m => m.get(id) || null); coming.set(key, p); p.finally(() => { if (coming.get(key) === p) coming.delete(key); }); }
      for (const [id, t] of await way) out.set(id, t);
    }
    await Promise.all(others); return by === whose() ? out : new Map();
  }
  async function fetchInks(ids, by) {
    const out = new Map(), left = [];
    await Promise.all(ids.map(async id => { let k = null; try { k = await get('inks', id); } catch (e) { /* asked for */ } if (k && isInk(k.ink)) out.set(id, k.ink); else left.push(id); }));
    for (let i = 0; i < left.length; i += AT_ONCE) {
      const part = left.slice(i, i + AT_ONCE), r = await ask('drawing_ink', { p_ids: part }, d => ({ inks: Array.isArray(d.inks) ? d.inks : [] }), { guest: true, patience: UPLOAD }); if (!r.ok) break;
      for (const d of r.inks) { const id = d && whole(d.id, 0); if (part.includes(id) && isInk(d.ink)) { out.set(id, d.ink); put('inks', id, { ink: d.ink }, INKS).catch(() => {}); } }
    }
    for (const [id, t] of out) remember(by + '|' + id, t); return out;
  }

  // ---------- mine ----------
  let own = null, asked = null, skew = 0;                          // own: { by, at, r } · skew: ms this browser's clock is ahead of the database's
  const ours = () => (own && own.by === me.id ? own.r : null);
  const copy = r => ({ ...r, drawings: r.drawings.map(d => ({ ...d })), draft: r.draft && { ...r.draft } });
  async function mine(anew = false) {
    const by = me.id, was = ours(); if (!anew && was && Date.now() - own.at < MINE_FOR) return copy(was);
    if (asked && asked.by === by && asked.from === changed) return asked.p.then(r => (r.ok ? copy(r) : r));
    const a = asked = { by, from: changed }; a.p = (async () => {
      const from = changed, r = await ask('drawing_mine', was && was.draft ? { p_have: was.draft.at } : {}, d => {
        if (Date.parse(d.now)) skew = Date.now() - Date.parse(d.now);
        const t = d.draft && Date.parse(d.draft.at) ? d.draft : null, text = t && (t.same ? was && was.draft && was.draft.at === t.at && was.draft.ink : isInk(t.ink) && t.ink);
        return { draft: text ? { ink: text, at: t.at } : null, drawings: toList(d.drawings), keep: whole(d.keep, 100), show: whole(d.show, 3), showing: whole(d.showing, 0), blocked: d.blocked === true, exhibited: d.exhibited === true };
      }, { until: Date.now() + PATIENCE + 5000 });
      if (r.ok && by === me.id && from === changed) own = { by, at: Date.now(), r }; return r;
    })();
    const r = await a.p; if (asked === a) asked = null; return r.ok ? copy(r) : { ...r, draft: null, drawings: [], keep: 0, show: 0, showing: 0, blocked: false, exhibited: false };
  }
  let changed = 0;                                                 // one more with everything that changes mine: an answer that was on its way meanwhile is old
  // What an answer says of one drawing of mine.
  function learn(d) {
    changed++; const r = ours(); forgetWalls(); if (!d) { own = null; return; } if (!r) return;
    const i = r.drawings.findIndex(x => x.id === d.id); if (i < 0) r.drawings.unshift({ ...d }); else r.drawings[i] = { ...d };
    r.showing = r.drawings.filter(x => x.slot).length; if (d.slot) r.exhibited = true;
  }

  let sent = null, lately = 0;                                     // { by, ink, at }: the draft that was saved last, and when that was
  let saving = Promise.resolve(), queued = null;                   // one save after another; queued: the one that has not begun
  const tried = new Set();                                         // saved, perhaps: there was no answer. Should the database have one of these, it is from here
  function saveDraft(text) {
    if (!text) return Promise.resolve({ ok: false, reason: 'empty' }); if (text.length > P.BYTES) return Promise.resolve({ ok: false, reason: 'big' });
    const by = me.id; if (queued && queued.by === by && !queued.off) { queued.text = text; queued.n = changes; return queued.p; }
    const q = queued = { by, text, n: changes }; q.p = saving.then(async () => {
      const rest = lately + GAP - Date.now(); if (rest > 0 && !(sent && sent.by === by && sent.ink === q.text)) await pause(rest); if (queued === q) queued = null; if (q.off) return { ok: false, reason: 'error' };
      try { return by === me.id ? await save(by, q.text, q.n) : { ok: false, reason: 'error' }; } catch (e) { console.error('hall drawing not saved:', e); return { ok: false, reason: 'error' }; }
    }); saving = q.p; return q.p;
  }
  // No room in the book for the other one: asked again after a minute, or when something has gone from it.
  let crammed = 0;
  async function save(by, text, n) {
    if (sent && sent.by === by && sent.ink === text && baseOf(by) === sent.at) return { ok: true, at: sent.at, reason: null };
    if (Date.now() < crammed) return { ok: false, reason: 'full' }; const until = Date.now() + PATIENCE; let kept = false; const no = reason => ({ ok: false, reason, ...(kept && { kept }) });
    while (Date.now() < until) {
      tried.add(text); const r = await ask('drawing_save', { p_ink: text, p_base: baseOf(by) }, d => ({ at: d.at }), { until }); if (by !== me.id) return no('error');
      if (r.ok) {
        sent = { by, ink: text, at: r.at }; lately = Date.now(); tried.clear(); changed++; const o = ours(); if (o) o.draft = { ink: text, at: r.at }; rootAt(by, r.at);
        const clean = n === changes, m = memory.get(by); if (m && clean) m.dirty = false;
        await inLine(() => write(by, null, { base: r.at, ...(clean && { dirty: false }) })); return { ok: true, at: r.at, reason: null, ...(kept && { kept }) };
      }
      if (!r.lost) tried.delete(text); if (r.reason === 'soon') { await pause(GAP); continue; }
      const there = r.reason === 'changed' && r.told && r.told.draft; if (!there || !isInk(there.ink) || !Date.parse(there.at)) return no(r.reason === 'changed' ? 'error' : r.reason);
      const theirs = tried.has(there.ink) ? [] : await strokesOf(there.ink), ours1 = theirs && await strokesOf(text); if (by !== me.id) return no('error');
      if (theirs && ours1 && begins(theirs, ours1)) { rootAt(by, there.at); continue; }
      if (theirs && ours1 && begins(ours1, theirs)) return no('changed');                    // gone on with there, and nothing new here: draft() opens that one next time
      const s = await shelve(by, there.ink, there.at, until); if (by !== me.id) return no('error'); if (!s.ok) { if (s.reason !== 'full' && s.reason !== 'many') return no('error'); crammed = Date.now() + 60000; return no('full'); }
      kept = true; rootAt(by, null);
    }
    return no('error');
  }
  // After a save without an answer the database may have what has been finished or thrown away here just now: that goes, too.
  async function leftover(by) {
    await saving; if (!tried.size) return; const m = await mine(true); if (by !== me.id || !m.ok) return;
    const here = await readHere(by); if (here && here.strokes.length) return;
    if (m.draft && tried.has(m.draft.ink)) await ask('drawing_drop', { p_base: m.draft.at }, undefined, { always: true }); tried.clear(); own = null; changed++;
  }
  // What is being saved comes first, but is not waited for for ever: if it arrives after all, leftover() sees to it.
  const settled = () => { if (queued) queued.off = true; return Promise.race([saving, pause(PATIENCE / 2)]); };
  // Is there nothing on the sheet in this browser that is not in this ink? n: `changes` when it was handed over; the sheet may have been behind it by then, but what has been taken back
  // since is another sheet.
  async function covered(by, text, n) {
    for (;;) { const c = changes, r = await within(by, text, n); if (c === changes) return r; }        // (drawn on while it was being looked at)
  }
  async function within(by, text, n) {
    const h = await readHere(by); if (!h || !h.strokes.length) return true; if (!text) return false;
    const mineNow = await inkOf(last && last.by === by && h.at === seen ? last.list : h.strokes); if (!mineNow) return false; if (mineNow === text) return true;
    const a = await strokesOf(mineNow), b = a && await strokesOf(text); return !!b && begins(a, b) && (a.length === b.length || changes === n);
  }
  // What lay on the easel is finished or thrown away, and with it the draft in the database that came from `base`. whole: so is the sheet in this browser. Otherwise that one
  // stays, and goes back to no draft any more, unless it has been saved meanwhile and goes back to that one.
  async function offEasel(by, whole, base, left) {
    const o = ours(); if (left || !whole) own = null; else if (o) o.draft = null;
    if (whole) { sent = null; await forgetDraft(by); return; }
    if (baseOf(by) !== base) return; sent = null; rootAt(by, null); const m = memory.get(by); if (m) m.dirty = true; await inLine(() => write(by, null, { base: null, dirty: true }));
  }
  async function dropDraft({ empty = false } = {}) {
    const by = me.id, n = changes, until = Date.now() + PATIENCE; await settled(); const o = ours(), base = root && root.by === by ? root.base : o && o.draft ? o.draft.at : null, r = await ask('drawing_drop', { p_base: base }, d => ({ left: d.left === true }), { always: true, until });
    if (!r.ok || by !== me.id) return { ok: false, reason: r.reason }; changed++; await offEasel(by, empty ? await covered(by, null, n) : changes === n, base, r.left); if (r.left) leftover(by).catch(() => {}); return { ok: true, reason: null, ...(r.left && { left: true }) };
  }
  async function finish(text) {
    const no = (reason, more) => ({ ok: false, drawing: null, reason, ...more }); if (!text) return no('empty'); if (text.length > P.BYTES) return no('big');
    const by = me.id, n = changes, until = Date.now() + PATIENCE; await settled(); const ticket = await ticketOf(text), whole = await covered(by, text, n); if (by !== me.id) return no('error');
    // (With more on the sheet than this, its draft is not this one, and stays. Should the database have exactly this, it goes all the same.)
    const base = baseOf(by), r = await ask('drawing_finish', { p_ink: text, p_ticket: ticket, p_base: whole ? base : null }, d => ({ drawing: toDrawing(d.drawing), left: d.left === true }), { until });
    if (!r.ok || by !== me.id) return no(r.ok ? 'error' : r.reason, r.lost && { lost: true });
    learn(r.drawing); if (await covered(by, text, n)) await offEasel(by, true, base, r.left); else if (whole || !r.left) await offEasel(by, false, base, r.left); else own = null;
    if (r.drawing) { remember(by + '|' + r.drawing.id, text); put('inks', r.drawing.id, { ink: text }, INKS).catch(() => {}); } if (r.left) leftover(by).catch(() => {});
    return { ok: true, drawing: r.drawing, reason: null, ...(r.left && { left: true }) };
  }
  async function change(fn, args, always = false) {
    const by = me.id, r = await ask(fn, args, d => ({ drawing: toDrawing(d.drawing), slot: whole(d.slot, 0) || null }), { always }); if (by !== me.id) return r;
    if (r.ok) learn(r.drawing); else if (r.reason === 'none' || r.lost) { own = null; changed++; forgetWalls(); } return { drawing: null, ...r };
  }
  async function remove(id) {
    if (!number(id)) return { ok: false, reason: 'none' }; const by = me.id, r = await ask('drawing_remove', { p_id: id }, undefined, { always: true });
    // (Gone when it was asked the second time: that was the first time.)
    const ok = r.ok || (r.again && r.reason === 'none'); if (ok) crammed = 0; if (by === me.id) { const o = ours(); changed++; forgetWalls(); if (ok && o) { o.drawings = o.drawings.filter(d => d.id !== id); o.showing = o.drawings.filter(x => x.slot).length; } else own = null; }
    return ok ? { ok: true, reason: null } : r;
  }
  function hang(id, { wall: side, u, y, size } = {}) { return change('drawing_hang', { p_id: id, p_wall: side, p_u: u, p_y: y, p_size: size }); }
  function unhang(id) { return change('drawing_unhang', { p_id: id }, true); }
  async function exhibit(id) { const s = await getSiteSettings(); return gallery(s) ? change('drawing_exhibit', { p_id: id }) : { ok: false, drawing: null, slot: null, reason: 'off' }; }
  function withdraw(id) { return change('drawing_withdraw', { p_id: id }, true); }

  // ---------- where others hang ----------
  const walls = new Map();                                         // by|what → { at, p }
  function forgetWalls() { walls.clear(); }
  function look(what, anew, get1) {
    const key = whose() + '|' + what, w = walls.get(key); if (w && !anew && Date.now() - w.at < WALL_FOR) return w.p;
    const n = { at: Date.now() }; n.p = get1().then(r => { if (!r.ok && walls.get(key) === n) walls.delete(key); return r; }); walls.set(key, n); return n.p;
  }
  // (What I have reported, or whom I have blocked since, is left out of what is remembered, too.)
  const shown = l => l.filter(d => d.mine || (!goneOf().has(d.id) && !isUserBlocked(d.by.id))).map(d => ({ ...d }));
  async function wall(ownerId, anew = false) {
    if (!known(ownerId)) return { ok: false, drawings: [], reason: 'error' };
    const r = await look('wall ' + ownerId, anew, () => ask('drawing_wall', { p_owner: ownerId }, d => ({ drawings: toList(d.drawings).filter(x => x.hung && x.by.id === ownerId).slice(0, P.HANG) }), { guest: true }));
    return { ...r, drawings: r.ok ? shown(r.drawings) : [] };
  }
  async function hall(n, anew = false) {
    const no = reason => ({ ok: false, drawings: [], rooms: 1, reason });
    if (!Number.isInteger(n) || n < 1 || n > 99) return no('error'); if (!gallery(await getSiteSettings())) return no('off');
    const r = await look('hall ' + n, anew, () => ask('drawing_hall', { p_n: n }, d => {
      const taken = new Set(), l = toList(d.drawings).filter(x => x.slot && P.placeOf(x.slot).room === n && !taken.has(x.slot) && taken.add(x.slot)); return { drawings: l, rooms: Math.min(99, Math.max(1, whole(d.rooms, 1))) };
    }, { guest: true }));
    return r.ok ? { ...r, drawings: shown(r.drawings) } : no(r.reason);
  }
  async function rooms() {
    if (!gallery(await getSiteSettings())) return { ok: false, rooms: 1, reason: 'off' };
    const w = walls.get(whose() + '|hall 1'); if (w && Date.now() - w.at < WALL_FOR) { const r = await w.p; if (r.ok) return { ok: true, rooms: r.rooms, reason: null }; }
    const r = await look('rooms', false, () => ask('drawing_rooms', {}, d => ({ rooms: Math.min(99, Math.max(1, whole(d.rooms, 1))) }), { guest: true })); return r.ok ? { ...r } : { ok: false, rooms: 1, reason: r.reason };
  }

  function flower(id) { return number(id) ? ask('drawing_flower', { p_id: id }) : Promise.resolve({ ok: false, reason: 'gone' }); }

  // What I have reported stays away from my screen, also when the report itself has not arrived. By account, in this browser; the database leaves them out as well.
  const GONE_KEY = 'weavo.draw.gone'; let gone = null;             // { by, ids }
  function goneOf() {
    const by = whose(); if (gone && gone.by === by) return gone.ids; let l = [];
    try { const o = JSON.parse(localStorage.getItem(GONE_KEY) || '{}'); if (o && o.by === by && Array.isArray(o.ids)) l = o.ids.filter(number); } catch (e) { /* none */ }
    gone = { by, ids: new Set(l) }; return gone.ids;
  }
  async function report(id, reason) {
    if (!number(id) || !P.WHYS.includes(reason)) return { ok: false, reason: 'error' }; if (!me.id) return { ok: false, reason: 'signin' };
    const r0 = ours(); if (r0 && r0.drawings.some(d => d.id === id)) return { ok: false, reason: 'mine' };
    const ids = goneOf(); ids.add(id); try { localStorage.setItem(GONE_KEY, JSON.stringify({ by: whose(), ids: [...ids].slice(-GONE) })); } catch (e) { /* for this page, then */ }
    return ask('drawing_report', { p_id: id, p_why: reason });
  }
})(window.Hall);
