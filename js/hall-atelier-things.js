// Hall.atelierThings — the 3D models of everything an atelier can hold
// (js/hall-atelier-catalog.js; the agreement is in js/hall-atelier-plan.js).
// Needs hall-core.js and hall-atelier-catalog.js. This file has the kit they
// are made with and the wallpapers and floorings. The models are in
// hall-atelier-things2.js (to sit on, tables, beds, to keep things in),
// -things3.js (for making things, light, plants), -things4.js (play, for the
// wall, rugs), -things5.js (of old Jeju), -things6.js (made in the workshop) and hall-yard-things.js (for the yard
// of one's house); they put themselves into Hall.atelierThings.models. A fence
// and stepping stones come from Hall.villageHomes.piece.
//
//   Hall.atelierThings.build(THREE, key, { fine, far }) → Object3D or null
//        middle at (0, 0), on y 0, front +z; a wall thing round its middle, its back at z 0. userData.seats
//        [{ x, z, yaw }] in its own space, the seat at Hall.SEAT_Y. One mesh, and a second one where something is
//        of glass or alight. No shadow: whoever puts it up lays one, w by d of the catalog. Geometry is made once
//        for each key and shared; Hall.dispose leaves it alone. fine: nothing yet, a model is the same everywhere. far: the same thing for
//        where it is seen from 8 m and more (ten yards in one picture): about a third of the triangles, no small parts
//   Hall.atelierThings.surface(THREE, key) → { color, map | null, tile } or null
//   Hall.atelierThings.count(THREE, key, far)   triangles (for tools/atelier-items.html)
//   Hall.atelierThings.has(key)            whether there is a model
//
// THE LOOK: a doll's house. Plump, round-edged, a little too thick; felt,
// painted wood and icing. Every thing has one main colour, one friend of it
// and one small surprise. No writing, no brands, nobody's artwork.
"use strict";
(function (H) {
  const { TAU, canvas, rng } = H.util, PI = Math.PI, { sin, cos, abs, sign, min, max, hypot } = Math;
  const C = Object.freeze({
    cream: 0xfff0d6, milk: 0xfffaf0, oat: 0xf3dcb4, pale: 0xf3d2a0, oak: 0xe5b67f, honey: 0xd99a5b, walnut: 0xaa744b, cocoa: 0x7d5540, ink: 0x5a3f30,
    coral: 0xff9b82, rose: 0xf57f78, pink: 0xffc6c2, blush: 0xffdfd9, berry: 0xe0606b, butter: 0xffd67a, sun: 0xffc247, gold: 0xf0b94a,
    mint: 0xaedfc4, sea: 0x79c4ab, sky: 0xa9d8ee, blue: 0x7db6dc, lilac: 0xd3c2f0, plum: 0xa98bd6, leaf: 0x8cc063, fern: 0x5fa257, moss: 0xb7d779, terra: 0xe08d66, white: 0xffffff,
  });
  const models = {}, shapesOf = new Map(), skins = new Map();
  H.atelierThings = { build, surface, count, has: key => !!models[key] || !!papers[key], models, C, heart, star, petals, views: {} };      // views: the better side of a model for its picture, key → [turned, seen from above] in degrees (tools/atelier-items.html)

  // ==================== the kit ====================
  const pw = (v, e) => sign(v) * Math.pow(abs(v), e);
  // Outlines, counter-clockwise, about their middle.
  function heart(s, n = 22) { return Array.from({ length: n }, (_, i) => { const a = -i / n * TAU; return [s * sin(a) ** 3, s * 0.066 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]; }); }
  function star(r, inner = 0.52, n = 5) { return Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + i / n * PI, q = i % 2 ? inner * r : r; return [cos(a) * q, sin(a) * q]; }); }
  function petals(r, n = 6, m = 5, deep = 0.3) { return Array.from({ length: n * m }, (_, i) => { const a = i / (n * m) * TAU, q = r * (1 - deep * (1 - abs(sin(a * n / 2)) ** 0.7)); return [cos(a) * q, sin(a) * q]; }); }
  const round = (w, h, r, n = 4) => { const out = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * PI / 2; out.push([sx * (w / 2 - r) + cos(a) * r, sy * (h / 2 - r) + sin(a) * r]); } return out; };

  // A box with soft edges about the origin. n 0: 44 triangles, its edges only shaded round; 1: 108, 2: 300, really round.
  function softBox(THREE, w, h, d, r, n) {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], index = [], half = [w / 2, h / 2, d / 2]; r = min(r, ...half.map(v => v * 0.98));
    if (n) {
      const line = L => { const out = []; for (let i = 0; i <= n; i++) out.push([-(L - r), -Math.tan((1 - i / n) * PI / 4)]); for (let i = 0; i <= n; i++) out.push([L - r, Math.tan(i / n * PI / 4)]); return out; };
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const b = (a + 1) % 3, c = (a + 2) % 3, B = line(half[b]), D = line(half[c]), k = B.length, base = pos.length / 3;
        for (const [p, t] of B) for (const [q, u] of D) { const l = hypot(1, t, u), P = [0, 0, 0], N = [0, 0, 0]; N[a] = s / l; N[b] = t / l; N[c] = u / l; P[a] = s * (half[a] - r) + r * N[a]; P[b] = p + r * N[b]; P[c] = q + r * N[c]; pos.push(...P); nor.push(...N); }
        for (let i = 0; i < k - 1; i++) for (let j = 0; j < k - 1; j++) { const o = base + i * k + j; if (s > 0) index.push(o, o + k, o + 1, o + 1, o + k, o + k + 1); else index.push(o, o + 1, o + k, o + 1, o + k + 1, o + k); }
      }
    } else {
      const id = (a, S) => a * 8 + (S[0] > 0 ? 1 : 0) + (S[1] > 0 ? 2 : 0) + (S[2] > 0 ? 4 : 0), corner = i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
      for (let a = 0; a < 3; a++) for (let i = 0; i < 8; i++) { const S = corner(i); for (let k = 0; k < 3; k++) { pos.push(S[k] * (half[k] - (k === a ? 0 : r))); nor.push(k === a ? S[k] : 0); } }
      // Convex: whichever way round looks outward is the right one.
      const p = q => pos.slice(q * 3, q * 3 + 3);
      const tri = (i, j, k) => { const A = p(i), B = p(j), D = p(k), u = B.map((v, m) => v - A[m]), v = D.map((q, m) => q - A[m]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (c.reduce((n, q, m) => n + q * (A[m] + B[m] + D[m]), 0) > 0) index.push(i, j, k); else index.push(i, k, j); };
      const quad = (A, B, D, E) => { tri(A, B, D); tri(A, D, E); };
      for (let a = 0; a < 3; a++) {
        const b = (a + 1) % 3, c = (a + 2) % 3, S = (x, y, z) => { const o = [0, 0, 0]; o[a] = x; o[b] = y; o[c] = z; return o; };
        for (const s of [-1, 1]) quad(id(a, S(s, -1, -1)), id(a, S(s, 1, -1)), id(a, S(s, 1, 1)), id(a, S(s, -1, 1)));
        for (const s of [-1, 1]) for (const t of [-1, 1]) quad(id(a, S(s, t, -1)), id(a, S(s, t, 1)), id(b, S(s, t, 1)), id(b, S(s, t, -1)));
      }
      for (let i = 0; i < 8; i++) { const S = corner(i); tri(id(0, S), id(1, S), id(2, S)); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
  }
  // Something stuffed: between a ball (e 1) and a box (e 0).
  function stuffed(THREE, w, h, d, e, seg, rows) {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], index = [], A = w / 2, B = h / 2, D = d / 2, f = max(e, 0.6), k = seg + 1;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) {
      const t = (i / rows - 0.5) * PI, o = j / seg * TAU, ct = i === 0 || i === rows ? 0 : cos(t), st = sin(t), co = cos(o), so = sin(o);
      pos.push(A * pw(ct, e) * pw(co, e), B * pw(st, f), -D * pw(ct, e) * pw(so, e));
      const n = [pw(ct, 2 - e) * pw(co, 2 - e) / A, pw(st, 2 - f) / B, -pw(ct, 2 - e) * pw(so, 2 - e) / D], l = hypot(...n) || 1; nor.push(n[0] / l, n[1] / l, n[2] / l);
      if (i && j) { const a = (i - 1) * k + j - 1; if (i > 1) index.push(a, a + 1, a + k + 1); if (i < rows) index.push(a, a + k + 1, a + k); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
  }

  // A small round thing: 32 triangles, or 8 where nobody could tell.
  function gem(THREE, detail) { const g = new THREE.OctahedronGeometry(1, detail); if (!detail) g.setAttribute('normal', g.attributes.position.clone()); return g; }

  // What the models are drawn with. y of a box, a cushion, a disc or a turned piece is its LOWER edge; balls, rings and flat
  // shapes have their middle at (x, y, z). Options everywhere: rx, ry, rz, s (scale), paint (x, y, z) => colour in the part's
  // own space.
  function kit(THREE, far) {
    // From far off: half the corners, and what would be a dot is left out.
    const less = (n, least) => (far ? min(n, max(least, Math.round(n * 0.5))) : n), dot = (...sizes) => far && max(...sizes) < 0.03;
    const solid = H.sculpt(THREE), glow = H.sculpt(THREE), glass = H.sculpt(THREE), here = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), z3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let into = solid; const seats = [];
    const matrix = (x, y, z, o, order = 'XYZ') => m.compose(p.set(x, y, z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0, order)), Array.isArray(o.s) ? z3.set(...o.s) : z3.setScalar(o.s || 1));
    function put(geo, color, x = 0, y = 0, z = 0, o = {}) {
      let tint = null; if (o.paint) { const a = geo.attributes.position; tint = []; for (let i = 0; i < a.count; i++) tint.push(o.paint(a.getX(i), a.getY(i), a.getZ(i))); }
      geo.applyMatrix4(matrix(x, y, z, o)); geo.applyMatrix4(here); let i = 0; into.add(geo, color, 0, 0, 0, tint ? { paint: () => tint[i++] } : {}); return k;
    }
    const shape = pts => new THREE.Shape(pts.map(a => new THREE.Vector2(a[0], a[1])));
    const k = {
      THREE, put, seats, round,
      seat: (x, z, yaw = PI) => { seats.push({ x, z, yaw }); return k; },
      // Everything drawn in fn is placed together: at (x, y, z), turned by o.
      at(x, y, z, o, fn) { const was = here.clone(); here.multiply(matrix(x, y, z, o, 'YXZ')); fn(k); here.copy(was); return k; },
      glow(fn) { into = glow; fn(k); into = solid; return k; }, glass(fn) { into = glass; fn(k); into = solid; return k; },
      box: (x, y, z, w, h, d, c, o = {}) => (dot(w / 2, h / 2, d / 2) ? k : put(o.r === 0 || far ? new THREE.BoxGeometry(w, h, d) : softBox(THREE, w, h, d, o.r || min(0.03, min(w, h, d) * 0.3), o.n || 0), c, x, y + h / 2, z, o)),
      puff: (x, y, z, w, h, d, c, o = {}) => put(stuffed(THREE, w, h, d, o.e == null ? 0.5 : o.e, less(o.seg || 14, 6), less(o.rows || 8, 4)), c, x, y + h / 2, z, o),
      ball: (x, y, z, a, b, d, c, o = {}) => (dot(a, b, d) ? k : put(new THREE.SphereGeometry(1, less(o.seg || 10, 6), far ? 4 : max(5, Math.round((o.seg || 10) * 0.7))), c, x, y, z, { ...o, s: [a, b, d] })),
      bead: (x, y, z, r, c, o = {}) => { const s = Array.isArray(r) ? r : [r, r, r]; return dot(...s) ? k : put(gem(THREE, far || (max(...s) < 0.0145 && c !== C.ink) ? 0 : 1), c, x, y, z, { ...o, s }); },
      turn: (pts, c, x = 0, y = 0, z = 0, o = {}) => put(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), less(o.seg || 16, 7), o.from || 0, o.arc || TAU), c, x, y, z, o),
      disc: (x, y, z, r, h, c, o = {}) => (dot(r, h / 2) ? k : put(new THREE.CylinderGeometry(o.top == null ? r : o.top, r, h, less(o.seg || 16, 6)), c, x, y + h / 2, z, o)),
      ring: (x, y, z, R, r, c, o = {}) => { if (far && (r < 0.009 || R < 0.05)) return k; const g = new THREE.TorusGeometry(R, r, far ? 3 : o.tube || 6, less(o.seg || 18, 8), o.arc || TAU); g.rotateX(-PI / 2); return put(g, c, x, y, z, o); },
      tube: (pts, r, c, o = {}) => (far && r < 0.0065 ? k : put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a)), !!o.closed), less(o.along || max(6, pts.length * 3), 5), r, less(o.seg || 6, 3), !!o.closed), c, 0, 0, 0, o)),
      // A straight rod from a to b.
      rod(a, b, r, c, o = {}) {
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); if (far && (r < 0.005 || l < 0.05)) return k; const g = new THREE.CylinderGeometry(o.end == null ? r : o.end, r, l, less(o.seg || 7, 4), 1, !!o.open || far);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); return put(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
      },
      // A flat outline looking toward +z; with a depth it is a plate whose back is at z.
      flat: (pts, x, y, z, c, o = {}) => (far && pts.every(q => abs(q[0]) < 0.03 && abs(q[1]) < 0.03) ? k : put(o.deep && !(far && o.deep < 0.02) ? new THREE.ExtrudeGeometry(shape(pts), { depth: o.deep, bevelEnabled: false }) : new THREE.ShapeGeometry(shape(pts)), c, x, y, z + (far && o.deep < 0.02 ? o.deep : 0), o)),
      // A cloth: at(u, v) → [x, y, z], u and v from 0 to 1, seen from both sides. dye(u, v) → colour.
      sheet(nu, nv, at, c, o = {}) {
        const pos = [], a = [], b = [], tint = [], w = nv + 1;
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...at(i / nu, j / nv)); if (o.dye) tint.push(o.dye(i / nu, j / nv)); if (i && j) { const s = (i - 1) * w + j - 1; a.push(s, s + w, s + 1, s + 1, s + w, s + w + 1); } }
        for (let i = 0; i < a.length; i += 3) b.push(a[i], a[i + 2], a[i + 1]);
        for (const index of [a, b]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); let i = 0; put(g, c, 0, 0, 0, o.dye ? { paint: () => tint[i++] } : {}); }
        return k;
      },
      // A plump leaf from (x, y, z): which way it points, how steeply up.
      leaf(x, y, z, len, wide, turn, rise, c) { if (far && len < 0.06) return k; const g = gem(THREE, len < 0.125 || far ? 0 : 1); g.scale(len / 2, max(0.006, wide * 0.16), wide / 2); g.translate(len / 2, 0, 0); g.rotateZ(rise); return put(g, c, x, y, z, { ry: turn }); },
      // Four legs under a w by d thing.
      legs(w, d, y, r, c, o = {}) { const out = o.out || 0; for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod([a * (w / 2 + out), 0, b * (d / 2 + out)], [a * w / 2, y, b * d / 2], o.foot || r * 0.75, c, { end: r, seg: o.seg }); return k; },
      heart: (x, y, z, s, c, o = {}) => k.flat(heart(s, o.n || 16), x, y, z, c, { ...o, deep: o.deep == null ? s * 0.4 : o.deep }),
      // A flower looking toward +z.
      flower: (x, y, z, r, c, o = {}) => k.at(x, y, z, o, () => { if (far) { if (r > 0.02) put(gem(THREE, 0), c, 0, 0, 0, { s: [r, r, r * 0.3] }); return; } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; k.bead(cos(a) * r * 0.6, sin(a) * r * 0.6, 0, [r * 0.46, r * 0.46, r * 0.2], c); } k.bead(0, 0, r * 0.12, [r * 0.34, r * 0.34, r * 0.2], o.eye || C.sun); }),
      knob: (x, y, z, c = C.gold) => k.bead(x, y, z, 0.017, c),
      done(ground) { return { solid: finish(solid, ground), glow: glow.empty ? null : finish(glow), glass: glass.empty ? null : finish(glass), seats }; },
    };
    // A breath of shade where a thing meets the floor.
    function finish(s, ground) {
      const g = s.geometry(), a = g.attributes.position, c = g.attributes.color; g.userData.shared = true; if (!ground) return g;
      for (let i = 0; i < a.count; i++) { const f = min(1, 0.84 + max(0, a.getY(i)) * 0.8); if (f < 1) c.setXYZ(i, c.getX(i) * f, c.getY(i) * f * (0.5 + f / 2), c.getZ(i) * f * f); } return g;
    }
    return k;
  }

  // ==================== for everybody ====================
  function made(THREE, key, far = false) {
    const id = far ? key + ' far' : key; if (!models[key]) return null; if (!shapesOf.has(id)) { const make = models[key], item = window.atelierItem(key); if (!item) return null; const k = kit(THREE, far); make(k); shapesOf.set(id, k.done((item.kind === 'floor' || item.kind === 'yard') && !item.small && !item.flat)); }
    return shapesOf.get(id);
  }
  const skin = (THREE, name) => { if (!skins.has(name)) { const m = new THREE.MeshBasicMaterial(name === 'glow' ? { vertexColors: true } : { vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false }); m.userData.shared = true; skins.set(name, m); } return skins.get(name); };
  // A metre of a fence or of a path, or a way in, made once as well.
  function front(THREE, key) {
    const i = window.atelierItem(key), V = H.villageHomes; if (!i || !['fence', 'steps', 'gate'].includes(i.kind) || !V || !V.piece) return null;
    if (!shapesOf.has(key)) { const g = V.piece(THREE, key); if (!g) return null; g.traverse(m => { if (m.isMesh) m.geometry.userData.shared = true; }); shapesOf.set(key, g); }
    const out = shapesOf.get(key).clone(); out.userData = { key, seats: [] }; return out;
  }
  function build(THREE, key, { far = false } = {}) {
    const s = made(THREE, key, far); if (!s) return front(THREE, key);
    const out = new THREE.Group(); out.add(new THREE.Mesh(s.solid, H.matt(THREE)));
    for (const name of ['glow', 'glass']) if (s[name]) { const m = new THREE.Mesh(s[name], skin(THREE, name)); if (name === 'glass') m.renderOrder = 3; out.add(m); }
    out.userData = { key, seats: s.seats.map(q => ({ ...q })) }; return out;
  }
  function count(THREE, key, far = false) { const s = models[key] && made(THREE, key, far); return s ? ['solid', 'glow', 'glass'].reduce((n, a) => n + (s[a] ? s[a].index.count / 3 : 0), 0) : 0; }

  // ==================== wallpapers and floorings ====================
  const papers = {
    // [colour under it, metres one map covers, (g, S) => …]     S pixels square, and it repeats
    paper_cream: [0xfff1da], boards_oak: [0xffffff, 1.6, planks(['#eabf88', '#e5b67c', '#edc793', '#e2b077'], '#cf9a62')], boards_white: [0xffffff, 1.6, planks(['#fdf5e6', '#f8ecd8', '#fff9ee', '#f5e8d2'], '#e2cfaf')],
    paper_stripe: [0xffffff, 0.8, (g, S) => { g.fillStyle = '#fff5e3'; g.fillRect(0, 0, S, S); for (let i = 0; i < 4; i++) { g.fillStyle = '#ffe0d6'; g.fillRect(i * S / 4, 0, S / 8, S); g.fillStyle = '#f9c9bb'; g.fillRect((i + 0.735) * S / 4, 0, S / 90, S); } }],
    paper_dots: [0xffffff, 0.9, (g, S) => { g.fillStyle = '#e6f4ea'; g.fillRect(0, 0, S, S); const dye = ['#ffffff', '#ffd98a', '#ffffff', '#ffb9a8', '#ffffff', '#b9ddc6', '#ffffff', '#ffd98a']; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) dot(g, (i + (j % 2 ? 0.75 : 0.25)) * S / 4, (j + 0.5) * S / 4, S * 0.034, dye[(i * 3 + j * 2) % 8]); }],
    paper_flower: [0xffffff, 1.1, (g, S) => { g.fillStyle = '#fff3e0'; g.fillRect(0, 0, S, S); [[0.22, 0.2, 1, '#ffb3a4'], [0.7, 0.32, 0.8, '#cdb9ec'], [0.42, 0.66, 0.9, '#ffd27a'], [0.88, 0.78, 1, '#ffb3a4'], [0.1, 0.84, 0.75, '#a9d8ee']].forEach(([x, y, k, c], i) => tiled(S, (a, b) => bloom(g, x * S + a, y * S + b, S * 0.062 * k, c, i))); for (const [x, y] of [[0.48, 0.12], [0.3, 0.46], [0.62, 0.9], [0.92, 0.5]]) tiled(S, (a, b) => dot(g, x * S + a, y * S + b, S * 0.011, '#ffc8b8')); }],
    paper_leaf: [0xffffff, 1.0, (g, S) => { g.fillStyle = '#f3f6e2'; g.fillRect(0, 0, S, S); [[0.25, 0.25, 0.5, '#a9cf8f'], [0.75, 0.25, -0.6, '#8fc0a0'], [0.5, 0.75, 0.2, '#bfd98a'], [0, 0.75, -0.3, '#a9cf8f']].forEach(([x, y, t, c]) => tiled(S, (a, b) => sprig(g, x * S + a, y * S + b, S * 0.15, t, c))); }],
    paper_star: [0xffffff, 1.4, (g, S) => {
      g.fillStyle = '#d9d2f3'; g.fillRect(0, 0, S, S); [[0.24, 0.26, 1], [0.74, 0.7, 1.15], [0.8, 0.14, 0.7]].forEach(([x, y, k]) => tiled(S, (a, b) => { for (const [u, v, r] of [[-0.07, 0, 0.045], [0, -0.025, 0.06], [0.07, 0, 0.045], [0, 0.015, 0.05]]) dot(g, x * S + a + u * S * k, y * S + b + v * S * k, r * S * k, '#fbf7ff'); }));
      [[0.52, 0.12, 0.032], [0.1, 0.6, 0.03], [0.46, 0.5, 0.022], [0.93, 0.44, 0.026], [0.32, 0.84, 0.034], [0.6, 0.93, 0.02]].forEach(([x, y, r], i) => { g.fillStyle = i % 2 ? '#fff1b8' : '#ffdf8a'; g.beginPath(); star(r * S).forEach(([a, b], n) => g[n ? 'lineTo' : 'moveTo'](x * S + a, y * S - b)); g.fill(); });
    }],
    boards_herring: [0xffffff, 1.2, (g, S) => {
      // Blocks four times as long as wide: each row of steps shifts by one block's width.
      const u = S / 8, dye = ['#e9b97e', '#dfa869', '#eec48f', '#e3b075'], r = rng(3), pick = Array.from({ length: 16 }, () => dye[Math.floor(r() * 4)]); g.fillStyle = '#c98f56'; g.fillRect(0, 0, S, S);
      for (let j = -8; j < 16; j++) for (let i = -3; i < 3; i++) { const x = (j + i * 8) * u, y = j * u, n = ((j % 8) + 8) % 8; g.fillStyle = pick[n]; g.fillRect(x + 1.5, y + 1.5, u * 4 - 3, u - 3); g.fillStyle = pick[8 + n]; g.fillRect(x + 1.5 + u * 4, y + 1.5 - u * 3, u - 3, u * 4 - 3); }
    }],
    tiles_check: [0xffffff, 1.0, (g, S) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#efdcbd'; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); g.fillStyle = (i + j) % 2 ? '#fffaf0' : '#bfe3d0'; plate(g, i * S / 4 + 2, j * S / 4 + 2, S / 4 - 4, S / 4 - 4, S * 0.018); } }],
    tiles_terra: [0xffffff, 1.2, (g, S) => {
      const r = rng(8), dye = ['#eba884', '#e69e78', '#f0b391', '#e4966f']; g.fillStyle = '#f7dcc0'; g.fillRect(0, 0, S, S); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = dye[Math.floor(r() * 4)]; plate(g, i * S / 4 + 3, j * S / 4 + 3, S / 4 - 6, S / 4 - 6, S * 0.025); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tiled(S, (a, b) => { g.save(); g.translate(i * S / 4 + a, j * S / 4 + b); g.rotate(PI / 4); g.fillStyle = '#fff3df'; plate(g, -S * 0.03, -S * 0.03, S * 0.06, S * 0.06, 4); g.fillStyle = (i + j) % 2 ? '#8fc9b4' : '#f5b95c'; plate(g, -S * 0.018, -S * 0.018, S * 0.036, S * 0.036, 3); g.restore(); });
    }],
  };
  // For js/hall-atelier-more*.js: surfaces of their own, and the brushes.
  Object.assign(H.atelierThings, { papers, brush: { dot, plate, tiled, bloom, planks } });
  function dot(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function plate(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
  // Whatever stands over an edge comes in again on the other side.
  function tiled(S, draw) { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) draw(a, b); }
  function bloom(g, x, y, r, c, turn) {
    for (const a of [-0.9, 2.4]) { g.fillStyle = '#b5d59a'; g.beginPath(); g.ellipse(x + cos(a + turn) * r * 1.5, y + sin(a + turn) * r * 1.5, r * 0.62, r * 0.28, a + turn, 0, TAU); g.fill(); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + turn; dot(g, x + cos(a) * r * 0.62, y + sin(a) * r * 0.62, r * 0.5, c); } dot(g, x, y, r * 0.36, '#fff8e6');
  }
  function sprig(g, x, y, l, turn, c) {
    const blade = (w, h) => { g.beginPath(); g.ellipse(0, -h, w, h, 0, 0, TAU); g.fill(); };
    g.save(); g.translate(x, y); g.rotate(turn); g.strokeStyle = g.fillStyle = c; g.lineWidth = l * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, l); g.lineTo(0, -l * 0.8); g.stroke();
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { g.save(); g.translate(0, l * (0.7 - i * 0.42)); g.rotate(s * 0.95); blade(l * 0.13, l * 0.29); g.restore(); } g.translate(0, -l * 0.74); blade(l * 0.13, l * 0.26); g.restore();
  }
  function planks(dye, seam) {
    return (g, S) => {
      const r = rng(11), n = 8, w = S / n;
      for (let i = 0; i < n; i++) {
        const cut = r() * S, c = [dye[i % 4], dye[(i + 1 + Math.floor(r() * 2)) % 4]];
        for (let q = 0; q < 2; q++) { g.fillStyle = c[q]; const y = q ? cut : cut - S / 2; for (const a of [-S, 0, S]) g.fillRect(i * w, y + a, w, S / 2 + 1); }
        g.globalAlpha = 0.16; g.strokeStyle = seam; g.lineWidth = 1.6; for (let k = 0; k < 3; k++) { const x = (i + 0.2 + k * 0.3) * w; g.beginPath(); for (let y = 0; y <= S; y += S / 16) g.lineTo(x + sin(y / S * TAU * (1 + k % 2) + i) * w * 0.07, y); g.stroke(); }
        g.globalAlpha = 0.7; g.fillStyle = seam; g.fillRect(i * w - 1, 0, 2, S); for (const y of [cut, (cut + S / 2) % S]) g.fillRect(i * w, y - 1, w, 2); g.globalAlpha = 1;
      }
    };
  }
  const covers = new Map();
  function surface(THREE, key) {
    const p = papers[key]; if (!p) return null;
    if (!covers.has(key)) {
      let map = null; if (p[2]) { const S = 512, c = canvas(S, S); p[2](c.getContext('2d'), S); map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.userData = { shared: true }; }
      covers.set(key, { color: p[0], map, tile: p[1] || 1 });
    }
    return covers.get(key);
  }
})(window.Hall);
