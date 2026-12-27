// Hall.photoBook — my album (내 사진첩, 2026-12-27): the photos of myself I have
// taken, and those others have handed to me. Small polaroids side by side; one
// of them pressed is shown large, and can be hung on a wall, handed over or
// thrown away, or saved as a picture. The agreement is js/hall-photo-plan.js. Needs i18n, common.js
// (confirmDialog), hall-core.js, hall-photo-plan.js, hall-photo-data.js,
// hall-atelier-still.js, hall-viewer.js (Hall.ui); Hall.backdrop and SaveImage (js/save-image.js), when they are there.
// Styles: css/hall-photo-book.css (.hallpb), on top of the menu's sheet (.hallp,
// css/hall-panels.css). Used by js/hall.js and js/hall-gift.js.
//
//   const book = Hall.photoBook.create({ THREE, world, mount, sound, say, cover, uncover, target, give, wall, walls, hung })
//       target() → { id, name, atelier } | null   whom I could hand one to now: somebody beside me, or (atelier) whoever's atelier this is, at the box there
//       give(photo, target) → Promise { ok, reason }   asks the database; what the hall shows then is its business
//       wall() → { id, name, mine } | null        whose atelier I am in
//       walls() → bool                            photos can be hung in ateliers at all
//       hung(photo, owner)                        it hangs there now
//   book.open(id)            the album; with id, that photo large
//   book.choose()            → Promise<Photo | null>: one of myself, to hand over. Over whatever else is open
//   book.took(photo)         I have just taken this one · book.came() others have given me some: what I know is out of date
//   book.small(photo)        a little polaroid of it for a card (js/hall-gift.js): an element whose picture comes by itself
//   book.update(dt)          every frame, also while it is closed: pictures are drawn one at a time
//   book.some                I am known to have a photo of myself
//   book.isOpen · book.close()
//
// THE PICTURES. Each is drawn from its scene (Hall.atelierStill), only when it can be seen, one after the other, once: Hall.backdrop.kept
// remembers them in this browser (by 'a' and the photo's id: those on a wall have numbers of their own). What cannot be drawn is an empty polaroid.
// SAVING ONE (2026-12-27, asked for). Safari opens its share sheet only for a press that is fresh: so the paper to be saved is made as soon as a
// large one has been looked at for a moment, drawn anew at 1080, and is at hand when the button is pressed. One at a time is kept.
// Every canvas is on the page before anything is on it, and is painted where it is: no new layers while one leafs (CLAUDE.md §7, Android).
"use strict";
(function (H) {
  const { make, icon, button } = H.ui;
  H.photoBook = { create, model };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const SIZE = 640, TINY = 260;     // px: a photo as it is drawn, and in the overview
  const FINE = 1080, LOOKED = 500;  // px: as it is saved; ms one is looked at before that is drawn
  const STALE = 60000;              // ms after which it is asked again what is in it
  const REST = 8;                   // seconds what draws them is kept after the last one
  const LARGE = 6;                  // so many large ones are remembered here
  const HANG = { __proto__: null, signin: 'photoFailed', off: 'photoWallOff', today: 'atelierPhotoToday', full: 'atelierPhotoFull', closed: 'atelierPhotoClosed', up: 'photoUp', error: 'photoFailed' };
  const GIVE = { __proto__: null, off: 'hallPresentOff', closed: 'atelierGiftClosed', has: 'photoHas', many: 'photoMany', full: 'photoTheirsFull', away: 'hallPresentAway', error: 'photoGiveFailed' };

  // A photo as something to hold: what flies from one's hands into the other's (js/hall-actors.js), and into a box (js/hall-giftbox.js).
  function model(THREE) {
    const s = H.sculpt(THREE); s.box(0, 0.15, 0, 0.25, 0.3, 0.014, 0xfffcf4); s.box(0, 0.172, 0.0085, 0.205, 0.205, 0.004, 0xbfe0e6); s.box(0, 0.092, 0.0105, 0.205, 0.045, 0.004, 0xffd9a8);
    s.ball(0, 0.15, 0.012, 0.042, 0.058, 0.006, 0xffb9a4); return s.mesh();
  }

  function create({ THREE, world, mount, sound, say, cover = () => {}, uncover = () => {}, target = () => null, give = null, wall = () => null, walls = () => true, hung = () => {} }) {
    const D = H.photoData, P = H.photoPlan, calm = () => H.ui.still();
    const el = make('section', 'hallp hallpb'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2'), count = make('span', 'h-badge hallpb-count'), body = make('div', 'hallp-body hallpb-body');
    const back = button({ cls: 'h-round', icon: 'back', label: tr('photoBookBack') }, () => overview());
    const note = make('p', 'h-text hallpb-note'), grid = make('div', 'hallpb-grid'), more = button({ cls: 'h-btn hallpb-more', text: tr('photoBookMore') }, () => next()), none = make('div', 'hallpb-none'), empty = make('p', 'hallpb-empty'), how = make('p', 'h-text');
    const one = make('div', 'hallpb-one'), stand = make('div', 'hallpb-stand'), prev = button({ cls: 'h-round', icon: 'prev', label: tr('atelierPhotoPrev') }, () => leaf(-1)), after = button({ cls: 'h-round', icon: 'next', label: tr('atelierPhotoNext') }, () => leaf(1)), view = polaroid(SIZE), words = make('div', 'hallpb-words'), told = make('p', 'hallpb-told');
    const foot = make('div', 'hallpb-foot'), bHang = button({ cls: 'h-btn main', icon: 'home', text: tr('atelierPhotoHang') }, () => hang(me.id)), bHere = button({ cls: 'h-btn', icon: 'heart', text: tr('photoHangHere') }, () => { const w = wall(); if (w && !w.mine) hang(w.id); }), bGive = button({ cls: 'h-btn', icon: 'gift', text: tr('photoGive') }, () => handOver()), bSave = button({ cls: 'h-btn hallpb-save', icon: 'save', text: tr('photoSave') }, () => save()), bDrop = button({ cls: 'h-btn soft', text: tr('photoDrop') }, () => drop());
    el.hidden = true; el.tabIndex = -1; title.id = 'hallpbTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallpbTitle'); empty.setAttribute('role', 'status'); told.setAttribute('role', 'status'); grid.setAttribute('role', 'list');
    const top = make('div', 'hallpb-top'); top.append(title, count); head.append(back, top, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); none.append(icon('camera'), empty, how); stand.append(prev, view.el, after); one.append(stand, words, told); body.append(note, grid, more, none, one);
    foot.append(bHang, bHere, bGive, bSave, bDrop); sheet.append(head, body, foot); el.append(sheet); mount.append(el);

    let photos = [], all = 0, last = 0, rest = false, read = 0, by = null, reading = null, lost = false;      // what I know: newest first; all: how many there are; last: where to go on; rest: there are more; by: whose
    let now = null, hideTimer = 0;  // what is open: { pick: answer | null, id: the one shown large | null, top, busy }
    const book = { open, choose, took, came() { read = 0; }, small, update, close: () => close(), get isOpen() { return !!now; }, get some() { return by === me.id && photos.some(p => p.mine); }, debug: { get photos() { return photos; }, get now() { return now; }, get queue() { return queue; }, get still() { return still; } } };

    // ================= a polaroid on the page =================
    // One canvas for as long as it is there, painted over.
    function polaroid(size) {
      const c = make('figure', 'hallpb-card'), pane = make('div', 'hallpb-pane'), cap = make('figcaption', 'hallpb-cap'), who = make('strong'), when = make('span'), pic = H.util.canvas(size, size), g = pic.getContext('2d');
      pic.setAttribute('role', 'img'); pane.append(pic); cap.append(who, when); c.append(pane, cap);
      return { el: c, pane, set(name, at) { who.textContent = name; when.textContent = at; }, show(from) { g.clearRect(0, 0, size, size); g.imageSmoothingQuality = 'high'; if (from) g.drawImage(from, 0, 0, size, size); }, name(text) { pic.setAttribute('aria-label', text); } };
    }
    const nameOf = who => (who && who.name) || tr('anonymous');
    const dayOf = (at, long) => { const d = new Date(at || NaN); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(CURRENT_LANG === 'ko' ? 'ko-KR' : 'en-US', long ? { year: 'numeric', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' }); };

    // ================= the pictures, one after the other =================
    const queue = [], large = new Map(), blank = new Set(), there = new Set();       // queue: { photo, ends, seen: () => bool }; large: keyOf → canvas; blank: cannot be drawn; there: 'id owner', hung in that one's atelier just now
    let still = null, job = null, idle = 0, paper = null;         // paper: { id, sheet: canvas | null, coming: Promise<canvas | null>, asked }, what would be saved
    const kept = () => H.backdrop && H.backdrop.kept ? H.backdrop : null, keyOf = p => (H.atelierStill && H.atelierStill.keyOf ? H.atelierStill.keyOf('a', p) : `a${p.id}`);
    // fine: at the size it is saved in, never remembered.
    function pictureOf(photo, { first = false, seen = null, fine = false } = {}) {
      if (!fine && large.has(keyOf(photo))) { const k = keyOf(photo), c = large.get(k); large.delete(k); large.set(k, c); return Promise.resolve(c); }
      if (blank.has(photo.id)) return Promise.resolve(null);
      return new Promise(end => {
        const is = q => q.photo.id === photo.id && q.fine === fine, same = queue.find(is) || (job && is(job) ? job : null);
        if (same) { same.ends.push(end); if (seen) same.seen.push(seen); if (first && same !== job) { queue.splice(queue.indexOf(same), 1); queue.unshift(same); } return; }
        queue[first ? 'unshift' : 'push']({ photo, fine, ends: [end], seen: [seen || (() => true)] });
      });
    }
    async function draw(q) {
      job = q; let c = null; const p = q.photo;
      try {
        const K = q.fine ? null : kept(); if (K) c = await K.kept(keyOf(p));
        if (!c && H.atelierStill) {
          if (!still) still = H.atelierStill.wall({ THREE, renderer: world.renderer, cells: 1, small: 16 });
          const s = still; c = await s.big({ id: keyOf(p), scene: p.scene }, q.fine ? FINE : SIZE); if (c && K) K.keep(keyOf(p), c);
          // (No picture while the graphics are away is no reason to give it up.)
          if (!c && !q.fine && still === s && !world.renderer.getContext().isContextLost()) blank.add(p.id);
        }
        if (c && !q.fine) { large.set(keyOf(p), c); if (large.size > LARGE) large.delete(large.keys().next().value); }
      } catch (e) { console.error('photo album picture error:', e); }
      job = null; idle = 0; for (const end of q.ends) end(c);
    }
    function update(dt) {
      if (!job && queue.length) { const i = queue.findIndex(q => q.seen.some(f => f())); if (i >= 0) draw(queue.splice(i, 1)[0]); }
      if (still) { still.tick(dt); if (!job && (idle += dt) > REST) { still.dispose(); still = null; } }
      if (now && now.id && (now.wait = (now.wait || 0) + dt) > 0.7) { now.wait = 0; offers(); }        // whoever was beside me may have walked on
    }
    // For a card of js/hall-gift.js.
    function small(photo) {
      const s = make('span', 'hallpb-mini'), c = H.util.canvas(TINY, TINY); s.setAttribute('aria-hidden', 'true'); s.append(c);
      pictureOf(photo, { first: true }).then(pic => { if (pic) c.getContext('2d').drawImage(pic, 0, 0, TINY, TINY); }); return s;
    }

    // ================= what is in it =================
    async function fetch(before = null) {
      const id = me.id, r = await D.mine(before); if (id !== me.id) return false; if (!r.ok) { lost = true; return false; }
      if (!before) photos = []; const have = new Set(photos.map(p => p.id)); photos = photos.concat(r.photos.filter(p => !have.has(p.id)));
      by = id; all = r.count; last = r.next; rest = r.more && !!r.next; lost = false; if (!before) read = performance.now(); return true;
    }
    function load(on = false) { if (!reading) reading = fetch(on ? last : null).finally(() => { reading = null; }); return reading; }
    function took(photo) {
      if (!photo) return; if (by !== me.id) { read = 0; return; }
      if (!photos.some(p => p.id === photo.id)) { photos.unshift(photo); all++; } if (now && !now.id) fill();
    }
    const shown = () => (now && now.pick ? photos.filter(p => p.mine) : photos);

    // ================= opening and closing =================
    async function open(id = null, pick = null) {
      if (now) { if (!pick) return; close(); }
      const mine = now = { pick, id: null, top: 0, busy: false, wait: 0 }; clearTimeout(hideTimer); if (by !== me.id) { photos = []; all = last = read = 0; rest = false; by = null; }
      lost = false; blank.clear(); title.textContent = tr(pick ? 'photoBookPick' : 'photoBook'); el.dataset.pick = pick ? '1' : ''; tiles.clear(); grid.textContent = ''; overview(true); el.hidden = false; void el.offsetWidth; el.classList.add('on'); sound.play('pop'); cover();
      H.ui.dialog(el, { onEscape: () => { if (now && now.id) overview(); else close(); }, onKey: e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!step || !now || !now.id) return false; leaf(step); return true; } });
      if (id && photos.some(p => p.id === id)) large1(id);
      if (reading) await reading; if (now !== mine) return;
      if (!read || performance.now() - read > STALE) { await load(); if (now !== mine) return; }
      // To hand one over there has to be one of myself: they may be further back.
      while (pick && rest && !lost && !shown().length) { await load(true); if (now !== mine) return; }
      if (id && !mine.id && photos.some(p => p.id === id)) { large1(id); return; }
      if (mine.id && !photos.some(p => p.id === mine.id)) mine.id = null;
      if (mine.id) page(); else fill();
    }
    function choose() { return new Promise(answer => { open(null, answer); }); }
    function close(value = null) {
      if (!now) return; const { pick } = now; now = null; el.classList.remove('on'); H.ui.endDialog(el); watcher.disconnect(); queue.splice(0).forEach(q => { for (const end of q.ends) end(null); });
      hideTimer = setTimeout(() => { if (now) return; el.hidden = true; grid.textContent = ''; tiles.clear(); view.show(null); }, calm() ? 0 : FADE);
      paper = null; uncover(); if (pick) pick(value);
    }
    // A press beside the sheet closes it: begun and ended there, and no drag.
    let pressed = null, sweep = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    // A sweep of the finger leafs, too.
    stand.addEventListener('pointerdown', e => { sweep = { x: e.clientX, y: e.clientY }; });
    stand.addEventListener('pointerup', e => { const s = sweep; sweep = null; if (s && Math.abs(e.clientX - s.x) > 44 && Math.abs(e.clientX - s.x) > 1.6 * Math.abs(e.clientY - s.y)) leaf(e.clientX < s.x ? 1 : -1); });

    // ================= side by side =================
    const tiles = new Map();         // photo id → its button
    const watcher = new IntersectionObserver(list => { for (const { target: t, isIntersecting: on } of list) { if (t === more) { if (on && !lost) next(); } else t.seen = on; } }, { root: body, rootMargin: '160px 0px' });
    function tile(p) {
      const has = tiles.get(p.id); if (has) { has.dress(p); return has; }
      const b = make('button', 'hallpb-tile'), card = polaroid(TINY), badge = make('span', 'hallpb-mark'); b.type = 'button'; b.append(card.el, badge); b.seen = false; b.setAttribute('role', 'listitem');
      // Who has given it is what one looks for on those of others, the day on one's own.
      b.dress = k => { card.set(k.mine ? dayOf(k.at) : nameOf(k.by), k.mine ? '' : dayOf(k.at)); badge.textContent = ''; badge.hidden = !(k.hung || !k.mine); if (!badge.hidden) badge.append(icon(k.hung ? 'home' : 'gift')); b.setAttribute('aria-label', [tr('atelierPhotoAlt', { name: nameOf(k.by) }), dayOf(k.at, true), k.hung && tr('photoHung')].filter(Boolean).join(', ')); };
      b.onclick = () => { if (!now) return; sound.play('pop'); if (now.pick) { close(photos.find(k => k.id === p.id) || p); return; } large1(p.id); };
      b.dress(p); tiles.set(p.id, b); watcher.observe(b);
      pictureOf(p, { seen: () => b.seen && !!now && !now.id }).then(pic => { if (pic && tiles.get(p.id) === b) card.show(pic); }); return b;
    }
    function fill() {
      const list = shown(), held = document.activeElement; el.dataset.step = 'all'; for (const [id, b] of tiles) if (!list.some(p => p.id === id)) { watcher.unobserve(b); tiles.delete(id); b.remove(); }
      list.forEach((p, i) => { const b = tile(p); if (grid.children[i] !== b) grid.insertBefore(b, grid.children[i] || null); });
      const waits = !read && !lost, bare = !list.length;
      grid.hidden = bare; none.hidden = !bare; one.hidden = true; foot.hidden = true; back.hidden = true; watcher.unobserve(more); more.hidden = bare || !rest; if (!more.hidden) watcher.observe(more);
      count.hidden = !read || !!now.pick || !all; count.textContent = `${all} / ${P.ALBUM}`; count.setAttribute('aria-label', tr('photoBookCount', { n: all, of: P.ALBUM }));
      note.hidden = bare || !now.pick; note.textContent = now.pick ? tr('photoBookPickText') : '';
      empty.textContent = bare ? tr(waits ? 'atelierPhotoReading' : lost ? 'atelierPhotoUnread' : now.pick ? 'photoBookPickNone' : 'photoBookEmpty') : ''; how.textContent = bare && !waits && !lost ? tr('photoBookHow') : '';
      if (held && !held.isConnected) el.focus({ preventScroll: true });
    }
    async function next() { if (!now || !rest || reading) return; const mine = now; await load(true); if (now === mine && !mine.id) { fill(); if (lost) say(tr('atelierPhotoUnread'), 4); } }
    function overview(first = false) {
      const was = now.id; now.id = null; fill(); body.scrollTop = first ? 0 : now.top; if (was && tiles.has(was)) { const b = tiles.get(was); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
    }

    // ================= one of them =================
    const at = () => photos.findIndex(p => p.id === now.id), here = () => photos[at()] || null;
    function large1(id) { if (!now) return; if (!now.id) now.top = body.scrollTop; now.id = id; now.shown = null; told.textContent = ''; page(); body.scrollTop = 0; el.focus({ preventScroll: true }); }
    function leaf(step) { if (!now || !now.id || now.busy) return; const to = photos[at() + step]; if (!to) return; now.id = to.id; told.textContent = ''; sound.play('step'); page(); }
    async function page() {
      const mine = now, i = at(), p = photos[i], held = document.activeElement; if (!p) { overview(); return; }
      el.dataset.step = 'one'; note.hidden = grid.hidden = more.hidden = none.hidden = true; one.hidden = foot.hidden = back.hidden = false; count.hidden = false; count.textContent = `${i + 1} / ${Math.max(all, photos.length)}`; count.setAttribute('aria-label', tr('atelierPhotoNth', { n: i + 1, of: Math.max(all, photos.length) }));
      prev.disabled = !i; after.disabled = i === photos.length - 1 && !rest; if (held && held.disabled) el.focus({ preventScroll: true }); offers();
      if (rest && i >= photos.length - 2 && !reading) load(true).then(() => { if (now === mine && mine.id) page(); });
      if (mine.shown === p.id) return; mine.shown = p.id; view.set(nameOf(p.by), dayOf(p.at, true)); view.name(tr('atelierPhotoAlt', { name: nameOf(p.by) })); view.show(null);
      const pic = await pictureOf(p, { first: true, seen: () => now === mine && mine.id === p.id }); if (now !== mine || mine.id !== p.id) return; if (pic) view.show(pic); offers();
      const to = photos[at() + 1]; if (to) pictureOf(to, { seen: () => now === mine && !!mine.id });        // the next one is ready when it is wanted
      if (pic && saves()) ready(p, pic, mine);
    }
    // What can be done with it, here and now.
    function offers() {
      const p = here(), w = wall(), to = p && p.mine && give ? target() : null; if (!p) return;
      const show = (b, on) => { if (b.hidden === !on) return; if (!on && b === document.activeElement) el.focus({ preventScroll: true }); b.hidden = !on; };
      show(bHang, !p.hung && walls()); show(bHere, p.mine && walls() && !!w && !w.mine && !there.has(`${p.id} ${w.id}`)); show(bGive, !!to); show(bSave, saves() && !blank.has(p.id)); bHang.classList.toggle('main', !to); bGive.classList.toggle('main', !!to);
      const lines = [p.hung && tr('photoHung'), !p.mine && tr('photoFrom', { name: nameOf(p.from || p.by) }), p.mine && !to && give && tr('photoGiveHow')].filter(Boolean), key = lines.join('\n');
      if (words.dataset.key !== key) { words.dataset.key = key; words.textContent = ''; words.append(...lines.map(l => make('p', 'h-text', l))); }
    }
    // One thing at a time, with the photo it was pressed for.
    async function busy(work) {
      const mine = now, p = mine && here(); if (!p || mine.busy) return; mine.busy = true; foot.classList.add('busy'); told.textContent = '';
      try { await work(p, word => { if (now === mine && mine.id === p.id) told.textContent = word; else say(word, 5); }, mine); } catch (e) { console.error('photo album error:', e); } finally { mine.busy = false; foot.classList.remove('busy'); if (now === mine && mine.id) offers(); }
    }
    function hang(owner) {
      busy(async (p, tell) => {
        const own = owner === me.id, w = wall(); if (!await confirmDialog(tr('atelierPhotoTell'), { title: tr(own ? 'atelierPhotoHang' : 'photoHangHere'), okLabel: tr('atelierPhotoHang') })) return;
        const r = await D.hang(p.id, owner); if (r.ok || r.reason === 'up') { if (own) p.hung = true; else there.add(`${p.id} ${owner}`); }
        if (!r.ok) { tell(tr(own && r.reason === 'closed' ? 'photoNoAtelier' : HANG[r.reason] || HANG.error)); return; }
        sound.play('gift'); hung(r.photo, owner); tell(own ? tr('photoHangDone') : tr('photoHangDoneHere', { name: (w && w.name) || tr('letterOwner') }));
      });
    }
    function handOver() {
      const to = target(); if (!to || !give) return;
      busy(async (p, tell, mine) => {
        if (!await confirmDialog(tr('photoGiveTell'), { title: tr(to.atelier ? 'photoGiveAskHome' : 'photoGiveAsk', { name: to.name || tr('letterOwner') }), okLabel: tr('photoGive') })) return;
        const r = await give(p, to, () => { if (now === mine) close(); }); if (!r.ok) tell(tr(GIVE[r.reason] || GIVE.error));
      });
    }
    // ---------- as a picture, into the photos of this phone ----------
    const saves = () => { try { return !!window.SaveImage && SaveImage.can(); } catch (e) { return false; } };
    const paperOf = (p, picture) => SaveImage.polaroid({ picture, name: nameOf(p.by), date: p.at || '' });
    // pic: as it is shown, should it not come any finer.
    function ready(p, pic, mine) {
      if (paper && paper.id === p.id) return; const since = performance.now(), own = paper = { id: p.id, sheet: null, asked: false, coming: null };
      own.coming = pictureOf(p, { fine: true, seen: () => own.asked || (now === mine && mine.id === p.id && performance.now() - since > LOOKED) }).then(c => { if (paper !== own && !own.asked) return null; own.sheet = paperOf(p, c || pic); return own.sheet; }).catch(e => { console.error('photo album paper error:', e); return null; });
    }
    // (Nothing may be waited for before SaveImage.save: the press would be over. Its window has the words for whatever takes longer.)
    function save() {
      busy(async p => {
        const own = paper && paper.id === p.id ? paper : null; if (own) own.asked = true;
        const what = own ? own.sheet || own.coming : pictureOf(p, { first: true }).then(c => c && paperOf(p, c));
        SaveImage.tell(await SaveImage.save(what, SaveImage.name('weavo-photo'), { title: tr('photoSave'), alt: tr('atelierPhotoAlt', { name: nameOf(p.by) }) }));
      });
    }
    function drop() {
      busy(async (p, tell, mine) => {
        if (!await confirmDialog(tr('photoDropAsk'), { title: tr('photoDrop'), okLabel: tr('photoDrop') })) return;
        const r = await D.drop(p.id); if (!r.ok) { tell(tr('photoDropFailed')); await load(); if (now === mine) { if (mine.id && here()) page(); else overview(); } return; }        // (it may be gone all the same, or have been before)
        const i = photos.indexOf(p); photos = photos.filter(k => k.id !== p.id); all = Math.max(0, all - 1); large.delete(keyOf(p)); const K = kept(); if (K) K.forget(keyOf(p)); sound.play('pop');
        if (now !== mine) return; if (mine.id === p.id) { const to = photos[Math.min(i, photos.length - 1)]; mine.id = to ? to.id : null; } if (mine.id) page(); else overview();
      });
    }
    return book;
  }
})(window.Hall);
