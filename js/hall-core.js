// The exhibition hall (/{lang}/hall, 2026-12-24): what every hall file shares —
// the namespace, the measurements they agree on, and small helpers. Loaded
// first; no dependencies.
//
// WHAT THE HALL IS. One full-screen 3D page. Every visitor is a small doll
// that walks round a sunlit room, stands in front of artworks (whose colours
// soak into its body), sits on benches, eats and shares snacks, greets the
// others and leaves flowers. Artists with `hallArtistRoomMin` public works or
// more (3) have a room of their own; everybody else hangs in the main room.
// Members see each other live, and guests see everybody without ever being told who it is
// (js/hall-together.js). Items for the doll come from the
// two games (js/item-reward.js).
//
// HOW IT IS BUILT. Classic scripts, one job each, every one of them adding a
// single property to window.Hall and calling the others only through the
// functions listed here. No ES imports between them: /js/* is cached for a
// year and only the ?v= in the page's <script> tags busts it.
//
//   Hall.data     hall-data.js     artworks -> rooms, my character, my items, flowers (Supabase)
//   Hall.pace     hall-pace.js     a lighter hall for a phone that cannot keep up, by itself (used by hall-world.js)
//   Hall.dori     hall-dori.js        the stone figure that stands somewhere else every day and is never seen moving
//   Hall.folkPlan hall-folk-plan.js  the people who live here: the agreement on Hall.folk (what they do all day), .folkBody,
//                                    .folkLines, .folkTalk and .folkData (hall-folk*.js)
//   Hall.picnic   hall-picnic.js     a picnic on the grass: the mat, who sits at it, and the cats that come (hall-picnic-plan.js)
//   Hall.talePlan hall-tale-plan.js  neighbours' cats, tales in two halves, small favours: the agreement on .neighbours,
//                                    .neighbourData, .taleData, .folkTales and .folkFavours
//   Hall.workshopPlan hall-workshop-plan.js  the little workshop in the garden and Bopul: the agreement on .workshop,
//                                    .workshopData, .workshopTent and .workshopTable
//   Hall.shopsPlan    hall-shops-plan.js     the two shops by the sea: the agreement on .shops, .shopData, .basket,
//                     .shopStalls, .shopGoods and .shopFurniture
//   Hall.picnicPlan   hall-picnic-plan.js    the picnic and the other four people of the village: the agreement on .picnic,
//                     .picnicThings and .dori
//   Hall.waterPlan    hall-water-plan.js     the water fight in the garden: the agreement on .water, .waterGame, .waterShow, .waterUi
//                     and .waterCat (hall-water*.js)
//   Hall.drawPlan     hall-draw-plan.js      drawing one's own pictures, and the gallery in the village: the agreement on .draw, .drawInk,
//                     .drawPad, .drawView, .drawRoom and .drawData (hall-draw*.js)
//   Hall.trail    hall-trail.js    the way a visitor walked: packed by one side, played back by the other
//   Hall.net      hall-net.js      who else is in the room, live (Supabase Realtime)
//   Hall.together hall-together.js  members and guests as one: what everybody uses instead of Hall.net
//   Hall.world    hall-world.js    room, light, frames, doors, benches; camera, walking input, collisions
//   Hall.doll     hall-doll.js     the character and everything its body does
//   Hall.items    hall-items.js    3D models of the wearables, snacks and cat treats in hall-catalog.js
//                 hall-items2.js   more of them: what goes on the wrists, the hands, round the waist and on the back
//   Hall.catBody  hall-cat-body.js what a cat looks like and how it moves: twelve kinds (js/hall-cat-plan.js)
//   Hall.catNose  hall-cat-nose.js my own cat scents the parcels of Hall.treasure and goes ahead to them
//   Hall.catPals  hall-cat-pals.js the cats of two who stand near one another touch noses and play
//   Hall.workshop hall-workshop.js   going up to the little workshop's table; what lies in the grass round it
//   Hall.neighbours hall-neighbours.js the cats of members who are not here, out for a stroll
//   Hall.catWear  hall-cat-wear.js what a cat can wear, for hall-cat-body.js alone
//   Hall.cats     hall-cat.js      a few cats that wander from room to room, rest, nap, eat treats and are stroked
//   Hall.catFruits hall-cat-fruits.js my cat fetches ripe picture fruits from my plants once a day; its other files: js/hall-cat-plan.js
//   Hall.flowers  hall-flowers.js  flowers standing under the artworks
//   Hall.powers   hall-treasure.js what a snack helps with meanwhile; Hall.treasure: the little parcels it lets one find
//   Hall.stay     hall-stay.js     the surprise boxes for whoever has spent a while here today
//   Hall.backdrop hall-backdrop.js rooms, the garden and the village as they were, for photos (js/hall-photo-plan.js)
//   Hall.window   hall-window.js   the arched windows and the moving sea outside (used by hall-world.js)
//   Hall.ships    hall-ships.js    a small ship now and then, on that sea and in the garden's bay (used by hall-window.js)
//   Hall.intro    hall-intro.js    whose room it is, lettered on the wall; the hall's own words in the first main room (used by hall-world.js)
//   Hall.viewer   hall-viewer.js   an artwork filling the screen, the artist's words below
//   Hall.closet   hall-closet.js   dressing the doll; its portrait as profile picture
//   Hall.panels   hall-panels.js   menu, list of rooms, my snacks and the cat's treats
//   Hall.join     hall-join.js     the cards that ask a guest to sign in, and the welcome present
//   Hall.sound    hall-sound.js    music, the sea, small sounds
//   Hall.bites    hall-bites.js    what eating each snack sounds like (used by hall-sound.js)
//   Hall.sparks   hall-sparks.js   the clover or heart that lights up between two who are close
//   Hall.patches  hall-patches.js  the pieces of artworks sewn onto the body
//   Hall.treats   hall-treats.js   what a snack does once it is eaten up, for five minutes: a path of flowers, a kitten that comes
//                                  along, riding on a cloud…; its models: hall-treat-models.js
//   Hall.magic    hall-magic.js    the words for it, and the sticker that shows how much of it is left
//   Hall.actors   hall-actors.js   where everybody stands and what they are doing
//   Hall.clouds   hall-clouds.js   the garden's clouds that change their shape, into animals too (used by hall-garden-land.js)
//   Hall.gift     hall-gift.js     giving somebody a present, and the card with one that has arrived
//   Hall.giftbox  hall-giftbox.js  the box for presents in an artist's room, and by the door of an atelier
//   Hall.greet    hall-greet.js    waving to somebody, and the names that are seen for a moment then
//   Hall.hands    hall-hands.js    two members walk hand in hand: one leads, the other follows
//   Hall.spot     hall-spot.js     two before the same picture show each other the place in it that they love
//   Hall.FEELINGS hall-feelings.js  what can be said with one press, and who does what then
//   Hall.feel     hall-feel.js     saying it and hearing it: the bubble over a doll's head
//   Hall.feelTray hall-feel-tray.js  the button for it, and the tray it opens
//   Hall.jump     hall-jump.js     the space bar and a tap on one's own doll: a jump
//   Hall.dance    hall-dance.js    dancing, alone or together: the beat, the steps, who dances with whom
//   Hall.xmas     hall-xmas.js     the Christmas tree in the garden (used by hall-garden-land.js); Hall.christmas below: is it Christmas?
//   Hall.steps    hall-steps.js    how far guests get, counted; the only one that is loaded before this file
//   Hall.guide    hall-guide.js    being shown around: one thing at a time, tried out, with a finger that points at it
//   Hall.first    hall-first.js    the first steps of a guest who touches nothing: their doll strolls to a few pictures by itself
//   Hall.garden…, Hall.plants      the garden everybody grows together: hall-garden-plan.js says who does what
//   (nothing)     hall.js          boots the page and joins all of the above
//
// COORDINATES. three.js: metres, y up, floor at y = 0. A heading (`yaw`) is a
// rotation about y with yaw 0 looking along -z, like three.js cameras:
//   forward = (-sin yaw, -cos yaw) in (x, z).    Hall.util.forward(yaw)
// A doll, a cat and a snack all FACE -z in their own space.
"use strict";
window.Hall = window.Hall || {};

(function (H) {
  // ---------- the doll's proportions ----------
  // Agreed by hall-doll.js (which builds the body) and hall-items.js (which
  // builds what goes on it). Models must read these numbers, not repeat them.
  //   head   an ellipsoid; hats and glasses are built round ITS centre
  //   eye    two small dark ovals, with a small coral oval below and outside
  //          each. That is the whole face, and everybody has the same one:
  //          people are told apart by the colours of the body and by what
  //          they wear (the site owner's decision, 2026-12-24).
  //   neck   a ring; bow ties and scarves are built round its centre
  //   body   a plump egg on two short legs, neither a girl's nor a boy's and
  //          never a skirt: body.at(y) is how far it reaches out at height y
  //   hand   where a snack is held; built round the grip, standing up along +y
  //   arm    one long egg, leaning out by `turn` radians. hand and wrist are two
  //          places on it: x is the right one's, the left one's is -x. What goes
  //          there is built with y up the arm, toward the shoulder, 0 = that
  //          place, and hand.at(y), wrist.at(y) = how far the skin reaches out
  //          there: [to either side, to the front and back]
  //   waist  a ring where the trousers end; waist.at(y) = the body's radius y above it
  //   back   the neck's ring again, for what hangs down the back: not lower than
  //          `hem` and not further round to the sides than `wide`
  const EGG = [[0.125, 0], [0.128, 0.100], [0.140, 0.165], [0.165, 0.215], [0.205, 0.255], [0.260, 0.283], [0.320, 0.292], [0.380, 0.287],
    [0.440, 0.272], [0.500, 0.250], [0.560, 0.224], [0.600, 0.204], [0.640, 0.173], [0.680, 0.122], [0.700, 0]];
  const bodyAt = y => {
    const i = EGG.findIndex(p => p[0] >= y); if (i <= 0) return i ? 0 : EGG[0][1];
    const [y0, r0] = EGG[i - 1], [y1, r1] = EGG[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  };
  const ARM = Object.freeze({ x: 0.27, y: 0.46, turn: 0.45, rx: 0.084, ry: 0.165, rz: 0.095 }), HAND = 0.1045, WRIST = 0.055;
  const upArm = (d, more) => Object.freeze({ x: ARM.x + d * Math.sin(ARM.turn), y: ARM.y - d * Math.cos(ARM.turn), turn: ARM.turn, ...more,      // d: metres down from the middle of the arm
    at: y => { const k = Math.sqrt(Math.max(0, 1 - ((y - d) / ARM.ry) ** 2)); return [ARM.rx * k, ARM.rz * k]; } });
  H.RIG = Object.freeze({
    head: Object.freeze({ y: 0.90, rx: 0.41, ry: 0.355, rz: 0.372 }),
    eye: Object.freeze({ x: 0.13, y: -0.02, z: -0.348 }),      // relative to the head's centre
    neck: Object.freeze({ y: 0.60, r: 0.225 }),
    body: Object.freeze({ bottom: 0.12, top: 0.70, r: 0.292, cut: Object.freeze(EGG.map(Object.freeze)), at: bodyAt }),
    arm: ARM, hand: upArm(HAND, { tip: HAND - ARM.ry }), wrist: upArm(HAND - WRIST),      // the hand ends at y = tip
    waist: Object.freeze({ y: 0.315, r: bodyAt(0.315), at: y => bodyAt(0.315 + y) }),
    back: Object.freeze({ y: 0.60, r: 0.225, hem: -0.45, wide: 1.05 }),
    height: 1.26,
  });
  // Where something can be worn, one thing in each place: the slots of hall-catalog.js, and the names in a look.
  H.WEAR = Object.freeze(['head', 'face', 'neck', 'bracelet', 'watch', 'hands', 'waist', 'back']);
  // The colour of its head, arms, feet and tail: only these, and only the key is stored and sent ('cream' is how it
  // always was). Named after colours, never after people. The cheeks go along so that they can be seen on each of
  // them; the eyes are the same for everybody, so the darkest is still lighter than they are.
  H.SKINS = Object.freeze([
    ['milk', '#fffaf2', '#ffb3a0', '우유색', 'Milk white'], ['cream', '#ffefd7', '#ffac92', '크림색', 'Cream'],
    ['peach', '#ffe0c9', '#ff9f86', '연한 복숭아색', 'Pale peach'], ['apricot', '#fbd0ab', '#f98f74', '살구색', 'Apricot'],
    ['sand', '#eec59d', '#f3866b', '모래색', 'Sand'], ['honey', '#e0b182', '#ee7a5e', '꿀색', 'Honey'],
    ['caramel', '#cf9a6e', '#ea7257', '캐러멜색', 'Caramel'], ['tan', '#bd865f', '#ea7359', '연한 갈색', 'Light brown'],
    ['chestnut', '#aa7452', '#ee7e65', '밤색', 'Chestnut'], ['brown', '#976549', '#f0866e', '짙은 갈색', 'Deep brown'],
  ].map(([key, color, cheek, ko, en]) => Object.freeze({ key, color, cheek, ko, en })));
  H.cleanSkin = key => (typeof key === 'string' && H.SKINS.some(s => s.key === key) ? key : 'cream');
  // Colours pile up in the body from the feet, two for every picture looked
  // at: this many fit, oldest on top. (hall_save_character allows as many.)
  H.MAX_COLORS = 14;
  // Bench seats: the height of the wood above the floor.
  H.SEAT_Y = 0.42;
  // Pieces of artworks sewn onto the body (js/hall-patches.js), the newest
  // last, one of an artwork. Written 'artwork.x.y.size': the place somebody
  // pressed and how much of the picture, in hundredths of its width, its
  // height and its shorter side. Only where it is, never a picture: what is
  // worn can be nothing but an artwork that hangs in the hall.
  H.MAX_PATCHES = 5;
  H.cleanPatches = list => {
    const out = [], had = new Set();
    for (const s of (Array.isArray(list) ? list.slice(-40) : []).reverse()) {
      const m = typeof s === 'string' ? /^([1-9]\d{0,11})\.(\d{1,3})\.(\d{1,3})\.(\d{1,2})$/.exec(s) : null;
      if (!m || had.has(m[1]) || m[2] > 100 || m[3] > 100 || m[4] < 10 || m[4] > 60) continue;
      had.add(m[1]); out.unshift(s); if (out.length === H.MAX_PATCHES) break;
    }
    return out;
  };
  // Whether things can be given away, by the site options: hall.js, the ground plan and the help all ask this one.
  H.presents = s => !!s && s.hallGiftEnabled === true && s.hallItemsEnabled !== false;
  // …and furniture among them (supabase/updates/0132_gift_furniture.sql).
  H.furnitureGifts = s => H.presents(s) && s.giftFurniture === true && s.atelierEnabled === true;
  // Whether people can wave to one another and names are seen for a moment (js/hall-greet.js).
  H.namesShown = s => !!s && s.hallNamesEnabled !== false && s.hallShareEnabled !== false;
  // Whether it is Christmas in the hall and the garden (js/hall-xmas.js), by the site options: switched on, and up to the
  // end of the day hallChristmasUntil (YYYY-MM-DD) in Korea, for everybody at the same moment. A date that is none means
  // no. The database answers the same question the same way: hall_christmas_on(), supabase/updates/0068_christmas.sql.
  H.christmas = (s, now = Date.now()) => {
    const m = s && s.hallChristmas === true && /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s.hallChristmasUntil || '').trim()); if (!m) return false;
    const day = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); if (day.getUTCMonth() !== m[2] - 1 || day.getUTCDate() !== +m[3]) return false;
    return now < day.getTime() + 15 * 3600e3;      // Korea is nine hours ahead: its midnight after that day is 15:00 UTC on it
  };
  // Seconds a snack lasts, alone or shared.
  H.MEAL = 16;
  // How the doll moves about.
  H.WALK = 2.4;      // m/s
  H.RUN = 3.8;       // m/s, joystick pushed right out / Shift
  H.BODY_R = 0.34;   // keeps this far from walls and furniture

  // The light every hall scene is lit with, so a model looks the same in the
  // hall, in a test page and in the profile portrait. NoToneMapping, sRGB
  // output, matt materials (MeshLambertMaterial unless something must shine).
  H.LIGHT = Object.freeze({
    sky: 0xfff7ec, ground: 0xffd8bb, hemi: 1.85,
    sun: 0xffe2b2, sunPower: 2.22, sunAt: Object.freeze([-6, 7, 3]),
    background: 0xffebcb,
  });
  H.addLight = function (THREE, scene) {
    const L = H.LIGHT;
    scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
    const sun = new THREE.DirectionalLight(L.sun, L.sunPower);
    sun.position.set(...L.sunAt);
    scene.add(sun);
    return sun;
  };

  // The hall's round lettering (Jua, asked for in hall.html). It arrives in
  // small slices by character and has one weight only, 400. Text on a canvas
  // is drawn once, so wait for the slices it needs — but never for long.
  H.FONT = "'Jua','Pretendard','Noto Sans KR',sans-serif";
  H.fontReady = function (text) {
    const slices = document.fonts ? document.fonts.load('20px Jua', String(text || 'Weavo')).catch(() => {}) : null;
    return Promise.race([slices, new Promise(r => setTimeout(r, 2500))]);
  };

  // three.js: the same pinned jsDelivr bundle as the portfolio hall
  // (js/gallery3d.js). One promise for the page.
  let threePromise = null;
  H.loadThree = function () {
    if (!threePromise) {
      threePromise = import('https://cdn.jsdelivr.net/npm/three@0.187.0/+esm')
        .catch(e => { threePromise = null; throw e; });
    }
    return threePromise;
  };

  // ---------- helpers ----------
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // The signed shortest turn that takes `from` to `to`.
  function turnTo(to, from) {
    let d = (to - from) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }
  // Moves `v` toward `to`, covering most of the way in `t` seconds whatever
  // the frame rate.
  const ease = (v, to, t, dt) => to + (v - to) * Math.exp(-dt * 3 / Math.max(1e-4, t));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const forward = yaw => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
  // The heading that looks from (ax, az) toward (bx, bz).
  const heading = (ax, az, bx, bz) => Math.atan2(-(bx - ax), -(bz - az));
  // A small seeded generator (mulberry32): the same seed gives everybody the
  // same "random" floor, flowers and cat.
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(text) {
    let h = 2166136261;
    for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  H.util = { TAU, clamp, lerp, turnTo, ease, smooth, forward, heading, rng, hash, canvas };

  // ---------- modelling ----------
  // Collects coloured primitives and turns them into ONE mesh — one draw call
  // for a whole hat, however many parts it has. Twenty dolls with three items
  // each are only affordable that way, so everything in the hall that is made
  // of shapes should come out of here.
  //
  //   const s = Hall.sculpt(THREE);
  //   s.ball(0, .1, 0, .4, .2, .4, 0xf49877, { rz: -.17 });     // x,y,z, radii, colour, turn
  //   s.lathe([[.3, 0], [.1, .4]], 0xffffff);
  //   head.add(s.mesh());                                       // or s.geometry()
  //
  // Options everywhere: rx, ry, rz (radians, applied XYZ), seg (roundness),
  // paint: (x, y, z) => colour — a colour per vertex, in the part's own space
  // before it is placed, for gradients and patterns.
  H.sculpt = function (THREE) {
    const pos = [], nor = [], col = [], index = [];
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), e = new THREE.Euler(), q = new THREE.Quaternion();
    const p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    // Any three.js geometry, placed, turned, scaled and coloured.
    function add(geo, color, x = 0, y = 0, z = 0, o = {}) {
      e.set(o.rx || 0, o.ry || 0, o.rz || 0);
      sc.set(...(o.scale || [1, 1, 1]));
      m.compose(p.set(x, y, z), q.setFromEuler(e), sc);
      nm.getNormalMatrix(m);
      const gp = geo.attributes.position, gn = geo.attributes.normal, base = pos.length / 3;
      if (color != null) c.set(color);
      // (Written out instead of asking the vectors: hundreds of thousands of points are placed before the doors open.)
      const a = m.elements, b = nm.elements;
      for (let i = 0; i < gp.count; i++) {
        const X = gp.getX(i), Y = gp.getY(i), Z = gp.getZ(i), U = gn.getX(i), V = gn.getY(i), W = gn.getZ(i);
        if (o.paint) c.set(o.paint(X, Y, Z));
        pos.push(a[0] * X + a[4] * Y + a[8] * Z + a[12], a[1] * X + a[5] * Y + a[9] * Z + a[13], a[2] * X + a[6] * Y + a[10] * Z + a[14]);
        const nx = b[0] * U + b[3] * V + b[6] * W, ny = b[1] * U + b[4] * V + b[7] * W, nz = b[2] * U + b[5] * V + b[8] * W, k = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nor.push(nx * k, ny * k, nz * k); col.push(c.r, c.g, c.b);
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) index.push(base + geo.index.getX(i));
      else for (let i = 0; i < gp.count; i++) index.push(base + i);
      geo.dispose();
      return api;
    }
    const api = {
      add,
      get empty() { return !index.length; },
      ball: (x, y, z, rx, ry, rz, color, o = {}) =>
        add(new THREE.SphereGeometry(1, o.seg || 20, Math.max(8, Math.round((o.seg || 20) * 0.7))), color, x, y, z, { ...o, scale: [rx, ry, rz] }),
      box: (x, y, z, w, h, d, color, o) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o),
      cyl: (x, y, z, rTop, rBottom, h, color, o = {}) =>
        add(new THREE.CylinderGeometry(rTop, rBottom, h, o.seg || 24, 1, !!o.open), color, x, y, z, o),
      cone: (x, y, z, r, h, color, o = {}) => add(new THREE.ConeGeometry(r, h, o.seg || 24), color, x, y, z, o),
      // A ring lying flat (its axis is y) unless turned.
      ring: (x, y, z, R, r, color, o = {}) => {
        const g = new THREE.TorusGeometry(R, r, o.tube || 10, o.seg || 28, o.arc || TAU); g.rotateX(-Math.PI / 2);
        return add(g, color, x, y, z, o);
      },
      // points: [[radius, y], …] bottom to top, spun round y.
      lathe: (points, color, x = 0, y = 0, z = 0, o = {}) =>
        add(new THREE.LatheGeometry(points.map(k => new THREE.Vector2(k[0], k[1])), o.seg || 28), color, x, y, z, o),
      // points: [[x, y, z], …] a rounded rod along them.
      tube: (points, r, color, o = {}) =>
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(k => new THREE.Vector3(...k)), !!o.closed), o.along || Math.max(8, points.length * 6), r, o.seg || 8, !!o.closed), color, 0, 0, 0, o),
      capsule: (x, y, z, r, len, color, o = {}) => add(new THREE.CapsuleGeometry(r, len, 6, o.seg || 14), color, x, y, z, o),
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(index);
        return g;
      },
      // opts.material replaces the shared matt one; opts.double draws both
      // sides (open lathes, thin petals).
      mesh(opts = {}) {
        return new THREE.Mesh(api.geometry(), opts.material || H.matt(THREE, !!opts.double));
      },
    };
    return api;
  };
  // The one matt, vertex-coloured material everything shares. Never dispose it
  // with a model — see Hall.dispose.
  const mattCache = new Map();
  H.matt = function (THREE, double) {
    const key = double ? 'd' : 's';
    if (!mattCache.has(key)) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide });
      mat.userData.shared = true; mat.onBeforeCompile = H.sunShader;
      mattCache.set(key, mat);
    }
    return mattCache.get(key);
  };
  // ---------- where the sun lies on the floor ----------
  // Whoever walks through the light under the glass roof is a little brighter there, and dimmer in the shade of the
  // beams and along the walls: hat, face and all, softly, for it is read from a small copy of the very light that is
  // painted on the floor (js/hall-world.js, buildFloor), once for each corner of the model. The sun comes in aslant, so a head is in it
  // a little before the feet. Pictures, frames and furniture never ask.
  // H.sunShader(shader)   at the end of a material's onBeforeCompile (built-in, lit materials)
  // H.sunOn(scene, get)   get() -> { map, W, D } | null, asked whenever that scene is drawn; every other scene
  //                       (a portrait, the garden, an atelier) is lit as it always was, to the last bit
  const SUN = { uSunMap: { value: null }, uSunSize: { value: [1, 1] }, uSunOn: { value: 0 } };
  H.sunShader = function (shader) {
    Object.assign(shader.uniforms, SUN);
    shader.vertexShader = 'uniform sampler2D uSunMap; uniform vec2 uSunSize; uniform float uSunOn; varying vec3 vSun;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vSun = vec3(1.);
      if (uSunOn > 0.) {
        vec4 sunAt = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          sunAt = instanceMatrix * sunAt;
        #endif
        sunAt = modelMatrix * sunAt; vec2 lies = sunAt.xz + sunAt.y * vec2(.36, -.18);
        float k = smoothstep(.77, .915, texture2D(uSunMap, vec2(.5 + lies.x / uSunSize.x, .5 - lies.y / uSunSize.y)).g);
        vSun = mix(vec3(.875, .845, .815), vec3(1.035, 1.03, 1.01), k);
      }`);
    shader.fragmentShader = 'varying vec3 vSun;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= vSun;\n#include <opaque_fragment>');
  };
  H.sunOn = function (scene, get) {
    scene.onBeforeRender = () => { const s = get(); SUN.uSunOn.value = s && s.map ? 1 : 0; if (s && s.map) { SUN.uSunMap.value = s.map; SUN.uSunSize.value = [s.W, s.D]; } };
    scene.onAfterRender = () => { SUN.uSunOn.value = 0; SUN.uSunMap.value = null; };
  };
  // The soft round shadow under dolls, benches, flowers, the cat: a flat disc
  // just above the floor, never a shadow map. add() it at y 0.
  let blobTex = null;
  H.blob = function (THREE, w, d, strength = 1) {
    if (!blobTex) {
      const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 1, 64, 64, 64);
      r.addColorStop(0, 'rgba(72,35,8,.62)'); r.addColorStop(1, 'rgba(72,35,8,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      blobTex = new THREE.CanvasTexture(c); blobTex.colorSpace = THREE.SRGBColorSpace;
      blobTex.userData = { shared: true };
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: strength }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.012; mesh.renderOrder = 1;
    return mesh;
  };
  // Where something really touches the floor (dolls, cats): dark and small right below, then a wide faint rest. As H.blob, and
  // as cheap: one picture, one flat piece.
  let contactTex = null;
  H.contact = function (THREE, w, d, strength = 1) {
    if (!contactTex) {
      const c = canvas(128, 128); H.contactPaint(c.getContext('2d'), 64, 64, 62);
      contactTex = new THREE.CanvasTexture(c); contactTex.colorSpace = THREE.SRGBColorSpace; contactTex.userData = { shared: true };
    }
    const mesh = H.blob(THREE, w, d, strength); mesh.material.map = contactTex; return mesh;
  };
  // core: how much of it lies right below, 0 … 1
  H.contactPaint = function (g, x, y, r, core = 0.46, wide = 0.46) {
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 16; i++) {
      const q = i / 16, near = core * Math.exp(-Math.pow(q / 0.60, 3.2)), far = wide * Math.pow(1 - q * q, 1.5);
      k.addColorStop(q, `rgba(72,35,8,${(1 - (1 - near) * (1 - far)).toFixed(4)})`);
    }
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // Frees a model's geometries, materials and textures, leaving the shared ones.
  H.dispose = function (object) {
    if (!object) return;
    if (object.parent) object.parent.remove(object);
    object.traverse(o => {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const k of mats) {
        if (k.userData && k.userData.shared) continue;
        if (k.map && !(k.map.userData && k.map.userData.shared)) k.map.dispose();
        k.dispose();
      }
    });
  };

  // ---------- the way to the artists' rooms (2026-12-26) ----------
  // Most works hang in the artists' rooms, and hardly anybody went there: no
  // door of theirs was in sight on coming in. Three things lead to them, and
  // all three follow the same order, which moves on every hour, so that
  // everybody's turn comes:
  //   · two of their doors stand in the far wall, beside the garden's gate,
  //     and next to every door of theirs in a main room stands an easel with a
  //     picture out of the room behind it, another one every day (js/hall-world.js:
  //     art.lead = the id of the artist's room, null for every other picture;
  //     art.work is the same Work as in that room, so it is in world.arts of both);
  //   · in front of such a picture a button leads straight in (js/hall.js);
  //   · the arrows go on into the next room after a room's last picture: the
  //     main rooms, then the artists' in this order, then from the beginning (js/hall.js).
  // Everybody works this out alone and has to come to the same: from the
  // rooms and the time only. Day and hour are Korea's, for everybody at once. What
  // stands where in a room does not depend on the time, only which door leads to
  // whom, and that only when one comes into the room: nothing changes round a visitor.
  //   H.today(at) -> whole number, one more each day; at: a moment (ms) instead of now
  //   H.turn(at) -> whole number for the hour: two more each hour, so that four artists have all been in front within two
  //                 hours, and one more each day, so that whoever comes at the same time every day meets others
  //   H.artistRooms(rooms, turn) -> the artists' rooms in the order of this hour, or in that of another turn
  //   H.leadOf(room, day) -> the Work of an artist's room that stands beside its door in a main room today, or null
  // ?mock&day=N and &hour=N on a local server: so many days and hours later.
  const korea = at => { const q = H.mock ? new URLSearchParams(location.search) : null, more = k => (q && Number(q.get(k))) || 0; return at + (9 + more('day') * 24 + more('hour')) * 3600000; };
  H.today = (at = Date.now()) => Math.floor(korea(at) / 86400000);
  H.turn = (at = Date.now()) => Math.floor(korea(at) / 3600000) % 24 * 2 + H.today(at);
  H.artistRooms = (rooms, turn = H.turn()) => {
    const list = rooms.filter(r => r.kind === 'artist'), n = list.length ? turn % list.length : 0;
    return [...list.slice(n), ...list.slice(0, n)];
  };
  // Somebody known only by the number of their visit (js/hall-together.js): on a member's screen a guest, on a guest's screen
  // everybody. Never a user id: nothing that needs one can be done with them.
  H.passing = id => typeof id === 'string' && /^[ag][0-9a-z]{14}$/.test(id);
  H.leadOf = (room, day = H.today()) => (room.works.length ? room.works[day % room.works.length] : null);

  // ---------- development only ----------
  // On a local server, ?mock pretends a signed-in visitor with every item, a
  // few snacks and company in the room (js/hall-mock.js), because sign-in and
  // the hall's tables are not available there. Never on the real site.
  H.isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  H.mock = H.isLocal && new URLSearchParams(location.search).has('mock');
})(window.Hall);
