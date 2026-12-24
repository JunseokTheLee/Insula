// Same pictures (2026-12-24) — one of the mini games, see js/mini-core.js.
// Every artwork lies there twice. All of them are shown for a moment and
// turned over; then two cards at a time. Nobody can lose, and nobody has to
// wait: a third card may be turned while two that differ still lie open.
//
// The cards are drawn on one canvas (an Android phone would otherwise make a
// layer of every card the moment it turns). What is pressed are plain,
// invisible buttons over them: for the keyboard (arrows, Enter) and for
// screen readers, which hear an artwork's title only once it has been turned.
"use strict";
(function (M) {
  const PAIRS = [6, 8, 10], EXTRA = [2, 4, 5], ALIKE = [0, 3, 6];      // by level: pairs · artworks fetched to choose from · how many of the ones most like the first
  const OVER = 44, LIP = 4, FLIP = 0.26, PEEK = 1.15, LOOK = [2.4, 2.7, 3], IDLE = 5.5;      // px; seconds
  const TWIN = 7;                   // ΔE: nearer than this they cannot be told apart, so only one of them plays
  const BACKS = [['#ffd6d3', '#f0b0ac', 'heart'], ['#cde9f3', '#9bcde0', 'flower'], ['#ffe9ae', '#edc668', 'cat'], ['#cfecd2', '#a0d0a8', 'sprout'], ['#e4d9f6', '#bfade1', 'sparkle']];
  const CONFETTI = ['#ff9b82', '#ffd97a', '#a0d0a8', '#9bcde0', '#bfade1'];

  // The site's own stickers (css/hall-icons.css), as pictures a canvas can draw.
  let stickers = null;
  function sticker(name) {
    const e = document.createElement('span'); e.className = 'hi-' + name; document.body.append(e); const u = getComputedStyle(e).getPropertyValue('--hi').trim(); e.remove();
    const i = new Image(); i.src = u.replace(/^url\(["']?|["']?\)$/g, '').replace(/viewBox/, "width='144' height='144' viewBox"); return i;
  }
  const box = (x, px, py, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(px, py, w, h, r) : x.rect(px, py, w, h); };
  function short(t) { let n = 0, out = ''; for (const c of t) { if ((n += c > '\u2e80' ? 1 : 0.6) > 11) return out.trim() + '…'; out += c; } return out; }      // one line on a small phone

  M.add('match', { foot: 0, create });
  function create(g) {
    const P = M.paint, { level, calm, board } = g, room = g.room(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)); if (!stickers) stickers = BACKS.map(b => sticker(b[2]));
    let alive = true, phase = 'wait', cards = [], arts = [], S = 0, gap = 9, cols = 0, W = 0, H = 0, fx = null, x = null, d = 1, dirty = 3;
    let clock = 0, open = [], judge = 0, shut = 0, idle = 0, turns = 0, found = 0, streak = 0, bits = [], pops = P.pops(40), popping = 0;
    const told = document.createElement('span'); told.className = 'sr-only'; told.setAttribute('aria-live', 'polite');

    // ---- the table ----
    // As many columns as make the largest cards.
    function lay(n) {
      const all = n * 2; let best = null; gap = n > 6 ? 8 : 10;
      for (let c = 2; c <= 7; c++) { if (all % c) continue; const r = all / c, s = Math.floor(Math.min(112, (room.w - gap * (c - 1)) / c, (room.h - gap * (r - 1) - LIP) / r)); if (!best || s > best.s) best = { c, r, s }; }
      cols = best.c; S = best.s; W = cols * S + gap * (cols - 1); H = best.r * S + gap * (best.r - 1) + LIP; board.style.width = W + 'px'; board.style.height = H + 'px'; board.replaceChildren();
      fx = P.layer(board, W, H, { over: OVER }); x = fx.ctx; d = Math.min(2, window.devicePixelRatio || 1); board.append(told);
      cards = Array.from({ length: all }, (_, i) => {
        const c = i % cols, r = (i - c) / cols, b = document.createElement('button'); b.type = 'button'; b.style.cssText = `left:${c * (S + gap)}px;top:${r * (S + gap)}px;width:${S}px;height:${S}px`; board.append(b);
        return { i, b, x: c * (S + gap) + S / 2, y: r * (S + gap) + S / 2, back: (c + r * 2) % BACKS.length, art: null, up: false, f: 0, late: 0, born: calm ? 1 : -0.035 * (c + r), hop: 0, no: 0, hint: 0, seen: false, found: false, since: 0 };
      });
      cards.forEach(label); dirty = 3;
    }
    const title = a => a.work.art_title || tr('miniUntitled');
    function label(c) { c.b.setAttribute('aria-label', tr(c.found ? 'miniMatchCardDone' : c.up && phase !== 'look' ? 'miniMatchCardUp' : 'miniMatchCard', { n: c.i + 1, title: c.art ? title(c.art) : '' })); }

    // ---- the artworks ----
    // Later rounds: some that resemble the first one. Two photographs of one artwork never.
    function choose(more, need) {
      const sign = i => P.grid(i, 5, 5, P.crop(i, 100, 100), true), far = (p, q) => p.reduce((s, l, i) => s + P.far(l, q[i]), 0) / p.length, tint = i => P.grid(i, 2, 2, P.crop(i, 100, 100), true);
      const own = { work: g.work, img: g.img, s: sign(g.img), t: tint(g.img) }, out = [own]; let rest = more.map(m => ({ ...m, s: sign(m.img), t: tint(m.img) }));
      const put = m => { if (out.length < need && out.every(o => far(o.s, m.s) > TWIN)) out.push(m); };
      const near = [...rest].sort((a, b) => far(a.t, own.t) - far(b.t, own.t)).slice(0, ALIKE[level]); near.forEach(put); rest.filter(m => !near.includes(m)).forEach(put);
      return out;
    }
    function front(img) {           // the whole card with its paper edge, once
      const c = document.createElement('canvas'), x = c.getContext('2d'), e = Math.max(3, S * 0.045), k = P.crop(img, S - e * 2, S - e * 2); c.width = c.height = Math.round(S * d); x.scale(d, d);
      box(x, 0, 0, S, S, S * 0.16); x.fillStyle = '#fffefb'; x.fill(); box(x, e, e, S - e * 2, S - e * 2, S * 0.12); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(img, k.sx, k.sy, k.sw, k.sh, e, e, S - e * 2, S - e * 2); return c;
    }
    async function deal() {
      const want = PAIRS[level]; g.say(tr('miniWait')); let more = []; try { more = await g.more(want - 1 + EXTRA[level]); } catch (e) { console.warn('mini match: other artworks not loaded'); }
      if (!alive) return; arts = choose(more, want); if (arts.length !== want) lay(arts.length);
      const mix = [...arts, ...arts].map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(p => p[1]); arts.forEach(a => { a.card = front(a.img); });
      cards.forEach((c, i) => { c.art = mix[i]; c.up = true; c.late = calm ? 0 : 0.35 + 0.035 * (i % cols + Math.floor(i / cols)); }); phase = 'look'; clock = 0; g.say(tr('miniMatchLook')); g.tone(660, 0.35, 0.12, 0.08); g.tone(784, 0.45, 0.14, 0.08);
    }

    // ---- turning ----
    function turn(c, up, late = 0) { c.up = up; c.late = late; c.since = clock; label(c); }
    function cover() { for (const c of open) turn(c, false); open = []; shut = 0; }
    function tap(c) {
      if (phase !== 'play') return; g.begin(); idle = 0; cards.forEach(k => { k.hint = 0; });
      if (c.found) { c.hop = 1; return; } if (judge) settle();
      if (open.includes(c)) {       // one of two that differ: it stays and is the first of the next two — unless it was a double click
        if (open.length === 2 && clock - c.since > 0.5) { const o = open.find(k => k !== c); turn(o, false); open = [c]; shut = 0; } return;
      }
      if (open.length === 2) cover(); turn(c, true); c.seen = true; open.push(c); g.tone(open.length === 1 ? 587 : 698, 0, 0.09, 0.1); told.textContent = title(c.art);
      if (open.length === 2) { turns++; g.count(tr('miniMatchTurns'), turns); judge = FLIP * 0.85; }
    }
    function settle() {
      judge = 0; const [a, b] = open;
      if (a.art !== b.art) { streak = 0; a.no = b.no = 1; shut = PEEK; g.tone(277, 0, 0.14, 0.09); g.say(tr('miniMatchNo')); return; }
      open = []; found++; streak++; a.found = b.found = true; a.hop = b.hop = 1; label(a); label(b); g.pct(found / arts.length); burst(a); burst(b);
      g.tune(streak > 1 ? [0, 4, 7, 12] : [0, 4, 7], 0, 0.07); if (streak > 1) { g.tune([Math.min(24, 12 + streak * 2)], 0.3, 0.1); pops.add(tr('miniMatchCombo', { n: streak }), clamp((a.x + b.x) / 2, Math.min(W / 2, 92), Math.max(W / 2, W - 92)), clamp((a.y + b.y) / 2, 60, H - 10)); popping = 1; }
      g.say(tr('miniMatchFound', { title: short(title(a.art)) })); if (found === arts.length) done();
    }
    function done() {
      phase = 'done'; g.say(tr('miniMatchAll')); cards.forEach(c => { c.wave = 0.35 + 0.05 * (c.i % cols + Math.floor(c.i / cols)); });
      g.win({ stars: turns <= Math.ceil(arts.length * 1.75) ? 3 : turns <= arts.length * 2.7 ? 2 : 1, works: arts.slice(1).map(a => a.work) });
    }
    // Standing still: the partner of the open card, or a pair already seen, stirs.
    function help() {
      idle = 0; const left = cards.filter(c => !c.found), pair = open.length === 1 ? left.filter(c => c.art === open[0].art && c !== open[0]) : (() => { const a = left.find(c => c.seen && left.some(k => k !== c && k.seen && k.art === c.art)) || left.find(c => c.seen) || left[0]; return left.filter(c => c.art === a.art); })();
      pair.forEach(c => { c.hint = 1; }); g.say(tr(pair.length > 1 ? 'miniMatchHintTwo' : 'miniMatchHint'));
    }
    function burst(c) { for (let i = 0; i < (calm ? 0 : 9); i++) { const q = i * 0.7 + Math.random() * 0.4, v = S * (0.9 + Math.random() * 0.9); bits.push({ x: c.x, y: c.y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - 40, t: 0, c: CONFETTI[i % 5], r: 3.5 + Math.random() * 3 }); } }

    // ---- the hand and the keyboard ----
    let pressed = 0; const of = e => { const b = e.target.closest && e.target.closest('button'); return b && cards.find(c => c.b === b); };
    g.listen('pointerdown', e => { const c = of(e); if (c && !e.button) { pressed = e.timeStamp; tap(c); } });
    g.listen('pointerup', e => { pressed = e.timeStamp; });
    g.listen('click', e => { const c = of(e); if (c && (!pressed || e.timeStamp - pressed > 400)) tap(c); });      // the keyboard, a screen reader
    g.keys(key => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[key]; if (!step) return false; const at = cards.findIndex(c => c.b === document.activeElement);
      const to = at < 0 ? 0 : at + step; if (to < 0 || to >= cards.length || (Math.abs(step) === 1 && at >= 0 && Math.floor(to / cols) !== Math.floor(at / cols))) return true; cards[to].b.focus({ preventScroll: true }); return true;
    });

    // ---- the picture ----
    const ease = k => k * k * (3 - 2 * k);
    function move(dt) {             // → true while anything is moving
      let busy = false; const down = (c, key, s) => { if (c[key] > 0) { c[key] = Math.max(0, c[key] - dt / s); busy = true; } };
      for (const c of cards) {
        if (c.born < 1) { c.born = Math.min(1, c.born + dt * 3.2); busy = true; }
        if (c.wave > 0 && (c.wave -= dt) <= 0) { c.hop = 1; busy = true; } else if (c.wave > 0) busy = true;
        if (c.late > 0) { c.late -= dt; busy = true; } else if (c.f !== +c.up) { c.f = calm ? +c.up : clamp(c.f + (c.up ? dt : -dt) / FLIP, 0, 1); busy = true; }
        down(c, 'hop', 0.45); down(c, 'no', 0.4); down(c, 'hint', 2.6);
      }
      if (bits.length) { busy = true; bits = bits.filter(b => { b.t += dt / 0.75; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; return b.t < 1; }); }
      if (popping > 0) { popping -= dt; busy = true; } return busy;
    }
    function card(c) {
      if (c.born <= 0) return; const pop = calm ? 1 : 1 + Math.sin(Math.min(1, c.born) * Math.PI) * 0.12, turning = Math.sin(c.f * Math.PI), wide = Math.max(0.02, Math.abs(Math.cos(c.f * Math.PI))), face = c.f > 0.5, h = S / 2;
      const stir = c.hint && !calm ? Math.sin((1 - c.hint) * 34) * 0.075 * Math.min(1, c.hint * 3) : 0, no = c.no && !calm ? Math.sin(c.no * 22) * 4 * c.no : 0, hop = c.hop && !calm ? Math.sin(c.hop * Math.PI) * 11 : 0, k = Math.min(1, c.born * 1.3) * pop * (1 + 0.07 * turning) * (c.found && !hop ? 0.965 : 1);
      x.save(); x.translate(c.x + no, c.y - hop - turning * 5); x.rotate(stir); x.scale(k * wide, k); const [bg, lip] = BACKS[c.back];
      box(x, -h, -h + LIP, S, S, S * 0.16); x.fillStyle = face ? (c.found ? '#e9b548' : '#e8cfa8') : lip; x.fill();
      if (face) { if (c.found) { box(x, -h, -h, S, S, S * 0.16); x.fillStyle = '#ffd97a'; x.fill(); } if (c.art) x.drawImage(c.art.card, -h, -h, S, S); if (c.found) { box(x, -h + 1.75, -h + 1.75, S - 3.5, S - 3.5, S * 0.15); x.strokeStyle = '#ffd97a'; x.lineWidth = 3.5; x.stroke(); } }
      else {
        box(x, -h, -h, S, S, S * 0.16); x.fillStyle = bg; x.fill(); const e = S * 0.075; box(x, -h + e, -h + e, S - e * 2, S - e * 2, S * 0.1); x.strokeStyle = '#fffdf7'; x.lineWidth = 2; x.lineCap = 'round'; x.setLineDash([5, 5]); x.stroke(); x.setLineDash([]);
        const p = stickers[c.back], z = S * 0.5; if (p.complete && p.naturalWidth) x.drawImage(p, -z / 2, -z / 2, z, z);
      }
      if (c.hint) { x.globalAlpha = Math.min(1, c.hint * 4); box(x, -h - 1, -h - 1, S + 2, S + 2, S * 0.17); x.strokeStyle = '#e5603f'; x.lineWidth = 4; x.stroke(); }
      x.restore();
    }
    function draw(dt) {
      fx.clear(); const high = c => (c.hop || c.no || c.hint || (c.f > 0 && c.f < 1) ? 1 : 0); for (const c of cards) if (!high(c)) card(c); for (const c of cards) if (high(c)) card(c);
      for (const b of bits) { x.globalAlpha = b.t > 0.6 ? (1 - b.t) / 0.4 : 1; x.fillStyle = b.c; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill(); } x.globalAlpha = 1; pops.draw(x, dt);
    }

    lay(PAIRS[level]); g.count(tr('miniMatchTurns'), 0); deal().catch(e => console.error('mini match error:', e));
    return {
      get state() { return { phase, cards, open, turns, found, arts, clock, streak }; },
      frame(t, dt) {
        clock += dt;
        if (phase === 'look' && clock > LOOK[level] + (calm ? 0 : 0.6)) { phase = 'play'; clock = 0; cards.forEach(c => turn(c, false, calm ? 0 : 0.03 * (c.i % cols + Math.floor(c.i / cols)))); g.say(tr('miniMatchStart')); g.tone(587, 0, 0.1, 0.08); g.tone(494, 0.1, 0.12, 0.08); }
        if (phase === 'play') { if (judge && (judge -= dt) <= 0) settle(); if (shut && (shut -= dt) <= 0) cover(); if (!shut && !judge && (idle += dt) > IDLE) help(); }
        if (move(dt) || stickers.some(s => !s.complete)) dirty = 3; if (dirty > 0) { dirty--; draw(dt); }
      },
      again() {}, dispose() { alive = false; },
    };
  }
})(window.Mini);
