// Hall.net — who else is in the room, live (2026-12-24, Supabase Realtime).
// Needs supabase-client.js, i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-data.js, hall-trail.js. Members see each other in here; a guest is never let
// into these channels. Members and guests see each other in channels of their own, see OPEN TO GUESTS
// below: js/hall-together.js has one of each and is what the rest of the hall talks to.
//
// THE BUDGET DECIDES THE DESIGN. Supabase counts a broadcast once for the
// sender and once for every receiver, so N people in a room cost N per
// message and N x N per round. Ten positions a second would burn the month's
// 5,000,000 in under two hours with ten people. So nobody sends positions on
// a clock: a visitor speaks only when what was agreed — they stand, or go
// straight on, or walk to the place they said — is no longer true, collects
// for a moment (LOW), and then tells the way really walked in one message. The
// others play it back that moment later (js/hall-trail.js), and their dolls
// walk after it (js/hall-actors.js).
//
// ONE LIMIT FOR THE WHOLE HALL. The site option `hallPerMinute` (720) is what
// everybody in the hall together may cost in a minute, whichever rooms they
// are in; each has an equal share of it (share below). So ten people for an
// hour every day come to at most about 27 % of the month's messages, even when
// all of them run about without a pause. Whoever has little left collects for
// longer: they are seen later, not in the wrong place. To know how many are in
// the hall, everybody is also in one channel that carries nothing but that
// (HEADS); coming and going there costs next to nothing.
//
// Hall.net.create({ settings, on, settle, magic, dance, picnic, pass, server }) -> net       settle: world.settle, to know where walls stop somebody;
//       magic(id): what a snack is doing to somebody just now (actors.magic, js/hall-actors.js; my own id for me), or null · dance(id): dance.wire of js/hall-dance.js · picnic(id): picnic.wire of js/hall-picnic.js ·
//       pass: this is about the channels guests share (OPEN TO GUESTS) · server: what to talk to instead of `sb`, for trying things out
//   net.join(room, state)   room: a Room (hall-data.js). Leaves the previous room by itself.
//   net.leave()
//   net.update(state)       call every frame with everything that is true of me now; this module
//                           works out whether, what and when to send. state:
//                           { look, x, z, yaw, vx, vz, seat, eat, path, c, hand }
//                           vx, vz: velocity in m/s; seat: seat id or null; eat: snack key or null.
//                           path: [{ x, z }, …] the way still ahead of a visitor who is walking to
//                           a place of their choice, else null. Worth giving: such a walk costs one
//                           message instead of three or four, and ends exactly where it should.
//                           c: my cat while it is out with me, as Hall.catPlan.write says it, or nothing. It is told
//                           like clothes: with what there is to say anyway
//                           hand: whose hand I hold, { id, lead, side } or null (js/hall-hands.js). Told at once. As long as somebody
//                           else leads me, nothing is said of my way: the others see me beside that one. (Guests are told of it as ever)
//   net.act(act)            something that happens once, for everybody in the room to see:
//                           { type: 'flower', work } · { type: 'share', to, key, half } ·
//                           (to: whom I share my snack with; half: the one I am eating already)
//                           { type: 'cat', cat, key, x, z, at }  I gave a cat a treat; cat: which
//                           one (0 … 63), x, z: where I stood, at: Date.now() of it ·
//                           { type: 'pet', cat, x, z, at }  I stroke it (not told when I have nearly
//                           used up my messages: nothing else holds these back) ·
//                           cat may also be somebody's id: then it is the cat that lives in the atelier we are in ·
//                           { type: 'pot', zone, plot, plant }  I have lifted a plant of mine there into a pot, or planted it again;
//                           { type: 'water', zone, plot, plant, colors }  I have watered a plant of the garden;
//                           what has become of it everybody reads from the database ·
//                           { type: 'water', do: 'open', round, left, n }  I have opened a water fight (js/hall-water-plan.js, MEMBERS; said by
//                           js/hall-water-net.js): round: its uuid, left: seconds until it begins, 0: nobody can come in any more, n: how many we are.
//                           Says false when it was not sent: hardly any messages left, or no line. The fight itself has a channel of its own ·
//                           { type: 'invite', to }  come and see my atelier, after we have both waved · { type: 'fit' }  I
//                           have put up something in mine: whoever is in it reads it anew (js/hall-atelier.js) ·
//                           { type: 'yard', lot }  I have decorated the yard before my house, that of this lot: the lots are
//                           read anew (js/hall-village.js). Not told when I have nearly used up my messages, as with 'fit' ·
//                           { type: 'present', to, key }  I gave them that to keep · { type: 'box', key }  I put
//                           it into the box of the artist whose room this is. Only to be looked at: whether
//                           something is really theirs now, whoever it is for asks the database ·
//                           { type: 'wave', to, back }  I wave to them; back: they have waved to me before (js/hall-greet.js).
//                           For this one act says false when the line is down ·
//                           { type: 'feel', key, to }  what I say with one press (js/hall-feelings.js); to: whom it
//                           is for, or null. Not told when I have nearly used up my messages, as with 'pet' ·
//                           { type: 'mate', do }  my cat does one of its tricks (Hall.catPlan.TRICKS), or 'wand': the two of us jump for
//                           a feather (mates.wand of js/hall-cat-mate.js). Likewise ·
//                           { type: 'mate', do: 'kneel' | 'tease' | 'ground', toy, for, x, z, yaw, far, up }  At x, z I kneel down for it, play with one of
//                             Hall.catWays.TOYS, or sit down on the floor (up: get up from it): actors.onLow of js/hall-actors.js. Likewise ·
//                           { type: 'dance', key, ms, left, to, yaw }  I begin to dance (js/hall-dance.js), along with `to`, or null;
//                           { type: 'dance', key: null }  I stop. It is heard as { type, key, zero, until, to, yaw }. Likewise ·
//                           { type: 'jump', n }  I jump (js/hall-jump.js); n: 0 … 999. Likewise ·
//                           { type: 'picnic', do: 'open', n, x, z, yaw }  I have spread a mat there and sit down at it (js/hall-picnic.js) ·
//                           { type: 'picnic', do: 'sit', n, at }  I sit down at the mat with that number, at its side `at` (0 … 3). Getting up is not told ·
//                           { type: 'spot', to, work, x, y }  for them alone: the place I love in the picture before us, 0 … 1 across
//                           and down it (js/hall-spot.js). Says false when it was not sent: hardly any messages left, or no line ·
//                           { type: 'hand', to }  I hold out a hand to them (js/hall-hands.js). Likewise · { type: 'hand', to, room }  for them
//                           alone, who hold mine: I am going into that room
//   net.count               people in the room, me included (1 when alone or not connected)
//   net.heads               people in the whole hall, all rooms together (0: not known)
//   net.whereabouts(ids)    who is in the whole hall, and in which of these rooms: Promise<Map<user id, room id | null>>,
//                           null: in none of them. Looks into each room for a moment, without being seen there and
//                           without costing the others anything. For admins (js/hall.js, openPeople)
//   net.inside(ids)         how many people are in each of these rooms, not counting me: Promise<Map<room id, number>>,
//                           never rejected. Looks in as above, but anybody may ask, so it tells HOW MANY AND NEVER WHO:
//                           keep it so. A room that is shut to me (the database decides that) or that did not answer is
//                           not in it; nothing is while I am a guest, off the line, or have hardly any messages left —
//                           each look costs me one. For the houses of the lane (js/hall-lane-people.js)
//   net.online              true while connected
//   net.first               false while another tab of mine is the one the others see
//   net.dispose()
//   on.peer(id, state, isNew)   somebody arrived (isNew) or changed; always the full state, except
//                               that yaw is null when all I know is that they came to a stop: which
//                               way they turned then is for the doll to work out (the picture
//                               before it, js/hall-actors.js)
//                               state.magic: only now and then, { key, other, left, mate } as for Hall.treats.resume
//                               state.cat: the cat that is out with them, { kind, name, wear } (Hall.catPlan.read), or null. The
//                               same object for as long as it is the same cat in the same clothes
//                               state.hand: whose hand they say they hold, { id, lead, side }, or null · state.way: the path they have
//                               told, when it is a walk to a place of their choice. The same object until they say something else
//   on.gone(id)                 somebody left
//   on.heads(n)                 net.heads has changed (may be left out)
//   on.act(id, act)             as given to net.act. A cat's `at` is by MY clock and never in the
//                               future or long gone: when the two clocks disagree, it is now
//   on.status(online, count)    either of the two changed
// People I have blocked never reach `on`.
//
// NOBODY HAS A NAME HERE. The hall is for looking at art without being looked
// at: no name is ever sent, and a visitor is known only by the colours and
// clothes of its doll. Keep it so (decided by the owner). The two moments when
// two people see a name for a few seconds are in js/hall-greet.js.
//
// HOW IT WORKS. One private channel per room, `hall:<room id>:<copy>`;
// supabase_hall.sql lets members in. When `hallPeopleMax` people are in a
// room, the next one finds the same room's second copy. In the channel:
//   Presence   who is here, and how they looked on coming in. The server takes
//              somebody out when their connection ends, however it ended, so
//              nobody is left standing about as a ghost.
//   's'        one visitor's whole state
//   'w'        everybody's state in one message, for somebody who has just
//              come in: said by ONE of those who were here already
//   'a'        an act
// What a snack does to somebody lasts for minutes, and everybody who saw it
// eaten knows of it. For those who did not, it is written (e, below) beside
// what is said anyway: my entry, my hello, the recap, and the first thing I
// say after having eaten. Never a message of its own.
// Whose hand somebody holds is written there too (hd), as long as they do.
// Somebody who dances (js/hall-dance.js) has that written beside whatever is
// said of them (d), as long as they do: without it they have stopped. Likewise
// that they sit on the floor (lo; js/hall-actors.js) or at a picnic (p: the mat's number,
// where it lies, at which side, since how many seconds), for whoever comes later.
// Without the SQL, or with sharing switched off, the server refuses and the
// visitor is simply alone (and asks again after five minutes).
//
// OPEN TO GUESTS (2026-12-28, updates/0123_hall_guests.sql, site option hallGuestShare). Beside every
// channel of a room there is another, `open:<room id>:<copy>`, for everybody. A member's channel could
// not simply be opened: whoever is in it is known there by their user id, so anybody at all could have
// seen which member is in which room. In an open channel everybody goes by a number made up for this
// visit: 'g…' a guest, 'a…' a member; which member that is nobody is told, nor are cats called by their
// names there. create({ pass }) makes a net for these channels:
//   pass: { id, guest, per, max }   my number; whether I am a guest; the site options hallGuestPerMinute and hallGuestMax
// What is different then, everything else is as above:
//   - Members look on. They do not see one another here (they do in their own channel), and say
//     nothing, not even that they are here, until a guest is in the room.
//   - A guest is their colours and a sprout, whatever the message says: fair().
//   - No act but 'feel' is said or heard. No hello either: Presence is quick enough.
//   - At most `max` guests in the whole hall: one too many is alone, and looks again after five minutes.
//     In `open:main-0:1` guests are counted, members only read the number (net.heads: guests, here).
//   - Their own limit, `per` messages a minute for all rooms together. A room's part of it goes by how
//     many of the guests are in it, and everybody in a room hears all that is said there, so everybody
//     keeps the same account of what is left (till). Whoever has had more than their share waits first.
//   - Anybody on earth can write here. Whoever talks too much is not listened to any more, and where
//     there is a flood everybody leaves for five minutes.
//   net.rest()    the room I am in now has no such channel (an atelier), but I am still in the hall
//
// WHAT CANNOT BE TRUSTED. Members talk to each other directly, so whatever
// arrives was written by somebody's browser and may be a lie, even about who
// is speaking. Everything is checked for shape and size, and nothing that
// matters follows from a message: snacks and flowers are moved by the
// database, which knows who is asking.
"use strict";
(function (H) {
  const cleanPatches = H.cleanPatches || (() => []);      // (a js/hall-core.js from before it, for the minute after a release)
  H.net = { create, open: true };         // open: knows of `pass`

  const MOST = 200, LEAST = 30, PURSE = 240, DEBT = 40;   // messages: earned a minute at most and at least, kept at most, owed at most
  const HEADS = 'hall:main-0:1';                    // (main rooms are main, main-2, …; supabase_hall.sql lets this name in as well)
  const UNKNOWN = 10;          // heads in the hall while I cannot count them
  const LOW = n => (n <= 4 ? 250 : 400), HIGH = 6000;     // ms I collect before I speak: with plenty of messages left, with hardly any
  const PLENTY = 14;           // that many
  const LOG = 12000;           // ms of my way that are kept to tell
  const ASTRAY = 0.12;         // metres between where the others take me to be and where I am before it is worth telling,
  const NUDGED = 0.15;         // …at the end of a walk to a place,
  const OFF_BY = 0.6;          // …and on the way there
  const SAY_AGAIN = 4500;      // ms of walking straight on; the others give up on me after GUESS
  const GUESS = 6000;          // = LOST_AFTER in js/hall-actors.js
  const HELD = 12000;          // ms between two words about where I am while somebody leads me
  const GET_UP = 450;          // ms: the hop off a bench there takes a little less
  const AWAY = 60000;          // ms in a hidden tab before I leave
  const SHUT = 300000;         // ms before I ask again where I was not let in
  const LATE = 5;              // messages: what is further behind than that was not merely overtaken
  const COPIES = 12;           // of one room, before a visitor is left alone in it
  const REGATHER = 120000;     // ms after which somebody in a later copy looks whether the first has room again
  const VOUCHED = 5000;        // ms Presence has to confirm somebody who has already said hello
  const ASLEEP = 5000;         // ms in a hidden tab after which the others are put where they are by now, not walked there
  const LINE = 80;             // ms the quickest message is taken to need from one page to another
  const GLANCES = 8;           // rooms looked into at once for net.inside
  const MEMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  // In the open channels:
  const PASS = /^[ag][0-9a-z]{14}$/, OPEN_HEADS = 'open:main-0:1';
  const TOGETHER = 8;          // guests in one copy of a room, before the next one opens
  const SIGHT = 24;            // visitors who are drawn there: more than there can honestly be
  const KEPT = 0.2;            // of a room's part of the limit may be saved up; so much less flows in, and no minute goes over it
  const SOME = 2;              // …but at least so many times what one message costs, or nobody could ever speak
  const AGREE = 30000;         // ms: everybody has come in at another time and heard something else, but after a while their accounts agree. (Whoever's stayed lower would never speak.)
  const TIRED = 40, DEAF = 400; // messages too many: from one visitor before nobody listens to them any more, from all before I leave
  const NEWCOMER = 10000;      // ms after coming in during which it may turn out that I was one too many

  const BENDS = 12;            // of a path, told at once
  const CATS = 64;             // more than there will ever be
  const STOPPED = Object.freeze({ vx: 0, vz: 0, turning: true });

  const now = () => performance.now();
  const between = (v, min, max, usual) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? H.util.clamp(Number(v), min, max) : usual);
  const follows = s => !!s && !!s.hand && !s.hand.lead;
  const moves = s => !s.seat && Math.hypot(s.vx, s.vz) > 0.06;
  // What has become of `s` some time after it was said: on along its path to
  // the end, or straight ahead for as long as anybody would think so. bend: ms
  // until the path turns or ends.
  function since(s, ms) {
    if (!moves(s)) return { x: s.x, z: s.z, vx: 0, vz: 0, path: null };
    if (!s.path) { const t = Math.min(ms, GUESS) / 1000; return { x: s.x + s.vx * t, z: s.z + s.vz * t, vx: s.vx, vz: s.vz, path: null, ...(ms < GUESS ? null : STOPPED) }; }
    const v = Math.hypot(s.vx, s.vz); let left = v * ms / 1000, x = s.x, z = s.z;
    for (let i = 0; i < s.path.length; i++) {
      const p = s.path[i], dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > left) return { x: x + dx * left / d, z: z + dz * left / d, vx: dx / d * v, vz: dz / d * v, path: s.path.slice(i), bend: (d - left) / v * 1000 };
      left -= d; x = p.x; z = p.z;
    }
    return { x, z, path: null, ...STOPPED };
  }

  // ---------- on the wire ----------
  const r2 = v => Math.round(v * 100) / 100;
  // (an older page reads the first nine; the last three are for Hall.trail and only come from whoever it is about)
  const pack = s => [r2(s.x), r2(s.z), r2(s.yaw || 0), r2(s.vx), r2(s.vz), s.seat || 0, s.eat || 0, s.turning ? 1 : 0, s.path ? s.path.flatMap(p => [r2(p.x), r2(p.z)]) : 0,
    ...(s.log ? [s.log.flatMap(p => [Math.round(s.t - p.t), r2(p.x), r2(p.z)]), Math.round(s.t), Math.round(s.lag)] : [])];
  // What came later is only ever added at the end, where an older page does not look. The last is one text, 'skin,bracelet,
  // watch,hands,waist,back' without what is empty at its end; the cream skin is empty. Whoever has none of it sends nothing more.
  const EXTRA = ['skin', ...(H.WEAR || []).slice(3)], extraOf = l => EXTRA.map(p => (p === 'skin' && l[p] === 'cream' ? '' : l[p] || '')).join().replace(/,+$/, '');
  function packLook(l) {
    const more = extraOf(l), sewn = l.patches || [], out = [l.colors.map(c => c.slice(1)).join(''), l.head || 0, l.face || 0, l.neck || 0];
    if (more) out.push(sewn, l.flower || 0, more); else if (l.flower) out.push(sewn, l.flower); else if (sewn.length) out.push(sewn);
    return out;
  }
  // The snack, the one it was eaten with, seconds left, the first letters of whom it was eaten with.
  const spell = m => (m && m.left > 5 ? { e: [m.key, m.other || 0, Math.round(m.left), m.mate || 0] } : null);
  function unspell(e, ago = 0) {
    if (!Array.isArray(e) || !within(e[2], 3600)) return null; const text = v => (typeof v === 'string' && v.length < 40 ? v : null), left = e[2] - Math.max(0, ago);
    return text(e[0]) && left > 5 ? { key: e[0], other: text(e[1]), left, mate: text(e[3]) } : null;
  }
  const PLAYS = new Set(['wand']);             // of what an owner and their cat do together, besides its tricks
  const FOR_CAT = ['kneel', 'tease', 'ground'], toy = k => typeof k === 'string' && !!H.catWays && H.catWays.TOYS.some(t => t.key === k);      // what somebody does down on the floor, for their cat
  const within = (v, max) => typeof v === 'number' && Math.abs(v) <= max;         // not for NaN either
  // Of a picnic (js/hall-picnic.js): [number, x, z, yaw, side, s since it was opened], or null.
  const num = v => Number.isInteger(v) && v > 0 && v < 4e9, unmat = v => (Array.isArray(v) && v.length === 6 && num(v[0]) && within(v[1], 200) && within(v[2], 200) && within(v[3], 7) && Number.isInteger(v[4]) && v[4] >= 0 && v[4] < 4 && within(v[5], 3600) && v[5] >= 0 ? v : null);
  // The dance, how far into the music (ms), seconds left; age: ms it was on its way.
  const step = d => (d ? { d: [d.key, d.ms, d.left] } : null), unstep = (d, age = LINE) => (Array.isArray(d) && H.dance ? H.dance.land({ key: d[0], ms: d[1], left: d[2] }, age) : null);
  // ms a message was on its way that says `ms` by its sender's clock. (An older js/hall-trail.js cannot tell.)
  const lag = (p, ms, t) => LINE + (Number.isFinite(ms) && p.play.late ? p.play.late(ms, t) || 0 : 0);
  // null when it is not a state. `old`: what the same visitor said before —
  // unchanged clothes stay the same object, so the doll is not dressed again;
  // the same goes for c, their cat.
  function unpack(s, l, old, c, h) {
    if (!Array.isArray(s) || !within(s[0], 200) || !within(s[1], 200) || !within(s[2], 100) || !within(s[3], 6) || !within(s[4], 6)) return null;
    if (!Array.isArray(l) || typeof l[0] !== 'string') return null;
    const patches = cleanPatches(l[4]), plain = l.slice(0, 4).map(v => (typeof v === 'string' ? v : '')).join(), flower = typeof l[5] === 'string' && l[5].length < 40 ? l[5] : null, more = typeof l[6] === 'string' && l[6].length < 200 ? l[6] : '', worn = [plain, ...patches, ...(flower ? [flower] : []), ...(more ? ['+' + more] : [])].join(), snack = typeof s[6] === 'string' ? window.hallItem(s[6]) : null, way = Array.isArray(s[8]) ? s[8] : [], path = [];
    if (plain.length > 200 || way.length > 2 * BENDS || !way.every(v => within(v, 200))) return null;
    for (let i = 0; i + 1 < way.length; i += 2) path.push({ x: way[i], z: way[i + 1] });
    const was = Array.isArray(s[9]) ? s[9] : [], trail = [], ms = Number.isFinite(s[10]) ? s[10] : null; if (was.length > 3 * (H.trail.KNOTS + 2) || !was.every(v => within(v, 60000))) return null;
    for (let i = 0; i + 2 < was.length; i += 3) if (was[i] >= 0 && within(was[i + 1], 200) && within(was[i + 2], 200) && (!i || was[i] < was[i - 3])) trail.push({ ago: was[i], x: was[i + 1], z: was[i + 2] });
    const pet = typeof c === 'string' && H.catPlan ? (old && old.c === c ? old.cat : H.catPlan.read(c)) : null;
    return {
      hand: Array.isArray(h) && typeof h[0] === 'string' && MEMBER.test(h[0]) ? { id: h[0], lead: !!h[1], side: h[2] < 0 ? -1 : 1 } : null, c: pet ? c : null, cat: pet, trail, ms, lag: H.util.clamp(Number(s[11]) || 0, 0, LOG),
      x: s[0], z: s[1], yaw: s[2], vx: s[3], vz: s[4], turning: !!s[7], worn, path: path.length ? path : null,
      seat: typeof s[5] === 'string' && /^[\w-]{1,16}$/.test(s[5]) ? s[5] : null, eat: snack && snack.slot === 'snack' ? snack.key : null,
      look: old && old.worn === worn ? old.look : H.data.cleanLook({ colors: (l[0].match(/.{6}/g) || []).map(c => '#' + c), head: l[1], face: l[2], neck: l[3], patches, flower, ...Object.fromEntries(more.split(',').slice(0, EXTRA.length).map((v, i) => [EXTRA[i], v])) }),
    };
  }

  // Is this one too many? `burst` in a row are fine, then one every `ms`. What
  // is turned away does not count, so it is over as soon as the flood is.
  function tooMany(b, t, burst, ms) {
    b.n = Math.max(0, (b.n || 0) - (t - (b.t || t)) / ms); b.t = t;
    if (b.n > burst - 1) return true;
    b.n++; return false;
  }

  // Two entries of the same tab: is `a` the later one?
  function later(a, b) { const [tab, n] = a.split('.'), [other, m] = b.split('.'); return tab === other && +n > +m; }

  // What a visitor to an open channel may be, whatever they say they are: a guest is colours and a sprout, a member's cat has no name.
  const nameless = c => (typeof c === 'string' ? c.replace(/^([a-z]+)\.[a-z]*(\.|$)/, (all, kind, dot) => kind + (dot ? '..' : '')) : undefined);
  function fair(id, m) {
    if (id[0] !== 'g') return { ...m, c: nameless(m.c), e: Array.isArray(m.e) ? m.e.slice(0, 3) : undefined, hd: undefined };
    return { ...m, s: Array.isArray(m.s) ? m.s.map((v, i) => (i === 6 ? 0 : v)) : null, l: [Array.isArray(m.l) && typeof m.l[0] === 'string' ? m.l[0] : '', 'sprout'], c: undefined, e: undefined, hd: undefined };
  }

  function create({ settings, on, settle: free = (x, z) => ({ x, z }), magic: snack = () => null, dance: dances = () => null, floor: sits = () => false, picnic: mats = () => null, pass = null, server = sb }) {
    const matOf = id => { const v = pass ? null : mats(id === self ? null : id); return v ? { p: v } : null; }, sitting = pass ? () => false : sits, dance = pass ? () => null : dances;        // (dancing and jumping are among members: guests see how somebody stands and walks)
    // (whom somebody has eaten with is told by the first letters of a user id: not there)
    const magic = !pass ? snack : id => { const m = snack(id); return m && { ...m, mate: null }; };
    const budget = between(settings.hallPerMinute, 200, 3000, 720), most = between(settings.hallPeopleMax, 2, 40, 12);
    const tab = Math.random().toString(36).slice(2, 8);
    const net = { count: 1, online: false, get heads() { return heads; }, get first() { return first; }, join, leave, rest, update, act, whereabouts, inside, dispose };
    const WHO = pass ? PASS : MEMBER, who = () => (pass ? pass.id : me.id), aside = id => !!pass && !pass.guest && id !== self && id[0] === 'a';      // aside: another member, whom I see elsewhere

    let room = null, cur = null, curAt = 0, stillAt = 0;      // where the page has me, what it said last and when
    let ch = null, turn = 0, copy = 1, self = '';             // the connection
    let tries = 0, again = 0, away = 0, shut = 0;             // shut: not let in; no use asking before then
    let hiddenAt = 0, looking = false, settled = false;                     // subscribed but not seen anybody yet; know where everybody is
    let key = null, entries = 0, cameAt = 0, cameOn = 0;      // my entry in Presence, once made
    let first = true;           // it is this tab the others see, not another one of mine
    let hall = null, heads = 0, homeAt = 0;                   // the channel of the whole hall; who is in it; when I leave it
    const seen = new Map();     // id -> { id, shown, k, q, state, at, fresh, said, did, play, sat, was, hello }
    const early = new Map();    // id -> something said by somebody whose entry is still on its way
    const owed = new Set();     // who came in and has not been told where everybody is
    const tracks = [], timers = {}, recaps = {};
    let told = null, q = 0, upAt = 0;                         // what the others know of me
    let ghost = null, ghostAt = 0;                            // where that makes them take me to be, wall by wall
    let log = [], offAt = 0;                                  // my way [{ t, x, z }, …], and since when it is not what they think
    let look = {}, clean = null, pet = null, petWas = null, worn = '', wornAt = 0;       // my clothes and my cat as they are sent
    let crowd = 1, purse = PURSE, pot = 0, countedAt = now(); // what may still be said
    let counted = false, countedIn = 0, guests = 0, folk = 0, known = new Set(), entryQ = 0;       // open channels: I am one of the guests, since when; guests and all who speak in this room; whose entries I have seen; what my entry says
    let till = 0, spent = 0, lot = 0, spokeAt = 0, talk = {}, noise = 0; const deaf = new Set();      // …what the room has left, and I have had of it; too much talk; whom I do not listen to

    // Everything timed belongs to one connection and ends with it.
    function after(name, ms, f) { clearTimeout(timers[name]); timers[name] = setTimeout(() => { timers[name] = 0; f(); }, ms); }
    function cancel(name) { clearTimeout(timers[name]); timers[name] = 0; }
    // A mistake over one visitor must not cost the others theirs.
    function call(f, ...a) { try { f(...a); } catch (e) { console.error('hall visitor error:', e); } }

    // ---------- coming and going ----------
    function join(to, state) {
      leave(); clearTimeout(homeAt); room = to; cur = state; curAt = now(); stillAt = curAt - 1000; copy = 1; tries = pot = 0;
      if (!document.hidden) connect();
    }
    // (Signed out, or somebody else by now: what kept us out may be over.)
    // (The count of the hall outlasts the way through a door.)
    function leave() { stopPeeks(); if (who() !== self) { shut = 0; uncount(); } room = null; clearTimeout(again); clearTimeout(homeAt); homeAt = setTimeout(uncount, 5000); hangUp(); }
    function rest() { stopPeeks(); room = null; clearTimeout(again); clearTimeout(homeAt); hangUp(); self = who(); if (self && !document.hidden && now() >= shut) count(); }
    function dispose() { leave(); clearTimeout(homeAt); uncount(); clearTimeout(away); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', probe); }

    async function connect() {
      hangUp(); clearTimeout(again); self = who(); if (!room || !self) return;
      if (now() < shut) { again = setTimeout(knock, shut - now()); return; }
      if (pass && pass.guest && !counted) { count(); return; }       // (goes on there, once there is room for me)
      const it = turn;           // what an earlier connection still calls back is not for us
      try { await server.realtime.setAuth(); } catch (e) { /* then the server will say so */ }
      // A room I am only looking into has the same channel: that one goes first. The others need not be waited for.
      const name = topic(copy); stopPeeks(); if (peeks.has(name)) await peeks.get(name).gone;
      if (it !== turn) return;
      count(); ch = open(copy);
      ch.on('broadcast', { event: '*' }, m => { if (it === turn) hear(m.event, m.payload); })
        .on('presence', { event: 'sync' }, () => { if (it === turn) sync(); })
        .subscribe((state, err) => { if (it === turn) news(state, err); });
    }
    const topic = n => `${pass ? 'open' : 'hall'}:${room.id}:${n}`;
    const open = n => server.channel(topic(n), { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: self } } });
    // How many are in the hall, all rooms together. Whatever goes wrong here
    // only means that I do not know: the next door tries again.
    function count() {
      if (hall) return; if (pass) { countGuests(); return; }
      const it = hall = server.channel(HEADS, { config: { private: true, presence: { key: self } } });
      it.on('presence', { event: 'sync' }, () => { if (hall !== it) return; const was = heads; heads = Object.values(it.presenceState()).reduce((n, l) => n + l.length, 0); if (heads !== was && on.heads) call(on.heads, heads); })
        .subscribe(state => { if (hall !== it) return; if (state === 'SUBSCRIBED') Promise.resolve(it.track({})).catch(() => {}); else if (state === 'CHANNEL_ERROR') heads = 0; else uncount(); });
    }
    // The same for guests; members only look on. A guest goes no further before it is known that there is room for one more.
    function countGuests() {
      const it = hall = server.channel(OPEN_HEADS, { config: { private: true, presence: { key: self } } });
      const look = () => {
        if (hall !== it) return; const was = heads, all = it.presenceState(), list = Object.keys(all).filter(id => PASS.test(id) && id[0] === 'g').map(id => ({ id, at: Math.min(...all[id].map(m => (m && Number.isFinite(m.at) ? m.at : 0))) }));
        heads = list.length; if (heads !== was && on.heads) call(on.heads, heads); if (!pass.guest) return;
        const ahead = list.filter(g => g.id !== self && (!counted || g.at < countedIn || (g.at === countedIn && g.id < self))).length;
        if (ahead >= pass.max && (!counted || Date.now() - countedIn < NEWCOMER)) { shut = now() + SHUT; uncount(); connect(); }
        else if (!counted) { counted = true; countedIn = Date.now(); Promise.resolve(it.track({ at: countedIn })).catch(() => {}); if (room && !ch) connect(); }
      };
      let inn = false; it.on('presence', { event: 'sync' }, () => { if (inn) look(); }).subscribe((state, err) => {
        if (hall !== it) return;
        if (state === 'SUBSCRIBED') { inn = true; counted = false; setTimeout(look, 1200); return; }        // (nobody there may say nothing)
        if (refused(err)) { if (!shut) console.warn('hall: guests are not let in (updates/0123_hall_guests.sql not applied, or switched off)'); shut = now() + SHUT; uncount(); connect(); } else if (state === 'CHANNEL_ERROR') heads = 0; else { uncount(); if (pass.guest && !ch) retry(); }
      });
    }
    const refused = err => /unauthori[sz]ed|permission/i.test(String((err && err.cause && err.cause.reason) || (err && err.message) || ''));
    function uncount() { const old = hall; hall = null; heads = 0; counted = false; if (old) Promise.resolve(server.removeChannel(old)).catch(() => {}); }
    function hangUp() {
      turn++; for (const name in timers) cancel(name);
      const old = ch; ch = null; key = null; looking = settled = false;
      if (old) Promise.resolve(server.removeChannel(old)).catch(() => {});
      forget(); status(false);
    }
    function forget() { for (const p of [...seen.values()]) if (p.shown) call(on.gone, p.id); seen.clear(); early.clear(); owed.clear(); crowd = 1; first = true; guests = folk = 0; known.clear(); }
    function knock() { if (!document.hidden) connect(); }
    function retry() {
      hangUp(); clearTimeout(again);
      again = setTimeout(knock, Math.min(60000, 5000 * 2 ** tries++) * (0.8 + Math.random() * 0.4));
    }
    // A tab nobody looks at leaves after a minute, and comes back with its
    // visitor. (A phone may put the whole page to sleep before that. Then it is
    // the server that hangs up, and the library dials again on waking: news().)
    function onVisible() {
      clearTimeout(away);
      if (document.hidden) { hiddenAt = now(); away = setTimeout(() => { if (document.hidden) { hangUp(); uncount(); } }, AWAY); return; }
      if (!ch) copy = 1;
      // Everybody has walked on meanwhile, and my page has not drawn it.
      else if (now() - hiddenAt > ASLEEP) for (const p of seen.values()) if (p.shown) { p.shown = false; call(show, p); }
      probe();
    }
    // The network is back, or another one, or I am: dial at once instead of at
    // the library's next try. And a line that looks alive may have died with
    // the old network: it is asked for a sign of life, and has four seconds.
    function probe() {
      if (!room || document.hidden) return;
      if (!ch) { clearTimeout(again); tries = 0; connect(); return; }
      const r = server.realtime;
      if (!r.isConnected()) { if (r.disconnect && r.connect) Promise.resolve(r.disconnect()).then(() => r.connect()).catch(() => {}); return; }
      if (!r.sendHeartbeat) return;
      if (!r.pendingHeartbeatRef) r.sendHeartbeat();
      const ref = r.pendingHeartbeatRef; if (ref) after('probe', 4000, () => { if (r.pendingHeartbeatRef === ref) r.sendHeartbeat(); });      // (asking again while one is open hangs up and dials)
    }
    document.addEventListener('visibilitychange', onVisible); window.addEventListener('online', probe);

    function news(state, err) {
      if (state === 'SUBSCRIBED') {             // …for the first time, or again after the line was down
        cancel('lost'); cancel('redial'); cancel('track'); looking = true; settled = false; key = null;
        for (const p of seen.values()) p.fresh = false;
        after('look', 1500, sync);              // in case an empty room says nothing
        return;
      }
      const cause = (err && err.cause) || {}, why = String(cause.reason || (err && err.message) || '');
      if (/unauthori[sz]ed|permission/i.test(why)) {
        // Or it was only that my sign-in had just run out: so not for good.
        if (!shut) console.warn(pass ? 'hall: guests are not let in:' : 'hall: visitors cannot see each other (supabase_hall.sql not applied, or sharing switched off):', why);
        shut = now() + SHUT; connect();
      } else if (state === 'CHANNEL_ERROR' && !(cause.reason && typeof cause.code !== 'number')) {
        // The line is down. The library dials again and comes back in by
        // itself; for a moment nobody needs to notice.
        key = null; looking = false; cancel('look'); cancel('track');
        if (!timers.lost) after('lost', 8000, () => { forget(); status(false); });
        if (!timers.redial) after('redial', 60000, retry);
      } else retry();                           // full, too fast, no answer: not at once
    }

    // Making my entry, with everything the others need to draw me. The server
    // closes the channel of whoever does it more than five times in 30 s.
    function track() {
      const t = now(), it = turn; while (tracks.length && t - tracks[0] > 30000) tracks.shift();
      if (tracks.length > 3) { after('track', 30100 - (t - tracks[0]), track); return; }
      tracks.push(t); key = `${tab}.${++entries}`; cameAt = t; cameOn = Date.now(); told = null; offAt = 0; log = []; note(t);
      ch.track({ k: key, at: cameOn, q, s: pack(told), l: packLook(told.look), ...withCat(told), ...spell(magic(self)) }).then(r => { if (it === turn && key && r !== 'ok') retry(); });
      // Presence takes up to three seconds to reach the others. This does not.
      if (pass) { entryQ = q; spend(); } else send('s', { ...mine(), h: 1, ...spell(magic(self)) }); eaten = magic(self); tick();
      if (copy > 1) after('regather', REGATHER * (0.8 + Math.random() * 0.4), regather);
    }
    function nextCopy() { if (copy < COPIES) { copy++; connect(); } else hangUp(); }
    // The room was full when I came. Is there space in its first copy by now?
    // I look through the door before I go: nobody here has to miss me for it.
    function regather() {
      if (peeks.size) { after('regather', 5000, regather); return; }
      const it = turn; let peek = open(1);
      const shutDoor = go => { if (!peek) return; const old = peek; peek = null; Promise.resolve(server.removeChannel(old)).catch(() => {}).then(() => { if (it !== turn) return; if (go) { copy = 1; connect(); } else after('regather', REGATHER, regather); }); };
      const lookIn = () => { if (peek) shutDoor(it === turn && Object.keys(peek.presenceState()).filter(id => !pass || id[0] === 'g').length < (pass ? TOGETHER : most)); };
      peek.on('presence', { event: 'sync' }, lookIn).subscribe(state => { if (state === 'SUBSCRIBED') setTimeout(lookIn, 1500); else shutDoor(false); });      // (an empty room may say nothing)
      setTimeout(shutDoor, 8000);
    }

    // Nobody says where they are; but whoever may enter a room sees who is in
    // it. So this looks through each door, and closes it again.
    async function whereabouts(ids) {
      const it = turn, at = new Map(); if (!self || !room) return at; const mine = room.id, own = copy;
      const look = async (id, n) => {
        if (it !== turn) return; const list = await peekInto(`hall:${id}:${n}`) || []; for (const who of list) if (!at.has(who)) at.set(who, id);
        if (list.length >= most && n < COPIES && !(id === mine && n + 1 === own)) await look(id, n + 1);
      };
      at.set(self, mine); for (const id of [...seen.keys(), ...(ch ? Object.keys(ch.presenceState()).filter(k => MEMBER.test(k)) : [])]) at.set(id, mine);
      await Promise.all(ids.filter(id => id !== mine).map(id => look(id, 1)));
      if (own > 1) await look(mine, 1); else if (seen.size + 1 >= most) await look(mine, 2);
      if (hall) for (const id of Object.keys(hall.presenceState())) if (MEMBER.test(id) && !at.has(id)) at.set(id, null);
      return at;
    }
    async function inside(ids) {
      const it = turn, found = new Map(), all = [...new Set(ids)].slice(0, GLANCES); if (!self || !room || !net.online || !server.realtime.isConnected()) return found;
      coins(now()); if (purse < all.length) return found;
      await Promise.all(all.map(async id => {
        if (id === room.id) { found.set(id, net.count - 1); return; }
        purse--; const who = await peekInto(`hall:${id}:1`, 3500); if (who && it === turn) found.set(id, who.filter(p => p !== self && !isUserBlocked(p)).length);
      }));
      return found;
    }
    // Through one door: the ids of who is there, or null when I was not let in
    // or it was broken off. The library has one channel for a name, so two who
    // want to look through the same door at once look together.
    const peeks = new Map();    // name of the channel -> { list, gone, open, stop }
    function stopPeeks() { for (const p of peeks.values()) p.stop(); }
    async function peekInto(name, patience = 6000) {
      const was = peeks.get(name), it = turn; if (was && was.open) return was.list;
      if (was) { await was.gone; return it === turn ? peekInto(name, patience) : null; }
      const p = { open: true, gone: null, list: null, stop: () => shut(false) }; let peek = null, inn = false, late = 0, tell = null; peeks.set(name, p); p.list = new Promise(r => { tell = r; });
      const shut = got => {
        if (!p.open) return; p.open = false; clearTimeout(late); let list = null;
        try { if (got && inn) list = Object.keys(peek.presenceState()).filter(id => MEMBER.test(id)); } catch (e) { /* not known, then */ }
        p.gone = Promise.resolve(peek && server.removeChannel(peek)).catch(() => {}).then(() => { peeks.delete(name); }); tell(list);
      };
      late = setTimeout(() => shut(true), patience);
      try {
        peek = server.channel(name, { config: { private: true, presence: { key: self } } });
        peek.on('presence', { event: 'sync' }, () => { inn = true; shut(true); }).subscribe(state => { if (state === 'SUBSCRIBED') { inn = true; setTimeout(() => shut(true), 1500); } else shut(false); });      // (an empty room may say nothing)
      } catch (e) { peek = null; shut(false); }              // the room I have only just left: its channel is still closing. Next time
      return p.list;
    }

    // ---------- who is here ----------
    function sync() {
      const t = now(), all = ch.presenceState(), here = new Map(), before = guests; if (pass) { roll(t, Object.keys(all)); if (looking) { countedAt = t; till = floor(); } } crowd = 0;
      for (const id of Object.keys(all)) {
        if (!WHO.test(id) || deaf.has(id)) continue;
        if (aside(id) || (pass && id !== self && !seen.has(id) && Math.max(here.size, seen.size) >= SIGHT)) { crowd++; continue; }
        // Two tabs are two entries; the one opened last is the visitor.
        for (const m of all[id]) {
          if (!m || typeof m.k !== 'string' || m.k.length > 24 || !Number.isFinite(m.at)) continue;
          crowd++; if (id === self && m.k === key) tries = 0;
          if (!here.has(id) || m.at > here.get(id).at) here.set(id, m);
        }
      }
      // Another tab of mine has closed, and it is this one again they see: from where it was left.
      const top = here.get(self), was = first; first = !top || top.k === key; here.delete(self);
      if (first && !was) after('mine', 300, () => { if (key && told) say(now()); });
      if (pass) { if (!key) crowd++; if (!greetGuests(here, before, t)) return; }
      else if (looking) { looking = false; cancel('look'); if (here.size >= most) { nextCopy(); return; } track(); after('settle', 2800, settle); }
      // Several came through the door at once: the last ones go on.
      else if (key && t - cameAt < 4000 && [...here].filter(([id, m]) => m.at < cameOn || (m.at === cameOn && id < self)).length >= most) { nextCopy(); return; }

      for (const [id, m] of here) call(meet, id, m, t);
      for (const p of [...seen.values()]) if (!here.has(p.id) && !(p.hello && t - p.hello < VOUCHED)) { seen.delete(p.id); owed.delete(p.id); if (p.shown) call(on.gone, p.id); }
      if (!settled && !seen.size) settle();
      status(true); brief();
    }
    // An open channel: who is in it, and what it cost that they came or went.
    function roll(t, ids) {
      const list = ids.filter(id => PASS.test(id)), now1 = new Set(list); coins(t);
      guests = list.filter(id => id[0] === 'g').length; folk = list.length; const n = looking ? 0 : list.filter(id => !known.has(id)).length + [...known].filter(id => !now1.has(id)).length; known = now1; till = Math.max(-debt(), till - n * folk);
    }
    // There, a member says nothing before there is a guest to hear it; a guest goes on to the next copy when there are many. False: gone there.
    function greetGuests(here, before, t) {
      const others = [...here].filter(([id]) => id[0] === 'g');
      if (pass.guest) {
        if (looking) { looking = false; cancel('look'); if (others.length >= TOGETHER) { nextCopy(); return false; } track(); after('settle', 2800, settle); }
        else if (key && t - cameAt < 4000 && others.filter(([id, m]) => m.at < cameOn || (m.at === cameOn && id < self)).length >= TOGETHER) { nextCopy(); return false; }
        return true;
      }
      if (looking) { looking = false; cancel('look'); after('settle', 2800, settle); }
      if (!guests) return true;
      // (Not all of us in the same moment, and no more of us than there can be in a room.)
      // Where many come in at once they are seen one after the other, as far as there is something left for it.
      const first1 = (n = 0) => { if (!guests || key || folk - guests >= most) return; coins(now()); if (n < 5 && till <= 0) after('greet', 1500 + Math.random() * 1500, () => first1(n + 1)); else track(); };
      if (!key) { if (!timers.greet && folk - guests < most) after('greet', 150 + Math.random() * 1000, () => first1()); }
      else if (!before && q !== entryQ) after('greet', 150 + Math.random() * 1000, () => { if (guests && key && told && coins(now()) >= 1) say(now()); });      // what my entry says is old
      return true;
    }
    // Whoever came in knows where the others stood on entering, not where
    // they are now. One of us says it: the first by id, or the second should
    // that one be asleep, and so on.
    function brief() {
      if (!key || (pass && !pass.guest)) owed.clear(); else if (owed.size && !timers.recap) {
        const rank = [self, ...[...seen.keys()].filter(id => !owed.has(id) && (!pass || id[0] === 'g'))].sort().indexOf(self);
        if (rank < 6) after('recap', 250 + rank * 400, recap); else owed.clear();
      }
    }
    // hello: they have said so themselves, and Presence has not yet.
    function meet(id, m, t, hello = 0) {
      if (pass) m = fair(id, m);
      const p = seen.get(id) || { id, shown: false, said: {}, did: {} };
      if (p.k === m.k) { if (!hello) p.hello = 0; return; }
      if (!hello && p.hello && t - p.hello < VOUCHED && m.k === p.was) return;           // Presence is still at their last entry
      Object.assign(p, { was: p.k, hello, play: H.trail.player({ settle: free, guess: GUESS }), k: m.k, q: Number.isSafeInteger(m.q) ? m.q : 0, state: unpack(m.s, m.l, p.state, m.c, m.hd), magic: unspell(m.e, hello ? 0 : (Date.now() - m.at) / 1000), dance: hello ? unstep(m.d) : undefined, floor: !pass && m.lo === 1, mat: unmat(m.p), at: t, fresh: settled }); seen.set(id, p);
      const e = early.get(id); if (e && e.m.k === m.k) { early.delete(id); take(e.m); }
      if (settled) { owed.add(id); show(p); }
    }
    // I know where everybody is, or shall not learn it any more.
    function settle() { cancel('settle'); settled = true; for (const p of seen.values()) { p.fresh = true; call(show, p); } }
    function status(online) {
      const count = online ? 1 + [...seen.values()].filter(p => !isUserBlocked(p.id)).length : 1;
      if (online === net.online && count === net.count) return;
      net.online = online; net.count = count; call(on.status, online, count);
    }
    function show(p) {
      if (!p.fresh || !p.state || isUserBlocked(p.id)) return;
      const t = now(), s = p.state, isNew = !p.shown, extra = { ...(p.magic && { magic: p.magic }), ...(p.dance !== undefined && { dance: p.dance }), ...(p.floor && !moves(s) && { floor: true }), ...(p.mat && !moves(s) && { mat: p.mat }) }; let wait; p.shown = true; p.magic = null; p.dance = undefined; p.floor = false; p.mat = null; clearTimeout(p.bend);
      if (p.play.on) {
        // While they are still on the way there, they have not yet sat down, taken out a snack, or got up again.
        const a = p.play.at(t), going = !!(a.vx || a.vz), there = a.last || s.seat === p.sat; wait = a.wait; if (a.last) p.sat = s.seat;
        call(on.peer, p.id, { look: s.look, x: a.x, z: a.z, yaw: going ? Math.atan2(-a.vx, -a.vz) : !a.last || moves(s) || s.turning ? null : s.yaw, vx: a.vx, vz: a.vz, seat: there ? s.seat : p.sat || null, eat: there ? s.eat : null, cat: s.cat, hand: s.hand, way: s.path, ...extra }, isNew);
      } else {
        const g = since(s, t - p.at); p.sat = s.seat; wait = g.bend && Math.min(g.bend + 5, SAY_AGAIN);
        call(on.peer, p.id, { look: s.look, x: g.x, z: g.z, yaw: g.turning || s.turning ? null : s.yaw, vx: g.vx, vz: g.vz, seat: s.seat, eat: s.eat, cat: s.cat, hand: s.hand, way: s.path, ...extra }, isNew);
      }
      // What comes next is known beforehand: it is passed on when its time comes.
      if (wait) p.bend = setTimeout(() => { if (seen.get(p.id) === p) show(p); }, wait);
    }

    // ---------- listening ----------
    function hear(event, m) {
      if (!m || typeof m !== 'object') return;
      if (pass) { if (!heardFair(m)) return; } else pot--;
      if (event === 'w') {
        if (!Array.isArray(m.p) || tooMany(recaps, now(), 6, 1000)) return;
        for (const e of m.p.slice(0, 60)) if (e && typeof e === 'object' && !(pass && typeof e.i === 'string' && (aside(e.i) || deaf.has(e.i)))) { call(take, e, true); owed.delete(e.i); }
        if (!owed.size) cancel('recap');
        if (key && !settled) settle();
        return;
      }
      // Nobody has more to say than a few things a second.
      const p = seen.get(m.i), t = now();
      if (p && tooMany(p.said, t, pass ? 8 : 12, pass ? 400 : 250)) { if (pass && (p.over = (p.over || 0) + 1) > TIRED) ignore(p); return; }
      if (event === 's') take(m); else if (event === 'a' && p && p.shown && p.k === m.k) hearAct(p, m, t);
    }
    // Every message costs the room something, whoever has sent it. When there is no end to them it is better to go.
    function heardFair(m) {
      const t = now(); coins(t); till = Math.max(-debt(), till - crowd); draw(t);
      if (tooMany(talk, t, 40, 60)) { if (++noise > DEAF) { console.warn('hall: too much talk among the guests, leaving for a while'); shut = t + SHUT; noise = 0; uncount(); connect(); } return false; }
      return typeof m.i !== 'string' ? Array.isArray(m.p) : !aside(m.i) && !deaf.has(m.i);
    }
    function ignore(p) { if (deaf.size < 500) deaf.add(p.id); seen.delete(p.id); owed.delete(p.id); clearTimeout(p.bend); if (p.shown) call(on.gone, p.id); status(true); }
    // recap: somebody else's word for it, which counts only for what I missed.
    function take(m, recap) {
      if (pass) { if (typeof m.i !== 'string' || !PASS.test(m.i)) return; m = fair(m.i, m); }
      // (h: they have just come in. Anything else from somebody I do not know may be the last word of one who has left.)
      const p = seen.get(m.i), t = now(), hello = !pass && m.h && !recap && key && m.i !== self && typeof m.i === 'string' && WHO.test(m.i) && typeof m.k === 'string' && m.k.length <= 24 && (p ? p.k !== m.k && later(m.k, p.k) : seen.size < 60);
      if (hello) { meet(m.i, m, t, t); after('vouch', VOUCHED + 200, sync); status(true); brief(); return; }
      if (!p || p.k !== m.k) { if (!recap && m.i !== self && typeof m.i === 'string' && WHO.test(m.i) && early.size < 60) early.set(m.i, { m, t }); return; }
      // Overtaken on the way: old news. But somebody who seems far behind what
      // I have heard of them is not: that number was a lie, told to silence them.
      const late = p.q - m.q;
      if (!Number.isSafeInteger(m.q) || (late > 0 && (recap || late <= LATE)) || (late === 0 && p.fresh)) return;
      const state = unpack(m.s, m.l, p.state, m.c, m.hd); if (!state) return;
      if (follows(state) !== follows(p.state)) p.play = H.trail.player({ settle: free, guess: GUESS });       // of the way at somebody's hand nothing has been told
      if (m.e || recap) p.magic = unspell(m.e);
      p.q = m.q; p.state = state; p.at = t; p.fresh = true; p.play.tell(state, t); if (!pass) { p.dance = unstep(m.d, lag(p, state.ms, t)); p.floor = m.lo === 1; p.mat = unmat(m.p); } show(p);
    }
    function hearAct(p, m, t) {
      if (pass) {        // (whom it is for may be somebody I know under another name: then it is for nobody in particular)
        const to = typeof m.to === 'string' && m.to !== p.id && (m.to === self || (seen.get(m.to) || {}).shown) ? m.to : null;
        if (m.t === 'feel' && typeof m.f === 'string' && H.feeling && H.feeling(m.f)) call(on.act, p.id, { type: 'feel', key: m.f, to }); return;
      }
      if (m.t === 'jump' ? tooMany(p.jumps || (p.jumps = {}), t, 5, 800) : m.t !== 'feel' && tooMany(p.did, t, 8, 5000)) return;          // (js/hall-feel.js counts those itself: whoever says a lot can still give flowers)
      // (The same word for two things. An older page looks for a plant in it, finds none and lets it be.)
      if (m.t === 'water' && m.o !== undefined) { if (typeof m.o === 'string' && MEMBER.test(m.o) && Number.isInteger(m.l) && m.l >= 0 && m.l <= 60 && Number.isInteger(m.n) && m.n > 0 && m.n <= 6) call(on.act, p.id, { type: 'water', do: 'open', round: m.o, left: m.l, n: m.n }); return; }
      if (m.t === 'water' && H.gardenPlan && Number.isInteger(m.z) && m.z > 0 && m.z < 200 && H.gardenPlan.plot(m.n) && m.z > 100 === m.n > 100 && Number.isSafeInteger(m.p) && typeof m.c === 'string' && /^([0-9a-f]{6}){0,14}$/i.test(m.c))
        call(on.act, p.id, { type: 'water', zone: m.z, plot: m.n, plant: m.p, colors: (m.c.match(/.{6}/g) || []).map(c => '#' + c) });
      if (m.t === 'pot' && H.gardenPlan && Number.isInteger(m.z) && m.z > 0 && m.z < 200 && H.gardenPlan.plot(m.n) && m.z > 100 === m.n > 100 && Number.isSafeInteger(m.p)) call(on.act, p.id, { type: 'pot', zone: m.z, plot: m.n, plant: m.p });
      if (m.t === 'flower' && Number.isSafeInteger(m.w)) call(on.act, p.id, { type: 'flower', work: m.w });
      const item = typeof m.g === 'string' ? window.hallItem(m.g) : null, to = seen.get(m.to), thing = (item && item.key !== 'sprout') || m.g === 'fruit' || m.g === 'photo' || (typeof m.g === 'string' && !!window.atelierItem && !!window.atelierItem(m.g));       // (furniture as well, js/hall-atelier-catalog.js)
      if (m.t === 'gift' && item && item.slot === 'snack' && (m.to === self || (to && to.shown))) call(on.act, p.id, { type: 'share', to: m.to, key: item.key, half: !!m.h, deal: Number.isInteger(m.s) && m.s > 0 && m.s < 2147483648 && within(m.x, 200) && within(m.z, 200) ? { seed: m.s, x: m.x, z: m.z } : null });
      if (m.t === 'present' && thing && (m.to === self || (to && to.shown))) call(on.act, p.id, { type: 'present', to: m.to, key: m.g });
      if (m.t === 'wave' && m.to !== p.id && (m.to === self || (to && to.shown))) call(on.act, p.id, { type: 'wave', to: m.to, back: !!m.b });
      if (m.t === 'invite' && m.to !== p.id && m.to === self) call(on.act, p.id, { type: 'invite', to: m.to });
      if (m.t === 'fit') call(on.act, p.id, { type: 'fit' });
      if (m.t === 'yard' && H.village && Number.isInteger(m.l) && m.l > 0 && m.l <= H.village.PER) call(on.act, p.id, { type: 'yard', lot: m.l });
      if (m.t === 'feel' && H.feeling && H.feeling(m.f) && (m.to == null || m.to === 0 || (m.to !== p.id && (m.to === self || (to && to.shown))))) call(on.act, p.id, { type: 'feel', key: m.f, to: m.to || null });
      if (m.t === 'mate' && H.catPlan && typeof m.d === 'string' && (H.catPlan.trick(m.d) || PLAYS.has(m.d))) call(on.act, p.id, { type: 'mate', do: m.d });
      if (m.t === 'mate' && FOR_CAT.includes(m.d) && (m.d !== 'tease' || toy(m.o))) call(on.act, p.id, { type: 'mate', do: m.d, toy: m.d === 'tease' ? m.o : null, for: within(m.n, 20) && m.n > 0 ? m.n : null, yaw: within(m.y, 100) ? m.y : null, far: within(m.r, 4) && m.r > 0 ? m.r : null, up: m.d === 'ground' && m.n === 0, ...(Array.isArray(m.p) && within(m.p[0], 200) && within(m.p[1], 200) && { x: m.p[0], z: m.p[1] }) });
      if (m.t === 'jump' && Number.isInteger(m.n) && m.n >= 0 && m.n < 1000) call(on.act, p.id, { type: 'jump', n: m.n });
      if (m.t === 'picnic' && num(m.n)) {
        if (Array.isArray(m.p) && m.p.length === 3 && within(m.p[0], 200) && within(m.p[1], 200) && within(m.p[2], 7)) call(on.act, p.id, { type: 'picnic', do: 'open', n: m.n, x: m.p[0], z: m.p[1], yaw: m.p[2] });
        else if (Number.isInteger(m.s) && m.s >= 0 && m.s < 4) call(on.act, p.id, { type: 'picnic', do: 'sit', n: m.n, at: m.s });
      }
      if (m.t === 'dance' && H.dance) { const d = m.d === 0 ? null : unstep(m.d, lag(p, m.u, t)); if ((d || m.d === 0) && m.to !== p.id) call(on.act, p.id, { type: 'dance', key: null, ...d, to: m.to === self || (to && to.shown) ? m.to : null, yaw: within(m.y, 100) ? m.y : null }); }
      if (m.t === 'spot' && m.to === self && Number.isSafeInteger(m.w) && m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1 && typeof m.x === 'number' && typeof m.y === 'number') call(on.act, p.id, { type: 'spot', to: self, work: m.w, x: m.x, y: m.y });
      if (m.t === 'hand' && m.to !== p.id && (m.to === self || (to && to.shown && !m.o)) && (!m.o || (typeof m.o === 'string' && /^[\w-]{1,60}$/.test(m.o)))) call(on.act, p.id, { type: 'hand', to: m.to, room: m.o || null });
      if (m.t === 'box' && thing) call(on.act, p.id, { type: 'box', key: m.g });
      if ((m.t === 'pet' || (m.t === 'cat' && item && item.slot === 'cat')) && ((Number.isInteger(m.c) && m.c >= 0 && m.c < CATS) || (typeof m.c === 'string' && /^[0-9a-f-]{36}$/i.test(m.c) && m.c !== p.id)) && within(m.x, 200) && within(m.z, 200)) {
        const at = Date.now(); call(on.act, p.id, { type: m.t, cat: m.c, key: m.t === 'cat' ? item.key : undefined, x: m.x, z: m.z, at: typeof m.at === 'number' && m.at > at - 10000 && m.at <= at ? m.at : at });
      }
    }

    // ---------- speaking ----------
    // Messages a minute that are mine: an equal part of what the whole hall may cost.
    const share = () => H.util.clamp(budget / Math.max(heads || UNKNOWN, crowd, 1), LEAST, MOST);
    // How many more times may I speak? My purse is my own share. The pot is what
    // the room has left over, per head — a message costs everybody in it one —
    // so that a restless visitor may use what the quiet ones do not need; once
    // it is empty everybody still has their own share, and no more.
    function coins(t) {
      if (pass) {
        // The till: what the room may still say. Whoever has had more than their share leaves half of it to the others.
        const ms = t - countedAt, most1 = floor(); countedAt = t; const usual = set(); till = Math.min(most1, usual + (till - usual) * Math.exp(-ms / AGREE) + ms * flow() / 60000); spent *= Math.exp(-ms / 60000);
        return (till - set() - (spent > flow() / Math.max(1, folk) ? 1 : lot) * turns()) / Math.max(1, crowd);
      }
      const gain = (t - countedAt) * share() / 60000; countedAt = t;
      purse = Math.min(PURSE, purse + gain); pot = Math.min(PURSE / 2, pot + gain); return Math.max(purse / Math.max(1, crowd), pot / 3);
    }
    // An open channel's part of the limit, messages a minute; how much of that flows in, how much is kept at most (and owed).
    const part = () => (pass.per * guests) / Math.max(heads, guests, 1), floor = () => Math.max(part() * KEPT, crowd * SOME), flow = () => Math.max(part() * 0.5, part() - floor());
    // Set aside for what somebody wants to say with js/hall-feelings.js: walking about would use up everything, and nobody were ever heard.
    const set = () => Math.min(crowd, floor() / 4);
    // What has been said beyond it is made up for later. And not everybody at once when there is something again: everybody has
    // drawn a lot (0…1), and there must be so much more before they speak (whoever has had more than their share: all of it). Never more than can be there, or all would wait for that.
    const turns = () => Math.max(0, Math.min(floor() * 0.45, floor() - set() - crowd * 1.02));
    const debt = () => Math.max(part(), 3 * floor());
    // Lots are drawn again whenever somebody has spoken, or whoever has drawn a bad one would never have their turn. It is better the longer I have waited.
    function draw(t) { lot = Math.random() * Math.min(1, 8000 / Math.max(1, t - spokeAt)); }
    function spend() { till = Math.max(-debt(), till - crowd); spent += crowd; spokeAt = now(); draw(spokeAt); }
    // Rich enough for something that could wait.
    const spare = () => (pass ? Math.min(3, floor() / Math.max(1, crowd) * 0.6) : 3);
    // The fewer I have left, the longer I collect: at the latest until I can afford to speak.
    function patience(t) {
      const left = coins(t), c = H.util.clamp(1 - left / PLENTY, 0, 1), low = LOW(crowd);
      return Math.min(LOG, Math.max(low + (HIGH - low) * c * c * c, (2.2 - left) * 60000 * Math.max(1, crowd) / (pass ? Math.max(1, flow()) : share())));
    }
    // False when the line is down: then nothing was said. (Off the line the
    // library would send it as a web request instead, one by one.)
    function send(event, payload) {
      if (!ch || ch.state !== 'joined' || !server.realtime.isConnected()) return false;
      coins(now()); if (pass) spend(); else { purse = Math.max(-DEBT, purse - crowd); pot--; } ch.send({ type: 'broadcast', event, payload }); return true;
    }
    // From here on this is what the others know. Whoever has just come to a
    // stop is still turning: that heading is not worth anything. A change of
    // seat is a hop on their screens, after which they stand. And whoever is
    // about to run out of words says "here I stand": better than a doll that
    // walks on where nobody went.
    function note(t) {
      dress(t); const hop = told && (cur.seat || null) !== told.seat, up = hop && !!told.seat, steered = !(cur.path && cur.path.length), still = hop || !moves(cur) || (follows(cur) && !pass) || (steered && coins(t) < 3);
      if (!log.length || log[log.length - 1].t < t) log.push({ t, x: cur.x, z: cur.z });
      told = { x: cur.x, z: cur.z, yaw: cur.yaw, vx: still ? 0 : cur.vx, vz: still ? 0 : cur.vz, path: still || !cur.path || !cur.path.length ? null : cur.path.slice(0, BENDS).map(p => ({ x: p.x, z: p.z })), seat: cur.seat || null, eat: cur.eat || null, look: clean, c: pet, hand: pass ? null : cur.hand || null, worn, turning: still && !hop && !cur.seat && (moves(cur) || t - stillAt < 700), t, lag: patience(t), log: offAt && !up ? H.trail.fit(log).slice(0, -1) : [] }; q++;
      ghost = { x: cur.x, z: cur.z }; ghostAt = t;
    }
    // Said: from here on it is as they think again.
    function agreed() { upAt = offAt = 0; log = log.slice(-1); }
    function dress(t) { const c = typeof cur.c === 'string' && cur.c ? cur.c : null; if (cur.look === look && c === petWas) return; petWas = c; look = cur.look; pet = c; clean = H.data.cleanLook(look); if (pass) { if (pass.guest) clean = { colors: clean.colors, head: 'sprout' }; pet = pass.guest ? null : nameless(c) || null; } const w = packLook(clean).join() + (pet ? '|' + pet : ''); if (w !== worn) { worn = w; wornAt = t; } }
    const withCat = s => ({ ...(s.c && { c: s.c }), ...(s.hand && { hd: [s.hand.id, s.hand.lead ? 1 : 0, s.hand.side] }) });      // …and whose hand
    const mine = () => ({ i: self, k: key, q, s: pack(told), l: packLook(told.look), ...withCat(told), ...step(dance(self)), ...(sitting(self) && { lo: 1 }), ...matOf(self) });
    let eaten = null;           // the last of it the others were told
    function say(t) {
      const undo = noted(), m = magic(self), news = m && !(eaten && eaten.key === m.key && Math.abs(eaten.until - m.until) < 5000); note(t);
      if (send('s', news ? { ...mine(), ...spell(m) } : mine())) { agreed(); if (news) eaten = m; } else undo();
    }
    function noted() { const before = told, was = ghost; return () => { told = before; ghost = was; }; }
    function recap() {
      const t = now(), undo = noted(), p = []; owed.clear(); if (!key) return;
      note(t); p.push({ ...mine(), ...spell(magic(self)) });
      for (const o of seen.values()) if (o.state && o.fresh) p.push({ i: o.id, k: o.k, q: o.q, s: pack({ ...o.state, ...since(o.state, t - o.at), log: null }), l: packLook(o.state.look), ...withCat(o.state), ...spell(magic(o.id)), ...step(dance(o.id)), ...(sitting(o.id) && { lo: 1 }), ...matOf(o.id) });
      if (send('w', { p })) agreed(); else undo();
    }

    function update(state) {
      const t = now(); cur = state; curAt = t; if (moves(state)) stillAt = 0; else if (!stillAt) stillAt = t;
      follow(t); if (key && first && seen.size) consider(t);
    }
    // My way, a point every 30 ms: as far back as there is something to tell, else only the last one.
    function follow(t) {
      if (!offAt) log = log.slice(-1); else while (log.length > 2 && t - log[0].t > LOG) log.shift();
      const last = log[log.length - 1]; if (!last || t - last.t > 30) log.push({ t, x: cur.x, z: cur.z });
      // And where the others have me by now, while I am taken to go straight on.
      if (ghost && !told.path && moves(told) && t - told.t < GUESS) { const s = Math.min(0.1, (t - ghostAt) / 1000); ghost = free(ghost.x + told.vx * s, ghost.z + told.vz * s); }
      ghostAt = t;
    }
    // Is there anything the others do not know?
    function consider(t) {
      const age = t - told.t, g = since(told, age), at = told.path || !ghost ? g : ghost, off = Math.hypot(cur.x - at.x, cur.z - at.z), left = coins(t);
      const walking = moves(cur), going = !!(g.vx || g.vz), seat = cur.seat || null, begin = () => { if (!offAt) { offAt = t; log = log.slice(-2); } };
      dress(t);
      const hand = pass ? null : cur.hand || null, had = told.hand; if (hand ? !had || hand.id !== had.id || hand.lead !== had.lead : had) { begin(); if (purse > -DEBT) say(t); return; }
      // Off the bench: what counts is where the hop ends.
      if (told.seat && !seat) { if (!upAt) upAt = t; if (t - upAt < GET_UP) return; } else upAt = 0;
      const to = cur.path && cur.path.length ? cur.path[cur.path.length - 1] : null, end = told.path && told.path[told.path.length - 1];
      const near = follows(cur) ? 0.6 : NUDGED, there = end && Math.hypot(cur.x - end.x, cur.z - end.z) < near;       // they will arrive by themselves
      // At once, whatever is left: sitting down, a snack, breaking off a walk.
      if (seat !== told.seat || (cur.eat || null) !== told.eat || (end && going && !walking && !there)) { begin(); if ((!pass && purse > -DEBT) || left > 0) say(t); return; }
      if (follows(cur) && !pass) {
        // At somebody's hand. Where we have come to is worth a word now and then, for whoever cannot see the other one.
        offAt = 0; if (off > 1 && age > HELD && (walking || t - stillAt > 1500) && left >= 3) { say(t); return; }
      } else if (follows(cur) && to) {
        // The same among guests, who do not know of it: beside somebody the way is only roughly what I say, and that is near enough.
        const news = walking && (!end || Math.hypot(to.x - end.x, to.z - end.z) > 0.5 || (off > 1.5 && age > 2500)); if (!news) offAt = 0; else if (!offAt) offAt = t;
        if (news && t - offAt > 700 && left >= 1) say(t); return;       // (not while the two are still turning round)
      } else if (to || end) {
        // To a place of my choice: all of it at once. Or away from such a walk, steering.
        const news = to ? !end || Math.hypot(to.x - end.x, to.z - end.z) > 0.05 || (off > OFF_BY && age > 1000) : off > (walking ? ASTRAY : near);
        if (news) { begin(); if (left >= 1 && (to || t - offAt >= LOW(crowd))) say(t); return; }
        offAt = 0; if (to) return;
      } else if (!seat) {
        if (off > ASTRAY || walking !== going || (walking && Math.hypot(cur.vx - g.vx, cur.vz - g.vz) > 0.6)) begin(); else if (off < 0.04) offAt = 0;
        if (offAt) { if (t - offAt >= told.lag && left >= 1) say(t); return; }
        if (walking) { if (age > SAY_AGAIN && left >= 1) say(t); return; }
      } else offAt = 0;
      // New clothes wait for the last touch — or, when there is not much left,
      // for the next thing there is to say anyway.
      if (worn !== told.worn && t - wornAt > (left > (pass ? 8 : 32) ? 1500 : 20000) && left >= spare()) say(t);
    }
    // Not held back when the purse is empty: the database has already said how
    // many of these there may be. All but stroking a cat, a trick of my own, saying
    // how I feel, dancing, jumping and furnishing, which it knows nothing of.
    function act(a) {
      if (!key || !seen.size) return false;
      if (pass) { if (a.type !== 'feel') return false; feel(a, now() + 3000); return true; }
      if (a.type === 'wave') return send('a', { i: self, k: key, t: 'wave', to: a.to, b: a.back ? 1 : 0 });
      if (a.type === 'invite') return send('a', { i: self, k: key, t: 'invite', to: a.to });
      if (a.type === 'spot') return coins(now()) >= 3 && send('a', { i: self, k: key, t: 'spot', to: a.to, w: Number(a.work), x: a.x, y: a.y });
      if (a.type === 'hand') return (!!a.room || coins(now()) >= 3) && send('a', { i: self, k: key, t: 'hand', to: a.to, ...(a.room && { o: a.room }) });
      if (a.type === 'picnic') return (a.do === 'open' || coins(now()) >= 3) && send('a', { i: self, k: key, t: 'picnic', n: a.n, ...(a.do === 'open' ? { p: [r2(a.x), r2(a.z), r2(a.yaw)] } : { s: a.at }) });
      if (a.type === 'jump') return coins(now()) >= 3 && send('a', { i: self, k: key, t: 'jump', n: a.n });
      if (a.type === 'dance') return coins(now()) >= 3 && send('a', { i: self, k: key, t: 'dance', d: a.key ? step(a).d : 0, u: Math.round(now()), ...(a.key && { to: a.to || 0, y: r2(a.yaw || 0) }) });
      if (a.type === 'fit') { if (coins(now()) >= 3) send('a', { i: self, k: key, t: 'fit' }); return; }
      if (a.type === 'yard') { if (coins(now()) >= 3) send('a', { i: self, k: key, t: 'yard', l: a.lot }); return; }
      if (a.type === 'mate') { if (coins(now()) >= 3) send('a', { i: self, k: key, t: 'mate', d: a.do, ...(FOR_CAT.includes(a.do) && { n: a.do === 'ground' ? (a.up ? 0 : 1) : r2(a.for), ...(a.toy && { o: a.toy }), ...(a.far && { y: r2(a.yaw), r: r2(Math.min(a.far, 4)) }), ...(within(a.x, 200) && within(a.z, 200) && { p: [r2(a.x), r2(a.z)] }) }) }); return; }
      if (a.type === 'feel') { if (coins(now()) >= 3) send('a', { i: self, k: key, t: 'feel', f: a.key, to: a.to || 0 }); return; }
      if (a.type === 'water' && a.do === 'open') return coins(now()) >= 3 && send('a', { i: self, k: key, t: 'water', o: a.round, l: Math.max(0, Math.round(a.left)), n: a.n });
      if (a.type === 'water') send('a', { i: self, k: key, t: 'water', z: a.zone, n: a.plot, p: Number(a.plant), c: a.colors.map(c => c.slice(1)).join('') });
      else if (a.type === 'pot') send('a', { i: self, k: key, t: 'pot', z: a.zone, n: a.plot, p: Number(a.plant) });
      else if (a.type === 'flower') send('a', { i: self, k: key, t: 'flower', w: Number(a.work) });
      else if (a.type === 'share') send('a', { i: self, k: key, t: 'gift', to: a.to, g: a.key, h: a.half ? 1 : 0, ...(a.deal && { s: a.deal.seed, x: a.deal.x, z: a.deal.z }) });
      else if (a.type === 'present') send('a', { i: self, k: key, t: 'present', to: a.to, g: a.key });
      else if (a.type === 'box') send('a', { i: self, k: key, t: 'box', g: a.key });
      else if (a.type === 'cat') send('a', { i: self, k: key, t: 'cat', c: a.cat, g: a.key, x: r2(a.x), z: r2(a.z), at: a.at });
      else if (a.type === 'pet' && coins(now()) >= 3) send('a', { i: self, k: key, t: 'pet', c: a.cat, x: r2(a.x), z: r2(a.z), at: a.at });
    }
    // In an open channel: as soon as there is something left, if that is soon.
    function feel(a, until) {
      if (!key || !seen.size) return; coins(now());
      if (till > 0) send('a', { i: self, k: key, t: 'feel', f: a.key, to: a.to || 0 }); else if (now() < until) after('feel', 300, () => feel(a, until));
    }
    // For what happens while the page does not call update(): a picture covers
    // the hall, or the tab is hidden. Whoever was walking has stopped.
    function tick() {
      after('tick', 500, tick); const t = now();
      for (const [id, e] of early) if (t - e.t > 5000) early.delete(id);
      if (!key || t - curAt < 500 || !moves(cur)) return;
      cur = { ...cur, vx: 0, vz: 0 }; stillAt = t; if (seen.size) consider(t);
    }
    return net;
  }
})(window.Hall);
