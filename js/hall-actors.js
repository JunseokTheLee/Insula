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
//   actors.puff(id | null, shape)      two seconds of what rises round somebody (Hall.treats.puff)
//   actors.update(dt) · actors.lively    true while something moves quickly
//   actors.clearView(camera)       leaves out whoever stands right before the lens
//   actors.onSit = seat | null => {}     I sat down / got up
//   actors.unbench()               not onto the bench I happen to stand by: only after I have been away from it
//   actors.lead = (actor, dt) => { x, z, vx, vz } | null     whoever walks at somebody's hand goes there instead of their own way, vx, vz: how fast
//                                  that place moves (js/hall-hands.js). a.says: whose hand they say they hold; a.way: the path they have told; a.led: who leads them; a.heads: which way
//                                  the two look; a.grip: the hand is taken; me.pair: I lead, and they are to my right (1) or left (-1)
//   actors.selfId                  my user id, to settle who keeps a seat two people took at once
//   actors.pass                    as a guest: my number of today, by which the others know me (js/hall-together.js); else null
"use strict";
(function (H) {
  const { clamp, turnTo, smooth, forward, heading } = H.util;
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
      };
      doll.height = () => tall() * a.size + a.lift + 0.19 * a.air + (a.seat ? H.RIG.body.bottom * (1 - a.size) : 0);
      // Every bite can be heard: mine clearly, somebody else's only from nearby.
      doll.onBite = n => {
        const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.6;
        if (a.eat && near > 0.02 && sound.bite) sound.bite(a.eat, near, n);
      };
      return a;
    }
    function pose(a) { a.doll.root.position.set(a.x, a.lift, a.z); a.doll.root.rotation.y = a.yaw; if (!a.pop) a.doll.root.scale.setScalar(a.size); }
    // As large, and as high up, as its snack has it. Whatever needs hands or feet
    // in their own place is done standing, and full-sized: the cat, the can, a flower on the floor.
    function shape(a, dt) {
      const own = (a === me && actors.plain) || a.petting || (a.busy && /^(water|flower|pet)$/.test(a.busy.name)), size = own ? 1 : treats.size(idOf(a)), air = own || a.seat || a.hop || treats.mood(idOf(a)) !== 'float' ? 0 : 1;
      a.size = H.util.ease(a.size, size, 0.45, dt); if (Math.abs(a.size - size) < 0.002) a.size = size;
      a.air = H.util.ease(a.air, air, 0.7, dt); if (a.air < 0.004) a.air = 0; a.lift = a.air ? a.air * (0.11 + 0.035 * Math.sin(performance.now() / 1000 * 1.1 + H.util.hash(idOf(a)) % 7)) : 0;
    }
    function remove(a) { a.doll.dispose(); }

    const me = actor(null);
    const actors = {
      me, peers, people: [], reserved: null, before: 0, onSit: null, onTreat: null, selfId: '', pass: null, lead: null,
      get lively() { return said > 0 || me.walking || !!me.hop || flying.length > 0 || soaking.length > 0 || sparks.lively || [me, ...peers.values()].some(p => p.walking || p.hop || p.pop || p.petting || p.leap > 0); },
      dress(look) { me.look = look; clothe(me.doll, look); },
      paintOf: null, can(on, what) { if (me.doll.can) me.doll.can(on, what); }, repaint() { if (me.doll.repaint) me.doll.repaint(); }, unbench() { armed = false; },
      magic: (id = null) => treats.now(id == null ? actors.selfId : id),
      plain: false, closer, resume,
      place, refit, walkTo, stop, spotFor, sit, stand, freeSeat, eat, gesture, nearest, share, present, wave, feel, jump, puff: (id, shape) => { const a = find(id); if (a) treats.puff(idOf(a), shape); }, offer, treat, pet, soak, peer, gone, clear, update, clearView,
    };

    function place(x, z, yaw) {
      me.x = x; me.z = z; me.yaw = yaw; me.vx = me.vz = 0; me.seat = null; me.path = null; me.then = null; me.face = null; me.hop = null; me.pop = null; me.still = 0;
      me.art = world.artAt(x, z); armed = false; if (me.eat) eat(null); if (me.petting) calmDown(me);
      pose(me);
    }
    function refit(by) {
      const seatOf = a => a.seat && world.seats.find(s => s.id === a.seat.id && Math.hypot(s.x - a.seat.x - by.x, s.z - a.seat.z - by.z) < 0.4);
      for (const a of [me, ...peers.values()]) {
        a.x += by.x; a.z += by.z; if (a !== me) { a.sx += by.x; a.sz += by.z; }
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
      if (me.seat || me.hop || me.path || me.walking || me.busy || me.eat || me.led || me.still < 0.7) return;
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
      for (const s of world.seats) { const d = Math.hypot(s.x - x, s.z - z); if (d < near && d < (range ?? s.near ?? usual) && !taken(s)) { near = d; best = s; } }
      return best;
    }
    // A small hop between the floor and the seat.
    function hop(a, to, seat) { a.hop = { t: 0, x: a.x, z: a.z, yaw: a.yaw, to, seat }; a.vx = a.vz = 0; a.walking = false; }
    function sit(seat) {
      if (!seat || me.seat || taken(seat)) return false;
      me.path = null; me.then = null; me.seat = seat; hop(me, { x: seat.x, z: seat.z, yaw: seat.yaw }, seat); sound.play('sit');
      if (actors.onSit) actors.onSit(seat);
      return true;
    }
    function stand() {
      if (!me.seat) return;
      const s = me.seat, f = forward(s.yaw), to = world.settle(s.x + f.x * 0.62, s.z + f.z * 0.62, H.BODY_R);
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
      const now = a.busy = { name }; return Promise.resolve(a.doll.play(name, how)).catch(() => {}).then(() => { if (a.busy === now) a.busy = null; });      // (another may have taken over)
    }
    function setEat(a, key) {
      if (a.eat === key) return;
      if (a.eat && a.ate >= FINISHED) finished(a);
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
      if (!b.petting) watch(b, a, 2.5); if (a.walking || a.hop || a.petting) return;
      turnToward(a, b); gesture(fromId, a.eat ? 'greet' : 'wave');
    }
    // Nobody is torn away from what they are doing for it.
    const BUSY = /^(water|flower|give|take)$/, SOUND = { cheer: 'glee', dance: 'glee', laugh: 'laugh', thumb: 'praise', heart: 'praise', clap: 'clap', gasp: 'wow', doze: 'sleepy', stretch: 'sleepy', tummy: 'rumble', look: 'hey', beckon: 'hey', wave: 'hey' };
    const idle = p => !p.walking && !p.vx && !p.vz && !p.path && !p.hop && !p.pop && !p.petting && !p.eat && !(p.busy && BUSY.test(p.busy.name));
    function feel(fromId, toId, key) {
      const f = H.feeling ? H.feeling(key) : null, who = id => (id == null || id === actors.selfId || id === actors.pass ? me : peers.get(id)), a = who(fromId); let b = toId == null ? null : who(toId); if (!f || !a) return; if (b === a) b = null;
      const free = idle(a); if (free) { if (b) turnToward(a, b); gesture(a.id, f.move); } else if (b && !a.petting) watch(a, b, 2.5);
      if (b && idle(b)) turnToward(b, a); else if (b && !b.petting) watch(b, a, 2.5);
      if (b && later.length < 24) later.push({ t: 1.05, run: () => { if (idle(b) && !b.busy) gesture(b.id, 'glad'); } });
      if (f.puff) treats.puff(idOf(a), f.puff, b && idOf(b)); said = 3.4;
      const near = a === me ? 1 : clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / HEAR_RANGE, 0, 1) * 0.7, name = SOUND[f.move] || 'tender'; if (near > 0.02) sound.play(name === 'clap' && !free ? 'praise' : name, near);
    }
    function offer(id, to) { const a = find(id); if (a && !a.walking && !a.hop) { turnToward(a, to); gesture(id, 'give'); } }
    // Somebody who is just walking on, or eating, has no hand free: then the thing only flies over to them. (key 'fruit': picture fruits)
    function present(fromId, toId, key) {
      const a = find(fromId), b = find(toId); if (!a || !b || a === b) return; const ready = p => !p.walking && !p.hop && !p.petting;
      if (ready(a)) { turnToward(a, b); gesture(fromId, 'give'); }
      if (ready(b)) { turnToward(b, a); if (!b.eat) setTimeout(() => { if (ready(b)) gesture(toId, 'take').then(() => { if (ready(b) && !b.busy && !b.eat) gesture(toId, 'cheer'); }); }, 260); }
      const model = key === 'fruit' ? H.fruits && H.fruits.model(THREE) : key === 'photo' ? H.photoBook && H.photoBook.model(THREE) : H.items.build(THREE, key); if (!model) return;
      scene.add(model); flying.push({ model, a, b, t: -0.4, time: 0.8 }); sound.play('gift');
    }
    function treat(id, key, to, late = 0) {
      const a = find(id); if (!a) return;
      turnToward(a, to); gesture(id, 'give');
      const model = late < 800 && H.items.build(THREE, key); if (!model) return;
      scene.add(model); flying.push({ model, a, b: { x: to.x, y: to.y || 0, z: to.z }, t: -0.25 + Math.max(0, late) / 640, time: 0.64 }); sound.play('gift');
    }
    // Busy from the start: nobody sits down, greets or steps aside while the cat is still on its way to them.
    function pet(id, spot) {
      const a = find(id); if (!a) return;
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
      // (yaw null: it has just stopped and is still turning; the picture before it will settle which way)
      if (!p.vx && !p.vz && s.yaw != null && !p.led) p.face = s.yaw;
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
      if (s.magic) { treats.resume(id, s.magic); if (isNew) { p.size = treats.size(id); } }
      pose(p);
    }
    function gone(id) { const p = peers.get(id); if (!p) return; peers.delete(id); treats.stop(id); remove(p); }
    function clear() { for (const id of [...peers.keys()]) gone(id); for (const f of flying.splice(0)) H.dispose(f.model); soaking.length = 0; greeted.clear(); later.length = said = 0; sparks.clear(); treats.clear(actors.selfId); }

    // ---------- every frame ----------
    function update(dt) {
      steer(dt); moveMe(dt);
      for (const p of peers.values()) movePeer(p, dt);
      meals(dt); said = Math.max(0, said - dt); for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].run();
      for (const a of [me, ...peers.values()]) { settleActor(a, dt); }
      makeRoom(); greetings(dt); updateMotes(dt); updateFlying(dt);
      actors.people = [me, ...peers.values()].map(a => ({ id: a === me ? actors.selfId : a.id, x: a.x, z: a.z, up: a.seat ? a.seat.y - H.RIG.body.bottom * a.size : 0, seat: a.seat ? a.seat.id : null, yaw: a.yaw, walking: a.walking, size: a.size, air: a.air, lift: a.lift }));
      sparks.update(dt, actors.people, world.camera); treats.update(dt, actors.people, world.camera);
    }
    // The camera stands well behind my doll, so somebody may well stand between
    // the two, and a hat that near would cover the whole picture. They are left
    // out while they do; two distances, or one on the line would flicker.
    // Somebody who is left standing there hides me (actors.before) — unless the
    // camera looks at me over their head, or at the whole room from afar.
    function clearView(camera) {
      const c = camera.position, mx = me.x - c.x, mz = me.z - c.z, mine = Math.hypot(mx, mz) || 1; actors.before = 0;
      for (const p of peers.values()) {
        const px = p.x - c.x, pz = p.z - c.z, d = Math.hypot(px, pz); p.hidden = d < (p.hidden ? 2.3 : 2) && d < mine - 0.4;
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
        const v = (w.run ? H.RUN : H.WALK) * Math.max(0.35, len), k = 1 - Math.exp(-dt * 14);
        me.vx += (w.x / len * v - me.vx) * k; me.vz += (w.z / len * v - me.vz) * k; me.steered = true;
      } else if (me.steered) { me.vx = me.vz = 0; me.steered = false; }
    }
    function moveMe(dt) {
      if (me.hop || me.seat) return;
      const to = actors.lead && actors.lead(me, dt); if (to) { beside(me, to, dt); me.vx = me.ux; me.vz = me.uz; return; } me.pop = null;
      if (me.path) {
        const to = me.path[0], dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz), v = H.WALK * 1.1;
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
      o.t += dt; if (!o.there && o.t >= VANISH) { o.there = true; if (!p.hop && !p.seat) { p.x = p.sx; p.z = p.sz; } }
      const done = o.t >= POP; if (done) p.pop = null;
      p.doll.root.scale.setScalar(p.size * (done ? 1 : Math.max(0.01, o.there ? smooth((o.t - VANISH) / (POP - VANISH)) : 1 - smooth(o.t / VANISH))));
      return true;
    }
    // What everybody has in common: turning, sitting, the feet, idle habits.
    function settleActor(a, dt) {
      if (a.hop) {
        const h = a.hop; h.t += dt / 0.42; const k = smooth(h.t);
        a.x = h.x + (h.to.x - h.x) * k; a.z = h.z + (h.to.z - h.z) * k; a.yaw = h.yaw + turnTo(h.to.yaw, h.yaw) * k;
        // (getting up to go somewhere: that walk has already said which way to face at its end)
        if (h.t >= 1) { a.hop = null; if (!a.path) a.face = h.to.yaw; }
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
      if (a.leap > 0) a.leap -= dt; shape(a, dt); a.doll.setMotion({ speed: v / Math.sqrt(a.size), seat: a.seat ? a.seat.y / a.size : 0 }); a.doll.mood(treats.mood(idOf(a))); if (a.petting) caress(a); habits(a, dt);
      a.doll.update(dt); pose(a);
      if (mine) { if (me.seat && !me.hop && world.room && !world.seats.some(s => s.id === me.seat.id)) stand(); maybeSit(); }      // (what I sat on has been taken away)
    }
    // In front of a picture: a few slow nods, or up on the toes for a closer look.
    function habits(a, dt) {
      if (a.eat) return;
      // (after something filling: a pat on the belly, sitting or standing)
      if (!a.walking && !a.busy && !a.hop && (a.seat || a.still > 0.5) && (a.patIn -= dt) < 0 && /^(bounce|waddle)$/.test(treats.mood(idOf(a)))) { const m = treats.now(idOf(a)); a.patIn = m && m.all - m.left > 60 ? 18 + Math.random() * 14 : 6 + Math.random() * 4; gesture(a.id, 'pat'); return; }
      if (!a.art || a.seat || a.busy || a.still < 1) return;
      if ((a.idle -= dt) > 0) return;
      a.idle = 4 + Math.random() * 6; gesture(a.id, Math.random() < 0.62 ? 'nod' : 'tiptoe');
    }
    // What it does before a picture or of itself goes on meanwhile; whoever is busy with anything else stays on the ground.
    function jump(id) {
      const a = find(id); if (!a || !a.doll.leap || a.seat || a.hop || a.pop || a.petting || a.eat || (a.busy && !/^(nod|tiptoe|absorb|glad|hiccup|pat)$/.test(a.busy.name)) || !a.doll.leap()) return false;
      a.leap = 0.95; return true;
    }
    function maybeSit() {
      if (me.seat || me.hop || me.led || me.pair || me.leap > 0) return;
      if (!armed) { if (!world.seats.some(s => Math.hypot(s.x - me.x, s.z - me.z) < SIT_REARM)) armed = true; return; }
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
        for (const [o, ms] of [[a, moving ? 0 : 260], [b, moving ? 140 : 620]]) setTimeout(() => { if (!o.petting) gesture(o.id, 'greet'); }, ms);
        if (a === me) sound.play('greet');
      }
    }
    function updateFlying(dt) {
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i]; f.t += dt / (f.time || 0.8); const k = smooth(f.t), up = a => (a.y != null ? a.y : (a.seat ? a.seat.y : 0) + 0.5);
        f.model.visible = f.t > 0;
        f.model.position.set(f.a.x + (f.b.x - f.a.x) * k, up(f.a) + (up(f.b) - up(f.a)) * k + Math.sin(Math.PI * clamp(f.t, 0, 1)) * 0.45, f.a.z + (f.b.z - f.a.z) * k); f.model.rotation.y += dt * 5;
        if (f.t >= 1) { H.dispose(f.model); flying.splice(i, 1); }
      }
    }
    return actors;
  }
})(window.Hall);
