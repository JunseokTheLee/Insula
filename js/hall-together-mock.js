// Local development only (js/hall-core.js, Hall.mock), loaded by js/hall-mock.js:
// guests and members seeing each other (js/hall-together.js) without Supabase. The
// real js/hall-net.js does all of it; what is played here is the server it talks to —
// channels with Presence and broadcasts, among everybody on this page and in the other
// tabs of this browser (BroadcastChannel) — and the answers of updates/0123_hall_guests.sql.
//
//   ?mock&guests=N     N strolling guests (12 at most) on a page of mine, whether I am signed in or (&guest) not
//   ?mock=3&guest      I am the guest, and three members stroll about
//   ?mock&noguests     the option is off, as before 0123: guests see nobody
//   ?mock&guestshy     I have switched it off in the menu · ?mock&guestnews  I have not been told yet
//   ?mock=0&line       members talk to one another over it as well, with the real js/hall-net.js, instead of js/hall-mock.js. Their
//                      id has to look like a real one: sessionStorage 'weavo.mock.id'
//   Two tabs see each other, one with &guest and one without it, or both with it.
//   Hall.mockGuest(0)  the first of the strollers: .put({ x, z, yaw, seat }) it stands there for good, .feel('cool', to) it says
//                      something, .id
//   Hall.mockOpen      { log: [{ at, topic, event, payload }], send(topic, event, payload) }   all that has been said in the open
//                      channels on this page, and a way to say something that is not true
"use strict";
(function (H) {
  H.startTogetherMock = function ({ params, settings, guest, bots }) {
    settings.hallGuestShare = !params.has('noguests'); settings.hallShareEnabled = true;
    const mine = { on: !params.has('guestshy'), told: !params.has('guestnews') };
    H.mockGuestsShown = async ({ p_on = null, p_told = false } = {}) => { await new Promise(r => setTimeout(r, 250)); if (p_on !== null) mine.on = p_on; if (p_told) mine.told = true; return { ok: true, ...mine }; };

    // ---------- the server ----------
    const topics = new Map(), line = window.BroadcastChannel ? new BroadcastChannel('weavo-open-mock') : null, tab = Math.random().toString(36).slice(2, 8), log = []; let n = 0;
    const topic = name => { if (!topics.has(name)) topics.set(name, { subs: new Set(), all: new Map() }); return topics.get(name); }, copy = v => JSON.parse(JSON.stringify(v));
    const sync = name => { for (const c of topic(name).subs) c.sync(); }, say = (name, event, payload, from) => { log.push({ at: Date.now(), topic: name, event, payload }); if (log.length > 5000) log.shift(); for (const c of [...topic(name).subs]) if (c !== from) setTimeout(() => { if (topic(name).subs.has(c)) c.got(event, copy(payload)); }, 40); };
    if (line) line.onmessage = ({ data: m }) => {
      const t = topic(m.topic);
      if (m.type === 'say') say(m.topic, m.event, m.payload, null);
      else if (m.type === 'in') { t.all.set(m.ref, { key: m.key, meta: m.meta }); log.push({ at: Date.now(), topic: m.topic, event: 'presence', payload: { [m.key]: m.meta } }); sync(m.topic); }
      else if (m.type === 'out') setTimeout(() => { if (t.all.delete(m.ref)) sync(m.topic); }, 200);        // (never before the last thing they said, as with the real one)
      else if (m.type === 'who') for (const [ref, e] of t.all) if (ref.startsWith(tab)) line.postMessage({ type: 'in', topic: m.topic, ref, ...e });
    };
    const tell = m => { if (line) line.postMessage(m); };
    addEventListener('pagehide', () => { for (const [name, t] of topics) for (const ref of t.all.keys()) if (ref.startsWith(tab)) tell({ type: 'out', topic: name, ref }); });
    function server() {
      return {
        realtime: { setAuth: async () => {}, isConnected: () => true },
        channel(name, { config }) {
          const ref = `${tab}.${++n}`, key = config.presence && config.presence.key, on = [], t = topic(name); let open = true;
          const c = {
            state: 'closed', on(kind, o, f) { on.push([kind, f]); return c; }, sync() { for (const [k, f] of on) if (k === 'presence') f(); }, got(event, payload) { for (const [k, f] of on) if (k === 'broadcast') f({ event, payload }); },
            subscribe(f) { setTimeout(() => { if (!open) return; t.subs.add(c); c.state = 'joined'; tell({ type: 'who', topic: name }); f('SUBSCRIBED'); setTimeout(() => { if (open) c.sync(); }, 60); }, 80); return c; },
            presenceState() { const all = {}; for (const e of t.all.values()) (all[e.key] = all[e.key] || []).push(e.meta); return all; },
            async track(meta) { const e = { key, meta: copy(meta) }; t.all.set(ref, e); log.push({ at: Date.now(), topic: name, event: 'presence', payload: { [key]: e.meta } }); tell({ type: 'in', topic: name, ref, ...e }); setTimeout(() => sync(name), 300); return 'ok'; },
            send({ event, payload }) { const p = copy(payload); say(name, event, p, c); tell({ type: 'say', topic: name, event, payload: p }); return Promise.resolve('ok'); },
            close() { open = false; c.state = 'closed'; t.subs.delete(c); if (t.all.delete(ref)) { tell({ type: 'out', topic: name, ref }); setTimeout(() => sync(name), 300); } },
          };
          return c;
        },
        removeChannel: async c => { c.close(); return 'ok'; },
      };
    }
    H.mockServer = server;             // for channels of their own (js/hall-water-rivals.js)
    H.mockOpen = { log, send(name, event, payload) { say(name, event, payload, null); tell({ type: 'say', topic: name, event, payload }); } };

    // ---------- the net, real where guests are, and who strolls about ----------
    const members = H.net.create, any = l => l[Math.floor(Math.random() * l.length)], strollers = [];
    const real = H.net.real || members; H.net.create = o => (o.pass || params.has('line') ? real({ ...o, server: server() }) : H.net.pretend(o));
    H.mockGuest = i => strollers[i];
    function stroller(i, isGuest) {
      const id = (isGuest ? 'g' : 'a') + Array.from({ length: 14 }, () => Math.floor(Math.random() * 36).toString(36)).join(''), all = s => window.HALL_ITEMS.filter(k => k.slot === s);
      const net = real({ settings, on: { peer() {}, gone() {}, act() {}, status() {} }, server: server(), pass: { id, guest: isGuest, per: settings.hallGuestPerMinute, max: settings.hallGuestMax } });
      const hue = () => '#' + new window.__hall.THREE.Color().setHSL(Math.random(), 0.6, 0.66).getHexString(), s = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, seat: null, eat: null, path: null, look: { colors: Array.from({ length: 1 + i % 4 * 2 }, hue), patches: [], head: isGuest ? 'sprout' : any(all('head')).key, face: null, neck: isGuest ? null : any(all('neck')).key, back: !isGuest && i % 2 ? any(all('back')).key : null } };
      let wait = 2 + Math.random() * 5, end = null, last = 0;
      const w = {
        id, net, s,
        enter(room) { const h = window.__hall.world, at = any(h.catWalk || []) || h.spawn; Object.assign(s, { x: at.x, z: at.z, yaw: Math.random() * 6, vx: 0, vz: 0, seat: null, path: null }); wait = 1 + Math.random() * 6; last = 0; net.join(room, { ...s }); },
        put(o) { Object.assign(s, { vx: 0, vz: 0, seat: null, path: null }, o); wait = 1e9; }, feel(key, to = null) { net.act({ type: 'feel', key, to }); },
        go() {
          const t = performance.now(), dt = last ? Math.min(0.4, (t - last) / 1000) : 0; last = t; let left = dt * 1.9;
          while (s.path && left > 0) { const p = s.path[0], dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); if (d <= left) { left -= d; s.x = p.x; s.z = p.z; s.path = s.path.slice(1); if (!s.path.length) { Object.assign(s, { path: null, vx: 0, vz: 0, seat: end.seat || null }); if (end.yaw != null) s.yaw = end.yaw; wait = 6 + Math.random() * 10; } } else { s.vx = dx / d * 1.9; s.vz = dz / d * 1.9; s.yaw = Math.atan2(-dx, -dz); s.x += dx / d * left; s.z += dz / d * left; left = 0; } }
          if (!s.path && (wait -= dt) <= 0) { const h = window.__hall.world, seat = Math.random() < 0.25 ? any(h.seats) : null, art = any(h.arts); end = seat ? { x: seat.x, z: seat.z, seat: seat.id, yaw: seat.yaw } : art ? { x: art.stand.x + Math.random() - 0.5, z: art.stand.z, yaw: art.stand.yaw } : null; s.seat = null; const way = end && h.route(s.x, s.z, end.x, end.z); if (way && way.length) s.path = way.map(p => ({ x: p.x, z: p.z })); else wait = 2; }
          net.update({ ...s });
        },
      };
      return w;
    }
    let room = null;
    setInterval(() => {
      const h = window.__hall; if (!settings.hallGuestShare || !h || !h.room || !h.world || h.moving) return;
      if (!strollers.length) { for (let i = 0; i < Math.min(12, Number(params.get('guests') || 0)); i++) strollers.push(stroller(i, true)); if (guest) for (let i = 0; i < Math.min(12, bots); i++) strollers.push(stroller(i, false)); }
      if (h.room !== room) { room = h.room; for (const w of strollers) if (room.kind === 'atelier') w.net.rest(); else w.enter(room); }
      if (room.kind !== 'atelier') for (const w of strollers) w.go();
    }, 100);
  };
})(window.Hall);
