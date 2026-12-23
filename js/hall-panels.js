// Hall.panels — the hall's menu, its list of rooms and the snack picker
// (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js. Styles: css/hall-panels.css.
//
// Hall.panels.create({ mount, sound }) -> panels     one panel is open at a time
//   panels.menu({ rooms, current, count, signedIn, flowers, onRoom(id), onCloset(), onSignIn(), onHelp() })
//        rooms: [Room]; current: id of the room we are in; count: people in it;
//        flowers: how many my artworks have been given in all (null: not an artist, or signed out)
//   panels.help()                       how to walk, look, sit, share, take on colours
//   panels.pickSnack({ items, title }) => Promise<key | null>    items: Map<key, qty>; the snacks I
//                                       have, with their numbers; null when dismissed. Answers at once
//                                       when there is only one kind.
//   panels.close() · panels.isOpen
//   panels.onClose = () => {}   whenever a panel goes away; when it goes because something was
//                               chosen, before that choice's own callback runs
//
// THIS IS THE SKELETON'S STAND-IN: plain lists.
"use strict";
(function (H) {
  H.panels = { create };

  function create({ mount }) {
    let el = null, settle = null;
    const panels = { onClose: null, get isOpen() { return !!el; }, menu, help, pickSnack, close };
    function sheet(title) {
      close(true);
      el = document.createElement('div'); el.className = 'hallp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
      const h = document.createElement('h2'); h.textContent = title; el.append(h, button(tr('hallClose'), () => close())); mount.append(el); return el;
    }
    function button(text, go) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = go; return b; }
    function menu({ rooms, onRoom, onCloset, onHelp }) {
      const s = sheet(tr('hallMenu')); s.append(button(tr('hallClosetTitle'), () => { close(); onCloset(); }), button(tr('hallHelp'), () => { close(); onHelp(); }));
      for (const r of rooms) s.append(button(`${r.title} (${r.works.length})`, () => { close(); onRoom(r.id); }));
    }
    function help() { sheet(tr('hallHelp')); }
    function pickSnack({ items, title }) {
      const mine = window.HALL_ITEMS.filter(i => i.slot === 'snack' && items.get(i.key) > 0);
      if (mine.length < 2) return Promise.resolve(mine.length ? mine[0].key : null);
      const s = sheet(title); for (const i of mine) s.append(button(`${window.hallItemName(i.key)} × ${items.get(i.key)}`, () => { const go = settle; settle = null; close(); go(i.key); }));
      return new Promise(r => { settle = r; });
    }
    function close(quiet) { if (!el) return; el.remove(); el = null; if (settle) { settle(null); settle = null; } if (!quiet && panels.onClose) panels.onClose(); }
    return panels;
  }
})(window.Hall);
