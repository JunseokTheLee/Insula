// Hall.atelierStill — a polaroid drawn again from nothing but where everything
// stood (2026-12-25; "SCENE" in js/hall-atelier-plan.js and js/hall-photo-plan.js):
// the place as it was then, the doll as it was dressed then, seen from where
// the camera was. Always the same picture, on every screen. No picture file
// exists anywhere. An atelier (v 1) is put together here; any other place (v 2,
// 2026-12-27) is a stage of js/hall-backdrop.js, without which it is not shown. Needs hall-core.js, hall-atelier-plan.js, hall-data.js
// (cleanLook), hall-doll.js, hall-atelier-room.js; for the cat of whoever is on
// it hall-cat-plan.js and hall-cat-body.js (without them it is left out). Used by
// js/hall-atelier-photo.js and js/hall-photo-book.js.
//
//   Hall.atelierStill.clean(scene) → a proper SCENE, or null: other people wrote it, so nothing of it is trusted
//   Hall.atelierStill.rows(cats, of) → how such a list is written in a scene: [kind, pose, x, y, z, yaw, neck, head, back], 0 for nothing there. In
//                           scene.cats of an atelier, in scene.place.cats of any other place. of(x, z): in what metres
//   Hall.atelierStill.keyOf(kind, { id, scene }) → the name a drawn photo is remembered by: a photo that loses somebody who no longer wants to be on it is another picture
//   Hall.atelierStill.studio({ THREE, renderer, stage }) → one place, one doll, a cat, one camera. stage: one of Hall.backdrop's; without it: an atelier
//       put(scene)          Promise<bool>: everything of a clean scene is in its place, textures and patchwork too; false: there is no such place.
//                           A scene of v 2 needs a stage, one of v 1 must have none
//       room(state)         Promise, the room alone · seatAt(x, z) { x, z, yaw, y, lie } or null, in the world (H.atelierPlan.seatAt) ·
//                           free(x, z, r) room to stand there · hidden(at, eye, y) something stands before the doll, or before what is y metres high ·
//                           floor(x, z) how high the ground is · stage: the one it was given, or null
//       dress(look, paint)  Promise · pose(name, spot, now) · place(spot)   spot { x, z, yaw, seat: its height or 0 } in the world
//       bring({ kind, wear }, patches) Promise<bool>: that cat can be seen now; null: none · cat(c, now) c { pose: one of CAT_POSES, x, z, yaw },
//                           in the world; 'held': in the doll's arms, or on its lap when it sits; null: it is not on the picture. It hops to a new place
//       crowd(list, live)   Promise: the other cats that happen to be there, each { kind, pose, x, y, z, yaw, wear } in the world, and nobody's name
//                           with any of them. live: while the camera goes about, one that is in the way is not drawn (inTheWay)
//       people(list) → Promise: the other people, dolls as mine: [{ look (with .paint), pose, x, z, yaw, seat }] in the world. While there are any, everybody turns their
//                           head to the camera · stand(i, { x, z, yaw, on }) one of them moves; on: false, it is not drawn
//       seen()              those of them that the camera sees now, the nearest first, NEARBY at most
//       aim({ x, y, z, tx, ty, tz })   in the world; the cats look there, too
//       screen(box)         draws the photo onto the canvas itself, into the square { x, y, side } (CSS pixels from its top
//                           left); what is round it is left as it is
//       print(target)       draws the square photo into a render target
//       picture(size)       … and onto a new <canvas>, or null when nothing came back (no context just now)
//       update(dt)          the doll between two poses → true while it moves, or the place is not drawn as finely yet as it will be
//       dispose()
//   Hall.atelierStill.wall({ THREE, renderer, cells, small }) → the pictures on the wall, all in one texture
//       set(photos) → the cell of the texture each of them has; one that was there keeps its own ·
//       tick(dt) one at a time, now and then · texture · lit[cell] 0…1 how far that picture has come out ·
//       big(photo, size) Promise<canvas|null>, before all others · rest(on) nothing is drawn meanwhile · busy · dispose()
//       A garden is not built twice for the same photo: once drawn, those of v 2 are remembered in this browser (Hall.backdrop.kept) as 'w' and
//       the photo's number. An id that is no number is somebody else's to remember (js/hall-photo-book.js).
//
// COLOURS. The targets are marked the way three.js marks a headset's (see the
// portrait in js/hall-doll.js): the very shaders of the canvas are used, and
// what lies in the texture is ready for the screen. Whoever reads it must put
// it out untouched (RAW below).
"use strict";
(function (H) {
  const { clamp } = H.util, FOV = 44, BACK = 0xfff1d6;
  const PATIENCE = 7000;            // ms: a photo is drawn without what has not come by then
  const PAUSE = 0.14;               // seconds between two small ones: the hall goes on
  const KEEP = 4;                   // seconds the small ones' studio stays after the last of them
  const KEPT = 640;                 // px of a photo that is remembered in this browser
  const WIDE = 90;                  // metres from the middle of the world: nobody is further away than that
  const PEOPLE = (H.photoPlan && H.photoPlan.PEOPLE) || 4;            // others on a photo, at most
  const NEARBY = (H.photoPlan && H.photoPlan.CATS) || 8, FAR = 26;      // so many other cats are on a photo at most; metres from which one is a dot
  const BLANK = 'vec3(0.965,0.905,0.800)';
  H.atelierStill = { FOV, clean, rows, studio, wall, keyOf };

  // ---------- what others have written ----------
  // A cat that is not right is no reason not to show the rest.
  function cleanCat(c, low, w, d) {
    const P = H.catPlan, own = (o, k) => (o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === 'string' ? o[k] : '');
    if (!P || !H.catBody || !P.kind(own(c, 'kind')) || !(H.atelierPlan.CAT_POSES || []).includes(own(c, 'pose'))) return null;
    const wear = {}; for (const place of ['neck', 'head', 'back']) { const k = P.wear(own(c.wear, place)); if (k && k.place === place) wear[place] = k.key; }
    if (c.pose === 'held') return { kind: c.kind, wear, pose: 'held' };
    const in1 = (v, most) => typeof v === 'number' && v >= low && v <= most; if (!in1(c.x, w) || !in1(c.z, d) || !(Math.abs(c.yaw) <= 7)) return null;
    return { kind: c.kind, wear, pose: c.pose, x: c.x, z: c.z, yaw: Number(c.yaw) };
  }
  // The other cats: whatever is not right with one of them, it alone is missing.
  function rows(cats, of) {
    const cm = v => Math.round(v * 100) / 100 || 0;
    return cats.map(c => { const p = of(c.x, c.z), w = c.wear || {}; return [c.kind, c.pose, cm(p.x), cm(c.y), cm(p.z), cm(H.util.turnTo(c.yaw, 0)), w.neck || 0, w.head || 0, w.back || 0]; });
  }
  function cleanCats(list, low, w, d) {
    const P = H.catPlan, B = H.catBody; if (!Array.isArray(list) || !P || !B || !B.STILLS) return [];
    const is = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    return list.slice(0, NEARBY).map(k => {
      if (!Array.isArray(k) || !B.knows(k[0]) || !B.STILLS.includes(k[1]) || !is(k[2], low, w) || !is(k[3], -1, 4) || !is(k[4], low, d) || !is(k[5], -100, 100)) return null;
      const wear = {}; ['neck', 'head', 'back'].forEach((place, i) => { const t = typeof k[6 + i] === 'string' && P.kind(k[0]) ? P.wear(k[6 + i]) : null; if (t && t.place === place) wear[place] = t.key; });
      return { kind: k[0], pose: k[1], x: k[2], y: k[3], z: k[4], yaw: H.util.turnTo(k[5], 0), wear };
    }).filter(Boolean);
  }
  // The people beside whoever has taken it: what they wear the database has put in, and it has left out who they are.
  function cleanPeople(list, low, w, d) {
    if (!Array.isArray(list)) return []; const is = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    return list.slice(0, PEOPLE).map(p => {
      if (!p || typeof p !== 'object' || !H.atelierPlan.POSES.includes(p.pose) || !is(p.x, low, w) || !is(p.z, low, d) || !is(p.yaw, -7, 7)) return null; const look = p.look && typeof p.look === 'object' ? p.look : {};
      return { look: { ...H.data.cleanLook(look), paint: cleanPaint(look.paint) }, pose: p.pose, x: p.x, z: p.z, yaw: p.yaw, seat: is(p.seat, 0, 3) ? p.seat : 0 };
    }).filter(Boolean);
  }
  function keyOf(kind, photo) { const l = photo.scene && photo.scene.people; return `${kind}${photo.id}${Array.isArray(l) && l.length ? `p${H.util.hash(JSON.stringify(l))}` : ''}`; }
  const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : null);
  // No colours yet is a cream body, and not the quilt that the look has kept from before the garden.
  function cleanPaint(p) {
    if (!p || typeof p !== 'object') return null;
    const of = num(p.of, 1, H.MAX_COLORS), { colors } = H.data.cleanLook({ colors: p.colors });
    return of === null ? null : { of: Math.round(of), colors: colors.slice(-Math.round(of)) };
  }
  function clean(scene) {
    try {
      if (!scene || typeof scene !== 'object' || ![1, 2].includes(scene.v)) return null; const two = scene.v === 2, P = H.atelierPlan;
      if (two ? !H.backdrop : !scene.room || typeof scene.room !== 'object') return null;
      const room = two ? null : P.clean(scene.room), place = two && H.backdrop.clean(scene.place) ? scene.place : null; if (two && !place) return null;          // (as it came: the stage cleans it itself, and does so only once)
      const { w, d } = two ? { w: WIDE, d: WIDE } : P.size(room.level), low = two ? -WIDE : 0, c = scene.camera || {}, camera = {};
      const x = num(scene.x, low, w), z = num(scene.z, low, d), yaw = num(scene.yaw, -7, 7); if (x === null || z === null || yaw === null || !P.POSES.includes(scene.pose)) return null;
      for (const k of ['x', 'z', 'tx', 'tz']) if ((camera[k] = num(c[k], low - 8, two ? WIDE + 10 : 20)) === null) return null;
      for (const k of ['y', 'ty']) if ((camera[k] = num(c[k], two ? -4 : 0, two ? 24 : 6)) === null) return null;
      if (Math.hypot(camera.x - camera.tx, camera.z - camera.tz) < 0.2) return null;      // straight down: no way is up
      const both = { v: scene.v, look: { ...H.data.cleanLook(scene.look), paint: cleanPaint(scene.look && scene.look.paint) }, pose: scene.pose, x, z, yaw, cat: cleanCat(scene.cat, low, w, d), cats: cleanCats(two ? scene.place.cats : scene.cats, low, w, d), people: cleanPeople(scene.people, low, w, d), camera };
      return two ? { ...both, seat: num(scene.seat, 0, 3) || 0, place } : { ...both, room: { level: room.level, wall: room.wall, floor: room.floor, things: room.things } };
    } catch (e) { console.error('atelier photo: an unreadable scene', e); return null; }
  }

  const soon = p => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, PATIENCE))]);
  const targetOf = (THREE, w, h, samples, o = {}) => {
    const t = new THREE.WebGLRenderTarget(w, h, { samples, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', ...o }); t.isXRRenderTarget = true; return t;
  };

  // The sea outside: the picture of the hall's own windows (hall/sea.webp, js/hall-window.js), which lies in the browser
  // already, a different piece of it in each window. Until it is there, or if it never comes, the room's plain colours stay.
  const here = document.currentScript && document.currentScript.src || location.origin + '/js/', SEA = new URL('../hall/sea.webp?v=1', here).href;
  const PIC = { w: 1536, h: 1208, sky: 760, x: [430, 930, 40, 1000], tall: 1060 };       // px of the file: the line of the sea, where each piece begins
  let sea = null;
  const seaPicture = () => sea || (sea = new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = SEA; }).then(i => { const c = H.util.canvas(768, 604); c.getContext('2d').drawImage(i, 0, 0, PIC.w, PIC.h, 0, 0, 768, 604); return c; }).catch(() => { sea = null; return null; }));
  const SHORE = 1.45, DEEP = 0.3 - 0.008;            // metres: the line of the sea above the floor; just before the room's own pane, a wall's thickness out
  function seaView(THREE, level, map) {
    const win = H.atelierRoom.WINDOW, { w, d, windows } = H.atelierPlan.size(level); if (!win || !windows.length) return null;
    const a = win.w * 0.62, tall = win.h * 1.12, low = win.sill - win.h * 0.05, wide = PIC.tall / tall * a * 2, top = PIC.sky - (low + tall - SHORE) / tall * PIC.tall, pos = [], uv = [], index = [];
    windows.forEach(([side, at], i) => {
      const k = pos.length / 3, x0 = PIC.x[i % PIC.x.length], u = [x0 / PIC.w, (x0 + wide) / PIC.w], v = [1 - Math.min(PIC.h, top + PIC.tall) / PIC.h, 1 - top / PIC.h];
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const off = (s * 2 - 1) * a, y = low + t * tall; if (side === 'n') pos.push(at * w - w / 2 + off, y, -d / 2 - DEEP); else pos.push(-w / 2 - DEEP, y, at * d - d / 2 - off); uv.push(u[s], v[t]); }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map }));
  }

  // ---------- a doll and a cat, wherever they are put ----------
  // scene: what they go into · floor(x, z): how high the ground is there. All in metres of the world.
  function cast({ THREE, scene, fine, floor }) {
    const doll = H.doll.create({ THREE, fine, posed: true }); scene.add(doll.root);
    let kitty = null, pet = null, said = null, hop = null, turn = 0, gone = false, moving = 0;            // the cat; where it should be; the doll's last pose; the cat on its way there; whose turn it is to come
    const clothe = (who, look, paint) => { who.setLook(paint ? { ...look, colors: paint.colors } : look); who.setPaint(paint ? { ...paint, shine: false } : null); return soon(who.ready()); }, dress = (look, paint) => clothe(doll, look, paint);
    const place = ({ x, z, yaw }) => { doll.root.position.set(x, floor(x, z), z); doll.root.rotation.y = yaw; };
    function pose(name, spot, now) {
      const { seat = 0, lie = null } = spot; said = { name, spot, low: seat > 0 || name === 'sit' }; hug(now); place(spot); doll.pose(name, { seat, lie, now }); moving = now ? 0 : 0.4; nestle(0);
    }
    async function bring(c, patches) {
      const mine = ++turn; if (!c) { cat(null, true); return false; }
      if (!kitty || kitty.kind !== c.kind) {
        await soon(H.catBody.ready(THREE, c.kind)); if (gone || mine !== turn) return false;
        if (kitty) kitty.dispose(); kitty = H.catBody.create({ THREE, kind: c.kind, posed: true }); if (!kitty.pose) { kitty.dispose(); kitty = null; return false; } kitty.root.visible = false; scene.add(kitty.root);
      }
      await soon(kitty.wear({ ...c.wear, patches })); return !gone && mine === turn;
    }
    const nestOf = () => (said && said.low ? 'lap' : 'arms');
    function hug(now) {
      const held = !!kitty && !!pet && pet.pose === 'held'; doll.cradle(held ? nestOf() : null);
      if (kitty && pet) kitty.pose(held ? (nestOf() === 'lap' ? 'lap' : 'held') : pet.pose, now);
    }
    function cat(c, now) {
      if (!kitty) return; const was = pet, at = kitty.at; pet = c; kitty.root.visible = !!c;
      const same = was && c && was.pose === c.pose, far = !was || !c ? false : c.pose === 'held' ? !same : was.pose === 'held' || Math.hypot(was.x - c.x, was.z - c.z) > 0.02;
      if (now || !was || !c) hop = null; else if (far) hop = { x: at.x, y: at.y, z: at.z, yaw: at.yaw, k: 0 };
      if (!same || now) { hug(now); if (said && (now || (was && was.pose === 'held') !== (c && c.pose === 'held'))) { doll.pose(said.name, { seat: said.spot.seat || 0, lie: said.spot.lie || null, now }); moving = now ? 0 : 0.4; } }
      if (!now && (hop || !same)) moving = Math.max(moving, 0.4); nestle(0);
    }
    // Where it is at this moment: along with the doll that holds it, or on its way.
    function nestle(dt) {
      if (!kitty || !pet) return; const at = kitty.at, to = pet.pose === 'held' ? doll.nest(nestOf()) : { x: pet.x, y: floor(pet.x, pet.z), z: pet.z, yaw: pet.yaw };
      if (hop && (hop.k += dt / 0.34) >= 1) hop = null;
      if (hop) { const k = H.util.smooth(hop.k); at.x = hop.x + (to.x - hop.x) * k; at.z = hop.z + (to.z - hop.z) * k; at.y = hop.y + (to.y - hop.y) * k + 0.14 * Math.sin(Math.PI * k); at.yaw = hop.yaw + H.util.turnTo(to.yaw, hop.yaw) * k; } else Object.assign(at, to);
      kitty.update(dt);
    }

    // ---- the other people ----
    const dolls = []; let group = [], asks = 0;            // their bodies, { doll, key: what it wears, ready }; who is there now
    const drop = b => { dolls.splice(dolls.indexOf(b), 1); scene.remove(b.doll.root); b.doll.dispose(); };
    async function people(list) {
      const mine = ++asks, left = dolls.slice(), next = list.map(p => { const key = JSON.stringify(p.look), i = left.findIndex(b => b.key === key); return { ...p, on: p.on !== false, key, body: i < 0 ? null : left.splice(i, 1)[0] }; });
      group = []; for (const b of dolls) b.doll.root.visible = false;
      for (const p of next) {
        if (p.body) continue; let b = left.shift(); if (!b) { b = { doll: H.doll.create({ THREE, fine, posed: true }) }; b.doll.root.visible = false; dolls.push(b); scene.add(b.doll.root); }
        b.key = p.key; b.ready = clothe(b.doll, p.look, p.look.paint); p.body = b;
      }
      for (const b of left) drop(b);
      await Promise.all(next.map(p => p.body.ready)); if (gone || mine !== asks) return false;
      for (const p of next) { p.body.doll.pose(p.pose, { seat: p.seat || 0, lie: p.lie || null, now: true }); put(p); } group = next; watch(); return true;
    }
    function put(p) { const r = p.body.doll.root; r.position.set(p.x, floor(p.x, p.z), p.z); r.rotation.y = p.yaw; r.visible = p.on; }
    function stand(i, at) { const p = group[i]; if (p) put(Object.assign(p, at)); }
    // Nobody's neck turns further than that; who sits with their back to it looks ahead.
    function glances() {
      const at = (who, x, z, yaw) => { if (!who.glance) return; const a = group.length ? H.util.turnTo(H.util.heading(x, z, lens.x, lens.z), yaw) : 0; who.glance(clamp(a, -0.9, 0.9) * (1 - H.util.smooth((Math.abs(a) - 1.7) / 0.7))); };
      at(doll, doll.root.position.x, doll.root.position.z, doll.root.rotation.y); for (const p of group) if (p.on) at(p.body.doll, p.x, p.z, p.yaw);
    }

    // ---- the other cats ----
    const pool = []; let there = [], calls = 0, lens = null, minding = false;            // their bodies; who is there now; where the camera is
    async function crowd(list, live = false) {
      const mine = ++calls, left = pool.slice(), next = []; there = []; minding = live; for (const b of pool) b.root.visible = false;
      if (!list.length || !H.catBody || !H.catBody.STILLS) { for (const b of pool.splice(0)) b.dispose(); return; }
      for (const c of list) {
        const i = left.findIndex(b => b.kind === c.kind); let body = i < 0 ? null : left.splice(i, 1)[0];
        if (!body) { await soon(H.catBody.ready(THREE, c.kind)); if (gone || mine !== calls) return; body = H.catBody.create({ THREE, kind: c.kind, posed: true }); body.root.visible = false; pool.push(body); scene.add(body.root); }
        next.push({ ...c, body });
      }
      await soon(Promise.all(next.map(c => c.body.wear(c.wear)))); if (gone || mine !== calls) return;
      for (const b of left) { pool.splice(pool.indexOf(b), 1); b.dispose(); }
      for (const c of next) { Object.assign(c.body.at, { x: c.x, y: c.y, z: c.z, yaw: c.yaw }); c.body.pose(c.pose, true); }
      there = next; watch();
    }
    // Whoever is awake looks into the camera when that takes no more than a turn of the head, the less the further away it is.
    const DOZES = new Set(['sleep', 'curl', 'beside', 'stretch', 'eat', 'walk', 'leap', 'belly']);
    function watch() {
      if (!lens) return; const { heading, turnTo, smooth, forward } = H.util; glances();
      for (const c of there) {
        const b = c.body, d = Math.hypot(lens.x - c.x, lens.z - c.z), off = turnTo(heading(c.x, c.z, lens.x, lens.z), c.yaw), keen = (1 - smooth((Math.abs(off) - 1.1) / 0.6)) * (1 - smooth((d - 4.5) / 2.5));
        if (DOZES.has(c.pose) || keen < 0.01) b.look(null); else { const f = forward(c.yaw + off * keen), y = c.y + 0.3; b.look(c.x + f.x * d, y + (lens.y - y) * keen, c.z + f.z * d); }
        b.root.visible = !minding || !inTheWay(c); b.update(0, 0, Math.hypot(d, lens.y - c.y));
      }
    }
    // Right before the lens, between it and the doll, or where my doll, my cat or another one is already.
    function inTheWay(c) {
      const p = doll.root.position, y = c.y + 0.16, near = (q, r) => Math.hypot(c.x - q.x, c.z - q.z) < r && Math.abs(c.y - q.y) < 0.5; if (near(p, 0.34) || (kitty && pet && pet.pose !== 'held' && near({ x: pet.x, y: floor(pet.x, pet.z), z: pet.z }, 0.36)) || group.some(k => k.on && near(k.body.doll.root.position, 0.34))) return true;
      if (Math.hypot(c.x - lens.x, y - lens.y, c.z - lens.z) < 0.85) return true;
      const dx = p.x - lens.x, dy = p.y + 0.6 - lens.y, dz = p.z - lens.z, t = clamp(((c.x - lens.x) * dx + (y - lens.y) * dy + (c.z - lens.z) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 0.88);
      if (t < 0.88 && Math.hypot(lens.x + dx * t - c.x, lens.y + dy * t - y, lens.z + dz * t - c.z) < 0.26) return true;
      return there.slice(0, there.indexOf(c)).some(o => o.body.root.visible && near(o, 0.24));
    }
    const view = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere();
    function seen(eye) {
      if (!lens) return []; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); view.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      return there.filter(c => { ball.center.set(c.x, c.y + 0.18, c.z); ball.radius = 0.24; return c.body.root.visible && view.intersectsSphere(ball); }).map(c => ({ c, d: Math.hypot(c.x - lens.x, c.y - lens.y, c.z - lens.z) }))
        .filter(k => k.d < FAR).sort((a, b) => a.d - b.d).slice(0, NEARBY).map(({ c }) => ({ kind: c.kind, pose: c.pose, x: c.x, y: c.y, z: c.z, yaw: c.yaw, wear: c.wear }));
    }

    return {
      dress, pose, place, bring, cat, crowd, people, stand, seen, settle() { doll.update(0); nestle(0); }, look(x, y, z) { lens = { x, y, z }; if (kitty) { kitty.look(x, y, z); nestle(0); } watch(); },
      update(dt) { doll.update(dt); nestle(dt); if (moving > 0) moving -= dt; return moving > 0 || !!hop; },
      dispose() { gone = true; there = []; group = []; for (const b of dolls.slice()) drop(b); for (const b of pool.splice(0)) b.dispose(); if (kitty) { scene.remove(kitty.root); kitty.dispose(); } scene.remove(doll.root); doll.dispose(); },
    };
  }

  // Where one can sit in that room: as js/hall-atelier-room.js has it, from the models themselves.
  function seatsOf(THREE, state) {
    const out = [], P = H.atelierPlan, R = H.atelierRoom;
    for (const t of state.things) {
      const i = t.wall ? null : (window.ATELIER_ITEMS || []).find(k => k.key === t.key); if (!i || !i.seats) continue;
      const m = H.atelierThings && H.atelierThings.build ? H.atelierThings.build(THREE, t.key, {}) : null, own = m && m.userData.seats, p = P.toWorld(state.level, t.x, t.z), ry = R.place ? R.place(state.level, t).ry : t.yaw * Math.PI / 2, c = Math.cos(ry), k = Math.sin(ry);
      const list = own && own.length ? own : Array.from({ length: i.seats }, (_, j) => ({ x: (j - (i.seats - 1) / 2) * Math.min(0.76, i.w / i.seats), z: Math.max(0, i.d / 2 - 0.26), yaw: Math.PI }));
      const lies = P.lies ? P.lies(i, list) : [], lie = q => q && { ...q, x: p.x + q.x * c + q.z * k, z: p.z - q.x * k + q.z * c, yaw: H.util.turnTo(q.yaw + ry, 0) };
      list.forEach((q, j) => out.push({ x: p.x + q.x * c + q.z * k, z: p.z - q.x * k + q.z * c, yaw: H.util.turnTo((q.yaw || 0) + ry, 0), y: H.SEAT_Y, lie: lie(lies[j]) }));
    }
    return out;
  }

  // What stands on the floor, as boxes in the world.
  function boxesOf(state) {
    const P = H.atelierPlan;
    return state.things.flatMap(t => {
      const i = t.wall ? null : (window.ATELIER_ITEMS || []).find(k => k.key === t.key); if (!i || i.kind !== 'floor') return [];
      const p = P.toWorld(state.level, t.x, t.z), odd = (t.yaw | 0) % 2; return [{ x: p.x, z: p.z, a: (odd ? i.d : i.w) / 2, b: (odd ? i.w : i.d) / 2, h: i.h }];
    });
  }

  // ---------- one place, one doll, one camera ----------
  function studio({ THREE, renderer, fine = false, stage = null }) {
    const scene = stage ? stage.scene : new THREE.Scene(), cam = stage ? null : new THREE.PerspectiveCamera(FOV, 1, 0.05, 60), sun = stage ? null : H.addLight(THREE, scene);
    const floor = (x, z) => (stage ? stage.floor(x, z) : 0), who = cast({ THREE, scene, fine, floor }), { dress, pose, place, bring, cat, crowd, people, stand } = who; if (!stage) scene.background = new THREE.Color(BACK);
    let still = null, view = null, water = null, key = '', seats = [], boxes = [], gone = false;

    function room(state) {
      const k = JSON.stringify([state.level, state.wall, state.floor, state.things]);
      if (k !== key || !still) {
        if (still) { scene.remove(still.root); still.dispose(); still = null; if (view) { scene.remove(view); view.geometry.dispose(); view.material.dispose(); view = null; } }
        key = k; still = H.atelierRoom.still(THREE, state); scene.add(still.root); seats = still.seats || seatsOf(THREE, state); boxes = boxesOf(state);
      }
      const at = still;
      return soon(Promise.all([still.ready, seaPicture()]).then(([, c]) => {
        if (gone || still !== at || view || !c) return;
        if (!water) { water = new THREE.CanvasTexture(c); water.colorSpace = THREE.SRGBColorSpace; water.anisotropy = 4; }
        view = seaView(THREE, state.level, water); if (view) scene.add(view);
      }));
    }
    function aim(c) {
      const eye = stage ? stage.camera : cam; eye.position.set(c.x, c.y, c.z); eye.lookAt(c.tx, c.ty, c.tz); who.look(c.x, c.y, c.z); if (stage) return;
      // The sun turns with the camera, as in the hall.
      const far = Math.hypot(c.tx - c.x, c.tz - c.z) || 1, f = { x: (c.tx - c.x) / far, z: (c.tz - c.z) / far }, s = H.LIGHT.sunAt; sun.position.set(-f.z * s[0] - f.x * s[2], s[1], f.x * s[0] - f.z * s[2]);
      if (still && still.open) still.open(cam.position);      // walls the camera is behind are left out
    }
    // On which seat, if any: the nearest one, right under it.
    function seatAt(x, z) {
      if (stage) return stage.seatAt(x, z); return H.atelierPlan.seatAt ? H.atelierPlan.seatAt(seats, x, z) : null;
    }
    // Whether a doll has room to stand there; whether something stands between it and a camera there.
    const free = (x, z, r = 0.26) => (stage ? stage.free(x, z, r) : !boxes.some(k => Math.abs(k.x - x) < k.a + r && Math.abs(k.z - z) < k.b + r));
    function hidden(at, eye, y = 0.35) {
      return stage ? stage.hidden(at, eye, y) : boxes.some(k => {
        let t0 = 0.12, t1 = 1; for (const [o, v, r] of [[at.x - k.x, eye.x - at.x, k.a + 0.12], [at.z - k.z, eye.z - at.z, k.b + 0.12]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(o) > r) return false; continue; } const m = (-r - o) / v, n = (r - o) / v; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); }
        return t0 <= t1 && y + (eye.y - y) * t0 < k.h;
      });
    }
    const bedAt = (pose, p) => { const q = pose === 'sit' && p.seat ? seatAt(p.x, p.z) : null; return q ? q.lie || null : null; };
    async function put(s) {
      const two = s.v === 2, P = H.atelierPlan, w = two ? (x, z) => ({ x, z }) : (x, z) => P.toWorld(s.room.level, x, z), at = w(s.x, s.z), from = w(s.camera.x, s.camera.z), to = w(s.camera.tx, s.camera.tz), eye = { x: from.x, y: s.camera.y, z: from.z, tx: to.x, ty: s.camera.ty, tz: to.z };
      const folk = () => (s.people || []).map(k => { const p = { ...k, ...w(k.x, k.z) }; return { ...p, lie: bedAt(p.pose, p) }; });
      // (What the camera will see is made ready first: so it is there before the place.)
      if (two) aim(eye);
      const c = s.cat, built = two ? (stage.put ? stage.put(s.place) : true) : room(s.room), dressed = dress(s.look, s.look.paint), come = bring(c, s.look.patches), others = Promise.all([crowd((s.cats || []).map(k => ({ ...k, ...w(k.x, k.z) }))), people(folk())]), seat = two || s.pose === 'stand' ? null : seatAt(at.x, at.z), spot = { x: at.x, z: at.z, yaw: s.yaw, seat: two ? s.seat : seat ? seat.y || H.SEAT_Y : 0, lie: seat ? seat.lie : null };
      if (!two) { pose(s.pose, spot, true); aim(eye); }
      const stands = await built; await dressed; const there = await come; await others; if (gone) return false; if (two && !stands) return false;
      // (Out there it is known only now what stands where.)
      if (two) { spot.lie = bedAt(s.pose, spot); const l = folk(); if (l.some(p => p.lie) && !await people(l)) return false; pose(s.pose, spot, true); aim(eye); }
      if (c && there) cat(c.pose === 'held' ? { pose: 'held' } : { pose: c.pose, yaw: c.yaw, ...w(c.x, c.z) }, true); else if (c) cat(null, true);
      who.settle(); who.look(eye.x, eye.y, eye.z); return true;
    }
    function draw(target) {
      if (stage) { stage.draw(target); return; } const before = renderer.getRenderTarget(), auto = renderer.autoClear;
      try { renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(scene, cam); } finally { renderer.setRenderTarget(before); renderer.autoClear = auto; }
    }
    function screen({ x, y, side }) {
      if (stage) { stage.draw(null, { x, y, side }); return; } const h = renderer.domElement.clientHeight || 1, view = renderer.getViewport(new THREE.Vector4()), part = renderer.getScissor(new THREE.Vector4()), test = renderer.getScissorTest();
      try { renderer.setViewport(x, h - y - side, side, side); renderer.setScissor(x, h - y - side, side, side); renderer.setScissorTest(true); draw(null); } finally { renderer.setViewport(view); renderer.setScissor(part); renderer.setScissorTest(test); }
    }
    const print = draw;
    function picture(size) {
      const target = targetOf(THREE, size, size, 4), px = new Uint8Array(size * size * 4);
      try { print(target); renderer.readRenderTargetPixels(target, 0, 0, size, size, px); } finally { target.dispose(); }
      if (px[3] !== 255) return null;                // the background is opaque: nothing came back
      const c = H.util.canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), row = size * 4;
      for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);      // WebGL counts rows from the bottom
      g.putImageData(im, 0, 0); return c;
    }
    return {
      room, dress, pose, place, bring, cat, crowd, people, stand, seen: () => who.seen(stage ? stage.camera : cam), aim, put, screen, print, picture, seatAt, free, hidden, floor, stage, get open() { return stage ? !!stage.open : !!(still && still.open); },
      update(dt) { const moves = who.update(dt), finer = !!stage && !!stage.update && stage.update(dt); return moves || finer; },
      dispose() { if (gone) return; gone = true; who.dispose(); if (still) still.dispose(); if (view) { view.geometry.dispose(); view.material.dispose(); } if (water) water.dispose(); if (stage) stage.dispose(); },
    };
  }

  // ---------- the pictures on the wall ----------
  const RAW = { vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }' };

  function wall({ THREE, renderer, cells = 12, small = 256 }) {
    const COLS = 4, ROWS = Math.ceil(cells / COLS), lit = new Array(cells).fill(0), cache = new Map();
    // The atlas keeps smaller copies of itself: seen from across the room a photo is a few dozen pixels wide.
    const atlas = targetOf(THREE, COLS * small, ROWS * small, 0, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cell = targetOf(THREE, small, small, 4), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...RAW, uniforms: { map: { value: cell.texture } }, depthTest: false, depthWrite: false }));
    const flat = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);
    let photos = new Array(cells).fill(null), done = photos.map(() => 0), wants = [], job = null, sets = {}, sheet = null, idle = 0, wait = 0, resting = false, gone = false;

    // Its context has come back empty: once more, all of them.
    const again = () => { done.fill(0); lit.fill(0); };
    renderer.domElement.addEventListener('webglcontextrestored', again);

    // done[cell]: 0 to be drawn, 1 there, -1 cannot be (stays an empty one)
    let order = [];
    function set(list) {
      const next = list.slice(0, cells), at = next.map(p => photos.findIndex(o => o && o.id === p.id && keyOf('', o) === keyOf('', p)));
      for (let i = 0; i < cells; i++) if (!at.includes(i)) { photos[i] = null; done[i] = 0; lit[i] = 0; }
      next.forEach((p, n) => { if (at[n] < 0) at[n] = photos.findIndex((o, i) => !o && !at.includes(i)); photos[at[n]] = p; });
      order = at; return at;
    }
    function copy(i) {
      const before = renderer.getRenderTarget(), auto = renderer.autoClear;
      atlas.viewport.set((i % COLS) * small, Math.floor(i / COLS) * small, small, small);
      try { renderer.autoClear = false; renderer.setRenderTarget(atlas); renderer.render(flat, eye); } finally { renderer.setRenderTarget(before); renderer.autoClear = auto; }
    }
    const lost = () => renderer.getContext().isContextLost();
    // One photo from its scene to `use`, which draws it; in steps, so that no frame has to do everything. An atelier's, or a stage's own.
    async function make(photo, scene, use) {
      const s = sets[scene.v] || (sets[scene.v] = studio({ THREE, renderer, stage: scene.v === 2 ? H.backdrop.create({ THREE, renderer }) : null }));
      const stands = await s.put(scene); await new Promise(r => { job.step = r; }); if (gone || sets[scene.v] !== s || !stands) return false;
      return use(s);
    }
    // Those from anywhere else: as a picture, out of this browser if it has been drawn before.
    async function far(photo, scene, size) {
      const id = typeof photo.id === 'number' && size === KEPT ? keyOf('w', photo) : null, was = id ? await H.backdrop.kept(id) : null; if (was || gone) return was;
      const c = await make(photo, scene, s => s.picture(size)); if (c && id) H.backdrop.keep(id, c); return c || null;
    }
    // Such a picture into its cell of the texture.
    function paste(c, i) {
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace;
      if (!sheet) { sheet = new THREE.Mesh(quad.geometry, new THREE.ShaderMaterial({ ...RAW, uniforms: { map: { value: null } }, depthTest: false, depthWrite: false })); sheet.frustumCulled = false; }
      sheet.material.uniforms.map.value = map; flat.remove(quad); flat.add(sheet); try { copy(i); } finally { flat.remove(sheet); flat.add(quad); sheet.material.uniforms.map.value = null; map.dispose(); }
    }
    const strike = () => { for (const k of Object.keys(sets)) { sets[k].dispose(); delete sets[k]; } };
    async function run(what) {
      job = what; let r = false;
      try { const scene = clean(what.photo.scene); if (scene) r = scene.v === 2 ? await what.far(await far(what.photo, scene, what.size || KEPT)) : await make(what.photo, scene, what.use); } catch (e) { console.error('atelier photo error:', e); }
      job = null; wait = PAUSE; idle = 0; what.end(r);
    }
    function tick(dt) {
      for (let i = 0; i < cells; i++) if (done[i] === 1 && lit[i] < 1) lit[i] = Math.min(1, lit[i] + dt / 1.6);
      if (gone || lost()) return;
      if (job) { if (job.step) { const go = job.step; job.step = null; go(); } return; }
      if (wants.length) { run(wants.shift()); return; }
      if ((wait -= dt) > 0) return;
      const i = resting ? undefined : order.find(k => done[k] === 0);
      if (i === undefined) { if ((idle += dt) > KEEP) strike(); return; }
      const photo = photos[i];
      run({ photo, use(s) { if (photos[i] !== photo) return null; s.print(cell); copy(i); return true; }, far(c) { if (gone || photos[i] !== photo) return null; if (c) paste(c, i); return !!c; }, end(ok) { if (photos[i] === photo && ok !== null) done[i] = ok && !lost() ? 1 : lost() ? 0 : -1; } });
    }
    function big(photo, size) {
      const k = `${keyOf('', photo)}.${size}`; if (cache.has(k)) { const c = cache.get(k); cache.delete(k); cache.set(k, c); return Promise.resolve(c); }
      return new Promise(r => {
        wants.push({ photo, size, use: s => s.picture(size), far: c => c, end(c) { if (c) { cache.set(k, c); if (cache.size > 5) cache.delete(cache.keys().next().value); } r(c || null); } });
      });
    }
    // Only the newest wish counts when somebody leafs quickly.
    const forget = () => { for (const w of wants.splice(0)) w.end(null); };
    return {
      set, tick, big, forget, lit, texture: atlas.texture, COLS, ROWS, rest(on) { resting = on; }, get busy() { return !!job || wants.length > 0; }, get left() { return order.filter(k => done[k] === 0).length; },
      dispose() {
        if (gone) return; gone = true; renderer.domElement.removeEventListener('webglcontextrestored', again); forget(); if (job && job.step) job.step();
        strike(); atlas.dispose(); cell.dispose(); quad.geometry.dispose(); quad.material.dispose(); if (sheet) sheet.material.dispose(); cache.clear();
      },
    };
  }
  H.atelierStill.BLANK = BLANK;
})(window.Hall);
