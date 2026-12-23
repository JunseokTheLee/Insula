// Hall.data — what the hall knows (2026-12-24): the artworks as rooms, my
// character and what it owns, the flowers. The only hall file besides
// hall-net.js that talks to Supabase. Needs supabase-client.js, i18n,
// common.js, auth.js, hall-core.js, hall-catalog.js.
//
// Shapes
//   Work   { id, title, artistId, artistName, year, material, thumb, display, image }
//          thumb: the 480 px picture for the wall; display: up to 1600 px, or null; image: the original
//   Artist { id, name, avatar }
//   Room   { id, kind: 'main' | 'artist', n, title, artist: Artist | null, works: [Work] }
//          id: 'main', 'main-2', … or the artist's user id. A room's live channel is named after it.
//   Look   { colors: ['#rrggbb', …], head, face, neck }   (js/hall-doll.js)
//
// Every function resolves; none rejects. What needs an account, or tables that
// are not there yet, says so in its answer.
//
//   Hall.data.loadRooms(settings)   { rooms: [Room], byId: Map, all, failed }   main rooms first,
//                                   then artist rooms, the one with the newest work first. all: the same
//                                   for everybody, { id, kind, works } of every room, also of what I am
//                                   not shown because I have blocked the artist. failed: the artworks
//                                   could not be read (as opposed to: there are none)
//   Hall.data.loadArtist(id)        { id, name, avatar, bio, countryId, disabilities } | null   (cached)
//   Hall.data.loadStory(workId)     { story, process, link } the artist's own words | null       (cached)
//   Hall.data.loadMine()            { signedIn, ready, look, items: Map<key, qty>, flowers }
//                                   ready: the hall's tables answer for this account;
//                                   flowers: how many flowers my artworks have ever been given
//   Hall.data.saveLook(look)        remembers it: in the account, or in this browser for a guest.
//                                   Call as often as you like; writes are gathered.
//   Hall.data.eatSnack(key)         { ok, left, reason }
//   Hall.data.giveSnack(toId, key, half)   { ok, left, reason }   half: a share of the one being eaten
//   Hall.data.feedCat(key)          { ok, left, reason }   one of my treats for the cat (slot 'cat')
//   Hall.data.loadFlowers(workIds)  Map<workId, { live, mine, until }>   only works that have one
//   Hall.data.placeFlower(workId)   { ok, live, until, reason }
//   Hall.data.flowerTotals()        Map<workId, n>: every flower ever given to each of MY works, those
//                                   without any left out; null when it cannot be known right now
//   Hall.data.cleanLook(look, owned)       a look from anywhere as a proper Look: real colours, real
//                                   items in their own slots, and only owned ones (Map or Set) if given
//   until:  a Date — when MY flower there wilts — or null
//   reason: 'signin' | 'own' | 'already' | 'none' | 'off' | 'error'
//
// THE DATABASE SIDE is supabase/supabase_hall.sql: functions only, and they
// check everything again. While that file has not been applied they do not
// exist: loadMine() says ready: false, a signed-in visitor is treated like a
// guest whose clothes this browser remembers, and nothing breaks.
"use strict";
(function (H) {
  const LOOK_KEY = 'weavo.hall.look';           // a guest's clothes
  const UNSAVED_KEY = 'weavo.hall.unsaved';     // { id, look, at }: on their way to an account
  const SAVE_EVERY = 8000;                      // at most one write in this many ms
  const MAX_COLORS = H.MAX_COLORS || 14;        // no more than hall_save_character takes
  const EMPTY_LOOK = { colors: [], head: 'sprout', face: null, neck: null };
  const artists = new Map(), stories = new Map();

  H.data = { loadRooms, loadArtist, loadStory, loadMine, saveLook, eatSnack, giveSnack, feedCat, loadFlowers, placeFlower, flowerTotals, cleanLook };

  // ---------- rooms ----------
  async function loadRooms(settings) {
    const cols = 'id,author_id,author_name,art_title,art_material,art_completed_date,image_url,thumb_url,created_at';
    const { data, error } = await fetchAllRows(() => sb.from('mosaic_submissions').select(cols).is('parent_id', null).eq('is_public', true))
      .catch(e => ({ data: null, error: e }));
    if (error) { console.error('hall artworks error:', error); return { rooms: [], byId: new Map(), all: [], failed: true }; }
    const rows = data.filter(r => r.image_url).sort((a, b) => (a.created_at === b.created_at ? b.id - a.id : a.created_at < b.created_at ? 1 : -1));
    const people = await loadPeople([...new Set(rows.map(r => r.author_id).filter(Boolean))]);
    const byArtist = new Map();
    for (const r of rows) {
      const key = r.author_id || 'w' + r.id;
      if (!byArtist.has(key)) byArtist.set(key, []);
      const who = people.get(r.author_id);
      byArtist.get(key).push({
        id: r.id, title: r.art_title || tr('hallUntitled'), artistId: r.author_id,
        artistName: (who && who.username) || r.author_name || tr('anonymous'),
        year: r.art_completed_date ? String(r.art_completed_date).slice(0, 4) : '', material: r.art_material || '',
        thumb: r.thumb_url || artworkDisplayUrl(r) || r.image_url, display: artworkDisplayUrl(r), image: r.image_url,
      });
    }
    // byArtist runs from the artist with the newest work to the one with the
    // oldest, because the rows did.
    const min = Math.max(1, Number(settings.hallArtistRoomMin) || 3), max = Math.max(4, Number(settings.hallMainRoomMax) || 20);
    const mains = [[]], own = [];
    for (const [id, works] of byArtist) {
      if (works.length >= min && works[0].artistId) { own.push([id, works]); continue; }
      // An artist's two works stay in the same room, side by side; only more
      // than a whole room can hold run on into the next.
      if (works.length <= max && mains[mains.length - 1].length + works.length > max) mains.push([]);
      for (const w of works) { if (mains[mains.length - 1].length >= max) mains.push([]); mains[mains.length - 1].push(w); }
    }
    // Artists I have blocked are taken out only now: which room a work hangs
    // in is the same for everybody, whoever they have blocked.
    const seen = works => works.filter(w => !isUserBlocked(w.artistId)), mainId = i => (i ? `main-${i + 1}` : 'main');
    const all = [...mains.map((works, i) => ({ id: mainId(i), kind: 'main', works })), ...own.map(([id, works]) => ({ id, kind: 'artist', works }))];
    const rooms = mains.map((works, i) => ({
      id: mainId(i), kind: 'main', n: i + 1,
      title: i ? tr('hallMainRoomN', { n: i + 1 }) : tr('hallMainRoom'), artist: null, works: seen(works),
    })).filter((r, i) => !i || r.works.length);
    for (const [id, works] of own) {
      if (isUserBlocked(id)) continue;
      const who = people.get(id), name = works[0].artistName;
      rooms.push({ id, kind: 'artist', n: 0, title: tr('hallArtistRoom', { name }), artist: { id, name, avatar: (who && who.avatar_url) || '' }, works });
    }
    return { rooms, byId: new Map(rooms.map(r => [r.id, r])), all, failed: false };
  }
  async function loadPeople(ids) {
    const map = new Map(), parts = [];
    for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
    await Promise.all(parts.map(async part => {
      try {
        const { data, error } = await sb.from('profiles').select('id,username,avatar_url').in('id', part);
        if (error) throw error;
        for (const p of data) map.set(p.id, p);
      } catch (e) { console.error('hall artists error:', e); }         // the names stored with the works will do
    }));
    return map;
  }

  // ---------- words for the large view ----------
  function once(cache, id, load) {
    if (!cache.has(id)) cache.set(id, load().catch(e => { console.error('hall data error:', e); cache.delete(id); return null; }));
    return cache.get(id);
  }
  function loadArtist(id) { return id ? once(artists, id, async () => {
    const { data, error } = await sb.from('profiles').select('id,username,avatar_url,bio,country_id,disabilities').eq('id', id).maybeSingle();
    if (error) throw error;
    return data && { id: data.id, name: data.username || tr('anonymous'), avatar: data.avatar_url || '', bio: data.bio || '', countryId: data.country_id, disabilities: data.disabilities || [] };
  }) : Promise.resolve(null); }
  function loadStory(id) { return once(stories, id, async () => {
    const { data, error } = await sb.from('mosaic_submissions').select('art_description,art_process,art_link').eq('id', id).maybeSingle();
    if (error) throw error;
    return data && { story: data.art_description || '', process: data.art_process || '', link: data.art_link || '' };
  }); }

  // ---------- asking the database ----------
  // One of the functions of supabase_hall.sql: { data }, { off: true } when it
  // does not exist (and then it is not asked again), or {} when it failed.
  const missing = new Set(), PATIENCE = 12000;     // ms; the button that asked waits for the answer, so there must be one
  async function ask(fn, args) {
    if (H.mock || missing.has(fn)) return { off: true };        // ?mock on a local server never reaches the real tables
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error)) {
        if (!missing.size) console.warn('hall: supabase_hall.sql has not been applied, accounts stay out of it');
        missing.add(fn); return { off: true };
      }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return {};
  }
  // …for something that needs an account and may be refused. `empty` fills in
  // for an answer that never came.
  const REASONS = ['own', 'already', 'none', 'off'];
  async function act(fn, args, empty) {
    if (!me.id) return { ok: false, ...empty, reason: 'signin' };
    const { data, off } = await ask(fn, args);
    if (!data) return { ok: false, ...empty, reason: off ? 'off' : 'error' };
    return { ...empty, ...data, ok: data.ok === true, reason: data.ok ? null : REASONS.includes(data.reason) ? data.reason : 'error' };
  }

  // ---------- mine ----------
  function cleanLook(look, owned) {
    const l = look && typeof look === 'object' ? look : {};
    const worn = slot => {
      const item = typeof l[slot] === 'string' ? window.hallItem(l[slot]) : null;
      return item && item.slot === slot && (!owned || owned.has(item.key)) ? item.key : null;
    };
    const colors = (Array.isArray(l.colors) ? l.colors : []).filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
    return { colors: colors.slice(-MAX_COLORS).map(c => c.toLowerCase()), head: worn('head'), face: worn('face'), neck: worn('neck') };
  }
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
  const keep = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } };

  let account = '';              // whose look the database keeps: the user id hall_me answered for
  async function loadMine() {
    const id = me.id, guest = read(LOOK_KEY), sprout = new Map([['sprout', 1]]);
    const asGuest = () => ({ signedIn: !!me.id, ready: false, look: cleanLook({ ...EMPTY_LOOK, ...guest }, sprout), items: sprout, flowers: 0 });
    if (!id) { account = ''; return asGuest(); }
    const { data } = await ask('hall_me');
    if (me.id !== id) return loadMine();                    // signed in or out while waiting
    if (!data) return asGuest();
    account = id;
    const items = new Map(sprout);
    for (const i of data.items || []) if (window.hallItem(i.key) && i.qty > 0) items.set(i.key, i.qty);
    let look = cleanLook(data.look, items);
    // Changed here but not in the database yet (the tab was closed too soon,
    // the network was gone) — unless another device has saved since. Its
    // clock may be a little off: five minutes are forgiven.
    const late = pending && pending.id === id ? pending : read(UNSAVED_KEY), colors = cleanLook(guest).colors;
    if (late && late.id === id && !(Date.parse(data.saved_at) > late.at + 300000)) saveLook(look = cleanLook(late.look, items));
    // The first time with this account: the colours this browser's guest has
    // walked into come along, and are the guest's no longer.
    else if (!data.saved_at && colors.length) { saveLook(look = { ...look, colors }); keep(LOOK_KEY, null); }
    return { signedIn: true, ready: true, look, items, flowers: Number(data.flowers) || 0 };
  }

  // Gathered: the first change starts the clock, later ones only replace what
  // will be sent. Until the database has it the look also lies in this
  // browser, so leaving the page loses nothing.
  let pending = null, timer = 0, sending = false, tries = 0;
  function saveLook(look) {
    look = cleanLook(look);
    if (!me.id || account !== me.id) { keep(LOOK_KEY, look); return; }
    pending = { id: me.id, look, at: Date.now() }; keep(UNSAVED_KEY, pending); later();
  }
  function later() { if (!timer && !sending) timer = setTimeout(send, Math.min(300000, SAVE_EVERY * 2 ** tries)); }
  async function send() {
    clearTimeout(timer); timer = 0;
    if (!pending || sending) return;
    if (pending.id !== me.id) { pending = null; return; }     // somebody else is signed in: it waits in this browser
    const it = pending; sending = true;
    const { data, off } = await ask('hall_save_character', { p_colors: it.look.colors, p_head: it.look.head, p_face: it.look.face, p_neck: it.look.neck });
    sending = false;
    if (data || off) {
      // Saved, or refused for good (something not owned): either way done with.
      if (data && !data.ok) console.error('hall look refused:', data.reason);
      tries = 0; if (pending === it) { pending = null; keep(UNSAVED_KEY, null); }
    } else tries++;
    if (pending) later();
  }
  // The last moment a page is sure to be told about; the copy in the browser
  // covers the rest.
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  addEventListener('pagehide', () => send());

  function eatSnack(key) { return act('hall_eat_snack', { p_key: key }, { left: 0 }); }
  function giveSnack(toId, key, half) { return act('hall_give_snack', { p_to: toId, p_key: key, p_half: !!half }, { left: 0 }); }
  function feedCat(key) { return act('hall_feed_cat', { p_key: key }, { left: 0 }); }

  // ---------- flowers ----------
  const date = v => (v ? new Date(v) : null);
  async function loadFlowers(workIds) {
    const byId = new Map(workIds.map(id => [String(id), id])), map = new Map(), parts = [];
    for (let i = 0; i < workIds.length; i += 200) parts.push(workIds.slice(i, i + 200));      // the most one question may name
    await Promise.all(parts.map(async part => {
      const { data } = await ask('hall_live_flowers', { p_ids: part });
      for (const f of data || []) map.set(byId.get(String(f.artwork_id)), { live: f.live, mine: f.mine, until: date(f.until) });
    }));
    return map;
  }
  async function placeFlower(workId) {
    const r = await act('hall_place_flower', { p_artwork_id: workId }, { live: 0, until: null });
    return { ...r, until: date(r.until) };
  }
  async function flowerTotals() {
    const { data } = me.id ? await ask('hall_flower_totals') : {};
    return data ? new Map(data.map(f => [f.artwork_id, f.total])) : null;
  }
})(window.Hall);
