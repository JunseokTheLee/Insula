// Mini — the mini games (2026-12-24): five little games of a minute or two,
// each played with an artwork that is whole again at the end. This file is
// what they share: the screen they are played on, the artworks, the loop, the
// sounds, the end of a round and the item it gives.
//
//   js/mini-match.js    match    turn two cards, find the pairs
//   js/mini-brick.js    brick    a ball, a cushion on the doll's head, bricks in the picture's colours
//   js/mini-land.js     land     draw a line, take the land behind it, mind the dust
//   js/mini-bubble.js   bubble   shoot a bubble at two of its colour
//   js/mini-swap.js     swap     a picture in pieces, drag them to where they belong
//
// Played on /{lang}/game (js/mini-page.js) and, without leaving it, on the
// five pads in the garden of the exhibition hall (js/hall-garden-pads.js,
// which loads these files only when somebody plays there).
//
// Needs, loaded first: supabase-js, js/supabase-client.js, js/i18n/<lang>.js,
// js/common.js, js/auth.js, js/hall-catalog.js, js/item-reward.js,
// js/mini-paint.js. Styles: hall-icons.css, kit.css, base.css, mini.css.
//
// ── for whoever opens it ────────────────────────────────────────────────
//   Mini.open({ game, artwork, onClose, onWork, onItem, onHall }) → { close }
//       game        a key of Mini.KEYS · artwork  id of the one to play first, or null
//       onClose()   the screen is gone (its ← button; close() calls it too)
//       onWork(row) "see the artwork" was pressed. Without it: the artwork's own page
//       onItem(r)   an item was given: hall_claim_item's answer · onHall(wear)  the button on its card.
//                   Without it: the hall's page
//     It covers the whole window and takes the keyboard. It does not touch the
//     browser's history: a step of Back is the caller's business (→ close()).
//   Mini.isOpen · Mini.close()
//   Mini.name(key), Mini.how(key)   its name and one line about it, in the page's language
//   Mini.icon(key) → 'hi-g-…' · Mini.face(key) → a colour of the kit (class on .h-btn)
//   Mini.on(settings, key?)         may it be played? (site options miniGamesEnabled, mini<Key>Enabled)
//   Mini.stars(key)                 stars collected in this browser
//
// ── for a game ──────────────────────────────────────────────────────────
//   Mini.add('brick', { foot: 118, create(g) { …; return { frame, again, dispose } } })
//       foot         px it needs below the board (0: nothing)
//       side         px left free on either side of the board (23). More for a game whose finger follows the board's
//                    edge: a phone takes a swipe at the edge of the screen for itself (going back, Galaxy's edge panel)
//       create(g)    lays out a new round; may be async
//       frame(t, dt) once per picture on the screen; dt in seconds, at most 0.034. Also before g.begin()
//                    and for the moment after g.win() / g.lose()
//       again()      after g.lose(): carry on where it stopped, with new hearts or shots
//       dispose()    optional; listeners set through g.listen and timers through g.later are gone by themselves
//   g.work      the artwork (a row: id, art_title, author_id, author_name …) · g.img  its picture, readable by a canvas
//   g.level     0, 1 or 2: how many rounds have been won in this sitting. A little harder with it
//   g.settings  the site options · g.calm  "reduce motion" is on
//   g.board     an empty element for the game, after which g.room() → { w, h } says how large it may be: give it
//               a width and a height in px and put canvases into it (Mini.paint.layer)
//   g.foot      the empty element below the board, `foot` px high and as wide as the screen's column
//   g.listen(type, f)  a pointer event anywhere below the bar · g.at(e) → { x, y } of it in px of the board (the
//               screen may be shown smaller than it is laid out) · g.hold(e)  keep that pointer (setPointerCapture)
//   g.keys(down, up)   the keyboard: down(key, event) → true when it was of use
//   g.later(ms, f)     setTimeout that ends with the round
//   g.hearts(n)        three hearts, n of them full · g.count(label, n, few)  a number in that place; few: it is running out
//   g.pct(0…1)         how much is done · g.say(text)  the line above the board
//   g.tone(hz, after, seconds, loud) · g.tune([semitones above c''], after, gap)
//   g.begin()          the visitor has started: the clock runs · g.used  seconds so far
//   g.win({ stars, works })    1…3; works: rows of other artworks that were in it (shown below)
//   g.lose({ title, again })   what is left to do, and the words on the button that calls again()
//   g.more(n)          → Promise of up to n other artworks [{ work, img }], none twice
// A game touches nothing outside g.board and g.foot, and never the network.
//
// Left out: private artworks, those of somebody the visitor has blocked, and
// those whose artist does not want them in games (coloring_opt_out, the
// artwork's edit form: the choice was made for the colouring game, which
// these have replaced).
//
// Development: on localhost window.__mini = { g, game } of the round on the screen.
"use strict";
(function () {
  // What a finished round gives: the harder, the better (hall_claim_item in
  // supabase/updates/0083_cat_treat_share.sql). → 'plain' | 'special' | 'more', or '' for nothing.
  // (Treats for the cats come from all of them alike: miniCatTreat.)
  function gives(s, key) {
    if (!((s.miniRewardsPerDay ?? s.miniItemsPerDay) > 0) || s.hallEnabled === false || s.hallItemsEnabled === false) return '';
    const n = { brick: s.miniBrickSpecial, land: s.miniLandSpecial }[key] || 0;
    return !n ? 'plain' : key === 'land' && n > s.miniBrickSpecial ? 'more' : 'special';
  }
  // Or, by chance, a picture fruit instead, whichever game it is?
  const fruits = s => !!gives(s, 'swap') && s.miniRewardsPerDay > 0 && s.miniFruitChance > 0 && s.gardenFruitEnabled === true && s.gardenEnabled === true;
  // From the easiest to the hardest, which is the order they stand in everywhere.
  const KINDS = { match: 'pink', swap: 'lilac', bubble: 'blue', brick: 'main', land: 'mint' };
  const games = {}, cap = k => k[0].toUpperCase() + k.slice(1);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sticker = (name, off) => { const e = el('span', `hi hi-${name}${off ? ' off' : ''}`); e.setAttribute('aria-hidden', 'true'); return e; };

  // ---------- the artworks ----------
  let rows = null;
  function works() {
    if (!rows) rows = (async () => {
      const ask = cols => fetchAllRows(() => sb.from('mosaic_submissions').select(cols, { count: 'exact' }).is('parent_id', null).eq('is_public', true));
      const cols = 'id,image_url,thumb_url,art_title,author_id,author_name';
      let r = await ask(cols + ',coloring_opt_out'); if (r.error && isSchemaMismatchError(r.error)) r = await ask(cols);
      if (r.error) throw r.error;
      await loadEnglishNames();
      return (r.data || []).filter(w => !w.coloring_opt_out && (w.thumb_url || w.image_url));
    })().catch(e => { rows = null; throw e; });
    return rows;
  }
  const mixed = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  // Canvases read it, so it comes through this site (/img/), or from the store with its permission.
  function picture(work) {
    const url = work.thumb_url || work.image_url;
    const get = (src, cors) => new Promise((ok, no) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
    return get(cdnUrl(url)).catch(() => get(url, true));
  }

  // ---------- what this browser keeps ----------
  const NOTES = 'weavo.mini';
  function notes() { try { return JSON.parse(localStorage.getItem(NOTES)) || {}; } catch (e) { return {}; } }
  function note(change) { try { localStorage.setItem(NOTES, JSON.stringify({ ...notes(), ...change })); } catch (e) { /* private mode */ } }

  // ---------- the sounds ----------
  let ac = null, out = null, loud = true;
  function tone(hz, after = 0, seconds = 0.16, vol = 0.2) {
    if (!loud) return;
    try {
      if (!ac) {
        // An iPhone's silent switch would silence it otherwise (newer Safari only).
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + after; o.type = 'triangle'; o.frequency.value = hz;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.001, at + seconds);
      o.connect(g).connect(out); o.start(at); o.stop(at + seconds + 0.02);
    } catch (e) { /* no sound here */ }
  }
  const tune = (steps, after = 0, gap = 0.11, vol = 0.22) => steps.forEach((k, i) => tone(523 * 2 ** (k / 12), after + i * gap, 0.4, vol));

  // ---------- a round, as the server sees it ----------
  // supabase/updates/0064_mini_games.sql: its clock is the one that counts, and
  // a finished round gives one item, or a fruit (js/item-reward.js). For a guest, and until that file has been
  // applied, the games are the same and give nothing.
  async function call(fn, args) {
    try {
      const { data, error } = await sb.rpc(fn, args);
      if (error) { if (!isSchemaMismatchError(error)) console.error(`${fn} error:`, error); return null; }
      return data;
    } catch (e) { return null; }
  }

  // An Android phone set to large print makes lettering larger, but not the
  // buttons it stands on: labels go back to the size they were drawn for
  // (--tx; the hall does the same, js/hall.js fitLetters).
  async function fitLetters() {
    const html = document.documentElement; if (html.style.getPropertyValue('--tx')) return;
    try {
      if (!(await document.fonts.load('100px Jua', 'Weavo')).length) return;
      const s = el('span', '', 'Weavo'); s.style.cssText = '--font:Jua;position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font-size:100px;font-weight:400;letter-spacing:0;pointer-events:none';
      document.body.append(s); const k = s.getBoundingClientRect().width / 282.7; s.remove();
      if (k > 1.03 && k < 4) html.style.setProperty('--tx', (1 / k).toFixed(4));
    } catch (e) { /* as it is */ }
  }

  const PAGE = `<div class="mini-rain" aria-hidden="true"></div><div class="mini-in">
    <div class="mini-bar"><button type="button" class="h-round" data-back><span class="hi hi-back" aria-hidden="true"></span></button><h1 class="mini-name"></h1><button type="button" class="h-round" data-sound></button></div>
    <p class="mini-wait play-wait"><span aria-hidden="true"><b></b><b></b><b></b></span><i></i></p>
    <section class="mini-play" hidden><div class="mini-fit">
      <div class="mini-hud"><span class="mini-left"></span><span class="mini-pct"></span></div><p class="mini-say" aria-live="polite"></p>
      <div class="mini-mount play-mount"><div class="mini-board"></div></div><div class="mini-foot"></div>
    </div></section>
    <section class="mini-end" hidden><div class="mini-over">
      <h2><img class="play-doll" src="/hall/play-cheer.webp?v=1" alt="" width="460" height="460"><span></span></h2>
      <div class="mini-whole play-mount"><img alt=""></div>
      <div class="mini-card h-card">
        <strong></strong><span class="mini-by"></span><div class="mini-stars" role="img"></div>
        <div class="item-reward" aria-live="polite" hidden></div>
        <div class="mini-seen" hidden><p></p><div></div></div>
      </div>
    </div><div class="mini-acts"><button type="button" class="h-btn" data-see></button><button type="button" class="h-btn main" data-next></button></div></section></div>`;

  let now = null;                   // the screen that is open
  function open({ game, artwork = null, onClose = null, onWork = null, onItem = null, onHall = null }) {
    if (now) now.close();
    const kind = games[game], root = el('div', `mini hall-look mini-${game}`), $ = q => root.querySelector(q);
    root.tabIndex = -1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', name(game)); root.innerHTML = PAGE;
    const play = $('.mini-play'), fit = $('.mini-fit'), end = $('.mini-end'), scroll = $('.mini-over'), board = $('.mini-board'), foot = $('.mini-foot'), rain = $('.mini-rain'), waiting = $('.mini-wait');
    $('.mini-name').textContent = name(game); $('.mini-wait i').textContent = tr('miniWait'); $('[data-back]').setAttribute('aria-label', tr('miniLeave'));
    const before = document.activeElement, flow = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.body.append(root); root.focus({ preventScroll: true }); fitLetters();
    const unwatch = typeof watchMagnified === 'function' ? watchMagnified(root) : () => {};

    let settings = {}, list = [], queue = [], first = artwork, level = 0, shut = false;
    let round = 0, g = null, one = null, on = false, clock = false, session = null, raf = 0, last = 0, ears = null, timers = [], keyDown = null, keyUp = null;

    // ---- the buttons and the keyboard ----
    root.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {
        const all = [...root.querySelectorAll('button,a[href]')].filter(b => b.offsetParent && !b.disabled), i = all.indexOf(document.activeElement);
        if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
        return;
      }
      if (on && keyDown && !(e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) && keyDown(e.key, e) === true) e.preventDefault();
    });
    root.addEventListener('keyup', e => { e.stopPropagation(); if (on && keyUp) keyUp(e.key, e); });
    $('[data-back]').onclick = close;
    function showSound() { const b = $('[data-sound]'); b.replaceChildren(sticker(loud ? 'sound' : 'sound-off')); b.setAttribute('aria-label', tr(loud ? 'miniMute' : 'miniUnmute')); }
    $('[data-sound]').onclick = () => { loud = !loud; note({ sound: loud }); showSound(); tone(660, 0, 0.12); };
    // iOS lets sound begin when a finger is lifted, not when it comes down.
    root.addEventListener('pointerup', () => { if (ac && ac.state === 'suspended') ac.resume(); });

    // Shown smaller when it does not fit (a phone that has been turned): what was laid out stays as it is. A little lower when there is room to spare.
    function shrink() {          // 22: the padding of .mini-play
      fit.style.transform = fit.style.marginTop = ''; const room = play.clientHeight - 22, need = fit.offsetHeight, wide = board.parentElement.offsetWidth, k = Math.min(1, room / need, (play.clientWidth - 8) / wide);
      if (k < 0.998) fit.style.transform = `scale(${Math.max(0.3, k).toFixed(4)})`; else fit.style.marginTop = Math.round(Math.min(70, (room - need) / 3)) + 'px';
    }
    const onSize = () => { if (!play.hidden) shrink(); else if (!end.hidden) fitPicture(); }; addEventListener('resize', onSize);
    function loop(t) {
      if (shut) return; raf = requestAnimationFrame(loop);
      const dt = Math.min(0.034, Math.max(0, (t - last) / 1000)); last = t; if (play.hidden || !one) return; if (on && clock) g.used += dt;
      try { one.frame(t, dt); } catch (e) { console.error('mini game error:', e); fail(); }
    }
    function show(what) { waiting.hidden = what !== waiting; play.hidden = what !== play; end.hidden = what !== end; }
    function fail(text = tr('miniFailed')) { quit(); show(waiting); waiting.classList.add('failed'); $('.mini-wait i').textContent = text; }
    function quit() {
      on = clock = false; if (ears) ears.abort(); timers.forEach(clearTimeout); timers = []; keyDown = keyUp = null;
      if (one && one.dispose) one.dispose(); one = null;
    }

    // ---- a round ----
    async function pick() {
      for (let i = 0; i < 6; i++) {
        let w = first == null ? null : list.find(k => String(k.id) === String(first)); first = null;
        if (!w) { if (!queue.length) queue = mixed(list); w = queue.pop(); } if (!w) return null;
        try { return { work: w, img: await picture(w) }; } catch (e) { console.warn('mini: picture not loaded:', w.id); }
      }
      return null;
    }
    async function start() {
      const turn = ++round; quit(); show(waiting); rain.replaceChildren(); session = null;
      const got = await pick(); if (shut || turn !== round) return; if (!got) { fail(); return; }
      board.replaceChildren(); board.removeAttribute('style'); foot.replaceChildren(); foot.style.height = (kind.foot || 0) + 'px'; fit.style.transform = fit.style.marginTop = '';
      $('.mini-left').className = 'mini-left'; $('.mini-left').replaceChildren(); $('.mini-say').textContent = ''; $('.mini-pct').textContent = '0%'; show(play);
      ears = new AbortController(); const { signal } = ears;
      g = {
        work: got.work, img: got.img, level: Math.min(2, level), settings, calm, board, foot, used: 0, tone, tune,
        room: () => { const w = board.style.cssText; board.style.cssText = 'width:0;height:0'; const r = { w: Math.min(root.clientWidth - 2 * (kind.side || 23), 414), h: Math.max(270, play.clientHeight - 22 - fit.offsetHeight) }; board.style.cssText = w; return r; },
        listen(type, f) { play.addEventListener(type, e => { if (on) f(e); }, { signal, passive: false }); },
        at(e) { const r = board.getBoundingClientRect(), k = r.width / board.offsetWidth || 1; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; },
        hold(e) { try { play.setPointerCapture(e.pointerId); } catch (err) { /* it is gone already */ } },
        keys(down, up) { keyDown = down; keyUp = up; },
        later(ms, f) { timers.push(setTimeout(() => { if (turn === round && !shut) f(); }, ms)); },
        hearts(n) { const b = $('.mini-left'); b.replaceChildren(...[0, 1, 2].map(i => sticker('heart', i >= n))); b.setAttribute('role', 'img'); b.setAttribute('aria-label', tr('miniHearts', { n })); },
        count(label, n, few = false) { const b = $('.mini-left'); b.removeAttribute('role'); b.removeAttribute('aria-label'); b.replaceChildren(label + ' ', el('b', '', n)); b.classList.toggle('few', few); },
        pct(k) { const s = Math.round(100 * Math.max(0, Math.min(1, k))) + '%', b = $('.mini-pct'); if (b.textContent !== s) b.textContent = s; },
        say(text) { const p = $('.mini-say'); if (p.textContent !== text) p.textContent = text; },
        begin() { if (clock || !on) return; clock = true; if (me.id) call('mini_start', { p_game: game, p_artwork: got.work.id }).then(id => { if (turn === round) session = id; }); },
        win: o => over(true, o || {}), lose: o => over(false, o || {}),
        async more(n) {
          const rest = mixed(list.filter(w => w.id !== got.work.id)), out = [];
          while (out.length < n && rest.length) out.push(...(await Promise.all(rest.splice(0, n - out.length).map(w => picture(w).then(img => ({ work: w, img }), () => null)))).filter(Boolean));
          return out;
        },
      };
      try { const made = await kind.create(g); if (shut || turn !== round) { if (made.dispose) made.dispose(); return; } one = made; }
      catch (e) { console.error('mini game error:', e); if (!shut && turn === round) fail(); return; }
      shrink(); on = true; last = performance.now(); if (local) window.__mini = { g, game: one, start };
    }

    // ---- how it ended ----
    // The buttons stand below what scrolls, so they are always there. The picture takes the height that is left (spare: px
    // to keep for the present, which comes a moment later), so that on most phones nothing has to be scrolled at all.
    let shape = [0, 0];
    function fitPicture(spare = 0) {
      const box = $('.mini-whole'), pic = box.firstElementChild, [w, h] = shape; if (box.hidden || !w || !h) return;
      const set = k => { pic.style.width = Math.round(w * k) + 'px'; pic.style.height = Math.round(h * k) + 'px'; }, wide = (Math.min(root.clientWidth, 460) - 64) / w, beside = getComputedStyle(scroll).display === 'grid';
      set(0.01); const rest = end.clientHeight - $('.mini-acts').offsetHeight - (beside ? $('.mini-end h2').offsetHeight + 62 : scroll.scrollHeight) - spare;
      set(Math.min(wide, Math.max(beside ? 80 : 104, Math.min(rest, root.clientHeight * 0.44)) / h));
    }
    async function over(ok, { stars = 1, works: seen = [], title = '', again = '' }) {
      if (!on) return; on = false; const turn = round, w = g.work, had = clock, gone = () => shut || turn !== round;
      stars = Math.max(1, Math.min(3, Math.round(stars)));
      if (ok) { g.pct(1); tune([0, 4, 7, 12], 0.25); level++; const all = notes().stars || {}; note({ stars: { ...all, [game]: (all[game] || 0) + stars } }); }
      // A guest's round is a number and nothing else (updates/0071_game_fruits.sql).
      if (ok && had && !me.id) call('mini_guest', { p_game: game });
      const paid = ok && session ? call('mini_finish', { p_session: session }) : null;
      await wait(ok ? 1500 : 900); if (gone()) return;
      const head = w.art_title || tr('miniUntitled'), s = Math.round(g.used), pic = $('.mini-whole img');
      $('.mini-end h2 span').textContent = tr(ok ? 'miniDone' : 'miniLost'); pic.parentElement.hidden = !ok;
      if (ok) {
        pic.src = g.img.src; pic.alt = head; shape = [g.img.naturalWidth, g.img.naturalHeight];
      }
      $('.mini-card strong').textContent = ok ? head : title;
      $('.mini-by').textContent = ok ? tr('miniBy', { name: authorName(w), time: s > 59 ? tr('miniMinutes', { m: Math.floor(s / 60), s: s % 60 }) : tr('miniSeconds', { s }) }) : tr('miniKept');
      const st = $('.mini-stars'); st.hidden = !ok; st.replaceChildren(...[1, 2, 3].map(i => sticker('sparkle', i > stars))); st.setAttribute('aria-label', tr('miniStars', { n: stars }));
      const box = $('.item-reward'); box.hidden = true; box.replaceChildren();
      const strip = $('.mini-seen'); strip.hidden = !(ok && seen.length);
      if (!strip.hidden) {
        strip.firstElementChild.textContent = tr('miniSeen');
        strip.lastElementChild.replaceChildren(...seen.map(k => {
          const a = el('a'), i = el('img'); a.href = artworkUrl(k.id); a.title = i.alt = `${k.art_title || tr('miniUntitled')} · ${authorName(k)}`; i.src = cdnUrl(k.thumb_url || k.image_url); i.loading = 'lazy'; a.append(i);
          if (onWork) a.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); onWork(k); };
          return a;
        }));
      }
      const next = $('[data-next]'), see = $('[data-see]'); next.textContent = ok ? tr('miniNext') : again; see.textContent = tr(ok ? 'miniSee' : 'miniRestart');
      next.onclick = () => { if (ok) { start(); return; } show(play); on = true; clock = had; last = performance.now(); one.again(); root.focus({ preventScroll: true }); };
      see.onclick = () => { if (!ok) { first = w.id; start(); } else if (onWork) onWork(w); else location.href = artworkUrl(w.id); };
      show(end); scroll.scrollTop = 0; fitPicture(paid ? 124 : 0); next.focus({ preventScroll: true }); if (!ok) return;
      if (!calm) shower();
      if (typeof showItemReward !== 'function') return;
      if (!me.id) { await showItemReward(box, null); if (!gone()) fitPicture(); return; }
      const done = await paid; if (gone() || !done || !done.ok) return;
      const item = await showItemReward(box, { game: 'mini', session }); if (gone()) return; fitPicture(); if (!item) return;
      if (onItem) onItem(item);
      const go = box.querySelector('a.item-reward-link'); if (go && onHall) go.onclick = e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); close(); onHall(item.kind === 'wear'); };
    }
    function shower() {
      const h = root.clientHeight + 60; rain.replaceChildren(...Array.from({ length: 16 }, (_, i) => {
        const e = sticker(['heart', 'flower', 'sparkle', 'sprout'][i % 4]); e.style.cssText = `left:${4 + Math.random() * 88}%;font-size:${18 + Math.random() * 16}px`;
        e.animate([{ transform: 'translateY(-50px) rotate(0)' }, { transform: `translateY(${h}px) rotate(${Math.random() * 360 - 180}deg)` }], { duration: 1700 + Math.random() * 1300, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'both' });
        return e;
      }));
    }

    function close() {
      if (shut) return; shut = true; round++; quit(); cancelAnimationFrame(raf); unwatch(); removeEventListener('resize', onSize); root.remove(); document.body.style.overflow = flow; now = null; if (local) window.__mini = null;
      if (before && before.isConnected && before !== document.body) before.focus({ preventScroll: true });
      if (onClose) onClose();
    }
    now = { close };
    (async () => {
      loud = notes().sound !== false; showSound();
      try {
        settings = await getSiteSettings(); if (shut) return; if (notes().sound == null) { loud = settings.miniSoundDefault !== false; showSound(); }
        if (!kind || !may(settings, game)) { fail(tr('miniOff')); return; }
        list = (await works()).filter(w => !isUserBlocked(w.author_id)); if (shut) return;
        raf = requestAnimationFrame(loop); await start();
      } catch (e) { console.error('mini open error:', e); if (!shut) fail(); }
    })();
    return now;
  }

  const name = key => tr('mini' + cap(key)), may = (s, key) => s.miniGamesEnabled !== false && (!key || s[`mini${cap(key)}Enabled`] !== false);
  window.Mini = Object.assign(window.Mini || {}, {
    KEYS: Object.keys(KINDS), add(key, game) { games[key] = game; }, open, name, how: key => tr(`mini${cap(key)}How`), icon: key => 'hi-g-' + key, face: key => KINDS[key], gives, fruits, on: may,
    stars: key => (notes().stars || {})[key] || 0, get isOpen() { return !!now; }, close() { if (now) now.close(); },
  });
})();
