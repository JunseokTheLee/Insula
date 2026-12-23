// Composes, plays and records the exhibition hall's background music and the
// sea behind it (2026-12-24). Everything is written here — the notes, the
// instruments, the waves — so there is no sample, no recording and nobody
// else's tune in it.
//
//   node tools/hall-music.js                 → hall/music-part01…24.m4a, hall/waves-part01…09.m4a
//   node tools/hall-music.js --notes         only reads the score through and checks its harmony
//   node tools/hall-music.js --wav <folder>  also leaves the two loops there as music.wav / waves.wav
//   node tools/hall-music.js --only waves    one of the two
//
// Needs ffmpeg on the PATH (or FFMPEG=…) for the AAC files; no npm packages.
// The random numbers are seeded: the same command gives the same music.
// After changing anything here raise FILES_V in js/hall-sound.js, or visitors
// keep the old files for a week.
//
// THE PIECE. A slow barcarolle — the rocking 6/8 of boat songs — in F major,
// 72 bars, 3:00: a felt piano, a thin pad behind it, a music box now and then.
//   bars  1– 8  A   the theme, the piano all but alone
//   bars  9–16  A'  its answer, the pad comes in
//   bars 17–24  B   higher and warmer
//   bars 25–32  A   the theme on the music box
//   bars 33–40  C   long notes, mostly pad
//   bars 41–48  C'  climbs back
//   bars 49–56  B'  piano and music box
//   bars 57–64  A   the theme again, everybody
//   bars 65–72      thins out and leads into bar 1
// The melody leaves whole bars empty and never repeats a phrase twice in a
// row: people stay for many minutes.
//
// WHY THERE IS NO SEAM. Both loops are rendered into a ring: a note, or its
// echo, that runs past the end carries on at the beginning. The end is
// followed by the beginning exactly as any bar is followed by the next.
//
// WHY SO MANY SMALL FILES. js/hall-sound.js plays them one after the other
// from memory, fetching the next while the last one sounds: nobody downloads
// more than they listen to, a phone never holds more than two of them decoded
// (3 MB each, the whole piece would be 69), and pieces scheduled on the audio
// clock join exactly, which a looping <audio> does not on iOS or Android.
// Each file begins LEAD seconds before its PIECE seconds and goes on for TAIL
// after them: a short cross-fade needs a little, and the encoder needs 0.2 s
// before its noise settles down.
//
// This folder is not served (functions/tools/[[path]].js answers 404).
"use strict";
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const RATE = 48000;
const PIECE = 7.5;            // seconds per file            } js/hall-sound.js has
const LEAD = 0.28;            // seconds more before them    } the same two numbers
const TAIL = 0.12;            // and after them
const BAR = 2.5;              // seconds; a dotted quarter = 48
const OUT = path.join(__dirname, '..', 'hall');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// mulberry32, as in js/hall-core.js.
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
const gauss = rnd => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());

// ============================================================ the score ====

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(name) {
  const m = /^([A-G])(b?)(\d)$/.exec(name);
  if (!m) throw new Error('not a note: ' + name);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] - (m[2] ? 1 : 0);
}
const hz = note => 440 * Math.pow(2, (note - 69) / 12);

// bass, the three notes the left hand rocks through, the pad's notes, and the
// tones a melody may rest on over that chord.
const CHORDS = {
  'Fmaj7':    ['F2',  'C3 A3 E4',  'F3 A3 C4 E4',  'A C D E G'],
  'Fadd9':    ['F2',  'C3 G3 A3',  'F3 A3 C4 G4',  'F A C D G'],
  'F/A':      ['A2',  'F3 A3 C4',  'F3 A3 C4 F4',  'F A C D G'],
  'Bbmaj7':   ['Bb2', 'F3 A3 D4',  'F3 A3 D4 F4',  'D F A C G'],
  'Bbmaj7/F': ['F2',  'D3 A3 D4',  'F3 A3 D4',     'D F A C G'],
  'Am7':      ['A2',  'E3 G3 C4',  'G3 C4 E4 G4',  'A C E G D'],
  'Am7/C':    ['C3',  'G3 A3 E4',  'G3 C4 E4 G4',  'A C E G D'],
  'Dm7':      ['D3',  'A3 C4 F4',  'F3 A3 C4 F4',  'D F A C G E'],
  'Gm7':      ['G2',  'D3 F3 Bb3', 'G3 Bb3 D4 F4', 'G Bb D F A C'],
  'C9sus':    ['C3',  'G3 Bb3 D4', 'G3 Bb3 D4 F4', 'C D F G A Bb'],
  'C7':       ['C3',  'G3 Bb3 E4', 'G3 Bb3 C4 E4', 'C D E G A Bb'],
  'C/Bb':     ['Bb2', 'G3 C4 E4',  'G3 C4 E4 G4',  'C D E G A'],
  'F9sus':    ['F2',  'Eb3 G3 Bb3', 'G3 Bb3 Eb4',  'F G Bb C D Eb'],
  'Ebmaj7':   ['Eb3', 'Bb3 D4 G4', 'G3 Bb3 D4 G4', 'G Bb D F C'],
  'Bbm6/F':   ['F2',  'F3 Bb3 Db4', 'G3 Bb3 Db4',  'F G Bb C Db'],
};
// How the left hand goes through its chord, one figure per eighth note:
// 0 the bass, 1–3 the hand's notes from the bottom up, - nothing.
const HANDS = {
  wave: '0 1 2 3 - -',
  sway: '0 - 2 3 - 2',
  rock: '0 1 2 3 2 1',
  lean: '0 1 - 3 - 2',
  open: '0 - - 2 3 -',
  rest: '0 - 2 3 - -',
};
// Eight bars a phrase. Melody and music box: six eighths a bar, a note name
// starts it, . holds it, - is silence. `loud` is the phrase's loudness from
// its first bar to its last, `pad` the pad's.
const PHRASES = [
  { name: 'A', loud: [0.74, 0.86], pad: [0.12, 0.3],
    chords: 'Fmaj7 Bbmaj7 Fmaj7 Bbmaj7 Am7 Dm7 Gm7 C9sus',
    hands:  'wave wave wave sway wave sway wave open',
    piano: ['-  -  - C5  .  .', 'A4 .  .  .  .  .', '-  -  - G4  . A4', 'C5 .  .  .  .  .',
            '-  -  - E5  .  .', 'D5 .  . C5  .  .', 'Bb4 . . A4  .  .', 'G4 .  .  .  .  .'] },
  { name: "A'", loud: [0.84, 0.90], pad: [0.45, 0.7],
    chords: 'Fmaj7 Bbmaj7 F/A Bbmaj7 Dm7 Gm7 C9sus Fadd9',
    hands:  'sway sway wave sway sway sway open rest',
    piano: ['-  -  - C5  .  .', 'A4 .  . D5  .  .', 'C5 .  .  .  .  .', '-  -  - D5  . E5',
            'F5 .  . E5  .  .', 'D5 .  . Bb4 .  .', 'A4 .  . G4  .  .', 'A4 .  .  .  .  .'] },
  { name: 'B', loud: [0.90, 0.92], pad: [0.8, 0.8],
    chords: 'Bbmaj7 C/Bb Am7 Dm7 Gm7 C9sus Fmaj7 F9sus',
    hands:  'rock sway rock sway rock sway wave rest',
    piano: ['D5 . F5 A5  .  .', 'G5 .  .  .  .  .', 'E5 .  . G5  .  .', 'F5 .  .  .  .  .',
            'D5 .  . F5  .  .', 'D5 .  . C5  .  .', 'A4 .  .  .  .  .', '-  -  - G4  .  .'] },
  { name: 'A on the music box', loud: [0.80, 0.84], pad: [0.6, 0.6],
    chords: 'Bbmaj7 F/A Gm7 Fmaj7 Am7 Dm7 Gm7 C9sus',
    hands:  'sway wave sway wave sway wave sway open',
    piano: ['-  -  -  -  -  -', '-  -  -  - C5  .', '-  -  -  -  -  -', '-  -  -  - E5  .',
            '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - D5  .  .'],
    box:   ['-  -  - C6  .  .', 'A5 .  .  .  .  .', '-  -  - G5  . A5', 'C6 .  .  .  .  .',
            '-  -  - E6  .  .', 'D6 .  . C6  .  .', 'Bb5 . . A5  .  .', 'G5 .  .  .  .  .'] },
  { name: 'C', loud: [0.76, 0.76], pad: [1, 1],
    chords: 'Bbmaj7 Am7 Gm7 F/A Bbmaj7 Am7 Ebmaj7 C9sus',
    hands:  'open rest open rest open wave open rest',
    piano: ['D5 .  .  .  .  .', '-  -  - C5  .  .', 'Bb4 . .  .  .  .', '-  -  - A4  . C5',
            'F5 .  .  .  .  .', 'E5 .  . C5  .  .', 'D5 .  .  .  .  .', '-  -  - C5  .  .'] },
  { name: "C'", loud: [0.80, 1.00], pad: [0.9, 1],
    chords: 'Dm7 Am7/C Bbmaj7 F/A Gm7 F/A Bbmaj7 C9sus',
    hands:  'wave wave sway sway sway rock rock lean',
    piano: ['-  -  - F5  .  .', 'E5 .  .  .  .  .', '-  -  - D5  .  .', 'C5 .  .  .  .  .',
            'Bb4 . . D5  .  .', 'C5 .  . F5  .  .', 'D5 .  . A5  .  .', 'G5 .  .  .  .  .'] },
  { name: "B'", loud: [1.00, 0.92], pad: [0.95, 0.8],
    chords: 'Bbmaj7 C/Bb Am7 Dm7 Gm7 C9sus|C7 Fadd9 Bbm6/F',
    hands:  'rock rock rock sway rock sway sway rest',
    piano: ['D5 . F5 A5  .  .', 'G5 .  .  . E5  .', 'G5 .  . E5  .  .', 'F5 .  .  .  .  .',
            'D5 .  . F5  . G5', 'F5 .  . E5  .  .', 'F5 .  .  .  .  .', '-  -  - Db5 .  .'],
    box:   ['-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - A5  . C6',
            '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - A5  . C6', '-  -  -  -  -  -'] },
  { name: 'A, everybody', loud: [0.94, 0.88], pad: [0.85, 0.7],
    chords: 'Fmaj7 Bbmaj7 F/A Bbmaj7 Am7 Dm7 Gm7 C9sus',
    hands:  'sway sway sway rock sway sway sway open',
    piano: ['-  -  - C5  .  .', 'A4 .  .  .  .  .', '-  -  - G4  . A4', 'C5 .  .  .  .  .',
            '-  -  - E5  .  .', 'D5 .  . C5  .  .', 'Bb4 . . A4  .  .', 'G4 .  .  .  .  .'],
    box:   ['-  -  -  -  -  -', '-  -  - D6  . C6', '-  -  -  -  -  -', '-  -  - F5  . A5',
            '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - C6  . D6'] },
  { name: 'end', loud: [0.86, 0.72], pad: [0.7, 0.3],
    chords: 'Fadd9 Bbmaj7/F Fadd9 Bbmaj7/F F/A Gm7 C9sus C9sus',
    hands:  'wave wave wave wave open wave open rest',
    piano: ['A4 .  .  .  .  .', '-  -  - D5  .  .', 'C5 .  .  .  .  .', '-  -  -  -  -  -',
            '-  -  - A4  . C5', 'Bb4 . .  .  .  .', 'G4 .  .  .  .  .', '-  -  -  -  -  -'],
    box:   ['-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - A5  . C6',
            '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  -  -  -  -', '-  -  - G5  .  .'] },
];

// The score as a list of bars, each with its chords (one, or two halves) and
// the notes of every part: { at, len } in eighths from the bar line.
function readScore() {
  const bars = [], words = s => s.trim().split(/\s+/);
  const line = (text, where) => {
    const w = words(text), notes = [];
    if (w.length !== 6) throw new Error(`${where}: six eighths, not ${w.length}`);
    w.forEach((x, i) => {
      if (x === '.') { if (!notes.length || notes[notes.length - 1].at + notes[notes.length - 1].len !== i) throw new Error(`${where}: nothing to hold`); notes[notes.length - 1].len++; }
      else if (x !== '-') notes.push({ at: i, len: 1, note: midi(x), name: x });
    });
    return notes;
  };
  for (const p of PHRASES) {
    const chords = words(p.chords), hands = words(p.hands);
    if ([chords, hands, p.piano, p.box || p.piano].some(l => l.length !== 8)) throw new Error(`${p.name}: a phrase is eight bars`);
    for (let i = 0; i < 8; i++) {
      const where = `${p.name}, bar ${bars.length + 1}`, k = i / 7, mix = r => r[0] + (r[1] - r[0]) * k;
      const parts = chords[i].split('|').map((name, h, all) => {
        const c = CHORDS[name]; if (!c) throw new Error(`${where}: no chord ${name}`);
        return { name, at: h * 3, len: 6 / all.length, bass: midi(c[0]), hand: words(c[1]).map(midi), pad: words(c[2]).map(midi), tones: words(c[3]) };
      });
      const left = [];
      for (const c of parts) words(HANDS[hands[i]]).forEach((x, s) => {
        if (s < c.at || s >= c.at + c.len) return;
        if (x !== '-') left.push({ at: s, note: x === '0' ? c.bass : c.hand[x - 1], role: x === '0' ? 'bass' : 'hand' });
        else if (s === c.at && c.at) left.push({ at: s, note: c.bass, role: 'bass' });     // a new chord in mid-bar says its bass
      });
      bars.push({ phrase: p.name, first: i === 0, last: i === 7, loud: mix(p.loud), padLoud: mix(p.pad), chords: parts, left, piano: line(p.piano[i], where), box: p.box ? line(p.box[i], where) : [] });
    }
  }
  return bars;
}

// What could sound wrong is found here, not by ear: a melody note foreign to
// its chord, and any two notes of a chord a semitone or a minor ninth apart —
// the intervals that grate. (The major seventh, a semitone short of the
// octave, is the sweet one these chords are built on.)
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);
function checkHarmony(bars) {
  const wrong = [], passing = [];
  bars.forEach((bar, b) => {
    for (const c of bar.chords) {
      const under = [c.bass, ...c.hand, ...c.pad];
      const say = (list, text) => list.push(`bar ${b + 1} (${c.name}): ${text}`);
      const grates = (hi, lo) => { const d = hi - lo; return d === 1 || d === 13 || d === 25; };
      for (const x of under) for (const y of under) if (grates(x, y)) say(wrong, `${nameOf(x)} over ${nameOf(y)} in the chord itself`);
      for (const [part, notes] of [['piano', bar.piano], ['music box', bar.box]]) for (const n of notes) {
        if (n.at < c.at || n.at >= c.at + c.len) continue;
        const own = c.tones.includes(nameOf(n.note).replace(/\d/, '')), rub = under.find(u => grates(n.note, u) || grates(u, n.note));
        // One eighth on the way to the next note may be anything of the key.
        if (!own || rub != null) say(n.len === 1 && n.at === 5 ? passing : wrong, `${part} ${n.name}${own ? '' : ' is not one of its tones'}${rub != null ? ' rubs against ' + nameOf(rub) : ''}`);
      }
    }
    for (const p of bar.piano) for (const q of bar.box) if (Math.abs(p.note - q.note) % 12 === 1 || Math.abs(p.note - q.note) % 12 === 11) {
      if (q.at < p.at + p.len && p.at < q.at + q.len) wrong.push(`bar ${b + 1}: piano ${p.name} against music box ${q.name}`);
    }
  });
  // Voices that leap: more than an octave between two melody notes.
  let last = null;
  for (const [b, bar] of bars.entries()) for (const n of bar.piano) { if (last != null && Math.abs(n.note - last) > 9) wrong.push(`bar ${b + 1}: the melody jumps ${Math.abs(n.note - last)} semitones to ${n.name}`); last = n.note; }
  return { wrong, passing };
}

// Bar lines in seconds. Nobody plays like a clock: every phrase leans forward
// a little in its middle and takes its time over the last bar. The total stays
// exactly BARS × BAR.
function barLines(bars) {
  const weight = bars.map((b, i) => { const k = i % 8; return [1.012, 0.996, 0.988, 0.984, 0.982, 0.990, 1.006, 1.062][k]; });
  const sum = weight.reduce((a, b) => a + b, 0), at = [0];
  for (const w of weight) at.push(at[at.length - 1] + w / sum * bars.length * BAR);
  return at;
}

// ====================================================== the instruments ====
// A bus is a ring of samples: { L, R, n }. Everything is written into it with
// wrap-around.

const ring = seconds => { const n = Math.round(seconds * RATE); return { L: new Float32Array(n), R: new Float32Array(n), n }; };

// One partial of a struck string or bar: a sine that swells in `rise` samples
// and dies away in two stages, fast and then slowly, and is stopped by the
// damper after `hold` samples. `phase` is where in its swing it starts, `turn`
// how much further on the right ear hears it.
function ringing(bus, at, f, amp, { rise, fast, slow, share, hold, damp, left, right, phase = 0, turn = 0 }) {
  const { L, R, n } = bus, w = TAU * f / RATE, c = Math.cos(w), s = Math.sin(w), rc = Math.cos(turn), rs = Math.sin(turn);
  const d1 = Math.exp(-1 / (fast * RATE)), d2 = Math.exp(-1 / (slow * RATE)), dd = Math.exp(-1 / (damp * RATE));
  let e1 = amp * (1 - share), e2 = amp * share, g = 1, x = Math.cos(phase), y = Math.sin(phase), p = ((at % n) + n) % n;
  for (let i = 0; ; i++) {
    let e = (e1 + e2) * g;
    if (i < rise) e *= 0.5 - 0.5 * Math.cos(Math.PI * i / rise);
    else if ((i & 255) === 0 && e < 2e-6) break;
    if (i > hold) g *= dd;
    L[p] += e * left * y; R[p] += e * right * (y * rc + x * rs);
    e1 *= d1; e2 *= d2;
    const nx = x * c - y * s; y = x * s + y * c; x = nx;
    if (++p === n) p = 0;
  }
}
const panned = pan => { const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4; return { left: Math.cos(a) * Math.SQRT2, right: Math.sin(a) * Math.SQRT2 }; };

// A piano with a strip of felt between hammers and strings: the hammer is so
// soft that little above 2 kHz is ever struck, and one hears it land.
function feltPiano(bus, t, note, force, hold, rnd) {
  const at = Math.round(t * RATE), f0 = hz(note), stiff = 2.4e-4 * Math.pow(2, (note - 60) / 14), place = panned((note - 64) * 0.011);
  const top = 620 + 1500 * force, long = 1.7 * Math.pow(261.6 / f0, 0.5);
  for (let k = 1; k <= 24; k++) {
    const f = k * f0 * Math.sqrt(1 + stiff * k * k); if (f > 7500) break;
    const strike = Math.abs(Math.sin(Math.PI * k * 0.117)) / k / 0.36;       // struck about an eighth of the way along
    const felt = Math.pow(1 + (f / top) * (f / top), -1.15);
    const board = f * f / (f * f + 75 * 75);                                 // the soundboard hardly moves below this
    const amp = 0.2 * Math.pow(force, 1.25) * strike * felt * board; if (amp < 4e-6) break;
    // All in step the partials would add up to a row of spikes, a buzz: each
    // starts somewhere else in its swing, as behind a real soundboard.
    const slow = long / (1 + 0.22 * (k - 1)), apart = (1.1 + rnd()) * 1.3e-4, phase = rnd() * TAU, turn = (rnd() - 0.5) * Math.min(1.6, 0.35 + k * 0.16);
    for (const [ratio, part] of [[1 - apart, 0.56], [1 + apart, 0.44]]) {    // two strings, never quite alike
      ringing(bus, at, f * ratio, amp * part, { rise: Math.round(RATE * (0.006 + 0.63 / f0)), fast: slow * 0.38, slow, share: 0.42, hold: Math.round(hold * RATE), damp: note < 48 ? 0.17 : 0.11, phase, turn, ...place });
    }
  }
  // The felt landing on the string, and the key on its bed.
  const { L, R, n } = bus, len = Math.round(0.09 * RATE); let a = 0, b = 0, low = 0, p = at % n;
  for (let i = 0; i < len; i++) {
    const u = i / RATE, w = gauss(rnd); a += (w - a) * 0.11; b += (a - b) * 0.11; low += (b - low) * 0.018;
    const v = (b - low) * 0.05 * Math.pow(force, 0.8) * (u / 0.004) * Math.exp(1 - u / 0.004 * 0.42) * 0.55 + Math.sin(TAU * 118 * u) * 0.0055 * force * Math.exp(-u / 0.022) * smooth(u / 0.004);
    L[p] += v * place.left; R[p] += v * place.right; if (++p === n) p = 0;
  }
}

// Small steel teeth: a clear tone, two faint overtones that are gone at once.
function musicBox(bus, t, note, force, rnd) {
  const at = Math.round(t * RATE), f0 = hz(note), place = panned(0.28 + (rnd() - 0.5) * 0.16);
  for (const [ratio, level, slow] of [[1, 1, 1.05], [2.001, 0.13, 0.5], [3.01, 0.05, 0.3], [5.42, 0.05, 0.09]]) {
    const f = f0 * ratio; if (f > 9000) continue;
    ringing(bus, at, f, 0.075 * force * level, { rise: Math.round(RATE * 0.0022), fast: slow * 0.35, slow, share: 0.4, hold: 1e9, damp: 1, phase: rnd() * TAU, turn: (rnd() - 0.5) * 0.7, ...place });
  }
}

// Strings heard from the next room: every note three times a few cents apart
// and differently for each ear, swelling and leaving over seconds.
function pad(bus, from, to, notes, level, rnd) {
  if (level < 0.01) return;
  const { L, R, n } = bus, SWELL = 1.7, LEAVE = 2.3, start = Math.round((from - SWELL * 0.55) * RATE), len = Math.round((to - from + SWELL * 0.55 + LEAVE) * RATE);
  const env = new Float64Array(len), up = SWELL * RATE, down = len - LEAVE * RATE;
  for (let i = 0; i < len; i++) env[i] = Math.sin(Math.PI / 2 * smooth(i / up)) * (i > down ? Math.cos(Math.PI / 2 * smooth((i - down) / (LEAVE * RATE))) : 1);
  for (const note of notes) for (const [out, side] of [[L, -1], [R, 1]]) for (const cents of [-5.5, 0.6 * side, 4.8 + side]) {
    const f0 = hz(note) * Math.pow(2, (cents + (rnd() - 0.5) * 1.6) / 1200);
    for (let k = 1; k <= 6; k++) {
      const f = f0 * k, amp = 0.0088 * level / Math.pow(k, 1.7) / (1 + (f / 950) * (f / 950)); if (amp < 1e-5) break;
      const w = TAU * f / RATE, c = Math.cos(w), s = Math.sin(w), a = rnd() * TAU; let x = Math.cos(a), y = Math.sin(a), p = ((start % n) + n) % n;
      for (let i = 0; i < len; i++) { out[p] += amp * env[i] * y; const nx = x * c - y * s; y = x * s + y * c; x = nx; if (++p === n) p = 0; }
    }
  }
}

// ============================================================= the room ====

class FFT {
  constructor(size) {
    this.size = size; this.cos = new Float64Array(size / 2); this.sin = new Float64Array(size / 2); this.rev = new Uint32Array(size);
    for (let i = 0; i < size / 2; i++) { this.cos[i] = Math.cos(TAU * i / size); this.sin[i] = Math.sin(TAU * i / size); }
    const bits = Math.log2(size); for (let i = 0; i < size; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); this.rev[i] = r >>> 0; }
  }
  // In place; `back` for the inverse, which is scaled by 1 / size.
  run(re, im, back = false) {
    const { size, cos, sin, rev } = this;
    for (let i = 0; i < size; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let half = 1; half < size; half *= 2) {
      const step = size / (half * 2);
      for (let i = 0; i < size; i += half * 2) for (let j = 0, k = 0; j < half; j++, k += step) {
        const c = cos[k], s = back ? sin[k] : -sin[k], a = i + j, b = a + half;
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
    if (back) for (let i = 0; i < size; i++) { re[i] /= size; im[i] /= size; }
  }
}

// The echo of a bright stone room with an open window, as two answers (left
// and right ear) to one clap: noise that dies away, the high tones first.
function roomEcho(seconds, rnd) {
  const len = Math.round(seconds * RATE), out = [new Float64Array(len), new Float64Array(len)];
  // up to this frequency: how long until 60 dB down, how strong
  const bands = [[130, 1.3, 0.2], [260, 2.1, 0.75], [520, 2.4, 1], [1050, 2.3, 0.95], [2100, 1.9, 0.72], [4200, 1.3, 0.4], [9000, 0.7, 0.14]];
  for (const h of out) {
    const low = new Float64Array(bands.length * 2), k = bands.map(b => 1 - Math.exp(-TAU * b[0] / RATE));
    for (let i = 0; i < len; i++) {
      const t = i / RATE, w = gauss(rnd); let below = 0, v = 0;
      for (let b = 0; b < bands.length; b++) {
        low[b * 2] += (w - low[b * 2]) * k[b]; low[b * 2 + 1] += (low[b * 2] - low[b * 2 + 1]) * k[b];
        v += (low[b * 2 + 1] - below) * bands[b][2] * Math.exp(-6.9 * t / bands[b][1]); below = low[b * 2 + 1];
      }
      h[i] = t < 0.021 ? 0 : v * smooth((t - 0.021) / 0.05) * smooth((seconds - t) / 0.4);
    }
    // The first few walls, before it all runs together.
    for (let e = 0; e < 9; e++) { const at = Math.round((0.013 + 0.0078 * e + rnd() * 0.005) * RATE); for (let j = 0; j < 40; j++) h[at + j] += (rnd() < 0.5 ? -1 : 1) * 0.02 * Math.exp(-e * 0.28) * Math.exp(-j / 9) * (j % 2 ? 0.5 : 1); }
  }
  let e = 0; for (const h of out) for (const v of h) e += v * v / 2;
  for (const h of out) for (let i = 0; i < len; i++) h[i] /= Math.sqrt(e);
  return out;
}
// bus → the same bus heard through the room. The ring stays a ring.
function reverb(bus, echo) {
  const len = echo[0].length, size = 2 ** Math.ceil(Math.log2(len * 2.5)), block = size - len, fft = new FFT(size), wet = ring(bus.n / RATE);
  const hr = new Float64Array(size), hi = new Float64Array(size); hr.set(echo[0]); hi.set(echo[1]); fft.run(hr, hi);
  for (let from = 0; from < bus.n; from += block) {
    const re = new Float64Array(size), im = new Float64Array(size), many = Math.min(block, bus.n - from);
    for (let i = 0; i < many; i++) re[i] = (bus.L[from + i] + bus.R[from + i]) / 2;
    fft.run(re, im);
    for (let i = 0; i < size; i++) { const a = re[i], b = im[i]; re[i] = a * hr[i] - b * hi[i]; im[i] = a * hi[i] + b * hr[i]; }
    fft.run(re, im, true);
    for (let i = 0; i < many + len; i++) { const p = (from + i) % bus.n; wet.L[p] += re[i]; wet.R[p] += im[i]; }
  }
  return wet;
}

// =========================================================== the playing ====

function playSong(bars) {
  const total = bars.length * BAR, lines = barLines(bars), rnd = rng(20261224);
  const piano = ring(total), box = ring(total), strings = ring(total);
  bars.forEach((bar, b) => {
    const from = lines[b], len = lines[b + 1] - from, eighth = s => from + len * (s + (s > 3 ? 0.03 : 0)) / 6;
    const off = () => clamp(gauss(rnd) * 0.007, -0.016, 0.016), touch = () => 1 + clamp(gauss(rnd) * 0.05, -0.1, 0.1);
    // The pedal: everything rings on until just after the next chord has been
    // struck, then is damped, so two harmonies never lie on top of each other.
    const chordAt = s => bar.chords.find(c => s >= c.at && s < c.at + c.len), pedal = s => { const c = chordAt(s); return eighth(c.at + c.len) + 0.09; };
    for (const n of bar.left) {
      const t = eighth(n.at) + off(), force = (n.role === 'bass' ? 0.47 : n.at === 3 ? 0.31 : 0.27) * bar.loud * touch();
      feltPiano(piano, t, n.note, force, pedal(n.at) - t, rnd);
    }
    for (const n of bar.piano) {
      // The tune sits a breath behind the left hand, and swells to its long notes.
      const t = eighth(n.at) + 0.012 + off(), force = (n.len >= 5 ? 0.66 : n.len === 1 ? 0.52 : 0.62) * bar.loud * touch();
      feltPiano(piano, t, n.note, force, pedal(n.at) - t, rnd);
    }
    for (const n of bar.box) musicBox(box, eighth(n.at) + off(), n.note, bar.loud * touch(), rnd);
    for (const c of bar.chords) pad(strings, eighth(c.at), eighth(c.at + c.len), c.pad, bar.padLoud, rnd);
  });
  // How much of each is heard straight, and how much is sent into the room.
  const send = ring(total), mix = ring(total), DRY = [1, 1, 0.75], WET = [0.125, 0.27, 0.24];
  [piano, box, strings].forEach((b, k) => { for (const ear of ['L', 'R']) for (let i = 0; i < b.n; i++) { mix[ear][i] += b[ear][i] * DRY[k]; send[ear][i] += b[ear][i] * WET[k]; } });
  const wet = reverb(send, roomEcho(3.2, rng(7)));
  for (let i = 0; i < mix.n; i++) { mix.L[i] += wet.L[i]; mix.R[i] += wet.R[i]; }
  return { mix, parts: { piano, box, strings, wet } };
}

// ============================================================== the sea ====
// Small waves on a sandy beach, heard through the open window. Noise alone
// hisses; what makes it water is that a wave is several things one after the
// other — it swells darkly, falls over along the shore (not everywhere at
// once), runs up the sand as bright foam and drags back — and that the foam
// is thousands of single bubbles.

const SEA = 67.5;             // seconds; together with the music's 180 the same moment comes back after nine minutes
// When each wave falls over, how big it is, which way it runs along the shore.
const WAVES = [[4.6, 0.86, 1], [13.4, 0.62, -1], [23.2, 1.0, -1], [31.1, 0.55, 1], [41.6, 0.92, 1], [50.7, 0.7, -1], [60.3, 0.8, 1]];
const SHORE = [-0.85, -0.42, 0, 0.42, 0.85];       // five stretches of it, left to right

function playSea() {
  const rnd = rng(1959), bus = ring(SEA), size = 2048, hop = 480, fft = new FFT(size), frames = bus.n / hop, bins = Math.floor(9500 / RATE * size);
  const ears = SHORE.map(p => { const a = (p + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; });
  // Slow wandering of the loudness, one curve per stretch: a sum of sines that
  // fit the ring a whole number of times.
  const wander = SHORE.map(() => Array.from({ length: 14 }, (_, i) => [1 + Math.floor(Math.pow(i / 13, 2) * 260), rnd() * TAU, 1 / Math.sqrt(1 + i * 0.6)]));
  const drift = (z, t) => { let v = 0; for (const [k, p, a] of wander[z]) v += a * Math.sin(TAU * k * t / SEA + p); return clamp(v / 2.6, -1, 1); };
  const parts = [];             // every stretch of every wave: when it breaks there
  for (const [t, big, way] of WAVES) {
    SHORE.forEach((_, z) => parts.push({ z, t: t + way * (z - 2) * 0.34 + (rnd() - 0.5) * 0.3, big: big * (0.82 + rnd() * 0.36), dark: 0.9 + rnd() * 0.25 }));
    const z = Math.floor(rnd() * 5); parts.push({ z, t: t + 1.5 + rnd() * 0.9, big: big * 0.42, dark: 1.2 });     // a second, smaller fold
  }
  const since = (t, at) => { let u = t - at; u -= Math.round(u / SEA) * SEA; return u; };            // round the ring
  // Loudness of the four stages, u seconds after the wave breaks here.
  const swell = u => (u < 0 ? Math.pow(smooth((u + 3.6) / 3.6), 1.7) : Math.exp(-u / 1.5));
  const fall = u => smooth((u + 0.55) / 0.95) * (u < 0.4 ? 1 : Math.exp(-(u - 0.4) / 0.95));
  const foam = u => smooth((u - 0.05) / 1.25) * (u < 1.3 ? 1 : Math.exp(-(u - 1.3) / 1.55));
  const drag = u => Math.exp(-Math.pow((u - 4.3) / 1.45, 2));
  // Loudness over frequency: a hump `wide` octaves across round `mid` Hz.
  const LOG = Float64Array.from({ length: bins + 1 }, (_, k) => Math.log2(Math.max(1, k) * RATE / size));
  // Far away and through a window: the top is worn off.
  const FAR = Float64Array.from({ length: bins + 1 }, (_, k) => { const f = k * RATE / size; return (f * f / (f * f + 60 * 60)) * Math.pow(1 + (f / 3000) * (f / 3000), -0.55) * smooth((9500 - f) / 3000); });

  const re = new Float64Array(size), im = new Float64Array(size), mag = SHORE.map(() => new Float64Array(bins + 1));
  const win = Float64Array.from({ length: size }, (_, i) => (0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / size)) / Math.sqrt(1.5));
  for (let fr = 0; fr < frames; fr++) {
    const t = fr * hop / RATE;
    for (let z = 0; z < 5; z++) {
      const m = mag[z], d = drift(z, t); m.fill(0);
      const hump = (amp, mid, wide) => { if (amp < 1e-4) return; const c = Math.log2(mid); for (let k = 1; k <= bins; k++) { const x = (LOG[k] - c) / wide; m[k] += amp * amp * Math.exp(-x * x) * 1000 / Math.max(120, k * RATE / size); } };
      hump(0.105 * (1 + 0.35 * d), 210, 1.7);                                                  // the open sea, always there
      for (const w of parts) {
        if (w.z !== z) continue; const u = since(t, w.t); if (u < -3.6 || u > 9) continue;
        const f = 1 / w.dark, late = clamp(u / 5, 0, 1), b = w.big;
        hump(0.30 * b * swell(u), 190 + 170 * smooth((u + 3.6) / 3.6), 1.25);
        hump(0.44 * b * b * fall(u), (640 - 230 * late) * f, 1.35);
        hump(0.30 * b * foam(u) * (1 + 0.3 * d), (2350 - 1050 * late) * f, 1.15);
        hump(0.085 * b * drag(u) * (1 + 0.4 * d), (2900 - 700 * late) * f, 0.9);
      }
    }
    re.fill(0); im.fill(0);
    for (let k = 1; k <= bins; k++) {
      let lr = 0, li = 0, rr = 0, ri = 0;
      for (let z = 0; z < 5; z++) { const a = Math.sqrt(mag[z][k]) * FAR[k], x = gauss(rnd) * a, y = gauss(rnd) * a; lr += x * ears[z][0]; li += y * ears[z][0]; rr += x * ears[z][1]; ri += y * ears[z][1]; }
      re[k] = lr - ri; im[k] = li + rr; re[size - k] = lr + ri; im[size - k] = rr - li;        // left as the real part, right as the imaginary one
    }
    fft.run(re, im, true);
    for (let i = 0, p = fr * hop % bus.n; i < size; i++) { bus.L[p] += re[i] * win[i] * 6; bus.R[p] += im[i] * win[i] * 6; if (++p === bus.n) p = 0; }
  }
  // Bubbles: each a tiny bell that rises a little as it goes. None may stand
  // out from the others, or it ticks like a tap.
  for (const w of parts) {
    for (let u = -0.2; u < 7.5; u += 0.004) {
      const much = foam(u) + 0.5 * drag(u); if (rnd() > much * w.big * 0.42) continue;
      const f = Math.exp(Math.log(520) + rnd() * Math.log(3600 / 520)), last = 9 / f, len = Math.round(last * 5 * RATE), a = 0.011 * w.big * Math.sqrt(much) * Math.exp(clamp(gauss(rnd) * 0.6, -1.5, 0.8)) * Math.pow(900 / Math.max(900, f), 0.7);
      const pan = clamp(SHORE[w.z] + (rnd() - 0.5) * 0.5, -1, 1), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
      let p = Math.round((w.t + u + rnd() * 0.004) * RATE) % bus.n; p = (p + bus.n) % bus.n; let ph = rnd() < 0.5 ? 0 : Math.PI;
      for (let i = 0; i < len; i++) { const s = i / RATE; ph += TAU * f * (1 + 0.12 * s / last) / RATE; const v = a * Math.exp(-s / last) * Math.sin(ph) * Math.min(1, i / 12); bus.L[p] += v * gl; bus.R[p] += v * gr; if (++p === bus.n) p = 0; }
    }
  }
  const wet = reverb(bus, roomEcho(2.4, rng(11)));
  for (let i = 0; i < bus.n; i++) { bus.L[i] = bus.L[i] * 0.9 + wet.L[i] * 0.28; bus.R[i] = bus.R[i] * 0.9 + wet.R[i] * 0.28; }
  return bus;
}

// ========================================================== the recording ====

function measure(bus) {
  let peak = 0, sum = 0, dcL = 0, dcR = 0;
  for (let i = 0; i < bus.n; i++) { const l = bus.L[i], r = bus.R[i]; peak = Math.max(peak, Math.abs(l), Math.abs(r)); sum += l * l + r * r; dcL += l; dcR += r; }
  return { peak, rms: Math.sqrt(sum / bus.n / 2), dc: Math.max(Math.abs(dcL), Math.abs(dcR)) / bus.n };
}
const dB = v => 20 * Math.log10(Math.max(v, 1e-9));
// Brings a loop to `rms` and leans on whatever then stands above `peak`: the
// first instant of a loud note. The loudness gives way 40 ms before it and
// comes back as slowly, for both ears alike, so nothing is bent.
function master(bus, to) {
  const { L, R, n } = bus, g = Math.pow(10, to.rms / 20) / measure(bus).rms, top = Math.pow(10, to.peak / 20), W = Math.round(0.04 * RATE);
  for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  const need = i => { const p = (i + n) % n, v = Math.max(Math.abs(L[p]), Math.abs(R[p])); return v > top ? top / v : 1; };
  // The least gain within W either way (a queue of falling candidates) …
  const least = new Float32Array(n), at = new Int32Array(n + 4 * W), val = new Float32Array(n + 4 * W); let head = 0, tail = 0;
  for (let i = -W; i < n + W; i++) {
    const v = need(i); while (tail > head && val[tail - 1] >= v) tail--;
    at[tail] = i; val[tail++] = v; while (at[head] < i - 2 * W) head++;
    if (i >= W) least[i - W] = val[head];
  }
  // … and its average over the same span, which is never more than is needed.
  const gain = new Float32Array(n); let sum = 0, most = 1, busy = 0;
  for (let i = -W; i <= W; i++) sum += least[(i + n) % n];
  for (let i = 0; i < n; i++) { gain[i] = Math.min(1, sum / (2 * W + 1)); sum += least[(i + W + 1) % n] - least[(i - W + n) % n]; most = Math.min(most, gain[i]); if (gain[i] < 0.89) busy++; }
  for (let i = 0; i < n; i++) { L[i] *= gain[i]; R[i] *= gain[i]; }
  console.log(`  peaks held back by up to ${(-dB(most)).toFixed(1)} dB, more than 1 dB during ${(busy / n * 100).toFixed(1)} % of the time`);
  return g;
}
// `edge`: fade in and out over so many samples. The encoder rings where a file
// starts out of nothing; those ends are never played.
function samples(bus, from, many, edge = 0) {
  const out = new Float32Array(many * 2);
  for (let i = 0; i < many; i++) { const p = (((from + i) % bus.n) + bus.n) % bus.n, g = edge ? smooth(Math.min(i, many - 1 - i) / edge) : 1; out[i * 2] = bus.L[p] * g; out[i * 2 + 1] = bus.R[p] * g; }
  return Buffer.from(out.buffer);
}
function ffmpeg(input, args) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', ...args], { input, maxBuffer: 1 << 28 });
  if (r.error || r.status) throw new Error('ffmpeg: ' + (r.error ? r.error.message : r.stderr));
}
function record(bus, name, how) {
  const pieces = Math.round(bus.n / RATE / PIECE); if (pieces * PIECE * RATE !== bus.n) throw new Error(`${name}: not a whole number of pieces`);
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (new RegExp(`^${name}-part\\d+\\.m4a$`).test(f)) fs.unlinkSync(path.join(OUT, f));
  let bytes = 0;
  for (let i = 0; i < pieces; i++) {
    const file = path.join(OUT, `${name}-part${String(i + 1).padStart(2, '0')}.m4a`);
    ffmpeg(samples(bus, Math.round((i * PIECE - LEAD) * RATE), Math.round((LEAD + PIECE + TAIL) * RATE), Math.round(0.05 * RATE)),
      ['-c:a', 'aac', ...how, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movflags', '+faststart', file]);
    bytes += fs.statSync(file).size;
  }
  return { pieces, bytes };
}

// AAC-LC in .m4a is what every iPhone, Android phone and PC browser decodes.
// The two kinds of sound want different things of the encoder (measured, ffmpeg
// 9): "fast" leaves 10 dB less noise under the piano than the default at the
// same size, but tears holes into the noise of the sea; and at 48 kbit/s the
// default drops everything above 7.7 kHz unless told otherwise.
const HOW = { music: ['-b:a', '96k', '-aac_coder', 'fast'], waves: ['-b:a', '48k', '-cutoff', '9000'] };

function main() {
  const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null, wav = args.includes('--wav') ? args[args.indexOf('--wav') + 1] : null;
  const bars = readScore(), { wrong, passing } = checkHarmony(bars);
  for (const p of passing) console.log('passing note, ' + p);
  if (wrong.length) { console.error('the score has wrong notes:\n  ' + wrong.join('\n  ')); process.exit(1); }
  console.log(`score: ${bars.length} bars, ${bars.length * BAR} s, ${bars.reduce((n, b) => n + b.piano.length + b.box.length, 0)} melody notes, harmony ok`);
  if (args.includes('--notes')) {
    bars.forEach((b, i) => console.log(`${String(i + 1).padStart(3)} ${b.chords.map(c => c.name).join('|').padEnd(10)} ${b.piano.map(n => `${n.at + 1}:${n.name}(${n.len})`).join(' ').padEnd(26)} ${b.box.map(n => `${n.at + 1}:${n.name}(${n.len})`).join(' ')}`));
    return;
  }
  const say = (name, bus, r) => { const m = measure(bus); console.log(`${name}: ${bus.n / RATE} s, peak ${dB(m.peak).toFixed(1)} dBFS, rms ${dB(m.rms).toFixed(1)} dBFS, dc ${m.dc.toExponential(1)}${r ? `, ${r.pieces} files, ${(r.bytes / 1024).toFixed(0)} KB` : ''}`); };
  const keep = (name, bus) => { if (wav) { fs.mkdirSync(wav, { recursive: true }); ffmpeg(samples(bus, 0, bus.n), ['-c:a', 'pcm_f32le', path.join(wav, name + '.wav')]); } };
  if (only !== 'waves') {
    const { mix, parts } = playSong(bars), g = master(mix, { rms: -18.5, peak: -2 });
    keep('music', mix); if (wav) for (const k of Object.keys(parts)) { for (let i = 0; i < parts[k].n; i++) { parts[k].L[i] *= g; parts[k].R[i] *= g; } keep('part-' + k, parts[k]); }
    say('music', mix, record(mix, 'music', HOW.music));
  }
  if (only !== 'music') { const sea = playSea(); master(sea, { rms: -23, peak: -6 }); keep('waves', sea); say('waves', sea, record(sea, 'waves', HOW.waves)); }
}
if (require.main === module) main();
module.exports = { readScore, checkHarmony, barLines, PHRASES, CHORDS };
