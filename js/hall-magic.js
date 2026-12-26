// Hall.magic — words for what a snack does (js/hall-treats.js), and the small
// sticker that shows how much of it is left (2026-12-26). Needs hall-core.js,
// hall-treats.js, hall-panels.js (Hall.ui), css/hall-magic.css and js/i18n.
//
//   Hall.magic.tags(key) -> [string, …]    two or three words on each of the things it does, for a tile in my bag: ['Flower path', 'paint ×2']
//   Hall.magic.line(key, seconds, pair) -> string      the whole of it, in one line
//   const magic = Hall.magic.create({ stage, actors, sound, say })
//   magic.began(key, pair)                 I have just eaten that up: says so
//   magic.update(on)                       every frame; on: nothing lies over the hall
//
// The sticker is the snack in a ring that slowly gets shorter. No numbers, and
// nothing blinks when it comes to its end: it is there to be enjoyed, not to be
// used up in time. A press says once more what the snack does.
//
// What a snack helps with (its power) is only promised once Hall.treats.helps
// says that it really does: the database has to know about it.
"use strict";
(function (H) {
  const R = 25, ROUND = 2 * Math.PI * R;      // of the ring, in its 60 x 60 picture
  H.magic = { create, tags, line };

  const powerOf = what => (what && what.power && H.treats.helps(what.power) ? what.power : null);
  function tags(key) {
    const what = H.treats.of(key), power = powerOf(what); return what ? [tr('hallLookTag_' + what.look), ...(power ? [tr('hallPowerTag_' + power)] : [])] : [];
  }
  function does(key) { const what = H.treats.of(key), power = powerOf(what); return what ? tr('hallLook_' + what.look) + (power ? ' · ' + tr('hallPower_' + power) : '') : ''; }
  function line(key, seconds, pair = false) {
    const what = does(key), n = Math.round(seconds / 60);
    return what && (pair ? tr('hallMagicPair') + ' ' : '') + tr(n < 1 ? 'hallMagicSoon' : n === 1 ? 'hallMagicOne' : 'hallMagic', { n, what });
  }

  function create({ stage, actors, sound, say }) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'hall-magic'; el.disabled = true; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="${R}"/><circle cx="30" cy="30" r="${R}" transform="rotate(-90 30 30)" stroke-dasharray="${ROUND}"/></svg><span class="hallu-item"></span><span class="hi hi-heart" aria-hidden="true"></span>`;
    stage.append(el); const ring = el.querySelectorAll('circle')[1], heart = el.lastElementChild; let shown = '', left = -1, up = false;
    el.onclick = () => { const m = actors.magic(); if (!m) return; sound.play('pop'); say(tr('hallMagicNow', { what: does(m.key) }), 6); };
    function update(on) {
      const m = actors.magic(), want = !!m && on;
      if (m) {
        const face = m.key + (m.pair ? '+' : '');
        if (face !== shown) { shown = face; left = -1; el.children[1].replaceWith(H.ui.item(m.key, 42)); H.ui.sheet(el); heart.hidden = !m.pair; el.setAttribute('aria-label', tr('hallMagicLabel', { item: window.hallItemName(m.key), what: tags(m.key).join(', ') })); }
        // (a hundred steps for the whole of it: the picture is drawn anew every few seconds, not in every frame)
        const now = Math.ceil(m.left / m.all * 100); if (now !== left) { left = now; ring.style.strokeDashoffset = String(ROUND * (1 - now / 100)); }
      }
      if (want !== up) { up = want; if (!up && el.contains(document.activeElement)) document.getElementById('hallTitle').focus({ preventScroll: true }); el.classList.toggle('on', up); el.disabled = !up; el.setAttribute('aria-hidden', String(!up)); }
    }
    return { began: (key, pair) => { const m = actors.magic(); const what = line(key, m ? m.all : 0, pair); say(pair ? what : tr('hallMagicAte', { what }), 7); }, update };
  }
})(window.Hall);
