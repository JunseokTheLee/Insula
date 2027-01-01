// Hall.sound — the hall's background music with the sea very softly behind it,
// and the small sounds things make (2026-12-24). Needs hall-core.js; the
// sounds of eating come from hall-bites.js.
//
// Hall.sound.create({ settings }) -> sound
//   sound.unlock()       call from a tap, click or key press: browsers allow no sound before one.
//                        Starts the music unless muted; safe to call again and again.
//   sound.muted          remembered in this browser; before a choice, the site option hallSoundDefault
//   sound.setMuted(on)
//   sound.play(name, gain = 1, kind = null, later = 0)     later: seconds from now, to the audio clock's own moment
//                        'step' 'absorb' 'flower' 'sit' 'eat' 'gift' 'greet' 'door' 'pop'
//                        and the cat's: 'meow', 'catEat' (one bite), 'purr' (2.3 s), 'trill' (brrr-up?, how glad it
//                        is), 'chirp' (a bird! a butterfly!), 'pounce' (down it comes, softly). kind: which cat it is
//                        (Hall.catPlan.KINDS), for each has a voice of its own; the same as ever without it.
//                        However many cats there are, only one calls at a time, and the more they have
//                        called lately the quieter they get; one much nearer is let through.
//                        gain 0-1, less for something further away
//                        and when somebody says something (hall-feelings.js): 'glee' 'laugh' 'praise' 'clap'
//                        (as fast as the doll claps) 'wow' 'tender' 'sleepy' 'rumble' (a hungry belly) 'hey'
//                        and the garden's: 'gardenFull' (as much paint as I can carry) anywhere, only out
//                        there 'pour' (3 s of it), 'sprout', 'bloom', 'found' (my own plant), 'bird', 'shopBell'
//                        and in a water fight (js/hall-water.js): 'squirt', 'splat', 'plop', 'dry', 'filled', 'point', 'tick', 'horn'
//                        and while I dance (js/hall-dance.js): 'danceOne', 'danceTwo', the beat, softer than the music
//                        and in an atelier: 'shutter', a polaroid being taken and rolling out (1.7 s)
//   sound.rest(on)       silence for a while, whatever the visitor has chosen: a mini game with sounds of its own
//   sound.garden(on)     I have come into the garden, or left it: a very light breeze, and its small sounds
//   sound.bite(key, gain = 1, n = 0)
//                        a bite, sip or lick of that snack (Hall.bites); n = how many have gone
//                        before. The music plays on.
//                        Neither ever throws or waits; silent when muted or not unlocked.
//   sound.phrase()       how many seconds of the eight bars (PHRASE) that are playing have gone, or null without music
//   sound.dispose()
// Hall.sound.render(name, variant = 0) -> [left, right]    a small sound as samples (24000 a second), for tests
//
// Volumes: site options hallMusicVolume and hallWaveVolume (0-100; at 0 the
// files are not even fetched). The page going to the background pauses
// everything and coming back resumes it where it was.
//
// THE MUSIC is our own: ONE piece of three minutes that goes round, cut into
// hall/music-part01…24.m4a, and a minute of waves in hall/waves-part01…09.m4a,
// 7.5 seconds a file. All of them are needed. tools/hall-music.js composes and
// records them; after making new ones raise FILES_V below, or visitors keep
// the old ones for a week.
//
// AT THE SAME MOMENT. Those who dance together do so to the music each of them hears. So it does not begin at its very
// first note but at the bar that is due by the time of day (one of the first eight parts, and a moment into it): whose clocks are
// right hear the same bar of a phrase. After a silence it is taken up again near where it was, by the clock as well.
//
// WHY IN PARTS. The next one is fetched while the last one sounds and joined to
// it on the audio clock. A looping <audio> leaves a gap on iOS and Android and
// ignores its volume on iOS; the whole piece decoded would take 70 MB, two
// parts of each loop take 12; and nobody downloads more than they stay to hear
// (19 KB a second, 2.8 MB once everything has been heard).
"use strict";
(function (H) {
  const { TAU, clamp, smooth, rng, hash } = H.util;
  const KEY = 'weavo.hall.muted';

  const FILES_V = 1;
  const PIECE = 7.5, LEAD = 0.28;    // seconds: what a file is for, and what it has before that (tools/hall-music.js)
  const LOOPS = [                    // name, files, site option, its default, seconds the very first note takes to grow
    ['music', 24, 'hallMusicVolume', 60, 5],
    ['waves', 9, 'hallWaveVolume', 25, 3],
  ];
  const BAR = 2.5, PHRASE = 20;      // seconds of the music: every phrase has eight bars (tools/hall-music.js)
  const due = (ahead = 0) => (Date.now() / 1000 + ahead) % PHRASE;
  const BLEND = 0.04;                // seconds two parts overlap
  const FADE = 1.5;                  // a part whose successor is late fades out by itself over its last seconds
  const BACK = 1.8;                  // the music growing again after mute or another tab
  const REST = 700;                  // ms from silence to switching the audio off
  const MAX_VOICES = 10;             // small sounds at a time
  const CALL_GAP = 0.6, CALL_FOR = 6;            // seconds between two calls of cats, whoever they are · how long a call counts as lately
  // How high each cat speaks: the small ones higher, the large and the sleepy ones lower.
  const PITCH = { cheese: 1.04, mackerel: 0.98, calico: 1.07, tuxedo: 1.01, black: 0.92, white: 0.95, siamese: 0.86, persian: 0.89, russian: 1.10, fold: 0.97, munchkin: 1.16, bengal: 0.90 };
  const BITES = 1;                   // eating goes on for a while: this leaves it 5-11 dB under the music, and still clearly there
  const RATE = 24000;                // of the small sounds: nothing in them is above 10 kHz, and it halves work and memory

  H.sound = { create, render };

  function create({ settings = {} } = {}) {
    let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    let muted = saved == null ? settings.hallSoundDefault === false : saved === '1';
    let unlocked = false, away = false, dead = false, asleep = false;
    let ctx = null, bed = null, effects = null;       // music and sea · everything small
    let playing = false, cold = true;                 // the context runs, and is meant to · it has stood still since
    let loops = null, bites = null, resting = 0, warming = 0, checking = 0, restarted = false;
    let outside = false, breeze = null, yard = null;  // whether I am out there · the wind that blows · the garden's small sounds

    // ---------- on and off ----------
    // Whatever changes what should be heard ends here.
    const wanted = () => unlocked && !muted && !away && !dead && !asleep && !document.hidden;
    function settle() {
      if (dead) return;
      const runs = !!ctx && ctx.state === 'running'; if (!runs) cold = true;
      if (!wanted()) { listen(false); hush(); return; }
      if (!runs) { playing = false; listen(true); wake(); return; }
      listen(false); if (playing) return;
      playing = true; clearTimeout(resting);
      const slept = cold; effects.to(1, 0.2, cold); bed.to(1, loops ? BACK : 0.01, cold); cold = false;
      if (!loops) loops = LOOPS.map(([name, files, option, normal, grow]) => loop(name, files, volume(settings[option], normal), grow)).filter(Boolean);
      for (const l of loops) { if (slept) l.tune(); l.go(); }
      blow(); warm(); check();
    }
    function volume(v, normal) { v = v == null || v === '' ? NaN : Number(v); return clamp(Number.isFinite(v) ? v : normal, 0, 100) / 100; }

    // Fades out, and a moment later stops the audio hardware as well: a running
    // context costs battery even when it is silent.
    function hush() {
      clearTimeout(warming); clearTimeout(checking); if (loops) for (const l of loops) l.rest();
      if (playing) {
        playing = false; bed.to(0, 0.3); effects.to(0, 0.1);
        for (const src of voices) src.stop(ctx.currentTime + 0.15);      // or the rest of it would be heard on coming back
      }
      clearTimeout(resting); if (ctx) resting = setTimeout(() => { if (!wanted()) pause(); }, REST);
    }
    function pause() { if (ctx && ctx.state === 'running') quietly(ctx.suspend()); }

    // Browsers start sound only during a tap, click or key press, and a finger
    // counts when it is lifted, not when it lands. Until the context runs every
    // such event tries again — also when iOS has taken the sound away for a
    // phone call and does not give it back by itself.
    const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
    let listening = false;
    function listen(on) {
      if (on === listening) return; listening = on;
      for (const type of GESTURES) (on ? addEventListener : removeEventListener)(type, wake, { capture: true, passive: true });
    }
    function wake() {
      if (!wanted()) return;
      // Asking earlier than allowed only earns a warning in the console.
      const u = navigator.userActivation; if (u && !u.hasBeenActive) return;
      if (!ctx && !build()) return;
      if (ctx.state === 'running') { settle(); return; }
      quietly(ctx.resume());
      try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } catch (e) { /* older iOS wants a sound to start on, others do not mind */ }
    }
    function quietly(promise) { if (promise && promise.catch) promise.catch(() => {}); }

    // iOS can come back saying it runs while its clock stands still. Stopping
    // it makes it start properly, and settle() does the starting: once, so that
    // a clock that never moves is not poked for ever.
    function check() {
      const at = ctx.currentTime; clearTimeout(checking);
      checking = setTimeout(() => { if (playing && !restarted && ctx.currentTime === at) { restarted = true; pause(); } }, 2500);
    }

    function build() {
      // iPhones silence a page with the ring/silent switch unless it says it is
      // playing something, before the context is made (as js/mini-core.js does).
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* newer Safari only */ }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
        const out = soften(ctx); bed = fader(ctx, out); effects = fader(ctx, out); yard = fader(ctx, effects.node);
      } catch (e) { dead = true; listen(false); return false; }       // no Web Audio here: a silent hall
      ctx.onstatechange = settle;
      return true;
    }

    const onVisible = () => { restarted = false; settle(); };
    const onLeave = () => { away = true; settle(); pause(); }, onReturn = () => { away = false; onVisible(); };
    document.addEventListener('visibilitychange', onVisible); addEventListener('pagehide', onLeave); addEventListener('pageshow', onReturn);

    // ---------- the two loops ----------
    function loop(name, files, level, grow) {
      if (!level) return null;
      const gain = ctx.createGain(); gain.gain.value = level; gain.connect(bed.node);
      const live = new Set(), timed = name === 'music'; let last = null, begun = false, heard = false, next = 0, timer = 0, job = null, fails = 0;
      return {
        go() { if (!timer && !job) plan(); },
        rest() { clearTimeout(timer); timer = 0; fails = 0; if (job) { job.abort(); job = null; } },
        // The part that sounds, and how far into its phrase that is.
        phrase() { const t = ctx.currentTime; for (const p of live) if (timed && t >= p.from && t < p.to) return (p.at + t - p.from) % PHRASE; return null; },
        // It has stood still for a while: on from where it would be by now, unless that makes no difference.
        tune() { const p = this.phrase(); if (p == null) return; const off = Math.abs(p - due()); if (Math.min(off, PHRASE - off) < 0.06) return; const back = next; this.stop(); next = (back + files - 1) % files; },
        stop() { this.rest(); for (const p of live) try { p.src.onended = null; p.src.stop(); } catch (e) { /* had not started */ } live.clear(); last = null; },
      };
      // The next part is fetched once the last one has begun, never sooner:
      // two of them are all that is ever in memory.
      function plan() {
        timer = 0; const wait = last ? last.from - ctx.currentTime + 0.3 : 0;
        if (wait > 0) timer = setTimeout(plan, wait * 1000 + 20); else load();
      }
      async function load() {
        const mine = job = new AbortController(); if (timed && !last) next = entry(); const part = next;
        try {
          const res = await fetch(`/hall/${name}-part${String(next + 1).padStart(2, '0')}.m4a?v=${FILES_V}`, { signal: mine.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buffer = await decode(await res.arrayBuffer());
          if (job !== mine) return;                    // hushed meanwhile; the browser has kept the file
          job = null; fails = 0; next = (part + 1) % files; place(buffer, part); plan();
        } catch (e) {
          // Offline, or the files are not there: the hall is quiet, and asks
          // again ever more rarely, then not until it is switched on anew.
          if (job !== mine) return;
          job = null; if (++fails < 7) timer = setTimeout(plan, 2000 * 2 ** (fails - 1));
        }
      }
      // Three bars a part, eight a phrase: the parts that begin with the bar that is due are every eighth. At first one of the
      // first eight, later the nearest to where it was.
      function entry() {
        const k = 3 * Math.floor(due(0.25) / BAR) % 8; if (!begun) { begun = true; return k; }
        const far = i => { const d = Math.abs(i - next); return Math.min(d, files - d); }; return [k, k + 8, k + 16].reduce((a, b) => (far(b) < far(a) ? b : a));
      }
      // Sets a part down on the clock: exactly where the last one ends if it
      // came in time, else swelling up as soon as it can.
      function place(buffer, index) {
        const now = ctx.currentTime, h = BLEND / 2, joins = !!last && now < last.to - FADE - 0.05;
        const from = last && now < last.to - 0.1 ? last.to : Math.ceil((now + 0.1) * ctx.sampleRate) / ctx.sampleRate;
        // Begun anew: as far into it as it would be by now; if it has come too late for that, at least at the right moment of a bar.
        let skip = 0; if (timed && !(last && from === last.to)) { const c = due(from - now); skip = (c - index * PIECE % PHRASE + PHRASE) % PHRASE; if (skip > PHRASE - 0.3) skip = 0; else if (skip > PIECE - 4.5) skip = c % BAR; }
        const to = from + PIECE - skip;
        const src = ctx.createBufferSource(), env = ctx.createGain(), g = env.gain;
        if (joins) { const e = last.gain; e.cancelScheduledValues(last.to - FADE - 0.01); e.setValueAtTime(1, last.to - h); e.linearRampToValueAtTime(0, last.to + h); }
        g.setValueAtTime(0, from - h);
        if (joins) g.linearRampToValueAtTime(1, from + h);
        else { const s = Math.min(last ? FADE : heard ? BACK : grow, to - from - FADE - 0.05); for (const k of [0.25, 0.5, 0.75, 1]) g.linearRampToValueAtTime(k * k, from + s * k); }
        g.setValueAtTime(1, to - FADE); g.linearRampToValueAtTime(0, to);              // taken back when the next one joins
        src.buffer = buffer; src.connect(env); env.connect(gain); src.start(from - h, LEAD - h + skip, PIECE - skip + BLEND);
        heard = timed; const part = last = { src, gain: g, from, to, at: index * PIECE % PHRASE + skip }; live.add(part);
        src.onended = () => { live.delete(part); src.disconnect(); env.disconnect(); };
      }
    }
    // Older Safari answers through the callbacks, everybody else also with a promise.
    function decode(data) { return new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); }); }

    // ---------- the garden ----------
    // The breeze belongs to the sea: as loud as the option for the waves says.
    function garden(on) { on = !!on; if (on === outside) return; outside = on; if (playing) { blow(); warm(); } }
    // What is still sounding stays behind when I leave: water is poured for three seconds.
    function blow() {
      yard.to(outside ? 1 : 0, outside ? 0.01 : 0.4);
      if (!outside) { if (breeze) { const b = breeze; breeze = null; b.air.to(0, 0.8); b.src.stop(ctx.currentTime + 0.9); } return; }
      const level = volume(settings.hallWaveVolume, 25); if (breeze || !level) return;
      try {
        const air = fader(ctx, bed.node), src = ctx.createBufferSource(); src.buffer = sample('wind', 0); src.loop = true; src.connect(air.node); src.start();
        src.onended = () => { src.disconnect(); air.node.disconnect(); }; air.to(level, 3, true); breeze = { src, air };
      } catch (e) { /* no breeze then */ }
    }

    // ---------- the small sounds ----------
    const made = new Map(), voices = new Set(), soonest = {}; let calls = [];     // the cats' lately: { at, gain }
    function sample(name, v) {
      const key = name + v;
      if (!made.has(key)) {
        const ears = render(name, v), b = ctx.createBuffer(2, ears[0].length, RATE);
        ears.forEach((e, i) => b.getChannelData(i).set(e)); made.set(key, b);
      }
      return made.get(key);
    }
    // Made ready one by one while nothing else happens, so that the first step
    // or flower does not cost a frame.
    const ALL = Object.keys(SMALL).flatMap(name => Array.from({ length: SMALL[name].variants || 1 }, (_, v) => [name, v]));
    function warm() {
      clearTimeout(warming); const next = ALL.find(([name, v]) => !made.has(name + v) && (outside || !SMALL[name].garden) && (settings.catsEnabled || !SMALL[name].friend)); if (!next) return;
      warming = setTimeout(() => { if (!playing) return; try { sample(...next); } catch (e) { return; } warm(); }, 150);
    }
    function play(name, gain = 1, cat = null, later = 0) {
      if (!playing || !SMALL[name] || !(gain > 0) || SMALL[name].loop || (SMALL[name].garden && !outside)) return;
      try {
        const now = ctx.currentTime, kind = SMALL[name]; if (now < (soonest[name] || 0) || voices.size >= MAX_VOICES) return;
        gain = Math.min(1, gain);
        if (kind.call) {
          calls = calls.filter(c => now - c.at < CALL_FOR); if (calls.some(c => now - c.at < CALL_GAP && gain < c.gain * 1.6)) return;
          const heard = calls.length; calls.push({ at: now, gain }); gain /= 1 + 0.3 * heard;
        }
        soonest[name] = now + (kind.gap || 0.08);
        const src = ctx.createBufferSource(), g = ctx.createGain(), loose = kind.loose || 0, tone = kind.cat && Object.prototype.hasOwnProperty.call(PITCH, cat) ? PITCH[cat] : 1;
        src.buffer = sample(name, Math.floor(Math.random() * (kind.variants || 1))); src.playbackRate.value = tone * (1 + (Math.random() - 0.5) * loose); g.gain.value = Math.min(1, gain) * (1 - Math.random() * loose * 3);
        src.connect(g); g.connect((kind.garden ? yard : effects).node); if (later > 0) src.start(now + later); else src.start(); voices.add(src);
        src.onended = () => { voices.delete(src); src.disconnect(); g.disconnect(); };
      } catch (e) { /* a small sound is never worth an error */ }
    }
    function bite(key, gain = 1, n = 0) {
      if (!playing || !H.bites) return;
      try {
        if (!bites) {
          bites = { play() {} };                       // stays if the next line fails: that is not tried at every bite
          const out = ctx.createGain(); out.gain.value = BITES; out.connect(effects.node); bites = H.bites.create(ctx, out) || bites;
        }
        bites.play(key, { gain, n });
      } catch (e) { /* nor is a bite */ }
    }

    return {
      get muted() { return muted; },
      unlock() { if (playing || dead) return; unlocked = true; settle(); },
      setMuted(on) { muted = !!on; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* private mode */ } settle(); },
      play, bite, garden, phrase() { if (!playing || !loops) return null; for (const l of loops) { const p = l.phrase(); if (p != null) return p; } return null; }, rest(on) { asleep = !!on; settle(); },
      dispose() {
        dead = true; playing = false; listen(false); clearTimeout(resting); clearTimeout(warming); clearTimeout(checking);
        document.removeEventListener('visibilitychange', onVisible); removeEventListener('pagehide', onLeave); removeEventListener('pageshow', onReturn);
        if (loops) for (const l of loops) l.stop();
        for (const src of voices) try { src.onended = null; src.stop(); } catch (e) { /* over already */ }
        if (breeze) try { breeze.src.onended = null; breeze.src.stop(); } catch (e) { /* over already */ }
        voices.clear(); made.clear(); loops = bites = breeze = null;
        if (ctx) { ctx.onstatechange = null; quietly(ctx.close()); ctx = null; }
      },
    };
  }

  // A volume that glides, from silence if `anew`, else from where it stands —
  // which is worked out here: older Safari does not say while it is moving.
  function fader(ctx, out) {
    const node = ctx.createGain(); let a = 0, b = 0, t0 = 0, t1 = 0; node.gain.value = 0; node.connect(out);
    return { node, to(v, seconds, anew) {
      const t = ctx.currentTime, at = anew ? 0 : t >= t1 ? b : a + (b - a) * (t - t0) / (t1 - t0), g = node.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(at, t); g.linearRampToValueAtTime(v, t + seconds);
      a = at; b = v; t0 = t; t1 = t + seconds;
    } };
  }

  // The last thing before the loudspeaker: untouched up to 0.7, bent ever more
  // softly above, never over 1 — however many sounds fall together (from
  // the former colouring game, without its oversampling: here the bend is the exception).
  function soften(ctx) {
    const RANGE = 4, N = 4096, curve = new Float32Array(N), pre = ctx.createGain(), shaper = ctx.createWaveShaper();
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * RANGE, u = Math.abs(x); curve[i] = Math.sign(x) * (u <= 0.7 ? u : 0.7 + 0.28 * Math.tanh((u - 0.7) / 0.28)); }
    pre.gain.value = 1 / RANGE; shaper.curve = curve; pre.connect(shaper); shaper.connect(ctx.destination);
    return pre;
  }

  // ---------- how the small sounds are made ----------
  // From nothing but sines and noise, as samples. Their notes are F, G, A, C
  // and D: at home in every chord of the music. Where a sound goes with a
  // movement its moments are those of hall-actors.js.
  //
  // What rings: [times the pitch, loudness, how long compared with the first]
  const TINE = [[1, 1, 1], [2, 0.16, 0.6], [3.01, 0.07, 0.4], [5.42, 0.07, 0.09]];        // the music's music box, rounder
  const GLASS = [[1, 1, 1], [2.76, 0.14, 0.45], [5.4, 0.05, 0.2]];
  const WOOD = [[1, 1, 1], [2.43, 0.62, 0.6], [4.3, 0.3, 0.36]];
  const HUM = [[1, 1, 1], [2, 0.3, 0.8], [3, 0.1, 0.6]];
  const DROP = [[1, 1, 1], [2.1, 0.12, 0.5]];
  const BELL = [[1, 1, 1], [2, 0.20, 0.7], [2.76, 0.10, 0.4], [5.4, 0.04, 0.16]];
  const PIPE = [[1, 1, 1], [2, 0.05, 0.6]];
  const PURR = [[0.5, 0.4, 1.2], [1, 1, 1], [1.93, 0.95, 0.85], [3.1, 0.8, 0.7], [4.7, 0.35, 0.5]];
  const note = n => 349.23 * 2 ** (n / 12);                                                // semitones above F4
  const C5 = note(7), F5 = note(12), G5 = note(14), A5 = note(16), C6 = note(19), D6 = note(21), F6 = note(24), G6 = note(26), A6 = note(28);

  // seconds · room: how much of the hall's echo · variants to choose from ·
  // gap: not again within · loose: how much pitch and loudness wander ·
  // garden: only heard out there · loop: goes round without a seam ·
  // cat: as high as that kind of cat speaks · call: one of the cats' calls, which take turns ·
  // friend: only cats one can make friends with make it, so it is made ready only while there are any.
  const SMALL = {
    // A felt sole on floorboards. Heard a thousand times, so only just heard.
    step: { seconds: 0.16, room: 0.1, variants: 6, gap: 0.1, loose: 0.08, draw(s, v) {
      const f = 1 + (v - 2.5) * 0.045;
      s.ring(0, 300 * f, 0.13, 0.020, { of: WOOD, rise: 0.002 }); s.breath(0, 0.022, 500, 2400, 0.05, 0.15);
    } },
    // Colours leave the picture one by one; after 1.1 s the cape takes them on.
    absorb: { seconds: 2.7, room: 0.5, variants: 2, gap: 1, draw(s, v) {
      const up = v ? [G5, C6, A5, D6, C6, F6, D6, G6, A6] : [F5, A5, C6, G5, D6, C6, F6, D6, A6];
      up.forEach((f, i) => s.ring(0.03 + i * 0.135 + s.rnd() * 0.05, f, 0.075 + 0.012 * i - 0.0013 * i * i, 0.24, { of: GLASS }));
      s.breath(0, 1.7, 3000, 7500, 0.012, 0.55);
      [note(0), C5, A5].forEach((f, i) => s.ring(1.14 + i * 0.03, f, [0.11, 0.09, 0.05][i], 0.5, { of: HUM, rise: 0.16 }));
    } },
    // Pushed into the ground, and open.
    flower: { seconds: 1.5, room: 0.4, gap: 0.3, draw(s) {
      s.ring(0, F5, 0.2, 0.045, { of: HUM, bend: -10, slide: 0.03 }); s.breath(0, 0.05, 300, 1600, 0.05, 0.2);
      s.ring(0.13, A5, 0.16, 0.26, { of: TINE }); s.ring(0.25, C6, 0.16, 0.3, { of: TINE }); s.ring(0.37, F6, 0.11, 0.34, { of: TINE });
    } },
    // The hop takes 0.42 s: cloth, then the landing.
    sit: { seconds: 0.85, room: 0.25, gap: 0.3, draw(s) {
      s.breath(0, 0.24, 700, 3000, 0.022, 0.5); s.breath(0.35, 0.17, 160, 1100, 0.18, 0.12);
      s.ring(0.35, 233, 0.2, 0.05, { of: HUM, bend: 6, slide: 0.025 }); s.ring(0.355, 420, 0.09, 0.024, { of: WOOD, rise: 0.002 });
    } },
    // A snack comes out of its paper. The bites themselves are Hall.bites'.
    eat: { seconds: 0.95, room: 0.25, gap: 0.3, draw(s) {
      [[0, 0.05], [0.07, 0.035], [0.12, 0.07], [0.21, 0.04]].forEach(([t, len], i) => s.breath(t, len, 1900 + i * 250, 6500, 0.055 - i * 0.006, 0.3));
      s.ring(0.17, C5, 0.17, 0.1, { of: TINE }); s.ring(0.29, F5, 0.19, 0.2, { of: TINE });
    } },
    // It sets off after 0.2 s and is caught after 1.
    gift: { seconds: 2.1, room: 0.4, gap: 0.3, draw(s) {
      s.breath(0.1, 0.9, 700, 3000, 0.02, 0.6);
      [C5, F5, A5, C6].forEach((f, i) => s.ring(0.2 + i * 0.18, f, 0.13, 0.22, { of: TINE }));
      [F5, C6, F6].forEach((f, i) => s.ring(1 + i * 0.025, f, [0.12, 0.13, 0.08][i], 0.38, { of: TINE }));
    } },
    // One nods after 0.26 s, the other after 0.62: a hum for each.
    greet: { seconds: 1.3, room: 0.3, gap: 0.5, draw(s) {
      s.ring(0.22, G5, 0.16, 0.085, { of: HUM, rise: 0.03, bend: -2, slide: 0.03 }); s.ring(0.56, C6, 0.16, 0.13, { of: HUM, rise: 0.03, bend: -3, slide: 0.03 });
    } },
    // A latch, a breath of air, the next room.
    door: { seconds: 1.9, room: 0.5, gap: 0.5, draw(s) {
      s.ring(0, 250, 0.16, 0.026, { of: WOOD, rise: 0.002 }); s.ring(0.085, 330, 0.1, 0.022, { of: WOOD, rise: 0.002 }); s.breath(0.05, 0.85, 250, 1500, 0.045, 0.35);
      s.ring(0.16, C5, 0.13, 0.34, { of: TINE, rise: 0.008 }); s.ring(0.32, F5, 0.15, 0.4, { of: TINE, rise: 0.008 }); s.ring(0.48, A5, 0.1, 0.42, { of: TINE, rise: 0.008 });
    } },
    // Something asks for attention, politely.
    pop: { seconds: 0.8, room: 0.25, gap: 0.12, draw(s) {
      s.ring(0, C6, 0.24, 0.04, { of: HUM, bend: -12, slide: 0.022 }); s.ring(0.085, F6, 0.1, 0.13, { of: TINE });
    } },

    // The mirror goes up and comes down again; then small wheels roll the photo out, and it is there.
    shutter: { seconds: 2.1, room: 0.3, gap: 0.5, draw(s) {
      s.breath(0, 0.03, 1400, 6000, 0.13, 0.1); s.ring(0, 520, 0.2, 0.018, { of: WOOD, rise: 0.002 }); s.breath(0.085, 0.045, 700, 4200, 0.12, 0.1); s.ring(0.085, 340, 0.19, 0.024, { of: WOOD, rise: 0.002 });
      for (let i = 0; i < 30; i++) { const t = 0.32 + i * 0.041, e = Math.sin(Math.PI * (i + 1) / 31) ** 0.5; s.ring(t, 196 + i * 1.6, 0.045 * e, 0.018, { of: HUM, rise: 0.006 }); s.breath(t, 0.035, 500, 2300, 0.02 * e, 0.35); }
      s.ring(1.6, C6, 0.12, 0.12, { of: TINE }); s.ring(1.69, F6, 0.1, 0.2, { of: TINE });
    } },

    // The cat. A kitten's "nya-ong": up from a closed mouth, wide open on A, C
    // or F, and closing again as it falls.
    meow: { seconds: 0.95, room: 0.3, variants: 3, gap: 0.4, loose: 0.05, cat: true, call: true, draw(s, v) {
      const [len, loud, tune] = [[0.5, 0.19, [[0, 10], [0.3, 16.6], [0.58, 16], [1, 11]]], [0.42, 0.145, [[0, 14], [0.34, 19.7], [0.6, 19], [1, 14.5]]], [0.58, 0.17, [[0, 6], [0.28, 12.5], [0.6, 12], [1, 6.5]]]][v];
      s.voice(0, len, loud, tune, [[0, 0, 0.9], [0.1, 0.12, 1], [0.32, 1, 0.65], [0.55, 0.85, 0.48], [0.8, 0.28, 0.08], [1, 0, 0]]);
      s.breath(len * 0.15, len * 0.7, 1800, 5200, 0.012, 0.35);
    } },
    // Two crumbs crack; half the time there is a little "nyam" with them.
    catEat: { seconds: 0.3, room: 0.15, variants: 4, gap: 0.12, loose: 0.08, draw(s, v) {
      const f = [1, 1.16, 0.9, 1.07][v], second = [0.075, 0.06, 0.085, 0.068][v];
      s.ring(0, 860 * f, 0.1, 0.01, { of: WOOD, rise: 0.002 }); s.breath(0, 0.026, 1300, 4600, 0.065, 0.15);
      s.ring(second, 640 * f, 0.1, 0.012, { of: WOOD, rise: 0.002 }); s.breath(second, 0.034, 1000, 3800, 0.055, 0.15);
      if (v % 2 === 0) s.voice(0.015, 0.15, 0.075, [[0, 8 + v], [0.4, 12 + v], [1, 7 + v]], [[0, 0, 0.5], [0.45, 0.9, 0.4], [1, 0, 0.2]]);
    } },
    // Out, in and out again: each breath is a row of round little beats, 25 a second.
    purr: { seconds: 2.5, room: 0.2, gap: 2, cat: true, draw(s) {
      for (const [from, len, rate, f, loud] of [[0, 0.86, 24.5, 300, 1], [0.9, 0.56, 27.5, 340, 0.7], [1.5, 0.86, 24, 292, 0.9]]) for (let t = 0; t < len; t += (1 + (s.rnd() - 0.5) * 0.08) / rate) {
        const at = from + t, e = loud * Math.sin(Math.PI * Math.min(1, (t + 0.03) / len)) ** 0.6 * smooth(at / 0.35) * smooth((2.36 - at) / 0.7) * (1 - s.rnd() * 0.25); if (e < 0.02) continue;
        s.ring(at, f * (1 + (s.rnd() - 0.5) * 0.06), 0.095 * e, 0.012, { of: PURR, rise: 0.01 }); s.breath(at, 0.036, 500, 2200, 0.037 * e, 0.35);
      }
    } },

    // "Brrr-up?": the tongue rolls behind a mouth that is all but closed, and the end goes up like a question.
    trill: { seconds: 0.8, room: 0.3, variants: 3, gap: 0.8, loose: 0.05, friend: true, cat: true, call: true, draw(s, v) {
      const [len, tune, rate] = [[0.44, [[0, 7], [0.45, 10], [0.75, 14.5], [1, 17]], 25], [0.36, [[0, 9.5], [0.5, 12.5], [1, 18]], 28], [0.52, [[0, 6], [0.35, 10.5], [0.6, 9.5], [1, 15.5]], 23]][v];
      s.voice(0, len, 0.115, tune, [[0, 0.05, 0.3], [0.6, 0.18, 0.4], [0.85, 0.45, 0.55], [1, 0.1, 0.4]], { rate, deep: 0.8, until: 0.72 });
    } },
    // "Eh!": hardly there and over, once or twice. The chatter at a bird, as a small cat would whisper it.
    chirp: { seconds: 0.55, room: 0.3, variants: 3, gap: 0.7, loose: 0.07, friend: true, cat: true, call: true, draw(s, v) {
      const one = (t, len, loud, up) => { s.voice(t, len, loud, [[0, 15 + up], [0.3, 20 + up], [1, 13 + up]], [[0, 0.1, 0.8], [0.35, 0.75, 0.7], [1, 0.05, 0.5]]); s.breath(t, 0.03, 2200, 5600, 0.008, 0.2); };
      [() => one(0, 0.13, 0.105, 0), () => { one(0, 0.1, 0.085, 1); one(0.145, 0.12, 0.1, 2.5); }, () => one(0, 0.16, 0.1, -2)][v]();
    } },
    // Four soft paws on grass or floorboards, the front ones first, and the air they push out.
    pounce: { seconds: 0.45, room: 0.2, variants: 2, gap: 0.35, loose: 0.08, friend: true, draw(s, v) {
      const f = v ? 1.08 : 0.96; s.breath(0, 0.09, 160, 1300, 0.10, 0.12);
      s.ring(0, 205 * f, 0.13, 0.028, { of: HUM, bend: 7, slide: 0.02 }); s.ring(0.055, 175 * f, 0.15, 0.036, { of: HUM, bend: 6, slide: 0.022 }); s.breath(0.055, 0.12, 140, 1000, 0.11, 0.1);
    } },

    // What somebody says with one press. No voice, no words: a little tune each, whose moments are those of the
    // gestures in hall-doll.js. Several people may say something at once, so none of them is loud.
    glee: { seconds: 1.7, room: 0.35, gap: 0.2, draw(s) {
      [[0.05, F5], [0.17, A5], [0.29, C6], [0.47, A5], [0.59, C6], [0.71, F6]].forEach(([t, f], i) => s.ring(t, f, 0.115 + 0.01 * (i % 3), 0.13 + 0.03 * (i === 5) * 4, { of: TINE }));
    } },
    laugh: { seconds: 2.2, room: 0.2, gap: 0.2, loose: 0.04, draw(s) {
      [[A5, 1], [C6, 1], [A5, 0.9], [G5, 0.85], [A5, 0.8], [G5, 0.65], [F5, 0.5]].forEach(([f, e], i) => { const t = 0.13 + i * 0.273; s.ring(t, f, 0.15 * e, 0.040, { of: HUM, rise: 0.012, bend: 4, slide: 0.03 }); s.breath(t, 0.07, 900, 3600, 0.020 * e, 0.3); });
    } },
    praise: { seconds: 1.7, room: 0.4, gap: 0.2, draw(s) {
      s.ring(0.10, C6, 0.13, 0.05, { of: HUM, bend: -7, slide: 0.025 }); [[0.24, C6], [0.31, F6], [0.38, A6]].forEach(([t, f], i) => s.ring(t, f, [0.12, 0.13, 0.09][i], 0.34, { of: BELL }));
    } },
    clap: { seconds: 2.6, room: 0.3, gap: 0.3, draw(s) {
      for (let i = 0; i < 8; i++) { const t = (i + 1) / 3.6 - 0.005, e = 0.8 + 0.25 * s.rnd(); s.breath(t, 0.040, 600, 3400, 0.13 * e, 0.08); s.ring(t, 470 + 60 * s.rnd(), 0.11 * e, 0.014, { of: WOOD, rise: 0.002 }); }
    } },
    wow: { seconds: 1.8, room: 0.45, gap: 0.2, draw(s) {
      s.ring(0.14, C6, 0.17, 0.11, { of: HUM, rise: 0.02, bend: -12, slide: 0.07 }); s.breath(0.10, 0.28, 900, 4200, 0.030, 0.5); [[0.46, F6], [0.53, A6], [0.62, F6], [0.70, A6]].forEach(([t, f], i) => s.ring(t, f, 0.075 - 0.012 * i, 0.20, { of: GLASS }));
    } },
    tender: { seconds: 2.0, room: 0.5, gap: 0.2, draw(s) {
      [[0.06, F5], [0.16, A5], [0.28, C6]].forEach(([t, f]) => s.ring(t, f, 0.085, 0.42, { of: HUM, rise: 0.07 })); s.ring(0.62, F6, 0.060, 0.40, { of: GLASS });
    } },
    // Down, and down, and a little breath.
    sleepy: { seconds: 2.4, room: 0.4, gap: 0.3, draw(s) {
      [[0.05, A5, 0.10], [0.42, G5, 0.09], [0.82, F5, 0.085]].forEach(([t, f, e]) => s.ring(t, f, e, 0.30, { of: HUM, rise: 0.06, bend: 2, slide: 0.12 })); s.breath(1.15, 0.8, 500, 2200, 0.028, 0.45);
    } },
    rumble: { seconds: 1.7, room: 0.15, gap: 0.3, loose: 0.05, draw(s) {
      for (let t = 0; t < 0.72; t += 0.036) { const k = t / 0.72, e = Math.sin(Math.PI * Math.min(1, k + 0.04)) ** 0.7; s.ring(0.66 + t, 250 + 70 * Math.sin(k * 8) - 50 * k, 0.12 * e * (0.8 + 0.3 * s.rnd()), 0.016, { of: PURR, rise: 0.008 }); }
      s.ring(0.10, G5, 0.10, 0.07, { of: HUM, rise: 0.02, bend: 3, slide: 0.04 });
    } },
    hey: { seconds: 1.1, room: 0.35, gap: 0.2, draw(s) {
      s.ring(0.10, G5, 0.13, 0.07, { of: HUM, rise: 0.02, bend: -3, slide: 0.03 }); s.ring(0.30, C6, 0.14, 0.13, { of: HUM, rise: 0.02, bend: -4, slide: 0.03 }); s.ring(0.31, F6, 0.05, 0.16, { of: GLASS });
    } },

    // The beat while one dances: a soft foot, and a light brush. Much softer than the piano, and next to no pitch.
    danceOne: { seconds: 0.42, room: 0.14, gap: 0.05, loose: 0.02, draw(s) { s.ring(0, note(-12), 0.17, 0.060, { of: HUM, rise: 0.006, bend: 5, slide: 0.016 }); s.ring(0, C5, 0.028, 0.022, { of: WOOD, rise: 0.002 }); } },
    danceTwo: { seconds: 0.26, room: 0.12, gap: 0.05, loose: 0.05, draw(s) { s.breath(0, 0.055, 2200, 7200, 0.030, 0.12); s.ring(0, A5, 0.016, 0.018, { of: WOOD, rise: 0.002 }); } },

    // A jump: a round little "tong" as the feet leave the floor, and hardly a sound when they are back.
    leap: { seconds: 0.95, room: 0.16, variants: 2, gap: 0.12, loose: 0.05, draw(s, v) { s.ring(0.06, v ? A5 / 2 : F5 / 2, 0.20, 0.085, { of: HUM, rise: 0.004, bend: 7, slide: 0.09 }); s.ring(0.06, v ? A5 : F5, 0.045, 0.05, { of: TINE, rise: 0.003, bend: 4, slide: 0.07 }); s.ring(0.60, 240, 0.07, 0.028, { of: WOOD, rise: 0.003 }); s.breath(0.60, 0.05, 300, 1500, 0.035, 0.2); } },

    // The water fight (js/hall-water.js): toys, every one of them. A squirt, a wet slap, a drop into the grass, a dry click;
    // a pistol that is full again, a point for me, the seconds before it begins, and the little tin horn at both ends.
    squirt: { seconds: 0.42, room: 0.1, variants: 3, gap: 0.05, loose: 0.06, draw(s, v) { s.breath(0, 0.15, 1300, 6200, 0.13, 0.12); s.ring(0, [880, 990, 800][v], 0.075, 0.038, { of: DROP, rise: 0.003, bend: 9, slide: 0.06 }); for (let i = 0; i < 3; i++) s.ring(0.1 + i * 0.05 + s.rnd() * 0.02, 900 + 700 * s.rnd(), 0.03, 0.02, { of: DROP, rise: 0.003, bend: -7, slide: 0.02 }); } },
    splat: { seconds: 0.75, room: 0.18, variants: 3, gap: 0.05, loose: 0.06, draw(s, v) { s.breath(0, 0.10, 260, 2300, 0.20, 0.06); s.ring(0, [196, 220, 175][v], 0.21, 0.055, { of: HUM, rise: 0.003, bend: -8, slide: 0.05 }); for (let i = 0; i < 5; i++) s.ring(0.07 + i * 0.06 + s.rnd() * 0.04, 560 + 900 * s.rnd(), 0.055 - i * 0.007, 0.022, { of: DROP, rise: 0.003, bend: -6, slide: 0.022 }); } },
    plop: { seconds: 0.4, room: 0.12, variants: 2, gap: 0.05, loose: 0.08, draw(s, v) { s.breath(0, 0.06, 300, 1700, 0.05, 0.1); s.ring(0.01, v ? 430 : 510, 0.075, 0.034, { of: DROP, rise: 0.003, bend: -9, slide: 0.026 }); } },
    dry: { seconds: 0.3, room: 0.08, gap: 0.2, draw(s) { s.ring(0, 720, 0.06, 0.016, { of: WOOD, rise: 0.002 }); s.ring(0.09, 610, 0.05, 0.016, { of: WOOD, rise: 0.002 }); s.breath(0.02, 0.09, 1600, 5000, 0.02, 0.3); } },
    filled: { seconds: 1.2, room: 0.25, gap: 0.2, draw(s) { [[0, 392], [0.09, 494], [0.18, 622], [0.27, 784]].forEach(([t, f], i) => s.ring(t, f, 0.09 + i * 0.01, 0.045, { of: DROP, rise: 0.004, bend: 5, slide: 0.03 })); s.ring(0.4, C6, 0.10, 0.18, { of: TINE }); } },
    point: { seconds: 0.8, room: 0.25, gap: 0.05, draw(s) { s.ring(0, C6, 0.10, 0.09, { of: TINE }); s.ring(0.075, F6, 0.11, 0.16, { of: TINE }); } },
    tick: { seconds: 0.4, room: 0.15, gap: 0.2, draw(s) { s.ring(0, F5, 0.13, 0.05, { of: WOOD, rise: 0.002 }); s.ring(0, F5, 0.05, 0.08, { of: TINE }); } },
    // The blot that eats colours (js/hall-monster.js): soft and heavy, like a pudding. Bubbles out of the sea; its weight coming down; ink on its way; a colour swallowed; and all of them let go at last.
    blotcome: { seconds: 2.6, room: 0.3, gap: 1.5, draw(s) { s.ring(0, 92, 0.24, 0.9, { of: HUM, rise: 0.25, bend: 5, slide: 0.9 }); for (let i = 0; i < 11; i++) s.ring(0.1 + i * 0.17 + s.rnd() * 0.08, 190 + 240 * s.rnd(), 0.085, 0.05, { of: DROP, rise: 0.006, bend: 9, slide: 0.05 }); s.breath(0.3, 1.8, 160, 900, 0.07, 0.4); } },
    blotland: { seconds: 0.9, room: 0.22, variants: 3, gap: 0.2, loose: 0.05, draw(s, v) { s.ring(0, [82, 92, 74][v], 0.30, 0.11, { of: HUM, rise: 0.004, bend: -7, slide: 0.08 }); s.breath(0, 0.16, 120, 900, 0.16, 0.06); s.ring(0.11, [220, 247, 208][v], 0.085, 0.07, { of: DROP, rise: 0.006, bend: 6, slide: 0.06 }); } },
    blotthrow: { seconds: 0.7, room: 0.16, variants: 2, gap: 0.15, loose: 0.06, draw(s, v) { s.ring(0, v ? 150 : 170, 0.16, 0.09, { of: HUM, rise: 0.008, bend: 12, slide: 0.1 }); s.breath(0.05, 0.28, 300, 2200, 0.06, 0.25); } },
    blotgulp: { seconds: 1.1, room: 0.25, gap: 0.4, draw(s) { [[0, 210, -7], [0.17, 165, -7], [0.36, 300, 10]].forEach(([t, f, b]) => s.ring(t, f, 0.17, 0.07, { of: DROP, rise: 0.008, bend: b, slide: 0.07 })); s.ring(0.36, 130, 0.12, 0.10, { of: HUM, rise: 0.02, bend: 7, slide: 0.1 }); } },
    blotburst: { seconds: 2.4, room: 0.35, gap: 1, draw(s) { [0, 0.34, 0.62].forEach((t, i) => s.ring(t, 260 + 60 * i, 0.15, 0.045, { of: DROP, rise: 0.004, bend: 12, slide: 0.05 })); s.breath(0.95, 0.35, 260, 5200, 0.20, 0.1); s.ring(0.95, 110, 0.24, 0.12, { of: HUM, rise: 0.004, bend: -8, slide: 0.1 }); for (let i = 0; i < 12; i++) s.ring(1.05 + i * 0.07 + s.rnd() * 0.04, [C6, F6, A5, C5 * 4][i % 4], 0.06, 0.07, { of: TINE }); } },
    horn: { seconds: 1.3, room: 0.3, gap: 0.5, draw(s) { [[0, F5, 0.09], [0.13, A5, 0.09], [0.26, C6, 0.26]].forEach(([t, f, l]) => { s.ring(t, f, 0.12, l, { of: HUM, rise: 0.014 }); s.ring(t, f * 1.006, 0.05, l, { of: HUM, rise: 0.02 }); }); } },

    // The garden. Paint out of a watering can: a soft stream that swells and ebbs,
    // and drops that go "plip", more of them once the can is well tipped.
    pour: { seconds: 3.5, room: 0.12, gap: 1, garden: true, draw(s) {
      s.breath(0, 3.1, 900, 4200, 0.085, 0.3); s.breath(0.15, 2.8, 350, 1300, 0.070, 0.35);
      for (let i = 0; i < 9; i++) s.breath(0.1 + i * 0.31 + s.rnd() * 0.1, 0.34, 1200, 5200, 0.026 + s.rnd() * 0.026, 0.4);
      for (let t = 0.12; t < 2.95; t += 0.045 + s.rnd() * 0.075) {
        const e = smooth(t / 0.5) * smooth((3.1 - t) / 0.6), f = 620 + 980 * s.rnd() ** 1.4;
        s.ring(t, f, (0.040 + 0.055 * s.rnd()) * e, 0.016 + s.rnd() * 0.018, { of: DROP, rise: 0.003, bend: -5 - s.rnd() * 5, slide: 0.022 });
      }
      [[3.02, C6], [3.2, F6]].forEach(([t, f]) => s.ring(t, f, 0.05, 0.05, { of: DROP, bend: -7, slide: 0.02 }));
    } },
    // The little brass bell of a shop by the sea (js/hall-shops.js), once, as somebody steps up.
    shopBell: { seconds: 2.0, room: 0.4, gap: 1.5, garden: true, draw(s) { [[0, A6, 0.055], [0.16, A6, 0.04], [0.02, F6, 0.04]].forEach(([t, f, e]) => s.ring(t, f, e, 0.36, { of: BELL })); } },
    // It pushes the earth aside, and is there.
    sprout: { seconds: 1.0, room: 0.3, gap: 0.3, garden: true, draw(s) {
      s.breath(0, 0.07, 300, 1500, 0.05, 0.4); s.ring(0.05, C6, 0.21, 0.05, { of: HUM, bend: -14, slide: 0.028 });
      s.ring(0.16, A5, 0.09, 0.14, { of: TINE }); s.ring(0.25, D6, 0.09, 0.2, { of: TINE });
    } },
    // Small clear bells, opening upwards.
    bloom: { seconds: 2.4, room: 0.5, gap: 0.3, garden: true, draw(s) {
      [[0, F5, 0.11], [0.09, A5, 0.11], [0.18, C6, 0.12], [0.30, F6, 0.13], [0.46, A6, 0.075]].forEach(([t, f, e]) => s.ring(t, f, e, 0.42, { of: BELL }));
      s.breath(0.05, 1.3, 3500, 8000, 0.008, 0.3);
    } },
    // The last drop goes in, "plip", and the can says it is enough: short and content.
    gardenFull: { seconds: 1.3, room: 0.3, gap: 1, draw(s) {
      s.ring(0, F5, 0.13, 0.045, { of: DROP, bend: -7, slide: 0.024 }); s.ring(0.11, A5, 0.13, 0.05, { of: DROP, bend: -7, slide: 0.024 });
      [[0.24, C6, 0.12], [0.265, F6, 0.09]].forEach(([t, f, e]) => s.ring(t, f, e, 0.26, { of: TINE }));
    } },
    // There it is: a twinkle, high and light.
    found: { seconds: 1.4, room: 0.45, gap: 0.5, garden: true, draw(s) {
      [[0, C6, 0.10], [0.07, F6, 0.10], [0.14, A6, 0.085], [0.27, F6, 0.06], [0.34, A6, 0.05]].forEach(([t, f, e]) => s.ring(t, f, e, 0.22, { of: GLASS }));
    } },
    // Two or three soft little calls, never shrill.
    bird: { seconds: 1.0, room: 0.45, variants: 4, gap: 0.6, loose: 0.06, garden: true, draw(s, v) {
      const up = [[0, 31, -6], [0.17, 34, -7], [0.33, 31, 5]], two = [[0, 34, 5], [0.24, 29, 4]], trill = [[0, 33, -4], [0.1, 33, -4], [0.2, 33, -4], [0.32, 36, 6]], ask = [[0, 29, -3], [0.2, 33, -9]];
      for (const [t, n, bend] of [up, two, trill, ask][v]) s.ring(0.02 + t, note(n), 0.075, 0.038, { of: PIPE, rise: 0.016, bend, slide: 0.032 });
    } },
    // Hardly more than the feeling of being outside: air that comes and goes.
    wind: { seconds: 8, garden: true, loop: true },
  };

  // The value of a curve [[moment, value, …], …] at moment k, softly from point to point.
  function along(curve, k, value) {
    let i = 1; while (i < curve.length - 1 && k > curve[i][0]) i++;
    const a = curve[i - 1], b = curve[i]; return a[value] + (b[value] - a[value]) * smooth((k - a[0]) / (b[0] - a[0]));
  }

  // Moving air, for one ear: noise that grows a little louder and brighter and
  // sinks again. Its end runs into its beginning, so that it can go round.
  function air(n, rnd) {
    const over = Math.round(0.8 * RATE), v = new Float32Array(n + over), out = new Float32Array(n); let a = 0, b = 0, d = 0;
    for (let i = 0; i < v.length; i++) {
      const k = i / n * TAU, gust = 0.5 + 0.28 * Math.sin(k + 1) + 0.16 * Math.sin(2 * k + 4) + 0.06 * Math.sin(5 * k), kh = 1 - Math.exp(-TAU * (420 + 700 * gust) / RATE);
      a += (rnd() * 2 - 1 - a) * kh; b += (a - b) * kh; d += (b - d) * 0.045; v[i] = (b - d) * (0.35 + gust);
    }
    for (let i = 0; i < n; i++) { const k = i / over; out[i] = 0.42 * (k < 1 ? v[i] * Math.sin(k * Math.PI / 2) + v[n + i] * Math.cos(k * Math.PI / 2) : v[i]); }
    return out;
  }

  function render(name, variant = 0) {
    const kind = SMALL[name], n = Math.round(kind.seconds * RATE), dry = new Float32Array(n), rnd = rng(hash(name) + variant * 977);
    if (kind.loop) return [0, 1].map(() => air(n, rnd));
    kind.draw({
      rnd,
      // Something struck at `t` that dies away (to a third in `fall` seconds).
      // bend: it starts so many semitones off and slides to its pitch.
      ring(t, f, loud, fall, { of, rise = 0.004, bend = 0, slide = 0.03 }) {
        const start = Math.round(t * RATE), up = rise * RATE, bent = bend ? slide * 9 * RATE : 0;
        for (const [ratio, level, span] of of) {
          const w = TAU * f * ratio / RATE, die = Math.exp(-1 / (fall * span * RATE)); if (w > 2.6) continue;
          let e = loud * level, x = 1, y = 0, c = Math.cos(w), s = Math.sin(w); const least = e * 0.0008;
          for (let i = 0, p = start; p < n && (i < up || e > least); i++, p++) {
            if (i < bent && !(i & 7)) { const k = w * 2 ** (bend / 12 * Math.exp(-i / RATE / slide)); c = Math.cos(k); s = Math.sin(k); }
            if (i < up) dry[p] += smooth(i / up) * e * y; else { dry[p] += e * y; e *= die; }
            const u = x * c - y * s; y = x * s + y * c; x = u;
          }
        }
      },
      // Noise between two frequencies, loudest at `top` of its length.
      breath(t, len, low, high, loud, top) {
        const many = Math.round(len * RATE), v = new Float32Array(many), kh = 1 - Math.exp(-TAU * high / RATE), kl = 1 - Math.exp(-TAU * low / RATE); let a = 0, b = 0, d = 0, e = 0, max = 1e-9;
        for (let i = 0; i < many; i++) {
          a += (rnd() * 2 - 1 - a) * kh; b += (a - b) * kh; d += (b - d) * kl; e += (b - d - e) * kl;
          const k = i / many, u = k < top ? k / top : (1 - k) / (1 - top); v[i] = (b - d - e) * u * u * (3 - 2 * u); max = Math.max(max, Math.abs(v[i]));
        }
        for (let i = 0, p = Math.round(t * RATE); i < many && p < n; i++, p++) dry[p] += v[i] * loud / max;
      },
      // A small throat: the overtones of a gliding pitch, each as loud as the
      // hollow of the mouth lets it be.
      // tune: [[moment 0-1, semitones above F4], …]
      // mouth: [[moment, 0 closed - 1 wide open, 0 "oh" - 1 "ee"], …]
      // roll: { rate, deep, until }    so many times a second the tongue all but shuts it, up to that moment
      voice(t, len, loud, tune, mouth, roll) {
        const many = Math.round(len * RATE), v = new Float32Array(many), K = 9, a = new Float32Array(K + 1), da = new Float32Array(K + 1); let turn = rnd() * TAU, w = 0, shaky = 0, max = 1e-9;
        for (let i = 0; i < many; i++) {
          if (!(i & 31)) {
            shaky += (rnd() * 2 - 1 - shaky) * 0.25;             // no throat holds a pitch perfectly still
            const k = i / many, open = along(mouth, k, 1), f = note(along(tune, k, 1)) * (1 + 0.012 * shaky + 0.008 * k * Math.sin(TAU * 6.5 * i / RATE));
            const hollows = [[480 + 970 * open, 300], [1150 + 2250 * along(mouth, k, 2), 420], [4200, 700], [6000, 1000]], edge = smooth(i / RATE / 0.03) * smooth((1 - k) / 0.3) * (0.2 + 0.8 * open);
            w = TAU * f / RATE;
            for (let h = 1; h <= K; h++) {
              const g = f * h; let e = edge * h ** -0.85 / (1 + (g / 5500) ** 4); for (const [at, wide] of hollows) e *= at * at / Math.hypot(at * at - g * g, g * wide);
              da[h] = (e - a[h]) / 32;
            }
          }
          turn += w; const c = 2 * Math.cos(turn); let was = 0, is = Math.sin(turn), sum = 0;
          for (let h = 1; h <= K; h++) { a[h] += da[h]; sum += a[h] * is; const next = c * is - was; was = is; is = next; }
          if (roll) sum *= 1 - roll.deep * (0.5 - 0.5 * Math.cos(TAU * roll.rate * i / RATE)) * smooth((roll.until - i / many) / 0.15);
          v[i] = sum; max = Math.max(max, Math.abs(sum));
        }
        for (let i = 0, p = Math.round(t * RATE); i < many && p < n; i++, p++) dry[p] += v[i] * loud / max;
      },
    }, variant);
    // The echo of the hall: four delays that feed themselves and lose their
    // brightness, blurred by two more, which differ from ear to ear.
    const wet = new Float32Array(n), end = n * 0.2;
    for (const d of [0.0297, 0.0371, 0.0411, 0.0437]) {
      const size = Math.round(d * RATE), line = new Float32Array(size), back = 10 ** (-3 * d / 0.9); let q = 0, dull = 0;
      for (let i = 0; i < n; i++) { const v = line[q]; dull += (v - dull) * 0.7; line[q] = dry[i] + dull * back; wet[i] += v * 0.25; if (++q === size) q = 0; }
    }
    return [0, 1].map(ear => {
      const out = Float32Array.from(wet);
      for (const d of [0.0067 + ear * 0.0016, 0.0023 + ear * 0.0007]) {
        const size = Math.round(d * RATE), line = new Float32Array(size); let q = 0;
        for (let i = 0; i < n; i++) { const v = line[q], u = out[i] + v * 0.6; line[q] = u; out[i] = v - u * 0.6; if (++q === size) q = 0; }
      }
      for (let i = 0; i < n; i++) out[i] = (dry[i] + out[i] * kind.room) * Math.min(1, (n - 1 - i) / end);
      return out;
    });
  }
})(window.Hall);
