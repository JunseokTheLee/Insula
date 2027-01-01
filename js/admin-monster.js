// Admin page, "The monster of the village" (/{lang}/admin#dashboard, 2027-01-01): how often
// the blot that eats colours (js/hall-monster-plan.js) came in the last 30 days, how often it
// was driven off, by how many on average, and how many of the month's messages that took.
// admin_monster_stats() (supabase/updates/0140_monster.sql). It is never said who hit it how often.
// The button lets one come now (admin_monster_call): its shadow is in the sea at once, and three minutes
// later it is on the green. Where, can be chosen beside it: by chance, a village or the garden (village 0). Before
// updates/0147_monster_garden.sql it is always a village, and nothing can be chosen. Every member is notified, so it asks before. Pressed twice it is still one.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this file, calls
// loadAdminMonster(); its small helpers are used here, but not before.
"use strict";

const adminMonster = { busy: false, on: false, now: null, until: 0, read: 0, timer: 0, garden: false, where: 'any' };       // garden: 0147 is there · where: 'any' | 'village' | 'garden'
const adminMonsterVillage = n => (n != null && Number(n) === 0 ? tr('adminMonsterGarden') : Number(n) > 1 ? tr('lotVillageN', { n: Number(n) }) : tr('lotVillage'));

// now: { village, state: 'coming' | 'fight', left } of whichever is there, or null.
function showAdminMonster(now) {
  Object.assign(adminMonster, { now: now || null, until: performance.now() + 1000 * (Number(now && now.left) || 0), read: performance.now() });
  clearInterval(adminMonster.timer); if (now) adminMonster.timer = setInterval(tickAdminMonster, 1000); drawAdminMonster();
}
function drawAdminMonster() {
  const { now } = adminMonster, button = document.getElementById('adminMonsterCall'), line = document.getElementById('adminMonsterNow'); if (!button) return;
  button.disabled = adminMonster.busy || !adminMonster.on || !!now; button.setAttribute('aria-busy', String(adminMonster.busy)); adminShow('adminMonsterGo', !!now);
  for (const b of document.querySelectorAll('[data-monster-where]')) { b.setAttribute('aria-pressed', String(b.dataset.monsterWhere === adminMonster.where)); b.disabled = button.disabled; }
  const left = Math.max(0, Math.ceil((adminMonster.until - performance.now()) / 1000)), time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  line.textContent = now ? tr(now.state === 'coming' ? 'adminMonsterComing' : Number(now.village) === 0 ? 'adminMonsterFightGarden' : 'adminMonsterFight', { village: adminMonsterVillage(now.village), time }) : '';
}
// It may be driven off at any moment: looked at again now and then, as long as somebody sees it.
function tickAdminMonster() {
  drawAdminMonster(); if (document.hidden || !document.getElementById('adminMonsterNow').offsetParent) return;
  const t = performance.now(); if (t - adminMonster.read > (t >= adminMonster.until ? 2000 : 15000)) { adminMonster.read = t; loadAdminMonster().catch(err => console.error('admin monster error:', err)); }
}

async function callAdminMonster() {
  if (adminMonster.busy || adminMonster.now) return;
  const where = adminMonster.garden ? adminMonster.where : 'village';        // (what was chosen when the button was pressed)
  adminMonster.busy = true; drawAdminMonster();
  try {
    const settings = await refreshSiteSettings();
    const sure = await confirmDialog(tr(settings.monsterPush === false ? 'adminMonsterAskQuiet' : 'adminMonsterAsk', { where: tr(`adminMonsterAskWhere_${where}`) }), { title: tr('adminMonsterAskTitle'), okLabel: tr('adminMonsterAskOk') });
    if (!sure) return;
    const { data, error } = await sb.rpc('admin_monster_call', adminMonster.garden && where !== 'any' ? { p_where: where } : {});
    // Whether it has come all the same is seen below; if it has not, the button is there again.
    if (error || !data) { console.error('admin_monster_call error:', error); toast(tr('adminMonsterCallLost')); }
    else toast(data.ok ? tr('adminMonsterCalled', { village: adminMonsterVillage(data.event && data.event.village) }) : tr(data.reason === 'here' ? 'adminMonsterAlready' : data.reason === 'nobody' ? 'adminMonsterNobody' : data.reason === 'water' ? 'adminMonsterWater' : 'adminMonsterCallOff'));
    if (data && data.now) showAdminMonster(data.now);
    await loadAdminMonster();
  } catch (err) { console.error('admin monster error:', err); toast(tr('adminMonsterCallLost')); } finally { adminMonster.busy = false; drawAdminMonster(); }
}
document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('adminMonsterCall'); if (b) b.addEventListener('click', callAdminMonster); for (const w of document.querySelectorAll('[data-monster-where]')) w.addEventListener('click', () => { adminMonster.where = w.dataset.monsterWhere; drawAdminMonster(); }); });

async function loadAdminMonster() {
  const tiles = document.getElementById('adminMonsterTiles'); if (!tiles) return;
  const { data, error } = await sb.rpc('admin_monster_stats');
  if (error && !isSchemaMismatchError(error)) console.error('admin_monster_stats error:', error);
  // (One that is there is not forgotten because an answer was lost.)
  if (error && !isSchemaMismatchError(error) && adminMonster.now) return;
  const ok = !error && !!data;
  adminShow('adminMonsterUnavailable', !ok); adminShow('adminMonsterBody', ok); if (!ok) return;
  adminShow('adminMonsterOff', !data.on); adminMonster.on = !!data.on; adminMonster.garden = !!data.garden; adminShow('adminMonsterWhere', adminMonster.garden); showAdminMonster(data.now);
  const n = key => Number(data[key]) || 0, over = n('won') + n('lost'), used = n('most') ? n('messages') / n('most') * 100 : 100;
  const tile = (look, k, v, s) => `<div class="admin-usage-tile ${look}"><div class="admin-usage-k">${escapeHtml(k)}</div><div class="admin-usage-v">${escapeHtml(v)}</div><div class="admin-usage-s">${s}</div></div>`;
  tiles.innerHTML = tile('butter', tr('adminMonsterCame'), tr('adminMonsterTimes', { n: adminNum(n('came')) }), escapeHtml(tr('adminMonsterPeriod')))
    + tile('mint', tr('adminMonsterWon'), tr('adminMonsterTimes', { n: adminNum(n('won')) }), escapeHtml(over ? tr('adminMonsterWonShare', { n: Math.round(n('won') / over * 100), lost: adminNum(n('lost')) }) : tr('adminMonsterNone')))
    + tile('blue', tr('adminMonsterFighters'), over ? tr('adminMonsterPeople', { n: Number(data.fighters || 0).toFixed(1).replace(/\.0$/, '') }) : '—', escapeHtml(tr('adminMonsterMembers', { n: adminNum(n('members')) })))
    + tile('lilac', tr('adminMonsterMessages'), adminNum(n('messages')), `<span class="admin-usage-share${used >= 80 ? ' over' : ''}">${escapeHtml(tr('adminMonsterShare', { n: used > 0 && used < 1 ? used.toFixed(1) : Math.round(used), most: adminNum(n('most')) }))}</span>`);
  document.getElementById('adminMonsterMore').textContent = [data.garden && n('came') ? tr('adminMonsterPlaces', { village: adminNum(n('came') - Number(data.garden.came || 0)), garden: adminNum(Number(data.garden.came || 0)) }) : '', tr('adminMonsterFruits', { n: adminNum(n('fruits')) }), n('grey') ? tr('adminMonsterGrey', { n: adminNum(n('grey')) }) : '', tr('adminMonsterMuted', { n: adminNum(n('muted')) })].filter(Boolean).join(' · ');
}
