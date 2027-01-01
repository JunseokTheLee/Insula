// Hall.drawRoom — members' drawings in 3D (2027-01-01): the village's small gallery, its little house in the village,
// the drawings on an atelier's walls, and what stands on my easel. The agreement: js/hall-draw-plan.js. Needs i18n,
// hall-core.js, hall-draw-plan.js, hall-atelier-plan.js, hall-atelier-place.js, hall-workshop-tent.js (its kit).
// Used by js/hall-world.js (plan, enter, pick), js/hall-garden-land.js (on, hut) and js/hall-draw.js (all the rest).
//
// THE GALLERY is a room as the hall builds them (js/hall-world.js): cream walls, oak boards, windows to the sea, benches.
// plan() only says what is on its walls. SLOTS frames in two rows of twelve: the lower row at eye level is filled first,
// from the window in the far wall outward and down both sides, so that three drawings look like an exhibition and not like
// an empty hall. A part of a wall where nothing hangs yet has a wreath. p.arts stays empty: to the rest of the hall
// there are no artworks in here.
//   .plan(room, rooms, { face, tall }) -> p      pure numbers, the same for everybody. world furnishes it (benches, plants)
//   .enter({ THREE, p, root, tools, reduced }) -> drawn      for the gallery and for an atelier, once its walls stand
//        drawn.at(wall, u, y) what is under the finger there · .thing(i) -> { stand } if thing i is an easel of mine · .update(dt, camera) · .dispose()
//   .show(drawings)                     in the gallery: who hangs where. One without a slot of this room is left out
//   .wall(land, drawings, { mine })     in an atelier (land: world.atelier). mine: furniture keeps clear of them from now on
//   .easel(land, canvas | null)         my draft on 'easel_mine', seen by me alone. The canvas stays the caller's
//   .near(x, z, yaw) -> { drawing, stand } | null    the one somebody there is looking at
//   .standOf(slot) -> { x, z, yaw } | null           where one stands to look at that place of this gallery
//   .easelNear(x, z) -> { index, x, z, stand } | null      an easel one can draw at, within reach
//   .spots(state, others, size) -> [{ wall, u, y }]  where one more of that size can hang in an atelier, the best place first:
//                                       clear of windows, furniture, what else hangs there and of others (Drawings or their hung)
//   .settled(state, drawings) -> [place | null]      where they are seen: where they were hung, or a little aside when a window or a
//                                       shelf is there now. From the same state and list everybody gets the same
//   .on(settings) -> bool               the gallery is open · .hut(settings) -> place | null: its house, for the ground plan of a village · .doorOf(room) its door
//   .spotOf(k) -> { wall, u, y }       place k (0 ... SLOTS - 1) on a gallery's walls; ROOM: its size
//   .house({ THREE }) -> { root, update(dt, now, { night, away }), lamps, dispose() }      metres of its own, front toward +z
//
// THE PICTURES. All small ones (and the names under them) are in one sheet: one draw call a wall. The NEAR largest on the
// screen get a texture of 512 of their own. One is painted at a time, and what has been painted stays in this browser
// (drawData.kept). No light, no tone mapping: the colours are those of the drawing. Nothing of it is in any photo (userData.unseen).
"use strict";
(function (H) {
  const P = H.drawPlan; if (!P) return;
  const { TAU, clamp, smooth, forward, canvas } = H.util, Q = Math.PI / 2, SMALL = 128, LARGE = 512, NEAR = 8;
  const mine = ['easel_mine', 'easel_blank', 'easel_painting'];      // pressing one of these in my own atelier means: draw
  const EASEL = { y: 0.885, z: 0.115, lean: -0.2, side: 0.66 };      // the sheet of 'easel_mine', as easel() in js/hall-atelier-things3.js puts it
  let drawn = null;                                                   // those of the room I am in

  // ==================== the ground plan ====================
  const ROOM = { W: 11.4, D: 10.2 }, SIDE = 1.1, ROWS = [1.84, 3.24], COL = [1.75, 3.35], OUT = [1.8, 2.3], ASIDE = [0.52, -0.3];      // (two hang one above the other: one stands on either side, and farther off for the upper one)
  // [wall (0 far, 1 right, 3 left), u] of a row, in the order in which it is filled. On the right wall the far end is at the left.
  const ORDER = Object.freeze([[0, -COL[0]], [0, COL[0]], [0, -COL[1]], [0, COL[1]], [1, -COL[0]], [3, COL[0]], [1, -COL[1]], [3, COL[1]], [1, COL[0]], [3, -COL[0]], [1, COL[1]], [3, -COL[1]]]);
  const spotOf = k => { const [wall, u] = ORDER[k % ORDER.length]; return { wall, u, y: ROWS[Math.floor(k / ORDER.length)] }; };
  const on = (w, u, d) => ({ x: w.x + w.r.x * u - w.f.x * d, z: w.z + w.r.z * u - w.f.z * d });
  function plan(room, rooms, { face, tall }) {
    const { W, D } = ROOM, n = P.galleryOf(room.id) || 1, walls = [face(0, -D / 2, 0, W, tall), face(W / 2, 0, -Q, D, tall), face(0, D / 2, Math.PI, W, tall), face(-W / 2, 0, Q, D, tall)], windows = [], doors = [];
    for (const i of [0, 1, 3]) {
      const w = walls[i], at = u => w.items.push({ kind: 'drawing', u, wall: w }); at(-COL[1]); at(-COL[0]); const it = { kind: 'window', u: 0, wall: w }; w.items.push(it); windows.push(it); at(COL[0]); at(COL[1]);
    }
    // Back to the village one has come from (room.back, js/hall-draw.js); and on to the next gallery, or to the one before it, beside that.
    const near = walls[2], find = id => rooms.find(r => r.id === id), home = (room.back && find(room.back)) || rooms.find(r => r.kind === 'garden' && r.village) || rooms.find(r => r.kind === 'garden') || rooms.find(r => r.kind === 'main');
    for (const [to, u, tint] of [[n > 1 && find(P.roomId(n - 1)), -3.3, 4], [home, 0, 1], [find(P.roomId(n + 1)), 3.3, 3]]) if (to) { const it = { kind: 'door', u, wall: near, room: to, rank: doors.length, tint, peek: null, ...(u ? {} : { home: true }) }; near.items.push(it); doors.push(it); }
    doors.sort((a, b) => !!b.home - !!a.home);                   // (whoever comes from anywhere else comes in by the first)
    return { W, D, room, n, walls, islands: [], faces: walls.slice(), arts: [], doors, windows, stalls: [], intro: null, foreword: null };
  }

  // ==================== an atelier's walls ====================
  const A = () => H.atelierPlan, FINE = 0.125, GAP = 0.06, CEIL = 3.1, FOOT = 0.4, DEEP = 0.07;
  const placeOf = d => (d && d.hung !== undefined ? d.hung : d), good1 = p => !!p && ['n', 'w', 'e'].includes(p.wall) && P.SIZES.includes(p.size) && Number.isFinite(p.u) && Number.isFinite(p.y);
  // What a picture takes up, in the metres of js/hall-atelier-place.js.
  function boxOf(p, level) {
    const S = A().size(level), a = p.u - p.size / 2, b = p.u + p.size / 2, y0 = p.y - p.size / 2, y1 = p.y + p.size / 2;
    return p.wall === 'n' ? { x0: a, x1: b, y0, y1, z0: 0, z1: DEEP } : p.wall === 'w' ? { x0: 0, x1: DEEP, y0, y1, z0: a, z1: b } : { x0: S.w - DEEP, x1: S.w, y0, y1, z0: a, z1: b };
  }
  // Everything else on and before the walls of a state, asked once.
  function wallsOf(state) {
    const L = H.atelierPlace, S = A().size(state.level), wins = L.windows(state.level), boxes = state.things.map((t, i) => { const it = window.atelierItem(t.key); return it && it.kind !== 'rug' ? L.box(state.things, i, state.level) : null; }).filter(Boolean), long = { n: S.w, w: S.d, e: S.d };
    const clear = (a, b, m) => a.x0 > b.x1 + m || a.x1 < b.x0 - m || a.z0 > b.z1 + m || a.z1 < b.z0 - m || a.y0 > b.y1 + m || a.y1 < b.y0 - m;
    function free(p, others) {
      const s = p.size / 2, w = long[p.wall]; if (p.u - s < 0.12 || p.u + s > w - 0.12 || p.y - s < FOOT || p.y + s > CEIL) return false;
      if (wins.some(k => k.side === p.wall && Math.abs(k.u - p.u) < k.w / 2 + s + 0.02 && p.y + s > k.y0 && p.y - s < k.y1)) return false;
      const b = boxOf(p, state.level); return boxes.every(k => clear(b, k, 0.05)) && others.every(o => o.wall !== p.wall || Math.abs(o.u - p.u) >= (o.size + p.size) / 2 + GAP - 1e-6 || Math.abs(o.y - p.y) >= (o.size + p.size) / 2 + GAP - 1e-6);
    }
    return { long, free, S };
  }
  const near2 = v => Math.round(v * 1000) / 1000;
  function spots(state, others, size) {
    if (!state || !A() || !H.atelierPlace || !P.SIZES.includes(size)) return []; const { long, free } = wallsOf(state), rest = settled(state, (others || [])).filter(Boolean), out = [];
    // At eye level in the middle of a wall first; then along it, one picture's width further each time, and above that.
    for (const wall of ['n', 'w', 'e']) for (const [row, y] of [[0, 1.6], [1, 1.35], [1, 1.85], [2, 2.45], [3, 1.1]]) for (let u = size / 2 + 0.125; u <= long[wall] - size / 2 - 0.12; u += FINE) { const p = { wall, u: near2(u), y, size }; if (free(p, rest)) out.push({ p, cost: (wall === 'n' ? 0 : 0.9) + row * 0.55 + Math.abs(u - long[wall] / 2) * 0.35 }); }
    out.sort((a, b) => a.cost - b.cost); const list = [];
    for (const { p } of out) if (list.every(q => q.wall !== p.wall || Math.hypot(q.u - p.u, (q.y - p.y) * 1.2) > size * 0.7)) { list.push(p); if (list.length > 23) break; }
    return list.map(({ wall, u, y }) => ({ wall, u, y }));
  }
  function settled(state, drawings) {
    if (!state || !A() || !H.atelierPlace) return drawings.map(() => null); const { long, free } = wallsOf(state), done = [];
    return drawings.map(d => {
      const p = placeOf(d); if (!good1(p)) return null; const at = { wall: p.wall, u: p.u, y: p.y, size: p.size }; if (free(at, done)) { done.push(at); return at; }
      let best = null, far = Infinity; const s = at.size / 2;
      for (const wall of [p.wall, ...['n', 'w', 'e'].filter(k => k !== p.wall)]) {
        for (let u = s + 0.125; u <= long[wall] - s - 0.12; u += FINE) for (let y = FOOT + s; y <= CEIL - s; y += FINE) { const off = (u - (wall === p.wall ? p.u : long[wall] / 2)) ** 2 + ((y - (wall === p.wall ? p.y : 1.6)) * 1.3) ** 2; if (off >= far) continue; const q = { wall, u: near2(u), y: near2(y), size: p.size }; if (free(q, done)) { best = q; far = off; } }
        if (best) break;
      }
      if (best) done.push(best); return best;
    });
  }

  // ==================== what hangs ====================
  const WAY = { n: 1, e: 1, w: -1 };
  function enter({ THREE, p, root, tools, reduced }) {
    const gallery = !p.level, parts = []; let places = [], sheet = null, sheets = [], order = 0, gone = false, since = 0, draft = null, fill = null, ids = '';
    const free = []; const keep = x => { free.push(x); return x; };
    const shade = keep(new THREE.MeshBasicMaterial({ map: keep(soft()), transparent: true, depthWrite: false })), picture = map => new THREE.MeshBasicMaterial({ map, toneMapped: false });
    // A square's shadow on a wall, its middle half the square itself.
    function soft() { const c = canvas(96, 96), g = c.getContext('2d'); g.shadowColor = 'rgba(112,62,22,.62)'; g.shadowBlur = 15; g.shadowOffsetX = 200; g.fillRect(18 - 200, 18, 60, 60); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
    function clear() { order++; for (const k of parts) { k.mesh.removeFromParent(); for (const x of k.free) x.dispose(); } parts.length = 0; for (const k of places) if (k.near) drop(k); for (const s of sheets) s.dispose(); sheets = []; sheet = null; places = []; }
    function drop(k) { const n = k.near; k.near = null; if (!n || !n.mesh) return; n.mesh.removeFromParent(); n.mesh.geometry.dispose(); n.mesh.material.map.dispose(); n.mesh.material.dispose(); }
    const add = (parent, mesh, ...more) => { mesh.userData.unseen = true; mesh.updateMatrix(); mesh.matrixAutoUpdate = false; parent.add(mesh); parts.push({ mesh, free: more }); return mesh; };
    // Squares { x, y, s or w, h, uv: [u0, v0, u1, v1] } as one geometry, z before the wall.
    function squares(list, z) {
      const pos = [], uv = [], index = []; list.forEach((q, i) => { const w = (q.w || q.s) / 2, h = (q.h || q.s) / 2, [a, b, c, d] = q.uv || [0, 0, 1, 1]; pos.push(q.x - w, q.y - h, z, q.x + w, q.y - h, z, q.x + w, q.y + h, z, q.x - w, q.y + h, z); uv.push(a, b, c, b, c, d, a, d); index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
    }
    const rimOf = s => 0.03 + 0.018 * s, cardOf = s => 0.05 * s + 0.01, innerOf = s => s - 2 * (rimOf(s) + cardOf(s));
    const FRAMES = [[0xd9a35c, 0xe9bd7c], [0xcf9450, 0xe2b06c], [0xe2b377, 0xf0ca95]];
    function frame(s, k) {
      const { x, y, size: z } = k, r = rimOf(z), c = FRAMES[k.no % 3], a = z / 2 - r / 2; s.lit.box(x, y, 0.014, z, z, 0.024, 0xfff8ea);      // the card
      for (const q of [-1, 1]) { s.lit.box(x, y + q * a, 0.03, z, r, 0.06, c[0]); s.lit.box(x + q * a, y, 0.03, r, z - r * 2, 0.06, c[0]); s.lit.box(x, y + q * a, 0.0605, z - r * 0.9, r * 0.34, 0.004, c[1]); s.lit.box(x + q * a, y, 0.0605, r * 0.34, z - r * 0.9, 0.004, c[1]); }
    }
    // Where nothing hangs in a part of a wall: a wreath of leaves and small flowers on a ribbon.
    function wreath(s, x, y, no) {
      const B = tools.BEAD, R = 0.4, r = H.util.rng(71 + no * 13), tones = [[0xff9ec4, 0xfff6e6], [0xffcf5a, 0xff9b82], [0xc9b0ea, 0xfff6e6]][no % 3]; s.lit.add(new THREE.TorusGeometry(R, 0.02, 4, 22), 0xb98a5a, x, y, 0.05);
      for (let i = 0; i < 26; i++) { const t = i * TAU / 26, q = R + (r() - 0.5) * 0.07, l = 0.1 + r() * 0.03; s.lit.add(B, [0x8cc063, 0xa6cc6c, 0x74ab55][i % 3], x + Math.cos(t) * q, y + Math.sin(t) * q, 0.05 + r() * 0.03, { rz: t + Q + (i % 2 ? 0.6 : -0.6), scale: [l, l * 0.42, 0.02] }); }
      for (let i = 0; i < 9; i++) { const t = i * TAU / 9 + r() * 0.4, fx = x + Math.cos(t) * R, fy = y + Math.sin(t) * R; for (let j = 0; j < 5; j++) { const e = j * TAU / 5; s.lit.add(B, tones[i % 2], fx + Math.cos(e) * 0.034, fy + Math.sin(e) * 0.034, 0.095, { scale: [0.03, 0.03, 0.014] }); } s.lit.add(B, 0xffe28a, fx, fy, 0.107, { scale: [0.02, 0.02, 0.012] }); }
      for (const q of [-1, 1]) { s.lit.add(B, 0xffb3a1, x + q * 0.085, y + R + 0.02, 0.1, { rz: q * 0.35, scale: [0.09, 0.05, 0.022] }); s.lit.add(B, 0xff9b82, x + q * 0.05, y + R - 0.1, 0.1, { rz: -q * 0.35, scale: [0.024, 0.11, 0.012] }); } s.lit.add(B, 0xff9b82, x, y + R + 0.01, 0.115, { scale: [0.034, 0.034, 0.024] });
    }

    // ---- one sheet for all the small ones, and the names ----
    const PAD = 4, CELL = SMALL + PAD * 2, NAME = { w: 256, h: 46 };
    function paper(n) {
      const cols = Math.min(7, n), rows = Math.ceil(n / cols), wide = Math.max(cols * CELL, gallery ? NAME.w * Math.min(3, n) : 0), c = canvas(Math.max(4, wide), Math.max(4, rows * CELL + (gallery ? Math.ceil(n / 3) * NAME.h : 0))), g = c.getContext('2d'); g.fillStyle = P.PAPER; g.fillRect(0, 0, c.width, c.height);
      const t = tools.texture ? tools.texture(c) : new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mat = picture(t); sheets.push(t, mat);
      const uv = (x, y, w, h) => [x / c.width, 1 - (y + h) / c.height, (x + w) / c.width, 1 - y / c.height], cell = i => [(i % cols) * CELL + PAD, Math.floor(i / cols) * CELL + PAD, SMALL, SMALL], name = i => [(i % 3) * NAME.w, rows * CELL + Math.floor(i / 3) * NAME.h, NAME.w, NAME.h];
      sheet = { c, g, t, mat, cell, name, uv, dirty: false };
    }
    // The picture goes a little beyond its cell, so that from afar no line of paper shows round it.
    function small(k, from) { const [x, y, w] = sheet.cell(k.no); sheet.g.drawImage(from, x - PAD, y - PAD, w + PAD * 2, w + PAD * 2); sheet.g.drawImage(from, x, y, w, w); k.small = true; sheet.dirty = true; }
    function names() {
      const g = sheet.g, s = sheet; for (const k of places) {
        const [x, y, w, h] = s.name(k.no); g.fillStyle = '#fffaf0'; g.fillRect(x, y, w, h); g.strokeStyle = '#ead2ad'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); let text = String((k.drawing.by && k.drawing.by.name) || '').trim(), size = 27; g.fillStyle = '#5a3f30'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const font = () => { g.font = `${size}px Jua, "Pretendard Variable", sans-serif`; }; font(); while (size > 17 && g.measureText(text).width > w - 24) { size--; font(); } if (g.measureText(text).width > w - 24) { const l = [...text]; while (l.length && g.measureText(l.join('') + '…').width > w - 24) l.pop(); text = l.join('') + '…'; } g.fillText(text, x + w / 2, y + h / 2 + 2);
      }
      s.dirty = true;
    }

    // ---- hanging them ----
    // list: [{ drawing, wall (a face of p.walls), x (in the wall's own metres), u (from its middle), y, size, slot }]
    function hang(list, empty = []) {
      const had = new Map(places.filter(k => k.near && k.near.mesh).map(k => [k.drawing.id, k.near])); for (const k of places) if (had.get(k.drawing.id) === k.near) k.near = null; clear(); places = list.map((k, no) => ({ ...k, no, small: false, near: null, bad: false })); const turn = order;
      if (places.length) { paper(places.length); if (gallery) { names(); const text = places.map(k => (k.drawing.by && k.drawing.by.name) || '').join(''); if (H.fontReady) H.fontReady(text).then(() => { if (!gone && turn === order) names(); }, () => {}); } }
      for (const w of new Set([...places.map(k => k.wall), ...empty.map(k => k.wall)])) {
        const mineOf = places.filter(k => k.wall === w), s = tools.pair(); for (const k of mineOf) frame(s, k); for (const k of empty) if (k.wall === w) wreath(s, k.x, k.y, k.no); const m = s.mesh(); if (m) add(w.group, m, m.geometry);
        if (!mineOf.length) continue; const under = squares(mineOf.map(k => ({ x: k.x + 0.03, y: k.y - 0.055, s: k.size * 1.6 })), 0.004), o = add(w.group, new THREE.Mesh(under, shade), under); o.renderOrder = 1;
        const flat = squares([...mineOf.map(k => ({ x: k.x, y: k.y, s: innerOf(k.size), uv: sheet.uv(...sheet.cell(k.no)) })), ...(gallery ? mineOf.map(k => ({ x: k.x, y: k.y - k.size / 2 - 0.11, w: 0.9, h: 0.9 * NAME.h / NAME.w, uv: sheet.uv(...sheet.name(k.no)) })) : [])], 0.03); add(w.group, new THREE.Mesh(flat, sheet.mat), flat);
      }
      // Those that were large already stay so: nothing flickers when one more is hung.
      for (const k of places) { const n = had.get(k.drawing.id); if (!n) continue; had.delete(k.drawing.id); const map = n.mesh.material.map, mat = n.mesh.material; n.mesh.removeFromParent(); n.mesh.geometry.dispose(); k.near = { mesh: null }; large(k, map, mat); small(k, map.image); }
      for (const n of had.values()) { n.mesh.removeFromParent(); n.mesh.geometry.dispose(); n.mesh.material.map.dispose(); n.mesh.material.dispose(); }
      if (sheet) sheet.t.needsUpdate = true; since = 9; next();
    }
    function large(k, map, mat) { const g = squares([{ x: k.x, y: k.y, s: innerOf(k.size) }], 0.034), m = new THREE.Mesh(g, mat || picture(map)); m.userData.unseen = true; m.updateMatrix(); m.matrixAutoUpdate = false; k.wall.group.add(m); k.near = { mesh: m }; }

    // ---- painting them, one after another ----
    let busy = false; const inks = new Map();
    async function inkOf(k) {
      const d = k.drawing; if (d.ink) return d.ink; if (inks.has(d.id)) return inks.get(d.id);
      const want = places.filter(q => !q.drawing.ink && !inks.has(q.drawing.id) && !q.bad).map(q => q.drawing.id), list = [d.id, ...want.filter(id => id !== d.id)].slice(0, 12), got = H.drawData && H.drawData.ink ? await H.drawData.ink(list) : null;
      if (got && got.get) for (const id of list) if (got.get(id)) inks.set(id, got.get(id)); return inks.get(d.id) || null;
    }
    async function made(k, size, signal) {
      const D = H.drawData, id = k.drawing.id; let c = D && D.kept ? await D.kept(id, size) : null; if (c) return c; const ink = await inkOf(k); if (!ink) { k.late = (k.late || 0) + 1; k.after = performance.now() + 4000 * k.late; return null; } if (!H.drawInk || signal.aborted) return null;
      c = await H.drawInk.paint(ink, size, { signal, budget: SHARE }); if (c && !c.later && D && D.keep) D.keep(id, size, c); return c;
    }
    let stop = null;
    // What has not arrived (the line was gone for a moment) is asked for again after a while; the third time it is taken for lost.
    // One that takes longer than SHARE ms lets all the others go first, and then goes on from where it was (H.drawInk.LATER). Of several such the first is finished first.
    const SHARE = 150;
    async function next() {
      if (busy || gone) return; const now = performance.now(), due = q => !q.bad && !(q.after > now), large1 = q => due(q) && q.near && !q.near.mesh, small1 = q => due(q) && !q.small, quick = f => q => !q.slow && f(q);
      const k = places.find(quick(large1)) || places.find(quick(small1)) || places.find(large1) || places.find(small1); if (!k) return;
      busy = true; const turn = order, big = !!k.near, a = stop = new AbortController(); let c = null, failed = false;
      try { c = await made(k, big ? LARGE : SMALL, a.signal); failed = !c && !a.signal.aborted; } catch (e) { failed = true; console.warn('hall drawing:', e); }
      busy = false; stop = null; if (gone) return;
      if (turn === order) {
        if (failed && k.after > now && k.late < 3) { setTimeout(next, 0); return; }
        if (failed) { k.bad = true; k.near = null; lose(); return; }
        k.slow = !!(c && c.later);
        if (c && !c.later) { if (!k.small) small(k, c); if (big && k.near) { const t = new THREE.CanvasTexture(copy(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; large(k, t); } }
      }
      requestAnimationFrame(() => setTimeout(next, 0));                       // one a frame at most
    }
    function copy(c) { const o = canvas(LARGE, LARGE); o.getContext('2d').drawImage(c, 0, 0, LARGE, LARGE); return o; }      // (the one that was given may be somebody else's)
    // What cannot be read is not there: no empty frame.
    function lose() { if (fill) fill(); }
    const readable = d => !lost.has(d.id), lost = new Set();

    // ---- which are large on the screen ----
    const V = new THREE.Vector3(), M = new THREE.Matrix4(), F = new THREE.Frustum(), S = new THREE.Sphere();
    function choose(cam) {
      M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(M); const seen = [];
      for (const k of places) { const w = k.wall; V.set(w.x + w.r.x * k.u, k.y, w.z + w.r.z * k.u); const d = V.distanceTo(cam.position), facing = (w.x - cam.position.x) * w.f.x + (w.z - cam.position.z) * w.f.z > 0, slant = Math.abs((V.x - cam.position.x) * w.f.x + (V.z - cam.position.z) * w.f.z) / d; S.set(V, k.size * 0.7); k.worth = facing && F.intersectsSphere(S) ? k.size * (0.4 + 0.6 * slant) / d * (k.near ? 1.25 : 1) : 0; if (k.worth) seen.push(k); }
      seen.sort((a, b) => b.worth - a.worth); const top = new Set(seen.slice(0, NEAR)); let free = NEAR - places.filter(k => k.near).length;
      // Nothing is thrown away before something else needs its place.
      for (const k of top) if (!k.near && !k.bad) { if (free <= 0) { const o = places.filter(q => q.near && !top.has(q)).sort((a, b) => a.worth - b.worth)[0]; if (!o) break; drop(o); } else free--; k.near = { mesh: null }; }
      next();
    }

    // ---- my draft, on my easel ----
    function paintEasel(c) {
      if (draft) { draft.mesh.removeFromParent(); draft.mesh.geometry.dispose(); draft.mesh.material.map.dispose(); draft.mesh.material.dispose(); draft = null; } if (!c) return;
      const t = new THREE.CanvasTexture(copy(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(EASEL.side, EASEL.side), picture(t)); m.userData.unseen = true; m.matrixAutoUpdate = false; draft = { mesh: m, at: null };
    }
    const LEAN = new THREE.Matrix4().makeTranslation(0, EASEL.y, EASEL.z).multiply(new THREE.Matrix4().makeRotationX(EASEL.lean)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.004));
    function standEasel() {
      if (!draft || !p.land || !p.land.hold) return; const i = p.land.state.things.findIndex(t => t.key === 'easel_mine'), at = i < 0 ? null : p.land.hold(i); if (!at) { draft.mesh.removeFromParent(); draft.at = null; return; }
      if (draft.at === at.matrix && draft.mesh.parent === at.parent) return; draft.at = at.matrix; if (draft.mesh.parent !== at.parent) at.parent.add(draft.mesh);
      draft.mesh.matrix.copy(at.matrix).multiply(LEAN); draft.mesh.matrixWorldNeedsUpdate = true;
    }

    const self = {
      gallery, p,
      get places() { return places; },
      hang(list, empty) { const again = () => { for (const k of places) if (k.bad) lost.add(k.drawing.id); hang(list().filter(k => readable(k.drawing)), empty()); }; fill = again; hang(list().filter(k => readable(k.drawing)), empty()); },
      forget() { lost.clear(); inks.clear(); },
      easel: paintEasel,
      // What is under the finger on a wall: u from its middle, y up.
      at(w, u, y) { const k = places.find(q => q.wall === w && Math.abs(u - q.u) < q.size / 2 + 0.06 && y < q.y + q.size / 2 + 0.06 && y > q.y - q.size / 2 - (gallery ? 0.24 : 0.06)); if (!k) return null; const s = standBefore(k), q = on(w, k.u, 0.3); return { kind: 'drawing', slot: k.slot || null, drawing: k.drawing, x: q.x, z: q.z, ...(s ? { stand: s } : {}) }; },
      // Thing i of my atelier, if it is an easel one can draw at: { stand }. In a browser that cannot keep what is drawn it is a thing like any other.
      thing(i) { const t = !gallery && p.room.mine && H.drawInk && H.drawInk.can && p.land.state.things[i]; return t && mine.includes(t.key) ? { stand: easelAt(t).stand } : null; },
      update(dt, cam) { if (gone) return; standEasel(); if (sheet && sheet.dirty && (since += dt) > 0.15) { sheet.dirty = false; sheet.t.needsUpdate = true; } if (!places.length) return; look -= dt; if (look < 0) { look = 0.3; choose(cam); } },
      dispose() { gone = true; if (stop) stop.abort(); clear(); paintEasel(null); for (const x of free) x.dispose(); if (drawn === self) { drawn = null; if (H.atelierPlace && H.atelierPlace.keepClear) H.atelierPlace.keepClear(null); } },
    };
    let look = 0;
    if (gallery) try { welcome(); } catch (e) { console.error('hall gallery words error:', e); }
    // On the wall behind whoever comes in, where there is no door: whose drawings these are, and how one's own gets here.
    function welcome() {
      const w = p.walls[2], u = [3.3, -3.3].find(u => w.items.every(k => Math.abs(k.u - u) > 1)); if (u == null) return; const s = tools.pair(), W = 2.1, h = 2.1 * 440 / 760, y = 2.02, c = canvas(760, 440), g = c.getContext('2d'), t = tools.texture(c);
      s.lit.box(u, y, 0.02, W + 0.14, h + 0.14, 0.036, 0xd9a35c); s.lit.box(u, y, 0.042, W, h, 0.01, 0xfffaf0); const m = s.mesh(); w.group.add(m); m.userData.unseen = true; m.updateMatrix(); m.matrixAutoUpdate = false;
      const lines = (text, font, wide) => { g.font = font; const out = ['']; for (const part of text.split(/(?<=[ \n])/)) { if (/\n$/.test(out[out.length - 1]) || (out[out.length - 1] && g.measureText(out[out.length - 1] + part.trimEnd()).width > wide)) out.push(''); out[out.length - 1] += part; } return out.map(l => l.trim()); };
      const write = () => {
        if (gone) return; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 760, 440); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7a4b34'; const big = '58px Jua, "Pretendard Variable", sans-serif', plain = '600 38px "Pretendard Variable", sans-serif', head = lines(tr('drawGalleryHead'), big, 690), say = lines(tr('drawGalleryText'), plain, 690); let y = 220 - (head.length * 66 + 34 + say.length * 56) / 2 + 33; g.font = big; for (const l of head) { g.fillText(l, 380, y); y += 66; } y -= 16;
        g.setLineDash([12, 12]); g.strokeStyle = '#eecb9a'; g.lineWidth = 4; g.beginPath(); g.moveTo(120, y); g.lineTo(640, y); g.stroke(); y += 46; g.font = plain; g.fillStyle = '#6b4a3a'; for (const l of say) { g.fillText(l, 380, y); y += 56; } t.needsUpdate = true;
      }; write(); if (H.fontReady) H.fontReady(tr('drawGalleryHead')).then(write, () => {});
      const geo = squares([{ x: u, y, w: W - 0.04, h: (W - 0.04) * 440 / 760 }], 0.05), o = new THREE.Mesh(geo, keep(picture(keep(t)))); keep(geo); o.userData.unseen = true; o.updateMatrix(); o.matrixAutoUpdate = false; w.group.add(o);
    }
    drawn = self; return self;
  }
  // Where one stands to look at it. In an atelier something may be in the way: then wherever one gets to (world.settle does that).
  function standBefore(k) { const at = drawn && drawn.gallery ? +(k.y > 2.5) : -1, q = on(k.wall, k.u - (at < 0 ? 0 : ASIDE[at]), at < 0 ? 1.15 : OUT[at]); return { ...q, yaw: H.util.turnTo(k.wall.yaw, 0) }; }

  function show(drawings) {
    const it = drawn; if (!it || !it.gallery) return; const { p } = it, by = new Map(); for (const d of drawings || []) { const q = d && d.slot ? P.placeOf(d.slot) : null; if (q && q.room === p.n && !by.has(q.k)) by.set(q.k, d); }
    const list = () => [...by].sort((a, b) => a[0] - b[0]).map(([k, drawing]) => { const s = spotOf(k); return { drawing, slot: drawing.slot, wall: p.walls[s.wall], u: s.u, x: s.u, y: s.y, size: SIDE }; });
    // (six parts of the walls: left and right of each window)
    const empty = () => { const has = new Set(list().map(k => `${k.wall.yaw}/${Math.sign(k.u)}`)); let no = 0; return [0, 1, 3].flatMap(i => [-1, 1].map(s => ({ wall: p.walls[i], x: s * (COL[0] + COL[1]) / 2, y: 2.35, no: no++, s }))).filter(k => !has.has(`${k.wall.yaw}/${k.s}`)); };
    it.hang(list, empty);
  }
  function wall(land, drawings, { mine: own = false } = {}) {
    const it = drawn; if (!it || it.gallery || !land || it.p.land !== land) return; const { p } = it, all = (drawings || []).filter(d => d && good1(d.hung)).slice(0, P.HANG);
    const list = () => { const at = settled(p.land.state, all); return all.map((drawing, i) => { const q = at[i]; if (!q) return null; const w = p.walls.find(k => k.side === q.wall); return { drawing, wall: w, u: WAY[q.wall] * (q.u - w.L / 2), x: WAY[q.wall] * q.u, y: q.y, size: q.size, place: q }; }).filter(Boolean); };
    it.hang(list, () => []); if (own && H.atelierPlace && H.atelierPlace.keepClear) H.atelierPlace.keepClear(level => it.places.map(k => boxOf(k.place, level)));
  }
  function easel(land, c) { const it = drawn; if (it && !it.gallery && it.p.land === land) it.easel(c); }

  function near(x, z, yaw) {
    const it = drawn; if (!it || !it.places.length) return null; const f = forward(yaw || 0); let best = null, least = Infinity;
    for (const k of it.places) {
      const w = k.wall, out = (w.x - x) * w.f.x + (w.z - z) * w.f.z, u = (x - w.x) * w.r.x + (z - w.z) * w.r.z, up = +(k.y > 2.5), off = Math.abs(u - k.u + (it.gallery ? ASIDE[up] : 0)); if (out < 0.1 || out > 2.8 || off > 0.95 || f.x * w.f.x + f.z * w.f.z < 0.5) continue;
      const cost = off + Math.abs(out - (it.gallery ? OUT[up] : 1.15)) * 0.15; if (cost < least) { least = cost; best = k; }
    }
    return best ? { drawing: best.drawing, slot: best.slot || null, stand: standBefore(best) } : null;
  }
  function standOf(slot) { const it = drawn, q = slot ? P.placeOf(slot) : null; if (!it || !it.gallery || !q || q.room !== it.p.n) return null; const s = spotOf(q.k), w = it.p.walls[s.wall]; return standBefore({ wall: w, u: s.u, y: s.y }); }
  const easelAt = t => { const S = A().size(drawn.p.level), q = { x: t.x - S.w / 2, z: t.z - S.d / 2 }; return { ...q, stand: before(q, t.yaw) }; };
  function easelNear(x, z) {
    const it = drawn, L = it && !it.gallery && it.p.room.mine && it.p.land; if (!L || !H.drawInk || !H.drawInk.can) return null; let best = null, far = 1.5;
    L.state.things.forEach((t, index) => { if (!mine.includes(t.key) || t.wall) return; const q = easelAt(t), d = Math.hypot(q.x - x, q.z - z); if (d < far) { far = d; best = { index, ...q }; } }); return best;
  }
  // Before its front, looking at it. (A thing's front looks to +z, turned in quarters.)
  function before(q, turns) { const a = turns * Q; return { x: q.x + Math.sin(a) * 0.95, z: q.z + Math.cos(a) * 0.95, yaw: H.util.turnTo(a, 0) }; }

  // ==================== the little house in the village ====================
  const on1 = settings => !!(H.drawData && H.drawData.gallery && H.drawData.gallery(settings));
  const PLACE = P.HOUSE ? Object.freeze({ ...P.HOUSE, c: Math.cos(P.HOUSE.yaw), s: Math.sin(P.HOUSE.yaw) }) : null, hut = settings => (on1(settings) ? PLACE : null);
  const C = { wall: 0xfff6e4, shade: 0xf3dfc0, roof: 0xff9fa8, roof2: 0xffb9bb, edge: 0xfffaf0, wood: 0xd39a5c, pale: 0xeac08c, dark: 0xa8703f, mint: 0x8fd0b4, butter: 0xffd76a, sky: 0x9fd4ec, leaf: 0x8cc063, coral: 0xf58a6b, lilac: 0xc3abe0 };
  const box = (k, x, y, z, w, h, d, color, o) => k.block(x, y, z, w, h, d, 0, color, o);
  const DRAWINGS = [                                                        // what hangs in its window and stands before the door: a child's sun, a flower, a cat, a boat
    (k, x, y, z, s) => { k.add(new k.THREE.CircleGeometry(0.3 * s, 14), 0xffc43d, x, y, z); for (let i = 0; i < 8; i++) { const t = i * TAU / 8; box(k, x + Math.cos(t) * 0.42 * s, y + Math.sin(t) * 0.42 * s, z, 0.13 * s, 0.035 * s, 0.002, 0xff9b4a, { rz: t }); } },
    (k, x, y, z, s) => { box(k, x, y - 0.2 * s, z, 0.04 * s, 0.5 * s, 0.002, C.leaf); for (let i = 0; i < 5; i++) { const t = i * TAU / 5 + 0.3; k.add(new k.THREE.CircleGeometry(0.13 * s, 10), 0xff8fb4, x + Math.cos(t) * 0.16 * s, y + 0.14 * s + Math.sin(t) * 0.16 * s, z + 0.001); } k.add(new k.THREE.CircleGeometry(0.1 * s, 10), 0xffd24d, x, y + 0.14 * s, z + 0.003); },
    (k, x, y, z, s) => { k.add(new k.THREE.CircleGeometry(0.3 * s, 16), 0xf0a860, x, y - 0.04 * s, z); for (const q of [-1, 1]) { k.add(new k.THREE.CircleGeometry(0.14 * s, 3), 0xf0a860, x + q * 0.2 * s, y + 0.22 * s, z, { rz: Q }); k.add(new k.THREE.CircleGeometry(0.035 * s, 8), 0x4a342a, x + q * 0.11 * s, y, z + 0.002); } },
    (k, x, y, z, s) => { box(k, x, y - 0.28 * s, z, 0.8 * s, 0.24 * s, 0.002, 0x7cc4e6); box(k, x, y - 0.13 * s, z + 0.001, 0.44 * s, 0.1 * s, 0.002, 0xc9784a); k.add(new k.THREE.CircleGeometry(0.24 * s, 3), 0xfff6e4, x + 0.05 * s, y + 0.1 * s, z + 0.002, { rz: Q }); },
  ];
  function build(k, T, glow) {
    const { w, d } = P.HOUSE, a = w / 2 - 0.12, b = d / 2 - 0.18, E = 1.32, F = b, door = { a: 0.44, h: 1.2 };
    k.block(0, 0.05, 0, w - 0.1, 0.1, d - 0.2, 0.03, 0xd8bd98);
    // Walls: the front with an arch one sees a bright room through.
    const s = new T.Shape(), spring = door.h - door.a; s.moveTo(-a, 0); s.lineTo(-door.a, 0); s.lineTo(-door.a, spring); s.absarc(0, spring, door.a, Math.PI, 0, true); s.lineTo(door.a, 0); s.lineTo(a, 0); s.lineTo(a, E); s.lineTo(-a, E); s.closePath(); k.add(new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 9 }), C.wall, 0, 0.1, F - 0.08);
    box(k, 0, 0.1 + E / 2, -b + 0.03, a * 2, E, 0.06, C.shade); for (const q of [-1, 1]) { box(k, q * (a - 0.03), 0.1 + E / 2, 0, 0.06, E, b * 2, C.wall); k.block(q * a, 0.1 + E / 2, F - 0.02, 0.1, E, 0.1, 0.02, C.pale); }
    // Inside: a light wall with three small drawings on it, a floor of boards, and nothing more; the glow is the light in there.
    box(glow, 0, 0.75, -b + 0.09, a * 2 - 0.14, 1.28, 0.02, 0xfff1cf); box(k, 0, 0.115, 0, a * 2 - 0.1, 0.02, b * 2 - 0.1, 0xe6b878);
    for (const [i, x, y] of [[0, -0.24, 0.84], [2, 0.24, 0.84]]) { box(k, x, y, -b + 0.115, 0.36, 0.36, 0.03, C.pale); box(k, x, y, -b + 0.132, 0.3, 0.3, 0.006, 0xfffdf7); DRAWINGS[i](k, x, y, -b + 0.139, 0.3); }
    // A round window in each side and behind, and a vine with flowers climbing beside the one behind: nobody sees a bare wall.
    const pane = (x, y, z, ry) => k.group(x, y, z, { ry }, g => { glow.group(x, y, z, { ry }, e => e.add(new T.CircleGeometry(0.2, 18), 0xffefc4, 0, 0, 0.026)); g.cyl(0, 0, 0.012, 0.245, 0.245, 0.024, C.mint, { rx: Q, seg: 18 }); g.add(new T.TorusGeometry(0.222, 0.026, 5, 20), C.mint, 0, 0, 0.02); for (const r of [0, Q]) box(g, 0, 0, 0.032, 0.4, 0.022, 0.014, C.mint, { rz: r }); });
    pane(-a, 0.9, 0, -Q); pane(a, 0.9, 0, Q); pane(-0.42, 0.9, -b, Math.PI);
    for (let i = 0; i < 16; i++) { const y = 0.16 + i * 0.075, x = 0.5 + Math.sin(i * 0.9) * 0.13 + i * 0.012; k.ball(x, y, -b - 0.02, 0.075, 0.05, 0.03, i % 3 ? C.leaf : 0xa6cc6c, { seg: 5, rz: i }); if (i % 3 === 1) k.ball(x + 0.04, y + 0.03, -b - 0.045, 0.04, 0.04, 0.025, [0xff8fb4, 0xffffff][i % 2], { seg: 5 }); }
    // The arch's rim, a mat, the step.
    const rim = new T.Shape(), r1 = door.a + 0.075; rim.moveTo(-r1, 0); rim.lineTo(-r1, spring); rim.absarc(0, spring, r1, Math.PI, 0, true); rim.lineTo(r1, 0); rim.lineTo(door.a, 0); rim.lineTo(door.a, spring); rim.absarc(0, spring, door.a, 0, Math.PI, false); rim.lineTo(-door.a, 0); rim.closePath(); k.add(new T.ExtrudeGeometry(rim, { depth: 0.05, bevelEnabled: false, curveSegments: 9 }), C.mint, 0, 0.1, F);
    k.block(0, 0.04, F + 0.2, 1.05, 0.08, 0.34, 0.025, 0xf0dcbb); k.cyl(0, 0.009, F + 0.62, 0.34, 0.36, 0.018, 0xf0dcbb, { seg: 12 }); k.cyl(0.05, 0.009, F + 1.05, 0.28, 0.3, 0.018, 0xe8d2ae, { seg: 12 });
    // A drawing on either side of the door, each under a small awning and with a flower box: as wide as there is wall (fit).
    const fit = Math.min(1, (a + 0.06 - r1) / 0.5); for (const q of [-1, 1]) {
      const x = q * (r1 + 0.25 * fit), y = 0.86; k.block(x, y, F + 0.02, 0.5 * fit, 0.5 * fit, 0.05, 0.015, C.wood); box(k, x, y, F + 0.047, 0.42 * fit, 0.42 * fit, 0.006, 0xfffdf7); DRAWINGS[q < 0 ? 1 : 3](k, x, y, F + 0.053, 0.42 * fit);
      box(k, x, y + 0.06 + 0.25 * fit, F + 0.08, 0.58 * fit, 0.025, 0.17, q < 0 ? C.butter : C.sky, { rx: 0.42 }); k.block(x, 0.43, F + 0.07, 0.46 * fit, 0.13, 0.14, 0.02, C.pale); for (let i = 0; i < 5; i++) { const fx = x + (i - 2) * 0.085 * fit; k.ball(fx, 0.515, F + 0.07, 0.06, 0.045, 0.05, C.leaf, { seg: 5 }); k.ball(fx, 0.56 + (i % 2) * 0.02, F + 0.1, 0.034, 0.034, 0.03, [0xff8fb4, 0xffffff, 0xffcf5a][(i + (q > 0)) % 3], { seg: 5 }); }
    }
    // The roof: two slopes of wavy tiles, a skylight in the front one as the hall has a glass roof.
    const top = 1.78, over = 0.13, half = b + over, long = a * 2 + over * 2, rise = top - E - 0.1, lean = Math.atan2(rise, half), full = Math.hypot(rise, half);
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; box(k, 0, 0.1 + E + rise * (1 - t) + 0.035 - i * 0.003, q * half * t, long, 0.05, full / 4 + 0.03, i % 2 ? C.roof : C.roof2, { rx: q * (lean - 0.07) }); }
    for (const q of [-1, 1]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([q * a, 0.1 + E, -b, q * a, 0.1 + E, b, q * a, top - 0.02, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([q, 0, 0, q, 0, 0, q, 0, 0], 3)); g.setIndex(q > 0 ? [1, 0, 2] : [0, 1, 2]); k.add(g, C.wall, 0, 0, 0); }
    k.cyl(0, top + 0.03, 0, 0.045, 0.045, long + 0.04, C.edge, { rz: Q, seg: 8 });
    // The sign: a picture frame over the door (its words: below), and a pencil as tall as somebody's doll beside it.
    k.block(0, SIGN.y, SIGN.z - 0.035, SIGN.w + 0.1, SIGN.h + 0.1, 0.05, 0.02, C.wood); box(k, 0, SIGN.y, SIGN.z - 0.007, SIGN.w, SIGN.h, 0.008, 0xfffaf0); for (const q of [-1, 1]) k.bar([[q * 0.5, 1.4, F + 0.02], [q * 0.5, SIGN.y - 0.1, SIGN.z - 0.03]], 0.018, C.dark);
    k.group(-a - 0.02, 0.1, F + 0.13, { rz: 0.05 }, g => { const n = { seg: 6 }; g.cyl(0, 0.13, 0, 0.06, 0.06, 0.16, 0xff9fb0, n); g.cyl(0, 0.235, 0, 0.064, 0.064, 0.05, 0xe8e2d6, n); g.cyl(0, 0.85, 0, 0.062, 0.062, 1.18, C.butter, n); g.cyl(0, 1.54, 0, 0.004, 0.062, 0.2, 0xf6dcae, n); g.cyl(0, 1.605, 0, 0.002, 0.023, 0.075, C.coral, n); });
    // A string of little flags in the colours of the crayons, from the sign to the corners.
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const t = (i + 0.6) / 4.4, x = q * (0.56 + t * (a - 0.5)), y = 1.5 - Math.sin(t * Math.PI) * 0.05 - t * 0.03; k.add(new T.CircleGeometry(0.06, 3), [C.coral, C.butter, C.mint, C.lilac][(i + (q > 0 ? 2 : 0)) % 4], x, y - 0.03, F + 0.15, { rz: -Q }); }
    // An easel before it, for whoever wonders what it is: on the side of the gate, where there is room.
    k.group(a + 0.02, 0, F + 0.3, { ry: -0.45 }, g => { for (const q of [-1, 1]) g.bar([[q * 0.17, 0, 0.1], [q * 0.04, 0.86, -0.03]], 0.014, C.pale); g.bar([[0, 0, -0.2], [0, 0.82, -0.04]], 0.013, C.dark); box(g, 0, 0.3, 0.07, 0.36, 0.024, 0.06, C.wood); g.group(0, 0.5, 0.05, { rx: -0.16 }, e => { box(e, 0, 0, 0, 0.38, 0.38, 0.02, 0xfffdf7); DRAWINGS[2](e, 0, 0, 0.012, 0.38); }); });
  }
  const SIGN = { w: 1.24, h: 0.3, y: 1.66, z: P.HOUSE ? P.HOUSE.d / 2 - 0.18 + 0.19 : 0 };
  const HIDE = 'if (gone > 0. && vHigh > .11) { vec2 q = mod(gl_FragCoord.xy, 4.); float d = fract(q.x * .5 + q.y * .25 + floor(q.y * .5) * .375 + floor(q.x * .5) * .1875); if (d < gone) discard; }';
  const SOFT = `{ vec3 fell = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float sun = smoothstep(.34, 1.10, dot(fell / max(diffuseColor.rgb, vec3(1e-3)), vec3(.34, .48, .18)));
      outgoingLight += diffuseColor.rgb * mix(vec3(.86, .74, .69), vec3(1.02, 1., .97), sun) - fell; }
    #include <opaque_fragment>`;                                          // as the shops by the sea (js/hall-shops-stalls.js)
  function house({ THREE }) {
    if (!PLACE || !H.workshopTent || !H.workshopTent.kit) return null; const root = new THREE.Group(), u = { night: { value: 0 }, gone: { value: 0 } }, k = H.workshopTent.kit(THREE), glow = H.workshopTent.kit(THREE); k.THREE = THREE; build(k, THREE, glow);
    const parts = [k.geometry(), glow.geometry()], geo = new THREE.BufferGeometry(), all = { position: [], normal: [], color: [] }, lit = [], index = []; parts.forEach((g, i) => { const base = all.position.length / 3; for (const n in all) for (const v of g.attributes[n].array) all[n].push(v); for (let j = 0; j < g.attributes.position.count; j++) lit.push(i); for (const v of g.index.array) index.push(base + v); g.dispose(); });
    for (const n in all) geo.setAttribute(n, new THREE.Float32BufferAttribute(all[n], 3)); geo.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 1)); geo.setIndex(index);
    const m = H.matt(THREE, true).clone(); m.userData = {}; m.customProgramCacheKey = () => 'gallery house';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = 'attribute float lit; varying float vHigh; varying float vLit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHigh = position.y; vLit = lit;');
      s.fragmentShader = 'uniform float night; uniform float gone; varying float vHigh; varying float vLit;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + HIDE).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vLit > .5) totalEmissiveRadiance += diffuseColor.rgb * (.16 + night * 1.5);').replace('#include <opaque_fragment>', SOFT);
    };
    const body = new THREE.Mesh(geo, m); body.name = 'gallery house'; root.add(body);
    // Its words.
    const c = canvas(496, 120), g = c.getContext('2d'), map = new THREE.CanvasTexture(c), text = tr('drawGallerySign'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; let over = false;
    const write = () => { if (over) return; g.clearRect(0, 0, c.width, c.height); let size = 66; const font = () => { g.font = `${size}px Jua, "Pretendard Variable", sans-serif`; }; font(); while (size > 30 && g.measureText(text).width > c.width - 40) { size -= 2; font(); } g.fillStyle = '#7a4b34'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2 + 4); map.needsUpdate = true; }; write(); if (H.fontReady) H.fontReady(text).then(write, () => {});
    const ink = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); ink.customProgramCacheKey = () => 'gallery sign'; ink.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = 'uniform float gone;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + HIDE.replace(' && vHigh > .11', '')); };
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.w * c.height / c.width), ink); sign.position.set(0, SIGN.y, SIGN.z + 0.004); sign.renderOrder = 1; root.add(sign);
    return {
      root, triangles: index.length / 3, lamps: [{ id: 'gallery', x: 0, y: 0.95, z: P.HOUSE.d / 2 - 0.1, r: 1.8, halo: 0.75, color: 0xffcf85, flick: 0.1 }, { id: 'gallery sign', x: 0, y: SIGN.y + 0.1, z: SIGN.z + 0.1, r: 1.1, halo: 0.4, color: 0xffd27a, flick: 0.1 }],
      update(dt, now, { night = 0, away = 0 } = {}) { u.night.value = clamp(Number(night) || 0, 0, 1); u.gone.value = smooth(clamp(Number(away) || 0, 0, 1)) * 0.88; },
      dispose() { over = true; root.removeFromParent(); geo.dispose(); m.dispose(); map.dispose(); ink.dispose(); sign.geometry.dispose(); },
    };
  }
  // The way in, as world and js/hall.js know doors: like a house of the village, only for everybody.
  function doorOf(room) {
    if (!PLACE) return null; const f = { x: PLACE.s, z: PLACE.c }, r = PLACE.d / 2 - 0.12, at = { x: PLACE.x + f.x * r, z: PLACE.z + f.z * r }, back = { x: PLACE.x - f.x * 0.2, z: PLACE.z - f.z * 0.2 };
    return { id: room.id, to: room.id, side: true, ...at, yaw: PLACE.yaw, stand: PLACE.stand, title: room.title, in: back, aside: back, reach: 0.78, berth: 0.86, shown: true };
  }

  H.drawRoom = { PLACE, plan, enter, build: enter, house, show, wall, easel, near, standOf, easelNear, spots, settled, on: on1, hut, doorOf, spotOf, ROOM: Object.freeze({ ...ROOM, side: SIDE }) };
})(window.Hall);
