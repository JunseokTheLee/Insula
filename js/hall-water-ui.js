// Hall.waterUi — the water fight's buttons and cards (2026-12-31). The agreement is js/hall-water-plan.js (C, and MEMBERS); read that
// first. Needs i18n, common.js (cdnUrl), hall-core.js, hall-viewer.js (Hall.ui), hall-water-plan.js. Styles: css/hall-water.css (.wtr-),
// the sticker hi-squirt in css/hall-icons.css. Used by js/hall-water.js only; knows no rules and asks nobody anything.
//
// What the agreement leaves open, and how it is here:
//   create(h)            h also: onGo() begin now · onJoin() · onDecline(), all optional. onStart() is the button at the basket, onStop() the way out, of a
//                        round or of the time before it. Of a round it asks once more by itself: the button has to be pressed twice
//   ui.card(rules, who)  who: 'folk' (the first rules.folk of the village), 'members', or a list: [{ name, color }], keys of the people of the village
//   ui.over(result, names, prize)      names: { id: { name, color } }, a Map of them, or the list of players update() gets
//   ui.behind(angle, color)            angle: 0 the way the camera looks, π / 2 to my right, π behind me. color: whose, or left out
//   ui.lobby({ …, me })                me: my own place in TEAM: then it says which one I am. Left out: whoever has opened it is the first
//   ui.update(null)                    nothing is known yet: leaves everything as it is
//   ui.asks                            one of the two small cards before a round is there (invite, lobby): the class wtr-asks on the stage
// 'me' is the id of the player I am.
//
// NOBODY HAS A NAME HERE BUT THE PEOPLE OF THE VILLAGE: members are the colours of their pistols, and whoever calls says which.
//
// ANDROID (CLAUDE.md §7): whatever is seen during a round has its layer before the round begins (from the card that asks whether to, at the latest from the
// countdown) and keeps it to the end; it comes and goes by opacity and transform. Whoever does not play has none of them: stand().
// update() runs every frame: it compares with what is there and writes only what is another now. The paint in the button is a small canvas, painted anew when a shot comes or goes.
//
// READ ALOUD (one role=status): the start, an empty pistol, a full one, the last ten seconds, who is first at the end. Never each hit.
"use strict";
(function (H) {
  H.waterUi = { create };
  const KNOWN = 'weavo.water.known';                   // this browser has read what it is about
  const MOST = 6, TANK = 224;                          // players at most; the canvas, pixels
  const NEWS = 2600, AHEAD = 1000, WET = 260, SURE = 3500, LAST = 10;         // ms, and s

  function create(h) {
    const P = H.waterPlan, { make, icon, button, dialog, endDialog, still } = H.ui, { stage, mount, sound } = h, noop = () => {};
    const play_ = (name, k) => { try { if (sound) sound.play(name, k); } catch (e) { /* no such sound */ } };
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const layer = (tag, cls) => { const n = make(tag, `wtr ${cls}`); mount.append(n); return n; };
    // Written only when it is another one.
    const text = (n, t) => { t = String(t); if (n.wtrText !== t) { n.wtrText = t; n.textContent = t; } };
    const flag = (n, name, on) => { on = !!on; const k = 'wtr_' + name; if (n[k] !== on) { n[k] = on; n.classList.toggle(name, on); } };
    const paint = (n, c) => { if (n.wtrColor !== c) { n.wtrColor = c; n.style.setProperty('--c', c); } };
    const colour = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#f0b89c');
    const label = n => { if (typeof n !== 'string') return { name: String((n && n.name) || ''), color: colour(n && n.color) }; const f = H.folkPlan && H.folkPlan.of && H.folkPlan.of(n), nm = f && f.name; return { name: nm ? (typeof nm === 'string' ? nm : nm[window.CURRENT_LANG === 'ko' ? 0 : 1]) : n, color: colour(P && P.COLOR[n]) }; };

    const live = make('p', 'hallu-sr'); live.setAttribute('role', 'status'); mount.append(live);
    const tell = t => { if (live.textContent === t) live.textContent = ''; live.textContent = t; };

    // ==================== at the basket ====================
    const sure = h.sure || (f => f), hide = h.hide || ((n, gone) => { n.hidden = gone; });
    const start = button({ cls: 'h-btn', icon: 'squirt', text: tr('waterOffer') }, sure(() => { if (!open) (h.onStart || noop)(); })); start.id = 'hallWater'; start.dataset.slot = 'water'; start.hidden = true;
    if (h.row) h.row.prepend(start);
    function offer(on) { on = !!on && !open && !playing; hide(start, !on); return on; }

    // ==================== a round ====================
    // One element for each thing, all of them there from the beginning.
    const wet = layer('div', 'wtr-wet'); wet.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 10; i++) wet.append(make('i'));      // (first: the time and the button stay readable over it)
    const top = layer('div', 'wtr-top'), clock = make('span', 'wtr-clock'), secs = make('b', '', '0:00'), stop = button({ cls: 'h-btn small wtr-stop', text: tr('waterStop') }, ask);
    clock.append(icon('clock'), secs); clock.setAttribute('role', 'timer'); clock.setAttribute('aria-live', 'off'); top.append(clock, stop);
    const board = layer('ul', 'wtr-board'); board.setAttribute('aria-label', tr('waterPlayers'));
    const tokens = Array.from({ length: MOST }, () => { const li = make('li', 'wtr-one'), disc = make('span', 'wtr-disc'), n = make('b', '', '0'), first = icon('trophy'), name = make('span', 'wtr-name'); li.hidden = true; first.classList.add('wtr-first'); disc.append(n); li.append(disc, first, name); board.append(li); return { li, n, name, first }; });
    const pips = [0, 1].map(() => { const p = layer('div', 'wtr-pip'); p.setAttribute('aria-hidden', 'true'); p.append(make('i')); return { el: p, timer: 0 }; });
    const big = layer('div', 'wtr-count'); big.setAttribute('aria-hidden', 'true'); const bigText = make('b'); big.append(bigText);
    const news = layer('div', 'wtr-news'), newsIcon = icon('drop'), newsHead = make('b'), newsText = make('span'), newsBy = make('small'), bar = make('i', 'wtr-bar'), fill = make('i'); news.setAttribute('aria-hidden', 'true'); bar.append(fill); { const w = make('div'); const line = make('p'); line.append(newsText, newsBy); w.append(newsHead, line); news.append(newsIcon, w, bar); }
    const cat = layer('div', 'wtr-cat'), catText = make('b'); cat.setAttribute('aria-hidden', 'true'); cat.append(icon('cat'), catText);
    const fire = layer('button', 'wtr-fire'), tank = make('canvas'), gun = icon('squirt'), left = make('b', 'wtr-left', '0'), rim = make('i', 'wtr-rim'); fire.type = 'button'; tank.width = tank.height = TANK; fire.append(tank, rim, gun, left); fire.setAttribute('aria-label', tr('waterFire'));
    const HUD = [top, board, news, cat, fire], ALL = [...HUD, wet, big, ...pips.map(p => p.el)]; for (const n of [top, fire, board]) n.inert = true;
    let standing = null, rests = 0;
    function stand(on) { if (standing === on) return; standing = on; for (const n of ALL) n.hidden = !on; if (on) void top.offsetWidth; }      // (measured once, so that it still fades in)
    function rest() { clearTimeout(rests); rests = setTimeout(() => { if (!playing && !open) stand(false); }, 900); }      // (the last drops have faded by then)

    let playing = false, open = null, was = null, down = false, sureUntil = 0, sureTimer = 0, newsUntil = 0, newsTimer = 0, wetTimer = 0, countTimer = 0, since = 0, told = {}; stand(false);

    function play(on) {
      on = !!on; if (on === playing) return; if (on) stand(true); else rest(); playing = on; was = null; told = {}; since = performance.now(); unsure(); letGo(); quiet();
      stage.classList.toggle('wtr-on', on); for (const n of HUD) n.classList.toggle('on', on && n !== news && n !== cat); for (const n of [top, fire, board]) n.inert = !on;
      if (on) { hide(start, true); invite(null); lobby(null); }
      else { for (const p of pips) p.el.classList.remove('on'); wet.classList.remove('on'); big.classList.remove('on'); for (const t of tokens) t.li.hidden = true; }
    }

    // ---------- the large button ----------
    // Held down it goes on shooting: who counts that is js/hall-water.js.
    function press() { if (!playing || down) return; down = true; fire.classList.add('down'); (h.onFire || noop)(true); }
    function letGo() { if (!down) return; down = false; fire.classList.remove('down'); (h.onFire || noop)(false); }
    fire.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { fire.setPointerCapture(e.pointerId); } catch (x) { /* the finger is gone already */ } press(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) fire.addEventListener(t, letGo);
    fire.addEventListener('contextmenu', e => e.preventDefault());
    // (Space belongs to js/hall-water.js, whatever has the focus)
    fire.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } }); fire.addEventListener('keyup', e => { if (e.key === 'Enter') letGo(); });
    addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

    // The paint: a layer for each shot, the next one on top. A picture's colours lie together and look like its stripes.
    function pour(shots, size, colors) {
      const c = tank.getContext('2d'), R = TANK / 2, r = R - 13, high = 2 * r * Math.min(1, shots / Math.max(1, size)), foot = R + r; if (!c) return;
      c.clearRect(0, 0, TANK, TANK); c.save(); c.beginPath(); c.arc(R, R, r, 0, 7); c.clip(); c.fillStyle = '#fff6e3'; c.fillRect(0, 0, TANK, TANK);
      for (let i = 0; i < shots; i++) {              // from the top one down, each over the whole rest
        const y = foot - high * (shots - i) / shots; c.fillStyle = colour(colors[i] || colors[colors.length - 1]); c.beginPath(); c.moveTo(0, TANK); c.lineTo(0, y);
        for (let x = 0; x <= TANK; x += 8) c.lineTo(x, y + Math.sin(x / 19 + i * 2.1) * (i ? 2.5 : 5)); c.lineTo(TANK, TANK); c.fill();
      }
      c.restore(); c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(255,253,247,.85)'; c.beginPath(); c.arc(R, R, r - 17, 3.5, 4.25); c.stroke();
    }

    // ---------- leaving ----------
    function ask() { if (performance.now() < sureUntil) { unsure(); (h.onStop || noop)(); return; } sureUntil = performance.now() + SURE; text(stop, tr('waterStopSure')); stop.classList.add('sure'); clearTimeout(sureTimer); sureTimer = setTimeout(unsure, SURE); }
    function unsure() { clearTimeout(sureTimer); sureUntil = 0; text(stop, tr('waterStop')); stop.classList.remove('sure'); }

    // ---------- every frame ----------
    function update(s) {
      if (!playing || !s) return; const w = was || {}, now = performance.now(), sec = Math.max(0, Math.ceil(s.left - 0.001)); was = s;
      text(secs, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); flag(clock, 'last', sec <= LAST);
      if (sec <= LAST && sec > 0 && !told.last && now - since > 1500) { told.last = true; tell(tr('waterLast')); }
      const list = s.players || [], best = Math.max(0, ...list.map(p => p.hits)), many = Math.min(MOST, list.length);
      if (board.wtrMany !== many) { board.wtrMany = many; board.style.setProperty('--n', many); }
      for (let i = 0; i < MOST; i++) {
        const t = tokens[i], p = list[i]; if (t.li.hidden === !!p) t.li.hidden = !p; if (!p) continue;
        paint(t.li, colour(p.color)); text(t.name, p.id === 'me' ? tr('waterMe') : p.name || ''); flag(t.li, 'me', p.id === 'me'); flag(t.li, 'first', best > 0 && (p.place ? p.place === 1 : p.hits === best)); flag(t.li, 'gone', p.gone);
        if (t.hits !== p.hits || t.id !== p.id) { if (t.id === p.id && p.hits > t.hits) bounce(t.li); t.hits = p.hits; t.id = p.id; text(t.n, p.hits); }
      }
      // The colours come as a new list every time: compared by what is in it.
      const shots = Math.max(0, Math.round(s.shots || 0)), sign = `${shots}/${s.tank}/${(s.colors || []).slice(0, shots).join()}`;
      if (fire.wtrSign !== sign) { if (playing && w.shots > shots) kick(); fire.wtrSign = sign; pour(shots, s.tank, s.colors || []); text(left, shots); flag(fire, 'empty', !shots); }
      flag(fire, 'aim', s.aim && shots > 0); flag(fire, 'rest', s.where !== 'garden');
      const at = s.where === 'hall' || !!s.easel;      // by a picture, on a wall or an easel
      if (!shots && !at) { if (!told.empty) { told.empty = true; tell(tr('waterEmpty')); } } else if (shots) told.empty = false;
      if (shots >= s.tank && at) { if (!told.full) { told.full = true; tell(tr(s.easel ? 'waterFullHere' : 'waterFull')); } } else told.full = false;
      if (s.where !== 'hall') told.here = false;
      // In front of a picture. What has just been filled, or brought, is read before that.
      const soak = at ? Math.min(1, s.soak || 0) : 0;
      if (now >= newsUntil) { if (soak > 0.02) { say('drop', '', tr('waterSoaking')); flag(news, 'soaks', true); news.classList.add('on'); news.wtrOn = true; } else if (news.wtrOn) quiet(); }
      if (news.wtr_soaks) { const k = Math.max(0.004, Math.round(soak * 60) / 60); if (fill.wtrK !== k) { fill.wtrK = k; fill.style.transform = `scaleX(${k})`; } }
      const c = s.cat, comes = !!c && c.in != null && s.where !== 'hall'; if (cat.wtrOn !== comes) { cat.wtrOn = comes; cat.classList.toggle('on', comes); } if (comes) text(catText, Math.max(0, Math.ceil(c.in)));
    }
    const bounce = n => { if (!still() && n.animate) n.animate([{ transform: 'translateZ(0) scale(1)' }, { transform: 'translateZ(0) scale(1.18)' }, { transform: 'translateZ(0) scale(1)' }], { duration: 320, easing: 'ease-out' }); };
    function kick() { if (!still() && gun.animate) gun.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(6px,2px,0) rotate(7deg)' }, { transform: 'translate3d(0,0,0)' }], { duration: 200, easing: 'ease-out' }); }

    // ---------- a word, below the players ----------
    function say(pic, head, words, by = '') { if (newsIcon.wtrPic !== pic) { newsIcon.wtrPic = pic; newsIcon.className = `hi hi-${pic}`; } text(newsHead, head); text(newsText, words); text(newsBy, by); }
    function quiet() { clearTimeout(newsTimer); newsUntil = 0; news.wtrOn = false; news.classList.remove('on'); }
    function tidings(pic, head, words, by) {
      if (!playing) return; say(pic, head, words, by); flag(news, 'soaks', false); news.classList.add('on'); news.wtrOn = true; newsUntil = performance.now() + NEWS; clearTimeout(newsTimer); newsTimer = setTimeout(quiet, NEWS);
    }
    // (its sound, and those of the countdown: js/hall-water.js)
    function filled(work, added) {
      if (!playing || !(added > 0)) return; told.here = true; const title = (work && work.title) || tr('hallUntitled'), by = (work && work.artistName) || tr('anonymous');
      tidings('drop', tr('waterPlus', { n: added }), tr('waterFrom', { title }), by);
    }
    function catBrings(n) { tidings('cat', tr('waterPlus', { n }), tr('waterCatBrings')); }

    // ---------- from behind ----------
    // On the edge of the screen, where the line from my doll that way leaves it. The upper edge begins below the players, and in the lower corners are the thumbs.
    function behind(angle, color) {
      if (!playing || !Number.isFinite(angle)) return; const p = pips.find(k => !k.el.classList.contains('on')) || pips[0], W = stage.clientWidth, h2 = stage.clientHeight, up = Math.min(150, h2 * 0.3), x = Math.sin(angle), y = -Math.cos(angle);
      const w = W / 2 - 26, t = y < 0 ? h2 / 2 - up : h2 / 2 - (W > 760 && h2 > 480 ? 92 : 30), k = Math.min(Math.abs(x) > 1e-3 ? w / Math.abs(x) : 1e9, Math.abs(y) > 1e-3 ? t / Math.abs(y) : 1e9);
      let px = x * k, py = y * k; if (Math.abs(px) > W / 2 - 190 && py > h2 / 2 - 170) { if (h2 > 480) { py = h2 / 2 - 170; px = Math.sign(px) * w; } else { py = t; px = Math.sign(px) * (W / 2 - 190); } }      // (above the thumb; on a low screen beside it)
      p.el.style.transform = `translate3d(${(W / 2 + px).toFixed(1)}px,${(h2 / 2 + py).toFixed(1)}px,0) rotate(${angle.toFixed(3)}rad)`; paint(p.el, colour(color || '#ff9b82'));
      p.el.classList.add('on'); clearTimeout(p.timer); p.timer = setTimeout(() => p.el.classList.remove('on'), AHEAD);
    }
    // Drops along the edges, and gone within a second.
    function hit(color) { if (!playing) return; paint(wet, colour(color)); wet.classList.add('on'); clearTimeout(wetTimer); wetTimer = setTimeout(() => wet.classList.remove('on'), WET); }

    // ---------- 3, 2, 1 ----------
    function count(n) {
      clearTimeout(countTimer); const go = !(n > 0); text(bigText, go ? tr('waterGo') : n); flag(big, 'go', go); big.classList.add('on'); if (go) tell(tr('waterGo'));
      if (!still() && bigText.animate) bigText.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      countTimer = setTimeout(() => big.classList.remove('on'), go ? 750 : 920);
    }

    // The line at the lower edge (the hall's own), for whoever does not know what to do now.
    function hint() {
      if (!playing || !was) return null; const s = was, shots = s.shots || 0;
      if (s.where === 'hall') return s.soak > 0.02 ? null : tr(shots >= s.tank ? 'waterFull' : told.here ? 'waterMore' : 'waterStand');
      if (s.easel && (s.soak > 0.02 || shots >= s.tank)) return s.soak > 0.02 ? null : tr('waterFullHere');
      if (!shots) return tr('waterEmpty'); if (s.where === 'safe') return tr('waterSafe');
      return performance.now() - since < 9000 ? tr(keys ? 'waterHowKeys' : 'waterHow') : null;
    }

    // ==================== cards ====================
    // One card, and what is on it. Whatever closes it gives the answer that means "no".
    const el = make('section', 'hallp wtr-veil'); el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wtrTitle'); mount.append(el);
    const sheet = make('div', 'wtr-card h-card'); el.append(sheet); let gone = 0;
    el.addEventListener('click', e => { if (e.target === el && open) open.done(open.no); });
    function show(kind, title, no, body, feet, pic = 'squirt') {
      if (open) open.done(open.no); clearTimeout(gone); if (kind !== 'over') stand(true); return new Promise(answer => {
        const it = open = { kind, no, done(v) { if (open !== it) return; open = null; rest(); el.classList.remove('on'); endDialog(el); gone = setTimeout(() => { if (!open) { el.hidden = true; sheet.replaceChildren(); } }, still() ? 0 : 230); answer(v); } };
        const head = make('div', 'wtr-head'), t = make('h2', '', title), foot = make('div', 'wtr-feet'), scroll = make('div', 'wtr-body'); t.id = 'wtrTitle'; head.append(icon(pic), t, button({ cls: 'h-round wtr-x', icon: 'close', label: tr('hallClose') }, () => it.done(no)));
        scroll.append(...body); foot.append(...feet.map(([cls, key, value, what]) => button({ cls: `h-btn ${cls}`, icon: what || null, text: tr(key) }, () => { play_('pop', 0.8); it.done(value); })));
        sheet.dataset.kind = kind; sheet.replaceChildren(head, scroll, ...(feet.length ? [foot] : [])); el.hidden = false; void el.offsetWidth; el.classList.add('on'); offer(false); dialog(el, { onEscape: () => it.done(no) });
      });
    }
    const dot = c => { const d = make('i', 'wtr-dot'); d.style.setProperty('--c', colour(c)); d.setAttribute('aria-hidden', 'true'); return d; };

    // ---------- what it is about ----------
    function card(rules, who = null) {
      let known = false; try { known = !!localStorage.getItem(KNOWN); } catch (e) { /* private mode: told again */ }
      const r = rules || {}, tiles = make('ul', `wtr-how${known ? ' known' : ''}`), min = Math.round((r.seconds || 180) / 6) / 10, with_ = make('p', 'wtr-with');
      const tile = (pic, tint, key) => { const li = make('li'), p = make('span', `wtr-pic ${tint}`); p.append(icon(pic)); li.append(p, make('strong', '', tr(key))); if (!known) li.append(make('span', '', tr(key + 'Text', { n: r.shots || 6 }))); tiles.append(li); };
      tile('squirt', 'blue', 'waterHow1'); tile('picture', 'pink', 'waterHow2'); if (r.cat) tile('cat', 'mint', 'waterHow3');
      with_.append(icon('clock'), make('span', '', tr(r.seconds < 60 ? 'waterSeconds' : 'waterMinutes', { n: r.seconds < 60 ? Math.round(r.seconds) : min })));
      const list = Array.isArray(who) ? who : who === 'folk' && P ? P.WHO.filter(k => !H.folkPlan || !H.folkPlan.of || H.folkPlan.of(k)).slice(0, Math.max(1, r.folk || 1)) : [];
      for (const f of list.map(label)) { const s = make('span', 'wtr-who'); s.append(dot(f.color), f.name); with_.append(s); }
      const body = [with_, tiles]; if (who === 'members') body.push(make('p', 'wtr-note', tr('waterNameless'))); if (!known) { body.push(make('p', 'wtr-note', tr('waterKind'))); if (keys) body.push(make('p', 'wtr-note', tr('waterKeys'))); }
      return show('card', tr('waterTitle'), false, body, [['soft', 'waterLater', false], ['main', 'waterStart', true]]).then(yes => { if (yes) try { localStorage.setItem(KNOWN, '1'); } catch (e) { /* as above */ } return yes; });
    }

    // ---------- with whom ----------
    function pick() {
      const list = make('div', 'wtr-pick'); let it = null;
      const way = (value, pic, tint) => { const b = make('button', `wtr-way ${tint}`), w = make('span'); b.type = 'button'; w.append(make('strong', '', tr(`waterWith_${value}`)), make('small', '', tr(`waterWith_${value}Text`))); b.append(icon(pic), w); b.onclick = () => { play_('pop', 0.8); it.done(value); }; list.append(b); };
      way('members', 'people', 'butter'); way('folk', 'sprout', 'mint'); const p = show('pick', tr('waterWhom'), null, [list], []); it = open; return p;
    }

    // ---------- the end ----------
    function naming(names) {
      const at = names instanceof Map ? id => names.get(id) : Array.isArray(names) ? id => names.find(n => n && n.id === id) : id => (names || {})[id];
      return id => { const n = at(id); return n ? label(n) : label(id); };
    }
    function prizeWords(p) {
      if (!p || p.ok === false) return ['letter', tr('waterPrizeLost')];
      if (p.fruits > 0) return ['fruit', tr(p.kind === 'first' ? 'waterPrizeFirst' : 'waterPrizePart', { n: p.fruits })];
      return p.reason === 'daily' ? ['fruit', tr('waterPrizeDaily')] : p.reason === 'same' ? ['people', tr('waterPrizeSame')] : p.reason === 'odds' ? ['heart', tr('waterPrizeOdds')] : p.reason === 'few' ? ['heart', tr('waterPrizeFew')] : p.done === false ? ['letter', tr('waterPrizeLost')] : ['heart', tr('waterPrizeNone')];
    }
    function over(result, names, prize) {
      const res = result || {}, rows = res.board || [], who = naming(names), works = (res.works || []).filter(Boolean), list = make('ol', 'wtr-end'), body = [list], me = rows.find(b => b.id === 'me'), first = rows.filter(b => b.place === 1);
      for (const b of rows) {
        const f = who(b.id), li = make('li', b.id === 'me' ? 'me' : ''), n = make('b', 'wtr-place', b.place), hits = make('span', 'wtr-hits'); if (b.place === 1) li.classList.add('first');
        n.setAttribute('aria-label', tr('waterPlace', { n: b.place })); hits.append(make('b', '', b.hits), ' ', tr(b.hits === 1 ? 'waterHit' : 'waterHits')); li.append(n, dot(f.color), make('span', 'wtr-called', b.id === 'me' ? tr('waterMe') : f.name)); if (b.place === 1) li.append(icon('trophy')); li.append(hits); list.append(li);
      }
      if (res.best >= 3) body.push(make('p', 'wtr-note', tr('waterBest', { n: res.best })));
      if (prize) {
        const box = make('p', 'wtr-prize'), pic = icon('fruit'), words = make('span', '', tr('waterPrizeWait')); box.setAttribute('role', 'status'); box.append(pic, words); body.splice(1, 0, box); box.classList.add('waits');
        Promise.resolve(prize).catch(() => null).then(p => { const [i, t] = prizeWords(p); pic.className = `hi hi-${i}`; words.textContent = t; box.classList.remove('waits'); box.classList.toggle('won', !!p && p.fruits > 0); if (p && p.fruits > 0 && box.isConnected) play_('greet', 0.8); });
      }
      if (works.length) {
        const grid = make('div', 'wtr-works'); body.push(make('h3', '', tr('waterWorks')));
        for (const w of works) {
          const b = make('button', 'wtr-work'), im = new Image(), title = w.title || tr('hallUntitled'), by = w.artistName || tr('anonymous'); b.type = 'button'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.src = w.thumb || w.display || w.image || ''; im.onerror = () => { im.style.visibility = 'hidden'; };
          b.append(im, make('strong', '', title), make('small', '', by)); b.onclick = () => (h.onWork || noop)(w); grid.append(b);
        }
        body.push(grid);
      }
      const mine = !!me && me.place === 1, title = tr(mine ? (first.length > 1 ? 'waterEndTogether' : 'waterEndMine') : 'waterEnd');
      play(false); tell(title); return show('over', title, 'close', body, [['soft', 'hallClose', 'close'], ['main', 'waterAgain', 'again', 'squirt']], mine ? 'trophy' : 'heart');
    }

    // ==================== before a round among members ====================
    // Two small cards that leave the garden as it is. The seconds are written once a second.
    const bubble = cls => { const n = layer('section', `wtr-bubble h-card ${cls}`); n.inert = true; n.setAttribute('role', 'group'); return n; };
    const inv = bubble('wtr-invite'), invText = make('p'), invSecs = make('span', 'wtr-secs'), lob = bubble('wtr-lobby'), lobText = make('p'), lobList = make('ul', 'wtr-there'), lobNow = button({ cls: 'h-btn small main', text: tr('waterGoNow') }, () => (h.onGo || noop)());
    { const row = make('div', 'wtr-go'); row.append(invSecs, button({ cls: 'h-btn small soft', text: tr('waterDecline') }, () => { invite(null); (h.onDecline || noop)(); }), button({ cls: 'h-btn small main', text: tr('waterJoin') }, () => { play_('pop', 0.8); invite(null); (h.onJoin || noop)(); })); inv.append(icon('squirt'), invText, row); inv.setAttribute('aria-label', tr('waterTitle')); invText.textContent = tr('waterInvite'); }
    const spots = Array.from({ length: MOST }, () => { const li = make('li'); lobList.append(li); return li; });
    { const row = make('div', 'wtr-go'); row.append(button({ cls: 'h-btn small soft', text: tr('waterStop') }, () => (h.onStop || noop)()), lobNow); lob.append(lobText, lobList, row); lob.setAttribute('aria-label', tr('waterTitle')); }
    function up(n, on) { if (n.wtrOn === on) return false; if (!on && n.contains(document.activeElement)) { const c = document.getElementById('hallCanvas'); if (c) c.focus({ preventScroll: true }); } n.wtrOn = on; n.classList.toggle('on', on); n.inert = !on; stage.classList.toggle('wtr-asks', !!(inv.wtrOn || lob.wtrOn)); return on; }
    function invite(v) { const on = !!v && !playing && !open; if (on) text(invSecs, tr('waterLeft', { n: Math.max(0, Math.ceil(v.left)) })); if (up(inv, on)) { play_('pop', 0.7); tell(tr('waterInvite')); } }
    function lobby(v) {
      const on = !!v && !playing; if (on) {
        invite(null);
        const own = v.me != null ? v.me : v.mine ? 0 : -1, there = (v.players || []).map(p => (typeof p === 'object' && p ? p.i : p)).filter(i => i >= 0 && i < MOST), n = there.length;
        text(lobText, n < 2 ? tr('waterWaiting', { n: Math.max(0, Math.ceil(v.left)) }) : tr('waterSoon', { n: Math.max(0, Math.ceil(v.left)) }));
        spots.forEach((li, i) => { const t = there[i], c = t == null ? '' : tr(`waterTeam${t}`); flag(li, 'in', t != null); flag(li, 'me', t != null && t === own); if (t != null && P) paint(li, P.TEAM[t]); text(li, t == null ? '' : t === own ? tr('waterMe') : c); });
        if (lobNow.hidden === !!v.mine) lobNow.hidden = !v.mine; if (lobNow.disabled !== n < 2) lobNow.disabled = n < 2;
      }
      if (up(lob, on)) tell(lobText.textContent);
    }

    const ui = {
      offer, card, count, play, update, filled, behind, cat: catBrings, hit, over, pick, invite, lobby, hint,
      get asks() { return !!(inv.wtrOn || lob.wtrOn); }, get isOpen() { return !!open; }, close() { if (open) open.done(open.no); },
      get state() { return { playing, down, kind: open && open.kind, invite: !!inv.wtrOn, lobby: !!lob.wtrOn }; },       // for tests
    };
    return ui;
  }
})(window.Hall);
