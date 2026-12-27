// Hall.stay — the surprise boxes (깜짝 선물 상자, 2026-12-27, updates/0114_stay_gifts.sql):
// whoever has spent a while in the hall today finds a little box beside their doll, picture
// fruits in it; after twice as long another one, with something to wear or something for the
// atelier. Needs i18n, common.js, auth.js, hall-core.js, hall-items.js, hall-giftbox.js (what the box looks like),
// hall-viewer.js (Hall.ui), hall-data.js. Used by js/hall.js only.
//
//   on(settings) -> bool     whether there is this at all
//   create(h) -> stay        h: { THREE, world, actors, sound, settings, stage, reduced, say, calm, member, gazing,
//        ready()   nothing else is going on: no card, room change, tutorial, photo, watering can …
//        away()    the hall is given over to something else (furnishing, being shown around): the box goes meanwhile
//        give(r)   it is mine now, r as Hall.data.openStay answers · tell(r, line)   the card over my head that says what it was }
//   stay.arrived(is)         false: I am here, as a member; true: everything that comes up on arriving has been up
//   stay.enter() · leave()   the room has been opened · is about to go: the box comes along
//   stay.clear()             somebody else, or signed out
//   stay.update()            every frame, also while a game or a picture covers the hall · stay.busy   something moves
//   stay.look()              asks again whether a box is waiting (js/hall-mock.js)
//
// HOW THE TIME IS COUNTED. Here only the seconds are gathered in which I do something: move, look round, play, stand before a
// picture. A page that is merely open gathers none. When there are BEAT of them the database is told "I have been doing something",
// and it decides by its own clock what that is worth. What has been gathered lies in this browser, so that a reload, or going away
// and coming back later that day, loses nothing. Eight times a day at most, then both boxes are there and nothing more is said.
//
// NOBODY IS TOLD how long it still takes, that there is a second one, or that they have missed anything. No bar, no list, no push.
//
// THE BOX is seen by me alone and is in nobody's way: no message, no part of the ground plan, not on photos. It stands to the side
// of my doll, where no button and no furniture hides it, and is pressed from wherever I am; when I walk away it is there again as
// soon as I stop. What is pressed is an invisible button on top of the drawing, so that it can be reached with the keyboard, too.
// Without its database update nothing of all this happens.
"use strict";
(function (H) {
  const { TAU, clamp, lerp, smooth } = H.util;
  const IDLE = 60, LOOKING = 180;                  // s after my last touch that still count: anywhere, and before a picture
  const AGAIN = 60000;                             // ms until a question that got no answer is asked again
  const PAUSE = 0.9, HANDS = 1500;                 // s: I stand still; ms: and have touched nothing
  const FIRST = 5000, SETTLED = 1800, NEXT = 7000, LATEST = 90000;      // ms: after everything that comes up on arriving; after coming into a room; between two boxes; when arriving is over whatever has become of it
  const FAR = 3.2;                                 // metres: from there on it comes along
  const SIZE = 0.62, OPENS = 2.5;                  // of the box in an artist's room; s from the lid going up until it is gone
  const KEY = 'weavo.hall.stay';
  const api = H.stay = { create, on, BEAT: 300, KEEP: !H.mock };      // (BEAT in seconds; KEEP: ?mock writes nothing)

  function on(s) { return !!s && s.stayGifts === true && s.hallEnabled !== false && s.gardenEnabled === true && s.gardenFruitEnabled === true; }
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);      // in Korea
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  function create(h) {
    const { THREE, world, actors, sound, settings, stage, reduced } = h, now = () => performance.now(), member = () => on(settings) && h.member();
    //   mine   { by, day, s, all, boxes, ticket }: s: seconds gathered; all: today brings no more; boxes: how many are waiting;
    //          ticket: of a box that has been pressed and not been answered for. That and the first four are kept in this browser
    let mine = null, turn = 0, came = 0, over = false, off = false, asking = false, nextAsk = 0, saved = 0, old = null, fresh = true;
    //   old: a ticket from before this page; fresh: this box has not been announced yet

    // ==================== the time ====================
    function read(by) {
      let k = null; if (api.KEEP) try { k = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* private mode, or not ours */ }
      const own = k && k.by === by ? k : {}, same = own.day === day(), t = typeof own.ticket === 'string' && /^[0-9a-f-]{36}$/.test(own.ticket) ? own.ticket : null; old = t;
      return { by, day: day(), s: same ? clamp(Number(own.s) || 0, 0, api.BEAT) : 0, all: same && own.all === true, boxes: 0, known: same && own.boxes === 0, ticket: t };
    }
    function write() { saved = now(); if (mine && api.KEEP) try { localStorage.setItem(KEY, JSON.stringify({ by: mine.by, day: mine.day, s: Math.round(mine.s), all: mine.all, boxes: mine.known ? mine.boxes : null, ticket: mine.ticket })); } catch (e) { /* counted in this page only */ } }
    for (const kind of ['pagehide', 'visibilitychange']) addEventListener(kind, () => { if (kind === 'pagehide' || document.hidden) write(); }, true);
    let touched = 0, active = 0; const touch = e => { active = now(); if (e.type !== 'pointermove' || e.buttons) touched = active; };       // (some games follow the mouse without a button)
    for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown']) addEventListener(kind, touch, { capture: true, passive: true });
    let before = 0;
    function count(t) {
      const dt = Math.min(1, (t - before) / 1000); before = t; if (document.hidden) return;
      if (actors.me.walking) active = t;
      if (mine.day !== day()) { Object.assign(mine, { day: day(), s: 0, all: false }); write(); }      // the page has been open past midnight
      if (off) return; if (!mine.known) ask(false); if (mine.all) return;
      if (t - active < (h.gazing() ? LOOKING : IDLE) * 1000) mine.s = Math.min(api.BEAT, mine.s + dt);
      if (t - saved > 15000) write();
      if (mine.s >= api.BEAT) ask(true);
    }
    // did: I have been doing something for BEAT seconds; else only whether a box is waiting.
    async function ask(did) {
      if (asking || off || !mine || now() < nextAsk) return; asking = true; const my = turn;
      let r = null; try { r = await H.data.stay(did); } catch (e) { console.error('hall stay error:', e); r = { ok: false, reason: 'error' }; }
      asking = false; if (my !== turn || !mine) return;
      if (!r.ok) { nextAsk = now() + AGAIN; if (r.reason !== 'error') off = true; return; }       // (off: until the next visit)
      if (did) mine.s = 0; mine.all = r.all && mine.day === day(); have(r.boxes); write();
    }
    function have(n) { if (n > mine.boxes) fresh = true; mine.boxes = n; mine.known = true; }

    // ==================== the box ====================
    let made = null, root = null, moving = null, hinge = null, hearts = null, box = null, wait = 0, waiting = false, hidden = 0, looked = 0;
    //   box   { x, z, t, going, back, asks, open, thing, flown, yaw, shake }: going: s since it has begun to go away; asks: s since it was pressed; open: s since the lid goes up
    function build() {
      const G = H.giftbox && H.giftbox.shapes; made = false; if (!G) return;       // (an older file, for the minute after a release)
      root = new THREE.Group(); moving = new THREE.Group(); hinge = new THREE.Group(); root.userData.unseen = true;
      hinge.position.set(0, G.BOX, -G.LID / 2); hinge.add(G.lid(THREE)); moving.add(G.body(THREE), hinge); moving.scale.setScalar(1e-3);
      hearts = new THREE.InstancedMesh(new THREE.ShapeGeometry(G.heart(THREE, 0.036), 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 12); hearts.frustumCulled = false; hearts.visible = false;
      const c = new THREE.Color(); for (let i = 0; i < 12; i++) hearts.setColorAt(i, c.setHex([0xff8f9c, 0xffd97a, 0xffb3a0, 0xb9e2bf][i % 4]));
      root.add(H.blob(THREE, 0.5, 0.5), moving, hearts); root.visible = false; world.scene.add(root); made = true;
    }
    const press = H.ui.make('button', 'hall-stay'); press.type = 'button'; press.tabIndex = -1; press.setAttribute('aria-label', tr('stayOpen')); press.setAttribute('aria-hidden', 'true');
    // Right above the canvas: every other button is on top of it.
    (stage.querySelector('canvas') || stage.lastElementChild).after(press);
    press.onclick = () => { if (box && !box.going && !box.asks && !box.open && h.ready()) open(); };

    // ---------- where ----------
    const V = new THREE.Vector3(), W = new THREE.Vector3();
    function onScreen(x, y, z) { V.set(x, y, z).project(world.camera); return { x: (V.x + 1) / 2 * stage.clientWidth, y: (1 - V.y) / 2 * stage.clientHeight, z: V.z }; }
    // How badly it would be seen there: outside, or behind a button. What comes out of it needs room, too.
    const covered = (x, z) => spoilt(x, 0.15, z) + spoilt(x, 0.55, z) / 3;
    function spoilt(x, y, z) {
      const p = onScreen(x, y, z), w = stage.clientWidth, b = stage.getBoundingClientRect(), r = 30; if (p.z > 1 || p.x < r || p.x > w - r || p.y < 70 || p.y > stage.clientHeight - r) return 9;
      let n = 0; for (const el of stage.querySelectorAll('.hall-can .h-btn:not([hidden]),.hall-stick,.hall-acts .h-round,.hallf,.hall-hint')) {
        const q = el.getBoundingClientRect(); if (!q.width || getComputedStyle(el).visibility === 'hidden') continue;
        const line = el.className.includes('hall-hint'), more = line ? Math.max(0, 175 - q.width / 2) : 0;       // (it is about to say something longer)
        if (p.x > q.left - b.left - r * 0.7 - more && p.x < q.right - b.left + r * 0.7 + more && p.y > q.top - b.top - r * 0.7 && p.y < q.bottom - b.top + r * 0.7) n += line ? 2 : 3;
      }
      return n;
    }
    // Something solid between the camera and it: a sofa, a tree, a doll.
    const caster = new THREE.Raycaster();
    // (Every look costs a phone some hundredths of a second: a few at a time, and the others when it is tried again.)
    let first = 0;
    function behind(x, z) {
      try {
        const c = world.camera.position; W.set(x, 0.16, z).sub(c); const d = W.length(); caster.set(c, W.normalize()); caster.near = 0.1; caster.far = d - 0.22; caster.camera = world.camera;
        return caster.intersectObjects(world.scene.children.filter(o => o !== root && o.visible), true).some(k => { for (let o = k.object; o; o = o.parent) if (!o.visible) return false; const m = k.object.material; return m && !m.transparent && m.depthWrite !== false; });
      } catch (e) { console.error('hall stay view error:', e); return false; }
    }
    function place() {
      const m = actors.me, c = world.camera.position, d = Math.hypot(c.x - m.x, c.z - m.z) || 1, ux = (c.x - m.x) / d, uz = (c.z - m.z) / d, all = [];
      const others = [...(actors.people || []), ...(world.cats || [])].filter(p => p && p.id !== actors.selfId && Number.isFinite(p.x));
      for (const [side, back] of [[0.78, 0.1], [0.95, 0.35], [0.62, 0.55], [1.2, 0], [0.62, -0.25], [1.3, 0.6], [0.45, 0.9], [1.7, 0.2], [1, 1.1], [0.3, 1.5], [1.6, 1], [0.8, -0.6]]) for (const e of [1, -1]) {
        const x = m.x + uz * side * e - ux * back, z = m.z - ux * side * e - uz * back, s = world.settle(x, z, 0.26); if (Math.hypot(s.x - x, s.z - z) > 0.02) continue;
        if (others.some(p => Math.hypot(p.x - x, p.z - z) < 0.55)) continue; all.push({ x, z, k: covered(x, z) * 10 + all.length });
      }
      all.sort((a, b) => a.k - b.k); const good = all.filter(q => q.k < 30); const q = good.slice(first, first + 4).find(k => !behind(k.x, k.z)); first = q || first + 4 >= good.length ? 0 : first + 4; return q || null;
    }

    // ---------- there and gone ----------
    function moment() {
      const m = actors.me, t = now(); return mine.boxes > 0 && t > wait && (over ? t - over > FIRST : came && t - came > LATEST) && h.ready() && !document.hidden && !document.querySelector('.modal-overlay.open')
        && !m.walking && !m.hop && !m.busy && !m.petting && m.still > PAUSE && t - touched > HANDS;
    }
    function lay() {
      if (made == null) build(); if (!made) return; const q = place(); if (!q) { wait = now() + 4000; return; }
      const c = world.camera.position; box = { ...q, t: 0, going: 0, asks: 0, open: 0, thing: null, flown: null, shake: 2.5, yaw: Math.atan2(c.x - q.x, c.z - q.z) }; hidden = 0;
      root.position.set(q.x, 0, q.z); root.rotation.y = box.yaw; root.visible = true; pose(1e-3); put();
      if (fresh) { fresh = false; sound.play('pop'); h.say(tr('stayCame'), 5); }
    }
    function gone() { if (box && box.thing) H.dispose(box.thing); box = null; if (root) { root.visible = false; hearts.visible = false; } show(false); }
    function show(is) {
      if (press.classList.contains('on') === is) return; press.classList.toggle('on', is); press.tabIndex = is ? 0 : -1; press.setAttribute('aria-hidden', String(!is));
      if (!is && document.activeElement === press) press.blur();
    }
    function put() {
      const p = onScreen(box.x, 0, box.z), q = onScreen(box.x, 0.34, box.z), s = clamp(Math.abs(p.y - q.y) * 1.35, 64, 130);
      press.style.transform = `translate3d(${(p.x - s / 2).toFixed(1)}px,${((p.y + q.y) / 2 - s / 2).toFixed(1)}px,0) scale(${(s / 64).toFixed(3)})`;
      show(p.z < 1 && !box.going && !box.open && h.ready());
    }

    // ---------- opening it ----------
    async function open() {
      const b = box, my = turn; b.asks = 1e-4; sound.play('pop'); if (!mine.ticket) mine.ticket = uuid(); const ticket = mine.ticket; write();
      const send = async () => { try { return await H.data.openStay(ticket); } catch (e) { console.error('hall stay error:', e); return { ok: false, reason: 'error' }; } };
      let r = await send();
      // The same ticket once more: an answer that was lost opens no second box.
      if (!r.ok && r.reason === 'error' && my === turn) { await new Promise(go => setTimeout(go, 1500)); if (my === turn) r = await send(); }
      if (my !== turn) return;
      if (!r.ok && r.reason === 'error') { b.asks = 0; b.shake = 4; h.say(tr('stayLater'), 5); return; }
      // (What an earlier page was given is among my things since this one has read them.)
      const had = r.already && old === ticket; mine.ticket = old = null; mine.boxes = 0; if (r.ok || r.reason === 'none') have(r.boxes); fresh = mine.boxes > 0; wait = now() + NEXT; write();
      if (!r.ok) { if (r.reason === 'off') off = true; if (box === b) b.going = 1e-4; return; }      // nothing there any more: opened on another device
      if (!had || r.kind === 'fruit') h.give(r); b.asks = 0;
      if (box !== b) { h.tell(r, tr('stayWas')); sound.play('gift'); return; }      // (I have gone into another room meanwhile)
      h.say('', 0); b.open = 1e-4; b.thing = thing(r); b.told = r; show(false); sound.play('gift');
      if (!actors.me.busy && !actors.me.walking && !actors.me.petting && !reduced) actors.gesture(null, 'cheer');
    }
    // What comes up out of it, turned about its own middle and all about one size.
    function thing(r) {
      let o = null; try { o = r.kind === 'fruit' ? H.fruits && H.fruits.model(THREE) : r.kind === 'item' ? H.items && H.items.build(THREE, r.key) : H.atelierThings && H.atelierThings.build(THREE, r.key, {}); } catch (e) { console.error('hall stay model error:', e); }
      if (!o) return null; const q = new THREE.Box3().setFromObject(o), mid = q.getCenter(new THREE.Vector3()), big = q.getSize(new THREE.Vector3()), g = new THREE.Group();
      o.position.sub(mid); const flat = big.y < 0.25 * Math.max(big.x, big.z), up = new THREE.Group(); if (flat) up.rotation.x = r.kind === 'atelier' ? 1.1 : -1.1; up.add(o); g.add(up);       // (a rug is held up to be seen)
      g.userData = { turn: r.kind === 'atelier' ? 0 : Math.PI, unseen: true, k: 0.34 / Math.max(0.05, big.x, big.y, big.z) }; g.scale.setScalar(1e-4); world.scene.add(g); return g;
    }

    // ---------- every picture ----------
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    function pose(k, lean = 0, up = 0, squash = 0, lift = 0) { const s = SIZE * k; moving.scale.set(s * (1 + squash * 0.5), s * (1 - squash), s * (1 + squash * 0.5)); moving.rotation.z = lean; moving.position.y = up; hinge.rotation.x = -lift * 1.35; }
    function draw(dt) {
      const b = box; b.t += dt;
      if (b.going) { b.going += dt; if (b.going > 0.35 || reduced) { gone(); return; } pose(Math.max(1e-3, 1 - smooth(b.going / 0.35))); return; }
      if (b.open) { opening(dt); return; }
      const grow = reduced ? 1 : b.t < 0.55 ? smooth(b.t / 0.4) * (1 + 0.16 * Math.sin(clamp(b.t / 0.55, 0, 1) * Math.PI)) : 1;
      if (b.asks) { b.asks += dt; pose(1, reduced ? 0 : 0.05 * Math.sin(b.asks * 26), 0, reduced ? 0 : 0.06 * Math.abs(Math.sin(b.asks * 13)), 0.03); return; }
      // Now and then it hops, as if there were something in it that wants to get out.
      b.shake -= dt; if (b.shake < -0.9) b.shake = 2.2 + Math.random() * 2.2;
      const u = !reduced && b.shake < 0 && b.t > 0.6 ? -b.shake / 0.9 : 0, f = Math.sin(Math.PI * u);
      pose(grow, 0.09 * Math.sin(u * TAU * 2) * f, 0.075 * Math.abs(Math.sin(u * TAU)) * f, 0, 0.1 * Math.abs(Math.sin(u * TAU * 1.5)) * f);
    }
    function opening(dt) {
      const b = box; b.open += dt; const t = b.open, out = 1 - smooth((t - OPENS + 0.45) / 0.45);
      if (!b.said && t > 0.45) { b.said = true; h.tell(b.told, tr('stayWas')); }
      if (t > OPENS) { gone(); return; }
      pose(Math.max(1e-3, out), 0, 0, reduced ? 0 : 0.14 * Math.sin(t * 20) * Math.exp(-t * 7), reduced ? 1 : smooth(t / 0.24) + 0.1 * Math.sin(Math.PI * clamp((t - 0.2) / 0.2, 0, 1)));
      if (b.thing) {
        const go = reduced ? 1 : smooth(t / 0.6), c = world.camera.position; b.thing.scale.setScalar(Math.max(1e-4, b.thing.userData.k * smooth(t / 0.3) * out));
        b.thing.position.set(b.x, lerp(0.12, 0.62, go) + (reduced ? 0 : 0.02 * Math.sin(t * 4)), b.z); b.thing.rotation.y = Math.atan2(c.x - b.x, c.z - b.z) + b.thing.userData.turn + (reduced ? 0 : (1 - go) * 3 + 0.35 * Math.sin(t * 2));      // (things to wear and to eat look toward -z, those for an atelier toward +z)
      }
      if (reduced) return;
      if (!b.flown) { b.flown = Array.from({ length: 12 }, (_, i) => ({ a: (i + Math.random() * 0.7) / 12 * TAU, out: 0.22 + Math.random() * 0.4, up: 1.35 + Math.random() * 0.8, turn: Math.random() * TAU, spin: (Math.random() - 0.5) * 8, size: 0.8 + Math.random() * 0.5 })); hearts.visible = true; }
      const s = Math.max(0, t - 0.08); b.flown.forEach((k, i) => {
        P.set(Math.cos(k.a) * (0.08 + k.out * s), 0.2 + k.up * s - 1.9 * s * s, Math.sin(k.a) * (0.08 + k.out * s)); Q.setFromEuler(E.set(0.25 * Math.sin(k.turn + k.spin * s), 0.15 * k.turn, 0.5 * Math.sin(k.turn + k.spin * s)));
        hearts.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(1e-4, k.size * smooth(s / 0.1) * (1 - smooth((s - 0.55) / 0.35))))));
      }); hearts.instanceMatrix.needsUpdate = true;
    }

    function update() {
      const t = now(), dt = Math.min(0.1, (t - (looked || t)) / 1000); looked = t; if (!mine) { before = t; return; }
      if (!member()) { stay.clear(); return; } count(t);
      if (!box) {
        if (mine.boxes > 0 && !waiting && moment()) { const my = turn; waiting = true; h.calm().then(() => { waiting = false; if (my === turn && mine && !box && moment()) lay(); }); }
        return;
      }
      const m = actors.me;
      if (!box.open && !box.asks && !box.going) {
        // Left behind, or something has come before it: it goes, and is there again where I stop.
        if (Math.hypot(m.x - box.x, m.z - box.z) > FAR || h.away()) box.going = 1e-4;
        else if (t - touched > HANDS && m.still > PAUSE && box.t > 1.5 && h.ready()) { if (t > hidden) { hidden = t + 800; box.bad = covered(box.x, box.z) > 2 ? (box.bad || 0) + 1 : 0; if (box.bad > 1) { const q = place(); if (q && Math.hypot(q.x - box.x, q.z - box.z) > 0.2) box.going = 1e-4; else box.bad = -8; } } }
      }
      draw(dt); if (box) put();
    }
    const stay = {
      update, get busy() { return !!box && (box.t < 0.7 || !!box.going || !!box.asks || !!box.open || (box.shake < 0 && !reduced)); }, get at() { return box && { x: box.x, z: box.z }; }, get state() { return mine && { ...mine }; },
      arrived(is) {
        if (is) { over = now(); return; } if (!member()) return; if (!mine || mine.by !== me.id) { stay.clear(); mine = read(me.id); } came = now(); over = 0; before = now(); active = now(); if (!mine.known || mine.ticket) ask(false);
      },
      look() { if (mine) { nextAsk = 0; ask(false); } },
      enter() { wait = Math.max(wait, now() + SETTLED); }, leave() { if (box) gone(); },
      clear() { if (mine) write(); turn++; if (box) gone(); mine = null; came = over = 0; off = asking = waiting = false; nextAsk = 0; fresh = true; },
    };
    return stay;
  }
})(window.Hall);
