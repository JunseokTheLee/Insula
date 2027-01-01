// Hall.atelierPlan — "My Atelier" (내 아뜰리에), a room of one's own in the hall
// (2026-12-25): its measurements as plain numbers, and the agreement every
// atelier file keeps to. Needs hall-core.js. No three.js, no drawing.
//
// WHAT AN ATELIER IS. Not the artist's exhibition room but everybody's own
// small workroom: any member has one, artist or not. It begins tiny, with one
// window on the sea. Fruits picked in the garden (그림열매, Hall.fruits) buy
// furniture and small things for it, and the more DIFFERENT things have been
// put up, the farther its walls move apart. It never shrinks again. Others may
// come to see it, whether its owner is there or not, and hang a polaroid of
// their doll in it. Nothing in it can be bought with real money, ever, and
// there are no ranks, visitor counts or "best atelier".
//
// THE ROOM is a room of the hall like any other (own live channel, same
// walking, seats, snacks, waving):
//   { id: 'atelier-<owner id>', kind: 'atelier', title, artist: null, works: [], owner: { id, name }, mine, state }
// THE VILLAGE (아뜰리에 마을, supabase/updates/0078_atelier_village.sql and
// 0082_atelier_village_open.sql) is a list of the ateliers one can visit right
// now, forty at most: those open to all, and, seen by me alone, those open to
// the people their owner follows, if I am one of them. Whoever has said that
// theirs is not to be shown (`listed` false) is not on it, whatever they choose
// later. First the people I follow, then by when a room was last arranged. An
// atelier opened to all before there was a village is on it, too; its owner has
// not heard of it (`told` false) and is told the next time they come in, with a
// button to take it off. Until 0082 has been applied it is not on it, and then
// `listed` is false as well. No visitor counts, no ranks. It is there only while
// the site option atelierVillage is on.
//
// LETTERS OF INVITATION (초대장, supabase/updates/0085_atelier_letters.sql;
// 2026-12-26). Whoever visits somebody's atelier may leave a letter there: "come
// and see mine". Not to be mixed up with the live invitation after waving
// ({ type: 'invite' }), which needs both to be there at once and leaves nothing.
//   · Left only in the atelier of somebody else, by a member with a username,
//     while they may enter it. One press, no words to write: nothing anybody
//     typed ever reaches another. One for each person in 7 days, 10 a day.
//   · The one it is for gets a notification (type 'atelier_letter', with a push;
//     it opens /hall?letters) and, the next time they come into the hall, a card
//     with the letters they have not seen: "go there now" beside each, and
//     "later". A letter shows itself in this way once. Kept for later it lies
//     in their own atelier, by the door, seen by the owner alone; pressing it
//     opens the same card. ?letters opens the card whether seen or not.
//   · A LETTER OPENS THE DOOR, to that one person, for 30 days from when it was
//     left, whatever `who` of the sender says, null and 'me' included; a block
//     closes it as ever. Choosing 'me' (anew) takes back every letter one has
//     left. The sender is told that when they leave one, if theirs is not open
//     to all; they are never told that a letter was put away or not answered.
//   · Going there takes the letter away, the door stays open until its day.
// It is there only while the site option atelierLetters is on (0085 switches it on).
//
// It is offered only while the site option atelierEnabled is on (off until
// supabase/updates/0070_atelier.sql has been applied); without it nothing of the hall changes.
//
// WHO DOES WHAT (one file, one job; all on window.Hall, called only as said here)
//   Hall.atelierPlan     hall-atelier-plan.js      this
//   Hall.atelierData     hall-atelier-data.js      every RPC of 0070_atelier.sql, 0078_… and 0082_atelier_village_open.sql (their double for ?mock&atelier: hall-atelier-mock.js)
//   Hall.atelierRoom     hall-atelier-room.js      walls, floor, windows, door, the walls moving apart; the tree with the
//                                                  little door in the garden, the little door in an artist's room
//   Hall.atelier         hall-atelier.js           the visitor's side: coming in, visiting, inviting, who may enter; the
//                                                  only one of these files that js/hall.js talks to
//   window.ATELIER_ITEMS hall-atelier-catalog.js   what there is, with prices (also for tools/atelier-items.js)
//   Hall.atelierThings   hall-atelier-things*.js   the 3D models
//   Hall.atelierShop     hall-atelier-shop.js      buying, and arranging the room; css/hall-atelier-shop.css
//   Hall.atelierLetters  hall-atelier-letters.js   leaving a letter of invitation, the card with those for me, the rack by the door;
//                                                  css/hall-atelier-letters.css
//   Hall.atelierPhoto    hall-atelier-photo.js     the camera, the polaroids on the wall, the album; css/hall-atelier-photo.css
//
// COORDINATES of what stands in the room. Measured from the corner that never
// moves, the far left one: x metres to the right, z metres toward the door. So
// when the room grows (to the right and toward the door) everything stays where
// it was put. In the world the room is centred: use toWorld / toRoom below.
//   Thing   { key, x, z, yaw }           on the floor; yaw in quarter turns 0…3; 0 = its front toward the door (+z)
//           { key, wall, u, y }          on a wall: 'n' the far one, 'w' the left, 'e' the right one; u metres along it
//                                        from the corner nearest to the far left one, y the height of its middle
//   The door is in the near wall 's', where nothing hangs but the polaroids.
//   State   { level, most, wall, floor, things: [Thing], who }
//           most: the largest number of different keys ever up at one time (counted by the database); level: levelOf(most)
//           wall, floor: keys of a wallpaper and a flooring. who: 'all' | 'follow' | 'me', who may come in, 'follow'
//           being the people the owner follows; null = the owner has not chosen yet: nobody else may come in
//
// THINGS (window.ATELIER_ITEMS, in js/hall-atelier-catalog.js; the database has key, kind and price of each)
//   { key, kind, group, price, ko, en, w, d, h, seats, low }
//   kind   'floor' stands, one walks round it · 'rug' lies, one walks over it · 'wall' hangs · 'paper' a wallpaper ·
//          'boards' a flooring
//   group  'seat' | 'table' | 'bed' | 'shelf' | 'art' | 'light' | 'plant' | 'play' | 'wall' | 'rug' | 'surface'
//   w d h  metres at yaw 0 (wall: d = how far it stands out). seats: how many dolls can sit on it (at Hall.SEAT_Y)
//   A price of 0: everybody has it from the beginning (paper_cream, boards_oak, stool_oak). None at all (null, with made: true): it is made in the
//   workshop (js/hall-workshop-plan.js), and neither sold, found nor taken back.
//   Hall.atelierThings.build(THREE, key, { fine }) → Object3D or null: middle at (0, 0), on y 0, front +z; a wall thing round
//            its middle, its back at z 0. userData.seats [{ x, z, yaw }] in its own space, yaw as in hall-core.js. One mesh,
//            two at most; 2,500 triangles or fewer, a small thing 900. Shared geometry, like Hall.items
//   Hall.atelierThings.surface(THREE, key) → { color, map | null, tile }   for wall or floor; tile = metres one map covers
//
// THE FUNCTIONS
//   Hall.atelierData.mine()          { ok, state, owned: Map<key, n>, fruits, first }   first: has never been here before
//   …visit(ownerId)                  { ok, state, owner: { id, name }, reason }      reason: 'closed' | 'none' | 'off' | 'error'.
//                                    A guest may visit where who = 'all'
//   …look(ownerIds)                  Set of those whose atelier I may enter right now (for doors, cards, invitations), 60 at most
//   …save({ things, wall, floor })   { ok, state, reason: 'signin' | 'missing' | 'place' | 'off' | 'error' }   the database counts
//                                    `most` and keeps nothing one does not own
//   …open(who)                       { ok, state }
//   …buy(key, ticket)                { ok, owned, fruits, reason: 'fruits' | 'full' | … }   ticket: a uuid made for this press of the
//                                    button; the same one again answers the same and takes no fruits twice
//   …sell(key, ticket)               { ok, owned, fruits, got, reason: 'placed' | 'free' | 'none' | … }   one of it for half its price; not
//                                    while every one stands in the room as it was saved last
//   …hasVillage(settings)            is there a village at all; asks nobody, so it may be called for every menu
//   …village(anew)                   { ok, homes: [{ person: { id, name, avatar }, things, level, photos, at, follow }], me: { who, listed, told } | null, missing }
//                                    avatar: the address of the profile picture as it is stored (show it by way of cdnUrl), or '';
//                                    things: how many different ones stand in it; at: when it was last arranged, or null;
//                                    follow: I follow its owner; missing: there is no village. Guests may ask, their me is null
//   …list(on)                        { ok, me: { who, listed, told }, reason }     whether mine is on the list; open(who) never touches that
//   …hasLetters(settings)            are there letters at all; asks nobody
//   …leaveLetter(ownerId)            { ok, reason: 'already' | 'many' | 'closed' | 'name' | 'signin' | 'off' | 'error' }
//   …letters(anew)                   { ok, letters: [{ id, person: { id, name, avatar }, things, level, at, seen }] }   those left for me that
//                                    still open a door, newest first, 20 at most; asked for once per visit to the hall unless anew
//   …lettersSeen(ids)                { ok }     they have been on the card
//   …letterGone(id)                  { ok }     I have gone there, or put it away
//   …mine().village                  the same { who, listed, told } | null, with no request of its own: who 'all', listed
//                                    and not told = it is on the list and its owner still has to be told
//   …photos(ownerId, all)            [{ id, by: { id, name }, at, scene, mine }]   newest first: WALL_PHOTOS for the wall and
//                                    .more when there are others; with all, up to ALBUM
//   …hang(ownerId, { pose, x, z, yaw, camera, flower, paint })   { ok, photo, reason }     the database itself adds what I wear
//                                    and how the room looks at this moment: see SCENE
//   …unhang(photoId)                 { ok }     by the owner of the room, or by whoever is on it
//   Hall.atelierRoom.build(…) → land     for hall-world.js only; in an atelier it is world.atelier. land.lift(index) → the thing
//            on its own, to be moved about; lift(null) puts it back · land.board: the frame the polaroids go into
//   Hall.atelierRoom.still(THREE, state) → { root, open(eye), dispose() }     the same room as a still picture, for a polaroid
//   Hall.atelierRoom.place(level, thing) → { x, y, z, ry } in the world · .boxOf(thing) → { w, d, h } as it is turned
//   world.setAtelier(state, { grow }), called by hall-atelier.js · world.overview(on) the whole room on the screen ·
//            world.pick(x, y) also answers { kind: 'thing', index, seat, x, z } and { kind: 'board', point }
//   Hall.atelier.create({ …what hall.js gives to Hall.garden.create }) → atelier     on · room · mine · load() · enter(room) ·
//            leave() · tap(hit) · hint() · update(dt) · isOpen · close() · offer(…) which buttons there are · heard(id, act)
//   Hall.atelierShop.create({ THREE, stage, mount, world, actors, settings, sound, say, data, reduced, cover, uncover }) → shop     open(tab) the sheet · arrange(on) moving things
//            about in the room itself · tap(hit) → true when it was meant for the shop · update(dt) · isOpen · arranging ·
//            close() · onState = (state, done) => {} after every change, done: saved by the button "done" · onFruits = n => {}. Optional: enter({ state, owned, fruits,
//            mine }) when I come in, and again (owned, fruits null: as before) when the room has grown · leave(). While it
//            is arranging, hall-atelier.js shows the whole room, keeps the doll still and has Back end it (arrange(false))
//   Hall.atelierPhoto.create({ …the same, look, paint, askSignIn }) → photo     enter({ owner, mine, state }) ·
//            leave() · start() poses and shutter · openBoard() the album · tap(hit) · update(dt) · isOpen · close()
//   Hall.fruits (js/hall-garden-fruits.js)     have: how many I have, or null · set(n) after somebody else has spent some ·
//            onChange(fn). Icon .hi-fruit
//   Hall.net act     { type: 'invite', to }     come and see my atelier; offered after two have waved (js/hall-greet.js)
//
// SCENE: what a polaroid is. NEVER A PICTURE FILE: only what stood where, drawn again by every browser, so that
// nothing but the hall itself can be seen on one, and it takes next to no room.
//   { v: 1, look: { colors, head, … back (H.WEAR), skin, patches, flower, paint }, pose, x, z, yaw, cat, camera: { x, y, z, tx, ty, tz },
//     room: { level, wall, floor, things } }      cat (0107), only when their own cat was with them: { pose: one of CAT_POSES, kind,
//     wear: { neck, head, back }, x, z, yaw }, 'held' without the last three; the browser sends no more than pose, x, z, yaw. Everything checked by the database when it is made AND by H.atelierPlan.clean
//   when it is drawn (other people wrote it). people (0115), only when there were any: the members who stood beside them, without a name, as in
//   js/hall-photo-plan.js. cats (0112), only when there were any: the other cats that happened to be there, without
//   name or owner, as in js/hall-photo-plan.js. Name and date below the picture come from the row, as text.
//
// SITE OPTIONS (js/common.js, admin page)    atelierEnabled false · atelierPhotos true · atelierVillage false (0078 switches it on) · atelierLetters false (0085)
//
// Development: /ko/hall?mock&atelier   my atelier in memory, 200 fruits; &atelier=full level 5 and full; &room=atelier begins in it
"use strict";
(function (H) {
  // The room by level. most: from how many different things on; w along the far wall, d toward the door. windows: in the
  // far wall, then in the left one, as fractions along it.
  const LEVELS = [
    { most: 0, w: 4, d: 4, windows: [['n', 0.5]] },
    { most: 5, w: 5.5, d: 5, windows: [['n', 0.5]] },
    { most: 12, w: 7, d: 6, windows: [['n', 0.3], ['n', 0.7]] },
    { most: 20, w: 8.5, d: 7, windows: [['n', 0.25], ['n', 0.75], ['w', 0.5]] },
    { most: 30, w: 10, d: 8.5, windows: [['n', 0.2], ['n', 0.8], ['w', 0.33], ['w', 0.7]] },
  ].map(Object.freeze);
  const H_WALL = 3.2, DOOR = Object.freeze({ w: 1.2, h: 2.1, from: 0.95 });       // from: the door's middle, metres from the LEFT end of the near wall
  const MOST_THINGS = 60, SAME = 6;            // things up at once; of one kind owned at most
  const WALL_PHOTOS = 12, ALBUM = 60;
  const POSES = Object.freeze(['stand', 'wave', 'cheer', 'shy', 'sit']), CAT_POSES = Object.freeze(['sit', 'stand', 'held']);
  const ID = /^atelier-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|mock-[a-z0-9]+|bot-\d+)$/;

  const levelOf = most => { let n = 1; LEVELS.forEach((l, i) => { if (most >= l.most) n = i + 1; }); return n; };
  const size = level => LEVELS[Math.min(LEVELS.length, Math.max(1, level | 0)) - 1];
  const next = most => LEVELS.find(l => l.most > most) || null;       // what it takes to grow again
  const toWorld = (level, x, z) => { const s = size(level); return { x: x - s.w / 2, z: z - s.d / 2 }; };
  const toRoom = (level, x, z) => { const s = size(level); return { x: x + s.w / 2, z: z + s.d / 2 }; };
  const roomId = owner => `atelier-${owner}`;
  const ownerOf = id => { const m = ID.exec(String(id)); return m ? m[1] : null; };

  // A state or the room of a scene from anywhere, as a proper one: known keys, inside the walls, no more than fit.
  function clean(state) {
    const items = window.ATELIER_ITEMS || [], of = key => items.find(i => i.key === key), num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null), s = state || {};
    const level = Math.min(LEVELS.length, Math.max(1, s.level | 0)), { w, d } = size(level), things = [];
    for (const t of Array.isArray(s.things) ? s.things.slice(0, MOST_THINGS) : []) {
      const i = t && of(t.key); if (!i) continue;
      if (i.kind === 'wall') { const along = t.wall === 'n' ? w : d, u = num(t.u, 0, along), y = num(t.y, 0.3, H_WALL - 0.2); if (['n', 'w', 'e'].includes(t.wall) && u !== null && y !== null) things.push({ key: i.key, wall: t.wall, u, y }); }
      else if (i.kind === 'floor' || i.kind === 'rug') { const x = num(t.x, 0, w), z = num(t.z, 0, d); if (x !== null && z !== null) things.push({ key: i.key, x, z, yaw: ((t.yaw | 0) % 4 + 4) % 4 }); }
    }
    const surface = (key, kind, plain) => { const i = of(key); return i && i.kind === kind ? key : plain; };
    return { level, most: Math.max(0, s.most | 0), wall: surface(s.wall, 'paper', 'paper_cream'), floor: surface(s.floor, 'boards', 'boards_oak'), things, who: ['all', 'follow', 'me'].includes(s.who) ? s.who : null };
  }

  // Where one lies on a thing (`lie` in js/hall-atelier-catalog.js), for each of its seats, in its own space: { x, y, z, yaw, feet, only }, or
  // null. Seats side by side across the bed have a place of their own each; else there is one for all of them, and only who is
  // alone on it lies down (only).
  function lies(item, seats) {
    const l = item && item.lie; if (!Array.isArray(l) || l.length < 4 || !l.every(Number.isFinite)) return seats.map(() => null);
    const [x, y, z, yaw, feet = 0] = l, c = Math.cos(yaw), s = Math.sin(yaw), off = seats.map(q => q.x * c - q.z * s), mid = off.reduce((a, b) => a + b, 0) / (off.length || 1);
    const own = off.every((a, i) => off.every((b, j) => i === j || Math.abs(a - b) > 0.58));
    return off.map(a => { const k = own ? a - mid : 0; return { x: x + k * c, y, z: z - k * s, yaw, feet, only: !own }; });
  }
  // All the seats of a thing in its own space, each with its `lie`. list: those of its model, or null for the usual ones. What has an
  // `inside` has seats of its own before its entrance: { x, z, yaw, y, near, lie }. Nobody is sat down there for stopping nearby
  // (near 0), only who wants to go in; lie.den: there one is on one's belly, looking out (x, z: the middle of the body).
  const BEFORE = 0.12, BEHIND = 0.34, APART = 0.78, GRASS = 0.012;       // from the middle of the head that looks out, metres; GRASS: Hall.doll.FLOOR
  function seatsOf(item, list) {
    const at = item && item.inside; if (!Array.isArray(at) || at.length < 3 || !at.every(Number.isFinite)) { const all = list && list.length ? list : usual(item), l = lies(item, all); return all.map((q, j) => ({ x: q.x, z: q.z, yaw: q.yaw || 0, lie: l[j] })); }
    const [x, y, z, yaw = Math.PI] = at, f = H.util.forward(yaw), n = Math.max(1, item.seats | 0);
    return Array.from({ length: n }, (_, j) => { const a = (j - (n - 1) / 2) * APART, u = x - f.z * a, v = z + f.x * a; return { x: u + f.x * BEFORE, z: v + f.z * BEFORE, yaw, y: GRASS, near: 0, lie: { x: u - f.x * BEHIND, y, z: v - f.z * BEHIND, yaw, feet: 0, only: false, den: true } }; });
  }
  const usual = i => Array.from({ length: (i && i.seats) || 0 }, (_, j) => ({ x: (j - (i.seats - 1) / 2) * Math.min(0.76, i.w / i.seats), z: Math.max(0, i.d / 2 - 0.26), yaw: Math.PI }));
  // Which of these seats (in the world) somebody is on who is AT (x, z). A photo needs no word for lying: whoever lies is where the
  // middle of their body is, not at the edge of the bed, and that alone says it. { x, z, yaw, y, lie }, lie only for them, or null.
  function seatAt(seats, x, z) {
    let best = null, near = 0.16; const on = (q, s, lie) => { const d = Math.hypot(q.x - x, q.z - z); if (d < near) { near = d; best = { x: q.x, z: q.z, yaw: lie ? H.util.turnTo(lie.yaw + (lie.den ? 0 : Math.PI), 0) : s.yaw, y: s.y, lie }; } };
    for (const s of seats) { on(s, s, null); if (s.lie) on(s.lie, s, s.lie); } return best;
  }
  H.atelierPlan = Object.freeze({ lies, seatsOf, seatAt, LEVELS, H_WALL, DOOR, MOST_THINGS, SAME, WALL_PHOTOS, ALBUM, POSES, CAT_POSES, levelOf, size, next, toWorld, toRoom, roomId, ownerOf, clean });
})(window.Hall);
