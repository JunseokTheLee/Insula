// Hall.blotUi — the button, the card and the lines about the tiny blots (2027-01-02). The agreement is js/hall-blot-plan.js (B); read that
// first. Needs i18n, hall-core.js, hall-viewer.js (Hall.ui), hall-blot-plan.js. Styles: css/hall-blot.css (.blt-) on top of the water
// fight's (css/hall-water.css, .wtr-): the same pistol has the same button and tank. Used by js/hall-blots.js only; knows no rules and asks nobody anything.
//
// What the agreement leaves open, and how it is here:
//   ui.update(s)         s.none: true while there is none about just now; then ui.hint() says that one may be met on a walk. May be left out
//   ui.filled(w, n, shots)   shots: how many there are now. Without a pistol in the hand (in the hall, before a picture) it is told only when the tank had been empty: whoever
//                        looks at pictures for their own sake is left in peace
//   ui.cat(n)            my cat has brought some (js/hall-water-cat.js told), as in the other two
//   ui.caught(o)         also without a pistol: the answer of the database may come after it has been put down. Which kind it was is not said: there is no list of them to fill.
//                        What an admin has switched off (blotsDaily 0, no picture fruits) is not spoken of, neither here nor on the card
//   on.stop()            at once, without asking again: nothing is lost by it
//   ui.keep              { top } css px from the top of the screen: what the camera looks at is to be seen above it · null without a pistol
//
// NEVER HERE: how many, how long, a ranking, kinds, one that got away, hurry; and to a guest not a word of fruits.
//
// ANDROID (CLAUDE.md §7): as js/hall-monster-ui.js: what the pistol needs is a layer from the moment its button is there and stays one till after it; the line (.blt-said) always is one.
// All of it comes and goes by opacity and transform. update() runs every frame and writes only what is another now.
//
// READ ALOUD (one role=status): an empty or a full pistol, and how a catch went. Never each hit.
"use strict";
(function (H) {
  H.blotUi = { create };
  const KNOWN = 'weavo.blot.known', TANK = 224;              // this browser has read the card · the canvas, pixels
  const NEWS = 2600, CATCH = 3600, FRESH = 9000, AWAY = 350;      // ms. AWAY: so long out of sight before the arrow comes: they hop in and out of it

  function create(h) {
    const P = H.blotPlan, { make, icon, button, dialog, endDialog, still } = H.ui, { stage, mount, sound } = h, on = h.on || {}, noop = () => {};
    const rules = h.rules || (P ? P.rules(h.settings || {}) : { shots: 6, daily: 0 }), member = h.member || (() => false), fruity = () => !!member() && rules.daily > 0;
    const pop = () => { try { if (sound) sound.play('pop', 0.8); } catch (e) { /* no such sound */ } };
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches, calm = () => !!h.reduced || still();
    const layer = (tag, cls) => { const n = make(tag, `wtr blt ${cls}`); mount.append(n); return n; };
    // Written only when it is another one.
    const text = (n, t) => { t = String(t); if (n.bltText !== t) { n.bltText = t; n.textContent = t; } };
    const flag = (n, name, yes) => { yes = !!yes; const k = 'blt_' + name; if (n[k] !== yes) { n[k] = yes; n.classList.toggle(name, yes); } };
    const colour = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#f0b89c');
    const blot = glad => make('i', `blt-blot${glad ? ' glad' : ''}`), sticker = name => (name === 'blot' ? blot() : name === 'glad' ? blot(true) : icon(name));

    const live = make('p', 'hallu-sr'); live.setAttribute('role', 'status'); mount.append(live);
    const tell = t => { if (live.textContent === t) live.textContent = ''; live.textContent = t; };
    const toHall = () => { const c = document.getElementById('hallCanvas'); if (c) c.focus({ preventScroll: true }); };

    // ==================== in the row ====================
    const sure = h.sure || (f => f), hide = h.hide || ((n, gone) => { n.hidden = gone; });
    const start = button({ cls: 'h-btn', icon: 'squirt', text: tr('blotArm') }, sure(() => { if (!open && !playing) (on.arm || noop)(); }));
    start.id = 'hallBlot'; start.dataset.slot = 'blot'; start.hidden = true; if (h.row) h.row.prepend(start);
    function offer(yes) { yes = !!yes && !open && !playing; if (start.hidden === yes) { hide(start, !yes); if (yes) stand(true); else rest(); } return yes; }

    // ==================== with a pistol ====================
    // One element for each thing, all of them there from the beginning.
    const top = layer('div', 'wtr-top'), stop = button({ cls: 'h-btn small wtr-stop', text: tr('blotStop') }, () => { pop(); (on.stop || noop)(); }); top.append(stop);
    // Where the nearest one is, while it cannot be seen: an arrow round its picture. A tap looks there.
    const way = layer('div', 'blt-way'), turn = make('i', 'blt-turn'), seek = make('button', 'blt-seek'); turn.append(make('i')); turn.setAttribute('aria-hidden', 'true'); seek.type = 'button'; seek.setAttribute('aria-label', tr('blotSeek')); seek.append(blot()); seek.onclick = () => (on.look || noop)(); way.append(turn, seek);
    const cat = layer('div', 'wtr-cat'), catText = make('b'); cat.setAttribute('aria-hidden', 'true'); cat.append(icon('cat'), catText);
    const fire = layer('button', 'wtr-fire'), tank = make('canvas'), gun = icon('squirt'), left = make('b', 'wtr-left', '0'); fire.type = 'button'; tank.width = tank.height = TANK; fire.append(tank, make('i', 'wtr-rim'), gun, left); fire.setAttribute('aria-label', tr('waterFire'));
    const said = layer('div', 'wtr-news blt-said'), saidPic = make('span', 'blt-pic'), saidHead = make('b'), saidText = make('span'), saidBy = make('small'), bar = make('i', 'wtr-bar'), fill = make('i'); said.setAttribute('aria-hidden', 'true'); bar.append(fill); { const w = make('div'), line = make('p'); line.append(saidText, saidBy); w.append(saidHead, line); said.append(saidPic, w, bar); }
    const ALL = [top, way, cat, fire], REACH = [top, way, fire]; for (const n of REACH) n.inert = true;
    let standing = null, rests = 0;
    function stand(yes) { if (standing === yes) return; standing = yes; for (const n of ALL) n.hidden = !yes; if (yes) { void top.offsetWidth; if (!playing) pour(0, 1, []); } }      // (measured once, so that it still fades in; a canvas has no layer before something is drawn on it)
    function rest() { clearTimeout(rests); rests = setTimeout(() => { if (!playing && !open && start.hidden) stand(false); }, 900); }

    let playing = false, open = null, was = null, down = false, saidUntil = 0, saidTimer = 0, since = 0, lostAt = 0, told = {}, keepTop = null, plenty = false, turnOf = 0; stand(false);

    function play(yes) {
      yes = !!yes; if (yes === playing) return; if (yes) stand(true); playing = yes; if (!yes) rest(); was = null; told = {}; since = performance.now(); lostAt = 0; keepTop = null; letGo(); hush();
      const had = REACH.some(n => n.contains(document.activeElement));      // (asked before they are inert: then nothing has the focus any more)
      stage.classList.toggle('wtr-on', yes); stage.classList.toggle('blt-on', yes); flag(top, 'on', yes); flag(fire, 'on', yes); flag(way, 'on', false); flag(cat, 'on', false); top.inert = fire.inert = !yes; way.inert = true;
      if (yes) { if (!start.hidden) hide(start, true); pour(0, 1, []); fire.bltSign = null; }
      // What had the focus is gone, or hidden for as long as it takes: the hall has it then, not nothing at all.
      const a = document.activeElement; if (had || !a || a === document.body || el.contains(a) || getComputedStyle(a).visibility === 'hidden') toHall();
    }

    // ---------- the large button: as in js/hall-water-ui.js ----------
    function press() { if (!playing || down) return; down = true; fire.classList.add('down'); (on.fire || noop)(true); }
    function letGo() { if (!down) return; down = false; fire.classList.remove('down'); (on.fire || noop)(false); }
    fire.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { fire.setPointerCapture(e.pointerId); } catch (x) { /* the finger is gone already */ } press(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) fire.addEventListener(t, letGo);
    fire.addEventListener('contextmenu', e => e.preventDefault());
    // (F belongs to js/hall-blots.js, whatever has the focus, and Space as long as no button has it.)
    const mine = e => e.key === 'Enter' || e.key === ' '; fire.addEventListener('keydown', e => { if (mine(e)) { e.preventDefault(); if (!e.repeat) press(); } }); fire.addEventListener('keyup', e => { if (mine(e)) letGo(); });
    addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
    addEventListener('resize', () => { keepTop = null; });

    // The paint: a layer for each shot, the next one on top, wavy. As in the water fight.
    function pour(shots, size, colors) {
      const c = tank.getContext('2d'), R = TANK / 2, r = R - 13, high = 2 * r * Math.min(1, shots / Math.max(1, size)), foot = R + r; if (!c) return;
      c.clearRect(0, 0, TANK, TANK); c.save(); c.beginPath(); c.arc(R, R, r, 0, 7); c.clip(); c.fillStyle = '#fff6e3'; c.fillRect(0, 0, TANK, TANK);
      for (let i = 0; i < shots; i++) {
        const y = foot - high * (shots - i) / shots; c.fillStyle = colour(colors[i] || colors[colors.length - 1]); c.beginPath(); c.moveTo(0, TANK); c.lineTo(0, y);
        for (let x = 0; x <= TANK; x += 8) c.lineTo(x, y + Math.sin(x / 19 + i * 2.1) * (i ? 2.5 : 5)); c.lineTo(TANK, TANK); c.fill();
      }
      c.restore(); c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(255,253,247,.85)'; c.beginPath(); c.arc(R, R, r - 17, 3.5, 4.25); c.stroke();
    }

    // ---------- every frame ----------
    function update(s) {
      if (!playing || !s) return; const w = was || {}, now = performance.now(); was = s;
      const away = Number.isFinite(s.way); if (!away) lostAt = 0; else if (!lostAt) lostAt = now;
      const show_ = away && now - lostAt >= AWAY; flag(way, 'on', show_); if (way.inert === show_) { if (!show_ && way.contains(document.activeElement)) toHall(); way.inert = !show_; }
      if (away) { const a = s.way.toFixed(2); if (turn.bltA !== a) { turn.bltA = a; turn.style.transform = `translateZ(0) rotate(${a}rad)`; } }
      // The colours come as a new list every time: compared by what is in it.
      const shots = Math.max(0, Math.round(s.shots || 0)), sign = `${shots}/${s.tank}/${(s.colors || []).slice(0, shots).join()}`;
      if (fire.bltSign !== sign) { if (w.shots > shots) kick(); fire.bltSign = sign; pour(shots, s.tank, s.colors || []); text(left, shots); flag(fire, 'empty', !shots); }
      flag(fire, 'aim', s.aim && shots > 0);
      const soak = Math.min(1, s.soak || 0);
      if (!shots && soak <= 0.02) { if (!told.empty && w.shots > 0) { told.empty = true; tell(tr('blotEmpty')); } } else if (shots) told.empty = false;
      if (shots >= s.tank) { if (!told.full) { told.full = true; if (w.shots != null) tell(tr('blotFull')); } } else told.full = false;
      // Before an easel. What has just been filled, brought or caught is read before that.
      if (now >= saidUntil) { if (soak > 0.02) { say('drop', '', tr('waterSoaking')); flag(said, 'soaks', true); flag(said, 'on', true); } else if (said.blt_on) hush(); }
      if (said.blt_soaks) { const k = Math.max(0.004, Math.round(soak * 60) / 60); if (fill.bltK !== k) { fill.bltK = k; fill.style.transform = `scaleX(${k})`; } }
      const c = s.cat, comes = !!c && typeof c === 'object' && c.in != null; flag(cat, 'on', comes); if (comes) text(catText, Math.max(0, Math.ceil(c.in)));
    }
    function kick() { if (!calm() && gun.animate) gun.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(6px,2px,0) rotate(7deg)' }, { transform: 'translate3d(0,0,0)' }], { duration: 200, easing: 'ease-out' }); }

    // ---------- a word, at the top ----------
    function say(pic, head, t, by = '') { if (saidPic.bltPic !== pic) { saidPic.bltPic = pic; saidPic.replaceChildren(sticker(pic)); } text(saidHead, head); text(saidText, t); text(saidBy, by); }
    function hush() { clearTimeout(saidTimer); saidUntil = 0; flag(said, 'on', false); }
    function tidings(pic, head, t, by, ms = NEWS) { say(pic, head, t, by); flag(said, 'soaks', false); flag(said, 'on', true); saidUntil = performance.now() + ms; clearTimeout(saidTimer); saidTimer = setTimeout(hush, ms); }
    function filled(work, added, shots) { if (!(added > 0) || (!playing && !(shots <= added))) return; tidings('drop', tr('waterPlus', { n: added }), tr('waterFrom', { title: (work && work.title) || tr('hallUntitled') }), (work && work.artistName) || tr('anonymous')); }
    function catBrings(n) { if (playing && n > 0) tidings('cat', tr('waterPlus', { n }), tr('waterCatBrings')); }
    // How a catch went. That today's fruits have all been given is said once in a visit.
    function caught(o) {
      const { fruits = null, reason = null } = o || {}; let pic = 'glad', t = null;
      if (fruity()) {
        if (fruits > 0) { pic = 'fruit'; t = tr(fruits === 1 ? 'blotFruit' : 'blotFruits', { n: fruits }); }
        else if (reason === 'daily' && !plenty) { plenty = true; pic = 'fruit'; t = tr('blotDaily'); }
        else if (reason === 'lost') t = tr('blotLost');
      }
      if (!t) t = tr(`blotGlad${1 + turnOf++ % 3}`); tidings(pic, '', t, '', CATCH); tell(t);
    }

    // The line at the lower edge (the hall's own), for whoever does not know what to do now.
    function hint() {
      if (!playing || !was || was.soak > 0.02) return null; if (!(was.shots > 0)) return tr('blotEmpty');
      if (was.none) return tr('blotNone'); return performance.now() - since < FRESH ? tr(keys ? 'waterHowKeys' : 'waterHow') : null;
    }

    // ==================== the card: once ====================
    // Whatever closes it, except its button, means "no".
    const el = make('section', 'hallp wtr-veil blt-veil'); el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'bltTitle'); mount.append(el);
    const sheet = make('div', 'wtr-card blt-card h-card'); el.append(sheet); let gone = 0;
    el.addEventListener('click', e => { if (e.target === el && open) open.done(false); });
    const known = () => { try { return !!localStorage.getItem(KNOWN); } catch (e) { return false; } };      // (private mode: told again)
    function card() {
      if (known()) return Promise.resolve(true); if (open) open.done(false); clearTimeout(gone); stand(true);
      return new Promise(answer => {
        const it = open = { done(v) { if (open !== it) return; open = null; rest(); if (v) try { localStorage.setItem(KNOWN, '1'); } catch (e) { /* as above */ } el.classList.remove('on'); endDialog(el); gone = setTimeout(() => { if (!open) { el.hidden = true; sheet.replaceChildren(); } }, still() ? 0 : 230); answer(v); } };
        const head = make('div', 'wtr-head'), t = make('h2', '', tr('blotTitle')), scroll = make('div', 'wtr-body'), tiles = make('ul', 'wtr-how'), foot = make('div', 'wtr-feet'); t.id = 'bltTitle';
        head.append(blot(), t, button({ cls: 'h-round wtr-x', icon: 'close', label: tr('hallClose') }, () => it.done(false)));
        const tile = (tint, key, ...pics) => { const li = make('li'), p = make('span', `wtr-pic blt-two ${tint}`); p.append(...pics.map(sticker)); li.append(p, make('strong', '', tr(key)), make('span', '', tr(`${key}Text`, { n: rules.shots || 6 }))); tiles.append(li); };
        tile('pink', 'blotHow1', 'picture', 'drop'); tile('blue', 'blotHow2', 'blot', 'squirt'); if (fruity()) tile('mint', 'blotHow3', 'glad', 'fruit'); else tile('mint', 'blotHow4', 'glad', 'sparkle');
        scroll.append(tiles, make('p', 'wtr-note', tr('blotKind'))); if (keys) scroll.append(make('p', 'wtr-note', tr('waterKeys')));
        foot.append(button({ cls: 'h-btn soft', text: tr('waterLater') }, () => { pop(); it.done(false); }), button({ cls: 'h-btn main', text: tr('waterStart') }, () => { pop(); it.done(true); }));
        sheet.replaceChildren(head, scroll, foot); el.hidden = false; void el.offsetWidth; el.classList.add('on'); if (!start.hidden) hide(start, true); dialog(el, { onEscape: () => it.done(false) });
      });
    }

    return {
      offer, card, play, update, filled, caught, cat: catBrings, hint,
      get keep() { if (!playing) return null; if (keepTop === null) keepTop = Math.round(fire.getBoundingClientRect().top - stage.getBoundingClientRect().top - 12); return { top: keepTop }; },
      get isOpen() { return !!open; }, close() { if (open) open.done(false); },
      get state() { return { playing, down, open: !!open, said: said.blt_on ? saidText.bltText : null }; },       // for tests
    };
  }
})(window.Hall);
