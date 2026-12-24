// Hall.treats — what a snack does once it is eaten up (2026-12-24): for a
// minute, bubbles rise round whoever had a drink, a cookie puts a spring in
// the step, and a sweet leaves stars and hearts on the floor behind. Needs
// hall-core.js and hall-catalog.js; used by hall-actors.js.
//
// It is only there to be looked at: nobody gets faster, gains points or
// changes face. The body's colours are left alone too — they stand for the
// artworks somebody has seen, never for what they have eaten.
//
//   const treats = Hall.treats.create({ THREE, alone, together });     scene.add(treats.root)
//       alone, together: seconds it lasts after eating by oneself, and with somebody (0 = never)
//   treats.start(id, key, other) => kind | null     somebody has finished snack `key`; other: the snack
//       of the one they ate with, or null. kind: 'bubbles' | 'steam' | 'bounce' | 'prints'
//   treats.bouncing(id)          whether that one's steps have a spring in them now
//   treats.stop(id)              they have left the room · treats.clear()  everybody but `keep` has
//   treats.update(dt, people, camera)
//       people: [{ id, x, z, yaw, up, walking }] — up: how high a bench lifts them
//
// Nothing here is sent. Everybody sees who eats what as it is (js/hall-net.js),
// so every screen works out the end of a meal, and what follows, by itself.
//
// COST. One instanced mesh per shape, drawn only while there is one of it:
// four draw calls at most, however many people have eaten. Things grow and
// shrink instead of fading, so none of them needs a material of its own.
"use strict";
(function (H) {
  const { TAU, clamp, smooth } = H.util;
  const MOST = 80;             // of one shape at once
  const STEP = 0.36;           // metres between two prints
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Two colours of every snack, the main one first. A NEW SNACK needs a line
  // here; without one it is honey and cream.
  const COLORS = {
    juice_orange: ['#ff9d3c', '#ffd27a'], milk_banana: ['#ffd84f', '#ffefa8'], milk_strawberry: ['#ff92ab', '#ffc9d3'],
    cocoa: ['#c08a62', '#efd3b8'], soda: ['#f2d92e', '#a9e07a'], barley_tea: ['#d79a4c', '#f3d6a6'],
    cookie: ['#c98a4b', '#8a5a3a'], chips: ['#ffc83d', '#ffe28a'], popcorn: ['#ffe08a', '#ff8a7a'], pretzel: ['#c47a3c', '#f0c08a'],
    donut: ['#ff9cb8', '#e0a566'], bungeoppang: ['#d9954a', '#a65a45'], tangerine: ['#ff9a2e', '#8fc96a'],
    macaron: ['#b9a2ec', '#ffb3c7'], lollipop: ['#ff7f93', '#7fcdf0'], candy: ['#6fc7e8', '#ff9fb4'], cotton_candy: ['#ffa9cf', '#a9d8ff'],
    jelly: ['#7fd08a', '#ff8f8f'], chocolate: ['#a9714c', '#ffc2a8'], ice_cream: ['#ffb7c4', '#a8e0cf'],
  };
  const PLAIN = ['#ffc861', '#fff0cc'], WARM = ['cocoa', 'barley_tea'], PINK = '#ff8fa3';
  const KIND = { drink: 'bubbles', bite: 'bounce', sweet: 'prints' };

  H.treats = { create };

  // ---------- the shapes, each 1 across ----------
  // A ring of colour with a glint in it; and a puff, a little round cloud. Both
  // are drawn in greys and white: the instance gives the colour. The room is
  // cream, so both need an edge that is darker than what is behind them.
  function picture(THREE, kind) {
    const N = 96, c = H.util.canvas(N, N), g = c.getContext('2d'), m = N / 2;
    if (kind === 'bubble') {
      const inside = g.createRadialGradient(m, m, m * 0.35, m, m, m * 0.9);
      inside.addColorStop(0, 'rgba(255,255,255,.42)'); inside.addColorStop(0.62, 'rgba(255,255,255,.62)'); inside.addColorStop(1, 'rgba(255,255,255,.98)');
      g.fillStyle = inside; g.beginPath(); g.arc(m, m, m * 0.86, 0, TAU); g.fill();
      g.strokeStyle = 'rgb(222,214,208)'; g.lineWidth = 5; g.beginPath(); g.arc(m, m, m * 0.86, 0, TAU); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(m, m, m * 0.58, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    } else {
      const lobes = grow => { g.beginPath(); for (const [x, y, r] of [[0.30, 0.58, 0.19], [0.50, 0.40, 0.23], [0.71, 0.56, 0.19], [0.50, 0.63, 0.20]]) { g.moveTo(x * N + r * N + grow, y * N); g.arc(x * N, y * N, r * N + grow, 0, TAU); } g.fill(); };
      g.fillStyle = 'rgba(226,200,172,.95)'; lobes(3.5); g.fillStyle = '#fff'; lobes(0);
    }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
  }
  // Five plump points; and a heart, its tip towards -y.
  function star(THREE) {
    const s = new THREE.Shape(), at = i => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.27 : 0.5; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    s.moveTo(...mid(at(9), at(0))); for (let i = 0; i < 10; i++) s.quadraticCurveTo(...at(i), ...mid(at(i), at(i + 1)));
    return new THREE.ShapeGeometry(s, 4);
  }
  function heart(THREE) {
    const s = new THREE.Shape(); s.moveTo(0, -0.46);
    s.bezierCurveTo(-0.16, -0.28, -0.5, -0.10, -0.5, 0.18); s.bezierCurveTo(-0.5, 0.48, -0.12, 0.52, 0, 0.24);
    s.bezierCurveTo(0.12, 0.52, 0.5, 0.48, 0.5, 0.18); s.bezierCurveTo(0.5, -0.10, 0.16, -0.28, 0, -0.46);
    return new THREE.ShapeGeometry(s, 6);
  }

  function create({ THREE, alone = 60, together = 120 }) {
    const root = new THREE.Group(), meshes = {}, bits = { bubble: [], puff: [], star: [], heart: [] }, on = new Map();
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), T = new THREE.Quaternion(), K = new THREE.Color();
    const Z = new THREE.Vector3(0, 0, 1), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), UP = new THREE.Vector3(0, 1, 0);
    const between = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];

    function meshOf(shape) {
      if (meshes[shape]) return meshes[shape];
      const flat = shape === 'star' || shape === 'heart', geo = shape === 'star' ? star(THREE) : shape === 'heart' ? heart(THREE) : new THREE.PlaneGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial(flat ? { side: THREE.DoubleSide } : { map: picture(THREE, shape), transparent: true, depthWrite: false });
      const m = meshes[shape] = new THREE.InstancedMesh(geo, mat, MOST); m.frustumCulled = false; m.renderOrder = flat ? 0 : 5; m.count = 0; m.setColorAt(0, K.set(0xffffff)); root.add(m);
      return m;
    }
    // vx, vy, vz: metres a second; spin: how it lies or turns; floor: a print
    function add(shape, b) { const l = bits[shape]; if (l.length >= MOST) l.shift(); l.push({ t: 0, vx: 0, vy: 0, vz: 0, sway: 0, spin: 0, w: Math.random() * TAU, floor: false, ...b }); }

    function start(id, key, other = null) {
      const item = window.hallItem(key), seconds = other ? together : alone; if (!item || !KIND[item.type] || !(seconds > 0)) return null;
      const kind = WARM.includes(key) ? 'steam' : KIND[item.type], own = COLORS[key] || PLAIN;
      const e = { kind, left: seconds, pair: !!other, colors: other && other !== key ? [...own, ...(COLORS[other] || PLAIN)] : own, wait: 0, love: 0.4, walked: 0, foot: 1, x: null, z: null, hello: true };
      on.set(id, e); return kind;
    }
    function stop(id) { on.delete(id); }
    function clear(keep) { for (const id of [...on.keys()]) if (id !== keep) on.delete(id); for (const s in bits) bits[s].length = 0; draw(null); }

    // One moment of somebody's treat: what comes into the air, or onto the floor.
    function live(e, p, dt) {
      const moved = e.x == null ? 0 : Math.hypot(p.x - e.x, p.z - e.z); e.x = p.x; e.z = p.z;
      const rate = (e.pair ? 1.6 : 1) * (CALM ? 0.5 : 1), round = (r, a = Math.random() * TAU) => ({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
      // Right after the last bite, a small burst.
      if (e.hello) {
        e.hello = false;
        for (let i = 0; i < (e.pair ? 12 : 8); i++) { const a = i / (e.pair ? 12 : 8) * TAU; add(i % 2 ? 'star' : 'heart', { ...round(0.42, a), y: p.up + 0.75, vx: Math.cos(a) * 0.45, vz: Math.sin(a) * 0.45, vy: 0.55, life: 1.3, size: between(0.10, 0.15), color: any(e.colors), spin: a }); }
      }
      e.wait -= dt * rate;
      if (e.kind === 'bubbles') {
        while (e.wait <= 0) { e.wait += between(0.14, 0.26); add('bubble', { ...round(between(0.46, 0.72)), y: p.up + between(0.15, 0.85), vy: between(0.26, 0.44), sway: 0.06, life: between(2, 3), size: between(0.09, 0.21), color: any(e.colors), pops: true }); }
      } else if (e.kind === 'steam') {
        while (e.wait <= 0) { e.wait += between(0.34, 0.55); add('puff', { ...round(between(0.44, 0.60)), y: p.up + between(0.75, 1.15), vy: between(0.20, 0.32), sway: 0.07, life: between(2, 2.8), size: between(0.17, 0.27), color: '#ffffff', grows: true }); }
      } else if (e.kind === 'prints') {
        e.walked = moved < 1 ? e.walked + moved : 0;             // (put somewhere else at once: no print on the way)
        if (p.walking && !p.up && e.walked >= STEP) {
          e.walked = 0; e.foot = -e.foot; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), s = e.foot * 0.12;
          const print = (q, size) => add(q, { x: p.x - fx * 0.1 - fz * s, z: p.z - fz * 0.1 + fx * s, y: 0.0135, life: e.pair ? 7 : 5, size, color: any(e.colors), spin: p.yaw + between(-0.3, 0.3), floor: true });
          print(e.foot > 0 ? 'star' : 'heart', between(0.21, 0.26));
        } else if (!p.walking && e.wait <= 0) {
          e.wait = between(0.5, 0.9); add(any(['star', 'heart']), { ...round(between(0.44, 0.60)), y: p.up + between(0.4, 1), vy: 0.26, life: 1.8, size: between(0.09, 0.13), color: any(e.colors), spin: between(-0.4, 0.4) });
        }
      } else if (p.walking && e.wait <= 0) {                       // crumbs of joy, thrown up by every bounce
        e.wait = 0.30; for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; add('star', { ...round(0.26, a), y: p.up + 0.08, vx: Math.cos(a) * 0.45, vz: Math.sin(a) * 0.45, vy: 0.85, fall: 2.3, life: 0.8, size: between(0.08, 0.11), color: any(e.colors), spin: a }); }
      }
      // Whoever has eaten with somebody has hearts about them, whatever it was.
      if (e.pair && (e.love -= dt * (CALM ? 0.5 : 1)) <= 0) { e.love = between(0.9, 1.5); add('heart', { ...round(between(0.42, 0.55)), y: p.up + between(0.95, 1.25), vy: 0.3, sway: 0.05, life: 2, size: between(0.13, 0.18), color: PINK, spin: between(-0.25, 0.25) }); }
    }
    function update(dt, people, camera) {
      if (on.size) for (const p of people) { const e = on.get(p.id); if (!e) continue; if ((e.left -= dt) <= 0) on.delete(p.id); else live(e, p, dt); }
      let some = false;
      for (const s in bits) { const l = bits[s]; if (!l.length) continue; some = true; for (let i = l.length - 1; i >= 0; i--) { const b = l[i]; b.t += dt; if (b.fall) b.vy -= b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t >= b.life) l.splice(i, 1); } }
      if (some || drawn) draw(camera);
    }
    let drawn = false;
    function draw(camera) {
      if (camera) camera.getWorldQuaternion(R); drawn = false;
      for (const shape in bits) {
        const l = bits[shape]; if (!l.length) { if (meshes[shape]) { meshes[shape].count = 0; meshes[shape].visible = false; } continue; }
        const mesh = meshOf(shape); drawn = true;
        l.forEach((b, i) => {
          const q = b.t / b.life, come = smooth(b.t / 0.22), go = 1 - smooth((q - 0.72) / 0.28);
          let size = b.size * (b.grows ? 0.55 + 0.75 * q : 1) * come * (b.pops ? 1 : go);
          if (b.pops && q > 0.93) size *= 1 + (q - 0.93) * 5;                                      // a bubble swells and is gone
          if (b.floor && !CALM) size *= 1 + 0.07 * Math.sin(b.t * 3.4 + b.w);                      // a print twinkles
          P.set(b.x + (CALM ? 0 : b.sway * Math.sin(b.t * 2.6 + b.w)), b.y, b.z);
          if (b.floor) Q.setFromAxisAngle(UP, b.spin).multiply(FLAT); else Q.copy(R).multiply(T.setFromAxisAngle(Z, b.spin));
          mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(1e-4, size)))); mesh.setColorAt(i, K.set(b.color));
        });
        mesh.count = l.length; mesh.visible = true; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      }
    }
    return { root, start, stop, clear, update, bouncing: id => { const e = on.get(id); return !!e && e.kind === 'bounce'; } };
  }
})(window.Hall);
