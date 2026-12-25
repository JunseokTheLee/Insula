// Hall.giftbox — the present box in an artist's own room (2026-12-25): what
// is put into it is for that artist. Needs hall-core.js; used by js/hall.js.
//
//   const box = Hall.giftbox.create({ THREE, world, settings, reduced })
//   box.enter(room)      after world.openRoom: puts it up in a room of kind 'artist',
//                        and nothing anywhere else or while presents are switched off
//   box.leave()          before the room is changed
//   box.on               true while there is one in this room
//   box.stand            { x, z, yaw }: where to stand to use it (null without a box)
//   box.near(x, z)       whether somebody there can reach it
//   box.tap(hit)         whether world.onTap's hit was on the box
//   box.drop(key)        a present goes into it: the lid opens, the thing falls in, it closes
//   box.update(dt) · box.lively    true while something moves on it
"use strict";
(function (H) {
  H.giftbox = null;      // (not built yet)
})(window.Hall);
