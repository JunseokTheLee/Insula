// Hall.world — the room itself: walls, floor, light, frames, doors and
// benches, plus the camera, the walking input and collisions (2026-12-24).
// Needs hall-core.js, common.js. No other hall file is called from here.
//
// Hall.world.create({ THREE, canvas, stage, stick, settings, reduced }) -> world
//   stage   the element whose pointer events belong to the hall (the canvas's parent)
//   stick   { base, knob }: the joystick's two elements in the HUD
//
//   world.scene, world.camera, world.renderer
//   await world.openRoom(room, { rooms, from, at })
//        takes the old room down and builds `room` (its shape: hall-data.js).
//        rooms: every room, for the doors and their name plates. from: id of
//        the room the visitor came out of (spawn at that door). at: id of an
//        artwork to start in front of. Resolves as soon as the room can be
//        shown; pictures may still be fading in. May be called again before
//        it has finished (the visitor went elsewhere): the last call wins.
//   world.room      the room that stands (null before the first)
//   world.spawn     { x, z, yaw }
//   world.arts      [{ work, x, y, z, yaw, w, h, stand: { x, z, yaw } }] in hanging order;
//                   (x, y, z) = the picture's centre, yaw = heading of somebody LOOKING AT it
//   world.seats     [{ id, x, z, yaw, y }]; id: a short string, the same for everybody in the room
//   world.doors     [{ id, x, z, yaw, title }]; id = the room behind it, yaw = heading walking through
//   world.catHome   { x, z, yaw } a quiet corner; world.catWalk [{ x, z }, …] 6+ free floor points
//   world.artAt(x, z)            the art somebody standing there is looking at, or null
//   world.flowerSpot(art, i)     { x, z, yaw, s } place, turn and size of the i-th flower under an artwork
//   world.settle(x, z, r)        { x, z } the nearest free place for a body of radius r
//   world.route(ax, az, bx, bz)  [{ x, z }, …] a walkable path ending at b (or as near as it gets)
//   world.pick(clientX, clientY) { kind: 'art', art } | { kind: 'seat', seat } | { kind: 'door', door }
//                                | { kind: 'floor', x, z } | null
//   world.onTap = (hit, event) => {}   a tap or click on the scene that was not a drag
//   world.walk()                 { x, z, run } the direction being steered, in world space, length 0..1
//   world.follow({ x, z, yaw, moving, seated }, dt)   keeps the camera on my doll; dragging turns the
//                                camera all the way round it
//   world.turnTo(yaw)            glides the camera round until it looks along yaw
//   world.closeUp(target|null)   target { x, z, yaw }: in front of the doll's face, for the wardrobe.
//                                The wardrobe's sheet covers the lower 52 % of an upright screen, or
//                                the right 400 px of a wide one: the doll stands in the middle of what
//                                is left, whole, and dragging turns the camera round it a little
//   world.enabled = true|false   false: ignore input (a panel is open)
//   world.picture(work)          the loaded <img>/ImageBitmap of a work, or null (for picking colours)
//   world.busy                   true while the room still moves by itself (camera glide, picture fading in)
//   world.update(dt), world.render(), world.resize(), world.dispose()
//
// THIS IS THE SKELETON'S STAND-IN: a plain box with frames, enough for the
// other files to be tried out. The real room replaces it.
"use strict";
(function (H) {
  const { clamp, turnTo, ease, forward } = H.util;
  const ART_W = 2.6, ART_H = 2.0, ART_Y = 1.95, ROOM_H = 5, STEP = 4;

  H.world = { create };

  function create({ THREE, canvas, stage, stick, settings }) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80);
    scene.background = new THREE.Color(H.LIGHT.background);
    H.addLight(THREE, scene);
    const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
    const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitAt = new THREE.Vector3();
    let group = null, W = 12, D = 12, blocks = [], targets = [], pictures = new Map();
    const cam = { yaw: 0, pitch: 0.2, dist: 4.5, goal: null, close: null };
    const keys = new Set(), stickAt = { id: null, x: 0, y: 0 };
    let drag = null;

    const world = {
      scene, camera, renderer, room: null, spawn: { x: 0, z: 0, yaw: 0 }, arts: [], seats: [], doors: [],
      catHome: { x: 0, z: 0, yaw: 0 }, catWalk: [], enabled: true, onTap: null,
      get busy() { return cam.goal != null || !!drag; },
      openRoom, artAt, flowerSpot, settle, route, pick, walk, follow, closeUp, render, resize, dispose,
      turnTo(yaw) { cam.goal = yaw; }, update() {},
      picture(work) { return pictures.get(work.id) || null; },
    };

    async function openRoom(room, { rooms = [], from = null, at = null } = {}) {
      if (group) H.dispose(group);
      group = new THREE.Group(); scene.add(group); targets = []; blocks = []; pictures = new Map();
      const doorsTo = room.kind === 'main' ? rooms.filter(r => r.id !== room.id) : rooms.filter(r => r.kind === 'main').slice(0, 1);
      const slots = room.works.length + doorsTo.length;
      const across = Math.max(3, Math.ceil(slots / 4)); W = D = across * STEP + 2;
      const s = H.sculpt(THREE);
      s.box(0, -0.05, 0, W, 0.1, D, 0xe0b27a);
      for (const k of [-1, 1]) { s.box(k * W / 2, ROOM_H / 2, 0, 0.2, ROOM_H, D, 0xfff2db); s.box(0, ROOM_H / 2, k * D / 2, W, ROOM_H, 0.2, 0xfff2db); }
      group.add(s.mesh());
      world.room = room; world.arts = []; world.doors = [];
      const place = i => {   // the i-th place round the walls: far, right, near, left
        const side = Math.floor(i / across) % 4, k = (i % across) - (across - 1) / 2;
        const yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], f = forward(yaw), r = { x: -f.z, z: f.x };
        const half = side % 2 ? W / 2 : D / 2;
        return { x: f.x * (half - 0.12) + r.x * k * STEP, z: f.z * (half - 0.12) + r.z * k * STEP, yaw, f };
      };
      [...room.works.map(work => ({ work })), ...doorsTo.map(door => ({ door }))].forEach((it, i) => {
        const p = place(i);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: it.work ? 0xd9c7a8 : 0x9b6a3c }));
        mesh.rotation.y = p.yaw; group.add(mesh);
        if (it.work) {
          const art = { work: it.work, x: p.x, y: ART_Y, z: p.z, yaw: p.yaw, w: ART_W, h: ART_H, stand: { x: p.x - p.f.x * 2, z: p.z - p.f.z * 2, yaw: p.yaw } };
          mesh.position.set(p.x, ART_Y, p.z); mesh.scale.set(ART_W, ART_H, 1);
          mesh.userData = { kind: 'art', art }; world.arts.push(art); targets.push(mesh);
          loader.load(it.work.thumb, t => {
            t.colorSpace = THREE.SRGBColorSpace; const a = t.image.width / t.image.height;
            art.w = Math.min(ART_W, ART_H * a); art.h = art.w / a; mesh.scale.set(art.w, art.h, 1);
            mesh.material.map = t; mesh.material.color.set(0xffffff); mesh.material.needsUpdate = true; pictures.set(it.work.id, t.image);
          });
        } else {
          const door = { id: it.door.id, x: p.x, z: p.z, yaw: p.yaw, title: it.door.title };
          mesh.position.set(p.x, 1.3, p.z); mesh.scale.set(1.6, 2.6, 1);
          mesh.userData = { kind: 'door', door }; world.doors.push(door); targets.push(mesh);
        }
      });
      world.seats = [];
      for (const [b, z] of [[0, -1.2], [1, 1.2]]) {
        const q = H.sculpt(THREE); q.box(0, H.SEAT_Y - 0.04, 0, 1.7, 0.08, 0.5, 0xbe7543); q.box(-0.7, 0.18, 0, 0.08, 0.36, 0.4, 0x986038); q.box(0.7, 0.18, 0, 0.08, 0.36, 0.4, 0x986038);
        const mesh = q.mesh(), yaw = b ? Math.PI : 0; mesh.position.z = z; group.add(mesh); blocks.push({ x: 0, z, w: 1.7, d: 0.5 });
        for (const k of [-0.42, 0.42]) {
          const seat = { id: `b${b}${k < 0 ? 'l' : 'r'}`, x: k, z, yaw, y: H.SEAT_Y }; world.seats.push(seat);
        }
        mesh.userData = { kind: 'seat', seats: world.seats.slice(-2) }; targets.push(mesh);
      }
      world.catHome = { x: W / 2 - 1, z: D / 2 - 1, yaw: Math.PI * 0.75 };
      world.catWalk = [[-1, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([x, z]) => ({ x: x * (W / 2 - 1.4), z: z * (D / 2 - 1.4) }));
      const back = world.doors.find(d => d.id === from), start = world.arts.find(a => String(a.work.id) === String(at));
      if (start) world.spawn = { ...start.stand };
      else if (back) { const f = forward(back.yaw); world.spawn = { x: back.x - f.x * 1.6, z: back.z - f.z * 1.6, yaw: back.yaw + Math.PI }; }
      else world.spawn = { x: 0, z: D / 2 - 2, yaw: 0 };
      cam.yaw = world.spawn.yaw; cam.goal = null;
    }
    function artAt(x, z) {
      let best = null, near = 3.2;
      for (const a of world.arts) {
        const d = Math.hypot(x - a.x, z - a.z), f = forward(a.yaw);
        const side = Math.abs((x - a.x) * -f.z + (z - a.z) * f.x);
        if (d < near && side < a.w / 2 + 0.3) { near = d; best = a; }
      }
      return best;
    }
    function flowerSpot(art, i) {
      const f = forward(art.yaw), r = H.util.rng(H.util.hash(art.work.id) + i * 7919), k = (r() - 0.5) * art.w, out = 0.35 + r() * 0.35;
      return { x: art.x - f.x * out - f.z * k, z: art.z - f.z * out + f.x * k, yaw: r() * 6.28, s: 0.85 + r() * 0.3 };
    }
    function settle(x, z, r = H.BODY_R) {
      x = clamp(x, -W / 2 + r + 0.15, W / 2 - r - 0.15); z = clamp(z, -D / 2 + r + 0.15, D / 2 - r - 0.15);
      for (const b of blocks) {
        const dx = x - b.x, dz = z - b.z, px = b.w / 2 + r - Math.abs(dx), pz = b.d / 2 + r - Math.abs(dz);
        if (px > 0 && pz > 0) { if (px < pz) x += dx < 0 ? -px : px; else z += dz < 0 ? -pz : pz; }
      }
      return { x, z };
    }
    function route(ax, az, bx, bz) { return [settle(bx, bz, H.BODY_R)]; }
    function pick(cx, cy) {
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera({ x: (cx - b.left) / b.width * 2 - 1, y: 1 - (cy - b.top) / b.height * 2 }, camera);
      const h = ray.intersectObjects(targets, false)[0];
      if (h) {
        const u = h.object.userData;
        if (u.kind === 'seat') return { kind: 'seat', seat: u.seats.reduce((a, s) => Math.hypot(s.x - h.point.x, s.z - h.point.z) < Math.hypot(a.x - h.point.x, a.z - h.point.z) ? s : a) };
        return u;
      }
      return ray.ray.intersectPlane(ground, hitAt) ? { kind: 'floor', x: hitAt.x, z: hitAt.z } : null;
    }
    function walk() {
      if (!world.enabled) return { x: 0, z: 0, run: false };
      const on = (...k) => (k.some(c => keys.has(c)) ? 1 : 0);
      const side = on('KeyD') - on('KeyA') + stickAt.x, ahead = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - stickAt.y;
      const len = Math.max(1, Math.hypot(side, ahead)), f = forward(cam.yaw);
      return { x: (f.x * ahead - f.z * side) / len, z: (f.z * ahead + f.x * side) / len, run: on('ShiftLeft', 'ShiftRight') > 0 || Math.hypot(stickAt.x, stickAt.y) > 0.95 };
    }
    function follow(me, dt) {
      const turn = (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0) - (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0);
      if (turn && world.enabled) { cam.yaw += turn * 1.9 * dt; cam.goal = null; }
      if (cam.goal != null) { const d = turnTo(cam.goal, cam.yaw); cam.yaw = cam.goal - ease(d, 0, 0.6, dt); if (Math.abs(d) < 0.01) cam.goal = null; }
      const near = cam.close, yaw = near ? near.yaw + Math.PI : cam.yaw, dist = near ? 2.1 : cam.dist, pitch = near ? 0.05 : cam.pitch, f = forward(yaw);
      camera.position.set(me.x - f.x * dist * Math.cos(pitch), 1.15 + dist * Math.sin(pitch), me.z - f.z * dist * Math.cos(pitch));
      camera.position.x = clamp(camera.position.x, -W / 2 + 0.3, W / 2 - 0.3); camera.position.z = clamp(camera.position.z, -D / 2 + 0.3, D / 2 - 0.3);
      camera.lookAt(me.x, near ? 0.75 : 1.25, me.z);
    }
    function closeUp(target) { cam.close = target; }
    function render() { renderer.render(scene, camera); }
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = camera.aspect < 1 ? 62 : 52; camera.updateProjectionMatrix();
    }

    // ---- input ----
    const onKey = e => {
      if (!world.enabled || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    };
    const offKey = e => keys.delete(e.code), clear = () => { keys.clear(); stickOff(); };
    addEventListener('keydown', onKey); addEventListener('keyup', offKey); addEventListener('blur', clear); addEventListener('resize', resize);
    const down = e => { if (world.enabled && !drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } } };
    const move = e => {
      if (!drag || drag.id !== e.pointerId) return;
      cam.yaw += (e.clientX - drag.x) * 0.005; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.003, -0.02, 0.9); cam.goal = null; drag.x = e.clientX; drag.y = e.clientY;
    };
    const up = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = e.type === 'pointerup' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8; drag = null;
      if (tap && world.onTap) world.onTap(pick(e.clientX, e.clientY), e);
    };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.001), 2.4, 8); }, { passive: false });
    const stickMove = e => {
      if (stickAt.id !== e.pointerId) return;
      const b = stick.base.getBoundingClientRect(), R = b.width / 2, x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R, d = Math.max(1, Math.hypot(x, y));
      stickAt.x = x / d; stickAt.y = y / d; stick.knob.style.transform = `translate(${stickAt.x * R * 0.6}px,${stickAt.y * R * 0.6}px)`;
    };
    function stickOff() { stickAt.id = null; stickAt.x = stickAt.y = 0; stick.knob.style.transform = ''; }
    stick.base.addEventListener('pointerdown', e => { stickAt.id = e.pointerId; try { stick.base.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } stickMove(e); });
    stick.base.addEventListener('pointermove', stickMove);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.base.addEventListener(t, stickOff);
    function dispose() { removeEventListener('keydown', onKey); removeEventListener('keyup', offKey); removeEventListener('blur', clear); removeEventListener('resize', resize); if (group) H.dispose(group); renderer.dispose(); }

    resize();
    return world;
  }
})(window.Hall);
