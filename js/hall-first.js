// Hall.first — the first steps of somebody new (2026-12-31): a guest who has come in for the first time and touches nothing sees
// their doll stroll to the nearest picture by itself, stand there and take on its colours; then to another, three in all.
// Needs i18n, hall-core.js. Used by js/hall.js only. Draws nothing: the one line it says is the page's own (.hall-hint; css/hall.css, .leading).
//
// Hall.first.create({ … what hall.js lends it }) -> first
//   first.update(dt)      every frame in which the hall is drawn
//   first.led(work)       the picture I stand before is one I was brought to, and have not walked away from since. The colours
//                         of such a one are no reason to be asked to sign in (js/hall.js, dyed)
//   first.on              my doll is on its way by itself, or stands before a picture it has gone to by itself
//
// What it borrows: { world, actors, settings, stage, reduced, say } and
//   sure() it is known who I am · guest() · blank() nothing is known of me yet · errand() I have come for something in particular
//   busy() between rooms, not open yet, the page is hidden · over() something lies over the hall · room() the one I am in
//   fresh(art) it has colours for me · soaking() 0..1 how far they are · most() no more pictures than that · toArt(art) what a tap on it would have done · stop() nowhere any more
//   story() the card of the first minute is up (js/hall-guide.js) · learning() I have chosen to be shown around: then this is not needed
//   waits() → bool, if there is one: the card needs the camera just now. Without it nothing is done as long as story()
//
// WHO: a guest of whom nothing is known, who has come without an errand, once in this browser (localStorage, nothing is asked
// of the database). WHEN: four seconds after the doors have opened, eight while a card is there to be read, counted anew
// whenever something on the page is pressed. A step of their own, or a hand on the picture, and it never begins.
//
// THE FIRST TOUCH ENDS IT, for good: a press, a key, the wheel. It is heard before anything else hears it, so the doll has
// stopped when the press itself is acted on, and what was pressed is where it goes. Leaving the tab ends it as well.
//
// SOMEBODY WHO WANTS LESS MOTION is told that line, and nothing moves.
//
// WHERE TO: the nearest picture by the way one has to walk, before the middle of which nobody stands and no cat lies; and never
// past a door so close that one would walk through it. When there is none just now it looks again a second later.
// To the others in the room it is a walk like any other, told once (js/hall-net.js), only slower.
"use strict";
(function (H) {
  H.first = { create };
  const NOTE = 'weavo.hall.first';
  const IDLE = 4, READING = 8, REST = 4.2, LOOK = 12, AGAIN = 1;       // seconds: before it begins, the same with a card up, before a picture once its colours are in, at most there, until it looks again
  const PICTURES = 3, PACE = 0.72;                                    // PACE: of H.WALK; a tap makes one walk at 1.1
  const STEPS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  function create(h) {
    const { world, actors, settings, stage } = h, me = actors.me, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const idle = H.isLocal && new URLSearchParams(location.search).has('idle') ? 1.6 : 0;       // for tests
    // phase: '' not begun · 'go' on the way to `art` · 'look' before it · 'over'
    let phase = settings.hallFirstSteps === false || seen() ? 'over' : '', may = null, room = null, art = null, brought = null, clock = 0, rest = 0, told = false, parted = null; const been = new Set();
    function seen() { try { return !!localStorage.getItem(NOTE); } catch (e) { return false; } }
    function remember() { try { localStorage.setItem(NOTE, '1'); } catch (e) { /* private mode: for this visit */ } }

    // ---------- the first touch ----------
    const TOUCH = ['pointerdown', 'pointerup', 'keydown', 'wheel'], own = e => e.target === document.getElementById('hallCanvas') || !!(e.target.closest && e.target.closest('#hallStick'));
    function touched(e) {
      if (phase) { end(); return; }
      if (e.type === 'pointerup') { clock = 0; return; }        // (a walk soon after a press would be counted as theirs, js/hall-steps.js)
      if (e.type === 'wheel' || (e.type === 'keydown' ? STEPS.has(e.code) && !(e.target.closest && e.target.closest('button,a,input')) : own(e))) end(); else clock = 0;       // (a button, a card: they are reading)
    }
    const left = () => { if (document.hidden && phase) end(); };
    function end() {
      if (phase === 'over') return; const going = phase === 'go' && !!me.path; phase = 'over'; art = null; stage.classList.remove('leading');
      for (const t of TOUCH) removeEventListener(t, touched, true); document.removeEventListener('visibilitychange', left); if (!going) return;
      // The camera stands still as well: what a finger comes down on is what it lets go of.
      const c = world.camera.position; h.stop(); world.turnTo(H.util.heading(c.x, c.z, me.x, me.z), true);
    }
    if (phase !== 'over') { for (const t of TOUCH) addEventListener(t, touched, { capture: true, passive: true }); document.addEventListener('visibilitychange', left); }

    // ---------- where to ----------
    // The way there leads into a door, or against somebody who stands about.
    function clear(path) {
      const still = [...[...actors.peers.values()].filter(p => !p.walking && !p.seat), ...(world.cats || []).filter(c => c.y < 0.1 && !['walk', 'hop'].includes(c.state)), ...(world.folk || [])];
      let a = { x: me.x, z: me.z };
      for (const b of path) {
        const d = far(a, b), n = Math.max(1, Math.ceil(d / 0.2));
        for (let i = 1; i <= n; i++) {
          const q = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n };
          if (world.doors.some(o => far(o, q) < (o.reach || 0.95) + 0.3 && far(o, q) < far(o, me) - 0.02) || still.some(o => far(o, q) < 0.5 && far(o, q) < far(o, me) - 0.02)) return false;
        }
        a = b;
      }
      return true;
    }
    // → an art, false: none just now, or null: there is no other one
    function nearest() {
      const rest = world.arts.filter(a => !been.has(a) && a !== me.art && a.stand && h.fresh(a)), found = [];
      for (const a of rest.sort((a, b) => far(a.stand, me) - far(b.stand, me)).slice(0, 10)) {
        const s = actors.spotFor(a); if (!s || far(s, a.stand) > 0.1 || (world.cats || []).some(c => far(c, s) < 0.9) || (world.folk || []).some(k => far(k, s) < 0.9)) continue;
        const path = world.route(me.x, me.z, s.x, s.z) || [], last = path[path.length - 1]; if (!last || far(last, s) > 0.2 || !clear(path)) continue;
        found.push({ a, d: path.reduce((n, q, i) => n + far(q, i ? path[i - 1] : me), 0) });
      }
      return found.length ? found.reduce((b, k) => (k.d < b.d ? k : b)).a : rest.length ? false : null;
    }
    function set(next) { phase = next; clock = rest = 0; }
    function next() {
      const a = been.size < Math.min(PICTURES, h.most()) ? nearest() : null; if (a === false) return;
      if (!a) { if (phase) end(); return; }
      if (!phase) { remember(); stage.classList.add('leading'); if (H.steps && H.steps.reached) H.steps.reached('auto'); }
      been.add(a); art = brought = a; h.toArt(a); if (me.path) me.path.pace = PACE; set('go');
    }

    // ---------- every frame ----------
    const holds = () => (h.waits ? !!h.waits() : h.story());
    function update(dt) {
      if (brought && phase !== 'go' && me.art !== brought) { parted = { id: brought.work.id, till: performance.now() + 1800 }; brought = null; }       // (its colours may still be on their way to me)
      if (phase === 'over') return;
      if (h.learning() || (room && h.room() !== room)) { end(); return; }
      if (h.busy() || h.over()) { if (!phase) clock = 0; return; }
      if (may == null) { if (!h.sure()) return; room = h.room(); may = h.guest() && h.blank() && !h.errand() && room.id === 'main'; if (!may) { end(); return; } }        // (looked at once: the first colours make them somebody)
      if (!h.guest()) { end(); return; }
      clock += dt;
      if (!phase) {
        if (!h.waits && h.story()) clock = 0;
        if (me.steered || me.seat || (me.path && !me.path.aside)) { end(); return; }        // (aside: only out of a cat's way)
        if (clock < (idle || (h.story() ? READING : IDLE)) || holds()) return;
        if (h.reduced) { if (h.story()) { clock = 0; return; } remember(); h.say(tr('hallFirstSteps'), 7); end(); return; }        // (a card hides the line)
        clock -= AGAIN; next(); return;        // (nowhere to go just now: again a second later)
      }
      if (phase === 'go') { if (me.path) return; if (me.art === art) set('look'); else if (clock > 0.5) { rest = REST; phase = 'look'; } return; }
      // Its colours are on their way until it has none left for me. The line comes once they have arrived, and is about them.
      const soaked = !h.fresh(art) && !h.soaking(); if (soaked || clock > LOOK) rest += dt;
      if (soaked && !told && rest > 0.9) { told = true; h.say(tr('hallFirstSteps'), 7); }
      const need = REST + (been.size === 1 ? 2 : 0); if (rest < need || holds()) return;       // (the first time there is something to read)
      rest = need - AGAIN; next();
    }
    return {
      update, led: work => !!work && ((!!brought && brought.work.id === work.id) || (!!parted && parted.id === work.id && performance.now() < parted.till)),
      get on() { return phase === 'go' || phase === 'look'; }, get state() { return { phase, clock, rest, been: been.size, may, told }; },         // state: for tests
    };
  }
})(window.Hall);
