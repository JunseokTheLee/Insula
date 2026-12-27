// Hall.atelierPhoto — polaroids of one's doll in an atelier (2026-12-25): the
// camera, the pictures on the board beside the door, the album. Needs i18n,
// common.js, hall-core.js, hall-atelier-plan.js, hall-atelier-data.js,
// hall-atelier-still.js (which draws every picture), hall-viewer.js (Hall.ui);
// for my cat hall-cat-data.js.
// Styles: css/hall-atelier-photo.css (.hallat, .hallap), on top of the menu's
// sheet (.hallp, css/hall-panels.css). Used by js/hall-atelier.js.
//
//   const photo = Hall.atelierPhoto.create({ THREE, stage, mount, world, actors, settings, sound, say, data, reduced,
//                     cover, uncover, look, paint, pet, askSignIn })
//       mount: #hallPanels · cover, uncover: hall.js's own, one step back in the browser · look() what I wear ·
//       paint() → { of, colors } when my body is filled with paint, or null ·
//       pet() → { kind, wear, x, z, held } my cat when it is with me in this room, or null · askSignIn() for a guest who wants a photo
//   photo.enter({ owner: { id, name }, mine, state, board })   I am in this atelier, or something in it has changed;
//                 board: land.board, userData { w, h } metres, its middle at (0, 0), the pictures at z 0, the room at +z
//   photo.leave()                    everything is let go
//   photo.start()                    the camera, where I stand or sit now. Nothing is kept before "hang it up" is pressed
//   photo.openBoard(id)              the album, at that photo or the newest
//   photo.tap(hit)                   → true for { kind: 'board' }; hit.point, if there is one, says which photo
//   photo.update(dt)                 every frame
//   photo.isOpen · photo.close()     the camera or the album
//   photo.covers                     true: I draw the canvas myself in update(), the hall must not
//   photo.busy                       true: every frame counts
//   photo.can                        photos can be taken here at all (site option atelierPhotos)
//   photo.count                      how many hang here, as far as I know
//
// WHAT IS SENT. Six numbers of the camera, where the doll is, how it stands,
// the flower and the paint; of my cat how it sits, and where: about 300 bytes. Never a picture. What is asked
// for: data.photos(owner, all) once on entering, for the wall; and with all
// when the album is opened, if that first list said there are more (list.more).
//
// MY CAT (2026-12-27, supabase/updates/0107_cat_photos.sql, site option catPhotos) is on the picture when it is with me
// here, unless "With my cat" is switched off: in my arms if I hold it, else beside me on the floor, on whichever side it
// can be seen, never in furniture or in my doll, and in my arms again where there is no such place. As the camera goes
// round it goes after it. Whose cat it is, what kind, what it wears: that the database looks up itself.
"use strict";
(function (H) {
  const { clamp, ease, turnTo, hash, rng } = H.util, { make, icon, button } = H.ui;
  H.atelierPhoto = { create };

  const FADE = 220;                 // as in css/hall-panels.css (.hallp)
  const BIG = 640;                  // px of a photo that is looked at
  const TURN = 0.0062, NOD = 0.0045;             // radians a pixel of dragging turns the camera
  const LOW = 0.03, HIGH = 0.98, NEAR = 1.25;    // radians above the floor; metres from the doll
  const ASKEW = 0.85;               // the doll follows the camera with its face from this far round
  const EYE = 0.64, FACE = 0.80;    // metres: what the camera looks at, and from close by
  const STALE = 60000;              // ms after which the album asks again
  const PAW = 0.21, BESIDE = 1.15;  // metres round a cat that are its own; how far round from the camera it sits beside the doll: a little before it, or its tail is hidden
  const WITH = { __proto__: null, cheer: 'stand' };               // how it sits when I do this; else simply 'sit'
  const PICS = { stand: 'pose-stand', wave: 'pose-wave', cheer: 'pose-cheer', shy: 'pose-shy', sit: 'pose-sit' };
  const WHY = { __proto__: null, signin: 'atelierPhotoSignin', closed: 'atelierPhotoClosed', today: 'atelierPhotoToday', full: 'atelierPhotoFull', off: 'atelierPhotoRest', error: 'atelierPhotoFailed' };
  const FINAL = ['closed', 'today', 'full', 'off'];               // trying the same again makes no sense
  const mm = v => Math.round(v * 1000) / 1000;

  function create({ THREE, stage, mount = stage, world, actors, settings = {}, sound, say, data, reduced = false, cover = () => {}, uncover = () => {}, look = () => actors.me.look, paint = () => null, pet = () => null, askSignIn = null }) {
    const S = H.atelierStill, plan = H.atelierPlan, renderer = world.renderer, calm = () => reduced || H.ui.still();
    let place = null, wall = null, onWall = null, photos = [], read = 0, more = false, reading = null, visit = 0;
    let shoot = null, album = null;
    const photo = {
      enter, leave, start, openBoard, tap, update, close,
      get isOpen() { return !!shoot || !!album; }, get covers() { return !!shoot && shoot.ready; }, get busy() { return !!shoot || (!!album && !!wall && wall.busy); },
      get can() { return !!place && settings.atelierPhotos !== false; }, get count() { return photos.length; },
      debug: { get shoot() { return shoot; }, get album() { return album; }, get wall() { return wall; }, get photos() { return photos; }, get onWall() { return onWall; } },
    };

    // ================= the room I am in =================
    function enter({ owner, mine = false, state, board = null }) {
      const same = !!place && place.owner.id === owner.id;
      if (!same) leave();
      const old = place; place = { owner, mine, state, board };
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
    const bShot = button({ cls: 'hallat-shutter', icon: 'camera', label: tr('atelierPhotoShutter') }, () => shutter());
    const bHang = button({ cls: 'h-btn main', icon: 'heart', text: tr('atelierPhotoHang') }, () => hang()), bAgain = button({ cls: 'h-btn', icon: 'camera', text: tr('atelierPhotoAgain') }, () => again()), bStop = button({ cls: 'h-btn soft', text: tr('atelierPhotoStop') }, () => close());
    el.hidden = true; el.tabIndex = -1; title.id = 'hallatTitle'; el.dataset.stage = 'aim'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hallatTitle');
    const bCat = button({ cls: 'h-tab hallat-pose hallat-cat', icon: 'cat', text: tr('atelierPhotoCat') }, () => withCat()); bCat.hidden = true;
    five.setAttribute('role', 'group'); five.setAttribute('aria-label', tr('atelierPhotoPoses')); words.setAttribute('role', 'status'); flash.setAttribute('aria-hidden', 'true');
    const poseTabs = plan.POSES.map(name => { const b = button({ cls: 'h-tab hallat-pose', icon: PICS[name], text: tr(`atelierPose_${name}`) }, () => take(name)); b.dataset.pose = name; return b; });
    five.append(...poseTabs); poses.append(bCat, five); keys.append(bOut, bShot, bIn); desk.append(poses, keys); mid.append(frame); top.append(title, bClose);
    card.pane.append(dev); print.append(card.el); row.append(bHang, bAgain, bStop); ask.append(words, row); out.append(print, ask); el.append(mid, top, desk, out, flash); mount.append(el);
    out.inert = true;

    let hideTimer = 0;
    async function start() {
      if (shoot || !place || !photo.can) return;
      if (!me.id) { if (askSignIn) { close(); askSignIn(); } else say(tr('atelierPhotoSignin')); return; }
      if (album) closeAlbum(true);
      const a = actors.me, mine = shoot = { ready: false, stage: 'aim', studio: null, pose: 'stand', spot: { x: a.x, z: a.z, yaw: a.yaw, seat: 0 }, seated: null, az: 0, up: 0.22, dist: 3, want: 3, most: 3, dirty: true, turning: false, size: '', scene: null, hanging: false, cat: null, mid: null };
      const k = H.catData && H.catData.photos && H.catData.photos(settings) ? pet() : null; if (k) mine.cat = { ...k, wear: { ...k.wear }, on: true, spot: null };
      bCat.hidden = !mine.cat; clearTimeout(hideTimer); el.hidden = false; step('aim'); bShot.disabled = true; el.classList.remove('ready'); mark(); void el.offsetWidth; el.classList.add('on');
      cover(); H.ui.dialog(el, { onEscape: () => { if (shoot && shoot.stage === 'out') { if (!shoot.hanging) again(); } else close(); }, onKey }); wall.rest(true);
      try {
        mine.studio = S.studio({ THREE, renderer, fine: true });
        const built = mine.studio.room(place.state), dressed = mine.studio.dress(look(), paint()), come = mine.cat ? mine.studio.bring && mine.studio.bring(mine.cat, look().patches) : null, on = a.seat && mine.studio.seatAt(a.seat.x, a.seat.z);
        if (on) { mine.seated = { x: on.x, z: on.z, yaw: on.yaw, seat: on.y || H.SEAT_Y }; mine.spot = { ...mine.seated }; mine.pose = 'sit'; } else keepIn(mine.spot);
        first(mine); mark(); await built; await dressed; const there = await come; if (shoot !== mine) return; if (mine.cat && !there) { mine.cat = null; bCat.hidden = true; mine.mid = middle(mine); }
        mine.studio.pose(mine.pose, mine.spot, true); if (mine.cat) mine.studio.cat(shown(mine), true); mine.ready = true; mine.dirty = true; bShot.disabled = false; el.classList.add('ready'); stage.classList.add('dressing');      // nothing of the hall's own over the picture
      } catch (e) { console.error('atelier photo error:', e); if (shoot === mine) { close(); say(tr('atelierPhotoFailedTake')); } }
    }
    function step(name) { el.dataset.stage = name; out.inert = name !== 'out'; desk.inert = bClose.inert = name === 'out'; }
    const half = () => { const s = plan.size(place.state.level); return { x: s.w / 2, z: s.d / 2 }; };
    function keepIn(p) { const b = half(); p.x = clamp(p.x, -b.x + 0.3, b.x - 0.3); p.z = clamp(p.z, -b.z + 0.3, b.z - 0.3); }
    // From where most of the room lies behind the doll and nothing stands before it, rather from the door than from elsewhere.
    // With a cat from where there is a place for it; one on my lap is best seen from the front.
    function first(s) {
      const b = half(); s.most = s.studio.open ? Math.max(3.4, Math.hypot(b.x, b.z) * 1.7) : 9;
      const front = s.seated ? s.seated.yaw + Math.PI : 0; let best = -99;
      for (const off of [0.3, -0.3, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, ...(s.seated ? [] : [2.3, -2.3, 2.9])]) for (const up of [0.22, 0.5]) {
        const az = turnTo(front + off, 0), near = s.cat && !s.cat.held ? beside(s, az, up) : null, cat = s.cat && { ...s.cat, spot: near }, r = begin(s, az, up), eye = eyeOf({ ...s, cat, mid: null, az, up, dist: r }), behind = Math.min(5, indoors(s, az + Math.PI, 0)), worth = r + behind * 0.35 - Math.abs(off) * 0.25 - up * 1.2 - (r > indoors(s, az, up) ? 0.3 : 0) - (s.studio.hidden(s.spot, eye) ? 2 : 0) - (s.cat && !s.cat.held && !near ? 1.2 : 0) - (s.cat && s.seated && !near ? Math.abs(off) * 0.6 : 0); if (worth > best) { best = worth; s.az = az; s.up = up; }
      }
      s.want = s.dist = begin(s, s.az, s.up); face(s, 1, true); settle(s); s.mid = middle(s);
    }

    // ---- my cat ----
    // As the studio should show it. Without a place for it on the floor it is in my arms.
    const shown = s => (!s.cat || !s.cat.on ? null : s.cat.held || !s.cat.spot ? { pose: 'held' } : { pose: WITH[s.pose] || 'sit', ...s.cat.spot });
    // A place beside the doll that the camera sees, on the side the cat is on by itself if both will do.
    function beside(s, az, up) {
      const b = half(), eye = { x: s.spot.x + Math.sin(az) * 2.8 * Math.cos(up), y: EYE + Math.sin(up) * 2.8, z: s.spot.z + Math.cos(az) * 2.8 * Math.cos(up) }, now = s.cat.spot || s.cat, was = turnTo(Math.atan2(now.x - s.spot.x, now.z - s.spot.z), az); let best = null, most = -99;
      for (const far of s.spot.seat ? [0.7, 0.82, 0.96, 1.1] : [0.64, 0.74, 0.86]) for (const round of [BESIDE, 1.4, 0.95, 1.65, 1.9]) for (const q of [1, -1]) {
        const x = s.spot.x + Math.sin(az + q * round) * far, z = s.spot.z + Math.cos(az + q * round) * far, worth = -(far - 0.64) * 2 - Math.abs(round - BESIDE) + (q * was > 0 ? 0.35 : 0);
        if (worth <= most || Math.abs(x) > b.x - PAW || Math.abs(z) > b.z - PAW || !s.studio.free(x, z, PAW) || s.studio.hidden({ x, z }, eye, 0.12)) continue;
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
      const c = shown(s), k = c && c.pose !== 'held' ? 0.38 * clamp((s.dist - 1.4) / 1.1, 0, 1) : 0; return { x: s.spot.x + (k && (c.x - s.spot.x) * k), z: s.spot.z + (k && (c.z - s.spot.z) * k) };
    }
    // At first it stays in the room, if there is space for all of the doll: from outside one sees the edge of the floor.
    const begin = (s, az, up) => Math.min(3.1, Math.max(2.7, indoors(s, az, up)), reach(s, az, up));
    function indoors(s, az, up) {
      const b = half(), m = s.mid || s.spot, c = Math.cos(up), dx = Math.sin(az) * c, dz = Math.cos(az) * c; let r = 99;
      if (dx) r = Math.min(r, ((dx > 0 ? b.x : -b.x) - m.x) / dx - 0.25 / Math.abs(dx)); if (dz) r = Math.min(r, ((dz > 0 ? b.z : -b.z) - m.z) / dz - 0.25 / Math.abs(dz));
      return r;
    }
    // How far away the camera can be in that direction: as far as it likes where walls make way for it, else up to the wall.
    function reach(s, az, up) {
      let r = (plan.H_WALL - 0.12 - EYE) / Math.max(1e-3, Math.sin(up));
      if (!s.studio.open) r = Math.min(r, indoors(s, az, up));
      return clamp(r, 0.8, s.most);
    }
    // It looks into the camera, and turns after it when it goes too far round. On a chair it stays as the chair stands.
    function face(s, k = 1, now = false) {
      if (s.spot.seat) return false;
      const to = s.az + Math.PI, off = turnTo(to, s.spot.yaw), want = now ? to - 0.22 : Math.abs(off) > ASKEW ? to - Math.sign(off) * ASKEW : s.spot.yaw, d = turnTo(want, s.spot.yaw);
      if (Math.abs(d) < 1e-3) return false;
      s.spot.yaw = turnTo(s.spot.yaw + d * k, 0); return true;
    }
    function eyeOf(s) {
      const c = Math.cos(s.up), y = EYE + (FACE - EYE) * clamp(2.4 - s.dist, 0, 1) + s.spot.seat * 0.55;
      const m = s.mid || middle(s); return { x: m.x + Math.sin(s.az) * c * s.dist, y: Math.max(0.1, y + Math.sin(s.up) * s.dist), z: m.z + Math.cos(s.az) * c * s.dist, tx: m.x, ty: y, tz: m.z };
    }
    function mark() { for (const b of poseTabs) b.setAttribute('aria-pressed', String(!!shoot && b.dataset.pose === shoot.pose)); bCat.setAttribute('aria-pressed', String(!!shoot && !!shoot.cat && shoot.cat.on)); }
    function take(name) {
      const s = shoot; if (!s || s.stage !== 'aim' || s.pose === name) return; s.pose = name; mark(); sound.play('pop', 0.6);
      // Off the chair to stand, and back onto it for anything else.
      if (s.seated) {
        if (name === 'stand') Object.assign(s.spot, before(s), { seat: 0 });
        else if (!s.spot.seat) Object.assign(s.spot, s.seated);
      }
      if (s.cat && !s.cat.held && (!s.cat.spot || Math.hypot(s.cat.spot.x - s.spot.x, s.cat.spot.z - s.spot.z) < 0.6 || s.seated)) settle(s);
      if (s.ready) { s.studio.pose(name, s.spot, false); if (s.cat) s.studio.cat(shown(s), calm()); } s.dirty = true;
    }
    // Where it steps to from the chair: before it, or beside it when something is in the way.
    function before(s) {
      let first = null;
      for (const far of [0.58, 0.8]) for (const off of [0, 0.7, -0.7, 1.5, -1.5]) { const f = H.util.forward(s.seated.yaw + off), p = { x: s.seated.x + f.x * far, z: s.seated.z + f.z * far }; keepIn(p); first = first || p; if (s.studio.free(p.x, p.z)) return p; }
      return first;
    }
    function zoom(k) { const s = shoot; if (!s || s.stage !== 'aim') return; s.want = clamp(s.want * k, NEAR, Math.max(NEAR, reach(s, s.az, s.up))); if (calm()) s.dist = s.want; s.dirty = true; }
    function swing(dx, dy) { const s = shoot; if (!s || s.stage !== 'aim') return; s.az = turnTo(s.az - dx * TURN, 0); s.up = clamp(s.up + dy * NOD, LOW, HIGH); s.dirty = true; }
    function onKey(e) {
      if (!shoot || shoot.stage !== 'aim') return false; const far = 24;
      switch (e.key) {
        case 'ArrowLeft': swing(-far, 0); return true; case 'ArrowRight': swing(far, 0); return true; case 'ArrowUp': swing(0, far); return true; case 'ArrowDown': swing(0, -far); return true;
        case '+': case '=': zoom(1 / 1.15); return true; case '-': zoom(1.15); return true;
        case ' ': case 'Enter': if (document.activeElement && document.activeElement.closest('button')) return false; shutter(); return true;
        default: return false;
      }
    }
    // One finger turns, two come nearer or go back.
    const fingers = new Map(); let gap = 0;
    el.addEventListener('pointerdown', e => {
      if (!shoot || shoot.stage !== 'aim' || e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* it has been lifted already */ } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0;
    });
    el.addEventListener('pointermove', e => {
      const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
      if (fingers.size === 1) { swing(dx, dy); return; }
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap > 10 && d > 10 && shoot && !el.closest('.magnified')) { zoom(gap / d); shoot.dist = shoot.want; } gap = d;
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { fingers.delete(e.pointerId); gap = 0; });
    el.addEventListener('wheel', e => { if (!shoot || (e.ctrlKey && el.closest('.magnified'))) return; e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
    renderer.domElement.addEventListener('webglcontextrestored', () => { if (shoot) shoot.dirty = true; });

    // Click. The picture is drawn from exactly what would be sent, so what comes out is what will hang there.
    async function shutter() {
      const s = shoot; if (!s || !s.ready || s.stage !== 'aim') return;
      s.stage = 'click'; fingers.clear(); const { level } = place.state, l = look(), p = paint(), c = eyeOf(s), at = plan.toRoom(level, s.spot.x, s.spot.z), from = plan.toRoom(level, c.x, c.z), to = plan.toRoom(level, c.tx, c.tz);
      const k = shown(s), sits = k && k.pose !== 'held' ? plan.toRoom(level, k.x, k.z) : null, cat = k && (sits ? { pose: k.pose, x: mm(sits.x), z: mm(sits.z), yaw: mm(k.yaw) } : { pose: 'held' });
      s.scene = { ...(cat && { cat }), pose: s.pose, x: mm(at.x), z: mm(at.z), yaw: mm(s.spot.yaw), camera: { x: mm(from.x), y: mm(c.y), z: mm(from.z), tx: mm(to.x), ty: mm(c.ty), tz: mm(to.z) }, flower: l.flower || null, paint: p && p.of ? { of: p.of, colors: (p.colors || []).slice(-p.of) } : null };
      sound.play('shutter'); if (!calm() && flash.animate) flash.animate([{ opacity: 0 }, { opacity: 0.94, offset: 0.16 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' });
      try {
        const full = S.clean({ v: 1, ...s.scene, cat: cat && { ...cat, kind: s.cat.kind, wear: s.cat.wear }, look: { ...l, paint: s.scene.paint }, room: place.state }); if (!full) throw new Error('not a scene');
        await s.studio.put(full); if (shoot !== s) return;
        const pic = s.studio.picture(BIG); if (!pic) throw new Error('nothing came back');
        card.set(H.data.myName() || me.name || tr('anonymous'), dayOf(Date.now())); card.show(pic); words.textContent = tr('atelierPhotoTell'); bHang.hidden = bAgain.hidden = false; for (const b of [bHang, bAgain, bStop]) b.disabled = false;
        s.stage = 'out'; el.classList.toggle('calm', calm()); step('out'); bHang.focus({ preventScroll: true });
      } catch (e) { console.error('atelier photo error:', e); if (shoot === s) { s.stage = 'aim'; s.dirty = true; say(tr('atelierPhotoFailedTake')); } }
    }
    function again() {
      const s = shoot; if (!s || s.stage !== 'out' || s.hanging) return;
      s.stage = 'aim'; s.scene = null; s.dirty = true; step('aim'); bShot.focus({ preventScroll: true });
    }
    async function hang() {
      const s = shoot; if (!s || s.stage !== 'out' || s.hanging || !s.scene) return;
      const here = visit; s.hanging = true; bHang.disabled = bAgain.disabled = true; bHang.setAttribute('aria-busy', 'true'); words.textContent = tr('atelierPhotoHanging');
      let r = null; try { r = await data.hang(place.owner.id, s.scene); } catch (e) { console.error('atelier photo error:', e); }
      bHang.removeAttribute('aria-busy'); s.hanging = false; const open = shoot === s;
      if (r && r.ok) {
        if (open) close(); if (visit !== here) return;
        sound.play('flower'); say(tr('atelierPhotoHung'));
        if (r.photo) { photos = [r.photo, ...photos.filter(p => p.id !== r.photo.id)].slice(0, plan.ALBUM); hangUp(); } else { read = 0; reading = null; load(!more); }
        return;
      }
      const why = tr(WHY[r && r.reason] || WHY.error); if (!open) { say(why); return; }
      words.textContent = why; bAgain.disabled = bHang.disabled = false; if (r && FINAL.includes(r.reason)) { bHang.hidden = bAgain.hidden = true; bStop.focus({ preventScroll: true }); }
    }
    function closeShoot() {
      const s = shoot; shoot = null; fingers.clear(); stage.classList.remove('dressing'); if (wall) wall.rest(false); if (s.studio) s.studio.dispose();
      el.classList.remove('on'); H.ui.endDialog(el); hideTimer = setTimeout(() => { if (shoot) return; el.hidden = true; step('aim'); el.classList.remove('ready'); card.show(null); }, calm() ? 0 : FADE);
    }

    // ================= the album =================
    const book = make('section', 'hallp hallap'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), name = make('h2'), body = make('div', 'hallp-body hallap-body'), foot = make('div', 'hallap-foot');
    const view = polaroid(), stand = make('div', 'hallap-stand'), prev = button({ cls: 'h-round', icon: 'prev', label: tr('atelierPhotoPrev') }, () => leaf(-1)), next = button({ cls: 'h-round', icon: 'next', label: tr('atelierPhotoNext') }, () => leaf(1)), nth = make('span', 'hallap-nth h-badge'), none = make('div', 'hallap-none'), empty = make('p', 'h-text');
    const bTake = button({ cls: 'h-btn main', icon: 'camera', text: tr('atelierPhotoTake') }, () => start()), bOff = button({ cls: 'h-btn soft', text: tr('atelierPhotoOff') }, () => takeOff());
    book.hidden = true; book.tabIndex = -1; name.id = 'hallapTitle'; book.setAttribute('role', 'dialog'); book.setAttribute('aria-modal', 'true'); book.setAttribute('aria-labelledby', 'hallapTitle'); empty.setAttribute('role', 'status'); none.append(icon('camera'), empty);
    head.append(name, nth, button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); stand.append(prev, view.el, next); body.append(stand, none); foot.append(bTake, bOff); sheet.append(head, body, foot); book.append(sheet); mount.append(book);
    let bookTimer = 0, pressed = null, sweep = null;
    // A press beside the sheet closes it: begun and ended there, and no drag.
    book.addEventListener('pointerdown', e => { pressed = e.target === book ? e : null; });
    book.addEventListener('click', e => { if (pressed && e.target === book && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    // A sweep of the finger leafs, too.
    stand.addEventListener('pointerdown', e => { sweep = { x: e.clientX, y: e.clientY }; });
    stand.addEventListener('pointerup', e => { const s = sweep; sweep = null; if (s && Math.abs(e.clientX - s.x) > 44 && Math.abs(e.clientX - s.x) > 1.6 * Math.abs(e.clientY - s.y)) leaf(e.clientX < s.x ? 1 : -1); });

    async function openBoard(id = null) {
      if (album || shoot || !place) return;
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
      stand.hidden = nth.hidden = !p; none.hidden = !!p; bTake.hidden = !photo.can; bOff.hidden = !p || !(place.mine || p.mine); foot.hidden = bTake.hidden && bOff.hidden;
      empty.textContent = p ? '' : tr(read ? (photo.can ? 'atelierPhotoFirst' : 'atelierPhotoNone') : mine.failed ? 'atelierPhotoUnread' : 'atelierPhotoReading');
      if (!p) { mine.shown = null; view.show(null); return; }
      const held = document.activeElement; nth.textContent = `${i + 1} / ${n}`; nth.setAttribute('aria-label', tr('atelierPhotoNth', { n: i + 1, of: n })); prev.disabled = !i; next.disabled = i === n - 1;
      if (held && held.disabled) book.focus({ preventScroll: true });
      if (shown) return;                                             // only the number has changed
      view.set(p.by.name || tr('anonymous'), dayOf(p.at)); view.show(null); mine.shown = p.id; wall.forget();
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
        const i = photos.findIndex(k => k.id === p.id); photos = photos.filter(k => k.id !== p.id); hangUp(); sound.play('pop');
        if (album === mine) { if (mine.id === p.id) mine.id = (photos[Math.min(i, photos.length - 1)] || {}).id || null; page(); }
      } catch (e) { console.error('atelier photo error:', e); say(tr('atelierPhotoOffFailed')); }
      finally { mine.off = false; bOff.disabled = false; if (album === mine && (document.activeElement === document.body || bOff.hidden)) book.focus({ preventScroll: true }); }
    }
    // on: the camera comes next, and the step back in the browser stays
    function closeAlbum(on) {
      if (wall) wall.forget(); album = null; book.classList.remove('on'); H.ui.endDialog(book); bookTimer = setTimeout(() => { if (!album) { book.hidden = true; view.show(null); } }, calm() ? 0 : FADE);
      if (!on) uncover();
    }

    function close() { if (shoot) { closeShoot(); uncover(); } else if (album) closeAlbum(false); }

    // ================= every frame =================
    function update(dt) {
      if (!place) return;
      const s = shoot;
      if (s && s.ready && s.stage === 'aim') {
        const canvas = renderer.domElement, size = `${canvas.width}x${canvas.height}`; if (size !== s.size) { s.size = size; s.dirty = true; }
        const to = Math.min(s.want, reach(s, s.az, s.up)); if (Math.abs(to - s.dist) > 1e-3) { s.dist = calm() ? to : ease(s.dist, to, 0.22, dt); s.dirty = true; }
        const quick = calm() ? 1 : 1 - Math.exp(-dt * 9), goes = s.dirty && follow(s, quick); if (goes) s.studio.cat(shown(s), calm());
        const m = middle(s), on = Math.hypot(m.x - s.mid.x, m.z - s.mid.z) > 1e-3; if (on) { s.mid = calm() ? m : { x: ease(s.mid.x, m.x, 0.2, dt), z: ease(s.mid.z, m.z, 0.2, dt) }; s.dirty = true; }
        const turning = s.dirty && face(s, quick), moving = s.studio.update(dt);
        if (s.dirty || moving) {
          s.dirty = turning || goes; s.studio.place(s.spot); s.studio.aim(eyeOf(s));
          const f = frame.getBoundingClientRect(), c = canvas.getBoundingClientRect(); if (f.width > 20) s.studio.screen({ x: f.left - c.left, y: f.top - c.top, side: f.width });
        }
      }
      if (wall) wall.tick(dt);
    }
    return photo;
  }
})(window.Hall);
