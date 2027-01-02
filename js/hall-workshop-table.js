// Hall.workshopTable — the table of the little workshop (2026-12-28): what is in its drawers, the things that can be
// made of it, and what one does with a thing as soon as it is made. The agreement: js/hall-workshop-plan.js ("D").
// Needs i18n, auth.js (me), hall-viewer.js (Hall.ui), hall-workshop-plan.js, hall-workshop-data.js; the pictures are
// Hall.workshopTent.picture (materials, the wand), window.atelierItemPic and Hall.ui.item. A picture that is not there
// has a sticker in its place. Styles: css/hall-workshop.css, on top of .hallp (css/hall-panels.css).
//
// Hall.workshopTable.create(h) -> table       h: what js/hall.js lends to every screen (js/hall-cat-plan.js, THE SCREENS)
//   table.open() -> bool      false: not now (something else is open, or the room is changing)
//   table.close()             Back, Escape and the button in the corner. One step of Back, as h.cover() makes it
//   table.isOpen
//   table.onMade = key => {}  something has just been made
// Hall.workshopTable.picture(key, px) -> element      of a material, 'treat', 'fruit' or one of the things, also for other screens
//
// THE LUNCH (js/hall-picnic-plan.js) is one of the things while there are picnics. It lies here, in no bag, up to LUNCHES of them, and its card has a second
// button while there is one: spread the mat. h.picnic is Hall.picnic's own (js/hall-picnic.js): it finds the place, or says why there is none.
//
// NOBODY IS HURRIED. A thing I have not got everything for can be pressed all the same, and then the card says where such
// materials lie about; never how many are missing, and nothing here is ever for sale. A guest may look at all of it and is
// asked to sign in only when they press "make".
//
// Two panes lie in the sheet, the table and the thing that has been made. Both are there from the start, on layers of their
// own, and take turns: nothing gets a new layer while the sheet is open (Android, CLAUDE.md §7).
"use strict";
(function (H) {
  const FADE = 220, ARRIVE = 9000;
  const PLAIN = { twig: 'sprout', feather: 'sparkle', yarn: 'heart', cloth: 'hanger', paper: 'letter', treat: 'cat', fruit: 'fruit', box: 'gift', ball: 'puzzle', cake: 'cat', wand: 'sparkle', bed: 'home', lunch: 'cookie' };
  const of = f => (typeof f === 'function' ? f() : f);

  // A picture, `px` css pixels square, of a material, 'treat', 'fruit' or one of the things.
  function picture(key, px) {
    const { make, icon, item } = H.ui, box = make('span', 'hallws-pic'), t = H.workshopPlan.thing(key), tent = H.workshopTent; let pic = null;
    box.setAttribute('aria-hidden', 'true'); box.style.setProperty('--px', `${px}px`);
    try {
      if (key === 'treat') pic = item('cat_tuna', px);
      else if (t && t.item && window.hallItem(t.item)) pic = item(t.item, px);
      else if (t && t.item && window.atelierItem && window.atelierItem(t.item)) pic = window.atelierItemPic(t.item, px);
      else if (!(t && t.item) && key !== 'fruit' && tent && tent.picture) pic = tent.picture(key, px);
    } catch (e) { console.warn('workshop picture:', e); }
    box.append(pic || icon(PLAIN[key] || 'gift')); return box;
  }

  function create(h) {
    const P = H.workshopPlan, W = H.workshopData, { make, icon, button } = H.ui;
    const el = make('section', 'hallp hallws'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2');
    const panes = make('div', 'hallws-panes'), body = make('div', 'hallp-body hallws-table'), done = make('div', 'hallws-done'), aloud = make('span', 'hallu-sr');
    const back = button({ cls: 'h-round hallws-back', icon: 'back', label: tr('workshopBack') }, () => { h.sound.play('pop'); showTable(); });
    el.hidden = true; el.tabIndex = -1; title.id = 'hallwsTitle'; back.hidden = true; aloud.setAttribute('role', 'status');           // (always there: what is put into the page together with its words is not read out)
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
    head.append(back, title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close()), aloud);
    panes.append(body, done); sheet.append(head, panes); el.append(sheet); h.mount.append(el);

    let shown = false, hideTimer = 0, busy = null, note = null, greeting = '', visit = 0;          // note: { key, text }, on the card that was pressed
    const table = { onMade: null, open, close, get isOpen() { return shown; } };

    // ---------- who I am and what I have ----------
    const guest = () => !of(h.member), life = () => of(h.life), rooms = () => of(h.atelier), pal = () => { const l = life(), c = l && l.cat; return c && c.mine ? c : null; };
    const petName = () => { const l = life(); return (l && l.called) || ''; };
    const lunches = s => (s && Number(s.lunch) > 0 ? Number(s.lunch) : 0), picnic = () => { const p = of(h.picnic); return p && p.open ? p : null; };
    const lacking = t => Object.entries(t.takes).filter(([what, n]) => W.has(what) < n).map(([what]) => what);
    const amount = (what, n) => `${nameOf(what)} ${n}`, nameOf = what => (P.mat(what) ? P.say(P.mat(what).name) : tr(what === 'fruit' ? 'workshopFruit' : 'workshopTreat'));

    // ---------- opening and closing, as in Hall.panels ----------
    function open() {
      if (shown || !W || h.anyOpen() || h.moving()) return false;
      h.cover(); shown = true; visit++; clearTimeout(hideTimer); busy = note = null; aloud.textContent = ''; greeting = greet();
      paint(); showTable(true); el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); H.ui.sheet(el); h.sound.play('pop');
      H.ui.dialog(el, { onEscape: () => close() });
      const v = visit; Promise.resolve(W.load()).then(() => { if (shown && v === visit) { greeting = greet(); paint(); } }, () => {});
      return true;
    }
    function close() {
      if (!shown) return; shown = false; visit++; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; }, H.ui.still() ? 0 : FADE); h.uncover();
    }
    // A press beside the sheet closes it: begun and ended there.
    let pressed = false;
    el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    W && W.on(() => { if (shown) paint(); });
    document.addEventListener('weavo:authchange', () => { if (!shown || !W) return; const v = visit; Promise.resolve(W.load()).then(() => { if (shown && v === visit) { greeting = greet(); paint(); } }, () => {}); });

    // ---------- the table ----------
    function greet() {
      if (guest()) return tr('workshopHiGuest'); const s = W.state;
      if (s && P.MATS.every(m => !s.mats[m.key])) return tr('workshopHiNone');
      return tr(`workshopHi${1 + Math.floor(Math.random() * 3)}`);
    }
    function paint() {
      const held = document.activeElement && body.contains(document.activeElement) ? document.activeElement.closest('[data-key]') : null, at = held && document.activeElement.classList.contains('mint') ? 'mint' : 'h-btn:not(.mint)', scroll = body.scrollTop;
      const drawers = make('ul', 'hallws-drawers'), cards = make('ul', 'hallws-cards'), said = make('p', 'hallws-said');
      drawers.setAttribute('aria-label', tr('workshopDrawers')); cards.setAttribute('aria-label', tr('workshopThings')); said.append(make('span', '', greeting));
      const s = W.state;
      for (const m of P.MATS) {
        const n = s ? s.mats[m.key] || 0 : 0, d = make('li', `hallws-drawer${n ? '' : ' empty'}`), badge = make('span', 'h-badge', String(n));
        badge.setAttribute('aria-hidden', 'true'); d.append(picture(m.key, 46), make('span', 'hallws-name', P.say(m.name)), badge, make('span', 'hallu-sr', String(n))); drawers.append(d);
      }
      for (const t of P.things ? P.things(h.settings) : P.THINGS) cards.append(card(t, s));
      body.replaceChildren(said, drawers, cards); body.scrollTop = scroll;
      if (held) { const b = cards.querySelector(`[data-key="${held.dataset.key}"] button.${at}`) || cards.querySelector(`[data-key="${held.dataset.key}"] button`); if (b) b.focus({ preventScroll: true }); }
    }
    function card(t, s) {
      const li = make('li', 'hallws-card'), words = make('div', 'hallws-words'), needs = make('ul', 'hallws-needs'), mine = t.key === 'wand' && !!s && s.wand, packed = t.key === 'lunch' ? lunches(s) : 0, short = !guest() && !mine && lacking(t).length > 0;
      li.dataset.key = t.key; words.append(make('h3', '', P.say(t.name)), make('p', 'hallws-does', P.say(t.does)));
      if (mine) needs.append(chip(null));
      else for (const [what, n] of Object.entries(t.takes)) needs.append(chip(what, n, !guest() && W.has(what) >= n));
      const run = mine ? next(t.key) : null, b = mine ? button({ cls: 'h-btn mint', icon: run.icon, text: run.text }, () => { h.sound.play('pop'); run.go(); })
        : button({ cls: `h-btn ${short ? 'soft pale' : packed ? 'soft' : 'main'}`, icon: 'pencil', text: tr(busy === t.key ? 'workshopMaking' : 'workshopMake') }, () => press(t));
      if (!mine) b.setAttribute('aria-label', tr('workshopMakeThis', { thing: P.say(t.name) })); if (busy) b.setAttribute('aria-disabled', 'true');
      const pic = picture(t.key, 84), out = packed && picnic() ? next(t.key) : null, spread = out && button({ cls: 'h-btn mint', icon: out.icon, text: out.text }, () => { h.sound.play('pop'); out.go(); });
      if (packed) { const n = make('span', 'h-badge', `×${packed}`); n.setAttribute('aria-hidden', 'true'); pic.append(n); words.append(make('span', 'hallu-sr', String(packed))); }
      li.append(pic, words, needs, ...(spread ? [spread] : []), ...(mine && !run.does ? [] : [b]));
      const told = make('p', 'hallws-note'); if (note && note.key === t.key) told.textContent = note.text; li.append(told); return li;
    }
    function chip(what, n, enough) {
      const c = make('li', `hallws-chip${what && !enough ? ' few' : ''}`); if (!what) { c.append(icon('check'), make('span', '', tr('workshopHave'))); return c; }
      const pic = what === 'fruit' ? icon('fruit') : picture(what, 28), words = make('span', '', `×${n}`); words.setAttribute('aria-hidden', 'true');
      c.title = amount(what, n); c.append(pic, words, make('span', 'hallu-sr', amount(what, n))); if (enough) c.append(icon('check')); return c;
    }
    // Where such things lie about.
    function where(t) {
      const few = lacking(t), mats = few.filter(k => P.mat(k)), out = [], fill = H.folkLines ? H.folkLines.fill : null;
      if (mats.length) {
        const list = mats.map(k => tr(`workshopSome_${k}`)).join(', '), what = CURRENT_LANG === 'ko' && fill ? fill('{x:을를}', { x: list }) : list;
        if (h.settings.workshopSpills !== 0) out.push(tr('workshopFindGrass', { what })); const name = petName();
        if (pal()) out.push(tr('workshopFindCat', { name: CURRENT_LANG === 'ko' && fill ? fill('{x:이랑}', { x: name }) : name }));
      }
      if (few.includes('treat')) out.push(tr('workshopFindTreat')); if (few.includes('fruit')) out.push(tr('workshopFindFruit'));
      return out.join(' ');
    }
    function tellOn(key, text) { note = { key, text }; paint(); aloud.textContent = ''; setTimeout(() => { if (note && note.text === text) aloud.textContent = text; }, 60); const li = body.querySelector(`[data-key="${key}"]`); if (!li) return;
      const a = li.getBoundingClientRect(), b = body.getBoundingClientRect(); if (a.bottom > b.bottom - 12) body.scrollTop += Math.max(Math.min(a.bottom - b.bottom + 12, a.top - b.top - 12), li.lastElementChild.getBoundingClientRect().bottom - b.bottom + 12);          // (rather the words than the picture, where there is no room for both)
    }
    async function press(t) {
      if (busy) return; if (guest()) { h.ask('make', { thing: t.key }); return; }
      if (lacking(t).length) { h.sound.play('pop', 0.6); tellOn(t.key, where(t)); return; }
      const v = visit, by = me.id; busy = t.key; note = null; paint(); h.sound.play('pop');
      let r = null; try { r = await W.make(t.key); } catch (e) { console.error('workshop make error:', e); }
      busy = null; if (!r || !r.ok) {
        if (!shown || v !== visit) return; const why = r && r.reason; if (why === 'signin') { paint(); h.ask('make', { thing: t.key }); return; }
        tellOn(t.key, why === 'short' ? where(t) || tr('workshopLost') : tr({ has: 'workshopHave', full: t.key === 'lunch' ? 'workshopFullLunch' : 'workshopFull', off: 'workshopShut' }[why] || 'workshopLost')); return;
      }
      if (by !== me.id) return; if (H.tipsData) H.tipsData.did('workshop'); const things = (r.left && r.left.things) || {}, a = rooms();
      for (const key of Object.keys(things)) if (a && a.found) try { a.found(key); } catch (e) { console.warn('workshop atelier:', e); }
      joy(); if (table.onMade) try { table.onMade(t.key); } catch (e) { console.error('workshop onMade error:', e); }
      if (shown && v === visit) showMade(t); else h.say(tr('workshopMadeSay', { thing: P.say(t.name) }), 5);
    }
    function joy() {
      const f = of(h.folk), a = h.actors; if (f && f.once) try { Promise.resolve(f.once(P.KEEPER, 'glad')).catch(() => {}); } catch (e) { console.warn('workshop keeper:', e); }
      if (!h.reduced && !a.me.busy && !a.me.walking) a.gesture(null, 'cheer'); else h.sound.play('glee', 0.8);
    }

    // ---------- the thing that has been made ----------
    // The one thing to do with it now. does: there is something to do; else it is put away until there is.
    function next(key) {
      const t = P.thing(key), away = line => ({ does: false, icon: 'check', text: tr('workshopKeep'), line: tr(line), go: () => close() }), a = rooms(), l = life(), m = of(h.mates);
      if (key === 'cake') return pal() && l.bag ? { does: true, icon: 'cat', text: tr('workshopGive'), go: () => after(() => l.bag(t.item, { own: true })) } : away('workshopKeepCake');
      if (key === 'wand') return pal() && m && m.wand ? { does: true, icon: 'sparkle', text: tr('workshopRun'), go: () => after(() => { if (!m.wand()) h.say(tr('workshopRunLater'), 5); }) } : away(pal() ? 'workshopRunLater' : 'workshopKeepWand');
      if (key === 'lunch') { const p = picnic(); return p ? { does: true, icon: 'people', text: tr('picnicOpen'), go: () => after(() => p.open()) } : away('workshopKeepLunch'); }
      const home = of(h.homeOf); if (!a || !a.on || !home) return away('workshopKeepThing');
      return { does: true, icon: 'home', text: tr('workshopPut'), go: () => after(() => { h.goTo(home); there(home, () => h.say(tr('workshopPutHow'), 8)); }) };
    }
    // (The sheet is gone first, and its step of Back with it.)
    function after(f) { close(); setTimeout(() => { if (!h.anyOpen() && !h.moving()) f(); }, 60); }
    function there(id, f, until = performance.now() + ARRIVE) { setTimeout(() => { const r = h.room(); if (r && r.id === id && !h.moving()) f(); else if (performance.now() < until) there(id, f, until); }, 400); }
    function showMade(t) {
      const n = next(t.key), stage = make('div', 'hallws-stage'), b = button({ cls: 'h-btn main', icon: n.icon, text: n.text }, () => { h.sound.play('pop'); n.go(); });
      title.textContent = tr('workshopMadeTitle', { thing: P.say(t.name) }); back.hidden = false;
      stage.append(icon('sparkle'), picture(t.key, 168), icon('sparkle')); const line = make('p', 'hallws-said'); line.append(make('span', '', tr(`workshopMade_${t.key}`)));
      done.replaceChildren(stage, line, ...(n.line ? [make('p', 'hallws-then', n.line)] : []), b);
      body.inert = true; done.inert = false; done.scrollTop = 0; el.classList.add('made'); b.focus({ preventScroll: true });
    }
    function showTable(first = false) {
      const key = !first && el.classList.contains('made'); el.classList.remove('made'); back.hidden = true; body.inert = false; done.inert = true; title.textContent = tr('workshopTitle');
      if (key) { paint(); el.focus({ preventScroll: true }); }
    }
    return table;
  }
  H.workshopTable = { create, picture };
})(window.Hall = window.Hall || {});
