// Hall.net — who else is in the room, live (2026-12-24, Supabase Realtime).
// Needs supabase-client.js, i18n, common.js, auth.js, hall-core.js,
// hall-catalog.js, hall-data.js. Only signed-in visitors take part: they see
// each other, a guest sees nobody and is seen by nobody.
//
// THE BUDGET DECIDES THE DESIGN. Supabase counts a broadcast once for the
// sender and once for every receiver, so N people in a room cost N per
// message and N x N per round. Ten positions a second would burn the month's
// 5,000,000 in under two hours with ten people. So nobody sends positions on
// a clock: a visitor tells the others only when what they would have guessed
// is no longer true — it set off, turned, stopped, sat down. Everybody else
// moves the doll on in between (js/hall-actors.js). And everybody has a purse
// (PER_MINUTE below): when it runs low, fewer things are worth a message. So
// an hour in the hall costs at most about 5,000 messages a person, however
// restless they are: ten people for an hour every day use about a quarter of
// the month's messages when they stroll and look, 29 % when all of them run
// about without a pause.
//
// Hall.net.create({ settings, on }) -> net
//   net.join(room, state)   room: a Room (hall-data.js). Leaves the previous room by itself.
//   net.leave()
//   net.update(state)       call every frame with everything that is true of me now; this module
//                           works out whether, what and when to send. state:
//                           { name, look, x, z, yaw, vx, vz, seat, eat, path }
//                           vx, vz: velocity in m/s; seat: seat id or null; eat: snack key or null.
//                           path: [{ x, z }, …] the way still ahead of a visitor who is walking to
//                           a place of their choice, else null. Worth giving: such a walk costs one
//                           message instead of three or four, and ends exactly where it should.
//                           name is not used: the others read mine from my profile
//   net.act(act)            something that happens once, for everybody in the room to see:
//                           { type: 'flower', work } · { type: 'gift', to, key, half } ·
//                           { type: 'cat', cat, key, x, z, at }  I gave a cat a treat; cat: which
//                           one (0 … 63), x, z: where I stood, at: Date.now() of it ·
//                           { type: 'pet', cat, x, z, at }  I stroke it (not told when I have nearly
//                           used up my messages: nothing else holds these back)
//   net.count               people in the room, me included (1 when alone or not connected)
//   net.online              true while connected
//   net.dispose()
//   on.peer(id, state, isNew)   somebody arrived (isNew) or changed; always the full state, except
//                               that yaw is null when all I know is that they came to a stop: which
//                               way they turned then is for the doll to work out (the picture
//                               before it, js/hall-actors.js)
//   on.gone(id)                 somebody left
//   on.act(id, act)             as given to net.act. A cat's `at` is by MY clock and never in the
//                               future or long gone: when the two clocks disagree, it is now
//   on.status(online, count)    either of the two changed
// People I have blocked never reach `on`.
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
// Without the SQL, or with sharing switched off, the server refuses and the
// visitor is simply alone (and asks again after five minutes).
//
// WHAT CANNOT BE TRUSTED. Members talk to each other directly, so whatever
// arrives was written by somebody's browser and may be a lie, even about who
// is speaking. Everything is checked for shape and size, names are read from
// the profiles, and nothing that matters follows from a message: snacks and
// flowers are moved by the database, which knows who is asking.
"use strict";
(function (H) {
  H.net = { create };

  const PER_MINUTE = 65, PURSE = 240, DEBT = 40;    // messages: earned, kept at most, owed at most
  const OFF_BY = 0.6;          // metres between where the others draw me and where I am before I say so,
  const NUDGED = 0.15;         // …or when both of us stand still
  const SAY_AGAIN = 4500;      // ms of walking straight on; the others give up on me after GUESS
  const GUESS = 6000;          // = LOST_AFTER in js/hall-actors.js
  const GET_UP = 450;          // ms: the hop off a bench there takes a little less
  const AWAY = 60000;          // ms in a hidden tab before I leave
  const SHUT = 300000;         // ms before I ask again where I was not let in
  const LATE = 5;              // messages: what is further behind than that was not merely overtaken
  const COPIES = 12;           // of one room, before a visitor is left alone in it
  const MEMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  const BENDS = 12;            // of a path, told at once
  const CATS = 64;             // more than there will ever be
  const STOPPED = Object.freeze({ vx: 0, vz: 0, turning: true });

  const now = () => performance.now();
  const between = (v, min, max, usual) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? H.util.clamp(Number(v), min, max) : usual);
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
  const pack = s => [r2(s.x), r2(s.z), r2(s.yaw || 0), r2(s.vx), r2(s.vz), s.seat || 0, s.eat || 0, s.turning ? 1 : 0, ...(s.path ? [s.path.flatMap(p => [r2(p.x), r2(p.z)])] : [])];
  const packLook = l => [l.colors.map(c => c.slice(1)).join(''), l.head || 0, l.face || 0, l.neck || 0];
  const within = (v, max) => typeof v === 'number' && Math.abs(v) <= max;         // not for NaN either
  // null when it is not a state. `old`: what the same visitor said before —
  // unchanged clothes stay the same object, so the doll is not dressed again.
  function unpack(s, l, old) {
    if (!Array.isArray(s) || !within(s[0], 200) || !within(s[1], 200) || !within(s[2], 100) || !within(s[3], 6) || !within(s[4], 6)) return null;
    if (!Array.isArray(l) || typeof l[0] !== 'string') return null;
    const worn = l.slice(0, 4).map(v => (typeof v === 'string' ? v : '')).join(), snack = typeof s[6] === 'string' ? window.hallItem(s[6]) : null, way = Array.isArray(s[8]) ? s[8] : [], path = [];
    if (worn.length > 200 || way.length > 2 * BENDS || !way.every(v => within(v, 200))) return null;
    for (let i = 0; i + 1 < way.length; i += 2) path.push({ x: way[i], z: way[i + 1] });
    return {
      x: s[0], z: s[1], yaw: s[2], vx: s[3], vz: s[4], turning: !!s[7], worn, path: path.length ? path : null,
      seat: typeof s[5] === 'string' && /^[\w-]{1,16}$/.test(s[5]) ? s[5] : null, eat: snack && snack.slot === 'snack' ? snack.key : null,
      look: old && old.worn === worn ? old.look : H.data.cleanLook({ colors: (l[0].match(/.{6}/g) || []).map(c => '#' + c), head: l[1], face: l[2], neck: l[3] }),
    };
  }

  // Is this one too many? `burst` in a row are fine, then one every `ms`. What
  // is turned away does not count, so it is over as soon as the flood is.
  function tooMany(b, t, burst, ms) {
    b.n = Math.max(0, (b.n || 0) - (t - (b.t || t)) / ms); b.t = t;
    if (b.n > burst - 1) return true;
    b.n++; return false;
  }

  // Over a doll's head stands the name its owner has on this site (on /en the
  // English one, if there is one), not a text somebody sent. '' when there is
  // no such member. Asked for together.
  const names = new Map(); let asking = null;
  function memberName(id) {
    if (names.has(id)) return names.get(id);
    if (!asking) {
      const ids = [], slow = new Promise((ok, no) => setTimeout(() => no(new Error('names took too long')), 4000));
      const found = new Promise(r => setTimeout(r, 30)).then(async () => {
        asking = null; const { data, error } = await selectProfiles('id,username', cols => sb.from('profiles').select(cols).in('id', ids));
        if (error) throw error; return new Map(data.map(p => [p.id, shownName(p) || tr('anonymous')]));
      });
      asking = { ids, found: Promise.race([found, slow]) };
    }
    asking.ids.push(id);
    names.set(id, asking.found.then(map => map.get(id) || '', e => { console.error('hall names error:', e); names.delete(id); return tr('anonymous'); }));
    return names.get(id);
  }

  function create({ settings, on }) {
    const pace = between(settings.hallSendMs, 300, 10000, 1000), most = between(settings.hallPeopleMax, 2, 40, 12);
    const tab = Math.random().toString(36).slice(2, 8);
    const net = { count: 1, online: false, join, leave, update, act, dispose };

    let room = null, cur = null, curAt = 0, stillAt = 0;      // where the page has me, what it said last and when
    let ch = null, turn = 0, copy = 1, self = '';             // the connection
    let tries = 0, again = 0, away = 0, shut = 0;             // shut: not let in; no use asking before then
    let looking = false, settled = false;                     // subscribed but not seen anybody yet; know where everybody is
    let key = null, entries = 0, cameAt = 0, cameOn = 0;      // my entry in Presence, once made
    const seen = new Map();     // id -> { id, name, shown, k, q, state, at, fresh, said, did }
    const early = new Map();    // id -> something said by somebody whose entry is still on its way
    const owed = new Set();     // who came in and has not been told where everybody is
    const tracks = [], timers = {}, recaps = {};
    let told = null, q = 0, next = 0, upAt = 0;               // what the others know of me
    let look = {}, clean = null, worn = '', wornAt = 0;       // my clothes as they are sent
    let crowd = 1, purse = PURSE, pot = 0, countedAt = now(); // what may still be said

    // Everything timed belongs to one connection and ends with it.
    function after(name, ms, f) { clearTimeout(timers[name]); timers[name] = setTimeout(() => { timers[name] = 0; f(); }, ms); }
    function cancel(name) { clearTimeout(timers[name]); timers[name] = 0; }
    // A mistake over one visitor must not cost the others theirs.
    function call(f, ...a) { try { f(...a); } catch (e) { console.error('hall visitor error:', e); } }

    // ---------- coming and going ----------
    function join(to, state) {
      leave(); room = to; cur = state; curAt = now(); stillAt = curAt - 1000; copy = 1; tries = pot = 0;
      if (!document.hidden) connect();
    }
    // (Signed out, or somebody else by now: what kept us out may be over.)
    function leave() { if (me.id !== self) shut = 0; room = null; clearTimeout(again); hangUp(); }
    function dispose() { leave(); clearTimeout(away); document.removeEventListener('visibilitychange', onVisible); }

    async function connect() {
      hangUp(); clearTimeout(again); self = me.id; if (!room || !self) return;
      if (now() < shut) { again = setTimeout(knock, shut - now()); return; }
      const it = turn;           // what an earlier connection still calls back is not for us
      try { await sb.realtime.setAuth(); } catch (e) { /* then the server will say so */ }
      if (it !== turn) return;
      ch = sb.channel(`hall:${room.id}:${copy}`, { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: self } } });
      ch.on('broadcast', { event: '*' }, m => { if (it === turn) hear(m.event, m.payload); })
        .on('presence', { event: 'sync' }, () => { if (it === turn) sync(); })
        .subscribe((state, err) => { if (it === turn) news(state, err); });
    }
    function hangUp() {
      turn++; for (const name in timers) cancel(name);
      const old = ch; ch = null; key = null; looking = settled = false;
      if (old) Promise.resolve(sb.removeChannel(old)).catch(() => {});
      forget(); status(false);
    }
    function forget() { for (const p of [...seen.values()]) if (p.shown) call(on.gone, p.id); seen.clear(); early.clear(); owed.clear(); crowd = 1; }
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
      if (document.hidden) away = setTimeout(() => { if (document.hidden) hangUp(); }, AWAY);
      else if (room && !ch) { clearTimeout(again); tries = 0; copy = 1; connect(); }
    }
    document.addEventListener('visibilitychange', onVisible);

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
        if (!shut) console.warn('hall: visitors cannot see each other (supabase_hall.sql not applied, or sharing switched off):', why);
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
      tracks.push(t); key = `${tab}.${++entries}`; cameAt = t; cameOn = Date.now(); told = null; note(t);
      ch.track({ k: key, at: cameOn, q, s: pack(told), l: packLook(told.look) }).then(r => { if (it === turn && key && r !== 'ok') retry(); });
      tick();
    }
    function nextCopy() { if (copy < COPIES) { copy++; connect(); } else hangUp(); }

    // ---------- who is here ----------
    function sync() {
      const t = now(), all = ch.presenceState(), here = new Map(); crowd = 0;
      for (const id of Object.keys(all)) {
        if (!MEMBER.test(id)) continue;
        // Two tabs are two entries; the one opened last is the visitor.
        for (const m of all[id]) {
          if (!m || typeof m.k !== 'string' || m.k.length > 24 || !Number.isFinite(m.at)) continue;
          crowd++; if (id === self && m.k === key) tries = 0;
          if (!here.has(id) || m.at > here.get(id).at) here.set(id, m);
        }
      }
      here.delete(self);
      if (looking) { looking = false; cancel('look'); if (here.size >= most) { nextCopy(); return; } track(); after('settle', 1600, settle); }
      // Several came through the door at once: the last ones go on.
      else if (key && t - cameAt < 4000 && [...here].filter(([id, m]) => m.at < cameOn || (m.at === cameOn && id < self)).length >= most) { nextCopy(); return; }

      for (const [id, m] of here) call(meet, id, m, t);
      for (const p of [...seen.values()]) if (!here.has(p.id)) { seen.delete(p.id); owed.delete(p.id); if (p.shown) call(on.gone, p.id); }
      if (!settled && !seen.size) settle();
      status(true);
      // Whoever came in knows where the others stood on entering, not where
      // they are now. One of us says it: the first by id, or the second should
      // that one be asleep, or the third.
      if (!key) owed.clear(); else if (owed.size && !timers.recap) {
        const rank = [self, ...[...seen.keys()].filter(id => !owed.has(id))].sort().indexOf(self);
        if (rank < 3) after('recap', 250 + rank * 900, recap); else owed.clear();
      }
    }
    function meet(id, m, t) {
      const p = seen.get(id) || { id, name: undefined, shown: false, said: {}, did: {} };
      if (p.k === m.k) return;
      Object.assign(p, { k: m.k, q: Number.isSafeInteger(m.q) ? m.q : 0, state: unpack(m.s, m.l, p.state), at: t, fresh: settled }); seen.set(id, p);
      const e = early.get(id); if (e && e.m.k === m.k) { early.delete(id); take(e.m); }
      if (settled) { owed.add(id); show(p); }
    }
    // I know where everybody is, or shall not learn it any more.
    function settle() { cancel('settle'); settled = true; for (const p of seen.values()) { p.fresh = true; call(show, p); } }
    function status(online) {
      const count = online ? 1 + [...seen.values()].filter(p => p.name !== '' && !isUserBlocked(p.id)).length : 1;
      if (online === net.online && count === net.count) return;
      net.online = online; net.count = count; call(on.status, online, count);
    }
    function show(p) {
      if (!p.fresh || !p.state || isUserBlocked(p.id)) return;
      if (p.name === undefined) { p.name = null; memberName(p.id).then(name => { p.name = name; if (seen.get(p.id) === p) { show(p); status(net.online); } }); }
      if (!p.name) return;                      // on its way, or nobody
      const s = { ...p.state, ...since(p.state, now() - p.at) }, isNew = !p.shown; p.shown = true;
      call(on.peer, p.id, { name: p.name, look: s.look, x: s.x, z: s.z, yaw: s.turning ? null : s.yaw, vx: s.vx, vz: s.vz, seat: s.seat, eat: s.eat }, isNew);
      // Along a path the turns are known beforehand: each is passed on when
      // its time comes, and on a long stretch a sign of life in between.
      clearTimeout(p.bend); if (s.bend) p.bend = setTimeout(() => { if (seen.get(p.id) === p) show(p); }, Math.min(s.bend + 5, SAY_AGAIN));
    }

    // ---------- listening ----------
    function hear(event, m) {
      if (!m || typeof m !== 'object') return;
      pot--;
      if (event === 'w') {
        if (!Array.isArray(m.p) || tooMany(recaps, now(), 6, 1000)) return;
        for (const e of m.p.slice(0, 60)) if (e && typeof e === 'object') { call(take, e, true); owed.delete(e.i); }
        if (!owed.size) cancel('recap');
        if (key && !settled) settle();
        return;
      }
      // Nobody has more to say than a few things a second.
      const p = seen.get(m.i), t = now();
      if (p && tooMany(p.said, t, 12, 250)) return;
      if (event === 's') take(m); else if (event === 'a' && p && p.shown && p.k === m.k) hearAct(p, m, t);
    }
    // recap: somebody else's word for it, which counts only for what I missed.
    function take(m, recap) {
      const p = seen.get(m.i), t = now();
      if (!p || p.k !== m.k) { if (!recap && m.i !== self && typeof m.i === 'string' && MEMBER.test(m.i) && early.size < 60) early.set(m.i, { m, t }); return; }
      // Overtaken on the way: old news. But somebody who seems far behind what
      // I have heard of them is not: that number was a lie, told to silence them.
      const late = p.q - m.q;
      if (!Number.isSafeInteger(m.q) || (late > 0 && (recap || late <= LATE)) || (late === 0 && p.fresh)) return;
      const state = unpack(m.s, m.l, p.state); if (!state) return;
      p.q = m.q; p.state = state; p.at = t; p.fresh = true; show(p);
    }
    function hearAct(p, m, t) {
      if (tooMany(p.did, t, 8, 5000)) return;
      if (m.t === 'flower' && Number.isSafeInteger(m.w)) call(on.act, p.id, { type: 'flower', work: m.w });
      const item = typeof m.g === 'string' ? window.hallItem(m.g) : null, to = seen.get(m.to);
      if (m.t === 'gift' && item && item.slot === 'snack' && (m.to === self || (to && to.shown))) call(on.act, p.id, { type: 'gift', to: m.to, key: item.key, half: !!m.h });
      if ((m.t === 'pet' || (m.t === 'cat' && item && item.slot === 'cat')) && Number.isInteger(m.c) && m.c >= 0 && m.c < CATS && within(m.x, 200) && within(m.z, 200)) {
        const at = Date.now(); call(on.act, p.id, { type: m.t, cat: m.c, key: m.t === 'cat' ? item.key : undefined, x: m.x, z: m.z, at: typeof m.at === 'number' && m.at > at - 10000 && m.at <= at ? m.at : at });
      }
    }

    // ---------- speaking ----------
    // How many more times may I speak? My purse is my own share. The pot is what
    // the room has left over, per head — a message costs everybody in it one —
    // so that a restless visitor may use what the quiet ones do not need; once
    // it is empty everybody still has their own share, and no more.
    function coins(t) {
      const gain = (t - countedAt) * PER_MINUTE / 60000; countedAt = t;
      purse = Math.min(PURSE, purse + gain); pot = Math.min(PURSE / 2, pot + gain); return Math.max(purse / crowd, pot / 3);
    }
    // False when the line is down: then nothing was said. (Off the line the
    // library would send it as a web request instead, one by one.)
    function send(event, payload) {
      if (!ch || ch.state !== 'joined' || !sb.realtime.isConnected()) return false;
      coins(now()); purse = Math.max(-DEBT, purse - crowd); pot--; ch.send({ type: 'broadcast', event, payload }); return true;
    }
    // From here on this is what the others know. Whoever has just come to a
    // stop is still turning: that heading is not worth anything. A change of
    // seat is a hop on their screens, after which they stand.
    function note(t, halt) {
      dress(t); const hop = told && (cur.seat || null) !== told.seat, still = hop || halt || !moves(cur);
      told = { x: cur.x, z: cur.z, yaw: cur.yaw, vx: still ? 0 : cur.vx, vz: still ? 0 : cur.vz, path: still || !cur.path || !cur.path.length ? null : cur.path.slice(0, BENDS).map(p => ({ x: p.x, z: p.z })), seat: cur.seat || null, eat: cur.eat || null, look: clean, worn, turning: still && !hop && !cur.seat && (halt || t - stillAt < 700), t }; q++;
      return hop;
    }
    function dress(t) { if (cur.look === look) return; look = cur.look; clean = H.data.cleanLook(look); const w = packLook(clean).join(); if (w !== worn) { worn = w; wornAt = t; } }
    const mine = () => ({ i: self, k: key, q, s: pack(told), l: packLook(told.look) });
    function say(t, halt) {
      const before = told, hop = note(t, halt);
      if (send('s', mine())) { upAt = 0; next = t + (hop ? GET_UP : pace); } else told = before;
    }
    function recap() {
      const t = now(), before = told, p = []; owed.clear(); if (!key) return;
      note(t); p.push(mine());
      for (const o of seen.values()) if (o.state && o.fresh) p.push({ i: o.id, k: o.k, q: o.q, s: pack({ ...o.state, ...since(o.state, t - o.at) }), l: packLook(o.state.look) });
      if (send('w', { p })) next = t + pace; else told = before;
    }

    function update(state) {
      const t = now(); cur = state; curAt = t; if (moves(state)) stillAt = 0; else if (!stillAt) stillAt = t;
      if (key && seen.size) consider(t);
    }
    // Is there anything the others would not have guessed?
    function consider(t) {
      const age = t - told.t, g = since(told, age), off = Math.hypot(cur.x - g.x, cur.z - g.z), walking = moves(cur), seat = cur.seat || null;
      dress(t);
      // Off the bench: what counts is where the hop ends.
      if (told.seat && !seat) { if (!upAt) upAt = t; if (t - upAt < GET_UP) return; } else upAt = 0;
      const going = !!(g.vx || g.vz), end = told.path && told.path[told.path.length - 1];
      const there = end && Math.hypot(cur.x - end.x, cur.z - end.z) < NUDGED;       // they will arrive by themselves
      const sudden = seat !== told.seat || (cur.eat || null) !== told.eat || (going && !walking && !there);
      const left = coins(t), near = cur.path ? NUDGED : OFF_BY * (1 + 1.5 * H.util.clamp(1 - left / 8, 0, 1));
      if (sudden) { if (purse > -DEBT || left > 0) say(t); return; }
      if (t < next) return;
      // Setting off has to leave enough for coming to a stop. And whoever runs
      // out of words on the way says "here I stand" with the last of them:
      // better than a doll that walks on where nobody went.
      // (With a path, everything about the walk is said in one go.)
      if (walking && going) { if ((off > Math.max(near, OFF_BY) || (age > SAY_AGAIN && !told.path)) && left >= 1) say(t, left < 2 && !cur.path); }
      else if (walking) { if (off > near && left >= (cur.path ? 1 : 2.5)) say(t); }
      else if (off > NUDGED && !seat) { if (left >= 0) say(t); }
      // New clothes wait for the last touch — or, when there is not much left,
      // for the next thing there is to say anyway.
      else if (worn !== told.worn && t - wornAt > (left > 32 ? 1500 : 20000) && left >= 3) say(t);
    }
    // Not held back when the purse is empty: the database has already said how
    // many of these there may be. All but stroking a cat, which it knows nothing of.
    function act(a) {
      if (!key || !seen.size) return;
      if (a.type === 'flower') send('a', { i: self, k: key, t: 'flower', w: Number(a.work) });
      else if (a.type === 'gift') send('a', { i: self, k: key, t: 'gift', to: a.to, g: a.key, h: a.half ? 1 : 0 });
      else if (a.type === 'cat') send('a', { i: self, k: key, t: 'cat', c: a.cat, g: a.key, x: r2(a.x), z: r2(a.z), at: a.at });
      else if (a.type === 'pet' && coins(now()) >= 3) send('a', { i: self, k: key, t: 'pet', c: a.cat, x: r2(a.x), z: r2(a.z), at: a.at });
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
