// Hall.atelierLetters — letters of invitation (초대장, 2026-12-26), the
// visitor's side of them: leaving one in somebody's atelier, the card with
// those that have come for me, and the little rack beside the door they stand
// in. The rules: js/hall-atelier-plan.js, LETTERS OF INVITATION. Needs i18n,
// common.js, auth.js, hall-core.js, hall-atelier-plan.js, hall-viewer.js
// (Hall.ui). Styles: css/hall-atelier-letters.css and the menu's sheet
// (.hallp, css/hall-panels.css). Made and used by js/hall-atelier.js only.
//
// Hall.atelierLetters.create({ THREE, world, actors, settings, sound, mount, data, reduced, say, cover, uncover, …what it is lent }) -> letters
//      member()   I have an account that is filled in · ask(kind)   the card that asks a guest to sign in
//      busy()     something lies over the hall, or a room is being changed · calm()   a promise of a quiet moment
//      walk(to)   sends my doll there · goTo(id)   to that room · open()   Promise: who may come into mine, null = not chosen, undefined = not known
//      petals(at, colors)   some fly up there
//   letters.enter(room)      I am in that atelier now · letters.leave() · letters.place()   its walls have moved
//   letters.can              it is somebody else's, and I may leave one here (as far as is known)
//   letters.write()          asks whether to leave one, and does
//   await letters.came(gone, all)   the last thing that comes up on arriving: those I have not seen; all: those I have, too, and a
//                            word when there is none. gone(): I have left, or am somebody else by now
//   letters.near()           I stand at my own rack, with something in it · letters.show()   the card with all of them
//   letters.tap(hit) -> bool · letters.update(dt) · letters.hint() -> text | null · letters.isOpen · letters.close()
//   letters.shut(owner)      their door did not open to me: the letter has been taken back, or its days are over
//   letters.recalled()       I have chosen to be alone: what I had left is taken back
//
// THE RACK stands between the door and the cork board, where no furniture may
// (HALL and AISLE in js/hall-atelier-place.js) and nobody can walk: closer to
// the wall than a doll gets. In my own atelier it is there while a letter is;
// in somebody else's it holds the one I have left, and only I see it: that is
// remembered in this browser, nothing of it is sent to the others. One mesh.
"use strict";
(function (H) {
  H.atelierLetters = { create };
  const { make, icon, button, face, dialog, endDialog, still } = H.ui, { smooth, clamp, heading } = H.util;
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const DAY = 864e5, OPEN = 30, REST = 7;                  // days a letter opens the door · until the next one for the same person
  const NOTES = 'weavo.hall.letters.';                     // + my id: { owner: when } those I have left, on this browser
  const SPOT = { x: 1.86, z: 0.17 };                       // metres from the left end of the near wall, and from the wall itself
  const NEAR = 1.0, FLY = 1.15;
  const COLORS = ['#ff9b82', '#ffd67a', '#ffc6c2', '#d3c2f0'];

  // ---------- the shapes ----------
  const PAPER = [[0xfffaf0, 0xf6dfc0, 0xe8705c], [0xffc9cc, 0xf3a7ac, 0xfffaf0], [0xc6e6f1, 0x9ccce0, 0xffcf5a]];
  const W = 0.34, TALL = 0.24;
  // One envelope round its middle, the same from both sides: one comes to it from the room, and the camera looks from the door.
  function envelope(THREE, s, [paper, fold, seal], x, y, z, turn) {
    const a = W / 2, b = TALL / 2, c = Math.cos(turn), k = Math.sin(turn);
    const flat = (points, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(q => new THREE.Vector2(...q))), { depth: thick, bevelEnabled: false });
    const put = (geo, color, v, d, side) => s.add(geo, color, x - v * k, y + v * c, z + side * d, { rz: turn * side, ry: side < 0 ? Math.PI : 0 });
    s.box(x, y, z, W, TALL, 0.016, paper, { rz: turn });
    for (const side of [1, -1]) {
      put(flat([[-a + 0.004, b - 0.002], [0, -0.022], [a - 0.004, b - 0.002]], 0.005), fold, 0, 0.008, side);
      put(flat([[0, -0.05], [0.05, 0.004], [0.048, 0.032], [0.024, 0.043], [0, 0.024], [-0.024, 0.043], [-0.048, 0.032], [-0.05, 0.004]], 0.007), seal, -0.012, 0.012, side);
    }
  }
  // The rack of honey-coloured wood, with up to three of them in it.
  function rack(THREE, n) {
    const s = H.sculpt(THREE), HONEY = 0xe0a55e, PALE = 0xf6dcae, BARK = 0xb97a3c;
    s.cyl(0, 0.006, 0, 0.27, 0.28, 0.012, 0xffe0c4, { seg: 32, scale: [1, 1, 0.62] });
    s.box(0, 0.035, 0, 0.42, 0.04, 0.2, HONEY); for (const e of [-1, 1]) { s.box(0, 0.115, e * 0.09, 0.4, 0.05, 0.02, PALE); for (const u of [-1, 1]) { s.cyl(u * 0.2, 0.09, e * 0.09, 0.015, 0.017, 0.13, BARK, { seg: 10 }); s.ball(u * 0.2, 0.168, e * 0.09, 0.024, 0.024, 0.024, 0xffcf5a, { seg: 12 }); } }
    const at = [[[0, 0, 0.05]], [[-0.03, -0.034, -0.11], [0.03, 0.034, 0.09]], [[0.045, -0.055, 0.17], [-0.045, 0, -0.16], [0.005, 0.055, 0.03]]][Math.min(n, 3) - 1] || [];
    at.forEach(([x, z, turn], i) => envelope(THREE, s, PAPER[at.length - 1 - i], x, 0.06 + TALL / 2 + Math.abs(Math.sin(turn)) * W * 0.32, z, turn));
    return s.mesh();
  }

  function create(h) {
    const { THREE, world, actors, sound, mount, data: D, say, cover, uncover } = h, P = H.atelierPlan, now = () => performance.now(), pause = ms => new Promise(r => setTimeout(r, ms));
    let here = null, turn = 0, off = false;                // turn: another room, another number
    const none = new Set();                                // owners with whom there is nothing to be left just now, for this visit

    // ---------- those I have left ----------
    const notes = () => { try { const k = JSON.parse(localStorage.getItem(NOTES + me.id)); return k && typeof k === 'object' ? k : {}; } catch (e) { return mem; } }; let mem = {};
    function keep(list) { mem = list; try { localStorage.setItem(NOTES + me.id, JSON.stringify(list)); } catch (e) { /* for as long as this page is open */ } }
    function noted(id) { const list = Object.fromEntries(Object.entries(notes()).filter(([, at]) => Date.now() - at < REST * DAY)); list[id] = Date.now(); keep(list); }
    const left = id => !!me.id && Date.now() - (Number(notes()[id]) || 0) < REST * DAY;
    function recalled() { keep({}); }
    const can = () => !!here && !here.mine && !off && !none.has(here.owner.id) && !left(here.owner.id);

    // ---------- those for me ----------
    let mail = [], by = null;                              // by: whose they are
    async function load() {
      const who = me.id; if (!who || !h.member()) { mail = []; by = null; return false; }
      let r = null; try { r = await D.letters(); } catch (e) { console.error('atelier letters error:', e); }
      if (me.id !== who || !r || !r.ok) return false; mail = r.letters; by = who; return true;
    }
    const mine = () => (by && by === me.id ? mail : []);
    function drop(id) { mail = mail.filter(l => l.id !== id); try { D.letterGone(id); } catch (e) { console.error('atelier letters error:', e); } place(); }
    // I have come to see them: the letter has done its work. Or there is no going there any more.
    const dropFrom = owner => { for (const l of mine().filter(k => k.person.id === owner)) drop(l.id); };
    function been() { if (here && !here.mine) dropFrom(here.owner.id); }

    // ---------- the rack ----------
    const root = new THREE.Group(); let model = null, holds = -1, spot = null, grow = 1, nod = 3;
    function place(pop = false) {
      const n = !here ? 0 : here.mine ? Math.min(3, mine().length) : left(here.owner.id) ? 1 : 0; going = going && n > 0;
      if (flight && !pop) return;                          // (it is put there when the letter has arrived)
      const held = pop ? 0 : n; if (!n && !pop) { spot = world.letter = null; root.removeFromParent(); return; }
      if (holds !== held) { if (model) { model.removeFromParent(); model.geometry.dispose(); } model = rack(THREE, held); holds = held; root.add(model); }
      const at = P.toWorld(here.state.level, SPOT.x, P.size(here.state.level).d - SPOT.z), fresh = !root.parent || pop;
      spot = { ...at, stand: { x: at.x + 0.62, z: at.z - 0.55, yaw: heading(at.x + 0.62, at.z - 0.55, at.x, at.z) } }; world.letter = held ? { x: at.x, z: at.z, w: 0.46, d: 0.3, h: 0.42 } : null;
      root.position.set(at.x, 0, at.z); if (fresh) grow = h.reduced ? 1 : 0; if (root.parent !== world.scene) world.scene.add(root); root.scale.setScalar(Math.max(0.001, grow));
    }

    // ---------- the one that is being left ----------
    let flight = null;                                     // { t, from, mesh, turn }
    function fly() {
      const m = actors.me; place(true); if (!spot) return;
      // The camera goes round until the rack is in sight beside my doll, not behind it.
      const to = heading(m.x, m.z, spot.x, spot.z); world.turnTo(to + Math.asin(Math.min(0.88, 0.72 / Math.max(0.1, Math.hypot(spot.x - m.x, spot.z - m.z)))), true);
      if (!m.seat && !m.walking) { m.face = to; actors.gesture(null, 'give'); }
      if (h.reduced) { place(); return; }
      const s = H.sculpt(THREE); envelope(THREE, s, PAPER[0], 0, 0, 0, 0); flight = { t: -0.35, from: { x: m.x, z: m.z }, mesh: s.mesh() }; flight.mesh.visible = false; world.scene.add(flight.mesh); sound.play('greet');
    }
    function land(whole) { const f = flight; if (!f) return; flight = null; H.dispose(f.mesh); if (whole) { place(); grow = 0.72; sound.play('flower'); h.petals({ x: spot.x, y: 0.4, z: spot.z }, COLORS); } }

    function update(dt) {
      if (!here) return;
      if (flight) {
        const f = flight, k = clamp((f.t += dt) / FLY, 0, 1), e = smooth(k), a = Math.sin(k * Math.PI); f.mesh.visible = f.t > 0;
        f.mesh.position.set(f.from.x + (spot.x - f.from.x) * e, 0.62 + (0.2 - 0.62) * e + a * 0.75, f.from.z + (spot.z - f.from.z) * e); f.mesh.rotation.set(a * 0.35, (1 - e) * 5, a * 0.5); if (k >= 1) land(true);
      }
      if (!spot) return; root.visible = !(world.atelier && world.atelier.busy);        // (the walls are on their way: it would stand outside)
      if (grow < 1 && root.visible) { grow = Math.min(1, grow + dt * 3.2); const q = 1 - grow; root.scale.setScalar(Math.max(0.001, 1 - q * q * Math.cos(q * 7))); }
      // Mine have something to tell: a little nod every few seconds.
      if (here.mine && !h.reduced) { nod -= dt; if (nod < -0.9) nod = 5; root.rotation.z = nod < 0 ? Math.sin(-nod / 0.9 * Math.PI * 4) * 0.055 * (1 + nod / 0.9) : 0; } else root.rotation.z = 0;
      if (going) { const m = actors.me, w = world.walk(); if (Math.hypot(w.x, w.z) > 0.08) going = false; else if (!m.walking && !m.path && !m.hop) { going = false; if (away() < NEAR + 0.4 && !h.busy()) show(); } }
    }
    let going = false, close3 = false;                     // going: to the rack, to open the card there
    const away = () => (spot ? Math.hypot(spot.x - actors.me.x, spot.z - actors.me.z) : 1e9);
    // (Once there a little further counts, too: the button would flicker.)
    function near() { return (close3 = !!here && here.mine && !going && mine().length > 0 && away() < NEAR + (close3 ? 0.15 : 0)); }
    function tap(hit) {
      if (hit.kind !== 'letter') { going = false; return false; } if (!here || !spot) return false;       // (somewhere else after all)
      if (!here.mine) { say(tr('letterHere'), 4); return true; }
      if (away() < NEAR && !actors.me.walking) show(); else { h.walk({ ...spot.stand }); going = true; } return true;
    }

    // ---------- coming and going ----------
    function enter(room) {
      here = room; const mark = ++turn; nod = 3; place(); if (off) return;
      load().then(() => { if (mark !== turn) return; been(); place(); });          // (asked for once a visit: js/hall-atelier-data.js)
    }
    function leave() { turn++; land(false); going = close3 = false; here = null; place(); }
    let told = null;                                       // whose have come up by themselves in this visit
    async function came(gone, all = false) {
      if (off || !h.member() || (told === me.id && !all)) return; const ok = await load(); if (gone()) return; been(); place();
      const l = all ? mine() : mine().filter(k => !k.seen); if (!l.length) { if (all) say(tr(ok ? 'letterNone' : 'letterFailed'), 6); if (ok) told = me.id; return; }
      do { await h.calm(); if (gone()) return; } while (h.busy()); told = me.id; list(l.filter(k => mine().includes(k)), true);
    }
    function show() { if (h.busy()) return; if (mine().length) list(mine()); }

    // ---------- the card ----------
    let el = null, body = null, title = null, shown = '', timer = 0;
    function build() {
      el = make('section', 'hallp halllt'); const sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'); title = make('h2'); body = make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; title.id = 'halllTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
      head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); mount.append(el);
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    }
    function open(kind, name, ...content) {
      if (!el) build(); clearTimeout(timer); el.dataset.kind = kind; title.textContent = name; body.replaceChildren(...content);
      shown = kind; el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); cover(); dialog(el, { onEscape: close });
    }
    function close() { if (!shown) return; shown = ''; el.classList.remove('on'); endDialog(el); timer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); uncover(); }

    // May I leave one? One press, and nothing to write.
    let sending = false;
    async function write() {
      if (!can() || shown || sending) return; if (!me.id) { h.ask('letter'); return; } if (!h.member()) { say(tr('atelierSignupFirst'), 5); return; }
      const mark = turn, who = await Promise.race([h.open().catch(() => undefined), pause(700)]); if (mark !== turn || shown || h.busy() || !can()) return;
      const pic = make('div', 'halllt-pic'), row = make('div', 'halllt-two'), words = make('p', 'h-text', tr('letterText', { name: here.owner.name || tr('letterOwner') })); pic.append(icon('letter'));
      const yes = button({ cls: 'h-btn main', icon: 'letter', text: tr('letterYes') }, () => send(yes)); row.append(yes, button({ cls: 'h-btn soft', text: tr('letterNo') }, () => close()));
      const parts = [pic, words]; if (who !== 'all') { const p = make('p', 'halllt-note'); p.append(icon('door'), make('span', '', tr('letterDoor', { n: OPEN }))); parts.push(p); }
      open('write', tr('letterAsk'), ...parts, row);
    }
    async function send(b) {
      if (sending || !here) return; sending = true; b.setAttribute('aria-disabled', 'true'); const mark = turn, id = here.owner.id, by3 = me.id;
      let r = null; try { r = await D.leaveLetter(id); } catch (e) { console.error('atelier letter error:', e); } sending = false; b.removeAttribute('aria-disabled');
      const why = r && r.ok ? '' : (r && r.reason) || 'error'; if (me.id !== by3) return;
      if (!why) noted(id); else if (why === 'already' || why === 'closed') none.add(id); else if (why === 'off') off = true;
      if (mark !== turn) return;
      if (why === 'error') { toast(tr('letterNotLeft')); return; }         // the card stays: one more press
      if (shown === 'write') close();
      if (why === 'signin') { setTimeout(() => { if (mark === turn && !h.busy()) h.ask('letter'); }, 60); return; }
      say(tr({ '': 'letterLeft', already: 'letterAlready', many: 'letterMany', name: 'atelierSignupFirst' }[why] || 'letterClosed'), 6);
      if (!why) fly();
    }

    // Those for me: whose, and off to it.
    function list(l, news = false) {
      if (shown || !l.length) return; const ul = make('ul', 'halllt-list'), foot = make('div', 'halllt-foot'); ul.append(...l.map(one));
      foot.append(button({ cls: 'h-btn soft', text: tr(news ? 'letterLater' : 'letterKeep') }, () => { sound.play('pop'); close(); })); if (news) foot.append(make('p', 'h-text', tr('letterLaterText')));
      open('list', tr(news && l.some(k => !k.seen) ? (l.length === 1 ? 'letterCame' : 'letterCameMany') : 'letterTitle'), ul, foot); if (news) sound.play('gift');
      const fresh = l.filter(k => !k.seen).map(k => k.id); if (fresh.length) { D.lettersSeen(fresh); mail = mail.map(k => (fresh.includes(k.id) ? { ...k, seen: true } : k)); }
    }
    function one(l) {
      const li = make('li', 'halllt-one'), name = l.person.name || tr('atelierRoom'), words = make('span', 'halllt-words'), at = Date.parse(l.at), days = at ? clamp(Math.ceil((at + OPEN * DAY - Date.now()) / DAY), 1, OPEN) : 0;
      words.append(make('strong', '', name), make('small', '', [tr(l.things === 1 ? 'villageThing' : 'villageThings', { n: l.things || 0 }), days ? tr(days === 1 ? 'letterDay' : 'letterDays', { n: days }) : ''].filter(Boolean).join(' · ')));
      const go = button({ cls: 'h-btn main small halllt-go', icon: 'walk', text: tr('letterGo') }, () => visit(l)); go.setAttribute('aria-label', `${name}, ${tr('letterGo')}`);
      const x = button({ cls: 'h-round halllt-x', icon: 'close', label: tr('letterAwayFor', { name }) }, () => {
        // Asked in its own place: beside a button that leads away a finger easily slips.
        const ask = make('div', 'halllt-sure'), stay = button({ cls: 'h-btn soft small', text: tr('letterStay') }, () => { li.replaceChildren(...had); x.focus({ preventScroll: true }); }), had = [...li.childNodes];
        ask.append(make('p', 'h-text', tr('letterAwayAsk')), button({ cls: 'h-btn small', text: tr('letterAway') }, () => away2(l, li)), stay); li.replaceChildren(ask); stay.focus({ preventScroll: true });
      });
      li.append(face(name, l.person.avatar), words, x, go); return li;
    }
    function away2(l, li) { sound.play('pop'); drop(l.id); li.remove(); if (!body.querySelector('.halllt-one')) { close(); say(tr('letterAllAway'), 4); } else el.focus({ preventScroll: true }); }
    function visit(l) { sound.play('pop'); close(); if (here && here.owner.id === l.person.id) { drop(l.id); return; } h.goTo(P.roomId(l.person.id)); }        // (the letter goes when I am inside)

    return {
      enter, leave, place, write, came, show, near, tap, update, close, recalled, shut: dropFrom, get can() { return can(); }, get isOpen() { return !!shown; }, get lively() { return !!flight || (!!spot && grow < 1); },
      hint: () => (!here || off ? null : here.mine ? (mine().length ? tr('letterHintMine') : null) : left(here.owner.id) ? tr('letterHintLeft') : null),
    };
  }
})(window.Hall);
