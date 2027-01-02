// Hall.catLife — the visitor's side of the cats to make friends with
// (2026-12-26): the card of a cat, taking it to one's heart, treats and strokes,
// giving it a name, finding and calling it, what it has learnt, dressing it, and
// the little bubble when it would like to go for a walk. The agreement is
// js/hall-cat-plan.js ("Hall.catLife", and what must NEVER be there). Needs i18n,
// common.js, auth.js, hall-core.js, hall-catalog.js, hall-cat-plan.js,
// hall-cat-data.js, hall-viewer.js (Hall.ui), hall-cat-body.js (pictures).
// Styles: css/hall-cats.css and the menu's sheet (.hallp, css/hall-panels.css).
// Made and used by js/hall.js only.
//
// Hall.catLife.create(h) -> life       h: js/hall-cat-plan.js, THE SCREENS, and
//      items()   Map<key, qty> of what I have · took(key, left)   so many of it are left · won({ key })   I have got one
//      visit(cat, key | null, then)   up to a cat, after it if it walks on, and there: then(cat); without it, it is stroked or
//      thrown that treat as anybody's cat is · homeOf()   the id of my atelier
//   Beyond the agreement
//   life.on                     there are cats to make friends with: all buttons beside a cat out of doors, or for mine, are then those of life.offer
//   life.chosen                 mine, while I am with it because I have pressed it, or null. IT GOES WITH ME EVERYWHERE, so there are buttons for it only
//                               then (2026-12-27); any other cat has them as soon as I stop beside it. They are gone when I walk off or it does, press
//                               anything else (life.unpick), open a window or leave the room
//   life.by                     mine, when it is beside me and could be pressed, or null: for the hint, and for the Enter key · life.called: its name
//   life.stroke() · life.treat(key | null)   go to the one I have claimed, or mine, then do so · life.play()   play with mine
//   life.heard(answer, wait)    whoever else gets an answer of Hall.catData (a walk) hands it in here instead of life.changed: my
//                               number of fruits, what it has learnt and what it has brought are told over its head, wait seconds from now
//   life.waiting                the bubble is up, or a cat I have called is on its way: no moment for a card that comes by itself
//   life.cheer(text, icon)      a word over its head for a moment
//   life.steps      for trying it out: how many I have walked with it since it last ate or grew hungrier (HUNGER in js/hall-cat-plan.js)
//   life.map() -> [{ zone, x, z, kind }]    for the map of the garden: the one I have claimed
//   ITS WAYS (js/hall-cat-ways.js, "A"): life.noticed(what) · life.news(). When we meet for the first time in a visit it comes and greets me
//                               (mates.welcome), and one bubble over its head says what it has been doing; whatever else there is, is on its card, under one of
//                               three tabs so that the card stays as short as it was. h.see(work): that picture, seen large
//   TALES (js/hall-tale-plan.js 2; Hall.folkTales, Hall.taleData)      now and then that bubble is the cat's half of a tale instead, never when somebody has
//                               really stroked it; the card has it among its days, with who else was there, and all of it once the other half has been told or a newer one has
//                               taken its place. Without those two files, or when they have nothing, everything is as it was
//   A STROLL BY ITSELF          a switch on its card (Cat.roams): whether other people may meet mine while I am not here
//   life.keep(above) -> { x, y, z, top } | null    for world.follow: the cat a card is about, or the buttons are for, is to be seen above them
//   life.resume(n)              signed in and back: the card of the cat I was about to claim, its place in KINDS · life.strokes   the button to stroke one is up
//   life.whom() -> { own | host | cat, line } | null    who would get a treat out of the menu now: the nearest of those beside me, or else the one I
//                               have claimed, or mine; and if that one has had enough for today, the nearest strange cat. line: that, for the bag
//   life.bag(key, whom)         takes it there
//   life.cards                  what a card about a cat is made of, for js/hall-neighbours.js; about(c): the one the card that is open is about
//   A STRANGE CAT (neither the one I have claimed nor mine) takes as many treats as I have: nothing is counted, nothing is kept
//
// NO NUMBERS. How far a cat trusts me is told in words, how much it has learnt
// only by what it can do: neither how much there still is to learn nor how
// much more care it takes is shown, for the card must never read like a task.
//
// WHAT IS ON THE HALL ITSELF (the round button with its face, the bubble, the
// word over its head, the mark toward it) is on the page from the start, each on
// a layer of its own, and only moves and fades (CLAUDE.md §7, Android).
"use strict";
(function (H) {
  H.catLife = { create };
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const BESIDE = 2.3;               // m: that cat is beside me. More than for a strange one: at first it keeps its distance
  const THROWN = 3.6;               // m: as long as it is shy I need not go up to it, the treat is thrown
  const PLACES = [['neck', 'bow'], ['head', 'hat'], ['back', 'cape']];
  const TOLD = 3;                   // of what it has been doing, on its card
  const ASKING = 16, CHEER = 3.4;   // seconds the bubble waits for an answer, and a word over its head stays

  function create(h) {
    const P = H.catPlan, D = H.catData, W = H.catWays, { make, icon, button, item, dialog, endDialog, still } = H.ui, { clamp, heading } = H.util;
    const { world, actors, sound, settings, say } = h, m = actors.me, now = () => performance.now();
    const on = () => !!P && !!D && D.has(settings), of = f => (typeof f === 'function' ? f() : null) || null, cats = () => of(h.cats), mates = () => of(h.mates), walks = () => of(h.walks);
    const says = pair => pair[window.CURRENT_LANG === 'ko' ? 0 : 1], pop = () => sound.play('pop', 0.7), away = c => (c ? Math.hypot(c.x - m.x, c.z - m.z) : 1e9);
    let cat = null, room = null, turn = 0, known = null;      // known: whose cat it is known of, if any
    const life = {
      cat: null, get known() { return !!me.id && known === me.id; }, get host() { return !!nearHost(); }, visitor, get on() { return on(); }, get chosen() { return picked ? mineHere() : null; }, get by() { return on() && !question && mineHere() && mates().near() ? mineHere() : null; }, get called() { return title(); }, unpick, get cards() { return { open, top, row, note, chosen, choose, stock, about(c) { if (shown) shown.cat = c; } }; }, get strokes() { return !b.pet.hidden; }, get waiting() { return !!question || !!awaited; }, resume, load, changed, heard, tap, offer, hint: () => null, find, whom, bag, ask, map, stroke, treat, play, cheer, noticed, news: () => newsNow(), keep, enter, leave, update, close, get isOpen() { return !!shown; }, get steps() { return steps; },
    };

    // ---------- what is known of it ----------
    // (Signed out, or somebody else now: the last one's cat is not theirs, whatever the answer.)
    async function load() { if (!on()) return; const by = me.id; if (cat && known !== by) { changed(null); known = null; } if (hello && hello.by !== by) hello = null; const r = await D.mine(); if (r.ok && by === me.id) { changed(r.cat); tellFirst(); lookBack(); } }
    // The treats for my first cat: in my bag at once, and told in a line, never in a window. They come when I claim one (claim); to whoever
    // had one before, here. Told is what nothing has covered.
    function firstTreats() { const f = D.first ? D.first() : null; if (f && h.took) for (const i of f.items) h.took(i.key, i.left); return f; }
    let telling = false; const pause = ms => new Promise(go => setTimeout(go, ms));
    async function tellFirst() {
      if (!firstTreats() || telling) return; telling = true; const by = me.id, due = () => by === me.id && D.first();
      while (due()) { await h.calm(); await pause(2500); await h.calm(); if (!due()) break; say(tr('catFirstCame', { n: D.first().n }), 6); await pause(1500); if (due() && !h.anyOpen()) D.told(); }
      telling = false; if (D.first()) tellFirst();               // (it is somebody else by now)
    }
    function changed(next) {
      const had = cat; known = me.id; life.cat = cat = next || null; const c = cats(), k = mates(); if (cat) sated();
      if (c && c.mine) c.mine(cat); if (k && k.set) k.set(cat);
      if ((had && had.kind) !== (cat && cat.kind) || JSON.stringify(had && had.wear) !== JSON.stringify(cat && cat.wear)) portrait();
      if (shown && shown.redraw) { if (cat) shown.redraw(); else close(); }
    }
    const title = () => (cat ? (cat.mine && cat.name ? P.say(P.name(cat.name)) : P.say(P.kind(cat.kind))) : ''), dressed = c => ({ ...(c.wear || {}), patches: (of(h.look) || {}).patches });
    const full = what => !!cat && cat.today[what] >= cat.most[what];
    // The one I have claimed, where it lives; my own, where it is with me.
    const mineHere = () => { const k = mates(); return (cat && cat.mine && k && k.mine) || null; };
    const claimed = () => { const c = cats(); return (cat && !cat.mine && c && c.here.find(k => k.kind === cat.kind)) || null; };
    const it = () => mineHere() || claimed();
    // Why it takes no treat now, or null. The button for one stays all the same, pale, and says so when it is pressed: gone without a word it looked broken.
    const unfed = () => (full('treats') ? 'catLifeFull' : !stock().length ? 'catLifeNoTreat' : null);
    const because = (why, key = why) => {
      if (why !== 'catLifeFull' || !hungers()) return tr(key, { name: title() });
      const line = tr(cat.out ? 'catHungryWalk' : 'catHungryOut', { n: left() }); return key === 'catBagFull' ? tr('catBagWalk', { name: title(), line }) : line;
    };
    // A new day begins at midnight in Korea, on a page left open too (js/hall-cat-data.js counts the same way).
    const korea = () => Math.floor((Date.now() + 9 * 36e5) / 864e5); let day = korea();
    function newDay() { if (day === korea()) return; day = korea(); if (cat) { for (const k of Object.keys(cat.today)) cat.today[k] = 0; changed(cat); } }
    // Full as far as this page knows: somebody asking for it anyway may know better (a clock that is wrong, another phone). Asked once a minute at most, and then it gets its treat.
    let checkedAt = -1e9;
    function check(then) {
      if (!full('treats') || now() - checkedAt < 60000) return; checkedAt = now(); const by = me.id, mark = turn;
      D.mine(true).then(r => { if (!r.ok || by !== me.id || !r.cat || JSON.stringify(r.cat) === JSON.stringify(cat)) return; changed(r.cat); if (mark === turn && !full('treats')) then(); });
    }
    // Up to it, and then. (As the hall knows it: mine is among the cats that belong to somebody.)
    // Mine is called when it is not beside me: it comes, and I do not run after it.
    let awaited = null;              // { then, key, until }: what is to be done once it is here
    function to(then, key = true) {
      if (mineHere()) { awaited = { then, key, until: now() + 9000 }; if (mates().near()) arrived(); else mates().call(); return; }
      const c = claimed(); if (!c) { say(tr('hallCatAway'), 4); return; } h.visit(c, key, () => { const k = it(); if (k) then(k); });
    }
    function arrived() {
      const a = awaited, c = mineHere() && mates().here.find(k => k.mine); if (!c || now() > a.until) { awaited = null; if (c) tooBusy(); return; } if (!mates().near() || h.anyOpen() || h.moving()) return;
      awaited = null; if (a.key === null) h.visit(c, null, () => { const k = it(); if (k) a.then(k); }); else a.then(mineHere());
    }
    const tooBusy = () => say(tr('catLifeBusy', { name: title() }), 4);

    // How it stands between us, in words; and what it might like next.
    function feels() { const t = P.trust(cat); return tr(cat.trusts ? 'catLifeTrusts' : t < 0.25 ? 'catLifeShy' : t < 0.65 ? 'catLifeNearer' : 'catLifeAlmost'); }
    function likes() {
      const treats = cat.treats < cat.need.treats, pets = cat.pets < cat.need.pets;
      return tr(pets && !full('pets') ? 'catLifeLikesHand' : treats && !full('treats') ? (stock().length ? 'catLifeLikesTreat' : 'catLifeNoTreat') : 'catLifeTomorrow');
    }
    // What comes with an answer: told one after the other over its head, never in a window.
    function heard(r, wait = 0) {
      if (!r) return; if (r.cat || r.ok) changed(r.cat); if (r.fruits != null && H.fruits) H.fruits.set(r.fruits);
      if (r.trusts) cheer(tr(cat && cat.room ? 'catLifeTrustNow' : 'catLifeTrustSmall'), 'heart', wait);
      if (r.learnt) { const key = r.learnt; cheer(tr('catLifeLearnt', { trick: P.say(P.trick(key)) }), 'sparkle', wait, () => { if (mineHere() && mates().trick) mates().trick(key); }); }
      if (r.gift) brought(r.gift, wait); found(r.mats, wait);
    }
    // Something for the workshop (js/hall-workshop-plan.js).
    function found(mats, wait) { const what = H.workshopData ? H.workshopData.found(mats) : ''; if (what) cheer(tr('catLifeFound', { what }), 'sparkle', wait); }
    function brought(g, wait) {
      const a = g.thing && of(h.atelier);
      if (g.treat && h.won) h.won({ key: g.treat }); if (a && a.found) a.found(g.thing);
      cheer(tr('catLifeBrought', { gift: g.fruits ? tr('atelierShopFruits', { n: g.fruits }) : g.treat ? window.hallItemName(g.treat) : g.wear ? P.say(P.wear(g.wear)) : window.atelierItemName(g.thing) }), 'gift', wait);
    }

    // ---------- a hand, a treat, a game ----------
    const stock = () => { const items = of(h.items); return items ? window.HALL_ITEMS.filter(i => i.slot === 'cat' && items.get(i.key) > 0).map(i => ({ key: i.key, n: items.get(i.key) })) : []; };
    let busy = false, toss = null;  // toss: a treat the database has taken out of my bag and the cat has not got yet { key, until, told }
    function stroke() {
      if (!cat || busy) return; const mark = turn; let tries = 0; const lay = c => {
        const at = Date.now(), k = mates(), own = !!mineHere(), who = { x: m.x, z: m.z, at, who: actors.selfId }; let spot = null;
        if (!own) { spot = cats().pet({ cat: c.id, ...who }); if (spot) h.net().act({ type: 'pet', cat: c.id, x: m.x, z: m.z, at }); }
        else if (k.pet) spot = k.pet(who); else { c.body.mood('love'); spot = { x: c.x, y: c.y || 0, z: c.z, from: at + 350, to: at + 5200, cat: c, hand: () => c.body.hand(), stop() {} }; }
        // (it may be in the middle of a leap, or just looking round for me)
        if (!spot && own) { if (++tries < 12) setTimeout(() => { const k2 = mineHere(); if (k2 && mark === turn && !m.walking && !h.anyOpen()) lay(k2); }, 350); else tooBusy(); return; }
        if (!spot) { say(tr(c.eating ? 'hallCatBusy' : P.trust(cat) > 0.5 ? 'hallCatAway' : 'catLifeNotYet'), 4); return; }
        actors.pet(null, spot); world.across(m, spot, m.seat ? m.seat.yaw : null, [...actors.peers.values()]);
        const purrs = () => say(own ? tr('catLifePurrs', { name: title() }) : tr('hallCatPetted'), 4); if (full('pets')) { purrs(); return; }
        D.pet().then(r => { heard(r, 3); if (r.ok && cat && !r.trusts && !r.learnt) { if (cat.mine) purrs(); else say(feels(), 5); } });
      }; to(lay, null);
    }
    async function treat(key = null) {
      if (!cat || busy || toss) return; if (full('treats')) { say(because('catLifeFull'), 5); if (!key) check(() => { if (beside && beside === it() && !h.anyOpen()) treat(); }); return; }
      const have = stock(); if (!have.length) { say(tr('catLifeNoTreat'), 5); return; }
      if (!key) { if (have.length > 1) { choose(have); return; } key = have[0].key; }
      const c = it(); if (!c) { find(); return; } if (c.eating) { say(tr('hallCatBusy')); return; }
      if (!mineHere() && P.trust(cat) < 0.5 && away(c) < THROWN) give(key); else to(() => give(key));
    }
    async function give(key) {
      if (busy) return; busy = true; const mark = turn, r = await D.treat(key); busy = false;
      if (r.left != null && h.took) h.took(key, r.left);
      if (!r.ok) {
        if (r.cat) changed(r.cat); say(r.reason === 'full' ? because('catLifeFull') : tr(r.reason === 'none' ? 'catLifeNoTreat' : 'hallCatSnackFailed'), 5);
        // A lost answer: it may be gone all the same.
        if (r.reason === 'error' && h.took) { const l = await H.data.loadItems(); if (l) h.took(key, l.get(key) || 0); }
        return;
      }
      heard(r, 3.2); if (r.found) finds.push({ what: r.found, from: now() + 6500 }); if (mark !== turn) return; toss = { key, until: now() + 7000, told: !!(r.trusts || r.learnt) }; hand();
    }
    // It may be just turning round, or eating what somebody else has thrown.
    function hand() {
      if (toss.host) { lay(); return; } if (toss.wild) { throwIt(); return; } const t = toss, c = it(), at = Date.now(); if (!c || now() > t.until) { toss = null; return; } if (c.eating) return;
      const own = !!mineHere(), k = mates(), d = Math.max(0.01, away(c)); let spot;
      if (!own) { spot = cats().feed({ cat: c.id, key: t.key, x: m.x, z: m.z, at }); if (!spot) return; h.net().act({ type: 'cat', cat: c.id, key: t.key, x: m.x, z: m.z, at }); }
      else if (k.feed) { spot = k.feed({ key: t.key, x: m.x, z: m.z, at }); if (!spot) return; }
      else { spot = { x: c.x + (m.x - c.x) / d * 0.3, y: c.y || 0, z: c.z + (m.z - c.z) / d * 0.3 }; setTimeout(() => { if (mineHere() === c) c.body.mood('glad'); }, 1100); }
      toss = null; actors.treat(null, t.key, spot); if (!t.told) say(full('treats') ? tr('catLifeLastTreat') : cat.mine ? tr('catLifeAte', { name: title() }) : feels(), 5);
    }
    // ---------- the cat of the house I visit ----------
    // One treat a day out of my bag, and as many strokes as one likes. Nothing about the cat changes by it, only its owner reads of the treat on its card.
    const hosted = () => (room && room.kind === 'atelier' && !room.mine && D && D.hosts(settings) && mates() && mates().host) || null;
    const nearHost = () => { const c = hosted(); return c && away(c) < (b.pet.hidden ? 1.5 : 1.8) ? c : null; }, called = c => P.say(P.name(c.cat.name) || P.kind(c.cat.kind));
    const dazed = c => say(tr('catLifeBusy', { name: called(c) }), 4);
    function strokeHost(c) {
      if (c.nest) { dazed(c); return; }
      const mark = turn; let tries = 0; const lie = () => {
        const k = hosted(); if (!k || k.id !== c.id || mark !== turn) return; if (k.eating) { say(tr('hallCatBusy'), 4); return; } const spot = mates().strokes(k.id);
        if (!spot) { if (++tries < 12) setTimeout(() => { if (mark === turn && !m.walking && !m.petting && !h.anyOpen()) lie(); }, 350); else dazed(k); return; }
        actors.pet(null, spot); world.across(m, spot, m.seat ? m.seat.yaw : null, [...actors.peers.values()]); h.net().act({ type: 'pet', cat: k.id, x: m.x, z: m.z, at: Date.now() }); say(tr('catLifePurrs', { name: called(k) }), 4);
      }; h.visit(c, null, lie);
    }
    async function treatHost(key = null) {
      const c = hosted(); if (!c || busy || toss) return; if (!me.id) { h.ask('cat'); return; } if (!h.member()) { say(tr('catLifeSignupFirst'), 5); return; }
      if (D.fed(c.id)) { say(tr('catGuestFull', { name: called(c) }), 5); return; } if (c.eating) { say(tr('hallCatBusy'), 4); return; }
      if (c.nest) { dazed(c); return; }                 // (in its owner's arms: the treat would be gone and not eaten)
      const have = stock(); if (!have.length) { say(tr('catLifeNoTreat'), 5); return; } if (!key) { if (have.length > 1) { choose(have, treatHost); return; } key = have[0].key; }
      busy = true; const mark = turn, r = await D.give(c.id, key); busy = false; if (r.left != null && h.took) h.took(key, r.left);
      if (!r.ok) {
        say(tr({ full: 'catGuestFull', none: 'catLifeNoTreat', closed: 'catGuestNot', off: 'catGuestNot' }[r.reason] || 'hallCatSnackFailed', { name: called(c) }), 5);
        if (r.reason === 'error' && h.took) { const l = await H.data.loadItems(); if (l) h.took(key, l.get(key) || 0); } return;
      }
      if (mark !== turn) return; toss = { key, until: now() + 20000, host: c.id }; hand();
    }
    // (Somebody else's may have been quicker: it eats up first.)
    function lay() {
      const t = toss, c = hosted(); if (!c || c.id !== t.host || now() > t.until) { toss = null; return; } const spot = mates().brought(c.id, t.key); if (!spot) return; toss = null;
      actors.treat(null, t.key, spot); world.across(m, spot, m.seat ? m.seat.yaw : null, [...actors.peers.values()]); h.net().act({ type: 'cat', cat: c.id, key: t.key, x: m.x, z: m.z, at: Date.now() }); say(tr('catGuestGiven', { name: called(c) }), 5);
    }
    // ---------- a strange cat ----------
    // It eats whenever it is given something, one after the other: only my bag runs empty. (The treat goes the way of the hall's own cats, hall_feed_cat.)
    const strange = k => !!k.kind && !(cat && !cat.mine && k.kind === cat.kind), feeds = () => settings.hallCatEnabled !== false, breed = c => P.say(P.kind(c.kind));
    function nearestStrange() { let best = null, d = 1e9; const c = cats(); if (c) for (const k of c.here) if (strange(k) && away(k) < d) { d = away(k); best = k; } return best; }
    function treatStrange(c, key = null) {
      if (busy || toss) return; const have = stock(); if (!have.length) { say(tr('catLifeNoTreat'), 5); return; }
      if (!key) { if (have.length > 1) { choose(have, k => treatStrange(c, k)); return; } key = have[0].key; }
      if (c.eating) { say(tr('hallCatBusy'), 4); return; }
      if (away(c) > 2.5) say(tr('catTreatGoing', { cat: breed(c) }), 5); h.visit(c, key, k => { giveStrange(k, key); });
    }
    async function giveStrange(c, key) {
      if (busy || toss) return; if (c.eating) { say(tr('hallCatBusy'), 4); return; }
      busy = true; const mark = turn, r = await H.data.feedCat(key); busy = false; if ((r.ok || r.reason === 'none') && h.took) h.took(key, r.left);
      if (!r.ok) {
        say(tr(r.reason === 'none' ? 'catLifeNoTreat' : 'hallCatSnackFailed'), 5);
        if (r.reason === 'error' && h.took) { const l = await H.data.loadItems(); if (l) h.took(key, l.get(key) || 0); } return;
      }
      if (mark !== turn) return; toss = { key, until: now() + 20000, wild: c }; throwIt();
    }
    // (It may be eating somebody else's by now, or have walked on: then it is for the one that is about.)
    function throwIt() {
      const t = toss, at = Date.now(); if (now() > t.until) { toss = null; return; } const c = cats().here.includes(t.wild) && away(t.wild) < THROWN ? t.wild : nearestStrange(); if (!c || c.eating) return;
      const spot = cats().feed({ cat: c.id, key: t.key, x: m.x, z: m.z, at }); if (!spot) return; toss = null;
      actors.treat(null, t.key, spot); h.net().act({ type: 'cat', cat: c.id, key: t.key, x: m.x, z: m.z, at }); say(tr('catTreatAte', { cat: breed(c), item: window.hallItemName(t.key) }), 4);
      world.across(m, spot, m.seat ? m.seat.yaw : null, [...actors.peers.values()]);
    }
    // Somebody here does so, as they say; act: { type: 'cat' | 'pet', cat: whose, key, at }. true: it was mine that was given something.
    function visitor(id, act) {
      const p = actors.peers.get(id), k = mates(); if (!on() || h.moving() || !p || !k || !room || room.kind !== 'atelier' || act.cat !== (room.mine ? me.id : room.owner && room.owner.id)) return false;
      if (act.type === 'pet') { const s = k.strokes(act.cat, p); if (s) actors.pet(id, s); return false; }
      const spot = k.brought(act.cat, act.key, p); if (spot) actors.treat(id, act.key, spot, Date.now() - act.at); if (!room.mine || !cat || !cat.mine) return false;
      heardAt = -1e9; say(tr('catGuestCame', { name: title() }), 6); return true;
    }
    // Who has been here, for the card: asked when it is opened, and not again at every press on it.
    let been = null, heardAt = -1e9;               // been: { by, line }
    function visits() {
      if (!D.hosts(settings)) return null; const by = me.id;
      if (now() - heardAt > 30000) { heardAt = now(); D.guests().then(r => {
        if (!r.ok || by !== me.id) return; const [a, b2] = r.who, text = !a ? '' : r.more && b2 ? tr('catGuestMany', { a, b: b2 }) : b2 ? tr('catGuestTwo', { a, b: b2 }) : tr('catGuestOne', { name: a }), fresh = text !== (been && been.by === by ? been.line : '');
        been = { by, line: text }; if (fresh && shown && shown.kind === 'mine') own();
      }); }
      return been && been.by === by && been.line ? note(been.line, 'cookie') : null;
    }
    // As often as one likes: only so many of them a day count.
    function play() {
      if (!mineHere() || busy) return; answer(false);               // (what it had asked is answered by that)
      to(c => {
        const k = mates(), p = { x: m.x, z: m.z }; if (k.play) k.play(p); else c.body.play(Math.random() < 0.5 ? 'butterfly' : 'roll', p);
        actors.gesture(null, 'cheer'); say(tr('catLifePlays', { name: title() }), 4); if (!full('plays')) D.play().then(r => heard(r, 3));
      });
    }
    function sit() { answer(false); if (!mineHere() || mates().sit() === false) tooBusy(); }
    function show(key) { if (!mineHere()) { say(tr('catLifeShowFar', { name: title() }), 5); return; } to(() => { if (mates().trick(key) === false) tooBusy(); }); }

    // ---------- walking makes it hungry again ----------
    // HUNGER in js/hall-cat-plan.js. Counted are the steps my doll takes while mine is out with me, by the way it has really gone: nothing against a
    // wall, through a door or up from a bench. They stay in this browser, for that treat of that day; only once there are enough of them is the database asked.
    const STEPS = 'weavo.cat.steps', WITH = 5;     // m: it is with me (running, it falls behind a little)
    let steps = 0, level = null, last = null, asking = false, rest = 0, noted = 0, news = 0;          // level: '<who> <day> <treats>' they are for · last: where I was, and when · rest: not to be asked before · news: until when it may still be told that it has grown hungrier
    const hungers = () => !!cat && cat.mine && cat.hungry > 0 && !!P.STEPS, left = () => Math.max(10, Math.ceil((cat.hungry - steps) / 10) * 10);
    const levelNow = () => (hungers() && cat.today.treats > 0 ? `${me.id} ${korea()} ${cat.today.treats}` : '');
    function keepSteps() { noted = steps; try { if (level) localStorage.setItem(STEPS, `${level} ${Math.floor(steps)}`); else localStorage.removeItem(STEPS); } catch (e) { /* private mode: for this visit */ } }
    // It has eaten, or it is another day: from the beginning. What this browser remembers is taken up when I come back.
    function sated() {
      const at = levelNow(); if (at === level) return; const first = level === null; level = at; steps = 0;
      if (first && at) try { const kept = localStorage.getItem(STEPS) || ''; if (kept.startsWith(`${at} `)) steps = Math.min(cat.hungry, Math.max(0, Number(kept.slice(at.length + 1)) || 0)); } catch (e) { /* as above */ }
      keepSteps();
    }
    function stride() {
      const t = now(), was = last, k = mates(); last = { x: m.x, z: m.z, t }; if (!level || !cat.out || !was || !m.walking || h.moving()) return;
      const dt = Math.min(0.25, (t - was.t) / 1000), d = Math.hypot(m.x - was.x, m.z - was.z), v = d / Math.max(0.001, dt); if (v < 0.3 || v > 2 * H.RUN || !k || !k.mine || !(k.apart < WITH)) return;
      steps = Math.min(cat.hungry, steps + P.STEPS.second * dt + P.STEPS.metre * d); if (steps - noted > 20) keepSteps(); if (steps >= cat.hungry) digest();
    }
    async function digest() {
      if (asking || now() < rest || busy) return; asking = true; keepSteps(); const by = me.id, r = await D.hungry(cat.today.treats); asking = false; if (by !== me.id) return;
      if (r.ok) { changed(r.cat); news = now() + 25000; return; }
      if (r.cat && r.reason !== 'error') changed(r.cat); rest = now() + (r.reason === 'busy' ? 4000 : r.reason === 'off' ? 6e5 : 20000);
    }
    // One line and its voice, once nothing else goes on; if that takes too long, not at all.
    function tellHungry() {
      if (now() > news || !hungers() || full('treats')) { news = 0; return; } if (!h.ready() || h.anyOpen() || h.moving() || word || words.length || toss) return; news = 0;
      const k = mates(); if (k && k.mood) k.mood(cat.today.treats ? 'glad' : 'excited'); sound.play('meow', 0.8, cat.kind); say(tr(cat.today.treats ? 'catHungryLess' : 'catHungryNow', { name: title() }), 6);
    }
    const belly = () => { const n = cat.today.treats; return tr(!n ? 'catHungry0' : full('treats') ? 'catHungry3' : n / cat.most.treats < 0.5 ? 'catHungry1' : 'catHungry2'); };

    // ---------- its ways ----------
    // js/hall-cat-ways.js. What it has been doing while I was away is asked for once a visit; it is told when we meet, wherever and whenever that is.
    const SIGN = { sleepy: 'f-sleepy', petal: 'flower', leaf: 'sprout', flower: 'flower', ball: 'heart', proud: 'picture', glad: 'heart' }, lives = () => !!cat && cat.mine && !!cat.ways && !!W && !!D.back;
    let hello = null, lookedBack = null;             // hello: { by, news, at, busy }: we have not met yet; at: since when nothing else goes on · lookedBack: whose cat has been asked for
    async function lookBack() {
      if (!lives() || lookedBack === me.id) return; const by = lookedBack = me.id, r = await D.back(); if (by !== me.id) return;
      const tale = r.ok ? await Promise.race([taleNow(r.news), pause(4000)]) : null; if (by !== me.id) return;      // (too slow: it is on its card, and told the next time)
      hello = { by, news: r.news, tale: tale || null, mats: r.mats || {}, at: 0, busy: false }; if (shown && shown.kind === 'mine') own();
    }
    // The half of a tale it comes with, or null: one that was begun not long ago and that nobody has heard yet, or a new one.
    const TALE = 'weavo.cat.tale', tales = () => (H.folkTales && H.taleData ? H.taleData : null), half = t => H.folkTales.say(t.key, 'cat', { cat: title(), title: (work(t.work) || {}).title }); let toldTale = '';
    const taleMark = t => `${me.id} ${t.at}`, taleTold = t => { try { return toldTale === taleMark(t) || (!H.mock && localStorage.getItem(TALE) === taleMark(t)); } catch (e) { return false; } };
    function tellTale(t) { toldTale = taleMark(t); if (!H.mock) try { localStorage.setItem(TALE, toldTale); } catch (e) { /* private mode: it may be told once more */ } }
    async function taleNow(news) {
      const T = tales(); if (!T || (news[0] && news[0].key === 'petted')) return null; const last = T.tale; if (last && !T.due) return last.heard || taleTold(last) || !half(last) ? null : last;
      if (!T.due || !news.length || Math.random() >= H.talePlan.SHARE) return null;
      const next = H.folkTales.begin({ ways: cat.ways, seen: T.tales.map(t => t.key).reverse(), works: (of(h.rooms) || []).flatMap(r => r.works || []), settings }), r = next && await T.begin(next); return r && r.ok && r.tale && half(r.tale) ? r.tale : null;
    }
    const work = id => (id == null ? null : (of(h.rooms) || []).flatMap(r => r.works || []).find(w => String(w.id) === String(id)) || null);
    const newsNow = () => (hello && hello.news.find(d => d.work == null || work(d.work))) || null;
    function meeting() {
      const g = hello, free = () => hello === g && !!mineHere() && h.ready() && h.quiet() && !h.anyOpen() && !h.arranging() && !question && !awaited && !toss && !word && !words.length;
      if (g.busy) return; if (!free()) { g.at = 0; return; } if (!g.at) g.at = now(); if (now() - g.at < 1200) return; g.busy = true;
      h.calm().then(() => {
        g.busy = false; g.at = 0; if (!free()) return; const k = mates(), tale = g.tale, day = tale ? null : newsNow(); if (k.welcome && k.welcome(day) === false) return;       // (it is not here: again in a moment)
        hello = null; if (tale) { cheer(half(tale), 'talk', k.welcome ? 1.8 : 0.3, () => { tellTale(tale); D.heard(); }); } if (day) { const d = W.of('day', day.key); cheer(W.word(d.say), SIGN[d.look] || 'cat', k.welcome ? 1.8 : 0.3, D.heard); } found(g.mats, k.welcome ? 1.8 : 0.3);
      });
    }
    // One of its ways has just been seen: one line, once nothing else goes on; if that takes too long the card has it all the same.
    const finds = [], isWhat = (what, key) => (what === 'treat' ? window.hallItemName(key) : W.word((W.of(what, key) || {}).name));
    function noticed(what) { if (lives()) D.notice(what).then(r => { if (!r.new) return; changed(r.cat); finds.push({ what, from: now() }); }); }
    function tellFind() {
      const f = finds[0]; if (now() < f.from) return; if (!lives() || now() - f.from > 25000) { finds.shift(); return; } if (!h.ready() || h.anyOpen() || h.moving() || word || words.length || toss) return; finds.shift();
      sound.play('found'); say(tr('catWaysNew', { name: title(), what: tr(`catWays_${f.what}`), is: isWhat(f.what, cat.ways[f.what]) }), 7);
    }

    // ---------- finding it, calling it ----------
    let seeking = null, marked = null, idle = 0;             // seeking: { room, at } where I am being taken to · marked: seconds the mark over it still stays · idle: I have thought better of it
    const zoneOf = r => (r && H.gardenPlan ? H.gardenPlan.zoneOf(r.id) : 0);
    function find() {
      if (!on() || h.moving()) return;
      if (cat && cat.mine) { if (mineHere() && !mates().near()) { mates().call(); sound.play('greet'); say(tr('catLifeCalled', { name: title() }), 4); } else card(); return; }
      if (!cat) { if (zoneOf(room)) say(tr('catLifeNone'), 7); else { seeking = { room: 'garden', at: now() }; h.goTo('garden'); } return; }
      const c = cats(), at = c && c.where && c.where(cat.kind); if (!at) { say(tr('hallCatAway'), 4); return; }
      const id = H.gardenPlan.roomId(at.zone); if (!room || room.id !== id) { seeking = { room: id, at: now() }; h.goTo(id); return; }
      lead();
    }
    function lead() {
      const c = claimed(); if (!c) { say(tr('hallCatAway'), 4); return; } if (away(c) > 2.5) { world.turnTo(heading(m.x, m.z, c.x, c.z), true); say(tr('catLifeGoing', { cat: title() }), 4); }
      marked = 60; sound.play('found'); idle = 0; to(() => { marked = 5; say(tr(cat && cat.trusts ? 'catLifeHereTrust' : 'catLifeHere'), 5); });
    }
    function endMark() { marked = null; mark.classList.remove('on'); }
    function map() { if (!on() || !cat || cat.mine) return []; const c = cats(), at = c && c.where && c.where(cat.kind); return at ? [{ ...at, kind: cat.kind }] : []; }
    const homeId = () => (me.id && h.homeOf()) || '', toHome = () => { if (homeId()) h.goTo(homeId()); };
    function whom() {
      const kin = of(h.neighbours), by = kin && kin.near(BESIDE), closer = by && !nearHost() && [it(), feeds() ? nearestStrange() : null].every(c => away(by) < away(c)); if (closer) return { kin: by, line: tr('catBagTo', { name: by.name }) };
      const host = hosted(); if (host && (nearHost() || !it())) return { host, line: D.fed(host.id) ? tr('catGuestFull', { name: called(host) }) : tr('catBagTo', { name: called(host) }) };
      const own = it(), other = feeds() ? nearestStrange() : null, d = own ? away(own) : 1e9, first = other && (!own || full('treats') || (away(other) < BESIDE && away(other) < d));
      return first ? { cat: other, line: tr('catBagTo', { name: breed(other) }) } : own ? { own, line: full('treats') ? because('catLifeFull', 'catBagFull') : tr('catBagTo', { name: title() }) } : null;
    }
    function bag(key, to = whom()) {
      if (!to) say(tr('hallCatNone'), 5); else if (to.kin) of(h.neighbours).treat(to.kin, key); else if (to.host) treatHost(key); else if (to.own) treat(key); else treatStrange(to.cat, key);
    }

    // ==================== what is on the hall ====================
    const over = make('div', 'hallct-over'), face = button({ cls: 'hallct-face', text: '' }, () => { pop(); if (h.anyOpen() || h.moving()) return; if (mode === 'card') card(); else find(); }), facePic = make('span', 'hallct-pic'), faceText = face.lastElementChild;
    const mark = make('div', 'hallct-mark'), tip = make('i'), cheerEl = make('div', 'hallct-cheer'), cheerText = make('span'), bubble = make('div', 'hallct-ask'), tail = make('i'), line = make('p'), told = make('p', 'hallu-sr'); let cheerIcon = icon('sparkle');
    face.prepend(facePic); mark.setAttribute('aria-hidden', 'true'); mark.append(tip, icon('cat')); cheerEl.append(cheerIcon, cheerText); told.setAttribute('role', 'status');
    bubble.setAttribute('role', 'group'); line.id = 'hallctLine'; bubble.setAttribute('aria-labelledby', line.id); bubble.inert = true;
    const two = make('div', 'hallct-two'); two.append(button({ cls: 'h-btn main small', icon: 'walk', text: tr('catLifeGo') }, () => answer(true)), button({ cls: 'h-btn soft small', text: tr('catLifeNotNow') }, () => answer(false)));
    bubble.append(line, two, tail); over.append(mark, cheerEl); h.stage.append(over, face, bubble, told);
    function portrait() { if (cat) facePic.replaceChildren(H.catBody && H.catBody.picture ? H.catBody.picture(cat.kind, 112, dressed(cat)) : icon('cat')); }

    // The round button with its face: to the one I have claimed, out of doors; calls my own when it is not beside me; and opens its card.
    let mode = '', look = 0;
    function faceNow() {
      const own = !!cat && cat.mine, here = mineHere(), may = on() && !!cat && (own ? !!here || !room || room.kind !== 'atelier' || room.id === homeId() : !!zoneOf(room)), near = own ? !here || mates().near() : away(claimed()) < BESIDE;
      const next = !may ? '' : near ? 'card' : own ? 'call' : 'find', text = next === 'card' ? (own ? title() : tr('catLifeCard')) : next ? tr(next === 'call' ? 'catLifeCall' : 'catLifeFind') : '';
      if (next === mode && faceText.textContent === text) return; mode = next; face.classList.toggle('on', !!next); if (!next) return;
      faceText.textContent = text; face.setAttribute('aria-label', tr(next === 'card' ? 'catLifeCardLabel' : next === 'call' ? 'catLifeCallLabel' : 'catLifeFindLabel', { cat: title() }));
    }

    // Where something at that height over the cat is on the screen.
    function seen(c, up) {
      const M = world.camera.matrixWorldInverse.elements, Q = world.camera.projectionMatrix.elements, y0 = (c.y || 0) + up, w = h.stage.clientWidth, t = h.stage.clientHeight;
      const x = M[0] * c.x + M[4] * y0 + M[8] * c.z + M[12], y = M[1] * c.x + M[5] * y0 + M[9] * c.z + M[13], z = M[2] * c.x + M[6] * y0 + M[10] * c.z + M[14], k = 1 / Math.max(0.3, Math.abs(z));
      return { front: z < -0.3, x: (x * Q[0] * k - Q[8] + 1) / 2 * w, y: (1 - y * Q[5] * k + Q[9]) / 2 * t, w, t };        // (Q[8], Q[9]: the picture is shifted while buttons are up below, as in js/hall-feel.js)
    }
    const put3 = (el, x, y) => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; };

    // ---------- a word over its head ----------
    const words = []; let word = null;
    function cheer(text, sign = 'sparkle', wait = 0, then = null) { words.push({ text, sign, at: now() + wait * 1000, then }); }
    function placeWord(dt) {
      const c = it(); if ((word.left -= dt) <= 0) { word = null; cheerEl.classList.remove('on'); return; }
      const p = c ? seen(c, 0.62) : { front: false, w: h.stage.clientWidth, t: h.stage.clientHeight }, half = word.w / 2, x = clamp(p.front ? p.x : p.w / 2, half + 10, Math.max(half + 10, p.w - half - 10)), y = clamp(p.front ? p.y : p.t * 0.35, word.h + 74, p.t - 150); put3(cheerEl, x - half, y - word.h);
    }
    function nextWord() {
      if (now() < words[0].at || h.anyOpen() || h.moving()) return; const s = words.shift(), fresh = icon(s.sign);
      cheerText.textContent = told.textContent = s.text; cheerIcon.replaceWith(fresh); cheerIcon = fresh; word = { left: CHEER, w: cheerEl.offsetWidth, h: cheerEl.offsetHeight }; placeWord(0); cheerEl.classList.add('on'); sound.play('glee'); if (s.then) s.then();
    }

    // ---------- the bubble: shall we go for a walk? ----------
    // Once a visit, never a window: what I am doing goes on, and no answer is an answer.
    let question = null, asked = false;                      // question: { tell, left, w, h }
    function ask(text) {
      if (asked || question || !mineHere() || h.anyOpen() || h.moving() || !h.ready()) return Promise.resolve(false);
      asked = true; line.textContent = told.textContent = text; bubble.inert = false;
      return new Promise(tell => { question = { tell, left: ASKING, w: bubble.offsetWidth, h: bubble.offsetHeight }; placeAsk(0); bubble.classList.add('on'); sound.play('meow', 0.8); });
    }
    function answer(go) {
      const q = question; if (!q) return; question = null; const held = bubble.contains(document.activeElement); bubble.classList.remove('on'); bubble.inert = true;
      if (held) h.stage.querySelector('canvas').focus({ preventScroll: true }); if (go) pop(); q.tell(go);
    }
    function placeAsk(dt) {
      const q = question, c = mineHere(); if (!c || h.moving() || h.anyOpen()) { answer(false); return; }
      if ((q.left -= dt) <= 0) { if (!bubble.contains(document.activeElement)) { answer(false); return; } q.left = 1; }        // (the keyboard is on it: it waits)
      const p = seen(c, 0.6), row = h.row.querySelector('button:not([hidden])') ? h.row.getBoundingClientRect().top - h.stage.getBoundingClientRect().top - 14 : p.t - 120, aim = p.front ? p.x : p.w / 2, half = q.w / 2, high = q.h + 84;
      const x = clamp(aim, half + 10, Math.max(half + 10, p.w - half - 10)), y = clamp(p.front ? p.y : p.t * 0.5, high, Math.max(high, row));
      put3(bubble, x - half, y - q.h - 12); put3(tail, clamp(aim - x, 28 - half, half - 28), 0);
    }

    // ---------- the mark over the one I am looking for ----------
    function placeMark(dt) {
      const c = it(); if (marked > 5) { idle = m.path || m.walking || m.hop ? 0 : idle + dt; if (idle > 2) marked = 5; } if (!c || (marked -= dt) <= 0) { endMark(); return; }
      const p = seen(c, 0.72), edge = 40, inside = p.front && p.x > edge && p.x < p.w - edge && p.y > 100 && p.y < p.t - 100; let x = p.x, y = p.y - 26, a = Math.PI / 2;
      // Out of sight: at the edge of the screen, on its side. (Behind the camera left is right, and it is further down than anything.)
      if (!inside) { const cx = p.w / 2, cy = p.t / 2, dx = (p.front ? 1 : -1) * (p.x - cx) || 1, dy = p.front ? p.y - cy : cy, k = Math.min((cx - edge) / Math.abs(dx), (cy - 100) / Math.max(1, Math.abs(dy))); x = cx + dx * k; y = cy + dy * k; a = Math.atan2(dy, dx); }
      put3(mark, x, y); tip.style.transform = `rotate(${a.toFixed(3)}rad)`; mark.classList.add('on');
    }

    // ==================== the buttons beside it ====================
    const b = {
      name: button({ cls: 'h-btn', icon: 'heart', text: tr('catLifeName') }, h.sure(() => names())), treat: button({ cls: 'h-btn', icon: 'cookie', text: tr('catLifeTreat') }, h.sure(() => { if (beside && beside === hosted()) treatHost(); else if (!beside || beside === it()) treat(); else treatStrange(beside); })),
      pet: button({ cls: 'h-btn', icon: 'pet', text: tr('catLifeStroke') }, h.sure(() => { if (beside && beside === hosted()) strokeHost(beside); else if (it() && beside === it()) stroke(); else if (beside) h.visit(beside); })), meet: button({ cls: 'h-btn', icon: 'cat', text: tr('catLifeMeet') }, h.sure(() => { if (beside) meet(beside.kind); })),
    };
    b.name.dataset.slot = 'wave'; b.treat.dataset.slot = 'cat'; b.pet.dataset.slot = 'pet'; b.meet.dataset.slot = 'wave'; b.treat.append(make('span', 'h-badge')); for (const k of Object.values(b)) { k.hidden = true; h.row.append(k); }
    let beside = null, first = false;              // the cat the buttons are for; first: they stand before all others
    // Mine walks at my heels: nobody wants to be asked at every stop whether to stroke it. I press it, and then there they are.
    // It walks about: pressed from afar it is called too, and once we are beside each other, whoever has done the walking, that is it.
    let picked = null, coming = 0;                 // picked: { from }: I have pressed mine · from: where I began to walk off · coming: until when I wait for the two of us to meet
    function unpick() { coming = 0; if (picked && mates()) mates().stay(false); picked = null; }
    function pick() { coming = 0; if (!mineHere()) return; picked = { from: null }; mates().stay(true); }
    function pickMine() {
      const c = mineHere(); unpick(); if (!c) return; if (c.nest || (mates().near() && m.seat)) { pick(); return; }       // (in my arms, on my lap, beside the bench I sit on)
      if (mates().near()) pick(); else if (!c.down && !m.seat && !['sleep', 'curl', 'loaf'].includes(c.state)) mates().call(); if (!picked) coming = now() + 9000; h.visit(c, true, pick);      // (on my way to a cat I do not go out by a door I pass)
    }
    // Every frame: am I still with it? (Going up to it to stroke it is not walking off, steering away is.)
    function stay() {
      const c = mineHere(), w = world.walk(), steers = Math.hypot(w.x, w.z) > 0.08;
      if (coming) { if (!c || steers || h.moving() || h.anyOpen()) coming = 0; else if (now() > coming) { coming = 0; tooBusy(); } else if (mates().near()) pick(); } if (!picked) return; if (steers) picked.from = picked.from || { x: m.x, z: m.z }; else if (!m.walking) picked.from = null;
      if (!c || h.moving() || h.arranging() || away(c) > 2.3 || (h.anyOpen() && !(shown && shown.kind === 'treats')) || (picked.from && Math.hypot(m.x - picked.from.x, m.z - picked.from.z) > 0.9)) unpick();
    }
    function offer(left) {
      const free = left > 0 && on() && !toss && !question, own = free && picked ? mineHere() : null, theirs = free && !own ? nearHost() : null; if (first !== !!theirs) { first = !!theirs; b.treat.style.order = b.pet.style.order = first ? -1 : ''; } if (theirs) return offerHost(theirs, left); const c = own || (free ? claimed() : null); let mine = !!c && (!!own || away(c) < BESIDE + (b.pet.hidden ? 0 : 0.3)), n = 0, other = null;
      // (The one I have claimed keeps close to me: full for today, it is not to stand in the way of one that is closer still.)
      if (mine && !own && full('treats')) { const k = nearestStrange(); if (k && away(k) < (k === beside ? 1.8 : 1.5) && away(k) < away(c) + (k === beside ? 0.3 : -0.3)) { mine = false; other = k; } }
      if (free && !mine && !other && cats()) { const near = cats().nearest(m.x, m.z); if (near && near.d < (b.pet.hidden ? 1.5 : 1.8)) other = near.cat; }
      const alone = !!other && !cat && !!other.kind, feed = !!other && h.member() && feeds() && strange(other); if (!alone) left = Math.min(left, 2);       // (three only where it can be claimed as well)
      beside = mine ? c : other; const have = mine || feed ? stock() : [], put = (k, may) => { may = may && n < left; h.hide(k, !may); if (may) n++; };
      put(b.name, mine && !cat.mine && cat.trusts && cat.room); const why = mine && unfed(), may = mine && !c.eating && h.ready();
      if (mine && !why) put(b.treat, may); put(b.meet, alone); put(b.pet, !!beside && !beside.eating); if (why || !mine) put(b.treat, may || (feed && !other.eating && h.ready()));         // (where there is room for one only, not for the one that does nothing)
      if (!b.treat.hidden) picture(have, !!why || !have.length); return n;
    }
    // Beside theirs these come first, also when mine is along: mine has them on its card. To a guest the treat is shown as well: it asks them to sign in.
    function offerHost(c, left) {
      beside = c; const have = h.member() ? stock() : [], no = h.member() && (D.fed(c.id) || !have.length), free = !c.eating && !c.nest, may = free && (!h.member() || h.ready()) && (!no || left > 1), pet = free && left > (may ? 1 : 0); for (const k of [b.name, b.meet]) h.hide(k, true);
      h.hide(b.treat, !may); h.hide(b.pet, !pet); if (may) picture(have, no); return may + pet;
    }
    // Not disabled: it is to be pressed, and to say why.
    function pale(k, no) { if (k.classList.contains('pale') === no) return; k.classList.toggle('pale', no); if (no) k.setAttribute('aria-disabled', 'true'); else k.removeAttribute('aria-disabled'); }
    // As the hall's own (offer3 in js/hall.js): the thing itself, and how many there are.
    function picture(have, no) {
      pale(b.treat, no);
      const badge0 = b.treat.lastElementChild; if (badge0.hidden !== !have.length) badge0.hidden = !have.length; if (!have.length) { if (b.treat.dataset.face !== '') { b.treat.dataset.face = ''; b.treat.firstElementChild.replaceWith(icon('cookie')); } return; }
      const size = innerHeight <= 480 ? (innerWidth < 600 ? 25 : 28) : innerWidth <= 760 ? 34 : 40, key = have[0].key, f = key + size, n = `×${have.reduce((s, i) => s + i.n, 0)}`, badge = b.treat.lastElementChild;
      if (b.treat.dataset.face !== f) { b.treat.dataset.face = f; b.treat.firstElementChild.replaceWith(item(key, size)); H.ui.sheet(b.treat); } if (badge.textContent !== n) badge.textContent = n;
    }
    function tap(c) {
      if (!on()) return false; const again = !!picked; unpick(); if (c.mate) { if (c !== hosted()) return false; if (!m.petting || m.petting.cat !== c) strokeHost(c); return true; } if (c === 'mine') { if (!cat || !cat.mine) return false; if (again || question) card(); else pickMine(); return true; }      // (once more on mine: its card)
      if (!c.kind || (cat && cat.mine)) h.visit(c); else if (cat && cat.kind === c.kind) card(); else meet(c.kind); return true;      // (living with mine already: strange ones are stroked, as ever)
    }

    // ==================== the cards ====================
    let el = null, sheet = null, name = null, body = null, shown = null, timer = 0;          // shown: { kind, redraw, about, top }: which cat of the garden it is about, and where it begins if it lies below the picture
    function build() {
      el = make('section', 'hallp hallct'); sheet = make('div', 'h-sheet hallp-sheet'); const head = make('header', 'hallp-head'); name = make('h2'); body = make('div', 'hallp-body');
      el.hidden = true; el.tabIndex = -1; name.id = 'hallctTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', name.id);
      head.append(name, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => { pop(); close(); })); sheet.append(head, body); el.append(sheet); h.mount.append(el);
      let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
    }
    function open(kind, text, redraw, ...parts) {
      if (!el) build(); const fresh = !shown, same = shown && shown.kind === kind, held = !fresh && body.contains(document.activeElement), top = body.scrollTop; clearTimeout(timer);
      shown = { kind, redraw, why: same ? shown.why : null }; el.dataset.kind = kind; name.textContent = text; body.replaceChildren(...parts.filter(Boolean)); H.ui.sheet(el);
      if (fresh) { el.hidden = false; void el.offsetWidth; el.classList.add('on'); h.cover(); dialog(el, { onEscape: close }); } else if (held) el.focus({ preventScroll: true });
      body.scrollTop = same ? top : 0; shown.top = sheet.offsetLeft < 8 ? sheet.offsetTop - 8 : 0;
    }
    const playing = () => { const m = mates() && mates().mine; return m && m.doing === 'wand' ? m : null; };      // (it jumps for a feather, js/hall-cat-mate.js: that is to be seen)
    function keep(above) {
      const c = !shown ? (beside && (beside.eating || Object.values(b).some(k => !k.hidden)) ? beside : above > 100 && playing() ? playing() : null) : !shown.top ? null : shown.cat || (shown.about ? cats() && cats().here.find(k => k.kind === shown.about) : it());
      return c && away(c) < 7 ? { x: c.x, y: c.y || 0, z: c.z, top: shown ? shown.top : above } : null;
    }
    function close() {
      if (!shown) return; shown = null; el.classList.remove('on'); endDialog(el); timer = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); h.uncover();
    }
    const chosen = go => () => { pop(); close(); if (go) go(); };
    const row = (...l) => { const r = make('div', 'hallct-row'); r.append(...l.filter(Boolean)); return r; };
    const note = (text, sign) => { const p = make('p', 'hallct-note'); p.append(icon(sign), make('span', '', text)); return p; };
    const photo = (kind, wear, size) => (H.catBody && H.catBody.picture ? H.catBody.picture(kind, size, wear) : icon('cat'));
    // How many different things make the atelier grow once.
    const things = () => (H.atelierPlan ? H.atelierPlan.LEVELS[P.ROOM.level - 1].most : 5);
    // Its picture, what kind it is and how it is by nature.
    function top(kind, wear, lead, more = null) {
      const box = make('div', 'hallct-top'), pic = make('div', 'hallct-photo'), text = make('div', 'hallct-words'), c = P.character(P.kind(kind).character), chips = make('p', 'hallct-chips');
      pic.append(photo(kind, wear, 300)); if (more) chips.append(make('span', 'play-chip', more)); chips.append(make('span', 'play-chip', says(c.name))); text.append(chips, make('p', 'hallct-lead', lead || says(c.text))); box.append(pic, text); return box;
    }

    // The button for a treat on a card. line: where it says why it cannot be had, on the card itself: the hint lies under it.
    function treats(cls, line) {
      const why = unfed(), k = button({ cls, icon: 'cookie', text: tr('catLifeTreat') }, why ? () => { if (!shown) return; pop(); shown.why = why; tellWhy(line, why); check(() => {}); } : chosen(() => treat())); if (why) pale(k, true);
      line.setAttribute('role', 'status'); if (why && shown && shown.why === why) tellWhy(line, why); return k;
    }
    function tellWhy(line, why) { line.classList.remove('again'); void line.offsetWidth; line.classList.add('again'); line.replaceChildren(icon('cookie'), make('span', '', because(why))); }
    const blank = () => make('p', 'hallct-note hallct-why');

    // One nobody has made friends with yet, as far as I am concerned.
    function meet(kind) {
      const k = P.kind(kind); if (!k) return; if (cat && (cat.mine || cat.kind === kind)) { card(); return; }
      const go = button({ cls: 'h-btn main', icon: 'heart', text: tr(cat ? 'catLifeSwap' : 'catLifeClaim') }, () => { if (cat && (cat.treats || cat.pets)) { pop(); sure(kind); } else claim(kind, go); });
      const pet = button({ cls: 'h-btn soft', icon: 'pet', text: tr('catLifeStroke') }, chosen(() => { const c = cats() && cats().here.find(o => o.kind === kind); if (c) h.visit(c); }));
      open('meet', P.say(k), null, top(kind, null), cat && note(tr('catLifeNow', { cat: title() }), 'heart'), row(go, pet), h.member() && !!D.may && D.may() > 0 && note(tr('catFirstMay', { n: D.may() }), 'cookie'), note(tr('catLifeMany'), 'people'), !(cat && cat.room) && note(tr('catLifeNeeds', { n: things() }), 'home')); shown.about = kind;
    }
    // What has grown between me and the first one would be lost: that is asked, here and nowhere else.
    function sure(kind) {
      const old = cat.kind, yes = button({ cls: 'h-btn main', text: tr('catLifeSwapYes') }, () => claim(kind, yes, old)), stay = button({ cls: 'h-btn soft', text: tr('catLifeSwapNo') }, () => { pop(); meet(kind); });
      open('sure', tr('catLifeSwapAsk'), null, top(kind, null, tr('catLifeSwapText', { cat: title() })), row(yes, stay)); shown.about = kind; stay.focus({ preventScroll: true });
    }
    async function resume(n) { await load(); if (P && P.KINDS[n] && on() && zoneOf(room) && !h.anyOpen() && !h.moving()) meet(P.KINDS[n].key); }
    // old: the one I have been asked about and give up for it. Another page of mine may have made friends since: then I am asked first.
    async function claim(kind, press, old = null) {
      const guest = () => { close(); setTimeout(() => h.ask('claim', { plot: P.KINDS.indexOf(P.kind(kind)) }), 60); };
      if (busy) return; if (!me.id) { guest(); return; } if (!h.member()) { close(); say(tr('catLifeSignupFirst'), 5); return; }
      busy = true; press.setAttribute('aria-disabled', 'true');
      // I may have a friend already and not have been told yet (a slow line): never lost without asking.
      if (known !== me.id) { await load(); if (known !== me.id || cat) { busy = false; press.removeAttribute('aria-disabled'); if (!cat) toast(tr('catLifeFailed')); else if (shown) meet(kind); return; } }
      const r = await D.claim(kind, old); busy = false; press.removeAttribute('aria-disabled');
      if (!r.ok && !(r.reason === 'error' && r.cat && r.cat.kind === kind)) { if (r.reason === 'signin') guest(); else if (['has', 'mine'].includes(r.reason) && r.cat) { changed(r.cat); if (shown) meet(kind); } else toast(tr('catLifeFailed')); return; }
      close(); changed(r.cat); cheer(tr('catLifeClaimed'), 'heart', 0.3); const f = firstTreats(), c = claimed(); if (!f) { say(tr('catLifeClaimedText'), 8); return; }
      const tell = () => say(tr('catFirstClaimed', { n: f.n }), 8); tell(); D.told(); if (c && away(c) >= BESIDE) to(tell);       // up to it: there is the button for a treat
    }

    // The one I have claimed, or mine.
    function card() { if (!cat) return; if (cat.mine) own(); else friend(); }
    function friend() {
      if (cat.mine) { own(); return; } const c = claimed(), have = stock(), fed = !!unfed(), line = cat.trusts ? blank() : note(likes(), 'heart'); let act, more = null;       // (what it says there already is not said twice)
      if (cat.trusts && cat.room) act = row(button({ cls: 'h-btn main', icon: 'heart', text: tr('catLifeName') }, () => { pop(); names(); }));
      else if (!c || away(c) > 7) act = row(button({ cls: 'h-btn main', icon: 'walk', text: tr('catLifeFindIt') }, chosen(find)));
      else act = row(h.ready() && treats('h-btn main', line), button({ cls: `h-btn ${fed ? 'main' : 'mint'}`, icon: 'pet', text: tr('catLifeStroke') }, chosen(stroke)));
      if (!cat.trusts) more = line;
      else if (!cat.room) { more = make('div', 'hallct-wait'); more.append(make('strong', '', tr('catLifeWait')), make('p', '', tr('catLifeWaitText', { n: things() })), button({ cls: 'h-btn small main', icon: 'home', text: tr('catLifeToAtelier') }, chosen(toHome))); }
      open('friend', title(), friend, top(cat.kind, null, feels()), act, cat.trusts && line, more, !cat.trusts && !have.length && !full('treats') && H.ui.games(settings));
      if (cat.trusts && !cat.room) grown();
    }
    // My atelier may have grown since it was last asked.
    let askedAt = -1e9; function grown() { if (now() - askedAt < 20000) return; askedAt = now(); D.mine(true).then(r => { if (r.ok && r.cat && r.cat.room !== (cat && cat.room)) changed(r.cat); }); }

    // ---------- its name ----------
    function names() {
      if (!cat || !cat.trusts) return; let picked = cat.name; const list = make('div', 'hallct-names'), go = button({ cls: 'h-btn main', icon: 'heart', text: '' }, () => { if (picked && picked !== cat.name) call(picked, go); }), foot = row(go);
      list.setAttribute('role', 'group'); list.setAttribute('aria-label', tr('catLifeNameAsk')); foot.classList.add('stay');
      const choose = () => { for (const o of list.children) o.setAttribute('aria-pressed', String(o.dataset.key === picked)); go.lastElementChild.textContent = picked ? tr('catLifeNameThis', { name: P.say(P.name(picked)) }) : tr('catLifeNamePick'); if (picked && picked !== cat.name) go.removeAttribute('aria-disabled'); else go.setAttribute('aria-disabled', 'true'); };
      for (const n of P.NAMES) { const o = button({ cls: 'h-tab', text: P.say(n) }, () => { pop(); picked = n.key; choose(); }); o.dataset.key = n.key; list.append(o); } choose();
      open('names', tr('catLifeNameAsk'), null, top(cat.kind, dressed(cat), tr(cat.mine ? 'catLifeRenameText' : 'catLifeNameText')), list, foot);
    }
    async function call(key, press) {
      if (busy) return; const first = !cat.mine; busy = true; press.setAttribute('aria-disabled', 'true'); const r = await D.name(key); busy = false; press.removeAttribute('aria-disabled');
      if (!r.ok) { if (r.reason === 'room') { changed(r.cat); if (shown) friend(); } else toast(tr('catLifeFailed')); return; }
      changed(r.cat); sound.play('glee'); if (!shown) { say(tr(first ? 'catLifeWelcome' : 'catLifeRenamed', { name: title() }), 6); return; } if (!first) { own(); return; }
      open('welcome', tr('catLifeWelcome', { name: title() }), null, top(cat.kind, null, tr('catLifeWelcomeText')), row(button({ cls: 'h-btn main', icon: 'home', text: tr('catLifeMeetHome') }, chosen(toHome)), button({ cls: 'h-btn soft', text: tr('catLifeLater') }, chosen())));
    }

    // ---------- mine ----------
    let tab = '', triedAt = -1e9;                            // tab: 'day' | 'ways' | 'can'
    function own() {
      const line = blank(), w = D.walks(settings) ? walks() : null, here = !!mineHere(), wants = w && !w.on && w.offer ? w.offer() : null, learnt = cat.tricks.map(P.trick).filter(Boolean);
      const stroll = w && (w.on ? button({ cls: 'h-btn main', icon: 'home', text: tr('catLifeWalkEnd') }, chosen(() => w.stop())) : button({ cls: 'h-btn main', icon: 'walk', text: tr('catLifeWalk') }, chosen(() => w.start(wants ? wants.key : null))));
      const act = row(stroll, here ? button({ cls: 'h-btn mint', icon: 'sparkle', text: tr('catLifePlay') }, chosen(play)) : !(room && room.id === homeId()) && button({ cls: `h-btn ${stroll ? 'mint' : 'main'}`, icon: 'home', text: tr('catLifeMeetHome') }, chosen(toHome)), D.dresses(settings) && button({ cls: 'h-btn pink', icon: 'bow', text: tr('catLifeDress') }, () => { pop(); dress(); }));
      const care = here && row(h.ready() && treats('h-btn small lilac', line), button({ cls: 'h-btn small blue', icon: 'pet', text: tr('catLifeStroke') }, chosen(stroke)), lives() && mates().sit && !m.seat && h.ready() && button({ cls: 'h-btn small', icon: 'sit', text: tr('catLifeSit') }, chosen(sit))); if (care && care.children.length === 3) care.classList.add('trio');
      const days = lives() && D.days() || [], told = lived(days), found = lives() ? cat.ways.found : [], tabs = [told.length && ['day', 'sun', 'catDayTab'], found.length && ['ways', 'heart', 'catWaysTab'], ['can', 'sparkle', 'catLifeCan']].filter(Boolean);
      if (lives() && !D.days() && now() - triedAt > 30000) { triedAt = now(); lookedBack = me.id; D.back().then(r => { if (r.ok && shown && shown.kind === 'mine') own(); }); }       // (it has moved in since I came, or the answer was lost)
      const at = tabs.length < 2 ? 'can' : tabs.some(t => t[0] === tab) ? tab : tabs[0][0], bar = tabs.length > 1 && make('div', 'hallct-tabs three');
      if (bar) {
        bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', title());
        for (const [key, sign, text] of tabs) { const t = button({ cls: 'h-tab', icon: sign, text: tr(text) }, () => { if (at === key) return; pop(); tab = key; own(); const again = body.querySelector(`.hallct-tabs [data-key="${key}"]`); if (again) again.focus({ preventScroll: true }); }); t.dataset.key = key; t.setAttribute('aria-pressed', String(key === at)); bar.append(t); }
      }
      const can = at === 'day' ? dayList(told) : at === 'ways' ? wayList(found) : make('section', 'hallct-can'); if (at === 'can') tricksOf(can, learnt, here, !!bar);
      open('mine', title(), own, top(cat.kind, dressed(cat), wants && wants.line ? tr('catLifeWish', { line: wants.line }) : tr(here ? 'catLifeWithMe' : 'catLifeAtHome'), P.say(P.kind(cat.kind))), act, hungers() && note(belly(), 'cookie'), visits(), care, care && line, bar, can, strolls(), row(button({ cls: 'h-btn small soft', icon: 'pencil', text: tr('catLifeRename') }, () => { pop(); names(); })));
    }
    function tricksOf(can, learnt, here, bare) {
      if (!bare) can.append(make('h3', '', tr('catLifeCan')));
      for (const sort of ['charm', 'skill']) {
        const l = learnt.filter(t => t.sort === sort); if (!l.length) continue; const box = make('div', 'hallct-tricks'); box.append(make('small', '', tr(sort === 'charm' ? 'catLifeCharms' : 'catLifeSkills')));
        for (const t of l) box.append(button({ cls: `h-tab ${sort}`, text: P.say(t) }, chosen(() => show(t.key)))); can.append(box);
      }
      can.append(make('p', 'hallct-soft', tr(!learnt.length ? 'catLifeCanNone' : here ? 'catLifeCanTap' : 'catLifeCanFar'))); if (H.catFruits && H.catFruits.on(settings)) can.append(make('p', 'hallct-soft', tr('catFruitsCan')));
      if (H.catNose && H.catNose.can(cat, settings)) can.append(note(tr('catNoseCan'), 'sparkle'));
    }
    // Whether other people may meet it while I am not here, and what they see of it then.
    function strolls() {
      if (!('roams' in cat)) return null; const box = make('section', 'hallct-can hallct-roams'), is = cat.roams, says = make('span', 'h-badge', tr(is ? 'photoShownOn' : 'photoShownOff')), b = button({ cls: 'h-btn small', icon: 'walk', text: tr('catRoams') }, async () => {
        if (busy) return; busy = true; pop(); b.setAttribute('aria-busy', 'true'); const by = me.id, r = await D.roams(!is); busy = false; b.removeAttribute('aria-busy'); if (by !== me.id) return; if (!r.ok) { toast(tr('catLifeFailed')); return; }
        if (cat && 'roams' in cat) changed({ ...cat, roams: r.on }); const again = shown && shown.kind === 'mine' && body.querySelector('.hallct-roams button'); if (again) again.focus({ preventScroll: true });
      });
      const text = make('p', 'hallct-soft', tr('catRoamsNote')); text.id = 'hallctRoams'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(is)); b.setAttribute('aria-describedby', text.id); says.setAttribute('aria-hidden', 'true'); b.append(says); box.append(b, text); return box;
    }
    // What it has been doing, in words: when, never how often or how long I was gone. One about a picture that no longer hangs in the hall is left out.
    const WHEN = ['catDayToday', 'catDayYesterday', 'catDayBefore'], midnight = t => new Date(t).setHours(0, 0, 0, 0), when = at => { const n = Math.max(0, Math.round((midnight(Date.now()) - midnight(at)) / 864e5)); return tr(WHEN[n] || (n < 7 ? 'catDaySome' : 'catDayWhile')); };
    // ('와' follows a vowel, '과' a consonant.)
    const and = (text, who) => { const n = who.charCodeAt(who.length - 1) - 0xac00; return text.replace('{who}와', () => who + (n >= 0 && n < 11172 && n % 28 ? '과' : '와')).replace('{who}', () => who); };
    function dayRow(d) {
      const k = W.of('day', d.key), li = make('li'), p = make('p'), text = and(W.word(k.line), d.who ? P.say(P.kind(d.who)) : '').replace('{cat}', title), w = work(d.work); if ((k.line[0].includes('{work}') && !w) || (k.line[0].includes('{who}') && !d.who)) return null;
      const [a, z] = text.split('{work}'); p.append(a); if (w && z != null) p.append(h.see ? button({ cls: 'hallct-work', text: w.title, label: tr('catDaySee', { title: w.title }) }, chosen(() => h.see(w))) : w.title, z); li.append(make('span', 'hallct-when', when(d.at)), p); return li;
    }
    // The latest of what it has been doing, and of the tales it was in.
    function lived(days) {
      const T = tales(), l = T ? T.tales.map((t, i) => ({ at: t.at, row: taleRow(t, i) })).filter(t => t.row).slice(0, 2) : [];
      return [...days.map(d => ({ at: d.at, row: dayRow(d) })).filter(d => d.row).slice(0, TOLD), ...l].sort((a, b) => b.at - a.at).map(d => d.row);
    }
    // Only what the cat says of it, or all of it. The picture in it can be pressed.
    function taleRow(t, i) {
      const who = H.folkPlan && H.folkPlan.of(t.folk), w = work(t.work), all = t.heard || i > 0, text = who && H.folkTales.say(t.key, all ? 'whole' : 'cat', { cat: title(), title: w && w.title }); if (!text) return null;
      const li = make('li'), p = make('p'), head = make('span', 'hallct-when'), face = make('i', 'hallct-who'), title2 = w ? String(w.title).trim() : '', at = all && title2 && h.see ? text.indexOf(title2) : -1; face.dataset.who = t.folk; head.append(`${when(t.at)} · `, face, tr('catTaleWith', { name: H.folkPlan.word(who.name) }));
      if (at < 0) p.append(all ? text : `“${text}”`); else p.append(text.slice(0, at), button({ cls: 'hallct-work', text: w.title, label: tr('catDaySee', { title: w.title }) }, chosen(() => h.see(w))), text.slice(at + title2.length)); li.append(head, p); return li;
    }
    function dayList(rows) { const box = make('section', 'hallct-can'), l = make('ul', 'hallct-days'); l.append(...rows); box.append(make('h3', '', tr('catDayTitle', { name: title() })), l); return box; }
    // Only what I have found out: neither that there is more nor how much.
    const SIGNS = { nature: 'heart', treat: 'cookie', place: 'home', toy: 'sparkle', sky: 'sun' };
    function wayList(found) {
      const box = make('section', 'hallct-can'), l = make('dl', 'hallct-ways');
      for (const what of W.FOUND) if (found.includes(what)) { const key = cat.ways[what], d = make('div'), n = what === 'nature' && W.of(what, key), dd = make('dd', '', isWhat(what, key)); if (n) { d.className = 'wide'; dd.append(make('small', '', W.word(n.line))); } d.append(what === 'treat' ? item(key, 38) : icon(SIGNS[what]), make('dt', '', tr(`catWays_${what}`)), dd); l.append(d); }
      box.append(l); return box;
    }

    // ---------- which treat ----------
    function choose(have, then = treat) {
      const grid = make('div', 'hallc-grid'); for (const { key, n } of have) { const t = button({ cls: 'h-tile', text: window.hallItemName(key), label: tr('hallPanelSnack', { name: window.hallItemName(key), n }) }, chosen(() => then(key))); t.dataset.slot = 'cat'; t.prepend(item(key, 66)); t.append(make('span', 'h-badge', `×${n}`)); grid.append(t); }
      open('treats', tr('hallCatFeedTitle'), null, grid);
    }

    // ---------- what it wears ----------
    let place = 'neck', tried = null, step = '';             // tried: looked at and not put on yet · step: 'sure' before fruits are spent
    // The shop of small things by the sea has the new clothes (js/hall-shops-plan.js): then this is for putting on what it has already.
    const atShop = () => !!H.shopsPlan && H.shopsPlan.only(settings) && !!H.shops && !!H.shops.go;
    const toShop = () => { const go = button({ cls: 'h-btn mint', icon: 'bow', text: tr('goodsCatTo') }, chosen(() => { if (H.shopGoods) H.shopGoods.want = 'catwear'; setTimeout(() => H.shops.go('goods'), 60); })); go.dataset.key = 'shop'; const l = row(go); l.classList.add('hallct-shop'); l.prepend(make('p', 'hallct-soft', tr('goodsCatNew'))); return l; };
    function dress() { if (!cat || !cat.mine) return; tried = null; step = ''; draw(); }
    function draw() {
      if (!cat.mine) return; const shop = atShop(), key = tried || cat.wear[place] || null, w = key && P.wear(key), have = H.fruits && H.fruits.have != null ? H.fruits.have : null, wear = { ...dressed(cat), [place]: key };
      const box = make('div', 'hallct-top'), pic = make('div', 'hallct-photo'), text = make('div', 'hallct-words'); pic.append(photo(cat.kind, wear, 300)); text.append(make('strong', 'hallct-called', w ? P.say(w) : tr('catLifeNothingOn')), action(w, have)); box.append(pic, text);
      const purse = make('p', 'hallas-purse'), tabs = make('div', 'hallct-tabs'), grid = make('div', 'hallct-things'); purse.append(icon('fruit'), make('b', '', have == null ? '–' : String(have))); purse.setAttribute('role', 'img'); purse.setAttribute('aria-label', have == null ? tr('atelierShopFruitsNone') : tr('atelierShopFruits', { n: have }));
      tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', tr('catLifeDress'));
      for (const [p, sign] of PLACES) { const t = button({ cls: 'h-tab', icon: sign, text: tr(`catLifePlace_${p}`) }, () => { if (place === p) return; pop(); place = p; tried = null; step = ''; draw(); }); t.dataset.slot = t.dataset.key = p; t.setAttribute('aria-pressed', String(p === place)); tabs.append(t); } if (!shop) tabs.append(purse);
      for (const k of P.WEAR.filter(o => o.place === place && (!shop || cat.own.includes(o.key)))) {
        const has = cat.own.includes(k.key), worn = cat.wear[place] === k.key, tag = make('span', 'hallas-cost'), t = button({ cls: 'h-tile', text: P.say(k) }, () => { pop(); tried = k.key; step = ''; draw(); });
        if (has) { tag.append(icon(worn ? 'heart' : 'check'), make('b', '', tr(worn ? 'catLifeWorn' : 'catLifeOwn'))); tag.classList.add('own'); } else if (k.price) { tag.append(icon('fruit'), make('b', '', String(k.price))); tag.classList.toggle('dear', have != null && k.price > have); } else { tag.append(icon('gift'), make('b', '', tr('catLifeGift'))); tag.classList.add('gift'); }
        t.dataset.key = k.key; t.prepend(photo(cat.kind, { [place]: k.key, patches: wear.patches }, 168)); t.append(tag); t.setAttribute('aria-pressed', String(k.key === key)); grid.append(t);
      }
      const a = document.activeElement, held = shown && body.contains(a) ? a.dataset.key : null; open('dress', tr('catLifeDressTitle', { name: title() }), draw, box, tabs, grid.children.length ? grid : make('p', 'hallct-soft', tr('goodsCatNone')), shop && toShop());
      const again = held && body.querySelector(`[data-key="${held}"]`); if (again) again.focus({ preventScroll: true });
    }
    // What can be done with it: put on, take off, get, or how it is come by.
    function action(w, have) {
      const box = make('div', 'hallct-do'), soft = text => make('p', 'hallct-soft', text); if (!w) { if (!atShop() || P.WEAR.some(o => o.place === place && cat.own.includes(o.key))) box.append(soft(tr('catLifeTry'))); return box; }
      if (cat.own.includes(w.key)) { const worn = cat.wear[w.place] === w.key; box.append(button({ cls: `h-btn ${worn ? 'soft' : 'main'}`, text: tr(worn ? 'catLifeTakeOff' : 'catLifePutOn') }, e => put(w.place, worn ? null : w.key, e.currentTarget))); }
      else if (!w.price) box.append(soft(tr('catLifeGiftHow')));
      else if (have != null && have < w.price) box.append(soft(tr('atelierShopFew', { n: w.price - have })));
      else if (step !== 'sure') box.append(button({ cls: 'h-btn main', icon: 'fruit', text: tr('atelierShopBuy', { n: w.price }) }, () => { pop(); step = 'sure'; draw(); body.querySelector('.hallct-do .soft').focus({ preventScroll: true }); }));
      else box.append(soft(tr('atelierShopSure', { n: w.price })), button({ cls: 'h-btn main', text: tr('catLifeGetYes') }, e => get(w, e.currentTarget)), button({ cls: 'h-btn soft', text: tr('catLifeNotNow') }, () => { pop(); step = ''; draw(); }));
      return box;
    }
    const proud = () => { const c = mineHere(); if (c && c.body) c.body.mood('proud'); }, redraw = () => { if (shown && shown.kind === 'dress') draw(); };
    async function put(at, key, press) {
      if (busy) return; busy = true; press.setAttribute('aria-disabled', 'true'); pop(); const r = await D.wear(at, key); busy = false; if (!r.ok) { toast(tr('catLifeFailed')); redraw(); return; }
      tried = null; changed(r.cat); if (key) proud();
    }
    async function get(w, press) {
      if (busy) return; busy = true; press.setAttribute('aria-disabled', 'true'); const r = await D.buy(w.key); step = ''; if (r.fruits != null && H.fruits) H.fruits.set(r.fruits);
      if (!r.ok && r.reason !== 'has') { busy = false; toast(tr(r.reason === 'kind' ? 'atelierShopSoon' : 'catLifeFailed')); redraw(); return; }      // ('kind': the database has not heard of it yet)
      sound.play('glee'); const worn = await D.wear(w.place, w.key); busy = false; if (worn.ok && tried === w.key) tried = null; changed((worn.ok ? worn : r).cat); if (worn.ok) proud();
    }

    // ==================== coming, going, every frame ====================
    function enter(to) {
      room = to; const at = ++turn; if (cat && cat.trusts && !cat.mine && !cat.room) grown();
      const s = seeking; seeking = null; if (s && to && to.id === s.room && now() - s.at < 20000) setTimeout(() => { if (at !== turn || h.anyOpen()) return; if (!cat) say(tr('catLifeNone'), 7); else if (!cat.mine) lead(); }, 900);
      if (on()) faceNow();
    }
    function leave() { turn++; room = null; last = null; toss = beside = awaited = null; unpick(); endMark(); answer(false); if (word) { word = null; cheerEl.classList.remove('on'); } for (const k of Object.values(b)) k.hidden = true; }
    function update(dt) {
      if (!on()) return; stride(); if (news) tellHungry(); if (hello) meeting(); if (finds.length) tellFind(); if (picked || coming) stay(); if ((look -= dt) <= 0) { look = 0.25; newDay(); faceNow(); }
      if (toss) hand(); if (awaited) arrived(); if (word) placeWord(dt); else if (words.length) nextWord(); if (question) placeAsk(dt); if (marked != null) placeMark(dt);
    }
    return life;
  }
})(window.Hall);
