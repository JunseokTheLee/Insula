// Hall.closet — dressing the doll, and its portrait as my profile picture
// (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-viewer.js (Hall.ui). Styles: css/hall-panels.css
// (.hallc).
//
// Hall.closet.create({ mount, sound, portrait }) -> closet
//   portrait(look, size, cream) => Promise<Blob>   a square JPEG of the doll (Hall.doll.portrait); cream: before plain cream
//   closet.open({ look, items, signedIn, ready })   items: Map<key, qty> (hall-data.js)
//   closet.close() · closet.isOpen
//   closet.setLook(look)         the look changed by itself while it is open (a colour soaked in)
//   closet.onLook = look => {}   every change, at once; the caller dresses the doll in the hall,
//                                saves it and tells the others. The hall's camera stands in front of
//                                the doll while the closet is open (world.closeUp), so the closet
//                                itself draws no doll: it is a sheet over the lower 52 % of an upright
//                                screen, or the right 400 px of a wide one (width > height; more by the
//                                strip beside a notch). The world puts the doll in the middle of what
//                                is left.
//   closet.onTurn = away => {}   whether the doll is to show its back: under the tab of what hangs there
//   closet.onClose = () => {}
//   closet.onSignIn = null | kind => {}   a guest wants what takes signing in: 'items' (the button
//                                beside the way to more of them), 'photo' (my doll as profile picture).
//                                The closet stays open under whatever that shows. null: the site's own
//                                sign-in window
//
// A page of a sticker book: on top what is worn now, under it one coloured tab
// per place to dress (bracelets, watches and gloves share one) and one for the
// colour of its skin and those it has soaked up, then big pictures to choose
// from. A tap puts something on, another takes it off. What is not mine yet follows as pale outlines, after a word on how to
// get it: play one of the two games.
// The portrait is shown first — the whole of it as a snapshot, and round as a
// profile shows it — and becomes the profile picture only when confirmed.
// A larger one before cream can be kept as a photo instead, or as well (js/save-image.js).
"use strict";
(function (H) {
  const { make, icon, button, item, still } = H.ui, { lerp } = H.util, noteOf = key => (window.hallItemNote ? window.hallItemNote(key) : '');
  H.closet = { create };

  // slot, its icon, its name; a slot nothing exists for yet is left out
  const WEAR = [['head', 'hat', 'hallClosetHead'], ['face', 'glasses', 'hallClosetFace'], ['neck', 'bow', 'hallClosetNeck'], ['bracelet', 'bracelet', 'hallClosetBracelet'], ['watch', 'watch', 'hallClosetWatch'], ['hands', 'glove', 'hallClosetGloves'], ['waist', 'belt', 'hallClosetWaist'], ['back', 'cape', 'hallClosetBack']]
    .filter(([slot]) => window.HALL_ITEMS.some(i => i.slot === slot));
  const ARM = ['bracelet', 'watch', 'hands'], tabOf = slot => (ARM.includes(slot) ? 'arm' : slot);
  // a tab, its icon, its name, the slots under it
  const KINDS = [['head', 'hat', 'hallClosetHead'], ['face', 'glasses', 'hallClosetFace'], ['neck', 'bow', 'hallClosetNeck'], ['arm', 'glove', 'hallClosetHands'], ['waist', 'belt', 'hallClosetWaist'], ['back', 'cape', 'hallClosetBack'], ['color', 'drop', 'hallClosetColors']]
    .map(k => [...k, WEAR.filter(([slot]) => tabOf(slot) === k[0])]).filter(k => k[0] === 'color' || k[3].length);
  const SLIDE = 280;           // SLIDE: as in css/hall-panels.css (.hallc)
  const HEX = /^#[0-9a-f]{6}$/i, PHOTO = 512, KEPT = 1080;

  function create({ mount, sound, portrait }) {
    const t = key => escapeHtml(tr(key));
    const el = make('section', 'h-sheet hallc'); el.hidden = true; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallcTitle');
    el.innerHTML = `
      <header class="hallc-head">
        <button type="button" class="h-round hallc-back" aria-label="${t('hallClosetPhotoNo')}" hidden><span class="hi hi-back" aria-hidden="true"></span></button>
        <h2 id="hallcTitle"></h2>
        <span class="hallc-count" role="img"><span class="hi hi-sparkle" aria-hidden="true"></span><b></b><small></small></span>
        <button type="button" class="h-round hallc-x" aria-label="${t('hallClose')}"><span class="hi hi-close" aria-hidden="true"></span></button>
      </header>
      <div class="hallc-scroll">
        <div class="hallc-now" role="group" aria-label="${t('hallClosetWorn')}"></div>
        <div class="hallc-tabs" role="group" aria-label="${t('hallClosetKinds')}"></div>
        <div class="hallc-body"></div>
      </div>
      <div class="hallc-photo" hidden></div>
      <p class="hallc-note" aria-hidden="true"></p>
      <p class="hallu-sr" role="status"></p>`;
    mount.append(el);
    const $ = s => el.querySelector(s);
    const scroller = $('.hallc-scroll'), nowRow = $('.hallc-now'), tabRow = $('.hallc-tabs'), body = $('.hallc-body');
    const photo = $('.hallc-photo'), back = $('.hallc-back'), title = $('#hallcTitle'), count = $('.hallc-count'), live = $('.hallu-sr'), note = $('.hallc-note');

    let my = null;                  // what is open: { look, items, signedIn, ready }
    let tab = 'head', settings = {}, hideTimer = 0, noteTimer = 0;
    let snap = null;                // the portrait being looked at: { blob, url, saving, large }
    getSiteSettings().then(s => { settings = s; });

    const closet = {
      onLook: null, onTurn: null, onClose: null, onSignIn: null, get isOpen() { return !!my; }, open, close,
      setLook(look) {
        if (!my) return; my.look = { ...look }; for (const [slot] of WEAR) drawPocket(slot);
        if (tab !== 'color') { press(); return; }
        const held = body.contains(document.activeElement); drawBody(); if (held) tabs.color.focus({ preventScroll: true });
      },
    };

    // ---------- opening and closing ----------
    function open({ look, items, signedIn, ready }) {
      const fresh = !my; my = { look: { ...look }, items, signedIn, ready }; H.ui.sheet(el);
      clearTimeout(hideTimer); dropPhoto(); showPhoto(false); draw(); el.hidden = false; scroller.scrollTop = 0;       // a hidden box keeps its old scroll position
      if (!fresh) { if (document.activeElement === document.body) el.focus({ preventScroll: true }); return; }       // told late who I am: the tile that had the focus is gone
      live.textContent = ''; void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: () => (snap ? leavePhoto() : close()) });
    }
    function close() {
      if (!my) return;
      my = null; tell(''); el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; dropPhoto(); body.textContent = ''; }, still() ? 0 : SLIDE);
      if (closet.onClose) closet.onClose();
    }
    $('.hallc-x').onclick = close; back.onclick = () => leavePhoto();

    // ---------- what the doll wears now ----------
    const worn = slot => (window.hallItem(my.look[slot]) ? my.look[slot] : null);
    const pockets = {}, tabs = {};
    for (const [slot, picture, name] of WEAR) {
      const b = pockets[slot] = button({ cls: 'h-tile hallc-pocket' }, () => { if (worn(slot)) wear(slot, worn(slot)); else choose(tabOf(slot), slot); });
      b.dataset.slot = slot; b.dataset.picture = picture; b.dataset.name = name; nowRow.append(b);
    }
    nowRow.append(button({ cls: 'h-btn hallc-shoot', icon: 'camera', text: tr('hallClosetPhoto'), label: tr('hallClosetPhotoUse') }, shoot));
    for (const [slot, picture, name] of KINDS) {
      const b = tabs[slot] = button({ cls: 'h-tab', icon: picture, text: tr(name) }, () => choose(slot)); b.dataset.slot = slot; tabRow.append(b);
    }
    function drawPocket(slot) {
      const b = pockets[slot], key = worn(slot); b.textContent = ''; b.classList.toggle('empty', !key);
      b.append(key ? item(key, 46) : icon(b.dataset.picture));
      b.setAttribute('aria-label', key ? tr('hallClosetTakeOff', { item: window.hallItemName(key) }) : tr('hallClosetPick', { kind: tr(b.dataset.name) }));
    }
    function draw() {
      const all = window.HALL_ITEMS.filter(i => pockets[i.slot]), have = all.filter(i => my.items.get(i.key) > 0).length;
      count.hidden = my.signedIn && !my.ready;
      count.children[1].textContent = have; count.children[2].textContent = `/${all.length}`; count.setAttribute('aria-label', tr('hallClosetCount', { n: have, total: all.length }));
      for (const [slot] of WEAR) drawPocket(slot);
      drawBody();
    }
    function choose(slot, byPocket) {
      if (tab !== slot) { tab = slot; tell(''); drawBody(); }
      // The choice starts right under the tabs, however far down the last one was.
      // On a low screen what is worn now steps up out of the way.
      const part = byPocket && body.querySelector(`.hallc-part[data-slot="${byPocket}"]`), top = Math.max(0, (part || body).offsetTop - tabRow.offsetHeight);
      if (scroller.scrollTop > top || byPocket || scroller.clientHeight - body.offsetTop < 130) scroller.scrollTo({ top, behavior: byPocket && !still() ? 'smooth' : 'auto' });
      if (byPocket) tabs[slot].focus({ preventScroll: true });
    }

    // ---------- choosing ----------
    function drawBody() {
      for (const [slot] of KINDS) tabs[slot].setAttribute('aria-pressed', String(slot === tab));
      body.textContent = ''; body.dataset.slot = tab; if (closet.onTurn) closet.onTurn(tab === 'back');
      if (tab === 'color') { drawColors(); return; }
      const slots = KINDS.find(k => k[0] === tab)[3], rest = [];
      for (const [slot, picture, name] of slots) {
        const list = window.HALL_ITEMS.filter(i => i.slot === slot), mine = list.filter(i => my.items.get(i.key) > 0); rest.push(...list.filter(i => !(my.items.get(i.key) > 0)));
        if (slots.length > 1) { const h = make('strong', 'hallc-part', tr(name)); h.dataset.slot = slot; h.prepend(icon(picture)); body.append(h); }
        if (mine.length) body.append(grid(mine.map(tile))); else body.append(make('p', 'hallc-none', tr('hallClosetNone')));
      }
      if (rest.length) { body.append(make('div', 'h-stitch'), howToGet(rest.length), grid(rest.map(outline))); }
      else body.append(make('p', 'hallc-none', tr('hallClosetAll')));
    }
    function grid(tiles) { const g = make('div', 'hallc-grid'); g.append(...tiles); return g; }
    function tile(i) {
      const b = button({ cls: 'h-tile', text: window.hallItemName(i.key) }, () => wear(i.slot, i.key));
      b.dataset.slot = i.slot; b.dataset.key = i.key; b.prepend(item(i.key, 62)); b.setAttribute('aria-pressed', String(my.look[i.slot] === i.key));
      return b;
    }
    // Not mine yet. Sixty of them would be sixty stops for the keyboard, so
    // they are pictures with a name, not buttons.
    function outline(i) {
      const d = make('div', 'h-tile locked'); d.append(item(i.key, 62, true), icon('lock'), make('span', '', window.hallItemName(i.key)));
      d.onclick = () => { toast(tr('hallClosetLocked', { item: window.hallItemName(i.key) })); hop(d); };
      return d;
    }
    function hop(n) { n.classList.remove('hop'); void n.offsetWidth; n.classList.add('hop'); }
    function press() { for (const b of body.querySelectorAll('button.h-tile')) b.setAttribute('aria-pressed', String(b.dataset.key === my.look[b.dataset.slot])); }
    // What the thing just put on is, for the few of which there is something to
    // tell: a strip that lies over the end of the sheet for a while, so that
    // nothing moves away from under the finger.
    function tell(text) {
      clearTimeout(noteTimer); note.classList.toggle('on', !!text); if (!text) return;
      note.textContent = text; noteTimer = setTimeout(() => tell(''), 7000);
    }
    function wear(slot, key) {
      const on = my.look[slot] === key ? null : key; my.look = { ...my.look, [slot]: on }; press();
      const chosen = on && body.querySelector(`button.h-tile[data-key="${key}"]`); if (chosen) hop(chosen);
      drawPocket(slot); hop(pockets[slot]);
      const about = on ? noteOf(key) : ''; tell(about);
      live.textContent = on ? [tr('hallClosetPutOn', { item: window.hallItemName(key) }), about].filter(Boolean).join(' ') : tr('hallClosetTookOff', { item: window.hallItemName(key) });
      sound.play('pop'); changed();
    }
    function askSignIn(kind) {
      if (closet.onSignIn) { closet.onSignIn(kind); return; }
      if (kind === 'photo') toast(tr('hallClosetPhotoSignIn')); openAuthModal();
    }
    function changed() { if (closet.onLook) closet.onLook({ ...my.look }); }

    function howToGet(n) {
      const box = make('div', 'hallc-get'), words = make('div'); box.append(icon('gift'), words);
      if (my.signedIn && !my.ready) { words.append(make('strong', '', tr('hallClosetNotReady'))); return box; }
      words.append(make('strong', '', tr('hallClosetMissing', { n })));
      if (!my.signedIn) { words.append(make('span', 'h-text', tr('hallClosetSignIn'))); box.append(row(button({ cls: 'h-btn small main', icon: 'login', text: tr('hallPanelSignIn') }, () => askSignIn('items')))); return box; }
      const games = H.ui.games(settings); if (games) { words.append(make('span', 'h-text', tr('hallClosetEarn'))); box.append(games); }
      return box;
    }
    function row(...inside) { const r = make('div', 'hallc-row'); r.append(...inside); return r; }

    // ---------- the colours it has soaked up ----------
    // All of them in one drop, in layers as on its body: what it saw first on
    // top, the newest at the bottom. The tip is narrow, so a layer gets its
    // share of the drop, not of its height: TENTHS are the heights that cut
    // the drop into ten equal parts.
    const DROP = 'M24 5C24 5 7 23 7 35a17 17 0 0 0 34 0C41 23 24 5 24 5Z', TENTHS = [5, 16.4, 21.5, 25.6, 29.1, 32.4, 35.6, 38.8, 42.2, 46, 52];
    function layered(colors) {
      const draw = (tag, set, into) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in set) n.setAttribute(k, set[k]); if (into) into.append(n); return n; };
      const svg = draw('svg', { class: 'hallc-drop', viewBox: '4 2 40 53', 'aria-hidden': 'true' }), line = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      draw('path', { d: DROP }, draw('clipPath', { id: 'hallcDrop' }, svg));
      const paint = draw('g', { 'clip-path': 'url(#hallcDrop)' }, svg); draw('path', { d: 'M0 0H48V56H0Z', fill: colors[0] || '#fffdf7' }, paint);
      colors.forEach((fill, i) => {
        const q = i / colors.length * 10, k = Math.floor(q); if (i) draw('path', { d: `M0 ${lerp(TENTHS[k], TENTHS[k + 1], q - k).toFixed(2)}q4-1.7 8 0t8 0 8 0 8 0 8 0 8 0V56H0Z`, fill }, paint);
      });
      draw('path', { ...line, d: DROP, stroke: '#5a3f30', 'stroke-width': 2.2, ...(colors.length ? {} : { 'stroke-dasharray': '3.4 3.6' }) }, svg);
      draw('path', { ...line, d: 'M13.5 36a10.5 10.5 0 0 0 5.5 8.5', stroke: '#fffdf7', 'stroke-width': 2.4 }, svg);
      return svg;
    }
    function drawColors() {
      drawSkins();
      const colors = (my.look.colors || []).filter(c => HEX.test(c)), n = colors.length, box = make('div', 'hallc-paint'), words = make('div'); body.append(box); box.append(layered(colors), words);
      const say = () => {
        words.textContent = ''; words.append(make('strong', '', n ? tr('hallClosetColorsCount', { n }) : tr('hallClosetColorsNone')), make('p', 'h-text', tr('hallClosetColorsHelp')));
        if (n && !my.paint) words.append(button({ cls: 'h-btn small', icon: 'drop', text: tr('hallClosetClear') }, ask));
      };
      // Asked again on the spot; the second tap of a double tap is no answer.
      function ask() {
        const since = performance.now(), keep = button({ cls: 'h-btn small', text: tr('hallClosetClearNo') }, () => { say(); words.lastElementChild.focus({ preventScroll: true }); });
        words.textContent = '';
        words.append(make('strong', '', tr('hallClosetClearAsk')), row(keep, button({ cls: 'h-btn small hallc-coral', text: tr('hallClosetClearYes') }, () => { if (performance.now() - since > 400) clear(); })));
        keep.focus({ preventScroll: true });
      }
      drawPatches();
      function clear() { my.look = { ...my.look, colors: [] }; drawBody(); tabs.color.focus({ preventScroll: true }); live.textContent = tr('hallClosetCleared'); sound.play('pop'); changed(); }
      say();
    }

    // The colour of its head, arms and feet: everybody has them all, each a small face of that colour.
    function drawSkins() {
      if (!H.SKINS) return;
      const nameOf = s => (CURRENT_LANG === 'ko' ? s.ko : s.en), box = make('div', 'hallc-skins'), head = make('strong', '', tr('hallClosetSkin')), called = make('span'), row = make('div', 'hallc-faces'); head.append(called);
      row.setAttribute('role', 'group'); row.setAttribute('aria-label', tr('hallClosetSkin'));
      const mark = () => { const now = H.SKINS.find(s => s.key === H.cleanSkin(my.look.skin)); called.textContent = nameOf(now); [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(H.SKINS[i] === now))); };
      for (const s of H.SKINS) {
        const b = button({ cls: 'hallc-face', label: nameOf(s) }, () => { if (H.cleanSkin(my.look.skin) === s.key) return; my.look = { ...my.look, skin: s.key }; mark(); live.textContent = tr('hallClosetSkinNow', { name: nameOf(s) }); sound.play('pop'); changed(); });
        b.title = nameOf(s); b.style.setProperty('--skin', s.color); b.style.setProperty('--cheek', s.cheek); b.append(make('i')); row.append(b);
      }
      mark(); box.append(head, row); body.append(box);
    }

    // The pieces of artworks sewn onto it, the newest first; pressing one takes it off.
    function drawPatches() {
      if (settings.hallPatternEnabled === false || !H.patches) return;
      const all = [...(my.look.patches || [])].reverse(), box = make('div', 'hallc-patches'), grid = make('div', 'hallc-pieces');
      box.append(make('strong', '', all.length ? tr('hallClosetPatches', { n: all.length }) : tr('hallClosetPatchesNone')), make('p', 'h-text', tr('hallClosetPatchesHelp', { n: H.MAX_PATCHES })));
      all.forEach((patch, i) => {
        const c = H.util.canvas(128, 128), b = button({ cls: 'hallc-piece', label: tr('hallClosetPatchOff', { n: i + 1 }) }, () => {
          my.look = { ...my.look, patches: my.look.patches.filter(p => p !== patch) }; drawBody(); live.textContent = tr('hallClosetPatchGone'); sound.play('pop'); changed();
          (body.querySelectorAll('.hallc-piece')[Math.min(i, all.length - 2)] || tabs.color).focus({ preventScroll: true });
        });
        b.textContent = ''; b.append(c, icon('close')); grid.append(b);
        H.patches.piece(patch).then(p => { if (!p) { b.hidden = true; return; } const g = c.getContext('2d'); g.translate(64, 64); H.patches.sew(g, p, H.patches.shape(patch), 56); });
      });
      if (all.length) box.append(grid); body.append(box);
    }

    // ---------- the portrait ----------
    function dropPhoto() { if (snap && snap.url) URL.revokeObjectURL(snap.url); snap = null; }
    function showPhoto(on) {
      tell('');
      photo.hidden = !on; scroller.hidden = on; back.hidden = !on; count.style.display = on ? 'none' : ''; if (!on) photo.textContent = '';
      title.textContent = tr(on ? 'hallClosetPhotoTitle' : 'hallClosetTitle');
    }
    function leavePhoto() { if (snap && snap.saving) return; dropPhoto(); showPhoto(false); nowRow.querySelector('.hallc-shoot').focus({ preventScroll: true }); }
    async function shoot() {
      if (!my.signedIn) { askSignIn('photo'); return; }
      const mine = snap = { blob: null, url: '', saving: false }, gone = () => snap !== mine || !my;
      showPhoto(true);
      const card = make('div', 'hallc-polaroid'), pane = make('div', 'hallc-pane'); pane.append(icon('camera')); card.append(pane, make('span', 'hallc-caption', new Date().toLocaleDateString(CURRENT_LANG)));
      const asMe = make('div', 'hallc-asme'), round = make('span', 'hallc-round'), note = tr('hallClosetPhotoRound');
      if (note !== 'hallClosetPhotoRound') asMe.append(make('p', '', note));       // an older language file without these words
      asMe.append(round, make('strong', '', H.data.myName() || me.name || tr('anonymous')));
      const words = make('p', 'hallc-ask', tr('hallClosetPhotoMaking')); words.setAttribute('role', 'status');
      const yes = button({ cls: 'h-btn main', icon: 'heart', text: tr('hallClosetPhotoYes') }, () => save(mine, yes, words)), no = button({ cls: 'h-btn', text: tr('hallClosetPhotoNo') }, leavePhoto);
      const keep = window.SaveImage && SaveImage.can() ? button({ cls: 'h-btn mint', icon: 'save', text: tr('hallClosetPhotoKeep') }, () => keepPhoto(mine)) : null; if (keep) keep.disabled = true;
      yes.disabled = true; photo.append(card, asMe, words, row(...[yes, keep, no].filter(Boolean))); el.focus({ preventScroll: true });
      try {
        const blob = await portrait(my.look, PHOTO); if (!blob) throw new Error('no picture'); if (gone()) return;
        mine.blob = blob; mine.url = URL.createObjectURL(blob);
        const im = new Image(), small = new Image(); im.alt = tr('hallClosetPhotoAlt'); small.alt = ''; im.src = small.src = mine.url;
        await Promise.all([im.decode(), small.decode()]); if (gone()) return;
        pane.textContent = ''; pane.append(im); round.append(small); card.classList.add('taken'); sound.play('pop');
        words.textContent = tr('hallClosetPhotoAsk'); yes.disabled = false; yes.focus({ preventScroll: true });
        // Made before it is asked for: a phone takes it from a fresh press only.
        if (keep) { keep.disabled = false; setTimeout(() => { if (!gone()) largeOf(mine).catch(() => {}); }, 400); }
      } catch (e) {
        console.error('hall portrait error:', e); if (gone()) return;
        toast(tr('hallClosetPhotoFailed')); leavePhoto();
      }
    }
    function largeOf(mine) {
      if (!mine.large) { mine.large = portrait(my.look, KEPT, true); mine.large.catch(() => { mine.large = null; }); }
      return mine.large;
    }
    async function keepPhoto(mine) {
      if (mine.saving || snap !== mine) return;
      SaveImage.tell(await SaveImage.save(() => largeOf(mine), SaveImage.name('weavo-character'), { title: tr('characterSaveTitle'), alt: tr('characterSaveAlt') }));
    }
    async function save(mine, yes, words) {
      if (mine.saving || snap !== mine) return;
      mine.saving = true; el.classList.add('saving'); yes.setAttribute('aria-busy', 'true'); words.textContent = tr('hallClosetPhotoSaving');
      let ok = false; try { ok = await saveAsMine(mine.blob); } catch (e) { console.error('hall portrait save error:', e); toast(tr('couldNotSaveTryAgain')); }
      mine.saving = false; el.classList.remove('saving'); yes.removeAttribute('aria-busy');
      if (ok) toast(tr('hallClosetPhotoSaved'));
      if (snap !== mine || !my) return;               // closed meanwhile
      if (ok) leavePhoto(); else words.textContent = tr('hallClosetPhotoAsk');
    }
    // As the profile dialog does it (js/auth.js): the same folder, the same
    // column, the same things told about it. A failed upload has said so itself.
    async function saveAsMine(blob) {
      if (H.mock) { await new Promise(r => setTimeout(r, 700)); return true; }
      const id = me.id, url = await uploadImage(new File([blob], 'character.jpg', { type: 'image/jpeg' })); if (!url) return false;
      let { data, error } = await sb.from('profiles').update({ avatar_url: url }).eq('id', id).select('id');
      if (!error && !(data && data.length)) ({ error } = await sb.from('profiles').insert({ id, avatar_url: url }));       // no row yet
      if (error) { console.error('hall portrait save error:', error); toast(tr('couldNotSaveTryAgain')); return false; }
      if (me.id !== id) return true;                  // signed out, or somebody else, meanwhile
      me.avatar = url; updateIdentityUI(); if (typeof window.onProfileSaved === 'function') window.onProfileSaved();
      return true;
    }

    return closet;
  }
})(window.Hall);
