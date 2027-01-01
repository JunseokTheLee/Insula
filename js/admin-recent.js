// Admin page, "Latest visits" (/{lang}/admin#members, 2026-12-30): the twenty who
// came last, members and guests together or either alone, in two columns of ten,
// each with when they came, when they left and how long they stayed (supabase/
// updates/0133_member_visits.sql, 0134_guest_visits.sql; js/auth.js memberStay
// does the telling).
//
// A member has one row, their last visit. Who has not come since 0133 was
// applied is shown with the last time their sign-in was renewed, and dashes.
// A guest has a row a visit and nothing to be known by but the kind of device.
// Guests who never touched the page (0138_hall_steps.sql) stand in the list like
// everybody else, with a word that says so: the number beside the logo counts
// them, and for a day they were folded away below, which looked as if no guest
// had come at all. A button leaves them out. Guests alone: twice as many rows.
// While the tab is on screen the list is read again every minute.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminRecent(); its small helpers are used here, but not
// before that.
"use strict";

const adminRecent = { MAX: 20, COLUMN: 10, EVERY: 60000, asked: 0, timer: 0, who: 'all', hide: false };
const adminRecentMax = () => adminRecent.MAX * (adminRecent.who === 'guests' ? 2 : 1);

const adminRecentDay = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
// "Today 14:05" or "12/28 14:05"; the time alone where the day has just been said.
function adminRecentTime(iso, after) {
  const d = new Date(iso), two = n => String(n).padStart(2, '0'), time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (after && adminRecentDay(new Date(after)) === adminRecentDay(d)) return time;
  if (adminRecentDay(new Date()) === adminRecentDay(d)) return tr('adminRecentToday', { time });
  const year = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}/`;
  return `${year}${d.getMonth() + 1}/${d.getDate()} ${time}`;
}
function adminRecentLong(seconds) {
  const m = Math.floor(seconds / 60);
  if (m < 1) return tr('adminRecentMoment');
  if (m < 60) return tr('adminRecentMinutes', { m });
  return m % 60 ? tr('adminRecentHours', { h: Math.floor(m / 60), m: m % 60 }) : tr('adminRecentHoursOnly', { h: m / 60 });
}

// A guest: the hall's sprout, the word, and the device. No name, no link.
function adminRecentGuest(p) {
  const row = document.createElement('div'), face = document.createElement('span'), name = document.createElement('span');
  row.className = 'admin-row admin-member';
  face.className = 'mini-avatar admin-seen-guest'; face.innerHTML = '<span class="hi hi-sprout" aria-hidden="true"></span>';
  name.className = 'admin-target-label'; name.textContent = tr('adminRecentGuest') + ' ';
  const badge = document.createElement('span');
  badge.className = 'admin-badge';
  badge.textContent = tr({ ios: 'adminRecentIos', android: 'adminRecentAndroid', pc: 'adminRecentPc', app_ios: 'adminRecentAppIos', app_android: 'adminRecentAppAndroid' }[p.device] || 'adminRecentOther');
  name.appendChild(badge);
  for (const [word, cls] of [[p.place === 'hall' ? 'adminRecentHall' : p.place === 'site' ? 'adminRecentSite' : '', p.place === 'hall' ? 'admin-badge-artist' : ''], [p.touched === false ? 'adminRecentStill' : '', 'is-todo']]) {
    if (!word) continue;
    const more = document.createElement('span'); more.className = `admin-badge ${cls}`; more.textContent = tr(word); name.append(' ', more);
  }
  row.append(face, name);
  return row;
}
function adminRecentRow(p) {
  const badges = [];
  if (p.is_admin) badges.push(tr('adminRoleAdmin'));
  if (p.member_type === 'artist') badges.push([tr('memberTypeArtist'), 'admin-badge-artist']);
  const row = p.guest ? adminRecentGuest(p) : adminMemberRow({ id: p.id, username: p.username, name: p.name, avatar_url: p.avatar_url }, { badges });
  row.classList.add('admin-seen');
  const cell = (label, value, cls) => {
    const el = document.createElement('span'), k = document.createElement('span'), v = document.createElement('span');
    el.className = 'admin-seen-t';
    k.className = 'admin-seen-k'; k.textContent = tr(label) + ' ';
    v.textContent = value;
    if (cls) v.className = cls;
    el.append(k, v);
    row.appendChild(el);
  };
  const known = !!p.seen_at;
  cell('adminRecentCame', adminRecentTime(p.came_at));
  if (p.here) cell('adminRecentLeft', tr('adminRecentHere'), 'admin-badge is-done');
  else cell('adminRecentLeft', known ? adminRecentTime(p.seen_at, p.came_at) : '—');
  cell('adminRecentStayed', known ? adminRecentLong(p.stayed) : '—');
  return row;
}

// The rows in columns of ten, each with its head.
function adminRecentFill(box, rows) {
  box.innerHTML = '';
  for (let i = 0; i < rows.length; i += adminRecent.COLUMN) {
    const list = document.createElement('div'), head = document.createElement('div');
    list.className = 'admin-list';
    head.className = 'admin-seen-head'; head.setAttribute('aria-hidden', 'true');   // (each row says it for itself)
    for (const k of ['adminRecentWho', 'adminRecentCame', 'adminRecentLeft', 'adminRecentStayed']) {
      const s = document.createElement('span'); s.textContent = tr(k); head.appendChild(s);
    }
    list.append(head, ...rows.slice(i, i + adminRecent.COLUMN).map(adminRecentRow));
    box.appendChild(list);
  }
}
// quiet: { n, rows }, the guests who never touched the page, or nothing before
// 0138 has been applied. Both lists are the latest of their kind, as many as were
// asked for, so the latest of the two together are among them.
function adminRecentAll(data) {
  const rows = data.rows || [], quiet = (data.quiet && data.quiet.rows) || [];
  if (adminRecent.hide || !quiet.length) return rows;
  return [...rows, ...quiet].sort((a, b) => Date.parse(b.came_at) - Date.parse(a.came_at)).slice(0, adminRecentMax());
}
function adminRecentDraw(data) {
  const rows = adminRecentAll(data), btn = document.getElementById('adminRecentQuietBtn');
  adminShow('adminRecentEmpty', !rows.length);
  adminRecentFill(document.getElementById('adminRecent'), rows);
  btn.hidden = !(data.quiet && Number(data.quiet.n));
  btn.textContent = tr(adminRecent.hide ? 'adminRecentQuietShow' : 'adminRecentQuietHide');
  btn.onclick = () => { adminRecent.hide = !adminRecent.hide; adminRecentDraw(data); };
}

async function loadAdminRecent() {
  const box = document.getElementById('adminRecent');
  if (!box) return;
  if (!adminRecent.timer) {
    adminRecent.timer = setInterval(() => {
      if (!document.hidden && box.offsetParent && !box.contains(document.activeElement)) loadAdminRecent();
    }, adminRecent.EVERY);
  }
  const asked = ++adminRecent.asked;
  let { data, error } = await sb.rpc('admin_recent_visits', { p_max: adminRecentMax(), p_who: adminRecent.who });
  const missing = !!error && isSchemaMismatchError(error);
  if (missing) ({ data, error } = await sb.rpc('admin_member_visits', { p_max: adminRecent.MAX }));   // (0133 without 0134: members alone)
  if (asked !== adminRecent.asked) return;             // (a later one is on its way)
  adminShow('adminRecentUnavailable', missing);
  adminShow('adminRecentWhom', !missing);
  if (error && isSchemaMismatchError(error)) return;
  if (error) { console.error('load members seen lately error:', error); return; }  // (what is shown stays)
  adminShow('adminRecentOff', !data.on);
  adminRecentDraw(data);
}
document.querySelectorAll('#adminRecentWhom [data-who]').forEach(btn => btn.addEventListener('click', () => {
  if (adminRecent.who === btn.dataset.who) return;
  adminRecent.who = btn.dataset.who;
  document.querySelectorAll('#adminRecentWhom [data-who]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  loadAdminRecent().catch(err => console.error('latest visits load error:', err));
}));
