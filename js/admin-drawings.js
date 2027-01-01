// Admin page, "Reported drawings" (/{lang}/admin#reports): what members have drawn at the easels of the hall and somebody has
// reported. An admin looks at it, and puts it back or keeps it hidden, one at a time; nothing is deleted here. The agreement:
// js/hall-draw-plan.js. admin_drawings, admin_drawing_decide: supabase/updates/0142_drawings.sql §8, which also says what a row has.
//
// The database cannot look at the strokes, and does not say who has reported. They are drawn here by the same code as in the hall.
// What has been rubbed out or painted over is still among the strokes, and everybody can have a drawing played back: so can an admin,
// with "How it was drawn", and is told to.
//
// Needs supabase-client.js, common.js, auth.js, hall-draw-plan.js and hall-draw-ink.js. admin.js, loaded after this file, calls
// loadAdminDrawings(), countAdminDrawings() and adminDrawLog(); its small helpers are used here, but not before.
"use strict";

const adminDraw = { done: false, run: 0, rows: new Map(), SMALL: 560, LARGE: 1024 };      // dots of the two sizes

async function askAdminDrawings(done, skip) {
  const { data, error } = await sb.rpc('admin_drawings', { p_done: done, p_skip: skip });
  if (error && !isSchemaMismatchError(error)) console.error('admin_drawings error:', error);
  return { data, missing: !!error && isSchemaMismatchError(error) };
}
// For the number on the tab. 0 when it cannot be known.
async function countAdminDrawings() {
  const { data } = await askAdminDrawings(false, -1);
  return Number(data && data.open) || 0;
}

async function loadAdminDrawings() {
  const pick = { adminDrawOpen: false, adminDrawDone: true };
  for (const [id, done] of Object.entries(pick)) document.getElementById(id).onclick = () => { adminDraw.done = done; showAdminDrawings(true); };
  document.getElementById('adminDrawMore').onclick = () => showAdminDrawings(false);
  getSiteSettings().then(s => { document.getElementById('adminDrawAt').textContent = adminNum(s.drawHideAt); });
  await showAdminDrawings(true);
}

// anew: from the top. Otherwise the next ones: what has been decided about meanwhile has left the list here and there alike.
async function showAdminDrawings(anew) {
  const run = ++adminDraw.run, list = document.getElementById('adminDrawList'), more = document.getElementById('adminDrawMore');
  const done = adminDraw.done;
  document.getElementById('adminDrawOpen').setAttribute('aria-pressed', String(!done));
  document.getElementById('adminDrawDone').setAttribute('aria-pressed', String(done));
  more.disabled = true;
  const { data, missing } = await askAdminDrawings(done, anew ? 0 : adminDraw.rows.size);
  if (run !== adminDraw.run) return;
  more.disabled = false;
  adminShow('adminDrawUnavailable', missing); adminShow('adminDrawBody', !missing);
  if (missing) return;
  if (!data) { toast(tr('adminLoadError')); return; }
  if (anew) { for (const id of [...adminDraw.rows.keys()]) dropAdminDrawing(id); list.textContent = ''; }
  const fresh = (data.drawings || []).filter(d => !adminDraw.rows.has(d.id));
  for (const d of fresh) { const el = adminDrawingEl(d); adminDraw.rows.set(d.id, el); list.appendChild(el); }
  more.hidden = !data.more;
  adminDrawCounts(data.open, data.done);
  // One after the other: each takes the browser a moment.
  for (const [d, el] of fresh.map(d => [d, adminDraw.rows.get(d.id)])) if (el.isConnected) await paintAdminDrawing(d, el, adminDraw.SMALL);
}
function adminDrawCounts(open, done) {
  document.getElementById('adminDrawOpen').textContent = tr('adminDrawOpen', { n: adminNum(open) });
  document.getElementById('adminDrawDone').textContent = tr('adminDrawDone', { n: adminNum(done) });
  const empty = document.getElementById('adminDrawEmpty');
  empty.textContent = tr(adminDraw.done ? 'adminDrawNoneDone' : 'adminDrawNoneOpen');
  adminShow('adminDrawEmpty', !adminDraw.rows.size && !(adminDraw.done ? done : open));
}

async function paintAdminDrawing(d, row, size) {
  const frame = row.querySelector('.admin-draw-sheet');
  let canvas = null;
  try { canvas = window.Hall && Hall.drawInk && await Hall.drawInk.paint(d.ink, size); } catch (err) { console.error('drawing paint error:', err); }
  if (!row.isConnected || row.film) return;
  const there = frame.querySelector('canvas');
  if (there && (!canvas || there.width > size)) return;      // better than nothing, or than the small one that comes late
  if (canvas) { frame.replaceChildren(canvas); return; }
  frame.disabled = true; frame.textContent = tr('adminDrawBroken');
}

// How it was drawn: plays, and waits at a press. Where things are not to move, every press shows the next tenth of it.
async function playAdminDrawing(d, row, button) {
  const film = row.film, say = key => { button.textContent = key; };
  if (film) { film.press(); return; }
  button.disabled = true;
  const strokes = await Promise.resolve(Hall.drawInk.read(d.ink)).catch(() => null);
  button.disabled = false;
  if (!row.isConnected) return;
  if (!strokes || !strokes.length) { toast(tr('adminDrawBroken')); return; }
  const frame = row.querySelector('.admin-draw-sheet'), canvas = document.createElement('canvas');
  canvas.width = canvas.height = adminDraw.LARGE; frame.replaceChildren(canvas);
  if (!row.classList.contains('is-large')) frame.click();
  const end = () => { row.film = null; say(tr('adminDrawFilm')); };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const sheet = Hall.drawInk.sheet(canvas), parts = Math.min(10, strokes.length); let part = 0;
    row.film = { press() {
      for (const s of strokes.slice(Math.round(strokes.length * part / parts), Math.round(strokes.length * (part + 1) / parts))) sheet.stroke(s);
      if (++part >= parts) end(); else say(tr('adminDrawFilmNext', { n: part, of: parts }));
    } };
    row.film.press(); return;
  }
  const run = Hall.drawInk.play(canvas, strokes, { onEnd: end });
  row.film = { press() { if (run.on) { run.pause(); say(tr('adminDrawFilmGo')); } else { run.go(); say(tr('adminDrawFilmWait')); } }, stop() { run.stop(); } };
  say(tr('adminDrawFilmWait'));
}
function dropAdminDrawing(id) {
  const row = adminDraw.rows.get(id); if (!row) return;
  if (row.film && row.film.stop) row.film.stop();
  adminDraw.rows.delete(id); row.remove();
}

function adminDrawingEl(d) {
  const row = document.createElement('div'), by = d.by || {}, name = shownName(by) || tr('anonymous');
  row.className = 'admin-row admin-draw'; row.drawing = d;
  const add = (parent, tag, cls, text) => { const el = document.createElement(tag); el.className = cls; if (text != null) el.textContent = text; parent.appendChild(el); return el; };

  const frame = add(row, 'button', 'admin-draw-sheet'); frame.type = 'button';
  const label = large => { frame.setAttribute('aria-pressed', String(large)); frame.setAttribute('aria-label', tr(large ? 'adminDrawSmall' : 'adminDrawLarge')); };
  label(false);
  frame.onclick = () => {
    const large = row.classList.toggle('is-large'); label(large);
    if (large && !row.dataset.sharp) { row.dataset.sharp = '1'; paintAdminDrawing(d, row, adminDraw.LARGE); }
  };

  const meta = add(row, 'div', 'admin-meta'), who = add(meta, 'div', 'admin-draw-by');
  const link = add(who, 'a', 'admin-target-label', tr('adminDrawBy', { name })); link.href = profileUrl(by.username || by.id); link.target = '_blank'; link.rel = 'noopener';
  if (by.upload_blocked) add(who, 'span', 'admin-badge', tr('adminDrawBarred'));
  if (Number(by.hidden) > 0) add(who, 'span', 'admin-badge is-loss', tr('adminDrawTimes', { n: adminNum(by.hidden) }));
  add(meta, 'div', 'admin-sub', tr('adminDrawNo', { n: d.id, when: adminDate(d.at) }));
  const whys = add(meta, 'div', 'admin-draw-whys');
  for (const [why, n] of Object.entries(d.whys || {}).sort((a, b) => b[1] - a[1])) add(whys, 'span', 'admin-badge', `${tr('adminDrawWhy_' + why)} ${adminNum(n)}`);
  add(meta, 'div', 'admin-sub', [tr('adminDrawReports', { n: adminNum(d.reports) }), d.last && tr('adminDrawLast', { when: adminDate(d.last) }), d.judged_at && tr('adminDrawJudged', { when: adminDate(d.judged_at) })].filter(Boolean).join(' · '));
  const places = [d.slot && tr('adminDrawGallery', { n: adminNum(d.slot) }), d.hung && tr('adminDrawWall')].filter(Boolean);
  const state = add(meta, 'div', 'admin-draw-state');
  // (Nobody sees the drawings of somebody who may not upload: drawing_seen.)
  add(state, 'span', 'admin-badge ' + (d.hidden ? 'is-loss' : places.length && !by.upload_blocked ? 'is-done' : ''), tr(d.hidden ? (d.judged === 'hide' ? 'adminDrawStays' : 'adminDrawHidden') : !places.length ? 'adminDrawNowhere' : by.upload_blocked ? 'adminDrawShut' : 'adminDrawShown'));
  if (!adminDraw.done && d.judged === 'back') add(state, 'span', 'admin-badge', tr('adminDrawAgain'));
  if (places.length) add(state, 'span', 'admin-sub', places.join(' · '));

  const actions = add(meta, 'div', 'admin-actions');
  if (window.Hall && Hall.drawInk) { const film = adminActionBtn(tr('adminDrawFilm'), () => playAdminDrawing(d, row, film)); actions.appendChild(film); }
  if (d.hidden || d.judged !== 'back' || !adminDraw.done) actions.appendChild(adminActionBtn(tr(d.hidden ? 'adminDrawBack' : 'adminDrawKeep'), () => decideAdminDrawing(d, name, false), 'mint'));
  if (!(d.hidden && d.judged === 'hide')) actions.appendChild(adminActionBtn(tr(d.hidden ? 'adminDrawStay' : 'adminDrawHide'), () => decideAdminDrawing(d, name, true), 'coral'));
  return row;
}

async function decideAdminDrawing(d, name, hide) {
  const row = adminDraw.rows.get(d.id);
  if (!row || row.dataset.busy) return;
  row.dataset.busy = '1';
  const buttons = row.querySelectorAll('.admin-actions button');
  try {
    if (hide && !(await confirmDialog(tr('adminDrawHideAsk', { name }), { title: tr('adminDrawHideTitle'), okLabel: tr(d.hidden ? 'adminDrawStay' : 'adminDrawHide') }))) return;
    buttons.forEach(b => { b.disabled = true; });
    const { data, error } = await sb.rpc('admin_drawing_decide', { p_id: d.id, p_hide: hide });
    if (error || !data || (!data.ok && data.reason !== 'gone')) { if (error) console.error('admin_drawing_decide error:', error); toast(tr('adminDrawFailed')); return; }
    toast(tr(!data.ok ? 'adminDrawGone' : hide ? 'adminDrawHideDone' : d.hidden ? 'adminDrawBackDone' : 'adminDrawKeepDone'));
    // (All copies of the picture have been decided about with it.)
    for (const [id, el] of [...adminDraw.rows]) if (el === row || (el.drawing.ink === d.ink && (el.drawing.by || {}).id === (d.by || {}).id)) dropAdminDrawing(id);
    loadAdminReportsBadge();
    if (adminTabsLoaded.has('log')) loadAdminLog();
    // The numbers, and more of them when none is left here.
    if (!adminDraw.rows.size || adminDraw.done) { await showAdminDrawings(true); return; }
    const now = await askAdminDrawings(false, -1);
    if (now.data && !adminDraw.done) adminDrawCounts(now.data.open, now.data.done);
  } finally {
    delete row.dataset.busy;
    buttons.forEach(b => { b.disabled = false; });
  }
}

// What a row of the log says about a drawing (admin.js).
function adminDrawLog(r) {
  const d = r.detail || {}, whys = Object.entries(d.why || {}).map(([why, n]) => `${tr('adminDrawWhy_' + why)} ${adminNum(n)}`);
  return [d.name ? tr('adminLogDrawing', { name: d.name, n: r.target_id }) : tr('adminLogDrawingMine', { n: r.target_id }), ...whys, d.left && tr('adminLogDrawingLeft')].filter(Boolean).join(' · ');
}
