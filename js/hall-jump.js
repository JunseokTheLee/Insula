// Hall.jump — a jump for no reason at all (2026-12-28; site option hallJumpEnabled): the space bar, or a tap on
// one's own doll. Needs i18n and hall-core.js. Used by js/hall.js.
//
// It is only to be seen. Where somebody stands, how fast they walk and what stops them stays as it is on the floor, so nobody
// gets over a fence or onto a bench; standing still before a picture goes on counting, and so do its colours. How
// a doll jumps is in js/hall-doll.js (leap), who can just now in js/hall-actors.js (jump).
//
// The others are told at most once in TOLD ms, however often one jumps, and not at all by whoever has hardly any
// messages left (js/hall-net.js). With what is told goes a number, the second it was; from that and the id everybody works
// out whether that visitor's cat jumps after them, so all see the same without a word about the cat.
//
//   Hall.jump.on(settings)
//   const jump = Hall.jump.create({ THREE, canvas, world, actors, sound, settings, send, can, shut, cats, holding })
//       can()   nothing I am doing speaks against it · shut()   something lies over the hall, or I am elsewhere: then the space
//               bar is none of ours · holding()   I carry something that a tap on the ground is meant for
//               cats() → those of js/hall-cat-mate.js (mates.here) · send(act) → false when nothing was sent
//   jump.press() → bool             I jump
//   jump.tap(hit, event) → bool     a tap on the hall, and what it hit (world.pick): true when it was meant for my doll
//   jump.heard(id, act)             act { type: 'jump', n }
//   jump.hint(dt) → text | null     what is said about it, once
//   jump.update() · jump.byKeys     the focus has come to where it is by the keyboard
//
// THE SPACE BAR is also what presses a button for whoever finds their way with the keyboard, and stays that. But a
// button that was pressed with a mouse or a finger keeps the focus as well, and must not be pressed again by somebody who wants to jump.
// So it depends on how the focus came to where it is. (:focus-visible is not asked: after a click, browsers turn it on with the next key.)
//
// THE TAP. The doll stands in the middle of the screen, on an upright phone about 110 × 190 px of 390 × 844, and before
// a picture it hides part of it. Until now one could press through it. What is nearer to the camera than the doll always comes first,
// and so does a cat beside it, which is small. Over bare floor or wall all of the doll counts, a little less than one sees; where there is something
// behind it that can be pressed, or while I carry the watering can, only its middle does.
"use strict";
(function (H) {
  const { hash } = H.util;
  const TOLD = 1000, HEARD = 700;              // ms between two that I tell of; between two I believe of somebody
  const ALL = 0.94, MIDDLE = 0.62;             // how much of the doll's width and height a tap may hit
  const CAT = 3, AFTER = 260;                  // one of so many jumps the cat takes part in; ms later
  const HINT = 6, WAIT = 14, KEY = 'weavo.hall.jump';
  const PRESSED = 'button,summary,[role="button"],[role="tab"],[role="menuitem"],[role="option"],[role="slider"],[role="switch"]';

  H.jump = { on: settings => settings.hallJumpEnabled !== false, create };

  function create({ THREE, canvas, world, actors, sound, send, can, shut, cats = () => [], holding = () => false }) {
    const lately = new Map(), late = []; let toldAt = -TOLD, byKeys = false, moved = '', ours = false;

    // ---- jumping ----
    function press() {
      if (!can() || !actors.jump(null)) return false; const t = performance.now(); known(); sound.play('leap');
      if (t - toldAt >= TOLD) { toldAt = t; const n = Math.floor(Date.now() / 1000) % 1000; send({ type: 'jump', n }); along(null, n); } return true;
    }
    function heard(id, a) {
      const t = performance.now(); if (t - (lately.get(id) || -HEARD) < HEARD) return; if (lately.size > 200) lately.clear(); lately.set(id, t);
      if (actors.jump(id)) along(id, a.n);
    }
    function along(id, n) { if (hash(`${id == null ? actors.selfId : id}:${n}`) % CAT === 0) late.push({ at: performance.now() + AFTER, id }); }
    function hop(id) {
      const m = cats().find(c => (id == null ? c.mine : c.owner === id)), b = m && m.body; if (!b || !b.at || b.busy || m.nest || m.meal || m.pal || m.v > 0.05 || m.bye || (m.steps && m.steps.length)) return;
      if (/^(stand|sit|watch)$/.test(b.still)) b.jump({ x: b.at.x, y: b.at.y, z: b.at.z });
    }

    // ---- the space bar ----
    for (const type of ['pointerdown', 'mousedown']) addEventListener(type, () => { moved = 'hand'; byKeys = false; }, { capture: true, passive: true });
    addEventListener('keydown', e => { if (/^(Tab|Enter|NumpadEnter)$/.test(e.code) || (/^(Arrow|Home|End)/.test(e.code) && !shut())) moved = 'keys'; }, true);      // (not those that turn the pages of a large picture)
    addEventListener('focusin', () => { byKeys = moved === 'keys'; }, true);
    addEventListener('keydown', e => {
      if (e.code !== 'Space') return; if (!e.repeat) ours = false; const at = e.target && e.target.closest ? e.target : document.body;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || at.isContentEditable || at.closest('input,textarea,select') || shut()) return;
      if (byKeys && at.closest(PRESSED)) return;
      e.preventDefault(); ours = true; if (!e.repeat) press();
    });
    // (Firefox presses a button when the key comes up.)
    addEventListener('keyup', e => { if (e.code === 'Space' && ours) { ours = false; e.preventDefault(); } }, true);

    // ---- a tap on my doll ----
    const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), R = H.RIG;
    const PARTS = [{ y: R.head.y, w: R.head.rx, h: R.head.ry }, { y: (R.body.bottom + R.body.top) / 2, w: R.body.r + 0.06, h: (R.body.top - R.body.bottom) / 2 + 0.08 }];
    function onMe(e, part) {
      const b = canvas.getBoundingClientRect(), m = actors.me, s = m.size || 1; ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); caster.setFromCamera(ndc, world.camera);
      const o = caster.ray.origin, d = caster.ray.direction, up = m.lift || 0;
      return PARTS.some(p => {
        const w = p.w * s * part, h = p.h * s * part, ox = (o.x - m.x) / w, oy = (o.y - up - p.y * s) / h, oz = (o.z - m.z) / w, dx = d.x / w, dy = d.y / h, dz = d.z / w;
        const A = dx * dx + dy * dy + dz * dz, B = ox * dx + oy * dy + oz * dz, C = ox * ox + oy * oy + oz * oz - 1; return B < 0 && B * B - A * C >= 0;
      });
    }
    // Where what was hit is, if it says so. (A picture hangs on a wall, and the walls between the camera and me are not there.)
    const spot = hit => (Number.isFinite(hit.x) && Number.isFinite(hit.z) ? hit : Object.values(hit).find(v => v && Number.isFinite(v.x) && Number.isFinite(v.z)));
    function tap(hit, e) {
      if (!e || !can()) return false; const bare = !hit || (hit.kind === 'floor' && !holding()); if (!onMe(e, bare ? ALL : MIDDLE)) return false;
      if (!bare) {
        const p = hit.kind === 'art' ? null : spot(hit), c = world.camera.position, m = actors.me, off = q => Math.hypot(q.x - c.x, q.z - c.z);
        if (p && off(p) < off(m) + (hit.kind === 'cat' ? 0.6 : -0.1)) return false;
      }
      press(); return true;
    }

    // ---- said once ----
    let told = false, idle = 0, shown = 0; try { told = localStorage.getItem(KEY) === '1'; } catch (e) { /* private mode: once a visit */ }
    function known() { if (told) return; told = true; try { localStorage.setItem(KEY, '1'); } catch (e) { /* likewise */ } }
    const keysAre = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
    function hint(dt) {
      if (told || shut() || !can()) return null; if ((idle += dt) < WAIT) return null;
      if ((shown += dt) > HINT) { known(); return null; } return tr(keysAre() ? 'hallHintJumpKey' : 'hallHintJump');
    }
    function update() { const t = performance.now(); for (let i = late.length - 1; i >= 0; i--) if (t >= late[i].at) hop(late.splice(i, 1)[0].id); }
    return { press, tap, heard, hint, update, get byKeys() { return byKeys; } };
  }
})(window.Hall);
