// Hall.pace — a telephone that cannot keep up gets a lighter hall, by itself
// (2026-12-27): fewer pixels first, then less of what is only there to be pretty.
// Nobody is told and there is no button for it. No dependencies but hall-core.js. Used by
// js/hall-world.js, which draws the frames and says how long each took.
//
// WHAT IS NEVER TOUCHED: pictures, people, cats, plants with their fruits and what paint has left round them, the
// pads, doors, parcels, everything one can press; and everything that must be the same for
// everybody: the plan of a room, where one can walk, what stands in the way. Photos and whatever else is drawn with
// a renderer that is lent are always as fine as ever (world.photo, js/hall-world.js). At level 0 every pixel is what
// it was before this file existed.
//
// LEVELS [most pixels for each of the page's own, thin, less]
//   thin   the sky is painted more simply: its painted clouds go by without melting and gathering, and the clouds that
//          change their shape are gone; boards and grass are read less finely where they are seen aslant
//   less   half of the tufts of grass, and of the wild flowers in the meadows; round the plants that are looked after about half of the grass and small
//          flowers as well (js/hall-garden-ring.js, meadow). The earth stays covered: that is only a colour of the ground
//   In that order because of what was measured (2026-12-27, 390 × 844, everything reckoned by a processor, so that it is
//   pixels that count): sky and sea take half of a frame in the garden and the village, the ground 14 %, the clouds up to
//   13 %, the grass 7 %; indoors the boards half. Petals, rain, butterflies, birds and the light of the lamps: 1 % or less
//   each, so they all stay.
//
// Hall.pace.create({ auto, store, now, force, most }) -> pace       auto: the site option hallAutoLight; false: only what there was before. store: like
//                            localStorage; now(): ms since 1970; most(): how many pixels this screen would get; force: this level and no other
//   pace.level, pace.pixels, pace.thin, pace.less
//   pace.frame(t, counts)    each time a picture is drawn. t: performance.now(); counts: the camera moves and nothing is being opened, so that every
//                            frame is wanted (a quiet hall is drawn at half pace on purpose). -> true: the level is another one now
//   pace.rest()              a room has been opened: what comes in the next seconds says nothing about the phone
// Hall.pace.sparse(mesh, least, stays) -> (less) => {}        of an InstancedMesh whose instances stand still, draw all (0) … that part of them (1); those with
//                            stays(i) always. In between a few more or fewer each time: nobody sees them go
// Hall.pace.LEVELS, .OLD
//
// HOW IT JUDGES. Frames are taken by the WINDOW; of each the slowest tenth is left out (something was loaded, somebody came
// in). Two windows one after the other slower than SLOW: a level down.
//   A phone that is saving its battery is held at 30 pictures a second, evenly, and would be at any level: with quality thrown away nothing
//   is won. From one that really needs 30 ms it cannot be told by its frames. So where they come that evenly two levels are tried, and
//   if they still come exactly so, that is taken back and that phone left alone.
//   Where two levels in a row have won nothing, it is not the drawing that is slow: back to where that began.
//   Below 22 pictures a second (CRAWL) none of that is asked, and one window is enough, as it always was: down to the last level.
// In one visit it goes down only, but for those two ways back, each of which happens once at most.
//
// WHAT IS KEPT, on this device only: { level, at, held }, so that the next visit begins there. After AGAIN days one level more is
// tried, or, if it had been held, whether it still is: a phone may have been hot that day, or busy, or the hall has become lighter. Where that level
// goes well the next visit tries one more at once, so that one bad day does not cost weeks.
"use strict";
(function (H) {
  const LEVELS = [[2, 0, 0], [1.5, 0, 0], [1.5, 1, 0], [1.2, 1, 1], [0.85, 1, 1]], OLD = [[2, 0, 0], [1.5, 0, 0], [1.15, 0, 0], [0.85, 0, 0]];
  const KEY = 'weavo.hall.pace', AGAIN = 7 * 86400000;
  const WINDOW = 40, LONG = 2500, SLOW = 28.5, CRAWL = 45, GAP = 400;       // frames, or ms if they are that slow; ms a frame: 35 a second, 22 a second, longer than any frame
  const EVEN = [30.5, 36.5];                                   // ms between two pictures of a phone held at 30 a second
  const WON = 0.06;                                            // a level that makes frames shorter by less than this has won nothing
  const OPEN = 3000, SETTLE = 1800;                            // ms that do not count after a room has been opened, after another level
  H.pace = { create, sparse, LEVELS, OLD };

  function create({ auto = true, store = null, now = Date.now, force = null, most = () => 9 } = {}) {
    const steps = auto ? LEVELS : OLD, last = steps.length - 1; let level = 0, held = 0, tried = false, done = false, climbs = false;            // held: 1 at 30 a second, 2 nothing helps
    let before = 0, went = false, from = 0, list = [], sum = 0, slow = 0, was = null, trial = null;
    const keep = (at = now()) => { if (!auto || force != null) return; try { if (store) store.setItem(KEY, JSON.stringify({ level, at, ...(held && { held }) })); } catch (e) { /* not kept, then */ } };
    if (force != null) level = Math.max(0, Math.min(last, Math.round(force) || 0));
    else if (auto) try {
      const k = store && JSON.parse(store.getItem(KEY));
      if (k && Number.isInteger(k.level) && k.level >= 0 && Number.isFinite(k.at)) {
        level = Math.min(last, k.level); held = k.held === 1 || k.held === 2 ? k.held : 0; const old = now() - k.at;
        if (old > AGAIN || old < -86400000) { if (held) held = 0; else if (level) { level--; climbs = level > 0; } keep(); }       // (or the clock has been put right)
        done = held === 2;
      }
    } catch (e) { level = 0; held = 0; }

    // As it was before 2026-12-27.
    let frames = 0, late = 0;
    function plain(ms, counts) {
      if (!counts || ms > GAP) return false; frames++; if (ms > CRAWL) late++; if (frames < 45) return false;
      const yes = late > frames / 2 && level < last; if (yes) level++; frames = late = 0; return yes;
    }

    // The next level down that changes anything on this screen, which may not have that many pixels to begin with.
    const what = l => [Math.min(steps[l][0], most()), steps[l][1], steps[l][2]].join();
    function down(t) { let to = level + 1; while (to < last && what(to) === what(level)) to++; return go(to, t); }
    function go(to, t) { level = to; climbs = false; list = []; sum = slow = 0; from = t + SETTLE; keep(); return true; }
    function judge(t) {
      list.sort((a, b) => a - b); const fair = list.slice(0, Math.round(list.length * 0.9)), m = fair.reduce((a, b) => a + b, 0) / fair.length;
      const mid = list[list.length >> 1], even = fair[Math.round(fair.length * 0.1)] >= EVEN[0] && fair[fair.length - 1] <= EVEN[1]; list = []; sum = 0;
      if (trial) { if (even && trial.more && level < last) { trial.more = false; return down(t); } const back = trial.level; trial = null; if (even) { held = 1; was = null; return go(back, t); } }
      if (mid > CRAWL) { slow = 0; was = null; return level < last && down(t); }
      if (m < SLOW) { slow = 0; if (climbs) { climbs = false; keep(now() - AGAIN - 1); } if (held === 1 && m < SLOW * 0.8) { held = 0; tried = true; keep(); } return false; }        // it is not held any more. (In this visit it is not tried again.)
      if (done || (even && (held || tried)) || ++slow < 2) return false;
      if (even) { slow = 0; if (level === last) return false; trial = { level, more: true }; return down(t); }
      // What has the way down brought until now?
      if (was && was.level < level && m > was.m * (1 - WON)) { if (++was.none >= 2) { const back = was.level; was = null; done = true; held = 2; return go(back, t); } }
      else was = { level, m, none: 0 };
      if (level === last) { slow = 0; return false; }
      return down(t);
    }
    return {
      get level() { return level; }, get pixels() { return steps[level][0]; }, get thin() { return steps[level][1]; }, get less() { return steps[level][2]; }, get held() { return held; },
      frame(t, counts) {
        const ms = t - before; before = t; if (force != null) return false; if (!auto) return plain(ms, counts);
        const both = counts && went; went = counts; if (!both || ms > GAP || t < from) return false;       // the first after a quiet moment still has its pace
        list.push(ms); sum += ms; return (list.length >= WINDOW || (sum > LONG && list.length >= 12)) && judge(t);
      },
      rest(t = performance.now()) { from = Math.max(from, t + OPEN); list = []; sum = slow = 0; was = null; },
    };
  }

  function sparse(mesh, least, stays = () => false) {
    const all = mesh.count, fixed = Array.from({ length: all }, (_, i) => !!stays(i)), n0 = fixed.filter(Boolean).length, few = Math.round(n0 + (all - n0) * least); let mixed = false;
    // Those that go first stand all over the meadow, not in one corner of it.
    function mix() {
      mixed = true; const r = H.util.rng(all + 7), order = Array.from({ length: all }, (_, i) => [fixed[i] ? -1 : r(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const at of [mesh.instanceMatrix, mesh.instanceColor]) if (at) { const n = at.itemSize, old = at.array.slice(); order.forEach(([, i], j) => { for (let k = 0; k < n; k++) at.array[j * n + k] = old[i * n + k]; }); at.needsUpdate = true; }
    }
    return less => { const n = less > 0 ? Math.round(all + (few - all) * Math.min(1, less)) : all; if (n === mesh.count) return; if (!mixed) mix(); mesh.count = n; };
  }
})(window.Hall = window.Hall || {});
