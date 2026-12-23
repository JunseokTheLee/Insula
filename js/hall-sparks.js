// Hall.sparks — what lights up between two who come close (2026-12-24): a
// four-leaf clover or a heart, glowing, with small stars twinkling round it.
// Needs hall-core.js; used by hall-actors.js.
//
//   const sparks = Hall.sparks.create({ THREE });      scene.add(sparks.root)
//   sparks.update(dt, people, camera)
//       people: everybody in the room, [{ id, x, z, up }] — up: how high a
//       bench lifts them. Worked out on every screen by itself: no messages.
//   sparks.clear()                                     everybody has left the room
//   sparks.lively                                      true while one of them is popping up; after that
//                                                      it moves slowly enough for half the frames
//
// Everybody is in one pair at most, with whoever is nearest, so a crowd round
// one picture does not fill the air with lights. Which of the two shapes it
// is depends on the pair and the minute they meet in: both see the same one.
//
// COST. One small picture per shape and one sprite per light; the stars of all
// of them together are one more draw call. Nothing is drawn while nobody is near.
"use strict";
(function (H) {
  const { clamp, lerp, ease, smooth, rng, hash } = H.util;
  const NEAR = 1.4, FAR = 1.75;      // metres: a light appears, and goes again
  const MOST = 6;                    // lights at once
  const STARS = 7;                   // round each
  const SIZE = 0.86;                 // of a light with its glow
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KINDS = ['clover', 'heart'];

  H.sparks = { create };

  // ---------- the two pictures ----------
  // One heart, its tip at (0, 0) and its lobes towards -y; k: how long it is.
  function heart(g, k) {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-0.18 * k, -0.22 * k, -0.56 * k, -0.42 * k, -0.56 * k, -0.72 * k);
    g.bezierCurveTo(-0.56 * k, -1.04 * k, -0.14 * k, -1.10 * k, 0, -0.80 * k);
    g.bezierCurveTo(0.14 * k, -1.10 * k, 0.56 * k, -1.04 * k, 0.56 * k, -0.72 * k);
    g.bezierCurveTo(0.56 * k, -0.42 * k, 0.18 * k, -0.22 * k, 0, 0); g.closePath();
  }
  const LOOK = {
    clover: { glow: ['rgba(255,250,213,.95)', 'rgba(255,196,78,.56)', 'rgba(255,172,40,.20)', 'rgba(255,164,0,0)'], fill: '#fffbc4', edge: 'rgba(255,205,96,.95)', stars: [0xffe9a0, 0xfffbe0, 0xffc95c] },
    heart: { glow: ['rgba(255,244,238,.95)', 'rgba(255,158,140,.52)', 'rgba(255,140,132,.18)', 'rgba(255,130,130,0)'], fill: '#fff1ea', edge: 'rgba(255,150,136,.95)', stars: [0xffc9bb, 0xfffaf0, 0xff9f92] },
  };
  function picture(THREE, kind) {
    const N = 256, c = H.util.canvas(N, N), g = c.getContext('2d'), L = LOOK[kind], glow = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    [0, 0.30, 0.62, 1].forEach((at, i) => glow.addColorStop(at, L.glow[i]));
    g.fillStyle = glow; g.fillRect(0, 0, N, N);
    g.translate(N / 2, N / 2); g.fillStyle = L.fill; g.strokeStyle = L.edge; g.lineWidth = 5; g.lineJoin = 'round';
    if (kind === 'clover') {
      // four heart-shaped leaves on a short bent stem
      g.save(); g.rotate(-0.12);
      g.beginPath(); g.moveTo(1, 4); g.quadraticCurveTo(6, 30, 22, 44); g.lineCap = 'round'; g.lineWidth = 12; g.stroke(); g.strokeStyle = L.fill; g.lineWidth = 6; g.stroke();
      g.strokeStyle = L.edge; g.lineWidth = 5;
      for (const paint of ['stroke', 'fill']) for (let i = 0; i < 4; i++) { g.save(); g.rotate(Math.PI / 4 + i * Math.PI / 2); g.translate(0, 3); heart(g, 40); g[paint](); g.restore(); }
      g.restore();
    } else { g.translate(0, 34); heart(g, 66); g.stroke(); g.fill(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.userData = { shared: true };
    return map;
  }
  // A star with four soft points, 1 across.
  function star(THREE) {
    const s = new THREE.Shape(), k = 0.11; s.moveTo(0, 0.5);
    for (const [x, y] of [[0.5, 0], [0, -0.5], [-0.5, 0], [0, 0.5]]) { const [px, py] = [s.currentPoint.x, s.currentPoint.y]; s.quadraticCurveTo((px + x) * k, (py + y) * k, x, y); }
    return new THREE.ShapeGeometry(s, 3);
  }

  function create({ THREE }) {
    const root = new THREE.Group(), lights = [], maps = {};
    let stars = null;
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), K = new THREE.Color();

    const sparks = { root, get lively() { return lights.some(l => l.t < 1); }, update, clear };

    function light(key, a, b) {
      const seed = hash(key + '|' + Math.floor(Date.now() / 60000)), kind = KINDS[seed % 2], r = rng(seed);
      const map = maps[kind] || (maps[kind] = picture(THREE, kind));
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false })); sprite.renderOrder = 6; root.add(sprite);
      const own = Array.from({ length: STARS }, (_, i) => ({ turn: (i + r() * 0.7) / STARS * Math.PI * 2, out: 0.20 + r() * 0.16, at: r(), size: 0.045 + r() * 0.05, color: LOOK[kind].stars[i % 3] }));
      return { key, a, b, kind, sprite, own, t: 0, on: 0, leaving: false };
    }
    // Who is with whom: pairs that already glow keep each other until they part,
    // then the nearest find one another first.
    function match(people) {
      const byId = new Map(people.map(p => [p.id, p])), taken = new Set(), apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      for (const l of lights) {
        const a = byId.get(l.a), b = byId.get(l.b); l.leaving = !a || !b || apart(a, b) > FAR || taken.has(l.a) || taken.has(l.b);
        if (!l.leaving) { taken.add(l.a); taken.add(l.b); }
      }
      const pairs = [];
      for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
        const a = people[i], b = people[j], d = apart(a, b); if (d < NEAR && !taken.has(a.id) && !taken.has(b.id)) pairs.push({ a, b, d });
      }
      for (const { a, b } of pairs.sort((x, y) => x.d - y.d)) {
        if (taken.has(a.id) || taken.has(b.id) || lights.length >= MOST) continue;
        const [m, n] = String(a.id) < String(b.id) ? [a.id, b.id] : [b.id, a.id], key = `${m}|${n}`;
        if (lights.some(l => l.key === key)) continue;           // the last one of theirs is still fading
        taken.add(a.id); taken.add(b.id); lights.push(light(key, m, n));
      }
      return byId;
    }
    function update(dt, people, camera) {
      if (!lights.length && people.length < 2) return;
      const byId = match(people); let n = 0;
      for (let i = lights.length - 1; i >= 0; i--) {
        const l = lights[i], a = byId.get(l.a), b = byId.get(l.b); l.t += dt; l.on = ease(l.on, l.leaving ? 0 : 1, l.leaving ? 0.12 : 0.16, dt);
        if (l.leaving && l.on < 0.03) { root.remove(l.sprite); l.sprite.material.dispose(); lights.splice(i, 1); continue; }
        if (a && b) {
          // Between the two; shoulder to shoulder their heads leave no room there, so it floats up above them.
          const d = Math.hypot(a.x - b.x, a.z - b.z), over = smooth(clamp((1.12 - d) / 0.30, 0, 1));
          const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = 1.02 + 0.42 * over + ((a.up || 0) + (b.up || 0)) / 2;
          if (l.y == null) { l.x = x; l.y = y; l.z = z; } else { l.x = ease(l.x, x, 0.10, dt); l.y = ease(l.y, y, 0.14, dt); l.z = ease(l.z, z, 0.10, dt); }
        }
        const pop = 1 + 0.35 * Math.sin(Math.PI * clamp(l.t / 0.55, 0, 1)), beat = CALM ? 0 : 0.045 * Math.sin(l.t * 3.1);
        l.sprite.position.set(l.x, l.y + (CALM ? 0 : 0.045 * Math.sin(l.t * 2)), l.z); l.sprite.scale.setScalar(SIZE * (0.35 + 0.65 * l.on) * (pop + beat));
        l.sprite.material.opacity = l.on; l.sprite.material.rotation = CALM ? 0 : 0.16 * Math.sin(l.t * 1.3);
        n = twinkle(l, camera, n);
      }
      if (stars) { stars.count = n; stars.visible = n > 0; if (n) { stars.instanceMatrix.needsUpdate = true; stars.instanceColor.needsUpdate = true; } }
    }
    // Each star drifts outwards and up a little, swelling and shrinking, and
    // starts again; right after the two have met, all of them fly out at once.
    function twinkle(l, camera, n) {
      if (!stars) {
        stars = new THREE.InstancedMesh(star(THREE), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MOST * STARS);
        stars.frustumCulled = false; stars.setColorAt(0, K.set(0xffffff)); root.add(stars);
      }
      const burst = 1 + 0.9 * smooth(1 - clamp(l.t / 0.9, 0, 1)); camera.getWorldQuaternion(R);
      for (const s of l.own) {
        const t = CALM ? 0.5 : (s.at + l.t * 0.42) % 1, r = s.out * lerp(0.75, 1.5, t) * burst, turn = s.turn + (CALM ? 0 : l.t * 0.22);
        P.set(Math.cos(turn) * r, Math.sin(turn) * r * 0.9 + 0.10 * t, 0.02).applyQuaternion(R); P.x += l.x; P.y += l.y; P.z += l.z;
        S.setScalar(Math.max(1e-4, s.size * Math.sin(Math.PI * t) * l.on * burst));
        stars.setMatrixAt(n, M.compose(P, Q.copy(R).multiply(Q2.setFromAxisAngle(Z, s.turn + t)), S)); stars.setColorAt(n, K.setHex(s.color)); n++;
      }
      return n;
    }
    const Q2 = new THREE.Quaternion();
    function clear() { for (const l of lights.splice(0)) { root.remove(l.sprite); l.sprite.material.dispose(); } if (stars) { stars.count = 0; stars.visible = false; } }
    return sparks;
  }
})(window.Hall);
