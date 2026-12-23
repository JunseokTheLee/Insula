// Hall.net — who else is in the room, live (2026-12-24, Supabase Realtime).
// Needs supabase-client.js, common.js, auth.js, hall-core.js. Only signed-in
// visitors take part: they see each other, a guest sees nobody and is seen by
// nobody.
//
// THE BUDGET DECIDES THE DESIGN. Supabase counts a broadcast once for the
// sender and once for every receiver, so N people in a room cost N per
// message and N x N per round. Ten positions a second would burn the month's
// 5,000,000 in under two hours with ten people. So nobody sends positions on
// a clock: a visitor tells the others only when what they would have guessed
// is no longer true — it set off, turned, stopped, sat down. Everybody else
// moves the doll on in between (js/hall-actors.js).
//
// Hall.net.create({ settings, on }) -> net
//   net.join(room, state)   room: a Room (hall-data.js). Leaves the previous room by itself.
//   net.leave()
//   net.update(state)       call every frame with everything that is true of me now; this module
//                           works out whether, what and when to send. state:
//                           { name, look, x, z, yaw, vx, vz, seat, eat }
//                           vx, vz: velocity in m/s; seat: seat id or null; eat: snack key or null
//   net.act(act)            something that happens once, for everybody in the room to see:
//                           { type: 'flower', work } · { type: 'gift', to, key, half }
//   net.count               people in the room, me included (1 when alone or not connected)
//   net.online              true while connected
//   net.dispose()
//   on.peer(id, state, isNew)   somebody arrived (isNew) or changed; always the full state
//   on.gone(id)                 somebody left, or was not heard of for too long
//   on.act(id, act)
//   on.status(online, count)
// People I have blocked never reach `on`.
//
// THIS IS THE SKELETON'S STAND-IN: nobody else, ever.
"use strict";
(function (H) {
  H.net = { create };

  function create() {
    return { count: 1, online: false, join() {}, leave() {}, update() {}, act() {}, dispose() {} };
  }
})(window.Hall);
