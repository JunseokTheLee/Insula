// Hall.viewer — an artwork filling the screen, with the artist's words below
// it (2026-12-24). Needs i18n, common.js, hall-core.js, hall-data.js.
// Styles: css/hall-panels.css (.hallv).
//
// Hall.viewer.create({ mount, sound }) -> viewer
//   viewer.open(work, opts)   work: hall-data.js. opts:
//       flowers  { live, mine, total, can } flowers standing now, one of them mine, all there ever
//                were (a number only for the artist, null for everybody else), and whether I may
//                put one down
//       onFlower() => Promise   the flower button; resolves when the flower is placed or refused
//       onRoom()                "visit this artist's room"; missing when there is none, or we are in it.
//                               It closes the view itself.
//       onStep(d)               d = -1 | 1: the previous / next work, after the room's last one the first of the
//                               next room. Answered at once by another open(), which changes the
//                               picture without closing the view.
//   viewer.setFlowers(flowers)  the numbers changed while it is open
//   viewer.close() · viewer.isOpen · viewer.onClose = () => {}   called however it was closed
//   viewer.covers               true while the hall behind cannot be seen at all: it is not drawn then
//                               (never while the view is fading in or out)
//
// Two sheets of paper: the picture lies on the lower one, as large as it
// fits, and the words are on the upper one, whose scalloped edge shows at the
// bottom from the first moment and slides up over the picture.
// The picture shows at once from what is already loaded (the thumbnail on the
// wall), then sharpens: work.display, and work.image only when zoomed in
// further than that. Its place is worked out from its proportions, so a
// sharper copy never changes its size.
//
// Hall.ui — what the hall's three panels share (this file is the first of
// them to load; js/hall-closet.js and js/hall-panels.js use it too):
//   ui.make(tag, className, text) · ui.icon(name) · ui.face(name, avatarUrl)
//   ui.button({ cls, icon, text, label }, onclick)      text is always put in as text
//   ui.item(key, size, pale)             the picture of a thing to wear or eat (hall-catalog.js); pale:
//                                        only its outline, for what is not mine yet
//   ui.sheet(el)                         call when a panel with ui.item pictures opens
//   ui.games(settings)                   the way to the mini games, which give things; null while they do not
//   ui.toPads = () => f | null           set by js/hall.js: f walks to the pads in the garden, null without one
//   ui.dialog(el, { onEscape, onKey })   el is on screen now: keeps the focus inside it, answers
//                                        Escape, puts the rest of the hall out of reach
//   ui.endDialog(el)                     and gives the focus back to where it was
//   ui.still()                           the visitor asked for less motion
"use strict";
(function (H) {
  const { clamp, lerp } = H.util;

  // ---------- small builders ----------
  // Names, titles and stories are other people's writing: textContent only.
  function make(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(name) {
    const s = make('span', `hi hi-${name}`);
    s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function button({ cls = 'h-btn', icon: picture = null, text = null, label = null }, onclick) {
    const b = make('button', cls); b.type = 'button';
    if (picture) b.append(icon(picture));
    if (text != null) b.append(make('span', '', text));
    if (label) b.setAttribute('aria-label', label);
    if (onclick) b.onclick = onclick;
    return b;
  }
  // A round photo; the first letter of the name shows until it is there, and
  // stays when there is none (or it no longer exists).
  function face(name, avatar) {
    const f = make('span', 'hallu-face'); f.setAttribute('aria-hidden', 'true');
    f.append(make('span', '', ([...String(name || '').trim()][0] || '?').toUpperCase()));
    const src = avatar ? safeHref(avatar) : null;
    if (src) {
      const im = new Image(); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy';
      im.onerror = () => im.remove();
      im.src = cdnUrl(src); f.append(im);
    }
    return f;
  }
  // Things to wear or eat are the cells of one picture sheet. Should that not
  // load, the icon of their kind stands in: ui.sheet marks the panel, the
  // style sheet swaps them. The outline is the same cell used as a mask.
  const KIND = { head: 'hat', face: 'glasses', neck: 'bow', bracelet: 'bracelet', watch: 'watch', hands: 'glove', waist: 'belt', back: 'cape', drink: 'drink', bite: 'cookie', sweet: 'candy', cat: 'cat' };
  function item(key, size, pale) {
    const i = window.hallItem(key), box = make('span', `hallu-item${pale ? ' pale' : ''}`), cell = window.hallItemPic(key, size);
    box.setAttribute('aria-hidden', 'true'); box.style.setProperty('--size', `${size}px`);
    if (pale) {
      for (const p of ['Image', 'Size', 'Position']) cell.style[`webkitMask${p}`] = cell.style[`mask${p}`] = cell.style[`background${p}`];
      cell.style.backgroundImage = 'none';
    }
    box.append(cell, icon(KIND[i && (i.type || i.slot)] || 'gift'));
    return box;
  }
  let sheetLoads = null;
  function sheet(el) {
    if (!sheetLoads) sheetLoads = new Promise(r => { const im = new Image(); im.onload = () => r(true); im.onerror = () => { sheetLoads = null; r(false); }; im.src = window.HALL_SHEET.url; });
    sheetLoads.then(ok => el.classList.toggle('nosheet', !ok));
  }
  function games(settings) {
    if (settings.hallItemsEnabled === false || settings.miniGamesEnabled === false) return null;
    const row = make('div', 'hallc-row'), a = make('a', 'h-btn small'), walk = H.ui.toPads && H.ui.toPads();
    a.href = `/${CURRENT_LANG}/${walk ? 'hall?room=garden' : 'game'}`; a.append(icon('puzzle'), make('span', '', tr('hallGames'))); row.append(a);
    if (walk) a.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); walk(); };
    return row;
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motion.matches;

  // ---------- dialog manners ----------
  // Not <dialog>.showModal(): the top layer would hide the site's toast and
  // its sign-in window, both of which are answers to what is pressed here.
  const stack = [];                 // dialogs on screen, the newest last
  let parked = [], cameFrom = null, calmUntil = 0;
  const STOPS = 'a[href],button:not(:disabled),[tabindex="0"]';
  const usable = n => !n.closest('[inert]') && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';

  function dialog(el, { onEscape = null, onKey = null } = {}) {
    if (!stack.length) {
      cameFrom = document.activeElement;
      const hall = el.closest('.hall');
      // The canvas stays within reach (the doll can still be turned round
      // beside the wardrobe); the loading cover looks after itself.
      parked = hall ? [...hall.children].filter(n => !n.contains(el) && n.tagName !== 'CANVAS' && !n.classList.contains('hall-loading') && !n.inert) : [];
      for (const n of parked) n.inert = true;
    }
    stack.push({ el, onEscape, onKey, since: performance.now() });
    el.focus({ preventScroll: true });
  }
  function endDialog(el) {
    const i = stack.findIndex(d => d.el === el); if (i < 0) return;
    const held = el.contains(document.activeElement) || document.activeElement === document.body;
    stack.splice(i, 1); calmUntil = performance.now() + 1000;
    if (stack.length) { if (held) stack[stack.length - 1].el.focus({ preventScroll: true }); return; }
    for (const n of parked) n.inert = false;
    parked = [];
    if (held && cameFrom && cameFrom.isConnected && usable(cameFrom)) cameFrom.focus({ preventScroll: true });
    cameFrom = null;
  }
  addEventListener('keydown', e => {
    const top = stack[stack.length - 1], held = e.repeat && (e.key === 'Enter' || e.key === ' ') && (top || performance.now() < calmUntil);
    // The sign-in window can open over a dialog: the keys are its own then.
    if (!(top || held) || document.querySelector('.modal-overlay.open')) return;
    // The key that opened or closed something is often still down: its repeats
    // must not press whatever has the focus now.
    if (held) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && top.onEscape) top.onEscape(); return; }
    if (e.key === 'Tab') {
      const stops = [...top.el.querySelectorAll(STOPS)].filter(usable), i = stops.indexOf(document.activeElement);
      const outside = i < 0 && !top.el.contains(document.activeElement);
      if (!stops.length) { e.preventDefault(); top.el.focus({ preventScroll: true }); }
      else if (e.shiftKey ? i <= 0 : outside || i === stops.length - 1) { e.preventDefault(); stops[e.shiftKey ? stops.length - 1 : 0].focus(); }
      return;
    }
    if (top.onKey && !e.altKey && !e.ctrlKey && !e.metaKey && top.onKey(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  // On a touch screen the tap that opened a panel is followed by a click at
  // the same place, which would land on whatever has just appeared there.
  addEventListener('click', e => {
    const top = stack[stack.length - 1];
    if (top && e.detail && performance.now() - top.since < 300 && top.el.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  H.ui = { make, icon, button, face, item, sheet, games, dialog, endDialog, still };

  // ---------- the large view ----------
  H.viewer = { create };

  const VIEW_MAX = 4, VIEW_TAP = 2.5;
  const FULL_FROM = 1590;           // a display copy this long was cut down from a bigger original (common.js DISPLAY_MAX_DIM)
  const FADE = 220;                 // as in css/hall-panels.css (.hallv)
  const GARDEN = 7;                 // flowers drawn beside their number, at most
  const TILT = [-9, 7, -4, 11, -12, 5, -7];

  function sameUrl(p, q) {
    if (!p || !q) return false;
    try { return new URL(p, location.href).href === new URL(q, location.href).href; } catch (e) { return p === q; }
  }
  // Decoded before it goes in, so a swap never shows an empty frame. The same
  // addresses and the same CORS mode as the walls, so what the hall has
  // already fetched comes out of the browser's cache.
  async function decoded(url) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = url;
    await im.decode();
    return im;
  }

  function create({ mount }) {
    const t = key => escapeHtml(tr(key));
    const el = make('section', 'hallv'); el.hidden = true; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallvTitle');
    el.innerHTML = `
      <div class="hallv-slide"><div class="hallv-pic"><i class="hallv-mat"></i><img class="hallv-lo" crossorigin="anonymous" alt="" draggable="false"><img class="hallv-hi" crossorigin="anonymous" alt="" draggable="false"></div></div>
      <canvas class="hallv-cut" width="256" height="256" aria-hidden="true"></canvas>
      <p class="hallv-tip" aria-hidden="true"><span class="hi hi-hanger"></span><span>${t('hallSewTip')}</span></p>
      <div class="hallv-me" aria-hidden="true"><img alt=""><strong>${t('hallSewDone')}</strong></div>
      <p class="hallv-note" hidden><i class="hallv-dots" aria-hidden="true"><b></b><b></b><b></b></i><span></span></p>
      <button type="button" class="h-round hallv-x" aria-label="${t('hallClose')}"><span class="hi hi-close" aria-hidden="true"></span></button>
      <button type="button" class="h-round hallv-zoom"><span class="hi" aria-hidden="true"></span></button>
      <div class="hallv-scroll">
        <div class="hallv-window">
          <button type="button" class="h-round hallv-prev" aria-label="${t('g3dPrev')}"><span class="hi hi-prev" aria-hidden="true"></span></button>
          <button type="button" class="h-round hallv-next" aria-label="${t('g3dNext')}"><span class="hi hi-next" aria-hidden="true"></span></button>
        </div>
        <article class="h-sheet hallv-words">
          <button type="button" class="h-btn small hallv-more"><span></span><span class="hi hi-down" aria-hidden="true"></span></button>
          <div class="hallv-inner">
            <header class="hallv-head">
              <h2 class="hallv-title" id="hallvTitle"></h2>
              <div class="hallv-who"></div>
              <div class="hallv-flowers"></div>
              <p class="hallv-facts"></p>
            </header>
            <div class="hallv-story"></div>
            <div class="hallv-side"></div>
          </div>
        </article>
      </div>
      <p class="hallu-sr" role="status"></p>`;
    mount.append(el);
    const $ = s => el.querySelector(s);
    const slide = $('.hallv-slide'), pic = $('.hallv-pic'), lo = $('.hallv-lo'), hi = $('.hallv-hi'), note = $('.hallv-note');
    const zoomBtn = $('.hallv-zoom'), more = $('.hallv-more'), scroller = $('.hallv-scroll'), win = $('.hallv-window');
    const flowersBox = $('.hallv-flowers'), live = $('.hallu-sr');

    const cutter = $('.hallv-cut'), tip = $('.hallv-tip'), self = $('.hallv-me');
    let v = null;                   // what is open: { work, opts, flowers, s, x, y, fw, fh, iw, ih, box, … }
    let gesture = null, lastTap = null, toggledAt = 0, coming = 0;
    let hideTimer = 0, coverTimer = 0, waitTimer = 0, tapTimer = 0, sharpTimer = 0;
    let wheelAt = 0, wheelZooms = false, isZoomed = null, reading = null, sewTimer = 0, meTimer = 0;
    const pointers = new Map();
    const zoomed = () => !!v && v.s > 1.001;

    const viewer = {
      covers: false, onClose: null, get isOpen() { return !!v; },
      open, close, setFlowers(f) { if (v) drawFlowers(f); },
    };

    // ---------- opening and closing ----------
    function open(work, opts = {}) {
      const stepping = !!v, from = stepping ? coming : 0; coming = 0;
      v = { work, opts, flowers: null, s: 1, x: 0, y: 0, fw: 0, fh: 0, iw: 0, ih: 0, box: null, level: '', best: null, loading: false, fullFailed: false, from };
      const mine = v, title = work.title || tr('hallUntitled');
      for (const id of [hideTimer, tapTimer, sharpTimer, sewTimer]) clearTimeout(id);
      hideCut(); tip.classList.toggle('in', !!opts.onSew && !hasSewn());
      lastTap = gesture = null; pointers.clear(); el.classList.remove('dragging');
      $('.hallv-title').textContent = title;
      $('.hallv-prev').hidden = $('.hallv-next').hidden = !opts.onStep;
      setZoomed(false); flowersBox.textContent = ''; flowerButton = null;
      drawWords(null, null); drawFlowers(opts.flowers || { live: 0, mine: false, total: null, can: false });
      if (stepping) live.textContent = [title, work.artistName].filter(Boolean).join(', ');
      else {
        live.textContent = '';
        el.hidden = false; void el.offsetWidth; el.classList.add('on');
        H.ui.dialog(el, { onEscape: close, onKey });
        clearTimeout(coverTimer); coverTimer = setTimeout(() => { if (v) viewer.covers = true; }, still() ? 60 : FADE + 60);
      }
      scroller.scrollTop = 0; onScroll();
      showPicture(mine);
      Promise.all([H.data.loadStory(work.id), work.artistId ? H.data.loadArtist(work.artistId) : null])
        .then(([story, artist]) => { if (v === mine) drawWords(story, artist); });
    }
    function close() {
      if (!v) return;
      v = null; viewer.covers = false;
      for (const id of [hideTimer, coverTimer, waitTimer, tapTimer, sharpTimer, sewTimer, meTimer]) clearTimeout(id);
      hideCut(); self.classList.remove('in'); tip.classList.remove('in');
      pointers.clear(); gesture = null; el.classList.remove('on', 'dragging');
      H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; clearPicture(); setZoomed(false); }, still() ? 0 : FADE);
      if (viewer.onClose) viewer.onClose();
    }

    // ---------- the words ----------
    const chip = text => make('span', 'hallv-chip', text);
    function part(picture, title, text) {
      const s = make('section', 'hallv-part'), h = make('h3');
      h.append(icon(picture), make('span', '', title)); s.append(h);
      if (text) s.append(make('p', 'h-text hallv-text', text));
      return s;
    }
    // Called twice: at once with what the hall knows, and again when the
    // stories have come. What there is none of takes no room.
    function drawWords(story, artist) {
      const { work, opts } = v, name = (artist && artist.name) || work.artistName || tr('anonymous');
      const who = $('.hallv-who'); who.textContent = '';
      const person = make(work.artistId ? 'a' : 'span', 'hallv-artist', name); if (work.artistId) person.href = profileUrl(work.artistId);
      who.append(face(name, artist && artist.avatar), person);
      // The same rule as on the artist's profile and in the lightbox.
      const kinds = ((artist && artist.disabilities) || []).filter(k => k !== 'no_disability' && k !== 'prefer_not_to_say');
      if (kinds.length) {
        const row = make('div', 'hallv-kinds'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', tr('lbDisabilityAria'));
        row.append(...kinds.map(k => chip(disabilityLabel(k)))); who.append(row);
      }
      who.classList.toggle('one', kinds.length === 1);       // a single one stands under the name, more get a line of their own
      if (opts.onRoom) who.append(button({ cls: 'h-btn small hallv-room', icon: 'door', text: tr('hallViewRoom'), label: tr('hallViewRoomOf', { name }) }, () => opts.onRoom()));
      const facts = $('.hallv-facts'), known = [work.year && tr('hallViewYear', { year: work.year }), work.material].filter(Boolean);
      facts.textContent = ''; facts.append(...known.map(chip)); facts.hidden = !known.length;

      const left = $('.hallv-story'), right = $('.hallv-side'); left.textContent = right.textContent = '';
      if (story && story.story) left.append(part('picture', tr('lbArtStory'), story.story));
      if (story && story.process) left.append(part('palette', tr('lbArtProcess'), story.process));
      if (artist && artist.bio) right.append(part('pencil', tr('lbArtistAbout'), artist.bio));
      const href = story && story.link ? safeHref(story.link) : null;
      if (href) {
        const s = part('sparkle', tr('hallViewLink')), a = make('a', 'h-text hallv-link', story.link);
        a.href = href; a.target = '_blank'; a.rel = 'ugc nofollow noopener noreferrer'; s.append(a); right.append(s);
      }
      more.hidden = !left.childNodes.length && !right.childNodes.length;       // nothing to read
      const page = make('a', 'h-btn hallv-page'); page.href = artworkUrl(work.id); page.append(icon('heart'), make('span', '', tr('hallViewPage'))); right.append(page);
      left.hidden = !left.childNodes.length; el.classList.toggle('wordless', left.hidden);
    }

    // ---------- the flowers in front of it ----------
    let flowerButton = null;
    function drawFlowers(f) {
      const before = v.flowers, placed = !!before && !before.mine && f.mine; v.flowers = f;
      if (!flowersBox.childNodes.length) { const g = make('span', 'hallv-garden'); g.setAttribute('aria-hidden', 'true'); flowersBox.append(g, make('span', 'hallv-count')); }
      const [garden, count] = flowersBox.children, n = Math.min(GARDEN, f.live);
      garden.textContent = ''; garden.hidden = !n;
      for (let i = 0; i < n; i++) { const one = icon('flower'); one.style.setProperty('--tilt', `${TILT[i]}deg`); if (placed && i === n - 1) one.classList.add('new'); garden.append(one); }
      count.textContent = '';
      count.append(make('span', '', f.live ? tr('hallViewFlowers', { n: f.live }) : tr(f.can ? 'hallViewFlowersFirst' : 'hallViewFlowersNone')));
      if (f.total != null) count.append(make('small', '', tr('hallViewFlowersTotal', { n: f.total })));
      // One button from "leave a flower" to "left it": the focus stays there.
      if (!flowerButton && (f.can || f.mine)) { flowerButton = button({ cls: 'h-btn hallv-put', icon: 'flower', text: '' }, putFlower); flowersBox.append(flowerButton); }
      if (flowerButton) {
        flowerButton.hidden = !f.can && !f.mine; flowerButton.classList.toggle('done', f.mine);
        flowerButton.firstChild.className = `hi hi-${f.mine ? 'check' : 'flower'}`;
        flowerButton.lastChild.textContent = tr(f.mine ? 'hallViewFlowerMine' : 'hallViewFlowerPut');
        if (f.mine) flowerButton.setAttribute('aria-disabled', 'true'); else flowerButton.removeAttribute('aria-disabled');
      }
      if (placed) live.textContent = tr('hallFlowerPlaced');
      if (v.opts.onSew && !flowersBox.querySelector('.hallv-sew')) flowersBox.append(button({ cls: 'h-btn hallv-sew', icon: 'hanger', text: tr('hallSew') }, () => { scrollWords(0); sew(...middle()); }));
    }

    // ---------- a piece of it for my clothes ----------
    // A mouse carries the outline of what a click would cut out; a tap shows
    // it where it was made. However far it is zoomed in, the outline is as big
    // on the screen: the closer one looks, the smaller the piece.
    const CUT_PART = 30, SEWN = 'weavo.hall.sewn', CUTTER = 128;
    let sewnOnce = false;
    function hasSewn() { try { return sewnOnce || !!localStorage.getItem(SEWN); } catch (e) { return sewnOnce; } }
    function pieceAt(px, py) {
      const s = clamp(Math.round(CUT_PART / v.s), 10, 60), w = v.fw * v.s, h = v.fh * v.s, r = Math.min(w, h) * s / 200;
      const x = clamp(px - v.x, r, w - r), y = clamp(py - v.y, r, h - r);       // as Hall.patches cuts it: never past the edge
      return { patch: `${v.work.id}.${Math.round(x / w * 100)}.${Math.round(y / h * 100)}.${s}`, x: v.x + x, y: v.y + y, r };
    }
    function showCut(p) {
      const shape = H.patches.shape(p.patch);
      if (cutter.dataset.shape !== shape) {
        cutter.dataset.shape = shape; const g = cutter.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 256, 256); g.translate(128, 128); g.lineCap = 'round';
        H.patches.outline(g, shape, 112); g.strokeStyle = 'rgba(90,63,48,.45)'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#fff6e4'; g.lineWidth = 9; g.stroke();
        g.setLineDash([15, 15]); g.strokeStyle = '#e0694f'; g.lineWidth = 4.5; g.stroke();
      }
      cutter.style.transform = `translate3d(${(p.x - CUTTER / 2).toFixed(1)}px,${(p.y - CUTTER / 2).toFixed(1)}px,0) scale(${(p.r / CUTTER * 256 / 112).toFixed(3)})`; cutter.classList.add('in');
    }
    function hideCut() { cutter.classList.remove('in'); }
    const sewing = p => !!v && !!v.opts.onSew && v.fw > 0 && !reading && !v.sewing && onPicture(p);
    async function sew(x, y) {
      const mine = v; if (!mine || !mine.opts.onSew || !mine.fw || mine.sewing) return;
      const at = pieceAt(x, y); mine.sewing = true; showCut(at);
      let got = null; try { got = await mine.opts.onSew(at.patch); } catch (e) { console.error('hall sewing error:', e); }
      mine.sewing = false; if (v !== mine) return;
      hideCut(); if (!got) { toast(tr('hallSewCannot')); live.textContent = tr('hallSewCannot'); return; }
      sewnOnce = true; try { localStorage.setItem(SEWN, '1'); } catch (e) { /* the hint comes again, no harm */ }
      tip.classList.remove('in'); live.textContent = tr('hallSewDone'); fly(at, got);
    }
    // The piece flies down to a picture of me that already wears it.
    function fly(at, { piece, photo }) {
      const im = self.firstElementChild; if (im.src) URL.revokeObjectURL(im.src);
      if (photo) im.src = URL.createObjectURL(photo); else im.removeAttribute('src');
      self.classList.toggle('bare', !photo); self.classList.add('in'); clearTimeout(meTimer); meTimer = setTimeout(() => self.classList.remove('in'), 3000);
      if (still() || !self.animate) return;
      const bit = document.createElement('canvas'), n = 192; bit.className = 'hallv-bit'; bit.width = bit.height = n;
      const g = bit.getContext('2d'); g.translate(n / 2, n / 2); H.patches.sew(g, piece, H.patches.shape(at.patch), n * 0.44); el.append(bit);
      const to = self.getBoundingClientRect(), o = el.getBoundingClientRect(), k = at.r * 2 / 0.88 / 96, x = to.left - o.left + 54, y = to.top - o.top + 70;
      const move = (px, py, s, turn) => `translate3d(${px - 48}px,${py - 48}px,0) scale(${s}) rotate(${turn}deg)`;
      bit.animate([{ transform: move(at.x, at.y, k, 0) }, { transform: move(at.x, at.y - 18, k * 1.12, -8), offset: 0.3, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: move(x, y, 0.26, 24) }], { duration: 760, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => bit.remove());
    }
    async function putFlower() {
      const mine = v, b = flowerButton; if (!mine || !mine.opts.onFlower || !mine.flowers.can || mine.putting) return;
      mine.putting = true; b.classList.add('busy'); b.setAttribute('aria-busy', 'true');
      try { await mine.opts.onFlower(); } catch (e) { console.error('hall flower error:', e); }
      mine.putting = false; b.classList.remove('busy'); b.removeAttribute('aria-busy');
    }

    // ---------- the picture ----------
    function clearPicture() { for (const im of [lo, hi]) im.removeAttribute('src'); lo.alt = ''; hi.classList.remove('in'); pic.classList.remove('in'); note.hidden = true; }
    function say(key, busy) { note.lastElementChild.textContent = tr(key); note.classList.toggle('busy', !!busy); note.hidden = false; }
    async function showPicture(mine) {
      const { thumb, display, image } = mine.work, first = thumb || display || image, enough = () => mine.level === 'full' || mine.level === 'display';
      clearPicture(); clearTimeout(waitTimer); waitTimer = setTimeout(() => { if (v === mine && !mine.best) say('hallViewLoading', true); }, 450);
      if (first) await put(mine, first, sameUrl(first, image) ? 'full' : sameUrl(first, display) ? 'display' : 'thumb');
      if (v === mine && !enough() && display && !sameUrl(display, first)) await put(mine, display, 'display');
      if (v === mine && !enough() && image && !sameUrl(image, first)) await put(mine, image, 'full');
      if (v !== mine) return;
      clearTimeout(waitTimer);
      if (mine.best) maybeOriginal(mine); else say('hallViewFailed', false);
    }
    async function put(mine, url, level) {
      if (mine.loading) return;
      mine.loading = true;
      try {
        const im = await decoded(url); if (v !== mine) return;
        const w = im.naturalWidth, h = im.naturalHeight, first = !mine.best;
        mine.level = level; mine.best = { w, h };
        if (first) {
          mine.iw = w; mine.ih = h; lo.src = url;
          lo.alt = tr('artworkThumbAlt', { name: mine.work.artistName || tr('anonymous'), title: mine.work.title || tr('hallUntitled') });
          note.hidden = true; fit(); place(null); pic.classList.add('in'); arrive(mine.from);
        } else {
          // What showed until now goes underneath: a frame the new copy is
          // late for still shows the same picture, never a blurrier one.
          const prev = hi.classList.contains('in') ? hi.getAttribute('src') : null; if (prev) lo.src = prev;
          hi.src = url; hi.classList.add('in');
        }
      } catch (e) { if (level === 'full') mine.fullFailed = true; } finally { mine.loading = false; }
    }
    // The original only when the screen needs more pixels than the display
    // copy has (a zoom, a large sharp screen): on a phone it hardly ever comes.
    function maybeOriginal(mine) {
      if (!mine || v !== mine || mine.level === 'full' || mine.loading || mine.fullFailed || !mine.best || !mine.work.image) return;
      const long = Math.max(mine.best.w, mine.best.h); if (mine.level === 'display' && long < FULL_FROM) { mine.level = 'full'; return; }
      if (Math.max(mine.fw, mine.fh) * mine.s * Math.min(2, window.devicePixelRatio || 1) > long * 1.15) put(mine, mine.work.image, 'full');
    }
    function sharpSoon() { const mine = v; clearTimeout(sharpTimer); sharpTimer = setTimeout(() => maybeOriginal(mine), 180); }
    // A new picture comes in from the side it was asked for.
    function arrive(d) {
      slide.style.transform = ''; if (still() || !slide.animate) return;
      slide.animate([{ transform: d ? `translate3d(${d * 70}px,0,0)` : 'translate3d(0,16px,0)', opacity: 0 }, { transform: 'translate3d(0,0,0)', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1)' });
    }

    // ---------- where the picture is ----------
    // At rest it keeps clear of the buttons (the padding of .hallv-window) and
    // of the words; zoomed in, it has the whole screen.
    function fit() {
      const st = getComputedStyle(win), px = k => parseFloat(st[k]) || 0, W = el.clientWidth, full = el.clientHeight;
      const l = px('paddingLeft'), top = px('paddingTop'), w = Math.max(40, W - l - px('paddingRight')), h = Math.max(40, win.offsetHeight - top - px('paddingBottom'));
      v.box = { W, H: full, l, t: top, w, h };
      const k = Math.min(w / v.iw, h / v.ih); v.fw = v.iw * k; v.fh = v.ih * k;
      pic.style.width = `${v.fw}px`; pic.style.height = `${v.fh}px`;
    }
    // Centred while it fits the room it has; past that, never pulled in from
    // an edge. The room grows from the window to the whole screen over the
    // first third of a zoom.
    function axis(pos, size, start, room, full, k) {
      const a = lerp(start, 0, k), r = lerp(room, full, k);
      return size <= r ? a + (r - size) / 2 : clamp(pos, a + r - size, a);
    }
    function place(mode) {
      const b = v.box, k = clamp((v.s - 1) / 0.35, 0, 1);
      v.x = axis(v.x, v.fw * v.s, b.l, b.w, b.W, k); v.y = axis(v.y, v.fh * v.s, b.t, b.h, b.H, k);
      pic.classList.toggle('snap', mode === 'snap');
      pic.style.transform = `translate3d(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px,0) scale(${v.s.toFixed(4)})`;
      setZoomed(zoomed());
    }
    // Zoom to s with the picture's point under (cx, cy) staying there.
    function zoomAt(cx, cy, s, mode) {
      if (!v || !v.fw) return;
      s = clamp(s, 1, VIEW_MAX); const ix = (cx - v.x) / v.s, iy = (cy - v.y) / v.s;
      v.s = s; v.x = cx - ix * s; v.y = cy - iy * s; place(mode); sharpSoon();
    }
    function toggleZoom(cx, cy) {
      const now = performance.now(); if (now - toggledAt < 350) return;      // a double click is one toggle, not two
      toggledAt = now; zoomAt(cx, cy, zoomed() ? 1 : VIEW_TAP, 'snap');
    }
    const middle = () => (zoomed() ? [v.box.W / 2, v.box.H / 2] : [v.box.l + v.box.w / 2, v.box.t + v.box.h / 2]);
    new ResizeObserver(() => {
      if (!v || !v.fw || !el.clientWidth) return;
      // what was in the middle of the screen stays there
      const b = v.box, across = (b.W / 2 - v.x) / (v.fw * v.s), down = (b.H / 2 - v.y) / (v.fh * v.s);
      fit(); v.x = v.box.W / 2 - across * v.fw * v.s; v.y = v.box.H / 2 - down * v.fh * v.s; place(null);
    }).observe(el);

    // Zoomed in, only the picture is left: the words and the arrows go, and
    // the finger that scrolled now moves the picture.
    function setZoomed(on) {
      if (isZoomed === on) return; isZoomed = on;
      if (on && scroller.contains(document.activeElement)) zoomBtn.focus({ preventScroll: true });
      el.classList.toggle('zoomed', on); scroller.inert = on; if (on) scroller.scrollTop = 0;
      hideCut(); zoomBtn.firstElementChild.className = `hi hi-zoom${on ? '-out' : ''}`; zoomBtn.setAttribute('aria-label', tr(on ? 'hallViewZoomOut' : 'hallViewZoomIn'));
    }

    // ---------- the sheet of words ----------
    // While it lies over the picture, the picture's own buttons step aside.
    const aside = [zoomBtn, $('.hallv-prev'), $('.hallv-next')];
    function onScroll() {
      const now = scroller.scrollTop > 40; if (reading === now) return; reading = now;
      if (now && aside.includes(document.activeElement)) el.focus({ preventScroll: true });
      for (const b of aside) b.inert = now;
      el.classList.toggle('reading', now); more.firstElementChild.textContent = tr(now ? 'hallViewBack' : 'hallViewRead');
      more.lastElementChild.className = `hi hi-${now ? 'up' : 'down'}`;
    }
    const scrollWords = top => scroller.scrollTo({ top, behavior: still() ? 'auto' : 'smooth' });
    scroller.addEventListener('scroll', onScroll, { passive: true });
    more.onclick = () => scrollWords(reading ? 0 : win.offsetHeight - 76);

    $('.hallv-x').onclick = close;
    zoomBtn.onclick = () => { if (v && v.fw) toggleZoom(...middle()); };
    $('.hallv-prev').onclick = () => step(-1); $('.hallv-next').onclick = () => step(1);
    function step(d) {
      const mine = v; if (!mine || !mine.opts.onStep) return;
      coming = d; mine.opts.onStep(d); coming = 0;
      if (v === mine) slideBack();                    // there was nowhere to go
    }
    function slideBack() {
      const from = slide.style.transform; slide.style.transform = '';
      if (from && !still() && slide.animate) slide.animate([{ transform: from }, { transform: 'translate3d(0,0,0)' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1)' });
    }

    // ---------- fingers, mouse and wheel ----------
    const at = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    const onPicture = p => p.x >= v.x && p.x <= v.x + v.fw * v.s && p.y >= v.y && p.y <= v.y + v.fh * v.s;
    function pinchOf() { const [p, q] = pointers.values(); return { d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }
    const large = () => !!el.closest('.magnified');
    function startPinch() {
      const p = pinchOf(); if (gesture && gesture.swipe) slideBack();
      gesture = { kind: 'pinch', d0: p.d, cx: p.x, cy: p.y, s0: v.s, x0: v.x, y0: v.y }; clearTimeout(tapTimer); lastTap = null;
    }
    el.addEventListener('pointerdown', e => {
      // The first finger down: none can be left from before, even if its lifting went unheard.
      if (e.isPrimary) { if (gesture && gesture.swipe) slideBack(); pointers.clear(); gesture = null; }
      if (!v || pointers.size > 1 || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button,a,.hallv-words')) return;
      const p = at(e); pointers.set(e.pointerId, p);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* not capturable: plain events still arrive */ }
      if (pointers.size === 2) { if (large()) { if (gesture && gesture.swipe) slideBack(); gesture = null; clearTimeout(tapTimer); lastTap = null; } else if (v.fw) startPinch(); }
      else gesture = { kind: 'press', id: e.pointerId, sx: p.x, sy: p.y, x0: v.x, y0: v.y, t: p.t, moved: false, swipe: false, mouse: e.pointerType === 'mouse', trail: [p] };
    });
    el.addEventListener('pointermove', e => {
      const g = gesture; if (!v) return;
      const p = at(e);
      if (!pointers.has(e.pointerId)) { if (e.pointerType === 'mouse') overPicture(p, e.target); return; }
      pointers.set(e.pointerId, p); if (!g) return;
      if (g.kind === 'pinch') {
        if (pointers.size < 2) return;
        const q = pinchOf(), s = clamp(g.s0 * q.d / g.d0, 1, VIEW_MAX), ix = (g.cx - g.x0) / g.s0, iy = (g.cy - g.y0) / g.s0;
        v.s = s; v.x = q.x - ix * s; v.y = q.y - iy * s; place(null); return;
      }
      if (e.pointerId !== g.id) return;
      const dx = p.x - g.sx, dy = p.y - g.sy;
      if (!g.moved && Math.hypot(dx, dy) > (g.mouse ? 4 : 8)) { g.moved = true; g.swipe = !zoomed() && !reading && !!v.opts.onStep && Math.abs(dx) > Math.abs(dy) * 1.2; }
      if (!g.moved) return;
      hideCut();
      if (zoomed()) { v.x = g.x0 + dx; v.y = g.y0 + dy; place(null); el.classList.add('dragging'); }
      else if (g.swipe) { g.trail.push(p); if (g.trail.length > 6) g.trail.shift(); slide.style.transform = `translate3d(${(dx * 0.85).toFixed(1)}px,0,0)`; }
    });
    // The pointer is a pair of scissors over the picture, unless a button lies there.
    function overPicture(p, target) {
      const on = onPicture(p) && !target.closest('button,a,.hallv-words'); el.classList.toggle('over', on);
      if (on && sewing(p)) showCut(pieceAt(p.x, p.y)); else if (!v.sewing) hideCut();
    }
    el.addEventListener('pointerleave', () => { if (v && !v.sewing) hideCut(); });
    function lift(e) {
      if (!pointers.has(e.pointerId)) return;
      const p = at(e), g = gesture; pointers.delete(e.pointerId); el.classList.remove('dragging'); if (!v || !g) return;
      if (g.kind === 'pinch') {
        gesture = null; sharpSoon();
        // the finger left behind goes on moving the picture, never a tap
        if (pointers.size) { const [[id, q]] = pointers; gesture = { kind: 'press', id, sx: q.x, sy: q.y, x0: v.x, y0: v.y, t: 0, moved: true, swipe: false, mouse: false, trail: [q] }; }
        return;
      }
      if (e.pointerId !== g.id) return;
      gesture = null;
      if (g.swipe) {
        const dx = p.x - g.sx, old = g.trail[0], speed = (p.x - old.x) / Math.max(1, p.t - old.t);
        const far = Math.abs(dx) > Math.min(90, el.clientWidth * 0.2), flick = Math.abs(speed) > 0.5 && speed * dx > 0;
        if (e.type === 'pointerup' && (far || flick)) step(dx < 0 ? 1 : -1); else slideBack();
      } else if (e.type === 'pointerup' && !g.moved && p.t - g.t < 500) tapped({ x: g.sx, y: g.sy }, g.mouse);
    }
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
    // One click or tap on the picture takes that piece of it for my clothes,
    // two zoom in or out: the first waits until a second would have come. On
    // the paper a click closes, a tap after the same wait. While the words lie
    // over the picture, or it is zoomed, the paper only brings it back whole.
    function tapped(p, byMouse) {
      const mine = v, on = onPicture(p), take = on && sewing(p), now = performance.now(), prev = lastTap;
      const beside = () => { if (v !== mine) return; if (reading) scrollWords(0); else if (zoomed()) zoomAt(p.x, p.y, 1, 'snap'); else close(); };
      clearTimeout(tapTimer); clearTimeout(sewTimer); lastTap = null;
      if (byMouse && (!on || reading)) { beside(); return; }
      if (prev && now - prev.t < 320 && Math.hypot(p.x - prev.x, p.y - prev.y) < 40 && !reading) { hideCut(); if (prev.on || on || zoomed()) toggleZoom(p.x, p.y); return; }
      lastTap = { t: now, x: p.x, y: p.y, on }; if (take) { showCut(pieceAt(p.x, p.y)); sewTimer = setTimeout(() => { lastTap = null; if (v === mine) sew(p.x, p.y); }, 320); return; }
      if (!on || reading) tapTimer = setTimeout(() => { lastTap = null; beside(); }, 300);
    }
    // One finger scrolls to the words (touch-action: pan-y); two never do, nor
    // the one that stays down after a pinch. (While the page itself is enlarged
    // two of them are for bringing it back: watchMagnified, js/common.js.)
    win.addEventListener('touchmove', e => { if ((e.touches.length > 1 ? !large() : zoomed()) && e.cancelable) e.preventDefault(); }, { passive: false });
    // The wheel scrolls to the words and back. Turned up from the top it
    // zooms in — when it starts there, not when a scroll back up runs into it
    // — and one turn does one thing: zooming all the way out does not go on
    // into the words.
    el.addEventListener('wheel', e => {
      if (!v || !v.fw || (e.ctrlKey && large())) return;
      const now = performance.now(), over = !!e.target.closest('.hallv-words');
      if (now - wheelAt > 250) wheelZooms = zoomed() || (!over && (e.ctrlKey || (scroller.scrollTop < 1 && e.deltaY < 0)));
      wheelAt = now; if (!wheelZooms && !zoomed()) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, p = at(e);
      zoomAt(p.x, p.y, v.s * Math.exp(-clamp(e.deltaY * unit, -400, 400) * (e.ctrlKey ? 0.01 : 0.0016)), null);
    }, { passive: false });
    el.addEventListener('dragstart', e => e.preventDefault());

    // ---------- keys ----------
    function onKey(e) {
      const k = e.key, pressing = document.activeElement && document.activeElement.closest && document.activeElement.closest('button,a');
      if (!v) return false;
      if (/^[-+=_0]$/.test(k)) { if (v.fw) { if (!zoomed()) { scroller.scrollTop = 0; onScroll(); } zoomAt(...middle(), k === '0' ? 1 : /[+=]/.test(k) ? v.s * 1.5 : v.s / 1.5, 'snap'); } return true; }
      if (zoomed() && /^Arrow/.test(k)) {
        v.x += { ArrowLeft: 1, ArrowRight: -1 }[k] * v.box.W * 0.18 || 0; v.y += { ArrowUp: 1, ArrowDown: -1 }[k] * v.box.H * 0.18 || 0;
        place('snap'); return true;
      }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { if (!e.repeat) step(k === 'ArrowLeft' ? -1 : 1); return true; }
      if (zoomed() || (k === ' ' && pressing)) return false;
      const page = scroller.clientHeight * 0.85, by = { ArrowUp: -70, ArrowDown: 70, PageUp: -page, PageDown: page, ' ': e.shiftKey ? -page : page }[k];
      if (k === 'Home') scrollWords(0); else if (k === 'End') scrollWords(scroller.scrollHeight);
      else if (by) scroller.scrollBy({ top: by, behavior: still() || e.repeat ? 'auto' : 'smooth' }); else return false;
      return true;
    }

    return viewer;
  }
})(window.Hall);
