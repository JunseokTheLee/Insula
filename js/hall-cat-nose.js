// Hall.catNose — a cat of one's own scents the little parcels a snack lets one find (js/hall-treasure.js) and goes ahead to them
// (2026-12-27, by the user's wish). It is what comes of having looked after it well: only a cat that knows NOSE.from tricks does it.
// Needs i18n, common.js, hall-core.js, hall-cat-plan.js (NOSE), hall-cat-body.js ('sniff'), hall-cat-mate.js. Made and used by js/hall.js only.
//
//   Hall.catNose.can(cat, settings) -> bool      this cat has learnt it (its card says so, js/hall-cat-life.js)
//   Hall.catNose.create(h) -> nose               h: js/hall-cat-plan.js, THE SCREENS, and treasure()
//     nose.enter(room) · nose.leave() · nose.update(dt)
//     nose.state     for trying it out (window.__hall.nose) · ?mock&nonose: the option is off
//
// HOW IT GOES. A parcel lies there, only I can see it, and nobody tells me. A moment later, once I stand still (before a
// picture: once I have looked at it for a while), my cat puts its nose to the floor, looks up, goes a few steps ahead, sits down, looks round to me and miaows.
// The camera turns after it, unless I have just turned it myself or stand before a picture: on a phone it would be out of sight at once.
// When I come after it, it goes on. It knows the way as far as NOSE.short metres before the parcel; from NOSE.sure tricks on it goes
// right up to it and sits down beside it. The parcel is opened as ever, by my going there, never by the cat.
// When I go another way, or do not come, it is beside me again without a word, and shows me the same parcel once more at most.
//
// WHO COMES FIRST. A walk (js/hall-cat-walk.js), then this, then what it fetches: mates.take('nose'), mates.task. It never begins while
// the cat or I are in the middle of something: a trick, a stroke, a treat, on a bench, a photograph, a card, furnishing, a door.
//
// NEVER: an arrow, how many are left, that one has been missed, a button. Nothing of it is sent or asked for: the parcel is mine
// alone, and on other people's screens my cat walks beside me as ever.
"use strict";
(function (H) {
  const FIRST = [1.6, 3], AGAIN = 24, SOON = 5;       // s from when it lies there until it is scented; until it is shown once more; after something came between
  const TIMES = 2, TRIES = 6;                          // so often one parcel is shown when I do not come; so often it begins at all
  const SCENT = 16;                                    // m from which it is scented: I may have gone far from it meanwhile
  const ASTRAY = 3;                                    // m further from it than I have already been: another way
  const SITS = 18;                                     // s it waits where it has led me
  const TOLD = 'weavo.cat.nose';                       // whose cats this browser has told of it
  const P = H.catPlan, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const can = (cat, settings) => !!(P && P.NOSE && cat && cat.mine && settings.catNose !== false && H.treasure && H.powers && H.powers.on() && (cat.tricks || []).length >= P.NOSE.from);
  H.catNose = { can, create };

  function create(h) {
    const { world, actors, settings, say } = h, me = actors.me, { heading, forward, turnTo } = H.util;
    const cat = () => { const l = h.life(); return (l && l.cat) || null; }, mine = () => h.mates().mine || null;
    let room = null, hunt = null, tick = 0;            // hunt: { x, z, t, next, stage: 'wait' | 'sniff' | 'lead', times, tries, best, there, called }

    // Neither of us is in the middle of something.
    // (What the snack itself makes me do, a hiccup or a skip, stops nobody who is on the way already.)
    const free = (going = false) => {
      const m = mine(), l = h.life(); return !!m && h.quiet() && !h.anyOpen() && !document.hidden && !document.querySelector('.modal-overlay.open') && !h.arranging() && !h.garden().holding && !l.chosen && !l.waiting
        && !me.seat && !me.hop && !me.petting && !me.eat && (!me.busy || (going && !/^(water|flower|pet)$/.test(me.busy.name))) && !m.nest && !m.meal && !m.pet && !m.bye;
    };
    const parcel = () => { const t = h.treasure(), q = t && t.here; return room && room.kind !== 'atelier' && q && mine() && H.powers.has('treasure') && can(cat(), settings) ? q : null; };

    // ---------- where to ----------
    // Metres to it on foot, and where along that way it is `short` of it.
    function way(short) {
      const pts = world.route(me.x, me.z, hunt.x, hunt.z); let from = me, d = 0, stop = null, on = null;
      for (const p of pts) {
        const l = dist(p, from), n = Math.max(1, Math.ceil(l / 0.25));
        for (let i = 1; i <= n && !stop; i++) { const q = { x: from.x + (p.x - from.x) * i / n, z: from.z + (p.z - from.z) * i / n }; if (dist(q, hunt) <= short) stop = q; }
        if (!on && d + l >= 3) { const k = (3 - d) / (l || 1); on = { x: from.x + (p.x - from.x) * k, z: from.z + (p.z - from.z) * k }; } d += l; from = p;
      }
      return { d, stop, on: on || hunt };
    }
    // Round to where it goes, a little past it, so that my doll does not cover it. `least`: radians it may be off already;
    // `clear`: not so little that my doll covers it. false: not yet, I am still walking.
    function show(q, least, clear = false) {
      if (!(me.still > 0.3)) return false; if (me.art || !(world.hand > 1.5)) return true; const c = world.camera.position, now = heading(c.x, c.z, me.x, me.z), to = heading(me.x, me.z, q.x, q.z), off = turnTo(to, now); const d = Math.max(0.1, dist(q, me)), side = off < 0 ? -1 : 1, need = 0.6 * (1 + d / Math.max(1.5, dist(c, me)));      // (the farther behind my doll, the more of it is covered)
      if (Math.abs(off) < least && !(clear && Math.abs(off) < Math.asin(Math.min(0.5, (need - 0.12) / d)))) return true; world.turnTo(to - side * Math.asin(Math.min(0.6, need / d)), true); return true;
    }
    // Beside it, not between it and me.
    function beside() {
      const to = heading(hunt.x, hunt.z, me.x, me.z); let best = null, least = Infinity;
      for (const a of [1.7, -1.7, 2.3, -2.3, 1.2, -1.2, Math.PI]) for (const r of [0.5, 0.7]) { const f = forward(to + a), q = { x: hunt.x + f.x * r, z: hunt.z + f.z * r }, s = world.settle(q.x, q.z, 0.2), off = dist(s, q) * 5 + Math.abs(Math.abs(a) - 1.7) + r * 0.2; if (off < least) { least = off; best = s; } }
      return best;
    }

    // ---------- the hunt ----------
    const mates = () => h.mates(), voice = name => { const m = mine(); if (m && m.body.onSound) m.body.onSound(name); };
    // Beside me again. What a walk has begun meanwhile is left alone.
    function rest(wait, counts = false) {
      if (mates().task === 'nose' && hunt.stage === 'lead') mates().lead(null); mates().free('nose');
      if (counts) hunt.times++; hunt.stage = 'wait'; hunt.t = 0; hunt.next = wait;
    }
    function begin() {
      const m = mine(); if (hunt.times >= TIMES || hunt.tries >= TRIES || !free() || m.steps.length || m.body.busy || m.path || me.walking || me.path || me.still < (me.art ? 7 : 0.4) || dist(m, me) > 2.6 || dist(me, hunt) > SCENT) return;
      if (!mates().take('nose')) return; if (!mates().sniff(hunt)) { mates().free('nose'); return; } hunt.stage = 'sniff'; hunt.tries++;
    }
    function lead() {
      const sure = cat().tricks.length >= P.NOSE.sure, w = way(P.NOSE.short), to = sure ? beside() : w.stop;
      hunt.best = w.d; hunt.there = hunt.called = hunt.stopped = false; hunt.stage = 'lead'; tick = 0;
      // Near enough already for one that does not know exactly: it only looks about, and so do I.
      if (!sure && (!to || dist(to, me) < 1.1)) { mates().mood('curious'); voice('meow'); rest(AGAIN, true); return; }
      mates().lead({ ...to, firm: sure }); show(w.on, 0.35);
    }
    function follow(dt) {
      const m = mine(), l = m.leads; if (!l) { rest(AGAIN / 2, true); return; }          // (called back to me meanwhile)
      if (l.astray) { rest(AGAIN, true); return; }
      // Wherever it has stopped, I see it.
      if (!(l.waits > 0.2) || m.path) hunt.stopped = false; else if (!hunt.stopped) hunt.stopped = show(m, 0.66, true);
      if (!hunt.called && m.doing === 'wait' && l.waits > 1.1) { hunt.called = true; voice('meow'); }
      if (l.there && m.doing === 'there' && l.waits > 1 && !hunt.there) { hunt.there = 0.001; mates().mood(cat().tricks.length >= P.NOSE.sure ? 'proud' : 'curious'); voice('meow'); }
      if (hunt.there && (hunt.there += dt) > SITS) { rest(AGAIN, true); return; }
      if ((tick += dt) < 0.5) return; tick = 0; const d = way(0).d; if (d < hunt.best) hunt.best = d; else if (d > hunt.best + ASTRAY) rest(AGAIN, true);
    }

    // ---------- it has learnt it ----------
    let since = 0; const told = () => { try { const l = JSON.parse(localStorage.getItem(TOLD)); return Array.isArray(l) ? l : []; } catch (e) { return []; } }; let knows = null; const who = () => (h.member() && actors.selfId) || null;
    function news(dt) {
      if (!who() || knows === who() || !can(cat(), settings)) return; if (!h.quiet() || h.anyOpen() || h.arranging() || document.hidden || h.life().waiting) { since = 0; return; }
      if ((since += dt) < 6) return; knows = who(); const l = told(); if (l.includes(knows)) return;
      try { localStorage.setItem(TOLD, JSON.stringify([...l, knows].slice(-20))); } catch (e) { /* private mode: once a visit */ }
      say(tr('catNoseNow', { name: h.life().called }), 7); voice('trill');
    }

    return {
      enter(to) { room = to; hunt = null; since = 0; }, leave() { if (hunt && hunt.stage !== 'wait') rest(0); room = null; hunt = null; },
      update(dt) {
        if (settings.catNose === false || !room) return; news(dt); const q = parcel();
        if (hunt && (!q || q.open || dist(q, hunt) > 0.1)) {
          // It is open: whoever has led me there is glad with me.
          const glad = !!q && q.open && hunt.stage === 'lead' && mine() && mates().task === 'nose' && dist(me, hunt) < 1.4; if (hunt.stage !== 'wait') rest(0); hunt = null; if (glad) { mates().mood('glad'); voice('trill'); }
        }
        if (!q || q.open) return; if (!hunt) hunt = { x: q.x, z: q.z, t: 0, next: FIRST[0] + Math.random() * (FIRST[1] - FIRST[0]), stage: 'wait', times: 0, tries: 0, best: 0, there: false, called: false, stopped: false };
        if (hunt.stage === 'wait') { hunt.t += dt; if (hunt.t > hunt.next) begin(); return; }
        if (mates().task !== 'nose') { mates().free('nose'); hunt.stage = 'wait'; hunt.t = 0; hunt.next = AGAIN / 2; return; }
        if (!free(true)) { rest(SOON); return; }
        if (hunt.stage === 'sniff') { const m = mine(); if (m.steps.length || m.body.busy) return; if (me.walking || dist(m, me) > 2.6) rest(SOON); else lead(); return; }      // (I have walked off meanwhile)
        follow(dt);
      },
      get state() { const m = mine(); return hunt && { ...hunt, task: mates().task, doing: m && m.doing, d: m && dist(m, hunt), mine: dist(me, hunt), apart: m && dist(m, me) }; },
    };
  }
})(window.Hall = window.Hall || {});
