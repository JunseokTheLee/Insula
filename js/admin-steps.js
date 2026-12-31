// Admin page, "How far guests get in the hall" (/{lang}/admin#dashboard,
// 2026-12-31): the steps a visit without signing in goes through, on phones
// and on computers, and where most of them stop. admin_hall_steps(p_days)
// (supabase/updates/0138_hall_steps.sql); js/hall-steps.js does the counting
// and says what each step means.
//
// Two rows of steps, both beginning at the open doors: what they did, and how
// long they looked. A bar is as long as the share of the visits that opened the
// page on such a device; the per cent beside it is of the step before.
//
// Needs supabase-client.js, common.js and auth.js. admin.js, loaded after this
// file, calls loadAdminSteps(); its small helpers are used here, but not before.
"use strict";

const adminSteps = { days: 7, known: new Map(), FEW: 20,       // visits below which nothing is said about where they stop
  ROWS: [['adminStepsDid'], ['open', null], ['ready', 'open'], ['touch', 'ready'], ['walk', 'touch'], ['colour', 'walk'], ['adminStepsStayed'], ['stay30', 'ready'], ['stay60', 'stay30']],
  MORE: ['auto', 'story', 'storyEnd'] };

async function loadAdminSteps() {
  const body = document.getElementById('adminStepsBody'); if (!body) return;
  for (const b of body.querySelectorAll('[data-steps-days]')) b.onclick = () => { showAdminSteps(Number(b.dataset.stepsDays)).catch(err => console.error('hall steps load error:', err)); };
  await showAdminSteps(adminSteps.days);
}
async function showAdminSteps(days) {
  const body = document.getElementById('adminStepsBody'), say = document.getElementById('adminStepsSay');
  adminSteps.days = days;
  for (const b of body.querySelectorAll('[data-steps-days]')) b.setAttribute('aria-pressed', String(Number(b.dataset.stepsDays) === days));
  let data = adminSteps.known.get(days);
  if (!data) {
    const answer = await sb.rpc('admin_hall_steps', { p_days: days }); data = answer.data;
    if (answer.error && !isSchemaMismatchError(answer.error)) console.error('admin_hall_steps error:', answer.error);
    if (data) adminSteps.known.set(days, data);
    if (adminSteps.days !== days) return;               // another period has been chosen meanwhile
    if (!data) {
      adminShow('adminStepsUnavailable', !adminSteps.known.size); adminShow('adminStepsBody', !!adminSteps.known.size);
      say.textContent = tr('adminStepsFailed'); document.getElementById('adminStepsTable').innerHTML = ''; document.getElementById('adminStepsMore').textContent = '';
      return;
    }
  }
  adminShow('adminStepsUnavailable', false); adminShow('adminStepsBody', true); adminShow('adminStepsOff', !data.on);
  const count = (device, step) => Number(((data.steps || {})[device] || {})[step] || 0), both = step => count('phone', step) + count('pc', step);
  const share = (n, of) => (of ? Math.min(100, Math.round(100 * n / of)) : null);        // (a request that got lost may leave a step with more than the one before)
  const cell = (device, step, before) => {
    const n = count(device, step), part = before ? share(n, count(device, before)) : null, wide = share(n, count(device, 'open')) || 0;
    return `<td data-word="${escapeHtml(tr(device === 'phone' ? 'adminStepsPhone' : 'adminStepsPc'))}"><span class="admin-steps-n"><b>${escapeHtml(adminNum(n))}</b>${part == null ? '' : ` <span title="${escapeHtml(tr('adminStepsOfTip', { step: tr('adminStep_' + before), n: part }))}">${part}%</span>`}</span>`
      + `<i class="admin-steps-bar" aria-hidden="true"><i style="width:${wide}%"></i></i></td>`;
  };
  document.getElementById('adminStepsTable').innerHTML = `<table><thead><tr><th scope="col">${escapeHtml(tr('adminStepsStep'))}</th><th scope="col">${escapeHtml(tr('adminStepsPhone'))}</th><th scope="col">${escapeHtml(tr('adminStepsPc'))}</th></tr></thead><tbody>`
    + adminSteps.ROWS.map(([step, before]) => (before === undefined ? `<tr class="admin-flow-group"><th colspan="3" scope="colgroup">${escapeHtml(tr(step))}</th></tr>`
      : `<tr><th scope="row">${escapeHtml(tr('adminStep_' + step))}</th>${cell('phone', step, before)}${cell('pc', step, before)}</tr>`)).join('') + '</tbody></table>';
  // Where most of them stop: of all the ways from one step to the next, the one that loses the most visits.
  const lost = adminSteps.ROWS.filter(r => r[1]).map(([to, from]) => ({ to, from, n: both(from) - both(to), of: both(from) })).reduce((a, b) => (b.n > a.n ? b : a));
  const some = both('open') >= adminSteps.FEW && lost.n > 0;
  say.textContent = some ? tr('adminStepsSay', { from: tr('adminStep_' + lost.from), to: tr('adminStep_' + lost.to), of: adminNum(lost.of), n: adminNum(lost.n), part: share(lost.n, lost.of) }) : tr('adminStepsFew');
  say.classList.toggle('many', some);
  const words = adminSteps.MORE.filter(both).map(step => `${tr('adminStep_' + step)} ${adminNum(both(step))}`);
  if (data.since) words.push(tr('adminJoinSince', { day: data.since }));
  document.getElementById('adminStepsMore').textContent = words.join(' · ');
}
