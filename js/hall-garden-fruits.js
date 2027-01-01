// Hall.fruits — the picture fruits (그림열매, 2026-12-25): what my grown plants
// bear, how many I have picked, and how they look. Needs supabase-client.js,
// common.js, auth.js, i18n, hall-core.js, hall-garden-plan.js, hall-data.js
// (who), hall-viewer.js (Hall.ui). Used by js/hall-garden.js, the map and the
// plant card, js/hall.js (presents) and the atelier. Styles: css/hall-garden.css
// (.hallg-fruit …); the icon .hi-fruit: css/hall-icons.css. Database:
// supabase/updates/0069_garden_fruits.sql; its rules are written there, those
// for admins in 0073_admin_fruit_gift.sql.
//
// THE PURSE — agreed with the atelier (js/hall-atelier-plan.js)
//   Hall.fruits.have           how many I have; null: not known (yet), or there are none of these for me
//   Hall.fruits.set(n)         somebody else has spent some, or been told a newer number
//   Hall.fruits.onChange(fn)   fn(have) whenever that number or anything below changes → a function that ends it
//
// WHAT THE GARDEN AND THE PRESENTS USE
//   .on                        fruits are switched on, their tables answer, and I am a member
//   await .load(fresh)         → on. Asks at most every five minutes; while the site option gardenFruitEnabled is off, never
//   .of(plantId)               { n, crop, ripe } of a grown plant of mine: so many hang there now, of so many at most; ripe:
//                              Date.now() of the next full crop, null when this one is full. null: unknown
//   .count(plants)             how many hang on all of these · .grown(plant)  this one of mine has just been finished
//   .again(plant)              it has been given paint, and bears a full crop at once (updates/0072_garden_refill.sql)
//   .left · .gifts             how many can still be picked, and given away, within 24 hours
//   .near                      they can be given to somebody beside me, too (updates/0109_fruit_gift_near.sql)
//   .free                      the database lets me give without a limit and without having any: I am an admin
//   await .pick({ plant } | { zone })     { ok, got: [{ id, n }], sum, reason }
//   .ripe()                    the ids of my plants, wherever they stand, on which something hangs now
//   await .fetched(plant)      my cat has been to that one (js/hall-cat-fruits.js, updates/0118_cat_fruits.sql): as .pick; reason 'done': it has been today
//   await .give(to, n, where)  { ok, n, reason: 'none' | 'many' | 'own' | 'off' | 'signin' | 'closed' | 'error' }; to the artist of the room
//                              I am in, or where: { atelier: true }, left in to's atelier (updates/0091_atelier_gifts.sql); { near: true }, beside me (0109)
//   .wait(plantId)             "5시간 20분", until its next full crop
//   .line(plant, { onPick, note, onFeed, hint })  its line on the plant's card; once it is picked, onFeed: a button to
//                              pour my paint over it, hint: only the words that this can be done
//   .told(result, whole)       the sentence to say after picking
//   .model(THREE)              one fruit, for the present box
//
// ASKED TWICE, PICKED ONCE. Every press has a ticket (a uuid). When the answer
// is lost the same ticket is handed in again, now and at the next press for the
// same thing: the database then only repeats what it has already done.
//
// Hall.fruits.create({ … }) -> scene       (js/hall-garden.js, once)
//   scene.hang(plants)         my grown ones in this zone, once they are drawn · scene.clear()  I leave the garden
//   scene.offer(may) -> bool   the button "pick them" beside a plant that bears some (js/hall.js, offers)
//   scene.starts({ plant } | { zone }, from) -> places   where they will fly from: the button on a card, else the plants;
//                              asked for before they are picked, since they are gone afterwards
//   scene.hold()               my number waits, until: scene.fly(sum, places)  they hop up and fly to it · scene.let()  nothing came
//   scene.from(at)             that place in the garden as fly wants it, or the middle of the screen
//   scene.badge(on) · scene.update(dt)
//   Two draw calls: fruit hanging from trees and bushes, and fruit on a little stalk of its own beside a flower. Nobody
//   else sees them, and nothing is said about them over the live channel.
"use strict";
(function (H) {
  const { TAU, clamp, rng } = H.util, P = H.gardenPlan;
  const PATIENCE = 12000;                         // ms; an answer that takes longer counts as lost
  const FRESH_FOR = 300000;                       // ms; what is ripe by then is worked out here
  const CROP = { small: 1, large: 2, bush: 2, tree: 3, big: 5 };       // as in the database (garden_fruit_plants)
  const WHY = ['many', 'none', 'notmine', 'young', 'own', 'off', 'signin', 'closed', 'grey'];
  const whole = (v, least, most, or) => { const n = Number(v); return v != null && v !== '' && Number.isInteger(n) && n >= least && n <= most ? n : or; };
  const pause = ms => new Promise(r => setTimeout(r, ms));

  // ---------- asking ----------
  // { data }, { off: true }: the tables are not there, or { lost: true }.
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { if (!H.gardenServer) return { off: true }; try { return { data: await H.gardenServer(fn, args || {}) }; } catch (e) { return { lost: true }; } }
    if (absent) return { off: true };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error) && fn === 'cat_fruits') return { off: true };
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0069_garden_fruits.sql has not been applied, no fruits'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  async function handIn(fn, args) { const r = await ask(fn, args); if (!r.lost) return r; await pause(1200); return ask(fn, args); }
  const ticket = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  // ---------- the purse ----------
  // state: what the database last said about the account that is signed in; purse: the number alone, which the atelier may know better.
  let state = null, purse = null, asking = null; const heard = new Set();
  const mine = () => (state && state.id === me.id ? state : null), have = () => (me.id && purse && purse.id === me.id ? purse.n : null);
  const tell = () => { for (const f of [...heard]) try { f(have()); } catch (e) { console.error('fruits error:', e); } };
  function take(id, d) {
    if (id !== me.id || !d || typeof d !== 'object' || !Array.isArray(d.plants)) return false;
    const now = Date.now(), plants = new Map();
    for (const p of d.plants) {
      const k = p && whole(p.id, 1, Number.MAX_SAFE_INTEGER, 0), crop = p && whole(p.crop, 1, 99, 0), wait = p && whole(p.wait, 1, 1e8, null); if (!k || !crop) continue;
      plants.set(String(k), { n: whole(p.n, 0, crop, 0), crop, ripe: wait == null ? null : now + wait * 1000 });
    }
    const again = whole(d.again, 1, 1e8, null);
    state = { id, at: now, plants, left: whole(d.left, 0, 1e6, 0), gifts: whole(d.gift_left, 0, 1e6, 0), free: d.gift_free === true, near: d.gift_near === true || (!!mine() && state.near), last: whole(d.gift_last, 1, Number.MAX_SAFE_INTEGER, null), again: again == null ? null : now + again * 1000 };
    purse = { id, n: whole(d.have, 0, 1e9, 0) }; tell(); return true;
  }
  async function load(fresh = false) {
    if (!me.id || absent) return false;
    const s = await getSiteSettings(); if (s.gardenFruitEnabled !== true || s.gardenEnabled !== true) return false;
    if (!H.mock && H.data.who && await H.data.who() !== 'member') return false;
    if (mine() && !fresh && Date.now() - state.at < FRESH_FOR) return true;
    const id = me.id;
    if (!asking) asking = ask('garden_fruits').then(({ data }) => { if (data && data.ok === true) take(id, data); else if (data && state) state = null; }).finally(() => { asking = null; });
    await asking; return !!mine();
  }
  function of(id) {
    const p = mine() && state.plants.get(String(id)); if (!p) return null;
    return p.ripe != null && p.ripe <= Date.now() ? { n: p.crop, crop: p.crop, ripe: null } : p;
  }
  const count = plants => plants.reduce((sum, p) => { const f = of(p.id); return sum + (f ? f.n : 0); }, 0);

  // The last thing nobody could tell me the end of: { key, ticket } or, of a present, { key, ticket, n, gifts: what I could still give before,
  // last: the number of my last present before, all that moves when giving is free }.
  let unsurePick = null, unsureGift = null, unsureCat = null;
  async function pick({ plant = null, zone = null }) {
    const id = me.id, no = reason => ({ ok: false, got: [], sum: 0, reason }); if (!mine()) return no('off');
    const key = `${id} ${plant} ${zone}`, t = unsurePick && unsurePick.key === key ? unsurePick.ticket : ticket(); unsurePick = null;
    const { data, off } = await handIn('garden_pick', { p_ticket: t, p_plant: plant, p_zone: plant == null ? zone : null });
    if (!data) { if (!off) unsurePick = { key, ticket: t }; return no(off ? 'off' : 'error'); }
    take(id, data);
    if (data.ok !== true) return no(WHY.includes(data.reason) ? data.reason : 'error');
    const got = (Array.isArray(data.got) ? data.got : []).map(g => ({ id: g && whole(g.id, 1, Number.MAX_SAFE_INTEGER, 0), n: g && whole(g.n, 1, 99, 0) })).filter(g => g.id && g.n);
    return { ok: true, got, sum: whole(data.sum, 0, 1e6, 0), reason: null };
  }
  function ripe() { return mine() ? [...state.plants.keys()].filter(id => of(id).n > 0) : []; }
  async function fetched(plant) {
    const id = me.id, no = reason => ({ ok: false, got: [], sum: 0, reason }); if (!mine()) return no('off');
    const t = unsureCat && unsureCat.id === id ? unsureCat.ticket : ticket(); unsureCat = null; const { data, off } = await handIn('cat_fruits', { p_ticket: t, p_plant: Number(plant) });
    if (!data) { if (!off) unsureCat = { id, ticket: t }; return no(off ? 'off' : 'error'); }
    take(id, data); const sum = whole(data.sum, 0, 99, 0); return data.ok === true && sum ? { ok: true, got: Array.isArray(data.got) ? data.got : [], sum, reason: null } : no(typeof data.reason === 'string' ? data.reason : 'error');
  }
  async function give(to, n, where) {
    const id = me.id, no = reason => ({ ok: false, n: 0, reason }); if (!mine()) return no('off');
    const key = `${id} ${to}`; let t = ticket();
    if (unsureGift && unsureGift.key === key) {
      const u = unsureGift;
      if (u.n === n) t = u.ticket;
      else {
        // Another number this time: has the first one gone after all? Then that was the present, and there is no second.
        if (!await load(true) || state.at < u.at) return no('error');
        unsureGift = null; if (state.free ? state.last !== u.last : state.gifts <= u.gifts - u.n) return { ok: true, n: u.n, reason: null };
      }
    }
    const before = unsureGift && unsureGift.key === key ? unsureGift : state, { data, off } = await handIn('garden_fruit_gift', { p_ticket: t, p_to: to, p_n: n, ...(where && where.atelier === true && { p_atelier: true }), ...(where && where.near === true && { p_near: true }) });
    if (!data) { if (!off) unsureGift = { key, ticket: t, n, gifts: before.gifts, last: before.last, at: Date.now() }; return no(off ? 'off' : 'error'); }
    unsureGift = null; take(id, data);
    return data.ok === true ? { ok: true, n, reason: null } : no(WHY.includes(data.reason) ? data.reason : 'error');
  }

  // ---------- words ----------
  function span(ms) {
    const all = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(all / 60), m = all % 60;
    return h ? (m ? tr('gardenFruitHoursMin', { h, m }) : tr('gardenFruitHours', { h })) : tr('gardenFruitMin', { m });
  }
  const wait = id => { const f = of(id); return f && f.ripe != null ? span(f.ripe - Date.now()) : ''; };
  function told(r, whereAll) {
    if (r.ok) { const s = mine(), more = s && s.left < 1 && r.got.some(g => (of(g.id) || { n: 0 }).n > 0) || (whereAll && whereAll.length && s && s.left < 1 && count(whereAll) > 0); return tr(more ? 'gardenFruitSome' : 'gardenFruitGot', { n: r.sum }); }
    if (r.reason === 'many') { const s = mine(); return s && s.again > Date.now() ? tr('gardenFruitManyWait', { time: span(s.again - Date.now()) }) : tr('gardenFruitMany'); }
    return tr({ none: 'gardenFruitNone', off: 'gardenFruitOff', signin: 'gardenFruitOff', grey: 'gardenFruitGrey' }[r.reason] || 'gardenFruitFailed');
  }

  const api = H.fruits = {
    get have() { return have(); }, set(n) { n = whole(n, 0, 1e9, null); if (n == null || !me.id || n === have()) return; purse = { id: me.id, n }; tell(); },
    onChange(f) { heard.add(f); return () => heard.delete(f); },
    get on() { return !!mine(); }, get left() { return mine() ? state.left : 0; }, get gifts() { return mine() ? state.gifts : 0; }, get free() { return !!mine() && state.free; }, get near() { return !!mine() && state.near; },
    lifted(id) { if (state) state.plants.delete(String(id)); },                     // into a pot with it: what hung there is gone
    load, of, count, pick, ripe, fetched, give, wait, told, line, model, create,
    // It bears its first crop at once: the database says the same when it is asked.
    grown(p) { if (mine() && !state.plants.has(String(p.id))) api.again(p); },
    again(p) { if (!mine() || !P.KINDS[p.kind]) return; const crop = CROP[P.KINDS[p.kind].size]; state.plants.set(String(p.id), { n: crop, crop, ripe: null }); tell(); },
  };

  // ---------- on the card of a plant ----------
  // onPick(button) → a promise; note: what came of the last press.
  function line(plant, { onPick, note = '', onFeed = null, hint = false } = {}) {
    const f = of(plant.id); if (!f) return null;
    const { make, icon, button } = H.ui, box = make('div', 'hallg-fruit'), words = make('div'), more = make('p', '', f.n ? note : tr('gardenFruitWait', { time: wait(plant.id) }));
    words.append(make('strong', '', f.n ? tr('gardenFruitHangs', { n: f.n }) : note || tr('gardenFruitPicked'))); if (more.textContent) words.append(more); if (!f.n && (onFeed || hint)) words.append(make('p', '', tr(onFeed ? 'gardenFruitFeedHint' : 'gardenFruitFeedLater'))); if (note) words.setAttribute('role', 'status');
    box.append(icon('fruit'), words); box.classList.toggle('none', !f.n);
    if (f.n && onPick) {
      const b = button({ cls: 'h-btn small', text: tr('gardenFruitPick') }, async () => { if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true'); try { await onPick(b); } finally { b.removeAttribute('aria-disabled'); } });
      b.dataset.key = 'fruit'; box.append(b);
    } else if (!f.n && onFeed) { const b = button({ cls: 'h-btn small feed', text: tr('gardenFruitFeed') }, onFeed); b.dataset.key = 'fruit'; box.append(b); }
    return box;
  }

  // ---------- how they look ----------
  const LEAF = 0x9cc65a, STEM = 0x8a6a45;
  // A plump round fruit with a little leaf, its stem's upper end at (0, 0, 0) and its middle at y -R. skin: 1 where the paint is.
  function shape(THREE, stalk) {
    const s = H.sculpt(THREE); let from = 0; const parts = [];
    const part = (skin, draw) => { draw(); const g = s.geometry(), n = g.attributes.position.count; parts.push([n - from, skin]); from = n; g.dispose(); };
    const dx = stalk ? 1.9 : 0, dy = stalk ? 3.5 : 0;
    if (stalk) part(0, () => s.tube([[0, 0, 0], [0.12, 1.5, 0], [0.55, 3.0, 0], [1.3, 3.75, 0], [dx, dy, 0]], 0.13, LEAF, { seg: 5, along: 10 }).ball(0.62, 1.55, 0.2, 0.62, 0.12, 0.3, LEAF, { rz: 0.5, seg: 8 }));
    part(0, () => s.cyl(dx, dy - 0.2, 0, 0.07, 0.1, 0.55, STEM, { seg: 5 }).ball(dx + 0.42, dy - 0.22, 0.05, 0.44, 0.1, 0.24, LEAF, { rz: -0.35, seg: 8 }));
    // Round, a little flat below and with a dimple where the stem goes in.
    part(1, () => { const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z); p.setY(i, y * 0.92 - (y > 0 ? 0.22 * Math.exp(-d * d * 9) : 0)); } g.computeVertexNormals(); s.add(g, 0xffffff, dx, dy - 1.18, 0); });
    const g = s.geometry(), skin = new Float32Array(g.attributes.position.count); let i = 0;
    for (const [n, v] of parts) { skin.fill(v, i, i + n); i += n; } g.setAttribute('skin', new THREE.BufferAttribute(skin, 1)); g.userData.middle = new THREE.Vector3(dx, dy - 1.18, 0); return g;
  }
  // The paint that shows on it: the first colour made light and warm, blots of the two others on it.
  function material(THREE, uniforms) {
    const m = H.matt(THREE).clone(); m.userData = {};
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float skin; attribute vec3 c1; attribute vec3 c2; attribute vec3 c3; attribute vec3 how;      // how: when it came, its place in the breeze, how far it swings
        uniform float uTime; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec4 vSkin; uniform vec3 uMiddle;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; float age = clamp((uTime - how.x) / 0.9, 0.0, 1.0);
        transformed *= age >= 1.0 ? 1.0 : max(0.001, 1.0 - exp(-6.0 * age) * cos(11.0 * age));
        float sw = how.z * sin(uTime * 1.7 + how.y), sv = how.z * cos(uTime * 1.3 + how.y * 1.7);
        transformed.xz += vec2(sw, sv) * transformed.y; vSkin = vec4(position - uMiddle, skin); vC1 = c1; vC2 = c2; vC3 = c3;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec4 vSkin;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSkin.w > 0.5) {
          vec3 q = vSkin.xyz * 2.1; float a = sin(q.x * 1.4 + 0.6 + 0.7 * sin(q.y * 1.7)) + sin(q.y * 1.9 + 1.1) * cos(q.z * 1.6), b = sin(q.z * 1.8 + 2.3 + 0.6 * sin(q.x * 1.9)) + cos(q.y * 1.5 - 0.8) * sin(q.x * 1.7);
          diffuseColor.rgb = mix(vC1, vC2, smoothstep(0.42, 0.62, a)); diffuseColor.rgb = mix(diffuseColor.rgb, vC3, smoothstep(0.55, 0.75, b));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.9), 0.5 * smoothstep(0.42, 0.24, length(vSkin.xyz - vec3(-0.42, 0.48, 0.66))));
        }`);
    };
    m.customProgramCacheKey = () => 'hall-fruits'; return m;
  }
  // Three colours of the plant, far from one another in the order they were poured; none so dark that it looks like a hole.
  function colorsOf(THREE, plant, i) {
    const all = (plant.colors || []).filter(c => /^#[0-9a-f]{6}$/i.test(c)), list = all.length ? all : ['#ffb3a1', '#ffd97a', '#a5d9e8'], n = list.length, light = new THREE.Color(0xfff0d8);
    return [0, 1, 2].map(k => { const c = new THREE.Color(list[(i * 5 + k * Math.max(1, Math.round(n / 3))) % n]), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(light, clamp((k ? 0.1 : 0.34) + (0.22 - l) * 1.6, k ? 0.1 : 0.34, 0.62)); });
  }
  function model(THREE) {
    const s = H.sculpt(THREE); s.ball(0, 0, 0, 0.12, 0.112, 0.12, 0xffb3a1).ball(0.05, 0.03, 0.082, 0.05, 0.045, 0.03, 0xffd97a, { seg: 10 }).ball(-0.06, -0.03, 0.083, 0.042, 0.04, 0.026, 0xa5d9e8, { seg: 10 }).cyl(0, 0.125, 0, 0.01, 0.012, 0.06, STEM, { seg: 6 }).ball(0.05, 0.13, 0, 0.052, 0.012, 0.03, LEAF, { rz: -0.3, seg: 10 });
    return s.mesh();
  }

  // ---------- in the garden ----------
  const SIZE = { small: 0.074, large: 0.078, bush: 0.098, tree: 0.15, big: 0.23 };      // metres, half across
  const REACH = 1.45, FLIERS = 6, FLIGHT = 820;
  function create({ THREE, stage, row, world, actors, plants, sound, reduced, hide, sure, say, onPick }) {
    const uniforms = { uTime: { value: 0 } }, root = new THREE.Group(), { make, icon, button } = H.ui; let geos = null, meshes = [null, null], hung = [], bearing = [], shown = '', clock = 0, look = 0, near = null, had = new Map();
    root.matrixAutoUpdate = false;

    // The number, the button, and the few that fly: all there from the start, each with its layer (Android, CLAUDE.md §7).
    const badge = button({ cls: 'hallg-purse', icon: 'fruit', text: '' }, () => { sound.play('pop'); say(tr(api.left > 0 ? 'gardenFruitAbout' : 'gardenFruitAboutNone', { n: api.left }), 6); }), number = badge.lastElementChild;
    const go = button({ cls: 'h-btn', icon: 'fruit', text: tr('gardenFruitPick') }), many = make('span', 'h-badge'); go.type = 'button'; go.dataset.slot = 'fruit'; go.hidden = true; go.append(many); row.append(go);
    go.onclick = sure(() => { const p = near; if (p) { sound.play('pop'); onPick(p, null); } });
    const fliers = Array.from({ length: FLIERS }, () => { const f = icon('fruit'); f.classList.add('hallg-flier'); return f; }), before = stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels');
    if (before && before.parentNode === stage) before.before(badge); else stage.append(badge); stage.append(...fliers);
    let up = false, says = null, flying = 0;
    function show() { const n = have(), on = up && n != null && api.on; badge.classList.toggle('on', on); stage.classList.toggle('purse', on); badge.tabIndex = on ? 0 : -1; if (!on || flying) return; if (says !== n) { says = n; number.textContent = n.toLocaleString(); badge.setAttribute('aria-label', tr('gardenFruitHave', { n: n.toLocaleString() })); } }
    api.onChange(() => { show(); if (up) build(); });

    // Where they hang: world coordinates, and which plant's they are.
    function build() {
      const list = bearing.map(p => ({ p, f: of(p.id) })).filter(k => k.f && k.f.n > 0), key = list.map(({ p, f }) => `${p.id}:${f.n}:${p.colors.length}`).join(); if (key === shown) return; shown = key;
      const now = new Map(), all = [[], []];
      for (const { p, f } of list) {
        const size = P.KINDS[p.kind].size, flower = P.ON[size] === 'flower', R = SIZE[size], q = (P.at ? P.at(p) : P.plot(p.plot)), r = rng((Number(p.seed) || 0) ^ 0x51ed), turn = r() * TAU, born = reduced || had.has(p.id) && had.get(p.id) >= f.n ? -9 : clock;
        const at = flower ? Array.from({ length: f.n }, (_, i) => { const a = (r() - 0.5) * 1.1 + i * 2.4; return { x: q.x + Math.sin(a) * 0.05, y: 0, z: q.z + Math.cos(a) * 0.05, a: a - Math.PI / 2 }; }) : plants().twigs(p.id, f.crop).slice(0, f.n).map(t => ({ x: t.x + Math.sin(t.a) * R * 0.4, y: t.y, z: t.z + Math.cos(t.a) * R * 0.4, a: turn + t.a }));
        at.forEach((t, i) => { const size = R * (0.92 + 0.16 * r()); all[flower ? 0 : 1].push({ ...t, R: size, id: p.id, born: born < 0 ? born : born + 0.12 * i, phase: r() * TAU, swing: flower ? 0.02 : 0.05, colors: colorsOf(THREE, p, i) }); }); now.set(p.id, f.n);
      }
      had = now; if (!geos) { geos = [shape(THREE, true), shape(THREE, false)]; }
      hung = []; all.forEach((items, k) => fill(k, items));
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    function fill(k, items) {
      let mesh = meshes[k];
      if (!mesh || mesh.instanceMatrix.count < items.length) {
        if (!items.length) return; if (mesh) { root.remove(mesh); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
        const room = Math.ceil(items.length / 16) * 16, g = geos[k].clone(); for (const n of ['c1', 'c2', 'c3', 'how']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3));
        mesh = meshes[k] = new THREE.InstancedMesh(g, material(THREE, { ...uniforms, uMiddle: { value: geos[k].userData.middle } }), room); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; root.add(mesh);
      }
      const a = mesh.geometry.attributes, mid = geos[k].userData.middle;
      items.forEach((t, i) => {
        M.compose(V.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.a), S.setScalar(t.R)); mesh.setMatrixAt(i, M); hung.push({ id: t.id, at: V.copy(mid).applyMatrix4(M).clone() });
        t.colors.forEach((c, j) => a[`c${j + 1}`].setXYZ(i, c.r, c.g, c.b)); a.how.setXYZ(i, t.born, t.phase, t.swing);
      });
      mesh.count = items.length; mesh.visible = items.length > 0; mesh.instanceMatrix.needsUpdate = true; for (const n of ['c1', 'c2', 'c3', 'how']) a[n].needsUpdate = true;
    }

    // ---------- up to my number ----------
    function middle(el) { const a = stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 }; }
    function seenAt(p) { V.copy(p).project(world.camera); return V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1 ? { x: (V.x + 1) / 2 * stage.clientWidth, y: (1 - V.y) / 2 * stage.clientHeight } : null; }
    // (Called before the picked ones are taken away: from is worked out by then.)
    function starts(what, from) {
      if (from) return [middle(from)];
      const own = hung.filter(h => (what.plant == null ? true : String(h.id) === String(what.plant))).map(h => seenAt(h.at)).filter(Boolean); return own.length ? own : [{ x: stage.clientWidth / 2, y: stage.clientHeight * 0.55 }];
    }
    function fly(sum, from) {
      const n = Math.min(sum, FLIERS); if (reduced || document.hidden || !n || !fliers[0].animate) { flying = 0; show(); if (n) sound.play('gift', 0.6); return; }
      const to = middle(badge.firstElementChild), mine = ++flying;
      for (let i = 0; i < n; i++) {
        const s = from[i % from.length], x = s.x + (from.length < n ? (i % 3 - 1) * 16 : 0), y = s.y, lean = (i % 2 ? 1 : -1) * (18 + i * 5), pos = (a, b, k, r) => `translate3d(${a.toFixed(1)}px,${b.toFixed(1)}px,0) scale(${k}) rotate(${r}deg)`;
        fliers[i].getAnimations().forEach(a => a.cancel());
        fliers[i].animate([
          { transform: pos(x, y, 0.5, 0), opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: pos(x + lean, y - 62, 1.12, lean), opacity: 1, offset: 0.26, easing: 'cubic-bezier(.6,0,.8,.6)' },
          { transform: pos(x + lean * 1.4, y - 14, 0.96, lean * 1.5), opacity: 1, offset: 0.42, easing: 'cubic-bezier(.3,.1,.6,1)' }, { transform: pos(x + lean * 1.2, y - 40, 1.05, lean), opacity: 1, offset: 0.55, easing: 'cubic-bezier(.5,0,.7,1)' }, { transform: pos(to.x, to.y, 0.62, 0), opacity: 1 },
        ], { duration: FLIGHT, delay: i * 85, fill: 'backwards' });
        setTimeout(() => sound.play('pop', 0.55), i * 85);
      }
      setTimeout(() => { if (flying !== mine) return; flying = 0; show(); sound.play('gift', 0.5); badge.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.42) rotate(-10deg)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); }, FLIGHT + n * 85 - 60);
    }

    return {
      starts, fly, from: at => [(at && seenAt(at)) || { x: stage.clientWidth / 2, y: stage.clientHeight * 0.55 }],
      hold() { flying = flying || 1; }, let() { flying = 0; show(); },      // between the answer and the landing the old number stays
      hang(list) { bearing = list; build(); }, badge(on) { up = on; if (on && !root.parent) world.scene.add(root); show(); },
      clear() { up = false; bearing = []; shown = ''; had.clear(); hung = []; near = null; flying = 0; for (const m of meshes) if (m) { m.count = 0; m.visible = false; } root.removeFromParent(); hide(go, true); show(); },
      offer(may) {
        const m = actors.me; let best = null, least = Infinity;
        if (may && up) for (const p of bearing) { const f = of(p.id); if (!f || !f.n) continue; const q = (P.at ? P.at(p) : P.plot(p.plot)), d = Math.hypot(q.x - m.x, q.z - m.z) - P.ROOM[q.size].block; if (d < REACH && d < least) { least = d; best = p; } }
        near = best; if (best) { const n = of(best.id).n, text = `×${n}`; if (many.textContent !== text) many.textContent = text; } hide(go, !best); return !!best;
      },
      update(dt) { uniforms.uTime.value = clock += reduced ? 0 : dt; if (reduced) uniforms.uTime.value = clock = 1e3; if ((look -= dt) > 0) return; look = 2; build(); },      // (some may be ripe again)
    };
  }
})(window.Hall);
