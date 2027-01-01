// Admin page, "Members" tab: who is an admin, and making members admins or
// taking it back (supabase/updates/0141_admin_roles.sql). Only the owner can:
// one account, which stays an admin whatever happens. Other admins see the same
// list and a line that says so. Who may do what is decided by admin_set_admin,
// nothing is decided here; hiding a button only saves a useless press.
//
// Until that update has been applied there is the list, as before, and a note.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminRoles() and recheckAdminRoles(); its small helpers are
// used here, but not before that.
"use strict";

const adminRoles = {
  ready: false,      // 0141 has been applied
  owner: null,       // the owner's id
  mine: false,       // that is me
  admins: [],        // their profiles
  rows: [],          // the members to choose from
  more: false,
  search: '',        // what the list was asked for
  busy: false,
  asked: 0           // the newest question to the list; answers to older ones are dropped
};
const adminRoleEl = id => document.getElementById(id);
const adminRoleName = p => p.username || p.name || tr('adminNoUsername');
// In a sentence that is to leave no doubt: with the English name, if there is one.
const adminRoleWho = p => (p.name_en && p.name_en !== adminRoleName(p) ? `${adminRoleName(p)} (${p.name_en})` : adminRoleName(p));

// admins: their profiles, as admin.js has just read them.
async function loadAdminRoles(admins) {
  if (!adminRoleEl('adminRolesFind')) return;
  adminRoles.admins = admins;
  const { data, error } = await sb.rpc('admin_owner');
  if (error && !isSchemaMismatchError(error)) { console.error('admin_owner error:', error); toast(tr('adminLoadError')); }
  const missing = !!error && isSchemaMismatchError(error);
  Object.assign(adminRoles, error ? { ready: false, owner: null, mine: false } : { ready: true, owner: data.owner, mine: !!data.mine });
  adminShow('adminRolesUnavailable', missing);
  adminShow('adminRolesOwnerOnly', adminRoles.ready && !adminRoles.mine);
  adminRoleEl('adminRolesFind').hidden = !adminRoles.mine;
  renderAdminRoles();
  if (adminRoles.mine) await askAdminRoleMembers();
}
// The tab is opened again: the update may have been applied on another tab meanwhile.
function recheckAdminRoles() {
  if (!adminRoles.busy && !adminRoles.ready) loadAdminAdmins().catch(err => console.error('admin roles load error:', err));
}

// ---------- the two lists ----------
async function askAdminRoleMembers({ more = false } = {}) {
  const mine = ++adminRoles.asked;
  // Macs type Hangul in pieces; names are stored whole.
  const search = more ? adminRoles.search : adminRoleEl('adminRolesSearch').value.normalize('NFC').trim();
  const { data, error } = await sb.rpc('admin_role_members', { p_search: search, p_skip: more ? adminRoles.rows.length : 0 });
  if (mine !== adminRoles.asked) return;
  if (error) { console.error('admin_role_members error:', error); toast(tr('adminLoadError')); return; }
  const have = more ? adminRoles.rows : [], known = new Set(have.map(p => p.id));
  Object.assign(adminRoles, { search, more: !!data.more, rows: have.concat(data.members.filter(p => !known.has(p.id))) });
  renderAdminRoles();
}
function adminRoleRow(p, badges, button) {
  const row = adminMemberRow(p, { badges });
  row.dataset.id = p.id;
  // The name a search may have found them by.
  if (p.name_en && p.name_en !== adminRoleName(p)) {
    const en = document.createElement('span'); en.className = 'admin-role-en'; en.textContent = p.name_en;
    row.querySelector('.admin-target-label').append(' ', en);
  }
  if (button) { button.disabled = adminRoles.busy; row.appendChild(button); }
  return row;
}
function renderAdminRoles() {
  const { owner, mine, rows, admins } = adminRoles;
  const list = adminRoleEl('adminAdmins'), pick = adminRoleEl('adminRolesPick');
  const button = (p, on) => {
    const b = adminActionBtn(tr(on ? 'adminRolesGiveShort' : 'adminRolesTake'), () => setAdminRole(p, on).catch(err => console.error('admin roles error:', err)), on ? 'mint' : 'pink');
    b.setAttribute('aria-label', tr(on ? 'adminRolesGiveLabel' : 'adminRolesTakeLabel', { name: adminRoleName(p) }));
    return b;
  };
  // The owner first; the others stay in the order of their names.
  list.replaceChildren(...[...admins].sort((a, b) => (b.id === owner) - (a.id === owner)).map(p =>
    adminRoleRow(p, [p.id === owner && [tr('adminRolesOwner'), 'admin-badge-owner'], p.id === me.id && tr('adminYou')].filter(Boolean), mine && p.id !== owner ? button(p, false) : null)));
  pick.replaceChildren(...rows.map(p =>
    adminRoleRow(p, [p.member_type === 'artist' ? [tr('memberTypeArtist'), 'admin-badge-artist'] : p.member_type && [tr('memberTypeMember'), 'admin-badge-member'], p.upload_blocked && tr('adminRolesBlocked')].filter(Boolean), button(p, true))));
  adminShow('adminRolesEmpty', mine && !rows.length);
  adminShow('adminRolesMoreBtn', adminRoles.more);
}

// ---------- giving it, and taking it back ----------
function sayAdminRole(text, undo) {
  const said = adminRoleEl('adminRolesDone');
  said.textContent = text;
  // One press too many is put right from here (and asked about like any other).
  adminRoleEl('adminRolesUndo').replaceChildren(...(undo ? [adminActionBtn(tr('adminRolesUndo'), undo)] : []));
}
async function setAdminRole(p, on) {
  if (adminRoles.busy || !adminRoles.mine) return;
  const name = adminRoleWho(p);
  const text = (on && p.upload_blocked ? tr('adminRolesAskBlocked') + ' ' : '') + tr(on ? 'adminRolesAskGive' : 'adminRolesAskTake', { name });
  const sure = await confirmDialog(text, { title: tr(on ? 'adminRolesAskGiveTitle' : 'adminRolesAskTakeTitle'), okLabel: tr(on ? 'adminRolesGive' : 'adminRolesTake') });
  if (!sure || adminRoles.busy) return;
  adminRoles.busy = true; sayAdminRole(tr('adminRolesWorking')); renderAdminRoles();
  let data = null, error = null;
  try { ({ data, error } = await sb.rpc('admin_set_admin', { p_user: p.id, p_on: on })); } catch (e) { error = e; }
  adminRoles.busy = false;
  if (error) console.error('admin_set_admin error:', error);
  if (data && data.ok) {
    sayAdminRole(tr(on ? 'adminRolesGiven' : 'adminRolesTaken', { name }), () => setAdminRole(p, !on).catch(err => console.error('admin roles error:', err)));
  } else {
    // An error with a code is the database's own: it has undone everything.
    // Without one nobody knows; the lists below are read again and show it.
    const why = error ? (error.code ? 'adminRolesFailed' : 'adminRolesUnsure') : { denied: 'adminRolesDenied', owner: 'adminRolesIsOwner', nobody: 'adminRolesNobody' }[data && data.reason] || 'adminRolesFailed';
    sayAdminRole(tr(why));
  }
  renderAdminRoles();
  await loadAdminAdmins();
  if (adminTabsLoaded.has('log')) loadAdminLog();
  if (document.activeElement === document.body) adminRoleEl('adminRolesDone').focus({ preventScroll: true }); // the row with the button has gone
}
// In the log. detail: { name }
function adminRoleLog(el, action, detail) { el.textContent = tr(action === 'admin_grant' ? 'adminLogRoleGiven' : 'adminLogRoleTaken', { name: detail.name || tr('adminNoUsername') }); }

(() => {
  const box = adminRoleEl('adminRolesSearch');
  if (!box) return;
  const failed = err => console.error('admin roles error:', err);
  let wait = 0;
  const look = ms => { clearTimeout(wait); wait = setTimeout(() => { if (adminRoles.mine) askAdminRoleMembers().catch(failed); }, ms); };
  box.addEventListener('input', () => look(300));
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); look(0); } });
  adminRoleEl('adminRolesMoreBtn').addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await askAdminRoleMembers({ more: true }); } catch (err) { failed(err); }
    b.disabled = false;
  });
})();
