// Hall.FEELINGS — what a visitor can say with one press, and who does what when
// they do (2026-12-25). Needs hall-core.js; no other dependencies.
//
// Visitors cannot type in the hall, and that is on purpose: what somebody says
// here is one of these, so nobody can be hurt by it, there is nothing to watch
// over, and everybody reads it in their own language. Three groups:
//   feel     how I feel right now
//   praise   something kind for whoever stands beside me (or for everybody, with nobody near)
//   me       what I am up to
//
// WHO DOES WHAT. Only the KEY is ever sent; every screen does the rest itself.
//   Hall.feel      js/hall-feel.js        the bubble over a doll's head; sending and hearing
//     const feel = Hall.feel.create({ stage, world, actors, sound, say, send })     send(act): net.act
//       feel.show(key, to)    I say it; to: id of whom it is for, or null → false when it is too soon after the last one
//       feel.heard(id, act)   act { type: 'feel', key, to } as it comes from Hall.net
//       feel.update()         every frame, after the camera · feel.leave()  another room
//   Hall.feelTray  js/hall-feel-tray.js   the button that is always there, and the tray it opens
//     const tray = Hall.feelTray.create({ stage, sound, onPick })     onPick(key) → false when it is too soon
//       tray.update({ on, near })   every frame; on: it may be used now; near: somebody is beside me
//       tray.isOpen · tray.open(group) · tray.close() → true if it was open
//   actors.feel(fromId, toId, key)   js/hall-actors.js   the body and what flies round it (null = me)
//
// key: sent and never changed once visitors have it · move: a gesture of
// js/hall-doll.js · puff: what rises round them: 'heart' 'star' 'note' 'spark'
// 'zz' or null · The words are tr(`feel_${key}`), the sticker is .hi-f-<key>.
"use strict";
(function (H) {
  const list = (group, ...rows) => rows.map(([key, move, puff]) => Object.freeze({ key, group, move, puff }));
  H.FEELINGS = Object.freeze([
    ...list('feel',
      ['joy', 'cheer', 'spark'], ['laugh', 'laugh', 'note'], ['excited', 'dance', 'star'], ['moved', 'moved', 'heart'],
      ['wow', 'gasp', 'spark'], ['shy', 'shy', 'heart'], ['thanks', 'thanks', 'heart'], ['love', 'heart', 'heart']),
    ...list('praise',
      ['cool', 'thumb', 'star'], ['cute', 'heart', 'heart'], ['suits', 'clap', 'spark'], ['best', 'thumb', 'star'],
      ['style', 'clap', 'star'], ['colors', 'clap', 'spark'], ['kind', 'heart', 'heart'], ['cheerup', 'cheer', 'star']),
    ...list('me',
      ['looking', 'look', null], ['lost', 'gaze', 'spark'], ['resting', 'stretch', null], ['working', 'type', null],
      ['hungry', 'tummy', null], ['sleepy', 'doze', 'zz'], ['offwork', 'cheer', 'spark'], ['first', 'wave', 'spark'], ['bye', 'wave', 'heart']),
  ]);
  // No longer in the tray (2026-12-28: one takes somebody by the hand now), but a page that has been open for a while may still say it.
  const GONE = list('me', ['together', 'beckon', 'note']);
  H.FEELING_GROUPS = Object.freeze(['feel', 'praise', 'me']);
  const byKey = new Map([...H.FEELINGS, ...GONE].map(f => [f.key, f]));
  H.feeling = key => byKey.get(key) || null;
  // Said to whoever stands beside me, whom I then turn to. The others are about me: I stay as I stand, before my picture.
  const TOLD = new Set(['first', 'bye']);
  H.feelingTold = key => { const f = byKey.get(key); return !!f && (f.group !== 'me' || TOLD.has(key)); };
  H.feelingsOn = s => !!s && s.hallFeelingsEnabled !== false;
})(window.Hall);
