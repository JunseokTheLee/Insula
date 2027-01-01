// Hall.doll — the character: a small round plush doll whose knitted body takes
// on the colours of the artworks it has stood before (2026-12-24). Needs
// hall-core.js; asks hall-catalog.js and Hall.items for what it wears and
// holds (what it wears on its wrists and hands, round its waist and on its
// back is sewn onto its bones here), Hall.patches for the pieces of artworks sewn onto it, and
// Hall.gardenFlower for the flower on its head.
//
// ONE DOLL FOR EVERYBODY (the site owner's decision). Nobody can tell whether
// it is a girl or a boy, and it does not matter: a round body on two short
// legs, never a skirt — nor anything that looks like one, standing, walking or
// on a bench — and one and the same face: two small dark eyes, two coral
// cheeks, no mouth, no lashes, no other expression than a blink. People
// are told apart by the colours of the wool and by what they wear; what the
// doll feels, it says with its body.
//
// Hall.doll.create({ THREE, fine }) -> doll       fine: seen from close by, its patchwork is drawn sharper
//   doll.root        THREE.Group; feet at its origin, face toward -z. The caller owns
//                    root.position and root.rotation.y; the doll only animates what is inside.
//   doll.setLook({ colors, patches, head, face, neck, bracelet, watch, hands, waist, back, skin, flower })
//                    patches: pieces of artworks (H.cleanPatches), the newest last; a new one pops into place.
//                    colors: ['#rrggbb', …] oldest first, at most H.MAX_COLORS (none = plain cream
//                    wool); head … back (H.WEAR): item keys (hall-catalog.js) or null; skin: a key of
//                    H.SKINS, the colour of its head, arms, feet and tail. The newest colour is
//                    the doll's trousers, the older ones lie above it in bands. The first look is simply
//                    there. Colours added at the end of the list later rise from the feet within about a
//                    second and push the others up, so that they pile up; when the doll is full, the
//                    oldest leave at the neck.
//                    flower: one it has grown in the garden (Hall.gardenFlower), or null: beside the crown,
//                    or wherever the hat leaves room for it, down to the ear.
//   doll.setPaint({ colors, of, shine } | null)
//                    For the garden (hall-garden-plan.js): the body is a pot of paint instead. The colours
//                    stand in it in waves, the oldest at the bottom: it is the trousers. `of` colours fill
//                    it to the neck; [] is a cream doll. A new one swells up on top of the others in 0.8 s.
//                    Full, a few stitches glint and a faint light passes over it, unless shine is false.
//                    null: back to the patchwork of look.colors, which is remembered meanwhile. Call it as
//                    often as you like, after every setLook: it says how things ARE, and the same again
//                    changes nothing. Something new said while the paint is being poured out is shown when
//                    that is over; the same again does not fill it up anew.
//   doll.repaint()   takes back a pouring (the garden said no): what setPaint said last rises again, once the
//                    pouring is over
//   doll.can(on, what)   what 'pot': a potted plant instead (js/hall-garden-plan.js, POTS). Else
//                    a little watering can in its right hand, on its lap when it sits. Put away while the
//                    hands are needed for something else.
//   doll.gun(held)   a water pistol (js/hall-water-show.js) in its right hand, held out like a toy, whatever else it does; null: none. It is only the
//                    pose: the pistol itself is drawn by whoever asks where it is. held: { yaw, pitch, up, kick }, read anew in every frame: where it
//                    is pointed, seen from the body (yaw to the left), 0 … 1 how far it is raised to shoot, 0 … 1 the recoil. The watering
//                    can is away meanwhile. While both hands are needed (a cat, a snack, pouring) the pistol is away
//   doll.gunAt(m) → 0 … 1   writes into the Matrix4 m where its grip is in the room, the barrel toward -z, and says how much of it is there: ask after
//                    doll.update() and after the root has been put in its place
//   doll.cradle(which)   'arms': both its arms go round a cat before its chest, standing or walking; 'lap': its hands lie
//                    on one that sleeps on its lap, one of them stroking it; null: they are free again. The watering
//                    can is put away meanwhile.
//   doll.nest(which, out) -> { x, y, z, yaw }      where that cat is just now (body.at, js/hall-cat-body.js), whatever the
//                    doll does: ask after doll.update()
//   doll.setMotion({ speed, seat })   every frame before update(). speed in m/s (0 = standing);
//                    seat: height of the bench it sits on, or 0. Sitting, it swings its feet.
//                    The hop on and off the bench is the doll's own (0.42 s, like Hall.actors').
//                    lie: { y, feet } on a bed: how high the surface is its back lies on, and how much higher its feet, or null. Once it sits there it lies down, its eyes to the
//                    ceiling, and breathes; to eat, to wave, for a cat it has to stroke it sits up again by itself. Lying, the middle of
//                    its body is over the root and its head away from where the root looks: the caller moves the root there by doll.lain
//                    With `den` (a tent) it is the other way round: on its belly, the root under the middle of it and its face where the root
//                    looks; k: how far down it is just now, if the caller says so; crawl (0..1): on its way
//   doll.lain        0 … 1: how far it lies just now
//   doll.play(name, how)  a one-off gesture -> Promise, resolved when it is over (or was cut short):
//                    'greet'  a small friendly bow of the head, about 1 s
//                    'nod'    two or three slow nods, taking a picture in
//                    'tiptoe' up on its toes, leaning in to see better, held a moment
//                    'absorb' a happy little shiver as a new colour soaks in
//                    'flower' crouches and sets a flower down
//                    'give'   holds something out · 'take' receives it
//                    'hiccup' a jolt through the whole body
//                    'pat'    a few contented pats on its round belly
//                    'pet'    strokes a cat: play('pet', { hand, seconds }). hand() is where the palm belongs
//                             at this moment, { x, y, z } in the world, or null when there is nothing there
//                             any more; the body bends or leans over as far as that takes
//                    'water'  play('water', { colors, seconds, onPour }): lifts the can with both hands (it
//                             need not have been holding one), leans over and pours those colours onto the
//                             ground 0.75 m ahead, in 2 to 4 s. onPour() is called once, as the first drops
//                             land; from then on the paint is gone from the body. Resolves to true if it has
//                             come to that; cut short before, the paint stays.
//                    'cheer'  two little jumps for joy, waving both arms
//                    'wave'   one arm up beside the head, waving hello
//                    and for what a visitor says with one press (hall-feelings.js), all of them standing or sitting:
//                    'laugh'  holds its belly and shakes · 'dance' from one foot to the other
//                    'moved'  both hands to its heart, trembling a little · 'gasp' leaps up, startled
//                    'shy'    both hands to its cheeks, twisting · 'thanks' hands together and a deep bow
//                    'heart'  both arms make a heart above its head, or above the hat
//                    'thumb'  an arm thrust out, thumb up · 'clap' claps, 3.6 times a second from 0.28 s on
//                    'look'   looks about, a hand above its eyes · 'gaze' head on its hands, lost in what it sees
//                    'stretch' a long stretch · 'tummy' rubs its belly · 'beckon' come here!
//                    'type'   taps away with both hands, as on a keyboard, and sighs once
//                    'doze'   nods off, three times, and wakes with a start
//                    'glad'   something kind was said to it: two small bounces
//                    'steps'  dances one of js/hall-dance.js: play('steps', { key, beat, seconds }). beat() is where the
//                             music is at this moment, or null when it is over; standing only
//                    One gesture at a time: a new one takes over from the old. Setting off cuts all of
//                    them short but 'absorb'. A gesture that cannot be done sitting ('tiptoe',
//                    'flower') is skipped while seated, one that needs a standstill while walking.
//   doll.clasp(hand, arm)   holds somebody's hand: hand() → { x, y, z }, the place in the room where the two meet, or null when that is
//                    out of reach; arm: -1 left, 1 right. For as long as an arm is needed for something else it lets go by itself. clasp(null): no more
//   doll.hold(key)   a snack in its hands, or null · doll.eat(on)  eats it, over and over: a drink is
//                    sipped, a sweet licked, anything else bitten and chewed
//   doll.onBite = n => {}   called at the very moment the snack touches the place where the mouth
//                    would be (a sip, a lick, a bite), n = 0, 1, 2… counted anew for every snack and
//                    every eat(true). For the little sound of eating.
//   doll.kneel(how, hand)   down on both knees, for a cat (Hall.actors.kneel, tease): 'open' its arms wide open toward it, 'play' its
//                    left hand on its knee and the right one where hand() says, { x, y, z } in the room, or null; kneel(null): up again.
//                    Walking off or sitting down ends it as well
//                    To sit on the floor or the grass is setMotion with a seat of H.doll.FLOOR
//   doll.high        how high it is in the air just now
//   doll.leap() → bool   up into the air and softly down again, standing or walking, whatever else it does; false while it
//                    sits. Asked again on the way down, it goes on with another; before that, false (js/hall-jump.js)
//   doll.mood(name)  how it moves after something good to eat (hall-treats.js), or null: 'bounce' every
//                    other step a little jump · 'float' off the floor, light as cotton candy ·
//                    'waddle' round as a doughnut, tipping from side to side
//   doll.lookAt(x, z)   turns the head (at most ~55°) toward a world point; doll.lookAt(null) back
//   doll.update(dt)
//   doll.height()    metres from the floor to the top of whatever is on its head, standing
//                    (on a bench the caller adds how much higher it sits)
//   doll.dispose()
// Hall.doll.create({ THREE, by }) -> doll       for the people of the village alone (js/hall-folk-body.js): this very doll, with
//                    by.start(o)      once, before anything is drawn: its bones, and what it takes to sew clothes of their own onto them (dress)
//                    by.pose(P, HAND, m, dt)      every frame, before the gestures: whatever else they are doing with their body. m: how they move
//                    by.reach(reach)  once the body is in its place: hands that belong somewhere in the room · by.after()  everything is
// Hall.doll.create({ THREE, fine, posed: true }) -> doll       one that stands as still as a photograph, for the
//                    polaroids of an atelier (hall-atelier-still.js): the same for everybody, every time. Of the
//                    above it has setLook (at once), setPaint, update and dispose; and
//   doll.pose(name, { seat, lie, now })    'stand' 'wave' 'cheer' 'shy' 'sit' (H.atelierPlan.POSES); seat: height of the chair
//                    it is on, or 0: then 'sit' is on the floor. A new one is taken up in 0.28 s, or now
//   doll.cradle(which), doll.nest(which)    as above; say cradle before pose. With a cat in its arms it waves with one
//                    hand only and jumps with both round the cat; one on its lap leaves the hands free for that
//   doll.glance(a)   its head, and its body a little, turned so far to the left (radians); 0 as it was
//   doll.ready()     Promise: its patchwork can be seen
// Hall.doll.portrait({ THREE, renderer, look, paint, size, cream, away }) -> Promise<Blob>      away: seen from behind; paint: { of } as for setPaint, of look.colors if it names none
//                    a square JPEG of the whole doll, from its feet to the tip of its hat, for the
//                    profile picture: it fits into the circle such pictures are cut to. Works with any
//                    WebGLRenderer, in the hall or elsewhere, and leaves it as it was. Rejects when
//                    nothing could be drawn (the graphics context is gone).
//
// HOW IT IS MADE. Two skinned meshes on one small skeleton — what is cream
// (head, arms, feet) and what is knitted (body, legs) — and the soft shadow:
// three draw calls, whatever moves. The body is turned from RIG.body.cut, the
// curve the neck pieces of hall-items.js are fitted to. Geometry, the cream
// material and the knitting pattern are made once and shared by all dolls; a
// doll of its own has only its bones, a tiny picture of its dye and, if it
// wears any, one of its patchwork. Paint is drawn into the picture of the dye,
// only while it moves. What it wears on its wrists, hands, waist and back is
// skinned as well, all of it in one mesh for each material, so that it stays
// where it belongs however an arm stretches and bends; the lower part of a cape
// has two bones of its own to swing on. The skin's colour is one number in the
// cream material, of which there is one for every colour in use. The can and
// the water are one draw call each, while they are there.
"use strict";
(function (H) {
  // (what is missing in a js/hall-core.js from before it, for the minute after a release)
  const RIG = { arm: { x: 0.27, y: 0.46, turn: 0.45, rx: 0.084, ry: 0.165, rz: 0.095 }, ...H.RIG }, SKINS = H.SKINS || [{ key: 'cream', color: '#ffefd7', cheek: '#ffac92' }], cleanSkin = H.cleanSkin || (() => 'cream'), { TAU, clamp, lerp, ease, smooth, turnTo, heading, rng, hash } = H.util;
  const HD = RIG.head, HY = HD.y, EYE = RIG.eye;
  // Somebody who asked their device for less motion gets a calmer doll.
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const FLOOR = 0.012;               // metres: the seat it has on the floor
  H.doll = { create: o => make(o).doll, portrait, FLOOR };

  // ---------- the skeleton ----------
  // Where each bone sits in the doll at rest, and what it hangs on. `rig` is
  // everything but the shadow. The feet hang on it directly, so they stay on
  // the floor while the body sways above them.
  const HIP = 0.13, NECK = 0.585;
  const CHEEK = { x: 0.20, y: -0.073, z: -0.311 };      // like RIG.eye, from the head's centre
  const BONES = {
    body: ['rig', 0, HIP, 0], trunk: ['body', 0, HIP, 0], head: ['body', 0, NECK, 0],
    // the face
    eyeL: ['head', -EYE.x, HY + EYE.y, EYE.z], eyeR: ['head', EYE.x, HY + EYE.y, EYE.z],
    cheekL: ['head', -CHEEK.x, HY + CHEEK.y, CHEEK.z], cheekR: ['head', CHEEK.x, HY + CHEEK.y, CHEEK.z],
    // arms and legs
    armL: ['body', -0.222, 0.559, 0], armR: ['body', 0.222, 0.559, 0],
    handL: ['body', -0.316, 0.366, 0], handR: ['body', 0.316, 0.366, 0],
    legL: ['body', -0.118, 0.215, 0], legR: ['body', 0.118, 0.215, 0],
    footL: ['rig', -0.122, 0.070, 0], footR: ['rig', 0.122, 0.070, 0],
    // the tail, and the daisy it sets down
    tail: ['body', 0, 0.255, 0.275], posy: ['body', 0, 0.40, -0.40],
    // the elbows, half way between shoulder and hand: an arm is as straight as ever until one of them
    // is moved aside; and the thumb, which is only there to be put up
    elbowL: ['body', -0.269, 0.4625, 0], elbowR: ['body', 0.269, 0.4625, 0], thumb: ['body', 0.316, 0.366, 0],
    // what a cape swings on, below the shoulders and below the waist
    cape: ['trunk', 0, 0.54, 0.235], hem: ['cape', 0, 0.35, 0.310],
  };
  const NAMES = Object.keys(BONES), INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i]));

  // ---------- modelling ----------
  // A closed surface from a function: at(u, v) -> [x, y, z], u once round
  // (0 = the front), v from the bottom to the top. Normals come from the
  // function itself, so there is no seam and no facet in the shading.
  function surface(THREE, at, nu, nv) {
    const pos = [], nor = [], uv = [], index = [], e = 2e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, w = clamp(v, 4e-3, 1 - 4e-3);
      const a = at(u + e, w), b = at(u - e, w), c = at(u, Math.min(1, w + e)), d = at(u, Math.max(0, w - e));
      const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
      const nx = az * cy - ay * cz, ny = ax * cz - az * cx, nz = ay * cx - ax * cy, l = Math.hypot(nx, ny, nz) || 1;
      pos.push(...at(u, v)); nor.push(nx / l, ny / l, nz / l); uv.push(u, v);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, c = a + nu + 1; index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  }
  // The unit ball, for surface().
  function ball(u, v) { const t = Math.PI * v, s = Math.sin(t); return [s * Math.sin(TAU * u), -Math.cos(t), -s * Math.cos(TAU * u)]; }
  // A smooth line through [[radius, y], …], walked at an even pace.
  function profile(points) {
    const n = points.length - 1, N = 160, P = j => points[clamp(j, 0, n)], length = [0];
    const at = v => {
      const k = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), t = k - i;
      return [0, 1].map(q => {
        const a = P(i - 1)[q], b = P(i)[q], c = P(i + 1)[q], d = P(i + 2)[q];
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      });
    };
    for (let i = 1, p = at(0); i <= N; i++) { const q = at(i / N); length.push(length[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
    const known = new Map();      // a surface asks for the same height all the way round
    return v => {
      let p = known.get(v); if (p) return p;
      const want = clamp(v, 0, 1) * length[N]; let i = 1; while (i < N && length[i] < want) i++;
      known.set(v, p = at((i - 1 + (want - length[i - 1]) / (length[i] - length[i - 1] || 1)) / N)); return p;
    };
  }
  // A ball of wool: round, with `n` tufts about it.
  function pompom(THREE, r, n) {
    return surface(THREE, (u, v) => {
      const tuft = Math.sin(TAU * u * n + 5 * Math.sin(v * 9)) * Math.sin(Math.PI * v * (n - 1)) * Math.sin(Math.PI * v);
      return ball(u, v).map(q => q * r * (1 + 0.075 * tuft));
    }, n * 4, n * 2);
  }
  // Joins parts into one skinned geometry. bones: a name, or (x, y, z) =>
  // [name, weight, …] for parts that bend. extra: (i, x, y, z) => the values
  // of the attributes named in `more`.
  function joiner(THREE, more) {
    const pos = [], nor = [], si = [], sw = [], index = [], add = Object.fromEntries(Object.keys(more).map(k => [k, []]));
    return {
      part(geo, bones, extra) {
        const p = geo.attributes.position, n = geo.attributes.normal, base = pos.length / 3;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = typeof bones === 'string' ? [bones, 1] : bones(x, y, z);
          pos.push(x, y, z); nor.push(n.getX(i), n.getY(i), n.getZ(i));
          let sum = 0; for (let k = 1; k < w.length; k += 2) sum += w[k];
          for (let k = 0; k < 4; k++) { const has = k * 2 < w.length; si.push(has ? INDEX[w[k * 2]] : 0); sw.push(has ? w[k * 2 + 1] / sum : 0); }
          const e = extra(i, x, y, z); for (const k in e) add[k].push(...e[k]);
        }
        for (let i = 0; i < geo.index.count; i++) index.push(base + geo.index.getX(i));
        geo.dispose();
      },
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        for (const k in add) g.setAttribute(k, new THREE.Float32BufferAttribute(add[k], more[k]));
        g.setIndex(index); g.userData.shared = true;
        return g;
      },
    };
  }

  // ---------- what is cream: head, arms, feet, tail ----------
  const CREAM = 0xffefd7, INK = 0x423226, CORAL = 0xffac92, FOOT = 0xffe8cd, PAD = 0xffc4a8, WHITE = 0xfffaf0;

  // A ball with twice as many rings about its middle, each new one half way along the old flat faces:
  // an arm looks the same as without them, but one that bends is round there and not a polygon.
  function egg(THREE) {
    const g = new THREE.SphereGeometry(1, 22, 15), W = 23, at = [], nor = [], index = []; let rows = 0;
    const ring = (a, b) => { for (const [from, to] of [[g.attributes.position.array, at], [g.attributes.normal.array, nor]]) for (let i = 0; i < W * 3; i++) to.push((from[a * W * 3 + i] + from[b * W * 3 + i]) / 2); rows++; };
    for (let j = 0; j <= 15; j++) { ring(j, j); if (j > 2 && j < 12) ring(j, j + 1); }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, c = a + W; if (j) index.push(a + 1, a, c + 1); if (j < rows - 2) index.push(a, c, c + 1); }
    g.dispose(); const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(index); return out;
  }
  // An arm is a curve from the shoulder to the hand by way of the elbow: how much of each a point of it follows.
  function armBones(side) {
    const from = BONES['arm' + side], to = BONES['hand' + side], dx = to[1] - from[1], dy = to[2] - from[2], long = dx * dx + dy * dy;
    return (x, y) => { const f = clamp(((x - from[1]) * dx + (y - from[2]) * dy) / long, 0, 1); return ['arm' + side, (1 - f) ** 2, 'elbow' + side, 2 * f * (1 - f), 'hand' + side, f * f]; };
  }
  const THUMB = { x: 0.312, y: 0.452, z: -0.012, r: [0.044, 0.078, 0.046], turn: 0.10 };
  function creamGeometry(THREE) {
    const J = joiner(THREE, { color: 3, flesh: 2 });
    // One part: whatever build(sculpt) makes, hung on those bones. flesh: how much of it is [skin, cheek]
    function part(bones, build, flesh = [0, 0]) {
      const s = H.sculpt(THREE); build(s);
      const g = s.geometry(), c = g.attributes.color; J.part(g, bones, i => ({ color: [c.getX(i), c.getY(i), c.getZ(i)], flesh }));
    }
    const SKIN = [1, 0];
    // The one face. Its parts have bones of their own to blink and to chew.
    part('head', s => s.ball(0, HY, 0, HD.rx, HD.ry, HD.rz, CREAM, { seg: 48 }), SKIN);
    for (const [q, side] of [[-1, 'L'], [1, 'R']]) {
      part('eye' + side, s => s.ball(q * EYE.x, HY + EYE.y, EYE.z, 0.025, 0.038, 0.024, INK, { seg: 18 }));
      part('cheek' + side, s => s.ball(q * CHEEK.x, HY + CHEEK.y, CHEEK.z, 0.044, 0.022, 0.022, CORAL, { seg: 18 }), [0, 1]);
      // an arm: one long egg from the shoulder to the hand
      part(armBones(side), s => s.add(egg(THREE), CREAM, q * RIG.arm.x, RIG.arm.y, 0, { rz: q * RIG.arm.turn, scale: [RIG.arm.rx, RIG.arm.ry, RIG.arm.rz] }), SKIN);
      part('foot' + side, s => {
        s.add(surface(THREE, (u, v) => { const p = ball(u, v); return [p[0] * 0.092 * (1 + 0.08 * smooth(-p[2])), p[1] * (p[1] > 0 ? 0.060 : 0.046), p[2] * 0.122]; }, 22, 16), FOOT, q * 0.124, 0.046, -0.034, { ry: -q * 0.14 });
      }, SKIN);
      part('foot' + side, s => s.ball(q * 0.126, 0.0075, -0.044, 0.048, 0.008, 0.066, PAD, { seg: 12, ry: -q * 0.14 }), [0.75, 0]);      // the sole, a little paler
    }
    part('tail', s => s.add(pompom(THREE, 0.058, 6), WHITE, 0, 0.262, 0.312), SKIN);
    // The daisy it sets down (js/hall-flowers.js makes the one that stays).
    part('posy', s => {
      s.cyl(0, 0.44, -0.44, 0.011, 0.011, 0.20, 0x86b159, { seg: 8 });
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7; s.ball(0.048 * Math.sin(a), 0.56 + 0.048 * Math.cos(a), -0.44, 0.026, 0.047, 0.016, 0xfff6df, { rz: -a, seg: 6 }); }
      s.ball(0, 0.56, -0.455, 0.032, 0.032, 0.018, 0xffb933, { seg: 10 });
    });
    part('thumb', s => s.ball(THUMB.x, THUMB.y, THUMB.z, ...THUMB.r, CREAM, { seg: 14, rz: THUMB.turn }), SKIN);
    return J.geometry();
  }

  // ---------- what is sewn onto the bones ----------
  // Bracelet, watch, gloves, belt and cape: a model of hall-items2.js, put where it belongs on the doll at rest, and
  // which bones each of its points follows. Worked out once for every key: [{ material, at, normal, color, wide, index, si, sw }].
  const FITS = ['bracelet', 'watch', 'hands', 'waist', 'back'], fits = new Map();
  function fit(THREE, slot, key) {
    if (fits.has(key)) return fits.get(key);
    const model = RIG.wrist ? H.items.build(THREE, key) : null, out = []; fits.set(key, out); if (!model) return out;
    const { hand, wrist, waist, back } = RIG, m = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color();
    const on = (x, y, turn = 0) => m.makeRotationZ(turn).setPosition(x, y, 0), side = slot === 'watch' ? 'L' : 'R', arm = armBones(side);
    if (slot === 'hands') on(hand.x, hand.y, hand.turn); else if (slot === 'waist') on(0, waist.y); else if (slot === 'back') on(0, back.y);
    else on(side === 'L' ? -wrist.x : wrist.x, wrist.y, side === 'L' ? -wrist.turn : wrist.turn);
    const ring = arm(wrist.x * (side === 'L' ? -1 : 1), wrist.y);      // stiff: all of it goes with the middle of the wrist
    const hang = y => { const a = 1 - smooth((y - 0.43) / 0.12), b = a * (1 - smooth((y - 0.22) / 0.20)); return ['trunk', 1 - a, 'cape', a - b, 'hem', b]; };
    const follow = slot === 'hands' ? arm : slot === 'waist' ? () => ['trunk', 1] : slot === 'back' ? (x, y) => hang(y) : () => ring;
    model.traverse(o => {
      if (!o.isMesh) return;
      const { position: p, normal: n, color: k } = o.geometry.attributes, turned = new THREE.Matrix3().getNormalMatrix(m), many = p.count, wide = k.itemSize, twin = slot === 'hands';
      const all = many * (twin ? 2 : 1), one = { material: o.material, at: new Float32Array(all * 3), normal: new Float32Array(all * 3), color: new Float32Array(all * wide), wide, index: [], si: new Uint8Array(all * 4), sw: new Float32Array(all * 4) };
      const bones = (i, w) => { let sum = 0; for (let q = 1; q < w.length; q += 2) sum += w[q]; for (let q = 0; q * 2 < w.length; q++) { one.si[i * 4 + q] = INDEX[w[q * 2]]; one.sw[i * 4 + q] = w[q * 2 + 1] / sum; } };
      const other = twin ? armBones('L') : null;
      for (let i = 0; i < many; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); one.at.set([v.x, v.y, v.z], i * 3); bones(i, follow(v.x, v.y)); if (twin) { one.at.set([-v.x, v.y, v.z], (many + i) * 3); bones(many + i, other(-v.x, v.y)); }
        v.fromBufferAttribute(n, i).applyMatrix3(turned).normalize(); one.normal.set([v.x, v.y, v.z], i * 3); if (twin) one.normal.set([-v.x, v.y, v.z], (many + i) * 3);
        for (let q = 0; q < wide; q++) { one.color[i * wide + q] = k.array[i * wide + q]; if (twin) one.color[(many + i) * wide + q] = k.array[i * wide + q]; }
      }
      const t = o.geometry.index.array; for (let i = 0; i < t.length; i++) one.index.push(t[i]);
      if (twin) for (let i = 0; i < t.length; i += 3) one.index.push(many + t[i], many + t[i + 2], many + t[i + 1]);      // seen in a mirror: the other way round
      out.push(one);
    });
    // A thumb for the glove, over the doll's own: in the colour the model names, or that of its fingertips.
    const told = model.geometry.userData.thumb, g = slot === 'hands' && out.find(p => p.wide === 3);      // (not of glass)
    if (g && told !== null) {
      if (told !== undefined) c.set(told); else { let n = 0; c.setRGB(0, 0, 0); const p = model.geometry.attributes; for (let i = 0; i < p.position.count; i++) if (p.position.getY(i) < hand.tip + 0.02) { n++; c.r += p.color.getX(i); c.g += p.color.getY(i); c.b += p.color.getZ(i); } if (n) c.multiplyScalar(1 / n); }
      const s = H.sculpt(THREE).ball(THUMB.x, THUMB.y, THUMB.z, ...THUMB.r.map(r => r + 0.008), 0xffffff, { seg: 12, rz: THUMB.turn }).geometry(), n = s.attributes.position.count;
      out.push({ material: g.material, at: s.attributes.position.array, normal: s.attributes.normal.array, color: Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), wide: 3, index: Array.from(s.index.array),
        si: Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : INDEX.thumb)), sw: Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)) }); s.dispose();
    }
    return out;
  }
  // The same materials for skinned meshes: one and the same material on both kinds would be set up anew each time they take turns.
  const sewnOf = new Map();
  function sewn(material) {
    if (!sewnOf.has(material)) { const m = material.clone(); m.onBeforeCompile = material.onBeforeCompile; m.customProgramCacheKey = material.customProgramCacheKey; m.userData.shared = true; sewnOf.set(material, m); }
    return sewnOf.get(material);
  }
  // Everything of these pieces that is made of the same stuff becomes one geometry.
  function sew(THREE, parts) {
    const by = new Map(); for (const p of parts) { const l = by.get(p.material); if (l) l.push(p); else by.set(p.material, [p]); }
    return [...by].map(([material, list]) => {
      const g = new THREE.BufferGeometry(), join = (name, Type, wide) => { const a = new Type(list.reduce((n, p) => n + p[name].length, 0)); let at = 0; for (const p of list) { a.set(p[name], at); at += p[name].length; } return new THREE.BufferAttribute(a, wide); };
      const { wide } = list[0]; g.setAttribute('position', join('at', Float32Array, 3)); g.setAttribute('normal', join('normal', Float32Array, 3)); g.setAttribute('color', join('color', Float32Array, wide)); g.setAttribute('skinIndex', join('si', Uint8Array, 4)); g.setAttribute('skinWeight', join('sw', Float32Array, 4));
      const index = []; let base = 0; for (const p of list) { for (const i of p.index) index.push(base + i); base += p.at.length / 3; } g.setIndex(index);
      return { geometry: g, material: sewn(material), order: material.transparent ? 2 : 0 };
    });
  }

  // ---------- what is knitted: body and legs ----------
  // Two maps lie on it: `uv` finds the dye, round the body and by height above
  // the ankles, so that the colours run on from the body down the legs; `knit`
  // counts stitches and rows, and how dark it is in the folds where they meet.
  const ANKLE = 0.050, COLLAR = 0.615, STITCH = 0.050, ROW = 0.0345;      // a stitch is this wide and this high, in metres
  function woolGeometry(THREE) {
    const J = joiner(THREE, { uv: 2, knit: 3 });
    // something turned: points [[radius, y], …] about x, so many stitches round
    function turned(points, x, nu, nv, bones, fold) {
      const cut = profile(points), wide = Math.max(...points.map(p => p[0])), high = points.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
      const g = surface(THREE, (u, v) => { const [r, y] = cut(v), a = TAU * u; return [x + Math.sin(a) * r, y, -Math.cos(a) * r]; }, nu, nv), at = g.attributes.uv;
      const stitches = Math.round(TAU * wide / STITCH), rows = Math.round(high / ROW), p = g.attributes.position, n = g.attributes.normal, w = new THREE.Vector3();
      // The underside takes the light as if it went straight on into the legs. Shaded like what
      // it is, an edge hanging over them, it would look like the hem of a dress.
      if (!x) for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(n, i); w.y *= 1 - 0.88 * smooth((0.27 - p.getY(i)) / 0.10); w.normalize(); n.setXYZ(i, w.x, w.y, w.z); }
      J.part(g, bones, (i, px, py, pz) => ({
        uv: [x ? (Math.atan2(px, -pz) / TAU + 1) % 1 : at.getX(i), clamp((py - ANKLE) / (COLLAR - ANKLE), 0.004, 0.996)],
        knit: [at.getX(i) * stitches, at.getY(i) * rows, fold(px, py, pz)],
      }));
    }
    const legs = [[0, 0.046], [0.056, 0.048], [0.084, 0.062], [0.092, 0.090], [0.090, 0.125], [0.092, 0.160], [0.086, 0.205], [0.055, 0.240], [0, 0.250]], X = BONES.footR[1];
    turned(RIG.body.cut.map(([y, r]) => [r, y]), 0, 60, 28, 'trunk',
      (x, y, z) => 1 - 0.20 * smooth((0.200 - y) / 0.05) * Math.exp(-(Math.max(0, Math.hypot(Math.abs(x) - X, z) - 0.080) ** 2) / 0.0004));
    for (const [q, side] of [[-1, 'L'], [1, 'R']]) {
      turned(legs, q * X, 20, 12, (x, y) => { const k = smooth((0.20 - y) / 0.11); return ['leg' + side, 1 - k, 'foot' + side, k]; },
        (x, y) => 1 - 0.20 * smooth((y - 0.150) / 0.05));
    }
    return J.geometry();
  }

  // One stitch of the knitting, a tile that repeats: two strands leaning
  // together in a V, each lying on the row below. Average brightness is
  // exactly half, so the wool keeps its colour from afar.
  function knitTexture(THREE) {
    const N = 64, DEEP = 0.42, high = new Float32Array(N * N), tone = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
    const strand = (x, y, side) => {
      const c = Math.cos(0.44), s = Math.sin(0.44) * side, d = ((c * y - s * x) / 0.74) ** 2 + ((c * x + s * y) / 0.235) ** 2;
      return d < 1 ? Math.sqrt(1 - d) : 0;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N; let k = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) k = Math.max(k, strand(x - 0.27 - a, y - 0.5 - b, 1), strand(x - 0.73 - a, y - 0.5 - b, -1));
      high[j * N + i] = k;
    }
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = high[j * N + i], under = high[((j + N - 2) % N) * N + i];
      sum += tone[j * N + i] = 1 - DEEP * (0.38 - 0.38 * Math.pow(k, 0.8) + (k - under) * 0.10);
    }
    for (let i = 0; i < N * N; i++) { px.fill(clamp(Math.round(tone[i] / sum * N * N * 127.5), 0, 255), i * 4, i * 4 + 3); px[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    t.userData = { shared: true }; t.needsUpdate = true;
    return t;
  }

  // ---------- how it takes the light ----------
  // The site owner chose how it looks: butter where the sun falls, then peach,
  // then apricot (#ffecb7, #f1cea4 and #ceab88 in that picture). That is cream
  // in the hall's own light, so cream gets more than half of it; the rest is a
  // softer light, which keeps the shade a little brighter than there. A dye has
  // the soft light alone: the other would turn yellow to mustard. The sun also
  // shines through a faint down along the outline. The shade the head throws on
  // the body is painted here too, by where a point lies on the doll at rest.
  // Patchwork lies over the dye and is knitted like the rest.
  const WOOL = `
      { vec4 sewn = texture2D(uCloth, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, sewn.rgb, sewn.a); diffuseColor.a = max(diffuseColor.a, sewn.a); }
      diffuseColor.rgb *= texture2D(uKnit, vKnit.xy).r * 2.;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.91, .79, .71), smoothstep(.53, .66, vHigh));
      diffuseColor.rgb *= mix(vec3(.80, .66, .62), vec3(1.), vKnit.z);`;
  // Full of paint: here and there a stitch glints like wet paint, and a faint light climbs the body
  // now and then. uShine: how much of it, and the time.
  const GLINT = `
      if (uShine.x > 0.) {
        vec2 at = fract(vKnit.xy) - .5, cell = floor(vKnit.xy); float dice = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float spark = step(.86, dice) * smoothstep(.21, .25, vHigh) * pow(max(0., sin(uShine.y * (.7 + dice) + dice * 91.)), 18.) * smoothstep(.10, .0, abs(at.x * at.y) + .16 * dot(at, at));
        float climb = vHigh * 1.7 - fract(uShine.y * .13) * 3.6 + .55 + .05 * sin(vMapUv.x * 18.85);
        outgoingLight += uShine.x * diffuseColor.a * (.45 * spark + .08 * exp(-climb * climb * 55.)) * vec3(1., .98, .92);
      }`;
  // A dye keeps its own colour in the shade: the apricot of the light ones would turn dark ones to
  // mustard and mauve, and blue ones to grey.
  const WOOL_SHADE = `mix(mix(vec3(.73, .60, .60), vec3(.95, .77, .63), smoothstep(.22, .80, dot(diffuseColor.rgb, vec3(.30, .60, .10)))),
        vec3(.70, .69, .74), smoothstep(-.05, .22, diffuseColor.b - diffuseColor.r))`;
  function soften(mat, knit, cloth, shine, flesh) {
    mat.onBeforeCompile = s => {
      if (flesh) { s.uniforms.uSkin = flesh.skin; s.uniforms.uCheek = flesh.cheek; }
      if (knit) { s.uniforms.uKnit = { value: knit }; s.uniforms.uCloth = cloth; s.uniforms.uShine = shine; }
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>${knit ? '\nattribute vec3 knit; varying vec3 vKnit; varying float vHigh;' : '\nattribute vec2 flesh; varying vec2 vFlesh;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${knit ? '\nvKnit = knit; vHigh = position.y;' : '\nvFlesh = flesh;'}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>${knit ? '\nvarying vec3 vKnit; varying float vHigh; uniform sampler2D uKnit, uCloth; uniform vec2 uShine;' : '\nvarying vec2 vFlesh; uniform vec3 uSkin, uCheek;'}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${knit ? WOOL : '\ndiffuseColor.rgb *= mix(vec3(1.), uSkin, vFlesh.x) * mix(vec3(1.), uCheek, vFlesh.y);'}`)
        .replace('#include <opaque_fragment>', `
      { vec3 lit = outgoingLight / max(diffuseColor.rgb, vec3(1e-3)), shade = ${knit ? WOOL_SHADE : 'vec3(.93, .775, .645)'};
        float sun = smoothstep(.36, 1.12, dot(lit, vec3(.34, .48, .18)));
        outgoingLight = diffuseColor.rgb * mix(mix(shade, vec3(1.03, 1.01, .985), sun), lit, ${knit ? '.6 * (1. - diffuseColor.a)' : '.6'});
        outgoingLight += (.25 + .75 * sun) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * ${knit ? 'vec3(.10, .085, .07)' : 'vec3(.12, .10, .09) * diffuseColor.rgb'}; }${knit ? GLINT : ''}
      #include <opaque_fragment>`);
      if (H.sunShader) H.sunShader(s);
    };
    mat.customProgramCacheKey = () => (knit ? 'hall-doll-wool' : 'hall-doll-skin');
    return mat;
  }

  // ---------- the dye ----------
  // The wool is dipped, and every artwork adds its colours at the feet: a colour
  // is a wash from the ankles up to a line, frayed into brush marks. The newest
  // lies over the others and always covers both legs, the seat and the front
  // between the legs, up to an almost level waist: whatever the doll does, it
  // wears trousers, and no other colour comes down between its legs like an
  // apron. The older ones share what is above, the oldest highest, so that it
  // fills up in bands, a step with every picture. A wash covers what is under it
  // instead of mixing with it: no pair of colours turns to mud. All in OKLab.
  const WIDE = 256, HIGH = 128;     // the picture, in texels: round the body, and from the ankles to the neck; its alpha is how much dye there is
  const SOFT = 0.012;               // half the softness of an edge, as a part of the height of the picture
  const SOAK = 1.1;                 // seconds a new colour takes
  const FULL = H.MAX_COLORS || 14, MOST = FULL + 10;      // colours a doll can carry; washes at once, the ones that are leaving included
  // The waist, all the way round: just above the lap when it sits, a little higher in front.
  const round = f => Float32Array.from({ length: WIDE }, (_, i) => f(TAU * (i + 0.5) / WIDE)), BELOW = -1.15, NECKLINE = 0.98;
  const WAIST = round(a => 0.445 + 0.045 * Math.max(0, Math.cos(a)) ** 2);
  // The line the older colours follow. On top of it every edge has a small waver
  // of its own: small, so that no colour is lost between its neighbours.
  const SWELL = round(a => 0.014 * Math.sin(a + 1.2) + 0.013 * Math.sin(2 * a + 4.4) + 0.006 * Math.sin(5 * a));
  // An edge's place: -1 at the ankles, 0 at the waist, 1 at the neck.
  const height = (i, at) => (at < 0 ? WAIST[i] * (1 + at) : WAIST[i] + (NECKLINE - WAIST[i]) * at + SWELL[i] * smooth(at / 0.4));
  // How high n colours above the trousers reach: a clear step with every picture, and to the neck when full.
  const cover = n => (Math.min(n, FULL - 1) / (FULL - 1)) ** 0.7;

  // A quilt, not stripes: above the trousers the colours are sewn together in
  // columns, and each column begins at a height of its own. How far it is
  // moved, in steps from one colour to the next (0 in the seams, below).
  const COLUMNS = 13, STEPS = [0, 1.05, -0.55, 0.6, -1.0, 0.35, 1.2, -0.7, 0.85, -0.25, 0.7, -1.1, 0.45];
  const quilt = () => {
    const move = new Float32Array(WIDE * HIGH), seam = new Float32Array(WIDE * HIGH);
    for (let y = 0; y < HIGH; y++) for (let i = 0; i < WIDE; i++) {
      const c = (i / WIDE + 0.011 * Math.sin(y * 0.115 + 1) + 0.005 * Math.sin(TAU * 3 * i / WIDE + y * 0.06)) * COLUMNS + COLUMNS, n = Math.floor(c), off = Math.min(c - n, n + 1 - c);
      move[y * WIDE + i] = STEPS[n % COLUMNS]; seam[y * WIDE + i] = off < 0.05 && y % 6 < 4 ? 0.62 : 0;
    }
    return { move, seam };
  };

  // Linear light (0..4095) to an sRGB byte.
  const BYTE = Uint8Array.from({ length: 4096 }, (_, i) => {
    const v = (i + 0.5) / 4096;
    return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  });
  const byte = v => BYTE[v <= 0 ? 0 : v >= 1 ? 4095 : (v * 4095) | 0];
  function oklab(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }
  // OKLab to three sRGB bytes at out[o].
  function toBytes(L, a, b, out, o) {
    let l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.291485548 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    out[o] = byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    out[o + 1] = byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    out[o + 2] = byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  }
  // Looks come from other people's screens too: take only what makes sense.
  function colorsOf(look) {
    const list = look && Array.isArray(look.colors) ? look.colors : [];
    return list.filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(-FULL).map(c => c.toLowerCase());
  }

  const PLAIN = oklab('#fff4e2');      // undyed wool
  // A colour as it looks on the wool. Nothing gloomy on this doll: half of what
  // paintings give is dark or nearly grey. Dark colours are lifted, a dull one is
  // made clearer in its own hue, and greys turn lilac (beige or cocoa trousers
  // would look like bare legs). A little of the cream shines through everything.
  function woollen(hex) {
    const [l, a, b] = oklab(hex), grey = 1 - smooth(Math.hypot(a, b) / 0.022), A = a + 0.007 * grey, B = b - 0.018 * grey, c = Math.max(1e-4, Math.hypot(A, B)), clear = Math.hypot(1.1 * c, 0.06 - 0.012 * grey) / c;
    return [0.5 * (l + 0.54 + Math.hypot(l - 0.54, 0.12)), A * clear, B * clear].map((v, i) => lerp(v, PLAIN[i], 0.10));
  }
  // One colour of the patchwork. Its edge belongs to the colour, not to
  // its place in the list, so an old wash keeps its shape while it moves up.
  function wash(hex) {
    const r = rng(hash(hex) + 11), wave = new Float32Array(WIDE), mark = new Float32Array(WIDE), tint = new Float32Array(WIDE);
    const parts = [[1, 0.55], [2, 0.45], [3, 0.30], [5, 0.12]].map(([n, a]) => [n, a * (0.7 + r() * 0.6), r() * TAU]);
    for (let i = 0; i < WIDE; i++) for (const [n, a, p] of parts) wave[i] += a * Math.sin(TAU * n * i / WIDE + p);
    const most = wave.reduce((m, x) => Math.max(m, Math.abs(x)), 0); for (let i = 0; i < WIDE; i++) wave[i] /= most;      // -1..1
    // brush marks, two to eight texels wide, each with a rounded end and a tone of its own (hardly
    // any: streaks down to the feet would look like pleats)
    for (let i = 0; i < WIDE;) {
      const wide = 2 + Math.floor(r() * r() * 7), long = r() * r() - 0.3, tone = (r() - 0.5) * 0.016;
      for (let q = 0; q < wide && i < WIDE; q++, i++) {
        const c = (q + 0.5) / wide * 2 - 1;
        mark[i] = long - 0.30 * c * c + (r() - 0.5) * 0.10; tint[i] = tone + (r() - 0.5) * 0.010;
      }
    }
    // from -> to: how high its edge stands and where it is going; amp: how much
    // that edge wavers, fray: how long its brush marks are; on: not leaving
    return { hex, lab: woollen(hex), wave, mark, tint, from: BELOW, to: BELOW, amp0: 0.012, amp: 0.012, fray0: 0.022, fray: 0.022, on: true };
  }

  // ---------- the paint ----------
  // For the garden the body is a pot instead: paint stands in it in waves. Here
  // the oldest colour lies at the bottom and stays the trousers — both legs, the
  // seat and an almost level waist, as above — and the newest floats on top. Two
  // neighbours run into one another. Mixed in OKLab two that are opposite would
  // meet in a dull olive grey (and by way of the colour wheel in a third colour
  // that no picture had), so whatever clearness is lost on the way is made up
  // for with milk, and the further apart they are the shorter the way.
  const SEEP = CALM ? 0.3 : 0.8, DRY = -0.10, BRIM = 1.08;      // seconds the paint takes to rise; below the feet, and above the neck
  const milk = (x, y, t, out) => {
    const L = lerp(x[0], y[0], t), a = lerp(x[1], y[1], t), b = lerp(x[2], y[2], t), want = lerp(Math.hypot(x[1], x[2]), Math.hypot(y[1], y[2]), t), lost = want > 1e-4 ? 1 - Math.hypot(a, b) / want : 0;
    out[0] = lerp(L, PLAIN[0], 0.75 * lost); out[1] = lerp(a, PLAIN[1], 0.6 * lost); out[2] = lerp(b, PLAIN[2], 0.6 * lost); return out;
  };
  // Where the n edges lie when `of` colours fill the body: the trousers', the others', the surface.
  function levels(n, of) {
    const top = n >= of ? 1 : lerp(0.36, 1, (n - 1) / (of - 1)), waist = n < 2 ? top : Math.min(WAIST[0] - 0.045, 0.36 + 0.265 * (top - 0.36));
    return Array.from({ length: n }, (_, j) => (j === n - 1 ? (n >= of ? BRIM : top) : lerp(waist, top, j / (n - 1))));
  }

  function dyer(THREE) {
    const px = new Uint8Array(WIDE * HIGH * 4), edge = new Float32Array(MOST), map = new THREE.DataTexture(px, WIDE, HIGH, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping;
    map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
    let washes = [], colors = null, k = 1, drawn = 0, step = 0, step0 = 0;      // step: how high a colour is, for the quilt
    // Wool drinks quickly at first, then slower and slower.
    const soaked = () => 1 - (1 - k) ** 2.4;

    // New colours rise from the feet and push the old ones up. When the doll is
    // full the oldest are pushed out at the neck; a colour that is taken away
    // otherwise is squeezed out by the one below it, or runs out at the feet.
    function set(next, now) {
      if (colors && colors.length === next.length && colors.every((c, i) => c === next[i])) return;
      const e = soaked(), n = next.length, band = n > 1 ? cover(n - 1) / (n - 1) : 0, reach = j => (n - 1 - j) * band;
      const old = washes.map(w => ({ ...w, from: lerp(w.from, w.to, e), amp0: lerp(w.amp0, w.amp, e), fray0: lerp(w.fray0, w.fray, e) }));
      // Which of the old colours stay: the lists are compared from the oldest on.
      const hits = []; let from = 0;
      for (const hex of next) { const hit = old.findIndex((w, q) => q >= from && w.on && w.hex === hex); hits.push(hit); if (hit >= 0) from = hit + 1; }
      const first = hits.find(hit => hit >= 0), pushed = n >= FULL && hits[n - 1] === -1 && first > 0;
      // In the order they lie on each other, each going one under the next that stays.
      const all = []; let i = 0;
      const leave = (until, j) => { for (; i < until; i++) all.push(Object.assign(old[i], { to: pushed && i < first ? reach(i - first) : j < n ? reach(j) - 0.2 : BELOW, amp: 0.01, fray: 0.01, on: false })); };
      next.forEach((hex, j) => {
        const hit = hits[j]; leave(hit >= 0 ? hit : hits.slice(j).some(h => h >= 0) ? i : old.length, j);
        all.push(Object.assign(hit < 0 ? wash(hex) : old[i++], j < n - 1 ? { to: reach(j), amp: Math.min(0.045, band * 0.10), fray: Math.min(0.060, band * 0.23) } : { to: 0, amp: 0.010, fray: 0.022 }));
      });
      leave(old.length, n);
      while (all.length > MOST) all.splice(all.findIndex(w => !w.on), 1);
      step0 = lerp(step0, step, e); step = band * (NECKLINE - WAIST[0]);
      washes = all; colors = next; k = now ? 1 : 0; drawn = 0;
      if (now && !pot) paint();
    }
    function paint() {
      const e = soaked(), n = washes.length, grain = kit.grain, { move, seam } = kit.quilt, up = lerp(step0, step, e);
      for (let i = 0; i < WIDE; i++) {
        for (let j = 0; j < n; j++) { const w = washes[j]; edge[j] = height(i, lerp(w.from, w.to, e)) + w.wave[i] * lerp(w.amp0, w.amp, e) + w.mark[i] * lerp(w.fray0, w.fray, e); }
        for (let y = 0; y < HIGH; y++) {
          const o = y * WIDE + i, legs = y / (HIGH - 1), v = legs - move[o] * up; let L = PLAIN[0], a = PLAIN[1], b = PLAIN[2], dyed = 0, j = n - 1;
          while (j > 0 && (j === n - 1 ? legs : v) > edge[j] - SOFT) j--;      // down to the first that hides all below it
          for (; j >= 0 && j < n; j++) {
            const d = (j === n - 1 ? legs : v) - edge[j]; if (d >= SOFT) continue;
            const w = washes[j], q = d <= -SOFT ? 1 : 1 - smooth((d + SOFT) / (2 * SOFT));
            L = lerp(L, w.lab[0] + w.tint[i], q); a = lerp(a, w.lab[1], q); b = lerp(b, w.lab[2], q); dyed = lerp(dyed, 1, q);
          }
          if (seam[o] && dyed && legs > edge[n - 1] + SOFT) { const q = seam[o] * dyed; L = lerp(L, PLAIN[0], q); a = lerp(a, PLAIN[1], q); b = lerp(b, PLAIN[2], q); }      // the stitches
          toBytes(L + grain[o], a, b, px, o * 4); px[o * 4 + 3] = 255 * dyed;
        }
      }
      map.needsUpdate = true;
      if (k >= 1) washes = washes.filter(w => w.on);
    }

    // pot: { of, bands: [{ hex, lab, from, to, amp0, amp, p, q, blend }], rise: 0..1, level: 1 full … 0 poured out, to, pace }
    let pot = null, was = null, fade = 1;      // was: the picture before, while one fades into the other
    // Between two pictures that have nothing to do with one another.
    const dissolve = now => { was = now ? null : px.slice(); fade = now ? 1 : 0; };
    function fill(next, now) {
      if (!next) { if (!pot) return; dissolve(now); pot = null; k = 1; drawn = 0; if (now) paint(); return; }
      const { colors: list, of } = next, n = list.length, first = !pot; if (first) { dissolve(now); pot = { of, bands: [], rise: 1, level: 1, to: 1, pace: 0 }; }
      const old = pot.bands, same = old.length <= n && old.every((b, j) => b.hex === list[j]);
      if (!n && old.length && !now) return drain(SEEP);
      pot.to = 1; pot.pace = 1 / SEEP; if (now || !n) pot.level = 1;
      if (same && old.length === n && pot.of === of && !first) { if (now) flow(); return; }
      if (!same && !first) dissolve(now);
      const at = levels(n, of), step = n > 1 ? (Math.min(1, at[n - 1]) - at[0]) / (n - 1) : 0.1, e = seeped(), seed = n ? hash(list[0]) % 628 / 100 : 0, top = same && old.length ? old[old.length - 1] : null;
      const from = top ? lerp(top.from, top.to, e) : DRY, amp0 = top ? lerp(top.amp0, top.amp, e) : 0.012;
      pot = { of, level: pot.level, to: 1, pace: pot.pace, rise: now || !same || first ? 1 : 0, bands: list.map((hex, j) => {
        const b = same ? old[j] : null, lab = b ? b.lab : woollen(hex), up = j < n - 1 ? woollen(list[j + 1]) : lab, apart = Math.hypot(lab[1] - up[1], lab[2] - up[2]);
        return { hex, lab, from: b ? lerp(b.from, b.to, e) : from, to: at[j], amp0: b ? lerp(b.amp0, b.amp, e) : amp0, amp: j ? Math.min(0.054, 0.38 * step) : 0.012,
          p: seed + j * 2.3, q: seed * 1.7 + j * 1.3, blend: step * lerp(0.24, 0.085, smooth(apart / 0.24)) };
      }) };
      if (now) flow();
    }
    const seeped = () => 1 - (1 - pot.rise) ** 2.4;
    // Runs out from the top down. When nothing is left the pot is empty, and full again only if it is filled.
    function drain(seconds) { if (pot && pot.bands.length) { pot.to = 0; pot.pace = 1 / Math.max(0.05, seconds); } }
    const mixed = [0, 0, 0];
    function flow() {
      const { bands, level } = pot, n = bands.length, e = seeped(), grain = kit.grain, moving = CALM ? 0 : Math.max(Math.sin(Math.PI * pot.rise) * (1 - pot.rise), level < 1 ? Math.sin(Math.PI * level) * 0.8 : 0);
      for (let i = 0; i < WIDE; i++) {
        const a = TAU * (i + 0.5) / WIDE, front = 0.045 * Math.max(0, Math.cos(a)) ** 2; let below = -9;
        // it sloshes a little while it moves: the waves run to and fro and are higher
        for (let j = 0; j < n; j++) {
          const b = bands[j], wave = 0.62 * Math.sin(2 * a + b.p + 1.6 * moving) + 0.38 * Math.sin(3 * a + b.q - 1.1 * moving);
          below = edge[j] = Math.max(below, lerp(b.from, b.to, e) + (j ? 0 : front) + wave * lerp(b.amp0, b.amp, e) * (1 + 0.8 * moving));
        }
        const surface = n ? Math.min(below, lerp(DRY, BRIM, level) + 0.022 * Math.sin(2 * a + 5 * level) + 0.012 * Math.sin(3 * a - 8 * level)) : -9;
        for (let y = 0; y < HIGH; y++) {
          const o = y * WIDE + i, h = y / (HIGH - 1); let c = PLAIN, dyed = 0;
          if (h < surface + SOFT) {
            c = bands[0].lab;
            for (let j = 0; j < n - 1; j++) {
              const w = bands[j].blend, q = (h - edge[j] + w) / (2 * w); if (q <= 0) break;
              c = q >= 1 ? bands[j + 1].lab : milk(c, bands[j + 1].lab, smooth(q), mixed);
            }
            dyed = h <= surface - SOFT ? 1 : 1 - smooth((h - surface + SOFT) / (2 * SOFT));
          }
          const foam = dyed ? 0.34 * Math.max(0, 1 - (surface - h) / 0.045) : 0, d = dyed * (1 - Math.min(0.5, foam));      // paler toward the surface
          toBytes(lerp(PLAIN[0], c[0], d) + grain[o], lerp(PLAIN[1], c[1], d), lerp(PLAIN[2], c[2], d), px, o * 4); px[o * 4 + 3] = 255 * dyed;
        }
      }
      map.needsUpdate = true;
    }
    function pour(dt) {
      if (pot.rise < 1 || pot.level !== pot.to) {
        pot.rise = Math.min(1, pot.rise + dt / SEEP); pot.level = clamp(pot.level + Math.sign(pot.to - pot.level) * pot.pace * dt, 0, 1);
        if (!pot.level) { pot.bands = []; pot.level = pot.to = 1; }
        return true;
      }
      return false;
    }
    return {
      map, fill, drain,
      // how full of paint it is, 0..1
      get full() { return pot && pot.bands.length >= pot.of && pot.to ? pot.level * pot.rise : 0; },
      set: (next, now) => set(next, now || CALM || !!pot),
      update(dt) {
        if (pot || fade < 1) {
          const moves = pot ? pour(dt) : false, rest = pot ? pot.rise === 1 && pot.level === pot.to : true; if (!moves && fade >= 1) return;
          fade = Math.min(1, fade + dt / 0.6); drawn += dt; if (drawn < 0.03 && !(rest && fade >= 1)) return;
          drawn = 0; if (pot) flow(); else paint();
          if (was) { const q = smooth(fade); if (fade < 1) for (let i = 0; i < px.length; i++) px[i] = was[i] + (px[i] - was[i]) * q; else was = null; }
          return;
        }
        if (k >= 1) return;
        k = Math.min(1, k + dt / SOAK); drawn += dt;
        if (drawn >= 0.03 || k >= 1) { drawn = 0; paint(); }      // thirty times a second is plenty
      },
    };
  }

  // ---------- the watering can ----------
  // Milk-white and mint, a seedling on either side. Built round the middle of
  // its belly, the spout toward -z; the hand holds the handle at HANDLE, the
  // water leaves at ROSE.
  const HANDLE = 0.168, ROSE = [0, 0.112, -0.262];
  function canGeometry(THREE) {
    const s = H.sculpt(THREE), MINT = 0x9fdcc6, DEEP = 0x7cc7ae, MILK = 0xfff3dc, LEAF = 0x86b95c;
    s.lathe([[0, -0.092], [0.088, -0.092], [0.104, -0.080], [0.108, -0.055], [0.102, 0.010], [0.092, 0.062], [0.090, 0.078], [0.078, 0.080], [0.072, 0.060], [0, 0.056]], MINT, 0, 0, 0, { seg: 26 });
    s.ring(0, 0.078, 0, 0.085, 0.0105, MILK, { seg: 26, tube: 8 }); s.ring(0, -0.078, 0, 0.100, 0.0100, MILK, { seg: 26, tube: 8 });
    s.tube([[0, -0.045, -0.085], [0, -0.030, -0.135], [0, 0.030, -0.185], [0, 0.082, -0.232]], 0.021, MINT, { seg: 10, along: 14 });
    s.ring(0, -0.046, -0.096, 0.026, 0.008, DEEP, { rx: -1.35, seg: 14, tube: 6 });
    // the rose: a little trumpet with holes, along the spout
    s.lathe([[0.020, 0], [0.026, 0.012], [0.046, 0.036], [0.049, 0.044], [0.043, 0.051], [0, 0.055]], MILK, 0, 0.074, -0.225, { rx: -0.80, seg: 18 });
    for (let i = 0; i < 6; i++) { const a = i * TAU / 5, r = i < 5 ? 0.024 : 0, y = 0.055, x = r * Math.cos(a), z = r * Math.sin(a), c = Math.cos(-0.80), q = Math.sin(-0.80); s.ball(x, 0.074 + y * c - z * q, -0.225 + y * q + z * c, 0.0055, 0.0055, 0.0055, DEEP, { seg: 6 }); }
    s.tube([[0, 0.070, -0.066], [0, 0.140, -0.050], [0, HANDLE, 0.004], [0, 0.150, 0.068], [0, 0.070, 0.128], [0, -0.010, 0.138], [0, -0.048, 0.100]], 0.0135, MILK, { seg: 9, along: 26 });
    for (const q of [-1, 1]) {
      s.cyl(q * 0.104, -0.030, 0, 0.0045, 0.0045, 0.052, LEAF, { seg: 6, rz: q * 0.13 });
      for (const w of [-1, 1]) s.ball(q * 0.1015, 0.012, w * 0.024, 0.007, 0.0145, 0.027, LEAF, { seg: 10, rx: w * 0.55 });
    }
    const g = s.geometry(); g.userData.shared = true; return g;
  }
  // A plant on its way to another place: terracotta, with three leaves. As large as the can, and held in the same way.
  function potGeometry(THREE) {
    const s = H.sculpt(THREE), CLAY = 0xe2976b, RIM = 0xf0ae82, EARTH = 0x9a6a48, LEAF = 0x8fbf55, LIGHT = 0xb4d97c;
    s.lathe([[0, -0.098], [0.066, -0.098], [0.074, -0.090], [0.096, 0.030], [0.086, 0.034], [0, 0.034]], CLAY, 0, 0, 0, { seg: 26 });
    s.lathe([[0.090, 0.018], [0.110, 0.022], [0.114, 0.058], [0.104, 0.066], [0.092, 0.060], [0.090, 0.018]], RIM, 0, 0, 0, { seg: 26 });
    s.ball(0, 0.044, 0, 0.092, 0.016, 0.092, EARTH, { seg: 16 }); s.cyl(0, 0.090, 0, 0.0085, 0.011, 0.090, LEAF, { seg: 8 });
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.4; s.ball(Math.sin(a) * 0.052, 0.128 + i * 0.008, Math.cos(a) * 0.052, 0.030, 0.012, 0.056, i ? LEAF : LIGHT, { seg: 10, ry: a, rx: -0.5 }); }
    const g = s.geometry(); g.userData.shared = true; return g;
  }
  // The water: five strands of drops out of the rose, a wet spot where each
  // lands, and what splashes off it. All one mesh; nothing but its places
  // changes. In the doll's own space, so it goes where the doll goes.
  const STRANDS = 5, DROPS = 12, FALL = 0.36, SPLASH = 2, WATER = STRANDS * (DROPS + 1 + SPLASH), LAND = 0.75;
  function water(THREE, list) {
    const mesh = new THREE.InstancedMesh(kit.drop || (kit.drop = Object.assign(new THREE.SphereGeometry(1, 10, 6), { userData: { shared: true } })), kit.wet || (kit.wet = Object.assign(new THREE.MeshLambertMaterial({ emissive: 0x4a4640 }), { userData: { shared: true } })), WATER);
    mesh.frustumCulled = false; mesh.visible = false;
    const b = [0, 0, 0], colors = list.map(hex => { const [L, x, y] = woollen(hex); toBytes(Math.min(0.90, L + 0.03), x * 1.05, y * 1.05, b, 0); return new THREE.Color().setRGB(b[0] / 255, b[1] / 255, b[2] / 255, THREE.SRGBColorSpace); });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), none = new THREE.Quaternion();
    mesh.setColorAt(0, colors[0]);
    // tip: where it leaves the rose; s: seconds since the first drop, which flows for `long` of them; fade: 1, or less when it is broken off
    function flow(tip, s, long, fade) {
      let n = 0;
      const put = (turn, color) => { m.compose(at, turn, size.multiplyScalar(fade)); mesh.setMatrixAt(n, m); mesh.setColorAt(n++, color); }, skip = () => { size.setScalar(0); at.set(0, -1, 0); put(none, colors[0]); };
      for (let j = 0; j < STRANDS; j++) {
        const side = j - (STRANDS - 1) / 2, x0 = tip.x + side * 0.017, x1 = side * 0.052, z1 = -LAND - (j % 2 ? 0.035 : -0.012), tint = t => colors[(j + STRANDS * Math.floor(clamp(t / long, 0, 0.999) * Math.ceil(colors.length / STRANDS))) % colors.length];
        for (let i = 0; i < DROPS; i++) {
          const lag = (i + j * 0.37 % 1) / DROPS * FALL, born = lag + Math.floor((s - lag) / FALL) * FALL, u = (s - born) / FALL;
          if (born < 0 || born > long) { skip(); continue; }
          // one thread at the rose, coming apart into drops just above the ground
          const fat = 0.0135 + 0.0035 * u + 0.0015 * Math.sin(i * 2.4 + j), long1 = Math.max(fat, tip.y * (0.30 + 1.4 * u) / DROPS * lerp(1.7, 0.55, smooth((u - 0.45) / 0.5)));
          at.set(lerp(x0, x1, u), tip.y * (1 - 0.30 * u - 0.70 * u * u), lerp(tip.z, z1, u)); way.set(x1 - x0, -tip.y * (0.30 + 1.4 * u), z1 - tip.z).normalize();
          size.set(fat, long1, fat); put(q.setFromUnitVectors(up, way), tint(born));
        }
        // soaking into the ground
        const wet = clamp((s - FALL) / 0.5, 0, 1), dry = clamp((s - FALL - long) / 0.45, 0, 1), r = 0.075 * Math.sqrt(wet) * (1 - smooth(dry));
        if (r <= 0.002) skip(); else { at.set(x1 * 1.5, 0.004, z1); size.set(r, 0.007, r * 0.8); put(none, tint(s - FALL)); }
        for (let i = 0; i < SPLASH; i++) {
          const T = 0.34, lag = FALL + (i / SPLASH + j * 0.23 % 1) * T, born = lag + Math.floor((s - lag) / T) * T, u = (s - born) / T, a = j * 2.4 + i * 3.1 + Math.floor(born * 7);
          if (born < FALL || born > long + FALL) { skip(); continue; }
          at.set(x1 + 0.10 * u * Math.sin(a), 0.012 + 0.30 * u * (1 - u), z1 + 0.08 * u * Math.cos(a)); size.setScalar(0.011 * (1 - 0.6 * u)); put(none, tint(born));
        }
      }
      mesh.visible = s > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    return { mesh, flow };
  }

  // ---------- shared by all dolls ----------
  // Made with the first of them, kept for the life of the page.
  let kit = null;
  function common(THREE) {
    if (kit) return kit;
    const at = n => new THREE.Vector3(...BONES[n].slice(1)), r = rng(5);
    const shadow = (H.contact || H.blob)(THREE, 1.10, 0.86), skins = new Map();
    // The cream material in that colour: how much more or less light than the cream one gives back.
    const skinOf = key => {
      if (skins.has(key)) return skins.get(key);
      const { color, cheek } = SKINS.find(s => s.key === key), than = (to, from) => { const a = new THREE.Color(to), b = new THREE.Color(from); return { value: new THREE.Vector3(a.r / b.r, a.g / b.g, a.b / b.b) }; };
      const m = soften(new THREE.MeshLambertMaterial({ vertexColors: true }), null, null, null, { skin: than(color, CREAM), cheek: than(cheek, CORAL) }); m.userData.shared = true; skins.set(key, m); return m;
    };
    shadow.geometry.userData.shared = shadow.material.userData.shared = true;
    kit = {
      cream: creamGeometry(THREE), wool: woolGeometry(THREE), knit: knitTexture(THREE), skinOf, shadow,
      quilt: quilt(),
      // the unevenness of the wool, as a little more or less light
      grain: Float32Array.from({ length: WIDE * HIGH }, (_, i) => {
        const u = (i % WIDE) / WIDE, v = Math.floor(i / WIDE) / HIGH;
        return (r() - 0.5) * 0.016 + 0.016 * Math.sin(TAU * 2 * u + v * 9) * Math.sin(TAU * 3 * u - v * 7);
      }),
      still: new THREE.Matrix4(), inverse: NAMES.map(n => new THREE.Matrix4().makeTranslation(at(n).negate())),
      // which way arms and legs point at rest
      rest: Object.fromEntries([['armL', 'handL'], ['armR', 'handR'], ['legL', 'footL'], ['legR', 'footR']].map(([a, b]) => [a, at(b).sub(at(a)).normalize()])),
      // big enough for anything it does, on a bench too
      reach: new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.35),
    };
    return kit;
  }

  // ---------- poses ----------
  // One pose for the whole page: every doll writes its own into it, frame by
  // frame, starting from REST. Places are in the doll's space, angles in
  // radians; bow, lean and toe are positive forward (and toe up).
  const REST = {
    // the body: where it is, how it leans, turns and tips over, how far it stretches
    x: 0, y: 0, z: 0, lean: 0, turn: 0, roll: 0, tall: 1,
    // the head: down, sideways, cocked, and where it is carried
    bow: 0, look: 0, tilt: 0, hx: 0, hy: 0, hz: 0,
    // hands; feet and the angle of their toes
    lx: BONES.handL[1], ly: BONES.handL[2], lz: BONES.handL[3], rx: BONES.handR[1], ry: BONES.handR[2], rz: BONES.handR[3],
    flx: BONES.footL[1], fly: BONES.footL[2], flz: BONES.footL[3], fla: 0, frx: BONES.footR[1], fry: BONES.footR[2], frz: BONES.footR[3], fra: 0,
    // the elbows: how far from the middle of the arm; the thumb
    elx: 0, ely: 0, elz: 0, erx: 0, ery: 0, erz: 0, thumb: 0,
    // the face: a blink, and the cheeks moving as it chews
    shut: 0, chewL: 0, chewR: 0,
    // the tail wagging, the daisy in its hands
    wag: 0, posy: 0,
    // a snack: how firmly it is held, where before the chest, how tipped, how near the mouth; a hand on the cheek (-1 left, 1 right)
    keep: 0, gy: 0.405, gz: -0.400, ga: 0, near: 0, pat: 0,
    // the watering can: how far it has been lifted before the chest, where that is, how far its nose is down
    lift: 0, cy: 0.50, cz: -0.415, dip: 0,
    // how much the arms belong to a gesture alone, whatever it has eaten; all of it, feet too, turned round (a dance)
    own: 0, spin: 0,
  };
  const P = { ...REST }, WAS = { ...REST };
  // Up between a and b, there until c, down again by d.
  const hill = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
  // Hands and feet, k of the way toward a place.
  function left(k, x, y, z) { P.lx = lerp(P.lx, x, k); P.ly = lerp(P.ly, y, k); P.lz = lerp(P.lz, z, k); }
  function right(k, x, y, z) { P.rx = lerp(P.rx, x, k); P.ry = lerp(P.ry, y, k); P.rz = lerp(P.rz, z, k); }
  function hands(k, x, y, z) { left(k, -x, y, z); right(k, x, y, z); }
  function elbows(k, x, y, z) { P.elx -= k * x; P.ely += k * y; P.elz += k * z; P.erx += k * x; P.ery += k * y; P.erz += k * z; }
  const SMALL = CALM ? 0.3 : 1;      // what shakes, hops and sways

  // Every gesture: how long it takes, where it may happen, and what it adds to
  // the pose at p = 0..1 (s = the same in seconds). k fades it out when it is
  // cut short. Each starts and ends at nothing. (No prototype: the names come
  // over the network too, and 'constructor' is not a gesture.)
  const GESTURES = {
    __proto__: null,
    greet: { T: 1.15, seated: true, pose(p, k) {
      const up = hill(p, 0, 0.09, 0.10, 0.26) * k, bow = hill(p, 0.10, 0.38, 0.50, 0.90) * k;
      P.bow += 0.52 * bow - 0.12 * up; P.hy += 0.012 * up - 0.050 * bow; P.lean += 0.11 * bow; P.wag += bow;
      P.shut = Math.max(P.shut, 1.5 * hill(p, 0.34, 0.40, 0.44, 0.52) * k);      // a blink at the bottom of it
      hands(0.35 * bow, 0.36, 0.38, 0.07);
    } },
    nod: { T: 3.1, seated: true, vary: g => { g.n = Math.random() < 0.5 ? 2 : 3; g.T = 0.3 + g.n * 0.98; }, pose(p, k, s, g) {
      const q = s / 0.98, down = q < g.n ? Math.sin(Math.PI * (q % 1)) ** 2 * k : 0;
      P.bow += 0.50 * down; P.hy -= 0.056 * down; P.lean += 0.055 * down;      // enough to be seen from behind
      P.tilt += 0.07 * g.side * hill(p, 0, 0.2, 0.8, 1) * k;
    } },
    tiptoe: { T: 3.3, pose(p, k, s, g) {
      const up = hill(p, 0.02, 0.17, 0.80, 0.94) * k, land = hill(p, 0.90, 0.95, 0.95, 1) * k;
      const peep = Math.sin((p - 0.17) / 0.63 * TAU * 1.25) * hill(p, 0.17, 0.3, 0.68, 0.8) * k * g.side;      // to this side and to that
      P.y += 0.098 * up - 0.018 * land; P.tall += 0.035 * up - 0.05 * land; P.lean += 0.20 * up;
      P.roll += (0.035 * Math.sin(s * 8.5) - 0.05 * peep) * up;      // not quite steady
      P.hz -= 0.045 * up; P.hy += 0.022 * up; P.bow -= 0.13 * up; P.look += 0.30 * peep; P.tilt -= 0.12 * peep;
      P.fly += 0.045 * up; P.flz -= 0.035 * up; P.fla -= 0.72 * up; P.fry += 0.045 * up; P.frz -= 0.035 * up; P.fra -= 0.72 * up;
      hands(0.95 * up, 0.365, 0.42, 0.130);
    } },
    absorb: { T: 1.45, seated: true, walking: true, pose(p, k, s) {
      const on = hill(p, 0, 0.14, 0.66, 0.96) * k, dip = hill(p, 0.52, 0.60, 0.60, 0.68) * k;
      const jump = Math.sin(Math.PI * clamp((p - 0.62) / 0.26, 0, 1)) * k * (CALM ? 0.3 : 1);
      const shake = CALM ? 0 : Math.sin(s * 50) * hill(p, 0.04, 0.12, 0.40, 0.66) * k;
      P.roll += 0.050 * shake; P.turn += 0.05 * shake; P.tilt -= 0.05 * shake; P.bow -= 0.10 * on; P.hy += 0.014 * on; P.wag += 1.6 * on;
      P.tall += 0.045 * on - 0.05 * dip; P.y += 0.070 * jump; P.fly += 0.045 * jump; P.fry += 0.045 * jump;
      hands(0.85 * on, 0.36, 0.52 + 0.05 * jump, -0.13);
    } },
    flower: { T: 2.1, pose(p, k) {
      const down = hill(p, 0, 0.30, 0.52, 0.86) * k, up = hill(p, 0.74, 0.86, 0.90, 1) * k;
      P.y -= 0.026 * down; P.z += 0.045 * down; P.tall -= 0.14 * down; P.lean += 0.44 * down; P.bow += 0.20 * down - 0.10 * up; P.hy -= 0.02 * down;
      P.flx -= 0.030 * down; P.frx += 0.030 * down; P.flz -= 0.050 * down; P.frz -= 0.050 * down; P.wag += up;      // a squat: the feet stay in sight
      hands(hill(p, 0, 0.14, 0.56, 0.90) * k, lerp(0.075, 0.06, down), lerp(0.42, 0.165, down), lerp(-0.40, -0.52, down));
      P.posy = p < 0.44 ? hill(p, 0.02, 0.12, 1, 2) * k : 0;      // let go while the hands are down
    } },
    give: { T: 1.25, seated: true, pose(p, k) {
      const out = hill(p, 0, 0.16, 0.50, 0.92) * k;
      hands(out, 0.085, 0.545, -0.575); P.gy = lerp(P.gy, 0.533, out); P.gz = lerp(P.gz, -0.595, out); P.near *= 1 - out; P.pat *= 1 - out;      // whatever it holds is held out
      P.lean += 0.16 * out; P.bow += 0.08 * out; P.wag += out;
    } },
    take: { T: 1.8, seated: true, pose(p, k) {
      const out = hill(p, 0.02, 0.20, 0.54, 0.70) * k, hug = hill(p, 0.54, 0.70, 0.84, 1) * k;
      hands(Math.min(1, out + hug), lerp(0.125, 0.085, hug), lerp(0.51, 0.43, hug), lerp(-0.565, -0.385, hug));
      P.lean += 0.14 * out; P.bow -= 0.05 * out; P.tilt += 0.16 * hug; P.tall += 0.03 * hug; P.wag += 1.4 * hug;
    } },
    pat: { T: 2.3, seated: true, pose(p, k, s) {
      const on = hill(p, 0, 0.16, 0.80, 1) * k, tap = Math.max(0, Math.sin(s * 9.5)) * hill(p, 0.14, 0.22, 0.74, 0.84) * k;
      P.lean -= 0.07 * on; P.bow += 0.10 * on; P.tall += 0.012 * tap; P.wag += 1.2 * on; P.shut = Math.max(P.shut, 1.3 * hill(p, 0.30, 0.38, 0.56, 0.66) * k);
      left(on, -0.10, 0.40, -0.325 - 0.055 * tap); right(on, 0.10, 0.37, -0.330 - 0.055 * (on - tap));
    } },
    hiccup: { T: 0.62, seated: true, walking: true, pose(p, k) {
      const up = hill(p, 0, 0.18, 0.22, 0.70) * k; P.y += 0.055 * up; P.tall += 0.06 * up; P.bow -= 0.20 * up; P.shut = Math.max(P.shut, 1.4 * hill(p, 0, 0.14, 0.42, 0.7) * k);
      hands(0.55 * up, 0.375, 0.50, -0.10);
    } },
    // g.x, g.y, g.z: the place for the palm, from the doll's feet (aimed); g.arm: which hand, -1 left, 1 right;
    // g.sits: 1 on a bench. The palm itself is put there last of all (reach), g.on of the way.
    pet: { T: 5, seated: true, vary: (g, how) => { g.hand = how.hand; g.T = how.seconds; }, pose(p, k, s, g) {
      const on = g.on = Math.min(smooth(s / 0.55), smooth((g.T - s) / 0.55)) * k, stands = on * (1 - g.sits), sits = on * g.sits, q = g.arm;
      const low = clamp((0.52 - g.y) / 0.30, 0, 1), far = clamp((Math.hypot(g.x, g.z) - 0.40) / 0.25, 0, 1);
      // On its feet it bends over, the lower the cat lies the more; the other arm keeps the balance.
      P.lean += (0.07 + 0.25 * low + 0.14 * far) * stands; P.tall -= 0.11 * low * stands; P.y -= 0.020 * low * stands; P.flx -= 0.024 * low * stands; P.frx += 0.024 * low * stands;
      (q < 0 ? right : left)(0.6 * stands, -q * 0.345, 0.385, 0.045);
      // On a bench it moves up a little and leans over to that side.
      P.x += 0.10 * q * sits; P.flx += 0.10 * q * sits; P.frx += 0.10 * q * sits; P.turn -= 0.42 * q * sits; P.roll -= 0.16 * q * sits; P.lean += 0.10 * sits;
      P.bow += (0.08 + 0.18 * low) * on; P.tilt += 0.07 * Math.sin(s * 1.9) * on; P.wag += 0.9 * on;
    } },
    // Up with the can, a little too heavy; its nose goes down, and the doll watches where the water lands.
    // from, until: seconds the water runs out of it.
    water: { T: 3, vary: (g, how) => { how = how || {}; g.T = clamp(Number(how.seconds) || 3, 2, 4); g.from = 0.34 * g.T; g.until = 0.76 * g.T; g.colors = colorsOf(how); g.onPour = typeof how.onPour === 'function' ? how.onPour : null; }, pose(p, k, s) {
      const up = hill(p, 0, 0.20, 0.82, 1) * k, heave = hill(p, 0.02, 0.15, 0.17, 0.30) * k, dip = hill(p, 0.23, 0.36, 0.74, 0.86) * k, sway = Math.sin((s - 0.4) * 5) * dip * (CALM ? 0.3 : 1);
      P.lift = Math.max(P.lift, up); P.cy += 0.075 * heave + 0.02 * dip; P.dip += 0.80 * dip + 0.05 * sway - 0.14 * heave;
      P.tall += 0.035 * heave - 0.025 * dip; P.lean += 0.15 * dip - 0.06 * heave; P.bow += 0.20 * dip - 0.12 * heave; P.tilt += 0.10 * dip; P.hy += 0.010 * heave;
      P.roll += 0.022 * sway; P.turn += 0.05 * sway; P.flx -= 0.016 * up; P.frx += 0.016 * up; P.wag += 1.3 * dip;
    } },
    // g.low: 1 on a bench, where it only bobs.
    cheer: { T: 1.6, seated: true, pose(p, k, s, g) {
      const calm = CALM ? 0.25 : 1, soft = calm * (1 - 0.7 * g.low), leap = (a, b) => Math.sin(Math.PI * clamp((p - a) / (b - a), 0, 1)), up = hill(p, 0, 0.14, 0.78, 1) * k;
      const jump = (0.155 * leap(0.12, 0.42) + 0.105 * leap(0.49, 0.74)) * soft * k, squat = (hill(p, 0, 0.07, 0.08, 0.15) + hill(p, 0.40, 0.45, 0.46, 0.53) + 0.8 * hill(p, 0.72, 0.77, 0.78, 0.90)) * soft * k, wave = Math.sin(s * 17) * up * calm;
      P.y += jump; P.fly += 0.92 * jump * (1 - g.low); P.fry += 0.92 * jump * (1 - g.low); P.fla -= 2.2 * jump * (1 - g.low); P.fra -= 2.2 * jump * (1 - g.low); P.tall += 0.28 * jump - 0.085 * squat;
      P.bow -= 0.11 * up; P.tilt += 0.075 * g.side * Math.sin(s * 8.5) * up * calm; P.roll += 0.035 * g.side * Math.sin(s * 8.5) * up * calm; P.wag += 2 * up;
      left(up, -0.455, 0.640 + 0.030 * wave, -0.07); right(up, 0.455, 0.640 - 0.030 * wave, -0.07); P.lx += 0.035 * wave; P.rx += 0.035 * wave;
    } },
    // The hand goes to and fro before the cheek: two who wave are seen from the side, where one beside the head would be behind it.
    wave: { T: 2.1, seated: true, pose(p, k, s) {
      const up = hill(p, 0, 0.13, 0.80, 1) * k, sway = Math.sin(s * 14) * up * (CALM ? 0.35 : 1);
      right(up, 0.370, 0.800, -0.400); P.rx += 0.075 * sway; P.ry += 0.045 * sway; left(0.5 * up, -0.340, 0.390, 0.03);
      P.tilt += 0.09 * up + 0.025 * sway; P.bow -= 0.06 * up; P.roll += 0.030 * up; P.tall += 0.015 * up; P.wag += 1.5 * up;
    } },

    // What a visitor says with one press. The face stays as it is, so the body says all of it, and says it to
    // the back row: everybody sees their own doll from behind.
    laugh: { T: 2.7, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.10, 0.84, 1) * k, ha = Math.abs(Math.sin(s * 11.5)) * hill(p, 0.06, 0.14, 0.74, 0.90) * k * SMALL, fold = hill(p, 0.34, 0.48, 0.62, 0.80) * k;
      P.lean += 0.46 * fold * (1 - 0.5 * g.low) - 0.12 * on; P.bow += 0.40 * fold - 0.24 * on; P.tall += 0.055 * ha - 0.03 * on; P.hy += 0.020 * ha; P.y += 0.020 * ha;
      P.roll += 0.075 * g.side * Math.sin(s * 5.2) * on * SMALL; P.tilt += 0.10 * g.side * on; P.wag += 2 * on; P.shut = Math.max(P.shut, 1.4 * (hill(p, 0.14, 0.18, 0.26, 0.31) + hill(p, 0.50, 0.54, 0.62, 0.67)) * k);
      hands(on, 0.120, 0.365 + 0.012 * ha, -0.345); elbows(on, 0.36, 0.04, 0.10);
    } },
    dance: { T: 3.5, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.10, 0.86, 1) * k, sway = Math.sin(s * 7.2) * on * g.side * (CALM ? 0.4 : 1), up = Math.abs(Math.cos(s * 7.2)) * on * SMALL, stands = 1 - g.low;
      P.x += 0.060 * sway * stands; P.roll -= 0.19 * sway; P.tilt -= 0.13 * sway; P.turn += 0.24 * Math.cos(s * 7.2) * on * SMALL * g.side; P.y += 0.035 * up; P.tall += 0.035 * up - 0.03 * on; P.wag += 2 * on; P.bow -= 0.06 * on;
      P.fly += 0.075 * Math.max(0, sway) * stands; P.flx -= 0.035 * Math.max(0, sway) * stands; P.fry += 0.075 * Math.max(0, -sway) * stands; P.frx += 0.035 * Math.max(0, -sway) * stands;
      left(on, -0.450, 0.590 + 0.17 * sway, -0.14); right(on, 0.450, 0.590 - 0.17 * sway, -0.14); elbows(on, 0.05, -0.07, 0);
    } },
    moved: { T: 3.1, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.15, 0.82, 1) * k, full = hill(p, 0.16, 0.38, 0.66, 0.86) * k, shake = Math.sin(s * 34) * full * (CALM ? 0 : 1);
      P.roll += 0.020 * shake; P.x += 0.004 * shake; P.tall += 0.060 * full - 0.035 * on; P.bow += 0.20 * on - 0.36 * full; P.tilt += 0.19 * g.side * on; P.lean -= 0.07 * full; P.hy += 0.012 * full; P.wag += on;
      hands(on, 0.062, 0.480, -0.365); elbows(on, 0.38, -0.02, 0.14); P.shut = Math.max(P.shut, 1.4 * hill(p, 0.18, 0.23, 0.30, 0.36) * k);
    } },
    gasp: { T: 2.0, seated: true, pose(p, k, s, g) {
      const stands = 1 - g.low, squat = (hill(p, 0, 0.06, 0.07, 0.13) + 0.9 * hill(p, 0.32, 0.37, 0.39, 0.50)) * k * SMALL, jump = Math.sin(Math.PI * clamp((p - 0.08) / 0.25, 0, 1)) * (0.20 - 0.13 * g.low) * k * SMALL;
      const wide = hill(p, 0.05, 0.13, 0.36, 0.50) * k, hush = hill(p, 0.38, 0.52, 0.82, 1) * k;
      P.y += jump; P.tall += 0.32 * jump - 0.10 * squat + 0.02 * wide; P.lean -= 0.16 * wide + 0.05 * hush; P.bow -= 0.20 * wide + 0.05 * hush; P.z += 0.05 * hush * stands; P.wag += wide;
      P.fly += 0.90 * jump * stands; P.fry += 0.90 * jump * stands; P.flx -= 0.40 * jump * stands; P.frx += 0.40 * jump * stands; P.fla += 1.6 * jump * stands; P.fra += 1.6 * jump * stands;
      hands(wide, 0.500, 0.700, -0.05); hands(hush, 0.115, 0.615, -0.400); elbows(hush, 0.34, -0.06, 0.12); P.shut = Math.max(P.shut, 1.5 * (hill(p, 0.56, 0.60, 0.61, 0.65) + hill(p, 0.69, 0.73, 0.74, 0.78)) * k);
    } },
    shy: { T: 3.0, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.14, 0.84, 1) * k, twist = Math.sin(s * 5.4) * on * (CALM ? 0.4 : 1), stands = on * (1 - g.low);
      P.turn += 0.34 * twist; P.roll += 0.055 * twist; P.bow += 0.17 * on; P.tilt += (0.15 + 0.07 * Math.sin(s * 2.7)) * g.side * on; P.lean += 0.05 * on; P.tall -= 0.025 * on; P.wag += 1.2 * on;
      left(on, -0.235, 0.672, -0.335); right(on, 0.235, 0.684, -0.335); elbows(on, 0.34, -0.08, 0.12); P.shut = Math.max(P.shut, 1.4 * hill(p, 0.36, 0.41, 0.47, 0.53) * k);
      P.flx += 0.030 * stands; P.frx -= 0.022 * stands; P.frz -= 0.045 * stands; P.fra += 0.12 * stands;      // the knees together
    } },
    thanks: { T: 2.9, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.13, 0.86, 1) * k, down = hill(p, 0.16, 0.36, 0.60, 0.84) * k, stands = 1 - g.low;
      P.lean += (0.70 - 0.36 * g.low) * down; P.bow += 0.40 * down - 0.05 * on; P.z += 0.10 * down * stands; P.hy -= 0.02 * down; P.tall += 0.02 * on; P.wag += 1.4 * down;
      hands(on, 0.052, 0.500, -0.400); elbows(on, 0.36, -0.03, 0.14); P.shut = Math.max(P.shut, 1.4 * hill(p, 0.32, 0.37, 0.50, 0.56) * k);
    } },
    // g.brim, g.crown: how wide and how high what it wears is. Round it all in a curve, each arm one half of the
    // heart; something too tall for that has the hands meet before it, g.front from the middle of the head.
    heart: { T: 3.0, seated: true, vary: (g, how, hat) => Object.assign(g, hat), pose(p, k, s, g) {
      const u = hill(p, 0, 0.20, 0.84, 1) * k, y = g.front ? 1.40 : Math.max(1.33, g.crown + 0.06), x = 0.050, wide = 2 * (Math.max(0.50, g.brim + 0.09) - 0.056 - x / 4), way = 1.7 * u * (1 - u), beat = Math.sin(s * 6.2) * u * SMALL;
      hands(u, x, y + 0.010 * beat, -0.045 - g.front); P.lx -= way; P.rx += way; elbows(u * u, wide - (0.222 + x) / 2 + 0.02 * beat, y + 0.36 - (0.559 + y) / 2, 0.10 * smooth(g.front / 0.1));
      P.roll += 0.075 * Math.sin(s * 4.1) * g.side * u * SMALL; P.tilt += 0.06 * Math.sin(s * 4.1 - 0.5) * g.side * u * SMALL; P.tall += 0.025 * u + 0.012 * beat; P.bow -= 0.05 * u; P.wag += 1.6 * u;
    } },
    thumb: { T: 2.4, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0.02, 0.14, 0.82, 1) * k, back = hill(p, 0, 0.07, 0.07, 0.14) * k, push = hill(p, 0.08, 0.16, 0.18, 0.32) * k, nod = (hill(p, 0.34, 0.42, 0.42, 0.52) + hill(p, 0.52, 0.60, 0.60, 0.70)) * k;
      right(on, 0.405, 0.690 + 0.035 * push, -0.450 - 0.080 * push + 0.12 * back); P.thumb = hill(p, 0.10, 0.19, 0.80, 0.90) * k; left(on, -0.325, 0.335, -0.070); P.elx -= 0.17 * on; P.ely += 0.04 * on; P.elz += 0.06 * on;      // the other on its hip
      P.lean += 0.09 * on - 0.10 * back; P.turn -= 0.16 * on; P.roll += 0.060 * on; P.tilt += 0.10 * on; P.bow += 0.17 * nod; P.y += 0.045 * push * (1 - g.low) * SMALL; P.tall += 0.03 * push; P.wag += 1.3 * on;
    } },
    clap: { T: 2.6, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.10, 0.86, 1) * k, apart = 0.5 - 0.5 * Math.cos(s * TAU * 3.6);
      hands(on, lerp(0.058, 0.470, apart), 0.610 + 0.06 * apart, lerp(-0.455, -0.250, apart)); elbows(on, 0.20, -0.08, 0.06);
      P.tall += 0.022 * (1 - apart) * on * SMALL; P.y += 0.022 * apart * on * SMALL; P.roll += 0.060 * g.side * Math.sin(s * 5.65) * on * SMALL; P.tilt += 0.08 * g.side * Math.sin(s * 5.65 - 0.4) * on * SMALL; P.bow += (0.05 * (1 - apart) - 0.06) * on; P.wag += 1.8 * on;
    } },
    look: { T: 3.7, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.11, 0.86, 1) * k, q = (hill(p, 0.06, 0.20, 0.38, 0.52) - hill(p, 0.46, 0.60, 0.80, 0.96)) * g.side * k, far = Math.abs(q);
      P.turn += 0.46 * q; P.look += 0.34 * q; P.lean += 0.11 * far; P.tilt -= 0.09 * q; P.tall += 0.035 * far; P.bow -= 0.05 * on; P.wag += 0.5 * on; P.roll -= 0.05 * q;
      right(on, 0.315, 0.905, -0.335); P.erx += 0.12 * on; P.ery -= 0.04 * on; left(0.8 * on, -0.350, 0.400, 0.06);
      P.fly += 0.03 * Math.max(0, q) * (1 - g.low); P.fry += 0.03 * Math.max(0, -q) * (1 - g.low);
    } },
    gaze: { T: 4.0, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.15, 0.84, 1) * k, sigh = hill(p, 0.40, 0.54, 0.60, 0.80) * k, drift = Math.sin(s * 2.3) * on * (CALM ? 0.4 : 1), stands = on * (1 - g.low);
      P.tilt += 0.25 * on + 0.03 * drift; P.bow -= 0.11 * on; P.lean += 0.10 * on - 0.05 * sigh; P.roll += 0.055 * drift; P.x -= 0.016 * drift; P.tall += 0.045 * sigh; P.hx -= 0.012 * on; P.wag += 0.8 * on;
      left(on, -0.185, 0.630, -0.365); right(on, -0.055, 0.590, -0.400); elbows(on, 0.26, -0.08, 0.10); P.shut = Math.max(P.shut, 1.4 * hill(p, 0.44, 0.48, 0.56, 0.62) * k);
      P.fry += 0.075 * stands; P.frz += 0.115 * stands; P.fra -= 0.85 * stands;      // one foot up behind
    } },
    stretch: { T: 3.3, seated: true, vary: (g, how, hat) => Object.assign(g, hat), pose(p, k, s, g) {
      const u = hill(p, 0.02, 0.24, 0.66, 0.82) * k, stands = 1 - g.low, side = Math.sin((p - 0.24) / 0.42 * TAU) * hill(p, 0.24, 0.32, 0.58, 0.66) * k * g.side, out = hill(p, 0.76, 0.86, 0.88, 1) * k, shiver = Math.sin(s * 40) * hill(p, 0.28, 0.34, 0.40, 0.48) * k * (CALM ? 0 : 1);
      hands(u, Math.max(0.50, g.brim + 0.10), 1.150, 0.02); elbows(u, 0.09, -0.04, 0.02); P.tall += 0.115 * u - 0.075 * out; P.y += 0.055 * u * stands; P.lean -= 0.13 * u - 0.07 * out; P.bow -= 0.26 * u - 0.10 * out; P.roll += 0.17 * side + 0.008 * shiver;
      P.fly += 0.045 * u * stands; P.fry += 0.045 * u * stands; P.fla -= 0.70 * u * stands; P.fra -= 0.70 * u * stands; P.shut = Math.max(P.shut, 1.4 * hill(p, 0.28, 0.33, 0.44, 0.50) * k); P.wag += out;
    } },
    tummy: { T: 3.0, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.12, 0.86, 1) * k, x = Math.cos(s * 6.2) * on, y = Math.sin(s * 6.2) * on, up = hill(p, 0.50, 0.64, 0.80, 0.94) * k, growl = Math.sin(s * 46) * hill(p, 0.24, 0.29, 0.36, 0.44) * k * (CALM ? 0 : 1);
      right(on, 0.055 + 0.085 * x, 0.360 + 0.060 * y, -0.365); left(on, -0.165, 0.315, -0.330); elbows(on, 0.36, 0.03, 0.10);
      P.bow += 0.27 * on - 0.32 * up; P.tilt += 0.17 * g.side * up; P.lean -= 0.07 * on; P.x -= 0.020 * x * SMALL * (1 - g.low); P.roll += 0.060 * x * SMALL; P.tall += 0.012 * y - 0.02 * on + 0.010 * growl; P.wag += on;
    } },
    // Each time a little deeper; from the third it wakes with a jerk, and shakes it off.
    doze: { T: 4.8, seated: true, pose(p, k, s, g) {
      const sink = hill(p, 0.02, 0.17, 0.19, 0.25) * 0.36 + hill(p, 0.26, 0.42, 0.44, 0.50) * 0.62 + hill(p, 0.51, 0.72, 0.77, 0.80), d = sink * k, wake = hill(p, 0.775, 0.81, 0.84, 0.92) * k, shake = Math.sin(s * 21) * hill(p, 0.86, 0.89, 0.93, 1) * k * SMALL;
      P.bow += 0.62 * d - 0.24 * wake; P.lean += 0.22 * d - 0.09 * wake; P.roll += 0.17 * d * g.side; P.tilt += 0.10 * d * g.side; P.tall += 0.05 * wake - 0.06 * d; P.y += 0.060 * wake * SMALL; P.look += 0.30 * shake; P.wag += wake;
      P.fly += 0.045 * wake * SMALL * (1 - g.low); P.fry += 0.045 * wake * SMALL * (1 - g.low); hands(0.55 * d, 0.270, 0.335, -0.10); hands(0.9 * wake, 0.440, 0.520, -0.06);
      P.shut = Math.max(P.shut, 1.4 * (hill(p, 0.12, 0.16, 0.19, 0.23) + hill(p, 0.36, 0.40, 0.44, 0.48) + hill(p, 0.64, 0.69, 0.76, 0.79)) * k);
    } },
    // Tap, tap, tap; a sigh, and on it goes.
    type: { T: 3.8, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.10, 0.88, 1) * k, sigh = hill(p, 0.52, 0.62, 0.68, 0.78) * k, tap = on * (1 - sigh), beat = Math.sin(s * 16) * tap * (CALM ? 0.4 : 1);
      left(on, -0.125, 0.350 + 0.048 * Math.max(0, beat), -0.375); right(on, 0.125, 0.350 + 0.048 * Math.max(0, -beat), -0.375); elbows(on, 0.36, 0.02, 0.10);
      P.bow += 0.25 * tap - 0.12 * sigh; P.lean += 0.05 * tap - 0.05 * sigh; P.roll += 0.022 * Math.sin(s * 3.3) * tap; P.tall += 0.050 * hill(p, 0.52, 0.60, 0.62, 0.68) * k - 0.055 * hill(p, 0.64, 0.70, 0.74, 0.82) * k;
      P.shut = Math.max(P.shut, 1.4 * hill(p, 0.62, 0.65, 0.70, 0.74) * k); P.wag += 0.6 * on;
    } },
    beckon: { T: 2.8, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.13, 0.84, 1) * k, c = 0.5 - 0.5 * Math.cos(s * TAU * 1.55), in_ = c * on;
      right(on, 0.400 - 0.05 * c, 0.900 - 0.280 * c, -0.450 - 0.110 * Math.sin(Math.PI * c) + 0.05 * c); P.erx += 0.08 * on; left(0.7 * on, -0.350, 0.400, 0.04);
      P.lean += 0.10 * on - 0.13 * in_; P.bow += 0.10 * in_ - 0.05 * on; P.tilt += 0.12 * on; P.roll += 0.04 * on; P.y += 0.018 * in_ * SMALL; P.tall += 0.02 * on - 0.02 * in_; P.wag += 1.7 * on;
    } },
    glad: { T: 1.25, seated: true, pose(p, k, s, g) {
      const on = hill(p, 0, 0.16, 0.72, 1) * k, jump = (0.060 * Math.sin(Math.PI * clamp((p - 0.12) / 0.26, 0, 1)) + 0.040 * Math.sin(Math.PI * clamp((p - 0.42) / 0.24, 0, 1))) * k * SMALL, stands = 1 - g.low;
      P.y += jump; P.fly += 0.8 * jump * stands; P.fry += 0.8 * jump * stands; P.tall += 0.5 * jump; P.tilt += 0.13 * g.side * on; P.bow -= 0.07 * on; P.wag += 2 * on; hands(on, 0.350, 0.480, -0.200);
    } },
  };

  // As long as it goes on; the steps are those of js/hall-dance.js, from the beat alone. (own: here, for it does not come and go with the length.)
  if (H.dance) GESTURES.steps = { T: 60, vary: (g, how) => { g.beat = how.beat; g.key = how.key; g.T = how.seconds; g.at = 0; }, pose(p, k, s, g) { const on = smooth(s / 0.45) * k; H.dance.pose(g.key, g.at, on, P, HAND); P.own = Math.max(P.own, on); } };
  const HAND = { left, right, hands, elbows };

  const SAID = ['laugh', 'dance', 'moved', 'gasp', 'shy', 'thanks', 'heart', 'thumb', 'clap', 'look', 'gaze', 'stretch', 'tummy', 'doze', 'beckon', 'type', 'glad'].map(name => GESTURES[name]); for (const G of SAID) G.own = true;

  // For a polaroid: held, the same on every screen. low: 1 on a chair.
  const POSED = {
    __proto__: null,
    stand() { P.tilt = 0.05; hands(1, 0.350, 0.392, -0.030); },
    wave() { P.tilt = 0.11; P.bow = -0.05; P.roll = 0.035; P.tall = 1.015; right(1, 0.452, 0.735, -0.170); left(1, -0.345, 0.392, 0.010); },
    cheer(low) {
      const up = 0.125 * (1 - low); P.y = up; P.fly += 0.92 * up; P.fry += 0.92 * up; P.fla -= 2.4 * up; P.fra -= 2.4 * up; P.flx -= 0.018; P.frx += 0.018; P.tall = 1.035;
      P.bow = -0.11; P.tilt = 0.06; P.roll = 0.03; left(1, -0.452, 0.655, -0.070); right(1, 0.452, 0.640, -0.070);
    },
    // Both hands to its cheeks, the head cocked, the knees together.
    shy(low) { P.bow = 0.13; P.tilt = 0.19; P.look = 0.12; P.roll = 0.045; P.lean = 0.03; P.turn = 0.10; left(1, -0.225, 0.668, -0.330); right(1, 0.250, 0.700, -0.300); if (!low) { P.flx += 0.034; P.frx -= 0.020; P.frz -= 0.045; P.fra = 0.10; } },
    sit() { P.tilt = 0.06; P.bow = -0.03; },
  };

  // What needs the hands so much that a watering can is put away for it.
  const FULLHANDED = new Set(['flower', 'give', 'take', 'pat', 'pet', 'cheer', 'wave'].map(name => GESTURES[name]).concat(SAID, GESTURES.steps || []));

  // How a snack is eaten, by its type (hall-catalog.js): one round lasts T
  // seconds, `touch` are the moments it meets the place where the mouth would
  // be (doll.onBite is called then), `reach` how far up the snack that happens
  // (`straw`: also how far to the side), and pose(e) the pose e seconds into the
  // round. Chewing is told by small movements of the head and the cheeks.
  const MEALS = {
    // two sips with the head back, then a contented sigh
    drink: { T: 4.0, touch: [0.62, 1.36], reach: 1, straw: true, pose(e) {
      const sip = hill(e, 0.46, 0.66, 0.90, 1.16) + hill(e, 1.20, 1.40, 1.62, 1.86), sigh = hill(e, 2.16, 2.3, 2.62, 2.86);
      P.near = hill(e, 0.12, 0.56, 1.72, 2.2); P.ga += 0.24 * P.near + 0.36 * sip; P.bow -= 0.13 * sip; P.chewL += 0.6 * sip; P.chewR += 0.6 * sip;
      P.tall += 0.026 * sigh; P.hy += 0.010 * sigh; P.tilt += 0.10 * hill(e, 2.3, 2.6, 3.1, 3.5); P.wag += sigh;
    } },
    // a snap, then chewing
    bite: { T: 3.1, touch: [0.50], reach: 0.9, pose(e) {
      const chew = hill(e, 0.72, 0.88, 2.42, 2.74), c = Math.sin(e * 14.5) * chew;
      P.near = hill(e, 0.10, 0.46, 0.62, 1.02); P.bow += 0.15 * hill(e, 0.34, 0.50, 0.56, 0.86) + 0.032 * c; P.hy += 0.005 * c; P.tall += 0.010 * c; P.roll += 0.03 * Math.sin(e * 3.6) * chew;
      P.chewL += chew * 0.5 + 0.5 * c; P.chewR += chew * 0.5 - 0.5 * c;
    } },
    // two licks, then a hand to the cheek: so sweet
    sweet: { T: 3.6, touch: [0.56, 1.16], reach: 0.74, pose(e, side) {
      const lick = hill(e, 0.42, 0.56, 0.60, 0.92) + hill(e, 1.02, 1.16, 1.20, 1.52), yum = hill(e, 1.76, 2.08, 2.96, 3.36);
      P.near = hill(e, 0.12, 0.50, 1.44, 1.86); P.bow += 0.10 * hill(e, 0.3, 0.5, 1.3, 1.6) - 0.15 * lick; P.tilt += 0.17 * side * yum; P.tall += 0.018 * yum; P.wag += yum; P.pat = side * yum;
      P.chewL += 0.6 * lick; P.chewR += 0.6 * lick;
    } },
  };

  // ---------- one doll ----------
  // Something that follows late and swings past: s = [place, speed]. In small
  // steps, or it would run away on a slow phone.
  function spring(s, to, stiff, damp, dt) {
    for (let n = Math.ceil(dt / 0.02), h = dt / n; n > 0; n--) { s[1] += ((to - s[0]) * stiff - s[1] * damp) * h; s[0] += s[1] * h; }
    return s[0];
  }

  function make({ THREE, posing = false, fine = false, posed = false, by = null }) {
    const sewn = { value: null }, cloth = H.patches ? H.patches.cloth(THREE, sewn, fine || posing) : { set: async () => {}, update() {}, dispose() {} }; let ready = Promise.resolve();
    const K = common(THREE), dye = dyer(THREE), root = new THREE.Group(), rig = new THREE.Group(), bone = {};
    for (const n of NAMES) {
      const [on, x, y, z] = BONES[n], over = BONES[on] || [null, 0, 0, 0], b = bone[n] = new THREE.Bone();
      b.position.set(x - over[1], y - over[2], z - over[3]); (bone[on] || rig).add(b);
    }
    const skeleton = new THREE.Skeleton(NAMES.map(n => bone[n]), K.inverse), shine = { value: new THREE.Vector2() }, wool = soften(new THREE.MeshLambertMaterial({ map: dye.map }), K.knit, sewn, shine);
    function skinned(geometry, material) {
      const o = new THREE.SkinnedMesh(geometry, material); o.bind(skeleton, K.still); o.boundingSphere = K.reach;
      return o;
    }
    const shadow = K.shadow.clone(), flesh = skinned(K.cream, K.skinOf('cream'));
    root.add(shadow, rig, flesh, skinned(K.wool, wool));
    // Where things are put on: hats and glasses round the head's centre, neck
    // pieces round the ring, a snack at the grip between the hands.
    const onHead = new THREE.Group(), onNeck = new THREE.Group(), grip = new THREE.Group();
    onHead.position.y = HY - NECK; onNeck.position.y = RIG.neck.y - HIP; bone.head.add(onHead); bone.body.add(onNeck, grip);

    const motion = { speed: 0, seat: 0, lie: null }, worn = { head: null, face: null, neck: null }, acts = [];
    let dressed = false, gone = false, top = 0, target = null;
    // moving about: how much it walks, runs and sits (0..1), the stride, the landing after a hop, the head's turn
    let t = Math.random() * 60, walk = 0, run = 0, stride = 0, sit = 0, seatY = H.SEAT_Y, land = 0, turning = 0, look = 0, fresh = true;
    // after something good to eat: how it moves, how much of each (0..1), how high the jump is, how the round belly shakes
    let mood = null, bouncy = 0, airy = 0, tubby = 0, jump = 0; const belly = [0, 0];
    // by itself: when it blinks next, and when it cocks its head or glances aside
    let blinkIn = 1 + Math.random() * 4, blink = 0, restless = 3 + Math.random() * 6, tiltTo = 0, tilt = 0, glanceTo = 0, glance = 0;
    // the snack: which it should have, the one in its hands, half its width and where the mouth meets it; whether it eats, and how far it has got
    const tip = new THREE.Vector3();
    let wanted = null, held = null, wide = 0.07, meal = MEALS.bite, eating = false, course = false, eatT = 0, bites = 0, keep = 0, hungry = 0;
    // the tail follows the body a moment late
    const loose = { roll: [0, 0], y: [0, 0], turn: [0, 0], cape: [0, 0], hem: [0, 0], side: [0, 0] };
    // what is sewn on: which pieces, and their meshes; whether there is a cape
    let suit = [], suited = '', caped = false, bulk = 0;
    let yaw = 0, wagT = 0;
    // the paint in its body, and what setPaint said last: they differ once it is poured out; the watering can: whether it should
    // hold one, the model, how much of it is there (0..1); the pouring that is going on
    let stance = posed ? { name: 'stand', seat: 0, k: 1, from: { ...REST } } : null;      // held for a photograph: where it comes from, how far it has got
    let paint = null, said = null, carries = false, potted = false, pail = null, there = 0, watering = null, bloom = null;
    let knees = null, kneltAs = 'open', knelt = 0, kneltFor = 0;      // whether it kneels and how; how far down it is (0..1), for how long
    let gun = null, aimG = null, gunK = 0;      // the water pistol: how it is held (the last one while it is put away), and how much of it is there (0..1)
    const palm = { hand: null, arm: 1, on: 0, x: 0, y: 0, z: 0 };
    let lain = 0, bed = null, settled = 0, swell = 0, napIn = 2 + Math.random() * 3, nap = 0, napFor = 0;      // on a bed: how far it lies (0..1), on what, for how long nothing has kept it up; its belly as it breathes; its eyes
    let gaze = 0, nestling = null, snug = 0, wasNest = 'arms';      // whether it holds a cat, how much its arms are where that takes them, and which way

    const doll = {
      root, onBite: null, setLook: look => setLook(look), setPaint, play, hold, lookAt, update,
      repaint() { if (!said) return; paint = said; if (watering) watering.told = true; else dye.fill(paint, false); },
      can(on, what) { carries = !!on; if (on) potted = what === 'pot'; },
      gun(what) { gun = what || null; if (gun) aimG = gun; }, gunAt,
      cradle(which) { nestling = which === 'arms' || which === 'lap' ? which : null; if (nestling) wasNest = nestling; }, nest,
      setMotion(m) { motion.speed = m.speed || 0; motion.seat = m.seat || 0; motion.lie = m.seat && m.lie || null; },
      clasp(hand, arm = 1) { tie.hand = hand || null; if (hand) tie.want = arm; },
      kneel(how, hand = null) { knees = how || null; if (!knees) return; if (!knelt) kneltFor = 0; kneltAs = knees; palm.hand = hand; },
      eat(on) { eating = !!on; if (!on) course = false; },
      mood(name) { mood = name; },
      leap(k = 1) { if (gone || stance || motion.seat) return false; if (leapT < 0 || leapT > UP + AIR) leapT = leapT < 0 ? 0 : UP * 0.5; else if (leapT > UP + AIR * 0.5 && !leapMore) leapMore = true; else return false; leapK = k; return true; },
      height: () => top, ready: () => ready, get high() { return high; }, get lain() { return smooth(lain); },
      pose(name, { seat = 0, lie = null, now = false } = {}) {
        if (!stance) return; if (!POSED[name]) name = 'stand';
        stance = { name, seat, lie: seat && name === 'sit' ? lie : null, k: now || CALM ? 1 : 0, from: { ...stance.at } }; update(0);
      },
      glance(a) { if (Math.abs(a - gaze) < 1e-4) return; gaze = a; if (stance) update(0); },
      dispose() {
        if (gone) return; gone = true;
        while (acts.length) { const g = acts.pop(); if (g.rain) H.dispose(g.rain.mesh); g.done(!!g.poured); }
        for (const slot in worn) wear(slot, null);
        if (bloom) H.dispose(bloom.model); if (pail) H.dispose(pail);
        if (held) H.dispose(held.model);
        cloth.dispose(); H.dispose(root); skeleton.dispose();
      },
    };

    // ---- what it wears and holds ----
    const itemOf = key => (key && H.items && window.hallItem ? window.hallItem(key) : null);
    function wear(slot, key, parent) {
      const item = itemOf(key); if (!item || item.slot !== slot) key = null;
      if ((worn[slot] ? worn[slot].key : null) === key) return;
      if (worn[slot]) { H.dispose(worn[slot].model); worn[slot] = null; }
      const model = key ? H.items.build(THREE, key) : null; if (!model) return;
      worn[slot] = { key, model, box: new THREE.Box3().setFromObject(model) }; parent.add(model);
    }
    function setLook(l, bare) {
      l = l || {}; const now = !dressed || !!stance; dye.set(colorsOf(l), now); ready = cloth.set(l.patches, now); dressed = !bare;
      wear('head', l.head, onHead); wear('face', l.face, onHead); wear('neck', l.neck, onNeck); dressUp(l); blossom(l.flower); flesh.material = K.skinOf(cleanSkin(l.skin));
      top = HY + Math.max(HD.ry, worn.head ? worn.head.box.max.y : 0, bloom ? bloom.top : 0);
    }
    // Wrists, hands, waist and back. Under a cape that comes down over it the tail is tucked in.
    function dressUp(l) {
      const keys = FITS.map(slot => { const i = itemOf(l[slot]); return i && i.slot === slot ? i.key : ''; }), now = keys.join(); if (now === suited) return;
      suited = now; for (const o of suit) { o.removeFromParent(); o.geometry.dispose(); }
      const worn = keys.map((key, i) => (key ? fit(THREE, FITS[i], key) : [])), low = worn[4].reduce((y, p) => { for (let i = 1; i < p.at.length; i += 3) y = Math.min(y, p.at[i]); return y; }, 1);
      suit = sew(THREE, worn.flat()).map(s => { const o = skinned(s.geometry, s.material); o.renderOrder = s.order; root.add(o); return o; });
      // (how far it stands out behind: a cape is soft and lies flat, a bag is not)
      bulk = clamp((worn[4].reduce((z, p) => { for (let i = 2; i < p.at.length; i += 3) z = Math.max(z, p.at[i]); return z; }, 0) - 0.40) * 0.6, 0, 0.10);
      caped = !!worn[4].length; const tucked = low < 0.30; bone.tail.scale.setScalar(tucked ? 0.5 : 1); bone.tail.position.z = BONES.tail[3] - (tucked ? 0.05 : 0);
    }
    // The flower it has grown. Hall.gardenFlower makes it as it sits on a bare head; here it is moved
    // over the head to the first place where the hat is not in its way, down to the ear, and otherwise
    // to where the hat stands out least, on top of it.
    function blossom(text) {
      const G = H.gardenFlower, hat = worn.head ? worn.head.model : null; text = text && G && G.build ? (G.clean ? G.clean(text) : text) : null;
      if ((bloom ? bloom.text : null) === (text || null) && (!bloom || bloom.hat === hat)) return;
      if (bloom) { H.dispose(bloom.model); bloom = null; }
      const model = text ? G.build(THREE, text) : null; if (!model) return;
      const box = new THREE.Box3().setFromObject(model), was = box.getCenter(new THREE.Vector3()).normalize(), skin = d => 1 / Math.hypot(d.x / HD.rx, d.y / HD.ry, d.z / HD.rz), p = new THREE.Vector3(); if (!was.lengthSq()) was.set(0, 1, 0);
      const seen = []; if (hat) { hat.updateWorldMatrix(true, true); const home = onHead.matrixWorld.clone().invert(); hat.traverse(o => { const a = o.isMesh ? o.geometry.attributes.position : null; for (let i = 0; a && i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(home); const far = p.length(); if (far > 0.2) seen.push(p.x / far, p.y / far, p.z / far, far); } }); }
      let best = null, least = 1e9;
      for (const [x, y, z] of [[0.52, 0.79, -0.33], [0.72, 0.52, -0.46], [0.90, 0.18, -0.40], [0.93, -0.06, -0.36]]) {
        const d = new THREE.Vector3(x, y, z).normalize(); let out = 0;
        for (let i = 0; i < seen.length; i += 4) if (d.x * seen[i] + d.y * seen[i + 1] + d.z * seen[i + 2] > 0.965) out = Math.max(out, seen[i + 3] - skin(d));
        if (out < 0.012) out = 0; if (out < least) { least = out; best = d; }
        if (!out) break;
      }
      const holder = new THREE.Group(); holder.quaternion.setFromUnitVectors(was, best); holder.position.copy(best).multiplyScalar(skin(best) + least).sub(was.multiplyScalar(skin(was)).applyQuaternion(holder.quaternion));
      holder.add(model); const top = new THREE.Box3().setFromObject(holder).max.y; onHead.add(holder); bloom = { text, hat, model: holder, top };
    }
    function setPaint(p) {
      const had = paint; paint = said = p && Array.isArray(p.colors) ? { colors: colorsOf(p), of: clamp(Math.round(Number(p.of)) || 1, 1, FULL), shine: p.shine !== false } : null;
      if (!watering) dye.fill(paint, fresh || !!stance);
      else if (!had || !paint || had.of !== paint.of || had.colors.join() !== paint.colors.join()) watering.told = true;      // (or it was only dressed anew)
    }
    // Only a wish: snack() puts the old one away first, then takes the new one out.
    // make: () => a model, of what is no snack out of the bag (a bite at a picnic, js/hall-picnic.js); key is any name for it then.
    let made = null; function hold(key, make = null) { const item = itemOf(key); made = key ? make : null; wanted = make || (item && item.slot === 'snack') ? key : null; }
    function change() {
      if (held) { H.dispose(held.model); held = null; }
      const model = wanted ? (made ? made() : H.items.build(THREE, wanted)) : null; if (!model) { wanted = null; return; }
      const box = new THREE.Box3().setFromObject(model); held = { key: wanted, model };
      meal = MEALS[(itemOf(wanted) || {}).type] || MEALS.bite; wide = clamp(box.max.x * 0.7, 0.052, 0.095);
      // It meets the mouth `reach` of the way up, on the side toward the face: the end of a straw, the rim of a cup.
      let n = 0, x = 0, z = -1; const y = box.max.y * meal.reach;
      model.traverse(o => {
        const p = o.isMesh ? o.geometry.attributes.position : null;
        for (let i = 0; p && i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.y - y) < 0.015) { n++; x += v.x; z = Math.max(z, v.z); } }
      });
      tip.set(n && meal.straw ? x / n : 0, y, n ? z : 0); grip.add(model);
    }
    function lookAt(x, z) { target = x == null || z == null ? null : { x, z }; }

    // ---- gestures ----
    const may = G => (!motion.seat || G.seated) && (motion.speed <= 0.05 || G.walking);
    function play(name, how) {
      const G = GESTURES[name]; if (gone || !G || !may(G)) return Promise.resolve();
      return new Promise(done => {
        const g = { G, t: 0, T: G.T, fade: 1, cut: false, side: Math.random() < 0.5 ? -1 : 1, hand: null, arm: 0, on: 0, low: motion.seat ? 1 : 0, done };
        if (G.vary) G.vary(g, how, G === GESTURES.heart || G === GESTURES.stretch ? hatted() : null);
        acts.forEach(cut); acts.push(g);
      });
    }
    // How wide and how high it is about the head; and if that is more than 1.44 m, how far forward the hat comes above 1.32.
    function hatted() {
      const hat = worn.head, out = { brim: HD.rx, crown: top, front: 0 }; if (!hat) return out;
      out.brim = Math.max(HD.rx, hat.box.max.x, -hat.box.min.x); if (top < 1.44) return out;
      const p = new THREE.Vector3(), home = onHead.matrixWorld.clone().invert(); hat.model.updateWorldMatrix(true, true);
      hat.model.traverse(o => { const a = o.isMesh ? o.geometry.attributes.position : null; for (let i = 0; a && i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(home); if (p.y + HY > 1.32) out.front = Math.max(out.front, 0.07 - p.z); } }); return out;
    }
    function cut(g) { if (!g.cut) { g.cut = true; g.done(g.G === GESTURES.water ? !!g.poured : undefined); } }
    // Pouring: the water, the paint leaving the body, and word of it when it lands.
    function pour(g) {
      if (g.cut || g.t < g.from) return;
      if (!g.rain) {
        g.rain = water(THREE, g.colors.length ? g.colors : paint && paint.colors.length ? paint.colors : ['#8fd0f5']); root.add(g.rain.mesh);
        watering = g; g.told = false; dye.drain(g.until - g.from + 0.2);
      }
      if (!g.poured && g.t >= g.from + FALL) { g.poured = true; if (g.onPour) g.onPour(); }
    }
    // It is over, or broken off: before the water touched the ground the paint is as it was.
    function poured(g) {
      if (!g.rain) return;
      H.dispose(g.rain.mesh); g.rain.mesh.dispose(); g.rain = null; if (watering !== g) return; watering = null;
      if (g.poured && !g.told && paint) paint = { ...paint, colors: [] };
      dye.fill(paint, false);
    }
    // Where a hand is wanted, seen from the doll: x to its right, y above the floor (or as high above the bench), z behind it.
    function aimed(g) {
      const h = g.hand(); if (!h) return false;
      const a = root.rotation.y, dx = h.x - root.position.x, dz = h.z - root.position.z;
      g.x = dx * Math.cos(a) - dz * Math.sin(a); g.y = h.y - rig.position.y; g.z = dx * Math.sin(a) + dz * Math.cos(a); g.sits = smooth(sit); g.arm = g.arm || (g.x < -0.03 ? -1 : 1); return true;
    }
    function gestures(dt) {
      for (let i = acts.length - 1; i >= 0; i--) {
        const g = acts[i]; if (!may(g.G)) cut(g); if (g.beat) { const b = g.cut ? null : g.beat(); if (b == null) cut(g); else g.at = b; } if (g.hand && !aimed(g)) { cut(g); if (!g.arm) g.fade = 0; }
        g.t += dt; if (g.cut) g.fade -= dt / 0.22;
        if (g.G === GESTURES.water) pour(g);
        if (g.t >= g.T || g.fade <= 0) { acts.splice(i, 1); cut(g); poured(g); } else { g.G.pose(g.t / g.T, smooth(g.fade), g.t, g); if (g.G.own) P.own = Math.max(P.own, hill(g.t / g.T, 0, 0.10, 0.88, 1) * smooth(g.fade)); }
      }
    }

    // ---- hand in hand ----
    const tie = { hand: null, want: 1, arm: 1, k: 0, on: 0, x: 0, y: 0, z: 0 };
    function clasped(dt) {
      if (!tie.hand && !tie.k) return; if (!tie.k) tie.arm = tie.want;
      const free = tie.arm === tie.want && !(gun && tie.want > 0) && !motion.seat && !knees && !wanted && !held && !snug && !acts.some(g => !g.cut && FULLHANDED.has(g.G)), h = tie.hand && free ? tie.hand() : null;
      if (h) {
        const a = root.rotation.y, dx = h.x - root.position.x, dz = h.z - root.position.z, s = root.scale.x || 1;
        tie.x = (dx * Math.cos(a) - dz * Math.sin(a)) / s; tie.y = (h.y - root.position.y) / s - rig.position.y; tie.z = (dx * Math.sin(a) + dz * Math.cos(a)) / s;
      }
      tie.k = clamp(tie.k + (h ? dt : -dt) / 0.3, 0, 1); tie.on = smooth(tie.k);
    }

    // ---- by itself ----
    // Breathing, swaying a little, blinking; now and then it cocks its head or
    // glances to one side.
    function idle(dt) {
      const still = 1 - walk, calm = still * (CALM ? 0.4 : 1), breath = Math.sin(t * 1.9);
      P.tall += 0.011 * breath * still; P.hy += 0.007 * breath * still; P.ly += 0.006 * breath; P.ry += 0.006 * breath;
      if ((restless -= dt) <= 0) {
        const side = Math.random() < 0.5 ? -1 : 1, back = tiltTo || glanceTo, cock = Math.random() < 0.6;
        tiltTo = back ? 0 : side * (cock ? 0.20 : -0.06); glanceTo = back || cock ? 0 : side * 0.42;
        restless = back ? 3.5 + Math.random() * 7 : 1.1 + Math.random() * 1.5;
      }
      const free = target || acts.length ? 0 : 1;
      tilt = ease(tilt, tiltTo * free, 0.5, dt); glance = ease(glance, glanceTo * free, 0.5, dt);
      P.roll += 0.018 * Math.sin(t * 0.8) * calm; P.tilt += (tilt - 0.02 * Math.sin(t * 0.8 - 0.6)) * calm; P.look += glance * calm;
      if ((blinkIn -= dt) <= 0) { blink = 0.16; blinkIn = Math.random() < 0.18 ? 0.28 : 1.8 + Math.random() * 4.2; }      // sometimes twice
      if (blink > 0) { blink -= dt; P.shut = 1.5 * Math.sin(Math.PI * clamp(blink / 0.16, 0, 1)); }
    }
    // For the portrait: standing at ease, the arms a little out of the way of its colours.
    function atEase() { P.tilt = 0.05; hands(1, 0.350, 0.392, -0.030); }

    // Waddling: the feet take turns, the body tips over the one that stands
    // and the arms go the other way. Running, the arms fly up like a toddler's.
    function stepping(dt) {
      stride += (0.95 + 0.82 * motion.speed) * TAU * dt * (motion.speed > 0.05 ? 1 : walk);
      const k = walk, s = Math.sin(stride), c = Math.cos(stride), twice = stride * 2;
      P.x += 0.016 * c * k; P.y += lerp(0.030, 0.050, run) * (0.5 - 0.5 * Math.cos(twice + 0.5)) * k;
      P.roll -= lerp(0.125, 0.095, run) * c * k; P.turn -= 0.13 * s * k; P.lean += lerp(0.055, 0.20, run) * k;
      P.tilt += 0.075 * Math.cos(stride - 0.7) * k; P.look += 0.09 * s * k; P.bow += (0.030 * Math.cos(twice) - lerp(0.018, 0.09, run)) * k;
      P.tall += 0.020 * Math.sin(twice - 0.9) * k;      // soft: it gives a little with every step
      // With a spring in it: up off the floor at every other step, and a soft landing.
      jump = (0.5 - 0.5 * Math.cos(stride + 0.5)) * k * bouncy * (CALM ? 0.3 : 1); P.tall += (0.075 * jump - 0.045 * k * bouncy) * (CALM ? 0.3 : 1); P.wag += bouncy * k;
      // Round: from one foot to the other, arms held away from the belly. In the air: hardly a step.
      P.roll -= 0.17 * c * k * tubby * (CALM ? 0.4 : 1); P.x += 0.030 * c * k * tubby; P.lean += 0.10 * k * airy;
      const far = lerp(0.135, 0.165, run) * k * (1 - 0.55 * airy), lift = lerp(0.062, 0.085, run) * k;
      for (let q = -1; q <= 1; q += 2) {
        const a = q * s, up = Math.max(0, -q * c), toe = (0.30 * Math.max(0, -a) * up - 0.62 * Math.max(0, a) * (0.35 + 0.65 * up)) * k;
        if (q < 0) { P.flz += far * a; P.fly += lift * up; P.fla += toe; } else { P.frz += far * a; P.fry += lift * up; P.fra += toe; }
        const swing = -0.02 - q * lerp(0.115, 0.07, run) * s, high = lerp(0.372, 0.515, run) + lerp(0.018, 0.045, run) * Math.sin(twice + q);
        (q < 0 ? left : right)(k, q * lerp(0.352, 0.415, run), high, swing);
      }
    }
    // On the bench: legs straight out like any doll's, feet swinging.
    function sitting(k) {
      const swing = stance ? 0.4 : smooth(0.5 + Math.sin(t * 0.37) * 1.4) * (CALM ? 0.35 : 1), w = stance ? 0 : t * 4.1;
      P.lean -= 0.05 * k; P.roll += 0.012 * Math.sin(w) * swing * k; hands(k, 0.285, 0.330, -0.175);
      for (let q = -1; q <= 1; q += 2) {
        const up = Math.sin(w + q * 1.57) * swing, x = q * (0.142 + 0.012 * swing), y = 0.200 + 0.026 * up, z = -0.375, toe = 1.16 + 0.36 * up;
        if (q < 0) { P.flx = lerp(P.flx, x, k); P.fly = lerp(P.fly, y, k); P.flz = lerp(P.flz, z, k); P.fla = lerp(P.fla, toe, k); }
        else { P.frx = lerp(P.frx, x, k); P.fry = lerp(P.fry, y, k); P.frz = lerp(P.frz, z, k); P.fra = lerp(P.fra, toe, k); }
      }
    }
    // On a bed. It sits down first, and lies back when nothing keeps it up: what needs its hands or a straight back is done sitting,
    // just as on a bench. (A small thing it does of itself goes on, a cat on its lap is a cat on its belly.)
    const RESTS = new Set([GESTURES.greet, GESTURES.nod, GESTURES.absorb, GESTURES.glad, GESTURES.hiccup, GESTURES.pat]);
    function bedtime(dt, first) {
      if (motion.lie) bed = motion.lie; if (!bed) return;
      if (motion.lie && motion.lie.k != null) { lain = CALM ? 1 : motion.lie.k; settled = 1; return; }      // (on its way into a tent: js/hall-actors.js, crawl)
      const may = motion.lie && sit === 1 && !(bed.den && nestling) && !knees && !wanted && !held && !(gun && !CALM) && !(nestling === 'arms') && !acts.some(g => !g.cut && !RESTS.has(g.G));
      settled = may ? settled + dt : 0;
      if (CALM || first) lain = may ? 1 : 0; else lain = clamp(lain + (may ? (settled > 0.3 ? dt / 1.15 : 0) : -dt / (motion.seat ? 0.5 : 0.34)), 0, 1);
      if (!lain && !motion.lie) bed = null;
    }
    // On its back: two straight legs a little apart, one hand on its belly, which rises and falls; the head lies somewhat higher.
    function lying(k, dt) { if (bed.den) { prone(k, dt); return; }
      const calm = CALM ? 0.4 : 1, b = stance ? 0 : Math.sin(t * 1.35) * calm; swell = (0.012 + 0.022 * b) * k;
      for (const q of ['lean', 'turn', 'roll', 'x', 'y', 'z']) P[q] *= 1 - k; P.tall = lerp(P.tall, 1, k); P.tilt *= 1 - 0.4 * k; P.look *= 1 - 0.3 * k;
      P.bow = lerp(P.bow, 0.20, k); P.hy = lerp(P.hy, 0, k); P.hz = lerp(P.hz, -0.045, k);
      left(k, -0.105, 0.315, -0.296 - 0.010 * b); P.elx -= 0.085 * k; P.elz += 0.040 * k; right(k, 0.392, 0.330, 0.085);
      P.flx = lerp(P.flx, -0.168, k); P.fly = lerp(P.fly, 0.018, k); P.flz = lerp(P.flz, 0.125 - (bed.feet || 0), k); P.fla = lerp(P.fla, -0.06, k);
      P.frx = lerp(P.frx, 0.168, k); P.fry = lerp(P.fry, 0.018, k); P.frz = lerp(P.frz, 0.125 - (bed.feet || 0), k); P.fra = lerp(P.fra, -0.06, k);
      drowse(k, dt);
    }
    // On its belly, its head up and looking about, its paws before its chin. (crawl: its arms and legs take turns.)
    function prone(k, dt) {
      const calm = CALM ? 0.3 : 1, c = (motion.lie && motion.lie.crawl) || 0, b = stance ? 0 : Math.sin(t * 1.35) * calm, s = stance ? 0 : calm, w = Math.sin(t * 13) * c, far = smooth(Math.sin(t * 0.31) * 1.6 + 0.5) * s * (1 - c); swell = (0.008 + 0.014 * b) * k;
      for (const q of ['lean', 'turn', 'roll', 'x', 'y', 'z']) P[q] *= 1 - k; P.roll += 0.10 * w * k; P.tall = lerp(P.tall, 1, k);
      P.bow = lerp(P.bow, -1.60 + 0.02 * b + 0.30 * c, k); P.look = lerp(P.look, P.look * 0.6 + 0.30 * Math.sin(t * 0.47) * far, k); P.tilt = lerp(P.tilt, P.tilt * 0.6 + (stance ? 0.07 : 0.06 * Math.sin(t * 0.39 + 1)), k);
      P.hx = lerp(P.hx, 0, k); P.hy = lerp(P.hy, 0.215, k); P.hz = lerp(P.hz, -0.165 - 0.012 * b, k);
      left(k, -0.265, 0.985 + 0.10 * w, -0.215 + 0.05 * Math.max(0, w)); right(k, 0.265, 0.985 - 0.10 * w, -0.215 + 0.05 * Math.max(0, -w));
      P.flx = lerp(P.flx, -0.155, k); P.fly = lerp(P.fly, 0.03 - 0.09 * w, k); P.flz = lerp(P.flz, -0.145, k); P.fla = lerp(P.fla, -0.9, k);
      P.frx = lerp(P.frx, 0.155, k); P.fry = lerp(P.fry, 0.03 + 0.09 * w, k); P.frz = lerp(P.frz, -0.145, k); P.fra = lerp(P.fra, -0.9, k); P.wag += c * k;
      if (!c) drowse(k, dt);
    }
    // Its eyes: a slow blink, or shut for a few breaths.
    function drowse(k, dt) {
      if (stance) return; P.shut *= 1 - k;
      if (k > 0.9) { if (nap > 0) nap -= dt; else if ((napIn -= dt) <= 0) { const long = Math.random() < 0.4; nap = napFor = long ? 3 + Math.random() * 4 : 0.75; napIn = 3 + Math.random() * 4.5; } }
      if (nap > 0) P.shut = Math.max(P.shut, smooth((napFor - nap) / 0.32) * smooth(nap / 0.32) * k);
    }
    // On its knees: they stand out in front, the feet lie behind with their soles up, so that from everywhere there are two legs in
    // trousers to be seen under the round body. (Its thighs are inside; limbs() moves the knees.)
    function kneeling(dt) {
      const down = knees && !motion.seat && motion.speed <= 0.05; knelt = clamp(knelt + (down ? dt / 0.42 : -dt / (motion.speed > 0.05 ? 0.18 : 0.36)), 0, 1); palm.on = 0; if (!knelt) return;
      kneltFor += dt; const k = smooth(knelt), dip = Math.sin(Math.PI * knelt), s = kneltFor, soft = CALM ? 0.3 : 1;
      P.y -= 0.062 * k; P.tall -= 0.035 * dip; P.lean += 0.10 * k + 0.10 * dip * (down ? 1 : 0); P.bow += 0.13 * k;
      P.flx = lerp(P.flx, -0.128, k); P.fly = lerp(P.fly, 0.066, k); P.flz = lerp(P.flz, 0.215, k); P.fla = lerp(P.fla, -1.22, k);
      P.frx = lerp(P.frx, 0.128, k); P.fry = lerp(P.fry, 0.066, k); P.frz = lerp(P.frz, 0.215, k); P.fra = lerp(P.fra, -1.22, k);
      if (kneltAs === 'open') {
        // Come here: both arms wide, and now and then a little closer together.
        const c = (0.5 - 0.5 * Math.cos(Math.max(0, s - 0.5) * 3.1)) * soft * k;
        hands(k, 0.470 - 0.085 * c, 0.490 - 0.040 * c, -0.250 - 0.060 * c); elbows(k, 0.030, 0.010, 0); P.wag += 1.6 * k; P.tilt += 0.07 * Math.sin(s * 1.5) * soft * k; P.lean += 0.035 * c;
      } else {
        left(k, -0.175, 0.275, -0.330); if (palm.hand && down && aimed(palm)) { palm.arm = 1; palm.on = k; }
        P.wag += 1.2 * k; P.tilt += 0.05 * Math.sin(s * 1.9) * soft * k; P.turn -= 0.08 * k;
      }
    }
    // Holding a snack before the chest, and taking it to the mouth over and over.
    function snack(dt) {
      if ((held && held.key) !== wanted) { course = false; if (!keep) change(); }
      const has = !!held && held.key === wanted && !acts.some(g => g.G === GESTURES.water && !g.cut);      // (both hands on the can)
      // a meal starts from the beginning; one that was broken off comes to rest first
      if (has && eating && !course && !hungry) { course = true; eatT = bites = 0; }
      keep = clamp(keep + (has ? dt : -dt) / 0.3, 0, 1); hungry = clamp(hungry + (course ? dt : -dt) / 0.35, 0, 1);
      if (hungry) { const k = smooth(hungry); Object.assign(WAS, P); mouthful(dt); for (const q in P) P[q] = lerp(WAS[q], P[q], k); }
      P.keep = smooth(keep);
    }
    function mouthful(dt) {
      eatT += dt;
      const round = Math.floor(eatT / meal.T), e = eatT - round * meal.T; meal.pose(e, round % 2 ? -1 : 1);
      let n = round * meal.touch.length; while (n < (round + 1) * meal.touch.length && e >= meal.touch[n % meal.touch.length]) n++;      // touches so far
      while (course && bites < n) { const i = bites++; if (doll.onBite) doll.onBite(i); }
    }

    // Held: no breath, no blink, nothing left to chance.
    function hold4photo(dt) {
      const chair = stance.seat > 0, low = chair ? 1 : 0; Object.assign(P, REST);
      sit = chair || stance.name === 'sit' ? 1 : 0; seatY = chair ? stance.seat : RIG.body.bottom; walk = run = airy = bouncy = tubby = jump = 0;
      lain = stance.lie ? 1 : 0; bed = stance.lie; if (sit) sitting(1); POSED[stance.name](low); if (lain) lying(1, 0); if (nestling) nursing(stance.name);
      if (stance.k < 1) { stance.k = Math.min(1, stance.k + dt / 0.28); const k = smooth(stance.k); for (const q in P) P[q] = lerp(stance.from[q], P[q], k); }
      stance.at = { ...P }; if (gaze && lain && bed.den) P.look += gaze * 0.6; else if (gaze && !lain) { P.look += gaze * 0.82; P.turn += gaze * 0.18; } body(0); if (!chair) shadow.position.y = K.shadow.position.y;
      face(); limbs(); bone.tail.position.x = 0; bone.tail.rotation.set(0, 0, 0); dye.update(dt); cloth.update(dt); shine.value.set(0, 0);
    }

    // The same, with a cat: the hands it takes to hold one, or to lay on it.
    function nursing(name) {
      const free = { ...P }, lap = nestling === 'lap', up = name === 'cheer' && lap; if (up) return;
      cuddle(1); if (name !== 'wave') return;
      for (const q of ['rx', 'ry', 'rz', 'erx', 'ery', 'erz']) P[q] = free[q];
    }

    // ---- a jump ----
    // Over whatever it is doing, on foot too. The feet stay where they are on the ground: how high it is is only seen.
    const UP = 0.10, AIR = 0.50, DOWN = 0.24, HIGH = (CALM ? 0.13 : 0.42); let leapT = -1, leapMore = false, high = 0, leapK = 1;
    function leaping(dt) {
      high = 0; if (leapT < 0) return; leapT += dt; const t1 = leapT, end = UP + AIR; if (motion.seat) leapMore = false; if (t1 >= end + DOWN) { leapT = -1; leapMore = false; return; }
      if (leapMore && t1 > end + 0.05) { leapMore = false; leapT = UP * 0.5; }
      const q = clamp((t1 - UP) / AIR, 0, 1), up = 1 - smooth(sit), k = (CALM ? 0.35 : 1) * up, low = hill(t1, -0.02, 0.08, 0.09, UP + 0.07) * k, soft = hill(t1, end - 0.03, end + 0.05, end + 0.07, end + DOWN) * k, fly = 4 * q * (1 - q), arms = hill(t1, 0.05, 0.22, end - 0.06, end + 0.14) * k;
      high = HIGH * leapK * fly * up; P.tall += 0.09 * hill(t1, UP, UP + 0.08, UP + 0.12, UP + 0.32) * k - 0.13 * low - 0.15 * soft; P.y -= 0.016 * (low + soft); P.bow += 0.10 * soft - 0.08 * fly * k; P.wag += fly;
      const toe = 0.75 * fly * k; P.fla -= toe; P.fra -= toe; P.fly += 0.045 * fly * k; P.fry += 0.045 * fly * k; hands(0.85 * arms * (1 - P.own), 0.435, 0.545, -0.030);
    }

    // ---- every frame ----
    function update(dt) {
      if (stance) { hold4photo(clamp(dt || 0, 0, 0.1)); return; }
      dt = clamp(dt || 0, 0, 0.1); t += dt; Object.assign(P, REST);
      walk = ease(walk, motion.speed > 0.05 && !motion.seat ? 1 : 0, 0.24, dt); if (walk < 0.004) walk = 0;
      run = ease(run, smooth((motion.speed - 2.8) / 0.8), 0.35, dt);
      const first = fresh && dt > 0; if (first) { fresh = false; if (motion.seat) sit = 1; }      // it was sitting there when we came in
      const before = sit; sit = clamp(sit + (motion.seat ? dt : -dt) / 0.42, 0, 1); if (motion.seat) seatY = motion.seat;
      land = sit !== before && (sit === 0 || sit === 1) ? 1 : Math.max(0, land - dt / 0.3);      // the hop is over: a soft landing

      bouncy = ease(bouncy, mood === 'bounce' ? 1 : 0, 0.3, dt); jump = 0; tubby = ease(tubby, mood === 'waddle' ? 1 : 0, 0.5, dt);
      airy = ease(airy, mood === 'float' && !motion.seat && !acts.some(g => g.hand || g.G === GESTURES.flower) ? 1 : 0, 0.7, dt); if (airy < 0.003) airy = 0;
      if (posing) atEase(); else idle(dt);
      if (walk) stepping(dt);
      if (sit) sitting(smooth(sit));
      if (bed || motion.lie) { bedtime(dt, first); if (lain) lying(smooth(lain), dt); }
      if (knees || knelt) kneeling(dt);
      if (wanted || held) snack(dt);
      if (by) by.pose(P, HAND, { walk, run, stride, sit: smooth(sit), knelt: smooth(knelt), t }, dt);
      if (gun || gunK) armed(dt);
      gestures(dt); leaping(dt); clasped(dt); bucket(dt);
      if (tubby > 0.01) { hands(tubby * (0.35 + 0.3 * walk) * (1 - P.own), 0.42, 0.42, -0.02); P.tall += 0.6 * clamp(spring(belly, P.y * 2 + 0.05 * motion.speed, 130, 5, dt) - P.y * 2 - 0.05 * motion.speed, -0.12, 0.12) * tubby * (CALM ? 0.3 : 1); }
      const hop = sit < 1 ? Math.sin(Math.PI * sit) : 0;
      P.tall += 0.05 * hop - 0.10 * Math.sin(Math.PI * land) * land; P.fly += 0.03 * hop; P.fry += 0.03 * hop; hands(0.7 * hop, 0.42, 0.50, -0.02);
      const to = target ? clamp(turnTo(heading(root.position.x, root.position.z, target.x, target.z), root.rotation.y), -0.96, 0.96) : 0;
      // (lying, its nose points at the ceiling: who stands beside it is to one side, not ahead)
      turning = ease(turning, lain && !bed.den ? lerp(to, target ? 0.8 * Math.sin(turnTo(heading(root.position.x, root.position.z, target.x, target.z), root.rotation.y)) : 0, smooth(lain)) : to, 0.25, dt); look = ease(look, turning, 0.25, dt); P.look += look; P.tilt -= look * 0.10; P.turn += look * 0.14 * (1 - lain);

      snug = clamp(snug + (nestling ? dt : -dt) / 0.4, 0, 1); if (snug) cuddle(smooth(snug));
      body(hop); face(); if (held) carry(); if (there) tote(); for (const g of acts) if (g.on) reach(g); if (tie.on) reach(tie); if (palm.on) reach(palm); if (by) by.reach(reach); limbs(); if (by) by.after(); for (const g of acts) if (g.rain) g.rain.flow(rose(), g.t - g.from, g.until - g.from, smooth(g.fade)); trailing(dt); dye.update(dt); cloth.update(dt);
      const glow = paint && paint.shine && !CALM && !watering ? dye.full : 0; shine.value.set(glow && Math.max(0, glow * 4 - 3), t % 600);
    }

    const v = new THREE.Vector3(), into = new THREE.Matrix4();
    let rise = 0;      // how much higher than at rest the shoulders are
    function body(hop) {
      const slim = 1 / Math.sqrt(P.tall), down = smooth(sit); rise = (P.tall - 1) * (BONES.armL[2] - HIP);
      rig.position.y = (seatY - RIG.body.bottom) * down + 0.15 * hop + high + 0.13 * jump + airy * (0.19 + (CALM ? 0.01 : 0.035) * Math.sin(t * 1.8)) * (1 - down);
      rig.position.z = 0; rig.rotation.x = 0; if (lain) recline(); rig.rotation.y = P.spin; bone.body.position.set(P.x, HIP + P.y, P.z); bone.body.rotation.set(-P.lean, P.turn, P.roll, 'YXZ');
      bone.trunk.scale.set(slim * (1 + 0.19 * tubby), P.tall, slim * (1 + 0.19 * tubby + (lain ? swell : 0))); onNeck.position.y = (RIG.neck.y - HIP) * P.tall;
      bone.head.position.set(P.hx, (NECK - HIP) * P.tall + P.hy, P.hz); bone.head.rotation.set(-P.bow, P.look, P.tilt, lain && bed.den ? 'XYZ' : 'YXZ');      // (on its belly it looks round its own neck, not round its back)
      // the shadow: on the floor, or on the bench, where there is less room for it
      const s = 1 - 0.35 * hop - 0.95 * high - 0.24 * jump - 0.32 * airy - 1.6 * Math.max(0, P.y - 0.04), less = seatY > FLOOR ? down : 0;
      shadow.scale.set(s * (1 - 0.28 * less), s * (1 - 0.42 * less), 1); shadow.position.y = K.shadow.position.y + (sit > 0.5 ? seatY : 0);
      if (lain) { const k = smooth(lain); shadow.scale.x = lerp(shadow.scale.x, 0.72, k); shadow.scale.y = lerp(shadow.scale.y, 1.42, k); shadow.position.y = lerp(shadow.position.y, bed.y + K.shadow.position.y, k); }
    }
    // Back from sitting, round its seat, which slides up the bed meanwhile. A tall hat would go through the head of the bed: then it lies
    // further down; on something bulky on its back it lies a little higher.
    const SEATED = 0.20, MIDDLE = RIG.height / 2;
    function recline() {
      if (bed.den) { const k = smooth(lain); rig.rotation.x = -Math.PI / 2 * k; rig.position.y = lerp(rig.position.y, bed.y + RIG.body.r - 0.022, k) + 0.05 * Math.sin(Math.PI * k); rig.position.z = 0.485 * k; return; }
      const k = smooth(lain), a = Math.PI / 2 * k, h = lerp(rig.position.y + SEATED, bed.y + RIG.body.r * (1 + 0.19 * tubby) - 0.022 + bulk, k) + 0.05 * Math.sin(Math.PI * k);
      rig.rotation.x = a; rig.position.y = h - Math.cos(a) * SEATED; rig.position.z = (SEATED - MIDDLE - clamp(top - RIG.height - 0.12, 0, 0.30)) * k - Math.sin(a) * SEATED;
    }
    function face() {
      const eye = clamp(1 - P.shut, 0.08, 1), wide = 1 + 0.12 * (1 - eye), { cheekL, cheekR } = bone;
      bone.eyeL.scale.set(wide, eye, 1); bone.eyeR.scale.set(wide, eye, 1);
      cheekL.scale.setScalar(1 + 0.10 * P.chewL); cheekL.position.y = BONES.cheekL[2] - NECK + 0.007 * P.chewL;
      cheekR.scale.setScalar(1 + 0.10 * P.chewR); cheekR.position.y = BONES.cheekR[2] - NECK + 0.007 * P.chewR;
    }
    // The snack stands before the chest or meets the mouth, wherever the head is
    // turned, and the hands go along; one may lie on a cheek instead.
    const ofHead = (x, y, z) => v.set(x, y - NECK, z).applyEuler(bone.head.rotation).add(bone.head.position);      // a point of the head, from the body
    const from = new THREE.Vector3();
    function carry() {
      const k = P.keep, at = grip.position, r = grip.rotation, up = HIP - rise;
      r.set(P.ga, P.look * P.near, 0, 'YXZ'); grip.scale.setScalar(Math.max(0.01, k)); at.set(0, P.gy - up, P.gz);
      if (P.near) at.lerp(ofHead(0, HY - 0.092, -0.364).sub(from.copy(tip).applyEuler(r)), P.near);
      const x = wide * Math.cos(r.y), z = wide * Math.sin(r.y);
      left(k, at.x - x, at.y + up + 0.012, at.z + z + 0.02); right(k, at.x + x, at.y + up + 0.012, at.z - z + 0.02);
      if (P.pat < 0) { ofHead(-0.285, HY - 0.225, -0.265); left(-P.pat * k, v.x, v.y + up, v.z); }
      if (P.pat > 0) { ofHead(0.285, HY - 0.225, -0.265); right(P.pat * k, v.x, v.y + up, v.z); }
    }
    // The water pistol: carried beside the belly, or held out toward somebody, shoulders and head turning with it. Before the
    // gestures: whoever laughs or claps with it does that, and the pistol goes with the hand.
    const heldAt = new THREE.Vector3(), turned = new THREE.Quaternion(), large = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), recoil = () => clamp(aimG.kick || 0, 0, 1) * (CALM ? 0.4 : 1), sideways = () => clamp(aimG.yaw || 0, -1.5, 1.5);
    function armed(dt) {
      const busy = nestling || knees || wanted || held || acts.some(g => g.G === GESTURES.water && !g.cut);
      gunK = clamp(gunK + (gun && !busy ? dt : -dt) / 0.24, 0, 1); if (!gunK) return;
      const k = smooth(gunK), up = smooth(aimG.up || 0), a = sideways() * k, kick = recoil(), r = lerp(0.360, 0.500, up) - 0.090 * kick, side = lerp(1.15, 0.98, up) - a * 0.42 * up;
      P.turn += a * 0.62 * up; P.look += a * 0.24 * up; P.lean += (0.05 * up - 0.13 * kick) * k; P.bow -= 0.06 * kick * k; P.tall -= 0.025 * kick * k; P.wag += 0.5 * up * k;
      right(k * lerp(0.86, 1, up), 0.09 + Math.sin(side) * r, lerp(0.410, 0.590, up) + 0.035 * kick, -Math.cos(side) * r); P.erx += 0.05 * k * (1 - up); left(0.75 * up * k, -0.395, 0.470 + 0.03 * kick, -0.075);
    }
    function gunAt(m) {
      if (gone || !gunK) return 0; const up = smooth(aimG.up || 0), k = smooth(gunK), trunk = bone.body;
      root.updateMatrix(); rig.updateMatrix(); trunk.updateMatrix(); heldAt.copy(bone.handR.position).applyMatrix4(trunk.matrix).applyMatrix4(rig.matrix).applyMatrix4(root.matrix);
      // (it does not tip about with every step: a shot is to come from where it is pointed)
      euler.set(lerp(-0.12, aimG.pitch || 0, up) + 0.42 * recoil(), sideways() * up + trunk.rotation.y * 0.4 * (1 - up), 0.4 * trunk.rotation.z); turned.setFromEuler(euler);
      m.compose(heldAt, turned.premultiply(root.quaternion), large.setScalar(Math.max(0.01, (root.scale.x || 1) * k))); return k;
    }
    // The watering can: whether it is there at all, and where. In the right hand beside the body,
    // before the chest in both hands to pour, or on the lap.
    function bucket(dt) {
      const pours = acts.some(g => g.G === GESTURES.water && !g.cut && g.T - g.t > (carries ? 0 : 0.22)), wants = pours || (carries && !motion.lie && !gun && !nestling && !knees && !wanted && !held && !(tie.hand && tie.want > 0) && !acts.some(g => FULLHANDED.has(g.G) && !g.cut && g.T - g.t > 0.2));
      there = clamp(there + (wants ? dt : -dt) / 0.22, 0, 1); if (!there && !pail) return;
      if (!pail) { pail = new THREE.Mesh(K.can || (K.can = canGeometry(THREE)), H.matt(THREE)); pail.rotation.order = 'YXZ'; bone.body.add(pail); }
      const shape = potted && !pours ? K.pot || (K.pot = potGeometry(THREE)) : K.can || (K.can = canGeometry(THREE)); if (pail.geometry !== shape) pail.geometry = shape;
      pail.visible = there > 0;
    }
    function tote() {
      const k = smooth(there), lap = smooth(sit) * (1 - P.lift), front = Math.max(smooth(sit), P.lift), up = HIP - rise, at = pail.position, swing = P.rz - REST.rz;
      const hx = 0.415 + 0.05 * tubby, hy = 0.385 + 0.35 * (P.ry - REST.ry) * (1 - front), hz = 0.55 * swing - 0.045;
      at.set(hx, hy - HANDLE, hz); v.set(0, lerp(P.cy, 0.385, lap), lerp(P.cz, -0.400, lap)); at.lerp(v, front);
      const out = Math.hypot(at.x, at.z), clear = 0.400 + 0.05 * tubby; if (out < clear && out > 0.01) { at.x *= clear / out; at.z *= clear / out; }      // round the belly, not through it
      right(k, lerp(at.x, at.x + 0.118, front), at.y + lerp(HANDLE + 0.010, 0.004, front), at.z + 0.020 * front); left(k * front, at.x - 0.118, at.y + 0.004, at.z + 0.020);
      at.y -= up; pail.rotation.set(-P.dip - 0.5 * swing * (1 - front), 0, 0.05 * (1 - front)); pail.scale.setScalar(Math.max(0.01, k));
    }
    // Where the water comes out, seen from the doll's feet.
    const nose = new THREE.Vector3();
    function rose() { bone.body.updateMatrix(); pail.updateMatrix(); return nose.set(...ROSE).applyMatrix4(pail.matrix).applyMatrix4(bone.body.matrix).add(rig.position); }
    // A cat in its arms lies across its chest, a hand under it at either end; asleep on its lap it has a hand on its back.
    const NEST = { arms: { y: 0.262, z: -0.425 }, lap: { y: 0.262, z: -0.430 } }, BELLY = { y: 0.345, z: -0.275 }, seat = new THREE.Vector3();
    function cuddle(k) {
      if (wasNest === 'lap') { const s = stance ? 0 : Math.sin(t * 1.5) * (CALM ? 0.2 : 1); left(k, -0.225, 0.345, -0.360); right(k, 0.150 + 0.050 * s, 0.440 + (stance ? 0 : 0.010 * Math.cos(t * 3)), -0.395); P.bow += 0.10 * k; P.look -= 0.05 * s * k; if (lain) { const q = k * smooth(lain); left(q, -0.235, 0.345, -0.330); right(q, 0.130 + 0.050 * s, 0.360, -0.470 - (stance ? 0 : 0.010 * Math.cos(t * 3))); P.bow += 0.10 * q; } return; }
      P.lean -= 0.055 * k; hands(k, 0.190, 0.292, -0.450); elbows(k, 0.035, -0.01, 0); P.bow += 0.05 * k * (1 - walk);
    }
    function nest(which, out = {}) {
      const n = NEST[which] || NEST.arms, a = root.rotation.y + rig.rotation.y; bone.body.updateMatrix(); seat.set(0, n.y - HIP + rise, n.z).applyMatrix4(bone.body.matrix).add(rig.position); if (which === 'lap') seat.y = rig.position.y + n.y;
      // (lying: on its belly)
      if (lain) { const k = smooth(lain); rig.updateMatrix(); v.set(0, BELLY.y - HIP, BELLY.z).applyMatrix4(bone.body.matrix).applyMatrix4(rig.matrix); seat.lerp(v, k); }
      out.x = root.position.x + seat.x * Math.cos(a) + seat.z * Math.sin(a); out.y = root.position.y + seat.y; out.z = root.position.z - seat.x * Math.sin(a) + seat.z * Math.cos(a); out.yaw = a + P.turn - Math.PI / 2; return out;
    }
    // A hand goes to its place in the room, whatever the body does meanwhile, as far as an arm will stretch.
    function reach(g) {
      bone.body.updateMatrix(); v.set(g.x, g.y, g.z).applyMatrix4(into.copy(bone.body.matrix).invert());
      const x = g.arm * BONES.armR[1], y = BONES.armR[2] - HIP + rise, k = Math.min(1, 0.62 / Math.hypot(v.x - x, v.y - y, v.z));
      (g.arm < 0 ? left : right)(g.on, x + (v.x - x) * k, y + (v.y - y) * k + HIP - rise, v.z * k);
    }
    // Limbs are rubber: the near bone only points at the hand or foot, and the
    // skin between the two stretches.
    function aim(limb, end) { bone[limb].quaternion.setFromUnitVectors(K.rest[limb], v.copy(end).sub(bone[limb].position).normalize()); }
    // The arm bends toward its elbow: shoulder and hand turn that way too, or it would get thin there.
    function elbow(arm, joint, hand, name, x, y, z) {
      joint.position.addVectors(arm.position, hand.position).multiplyScalar(0.5); joint.quaternion.copy(arm.quaternion); joint.scale.setScalar(1); if (!x && !y && !z) return;
      joint.position.x += x; joint.position.y += y; joint.position.z += z; joint.scale.setScalar(1 + 0.45 * Math.min(1, Math.hypot(x, y, z) / 0.5)); aim(name, joint.position); hand.quaternion.setFromUnitVectors(K.rest[name], v.copy(hand.position).sub(joint.position).normalize());
    }
    // Reaching forward, the shoulder comes along and goes in, or its round end would stand out behind.
    function shoulder(arm, q, z) { const k = smooth(-z / 0.32); arm.position.set(q * (BONES.armR[1] - 0.045 * k), BONES.armR[2] - HIP + rise, -0.045 * k); }
    const KNEE = { x: 0.132, y: 0.030, z: -0.248 };      // from the body, when it kneels
    function limbs() {
      const { armL, armR, handL, handR, footL, footR, posy, thumb } = bone;
      handL.position.set(P.lx, P.ly - HIP + rise, P.lz); shoulder(armL, -1, P.lz); aim('armL', handL.position); handL.quaternion.copy(armL.quaternion);
      handR.position.set(P.rx, P.ry - HIP + rise, P.rz); shoulder(armR, 1, P.rz); aim('armR', handR.position); handR.quaternion.copy(armR.quaternion);
      elbow(armL, bone.elbowL, handL, 'armL', P.elx, P.ely, P.elz); elbow(armR, bone.elbowR, handR, 'armR', P.erx, P.ery, P.erz); thumb.position.copy(handR.position); thumb.scale.setScalar(P.thumb);
      footL.position.set(P.flx, P.fly, P.flz); footL.rotation.x = P.fla; footR.position.set(P.frx, P.fry, P.frz); footR.rotation.x = P.fra;
      bone.body.updateMatrix(); into.copy(bone.body.matrix).invert();      // the feet stand in the rig, the legs hang on the body
      const { legL, legR } = bone, d = smooth(knelt);
      for (const [leg, q] of [[legL, -1], [legR, 1]]) leg.position.set(q * lerp(BONES.legR[1], KNEE.x, d), lerp(BONES.legR[2] - HIP, KNEE.y, d), KNEE.z * d);
      aim('legL', v.copy(footL.position).applyMatrix4(into)); aim('legR', v.copy(footR.position).applyMatrix4(into));
      posy.position.set((P.lx + P.rx) / 2, P.ly - HIP + rise + 0.02, (P.lz + P.rz) / 2); posy.rotation.x = 0.35 * P.posy; posy.scale.setScalar(P.posy);
    }
    // The tail: wags when it is glad, and trails behind.
    function trailing(dt) {
      const { tail } = bone, spin = dt > 0 ? clamp(turnTo(root.rotation.y, yaw) / dt, -9, 9) : 0; yaw = root.rotation.y; wagT += dt * (4 + 14 * Math.min(1, P.wag));
      const roll = spring(loose.roll, P.roll, 150, 9, dt) - P.roll, y = spring(loose.y, P.y + P.hy + 0.35 * high, 260, 11, dt) - P.y - P.hy - 0.35 * high, turn = spring(loose.turn, spin * 0.035, 90, 8, dt);
      tail.position.x = Math.sin(wagT) * 0.020 * Math.min(1.4, P.wag) - clamp(turn * 0.05, -0.03, 0.03); tail.rotation.set(clamp(y * 4, -0.5, 0.5), 0, clamp(roll * 3, -0.5, 0.5));
      if (caped) flutter(dt, spin, y);
    }
    // The cape: blown back a little by walking, more by running, left behind in a turn, up in the air after a jump; always
    // away from the body, never into it. Standing or sitting still it hangs, and for whoever wants less motion it always does.
    function flutter(dt, spin, y) {
      if (CALM) return;
      const { cape, hem } = bone, go = walk * (1 - smooth(sit)), blown = go * (0.07 + 0.11 * run + 0.55 * Math.max(0, P.lean)), ripple = go * (0.022 + 0.028 * run) * Math.sin(stride * 2), around = clamp(spin, -6, 6), up = Math.max(0, y) * 2.2;
      const a = spring(loose.cape, blown + ripple + 0.018 * Math.abs(around) + up, 70, 11, dt), b = spring(loose.hem, 0.9 * blown - 1.6 * ripple + 0.02 * Math.abs(around) + 1.4 * up, 42, 8, dt), side = spring(loose.side, -0.045 * around, 48, 8, dt);
      cape.rotation.set(-clamp(a, 0, 0.55), 0, clamp(side, -0.20, 0.20)); hem.rotation.set(-clamp(b, 0, 0.60), 0, clamp(side * 0.8, -0.16, 0.16));
    }

    if (by) by.start({ bone, rig, root, fit, armBones, index: INDEX, rest: BONES, dress: parts => sew(THREE, parts).map(s => { const o = skinned(s.geometry, s.material); root.add(o); return o; }), can: { shape: () => K.can || (K.can = canGeometry(THREE)), HANDLE, ROSE } });
    setLook({}, true); update(0);
    return { doll, shadow, ready: () => ready };
  }

  // ---------- the portrait ----------
  // Behind it: a pastel that goes with the wool. The head is cream, so
  // yellows and oranges, and no colour at all, are answered with a pale sky.
  function backdrop(THREE, colors, cream) {
    const [, a, b] = colors.map(oklab).reduce((x, y) => (Math.hypot(y[1], y[2]) >= Math.hypot(x[1], x[2]) ? y : x), [0, 0, 0]);
    let hue = Math.atan2(b, a), vivid = Math.min(0.075, Math.hypot(a, b) * 0.62);
    if (vivid < 0.02 || (hue > 0.62 && hue < 2.0)) { hue = -2.3; vivid = 0.05; }
    const pastel = (light, k) => { const c = [0, 0, 0]; toBytes(light, vivid * k * Math.cos(hue), vivid * k * Math.sin(hue), c, 0); return `rgb(${c})`; };
    const c = H.util.canvas(256, 256), g = c.getContext('2d'), glow = g.createRadialGradient(128, 118, 20, 128, 128, 182);
    if (cream) { glow.addColorStop(0, '#fffaf0'); glow.addColorStop(0.55, '#fdf0da'); glow.addColorStop(1, '#f7e2c0'); }
    else { glow.addColorStop(0, pastel(0.955, 0.45)); glow.addColorStop(0.55, pastel(0.90, 0.85)); glow.addColorStop(1, pastel(0.845, 1.1)); }
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, depthTest: false, depthWrite: false })); mesh.renderOrder = -10;
    return mesh;
  }

  // The smallest circle round flat points [x, y, x, y, …], near enough: its
  // centre keeps stepping toward the farthest of them, less and less.
  function around(p) {
    let x = 0, y = 0, far = 0;
    for (let step = 1; step <= 90; step++) {
      let most = -1, at = 0;
      for (let i = 0; i < p.length; i += 2) { const d = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2; if (d > most) { most = d; at = i; } }
      far = Math.sqrt(most); if (step === 90) break;
      x += (p[at] - x) / (step + 1); y += (p[at + 1] - y) / (step + 1);
    }
    return [x, y, far];
  }

  async function portrait({ THREE, renderer, look, paint = null, size = 512, cream = false, away = false }) {
    // Drawn twice as big (a large one less: a phone has to hold it four times over) on the hall's own renderer, which gets everything back
    // as it was. The target is marked the way three.js marks a headset's: then
    // the very shaders of the canvas are used, encoding and blending included,
    // and the colours come out the same as in the hall.
    const N = Math.round(size * (size > 700 ? 1.25 : 2)), px = new Uint8Array(N * N * 4), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
    const target = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); target.isXRRenderTarget = true;
    const pot = paint && { of: paint.of, colors: colorsOf(Array.isArray(paint.colors) ? paint : look), shine: false };
    const { doll, shadow, ready } = make({ THREE, posing: true }), back = backdrop(THREE, colorsOf(pot || look), cream), before = renderer.getRenderTarget(), auto = renderer.autoClear;
    try {
      doll.setLook(look); if (pot) doll.setPaint(pot); await ready(); doll.update(0); doll.root.rotation.y = away ? -0.42 : Math.PI - 0.12;      // its face to the camera, or its back
      shadow.material = shadow.material.clone(); shadow.material.userData = {}; shadow.material.opacity = 0.5;
      cam.position.set(0, 1.35, 5); cam.lookAt(0, 0.6, 0); cam.add(back);      // a little from above, from so far away that lines stay parallel
      H.addLight(THREE, scene); scene.add(doll.root, cam); scene.updateMatrixWorld(true);
      // Everything it consists of and wears, as the camera sees it, goes into one circle.
      const seen = [], p = new THREE.Vector3();
      doll.root.traverse(o => { if (o.isMesh && o !== shadow) for (let i = 0; i < o.geometry.attributes.position.count; i += o.isSkinnedMesh ? 3 : 1) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); seen.push(p.x, p.y); } });
      const [x, y, far] = around(seen), half = far * 1.05;
      cam.left = x - half; cam.right = x + half; cam.top = y + half; cam.bottom = y - half; cam.updateProjectionMatrix();
      back.position.set(x, y, -10); back.scale.setScalar(2.02 * half);
      renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
    } finally {
      renderer.setRenderTarget(before); renderer.autoClear = auto; target.dispose(); H.dispose(back); doll.dispose();
    }
    if (px[3] !== 255) throw new Error('Hall.doll: the portrait could not be drawn');      // the backdrop is opaque: nothing came back
    const big = H.util.canvas(N, N), small = H.util.canvas(size, size), g = small.getContext('2d');
    big.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), N, N), 0, 0);
    g.imageSmoothingQuality = 'high'; g.translate(0, size); g.scale(1, -1); g.drawImage(big, 0, 0, size, size);      // WebGL counts rows from the bottom
    return new Promise((done, fail) => small.toBlob(b => (b ? done(b) : fail(new Error('Hall.doll: the portrait could not be encoded'))), 'image/jpeg', 0.9));
  }
})(window.Hall);
