// Hall.powers and Hall.treasure — what a snack helps with for a few minutes, and
// the little parcels that turn up meanwhile (2026-12-26, updates/0089_snack_powers.sql).
// Needs i18n, hall-core.js, hall-catalog.js, hall-atelier-catalog.js,
// hall-viewer.js (Hall.ui), hall-data.js, hall-treats.js, css/hall-treasure.css.
// How the effect LOOKS is js/hall-treats.js; this is what it DOES.
//
//   drink  'paint'     hall.js looks half as long at a picture, hall-garden-data.js waits half as long
//   bite   'treasure'  the parcels below
//   sweet  'grow'      the database lets a plant grow by two steps; hall-garden.js says so
//
// Hall.powers — the powers I really have. The database gives them (hall_eat_snack),
// the screen shows them only while the snack's effect is seen (actors.magic).
//   setup({ settings, actors, member, garden })   by hall.js; member(), garden() -> bool
//   on()                    the option is on. Switched on by the SQL file itself: until then nothing is promised
//   helps(power) -> bool    whether eating the right snack would help me now (Hall.treats.helps)
//   has(power) -> bool      whether it does just now
//   deal() -> { seed, x, z }   for two who share: with it both see the parcels in the same places
//   got(answer, deal)       what Hall.data.eatSnack answered to me
//   heard(deal)             somebody has shared theirs with me
//   With an effect that began without an answer to me (theirs was shared, or I have opened the page again) the
//   database is asked once, hall_powers().
//   clear()                 another account
//
// Hall.treasure.create({ THREE, world, actors, sound, stage, settings, reduced, ready, give }) -> treasure
//   ready() -> bool         nothing else goes on: no card is open, no room is changing
//   give({ kind, key, n, have })   it is mine now: into the wardrobe, the basket, the atelier's box
//   treasure.enter() · leave()     the room has been opened · is about to go
//   treasure.update(dt) · treasure.busy
//   treasure.tell(r, line)  the card over my head for something else that has been given: r as in give, line: what it was
//
// THE PARCELS are seen by whoever has eaten, and by nobody else. One at a time
// lies beside a bench, a wall or a bush where one can walk, away from pictures,
// doors, plots, pads and other people's lots; going up to it opens it. Nobody is told that there is
// one, how many are left, or that the time is over: whoever misses them
// has missed nothing they knew of. What is in it says a small card over my
// head; nothing has to be pressed, and I walk on.
"use strict";
(function (H) {
  const { TAU, clamp, smooth, hash, rng } = H.util;

  // ==================== the powers ====================
  let o = null, waits = null, dry = 0;               // waits: { deal, at }: shared with me, not asked for yet; dry: until when nothing more is to be found
  let seen = 0, since = 0, asked = false;            // of the effect I see: seconds left, when I noticed it, whether the database has been asked about it
  const mine = new Map();                            // power → { until, n, deal }; n: treasures left
  const seconds = key => Math.max(0, Number(o && o.settings[key]) || 0), least = (key, or) => { const v = o ? o.settings[key] : 0; return v == null ? or : Number(v) || 0; };
  const on = () => !!o && o.settings.hallTreatPowers === true && seconds('hallTreatSeconds') > 0;
  const gives = () => o.settings.hallItemsEnabled !== false || o.settings.gardenFruitEnabled === true || o.settings.atelierEnabled === true;
  function helps(power) {
    if (!on() || !o.member()) return false;
    if (power === 'treasure') return least('hallTreasurePerSnack', 3) > 0 && least('hallTreasureDaily', 15) > 0 && gives() && Date.now() > dry;
    return power === 'paint' || (power === 'grow' && o.garden());
  }
  // (By the clock as well: while the page is hidden the effect stands still, the database does not.)
  function grant(power) { const m = on() && o.actors.magic ? o.actors.magic() : null, g = m && m.power === power ? mine.get(power) : null; return g && g.until > Date.now() ? g : null; }
  function put(power, n, deal) {
    if (!['paint', 'treasure', 'grow'].includes(power)) return;
    mine.set(power, { until: Date.now() + (Math.max(seconds('hallTreatSeconds'), seconds('hallTreatTogether')) + H.MEAL + 5) * 1000, n: power === 'treasure' ? n : 0, deal: deal || null });
    if (power === 'treasure') dry = n > 0 ? 0 : Date.now() + 36e5;
  }
  const whole = v => (Number.isInteger(v) && v > 0 ? Math.min(v, 20) : 0);
  function got(r, deal = null) { if (on() && r && r.ok && r.power) put(r.power, whole(r.treasures), deal); }
  async function hear() {
    const t = Date.now(), m = on() && o.member() && o.actors.magic ? o.actors.magic() : null; if (waits && t - waits.at > 60000) waits = null;
    if (!m || m.left > seen + 1) { asked = false; since = t; } seen = m ? m.left : 0; if (!m || !m.power || asked || (!waits && grant(m.power))) return;
    // (Not at once: my own answer, or the other one's question, may still be on its way.)
    if (t - Math.max(since, waits ? waits.at : 0) < 3000) return;
    const w = waits; waits = null; asked = true; const by = me.id, r = await H.data.powers(); if (me.id === by) for (const p of (r && r.powers) || []) put(p, whole(r.treasures), w && w.deal);
  }
  H.powers = {
    setup(x) { o = x; if (H.treats) H.treats.helps = helps; }, on, helps, has: power => !!grant(power), got,
    deal() { const m = o.actors.me; return { seed: 1 + Math.floor(Math.random() * 2147483646), x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10 }; },
    heard(deal) { if (on() && o.member()) waits = { deal, at: Date.now() }; },
    clear() { mine.clear(); waits = null; dry = seen = 0; },
  };

  // ==================== the parcels ====================
  const REACH = 1, FAR = [2.6, 13], FIRST = 3000, NEXT = [8000, 15000];       // metres; ms until the first one, and from one to the next (never less than the four seconds the database asks for)
  const STARS = 7, OPENS = 0.55, SHOWN = 4200;
  H.treasure = { create };

  // A pouch of cloth, tied with a ribbon; 0.36 m high.
  function pouch(THREE) {
    const s = H.sculpt(THREE), HONEY = 0xffd06b, LIGHT = 0xffe6a6, CORAL = 0xff8f7a, DEEP = 0xe8705c;
    s.lathe([[0.001, 0], [0.11, 0.004], [0.155, 0.04], [0.168, 0.09], [0.15, 0.15], [0.1, 0.2], [0.052, 0.232], [0.05, 0.25], [0.085, 0.3], [0.1, 0.325], [0.07, 0.318], [0.001, 0.27]], null, 0, 0, 0, { seg: 26, paint: (x, y) => (y > 0.24 ? LIGHT : HONEY) });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, y = i % 2 ? 0.07 : 0.135, r = i % 2 ? 0.163 : 0.153; s.ball(Math.cos(a) * r, y, Math.sin(a) * r, 0.017, 0.017, 0.017, 0xfffaf0, { seg: 8 }); }
    s.ring(0, 0.24, 0, 0.056, 0.016, CORAL, { tube: 8, seg: 20 });
    for (const e of [-1, 1]) { s.ball(e * 0.05, 0.25, 0.066, 0.046, 0.027, 0.02, CORAL, { rz: e * 0.4, seg: 12 }); s.box(e * 0.026, 0.198, 0.092, 0.02, 0.07, 0.01, CORAL, { rz: e * 0.35, rx: -0.5 }); }
    s.ball(0, 0.243, 0.07, 0.021, 0.021, 0.021, DEEP, { seg: 10 });
    return s.mesh();
  }
  function star(THREE) {
    const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? 0.32 : 1; if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, 1); } return new THREE.ShapeGeometry(s);
  }

  function create({ THREE, world, actors, sound, stage, settings, reduced, ready, give }) {
    const root = new THREE.Group(), now = () => Date.now(); root.visible = false; world.scene.add(root);
    let body = null, stars = null, quest = null, here = null, shut = true, looked = 0;
    //   quest   { of, seed, i, next, from }: the parcels of one snack; i: how many have been found, from: where the next one is near
    //   here    the one that lies there: { x, z, t, near, going, fly }; going: s since it has been opened, or -s while it fades away
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();

    // ---------- where ----------
    // Free places on the floor with something beside them. The same for everybody in this room.
    function places() {
      const out = [], snug = [], wide = { x: world.settle(1e3, 0.01, 0.4).x, z: world.settle(0.01, 1e3, 0.4).z }, W = Math.max(1.2, wide.x), D = Math.max(1.2, wide.z), step = Math.max(0.45, Math.sqrt(4 * W * D / 1300)), G = world.room.kind === 'garden' ? H.gardenPlan : null, zone = G && G.zoneOf(world.room.id), site = G && (G.site ? G.site(zone) : G), V = site && site.village ? H.village : null;
      const keep = [...world.doors.map(d => ({ x: d.x, z: d.z, r: (d.reach || 0.9) + 1.1 })), ...world.seats.map(s => ({ x: s.x, z: s.z, r: 1.15 })), ...[world.gift, world.post, world.sign, world.letter].filter(Boolean).map(k => ({ x: k.x, z: k.z, r: 1.4 })),
        ...(G ? [...(V ? [] : G.PLOTS.map(q => ({ x: q.x, z: q.z, r: G.ROOM[q.size].block + 0.75 }))), ...(V ? [] : G.PADS.map(q => ({ x: q.x, z: q.z, r: 1.6 })))] : [])];
      // In the ateliers' village never on somebody's lot, nor between a house and the wall behind it. The same for a
      // lot that is free: another visitor may see it taken already. However large a yard is, and so far beside it that its fence does not matter
      // (0.8, below): these places have to be the same for whoever shares the snack.
      const lots = V ? V.LOTS.map(l => ({ x: l.x, z: l.z, c: Math.cos(l.yaw), s: Math.sin(l.yaw) })) : [], half = V && V.YARD.w / 2 + 0.9;
      const lotted = (x, z) => lots.some(l => { const a = x - l.x, b = z - l.z, u = a * l.c - b * l.s, d = -a * l.s - b * l.c; return Math.abs(u) < half && d > -0.6; });
      for (let x = -W; x <= W; x += step) for (let z = -D; z <= D; z += step) {
        const s = world.settle(x, z, 0.36); if (Math.hypot(s.x - x, s.z - z) > 0.02 || world.artAt(x, z) || lotted(x, z) || keep.some(k => Math.hypot(k.x - x, k.z - z) < k.r)) continue;
        const b = world.settle(x, z, 0.8), q = { x, z }; out.push(q); if (Math.hypot(b.x - x, b.z - z) > 0.05) snug.push(q);
      }
      return snug.length > 5 ? snug : out;
    }
    function find() {
      const m = actors.me, from = quest.from || (quest.of.deal ? { x: 0, z: 0 } : m), alone = !quest.of.deal, r = rng(hash(`${quest.seed}|${quest.i}|${world.room.id}`));
      const all = places().map(q => ({ ...q, k: r(), d: Math.hypot(q.x - from.x, q.z - from.z) })).filter(q => q.d > (quest.from || alone ? FAR[0] : 0) && (!alone || Math.hypot(q.x - m.x, q.z - m.z) > 2)), near = all.filter(q => q.d < FAR[1]);
      for (const q of (near.length ? near : all).sort((a, b) => a.k - b.k).slice(0, 14)) { const w = world.route(m.x, m.z, q.x, q.z), e = w[w.length - 1]; if (e && Math.hypot(e.x - q.x, e.z - q.z) < 0.4) return q; }
      return null;
    }

    // ---------- there and gone ----------
    function build() {
      body = pouch(THREE); stars = new THREE.InstancedMesh(star(THREE), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), STARS); stars.frustumCulled = false;
      for (let i = 0; i < STARS; i++) stars.setColorAt(i, C.setHex([0xffd34d, 0xfff4c4, 0xffa98f][i % 3])); root.add(H.blob(THREE, 0.62, 0.62), body, stars);
    }
    function lay() {
      const q = find(); if (!q) { quest.next = now() + 10000; return; } if (!body) build();
      here = { x: q.x, z: q.z, t: 0, near: 0, going: 0 }; root.position.set(q.x, 0, q.z); body.rotation.y = hash(`${quest.seed}|${quest.i}`) % 628 / 100; root.visible = true; body.scale.setScalar(1e-3);
    }
    const gone = () => { here = null; root.visible = false; };
    function open() {
      const q = quest, g = q.of; here.going = 1e-4; q.i++; q.from = { x: here.x, z: here.z }; q.next = now() + (g.deal ? NEXT[0] + 2000 : NEXT[0] + Math.random() * (NEXT[1] - NEXT[0]));
      sound.play('pop'); g.n--; ask(g);
    }
    async function ask(g) {
      const ticket = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
      const by = me.id; let r = await H.data.treasure(ticket);
      // The same ticket once more: an answer that was lost, or a moment too early.
      if (!r.ok && (r.reason === 'error' || r.reason === 'soon')) { await new Promise(go => setTimeout(go, r.reason === 'soon' ? 4300 : 1500)); if (me.id === by) r = await H.data.treasure(ticket); }
      if (me.id !== by) return; if (r.ok || r.reason !== 'error') g.n = r.ok ? whole(r.left) : 0; if (r.reason === 'many') dry = now() + 36e5;
      if (r.ok) { give(r); show(r); sound.play('gift'); }
    }

    // ---------- every picture ----------
    function update(dt) {
      hear(); const g = grant('treasure'), m = actors.me;
      if (g && (!quest || quest.of !== g)) quest = { of: g, seed: g.deal ? g.deal.seed : Math.floor(Math.random() * 1e9), i: 0, next: now() + FIRST, from: g.deal ? { x: g.deal.x, z: g.deal.z } : null };
      if (!g) quest = null;
      if (here && !here.going && (!quest || shut || (looked += dt) > 1)) { looked = 0; const s = quest && !shut ? world.settle(here.x, here.z, 0.3) : null; if (!s) here.going = -1e-4; else if (Math.hypot(s.x - here.x, s.z - here.z) > 0.15) gone(); }     // (somebody has furnished the place)
      if (quest && !here && !shut && g.n > 0 && now() > quest.next && ready()) lay();
      if (here) { const d = Math.hypot(m.x - here.x, m.z - here.z); if (!here.going && here.t > 0.4 && d < REACH && g.n > 0 && ready()) open(); draw(dt, d); }
      follow();
    }
    function draw(dt, d) {
      const h = here; h.t += dt; h.near += (clamp((4.5 - d) / 3, 0, 1) - h.near) * Math.min(1, dt * 4);
      let k = reduced ? 1 : smooth(h.t / 0.5), hop = 0, fly = 0;
      if (h.going > 0) { h.going += dt; const u = h.going / OPENS; if (u >= 1.6) { gone(); return; } fly = u; hop = reduced ? 0 : Math.sin(Math.min(1, u) * Math.PI) * 0.16; k = u < 0.55 ? 1 + 0.25 * smooth(u / 0.55) : Math.max(1e-3, 1.25 * (1 - smooth((u - 0.55) / 0.45))); }
      else if (h.going < 0) { h.going -= dt; k = Math.max(1e-3, 1 + h.going / 0.6); if (h.going < -0.6) { gone(); return; } }
      const sway = reduced ? 0 : Math.sin(h.t * 5) * 0.05 * h.near; body.scale.setScalar(k); body.position.y = hop; body.rotation.z = sway;
      // Little stars going up from it: more of them, and larger, the nearer I am. They face the camera.
      const c = world.camera.position, turn = Math.atan2(c.x - h.x, c.z - h.z);
      for (let i = 0; i < STARS; i++) {
        const own = reduced ? (i + 0.5) / STARS : (h.t * (0.22 + 0.03 * (i % 3)) + i / STARS) % 1, a = i * 2.4 + own * 1.2, wide = fly ? 0.2 + 0.75 * smooth(Math.min(1, fly)) : 0.15 + 0.1 * Math.sin(own * Math.PI);
        const y = fly ? 0.25 + Math.sin(Math.min(1, fly) * 2.2) * (0.35 + 0.06 * i) : 0.16 + own * 0.75, size = (fly ? 0.055 * (1 - smooth((fly - 0.6) / 0.9)) : (0.024 + 0.024 * h.near) * Math.sin(own * Math.PI) * Math.min(1, k)) + 1e-4;
        M.makeRotationY(turn).scale(S.setScalar(size)).setPosition(P.set(Math.cos(a) * wide, y, Math.sin(a) * wide)); stars.setMatrixAt(i, M);
      }
      stars.instanceMatrix.needsUpdate = true;
    }

    // ---------- what was in it ----------
    // Made with the page, so that no layer is added when it comes up: only transform and opacity change.
    const card = H.ui.make('div', 'hall-found'), pic = H.ui.make('span', 'hall-found-pic'), words = H.ui.make('span', 'hall-found-words'), over = H.ui.make('small'), name = H.ui.make('b'), where = H.ui.make('small'); let until = 0, size = null;
    const spoken = H.ui.make('p', 'hallu-sr'); spoken.setAttribute('role', 'status'); card.setAttribute('aria-hidden', 'true'); words.append(over, name, where); card.append(pic, words);
    (stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels')).before(card, spoken);
    function show(r, line = tr('treasureFound')) {
      over.textContent = line;
      const fruit = r.kind === 'fruit', el = fruit ? H.ui.icon('fruit') : r.kind === 'item' ? H.ui.item(r.key, 52) : window.atelierItemPic(r.key, 52);
      name.textContent = fruit ? tr(r.n === 1 ? 'treasureFruit' : 'treasureFruits', { n: r.n }) : r.kind === 'item' ? window.hallItemName(r.key) : window.atelierItemName(r.key);
      where.textContent = tr(fruit ? 'treasureToBasket' : r.kind === 'item' ? 'treasureToCloset' : 'treasureToAtelier'); pic.replaceChildren(el); if (r.kind === 'item' && H.ui.sheet) H.ui.sheet(pic);
      until = now() + SHOWN; size = { w: card.offsetWidth, h: card.offsetHeight }; spoken.textContent = `${over.textContent} ${name.textContent}. ${where.textContent}`;
    }
    function follow() {
      if (!until) return; if (now() > until) { until = 0; card.classList.remove('on'); return; }
      const m = actors.me, w = stage.clientWidth, h = stage.clientHeight; V.set(m.x, m.doll.height() + 0.14 + (m.seat ? m.seat.y - H.RIG.body.bottom : 0), m.z).project(world.camera);
      const x = clamp((V.x + 1) / 2 * w, size.w / 2 + 10, Math.max(size.w / 2 + 10, w - size.w / 2 - 10)), y = clamp((1 - V.y) / 2 * h, size.h + 74, h - 8);
      card.style.transform = `translate3d(${(x - size.w / 2).toFixed(1)}px,${(y - size.h).toFixed(1)}px,0)`; card.classList.add('on');
    }

    return {
      update, tell: show,
      enter() { shut = false; if (quest) { quest.next = Math.max(quest.next, now() + FIRST); quest.from = null; } },
      leave() { shut = true; gone(); until = 0; card.classList.remove('on'); },
      get busy() { return !!here && (here.going !== 0 || here.t < 0.6 || here.near > 0.02); }, get here() { return here && { x: here.x, z: here.z, open: here.going !== 0 }; }, places,
    };
  }
})(window.Hall);
