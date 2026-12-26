// Hall.sky — the changing sky (달라지는 하늘, 2026-12-27): blossom in the wind, a shower with
// the sun out and a rainbow after it, sunset, a night full of stars. This file is the plan:
// WHEN there is what, in plain numbers, and who does what with them. It draws nothing.
// Needs hall-core.js. The site owner's wish: everybody sees the same at the same time; it stays
// bright (a night one can see everything in; rain only short, never a grey day); at night the
// lamps in the yards and the windows of the houses are lit.
//
// NOTHING IS SENT AND NOTHING IS ASKED: the sky follows from the clock alone, as the cats' ways
// do. No data, no database, no message. A page left open simply goes on.
//
// Hall.sky.on(settings) -> bool               the option hallSkyEnabled (default: on)
// Hall.sky.at(settings, now) -> state         pure. now: ms since 1970, Date.now() if left out
//   state.kind       'clear' | 'petals' | 'rain' | 'bow' | 'dusk' | 'stars' | 'dawn': what there is most of now
//   state.since      how many seconds that has been so; state.left: how many it still will be
//   all from 0 to 1, going softly from one to the next (FADE seconds):
//   state.dusk       the colours of evening (and, less, of early morning) in the sky
//   state.night      the night's; state.stars: the stars, out a little after the sky has turned
//   state.rain       how much of it falls · state.bow: the rainbow · state.petals: blossom on the wind
//   state.lamps      how brightly lamps and windows are lit
//   state.tint       [r, g, b] what everything that is not sky is multiplied with, in the screen's own (sRGB)
//                    numbers. Never below DARKEST: also at night every path, plant and face can be seen
//   The same object each time (it is asked for every frame): read it, do not keep it.
// Hall.sky.force(kind | null)                 for tests: that and nothing else (mock: &sky=stars; &sky=fast: ROUND in two minutes)
//
// ROUND  the kinds in turn, with their minutes. Fifty minutes together, not sixty: whoever comes at the same
//        hour every day meets another sky every day.
//
// WHO DOES WHAT
//   js/hall-world.js      asks at() once a frame for rooms that are outdoors (kind 'garden': garden and village) and for
//                         what is seen through windows; world.sky is that state, or null where the option is off. It lays
//                         state.tint over the picture with ONE quad over the whole screen (transparent, multiplying, renderOrder
//                         TINT_AT, no depthWrite, at the far end with depthFunc GreaterDepth: so it falls only on what
//                         has written depth, never on the sky). Not drawn at all while tint is [1, 1, 1].
//                         THE ORDER IN A FRAME: all that is opaque, the tint, the light of the lamps (below TINT_AT + 3), the pictures
//                         on the easels (+ 3: works of art KEEP THEIR TRUE COLOURS), then all that is see-through (from
//                         -1 up). That is not tinted: it leaves no depth, and before the horizon it would be dark only as far as there is
//                         land behind it. Speech bubbles, sparkles, name plates and what shines keep their colours so; what is see-through and
//                         ought to be darker at night multiplies itself with state.tint.
//                         Indoors nothing is tinted: the hall is for looking at pictures and stays as light as it is.
//   js/hall-garden-land.js, js/hall-clouds.js, js/hall-ships.js, js/hall-window.js
//                         the sky, the sea, the clouds and the ships in the colours of the moment, stars and rainbow, outdoors as
//                         well as in the windows of the hall and the ateliers and through the gate to the garden:
//                         land.sky(state), windows.sky(state), each frame, uniforms only
//   js/hall-sky-air.js    (new) Hall.skyAir.create({ THREE, own, reduced }) -> { group, update(dt, state, eye, me), dispose() }: rain
//                         and petals round the camera, one draw call each and none while there is none. Reduced motion: neither falls
//   js/hall-sky-lamps.js  (new) Hall.skyLamps.create({ THREE, own, tools }) -> { group, set(list), update(dt, state), dispose() }
//                         list: [{ x, y, z, r, color }] warm light round lamps, additive, after the tint, and a soft pool of light on the
//                         ground below each: two draw calls, however many. Who has lamps says where: homes.lamps(), yards.lamps() (what stands in the
//                         yards: Hall.yardLamps[key] = [{ x, y, z, r, color }] in the thing's own metres), land.lamps()
//   js/hall-village-homes.js   the houses' windows shine: homes.lit(0…1), a uniform
//   js/hall.js            says in one quiet line that the sky has changed (the first few times, like every hint); the option in the admin page
//
// COST. At most four draw calls more at any time, no picture to download, no new layer in the page. Every shader change must
// leave the clear sky exactly as it was: with all numbers 0 the result is the same colour, bit for bit.
"use strict";
(function (H) {
  const ROUND = [['clear', 9], ['petals', 6], ['clear', 5], ['rain', 2.5], ['bow', 4], ['clear', 6.5], ['dusk', 6], ['stars', 9], ['dawn', 2]];
  const FADE = 45, DARKEST = 0.6, TINT_AT = -20;
  // What each kind is made of; what is not named is 0, and its tint white.
  const MADE = {
    clear: {},
    petals: { petals: 1, tint: [1, 0.985, 0.985] },
    rain: { rain: 1, bow: 0.25, tint: [0.92, 0.95, 0.99] },
    bow: { bow: 1 },
    dusk: { dusk: 1, lamps: 0.7, tint: [1, 0.87, 0.8] },
    stars: { night: 1, stars: 1, lamps: 1, tint: [0.64, 0.7, 0.94] },
    dawn: { dusk: 0.6, lamps: 0.15, tint: [1, 0.94, 0.93] },
  };
  const NUMBERS = ['dusk', 'night', 'stars', 'rain', 'bow', 'petals', 'lamps'], WHITE = [1, 1, 1], smooth = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  const ends = []; { let t = 0; for (const [, m] of ROUND) ends.push(t += m * 60); }
  const TOTAL = ends[ends.length - 1], state = { kind: 'clear', since: 0, left: 0, tint: [1, 1, 1] };
  let only = null, pace = 1;

  function blend(a, b, k) {
    const A = MADE[a], B = MADE[b], p = A.tint || WHITE, q = B.tint || WHITE;
    for (const n of NUMBERS) state[n] = (A[n] || 0) * (1 - k) + (B[n] || 0) * k;
    for (let i = 0; i < 3; i++) state.tint[i] = Math.max(DARKEST, p[i] * (1 - k) + q[i] * k);
    // The stars come out when the sky has turned already, and are gone before it turns back.
    state.stars = smooth((state.night - 0.45) / 0.5);
  }
  // Half of a change is before the moment one kind ends, the other half after it.
  function at(settings, now = Date.now()) {
    if (only) { blend(only, only, 0); state.kind = only; state.since = state.left = 3600; return state; }
    const t = ((now / 1000 * pace) % TOTAL + TOTAL) % TOTAL, i = ends.findIndex(e => t < e), from = i ? ends[i - 1] : 0, name = j => ROUND[(j + ROUND.length) % ROUND.length][0];
    if (t - from < FADE / 2) blend(name(i - 1), name(i), smooth(0.5 + (t - from) / FADE)); else blend(name(i), name(i + 1), smooth(0.5 - (ends[i] - t) / FADE));
    state.kind = name(i); state.since = (t - from) / pace; state.left = (ends[i] - t) / pace;
    return state;
  }
  H.sky = {
    ROUND, FADE, DARKEST, TINT_AT, KINDS: Object.keys(MADE), at,
    // Without the file that paints it (an old page, a file that did not come) every day is clear: a night over the land under a blue sky would be worse.
    on: s => !!H.skyPaint && (!s || s.hallSkyEnabled !== false),
    force(kind) { only = MADE[kind] ? kind : null; pace = kind === 'fast' ? TOTAL / 120 : 1; },
  };
})(window.Hall = window.Hall || {});
