// Picture bubbles (2026-12-24) — one of the mini games, see js/mini-core.js.
// The upper part of the picture is covered with bubbles in its own colours,
// each about the colour of the picture behind it. A bubble is shot up from
// below: three or more of a kind that touch are popped, whatever hung on them
// falls, and the picture comes out behind them.
//
// Press anywhere, aim, let go: the dotted line ends exactly where the bubble
// will stick. Back down below the shooter lets go without shooting. The arrow
// keys and the space bar do the same. The button swaps it with the next one.
//
// The colours of a picture may be hard to tell apart for some, so every
// colour also has a mark of its own.
"use strict";
(function (M) {
  const N = 10, OVER = 14, BELOW = 116;          // bubbles in a row; room round the board and below it, px
  const COLOURS = [4, 4, 5], SHOTS = [32, 38, 44], ROWS = 8;       // by level · rows at the start
  const MIX = 0.3;                  // of the bubbles have any colour, not that of the picture there
  const CAP = 6;                    // no larger group of one colour at the start
  const REST = 8;                   // this few left and the picture is found
  const BIG = 10, RUN = 4;          // a rainbow bubble for so many at once, and for every so many hits in a row
  const MORE = 10;                  // bubbles to carry on with after running out
  const SPEED = 1050, STEP = 3;     // px/s of a shot; its path is worked out this many px at a time
  const FLAT = 0.16;                // rad: no lower than this to either side
  const INK = '#5a3f30', MILK = '#fffdf7', RAINBOW = ['#ff9b82', '#ffd97a', '#cfecd2', '#cde9f3', '#e4d9f6'];
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];

  // One mark per colour, drawn about 0,0 in a bubble of radius 18: heart, star, flower, drop, moon.
  const MARKS = [
    c => { c.moveTo(0, 8); c.bezierCurveTo(-13, -1, -7, -10, 0, -4); c.bezierCurveTo(7, -10, 13, -1, 0, 8); },
    c => { for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 4.2 : 9.5; c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); },
    c => { for (let i = 0; i < 5; i++) { const q = i * 1.2566 - 1.57, x = Math.cos(q) * 5, y = Math.sin(q) * 5; c.moveTo(x + 4, y); c.arc(x, y, 4, 0, 7); } },
    c => { c.moveTo(0, -9.5); c.bezierCurveTo(9, 1, 7, 8, 0, 8); c.bezierCurveTo(-7, 8, -9, 1, 0, -9.5); },
    c => { c.moveTo(7, -8); c.arc(0, 0, 9, -0.9, 3.9, false); c.arc(3.5, -3.5, 7, 2.9, -0.6, true); c.closePath(); },
  ];
  const PIC = 120, RIM = 114;       // the canvas of one bubble, and the bubble in it
  // colour: [L, a, b], or null for the rainbow one
  function bubble(colour, mark) {
    const s = document.createElement('canvas'), c = s.getContext('2d'); s.width = s.height = PIC; c.translate(60, 60); c.scale(3, 3);
    c.beginPath(); c.arc(0, 0, 18, 0, 7); c.fillStyle = colour ? M.paint.css(colour) : MILK; c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
    if (colour) { c.beginPath(); mark(c); c.fillStyle = colour[0] > 62 ? 'rgba(90,63,48,.34)' : 'rgba(255,253,247,.62)'; c.fill(); }
    else {
      RAINBOW.forEach((v, i) => { c.beginPath(); c.arc(0, 0, 14 - i * 2.5, 3.5, 5.9); c.lineWidth = 2.7; c.strokeStyle = v; c.stroke(); });
      c.fillStyle = INK; for (const x of [-5, 5]) { c.beginPath(); c.arc(x, 6, 2, 0, 7); c.fill(); }
    }
    c.beginPath(); c.ellipse(-8, -9.5, 5, 3, -0.7, 0, 7); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
    return s;
  }

  M.add('bubble', { foot: 113, create });
  function create(g) {
    const { img, level, calm } = g, P = M.paint, room = g.room();
    // As high as the picture would be, but never so low that there is no room to aim. The whole of it is shown at the end.
    const W = room.w, H = Math.round(Math.max(Math.min(336, room.h), Math.min(W * img.naturalHeight / img.naturalWidth, room.h)));
    const D = W / (N + 0.5), LINE = D * 0.866, R = Math.floor((H - D) / LINE) + 1, cut = P.crop(img, W, H);
    g.board.style.width = W + 'px'; g.board.style.height = H + 'px';
    const under = document.createElement('img'); under.className = 'mini-fill'; under.alt = ''; under.src = img.src; g.board.append(under);
    const veil = P.layer(g.board, W, H, { cls: 'mini-veil' }), fx = P.layer(g.board, W, H, { over: OVER, below: BELOW }), glass = veil.ctx, x = fx.ctx;
    P.fog(glass, W, H, img, cut, { milk: 0.78 });
    const doll = document.createElement('img'); doll.className = 'mini-gunner'; doll.alt = ''; doll.src = P.doll().src;
    const swap = document.createElement('button'); swap.type = 'button'; swap.className = 'mini-other'; swap.setAttribute('aria-label', tr('miniBubbleSwapLong')); swap.innerHTML = '<span></span>'; swap.firstChild.textContent = tr('miniBubbleSwap');
    g.foot.append(doll, swap);

    // ---- the cells: every other row is half a bubble to the right ----
    const X = (r, c) => D / 2 + c * D + (r & 1 ? D / 2 : 0), Y = r => D / 2 + r * LINE, inside = (r, c) => r >= 0 && r < R && c >= 0 && c < N;
    const near = (r, c) => { const k = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c + k - 1], [r - 1, c + k], [r + 1, c + k - 1], [r + 1, c + k]].filter(p => inside(p[0], p[1])); };
    const grid = Array.from({ length: R }, () => Array(N).fill(-1));         // -1 empty, else the number of its colour
    const cells = f => { for (let r = 0; r < R; r++) for (let c = 0; c < N; c++) if (grid[r][c] >= 0) f(r, c, grid[r][c]); };
    const left = () => { let n = 0; cells(() => { n++; }); return n; };
    // All from `from` on that can be reached through cells for which may() is true.
    function spread(from, may) {
      const seen = new Set(from.map(p => p[0] * N + p[1])), q = [...from];
      for (let i = 0; i < q.length; i++) for (const p of near(q[i][0], q[i][1])) { const j = p[0] * N + p[1]; if (!seen.has(j) && may(p[0], p[1])) { seen.add(j); q.push(p); } }
      return { q, seen };
    }
    const group = (r, c, v) => spread([[r, c]], (a, b) => grid[a][b] === v).q;
    function loose() {              // what no longer hangs on anything
      const top = []; for (let c = 0; c < N; c++) if (grid[0][c] >= 0) top.push([0, c]);
      const { seen } = spread(top, (a, b) => grid[a][b] >= 0), out = []; cells((r, c) => { if (!seen.has(r * N + c)) out.push([r, c]); }); return out;
    }

    // ---- the pile: a mosaic of the picture ----
    const colours = P.palette(img, COLOURS[level]), looks = colours.map((c, i) => bubble(c, MARKS[i])), paints = colours.map(P.css); looks.rainbow = bubble(null);
    (function pile() {
      const cols = N * 2, rows = Math.ceil(H / LINE) * 2, behind = P.grid(img, cols, rows, cut), n = Math.min(ROWS, R - 3), used = colours.map(() => 0), most = n * N / colours.length * 1.35;
      for (let r = 0; r < n; r++) for (let c = 0; c < N; c++) {
        const l = behind[Math.min(rows - 1, Math.floor(Y(r) / H * rows)) * cols + Math.min(cols - 1, Math.floor(X(r, c) / W * cols))];
        const order = colours.map((p, i) => [P.far(p, l) + Math.random() * 14, i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
        let v = order.find(i => used[i] < most); if (v == null || Math.random() < MIX) v = Math.floor(Math.random() * colours.length);
        grid[r][c] = v; used[v]++;
      }
      // A wide plain background must not go in one shot: groups that are too large get other colours in between.
      for (let k = 0; k < 4; k++) for (let r = 0; r < n; r++) for (let c = 0; c < N; c++) {
        if (group(r, c, grid[r][c]).length <= CAP) continue;
        let best = grid[r][c], least = 99; colours.forEach((_, i) => { const z = group(r, c, i).length + Math.random(); if (z < least) { least = z; best = i; } }); grid[r][c] = best;
      }
    })();

    const all = left(), gun = { x: W / 2, y: H + 58 }, wait = { x: W - 34, y: H + 42 };
    let given = SHOTS[level], shots = given, cur = give(), next = give(), fly = null, aim = null, run = 0, shot = 0, live = true, hold = null, popping = [], falling = [], pops = P.pops(54);
    show(); g.say(tr(level ? 'miniBubbleThree' : 'miniBubbleStart'));

    // Only a colour that is still there.
    function give() { const have = new Set(); cells((r, c, v) => have.add(v)); const l = [...have]; return l.length ? l[Math.floor(Math.random() * l.length)] : 0; }
    const there = v => grid.some(row => row.includes(v));
    function show() { g.count(tr('miniBubbleLeft'), shots, shots <= 5); g.pct(1 - Math.min(all, left()) / all); }

    // ---- a shot ----
    // The whole way of it at this angle, and the cell it comes to rest in (null: there is none left down here).
    function path(q) {
      let px = gun.x, py = gun.y, vx = Math.cos(q) * STEP; const vy = Math.sin(q) * STEP, pts = [[px, py]];
      for (let i = 0; i < 1500; i++) {
        px += vx; py += vy; if (px < D / 2 || px > W - D / 2) { vx = -vx; px = Math.max(D / 2, Math.min(W - D / 2, px)); } pts.push([px, py]);
        const row = Math.round((py - D / 2) / LINE), rows = [row - 1, row, row + 1], away = (r, c) => Math.hypot(X(r, c) - px, Y(r) - py);
        if (py > D / 2 && !rows.some(r => r >= 0 && r < R && grid[r].some((v, c) => v >= 0 && away(r, c) < D * 0.84))) continue;
        let cell = null, best = D * 1.2;
        for (const r of rows) for (let c = 0; c < N; c++) if (inside(r, c) && grid[r][c] < 0) { const z = away(r, c); if (z < best && (r === 0 || near(r, c).some(p => grid[p[0]][p[1]] >= 0))) { best = z; cell = [r, c]; } }
        return { pts, cell };
      }
      return { pts, cell: null };
    }
    function fire(q) {
      if (!live || fly || shots <= 0 || cur == null) return; g.begin(); shots--; shot++;
      fly = { ...path(q), i: 0, v: cur }; cur = null; show(); g.tone(300, 0, 0.12, 0.16); g.tone(480, 0.03, 0.1, 0.1);
    }
    function wipe(px, py) {
      const s = glass.createRadialGradient(px, py, D * 0.42, px, py, D * 0.86); s.addColorStop(0, '#000'); s.addColorStop(1, 'rgba(0,0,0,0)');
      glass.globalCompositeOperation = 'destination-out'; glass.fillStyle = s; glass.beginPath(); glass.arc(px, py, D * 0.86, 0, 7); glass.fill(); glass.globalCompositeOperation = 'source-over';
    }
    function land() {
      const { cell, v } = fly; fly = null; let hit = [], drop = [];
      if (cell) {
        const [r, c] = cell;
        if (v === 'rainbow') { hit = [cell]; cells((a, b) => { if (Math.hypot(X(a, b) - X(r, c), Y(a) - Y(r)) < D * 2.1) hit.push([a, b]); }); }
        else { grid[r][c] = v; const same = group(r, c, v); if (same.length > 2) hit = same; }
        hit.forEach(([a, b], i) => { popping.push({ x: X(a, b), y: Y(a), v: grid[a][b] < 0 ? 'rainbow' : grid[a][b], t: -i * 0.035 }); grid[a][b] = -1; });
        if (hit.length) drop = loose();
        drop.forEach(([a, b], i) => { falling.push({ x: X(a, b), y: Y(a), v: grid[a][b], vx: (Math.random() - 0.5) * 70, vy: -60 - Math.random() * 60, t: -0.12 - i * 0.012 }); grid[a][b] = -1; wipe(X(a, b), Y(a)); });
      }
      const n = hit.length + drop.length; let prize = false;
      if (n) {
        run++; prize = n >= BIG || run % RUN === 0;
        for (let i = 0; i < Math.min(9, hit.length); i++) g.tone(523 * 2 ** (SCALE[i] / 12), i * 0.045, 0.16, 0.17);
        if (drop.length) for (let i = 0; i < 4; i++) g.tone(880 - i * 130, 0.25 + i * 0.06, 0.14, 0.12);
        g.say(prize ? tr('miniBubbleRainbow') : drop.length > 3 ? tr('miniBubbleFall') : run > 1 ? tr('miniBubbleRun', { n: run }) : tr(['miniBubblePop', 'miniGood', 'miniWell'][shot % 3]));
        if (n >= 6) (pops = P.pops(54)).add(tr('miniBubbleMany', { n }), W / 2, H * 0.45);
      } else { run = 0; g.tone(210, 0, 0.1, 0.12); if (shot < 4) g.say(tr('miniBubbleHint')); }
      show(); if (left() <= REST) { won(); return; }
      if (shots <= 0) { lost(); return; }
      cur = prize ? 'rainbow' : next !== 'rainbow' && !there(next) ? give() : next; if (!prize || (next !== 'rainbow' && !there(next))) next = give();
      if (shots === 5) g.say(tr('miniBubbleFew'));
    }
    function won() {
      live = false; aim = hold = null; cells((r, c, v) => { falling.push({ x: X(r, c), y: Y(r), v, vx: (Math.random() - 0.5) * 90, vy: -120, t: -0.2 - Math.random() * 0.2 }); }); for (const row of grid) row.fill(-1);
      g.say(tr('miniAll')); if (calm) veil.el.style.opacity = 0; else veil.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 350, fill: 'forwards' });
      g.win({ stars: shots >= given * 0.3 ? 3 : shots >= given * 0.12 ? 2 : 1 });
    }
    function lost() { live = false; aim = hold = null; g.say(tr('miniBubbleOut')); g.lose({ title: tr('miniBubbleRest', { n: left() }), again: tr('miniBubbleMore', { n: MORE }) }); }

    // ---- the hand ----
    const clamp = q => Math.max(-Math.PI + FLAT, Math.min(-FLAT, q));
    const angle = e => { const p = g.at(e), dy = p.y - gun.y; return dy > -26 ? null : clamp(Math.atan2(dy, p.x - gun.x)); };
    g.listen('pointerdown', e => { if (hold != null || e.target.closest('button')) return; hold = e.pointerId; g.hold(e); aim = angle(e); });
    g.listen('pointermove', e => { if (hold === e.pointerId) aim = angle(e); });
    g.listen('pointerup', e => { if (hold !== e.pointerId) return; const q = aim; hold = aim = null; if (q != null) fire(q); });
    g.listen('pointercancel', e => { if (hold === e.pointerId) hold = aim = null; });
    // At the touch, not at the click: right after a quick flick of the finger a browser takes the next tap for the
    // one that stops the page, and there is no click. A click without a pointer (detail 0) is the keyboard.
    function change() { if (!live || fly || cur == null || shots < 2) return; [cur, next] = [next, cur]; g.tone(620, 0, 0.07, 0.12); g.tone(780, 0.05, 0.07, 0.12); }
    swap.onpointerdown = e => { if (!e.button) change(); }; swap.onclick = e => { if (!e.detail) change(); };
    g.keys(key => {
      if (key === 'ArrowLeft' || key === 'ArrowRight') { aim = clamp((aim == null ? -Math.PI / 2 : aim) + (key === 'ArrowLeft' ? -0.04 : 0.04)); return true; }
      if (key === ' ') { if (aim != null) fire(aim); return true; } return false;
    });

    // ---- the picture ----
    const put = (v, px, py, size = D) => { const z = size * PIC / RIM; x.drawImage(looks[v], px - z / 2, py - z / 2, z, z); };
    const ring = (px, py, r) => { x.beginPath(); x.arc(px, py, r, 0, 7); };
    function draw(t, dt) {
      fx.clear(); cells((r, c, v) => put(v, X(r, c), Y(r)));
      if (aim != null && !fly && live && cur != null) {
        const { pts, cell } = path(aim); x.fillStyle = MILK; x.strokeStyle = INK; x.lineWidth = 1.5;
        for (let i = 11 + (calm ? 0 : Math.floor(t * 0.02) % 7); i < pts.length; i += 7) { ring(pts[i][0], pts[i][1], 3.4); x.fill(); x.stroke(); }
        if (cell) { const px = X(cell[0], cell[1]), py = Y(cell[0]); x.globalAlpha = 0.55; put(cur, px, py); x.globalAlpha = 1; ring(px, py, D / 2); x.lineWidth = 3; x.strokeStyle = MILK; x.stroke(); }
      }
      if (live && shots > 1) put(next, wait.x, wait.y, D * 0.95);
      if (live && cur != null) put(cur, gun.x, gun.y, D * 1.26 * (calm ? 1 : 1 + Math.sin(t * 0.005) * 0.03));
      if (fly) { const p = fly.pts[Math.min(fly.pts.length - 1, Math.floor(fly.i))]; put(fly.v, p[0], p[1]); }
      popping = popping.filter(p => {
        p.t += dt; if (p.t < 0) { put(p.v, p.x, p.y); return true; } if (!p.wiped) { p.wiped = true; wipe(p.x, p.y); }
        const k = p.t / 0.32; if (k >= 1) return false; x.globalAlpha = 1 - k; if (k < 0.45) put(p.v, p.x, p.y, D * (1 + k * 0.7));
        x.fillStyle = p.v === 'rainbow' ? '#ffd97a' : paints[p.v]; x.strokeStyle = INK; x.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) { const q = i * 1.047 + 0.4, z = D * (0.35 + k * 0.75); ring(p.x + Math.cos(q) * z, p.y + Math.sin(q) * z, 4.5 * (1 - k) + 0.5); x.fill(); x.stroke(); }
        x.globalAlpha = 1; return true;
      });
      falling = falling.filter(p => {
        p.t += dt; if (p.t < 0) { put(p.v, p.x, p.y); return true; } p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        x.globalAlpha = Math.max(0, Math.min(1, (H + 110 - p.y) / 70)); put(p.v, p.x, p.y); x.globalAlpha = 1; return p.y < H + 110;
      });
      pops.draw(x, dt);
    }

    return {
      get state() { return { W, H, D, R, N, grid, colours, shots, shot, cur, next, fly, live, gun, left: left() }; },
      path, fire, group, loose, X, Y, swap: change, land() { if (fly) land(); },
      frame(t, dt) { if (fly) { fly.i += dt * SPEED / STEP; if (fly.i >= fly.pts.length - 1) land(); } draw(t, dt); },
      again() { shots += MORE; cur = give(); next = give(); live = true; show(); g.say(tr('miniOnward')); },
    };
  }
})(window.Mini);
