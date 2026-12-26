// Hall.lanePeople — whether somebody is at home in the houses of the lane, the
// neighbours' ateliers in the first zone of the garden, or in those of the
// ateliers' village (js/hall-village.js; 2026-12-26): so that a
// house with people in it can look different from an empty one. Needs
// hall-core.js, hall-net.js. How it looks is the lane's own matter.
//
// NOBODY SAYS WHERE THEY ARE. net.inside looks through each door for a moment,
// unseen, and tells how many are in there, never who. Keep it so, on the screen
// as well: "there is somebody" or nothing at all. I am not counted, and neither
// is anybody I have blocked. What is not known (the atelier is shut to me, I am
// a guest, sharing is off, no line) is not in the map: the house then looks as
// it always does.
//
// EACH LOOK COSTS A MESSAGE A HOUSE, taken from my own share of what the hall may
// cost (js/hall-net.js). So it looks when I come near, and then every half
// minute, and not at all while I am elsewhere, while something covers the garden
// or while nobody looks at the tab.
//
// Hall.lanePeople.create({ net, ids, near, onChange }) -> people
//      net            Hall.net's (or js/hall-mock.js's)
//      ids()          the houses that stand there now: room ids, 'atelier-<owner>', mine among them. MOST at most
//      near()         I am in the first zone, the lane is not far, and nothing covers the garden. Asked only when it is time to look
//      each           for the village, where others are near me as I walk along (ids() gives only those): every house has a
//                     clock of its own. One I come up to is looked at within two seconds, one I have just been to not again
//      onChange(map)  Map<room id, number of people (0: nobody)>, each time it is another one. Always all of it
//   people.update()   every frame of the garden
//   people.of(id)     the number, or null while it is not known
//   people.leave()    out of the garden, or other houses stand there now: all of it is forgotten, and asked anew at the next
//                     update. Without onChange
"use strict";
(function (H) {
  const MOST = 6, EVERY = H.mock ? 6000 : 30000, OLD = 75000;       // ms between two looks (a mock is there to be watched), and how long a house is believed that does not answer any more
  H.lanePeople = { create };

  function create({ net, ids, near, onChange, each = false }) {
    const known = new Map(), asked = new Map();      // room id -> { n, at }; room id -> when I shall look at it again (each)
    let due = 0, turn = 0, busy = false, told = '';
    const map = () => new Map([...known].map(([id, k]) => [id, k.n]));
    function tell() {
      const now = JSON.stringify([...map()].sort()); if (now === told) return; told = now;
      try { onChange(map()); } catch (e) { console.error('hall lane people error:', e); }
    }
    async function look(t) {
      due = t + 2000; const it = turn, all = [...new Set(ids())].slice(0, MOST), want = each ? all.filter(id => !(asked.get(id) > t)) : all; if (!want.length) return;       // (no houses yet)
      busy = true; const next = t + EVERY * (0.9 + Math.random() * 0.2); if (each) for (const id of want) asked.set(id, next); else due = next;         // (not everybody at the same moment)
      let found = null; try { found = await net.inside(want); } catch (e) { /* not known, then */ }
      if (it !== turn) return; busy = false;
      const at = performance.now(); if (!each) for (const id of [...known.keys()]) if (!want.includes(id)) known.delete(id);
      if (found) for (const [id, n] of found) known.set(id, { n, at }); tell();
    }
    function update() {
      const t = performance.now(); let gone = false;
      for (const [id, k] of known) if (t - k.at > OLD) { known.delete(id); gone = true; }
      if (gone) tell();
      if (!busy && t >= due && net && net.inside && net.online && !document.hidden && near()) look(t);
    }
    function leave() { turn++; busy = false; due = 0; known.clear(); asked.clear(); told = ''; }
    return { update, leave, of: id => (known.has(id) ? known.get(id).n : null) };
  }
})(window.Hall);
