// Hall.gardenPots — my box of potted plants (the garden, 2026-12-27; what it is
// for: js/hall-garden-plan.js, POTS). Needs i18n, hall-core.js,
// hall-garden-plan.js, hall-viewer.js (Hall.ui), hall-garden-ui.js (its words
// and drawings). Used by js/hall-garden.js only. Styles: css/hall-garden.css
// (.hallg-pots …), on top of the menu's sheet (.hallp, css/hall-panels.css).
//
// Hall.gardenPots.create({ root, mount, sound, load, places, onTake, onGone, }) -> box
//        load()          → Promise of { ok, max, pots: [Plant] }, the one lifted last first
//        places(plant)   → Promise of [{ zone, title, n, here }]: where it could go, and how many free places of its size are there
//        onTake(plant, zone)   it is to be planted there: the box is closed already
//        onGone(plant)   → Promise of '' when it is gone for good, else of words why not
//   box.open() · box.close() · box.isOpen · box.onClose = () => {}      once, however it was closed
//
// Two pages in one sheet: all of them, and one of them — where it can go, and at
// the very end how to be rid of it, asked once more in the same place. The
// button at the top left leads back; Escape and Back close all of it, as with
// the map and a plant's card, whose step of Back it shares.
"use strict";
(function (H) {
  if (!H.gardenUi || !H.gardenUi.draw) return;           // without it plants stay where they are
  const P = H.gardenPlan, { make, icon, button } = H.ui, { words, draw } = H.gardenUi, FADE = 220;      // FADE: as in css/hall-panels.css (.hallp)
  H.gardenPots = { create };

  const grown = p => p.stage >= p.max, sizeOf = p => P.ON[P.KINDS[p.kind].size];
  const line = p => (grown(p) ? tr('gardenMapGrownLine') : p.max - p.stage === 1 ? tr('gardenLeftOne') : tr('gardenLeft', { n: p.max - p.stage }));
  const POT = '<g fill="none" stroke="#5a3f30" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path fill="#ef9a78" d="M12 10H38L34.500 29Q34 32 31 32H19Q16 32 15.500 29Z"/><path fill="#ffb596" d="M10 3H40Q42.500 3 42.500 5.500V8.500Q42.500 11 40 11H10Q7.500 11 7.500 8.500V5.500Q7.500 3 10 3Z"/><path stroke="#fffdf7" stroke-width="2.400" d="M18 17L19 24"/></g>';
  // The plant as on its card, in a little pot.
  function picture(p) { const box = make('span', 'hallg-potpic'); box.setAttribute('aria-hidden', 'true'); box.append(draw.emblem(p), draw.svg('0 0 50 34', POT)); return box; }

  function create({ root, mount = null, sound = null, load, places, onTake, onGone, }) {
    const pop = () => { if (sound) sound.play('pop'); };
    const el = make('section', 'hallp hallg-pots'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2'), body = make('div', 'hallp-body'), said = make('p', 'hallu-sr');
    const back = button({ cls: 'h-round hallg-back', icon: 'back', label: tr('gardenBoxBack') }, () => { if (busy) return; pop(); const was = one; one = null; fill(); focus(was && `p${was.id}`); }), sign = icon('pot');
    el.hidden = true; el.tabIndex = -1; title.id = 'hallgPotsTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id); said.setAttribute('role', 'status');
    head.append(back, sign, title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body, said); el.append(sheet); (mount || root.querySelector('.hall-panels') || root).append(el);

    let open = false, state = null, one = null, where = null, asks = false, busy = false, refused = '', leaving = null, turn = 0, hideTimer = 0;      // state: what load() said; one: the plant that is looked at; where: what places() said of it
    const box = { open: show, close, get isOpen() { return open; }, onClose: null };
    const focus = key => { const b = key && body.querySelector(`[data-key="${key}"]`); (b || el).focus({ preventScroll: true }); };
    const note = (text, busy) => { const n = make('p', `hallg-note${busy ? ' busy' : ''}`, text); if (busy) n.setAttribute('role', 'status'); return n; };

    function fill() {
      back.hidden = !one; sign.hidden = !!one; body.replaceChildren(); body.scrollTop = 0;
      if (!state) { title.textContent = tr('gardenBox'); body.append(note(tr('gardenBoxLoading'), true)); return; }
      if (!state.ok) { title.textContent = tr('gardenBox'); body.append(note(tr('gardenBoxFailed'))); return; }
      if (one) { single(one); return; }
      title.textContent = `${tr('gardenBox')} ${state.pots.length}/${state.max}`;
      if (!state.pots.length) { const none = make('div', 'hallg-potnone'); none.append(icon('pot'), make('p', 'h-text', tr('gardenBoxEmpty'))); body.append(none); return; }
      const list = make('ul', 'hallg-potlist');
      for (const p of state.pots) {
        const li = make('li'), b = button({ cls: 'hallg-potted', label: `${words.what(p)}. ${line(p)}` }, () => { pop(); look(p); }); b.dataset.key = `p${p.id}`;
        b.append(picture(p), make('strong', '', words.what(p)), make('small', '', line(p))); li.append(b); list.append(li);
      }
      body.append(make('p', 'h-text', tr('gardenBoxPick')), list);
    }
    function look(p) {
      one = p; where = null; asks = false; refused = ''; fill(); el.focus({ preventScroll: true }); const it = ++turn;
      places(p).catch(e => { console.error('garden places error:', e); return []; }).then(r => { if (it !== turn || one !== p) return; where = r; const held = body.contains(document.activeElement) && document.activeElement.dataset.key; fill(); if (held) focus(held); else el.focus({ preventScroll: true }); said.textContent = r.some(k => k.n) ? '' : r.map(k => k.why).filter(Boolean).join(' ') || tr('gardenPotNowhere'); });
    }
    function single(p) {
      title.textContent = words.what(p); const top = make('div', 'hallg-potone'), text = make('div');
      text.append(make('strong', '', line(p)), make('p', '', tr('gardenPotSize_' + sizeOf(p)))); if (p.count > 0) text.append(make('p', '', words.works(p))); top.append(picture(p), text); body.append(top);
      const go = make('div', 'hallg-where'); body.append(go);
      if (!where) go.append(note(tr('gardenPotLooking'), true));
      else {
        for (const k of where.filter(k => k.n)) {
          const b = button({ cls: `h-btn ${k.here ? 'main' : 'mint'}`, icon: k.here ? 'sprout' : 'walk', text: '' }, () => { if (busy) return; pop(); close(); onTake(p, k.zone); }); b.dataset.key = `z${k.zone}`;
          b.lastChild.append(k.here ? tr('gardenPotHereGo') : tr('gardenPotThere', { title: k.title }), make('small', '', tr(k.n === 1 ? 'gardenPotFreeOne' : 'gardenPotFree', { n: k.n }))); go.append(b);
        }
        const none = where.filter(k => !k.n); if (none.length === where.length && !none.some(k => k.why)) go.append(note(tr('gardenPotNowhere'))); else for (const k of none) go.append(note(k.why || tr('gardenPotFull0', { title: k.title })));       // (why: of my own yard, and what to do about it)
      }
      // Away with it.
      const end = make('div', `hallg-potend${asks ? ' asks' : ''}`); body.append(end);
      if (!asks) { const b = button({ cls: 'hallg-rid', text: tr('gardenPotRid') }, () => { pop(); asks = true; fill(); body.scrollTop = body.scrollHeight; focus('no'); }); b.dataset.key = 'rid'; end.append(b); return; }
      const say = make('p', '', refused || tr('gardenPotRidText')), row = make('div', 'hallg-liftrow'); say.setAttribute('role', 'status');
      const no = button({ cls: 'h-btn small mint', text: tr('gardenPotRidNo') }, () => { if (busy) return; pop(); asks = false; refused = ''; fill(); focus('rid'); }), yes = button({ cls: 'h-btn small coral', text: tr('gardenPotRidYes') }, async () => {
        if (busy) return; busy = true; pop(); yes.setAttribute('aria-disabled', 'true'); let why = '';
        leaving = onGone(p).catch(e => { console.error('garden pot error:', e); return tr('gardenPotFailed'); }); why = await leaving; leaving = null; busy = false;
        if (one !== p) { if (why && open) said.textContent = why; return; }              // (closed meanwhile; opened again it has waited for this)
        if (why) { refused = why; fill(); body.scrollTop = body.scrollHeight; focus('yes'); return; }
        one = null; await read(); if (!open) return; fill(); el.focus({ preventScroll: true }); said.textContent = tr('gardenPotRidDone');
      });
      no.dataset.key = 'no'; yes.dataset.key = 'yes'; if (busy) yes.setAttribute('aria-disabled', 'true'); row.append(no, yes); end.append(make('strong', '', tr('gardenPotRidSure')), say, row);
    }

    async function read() { const it = ++turn, r = await load(); if (it === turn) state = r; }
    async function show() {
      if (open) return; open = true; one = where = null; asks = false; refused = ''; state = null; clearTimeout(hideTimer); said.textContent = ''; fill();
      el.hidden = false; void el.offsetWidth; el.classList.add('on'); H.ui.dialog(el, { onEscape: close }); if (leaving) await leaving; await read(); if (open && !one) { fill(); }
    }
    function close() {
      if (!open) return; open = false; turn++; one = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; body.replaceChildren(); }, H.ui.still() ? 0 : FADE); if (box.onClose) box.onClose();
    }
    // A press beside the sheet closes it: begun and ended there, and not a drag.
    let pressed = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    return box;
  }
})(window.Hall);
