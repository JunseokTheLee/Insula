// Hall.folkFavours — whether the small thing one of the village has asked me for has been done (2026-12-28).
// The agreement is js/hall-tale-plan.js (FAVOURS). Nothing is drawn and nothing is said when it has: Hall.taleData.did()
// is told, once, and whoever asked is glad of it when we meet next (js/hall-folk-talk.js).
// Needs auth.js (me), hall-core.js, hall-tale-plan.js, hall-cat-walk.js (which colour a picture has); looks at
// Hall.taleData, Hall.folkData, Hall.gardenPlan and Hall.catData as they are at that moment. Made by js/hall.js.
//
// Hall.folkFavours.create(h) -> favours
//   h  as for js/hall-cat-life.js: world, actors, settings, room(), rooms(), garden(), life(), cats(), moving(); gazing() where there is one
//   favours.can(folk) -> [{ key, what }]   what that one could ask me for now. what: for 'look' a word of catWalk's colours, else null.
//                     can(key) -> bool     the same for one favour. The colours are known only once the tiny copies have been read:
//                     that is one question a page, and only when I am near somebody who may ask (or after ready())
//   favours.ready() -> Promise             they have been read, or cannot be
//   favours.update(dt)                     every frame. All nine are noticed here, so that nobody needs to call on()
//   favours.on(what, detail)               done elsewhere: 'sea' | 'stroke' | 'walkcat' | 'water' | 'smell' | 'bench' | 'room' | 'game', taken as it is said;
//                     'look' { work: id } is looked at once more, for its colour. Anything that has not been asked for is not listened to
//
// WHAT COUNTS (generously: it is a kindness, not a task)
//   look     standing still before a picture as long as its colours take to come, also with a full can or colours I have
//   sea      a seat out of doors, bench 10 s in the hall; one may look about. smell 5 s still beside anybody's grown plant
//   stroke   a hand on any cat but mine · walkcat a walk more than when I said yes · water my can emptied over something of mine
//   game     any finished game, also on the game page: js/mini-core.js notes stars in this browser. room: coming in at an artist's door
// What walks and games there were when I said yes is kept in this browser (weavo.favour.from), for the favour lasts longer than a page.
// By that a new page knows that there is one, and asks what it is at once (Hall.folkData.load()): otherwise it would hear of it, and notice
// anything, only after I had come near one of them. One question a page, the one that would be asked then; none without a favour.
"use strict";
(function (H) {
  const SAT = 10, SMELT = 5, STROKED = 1, SOAK = 1.4;      // seconds
  const LIKE = 0.10;               // so much of a picture is of that colour, a little less than a cat wants: I have looked, and chosen it myself
  const NEAR = 6;                  // m: somebody who may ask is close by
  const ONCE_MORE = 60000;         // ms after the database could not be told
  const FROM = 'weavo.favour.from', MINI = 'weavo.mini';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, write = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) { /* private mode: only until the page is closed */ } };

  H.folkFavours = { create };

  function create(h) {
    const { world, actors, settings } = h, T = H.talePlan, D = () => H.taleData || null, call = f => (typeof h[f] === 'function' ? h[f]() : null) || null, m = () => actors.me;
    const on = () => T.favours(settings) && !!D(), rooms = () => call('rooms') || [], garden = () => { const g = call('garden'); return g && g.on ? g : null; }, facts = () => (H.folkData && H.folkData.mind && H.folkData.mind.facts) || null;

    // ---------- the colours of the pictures ----------
    let words = [], reading = null;               // those that at least two artists have
    function ready() {
      return reading = reading || (async () => {
        const W = H.catWalk, works = rooms().filter(r => r.kind === 'main' || r.kind === 'artist').flatMap(r => r.works); if (!W || !W.papers || !works.length) { reading = null; return; }
        const all = await W.papers(works), by = new Map(works.map(w => [Number(w.id), w.artistId || w.artistName]));
        words = W.colours().filter(key => new Set(all.filter(p => by.has(p.id) && W.is(p.px, key)).map(p => by.get(p.id))).size > 1);
      })().catch(e => { console.error('favour colours error:', e); setTimeout(() => { reading = null; }, 60000); });
    }
    const seen = new Map(); let pen = null;
    function has(work, key) {
      const img = world.picture(work), W = H.catWalk; if (!img || !W || !W.is) return null; let px = seen.get(work.id);
      if (!px) try { pen = pen || H.util.canvas(16, 16).getContext('2d', { willReadFrequently: true }); pen.clearRect(0, 0, 16, 16); pen.drawImage(img, 0, 0, 16, 16); px = pen.getImageData(0, 0, 16, 16).data; seen.set(work.id, px); } catch (e) { return null; }
      return !key || W.is(px, key, LIKE);
    }

    // ---------- what may be asked for ----------
    const grown = p => p.stage >= p.max, lies = p => (H.gardenPlan && (H.gardenPlan.at ? H.gardenPlan.at(p) : H.gardenPlan.plot(p.plot))) || null;
    const MAY = {
      look: () => words.length > 0,
      sea: () => !!garden() && rooms().some(r => r.kind === 'garden'),
      stroke: () => settings.catsEnabled === true ? !!garden() && !!H.catData && H.catData.has(settings) : settings.hallCatEnabled !== false && !!call('cats'),
      walkcat: () => { const l = call('life'), c = l && l.cat; return !!(c && c.mine && H.catData && H.catData.walks(settings)); },
      water: () => { const g = garden(), p = facts() && facts().plant; return !!(g && !g.first && p && (settings.gardenTendEnabled === true || p.stage < p.max)); },
      smell: () => { const g = garden(), f = facts(); return !!g && ((g.plants || []).some(grown) || !!(f && f.plants > 0)); },
      bench: () => rooms().some(r => r.kind === 'main'),
      room: () => rooms().some(r => r.kind === 'artist'),
      game: () => settings.miniGamesEnabled !== false && ['Match', 'Swap', 'Bubble', 'Brick', 'Land'].some(k => settings[`mini${k}Enabled`] !== false),
    };
    const may = key => { try { return !!MAY[key](); } catch (e) { console.warn('favour:', key, e); return false; } };
    function can(who) {
      if (who in MAY) return on() && may(who); if (!on()) return [];
      return T.FAVOURS.filter(f => (!f.who || f.who === who) && may(f.key)).map(f => ({ key: f.key, what: f.key === 'look' ? words[Math.floor(Math.random() * words.length)] : null }));
    }

    // ---------- whether it has been done ----------
    const games = () => { const s = (read(MINI) || {}).stars || {}; return Object.values(s).reduce((n, v) => n + (Number(v) || 0), 0); }, walks = () => { const l = call('life'), c = l && l.cat; return c && c.mine ? Number(c.walks) || 0 : null; };
    const self = () => (typeof me !== 'undefined' && me && me.id) || '', mark = f => `${self()} ${f.folk} ${f.key} ${f.what || ''}`;
    let mine = null, now = null, told = false, clock = 0, listen = 0;                 // mine: { of, games, walks } when I said yes; told: did() has been called for it
    let at = null, spent = 0, room = null, pour = false;                              // at: what I am before or on, and for how long
    function done() {
      if (told) return; told = true; const of = now;
      const tell = () => D().did().then(() => { const f = D().favour; if (f && f.soon && now === of) setTimeout(() => { if (now === of) tell(); }, ONCE_MORE); }).catch(e => { console.error('favour error:', e); told = false; }); tell();
    }
    let woken = false;
    function wake() { woken = true; const old = read(FROM); if (old && String(old.of).startsWith(`${self()} `) && Date.now() - old.at < T.KEEP * 864e5 && H.folkData) H.folkData.load(); }
    function follow() {
      const f = on() ? D().favour : null; if (!f || f.done) { if (now) { now = mine = null; write(FROM, null); } return null; }
      const of = mark(f); if (now !== of) {
        now = of; told = false; at = null; spent = 0; pour = false; const r = call('room'); room = r && r.id; const old = read(FROM);
        mine = old && old.of === of && Date.now() - old.at < T.KEEP * 864e5 ? old : { of, at: Date.now(), games: games(), walks: walks() }; write(FROM, mine);      // (an older one is from another time)
      }
      return f;
    }
    const still = (what, id, dt) => { const k = what + ' ' + id; if (at !== k) { at = k; spent = 0; } return spent += dt; };
    function facing() {
      const a = m().art, g = garden(); if (typeof h.gazing === 'function') return h.gazing(); return a && !(g && g.zone && Math.abs(H.util.turnTo(H.util.heading(m().x, m().z, a.x, a.z), m().yaw)) >= 0.7) ? a : null;
    }
    const soaks = () => { const g = garden(), k = H.powers && H.powers.has('paint') ? 0.5 : 1; return g ? Math.max(0.4, g.seconds * k - 0.3) : SOAK * k; };
    const TEST = {
      look(f, dt) { const a = !m().seat && m().still > 0.2 ? facing() : null; if (!a || !a.work) { at = null; return false; } const t = still('look', a.work.id, dt); return t >= soaks() && has(a.work, f.what) === true; },
      sea(f, dt) { const s = m().seat, r = call('room'); if (!s || !r || r.kind !== 'garden') { at = null; return false; } return still('sea', s.id, dt) >= SAT; },
      bench(f, dt) { const s = m().seat, r = call('room'); if (!s || !r || (r.kind !== 'main' && r.kind !== 'artist')) { at = null; return false; } return still('bench', s.id, dt) >= SAT; },
      stroke(f, dt) { const s = m().petting, c = s && s.cat; if (!c || c.mine) { at = null; return false; } return still('stroke', c.id, dt) >= STROKED; },
      smell(f, dt) {
        const g = garden(), p = g && g.zone && !m().walking && m().still > 0.2 ? (g.plants || []).filter(grown).map(p => { const q = lies(p); return q ? { p, d: Math.hypot(q.x - m().x, q.z - m().z) } : null; }).filter(k => k && k.d < 1.8).sort((a, b) => a.d - b.d)[0] : null;
        if (!p) { at = null; return false; } return still('smell', '', dt) >= SMELT;
      },
      room() { const r = call('room'), was = room; if (!r || r.id === was) return false; room = r.id; return r.kind === 'artist'; },
      // Full while pouring, and no longer full after it: the water has gone somewhere, and only my own plants take it.
      water() { const g = garden(); if (!g) return false; if (g.pouring) { if (g.paint.full) pour = true; return false; } const had = pour; pour = false; return had && !g.paint.full; },
      walkcat() { const n = walks(); if (n == null) return false; if (mine.walks == null) { mine.walks = n; write(FROM, mine); } return n > mine.walks; },
      game() { return games() > mine.games; },
    };
    return {
      can, ready, get words() { return words.slice(); },
      on(what, detail) {
        const f = follow(); if (!f || told || f.key !== what) return; if (what !== 'look') { done(); return; }
        const id = detail && detail.work, a = (world.arts || []).find(k => k.work && String(k.work.id) === String(id)); if (a && has(a.work, f.what) === true) done();
      },
      update(dt) {
        if (!on() || call('moving')) return; if (!woken) wake(); listen -= dt;
        if (listen <= 0) { listen = 1; if (!reading && !D().favour) { const p = m(); for (const o of world.folk || []) if (Math.hypot(o.x - p.x, o.z - p.z) < NEAR && D().may(o.key)) { ready(); break; } } }
        const f = follow(); if (!f || told || !TEST[f.key]) return;
        // What is kept in the browser is looked up once a second only.
        if (f.key === 'game' || f.key === 'walkcat') { clock -= dt; if (clock > 0) return; clock = 1; }
        try { if (TEST[f.key](f, dt)) done(); } catch (e) { console.error('favour error:', f.key, e); told = true; }
      },
      get state() { return { now, told, at, spent, words, mine }; },
    };
  }
})(window.Hall = window.Hall || {});
