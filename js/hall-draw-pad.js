// Hall.drawPad — the sheet one draws on, over the whole screen, made for a finger on a phone (2027-01-01). The agreement: js/hall-draw-plan.js.
// Needs hall-draw-plan.js, hall-draw-ink.js (the strokes themselves), the i18n file; js/hall-draw-data.js (keepDraft) is used if it is there.
// Styles: css/hall-draw.css (.halldr). It asks nothing of any server and knows nothing of the hall in 3D.
//
// Hall.drawPad.create({ mount, sound, say, reduced }) -> pad
//   pad.open({ strokes, palette, title, onSave, onDone, onClose })      palette: ['#rrggbb', …] the colours I have gathered, newest first
//        onSave(strokes, { leaving }) -> Promise<bool>    only when something has changed. leaving false: the cross was pressed, and the pad waits; when it fails, a card says so and
//                                     offers to try again or to go all the same. leaving true: the page is going away or out of sight: nobody waits
//                                     No answer for PATIENCE: one may go, and the drawing stays in this browser. An answer that comes later than that is nobody's any more
//        onDone(strokes, { signal }) -> Promise<bool>      "finished". The pad is locked meanwhile, so that whoever wants to ask something can. true: it closes by itself. false: it stays as it is.
//                                     No answer for PATIENCE, and one goes on drawing: signal is aborted. What was asked for may still come about; the sheet stays open and goes on by itself
//        onClose({ kept })                     once, however it was closed. kept: a promise of whether this browser has what was drawn last (true as well when nothing was)
//   pad.close() -> Promise       saves once if need be (leaving: true, for no card will ask again) and is gone, whatever became of that (this browser has the drawing, too) · pad.back() -> true: something inside was open and is shut now
//   pad.isOpen · pad.debug (localhost)
//
// HOW IT STAYS QUICK. Under the finger only ONE canvas is ever drawn on, a few points at a time, once a frame. There are two: the whole sheet, as large as it is on the screen, and, while
// enlarged, a glass over it that shows the visible part at the full sharpness of the screen. During a pinch nothing is drawn at all: the sheet is moved and scaled by the compositor; when the
// fingers rest the glass is painted again bit by bit, and until it is ready one sees (and draws on) the sheet below. Whichever of the two was not drawn on gets the stroke afterwards.
// UNDO. After every stroke each canvas notes how it looks (Hall.drawInk's snapshots share what has not changed). The oldest are forgotten when they get too many bytes; going back further
// than that paints the sheet anew behind the scenes: what one sees stays until that is done.
// FINGERS. A first finger draws nothing until it has moved a little or has stood for WAIT: so neither a pinch whose fingers land one after the other nor a palm leaves a dot.
"use strict";
(function (H) {
  const P = H.drawPlan; if (!P) return;
  const { SIDE, WIDTHS, BASE } = P, { min, max, hypot, round, floor, ceil, abs, exp, PI } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // As they lie there, and as the keys 1 … 6 take them: what rubs out comes last. P.TOOLS has the order of the numbers that are stored.
  // (can: the moment a new version goes out, an older file with the strokes may have come along that does not know the last tool yet.)
  const can = t => t !== 'pastel' || !!(H.drawInk && H.drawInk.knows && H.drawInk.knows(t)), TOOLS = [...P.TOOLS.filter(t => t !== 'eraser' && can(t)), 'eraser'];
  const NEAR = 8, STEPS = 50, WAIT = 240, STIR = 4;            // enlarged at most; steps back; ms a finger that stands still waits; css px that count as moving
  const SLIP = 80, LATE = 300, SHORT = 26, STILL = 800;                      // ms within which a second finger always makes a pinch of it; until then only if the line is no longer than that many css px; a finger that has only stood there
  const SPARE = 400, STEP = 1.6, SKIM = 14, PALM = 30000, PATIENCE = 6000;                    // points of a stroke that the ink may add by itself (it makes two of a long step); css px between two points; so far outside the paper still counts as its edge; ms that fingers do not draw after a pen has; ms one waits for the net before there is a way out
  const PIECES = 30e6, MOST = 2048, MANY = 2.4e6, KEY = 'weavo.draw.pad';     // bytes one canvas may use for undoing; the largest sheet in pixels; no more of them on the glass
  const now = () => performance.now(), wait = ms => new Promise(done => setTimeout(done, ms)), hexOf = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''), rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c), hi = name => `<span class="hi hi-${name}" aria-hidden="true"></span>`;

  // ==================== a canvas of the drawing, and how it has come about ====================
  // view: { x, y, k } the unit at its upper left corner, pixels per unit; none: the whole sheet.
  function surface(Ink, canvas, w, h, view) {
    canvas.width = w; canvas.height = h; const front = view ? Ink.sheet(canvas, { view }) : Ink.sheet(canvas), states = new Map(), cost = new Map(); let gone = false, all = 0, part = 0;      // states: how it looked with so many strokes on it; cost: bytes that go with it
    function forget(i) { all -= cost.get(i) || 0; cost.delete(i); states.delete(i); }
    // They share what has not changed: each weighs as much as what the next stroke has painted over.
    function note(i) {
      const x = front.snapshot(), p = states.get(i - 1); forget(i); states.set(i, x); if (p) { let n = 0; for (let t = 0; t < p.tiles.length; t++) if (p.tiles[t] !== x.tiles[t]) n++; all += n * 4096 - (cost.get(i - 1) || 0); cost.set(i - 1, n * 4096); }
      while (states.size > 2 && (all > PIECES || states.size > STEPS + 1)) forget(min(...states.keys()));
    }
    const me = {
      canvas, front, view: view || { x: 0, y: 0, k: w / SIDE }, done: 0, ready: false, w, h,        // done: how many strokes are on it
      sharp: !view || !!front.view,
      seal(i) { note(i + 1); me.done = i + 1; },                 // stroke number i has just been drawn on it, bit by bit
      // The next stroke of the list, for so many ms: true when all of it is there. What has been begun goes on the next time.
      lay(list, ms) { const i = me.done, s = list[i], t = now(); if (!part) { front.n = i; front.begin({ ...s, points: [] }); part = 1; } do { front.more(s.points.slice(part - 1, part + 31)); part += 32; if (part > s.points.length) { front.end(); part = 0; me.seal(i); return true; } } while (now() - t < ms); return false; },
      undo(i) { if (part) { front.cancel(); part = 0; } if (me.done <= i) return true; const x = states.get(i); if (!x) return false; for (const k of [...states.keys()]) if (k > i) forget(k); all -= cost.get(i) || 0; cost.delete(i); front.restore(x); front.n = i; me.done = i; return true; },
      // All of it anew, a little at a time; it is shown when it is done. rest(): gives way. The list may get longer meanwhile.
      async paint(strokes, rest, keep = 12) {
        me.ready = false; if (part) { front.cancel(); part = 0; } for (const i of [...states.keys()]) forget(i); front.hold(); let t = now(); const pause = async () => { if (now() - t > 6) { await rest(); t = now(); } return gone; };
        try {
          front.clear(); for (let i = 0; i < strokes.length; i++) { const s = strokes[i]; if (i >= strokes.length - keep) note(i); front.n = i; front.begin({ ...s, points: [] }); for (let k = 0; k < s.points.length; k += 48) { front.more(s.points.slice(k, k + 48)); if (await pause()) return false; } front.end(); if (await pause()) return false; }
          note(strokes.length); me.done = strokes.length;
        } finally { if (gone) front.cancel(); front.free(); }
        me.ready = true; return true;
      },
      dispose() { gone = true; for (const i of [...states.keys()]) forget(i); },
      get bytes() { return all; }, get states() { return [...states.keys()]; },
    };
    return me;
  }

  // ==================== the pad ====================
  function create({ mount, sound, say = () => {}, reduced = false }) {
    const Ink = H.drawInk, el = document.createElement('section'); el.className = 'halldr'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    const btn = (cls, name, attrs = '', inner = '') => `<button type="button" class="${cls}" aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}" ${attrs}>${inner}</button>`, names = tr('drawPadColors').split('|');
    el.innerHTML = `
      <header class="halldr-top">
        ${btn('h-round halldr-close', tr('drawPadClose'), '', hi('close'))}
        <div class="halldr-steps">${btn('h-round halldr-undo', tr('drawPadUndo'), 'disabled', hi('d-undo'))}${btn('h-round halldr-redo', tr('drawPadRedo'), 'disabled', hi('d-redo'))}</div>
        <button type="button" class="h-btn main halldr-done" disabled>${escapeHtml(tr('drawPadDone'))}</button>
      </header>
      <div class="halldr-tools">
        <div class="halldr-kinds" role="group" aria-label="${escapeHtml(tr('drawPadTools'))}">${TOOLS.map(t => `<button type="button" class="halldr-kind" data-tool="${t}" aria-pressed="false">${hi('d-' + t)}<span>${escapeHtml(tr('drawPadTool_' + t))}</span></button>`).join('')}</div>
        <div class="halldr-wide"><div class="halldr-widths" role="group" aria-label="${escapeHtml(tr('drawPadWidths'))}">${[0, 1, 2].map(i => btn('halldr-width', tr('drawPadWidth_' + i), `data-width="${i}" aria-pressed="false"`, '<i></i>')).join('')}</div>
          <button type="button" class="h-btn small soft halldr-swap" hidden></button></div>
        <p class="halldr-label" aria-hidden="true">${escapeHtml(tr('drawPadGathered'))}</p>
        <div class="halldr-colors mine" role="group" aria-label="${escapeHtml(tr('drawPadGathered'))}"></div>
        <div class="halldr-colors base" role="group" aria-label="${escapeHtml(tr('drawPadBase'))}"></div>
      </div>
      <div class="halldr-stage">
        <canvas class="halldr-sheet" role="img"></canvas>
        <div class="halldr-glass"><canvas aria-hidden="true"></canvas></div>
        <div class="halldr-ring" aria-hidden="true"></div>
        <div class="halldr-eye" aria-hidden="true"><canvas width="176" height="176"></canvas><i></i></div>
        <p class="halldr-hint" role="status"></p>
        <button type="button" class="h-btn small halldr-fit" tabindex="-1">${hi('d-fit')}${escapeHtml(tr('drawPadFit'))}</button>
      </div>
      <div class="halldr-card" role="alertdialog" aria-labelledby="halldrCardTitle" inert><div class="h-card"><h3 id="halldrCardTitle"></h3><p></p><div class="halldr-acts">
        <button type="button" class="h-btn main" data-do="again">${escapeHtml(tr('drawPadAgain'))}</button><button type="button" class="h-btn main" data-do="out">${escapeHtml(tr('drawPadOut'))}</button><button type="button" class="h-btn" data-do="stay">${escapeHtml(tr('drawPadStay'))}</button><button type="button" class="h-btn soft" data-do="leave">${escapeHtml(tr('drawPadLeave'))}</button></div></div></div>`;
    mount.append(el);
    const $ = s => el.querySelector(s), stage = $('.halldr-stage'), paper = $('.halldr-sheet'), glass = $('.halldr-glass'), pane = glass.firstElementChild, ring = $('.halldr-ring'), eye = $('.halldr-eye'), eye2 = eye.firstElementChild.getContext('2d'), eyeRing = eye.lastElementChild, hint = $('.halldr-hint'), fitBtn = $('.halldr-fit'), card = $('.halldr-card'), undoBtn = $('.halldr-undo'), redoBtn = $('.halldr-redo'), doneBtn = $('.halldr-done'), swapBtn = $('.halldr-swap');
    const play = (name, gain) => { try { if (sound) sound.play(name, gain); } catch (e) { /* an older sound file does not have it */ } };

    eye2.arc(88, 88, 87, 0, 2 * PI); eye2.clip();
    let open = false, o = null, before = null, strokes = [], ahead = [], rev = 0, savedRev = 0, keptRev = 0, locked = false, busy = 0, turn = 0;      // ahead: undone, the next one last; rev: which state of the drawing this is
    let base = null, lens = null, lensTurn = 0, lensTimer = 0, heavy = Infinity;       // heavy: lines so many pixels wide are more than this phone can draw on the glass in time
    const room = { w: 0, h: 0, left: 0, top: 0, s: 0.3, d: 1 }, view = { z: 1, x: 0, y: 0 };         // s: css px per unit when not enlarged; d: pixels per css px. view: how much larger, and where the sheet's corner is on the stage
    const pen = { tool: 'pencil', width: Object.fromEntries(TOOLS.map(t => [t, 1])), color: BASE[0], last: 'pencil', mine: false }; let gathered = [];
    try { const k = JSON.parse(localStorage.getItem(KEY) || '{}'); if (TOOLS.includes(k.tool) && k.tool !== 'eraser') pen.tool = pen.last = k.tool; for (const t of TOOLS) if ([0, 1, 2].includes((k.width || {})[t])) pen.width[t] = k.width[t]; if (isHex(k.color)) pen.color = k.color.toLowerCase(); } catch (e) { /* as new */ }
    const remember = () => { try { localStorage.setItem(KEY, JSON.stringify({ tool: pen.last, width: pen.width, color: pen.color })); } catch (e) { /* not kept */ } };
    const scale = () => room.s * view.z, unit = (x, y) => [(x - view.x) / scale(), (y - view.y) / scale()], widthOf = () => WIDTHS[pen.tool][pen.width[pen.tool]];

    // ---------- how full the sheet is ----------
    let points = 0, full = 0, bytesAt = 0, perPoint = 2.4 / P.BYTES, counting = false, told = 0;                  // full: as counted when there were bytesAt points; perPoint: what one more costs, by this drawing
    const guess = () => max(strokes.length / P.STROKES, points / P.POINTS, full + max(0, points - bytesAt) * perPoint), leftFor = () => min(P.POINTS - points, floor((1 - guess()) / (4 / P.BYTES)), strokes.length >= P.STROKES ? 0 : P.POINTS_STROKE - SPARE);      // (4: what a point costs at the very most)
    async function count() {
      if (counting || !open) return; const g = guess(), step = g > 0.85 ? 0.01 : 0.06; if (abs(points - bytesAt) * perPoint < step) return; counting = true; const list = strokes.slice(), n = points, mark = turn;
      try { const r = await Ink.write(list); if (r && mark === turn) { full = r.full; bytesAt = n; if (r.bytes && n > 200) perPoint = clamp(r.bytes / n / P.BYTES, 0.6 / P.BYTES, 4 / P.BYTES); tellFull(); } } catch (e) { console.error('hall draw pad error:', e); } finally { counting = false; }
    }
    function tellFull() { const g = guess(), is = leftFor() < 24 ? 2 : g >= 0.9 ? 1 : 0; if (is === told) return; told = is; words(); }

    // ---------- the one line of words ----------
    let passing = null, passTimer = 0, hinted = true, drawn = 0;
    // The hint is there until two fingers have been used, but in no more than three visits, and not for long: it lies on the sheet.
    function seen() { try { localStorage.setItem(KEY + '.hint', String(1 + (Number(localStorage.getItem(KEY + '.hint')) || 0))); } catch (e) { /* shown again */ } }
    function words() {
      const t = passing || (busy ? tr('drawPadOpening') : told === 2 ? tr('drawPadFull') : told === 1 ? tr('drawPadNearly') : !hinted ? tr(matchMedia('(pointer: coarse)').matches ? 'drawPadHint' : 'drawPadHintMouse') : ''), show = !!t && !(live && !passing);
      if (t && hint.textContent !== t) hint.textContent = t; hint.classList.toggle('on', show);
    }
    function pass(t, ms = 3200) { passing = t; clearTimeout(passTimer); passTimer = setTimeout(() => { passing = null; words(); }, ms); words(); }
    function learnt() { if (hinted) return; hinted = true; try { localStorage.setItem(KEY + '.hint', '9'); } catch (e) { /* once more next time */ } words(); }

    // ==================== where the sheet lies ====================
    function measure() { const r = stage.getBoundingClientRect(); room.left = r.left; room.top = r.top; if (abs(r.width - room.w) < 0.5 && abs(r.height - room.h) < 0.5) return false; room.w = r.width; room.h = r.height; return true; }
    function layout() {
      if (!open) return; const c = room.w ? unit(room.w / 2, room.h / 2) : [SIDE / 2, SIDE / 2]; if (!measure() || room.w < 40 || room.h < 40) return; letGo(true); const m = min(room.w, room.h) < 500 ? 7 : 16;
      room.s = max(60, floor(min(room.w, room.h) - 2 * m)) / SIDE; room.d = clamp(window.devicePixelRatio || 1, 1, 3); paper.style.width = paper.style.height = room.s * SIDE + 'px'; pane.style.width = room.w + 'px'; pane.style.height = room.h + 'px';
      view.x = room.w / 2 - c[0] * scale(); view.y = room.h / 2 - c[1] * scale(); settle(); dull(); place(); sharpen(0);
    }
    function settle() { view.z = clamp(view.z, 1, NEAR); const side = SIDE * scale(); for (const [k, all] of [['x', room.w], ['y', room.h]]) { const slack = view.z > 1.001 ? min(44, all * 0.12) : 0; view[k] = side <= all - 2 * slack ? (all - side) / 2 : clamp(view[k], all - side - slack, slack); } }
    function place() { paper.style.transform = `translate3d(${view.x}px,${view.y}px,0) scale(${view.z})`; fitBtn.classList.toggle('on', view.z > 1.02); fitBtn.tabIndex = view.z > 1.02 ? 0 : -1; }
    function zoomAt(z, x, y) { z = clamp(z, 1, NEAR); const k = z / view.z; view.x = x - (x - view.x) * k; view.y = y - (y - view.y) * k; view.z = z; moved(); if (z > 1.1) learnt(); }
    function moved() { settle(); dull(); place(); sharpen(); }
    // The glass: away at once when anything moves, back when it has been painted for the place where the sheet has come to rest.
    function dull() { lensTurn++; clearTimeout(lensTimer); if (open && base && base.ready) catchUp(base); glass.classList.remove('on'); if (lens) { lens.dispose(); lens = null; } }
    function sharpen(ms = 170) { clearTimeout(lensTimer); if (!open || !base || view.z * room.s * room.d * SIDE < base.w * 1.12) return; lensTimer = setTimeout(makeLens, ms); }
    async function makeLens() {
      if (!open || !base || lens) return; if (live || pinch || busy) { sharpen(); return; } const mark = ++lensTurn, s = scale(), d = min(room.d, Math.sqrt(MANY / (room.w * room.h))), w = round(room.w * d), h = round(room.h * d); view.x = round(view.x * d) / d; view.y = round(view.y * d) / d; place();
      const mine = surface(Ink, pane, w, h, { x: -view.x / s, y: -view.y / s, k: s * d }); if (!mine.sharp) { mine.dispose(); return; } lens = mine;
      const x0 = max(0, view.x), y0 = max(0, view.y), x1 = min(room.w, view.x + SIDE * s), y1 = min(room.h, view.y + SIDE * s); Object.assign(glass.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); pane.style.transform = `translate3d(${-x0}px,${-y0}px,0)`;
      const ok = await mine.paint(strokes, async () => { do await breath(); while (live && mark === lensTurn); }, 6).catch(e => { console.error('hall draw pad error:', e); return false; }); if (mark !== lensTurn) return; if (!ok) { mine.dispose(); lens = null; return; } glass.classList.add('on');
    }
    // The ink makes its paper when it is first needed: now, not under the first line.
    function warm(f) { f.front.begin({ tool: pen.tool, color: [0, 0, 0], width: 4, points: [] }); f.front.cancel(); }
    const breath = () => new Promise(done => { const t = setTimeout(done, 40); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); done(); }, 0)); });

    // ==================== a line under the finger ====================
    // live: { id, type, tool, wait, at, x0, y0, far, x, y, t, v, s: the stroke under way, on: the surface it is on, more: points it has not had yet, out, dead, parts }
    let live = null, pinch = null, raf = 0, penAt = -1e9, penDown = false, spaceOn = false; const fingers = new Map(), queue = [];
    const from = e => ({ t: e.timeStamp, x: e.clientX - room.left, y: e.clientY - room.top, p: e.pressure });
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    function start(e) {
      const q = from(e), rub = e.pointerType === 'pen' && (e.buttons & 32); live = { id: e.pointerId, type: e.pointerType, tool: rub ? 'eraser' : pen.tool, wait: e.pointerType === 'touch', at: now(), x0: q.x, y0: q.y, far: 0, x: q.x, y: q.y, rx: q.x, ry: q.y, t: q.t, v: 0, p: q.p, s: null, on: null, more: [], out: false, dead: false, parts: 0, first: q };
      queue.length = 0; if (!live.wait) go(); mark(q); wake(); words();
    }
    // Now it is a line, or at least a dot.
    function go() { const L = live; L.wait = false; emit(L, L.first.x, L.first.y, force(L, true), true); }
    // 1 … 15; 8 is the width as it was chosen. A pen says itself how hard it is pressed; a finger is thin when quick, full when slow.
    function force(L, first) {
      if (L.tool === 'eraser') return 8; if (L.type === 'pen') return clamp(round(1 + 14 * Math.pow(clamp(L.p, 0, 1), 0.75)), 1, 15);
      const k = first ? 0.55 : clamp(L.v / 1500, 0, 1), soft = k * (2 - k), [hi1, lo] = L.tool === 'pencil' ? [10, 6] : L.tool === 'brush' ? [12, 4] : [10, 7]; return round(hi1 + (lo - hi1) * soft);
    }
    // The hand trembles more the slower it goes: the slower, the more it is smoothed, and it never lags behind by more than a few px.
    function feed(L, q) {
      const dt = (q.t - L.t) / 1000; if (dt <= 0 && q.x === L.rx && q.y === L.ry) return; const s = clamp(dt, 0.001, 0.1), d = hypot(q.x - L.rx, q.y - L.ry); L.far += d; L.v += (d / s - L.v) * (1 - exp(-s / 0.045)); L.rx = q.x; L.ry = q.y; L.t = q.t; L.p += (q.p - L.p) * (1 - exp(-s / 0.02));
      const a = 1 - exp(-2 * PI * (3.2 + 0.045 * L.v) * s); L.x += (q.x - L.x) * a; L.y += (q.y - L.y) * a; if (!L.wait) emit(L, L.x, L.y, force(L));
    }
    function emit(L, x, y, p, must) {
      if (L.dead) return; const k = scale(), [u, v] = unit(x, y), skim = SKIM / k;
      // Off the paper the line ends; where it comes back a new one begins.
      if (u < -skim || v < -skim || u > SIDE - 1 + skim || v > SIDE - 1 + skim) { if (L.s) { add(L, u, v, p, true); endPart(L); } L.out = true; return; } L.out = false; add(L, u, v, p, must || !L.s);
    }
    function add(L, u, v, p, must) {
      const a = clamp(round(u), 0, SIDE - 1), b = clamp(round(v), 0, SIDE - 1); if (!L.s && !beginPart(L)) return; const l = L.s.points, z = l[l.length - 1];
      if (z) { const d = hypot(a - z[0], b - z[1]); if (!d || (!must && d * scale() < STEP)) return; }
      const q = [a, b, p]; l.push(q); L.more.push(q); if (l.length >= L.cap) { const whole = L.cap >= P.POINTS_STROKE - SPARE; endPart(L); if (whole && beginPart(L)) { L.s.points.push(q); L.more.push(q); } else { L.dead = true; tellFull(); pass(tr('drawPadFull'), 5000); } }
    }
    function beginPart(L) {
      L.cap = leftFor(); if (L.cap < 24) { L.dead = true; tellFull(); pass(tr('drawPadFull'), 5000); return false; } const color = L.tool === 'eraser' ? P.PAPER : pen.color;
      if (L.tool !== 'eraser' && !used().has(color) && used().size >= P.COLORS_MAX - 1) { L.dead = true; pass(tr('drawPadManyColors')); return false; }
      const wide = WIDTHS[L.tool][pen.width[L.tool]], on = lens && lens.ready && glass.classList.contains('on') && wide * lens.view.k < heavy ? lens : base; if (on === base) glass.classList.remove('on'); catchUp(on); L.on = on; L.slow = 0; L.s = { tool: L.tool, color: rgbOf(color), width: wide, points: [] }; L.more = []; L.begun = false; return true;
    }
    const push = L => { if (!L.s || !L.more.length) return; const f = L.on.front, t = now(); if (!L.begun) { f.n = strokes.length; f.begin({ ...L.s, points: [] }); L.begun = true; } f.more(L.more); L.more = []; if (L.on === lens && now() - t > 13 && ++L.slow === 5) heavy = min(heavy, L.s.width * lens.view.k * 0.95); };
    function endPart(L) { if (!L.s) return; push(L); const on = L.on; L.s = null; if (!L.begun) return; const s = on.front.end(); if (!s) return; L.parts++; const i = strokes.length; strokes.push(s); points += s.points.length; ahead = []; on.seal(i); changed(); if (++drawn === 4 && !hinted) { hinted = true; seen(); words(); } }
    function used() { if (used.at !== rev) { used.at = rev; used.set = new Set(strokes.filter(s => s.tool !== 'eraser').map(s => hexOf(s.color))); } return used.set; }
    function letGo(keep) {
      const L = live; if (!L) return; live = null; queue.length = 0; hideMark(); if (L.wait) { if (!keep) { live = L; go(); live = null; endPart(L); } words(); return; }        // a tap: a dot
      if (keep !== 'drop') { if (!L.out && L.s) { push(L); add(L, ...unit(L.rx, L.ry), force(L), true); } endPart(L); } else undoLive(L); words(); idle();
    }
    // What has been begun was not meant: the pixels come back, as if nothing had been there.
    function undoLive(L) { if (L.s && L.begun) L.on.front.cancel(); L.s = null; while (L.parts-- > 0) step(-1, true); }
    const slipped = L => { const age = now() - L.at; return L.wait || age < SLIP || (age < LATE && L.far < SHORT) || (age < STILL && L.far < STIR); };

    function tick() {
      raf = 0; if (!open) return; const t0 = now(), fed = queue.length;
      if (pinch) { const [a, b] = pinch.ids.map(id => fingers.get(id)); if (a && b) { const d = max(20, hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, z = clamp(pinch.z * d / pinch.d, 1, NEAR), k = z / pinch.z; view.z = z; view.x = mx - (pinch.mx - pinch.x) * k; view.y = my - (pinch.my - pinch.y) * k; moved(); if (z > 1.1) learnt(); } }
      if (live) {
        const L = live; for (const q of queue) { if (live !== L) break; feed(L, q); } queue.length = 0; if (L.wait && (L.far > STIR && now() - L.at > 24 || now() - L.at > WAIT)) { go(); emit(L, L.x, L.y, force(L)); }
        push(L); if (live) mark(L); wake();
      }
      if (pad.onTick) pad.onTick(now() - t0, fed);
    }

    // ---------- where the brush is, for a fingertip hides it ----------
    function mark(q) {
      const L = live, r = (WIDTHS[L ? L.tool : pen.tool][pen.width[L ? L.tool : pen.tool]] * scale()) / 2, x = L ? L.x : q.x, y = L ? L.y : q.y, rub = (L ? L.tool : pen.tool) === 'eraser', show = !L || rub || view.z > 1.05; ring.classList.toggle('on', show && !(L && L.wait));
      if (show) ring.style.transform = `translate3d(${x - 100}px,${y - 100}px,0) scale(${max(3, r) / 100})`;
      const look = L && L.type === 'touch' && !L.wait && show; eye.classList.toggle('on', !!look); if (!look) return;
      // Above the finger; beside it where there is no room above.
      const up = y > 132, ex = up ? clamp(x - 44, 4, room.w - 92) : x > room.w / 2 ? x - 150 : x + 62, ey = up ? y - 128 : clamp(y - 44, 4, room.h - 92); eye.style.transform = `translate3d(${ex}px,${ey}px,0)`;
      const f = L.on || base, c = f.canvas, k = f.view.k / scale(), half = 44, [u, v] = unit(x, y), px = (u - f.view.x) * f.view.k, py = (v - f.view.y) * f.view.k; eye2.fillStyle = '#f8e8cc'; eye2.fillRect(0, 0, 176, 176); eye2.drawImage(c, px - half * k, py - half * k, 2 * half * k, 2 * half * k, 0, 0, 176, 176); eyeRing.style.transform = `scale(${min(43, max(2.5, r)) / 43})`;
    }
    function hideMark() { ring.classList.remove('on'); eye.classList.remove('on'); }

    // ==================== back and forth ====================
    const canUndo = () => strokes.length > 0 && ahead.length < STEPS;
    function changed() { rev++; rows(); tellFull(); idle(); if (rev - keptRev > 5) setTimeout(() => { if (open && rev - keptRev > 5) keep(); }, 0); }      // (somebody who hatches quickly leaves no pause)
    // The other canvas gets what the one under the finger has had; what has been drawn is kept in this browser. All of it while no finger is down.
    function catchUp(f) { while (f.done < strokes.length) f.lay(strokes, 1e9); }
    let idleTimer = 0; function idle(ms = 60) { clearTimeout(idleTimer); idleTimer = setTimeout(rest, ms); }
    function rest() {
      if (!open) return; if (live || busy) { idle(120); return; } const t = now(); for (const f of [base, lens]) while (f && f.ready && f.done < strokes.length) { f.lay(strokes, 5); if (now() - t > 5) { idle(16); return; } } if (lens && lens.ready) glass.classList.add('on');
      if (keptRev !== rev) { keep(); idle(200); return; } count();
    }
    let kept = false; function keep() { const at = rev; keptRev = at; const D = H.drawData; if (!D || !D.keepDraft) { kept = false; keeping = Promise.resolve(false); return; } try { keeping = Promise.resolve(D.keepDraft(strokes.slice())).then(r => (kept = r !== false && !(r && r.ok === false)), () => (kept = false)); } catch (e) { kept = false; keeping = Promise.resolve(false); console.error('hall draw pad error:', e); } } let keeping = null; const safe = () => kept || !keeping;      // keeping: whether the last one has been kept, a promise; null: nothing has been drawn on this page yet
    async function step(way, quiet) {
      if (busy || locked || !open) return; if (live && !quiet) return; if (way < 0) {
        if (quiet ? !strokes.length : !canUndo()) return; const i = strokes.length - 1, s = strokes.pop(); points -= s.points.length; if (!quiet) ahead.push(s);
        let anew = false; if (!base.undo(i)) anew = true; if (lens) { if (!lens.ready || !lens.undo(i)) { dull(); sharpen(60); } } changed(); if (anew) await repaint();
      } else { if (!ahead.length || leftFor() < ahead[ahead.length - 1].points.length) return; const s = ahead.pop(); strokes.push(s); points += s.points.length; for (const f of [base, lens]) if (f && f.ready) catchUp(f); changed(); }
      if (!quiet) play('pop', 0.25);
    }
    async function repaint() { busy++; const mark1 = turn; words(); el.setAttribute('aria-busy', 'true'); try { await base.paint(strokes, breath); } finally { if (mark1 === turn) { busy--; el.removeAttribute('aria-busy'); words(); rows(); sharpen(0); } } }

    // ==================== the buttons ====================
    const swatch = (c, name) => `<button type="button" class="halldr-color" data-color="${c}" style="--c:${c}" aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}" aria-pressed="false"></button>`;
    // The colours I have gathered come first, where there is no room for both, too.
    function colours() {
      const extra = [...used()].filter(c => !BASE.includes(c) && !gathered.includes(c)), mine = [...gathered, ...extra]; $('.halldr-colors.base').innerHTML = BASE.map((c, i) => swatch(c, names[i] || c)).join(''); $('.halldr-colors.mine').innerHTML = mine.map((c, i) => swatch(c, tr('drawPadGatheredOne', { n: i + 1 }))).join('');
      if (!BASE.includes(pen.color) && !mine.includes(pen.color)) pen.color = BASE[0]; swapBtn.hidden = !mine.length; pen.mine = !!mine.length; el.classList.toggle('has-mine', !!mine.length);
    }
    function rows() {
      for (const b of el.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === pen.tool)); for (const b of el.querySelectorAll('[data-width]')) b.setAttribute('aria-pressed', String(+b.dataset.width === pen.width[pen.tool]));
      for (const b of el.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed', String(b.dataset.color === pen.color && pen.tool !== 'eraser')); el.style.setProperty('--ink', pen.tool === 'eraser' ? 'var(--h-stitch)' : pen.color); el.classList.toggle('mine', pen.mine);
      swapBtn.innerHTML = `${hi(pen.mine ? 'palette' : 'drop')}${escapeHtml(tr(pen.mine ? 'drawPadBase' : 'drawPadGathered'))}`; undoBtn.disabled = !canUndo() || !!busy; redoBtn.disabled = !ahead.length || !!busy; doneBtn.disabled = !strokes.some(s => s.tool !== 'eraser') || !!busy; paper.setAttribute('aria-label', tr('drawPadSheet', { n: strokes.length }));
    }
    function tool(t) { if (!TOOLS.includes(t)) return; pen.tool = t; if (t !== 'eraser') pen.last = t; else rubbing(); remember(); rows(); }
    // Said once in this browser: what is rubbed out is there when the drawing is played back.
    function rubbing() { try { if (localStorage.getItem(KEY + '.rub')) return; localStorage.setItem(KEY + '.rub', '1'); } catch (e) { if (rubbing.said) return; } rubbing.said = true; pass(tr('drawPadRub'), 6000); }
    function width(i) { pen.width[pen.tool] = clamp(i, 0, 2); remember(); rows(); }
    function color(c) { pen.color = c; if (pen.tool === 'eraser') pen.tool = pen.last; remember(); rows(); }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || (locked && !card.contains(b))) return;
      if (b.dataset.tool) tool(b.dataset.tool); else if (b.dataset.width) width(+b.dataset.width); else if (b.dataset.color) color(b.dataset.color); else if (b === swapBtn) { pen.mine = !pen.mine; rows(); } else if (b === undoBtn) step(-1); else if (b === redoBtn) step(1); else if (b === fitBtn) { view.z = 1; moved(); } else if (b === doneBtn) finish(); else if (b.classList.contains('halldr-close')) leave(); else if (b.dataset.do) answer(b.dataset.do);
    });

    // ==================== pointers ====================
    const penHot = () => penDown || now() - penAt < PALM;
    function down(e) {
      if (!open || locked || busy || e.target.closest('button')) return; e.preventDefault(); measure(); const type = e.pointerType;
      if (type === 'mouse') { if (e.button === 1 || e.button === 2 || spaceOn) { grab(e); return; } if (e.button) return; }
      try { stage.setPointerCapture(e.pointerId); } catch (x) { /* it is gone already */ }
      if (type === 'touch') {
        fingers.set(e.pointerId, from(e)); if (penDown) return; if (pinch) { if (fingers.size === 2) squeeze(); return; }
        if (fingers.size === 2) { if (live) { if (!slipped(live)) return; letGo('drop'); } squeeze(); return; }
        if (fingers.size > 2 || live) return; if (penHot()) { const f = fingers.get(e.pointerId); f.idle = [f.x, f.y]; return; } start(e); return;
      }
      if (type === 'pen') { penDown = true; penAt = now(); if (live && live.type === 'touch') letGo(now() - live.at < 1000 ? 'drop' : true); pinch = null; }
      if (!live) start(e);
    }
    function squeeze() { const ids = [...fingers.keys()].slice(0, 2), [a, b] = ids.map(i => fingers.get(i)); pinch = { ids, d: max(20, hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z: view.z, x: view.x, y: view.y }; hideMark(); }
    function move(e) {
      if (!open) return; if (e.pointerType === 'pen') penAt = now(); const f = fingers.get(e.pointerId); if (f) { const q = from(e); f.x = q.x; f.y = q.y; if (f.idle && !penDown && !pinch && hypot(q.x - f.idle[0], q.y - f.idle[1]) > 60) { f.idle = null; pass(tr('drawPadPen')); } }
      if (live && e.pointerId === live.id) { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (l && l.length) for (const k of l) queue.push(from(k)); else queue.push(from(e)); wake(); return; }
      if (pinch) { wake(); return; } if (drag && e.pointerId === drag.id) { view.x = drag.x + e.clientX - drag.cx; view.y = drag.y + e.clientY - drag.cy; moved(); return; } if (!live && e.pointerType !== 'touch' && !locked) { mark(from(e)); }
    }
    function up(e) {
      if (e.pointerType === 'pen') { penDown = false; penAt = now(); } const was = fingers.delete(e.pointerId); if (drag && e.pointerId === drag.id) { drag = null; return; } if (pinch && was) { if (!fingers.size) pinch = null; else if (fingers.size === 1) pinch.ids = []; else squeeze(); return; }
      if (!live || e.pointerId !== live.id) return; const L = live; if (e.type === 'pointerup') { const q = from(e); q.p = L.p; queue.push(q); } if (L.wait && queue.some(q => hypot(q.x - L.x0, q.y - L.y0) > STIR)) go(); for (const q of queue) if (live === L) feed(L, q); queue.length = 0; if (live === L) letGo(e.type !== 'pointerup');      // (taken away by the phone: what is drawn stays, a finger that was only waiting leaves nothing)
    }
    let drag = null; function grab(e) { try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } drag = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: view.x, y: view.y }; hideMark(); }
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, up); stage.addEventListener('lostpointercapture', e => { if (live && e.pointerId === live.id) up(e); });
    stage.addEventListener('pointerleave', e => { if (!live && e.pointerType !== 'touch') hideMark(); }); stage.addEventListener('contextmenu', e => e.preventDefault());
    // Safari: no magnifying glass, no zoom by tapping twice, no swipe from the edge, no pulling to reload. (If the page itself is enlarged, two fingers belong to the browser.)
    const held = e => { if (e.target.closest('button') || (e.touches.length > 1 && el.closest('.magnified')) || !e.cancelable) return; e.preventDefault(); }; for (const t of ['touchstart', 'touchmove']) stage.addEventListener(t, held, { passive: false }); for (const t of ['gesturestart', 'gesturechange', 'dragstart', 'selectstart']) el.addEventListener(t, e => e.preventDefault());
    // Wheel: a mouse enlarges; two fingers on a touchpad move, and pinch with ctrl.
    stage.addEventListener('wheel', e => { if (!open || locked || busy) return; e.preventDefault(); if (live) return; measure(); const q = from(e), one = e.deltaMode ? 30 : 1, pad1 = !e.ctrlKey && !e.deltaMode && (e.deltaX || abs(e.deltaY) < 40); if (pad1) { view.x -= e.deltaX; view.y -= e.deltaY; moved(); } else zoomAt(view.z * exp(-clamp(e.deltaY * one, -240, 240) * (e.ctrlKey ? 0.01 : 0.0022)), q.x, q.y); if (e.pointerType !== 'touch') mark(q); }, { passive: false });

    // ==================== keys ====================
    function key(e) {
      if (!open || document.querySelector('.modal-overlay.open')) return; if (locked && !card.classList.contains('on')) { e.stopPropagation(); return; } const c = e.ctrlKey || e.metaKey;
      if (e.type === 'keyup') { if (e.code === 'Space') spaceOn = false; e.stopPropagation(); return; } e.stopPropagation(); if (e.code === 'Tab') { trap(e); return; } if (e.code === 'Escape') { e.preventDefault(); if (hung) shut(); else if (!pad.back()) leave(); return; } if (card.classList.contains('on')) return;
      if (c && e.code === 'KeyZ') { e.preventDefault(); step(e.shiftKey ? 1 : -1); return; } if (c && e.code === 'KeyY') { e.preventDefault(); step(1); return; } if (c || e.altKey) return;
      const on = e.target.closest && e.target.closest('button'); if (e.code === 'Space' && !on) { spaceOn = true; e.preventDefault(); return; } const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n && TOOLS[n[1] - 1]) tool(TOOLS[n[1] - 1]); else if (e.code === 'BracketLeft') width(pen.width[pen.tool] - 1); else if (e.code === 'BracketRight') width(pen.width[pen.tool] + 1);
      else if (e.key === '+' || e.key === '=') zoomAt(view.z * 1.4, room.w / 2, room.h / 2); else if (e.key === '-') zoomAt(view.z / 1.4, room.w / 2, room.h / 2); else if (e.key === '0') { view.z = 1; moved(); } else return; e.preventDefault();
    }
    function trap(e) { const on = card.classList.contains('on'), l = [...(on ? card : el).querySelectorAll('button')].filter(b => !b.disabled && b.tabIndex >= 0 && b.getClientRects().length && (on || !card.contains(b))); if (!l.length) return; const i = l.indexOf(document.activeElement), to = e.shiftKey ? (i <= 0 ? l.length - 1 : -1) : i < 0 || i === l.length - 1 ? 0 : -1; if (to >= 0) { e.preventDefault(); l[to].focus(); } }

    // ==================== keeping, finishing, leaving ====================
    const dirty = () => rev !== savedRev;
    async function save(leaving) { if (!dirty() || !o || !o.onSave) return true; const at = rev; try { const ok = (await o.onSave(strokes.slice(), { leaving })) === true; if (ok && !late) savedRev = max(savedRev, at); return ok; } catch (e) { console.error('hall draw pad error:', e); return false; } }
    function away() { if (!open) return; letGo(true); spaceOn = false; fingers.clear(); pinch = null; penDown = false; if (keptRev !== rev) keep(); if (document.hidden || away.page) save(true); }
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); }); addEventListener('pagehide', () => { away.page = true; away(); away.page = false; }, { capture: true }); addEventListener('blur', () => { spaceOn = false; });
    function lock(is) { locked = is; el.classList.toggle('locked', is); for (const n of el.children) if (n !== card) n.inert = is; }
    function show(title, text, acts) { card.querySelector('h3').textContent = title; card.querySelector('p').textContent = text || ''; card.querySelector('p').hidden = !text; card.querySelector('.halldr-acts').hidden = !acts; for (const b of card.querySelectorAll('[data-do]')) b.hidden = !acts || !acts.includes(b.dataset.do); card.inert = false; card.classList.add('on'); if (acts) card.querySelector('[data-do]:not([hidden])').focus({ preventScroll: true }); }
    // WAITING FOR THE NET. ask: which wait this is; an answer to another one counts for nothing. hung: it has taken too long, and there is a way out ('leave' or 'finish').
    // late: a finishing that was taken back before its answer came; until it comes nobody knows whether the drawing is in the book, so nothing counts as saved.
    let ask = 0, hung = '', late = null, timers = [];
    function patience(what, ms = PATIENCE) {
      enough(); timers = [setTimeout(() => show(tr('drawPadSaving')), 350), setTimeout(() => { hung = what; show(tr('drawPadSlow'), tr(safe() ? 'drawPadSlowText' : 'drawPadSlowAll'), [safe() ? 'out' : 'leave', ...(what === 'finish' ? ['stay'] : [])]); }, ms)]; return ++ask;
    }
    function enough() { for (const t of timers) clearTimeout(t); timers = []; hung = ''; }
    function hideCard() { card.classList.remove('on'); card.inert = true; }
    async function leave() {
      if (!open || locked) return; letGo(true); if (!dirty()) { shut(); return; } lock(true); const my = patience('leave', late ? 1500 : PATIENCE); if (keptRev !== rev) keep(); if (late) await late.answer; if (my !== ask) return; const ok = await save(false); if (my !== ask) return; enough(); if (ok) { shut(); return; }
      show(tr('drawPadLost'), tr(safe() ? 'drawPadLostText' : 'drawPadLostAll'), ['again', 'stay', 'leave']);
    }
    function answer(what) { if (what === 'again') { hideCard(); lock(false); leave(); } else if (what === 'leave' || what === 'out') shut(); else { if (hung === 'finish' && job) { late = job; job.taken = true; job.control.abort(); } enough(); ask++; hideCard(); lock(false); el.focus({ preventScroll: true }); } }
    async function finish() {
      if (!open || locked || doneBtn.disabled) return; letGo(true); if (!o.onDone) return; lock(true); const mark1 = turn, my = patience('finish', late ? 1500 : PATIENCE); if (keptRev !== rev) keep();
      // (the one that was taken back first: if it is what lies here, it is finished)
      if (late) { const one = late; job = one; const ok = await one.answer; if (my !== ask) return; if (ok && one.rev === rev) { shut(); return; } }
      const one = job = { rev, taken: false, control: new AbortController(), answer: null }, list = strokes.slice(), onDone = o.onDone; one.answer = (async () => { try { return (await onDone(list, { signal: one.control.signal })) === true; } catch (e) { console.error('hall draw pad error:', e); return false; } })();
      const ok = await one.answer; if (mark1 !== turn) return;
      // Too late, and one has gone on drawing: what was finished is safe, what has come since is not, and lies in this browser again.
      if (one.taken) { if (late === one) late = null; if (ok) { savedRev = max(savedRev, one.rev); if (rev !== one.rev) { keptRev = -1; idle(200); } } return; }
      if (my !== ask) return; enough(); hideCard(); lock(false); if (ok) { savedRev = rev; shut(); } else el.focus({ preventScroll: true });
    }
    let job = null;
    function shut() {
      if (!open) return; turn++; ask++; enough(); late = job = null; open = false; clearTimeout(idleTimer); clearTimeout(passTimer); passing = null; letGo(true); dull(); hideCard(); lock(false); busy = 0; el.removeAttribute('aria-busy'); el.hidden = true; document.documentElement.classList.remove('drawing'); watch.disconnect(); removeEventListener('keydown', key, true); removeEventListener('keyup', key, true);
      if (base) { base.dispose(); base = null; } paper.width = paper.height = pane.width = pane.height = 1; const done = o; o = null; fingers.clear(); pinch = drag = null; if (before && before.isConnected) before.focus({ preventScroll: true }); before = null; strokes = []; ahead = []; if (done && done.onClose) try { done.onClose({ kept: keeping || Promise.resolve(true) }); } catch (e) { console.error('hall draw pad error:', e); }
    }
    const watch = new ResizeObserver(() => layout());

    const pad = {
      async open(options) {
        if (open) await pad.close(); o = options || {}; turn++; const mark1 = turn; open = true; before = document.activeElement; strokes = (o.strokes || []).slice(); ahead = []; points = strokes.reduce((n, s) => n + s.points.length, 0); rev = savedRev = keptRev = turn * 1e6; full = 0; bytesAt = 0; told = 0; busy = 0; passing = null; drawn = 0;
        gathered = [...new Set((o.palette || []).filter(isHex).map(c => c.toLowerCase()))].filter(c => !BASE.includes(c)).slice(0, P.GATHERED); view.z = 1; room.w = room.h = 0; hinted = true; try { hinted = Number(localStorage.getItem(KEY + '.hint')) >= 3; } catch (e) { /* shown every time */ }
        el.setAttribute('aria-label', o.title || tr('drawPadTitle')); colours(); el.hidden = false; document.documentElement.classList.add('drawing'); addEventListener('keydown', key, true); addEventListener('keyup', key, true); watch.observe(stage); layout(); rows(); words(); el.focus({ preventScroll: true });
        // As large as it is on this screen, whichever way the phone is held; no larger than the phone can bear.
        const side = clamp(ceil(max(room.s * SIDE, min(innerWidth, innerHeight) - 14) * room.d / 2) * 2, 1024, MOST); base = surface(Ink, paper, side, side); eye2.fillStyle = P.PAPER; eye2.fillRect(0, 0, 176, 176); warm(base);
        // (the glass, too, has its layers from now on, as large as the stage)
        Object.assign(glass.style, { left: 0, top: 0, width: room.w + 'px', height: room.h + 'px' }); pane.style.transform = 'translate3d(0,0,0)'; pane.width = pane.height = 8; pane.getContext('2d').fillRect(0, 0, 1, 1); if (strokes.length) await repaint(); else base.ready = true; if (mark1 !== turn) return; rows(); idle(300);
        // … and the one for what is enlarged, once it is quiet.
        for (const [ms, k] of [[900, 2], [1500, 5]]) setTimeout(() => { if (mark1 === turn && open && !live && !lens) try { const f = surface(Ink, document.createElement('canvas'), 32, 32, { x: 0, y: 0, k }); if (f.sharp) warm(f); f.dispose(); } catch (e) { /* made when it is needed */ } }, ms);
      },
      async close() { if (!open) return; if (hung) { shut(); return; } letGo(true); hideCard(); lock(true); const my = patience('leave'); if (keptRev !== rev) keep(); await Promise.race([save(true), wait(4000)]); if (my === ask) shut(); },
      back() { if (!open || hung) return false; if (card.classList.contains('on') && !card.querySelector('.halldr-acts').hidden) { answer('stay'); return true; } return locked; },
      get isOpen() { return open; }, el,
      get debug() { return { strokes, ahead, view, room, get base() { return base; }, get lens() { return lens; }, get live() { return live; }, get pinch() { return pinch; }, get full() { return guess(); }, get pieces() { return [base, lens].map(f => f && [f.states.length, round(f.bytes / 1e5) / 10]); }, pen, step, zoomAt, get rev() { return [rev, keptRev, savedRev]; } }; },
    };
    return pad;
  }
  H.drawPad = { create };
})(window.Hall);
