// Admin page, "DB updates" (/{lang}/admin#db): which database updates the
// deployed site has (supabase/updates/, served by functions/db-updates/),
// which of them this database has already, and the button that applies the
// next one.
//
// A NUMBER IS ALL THIS PAGE SENDS. The Edge Function
// (supabase/functions/db-update/index.ts) takes the SQL from the site itself,
// so that a stolen admin account can run nothing that has not been deployed.
// No field and no request here may ever carry SQL.
//
// What has been applied is what the record in the database says
// (admin_db_updates(), supabase/supabase_db_updates.sql). An answer that got
// lost on the way says nothing, so after every attempt the record is read
// again. Files from before the record (list: "before") are only shown: running
// an old one would bring back old versions of functions.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminDbBadge() and loadAdminDb(); its small helpers are used
// here, but not before that.
"use strict";

const ADMIN_DB_FUNCTION = `${SUPABASE_URL}/functions/v1/db-update`;
const ADMIN_DB_BACKUPS = 'https://supabase.com/dashboard/project/kzvheplmtzjmzcxjkxub/database/backups/scheduled';

const adminDb = {
  list: null,    // the site's: { format, areas, updates }
  record: null,  // the database's: { running, rows }, or null while its SQL has not been run
  fn: '',        // the Edge Function, see adminDbAskFunction(); '' = not asked yet
  fnStatus: 0,
  busy: '',      // 'asking' while the admin is asked, 'applying' from the answer on
  passing: false, // the message tells of a state that will pass, not of a result
  reading: null, // promises, while something is on its way
  loading: null,
  viewing: 0,
  timer: 0,
};

const adminDbNo = number => String(number).padStart(4, '0');
const adminDbName = u => `${adminDbNo(u.number)} ${u.name}`;
const adminDbFile = u => `${adminDbNo(u.number)}_${u.name}.sql`;
const adminDbWhat = u => u[CURRENT_LANG] || u.en || '';
// Always textContent: names, SQL and error messages are never markup.
function adminDbEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

// ---------- reading ----------
async function adminDbFetchList() {
  const res = await fetch('/db-updates/index.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`list of database updates: HTTP ${res.status}`);
  const list = await res.json();
  if (!list || !Array.isArray(list.updates)) throw new Error('list of database updates: not a list');
  return list;
}
async function adminDbFetchRecord() {
  const { data, error } = await sb.rpc('admin_db_updates');
  if (!error) return data;
  if (isSchemaMismatchError(error)) return null;
  throw error;
}
// The badge and the tab ask at the same moment when the page opens on #db, and
// get one answer. `again`: one that was on its way already will not do.
function adminDbRead(again) {
  if (again || !adminDb.reading) {
    const mine = adminDb.reading = Promise.all([adminDbFetchList(), adminDbFetchRecord()])
      .then(([list, record]) => { if (adminDb.reading === mine) { adminDb.list = list; adminDb.record = record; } })
      .finally(() => { if (adminDb.reading === mine) adminDb.reading = null; });
  }
  return adminDb.reading;
}
const adminDbRecorded = number => !!adminDb.record && adminDb.record.rows.some(r => r.number === number);

// 'ready'   deployed, and it knows this format of the list
// 'missing' never deployed
// 'closed'  deployed without --no-verify-jwt: the gateway wants a token first
// 'old'     deployed, but from a version with another format of the list
// 'broken'  answers with something else (adminDb.fnStatus)
// 'silent'  no answer: offline, or this page is not at the function's SITE_URL
async function adminDbAskFunction() {
  try {
    // Without any header of our own. With one the browser asks for permission
    // first, and for a function that does not exist it gets none: all we would
    // ever see is a network error.
    const res = await fetch(ADMIN_DB_FUNCTION, { cache: 'no-store' });
    adminDb.fnStatus = res.status;
    if (res.status === 404) return 'missing';
    if (res.status === 401) return 'closed';
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || !body.ok) return 'broken';
    return body.format === adminDb.list.format ? 'ready' : 'old';
  } catch (err) {
    console.error('db-update function not reached:', err);
    return 'silent';
  }
}

/** One row per update, oldest first, with what the database says about it:
 *  wait · done · unused (an old file nothing needs) · changed (the file is not
 *  the one that was applied) · missing (an old file the record does not have)
 *  · unlisted (recorded, but the site that is open does not have it). */
function adminDbStates() {
  const recorded = new Map(((adminDb.record && adminDb.record.rows) || []).map(r => [r.number, r]));
  const rows = adminDb.list.updates.map(u => {
    const r = recorded.get(u.number);
    recorded.delete(u.number);
    let state = 'done';
    if (!r) state = !u.before ? 'wait' : adminDb.record ? 'missing' : 'done';
    else if (r.name !== u.name || (r.sha256 && r.sha256 !== u.sha256)) state = 'changed';
    if (state === 'done' && u.unused) state = 'unused';
    return { ...u, state, r };
  });
  for (const r of recorded.values()) rows.push({ number: r.number, name: r.name, state: 'unlisted', r });
  return rows.sort((a, b) => a.number - b.number);
}
const adminDbPending = () => (adminDb.list ? adminDbStates().filter(u => u.state === 'wait') : []);

// ---------- drawing ----------
/** The box above the list. `code` is a Postgres error, shown as it came. */
function adminDbSay(kind, title, text, code) {
  const box = document.getElementById('adminDbMessage');
  adminDb.passing = false;
  box.className = `admin-db-message is-${kind}`;
  box.textContent = '';
  box.appendChild(adminDbEl('strong', '', title));
  if (text) box.appendChild(adminDbEl('div', 'admin-db-message-text', text));
  if (code) box.appendChild(adminDbEl('pre', 'admin-code', code));
  box.hidden = false;
}

function adminDbDraw() {
  if (!adminDb.list || !document.getElementById('adminDbRows')) return;
  const rows = adminDbStates(), pending = rows.filter(u => u.state === 'wait');
  const running = !!(adminDb.record && adminDb.record.running) && !adminDb.busy;

  const badge = document.getElementById('adminDbBadge');
  badge.textContent = String(pending.length);
  badge.hidden = !pending.length;

  adminDbDrawSetup(rows, pending);
  const next = document.getElementById('adminDbNext');
  next.textContent = '';
  next.hidden = !pending.length;
  pending.forEach((u, i) => next.appendChild(adminDbNextEl(u, i === 0 ? pending.length : 0, running)));
  document.getElementById('adminDbNone').hidden = !!pending.length || !adminDb.record;

  const body = document.getElementById('adminDbRows');
  body.textContent = '';
  for (const u of rows.reverse()) body.appendChild(adminDbRowEl(u)); // newest first
  document.getElementById('adminDbTable').hidden = false;
  document.getElementById('adminDbReloadBtn').disabled = !!adminDb.busy;

  // Another admin is at it (or this page was reloaded meanwhile): look again until it is over.
  clearTimeout(adminDb.timer);
  if (running) {
    adminDbSay('busy', tr('adminDbRunning'), tr('adminDbRunningText'));
    adminDb.passing = true;
    adminDb.timer = setTimeout(loadAdminDb, 5000);
  }
}

// The two things to be done once, shown for as long as one of them is missing.
function adminDbDrawSetup(rows, pending) {
  const record = !adminDb.record ? 'todo' : rows.some(u => u.state === 'missing') ? 'again' : 'done';
  const fn = { '': 'asking', ready: 'done', missing: 'todo', closed: 'again', old: 'again' }[adminDb.fn] || 'unsure';
  const step = (id, state) => {
    const el = document.getElementById(id);
    el.textContent = tr(`adminDbStep_${state}`);
    el.className = 'admin-badge' + (state === 'done' ? ' is-done' : state === 'asking' ? '' : ' is-todo');
  };
  step('adminDbStepRecord', record);
  step('adminDbStepFn', fn);
  const note = document.getElementById('adminDbFnNote');
  note.hidden = !['closed', 'old', 'broken', 'silent'].includes(adminDb.fn);
  if (!note.hidden) note.textContent = tr(`adminDbFn_${adminDb.fn}`, { status: adminDb.fnStatus });
  document.getElementById('adminDbSetup').hidden = record === 'done' && (fn === 'done' || fn === 'asking' || !pending.length);
}

/** An update that waits. Only the first can be applied; `count` is for its headline. */
function adminDbNextEl(u, count, running) {
  const row = adminDbEl('div', 'admin-db-next-row'), text = adminDbEl('div', 'admin-db-next-text');
  if (count) text.appendChild(adminDbEl('strong', 'admin-db-next-head', tr('adminDbPending', { n: count })));
  const line = adminDbEl('div', 'admin-db-next-line', `${adminDbName(u)} · ${adminDbWhat(u)}`);
  text.appendChild(line);
  if (u.irreversible) {
    line.append(' ', adminDbEl('span', 'admin-badge is-loss', tr('adminDbIrreversible')));
    const warn = adminDbEl('div', 'admin-db-next-warn', tr('adminDbLossNote') + ' ');
    const link = adminDbEl('a', '', tr('adminDbBackups'));
    link.href = ADMIN_DB_BACKUPS; link.target = '_blank'; link.rel = 'noopener';
    warn.appendChild(link);
    text.appendChild(warn);
  }
  const actions = adminDbEl('div', 'admin-actions');
  actions.appendChild(adminActionBtn(tr('adminDbView'), () => adminDbView(u)));
  if (count) {
    const btn = adminActionBtn(tr(adminDb.busy === 'applying' ? 'adminDbApplying' : 'adminDbApply'), () => adminDbApply(u), 'primary');
    btn.id = 'adminDbApplyBtn';
    btn.disabled = !!adminDb.busy || running || adminDb.fn !== 'ready' || !adminDb.record;
    actions.appendChild(btn);
  }
  row.append(text, actions);
  return row;
}

function adminDbRowEl(u) {
  const row = adminDbEl('tr', `is-${u.state}`);
  const area = (adminDb.list.areas || {})[u.area];
  const what = adminDbEl('td', 'adb-what', adminDbWhat(u));
  if (u.irreversible) what.append(' ', adminDbEl('span', 'admin-badge is-loss', tr('adminDbIrreversible')));
  if (['changed', 'missing', 'unlisted'].includes(u.state)) what.appendChild(adminDbEl('div', 'adb-note', tr(`adminDbNote_${u.state}`)));
  const state = adminDbEl('td', 'adb-state');
  state.appendChild(adminDbEl('span', 'admin-badge', tr(`adminDbState_${u.state}`)));
  const when = adminDbEl('td', 'adb-when');
  if (u.r && u.r.applied_at) {
    when.appendChild(adminDbEl('span', '', adminFullDateTime(u.r.applied_at)));
    if (u.r.by) when.append(' ', adminDbEl('span', '', `· ${u.r.by}`));
    if (u.r.ms != null) when.title = tr('adminDbTook', { s: (u.r.ms / 1000).toFixed(1) });
  } else if (!['wait', 'missing', 'unused'].includes(u.state)) when.textContent = tr('adminDbBefore'); // unused: 0004 never was
  row.append(adminDbEl('td', 'adb-no', adminDbNo(u.number)),
    adminDbEl('td', 'adb-area', area ? area[CURRENT_LANG] || area.en : u.area || ''),
    adminDbEl('td', 'adb-name', u.name), what, state, when);
  return row;
}

// ---------- "View contents" ----------
// The file the server would run, read only. That it is the one the list was
// made from is checked here as well: while a deploy is under way it may not be.
async function adminDbView(u) {
  const el = id => document.getElementById(id);
  const mine = adminDb.viewing = u.number;
  el('adb-view-title').textContent = adminDbName(u);
  el('adb-view-note').textContent = tr('adminDbViewLoading');
  el('adb-view-note').classList.remove('admin-settings-unavailable');
  el('adb-view-lines').textContent = el('adb-view-sql').textContent = '';
  el('admin-db-view-modal').classList.add('open');
  el('adb-view-close').focus();
  let note = adminDbWhat(u), fine = true;
  try {
    const res = await fetch(`/db-updates/${adminDbFile(u)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const sql = (await res.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); // normalizeSql() in sql.mjs
    fine = await adminDbIsListed(sql, u);
    if (!fine) note = tr('adminDbViewMismatch');
    if (adminDb.viewing !== mine) return;
    el('adb-view-lines').textContent = sql.replace(/\n$/, '').split('\n').map((_, i) => i + 1).join('\n');
    el('adb-view-sql').textContent = sql;
  } catch (err) {
    console.error('database update not read:', err);
    note = tr('adminDbViewFailed'); fine = false;
  }
  if (adminDb.viewing !== mine) return;
  el('adb-view-note').textContent = note;
  el('adb-view-note').classList.toggle('admin-settings-unavailable', !fine);
}
async function adminDbIsListed(sql, u) {
  if (!window.crypto || !crypto.subtle) return true; // the server checks it in any case
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sql));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('') === u.sha256;
}

// ---------- applying ----------
/** What the function answered, or { ok: false, reason: 'lost', until } if there
 *  was no answer that says how it ended. Until then it may still be on its way
 *  to the database: it waits up to 10 seconds twice for the sign-in, 15 twice
 *  for the site and 9 twice for the connection. */
async function adminDbCall(number) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { ok: false, reason: 'signed_out' };
  // It gives up by itself after two minutes.
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 160000);
  let until = Date.now() + 75000;
  try {
    const res = await fetch(ADMIN_DB_FUNCTION, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ number }),
    });
    until = 0; // even if it is the gateway that answers: the function is no longer at work
    const body = await res.json();
    if (body && (body.ok === true || body.reason)) return body;
    console.error('db-update answered:', res.status, body);
  } catch (err) {
    console.error('db-update gave no answer:', err);
  } finally { clearTimeout(timer); }
  return { ok: false, reason: 'lost', until };
}

/** After a lost answer: until the record has the update, or nothing has been
 *  running for a while, or it has taken longer than it ever can. */
async function adminDbWatch(number, until = 0) {
  for (let quiet = 0, end = Date.now() + 180000; (quiet < 5 || Date.now() < until) && Date.now() < end;) {
    await new Promise(resolve => setTimeout(resolve, 3000));
    let record = null;
    try { record = await adminDbFetchRecord(); } catch (err) { console.error('record of updates not read:', err); }
    if (record && record.rows.some(r => r.number === number)) return;
    quiet = record && !record.running ? quiet + 1 : 0;
  }
}

// The reasons of the function that have words of their own (adminDbWhy_…).
const ADMIN_DB_REASONS = ['signed_out', 'not_admin', 'auth', 'unknown', 'mismatch', 'busy', 'out_of_order', 'later_applied',
  'not_registered', 'not_ready', 'refused', 'sql', 'locked', 'timeout', 'site', 'list', 'db'];
function adminDbWhy(answer) {
  const { reason, number, line, what, status } = answer;
  if (!ADMIN_DB_REASONS.includes(reason)) return tr('adminDbWhy_other', { reason });
  return tr(`adminDbWhy_${reason}`, { n: number ? adminDbNo(number) : '', line, what, status: status ? ` (HTTP ${status})` : '' });
}
/** As psql would print it, with the line in the file. */
function adminDbErrorText(u, e) {
  if (!e) return '';
  return [`${e.code || 'ERROR'}: ${e.message || ''}`, e.detail && `DETAIL: ${e.detail}`, e.hint && `HINT: ${e.hint}`,
    e.line && `${adminDbFile(u)}:${e.line}`].filter(Boolean).join('\n');
}

/** Whether `shown` is still the update that comes next. If not, says so. */
async function adminDbStillNext(shown) {
  await adminDbRead(true);
  const next = adminDbPending()[0];
  if (next && next.number === shown.number && next.sha256 === shown.sha256) return true;
  adminDbSay('busy', tr('adminDbListChanged'), tr('adminDbListChangedText'));
  return false;
}

async function adminDbApply(u) {
  if (adminDb.busy) return;
  adminDb.busy = 'asking';
  adminDbDraw();
  try {
    // What is on the screen may be hours old. So may the question by the time
    // it is answered: for a loss it sends the admin to look at the backups.
    if (!await adminDbStillNext(u)) return;
    const word = u.irreversible ? tr('adminDbWord') : null;
    const go = await confirmDialog(tr(word ? 'adminDbAskLoss' : 'adminDbAsk', { what: adminDbWhat(u), word }),
      { title: tr('adminDbAskTitle', { file: adminDbName(u) }), okLabel: tr('adminDbApply'), confirmText: word });
    if (!go || !await adminDbStillNext(u)) return;

    adminDb.busy = 'applying';
    adminDbDraw();
    const file = adminDbName(u);
    adminDbSay('busy', tr('adminDbWorking', { file }), tr('adminDbWorkingText'));
    const answer = await adminDbCall(u.number);
    const lost = ['lost', 'unclear'].includes(answer.reason);
    if (lost) {
      adminDbSay('busy', tr('adminDbLost'), tr('adminDbLostText', { file }));
      await adminDbWatch(u.number, answer.until);
    }
    let known = true;
    try { await adminDbRead(true); } catch (err) { console.error('db updates load error:', err); known = false; }

    if (answer.ok || answer.reason === 'already' || adminDbRecorded(u.number)) {
      adminDbSay('good', tr('adminDbApplied', { file }), answer.ok ? '' : tr('adminDbAppliedText'));
      adminTabsLoaded.delete('log'); // it has a new entry
    } else if (lost && (!known || !adminDb.record || adminDb.record.running)) {
      adminDbSay('bad', tr('adminDbUnsure', { file }), tr('adminDbUnsureText'));
    } else {
      adminDbSay('bad', tr('adminDbFailed', { file }), lost ? tr('adminDbLostNothing') : adminDbWhy(answer), adminDbErrorText(u, answer.error));
    }
  } catch (err) {
    console.error('db update error:', err);
    adminDbSay('bad', tr('adminDbLoadFailed'), tr('adminDbLoadFailedText'));
  } finally {
    adminDb.busy = '';
    adminDbDraw();
  }
}

// ---------- entry points (admin.js) ----------
async function loadAdminDbBadge() {
  if (!document.getElementById('adminDbBadge')) return; // an older page
  await adminDbRead();
  adminDbDraw();
}

// The tab, and its "Check again" (byHand). admin.js calls this for every event
// of the session: several times while the page opens, and again when somebody
// comes back from another window. So calls at the same time are one, and what
// an attempt ended with stays on the screen.
function loadAdminDb(byHand) {
  if (adminDb.busy) return null;
  if (!adminDb.loading) adminDb.loading = adminDbLoad(byHand).finally(() => { adminDb.loading = null; });
  return adminDb.loading;
}
async function adminDbLoad(byHand) {
  const btn = document.getElementById('adminDbReloadBtn');
  btn.disabled = true;
  try {
    await adminDbRead();
    if (adminDb.busy) return;
    if (byHand === true || adminDb.passing) document.getElementById('adminDbMessage').hidden = true;
    adminDbDraw();
    // Only needed if there is something to prepare or to apply; it wakes the function up, too.
    if (!document.getElementById('adminDbSetup').hidden || adminDbPending().length) {
      adminDb.fn = await adminDbAskFunction();
      adminDbDraw();
    }
  } catch (err) {
    console.error('db updates load error:', err);
    if (adminDb.record && adminDb.record.running && byHand !== true) {
      // An update that changes profiles holds up this very question. Ask again.
      clearTimeout(adminDb.timer);
      adminDb.timer = setTimeout(loadAdminDb, 5000);
    } else if (!adminDb.busy) { adminDbSay('bad', tr('adminDbLoadFailed'), tr('adminDbLoadFailedText')); adminDb.passing = true; }
  } finally {
    btn.disabled = !!adminDb.busy;
  }
}

if (document.getElementById('adminDbSection')) {
  document.getElementById('adminDbReloadBtn').onclick = () => loadAdminDb(true);
  const modal = document.getElementById('admin-db-view-modal'), close = () => modal.classList.remove('open');
  document.getElementById('adb-view-close').onclick = close;
  modal.addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
}
