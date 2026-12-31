// Hall.workshop — the little workshop in the garden (2026-12-28): going up to its
// table, and what Bopul has dropped into the grass round it. What the workshop is and
// who makes what: js/hall-workshop-plan.js. Needs i18n, hall-core.js,
// hall-workshop-plan.js, hall-garden-plan.js (SHOP: its ground), hall-viewer.js (Hall.ui).
// The awning itself stands in the garden like all that is built there (js/hall-garden-land.js,
// land.shop). Used by js/hall.js.
//
// Hall.workshop.on(settings) -> bool     it stands in the garden
// Hall.workshop.create(h) -> workshop    h: as js/hall-cat-plan.js has it, THE SCREENS
//   enter(room) · leave() · update(dt)
//   tap()           the table has been pressed: I walk up to it, then the screen opens (js/hall-workshop-table.js)
//   wants()         I stand at the table: a place among the buttons is kept for it, whatever cats are there
//   resume()        signed in and back, when I was about to make something: up to the table once more
//   offer(left) -> 0 | 1      "만들기" among the buttons below, while I stand at the table
//   keep(above)     what these buttons are not to cover, or null
//   busy            something of it moves: pictures at full pace
//   isOpen, close() the screen's own
//
// WHAT LIES IN THE GRASS is what Hall.workshopData says is still there today, in places that follow from the day and from who I
// am: the same whenever I come back. Seen by me alone. Never before a door, on a path, on a pad, in a bed or where something can be
// planted, and always where one can walk. Nothing points to it, nothing counts it, and whoever walks past has missed nothing they knew of.
// All of it is one mesh with a glint on each: one draw call.
"use strict";
(function (H) {
  const { TAU, clamp, smooth, hash, rng } = H.util, P = H.workshopPlan, G = H.gardenPlan;
  const on = s => !!(P && G && G.shop && G.SHOP && G.shop(s, G.SHOP.zone));
  H.workshop = { on, create };

  const FOUND = 0.6, GATE = 2.5;                     // m: near enough to pick it up; that far from every door
  const ROUND = [1.75, 5.6], APART = 1.7;            // m from the middle of the workshop, and from one another
  const AT = [0.62, 0.9];                            // m from its ground: I stand at the table; and as long as the button is there
  const HOP = 3.2, UP = 0.55;                        // s from one little hop to the next; s until it is mine

  const who = () => (typeof me === 'object' && me && me.id) || '';

  function create(h) {
    const { THREE, world, actors, sound, settings, reduced, say } = h, me = actors.me, S = G.SHOP, D = () => H.workshopData || null, U = H.ui;
    let room = null, turn = 0, clock = 0, table = null, told = false, thanked = false;

    // ==================== the table ====================
    const screen = () => { if (!table && H.workshopTable) table = H.workshopTable.create(h); return table; }, isOpen = () => !!table && !!table.isOpen;
    // How far I am from its ground; behind it one cannot reach the table.
    function away() { const x = me.x - S.x, z = me.z - S.z, u = S.c * x - S.s * z, d = S.s * x + S.c * z; return d < -0.2 ? Infinity : Math.hypot(Math.max(0, Math.abs(u) - S.w / 2), Math.max(0, Math.abs(d) - S.d / 2)); }
    const keeper = () => { const f = h.folk(); return (f && f.here.find(k => k.key === P.KEEPER && k.at === 'table')) || null; };
    function open() { const s = screen(); if (!s || !room || h.moving() || h.anyOpen() || !h.quiet()) return; s.open(); }
    function tap() {
      if (!room) return false; const q = S.stand; if (!me.walking && away() < AT[0] && screen()) { open(); return true; }
      // (Once there the table is seen beside my doll, the sea behind both.)
      const mark = turn; h.walk({ x: q.x, z: q.z, yaw: q.yaw }, () => { if (mark !== turn) return; world.turnTo(q.yaw - 0.55); open(); }); return true;
    }
    async function resume() {
      const pause = ms => new Promise(r => setTimeout(r, ms)); if (!room) { h.goTo(G.roomId(S.zone)); await pause(400); while (h.moving()) await pause(100); } tap();
    }
    if (D() && D().bag) D().bag(h.items);            // what I own: the treats a cake takes are counted from it, and what is made is put into it
    const button = U.button({ cls: 'h-btn lilac', icon: 'make', text: tr('workshopOffer') }, h.sure(open)); button.id = 'hallWorkshop'; button.dataset.slot = 'make'; button.hidden = true; h.row.append(button);
    const wants = () => !!room && !me.seat && away() < AT[button.hidden ? 0 : 1] && !!screen();
    function offer(left) {
      const yes = left > 0 && wants(); h.hide(button, !yes);
      if (yes && !told && h.folk()) { told = true; if (!keeper()) say(tr('workshopAway'), 5); }       // (the table can be used all the same)
      return yes ? 1 : 0;
    }
    const keep = above => (button.hidden ? null : { x: S.table.x, y: S.table.y, z: S.table.z, top: above });

    // ==================== what has fallen into the grass ====================
    let bits = [], mesh = null, lines = null;        // bits: { n, mat, x, z, yaw, t, up, from, count }; up: s since I took it
    const taken = new Set();                         // by day and number: what I could not keep, or an answer that got lost, does not come back while I am here
    const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5), mark1 = n => `${day()}|${n}`;
    // Free places on the grass round the workshop, the same all day.
    function places() {
      const out = [], own = G.site ? G.site(S.zone) : G; lines = lines || own.PATHS.flatMap(l => G.curve(l)); const inBed = (x, z) => G.BEDS.some(b => Math.hypot((x - b.x) / (G.BED.rx + 0.15), (z - b.z) / (G.BED.rz + 0.15)) < 1);
      for (let x = S.x - 6; x <= S.x + 6; x += 0.45) for (let z = S.z - 6; z <= S.z + 6; z += 0.45) {
        const d = Math.hypot(x - S.x, z - S.z); if (d < ROUND[0] || d > ROUND[1]) continue;
        if (own.ROUNDS.some(r => Math.hypot(r.x - x, r.z - z) < r.r + 0.1) || inBed(x, z) || (G.offYard && G.offYard(x, z) < 0.2) || lines.some(q => Math.hypot(q.x - x, q.z - z) < G.WIDE / 2 + 0.12)) continue;
        if (world.doors.some(k => Math.hypot(k.x - x, k.z - z) < GATE) || world.seats.some(k => Math.hypot(k.x - x, k.z - z) < 1) || G.PADS.some(k => Math.hypot(k.x - x, k.z - z) < 1.15) || G.PLOTS.some(k => Math.hypot(k.x - x, k.z - z) < Math.max(0.55, G.ROOM[k.size].block + 0.35)) || Math.hypot(S.stand.x - x, S.stand.z - z) < 1) continue;
        const s = world.settle(x, z, 0.36); if (Math.hypot(s.x - x, s.z - z) < 0.02 && !world.artAt(x, z)) out.push({ x, z });
      }
      return out;
    }
    function lay() {
      const data = D(), l = ((data && data.state && data.state.spill) || []).filter(k => !taken.has(mark1(k.n))), had = new Map(bits.map(b => [b.n, b])); if (!room) return;
      if (l.length === bits.filter(b => !b.up).length && l.every(k => had.has(k.n))) return;
      const free = l.some(k => !had.has(k.n)) ? places() : [], next = bits.filter(b => b.up || l.some(k => k.n === b.n));
      for (const k of l) {
        if (had.has(k.n) || !P.mat(k.mat) || !free.length) continue; const r = rng(hash(`spill|${who()}|${day()}|${k.n}`)); let at = null;
        for (let i = 0; i < 40 && !at; i++) { const q = free[Math.floor(r() * free.length)]; if (next.some(b => Math.hypot(b.x - q.x, b.z - q.z) < APART) || Math.hypot(q.x - me.x, q.z - me.z) < 1.2) continue; const w = world.route(me.x, me.z, q.x, q.z), e = w[w.length - 1]; if (e && Math.hypot(e.x - q.x, e.z - q.z) < 0.4) at = q; }
        // (Paper, feather and cloth are thin seen from the side: they look back at the hall, where one comes from.)
        if (at) next.push({ n: k.n, mat: k.mat, x: at.x, z: at.z, yaw: Math.PI + (r() - 0.5) * 1.2, t: r() * HOP, up: 0, near: 0 });
      }
      bits = next; build();
    }
    // All of them in one: their corners are moved here, there are few. The glint is the last part of each.
    function shapesOf(o) { const out = []; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh && m.geometry && m.geometry.attributes.position) out.push(m); }); return out; }
    function build() {
      drop(); const tent = H.workshopTent; if (!bits.length || !tent || !tent.piece) return; const pos = [], nor = [], col = [], index = [], v = new THREE.Vector3(), c = new THREE.Color(); let mat = null;
      const put = (m, own) => {
        const g = m.geometry, q = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, base = pos.length / 3; c.set(0xffffff); if (!k && m.material && m.material.color) c.copy(m.material.color);
        for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); if (own != null) v.applyAxisAngle(UP3, own); pos.push(v.x, v.y, v.z); if (n) { v.fromBufferAttribute(n, i).transformDirection(m.matrixWorld); if (own != null) v.applyAxisAngle(UP3, own); } else v.set(0, 1, 0); nor.push(v.x, v.y, v.z); if (k) col.push(k.getX(i), k.getY(i), k.getZ(i)); else col.push(c.r, c.g, c.b); }
        if (g.index) for (const i of g.index.array) index.push(base + i); else for (let i = 0; i < q.count; i++) index.push(base + i);
      };
      try {
        const s = H.sculpt(THREE); s.add(new THREE.OctahedronGeometry(1), 0xfff3c0, 0, 0, 0, { scale: [0.016, 0.06, 0.016] }); s.add(new THREE.OctahedronGeometry(1), 0xfff3c0, 0, 0, 0, { scale: [0.06, 0.016, 0.016] }); const glint = s.mesh(); glint.updateMatrixWorld(true);
        for (const b of bits) { const o = tent.piece(THREE, b.mat), l = shapesOf(o); if (!l.length) continue; b.from = pos.length; for (const m of l) { put(m, b.yaw); mat = mat || m.material; } b.star = pos.length; put(glint, null); b.to = pos.length; }
        glint.geometry.dispose();
      } catch (e) { console.error('hall workshop pieces error:', e); return; }
      if (!mat) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index);
      mesh = new THREE.Mesh(g, mat); mesh.base = Float32Array.from(pos); mesh.frustumCulled = false; world.scene.add(mesh); for (const b of bits) { b.lies = false; pose(b); }
    }
    const UP3 = new THREE.Vector3(0, 1, 0);
    function drop() { if (!mesh) return; mesh.removeFromParent(); mesh.geometry.dispose(); mesh = null; }
    // Where it is just now: it lies, hops a little when I am near, or comes up to my hand and is gone.
    function pose(b) {
      if (!mesh || b.from == null) return; const a = mesh.geometry.attributes.position, o = mesh.base, p = a.array, u = clamp(b.up / UP, 0, 1), t = b.t % HOP, hop = reduced || b.up ? 0 : b.near * 0.07 * Math.sin(Math.PI * clamp(t / 0.42, 0, 1));
      const k = b.up ? 1.15 * (1 - smooth((u - 0.55) / 0.45)) + 1e-4 : 1, w = b.up ? smooth(u) : 0, x = b.x + (me.x - b.x) * w * 0.75, y = 0.012 + hop + w * 0.55, z = b.z + (me.z - b.z) * w * 0.75, tw = (b.t / HOP) % 1, star = reduced ? 0.6 : Math.max(0, Math.sin(tw * TAU)) * (b.up ? 1.4 : 1) + 1e-4;
      // (Only what has moved is sent again: as a rule that is the glint.)
      const rest = !b.up && !hop, from = rest && b.lies ? b.star : b.from; b.lies = rest; if (a.updateRanges.length > 12) { a.clearUpdateRanges(); a.addUpdateRange(0, p.length); } a.addUpdateRange(from, b.to - from);      // (it may not have been drawn for a while)
      for (let i = from; i < b.star; i += 3) { p[i] = x + o[i] * k; p[i + 1] = y + o[i + 1] * k; p[i + 2] = z + o[i + 2] * k; }
      for (let i = b.star; i < b.to; i += 3) { p[i] = x + 0.06 + o[i] * star; p[i + 1] = y + 0.2 + o[i + 1] * star; p[i + 2] = z + o[i + 2] * star; } a.needsUpdate = true;
    }
    async function take(b) {
      const data = D(); if (!data || !data.pick) return; b.up = 1e-4; taken.add(mark1(b.n)); sound.play('pop'); const mark = turn, r = await data.pick(b.n); if (!r || !r.ok || mark !== turn) return;       // (what I cannot keep is simply not found)
      const m = P.mat(r.mat || b.mat); if (m) say(tr('workshopFound', { mat: P.say(m.name) }), 4);
      const k = keeper(); if (k && !thanked && Math.hypot(k.x - me.x, k.z - me.z) < 6) { thanked = true; h.folk().say(P.KEEPER, tr('workshopTakeIt')); }
    }

    // ==================== every picture ====================
    // Asked once a visit, by itself again for another account or a new day (js/hall-workshop-data.js: most of these calls ask nobody).
    let next = 0, asked = null, again = 0;
    function look() { const data = D(), id = who(); if (!data || (id === asked && clock < again)) return; if (asked !== null && id !== asked) { bits = []; drop(); } asked = id; again = clock + 60; data.load(); }
    function update(dt) {
      if (!room) return; dt = Math.min(dt, 0.1); clock += dt; const land = world.photo && world.photo.plan && world.photo.plan.land, k = keeper(); if (land && land.shop) land.making = isOpen() || !!(k && ['sew', 'wind', 'paint', 'hammer'].includes(k.doing));
      if (clock > next) { next = clock + 1; look(); lay(); } if (!bits.length) return; const may = !h.moving() && h.quiet() && !h.anyOpen() && !h.arranging(); let gone = false;
      for (const b of bits) {
        const d = Math.hypot(b.x - me.x, b.z - me.z); b.t += dt; b.near = clamp((4.5 - d) / 2, 0, 1); if (!b.up && d < FOUND && may) take(b);
        if (b.up) { b.up += dt; if (b.up > UP) { gone = true; b.gone = true; continue; } } if (d < 14) pose(b);
      }
      if (gone) { bits = bits.filter(b => !b.gone); build(); }
    }
    function enter(next1) {
      leave(); if (!next1 || next1.kind !== 'garden' || !G.shop(settings, G.zoneOf(next1.id))) return; room = next1; told = thanked = false; next = clock + 0.6; look();
    }
    function leave() { turn++; room = null; bits = []; taken.clear(); drop(); h.hide(button, true); if (isOpen()) table.close(); }

    return {
      enter, leave, update, tap, resume, wants, offer, keep, get isOpen() { return isOpen(); }, close() { if (isOpen()) table.close(); },
      get busy() { return bits.some(b => b.up); },
      get debug() { return H.isLocal ? { bits, places, away, keeper, open, get table() { return screen(); }, get mesh() { return mesh; } } : null; },
    };
  }
})(window.Hall = window.Hall || {});
