// Change places (2026-12-24) — one of the mini games, see js/mini-core.js. The
// picture is cut into twelve to twenty-five pieces and mixed. A piece dragged
// onto another changes places with it; neighbours that meet the right way
// round join, and move as one from then on. Nobody can lose.
//
// Three hands: drag a piece; or tap it and then the place it should go to;
// or the same with the arrow keys and Enter (invisible buttons over the
// canvas, which also tell a screen reader what lies where: piece 7 belongs in
// place 7). Whoever stops for a while is shown a good move.
//
// Pieces nobody can tell apart (an empty sky) are worth the same: `kind` holds
// the piece each of them stands for, and relabel() gives two of them each
// other's number whenever that lets one join its neighbours.
"use strict";
(function (M) {
  const SIZE = [[12, 16, 15], [18, 25, 20], [20, 25, 24]];      // by level: least, most, and best number of pieces
  const OVER = 44, LIFT = 12, FLY = 0.22, IDLE = 6.5, NEXT = 4;       // px, seconds: a hint after so long, and sooner once hints are being followed
  const SAME = 3.6, NEVER = 10;     // ΔE: on average, and at the worst spot, for two pieces to look the same
  const CONFETTI = ['#ff9b82', '#ffd97a', '#a0d0a8', '#9bcde0', '#bfade1'], LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8;
  let taught = false;

  M.add('swap', { foot: 96, create });
  function create(g) {
    const P = M.paint, { img, level, calm, board } = g, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), iw = img.naturalWidth, ih = img.naturalHeight;
    // The small picture to go by: below, or beside the board on a phone that lies on its side.
    const side = innerHeight < 480 && innerWidth > 640; if (side) g.foot.style.height = '0px'; const room = g.room();

    // ---- the cut: pieces as square as they come, and not too small for a finger ----
    let C = 3, R = 4, best = 1e9; for (let c = 2; c <= 10; c++) for (let r = 2; r <= 10; r++) { const n = c * r, [a, b, k] = SIZE[level]; if (n < a || n > b) continue; const z = Math.min(room.w / iw, room.h / ih), q = Math.abs(Math.log((iw / c) / (ih / r))) + Math.abs(n - k) * 0.03 + Math.max(0, 58 - Math.min(iw * z / c, ih * z / r)) * 0.03; if (q < best) { best = q; C = c; R = r; } }
    const k = Math.min(room.w / iw, room.h / ih, 1.3), cw = Math.floor(iw * k / C), ch = Math.floor(ih * k / R), W = C * cw, H = R * ch, N = C * R, d = Math.min(2, window.devicePixelRatio || 1);
    board.style.width = W + 'px'; board.style.height = H + 'px'; const fx = P.layer(board, W, H, { over: OVER }), x = fx.ctx;
    const pic = document.createElement('canvas'); pic.width = W * d; pic.height = H * d; { const p = pic.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(img, 0, 0, W * d, H * d); }
    const goal = document.createElement('div'), more = side ? 0 : clamp(room.h - H - 20, 0, 56), s = Math.min((112 + more) / iw, (side ? 150 : 64 + more) / ih); if (more) g.foot.style.height = 96 + more + 'px'; goal.className = 'mini-goalpic' + (side ? ' side' : ''); goal.innerHTML = '<div class="play-mount"><img alt=""></div><span></span>'; goal.querySelector('span').textContent = tr('miniSwapGoal');
    Object.assign(goal.querySelector('img'), { src: img.src, width: Math.round(iw * s), height: Math.round(ih * s) }); (side ? board : g.foot).append(goal);
    const told = document.createElement('span'); told.className = 'sr-only'; told.setAttribute('aria-live', 'polite'); board.append(told);
    const spots = Array.from({ length: N }, (_, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.cssText = `left:${i % C * cw}px;top:${Math.floor(i / C) * ch}px;width:${cw}px;height:${ch}px`; board.append(b); return b; });

    // Which pieces look the same.
    const kind = Array.from({ length: N }, (_, i) => i);
    {
      const F = 8, all = P.grid(img, C * F, R * F, P.whole(img), true), of = p => { const o = []; for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) o.push(all[(Math.floor(p / C) * F + j) * C * F + p % C * F + i]); return o; }, sign = kind.map(of);
      for (let p = 1; p < N; p++) for (let q = 0; q < p; q++) { if (kind[q] !== q) continue; let sum = 0, worst = 0; sign[p].forEach((l, i) => { const v = P.far(l, sign[q][i]); sum += v; worst = Math.max(worst, v); }); if (sum / (F * F) < SAME && worst < NEVER) { kind[p] = q; break; } }
    }

    // ---- the rules: at[place] = piece ----
    const next = (i, side) => (side === LEFT ? (i % C ? i - 1 : -1) : side === RIGHT ? (i % C < C - 1 ? i + 1 : -1) : side === UP ? i - C : i + C < N ? i + C : -1);      // the neighbour of a place, or of a piece in the whole picture; under 0: none
    const SIDES = [LEFT, RIGHT, UP, DOWN], back = { [LEFT]: RIGHT, [RIGHT]: LEFT, [UP]: DOWN, [DOWN]: UP };
    function links(at) { const l = new Uint8Array(N); for (let i = 0; i < N; i++) for (const s of SIDES) { const j = next(i, s); if (j >= 0 && next(at[i], s) === at[j]) l[at[i]] |= s; } return l; }      // per piece: the sides it is joined on
    function groups(at) {           // per place: the places that move with it
      const l = links(at), of = new Array(N).fill(null); for (let i = 0; i < N; i++) { if (of[i]) continue; const q = [i]; of[i] = q; for (let a = 0; a < q.length; a++) for (const s of SIDES) if (l[at[q[a]]] & s) { const j = next(q[a], s); if (!of[j]) { of[j] = q; q.push(j); } } } return of;
    }
    const range = set => { const c = set.map(i => i % C), r = set.map(i => Math.floor(i / C)); return [-Math.min(...c), C - 1 - Math.max(...c), -Math.min(...r), R - 1 - Math.max(...r)]; };
    // The set goes dc, dr on; whatever lay there moves into the places it leaves, in the same order.
    function moved(at, set, dc, dr) {
      const by = dr * C + dc, from = new Set(set), to = new Set(set.map(i => i + by)), out = at.slice();
      for (const i of set) { out[i + by] = at[i]; const t = i + by; if (!from.has(t)) { let v = t; while (to.has(v)) v -= by; out[v] = at[t]; } } return out;
    }
    function relabel(at) {
      for (let n = 0; n < 80; n++) {
        const l = links(at), where = []; at.forEach((p, i) => { where[p] = i; }); let did = false;
        for (let i = 0; i < N && !did; i++) for (const s of SIDES) {
          const j = next(i, s); if (l[at[i]] || j < 0) continue; const want = next(at[j], back[s]); if (want < 0 || want === at[i] || kind[want] !== kind[at[i]] || l[want]) continue;
          at[where[want]] = at[i]; at[i] = want; did = true; break;
        }
        if (!did) return;
      }
    }
    const count = at => links(at).reduce((n, v) => n + (v & 1) + (v >> 1 & 1) + (v >> 2 & 1) + (v >> 3), 0) / 2, right = at => at.reduce((n, p, i) => n + (kind[p] === kind[i]), 0);
    // The move that joins most and brings most home. When there is none, home is all that counts from then on: hints must never go round in a circle.
    let homeward = false;
    function good(at) {
      const c0 = count(at), r0 = right(at), all = [...new Set(groups(at))]; let top = null;
      for (const set of all) { const [a, b, c, e] = range(set); for (let dr = c; dr <= e; dr++) for (let dc = a; dc <= b; dc++) { if (!dc && !dr) continue; const n = moved(at, set, dc, dr), v = (homeward ? right(n) - r0 : count(n) - c0 + (right(n) - r0) * 0.3) - set.length * 0.02 - Math.hypot(dc, dr) * 0.01; if (!top || v > top.v) top = { v, set, dc, dr }; } }
      if (top && top.v > 0.2) return top; if (!homeward) { homeward = true; return good(at); }
      const off = all.filter(q => at[q[0]] !== q[0]).sort((p, q) => q.length - p.length)[0]; if (!off) return top; const h = at[off[0]]; return { v: 0, set: off, dc: h % C - off[0] % C, dr: Math.floor(h / C) - Math.floor(off[0] / C) };
    }
    function mix() {
      let top = null, least = 1e9; const start = Array.from({ length: N }, (_, i) => i);
      for (let n = 0; n < 160 && least > 0; n++) { const at = start.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1]); relabel(at); const v = count(at) * 2 + right(at); if (v < least && right(at) < N) { least = v; top = at; } }
      return top || start.slice(1).concat(0);
    }

    // ---- the state ----
    let at = Array.from({ length: N }, (_, i) => i), of = groups(at), flat = links(at), px = at.map(i => i % C * cw), py = at.map(i => Math.floor(i / C) * ch), fromX = px.slice(), fromY = py.slice();      // flat: the sides drawn without a gap
    let phase = 'look', clock = 0, fly = 1, slow = FLY, moves = 0, dirty = 3, hold = null, held = null, up = 0, target = null, picked = -1, hint = null, idle = 0, patience = IDLE, bits = [], bump = null, bumping = 0, shake = 0, joined = 0, news = null;
    const placeX = i => i % C * cw, placeY = i => Math.floor(i / C) * ch, label = () => spots.forEach((b, i) => b.setAttribute('aria-label', tr(i === picked ? 'miniSwapCellPicked' : 'miniSwapCell', { n: i + 1, k: at[i] + 1 }))); label();
    const pct = () => g.pct(1 - (new Set(of).size - 1) / (N - 1));
    g.count(tr('miniSwapMoves'), 0); g.say(tr('miniSwapLook'));

    function send(to, seconds = FLY) { fromX = px.slice(); fromY = py.slice(); at = to; const l = links(at); flat = flat.map((v, p) => v & l[p]); fly = calm ? 1 : 0; slow = seconds; if (calm) land(); }
    // Everything lies still: who has met whom?
    function land() {
      fly = 1; const was = flat; relabel(at); if (at.every((p, i) => kind[p] === kind[i])) at = at.map((_, i) => i); at.forEach((p, i) => { px[p] = placeX(i); py[p] = placeY(i); }); of = groups(at); flat = links(at); held = null; up = 0; label(); pct(); dirty = 3;
      if (phase === 'mix') { phase = 'play'; idle = taught ? 0 : IDLE - 3.5; joined = count(at); g.say(tr('miniSwapStart')); return; } if (phase !== 'play') return;
      const fresh = []; at.forEach((p, i) => { for (const s of [RIGHT, DOWN]) if (flat[p] & s && !(was[p] & s)) fresh.push([i, s]); }); const n = count(at), more = n > joined; joined = n; if (news) told.textContent = tr('miniSwapTold', { ...news, j: n }); news = null;
      if (fresh.length) {
        for (const [i, s] of fresh) spark(placeX(i) + (s === RIGHT ? cw : cw / 2), placeY(i) + (s === DOWN ? ch : ch / 2), s); bump = new Set(fresh.flatMap(([i]) => of[i].map(j => at[j]))); bumping = 1;
        const size = Math.max(...fresh.map(([i]) => of[i].length)); g.tune([0, 4, 7, 12, 16].slice(0, Math.min(5, 1 + fresh.length)).map(v => v + Math.min(8, Math.floor(size / 3))), 0, 0.07);
        g.say(tr(!taught ? 'miniSwapTogether' : more && size > 5 ? ['miniGood', 'miniWell', 'miniAgainOne'][moves % 3] : 'miniSwapJoin')); taught = true;
      } else { g.tone(330, 0, 0.1, 0.1); g.say(tr('miniSwapNo')); }
      if (at.every((p, i) => p === i)) won();
    }
    function won() {
      phase = 'done'; hint = null; picked = -1; hold = null; g.say(tr('miniSwapAll')); bump = new Set(at); bumping = 1; if (!calm) for (let i = 0; i < 40; i++) bits.push({ x: Math.random() * W, y: H * (0.2 + Math.random() * 0.8), vx: (Math.random() - 0.5) * 120, vy: -90 - Math.random() * 160, t: -Math.random() * 0.4, c: CONFETTI[i % 5], r: 3 + Math.random() * 4 });
      g.win({ stars: moves <= N ? 3 : moves <= N * 1.7 ? 2 : 1 });
    }
    function spark(sx, sy, s) { for (let i = 0; i < (calm ? 0 : 7); i++) { const q = Math.random() * 6.283, v = 40 + Math.random() * 70, along = (Math.random() - 0.5) * 0.8; bits.push({ x: sx + (s === DOWN ? along * cw : 0), y: sy + (s === RIGHT ? along * ch : 0), vx: Math.cos(q) * v, vy: Math.sin(q) * v - 30, t: 0, c: CONFETTI[i % 5], r: 2.5 + Math.random() * 3 }); } }

    function go(set, dc, dr) {      // set: places
      if (hint) { patience = NEXT; hint = null; } else patience = Math.min(IDLE, patience + 0.8); idle = 0; picked = -1; moves++; g.count(tr('miniSwapMoves'), moves);
      const first = set[0], piece = at[first]; held = new Set(set.map(i => at[i])); news = { k: piece + 1, n: first + dr * C + dc + 1 }; send(moved(at, set, dc, dr));
    }
    const home = () => { phase = 'play'; fly = 1; held = null; up = 0; at.forEach((p, i) => { px[p] = placeX(i); py[p] = placeY(i); }); };
    const ready = () => { if (phase === 'home') home(); if (phase !== 'play') return false; if (fly < 1) land(); return phase === 'play'; };      // a quick hand does not wait for pieces on their way
    // One place, and then another: what lies on the first goes to the second.
    function tap(i) {
      if (!ready()) return; g.begin(); idle = 0; dirty = 3;
      if (picked < 0) { picked = i; held = new Set(of[i].map(j => at[j])); g.tone(494, 0, 0.07, 0.1); g.say(tr('miniSwapPick')); label(); return; }
      const a = picked; picked = -1; held = null; if (a === i) { label(); g.tone(392, 0, 0.07, 0.07); g.say(tr('miniSwapStart')); return; }
      for (const [set, p, q] of of[a] === of[i] ? [[of[a], a, i]] : [[of[a], a, i], [of[i], i, a]]) {      // as near as the edges allow, as long as it covers the place; or the other way round
        const [l, r, t, b] = range(set), dc = clamp(q % C - p % C, l, r), dr = clamp(Math.floor(q / C) - Math.floor(p / C), t, b); if (set.includes(q - dr * C - dc) && (dc || dr) && Math.floor((q - dr * C - dc) / C) === Math.floor(q / C) - dr) { go(set, dc, dr); return; }
      }
      shake = 0.35; g.tone(233, 0, 0.12, 0.1); g.say(tr('miniSwapOut')); label();
    }

    // ---- the hand ----
    let pressed = 0;
    g.listen('pointerdown', e => {
      if (hold || e.button || !ready()) return; const p = g.at(e); if (p.x < -10 || p.y < -10 || p.x > W + 10 || p.y > H + 10) return;
      hold = { id: e.pointerId, x: p.x, y: p.y, dx: 0, dy: 0, i: clamp(Math.floor(p.y / ch), 0, R - 1) * C + clamp(Math.floor(p.x / cw), 0, C - 1), far: false, finger: e.pointerType !== 'mouse' }; g.hold(e); idle = 0;
    });
    g.listen('pointermove', e => {
      if (!hold || hold.id !== e.pointerId) return; const p = g.at(e); hold.dx = p.x - hold.x; hold.dy = p.y - hold.y; if (!hold.far) { if (Math.hypot(hold.dx, hold.dy) < 8) return; hold.far = true; picked = -1; hold.set = of[hold.i]; hold.range = range(hold.set); held = new Set(hold.set.map(i => at[i])); g.begin(); g.tone(494, 0, 0.06, 0.08); }
      aim(); dirty = 3;
    });
    // Where it would go: the nearest place inside the board, unless the hand is well outside.
    function aim() {
      const c = hold.dx / cw, r = hold.dy / ch, [a, b, t, e] = hold.range, dc = clamp(Math.round(c), a, b), dr = clamp(Math.round(r), t, e); target = Math.abs(c - dc) > 0.95 || Math.abs(r - dr) > 0.95 ? null : { dc, dr };
    }
    function drop(ok) {
      const h = hold, t = target; hold = target = null; if (!h || !h.far) return; idle = 0; dirty = 3;
      if (ok && t && (t.dc || t.dr)) { go(h.set, t.dc, t.dr); return; } if (ok && !t) { g.say(tr('miniSwapOut')); } fromX = px.slice(); fromY = py.slice(); fly = 0; slow = FLY; phase = 'home'; if (calm) fly = 1;
    }
    g.listen('pointerup', e => { pressed = e.timeStamp; if (!hold || hold.id !== e.pointerId) return; if (hold.far) drop(true); else { const i = hold.i; hold = null; tap(i); } });
    g.listen('pointercancel', e => { if (hold && hold.id === e.pointerId) drop(false); });
    g.listen('click', e => { const i = spots.indexOf(e.target); if (i >= 0 && (!pressed || e.timeStamp - pressed > 400)) tap(i); });      // the keyboard, a screen reader
    g.keys(key => {
      const s = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN }[key]; if (!s) return false; const i = spots.indexOf(document.activeElement), j = i < 0 ? 0 : next(i, s); if (j >= 0) spots[j].focus({ preventScroll: true }); return true;
    });

    // ---- the picture ----
    function shape(path, sx, sy, l, gap) {      // one piece: round where it is free, square where it is joined
      const a = l & LEFT ? 0 : gap, b = l & RIGHT ? 0 : gap, c = l & UP ? 0 : gap, e = l & DOWN ? 0 : gap, q = Math.min(cw, ch) * 0.13, free = (u, v) => (l & u || l & v ? 0 : q), r = [free(LEFT, UP), free(RIGHT, UP), free(RIGHT, DOWN), free(LEFT, DOWN)];
      path.roundRect ? path.roundRect(sx + a, sy + c, cw - a - b, ch - c - e, r) : path.rect(sx + a, sy + c, cw - a - b, ch - c - e);
    }
    function piece(p, sx, sy, l, gap) {
      const hx = placeX(p), hy = placeY(p), a = l & LEFT ? 0.6 : 0, b = l & RIGHT ? 0.6 : 0, c = l & UP ? 0.6 : 0, e = l & DOWN ? 0.6 : 0;      // a hair wider where it is joined: no seam
      if (l === 15) { x.drawImage(pic, (hx - a) * d, (hy - c) * d, (cw + a + b) * d, (ch + c + e) * d, sx - a, sy - c, cw + a + b, ch + c + e); return; }
      x.save(); x.beginPath(); shape(x, sx, sy, l, gap); if (l) { if (l & RIGHT) x.rect(sx + cw - 1, sy + (l & UP ? 0 : gap), 1.6, ch - (l & UP ? 0 : gap) - (l & DOWN ? 0 : gap)); if (l & DOWN) x.rect(sx + (l & LEFT ? 0 : gap), sy + ch - 1, cw - (l & LEFT ? 0 : gap) - (l & RIGHT ? 0 : gap), 1.6); }
      x.clip(); x.drawImage(pic, hx * d, hy * d, Math.min(cw + 1, W - hx) * d, Math.min(ch + 1, H - hy) * d, sx, sy, Math.min(cw + 1, W - hx), Math.min(ch + 1, H - hy)); x.restore();
    }
    function rim(set, dc = 0, dr = 0) {      // the outline of some places
      const o = new Set(set), p = new Path2D(); for (const i of set) { const X = placeX(i) + dc * cw, Y = placeY(i) + dr * ch, no = s => { const j = next(i, s); return j < 0 || !o.has(j); }; if (no(LEFT)) { p.moveTo(X, Y); p.lineTo(X, Y + ch); } if (no(RIGHT)) { p.moveTo(X + cw, Y); p.lineTo(X + cw, Y + ch); } if (no(UP)) { p.moveTo(X, Y); p.lineTo(X + cw, Y); } if (no(DOWN)) { p.moveTo(X, Y + ch); p.lineTo(X + cw, Y + ch); } } return p;
    }
    function line(p, color, w, dash) { x.lineCap = x.lineJoin = 'round'; x.setLineDash([]); x.strokeStyle = '#fffdf7'; x.lineWidth = w + 4; x.stroke(p); if (dash) { x.setLineDash([1, w * 2.2]); x.lineDashOffset = calm ? 0 : -clock * 22; } x.strokeStyle = color; x.lineWidth = w; x.stroke(p); x.setLineDash([]); }
    function draw(dt) {
      fx.clear(); x.save(); if (shake > 0 && !calm) x.translate(Math.sin(shake * 60) * 5 * shake / 0.35, 0); const gap = 1.7, on = p => held && held.has(p);
      const place = []; at.forEach((p, i) => { place[p] = i; });
      const big = (p, f) => { if (bump && bump.has(p) && bumping > 0 && !calm) { const g0 = phase === 'done' ? [W / 2, H / 2] : middle(of[place[p]]), z = 1 + Math.sin(bumping * Math.PI) * 0.035; x.save(); x.translate(g0[0], g0[1]); x.scale(z, z); x.translate(-g0[0], -g0[1]); f(); x.restore(); } else f(); };
      for (let p = 0; p < N; p++) if (!on(p) && !(bump && bump.has(p) && bumping > 0)) piece(p, px[p], py[p], flat[p], gap); if (bump && bumping > 0) for (const p of bump) if (!on(p)) big(p, () => piece(p, px[p], py[p], flat[p], gap));
      if (target && hold && (target.dc || target.dr)) { const o = rim(hold.set, target.dc, target.dr); x.fillStyle = 'rgba(255,253,247,.42)'; for (const i of hold.set) x.fillRect(placeX(i) + target.dc * cw, placeY(i) + target.dr * ch, cw, ch); line(o, '#e5603f', 4); }
      if (hint && !held) {
        const o = rim(hint.set), beat = calm ? 0 : Math.sin(clock * 6) * 1.2, a = middle(hint.set), b = [a[0] + hint.dc * cw, a[1] + hint.dr * ch], way = new Path2D(); line(rim(hint.set, hint.dc, hint.dr), '#e5603f', 5, true); way.moveTo(a[0], a[1]); way.lineTo(b[0], b[1]); line(o, '#ffbe3d', 5 + beat); line(way, '#5a3f30', 5, true);
      }
      if (held) {
        const list = [...held], c = list.reduce((m, p) => [m[0] + px[p] + cw / 2, m[1] + py[p] + ch / 2], [0, 0]).map(v => v / list.length), z = 1 + up * (list.length > 4 ? 0.03 : 0.07); x.save(); x.translate(c[0], c[1]); x.scale(z, z); x.translate(-c[0], -c[1]);
        const q = new Path2D(); for (const p of list) shape(q, px[p], py[p], flat[p], gap); x.save(); x.translate(0, 3 + up * 7); x.fillStyle = 'rgba(90,63,48,.26)'; x.fill(q); x.restore(); x.lineJoin = 'round'; x.strokeStyle = picked >= 0 ? '#ffbe3d' : '#fffdf7'; x.lineWidth = 9 * Math.min(1, up * 2); if (up > 0) x.stroke(q);
        for (const p of list) piece(p, px[p], py[p], flat[p], gap); x.restore();
      }
      for (const b of bits) { if (b.t < 0) continue; x.globalAlpha = b.t > 0.6 ? (1 - b.t) / 0.4 : 1; x.fillStyle = b.c; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill(); } x.globalAlpha = 1; x.restore();
    }
    const middle = set => set.reduce((m, i) => [m[0] + placeX(i) + cw / 2, m[1] + placeY(i) + ch / 2], [0, 0]).map(v => v / set.length);

    return {
      get state() { return { phase, at, C, R, cw, ch, moves, of, kind, hint, fly, picked, target, good: () => good(at), range }; },
      frame(t, dt) {
        clock += dt; let busy = false; if (phase === 'look' && clock > (calm ? 1.4 : 1.6)) { phase = 'mix'; const m = mix(); g.tone(392, 0, 0.2, 0.09); g.tone(494, 0.12, 0.2, 0.09); g.tone(587, 0.24, 0.25, 0.09); send(m, 0.75); }
        if (fly < 1) {
          busy = true; fly = Math.min(1, fly + dt / slow); const e = 1 - (1 - fly) ** 3; at.forEach((p, i) => { px[p] = fromX[p] + (placeX(i) - fromX[p]) * e; py[p] = fromY[p] + (placeY(i) - fromY[p]) * e; });
          if (fly === 1) { if (phase === 'home') home(); else land(); }
        } else if (phase === 'home') home();
        const high = hold && hold.far ? 1 : picked >= 0 ? 0.55 : 0; if (held && up !== high) { up = up < high ? Math.min(high, up + dt * 7) : Math.max(high, up - dt * 5); busy = true; }
        if (hold && hold.far) {      // under the hand, a little above a finger, and never out of sight
          const [a, b, c, e] = hold.range, X = clamp(hold.dx, a * cw - 26, b * cw + 26), Y = clamp(hold.dy - (hold.finger ? LIFT * up : 0), c * ch - 26, e * ch + 26); for (const i of hold.set) { px[at[i]] = placeX(i) + X; py[at[i]] = placeY(i) + Y; } busy = true;
        }
        if (bits.length) { busy = true; bits = bits.filter(b => { b.t += dt / 0.8; if (b.t > 0) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 240 * dt; } return b.t < 1; }); }
        if (bumping > 0) { bumping = Math.max(0, bumping - dt / 0.35); busy = true; } if (shake > 0) { shake -= dt; busy = true; }
        if (phase === 'play' && !hold && fly === 1 && !hint && (idle += dt) > patience) { hint = good(at); idle = 0; picked = -1; held = null; label(); g.say(tr('miniSwapHint')); } if (hint) busy = true;
        if (busy) dirty = 3; if (dirty > 0) { dirty--; draw(dt); }
      },
      again() {},
    };
  }
})(window.Mini);
