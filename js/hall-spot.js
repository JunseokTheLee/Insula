// Hall.spot — two who stand before the same picture show each other the place
// in it that they love (2026-12-28). Needs i18n, common.js, hall-core.js and
// Hall.ui (hall-viewer.js). Styles: css/hall-spot.css (.hallsp). Used by js/hall.js.
//
// Somebody beside me has stopped before the picture I am looking at: a button
// offers to pick a place in it. The picture fills the screen, one press puts my
// heart there, another one moves it, and "here" settles it. When both of us
// have picked, both hearts are seen: close together they become one, else a
// thread of stitches runs from one to the other.
//
// IT IS NOT A GAME. Nothing is right or wrong, nothing is counted, kept or
// compared, and the words are as warm for two places as for one. Whoever has
// picked is seen only by whoever picks as well: that they have is all I am told
// before, never where, so that nobody picks what somebody else has picked.
// Whoever does not answer, or walks on, is never mentioned to anybody.
//
// WHAT IS SENT. One message for one pick (Hall.net's act 'spot'): the number of
// the picture, where in it, and for whom. Nothing goes to the database. What
// arrives was written by somebody's browser: it counts only when they really
// stand beside me, before the picture that I look at. Members only.
//
// It is a screen of its own, not the large view (js/hall-viewer.js): there a
// press cuts out a piece for my clothes and a swipe turns to the next picture.
//
//   Hall.spotOn(settings)        whether there is such a thing
//   const spot = Hall.spot.create({ mount, row, world, actors, sound, say, send, gazing, member, hide, sure, anyOpen, cover, uncover })
//       row: the buttons below my doll · say(text, seconds): the line of advice · send(act) → false: not now
//       gazing(): the art before me, or null · hide(el, gone), sure(f): as in js/hall.js
//   spot.wants(rest)     every frame: whether the button has something to say; rest: I have come to a stop and have nothing else to do
//   spot.offer(on)       right after it: whether there is room for the button → whether it is up
//   spot.heard(id, act)  act { work, x, y } as it comes from Hall.net: it is for me
//   spot.leave()         another room, or somebody else by now
//   spot.isOpen · spot.covers (the hall behind it cannot be seen) · spot.close()
"use strict";
(function (H) {
  const { clamp } = H.util, { make, icon, button, still } = H.ui;
  H.spotOn = s => !!s && s.hallSpotEnabled !== false && s.hallShareEnabled !== false;
  H.spot = { create };

  const RANGE = 2.6, NEAR = 3.4;    // metres: whom I am offered; as far away a pick of theirs still counts
  const SETTLED = 0.6;              // seconds they have been standing there
  const LIFE = 180000;              // ms in which a pick can be answered
  const AGAIN = 600000;             // ms before the two of us are asked about the same picture again
  const ENOUGH = 2;                 // so many picks left unanswered: no more of theirs are shown to me, nor do I send them any
  const LATER = 60000;              // ms the way back to both hearts stays open, when I had closed it before the answer came
  const PATIENT = 60000, GONE = 2500;      // ms after which a pick nobody answers is no longer said to be waiting
  const TRY = 1500, TRIES = 14;     // a pick that could not be sent is sent again a little later
  const CLOSE = 0.12;               // of the picture's shorter side: that is the same place
  const FADE = 220;                 // as in css/hall-spot.css
  const HEART = 54, BIG = 96, TIP = 41 / 48;      // px: a heart, the one that two become; how far down its point is

  const PASS = /^[ag][0-9a-z]{14}$/;                 // no member's id, but the number a guest goes by, or a member among guests

  const now = () => performance.now(), round = v => Math.round(clamp(v, 0, 1) * 1000) / 1000;

  function create({ mount, row, world, actors, sound, say, send, gazing, member, hide, sure, anyOpen, cover, uncover }) {
    // ================= who with whom =================
    const known = new Map();        // id → { mine, theirs: { work, x, y, at, quiet, told }, met: Map(work → when), left, sent }
    const of = id => { let k = known.get(id); if (!k) known.set(id, k = { mine: null, theirs: null, met: new Map(), left: 0, sent: 0 }); return k; };
    const fresh = (pick, work) => !!pick && pick.work === work && now() - pick.at < LIFE;
    const workOf = art => String(art.work.id), away = p => Math.hypot(p.x - actors.me.x, p.z - actors.me.z);
    // Whether they stand before that picture. Not world.artAt: in a corner my screen may take them to look at the one beside it.
    function before(p, art) {
      if (!p || p.walking || p.hop || p.seat || isUserBlocked(p.id)) return false;
      const dx = p.x - art.x, dz = p.z - art.z, f = H.util.forward(art.yaw), out = -(dx * f.x + dz * f.z);
      return out > 0.2 && out < 3 && Math.abs(dz * f.x - dx * f.z) < (art.side || 1.55);
    }
    const here = (id, art) => before(actors.peers.get(id), art);

    // What the button is about: { id, art, kind: 'pick' | 'mine' (they have picked already) | 'see' (both have) }. The one it is up for stays.
    let up = null;
    function find(art) {
      const w = workOf(art), t = now();
      for (const [id, k] of known) if (k.ready && k.ready.work === w && t - k.ready.at < LATER) return { id, art, kind: 'see' };
      let best = null;
      for (const p of actors.peers.values()) {
        // (Of two pictures as near they have to look at this one, or they could not even hear of it: known once they have picked.)
        const held = !!up && up.id === p.id && up.art === art, d = away(p); if (PASS.test(p.id) || d > RANGE + (held ? 0.4 : 0) || !before(p, art) || (!held && p.still < SETTLED)) continue;
        const k = of(p.id), asks = fresh(k.theirs, w) && !k.theirs.quiet;
        if (t - (k.met.get(w) || -1e9) < AGAIN || (!asks && (p.art !== art || fresh(k.mine, w) || k.sent >= ENOUGH))) continue;
        const rank = d - (asks ? 100 : 0) - (held ? 10 : 0); if (!best || rank < best.rank) best = { id: p.id, art, kind: asks ? 'mine' : 'pick', rank };
      }
      return best;
    }
    function wants(rest) { const art = rest && !s && !actors.me.seat && member() ? gazing() : null; up = art ? find(art) : null; return !!up; }

    // ---------- the button ----------
    const b = button({ cls: 'h-btn', icon: 'heart', text: '' }, sure(() => { if (up) open(up); })); b.id = 'hallSpot'; b.dataset.slot = 'spot'; b.hidden = true;
    const first = row.querySelector('[data-slot="wave"]'); if (first) first.after(b); else row.prepend(b);
    const WORDS = { pick: 'hallSpot', mine: 'hallSpotToo', see: 'hallSpotSee' };
    function offer(on) {
      tend(); const shown = !!up && on && !anyOpen(); hide(b, !shown); if (!shown) return false;
      const text = tr(WORDS[up.kind]); if (b.lastElementChild.textContent !== text) b.lastElementChild.textContent = text; b.toggleAttribute('data-hail', up.kind !== 'pick');
      // Said once, as the button comes up: not under a picture that covers it.
      const k = of(up.id), news = up.kind === 'mine' ? k.theirs : up.kind === 'see' ? k.ready : null;
      if (news && !news.told) { news.told = true; if (up.kind === 'mine') k.left++; sound.play('pop'); say(tr(up.kind === 'mine' ? 'hallSpotCame' : 'hallSpotBack'), 6); }
      return true;
    }

    // ---------- the others ----------
    function heard(id, act) {
      const p = actors.peers.get(id), art = gazing(); if (!p || PASS.test(id) || !member() || !art || workOf(art) !== String(act.work) || away(p) > NEAR || !before(p, art)) return;
      const w = workOf(art), k = of(id); if (fresh(k.theirs, w)) return;                     // one is enough
      k.theirs = { work: w, x: round(act.x), y: round(act.y), at: now(), quiet: false, told: false };
      if (fresh(k.mine, w)) {
        const mine = k.mine, theirs = k.theirs; meet(k, w);
        if (s && s.sent && s.id === id && s.work === w) both(theirs); else k.ready = { work: w, art, mine, theirs, at: now(), told: false };
        return;
      }
      k.theirs.quiet = k.left >= ENOUGH;
      if (s && !s.sent && s.work === w) words();
    }
    // Both have picked: the two of us are done with this picture, and nobody owes anybody an answer.
    function meet(k, w) { k.met.set(w, now()); k.mine = k.theirs = null; k.left = k.sent = 0; }

    // ================= the screen =================
    const el = make('section', 'hallsp'); el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallspTitle'); el.setAttribute('aria-describedby', 'hallspNote');
    // Whatever moves is there from the beginning, on a layer it keeps: made anew it would come up a moment late on Android.
    el.innerHTML = `
      <div class="hallsp-room"><div class="hallsp-pic"><i class="hallsp-mat"></i><img crossorigin="anonymous" alt="" draggable="false"><img class="hallsp-hi" crossorigin="anonymous" alt="" draggable="false"></div><p class="hallsp-wait"></p></div>
      <div class="hallsp-marks" aria-hidden="true"><i class="hallsp-thread"></i><i class="hallsp-heart theirs"></i><i class="hallsp-heart mine"></i><i class="hallsp-burst"></i><i class="hallsp-heart one"></i></div>
      <p class="hallsp-name"></p>
      <div class="hallsp-card h-card"><h2 id="hallspTitle"></h2><p class="hallsp-note" id="hallspNote"></p><ul class="hallsp-key"><li><i class="mine"></i><span></span></li><li><i class="theirs"></i><span></span></li></ul></div>
      <p class="hallu-sr" role="status"></p>`;
    mount.append(el);
    const $ = q => el.querySelector(q), room = $('.hallsp-room'), pic = $('.hallsp-pic'), [lo, hi] = el.querySelectorAll('img'), wait = $('.hallsp-wait'), title = $('h2'), note = $('.hallsp-note'), key = $('.hallsp-key'), live = $('.hallu-sr');
    const mark = { mine: $('.hallsp-marks .mine'), theirs: $('.hallsp-marks .theirs'), one: $('.hallsp-marks .one'), thread: $('.hallsp-thread'), burst: $('.hallsp-burst') };
    const x = button({ cls: 'h-round hallsp-x', icon: 'close', label: tr('hallClose') }, () => close()), yes = button({ cls: 'h-btn main hallsp-yes', icon: 'heart', text: tr('hallSpotHere') }, () => { if (s && s.sent) close(); else settle(); });
    $('.hallsp-name').after(x); $('.hallsp-card').append(yes);
    key.children[0].lastChild.textContent = tr('hallSpotMine'); key.children[1].lastChild.textContent = tr('hallSpotTheirs');

    // What is open: { art, work, id: with whom, x, y: my heart, sent, met, … }
    let s = null, hideTimer = 0, coverTimer = 0, waitTimer = 0, timers = [];
    const spot = { covers: false, get isOpen() { return !!s; }, wants, offer, heard, leave, close };
    const later = (ms, f) => { const it = s; timers.push(setTimeout(() => { if (s === it) f(); }, still() ? Math.min(ms, 60) : ms)); };

    function open({ id, art, kind }) {
      if (s || anyOpen()) return; const k = of(id), seen = kind === 'see' ? k.ready : null;
      s = { id, art, work: workOf(art), x: null, y: null, sent: false, met: null, quiet: false, w: 0, h: 0, iw: 0, ih: 0, since: 0, tries: 0, tryAt: 0, goneAt: 0 };
      for (const t of [hideTimer, coverTimer, waitTimer, ...timers]) clearTimeout(t); timers = []; up = null; hide(b, true);
      const name = art.work.title || tr('hallUntitled'); $('.hallsp-name').textContent = name; lo.alt = tr('artworkThumbAlt', { name: art.work.artistName || tr('anonymous'), title: name });
      for (const m of Object.values(mark)) m.classList.remove('in', 'slow', 'go'); live.textContent = ''; pic.classList.remove('in'); el.classList.remove('met', 'far'); cover();
      if (seen) { k.ready = null; s.x = seen.mine.x; s.y = seen.mine.y; s.sent = true; }
      words(); el.hidden = false; void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: () => close(), onKey }); coverTimer = setTimeout(() => { if (s) spot.covers = true; }, still() ? 60 : FADE + 60);
      const it = s; load(it).then(() => { if (s !== it) return; if (!it.iw) { wait.textContent = tr('hallViewFailed'); words(); return; } if (seen) { put('mine'); later(500, () => both(seen.theirs)); } });
    }
    function close() {
      if (!s) return; s = null; spot.covers = false; for (const t of [coverTimer, waitTimer, ...timers]) clearTimeout(t); timers = [];
      el.classList.remove('on'); H.ui.endDialog(el); hideTimer = setTimeout(() => { el.hidden = true; for (const im of [lo, hi]) im.removeAttribute('src'); hi.classList.remove('in'); wait.textContent = ''; }, still() ? 0 : FADE); uncover();
    }
    function leave() { up = null; hide(b, true); close(); for (const k of known.values()) k.mine = k.theirs = k.ready = null; }

    // ---------- the picture ----------
    // The same copies as on the wall and in the large view, so they are mostly here already.
    async function load(it) {
      const { thumb, display, image } = it.art.work, all = [...new Set([thumb, display].filter(Boolean))]; if (image && !all.includes(image)) all.push(image);
      for (const im of [lo, hi]) im.removeAttribute('src'); hi.classList.remove('in'); wait.textContent = ''; clearTimeout(waitTimer); waitTimer = setTimeout(() => { if (s === it && !it.iw) wait.textContent = tr('hallViewLoading'); }, 450);
      const get = async url => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode(); return im; };
      let sharp = null; for (const url of all) {
        if (it.iw && url === image) break;                                                   // (the original only when there is nothing else)
        try {
          const im = await get(url); if (s !== it) return;
          if (!it.iw) { it.iw = im.naturalWidth; it.ih = im.naturalHeight; clearTimeout(waitTimer); wait.textContent = ''; lo.src = url; fit(); pic.classList.add('in'); words(); if (display && display !== url) { sharp = display; break; } }
        } catch (e) { if (s !== it) return; }
      }
      if (sharp) get(sharp).then(() => { if (s === it) { hi.src = sharp; hi.classList.add('in'); } }).catch(() => {});       // (not waited for)
    }
    function fit() {
      if (!s || !s.iw || !room.clientWidth) return; const c = getComputedStyle(room), pad = k => parseFloat(c[k]) || 0, o = el.getBoundingClientRect(), r = room.getBoundingClientRect();
      const l = pad('paddingLeft'), t = pad('paddingTop'), w = Math.max(40, room.clientWidth - l - pad('paddingRight')), h = Math.max(40, room.clientHeight - t - pad('paddingBottom')), k = Math.min(w / s.iw, h / s.ih);
      s.w = s.iw * k; s.h = s.ih * k; const x0 = l + (w - s.w) / 2, y0 = t + (h - s.h) / 2; s.left = x0 + r.left - o.left; s.top = y0 + r.top - o.top;
      pic.style.width = `${s.w}px`; pic.style.height = `${s.h}px`; pic.style.transform = `translate3d(${x0}px,${y0}px,0)`;
      if (s.met) shape(false); else if (s.x != null) put('mine', s, 0);
    }
    new ResizeObserver(fit).observe(room);
    // With large letters the card needs more room; it never gives any back, or the picture would jump.
    let tall = 0; new ResizeObserver(() => { const h = $('.hallsp-card').offsetHeight; if (h > tall && innerHeight > 480) { tall = h; el.style.setProperty('--tall', `${h + 26}px`); } }).observe($('.hallsp-card'));

    // ---------- the hearts ----------
    // Their point is on the place itself, so that they do not cover what somebody loves.
    const at = p => ({ x: s.left + p.x * s.w, y: s.top + p.y * s.h });
    function lay(m, p, size, k = 1) { m.style.transform = `translate3d(${(p.x - size / 2).toFixed(1)}px,${(p.y - size * TIP).toFixed(1)}px,0) scale(${k})`; }
    // slow: it glides there; else it is there at once.
    function put(which, p = s, slow = 0) { const m = mark[which], new1 = !m.classList.contains('in'); m.classList.toggle('slow', !!slow && !new1); if (new1) { lay(m, at(p), HEART, 0.3); void m.offsetWidth; m.classList.add('slow'); } lay(m, at(p), HEART); m.classList.add('in'); }
    function thread(p, q) { const d = Math.hypot(q.x - p.x, q.y - p.y); mark.thread.style.width = `${d.toFixed(1)}px`; mark.thread.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y - 5).toFixed(1)}px,0) rotate(${Math.atan2(q.y - p.y, q.x - p.x).toFixed(4)}rad)`; }

    // Theirs comes up beside mine, and then the two find each other.
    function both(theirs) {
      if (!s) return; s.sent = true; if (!s.iw) return; const near = Math.hypot((theirs.x - s.x) * s.w, (theirs.y - s.y) * s.h) <= CLOSE * Math.min(s.w, s.h);
      s.met = { theirs, near, stage: 0 }; el.classList.add('met'); el.classList.toggle('far', !near); words(); put('mine'); put('theirs', theirs); sound.play('greet');
      later(near ? 850 : 650, () => { s.met.stage = 1; shape(true); if (near) { sound.play('flower'); later(420, () => { s.met.stage = 2; shape(true); }); } });
    }
    function shape(slow) {
      const { theirs, near, stage } = s.met, p = at(s), q = at(theirs), mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, joined = near && stage > 0;
      for (const [which, o] of [['mine', p], ['theirs', q]]) { const m = mark[which]; m.classList.toggle('slow', slow); lay(m, joined ? mid : o, HEART, joined ? 1.15 : 1); m.classList.toggle('in', stage < 2 || !near); }
      if (!near) { thread(p, q); mark.thread.classList.toggle('in', stage > 0); return; }
      if (stage < 2) return; const { one, burst } = mark; one.classList.toggle('slow', slow);
      if (slow) { one.classList.remove('slow'); lay(one, mid, BIG, 0.55); void one.offsetWidth; one.classList.add('slow', 'in'); } lay(one, mid, BIG);
      burst.style.setProperty('--at', `translate3d(${(mid.x - 95).toFixed(1)}px,${(mid.y - BIG * 0.42 - 95).toFixed(1)}px,0)`); if (slow && !still()) { burst.classList.remove('go'); void burst.offsetWidth; burst.classList.add('go'); }
    }

    // ---------- the words ----------
    function words() {
      const theirs = !s.sent && [...known].some(([id, k]) => fresh(k.theirs, s.work) && !k.theirs.quiet), placed = s.x != null;
      const [head, more] = s.met ? (s.met.near ? ['hallSpotOne', 'hallSpotOneText'] : ['hallSpotTwo', 'hallSpotTwoText']) : s.sent ? ['hallSpotSet', s.quiet ? 'hallSpotSetText' : 'hallSpotWait'] : [placed ? 'hallSpotSure' : 'hallSpotPress', theirs ? 'hallSpotTheyHave' : placed ? 'hallSpotMove' : 'hallSpotPressText'];
      if (title.textContent !== tr(head)) { title.textContent = tr(head); if (s.sent) live.textContent = `${tr(head)}. ${tr(more)}`; } note.textContent = tr(more);
      yes.lastElementChild.textContent = tr(s.sent ? 'hallSpotDone' : 'hallSpotHere'); yes.classList.toggle('done', s.sent); if (s.sent || (placed && s.iw)) yes.removeAttribute('aria-disabled'); else yes.setAttribute('aria-disabled', 'true');
    }

    // ---------- picking ----------
    // This is where I love it. It goes to whoever has picked already, else to the one I was asked about, else to whoever is there now.
    function settle() {
      if (!s || s.sent || s.x == null || !s.iw) return; const w = s.work, art = s.art, picked = [...known].filter(([id, k]) => fresh(k.theirs, w) && (id === s.id || here(id, art)));
      s.x = round(s.x); s.y = round(s.y); s.sent = true; s.since = now(); sound.play('pop');
      const best = [...picked].sort(([a, p], [c, q]) => (p.theirs.quiet - q.theirs.quiet) || (here(c, art) - here(a, art)) || ((c === s.id) - (a === s.id)))[0];
      if (best) s.id = best[0]; else if (!here(s.id, art)) { const n = actors.nearest(RANGE, p => !PASS.test(p.id) && before(p, art) && of(p.id).sent < ENOUGH); s.id = n ? n.id : null; }
      if (s.id == null) { s.quiet = true; words(); return; }
      const k = of(s.id), theirs = best ? k.theirs : null; s.owe = { type: 'spot', to: s.id, work: art.work.id, x: s.x, y: s.y };
      if (theirs) meet(k, w); else { k.mine = { work: w, x: s.x, y: s.y, at: now() }; s.asks = k; }
      post(); if (theirs) both(theirs); else words();
    }
    // Hardly any messages left, or the line is down for a moment: then a little later, as long as they are there.
    function post() {
      if (!s || !s.owe) return; if (!here(s.id, s.art)) { s.owe = null; return; }
      if (send(s.owe) !== false) { s.owe = null; if (s.asks) s.asks.sent++; } else if (++s.tries >= TRIES) s.owe = null; else s.tryAt = now() + TRY;
    }
    // Every frame, also while the hall behind is not drawn.
    function tend() {
      if (!s) return; const t = now(); if (s.owe && t > s.tryAt) post();
      if (!s.sent || s.met || s.quiet || !s.since) return;
      s.goneAt = here(s.id, s.art) ? 0 : s.goneAt || t; if (t - s.since > PATIENT || (s.goneAt && t - s.goneAt > GONE)) { s.quiet = true; words(); }
    }

    function place(p) { const had = s.x != null; s.x = clamp((p.x - s.left) / s.w, 0, 1); s.y = clamp((p.y - s.top) / s.h, 0, 1); put('mine'); if (!had) { sound.play('pop'); words(); } }
    const point = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const inside = p => p.x > s.left - 12 && p.x < s.left + s.w + 12 && p.y > s.top - 12 && p.y < s.top + s.h + 12;
    let finger = null;              // { id, x, y: where my heart was before }
    function undo() { if (!finger) return; const f = finger; finger = null; if (!s || s.sent) return; if (f.x == null) { s.x = s.y = null; mark.mine.classList.remove('in'); words(); } else { s.x = f.x; s.y = f.y; put('mine'); } }
    el.addEventListener('pointerdown', e => {
      if (finger && !e.isPrimary) { undo(); return; }                                          // two fingers want something else
      if (!s || s.sent || !s.iw || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button,.hallsp-card')) return;
      const p = point(e); if (!inside(p)) return; finger = { id: e.pointerId, x: s.x, y: s.y }; try { el.setPointerCapture(e.pointerId); } catch (err) { /* plain events still come */ } place(p);
    });
    el.addEventListener('pointermove', e => { if (finger && e.pointerId === finger.id && s && !s.sent) place(point(e)); });
    el.addEventListener('pointerup', e => { if (finger && e.pointerId === finger.id) finger = null; });
    el.addEventListener('pointercancel', e => { if (finger && e.pointerId === finger.id) undo(); });
    el.addEventListener('dragstart', e => e.preventDefault());

    // Without a pointer: the arrows move my heart, from the middle of the picture on, and Enter settles it.
    function onKey(e) {
      if (!s || s.sent || !s.iw) return false; const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step) { const n = e.shiftKey ? 0.08 : 0.025; place(at(s.x == null ? { x: 0.5, y: 0.5 } : { x: s.x + step[0] * n, y: s.y + step[1] * n })); return true; }
      if (e.key === 'Enter' && s.x != null && !e.repeat && !(document.activeElement && document.activeElement.closest('button'))) { settle(); return true; }
      return false;
    }
    return spot;
  }
})(window.Hall);
