// Hall.bites — the small sounds of somebody eating on a bench: a crunch, a
// sip, a lick, each snack its own (2026-12-24). Needs hall-catalog.js; made
// for js/hall-sound.js, which owns the AudioContext, the volume and the mute.
//
// Hall.bites.create(ctx, out) -> bites      out: the AudioNode the sounds go into
//   bites.play(key, { gain = 1, n = 0 })    one bite, sip or lick of that snack, 0.6 s at most.
//        key  a snack in hall-catalog.js · gain 0-1, less for somebody further away
//        n    how many have gone before: no two in a row sound quite the same
//        Never throws, never waits. Silent unless ctx is running; the same
//        snack again within 0.12 s is one sound.
//
// Who calls it: the doll's eating movement calls doll.onBite(n) whenever the
// snack touches its mouth (js/hall-doll.js) -> js/hall-actors.js, which knows
// how far away that is -> sound.bite(key, gain, n) -> here.
//
// There are no sound files: each bite is put together on the spot from two
// voices — `grain`, a speck of filtered noise (crumbs, foam, air), and `note`,
// a tone that glides (gulps, licks, pops). It is meant to be a toy's sound,
// not a mouth's: rounded, a little high, over quickly, and closed by a tiny
// rising `pop`. Real chewing — wet noise, long low rumbles — is what NOT to
// add here; plenty of people cannot bear it.
//
// A NEW SNACK needs one line in RECIPES. Without it the snack borrows the
// sound of its catalog type (TYPE_SOUND).
//   LOUDNESS: the number at the front of a recipe makes all of them equally
//   loud. Set it by measuring, not by feel: rendered offline at gain 1, the
//   loudest 50 ms should have an RMS of 0.038-0.064 (crackles low in that
//   range, tones high), and peaks should stay around 0.25 or less.
"use strict";
(function (H) {
  const SAME_GAP = 0.12;   // s: the same snack again this soon is the same bite
  const MAX_BITES = 8;     // at once, however full the benches are
  const LEAD = 0.006;      // s: starting slightly ahead keeps the attack whole
  const TOP = 6200;        // Hz: everything above is rolled off, so nothing is sharp

  // One bite's variations. The steps are out of order on purpose, so that two
  // neighbours always differ by something the ear notices (4-15 %).
  const PITCH = [1, 1.09, 0.95, 1.05, 0.91, 1.12];
  const PACE = [1, 0.93, 1.06, 0.97, 1.08];
  // -1..1, the same for the same (n, i): a bite can be measured again.
  const wobble = (n, i) => { const x = Math.sin(n * 12.9898 + i * 78.233 + 1.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

  // ---- Shared gestures; t = s from the bite's start, b = the bite ----
  const pop = (b, t, f, a) => b.note(t, 0.07, [f, f * 1.5], a);
  // A handful of crumbs breaking: `count` grains, thinning out as they go. Each
  // has a short round note inside: noise alone is all spikes, thin and scratchy.
  const crumbs = (b, t, count, gap, f, a, d = 0.045) => {
    for (let i = 0; i < count; i++) {
      const at = t + i * gap * (1 + 0.2 * b.w(i)), len = d * (1 + 0.2 * b.w(i + 9));
      const mid = f * (1 + 0.22 * b.w(i + 20)), amp = a * (1 - 0.35 * i / count) * (1 + 0.1 * b.w(i + 30));
      b.grain(at, len, mid, amp, 1.6);
      b.note(at, len, [mid * 0.56, mid * 0.4], amp * 0.42, 0.003, 'triangle');
    }
  };
  // One swallow: a round drop, falling.
  const gulp = (b, t, f, a) => { b.note(t, 0.12, [f * 1.12, f, f * 0.66], a, 0.012); b.note(t + 0.004, 0.06, [f * 2.2, f * 1.5], a * 0.18); };
  // Up a straw: mostly a rising whistle with some air around it. More air than
  // whistle is a real slurp, and that is not cute.
  const straw = (b, t, d, f0, f1, a) => {
    b.note(t, d, [f0, f0 * 1.12, f1], a, 0.03, 'triangle', d * 0.55);
    b.grain(t, d, [f0 * 2.4, f1 * 2.4], a * 0.5, 3, 0.04, d * 0.55);
  };
  // Teeth into something soft: a puff of air and a low, round "pof".
  const puff = (b, t, f, a) => { b.grain(t, 0.13, [f * 2.1, f * 1.3], a * 0.9, 0.8, 0.014); b.note(t, 0.11, [f, f * 0.72], a, 0.01); };
  // One stroke of the tongue.
  const lick = (b, t, f, a) => { b.note(t, 0.11, [f, f * 1.18, f * 1.62], a, 0.022, 'sine', 0.025); b.grain(t, 0.1, [f * 2.2, f * 3.4], a * 0.35, 1.4, 0.03); };

  // key -> [level, sound(b)]
  const RECIPES = {
    // ---- drinks ----
    juice_orange:    [0.45, b => { straw(b, 0, 0.3, 520, 1050, 0.2); pop(b, 0.33, 1050, 0.13); }],
    milk_banana:     [0.74, b => { gulp(b, 0, 560, 0.2); gulp(b, 0.17, 490, 0.17); pop(b, 0.35, 780, 0.07); }],
    milk_strawberry: [0.73, b => { gulp(b, 0, 680, 0.2); gulp(b, 0.15, 600, 0.17); pop(b, 0.31, 990, 0.08); }],
    cocoa:           [0.74, b => { b.grain(0, 0.17, [900, 1500], 0.12, 1.1, 0.06); gulp(b, 0.17, 520, 0.2); b.note(0.33, 0.16, [520, 588], 0.06, 0.05); }],
    soda:            [0.46, b => {
      straw(b, 0, 0.2, 640, 1240, 0.19);
      for (let i = 0; i < 6; i++) b.note(0.2 + i * 0.042 + 0.012 * b.w(i), 0.035, [1900 + 700 * b.w(i + 5), 2500 + 700 * b.w(i + 5)], 0.12 - i * 0.012);
    }],
    barley_tea:      [0.74, b => { gulp(b, 0, 500, 0.2); gulp(b, 0.19, 430, 0.17); b.grain(0.33, 0.2, [1300, 800], 0.05, 0.9, 0.06); }],
    // ---- things to bite ----
    cookie:          [1, b => { b.note(0, 0.06, [430, 300], 0.1); crumbs(b, 0.012, 5, 0.052, 2000, 0.3, 0.055); pop(b, 0.31, 780, 0.05); }],
    chips:           [1.05, b => { crumbs(b, 0, 7, 0.036, 3300, 0.3, 0.042); pop(b, 0.3, 1170, 0.045); }],
    popcorn:         [1, b => { [0, 0.085, 0.2].forEach((t, i) => { b.note(t * (1 + 0.1 * b.w(i)), 0.055, [640 + 110 * i, 1080 + 170 * i], 0.2 - 0.03 * i); b.grain(t * (1 + 0.1 * b.w(i)), 0.03, 2300, 0.12, 1.2); }); }],
    pretzel:         [0.92, b => { b.note(0, 0.06, [1150, 700], 0.17, 0.003, 'triangle'); b.grain(0, 0.04, 2700, 0.18, 1.4); crumbs(b, 0.085, 5, 0.05, 2500, 0.32, 0.056); pop(b, 0.35, 880, 0.05); }],
    donut:           [0.78, b => { puff(b, 0, 430, 0.2); puff(b, 0.16, 500, 0.12); pop(b, 0.3, 780, 0.09); }],
    bungeoppang:     [0.79, b => { crumbs(b, 0, 3, 0.04, 2100, 0.2, 0.042); puff(b, 0.09, 470, 0.19); pop(b, 0.25, 880, 0.08); }],
    tangerine:       [0.96, b => { b.note(0, 0.07, [560, 1150], 0.2); b.grain(0, 0.06, [1700, 2800], 0.14, 1); [0.1, 0.165, 0.25].forEach((t, i) => b.note(t, 0.055, [1175 + 200 * b.w(i), 1560 + 200 * b.w(i)], 0.11 - 0.025 * i)); }],
    // ---- sweets ----
    macaron:         [0.87, b => { crumbs(b, 0, 4, 0.03, 2700, 0.17, 0.036); puff(b, 0.07, 590, 0.17); pop(b, 0.22, 1170, 0.08); }],
    // A kiss, then the sweet rolls over: the kiss is a note that shuts, not a smack.
    lollipop:        [0.44, b => { b.note(0, 0.12, [620, 760, 1500], 0.2, 0.03, 'sine', 0.05); b.grain(0.105, 0.025, 2200, 0.12, 1.2); [0.2, 0.25, 0.31].forEach((t, i) => b.note(t, 0.04, [1480 + 160 * i, 1320 + 160 * i], 0.1 - 0.02 * i, 0.003, 'triangle')); }],
    candy:           [1.15, b => { for (let i = 0; i < 6; i++) b.note(i * (0.074 - 0.004 * i), 0.062, [1320 + 190 * (i % 3) + 60 * b.w(i), 1180 + 190 * (i % 3)], 0.19 - 0.022 * i, 0.003, 'triangle'); pop(b, 0.38, 990, 0.05); }],
    cotton_candy:    [1.08, b => { b.grain(0, 0.28, [2900, 1500], 0.2, 0.9, 0.05); [1760, 1480, 1320, 1175].forEach((f, i) => b.note(0.04 + i * 0.065, 0.09, [f, f * 0.97], 0.085 - 0.01 * i, 0.012)); }],
    jelly:           [0.65, b => { b.note(0, 0.17, [430, 680, 500, 610], 0.2, 0.015); b.note(0.18, 0.15, [500, 760, 580, 690], 0.14, 0.015); }],
    chocolate:       [0.93, b => { b.grain(0, 0.035, 1500, 0.26, 1.2); b.note(0, 0.05, [720, 460], 0.15, 0.002); b.note(0.09, 0.26, [494, 587, 659], 0.11, 0.07); }],
    ice_cream:       [0.54, b => { lick(b, 0, 560, 0.19); lick(b, 0.17, 680, 0.17); pop(b, 0.32, 1170, 0.06); }],
    // ---- Christmas ----
    // A crisp snap, fewer and rounder crumbs than a cookie, and a small jingle.
    gingerbread:     [1, b => { b.note(0, 0.055, [820, 520], 0.15, 0.003, 'triangle'); crumbs(b, 0.02, 4, 0.06, 1750, 0.28, 0.056); b.note(0.29, 0.12, [1568, 1560], 0.05, 0.004); b.note(0.35, 0.14, [2093, 2085], 0.04, 0.004); }],
    // Hard sugar against a tooth, three times, ringing like glass.
    candy_cane:      [1, b => { [0, 0.095, 0.205].forEach((t, i) => { b.note(t, 0.11, [1760 + 250 * i, 1730 + 250 * i], 0.17 - 0.03 * i, 0.002, 'triangle'); b.grain(t, 0.018, 3200, 0.10, 1.4); }); pop(b, 0.34, 1320, 0.06); }],
    // Soft sponge, then the cream.
    yule_log:        [0.74, b => { puff(b, 0, 390, 0.2); lick(b, 0.15, 520, 0.14); pop(b, 0.32, 880, 0.08); }],
    // Blown on, sipped, and a marshmallow bumps against the lip.
    cocoa_marsh:     [0.75, b => { b.grain(0, 0.15, [1000, 1600], 0.11, 1.1, 0.05); gulp(b, 0.15, 560, 0.2); puff(b, 0.31, 640, 0.09); pop(b, 0.41, 1050, 0.06); }],
    // ---- Jeju ----
    // Chewy: a soft bite, then it stretches and lets go.
    omegi_tteok:     [0.7, b => { puff(b, 0, 400, 0.18); b.note(0.13, 0.19, [420, 620, 480], 0.15, 0.03); pop(b, 0.36, 760, 0.09); }],
    // Through the thin pancake to the radish.
    bing_tteok:      [0.8, b => { puff(b, 0, 470, 0.17); crumbs(b, 0.1, 4, 0.05, 1900, 0.17, 0.044); pop(b, 0.35, 900, 0.07); }],
    // A light crackle of puffed rice, sweet at the end.
    gwajeul:         [1.18, b => { crumbs(b, 0, 7, 0.038, 2900, 0.27, 0.04); b.note(0.31, 0.1, [1175, 1320], 0.08, 0.01); pop(b, 0.42, 1320, 0.05); }],
    // Ice against the glass, then a long cool swallow.
    bori_gaeyeok:    [0.72, b => { b.note(0, 0.06, [1976, 1950], 0.07, 0.002, 'triangle'); b.note(0.055, 0.06, [2349, 2320], 0.05, 0.002, 'triangle'); gulp(b, 0.12, 470, 0.2); gulp(b, 0.29, 410, 0.17); pop(b, 0.46, 700, 0.06); }],
    // Blown on first: it is hot.
    dangyuja_tea:    [0.74, b => { b.grain(0, 0.17, [900, 1500], 0.12, 1.1, 0.06); gulp(b, 0.18, 590, 0.19); b.note(0.34, 0.16, [784, 988], 0.07, 0.03); }],
  };
  const TYPE_SOUND = { drink: 'milk_banana', bite: 'cookie', sweet: 'ice_cream' };
  const has = key => typeof key === 'string' && Object.prototype.hasOwnProperty.call(RECIPES, key);
  function recipeOf(key) {
    if (has(key)) return key;
    const item = typeof window.hallItem === 'function' ? window.hallItem(key) : null;
    return (item && TYPE_SOUND[item.type]) || 'cookie';
  }

  const noiseOf = new WeakMap();   // one second of noise per context, made once
  function noise(ctx) {
    let buf = noiseOf.get(ctx);
    if (!buf) {
      buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseOf.set(ctx, buf);
    }
    return buf;
  }

  // The nodes of one bite. Every voice lets go of its own nodes when it ends,
  // and the last one lets go of the bite.
  function bite(ctx, to, level, n) {
    const t0 = ctx.currentTime + LEAD, p = PITCH[n % PITCH.length], s = PACE[n % PACE.length];
    const master = ctx.createGain();
    let left = 0, end = t0;
    master.gain.value = level;
    master.connect(to);

    // Up in `up` seconds, kept for `hold`, dying away, and down to a true 0
    // before the stop: no clicks at either end.
    const envelope = (t, d, a, up, hold) => {
      const g = ctx.createGain(), v = g.gain;
      v.setValueAtTime(0, t);
      v.linearRampToValueAtTime(a, t + up);
      if (hold) v.setValueAtTime(a, t + up + hold);
      v.exponentialRampToValueAtTime(a * 0.03, t + d - 0.005);
      v.linearRampToValueAtTime(0, t + d);
      g.connect(master);
      return g;
    };
    const glide = (param, f, t, d) => {
      param.setValueAtTime(f[0] * p, t);
      for (let i = 1; i < f.length; i++) param.exponentialRampToValueAtTime(f[i] * p, t + d * i / (f.length - 1));
    };
    const run = (src, nodes, t, d) => {
      left++;
      src.onended = () => {
        nodes.forEach(x => x.disconnect());
        if (--left === 0) master.disconnect();
      };
      src.stop(t + d + 0.01);
      end = Math.max(end, t + d);
    };

    return {
      w: i => wobble(n, i),
      end: () => end,
      drop: () => master.disconnect(),
      // f: Hz, or the Hz to glide through · a: amplitude · up, hold: s
      note(t, d, f, a, up = 0.005, type = 'sine', hold = 0) {
        t = t0 + Math.max(0, t) * s;
        const o = ctx.createOscillator(), g = envelope(t, d, a, up, hold);
        o.type = type;
        glide(o.frequency, f, t, d);
        o.connect(g);
        o.start(t);
        run(o, [o, g], t, d);
      },
      // f as above, the middle of the band · q: how narrow it is
      grain(t, d, f, a, q = 1, up = 0.003, hold = 0) {
        t = t0 + Math.max(0, t) * s;
        const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = envelope(t, d, a, up, hold);
        src.buffer = noise(ctx);
        src.loop = true;
        band.type = 'bandpass';
        band.Q.value = q;
        glide(band.frequency, [].concat(f), t, d);
        src.connect(band); band.connect(g);
        src.start(t, Math.random() * 0.9);
        run(src, [src, band, g], t, d);
      },
    };
  }

  // Two gentle low-pass filters, shared by every bite.
  function softener(ctx, out) {
    const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
    [a, b].forEach(f => { f.type = 'lowpass'; f.frequency.value = TOP; f.Q.value = -3; });
    a.connect(b); b.connect(out);
    return a;
  }

  function create(ctx, out) {
    const last = new Map();   // recipe -> when it was last heard
    let ends = [], to = null, warned = false;
    return {
      play(key, opts) {
        let b = null;
        try {
          if (!ctx || !out || ctx.state !== 'running') return;
          const o = opts || {};
          const gain = o.gain === undefined ? 1 : Math.min(1, Math.max(0, Number(o.gain) || 0));
          if (gain <= 0) return;
          const now = ctx.currentTime, name = recipeOf(key);
          if (now - last.get(name) < SAME_GAP) return;
          ends = ends.filter(t => t > now);
          if (ends.length >= MAX_BITES) return;
          to = to || softener(ctx, out);
          const [level, sound] = RECIPES[name];
          b = bite(ctx, to, level * gain, Math.abs(Math.trunc(Number(o.n))) % 1e6 || 0);
          sound(b);
          last.set(name, now);
          ends.push(b.end());
        } catch (e) {
          // A bite nobody hears is no reason to stop the hall.
          if (!warned) console.warn('hall-bites: could not play', key, e && e.message);
          warned = true;
          try { if (b) b.drop(); } catch { /* already gone */ }
        }
      },
    };
  }

  H.bites = { create };
})(window.Hall);
