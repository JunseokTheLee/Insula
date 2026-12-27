// Hall.trail — the way somebody has walked, told afterwards and played back
// (2026-12-24). Needs hall-core.js. Used by js/hall-net.js, on both sides.
//
// WHY. Whoever steers with a joystick turns all the time, and where they will
// go cannot be guessed. Guessing wrong and being corrected is what made dolls
// jump. So nobody guesses: the sender collects the way for a moment and then
// tells it as it was, with the times (fit), and the others play it back that
// moment later (player). A doll is never drawn where its visitor did not
// go. When messages are short the picture gets later, not wrong.
//
// THE AGREEMENT between the two sides: as long as you hear nothing I go
// straight on, or stand. A walk to a place of one's own choice is known
// beforehand and told at once, bends and all: that one is played back without
// any delay.
//
//   H.trail.fit(points) -> points        the fewest of [{ t, x, z }, …] (at most KNOTS) that still say
//                                        the same to within a few centimetres at every moment
//   H.trail.player({ settle, guess })    one visitor, as I see them. settle: world.settle; guess: ms
//                                        somebody is taken to go straight on without another word
//     .tell(state, t) -> bool            what I have just heard, t: my clock. state: { x, z, vx, vz, path,
//                                        ms, trail, lag }  ms: when that was, by their clock; trail:
//                                        [{ ago, x, z }, …] the way there, ago: ms before `ms`; lag: how
//                                        long they collect. False when it came without `ms` (an older
//                                        page, or somebody else's word for it): then nothing is played
//     .at(t) -> { x, z, vx, vz, last, wait }   where they are to be drawn now. last: this is as far as what
//                                        was told, so that sitting down and the like may be shown;
//                                        wait: ms until something changes, 0 when nothing will
//     .on                                there is something to play
//     .late(ms, t)                       how much longer than their quickest message one was on its way that they sent at
//                                        `ms` by their clock and I got at t by mine, or null while I know too little
"use strict";
(function (H) {
  H.trail = { fit, player, KNOTS: 20 };
  const NEAR = 0.07;             // metres: what a point may be off by when it is left out
  const SPARE = [35, 500];       // ms added for a line on which messages arrive unevenly: least, most

  function fit(points) {
    for (let near = NEAR; ; near *= 1.6) {
      const keep = new Set([0, points.length - 1]), todo = [[0, points.length - 1]];
      while (todo.length) {
        const [i, j] = todo.pop(), a = points[i], b = points[j]; let worst = near, at = -1;
        for (let k = i + 1; k < j; k++) {
          const c = points[k], u = (c.t - a.t) / (b.t - a.t || 1), off = Math.hypot(a.x + (b.x - a.x) * u - c.x, a.z + (b.z - a.z) * u - c.z);
          if (off > worst) { worst = off; at = k; }
        }
        if (at > 0) { keep.add(at); todo.push([i, at], [at, j]); }
      }
      if (keep.size <= H.trail.KNOTS) return [...keep].sort((a, b) => a - b).map(i => points[i]);
    }
  }

  function player({ settle, guess }) {
    let line = null, tail = null, told = 0;           // [{ t, x, z }, …] by their clock; how it goes on after that; when they said it
    let off = null, uneven = 0;                       // my clock minus theirs, for the quickest message; how much longer others take
    let want = 0, delay = 0, hand = 0, seenAt = 0;    // ms behind: wanted, now; which moment of theirs is shown, and when I last looked
    let going = false;

    function tell(s, t) {
      if (s.ms == null) { line = null; return false; }
      const v = s.seat ? 0 : Math.hypot(s.vx, s.vz), moves = v > 0.06, late = t - s.ms, isNew = !line;
      off = off == null ? late : Math.min(off + 0.5, late); uneven = Math.max(uneven * 0.9, late - off);
      // Until the first of these moments it was as agreed: standing, or straight on.
      const first = s.trail.length ? s.ms - s.trail[0].ago : s.ms, before = line ? line.filter(p => p.t < first - 1).slice(-40) : [], end = before[before.length - 1];
      line = [...before, ...s.trail.map(p => ({ t: s.ms - p.ago, x: p.x, z: p.z })), { t: s.ms, x: s.x, z: s.z }]; told = s.ms;
      if (s.path && moves) { let a = s, at = s.ms; for (const b of s.path) { at += Math.hypot(b.x - a.x, b.z - a.z) / v * 1000; line.push({ t: at, x: b.x, z: b.z }); a = b; } }
      tail = s.path || !moves ? null : { vx: s.vx, vz: s.vz };
      want = s.path ? 0 : s.lag + H.util.clamp(uneven + 15, ...SPARE);
      // Who stands may be shown at any other moment of standing, so the wait
      // can begin there. Who walks may not jump: at() makes up for it slowly.
      if (isNew) { delay = want; hand = t - off - want; if (!s.trail.length) hand = Math.max(hand, s.ms - 1); }
      else if (!going) { hand = Math.min(hand, Math.max(end ? end.t : -Infinity, Math.min(first, t - off - want))); delay = t - off - hand; }
      seenAt = t; return true;
    }

    function at(t) {
      const d = t - seenAt; seenAt = t;
      // Later than need be: played a little faster than they walked.
      const hurry = delay - want > 2500 ? 0.45 : 0.18;
      if (going || delay < want) delay += H.util.clamp(want - delay, -hurry * d, 0.3 * d);
      hand = Math.max(hand, t - off - delay);
      let i = line.length - 1; while (i > 0 && line[i].t > hand) i--;
      // …and where they only stood about for a while, that is left out: nobody will know.
      while (line[i + 1] && delay > want && Math.hypot(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z) < 0.03) {
        const by = Math.min(delay - want, line[i + 1].t - hand); hand += by; delay -= by;
        if (hand >= line[i + 1].t - 0.5) i++; else break;
      }
      const a = line[i], b = line[i + 1]; let x = a.x, z = a.z, vx = 0, vz = 0, wait = 0;
      if (!b && !tail) delay = Math.min(delay, Math.max(want, t - off - hand));
      if (b) {
        const ms = b.t - a.t || 1, u = H.util.clamp((hand - a.t) / ms, 0, 1), rate = want < delay - 5 ? 1 + hurry : want > delay + 5 ? 0.7 : 1;
        vx = (b.x - a.x) / ms * 1000; vz = (b.z - a.z) / ms * 1000; x += (b.x - a.x) * u; z += (b.z - a.z) * u;
        if (Math.hypot(vx, vz) < 0.1) vx = vz = 0;
        vx *= rate; vz *= rate; wait = Math.max(1, (b.t - hand) / rate);
      } else if (tail && hand - a.t < guess) {
        // Straight on, as agreed; along a wall where there is one, as they do themselves.
        const ms = hand - a.t, n = Math.min(120, Math.ceil(ms / 50)), h = ms / 1000 / (n || 1); vx = tail.vx; vz = tail.vz;
        for (let j = 0; j < n; j++) { const p = settle(x + vx * h, z + vz * h); x = p.x; z = p.z; }
        wait = Math.max(1, Math.min(2000, guess - ms));
      }
      going = !!(vx || vz); if (going && Math.abs(want - delay) > 5) wait = Math.min(wait, 150);
      return { x, z, vx, vz, last: !b || hand >= told, wait: wait && H.util.clamp(wait + 2, 4, 2500) };
    }
    const late = (ms, t) => (off == null ? null : Math.max(0, t - ms - off));
    return { tell, at, late, get on() { return !!line; } };
  }
})(window.Hall);
