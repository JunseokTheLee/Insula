// Hall.atelierPhoto — polaroids of one's doll (2026-12-25): the camera, and in
// ateliers the pictures on the board beside the door with their album. Since
// 2026-12-27 the camera is there in every room of the hall, in the garden and in
// the village as well (js/hall-photo-plan.js), when photos can be kept (Hall.photoData).
// Needs i18n, common.js, hall-core.js, hall-atelier-plan.js, hall-atelier-data.js,
// hall-atelier-still.js (which draws every picture), hall-viewer.js (Hall.ui);
// for my cat hall-cat-data.js; for photos anywhere hall-photo-plan.js, hall-photo-data.js
// and hall-backdrop.js; to save one as a picture save-image.js.
// Styles: css/hall-atelier-photo.css (.hallat, .hallap, .hallcam), on top of the menu's
// sheet (.hallp, css/hall-panels.css). Used by js/hall-atelier.js.
//
//   const photo = Hall.atelierPhoto.create({ THREE, stage, mount, world, actors, settings, sound, say, data, reduced,
//                     cover, uncover, look, paint, pet, cats, art, took, member, askSignIn })
//       mount: #hallPanels · cover, uncover: hall.js's own, one step back in the browser · look() what I wear ·
//       paint() → { of, colors } when my body is filled with paint, or null ·
//       pet() → { kind, wear, x, z, held } my cat, beside me at once if I have left it at home, or null · cats() → all the others there are in it, [{ kind, pose, x, y, z, yaw, wear }] · art() → { x, z } the picture I stand before, or null ·
//       took(photo) one has been put into my album (js/hall-photo-book.js) · member() signed up to the end · askSignIn() for a guest who wants a photo
//   photo.enter({ owner: { id, name }, mine, state, board })   I am in this atelier, or something in it has changed;
//                 board: land.board, userData { w, h } metres, its middle at (0, 0), the pictures at z 0, the room at +z
//   photo.enter({ room })            I am in this room, which is none
//   photo.offer(on, why)             every frame: whether the camera's button may be there at all, and why it would not open just now
//                 ('walk' | 'busy'), or null. It is one of those that are always there, beside the one for what I feel (js/hall-feel-tray.js)
//   photo.always                     that button is used: no other one is wanted
//   photo.hung(photo)                one more hangs on the wall here (Hall.photoData.hang)
//   photo.leave()                    everything is let go
//   photo.start()                    the camera, where I stand or sit now. Nothing is kept before "hang it up" is pressed
//   photo.openBoard(id)              the album, at that photo or the newest
//   photo.tap(hit)                   → true for { kind: 'board' }; hit.point, if there is one, says which photo
//   photo.update(dt)                 every frame
//   photo.isOpen · photo.close()     the camera or the album
//   photo.covers                     true: I draw the canvas myself in update(), the hall must not
//   photo.busy                       true: every frame counts
//   photo.can                        photos can be taken here at all (in ateliers site option atelierPhotos, elsewhere hallPhotos)
//   photo.count                      how many hang here, as far as I know
//
// WHAT IS SENT. Six numbers of the camera, where the doll is, how it stands,
// the flower and the paint; of my cat how it sits, and where: about 300 bytes; the same of everybody else who is on it, with their id: 200 each; outside of ateliers also what the camera
// saw (Hall.backdrop.note, 4 KB at most). Never a picture. What is asked
// for: data.photos(owner, all) once on entering, for the wall; and with all
// when the album is opened, if that first list said there are more (list.more).
//
// MY CAT (2026-12-27, supabase/updates/0107_cat_photos.sql, site option catPhotos) is on the picture, also when I have
// left it at home, unless "With my cat" is switched off: in my arms if I hold it, else beside me on the floor, on whichever side it
// can be seen, never in furniture or in my doll, and in my arms again where there is no such place. As the camera goes
// round it goes after it. Whose cat it is, what kind, what it wears: that the database looks up itself.
//
// THE OTHER CATS (2026-12-27, by the user's wish): those that live out of doors, those of other visitors, the one at home where I am visiting, and the
// hall's own while there are none to make friends with. They are not chosen, they happen to be there: as the camera opens they
// stay where they are and as they are, and whichever is in the picture at the click is on the photo. One that would be right before the lens, or where my
// doll or my cat stands, is left out. Of somebody's cat its kind, what it wears and how it sits, nothing else: neither its name nor whose it is.
// On photos from an atelier only once the database keeps them (site option atelierPhotoCats, supabase/updates/0112_photo_cats.sql).
//
// THE OTHERS (2026-12-27, by the user's decision; site option photoPeople, updates/0115_photo_people.sql): the members within three metres
// as the camera opens, four at most, if they may be on photos (asked once, then, and only when there is somebody). Those on seats stay there, the
// others stand still, face the camera and step aside when one hides another. All of that is here on my screen only. A press on somebody leaves them out;
// what is there of them then is a sign with a plus, which never leaves the picture. "All of us" keeps everybody in the picture, "Me" looks at me as ever;
// whoever is in the picture at the click is on the photo, either way.
//
// MOVING THE CAMERA. One finger or the left mouse button turns it, two fingers, the right button or the buttons beside the shutter move it, a pinch,
// the wheel, + and - bring it nearer. Arrow keys move, with Shift they turn. I am always in the picture (holdIn); it goes through no wall and no trunk.
//
// AFTER THE CLICK. While photos can be kept: "keep it", into my album, and in an atelier "hang it up", which keeps it first. Else, as before,
// an atelier's are only hung up. Either way it can be saved as a picture on this device; the paper for that is made while one still looks at it, for
// Safari wants an answer to a fresh press.
"use strict";
(function (H) {
  const { clamp, ease, turnTo, hash, rng } = H.util, { make, icon, button } = H.ui;
  H.atelierPhoto = { create };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const BIG = 640, FINE = 1080;     // px of a photo that is looked at; as it is saved
  const SOON = 1700, LOOKED = 500;  // ms after which the paper to be saved is made: when the photo has come out; when one in the album has been looked at
  const TURN = 0.0062, NOD = 0.0045;             // radians a pixel of dragging turns the camera
  const LOW = 0.03, HIGH = 0.98, NEAR = 1.25;    // radians above the floor; metres from the doll
  const AROUND = 12, REACH = 26;    // so many other cats at most stand there while the camera is open; metres
  const ASKEW = 0.85;               // the doll follows the camera with its face from this far round
  const EYE = 0.64, FACE = 0.80;    // metres: what the camera looks at, and from close by
  const LIFT = 0.30;                // so much higher before a picture on the wall: it is to be seen, too
  const STALE = 60000;              // ms after which the album asks again
  const PAW = 0.21, BESIDE = 1.15;  // metres round a cat that are its own; how far round from the camera it sits beside the doll: a little before it, or its tail is hidden
  const WITH = { __proto__: null, cheer: 'stand' };               // how it sits when I do this; else simply 'sit'
  const PICS = { stand: 'pose-stand', wave: 'pose-wave', cheer: 'pose-cheer', shy: 'pose-shy', sit: 'pose-sit' };
  const WHY = { __proto__: null, signin: 'atelierPhotoSignin', closed: 'atelierPhotoClosed', today: 'atelierPhotoToday', full: 'atelierPhotoFull', off: 'atelierPhotoRest', error: 'atelierPhotoFailed' };
  const KEEP = { __proto__: null, signin: 'atelierPhotoSignin', closed: 'atelierPhotoClosed', today: 'cameraToday', full: 'cameraFull', off: 'cameraOff', error: 'cameraFailed' };
  const FINAL = ['closed', 'today', 'full', 'off'];               // trying the same again makes no sense
  const WITHIN = 3, STEP = 1.1;     // metres from me to somebody who is on it, too; how much further away they may step
  const WAIT = 1500;                // ms the camera waits to hear who may be on it; whoever comes later joins then
  const HALF = Math.tan(22 * Math.PI / 180), ROOMY = 0.86;       // half of what it sees, one metre away; how much of that people may fill
  const TALL = 1.24, EAVES = 0.6, WIDTH = 0.40;  // metres: somebody with a hat on, and half of how broad they are
  const FACES = 0.74, APART = 0.62; // metres: so far to the side of another one's whole face is to be seen; nobody stands closer than that
  const TIP = 5200;                 // ms
  const PEOPLE = (H.photoPlan && H.photoPlan.PEOPLE) || 4, NONE = Object.freeze({ x: 0, y: 0, z: 0 });
  const mm = v => Math.round(v * 1000) / 1000;

  function create({ THREE, stage, mount = stage, world, actors, settings = {}, sound, say, data, reduced = false, cover = () => {}, uncover = () => {}, look = () => actors.me.look, paint = () => null, pet = () => null, cats = null, art = () => null, took = () => {}, member = () => !!me.id, askSignIn = null }) {
    const S = H.atelierStill, plan = H.atelierPlan, renderer = world.renderer, calm = () => reduced || H.ui.still();
    let place = null, wall = null, onWall = null, photos = [], read = 0, more = false, reading = null, visit = 0;
    let shoot = null, album = null;
    const keeps = () => !!(H.photoData && H.photoData.has(settings) && H.backdrop && H.photoPlan), home = () => !!place && !!place.state;       // photos can be kept; I am in an atelier
    const photo = {
      enter, leave, start, openBoard, tap, update, close, offer, hung,
      get isOpen() { return !!shoot || !!album; }, get covers() { return !!shoot && shoot.ready; }, get busy() { return !!shoot || (!!album && !!wall && wall.busy); },
      get can() { return !!place && (home() ? settings.atelierPhotos !== false : keeps()); }, get always() { return keeps(); }, get count() { return photos.length; },
      debug: { get shoot() { return shoot; }, get album() { return album; }, get wall() { return wall; }, get photos() { return photos; }, get onWall() { return onWall; } },
    };

    // ================= the room I am in =================
    function enter({ room = null, owner = null, mine = false, state = null, board = null }) {
      if (!state) { leave(); place = { room, owner: null, mine: false, state: null, board: null }; return photo; }
      const same = home() && place.owner.id === owner.id;
      if (!same) leave();
      const old = place; place = { room, owner, mine, state, board };
      if (!wall) wall = S.wall({ THREE, renderer, cells: plan.WALL_PHOTOS });
      if (!same || old.board !== board) hangUp();
      if (!same) load();
      else if (shoot && shoot.studio) { const s = shoot; s.studio.room(state).then(() => { if (shoot !== s) return; if (s.cat && s.ready && s.stage === 'aim') { settle(s); s.studio.cat(shown(s), false); } s.dirty = true; }).catch(e => console.error('atelier photo error:', e)); }
      return photo;
    }
    function leave() {
      visit++; close(); if (onWall) takeDown(); if (wall) { wall.dispose(); wall = null; }
      place = null; photos = []; read = 0; more = false; reading = null;
    }
    // Those for the wall, or everything there is, newest first. When it could not be read, what was there stays.
    function load(all = false) {
      if (reading) return reading;
      const mine = visit;
      return (reading = Promise.resolve(data.photos(place.owner.id, all)).catch(e => { console.error('atelier photos error:', e); return null; }).then(list => {
        if (mine !== visit) return false; reading = null;
        if (list) { read = performance.now(); more = !!list.more && !all; photos = list.slice(0, plan.ALBUM); hangUp(); }
        return !!list;
      }));
    }

    // ================= on the wall =================
    // Paper, picture and clip of all of them are one mesh, their shadows another.
    const VERT = `attribute vec3 tint; attribute float pic; uniform float lit[${plan.WALL_PHOTOS}]; varying vec3 vTint; varying vec2 vUv; varying float vLit;
      void main(){ vTint = tint; vUv = uv; vLit = pic < -0.5 ? -1.0 : lit[int(pic + 0.5)]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    const FRAG = `uniform sampler2D map; varying vec3 vTint; varying vec2 vUv; varying float vLit;
      void main(){ vec3 p = texture2D(map, vUv).rgb; gl_FragColor = vec4(vLit < 0.0 ? vTint : mix(${S.BLANK}, p, vLit * vLit * (3.0 - 2.0 * vLit)), 1.0); }`;
    const RGB = hex => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
    const PAPER = RGB(0xfffcf4), EDGE = RGB(0xeadcc2), TAPES = [0xffd97a, 0xb9e0c3, 0xf9c3c0, 0xcfc4ee, 0xa6d8ea].map(RGB), PEG = RGB(0xdba667), PEG_DARK = RGB(0xb27d47);

    // Where each hangs: as large as so many can be, a little crooked, the last row in the middle.
    function layout(n, w, h) {
      let best = null;
      for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min(0.5, w / c * 0.86, h / r / 1.2 * 0.86); if (!best || s > best.s + 1e-6) best = { c, r, s }; }
      const { c, r, s } = best, dx = Math.min(w / c, s * 1.32), dy = Math.min(h / r, s * 1.5);
      return Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / c), inRow = row === r - 1 ? n - row * c : c, q = rng(hash(photos[i].id) + 7), slack = (dx - s) * 0.18;
        return { x: (i - row * c - (inRow - 1) / 2) * dx + (q() - 0.5) * slack, y: ((r - 1) / 2 - row) * dy + (q() - 0.5) * slack, turn: (q() - 0.5) * 0.17, s, peg: q() < 0.5, tape: TAPES[Math.floor(q() * TAPES.length)], q: q() };
      });
    }
    function hangUp() {
      if (onWall) takeDown();
      if (!place || !place.board || !wall) return;
      const { w = 2, h = 1.5 } = place.board.userData || {}, root = new THREE.Group(), n = Math.min(plan.WALL_PHOTOS, photos.length);
      const cells = wall.set(photos.slice(0, n)); place.board.add(root);
      if (!n) { onWall = { root, spots: [] }; if (photo.can && read) blank(root, w, h); return; }
      const spots = layout(n, w, h), pos = [], uv = [], tint = [], pic = [], index = [], dark = [], shade = [], shadeAt = [];
      // A flat piece in the frame of a photo: its middle, its size, how far from the board, turned by itself.
      function piece(p, x, y, a, b, z, color, cell = -1, turn = 0) {
        const at = pos.length / 3, C = Math.cos(p.turn), N = Math.sin(p.turn), c = Math.cos(turn), k = Math.sin(turn);
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const ax = x + (u * a * c - v * b * k) / 2, ay = y + (u * a * k + v * b * c) / 2;
          pos.push(p.x + (ax * C - ay * N) * p.s, p.y + (ax * N + ay * C) * p.s, z); tint.push(...color); pic.push(cell);
          uv.push(cell < 0 ? 0 : (cell % wall.COLS + 0.5 + u * 0.488) / wall.COLS, cell < 0 ? 0 : (Math.floor(cell / wall.COLS) + 0.5 + v * 0.488) / wall.ROWS);
        }
        index.push(at, at + 1, at + 2, at, at + 2, at + 3);
      }
      spots.forEach((p, i) => {
        piece(p, 0.012, -0.012, 1, 1.18, 0.006, EDGE); piece(p, 0, 0, 1, 1.18, 0.010, PAPER); piece(p, 0, 0.09, 0.86, 0.86, 0.014, PAPER, cells[i]);
        if (p.peg) { piece(p, 0.02, 0.60, 0.075, 0.2, 0.020, PEG); piece(p, 0.02, 0.585, 0.079, 0.022, 0.023, PEG_DARK); }
        else piece(p, 0, 0.585, 0.36, 0.105, 0.020, p.tape, -1, (p.q - 0.5) * 0.3);
        const at = dark.length / 3, C = Math.cos(p.turn), N = Math.sin(p.turn);
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = u * 0.58 + 0.03, y = v * 0.67 - 0.05; dark.push(p.x + (x * C - y * N) * p.s, p.y + (x * N + y * C) * p.s, 0.003); shadeAt.push((u + 1) / 2, (v + 1) / 2); }
        shade.push(at, at + 1, at + 2, at, at + 2, at + 3);
      });
      const g = new THREE.BufferGeometry(), sg = new THREE.BufferGeometry(), a = (to, name, list, k) => to.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
      a(g, 'position', pos, 3); a(g, 'uv', uv, 2); a(g, 'tint', tint, 3); a(g, 'pic', pic, 1); g.setIndex(index); a(sg, 'position', dark, 3); a(sg, 'uv', shadeAt, 2); sg.setIndex(shade);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: wall.texture }, lit: { value: wall.lit } } }));
      const blob = H.blob(THREE, 1, 1, 0.42), shadow = new THREE.Mesh(sg, blob.material); blob.geometry.dispose(); shadow.renderOrder = 1;
      root.add(shadow, m); onWall = { root, spots };
    }
    function takeDown() { const { root } = onWall; onWall = null; H.dispose(root); }

    // Nobody has been photographed here yet: an empty polaroid says what could hang there.
    async function blank(root, w, h) {
      const words = tr('atelierPhotoFirst'), c = H.util.canvas(512, 604), g = c.getContext('2d'), s = Math.min(w * 0.42, h / 1.18 * 0.72); await H.fontReady(words);
      if (!onWall || onWall.root !== root) return;
      const sheetOf = (color, x, y) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, 500, 590, 20); g.fill(); };
      sheetOf('#eadcc2', 8, 10); sheetOf('#fffcf4', 4, 4);
      g.fillStyle = '#ffeccb'; g.fillRect(38, 40, 432, 432); g.strokeStyle = '#e3bf8a'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([20, 20]); g.strokeRect(58, 60, 392, 392); g.setLineDash([]);
      g.font = `44px ${H.FONT}`; const lines = wrap(g, words, 350);
      g.fillStyle = '#8a6148'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((t, i) => g.fillText(t, 254, 336 + (i - (lines.length - 1) / 2) * 56));
      g.fillStyle = '#ff9b82'; g.translate(254, 184); g.scale(3.1, 3.1); g.fill(new Path2D('M0 19C-9 13 -20 5 -20 -6C-20 -13 -15 -18 -9 -18C-5 -18 -2 -16 0 -12C2 -16 5 -18 9 -18C15 -18 20 -13 20 -6C20 5 9 13 0 19Z'));
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 1.18), new THREE.MeshBasicMaterial({ map, transparent: true })); m.position.z = 0.012; m.rotation.z = -0.045; m.renderOrder = 2; root.add(m);
    }
    function wrap(g, text, wide) {
      const out = []; let line = '';
      for (const word of text.split(' ')) { const t = line ? `${line} ${word}` : word; if (line && g.measureText(t).width > wide) { out.push(line); line = word; } else line = t; }
      return [...out, line];
    }
    function tap(hit) {
      if (!hit || hit.kind !== 'board' || !place) return false;
      let id = null;
      if (hit.point && onWall && onWall.spots.length) {
        const p = onWall.root.worldToLocal(new THREE.Vector3().copy(hit.point)); let near = Infinity;
        onWall.spots.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < s.s * 0.62 && d < near) { near = d; id = photos[i].id; } });
      }
      openBoard(id); return true;
    }

    // A polaroid on the page: the picture, and below it who and when. One canvas for all of them, painted over: a new one
    // would be a new layer each time, and what is written near it would flicker on Android.
    function polaroid() {
      const c = make('figure', 'hallat-card'), pane = make('div', 'hallat-pane'), cap = make('figcaption', 'hallat-cap'), who = make('strong', 'hallat-who'), when = make('span', 'hallat-when'), pic = H.util.canvas(BIG, BIG), g = pic.getContext('2d');
      pic.setAttribute('role', 'img'); pane.append(pic); cap.append(who, when); c.append(pane, cap);
      return {
        el: c, pane, set(name, at) { who.textContent = name; when.textContent = at; },
        show(canvas) { g.clearRect(0, 0, BIG, BIG); if (canvas) { g.drawImage(canvas, 0, 0, BIG, BIG); pic.setAttribute('aria-label', tr('atelierPhotoAlt', { name: who.textContent })); } else pic.removeAttribute('aria-label'); },
      };
    }
    const dayOf = at => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(CURRENT_LANG === 'ko' ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }); };

    // ================= the camera =================
    // Both steps are there from the beginning, so that nothing on top of the canvas gets a layer of its own later.
    const el = make('section', 'hallat'), top = make('header', 'hallat-top'), title = make('h2', 'hallat-title', tr('atelierPhotoTake')), mid = make('div', 'hallat-mid'), frame = make('div', 'hallat-frame'), desk = make('div', 'hallat-desk'), poses = make('div', 'hallat-poses'), keys = make('div', 'hallat-keys'), flash = make('div', 'hallat-flash');
    const five = make('div', 'hallat-five'), out = make('div', 'hallat-out'), print = make('div', 'hallat-print'), card = polaroid(), dev = make('span', 'hallat-dev'), ask = make('div', 'hallat-ask'), words = make('p', 'hallat-words'), row = make('div', 'hallat-row');
    const bClose = button({ cls: 'h-round hallat-x', icon: 'close', label: tr('atelierPhotoStop') }, () => close());
    const bOut = button({ cls: 'h-round', icon: 'minus', label: tr('atelierPhotoFar') }, () => zoom(1.22)), bIn = button({ cls: 'h-round', icon: 'plus', label: tr('atelierPhotoNear') }, () => zoom(1 / 1.22));
    const bLeft = button({ cls: 'h-round hallat-go', icon: 'prev', label: tr('atelierPhotoLeft') }, e => nudge(-1, e)), bRight = button({ cls: 'h-round hallat-go', icon: 'next', label: tr('atelierPhotoRight') }, e => nudge(1, e));
    const bShot = button({ cls: 'hallat-shutter', icon: 'camera', label: tr('atelierPhotoShutter') }, () => shutter());
    const bKeep = button({ cls: 'h-btn main', icon: 'heart', text: tr('cameraKeep') }, () => keep()), bHang = button({ cls: 'h-btn main', icon: 'home', text: tr('atelierPhotoHang') }, () => hang()), bAgain = button({ cls: 'h-btn', icon: 'camera', text: tr('atelierPhotoAgain') }, () => again()), bStop = button({ cls: 'h-btn soft', text: tr('atelierPhotoStop') }, () => close());
    const saves = () => !!window.SaveImage && SaveImage.can(), bSave = button({ cls: 'h-btn mint', icon: 'save', text: tr('cameraSave') }, () => { const s = shoot; if (s && s.stage === 'out') save(s); });
    el.hidden = true; el.tabIndex = -1; title.id = 'hallatTitle'; el.dataset.stage = 'aim'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallatTitle');
    const bCat = button({ cls: 'h-tab hallat-pose hallat-cat', icon: 'cat', text: tr('atelierPhotoCat') }, () => withCat()); bCat.hidden = true;
    const bMe = button({ cls: 'h-tab hallat-mode', icon: 'pose-stand', text: tr('atelierPhotoMe') }, () => aimAt('me')), bAll = button({ cls: 'h-tab hallat-mode', icon: 'people', text: tr('atelierPhotoAll') }, () => aimAt('all')), modes = make('div', 'hallat-modes'), choose = make('div', 'hallat-with');
    modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', tr('atelierPhotoWho')); modes.append(bMe, bAll); modes.hidden = true; choose.append(modes, bCat);
    // One for each of the others, over where they stand: there from the start, so that none gets a layer of its own later.
    const spots = make('div', 'hallat-spots'), tip = make('p', 'hallat-tip');
    const marks = Array.from({ length: PEOPLE }, (_, i) => { const b = make('button', 'hallat-spot'), sign = make('span', 'hallat-plus'); b.type = 'button'; b.style.visibility = 'hidden'; sign.append(icon('plus')); b.append(sign); b.onclick = e => { if (!e.detail) flip(i); }; spots.append(b); return b; });
    tip.setAttribute('role', 'status'); frame.append(spots, tip);
    five.setAttribute('role', 'group'); five.setAttribute('aria-label', tr('atelierPhotoPoses')); words.setAttribute('role', 'status'); flash.setAttribute('aria-hidden', 'true');
    const poseTabs = plan.POSES.map(name => { const b = button({ cls: 'h-tab hallat-pose', icon: PICS[name], text: tr(`atelierPose_${name}`) }, () => take(name)); b.dataset.pose = name; return b; });
    five.append(...poseTabs); poses.append(choose, five); keys.append(bLeft, bOut, bShot, bIn, bRight); desk.append(poses, keys); mid.append(frame); top.append(title, bClose);
    card.pane.append(dev); print.append(card.el); row.append(bKeep, bHang, bSave, bAgain, bStop); ask.append(words, row); out.append(print, ask); el.append(mid, top, desk, out, flash); mount.append(el);
    out.inert = true;

    // ---- its button ----
    const bCam = make('button', 'hallf hallcam'); bCam.type = 'button'; bCam.append(icon('camera')); bCam.setAttribute('aria-label', tr('cameraButton')); bCam.title = tr('cameraButton'); bCam.disabled = true;
    bCam.onclick = () => { if (halted) say(tr(halted === 'walk' ? 'cameraWalk' : 'cameraBusy'), 3); else if (offered) start(); };
    { const feel = stage.querySelector('.hallf-tray'), before = stage.querySelector('.hall-ask') || stage.querySelector('.hall-panels'); if (feel) feel.after(bCam); else if (before && before.parentNode === stage) before.before(bCam); else stage.append(bCam); }
    let offered = false, halted = null;
    function offer(on, why = null) {
      halted = why; const yes = !!on && keeps() && photo.can; if (yes === offered) return;
      offered = yes; bCam.classList.toggle('on', yes); if (!yes && document.activeElement === bCam) bCam.blur(); bCam.disabled = !yes;
    }

    // Whoever dances (js/hall-dance.js) has both arms up on it, the liveliest of the poses a photo knows.
    const posing = a => (a.busy && a.busy.name === 'steps' ? 'cheer' : 'stand');
    let hideTimer = 0;
    async function start() {
      if (shoot || !place || !photo.can) return;
      if (!member()) { if (askSignIn) { close(); askSignIn(); } else say(tr('atelierPhotoSignin')); return; }
      if (album) closeAlbum(true);
      const a = actors.me, mine = shoot = { ready: false, stage: 'aim', studio: null, pose: posing(a), spot: { x: a.x, z: a.z, yaw: a.yaw, seat: 0 }, seated: null, az: 0, up: 0.22, dist: 3, want: 3, most: 3, lift: 0, dirty: true, turning: false, size: '', scene: null, hanging: false, cat: null, mid: null, pic: null, paper: null, kept: null, timer: 0, folk: [], mode: 'me', fit: false, pan: { ...NONE }, go: { x: 0, y: 0 }, back: false, stood: null };
      const k = H.catData && H.catData.photos && H.catData.photos(settings) ? pet() : null; if (k) mine.cat = { ...k, wear: { ...k.wear }, on: true, spot: null };
      mine.around = around(mine); bCat.hidden = !mine.cat; clearTimeout(hideTimer); el.hidden = false; step('aim'); bShot.disabled = true; el.classList.remove('ready'); mark(); void el.offsetWidth; el.classList.add('on');
      cover(); H.ui.dialog(el, { onEscape: () => { if (shoot && shoot.stage === 'out') { if (!shoot.hanging) again(); } else close(); }, onKey }); if (wall) wall.rest(true);
      try {
        mine.studio = S.studio({ THREE, renderer, fine: true, stage: home() ? null : H.backdrop.live({ THREE, world }) });
        const built = home() ? mine.studio.room(place.state) : null, dressed = mine.studio.dress(look(), paint()), come = mine.cat ? mine.studio.bring && mine.studio.bring(mine.cat, look().patches) : null, on = a.seat && (mine.studio.seatAt(a.seat.x, a.seat.z) || (home() ? null : a.seat));
        if (on) { mine.seated = { x: on.x, z: on.z, yaw: on.yaw, seat: on.y || H.SEAT_Y, lie: null }; mine.bed = lain(mine, a); mine.spot = { ...(mine.bed || mine.seated) }; mine.pose = 'sit'; } else keepIn(mine.spot);
        const asked = folks(mine); if (asked) { mine.folk = await Promise.race([asked, new Promise(r => setTimeout(r, WAIT))]) || []; if (shoot !== mine) return; if (mine.folk.length) mine.mode = 'all'; else asked.then(l => join(mine, l)); }
        apart(mine); first(mine); mark(); crowd(mine); const folk = people(mine); await built; await dressed; const there = await come; await folk; if (shoot !== mine) return; if (mine.cat && !there) { mine.cat = null; bCat.hidden = true; mine.mid = middle(mine); mark(); }
        mine.studio.pose(mine.pose, mine.spot, true); if (mine.cat) mine.studio.cat(shown(mine), true); mine.ready = true; mine.dirty = true; bShot.disabled = false; el.classList.add('ready'); if (mine.folk.length) hint('atelierPhotoTap'); stage.classList.add('dressing');      // nothing of the hall's own over the picture
      } catch (e) { console.error('atelier photo error:', e); if (shoot === mine) { close(); say(tr('atelierPhotoFailedTake')); } }
    }
    function step(name) { el.dataset.stage = name; out.inert = name !== 'out'; desk.inert = bClose.inert = name === 'out'; }
    // How far an atelier reaches from its middle. Anywhere else the stage knows what is in the way.
    const half = () => { const s = plan.size(place.state.level); return { x: s.w / 2, z: s.d / 2 }; };
    function keepIn(p) { if (!home()) return; const b = half(); p.x = clamp(p.x, -b.x + 0.3, b.x - 0.3); p.z = clamp(p.z, -b.z + 0.3, b.z - 0.3); }
    function fits(s, x, z, r) { if (home()) { const b = half(); if (Math.abs(x) > b.x - r || Math.abs(z) > b.z - r) return false; } return s.studio.free(x, z, r); }
    // From where most of the room lies behind the doll and nothing stands before it, rather from the door than from elsewhere.
    // With a cat from where there is a place for it; one on my lap is best seen from the front.
    // Elsewhere from where one is looking already: with the picture I stand before behind me, or, outside, a house, the sea and what is in flower.
    function first(s) {
      const inside = home(), b = inside && half(), pic = !inside && !s.seated ? art() : null, garden = !inside && place.room && place.room.kind === 'garden', e = world.camera.position;
      const all = s.mode === 'all'; s.most = Math.max(!inside ? 8 : s.studio.open ? Math.max(3.4, Math.hypot(b.x, b.z) * 1.7) : 9, all ? (inside ? 7 : 11) : 0); s.lift = pic ? LIFT : 0;
      const front = s.seated ? s.spot.yaw + Math.PI : inside ? 0 : pic ? Math.atan2(s.spot.x - pic.x, s.spot.z - pic.z) : Math.atan2(e.x - s.spot.x, e.z - s.spot.z), beds = garden ? blooming() : [], house = garden && place.room.village ? houses(s.spot) : []; let best = -99;
      for (const off of [...(inside ? [] : [0]), 0.3, -0.3, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, ...(s.seated ? [] : [2.3, -2.3, 2.9])]) for (const up of s.spot.lie ? (s.spot.lie.den ? [0.2, 0.36] : [0.5, 0.72]) : inside ? [0.22, 0.5] : pic ? [0.07, 0.3] : [0.14, 0.4]) {
        const az = turnTo(front + off, 0), near = s.cat && !s.cat.held ? beside(s, az, up) : null, cat = s.cat && { ...s.cat, spot: near }, m = all ? centre({ ...s, cat }) : null, wide = all ? need(s, az, up, m, cat) : 0, r = all ? Math.min(wide, reach({ ...s, mid: m }, az, up)) : begin(s, az, up), eye = eyeOf({ ...s, cat, mid: m, az, up, dist: r }), behind = Math.min(5, indoors(s, az + Math.PI, 0)), worth = Math.min(r, 3.1) - (all ? (wide - r) * 1.2 + jam(s, eye) : 0) + behind * (inside ? 0.35 : 0.1) - Math.abs(off) * (pic || s.spot.lie ? 0.9 : 0.25) - up * 1.2 - (r > indoors(s, az, up) ? 0.3 : 0) - (s.studio.hidden(s.spot, eye) ? 2 : 0) - (s.cat && !s.cat.held && !near ? 1.2 : 0) - (s.cat && s.seated && !near ? Math.abs(off) * 0.6 : 0)
          + (garden ? Math.cos(az) * 0.5 + bloom(beds, s.spot, az) + (house.some(a => Math.abs(turnTo(a, az)) < 0.42) ? 1.1 : 0) : 0) + company(s, eye) - (!inside && !s.studio.free(eye.x, eye.z, 0.3) ? 0.6 : 0) - (all && !inside && !s.studio.free(eye.x, eye.z, 0.9) ? 1.2 : 0) - (pic && !off ? 0.35 : 0); if (worth > best) { best = worth; s.az = az; s.up = up; }
      }
      face(s, 1, true); if (all) arrange(s, true); settle(s); s.fit = all; s.mid = middle(s); s.want = s.dist = all ? Math.min(need(s, s.az, s.up), reach(s, s.az, s.up)) : begin(s, s.az, s.up);
    }

    // Where somebody lies who is on a bed just now: there the photo has them, too. Waving and the like they do sitting up.
    function lain(s, a) { const l = a.seat && a.seat.lie && a.doll.lain > 0.5 ? a.seat.lie : null, q = l && s.studio.seatAt(l.x, l.z); return q && q.lie ? { x: q.x, z: q.z, yaw: q.yaw, seat: q.y || H.SEAT_Y, lie: q.lie } : null; }

    // ---- the others beside me ----
    // Everybody who stood within three metres as the camera opened. A promise of those who may be on it; null: nobody is there.
    function folks(s) {
      const D = H.photoData; if (!D || !D.withPeople || !D.withPeople(settings) || !S.keyOf || !s.studio.people) return null;
      const a = actors.me, far = p => Math.hypot(p.x - a.x, p.z - a.z), of = actors.paintOf ? actors.paintOf() : 0;
      const near = [...actors.peers].filter(([id, p]) => p.look && !(H.passing && H.passing(id)) && !isUserBlocked(id) && far(p) <= WITHIN).sort((x, y) => far(x[1]) - far(y[1])).slice(0, 8).map(([id, p]) => {
        const bed = lain(s, p), k = bed ? { ...bed, y: bed.seat } : p.seat && (s.studio.seatAt(p.seat.x, p.seat.z) || (home() ? null : p.seat)), at = { x: k ? k.x : p.x, z: k ? k.z : p.z }; if (!k) keepIn(at);
        return { id, look: { ...p.look, paint: of ? { of, colors: (p.look.colors || []).slice(-of) } : null }, home: at, to: { ...at }, ...at, yaw: k ? k.yaw : p.yaw, seat: k ? k.y || H.SEAT_Y : 0, lie: bed ? bed.lie : null, pose: k ? 'sit' : posing(p), on: true };
      });
      return near.length ? D.people(near.map(p => p.id)).then(r => near.filter(p => r.may.includes(p.id)).slice(0, PEOPLE)).catch(() => []) : null;
    }
    const on = s => s.folk.filter(p => p.on);
    // The answer came late: they join while one is looking.
    function join(s, l) { if (!l.length || shoot !== s || s.stage !== 'aim' || s.folk.length) return; s.folk = l; s.mode = 'all'; s.fit = true; s.most = Math.max(s.most, home() ? 7 : 11); mark(); arrange(s, true); settle(s); people(s).then(() => { if (shoot === s && s.stage === 'aim') hint('atelierPhotoTap'); }); }
    function people(s) {
      if (!s.studio.people) return Promise.resolve(); const at = p => ({ x: p.x, z: p.z, yaw: p.yaw, on: p.on });
      return s.studio.people(s.folk.map(p => ({ look: p.look, pose: p.pose, seat: p.seat, lie: p.lie, ...at(p) }))).then(() => { if (shoot !== s || s.stage !== 'aim') return; s.folk.forEach((p, i) => s.studio.stand(i, at(p))); s.dirty = true; }).catch(e => console.error('atelier photo error:', e));
    }
    // How much of one of the two is behind the other, seen from there: 0…1.
    function veil(eye, a, b, wide = FACES) { const da = Math.hypot(a.x - eye.x, a.z - eye.z), db = Math.hypot(b.x - eye.x, b.z - eye.z); return Math.max(0, 1 - Math.abs(turnTo(Math.atan2(a.x - eye.x, a.z - eye.z), Math.atan2(b.x - eye.x, b.z - eye.z))) * Math.min(da, db) / wide); }
    // How badly one would see everybody from there, before anybody has stepped aside: who stands does so, who sits does not.
    function jam(s, eye) {
      const l = [s.spot, ...on(s).map(p => ({ ...p.to, seat: p.seat, yaw: p.yaw }))]; let n = 0;
      l.forEach((a, i) => {
        for (const b of l.slice(i + 1)) n += veil(eye, a, b) * (b.seat && !i ? 3.2 : b.seat && a.seat ? 1.8 : 0.5);
        if (i) { if (s.studio.hidden(a, eye, 0.5, EAVES)) n += 1.4; if (a.seat) n -= 0.7 * Math.cos(turnTo(H.util.heading(a.x, a.z, eye.x, eye.z), a.yaw)); }
      });
      return n;
    }
    // The middle of us all, and of my cat.
    function centre(s) {
      const l = [s.spot, ...on(s).map(p => p.to)], c = shown(s); if (c && c.pose !== 'held') l.push(c); const mid = k => (Math.min(...l.map(p => p[k])) + Math.max(...l.map(p => p[k]))) / 2; return { x: mid('x'), z: mid('z') };
    }
    // From how far away all of us are in the picture.
    function need(s, az, up, m = centre(s), cat = s.cat) {
      const g = ground(s), c = Math.cos(up), n = Math.sin(up), T = HALF * ROOMY, k = shown({ ...s, cat }); let r = 2.5;
      for (const [q, wide, tall] of [[s.spot, WIDTH, TALL], ...on(s).map(p => [{ ...p.to, seat: p.seat }, WIDTH, TALL]), ...(k && k.pose !== 'held' ? [[k, 0.2, 0.4]] : [])]) {
        const dx = q.x - m.x, dz = q.z - m.z, side = Math.abs(dx * Math.cos(az) - dz * Math.sin(az)) + wide, near = dx * Math.sin(az) + dz * Math.cos(az), low = (s.studio ? s.studio.floor(q.x, q.z) : 0) - g - EYE - s.lift;
        for (const h of [low, low + tall + (q.seat || 0) * 0.55]) r = Math.max(r, Math.max(side, Math.abs(h * c - near * n)) / T + near * c + h * n);
      }
      return r;
    }
    // Where everybody stands: where they are, or a step or two from there when one hides another, there is no room, or, with all of us
    // wanted, the camera would have to go too far away: then they come closer together.
    function arrange(s, now = false) {
      const l = on(s); if (!l.length) return; const all = { ...s, pan: NONE, mode: 'all' }, far = m => { const at = { ...all, mid: m }; return Math.min(reach(at, s.az, s.up), home() ? Math.max(5.2, indoors(at, s.az, s.up)) : 6); };
      for (const [k, wide] of [[1, FACES], [0.7, FACES], [0.45, FACES], [0.35, 0.62], [0.3, 0.5]]) { group(s, l, k, wide); const m = centre(s); if (s.mode !== 'all' || need(s, s.az, s.up, m) <= far(m)) break; }
      s.stood = s.az; if (now) for (const p of l) { p.x = p.to.x; p.z = p.to.z; }
      if (now) turnAll(s, 1);
    }
    // One after the other looks for the best place among all the others, a few times over: when somebody has moved, the camera looks elsewhere, too.
    // k: so much of their distance from me is left; wide: so far to the side of another one they want to be.
    function group(s, l, k, wide) {
      const near = l.map(p => (p.seat ? p.home : { x: s.spot.x + (p.home.x - s.spot.x) * k, z: s.spot.z + (p.home.z - s.spot.z) * k })), g = ground(s), cat = shown(s), paws = [...(cat && cat.pose !== 'held' ? [cat] : []), ...s.around]; l.forEach((p, i) => { p.to = { ...near[i] }; });
      for (let n = 0; n < 4; n++) {
        const m = middle(s), eye = eyeOf({ ...s, mid: m, pan: NONE, dist: s.mode === 'me' ? 3.1 : Math.min(Math.max(2.8, need(s, s.az, s.up, m)), 7) }); let moved = false;
        l.forEach((p, i) => {
          if (p.seat) return; const others = [s.spot, ...l.filter(q => q !== p).map(q => q.to)]; let best = null, most = -99;
          for (const r of [0, 0.2, 0.4, 0.6, 0.85, 1.1, 1.4, 1.7]) {
            if (most > -r) break;                                  // no step that long is worth it
            for (let q = 0; q < (r ? 14 : 1); q++) {
              const x = near[i].x + Math.sin(q * Math.PI / 7) * r, z = near[i].z + Math.cos(q * Math.PI / 7) * r; let worth = -r;
              for (const o of others) worth -= (o === s.spot ? veil(eye, o, { x, z }, FACES) * 4.5 : veil(eye, o, { x, z }, wide) * 3) + Math.max(0, Math.min(APART, wide) - Math.hypot(o.x - x, o.z - z)) * 20;
              if (worth <= most || Math.hypot(x - s.spot.x, z - s.spot.z) > WITHIN + STEP - 0.05 || !fits(s, x, z, 0.26) || Math.abs(s.studio.floor(x, z) - g) > 0.3) continue;
              // (Right before the lens; behind something; on a cat.)
              if (Math.hypot(eye.x - x, eye.z - z) < 1.7) worth -= 2; if (s.studio.hidden({ x, z }, eye, 0.5, EAVES)) worth -= 1.4; if (paws.some(c => Math.hypot(c.x - x, c.z - z) < 0.36)) worth -= 0.4; if (worth > most) { most = worth; best = { x, z }; }
            }
          }
          if (!best) best = { x: p.home.x, z: p.home.z }; if (Math.hypot(best.x - p.to.x, best.z - p.to.z) > 0.05) moved = true; p.to = best;
        });
        if (!moved) break;
      }
    }
    // The camera has gone round: when now one hides another they step aside again.
    function again1(s) {
      if (s.stood === null || Math.abs(turnTo(s.az, s.stood)) < 0.4) return; const c = eyeOf(s), l = [s.spot, ...on(s).map(p => p.to)]; let v = 0; l.forEach((a, i) => { for (const b of l.slice(i + 1)) v = Math.max(v, veil(c, a, b)); });
      if (v > 0.35) { arrange(s); settle(s); } else if (Math.abs(turnTo(s.az, s.stood)) > 1.2) s.stood = s.az;
    }
    // Those who stand turn after the camera, and walk to where they should be. → true while somebody still does.
    function turnAll(s, k) {
      const c = eyeOf(s); let busy = false;
      s.folk.forEach((p, i) => {
        if (!p.on) return; let moved = false; const dx = p.to.x - p.x, dz = p.to.z - p.z; if (Math.hypot(dx, dz) > 2e-3) { p.x += dx * k; p.z += dz * k; moved = true; } else if (dx || dz) { p.x = p.to.x; p.z = p.to.z; }
        if (!p.seat) { const off = turnTo(H.util.heading(p.x, p.z, c.x, c.z), p.yaw), d = Math.abs(off) > 0.2 ? off - Math.sign(off) * 0.14 : 0; if (Math.abs(d) > 1e-3) { p.yaw = turnTo(p.yaw + d * k, 0); moved = true; } }
        if (moved) { busy = true; if (s.ready) s.studio.stand(i, { x: p.x, z: p.z, yaw: p.yaw }); }
      });
      return busy;
    }
    // Left out, or back again.
    function flip(i) {
      const s = shoot, p = s && s.folk[i]; if (!p || s.stage !== 'aim' || !s.ready) return; p.on = !p.on; sound.play('pop', 0.6);
      if (p.on) { p.to = { ...p.home }; if (!p.seat) { p.x = p.home.x; p.z = p.home.z; } if (s.mode === 'all') { s.fit = true; s.back = true; } } arrange(s); settle(s); if (s.cat) s.studio.cat(shown(s), calm());
      s.studio.stand(i, { x: p.x, z: p.z, yaw: p.yaw, on: p.on }); hint(p.on ? null : 'atelierPhotoBack'); mark(); s.dirty = true;
    }
    function aimAt(mode) {
      const s = shoot; if (!s || s.stage !== 'aim' || !s.folk.length) return; s.mode = mode; s.back = true; s.go.x = s.go.y = 0; s.fit = mode === 'all'; mark(); sound.play('pop', 0.6);
      arrange(s); settle(s); if (s.ready && s.cat) s.studio.cat(shown(s), calm()); if (mode === 'me') s.want = begin({ ...s, mid: middle(s), pan: NONE }, s.az, s.up); s.dirty = true;
    }
    let tipTimer = 0; function hint(key) { clearTimeout(tipTimer); if (key) tip.textContent = tr(key); tip.classList.toggle('on', !!key); if (key) tipTimer = setTimeout(() => tip.classList.remove('on'), TIP); }

    // ---- what the camera sees, and where in the picture it is ----
    // → { u, v } from -1 to 1 across the picture, and how far away; e: as from eyeOf.
    function seen(e, x, y, z) {
      const fx = e.tx - e.x, fy = e.ty - e.y, fz = e.tz - e.z, l = Math.hypot(fx, fy, fz) || 1, a = fx / l, b = fy / l, c = fz / l, h = Math.hypot(a, c) || 1, dx = x - e.x, dy = y - e.y, dz = z - e.z, deep = dx * a + dy * b + dz * c, w = Math.max(0.05, Math.abs(deep)) * HALF;
      return { u: (-dx * c + dz * a) / h / w, v: (dy * h - (dx * a + dz * c) * b / h) / w, deep };
    }
    const bodyAt = (s, e, p) => { const k = seen(e, p.x, s.studio.floor(p.x, p.z) + (p.seat ? p.seat + 0.32 : 0.56), p.z), w = Math.max(0.05, k.deep) * HALF; return { ...k, w: 0.33 / w, h: 0.62 / w }; };
    const within = k => k.deep > 0.3 && Math.abs(k.u) < 1 + k.w && Math.abs(k.v) < 1 + k.h;
    function markAll(s, e, side) {
      const l = s.folk.map((p, i) => ({ p, k: bodyAt(s, e, p), b: marks[i] })), signs = [];
      for (const { p, k, b } of l) {
        const to = (x, y, w, h) => { b.style.width = `${w}px`; b.style.height = `${h}px`; b.style.transform = `translate3d(${x - w / 2}px,${y - h / 2}px,0)`; b.style.zIndex = p.on ? 50 - Math.round(clamp(k.deep, 0, 20) * 2) : 60; b.style.visibility = ''; };
        if (p.on) { if (!within(k)) { b.style.visibility = 'hidden'; continue; } const x0 = Math.max(0, (k.u - k.w + 1) / 2 * side), x1 = Math.min(side, (k.u + k.w + 1) / 2 * side), y0 = Math.max(0, (1 - k.v - k.h) / 2 * side), y1 = Math.min(side, (1 - k.v + k.h) / 2 * side); to((x0 + x1) / 2, (y0 + y1) / 2, Math.max(40, x1 - x0), Math.max(40, y1 - y0)); continue; }
        // Out of the picture, or behind the camera: on the edge that is nearest.
        const u = k.deep > 0.1 ? k.u : Math.sign(k.u || 1) * 9, q = { x: clamp((u + 1) / 2 * side, 34, side - 34), y: clamp((1 - k.v) / 2 * side, 34, side - 34) }; for (let n = 0; n < 5 && signs.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 54); n++) q.y = q.y > 90 ? q.y - 56 : side - 34;
        signs.push(q); to(q.x, q.y, 56, 56);
      }
    }

    // ---- moving it ----
    const width = s => 2 * s.dist * HALF;                         // metres across the picture, where it looks
    const focus = s => { const m = s.mid || s.spot, p = s.pan || NONE; return { x: m.x + p.x, z: m.z + p.z }; };
    const top2 = () => (home() ? plan.H_WALL - 0.55 - EYE : 2.4);
    // Sideways and up, in metres of the picture. Not out of the room, and not behind something I stand before.
    function shift(s, sx, sy) {
      s.fit = s.back = false; const f = focus(s), x = f.x + Math.cos(s.az) * sx, z = f.z - Math.sin(s.az) * sx, y = ground(s) + EYE + s.pan.y, shut = p => s.studio.hidden(s.spot, { ...p, y }, EYE), b = home() && half();
      if (sx && (b ? Math.abs(x) < b.x - 0.2 && Math.abs(z) < b.z - 0.2 : !s.studio.stage.inside || s.studio.stage.inside(x, z)) && (!shut({ x, z }) || shut(f))) { s.pan.x += x - f.x; s.pan.z += z - f.z; }
      s.pan.y = clamp(s.pan.y + sy, -0.5, top2()); holdIn(s); s.dirty = true;
    }
    // I am never quite out of the picture, however it is moved, turned and brought nearer.
    function holdIn(s) {
      const e = eyeOf(s), k = seen(e, s.spot.x, ground(s) + (s.spot.seat ? s.spot.seat + 0.3 : 0.6), s.spot.z), w = k.deep * HALF, most = 0.9;
      if (k.deep < 0.5) { const m = s.mid || s.spot; s.pan.x = s.spot.x - m.x; s.pan.z = s.spot.z - m.z; return; }
      if (Math.abs(k.u) > most) { const d = (k.u - Math.sign(k.u) * most) * w; s.pan.x += Math.cos(s.az) * d; s.pan.z -= Math.sin(s.az) * d; } if (Math.abs(k.v) > most) s.pan.y = clamp(s.pan.y + (k.v - Math.sign(k.v) * most) * w / Math.max(0.5, Math.cos(s.up)), -0.5, top2());
    }
    let press = null;                                               // one of the two buttons is down: { by, at }
    function push(x, y) { const s = shoot; if (!s || s.stage !== 'aim') return; s.go.x += x * width(s); s.go.y += y * width(s); s.back = false; s.dirty = true; }
    function nudge(by, e) { if (e && e.detail && performance.now() - pressed0 > 320) return; push(by * 0.14, 0); }
    let pressed0 = 0;
    for (const [b, by] of [[bLeft, -1], [bRight, 1]]) { b.addEventListener('pointerdown', () => { pressed0 = performance.now(); press = { by, at: pressed0 }; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { press = null; }); }
    // From where a house of the village is behind me, for each I stand before: rather that than the sea. (The house: it is right before the back of its yard.)
    function houses(at) {
      const V = H.village, lots = V && world.photo && world.photo.plan && world.photo.plan.lots; if (!lots) return [];
      return lots.map((k, i) => { if (!k.state || k.state === 'free') return null; const gate = V.at(V.LOTS[i], 0, 0), end = V.at(V.LOTS[i], 0, world.yardDeep ? world.yardDeep(i + 1) : V.YARD.d), near = Math.hypot(gate.x - at.x, gate.z - at.z), d = Math.hypot(end.x - at.x, end.z - at.z); return near < 3.2 && d > 1.8 && d > near - 0.5 ? Math.atan2(at.x - end.x, at.z - end.z) : null; }).filter(a => a !== null);
    }
    // What grows here, and how much of it stands behind me as the camera sees me from there. (The sea is that way: -z.)
    function blooming() { const o = world.scene.children.find(k => k.userData.still && k.userData.still.kind === 'plants'), of = o && o.userData.still.of; try { return of && of.all ? of.all().map(k => (H.gardenPlan.at ? H.gardenPlan.at(k) : H.gardenPlan.plot(k.plot))).filter(Boolean) : []; } catch (x) { return []; } }
    function bloom(beds, at, az) { const n = beds.filter(p => { const x = p.x - at.x, z = p.z - at.z, d = Math.hypot(x, z); return d > 0.9 && d < 7 && Math.abs(turnTo(Math.atan2(-x, -z), az)) < 0.36; }).length; return Math.min(4, n) * 0.12; }

    // ---- the other cats ----
    function around(s) {
      const inside = home(); if (!S.rows || !cats || !H.catBody || !H.catBody.STILLS || (H.catData && H.catData.has(settings) && settings.catPhotos !== true) || (inside && !(settings.atelierPhotoCats === true && keeps()))) return [];
      const far = c => Math.hypot(c.x - s.spot.x, c.z - s.spot.z); let list = []; try { list = cats() || []; } catch (e) { console.error('atelier photo error:', e); }
      return list.filter(c => H.catBody.STILLS.includes(c.pose) && far(c) < REACH).sort((a, b) => far(a) - far(b)).slice(0, AROUND);
    }
    // One that rubs against my leg makes a little room, for it would stand in my doll.
    function apart(s) {
      for (const c of s.around) {
        const dx = c.x - s.spot.x, dz = c.z - s.spot.z, d = Math.hypot(dx, dz); if (d > 0.46 || c.y > 0.1) continue; const way = d > 0.02 ? Math.atan2(dx, dz) : c.yaw;
        for (const off of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) { const x = s.spot.x + Math.sin(way + off) * 0.52, z = s.spot.z + Math.cos(way + off) * 0.52; if (fits(s, x, z, PAW)) { c.x = x; c.z = z; break; } }
      }
    }
    // Back as they were, after what has been taken has stood in for them, too.
    function crowd(s) { if (s.studio.crowd) s.studio.crowd(s.around, true).then(() => { if (shoot === s) s.dirty = true; }).catch(e => console.error('atelier photo error:', e)); }
    // Those of them one would see well from there, beside my doll and not behind it: two are company enough.
    function company(s, eye) {
      const dx = s.spot.x - eye.x, dz = s.spot.z - eye.z, far = Math.hypot(dx, dz) || 1; let n = 0;
      for (const c of s.around) {
        const x = c.x - eye.x, z = c.z - eye.z, on = (x * dx + z * dz) / far, off = Math.abs(x * dz - z * dx) / far; if (on < 1 || on > 7.5 || off > on * 0.34 || (on > far && off < on * 0.34 / far + 0.12) || s.studio.hidden(c, eye, 0.2)) continue;
        n += on < 5 ? 1 : 0.5;
      }
      return Math.min(2, n) * 0.5;
    }

    // Seen from there the one at `a` sits right before c.
    function covers(eye, a, c) { const x = a.x - eye.x, z = a.z - eye.z, d = Math.hypot(x, z) || 1, on = ((c.x - eye.x) * x + (c.z - eye.z) * z) / d; return on > d && on < 6 && Math.abs((c.x - eye.x) * z - (c.z - eye.z) * x) / d < 0.3 * on / d; }

    // ---- my cat ----
    // As the studio should show it. Without a place for it on the floor it is in my arms.
    const shown = s => (!s.cat || !s.cat.on ? null : s.cat.held || !s.cat.spot ? { pose: 'held' } : { pose: WITH[s.pose] || 'sit', ...s.cat.spot });
    // A place beside the doll that the camera sees, on the side the cat is on by itself if both will do.
    function beside(s, az, up) {
      const eye = { x: s.spot.x + Math.sin(az) * 2.8 * Math.cos(up), y: EYE + Math.sin(up) * 2.8, z: s.spot.z + Math.cos(az) * 2.8 * Math.cos(up) }, now = s.cat.spot || s.cat, was = turnTo(Math.atan2(now.x - s.spot.x, now.z - s.spot.z), az); let best = null, most = -99;
      for (const far of s.spot.seat ? [0.7, 0.82, 0.96, 1.1] : [0.64, 0.74, 0.86]) for (const round of [BESIDE, 1.4, 0.95, 1.65, 1.9]) for (const q of [1, -1]) {
        const x = s.spot.x + Math.sin(az + q * round) * far, z = s.spot.z + Math.cos(az + q * round) * far, worth = -(far - 0.64) * 2 - (s.folk.some(p => p.on && covers(eye, p.to, { x, z })) ? 0.8 : 0) - Math.abs(round - BESIDE) + (q * was > 0 ? 0.35 : 0) - (s.around.some(c => Math.hypot(c.x - x, c.z - z) < 0.42) ? 0.8 : s.around.some(c => covers(eye, { x, z }, c)) ? 0.6 : 0);
        if (worth <= most || s.folk.some(p => p.on && Math.hypot(p.to.x - x, p.to.z - z) < 0.42) || !fits(s, x, z, PAW) || (!home() && Math.abs(s.studio.floor(x, z) - ground(s)) > 0.12) || s.studio.hidden({ x, z }, eye, 0.12)) continue;
        most = worth; best = { x, z, yaw: turnTo(az + Math.PI + q * 0.3, 0) };
      }
      return best;
    }
    function settle(s) { if (s.cat && !s.cat.held) s.cat.spot = beside(s, s.az, s.up); }
    // The camera has gone round, or the doll to another place: true when the cat has done something about it.
    function follow(s, k = 1) {
      const c = s.cat; if (!c || !c.on || c.held) return false; const p = c.spot;
      if (p) {
        const round = Math.abs(turnTo(Math.atan2(p.x - s.spot.x, p.z - s.spot.z), s.az)), off = turnTo(s.az + Math.PI, p.yaw), d = Math.abs(off) > ASKEW ? off - Math.sign(off) * ASKEW : 0;
        if (round > 0.7 && round < 2.1) { if (Math.abs(d) < 1e-3) return false; p.yaw = turnTo(p.yaw + d * k, 0); return true; }
      } else if (Math.abs(turnTo(s.az, c.tried == null ? s.az + 9 : c.tried)) < 0.25) return false;
      c.tried = s.az; const old = p; settle(s); return !!old || !!c.spot;
    }
    function withCat() {
      const s = shoot; if (!s || s.stage !== 'aim' || !s.cat) return; s.cat.on = !s.cat.on; if (s.cat.on) settle(s); mark(); sound.play('pop', 0.6);
      if (s.ready) { s.studio.cat(shown(s), calm()); if (calm()) s.mid = middle(s); } s.dirty = true;
    }
    // What the camera looks at: the doll, or between the two; from close by the doll again.
    function middle(s) {
      if (s.mode === 'all') return centre(s);
      const c = shown(s), k = c && c.pose !== 'held' ? 0.38 * clamp((s.dist - 1.4) / 1.1, 0, 1) : 0; return { x: s.spot.x + (k && (c.x - s.spot.x) * k), z: s.spot.z + (k && (c.z - s.spot.z) * k) };
    }
    // At first it stays in the room, if there is space for all of the doll: from outside one sees the edge of the floor.
    const begin = (s, az, up) => Math.min(3.1, Math.max(2.7, indoors(s, az, up)), reach(s, az, up));
    function indoors(s, az, up) {
      if (!home()) return s.studio.stage.reach(focus(s), turnTo(az, 0), up, s.pan.y); const b = half(), m = focus(s), c = Math.cos(up), dx = Math.sin(az) * c, dz = Math.cos(az) * c; let r = 99;
      if (dx) r = Math.min(r, ((dx > 0 ? b.x : -b.x) - m.x) / dx - 0.25 / Math.abs(dx)); if (dz) r = Math.min(r, ((dz > 0 ? b.z : -b.z) - m.z) / dz - 0.25 / Math.abs(dz));
      return r;
    }
    // How far away the camera can be in that direction: as far as it likes where walls make way for it, else up to the wall.
    function reach(s, az, up) {
      if (!home()) return clamp(indoors(s, az, up), 0.8, s.most); let r = (plan.H_WALL - 0.12 - EYE - s.pan.y) / Math.max(1e-3, Math.sin(up));
      if (!s.studio.open) r = Math.min(r, indoors(s, az, up));
      return clamp(r, 0.8, s.most);
    }
    // It looks into the camera, and turns after it when it goes too far round. On a chair it stays as the chair stands.
    function face(s, k = 1, now = false) {
      if (s.spot.seat) return false;
      const skew = on(s).length ? 0.24 : ASKEW, to = s.az + Math.PI, off = turnTo(to, s.spot.yaw), want = now ? to - 0.22 : Math.abs(off) > skew ? to - Math.sign(off) * skew : s.spot.yaw, d = turnTo(want, s.spot.yaw);
      if (Math.abs(d) < 1e-3) return false;
      s.spot.yaw = turnTo(s.spot.yaw + d * k, 0); return true;
    }
    const ground = s => (s.studio ? s.studio.floor(s.spot.x, s.spot.z) : 0);
    function eyeOf(s) {
      const g = ground(s), c = Math.cos(s.up), y = g + EYE + (FACE - EYE) * clamp(2.4 - s.dist, 0, 1) + s.spot.seat * 0.55 + s.lift * clamp((s.dist - 1.7) / 0.9, 0, 1) + s.pan.y;
      const m = s.mid || s.pan !== NONE && (s.pan.x || s.pan.z) ? focus(s) : middle(s); return { x: m.x + Math.sin(s.az) * c * s.dist, y: Math.max(g + 0.1, y + Math.sin(s.up) * s.dist), z: m.z + Math.cos(s.az) * c * s.dist, tx: m.x, ty: y, tz: m.z };
    }
    function mark() { for (const b of poseTabs) b.setAttribute('aria-pressed', String(!!shoot && b.dataset.pose === shoot.pose)); bCat.setAttribute('aria-pressed', String(!!shoot && !!shoot.cat && shoot.cat.on));
      const l = shoot ? shoot.folk : []; modes.hidden = !l.length; choose.hidden = modes.hidden && bCat.hidden; bMe.setAttribute('aria-pressed', String(!!shoot && shoot.mode === 'me')); bAll.setAttribute('aria-pressed', String(!!shoot && shoot.mode === 'all'));
      marks.forEach((b, i) => { const p = l[i]; if (!p) { b.style.visibility = 'hidden'; return; } b.classList.toggle('out', !p.on); b.setAttribute('aria-label', tr(p.on ? 'atelierPhotoLeaveOut' : 'atelierPhotoBring', { n: i + 1 })); });
    }
    function take(name) {
      const s = shoot; if (!s || s.stage !== 'aim' || s.pose === name) return; s.pose = name; mark(); sound.play('pop', 0.6);
      // Off the chair to stand, and back onto it for anything else.
      if (s.seated) {
        if (name === 'stand') Object.assign(s.spot, before(s), { seat: 0, lie: null });
        else Object.assign(s.spot, name === 'sit' && s.bed ? s.bed : s.seated);
      }
      if (s.cat && !s.cat.held && (!s.cat.spot || Math.hypot(s.cat.spot.x - s.spot.x, s.cat.spot.z - s.spot.z) < 0.6 || s.seated)) settle(s);
      if (s.ready) { s.studio.pose(name, s.spot, false); if (s.cat) s.studio.cat(shown(s), calm()); } if (s.folk.length) { arrange(s); settle(s); if (s.ready && s.cat) s.studio.cat(shown(s), calm()); } s.dirty = true;
    }
    // Where it steps to from the chair: before it, or beside it when something is in the way.
    function before(s) {
      let first = null;
      for (const far of [0.58, 0.8]) for (const off of [0, 0.7, -0.7, 1.5, -1.5]) { const f = H.util.forward(s.seated.yaw + off), p = { x: s.seated.x + f.x * far, z: s.seated.z + f.z * far }; keepIn(p); first = first || p; if (fits(s, p.x, p.z, 0.26)) return p; }
      return first;
    }
    // Never past me: with others round me what it looks at is not where I am.
    const closest = s => { const f = focus(s); return Math.max(NEAR, ((s.spot.x - f.x) * Math.sin(s.az) + (s.spot.z - f.z) * Math.cos(s.az)) * Math.cos(s.up) + 0.95); };
    function zoom(k) { const s = shoot; if (!s || s.stage !== 'aim') return; s.fit = false; s.want = clamp(s.want * k, closest(s), Math.max(closest(s), reach(s, s.az, s.up))); if (calm()) s.dist = s.want; s.dirty = true; }
    function swing(dx, dy) { const s = shoot; if (!s || s.stage !== 'aim') return; s.az = turnTo(s.az - dx * TURN, 0); s.up = clamp(s.up + dy * NOD, LOW, HIGH); s.dirty = true; }
    function onKey(e) {
      if (!shoot || shoot.stage !== 'aim') return false; const far = 24;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (way) { if (e.shiftKey) swing(way[0] * far, way[1] * far); else push(way[0] * 0.07, way[1] * 0.07); return true; }
      switch (e.key) {
        case '+': case '=': zoom(1 / 1.15); return true; case '-': zoom(1.15); return true;
        case ' ': case 'Enter': if (document.activeElement && document.activeElement.closest('button')) return false; shutter(); return true;
        default: return false;
      }
    }
    // One finger turns; two move it, and come nearer or go back; the right button of a mouse moves it, too. A press that goes nowhere is meant for whoever stands there.
    const fingers = new Map(); let gap = 0, touch = null;
    el.addEventListener('pointerdown', e => {
      if (!shoot || shoot.stage !== 'aim' || (e.target.closest('button') && !e.target.closest('.hallat-spot')) || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2)) return;
      const spot = e.target.closest('.hallat-spot'); touch = spot && !fingers.size && e.button !== 2 ? { i: marks.indexOf(spot), x: e.clientX, y: e.clientY, at: performance.now() } : null;
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* it has been lifted already */ } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, move: e.pointerType === 'mouse' && e.button === 2 }); gap = 0;
    });
    el.addEventListener('pointermove', e => {
      const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
      if (touch) { if (Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < 9) { f.x = touch.x; f.y = touch.y; return; } touch = null; }
      if (fingers.size === 1) { if (f.move) drag(dx, dy); else swing(dx, dy); return; } if (el.closest('.magnified')) return; drag(dx / fingers.size, dy / fingers.size);
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap > 10 && d > 10 && shoot) { zoom(gap / d); shoot.dist = shoot.want; } gap = d;
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { const t = touch; if (fingers.delete(e.pointerId)) touch = null; gap = 0; if (n === 'pointerup' && t && !touch && performance.now() - t.at < 700) flip(t.i); });
    el.addEventListener('contextmenu', e => { if (shoot && shoot.stage === 'aim') e.preventDefault(); });
    // What is under the finger stays there.
    function drag(dx, dy) { const s = shoot; if (!s || s.stage !== 'aim' || !s.ready) return; const k = width(s) / (frame.clientWidth || 300); s.go.x = s.go.y = 0; shift(s, -dx * k, dy * k); }
    el.addEventListener('wheel', e => { if (!shoot || (e.ctrlKey && el.closest('.magnified'))) return; e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
    renderer.domElement.addEventListener('webglcontextrestored', () => { if (shoot) shoot.dirty = true; });

    // Click. The picture is drawn from exactly what would be sent, so what comes out is what will hang there.
    async function shutter() {
      const s = shoot; if (!s || !s.ready || s.stage !== 'aim') return;
      s.stage = 'click'; fingers.clear(); const inside = home(), l = look(), p = paint(), c = eyeOf(s), of = inside ? (x, z) => plan.toRoom(place.state.level, x, z) : (x, z) => ({ x, z }), at = of(s.spot.x, s.spot.z), from = of(c.x, c.z), to = of(c.tx, c.tz);
      const k = shown(s), sits = k && k.pose !== 'held' ? of(k.x, k.z) : null, cat = k && (sits ? { pose: k.pose, x: mm(sits.x), z: mm(sits.z), yaw: mm(k.yaw) } : { pose: 'held' });
      s.scene = { v: inside ? 1 : 2, ...(cat && { cat }), pose: s.pose, x: mm(at.x), z: mm(at.z), yaw: mm(s.spot.yaw), ...(!inside && { seat: mm(s.spot.seat) }), camera: { x: mm(from.x), y: mm(c.y), z: mm(from.z), tx: mm(to.x), ty: mm(c.ty), tz: mm(to.z) }, flower: l.flower || null, paint: p && p.of ? { of: p.of, colors: (p.colors || []).slice(-p.of) } : null };
      const group = on(s).filter(p => within(bodyAt(s, c, p))), row = p => { const q = of(p.x, p.z); return { pose: p.pose, x: mm(q.x), z: mm(q.z), yaw: mm(turnTo(p.yaw, 0)), seat: mm(p.seat) }; }, about = p => { const k = p.look.paint; return { flower: p.look.flower || null, paint: k && { of: k.of, colors: k.colors } }; };
      if (group.length) s.scene.people = group.map(p => ({ id: p.id, ...row(p), ...about(p) })); hint(null);
      sound.play('shutter'); if (!calm() && flash.animate) flash.animate([{ opacity: 0 }, { opacity: 0.94, offset: 0.16 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' });
      try {
        s.studio.aim(c); const others = s.studio.seen && S.rows ? S.rows(s.studio.seen(), of) : [];
        if (!inside) { s.scene.place = H.backdrop.note(world, s.studio.stage.camera, others); if (!s.scene.place) throw new Error('no place to remember'); } else if (others.length) s.scene.cats = others;
        const full = S.clean({ ...s.scene, cat: cat && { ...cat, kind: s.cat.kind, wear: s.cat.wear }, look: { ...l, paint: s.scene.paint }, people: group.map(p => ({ ...row(p), look: p.look })), ...(inside && { room: place.state }) }); if (!full) throw new Error('not a scene');
        if (!await s.studio.put(full)) { if (shoot !== s) return; throw new Error('no such place'); } if (shoot !== s) return;
        const pic = s.pic = s.studio.picture(FINE) || s.studio.picture(BIG); if (!pic) throw new Error('nothing came back');
        s.at = Date.now(); s.name = H.data.myName() || me.name || tr('anonymous'); s.kept = null; s.paper = null; card.set(s.name, dayOf(s.at)); card.show(pic); words.textContent = tr(keeps() ? 'cameraTell' : 'atelierPhotoTell'); choices(s);
        if (saves()) { clearTimeout(s.timer); s.timer = setTimeout(() => { if (shoot === s && s.pic === pic) paperOf(s); }, SOON); }
        s.stage = 'out'; el.classList.toggle('calm', calm()); step('out'); (bKeep.hidden ? bHang : bKeep).focus({ preventScroll: true });
      } catch (e) { console.error('atelier photo error:', e); if (shoot === s) { s.stage = 'aim'; s.dirty = true; crowd(s); people(s); say(tr('atelierPhotoFailedTake')); } }
    }
    function again() {
      const s = shoot; if (!s || s.stage !== 'out' || s.hanging) return;
      s.stage = 'aim'; s.scene = s.pic = s.paper = s.kept = null; clearTimeout(s.timer); s.dirty = true; crowd(s); people(s); step('aim'); bShot.focus({ preventScroll: true });
    }
    // What can be done with it now. over: trying again makes no sense.
    function choices(s, over = false) {
      const k = keeps(); bKeep.hidden = !k || !!s.kept || over; bHang.hidden = !home() || over || (k && settings.atelierPhotos === false); bHang.classList.toggle('main', !k || !!s.kept); bSave.hidden = !saves(); bAgain.hidden = over;
      bStop.lastElementChild.textContent = tr(s.kept ? 'hallClose' : 'atelierPhotoStop'); for (const b of [bKeep, bHang, bAgain, bStop]) { b.disabled = false; b.removeAttribute('aria-busy'); }
    }
    function waiting(b, text) { bKeep.disabled = bHang.disabled = bAgain.disabled = true; b.setAttribute('aria-busy', 'true'); words.textContent = tr(text); }
    // Into my album. → what was said. As it is remembered in this browser it need not be drawn again there.
    async function putAway(s) {
      if (s.kept) return { ok: true }; const owner = home() ? place.owner.id : null; let r = null;
      try { r = await H.photoData.take(s.scene, { atelier: owner }); } catch (e) { console.error('photo error:', e); }
      if (r && r.ok && r.photo) { s.kept = r.photo; // (Unless the database has left somebody out.)
        const n = o => (o.people || []).length; if (s.pic && n(r.photo.scene) === n(s.scene)) H.backdrop.keep(S.keyOf ? S.keyOf('a', r.photo) : 'a' + r.photo.id, small(s.pic)); try { took(r.photo); } catch (e) { console.error('photo error:', e); } }
      return r && r.ok ? r : { ok: false, reason: (r && r.reason) || 'error' };
    }
    function small(pic) { if (pic.width <= BIG) return pic; const c = H.util.canvas(BIG, BIG), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, BIG, BIG); return c; }
    function refused(s, why, final) { words.textContent = why; choices(s, final); if (final) bStop.focus({ preventScroll: true }); }
    async function keep() {
      const s = shoot; if (!s || s.stage !== 'out' || s.hanging || !s.scene || s.kept) return;
      s.hanging = true; waiting(bKeep, 'cameraKeeping'); const r = await putAway(s); s.hanging = false; const why = tr(KEEP[r.reason] || KEEP.error);
      if (shoot !== s) { say(r.ok ? tr('cameraKept') : why); return; }
      if (!r.ok) { refused(s, why, FINAL.includes(r.reason)); return; }
      sound.play('flower'); words.textContent = tr('cameraKept'); choices(s); (bHang.hidden ? bSave.hidden ? bAgain : bSave : bHang).focus({ preventScroll: true });
    }
    async function hang() {
      const s = shoot; if (!s || s.stage !== 'out' || s.hanging || !s.scene || !home()) return;
      const here = visit, owner = place.owner.id, k = keeps(); s.hanging = true; waiting(bHang, 'atelierPhotoHanging');
      let r = null;
      if (k) { r = await putAway(s); if (r.ok) { try { r = await H.photoData.hang(s.kept.id, owner); } catch (e) { console.error('photo error:', e); r = null; } } else r = { ...r, away: true }; } else try { r = await data.hang(owner, s.scene); } catch (e) { console.error('atelier photo error:', e); }
      s.hanging = false; const open = shoot === s;
      if (r && r.ok) {
        if (k && s.kept && owner === me.id) s.kept.hung = true;       // (the album has this very one)
        if (open) close(); if (visit !== here) return;
        sound.play('flower'); say(tr('atelierPhotoHung'));
        if (r.photo) hung(r.photo); else { read = 0; reading = null; load(!more); }
        return;
      }
      const words1 = r && r.away ? KEEP : WHY, why = (s.kept ? tr('cameraKept') + ' ' : '') + tr(words1[r && r.reason] || words1.error); if (!open) { say(why); return; }
      refused(s, why, !s.kept && !!r && FINAL.includes(r.reason)); if (s.kept && r && FINAL.includes(r.reason)) { bHang.hidden = true; bStop.focus({ preventScroll: true }); }
    }
    // One more on this wall.
    function hung(p) { if (!home() || !p) return; photos = [p, ...photos.filter(k => k.id !== p.id)].slice(0, plan.ALBUM); hangUp(); if (album) page(); }

    // ---- as a picture on this device (js/save-image.js) ----
    // it: { pic, name, at, paper }, the photo just taken or the one in the album
    const paperOf = it => it.paper || (it.paper = Promise.resolve(it.pic).then(pic => { if (!pic) throw new Error('no picture'); return SaveImage.polaroid({ picture: pic, name: it.name, date: new Date(it.at) }); }).catch(e => { it.paper = null; throw e; }));
    async function save(it) {
      if (it.saving) return; it.saving = true;
      try { SaveImage.tell(await SaveImage.save(() => paperOf(it), SaveImage.name('weavo-photo'), { title: tr('cameraSave'), alt: tr('atelierPhotoAlt', { name: it.name }) })); } catch (e) { console.error('photo save error:', e); } finally { it.saving = false; }
    }
    function closeShoot() {
      const s = shoot; shoot = null; clearTimeout(s.timer); fingers.clear(); touch = press = null; hint(null); for (const b of marks) b.style.visibility = 'hidden'; stage.classList.remove('dressing'); if (wall) wall.rest(false); if (s.studio) s.studio.dispose();
      el.classList.remove('on'); H.ui.endDialog(el); hideTimer = setTimeout(() => { if (shoot) return; el.hidden = true; step('aim'); el.classList.remove('ready'); card.show(null); }, calm() ? 0 : FADE);
    }

    // ================= the album =================
    const book = make('section', 'hallp hallap'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), name = make('h2'), body = make('div', 'hallp-body hallap-body'), foot = make('div', 'hallap-foot');
    const view = polaroid(), stand = make('div', 'hallap-stand'), prev = button({ cls: 'h-round', icon: 'prev', label: tr('atelierPhotoPrev') }, () => leaf(-1)), next = button({ cls: 'h-round', icon: 'next', label: tr('atelierPhotoNext') }, () => leaf(1)), nth = make('span', 'hallap-nth h-badge'), none = make('div', 'hallap-none'), empty = make('p', 'h-text');
    const bTake = button({ cls: 'h-btn main', icon: 'camera', text: tr('atelierPhotoTake') }, () => start()), bOff = button({ cls: 'h-btn soft', text: tr('atelierPhotoOff') }, () => takeOff()), bGet = button({ cls: 'h-btn mint', icon: 'save', text: tr('cameraSave') }, () => { if (album && album.out) save(album.out); });
    book.hidden = true; book.tabIndex = -1; name.id = 'hallapTitle'; book.setAttribute('role', 'dialog'); book.setAttribute('aria-modal', 'true'); book.setAttribute('aria-labelledby', 'hallapTitle'); empty.setAttribute('role', 'status'); none.append(icon('camera'), empty);
    head.append(name, nth, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); stand.append(prev, view.el, next); body.append(stand, none); foot.append(bTake, bGet, bOff); sheet.append(head, body, foot); book.append(sheet); mount.append(book);
    let bookTimer = 0, pressed = null, sweep = null;
    // A press beside the sheet closes it: begun and ended there, and no drag.
    book.addEventListener('pointerdown', e => { pressed = e.target === book ? e : null; });
    book.addEventListener('click', e => { if (pressed && e.target === book && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    // A sweep of the finger leafs, too.
    stand.addEventListener('pointerdown', e => { sweep = { x: e.clientX, y: e.clientY }; });
    stand.addEventListener('pointerup', e => { const s = sweep; sweep = null; if (s && Math.abs(e.clientX - s.x) > 44 && Math.abs(e.clientX - s.x) > 1.6 * Math.abs(e.clientY - s.y)) leaf(e.clientX < s.x ? 1 : -1); });

    async function openBoard(id = null) {
      if (album || shoot || !home()) return;
      const mine = album = { id: (photos.find(p => p.id === id) || photos[0] || {}).id || null, turn: 0, off: false, failed: false }; clearTimeout(bookTimer);
      name.textContent = tr('atelierPhotoAlbum'); book.hidden = false; page(); void book.offsetWidth; book.classList.add('on'); sound.play('pop');
      cover(); H.ui.dialog(book, { onEscape: () => close(), onKey: e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return false; leaf(by); return true; } });
      if (reading) { await reading; if (album !== mine) return; }
      if (!read || more || performance.now() - read > STALE) { const ok = await load(true); if (album !== mine) return; mine.failed = !ok; }
      page();
    }
    const at = () => Math.max(0, photos.findIndex(p => p.id === album.id));
    function leaf(by) { if (!album) return; const to = photos[at() + by]; if (!to) return; album.id = to.id; sound.play('step'); page(); }
    async function page() {
      const mine = album, n = photos.length, i = n ? at() : -1, p = photos[i], turn = ++mine.turn, shown = p && mine.shown === p.id; mine.id = p ? p.id : null;
      // (Only of oneself: nobody takes a picture of somebody else home from a wall.)
      stand.hidden = nth.hidden = !p; none.hidden = !!p; bTake.hidden = !photo.can; bOff.hidden = !p || !(place.mine || p.mine); bGet.hidden = !p || !p.mine || !saves(); foot.hidden = bTake.hidden && bOff.hidden && bGet.hidden;
      empty.textContent = p ? '' : tr(read ? (photo.can ? 'atelierPhotoFirst' : 'atelierPhotoNone') : mine.failed ? 'atelierPhotoUnread' : 'atelierPhotoReading');
      if (!p) { mine.shown = null; view.show(null); return; }
      const held = document.activeElement; nth.textContent = `${i + 1} / ${n}`; nth.setAttribute('aria-label', tr('atelierPhotoNth', { n: i + 1, of: n })); prev.disabled = !i; next.disabled = i === n - 1;
      if (held && held.disabled) book.focus({ preventScroll: true });
      if (shown) return;                                             // only the number has changed
      view.set(p.by.name || tr('anonymous'), dayOf(p.at)); view.show(null); mine.shown = p.id; mine.out = null; clearTimeout(mine.timer); wall.forget();
      // Its paper is made when it has been looked at for a moment; pressed before that, right then.
      if (!bGet.hidden) { const out = mine.out = { name: p.by.name || tr('anonymous'), at: p.at || Date.now(), paper: null, get pic() { return out.large || (out.large = wall.big(p, FINE).then(c => { if (!c) out.large = null; return c; })); } }; mine.timer = setTimeout(() => { if (album === mine && mine.out === out) paperOf(out).catch(() => {}); }, LOOKED + 900); }
      const pic = await wall.big(p, BIG); if (album !== mine || mine.turn !== turn && mine.shown !== p.id) return;
      if (pic) view.show(pic);
      const after = photos[at() + 1]; if (after) wall.big(after, BIG);         // the next one is ready when it is wanted
    }
    async function takeOff() {
      const mine = album, p = mine && photos[at()]; if (!p || mine.off) return;
      mine.off = true; bOff.disabled = true;
      try {
        if (!await confirmDialog(tr('atelierPhotoOffAsk'), { title: tr('atelierPhotoOff'), okLabel: tr('atelierPhotoOff') })) return;
        const here = visit; if (!(await data.unhang(p.id)).ok) { say(tr('atelierPhotoOffFailed')); return; }
        if (visit !== here) return;
        const i = photos.findIndex(k => k.id === p.id); photos = photos.filter(k => k.id !== p.id); hangUp(); if (H.backdrop) H.backdrop.forget(S.keyOf ? S.keyOf('w', p) : 'w' + p.id); sound.play('pop');
        if (album === mine) { if (mine.id === p.id) mine.id = (photos[Math.min(i, photos.length - 1)] || {}).id || null; page(); }
      } catch (e) { console.error('atelier photo error:', e); say(tr('atelierPhotoOffFailed')); }
      finally { mine.off = false; bOff.disabled = false; if (album === mine && (document.activeElement === document.body || bOff.hidden)) book.focus({ preventScroll: true }); }
    }
    // on: the camera comes next, and the step back in the browser stays
    function closeAlbum(on) {
      if (wall) wall.forget(); clearTimeout(album.timer); album = null; book.classList.remove('on'); H.ui.endDialog(book); bookTimer = setTimeout(() => { if (!album) { book.hidden = true; view.show(null); } }, calm() ? 0 : FADE);
      if (!on) uncover();
    }

    function close() { if (shoot) { closeShoot(); uncover(); } else if (album) closeAlbum(false); }

    // ================= every frame =================
    function update(dt) {
      if (!place) return;
      const s = shoot;
      if (s && s.ready && s.stage === 'aim') {
        const canvas = renderer.domElement, size = `${canvas.width}x${canvas.height}`; if (size !== s.size) { s.size = size; s.dirty = true; }
        if (press && performance.now() - press.at > 320) push(press.by * dt * 0.75, 0);
        if (Math.abs(s.go.x) + Math.abs(s.go.y) > 2e-3) { const k = calm() ? 1 : 1 - Math.exp(-dt * 13), x = s.go.x * k, y = s.go.y * k; s.go.x -= x; s.go.y -= y; shift(s, x, y); }
        if (s.back) { const p = s.pan, k = calm() ? 1 : 1 - Math.exp(-dt * 8); for (const q of ['x', 'y', 'z']) p[q] = Math.abs(p[q]) < 2e-3 ? 0 : p[q] * (1 - k); if (!p.x && !p.y && !p.z) s.back = false; s.dirty = true; }
        if (s.dirty && s.folk.length) again1(s); if (s.fit && s.dirty) s.want = need(s, s.az, s.up);
        if (s.dirty && (s.pan.x || s.pan.y || s.pan.z || s.folk.length)) holdIn(s);
        const to = Math.max(Math.min(s.want, reach(s, s.az, s.up)), s.folk.length || s.pan.x || s.pan.z ? Math.min(closest(s), reach(s, s.az, s.up)) : 0); if (Math.abs(to - s.dist) > 1e-3) { s.dist = calm() ? to : ease(s.dist, to, 0.22, dt); s.dirty = true; }
        const quick = calm() ? 1 : 1 - Math.exp(-dt * 9), goes = s.dirty && follow(s, quick); if (goes) s.studio.cat(shown(s), calm());
        const m = middle(s), on = Math.hypot(m.x - s.mid.x, m.z - s.mid.z) > 1e-3; if (on) { s.mid = calm() ? m : { x: ease(s.mid.x, m.x, 0.2, dt), z: ease(s.mid.z, m.z, 0.2, dt) }; s.dirty = true; }
        const turning = s.dirty && face(s, quick) | (s.folk.length ? turnAll(s, quick) : 0), moving = s.studio.update(dt);
        if (s.dirty || moving) {
          s.dirty = !!turning || goes; s.studio.place(s.spot); const e = eyeOf(s); s.studio.aim(e);
          const f = frame.getBoundingClientRect(), c = canvas.getBoundingClientRect(); if (f.width > 20) s.studio.screen({ x: f.left - c.left, y: f.top - c.top, side: f.width }); if (s.folk.length) markAll(s, e, f.width);
        }
      }
      if (wall) wall.tick(dt);
    }
    return photo;
  }
})(window.Hall);
