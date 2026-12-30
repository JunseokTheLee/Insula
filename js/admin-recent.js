// Admin page, "Members seen lately" (/{lang}/admin#members, 2026-12-30): the
// twenty members who came last, in two columns of ten, each with when they
// came, when they left and how long they stayed (supabase/updates/
// 0133_member_visits.sql; js/auth.js memberStay does the telling).
//
// One row a member: the last visit only. Somebody who has not come since the
// update was applied is shown with their last real sign-in, and dashes.
// While the tab is on screen the list is read again every minute.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminRecent(); its small helpers are used here, but not
// before that.
"use strict";

const adminRecent = { MAX: 20, COLUMN: 10, EVERY: 60000, asked: 0, timer: 0 };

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

function adminRecentRow(p) {
  const badges = [];
  if (p.is_admin) badges.push(tr('adminRoleAdmin'));
  if (p.member_type === 'artist') badges.push([tr('memberTypeArtist'), 'admin-badge-artist']);
  const row = adminMemberRow({ id: p.id, username: p.username, name: p.name, avatar_url: p.avatar_url }, { badges });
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

async function loadAdminRecent() {
  const box = document.getElementById('adminRecent');
  if (!box) return;
  if (!adminRecent.timer) {
    adminRecent.timer = setInterval(() => {
      if (!document.hidden && box.offsetParent && !box.contains(document.activeElement)) loadAdminRecent();
    }, adminRecent.EVERY);
  }
  const asked = ++adminRecent.asked;
  const { data, error } = await sb.rpc('admin_member_visits', { p_max: adminRecent.MAX });
  if (asked !== adminRecent.asked) return;             // (a later one is on its way)
  const missing = !!error && isSchemaMismatchError(error);
  adminShow('adminRecentUnavailable', missing);
  if (missing) return;
  if (error) { console.error('load members seen lately error:', error); return; }  // (what is shown stays)
  adminShow('adminRecentOff', !data.on);
  const rows = data.rows || [];
  adminShow('adminRecentEmpty', !rows.length);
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
