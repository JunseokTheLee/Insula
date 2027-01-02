// Hall.tips — the tip of the day (오늘의 팁, 2027-01-02), the visitor's side of it: the card, the list of all of them in the
// menu, when the card comes by itself, and where "Try it" leads. What there is to tell, and who does what: js/hall-tips-plan.js.
// Needs i18n, common.js, auth.js, hall-core.js, hall-viewer.js (Hall.ui), hall-tips-plan.js; without hall-tips-data.js, or while
// that says the option is off, there are no tips at all. Styles: css/hall-tips.css and the menu's sheet (.hallp,
// css/hall-panels.css). Made and used by js/hall.js only.
//
// Hall.tips.on(settings) -> bool         there are tips, and everything they are made of has come
// Hall.tips.create(h) -> tips            h: as js/hall-cat-plan.js has it, THE SCREENS, and also
//     calm, member, moving, ready()      (ready as for js/hall-activity.js: nothing else is going on)
//     errand()    they have come for something: a link, a notification, back from signing in. No card on such a visit
//     pass()      the tutorial's "shall we?" steps aside · finish()  arranging ends, saved · guided()  being shown around
//     putUp('den' | 'yard', true)        there, and arranging begins · openBag(slot) · openAlbum … see lead
//     talk, tray, dance, hands, water, monster, draw, workshop, company: () => …
//   tips.arrived(is)      false: I am here, as a member; true: everything that comes up on arriving has been up (js/hall.js, arrive)
//   tips.met()            a card has come up by itself: then it is not the day for a tip · tips.watch(yes)  while yes, any card is one
//   tips.saw()            something is about to lie over the hall (cover, js/hall.js): one that nobody has pressed for came by itself
//   tips.open()           the list, from the menu
//   tips.update()         every frame: what has been done is noticed, and whether this is the moment for the card
//   tips.leave()          somebody else, or signed out · tips.resting  the card has just gone: nothing else comes by itself for a moment
//   tips.isOpen · tips.close()
//
// WHAT HAS BEEN DONE. Most of it is seen from here twice a second (look): that I lie in a bed, dance, have a house. The rest says so
// itself, in the line where it has worked, with H.tipsData.did(key): js/hall.js and the files of the garden, the shops and so on.
//
// WHAT IT MUST NEVER BECOME: a list of things to do. No number of how many are left, no bar, no reward, nothing that hurries.
"use strict";
(function (H) {
  const P = H.tipsPlan, D = () => H.tipsData, on = s => !!(P && H.tipsData && H.tipsData.on(s));
  H.tips = { on, create };
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const FIRST = 9000;               // ms after all that comes up on arriving; an activity's fruits (js/hall-activity.js) come before it
  const APART = 12000, HANDS = 3000, PAUSE = 1.8;       // ms after anything that lay over the hall; ms without a touch; s of standing still
  const OWN = 1500;                 // ms: what comes up so soon after a press has been pressed for
  const LATEST = 90000;             // ms after coming in at which arriving is over, whatever has become of it
  const WAIT = 6000;                // ms the pictures may take before the card comes without them
  const REST = 6000;
  const ICON = { tent: 'home', workshop: 'make', bed: 'sit', goods: 'shop' };      // for those without a button of their own
  // What a guest is asked to sign in for. The others they can look at, or the place itself asks them.
  const SIGN = { tent: 'atelier', bed: 'atelier', theme: 'atelier', tryout: 'atelier', draw: 'draw', album: 'album', picnic: 'picnic', tend: 'hello', pot: 'hello' };
  const YARD = ['grow', 'replant', 'gate', 'commons'];
  const SKIP = 'weavo.tips.skip', GROWN = 'weavo.tips.grown';       // { id, day }: something else came by itself that day; whose plants are known to have grown up
  const today = () => String(Math.floor((Date.now() + 9 * 36e5) / 864e5));         // (in Korea, as the database counts)
  const pause = ms => new Promise(r => setTimeout(r, ms)), now = () => performance.now();
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* this visit, then */ } }, kept = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  // Whether the two pictures of a tip can be had: each is asked for once; one that failed, again the next time.
  const pictures = new Map();
  function picture(key) {
    if (!pictures.has(key)) pictures.set(key, new Promise(r => {
      const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => r(im.naturalWidth > 0)); im.onerror = () => { pictures.delete(key); r(false); }; im.src = P.file(key);
    }));
    return pictures.get(key);
  }

  function create(h) {
    const { make, icon, button, dialog, endDialog, still } = H.ui, { mount, sound, settings, actors, world } = h, say = h.say, m = actors.me;
    let turn = 0, state = null, came = false, since = 0, last = 0, busy = 0, rest = 0, another = false, watching = false, given = false, owed = null, asking = false, looked = 0, done = new Set(), ready = null;
    const live = () => on(settings), room = () => h.room();

    // ==================== what there is ====================
    const a = () => h.atelier(), v = () => h.village(), yards = () => !!v().on && !!(H.yardData && H.yardData.hasYards(settings)), s1 = settings;
    const HAS = {
      lot: () => !!v().on, tent: () => !!a().on, bed: () => !!a().on, theme: () => !!a().on, tryout: () => !!a().on && !!(H.tryOuts && H.tryOuts.on(s1)), draw: () => !!a().on && !!(H.draw && H.draw.on(s1)),
      grow: yards, replant: yards, gate: yards, commons: () => yards() && s1.villageGifts === true, water: () => !!(H.water && H.water.on(s1)), blot: () => !!(H.blots && H.blots.on(s1)), monster: () => !!v().on && !!(H.monster && H.monster.on(s1)),
      tend: () => !!h.garden().on && s1.gardenTendEnabled === true, pot: () => !!h.garden().on && !!(H.gardenData.hasPots && H.gardenData.hasPots(s1)), workshop: () => !!(H.workshop && H.workshop.on(s1)), picnic: () => !!(H.picnic && H.picnicPlan && H.picnicPlan.on(s1)),
      goods: () => !!(H.shops && H.shops.on(s1)), folk: () => !!(H.folkTalk && H.folkTalk.on(s1)), dance: () => !!(H.dance && H.dance.on(s1) && h.tray()), album: () => !!(H.photoData && H.photoData.has(s1) && a().photo),
      cat: () => !!h.life().on, adopt: () => !!h.life().on, hands: () => !!(H.hands && H.handsOn(s1)), spot: () => !!(H.spot && H.spotOn(s1)), give: () => !!(H.furnitureGifts && H.furnitureGifts(s1) && a().on),
    };
    const has = key => { try { return HAS[key] ? HAS[key]() : false; } catch (e) { console.warn('hall tips:', key, e); return false; } };
    // Whether this member can do it now, by what is known anyway: nothing is asked for it. Not known is no.
    const house = () => { const at = v().mine; return at === undefined ? undefined : !!at; }, plants = () => h.garden().first === false, grown = () => plants() && (kept(GROWN) === String(me.id) || !!(H.fruits && H.fruits.ripe && H.fruits.ripe().length));
    function able(key) {
      if (key === 'lot') return house() === false; if (YARD.includes(key)) return house() === true && (key !== 'replant' || plants());
      if (key === 'tend') return grown(); if (key === 'pot') return plants(); if (key === 'cat') return !!(h.life().cat && h.life().cat.mine); if (key === 'adopt') return !h.life().cat; return true;
    }
    const beside = t => !t.go;      // it takes another member
    // A house, then a cat, before anything else, whoever is here (told by the user 2027-01-02). Each until it has been done or its card
    // has been up. undefined: whether I have one is not known: nothing else goes before it, so there is no card until it is.
    const FIRSTS = [['lot', () => house() !== undefined], ['adopt', () => !!h.life().cat || h.life().known === true]];
    function pick() {
      for (const [key, sure] of FIRSTS) { const t = P.of(key); if (!t || !has(key) || state.tried.has(key) || done.has(key) || state.shown.has(key)) continue; if (!sure()) return undefined; if (able(key)) return t; }
      const left = P.LIST.filter(t => !state.tried.has(t.key) && !done.has(t.key) && !state.shown.has(t.key) && has(t.key) && able(t.key));
      return (h.company() && left.find(beside)) || left.find(t => !beside(t)) || left.find(beside) || null;
    }

    // ==================== the sheet ====================
    const el = make('section', 'hallp halltp'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), back = button({ cls: 'h-round halltp-back', icon: 'back', label: tr('tipsBack') }, () => list()), top = make('div', 'halltp-top'), pill = make('span', 'halltp-pill'), title = make('h2'), body = make('div', 'hallp-body');
    el.hidden = true; el.tabIndex = -1; title.id = 'halltpTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
    top.append(pill, title); head.append(back, top, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); mount.append(el);
    let shown = '', timer = 0, seen = null, at = 0, from = null;          // shown: '' | 'card' | 'list'; at: how far down the list was, from: the tip that was pressed in it
    function show(kind, word, heading, esc, ...parts) {
      const fresh = !shown; if (!fresh) endDialog(el); if (seen) { seen.disconnect(); seen = null; } shown = kind; clearTimeout(timer); el.dataset.kind = kind; pill.textContent = word; title.textContent = heading; body.replaceChildren(...parts);
      if (fresh) { el.hidden = false; void el.offsetWidth; el.classList.add('on'); } body.scrollTop = 0; dialog(el, { onEscape: esc });
    }
    function close() {
      if (!shown) return; if (shown === 'card' && !from) rest = now() + REST; shown = ''; from = null; at = 0; if (seen) { seen.disconnect(); seen = null; }
      el.classList.remove('on'); endDialog(el); timer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); h.uncover();
    }
    // A press beside the sheet closes it: begun and ended there.
    let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    const pop = () => sound.play('pop');

    // ---------- one tip ----------
    // The button as it looks in the hall, in its own colours: those of the real one, which stands in the row below my doll.
    function sticker([pic, word, how = '']) {
      const text = tr(word), b = make('span', `halltp-press ${how}`); b.setAttribute('aria-hidden', 'true'); b.append(icon(pic)); if (how !== 'round') b.append(make('span', '', text));
      const real = !how && h.row && [...h.row.querySelectorAll('.h-btn')].find(k => k.lastElementChild && k.lastElementChild.textContent === text);
      if (real) for (const p of ['--face', '--lip']) { const c = getComputedStyle(real).getPropertyValue(p); if (c) b.style.setProperty(p, c); } return b;
    }
    // auto: it has come by itself. pics: whether its pictures are there; null: not known yet.
    function card(t, { auto = false, pics = null } = {}) {
      const two = make('div', 'halltp-two'), frames = [0, 1].map(i => {
        const f = make('figure', 'halltp-step'), pic = make('div', 'halltp-pic'), n = make('span', 'halltp-n', String(i + 1)), words = make('figcaption'); f.dataset.n = i + 1; n.setAttribute('aria-hidden', 'true');
        if (!i && t.press) pic.append(sticker(t.press)); else if (!i && t.tap) { const ring = make('i', 'halltp-ring'); ring.style.left = `${t.tap[0] * 100}%`; ring.style.top = `${t.tap[1] * 100}%`; pic.append(ring); }
        words.append(n, make('span', '', P.say(i ? t.two : t.one))); f.append(pic, words); two.append(f); return pic;
      });
      const fill = ok => { el.classList.toggle('nopic', !ok); if (ok) for (const f of frames) f.style.backgroundImage = `url("${P.file(t.key)}")`; };
      const big = make('span', 'halltp-sign'); big.append(icon((t.press && t.press[0]) || ICON[t.key] || 'sparkle')); big.setAttribute('aria-hidden', 'true');
      const acts = make('div', 'halltp-acts'), leads = !!t.go; acts.append(button({ cls: `h-btn ${leads ? 'soft' : 'main'}`, text: tr('tipsOk') }, () => { pop(); if (from) list(); else close(); }));
      if (leads) acts.append(button({ cls: 'h-btn main', text: tr('tipsGo') }, () => { pop(); close(); rest = 0; lead(t); }));
      const parts = [big, two, make('p', 'h-text halltp-text', P.say(t.text)), acts];
      if (auto) parts.push(button({ cls: 'halltp-mute', text: tr('tipsMute') }, async () => { pop(); close(); if (await mute(true)) say(tr('tipsMuted'), 6); else toast(tr('photoShownFailed')); }));
      back.hidden = !from; show('card', tr(auto ? 'tipsDay' : 'tipsOne'), P.say(t.title), () => (from ? list() : close()), ...parts);
      if (pics == null) { el.classList.remove('nopic'); picture(t.key).then(ok => { if (two.isConnected) fill(ok); }); } else fill(pics);
      if (state) state.shown.add(t.key);          // (read in the list it need not come by itself on this visit)
    }
    async function mute(is) { const r = await Promise.resolve(D().mute(is)).catch(e => { console.error('hall tips error:', e); return { ok: false }; }); if (r === false || (r && r.ok === false)) return false; if (state) state.muted = is; return true; }

    // ---------- all of them ----------
    function open() { if (!live() || h.anyOpen()) return; h.cover(); from = null; at = 0; list(); if (h.member()) learn(); }
    function list() {
      const was = from, parts = [make('p', 'halltp-sub', tr('tipsSub'))], thumbs = []; from = null;
      for (const [place, ko, en] of P.PLACES) {
        const some = P.LIST.filter(t => t.at === place && has(t.key)); if (!some.length) continue; const ul = make('ul', 'halltp-list');
        for (const t of some) {
          const li = make('li'), b = make('button', 'halltp-row'), pic = make('span', 'halltp-thumb'), words = make('span', 'halltp-words'); b.type = 'button'; b.dataset.tip = t.key; pic.setAttribute('aria-hidden', 'true'); pic.append(icon((t.press && t.press[0]) || ICON[t.key] || 'sparkle')); pic.dataset.tip = t.key;
          words.append(make('strong', '', P.say(t.title)), make('small', '', P.say(t.two))); b.append(pic, words); if (tried(t.key)) b.append(make('span', 'h-badge halltp-done', tr('tipsDone')));
          b.onclick = () => { pop(); at = body.scrollTop; from = t; card(t); }; li.append(b); ul.append(li); thumbs.push(pic);
        }
        parts.push(make('h3', '', P.say([ko, en])), ul);
      }
      const daily = make('div', 'halltp-daily'); parts.push(daily); const sw = toggle(); if (sw) daily.append(sw);
      back.hidden = true; el.classList.remove('nopic'); const y = was ? at : 0; show('list', tr('tipsMenu'), tr('tipsTitle'), () => close(), ...parts);
      body.scrollTop = y; const b = was && body.querySelector(`button[data-tip="${was.key}"]`); if (b) b.focus({ preventScroll: true });
      // The pictures of those that can be seen, and no others.
      const put = pic => picture(pic.dataset.tip).then(ok => { if (ok) { pic.style.backgroundImage = `url("${P.file(pic.dataset.tip)}")`; pic.classList.add('in'); } });
      if (!window.IntersectionObserver) { thumbs.forEach(put); return; }
      const eye = seen = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { eye.unobserve(e.target); put(e.target); } }, { root: body, rootMargin: '60px' }); for (const t of thumbs) eye.observe(t);
    }
    const tried = key => h.member() && (done.has(key) || !!(state && state.tried.has(key)));
    // Whether a card may come by itself. Not there for a guest, nor while nobody knows.
    function toggle() {
      if (!h.member() || !state || !state.ok) return null;
      const says = make('span', 'h-badge'), b = button({ cls: 'h-btn hallp-shown halltp-switch', icon: 'sun', text: tr('tipsDaily') }, async () => {
        if (b.getAttribute('aria-busy')) return; pop(); b.setAttribute('aria-busy', 'true'); const ok = await mute(!state.muted); b.removeAttribute('aria-busy'); if (ok) set(); else toast(tr('photoShownFailed'));
      }), set = () => { b.setAttribute('aria-checked', String(!state.muted)); says.textContent = tr(state.muted ? 'photoShownOff' : 'photoShownOn'); };
      b.setAttribute('role', 'switch'); says.setAttribute('aria-hidden', 'true'); b.append(says); set(); return b;
    }

    // ==================== what is known ====================
    async function learn() {
      if (!live() || !h.member()) return; const t = turn, id = me.id, r = await Promise.resolve(D().mine()).catch(e => { console.error('hall tips error:', e); return null; }); if (t !== turn || id !== me.id || !r || !r.ok) return;
      state = { ok: true, due: !!r.due, muted: !!r.muted, tried: new Set([...(r.tried || []), ...(state ? state.tried : [])]), shown: new Set([...(r.shown || []), ...(state ? state.shown : [])]) };
      // (the list has been opened before the answer was there)
      if (shown === 'list') { const sw = toggle(), box = body.querySelector('.halltp-daily'); if (sw && box && !box.firstChild) box.append(sw); for (const b of body.querySelectorAll('button[data-tip]')) if (tried(b.dataset.tip) && !b.querySelector('.halltp-done')) b.append(make('span', 'h-badge halltp-done', tr('tipsDone'))); }
    }
    function did(key) { if (done.has(key) || !h.member()) return; done.add(key); D().did(key); }
    // What I am at, or have: seen from here, so that nobody needs to say so.
    function look() {
      const w = v(), lie = m.seat && !m.hop && m.seat.lie; if (w.mine) did('lot'); if (h.life().cat) did('adopt'); if (lie) did(lie.den ? 'tent' : 'bed');
      if (h.water().on) did('water'); if (h.dance().on) did('dance'); if (h.hands().with) did('hands'); const mat = h.picnic(); if (mat && mat.on(null)) did('picnic');
      const own = w.mine && w.lots && w.here === w.mine.village && w.lots.find(l => l.lot === w.mine.lot), yard = own && own.yard;
      if (yard) { if (yard.size > 0) did('grow'); if (yard.spots) did('replant'); if (yard.house && yard.house.gate && yard.house.gate !== 'arch') did('gate'); }      // (the arch stands there without having been chosen)
      const g = h.garden(); if (g.zone && Array.isArray(g.plants) && kept(GROWN) !== String(me.id) && g.plants.some(p => p.mine && p.stage >= p.max)) keep(GROWN, String(me.id));
    }

    // ==================== the moment ====================
    const touched = e => { if (e.type !== 'pointermove' || e.buttons) busy = now(); };
    for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown']) addEventListener(kind, touched, { capture: true, passive: true });
    const skipped = () => { const k = (kept(SKIP) || '').split(' '); return k[0] === String(me.id) && k[1] === today(); };
    function met() { if (another || !h.member()) return; another = true; keep(SKIP, `${me.id} ${today()}`); }
    const raid = () => { const g = h.monster(); return !!g.on || !!(g.holds && h.rooms().some(r => g.holds(r))); };
    const may = () => !!state && !another && !given && !state.muted && (!!owed || state.due) && !h.errand();
    function moment() {
      return (came || (since && now() - since > LATEST)) && now() > ready && h.ready() && !h.anyOpen() && !h.arranging() && !document.hidden && !document.querySelector('.modal-overlay.open') && now() - last > APART && now() - busy > HANDS
        && !m.walking && !m.path && !m.hop && !m.petting && m.still > PAUSE && (!!m.seat || !h.gazing()) && !raid();
    }
    function update() {
      if (!live() || !h.member()) return; if (h.anyOpen()) { last = now(); if (!shown && watching) met(); } if (h.guided()) met(); if (!h.ready() || m.walking || m.path) busy = now();       // (what opens at the end of a walk has been pressed for)
      if (now() - looked < 450) return; looked = now(); if (!h.moving()) look();
      if (asking || shown || !may() || !moment()) return; if (skipped()) { another = true; return; } const t = owed || pick(); if (t === undefined) return; if (!t) { given = true; return; }
      // In turn with whatever else waits for a quiet moment, and only if it is one still when the pictures are there.
      const it = turn; asking = true; Promise.race([picture(t.key), pause(WAIT).then(() => false)]).then(async pics => {
        if (it !== turn || !may() || !moment()) return; if (!owed) await learn(); await h.calm(); if (it !== turn || !may() || !moment() || (!owed && (tried(t.key) || state.shown.has(t.key)))) return;
        // The database has the last word. Should something come up just while it is asked, the card waits for the next moment: it is today's already.
        if (!owed) { const yes = await D().shown(t.key); if (it !== turn) return; if (!yes) { given = true; return; } owed = t; if (!moment()) return; } owed = null; given = true; h.cover(true); from = null; card(t, { auto: true, pics }); pop();
      }).catch(e => console.error('hall tips error:', e)).finally(() => { asking = false; });
    }

    // ==================== where "Try it" leads ====================
    let way = 0;
    async function until(f, ms) { for (let i = 0; i * 100 < ms; i++) { if (f()) return true; await pause(100); } return !!f(); }
    async function lead(t) {
      const it = ++way, gone = () => it !== way; h.pass(); await pause(80); if (gone()) return;
      try {
        if (!h.member() && SIGN[t.key]) { h.ask(SIGN[t.key]); return; }
        if (h.arranging()) { h.finish(); await pause(80); } if (!await until(() => !h.moving() && !h.anyOpen(), 9000) || gone()) return;
        if (YARD.includes(t.key) && !v().home()) { await LEAD.lot(gone); if (!gone()) say(tr('shopsNoYard'), 7); return; }
        await (LEAD[t.key] || (() => {}))(gone);
      } catch (e) { console.error('hall tips error:', e); say(tr('tipsCannot'), 5); }
    }
    // Into that room, and a moment to look about. false: not now; why has been said.
    async function to(id, gone) {
      if (!id) { say(tr('tipsCannot'), 5); return false; } const there = () => room().id === id && !h.moving(); if (there()) return true;
      h.goTo(id, true); if (!await until(there, 15000)) { if (!gone()) say(tr('tipsCannot'), 5); return false; } await pause(900); return !gone() && there() && !h.anyOpen();
    }
    // Up to there; once there it is seen beside my doll, not behind it.
    const walk = (p, yaw) => { const q = world.settle(p.x, p.z, H.BODY_R), to = yaw != null ? yaw : H.util.heading(q.x, q.z, p.x, p.z), it = way; h.walk({ x: q.x, z: q.z, yaw: to }, () => { if (it === way && !h.anyOpen()) world.turnTo(to - 0.5); }); };
    const nearest = (l, x = m.x, z = m.z) => l.reduce((b, k) => (!b || Math.hypot(k.x - x, k.z - z) < Math.hypot(b.x - x, b.z - z) ? k : b), null), garden = () => H.gardenPlan.roomId(1);
    // Up to a bed or the way into a tent; without one, to where one is put up.
    async function lying(den, gone) {
      const V = H.village, yard = den && v().home(), id = yard || h.homeOf(); if (!await to(id, gone)) return; if (yard) await until(() => v().lots, 5000); if (gone()) return;
      const seats = world.seats.filter(s => s.lie && !!s.lie.den === den), lot = yard && v().mine ? V.LOTS[v().mine.lot - 1] : null, s = lot ? nearest(seats, lot.x, lot.z) : nearest(seats), mine1 = s && (!lot || Math.hypot(s.x - lot.x, s.z - lot.z) < 11);
      if (mine1) { const e = den ? world.entry(s, null) : null, f = H.util.forward(s.yaw), p = e || { x: s.x + f.x * 1.1, z: s.z + f.z * 1.1 }; walk(p, H.util.heading(p.x, p.z, s.x, s.z)); say(tr(den ? 'tipsTentHere' : 'tipsBedHere'), 6); return; }
      h.putUp(yard ? 'yard' : 'den', true); await until(() => h.arranging() || gone(), 9000); await pause(150); if (!gone() && h.arranging()) say(tr(den ? 'tipsNoTent' : 'tipsNoBed'), 9);       // (after what the arranging itself has to say)
    }
    const plant = async gone => { const g = h.garden(); if (!g.zone && !await to(garden(), gone)) return; await until(() => h.garden().zone, 3000); if (!gone()) h.garden().find(); };
    const LEAD = {
      // (A new village opens when the last one is full: so that one has a place.)
      async lot(gone) {
        const w = v(); if (w.home()) { await to(w.home(), gone); return; } const free = () => (w.lots || []).filter(l => l.state === 'free'), all = h.rooms().filter(r => r.village); if (!all.length) { say(tr('tipsCannot'), 5); return; }
        if (!(room().village && free().length) && !await to(all[all.length - 1].id, gone)) return; await until(() => w.lots, 6000); if (gone()) return;
        const one = nearest(free().map(l => ({ lot: l.lot, ...H.village.LOTS[l.lot - 1] }))); if (one) w.tap({ kind: 'lot', lot: one.lot }); else say(tr(w.lots ? 'tipsLotFull' : 'tipsCannot'), 6);
      },
      tent: gone => lying(true, gone), bed: gone => lying(false, gone), grow: () => h.putUp('yard', true), gate: () => h.putUp('yard', true), theme: () => h.putUp('den', true), tryout: () => h.putUp('den', true),
      async replant(gone) {
        if (!await to(v().home(), gone)) return; const mine1 = () => (h.garden().plants || []).filter(p => p.mine); await until(() => mine1().length, 4000); if (gone() || h.anyOpen()) return;
        const p = mine1()[0]; if (p) h.garden().tap({ kind: 'plant', plant: p }); else h.putUp('yard', true);       // (the empty places can be moved as well)
      },
      async water(gone) { if (!await to(garden(), gone)) return; const b = H.waterPlan.BASKET; walk(b.stand, b.yaw); },
      async blot(gone) { if (!h.garden().zone && !await to(garden(), gone)) return; say(tr('tipsBlot'), 7); },
      async monster(gone) { const g = h.monster(), now1 = g.holds && h.rooms().find(r => g.holds(r)), all = h.rooms().filter(r => r.village); if (await to((now1 && now1.id) || v().home() || (all[0] && all[0].id), gone) && !now1) say(tr('tipsMonster'), 8); },
      tend: plant, pot: plant, workshop: () => h.workshop().resume(), goods: () => H.shops.go('goods'), cat: () => h.life().find(),
      // Up to the nearest cat out there; the one I have claimed, if there is one by now.
      async adopt(gone) {
        if (h.life().cat) { h.life().find(); return; } const near = () => { const c = h.cats(), n = c && c.nearest(m.x, m.z); return n ? n.cat : null; };
        if (!near() && !await to(garden(), gone)) return; await until(near, 5000); if (gone() || h.anyOpen()) return; const c = near(); if (!c) { say(tr('hallCatNone'), 5); return; }
        h.visit(c, true, () => { if (!gone() && !h.anyOpen()) { world.turnTo(H.util.heading(m.x, m.z, c.x, c.z) - 0.5); say(tr('tipsAdopt'), 8); } });
      },
      async dance(gone) { const t = h.tray(); for (let i = 0; i < 25 && !t.isOpen; i++) { if (gone() || h.anyOpen()) return; t.open(); await pause(120); } if (!t.isOpen) say(tr('tipsCannot'), 5); },
      async album(gone) { if (m.walking || m.path) actors.stop(); const c = h.stage.querySelector('.hallcam'); if (!await until(() => gone() || (!!c && !c.disabled), 4000) || gone()) { if (!gone()) say(tr('tipsCannot'), 5); return; } await pause(350); if (!gone() && !h.anyOpen()) c.click(); },
      async picnic(gone) {
        const w = H.workshopData && H.workshopData.state; if (w && Number(w.lunch) > 0) { if (await to(h.garden().zone ? room().id : garden(), gone)) h.openBag('snack'); return; }
        h.workshop().resume(); await pause(200); say(tr('tipsPicnic'), 8);
      },
      async draw(gone) {
        if (!await to(h.homeOf(), gone)) return; await until(() => world.atelier && world.atelier.state, 3000); const A = H.atelierPlan, land = world.atelier; if (gone() || !land || !land.state) return;
        for (const t of land.state.things) { if (t.wall) continue; const q = A.toWorld(land.state.level, t.x, t.z), e = H.drawRoom && H.drawRoom.easelNear && H.drawRoom.easelNear(q.x, q.z); if (e && Math.hypot(e.x - q.x, e.z - q.z) < 0.1) { walk(e.stand, e.stand.yaw); return; } }
        if (h.draw().book) h.draw().book(); else say(tr('tipsCannot'), 5);          // (one can draw without an easel, too)
      },
      // To whoever of the village is nearest: here, in the hall, or out in the garden.
      async folk(gone) {
        const people = () => (h.folk() ? h.folk().here : []), go = () => { const o = nearest(people()); return !!o && h.talk().tap(o.key); }; if (go()) return;
        const f = h.folk(), rooms = f && f.where ? H.folkPlan.KEYS.map(k => (f.where(k) || {}).room).filter(id => id && h.rooms().some(r => r.id === id)) : [], id = rooms.find(r => r === garden()) || rooms.find(r => /^main/.test(r)) || rooms[0];
        if (!id) { say(tr('tipsFolk'), 6); return; } if (!await to(id, gone)) return; await until(() => people().length, 5000); if (!gone() && !h.anyOpen() && !go()) say(tr('tipsFolk'), 6);
      },
      async commons(gone) {
        if (!await to(v().home(), gone)) return; await until(() => v().lots, 5000); if (gone()) return; const took = new Set(((v().gift && v().gift.gifts) || []).map(g => g.spot)), q = nearest(H.commons.SPOTS.filter(k => !took.has(k.n)));
        if (q) walk(q); else say(tr('tipsCommonsFull'), 6);
      },
    };

    const tips = {
      get isOpen() { return !!shown; }, get resting() { return now() < rest; }, close, open, update, met,
      watch(yes) { watching = yes; }, saw() { if (live() && !shown && came && now() - busy > OWN) met(); },
      arrived(is) { came = is; if (!is) { since = now(); } else { ready = now() + FIRST; learn(); if (H.mock && h.show) test(h.show); } },
      leave() { turn++; way++; state = null; done = new Set(); came = false; since = 0; another = false; watching = false; given = false; owed = null; asking = false; rest = 0; if (shown) close(); },
      get debug() { return { get state() { return state; }, get another() { return another; }, get done() { return done; }, pick: () => state && pick(), has, able, moment, may, card: key => { h.cover(); from = null; card(P.of(key)); }, lead: key => lead(P.of(key)), look }; },
    };
    // Development: ?mock&tip=lot shows that one as it comes by itself, as soon as I am here; &tip alone the one whose turn it is.
    async function test(key) { await until(() => state && !h.anyOpen() && !h.moving(), 8000); const t = P.of(key) || (state && pick()); if (!t || h.anyOpen()) return; const pics = await Promise.race([picture(t.key), pause(WAIT).then(() => false)]); h.cover(true); from = null; card(t, { auto: true, pics }); }
    return tips;
  }
})(window.Hall);
