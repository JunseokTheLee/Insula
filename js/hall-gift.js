// Hall.gift — giving somebody a present, and finding one (2026-12-25): the
// sheet in which a snack, a cat's treat or something to wear is chosen and
// given away, and the card with what has been given to me. Needs hall-core.js,
// hall-catalog.js, hall-panels.js (Hall.ui). Used by js/hall.js.
//
//   const gift = Hall.gift.create({ mount, sound })
//   gift.open({ to, name, items, look, give })  -> Promise<key | null>
//       to: 'near' (somebody beside me: never named) | 'artist' (name: whose room this is)
//       items: Map<key, qty>, all I own; look: what I wear ({ head, face, neck })
//       give(key): async () => { ok, left, reason }, asks the database. Refused, the
//       sheet stays open and says why; reason: 'has' (they own it already) | 'none' |
//       'many' (too many presents for now) | 'off' | 'error'
//       Resolves to the key once it has been given, to null when the sheet is closed.
//   gift.arrived(list)  -> Promise<key | null>   list: [{ key, by: 'near' | 'room' }]
//       Resolves to the key of something to be put on at once, or null.
//   gift.isOpen · gift.close() · gift.onClose = () => {}
"use strict";
(function (H) {
  H.gift = null;      // (not built yet)
})(window.Hall);
