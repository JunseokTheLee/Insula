// /{lang}/game — the mini games (2026-12-24): one tile per game, and the game
// itself over the page (js/mini-core.js). Loaded last.
//
// Addresses: ?g=<match | brick | land | bubble | swap> starts that game at
// once, ?artwork=<id> (the button beside an artwork) plays the first round
// with that one. Both leave the address as soon as they have been read, so
// that Back and a reload lead to the tiles.
"use strict";
(function () {
  const $ = id => document.getElementById(id), tiles = $('gameTiles'); if (!tiles || !window.Mini) return;
  const params = new URLSearchParams(location.search); let artwork = params.get('artwork'), playing = null;
  const back = screenHistory(() => { if (playing) { const p = playing; playing = null; p.close(); } });
  // After signing in from a finished game: here again, not on the home page.
  window.signInReturn = () => ({ to: location.pathname });

  function play(key) {
    const first = artwork; artwork = null; $('gameWith').hidden = true; back.enter(['g', 'artwork']);
    const mine = Mini.open({ game: key, artwork: first, onClose() { if (playing === mine) { playing = null; back.leave(); } draw(); } }); playing = mine;
  }
  let settings = {};
  function draw() {
    const keys = Mini.KEYS.filter(k => Mini.on(settings, k)); $('gameOff').hidden = keys.length > 0;
    tiles.replaceChildren(...keys.map(k => {
      const li = document.createElement('li'), b = document.createElement('button'), n = Mini.stars(k), put = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; b.append(e); return e; };
      b.type = 'button'; b.className = 'game-tile ' + Mini.face(k); b.dataset.game = k; put('span', 'hi ' + Mini.icon(k)).setAttribute('aria-hidden', 'true'); put('b', '', Mini.name(k)); put('span', 'how', Mini.how(k));
      // What it gives, and the stars won so far.
      const gift = Mini.gives(settings, k), tags = gift || n ? put('span', 'tags') : null;
      const tag = (cls, icon, text) => { const e = document.createElement('span'); e.className = cls; e.innerHTML = `<span class="hi hi-${icon}" aria-hidden="true"></span>`; e.append(text); tags.append(e); };
      if (gift) tag('got gift-' + gift, gift === 'plain' ? 'hat' : 'gift', tr('miniGives' + gift[0].toUpperCase() + gift.slice(1)));
      if (gift && Mini.fruits && Mini.fruits(settings)) tag('got gift-fruit', 'fruit', tr('miniGivesFruit'));
      if (n) tag('got', 'sparkle', tr('miniStars', { n }));
      b.onclick = () => play(k); li.append(b); return li;
    }));
  }
  async function showArtwork() {
    const { data } = await sb.from('mosaic_submissions').select('id,art_title,author_id,author_name,thumb_url,image_url').eq('id', artwork).maybeSingle(); if (!data || !artwork || playing) return;
    $('gameWithImg').src = cdnUrl(data.thumb_url || data.image_url); $('gameWithTitle').textContent = data.art_title || tr('miniUntitled'); $('gameWith').hidden = false; $('gameWithDrop').onclick = () => { artwork = null; $('gameWith').hidden = true; };
  }
  // The gifts that were kept for a guest: signed up now, they are theirs (js/guest.js).
  async function handOver() {
    const got = [].concat((window.Guest && await Guest.collect()) || []).map(i => i.key).filter(k => window.hallItem && hallItem(k)); if (!got.length || document.querySelector('.game-kept')) return;      // (asked twice at once: told once)
    const box = document.createElement('div'); box.className = 'item-reward game-kept'; itemRewardLettering(); itemRewardKept(box, got, true); tiles.before(box);
  }
  document.addEventListener('weavo:authchange', handOver); document.addEventListener('weavo:profilesaved', handOver); Promise.resolve(window.authReady).then(handOver, () => {});
  if (!/^\d+$/.test(artwork || '')) artwork = null;
  draw();
  getSiteSettings().then(s => {
    settings = s; draw(); const key = params.get('g'); if (Mini.KEYS.includes(key) && Mini.on(s, key)) play(key); else if (artwork && Mini.on(s)) showArtwork();
  });
})();
