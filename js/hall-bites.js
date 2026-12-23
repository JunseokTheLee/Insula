// Hall.bites — the small sounds of somebody eating on a bench: a crunch, a
// sip, a lick, each snack its own (2026-12-24). Needs hall-catalog.js; made
// for js/hall-sound.js, which owns the AudioContext, the volume and the mute.
//
// Hall.bites.create(ctx, out) -> bites      out: the AudioNode the sounds go into
//   bites.play(key, { gain = 1, n = 0 })    one bite, sip or lick of that snack, 0.6 s at most.
//        key  a snack in hall-catalog.js · gain 0-1, less for somebody further away
//        n    how many have gone before: no two in a row sound quite the same
//        Never throws, never waits.
//
// Who calls it: the doll's eating movement calls doll.onBite(n) whenever the
// snack touches its mouth (js/hall-doll.js) -> js/hall-actors.js, which knows
// how far away that is -> sound.bite(key, gain, n) -> here.
//
// THIS IS THE SKELETON'S STAND-IN: silent. The real sounds (weavo_sub10)
// replace it.
"use strict";
(function (H) {
  H.bites = { create: () => ({ play() {} }) };
})(window.Hall);
