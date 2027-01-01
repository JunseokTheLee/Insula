// Hall.draw — the visitor's side of drawing one's own pictures (2027-01-01): who may do what when, the buttons, the
// gallery's rooms, the cards. What a drawing is and who makes what: js/hall-draw-plan.js. Needs i18n, common.js, auth.js,
// hall-core.js, hall-viewer.js (Hall.ui) and the other hall-draw*.js; what of those is not there is done without. The cards
// have the looks of css/hall-atelier-letters.css and the big buttons of css/hall-panels.css. Used by js/hall.js only.
//
// Hall.draw.on(settings) -> bool     there is drawing at all: switched on, and this browser can write and read ink
// Hall.draw.create(h) -> draw        h: what js/hall.js lends to everybody (js/hall-cat-plan.js, THE SCREENS), and
//        pushScreen, popScreen · putAway() what I am at · colors() those I have gathered, the newest first · byId(id) a Room or null
//   draw.withRooms(plan)             { rooms, byId, all } with the gallery's rooms, behind the villages
//   draw.room(id)                    one of them, whether it is there or not; null: no address of the gallery
//   await draw.before(room, last)    before any room is built. null: there is no such gallery · true: there are more or fewer than I knew · false
//   draw.enter(room, last) · draw.leave() · draw.update(dt)
//   draw.another()                   somebody else is signed in now, or nobody
//   draw.refresh()                   what hangs here is read anew
//   draw.heard(id)                   the owner of the atelier I am in has put up something
//   draw.open()                      the sheet with what is on my easel (a guest is asked to sign in)
//   draw.book()                      my drawings, and from there the sheet
//   draw.wants() · draw.offer(left) -> 0 | 1     its one button: at my easel, or before a drawing · draw.tap(hit) -> bool · draw.hint()
//   draw.gaze                        the drawing I stand before, or null · draw.step(d) to the next one along the gallery's walls
//   draw.flower() · draw.look()      a flower for that one; that one large · draw.titleOf(drawing) what it is called
//   draw.gather(colors)              colours that have come to me out of a picture: they are on the palette, too
//   draw.resume(want)                back from signing in: what I was about to do
//   draw.isOpen · draw.covers        nothing of the hall can be seen behind it · draw.close()
//
// THE SHEET AND ITS DRAFT. There is one draft for each member, in the database, and one in this browser, which has every
// stroke at once (js/hall-draw-pad.js keeps it there). Which one is opened js/hall-draw-data.js says (draft). When the
// database cannot be asked only one that lies here is: on an empty sheet one would draw over what is on another device.
// What cannot be saved on leaving is still here, and that is said. Somebody else signed in meanwhile: nothing of it is sent in their name.
// Saves go one after another, and none after the drawing has been finished, or a finished one would be a draft again.
//
// BACK. The sheet has two steps of its own: the shared one of everything that lies over the hall (h.cover), and one more on
// top of it, for what is open inside the sheet (pad.back). Like that Back never leads out of the room I draw in. The large
// view and the book have the same (view.back: out of the report, out of a drawing, into the book).
//
// Meanwhile my doll stands where it stood, at the easel, and the others go on seeing it. Friends may come in and leave.
"use strict";
(function (H) {
  const P = H.drawPlan, D = () => H.drawData, R = () => H.drawRoom || {}, pause = ms => new Promise(r => setTimeout(r, ms));
  const on = s => { try { return !!(P && H.drawInk && H.drawInk.can && D() && D().on && D().on(s)); } catch (e) { return false; } };
  H.draw = { on, create };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const LATE = 2500;                // ms the way into the gallery waits for what hangs there
  const AGAIN = [8, 20, 60];        // seconds until that is asked for again after having failed
  const COLORS = 'weavo.draw.colors';   // those out of the pictures I have stood before, the newest first: paint is poured out, the palette keeps it
  const TOLD = 'weavo.draw.told2.';  // + 'show.' or 'hang.' and my id: who will see it, and that they see how it came about, has been said
  const HUNG = 0.9;                 // metres, a frame on my wall at first
  const PIC = 512;                  // pixels of what stands on the easel
  const WHY = { sexual: 'drawWhySexual', hate: 'drawWhyHate', violence: 'drawWhyViolence', private: 'drawWhyPrivate', copied: 'drawWhyCopied', other: 'drawWhyOther' };

  function create(h) {
    const { make, icon, button, dialog, endDialog, still } = H.ui, { world, actors, sound, settings, reduced, say, mount } = h, ink = H.drawInk, m = actors.me;
    const gallery = () => !!(D().gallery && D().gallery(settings) && R().build), ateliers = settings.atelierEnabled === true || !!H.mockAtelier;
    const guard = f => { try { return f(); } catch (e) { console.error('hall draw error:', e); return null; } };
    // The site's own line, above everything; long enough to be read.
    const flash = text => { toast(text); const t = document.getElementById('toast'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), Math.max(2200, 1400 + text.length * 75)); };
    const play = (name, ...how) => guard(() => sound.play(name, ...how));
    let room = null, here = 0, den = null, turn = 0;            // here: which gallery I am in · den: the atelier I am in
    let list = [], seen = false, failed = 0, retry = 0;         // the drawings that hang here; seen: that is known
    let land = null, state = null;                              // what they have been hung in, to notice when it is another one

    // ==================== the gallery as rooms ====================
    const kept = new Map(); let count = 1, back = null, coming = null;
    function roomNo(n) { if (!kept.has(n)) kept.set(n, { id: P.roomId(n), kind: 'gallery', n, of: 1, title: n > 1 ? tr('drawGalleryN', { n }) : tr('drawGallery'), artist: null, works: [], back: null }); const r = kept.get(n); r.of = Math.max(count, n); return r; }
    const roomIn = id => { const n = P.galleryOf(id); return n && gallery() ? roomNo(n) : null; };
    function withRooms(plan) {
      const not = r => r.kind !== 'gallery', rooms = plan.rooms.filter(not), byId = new Map([...plan.byId].filter(([, r]) => not(r))); if (!gallery() || !rooms.some(r => r.village)) return { ...plan, rooms, byId };
      const more = Array.from({ length: count }, (_, i) => roomNo(i + 1)), last = rooms.reduce((n, r, i) => (r.village ? i + 1 : n), 0); for (const r of more) byId.set(r.id, r);
      return { ...plan, rooms: [...rooms.slice(0, last), ...more, ...rooms.slice(last)], byId };
    }
    async function before(next, last) {
      coming = null; if (next.kind !== 'gallery') return false; if (!gallery()) return null;
      if (last && last.village) back = last.id; if (!back || !h.byId(back)) back = h.village().home() || 'village';
      const asked = coming = ask(next.n), r = await Promise.race([asked, pause(LATE)]); if (coming !== asked) return false; next.back = back; if (!r || !r.rooms) { next.of = Math.max(count, next.n); return false; }
      const grew = r.rooms !== count; count = r.rooms; if (next.n > count) return null; next.of = count; return grew;
    }
    async function ask(n, anew) {
      const [a, b] = await Promise.all([D().rooms(anew), D().hall(n, anew)].map(p => Promise.resolve(p).catch(e => { console.error('hall draw error:', e); return { ok: false }; })));
      return { rooms: a && a.ok ? Math.max(1, a.rooms || 1) : 0, ok: !!b && b.ok, drawings: (b && b.drawings) || [] };
    }

    // ==================== coming in ====================
    function enter(next) {
      leave(); room = next; here = next.kind === 'gallery' ? next.n : 0; den = next.kind === 'atelier' ? next : null; tip.el.hidden = !(den && den.mine); if (here) { const asked = coming || ask(here); coming = null; hangs(asked); } else if (den) walls();
    }
    function leave() { turn++; here = 0; den = null; room = null; list = []; seen = false; failed = 0; land = state = null; near = nearEasel = null; clearTimeout(retry); if (up) { up = ''; for (const k in bs) h.hide(bs[k], true); } explain(false); if (pad && pad.isOpen) shut(); if (view && view.isOpen) view.close(); if (card.open) closeCard(null); }
    async function hangs(asked) {
      const it = turn, r = await asked; if (it !== turn) return;
      if (!r.ok) { const s = AGAIN[failed++]; if (s) retry = setTimeout(() => { if (it === turn) hangs(ask(here, true)); }, s * 1000); else say(tr('drawGalleryFailed'), 6); return; }
      failed = 0; seen = true; list = r.drawings; put();
    }
    // On the walls of an atelier, and mine on my easel. What is mine is known from my book: nothing else has to be asked.
    async function walls(anew = false) {
      const it = turn; land = world.atelier; state = den.state;
      if (den.mine) { const r = await mine(anew); if (it !== turn || !r) return; list = r.drawings.filter(d => d.hung); seen = true; put(); easel(); return; }
      const r = await guard(() => D().wall(den.owner.id, anew)); if (it !== turn || !r || !r.ok) return; list = r.drawings || []; seen = true; put();
    }
    function put() {
      near = null; if (here) guard(() => R().show && R().show(list)); else if (den && world.atelier) guard(() => R().wall && R().wall(world.atelier, list, { mine: !!den.mine }));
    }
    function refresh() { if (here) hangs(ask(here, true)); else if (den) walls(true); }
    function heard(id) { if (den && !den.mine && den.owner.id === id) walls(true); }
    // Somebody I am in the room with reads it anew.
    const tell = () => { const net = h.net(); if (den && den.mine && net && net.act) net.act({ type: 'fit' }); };

    // ==================== what is mine ====================
    let edits = 0;                  // one more with everything I change: a list that was on its way meanwhile is asked for once more
    let own = null, picture = null, asking = null;               // own: { by, r } the book as the database has it · picture: { ink, canvas } of the draft
    async function mine(anew = false, last = false) {
      if (!h.member()) return null; const by = me.id; if (own && own.by === by && !anew) return own.r;
      if (!asking || asking.by !== by || anew) { const p = Promise.resolve(D().mine(anew)).catch(e => { console.error('hall draw error:', e); return { ok: false, reason: 'error' }; }); asking = { by, p, edits }; p.then(() => { if (asking && asking.p === p) asking = null; }); }
      const was = asking.edits, r = await asking.p; if (by !== me.id) return null; if (r && r.ok && was !== edits && !last) return mine(true, true); if (!r || !r.ok) { trouble = (r && r.reason) || 'error'; return null; } own = { by, r: { ...r, drawings: r.drawings || [] } }; return own.r;
    }
    let trouble = '';               // why my book could not be had
    async function easel() {
      const it = turn; if (!den || !den.mine || !R().easel) return; const text = own && own.by === me.id && own.r.draft && own.r.draft.ink;
      if (!text) { picture = null; guard(() => R().easel(world.atelier, null)); return; }
      if (!picture || picture.ink !== text) { const canvas = await Promise.resolve(ink.paint(text, PIC, {})).catch(() => null); if (it !== turn || !own || !own.r.draft || own.r.draft.ink !== text) return; picture = { ink: text, canvas }; }
      guard(() => R().easel(world.atelier, picture.canvas || null));
    }
    const sorry = reason => say(tr({ signin: 'drawSignIn', name: 'atelierSignupFirst', off: 'drawOff' }[reason] || 'drawFailed'), 6);
    // Whoever is not a member to the end yet is a guest here.
    function allowed(kind, plot) { if (h.member()) return true; if (me.id) word(tr('atelierSignupFirst')); else h.ask(kind, plot == null ? {} : { plot }); return false; }

    // ==================== the sheet ====================
    let pad = null, step = null, opening = false, session = null, round = 0, waiting = false;      // round: which opening it is · waiting: its card is up
    // session: { by, saving, draft: what has been saved last, strokes: those it was opened with, done: the finished drawing, over: nothing is saved any more, finishing,
    //     had: whether the database has a draft, null: not known yet, last: one that was finished while drawing went on, since: something has been drawn after that }
    const ready = () => !h.moving() && !h.arranging(), busy1 = () => { if (!h.moving()) say(tr('drawBusy'), 4); };
    function thePad() { if (!pad && H.drawPad && H.drawPad.create) pad = guard(() => H.drawPad.create({ mount, sound, say, reduced })); return pad; }
    // Have I walked off since? Being led by the hand is not that.
    function steps() { const { x, z } = m.hop ? m.hop.to : m; return () => !m.led && (m.walking || !!m.path || (!m.hop && Math.hypot(m.x - x, m.z - z) > 0.3)); }
    // from: a finished drawing of mine to go on with, as a copy. fresh: a new sheet.
    async function open({ from = null, fresh = false } = {}) {
      if (opening || (pad && pad.isOpen) || (waiting && card.open)) return; if (!ready()) { busy1(); return; } if (!allowed('draw')) return; if (!thePad()) { say(tr('drawFailed'), 5); return; }
      // over: pressed in the book or on a large one, which then has to be there still. Otherwise I have to stand where I stood.
      const over = own1(), no = ++round, by = me.id, at = turn, gone = () => no !== round || me.id !== by || at !== turn || !ready() || (over ? !own1() : h.anyOpen() || walked());
      if (!over) { h.putAway(); if (actors.stop) actors.stop(); } const walked = steps(); opening = true;      // (a hand I hold is let go, and from a bench I get up)
      // When it takes its time that is said, with a way to leave it be.
      const slow = setTimeout(() => { if (gone()) { round++; opening = false; return; } waiting = true; choose({ title: tr('drawOpening'), list: [{ id: 'stop', icon: 'close', text: tr('drawStop') }] }).then(() => { if (!waiting) return; waiting = false; if (no === round) { round++; opening = false; } }); }, 600), settle = () => { clearTimeout(slow); if (waiting && no === round) { waiting = false; closeCard(null); } };
      try {
        // Going on with what lies in this browser does not wait for the list of the others. later: that is still on its way.
        const all = mine(true); let r = null, copy = null, old = null, later = false;
        if (from || fresh) { [r, copy] = await Promise.all([all, from ? strokesOf(from) : null]); old = r || trouble === 'error' ? await D().draft() : null; }
        else { old = await D().draft(); const got = all.then(r => ({ r })), come = await (old && old.from === 'here' ? Promise.race([got, pause(30)]) : got); if (come) r = come.r; else later = true; if (!r && !later && trouble !== 'error') old = null; }
        if (no !== round) return; settle(); if (gone()) return; if (old && old.kept) keptOther();
        let strokes = old && old.strokes.length ? old.strokes : null, mineOnly = !!old && old.from === 'here', had = later ? null : !!(r && r.draft);
        if (!r && !later && (!strokes || from || fresh)) { tellNow(trouble); return; } if ((from && !copy) || (had && !old)) { tellNow('error'); return; }
        // There is one already: what becomes of it is for its artist to say.
        if ((from || fresh) && strokes && strokes.length) {
          const how = await choose({ title: tr('drawHasDraft'), text: tr('drawHasDraftText'), pic: await sketch(strokes), list: [{ id: 'go', icon: 'pencil', text: tr('drawGoOn'), main: true }, { id: 'keep', icon: 'check', text: tr('drawKeepIt'), note: tr('drawKeepItNote') }, { id: 'drop', icon: 'close', text: tr('drawDropIt'), note: tr('drawDropItNote') }] });
          if (!how || gone()) return; if (how === 'keep' && !await putByItself(strokes)) return; if (how === 'drop' && !await drop()) return; if (gone()) return;
          if (how !== 'go') { strokes = copy || []; mineOnly = had = false; }
        } else if (from || fresh) strokes = copy || [];
        const one = begin(strokes || [], by, { had, mineOnly, copy: !!copy && strokes === copy }); if (later) all.then(r => { if (one.had === null) one.had = !!(r && r.draft); if (session !== one) easel(); });
      } catch (e) { console.error('hall draw error:', e); if (no === round) { settle(); tellNow('error'); } } finally { if (no === round) { settle(); opening = false; } }
    }
    // (Over the book what is said below could not be read.)
    const tellNow = reason => { if (own1()) flash(tr('drawFailed')); else sorry(reason); };
    const own1 = () => !!(view && view.isOpen) || card.open;
    // What was begun on another device has been put into the book, so that neither is lost (js/hall-draw-data.js).
    let toldKept = -1e9; function keptOther() { const t = performance.now(); if (t - toldKept > 20000) flash(tr('drawKeptOther')); toldKept = t; }
    async function strokesOf(d) { const text = d.ink || (await inkOf(d)); return text ? Promise.resolve(ink.read(text)).catch(() => null) : null; }
    async function inkOf(d) { if (d.ink) return d.ink; const got = await Promise.resolve(D().ink([d.id])).catch(() => null), text = got && got.get(d.id); if (text) d.ink = text; return text || null; }
    async function sketch(strokes) { try { const s = ink.sheet(320); for (const k of strokes) s.stroke(k); return s.canvas; } catch (e) { return null; } }
    async function copyOf(d) { const text = await inkOf(d); return text ? Promise.resolve(ink.paint(text, 320, {})).catch(() => null) : null; }

    // had: the database has a draft · mineOnly: what lies here it does not have yet · copy: of a finished one, and none of it is mine to lose
    function begin(strokes, by, { had, mineOnly, copy }) {
      tip.skip = true; explain(false);
      const one = session = { by, saving: Promise.resolve(true), draft: null, had, strokes, copy: !!copy, empty: !strokes.length || copy, done: null, last: null, since: true, over: false };
      h.putAway(); say('', 0); if (nearEasel) m.face = H.util.heading(m.x, m.z, nearEasel.x, nearEasel.z);
      h.cover(); if (card.open) closeCard(null); const was = view && view.isOpen;
      pad.open({ strokes, palette: palette(), title: tr(strokes.length ? 'drawSheetOld' : 'drawSheet'),
        onSave: (now, how = {}) => save(one, now, how), onDone: (now, { signal } = {}) => finish(one, now, signal), onClose: how => closed(one, how) });
      if (was) view.close(); arm(); if (mineOnly) save(one, strokes); return one;
    }
    // Back takes away what is open inside the sheet, and the next one the sheet itself. An entry added without a press would be
    // passed over by the browser, so after the first the next press lays it there anew.
    function arm(x = pad) {
      const s = step = { left: false };
      h.pushScreen(more => {
        s.left = true; if (step === s) step = null; if (more || !x || !x.isOpen) return;
        if (!guard(() => x.back && x.back())) { if (x === pad) shut(); else x.close(); return; }
        const again = e => { if (e.key === 'Escape') return; off(); if (x.isOpen && !step) arm(x); }, off = () => { for (const k of ['pointerup', 'keydown']) removeEventListener(k, again, true); if (waits === off) waits = null; }; waits = off; for (const k of ['pointerup', 'keydown']) addEventListener(k, again, true);
      });
    }
    let waits = null;
    function unarm() { if (waits) waits(); const s = step; step = null; if (s && !s.left) h.popScreen(); }
    function shut() { const p = guard(() => pad.close()); if (p && p.catch) p.catch(e => console.error('hall draw error:', e)); }

    // One save after another; of several that wait only the last is sent.
    function save(one, strokes, { leaving = false } = {}) {
      // (While it is being finished nothing is saved, and that is not called saved: should finishing fail, the sheet still has to.)
      if (one.over) return Promise.resolve(!!one.done); one.next = strokes; one.since = true; if (leaving) one.leaving = true;
      return (one.saving = one.saving.then(async () => {
        if (one.over) return !!one.done; if (one.next !== strokes) return one.ok !== false; if (me.id !== one.by) return (one.ok = false);
        try {
          if (!strokes.length) { if (one.had !== false) { const r = await D().dropDraft({ empty: true }); if (!r.ok) return (one.ok = false); } one.had = false; one.empty = true; known(one, null); return (one.ok = true); }
          const w = await ink.write(strokes); if (one.over) return !!one.done; if (one.draft === w.ink) return (one.ok = true); one.empty = false; known(one, w.ink);
          const r = await D().saveDraft(w.ink); if (r.kept) keptOther(); if (r.ok) { one.draft = w.ink; one.had = true; } else if (r.reason !== 'error') console.warn('hall drawing not saved:', r.reason);
          return (one.ok = !!r.ok);
        } catch (e) { console.error('hall draw error:', e); return (one.ok = false); }
      }));
    }
    function known(one, text) { edits++; if (own && own.by === one.by) own.r = { ...own.r, draft: text ? { ink: text, at: Date.now() } : null }; }
    async function drop() { const r = await Promise.resolve(D().dropDraft()).catch(() => ({ ok: false })); if (!r.ok) { flash(tr('drawFailed')); return false; } edits++; if (own) own.r = { ...own.r, draft: null }; easel(); return true; }

    const NOT = { full: 'drawFull', empty: 'drawEmpty', big: 'drawBig', many: 'drawFinishMany' };
    // Asking again for the same drawing (an answer lost or late) does not make two of it: drawData.finish goes by what is drawn.
    // quiet(): nobody waits for it any more.
    async function complete(text, quiet = () => false) {
      const r = await Promise.resolve(D().finish(text)).catch(e => { console.error('hall draw error:', e); return { ok: false, reason: 'error' }; }); if (!r.ok || !r.drawing) { if (!quiet()) flash(tr(NOT[r.reason] || 'drawNotFinished', { n: (own && own.r.keep) || settings.drawKeep || 100 })); return null; }
      const d = { ...r.drawing, ink: r.drawing.ink || text, mine: true }; edits++; if (own) own.r = { ...own.r, draft: null, drawings: [d, ...own.r.drawings.filter(k => k.id !== d.id)] }; return d;
    }
    // signal: aborted when it took too long and drawing goes on. The sheet may be gone by then as well, and another one open.
    async function finish(one, strokes, signal) {
      if (one.over || one.finishing) return false; if (!strokes.length) { flash(tr('drawEmpty')); return false; } if (me.id !== one.by) { flash(tr('drawFailed')); return false; }
      one.finishing = true; one.over = true; if (strokes.length !== one.strokes.length || strokes.some((s, i) => s !== one.strokes[i])) one.empty = false;
      try {
        await one.saving; const w = await ink.write(strokes), late = () => session !== one || !!(signal && signal.aborted);
        const d = await complete(w.ink, late); if (!d) { one.over = false; return false; }
        if (late()) { await finishedLate(one, w.ink, d); return true; }
        one.done = d; setTimeout(() => { if (session === one && pad.isOpen) shut(); }, 900); return true;
      } catch (e) { console.error('hall draw error:', e); one.over = false; flash(tr('drawNotFinished')); return false; } finally { one.finishing = false; }
    }
    // It is in the book, and nobody waited for that. Whatever has been drawn since is a new draft: the database has none now.
    async function finishedLate(one, text, d) {
      const s = session; if (me.id !== one.by) return; if (!s) { easel(); flash(tr('drawFinishedLate')); return; }
      const is = l => ink.write(l).then(w => w.ink === text, () => false), same = s === one || await is(s.strokes), since = s !== one && !!s.next && !await is(s.next); if (s !== one) await s.saving; if (session !== s || (s !== one && s.over)) return;
      if (same) {
        // (Opened again meanwhile, it may have been saved again as it was: then it would lie on the easel and in the book.)
        const twice = s !== one && !since && !!s.draft; Object.assign(s, { over: false, draft: null, had: false, done: null, last: d, since, next: null }); flash(tr('drawFinishedFirst')); if (twice) await Promise.resolve(D().dropDraft()).catch(() => {}); return;
      }
      // (Another sheet altogether: what it had saved went with the draft.)
      flash(tr('drawFinishedLate')); if (s.draft) { s.draft = null; if (s.next) save(s, s.next); }
    }
    // The draft goes into the book as it is, to make room for another one.
    async function putByItself(strokes) { try { const w = await ink.write(strokes); return !!await complete(w.ink); } catch (e) { flash(tr('drawNotFinished')); return false; } }

    // how.kept: a promise of whether this browser has it, as far as it was drawn (js/hall-draw-pad.js)
    async function closed(one, how) {
      if (session !== one) return; session = null; unarm(); h.uncover(); if (!one.done && one.last && !one.since) one.done = one.last;
      const at = turn; if (one.done) { easel(); await pause(still() ? 60 : 320); if (at === turn && me.id === one.by && !h.moving()) after(one.done); return; }
      const waits1 = one.finishing, ok = await one.saving && !waits1; if (me.id !== one.by) return; easel(); if (one.empty && (ok || one.copy)) return;
      const here = ok || !how || await how.kept; if (me.id !== one.by) return; say(tr(ok ? (den && den.mine ? 'drawKeptEasel' : 'drawKept') : here ? 'drawKeptHere' : 'drawKeptPage'), ok ? 5 : here ? 9 : 14);
    }

    // ==================== what becomes of a finished one ====================
    async function after(d) {
      // (Something else may have come up just now: this waits for its turn.)
      const at = turn, pic = await copyOf(d); if (h.anyOpen()) await h.calm(); if (at !== turn || h.anyOpen() || h.moving()) return;
      for (;;) {
        const items = []; const shut = own && own.r.blocked; if (ateliers && !d.hung && !shut) items.push({ id: 'hang', icon: 'home', text: tr('drawHang'), main: true }); if (gallery() && d.slot == null && !shut) items.push({ id: 'show', icon: 'gallery', text: tr('drawShow'), note: tr('drawShowNote') });
        items.push({ id: 'book', icon: 'check', text: tr(d.hung || d.slot != null ? 'drawAllDone' : 'drawToBook'), main: !items.length });
        const how = await choose({ title: tr('drawFinished'), text: tr(d.hung && d.slot != null ? 'drawFinishedBoth' : d.hung ? 'drawFinishedHung' : d.slot != null ? 'drawFinishedShown' : 'drawFinishedText'), pic, list: items });
        if (at !== turn || !how || how === 'book') { if (at === turn && !d.hung && d.slot == null) say(tr('drawInBook'), 6); return; }
        const did = how === 'hang' ? await hang(d) : await exhibit(d); if (at !== turn) return; if (did && items.length === 2) return;
      }
    }
    // (Something is said where it can be read: over a card or the large view that is the site's own line.)
    const word = (text, s = 5) => { if (own1()) flash(text); else say(text, s); };
    const update1 = (d, more) => { edits++; Object.assign(d, more); if (own) { const k = own.r.drawings.find(q => q.id === d.id); if (k && k !== d) Object.assign(k, more); } const q = list.find(q => q.id === d.id); if (q && q !== d) Object.assign(q, more); };
    async function places(d, size) {
      const s = den && den.mine ? den.state : await (async () => { const r = await Promise.resolve(H.atelierData.mine()).catch(() => null); return r && r.ok ? r.state : null; })(); if (!s) return null;
      const rest = ((own && own.r.drawings) || []).filter(k => k.hung && k.id !== d.id); return guard(() => R().spots && R().spots(s, rest, size)) || [];
    }
    async function hangAt(d, place) {
      const r = await Promise.resolve(D().hang(d.id, place)).catch(() => ({ ok: false, reason: 'error' })); if (!r.ok) { word(tr({ many: 'drawHangMany', place: 'drawNoPlace', blocked: 'drawBlocked', hidden: 'drawHidden' }[r.reason] || 'drawFailed', { n: P.HANG }), 6); return false; }
      update1(d, { hung: place }); if (den && den.mine) { list = [d, ...list.filter(k => k.id !== d.id)]; put(); tell(); } return true;
    }
    async function hang(d) {
      const by = me.id;
      if (((own && own.r.drawings) || []).filter(k => k.hung).length >= P.HANG) { word(tr('drawHangMany', { n: P.HANG }), 6); return false; }
      if (!await agreed('hang', d) || me.id !== by) return false;
      for (const size of [HUNG, P.SIZES[0]]) { const all = await places(d, size); if (!all) { word(tr('drawFailed')); return false; } if (all.length) { if (!await hangAt(d, { ...all[0], size })) return false; play('pop'); word(tr(den && den.mine ? 'drawHungHere' : 'drawHung'), 6); return true; } }
      word(tr('drawNoPlace'), 6); return false;
    }
    const same = (a, b) => !!a && !!b && a.wall === b.wall && Math.abs(a.u - b.u) < 0.06 && Math.abs(a.y - b.y) < 0.06;
    async function move(d) { const all = (await places(d, d.hung.size)) || [], i = all.findIndex(p => same(p, d.hung)), to = all.length > (i >= 0 ? 1 : 0) ? all[(i + 1) % all.length] : null; if (!to) { word(tr('drawNoPlace')); return; } if (await hangAt(d, { ...to, size: d.hung.size })) play('pop'); }
    async function resize(d) {
      const i = P.SIZES.indexOf(d.hung.size); for (let k = 1; k < P.SIZES.length; k++) {
        const size = P.SIZES[(i + k + P.SIZES.length) % P.SIZES.length], all = (await places(d, size)) || [], far = p => (p.wall === d.hung.wall ? 0 : 50) + Math.hypot(p.u - d.hung.u, p.y - d.hung.y), to = all.slice().sort((a, b) => far(a) - far(b))[0]; if (!to) continue;
        if (await hangAt(d, { ...to, size })) play('pop'); return;
      }
      word(tr('drawNoPlace'));
    }
    async function unhang(d) { const r = await Promise.resolve(D().unhang(d.id)).catch(() => ({ ok: false })); if (!r.ok) { word(tr('drawFailed')); return; } update1(d, { hung: null }); if (den && den.mine) { list = list.filter(k => k.id !== d.id); put(); tell(); } play('pop'); word(tr('drawUnhung')); }

    const HEX = /^#[0-9a-f]{6}$/i, remembered = () => { try { const l = JSON.parse(localStorage.getItem(COLORS) || '[]'); return Array.isArray(l) ? l.filter(c => HEX.test(c)) : []; } catch (e) { return []; } };
    function gather(colors) { const l = [...new Set([...colors, ...remembered()])].slice(0, P.GATHERED); try { localStorage.setItem(COLORS, JSON.stringify(l)); } catch (e) { /* private mode */ } }
    const palette = () => [...new Set([...h.colors().slice(0, 4), ...remembered(), ...h.colors()].filter(c => HEX.test(c)))].slice(0, P.GATHERED);

    // Said once, before the first: who will see it, that it has to be mine, and that the replay shows what the eraser has taken away,
    // too. Whoever has heard that of the gallery need not hear it again of their walls.
    const ups = new Set(), told = k => { const key = `${k}.${me.id}`; try { return ups.has(key) || !!localStorage.getItem(TOLD + key); } catch (e) { return ups.has(key); } };
    async function agreed(kind, d) {
      const by = me.id, show = kind === 'show'; if (told('show') || (!show && told('hang'))) return true;
      const yes = await choose({ title: tr(show ? 'drawShowAsk' : 'drawHangAsk'), text: show ? tr('drawShowAskText', { name: H.data.myName() }) : tr('drawHangAskText'), note: [...(show ? [['pencil', tr('drawShowOwn')]] : []), ['eye', tr(show ? 'drawShowReplay' : 'drawHangReplay')]], pic: await copyOf(d), list: [{ id: 'yes', icon: show ? 'gallery' : 'home', text: tr(show ? 'drawShowYes' : 'drawHangYes'), main: true }, { id: 'no', text: tr('drawShowNo') }] });
      if (yes !== 'yes' || me.id !== by) return false; const key = `${kind}.${by}`; ups.add(key); try { localStorage.setItem(TOLD + key, '1'); } catch (e) { /* once per visit, then */ } return true;
    }
    async function exhibit(d) {
      const by = me.id; if (!await agreed('show', d) || me.id !== by) return false;
      const r = await Promise.resolve(D().exhibit(d.id)).catch(() => ({ ok: false, reason: 'error' })), n = (own && own.r.show) || settings.drawShow || 3; if (!r.ok) { word(tr({ many: 'drawShowMany', blocked: 'drawBlocked', full: 'drawShowFull', hidden: 'drawHidden' }[r.reason] || 'drawFailed', { n }), 7); return false; }
      update1(d, { slot: r.slot }); if (here) refresh(); play('gift'); word(tr('drawShown'), 6); return true;
    }
    async function withdraw(d) { const r = await Promise.resolve(D().withdraw(d.id)).catch(() => ({ ok: false })); if (!r.ok) { word(tr('drawFailed')); return; } update1(d, { slot: null }); if (here) { list = list.filter(k => k.id !== d.id); put(); } play('pop'); word(tr('drawWithdrawn')); }
    async function remove(d) {
      const pic = await copyOf(d), no = { id: 'no', text: tr('drawRemoveNo'), main: true }; if (await choose({ title: tr('drawRemove'), text: tr('drawRemoveText'), pic, list: [no, { id: 'yes', icon: 'close', text: tr('drawRemoveYes') }] }) !== 'yes') return;
      if (await choose({ title: tr('drawRemoveSure'), text: tr('drawRemoveSureText'), pic, list: [no, { id: 'yes', icon: 'close', text: tr('drawRemoveLast') }] }) !== 'yes') return;
      const r = await Promise.resolve(D().remove(d.id)).catch(() => ({ ok: false })); if (!r.ok) { word(tr('drawFailed')); return; }
      if (own) own.r = { ...own.r, drawings: own.r.drawings.filter(k => k.id !== d.id) }; gone(d); word(tr('drawRemoved'));
    }
    function off(d) { const had = list.length; list = list.filter(k => k.id !== d.id); if (list.length !== had) { put(); if (d.mine) tell(); } }
    function gone(d) { off(d); if (inBook) { if (own) guard(() => view.update(own.r)); } else if (view && view.isOpen) view.close(); }

    // ==================== somebody else's ====================
    async function flower(d = near && near.drawing) {
      if (!d) { say(tr('drawFlowerNear')); return; } if (!allowed('drawFlower', d.id)) return; if (d.mine) { word(tr('drawFlowerMine')); return; }
      const r = await Promise.resolve(D().flower(d.id)).catch(() => ({ ok: false, reason: 'error' })); if (r.reason === 'gone') { gone(d); word(tr('drawGone')); return; }
      if (!r.ok) { word(tr({ already: 'drawFlowerAlready', mine: 'drawFlowerMine' }[r.reason] || 'hallFlowerFailed')); return; }
      play('flower'); if (!m.seat && !m.walking) actors.gesture(null, 'flower'); word(tr('drawFlowered'));
    }
    async function report(d) {
      if (!allowed('drawReport', d.id) || d.mine) return; const at = turn;
      const why = await choose({ title: tr('drawReport'), text: tr('drawReportText'), list: P.WHYS.map(id => ({ id, text: tr(WHY[id] || 'drawWhyOther') })) }); if (!why) return;
      const r = await Promise.resolve(D().report(d.id, why)).catch(() => ({ ok: false, reason: 'error' })); if (!r.ok && !['already', 'gone', 'many'].includes(r.reason)) { word(tr('drawFailed')); return; }
      if (at === turn) gone(d); flash(tr(r.reason === 'many' ? 'drawReportMany' : 'drawReported'));
    }

    // ==================== looking ====================
    let view = null, inBook = false;
    function theView() { if (!view && H.drawView && H.drawView.create) view = guard(() => H.drawView.create({ mount, sound, say, reduced })); return view; }
    function acts(d) {
      const shut = (own && own.r.blocked) || d.hidden;            // it may not be seen by others just now
      const act = (key, picture, text, run, more) => ({ key, icon: picture, label: tr(text), ...more, run: async () => { await once(run); return inBook && own ? own.r : null; } });
      // (A flower and a report for somebody else's are its own; of reporting a guest would not hear there.)
      if (!d.mine) return me.id ? [] : [act('report', 'help', 'drawReport', async () => { allowed('drawReport', d.id); }, { soft: true })];
      if (d.draft) return [act('goon', 'pencil', 'drawGoOn', () => open(), { main: true }), act('drop', 'close', 'drawRemoveAct', () => dropAsked(), { soft: true })];
      const out = []; if (ateliers) { if (d.hung) { if (den && den.mine && R().spots) out.push(act('move', 'move', 'drawMove', () => move(d)), act('size', 'fit', 'drawSize', () => resize(d))); out.push(act('unhang', 'home', 'drawUnhang', () => unhang(d))); } else if (!shut) out.push(act('hang', 'home', 'drawHang', () => hang(d))); }
      if (d.slot != null || (gallery() && !shut)) out.push(d.slot != null ? act('withdraw', 'gallery', 'drawWithdraw', () => withdraw(d)) : act('exhibit', 'gallery', 'drawShow', () => exhibit(d)));
      if (!d.hidden) out.push(act('goon', 'pencil', 'drawCopy', () => open({ from: d }))); out.push(act('remove', 'close', 'drawRemoveAct', () => remove(d), { soft: true })); return out;
    }
    async function dropAsked() { if (await choose({ title: tr('drawRemove'), text: tr('drawRemoveSureText'), pic: own && own.r.draft ? await Promise.resolve(ink.paint(own.r.draft.ink, 320, {})).catch(() => null) : null, list: [{ id: 'no', text: tr('drawRemoveNo'), main: true }, { id: 'yes', icon: 'close', text: tr('drawRemoveYes') }] }) === 'yes' && await drop()) word(tr('drawRemoved')); }
    // One thing at a time: what is pressed asks the database.
    let busy = false;
    async function once(f) { if (busy) return; busy = true; try { await f(); } catch (e) { console.error('hall draw error:', e); flash(tr('drawFailed')); } finally { busy = false; } }
    function look(d) {
      if (!d || !ready() || h.anyOpen() || !theView()) return; inBook = false; h.cover();
      view.open(d, { list: list.slice().sort((a, b) => (a.slot || 0) - (b.slot || 0)), acts, onGone: off, onSignIn: (what, q = view.debug && view.debug.now && view.debug.now.d) => allowed('drawFlower', (q || d).id), onClose: () => { unarm(); h.uncover(); } });
      if (view.isOpen) arm(view);
    }
    async function book() {
      if (opening || h.anyOpen()) return; if (!ready()) { busy1(); return; } if (!allowed('draw', 'book')) return; if (!theView()) { open(); return; }
      if (!m.led && actors.stop) actors.stop(); const by = me.id, at = turn, walked = steps(), gone = () => me.id !== by || at !== turn || !ready() || h.anyOpen() || walked(); let told = false;
      const slow = setTimeout(() => { if (gone()) return; told = true; say(tr('drawOpeningBook'), 6); }, 400), r = await mine(true); clearTimeout(slow); if (gone()) { if (told && at === turn) say('', 0); return; }
      if (!r) { sorry(trouble); return; }
      // What is newer in this browser belongs to it as well.
      const local = await D().draft(); if (gone() || !own) return; if (local && local.kept) { keptOther(); await mine(true); if (gone() || !own) return; }
      if (!local || !local.strokes.length) own.r = { ...own.r, draft: null }; else if (local.from === 'here') try { const w = await ink.write(local.strokes); if (own) own.r = { ...own.r, draft: { ink: w.ink, at: local.at } }; } catch (e) { /* it is opened from here all the same */ }
      if (gone() || !own) return; h.cover(); inBook = true;
      guard(() => view.book({ mine: own ? own.r : { ok: true, draft: null, drawings: [] }, acts, onNew: () => open({ fresh: true }), onClose: () => { inBook = false; unarm(); h.uncover(); } })); if (view.isOpen) arm(view); else h.uncover();
    }

    // ==================== the card ====================
    // Over the large view or the book it is a step of Back of its own.
    const card = { el: null, open: false, answer: null, timer: 0, step: null };
    function choose({ title, text = '', note = [], pic = null, list: all }) {
      if (card.open) closeCard(null); if (!card.el) buildCard(); clearTimeout(card.timer); card.title.textContent = title; card.body.replaceChildren();
      if (pic) { const f = make('div'); f.style.cssText = 'box-sizing:border-box;padding:9px;border-radius:14px;background:#fffdf7;box-shadow:0 4px 0 #ead5b0;line-height:0;'; pic.style.cssText = 'display:block;width:clamp(96px,min(46vw,24vh),190px);height:auto;border-radius:6px;'; pic.setAttribute('aria-hidden', 'true'); f.append(pic); card.body.append(f); }
      if (text) card.body.append(make('p', 'h-text', text)); for (const [i, t] of note) { const n = make('p', 'halllt-note'); n.append(icon(i), make('span', '', t)); card.body.append(n); }
      const box = make('div', 'hallp-ways'); box.style.width = '100%'; for (const k of all) { const b = button({ cls: `h-btn${k.main ? ' main' : ''}`, icon: k.icon, text: k.text }, () => { play('pop'); closeCard(k.id); }); b.dataset.way = k.id; if (k.note) b.lastElementChild.append(make('small', '', k.note)); box.append(b); } card.body.append(box);
      const { el, body } = card; if (h.anyOpen()) { const s = card.step = { left: false }; h.pushScreen(() => { s.left = true; closeCard(null); }); } else h.cover();
      card.open = true; el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); dialog(el, { onEscape: () => closeCard(null) }); play('pop', 0.7); return new Promise(r => { card.answer = r; });
    }
    function buildCard() {
      const el = card.el = make('section', 'hallp halllt'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'); card.title = make('h2'); card.body = make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; el.dataset.kind = 'write'; el.style.zIndex = 6; card.title.id = 'hallDrawTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', card.title.id);
      head.append(card.title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => closeCard(null))); sheet.append(head, card.body); el.append(sheet); mount.append(el);
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) closeCard(null); });
    }
    function closeCard(value) {
      if (!card.open) return; card.open = false; card.el.classList.remove('on'); endDialog(card.el); card.timer = setTimeout(() => { card.el.hidden = true; card.body.textContent = ''; }, still() ? 0 : FADE);
      const s = card.step; card.step = null; if (s) { if (!s.left) h.popScreen(); } else h.uncover(); const tell1 = card.answer; card.answer = null; if (tell1) tell1(value);
    }

    // ==================== walking up to it ====================
    let near = null, nearEasel = null, up = '';                  // near: { drawing, stand } the one I stand before
    const bs = {}; for (const [key, slot, picture, text, go] of [['draw', 'draw', 'palette', 'drawHere', () => open()], ['look', 'view', 'picture', 'drawLook', () => { if (near) look(near.drawing); }]]) { const b = bs[key] = button({ cls: 'h-btn', icon: picture, text: tr(text) }, h.sure(go)); b.dataset.slot = slot; b.hidden = true; h.row.append(b); }
    for (const [name, value] of [['--face', 'var(--h-pink)'], ['--lip', 'var(--h-pink-lip)'], ['order', '-1']]) bs.draw.style.setProperty(name, value);       // (what one has come to the easel for stands first)
    function sense() {
      nearEasel = den && den.mine ? guard(() => R().easelNear && R().easelNear(m.x, m.z)) || null : null; const n = (here || den) && list.length ? guard(() => R().near && R().near(m.x, m.z, m.yaw)) : null;
      near = n && n.drawing && list.some(d => d.id === n.drawing.id) ? n : null;
    }
    const wants = () => (nearEasel ? 'draw' : near && !m.seat ? 'look' : '');
    function offer(left) { up = left > 0 ? wants() : ''; for (const k in bs) h.hide(bs[k], k !== up); return up ? 1 : 0; }
    function walkTo(hit, then) {
      const at = turn, s = hit.stand, go = () => { if (at === turn && !h.anyOpen() && ready()) then(); }; if (s) { if (Math.hypot(m.x - s.x, m.z - s.z) < 0.25 && !m.walking && !m.seat) { m.face = s.yaw; go(); return; } const p = world.settle(s.x, s.z, H.BODY_R), moved = Math.hypot(p.x - s.x, p.z - s.z) > 0.1; h.walk({ x: p.x, z: p.z, yaw: moved ? H.util.heading(p.x, p.z, hit.x, hit.z) : s.yaw }, go); if (s.yaw != null && here) world.turnTo(s.yaw); return; }
      const d = Math.hypot(m.x - hit.x, m.z - hit.z) || 1, k = Math.min(1, 1.15 / d), to = world.settle(hit.x + (m.x - hit.x) * k, hit.z + (m.z - hit.z) * k, H.BODY_R); h.walk({ x: to.x, z: to.z, yaw: H.util.heading(to.x, to.z, hit.x, hit.z) }, go);
    }
    function tap(hit) {
      if (hit.kind === 'easel' && den && den.mine) { if (nearEasel && !m.walking) open(); else walkTo(hit, () => open()); return true; }
      if (hit.kind !== 'drawing' || !hit.drawing) return false; const d = list.find(k => k.id === hit.drawing.id) || hit.drawing; if (near && near.drawing.id === d.id && !m.walking) look(d); else walkTo(hit, () => look(d)); return true;
    }
    function stepTo(d) {
      if (!here || !list.length || !R().standOf || h.moving() || h.anyOpen()) return; const all = list.slice().sort((a, b) => a.slot - b.slot), stand = k => guard(() => R().standOf(k.slot)); let i = near ? all.findIndex(k => k.id === near.drawing.id) : -1;
      if (i < 0) { let least = Infinity; all.forEach((k, j) => { const s = stand(k), off = s ? Math.hypot(s.x - m.x, s.z - m.z) : Infinity; if (off < least) { least = off; i = j; } }); if (d > 0) i--; }
      const to = stand(all[(i + d + all.length) % all.length]); if (to) { h.walk({ x: to.x, z: to.z, yaw: to.yaw }); world.turnTo(to.yaw); }
    }
    function hint() {
      if (nearEasel) return tr(own && own.r.draft ? 'drawHintEaselOld' : 'drawHintEasel'); if (!here && !near) return null; if (near) return tr('drawHintNear');
      return seen && !list.length ? tr(h.member() ? 'drawHintEmpty' : 'drawHintEmptyGuest') : tr('drawHintGallery');
    }
    // What the easel is for, in words, for as long as its button is there: the line below (hint) makes way for the buttons, so nobody ever read it. It lies under the
    // name of the room, where it is over neither my doll nor the easel. Whoever has drawn before reads it three more times and knows it then; who has just had the sheet open need not be told again on this visit.
    const TIPS = 'weavo.draw.tips', tip = { el: make('div', 'halldr-tip'), on: false, title: make('b'), text: make('span') }; tip.el.setAttribute('role', 'status'); tip.el.hidden = true; { const words = make('p'); words.append(tip.title, tip.text); tip.el.append(icon('palette'), words); } mount.append(tip.el);
    const tipsRead = () => { try { return Number(localStorage.getItem(TIPS)) || 0; } catch (e) { return tip.read || 0; } };
    function explain(now) {
      if (now === tip.on) return; if (now && tip.skip) return; const mine1 = own && own.by === me.id ? own.r : null, old = !!(mine1 && mine1.draft), been = old || !!(mine1 && mine1.drawings && mine1.drawings.length);
      if (now) {
        if (been) { const n = tipsRead(); if (n >= 3) { tip.skip = true; return; } tip.read = n + 1; try { localStorage.setItem(TIPS, String(n + 1)); } catch (e) { /* this visit, then */ } }
        let finger = true; try { finger = matchMedia('(pointer: coarse)').matches; } catch (e) { /* taken for a phone */ }
        tip.title.textContent = tr(old ? 'drawTipOld' : 'drawTip'); tip.text.textContent = tr(old ? 'drawTipOldText' : finger ? 'drawTipText' : 'drawTipTextMouse');
      }
      tip.on = now; tip.el.classList.toggle('on', now);
    }
    let since = 0;
    function update(dt) {
      if (!here && !den) return; since += dt; if (since < 0.12) return; since = 0; sense(); explain(!!nearEasel && up === 'draw' && !h.anyOpen() && ready());
      // The furniture has been moved about, or the walls apart: on it all anew.
      if (den && seen && world.atelier && (world.atelier !== land || den.state !== state)) { land = world.atelier; state = den.state; put(); if (den.mine) easel(); }
    }

    // ==================== signed in, or as somebody else ====================
    function another() { own = null; picture = null; tip.skip = false; explain(false); asking = null; ups.clear(); if (session && session.by !== me.id) shut(); if (view && view.isOpen) view.close(); if (card.open) closeCard(null); }
    async function resume(want) {
      if (want.kind === 'draw') { if (want.plot === 'book') book(); else open(); return; } for (let i = 0; i < 30 && !seen; i++) await pause(150); const d = list.find(k => String(k.id) === String(want.plot)); if (!d) return; if (want.kind === 'drawFlower') flower(d); else if (want.kind === 'drawReport') report(d);
    }

    return {
      withRooms, room: roomIn, before, enter, leave, update, another, refresh, heard, open: () => open(), book, wants, offer, tap, hint, step: stepTo, flower: () => flower(), look: () => { if (near) look(near.drawing); }, titleOf: d => tr('drawOf', { name: (d.by && d.by.name) || 'Weavo' }), gather, resume,
      get here() { return here; }, get gaze() { return here && near ? near.drawing : null; }, get list() { return list; },
      get isOpen() { return !!(pad && pad.isOpen) || !!(view && view.isOpen) || card.open; }, get covers() { return !!(pad && pad.isOpen) || !!(view && view.isOpen && view.covers); },
      close() { if (card.open) closeCard(null); if (pad && pad.isOpen) shut(); if (view && view.isOpen) view.close(); },
      get debug() { return { get own() { return own; }, get near() { return near; }, get easel() { return nearEasel; }, get session() { return session; }, get pad() { return pad; }, get view() { return view; }, choose, after, hang, exhibit, report, acts, sense }; },
    };
  }
})(window.Hall);
