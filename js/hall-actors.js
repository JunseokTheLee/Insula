// Hall.actors — everybody in the room: where they stand, how they get from
// place to place, and the little things they do by themselves (2026-12-24).
// Needs hall-core.js; uses Hall.doll and Hall.items for the bodies, and
// Hall.sparks for the light between two who are close, Hall.treats for what
// a snack does once it is eaten up and what rises round whoever says something
// (Hall.feeling).
//
// What the others do is worked out HERE, on each screen, not sent: a message
// says only "I set off this way" or "I sat down there" (js/hall-net.js). The
// nods in front of a picture, the tiptoes and the greetings cost nothing. Nor
// does the end of a meal: everybody sees who eats what, and counts along.
//
//   actors.me                      my own actor: { x, z, yaw, vx, vz, seat, eat, art, still, walking }
//   actors.peers                   Map<id, actor>
//   actors.opens(seat) → bool      whether one can get there: only a tent may be shut, by what stands before its entrance
//   actors.enter(seat, walk)       up to the entrance of a tent (a seat whose lie is a `den`, `inside` in js/hall-atelier-catalog.js) and in;
//                                  walk(to, then): as the page walks. In there one is on one's belly and looks out; to eat or to wave one
//                                  comes out and sits before it, on the seat itself. The others hear of the seat, as of any other
//   A seat with a `lie` (world.seats: { x, y, z, yaw, only }, js/hall-atelier-plan.js, lies) is a bed: who sits down there lies down. a.x and
//                                  a.z stay at its edge, a.headX and a.headZ are where its head is
//   actors.people                  everybody, me included, as of this frame: [{ id, x, z, up, seat, yaw, walking, size, air, lift }]
//                                  up: metres a bench lifts them; seat: its id, or null; size: of the doll, 1 or smaller;
//                                  air: how far it floats, 0 … 1, and lift: how much of that comes from here, metres
//   actors.reserved = seatId => bool     seats nobody may take just now (a cat lies there)
//   actors.dress(look)             my look · actors.place(x, z, yaw)  puts me there at once
//   actors.refit({ x, z })         the room has changed round us: everybody is moved by that much, stays on their seat if it
//                                  is still there, and nobody is left standing in a wardrobe
//   actors.paintOf = () => n        so many colours fill a body (the garden), 0: they are a quilt, as ever
//   actors.can(on, what) · actors.repaint()    the watering can in my hand ('pot': a potted plant); the paint back on me when pouring failed
//   actors.walkTo({ x, z, yaw }, then)   along world.route, then turns to yaw and calls then()
//   actors.stop()                  stops on the way there, and calls nothing
//   actors.spotFor(art)            where to stand before an artwork: its middle, or beside whoever is
//                                  there; null when there is no room left
//   actors.sit(seat) · actors.stand()    · actors.freeSeat(x, z, range)
//   actors.eat(key | null)         a snack in my hand, eaten while I sit or stand still. Whoever has eaten for
//                                  at least half of H.MEAL seconds gets its treat (Hall.treats), which lasts longer
//                                  when somebody close by was eating too
//   actors.onTreat = (kind, pair, key) => {}  I have finished the snack `key`; kind: see treats.start
//   actors.resume()                the snack I had eaten goes on: I have opened the page again (or am somebody else by now)
//   actors.plain = bool            I am seen as large as ever, on my feet: before the wardrobe's mirror
//   actors.closer(camera)          the camera, once it stands for this frame, comes a little nearer to me while I am tiny
//   actors.magic(id = null)        what a snack does for somebody just now (null: for me): see js/hall-treats.js, or null
//   actors.gesture(id | null, name)      null = me
//   actors.nearest(range)          the visitor closest to me: { id, d, actor } or null
//   actors.share(fromId, toId, key)      the two turn to one another to eat the same snack together, from
//                                  the beginning (null = me). Another visitor is seen with it at once; if
//                                  no word of it comes from them, it goes away again
//   actors.given(hands, toId, key) -> bool   the same from one of the village (js/hall-folk.js): hands(to) puts into to where theirs are; key 'fruit' or an item
//   actors.present(fromId, toId, key)    something to keep flies from one's hands into the other's, who jumps for
//                                  joy (null = me)
//   actors.wave(fromId, toId)      one waves to the other, who looks round (null = me)
//   actors.feel(fromId, toId, key) somebody says one of js/hall-feelings.js: the gesture, what rises round them and a small
//                                  sound. fromId: null = me. toId: whom it is for, by their id — mine is actors.selfId — or null:
//                                  nobody in particular. Those two turn to one another, and it makes the other glad. Whoever is
//                                  walking, eating or stroking a cat goes on with that, and only the hearts and stars are seen
//   actors.offer(id, to)           holds something out toward { x, z }: into the box of an artist's room
//   actors.treat(id, key, to, late)      a cat's treat flies from a hand to { x, y, z } before it, 0.8 s
//                                  in all; late: ms of them that have already passed
//   actors.pet(id, spot)           strokes a cat; spot from Hall.cats.pet. Waits until the cat is there and
//                                  whoever it is stands or sits by it; walking off ends it
//   actors.soak(art, colors)       colours fly out of an artwork into my body
//   actors.peer(id, state, isNew) · actors.gone(id) · actors.clear()   from Hall.net
//   actors.jump(id | null) → bool      a jump, only to be seen (js/hall-jump.js); false: not just now
//   actors.kneel(a, { x, z, for }) → bool      for a cat (js/hall-cat-ways.js): a goes down on both knees toward there with open
//                                  arms, for so many seconds (4). a: an actor, an id, or null for me. False: not just now
//   actors.tease(a, toy, { x, z, for }) → { tip(), done, stop() } | null      kneels and plays with one of Hall.catWays.TOYS (8 s)
//                                  before there. tip(): { x, y, z }, where the toy is at this moment, never higher than a cat can jump nor
//                                  faster than it runs. done: a Promise, when it is over, however. The same object is a.game meanwhile,
//                                  for somebody else as well: so the cats of the others can play too
//   actors.ground(a, on) → bool    sits down on the floor or the grass where it stands, until it walks. No bench: a.seat stays null,
//                                  and a snack is eaten where it always was
//                                  a.low: { do: 'kneel' | 'tease' | 'ground', toy, at: { x, z } | null } as long as one of the three goes on.
//                                  On my knees the camera comes round to where I and it are next to one another.
//                                  A step ends it, and so does whatever needs the feet, or on its knees the hands: watering, a flower on
//                                  the floor, a dance, a snack, a cat to stroke. Holding hands it lets go meanwhile (js/hall-hands.js)
//   actors.nibble(id | null, n)    one bite of the n-th thing on a picnic's mat (js/hall-picnic.js), by whoever sits on the grass: nothing out of a bag,
//                                  and it does nothing to them
//   actors.wand(a, { x, z }) → { tip(), hop(wait, k), over, done, stop() } | null      stands there and holds a feather on a line over whoever is at
//                                  x, z (js/hall-cat-mate.js, mates.wand: that jumps for it). hop: after so many seconds it jumps itself, k times as high as
//                                  usual. A step ends it, or anything else that is done. null: not just now, or no room before it
//   actors.onLow = ({ do, toy, for, x, z, yaw, far }) => {}      I do one of them: to be told to the others · actors.low(id, act) → bool
//                                  what they have told; true: it was one of these three · actors.floored(id) → bool: they sit on the floor
//   actors.puff(id | null, shape)      two seconds of what rises round somebody (Hall.treats.puff)
//   actors.update(dt) · actors.lively    true while something moves quickly
//   actors.clearView(camera)       leaves out whoever stands right before the lens
//   actors.onSit = seat | null => {}     I sat down / got up
//   actors.unbench()               not onto the bench I happen to stand by: only after I have been away from it
//   actors.pace · actors.brisk    how fast I may go just now (1: as ever); true: I am in a hurry (js/hall-water.js): a walk that was tapped is as fast as
//                                  one by the joystick, and stopping by a bench sits nobody down
//   actors.lead = (actor, dt) => { x, z, vx, vz } | null     whoever walks at somebody's hand goes there instead of their own way, vx, vz: how fast
//                                  that place moves (js/hall-hands.js). a.says: whose hand they say they hold; a.way: the path they have told; a.led: who leads them; a.heads: which way
//                                  the two look; a.grip: the hand is taken; me.pair: I lead, and they are to my right (1) or left (-1)
//   actors.round = (peer, dt) => { x, z, vx, vz, yaw } | null     where a visitor is in a round of the water fight (js/hall-water-show.js), as long as it goes on: their doll
//                                  goes there instead. What they say in the garden is listened to meanwhile, and once it is null again they walk back to that
//   actors.selfId                  my user id, to settle who keeps a seat two people took at once
//   actors.pass                    as a guest: my number of today, by which the others know me (js/hall-together.js); else null
"use strict";
(function (H) {
  const { clamp, lerp, turnTo, smooth, forward, heading } = H.util;
  const SIT_RANGE = 0.95;       // stopping this close to a free seat is sitting down
  const SIT_NEAR = 0.6;         // …in an atelier, where nothing is far from a chair
  const SIT_REARM = 1.5;        // …but only after having been this far from every seat
  const GREET_RANGE = 2.0, MEET_RANGE = 3.0;     // metres: two who stand; one or both of them walking up
  const GREET_AGAIN = 40;       // seconds before the same two greet again
  const LOST_AFTER = 6;         // seconds a visitor is moved on without news before it stops
  // A visitor's doll walks after the news on its own feet instead of being
  // pulled along: feet that stand never slide, and it never goes backwards.
  const PULL = 22, HASTE = 5.6; // m/s²: how quickly it changes its pace; m/s: the fastest it ever goes
  const BEHIND = 0.08;          // seconds behind the news: so that it hears of a stop before it is there
  const ADRIFT = 4;             // metres from where it should be: too far to walk
  const VANISH = 0.12, POP = 0.3;                // seconds of shrinking away here; …and until it has grown again there
  const HEAR_RANGE = 6;         // metres from which somebody else's eating can still be heard
  const LEAN = 0.26, FACE = 0.42;                // so much nearer comes the camera to a tiny doll; metres above the floor it looks at then
  const KEPT = 'weavo.hall.treat';               // what I had eaten, for this tab: { id, key, other, mate, until }
  const TOO_CLOSE = 0.5;        // two who stand still this near are standing inside one another
  const FINISHED = H.MEAL / 2;  // seconds of eating that earn the treat: whoever gets up with half of it gone has had it too
  const HOPED = 4;              // seconds a shared snack is seen in somebody's hands before they have said so
  const TABLE = 2.7, ALONG = 5; // metres, and seconds of eating at the same time: that was together
  const ON_CAT = 0.45, BY_CAT = 0.75;            // this near I stand in a cat; where I step to

  const LOWS = ['kneel', 'tease', 'ground'], LIGHT = /^(greet|nod|tiptoe|absorb|glad|hiccup|pat)$/, UPRIGHT = /^(tiptoe|flower|water|steps)$/;      // small things it does of itself; what cannot be done sitting
  const PATIENCE = 4;           // seconds somebody may still be on their way here to where they said they kneel

  H.actors = { create };

  function create({ THREE, world, sound, settings = {} }) {
    const scene = world.scene, peers = new Map(), greeted = new Map(), flying = [], sparks = H.sparks.create({ THREE });
    const lasts = (v, usual) => (Number.isFinite(Number(v)) ? clamp(Number(v), 0, 600) : usual), treats = H.treats.create({ THREE, alone: lasts(settings.hallTreatSeconds, 300), together: lasts(settings.hallTreatTogether, 300) });
    let steps = 0, said = 0; const later = [];      // seconds in which somebody is still saying something; what follows from it { t, run }
    treats.onHiccup = id => { const a = id === actors.selfId ? me : peers.get(id); if (!a || a.busy || a.hop) return; gesture(a.id, 'hiccup'); if (a === me) sound.play('pop'); };
    scene.add(sparks.root, treats.root);

    // ---------- one actor ----------
    function actor(id) {
      const doll = H.doll.create({ THREE }), tall = doll.height; scene.add(doll.root);
      const a = {
        id, doll, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, seat: null, eat: null, art: null,
        leap: 0,                                    // seconds a jump still takes
        still: 0, walking: false, busy: null, idle: 3 + Math.random() * 4,      // busy: what with, or null
        path: null, face: null, then: null, hop: null, petting: null,
        size: 1, air: 0, lift: 0,                   // while a snack makes it tiny, or lets it float (Hall.treats)
        ate: 0, along: null, patIn: 0, soon: null,  // the snack in its hands: seconds eaten, and who else was eating close by { id, key, t }
        // Visitors: where they said they are, and how long ago; how fast the doll itself is going; whether
        // it is still on its last steps; under way without walking { t, there }; seconds of getting nowhere.
        sx: 0, sz: 0, news: 0, ux: 0, uz: 0, off: false, pop: null, slow: 0,
        says: null, way: null, led: null, heads: 0, grip: null, pair: 0,       // hand in hand (Hall.hands)
        wand: null,
        bed: null, headX: 0, headZ: 0,              // what it lies on, or has just got up from (the `lie` of its seat); where its head is, lying or not
        low: null, game: null,                      // on its knees or on the floor, for a cat; the toy it plays with
      };
      // (on a bed: what those who ask add for the bench is taken off again)
      doll.height = () => { const k = a.bed ? doll.lain : 0, h = upright(); return k ? lerp(h, a.bed.y + (0.80 + (a.bed.den ? tall() - H.RIG.height : 0)) * a.size - (a.seat ? a.seat.y - H.RIG.body.bottom : 0), k) : h; };
      const upright = () => tall() * a.size + a.lift + 0.19 * a.air + (a.seat ? H.RIG.body.bottom * (1 - a.size) : a.low && a.low.on ? (a.low.do === 'ground' ? FLOOR - H.RIG.body.bottom : -0.07) * a.size : 0);
      // Every bite can be heard: mine clearly, somebody else's only from nearby.
      doll.onBite = n => {
        const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.6;
        const what = a.eat || (a.nib && a.nib.sound); if (what && near > 0.02 && sound.bite) sound.bite(what, near, n);
      };
      return a;
    }
    // On a bed the doll lies further up than the edge where it sat down. Everything else goes by that edge, a.x and a.z: the others hear
    // of a seat and no more, and know from that that it lies.
    function pose(a) {
      let x = a.headX = a.x, z = a.headZ = a.z, yaw = a.yaw, size = a.size; const b = a.bed, k = b ? a.doll.lain : 0;
      if (b && b.den) {
        // (on its belly, its root under the middle of it. b.by: while it crawls in, see crawl; it leaves from there, if it changes its mind)
        const c = a.hop && a.hop.den ? a.hop.by : b, q = a.hop && a.hop.den ? a.hop.in : k, f = forward(c.yaw);
        if (k || a.hop) { x = lerp(x, c.x, q); z = lerp(z, c.z, q); yaw += turnTo(c.yaw, yaw) * q; size *= lerp(1, c.size || 1, q); a.headX = x + f.x * 0.34 * size * k; a.headZ = z + f.z * 0.34 * size * k; }
        if (!k && !(a.seat && a.seat.lie)) a.bed = null;
      } else if (k) {
        const f = forward(b.yaw), up = H.RIG.height / 2 * (1 - a.size), tx = b.x + f.x * up, tz = b.z + f.z * up; x = lerp(x, tx, k); z = lerp(z, tz, k); yaw += turnTo(b.yaw + Math.PI, yaw) * k;
        a.headX = x + f.x * 0.3 * a.size * k; a.headZ = z + f.z * 0.3 * a.size * k;
      } else if (b && !(a.seat && a.seat.lie)) a.bed = null;
      a.doll.root.position.set(x, a.lift, z); a.doll.root.rotation.y = yaw; if (!a.pop) a.doll.root.scale.setScalar(size);
    }
    // Whether it may lie there: not while it is still on its way up, nor beside somebody on a bed for one.
    function bedOf(a) {
      if (a.hop && a.hop.den) { const d = a.hop; a.bed = d.den; return { y: d.den.y / a.size, feet: 0, den: true, k: d.low, crawl: d.crawl }; }
      const l = a.seat && !a.hop ? a.seat.lie : null; if (!l) return null; if (l.den) { a.bed = l; return { y: l.y / a.size, feet: 0, den: true }; } const on = id => id.slice(0, id.lastIndexOf('-'));
      if (l.only && [me, ...peers.values()].some(o => o !== a && o.seat && on(o.seat.id) === on(a.seat.id))) return null;
      a.bed = l; return { y: l.y / a.size, feet: (l.feet || 0) / a.size };
    }
    // Into a tent, head first: down before its entrance, in on its belly, round in there, where it is narrow and nobody sees it make
    // itself small, and its face comes out. h.by: where the middle of its body is, which way its head points, how large it is; h.low: how
    // far it is down (0..1). Everybody works this out from the seat alone.
    const DOWN = 0.5, INTO = 1.5, ROUND = 1.9, OUT = 2.35, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;       // seconds
    function crawl(h, dt) {
      h.s = (h.s || 0) + dt; const s = h.s, d = h.den, f = forward(d.yaw), at = m => ({ x: d.x + f.x * m, z: d.z + f.z * m }), into = clamp((s - 0.28) / (INTO - 0.28), 0, 1), round = smooth((s - INTO) / (ROUND - INTO)), out = smooth((s - ROUND) / (OUT - ROUND));
      h.low = clamp(s / DOWN, 0, 1); h.in = smooth(s / 0.35); h.crawl = s < INTO ? 1 - smooth((s - INTO + 0.15) / 0.15) : 0;
      const k = into * into * (1.6 - 0.6 * into), side = h.from && !h.from.straight ? h.from : null, p = at(lerp(lerp(0.94, -0.44, k), 0, out)); let yaw = d.yaw + Math.PI;
      // (no room straight before it: round the corner)
      if (side && !out) { const c = at(0.62), e = at(-0.44), q = 1 - k; p.x = q * q * side.x + 2 * q * k * c.x + k * k * e.x; p.z = q * q * side.z + 2 * q * k * c.z + k * k * e.z; yaw += turnTo(heading(side.x, side.z, d.x, d.z), yaw) * (1 - smooth(k * 1.6)); }
      h.by = { ...p, yaw: yaw - Math.PI * round, size: lerp(lerp(1, 0.54, smooth((into - 0.35) / 0.6)), 1, out) };
      return s >= OUT;
    }
    // As large, and as high up, as its snack has it. Whatever needs hands or feet
    // in their own place is done standing, and full-sized: the cat, the can, a flower on the floor.
    function shape(a, dt) {
      const own = (a === me && actors.plain) || a.petting || kneels(a) || (a.busy && /^(water|flower|pet|wand)$/.test(a.busy.name)), size = own ? 1 : treats.size(idOf(a)), air = own || a.seat || a.hop || a.low || treats.mood(idOf(a)) !== 'float' ? 0 : 1;
      a.size = H.util.ease(a.size, size, 0.45, dt); if (Math.abs(a.size - size) < 0.002) a.size = size;
      a.air = H.util.ease(a.air, air, 0.7, dt); if (a.air < 0.004) a.air = 0; a.lift = a.air ? a.air * (0.11 + 0.035 * Math.sin(performance.now() / 1000 * 1.1 + H.util.hash(idOf(a)) % 7)) : 0;
    }
    function remove(a) { a.doll.dispose(); }

    const me = actor(null);
    const actors = {
      me, peers, people: [], reserved: null, before: 0, onSit: null, onTreat: null, selfId: '', pass: null, lead: null, round: null, onLow: null,
      get lively() { return said > 0 || me.walking || !!me.hop || flying.length > 0 || soaking.length > 0 || sparks.lively || [me, ...peers.values()].some(p => p.walking || p.hop || p.pop || p.petting || p.leap > 0 || kneels(p)) || games.length > 0; },
      dress(look) { me.look = look; clothe(me.doll, look); },
      // The flowers worn in the hair come later than the hall opens (js/hall-open.js): whoever has one gets it now.
      bloom() { for (const p of [me, ...peers.values()]) if (p.look && p.look.flower) clothe(p.doll, p.look); },
      paintOf: null, can(on, what) { if (me.doll.can) me.doll.can(on, what); }, repaint() { if (me.doll.repaint) me.doll.repaint(); }, unbench() { armed = false; }, pace: 1, brisk: false,
      magic: (id = null) => treats.now(id == null ? actors.selfId : id),
      plain: false, closer, resume,
      place, refit, walkTo, stop, spotFor, sit, stand, freeSeat, opens: s => !(s.lie && s.lie.den) || !!world.entry(s, me.seat ? null : me), enter, eat, gesture, kneel: (a, how) => down(a, 'kneel', null, how), tease: (a, toy, how) => (down(a, 'tease', toy, how) ? who(a).game : null), wand, ground, low, nibble, floored: id => { const a = id === actors.selfId ? me : peers.get(id); return !!a && !!a.low && a.low.do === 'ground'; }, nearest, share, given, present, wave, feel, jump, puff: (id, shape) => { const a = find(id); if (a) treats.puff(idOf(a), shape); }, offer, treat, pet, soak, peer, gone, clear, update, clearView,
    };

    function place(x, z, yaw) {
      rise(me); me.x = x; me.z = z; me.yaw = yaw; me.vx = me.vz = 0; me.seat = null; me.path = null; me.then = null; me.face = null; me.hop = null; me.pop = null; me.still = 0;
      me.art = world.artAt(x, z); armed = false; if (me.eat) eat(null); if (me.petting) calmDown(me);
      pose(me);
    }
    function refit(by) {
      const seatOf = a => a.seat && world.seats.find(s => s.id === a.seat.id && Math.hypot(s.x - a.seat.x - by.x, s.z - a.seat.z - by.z) < 0.4);
      for (const a of [me, ...peers.values()]) {
        if (kneels(a)) rise(a); a.x += by.x; a.z += by.z; if (a !== me) { a.sx += by.x; a.sz += by.z; }
        if (a.hop) { a.hop.x += by.x; a.hop.z += by.z; a.hop.to = { ...a.hop.to, x: a.hop.to.x + by.x, z: a.hop.to.z + by.z }; }
        if (a.seat) { const s = seatOf(a); if (s) { a.seat = s; if (a.hop) { a.hop.seat = s; a.hop.to = { x: s.x, z: s.z, yaw: s.yaw }; } else { a.x = s.x; a.z = s.z; a.yaw = s.yaw; } } else if (a === me) stand(); }
        pose(a);
      }
      me.path = me.then = null; if (me.seat || me.hop) return;
      const p = world.settle(me.x, me.z, H.BODY_R); if (Math.hypot(p.x - me.x, p.z - me.z) > 0.02) { me.x = p.x; me.z = p.z; pose(me); }
    }
    function walkTo(to, then = null) {
      if (me.seat) stand();
      // (off a bench: from where that hop lands, not from the middle of the bench)
      const from = me.hop ? me.hop.to : me, path = world.route(from.x, from.z, to.x, to.z);
      me.path = path && path.length ? path : null; me.face = to.yaw == null ? null : to.yaw; me.then = then;
      if (!me.path) arrive();
    }
    function stop() { me.path = null; me.then = null; me.face = null; me.vx = me.vz = 0; if (me.petting) calmDown(me); }
    // Several people before one picture stand in a row, not inside one another —
    // nor so near a bench that they would sit down on it instead of looking.
    function spotFor(art) {
      const s = art.stand, f = forward(s.yaw);
      // (Somebody at my hand: the two of us stand there, the picture between us.)
      for (const side of [...(me.pair ? [me.pair * -0.45] : []), 0, 0.8, -0.8, 1.6, -1.6]) {
        const x = s.x - f.z * side, z = s.z + f.x * side, p = world.settle(x, z, H.BODY_R);
        if (Math.hypot(p.x - x, p.z - z) > 0.1 || (side && (world.artAt(x, z) !== art || world.seats.some(k => Math.hypot(k.x - x, k.z - z) < SIT_RANGE + 0.05)))) continue;
        if (![...peers.values()].some(o => !o.walking && o.led !== me && Math.hypot(o.x - x, o.z - z) < 0.6)) return { x, z, yaw: side ? heading(x, z, art.x, art.z) : s.yaw };
      }
      return null;
    }
    // Two who set off for the same spot at the same moment both get there. The
    // one whose id sorts later then steps aside — only one, or both would.
    function aside() { if (me.path) me.path.aside = true; }          // not where I chose to go
    function makeRoom() {
      if (me.seat || me.hop || me.path || me.walking || me.busy || me.eat || me.led || me.low || me.still < 0.7) return;
      const off = offCat(); if (off) { me.still = 0; walkTo(off); aside(); return; }
      for (const p of peers.values()) {
        if (p.seat || p.hop || p.walking || p.still < 0.7 || String(p.id) > myId()) continue;
        const d = Math.hypot(me.x - p.x, me.z - p.z); if (d >= TOO_CLOSE) continue;
        let to = me.art ? spotFor(me.art) : null;
        if (!to) {
          const a = d > 0.05 ? Math.atan2(me.z - p.z, me.x - p.x) : H.util.hash(myId()) % 7;
          to = world.settle(p.x + Math.cos(a) * 0.75, p.z + Math.sin(a) * 0.75, H.BODY_R); to.yaw = me.yaw;
        }
        if (Math.hypot(to.x - me.x, to.z - me.z) > 0.25) { walkTo(to); aside(); } else me.still = 0;     // no room at all: try again shortly
        return;
      }
    }
    // Steered onto a cat on the floor, or one has settled down where I stand: a
    // step to the side, away from it if there is room and nobody stands there.
    // I look at the cat then, or go on looking at my picture. One that only
    // walks by is left to pass, and one that eats is not walked away from.
    function offCat() {
      const c = (world.cats || []).find(k => k.y < 0.1 && !['walk', 'hop', 'eat'].includes(k.state) && Math.hypot(k.x - me.x, k.z - me.z) < ON_CAT); if (!c) return null;
      const a = Math.atan2(me.x - c.x, me.z - c.z);
      for (const by of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
        const p = world.settle(c.x + Math.sin(a + by) * BY_CAT, c.z + Math.cos(a + by) * BY_CAT, H.BODY_R);
        if (Math.hypot(p.x - c.x, p.z - c.z) > 0.6 && ![...peers.values()].some(o => Math.hypot(o.x - p.x, o.z - p.z) < 0.6)) return { x: p.x, z: p.z, yaw: me.art ? me.yaw : heading(p.x, p.z, c.x, c.z) };
      }
      return null;
    }
    function arrive() { const f = me.then; me.path = null; me.then = null; me.vx = me.vz = 0; if (f) f(); }

    // ---------- benches ----------
    let armed = false;           // may stopping by a bench sit me down?
    const taken = seat => !!(actors.reserved && actors.reserved(seat.id)) || [...peers.values()].some(p => p.seat && p.seat.id === seat.id);
    function freeSeat(x, z, range = null) {
      const usual = world.room && world.room.kind === 'atelier' ? SIT_NEAR : SIT_RANGE; let best = null, near = Infinity;      // (a chair in a yard says itself from how near)
      for (const s of world.seats) { const d = Math.hypot(s.x - x, s.z - z); if (d < near && d < (range ?? s.near ?? usual) && (s.near !== 0 || range <= 1.2) && !taken(s)) { near = d; best = s; } }      // (into a tent only who asks for that one)
      return best;
    }
    // Into a tent: to its entrance first (walk: as the page walks). Whether that can be done: actors.opens.
    function enter(s, walk) { const e = world.entry(s, me.seat ? null : me); if (e) walk({ x: e.x, z: e.z, yaw: heading(e.x, e.z, s.lie.x, s.lie.z) }, () => sit(s)); }
    // A small hop between the floor and the seat.
    function hop(a, to, seat) { const den = !CALM && seat && seat.lie && seat.lie.den ? seat.lie : null; if (a.hop && a.hop.den && a.hop.by) a.bed = { ...a.hop.den, ...a.hop.by }; a.hop = { t: 0, x: a.x, z: a.z, yaw: a.yaw, to, seat, den, in: 0, low: 0, from: den && world.entry(seat) }; if (den) crawl(a.hop, 0); a.vx = a.vz = 0; a.walking = false; }
    function sit(seat) {
      if (!seat || me.seat || taken(seat) || !actors.opens(seat)) return false; rise(me);
      me.path = null; me.then = null; me.seat = seat; hop(me, { x: seat.x, z: seat.z, yaw: seat.yaw }, seat); sound.play('sit');
      if (actors.onSit) actors.onSit(seat);
      return true;
    }
    function stand() {
      if (me.low) { if (kneels(me)) rise(me); else ground(me, false); }
      if (!me.seat) return;
      const s = me.seat, f = forward(s.yaw), to = (s.lie && s.lie.den && world.entry(s)) || world.settle(s.x + f.x * 0.62, s.z + f.z * 0.62, H.BODY_R);
      if (me.eat) eat(null);
      me.seat = null; armed = false; hop(me, { x: to.x, z: to.z, yaw: s.yaw }, null);
      if (actors.onSit) actors.onSit(null);
    }

    // ---------- gestures, snacks ----------
    const find = id => (id == null ? me : peers.get(id));
    // While the garden is open the colours on a body are paint, standing in waves (Hall.garden).
    function clothe(doll, look) { doll.setLook(look); const of = actors.paintOf ? actors.paintOf() : 0; if (doll.setPaint) doll.setPaint(of ? { colors: look.colors, of } : null); }
    function gesture(id, name, how) {
      const a = find(id); if (!a) return Promise.resolve();
      if (kneels(a) && LIGHT.test(name)) return Promise.resolve();
      if (kneels(a) || (a.low && UPRIGHT.test(name))) rise(a);
      const now = a.busy = { name }; return Promise.resolve(a.doll.play(name, how)).catch(() => {}).then(() => { if (a.busy === now) a.busy = null; });      // (another may have taken over)
    }
    // One round of the doll's eating, and the hand is empty again.
    const NIB = ['bungeoppang', 'macaron', 'tangerine', 'tangerine'];
    function nibble(id, n) {
      const a = find(id), make = H.picnicThings && H.picnicThings.bite; if (!a || !make || a.eat || a.nib || !a.low || !a.low.on || a.low.do !== 'ground' || a.busy) return false;
      a.nib = { t: 0, sound: NIB[n % NIB.length] }; a.doll.hold(`bite${n % NIB.length}`, () => make(THREE, n)); a.doll.eat(true); return true;
    }
    function nibbles(a, dt) {
      const b = a.nib; if (!b) return; b.t += dt; if (a.eat) { a.nib = null; return; } if (!b.done && (b.t > 3.0 || !a.low || a.busy)) { b.done = true; b.t = Math.max(b.t, 3.0); a.doll.eat(false); } if (b.t > 3.35) { a.nib = null; a.doll.hold(null); }
    }
    function setEat(a, key) {
      if (a.eat === key) return;
      if (key && kneels(a)) rise(a); if (a.eat && a.ate >= FINISHED) finished(a);
      a.eat = key; a.ate = 0; a.along = null; a.doll.hold(key); a.doll.eat(!!key);
    }
    // The last bite is gone: a happy shiver, and the snack begins to show.
    function finished(a) {
      const pair = !!a.along && a.along.t >= ALONG, kind = treats.start(idOf(a), a.eat, pair ? a.along.key : null, pair ? a.along.id || actors.selfId : null); if (!kind) return;
      if (a === me) remember();
      a.patIn = 0.9; if (!a.busy) gesture(a.id, 'absorb');
      if (a === me) { sound.play(pair ? 'gift' : 'pop'); if (actors.onTreat) actors.onTreat(kind, pair, a.eat); }
    }
    function remember() { const m = treats.now(actors.selfId); try { if (m) sessionStorage.setItem(KEPT, JSON.stringify({ id: actors.selfId, key: m.key, other: m.other, mate: m.mate, until: m.until })); } catch (e) { /* private mode: until the page is closed */ } }
    function resume() {
      treats.clear(); let o = null; try { o = JSON.parse(sessionStorage.getItem(KEPT)); } catch (e) { /* none */ }
      if (o && o.id === actors.selfId && Number(o.until) > Date.now()) treats.resume(actors.selfId, { key: o.key, other: o.other, mate: o.mate, left: (o.until - Date.now()) / 1000 });
    }
    // Along its own line of sight, so that no wall gets in between. Before a picture it stays: that is what I am looking at.
    let lean = 0;
    function closer(camera) {
      const to = actors.plain || (me.art && !me.walking) ? 0 : clamp((1 - me.size) / 0.45, 0, 1); lean += (to - lean) * 0.06; if (lean < 0.004) { lean = 0; return; }
      const c = camera.position, k = LEAN * lean, y = FACE + (me.seat ? me.seat.y : 0); c.set(c.x + (me.x - c.x) * k, c.y + (y - c.y) * k, c.z + (me.z - c.z) * k); camera.updateMatrixWorld();
    }
    const idOf = a => (a === me ? actors.selfId : a.id), myId = () => String(actors.pass || actors.selfId);
    // How long everybody has been eating, and with whom.
    function meals(dt) {
      const all = [me, ...peers.values()].filter(a => a.eat);
      for (const a of all) {
        a.ate += dt; let with_ = null, near = TABLE;
        for (const b of all) { const d = b === a ? Infinity : Math.hypot(a.x - b.x, a.z - b.z); if (d < near) { near = d; with_ = b; } }
        if (!with_) continue;
        if (a.along && a.along.id === with_.id) { a.along.t += dt; a.along.key = with_.eat; } else if (!a.along || a.along.t < ALONG) a.along = { id: with_.id, key: with_.eat, t: dt };
      }
    }
    function eat(key) { if (key && me.petting) calmDown(me); setEat(me, key || null); }
    function nearest(range, suits) {
      let best = null;
      for (const p of peers.values()) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d <= range && (!best || d < best.d) && (!suits || suits(p))) best = { id: p.id, d, actor: p }; }
      return best;
    }
    function share(fromId, toId, key = null) {
      const a = find(fromId), b = find(toId); if (!a || !b) return;
      turnToward(a, b); turnToward(b, a); a.ate = 0; a.along = null; if (a === me || b === me) sound.play('gift');
      for (const p of [a, b]) if (key && p !== me && !p.walking && !p.vx && !p.vz && !p.hop) { p.soon = { key, t: HOPED }; setEat(p, key); }
    }
    // With a snack in its hands it bows instead.
    function wave(fromId, toId) {
      const a = find(fromId), b = find(toId); if (!a || !b || a === b) return;
      if (!b.petting && !kneels(b)) watch(b, a, 2.5); if (a.walking || a.hop || a.petting || kneels(a)) return;
      turnToward(a, b); gesture(fromId, a.eat ? 'greet' : 'wave');
    }
    // Nobody is torn away from what they are doing for it.
    const BUSY = /^(water|flower|give|take)$/, SOUND = { cheer: 'glee', dance: 'glee', laugh: 'laugh', thumb: 'praise', heart: 'praise', clap: 'clap', gasp: 'wow', doze: 'sleepy', stretch: 'sleepy', tummy: 'rumble', look: 'hey', beckon: 'hey', wave: 'hey' };
    const idle = p => !p.walking && !p.vx && !p.vz && !p.path && !p.hop && !p.pop && !p.petting && !kneels(p) && !p.eat && !(p.busy && BUSY.test(p.busy.name));
    function feel(fromId, toId, key) {
      const f = H.feeling ? H.feeling(key) : null, who = id => (id == null || id === actors.selfId || id === actors.pass ? me : peers.get(id)), a = who(fromId); let b = toId == null ? null : who(toId); if (!f || !a) return; if (b === a) b = null;
      const free = idle(a); if (free) { if (b) turnToward(a, b); gesture(a.id, f.move); } else if (b && !a.petting && !kneels(a)) watch(a, b, 2.5);
      if (b && idle(b)) turnToward(b, a); else if (b && !b.petting && !kneels(b)) watch(b, a, 2.5);
      if (b && later.length < 24) later.push({ t: 1.05, run: () => { if (idle(b) && !b.busy) gesture(b.id, 'glad'); } });
      if (f.puff) treats.puff(idOf(a), f.puff, b && idOf(b)); said = 3.4;
      const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.7, name = SOUND[f.move] || 'tender'; if (near > 0.02) sound.play(name === 'clap' && !free ? 'praise' : name, near);
    }
    function offer(id, to) { const a = find(id); if (a && !a.walking && !a.hop) { turnToward(a, to); gesture(id, 'give'); } }
    // Somebody who is just walking on, or eating, has no hand free: then the thing only flies over to them. (key 'fruit': picture fruits; furniture comes in a large box)
    function present(fromId, toId, key) {
      const a = find(fromId), b = find(toId); if (!a || !b || a === b) return; const ready = p => !p.walking && !p.hop && !p.petting && !kneels(p);
      if (ready(a)) { turnToward(a, b); gesture(fromId, 'give'); }
      if (ready(b)) { turnToward(b, a); if (!b.eat) setTimeout(() => { if (ready(b)) gesture(toId, 'take').then(() => { if (ready(b) && !b.busy && !b.eat) gesture(toId, 'cheer'); }); }, 260); }
      const model = key === 'fruit' ? H.fruits && H.fruits.model(THREE) : key === 'photo' ? H.photoBook && H.photoBook.model(THREE) : window.atelierItem && window.atelierItem(key) ? H.giftbox && H.giftbox.parcel && H.giftbox.parcel(THREE) : H.items.build(THREE, key); if (!model) return;
      scene.add(model); flying.push({ model, a, b, t: -0.4, time: 0.8 }); sound.play('gift');
    }
    // From somebody who is none of us (js/hall-folk.js): hands(to) says where theirs are. It is seen in them first, then it comes into mine. The times are
    // those of 'give' in js/hall-folk-body.js, and of 'take'.
    const SHOWN = 0.32, LEAVES = 1.40, CAUGHT = 1.95, TAKES = 1.15, KEPT = 2.75;
    const free = p => !p.walking && !p.vx && !p.vz && !p.hop && !p.petting && !kneels(p) && !p.eat;
    function given(hands, toId, key) {
      const b = find(toId), model = b && (key === 'fruit' ? H.fruits && H.fruits.model(THREE) : H.items.build(THREE, key)); if (!model) return false;
      const box = new THREE.Box3().setFromObject(model), size = clamp(0.21 / Math.max(0.01, box.max.x - box.min.x, box.max.y - box.min.y), 0.8, 1.7);      // to be seen between two hands
      model.visible = false; scene.add(model); flying.push({ model, hands, b, s: 0, at: {}, size: (model.scale.x || 1) * size, low: -box.min.y * size, taken: false }); return true;
    }
    function hand(f, dt) {
      const { model, b, at } = f, was = f.s; f.s += dt; const s = f.s; if (s < LEAVES || at.x == null) f.hands(at); if (was < SHOWN && s >= SHOWN) sound.play('gift');
      if (was < TAKES && s >= TAKES && free(b)) { turnToward(b, at); f.taken = true; gesture(b.id, 'take').then(() => { if (free(b) && !b.busy) gesture(b.id, 'cheer'); }); } if (f.taken && !free(b)) f.taken = false;
      const k = smooth((s - LEAVES) / (CAUGHT - LEAVES)), hug = smooth((s - 2.12) / 0.3), d = f.taken ? lerp(0.565, 0.36, hug) : 0, y = (b.seat ? b.seat.y : 0) + (f.taken ? lerp(0.545, 0.46, hug) : 0.5), x = b.x - Math.sin(b.yaw) * d, z = b.z - Math.cos(b.yaw) * d;
      model.position.set(lerp(at.x, x, k), lerp(at.y, y, k) + 0.015 + f.low + 0.16 * Math.sin(Math.PI * k), lerp(at.z, z, k)); model.rotation.y = heading(at.x, at.z, b.x, b.z) + Math.PI + Math.PI * 2 * k;
      const big = smooth((s - SHOWN) / 0.25) * (1 - smooth((s - (f.taken ? 2.35 : CAUGHT - 0.1)) / 0.3)); model.visible = big > 0.01; model.scale.setScalar(f.size * Math.max(0.01, big)); return s >= KEPT;
    }
    function treat(id, key, to, late = 0) {
      const a = find(id); if (!a) return;
      turnToward(a, to); gesture(id, 'give');
      const model = late < 800 && H.items.build(THREE, key); if (!model) return;
      scene.add(model); flying.push({ model, a, b: { x: to.x, y: to.y || 0, z: to.z }, t: -0.25 + Math.max(0, late) / 640, time: 0.64 }); sound.play('gift');
    }
    // Busy from the start: nobody sits down, greets or steps aside while the cat is still on its way to them.
    function pet(id, spot) {
      const a = find(id); if (!a) return; if (kneels(a)) rise(a);
      a.petting = a.busy = { ...spot, on: false }; if (!a.seat) a.face = heading(a.x, a.z, spot.x, spot.z); watch(a, spot.cat, (spot.to - Date.now()) / 1000 + 0.3);
    }
    function caress(a) {
      const s = a.petting, left = s.to - Date.now(); if (s.on) return;
      // Too late by now, or they have walked off. (Somebody else may still be on the way there, as far as I can see.)
      if (left < 900 || (a.walking && (a === me || s.stood))) { calmDown(a); return; }
      s.stood = s.stood || !a.walking; if (Date.now() < s.from - 300 || a.walking || a.hop || Math.hypot(a.x - s.x, a.z - s.z) > 1.3) return;
      s.on = true; if (!a.seat) a.face = heading(a.x, a.z, s.x, s.z); gesture(a.id, 'pet', { hand: s.hand, seconds: left / 1000 }).then(() => calmDown(a, s));
    }
    // The hand comes off, and the head turns back from the cat.
    function calmDown(a, s = a.petting) {
      s.stop(); if (a.busy === s) a.busy = null; if (a.petting !== s) return;
      a.petting = null; if (a.watch === s.cat) { a.watch = null; a.looking = 0; a.doll.lookAt(null); }
    }
    function watch(a, b, seconds) { a.watch = b; a.looking = seconds; a.doll.lookAt(b.x, b.z); }
    function turnToward(a, b) { if (!a.seat && !a.walking) a.face = heading(a.x, a.z, b.x, b.z); watch(a, b, 2.5); }

    // ---------- down on the floor, for a cat ----------
    const FLOOR = H.doll.FLOOR || 0.012, games = [], who = a => (a && typeof a === 'object' ? a : find(a)), kneels = a => !!a.low && a.low.do !== 'ground';
    function able(a) { return !a.hop && !a.pop && !a.seat && !a.petting && !(a.leap > 0) && (!a.busy || a.busy === a.low || LIGHT.test(a.busy.name)); }
    // key: one of LOWS; told: somebody else has said so, who may still be walking up to that place on this screen.
    function down(a, key, toy = null, how = {}, told = false) {
      a = who(a); how = how || {}; if (!a || (key === 'tease' && !(H.catToys && H.catToys.has(toy))) || (key !== 'ground' && a.eat && !told) || (!told && (!able(a) || a.walking || a.path || a.vx || a.vz))) return false;
      const at = Number.isFinite(how.x) && Number.isFinite(how.z) ? { x: how.x, z: how.z } : null; if (key === 'tease' && !told && !H.catToys.room(world, a, at ? heading(a.x, a.z, at.x, at.z) : a.yaw)) return false;
      const usual = key === 'tease' ? 8 : 4;
      rise(a); const l = a.low = { do: key, name: key, toy, at, for: key === 'ground' ? 0 : clamp(Number(how.for) || usual, 1.5, 20), t: 0, wait: 0, on: false };
      if (!told) begin(a, l); if (a === me && actors.onLow) actors.onLow({ do: key, toy, for: l.for, x: a.x, z: a.z, yaw: at ? heading(a.x, a.z, at.x, at.z) : a.yaw, far: at ? Math.hypot(at.x - a.x, at.z - a.z) : 0 }); return true;
    }
    function begin(a, l) {
      l.on = true; if (l.do === 'ground') return; a.busy = l;
      if (l.do === 'tease' && l.way && !H.catToys.room(world, a, heading(a.x, a.z, l.at.x, l.at.z))) { rise(a); return; }
      if (!l.at) { const f = forward(a.yaw); l.at = { x: a.x + f.x * 0.9, z: a.z + f.z * 0.9 }; }
      a.face = heading(a.x, a.z, l.at.x, l.at.z);
      // (from behind my own back would hide it all)
      if (a === me && world.across && world.hand > 1.5) world.across(me, l.at, null, [...peers.values()]);
      if (l.do === 'kneel') { watch(a, l.at, l.for); if (a.doll.kneel) a.doll.kneel('open'); return; }
      const g = a.game = H.catToys.play({ THREE, scene, world, key: l.toy, from: { x: a.x, z: a.z }, yaw: a.face, seconds: l.for, pop: () => { const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.6; if (near > 0.02) sound.play('pop', near * 0.35); } });
      l.eye = g.eye; games.push(g); watch(a, g.eye, l.for); if (a.doll.kneel) a.doll.kneel('play', g.hand); g.done.then(() => { if (a.low === l && a.game === g) rise(a); });
    }
    function rise(a) {
      const l = a.low; if (!l) return; a.low = null; if (a.busy === l) a.busy = null; if (a.doll.kneel) a.doll.kneel(null); if (a.game) { const g = a.game; a.game = null; g.stop(); }
      if (l.do !== 'ground' && (a.watch === l.at || a.watch === l.eye)) { a.watch = null; a.looking = 0; a.doll.lookAt(null); }
      if (l.do === 'ground') a.doll.setMotion({ speed: 0, seat: 0 });      // (at once: what it gets up for may need it on its feet)
    }
    // On its feet, with a feather on a line: that and whoever jumps for it is Hall.catMate.
    function wand(a, to) {
      a = who(a); if (!a || !to || !H.catToys || !able(a) || a.eat || a.walking || a.path || a.vx || a.vz || a.grip || a.led || a.wand || !a.doll.clasp || !a.doll.leap) return null; const yaw = heading(a.x, a.z, to.x, to.z); if (!H.catToys.room(world, a, yaw)) return null;
      rise(a); const w = a.busy = a.wand = { name: 'wand', hops: [] }, g = H.catToys.play({ THREE, scene, world, key: 'wand', from: { x: a.x, z: a.z }, yaw, seconds: 16, high: () => a.doll.high || 0 }); w.g = g; g.over = false; g.hop = (wait, k = 1) => { w.hops.push({ wait, k }); };
      games.push(g); a.face = yaw; a.doll.clasp(g.hand, 1); watch(a, g.eye, 16); if (a === me && world.across && world.hand > 1.5) world.across(me, to, null, [...peers.values()]);
      g.done.then(() => { g.over = true; if (a.wand === w) unwand(a); }); return g;
    }
    function unwand(a) { const w = a.wand; if (!w) return; a.wand = null; if (a.busy === w) a.busy = null; w.g.over = true; w.g.stop(); a.doll.clasp(null); if (a.watch === w.g.eye) { a.watch = null; a.looking = 0; a.doll.lookAt(null); } }
    function wanding(a, dt) {
      const w = a.wand; if (!w) return; if (a.busy !== w || a.walking || (a !== me && (a.vx || a.vz)) || a.seat || a.hop || a.pop || a.petting || a.eat || a.low || a.grip) { unwand(a); return; }
      for (const j of w.hops) if ((j.wait -= dt) <= 0) { if (a.doll.leap(j.k)) { a.leap = 0.95; w.g.lifted(j.k); const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.6; if (near > 0.02) sound.play('leap', near); } } w.hops = w.hops.filter(j => j.wait > 0);
    }
    function ground(a, on) {
      a = who(a); if (!a) return false; if (on) return a.low && a.low.do === 'ground' ? true : down(a, 'ground'); if (!a.low || a.low.do !== 'ground') return false;
      rise(a); if (a === me && !a.walking && actors.onLow) actors.onLow({ do: 'ground', toy: null, up: true }); return true;
    }
    function low(id, act) {
      if (!act || !LOWS.includes(act.do)) return false; const a = peers.get(id); if (!a) return true; const spot = Number.isFinite(act.x) && Number.isFinite(act.z) ? { x: act.x, z: act.z } : null;
      if (act.do === 'ground') { if (act.up) { if (a.low && a.low.do === 'ground') rise(a); } else if (down(a, 'ground', null, {}, true)) a.low.spot = spot; return true; }
      const yaw = Number.isFinite(act.yaw) ? act.yaw : a.yaw, f = forward(yaw), far = act.far || 0.9; down(a, act.do, act.toy, { for: act.for }, true);
      if (a.low) { a.low.way = { x: f.x * far, z: f.z * far }; a.low.spot = spot; } return true;
    }
    function lowly(a, dt) {
      const l = a.low; if (!l) return; const goes = a === me || a.led ? a.walking : !!(a.vx || a.vz) && !(l.on && l.spot && Math.hypot(a.x - l.spot.x, a.z - l.spot.z) < 0.12);      // (at the place itself: a step told late)
      if ((l.on && (a.seat || a.hop)) || (l.do !== 'ground' && ((l.on && a.eat) || a.petting || (l.on && (a.pop || a.busy !== l))))) { rise(a); return; }
      if (!l.on) {
        // (their steps are seen a little later than this is heard: not before they are where it was)
        const off = l.spot ? Math.hypot(a.x - l.spot.x, a.z - l.spot.z) : 0, still = !goes && !a.walking; l.wait += dt;
        if (l.wait > PATIENCE || (l.again && still && l.wait > 0.5 && off > 0.3)) { a.low = null; return; }
        if (a.seat || a.hop || (a.eat && l.do !== 'ground')) return;            // (still on its bench here)
        if (!l.again && still && off > 0.3 && off < 4 && l.wait > 1) { a.sx = l.spot.x; a.sz = l.spot.z; }      // (their last step has not been told)
        if (!still || a.pop || (a.busy && !LIGHT.test(a.busy.name)) || off > 0.3) return;
        if (l.way) l.at = { x: a.x + l.way.x, z: a.z + l.way.z }; begin(a, l);
      } else if (goes && l.spot && !l.again && l.t < 1.2) {
        // Off already? Or is it the last step on their way here, seen only now? Where it ends will tell.
        const g = a.game; a.game = null; if (g) g.stop(); if (a.busy === l) a.busy = null; if (a.doll.kneel) a.doll.kneel(null); l.on = false; l.again = true; l.wait = l.t = 0; return;
      } else if (goes) { rise(a); return; }
      l.t += dt; if (l.do === 'kneel' && l.t >= l.for) rise(a);
    }

    // ---------- colours soaking in ----------
    const soaking = [];
    let motes = null;
    function soak(art, colors) {
      if (!motes) {
        motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial(), 72);
        motes.frustumCulled = false; motes.count = 0; scene.add(motes);
      }
      const f = forward(art.yaw), c = new THREE.Color();
      for (let i = 0; i < 24 && soaking.length < 72; i++) {
        const u = (Math.random() - 0.5) * art.w * 0.8;
        soaking.push({ t: -Math.random() * 0.7, x: art.x - f.z * u - f.x * 0.1, y: art.y + (Math.random() - 0.5) * art.h * 0.8, z: art.z + f.x * u - f.z * 0.1, w: Math.random() * 6, color: c.set(colors[i % colors.length]).getHex() });
      }
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), K = new THREE.Color();
    function updateMotes(dt) {
      if (!motes || (!soaking.length && !motes.count)) return;
      let n = 0;
      for (let i = soaking.length - 1; i >= 0; i--) {
        const o = soaking[i]; o.t += dt / 1.25; if (o.t >= 1) { soaking.splice(i, 1); continue; } if (o.t <= 0) continue;
        const k = smooth(o.t);
        P.set(o.x + (me.x - o.x) * k + Math.sin(o.w + o.t * 5) * 0.12, o.y + (0.45 - o.y) * k + Math.sin(Math.PI * o.t) * 0.25, o.z + (me.z - o.z) * k);
        S.setScalar(Math.sin(Math.PI * o.t) * 1.5 + 0.05); E.set(0, 0, o.w + o.t * 6);
        motes.setMatrixAt(n, M.compose(P, Q.setFromEuler(E), S)); motes.setColorAt(n, K.setHex(o.color)); n++;
      }
      motes.count = n; motes.instanceMatrix.needsUpdate = true; if (motes.instanceColor) motes.instanceColor.needsUpdate = true;
    }

    // ---------- the others ----------
    function peer(id, s, isNew) {
      let p = peers.get(id);
      if (!p) { p = actor(id); peers.set(id, p); isNew = true; p.yaw = s.yaw || 0; }
      // (also somebody I already know, when this tab was hidden for a while: they are simply where they are by now)
      if (isNew) { p.x = s.x; p.z = s.z; p.ux = p.uz = 0; p.off = false; p.hop = null; p.pop = null; }
      if (s.look && s.look !== p.look) { p.look = s.look; clothe(p.doll, s.look); }
      p.sx = s.x; p.sz = s.z; p.vx = s.vx || 0; p.vz = s.vz || 0; p.news = 0; p.says = s.hand || null; p.way = s.way || null;
      const on = p.low && p.low.on && !p.vx && !p.vz && p.low.spot; if (on && Math.hypot(on.x - s.x, on.z - s.z) < 1.5) { p.sx = on.x; p.sz = on.z; }        // (it has said itself where it went down)
      // (yaw null: it has just stopped and is still turning; the picture before it will settle which way)
      if (!p.vx && !p.vz && s.yaw != null && !p.led && !(kneels(p) && p.low.on)) p.face = s.yaw;
      const seat = s.seat ? world.seats.find(k => k.id === s.seat) || null : null;
      if ((seat && seat.id) !== (p.seat && p.seat.id)) {
        p.seat = seat;
        if (isNew) { if (seat) { p.x = seat.x; p.z = seat.z; p.yaw = seat.yaw; } }
        else {
          // Not across half the room in one hop.
          const to = seat || s; if (Math.hypot(to.x - p.x, to.z - p.z) > 1.6) { p.x = to.x; p.z = to.z; p.pop = { t: VANISH, there: true }; }
          hop(p, seat ? { x: seat.x, z: seat.z, yaw: seat.yaw } : { x: s.x, z: s.z, yaw: s.yaw == null ? p.yaw : s.yaw }, seat);
        }
        // Two people on one seat: the one whose id sorts first keeps it.
        if (seat && me.seat && me.seat.id === seat.id && String(id) < myId()) { const other = freeSeat(me.x, me.z, 3); stand(); if (other) setTimeout(() => { if (!me.seat && !me.walking && world.seats.includes(other)) sit(other); }, 700); }
      }
      if (p.soon && (s.eat || p.vx || p.vz)) p.soon = null;
      setEat(p, p.vx || p.vz ? null : s.eat || (p.soon && p.soon.key));
      if (s.floor && !p.seat && !p.low && !p.busy) down(p, 'ground', null, {}, true);        // (I was not here yet when they sat down)
      if (s.magic) { treats.resume(id, s.magic); if (isNew) { p.size = treats.size(id); } }
      pose(p);
    }
    function gone(id) { const p = peers.get(id); if (!p) return; rise(p); peers.delete(id); treats.stop(id); remove(p); }
    function clear() { for (const id of [...peers.keys()]) gone(id); rise(me); unwand(me); for (const g of games.splice(0)) g.dispose(); for (const f of flying.splice(0)) H.dispose(f.model); soaking.length = 0; greeted.clear(); later.length = said = 0; sparks.clear(); treats.clear(actors.selfId); }

    // ---------- every frame ----------
    function update(dt) {
      steer(dt); moveMe(dt);
      for (const p of peers.values()) movePeer(p, dt);
      meals(dt); said = Math.max(0, said - dt); for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].run();
      for (const a of [me, ...peers.values()]) { settleActor(a, dt); }
      for (let i = games.length - 1; i >= 0; i--) if (!games[i].update(dt)) games.splice(i, 1);
      makeRoom(); greetings(dt); updateMotes(dt); updateFlying(dt);
      actors.people = [me, ...peers.values()].map(a => ({ id: a === me ? actors.selfId : a.id, x: a.x, z: a.z, up: a.seat ? a.seat.y - H.RIG.body.bottom * a.size : 0, seat: a.seat ? a.seat.id : null, yaw: a.yaw, walking: a.walking, size: a.size, air: a.air, lift: a.lift }));
      sparks.update(dt, actors.people, world.camera);
      // (what a snack does is seen round the body, also of somebody who lies)
      const lie = a => a && a.bed && a.doll.lain > 0.5; treats.update(dt, [me, ...peers.values()].some(lie) ? actors.people.map((p, i) => { const a = i ? peers.get(p.id) : me; return lie(a) ? { ...p, x: a.doll.root.position.x, z: a.doll.root.position.z } : p; }) : actors.people, world.camera);
    }
    // The camera stands well behind my doll, so somebody may well stand between
    // the two, and a hat that near would cover the whole picture. They are left
    // out while they do; two distances, or one on the line would flicker.
    // Somebody who is left standing there hides me (actors.before) — unless the
    // camera looks at me over their head, or at the whole room from afar.
    function clearView(camera) {
      const c = camera.position, mx = me.x - c.x, mz = me.z - c.z, mine = Math.hypot(mx, mz) || 1; actors.before = 0;
      for (const p of peers.values()) {
        const px = p.x - c.x, pz = p.z - c.z, d = Math.hypot(px, pz); p.hidden = d < (actors.round ? (p.hidden ? 3.1 : 2.8) : p.hidden ? 2.3 : 2) && d < mine - 0.4;       // (a water fight: they come from all sides)
        p.doll.root.visible = !p.hidden;
        const right = (pz * mx - px * mz) / mine;                  // how far beside the line from the camera to me
        if (!p.hidden && !p.walking && mine < 8 && d < mine - 0.5 && Math.abs(right) < 0.45 && c.y - (c.y - 0.5) * d / mine < 1.3) actors.before = right || 0.01;
      }
    }
    // Keys and joystick beat a walk that is under way.
    function steer(dt) {
      const w = world.walk(), len = Math.min(1, Math.hypot(w.x, w.z));
      if (len > 0.08) {
        if (me.seat) { stand(); return; }
        if (me.hop) return;
        me.path = null; me.then = null; me.face = null;
        const v = (w.run ? H.RUN : H.WALK) * Math.max(0.35, len) * actors.pace, k = 1 - Math.exp(-dt * 14);
        me.vx += (w.x / len * v - me.vx) * k; me.vz += (w.z / len * v - me.vz) * k; me.steered = true;
      } else if (me.steered) { me.vx = me.vz = 0; me.steered = false; }
    }
    function moveMe(dt) {
      if (me.hop || me.seat) return;
      const to = actors.lead && actors.lead(me, dt); if (to) { beside(me, to, dt); me.vx = me.ux; me.vz = me.uz; return; } me.pop = null;
      if (me.path) {
        const to = me.path[0], dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz), v = actors.brisk ? H.RUN * 0.92 * actors.pace : H.WALK * (me.path.pace || 1.1);       // (pace: js/hall-first.js)
        if (d <= v * dt + 0.01) { me.x = to.x; me.z = to.z; me.path.shift(); if (!me.path.length) arrive(); return; }
        me.vx = dx / d * v; me.vz = dz / d * v; me.x += me.vx * dt; me.z += me.vz * dt; return;
      }
      if (me.vx || me.vz) {
        const p = world.settle(me.x + me.vx * dt, me.z + me.vz * dt, H.BODY_R);
        // Pushed back by a wall: what really happened is the velocity the others should hear of.
        me.vx = (p.x - me.x) / dt; me.vz = (p.z - me.z) / dt; me.x = p.x; me.z = p.z;
      }
    }
    function movePeer(p, dt) {
      p.news += dt; if (p.soon && (p.soon.t -= dt) <= 0) { p.soon = null; setEat(p, null); }
      if (p.seat || p.hop) { p.ux = p.uz = 0; p.off = false; popped(p, dt); }
      if (p.seat) return;
      const to = !p.hop && actors.lead ? actors.lead(p, dt) : null; if (to) { beside(p, to, dt); return; }
      // Where they are by now, going on as they said (also while the doll is
      // still hopping off its bench: what is heard meanwhile must not be lost).
      if (p.news > LOST_AFTER) p.vx = p.vz = 0;
      const s = world.settle(p.sx + p.vx * dt, p.sz + p.vz * dt, H.BODY_R), tx = (s.x - p.sx) / dt, tz = (s.z - p.sz) / dt; p.sx = s.x; p.sz = s.z;
      if (p.hop) return;
      const led = actors.round ? actors.round(p, dt) : null;
      if (led) {
        const lx = led.x - p.x, lz = led.z - p.z, far = Math.hypot(lx, lz); if (p.pop) p.pop.at = led; if (popped(p, dt)) return; if (far > ADRIFT) { p.pop = { t: 0, there: false, at: led }; return; }
        // (the round knows where one can walk, and moves softly: they are to be seen where they can be hit)
        const k = 1 - Math.exp(-dt * (far > 1 ? 5 : 16)), pull = far > 0.25 ? k / Math.max(1e-3, dt) : 0; p.x += lx * k; p.z += lz * k; p.ux = led.vx + lx * pull; p.uz = led.vz + lz * pull; const v = Math.hypot(p.ux, p.uz); if (v > HASTE) { p.ux *= HASTE / v; p.uz *= HASTE / v; }
        p.face = null; if (Number.isFinite(led.yaw) && v < 0.3) p.yaw += turnTo(led.yaw, p.yaw) * Math.min(1, dt * 10); return;
      }
      if (p.pop) p.pop.at = null;
      if (popped(p, dt)) { if (p.pop && p.pop.there) { p.ux = tx; p.uz = tz; p.x += tx * dt; p.z += tz * dt; } return; }
      const gx = p.sx - tx * BEHIND - p.x, gz = p.sz - tz * BEHIND - p.z, d = Math.hypot(gx, gz);
      if (d > ADRIFT) { p.pop = { t: 0, there: false }; return; }
      stride(p, tx, tz, gx, gz, d, dt);
    }
    // At somebody's hand: there, on its own feet as well.
    function beside(a, to, dt) {
      a.sx = to.x; a.sz = to.z; if (popped(a, dt)) return; const gx = to.x - a.x, gz = to.z - a.z, d = Math.hypot(gx, gz);
      if (d > ADRIFT && a !== me) { a.pop = { t: 0, there: false }; return; }
      stride(a, to.vx, to.vz, gx, gz, d, dt);
    }
    function stride(p, tx, tz, gx, gz, d, dt) {
      const w = pace(p, tx, tz, gx, gz, d, dt), ax = w.x - p.ux, az = w.z - p.uz, a = Math.hypot(ax, az), k = a > 1e-6 ? Math.min(1, PULL * dt / a) : 0;
      p.ux += ax * k; p.uz += az * k;
      const q = world.settle(p.x + p.ux * dt, p.z + p.uz * dt, H.BODY_R), got = Math.hypot(q.x - p.x, q.z - p.z) / dt; p.x = q.x; p.z = q.z;
      // Held up by a bench or a corner on the way there.
      p.slow = d > 0.7 && got < 0.5 ? p.slow + dt : 0; if (p.slow > 0.35) { p.slow = 0; p.pop = { t: 0, there: false }; }
      if (got < Math.hypot(p.ux, p.uz) - 0.3) { p.ux *= 0.5; p.uz *= 0.5; }
    }
    // How a doll wants to walk that is (gx, gz) — d metres — from where it
    // should be, while its visitor goes at (tx, tz).
    function pace(p, tx, tz, gx, gz, d, dt) {
      const told = Math.hypot(tx, tz), catchUp = Math.max(0, d - 0.6) * 1.6;
      if (told > 0.06) {
        p.off = true; let x = tx + gx * 4, z = tz + gz * 4;
        const along = (x * tx + z * tz) / told, v = Math.hypot(x, z), most = Math.min(HASTE, Math.max(told, H.WALK) * 1.35 + catchUp);
        // Ahead of them: dawdle until they have caught up, rather than turn back.
        if (along < 0.3 * told && d < 0.9) { const add = 0.3 - along / told; x += tx * add; z += tz * add; }
        else if (v > most) { x *= most / v; z *= most / v; }
        return { x, z };
      }
      // They stand. The last steps, slower and slower; a hand's breadth beside
      // it is near enough, more so when the doll is just doing something.
      const v0 = Math.hypot(p.ux, p.uz);
      if (d > (p.busy ? 0.45 : 0.18)) p.off = true; else if (d < 0.03 || (v0 < 0.15 && d < 0.1)) p.off = false;
      if (p.off && d < 0.15 && v0 > 0.2 && gx * p.ux + gz * p.uz < 0) p.off = false;                   // just past it
      if (!p.off) return { x: 0, z: 0 };
      const v = Math.min(HASTE, Math.max(H.WALK + catchUp, v0), Math.max(0.35, Math.sqrt(28 * d) * 0.8), d / dt);
      return { x: gx / d * v, z: gz / d * v };
    }
    // Too far to walk: it shrinks away here and grows there.
    function popped(p, dt) {
      const o = p.pop; if (!o) return false;
      o.t += dt; if (!o.there && o.t >= VANISH) { o.there = true; if (!p.hop && !p.seat) { p.x = o.at ? o.at.x : p.sx; p.z = o.at ? o.at.z : p.sz; } }
      const done = o.t >= POP; if (done) p.pop = null;
      p.doll.root.scale.setScalar(p.size * (done ? 1 : Math.max(0.01, o.there ? smooth((o.t - VANISH) / (POP - VANISH)) : 1 - smooth(o.t / VANISH))));
      return true;
    }
    // What everybody has in common: turning, sitting, the feet, idle habits.
    function settleActor(a, dt) {
      if (a.hop) {
        const h = a.hop, last = h.den ? crawl(h, dt) : true; h.t += dt / 0.42; const k = smooth(h.t);
        a.x = h.x + (h.to.x - h.x) * k; a.z = h.z + (h.to.z - h.z) * k; a.yaw = h.yaw + turnTo(h.to.yaw, h.yaw) * k;
        // (getting up to go somewhere: that walk has already said which way to face at its end)
        if (h.t >= 1 && last) { a.hop = null; if (!a.path) a.face = h.to.yaw; }
      }
      // (a visitor's legs go as fast as its doll does, not as fast as it was said to)
      const mine = a === me, wx = mine ? a.vx : a.ux, wz = mine ? a.vz : a.uz; let v = a.hop || a.seat ? 0 : Math.hypot(wx, wz); if ((!mine || a.led) && v < 0.15) v = 0; a.walking = v > 0.06;
      a.still = a.walking || a.hop ? 0 : a.still + dt;
      if (a.walking) { if ((mine && !a.led) || v > 0.3) a.yaw += turnTo(Math.atan2(-wx, -wz), a.yaw) * Math.min(1, dt * 12); a.art = null; if (a.led || (!mine && (a.vx || a.vz))) a.face = null; }
      else if (!a.hop && !a.seat) {
        a.art = world.artAt(a.x, a.z);
        // Standing before a picture means looking at it.
        const to = a.face != null ? a.face : a.art && a.still > 0.35 ? heading(a.x, a.z, a.art.x, a.art.z) : a.led ? a.heads : null;
        if (to != null) a.yaw += turnTo(to, a.yaw) * Math.min(1, dt * 7);
      }
      if (a.looking > 0) { if ((a.looking -= dt) <= 0) { a.doll.lookAt(null); a.watch = null; } else if (a.watch) a.doll.lookAt(a.watch.x, a.watch.z); }
      if (a.walking && a === me) { steps += v * dt; if (steps > 0.62) { steps = 0; sound.play('step'); } }
      // (the doll hears first that it stands still: walking, it strokes nothing)
      // (its legs are shorter when it is tiny, and take more steps; the bench is as high as ever)
      if (a.grip) pose(a);                  // (its hand is to be in a place of the room: so the doll has to know where it stands by now)
      if (a.leap > 0) a.leap -= dt; nibbles(a, dt); lowly(a, dt); wanding(a, dt); shape(a, dt); a.doll.setMotion({ speed: v / Math.sqrt(a.size), seat: a.seat ? a.seat.y / a.size : a.low && a.low.on && a.low.do === 'ground' ? FLOOR : 0, lie: bedOf(a) }); a.doll.mood(treats.mood(idOf(a))); if (a.petting) caress(a); habits(a, dt);
      a.doll.update(dt); pose(a);
      if (mine) { if (me.seat && !me.hop && world.room && !world.seats.some(s => s.id === me.seat.id)) stand(); maybeSit(); }      // (what I sat on has been taken away)
    }
    // In front of a picture: a few slow nods, or up on the toes for a closer look.
    function habits(a, dt) {
      if (a.eat) return;
      // (after something filling: a pat on the belly, sitting or standing)
      if (!a.walking && !a.busy && !a.hop && (a.seat || a.still > 0.5) && !(a.bed && a.bed.den) && (a.patIn -= dt) < 0 && /^(bounce|waddle)$/.test(treats.mood(idOf(a)))) { const m = treats.now(idOf(a)); a.patIn = m && m.all - m.left > 60 ? 18 + Math.random() * 14 : 6 + Math.random() * 4; gesture(a.id, 'pat'); return; }
      if (!a.art || a.seat || a.busy || a.still < 1) return;
      if ((a.idle -= dt) > 0) return;
      a.idle = 4 + Math.random() * 6; gesture(a.id, a.low || Math.random() < 0.62 ? 'nod' : 'tiptoe');
    }
    // What it does before a picture or of itself goes on meanwhile; whoever is busy with anything else stays on the ground.
    function jump(id) {
      const a = find(id); if (!a || !a.doll.leap || a.seat || a.hop || a.pop || a.petting || a.eat || (a.busy && !/^(nod|tiptoe|absorb|glad|hiccup|pat)$/.test(a.busy.name))) return false;
      rise(a); if (!a.doll.leap()) return false;
      a.leap = 0.95; return true;
    }
    function maybeSit() {
      if (me.seat || me.hop || me.led || me.pair || me.low || me.leap > 0) return;
      if (actors.brisk) return;
      if (!armed) { if (!world.seats.some(s => s.near !== 0 && Math.hypot(s.x - me.x, s.z - me.z) < SIT_REARM)) armed = true; return; }
      if (me.path || me.busy || me.still < 0.3) return;
      const s = freeSeat(me.x, me.z); if (s) sit(s);
    }
    // Two who come face to face nod to one another, once: standing together,
    // or running into one another on the way, when it starts a little earlier
    // and at once, or they would nod behind each other's back.
    function greetings(dt) {
      for (const [k, t] of greeted) { if (t - dt <= 0) greeted.delete(k); else greeted.set(k, t - dt); }
      const all = [me, ...peers.values()];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], moving = a.walking || b.walking; if (a.busy || b.busy || a.petting || b.petting || a.hop || b.hop || (!moving && (a.still < 0.5 || b.still < 0.5))) continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > (moving ? MEET_RANGE : GREET_RANGE) || d < 0.05) continue;
        const key = `${a.id}|${b.id}`; if (greeted.has(key)) continue;
        // Side by side on a bench counts too: there the heads do the turning.
        const wide = a.seat || b.seat ? 1.75 : moving ? 0.75 : 1.05;
        if (Math.abs(turnTo(heading(a.x, a.z, b.x, b.z), a.yaw)) > wide || Math.abs(turnTo(heading(b.x, b.z, a.x, a.z), b.yaw)) > wide) continue;
        greeted.set(key, GREET_AGAIN); watch(a, b, moving ? 1.6 : 2.6); watch(b, a, moving ? 1.6 : 2.6);
        for (const [o, ms] of [[a, moving ? 0 : 260], [b, moving ? 140 : 620]]) setTimeout(() => { if (!o.petting && !kneels(o)) gesture(o.id, 'greet'); }, ms);
        if (a === me) sound.play('greet');
      }
    }
    function updateFlying(dt) {
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i]; if (f.hands) { if (hand(f, dt)) { H.dispose(f.model); flying.splice(i, 1); } continue; } f.t += dt / (f.time || 0.8); const k = smooth(f.t), up = a => (a.y != null ? a.y : (a.seat ? a.seat.y : 0) + 0.5);
        f.model.visible = f.t > 0;
        f.model.position.set(f.a.x + (f.b.x - f.a.x) * k, up(f.a) + (up(f.b) - up(f.a)) * k + Math.sin(Math.PI * clamp(f.t, 0, 1)) * 0.45, f.a.z + (f.b.z - f.a.z) * k); f.model.rotation.y += dt * 5;
        if (f.t >= 1) { H.dispose(f.model); flying.splice(i, 1); }
      }
    }
    return actors;
  }
})(window.Hall);

// ==================== the toys ====================
// Hall.catToys — what a cat is played with (Hall.actors.tease), each of them one skinned mesh and so one draw call, there only as
// long as it is played with. Every piece hangs on a bone of its own, in the measures of the room; geometry is made once and kept.
//   has(key) · room(world, { x, z }, yaw) → bool: there is floor enough before it · play({ THREE, scene, world, key, from, yaw, seconds, pop }) → { tip(), hand(), eye, done, stop(), update(dt) → bool, dispose() }
// The field it moves in lies before whoever plays, about a metre away, as far as walls and furniture leave room. It darts and stops, as
// a mouse would: a cat runs 1.3 m/s after it, so it goes at about 0.8, and 0.4 m up at most.
(function (H) {
  const { TAU, clamp, lerp, ease, smooth, forward } = H.util, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEYS = ['feather', 'yarn', 'ball', 'bubble', 'leaf'], LINE = 0.42, POLE = 0.70, NODES = 9, FLOATING = 5, ROD = 0.60, WAND = 0.165;
  const WOOD = 0xc98f55, CORAL = 0xf58f78, ROSE = 0xffc2b0, MINT = 0x9fdcc6, BUTTER = 0xffd76e, LILAC = 0xc4aeea, MILK = 0xfff6e4, GREEN = 0x86b95c, PALE = 0xc3dd8a;
  const made = new Map(), mats = {};

  // parts: [bone, geometry with position, normal, color]; clear: how much of it can be seen through.
  function join(THREE, parts) {
    const pos = [], nor = [], col = [], si = [], sw = [], index = [];
    for (const [bone, g, alpha = 1] of parts) {
      const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, on = g.attributes.node;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i), alpha); si.push(on ? on.getX(i) : bone, 0, 0, 0); sw.push(1, 0, 0, 0); }
      for (let i = 0; i < g.index.count; i++) index.push(base + g.index.getX(i)); g.dispose();
    }
    const g = new THREE.BufferGeometry(), put = (name, l, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
    put('position', pos, 3); put('normal', nor, 3); put('color', col, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); put('skinWeight', sw, 4); g.setIndex(index); g.userData.shared = true; return g;
  }
  // A thread from bone to bone, bent however they lie.
  function thread(THREE, first, r, color) {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], col = [], node = [], index = [], c = new THREE.Color(color), N = 5;
    for (let i = 0; i < NODES; i++) for (let j = 0; j < N; j++) { const a = j * TAU / N; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); nor.push(Math.cos(a), 0, Math.sin(a)); col.push(c.r, c.g, c.b); node.push(first + i); if (i) { const b = i * N + j, d = i * N + (j + 1) % N; index.push(b - N, b, d - N, d - N, b, d); } }
    for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['node', node, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, k)); g.setIndex(index); return g;
  }
  const MODELS = {
    __proto__: null,
    // The rod along -y from the hand (0) to its end, three soft feathers and a bead there.
    feather(THREE) {
      const s = H.sculpt(THREE); s.cyl(0, -0.20, 0, 0.0085, 0.0065, 0.56, WOOD, { seg: 8 }); s.ball(0, 0.085, 0, 0.012, 0.012, 0.012, BUTTER, { seg: 10 }); s.ball(0, -0.485, 0, 0.017, 0.017, 0.017, BUTTER, { seg: 12 });
      for (const [a, color, long] of [[0, CORAL, 0.078], [2.1, MINT, 0.066], [4.2, MILK, 0.070]]) { const x = Math.sin(a), z = Math.cos(a); s.ball(x * 0.026, -0.490 - long * 0.85, z * 0.026, 0.029, long, 0.010, color, { seg: 12, ry: a, rx: -0.30 }); s.cyl(x * 0.030, -0.490 - long * 0.85, z * 0.030, 0.0035, 0.0035, long * 1.7, 0xfffaf0, { seg: 5, ry: a, rx: -0.30 }); }
      return [[0, s.geometry()]];
    },
    // A ball of coral wool, wound this way and that, and its thread.
    yarn(THREE) {
      const s = H.sculpt(THREE); s.ball(0, 0, 0, 0.052, 0.052, 0.052, 0xe97f69, { seg: 18 });
      for (let i = 0; i < 9; i++) s.ring(0, 0, 0, 0.0515, 0.0062, i % 3 ? CORAL : 0xffab97, { seg: 22, tube: 5, rx: i * 1.13, rz: i * 2.31 });
      return [[0, s.geometry()], [0, thread(THREE, 1, 0.0050, CORAL)]];
    },
    // Butter and mint, with a slit like a little bell.
    ball(THREE) {
      const s = H.sculpt(THREE); s.ball(0, 0, 0, 0.056, 0.056, 0.056, BUTTER, { seg: 20 }); s.ring(0, 0, 0, 0.0545, 0.0070, MINT, { seg: 26, tube: 6 });
      s.box(0, 0.0545, 0, 0.052, 0.006, 0.008, 0xb98436); for (const q of [-1, 1]) s.ball(q * 0.026, 0.0480, 0, 0.0085, 0.0085, 0.0085, 0xb98436, { seg: 8 });
      return [[0, s.geometry()]];
    },
    // A wand with a ring, and bubbles: seen through, but for a glint and the edge (glassy).
    bubble(THREE) {
      const s = H.sculpt(THREE), parts = []; s.cyl(0, 0.045, 0, 0.0085, 0.0085, 0.17, LILAC, { seg: 8 }); s.ring(0, WAND, 0, 0.040, 0.0075, LILAC, { seg: 22, tube: 6, rx: Math.PI / 2 }); s.ball(0, -0.045, 0, 0.013, 0.013, 0.013, BUTTER, { seg: 10 }); parts.push([0, s.geometry()]);
      for (let i = 0; i < FLOATING; i++) { const b = H.sculpt(THREE), g = H.sculpt(THREE); b.ball(0, 0, 0, 1, 1, 1, [0x6fc3f2, 0xf58fc0, 0xa78df0][i % 3], { seg: 18 }); g.ball(-0.42, 0.60, 0.48, 0.15, 0.20, 0.10, 0xffffff, { seg: 8, rz: 0.6 }); g.ball(0.45, 0.55, -0.50, 0.12, 0.16, 0.10, 0xffffff, { seg: 8, rz: -0.6 }); parts.push([1 + i, b.geometry(), 0.12], [1 + i, g.geometry(), 0.95]); }
      return parts;
    },
    // Not one of KEYS: this one is held standing up (actors.wand). A long rod along +y from the hand (0), a line of NODES, and three feathers and a bell at its end.
    wand(THREE) {
      const s = H.sculpt(THREE), g = H.sculpt(THREE); s.cyl(0, POLE / 2 - 0.05, 0, 0.0070, 0.0105, POLE + 0.10, WOOD, { seg: 8 }); s.cyl(0, -0.01, 0, 0.0145, 0.0145, 0.15, MINT, { seg: 10 }); for (const y of [-0.085, 0.065]) s.ball(0, y, 0, 0.0165, 0.0165, 0.0165, BUTTER, { seg: 10 }); s.ball(0, POLE, 0, 0.012, 0.012, 0.012, CORAL, { seg: 8 });
      g.ball(0, 0, 0, 0.024, 0.024, 0.024, BUTTER, { seg: 12 }); for (const [a, color, long] of [[0, CORAL, 0.095], [2.1, MINT, 0.080], [4.2, LILAC, 0.086]]) { const x = Math.sin(a), z = Math.cos(a); g.ball(x * 0.034, -0.012 - long * 0.85, z * 0.034, 0.034, long, 0.011, color, { seg: 12, ry: a, rx: -0.36 }); g.cyl(x * 0.039, -0.012 - long * 0.85, z * 0.039, 0.0038, 0.0038, long * 1.7, 0xfffaf0, { seg: 5, ry: a, rx: -0.36 }); }
      return [[0, s.geometry()], [0, thread(THREE, 1, 0.0042, MILK)], [1 + NODES, g.geometry()]];
    },
    // Lying flat, its tips up a little.
    leaf(THREE) {
      const s = H.sculpt(THREE), g = new THREE.SphereGeometry(1, 16, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), wide = 0.052 * Math.sqrt(Math.max(0, 1 - z * z)) * (1 - 0.35 * z); const n = Math.hypot(x, p.getY(i)) || 1; p.setXYZ(i, x / n * wide * (n > 0.02 ? 1 : 0), 0.0055 * p.getY(i) + 0.022 * z * z + 0.10 * Math.abs(x / n * wide), z * 0.088); }
      g.computeVertexNormals(); s.add(g, GREEN, 0, 0, 0, { paint: (x, y, z) => (Math.abs(x) < 0.006 ? PALE : z < -0.03 ? 0x9cc865 : GREEN) }); s.tube([[0, 0.010, 0.07], [0, 0.026, 0.100], [0.008, 0.044, 0.124]], 0.0042, WOOD, { seg: 6, along: 6 });
      return [[0, s.geometry()]];
    },
  };
  function material(THREE, glassy) {
    const key = glassy ? 'glass' : 'matt'; if (mats[key]) return mats[key]; const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: glassy, depthWrite: !glassy }); m.userData.shared = true;
    // A bubble is all edge.
    if (glassy) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (vColor.a < 0.5) { float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = mix(0.16, 0.92, edge * edge); outgoingLight = mix(vec3(1.0), vColor.rgb, 0.35 + 0.65 * edge); }\n#include <opaque_fragment>'); };
    return (mats[key] = m);
  }

  const NEAREST = 0.62, clear = (world, x, z) => { const s = world.settle(x, z, 0.10); return Math.hypot(s.x - x, s.z - z) < 0.02; };
  function room(world, from, yaw) { const f = forward(yaw); return clear(world, from.x + f.x * (NEAREST + 0.15), from.z + f.z * (NEAREST + 0.15)); }
  // high(): how far whoever holds it is off the ground just now.
  function play({ THREE, scene, world, key, from, yaw, seconds, pop, high: off = () => 0 }) {
    if (!made.has(key)) made.set(key, join(THREE, MODELS[key](THREE)));
    const many = key === 'yarn' ? 1 + NODES : key === 'wand' ? 2 + NODES : key === 'bubble' ? 1 + FLOATING : 1, bones = Array.from({ length: many }, () => new THREE.Bone()), mesh = new THREE.SkinnedMesh(made.get(key), material(THREE, key === 'bubble'));
    mesh.add(...bones); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.frustumCulled = false; scene.add(mesh);
    const f = forward(yaw), side = { x: -f.z, z: f.x }, r = Math.random, free = (x, z) => clear(world, x, z);
    // The field: so far ahead, so far to either side.
    let far = 0.98; while (far > NEAREST && !free(from.x + f.x * (far + 0.15), from.z + f.z * (far + 0.15))) far -= 0.09;
    const reachOf = q => { let w = 0.36; while (w > 0.06 && !free(from.x + f.x * far + side.x * q * w, from.z + f.z * far + side.z * q * w)) w -= 0.06; return w; }, wide = [reachOf(-1), reachOf(1)], deep = Math.min(0.17, far - 0.56);
    // A place: u metres ahead, v to the right, y up.
    const at = (u, v, y) => ({ x: from.x + f.x * u + side.x * v, y, z: from.z + f.z * u + side.z * v }), tip = at(far, 0, 0.06), palm = at(0.36, 0.25, 0.40), eye = { x: tip.x, z: tip.z };
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), calm = CALM ? 0.6 : 1;
    let t = 0, end = seconds, over, gone = false, u = far, v = 0, from_ = { u, v }, to = { u, v }, go = 1, takes = 1, rest = 0.5, legs = 0, high = 0, up = 0, turn = 0; const done = new Promise(ok => { over = ok; });
    // From stop to stop: smoothly, at about 0.8 m/s. Returns how far along this leg it is (0..1); rest counts the seconds it lies still.
    function dart(dt, calmFor, lift) {
      if (go >= 1) { if ((rest -= dt) > 0) return 1; from_ = { u, v }; for (let i = 0; i < 12; i++) { const q = r() * 2 - 1; to = { u: far + (r() * 2 - 1) * deep, v: q * wide[q < 0 ? 0 : 1] }; if (Math.hypot(to.u - u, to.v - v) > 0.24) break; } takes = Math.max(0.34, Math.hypot(to.u - u, to.v - v) * 1.45 / 0.8) / calm; go = 0; rest = calmFor(); up = lift(); legs++; }
      go = Math.min(1, go + dt / takes); const k = smooth(go); u = lerp(from_.u, to.u, k); v = lerp(from_.v, to.v, k); return go;
    }
    const set = (p, q) => { p.x = q.x; p.y = q.y; p.z = q.z; }, roll = (bone, was) => { const dx = tip.x - was.x, dz = tip.z - was.z, d = Math.hypot(dx, dz); if (d > 1e-5) bone.quaternion.premultiply(Q.setFromAxisAngle(X.set(dz / d, 0, -dx / d), d / 0.056)); };
    const PLAY = {
      // Up and over, down, a tremble on the floor; now and then it hangs in the air for a moment.
      feather(dt) {
        const k = dart(dt, () => 0.35 + r() * 0.65, () => (r() < 0.35 ? 0.30 : 0)), hop = Math.sin(Math.PI * k); high += clamp(up - high, -0.6 * dt, 0.6 * dt);
        const y = 0.055 + high + 0.13 * hop * (1 - high * 2) + (k >= 1 ? 0.014 * Math.sin(t * 21) * calm : 0), want = at(u, v + (k >= 1 ? 0.014 * Math.sin(t * 17) * calm : 0), y), b = at(0.20, 0.235, 0.52);
        X.set(want.x - b.x, want.y - b.y, want.z - b.z); const long = Math.max(ROD + 0.04, X.length()); X.normalize(); let low = Math.max(0, 0.05 - (b.y + X.y * long));
        set(palm, { x: b.x + X.x * (long - ROD), y: b.y + X.y * (long - ROD) + low, z: b.z + X.z * (long - ROD) }); set(tip, { x: b.x + X.x * long, y: b.y + X.y * long + low, z: b.z + X.z * long });
        bones[0].position.copy(palm); bones[0].quaternion.setFromUnitVectors(DOWN, X);
      },
      // It is pulled over the floor by its thread.
      yarn(dt) {
        const was = { ...tip }, k = dart(dt, () => 0.4 + r() * 0.8, () => 0), pull = k < 1 ? Math.sin(Math.PI * Math.min(1, k * 1.6)) : 0; set(tip, at(u, v, 0.057 + 0.025 * Math.abs(Math.sin(k * Math.PI * 2)) * (k < 1 ? 1 : 0))); roll(bones[0], was); bones[0].position.copy(tip);
        set(palm, at(0.35 - 0.055 * pull, 0.24 + 0.15 * v, 0.33 + 0.085 * pull + (k >= 1 ? 0.012 * Math.sin(t * 9) * calm : 0)));
        // (from the hand, a little slack, along the floor, to the ball)
        for (let i = 0; i < NODES; i++) { const q = i / (NODES - 1), p = bones[1 + i].position; p.set(lerp(palm.x, tip.x, q), Math.max(0.008, lerp(palm.y, tip.y, q) - (0.42 - 0.22 * pull) * q * (1 - q) * 1.5), lerp(palm.z, tip.z, q)); p.x += side.x * 0.030 * Math.sin(q * 7 + t) * q * (1 - q) * 4; p.z += side.z * 0.030 * Math.sin(q * 7 + t) * q * (1 - q) * 4; }
        for (let i = 0; i < NODES; i++) { X.copy(bones[Math.min(NODES, 2 + i)].position).sub(bones[Math.max(1, i)].position).normalize(); bones[1 + i].quaternion.setFromUnitVectors(UP, X); }
      },
      // Rolled away, two little bounces, and it comes back to the hand.
      ball(dt) {
        const was = { ...tip }, near = { u: 0.53, v: 0.17 }; if (!legs) { u = near.u; v = near.v; legs = 1; rest = 0.35; from_ = { ...near }; to = { ...near }; }
        if (go >= 1 && (rest -= dt) <= 0) { legs++; from_ = { u, v }; if (legs % 2) to = { ...near }; else { const q = r() * 2 - 1; to = { u: far + r() * deep, v: q * wide[q < 0 ? 0 : 1] }; } takes = Math.max(0.6, Math.hypot(to.u - u, to.v - v) * 1.5 / 0.8) / calm; go = 0; rest = legs % 2 ? 0.30 : 0.55 + r() * 0.7; }
        if (go < 1) go = Math.min(1, go + dt / takes); const k = 1 - (1 - go) ** 1.7, away = legs % 2 === 0, b = away && go < 1 ? 0.075 * Math.abs(Math.sin(Math.PI * Math.min(1, go * 1.35) * 2)) * (1 - go) : 0; u = lerp(from_.u, to.u, k); v = lerp(from_.v, to.v, k);
        set(tip, at(u, v, 0.060 + b)); roll(bones[0], was); bones[0].position.copy(tip);
        const by = clamp(1 - Math.hypot(u - near.u, v - near.v) / 0.20, 0, 1), tap = away && go < 0.3 ? Math.sin(Math.PI * go / 0.3) : 0; high = ease(high, by, 0.10, dt); set(palm, at(lerp(0.37, 0.46, high) + 0.06 * tap, lerp(0.27, 0.19, high), lerp(0.31, 0.165, high)));
      },
      // It sways before the cat, and is let down to it at the height of a jump: the higher the jump, the less.
      wand(dt) {
        if (!fly) fly = { at: null, vx: 0, vy: 0, vz: 0, down: 0, want: 0, for: 0 }; const w = fly, h = off(); if ((w.for -= dt) < 0) w.want = 0; w.down = ease(w.down, w.want, 0.16, dt);
        const lift = 0.88 - 0.42 * w.down + 0.05 * Math.sin(t * 3.1) * calm, side1 = 0.30 * Math.sin(t * 2.3) * calm * (1 - Math.min(1, w.down * 1.4)), c = Math.cos(lift); set(palm, at(0.23, 0.225 - 0.05 * side1, 0.565 + h * 1.0 + 0.10 * Math.min(1, h * 2.4)));
        X.set((f.x * Math.cos(side1) + side.x * Math.sin(side1 - 0.16)) * c, Math.sin(lift), (f.z * Math.cos(side1) + side.z * Math.sin(side1 - 0.16)) * c).normalize(); bones[0].position.copy(palm); bones[0].quaternion.setFromUnitVectors(UP, X); const e = { x: palm.x + X.x * POLE, y: palm.y + X.y * POLE, z: palm.z + X.z * POLE };
        // The feathers hang from there, and come after.
        if (!w.at) w.at = { x: e.x, y: e.y - LINE, z: e.z }; const steps = Math.max(1, Math.ceil(dt / 0.012)), d = dt / steps; for (let i = 0; i < steps; i++) { w.vx += ((e.x - w.at.x) * 46 - w.vx * 4.2) * d; w.vz += ((e.z - w.at.z) * 46 - w.vz * 4.2) * d; w.vy += ((e.y - LINE - w.at.y) * 90 - w.vy * 9) * d; w.at.x += w.vx * d; w.at.y += w.vy * d; w.at.z += w.vz * d; }
        const dx = w.at.x - e.x, dy = w.at.y - e.y, dz = w.at.z - e.z, long = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, LINE * 1.12 / long); set(tip, { x: e.x + dx * k, y: Math.max(0.16, e.y + dy * k), z: e.z + dz * k });
        for (let i = 0; i < NODES; i++) { const q = i / (NODES - 1), p = bones[1 + i].position; p.set(lerp(e.x, tip.x, q), lerp(e.y, tip.y, q), lerp(e.z, tip.z, q)); const s = 0.018 * Math.sin(Math.PI * q); p.x -= w.vx * s; p.z -= w.vz * s; }
        for (let i = 0; i < NODES; i++) { X.copy(bones[Math.min(NODES, 2 + i)].position).sub(bones[Math.max(1, i)].position).normalize(); bones[1 + i].quaternion.setFromUnitVectors(UP, X); }
        X.set(-dx * 0.7, 1, -dz * 0.7).normalize(); const b = bones[1 + NODES]; b.position.set(tip.x, tip.y, tip.z); b.quaternion.setFromUnitVectors(UP, X).multiply(Q.setFromAxisAngle(UP, yaw + t * 1.3 * calm));
      },
      // One after the other out of the wand, down to where a cat can reach them.
      bubble(dt) {
        set(palm, at(0.36 + 0.02 * Math.sin(t * 2.1), 0.22 + 0.075 * Math.sin(t * 1.25) * calm, 0.47 + 0.015 * Math.sin(t * 2.6))); bones[0].position.copy(palm); X.set(f.x * 0.42, 1, f.z * 0.42).normalize(); bones[0].quaternion.setFromUnitVectors(UP, X).multiply(Q.setFromAxisAngle(UP, yaw));
        if (!blown) blown = Array.from({ length: FLOATING }, (_, i) => ({ t: -0.45 - i * 0.80, lasts: 3.4 })); let lead = null;
        const cats = (world.cats || []).filter(c => Math.hypot(c.x - from.x, c.z - from.z) < 2);
        blown.forEach((o, i) => {
          const bone = bones[1 + i]; o.t += dt; if (o.t < 0) { bone.scale.setScalar(0); return; }
          if (!o.to) { const q = r() * 2 - 1; Object.assign(o, { a: { x: palm.x + X.x * WAND, y: palm.y + X.y * WAND, z: palm.z + X.z * WAND }, to: at(far + (r() * 2 - 1) * deep, q * wide[q < 0 ? 0 : 1], 0.13 + 0.07 * r()), size: 0.045 + 0.024 * r(), p: r() * 6, lasts: (2.9 + r() * 0.9) / calm, burst: 0 }); }
          const k = Math.min(1, o.t / o.lasts), h = smooth(k), bob = Math.sin(o.t * 2.3 + o.p) * 0.035 * Math.sin(Math.PI * k), p = bone.position.set(lerp(o.a.x, o.to.x, h) + side.x * bob, lerp(o.a.y, o.to.y, k ** 1.3) + 0.10 * Math.sin(Math.PI * k), lerp(o.a.z, o.to.z, h) + side.z * bob);
          if (!o.burst && (k >= 1 || (p.y < 0.40 && cats.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 0.17 && p.y - c.y < 0.40)))) { o.burst = 1e-4; pop(); }
          if (o.burst) { o.burst += dt; if (o.burst > 0.11) { Object.assign(o, { t: t > end - 1.2 ? -99 : -0.15 - r() * 0.5, to: null }); bone.scale.setScalar(0); return; } }
          const w = 1 + 0.06 * Math.sin(o.t * 6 + o.p) * (1 - k), s = o.size * smooth(o.t / 0.35) * (1 + 3.5 * o.burst); bone.scale.set(s * w, s / w, s * w); if (o.t > 0.7 && !o.burst && (!lead || o.t / o.lasts > lead.k)) lead = { k: o.t / o.lasts, p };
        });
        // (from one bubble to the next no faster than a cat can turn to it)
        if (lead) { const dx = lead.p.x - tip.x, dy = Math.min(0.40, lead.p.y) - tip.y, dz = lead.p.z - tip.z, q = Math.min(1, 1.1 * dt / Math.max(1e-4, Math.hypot(dx, dy, dz))); tip.x += dx * q; tip.y += dy * q; tip.z += dz * q; }
      },
      // The hand fans it up; it sways down again somewhere else.
      leaf(dt) {
        if (go >= 1 && (rest -= dt) <= 0) { from_ = { u, v }; for (let i = 0; i < 12; i++) { const q = r() * 2 - 1; to = { u: far + (r() * 2 - 1) * deep, v: q * wide[q < 0 ? 0 : 1] }; if (Math.hypot(to.u - from_.u, to.v - from_.v) > 0.22) break; } go = 0; takes = (2.0 + r() * 0.5) / calm; rest = 0.6 + r() * 0.6; turn = (r() - 0.5) * 3; }
        go = Math.min(1, go + dt / takes); const fall = clamp((go - 0.22) / 0.78, 0, 1), rose = smooth(go / 0.24) * (1 - fall ** 1.35), sway = Math.sin(fall * TAU * 1.5) * (1 - fall) * (go < 1 ? 1 : 0), k = smooth(go); u = lerp(from_.u, to.u, k); v = lerp(from_.v, to.v, k);
        set(tip, at(u, clamp(v + 0.085 * sway, -wide[0] - 0.05, wide[1] + 0.05), 0.014 + 0.36 * rose + 0.018 * Math.abs(sway))); bones[0].position.copy(tip);
        const spin = turn * k; high = go < 1 ? spin : high; bones[0].quaternion.setFromAxisAngle(UP, yaw + (go < 1 ? up + spin : up)).multiply(Q.setFromAxisAngle(Y.set(0, 0, 1), -0.85 * sway)).multiply(Q.setFromAxisAngle(Y.set(1, 0, 0), 0.35 * rose * Math.cos(t * 5))); if (go >= 1 && turn) { up += turn; turn = 0; }
        const fan = go < 0.30 ? Math.sin(go / 0.30 * Math.PI * 3) * (1 - go / 0.30) : 0, ready = go >= 1 && rest < 0.35 ? 1 : 0; set(palm, at(0.42 + 0.075 * fan, 0.23 + 0.04 * v, 0.30 + 0.095 * Math.abs(fan) + 0.05 * ready));
      },
    };
    let blown = null, fly = null;
    const g = {
      eye, done, tip: () => ({ x: tip.x, y: tip.y, z: tip.z }), hand: () => (gone ? null : palm),
      lifted(k) { if (fly) { fly.want = k > 1.2 ? 0.75 : 1; fly.for = 0.55; } }, stop() { end = Math.min(end, t); }, dispose() { if (gone) return; gone = true; over(); mesh.skeleton.dispose(); H.dispose(mesh); },
      update(dt) {
        if (gone) return false; t += dt; if (t >= end) over(); const k = Math.min(smooth(t / 0.45), 1 - smooth((t - end) / 0.22)); if (t > end + 0.22) { g.dispose(); return false; }
        PLAY[key](Math.min(dt, 0.1)); eye.x = tip.x; eye.z = tip.z; if (key === 'bubble') { bones[0].scale.setScalar(k); if (t > end) for (let i = 1; i < many; i++) bones[i].scale.multiplyScalar(k); } else for (const b of bones) b.scale.setScalar(Math.max(0.001, k)); return true;
      },
    };
    g.update(0); return g;
  }
  H.catToys = { KEYS, has: k => KEYS.includes(k), room, play, model: (THREE, key) => { if (!made.has(key)) made.set(key, join(THREE, MODELS[key](THREE))); return made.get(key); } };
})(window.Hall);
