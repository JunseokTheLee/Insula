// Hall.folkTalk — talking with one of the people of the village (2026-12-28).
// The agreement is js/hall-folk-plan.js; what they say is js/hall-folk-lines.js.
// Needs i18n, common.js, auth.js (me), hall-core.js, hall-folk-plan.js,
// hall-folk-lines.js, hall-viewer.js (Hall.ui). Styles: css/hall-folk-talk.css
// (.hallfk), on top of .hallp (css/hall-panels.css). Made by js/hall.js only.
//
// Hall.folkTalk.create(h) -> talk
//   h  stage, mount, row (the buttons below my doll), world, actors, sound, settings, hide, sure, walk, anyOpen, cover, uncover
//      folk() Hall.folk or null · data() Hall.folkData or undefined · room() · moving()
//      busy()           my hands are full, or somebody shows me round: no talk is begun
//      quiet()          nothing else is going on: they may say a few words when I come near
//      colors(art)      ['#rrggbb'] of a picture on the wall · workOf(id) → Work or null · see(work) that picture, large, over the card
//   talk.offer(room)    the button "talk" for the one beside me, if there is room for one more in the row -> 0 | 1
//   talk.start(key) · talk.tap(key)   now, from where I stand | walk up first
//   talk.press()        what the Enter key does: true if the button was there
//   talk.isOpen · talk.close() · talk.leave() (another room) · talk.update()
//   talk.along          { x, z } whom I talk to, for world.follow · talk.keep  what is to be seen above the card
//
// ONE EXCHANGE: a line, at most two answers, what they say to that; then "one more" or goodbye. After a second line only
// goodbye. Nothing opens by itself, nothing waits for the database: without Hall.folk there is no button, without
// Hall.folkData they simply do not remember. A line is told once: with the answer, or when I go without one.
//
// The card lies at the lower edge, on layers it keeps while it is open; its height is told to the camera, so that both of
// us stay in view above it. While it is open whatever else is down there is out of the way (.hall.talking).
"use strict";
(function (H) {
  const FADE = 220;                 // ms, as in css/hall-panels.css (.hallp)
  const PATIENCE = 1200;            // ms I wait for what they remember before they speak without it
  const LINGER = 0.4;               // m further than NEAR before the button goes: it would flicker
  const TRIES = 3;                  // they walk about: so often I follow
  const FAREWELL = 2.6, REMARK = 3.4;        // seconds
  const STEPS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

  function create(h) {
    const P = H.folkPlan, L = H.folkLines, { make, icon, button, dialog, endDialog, still } = H.ui, { world, actors, sound, settings } = h, m = actors.me;
    const folk = () => h.folk() || null, data = () => h.data() || null, pop = () => sound.play('pop', 0.7), on = () => P.on(settings) && !!folk();
    const nameOf = key => P.word((P.of(key) || {}).name), jobOf = key => P.word((P.of(key) || {}).job);
    const here = key => { const f = folk(); return (f && f.here && f.here.find(o => o.key === key)) || null; }, off = o => (o ? Math.hypot(o.x - m.x, o.z - m.z) : Infinity);
    const nearest = () => { const f = folk(), n = f && f.nearest(m.x, m.z); return n && n.one ? n : null; };
    const place = () => { const r = h.room(); return !r ? null : r.kind === 'garden' ? (r.village ? 'village' : 'garden') : r.kind; };
    const sky = () => (world.sky && H.sky ? H.sky.at(settings).kind : 'clear');

    // ==================== what they remember ====================
    let asked = null, askedBy = null;                        // once a visit, and again for whoever has signed in since
    function recall() {
      const d = data(), by = typeof me !== 'undefined' && me ? me.id || null : null; if (!d || !d.load) return Promise.resolve(null);
      if (!asked || askedBy !== by) { askedBy = by; asked = Promise.resolve().then(() => d.load()).catch(e => { console.warn('folk mind:', e); return null; }); }
      return asked;
    }
    const mind = () => { const d = data(); return (d && d.mind) || null; };
    const question = (key, one) => { let colors = null; try { colors = one && one.art && one.art.work ? h.colors(one.art) : null; } catch (e) { /* no picture yet */ } return { who: key, one, sky: sky(), mind: mind(), room: place(), colors }; };
    function told(key, line, answer) {
      L.heard(key, line, answer); const d = data(); if (!d || !d.talk) return;
      try { Promise.resolve(d.talk(key, line, answer || null)).catch(e => console.warn('folk talk:', e)); } catch (e) { console.warn('folk talk:', e); }
    }

    // ==================== the button ====================
    let by = null; const go = button({ cls: 'h-btn', icon: 'talk', text: tr('folkTalk') }, h.sure(() => { if (by) start(by); })); go.id = 'hallFolk'; go.dataset.slot = 'folk'; go.hidden = true; h.row.append(go);
    function offer(room) {
      const n = room > 0 && on() && !open && !coming && !waving && !m.led ? nearest() : null, far = n ? n.d - (n.one.key === by && !go.hidden ? LINGER : 0) : Infinity;
      by = far < P.NEAR ? n.one.key : null; if (by) { const text = L.fill(tr('folkTalkTo'), { name: nameOf(by) }); if (go.getAttribute('aria-label') !== text) go.setAttribute('aria-label', text); }
      h.hide(go, !by); return by ? 1 : 0;
    }
    function press() { if (go.hidden || !by || open) return false; start(by); return true; }

    // ==================== going there ====================
    let turn = 0;
    function tap(key, tries = TRIES) {
      if (!on() || h.moving() || h.anyOpen() || (h.busy() && off(here(key)) < P.NEAR)) return false; const o = here(key); if (!o) return false; if (off(o) < P.NEAR) { start(key); return true; }
      const f = folk(), to = (f.next && f.next(key)) || o; world.turnTo(H.util.heading(m.x, m.z, o.x, o.z)); const mine = ++turn;
      h.walk(to, () => { if (mine !== turn || h.anyOpen() || h.moving()) return; const q = here(key); if (!q) return; if (off(q) < P.NEAR + LINGER) start(key); else if (tries > 1) tap(key, tries - 1); }); return true;
    }

    // ==================== the card ====================
    let el = null, card = null, who = null, job = null, body = null, line = null, pic = null, acts = null, timer = 0, open = null, freed = 0, waving = null;       // waving: who is saying goodbye to me just now; the camera stays on us both
    // open: { key, line, turn (0 | 1), told: false until it has been passed on, top: where the card begins, spot }
    function build() {
      el = make('section', 'hallp hallfk'); card = make('div', 'hallfk-card'); const head = make('header', 'hallfk-head'); job = make('span', 'hallfk-job'); who = make('h2'); who.id = 'hallfkName'; line = make('p', 'hallfk-line'); acts = make('div', 'hallfk-acts');
      el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', who.id); line.setAttribute('aria-live', 'polite');
      pic = make('button', 'hallfk-pic play-mount'); pic.type = 'button'; pic.hidden = true; body = make('div', 'hallfk-body'); body.append(line, pic);
      const x = button({ cls: 'h-round hallfk-x', icon: 'close', label: tr('hallClose') }, () => { pop(); close(); }); head.append(job, who, x); card.append(head, body, acts); el.append(card); h.mount.append(el);
      // A press beside the card ends it; one that began on it and slid off does not.
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
      addEventListener('resize', () => { if (open) measure(); });
    }
    const measure = () => { if (open) open.top = card.offsetTop - 14; };
    // The words, then what can be answered. Where the keyboard was on a button that goes away, it is on the first of the new ones.
    function write(text, buttons, work) {
      const held = acts.contains(document.activeElement) || pic === document.activeElement; line.textContent = text; body.scrollTop = 0;
      acts.replaceChildren(...buttons); acts.dataset.n = buttons.length; picture(work); if (held) (buttons[0] || el).focus({ preventScroll: true }); measure();
    }
    function picture(work) {
      const w = work ? h.workOf(work.id) || work.full || null : null, src = w && (w.thumb || w.image) ? safeHref(w.thumb || w.image) : null; pic.hidden = !src; pic.replaceChildren(); if (!src) return;
      const im = new Image(); im.alt = ''; im.decoding = 'async'; im.onload = measure; im.onerror = () => { pic.hidden = true; measure(); }; im.src = cdnUrl(src); pic.append(im); pic.setAttribute('aria-label', tr('folkSee', { title: w.title || '' })); pic.onclick = () => { pop(); h.see(w); };
    }
    function speak() {
      const one = here(open.key), q = { ...question(open.key, one), seed: Math.random(), last: open.line }, l = L.pick(q), text = l && L.text(l, l.say, q); if (!text) { close(); return false; }
      open.line = l; open.told = false; const w = L.work(l, q), full = w && one && one.art && one.art.work && String(one.art.work.id) === String(w.id) ? one.art.work : null;
      write(text, l.ask ? l.ask.map((a, i) => answer(l, a, q, i)) : after(), w && { ...w, full }); if (!l.ask) pass(); if (l.do) move(l.do); return true;
    }
    const pass = key => { if (open && open.line && !open.told) { open.told = true; told(open.key, open.line.key, key || null); } };
    const move = name => { const f = folk(); if (f && f.once && open) try { Promise.resolve(f.once(open.key, name)).catch(() => {}); } catch (e) { console.warn('folk gesture:', e); } };
    function answer(l, a, q, i) {
      return button({ cls: `h-btn ${i ? 'mint' : 'main'}`, text: L.text(l, a.text, q) }, () => {
        if (!open || open.told) return; pop(); const back = L.text(l, a.back, q); pass(a.key); move(a.do); write(back, after(), null);
      });
    }
    function after() {
      const bye = button({ cls: 'h-btn soft', text: tr('folkBye') }, () => { pop(); part(); }); if (open.turn > 0) return [bye];
      return [button({ cls: 'h-btn main', icon: 'talk', text: tr('folkMore') }, () => { if (!open) return; pop(); open.turn++; speak(); }), bye];
    }

    let coming = null;                // whom I have just spoken to, while it still thinks who I am
    async function start(key) {
      if (open || coming || !on() || h.moving() || h.anyOpen() || h.busy()) return; const o = here(key); if (!o) return;
      const f = folk(), room = h.room(), mine = ++turn; coming = key; f.hold(key); actors.stop(); if (!m.seat) m.face = H.util.heading(m.x, m.z, o.x, o.z);
      await Promise.race([recall(), new Promise(r => setTimeout(r, PATIENCE))]); coming = null;
      const q = here(key); if (mine !== turn || !q || h.room() !== room || h.moving() || h.anyOpen() || h.busy() || m.walking || m.path || off(q) > P.NEAR + 1) { if (!open) f.hold(null); return; }
      if (!el) build(); clearTimeout(timer); freed++; waving = null; open = { key, line: null, turn: 0, told: true, top: 0, spot: { x: m.x, z: m.z } }; el.dataset.who = key; who.textContent = nameOf(key); job.textContent = jobOf(key);
      el.hidden = false; h.stage.classList.add('talking'); h.cover(); if (!speak()) return; void el.offsetWidth; el.classList.add('on'); dialog(el, { onEscape: close, onKey: e => { if (!STEPS.has(e.code)) return false; close(); return true; } }); measure();
      if (world.hand > 1.2) world.across(m, q, m.seat ? m.seat.yaw : q.seat != null ? q.seat : null, [...actors.peers.values()], true);
    }
    // Goodbye from both of us: it waves, says so over its head, and goes on with its day.
    function part() {
      if (!open) return; const { key } = open, f = folk(), b = L.bye(key, Math.random()); move('wave'); const no = freed; close(true); waving = key;
      if (b && f && f.say) try { f.say(key, L.word(b.say), FAREWELL); } catch (e) { console.warn('folk say:', e); }
      setTimeout(() => { if (no !== freed) return; waving = null; if (f === folk()) f.hold(null); }, 1800);
    }
    function close(parting) {
      if (!open) return; pass(); open = null; el.classList.remove('on'); h.stage.classList.remove('talking'); endDialog(el); timer = setTimeout(() => { el.hidden = true; acts.textContent = ''; pic.replaceChildren(); }, still() ? 0 : FADE);
      if (parting !== true) { const f = folk(); if (f) f.hold(null); } h.uncover();
    }
    function leave() { turn++; coming = waving = null; freed++; if (open) close(); h.hide(go, true); by = null; calm = 0; }

    // ==================== in passing ====================
    const nodded = new Set(); let calm = 0, last = 0;       // whom I have come by in this visit; since when nothing else is going on
    function update() {
      const t = performance.now(), dt = Math.min(0.2, (t - last) / 1000); last = t; if (!on()) return;
      if (open) { const o = here(open.key); if (!o || m.walking || m.led || Math.hypot(m.x - open.spot.x, m.z - open.spot.z) > 0.5) close(); return; }
      if (coming) return; const n = nearest(); if (!n || n.d > P.PASS * 1.8) { calm = 0; return; } recall();
      if (n.d > P.PASS || nodded.has(n.one.key)) { calm = 0; return; } calm = h.quiet() ? calm + dt : 0; if (calm < 0.7) return;
      nodded.add(n.one.key); calm = 0; const q = { ...question(n.one.key, n.one), seed: Math.random() }, l = L.pass(q), text = l && L.text(l, l.say, q); if (text && folk().say) try { folk().say(n.one.key, text, REMARK); } catch (e) { console.warn('folk say:', e); }
    }

    return {
      offer, start, press, tap, close, leave, update, get isOpen() { return !!open; }, get card() { return card; },
      get along() { const key = open ? open.key : !m.walking && waving, o = key && here(key); return o ? { x: o.x, z: o.z } : null; },
      get keep() { const o = open && open.top && here(open.key); return o ? { x: (o.x + m.x) / 2, y: 0, z: (o.z + m.z) / 2, top: open.top } : null; },
    };
  }

  H.folkTalk = { create, on: s => !!H.folkPlan && !!H.folkLines && H.folkPlan.on(s) };
})(window.Hall = window.Hall || {});
