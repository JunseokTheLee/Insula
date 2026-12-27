// Admin page, "Claimed cats" (/{lang}/admin#members, 2026-12-27): the members who
// have claimed a cat that does not live with them yet, and the button that lets one
// of those cats move in at once (supabase/updates/0106_admin_cat_adopt.sql).
//
// ONE AT A TIME, and never without the window that says whose cat it is and what it
// will be called. What counts is what admin_cat_adopt finds: it is told the kind this
// page has shown, and does nothing if that is no longer the member's cat. So whatever
// it answers, and above all if no answer comes, the list is read again.
//
// The kinds, the names and the pictures are the hall's own. Its files are only asked
// for once there is something to show: the lists (js/hall-cat-plan.js) with the first
// cat, the pictures (js/hall-cat-body.js, three.js) after the list is there; without
// them there is a sticker.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this file,
// calls loadAdminCats() and adminCatLog(); its small helpers are used here, but not
// before that.
"use strict";

const adminCats = { rows: [], all: 0, need: null, people: new Map(), ready: false, busy: false, asked: 0, chosen: null };
const ADMIN_CATS_V = (document.currentScript && document.currentScript.src.split('?')[1]) || '';

// The hall's files, one after the other; each of them once. A failed one can be asked for again.
const adminCatFiles = new Map();
function adminCatFile(name) {
  if (!adminCatFiles.has(name)) {
    adminCatFiles.set(name, new Promise((done, failed) => {
      const s = document.createElement('script');
      s.src = `/js/${name}.js${ADMIN_CATS_V ? `?${ADMIN_CATS_V}` : ''}`;
      s.onload = done;
      s.onerror = () => { adminCatFiles.delete(name); s.remove(); failed(new Error(`${name}.js did not load`)); };
      document.head.appendChild(s);
    }));
  }
  return adminCatFiles.get(name);
}
async function adminCatPlan() {
  await adminCatFile('hall-core');
  await adminCatFile('hall-cat-plan');
  return window.Hall.catPlan;
}

const adminCatSay = (what, key) => {
  const P = window.Hall && Hall.catPlan, it = P && P[what](key);
  return it ? P.say(it) : key;
};
const adminCatOwner = id => {
  const p = adminCats.people.get(id);
  return (p && (p.username || p.name)) || tr('adminNoUsername');
};

// ---------- the list ----------
async function loadAdminCats() {
  const asked = ++adminCats.asked;
  const { data, error } = await sb.rpc('admin_cat_claims');
  if (asked !== adminCats.asked) return;               // (a later one is on its way)
  const missing = !!error && isSchemaMismatchError(error);
  adminShow('adminCatsUnavailable', missing);
  adminShow('adminCatsOff', !error && !data.on);
  if (!error || missing) adminCats.ready = !error && !!data.on;      // (no answer this time: the list on show can still be used)
  if (error) {
    adminShow('adminCatsEmpty', false);
    if (!missing) { console.error('admin_cat_claims error:', error); toast(tr('adminLoadError')); }
    return;
  }
  const rows = data.cats || [], ids = rows.map(c => c.user);
  const [people] = await Promise.all([
    ids.length ? sb.from('profiles').select('id,username,name,avatar_url').in('id', ids) : { data: [] },
    rows.length ? adminCatPlan().catch(err => console.error('cat lists load error:', err)) : null,
  ]);
  if (asked !== adminCats.asked) return;
  if (people.error) console.error('load cat owners error:', people.error);
  adminCats.rows = rows; adminCats.all = data.all; adminCats.need = data.need;
  adminCats.people = new Map((people.data || []).map(p => [p.id, p]));
  renderAdminCats();
}

function renderAdminCats() {
  const { rows, all, need } = adminCats, list = document.getElementById('adminCats');
  list.innerHTML = '';
  document.getElementById('adminCatsCount').textContent = rows.length ? tr('adminCatsCount', { n: adminNum(all) }) + (all > rows.length ? ` · ${tr('adminCatsLatest', { n: adminNum(rows.length) })}` : '') : '';
  adminShow('adminCatsEmpty', !rows.length);
  for (const c of rows) list.appendChild(adminCatRow(c, need));
  adminCatPictures(list);
}
function adminCatRow(c, need) {
  const p = adminCats.people.get(c.user), name = adminCatOwner(c.user);
  const row = document.createElement('div');
  row.className = 'admin-row admin-cat';
  const who = document.createElement('div');
  who.className = 'admin-cat-who';
  const link = document.createElement('a');
  link.className = 'admin-target-label';
  link.href = profileUrl((p && p.username) || c.user);
  link.textContent = name;
  who.append(miniAvatarEl(name, p && p.avatar_url, c.user), link);

  const words = document.createElement('div');
  words.className = 'admin-cat-words';
  const kind = document.createElement('div');
  kind.className = 'admin-cat-kind';
  kind.textContent = adminCatSay('kind', c.kind);
  const sub = document.createElement('div');
  sub.className = 'admin-sub';
  sub.textContent = [tr('adminCatsSince', { when: adminDate(c.at) }),
    tr('adminCatsCare', { t: Math.min(c.treats, need.treats), tn: need.treats, p: Math.min(c.pets, need.pets), pn: need.pets })].join(' · ');
  words.append(kind, sub);
  for (const [on, key, cls] of [[c.trusts, 'adminCatsTrusts', 'is-done'], [!c.room, 'adminCatsSmall', 'is-todo']]) {
    if (!on) continue;
    const b = document.createElement('span');
    b.className = `admin-badge ${cls}`; b.textContent = tr(key);
    kind.append(' ', b);
  }
  const go = adminActionBtn(tr('adminCatsAdopt'), () => openAdminCat(c), 'main');
  go.disabled = !adminCats.ready;
  go.setAttribute('aria-label', `${tr('adminCatsAdopt')} — ${name}, ${adminCatSay('kind', c.kind)}`);
  row.append(who, adminCatFace(c.kind), words, go);
  return row;
}

// A sticker, until the picture is there (and if it never is).
function adminCatFace(kind) {
  const face = document.createElement('span');
  face.className = 'admin-cat-face'; face.dataset.cat = kind; face.setAttribute('aria-hidden', 'true');
  const cat = document.createElement('span'); cat.className = 'hi hi-cat';
  face.appendChild(cat);
  return face;
}
async function adminCatPictures(root) {
  const faces = [...root.querySelectorAll('.admin-cat-face[data-cat]')];
  if (!faces.length) return;
  try {
    await adminCatPlan(); await adminCatFile('hall-cat-body');
    for (const face of faces) {
      const kind = face.dataset.cat;
      if (!Hall.catPlan.kind(kind)) continue;
      const c = Hall.catBody.picture(kind, 128);
      c.ready.then(() => { if (c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v)) face.replaceChildren(c); }).catch(() => {});
    }
  } catch (err) { console.error('cat pictures load error:', err); }
}

// ---------- the window ----------
const adminCatModal = () => document.getElementById('admin-cat-modal');
async function openAdminCat(c) {
  if (adminCats.busy || !adminCats.ready) return;
  let P = null;
  try { P = await adminCatPlan(); } catch (err) { console.error('cat lists load error:', err); }
  if (!P) { toast(tr('adminLoadError')); return; }
  if (!adminCats.rows.includes(c)) return;             // (the list has been read again meanwhile)
  adminCats.chosen = c;
  document.getElementById('admin-cat-says').textContent = tr('adminCatsAsk', { name: adminCatOwner(c.user), kind: adminCatSay('kind', c.kind) });
  const pic = document.getElementById('admin-cat-pic');
  pic.replaceChildren(adminCatFace(c.kind)); adminCatPictures(pic);
  const sel = document.getElementById('admin-cat-name');
  sel.innerHTML = '';
  for (const n of P.NAMES) sel.add(new Option(P.say(n), n.key, false, n.key === 'nabi'));
  adminCatBusy(false);
  adminCatModal().classList.add('open');
  setTimeout(() => document.getElementById('admin-cat-ok').focus(), 30);
}
function closeAdminCat() {
  if (adminCats.busy) return;
  adminCats.chosen = null;
  adminCatModal().classList.remove('open');
}
function adminCatBusy(on) {
  adminCats.busy = on;
  for (const id of ['admin-cat-ok', 'admin-cat-cancel', 'admin-cat-name']) document.getElementById(id).disabled = on;
}
async function adoptAdminCat() {
  const c = adminCats.chosen;
  if (!c || adminCats.busy) return;
  const name = document.getElementById('admin-cat-name').value, who = adminCatOwner(c.user);
  adminCatBusy(true);
  let data, error;
  try { ({ data, error } = await sb.rpc('admin_cat_adopt', { p_user: c.user, p_kind: c.kind, p_name: name })); } catch (e) { error = e; }
  adminCatBusy(false);
  closeAdminCat();
  if (error) console.error('admin_cat_adopt error:', error);
  if (!error && data.ok) {
    toast(tr('adminCatsDone', { name: who, cat: adminCatSay('name', data.name), kind: adminCatSay('kind', data.kind) }));
    adminCats.rows = adminCats.rows.filter(r => r !== c); adminCats.all = Math.max(0, adminCats.all - 1);
    renderAdminCats();
    if (adminTabsLoaded.has('log')) loadAdminLog().catch(err => console.error('admin log load error:', err));
    if (adminCats.rows.length || !adminCats.all) return;   // (the hundred on show are done: the next ones)
  } else {
    // error.code: the database has said no, so nothing has changed. Without one no answer has come.
    toast(tr(error ? (error.code ? 'adminCatsFailed' : 'adminCatsUnsure')
      : { mine: 'adminCatsMine', changed: 'adminCatsChanged', none: 'adminCatsNone', off: 'adminCatsOffNow' }[data.reason] || 'adminCatsFailed', { name: who }));
  }
  await loadAdminCats();
}

// One line of the log: whose cat, which, and what it was called. The lists may still be on their way.
function adminCatLog(line, detail) {
  const say = () => { line.textContent = tr('adminLogCat', { name: detail.name, kind: adminCatSay('kind', detail.kind), cat: adminCatSay('name', detail.cat) }); };
  say();
  if (!(window.Hall && Hall.catPlan)) adminCatPlan().then(say, () => {});
}

document.getElementById('admin-cat-ok')?.addEventListener('click', () => adoptAdminCat().catch(err => console.error('admin cat adopt error:', err)));
document.getElementById('admin-cat-cancel')?.addEventListener('click', closeAdminCat);
adminCatModal()?.addEventListener('click', e => { if (e.target === e.currentTarget) closeAdminCat(); });
adminCatModal()?.addEventListener('keydown', e => { if (e.key === 'Escape') closeAdminCat(); });
