// Hall.steps — how far guests get in the exhibition hall (2026-12-31;
// supabase/updates/0138_hall_steps.sql, shown on /{lang}/admin's dashboard),
// and one word to the Google tag about a visit that was a good one.
// Needs supabase-client.js and auth.js (me, authReady, byHand, byProgram, visitMark).
// Loaded right after those and long before the hall's other files: whoever
// leaves while the hall is still loading is to be counted, too.
//
//   Hall.steps.reached(name)   that step has been reached; said again, or an unknown name: nothing happens
//       'open'      this file is here, the 3D files are not (by itself)
//       'ready'     the doors are open (js/hall.js)
//       'touch'     a press, a key or the wheel after that, by the visitor's own hand (by itself)
//       'walk'      the first step they took themselves (by itself, out of walks() below)
//       'colour'    a picture's colours are in, after they had walked themselves (js/hall.js)
//       'stay30', 'stay60'   seconds the open hall has been looked at (by itself)
//       'auto'      the doll has walked about by itself · 'story', 'storyEnd'   the story card was shown, read to its end
//   Hall.steps.walks(doll, steer)   every frame: actors.me, and what world.walk() says
//   Hall.steps.sent            on a local server, where nothing is sent: what would have been
//
// EACH STEP LEADS TO THE NEXT (NEEDS below), so that "of 100 who … 40 went on"
// is true: a touch before the doors are open, or colours the doll was led to by
// itself, are not counted.
//
// THE DOLL MAY WALK BY ITSELF. That is no step of the visitor's: a walk counts
// when it is steered, or has begun within a moment of a press of theirs.
//
// WHAT IS SENT: the names of the steps and "phone" or "pc", in three requests a
// visit at most — the first at once, one after half a minute or on leaving, and
// a last one on leaving. No number goes along that would tell one visit from
// another. A visit lasts until half an hour has passed without the hall, in one
// tab (sessionStorage), so loading the page again is not a second one. Members,
// whoever was one today, and programs are not counted. Nothing waits for any of
// it, and nothing here ever throws.
//
// FOR THE GOOGLE TAG (in the page's head): the event hall_stay, once a visit,
// guest or member, when the open hall has been looked at for 30 seconds and
// touched. Nothing else is told. It goes out as gtag('event', …) alone: that
// reaches Analytics, Google Ads and Tag Manager's own triggers. A second
// dataLayer.push({ event }) of the same name would fire those triggers twice.
"use strict";
window.Hall = window.Hall || {};
(function (H) {
  const NEEDS = { open: null, ready: 'open', touch: 'ready', walk: 'touch', colour: 'walk', stay30: 'ready', stay60: 'stay30', auto: null, story: null, storyEnd: 'story' };
  const MAIN = ['open', 'ready', 'touch', 'walk', 'colour', 'stay30', 'stay60'];
  const KEY = 'weavo.hall.steps', OVER = 1800000, MOST = 3, PRESSED = 1500;      // ms after a press in which a walk is still its doing
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), UA = navigator.userAgent, sent = [];
  const bot = typeof byProgram === 'function' ? byProgram() : !!navigator.webdriver;
  const device = /Mobi|Android|iPhone|iPad|iPod|WeavoApp/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ? 'phone' : 'pc';

  // The visit: { at, done: [names], told: how many of them have been sent, asked: requests so far, secs, good: hall_stay is out, off: not counted }
  let v = null;
  try { v = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* storage blocked: this page alone */ }
  if (!v || !Array.isArray(v.done) || !(Math.abs(Date.now() - v.at) < OVER)) v = { done: [], told: 0, asked: 0, secs: 0, good: false, off: false };
  function keep() { v.at = Date.now(); try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* as above */ } }

  // Whose visit it is. null: not known yet.
  let guest = null;
  const wasMember = () => { try { return typeof visitMark === 'function' && !!visitMark(visitDayKst()).member; } catch (e) { return false; } };
  function settle() { guest = !me.id && !wasMember(); if (!guest) { v.off = true; keep(); } }
  // Leaving before that: a sign-in that lasts has left its mark in this browser.
  function guess() { try { return !Object.keys(localStorage).some(k => /^sb-.+-auth-token/.test(k)) && !wasMember(); } catch (e) { return false; } }

  function send() {
    const steps = v.done.slice(v.told);
    if (bot || v.off || !steps.length || v.asked >= MOST || !(guest == null ? guess() : guest)) return;
    v.told = v.done.length; v.asked++; keep();
    if (local) { sent.push({ steps, device }); return; }
    fetch(SUPABASE_URL + '/rest/v1/rpc/hall_step', { method: 'POST', keepalive: true, priority: 'low', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_steps: steps, p_device: device }) })
      .then(async r => { if (r.status === 404 || (r.ok && (await r.json()) === false)) { v.off = true; keep(); } })        // not applied yet, or switched off: that was all
      .catch(() => {});                                                                                                  // (it may have arrived: not said again)
  }
  function reached(name) {
    try {
      if (!Object.prototype.hasOwnProperty.call(NEEDS, name) || v.done.includes(name) || (NEEDS[name] && !v.done.includes(NEEDS[name]))) return;
      v.done.push(name); keep();
      if (name === 'ready') look();
      if (name === 'touch' || name === 'stay30') praise();
      // The last request is kept for the end, unless nothing more can come.
      if (name === 'open' || (name === 'stay30' && v.asked < MOST - 1) || (MAIN.includes(name) && MAIN.every(k => v.done.includes(k)))) { if (guest != null) send(); }
    } catch (e) { /* statistics never break a page */ }
  }

  // ---------- the good visit ----------
  function praise() {
    if (v.good || bot || !v.done.includes('touch') || !v.done.includes('stay30')) return;
    v.good = true; keep();
    if (local) { sent.push({ event: 'hall_stay' }); return; }
    if (typeof window.gtag === 'function') window.gtag('event', 'hall_stay');
  }

  // ---------- how long the open hall is looked at ----------
  let clock = 0, last = 0;
  function look() { if (clock || v.secs >= 60) return; last = performance.now(); clock = setInterval(tick, 1000); }
  function tick() {
    const now = performance.now(), dt = Math.min(5, (now - last) / 1000); last = now;
    if (document.hidden) return;
    v.secs += dt;
    if (v.secs >= 30) reached('stay30');
    if (v.secs >= 60) { reached('stay60'); clearInterval(clock); clock = 0; }
  }

  // ---------- what they do themselves ----------
  let opened = false, pressed = -1e9, path = null, walked = false;       // opened: the doors of this page's hall
  const own = e => (typeof byHand === 'function' ? byHand(e) : e.isTrusted);
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(type, e => {
    if (!own(e)) return;
    if (type !== 'wheel') pressed = performance.now();
    if (opened && type !== 'pointerup') reached('touch');
  }, { passive: true, capture: true });
  function walks(doll, steer) {
    if (v.done.includes('walk')) return;
    const on = !!doll.walking, begun = on && (!walked || (!!doll.path && doll.path !== path));      // (a new way, while it is still on another)
    walked = on; if (on) path = doll.path;
    if (on && ((steer && Math.hypot(steer.x, steer.z) > 0.08) || (begun && performance.now() - pressed < PRESSED))) reached('walk');
  }

  H.steps = {
    reached(name) { if (name === 'ready') opened = true; if (name === 'ready' && v.done.includes('ready')) look(); reached(name); },
    walks, sent, get visit() { return v; },
  };

  if (bot) return;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); send(); } });
  addEventListener('pagehide', () => { keep(); send(); });
  document.addEventListener('weavo:authchange', () => { if (me.id && !v.off) { guest = false; v.off = true; keep(); } });
  reached('open');
  Promise.resolve(window.authReady).catch(() => {}).then(() => { settle(); send(); });
})(window.Hall);
