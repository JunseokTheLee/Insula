// Hall.viewer — an artwork filling the screen, with the artist's words below
// it (2026-12-24). Needs i18n, common.js, hall-core.js, hall-data.js.
// Styles: css/hall-panels.css.
//
// Hall.viewer.create({ mount, sound }) -> viewer
//   viewer.open(work, opts)   work: hall-data.js. opts:
//       flowers  { live, mine, total, can } flowers standing now, one of them mine, all there ever
//                were (a number only for the artist, null for everybody else), and whether I may
//                put one down
//       onFlower() => Promise   the flower button; resolves when the flower is placed or refused
//       onRoom()                "visit this artist's room"; missing when there is none, or we are in it.
//                               It closes the view itself.
//       onStep(d)               d = -1 | 1: the previous / next work of the room
//   viewer.setFlowers(flowers)  the numbers changed while it is open
//   viewer.close() · viewer.isOpen · viewer.onClose = () => {}   called however it was closed
//   viewer.covers               true while the hall behind cannot be seen at all: it is not drawn then
// The picture shows at once from what is already loaded (the thumbnail), then
// sharpens: work.display, and work.image only when zoomed in further than that.
//
// THIS IS THE SKELETON'S STAND-IN: a picture, a title and the words.
"use strict";
(function (H) {
  H.viewer = { create };

  function create({ mount }) {
    let el = null;
    const viewer = {
      onClose: null, covers: false, get isOpen() { return !!el; }, setFlowers() {},
      async open(work, opts = {}) {
        viewer.close(true);
        el = document.createElement('div'); el.className = 'hallv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', work.title);
        el.innerHTML = `<button type="button" class="hallv-x" aria-label="${escapeHtml(tr('hallClose'))}">✕</button><img class="hallv-pic" alt="${escapeHtml(work.title)}" src="${escapeHtml(work.thumb)}"><div class="hallv-words"><h2>${escapeHtml(work.title)}</h2><p>${escapeHtml(work.artistName)}</p><div class="hallv-text"></div></div>`;
        el.querySelector('.hallv-x').onclick = () => viewer.close(); mount.append(el);
        const mine = el; mine.querySelector('.hallv-pic').src = work.display || work.image;
        const [story, artist] = await Promise.all([H.data.loadStory(work.id), H.data.loadArtist(work.artistId)]);
        if (el !== mine) return;
        for (const t of [story && story.story, story && story.process, artist && artist.bio]) if (t) { const p = document.createElement('p'); p.textContent = t; mine.querySelector('.hallv-text').append(p); }
      },
      close(quiet) { if (!el) return; el.remove(); el = null; if (!quiet && viewer.onClose) viewer.onClose(); },
    };
    return viewer;
  }
})(window.Hall);
