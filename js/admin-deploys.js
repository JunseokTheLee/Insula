// Admin page, "Log" → "Deploys" (/{lang}/admin#log/deploys, and …/<id> for one
// of them, which is where the notifications of 2026-12-28 lead): what each deploy
// of the site has changed, sorted into new, repaired and tidied up, and the
// database updates it still needs, with a button to the tab that applies them.
//
// Read from /deploys/index.json (functions/deploys/, supabase/deploys/), which
// tools/deploy-note.js writes before a deploy; nothing is asked of the database
// but the record of updates admin-db.js reads for its badge in any case.
//
// Needs supabase-client.js, common.js, auth.js and admin-db.js. admin.js, loaded
// after this file, calls loadAdminDeploys() and showAdminDeploy(); its small
// helpers are used here, but not before that.
"use strict";

const adminDeploys = {
  list: null,     // newest first, null: not read yet
  reading: null,
  shown: 0,       // how many are on the page
};
const ADMIN_DEPLOYS_FIRST = 5, ADMIN_DEPLOYS_MORE = 10;
const ADMIN_DEPLOY_KINDS = { feat: 'hi-sparkle', fix: 'hi-check', chore: 'hi-puzzle' };

const adminDeployText = t => (t && (t[CURRENT_LANG] || t.en || t.ko)) || '';

function readAdminDeploys() {
  if (!adminDeploys.reading) {
    adminDeploys.reading = fetch('/deploys/index.json', { cache: 'no-store' }).then(async res => {
      if (!res.ok) throw new Error(`list of deploys: HTTP ${res.status}`);
      const list = await res.json();
      if (!list || !Array.isArray(list.deploys)) throw new Error('list of deploys: not a list');
      adminDeploys.list = list.deploys;
    }).finally(() => { adminDeploys.reading = null; });
  }
  return adminDeploys.reading;
}

/** What is left to do in the database after a deploy. */
function adminDeployDbEl(numbers) {
  const box = document.createElement('div');
  box.className = 'admin-deploy-db';
  // The record of what has been applied, if it could be read.
  const known = typeof adminDb === 'object' && !!adminDb.record;
  const left = known ? numbers.filter(n => !adminDbRecorded(Number(n))) : numbers;
  const text = document.createElement('span');
  text.textContent = tr(!known ? 'adminDeployDbUnsure' : left.length ? 'adminDeployDbLeft' : 'adminDeployDbDone', { n: (left.length ? left : numbers).join(', ') });
  box.classList.toggle('is-done', !left.length);
  box.appendChild(text);
  if (left.length) box.appendChild(adminActionBtn(tr('adminDeployDbGo'), () => { location.hash = 'db'; }, 'main'));
  return box;
}

function adminDeployEl(d, open) {
  const el = document.createElement('details');
  el.className = 'admin-deploy';
  el.dataset.deploy = d.id;
  el.open = open;
  const head = document.createElement('summary');
  const title = document.createElement('strong');
  title.textContent = adminDeployText(d.title);
  const sub = document.createElement('span');
  sub.className = 'admin-sub';
  sub.textContent = `${adminFullDateTime(d.at)} · ${tr('adminDeployChanges', { n: d.items.length })}`;
  head.append(title, sub);
  el.appendChild(head);
  if (d.db && d.db.length) el.appendChild(adminDeployDbEl(d.db));
  for (const [kind, icon] of Object.entries(ADMIN_DEPLOY_KINDS)) {
    const items = d.items.filter(i => i.kind === kind);
    if (!items.length) continue;
    const h = document.createElement('h4'), mark = document.createElement('span'), ul = document.createElement('ul');
    mark.className = `hi ${icon}`;
    mark.setAttribute('aria-hidden', 'true');
    h.append(mark, tr(`adminDeployKind_${kind}`));
    for (const i of items) { const li = document.createElement('li'); li.textContent = adminDeployText(i); ul.appendChild(li); }
    el.append(h, ul);
  }
  return el;
}

/** `want`: the id of the one to be open; without it the newest is. */
function drawAdminDeploys(want) {
  const box = document.getElementById('adminDeploys'), list = adminDeploys.list || [];
  const at = list.findIndex(d => d.id === want);
  adminDeploys.shown = Math.min(list.length, Math.max(adminDeploys.shown, ADMIN_DEPLOYS_FIRST, at + 1));
  const were = new Set([...box.querySelectorAll('details[open]')].map(e => e.dataset.deploy));
  box.textContent = '';
  list.slice(0, adminDeploys.shown).forEach((d, i) => box.appendChild(adminDeployEl(d, at >= 0 ? d.id === want : were.size ? were.has(d.id) : i === 0)));
  adminShow('adminDeploysEmpty', !list.length);
  document.getElementById('adminDeploysMoreBtn').hidden = adminDeploys.shown >= list.length;
  return at;
}

async function loadAdminDeploys(want) {
  if (!document.getElementById('adminDeploys')) return; // an older page
  adminShow('adminDeploysFailed', false);
  try {
    // Without the record the numbers are still shown, only not whether they are done.
    await Promise.all([readAdminDeploys(), typeof adminDbRead === 'function' ? adminDbRead().catch(err => console.error('record of updates not read:', err)) : null]);
  } catch (err) {
    console.error('deploys load error:', err);
    if (!adminDeploys.list) { adminShow('adminDeploysEmpty', false); adminShow('adminDeploysFailed', true); return; }
  }
  const at = drawAdminDeploys(want);
  if (want && at < 0) toast(tr('adminDeployGone'));
  if (at > 0) document.querySelector(`#adminDeploys [data-deploy="${want}"]`)?.scrollIntoView({ block: 'nearest' });
}

/** The tab is shown (admin.js): with #log/deploys/<id> in the address, that one. */
function adminDeployFromHash() {
  const m = /^#log\/deploys\/(\d{8}-\d{6})$/.exec(location.hash || '');
  return m ? m[1] : undefined;
}
// Opened already, and shown once more: by a notification of a newer deploy, or
// on the way back from "DB updates", where something may have been applied.
function showAdminDeploy() {
  return loadAdminDeploys(adminDeployFromHash());
}

if (document.getElementById('adminDeploysMoreBtn')) {
  document.getElementById('adminDeploysMoreBtn').onclick = () => { adminDeploys.shown += ADMIN_DEPLOYS_MORE; drawAdminDeploys(); };
}
