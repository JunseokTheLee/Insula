// Hall.seek — straight to somebody an admin has picked from the list of who is
// here (js/hall-panels.js, people; 2026-12-27): into the room they are in, and
// there to a place about two metres from them. Needs hall-core.js. Used by
// js/hall.js only, for admins only.
//
// WHERE THEY ARE nobody says before one is in there with them: the list knows
// rooms and no more. So the curtain of the change of rooms stays down for a
// moment longer (hold) until the first word of them has come, and I am put
// beside them before the room is seen. When that takes too long the room is
// shown from its entrance, and I am taken there as soon as it is known — once,
// where they are at that moment. Nobody is followed about. Whoever sets off by
// themselves meanwhile is left alone.
//
// Not there after all: they are looked for once more in all the rooms, gone
// after once, and then it is said how it is. In the room, but in its second
// copy (js/hall-net.js) or for another reason not to be seen: that is said too,
// never that I stand beside them. THEY ARE TOLD NOTHING, and it costs no
// message that coming in and taking a few steps would not.
//
// Hall.seek.create({ world, actors, reduced, net, room, rooms, moving, open, busy, go, put,
//                    curtain, say }) -> seek
//      net(), room(), rooms(), moving()    as js/hall.js has them at the moment
//      open()      something lies over the hall, or I am furnishing: no time to be moved about
//      busy()      in the middle of something that ends by itself, such as pouring: moved after it
//      go(id)      through the door into that room, as if it had been picked from the menu
//      put(spot)   my doll stands there at once: { x, z, yaw }
//      curtain(f)  f() while nothing is to be seen, for a place in the room I am in
//   seek.to(id, roomId)     off to them
//   seek.hold(room)         before that room is shown, everything in it being ready: resolves when it may be
//   seek.update()           every frame
//   seek.drop()             never mind (signed out, say); -> true when a room was being kept back for it
//   seek.busy               on the way to somebody
// Hall.seek.spot(world, at, { others, less }) -> { x, z, yaw } | null    a place beside somebody. at: { x, z, yaw, seat, art,
//      walking }, art: what they are looking at. others: [{ x, z, art }]. less: 1, closer or further off than usual; 2, in an atelier,
//      where there is nothing to be on the wrong side of, also round the furniture. It goes on to these by itself
"use strict";
(function (H) {
  const { TAU, clamp, turnTo, heading, forward } = H.util;
  const HOLD = 3000, KNOWN = 3300, LIMIT = 9000, WAY = 8000;      // ms: the curtain waits; on the line that long, everybody is known; no line at all; to get into the room
  const RADII = [2, 1.92, 2.1, 1.84, 2.24], WIDER = [1.6, 2.6, 1.4, 3, 3.4];      // metres from them
  const DOOR = 0.95, ELBOW = 0.95, CAT = 0.75;                                      // …from a door, somebody else, a cat, at least
  const ROUND = 60;                                                                 // of the places, so many are looked at for a way round something
  const TRIES = 2;                                                                  // rooms I go to for one press
  H.seek = { create, spot };

  // ==================== a place beside somebody ====================
  const off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // How far q is from the line between a and b.
  function aside(q, a, b) { const x = b.x - a.x, z = b.z - a.z, t = clamp(((q.x - a.x) * x + (q.z - a.z) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(a.x + x * t - q.x, a.z + z * t - q.z); }
  // On the same side of every wall and fence, a few steps away: straight there, or nearly.
  function reaches(world, a, b, round) {
    const n = Math.ceil(off(a, b) / 0.12); let free = true;
    for (let i = 1; i < n && free; i++) { const q = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }; free = off(world.settle(q.x, q.z, H.BODY_R), q) < 0.02; }
    if (free) return true;
    if (!round) return false; let long = 0, at = a; for (const q of world.route(a.x, a.z, b.x, b.z)) { long += off(at, q); at = q; }
    return off(at, b) < 0.05 && long < off(a, b) * round + 0.1;
  }
  function spot(world, at, { others = [], less = 0 } = {}) {
    // From a bench one gets up to the front, and that is where one is spoken to.
    const f = forward(at.yaw), feet = at.seat ? world.settle(at.x + f.x * 0.62, at.z + f.z * 0.62, H.BODY_R) : world.settle(at.x, at.z, H.BODY_R);
    // A little before them to the side; beside whoever looks at something, or is walking.
    const best = at.art || at.walking ? 1.45 : 1.05, room = world.room || {}, plan = H.gardenPlan, pads = room.kind === 'garden' && !room.village && plan && plan.PADS && plan.zoneOf(room.id) === 1 ? plan.PADS : [];
    const cats = (world.cats || []).filter(c => !(c.y > 0.2)), list = [];
    for (const d of less ? WIDER : RADII) for (let i = 0; i < 36; i++) {
      const a = at.yaw + i * TAU / 36, w = forward(a), q = { x: at.x + w.x * d, z: at.z + w.z * d }, s = world.settle(q.x, q.z, H.BODY_R); if (off(s, q) > 0.02) continue;
      if (world.doors.some(k => off(k, q) < (k.reach || DOOR) + 0.6) || others.some(o => off(o, q) < ELBOW) || cats.some(c => off(c, q) < CAT)) continue;
      const turn = Math.abs(turnTo(a, at.yaw)); let cost = Math.abs(d - 2) * 1.5 + Math.abs(turn - best) * 1.2 + Math.max(0, turn - 2) * 2;
      if (at.art && (turn < 0.95 || aside(q, at, at.art) < 0.9)) cost += 8;                       // between them and their picture
      if (at.seat && turn > 1.75) cost += 4;                                                        // behind the bench
      const art = world.artAt(q.x, q.z); if (art) cost += (art === at.art ? 0.3 : 0.8) + (off(art.stand, q) < 0.7 ? 1.5 : 0);
      if (world.seats.some(k => off(k, q) < 1)) cost += 4;                                          // one would sit down there
      if (pads.some(k => off(k, q) < 1)) cost += 5;
      for (const k of [world.gift, world.post]) if (k && k.stand && off(k.stand, q) < 0.8) cost += 1;
      for (const o of others) cost += Math.max(0, 1.4 - off(o, q)) * 2 + (o.art && aside(q, o, o.art) < 0.7 ? 3 : 0);
      list.push({ x: q.x, z: q.z, yaw: heading(q.x, q.z, at.x, at.z), cost });
    }
    list.sort((a, b) => a.cost - b.cost); const s = list.find((q, i) => reaches(world, feet, q, i >= ROUND ? 0 : less > 1 ? 3 : 1.3));
    return s ? { x: s.x, z: s.z, yaw: s.yaw } : less < (room.kind === 'atelier' ? 2 : 1) ? spot(world, at, { others, less: less + 1 }) : null;
  }

  // ==================== on the way ====================
  function create({ world, actors, reduced, net, room, rooms, moving, open, busy, go, put, curtain, say }) {
    let want = null, holding = false, told = false, line = 0;       // want: { id, room, tries, set, at, asking }, at: when I got into the room, 0 before that; line: since when I am on the line there
    const now = () => performance.now(), pause = ms => new Promise(r => setTimeout(r, ms)), them = () => (want ? actors.peers.get(want.id) : null);
    function to(id, roomId) {
      want = { id, room: roomId, tries: 1, set: now(), at: 0, asking: false }; line = 0; set();
    }
    function set() {
      if (room().id !== want.room) { if (go(want.room) === false) { want = null; say(tr('hallGoFailed'), 5); } return; }
      actors.stop(); want.at = now(); line = -1e6;          // whoever is in here with me is known already
    }
    // I have chosen something else to do. (Stepping aside for somebody is not that: js/hall-actors.js, makeRoom.)
    function mine() { const w = world.walk(), m = actors.me; return Math.hypot(w.x, w.z) > 0.08 || (!!m.path && !m.path.aside); }
    // told: that I am looking for them stands on the screen.
    function drop() { if (told) say('', 0); told = false; want = null; return holding; }

    // Since when I am on the line in there.
    function online() { if (!net().online) line = 0; else if (!line) line = now(); }

    async function hold(next) {
      const w = want; if (!w) return; if (w.room !== next.id) { drop(); return; }
      w.at = now(); line = 0; holding = true;
      try { await still(w, next); } catch (e) { console.error('hall seek error:', e); drop(); } finally { holding = false; }
    }
    async function still(w, next) {
      while (want === w && room() === next && now() - w.at < HOLD) {
        const p = world.walk(); if (Math.hypot(p.x, p.z) > 0.08) { drop(); return; }
        if (them()) { arrive(); await pause(reduced ? 0 : 340); return; }      // (the camera gets there first)
        online(); await pause(50);
      }
    }
    function update() {
      const w = want; if (!w || moving()) return; const t = now();
      if (!w.at) { if (t - w.set > WAY) drop(); return; }                 // that door did not open
      if (open() || mine()) { drop(); return; }
      if (t - w.at > LIMIT) { want = null; say(tr('hallGoFailed'), 5); return; }          // (also after a while in another tab)
      if (them()) { if (!busy()) curtain(() => { if (mine()) drop(); else arrive(); }); return; } if (w.asking) return;
      online();
      if (line && t - line > KNOWN) lost();
    }
    function arrive() {
      const p = them(); if (!p) return; want = null; told = false; const seat = p.seat, at = seat || (p.hop && p.hop.to) || { x: p.sx, z: p.sz }, walking = !seat && !!(p.vx || p.vz), art = seat || walking ? null : world.artAt(at.x, at.z);
      const yaw = seat ? seat.yaw : walking ? Math.atan2(-p.vx, -p.vz) : art ? heading(at.x, at.z, art.x, art.z) : p.face != null ? p.face : p.yaw, others = [...actors.peers.values()].filter(o => o !== p).map(o => ({ x: o.x, z: o.z, art: o.seat || o.vx || o.vz ? null : world.artAt(o.x, o.z) }));
      const s = spot(world, { x: at.x, z: at.z, yaw, seat, art, walking }, { others }); if (!s) { say(tr('hallGoNoRoom'), 6); return; }
      put(s); look(s, at, yaw, others); say(tr('hallGoThere'), 4);
    }
    // Over my shoulder, aslant, so that neither hides the other on a narrow screen: from the side where nobody else is in the
    // way, and toward what they look at.
    function look(s, at, yaw, others) {
      const to = heading(s.x, s.z, at.x, at.z); let best = to, least = Infinity;
      for (const by of [0.5, -0.5]) {
        const f = forward(to + by), c = { x: s.x - f.x * 5, z: s.z - f.z * 5 }, cost = Math.abs(turnTo(to + by, yaw)) + 3 * others.filter(o => aside(o, c, s) < 0.4 || aside(o, c, at) < 0.4).length;
        if (cost < least) { least = cost; best = to + by; }
      }
      world.turnTo(turnTo(best, 0));
    }
    // Not in here: gone meanwhile, or into another room.
    async function lost() {
      const w = want, here = room(); w.asking = told = true; say(tr('hallGoSeek'), 8); let all = null;
      try { all = await net().whereabouts(rooms().map(r => r.id)); } catch (e) { console.error('hall seek error:', e); }
      if (want !== w || room() !== here) return; if (them()) { w.asking = false; return; }
      if (open() || mine() || busy()) { drop(); return; }                       // (a game, say: no frame comes by here then)
      want = null; const at = all && all.get(w.id);
      told = false;
      if (!all || !net().online) say(tr('hallGoFailed'), 5);
      else if (at === undefined) say(tr('hallGoGone'), 5);
      else if (at === null) say(tr('hallWhoCannot'), 6);
      else if (at === here.id) say(tr('hallGoUnseen'), 6);
      else if (w.tries >= TRIES) say(tr('hallGoMoved'), 5);
      else { told = true; want = { ...w, room: at, tries: w.tries + 1, set: now(), at: 0, asking: false }; set(); }
    }
    return { to, hold, update, drop, get busy() { return !!want; } };
  }
})(window.Hall);
