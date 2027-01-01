// Hall.monsterUi — the buttons, cards and lines about the blot that eats colours (2027-01-01). The agreement is js/hall-monster-plan.js (C);
// read that first. Needs i18n, common.js (toast), hall-core.js, hall-viewer.js (Hall.ui), hall-monster-plan.js.
// Styles: css/hall-monster.css (.mst-) on top of the water fight's (css/hall-water.css, .wtr-): the same pistol has the same button, tank
// and clock. The sticker hi-monster is in css/hall-icons.css. Used by js/hall-monster.js only; knows no rules and asks nobody anything.
//
// What the agreement leaves open, and how it is here:
//   create(h)            h.rules: monsterPlan.rules(settings), worked out here when left out
//   place                'village' (left out: that) | 'garden' | 'hall': where it is just now (js/hall-monster-plan.js, "in the garden, and from there into the hall"). In the garden and the hall nothing turns
//                        grey: no word of it there, and getting away is no penalty
//   ui.news({ kind, left, far, id, place })   may be called every frame. far: I am not where it is. left: seconds till this is over ('come': till it lands, 'here': till it goes, 'grey':
//                        till the colours are back by themselves). id: the appearance's. With it what was put away stays away, also after a reload; without it till the next
//                        appearance, as far as one can tell. Silent during a round: there the round has its own words, but for one thing:
//                        it has gone into the hall and I, pistol in hand or not, am still outside ('here', place 'hall', far). That stays till I have followed (the button: on.go), or till news(null)
//   ui.update({ place, left })  place: where I am at it (the hall has no easels: its hints speak of the walls). left: seconds till the end, as game.left; before it lands the clock shows how long till then. stains: how many, or the list of bools
//                        total, gather: those of this one (an admin's call has its own), else those of the rules
//                        way: where it is from where the camera looks: 0 ahead, π / 2 to the right; null while it can be seen. on.look() the picture has been tapped
//   ui.card(rules, wash, place) once read: true at once, without a card. That of the garden and the hall is another than that of a village
//   ui.over(o)           o.place as above. how: also 'clean', the last stain is gone. prize: left out, or monsterFruits 0, or no picture fruits at all: no word of them
//                        -> 'wash' (the button of the card after it got away) | 'close'
//   ui.signUp(wash)      -> bool; on.join() has been called then
//   ui.menu()            a switch for the menu (.hallp-doing). Shown only once ui.muted(bool) has said which way it stands
//   ui.keep              { top } css px from the top of the screen: what the camera looks at is to be seen above it · null while nothing is on
//   ui.asks              the banner is on the screen
//
// NEVER HERE: names, a ranking, who hit how often, a word of blame. What is not given is not promised (monsterFruits, monsterGreyHours 0).
//
// ANDROID (CLAUDE.md §7): as js/hall-water-ui.js: whatever a round needs is a layer before it begins (from the card on) and stays one till after it; the banner always is
// one. All of it comes and goes by opacity and transform. update() and news() write only what is another now.
//
// READ ALOUD (one role=status): a piece of news, it lands, an empty or full pistol, the last half minute. Never each hit.
"use strict";
(function (H) {
  H.monsterUi = { create };
  const KNOWN = 'weavo.monster.known', HEARD = 'weavo.monster.news';        // what this browser has read · the news put away, the last of them
  const TANK = 224, FACE = 176;                                             // the canvases, pixels
  const NEWS = 2600, WET = 620, SURE = 3500, LAST = 30, FRESH = 9000;       // ms, and s
  const STAY = { far: 30, near: 9 };                                        // s the banner stays by itself; while something lies over it these do not count
  const ORDER = { come: 0, here: 1, won: 2, lost: 2, grey: 3 };
  const PAINT = ['#ff9b82', '#ffd97a', '#a4d8ae', '#9fd0e6', '#c9b6ec'];    // what it fills up with besides my own colours

  function create(h) {
    const P = H.monsterPlan, { make, icon, button, dialog, endDialog, still } = H.ui, { stage, mount, sound } = h, on = h.on || {}, noop = () => {};
    const rules = h.rules || (P ? P.rules(h.settings || {}) : { total: 600, gather: 180, fruits: 0, greyHours: 0, shots: 6 });
    const play_ = (name, k) => { try { if (sound) sound.play(name, k); } catch (e) { /* no such sound */ } };
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches, calm = () => !!h.reduced || still();
    const layer = (tag, cls) => { const n = make(tag, `wtr mst ${cls}`); mount.append(n); return n; };
    // Written only when it is another one.
    const text = (n, t) => { t = String(t); if (n.mstText !== t) { n.mstText = t; n.textContent = t; } };
    const flag = (n, name, yes) => { yes = !!yes; const k = 'mst_' + name; if (n[k] !== yes) { n[k] = yes; n.classList.toggle(name, yes); } };
    const attr = (n, name, v) => { v = String(v); const k = 'mstA_' + name; if (n[k] !== v) { n[k] = v; n.setAttribute(name, v); } };
    const pic_ = (n, name) => { if (n.mstPic !== name) { n.mstPic = name; n.className = name === 'ink' ? 'mst-drop' : `hi hi-${name}`; } };
    const colour = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#f0b89c');
    const read = key => { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };       // (private mode: told again)
    const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* as above */ } };
    const clockOf = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    const lasting = hours => (hours === 24 ? tr('monsterADay') : tr(hours === 1 ? 'monsterHour' : 'monsterHours', { n: hours }));
    const fruity = () => { const s = h.settings || {}; return s.gardenEnabled === true && s.gardenFruitEnabled === true; };      // without picture fruits none is promised, and none waits in the yards

    const live = make('p', 'hallu-sr'); live.setAttribute('role', 'status'); mount.append(live);
    const tell = t => { if (live.textContent === t) live.textContent = ''; live.textContent = t; };

    // ==================== in the row ====================
    const sure = h.sure || (f => f), hide = h.hide || ((n, gone) => { n.hidden = gone; });
    const start = button({ cls: 'h-btn', icon: 'squirt', text: tr('monsterArm') }, sure(() => { if (!open && !playing) (on.arm || noop)(); })), startPic = start.firstElementChild, startText = start.lastElementChild;
    start.id = 'hallMonster'; start.dataset.slot = 'monster'; start.hidden = true; if (h.row) h.row.prepend(start);
    function offer(v) {
      const yes = !!v && !open && !playing; if (yes) { pic_(startPic, v.wash ? 'drop' : 'squirt'); text(startText, tr(v.wash ? 'monsterWash' : 'monsterArm')); }
      if (start.hidden === yes) { hide(start, !yes); if (yes) stand(true); else rest(); } return yes;      // (a round may begin without a card: its layers are there by now)
    }

    // ==================== the banner, wherever I am ====================
    const ban = layer('section', 'mst-news h-card'), banPic = icon('monster'), banBox = make('div'), banText = make('b'), banSub = make('small'), banGo = button({ cls: 'h-btn small main', text: tr('monsterGo') }, () => { play_('pop', 0.8); if (up) { note(up.key); down_(); } (on.go || noop)(); });
    banBox.append(banText, banSub); ban.append(banPic, banBox, banGo, button({ cls: 'h-round mst-x', icon: 'close', label: tr('hallClose') }, putAway)); const goText = banGo.lastElementChild || banGo; ban.setAttribute('role', 'group'); ban.setAttribute('aria-label', tr('monsterName'));
    let up = null, latest = null, heard = new Set(read(HEARD).map(String)), banTimer = 0, banLeft = 0; const spent = new Map();      // spent: seconds still left of what has been interrupted · up: the key of what is on the screen · latest: the kind last told of
    const inHall = v => v.place === 'hall' && v.kind === 'here', kindOf = v => (inHall(v) ? 'here-hall' : v.kind), keyOf = v => `${v.id || ''}:${kindOf(v)}:${v.far ? 'far' : 'near'}`, known = v => heard.has(keyOf(v)) || heard.has(`${v.id || ''}:${kindOf(v)}`);      // (that it has gone into the hall is a piece of news of its own)
    function note(key) { heard.add(key); const list = [...heard].filter(k => !k.startsWith(':')); while (list.length > 16) heard.delete(list.shift()); write(HEARD, list); }
    function banner(yes) {
      if (!yes && ban.contains(document.activeElement)) { const c = document.getElementById('hallCanvas'); if (c) c.focus({ preventScroll: true }); }
      flag(ban, 'on', yes); flag(stage, 'mst-told', yes); for (const n of ban.querySelectorAll('button')) n.tabIndex = yes ? 0 : -1; attr(ban, 'aria-hidden', !yes); clearInterval(banTimer); ban.inert = yes && covered(); if (yes) banTimer = setInterval(wait, 1000);
    }
    // Its seconds run only while it can be seen: not in a pocket, nor below a card or a large picture, nor during a water fight (css/hall-monster.css).
    const covered = () => stage.matches(up && up.follow ? '.dressing,.changing,.arranging' : '.wtr-on,.wtr-asks,.dressing,.changing,.arranging');
    function wait() { if (!up) return; const c = covered(); if (ban.inert !== c) ban.inert = c; if (c || document.hidden || ban.parentElement.closest('[inert]') || stage.querySelector(':is(.hallp,.hallv,.hallc).on') || up.follow) return; if (--banLeft <= 0) { const u = up; down_(); if (ORDER[u.kind] < 2) heard.add(u.key); else note(u.key); if (u.kind === 'lost') note(`${u.id}:grey:far`); } }      // (what goes on is told again after a reload, what is over is not)
    function down_() { if (!up) return; spent.set(up.key, banLeft); up = null; flag(ban, 'follow', false); banner(false); }
    // Put away by hand: not again, neither here nor there. (Gone to: there it is told once more, with what can be done.)
    function putAway() { if (!up) return; note(`${up.id}:${up.what}`); if (up.far && up.what === 'here') note(`${up.id}:here-hall`); if (up.kind === 'lost') note(`${up.id}:grey:far`); down_(); }
    function news(v) {
      const follow = !!v && !!playing && inHall(v) && !!v.far; if (!v || (playing && !follow) || open || !(v.kind in ORDER) || ((v.kind === 'grey') && !rules.greyHours)) { down_(); return; }
      // Without an id: what comes before what was told of last is another appearance.
      if (latest !== v.kind) { if (latest && ORDER[v.kind] < ORDER[latest]) { for (const k of [...heard]) if (k.startsWith(':')) heard.delete(k); for (const k of [...spent.keys()]) if (k.startsWith(':')) spent.delete(k); } latest = v.kind; }
      if (follow ? heard.has(`${v.id || ''}:here-hall`) : known(v)) { down_(); return; }      // (in a round only what I have put away myself stays away)
      const key = keyOf(v), fresh = !up || up.key !== key, [main, sub] = words(v); text(banText, main); text(banSub, sub);
      if (!fresh && up.follow === follow) return;
      up = { key, id: v.id || '', kind: v.kind, what: kindOf(v), far: !!v.far, follow }; flag(ban, 'follow', follow); pic_(banPic, v.kind === 'won' ? 'heart' : 'monster'); banGo.hidden = !v.far || (v.kind === 'lost' && !(greys(v.place) && rules.greyHours)); text(goText, tr(v.place === 'hall' ? 'monsterFollow' : v.place === 'garden' ? 'monsterGoGarden' : 'monsterGo')); flag(ban, 'far', !banGo.hidden); ban.dataset.kind = v.kind;
      const back = spent.get(key); banLeft = back || (banGo.hidden ? STAY.near : STAY.far); banner(true); if (!back) { tell(main); if (v.kind !== 'grey') play_('pop', 0.6); }
    }
    // Where it is said in other words than in a village: first what the key ends in, then for which of them. The rest is the same.
    const OTHER = { garden: ['Garden', 'comeFar', 'hereFar', 'wonFar', 'lostFar'], hall: ['Hall', 'hereFar', 'hereNear', 'wonFar', 'wonNear', 'lostFar', 'lostNear'] }, greys = place => place !== 'garden' && place !== 'hall';
    function words(v) {
      const left = Number(v.left), min = Number.isFinite(left) && left > 0 ? Math.max(1, Math.ceil(left / 60)) : 0, k0 = `monsterNews_${v.kind}${v.far ? 'Far' : 'Near'}`, k = OTHER[v.place] && OTHER[v.place].includes(k0.slice(12)) ? k0 + OTHER[v.place][0] : k0, bow = greys(v.place) ? 'monsterBow' : 'monsterBowGarden';
      if (v.kind === 'come') return [tr(k), min ? tr('monsterInMinutes', { n: min }) : ''];
      if (v.kind === 'here') return [tr(k), min ? tr('monsterMinutesLeft', { n: min }) : ''];
      if (v.kind === 'won') return [tr(k), tr(bow)];
      if (v.kind === 'lost') return [tr(k), rules.greyHours && greys(v.place) ? tr('monsterWashBack') : tr('monsterNothingLost')];
      return [tr(k), tr('monsterWashBack')];
    }

    // ==================== a round ====================
    // One element for each thing, all of them there from the beginning.
    const wet = layer('div', 'wtr-wet mst-ink'); wet.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 10; i++) wet.append(make('i'));
    const top = layer('div', 'wtr-top'), clock = make('span', 'wtr-clock'), clockPic = icon('clock'), secs = make('b', '', '0:00'), stop = button({ cls: 'h-btn small wtr-stop', text: tr('waterStop') }, ask);
    clock.append(clockPic, secs); clock.setAttribute('role', 'timer'); clock.setAttribute('aria-live', 'off'); top.append(clock, stop);
    // It itself, small and round: the colours rise in it. No number for eyes; for ears it is how far we have come.
    const blob = layer('div', 'mst-blob'), face = make('canvas'), crowd = make('span', 'mst-crowd'), crowdN = make('b', '', '1'); face.width = face.height = FACE; face.setAttribute('role', 'progressbar'); face.setAttribute('aria-label', tr('monsterFilled')); face.setAttribute('aria-valuemin', '0'); face.setAttribute('aria-valuemax', '100');
    crowd.append(icon('people'), crowdN); crowd.setAttribute('role', 'img');
    // Where it is, while it cannot be seen: an arrow round the picture. A tap on the picture looks there. Washing, it is the nearest stain, and a drop of ink instead of the face.
    const way = make('i', 'mst-way'), seek = make('button', 'mst-seek'); way.append(make('i')); way.setAttribute('aria-hidden', 'true'); seek.type = 'button'; seek.setAttribute('aria-label', tr('monsterSeek')); seek.append(make('span', 'mst-drop')); seek.onclick = () => (on.look || noop)(); blob.append(way, face, crowd, seek);
    const said = layer('div', 'wtr-news'), saidPic = icon('drop'), saidHead = make('b'), saidText = make('span'), saidBy = make('small'), bar = make('i', 'wtr-bar'), fill = make('i'); said.setAttribute('aria-hidden', 'true'); bar.append(fill); { const w = make('div'), line = make('p'); line.append(saidText, saidBy); w.append(saidHead, line); said.append(saidPic, w, bar); }
    const cat = layer('div', 'wtr-cat'), catText = make('b'); cat.setAttribute('aria-hidden', 'true'); cat.append(icon('cat'), catText);
    const fire = layer('button', 'wtr-fire'), tank = make('canvas'), gun = icon('squirt'), left = make('b', 'wtr-left', '0'); fire.type = 'button'; tank.width = tank.height = TANK; fire.append(tank, make('i', 'wtr-rim'), gun, left); fire.setAttribute('aria-label', tr('waterFire'));
    const HUD = [top, blob, said, cat, fire], ALL = [...HUD, wet], REACH = [top, fire, seek]; for (const n of REACH) n.inert = true;
    let standing = null, rests = 0;
    function stand(yes) { if (standing === yes) return; standing = yes; for (const n of ALL) n.hidden = !yes; if (!yes) return; void top.offsetWidth; if (!playing) { pour(tank, TANK, 0, 1, []); look(0, 1); } }      // (measured once, so that it still fades in; a canvas has no layer before something is drawn on it)
    function rest() { clearTimeout(rests); rests = setTimeout(() => { if (!playing && !open && start.hidden) stand(false); }, 900); }

    let playing = null, open = null, was = null, down = false, sureUntil = 0, sureTimer = 0, saidUntil = 0, saidTimer = 0, wetTimer = 0, since = 0, told = {}, mixed = [], keepTop = null; stand(false);

    function play(kind) {
      kind = kind === 'fight' || kind === 'wash' ? kind : null; if (kind === playing) return; const before = playing;
      if (kind) stand(true); else rest(); playing = kind; was = null; told = {}; since = performance.now(); mixed = []; keepTop = null; unsure(); letGo(); hush();
      const had = REACH.some(n => n.contains(document.activeElement));      // (asked before they are inert: then nothing has the focus any more)
      stage.classList.toggle('wtr-on', !!kind); stage.classList.toggle('mst-on', !!kind); flag(top, 'wash', kind === 'wash'); flag(blob, 'wash', kind === 'wash'); if (kind) { attr(seek, 'aria-label', tr(kind === 'wash' ? 'monsterSeekStain' : 'monsterSeek')); face.setAttribute('aria-hidden', String(kind === 'wash')); crowd.setAttribute('aria-hidden', String(kind === 'wash')); }
      for (const n of HUD) n.classList.toggle('on', !!kind && n !== said && n !== cat); cat.mstOn = false; for (const n of REACH) n.inert = !kind;
      if (kind) { if (!before) { down_(); if (!start.hidden) hide(start, true); } attr(clock, 'aria-label', tr(kind === 'wash' ? 'monsterStains' : 'monsterClock')); pour(tank, TANK, 0, 1, []); fire.mstSign = null; look(0, 1); }
      else wet.classList.remove('on');
      // What had the focus is gone, or hidden for as long as it takes (the name of the room, js/hall.js puts it there): the hall has it then, not nothing at all.
      const a = document.activeElement; if (had || !a || a === document.body || el.contains(a) || getComputedStyle(a).visibility === 'hidden') { const c = document.getElementById('hallCanvas'); if (c) c.focus({ preventScroll: true }); }
    }

    // ---------- the large button: as in js/hall-water-ui.js ----------
    function press() { if (!playing || down) return; down = true; fire.classList.add('down'); (on.fire || noop)(true); }
    function letGo() { if (!down) return; down = false; fire.classList.remove('down'); (on.fire || noop)(false); }
    fire.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { fire.setPointerCapture(e.pointerId); } catch (x) { /* the finger is gone already */ } press(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) fire.addEventListener(t, letGo);
    fire.addEventListener('contextmenu', e => e.preventDefault());
    // (F belongs to js/hall-monster.js, whatever has the focus, and Space as long as no button has it.)
    const mine = e => e.key === 'Enter' || e.key === ' '; fire.addEventListener('keydown', e => { if (mine(e)) { e.preventDefault(); if (!e.repeat) press(); } }); fire.addEventListener('keyup', e => { if (mine(e)) letGo(); });
    addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
    addEventListener('resize', () => { keepTop = null; });

    // Paint in a round thing, a layer for each colour, wavy on top.
    function waves(c, R, r, high, colors) {
      const foot = R + r, n = colors.length;
      for (let i = 0; i < n; i++) { const y = foot - high * (n - i) / n; c.fillStyle = colour(colors[i]); c.beginPath(); c.moveTo(0, 2 * R); c.lineTo(0, y); for (let x = 0; x <= 2 * R; x += 8) c.lineTo(x, y + Math.sin(x / 19 + i * 2.1) * (i ? 2.5 : 5)); c.lineTo(2 * R, 2 * R); c.fill(); }
    }
    function pour(canvas, size, shots, most, colors) {
      const c = canvas.getContext('2d'), R = size / 2, r = R - 13; if (!c) return;
      c.clearRect(0, 0, size, size); c.save(); c.beginPath(); c.arc(R, R, r, 0, 7); c.clip(); c.fillStyle = '#fff6e3'; c.fillRect(0, 0, size, size);
      if (shots) waves(c, R, r, 2 * r * Math.min(1, shots / Math.max(1, most)), Array.from({ length: shots }, (_, i) => colors[i] || colors[colors.length - 1]));
      c.restore(); c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(255,253,247,.85)'; c.beginPath(); c.arc(R, R, r - 17, 3.5, 4.25); c.stroke();
    }
    // The blot: a soft ash-grey shape with two large eyes and a wide mouth. The more colour, the wider it opens them.
    function shape(c, R, r) { const n = 60; c.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = r * (1 - 0.035 * Math.cos(a * 2) - 0.045 * Math.cos(a) + 0.02 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 7)), x = R + Math.sin(a) * k, y = R - Math.cos(a) * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); }
    function look(done, stage_) {
      const c = face.getContext('2d'), S = FACE, R = S / 2, r = R - 16; if (!c) return; c.clearRect(0, 0, S, S); c.lineJoin = c.lineCap = 'round';
      shape(c, R, r); c.lineWidth = 20; c.strokeStyle = '#fffdf7'; c.stroke(); c.save(); shape(c, R, r); c.clip(); c.fillStyle = '#aaa1ab'; c.fillRect(0, 0, S, S);
      if (done > 0) { const own = mixed.slice(-4), all = [...own, ...PAINT.filter(k => !own.includes(k))].slice(0, 5); waves(c, R, r * 1.05, 2.1 * r * Math.min(1, Math.max(0.05, done)), all); }
      c.restore(); shape(c, R, r); c.lineWidth = 7; c.strokeStyle = '#5a3f30'; c.stroke();
      const e = 17 + stage_ * 1.5, y = R - 14; for (const d of [-1, 1]) { const x = R + d * 23; c.beginPath(); c.arc(x, y, e, 0, 7); c.fillStyle = '#fffdf7'; c.fill(); c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(x - d * 3, y + 2, 7.5, 0, 7); c.fillStyle = '#5a3f30'; c.fill(); }
      c.beginPath(); c.ellipse(R, R + 27, 22, 5 + stage_ * 3.5, 0, 0, 7); c.fillStyle = '#7d4a4e'; c.fill(); c.lineWidth = 5; c.stroke();
    }

    // ---------- leaving ----------
    function ask() { if (playing === 'wash' || performance.now() < sureUntil) { unsure(); (on.stop || noop)(); return; } sureUntil = performance.now() + SURE; text(stop, tr('waterStopSure')); stop.classList.add('sure'); clearTimeout(sureTimer); sureTimer = setTimeout(unsure, SURE); }
    function unsure() { clearTimeout(sureTimer); sureUntil = 0; text(stop, tr('waterStop')); stop.classList.remove('sure'); }

    // ---------- every frame ----------
    const early = s => playing === 'fight' && s.phase === 'coming';
    const soonIn = s => s.left - ((s.total || rules.total) - (s.gather || rules.gather));                          // seconds till it lands
    const spots = v => (Array.isArray(v) ? v.filter(Boolean).length : Math.max(0, Math.round(v || 0)));
    function update(s) {
      if (!playing || !s) return; const w = was || {}, now = performance.now(), coming = early(s), wash = playing === 'wash'; was = s;
      if (wash) { const n = spots(s.stains); pic_(clockPic, 'ink'); text(secs, tr('monsterStainsLeft', { n })); if (told.stains != null && n < told.stains) { bounce(clock); play_('point', 0.8); } told.stains = n; }
      else {
        const sec = Math.max(0, Math.ceil((coming ? soonIn(s) : s.left || 0) - 0.001)); pic_(clockPic, coming ? 'monster' : 'clock'); text(secs, clockOf(sec)); flag(clock, 'soon', coming); flag(clock, 'last', !coming && sec <= LAST); attr(clock, 'aria-label', tr(coming ? 'monsterClockSoon' : 'monsterClock'));
        if (!coming && sec <= LAST && sec > 0 && !told.last && s.phase === 'here') { told.last = true; tidings('clock', '', tr('monsterLast')); tell(tr('monsterLast')); }
        if (s.phase === 'here' && w.phase === 'coming') { since = now; tidings('monster', '', tr('monsterLanded')); tell(tr('monsterLanded')); }
        if (s.stage > (told.stage || 1)) { if (told.stage) { const t = tr(s.stage === 2 ? 'monsterStage2' : 'monsterStage3'); tidings(s.stage === 2 ? 'monster' : 'sparkle', '', t); tell(t); } } told.stage = s.stage || 1;
        // How full of colour it is, in so many steps.
        const step = Math.round(Math.min(1, Math.max(0, s.done || 0)) * 40), sign = `${step}/${told.stage}`; if (blob.mstSign !== sign) { const grown = blob.mstStep < step; blob.mstSign = sign; blob.mstStep = step; look(step / 40, told.stage); if (grown && !coming) bounce(face, 1.07); }
        attr(face, 'aria-valuenow', Math.round(step * 2.5 / 10) * 10); flag(blob, 'soon', coming);
        const n = Math.max(1, Math.round(s.fighters || 0)); text(crowdN, n); attr(crowd, 'aria-label', tr(n === 1 ? 'monsterCrowd1' : 'monsterCrowd', { n }));
      }
      flag(way, 'on', s.way != null); if (s.way != null) { const a = s.way.toFixed(2); if (way.mstA !== a) { way.mstA = a; way.style.transform = `translateZ(0) rotate(${a}rad)`; } }
      // In the hall with it for the first time: how one fills up there.
      const indoors = s.place === 'hall', dry = indoors ? 'monsterEmptyHall' : 'monsterEmpty'; if (indoors && !told.hall) { told.hall = true; since = now; tidings('picture', '', tr('monsterEmptyHall')); tell(tr('monsterEmptyHall')); }
      // The colours come as a new list every time: compared by what is in it.
      const shots = Math.max(0, Math.round(s.shots || 0)), sign = `${shots}/${s.tank}/${(s.colors || []).slice(0, shots).join()}`;
      if (fire.mstSign !== sign) { if (w.shots > shots) { kick(); const c = (w.colors || [])[0]; if (c && !mixed.includes(c)) { mixed.push(c); if (mixed.length > 8) mixed.shift(); } } fire.mstSign = sign; pour(tank, TANK, shots, s.tank, s.colors || []); text(left, shots); flag(fire, 'empty', !shots); }
      flag(fire, 'aim', s.aim && shots > 0); flag(fire, 'rest', coming);
      if (!shots && !(s.soak > 0.02)) { if (!told.empty && w.shots > 0) { told.empty = true; tell(tr(dry)); } } else if (shots) told.empty = false;
      if (shots >= s.tank) { if (!told.full) { told.full = true; if (w.shots != null) tell(tr(coming ? 'monsterFullSoon' : 'monsterFull')); } } else told.full = false;
      // Before an easel. What has just been filled, or brought, is read before that.
      const soak = Math.min(1, s.soak || 0);
      if (now >= saidUntil) { if (soak > 0.02) { say('drop', '', tr('waterSoaking')); flag(said, 'soaks', true); said.classList.add('on'); said.mstOn = true; } else if (said.mstOn) hush(); }
      if (said.mst_soaks) { const k = Math.max(0.004, Math.round(soak * 60) / 60); if (fill.mstK !== k) { fill.mstK = k; fill.style.transform = `scaleX(${k})`; } }
      const c = s.cat, comes = !!c && typeof c === 'object' && c.in != null; if (cat.mstOn !== comes) { cat.mstOn = comes; cat.classList.toggle('on', comes); } if (comes) text(catText, Math.max(0, Math.ceil(c.in)));
    }
    const bounce = (n, k = 1.15) => { if (!calm() && n.animate) n.animate([{ transform: 'translateZ(0) scale(1)' }, { transform: `translateZ(0) scale(${k})` }, { transform: 'translateZ(0) scale(1)' }], { duration: 300, easing: 'ease-out' }); };
    function kick() { if (!calm() && gun.animate) gun.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(6px,2px,0) rotate(7deg)' }, { transform: 'translate3d(0,0,0)' }], { duration: 200, easing: 'ease-out' }); }

    // ---------- a word, below the blot ----------
    function say(pic, head, t, by = '') { pic_(saidPic, pic); text(saidHead, head); text(saidText, t); text(saidBy, by); }
    function hush() { clearTimeout(saidTimer); saidUntil = 0; said.mstOn = false; said.classList.remove('on'); }
    function tidings(pic, head, t, by) { if (!playing) return; say(pic, head, t, by); flag(said, 'soaks', false); said.classList.add('on'); said.mstOn = true; saidUntil = performance.now() + NEWS; clearTimeout(saidTimer); saidTimer = setTimeout(hush, NEWS); }
    function filled(work, added) { if (!playing || !(added > 0)) return; tidings('drop', tr('waterPlus', { n: added }), tr('waterFrom', { title: (work && work.title) || tr('hallUntitled') }), (work && work.artistName) || tr('anonymous')); }
    function catBrings(n) { if (n > 0) tidings('cat', tr('waterPlus', { n }), tr('waterCatBrings')); }
    // Ink along the edges: the middle stays clear. (Shown a little longer than paint: as long as it slows me, nearly.)
    function hit() { if (!playing) return; wet.classList.add('on'); clearTimeout(wetTimer); wetTimer = setTimeout(() => wet.classList.remove('on'), WET); if (!told.inked) { told.inked = true; tidings('monster', '', tr('monsterInked')); } }

    // The line at the lower edge (the hall's own), for whoever does not know what to do now.
    function hint() {
      if (!playing || !was) return null; const s = was, shots = s.shots || 0, fresh = performance.now() - since < FRESH; if (s.phase === 'won' || s.phase === 'lost' || s.soak > 0.02 || (up && up.follow)) return null;
      if (!shots) return tr(s.place === 'hall' ? 'monsterEmptyHall' : 'monsterEmpty'); if (early(s)) return tr(shots >= s.tank ? 'monsterFullSoon' : 'monsterFillUp');
      return fresh ? tr(playing === 'wash' ? (keys ? 'monsterWashHowKeys' : 'monsterWashHow') : keys ? 'waterHowKeys' : 'waterHow') : null;
    }

    // ==================== cards ====================
    // One card, and what is on it. Whatever closes it gives the answer that means "no".
    const el = make('section', 'hallp wtr-veil mst-veil'); el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'mstTitle'); mount.append(el);
    const sheet = make('div', 'wtr-card mst-card h-card'); el.append(sheet); let gone = 0;
    el.addEventListener('click', e => { if (e.target === el && open) open.done(open.no); });
    function show(kind, title, no, body, feet, pic = 'monster') {
      if (open) open.done(open.no); clearTimeout(gone); if (kind === 'card') stand(true); down_(); return new Promise(answer => {
        const it = open = { kind, no, done(v) { if (open !== it) return; open = null; rest(); el.classList.remove('on'); endDialog(el); gone = setTimeout(() => { if (!open) { el.hidden = true; sheet.replaceChildren(); } }, still() ? 0 : 230); answer(v); } };
        const head = make('div', 'wtr-head'), t = make('h2', '', title), foot = make('div', 'wtr-feet'), scroll = make('div', 'wtr-body'); t.id = 'mstTitle'; head.append(icon(pic), t, button({ cls: 'h-round wtr-x', icon: 'close', label: tr('hallClose') }, () => it.done(no)));
        scroll.append(...body); foot.append(...feet.map(([cls, key, value, what]) => button({ cls: `h-btn ${cls}`, icon: what || null, text: tr(key) }, () => { play_('pop', 0.8); it.done(value); })));
        sheet.dataset.kind = kind; sheet.replaceChildren(head, scroll, foot); el.hidden = false; void el.offsetWidth; el.classList.add('on'); if (!start.hidden) hide(start, true); dialog(el, { onEscape: () => it.done(no) });
      });
    }
    const line = (t, cls = 'wtr-note') => make('p', cls, t);

    // ---------- what it is about: once ----------
    function card(r, wash, place) {
      const grey = greys(place), name = wash ? 'wash' : grey ? 'fight' : 'garden', seen = read(KNOWN); if (Array.isArray(seen) && seen.includes(name)) return Promise.resolve(true);
      r = { ...rules, ...(r || {}) }; const tiles = make('ul', 'wtr-how mst-how');
      const tile = (tint, key, ...pics) => { const li = make('li'), p = make('span', `wtr-pic ${tint}`); p.append(...pics.map(k => (k === 'ink' ? make('i', 'mst-drop') : icon(k)))); if (pics.length > 1) p.classList.add('mst-two'); li.append(p, make('strong', '', tr(key)), make('span', '', tr(key + 'Text' + (key === 'monsterHow1' && place === 'hall' ? 'Hall' : ''), { n: r.shots || 6 }))); tiles.append(li); };
      const body = [tiles];
      if (wash) { tile('pink', 'monsterHow1', 'picture', 'drop'); tile('blue', 'monsterWash1', 'squirt', 'ink'); tile('mint', 'monsterWash2', 'home', 'flower'); }
      else {
        tile('pink', 'monsterHow1', 'picture', 'drop'); tile('blue', 'monsterHow2', 'monster', 'squirt'); tile('butter', 'monsterHow3', 'walk', 'ink'); body.push(line(tr('monsterTogether')));
        if (r.fruits > 0 && fruity()) { const p = make('p', 'wtr-prize mst-gift'); p.append(icon('fruit'), make('span', '', tr('monsterGift', { n: r.fruits, least: P ? P.LEAST : 10 }))); body.splice(1, 0, p); }
        if (!grey) body.push(line((place === 'hall' ? '' : tr('monsterInto') + ' ') + tr('monsterNoRisk')));
        else if (r.greyHours > 0) body.push(line(tr('monsterRisk', { time: lasting(r.greyHours) }) + (fruity() ? ' ' + tr('monsterRiskFruits') : '')));
      }
      if (keys) body.push(line(tr('waterKeys')));
      return show('card', tr(wash ? 'monsterWashTitle' : 'monsterTitle'), false, body, [['soft', 'waterLater', false], ['main', 'waterStart', true]], wash ? 'drop' : 'monster').then(yes => { if (yes) write(KNOWN, [...new Set([...(Array.isArray(seen) ? seen : []), name])]); return yes; });
    }

    // ---------- a guest who would like to help ----------
    function signUp(wash) {
      const pics = make('div', 'mst-pics'); for (const [k, c] of [['squirt', 'blue'], ['monster', 'butter'], ['people', 'pink']]) { const s = make('span', `hallj-plate ${c}`); s.append(icon(k)); pics.append(s); } pics.setAttribute('aria-hidden', 'true');
      return show('join', tr('monsterJoin'), false, [pics, line(tr(wash ? 'monsterJoinWash' : 'monsterJoinText'), 'wtr-note mst-mid')], [['soft', 'monsterJustLook', false], ['main', 'monsterSignUp', true, 'login']], 'heart').then(yes => { if (yes) (on.join || noop)(); return yes; });
    }

    // ---------- how it went ----------
    function prizeWords(p) {
      if (p && p.ok !== false && p.fruits > 0) return ['fruit', tr('monsterPrize', { n: p.fruits })];
      if (p && p.reason === 'few') return ['drop', tr('monsterPrizeFew', { n: P ? P.LEAST : 10 })];
      if (p && p.reason === 'late') return ['letter', tr('monsterPrizeLate')];
      if (p && p.ok !== false) return ['heart', tr('waterPrizeNone')];
      return ['letter', tr('waterPrizeLost')];
    }
    function over(o) {
      const { how = 'won', fighters = 0, works = [], prize = null, place } = o || {}, other = greys(place) ? '' : place === 'hall' ? 'Hall' : 'Garden', grey = rules.greyHours > 0 && !other, body = [], won = how === 'won', clean = how === 'clean', n = Math.max(1, Math.round(fighters || 0));
      if (won) body.push(line(tr((n > 1 ? 'monsterWonMany' : 'monsterWonOne') + other, { n }), 'mst-lead'), line(tr(other ? 'monsterBowGarden' : 'monsterBow')));
      else if (clean) body.push(line(tr('monsterCleanText'), 'mst-lead'));
      else { body.push(line(grey ? tr('monsterLostGrey', { time: lasting(rules.greyHours) }) : tr('monsterLostPlain'), 'mst-lead'), line(tr(other ? 'monsterAllSafe' + other : !grey ? 'monsterNothingLost' : fruity() ? 'monsterAllSafe' : 'monsterAllSafePlain'))); }
      if (won && prize && rules.fruits > 0 && fruity()) {
        const box = make('p', 'wtr-prize waits'), pic = icon('fruit'), t = make('span', '', tr('waterPrizeWait')); box.setAttribute('role', 'status'); box.append(pic, t); body.push(box);
        Promise.resolve(prize).catch(() => null).then(p => { const [i, s] = prizeWords(p); pic.className = `hi hi-${i}`; t.textContent = s; box.classList.remove('waits'); box.classList.toggle('won', i === 'fruit'); if (i === 'fruit' && box.isConnected) play_('greet', 0.8); });
      }
      const list = [], ids = new Set(); for (const w of works || []) if (w && !ids.has(w.id)) { ids.add(w.id); list.push(w); }
      if (list.length) {
        const grid = make('div', 'wtr-works'); body.push(make('h3', '', tr('monsterWorks'))); if (list.length < 3) grid.classList.add('few');
        for (const w of list) {
          const b = make('button', 'wtr-work'), im = new Image(), title = w.title || tr('hallUntitled'), by = w.artistName || tr('anonymous'); b.type = 'button'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.src = w.thumb || w.display || w.image || ''; im.onerror = () => { im.style.visibility = 'hidden'; };
          b.append(im, make('strong', '', title), make('small', '', by)); b.setAttribute('aria-label', tr('monsterSeeWork', { title, name: by })); b.onclick = () => (on.work || noop)(w); grid.append(b);
        }
        body.push(grid);
      }
      const title = tr(won ? 'monsterWon' : clean ? 'monsterCleaned' : other === 'Hall' ? 'monsterLostHall' : 'monsterLost'); play(null); tell(title);
      return show('over', title, 'close', body, how === 'lost' && grey ? [['soft', 'hallClose', 'close'], ['main', 'monsterWash', 'wash', 'drop']] : [['main', 'monsterOk', 'close']], won ? 'sparkle' : clean ? 'flower' : 'monster');
    }

    // ==================== in the menu ====================
    // Whether my phone may tell me that it is coming. Which way it stands is known to the database (ui.muted).
    // While the site sends none to anybody (monsterPush) there is nothing to switch.
    let quiet = null; const lines = new Set(), sends = !h.settings || h.settings.monsterPush !== false;
    function setLine(b) { b.hidden = quiet === null || !sends; b.setAttribute('aria-checked', String(!quiet)); b.lastElementChild.textContent = tr(quiet ? 'photoShownOff' : 'photoShownOn'); }
    function muted(v) { quiet = v === null || v === undefined ? null : !!v; for (const b of [...lines]) { b.removeAttribute('aria-busy'); setLine(b); } }
    function menu() {
      for (const old of [...lines]) if (!old.isConnected) lines.delete(old);
      const b = button({ cls: 'h-btn hallp-shown', icon: 'monster', text: tr('monsterBell') }, async () => {
        if (quiet === null || b.getAttribute('aria-busy')) return; const was_ = quiet; b.setAttribute('aria-busy', 'true'); play_('pop', 0.8); let r = null;
        try { r = await (on.mute || noop)(!was_); } catch (e) { r = { ok: false }; }
        b.removeAttribute('aria-busy'); if (r && r.ok === false) { if (typeof toast === 'function') toast(tr('photoShownFailed')); muted(was_); } else if (quiet === was_) muted(r && typeof r.muted === 'boolean' ? r.muted : !was_);
      });
      const says = make('span', 'h-badge'); says.setAttribute('aria-hidden', 'true'); b.append(says); b.setAttribute('role', 'switch'); b.title = tr('monsterBellNote'); setLine(b); lines.add(b); return b;
    }

    banner(false);
    return {
      news, offer, card, play, update, filled, hit, cat: catBrings, hint, over, signUp, menu, muted,
      get keep() { if (!playing) return null; if (keepTop === null) keepTop = Math.round(fire.getBoundingClientRect().top - stage.getBoundingClientRect().top - 12); return { top: keepTop }; },
      get asks() { return !!up; }, get isOpen() { return !!open; }, close() { if (open) open.done(open.no); },
      get state() { return { playing, down, kind: open && open.kind, news: up && up.key }; },       // for tests
    };
  }
})(window.Hall);
