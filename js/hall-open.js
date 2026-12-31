// Hall.opening, Hall.later — getting the doors open soon (2026-12-31). Needs supabase-client.js, i18n, common.js,
// auth.js, hall-core.js, hall-catalog.js, hall-data.js, hall-garden-data.js. Used by js/hall.js, js/hall-world.js and js/hall-garden.js.
//
// WHAT WAITS. {en,ko}/hall.html names two kinds of scripts. The ordinary ones are all it takes to walk through the main
// room and the artists' rooms and look at pictures. Those marked
//     <script type="text/plain" data-late src="/js/…">
// — cats, people, the garden's plants, the village, the ateliers, workshop, shops, picnic, photos, … — are left alone by
// the browser until js/hall.js asks for them here: once the first room is open, or before that when somebody comes
// straight into the garden, the village or an atelier. They stand in the order in which they need one another, among the
// others, and tools/bump-asset-version.js gives them their ?v= like any script. A page without such marks works as well.
//   So a file of the first kind must not take anything of the second at the moment it is read (`const X = H.thing` at the
//   top): it asks for H.thing when it needs it, and does without while there is none. What everybody has to see in the
//   same place (Hall.world.plan of an indoor room) never depends on the second kind.
// Style sheets of the same sort are marked media="print" data-late, in their usual place among the others, and count as
// soon as they are here.
//
// Hall.later.due            js/hall.js has said that it will ask for them once the first room is open (an older one never does)
// Hall.later.pending        that is so, there are such scripts, and they have not run yet
// Hall.later.fetch()        has them brought here, quietly; nothing of them runs
// Hall.later.come()         → Promise, never rejects: they have run, one after another. One that cannot be had is
//                           asked for three times and then done without, as if this browser had never heard of it.
//
// WHAT IS ASKED FOR AT ONCE, while the other files are still on their way: three.js, the site options, the works (those two
// even before this file, by js/hall-ahead.js) and how things stand in the garden. None of it is asked for twice: whoever
// needs it later is given the same (Hall.loadThree, getSiteSettings, Hall.data.loadRooms, Hall.gardenData.load).
//
// THREE PICTURES TO LOOK AT MEANWHILE, below the words of the opening screen: works of the room that is about to open,
// by three artists, never one of somebody I have blocked. They are the very files the walls get (work.thumb), and so are
// those that follow them; the room takes them over:
// Hall.opening.picture(url) → Promise<HTMLImageElement> if that one has been asked for here, else null. Once each.
// Hall.opening.over()       the room takes care of its pictures itself now: no more are asked for here
"use strict";
(function (H) {
  const SHOWN = 3, AHEAD = 12, AT_ONCE = 6;        // pictures on the opening screen; asked for ahead, those included; at the same time
  const params = new URLSearchParams(location.search), wait = ms => new Promise(r => setTimeout(r, ms));

  // ---------- the second kind of scripts ----------
  const marked = () => [...document.querySelectorAll('script[data-late]')].map(s => s.getAttribute('src'));
  let fetched = null, come = null, here = false;
  const bring = (src, tries = 1) => new Promise(ok => {
    const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.fetchPriority = 'low'; l.href = src;
    l.onload = () => ok(); l.onerror = () => { l.remove(); if (tries < 3) setTimeout(() => bring(src, tries + 1).then(ok), 600 * tries); else ok(); };
    document.head.append(l);
  });
  const run = src => new Promise(ok => {
    const s = document.createElement('script'); s.async = false; s.onload = () => ok(); s.onerror = () => { console.error('hall file missing:', src); ok(); };
    s.src = src; document.head.append(s);
  });
  H.later = {
    due: false,
    get pending() { return H.later.due && !here && !!document.querySelector('script[data-late]'); },
    fetch() { return fetched || (fetched = Promise.all(marked().map(src => bring(src)))); },
    // (A browser that brings nothing ahead says nothing either: then they are simply run.)
    come() { return come || (come = Promise.race([H.later.fetch(), wait(15000)]).then(() => Promise.all(marked().map(run))).then(() => { here = true; })); },
  };

  // ---------- pictures ----------
  const early = new Map(); let line = [], going = 0, over = false;
  // (As js/hall-world.js asks for them, or the browser would fetch them a second time.)
  const load = url => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}).then(() => ok(i)) : ok(i)); i.onerror = () => no(new Error('image')); i.src = url; });
  function ask(url) { let p = early.get(url); if (!p) { p = load(url); p.catch(() => {}); early.set(url, p); } return p; }
  function next() { while (!over && going < AT_ONCE && line.length) { going++; ask(line.shift()).catch(() => {}).then(() => { going--; next(); }); } }
  H.opening = {
    picture(url) { const p = early.get(url) || null; early.delete(url); return p; },
    over() { over = true; line = []; },
  };

  // ---------- the opening screen ----------
  const stage = document.getElementById('hall'), screen = document.getElementById('hallLoading');
  // How large the frames may be: they stand in what is left free below the words, which stay where they are.
  function room() {
    const words = screen && screen.firstElementChild; if (!words) return 0;
    const free = screen.getBoundingClientRect().bottom - words.getBoundingClientRect().bottom; return Math.min(112, Math.floor((free - 92) / 1), Math.floor((Math.min(innerWidth, 520) - 72) / SHOWN));
  }
  function show(works) {
    const size = room(); if (size < 56 || stage.classList.contains('ready') || stage.classList.contains('failed')) return;
    const row = document.createElement('div'); row.className = 'hall-soon'; row.style.setProperty('--soon', size + 'px');
    for (const work of works) {
      const f = document.createElement('figure'), mount = document.createElement('span'), words = document.createElement('figcaption'); mount.className = 'hall-soon-frame';
      for (const [cls, text] of [['t', work.title], ['a', work.artistName]]) if (text) { const el = document.createElement('span'); el.className = cls; el.textContent = text; words.append(el); }
      f.append(mount, words); row.append(f);
      ask(work.thumb).then(img => { const i = img.cloneNode(); i.alt = work.title || ''; mount.append(i); f.classList.add('in'); }).catch(() => f.remove());
    }
    screen.append(row);
  }
  async function begin() {
    if (!stage || !window.WebGL2RenderingContext) return;
    H.loadThree().catch(() => {}); H.data.readAhead(); const settings = await getSiteSettings(); if (settings.hallEnabled === false) return;
    // Whom I have blocked is known as soon as it is known who I am.
    let known = false; await Promise.race([Promise.resolve(window.authReady).then(() => { known = true; }, () => {}), wait(4000)]); if (!known) return;
    // Is the garden open, and how much paint have I: the main room's gate and my doll wait for that (js/hall.js).
    if (!H.mock && H.gardenData && H.gardenData.readAhead) H.gardenData.readAhead();
    const { rooms, failed } = await H.data.loadRooms(settings); if (failed || over || stage.classList.contains('ready')) return;
    const at = params.get('artwork'), id = params.get('room'), holds = r => r.works.some(w => String(w.id) === at), open = rooms.find(r => r.id === id) || (at && rooms.find(holds)) || rooms[0]; if (!open || !open.works.length) return;
    // The letters for its walls: they come in slices, by character.
    if (H.fontReady) H.fontReady([...rooms.map(r => r.title + (r.artist ? r.artist.name : '')), ...open.works.map(w => w.title + w.artistName)].join(''));
    const works = open.works.filter(w => w.thumb), first = works.filter(w => String(w.id) === at), others = works.filter(w => !first.includes(w)); for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
    const chosen = first.slice(); for (const w of others) if (chosen.length < SHOWN && !chosen.some(k => k.artistId === w.artistId)) chosen.push(w); for (const w of others) if (chosen.length < SHOWN && !chosen.includes(w)) chosen.push(w);
    try { show(chosen); } catch (e) { console.error('hall opening pictures:', e); }
    // The rest of what will hang there, but not in the way of three.js and the scripts.
    await H.loadThree(); if (over) return; line = works.filter(w => !chosen.includes(w)).slice(0, AHEAD - chosen.length).map(w => w.thumb); next();
  }
  begin().catch(e => console.warn('hall opening:', e));
})(window.Hall);
