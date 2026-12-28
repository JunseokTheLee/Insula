// Hall.feelTray — the button that is always there in the hall, and the tray it
// opens: 25 things to say with one press (2026-12-25). What they are, and who
// does what with them: js/hall-feelings.js. Needs i18n, common.js,
// hall-core.js, hall-feelings.js. Styles: css/hall-feel-tray.css (.hallf…).
// Used by js/hall.js. hall.html knows nothing of it: everything is made here.
//
//   const tray = Hall.feelTray.create({ stage, sound, onPick, dances, onDance, pushScreen, popScreen })
//       stage       the hall (#hall): the button and the tray are put into it, and it has the class
//                   .feeling while the tray is open (what the tray lies over then makes room)
//       sound       optional (Hall.sound)
//       onPick(key) one of them has been pressed: the tray closes. → false: not now (too soon after
//                   the last one); then it stays open and says so
//       dances · onDance(key | null)   optional: the dances of js/hall-dance.js, one press each, and a large button for any of
//                   them, which ends the one I dance. The tray closes
//       pushScreen(back) · popScreen()   optional (js/hall.js): Back closes the tray and nothing else
//   tray.update({ on, near, walking, dance })   every frame. dance: the one I dance, or null
//       on          the button may be used now. false: it is gone, and the tray closes
//       near        somebody is beside me. When that begins the button hops, and what opens is the kind
//                   words, not what was looked at last
//       walking     optional: I am walking. When that begins the tray closes
//   tray.isOpen · tray.open(group) · tray.close() → true if it was open
//       (close it before anything else takes a step of Back: a card, another room)
//   tray.keep(me) → { x, y, z, top } for world.follow while the tray lies before my doll, or null: its
//                   face stays above the tray also on a phone held on its side
//
// It is no dialog: the hall goes on around it, and a press anywhere else
// closes it. A press on the hall itself does only that — one does not walk
// away from somebody by closing a tray.
"use strict";
(function (H) {
  H.feelTray = { create };

  const HOP = 20000;                // ms before somebody who comes and goes makes the button hop again
  const TWICE = 320;                // ms: a second tap meant for what was there before the tray opened or closed
  const CHIN = 0.7;                 // metres: a doll's face is above this
  const WAIT = 1800;                // ms the tray says that it is too soon

  function create({ stage, sound = null, onPick, dances = null, onDance = null, pushScreen = null, popScreen = null }) {
    const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
    const press = (cls, icon, label, go) => { const b = make('button', cls), i = make('span', 'hi hi-' + icon); b.type = 'button'; i.setAttribute('aria-hidden', 'true'); b.append(i); if (label) { b.setAttribute('aria-label', label); b.title = label; } b.onclick = go; return b; };
    const pop = () => { if (sound && sound.play) sound.play('pop'); };

    const button = press('hallf', 'feel', tr('feelButton'), () => { if (isOpen) close(); else { pop(); open(); } });
    button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'hallFeelTray');
    const el = make('div', 'hallf-tray'); el.id = 'hallFeelTray'; el.tabIndex = -1; el.setAttribute('role', 'group'); el.setAttribute('aria-label', tr('feelTitle'));
    const inner = make('div'), head = make('div', 'hallf-head'), tabs = make('div', 'hallf-tabs'), wait = make('p', 'hallf-wait'), pages = make('div', 'hallf-pages');
    tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', tr('feelTitle')); wait.setAttribute('role', 'status');
    const groups = H.FEELING_GROUPS.map(group => {
      const tab = make('button', 'hallf-tab', tr('feelGroup_' + group)), page = make('div', 'hallf-page'); tab.type = 'button';
      tab.id = 'hallFeelTab-' + group; page.id = 'hallFeelPage-' + group; tab.dataset.group = page.dataset.group = group;
      tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', page.id); page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', tab.id);
      tab.onclick = () => { if (group !== shown) pop(); show(group); };
      const ones = H.FEELINGS.filter(f => f.group === group).map(f => { const b = press('hallf-one', 'f-' + f.key, '', e => pick(f.key, e)); b.append(make('span', '', tr('feel_' + f.key))); b.dataset.key = f.key; page.append(b); return b; });
      tabs.append(tab); pages.append(page); return { group, tab, page, ones };
    });
    // Dancing is no word but goes on for a while: a row of its own.
    const ball = make('div', 'hallf-dance'), twirl = press('hallf-go', 'dance', '', e => step1(null, e)), steps = (dances || []).map(key => { const b = make('button', 'hallf-step', tr('dance_' + key)); b.type = 'button'; b.dataset.key = key; b.setAttribute('aria-label', tr('danceThis', { dance: tr('dance_' + key) })); b.onclick = e => step1(key, e); return b; });
    let dancing = null; const said = make('span', '', tr('danceGo')); twirl.append(said); ball.append(twirl, ...steps); ball.setAttribute('role', 'group'); ball.setAttribute('aria-label', tr('danceGo'));
    function step1(key, e) { if (!isOpen || (e && e.detail && performance.now() - since < TWICE)) return; close(); swallow(); onDance(key || dancing); }
    head.append(tabs, wait, ...(dances ? [ball] : []), press('h-round hallf-close', 'close', tr('hallClose'), () => { close(); swallow(); })); inner.append(head, pages); el.append(inner);
    // Hidden by opacity alone, or its layer would come and go: what cannot be seen must not be reached with the
    // keyboard either. (Not on the tray itself: a card of the hall makes its neighbours inert, and undoes that.)
    const reach = yes => { inner.inert = !yes; el.setAttribute('aria-hidden', String(!yes)); }; reach(false); button.disabled = true;
    // Before the hall's cards, which lie over it.
    const before = stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels');
    if (before && before.parentNode === stage) before.before(button, el); else stage.append(button, el);

    let isOpen = false, on = false, near = false, walking = false, hopped = -HOP, shown = '', last = H.FEELING_GROUPS[0], timer = 0, step = false, top = 0, since = 0, gulp = 0;
    const page = () => groups.find(g => g.group === shown);
    // One stop for the Tab key in the row of tabs, and one among the eight or nine.
    function show(group) {
      shown = group; last = group;
      for (const g of groups) { const yes = g.group === group; g.tab.setAttribute('aria-selected', String(yes)); g.tab.tabIndex = yes ? 0 : -1; g.page.classList.toggle('on', yes); g.ones.forEach((b, i) => { b.tabIndex = i ? -1 : 0; }); }
      hush();
    }
    function hush() { clearTimeout(timer); el.classList.remove('wait'); wait.textContent = ''; }

    function open(group) {
      if (!on || isOpen) return;
      isOpen = true; since = performance.now(); clearTimeout(gulp); el.classList.remove('shut'); reach(true); const kept = last; show(H.FEELING_GROUPS.includes(group) ? group : near ? 'praise' : last); if (!group && near) last = kept;      // (what I looked at last is what I chose myself)
      el.scrollTop = 0; el.classList.add('on'); stage.classList.add('feeling'); button.setAttribute('aria-expanded', 'true'); button.classList.remove('hop');
      page().tab.focus({ preventScroll: true }); lie();
      if (pushScreen) { step = true; pushScreen(() => { step = false; close(); }); }
    }
    // Where it begins, if it lies before my doll and not beside it.
    function lie() { top = el.offsetLeft + el.offsetWidth > stage.clientWidth / 2 - 60 ? el.offsetTop : 0; }
    function close() {
      if (!isOpen) return false;
      isOpen = false; const held = el.contains(document.activeElement); el.classList.remove('on'); stage.classList.remove('feeling'); button.setAttribute('aria-expanded', 'false'); hush();
      if (held) leave(); reach(false); if (step) { step = false; popScreen(); } return true;
    }
    // The keyboard goes on from the button, or, when that is gone as well, from the hall's title.
    function leave() { const to = on ? button : stage.querySelector('#hallTitle'); if (to) to.focus({ preventScroll: true }); }
    // The tray is gone, but for a moment nothing below it can be pressed: under the last of the eight is the flower
    // button, and a flower cannot be taken back.
    function swallow() { clearTimeout(gulp); el.classList.add('shut'); gulp = setTimeout(() => el.classList.remove('shut'), TWICE); }
    function pick(key, e) {
      if (!isOpen || (e && e.detail && performance.now() - since < TWICE)) return;
      if (onPick && onPick(key) === false) { hush(); wait.textContent = tr('feelSoon'); el.classList.add('wait'); timer = setTimeout(hush, WAIT); return; }
      close(); swallow();
    }

    // ---- keys: the arrows go from tab to tab, and among the eight as they lie there; they do not walk ----
    el.addEventListener('keydown', e => {
      if (!isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Key[WASDQE]$/.test(e.code)) { close(); return; }                      // these walk, tray or not
      if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key)) { if (/^[-+=]$/.test(e.key)) e.stopPropagation(); return; }
      e.preventDefault(); e.stopPropagation();
      const at = document.activeElement, t = groups.findIndex(g => g.tab === at), row = [twirl, ...steps], d = row.indexOf(at), { ones } = page(), i = ones.indexOf(at), side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      const go = b => { if (!b) return; if (ones.includes(b)) for (const o of ones) o.tabIndex = o === b ? 0 : -1; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); };
      if (d >= 0 && side) go(row[(d + side + row.length) % row.length]);
      else if (t >= 0) {
        const n = groups.length, to = side ? (t + side + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
        if (to >= 0) { show(groups[to].group); go(groups[to].tab); } else if (e.key === 'ArrowDown') go(ones.find(b => b.tabIndex === 0));
      } else if (i >= 0) {
        // (Up and down: to the nearest in the row there. The rows need not have as many: four and five.)
        const mid = b => b.offsetLeft + b.offsetWidth / 2, up = e.key === 'ArrowUp', far = ones.filter(b => (up ? b.offsetTop < at.offsetTop : b.offsetTop > at.offsetTop)), row1 = far.filter(b => b.offsetTop === (up ? Math.max : Math.min)(...far.map(k => k.offsetTop)));
        if (up && !far.length) go(page().tab); else go(side || e.key === 'Home' || e.key === 'End' ? ones[side ? (i + side + ones.length) % ones.length : e.key === 'Home' ? 0 : ones.length - 1] : row1.sort((a, b) => Math.abs(mid(a) - mid(at)) - Math.abs(mid(b) - mid(at)))[0]);
      } else if (e.key === 'ArrowDown' || side) go(e.key === 'ArrowDown' ? ones[0] : page().tab);
    });
    // The keyboard has gone on to something else.
    el.addEventListener('focusout', e => { if (isOpen && e.relatedTarget && !el.contains(e.relatedTarget)) close(); });
    // Before the rest of the hall hears of it: Escape closes only this, and a
    // press on the hall closes it and does nothing else.
    addEventListener('keydown', e => { if (!isOpen || e.key !== 'Escape' || document.querySelector('.modal-overlay.open')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) close(); }, true);
    addEventListener('pointerdown', e => {
      if (!isOpen || el.contains(e.target) || button.contains(e.target)) return;
      if (onCanvas(e)) e.stopPropagation(); if (!again(e)) close();
    }, true);
    // A second tap of the same press changes nothing, and must not take the focus either.
    const onCanvas = e => !!e.target.classList && e.target.classList.contains('hall-canvas'), again = e => onCanvas(e) && performance.now() - since < TWICE;
    addEventListener('mousedown', e => { if (isOpen ? again(e) : el.contains(e.target)) e.preventDefault(); }, true);
    // Two fingers: css touch-action says it already, but Safari's own gesture does not ask it everywhere.
    for (const n of [button, el]) { n.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); n.addEventListener('gesturestart', e => e.preventDefault()); }
    addEventListener('resize', () => { if (isOpen) lie(); });
    button.firstElementChild.addEventListener('animationend', () => button.classList.remove('hop'));

    function update({ on: may = false, near: by = false, walking: gone = false, dance = null } = {}) {
      if (dance !== dancing) { dancing = dance; said.textContent = tr(dance ? 'danceStop' : 'danceGo'); twirl.toggleAttribute('data-stop', !!dance); for (const b of steps) b.setAttribute('aria-pressed', String(b.dataset.key === dance)); }
      if (!!may !== on) { on = !!may; const held = document.activeElement === button; button.classList.toggle('on', on); if (on) button.disabled = false; else { close(); if (held) leave(); button.disabled = true; } }
      if (!!gone !== walking) { walking = !!gone; if (walking) close(); }
      if (!!by !== near) {
        near = !!by; button.classList.toggle('near', near);
        if (near && on && !isOpen && performance.now() - hopped > HOP) { hopped = performance.now(); button.classList.add('hop'); } else if (!near) button.classList.remove('hop');
      }
    }
    show(last);
    const keep = m => (isOpen && top ? { x: m.x, y: CHIN + (m.seat ? m.seat.y - H.RIG.body.bottom : 0), z: m.z, top } : null);
    return { update, open, close, keep, get isOpen() { return isOpen; } };
  }
})(window.Hall);
