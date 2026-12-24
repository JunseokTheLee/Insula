// Local development only (js/hall-core.js, Hall.mock): never loaded on the
// real site. /ko/hall?mock=3 pretends that I am signed in, own every item and
// a handful of snacks, and that three visitors walk about in the room. Two
// tabs of the same browser also see each other (BroadcastChannel). Nothing is
// written anywhere.
//   ?mock=N      N strolling visitors (default 2, 0 for none)
//   ?mock&poor   only the sprout and no snacks
//   ?mock&gift   the welcome present has not been given yet: Hall.data.welcome()
//                hands out three snacks and one thing to wear, once per page
//                (with &poor something new to wear). Without it: reason 'off'
//   ?mock&words  what artists may write about themselves, at its longest: in
//                turn an English name and an English bio, the name alone, the
//                bio alone, neither (they are seen on /en); every bio in the
//                page's own language is as long as it may be, and so is the
//                name over the first stroller
// Hall.data.loadMine({ bring: true }) answers brought: true when a guest's
// colours lie in this browser; they are shown and stay where they are.
"use strict";
(function (H) {
  H.startMock = async function (params) {
    const bots = Math.min(30, Number(params.get('mock') || 2)), poor = params.has('poor');
    const id = 'mock-' + Math.random().toString(36).slice(2, 8);
    const signIn = () => { if (me.id !== id) me = { ...me, id, username: '나', memberType: 'artist' }; };
    signIn(); document.addEventListener('weavo:authchange', signIn);

    // ---- names and bios at their longest ----
    // js/common.js reads the profiles, this adds to what it has read: that way
    // the real reading is tried too, whether the English columns are there or not.
    const LONG_NAME = 'Alexandra Hyunjung Featherstonehaugh-Montgomery II';       // 50 characters
    if (params.has('words')) {
      const fill = text => (text + '\n\n').repeat(Math.ceil(1000 / text.length)).slice(0, 996) + ' END';       // 1,000
      const EN = fill('I paint what I hear on the way home: rain on a tin roof, the last bus, my neighbour singing.\n2019 First solo show, Seoul\n2023 Group show, Jeju');
      const KO = fill('집에 돌아오는 길에 들은 소리를 그립니다. 양철 지붕에 떨어지는 비, 막차, 노래하는 이웃.\n2019 첫 개인전, 서울\n2023 단체전, 제주');
      const order = [], read = window.selectProfiles;
      const written = p => {
        if (!order.includes(p.id)) order.push(p.id);
        const k = order.indexOf(p.id) % 4;
        return { ...p, name_en: k < 2 ? LONG_NAME : null, ...('bio' in p && { bio: KO, bio_en: k % 2 ? null : EN }) };
      };
      window.selectProfiles = async (...a) => { const r = await read(...a), d = r.data; return d ? { ...r, data: Array.isArray(d) ? d.map(written) : written(d) } : r; };
    }

    // ---- what I own, in memory ----
    const items = new Map([['sprout', 1]]), flowers = new Map(); let open = null;
    if (!poor) { for (const i of window.HALL_ITEMS) if (i.slot !== 'snack' && i.slot !== 'cat') items.set(i.key, 1); for (const k of ['cookie', 'lollipop', 'milk_banana', 'donut', 'cat_fish', 'cat_tuna', 'cat_cream']) items.set(k, 3); }
    const ok = o => new Promise(r => setTimeout(() => r({ ok: true, ...o }), 120)), no = reason => Promise.resolve({ ok: false, reason });
    const loadMine = H.data.loadMine;
    H.data.loadMine = async o => { const own = await loadMine(o); return { ...own, signedIn: true, ready: true, items: new Map(items), flowers: 12, brought: !!(o && o.bring) && own.look.colors.length > 0 }; };
    let gift = params.has('gift');
    H.data.welcome = async () => {
      if (!gift) return { ok: false, items: [], reason: params.has('gift') ? 'already' : 'off' };
      gift = false;
      const mix = l => l.map(i => [Math.random(), i.key]).sort((a, b) => a[0] - b[0]).map(p => p[1]), wear = window.HALL_ITEMS.filter(i => i.slot !== 'snack' && i.slot !== 'cat' && i.key !== 'sprout');
      const fresh = wear.filter(i => !items.has(i.key)), keys = [...mix(window.HALL_ITEMS.filter(i => i.slot === 'snack')).slice(0, 3), mix(fresh.length ? fresh : wear)[0]];
      for (const k of keys) { const i = window.hallItem(k); items.set(k, i.slot === 'snack' ? (items.get(k) || 0) + 1 : 1); }
      return ok({ items: keys.map(key => ({ key, qty: 1 })), reason: null });
    };
    H.data.feedCat = async key => { const n = items.get(key) || 0; if (!n) return { ok: false, left: 0, reason: 'none' }; items.set(key, n - 1); return { ok: true, left: n - 1, reason: null }; };
    H.data.eatSnack = key => { const n = items.get(key) || 0; if (!n) return no('none'); items.set(key, n - 1); open = key; return ok({ left: n - 1 }); };
    H.data.giveSnack = (to, key, half) => { const n = items.get(key) || 0; if (half) { if (open !== key) return no('none'); open = null; return ok({ left: n }); } if (!n) return no('none'); items.set(key, n - 1); return ok({ left: n - 1 }); };
    H.data.loadFlowers = async ids => new Map(ids.map(k => [k, flowers.get(k) || { live: (k * 7) % 5, mine: false, until: null }]));
    H.data.placeFlower = async k => { const f = flowers.get(k); if (f && f.mine) return no('already'); const live = ((f && f.live) || (k * 7) % 5) + 1; flowers.set(k, { live, mine: true, until: null }); return ok({ live, until: null }); };
    H.data.flowerTotals = async () => new Map();

    // ---- company ----
    H.net.create = ({ on }) => {
      const channel = window.BroadcastChannel ? new BroadcastChannel('weavo-hall-mock') : null, seen = new Map();
      let room = null, sent = '', sentAt = 0, state = null, walkers = [], timer = 0;
      const net = {
        online: true, get count() { return 1 + seen.size + walkers.length; },
        join(r, s) {
          room = r.id; state = s; sent = ''; seen.clear(); walkers = []; clearInterval(timer);
          setTimeout(() => { if (room === r.id) { for (let i = 0; i < bots; i++) walkers.push(bot(i)); on.status(true, net.count); } }, 600);
          timer = setInterval(() => walkers.forEach(w => w.think()), 400); post({ hello: true, ...s });
        },
        leave() { if (room) post({ bye: true }); room = null; clearInterval(timer); walkers = []; seen.clear(); },
        update(s) { state = s; const k = JSON.stringify([s.seat, s.eat, s.look, Math.round(s.vx * 2), Math.round(s.vz * 2)]); const now = Date.now(); if (k !== sent || ((s.vx || s.vz) && now - sentAt > 2500)) { sent = k; sentAt = now; post(s); } },
        act(a) { post({ act: a }); if (a.type === 'gift') { const w = walkers.find(b => b.id === a.to); if (w) w.treat(a.key); } },
        dispose() { net.leave(); if (channel) channel.close(); },
      };
      function post(m) { if (channel && room) channel.postMessage({ from: id, room, ...m }); }
      if (channel) channel.onmessage = ({ data: m }) => {
        if (m.room !== room) { if (seen.has(m.from)) { seen.delete(m.from); on.gone(m.from); on.status(true, net.count); } return; }
        if (m.bye) { seen.delete(m.from); on.gone(m.from); } else if (m.act) on.act(m.from, m.act);
        else { const isNew = !seen.has(m.from); seen.set(m.from, 1); on.peer(m.from, m, isNew); if (m.hello && state) { sent = ''; net.update(state); } }
        on.status(true, net.count);
      };

      // A visitor who goes from picture to picture and sometimes sits down.
      const NAMES = ['Jon', 'Astra', 'LUI', '하늘', 'Mina', '도윤', 'Noor', 'Ivo', '서아', 'Lena'];
      function bot(i) {
        const w = window.__hall.world, all = s => window.HALL_ITEMS.filter(k => k.slot === s), any = l => l[Math.floor(Math.random() * l.length)];
        const spot = any(w.catWalk) || w.spawn;
        const s = {
          name: !i && params.has('words') ? LONG_NAME : NAMES[i % NAMES.length], x: spot.x, z: spot.z, yaw: Math.random() * 6, vx: 0, vz: 0, seat: null, eat: null,
          look: { colors: Array.from({ length: 1 + i % 5 }, () => '#' + new window.__hall.THREE.Color().setHSL(Math.random(), 0.55, 0.62).getHexString()), head: any(all('head')).key, face: Math.random() < 0.5 ? any(all('face')).key : null, neck: Math.random() < 0.6 ? any(all('neck')).key : null },
        };
        const b = { id: `bot-${i}`, path: [], wait: Math.random() * 4, end: null };
        const tell = isNew => on.peer(b.id, { ...s }, !!isNew); tell(true);
        b.treat = key => { if (s.seat) { s.eat = key; tell(); setTimeout(() => { s.eat = null; tell(); }, 9000); } };
        b.think = () => {
          const dt = 0.4;
          if (b.path.length) {
            const to = b.path[0], dx = to.x - s.x, dz = to.z - s.z, d = Math.hypot(dx, dz), v = 2;
            if (d <= v * dt) { s.x = to.x; s.z = to.z; b.path.shift(); if (!b.path.length) { s.vx = s.vz = 0; if (b.end.seat) s.seat = b.end.seat; if (b.end.yaw != null) s.yaw = b.end.yaw; b.wait = 5 + Math.random() * 9; tell(); return; } }
            const n = b.path[0], ex = n.x - s.x, ez = n.z - s.z, e = Math.hypot(ex, ez) || 1, vx = ex / e * v, vz = ez / e * v, turned = Math.hypot(vx - s.vx, vz - s.vz) > 0.2;
            s.vx = vx; s.vz = vz; if (turned) tell(); s.x += vx * dt; s.z += vz * dt; return;
          }
          if ((b.wait -= dt) > 0) return;
          if (s.seat) { s.seat = null; s.eat = null; tell(); }
          const seat = Math.random() < 0.25 ? any(w.seats) : null, art = any(w.arts); if (!art && !seat) return;
          b.end = seat ? { x: seat.x, z: seat.z + 0.6, seat: seat.id } : { x: art.stand.x + (Math.random() - 0.5) * 1.2, z: art.stand.z + (Math.random() - 0.5) * 0.6, yaw: art.stand.yaw };
          b.path = w.route(s.x, s.z, b.end.x, b.end.z);
        };
        return b;
      }
      return net;
    };
  };
})(window.Hall);
