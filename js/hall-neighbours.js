// Hall.neighbours — the cats that live with other members, out for a stroll by themselves (2026-12-28). What they are, and
// what must never be there: js/hall-tale-plan.js, "1 THE NEIGHBOURS' CATS". Needs i18n, common.js, hall-core.js, hall-tale-plan.js,
// hall-neighbour-data.js, hall-cat-plan.js, hall-cat-body.js, hall-cat-mate.js (feet: on whose legs they walk), hall-cat-life.js (its
// cards), hall-garden-plan.js, hall-garden-land.js. Made and used by js/hall.js only. ?mock&noneighbours: the option is off.
//
// Hall.neighbours.on(settings) -> bool
// Hall.neighbours.create(h) -> neighbours       h: js/hall-cat-plan.js, THE SCREENS, and treatFace(button, { n, key }): the button for a treat shows which, and how many
//   enter(room, last) · leave() · update(dt, now)
//   here                 those that can be seen: [{ id, kind, name, wear, knows, x, y, z, yaw, state, neighbour: true }], added to world.cats
//   tap(cat)             up to it, and it is stroked; beside it already: its card
//   offer(left) -> n     stroke, a treat, "who are you?": as many as there is room for, in that order
//   near(range) -> the one beside me that is nearest, or null · treat(cat, key | null)   up to it with a treat out of my bag
//   home(on)             in my atelier: my cat's friend comes now, or goes. It comes by itself as well (HOME)
//   picnic({ n, at: { x, z, yaw }, mid } | null) -> id | null      I sit at a picnic (js/hall-picnic.js), and there is a place at `at`: the nearest that knows me comes and
//                        stays; its id once it is there. null: it is over
//   keep(above)          what the camera is to keep above the buttons (world.follow), or null
//   still()              for a photograph, as cats.still in js/hall-cat.js · busy   one of them is on its feet
//   debug                for trying it out (H.isLocal)
//
// WHO IS WHERE. Hall.neighbourData.near() says which cats I meet in this hour, those that remember me first. They are dealt out to
// the places (MOST) in an order that is another one every hour, one to each before anyone gets a second. Nobody else is told: others meet others.
// WHAT THEY DO. They sit, doze and stretch where the garden's own cats might (catLand.spots, world.catSpots), but never where one
// of those, a person or one of the village's people is; on the floor only, benches are for the others. One that remembers me runs up to me
// once a visit, a friend with a flower now and then. One that does not know me yet looks up, sits down and comes a step nearer: it is curious,
// never afraid. While I look at a picture or do something with my hands nobody comes. All of it is drawn by lot, for me alone, and moves nothing else.
"use strict";
(function (H) {
  const T = H.talePlan, P = H.catPlan; if (!T || !P) return;
  const { clamp, smooth, heading, forward, hash, rng } = H.util;
  const BESIDE = 2.3, AT = 1.5, STAYS = 1.8;            // m: in reach for a treat out of the menu; its buttons come up, and are gone again
  const RUNS = 10, LOOKS = 3.4;                         // m from me at which one that remembers me, and one that does not, takes notice of me
  const FIRST = 2.4, NEXT = 5;                          // s after I have come in, and between two of them
  const FLOWER = 0.45;                                  // how often a friend brings one
  const HOME = { comes: 0.6, after: [28, 70], stays: [60, 100], again: 420 };      // s; comes: in how many visits to my atelier
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), any = l => l[Math.floor(Math.random() * l.length)], between = ([a, b]) => a + Math.random() * (b - a);
  const D = () => H.neighbourData;
  const on = s => !!(T.neighbours(s) && D() && D().near && H.catBody && H.catMate && H.gardenPlan && H.gardenLand && H.gardenLand.catLand);
  H.neighbours = { on, create };

  function create(h) {
    const { THREE, world, actors, settings, reduced, say } = h, me = actors.me, G = H.gardenPlan, C = () => h.life().cards, F = () => h.mates().feet;
    let room = null, turn = 0, clock = 0, came = 0, met = 0, list = [], here = [], place = null, warm = 0;
    let pal = null, due = Infinity, busy = false, toss = null, feast = null;          // pal: my cat's friend in my atelier, { m, stage, until }

    // ==================== who is here ====================
    const places = () => h.rooms().some(r => r.village) ? ['garden', 'village', 'main'] : ['garden', 'main'];
    function placeOf(r) {
      if (r.kind === 'main') { const first = h.rooms().find(k => k.kind === 'main'); return first && first.id === r.id ? 'main' : null; } if (r.kind !== 'garden') return null;
      const zone = G.zoneOf(r.id), home = h.garden() && h.garden().home; return zone === 1 ? 'garden' : zone === 100 + ((home && home.village) || 1) ? 'village' : null;
    }
    // One for each place, then a second one where there may be two.
    function deal(l, hour) {
      const r = rng(hash(`neighbours|${hour}`)), slots = [], all = places();
      for (let n = 0; n < 9; n++) { const round = all.filter(k => T.MOST[k] > n); if (!round.length) break; for (let i = round.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [round[i], round[j]] = [round[j], round[i]]; } slots.push(...round); }
      return l.map((k, i) => ({ k, at: slots[i] })).filter(e => e.at);
    }
    async function enter(next) {
      leave(); room = next; came = met = clock; place = placeOf(next); const mark = turn, home = next.kind === 'atelier' && !!next.mine; if (!place && !home) return;
      const l = await D().near(); if (mark !== turn || !room) return;
      if (home) { due = D().buddy && Math.random() < HOME.comes ? clock + between(HOME.after) : Infinity; return; }
      const most = Math.max(1, T.MOST[place] - (world.less ? 1 : 0)); for (const { k } of deal(l || [], Math.floor(Date.now() / 1000 / T.SPELL)).filter(e => e.at === place).slice(0, most)) join(k);
    }
    // known: what the data says of it. It has been here all along: that is how one comes upon it.
    function make(known) {
      const m = F().mate({ kind: known.kind, wear: known.wear || {}, tricks: [] }, `n:${known.id}`, () => null); m.mate = false; m.neighbour = true; m.known = known; m.kind = known.kind; m.name = P.say(P.name(known.name) || P.kind(known.kind)); m.wear = known.wear || {}; m.knows = known.knows || 'new';
      m.greeted = false; m.rests = 0; m.again = 40 + Math.random() * 40; return m;
    }
    function join(known) {
      const m = make(known), q = spot(m, 2.6); if (!q) return; m.x = q.x; m.z = q.z; m.yaw = q.yaw || 0; m.settled = true; list.push(m);
    }
    function gone(m) { F().away(m); list = list.filter(k => k !== m); here = here.filter(k => k !== m); if (pal && pal.m === m) pal = null; if (toss && toss.m === m) toss = null; if (feast && feast.m === m) feast = null; }
    function leave() { turn++; for (const m of list.slice()) gone(m); list = []; here = []; pal = null; due = Infinity; toss = feast = null; busy = false; room = place = null; for (const k of Object.values(b)) h.hide(k, true); beside = null; }

    // ==================== where ====================
    const others = m => [...((h.cats() && h.cats().here) || []), ...(h.mates().here || []), ...(world.folk || []), ...list].filter(c => c !== m);
    const goalOf = c => (c.path && c.path.length ? c.path[c.path.length - 1] : c);
    // Free for a while: nobody is or is going there, nobody looks at a picture from there, and no door is near.
    function fits(q, m, far = 0) {
      return F().isFree(q.x, q.z) && dist(q, me) > far && world.doors.every(d => dist(d, q) > 1.3) && actors.people.every(p => dist(p, q) > 0.8) && others(m).every(c => dist(c, q) > 0.9 && dist(goalOf(c), q) > 0.9) && world.arts.every(a => !a.stand || dist(a.stand, q) > 0.85) && world.seats.every(s => { const f = forward(s.yaw); return Math.hypot(s.x + f.x * 0.6 - q.x, s.z + f.z * 0.6 - q.z) > 0.6; });
    }
    function spot(m, far = 0, from = null) {
      const wet = !!world.sky && world.sky.rain > 0.3, all = place === 'main' ? world.catSpots : land().spots.filter(q => !q.seat), l = all.filter(q => (!from || (dist(q, from) > 1 && dist(q, from) < 11)) && fits(q, m, far)), dry = wet ? l.filter(q => !q.sun) : [];
      return dry.length ? any(dry) : l.length ? any(l) : null;
    }
    const land = () => H.gardenLand.catLand(G.zoneOf(room.id));

    // ==================== what they do ====================
    const look = () => F().faceOf(me), toMe = m => () => heading(m.x, m.z, me.x, me.z), voice = (m, name) => { if (m.body.onSound) m.body.onSound(name); };
    // Whether I have a moment for one of them.
    function free() { return !me.walking && me.still > 0.4 && !me.hop && !me.eat && !me.petting && !me.busy && !me.low && !me.led && !h.moving() && h.quiet() && !h.anyOpen() && !h.arranging() && !document.hidden && !(h.garden() && h.garden().holding) && !(h.walks() && h.walks().state); }
    // Mine comes first: it may be on its way to me itself.
    const mineBusy = () => { const c = h.mates().mine; return !!c && ['call', 'greet', 'errand', 'show'].includes(c.doing); };
    function meet(m) {
      m.greeted = true; met = clock; const f = F(), friend = m.knows === 'friend', art = !!me.art;
      if (m.knows === 'new') {
        f.plan(m, 'meet', [{ rest: 'stand', for: 0.9, look }, { run: () => { m.body.mood('curious'); voice(m, 'chirp'); f.notice(me, m, 2.5); } }, { turn: toMe(m) }, { rest: 'sit', for: 3.5, look }, ...(art ? [] : [{ go: () => (dist(m, me) < 4 ? f.beside(m, me, 1.0) : null), pace: 0.6 }, { turn: toMe(m) }]), { rest: 'sit', for: 11, look }]); return;
      }
      const flower = friend && !art && Math.random() < FLOWER, gift = flower ? [{ run: () => { m.body.carry(null); m.body.brings = 'flower'; } }, { play: 'bring', at: look }] : [];
      f.plan(m, 'meet', [{ rest: 'stand', for: 0.35, look }, { run: () => { voice(m, 'trill'); f.notice(me, m, 4); } }, ...(flower ? [{ carry: 'flower' }] : []), { go: () => f.beside(m, me, 0.64), pace: reduced ? 1.5 : 3.1 }, { go: () => (dist(m, me) < 0.95 ? null : f.beside(m, me, 0.64)), pace: 2 }, { turn: toMe(m) },
        { run: () => { m.came = true; m.body.mood(friend ? 'love' : 'glad'); voice(m, 'meow'); } }, ...gift, ...(me.seat || art ? [] : [{ play: friend && !flower ? 'bump' : 'rub', at: look }]), { rest: 'sit', for: 6, look }, { run: () => noses(m) }, { rest: 'sit', for: 8, look }]);
    }
    // My cat is here as well: they say hello, nose to nose.
    function noses(m) {
      const c = h.mates().mine, f = F(); if (!c || c.y > 0.05 || dist(c, m) > 2.8 || f.hidden(c) || c.doing !== 'wait') return; const a = forward(heading(c.x, c.z, m.x, m.z)), q = { x: c.x + a.x * 0.5, z: c.z + a.z * 0.5 }, nose = k => () => ({ x: k.x, y: 0.18, z: k.z }); if (!f.isFree(q.x, q.z)) return;
      f.plan(m, 'meet', [{ go: q, pace: 0.8 }, { turn: () => heading(m.x, m.z, c.x, c.z) }, { play: 'hello', at: nose(c), on: () => { h.mates().errand([{ play: 'hello', at: nose(m) }]); } }, { rest: 'sit', for: 6, look: nose(c) }]);
    }
    // By itself: a while here, a while there.
    function live(m) {
      const f = F(), wet = !!world.sky && world.sky.rain > 0.3, rest = m.settled ? null : spot(m, 1.2, m); m.settled = false; m.rests++;
      const doze = [{ rest: 'loaf', for: 5 + Math.random() * 8 }, { rest: Math.random() < 0.5 ? 'curl' : 'sleep', for: 22 + Math.random() * 30 }, { rest: 'stretch', for: 3.5 }], sit = [{ rest: 'sit', for: 8 + Math.random() * 10 }, { rest: 'loaf', for: 10 + Math.random() * 16 }], game = !reduced && !wet && place !== 'main' && Math.random() < 0.3 ? [{ play: 'butterfly', at: () => { const a = forward(m.yaw); return { x: m.x + a.x, y: 0.4, z: m.z + a.z }; } }] : [];
      f.plan(m, 'life', [...(rest ? [{ go: rest, pace: wet ? 1.5 : 0.55 }, ...(rest.yaw != null ? [{ turn: rest.yaw }] : [])] : []), ...(Math.random() < 0.5 ? doze : [...game, ...sit])]);
    }
    // It has been stroked, or has had a treat: it does not walk off at once.
    function stays(m) { if (m.leaves || (pal && pal.m === m) || dist(m, me) > 3 || m.y > 0.05) return; F().plan(m, 'meet', [{ turn: toMe(m) }, { rest: 'sit', for: 9, look }, { rest: 'loaf', for: 12 }]); }
    // Something to eat, and on the grass: it does not have to be asked twice.
    function picnic(p) {
      const f = F(); if (!p || !room || room.kind !== 'garden') { if (feast) { const { m } = feast; feast = null; if (m.body && m.doing === 'feast') { f.drop(m); m.doing = 'life'; m.settled = true; } } return null; }
      if (feast && (feast.n !== p.n || feast.m.leaves)) feast = null;
      if (!feast) {
        const m = here.filter(k => k.knows !== 'new' && !k.meal && !k.pet && !k.body.busy && k.y < 0.05).sort((a, b) => dist(a, me) - dist(b, me))[0]; if (!m) return null; feast = { m, n: p.n, at: p.at, mid: p.mid, there: false }; m.greeted = true;
        f.plan(m, 'feast', [{ rest: 'stand', for: 0.4, look }, { run: () => voice(m, 'trill') }, { go: p.at, pace: 1.7 }]);
      }
      return feast.there ? feast.m.known.id : null;
    }
    function eats(m) {
      const f = F(), { at, mid } = feast, food = () => ({ x: mid.x, y: 0.2, z: mid.z }); if (dist(m, at) > 0.25) { f.plan(m, 'feast', [{ go: at, pace: 1.2 }]); if (m.lost > 1 || (feast.tries = (feast.tries || 0) + 1) > 6) { feast = null; m.doing = 'life'; } return; }
      const first = !feast.there, r = Math.random(); feast.there = true; feast.tries = 0; f.plan(m, 'feast', [{ turn: at.yaw }, ...(first ? [{ run: () => { m.body.mood(m.knows === 'friend' ? 'love' : 'glad'); f.notice(me, m, 3); } }, { rest: 'sit', for: 5, look: food }] : r < 0.35 ? [{ rest: 'sit', for: 2.5, look }, { rest: 'eat', for: 3.4 }, { run: () => m.body.mood('love') }, { rest: 'sit', for: 5, look }] : r < 0.5 ? [{ play: 'sniff', at: food }, { rest: 'sit', for: 5, look: food }] : r < 0.8 ? [{ rest: 'sit', for: 7, look: Math.random() < 0.5 ? food : look }] : [{ rest: 'loaf', for: 14 }])]);
    }
    // Later on, while I stay: it comes and sits with me for a while.
    function visit(m) { const f = F(); m.again = 60 + Math.random() * 60; f.plan(m, 'meet', [{ go: () => f.beside(m, me, 0.76), pace: 1.0 }, { turn: toMe(m) }, { run: () => { m.body.mood(any(['glad', 'love', 'curious'])); f.notice(me, m, 2.5); } }, ...(me.seat || me.art || m.knows !== 'friend' ? [] : [{ play: 'rub', at: look }]), { rest: 'sit', for: 8, look }, { rest: 'loaf', for: 9 }]); }
    function think(m, dt) {
      const f = F(), b = m.body, s = m.steps[0], acts = s && s.begun && (s.play || s.jump); if (m.meal) { f.eats(m, dt); if (!m.meal) stays(m); return; } if (b.busy || acts) { f.read(m); if (acts) f.carryOut(m, dt); return; }
      if (m.pet) { if (f.handled(m, dt)) return; stays(m); } if (m.leaves) { if (m.steps.length) f.carryOut(m, dt); else m.leaves = 2; return; }
      if (m.lost > 2.5) { m.lost = 0; f.drop(m); b.rest('stand'); }
      if (m.waits > 0) { m.waits -= dt; b.rest('sit'); b.look(me.x, 0.7, me.z); m.v = 0; return; }                    // (I am on my way to it: it waits for me)
      if (pal && pal.m === m) { if (m.steps.length) f.carryOut(m, dt); else b.rest('sit'); return; }
      if (feast && feast.m === m) { if (m.steps.length) f.carryOut(m, dt); else eats(m); return; }
      // Nobody has to walk round it.
      const next = m.steps[0], rests = next && next.rest, close = rests && (actors.people.find(p => p.walking && dist(p, m) < 0.42) || (world.folk || []).find(p => dist(p, m) < 0.42) || (m.doing === 'life' && others(m).find(c => dist(c, m) < 0.3))); if (close) { f.plan(m, 'life', [{ go: f.beside(m, close, 0.95, false), pace: 1.4 }, { rest: 'sit', for: 5 }]); return; }
      // I have walked on: it does not go through with it. Has it not been with me yet, it will come another time.
      const d = dist(m, me); if (m.doing === 'meet' && me.walking && next && d > (next.go ? 5 : 2.2)) { f.drop(m); if (next.go && m.knows !== 'new' && !m.came) { m.greeted = false; met = clock; } m.doing = 'life'; m.settled = true; }
      const can = m.doing !== 'meet' && m.doing !== 'show' && clock - came > FIRST && clock - met > NEXT && !mineBusy() && free();
      if (can && !m.greeted && d < (m.knows === 'new' ? LOOKS : RUNS)) { meet(m); return; }
      if (m.greeted && m.doing === 'life' && m.knows !== 'new') { m.again -= dt; if (m.again < 0 && can && d < 7 && b.state !== 'sleep' && b.state !== 'curl') { met = clock; visit(m); return; } }
      if (m.steps.length) f.carryOut(m, dt); else live(m);
    }

    // ==================== my cat's friend ====================
    const mineHere = () => { const c = h.mates().mine; return c && c.body && !c.nest && !c.meal && !c.pet && !c.bye ? c : null; };
    function door() { const l = world.doors.slice().sort((a, c) => dist(a, me) - dist(c, me)), d = l[0]; if (!d) return null; const f = forward(d.yaw); return { x: d.x - f.x * 0.45, z: d.z - f.z * 0.45, yaw: d.yaw + Math.PI }; }
    function call() {
      const known = D().buddy, c = mineHere(), at = door(); if (pal || !known || !c || !at || h.arranging() || !room || room.kind !== 'atelier' || !room.mine) return false;
      const f = F(), was = (D().list || []).find(k => k.id === known.id), m = make({ ...known, knows: known.knows || (was && was.knows) }), from = f.isFree(at.x, at.z) ? at : { ...f.beside(m, { ...at }, 0.5, false), yaw: at.yaw }; m.x = from.x; m.z = from.z; m.yaw = from.yaw; m.greeted = true; list.push(m); pal = { m, stage: 'new', until: Infinity, waited: 0 }; return true;
    }
    // It is at the door (its body has been made): over to mine, and hello.
    function comes() {
      const { m } = pal, c = mineHere(), f = F(); pal.stage = 'in'; if (!c) { out(); return; }
      const nose = () => ({ x: c.x, y: 0.18, z: c.z }), up = c.y > 0.05; f.plan(m, 'pal', [{ rest: 'stand', for: 1, look: () => ({ x: c.x, y: 0.3 + c.y, z: c.z }) }, { run: () => { voice(m, 'meow'); } }, { go: () => f.beside(m, c, up ? 0.8 : 0.5, false), pace: 0.9 }, { turn: () => heading(m.x, m.z, c.x, c.z) },
        ...(up ? [{ rest: 'sit', for: 2.5, look: nose }] : [{ play: 'hello', at: nose, on: () => { if (!h.mates().busyWith(c) && !c.body.busy && !c.down && !['sleep', 'curl'].includes(c.body.state)) f.plan(c, 'near', [{ play: 'hello', at: () => ({ x: m.x, y: 0.18, z: m.z }) }]); } }]), { run: () => { pal.stage = 'down'; } }]);
    }
    // A place on the floor where the two of them have room, as near as can be; how each lies there.
    const SIDE = () => (H.catBody.beside ? 'beside' : 'curl');
    function bed(at, c, m) {
      const f = F(), o = H.catBody.beside ? H.catBody.beside(c.cat, m.cat) : { x: 0.42, z: 0, yaw: Math.PI };
      const next = q => { const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw); return { x: q.x + o.x * cs + o.z * sn, z: q.z - o.x * sn + o.z * cs, yaw: q.yaw + o.yaw }; };
      const okay = (q, r) => f.isFree(q.x, q.z, r) && world.doors.every(d => dist(d, q) > 1.1) && actors.people.every(p => dist(p, q) > 0.6), tries = [{ x: at.x, z: at.z, yaw: c.yaw }]; for (let i = 0; i < 90; i++) { const a = Math.random() * H.util.TAU, r = 0.3 + i * 0.035; tries.push({ x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, yaw: Math.random() * H.util.TAU }); }
      // First where I can see them and get to them; else wherever there is room.
      for (const open of [true, false]) for (const q of tries) { const r = open ? 0.42 : 0.22; if (!okay(q, r)) continue; const p = next(q); if (okay(p, r) && !(open && (f.hidden(q) || f.hidden(p)))) return { a: q, b: p }; } return null;
    }
    // Both lie down. When mine is up on something, or has something to do, its friend curls up by itself.
    function together(dt) {
      const { m } = pal, c = mineHere(), f = F(); if (c && (c.body.busy || h.mates().busyWith(c)) && (pal.waited += dt) < 16) { m.body.look(c.x, 0.3 + c.y, c.z); return; }       // (it is in the middle of something)
      const long = between(HOME.stays); pal.until = clock + long + 14; pal.stage = 'sleep'; pal.with = null;
      const q = c && !c.body.busy && !h.mates().busyWith(c) ? bed(c.down || c, c, m) : null;
      if (!q) { f.plan(m, 'pal', [{ rest: 'loaf', for: 5 }, { rest: 'curl', for: long }, { rest: 'stretch', for: 3.5 }]); return; }
      const lie = (at, wait) => [...(wait ? [{ rest: 'stand', for: wait }] : []), { go: at, pace: 0.6 }, { run: () => { const k = wait ? m : c; if (dist(k, at) < 0.12) { k.x = at.x; k.z = at.z; } } }, { turn: at.yaw }, { rest: SIDE(), for: long + 6 }, { rest: 'stretch', for: 3.5 }]; pal.with = c; pal.bed = q; f.plan(c, 'sleep', lie(q.a, 0)); f.plan(m, 'pal', lie(q.b, 1.6));
    }
    function hosting(dt) {
      if (!room || room.kind !== 'atelier') return; if (h.arranging()) { if (pal) { gone(pal.m); } due = Math.max(due, clock + 40); return; }
      if (!pal) { if (clock > due && !h.anyOpen() && h.quiet() && !me.busy) { due = Infinity; if (!call()) due = clock + 30; } return; }
      const { m } = pal; if (!m.body || m.pet || m.meal) return;
      if (pal.stage === 'new') { comes(); return; } if (pal.stage === 'down') { together(dt); return; }
      // Mine has got up, or been called away: its friend looks after it, then it goes home.
      if (pal.stage === 'sleep') {
        const c = pal.with; if (c && (h.mates().mine !== c || c.nest || c.doing !== 'sleep' || c.steps.length < 1)) { pal.with = null; F().plan(m, 'pal', [{ rest: 'sit', for: 5, look: () => ({ x: c.x, y: 0.3 + c.y, z: c.z }) }, { rest: 'stretch', for: 3.5 }]); }
        if (!m.steps.length || clock > pal.until) out();
      } else if (pal.stage === 'out' && !m.steps.length) m.leaves = 2;
    }
    function out() {
      if (!pal || pal.stage === 'out') return; const { m } = pal, f = F(), d = door(); pal.stage = 'out'; due = clock + HOME.again; f.plan(m, 'pal', [{ rest: 'stand', for: 0.6, look }, { run: () => { voice(m, 'meow'); } }, ...(d ? [{ go: f.isFree(d.x, d.z) ? d : f.beside(m, d, 0.5, false), pace: 1.0 }] : [])]);
    }
    function home(go = true) { if (go) return call(); if (pal) out(); return !!pal; }

    // ==================== every frame ====================
    function update(dt, wall) {
      clock += dt; if (!room) return; dt = Math.min(dt, 0.1); const f = F(), cam = world.camera.position; hosting(dt); if (toss) lay();
      for (const m of list.slice()) {
        if (!m.body) { f.embody(m); if (!m.body) continue; if (!pal) m.pop = 1; }
        if (m.news && !m.pet && !m.meal && !me.petting && !toss && !h.anyOpen()) { say(tr(m.news, { name: m.name }), 6); m.news = null; }
        think(m, dt); if (!list.includes(m)) continue; if (m.leaves === 2) { m.pop -= dt / 0.3; if (m.pop <= 0) { gone(m); continue; } } else m.pop = Math.min(1, m.pop + dt / 0.28);
        if (!m.body.busy) f.write(m); const off = Math.hypot(m.x - cam.x, m.y + 0.2 - cam.y, m.z - cam.z); m.body.update(dt, wall, off); if (m.body.busy) f.read(m);
        m.body.root.scale.setScalar(m.pop >= 1 ? 1 : Math.max(0.001, smooth(m.pop))); m.body.root.visible = off > 0.45;
      }
      here = list.filter(m => m.body && m.pop >= 1 && !m.leaves);
    }

    // ==================== a hand, a treat ====================
    const tooBusy = m => say(tr('catLifeBusy', { name: m.name }), 4);
    // What the answer says: it may remember me from now on. It is gone: off it goes, no reason is known.
    function told(m, r) {
      if (r.reason === 'gone') { bye(m); return; } if (!r.ok || !r.knows || r.knows === m.knows) return; const first = m.knows === 'new'; m.knows = r.knows; m.news = first ? 'neighbourRemembers' : 'neighbourFriends';
    }
    function bye(m) { if (m.leaves) return; if (pal && pal.m === m) { out(); return; } m.leaves = 1; const q = spot(m, 4, m) || null; F().plan(m, 'life', q ? [{ go: q, pace: 1.3 }] : []); }
    function wait(m) { if (['meet', 'life'].includes(m.doing) && !m.body.busy && !(m.steps[0] && m.steps[0].rest && m.steps[0].rest !== 'stand')) { F().drop(m); m.waits = 7; } }
    function stroke(m) {
      if (m.eating) { say(tr('hallCatBusy'), 4); return; } const mark = turn; let tries = 0; wait(m);
      const lie = () => {
        if (mark !== turn || !list.includes(m)) return; m.waits = 0; if (m.body.busy) { m.body.stop(); F().read(m); } const at = F().palm(m, me);
        if (!at) { if (++tries < 8) setTimeout(() => { if (mark === turn && !me.walking && !me.petting && !h.anyOpen()) lie(); }, 350); else tooBusy(m); return; }
        m.greeted = true; actors.pet(null, at); world.across(me, at, me.seat ? me.seat.yaw : null, [...actors.peers.values()]); say(tr('catLifePurrs', { name: m.name }), 4); D().stroked(m.known.id).then(r => { if (mark === turn) told(m, r); });
      }; h.visit(m, null, lie);
    }
    async function treat(m, key = null) {
      if (!m || busy || toss) return; if (!me.id && !h.member()) { h.ask('cat'); return; } if (!h.member()) { say(tr('catLifeSignupFirst'), 5); return; }
      const have = C().stock(); if (!have.length) { say(tr('catLifeNoTreat'), 5); return; } if (!key) { if (have.length > 1) { C().choose(have, k => treat(m, k)); return; } key = have[0].key; }
      if (m.eating) { say(tr('hallCatBusy'), 4); return; } if (dist(m, me) > 2.5) say(tr('catTreatGoing', { cat: m.name }), 5); wait(m); h.visit(m, key, () => { give(m, key); });
    }
    async function give(m, key) {
      if (busy || toss || !list.includes(m)) return; m.waits = Math.max(m.waits || 0, 4); busy = true; const mark = turn, r = await D().fed(m.known.id, key); busy = false; if (r.left != null) h.took(key, r.left);
      if (!r.ok) {
        say(tr(r.reason === 'none' ? 'catLifeNoTreat' : r.reason === 'gone' ? 'hallCatAway' : 'hallCatSnackFailed'), 5); if (mark === turn) told(m, r);
        if (r.reason === 'error') { const l = await H.data.loadItems(); if (l) h.took(key, l.get(key) || 0); } return;
      }
      if (mark !== turn) return; toss = { key, m, r, until: clock + 20 }; lay();
    }
    function lay() {
      const { m, key, r } = toss; if (clock > toss.until || !list.includes(m)) { toss = null; return; } const at = F().serve(m, key, me); if (!at) return; toss = null; m.waits = 0; m.greeted = true;
      actors.treat(null, key, at); world.across(me, at, me.seat ? me.seat.yaw : null, [...actors.peers.values()]); say(tr('catTreatAte', { cat: m.name, item: window.hallItemName(key) }), 4); told(m, r);
    }

    // ==================== buttons and card ====================
    const U = H.ui, button = (sign, text, slot, go) => { const k = U.button({ cls: 'h-btn', icon: sign, text: tr(text) }, h.sure(go)); k.dataset.slot = slot; k.hidden = true; return k; };
    let beside = null; const b = { pet: button('pet', 'catLifeStroke', 'pet', () => { if (beside) stroke(beside); }), treat: button('cookie', 'catLifeTreat', 'cat', () => { if (beside) treat(beside); }), who: button('cat', 'neighbourWho', 'wave', () => { if (beside) card(beside); }) };
    b.treat.append(U.make('span', 'h-badge')); h.row.append(b.pet, b.treat, b.who);
    function near(range = b.pet.hidden && b.who.hidden ? AT : STAYS) { let best = null, d = range; for (const m of here) if (dist(m, me) < d) { d = dist(m, me); best = m; } return best; }
    function offer(left) {
      const m = left > 0 && !toss && !busy ? near() : null; beside = m; const have = m && h.member() ? C().stock() : [], pet = !!m && !m.eating, food = !!m && !m.eating && left > 1 && (have.length ? h.ready() : !me.id && left > 2), who = !!m && left - pet - food > 0;
      h.hide(b.pet, !pet); h.hide(b.treat, !food); h.hide(b.who, !who); if (food) { if (have.length) h.treatFace(b.treat, { n: have.reduce((n, k) => n + k.n, 0), key: have[0].key }); b.treat.lastElementChild.hidden = !have.length; } return pet + food + who;
    }
    // Its buttons are up: they are not to cover it.
    function keep(above) { const m = beside && beside.body && Object.values(b).some(k => !k.hidden) ? beside : null; return m ? { x: m.x, y: m.y || 0, z: m.z, top: above } : null; }
    const LINE = { new: 'neighbourNew', knows: 'neighbourKnows', friend: 'neighbourFriend' };
    function card(m) {
      const c = C(), make = U.make, box = make('div', 'hallct-top'), pic = make('div', 'hallct-photo'), text = make('div', 'hallct-words'), chips = make('p', 'hallct-chips'), said = c.chosen;
      pic.append(H.catBody.picture(m.kind, 300, m.wear)); chips.append(...[P.say(P.kind(m.kind)), ...Object.values(m.wear).map(k => P.WEAR.find(w => w.key === k)).filter(Boolean).map(w => P.say(w))].map(t => make('span', 'play-chip', t))); text.append(chips, make('p', 'hallct-lead', tr(LINE[m.knows] || LINE.new))); box.append(pic, text);
      const pet = U.button({ cls: 'h-btn main', icon: 'pet', text: tr('catLifeStroke') }, said(() => stroke(m))), food = h.member() && c.stock().length ? U.button({ cls: 'h-btn soft', icon: 'cookie', text: tr('catLifeTreat') }, said(() => treat(m))) : null;
      wait(m); c.open('neighbour', m.name, null, box, c.row(pet, food)); c.about(m);
    }
    function tap(m) { if (!m || !list.includes(m)) return false; if (me.petting && me.petting.cat === m) return true; if (dist(m, me) < STAYS && !me.walking) card(m); else stroke(m); return true; }

    return {
      enter, leave, update, tap, offer, near, treat, home, keep, picnic, get here() { return here; }, get busy() { return here.some(m => (m.v > 0.05 && dist(m, me) < 7) || m.body.busy || !!m.meal || !!m.pet) || list.some(m => m.pop < 1); },
      still: () => here.map(m => { const a = m.body.at; return { kind: m.kind, pose: m.body.still === 'held' ? 'stand' : m.body.still, x: a.x, y: a.y, z: a.z, yaw: a.yaw, wear: { ...m.wear } }; }),
      get debug() { return H.isLocal ? { list, get pal() { return pal; }, meet, visit, card, place, deal, together, out, free, soon() { due = clock; } } : null; },
    };
  }
})(window.Hall = window.Hall || {});
