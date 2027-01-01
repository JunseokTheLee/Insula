// Hall.drawView — a finished drawing large, with how it came about, a flower and a report; and my book of drawings (내 그림책).
// The agreement is js/hall-draw-plan.js. Needs i18n (tr), hall-core.js, hall-viewer.js (Hall.ui), hall-draw-plan.js, hall-draw-ink.js, and
// Hall.drawData when something has to be fetched or sent. Styles: css/hall-draw-view.css (.halldv, .halldb), the book on the menu's sheet (.hallp).
//
//   const view = Hall.drawView.create({ mount, sound, say, reduced })
//   view.open(drawing, { list, acts, onClose, onGone, onSignIn })
//        list: what ‹ › goes through, the drawing among them · acts: [{ key, icon, label, run }] or drawing -> [ … ]. run() may take its time; then
//        the buttons are asked for anew. { soft: true } for one that is to keep quiet (throwing away), { main: true } for the first one to press
//        onGone(drawing): reported by me. It is out of this list already; take it off the walls · onSignIn(what, drawing): a guest wants to leave a flower;
//        without it a line of words says so
//   view.book({ mine: Mine, acts(drawing) -> [ … ], onNew, onClose })      a draft is given to acts as { id: null, draft: true, ink, at, mine: true, by }
//   view.update(mine)     what is in my book now, after something has been done with it. An act may give back the new Mine instead
//   view.play()           starts the replay of what is open · view.back() -> true when Back was meant for something inside (the report, or a page of the book)
//   view.close() · view.isOpen
//
// Nothing here gets a layer of its own once it is open (CLAUDE.md §7, Android): the replay runs on the canvas that shows the picture, the report
// takes the place of the buttons, and what moves (the way it has come) is repainted, not lifted.
"use strict";
window.Hall = window.Hall || {};
(function (H) {
  const FADE = 220;                       // ms, as in the css
  const FULL = 1024, TINY = 256;          // dots: a drawing large, and in the book
  const LARGE = 3;                        // so many large ones are remembered
  const WHY = { sexual: 'drawWhySexual', hate: 'drawWhyHate', violence: 'drawWhyViolence', private: 'drawWhyPrivate', copied: 'drawWhyCopied', other: 'drawWhyOther' };

  function create({ mount, sound = null, say = () => {}, reduced = false } = {}) {
    const { make, icon, button } = H.ui, P = H.drawPlan, play = name => { if (sound) sound.play(name); }, calm = () => !!(typeof reduced === 'function' ? reduced() : reduced) || H.ui.still();
    const D = () => H.drawData || {}, nameOf = d => (d.by && d.by.name) || tr('anonymous');
    const dayOf = (at, long) => { const d = new Date(at || NaN); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(CURRENT_LANG === 'ko' ? 'ko-KR' : 'en-US', long ? { year: 'numeric', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' }); };
    const keyOf = d => (d.draft ? `draft ${d.at}` : String(d.id));

    // ==================== the pictures ====================
    const inks = new Map(), large = new Map(), small = new Map();        // ink by key · finished pictures, FULL · little ones, TINY
    const want = [];                                                    // little ones still to be made: { d, seen, done }
    let working = false, pause = false, little = new AbortController(); const SHARE = 150;      // pause: a replay runs, or a large one is being painted · SHARE: ms; a little one that takes longer lets the others go first, and a large one that is opened meanwhile
    const quietNow = () => !pause && !(now && !now.ready && !now.lost);
    // Strokes of several at once: whoever asks within the same moment goes along.
    let asked = null;
    function inkOf(d) {
      const k = keyOf(d); if (d.ink) return Promise.resolve(d.ink); if (inks.has(k)) return Promise.resolve(inks.get(k)); if (!D().ink) return Promise.resolve(null);
      if (!asked) { const ids = new Set(), own = asked = { ids, answer: new Promise(ok => setTimeout(async () => { asked = null; try { const m = await D().ink([...ids]); ok(m instanceof Map ? m : new Map()); } catch (e) { console.error('drawing ink error:', e); ok(new Map()); } }, 0)) }; own.answer.then(m => { for (const [id, ink] of m) { inks.set(String(id), ink); if (inks.size > 40) inks.delete(inks.keys().next().value); } }); }
      asked.ids.add(d.id); return asked.answer.then(m => m.get(d.id) || m.get(String(d.id)) || null);
    }
    async function kept(d) { if (small.has(keyOf(d))) return small.get(keyOf(d)); if (d.draft || !D().kept) return null; try { const c = await D().kept(d.id, TINY); if (c) small.set(keyOf(d), c); return c || null; } catch (e) { return null; } }
    function shrink(pic) { let c = pic; for (let n = pic.width; n > TINY; ) { n = Math.max(TINY, n >> 1); const s = H.util.canvas(n, n), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n, n); c = s; } return c; }
    function remember(d, pic) { const c = shrink(pic); small.set(keyOf(d), c); if (small.size > 120) small.delete(small.keys().next().value); if (!d.draft && D().keep) Promise.resolve().then(() => D().keep(d.id, TINY, c)).catch(() => {}); return c; }
    // One little picture after the other, those on the screen first, and none while a replay runs. Their strokes are asked for together.
    async function work() {
      if (working || !quietNow()) return; working = true; const signal = little.signal;
      try { for (let i; quietNow() && !signal.aborted && (i = want.findIndex(q => q.seen())) >= 0;) { const q = want.splice(i, 1)[0]; let c = await kept(q.d); if (!c) { if (!q.d.ink && !inks.has(keyOf(q.d))) { const more = want.filter(k => k.seen()).slice(0, 11), has = await Promise.all(more.map(k => kept(k.d))); more.forEach((k, n) => { if (!has[n]) inkOf(k.d); }); } const ink = await inkOf(q.d), pic = ink && await H.drawInk.paint(ink, 512, { signal, budget: (q.turns = (q.turns || 0) + 1) > 80 ? 0 : SHARE }); if (signal.aborted) break; if (pic === H.drawInk.LATER) { want.push(q); continue; } if (pic) c = remember(q.d, pic); } q.done(c); } } catch (e) { console.error('drawing picture error:', e); } finally { working = false; if (signal.aborted && shelf) work(); }
    }

    // ==================== a drawing large ====================
    const el = make('section', 'halldv'), main = make('div', 'halldv-main'), leaf = make('div', 'halldv-leaf'), canvas = H.util.canvas(FULL, FULL), g = canvas.getContext('2d'), x = button({ cls: 'h-round halldv-x', icon: 'close', label: tr('hallClose') }, () => shut());
    const side = make('div', 'halldv-side'), who = make('div', 'halldv-who'), prev = button({ cls: 'h-round', icon: 'prev', label: tr('drawViewPrev') }, () => leafTo(-1)), next = button({ cls: 'h-round', icon: 'next', label: tr('drawViewNext') }, () => leafTo(1)), words = make('div', 'halldv-words'), name = make('h2'), when = make('p'), day = make('span'), nth = make('span', 'halldv-nth');
    const note = make('div', 'halldv-note'), bar = make('div', 'halldv-bar'), come = make('i'), film = make('div', 'halldv-film'), bPlay = button({ cls: 'h-btn main', icon: 'dv-play', text: '' }, () => toggle()), bSkip = button({ cls: 'h-btn', icon: 'dv-skip', text: tr('drawViewSkip') }, () => { if (now && now.film) { play('pop'); done(); } });
    const doing = make('div', 'halldv-doing'), told = make('p', 'halldv-told'), quiet = make('div', 'halldv-quiet'), bReport = button({ cls: 'h-btn soft small', icon: 'dv-flag', text: tr('drawViewReport') }, () => report(true));
    const form = make('div', 'halldv-report'), ask = make('h3', '', tr('drawViewReportAsk')), how = make('p', 'h-text', tr('drawViewReportHow')), whys = make('div', 'halldv-whys'), send = button({ cls: 'h-btn coral', text: tr('drawViewReportSend') }, () => tell()), stay = button({ cls: 'h-btn soft', text: tr('drawViewReportBack') }, () => report(false)), row = make('div', 'halldv-row');
    el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); name.id = 'halldvName'; el.setAttribute('aria-labelledby', name.id); told.setAttribute('role', 'status'); canvas.setAttribute('role', 'img'); bar.setAttribute('aria-hidden', 'true');
    ask.id = 'halldvAsk'; whys.setAttribute('role', 'radiogroup'); whys.setAttribute('aria-labelledby', ask.id);
    for (const w of P.WHYS) { const b = button({ cls: 'h-tab', text: tr(WHY[w] || WHY.other) }, () => pick(w)); b.dataset.why = w; b.setAttribute('role', 'radio'); whys.append(b); }
    bar.append(come); leaf.append(canvas, bar); when.append(day, nth); words.append(name, when); who.append(prev, words, next); film.append(bPlay, bSkip); quiet.append(bReport); row.append(stay, send); form.append(ask, how, whys, row);
    side.append(who, note, film, doing, form, told, quiet); main.append(leaf, side); el.append(main, x); mount.append(el);

    // now: what is open large: { d, list, acts, done, film, strokes, stop, busy, why, ready } · shelf: the book, when that is open
    let now = null, shelf = null, hideTimer = 0, left = new Set();      // left: where I have left a flower since this page was opened
    const paper = () => { g.fillStyle = P.PAPER; g.fillRect(0, 0, FULL, FULL); };
    const at = () => now.list.findIndex(d => keyOf(d) === keyOf(now.d));

    function open(d, { list = null, acts = [], onClose = null, onGone = null, onSignIn = null } = {}) {
      if (now) shut(true); const all = (list || []).slice(); if (!all.some(k => keyOf(k) === keyOf(d))) all.unshift(d);
      clearTimeout(hideTimer); now = { d, list: all, acts, onClose, onGone, onSignIn, film: null, strokes: null, stop: null, busy: false, why: null, ready: false };
      page(); el.hidden = false; void el.offsetWidth; el.classList.add('on'); play('pop');
      H.ui.dialog(el, { onEscape: () => back(true), onKey: e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!step || !now) return false; if (now.why !== null) { const all = P.WHYS, i = all.indexOf(now.why); pick(all[(i + step + all.length) % all.length], true); return true; } leafTo(step); return true; } });
    }
    // One of them on the screen: its words at once, its picture from the book first (small, but there), then as it is.
    async function page() {
      const mine = now, d = mine.d; end(); if (mine.stop) mine.stop.abort(); const stop = mine.stop = new AbortController(); mine.strokes = null; mine.ready = mine.lost = false; mine.why = null; told.textContent = ''; el.scrollTop = main.scrollTop = 0;
      const i = at(), many = mine.list.length > 1, has = document.activeElement; prev.hidden = next.hidden = !many; prev.disabled = i <= 0; next.disabled = i >= mine.list.length - 1; if (has && has.disabled) el.focus({ preventScroll: true });
      name.textContent = d.draft ? tr('drawViewDraft') : nameOf(d); day.textContent = d.draft ? tr('drawViewSaved', { date: dayOf(d.at, true) }) : dayOf(d.at, true); nth.textContent = many ? `${i + 1} / ${mine.list.length}` : ''; nth.setAttribute('aria-label', many ? tr('drawViewNth', { n: i + 1, of: mine.list.length }) : ''); canvas.setAttribute('aria-label', d.draft ? tr('drawViewDraft') : tr('drawViewAlt', { name: nameOf(d) }));
      el.dataset.step = 'look'; el.dataset.wait = '1'; paper(); buttons();
      const gone = () => now !== mine || mine.d !== d || stop.signal.aborted, k = keyOf(d), draw = c => { g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, FULL, FULL); el.dataset.wait = ''; };
      let pic = large.get(k); if (!pic) { const c = await kept(d); if (gone()) return; if (c) draw(c); }
      try { if (!pic) { const ink = await inkOf(d); if (gone()) return; pic = ink ? await H.drawInk.paint(ink, FULL, { signal: stop.signal }) : null; if (gone()) return; } } catch (e) { console.error('drawing picture error:', e); } if (gone()) return;
      if (!pic) { el.dataset.wait = ''; told.textContent = tr(H.drawInk.can ? 'drawViewLost' : 'drawViewCannot'); mine.lost = true; buttons(); work(); return; }
      large.delete(k); large.set(k, pic); if (large.size > LARGE) large.delete(large.keys().next().value); if (!small.has(k)) remember(d, pic); mine.lost = false; mine.ready = true; draw(pic); buttons(); work(); if (mine.wants) { mine.wants = false; toggle(); }
      const after = mine.list[at() + 1]; if (after) inkOf(after);        // (the next one is there when it is wanted)
    }

    // ---------- what one can do with it ----------
    const actsOf = (acts, d) => { try { return (typeof acts === 'function' ? acts(d) : acts) || []; } catch (e) { console.error('drawing acts error:', e); return []; } };
    function act(a, work) { const b = button({ cls: `h-btn${a.main ? ' main' : a.soft ? ' soft' : ''}`, icon: a.icon || null, text: a.label }, work); b.dataset.key = a.key; return b; }
    function buttons() {
      const mine = now, d = mine.d, held = doing.contains(document.activeElement) ? document.activeElement.dataset.key : null, lines = [], f = mine.film, guest = typeof me === 'undefined' || !me.id;
      if (d.hidden) lines.push(['eye', tr(d.stays ? 'drawViewStays' : 'drawViewHidden')]); if (d.slot) lines.push(['gallery', tr('drawViewShown')]); if (d.hung && d.mine) lines.push(['home', tr('drawViewHung')]); if (d.mine && d.flowers > 0) lines.push(['flower', tr('drawViewFlowers', { n: d.flowers })]);
      note.textContent = ''; note.hidden = !lines.length; for (const [i, t] of lines) { const p = make('p'); p.append(icon(i), make('span', '', t)); note.append(p); }
      // (Somebody who wants less motion gets the picture, and no button that does nothing.)
      film.hidden = bar.hidden = calm() || !mine.ready; bar.dataset.on = f ? '1' : ''; bSkip.hidden = !f; const on = f && f.on; bPlay.firstChild.className = `hi hi-dv-${on ? 'pause' : 'play'}`; bPlay.lastChild.textContent = tr(on ? 'drawViewPause' : f ? 'drawViewGo' : mine.seen ? 'drawViewAgain' : 'drawViewPlay');
      doing.textContent = ''; if (mine.lost && H.drawInk.can) doing.append(act({ key: 'again', label: tr('drawViewRetry') }, () => { inks.delete(keyOf(d)); page(); }));
      if (!d.mine && !d.draft && mine.ready) { const has = left.has(d.id), b = act({ key: 'flower', icon: 'flower', label: tr(has ? 'drawViewFlowered' : 'drawViewFlower') }, () => flower()); b.classList.add('pink'); b.disabled = has; doing.append(b); }
      for (const a of actsOf(mine.acts, d)) doing.append(act(a, () => run(a)));
      doing.hidden = !doing.childElementCount; quiet.hidden = guest || d.mine || !!d.draft || !mine.ready || !D().report; if (held !== null) { const b = doing.querySelector(`[data-key="${CSS.escape(held)}"]:not(:disabled)`); if (b) b.focus({ preventScroll: true }); else el.focus({ preventScroll: true }); }
    }
    // One thing at a time, for the drawing it was pressed for.
    async function busy(work) {
      const mine = now, d = mine && mine.d; if (!mine || mine.busy) return; mine.busy = true; side.classList.add('busy'); told.textContent = '';
      try { await work(d, mine, line => { if (now === mine && mine.d === d) told.textContent = line; else say(line, 5); }); } catch (e) { console.error('drawing error:', e); } finally { mine.busy = false; side.classList.remove('busy'); if (now === mine && mine.d === d && mine.why === null) buttons(); }
    }
    const run = a => busy(async () => { const r = await a.run(); if (r && Array.isArray(r.drawings)) update(r); });
    const flower = () => busy(async (d, mine, line) => {
      if ((typeof me === 'undefined' || !me.id) && mine.onSignIn) { mine.onSignIn('flower', d); return; }
      const r = D().flower ? await D().flower(d.id) : { ok: false, reason: 'error' }; if (r.ok || r.reason === 'already') left.add(d.id); if (r.ok) play('flower');
      if ((r.reason === 'signin' || r.reason === 'name') && mine.onSignIn) { mine.onSignIn('flower', d); return; }
      line(tr(r.ok ? 'drawViewFlowerSaid' : r.reason === 'already' ? 'drawViewFlowerAlready' : r.reason === 'signin' || r.reason === 'name' ? 'drawViewFlowerSignin' : r.reason === 'gone' ? 'drawViewGone' : 'drawViewFlowerFailed', { name: nameOf(d) }));
    });

    // ---------- how it came about ----------
    function end() { if (!now || !now.film) return; now.film.stop(); now.film = null; pause = false; work(); }
    async function toggle() {
      const mine = now; if (!mine || calm()) return; if (!mine.ready) { mine.wants = true; return; } const f = mine.film; if (f) { if (f.on) f.pause(); else f.go(); play('pop'); buttons(); return; }
      if (mine.opening) return; mine.opening = true; const d = mine.d; if (!mine.strokes) { const ink = await inkOf(d), list = ink && await H.drawInk.read(ink); if (now !== mine || mine.d !== d) { mine.opening = false; return; } mine.strokes = list; } mine.opening = false; if (!mine.strokes || mine.film || mine.why !== null) return;
      play('pop'); pause = true; told.textContent = ''; way(0);
      mine.film = H.drawInk.play(canvas, mine.strokes, { onPart: way, onEnd: () => { if (now === mine && mine.d === d) done(); } }); buttons();
    }
    // At its end, or skipped: the finished picture is there already, and need not be painted again.
    function done() { const mine = now; if (!mine.film) return; mine.film.stop(); mine.film = null; mine.seen = true; pause = false; const pic = large.get(keyOf(mine.d)); if (pic) g.drawImage(pic, 0, 0, FULL, FULL); buttons(); work(); }
    function way(f) { come.style.transform = `translateX(${(f * 100 - 100).toFixed(2)}%)`; }

    // ---------- something is wrong with it ----------
    function report(on) {
      const mine = now; if (!mine || mine.busy) return; play('pop'); told.textContent = '';
      if (on) { if (mine.film) { end(); const pic = large.get(keyOf(mine.d)); if (pic) g.drawImage(pic, 0, 0, FULL, FULL); } mine.why = ''; bar.dataset.on = ''; el.dataset.step = 'report'; pick(''); whys.firstChild.focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' }); } else { mine.why = null; el.dataset.step = 'look'; buttons(); (quiet.hidden ? el : bReport).focus({ preventScroll: true }); }
    }
    function pick(w, go) { if (!now) return; now.why = w; for (const b of whys.children) { const on = b.dataset.why === w; b.setAttribute('aria-checked', on); b.setAttribute('aria-pressed', on); b.tabIndex = on || (!w && b === whys.firstChild) ? 0 : -1; if (on && go) b.focus({ preventScroll: true }); } send.disabled = !w; }
    const tell = () => busy(async (d, mine, line) => {
      const why = mine.why; if (!why) return; const r = await D().report(d.id, why); if (!r.ok && r.reason !== 'already' && r.reason !== 'gone') { line(tr(r.reason === 'signin' || r.reason === 'name' ? 'drawViewReportSignin' : r.reason === 'many' ? 'drawViewReportMany' : 'drawViewReportFailed')); return; }
      // Whatever becomes of it, I do not have to look at it any longer.
      say(tr(r.ok ? 'drawViewReportDone' : r.reason === 'gone' ? 'drawViewGone' : 'drawViewReportAlready'), 6); for (const m of [inks, large, small]) m.delete(keyOf(d)); if (mine.onGone) mine.onGone(d); if (now !== mine) return;
      const i = mine.list.findIndex(k => keyOf(k) === keyOf(d)); mine.list.splice(i, 1); mine.why = null; if (!mine.list.length) { shut(); return; } mine.d = mine.list[Math.min(i, mine.list.length - 1)]; mine.seen = false; page(); el.focus({ preventScroll: true });
    });

    function leafTo(step) { if (!now || now.busy || now.why !== null) return; const d = now.list[at() + step]; if (!d) return; now.d = d; now.seen = false; play('step'); page(); }
    let sweep = null; const drop = () => { sweep = null; };
    leaf.addEventListener('pointerdown', e => { sweep = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; }); leaf.addEventListener('pointercancel', drop);
    leaf.addEventListener('pointerup', e => { const s = sweep; sweep = null; if (!s || (window.visualViewport && visualViewport.scale > 1.05)) return; const dx = e.clientX - s.x; if (Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - s.y)) leafTo(dx < 0 ? 1 : -1); });
    // keep: another one takes its place at once.
    function shut(keep) {
      if (!now) return; const was = now; end(); if (was.stop) was.stop.abort(); now = null; el.classList.remove('on'); H.ui.endDialog(el); clearTimeout(hideTimer);
      if (!keep) hideTimer = setTimeout(() => { if (!now) { el.hidden = true; } }, calm() ? 0 : FADE); if (shelf) fill(); if (was.onClose) was.onClose();
    }
    // Back, Escape and ✕ go one step: out of the report, out of the drawing, out of the book. hand: pressed here, so the last step is one, too.
    function back(hand) { if (now && now.why !== null) { report(false); return true; } if (now && shelf) { shut(); return true; } if (!hand) return false; if (now) shut(); else if (shelf) closeBook(); return true; }

    // ==================== my book ====================
    const bk = make('section', 'hallp halldb'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), top = make('div', 'halldb-top'), title = make('h2', '', tr('drawBook')), count = make('span', 'h-badge halldb-count'), body = make('div', 'hallp-body halldb-body'), line = make('p', 'h-text halldb-line'), grid = make('div', 'halldb-grid'), none = make('div', 'halldb-none'), bNew = button({ cls: 'h-btn main halldb-new', icon: 'pencil', text: tr('drawBookNew') }, () => { if (shelf && shelf.onNew) { play('pop'); shelf.onNew(); } }), foot = make('div', 'halldb-foot');
    bk.hidden = true; bk.tabIndex = -1; title.id = 'halldbTitle'; bk.setAttribute('role', 'dialog'); bk.setAttribute('aria-modal', 'true'); bk.setAttribute('aria-labelledby', title.id); grid.setAttribute('role', 'list'); none.append(icon('palette'), make('p', 'halldb-empty', tr('drawBookEmpty')), make('p', 'h-text', tr('drawBookHow')));
    top.append(title, count); head.append(top, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => closeBook())); body.append(line, grid, none); foot.append(bNew); sheet.append(head, body, foot); bk.append(sheet); mount.insertBefore(bk, el);
    const tiles = new Map(), watcher = typeof IntersectionObserver === 'function' ? new IntersectionObserver(list => { for (const { target, isIntersecting } of list) target.seen = isIntersecting; work(); }, { root: body, rootMargin: '200px 0px' }) : null; let bookTimer = 0;
    const draftOf = mine => (mine.draft && mine.draft.ink ? { id: null, draft: true, ink: mine.draft.ink, at: mine.draft.at, mine: true, by: typeof me === 'undefined' ? null : { id: me.id, name: me.username } } : null);
    const inBook = () => { const d = draftOf(shelf.mine); return (d ? [d] : []).concat(shelf.mine.drawings || []); };

    function book({ mine, acts = () => [], onNew = null, onClose = null }) {
      if (shelf) closeBook(true); clearTimeout(bookTimer); shelf = { mine, acts, onNew, onClose }; fill(); body.scrollTop = 0; bk.hidden = false; void bk.offsetWidth; bk.classList.add('on'); play('pop'); H.ui.dialog(bk, { onEscape: () => closeBook() });
    }
    function update(mine) {
      if (!shelf || !mine) return; shelf.mine = mine; fill(); if (!now) return;
      const list = inBook(), same = list.find(d => keyOf(d) === keyOf(now.d)); now.list = list; if (same) { now.d = same; if (now.why === null) buttons(); } else shut();
    }
    // (Images, not canvases: a hundred canvases would be a hundred layers.)
    function pasted(b, pic) { pic.toBlob(blob => { if (!blob || !b.isConnected) return; const url = URL.createObjectURL(blob); b.img.onload = () => { URL.revokeObjectURL(url); b.img.hidden = false; }; b.img.src = url; }, 'image/jpeg', 0.9); }
    function tile(d) {
      const k = keyOf(d); let b = tiles.get(k);
      if (!b) {
        b = make('button', 'halldb-tile'); b.type = 'button'; b.setAttribute('role', 'listitem'); const pane = make('span', 'halldb-pane'), img = b.img = make('img'), cap = make('span', 'halldb-cap'), marks = make('span', 'halldb-marks'); img.alt = ''; img.hidden = true; img.draggable = false; pane.append(img); b.append(pane, cap, marks); b.cap = cap; b.marks = marks; b.seen = !watcher; tiles.set(k, b); if (watcher) watcher.observe(b);
        want.push({ d, seen: () => b.seen && !!shelf, done: pic => { if (pic) pasted(b, pic); else b.dataset.lost = '1'; } });
      }
      b.onclick = () => { if (shelf) open(d, { list: inBook(), acts: q => shelf ? shelf.acts(q) : [] }); };
      const marks = d.draft ? ['pencil'] : [d.hidden && 'eye', d.hung && 'home', d.slot && 'gallery'].filter(Boolean); b.cap.textContent = d.draft ? tr('drawViewDraft') : dayOf(d.at); b.marks.textContent = ''; for (const m of marks) b.marks.append(icon(m)); b.dataset.draft = d.draft ? '1' : '';
      b.setAttribute('aria-label', [d.draft ? tr('drawViewDraft') : tr('drawBookOne', { date: dayOf(d.at, true) }), d.hidden && tr(d.stays ? 'drawViewStays' : 'drawViewHidden'), d.hung && tr('drawViewHung'), d.slot && tr('drawViewShown')].filter(Boolean).join(', ')); return b;
    }
    function fill() {
      const { mine } = shelf, list = inBook(), held = document.activeElement, n = (mine.drawings || []).length; for (const [k, b] of tiles) if (!list.some(d => keyOf(d) === k)) { if (watcher) watcher.unobserve(b); tiles.delete(k); b.remove(); const i = want.findIndex(q => keyOf(q.d) === k); if (i >= 0) want.splice(i, 1); }
      list.forEach((d, i) => { const b = tile(d); if (grid.children[i] !== b) grid.insertBefore(b, grid.children[i] || null); }); grid.hidden = !list.length; none.hidden = !!list.length; bNew.hidden = !shelf.onNew;
      const keep = mine.keep || 0; count.hidden = !n; count.textContent = keep ? `${n} / ${keep}` : n; count.setAttribute('aria-label', tr('drawBookCount', { n, of: keep || n })); line.textContent = keep && n >= keep ? tr('drawBookFull') : mine.show && mine.showing ? tr('drawBookShowing', { n: mine.showing, of: mine.show }) : ''; line.hidden = !line.textContent;
      if (held && !held.isConnected) bk.focus({ preventScroll: true }); work();
    }
    function closeBook(keep) {
      if (!shelf) return; const was = shelf; shelf = null; want.length = 0; little.abort(); little = new AbortController(); if (now) shut(); bk.classList.remove('on'); H.ui.endDialog(bk); clearTimeout(bookTimer);
      const clear = () => { if (shelf) return; bk.hidden = true; for (const b of tiles.values()) if (watcher) watcher.unobserve(b); tiles.clear(); grid.textContent = ''; }; if (keep) { for (const b of tiles.values()) if (watcher) watcher.unobserve(b); tiles.clear(); grid.textContent = ''; } else bookTimer = setTimeout(clear, calm() ? 0 : FADE); if (was.onClose) was.onClose();
    }
    // A press beside the sheet closes it: begun and ended there, and no drag.
    let pressed = null; bk.addEventListener('pointerdown', e => { pressed = e.target === bk ? e : null; }); bk.addEventListener('click', e => { if (pressed && e.target === bk && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) closeBook(); });

    return {
      open, book, update, back: () => back(false), play() { if (now && !now.film) toggle(); }, close() { if (shelf) closeBook(); else shut(); }, get isOpen() { return !!(now || shelf); },
      get covers() { return !!now; },      // the whole screen is hidden behind a drawing: nothing behind it need be drawn (the book leaves a part of it free)
      debug: { el, bk, canvas, get now() { return now; }, get shelf() { return shelf; } },
    };
  }

  H.drawView = { create };
})(window.Hall);
