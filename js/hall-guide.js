// Hall.guide — learning one's way about by doing it (2026-12-25): one thing at
// a time, a finger that points at it, a word of praise, and on to the next.
// Needs i18n, hall-core.js, hall-viewer.js (Hall.ui), hall-garden-plan.js.
// Styles: css/hall-guide.css (.hallt-). Used by js/hall.js only.
//
// Hall.guide.create({ … what hall.js lends it }) -> guide
//   guide.on              it has the floor: asking, teaching, or about to ask. Cards that come by themselves
//                         (signing in, the welcome present, the garden's first word) wait until it is false
//   guide.pass()          I am after something else: "shall we?" steps aside, and is asked again at the next visit
//   guide.start(kind)     'hall' | 'garden': that part from the beginning (the menu's "again"); walks into the
//                         room it belongs to
//   guide.update(dt)      every frame, also while the large view covers the hall
//   guide.told(what, ok)  'soaked' a picture's colours are in · 'sewn' a piece is on my clothes, or could not be
//   guide.takes(button)   a button of the page has been pressed: 'flower' | 'closet' | 'menu' | 'can' | 'find'.
//                         true: that was practice, and nothing else is to happen. No flower is left, nothing is
//                         planted here: neither can be undone, and the flower's artist would be told
//   guide.newcomer()      somebody else is signed in now: whether to ask is a new question
//
// What it borrows: { world, actors, sound, settings, stage, mount, viewer, garden, pads } and
//   busy() between rooms, or the site's own dialog is up · over() something but the large view lies over the hall
//   sure() it is known who I am · blank() nothing is known of me: no colours, things, plants, pictures seen
//   errand(kind) I have come for something in particular · guest() · near() 'cat' | 'share' | '' the buttons that are up
//   fresh(art) it has colours for me · soaking() 0..1 how far they are · canView(work) a guest may see it large
//   walk toArt openArt toSeat goTo   what a tap would have done
//
// WHO IS ASKED. "Shall we?" comes up by itself once: in the hall for somebody
// of whom nothing is known yet, in the garden for somebody without a plant.
// Never for those who have come with an errand (?artwork=, ?closet, back from
// signing in). "I know my way" is for good; "next time" asks again at the next
// visit; "never again" also ends the garden's part and the short words about
// the cat and about sharing a snack. All of it is remembered in this browser
// only (localStorage), nothing is asked of the database.
//
// NOTHING GETS STUCK. A step that cannot be done here (no picture gives
// colours, no bench is free, a guest has seen their number of pictures) is
// told instead, with a "next" button; after 20 seconds without getting any
// further a button shows how, my doll doing it; and if that does not help
// either, the step is told, too. While something else is open, or in the wrong
// room, everything waits.
//
// Android (CLAUDE.md §7): the card and the finger are on the page from the
// start, on layers they keep; only opacity and transform change.
"use strict";
(function (H) {
  const P = H.gardenPlan, { forward, heading, turnTo } = H.util;
  H.guide = { create };

  const NOTE = 'weavo.hall.guide';                     // { hall, garden: 'later' | 'known' | 'done', never, tips: [] }
  const PARTS = { hall: ['walk', 'look', 'color', 'view', 'sit', 'flower', 'closet', 'menu'], garden: ['plant', 'can', 'sow', 'find', 'pads'] };
  const STUCK = 20, GOOD = 1.5, ASIDE = 4, ENDED = 8, IGNORED = 30, TIP = 8;         // seconds
  const SWAP = 150;                                    // ms, as in css/hall-guide.css

  function create(h) {
    const { make, icon, button } = H.ui, { world, actors, sound, settings, stage, viewer, garden, pads } = h, me = actors.me, THREE = h.THREE;
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches, way = key => tr(key + (keys ? 'Keys' : 'Touch'));
    const off = settings.hallGuideEnabled === false;

    // ---------- what is remembered ----------
    let notes = {};
    function recall() { try { notes = JSON.parse(localStorage.getItem(NOTE)) || notes; } catch (e) { /* private mode: for this visit */ } return notes; }
    function note(k, v) { notes = { ...recall(), [k]: v }; try { localStorage.setItem(NOTE, JSON.stringify(notes)); } catch (e) { /* as above */ } }
    const tips = () => (Array.isArray(recall().tips) ? notes.tips : []);

    // ---------- the card and the finger ----------
    const card = make('section', 'hallt h-card'), pic = make('span', 'hallt-pic'), text = make('p', 'hallt-text'), line = make('i', 'hallt-line'), row = make('div', 'hallt-go'), said = make('p', 'hallu-sr');
    const spot = make('div', 'hallt-spot'), ring = make('i', 'hallt-ring'), hand = icon('tap');
    card.setAttribute('role', 'group'); card.setAttribute('aria-label', tr('hallGuideName')); card.inert = true; text.id = 'halltText'; line.setAttribute('aria-hidden', 'true'); line.append(make('b')); said.setAttribute('role', 'status');
    hand.classList.add('hallt-hand'); spot.setAttribute('aria-hidden', 'true'); spot.append(ring, hand);
    card.append(pic, text, line, row); h.mount.append(card, spot, said);

    const canvas = document.getElementById('hallCanvas');
    // [W] in a sentence is a key on the keyboard.
    function write(words) { text.textContent = ''; for (const bit of words.split(/(\[[^\]]+\])/)) if (bit) text.append(/^\[.+\]$/.test(bit) ? make('kbd', '', bit.slice(1, -1)) : bit); }
    let up = false, sign = '', swapping = 0, swapped = 0, spoken = '';
    const press = (cls, key, go) => button({ cls: `h-btn small ${cls}`, text: tr(key) }, e => {
      if (e.detail && performance.now() - swapped < 350) return;        // meant for the button that stood here a moment ago
      sound.play('pop', 0.7); go();
    });
    // What is on it: { place, icon, tone, text, count, left, go: [[class, words, what it does], …] }
    function put(v) {
      const now = v ? [v.place, v.icon, v.text, v.count, v.left && v.left[1], ...v.go.map(g => g[1])].join('|') : '';
      if (now === sign) return; sign = now; clearTimeout(swapping);
      if (!v) { show(false); return; }
      const fill = () => {
        const held = card.contains(document.activeElement); swapped = performance.now(); card.dataset.place = v.place; card.dataset.tone = v.tone;
        pic.replaceChildren(icon(v.icon)); write(v.text); row.replaceChildren();
        if (v.count) row.append(make('span', 'hallt-count', v.count));
        if (v.left) row.append(press('hallt-quiet', v.left[1], v.left[2]));
        for (const [cls, key, go] of v.go) row.append(press(cls, key, go));
        row.classList.toggle('pair', v.go.length > 1); if (held) (v.go.length ? row.lastChild : canvas).focus({ preventScroll: true });       // (not onto "skip")
        if (spoken !== v.text) { spoken = v.text; said.textContent = v.text.replace(/[[\]]/g, ''); }
        show(true);
      };
      if (!up) { fill(); return; }
      card.classList.remove('on'); swapping = setTimeout(fill, H.ui.still() ? 0 : SWAP);       // gone, changed, there again
    }
    function show(on) {
      if (!on && card.contains(document.activeElement)) canvas.focus({ preventScroll: true });
      up = on; card.classList.toggle('on', on); card.inert = !on; if (!on) point(null);
    }
    let pointing = '';
    function point(at, how = 'tap') {
      const now = at ? how : ''; if (now !== pointing) { pointing = now; spot.classList.toggle('on', !!at); if (at) spot.dataset.how = how; }
      if (!at) return; spot.style.transform = `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) rotate(${at.above ? 180 : 0}deg)`;
      const size = `${Math.round(at.r || 34)}|${Math.round(at.low || 0)}`; if (spot.dataset.size !== size) { spot.dataset.size = size; spot.style.setProperty('--r', size.split('|')[0] + 'px'); spot.style.setProperty('--low', size.split('|')[1] + 'px'); }
    }

    // ---------- where things are on the screen ----------
    const v = new THREE.Vector3();
    function project(p) {
      const c = world.camera; v.set(p.x, p.y, p.z).applyMatrix4(c.matrixWorldInverse); if (v.z > -0.2) return null; v.applyMatrix4(c.projectionMatrix);
      return { x: (v.x + 1) / 2 * stage.clientWidth, y: (1 - v.y) / 2 * stage.clientHeight };
    }
    // Not under the card, nor under the page's own rows of buttons.
    let box = null;
    function free(q) {
      if (!q || q.x < 26 || q.x > stage.clientWidth - 34 || q.y < 62 || q.y > stage.clientHeight - 50) return false;
      return !box || q.x < box.left - 14 || q.x > box.right + 14 || q.y < box.top - 40 || q.y > box.bottom + 14;
    }
    // Behind my own doll, as the camera sees it.
    function behindMe(p, q) {
      const c = world.camera.position, foot = project({ x: me.x, y: 0, z: me.z }), top = project({ x: me.x, y: 1.05, z: me.z }); if (!foot || !top || Math.hypot(p.x - c.x, p.z - c.z) < Math.hypot(me.x - c.x, me.z - c.z)) return false;
      const tall = foot.y - top.y; return Math.abs(q.x - foot.x) < tall * 0.42 && q.y > top.y - 8 && q.y < foot.y;
    }
    const inSight = p => { const q = project(p); return free(q) && !behindMe(p, q) ? q : null; };
    // A picture: the first part of it that nothing lies over.
    function onPicture(a) {
      const f = forward(a.yaw), across = { x: -f.z, z: f.x };
      for (const [i, j] of [[0, 0], [0, -0.3], [0.3, -0.2], [-0.3, -0.2], [0.3, 0.25], [-0.3, 0.25]]) { const q = project({ x: a.x + across.x * a.w * i, y: a.y + a.h * j, z: a.z + across.z * a.w * i }); if (free(q) && !behindMe(a, q)) return q; }
      return null;
    }
    // A button of the page, or something in the large view.
    function onElement(el, r) {
      const n = typeof el === 'string' ? stage.querySelector(el) : el; if (!n) return null;
      const b = n.getBoundingClientRect(), s = stage.getBoundingClientRect(), st = getComputedStyle(n); if (!b.width || st.visibility === 'hidden' || Number(st.opacity) < 0.1) return null;
      return { x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2, r: r || Math.max(b.width, b.height) / 2 + 9, low: r ? 0 : b.height * 0.34, above: !r && b.top - s.top > s.height / 2 };
      // (low, above: the finger touches the edge, from below or from above, so that what is on the button can be read)
    }

    // ---------- the steps ----------
    // text() what it says now · at() where the finger is, null: nowhere · far() the thing out in the room that is to be in view
    // able() it can be done here · done() · demo() my doll does it · tell() the words when it is only told
    let s = null;                                      // the step that is on, and what has happened in it
    const nearest = list => list.reduce((b, a) => { const d = Math.hypot(a.x - me.x, a.z - me.z); return !b || d < b.d ? { a, d } : b; }, null);
    const art = fits => { const n = nearest(world.arts.filter(fits)); return n && n.a; };
    const before = a => !!a && me.art === a && !me.walking && !me.path;       // I stand in front of it
    const camYaw = () => { const c = world.camera.position; return heading(c.x, c.z, me.x, me.z); };
    const sews = () => settings.hallPatternEnabled !== false && !!H.patches;
    const plantAt = p => { const q = P.plot(p.plot), size = P.KINDS[p.kind] ? P.KINDS[p.kind].size : 'small', tall = { small: 0.3, large: 0.45, bush: 0.6, tree: 1.2, big: 1.5 }[size] || 0.3; return { x: q.x, z: q.z, y: Math.max(0.15, tall * Math.min(1, p.stage / p.max)) }; };

    // Something else that answers to a tap stands before it, or beside it.
    function hidden(q) {
      const far = Math.hypot(q.x - me.x, q.z - me.z), to = heading(me.x, me.z, q.x, q.z), others = [...world.seats, ...(garden.zone ? world.arts : []), ...(pads.any ? pads.list : [])];
      return others.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 0.9 || (Math.hypot(o.x - me.x, o.z - me.z) < far && Math.abs(turnTo(heading(me.x, me.z, o.x, o.z), to)) < 0.3));
    }

    const STEPS = {
      walk: {
        icon: 'walk', tone: 'butter', text: () => way('hallGuideWalk'), how: keys ? 'tap' : 'push',
        begin() { s.gone = 0; s.x = me.x; s.z = me.z; const f = forward(camYaw() - 0.75), q = world.settle(me.x + f.x * 1.7, me.z + f.z * 1.7, H.BODY_R); s.floor = { x: q.x, y: 0, z: q.z }; },
        watch() { const d = Math.hypot(me.x - s.x, me.z - s.z); s.x = me.x; s.z = me.z; if (d < 0.8 && me.walking) s.gone += d; },
        at: () => (keys ? s.gone > 0 ? null : inSight(s.floor) : onElement('#hallStick', 64)),
        done: () => s.gone > 1,
        demo: () => { const f = forward(camYaw() - 0.75), q = world.settle(me.x + f.x * 2, me.z + f.z * 2, H.BODY_R); h.walk({ x: q.x, z: q.z }); },
      },
      look: {
        icon: 'look', tone: 'blue', text: () => way('hallGuideLook'), how: 'swipe',
        begin() { s.turned = 0; s.yaw = camYaw(); },
        watch() { const y = camYaw(); if (world.hand < 0.12) s.turned += Math.abs(turnTo(y, s.yaw)); s.yaw = y; },
        at: () => (world.hand < 0.5 ? null : { x: stage.clientWidth / 2, y: stage.clientHeight * (box && box.bottom < stage.clientHeight / 2 ? 0.52 : 0.4), r: 0 }),
        done: () => s.turned > 0.6 || (s.shown && performance.now() - s.shown > 1900),
        demo: () => { s.shown = performance.now(); world.turnTo(camYaw() + 1, true); },
      },
      color: {
        icon: 'drop', tone: 'lilac', good: 'hallGuideColorGood', tell: () => tr('hallGuideColorTell'),
        text: () => tr(before(s.art) || h.soaking() ? 'hallGuideColorStay' : 'hallGuideColor'),
        able() { if (h.soaking()) return true; if (me.art && h.fresh(me.art)) s.art = me.art; else if (!s.art || !world.arts.includes(s.art) || !h.fresh(s.art)) s.art = art(h.fresh); return !!s.art; },
        at: () => (before(s.art) || h.soaking() || !s.art ? null : onPicture(s.art)), far: () => s.art,
        line: h.soaking, done: () => !!s.soaked,
        demo: () => h.toArt(s.art),
      },
      view: {
        icon: 'picture', tone: 'pink', tell: () => tr('hallGuideViewTell'),
        begin() { s.ok = false; },
        text: () => tr(!viewer.isOpen ? (before(s.art) ? 'hallGuideView' : 'hallGuideViewFar') : s.tried ? 'hallGuideViewClose' : sews() ? 'hallGuideViewSew' : 'hallGuideViewRead'),
        able() { if (viewer.isOpen) return true; if (me.art) s.art = me.art; else if (!s.art || !world.arts.includes(s.art)) s.art = art(() => true); return !!s.art && h.canView(s.art.work); },
        watch() { if (viewer.isOpen) s.opened = true; },
        at() {
          if (!viewer.isOpen) return s.art && onPicture(s.art); if (s.tried || !sews()) return onElement('.hallv-x');
          return stage.querySelector('.hallv.zoomed') ? null : onElement('.hallv-pic.in', 40);
        },
        far: () => (viewer.isOpen ? null : s.art),
        done: () => s.opened && !viewer.isOpen,
        good: () => (s.ok ? 'hallGuideViewGood' : null),
        demo() { if (!viewer.isOpen) { h.openArt(s.art); return; } const b = stage.querySelector('.hallv-sew'); if (s.tried || !sews() || !b) viewer.close(); else b.click(); },
      },
      sit: {
        icon: 'sit', tone: 'mint', good: 'hallGuideSitGood', text: () => tr('hallGuideSit'), tell: () => tr('hallGuideSitTell'),
        able() { s.seat = actors.freeSeat(me.x, me.z, 99); return !!me.seat || !!s.seat; },
        at: () => (me.path || !s.seat ? null : inSight({ x: s.seat.x, y: s.seat.top || 0.5, z: s.seat.z })), far: () => s.seat,
        done: () => !!me.seat, demo: () => h.toSeat(s.seat),
      },
      flower: { icon: 'flower', tone: 'pink', tell: () => tr(h.guest() ? 'hallGuideFlowerGuest' : 'hallGuideFlower'), at: () => onElement('#hallFlower') },
      closet: { icon: 'hanger', tone: 'lilac', tell: () => tr('hallGuideCloset'), at: () => onElement('#hallCloset') },
      menu: { icon: 'menu', tone: 'butter', tell: () => tr('hallGuideMenu'), at: () => onElement('#hallMenu') },

      plant: {
        icon: 'sprout', tone: 'mint', good: 'hallGuidePlantGood', text: () => tr('hallGuidePlant'), tell: () => tr('hallGuidePlantTell'),
        // The nearest: before the camera rather than behind it, and none that a bench, a sign or an easel may hide.
        able() {
          if (garden.isOpen) return true; const all = garden.plants, y = camYaw();
          if (!s.plant || !all.some(p => p.id === s.plant.id)) s.plant = all.map(p => { const q = P.plot(p.plot); return { p, d: q ? Math.hypot(q.x - me.x, q.z - me.z) + 3 * Math.abs(turnTo(heading(me.x, me.z, q.x, q.z), y)) + (hidden(q) ? 6 : 0) : 1e9 }; }).sort((a, b) => a.d - b.d).map(k => k.p)[0] || null;
          return !!s.plant;
        },
        watch() { if (garden.isOpen) s.opened = true; }, at: () => s.plant && inSight(plantAt(s.plant)), far: () => s.plant && plantAt(s.plant),
        done: () => s.opened && !garden.isOpen, demo: () => garden.tap({ kind: 'plant', plant: s.plant }),
      },
      can: { icon: 'can', tone: 'butter', tell: () => { const p = garden.paint, have = Math.min(p.works.length, p.need); return tr(have < p.need ? 'hallGuideCan' : 'hallGuideCanFull', { have, need: p.need }); }, at: () => onElement('.hallg-can') },
      sow: { icon: 'flower', tone: 'pink', tell: () => tr(h.guest() ? 'hallGuideSowGuest' : garden.first ? 'hallGuideSow' : 'hallGuideSowMore'), at: () => onElement('.hallg-can') },
      find: { icon: 'sprout', tone: 'mint', tell: () => tr(garden.first ? 'hallGuideFind' : 'hallGuideFindMine'), at: () => onElement('.hallg-find') },
      pads: {
        icon: 'puzzle', tone: 'lilac', here: () => pads.any && garden.zone === 1,
        begin() { const n = nearest(pads.list); s.pad = n && { x: n.a.x, y: 0.2, z: n.a.z }; },
        tell: () => tr('hallGuidePads'), at: () => s.pad && inSight(s.pad), far: () => s.pad,
      },
    };
    // Which button of the page is practised in which step.
    const BUTTON = { flower: 'flower', closet: 'closet', menu: 'menu', can: 'can', sow: 'can', find: 'find' };

    // ---------- the course of it ----------
    let phase = '', run = null, clock = 0, aside = null, tip = null, tipRest = 0;      // clock: seconds the present card has been read
    // (The ateliers' village is neither: nothing is practised there, and a part that has begun waits until I am back.)
    const placeOf = () => (!garden.zone ? 'hall' : P.isVillage && P.isVillage(garden.zone) ? 'village' : 'garden'), away = () => !!run && run.kind !== placeOf();
    const teaching = () => !!run && !away();

    function start(kind) {
      if (off) return; settled[kind] = true; wanting = ''; tip = null; aside = null;
      if (!/^(done|known)$/.test(recall()[kind])) note(kind, 'later');       // left half way through: asked again next time
      run = { kind, keys: null, i: 0 }; s = null; go('do');
      if (kind !== placeOf()) h.goTo(kind === 'garden' ? 'garden' : 'main');
    }
    function go(next) { phase = next; clock = 0; aside = null; }
    function begin() {
      if (!run.keys) run.keys = PARTS[run.kind].filter(k => !STEPS[k].here || STEPS[k].here());
      const key = run.keys[run.i], d = STEPS[key]; s = { key, d, stuck: 0, demos: 0, out: 9, told: false, was: '' };
      if (d.begin) d.begin(); s.told = !d.text || (d.able && !d.able()) || d.done();
    }
    function next() { s = null; if (++run.i < (run.keys || PARTS[run.kind]).length) go('do'); else { note(run.kind, 'done'); go('end'); if (!me.petting) actors.gesture(null, 'cheer'); sound.play('greet'); } }
    function finish() { const was = run; run = s = null; go(''); if (was && was.keys && was.kind === 'garden' && garden.zone) garden.resume(); }        // (a full can is in my hand again)
    function leave(never) { if (never) note('never', true); else { note('never', undefined); note(run.kind, 'later'); } finish(); }       // (the later word counts)

    // ---------- whether to ask ----------
    const settled = {}; let wanting = '', looked = 0, still = 0;
    function decide(now) {
      if (phase && !(phase === 'tip' || away())) { wanting = ''; return; }
      const kind = placeOf(); if (wanting && wanting !== kind) wanting = ''; if (kind === 'village') return;
      if (wanting || settled[kind] || now - looked < 300 || !h.sure() || h.busy()) return; looked = now;
      settled[kind] = true; const n = recall();        // looked at once: who empties the wardrobe later on is no newcomer
      if (off || n.never || !(n[kind] === undefined || n[kind] === 'later') || h.errand(kind)) return;
      if (n[kind] === 'later' || (kind === 'garden' ? garden.first : h.blank())) wanting = kind;
    }

    // ---------- what the card says ----------
    const place = () => (viewer.isOpen ? 'view' : phase === 'tip' ? 'tip' : 'hall');
    function face() {
      if (phase === 'ask') return { icon: 'talk', tone: 'butter', text: tr(run.kind === 'garden' ? 'hallGuideAskGarden' : 'hallGuideAsk'), go: [['soft', 'hallGuideKnow', () => { note(run.kind, 'known'); finish(); }], ['main', 'hallGuideYes', () => start(run.kind)]] };
      if (phase === 'leave') return { icon: 'help', tone: 'blue', text: tr('hallGuideLeave'), left: ['', 'hallGuideStay', () => go('do')], go: [['soft', 'hallGuideNever', () => leave(true)], ['main', 'hallGuideLater', () => leave(false)]] };
      if (phase === 'end') return { icon: 'heart', tone: 'pink', text: tr(run.kind === 'garden' ? 'hallGuideEndGarden' : 'hallGuideEnd'), go: [['main', 'hallGuideOk', finish]] };
      if (phase === 'tip') return { icon: tip === 'cat' ? 'cat' : 'cookie', tone: 'mint', text: tr(tip === 'cat' ? 'hallGuideCat' : 'hallGuideShare'), go: [['main', 'hallHelpDone', () => endTip(true)]] };
      const count = `${run.i + 1}/${run.keys.length}`, left = ['', 'hallGuideSkip', () => go('leave')], d = s.d;
      if (aside) return { icon: aside.icon, tone: aside.tone, text: aside.text, count, left, go: [] };
      if (phase === 'good') { const g = typeof d.good === 'function' ? d.good() : d.good; return { icon: 'sparkle', tone: 'butter', text: tr(g || `hallGuideGood${1 + run.i % 3}`), count, left, go: [] }; }
      if (s.told) return { icon: d.icon, tone: d.tone, text: d.tell ? d.tell() : d.text(), count, left, go: [['main', 'hallGuideNext', next]] };
      return { icon: d.icon, tone: d.tone, text: d.text(), count, left, go: d.demo && s.stuck > STUCK ? [['mint', 'hallGuideShow', demo]] : [] };
    }
    function demo() { s.stuck = 0; s.demos++; s.d.demo(); }
    function endTip(read) { if (read && tip) note('tips', [...new Set([...tips(), tip])]); tip = null; tipRest = 3; go(''); }

    // ---------- every frame ----------
    let was = false;
    function update(dt) {
      const now = performance.now(); decide(now);
      const busy = h.busy(), over = h.over(), inView = viewer.isOpen && !!s && s.key === 'view', seen = !busy && !over && (!viewer.isOpen || inView);
      const has = guide.on; if (has !== was) { was = has; stage.classList.toggle('guiding', has); }
      still = seen ? still + dt : 0;
      if (wanting && still > 0.9) { run = { kind: wanting, keys: null, i: 0 }; s = null; wanting = ''; go('ask'); }
      if (!phase || phase === 'tip') short(dt, seen);
      if (!phase || away()) { put(null); return; }
      if (run && run.kind === 'garden' && phase !== 'ask') garden.putDown();       // with the can in hand a tap would plant
      if (phase === 'do' && !busy) step(dt, seen);
      if (!phase) { put(null); return; }
      if (seen) {
        clock += dt;
        if (phase === 'good' && clock > GOOD) next();
        else if ((phase === 'end' && clock > ENDED) || (phase === 'ask' && clock > IGNORED)) finish();
        else if (aside && (aside.left -= dt) <= 0) aside = null;
      }
      if (phase === 'do' && !s && seen) return;                 // the next one begins with the next frame
      if (!phase || !seen || (viewer.isOpen && stage.querySelector('.hallv.reading'))) { put(null); return; }
      put({ place: place(), ...face() });
      box = up ? card.getBoundingClientRect() : null;
      const shows = phase === 'do' && !aside && !(s.told && s.d.text), at = shows && up && s.d.at ? s.d.at() : null; point(at, s && s.d.how);
      line.style.transform = `scaleX(${phase === 'do' && !aside && s.d.line && !s.told ? s.d.line().toFixed(3) : 0})`;
      if (shows) bring(dt, at);
    }
    function step(dt, seen) {
      if (!s) { if (!seen) return; begin(); }
      const d = s.d; if (d.watch) d.watch();
      if (s.used) { if (seen) next(); return; }                // the wardrobe, or the menu, has been opened and closed again
      if (s.told) return;
      if (d.done()) { go('good'); sound.play('pop', 0.8); return; }
      if (d.able && !d.able()) { s.told = true; return; }
      if (!seen) return;
      const words = d.text(); if (words !== s.was) { s.was = words; s.stuck = s.demos = 0; }       // a step may have parts, each to be shown
      if (!me.path && !me.walking && !(d.line && d.line())) s.stuck += dt;
      if (s.demos > 1 && s.stuck > 6) s.told = true;
    }
    // What it is about is out of sight: the camera goes round to it, unless the visitor is turning it.
    function bring(dt, at) {
      const f = s.d.far ? s.d.far() : null; if (!f || at || me.path || me.walking || before(f) || (s.d.line && s.d.line())) { s.out = at ? 0 : Math.min(s.out, 2); return; }
      if ((s.out += dt) < 5 || world.hand < 2) return; s.out = 0;
      // What stands on the floor is to be beside my doll on the screen, not behind it.
      const to = heading(me.x, me.z, f.x, f.z), low = f.work ? 0 : 0.3; world.turnTo(to + (turnTo(to, camYaw()) < 0 ? low : -low), true);
    }
    // The first cat beside me, the first person to eat with: a word each, once.
    function short(dt, seen) {
      if (off || wanting) { if (tip) endTip(false); return; }
      const what = seen ? h.near() : ''; tipRest = Math.max(0, tipRest - dt);
      if (!tip) { if (what && !tipRest && !recall().never && !tips().includes(what)) { tip = what; go('tip'); } return; }
      clock += dt; if (what !== tip || clock > TIP) endTip(clock > 1.5);
    }

    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || !up || viewer.isOpen || h.over()) return;
      if (phase === 'do' || phase === 'good') go('leave'); else if (phase === 'leave') go('do'); else if (phase === 'tip') endTip(true); else finish();
    });

    const guide = {
      get on() { return !!wanting || (!!phase && phase !== 'tip' && !away()); },
      start, update,
      pass() { if (phase === 'ask') finish(); else if (!phase) wanting = ''; },
      told(what, fine) { if (!s) return; if (what === 'soaked') s.soaked = true; else if (what === 'sewn') { s.tried = true; s.ok = s.ok || !!fine; } },
      takes(name) {
        if (!teaching() || !/^(do|good|leave)$/.test(phase)) return false;
        const own = !!s && BUTTON[s.key] === name && phase === 'do';
        if (name === 'closet' || name === 'menu') { if (own) s.used = true; return false; }
        if (own) next(); else { const d = STEPS[name]; if (phase === 'leave') go('do'); aside = { icon: d.icon, tone: d.tone, text: d.tell(), left: ASIDE }; }
        return true;
      },
      newcomer() { if (!run) { delete settled.hall; delete settled.garden; wanting = ''; } },
      get state() { return { phase, wanting, kind: run && run.kind, key: s && s.key, i: run ? run.i : -1, told: !!s && s.told, stuck: s ? s.stuck : 0, tip, up, text: up ? text.textContent : '' }; },         // for tests
      hurry(sec) { if (s) s.stuck += sec; },           // for tests
    };
    return guide;
  }
})(window.Hall);
