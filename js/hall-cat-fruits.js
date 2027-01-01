// Hall.catFruits — my cat fetches fruit (2026-12-27): once a day, when we are
// out in the garden or in the village before my own house, it goes by itself to
// a plant of mine that bears ripe picture fruits, gives it a tap, and lays what
// has come down before me. Needs hall-core.js, hall-cat-plan.js (FRUITS),
// hall-cat-data.js, hall-garden-fruits.js (fetched, ripe), hall-cat-mate.js
// (errand, beside, stands, unseen; and, where there are such, task, take and
// free by the name of 'fetch'), hall-cat-body.js (carry, brings), hall-garden.js
// (bears, lot, restock). Only js/hall.js calls create, enter, leave and update.
//
// Hall.catFruits.on(settings) -> bool     there is such a thing, as far as is known: for the line on its card, too
// Hall.catFruits.create(h) -> fetcher     h as for the other cats (js/hall.js); h.quiet(): nothing else goes on
//   fetcher.enter(room) · leave() · update(dt)
//   fetcher.busy          it is on its way for me
//   fetcher.soon()        for trying it out: now, if it can
//
// NO FRUIT IS MADE BY IT: it picks what hangs there, by the rules of picking by
// hand (updates/0118_cat_fruits.sql). What it carries is what the database has
// given, asked for at the plant: refused or cut off, it comes back with an empty
// mouth and nothing is said. Whoever goes through a door meanwhile is told there.
//
// IT IS ITS OWN IDEA. There is no button, no number that says how much longer,
// no word when it does not go, and nothing to be done for it. A walk comes
// first, then whatever else it is about (Hall.catMate: doing), then this.
//
// WHAT IT COSTS. One question a day: whether anything is ripe the page knows
// already (Hall.fruits), and that it has been today is remembered in this
// browser. On another one the database says so, once. Nothing goes out over the
// live channel: the others see it stay with me.
"use strict";
(function (H) {
  const P = H.catPlan, D = H.catData; if (!P || !D) return;
  const LATER = 50, EARLY = 14;           // s in here before it goes: after it might have asked for a walk; when there is none to ask for
  const FAR = 24;                         // m of way to a plant that it still goes to before my eyes
  const PATIENT = 12;                     // s it waits at the plant for an answer, or for a card I am reading
  const AGAIN = 300, TRIES = 2;           // s after a lost answer; so often in one visit
  const LAID = 1.9;                       // s into its 'bring' the fruit lies on the floor
  const KEY = 'weavo.cat.fruits', TOLD = 'weavo.cat.fruits.told';
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);       // in Korea, as in the database
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), { heading, forward } = H.util;
  const on = s => D.has(s) && s.catFruits === true && !!P.FRUITS && !!H.fruits && !!H.fruits.fetched && H.fruits.on;
  const kept = key => { try { return H.mock ? '' : localStorage.getItem(key) || ''; } catch (e) { return ''; } }, keep = (key, v) => { if (!H.mock) try { localStorage.setItem(key, v); } catch (e) { /* private mode: for this visit */ } };

  function create(h) {
    const { world, actors, settings, say } = h, me2 = actors.me, F = H.fruits, now = () => performance.now() / 1000;
    let room = null, inside = 0, look = 0, wait = 0, tries = 0, over = '', told = '';      // over: '<who> <day>' it has been, or cannot · told: who has been told what this is
    let trip = null;                      // { by, plant: id, at: the plant or null, answer, asked: when, out: nothing in its mouth yet, tries, lay: when the fruit lies there }
    let news = null;                      // what is still to be said: { by, sum }
    const cat = () => h.life().cat, mates = () => h.mates(), garden = () => h.garden(), today = () => `${me.id} ${day()}`, been = () => over === today() || kept(KEY) === today();
    const bears = () => (garden() && garden().bears) || null;

    // ---------- shall it go? ----------
    function may() {
      const c = cat(), m = mates().mine, w = h.walks(); if (!room || room.kind !== 'garden' || !me.id || !on(settings) || !c || !c.mine || !c.out || !m || !mates().errand || been() || tries >= TRIES || now() < wait) return false;
      if (inside < (D.walks(settings) && !(c.today.walks > 0) ? LATER : EARLY) || (w && w.state) || mates().task || (garden().village && !garden().lot)) return false;
      if (F.left < 1 || !F.ripe().length) return false;
      return me2.still > 1.5 && !me2.art && !me2.petting && !me2.busy && !me2.hop && dist(m, me2) < 3 && h.quiet() && !h.anyOpen() && !document.hidden && !document.querySelector('.modal-overlay.open');
    }
    const length = path => path.reduce((s, p, i) => s + (i ? dist(p, path[i - 1]) : 0), 0);
    const way = (m, to) => { const r = world.route(m.x, m.z, to.x, to.z), end = r[r.length - 1]; return end && dist(end, to) < 0.4 ? dist(m, r[0]) + length(r) : Infinity; };
    // The nearest of mine in here that bears something, and where to stand before it.
    function nearest(m) {
      const G = H.gardenPlan, l = garden().plants.filter(p => p.mine && (F.of(p.id) || { n: 0 }).n > 0).map(p => ({ p, q: (G.at ? G.at(p) : G.plot(p.plot)) })).filter(k => k.q).sort((a, b) => dist(a.q, me2) - dist(b.q, me2)).slice(0, 4);
      for (const { p, q } of l) {
        const r = Math.max(0.14, G.ROOM[q.size].block) + 0.32, by = heading(q.x, q.z, m.x, m.z);
        for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const f = forward(by + a), s = { x: q.x + f.x * r, z: q.z + f.z * r }; if (mates().stands(s.x, s.z) && way(m, s) < FAR) return { id: p.id, q, stand: s, size: q.size }; }
      }
      return null;
    }
    // What is ripe is elsewhere: it slips away to where I do not see it, and is back in a moment.
    function aside(m) {
      let best = null, least = Infinity;
      for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 4 + (i % 6) * 0.9, q = { x: me2.x + Math.sin(a) * r, z: me2.z + Math.cos(a) * r }; if (!mates().stands(q.x, q.z) || world.doors.some(d => dist(d, q) < 1)) continue; const bad = mates().unseen(q) ? r * 0.3 : 30 - r; if (bad < least && way(m, q) < FAR) { least = bad; best = q; } }
      return best;
    }
    function go() {
      const m = mates().mine, to = nearest(m), hide = to ? null : aside(m); if (!to && !hide) { wait = now() + 20; return; } if (mates().take && !mates().take('fetch')) return;
      const t = trip = { by: me.id, plant: to ? to.id : F.ripe()[0], at: to && to.q, answer: null, asked: 0, since: 0, out: true, tries: 0, lay: 0 }, still = () => trip === t;
      const tall = to && to.size !== 'flower' && cat().tricks.includes('stand'), eye = () => ({ x: to.q.x, y: tall ? 0.7 : 0.25, z: to.q.z });
      const ok = mates().errand([
        { go: to ? to.stand : hide, pace: to ? 2 : 2.6 }, ...(to ? [{ turn: () => heading(m.x, m.z, to.q.x, to.q.z) }, { play: tall ? 'stand' : 'paw', at: eye }] : []),
        { run: () => { if (still()) waits(t, m, to && eye); } },
        { run: () => { if (still() && t.answer && t.answer.ok) { t.out = false; m.body.carry(`fruit${Math.min(3, t.answer.sum)}`); } } }, ...home(t, m),
      ]);
      if (!ok) { ends(t); wait = now() + 3; }
    }
    function ends(t) { if (trip === t) { trip = null; if (mates().take) mates().free('fetch'); } t.gone = true; }
    // Asked once it is there, and not while I have a card or the map before me: what hangs there would no longer be so.
    function waits(t, m, eye) {
      t.since = t.since || now(); if (!t.asked && !h.anyOpen()) ask(t);
      if ((t.asked && t.answer) || now() - t.since > PATIENT) return; m.steps.unshift({ rest: 'stand', for: 0.3, look: eye || undefined });
    }
    async function ask(t) {
      t.asked = now(); tries++; const b = bears(); if (b) b.hold(); let r = { ok: false, reason: 'error' }; try { r = await F.fetched(t.plant); } catch (e) { console.error('cat fruits error:', e); }
      if (t.by !== me.id) { if (b) b.let(); return; } t.answer = r;
      if (r.ok || r.reason === 'done') { over = today(); keep(KEY, over); } else if (r.reason === 'error') wait = now() + AGAIN; else if (!['none', 'many', 'grey'].includes(r.reason)) over = today();
      if (garden().restock) garden().restock(); if (!r.ok) { if (b) b.let(); return; }
      if (trip !== t || t.gone) tell(t);          // (it is back already, or we are somewhere else)
    }
    // Back to me, wherever I have gone meanwhile.
    function home(t, m) {
      const near = () => { if (trip !== t || dist(m, me2) < 1.7 || t.tries++ > 5) return; m.steps.unshift({ go: () => mates().beside(0.7), pace: 2.8 }); };
      return [{ go: () => mates().beside(0.7), pace: 1.9 }, { run: near }, { turn: () => heading(m.x, m.z, me2.x, me2.z) }, { run: () => { if (trip === t) lay(t, m); } }];
    }
    function lay(t, m) {
      if (t.out) { ends(t); m.steps.push({ rest: 'sit', for: 2 }); if (t.answer) tell(t); else if (!t.asked) wait = now() + 30; return; }          // (an answer that came too late for its mouth)
      const eye = () => ({ x: me2.x, y: 0.62, z: me2.z }); m.body.carry(null); m.body.brings = `fruit${Math.min(3, t.answer.sum)}`;
      m.steps.push({ play: 'bring', at: eye, on: () => { t.lay = now() + LAID; if (me2.doll && !me2.walking && !me2.petting && !me2.eat && !me2.busy) { me2.watch = m; me2.looking = 4; me2.doll.lookAt(m.x, m.z); } } }, { rest: 'sit', for: 2, look: eye });
    }
    // They are mine since the answer came; now I get to know of it.
    function tell(t, m = null) {
      ends(t); if (t.said || !t.answer || !t.answer.ok) return; t.said = true; const b = bears();
      if (b && !(room && room.kind === 'garden')) b.let(); else if (b) { const f = m && forward(m.yaw); b.fly(t.answer.sum, b.from(m ? { x: m.x + f.x * 0.33, y: 0.05, z: m.z + f.z * 0.33 } : null)); }
      news = { by: t.by, sum: t.answer.sum };
    }
    function speak() {
      if (news.by !== me.id) { news = null; return; } if (h.anyOpen() || !h.quiet()) return; const { sum } = news, first = told !== me.id && kept(TOLD) !== me.id; news = null; told = me.id; keep(TOLD, me.id);
      say(tr((first ? 'catFruitsFirst' : 'catFruits') + (sum === 1 ? 'One' : 'Some'), { name: h.life().called, n: sum }), first ? 8 : 5);
    }

    return {
      get busy() { return !!trip; }, get trip() { return trip; }, soon() { inside = 1e3; wait = 0; },
      enter(next) { room = next; inside = 0; look = 0; },
      leave() { const t = trip; room = null; if (t) { ends(t); if (t.answer) tell(t); } },
      update(dt) {
        inside += dt; if (news) speak(); const t = trip;
        if (t) {
          const m = mates().mine, busy = m && m.doing === 'errand' && (m.steps.length > 0 || t.lay);
          if (t.lay && now() > t.lay) { if (m && m.body) m.body.brings = 'none'; tell(t, m); }
          else if (!busy) {            // called, picked up, sent home, or in a place it did not get out of: what it has fetched is mine all the same
            if (m && m.body) m.body.brings = null; if (t.answer) tell(t); else { ends(t); if (!t.asked) wait = now() + 30; }
          }
          return;
        }
        if ((look -= dt) > 0) return; look = 0.5; if (may()) go();
      },
    };
  }
  H.catFruits = { on, create };
})(window.Hall);
