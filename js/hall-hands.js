// Hall.hands — two members walk hand in hand through the hall (2026-12-28).
// Needs i18n, common.js, hall-core.js, hall-actors.js and Hall.ui
// (hall-viewer.js). The button's colours: css/hall.css. Used by js/hall.js.
//
// I hold out a hand to somebody who has stopped beside me; they may take it.
// From then on I lead and they follow: beside me where there is room, a step
// behind me where there is none, and next to me before the same picture.
//
// NOBODY IS HELD FAST, AND NOBODY IS TURNED DOWN. Whoever follows and walks a
// step of their own has let go; whoever leads has a button for it. No window,
// no word about it. That somebody did not take my hand is told to nobody, and
// after two times I do not ask them again (nor am I asked by them), until one
// of us takes the other's. Members only; no name is seen.
//
// WHAT BECOMES OF THE HANDS
//   a door            The one who leads goes, the other is taken along, into any room they may enter. Into one they may
//                     not (an atelier that is shut to them), or while they look at something large, play, decorate: let go.
//                     (Anybody could say it in their name. So it counts once they are gone, or stand at that very door)
//   a snack, a wave,  The hands part for as long as an arm is needed, and find each other again
//   a word
//   dancing           The two stay together, dance with free arms, and take hands again when it is over or the one who leads
//                     walks on (which ends the other's dance as well). Nobody who dances is asked for their hand
//   a jump            They hold on: the hands go up half way with whoever jumps (js/hall-jump.js)
//   sitting down      Lets go. (So whoever holds a hand does not sit down just by stopping near a bench, only by pressing it)
//   the follower opens a picture, the wardrobe, a game, waters or strokes: they stay together while the one who leads stands
//                     there; if that one walks on, it is let go
//   farther than FAR from one another, off the line, gone, blocked, signed out, decorating: let go
//
// WHAT IS SENT. An act 'hand' to ask, one more at a door. Whether two hold
// hands is no message of its own: it is written beside whatever is said of
// somebody (hd, js/hall-net.js) for as long as it is so, and it is so only when
// both say it. So whoever comes in later sees it too, and nobody can hang on
// to somebody else. THE FOLLOWER SAYS NOTHING OF THEIR WAY: every screen works
// out where they are from the one who leads, so two hand in hand cost no more
// than one who walks alone. (Among guests, js/hall-together.js, nobody knows
// of it: there the follower's way is told like anybody's.) No database.
//
//   Hall.handsOn(settings)       whether there is such a thing
//   const hands = Hall.hands.create({ row, world, actors, sound, say, send, member, hide, sure, anyOpen, away, pouring, roomOf, mayVisit, goTo, curtain })
//       goTo(id, still): there, unless still() has become false by the time the door opens ·
//       row: the buttons below my doll · say(text, seconds) · send(act) → false: not now · hide(el, gone), sure(f): as in js/hall.js
//       away(): I am decorating, or being shown around · pouring(): the watering can · roomOf(id) → Room or null ·
//       mayVisit(owner) → Promise<bool>: their atelier is open to me · curtain(f): does f while the hall is covered for a moment
//   hands.wants(rest)            → '' | 'ask' | 'yes' | 'let': what the button would be for; rest: I could press it now
//   hands.offer(on)              right after it: whether there is room for the button → whether it is up
//   hands.wire                   what is to be said of me: { id, lead, side } or null (side: -1 the follower is to the left, 1 to the right)
//   hands.path                   my own way beside the one who leads, while they walk to a place of their choice, or null: it saves
//                                messages among guests, as it does for them
//   hands.heard(id, act, awake)  act { to, room } as it comes from Hall.net; awake: I could answer
//   hands.through(next, last)    I am leaving a room for `next`; before the line to the others is cut
//   hands.update()               every frame, after actors.update · hands.drop()  lets go · hands.leave()  I am somebody else by now
//   hands.with                   the id of whom I hold by the hand, or null
"use strict";
(function (H) {
  const { clamp, forward, turnTo } = H.util;
  H.handsOn = s => !!s && s.hallHandsEnabled !== false && s.hallShareEnabled !== false;
  H.hands = { create };

  const RANGE = 1.9, NEAR = 3.4;    // metres: whom I can ask; as far away it can still be answered
  const SETTLED = 0.5;              // seconds they have been standing there
  const ANSWER = 12000, ON_WAY = 4000;           // ms in which a hand can be taken, and what the answer may take to reach me
  const AGAIN = 60000, SOON = 8000; // ms before I can ask the same person again; …after we have walked together
  const DEAF = 45000, ENOUGH = 2;   // as in js/hall-greet.js
  const SHAKE = 5000;               // ms in which whoever leads has to say so as well
  const WAIT = 15000, GRACE = 1500; // ms one of us may be missing: on the way through a door; else
  const GONE_BY = 6000;             // ms by which they are out of the room they said they were leaving
  const FAR = 7;                    // metres
  const ASLEEP = 3000;              // ms without a frame: the page was hidden
  const BACK = 0.12;                // walking, the follower is this much behind
  const TAIL = 0.88;                // metres behind the one who leads where there is no room beside them
  const REACH = 1.12;               // from shoulder to shoulder: farther apart the hands do not meet
  const CROWD = 0.55;               // metres from somebody else

  const now = () => performance.now(), off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), strange = id => !!H.passing && H.passing(id);
  // How far q is from the line between a and b.
  function aside(q, a, b) { const x = b.x - a.x, z = b.z - a.z, t = clamp(((q.x - a.x) * x + (q.z - a.z) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(a.x + x * t - q.x, a.z + z * t - q.z); }
  // To the right of whoever looks along yaw: how far towards q, -1 … 1.
  function rightOf(a, yaw, q) { const f = forward(yaw), d = off(a, q) || 1; return ((q.x - a.x) * -f.z + (q.z - a.z) * f.x) / d; }

  function create({ row, world, actors, sound, say, send, member, hide, sure, anyOpen, away, pouring, roomOf, mayVisit, goTo, curtain }) {
    const me = actors.me, known = new Map();     // id → { mine, theirs, heardAt, until, left, sent, told }
    const of = id => { let k = known.get(id); if (!k) known.set(id, k = { mine: -1e9, theirs: -1e9, heardAt: -1e9, until: 0, left: 0, sent: 0, told: false }); return k; };
    const find = id => (id === actors.selfId ? me : actors.peers.get(id));
    let link = null;                // { id, lead, side, sure: they say so as well, at: when they last did, lost, way: on the way through a door since, to: which room, go: { id, at } where they say they have gone, going: I am after them }
    let lastAt = now(), shown = null;

    // ================= who holds whose hand =================
    // The one `a` follows, when both of them say so.
    function leaderOf(a) {
      if (a === me) return link && !link.lead && link.sure ? actors.peers.get(link.id) || null : null;
      const s = a.says; if (!s || s.lead) return null;
      if (s.id === actors.selfId) return link && link.lead && link.id === a.id ? me : null;
      const l = actors.peers.get(s.id); return l && l.says && l.says.lead && l.says.id === a.id ? l : null;
    }

    // ---------- the follower's place ----------
    const ways = new WeakMap();     // follower → { l, side, said, yaw, crumbs, bad, route, routeAt, seen }
    const gapOf = (a, l) => 0.5 + 0.2 * (a.size + l.size);
    function beside(r, a, l, side) { const f = forward(r.yaw), g = gapOf(a, l) * side, b = l.walking ? BACK : 0; return { x: l.x - f.z * g - f.x * b, z: l.z + f.x * g - f.z * b }; }
    // Room for a body there, no wall between it and the one who leads, and nobody else in the way.
    function open(q, a, l) {
      const s = world.settle(q.x, q.z, H.BODY_R); if (off(s, q) > 0.06) return false; const m = { x: (q.x + l.x) / 2, z: (q.z + l.z) / 2 }; if (off(world.settle(m.x, m.z, H.BODY_R), m) > 0.06) return false;
      for (const p of [me, ...actors.peers.values()]) if (p !== a && p !== l && off(p, q) < CROWD) return false;
      return !(world.cats || []).some(c => c.y < 0.1 && c.state !== 'walk' && !c.mate && off(c, q) < 0.4);
    }
    // Called by js/hall-actors.js for everybody, every moment: where to, and how fast that place moves. Null: they go their own way.
    function lead(a, dt) {
      if (a === me && link && !link.lead && (me.path || me.steered)) drop();
      const l = leaderOf(a); a.led = l; if (!l) { ways.delete(a); return null; }
      let r = ways.get(a); const said = a === me ? link.side : a.says.side;
      if (!r || r.l !== l) { ways.set(a, r = { l, side: said, said, yaw: l.yaw, crumbs: [], bad: 0, route: null, routeAt: 0, seen: null }); }
      if (r.said !== said) r.said = r.side = said;
      const last = r.crumbs[r.crumbs.length - 1]; if (!last || off(last, l) > 0.1) { r.crumbs.push({ x: l.x, z: l.z }); if (r.crumbs.length > 90) r.crumbs.shift(); }
      // Which way the two of them look. Somebody who only turns round to say something does not swing the other about.
      if (l.walking) r.yaw = l.yaw; else if (l.art && l.still > 0.05) r.yaw = l.art.yaw; a.heads = r.yaw;
      if (l.seat || l.hop || l.pop || (a.busy && /^(water|flower|pet)$/.test(a.busy.name))) return { x: a.x, z: a.z, vx: 0, vz: 0 };
      const v = l === me ? { x: l.vx, z: l.vz } : { x: l.ux, z: l.uz }, speed = l.walking ? Math.hypot(v.x, v.z) : 0;
      let q = beside(r, a, l, r.side), good = open(q, a, l); const o = beside(r, a, l, -r.side); r.bad = good ? 0 : r.bad + dt;
      // To the other side: they have turned round, there is no room on this one, or only from there the same picture is before both.
      const turned = off(a, q) > 1.2 && off(a, o) < 0.9, view = !l.walking && l.art && l.still > 0.25 && world.artAt(q.x, q.z) !== l.art && world.artAt(o.x, o.z) === l.art;
      if ((turned || view || r.bad > 0.8) && open(o, a, l)) { r.side = -r.side; r.bad = 0; q = o; good = true; if (a === me) link.side = r.said = r.side; }
      if (good && off(a, l) < 1.7) {
        // Round the back of the other one, not through them.
        if (off(a, q) > 0.5 && aside(l, a, q) < 0.5) { const f = forward(r.yaw), b = { x: l.x - f.x * 0.9, z: l.z - f.z * 0.9 }; if (open(b, a, l)) return { ...b, vx: 0, vz: 0 }; }
        return { ...q, vx: speed ? v.x : 0, vz: speed ? v.z : 0 };
      }
      const to = behind(r, a, l), d = off(a, to); return { x: to.x, z: to.z, vx: d > 0.05 ? (to.x - a.x) / d * speed : 0, vz: d > 0.05 ? (to.z - a.z) / d * speed : 0 };
    }
    // The way the one before has gone: round the same corners, a step behind.
    function behind(r, a, l) {
      const c = r.crumbs; let i = -1, near = 1; c.forEach((p, k) => { const d = off(p, a); if (d <= near) { near = d; i = k; } });
      if (i >= 0) { let j = c.length - 1; while (j > 0 && off(c[j], l) < TAIL) j--; if (off(c[j], l) < TAIL || j <= i) return off(a, l) < 1.5 ? { x: a.x, z: a.z } : c[Math.max(i, j)]; return c[Math.min(i + 9, j)]; }
      // Not on that way at all: there first.
      if (off(a, l) < 1.2) return { x: a.x, z: a.z };
      const t = now(); if (!r.route || t - r.routeAt > 700) { r.routeAt = t; r.route = world.route(a.x, a.z, l.x, l.z); } while (r.route.length > 1 && off(r.route[0], a) < 0.25) r.route.shift();
      return r.route[0] || { x: a.x, z: a.z };
    }

    // My way beside theirs, for as long as they have told one: worked out once, or its end would be another every moment.
    let mine = { way: null };
    function path() {
      const l = me.led, r = l && ways.get(me); if (!r || !l.way || !l.walking) return null;
      if (mine.way !== l.way || mine.side !== r.side) {
        const g = gapOf(me, l) * r.side, all = [{ x: l.x, z: l.z }, ...l.way], to = [];
        for (let i = 1; i < all.length; i++) { const a = all[i - 1], b = all[i], d = off(a, b); if (d < 0.05) continue; const f = { x: (b.x - a.x) / d, z: (b.z - a.z) / d }, e = i === all.length - 1 && world.artAt(b.x, b.z), y = e ? forward(e.yaw) : f; to.push(world.settle(b.x - y.z * g, b.z + y.x * g, H.BODY_R)); }
        mine = { way: l.way, side: r.side, to };
      }
      const to = mine.to; while (to.length > 1 && off(me, to[1]) < off(to[0], to[1])) to.shift(); return to.length ? to : null;
    }

    // ---------- the hands ----------
    const shoulder = a => { const f = forward(a.yaw), s = 0.222 * a.size * a.grip.arm; return { x: a.x - f.z * s, z: a.z + f.x * s }; };
    // The point where the two palms meet, or null when it is out of reach. Asked by both dolls as they are drawn.
    function meet(a, b) {
      if (!a.grip || !b.grip) return null; const p = shoulder(a), q = shoulder(b), d = off(p, q); if (d > REACH * (a.size + b.size) / 2 || b.seat || b.hop) return null;
      const f = forward(a.yaw), g = forward(b.yaw), s = a.walking || b.walking ? 0.05 * Math.sin(now() / 1000 * 6.5) : 0;
      // (each palm a little on its own side of it)
      const k = d > 0.05 ? 0.03 / d : 0; return { x: (p.x + q.x) / 2 + (f.x + g.x) / 2 * s + (p.x - q.x) * k, y: (a.lift + b.lift + (a.doll.high || 0) * a.size + (b.doll.high || 0) * b.size) / 2 + 0.2 * (a.size + b.size) - 0.01, z: (p.z + q.z) / 2 + (f.z + g.z) / 2 * s + (p.z - q.z) * k };
    }
    function grips() {
      const all = [me, ...actors.peers.values()], pairs = new Map(); for (const a of all) { const l = leaderOf(a); if (l) { pairs.set(a, l); pairs.set(l, a); } }
      for (const a of all) {
        const b = pairs.get(a); if (!b) { if (a.grip) { a.grip = null; if (a.doll.clasp) a.doll.clasp(null); } continue; }
        const c = rightOf(a, a.yaw, b); if (!a.grip) a.grip = { arm: c < 0 ? -1 : 1 }; else if (Math.abs(c) > 0.25) a.grip.arm = Math.sign(c);
        if (a.doll.clasp) { if (a.grip.b !== b) { a.grip.b = b; a.grip.hand = () => meet(a, b); } a.doll.clasp(a.grip.hand, a.grip.arm); }
      }
    }

    // ================= taking a hand, and letting go =================
    const able = () => member() && !me.seat && !me.hop && !away();
    function accept(p) {
      const k = of(p.id); k.theirs = k.mine = k.heardAt = -1e9; k.left = k.sent = 0; const r = { yaw: p.art ? p.art.yaw : p.yaw }, s = rightOf(p, r.yaw, me) < 0 ? -1 : 1;
      link = { id: p.id, lead: false, side: open(beside(r, me, p, s), me, p) || !open(beside(r, me, p, -s), me, p) ? s : -s, sure: false, at: now(), lost: 0, way: 0, to: null };
    }
    function ask(p) {
      const k = of(p.id); if (send({ type: 'hand', to: p.id }) === false) { say(tr('hallHandsLater'), 4); return; }
      k.mine = now(); k.until = k.mine + AGAIN; k.sent++; k.theirs = -1e9; actors.offer(null, p); sound.play('greet'); say(tr('hallHandsSent'), 5);
    }
    function drop() {
      if (!link) return; const k = of(link.id), own = me.path || me.steered; if (link.sure) { k.until = now() + SOON; k.left = k.sent = 0; }
      actors.unbench(); if (!link.lead) { if (!own) me.vx = me.vz = 0; me.ux = me.uz = 0; me.pop = null; } link = null; me.led = null; me.pair = 0; ways.delete(me);
    }
    // Somebody has taken the hand I hold out: they say so, and now I do.
    function take(t) {
      for (const p of actors.peers.values()) {
        const s = p.says; if (!s || s.lead || s.id !== actors.selfId) continue; const k = of(p.id);
        if (t - k.mine > ANSWER + ON_WAY || !able() || p.seat || off(p, me) > NEAR + 1) continue;
        k.mine = k.theirs = k.heardAt = -1e9; k.left = k.sent = 0; link = { id: p.id, lead: true, side: s.side, sure: true, at: t, lost: 0, way: 0, to: null }; sound.play('greet'); say(tr('hallHandsLead'), 6); return;
      }
    }
    function keep(t, slept) {
      const p = actors.peers.get(link.id); if (me.seat || !member() || away() || isUserBlocked(link.id)) { drop(); return; }
      if (!p) { link.lost = link.lost || t; if (link.go) { const g = link.go; link.go = null; if (t - g.at < GONE_BY) { come(g.id); return; } } if (t - link.lost > (link.way ? WAIT : GRACE)) drop(); return; }
      const s = p.says, both = !!s && s.id === actors.selfId && s.lead !== link.lead; link.lost = 0;
      if (both) { link.at = t; if (!link.sure) { link.sure = true; sound.play('greet'); say(tr('hallHandsLed'), 6); } }
      if (p.seat || (!both && t - Math.max(link.at, link.way) > (link.way ? WAIT : link.sure ? 0 : SHAKE))) { drop(); return; } if (!both || link.going) return;
      const arrived = !!link.way; link.way = 0; if (link.lead) { const r = ways.get(p); me.pair = r ? r.side : link.side; return; }
      // I follow.
      const d = off(me, p); if ((arrived || slept) && d > 3) { jump(p); return; }
      link.far = d > FAR ? link.far || t : 0; if ((link.far && t - link.far > 1500) || (p.walking && (anyOpen() || pouring() || me.petting))) { drop(); return; }
      // The picture we have been led to is looked at as if I had walked up to it myself.
      const r = ways.get(me); if (r && me.walking) r.seen = null; else if (r && me.art && me.still > 0.3 && r.seen !== me.art) { r.seen = me.art; if (world.hand > 1.5 && !anyOpen()) world.turnTo(me.art.stand.yaw); }
    }
    // Next to them at once: they went out by another way than I came in by, or my page was asleep.
    function jump(l) {
      curtain(() => { if (!link || !actors.peers.has(l.id)) return; const r = { yaw: l.art ? l.art.yaw : l.yaw }, q = [link.side, -link.side].map(s => beside(r, me, l, s)).find(o => open(o, me, l)) || world.settle(l.x - forward(r.yaw).x * TAIL, l.z - forward(r.yaw).z * TAIL, H.BODY_R); actors.place(q.x, q.z, r.yaw); });
    }
    function update() { const t = now(), slept = t - lastAt > ASLEEP; lastAt = t; if (link) keep(t, slept); else take(t); grips(); }

    // ---------- doors ----------
    function through(next, last) {
      shown = null; if (!link) return; const t = now();
      if (link.lead) { if (!link.sure || !actors.peers.has(link.id)) { drop(); return; } send({ type: 'hand', to: link.id, room: next.kind === 'atelier' && next.mine && H.atelierPlan ? H.atelierPlan.roomId(actors.selfId) : next.id }); link.way = t; me.pair = 0; }
      else if (link.to !== next.id && next !== last) drop(); else { link.way = t; link.to = null; link.going = false; }
    }
    // The one who leads has gone there. Quietly not, when I cannot or am busy with something.
    const atDoor = (p, id) => [...world.doors, world.post].some(d => d && (d.id === id || d.to === id) && Math.hypot(d.x - p.x, d.z - p.z) < 3);
    async function come(id) {
      const it = link, next = roomOf(id), still = () => link === it, ready = () => still() && able() && !anyOpen() && !pouring() && !me.petting; it.way = now(); it.going = true;
      if (!next || !ready() || (next.kind === 'atelier' && !next.mine && !await mayVisit(next.owner.id)) || !ready()) { if (link === it) drop(); return; }
      it.way = now(); it.to = next.id; goTo(next.id, still);
    }

    // ---------- the others ----------
    function heard(id, act, awake) {
      const p = actors.peers.get(id), mine = act.to === actors.selfId, t = now(); if (!p || strange(id)) return;
      if (act.room) { if (mine && link && !link.lead && link.sure && !link.going && link.id === id) { if (atDoor(p, act.room)) come(act.room); else link.go = { id: act.room, at: t }; } return; }
      const to = find(act.to); if (to) actors.offer(id, to); if (!mine || link || !able()) return;
      const k = of(id); if (t - k.mine < ANSWER) { if (String(id) < String(actors.selfId)) accept(p); else { k.theirs = t + 1500; k.told = false; } return; }          // both at once: one of us leads. (They may not have heard me: then I am asked after all)
      if (!awake || off(p, me) > NEAR || t - k.heardAt < DEAF || k.left >= ENOUGH) return;
      k.theirs = k.heardAt = t; k.told = false;
    }

    // ================= the button =================
    const b = H.ui.button({ cls: 'h-btn', icon: 'hands', text: '' }, sure(() => { const u = shown, p = u && actors.peers.get(u.id); if (!u || u.kind !== 'let' && !p) return; if (u.kind === 'let') drop(); else if (u.kind === 'yes') accept(p); else ask(p); })); b.id = 'hallHands'; b.dataset.slot = 'hand'; b.hidden = true;
    const first = row.querySelector('[data-slot="wave"]'); if (first) first.after(b); else row.prepend(b);
    const WORDS = { ask: 'hallHands', yes: 'hallHandsYes', let: 'hallHandsLet' };
    function wants(rest) {
      const was = shown; shown = null; if (!rest || !member()) return '';
      if (link) { if (link.sure && !link.way) shown = { kind: 'let', id: link.id }; return shown ? 'let' : ''; }
      if (me.seat) return ''; const t = now(), stands = p => !p.walking && !p.hop && !p.seat && !p.eat && !p.petting && !p.says && !(p.busy && p.busy.name === 'steps') && !strange(p.id) && !isUserBlocked(p.id);
      const hailed = [...actors.peers.values()].filter(p => t >= of(p.id).theirs && t - of(p.id).theirs < ANSWER && !p.seat && !p.says && off(p, me) < NEAR).sort((p, q) => off(p, me) - off(q, me))[0]; if (hailed) { shown = { kind: 'yes', id: hailed.id }; return 'yes'; }
      const may = p => stands(p) && of(p.id).sent < ENOUGH && t > of(p.id).until, up = was && was.kind === 'ask' && actors.peers.get(was.id);
      const p = up && may(up) && off(up, me) < RANGE + 0.4 ? up : (actors.nearest(RANGE, q => q.still > SETTLED && may(q)) || {}).actor; if (p) shown = { kind: 'ask', id: p.id };
      return shown ? 'ask' : '';
    }
    function offer(on) {
      const up = !!shown && on; hide(b, !up); if (!up) return false;
      const text = tr(WORDS[shown.kind]); if (b.lastElementChild.textContent !== text) b.lastElementChild.textContent = text; b.toggleAttribute('data-hail', shown.kind === 'yes');
      if (shown.kind === 'yes') { const k = of(shown.id); if (!k.told) { k.told = true; k.left++; sound.play('greet'); say(tr('hallHandsCame'), 6); } }
      return true;
    }
    function leave() { drop(); shown = null; hide(b, true); for (const k of known.values()) k.mine = k.theirs = -1e9; }

    actors.lead = lead;
    return { get wire() { return link ? { id: link.id, lead: link.lead, side: link.side } : null; }, get with() { return link && link.sure && !link.way ? link.id : null; }, get path() { return path(); }, wants, offer, heard, through, update, drop, leave };
  }
})(window.Hall);
