// Admin page, "Members" tab: picture fruits for any one member
// (supabase/updates/0108_admin_fruit_gift_member.sql). The admin looks a member
// up, chooses how many and presses once; who may, for whom and how many is
// decided by admin_gift_fruits, nothing is counted here.
//
// Until that update has been applied the section does what it did before:
// admin_add_fruits of 0074, admins only, 100 at a time (mode 'old').
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminFruits() and recheckAdminFruits(); its small helpers are
// used here, but not before that.
"use strict";

const adminFruits = {
  mode: null,        // 'all' | 'old' | null: nothing can be given (not read yet, or there is no update at all)
  missing: false,    // 0108 has not been applied
  on: false,         // the site option for picture fruits
  admins: [],        // the admins' profiles, for mode 'old'
  rows: [],          // what the list shows
  more: false,
  search: '',        // what the list was asked for
  chosen: null,      // the member, a row of the list
  n: 10,             // how many
  by: null,          // which account chose
  busy: false,
  asked: 0,          // the newest question to the list; answers to older ones are dropped
  tickets: new Map() // of presses whose answer never came, by member and number: the
                     // next press for the same sends the same one, so it cannot give twice
};
const adminFruitEl = id => document.getElementById(id);
function adminFruitTicket() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
const adminFruitName = p => shownName(p) || p.name || tr('adminNoUsername');
// In a sentence that is to leave no doubt: with the username where another name is shown.
const adminFruitWho = p => { const name = adminFruitName(p); return p.username && p.username !== name ? `${name} (${p.username})` : name; };

// admins: their profiles, when the page has just read them.
async function loadAdminFruits(admins) {
  if (!adminFruitEl('adminFruitsSection')) return;
  if (admins) adminFruits.admins = admins;
  if (adminFruits.by !== me.id) Object.assign(adminFruits, { by: me.id, chosen: null });
  await askAdminFruitMembers();
}
// The tab is opened again: the update may have been applied, or fruits switched on, on another tab meanwhile.
function recheckAdminFruits() {
  if (!adminFruits.busy && (adminFruits.mode !== 'all' || !adminFruits.on)) loadAdminFruits().catch(err => console.error('admin fruits load error:', err));
}

// ---------- the list ----------
async function askAdminFruitMembers({ more = false } = {}) {
  const mine = ++adminFruits.asked, box = adminFruitEl('adminFruitsSearch');
  // Macs type Hangul in pieces; names are stored whole.
  const search = more ? adminFruits.search : box.value.normalize('NFC').trim();
  const { data, error } = await sb.rpc('admin_fruit_members', { p_search: search, p_skip: more ? adminFruits.rows.length : 0 });
  if (mine !== adminFruits.asked) return;
  if (error && isSchemaMismatchError(error)) { await askAdminFruitAdmins(mine); return; }
  if (error) {
    console.error('admin_fruit_members error:', error); toast(tr('adminLoadError'));
    if (!adminFruits.mode) renderAdminFruits();
    return;
  }
  const have = more ? adminFruits.rows : [], known = new Set(have.map(p => p.id));
  Object.assign(adminFruits, { mode: 'all', missing: false, on: !!data.on, search, more: !!data.more, rows: have.concat(data.members.filter(p => !known.has(p.id))) });
  const now = adminFruits.chosen && data.members.find(p => p.id === adminFruits.chosen.id);
  if (now) adminFruits.chosen = now;
  renderAdminFruits();
}
async function askAdminFruitAdmins(mine) {
  const { data, error } = await sb.rpc('admin_fruit_wallets');
  if (mine !== adminFruits.asked) return;
  if (error && !isSchemaMismatchError(error)) { console.error('admin_fruit_wallets error:', error); toast(tr('adminLoadError')); }
  const have = new Map(((data && data.admins) || []).map(a => [a.id, a.have]));
  Object.assign(adminFruits, {
    mode: error ? null : 'old', missing: true, on: !error && !!data.on, more: false, search: '',
    rows: adminFruits.admins.filter(p => have.has(p.id)).map(p => ({ ...p, is_admin: true, have: have.get(p.id) })),
  });
  if (!error) adminFruits.n = 100;
  adminFruits.chosen = adminFruits.chosen && adminFruits.rows.find(p => p.id === adminFruits.chosen.id) || null;
  renderAdminFruits();
}

// ---------- drawing it ----------
function adminFruitFace(p) {
  const face = document.createElement('span'), letter = adminFruitName(p).trim().charAt(0).toUpperCase() || '?';
  face.className = 'mini-avatar'; face.setAttribute('aria-hidden', 'true');
  if (!p.avatar_url) { face.textContent = letter; return face; }
  const img = document.createElement('img');
  img.src = cdnUrl(p.avatar_url); img.alt = ''; img.loading = 'lazy'; img.onerror = () => { face.textContent = letter; };
  face.appendChild(img);
  return face;
}
function adminFruitWords(p) {
  const words = document.createElement('span'), top = document.createElement('span'), sub = document.createElement('span'), name = adminFruitName(p);
  const label = document.createElement('span');
  label.className = 'admin-fruit-name'; label.textContent = name + (p.id === me.id ? ` (${tr('adminYou')})` : '');
  top.className = 'admin-fruit-top'; top.appendChild(label);
  for (const [text, cls] of [p.is_admin && [tr('adminRoleAdmin'), ''], p.member_type === 'artist' ? [tr('memberTypeArtist'), ' admin-badge-artist'] : p.member_type && [tr('memberTypeMember'), ' admin-badge-member']].filter(Boolean)) {
    const badge = document.createElement('span'); badge.className = 'admin-badge' + cls; badge.textContent = text; top.appendChild(badge);
  }
  // Their other names, or nobody would know why a search has found them.
  const others = [...new Set([p.username, p.name_en, p.name])].filter(s => s && s !== name);
  sub.className = 'admin-fruit-n'; sub.textContent = [tr('adminFruitsHave', { n: adminNum(p.have) }), ...others].join(' · ');
  words.className = 'admin-fruit-words'; words.append(top, sub);
  return words;
}
function renderAdminFruits() {
  const { mode, on, rows, chosen, busy, n } = adminFruits, open = !!mode && on && !busy;
  adminShow('adminFruitsUnavailable', adminFruits.missing);
  adminShow('adminFruitsOld', mode === 'old');
  adminShow('adminFruitsOff', !!mode && !on);
  // Looking somebody up, or the one that has been chosen: never both.
  adminFruitEl('adminFruitsFind').hidden = !!chosen || !mode;
  adminFruitEl('adminFruitsSearchRow').hidden = mode !== 'all';
  adminFruitEl('adminFruitsFor').hidden = !chosen;

  const pick = adminFruitEl('adminFruitsPick');
  pick.textContent = '';
  for (const p of rows) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'h-tab admin-fruit-who'; b.dataset.id = p.id; b.disabled = busy;
    b.append(adminFruitFace(p), adminFruitWords(p));
    b.onclick = () => chooseAdminFruits(p);
    pick.appendChild(b);
  }
  adminShow('adminFruitsEmpty', !!mode && !rows.length);
  adminShow('adminFruitsMoreBtn', adminFruits.more);

  const card = adminFruitEl('adminFruitsForWho');
  card.textContent = '';
  if (chosen) card.append(adminFruitFace(chosen), adminFruitWords(chosen));
  adminFruitEl('adminFruitsOtherBtn').disabled = busy;

  for (const b of adminFruitEl('adminFruitsCount').children) {
    b.disabled = !open || (mode === 'old' && b.dataset.n !== '100');
    b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
  }
  adminFruitEl('adminFruitsGiveBtn').disabled = !open || !chosen;
}
function chooseAdminFruits(p) {
  adminFruits.chosen = p; adminFruitEl('adminFruitsDone').textContent = '';
  renderAdminFruits();
  const card = adminFruitEl('adminFruitsFor');
  card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'nearest' }); // the list above it has gone
}
function adminFruitsOther() {
  const was = adminFruits.chosen;
  adminFruits.chosen = null; adminFruitEl('adminFruitsDone').textContent = '';
  renderAdminFruits();
  // To the list, not into the search field: on a phone that brings up the keyboard.
  const pick = adminFruitEl('adminFruitsPick');
  ((was && [...pick.children].find(b => b.dataset.id === was.id)) || pick.firstElementChild || adminFruitEl('adminFruitsSearch')).focus();
}

// ---------- giving ----------
async function giveAdminFruits() {
  const { mode, chosen: p, n } = adminFruits, said = adminFruitEl('adminFruitsDone'), give = adminFruitEl('adminFruitsGiveBtn');
  if (adminFruits.busy || !mode || !adminFruits.on || !p) return;
  const sure = await confirmDialog(tr('adminFruitsAsk', { name: adminFruitWho(p), n: adminNum(n) }), { title: tr('adminFruitsAskTitle'), okLabel: tr('adminFruitsGive') });
  if (!sure || adminFruits.busy || adminFruits.chosen !== p) { give.focus(); return; }
  const key = `${mode}:${p.id}:${n}`;
  if (!adminFruits.tickets.has(key)) adminFruits.tickets.set(key, adminFruitTicket());
  const ticket = adminFruits.tickets.get(key);
  adminFruits.busy = true; said.textContent = tr('adminFruitsWorking'); renderAdminFruits();
  let data = null, error = null;
  try {
    ({ data, error } = await (mode === 'all' ? sb.rpc('admin_gift_fruits', { p_ticket: ticket, p_to: p.id, p_n: n }) : sb.rpc('admin_add_fruits', { p_ticket: ticket, p_user: p.id })));
  } catch (e) { error = e; }
  adminFruits.busy = false;
  // An error with a code is the database's own: it has undone everything. Without
  // one nobody knows, and the ticket is kept.
  const unsure = !!error && !error.code;
  if (error) console.error('admin fruits error:', error);
  if (!unsure) adminFruits.tickets.delete(key);
  if (data && data.ok) {
    for (const row of [p, ...adminFruits.rows.filter(r => r.id === p.id)]) row.have = data.have;
    said.textContent = tr(data.again ? 'adminFruitsAlready' : 'adminFruitsDone', { name: adminFruitName(p), added: adminNum(n), n: adminNum(data.have) });
    renderAdminFruits();
    if (adminTabsLoaded.has('log')) loadAdminLog();
  } else {
    const gone = !!data && ['nobody', 'notadmin'].includes(data.reason);
    said.textContent = tr(unsure ? 'adminFruitsUnsure' : gone ? 'adminFruitsNobody' : data && data.reason === 'off' ? 'adminFruitsOffNow' : 'adminFruitsFailed');
    if (gone) adminFruits.chosen = null;
    // Switched off, no such member any more …: show how things are now.
    if (error) renderAdminFruits(); else await askAdminFruitMembers();
  }
  if (document.activeElement === document.body) give.focus(); // a locked button loses it
}

(() => {
  if (!adminFruitEl('adminFruitsSection')) return;
  const failed = err => console.error('admin fruits error:', err), box = adminFruitEl('adminFruitsSearch');
  let wait = 0;
  const look = ms => { clearTimeout(wait); wait = setTimeout(() => { if (adminFruits.mode === 'all') askAdminFruitMembers().catch(failed); }, ms); };
  box.addEventListener('input', () => look(300));
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); look(0); } });
  adminFruitEl('adminFruitsMoreBtn').addEventListener('click', async e => {
    const b = e.currentTarget, from = adminFruits.rows.length; b.disabled = true;
    try { await askAdminFruitMembers({ more: true }); } catch (err) { failed(err); }
    b.disabled = false;
    if (adminFruits.rows.length > from && !adminFruitEl('adminFruitsFind').hidden) adminFruitEl('adminFruitsPick').children[from].focus({ preventScroll: true });
  });
  adminFruitEl('adminFruitsOtherBtn').addEventListener('click', adminFruitsOther);
  adminFruitEl('adminFruitsCount').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    adminFruits.n = Number(b.dataset.n); adminFruitEl('adminFruitsDone').textContent = ''; renderAdminFruits();
  });
  adminFruitEl('adminFruitsGiveBtn').addEventListener('click', () => giveAdminFruits().catch(failed));
})();
