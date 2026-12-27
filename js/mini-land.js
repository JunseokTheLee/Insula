// Land of the picture (2026-12-24) — one of the mini games, see
// js/mini-core.js. The picture lies under steamed-up glass; the doll walks
// along its edge and out into it, drawing a line. When the line reaches land
// again, the side without dust in it is hers. Most of it and the picture is
// found. Dust that touches the line, or the doll while she draws it, costs a
// heart; an ice candy freezes it for a moment.
//
// A finger anywhere on the screen: the doll walks the way it is pushed and
// stops when it is lifted. The arrow keys do the same. Turning back along
// the line takes it up again.
"use strict";
(function (M) {
  const S = 8, OVER = 44;          // px of a cell; room round the board for the doll
  // By level. The first is for learning it: one puff of dust, and less to win.
  const GOALS = [0.65, 0.75, 0.75];             // how much of the picture is enough
  const DUST = [1, 2, 3], SPEED = [52, 60, 68], DRAW = 132, WALK = 200;     // by level: how many, px/s · the doll with a line, and on her land
  const SMALL = 0.055;              // of the board: a piece this small is taken with the dust that is in it
  const COLD = 4.5, D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, KEY = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' };

  let pics = null;
  function pictures() {
    if (pics) return pics; const { svg } = M.paint, star = (c, w) => `<path d="M30 14V46M16 22L44 38M44 22L16 38" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    // A puff of dust with cross eyebrows; blue when it is frozen.
    const puff = c => svg(60, `<path d="M30 6Q36 3 40 9Q48 7 49 15Q57 18 53 26Q59 33 52 38Q53 47 44 47Q40 55 32 51Q24 56 20 49Q11 50 11 41Q3 37 8 29Q3 21 11 17Q12 8 20 10Q24 3 30 6Z" fill="${c}" stroke="#5a3f30" stroke-width="3" stroke-linejoin="round"/><g fill="#5a3f30"><circle cx="22.5" cy="30" r="3.3"/><circle cx="38.5" cy="30" r="3.3"/></g><path d="M16.5 22.5L25.5 26M44.5 22.5L35.5 26" stroke="#5a3f30" stroke-width="3" stroke-linecap="round"/><path d="M26.5 39Q30.5 35.5 34.5 39" fill="none" stroke="#5a3f30" stroke-width="2.6" stroke-linecap="round"/>`);
    return (pics = { dust: puff('#c9b8ea'), ice: puff('#c6ecf7'), candy: svg(60, '<circle cx="30" cy="30" r="25" fill="#cde9f3" stroke="#5a3f30" stroke-width="3"/>' + star('#fff', 6) + star('#5a9fb8', 2.6)) });
  }

  let shown = false;                // the dotted line to follow, once in a sitting
  M.add('land', { foot: 62, side: 50, create });
  function create(g) {
    const { img, level, calm } = g, GOAL = GOALS[level], P = M.paint, pic = pictures(), room = g.room(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const k = Math.min(room.w / img.naturalWidth, room.h / img.naturalHeight, 1.15), C = Math.floor(img.naturalWidth * k / S), R = Math.floor(img.naturalHeight * k / S), W = C * S, H = R * S;
    const I = (c, r) => r * C + c, mid = v => v * S + S / 2;
    g.board.style.width = W + 'px'; g.board.style.height = H + 'px';
    const under = document.createElement('img'); under.className = 'mini-fill'; under.alt = ''; under.src = img.src; g.board.append(under);
    const veil = P.layer(g.board, W, H, { cls: 'mini-veil' }), fx = P.layer(g.board, W, H, { over: OVER }), glass = veil.ctx, x = fx.ctx;
    P.fog(glass, W, H, img, P.whole(img), { milk: 0.7, bubbles: 60 });
    const goal = document.createElement('div'); goal.className = 'mini-goal'; goal.innerHTML = '<div class="play-bar"><i></i></div><b></b>'; g.foot.append(goal); const bar = goal.querySelector('i'); goal.querySelector('b').style.left = GOAL * 100 + '%';

    // 0 glass, 1 my land, 2 my line
    const land = new Uint8Array(C * R); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!r || !c || r === R - 1 || c === C - 1) { land[I(c, r)] = 1; glass.clearRect(c * S, r * S, S, S); }
    const total = (C - 2) * (R - 2), half = C >> 1, me = { c: half, r: R - 1, x: mid(half), y: mid(R - 1), to: null, face: 1, step: 0 };
    let mine = 0, line = [], home = [half, R - 1], hearts = 3, foes = [], puffs = [], fading = [], edge, want = null, cold = 0, safe = 0, shake = 0, candy = null, later = 5, going = false, live = true, cuts = 0, hold = null;
    let guide = shown || level ? null : [[half, R - 1], [half, R - 9], [Math.min(C - 1, half + 11), R - 9], [Math.min(C - 1, half + 11), R - 1]]; shown = true;
    for (let i = 0, n = DUST[level], v = SPEED[level]; i < n; i++) { const q = Math.random() * 6.283; foes.push({ x: W * (i + 1) / (n + 1), y: H * (0.25 + 0.18 * (i % 2)), vx: Math.cos(q) * v, vy: Math.sin(q) * v, q: Math.random() * 6 }); }
    g.hearts(hearts); edges(); count(); g.say(guide ? tr('miniLandStart') : tr('miniLandGoal', { n: GOAL * 100 }));

    function count() { const p = Math.floor(mine / total * 100); g.pct(p / 100); bar.style.width = Math.min(100, p) + '%'; }
    function edges() {
      edge = new Path2D(); const own = (c, r) => land[I(c, r)] === 1;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        if (c + 1 < C && own(c, r) !== own(c + 1, r)) { edge.moveTo((c + 1) * S, r * S); edge.lineTo((c + 1) * S, (r + 1) * S); }
        if (r + 1 < R && own(c, r) !== own(c, r + 1)) { edge.moveTo(c * S, (r + 1) * S); edge.lineTo((c + 1) * S, (r + 1) * S); }
      }
    }

    // ---- the doll ----
    // The next cell. Never across the line, but back along it.
    function step() {
      if (!want) return null; const c = me.c + D[want][0], r = me.r + D[want][1]; if (c < 0 || r < 0 || c >= C || r >= R) return null;
      if (land[I(c, r)] === 2) { const b = line[line.length - 2]; return b && b[0] === c && b[1] === r ? { c, r, back: true } : null; }
      return { c, r, back: line.length === 1 && c === home[0] && r === home[1] };
    }
    function walk(dt) {
      let left = (line.length ? DRAW : WALK) * dt;
      while (left > 0 && live) {
        if (!me.to) { me.to = step(); if (!me.to) { me.x = mid(me.c); me.y = mid(me.r); return; } if (me.to.c !== me.c) me.face = me.to.c > me.c ? 1 : -1; }
        const tx = mid(me.to.c), ty = mid(me.to.r), q = Math.hypot(tx - me.x, ty - me.y), m = Math.min(q, left);
        if (q) { me.x += (tx - me.x) / q * m; me.y += (ty - me.y) / q * m; } me.step += m; left -= m; if (m < q - 0.001) return; arrive();
      }
    }
    function arrive() {
      const from = [me.c, me.r], n = me.to, j = I(n.c, n.r); me.to = null; me.c = n.c; me.r = n.r;
      if (n.back) { const l = line.pop(); land[I(l[0], l[1])] = 0; return; }
      if (land[j] === 0) {
        if (!line.length) { home = from; if (guide) g.say(tr('miniLandDraw')); }
        land[j] = 2; line.push([n.c, n.r]); if (line.length % 3 === 0) g.tone(520 + Math.min(24, line.length) * 14, 0, 0.05, 0.05);
      } else if (line.length) take();
    }
    // The line has reached land: whatever has no dust in it is mine.
    function take() {
      cuts++; guide = null; const got = line.map(p => I(p[0], p[1])); for (const j of got) land[j] = 1; line = [];
      const seen = new Uint8Array(land.length), at = f => I(clamp(Math.floor(f.x / S), 0, C - 1), clamp(Math.floor(f.y / S), 0, R - 1)); let big = 0, caught = 0;
      for (let s = 0; s < land.length; s++) {
        if (land[s] || seen[s]) continue; const q = [s]; seen[s] = 1; for (let i = 0; i < q.length; i++) for (const n of [q[i] - 1, q[i] + 1, q[i] - C, q[i] + C]) if (!land[n] && !seen[n]) { seen[n] = 1; q.push(n); }
        const set = new Set(q), here = foes.filter(f => set.has(at(f))); if (here.length && q.length > total * SMALL) continue;
        for (const j of q) { land[j] = 1; got.push(j); } big += q.length; caught += here.length; foes = foes.filter(f => !here.includes(f)); for (const f of here) puffs.push({ x: f.x, y: f.y, t: 0 });
      }
      const now = performance.now(); for (const j of got) { const c = j % C, r = (j - c) / C; fading.push([c, r, now + Math.hypot(c - me.c, r - me.r) * 11]); } mine += got.length;
      if (candy && land[I(Math.floor(candy.x / S), Math.floor(candy.y / S))] === 1) { cold = COLD; candy = null; later = 9; g.say(tr('miniLandIce')); g.tone(1200, 0, 0.3, 0.14); g.tone(1600, 0.08, 0.4, 0.12); }
      else g.say(tr(caught ? 'miniLandCaught' : !big ? 'miniLandThin' : got.length > total * 0.2 ? 'miniLandBig' : ['miniGood', 'miniWell', 'miniAgainOne'][cuts % 3]));
      g.tune([0, 4, 7, 12, 16].slice(0, Math.min(5, 2 + Math.floor(got.length / total * 14))), 0, 0.07); edges(); count(); if (mine / total >= GOAL || !foes.length) won();
    }

    // ---- the dust ----
    function drift(dt) {
      if (cold > 0) { cold = Math.max(0, cold - dt); return; } const w = S * 1.1, wall = (px, py) => { const c = Math.floor(px / S), r = Math.floor(py / S); return c < 0 || r < 0 || c >= C || r >= R || land[I(c, r)] === 1; };
      for (const f of foes) {
        f.q += dt; const turn = Math.sin(f.q * 1.7) * 0.7 * dt, co = Math.cos(turn), si = Math.sin(turn); [f.vx, f.vy] = [f.vx * co - f.vy * si, f.vx * si + f.vy * co];
        let nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
        if (wall(nx + Math.sign(f.vx) * w, f.y)) { f.vx = -f.vx; nx = wall(f.x + f.vx * dt, f.y) ? f.x : f.x + f.vx * dt; }
        if (wall(nx, ny + Math.sign(f.vy) * w)) { f.vy = -f.vy; ny = wall(nx, f.y + f.vy * dt) ? f.y : f.y + f.vy * dt; }
        f.x = nx; f.y = ny;
      }
    }
    function touched() { return line.length && !cold && foes.some(f => Math.hypot(f.x - me.x, f.y - me.y) < 16 || line.some(p => Math.abs(mid(p[0]) - f.x) < 11 && Math.abs(mid(p[1]) - f.y) < 11)); }
    function hit() {
      hearts--; g.hearts(hearts); shake = 0.35; g.tone(196, 0, 0.3, 0.3); g.tone(147, 0.1, 0.35, 0.26); for (const p of line) land[I(p[0], p[1])] = 0; line = []; puffs.push({ x: me.x, y: me.y, t: 0 });
      Object.assign(me, { c: home[0], r: home[1], x: mid(home[0]), y: mid(home[1]), to: null }); safe = 0.8; want = hold = null;
      if (hearts > 0) g.say(tr(hearts === 1 ? 'miniLandLast' : 'miniLandHit')); else { live = false; g.lose({ title: tr('miniFound', { n: Math.floor(mine / total * 100) }), again: tr('miniGoOn') }); }
    }
    function won() {
      live = false; want = hold = null; for (const f of foes) puffs.push({ x: f.x, y: f.y, t: 0 }); foes = []; candy = null; g.say(tr('miniAll'));
      if (calm) veil.el.style.opacity = 0; else veil.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 300, fill: 'forwards' });
      g.win({ stars: hearts });
    }

    // ---- the hand ----
    const start = () => { if (!going) { going = true; g.begin(); } };
    g.listen('pointerdown', e => { if (hold) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY }; g.hold(e); });
    g.listen('pointermove', e => {
      if (!hold || hold.id !== e.pointerId) return; const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const p of all.length ? all : [e]) { const dx = p.clientX - hold.x, dy = p.clientY - hold.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) continue; want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; hold.x = p.clientX; hold.y = p.clientY; start(); }
    });
    for (const type of ['pointerup', 'pointercancel']) g.listen(type, e => { if (hold && hold.id === e.pointerId) hold = want = null; });
    g.keys(key => { if (!KEY[key]) return false; want = KEY[key]; start(); return true; }, key => { if (KEY[key] && KEY[key] === want) want = null; });

    // ---- the picture ----
    function draw(t, dt) {
      const now = performance.now(); fading = fading.filter(([c, r, when]) => { if (when > now) return true; glass.clearRect(c * S, r * S, S, S); return false; });
      fx.clear(); x.save(); if (shake > 0 && !calm) { shake -= dt; x.translate(Math.sin(t * 0.09) * 5 * shake / 0.35, 0); } x.lineCap = x.lineJoin = 'round'; x.setLineDash([]);
      if (live || hearts < 1) { x.strokeStyle = '#fffdf7'; x.lineWidth = 5; x.stroke(edge); x.strokeStyle = '#ff9b82'; x.lineWidth = 2; x.stroke(edge); }
      if (guide && !line.length) { x.beginPath(); guide.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](mid(p[0]), mid(p[1]))); x.setLineDash([2, 13]); x.lineDashOffset = calm ? 0 : -t * 0.03; x.strokeStyle = '#5a3f30'; x.lineWidth = 6; x.stroke(); x.setLineDash([]); }
      if (line.length) {
        x.beginPath(); x.moveTo(mid(home[0]), mid(home[1])); for (const p of line) x.lineTo(mid(p[0]), mid(p[1])); if (!me.to || !me.to.back) x.lineTo(me.x, me.y);
        x.strokeStyle = '#fffdf7'; x.lineWidth = 9; x.stroke(); x.setLineDash([8, 8]); x.strokeStyle = '#e5603f'; x.lineWidth = 5; x.stroke(); x.setLineDash([]);
      }
      if (candy) { const z = 30 + (calm ? 0 : Math.sin(t * 0.005) * 3); x.drawImage(pic.candy, candy.x - z / 2, candy.y - z / 2, z, z); }
      for (const f of foes) { const j = cold > 0 || calm ? 0 : Math.sin(t * 0.008 + f.q) * 0.09; x.save(); x.translate(f.x, f.y); x.scale(1 + j, 1 - j); x.drawImage(cold > 0 ? pic.ice : pic.dust, -20, -20, 40, 40); x.restore(); }
      const go = me.to && live, hop = go ? Math.abs(Math.sin(me.step * 0.11)) * 6 : 0, Z = 58, doll = P.doll();
      x.save(); x.translate(me.x, me.y + 7); x.beginPath(); x.ellipse(0, 1, 13, 4, 0, 0, 7); x.fillStyle = 'rgba(90,63,48,.24)'; x.fill(); x.scale(me.face, 1); x.rotate(go ? Math.sin(me.step * 0.11) * 0.09 : 0);
      if (safe > 0 && Math.floor(t / 90) % 2) x.globalAlpha = 0.4; if (doll.complete && doll.naturalWidth) x.drawImage(doll, -Z / 2, -Z * 0.94 - hop, Z, Z); x.restore();
      puffs = puffs.filter(p => (p.t += dt) < 0.5);
      for (const p of puffs) for (let i = 0; i < 7; i++) { const q = i * 0.9, n = p.t / 0.5; x.globalAlpha = 1 - n; x.beginPath(); x.arc(p.x + Math.cos(q) * 34 * n, p.y + Math.sin(q) * 34 * n, 6 * (1 - n) + 1, 0, 7); x.fillStyle = '#c9b8ea'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#5a3f30'; x.stroke(); x.globalAlpha = 1; }
      x.restore();
    }

    return {
      get mine() { return mine / total; }, get state() { return { me, foes, line, hearts, cold, live, land, C, R }; },
      frame(t, dt) {
        if (live) {
          if (going) drift(dt); safe -= dt; if (safe <= 0) walk(dt); if (live && touched()) hit();
          if (live && going && !candy && !cold && (later -= dt) < 0) { later = 9; for (let i = 0; i < 60; i++) { const c = 3 + Math.floor(Math.random() * (C - 6)), r = 3 + Math.floor(Math.random() * (R - 6)); if (land[I(c, r)] === 0) { candy = { x: mid(c), y: mid(r) }; break; } } }
        }
        draw(t, dt);
      },
      again() { hearts = 3; g.hearts(hearts); live = true; safe = 0.5; g.say(tr('miniOnward')); },
    };
  }
})(window.Mini);
