// Hall.photoPlan — photos taken anywhere (어디서든 사진 찍기, 2026-12-27): in the
// hall, the garden, the village and in ateliers. A photo is kept in an album of
// one's own; from there it can be hung in one's atelier or handed to somebody.
// This file is the agreement between the files below, and plain numbers. It draws
// nothing and asks nobody. Needs hall-core.js and hall-atelier-plan.js.
//
// WHO DOES WHAT
//   Hall.atelierPhoto   js/hall-atelier-photo.js   the camera, now in every room, and the board on an atelier's wall
//   Hall.atelierStill   js/hall-atelier-still.js   draws a photo from its SCENE: doll and cat, before an atelier (v 1) or a backdrop (v 2)
//   Hall.backdrop       js/hall-backdrop.js        (new) the hall, the garden and the village as they were, for photos
//   Hall.photoData      js/hall-photo-data.js      (new) the database's side of the album (updates/0111_photo_album.sql)
//   Hall.photoBook      js/hall-photo-book.js      (new) the album itself: looking, hanging, handing over, throwing away
//
// NEVER A PICTURE FILE. As with the polaroids of the ateliers only NUMBERS, KEYS AND IDS are kept, and every browser draws the
// picture again. So nothing but the hall itself can ever be on one, however it got to somebody. No text a person
// has written may be in a scene, and the database refuses whatever is none of { number, true/false, null, a short key }.
// A picture that has been drawn may be remembered IN THIS BROWSER (Hall.backdrop.kept, below), nowhere else.
//
// WHO IS ON IT: I, my own cat, also when it has been left at home, and whichever other cats the camera sees at that moment (since 2026-12-27, by the user's
// wish): those that live out of doors, and those of other people, of which only the kind, the pose and what they wear is
// written down, neither the name nor whose they are. OTHER PEOPLE, too (since 2026-12-27, by the user's decision; before, nobody else ever was): the members
// beside me, within three metres as the camera opens, four at most. On MY photo they stand facing the camera, a step aside when one hides another;
// they notice nothing of it, and no message is sent. I can leave anybody out. Nobody is named, neither in the picture nor in what is read out, and that
// they are who they are only the database knows: nobody's id is ever in a scene. Whoever does not want to be on other people's photos says so in the
// hall's menu and is gone from those there are as well; so is whoever has been blocked, by either, and whoever has deleted the account.
// On photos only once the database keeps them (site option photoPeople, supabase/updates/0115_photo_people.sql). Pictures on the walls are there by their id, and show for as long as they are public.
//
// SCENE   v 1: js/hall-atelier-plan.js, "SCENE": taken in an atelier. It stays as it is.
//   v 2: { v: 2, look, pose, x, z, yaw, seat, cat, camera: { x, y, z, tx, ty, tz }, place }      metres of the world, not of a room's corner
//     look, cat   as in v 1: what I wear and what my cat is like is put in by the database, not by the browser
//     people      [{ look, pose, x, z, yaw, seat }, …] or not there: the others, the nearest first; also in v 1, in its metres. The browser sends
//                 { id, pose, x, z, yaw, seat, flower, paint } of each; the database looks at who may be on it, puts in what they wear and keeps
//                 the ids to itself. Too much for a wall (8 KB): first the other cats go, then the furthest plants, people last
//     seat        how high I sit (H.SEAT_Y on a bench), or 0
//     place       { kind: 'hall' | 'garden' | 'village', … }   made by Hall.backdrop.note and read by nobody but Hall.backdrop: whatever it takes
//                 to draw what was round me then — plants as they stood, houses and yards, which works hung where, the sky.
//                 place.cats is the one thing in it that is not the backdrop's: the other cats, CATS at most, [[kind, pose, x, y, z, yaw, neck, head,
//                 back], …], written, checked and drawn by js/hall-atelier-still.js (rows, cleanCats). In v 1 they are scene.cats (0112).
//                 Only what the camera saw, 4 KB at most (PLACE_BYTES), 6 KB for the whole scene (SCENE_BYTES)
//
// Hall.backdrop
//   .live({ THREE, world }) -> stage       the room that stands, borrowed while a photo is taken (nothing is built twice). While it draws,
//                                          other people, cats, signs that are there for me only, bubbles and glowing rings are out of it
//   .create({ THREE, renderer }) -> stage  one of its own, for a photo from anywhere: await stage.put(place) -> true, or false when there is no
//                                          such place. Put the camera where it will be before that: what it sees is made ready first
//   .note(world, camera, cats) -> place    what is there now, for a scene; cats: rows as above, the nearest first. When there is no room
//                                          for everything the four nearest cats come before the furthest plants, the others after them · .clean(place) -> place | null: others have written it
//   stage   scene, camera: what to put the doll and the cat into, and what to look through · draw(target | null, box): draws all of it, with the sky's
//           colours as they were; pictures on easels and walls keep their true ones · free(x, z) · seatAt(x, z) -> { x, z, yaw, y } | null ·
//           inside(x, z, r) whether that is in the room at all ·
//           hidden(at, eye, y) y: how high above the floor is looked at · reach(at, az, up) -> how far off the camera may be there, az and up as
//           in js/hall-atelier-photo.js · floor(x, z) -> the height of the ground · open: walls the camera is behind are left out, always true ·
//           update(dt) -> true while something is on its way still (what is near is drawn finely, what is far coarsely): draw once more then.
//           Before a draw(target) that is done by itself · dispose(). The camera's fov is 44 (Hall.backdrop.FOV) unless it is given another.
//           draw(null, box) uses the canvas: { x, y, side } in CSS pixels from its top left. Call no render of the hall's own between a live
//           stage's draws without need; whatever it changes it puts back at dispose()
//   .kept(id) -> Promise<canvas | null> · .keep(id, canvas)      pictures drawn once, in this browser (the newest 60, smaller than BIG);
//           a garden is not built again to look at the same photo twice. Gone with .forget(id)
//
// Hall.photoData      every answer { ok, reason, … }; reason 'signin' | 'off' | 'error' or as named
//   has(settings) -> bool                  the album is there (site option hallPhotos); asks nobody
//   take(scene) -> { photo }               into my album. 'today' (TAKEN a day) | 'full' (ALBUM)
//   mine(before) -> { photos, more, count }   newest first, 24 at a time; before: the id of the last one I have
//   drop(id)                               out of my album. What hangs on a wall or has been handed over stays
//   hang(id, owner) -> { photo }           onto the board of an atelier I may enter: mine, or with a photo of MYSELF somebody else's. 'full' | 'closed' | 'today' | 'up' (there already)
//   give(id, to, { atelier }) -> {}        somebody gets one, too; I keep mine. ONLY PHOTOS OF MYSELF: whoever is on one decides where it goes. To somebody beside me, or into
//                                          the box in an atelier. 'many' (GIVEN a day) | 'full' (their album) | 'closed' | 'error'
//   Photo { id, by: { id, name }, at, scene, from: { id, name } | null, mine, hung }     by: who is on it; mine: that is I; from: who has given it
//                                          to me; hung: it hangs in my own atelier
//
// Hall.photoBook.create(h) -> book         open(id) · choose() -> Promise<Photo | null>, one to hand over (js/hall-gift.js asks) · took(photo) a new one · update(dt) · isOpen · close()
//
// Hall.atelierPhoto     besides what js/hall-atelier-photo.js says: enter({ room, … }) for every room; can, start() everywhere. After the click: "keep it"
//                       (take), in an atelier also "hang it up" (take, then hang)
//
// THE CAMERA'S BUTTON is one of those that are always there (as .hall-feel, js/hall-feel-tray.js), at the same place in every room, on the page from
// the start. Not one of the row that comes and goes under the doll: there is no room in it.
//
// HANDED OVER, a photo is a present like any other: it shows on the card of what I have been given (hall_open_presents: { key: 'photo', photo }),
// and those near see the present being given ({ type: 'present', key: 'photo' }, nothing of the photo itself in the message).
//
// THE CAMERA CAN BE MOVED (2026-12-27), alone or with others: two fingers, the buttons beside the shutter, the right mouse button, the arrow keys;
// with Shift they turn it, as one finger does. It stays in the room, and I stay in the picture.
//
// SITE OPTION hallPhotos (default off; 0111 switches it on, and checks it). atelierPhotos goes on deciding about ateliers.
"use strict";
(function (H) {
  H.photoPlan = Object.freeze({ ALBUM: 100, TAKEN: 30, GIVEN: 20, PAGE: 24, SCENE_BYTES: 6144, PLACE_BYTES: 4096, CATS: 8, PEOPLE: 4, PLACES: Object.freeze(['hall', 'garden', 'village']) });
})(window.Hall);
