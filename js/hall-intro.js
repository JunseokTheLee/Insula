// Hall.intro — the words on the wall of an artist's room that say whose room
// it is: the name and what the artist wrote about themselves, quietly, the
// way a gallery letters its first wall (2026-12-24).
// Needs hall-core.js, hall-data.js, common.js (tr).
//
// await Hall.intro.build({ THREE, artist, works, maxW, maxH }) -> { group, w, h, dispose() } or null
//   artist  { id, name, avatar } (room.artist); the words themselves come from
//           Hall.data.loadArtist(id)
//   works   how many artworks hang in this room
//   group   origin in the MIDDLE of the whole block, flat in the plane z = 0,
//           read from the +z side; place it a few millimetres off the wall
//   w, h    its real size in metres, at most maxW and maxH: for centring it and
//           for keeping other things clear of it
// Never rejects. Nothing written: only the name and the number of works.
//
// THIS IS THE SKELETON'S STAND-IN: the name alone. The real lettering
// (weavo_sub9) replaces it.
"use strict";
(function (H) {
  H.intro = { build };

  async function build({ THREE, artist, maxW = 2.4 }) {
    if (!artist) return null;
    const c = H.util.canvas(1024, 256), g = c.getContext('2d');
    g.fillStyle = '#5a3f30'; g.font = "700 110px 'Pretendard','Noto Sans KR',sans-serif"; g.textBaseline = 'middle';
    g.fillText(artist.name || '', 8, 128, 1008);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const w = Math.min(maxW, 2.4), h = w / 4, group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
    return { group, w, h, dispose: () => H.dispose(group) };
  }
})(window.Hall);
