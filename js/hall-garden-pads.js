// Hall.gardenPads — the five pads in the garden's first zone (2026-12-24):
// step on one, press the button that comes up, and a mini game (js/mini-core.js)
// is played over the garden; closing it leads back to the very same place.
// Where they are: PADS in js/hall-garden-plan.js. Used by js/hall.js only.
// Needs hall-core.js and hall-garden-plan.js.
//
// Hall.gardenPads.create({ THREE, world, actors, sound, settings, reduced, row, … what hall.js lends it }) -> pads
//      row: the element with the buttons of what can be done here
//   pads.enter(zone) · pads.leave()   zone: 0 anywhere but in the garden
//   pads.tap(hit) -> bool             a tap on a pad: my doll walks onto it
//   pads.offer(may) -> bool           shows or hides the button; may: my doll stands still with its hands free
//   pads.hint() -> text | null        why there is no button on the pad I stand on
//   pads.lead()                       to the nearest pad (the menu's "mini games"), now or once I am in there
//   pads.any                          is there a pad at all, by the site options
//   pads.keep                         { x, y, z } what the buttons must not hide, or null
//   pads.isOpen · pads.close()        the game over the garden · pads.busy · pads.update(dt)
//
// The games are not part of the hall's page: their files are fetched when
// somebody first stands on a pad, with the ?v= of this file.
//
// HOW THEY ARE DRAWN. One mesh each, the cushion and the toy behind it: five
// draw calls when all of them are in sight. Whoever steps on one presses it
// down a little; it swings back like jelly. Beside the pad whose game gives
// treats for the cats stands a sign in the shape of one (PADS' `cat`,
// Hall.gardenProps.catSign): three draw calls more.
"use strict";
(function (H) {
  const P = H.gardenPlan, SRC = (document.currentScript && document.currentScript.src) || location.origin + '/js/hall-garden-pads.js';
  if (!P || !P.PADS) return;
  const { TAU, clamp, smooth } = H.util, { r: R, toy: TOY } = P.PAD;
  const TOP = 0.075, PRESSED = 0.74;                  // metres of cushion · what is left of it below somebody's feet
  const FACE = { match: 'pink', brick: 'main', land: 'mint', bubble: 'blue', swap: 'lilac' };        // the buttons' colours, as in js/mini-core.js
  H.gardenPads = { create, build };

  // ==================== the shapes ====================
  // Something flat with soft edges on y 0, of any outline [[x, z], …].
  function puff(THREE, line, h, soft) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h - 2 * soft, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: h > 0.05 ? 2 : 1, curveSegments: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, soft, 0); return g;
  }
  // A rectangle with round corners, w along x; a heart; a ring of scallops.
  function rect(w, d, r) { const out = []; [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([a, b], i) => { const n = r > 0.04 ? 4 : 2; for (let k = 0; k <= n; k++) { const t = (i - 1 + k / n) * TAU / 4; out.push([a * (w / 2 - r) + Math.cos(t) * r, b * (d / 2 - r) + Math.sin(t) * r]); } }); return out; }
  const heart = q => Array.from({ length: 22 }, (_, i) => { const t = i / 22 * TAU; return [Math.sin(t) ** 3 * 16 / 17 * q, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 17 * q]; });
  const petals = (n, q, deep) => Array.from({ length: n * 6 }, (_, i) => { const t = i / (n * 6) * TAU, k = q - deep + deep * Math.abs(Math.sin(t * n / 2)) ** 0.7; return [Math.cos(t) * k, Math.sin(t) * k]; });
  const star = q => Array.from({ length: 10 }, (_, i) => { const t = i / 10 * TAU - TAU / 4, k = i % 2 ? q * 0.52 : q; return [Math.cos(t) * k, Math.sin(t) * k]; });
  const round = (n, q) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * q, Math.sin(i / n * TAU) * q]);

  // key → its pad: the cushion round (0, 0), its toy at z -TOY, looking toward +z like whoever comes up to it.
  function build(THREE, key) {
    const s = H.sculpt(THREE), flat = (line, h, soft, color, x = 0, y = 0, z = 0, o) => s.add(puff(THREE, line, h, soft), color, x, y, z, o);
    // Standing up, its front toward +z; x, y: its middle.
    const up = (line, h, soft, color, x, y, z, o = {}) => s.add(puff(THREE, line, h, soft).rotateX(Math.PI / 2), color, x, y, z, o);
    // The cushion: a darker lip below, the colour above it, and a seam in milk white.
    const cushion = (line, top, lip) => s.add(puff(THREE, line, TOP, 0.03), null, 0, 0, 0, { paint: (x, y) => (y < 0.032 ? lip : top) });
    const seam = (n, q, color = 0xfffaf0) => { for (let i = 0; i < n; i++) { const t = i / n * TAU; s.box(Math.cos(t) * q, TOP, Math.sin(t) * q, 0.07, 0.008, 0.018, color, { ry: -t + TAU / 4 }); } };
    const seamSquare = (n, a, color = 0xfffaf0) => { for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n * 2 - 1) * a; for (const k of [-1, 1]) { s.box(u, TOP, k * a, 0.07, 0.008, 0.018, color); s.box(k * a, TOP, u, 0.018, 0.008, 0.07, color); } } };
    const T = -TOY;
    ({
      // A flower with a heart on it; two cards.
      match() {
        cushion(petals(9, R, 0.07), 0xffbccb, 0xec92a8); seam(18, 0.44); flat(heart(0.2), 0.018, 0.006, 0xff9db3, 0, TOP - 0.008, 0.03);
        for (const [x, z, lean, tint, mark, ink] of [[-0.12, T - 0.02, 0.17, 0xff9db3, heart(0.082), 0xff7f99], [0.13, T + 0.03, -0.13, 0xffd76b, star(0.09), 0xf5b93c]]) {
          up(rect(0.27, 0.38, 0.05), 0.04, 0.012, tint, x, 0.215, z, { rz: lean }); up(rect(0.215, 0.325, 0.035), 0.012, 0.004, 0xfffaf0, x, 0.215, z + 0.036, { rz: lean }); up(mark, 0.014, 0.004, ink, x, 0.215, z + 0.045, { rz: lean });
        }
      },
      // A little floor of bricks; a pile of them with the ball on top.
      brick() {
        cushion(rect(1.1, 1.1, 0.2), 0xffe2a0, 0xe9b548); const C = [0xffb39b, 0xffd06e, 0xffc6a0, 0xf9e0a6];
        for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const cut = j % 2 ? [0.14, 0.3, 0.3] : [0.3, 0.3, 0.14], x0 = -0.4 + cut.slice(0, i).reduce((a, b) => a + b + 0.03, 0); flat(rect(cut[i], 0.17, 0.035), 0.022, 0.007, C[(i + j * 2) % 4], x0 + cut[i] / 2, TOP - 0.008, (j - 1.5) * 0.2); }
        for (const [x, y, c, turn] of [[-0.135, 0, 0xff9b82, 0.05], [0.135, 0, 0x9ed8ae, -0.04], [0, 0.135, 0xffd25e, 0.03]]) s.add(puff(THREE, rect(0.255, 0.17, 0.035), 0.13, 0.022), c, x, y, T, { ry: turn });
        s.ball(0.02, 0.345, T, 0.08, 0.08, 0.08, 0xfffaf0, { seg: 14 }); s.ball(-0.012, 0.372, T + 0.052, 0.024, 0.02, 0.016, 0xffc9bd, { seg: 8 });
      },
      // A picnic blanket with a piece of land staked out on it; a flag and a puff of dust.
      land() {
        cushion(rect(1.12, 1.12, 0.14), 0xc3ebcb, 0x8fcf9f); flat([[-0.36, -0.4], [0.1, -0.4], [0.1, -0.12], [0.36, -0.12], [0.36, 0.34], [-0.36, 0.34]], 0.016, 0.005, 0x9bdcab, 0, TOP - 0.008, 0); seamSquare(8, 0.47);
        s.cyl(-0.1, 0.25, T, 0.014, 0.018, 0.5, 0xc98f5a, { seg: 8 }); s.ball(-0.1, 0.505, T, 0.026, 0.026, 0.026, 0xffd25e, { seg: 8 });
        up([[-0.09, -0.115], [0.19, -0.115], [0.12, 0], [0.19, 0.115], [-0.09, 0.115]], 0.022, 0.007, 0xff9b82, 0, 0.375, T);
        for (const [x, y, z, q] of [[0.17, 0.095, T + 0.02, 0.095], [0.1, 0.07, T + 0.03, 0.06], [0.245, 0.068, T + 0.01, 0.058], [0.15, 0.165, T, 0.055]]) s.ball(x, y, z, q, q * 0.92, q * 0.9, 0xcbbdea, { seg: 12 });
        for (const x of [0.142, 0.2]) s.ball(x, 0.108, T + 0.102, 0.012, 0.016, 0.008, 0x5a3f30, { seg: 6 });
      },
      // A pond of foam; bubbles in a heap.
      bubble() {
        cushion(round(30, R), 0xbfe6f5, 0x86c3dc); seam(18, 0.47);
        for (const [x, z, q, c] of [[-0.2, -0.16, 0.12, 0xe6f7fd], [0.17, -0.2, 0.085, 0xffd3dc], [0.22, 0.14, 0.13, 0xe6f7fd], [-0.17, 0.19, 0.09, 0xffe9ae], [0.01, 0.02, 0.06, 0xe0d3f6]]) flat(round(16, q), 0.018, 0.006, c, x, TOP - 0.008, z);
        for (const [x, y, z, q, c] of [[-0.14, 0.135, 0, 0.135, 0x9ddcf2], [0.13, 0.115, 0.03, 0.115, 0xffb3c4], [0.02, 0.315, -0.01, 0.105, 0xffdf8c], [0.2, 0.29, -0.02, 0.062, 0xcdbdf0], [-0.15, 0.36, 0.01, 0.05, 0xb9e8c4]]) { s.ball(x, y, T + z, q, q, q, c, { seg: 14 }); s.ball(x - q * 0.36, y + q * 0.46, T + z + q * 0.73, q * 0.2, q * 0.15, q * 0.09, 0xffffff, { seg: 6 }); }
      },
      // Four tiles, one not quite in its place; the same as a picture, with a piece still to go in.
      swap() {
        const C = [0xdccff5, 0xcdbbef, 0xe9defa, 0xd3c4f2];
        for (let i = 0; i < 4; i++) { const x = i % 2 ? 0.278 : -0.278, z = i > 1 ? 0.278 : -0.278, odd = i === 3; s.add(puff(THREE, rect(0.53, 0.53, 0.1), TOP, 0.03), null, x + (odd ? 0.025 : 0), 0, z + (odd ? 0.025 : 0), { ry: odd ? 0.13 : 0, paint: (a, y) => (y < 0.032 ? 0xb09bdc : C[i]) }); }
        for (const [x, z, line, c] of [[-0.278, -0.278, heart(0.1), 0xffb0c0], [0.278, -0.278, round(16, 0.09), 0xffdf8c], [-0.278, 0.278, star(0.11), 0xa8dfb6], [0.303, 0.303, rect(0.15, 0.15, 0.03), 0xa6dcf0]]) flat(line, 0.016, 0.005, c, x, TOP - 0.008, z);
        up(rect(0.42, 0.42, 0.055), 0.04, 0.012, 0xfff3dc, -0.05, 0.215, T); const Q = [[-0.142, 0.307, 0xffb0c0], [0.042, 0.307, 0xffdf8c], [-0.142, 0.123, 0xa8dfb6]];
        for (const [x, y, c] of Q) up(rect(0.165, 0.165, 0.03), 0.016, 0.005, c, x, y, T + 0.036); up(rect(0.165, 0.165, 0.03), 0.006, 0.002, 0xe0cda8, 0.042, 0.123, T + 0.036);
        up(rect(0.17, 0.17, 0.032), 0.04, 0.01, 0xa6dcf0, 0.225, 0.1, T + 0.09, { rz: 0.24, ry: -0.2 });
      },
    })[key]();
    return s.mesh();
  }

  // ==================== the game's files ====================
  const V = new URL(SRC).search, files = new Map();
  function file(name) {
    if (!files.has(name)) files.set(name, new Promise((ok, no) => {
      const css = name.endsWith('.css'), e = document.createElement(css ? 'link' : 'script'), url = new URL(`../${css ? 'css' : 'js'}/${name}${V}`, SRC).href;
      if (css) { e.rel = 'stylesheet'; e.href = url; } else { e.async = false; e.src = url; }          // async false: they run in the order they are asked for
      e.onload = ok; e.onerror = () => { files.delete(name); e.remove(); no(new Error('not loaded: ' + name)); }; document.head.append(e);
    }));
    return files.get(name);
  }
  // One after another: with a file missing the next ones would run without it.
  async function fetchGame(key) { const css = file('mini.css'); css.catch(() => {}); for (const n of ['item-reward.js', 'mini-paint.js', 'mini-core.js', `mini-${key}.js`]) await file(n); await css; }

  // ==================== in the garden ====================
  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, list = P.pads(settings, 1).map(p => ({ ...p, mesh: null, k: 1, v: 0, on: false }));
    let zone = 0, at = null, leading = false, starting = false, game = null, turn = 0;
    const root = new THREE.Group();

    const button = document.createElement('button'), picture = document.createElement('span'), words = document.createElement('span'); button.type = 'button'; button.hidden = true; button.id = 'hallPlay'; button.dataset.slot = 'play';
    // The game for the cats says so on its button, as the sign beside its pad does.
    const gift = document.createElement('span'); gift.className = 'hallg-gift'; gift.innerHTML = '<span class="hi hi-cat" aria-hidden="true"></span>'; gift.append(tr('miniGivesCat')); gift.hidden = true;
    picture.setAttribute('aria-hidden', 'true'); button.append(picture, words, gift); if (h.row) h.row.prepend(button);

    function enter(n) {
      leave(); zone = P.pads(settings, n).length ? n : 0; if (!zone) { leading = false; return; }
      for (const p of list) if (!p.mesh) { p.mesh = build(THREE, p.key); p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.y = p.yaw; root.add(p.mesh); if (p.cat && H.gardenProps && H.gardenProps.catSign) { const s = H.gardenProps.catSign(THREE, tr('miniGivesCat')); s.position.set(p.cat.x, 0, p.cat.z); s.rotation.y = p.yaw; root.add(s); } }
      for (const p of list) { p.k = 1; p.v = 0; p.on = false; p.mesh.scale.y = 1; }
      world.scene.add(root); if (leading) { leading = false; const here = turn; setTimeout(() => { if (here === turn && !h.anyOpen()) lead(); }, 600); }
    }
    function leave() { if (game) game.close(); turn++; zone = 0; at = null; root.removeFromParent(); }

    const near = (p, x, z) => Math.hypot(p.x - x, p.z - z);
    // Two have room on one: beside whoever stands there already.
    function walk(p) {
      const others = [...actors.peers.values()], side = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
      const u = [0, 0.36, -0.36].find(d => others.every(o => Math.hypot(o.x - p.x - side.x * d, o.z - p.z - side.z * d) > 0.62)) || 0;
      h.walk({ x: p.x + side.x * u, z: p.z + side.z * u, yaw: p.yaw });
    }
    function tap(hit) { if (!zone || hit.kind !== 'pad') return false; const p = list.find(k => k.key === hit.pad.key), m = actors.me; if (p && !(at === p && m.still > 0.2 && near(p, m.x, m.z) < 0.3)) walk(p); return true; }
    function lead() {
      if (!zone) { leading = true; return; } const m = actors.me, p = list.slice().sort((a, b) => near(a, m.x, m.z) - near(b, m.x, m.z))[0];
      h.putDown(); say(tr('padLead'), 5); walk(p);
    }

    // The button of the pad I have stopped on. (While it is up a little further counts, too: it would flicker.)
    function offer(rest) {
      const m = actors.me, was = at;
      at = rest && zone && !m.seat && !m.path ? list.find(p => near(p, m.x, m.z) < R + (p === was ? 0.16 : 0.06)) || null : null;
      const up = !!at && !h.held();
      if (up && button.dataset.key !== at.key) {
        button.dataset.key = at.key; button.className = 'h-btn ' + FACE[at.key]; picture.className = 'hi hi-g-' + at.key;
        gift.hidden = !at.cat; words.textContent = tr('padPlay', { name: tr('mini' + at.key[0].toUpperCase() + at.key.slice(1)) });
      }
      if (up && button.hidden) fetchGame(at.key).catch(e => console.warn('pad files:', e.message));         // ready by the time it is pressed
      h.hide(button, !up); return up;
    }

    async function play() {
      if (starting || game || !at) return; const { key } = at, here = turn, slow = setTimeout(() => say(tr('miniWait'), 6), 500); starting = true;
      try { await fetchGame(key); if (typeof Mini === 'undefined') throw new Error('no Mini'); } catch (e) { console.error('pad game error:', e); say(tr('padFailed'), 5); return; } finally { starting = false; clearTimeout(slow); }
      say('', 0);
      // The files may have taken their time: I have walked on, or opened something else.
      if (here !== turn || !at || at.key !== key || h.held() || h.anyOpen()) return;
      let bag = 'snack'; h.cover(); if (sound.rest) sound.rest(true);
      game = Mini.open({
        game: key,
        onClose() { game = null; if (sound.rest) sound.rest(false); h.uncover(); },
        onWork(row) { Mini.close(); h.onWork(row); },
        onItem(r) { const i = window.hallItem(r.key); if (i) bag = i.slot === 'cat' ? 'cat' : 'snack'; h.onItem(r); },
        onHall(wear) { h.onHall(wear ? null : bag); },
      });
    }

    // ---------- every picture ----------
    function update(dt) {
      if (!zone) return;
      const all = [actors.me, ...actors.peers.values()];
      for (const p of list) {
        const on = all.some(a => !a.seat && near(p, a.x, a.z) < R - 0.04), to = on ? PRESSED : 1;
        if (on !== p.on) { p.on = on; if (on && near(p, actors.me.x, actors.me.z) < R) sound.play('pop', 0.7); }
        if (reduced) p.k = to; else for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) { const t = Math.min(left, 0.016); p.v += ((to - p.k) * 340 - p.v * 15) * t; p.k += p.v * t; }
        if (Math.abs(p.v) + Math.abs(p.k - to) < 0.002) { p.k = to; p.v = 0; } p.mesh.scale.y = p.k;
      }
      // Up onto the cushion, a little into it.
      for (const a of all) { let y = 0; for (const p of list) { const d = near(p, a.x, a.z); if (d < R + 0.12) y = Math.max(y, (TOP * p.k - 0.006) * smooth((R + 0.12 - d) / 0.2)); } a.doll.root.position.y = y; }
    }

    button.onclick = h.sure(play);
    return {
      enter, leave, tap, offer, lead, update, button,
      hint: () => (at && h.held() ? tr('padHands') : null),
      // What the page's buttons are not to hide: the pad they are about.
      get keep() { return at && !button.hidden ? { x: at.x, y: 0, z: at.z } : null; },
      get any() { return list.length > 0; }, get isOpen() { return !!game; }, close() { if (game) game.close(); },
      get busy() { return zone > 0 && list.some(p => p.v !== 0 || p.k !== (p.on ? PRESSED : 1)); },
      get list() { return list; }, get at() { return at; },
    };
  }
})(window.Hall);
