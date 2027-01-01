// Admin page, "The monster of the village" (/{lang}/admin#dashboard, 2027-01-01): how often
// the blot that eats colours (js/hall-monster-plan.js) came in the last 30 days, how often it
// was driven off, by how many on average, and how many of the month's messages that took.
// admin_monster_stats() (supabase/updates/0140_monster.sql). It is never said who hit it how often.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this file, calls
// loadAdminMonster(); its small helpers are used here, but not before.
"use strict";

async function loadAdminMonster() {
  const tiles = document.getElementById('adminMonsterTiles'); if (!tiles) return;
  const { data, error } = await sb.rpc('admin_monster_stats');
  if (error && !isSchemaMismatchError(error)) console.error('admin_monster_stats error:', error);
  const ok = !error && !!data;
  adminShow('adminMonsterUnavailable', !ok); adminShow('adminMonsterBody', ok); if (!ok) return;
  adminShow('adminMonsterOff', !data.on);
  const n = key => Number(data[key]) || 0, over = n('won') + n('lost'), used = n('most') ? n('messages') / n('most') * 100 : 100;
  const tile = (look, k, v, s) => `<div class="admin-usage-tile ${look}"><div class="admin-usage-k">${escapeHtml(k)}</div><div class="admin-usage-v">${escapeHtml(v)}</div><div class="admin-usage-s">${s}</div></div>`;
  tiles.innerHTML = tile('butter', tr('adminMonsterCame'), tr('adminMonsterTimes', { n: adminNum(n('came')) }), escapeHtml(tr(data.here ? 'adminMonsterHere' : 'adminMonsterPeriod')))
    + tile('mint', tr('adminMonsterWon'), tr('adminMonsterTimes', { n: adminNum(n('won')) }), escapeHtml(over ? tr('adminMonsterWonShare', { n: Math.round(n('won') / over * 100), lost: adminNum(n('lost')) }) : tr('adminMonsterNone')))
    + tile('blue', tr('adminMonsterFighters'), over ? tr('adminMonsterPeople', { n: Number(data.fighters || 0).toFixed(1).replace(/\.0$/, '') }) : '—', escapeHtml(tr('adminMonsterMembers', { n: adminNum(n('members')) })))
    + tile('lilac', tr('adminMonsterMessages'), adminNum(n('messages')), `<span class="admin-usage-share${used >= 80 ? ' over' : ''}">${escapeHtml(tr('adminMonsterShare', { n: used > 0 && used < 1 ? used.toFixed(1) : Math.round(used), most: adminNum(n('most')) }))}</span>`);
  document.getElementById('adminMonsterMore').textContent = [tr('adminMonsterFruits', { n: adminNum(n('fruits')) }), n('grey') ? tr('adminMonsterGrey', { n: adminNum(n('grey')) }) : '', tr('adminMonsterMuted', { n: adminNum(n('muted')) })].filter(Boolean).join(' · ');
}
