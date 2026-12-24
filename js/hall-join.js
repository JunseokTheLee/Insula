// Hall.join — the cards that ask a guest to sign in at the moment they want to
// do something that needs it, and the one that hands a new member the welcome
// present (2026-12-24). Needs i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-viewer.js (Hall.ui). Styles: css/hall-join.css
// (.hallj), on top of the menu's sheet (.hallp, css/hall-panels.css).
//
// Hall.join.create({ mount, sound }) -> join     one card is open at a time
//   join.ask({ kind, work, seen, colors, gift }) => Promise<'later' | null>
//        kind:   what they were about to do —
//                'hello'      nothing in particular (the button in the top row, the menu)
//                'flower'     leave a flower in front of `work`
//                'view'       see `work` large, having seen as many as a guest may (`seen`, [Work], oldest first)
//                'viewFirst'  the same where a guest may see none
//                'viewFree'   the same inside the Weavo app, where nothing is held back: only a suggestion
//                'look'       keep the colours soaked up so far (`colors`). My doll has turned round and stands in
//                             the part of the screen the wardrobe leaves free: this card keeps to the wardrobe's place
//                'snack' 'cat' 'items' 'photo'    open that bag, come by things to wear, use my doll as profile photo
//        gift:   the welcome present may be promised
//        →       'later' when they would rather look around some more, null when the card went away any other way
//        Google and Apple call signIn() of js/auth.js, which leaves the page.
//   join.gift(items) => Promise<void>    the welcome present is here: items [{ key, qty }]
//   join.close() · join.isOpen
//   join.onClose = () => {}   whenever a card goes away, before its promise is kept (as in Hall.panels)
"use strict";
(function (H) {
  // Not drawn yet: the site's own sign-in window stands in for the cards.
  H.join = {
    create() { return { onClose: null, isOpen: false, ask() { openAuthModal(); return Promise.resolve(null); }, gift() { return Promise.resolve(); }, close() {} }; },
  };
})(window.Hall);
