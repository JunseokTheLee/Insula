// Hall.atelierVillage — the atelier village (아뜰리에 마을, 2026-12-26): the
// ateliers whose owners have opened them to everybody and do not mind being
// listed, to look through and to go and see. Needs i18n, common.js, auth.js, hall-core.js,
// hall-viewer.js (Hall.ui). Styles: css/hall-atelier-village.css and the
// menu's sheet (.hallp, css/hall-panels.css). Made and used by
// js/hall-atelier.js only.
//
// Hall.atelierVillage.create({ mount, sound, data, cover, uncover, here(), onVisit(ids), onHome() }) -> village
//      data      Hall.atelierData: village() -> { ok, homes: [{ person: { id, name, avatar }, things, level, photos, at,
//                follow }], me: { who, listed, told } | null }, without mine · list(on) -> { ok }
//      here()    the id of the owner whose atelier I am in, or null
//      onVisit   go and see the first of these that lets me in · onHome   to my own
//   village.open() · village.close() · village.isOpen
//   await village.around(d)   the owners after (d 1) or before (-1) the one I am with, in the order of the list
//   village.peek(d)           the name of the first of them, without asking: '' while it is not known, null: there is no other
//   village.been(id)          I am in there now: drawn again only after all the others
//   village.gone(id)          it has been shut meanwhile · village.stale()  the list is to be read again
//   await village.list(on)    → { ok, me: { who, listed, told } }   put mine on the list, or take it off
//
// There are no ranks in here, no numbers of visitors and nothing about who is
// liked best: the people I follow come first, then whoever has furnished last.
"use strict";
(function (H) {
  H.atelierVillage = { create };
  const { make, icon, button, face, dialog, endDialog, still } = H.ui;
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const FRESH = 60000;              // ms the list is good for when the window is opened again
  const KEEP = 900000;              // …and while going from one to the next: read again on the way, one would come twice
  const TRAIL = 'weavo.hall.village';                      // where I have been in this tab, the last one at the end

  function create({ mount, sound, data, cover, uncover, here, onVisit, onHome }) {
    // ---------- the list ----------
    let had = null, asking = null;                         // had: { by, at, homes, me }
    const who = () => me.id || '', known = age => (had && had.by === who() && performance.now() - had.at < age ? had : null);
    async function load(age = FRESH) {
      const k = known(age); if (k) return k; const by = who(); if (asking && asking.by === by) return asking.done;
      const done = (async () => {
        let r = null; try { r = await data.village(); } catch (e) { console.error('atelier village error:', e); }
        const live = asking && asking.done === done; if (live) asking = null; if (!r || !r.ok || by !== who()) return null;
        const seen = new Set(), homes = (r.homes || []).filter(h => h && h.person && h.person.id && !seen.has(h.person.id) && seen.add(h.person.id) && !isUserBlocked(h.person.id));
        const k = { by, at: performance.now(), homes, me: r.me || null }; if (live) had = k; return k;
      })(); asking = { by, done }; return done;
    }
    function ring(k, d) {
      const ids = k.homes.map(h => h.person.id), i = ids.indexOf(here()), n = ids.length; if (i < 0) return d > 0 ? ids : ids.reverse();
      return Array.from({ length: n - 1 }, (_, j) => ids[(i + d * (j + 1) + n * n) % n]);
    }
    async function around(d) { const k = await load(KEEP); return k ? ring(k, d) : null; }
    function peek(d) { const k = known(KEEP); if (!k) return ''; const id = ring(k, d)[0], home = id && k.homes.find(h => h.person.id === id); return home ? home.person.name || '' : null; }
    function gone(id) { if (had) had.homes = had.homes.filter(h => h.person.id !== id); }
    async function list(on) {
      try { const r = await data.list(on); if (r.ok) stale(); return r; } catch (e) { console.error('atelier village error:', e); return { ok: false }; }
    }
    function stale() { had = null; asking = null; }

    // ---------- just any of them ----------
    const trail = () => { try { const l = JSON.parse(sessionStorage.getItem(TRAIL)); return Array.isArray(l) ? l.map(String) : []; } catch (e) { return []; } };
    let steps = trail();
    function been(id) { steps = [...steps.filter(s => s !== id), id].slice(-60); try { sessionStorage.setItem(TRAIL, JSON.stringify(steps)); } catch (e) { /* only for as long as this page is open */ } }
    // First those I have not seen, in any order; then the others, the one I was in longest ago first. The one I have just
    // come from only when there is nothing else, and never the one I am in.
    function anywhere(k) {
      const ids = k.homes.map(h => h.person.id).filter(id => id !== here()), fresh = ids.filter(id => !steps.includes(id));
      for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
      return [...fresh, ...steps.filter(id => ids.includes(id))];
    }

    // ---------- the window ----------
    let el = null, body = null, shown = false, turn = 0, timer = 0;
    function build() {
      el = make('section', 'hallp hallvl'); const sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2', '', tr('villageTitle')); body = make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; title.id = 'hallvlTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
      head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); mount.append(el);
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    }
    function open() {
      if (shown) return; if (!el) build(); shown = true; clearTimeout(timer); cover();
      el.hidden = false; void el.offsetWidth; el.classList.add('on'); dialog(el, { onEscape: close }); fill(); body.scrollTop = 0;
    }
    function close() {
      if (!shown) return; shown = false; turn++; el.classList.remove('on'); endDialog(el); timer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); uncover();
    }
    const chosen = go => () => { sound.play('pop'); close(); go(); };
    async function fill() {
      const mark = ++turn; let k = known(FRESH);
      if (!k) { const wait = make('p', 'h-text hallvl-word', tr('villageLoading')); wait.setAttribute('role', 'status'); body.replaceChildren(wait); k = await load(); if (mark !== turn) return; }
      if (!k) { body.replaceChildren(word('villageFailed', button({ cls: 'h-btn main', icon: 'back', text: tr('villageAgain') }, fill))); return; }
      const parts = [];
      if (!k.homes.length) {
        const mineOpen = !!k.me && k.me.who === 'all'; parts.push(word(!mineOpen ? 'villageNone' : k.me.listed ? 'villageOnlyMine' : 'villageHidden', button({ cls: 'h-btn main', icon: 'home', text: tr('villageMine') }, chosen(onHome))));
      } else {
        const top = make('div', 'hallvl-top'); top.append(make('p', 'h-text', tr('villageText')));
        if (anywhere(k).length) top.append(button({ cls: 'h-btn main', icon: 'walk', text: tr('villageAny') }, chosen(() => onVisit(anywhere(k))))); parts.push(top);
      }
      if (k.homes.length) { const ul = make('ul', 'hallvl-homes'); ul.append(...k.homes.map(card)); parts.push(ul); }
      body.replaceChildren(...parts);
    }
    function word(key, b) { const box = make('div', 'hallvl-none'); box.append(icon('home'), make('p', 'h-text', tr(key)), b); return box; }
    // The whole card is one button: easy to hit, and one stop for a keyboard.
    function card(h) {
      const { person: p, things, photos, follow } = h, inside = p.id === here(), name = p.name || tr('atelierRoom'), li = make('li');
      const facts = [tr(things === 1 ? 'villageThing' : 'villageThings', { n: things || 0 }), photos ? tr(photos === 1 ? 'villagePhoto' : 'villagePhotos', { n: photos }) : ''].filter(Boolean).join(' · '), go = tr(inside ? 'hallPanelHereShort' : 'villageGo');
      const b = button({ cls: 'hallvl-home', label: [name, follow ? tr('villageFollow') : '', facts, go].filter(Boolean).join(', ') }, chosen(() => { if (!inside) onVisit([p.id]); }));
      const words = make('span', 'hallvl-words'), photo = make('span', 'hallvl-face'); photo.append(face(p.name || '?', p.avatar)); if (follow) photo.append(icon('heart'));
      words.append(make('strong', '', name), make('small', '', facts)); b.append(photo, words, make('span', `hallvl-go${inside ? ' here' : ''}`, go)); if (inside) b.setAttribute('aria-current', 'true');
      li.append(b); return li;
    }

    return { open, close, get isOpen() { return shown; }, around, peek, been, gone, stale, list };
  }
})(window.Hall);
