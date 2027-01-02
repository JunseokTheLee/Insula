// Hall.commonsLife — presents to the village, the visitor's side (2026-12-27): the rings on the free places, the button that
// comes up beside one, choosing what to put there, and the card of what stands there. The agreement: js/hall-commons-plan.js.
// Needs i18n, common.js, auth.js, hall-core.js, hall-viewer.js (Hall.ui), hall-atelier-catalog.js, hall-village-plan.js,
// hall-commons-plan.js and -data.js, hall-yard-data.js, hall-atelier-data.js, hall-atelier-shop.js (the sheet of things).
// Styles: the card is that of the letters (css/hall-atelier-letters.css), the rest css/hall-yard.css.
//
// Hall.commonsLife.create(h, village) -> commons       made and led by js/hall-village.js; h: what that has been given, village:
//      { here(), mine(), lots(), read(), tell() }      the village I am in (0: none), where I live, its lots, reads it anew, tells whoever is here
//   commons.on
//   commons.show(gifts, room)    what stands in that village: put up in the world. gifts undefined: as before
//   commons.leave()
//   commons.wants() -> bool      I live here and stand beside a free place, or beside what I have put up: a place in the row is kept for the button
//   commons.offer(rest) -> bool · commons.hint() -> text | null · commons.tap(hit) -> bool · commons.update(dt)
//   commons.isOpen · commons.close()       the card
//
// NOBODY IS ASKED ANYTHING ON COMING IN, and only those who can put something up see that a place is free: who lives here.
// For everybody else it is grass. One may put up as many things as there are places (2026-12-29, the owner's decision; it was
// two before). A database that does not know that yet, 0131, still refuses the third, and then it is said how many there are.
//
// TRIED OUT. While things are sold at the shop only (js/hall-shops-plan.js, 5) one that is not mine can be looked at in its place all the
// same, and be bought and given right there. Only I see it until then, nobody is told and nothing is sent; when I walk away from it, it goes into the basket.
"use strict";
(function (H) {
  H.commonsLife = { create };
  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const NEAR = { small: 1.05, large: 1.5 };          // metres from a place at which it can be used
  const CARD = 2.4;                 // metres from a thing at which its card opens at once; from further away one walks up to it

  function create(h, village) {
    const { make, icon, button, dialog, endDialog, still } = H.ui, { THREE, world, actors, sound, settings, say } = h;
    const C = H.commons, D = H.commonsData, named = window.atelierItemName, itemOf = window.atelierItem;
    const on = () => !!C && !!D && !!world.setCommons && D.has(settings);
    let gifts = null, room = null, turn = 0, busy = false, near = 0, marks = null, time = 0, shopping = false, trial = null;      // near: the place the button is for; trial: { n, key } what only I see there, tried out
    const lives = () => { const m = village.mine(); return !!m && m.village === village.here(); };
    const mayGive = () => on() && !!gifts && lives() && !!me.id && h.member();
    const at = n => (gifts || []).find(g => g.spot === n), free = () => (mayGive() ? C.SPOTS.filter(q => !at(q.n)) : []), T = H.tryOuts, tries = () => !!T && T.on(settings);

    // ---------- what stands there ----------
    function show(list, to) {
      if (!on()) { if (gifts) { gifts = null; ring(); } return; }
      if (list !== undefined) { gifts = C.clean(list); room = to; } if (!gifts) return;
      if (trial) { const g = at(trial.n); if (g && !g.mine) endTrial(true, false); }              // (a neighbour has put something there meanwhile)
      const m = actors.me, seen = trial ? C.clean([...gifts.filter(g => g.spot !== trial.n), { spot: trial.n, key: trial.key, lot: (village.mine() || {}).lot, mine: true }]) : gifts, aside = world.setCommons(seen, room.id); if (aside && village.here() === room.village && !m.seat) actors.place(aside.x, aside.z, m.yaw);
      ring(); if (T) { const q = trial && C.spot(trial.n), i = trial && itemOf(trial.key); T.show({ THREE, world }, q ? [{ x: q.x, y: i.h || 0.6, z: q.z }] : null, 'commons'); }
    }
    // It is over: into the basket, or simply gone.
    function endTrial(kept, again = true) { if (!trial) return; const t = trial; trial = null; if (T && !again) T.show(null, null, 'commons'); if (again && gifts) show(); if (kept) T.keep(new Map([[t.key, 1]]), say); }
    function tryIt(n, key) { if (!tries() || !C.fits(key, n) || busy) return; trial = { n, key }; show(); sound.play('sit', 0.8); say(tr('furnTryingHere'), 6); }
    function leave() {
      endTrial(true, false); turn++; gifts = room = null; busy = false; near = 0; h.hide(go, true); if (shown) close(); if (shopping) { shopping = false; h.closeShop(); }
      if (marks) { marks.removeFromParent(); marks.geometry.dispose(); marks.material.map.dispose(); marks.material.dispose(); marks.dispose(); marks = null; }
    }

    // ---- the rings on free places ---- stitches with a little cross in the middle: a shape, not only a colour. One draw call.
    function ring() {
      const list = village.here() ? free().filter(q => !trial || q.n !== trial.n) : []; if (!marks && !list.length) return;
      if (!marks) {
        const n = 256, m = n / 2, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; g.lineCap = 'round';
        const glow = g.createRadialGradient(m, m, 0, m, m, 112); glow.addColorStop(0, 'rgba(255,246,214,.62)'); glow.addColorStop(1, 'rgba(255,246,214,.12)'); g.fillStyle = glow; g.beginPath(); g.arc(m, m, 112, 0, 7); g.fill();
        for (const [w, color] of [[17, 'rgba(140,98,58,.45)'], [11, '#fffbe6']]) {
          g.strokeStyle = color; g.lineWidth = w; g.setLineDash([22, 25]); g.beginPath(); g.arc(m, m, 112, 0, 7); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.moveTo(m - 24, m); g.lineTo(m + 24, m); g.moveTo(m, m - 24); g.lineTo(m, m + 24); g.stroke();
        }
        const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
        marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), C.SPOTS.length); marks.frustumCulled = false; marks.renderOrder = 2; world.scene.add(marks);
      }
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      list.forEach((q, i) => { const big = q.size === 'large'; marks.setMatrixAt(i, M.compose(P.set(q.x, 0.03, q.z), Q.setFromAxisAngle(up, q.yaw), S.set(big ? 1.9 : 0.95, 1, big ? 1.5 : 0.95))); });
      marks.count = list.length; marks.visible = list.length > 0; marks.instanceMatrix.needsUpdate = true;
    }
    function update(dt) { if (trial && !shown && !shopping && !busy && !h.anyOpen()) { const q = C.spot(trial.n), m = actors.me; if (Math.hypot(q.x - m.x, q.z - m.z) > NEAR[q.size] + 1.7) endTrial(true); } if (!marks || !marks.visible) return; time += dt; marks.material.opacity = h.reduced ? 0.8 : 0.72 + 0.2 * Math.sin(time * 2.1); }

    // ---------- the button ----------
    function beside() {
      const m = actors.me; let best = 0, least = Infinity;
      if (!mayGive()) return 0;
      for (const q of C.SPOTS) {
        const g = at(q.n); if (g && !g.mine) continue;
        const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < NEAR[q.size] + (g ? 0.4 : 0) + (near === q.n ? 0.3 : 0) && d < least) { least = d; best = q.n; }
      }
      return best;
    }
    // (The watering can is no reason: it is put down when the button is pressed. A plant in my arms is.)
    const ready = () => !!village.here() && !busy && !actors.me.seat && !h.held() && !h.garden().carrying;
    const press = () => { if (!near) return; if (trial && trial.n === near) { open({ spot: near, key: trial.key, mine: true, tried: true }); return; } const g = at(near); if (g) open(g); else choose(near); };
    const go = button({ cls: 'h-btn', icon: 'gift', text: tr('commonsGive') }, h.sure(press)); go.id = 'hallGiveVillage'; go.dataset.slot = 'gift'; go.hidden = true; if (on() && h.row) h.row.prepend(go);
    const wants = () => ready() && !!beside();
    function offer(rest) {
      near = rest && ready() ? beside() : 0; h.hide(go, !near); if (!near) return false;
      const text = tr(trial && trial.n === near ? 'furnTryHere' : at(near) ? 'commonsEdit' : 'commonsGive'); if (go.lastElementChild.textContent !== text) go.lastElementChild.textContent = text;
      return true;
    }

    // ---------- choosing, putting up, exchanging ----------
    const quiet = () => !h.anyOpen() && h.ready();
    // key: this one and no other, which is being tried out there.
    async function choose(n, key = null) {
      if (busy || !quiet()) return; if (h.garden().holding && h.garden().putDown) h.garden().putDown(); busy = true; const it = turn, by = me.id, slow = setTimeout(() => say(tr('commonsWait'), 5), 400); let y = null, a = null;
      try { [y, a] = await Promise.all([H.yardData.mine(true), H.atelierData.mine()]); } catch (e) { console.error('hall commons error:', e); } finally { clearTimeout(slow); if (it === turn) busy = false; }
      if (it !== turn || by !== me.id || !quiet()) return; if (!y || !y.ok || !a || !a.ok) { say(tr('commonsFailed'), 5); return; }
      // What can be put here is whatever stands nowhere else; what is to be exchanged comes free with it.
      const used = D.counts(), old = at(n), add = (key, k = 1) => used.set(key, (used.get(key) || 0) + k); for (const t of [...((a.state && a.state.things) || []), ...y.yard.things]) add(t.key); if (old && old.mine) add(old.key, -1);
      if (h.fruits && a.fruits != null) h.fruits(a.fruits);
      shopping = H.atelierShop.store({
        owned: new Map(a.owned || []), used, fruits: a.fruits, key, may: key => C.fits(key, n) && !(old && old.key === key), title: tr('commonsStore'), put: tr('commonsPut'), allUp: tr('commonsAllUp'),
        onOwned: (next, k) => { if (k != null && h.fruits) h.fruits(k); }, onClose: () => { shopping = false; }, onPick: key => { endTrial(false); put(n, key); },
        mayTry: key => tries() && !(trial && trial.n === n && trial.key === key) && C.fits(key, n) && (new Map(a.owned || []).get(key) || 0) < H.atelierPlan.SAME, onTry: key => tryIt(n, key),
      });
      if (!shopping) say(tr('commonsFailed'), 5);
    }
    async function put(n, key) {
      const old = at(n); if (busy || (old && old.key === key)) return;
      if (await change(() => D.give(room.village, n, key), n)) { if (H.tipsData) H.tipsData.did('commons'); sound.play('gift', 0.8); say(tr('commonsThanks'), 6); if (!actors.me.walking && !actors.me.seat) actors.gesture(null, 'cheer'); }
    }
    async function takeBack(n) { const old = at(n); if (busy || !old) return; if (await change(() => D.back(room.village, n), n)) { sound.play('pop'); say(tr('commonsTaken', { thing: named(old.key) }), 6); } }
    // Taken back and given away for half its price, in one go. Refused after that, it lies among my things.
    async function sell(g) {
      if (tries()) { if (!busy && quiet() && H.atelierShop) shopping = H.atelierShop.store({ sell: true, owned: new Map(), used: null, fruits: H.fruits ? H.fruits.have : null, onClose: () => { shopping = false; }, onPick: () => {} }); return; }         // (it says where that is done)
      if (busy || !quiet() || !H.atelierShop) return; busy = true; const it = turn, by = me.id, n = g.spot, slow = setTimeout(() => say(tr('commonsWait'), 5), 400); let a = null;
      try { a = await H.atelierData.mine(); } catch (e) { console.error('hall commons error:', e); } finally { clearTimeout(slow); if (it === turn) busy = false; }
      if (it !== turn || by !== me.id || !quiet()) return; const still1 = () => { const o = at(n); return !!o && o.mine && o.key === g.key; };
      if (a && a.ok && H.atelierData.sellable && !H.atelierData.sellable(g.key, new Map(a.owned || []).get(g.key))) { say(tr('giftFurnitureNoTrade'), 6); return; }
      shopping = !!a && a.ok && still1() && H.atelierShop.store({
        sell: true, part: g.key, owned: new Map(a.owned || []), fruits: a.fruits, used: k => D.counts().get(k) || 0, standing: tr('commonsSellPlaced'),
        placed: k => Number(k === g.key && still1()), take: k => (k === g.key ? () => {} : null), save: async () => !still1() || change(() => D.back(room.village, n), n),
        onOwned: (next, k) => { if (k != null && h.fruits) h.fruits(k); }, onClose: () => { shopping = false; }, onPick: () => {},
      });
      if (!shopping) say(tr('commonsFailed'), 5);
    }
    // → whether it has been done, and I am still here to be told
    async function change(send, n) {
      busy = true; const it = turn, by = me.id, slow = setTimeout(() => say(tr('commonsSending'), 5), 500), had = JSON.stringify(gifts); let r = null;
      try { r = await send(); } catch (e) { console.error('hall commons error:', e); } finally { clearTimeout(slow); if (it === turn) busy = false; }
      if (it !== turn || by !== me.id) return false; if (r && r.gifts) show(r.gifts, room); if (r && r.ok) { if (JSON.stringify(gifts) !== had) village.tell(); return true; }
      const why = (r && r.reason) || 'error'; say(tr({ taken: 'commonsGone', many: 'commonsMany', missing: 'commonsMissing' }[why] || 'commonsFailed', { n: (gifts || []).filter(g => g.mine).length }), 6); if (!r || !r.gifts) village.read(); return false;
    }

    // ---------- the card of what stands there ----------
    let shown = 0, el = null, title = null, body = null, fade = 0;
    // By name only whom the houses name as well: a door that is shut says no more here than there.
    function whose(g) {
      const thing = named(g.key), l = g.lot && (village.lots() || []).find(k => k.lot === g.lot), name = l && l.state === 'open' && l.person ? l.person.name : ''; if (g.mine) return tr('commonsMine', { thing });
      return name ? tr('commonsOf', { name, thing }) : tr('commonsNeighbour', { thing });
    }
    function open(g) {
      if (shown || h.anyOpen() || !h.ready()) return;
      if (!el) {
        el = make('section', 'hallp halllt'); const sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'); title = make('h2'); body = make('div', 'hallp-body');
        el.hidden = true; el.tabIndex = -1; el.dataset.kind = 'write'; title.id = 'hallGiftedTitle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id);
        head.append(title, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); sheet.append(head, body); el.append(sheet); h.mount.append(el);
        let pressed = false; el.addEventListener('pointerdown', e => { pressed = e.target === el; }); el.addEventListener('click', e => { if (pressed && e.target === el) close(); });
      }
      const pic = make('div', 'halllt-pic hallcm-pic'), row = make('div', 'halllt-two'), it = itemOf(g.key), spot = C.spot(g.spot), said = window.atelierItemSay && window.atelierItemSay(g.key), content = [pic]; pic.append(window.atelierItemPic(g.key, 96));
      if (said) content.push(make('p', 'h-text', said)); if (g.tried) content.push(make('p', 'h-text', tr('furnTryHereText'))); else if (g.mine) content.push(make('p', 'h-text', tr('commonsMineText')));
      const act = (cls, pic1, key, does) => row.append(button({ cls: `h-btn ${cls}`, icon: pic1, text: tr(key) }, () => { close(); setTimeout(does, 60); }));
      if (g.tried) { act('main', 'fruit', 'furnBuyGive', () => choose(g.spot, g.key)); act('', 'turn', 'furnTryOther', () => choose(g.spot)); act('soft', 'close', 'furnTryOff', () => { sound.play('pop'); endTrial(false); }); }
      else if (it && (it.seats || it.inside)) act('main', 'sit', it.inside ? 'tentIn' : 'commonsSit', () => sitOn(g));
      if (g.mine && !g.tried) { act(it && (it.seats || it.inside) ? '' : 'main', 'turn', 'commonsSwap', () => choose(g.spot)); act('soft', 'box', 'commonsBack', () => takeBack(g.spot)); if (it && it.price && H.atelierShop && !(H.atelierData.onlyGifts && H.atelierData.onlyGifts(g.key))) act('soft', 'fruit', 'atelierSell', () => sell(g)); }
      if (row.children.length) content.push(row);
      clearTimeout(fade); title.textContent = g.tried ? tr('furnTryingTitle', { thing: named(g.key) }) : whose(g); body.replaceChildren(...content); shown = g.spot; el.hidden = false; body.scrollTop = 0; void el.offsetWidth; el.classList.add('on'); h.cover(); dialog(el, { onEscape: close }); sound.play('pop', 0.7); if (!actors.me.seat) actors.me.face = H.util.heading(actors.me.x, actors.me.z, spot.x, spot.z);
    }
    function close() { if (!shown) return; shown = 0; el.classList.remove('on'); endDialog(el); fade = setTimeout(() => { el.hidden = true; body.textContent = ''; }, still() ? 0 : FADE); h.uncover(); }
    function sitOn(g) { const q = C.spot(g.spot), s = actors.freeSeat(q.x, q.z, 1.1); if (s && s.id.startsWith(`g${g.spot}-`)) { if (!actors.opens(s)) say(tr('tentShut'), 4); else if (s.lie && s.lie.den) actors.enter(s, h.walk); else h.toSeat(s); } else say(tr((window.atelierItem(g.key) || {}).inside ? 'tentTaken' : 'yardSeatTaken'), 4); }
    function tap(hit) {
      if (hit.kind !== 'given') return false; if (!village.here() || h.held() || busy) return true;
      const q = C.spot(hit.spot), m = actors.me, it = turn, card = () => { if (it === turn && trial && trial.n === hit.spot) { open({ spot: trial.n, key: trial.key, mine: true, tried: true }); return; } const g = it === turn && at(hit.spot); if (g && g.key === hit.key) open(g); };
      if (Math.hypot(q.x - m.x, q.z - m.z) < CARD) { card(); return true; }
      const to = world.settle(q.x + (m.x - q.x) * 0.05, q.z + (m.z - q.z) * 0.05, H.BODY_R); h.walk({ x: to.x, z: to.z, yaw: H.util.heading(to.x, to.z, q.x, q.z) }, card); return true;
    }
    return { show, leave, update, wants, offer, tap, close, hint: () => (!near ? null : trial && trial.n === near ? tr('furnTryingHere') : at(near) ? tr('commonsMine', { thing: named(at(near).key) }) : tr('commonsHint')), get on() { return on(); }, get isOpen() { return !!shown; }, get gifts() { return gifts; }, choose };
  }
})(window.Hall);
