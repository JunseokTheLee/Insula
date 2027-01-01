// Hall.drawPlan — drawing one's own pictures (그림 그리기, 2027-01-01): at the easel
// in one's atelier, on a phone, with a finger. Kept, hung on one's own walls, shown
// in the village's gallery, and watched as they came about. This file is the agreement
// between the files below, and plain numbers. It draws nothing and asks nobody.
// Needs hall-core.js. No three.js. The admin page reads it, too: it must not need more of the hall.
//
// WHO DOES WHAT (one file, one job; all on window.Hall, called only as said here)
//   Hall.drawPlan    hall-draw-plan.js      this
//   Hall.drawInk     hall-draw-ink.js       strokes: what each tool looks like, writing them down, reading them, playing them back.
//                                           Canvas 2D alone, also on the admin page; window.Hall need not have anything else
//   Hall.drawPad     hall-draw-pad.js       the sheet one draws on, over the whole screen; css/hall-draw.css
//   Hall.drawView    hall-draw-view.js      a finished drawing large, its replay, flower, report; and my book of drawings; css/hall-draw-view.css
//   Hall.drawData    hall-draw-data.js      every RPC of supabase/updates/0142_drawings.sql, what this browser remembers, and its double for ?mock
//   Hall.drawRoom    hall-draw-room.js      in 3D: the gallery's room, its little house in the village, the drawings on an atelier's walls,
//                                           what stands on the easel
//   Hall.draw        hall-draw.js           the visitor's side: who may do what when, buttons, rooms, cards; the only one js/hall.js talks to
//   (admin)          admin-drawings.js      reported drawings: looking, hiding, putting back, on the "reports" tab
//
// WHAT A DRAWING IS. Never a picture file: the STROKES, in the order in which they were drawn. Every browser draws them again. So no photo
// and nobody else's picture can be brought in; it is small (about 20 KB); and it can be played back. There is no import, no text tool,
// no title and no words to write: what one sees under it is who drew it and when.
//   status  'draft'   on the easel; changes with every save. One per member. Seen by nobody else, ever: not by visitors, not in 3D by others
//           'done'    finished. Its strokes NEVER change again, so what has been looked at by an admin stays what it was, and what a browser
//                     has drawn once it may keep for good. "Go on with it" makes a new draft out of a copy
//   KEEP (option drawKeep) finished ones per member at most; then one has to be thrown away first (asked twice, one at a time; nothing
//   is ever thrown away by itself)
//   Hung in my atelier: HANG at most at a time, for whoever may come in. Shown in the gallery: option drawShow (3) at a time, for everybody.
//   Taking one down is always possible and at once. Both are independent of one another.
//   Drawings are not "artworks" (mosaic_submissions): they never hang in the main room or an artist's room, go into no mosaic, no portfolio,
//   no game, give no paint for the garden, no pattern for clothes, and are in no photo taken in the hall (like the grey of the village).
//
// THE SHEET is SIDE × SIDE units, square, paper-coloured (PAPER). Coordinates are whole units 0 … SIDE - 1, pressure 0 … 15.
// INK v1, the only thing stored ("ink": base64 of)
//   byte 0 the version (1) · byte 1 number of colours n (1 … COLORS_MAX) · n × 3 bytes r g b · then deflate-raw of the strokes, one after another:
//     u8 tool << 5 | colour index (0 … 31) · u8 width - 1 (in units, 1 … 256 → MAX_WIDTH) · u16 number of points (1 … POINTS_STROKE) ·
//     first point u16 x, u16 y, u8 pressure · every further one i8 dx, i8 dy, u8 pressure (a longer step is split into several)
//     (big-endian.)  A browser without CompressionStream says so (Hall.drawInk.can) and is not offered drawing; looking at drawings needs it, too
//   Limits, checked when writing AND when reading (others have written it): STROKES, POINTS, BYTES of the base64. Whatever does not fit the
//   format is not drawn at all: read() gives null. The pad tells at 90 % that the sheet is nearly full, in plain words, and ends politely at 100 %.
//   The look is the same everywhere: no Math.random (grain and wash come from the place on the sheet and the number of the stroke), and a
//   drawing made with SIDE units is drawn at any size of canvas by scaling. Changing how a tool looks changes old drawings: then a version 2.
//
// Hall.drawInk
//   .can                                          this browser can write and read ink
//   .TOOLS  (from TOOLS below)
//   .sheet(canvas | size) -> sheet                a canvas to draw on, filled with paper. sheet: { canvas, size, clear(),
//        stroke(s) the whole stroke s = { tool, color: [r, g, b], width, points: [[x, y, p], …] }, n: which stroke it is,
//        begin(s), more(points), end()            the same bit by bit under a finger; must end up like stroke(s)
//        snapshot() / restore(x)                  for undoing without drawing everything again }
//   .write(strokes) -> Promise<{ ink, bytes, points, full }>      full: 0 … 1, how much of the limits is used
//   .read(ink) -> Promise<strokes | null>
//   .paint(ink, size, { signal, budget }) -> Promise<canvas | null | LATER>      budget: ms; LATER (truthy): not done yet, ask again to go on with it
//       all of it; gives way every 8 ms or so, a slow phone keeps moving
//   .play(canvas, strokes, { seconds, onEnd, onPart }) -> { pause(), go(), skip(), stop(), on }     the replay: 6 … 20 s by how much there
//        is, pauses between strokes shortened; with reduced motion the finished drawing at once
// Hall.drawPad.create({ mount, sound, say, reduced }) -> pad
//   .open({ strokes, palette, title, onSave(strokes, { leaving }) -> Promise<bool>, onDone(strokes) -> Promise<bool>, onClose }) · .close() -> Promise · .isOpen
//   · .back() -> true when Back was meant for something inside (a tray that is open)
//     Tools: pencil, brush, water colour, crayon, eraser; widths; undo and redo (50 steps); two fingers move and enlarge (1 … 8 ×), one draws;
//     a second finger that comes within 80 ms turns the beginning of a stroke into a pinch, and nothing is drawn. A pen: its pressure, and
//     then the palm is ignored. Finger: how fast it goes makes it thinner or thicker. Smoothed while drawing. A ring above the fingertip
//     shows where and how wide one draws while zoomed in or with the eraser. pointer events, getCoalescedEvents, setPointerCapture,
//     touch-action: none. Every stroke is kept in this browser at once (drawData.keepDraft), so a call, a swipe away or a crash costs nothing.
//     The sheet never leaves the screen; the drawing surface is as large as can be: 390 × 844 in portrait as well as 844 × 390
// Hall.drawView.create({ mount, sound, say, reduced }) -> view
//   .open(drawing, { list, acts: [{ key, icon, label, run }], onClose }) · .play() · .close() · .isOpen        ‹ › through list
//   .book({ mine: Mine, acts(drawing) -> […], onNew, onClose })        my drawings: the draft first, then finished ones, newest first
// Hall.drawRoom
//   .plan(room) -> p                              the gallery's ground plan, for world.plan: pure numbers, the same for everybody: SLOTS places
//                                                 for frames by number, doors, benches, blocks. p.arts is empty: no other part of the hall takes
//                                                 drawings for artworks
//   .build(…)                                     as Hall.atelierRoom.build. world.pick also answers { kind: 'drawing', slot, drawing, x, z }
//   .show(drawings)                               who hangs where; frames without a drawing are not there. Textures: near ones 512, far ones 128,
//                                                 one painted per frame, kept with drawData.kept
//   .house                                        the gallery's little house in the village (HOUSE below), door { kind: 'door', door } to GALLERY
//   .wall(land, drawings, { mine }) · .easel(land, canvas | null)      on an atelier's walls and on my easel. pick: { kind: 'drawing', … } · { kind: 'easel' }
// Hall.drawData     every answer { ok, reason, … }; reason 'signin' | 'name' | 'off' | 'error' or as named
//   Drawing { id, by: { id, name }, at, ink | null, mine, hung: { wall, u, y, size } | null, slot | null, hidden, flowers (only to me, of mine) }
//   .on(settings) -> bool     .gallery(settings) -> bool
//   .mine(anew)               { ok, draft: { ink, at } | null, drawings: [Drawing without ink], keep, show, showing }
//   .ink(ids) -> Map          strokes as base64 of those I may see, 12 at a time; finished ones from this browser when it has them
//   .saveDraft(ink) · .dropDraft() · .finish(ink) -> { ok, drawing, reason: 'full' | 'many' | 'empty' | 'big' }      the same drawing twice: still one in the book
//   .draft()                  what to open on the pad: the newer of the one in this browser and the one in the database. Use this, not draftHere()
//   .keepDraft(strokes) · .draftHere() -> { strokes, at } | null      in this browser (IndexedDB), by account; the newer of both is opened
//   .remove(id) · .hang(id, { wall, u, y, size }) · .unhang(id) -> reason 'place' | 'many'
//   .exhibit(id) -> { ok, slot, reason: 'many' | 'blocked' | 'full' } · .withdraw(id)
//   .wall(ownerId) -> { ok, drawings }            those hung in an atelier I may enter
//   .rooms() -> { ok, rooms: how many galleries there are (at least 1) } · .hall(n) -> { ok, drawings } SLOTS at most, with slot
//   .flower(id) -> reason 'mine' | 'already'      one of a member for a drawing in a day; its artist alone ever hears how many
//   .report(id, why) -> reason 'already'          why: one of WHYS. Gone from my own screen at once, whatever becomes of it
//   .kept(id, size) -> canvas | null · .keep(id, size, canvas)      drawn once, in this browser (the newest 200)
//
// WHAT MUST NEVER BE SHOWN. This is the first place of the hall where members make something freely. So, all decided by the database:
//   · report button on every drawing of somebody else, for members. HIDE_AT (option drawHideAt, 2) reports by different members hide it at once from everybody
//     but its artist, who sees "being looked at"; an admin puts it back (then it is not hidden by reports again) or keeps it hidden
//   · the first report already tells every admin (notification 'drawing_report', with push), once per drawing
//   · nothing is deleted by an admin, and nothing for many at once (CLAUDE.md, 13). Every decision goes into admin_audit_log
//   · whoever is blocked from uploading (profiles.upload_blocked) can draw and keep, not hang for others or exhibit; what they show is gone
//   · blocking somebody hides their drawings from me and mine from them. Deleting the account deletes the drawings
//   · the one showing it is told once, in plain words, that everybody can see it, with their name, and that it must be their own drawing
//
// THE GALLERY is a room { id: 'gallery' | 'gallery-2' | …, kind: 'gallery', n, title, artist: null, works: [] }, entered by the little house in
// any village, left through its door back to that house. SLOTS frames a room; the database gives every exhibited drawing the lowest free number
// 1, 2, …, room ceil(number / SLOTS), and it keeps that place until it is taken down: everybody sees the same walls. Guests may look.
// No likes, counts, ranks, "best of", no order by popularity. A flower, and that is all.
//
// THE EASEL. 'easel_mine' (price 0, everybody has one from the start), 'easel_blank' and 'easel_painting' (js/hall-atelier-catalog.js) in MY atelier:
// pressing one opens the pad, standing near it offers "draw". On mine stands my draft as it is, seen by me alone; visitors see the plain one.
// Nobody has to put an easel up first: the same is in the hall's menu as "my drawings".
//
// ?drawings (/{lang}/hall?drawings, where the notification "a flower for your drawing" leads) opens my book of drawings once the hall is open.
//
// COLOURS of the pad: those I have gathered from artworks (the character's colours and the paint I carry now), newest first, GATHERED at most, under
// the words "colours I gathered"; and BASE for everybody, which alone make a whole picture possible.
//
// SITE OPTIONS (off until 0142 has been applied, which switches the first two on; the database looks at all of them)
//   drawEnabled · drawGallery (needs villageEnabled, atelierEnabled and the former) · drawKeep 100 · drawShow 3 · drawHideAt 2
// Development: ?mock&garden&atelier=3&village=3&draw[=N]   N finished drawings of mine (made up, the same every time) · &draft · &gallery=N drawings
//   there · &room=gallery · &nodraw · &drawlost answers get lost · &drawfull · &drawhidden one of mine is being looked at
"use strict";
window.Hall = window.Hall || {};
(function (H) {
  const TOOLS = Object.freeze(['pencil', 'brush', 'water', 'crayon', 'eraser']);      // their number is stored: never reorder, only add
  const WIDTHS = Object.freeze({ pencil: [3, 6, 11], brush: [10, 24, 56], water: [34, 80, 160], crayon: [14, 30, 60], eraser: [24, 64, 150] });
  const BASE = Object.freeze(['#3f332c', '#8a6a52', '#c98d5e', '#f3c9a2', '#fff7ea', '#e9574f', '#f58a6b', '#ffb84d', '#ffdf6b', '#8cc26a', '#3f9468', '#8fd6cf', '#4f9fd8', '#3e5fae', '#9a7fd1', '#f29fc0']);
  const SIDE = 1024, PAPER = '#fffdf7';
  H.drawPlan = Object.freeze({
    V: 1, SIDE, PAPER, TOOLS, WIDTHS, BASE, GATHERED: 14, COLORS_MAX: 32, MAX_WIDTH: 256,
    STROKES: 4000, POINTS: 90000, POINTS_STROKE: 4000, BYTES: 160000,      // BYTES: of the base64; the database refuses more
    WORK: 220,      // how many times the whole sheet may be gone over (width × (length + width) of all strokes): what takes the time. A sheet filled with patience comes to 70. read() takes a tenth more than write() calls full: the pad counts a moment late
    HANG: 8, SIZES: Object.freeze([0.6, 0.9, 1.2]),                       // metres of a frame's side on an atelier's wall
    SLOTS: 24, WHYS: Object.freeze(['sexual', 'hate', 'violence', 'private', 'copied', 'other']),
    // The gallery's house in every village: the first one beside the gate to the garden, with its back to the stone wall, its front to the green. Outside the first view of whoever comes in (the sea stays
    // as it is). Measured 2027-01-01 with ALL TEN LOTS AND ALL TWENTY COMMON PLACES TAKEN: plan().blocks of js/hall-garden-land.js knows nothing of the lots, and so this house once stood in that of lot 7.
    // There is little room: 0.5 m to the fence of lot 7, 0.1 to the wall and to the poles of the gate; the ground behind every yard stays free. Never move or enlarge it without measuring against V.LOTS.
    // stand: not straight before the door but toward the way to the gate: whoever comes out is put up to 0.7 m to any side of it (js/hall.js), and that must not be inside lot 7's fence.
    HOUSE: Object.freeze({ x: 17.25, z: -4.5, yaw: -1.62, r: 1.15, w: 2, d: 1.15, tall: 2.02, stand: Object.freeze({ x: 15.75, z: -3.93, yaw: -1.62 + Math.PI }) }),
    ROOM: /^gallery(?:-([1-9]\d?))?$/,
    galleryOf: id => { const m = /^gallery(?:-([1-9]\d?))?$/.exec(String(id)); return m ? +(m[1] || 1) : 0; },
    roomId: n => (n > 1 ? `gallery-${n}` : 'gallery'),
    placeOf: slot => ({ room: Math.ceil(slot / 24), k: (slot - 1) % 24 }),
  });
})(window.Hall);
