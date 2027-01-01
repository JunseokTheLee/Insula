// Hall.catWalk — walks with a cat of one's own: the courses, the paw prints that
// show the way, what happens on it, and what has been looked at (2026-12-26).
// The agreement is in js/hall-cat-plan.js ("walks", "who makes what", "THE SCREENS").
// Needs hall-core.js, hall-cat-plan.js, hall-cat-data.js; h is what js/hall.js lends every screen of the cats.
//
//   walks.on                        we are out: on a course, or simply together since the last one
//   walks.offer() -> { key, line }  today's wish: drawn once, and the same until we have set out; null while there is no cat to walk with
//   await walks.start(key | null)   takes the cat out if it is not, and sets out. null: wherever we like. -> bool
//   await walks.stop()              enough for today: a walk that has lasted long enough counts, and the cat goes home (it asks
//                                   Hall.catData.out(false) by itself, afterwards)
//   walks.seen(work)                I have looked at it (noticed here by itself, too: whoever stands before a picture for a moment)
//   walks.steps(dt)                 draws the paw prints; walks.update does it already
//   walks.enter(room) · walks.leave() · walks.update(dt, now) · walks.isOpen (never) · walks.close()
//   ?mock&garden&cat=mine&course=<key>   that one is wished for, and asked for at once
//
// HOW A WALK GOES. A course is two to four places, one after the other: a picture, a bench, a bed of flowers. Which ones is
// decided on setting out, out of what can be reached from here by the doors there are; where exactly, once we are in that room.
// The next place is shown by a stretch of paw prints, not by a line all the way: the next stretch comes when the last has been
// walked, after a door, and when I have stood about for a while. Whoever goes another way is not called back. The prints fade,
// the cat comes along, and once we stand still the way is shown anew from there. Another way for a second time, and it is a
// walk without an aim, which is just as good: it ends when it has lasted long enough, with the same words and the same present.
// Nothing is said of what was not seen, of time, or of places left over.
//
// WHAT IT ASKS FOR. Nothing for most courses. The colour of the day needs to know what the pictures look like: their tiny copies
// (micro_thumb, 16 x 16 px, some 1.2 KB each), of 120 pictures at most, once a visit and only when that course has been drawn.
// Which pictures I have looked at stays in this browser (weavo.cat.seen, the last SEEN of them).
"use strict";
(function (H) {
  const { smooth, heading, canvas } = H.util;
  const SEEN_KEY = 'weavo.cat.seen', LAST_KEY = 'weavo.cat.course', SEEN = 2000;
  const LOOKED = 2.5;                // s before a picture: I have looked at it
  const STEP = 0.27, BESIDE = 0.075, SIZE = 0.2;     // m from print to print, to either side, and across
  const FIRST = 0.95, REACH = 6.2, SHORT = 0.4;       // m: where a stretch begins and ends before me, and how far before the goal
  const EVERY = 0.11, STAYS = 5.5, FADE = 1.3;        // s: one after the other, how long they are there, and how long they take to go
  const AGAIN = 8;                   // s of standing about until the way is shown again
  const ASTRAY = 3.2;                // m further from the goal than I have already been: another way
  const NEAR = 1.7;                  // m: I am there
  const STAY = { art: 6, view: 5, seat: 18 };         // s at a place before it goes on
  const LONGEST = 200;               // s after which a course ends where we are
  const LOOSE = 150;                 // s of being out together without having set out for anywhere: a walk as well
  const ASK = 40;                    // s in here before it asks by itself
  const EVENT = [20, 40];            // s from one event to the next
  const PAPER = 120;                 // tiny copies asked for
  // The colours of the day: from which hue to which, in degrees; then how vivid and how light a point must be.
  const COLOURS = [['yellow', 42, 68, 0.38, 0.5], ['blue', 205, 255, 0.32, 0.22], ['pink', 315, 350, 0.22, 0.6], ['green', 75, 165, 0.25, 0.2], ['orange', 18, 41, 0.55, 0.55], ['sky', 175, 215, 0.2, 0.6], ['red', 350, 377, 0.55, 0.35], ['purple', 256, 314, 0.22, 0.22]];
  const HAS = 0.14;                  // so much of a picture is of that colour

  // Also for the favours of the village (js/hall-folk-favours.js): colours() the words, is(px, key) whether a picture (RGBA) has so much of one,
  // papers(works) -> Promise<[{ id, px }]> the tiny copies, asked for once a page.
  H.catWalk = { create, colours: () => COLOURS.map(c => c[0]), is: (px, key, enough = HAS) => { const c = COLOURS.find(k => k[0] === key); return !!c && share(px, c) >= enough; }, papers };

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: only until the page is closed */ } },
  };
  const any = list => list[Math.floor(Math.random() * list.length)], mix = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hangs = r => r.kind === 'main' || r.kind === 'artist', artistOf = w => w.artistId || w.artistName;

  // How much of a picture (RGBA, one point after the other) is of that colour, 0 … 1.
  function share(px, [, from, to, vivid, light]) {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2], max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      if (!d || d / max < vivid || max / 255 < light) continue;
      const k = 60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d), hue = k < 0 ? k + 360 : k;
      if ((hue >= from && hue <= to) || hue + 360 <= to) n++;
    }
    return n / (px.length / 4);
  }

  let sheets = null;
  function papers(works) {
    return sheets = sheets || (async () => {
      const ids = mix(works).slice(0, PAPER).map(w => Number(w.id)).filter(Number.isSafeInteger); if (!ids.length) { sheets = null; return []; }
      const { data, error } = await sb.from('mosaic_submissions').select('id,micro_thumb').in('id', ids).is('parent_id', null).eq('is_public', true); if (error) throw error;
      const g = canvas(16, 16).getContext('2d', { willReadFrequently: true }), all = [];
      for (const r of data) {
        if (!/^data:image\//.test(r.micro_thumb || '')) continue; const img = new Image(); img.src = r.micro_thumb; try { await img.decode(); } catch (e) { continue; }
        g.clearRect(0, 0, 16, 16); g.drawImage(img, 0, 0, 16, 16); all.push({ id: Number(r.id), px: g.getImageData(0, 0, 16, 16).data });
      }
      return all;
    })().catch(e => { sheets = null; throw e; });
  }

  function create(h) {
    const { THREE, world, actors, sound, settings, say } = h, P = H.catPlan, D = H.catData, plan2 = () => (h.garden().on ? H.gardenPlan : null);
    const tried = H.mock ? new URLSearchParams(location.search).get('course') : null, forced = P.course(tried) ? tried : null;
    const cat = () => { const l = h.life(); return (l && l.cat && l.cat.mine && l.cat) || null; }, mate = () => { const m = h.mates(); return (m && m.mine && m.mine.body && m.mine) || null; };
    const lead = to => { const m = h.mates(); if (m && m.lead) m.lead(to); }, mood = key => { const m = h.mates(); if (m && m.mood) m.mood(key); };
    const free = () => h.ready() && !h.anyOpen() && !document.hidden && !document.querySelector('.modal-overlay.open') && !h.arranging(), calm = () => free() && !h.garden().holding;      // (with the can in my hand nothing is asked of me, but a walk may well end)

    // ---------- what I have looked at ----------
    const kept = store.get(SEEN_KEY); let known = new Set((Array.isArray(kept) ? kept : []).filter(Number.isSafeInteger));
    function seen(work) {
      const id = Number(work && work.id); if (!Number.isSafeInteger(id) || known.has(id)) return;
      known.add(id); if (known.size > SEEN) known = new Set([...known].slice(-SEEN)); store.set(SEEN_KEY, [...known]);
    }

    // ---------- the rooms, and how one gets from one to another ----------
    const byId = id => h.rooms().find(r => r.id === id) || null, mainRoom = () => h.rooms().find(r => r.kind === 'main'), firstZone = () => { const p = plan2(); return p ? byId(p.roomId(1)) : null; };
    const garden = () => { const here = h.room(); return plan2() ? (here && here.kind === 'garden' && !here.village ? here : firstZone()) : null; };
    function doors(room) {
      if (room === h.room()) return world.doors.map(d => d.to || d.id);
      const all = h.rooms(), main = mainRoom(), yard = firstZone();
      if (hangs(room)) return [...H.world.doorsOf(room, all).map(r => r.id), ...(yard && room === main ? [yard.id] : [])];
      if (room.kind === 'garden') return room.village ? (yard ? [yard.id] : []) : room === yard ? [main.id, ...plan2().artists(all).map(r => r.id)] : yard ? [yard.id] : [];
      return [];
    }
    // The room to go into next on the way to that one, and how many there are to go: { room, n }; n 0 when we are in it
    // already. null when no door leads there.
    function way(to) {
      const here = h.room(); if (!to || !here) return null; if (to === here) return { room: to, n: 0 };
      const from = new Map([[here.id, null]]), list = [here];
      for (const r of list) for (const id of doors(r)) {
        if (from.has(id)) continue; from.set(id, r.id); const next = byId(id); if (!next) continue; if (next !== to) { list.push(next); continue; }
        let k = id, n = 1; while (from.get(k) !== here.id) { k = from.get(k); n++; } return { room: byId(k), n };
      }
      return null;
    }

    const hop = to => { const w = way(to); return w && w.room; };

    // ---------- the courses ----------
    // Pictures by as many different artists, none of whom is more likely for having painted more. No more than two artists'
    // rooms are gone into; first comes what hangs here, then what is in the main rooms.
    function pictures(n, fits = () => true, rooms = h.rooms()) {
      const here = h.room(), by = new Map(), out = [], ways = new Map(), there = r => { if (!ways.has(r)) ways.set(r, hop(r)); return ways.get(r); }; let far = 0;
      for (const room of rooms) if (hangs(room)) for (const work of room.works) if (fits(work)) { const k = artistOf(work); if (!by.has(k)) by.set(k, []); by.get(k).push({ room, work, kind: 'art' }); }
      for (const works of mix([...by.values()])) {
        if (out.length >= n) break; const it = any(works); if (!there(it.room) || (it.room !== here && it.room.kind === 'artist' && ++far > 2)) continue; out.push(it);
      }
      const rank = l => (l.room === here ? 0 : l.room.kind === 'main' ? 1 : 2); return out.sort((a, b) => rank(a) - rank(b));
    }
    const fresh = n => pictures(n, w => !known.has(Number(w.id))), coloured = n => (hue ? pictures(n, w => hue.ids.has(Number(w.id))) : []);
    // A free bench: the nearest one, or the one which(seats) says.
    const taken = s => actors.people.some(p => p.seat === s.id) || !!(actors.reserved && actors.reserved(s.id));
    const bench = (room, which = l => l.sort((a, b) => away(a, actors.me) - away(b, actors.me))[0]) => ({ room, kind: 'seat', at() {
      const s = which(world.seats.filter(k => k.near !== 0 && (actors.me.seat && actors.me.seat.id === k.id) || !taken(k))); return s ? { x: s.x - Math.sin(s.yaw) * 0.6, z: s.z - Math.cos(s.yaw) * 0.6, look: null, seat: s } : null;
    } });
    // Something growing, looked at from the side I come from. list(): [{ x, z, off, y }], the best first; the n-th of up to four, another one each time.
    const grown = (room, n, list) => ({ room, kind: 'view', at() {
      const all = list().slice(0, 4), k = n < all.length ? all[(n + turn) % all.length] : null, m = actors.me; if (!k) return null;
      const d = Math.max(0.01, away(m, k)), p = world.settle(k.x + (m.x - k.x) / d * k.off, k.z + (m.z - k.z) / d * k.off, H.BODY_R); return { x: p.x, z: p.z, look: { x: k.x, y: k.y, z: k.z } };
    } });
    const planted = () => (h.garden().plants || []).map(p => ({ p, q: (H.gardenPlan.at ? H.gardenPlan.at(p) : H.gardenPlan.plot(p.plot)) })).filter(k => k.q);
    const beds = () => { const l = planted().filter(k => k.q.size === 'flower'); return H.gardenPlan.BEDS.map(b => ({ x: b.x, z: b.z, y: 0.3, off: 2.3, n: l.filter(k => away(k.q, b) < 2.4).length })).filter(b => b.n).sort((a, b) => b.n - a.n); };
    const FRUIT = ['tangerine', 'apple', 'lemon'];
    const trees = () => planted().filter(k => (k.q.size === 'tree' || k.q.size === 'big') && k.p.stage >= k.p.max).sort((a, b) => FRUIT.includes(b.p.kind) - FRUIT.includes(a.p.kind)).map(({ q }) => ({ x: q.x, z: q.z, y: 1.3, off: q.size === 'big' ? 2.2 : 1.5 }));
    let turn = 0;
    function plan(key) {
      const here = h.room(), main = mainRoom(), yard = garden(), inside = hangs(here) ? here : main;
      if (key === 'fresh') return fresh(3); if (key === 'colour') return coloured(3);
      if (key === 'round') { const l = pictures(5), a = l.filter(k => k.room.kind === 'artist').slice(0, 2), m = l.filter(k => k.room.kind === 'main').slice(0, 3 - a.length); return l.length ? [...l.filter(k => a.includes(k) || m.includes(k)), bench(main)] : []; }
      if (key === 'rest') return hop(inside) ? [...pictures(1, undefined, [inside]), bench(inside)] : [];
      if (!yard || !hop(yard)) return [];
      if (key === 'flowers') return [0, 1].map(n => grown(yard, n, beds)); if (key === 'trees') return [0, 1].map(n => grown(yard, n, trees));
      return [{ room: yard, kind: 'view', at() { const p = world.settle(0.4, -2.2, H.BODY_R); return { x: p.x, z: p.z, look: { x: 0, y: 1, z: -14 } }; } }, bench(yard, l => l.sort((a, b) => a.z - b.z)[0])];
    }
    // Whether there is anything to go to for it. What grows in the garden is only known while one is in it.
    const possible = key => { if (key === 'colour') return coloured(2).length > 1; const here = h.room(), l = plan(key); return l.length > 0 && !(['flowers', 'trees'].includes(key) && here === l[0].room && !(key === 'trees' ? trees : beds)().length); };

    // ---------- the colour of the day ----------
    let hue = null, reading = null;               // { key, ids: Set }
    function readColour() {
      return reading = reading || (async () => {
        const works = h.rooms().filter(hangs).flatMap(r => r.works), all = await papers(works); if (!all.length) return;
        // The day's own colour; where too few pictures have it, the one after it.
        for (let i = 0, day = H.today ? H.today() : 0; i < COLOURS.length; i++) {
          const c = COLOURS[(day + i) % COLOURS.length], has = new Set(all.filter(k => share(k.px, c) >= HAS).map(k => k.id));
          if (new Set(works.filter(w => has.has(Number(w.id))).map(artistOf)).size > 1) { hue = { key: c[0], ids: has }; return; }
        }
      })().catch(e => { console.error('cat walk colour error:', e); });
    }

    // ---------- what it would like ----------
    let wish = null, thought = 0;                 // wish: { key, line, room }: drawn, and possible from that room
    function draw(but = null) {
      if (forced) return forced; const last = store.get(LAST_KEY), may = P.COURSES.filter(k => k.key !== last && k.key !== but && (k.key === 'colour' && !reading ? true : possible(k.key))); if (!may.length) return null;
      let n = Math.random() * may.reduce((s, k) => s + k.share, 0); return (may.find(k => (n -= k.share) < 0) || may[may.length - 1]).key;
    }
    const colourName = () => (hue ? tr(`catWalkColour_${hue.key}`) : ''), words = key => P.course(key).line[window.CURRENT_LANG === 'ko' ? 0 : 1].replace('{color}', colourName());
    const wants = key => (key ? { key, line: words(key), room: h.room().id } : null);
    // Asked for every frame, perhaps: thought about anew only in another room, and not more than every other second.
    function offer() {
      if (!cat() || !D.walks(settings) || !h.room()) return null; if (wish && wish.room === h.room().id) return wish;
      if (wish && (wish.key === 'colour' ? !!hue : possible(wish.key))) { wish.room = h.room().id; return wish; }
      const now = performance.now(); if (now < thought) return null; thought = now + 2000;
      let key = draw(); if (key === 'colour' && !coloured(2).length) { readColour(); key = forced ? null : draw('colour'); } return wish = wants(key);
    }
    // Drawn ahead of time, so that the colour is known by the time somebody asks.
    async function ahead() {
      const now = performance.now(); if (wish || walk || now < thought || !cat() || !D.walks(settings)) return; thought = now + 8000; const key = draw();
      if (key !== 'colour') { wish = wants(key); return; } await readColour(); thought = 0; if (!wish && !walk && possible('colour')) wish = wants(key);
    }

    // ---------- setting out, and coming to an end ----------
    let walk = null, setting = false, loose = 0, ending = false;
    // walk: { key, legs, i: the leg we are on, t: s, goal, n: rooms to go, route, best: the nearest to it so far, off, strays, there, stay, told, idle, last, aiming: a room is being changed, sought: n when we left the last one }
    async function start(key = null) {
      if (walk || setting || !cat() || !D.walks(settings)) return false; setting = true;
      try {
        const name = P.course(key) ? key : null; if (name === 'colour' && !hue) await readColour();
        if (!cat()) return false; if (!cat().out) { const r = await D.out(true); tell(r); if (!r.ok) { say(tr('catWalkNotNow'), 4); return false; } }
        asked = true; turn = Math.floor(Math.random() * 4); loose = 0; wait = 8 + Math.random() * 10; wish = null; if (name) store.set(LAST_KEY, name);
        walk = { key: name, legs: name && !h.moving() ? plan(name) : [], i: 0, t: 0, goal: null, n: 0, route: null, best: Infinity, off: false, strays: 0, there: false, stay: 0, told: false, idle: 0, last: null, aiming: false, sought: null };
        say(walk.legs.length ? words(name) : tr('catWalkAnywhere'), 5); sound.play('meow', 0.7); aim(); return true;
      } catch (e) { console.error('cat walk error:', e); return false; } finally { setting = false; }
    }
    // What the database has answered; a present and a new trick are told over the cat's head.
    const tell = (r, wait) => { const l = h.life(); if (l.heard) l.heard(r, wait); else if (r.cat && l.changed) l.changed(r.cat); };
    // The database says whether it has counted, and what it has brought.
    async function finish(quiet = false) {
      if (ending) return false; ending = true;
      try {
        const r = await D.walked(); if (r.reason === 'busy') { tell(r); if (walk) walk.t = Math.min(walk.t, P.WALK - 8); loose = Math.min(loose, LOOSE - 20); return false; }
        walk = null; loose = 0; wish = null; lead(null); hush(); tell(r, 0.8); if (r.gift || !quiet) mood(r.gift ? 'proud' : 'love');
        if (!quiet) { if (!r.gift) sound.play('purr'); say(tr(`catWalkNice${1 + Math.floor(Math.random() * 4)}`), 6); }
        return true;
      } catch (e) { console.error('cat walk error:', e); walk = null; loose = 0; return false; } finally { ending = false; }
    }
    // Enough for today: it goes home. A walk that was long enough counts first, for that is only possible while it is out.
    async function stop() {
      const long = walk ? walk.t : loose; if (long >= P.WALK) await finish(true); walk = null; loose = 0; wish = null; lead(null); hush();
      if (!cat() || !cat().out) return; const r = await D.out(false); tell(r); const r0 = h.room(), home = r0 && r0.kind === 'atelier' && r0.mine; if (r.ok) say(tr(home ? 'catWalkNice1' : 'catWalkHome'), 6);
    }

    // ---------- the way ----------
    // Where the next place is, as seen from this room: { x, z, look, art, seat } in here, or the door that leads there.
    function goal(l) {
      const next = hop(l.room); if (!next) return null;
      if (next !== h.room()) { const d = world.doors.find(k => (k.to || k.id) === next.id); return d ? { x: d.x, z: d.z, door: next.id } : null; }
      if (l.kind !== 'art') return l.at(); const a = world.arts.find(k => String(k.work.id) === String(l.work.id)); return a ? { x: a.stand.x, z: a.stand.z, look: { x: a.x, y: a.y, z: a.z }, art: a } : null;
    }
    // On to the next place there is a way to.
    function aim() {
      const w = walk; if (!w || h.moving()) return; w.goal = null; w.there = w.off = w.aiming = false; w.stay = w.idle = 0;
      while (w.i < w.legs.length && !(w.goal = goal(w.legs[w.i]))) w.i++;
      if (!w.goal) { lead(null); hush(); return; } w.n = way(w.legs[w.i].room).n; measure(); w.best = w.route.d; show(); goAhead();
    }
    function measure() { const m = actors.me, g = walk.goal, points = world.route(m.x, m.z, g.x, g.z); walk.route = { points, d: points.reduce((s, p, i) => s + away(p, i ? points[i - 1] : m), 0) }; }
    // The cat goes to where it can look on without being in the way: beside whoever is going to stand there.
    function goAhead() {
      const g = walk.goal; if (!g) return; if (g.door) { lead({ x: g.x, z: g.z }); return; }
      const to = g.look || g.seat, a = heading(g.x, g.z, to.x, to.z), side = walk.i % 2 ? 0.75 : -0.75, p = world.settle(g.x + Math.cos(a) * side, g.z - Math.sin(a) * side, 0.25); lead({ x: p.x, z: p.z });
    }
    // Not the way it had in mind. Once, and it is shown another from where we have come to; then we simply go on together.
    function astray() { const w = walk; hush(); lead(null); if (++w.strays > 1) { w.legs = []; w.goal = null; } else w.off = true; }

    // ---------- the paw prints ----------
    let mesh = null, fades = null, prints = [], shown = 0;             // prints: { x, z, yaw, t }; shown: s since the last stretch began
    const MOST = 28, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    // Caramel on a cream edge: to be seen on marble, on grass and on sand.
    function paw() {
      const g = canvas(64, 64).getContext('2d', { willReadFrequently: true }), dab = (x, y, a, b, r, more) => { g.beginPath(); g.ellipse(x, y, a + more, b + more, r, 0, H.util.TAU); g.fill(); };
      for (const [fill, more] of [['#fff6e4', 4.5], ['#a8662e', 0]]) { g.fillStyle = fill; dab(32, 42, 13, 10.5, 0, more); dab(13.5, 29, 5, 7, -0.5, more); dab(25, 17.5, 5.2, 7.4, -0.12, more); dab(39, 17.5, 5.2, 7.4, 0.12, more); dab(50.5, 29, 5, 7, 0.5, more); }
      // (Cream also where nothing is painted, or black would creep in from there when the prints are small.)
      const px = g.getImageData(0, 0, 64, 64).data, data = new Uint8Array(px.length); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = (y * 64 + x) * 4, b = ((63 - y) * 64 + x) * 4; data.set(px[a + 3] ? px.subarray(a, a + 4) : [255, 246, 228, 0], b); }
      const t = new THREE.DataTexture(data, 64, 64); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
    }
    // All of them are one mesh, one draw call; how much of each is left is a number of its own.
    function build() {
      const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); fades = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1); fades.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('fade', fades);
      const mat = new THREE.MeshBasicMaterial({ map: paw(), transparent: true, depthWrite: false });
      mat.onBeforeCompile = s => { s.vertexShader = 'attribute float fade; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = fade;'); s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vFade;'); };
      mesh = new THREE.InstancedMesh(geo, mat, MOST); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0; mesh.visible = false; world.scene.add(mesh);
    }
    // The next stretch, from before my feet along the way.
    function show() {
      const w = walk, m = actors.me, end = Math.min(REACH, w.route.d - (w.goal.door ? 0.1 : SHORT)), add = []; let from = m, gone = 0, at = FIRST; shown = 0; w.idle = 0; hush();
      for (const p of w.route.points) {
        const d = away(p, from); if (d < 1e-3) continue; const ux = (p.x - from.x) / d, uz = (p.z - from.z) / d;
        for (; at <= gone + d && at <= end; at += STEP) { const k = at - gone, s = add.length % 2 ? BESIDE : -BESIDE; add.push({ x: from.x + ux * k - uz * s, z: from.z + uz * k + ux * s, yaw: Math.atan2(-ux, -uz), t: -add.length * EVERY }); }
        gone += d; from = p;
      }
      prints = [...prints.slice(-(MOST - add.length)), ...add].slice(-MOST); w.last = add.length ? add[add.length - 1] : null;
    }
    // Those that are to be seen fade now; those that were still to come do not come.
    function hush() { prints = prints.filter(p => p.t > 0); for (const p of prints) p.t = Math.max(p.t, STAYS); }
    function steps(dt) {
      if (!prints.length) { if (mesh && mesh.visible) { mesh.visible = false; mesh.count = 0; } return; }
      if (!mesh) build(); for (const p of prints) p.t += dt; prints = prints.filter(p => p.t < STAYS + FADE); let n = 0;
      for (const p of prints) {
        if (p.t <= 0) continue; const up = smooth(p.t / 0.22), s = SIZE * (h.reduced ? 1 : 0.6 + 0.4 * up);
        mesh.setMatrixAt(n, M.compose(V.set(p.x, 0.024, p.z), Q.setFromAxisAngle(UP, p.yaw), S.set(s, 1, s))); fades.array[n++] = 0.92 * up * (1 - smooth((p.t - STAYS) / FADE));
      }
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = fades.needsUpdate = true;
    }

    // ---------- what happens on the way ----------
    // What a cat does of itself when it only comes along is up to js/hall-cat-mate.js; here is what it does while it shows me the way.
    let wait = 10, last = null;
    function events(dt) {
      const c = cat(), m = mate(), me = actors.me, mates = h.mates(); if (!m || !mates.trick || (wait -= dt) > 0) return; const near = away(m.body.at, me);
      if (m.body.busy || !free() || me.petting || me.hop || near > 4.5 || mates.held) { wait = 1.5; return; }
      const art = world.artAt(me.x, me.z), can = { butterfly: h.room().kind === 'garden', roll: true, admire: !!art, hello: true, find: true, lapsit: !!me.seat && c.tricks.includes('lap'), pose: me.still > 1 };
      const list = P.EVENTS.filter(e => e.from <= c.tricks.length && can[e.key] && e.key !== last); if (!list.length) { wait = 4; return; }
      const key = any(list).key; if (!mates.trick(key)) { wait = 2; return; }          // (no other cat is by to say hello to)
      last = key; wait = (EVENT[0] + Math.random() * (EVENT[1] - EVENT[0])) * (1 - 0.35 * c.tricks.length / P.TRICKS.length);
    }

    // ---------- it asks by itself ----------
    let inside = 0, asked = false;
    async function suggest(dt) {
      inside += dt; if (asked || walk || setting || inside < (forced ? 2 : ASK)) return; const c = cat(), m = mate(), me = actors.me; if (!D.walks(settings) || !h.life().ask || (!forced && c.today.walks > 0)) return;
      if (forced && !c.out && calm()) { inside = -2; tell(await D.out(true)); return; }          // (?course: it need not be fetched from home first)
      if (!m) return;
      if (!calm() || me.still < 1.2 || me.petting || me.hop || away(m.body.at, me) > 3.5 || m.body.busy || m.pal || h.mates().task || world.artAt(me.x, me.z)) return;
      if (me.low) return; const w = offer(); if (!w) return; asked = true; try { if (await h.life().ask(w.line)) await start(w.key); } catch (e) { console.error('cat walk error:', e); }
    }

    // ---------- every frame ----------
    let tick = 0, looked = 0, lookedAt = null, recalled = false;
    function update(dt) {
      steps(dt); shown += dt; const m = actors.me, art = world.artAt(m.x, m.z);
      if (art !== lookedAt) { lookedAt = art; looked = 0; } if (art && m.still > 0.3 && (looked += dt) > LOOKED) { seen(art.work); looked = -Infinity; }
      // A water fight (js/hall-water-cat.js): the walk waits, and so does the question; afterwards the way is shown anew, as after a detour.
      if (h.mates().task === 'water') { if (prints.length) hush(); if (walk && walk.goal && !walk.there) walk.off = true; return; }
      const c = D.walks(settings) ? cat() : null; if (!c || (!c.out && !(walk && walk.t < 3))) { if (walk) { walk = null; hush(); lead(null); } loose = 0; if (c) { if (inside > 3) ahead(); suggest(dt); } else if (!recalled && cat() && cat().out && !h.moving()) { recalled = true; D.out(false).then(r => tell(r)); } return; }          // (walks have been switched off while it was out)
      if (inside > 3) ahead(); suggest(dt); if (h.moving()) return;
      if (!walk) { loose += dt; if (loose > LOOSE && !(mate() && mate().doing === 'errand') && c.today.walks < c.most.walks && free() && m.still > 1.5 && !art) finish(); return; }
      const w = walk; w.t += dt; if (w.aiming) return; events(dt);
      if (!w.goal || w.t > LONGEST) { if (w.t > P.WALK + 2 && free() && m.still > 1 && !(mate() && mate().body.busy)) finish(); return; }
      if (!w.there && !w.goal.door && (away(m, w.goal) < (w.goal.seat ? 1.1 : NEAR) || (w.goal.art && art === w.goal.art) || (w.goal.seat && m.seat && m.seat.id === w.goal.seat.id))) arrived();
      if (w.there) {
        const least = STAY[w.legs[w.i].kind], gone = away(m, w.goal) > 2.9; w.stay += dt;
        if (!h.anyOpen() && ((gone && w.stay > 1.5) || (w.stay > least && m.walking) || w.stay > least + (w.goal.seat ? 0 : 3))) { w.i++; aim(); } return;
      }
      if ((tick += dt) < 0.5) return; tick = 0; measure(); const d = w.route.d;
      if (w.off) { if (m.still > 2.2 && free() && !art && !m.seat) { w.off = false; w.best = d; show(); goAhead(); } return; }
      if (d < w.best) w.best = d; else if (d > w.best + ASTRAY) { astray(); return; }
      w.idle = m.still > 0.5 && !m.seat && !h.anyOpen() && !(art && looked >= 0) ? w.idle + 0.5 : 0;
      if (shown > 1.2 && ((w.last && d > 1.8 && away(m, w.last) < 1.7) || w.idle > AGAIN)) show();
    }
    function arrived() {
      const w = walk, l = w.legs[w.i]; w.there = true; w.stay = 0; hush(); lead(null);          // (beside me it looks at what I look at)
      if (l.kind === 'art' && !w.told && (w.key === 'fresh' || w.key === 'colour')) { w.told = true; say(w.key === 'fresh' ? tr('catWalkFresh') : tr('catWalkColour', { color: colourName() }), 4); }
    }

    return {
      get on() { const c = cat(); return !!walk || !!(c && c.out); }, isOpen: false, start, stop, offer, seen, steps, update, close() {},
      enter(room) {
        const w = walk; looked = 0; lookedAt = null; if (!w) return;
        // (A moment later: the doll has come to stand, and the cat is in.)
        w.aiming = true; setTimeout(() => {
          if (walk !== w || h.room() !== room) return; const l = w.legs[w.i], now = l && way(l.room);
          if (w.sought != null && now && now.n >= w.sought && ++w.strays > 1) w.legs = []; w.sought = null; aim();
        }, 700);
      },
      leave() {
        const w = walk; prints = []; steps(0); if (!w || w.sought != null) return;          // (h.room() is the next one by now)
        if (w.there) w.i++; else if (w.goal) w.sought = w.n; w.there = false; w.goal = null; w.aiming = true;
      },
      // For trying it out (window.__hall.walks).
      get state() { return walk && { key: walk.key, i: walk.i, rooms: walk.legs.map(l => `${l.kind} ${l.room.id}`), t: walk.t, goal: walk.goal && { x: walk.goal.x, z: walk.goal.z, door: walk.goal.door || null }, d: walk.route && walk.route.d, there: walk.there, aiming: walk.aiming, off: walk.off, strays: walk.strays, prints: prints.length }; },
      get colour() { return hue; }, finish, soon() { wait = 0; },
    };
  }
})(window.Hall = window.Hall || {});
