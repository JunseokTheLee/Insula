// Hall.feel — what somebody says with one press, in a bubble over their doll
// (2026-12-25). Needs i18n, common.js, hall-core.js, hall-feelings.js (which
// says what there is to say, and who does what) and Hall.ui (hall-viewer.js).
// Styles: css/hall-feel.css (.hall-bubble). Used by js/hall.js.
//
//   const feel = Hall.feel.create({ stage, world, actors, sound, say, send })
//       say(text, seconds): the line of advice · send(act): Hall.net's act
//   feel.show(key, to)    I say it; to: the id of whoever it is for, or null. → false when it is too soon after the
//                         last one. Alone, as a guest or with the line down it is seen on my own screen, and that is all
//   feel.heard(id, act, awake)   act { key, to } as it comes from Hall.net; awake: I can see the hall (else there is
//                         no sound and no line, only the bubble). → true when it was for me and I was told so
//   feel.update()         every frame, after the camera and after greet.update(): bubbles make way for names
//   feel.leave()          another room
//
// Nobody is named here: a bubble has a sticker and the words, never who. (The
// two moments when a name is seen are in js/hall-greet.js.)
//
// actors.feel(from, to, key): from: null = me · to: the id of whoever it is
// for, actors.selfId (or actors.pass, as a guest) when that is me, null when it is for nobody in particular.
// It makes the sound of what is said, too; here is only the soft chime that
// tells me something was meant for me.
"use strict";
(function (H) {
  const { clamp } = H.util;
  H.feel = { create };

  const SECONDS = 4.5;              // a bubble stays this long
  const PAUSE = 2500;               // ms between two of mine
  const NEAR = 3.4;                 // metres: what is said to me from farther away is not taken as meant for me
  const FAR = 16;                   // …and from here on a bubble would be too small to read
  const OTHERS = 4;                 // bubbles of other people at the same time
  const BURST = 4, EASE = 4000;     // one person: so many in a row, then one every so many ms
  const TOLD = 7000;                // ms before the line and the sound come again for the same person
  const EDGE = 12;                  // px kept clear at the sides
  const TIP = 11, TIP_ME = 16;      // px: the tail below a bubble, and below one that is for me
  const GAP = 5;                    // px: the air between two of them
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function create({ stage, world, actors, sound, say, send }) {
    const now = () => performance.now(), find = id => (id == null ? actors.me : actors.peers.get(id));
    const known = new Map();        // id → { n, t, told }: how much they have said lately, and when I was last told of it
    let last = -1e9;

    // Made with the page, so that no layer is added when one comes up; the first one is mine.
    const spoken = H.ui.make('p', 'hallu-sr'); spoken.setAttribute('role', 'status');
    const all = Array.from({ length: 1 + OTHERS }, () => {
      const el = H.ui.make('div', 'hall-bubble'), icon = H.ui.make('span', 'hi'), text = H.ui.make('span', 'hall-bubble-text'), tail = H.ui.make('i');
      el.setAttribute('aria-hidden', 'true'); el.append(tail, icon, text);
      return { el, icon, text, tail, id: undefined, from: 0, forMe: false, w: 0, h: 0, x: 0, y: 0, lean: 0, fresh: true };
    });
    const before = stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels'); before.before(...all.map(b => b.el), spoken);
    const lit = b => b.id !== undefined;
    let top = 8;                    // px: where the buttons along the top end

    function bubble(id, f, forMe) {
      let b = all[0];
      if (id != null) {
        const rest = all.slice(1);  // theirs, else a free one, else the oldest — and one that is for me last of all
        b = rest.find(o => o.id === id) || rest.find(o => !lit(o)) || rest.reduce((x, o) => (o.forMe - x.forMe || o.from - x.from) < 0 ? o : x);
        if (b.forMe && lit(b) && !forMe && b.id !== id) return;
      }
      b.id = id; b.from = now(); b.forMe = forMe; b.fresh = true;
      b.el.dataset.group = f.group; b.el.classList.toggle('for-me', forMe);
      b.icon.className = `hi hi-f-${f.key}`; b.text.textContent = tr(`feel_${f.key}`);
      b.w = b.el.offsetWidth; b.h = b.el.offsetHeight + (forMe ? TIP_ME : TIP);
      top = Math.max(8, ...[...stage.querySelectorAll('.hall-top,.hall-now')].map(o => o.getBoundingClientRect().bottom + 8));
    }
    function drop(b) { b.id = undefined; b.forMe = false; b.el.classList.remove('on'); }

    // ================= where they stand =================
    const hits = (x, y, w, h, taken) => taken.some(o => x - w / 2 < o.r + 2 && x + w / 2 > o.l - 2 && y - h < o.b + 2 && y > o.t - 2);
    // The place closest to the head that touches neither another bubble nor a
    // name: `taken` are boxes { l, r, t, b }, x and y the point of the tail.
    function free(x, y, w, h, taken, was, width, height) {
      const xs = [x], ys = [y]; for (const o of taken) { xs.push(o.l - GAP - w / 2, o.r + GAP + w / 2); ys.push(o.t - GAP, o.b + GAP + h); }
      let best = null, least = Infinity;
      for (const u of xs) for (const v of ys) {
        if (u !== x && (u - w / 2 < EDGE || u + w / 2 > width - EDGE)) continue;
        if (v !== y && (v - h < top || v > height - 8)) continue;
        if (hits(u, v, w, h, taken)) continue;
        // Upwards before sideways before down over the face; and rather where it is already.
        const cost = Math.abs(u - x) * 1.3 + (v < y ? y - v : (v - y) * 2.5) - (Math.abs(u - x - was.x) + Math.abs(v - y - was.y) < 14 ? 16 : 0);
        if (cost < least) { least = cost; best = { x: u, y: v }; }
      }
      return best || { x, y };
    }
    // The top of whatever is on somebody's head, on the screen; deep: metres in front of the camera.
    function head(a, w, h) {
      const c = world.camera, M = c.matrixWorldInverse.elements, Q = c.projectionMatrix.elements, y = a.doll.height() + (a.seat ? a.seat.y - H.RIG.body.bottom : 0) + 0.08;
      const x = a.headX ?? a.x, z = a.headZ ?? a.z, vx = M[0] * x + M[4] * y + M[8] * z + M[12], vy = M[1] * x + M[5] * y + M[9] * z + M[13], deep = -(M[2] * x + M[6] * y + M[10] * z + M[14]), k = deep > 0.3 ? 1 / deep : 0;
      // (Q[8], Q[9]: the picture is shifted while buttons are up below, js/hall-world.js, follow)
      return { x: (vx * Q[0] * k - Q[8] + 1) / 2 * w, y: (1 - vy * Q[5] * k + Q[9]) / 2 * h, deep, seen: k > 0 && !a.hidden, metre: Q[5] * k * h / 2 };
    }
    function place() {
      const up = all.filter(lit); if (!up.length) return;
      const w = stage.clientWidth, h = stage.clientHeight, t = now(), my = head(actors.me, w, h);
      const taken = [...stage.querySelectorAll('.hall-tag.on')].map(o => { const r = o.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      up.sort((a, b) => (b.id == null) - (a.id == null) || b.forMe - a.forMe || (a.id < b.id ? -1 : 1));
      // What others say does not lie on my own head: it would look as if I had said it.
      const mine = my.seen ? { l: my.x - 0.3 * my.metre, r: my.x + 0.3 * my.metre, t: my.y + 4, b: my.y + 0.7 * my.metre } : null;
      for (const b of up) {
        const a = find(b.id), age = (t - b.from) / 1000; if (!a || age > SECONDS) { drop(b); continue; }
        const { x: px, y: above, deep, seen: there } = b.id == null ? my : head(a, w, h), out = px < -20 || px > w + 20;
        // Whoever has walked out of the picture takes it along, unless it is for me: that one waits at the edge, level with my head.
        const py = out && my.seen ? my.y : above, seen = there && deep < FAR && (!out || b.forMe) && py < h; b.el.classList.toggle('on', seen); if (!seen) { b.fresh = true; continue; }
        const size = b.forMe || b.id == null ? 1 : clamp(1.18 - deep * 0.035, 0.76, 1), bw = b.w * size, bh = b.h * size;
        const x = clamp(px, bw / 2 + EDGE, Math.max(bw / 2 + EDGE, w - bw / 2 - EDGE)), y = clamp(py, top + bh, Math.max(top + bh, h - 8)), at = free(x, y, bw, bh, b.id != null && mine ? [...taken, mine] : taken, b, w, h);
        // It glides there, and hurries while it still lies on another one.
        const go = b.fresh || CALM ? 1 : hits(x + b.x, y + b.y, bw, bh, taken) ? 0.6 : 0.25; b.x += (at.x - x - b.x) * go; b.y += (at.y - y - b.y) * go; b.fresh = false;
        taken.push({ l: x + b.x - bw / 2, r: x + b.x + bw / 2, t: y + b.y - bh, b: y + b.y });
        // It pops up, and what is for me jumps a little higher and once more.
        const pop = CALM ? 1 : 1 - Math.exp(-9 * age) * Math.cos(11 * age) * 0.5 + (b.forMe ? 0.07 * Math.exp(-2.2 * age) * Math.sin(9 * age) : 0);
        b.el.style.transform = `translate3d(${(x + b.x - b.w / 2).toFixed(1)}px,${(y + b.y - b.h).toFixed(1)}px,0) scale(${(size * pop).toFixed(3)})`;
        // The tail points at the head, as far as the bubble reaches.
        const lean = Math.round(clamp((px - x - b.x) / size, 24 - b.w / 2, b.w / 2 - 24) / 2) * 2; if (lean !== b.lean) { b.lean = lean; b.tail.style.transform = `translateX(${lean}px) rotate(45deg)`; }
      }
    }

    // ================= saying and hearing =================
    function show(key, to = null) {
      const f = H.feeling(key), t = now(); if (!f) return false;
      if (t - last < PAUSE) { say(tr('feelSoon')); return false; }
      if (to == null || !actors.peers.has(to)) to = null;
      last = t; bubble(null, f, false);
      const text = tr(`feel_${key}`); spoken.textContent = spoken.textContent === text ? text + '\u00a0' : text;       // (the same words twice would not be read out again)
      if (actors.feel) actors.feel(null, to, key);
      if (send) send({ type: 'feel', key, to });
      return true;
    }
    function heard(id, act, awake = true) {
      const a = actors.peers.get(id), f = H.feeling(act.key), t = now(); if (!a || !f || isUserBlocked(id)) return false;
      const k = known.get(id) || { n: 0, t, told: -1e9 }; known.set(id, k);
      k.n = Math.max(0, k.n - (t - k.t) / EASE); k.t = t; if (k.n > BURST - 1) return false; k.n++;
      const mine = act.to != null && (act.to === actors.selfId || act.to === actors.pass), d = Math.hypot(a.x - actors.me.x, a.z - actors.me.z), forMe = mine && d <= NEAR;
      if (actors.feel) actors.feel(id, act.to == null ? null : act.to, act.key);
      if (d < FAR) bubble(id, f, forMe);
      if (!forMe || !awake || t - k.told < TOLD) return false;
      k.told = t; sound.play('greet', 0.5); say(tr('feelForMe', { text: tr(`feel_${act.key}`) }), 5);
      return true;
    }
    function leave() { for (const b of all) drop(b); known.clear(); }

    return { show, heard, update: place, leave };
  }
})(window.Hall);
