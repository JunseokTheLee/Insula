// Hall.gardenUi — the garden's buttons, its plant card and its words (the
// garden, 2026-12-24; the agreement is js/hall-garden-plan.js). Needs i18n,
// common.js, hall-core.js, hall-garden-plan.js, hall-viewer.js (Hall.ui).
// Styles: css/hall-garden.css (.hallg-…), on top of the menu's sheet (.hallp,
// css/hall-panels.css). hall.html knows nothing of it: everything is made here.
//
// Hall.gardenUi.create({ root, mount, sound, onCan, onFind, onMap, onWork, onWear, onVisit, picture }) -> ui      (js/hall-garden.js)
//        root      the hall (#hall) · mount   where its cards go (#hallPanels)
//        onCan()   the watering can was pressed, full or not
//        onFind()  "my plants" was pressed, or "next" (below)
//        onMap()   the small button of the map was: it is there while the other one says "next" (optional)
//        onWork(work, el)   an artwork on the card was pressed; the card stays open: the large view
//                  opens over it, and when that closes the focus is back on `el`
//        onWear(plant | null)   put this flower of mine on my head | take it off → promise of true when
//                  done: the button waits for it, and turns round
//        picture(id) → { id, title, artistName, thumb, image } | null    null: not to be seen, left out
//        feed      optional { may, full, go(plant), tend }: pouring paint over a grown plant from its card (js/hall-garden.js)
//                  full()  my can is full · may()  picked bare, it can be made to bear again (0072); its line of fruit says so
//                  tend()  TENDING (js/hall-garden-plan.js) is on: the card of a grown plant, anybody's, says how often it was
//                  given paint and shows its wild flowers, and on my own what comes next and the button
//        onFruit(plant, button)   its fruit is to be picked (js/hall-garden-fruits.js); without it the card says nothing of fruit
//        pots      optional { may(), box(), fruit(plant), lift(plant), open() }: lifting a plant of mine into a pot (POTS in js/hall-garden-plan.js)
//                  box()  { n, max } what is in the box, or null while that is not known · fruit()  how many hang on it now
//                  lift()  → promise of '' or of words why not; the card is closed by whoever calls · open()  shows the box
//        shift     optional { may(plant), go(plant) }: moving a plant of mine about in my own yard (js/hall-yard.js)
//        onPotDown()   the potted plant in my hand is to go back into the box
//        mount, onWear, sound: optional (without onWear there is no such button)
//   ui.can({ have, need, full, where, on, colors } | null)     where: 'hall' | 'garden'. on: the can is in my hand,
//                  ready to plant or water: another press puts it away. colors (optional): what is in it, oldest first. While it fills it is a small quiet button; full, a sticker
//                  that nods now and then. The first time ever a bubble says what it is for: at a quiet
//                  moment, once per browser. Can be called as often as one likes.
//   ui.find(on, tour)   the button "my plants"; tour: { n, of } the n-th of them is the one I am being led to: the
//                  button then says "next" and which one this is. Up, it means: we are in the garden (the hall's own flower
//                  button makes room; so does `where: 'garden'`)
//   ui.pot(on)     a potted plant is in my hand: its button takes the watering can's place, and puts it back into the box
//   ui.card({ plant, works, failed, worn, fruitNote, visit } | null)     visit: the owner's atelier may be visited: a button for that.
//                  plant: Plant. works: [Work or id], newest first; null: still
//                  being read. failed: they could not be. worn: the flower on my head (Look.flower), or whether
//                  it is this one. For the plant that is up already it only changes what is on the card. null
//                  closes it, so does ui.close()
//   ui.pointer({ x, y } | null)     the sprout over a plant of mine. x, y: where the plant is, in CSS pixels in root, on
//                  the screen or not: the sprout stands above it and points down at it, or stays at the edge, clear
//                  of the buttons, and points that way. Every frame if need be: only transforms are written
//   ui.isOpen · ui.onClose = () => {}      the card; once, however it was closed. Not when an artwork is seen large over it
//
// Hall.gardenUi.words — sentences more than one file needs, in the page's language:
//   kind(key) · what(plant) "Sprout", "Young Tree", "Tangerine Tree" · title(plant) "Jun's Tangerine Tree"
//   works(plant, n) · sign(plant) → { line1, line2 } for the wooden sign · bloomed(plant) it is fully grown · poured(plant, gave) what
//   the paint has left on a grown one, plant as it is now, gave 'fruits' | 'posy' · iga(name) 이 | 가
// Hall.gardenUi.draw — the pen of the garden's drawings: svg(viewBox, inside) · LINE its strokes · emblem(plant) its picture
"use strict";
(function (H) {
  const { make, icon, button } = H.ui, { clamp } = H.util;
  const HEX = /^#[0-9a-f]{6}$/i, INK = '#5a3f30';
  const FADE = 220;                                       // as in css/hall-panels.css (.hallp)
  const TELL_FOR = 9000, TOLD_AFTER = 2500;               // the bubble: how long it stays, and from when on it counts as read
  const NOTE = 'weavo.hall.garden';
  const whole = (v, a, b, or) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? clamp(n, a, b) : or; };

  // ================= words =================
  // 이 after a consonant, 가 after a vowel. A name in Latin letters is judged by
  // how it would be read aloud in Korean: Jun이, Emma가, Eric이, Mark가, Jane이.
  function iga(name) {
    const text = String(name || '').replace(/[^\p{L}\p{N}]+$/u, '').replace(/[\u00c0-\u024f]/g, c => c.normalize('NFD')[0]), last = [...text].pop() || '';
    const code = last.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? '이' : '가';
    if (/[0-9]/.test(last)) return /[013678]/.test(last) ? '이' : '가';
    if (/[a-z]/i.test(last)) {
      const word = (text.match(/[a-z]+$/i) || [''])[0];
      if (word.length === 1 || (word.length < 4 && word === word.toUpperCase())) return /[LMNR]/i.test(last) ? '이' : '가';       // spelled out
      return /([lmn]e?|ng|ck|[aeiouy][bckpt]|tt|pp)$/i.test(word) ? '이' : '가';
    }
    return '이(가)';
  }
  const sizeOf = p => { const q = H.gardenPlan.plot(p.plot), k = H.gardenPlan.KINDS[p.kind]; return (q && q.size) || (k && H.gardenPlan.ON[k.size]) || 'flower'; };
  const family = p => ({ flower: 'Flower', bush: 'Bush' }[sizeOf(p)] || 'Tree');
  const grown = p => p.stage >= p.max;
  const kind = key => (Object.prototype.hasOwnProperty.call(H.gardenPlan.KINDS, key) ? tr('gardenKind' + key[0].toUpperCase() + key.slice(1)) : null);
  // What it is — as far as that may be known: what it will be is a surprise until it is grown.
  const what = p => (grown(p) && kind(p.kind)) || tr(p.stage <= 1 && !grown(p) ? 'gardenSprout' : 'gardenYoung' + family(p));
  const nameOf = p => String((p.owner && p.owner.name) || '').trim();
  const words = {
    kind: key => kind(key) || '', what, iga,
    title: p => (p.mine ? tr('gardenMine', { what: what(p) }) : nameOf(p) ? tr('gardenOf', { what: what(p), name: nameOf(p) }) : what(p)),
    works: (p, n = p.count) => tr(`gardenWorks${family(p)}${n === 1 ? 'One' : ''}`, { n: Number(n || 0).toLocaleString() }),
    sign: p => ({
      line1: nameOf(p) ? tr('gardenSignBy', { iga: iga(nameOf(p)), name: nameOf(p) }) : tr('gardenSignByNobody'),
      line2: tr(p.count === 1 ? 'gardenSignWorksOne' : 'gardenSignWorks', { n: Number(p.count || 0).toLocaleString() }),
    }),
    // What is there for the first time comes before one flower more. Short: one line on a phone.
    // twice: after a sweet two flowers have come up at once.
    poured: (p, gave, twice = false) => {
      const n = whole(p.tended, 0, 1e6, 0), first = Object.entries(H.gardenPlan.TENDED).find(([, at]) => at === n || (twice && at === n - 1));
      const said = tr(first ? 'gardenPosy_' + first[0] : twice ? 'gardenPosyTwice' : n > H.gardenPlan.POSIES ? 'gardenPosyAnew' : 'gardenPosy');
      return gave === 'fruits' ? tr('gardenPosyFruits', { said }) : said;
    },
    bloomed: p => tr({ Flower: 'gardenBloomed', Bush: 'gardenBloomedBush', Tree: 'gardenBloomedTree' }[family(p)]),
  };
  H.gardenUi = { create, words, draw: { svg, emblem, get LINE() { return LINE; } } };

  // ================= drawings =================
  // Colours come from other people's plants: only #rrggbb gets into a drawing.
  const clean = (colors, most = 14) => (Array.isArray(colors) ? colors : []).filter(c => typeof c === 'string' && HEX.test(c)).slice(-most);
  function svg(box, inside) { const s = make('span', 'hallg-svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="${box}">${inside}</svg>`; return s; }
  const LINE = `fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;

  // The watering can: glass, so that one sees the paint rise in it. Same pen
  // and same shape as .hi-can (css/hall-icons.css).
  const BODY = 'M13.5 20.5H31L33.3 38.2Q33.8 42.5 29.5 42.5H15Q10.7 42.5 11.2 38.2Z', TOP = 21, BOTTOM = 43;
  let cans = 0;
  function pot() {
    const id = `hallgPot${++cans}`;
    const s = svg('0 0 50 50', `<defs><clipPath id="${id}"><path d="${BODY}"/></clipPath></defs><g ${LINE}>
      <path stroke-width="7.5" d="M14 23C3.5 19 2 34 12.5 36.5"/><path stroke="#ffd97a" stroke-width="2.6" d="M14 23C3.5 19 2 34 12.5 36.5"/>
      <path stroke-width="8.6" d="M31.5 36.5Q36.5 32 38.4 19.5"/><path stroke="#ffd97a" stroke-width="3.4" d="M31.5 36.5Q36.5 32 38.4 19.5"/>
      <path fill="#fffdf7" d="${BODY}"/><g clip-path="url(#${id})" stroke="none"><g class="hallg-paint"></g></g><path d="${BODY}"/>
      <path stroke="#ffd97a" stroke-width="8.4" d="M14.5 20.3H30"/><path d="M14 16H30.5Q32.5 16 32.5 18.3T30.5 20.7H14Q12 20.7 12 18.3T14 16Z" fill="#ffd97a"/>
      <path fill="#ffd97a" d="M35.4 18.2L35 9.6Q34.9 7.4 37 7.7Q44.4 9 47.7 15.6Q48.6 17.6 46.4 18.1L40.6 21.4Z"/>
      <path stroke="#fffdf7" stroke-width="2.4" d="M16.3 26.5L15.7 32"/></g>`);
    s.classList.add('hallg-pot'); return s;
  }
  // The paint in it: level 0…1, the colours lying on one another in waves.
  const WATER = ['#ffb3a1', '#ffd97a', '#a5d9e8'];
  function paint(s, level, colors) {
    const list = clean(colors, 6), mine = list.length ? list : WATER, deep = (BOTTOM - TOP) * clamp(level, 0, 1), top = BOTTOM - deep; let out = '';
    if (deep > 0) mine.forEach((c, i) => {                                  // the newest on top: drawn first, the older ones over it
      const y = top + deep * i / mine.length, w = i ? 1.3 : 0.9, fill = mine[mine.length - 1 - i];
      out += `<path fill="${fill}" d="M6 ${y.toFixed(2)}q4 ${-w * 2} 8 0t8 0t8 0t8 0V50H6Z"/>`;
    });
    s.querySelector('.hallg-paint').innerHTML = out;
  }

  // The plant on its card: a sprout as long as it is a secret, then a flower, a
  // bush or a tree in the colours that were poured over it.
  function emblem(p) {
    if (!grown(p)) { const s = make('span', 'hallg-svg'); s.setAttribute('aria-hidden', 'true'); s.append(icon('sprout')); return s; }
    const all = clean(p.colors), c = i => (all.length ? all[i % all.length] : WATER[i % 3]), dot = (x, y, r, i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c(i)}" stroke-width="2.2"/>`;
    const size = sizeOf(p); let art = '';
    if (size === 'flower') {
      art = `<path stroke-width="6.5" d="M25 31Q24.5 38 25 45"/><path stroke="#9dbb52" stroke-width="2.4" d="M25 31Q24.5 38 25 45"/><path fill="#9dbb52" d="M25 43C19 44 14.5 41 13.5 36 19.5 34.5 24 37 25 43ZM25 43C31 44 35.5 41 36.5 36 30.5 34.5 26 37 25 43Z"/>`;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; art += `<circle cx="${(25 + Math.cos(a) * 8.6).toFixed(1)}" cy="${(18.5 + Math.sin(a) * 8.6).toFixed(1)}" r="6.2" fill="${c(i)}" stroke-width="2.6"/>`; }
      art += '<circle cx="25" cy="18.5" r="5.6" fill="#ffbe3d" stroke-width="2.6"/>';
    } else if (size === 'bush') {
      art = '<path fill="#a9c45a" d="M8 41C2 37 3 28 9.5 26 9 17 17 12 23 15 29 9.5 40 14 40 23.5 48 26 48 37 42 41Q25 45 8 41Z"/>';
      [[14, 33], [23, 23], [34, 23.5], [28, 34], [39, 33.5], [17, 24.5]].forEach(([x, y], i) => { art += dot(x, y, i < 5 ? 4.6 : 3.6, i); });
    } else {
      art = '<path fill="#c98f5b" d="M21.5 29H28.5L30.5 45Q25 47 19.5 45Z"/><path fill="#a9c45a" d="M12.5 32C4 31.5 2.5 21 9.5 17.5 9 9 18 4 25 7 32 4 41 9 40.5 17.5 47.5 21 46 31.5 37.5 32 33 35.5 28 34.5 25 32.5 22 34.5 17 35.5 12.5 32Z"/>';
      [[14, 25], [20, 14.5], [31, 14], [25.5, 23.5], [36.5, 24.5]].forEach(([x, y], i) => { art += dot(x, y, 4, i); });
    }
    return svg('0 0 50 50', `<g ${LINE}>${art}</g>`);
  }

  // A wild flower at its foot, as it was poured: petals and centre. They come from others, too: only rrggbb.rrggbb.
  const posies = p => (Array.isArray(p.posies) ? p.posies : []).filter(t => typeof t === 'string' && /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(t)).slice(0, H.gardenPlan.POSIES);
  function posy(text, i = 0) {
    const [petal, heart] = text.split('.'), lean = [-5, 4, -2, 6, -4, 2][i % 6]; let art = '';
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; art += `<circle cx="${(13 + Math.cos(a) * 5).toFixed(1)}" cy="${(12 + Math.sin(a) * 5).toFixed(1)}" r="4" fill="#${petal}"/>`; }
    return svg('0 0 26 34', `<g fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${lean} 13 33)"><path d="M13 16V32.5" stroke="#7f9d3d" stroke-width="2.6"/><path d="M13 29Q${i % 2 ? '19 29.5 20.5 24' : '7 29.5 5.5 24'}" stroke="#7f9d3d" stroke-width="2.6"/>${art}<circle cx="13" cy="12" r="3.2" fill="#${heart}"/></g>`);
  }

  // ================= on the screen =================
  function create({ root, mount = null, onCan, onFind, onMap = null, onWork, onWear = null, onFruit = null, feed = null, pots = null, shift = null, onPotDown = null, onVisit = null, picture, sound = null }) {
    const pop = () => { if (sound) sound.play('pop'); };
    const before = root.querySelector('.hall-ask') || root.querySelector('.hall-panels'), put = el => (before && before.parentNode === root ? before.before(el) : root.append(el));

    // Everything here is on the page from the start, on a layer of its own, and
    // is shown by opacity (class "on").
    const say = make('p', 'hallg-say'); say.setAttribute('role', 'status');
    const can = button({ cls: 'hallg-sticker hallg-can', text: '' }, () => { hush(true); pop(); if (onCan) onCan(); }), can1 = pot(), can2 = can.lastElementChild; can.prepend(can1);
    const find = button({ cls: 'hallg-sticker hallg-find', icon: 'sprout', text: tr('gardenFind') }, () => { pop(); if (onFind) onFind(); }), findText = find.lastElementChild;
    const chart = button({ cls: 'h-round hallg-chart', icon: 'map', label: tr('gardenMapOpen') }, () => { pop(); if (onMap) onMap(); });
    const arrow = make('div', 'hallg-arrow'), tip = make('span', 'hallg-tip'); arrow.setAttribute('aria-hidden', 'true'); arrow.append(tip, icon('sprout'));
    const down = button({ cls: 'hallg-sticker hallg-can full held hallg-down', icon: 'pot', text: tr('gardenPotDown') }, () => { pop(); if (onPotDown) onPotDown(); });
    for (const el of [arrow, find, chart, can, down, say]) put(el);
    const show = (el, on) => {
      if (el.classList.contains('on') === on) return;
      if (!on && el.contains(document.activeElement)) { const next = root.querySelector('#hallTitle'); if (next) next.focus({ preventScroll: true }); }       // the keyboard's place goes on
      el.classList.toggle('on', on);
    };

    // ---------- the watering can ----------
    let holds = false; function carried(on) { holds = !!on; show(can, !holds && !!state); show(down, holds); if (holds) hush(); }
    let state = null, was = '', finding = false, place = '';
    const inGarden = () => root.classList.toggle('hallg-in', finding || place === 'garden');
    function setCan(next) {
      if (!next) { if (state) { state = null; was = ''; show(can, false); hush(); } place = ''; inGarden(); return; }
      const need = whole(next.need, 1, 99, 5), have = whole(next.have, 0, need, 0), full = next.full == null ? have >= need : !!next.full, where = next.where === 'garden' ? 'garden' : 'hall', held = full && !!next.on, colors = clean(next.colors, 6);
      const now = [need, have, full, where, held, colors].join(); if (now === was) return;
      const more = !!state && have > state.have, first = full && !(state && state.full);
      was = now; state = { need, have, full, where }; place = where; inGarden();
      paint(can1, full ? 1 : have / need, colors);
      can.classList.toggle('full', full); can.classList.toggle('held', held);
      can2.textContent = full ? tr(held ? 'gardenCanDown' : where === 'garden' ? 'gardenCanWater' : 'gardenCanGo') : `${have}/${need}`;
      can.setAttribute('aria-label', full ? tr(held ? 'gardenCanDownLabel' : where === 'garden' ? 'gardenCanWaterLabel' : 'gardenCanGoLabel') : tr('gardenCanPaintLabel', { have, need }));
      if (more) { can.classList.remove('drop'); void can.offsetWidth; can.classList.add('drop'); }       // a drop has fallen in
      show(can, !holds);
      if (held) remember();                                   // in the garden with the can in hand: there is nothing left to explain
      if (!full || held || holds) hush(); else if (first) wait();
    }

    // ---------- what it is for, said once ----------
    // At a quiet moment: never over a panel, a card or the buttons of what can
    // be done here. Interrupted before it could be read, it comes back later.
    let told = false, watching = 0, since = 0;
    try { told = !!localStorage.getItem(NOTE); } catch (e) { /* private mode: once per visit */ }
    const calm = () => !document.hidden && root.classList.contains('ready') && !['can', 'changing', 'dressing', 'guiding'].some(c => root.classList.contains(c)) && !root.querySelector('.hallp.on,.hallc.on,.hallv.on,.hall-ask:not([hidden])') && !document.querySelector('.modal-overlay.open');
    function wait() { if (!told && !watching) watching = setInterval(look, 400); }
    function look() {
      const now = performance.now(), up = say.classList.contains('on');
      if (up && now - since > TOLD_AFTER) remember();
      if (up && now - since > TELL_FOR) { hush(); return; }
      if (up !== calm()) { if (up && told) { hush(); return; } bubble(!up); since = now; }
    }
    function bubble(on) { if (on) say.textContent = tr('gardenFull'); show(say, on); root.classList.toggle('hallg-telling', on); }
    function remember() { if (told) return; told = true; try { localStorage.setItem(NOTE, 'told'); } catch (e) { /* as above */ } }
    function hush(read) { if (read && say.classList.contains('on')) remember(); clearInterval(watching); watching = 0; bubble(false); }

    // ---------- where my plant is ----------
    // Which of my plants the button has led me to.
    let toured = '';
    function setTour(t) {
      const now = t && t.of > 1 ? `${t.n}/${t.of}` : ''; if (now === toured) return; toured = now;
      find.classList.toggle('next', !!now); findText.textContent = tr(now ? 'gardenNext' : 'gardenFind');
      if (now) { const n = make('b', 'hallg-of'); n.textContent = now; findText.append(n); find.setAttribute('aria-label', tr('gardenNextLabel', t)); } else find.removeAttribute('aria-label');
    }

    // The room it may move in: below the top rows, above the buttons.
    const ABOVE = 48; let area = null; addEventListener('resize', () => { area = null; });
    function pointer(at) {
      show(arrow, !!at); if (!at) return;
      if (!area) { const w = root.clientWidth, h = root.clientHeight; area = h <= 480 ? { l: 46, r: w - 154, t: 96, b: h - 120 } : { l: 46, r: w - 46, t: 152, b: h - (w <= 760 ? 178 : 252) }; }
      // Straight above it if that is on the free part of the screen, else where the way there from the middle meets its edge.
      const cx = (area.l + area.r) / 2, cy = (area.t + area.b) / 2, dx = at.x - cx, dy = at.y - ABOVE - cy, k = Math.max(1, Math.abs(dx) / Math.max(1, area.r - cx), Math.abs(dy) / Math.max(1, area.b - cy)), x = cx + dx / k, y = cy + dy / k;
      arrow.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; tip.style.transform = `rotate(${Math.atan2(at.y - y, at.x - x).toFixed(3)}rad)`;
    }

    // ---------- the card of a plant ----------
    // The menu's sheet: from below on a phone, on the right side elsewhere, so
    // that the plant stays in sight. Opened and closed as in Hall.panels. It
    // lies one step below the large view (css), which opens over it.
    const el = make('section', 'hallp hallg-card'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), badge = make('span', 'hallg-badge'), title = make('h2'), body = make('div', 'hallp-body');
    el.hidden = true; el.tabIndex = -1; title.id = 'hallgTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallgTitle');
    head.append(badge, title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet);
    (mount || root.querySelector('.hall-panels') || root).append(el);
    let open = null, hideTimer = 0, left = null;                 // open: the plant that is up; left: the artwork whose large view is over the card
    const ui = { can: setCan, find: (on, tour = null) => { finding = !!on; setTour(finding ? tour : null); show(find, finding); show(chart, finding && !!toured && !!onMap); inGarden(); }, pot: carried, card, pointer, close, get isOpen() { return !!open; }, onClose: null };

    let cameAt = 0, wish = null, going = null;                   // going: the one that is on its way into it; wish: the plant they have been asked about, whether it is to go into a pot
    function card(data) {
      if (!data || !data.plant) { close(); return; }
      const same = open && open.id === data.plant.id, at = same ? body.scrollTop : 0, held = same && body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      open = data.plant; fill(data);
      if (same) { body.scrollTop = at; const again = held && [...body.querySelectorAll('[data-key]')].find(n => n.dataset.key === held); if (again) again.focus({ preventScroll: true }); else if (held) el.focus({ preventScroll: true }); return; }
      left = wish = null; clearTimeout(hideTimer);
      if (el.classList.contains('on')) { body.scrollTop = 0; el.focus({ preventScroll: true }); return; }       // another plant's card was up
      cameAt = performance.now(); el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: close });
    }
    function close() {
      if (!open) return;
      open = left = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, H.ui.still() ? 0 : FADE);
      if (ui.onClose) ui.onClose();
    }
    // A press beside the card closes it: begun and ended there, and not a drag.
    let pressed = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    // The large view gives the focus back to the card as a whole: on to the artwork it was about.
    el.addEventListener('focus', () => { const n = left; left = null; if (n && n.isConnected) n.focus({ preventScroll: true }); });

    // Whose yard it stands in, in the village (js/hall-village-plan.js). A door that is shut has no name.
    const yardOf = p => (!(p.zone > 100) ? '' : p.mine ? tr('lotYardMine') : nameOf(p) ? tr('lotYard', { name: nameOf(p) }) : '');
    // What is worn is known by its kind and its first two colours (Look.flower).
    const isWorn = (p, worn) => { if (typeof worn !== 'string') return !!worn; const c = clean(p.colors), hex = i => String(c[i] || c[0] || '').slice(1).toLowerCase(); return worn.toLowerCase() === `${p.kind}.${hex(0)}.${hex(1)}`; };
    function fill({ plant: p, works, failed = false, worn, fruitNote = '', visit = false }) {
      badge.replaceChildren(emblem(p)); title.textContent = p.zone > 100 ? what(p) : words.title(p); title.classList.toggle('long', title.textContent.length > 26);
      body.textContent = ''; const yard = yardOf(p); if (yard) { const line = make('p', 'hallg-yard'); line.append(icon('home'), make('span', '', yard)); body.append(line); }
      if (!grown(p)) {
        const box = make('div', 'hallg-secret'), text = make('div'), to = Math.max(1, p.max - p.stage);
        text.append(make('strong', '', tr('gardenSecret')), make('p', 'h-text', tr('gardenSecretText')));
        if (p.mine) {
          const drops = make('span', 'hallg-drops'); drops.setAttribute('aria-hidden', 'true');
          for (let i = 0; i < Math.min(p.max, 14); i++) { const d = icon('drop'); if (i >= p.stage) d.classList.add('to'); drops.append(d); }
          text.append(drops, make('p', 'h-text', to === 1 ? tr('gardenLeftOne') : tr('gardenLeft', { n: to })));
        }
        box.append(text); body.append(box);
      }
      const colors = clean(p.colors);
      if (colors.length) {
        const row = make('div', 'hallg-colors'); row.setAttribute('role', 'img'); row.setAttribute('aria-label', tr('gardenColors', { n: colors.length }));
        for (const c of colors) { const d = make('i'); d.style.background = c; row.append(d); } body.append(row);
      }
      // With TENDING on there is one button to pour, in its own line below: the line of fruit has "pick" only.
      const tended = grown(p) && !!(feed && feed.tend && feed.tend()), hangs = onFruit && p.mine && grown(p) ? H.fruits.of(p.id) : null, bare = tended && !!hangs && !hangs.n && feed.may();
      const fruit = onFruit && p.mine && grown(p) ? H.fruits.line(p, { onPick: b => { pop(); return onFruit(p, b); }, note: fruitNote, hint: tended ? bare && !feed.full() : !!feed && feed.may(), onFeed: !tended && feed && feed.may() && feed.full() ? () => { pop(); feed.go(p); } : null }) : null; if (fruit) body.append(fruit);
      const care = tended ? tend(p, bare, bare && !!fruit) : null; if (care) body.append(care);
      if (onWear && p.mine && grown(p) && /^(flower|bush)$/.test(sizeOf(p))) body.append(wear(p, isWorn(p, worn), works == null && !failed && worn === undefined));
      if (visit && onVisit && !p.mine) { const b = button({ cls: 'h-btn butter hallg-wear', icon: 'home', text: tr('atelierGo') }, () => { pop(); onVisit(p); }); b.dataset.key = 'visit'; body.append(b); }
      if (shift && p.mine && shift.may(p)) body.append(elsewhere(p));
      if (pots && p.mine && pots.may()) body.append(lift(p));
      if (p.count > 0) body.append(make('p', 'hallg-many', words.works(p)));
      body.append(...list(p, works, failed));
    }
    // How often it was given paint since it was grown, and the flowers that stayed of it. What comes next is told on my
    // own plants only, and only as something to look forward to: no level, no bar. waits: the line of fruit above says
    // already that a full can does it good.
    function tend(p, bare, waits) {
      const n = whole(p.tended, 0, 1e6, 0), list = posies(p), full = p.mine && feed.full(); if (!n && !p.mine) return null;
      const box = make('div', 'hallg-tend'), row = make('div', 'hallg-care'), text = make('div'), next = p.mine && n && H.gardenRing ? H.gardenRing.next(n) : null, times = next && tr('gardenTendTimes').split('|')[next.left - 1];
      text.append(make('strong', '', n ? tr((p.mine ? 'gardenTendGave' : 'gardenTendGot') + (n === 1 ? 'Once' : ''), { n: n.toLocaleString() }) : tr('gardenTendFirst')));
      if (p.mine && !n) text.append(make('p', '', tr('gardenTendFirstText')));
      if (full && bare) text.append(make('p', '', tr('gardenTendBare')));
      if (times) text.append(make('p', '', tr('gardenTendNext_' + next.what, { times })));
      if (p.mine && !full && !waits) text.append(make('p', '', tr('gardenTendLater')));
      row.append(icon('can'), text); box.append(row);
      // Poured is poured: not by the second of two quick taps on the plant.
      if (full) { const b = button({ cls: 'h-btn small', text: tr('gardenFruitFeed') }, () => { if (performance.now() - cameAt < 450) return; pop(); feed.go(p); }); b.dataset.key = 'tend'; row.append(b); }
      if (list.length) { const bed = make('div', 'hallg-posies'); bed.setAttribute('role', 'img'); bed.setAttribute('aria-label', tr(list.length === 1 ? 'gardenTendPosiesOne' : 'gardenTendPosies', { n: list.length })); list.forEach((t, i) => bed.append(posy(t, i))); box.append(bed); }
      return box;
    }
    // To another place in my own garden. It costs nothing and nothing about the plant changes, so it is not asked twice.
    function elsewhere(p) {
      const box = make('div', 'hallg-lift'), words = make('div'), row = make('div', 'hallg-liftrow'), b = button({ cls: 'h-btn small mint', text: tr('gardenShiftGo') }, () => { if (performance.now() - cameAt < 450) return; pop(); shift.go(p); });
      b.dataset.key = 'shift'; row.append(b); words.append(make('strong', '', tr('gardenShift')), make('p', '', tr('gardenShiftText'))); box.append(icon('sprout'), words, row); return box;
    }
    // Into a pot with it. Asked once more in the same place: what becomes of the spot, and of fruit that still hangs there.
    function lift(p) {
      const box = make('div', 'hallg-lift'), head = make('strong'), more = make('p'), row = make('div', 'hallg-liftrow'), about = pots.box(), full = !!about && about.n >= about.max;
      const add = (key, cls, text, go) => { const b = button({ cls, text }, () => { if (going || performance.now() - cameAt < 450) return; pop(); go(b); }); b.dataset.key = key; row.append(b); return b; };
      const redraw = () => { const next = lift(p); box.replaceWith(next); return next; }, to = key => { const b = body.querySelector(`[data-key="${key}"]`); if (b) b.focus({ preventScroll: true }); };
      const kept = () => add('box', 'h-btn small', about && about.n ? `${tr('gardenBoxShort')} ${about.n}/${about.max}` : tr('gardenBoxShort'), () => pots.open());
      const words = make('div'); words.append(head, more); box.append(icon('pot'), words, row);
      if (wish !== p.id) {
        head.textContent = tr(full ? 'gardenPotFull' : 'gardenPotLift'); more.textContent = tr(full ? 'gardenPotFullText' : p.zone > 100 ? 'gardenPotLiftYard' : 'gardenPotLiftText');
        if (!full) add('lift', 'h-btn small', tr('gardenPotLiftGo'), () => { wish = p.id; redraw(); to('liftyes'); }); kept(); return box;
      }
      box.classList.add('asks'); const fruit = pots.fruit(p); head.textContent = tr('gardenPotSure'); more.textContent = tr(p.zone > 100 ? 'gardenPotSureYard' : 'gardenPotSureText'); more.setAttribute('role', 'status');
      if (fruit) words.append(make('p', 'hallg-warn', tr('gardenPotSureFruit', { n: fruit }))); else if (grown(p) && onFruit) words.append(make('p', '', tr('gardenPotSureLater')));
      add('liftyes', 'h-btn small coral', tr('gardenPotLiftGo'), async b => {
        going = p.id; b.setAttribute('aria-disabled', 'true'); let why = ''; try { why = await pots.lift(p); } catch (e) { console.error('garden pot error:', e); why = tr('gardenPotFailed'); }
        going = null; const line = wish === p.id && body.querySelector('.hallg-lift p'), yes = body.querySelector('[data-key="liftyes"]'); if (yes) yes.removeAttribute('aria-disabled'); if (why && line) line.textContent = why;      // (the card may have been drawn anew meanwhile)
      }); if (going) row.lastChild.setAttribute('aria-disabled', 'true');
      add('liftno', 'h-btn small', tr('gardenPotLiftNo'), () => { wish = null; redraw(); to('lift'); }); return box;
    }
    function wear(p, worn, unknown) {
      const b = button({ cls: 'h-btn hallg-wear', icon: 'flower', text: '' }, async () => {
        if (b.getAttribute('aria-disabled')) return;
        b.setAttribute('aria-disabled', 'true'); pop(); let r; const to = !worn;
        try { r = await onWear(to ? p : null); } catch (e) { console.error('garden wear error:', e); r = false; }
        b.removeAttribute('aria-disabled'); if (!r || r.ok === false) return; worn = to; dress();
      });
      const dress = () => { b.classList.toggle('pink', !worn); b.lastElementChild.textContent = tr(worn ? 'gardenWearOff' : 'gardenWear'); };
      b.dataset.key = 'wear'; dress(); if (unknown) b.style.visibility = 'hidden'; return b;       // its place is kept until it is known what I wear
    }
    const note = (key, busy) => { const n = make('p', `hallg-note${busy ? ' busy' : ''}`, tr(key)); if (busy) n.setAttribute('role', 'status'); return n; };
    function list(p, works, failed) {
      if (failed && !(works && works.length)) return [note('gardenWorksFailed')];
      if (!works) return p.count > 0 ? [note('gardenWorksLoading', true)] : [];
      const seen = [], ids = new Set();
      for (const w of works) { const k = w && typeof w === 'object' ? w : picture ? picture(w) : null; if (k && k.id != null && !ids.has(String(k.id))) { ids.add(String(k.id)); seen.push(k); } }
      if (!seen.length) return p.count > 0 ? [note('gardenWorksNone')] : [];
      const grid = make('ul', 'hallg-works');
      for (const w of seen) {
        const name = String(w.title || '') || tr('hallUntitled'), by = String(w.artistName || ''), li = make('li');
        const b = button({ cls: 'hallg-work', label: by ? tr('gardenWorkLabel', { title: name, name: by }) : name }, () => { pop(); left = b; if (onWork) onWork(w, b); });
        b.dataset.key = `w${w.id}`; b.append(photo(w), make('strong', '', name)); if (by) b.append(make('small', '', by)); li.append(b); grid.append(li);
      }
      return seen.length < p.count ? [make('p', 'h-text hallg-some', tr('gardenWorksShown', { n: seen.length.toLocaleString() })), grid] : [grid];
    }
    // As the wall asks for it (js/hall-world.js), so that the browser has it already.
    function photo(w) {
      const box = make('span', 'hallg-photo'), im = new Image(), urls = [...new Set([w.thumb, w.image].filter(Boolean))];
      const next = () => { const url = urls.shift(); if (url) { im.src = url; return; } im.remove(); box.append(icon('picture')); };
      im.alt = ''; im.crossOrigin = 'anonymous'; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.onerror = next; box.append(im); next(); return box;
    }
    return ui;
  }
})(window.Hall);
