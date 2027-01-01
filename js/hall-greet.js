// Hall.greet — waving to somebody, and the names that are seen for a moment
// (2026-12-25). Needs i18n, common.js, hall-core.js, hall-data.js and Hall.ui
// (hall-viewer.js). Styles: css/hall.css (.hall-tag). Used by js/hall.js.
//
// NOBODY IS NAMED IN THE HALL unless they want to be (the site owner's
// decision, js/hall-net.js). There are two moments when a name is seen, for
// SECONDS, over the doll's head, and only on the screens of the two it is about:
//   both have waved     I press "wave", they answer within ANSWER: each sees both names
//   something is given  a snack eaten together, a present: whoever gets it sees who
//                       it is from. The giver sees their own name, so they know
// Whoever does not answer stays unknown, and nobody is told that they did not.
//
// No name is ever sent. A message says who waves to whom, by their ids; the
// name is read from the profiles, and not before it is to be shown.
//
//   const greet = Hall.greet.create({ stage, world, actors, sound, say, send, onMet })
//       say(text, seconds): the line of advice · send(act) → false when the line is down · onMet(id): both have waved
//   greet.pal(range, now)     whom I could wave to: an actor beside me, or null. Whoever has waved
//                             to me comes first. now: the one the button is up for already
//   greet.hailed(id)          they have waved to me and wait for an answer · greet.busy   somebody waits for an answer, or a name is up
//   greet.wave(id)            the button. → true when both have waved now
//   greet.heard(id, act, awake)   act { to, back } as it comes from Hall.net; awake: I can answer
//   greet.given(from, to, within)   something changes hands, null = me: shows the giver's name if it is for me or
//                             from me, for as long as we are no farther apart than that
//   greet.name(id)            Promise of a name, or ''
//   greet.update()            every frame, after the camera · greet.leave()  another room
"use strict";
(function (H) {
  const { clamp } = H.util;
  H.greet = { create };

  const SECONDS = 5;                // a name stays this long
  const ANSWER = 10000;             // ms in which a wave can be answered,
  const ON_WAY = 4000;              // …and what an answer may take to reach me. Two waves this close together have crossed: that is an answer, too
  const AGAIN = 60000;              // ms before I can wave to the same person again
  const DEAF = 45000;               // ms in which another wave from them is not passed on to me (a little less: the clocks may differ)
  const ENOUGH = 2;                 // so many waves left unanswered: they are not passed on any more, until I wave myself
  const NEAR = 3.4;                 // metres: farther apart than that the names are gone, and a wave is not meant for me
  const TAGS = 3;                   // mine, theirs, and one that is just fading away

  function create({ stage, world, actors, sound, say, send, onMet = null }) {
    const known = new Map();        // id → { mine, theirs, until, heardAt, left }: when I waved, when they did, …
    const names = new Map();        // id → Promise of a name
    const of = id => { let k = known.get(id); if (!k) known.set(id, k = { mine: -1e9, theirs: -1e9, until: 0, heardAt: -1e9, left: 0 }); return k; };
    const now = () => performance.now(), find = id => (id == null ? actors.me : actors.peers.get(id));
    const apart = p => Math.hypot(p.x - actors.me.x, p.z - actors.me.z);

    // ================= the names =================
    // Made with the page, so that no layer is added when one comes up.
    const spoken = H.ui.make('p', 'hallu-sr'); spoken.setAttribute('role', 'status');
    const tags = Array.from({ length: TAGS }, () => { const el = H.ui.make('div', 'hall-tag'); el.setAttribute('aria-hidden', 'true'); return { el, id: undefined, by: null, to: 0, w: 0, h: 0, lift: 0 }; });
    const before = stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels'); before.before(...tags.map(t => t.el), spoken);
    const lit = t => t.id !== undefined;

    function nameOf(id) {
      if (id == null) return Promise.resolve(H.data.myName());
      if (!names.has(id)) names.set(id, Promise.resolve(H.data.nameFor(id)).catch(() => '').then(n => { if (!n) names.delete(id); return n; }));
      return names.get(id);
    }
    // by: the other one of the two; when they are gone, or far away, so is the name.
    async function tag(id, by, within = NEAR) {
      const name = await nameOf(id), a = find(id); if (!name || !a || (by != null && !actors.peers.has(by))) return '';
      const t = tags.find(o => lit(o) && o.id === id) || tags.find(o => !lit(o)) || tags.reduce((x, o) => (o.to < x.to ? o : x));
      if (!lit(t) || t.id !== id) { t.lift = 0; t.fresh = true; }
      t.id = id; t.by = id == null ? by : id; t.within = within; t.to = now() + SECONDS * 1000; t.el.textContent = name; t.w = t.el.offsetWidth; t.h = t.el.offsetHeight;
      return name;
    }
    function drop(t) { t.id = undefined; t.el.classList.remove('on'); }
    const v = { x: 0, y: 0, z: 0 };
    function place() {
      if (!tags.some(lit)) return;
      const c = world.camera, w = stage.clientWidth, h = stage.clientHeight, up = tags.filter(lit).sort((a, b) => (a.id == null ? -1 : b.id == null ? 1 : a.id < b.id ? -1 : 1)), laid = [];
      for (const t of up) {
        const a = find(t.id), other = t.by != null ? actors.peers.get(t.by) : a;
        if (!a || !other || now() > t.to || (t.by != null && apart(other) > t.within)) { drop(t); continue; }
        // The top of whatever is on its head, on the screen.
        const M = c.matrixWorldInverse.elements, Q = c.projectionMatrix.elements, y0 = a.doll.height() + (a.seat ? a.seat.y - H.RIG.body.bottom : 0) + 0.10;
        const ax = a.headX ?? a.x, az = a.headZ ?? a.z;
        v.x = M[0] * ax + M[4] * y0 + M[8] * az + M[12]; v.y = M[1] * ax + M[5] * y0 + M[9] * az + M[13]; v.z = M[2] * ax + M[6] * y0 + M[10] * az + M[14];
        const seen = v.z < -0.3 && !a.hidden, k = seen ? 1 / -v.z : 0;
        // (Q[8], Q[9]: the picture is shifted while buttons are up below, js/hall-world.js, follow)
        const x = clamp((v.x * Q[0] * k - Q[8] + 1) / 2 * w, t.w / 2 + 10, Math.max(t.w / 2 + 10, w - t.w / 2 - 10));
        let y = clamp((1 - v.y * Q[5] * k + Q[9]) / 2 * h, t.h + 8, h - 8);
        // Two side by side: the second one gives way upwards, or down where there is no room above.
        const hit = laid.find(o => Math.abs(o.x - x) < (o.w + t.w) / 2 + 6 && Math.abs(o.y - y) < t.h + 5), to = hit ? (hit.y - t.h - 5 >= t.h + 8 ? hit.y - t.h - 5 : hit.y + t.h + 5) - y : 0;
        t.lift = t.fresh ? to : t.lift + (to - t.lift) * 0.2; y += t.lift; t.fresh = false;
        t.el.style.transform = `translate3d(${(x - t.w / 2).toFixed(1)}px,${(y - t.h).toFixed(1)}px,0)`; t.el.classList.toggle('on', seen); laid.push({ x, y, w: t.w });
      }
    }

    // ================= waving =================
    const hailed = id => { const k = known.get(id); return !!k && now() - k.theirs < ANSWER; };
    function pal(range, up = null) {
      const stands = a => !a.walking && !a.hop, may = a => stands(a) && (H.passing && H.passing(a.id) ? !!actors.pass && a.id[0] === 'a' : hailed(a.id) || now() > of(a.id).until);       // (nobody can wave to a guest; a guest beside a member is asked to sign in for it: js/hall.js, hello)
      const first = actors.nearest(range + 0.6, a => stands(a) && hailed(a.id)); if (first) return first.actor;
      const p = up && actors.peers.get(up.id); if (p && may(p) && apart(p) < range + 0.4) return p;
      const n = actors.nearest(range, may); return n && n.actor;
    }
    function wave(id) {
      const k = of(id), back = hailed(id); if (!actors.peers.has(id)) return false;
      if (send({ type: 'wave', to: id, back }) === false) { say(tr('hallGreetLost'), 4); return false; }
      k.until = now() + AGAIN; k.left = 0; k.theirs = -1e9; k.mine = back ? -1e9 : now(); actors.wave(null, id); sound.play('greet');
      if (back) met(id); else say(tr('hallGreetSent'), 5);
      return back;
    }
    // What anybody may send is checked by who sends it and when: a name of mine
    // is shown to them only after I have pressed the button myself.
    function heard(id, act, awake) {
      const p = actors.peers.get(id); if (!p) return false;
      const mine = act.to === actors.selfId; actors.wave(id, mine ? null : act.to); if (!mine) return false;
      const k = of(id), t = now(), waited = t - k.mine;
      if (waited < (act.back ? ANSWER + ON_WAY : ON_WAY)) { k.mine = k.theirs = -1e9; k.until = t + AGAIN; sound.play('greet'); met(id); return true; }
      if (act.back || !awake || apart(p) > NEAR || t - k.heardAt < DEAF || k.left >= ENOUGH) return false;
      k.theirs = k.heardAt = t; k.left++; sound.play('greet'); say(tr('hallGreetCame'), 6);
      return false;
    }
    async function met(id) {
      say(tr('hallGreetMet'), 4); if (onMet) onMet(id);
      const [name] = await Promise.all([tag(id, id), tag(null, id)]); if (name) spoken.textContent = tr('hallGreetName', { name });
    }
    async function given(from, to, within) {
      if (from == null) { tag(null, to, within); return; }
      if (to != null) return;
      const name = await tag(from, from, within); if (name) spoken.textContent = tr('hallGreetFrom', { name });
    }
    function leave() { for (const t of tags) drop(t); for (const k of known.values()) k.mine = k.theirs = -1e9; }

    return { get busy() { const t = now(); return tags.some(lit) || [...known.values()].some(k => t - k.mine < ANSWER || t - k.theirs < ANSWER); }, pal, hailed, wave, heard, given, name: nameOf, update: place, leave };
  }
})(window.Hall);
