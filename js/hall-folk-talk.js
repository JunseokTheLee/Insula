// Hall.folkTalk — talking with one of the people of the village (2026-12-28).
// The agreement is js/hall-folk-plan.js; what they say is js/hall-folk-lines.js.
// Needs i18n, common.js, auth.js (me), hall-core.js, hall-folk-plan.js,
// hall-folk-lines.js, hall-viewer.js (Hall.ui); hall-tale-plan.js and
// hall-folk-tales.js for the tales and favours. Styles: css/hall-folk-talk.css
// (.hallfk), on top of .hallp (css/hall-panels.css). Made by js/hall.js only.
//
// Hall.folkTalk.create(h) -> talk
//   h  stage, mount, row (the buttons below my doll), world, actors, sound, settings, hide, sure, walk, anyOpen, cover, uncover
//      folk() Hall.folk or null · data() Hall.folkData or undefined · room() · moving()
//      busy()           my hands are full, or somebody shows me round: no talk is begun
//      quiet()          nothing else is going on: they may say a few words when I come near
//      favours()        Hall.folkFavours' own (js/hall-folk-favours.js) or null: can(folk) -> [{ key, what }] of what could be asked of me now
//      took(key, left)  so many treats of that sort are in my bag now, null: one more than there were
//      colors(art)      ['#rrggbb'] of a picture on the wall · workOf(id) → Work or null · see(work) that picture, large, over the card
//   talk.offer(room)    the button "talk" for the one beside me, if there is room for one more in the row -> 0 | 1
//   talk.start(key) · talk.tap(key)   now, from where I stand | walk up first
//   talk.press()        what the Enter key does: true if the button was there
//   talk.isOpen · talk.close() · talk.leave() (another room) · talk.update()
//
// DORI (js/hall-dori.js) is one of Hall.folk's as far as this file goes: but it says one sentence a day, with nothing after it, and asked
// again only "…". Whoever has told that, on which day, this browser knows (weavo.folk.stone).
//
//   talk.along          { x, z } whom I talk to, for world.follow · talk.keep  what is to be seen above the card
//
// ONE EXCHANGE: a line, at most two answers, what they say to that; then "one more" or goodbye. After a second line only
// goodbye. Nothing opens by itself, nothing waits for the database: without Hall.folk there is no button, without
// Hall.folkData they simply do not remember. A line is told once: with the answer, or when I go without one.
//
// BEFORE ANY OF THAT, one of these, and never two in one talk (js/hall-tale-plan.js; Hall.taleData, js/hall-neighbour-data.js):
//   1 I have done what it asked for: it is glad, and hands me something if there is something. Nothing is said when there is nothing.
//   2 it knows the other half of what my cat has been telling: my cat's half once more, small, and then its own.
//   3 what it has asked me for, and I have not done yet: it says it once more, only because I have come to it. "I will", or "not this time", and then somebody may ask for
//     something else. Either way, and without an answer (nothing changes then), it chats on as ever. Nowhere else is it said that there is something.
//   4 it asks for something small: mostly (ASKS), so often a day (option folkFavoursPerDay), the same one not again within REST, only what favours.can says. Going without an answer is "another time".
//     Once somebody has thanked me, nobody waits for REST, and the next one I talk to asks for sure.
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
  const ASKS = 0.85;                // of the talks in which it could ask me for something, it does
  const REST = 6 * 60000;           // ms: then the same one may ask again, or make up its mind once more
  const GLAD = 1300;                // ms: a present comes no sooner than this after the words
  const BEFORE = 'weavo.folk.asked';         // what I have been asked for last, in this browser: something else next time
  const STONE = 'dori', SAID = 'weavo.folk.stone';
  const STEPS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

  function create(h) {
    const P = H.folkPlan, L = H.folkLines, T = H.folkTales, { make, icon, button, dialog, endDialog, still } = H.ui, { world, actors, sound, settings } = h, m = actors.me;
    const folk = () => h.folk() || null, data = () => h.data() || null, pop = () => sound.play('pop', 0.7), on = () => P.on(settings) && !!folk();
    const nameOf = key => P.word((P.of(key) || {}).name), jobOf = key => P.word((P.of(key) || {}).job);
    const here = key => { const f = folk(); return (f && f.here && f.here.find(o => o.key === key)) || null; }, off = o => (o ? Math.hypot(o.x - m.x, o.z - m.z) : Infinity);
    const nearest = () => { const f = folk(), n = f && f.nearest(m.x, m.z); return n && n.one ? n : null; };
    const place = () => { const r = h.room(); return !r ? null : r.kind === 'garden' ? (r.village ? 'village' : 'garden') : r.kind; };
    const sky = () => (world.sky && H.sky ? H.sky.at(settings).kind : 'clear');
    // What comes after it. (The state is one and the same object: it has to be asked for the present again.)
    function next() {
      if (!world.sky || !H.sky || !H.sky.ROUND) return null; const now = H.sky.at(settings), kind = now.kind, left = now.left, then = H.sky.at(settings, Date.now() + left * 1000 + 3000).kind; H.sky.at(settings);
      if (then !== kind) return then; const r = H.sky.ROUND, i = r.findIndex(k => k[0] === kind); return i < 0 ? null : r[(i + 1) % r.length][0];        // (held still, for trying it out)
    }

    // ==================== what they remember ====================
    let asked = null, askedBy = null;                        // once a visit, and again for whoever has signed in since
    function recall() {
      const d = data(), by = typeof me !== 'undefined' && me ? me.id || null : null; if (!d || !d.load) return Promise.resolve(null);
      if (!asked || askedBy !== by) { askedBy = by; asked = Promise.resolve().then(() => d.load()).catch(e => { console.warn('folk mind:', e); return null; }); }
      return asked;
    }
    const mind = () => { const d = data(); return (d && d.mind) || null; };
    const question = (key, one) => { let colors = null; try { colors = one && one.art && one.art.work ? h.colors(one.art) : null; } catch (e) { /* no picture yet */ } return { who: key, one, sky: sky(), next: next(), mind: mind(), room: place(), colors }; };
    // A tale and a favour are talks, too: the days we have talked are counted by them (js/hall-folk-plan.js, WARM).
    function told(key, line, answer, plain = true) {
      if (H.tipsData) H.tipsData.did('folk'); if (plain) L.heard(key, line, answer); const d = data(); if (!d || !d.talk) return;
      try { Promise.resolve(d.talk(key, line, answer || null)).catch(e => console.warn('folk talk:', e)); } catch (e) { console.warn('folk talk:', e); }
    }

    // The sentence of the stone, once a day (in Korea). A private window knows it for as long as it is open.
    const today = () => String(Math.floor((Date.now() + 9 * 36e5) / 864e5)); let spoken = null;
    const mute = () => { try { return (localStorage.getItem(SAID) || spoken) === today(); } catch (e) { return spoken === today(); } }, hush = () => { spoken = today(); try { localStorage.setItem(SAID, spoken); } catch (e) { /* private window */ } };

    // ==================== tales in two halves, favours ====================
    const tales = () => (T && H.talePlan && H.taleData) || null, myCat = () => { const k = mind(); return (k && k.facts && k.facts.cat && k.facts.cat.name) || null; };
    let thanking = false;             // it is being asked what there is for me: not a second time meanwhile
    const done = key => { const d = tales(), f = d && !thanking && H.talePlan.favours(settings) && d.favour; return f && f.done && f.folk === key ? T.favour(key, f.key) && f : null; };
    // The other half, in full: { t, work, said, rest }, or null when a word of it is missing (no cat, a picture that no longer hangs).
    function half(key) {
      const d = tales(), one = d && H.talePlan.tales(settings) && d.tale, t = one && !one.heard && one.folk === key ? T.of(one.key) : null, cat = myCat(); if (!t || t.folk !== key || !cat) return null;
      const work = t.work ? h.workOf(one.work) : null, with_ = { cat, title: work && work.title }; if (t.work && !work) return null;
      const said = T.say(t.key, 'cat', with_), rest = T.say(t.key, 'rest', with_); return said && rest ? { t, work, said, rest, cat } : null;
    }
    // What it has asked me for, when I have not done it yet.
    function owed(key) {
      const d = tales(), one = d && H.talePlan.favours(settings) && d.favour, f = one && !one.done && !one.soon && one.folk === key ? T.favour(key, one.key) : null;
      return f && (T.AGAIN || {})[key] && ['ask', 'yes', 'no'].every(p => T.text(f[p], { color: one.what, cat: myCat() })) ? { f, what: one.what } : null;
    }
    const quiet = new Map(); let sure = false;          // who asks for nothing until when (performance.now()); I have just been thanked
    function wish(key) {
      const d = tales(), judge = h.favours && h.favours(); if (!d || !judge || !judge.can || !H.talePlan.favours(settings) || !d.may(key)) return null;
      if (performance.now() < (quiet.get(key) || 0)) return null; if (!sure && Math.random() >= ASKS) { quiet.set(key, performance.now() + REST); return null; } let can = [], old = null;
      try { can = (judge.can(key) || []).map(c => ({ what: c.what == null ? null : c.what, f: T.favour(key, c.key) })).filter(c => c.f && ['ask', 'yes', 'no', 'done'].every(p => T.text(c.f[p], { color: c.what, cat: myCat() }))); } catch (e) { console.warn('folk favours:', e); }
      try { old = localStorage.getItem(BEFORE); } catch (e) { /* private window */ }
      const other = can.filter(c => c.f.key !== old), from = other.length ? other : can; return from.length ? from[Math.floor(Math.random() * from.length)] : null;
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
    let el = null, card = null, who = null, job = null, body = null, said = null, line = null, pic = null, extra = null, acts = null, timer = 0, open = null, freed = 0, waving = null;       // waving: who is saying goodbye to me just now; the camera stays on us both
    // open: { key, line, turn (0 | 1), told: false until it has been passed on, asks: what going without an answer means, owes: the tale comes with "one more", top: where the card begins, spot }
    function build() {
      el = make('section', 'hallp hallfk'); card = make('div', 'hallfk-card'); const head = make('header', 'hallfk-head'); job = make('span', 'hallfk-job'); who = make('h2'); who.id = 'hallfkName'; line = make('p', 'hallfk-line'); acts = make('div', 'hallfk-acts');
      el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', who.id); line.setAttribute('aria-live', 'polite');
      pic = make('button', 'hallfk-pic play-mount'); pic.type = 'button'; pic.hidden = true; said = make('p', 'hallfk-said'); said.hidden = true; extra = make('div', 'hallfk-extra'); extra.hidden = true; extra.setAttribute('aria-live', 'polite');
      const main = make('div', 'hallfk-main'); main.append(line, pic); body = make('div', 'hallfk-body'); body.append(said, main, extra);
      const x = button({ cls: 'h-round hallfk-x', icon: 'close', label: tr('hallClose') }, () => { pop(); close(); }); head.append(job, who, x); card.append(head, body, acts); el.append(card); h.mount.append(el);
      // A press beside the card ends it; one that began on it and slid off does not.
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
      addEventListener('resize', () => { if (open) measure(); });
    }
    const measure = () => { if (open) open.top = card.offsetTop - 14; };
    // The words, then what can be answered. Where the keyboard was on a button that goes away, it is on the first of the new ones.
    function write(text, buttons, work) {
      const held = acts.contains(document.activeElement) || pic === document.activeElement; line.textContent = text; said.hidden = extra.hidden = true; body.scrollTop = 0;
      acts.replaceChildren(...buttons); acts.dataset.n = buttons.length; picture(work); if (held) (buttons[0] || el).focus({ preventScroll: true }); measure();
    }
    function picture(work) {
      const w = work ? h.workOf(work.id) || work.full || null : null, src = w && (w.thumb || w.image) ? safeHref(w.thumb || w.image) : null; pic.hidden = !src; pic.replaceChildren(); if (!src) return;
      const im = new Image(); im.alt = ''; im.decoding = 'async'; im.onload = measure; im.onerror = () => { pic.hidden = true; measure(); }; im.src = cdnUrl(src); pic.append(im); pic.setAttribute('aria-label', tr('folkSee', { title: w.title || '' })); pic.onclick = () => { pop(); h.see(w); };
    }
    function answers(buttons) { const held = acts.contains(document.activeElement); acts.replaceChildren(...buttons); acts.dataset.n = buttons.length; if (held) buttons[0].focus({ preventScroll: true }); }
    function under(cls, ...inside) { extra.className = `hallfk-extra ${cls}`; extra.replaceChildren(...inside); extra.hidden = false; measure(); }

    // What comes first in a talk; false: nothing of the kind. Somebody I have never met says who they are before they tell me anything ("one more" is the tale, then).
    const met = key => { const k = mind(); return !!(k && k.of && k.of[key] && k.of[key].met); };
    function special() {
      if (!met(open.key) && !done(open.key)) { open.owes = !!half(open.key); return false; }
      const f = done(open.key); if (f) { thank(f); return true; } const t = half(open.key); if (t) { tell(t); return true; } const o = owed(open.key); if (o) { again(o); return true; } const w = wish(open.key); if (w) { ask(w); return true; } return false;
    }
    function tell({ t, work, said: s, rest, cat }) {
      write(rest, after(), work); const q = make('q'); q.textContent = s; said.replaceChildren(icon('cat'), q); said.hidden = false; move(t.do);
      const note = make('span'); note.textContent = L.fill(tr('folkTaleKept'), { cat }) || ''; under('kept', icon('cat'), note); later(() => tales().hear(t.key), 'tale'); if (open.key === STONE) hush(); told(open.key, `tale_${t.key}`, null, false);
    }
    function again({ f, what }) {
      const say = p => T.text(f[p], { color: what, cat: myCat() }), choose = yes => () => {
        if (!open) return; pop(); if (!yes && owed(f.folk)) { quiet.set(f.folk, performance.now() + REST); later(() => tales().drop(), 'favour'); }          // (done just now, on the bench beside it: then it stays mine)
        told(f.folk, `favour_${f.key}`, yes ? 'yes' : 'no', false); move(yes ? 'glad' : 'nod'); write(say(yes ? 'yes' : 'no'), after(), null);
      };
      write(`${T.word(T.AGAIN[f.folk])} ${say('ask')}`, [button({ cls: 'h-btn main', text: T.word(T.WILL) }, choose(true)), button({ cls: 'h-btn mint', text: T.word(T.LEAVE) }, choose(false))], null); move(f.do);
    }
    function ask({ f, what }) {
      const say = p => T.text(f[p], { color: what, cat: myCat() }); sure = false; quiet.set(f.folk, performance.now() + REST); try { localStorage.setItem(BEFORE, f.key); } catch (e) { /* private window */ }
      const counts = a => told(f.folk, `favour_${f.key}`, a, false), no = open.asks = () => later(() => tales().drop(), 'favour');
      const choose = (yes, go) => () => { if (!open || open.asks !== no) return; open.asks = null; pop(); go(); counts(yes ? 'yes' : 'no'); move(yes ? 'glad' : 'nod'); open.turn = 1; write(say(yes ? 'yes' : 'no'), after(), null); };
      write(say('ask'), [button({ cls: 'h-btn main', text: T.word(T.YES) }, choose(true, () => later(() => tales().take(f.folk, f.key, what), 'favour'))), button({ cls: 'h-btn mint', text: T.word(T.NO) }, choose(false, no))], null); move(f.do);
    }
    // Glad at once; what it gives me follows. Whoever has gone by then is handed it all the same: it says so over its head.
    async function thank(got) {
      const at = open, f = T.favour(got.folk, got.key), since = performance.now(); quiet.clear(); sure = true; open.turn = 1; write(T.text(f.done, { color: got.what, cat: myCat() }) || T.word(T.NOTICE[got.folk]), after(), null); move(f.glad); told(got.folk, `thanks_${f.key}`, null, false);
      thanking = true; const r = await Promise.resolve().then(() => tales().thanks(got.folk)).catch(e => { console.warn('folk thanks:', e); return null; }), g = r && r.gift; thanking = false; const mats = g && g.mats && H.workshopTable ? Object.entries(g.mats) : [];        // for the workshop (js/hall-workshop-plan.js): in its drawers already
      if (!g || !(g.fruits || g.treat || mats.length)) return; if (g.treat && h.took) h.took(g.treat, r.left == null ? null : r.left);
      await new Promise(go => setTimeout(go, Math.max(0, GLAD - (performance.now() - since)))); const text = T.word(T.GIFTS[got.folk][g.fruits ? 'fruits' : g.treat ? 'treat' : 'mats']), stayed = open === at; if (!stayed && (open || !here(got.folk))) return;
      move('give', mats.length ? null : { thing: g.fruits ? 'fruit' : g.treat }, got.folk); sound.play('gift', 0.8);
      if (!stayed) { const p = folk(); if (p && p.say) try { p.say(got.folk, text, REMARK); } catch (e) { console.warn('folk say:', e); } return; }
      const things = make('span', 'hallfk-things'), words = make('span'), i = g.treat && window.hallItem(g.treat); words.textContent = text; things.setAttribute('role', 'img'); things.setAttribute('aria-label', g.fruits ? tr('folkFruits', { n: g.fruits }) : i ? P.word(i.name) : mats.length ? H.workshopData.found(g.mats) : '');
      if (g.fruits) for (let n = 0; n < Math.min(g.fruits, 5); n++) things.append(icon('fruit')); else if (mats.length) for (const [k, n] of mats) for (let c = 0; c < Math.min(n, 3); c++) things.append(H.workshopTable.picture(k, 44)); else { things.append(H.ui.item(g.treat, 44)); H.ui.sheet(el); }
      under('gift', things, words); body.scrollTop = body.scrollHeight; answers([button({ cls: 'h-btn main', text: T.word(T.THANKS) }, () => { pop(); part(); })]); measure();
    }
    const later = (f, what) => { try { Promise.resolve(f()).catch(e => console.warn(`folk ${what}:`, e)); } catch (e) { console.warn(`folk ${what}:`, e); } };

    function speak() {
      if (open.key === STONE && mute()) { open.line = null; write('…', after(), null); const quiet = make('span', 'hallu-sr'); quiet.textContent = tr('folkSilent'); line.append(quiet); return true; }
      const one = here(open.key), q = { ...question(open.key, one), seed: Math.random(), last: open.line }, l = L.pick(q), text = l && L.text(l, l.say, q); if (!text) { close(); return false; }
      if (open.key === STONE) hush(); open.line = l; open.told = false; const w = L.work(l, q), full = w && one && one.art && one.art.work && String(one.art.work.id) === String(w.id) ? one.art.work : null;
      write(text, l.ask ? l.ask.map((a, i) => answer(l, a, q, i)) : after(), w && { ...w, full }); if (!l.ask) pass(); if (l.do) move(l.do); return true;
    }
    const pass = key => { if (open && open.asks) { const no = open.asks; open.asks = null; no(); } if (open && open.line && !open.told) { open.told = true; told(open.key, open.line.key, key || null); } };
    const move = (name, o, key = open && open.key) => { const f = folk(); if (f && f.once && key) try { Promise.resolve(f.once(key, name, o || undefined)).catch(() => {}); } catch (e) { console.warn('folk gesture:', e); } };
    function answer(l, a, q, i) {
      return button({ cls: `h-btn ${i ? 'mint' : 'main'}`, text: L.text(l, a.text, q) }, () => {
        if (!open || open.told) return; pop(); const back = L.text(l, a.back, q); pass(a.key); move(a.do); write(back, after(), null);
      });
    }
    function after() {
      const bye = button({ cls: 'h-btn soft', text: tr('folkBye') }, () => { pop(); part(); }); if (open.turn > 0 || open.key === STONE) return [bye];
      return [button({ cls: 'h-btn main', icon: 'talk', text: tr('folkMore') }, () => { if (!open) return; pop(); open.turn++; const t = open.owes && half(open.key); if (t) { open.line = null; tell(t); } else speak(); }), bye];
    }

    let coming = null;                // whom I have just spoken to, while it still thinks who I am
    async function start(key) {
      if (open || coming || !on() || h.moving() || h.anyOpen() || h.busy()) return; const o = here(key); if (!o) return;
      const f = folk(), room = h.room(), mine = ++turn; coming = key; f.hold(key); actors.stop(); if (!m.seat) m.face = H.util.heading(m.x, m.z, o.x, o.z);
      await Promise.race([recall(), new Promise(r => setTimeout(r, PATIENCE))]); coming = null;
      const q = here(key); if (mine !== turn || !q || h.room() !== room || h.moving() || h.anyOpen() || h.busy() || m.walking || m.path || off(q) > P.NEAR + 1) { if (!open) f.hold(null); return; }
      if (!el) build(); clearTimeout(timer); freed++; nodded.add(key); waving = null; open = { key, line: null, turn: 0, told: true, asks: null, owes: false, top: 0, spot: { x: m.x, z: m.z } }; el.dataset.who = key; who.textContent = nameOf(key); job.textContent = jobOf(key);
      el.hidden = false; h.stage.classList.add('talking'); h.cover(); if (!special() && !speak()) return; void el.offsetWidth; el.classList.add('on'); dialog(el, { onEscape: close, onKey: e => { if (!STEPS.has(e.code)) return false; close(); return true; } }); measure();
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
    const nodded = new Set(), noted = new Set(); let calm = 0, last = 0;       // whom I have come by in this visit; since when nothing else is going on
    // Once each: it has seen that I have done it; it knows more about what my cat has told me.
    function notice(key) {
      const f = done(key), d = tales(), tale = d && d.tale; if (f) { const id = `${key} ${f.key} ${f.what}`; return noted.has(id) ? null : { id, glad: true, text: T.word(T.NOTICE[key]) }; }
      const id = tale && `${key} ${tale.key}`, t = tale && tale.folk === key && !noted.has(id) ? half(key) : null, text = t && T.text(T.HINT[key], { cat: t.cat }); return text ? { id, text } : null;
    }
    function update() {
      const t = performance.now(), dt = Math.min(0.2, (t - last) / 1000); last = t; if (!on()) return;
      if (open) { const o = here(open.key); if (!o || m.walking || m.led || Math.hypot(m.x - open.spot.x, m.z - open.spot.z) > 0.5) close(); return; }
      if (coming) return; const n = nearest(); if (!n || n.d > P.PASS * 1.8) { calm = 0; return; } recall();
      const key = n.one.key, news = n.d > P.PASS ? null : notice(key); if (n.d > P.PASS || (nodded.has(key) && !news)) { calm = 0; return; } calm = h.quiet() ? calm + dt : 0; if (calm < 0.7) return;
      nodded.add(key); calm = 0; if (news) { noted.add(news.id); move(news.glad ? 'greet' : 'nod', null, key); if (folk().say) try { folk().say(key, news.text, REMARK); } catch (e) { console.warn('folk say:', e); } return; } const q = { ...question(n.one.key, n.one), seed: Math.random() }, l = L.pass(q), text = l && L.text(l, l.say, q); if (text && folk().say) try { folk().say(n.one.key, text, REMARK); } catch (e) { console.warn('folk say:', e); }
    }

    return {
      offer, start, press, tap, close, leave, update, get isOpen() { return !!open; }, get card() { return card; },
      get along() { const key = open ? open.key : !m.walking && waving, o = key && here(key); return o ? { x: o.x, z: o.z } : null; },
      get keep() { const o = open && open.top && here(open.key); return o ? { x: (o.x + m.x) / 2, y: 0, z: (o.z + m.z) / 2, top: open.top } : null; },
    };
  }

  H.folkTalk = { create, on: s => !!H.folkPlan && !!H.folkLines && H.folkPlan.on(s) };
})(window.Hall = window.Hall || {});
