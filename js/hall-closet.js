// Hall.closet — dressing the doll, and its portrait as my profile picture
// (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js. Styles: css/hall-panels.css.
//
// Hall.closet.create({ mount, sound, portrait }) -> closet
//   portrait(look, size) => Promise<Blob>   a square JPEG of the doll (Hall.doll.portrait)
//   closet.open({ look, items, signedIn, ready })   items: Map<key, qty> (hall-data.js)
//   closet.close() · closet.isOpen
//   closet.onLook = look => {}   every change, at once; the caller dresses the doll in the hall,
//                                saves it and tells the others. The hall's camera stands in front of
//                                the doll while the closet is open (world.closeUp), so the closet
//                                itself draws no doll: it is a sheet over the lower 52 % of an upright
//                                screen, or the right 400 px of a wide one (width > height). The world
//                                puts the doll in the middle of what is left.
//   closet.onClose = () => {}
// Tapping what is worn takes it off. Items not owned yet are shown greyed,
// with "play a game to get items" and links to the two games.
//
// THIS IS THE SKELETON'S STAND-IN: a row of buttons.
"use strict";
(function (H) {
  H.closet = { create };

  function create({ mount }) {
    let el = null;
    const closet = {
      onLook: null, onClose: null, get isOpen() { return !!el; },
      open({ look, items }) {
        closet.close(true); let now = { ...look };
        el = document.createElement('div'); el.className = 'hallc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', tr('hallClosetTitle'));
        const done = document.createElement('button'); done.type = 'button'; done.textContent = tr('hallClose'); done.onclick = () => closet.close(); el.append(done);
        for (const i of window.HALL_ITEMS) {
          if (i.slot === 'snack' || !items.has(i.key)) continue;
          const b = document.createElement('button'); b.type = 'button'; b.append(window.hallItemPic(i.key, 44), window.hallItemName(i.key));
          b.onclick = () => { now = { ...now, [i.slot]: now[i.slot] === i.key ? null : i.key }; if (closet.onLook) closet.onLook(now); }; el.append(b);
        }
        mount.append(el);
      },
      close(quiet) { if (!el) return; el.remove(); el = null; if (!quiet && closet.onClose) closet.onClose(); },
    };
    return closet;
  }
})(window.Hall);
