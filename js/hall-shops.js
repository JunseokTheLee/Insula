// Hall.shops — going to the two shops (2026-12-31): stepping up to one, the button there, the bell, and
// the way to them from anywhere. What the shops are and who makes what: js/hall-shops-plan.js ("A"). Needs i18n,
// hall-core.js, hall-shops-plan.js, hall-garden-plan.js, hall-viewer.js (Hall.ui). Styles: css/hall-shops.css, top part.
// The little houses themselves stand in the garden and in the village like all that is built there (js/hall-garden-land.js, land.stalls); what is
// bought and sold is on the screens of js/hall-shops-goods.js and js/hall-shops-furniture.js. Used by js/hall.js.
//
// Hall.shops.on(settings) -> bool        they stand there
// Hall.shops.create(h) -> shops          h: as js/hall-cat-plan.js has it, THE SCREENS, and also
//                                        toShop({ x, z, yaw }, id)  into that room, to that very spot; false: not now
//                                        finish()               whatever lies over the hall is closed, and arranging ends, saved
//                                        pass()                 the tutorial's "shall we?" steps aside: I am after something else
//                                        putUp('den' | 'yard', true)  there, as from the card of what has been given to me
//   enter(room) · leave() · update(dt, now)
//   tap(kind)       that shop has been pressed: I walk up to it, then its screen opens
//   wants()         I stand before one: a place among the buttons is kept for it
//   offer(left) -> 0 | 1      "들어가기" among the buttons below, while I stand there
//   keep(above)     what these buttons are not to cover, or null
//   has(kind)       that one stands where I am
//   resume(kind)    signed in and back, when I was about to buy or sell something there
//   busy            the bell swings: pictures at full pace
//   isOpen, close() the screens' own
// Hall.shops.go(kind, zone) from anywhere: before that shop and into it. Of several the one where I am, else that in the village I live in, else the first; zone: that very one. An atelier or a yard that is being arranged is saved first. While paint
//                           is being poured it waits for that. Does nothing before create, or if I walk off, or go elsewhere meanwhile
// Hall.shops.home(where)    'atelier' | 'yard': there, and arranging begins
"use strict";
(function (H) {
  const P = H.shopsPlan, G = H.gardenPlan, on = s => !!(P && G && G.stalls && P.on(s) && G.stalls(1).length);
  const shops = H.shops = { on, create, go() {}, home() {} };

  const AT = [0.68, 0.95];                         // m from its ground: I stand before it; and as long as the button is there
  const NEAR = 2.3, AWAY = 4.2;                    // m from where one stands: the bell rings; so far off again before it rings once more
  const FAR = 9;                                   // m: from further off than that one does not walk there from the menu; but only the last few steps
  const RINGS = 1.6;                               // s until the bell is still
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function create(h) {
    const { world, actors, sound, settings } = h, me = actors.me, U = H.ui, MAKER = { goods: 'shopGoods', furniture: 'shopFurniture' }, screens = {};
    let room = null, turn = 0, rung = 0, near = null, button = null, shown = null, errand = 0;

    // ==================== the screens ====================
    const screen = kind => { const M = H[MAKER[kind]]; if (!screens[kind] && M && M.create) try { screens[kind] = M.create({ ...h, ask: (what, more) => h.ask(what, what === 'shop' ? { plot: kind, ...more } : more) }); } catch (e) { console.error('hall shop screen error:', e); } return screens[kind] || null; };
    const up = () => P.KINDS.map(k => screens[k]).find(s => s && s.isOpen) || null;
    // (Whoever has signed in for something here comes back to this very shop: `plot`, js/hall.js, ask.)
    // Its own place, as the land has it: { kind, place, away, model }, or null.
    const stall = kind => { const l = world.photo && world.photo.plan && world.photo.plan.land; return (l && l.stalls && l.stalls.find(o => o.kind === kind)) || null; };

    // ==================== where I am ====================
    const from = q => Math.hypot(q.stand.x - me.x, q.stand.z - me.z);
    // How far I am from its ground; behind it one cannot reach the counter.
    function away(q) { const x = me.x - q.x, z = me.z - q.z, u = q.c * x - q.s * z, d = q.s * x + q.c * z; return d < q.d / 2 - 0.1 ? Infinity : Math.hypot(Math.max(0, Math.abs(u) - q.w / 2), Math.max(0, d - q.d / 2)); }
    const places = () => (room ? G.stalls(G.zoneOf(room.id)) : []), here = kind => places().find(q => q.kind === kind) || null, before = () => places().find(q => away(q) < AT[shown === q.kind ? 1 : 0]) || null;

    // (Only ever because I have pressed something. The tutorial may have come to its question on my way here.)
    function open(kind) { const s = screen(kind); h.pass(); if (!s || !room || h.moving() || h.anyOpen() || !h.quiet()) return; s.open(); }
    function tap(kind) {
      const q = here(kind); if (!q) return false; h.pass(); if (!me.walking && !me.seat && away(q) < AT[0]) { open(kind); return true; }
      // (Once there it is seen beside my doll.)
      const mark = turn; h.walk({ x: q.stand.x, z: q.stand.z, yaw: q.stand.yaw }, () => { if (mark !== turn) return; world.turnTo(q.stand.yaw - Math.sign(q.x) * 0.5); open(kind); }); return true;
    }

    // ==================== the button ====================
    button = U.button({ cls: 'h-btn coral', icon: 'shop', text: tr('shopsEnter') }, h.sure(() => { const q = before(); if (q) open(q.kind); })); button.id = 'hallShop'; button.dataset.slot = 'shop'; button.hidden = true; h.row.append(button);
    const wants = () => { const q = !me.seat && before(); return !!q && !!screen(q.kind); };
    function offer(left) {
      const q = left > 0 && !me.seat ? before() : null, yes = !!q && !!screen(q.kind);
      if (yes && shown !== q.kind) { button.classList.toggle('coral', q.kind === 'goods'); button.classList.toggle('mint', q.kind !== 'goods'); button.querySelector('.hi').className = `hi hi-${q.kind === 'goods' ? 'shop' : 'shop-mint'}`; button.setAttribute('aria-label', tr('shopsEnterLabel', { name: P.say(q.name) })); }
      shown = yes ? q.kind : null; h.hide(button, !yes); return yes ? 1 : 0;
    }
    // (the middle of its counter)
    function keep(above) { const q = shown && !button.hidden && here(shown); if (!q) return null; const c = q.at(0, q.d / 2 - 0.2); return { x: c.x, y: 0.55, z: c.z, top: above }; }

    // ==================== every picture ====================
    function update(dt) {
      if (!room) return; rung = Math.max(0, rung - dt); const s = up(); if (me.still > 0.6 && !me.seat && !h.anyOpen() && before()) h.pass();
      for (const q of places()) {
        const o = stall(q.kind), d = from(q); if (!o) continue; o.told.open = !!s && s === screens[q.kind];
        if (near === q.kind) { if (d > AWAY) near = null; continue; }
        if (d < NEAR && !h.moving()) { near = q.kind; rung = RINGS; if (o.model && o.model.ring) o.model.ring(); sound.play('shopBell'); }
      }
    }
    function enter(next) { leave(); if (next && next.kind === 'garden' && G.stalls(G.zoneOf(next.id)).length) room = next; }
    function leave() { turn++; room = null; near = null; shown = null; rung = 0; h.hide(button, true); close(); }
    function close() { for (const k of P.KINDS) if (screens[k] && screens[k].isOpen) screens[k].close(); }

    // ==================== from anywhere ====================
    // Until everything has come to rest; false after `most` ms.
    async function still(most) { const end = performance.now() + most; while (h.moving() || h.anyOpen() || h.arranging() || h.garden().pouring) { if (performance.now() > end) return false; await wait(60); } return true; }
    // The zone in which I get to that shop, or 0: js/hall-shops-plan.js, THE PLACE.
    function zoneFor(kind, zone) {
      const sold = n => !!n && G.stalls(n).some(q => q.kind === kind), home = h.village && h.village().home ? h.village().home() : null;
      return [zone, room && G.zoneOf(room.id), home && G.zoneOf(home), 1, 101].find(sold) || 0;
    }
    async function go(kind, zone = 0) {
      const mine = ++errand; h.finish(); if (!await still(9000) || mine !== errand) return;
      const n = zoneFor(kind, zone), q = n && G.stalls(n).find(o => o.kind === kind); if (!q) return;
      if (!room || G.zoneOf(room.id) !== n || from(q) > FAR) {
        // Not all the way from the door: I am put down not far from it, and walk the last steps.
        const { x, z } = q.from; if (h.toShop({ x, z, yaw: H.util.heading(x, z, q.x, q.z), wide: true }, G.roomId(n)) === false) return; await wait(80);
        if (!await still(15000) || mine !== errand || !room) return; await wait(H.ui.still() ? 60 : 420); if (mine !== errand || !room || !await still(2000)) return;
      }
      tap(kind);
    }
    async function home(where) { const mine = ++errand; h.finish(); if (!await still(9000) || mine !== errand) return; h.putUp(where === 'yard' ? 'yard' : 'den', true); }
    shops.go = (kind, zone) => { go(kind, zone).catch(e => console.error('hall shop error:', e)); }; shops.home = where => { home(where).catch(e => console.error('hall shop error:', e)); };

    return {
      enter, leave, update, tap, wants, offer, keep, close, resume: go, has: kind => !!here(kind), get isOpen() { return !!up(); }, get busy() { return rung > 0; },
      get debug() { return H.isLocal ? { screens, stall, away, open, get room() { return room; }, get near() { return near; } } : null; },
    };
  }
})(window.Hall = window.Hall || {});
