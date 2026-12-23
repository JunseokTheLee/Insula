// Hall.closet — dressing the doll, and its portrait as my profile picture
// (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-viewer.js (Hall.ui). Styles: css/hall-panels.css
// (.hallc).
//
// Hall.closet.create({ mount, sound, portrait }) -> closet
//   portrait(look, size) => Promise<Blob>   a square JPEG of the doll (Hall.doll.portrait)
//   closet.open({ look, items, signedIn, ready })   items: Map<key, qty> (hall-data.js)
//   closet.close() · closet.isOpen
//   closet.setLook(look)         the look changed by itself while it is open (a colour soaked in)
//   closet.onLook = look => {}   every change, at once; the caller dresses the doll in the hall,
//                                saves it and tells the others. The hall's camera stands in front of
//                                the doll while the closet is open (world.closeUp), so the closet
//                                itself draws no doll: it is a sheet over the lower 52 % of an upright
//                                screen, or the right 400 px of a wide one (width > height). The world
//                                puts the doll in the middle of what is left.
//   closet.onClose = () => {}
//
// A page of a sticker book: on top the three things worn now, under them one
// coloured tab per place on the body and one for the paint in its clothes,
// then big pictures to choose from. A tap puts something on, another takes it
// off. What is not mine yet follows as pale outlines, after a word on how to
// get it: play one of the two games.
// The portrait is shown first, as a snapshot, and becomes the profile picture
// only when that is confirmed.
"use strict";
(function (H) {
  const { make, icon, button, item, still } = H.ui;
  H.closet = { create };

  // slot, its icon, its name
  const KINDS = [['head', 'hat', 'hallClosetHead'], ['face', 'glasses', 'hallClosetFace'], ['neck', 'bow', 'hallClosetNeck'], ['color', 'drop', 'hallClosetColors']];
  const WEAR = KINDS.slice(0, 3), SLIDE = 280;           // SLIDE: as in css/hall-panels.css (.hallc)
  const HEX = /^#[0-9a-f]{6}$/i, PHOTO = 512;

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
      <p class="hallu-sr" role="status"></p>`;
    mount.append(el);
    const $ = s => el.querySelector(s);
    const scroller = $('.hallc-scroll'), nowRow = $('.hallc-now'), tabRow = $('.hallc-tabs'), body = $('.hallc-body');
    const photo = $('.hallc-photo'), back = $('.hallc-back'), title = $('#hallcTitle'), count = $('.hallc-count'), live = $('.hallu-sr');

    let my = null;                  // what is open: { look, items, signedIn, ready }
    let tab = 'head', settings = {}, hideTimer = 0;
    let snap = null;                // the portrait being looked at: { blob, url, saving }
    getSiteSettings().then(s => { settings = s; });

    const closet = { onLook: null, onClose: null, get isOpen() { return !!my; }, open, close, setLook(look) { if (my) { my.look = { ...look }; if (!snap) draw(); } } };

    // ---------- opening and closing ----------
    function open({ look, items, signedIn, ready }) {
      const fresh = !my; my = { look: { ...look }, items, signedIn, ready }; H.ui.sheet(el);
      clearTimeout(hideTimer); dropPhoto(); showPhoto(false); draw(); el.hidden = false; scroller.scrollTop = 0;       // a hidden box keeps its old scroll position
      if (!fresh) return;
      live.textContent = ''; void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: () => (snap ? leavePhoto() : close()) });
    }
    function close() {
      if (!my) return;
      my = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; dropPhoto(); body.textContent = ''; }, still() ? 0 : SLIDE);
      if (closet.onClose) closet.onClose();
    }
    $('.hallc-x').onclick = close; back.onclick = () => leavePhoto();

    // ---------- what the doll wears now ----------
    const worn = slot => (window.hallItem(my.look[slot]) ? my.look[slot] : null);
    const pockets = {}, tabs = {};
    for (const [slot, picture, name] of WEAR) {
      const b = pockets[slot] = button({ cls: 'h-tile hallc-pocket' }, () => { if (worn(slot)) wear(slot, worn(slot)); else choose(slot, true); });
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
      const all = window.HALL_ITEMS.filter(i => i.slot !== 'snack'), have = all.filter(i => my.items.get(i.key) > 0).length;
      count.hidden = my.signedIn && !my.ready;
      count.children[1].textContent = have; count.children[2].textContent = `/${all.length}`; count.setAttribute('aria-label', tr('hallClosetCount', { n: have, total: all.length }));
      for (const [slot] of WEAR) drawPocket(slot);
      drawBody();
    }
    function choose(slot, byPocket) {
      if (tab !== slot) { tab = slot; drawBody(); }
      // The choice starts right under the tabs, however far down the last one was.
      const top = Math.max(0, body.offsetTop - tabRow.offsetHeight);
      if (scroller.scrollTop > top || byPocket) scroller.scrollTo({ top, behavior: byPocket && !still() ? 'smooth' : 'auto' });
      if (byPocket) tabs[slot].focus({ preventScroll: true });
    }

    // ---------- choosing ----------
    function drawBody() {
      for (const [slot] of KINDS) tabs[slot].setAttribute('aria-pressed', String(slot === tab));
      body.textContent = ''; body.dataset.slot = tab;
      if (tab === 'color') { drawColors(); return; }
      const list = window.HALL_ITEMS.filter(i => i.slot === tab), mine = list.filter(i => my.items.get(i.key) > 0), rest = list.filter(i => !(my.items.get(i.key) > 0));
      if (mine.length) body.append(grid(mine.map(tile))); else body.append(make('p', 'hallc-none', tr('hallClosetNone')));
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
    function wear(slot, key) {
      const on = my.look[slot] === key ? null : key; my.look = { ...my.look, [slot]: on };
      for (const b of body.querySelectorAll('button.h-tile')) if (b.dataset.slot === slot) b.setAttribute('aria-pressed', String(b.dataset.key === on));
      const chosen = on && body.querySelector(`button.h-tile[data-key="${key}"]`); if (chosen) hop(chosen);
      drawPocket(slot); hop(pockets[slot]);
      live.textContent = on ? tr('hallClosetPutOn', { item: window.hallItemName(key) }) : tr('hallClosetTookOff', { item: window.hallItemName(key) });
      sound.play('pop'); changed();
    }
    function changed() { if (closet.onLook) closet.onLook({ ...my.look }); }

    function howToGet(n) {
      const box = make('div', 'hallc-get'), words = make('div'); box.append(icon('gift'), words);
      if (my.signedIn && !my.ready) { words.append(make('strong', '', tr('hallClosetNotReady'))); return box; }
      words.append(make('strong', '', tr('hallClosetMissing', { n })));
      if (!my.signedIn) { words.append(make('span', 'h-text', tr('hallClosetSignIn'))); box.append(row(button({ cls: 'h-btn small main', icon: 'login', text: tr('hallPanelSignIn') }, () => openAuthModal()))); return box; }
      if (settings.hallItemsEnabled === false) return box;       // the games give nothing at the moment
      const games = [];
      if (settings.gameEnabled !== false) games.push(link(`/${CURRENT_LANG}/game?g=find`, 'puzzle', 'hallGameFind'));
      if (settings.pixelGameEnabled !== false) games.push(link(`/${CURRENT_LANG}/coloring`, 'palette', 'hallGameColor'));
      if (games.length) { words.append(make('span', 'h-text', tr('hallClosetEarn'))); box.append(row(...games)); }
      return box;
    }
    function row(...inside) { const r = make('div', 'hallc-row'); r.append(...inside); return r; }
    function link(href, picture, name) { const a = make('a', 'h-btn small'); a.href = href; a.append(icon(picture), make('span', '', tr(name))); return a; }

    // ---------- the paint in its clothes ----------
    function drop(color, i) {
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 48 56'); svg.style.setProperty('--i', i);
      for (const [d, set] of [['M24 5C24 5 7 23 7 35a17 17 0 0 0 34 0C41 23 24 5 24 5Z', { fill: color, stroke: '#5a3f30', 'stroke-width': 3.2, 'stroke-linejoin': 'round' }], ['M15 35a9.5 9.5 0 0 0 6 8.5', { fill: 'none', stroke: '#fffdf7', 'stroke-width': 3.6, 'stroke-linecap': 'round' }]]) {
        const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); for (const k in set) p.setAttribute(k, set[k]); svg.append(p);
      }
      return svg;
    }
    function drawColors() {
      const colors = (my.look.colors || []).filter(c => HEX.test(c)), box = make('div', 'hallc-paint'); body.append(box);
      if (colors.length) { const d = make('div', 'hallc-drops'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', tr('hallClosetColorsCount', { n: colors.length })); d.append(...colors.map(drop)); box.append(d); }
      else box.append(make('p', 'hallc-none', tr('hallClosetColorsNone')));
      box.append(make('p', 'h-text', tr('hallClosetColorsHelp')));
      if (!colors.length) return;
      const foot = row(button({ cls: 'h-btn small', icon: 'drop', text: tr('hallClosetClear') }, ask)); box.append(foot);
      // Asked again on the spot. "Keep them" comes to lie under the finger, so
      // a double tap clears nothing.
      function ask() {
        foot.textContent = ''; foot.classList.add('asking');
        const keep = button({ cls: 'h-btn small', text: tr('hallClosetClearNo') }, () => { drawBody(); body.querySelector('.hallc-row button').focus({ preventScroll: true }); });
        foot.append(make('p', '', tr('hallClosetClearAsk')), keep, button({ cls: 'h-btn small hallc-coral', text: tr('hallClosetClearYes') }, clear)); keep.focus({ preventScroll: true });
      }
      function clear() { my.look = { ...my.look, colors: [] }; drawBody(); tabs.color.focus({ preventScroll: true }); live.textContent = tr('hallClosetCleared'); sound.play('pop'); changed(); }
    }

    // ---------- the portrait ----------
    function dropPhoto() { if (snap && snap.url) URL.revokeObjectURL(snap.url); snap = null; }
    function showPhoto(on) {
      photo.hidden = !on; scroller.hidden = on; back.hidden = !on; count.style.display = on ? 'none' : ''; if (!on) photo.textContent = '';
      title.textContent = tr(on ? 'hallClosetPhotoTitle' : 'hallClosetTitle');
    }
    function leavePhoto() { if (snap && snap.saving) return; dropPhoto(); showPhoto(false); nowRow.querySelector('.hallc-shoot').focus({ preventScroll: true }); }
    async function shoot() {
      if (!my.signedIn) { toast(tr('hallClosetPhotoSignIn')); openAuthModal(); return; }
      const mine = snap = { blob: null, url: '', saving: false };
      showPhoto(true);
      const card = make('div', 'hallc-polaroid'), pane = make('div', 'hallc-pane'); pane.append(icon('camera')); card.append(pane, make('span', 'hallc-caption', me.username || me.name || tr('anonymous')));
      const words = make('p', 'hallc-ask', tr('hallClosetPhotoMaking')); words.setAttribute('role', 'status');
      const yes = button({ cls: 'h-btn main', icon: 'heart', text: tr('hallClosetPhotoYes') }, () => save(mine, yes, words)), no = button({ cls: 'h-btn', text: tr('hallClosetPhotoNo') }, leavePhoto);
      yes.disabled = true; photo.append(card, words, row(yes, no)); el.focus({ preventScroll: true });
      try {
        const blob = await portrait(my.look, PHOTO); if (!blob) throw new Error('no picture'); if (snap !== mine) return;
        mine.blob = blob; mine.url = URL.createObjectURL(blob);
        const im = new Image(); im.alt = tr('hallClosetPhotoAlt'); im.src = mine.url; await im.decode(); if (snap !== mine) return;
        pane.textContent = ''; pane.append(im); card.classList.add('taken'); sound.play('pop');
        words.textContent = tr('hallClosetPhotoAsk'); yes.disabled = false; yes.focus({ preventScroll: true });
      } catch (e) {
        console.error('hall portrait error:', e); if (snap !== mine) return;
        toast(tr('hallClosetPhotoFailed')); leavePhoto();
      }
    }
    async function save(mine, yes, words) {
      if (mine.saving || snap !== mine) return;
      mine.saving = true; el.classList.add('saving'); yes.setAttribute('aria-busy', 'true'); words.textContent = tr('hallClosetPhotoSaving');
      let ok = false; try { ok = await saveAsMine(mine.blob); } catch (e) { console.error('hall portrait save error:', e); toast(tr('couldNotSaveTryAgain')); }
      mine.saving = false; el.classList.remove('saving'); yes.removeAttribute('aria-busy');
      if (ok) toast(tr('hallClosetPhotoSaved'));
      if (snap !== mine) return;                      // closed meanwhile
      if (ok) leavePhoto(); else words.textContent = tr('hallClosetPhotoAsk');
    }
    // As the profile dialog does it (js/auth.js): the same folder, the same
    // column, the same things told about it. A failed upload has said so itself.
    async function saveAsMine(blob) {
      if (H.mock) { await new Promise(r => setTimeout(r, 700)); return true; }
      const id = me.id, url = await uploadImage(new File([blob], 'character.jpg', { type: 'image/jpeg' })); if (!url) return false;
      let { data, error } = await sb.from('profiles').update({ avatar_url: url }).eq('id', id).select('id');
      if (!error && !(data && data.length)) ({ error } = await sb.from('profiles').upsert({ id, avatar_url: url }));       // no row yet
      if (error) { console.error('hall portrait save error:', error); toast(tr('couldNotSaveTryAgain')); return false; }
      if (me.id !== id) return true;                  // signed out, or somebody else, meanwhile
      me.avatar = url; updateIdentityUI(); if (typeof window.onProfileSaved === 'function') window.onProfileSaved();
      return true;
    }

    return closet;
  }
})(window.Hall);
