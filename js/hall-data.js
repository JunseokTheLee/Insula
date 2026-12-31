// Hall.data — what the hall knows (2026-12-24): the artworks as rooms, my
// character and what it owns, the flowers. The only hall file besides
// hall-net.js that talks to Supabase. Needs supabase-client.js, i18n,
// common.js, auth.js, hall-core.js, hall-catalog.js.
//
// Shapes
//   Work   { id, title, artistId, artistName, year, material, thumb, display, image }
//          thumb: the 480 px picture for the wall; display: up to 1600 px, or null; image: the original
//   Artist { id, name, avatar }
//          Names and bios are those of the page's language: on /en the English ones where the artist has
//          written any (shownName, shownBio in js/common.js). They are only ever shown: rooms, their order
//          and what hangs where come from ids and dates alone, or two people in one room would not see the same.
//   Room   { id, kind: 'main' | 'artist', n, title, artist: Artist | null, works: [Work] }
//          id: 'main', 'main-2', … or the artist's user id. A room's live channel is named after it.
//   Look   { colors: ['#rrggbb', …], head, face, neck, bracelet, watch, hands, waist, back, skin, flower }   (js/hall-doll.js)
//          flower: a flower I have grown in the garden, 'kind.rrggbb.rrggbb', or null. Hall.gardenData.wear()
//          puts it on and takes it off; saveLook() does not touch it, and a guest never has one
//
// Every function resolves; none rejects. What needs an account, or tables that
// are not there yet, says so in its answer.
//
//   Hall.data.readAhead()           what loadRooms reads, asked for before anybody needs it (js/hall-open.js)
//   Hall.data.loadRooms(settings)   { rooms: [Room], byId: Map, all, failed }   main rooms first,
//                                   then artist rooms, the one with the newest work first. all: the same
//                                   for everybody, { id, kind, works } of every room, also of what I am
//                                   not shown because I have blocked the artist. failed: the artworks
//                                   could not be read (as opposed to: there are none)
//   Hall.data.loadArtist(id)        { id, name, avatar, bio, countryId, disabilities } | null   (cached)
//   Hall.data.loadStory(workId)     { story, process, link } the artist's own words | null       (cached)
//   Hall.data.loadMine({ bring })   { signedIn, ready, look, items: Map<key, qty>, flowers, brought }
//                                   ready: the hall's tables answer for this account;
//                                   flowers: how many flowers my artworks have ever been given;
//                                   bring: true for somebody who has just signed in from the hall — the
//                                   colours this browser's guest walked into join those of the account,
//                                   also of one that has had a look for years. Without it only an account
//                                   that never had a look takes them. brought: that has just happened.
//                                   Somebody signed in who has not finished signing up (no username or
//                                   country yet) is still a guest here: ready: false, a guest's clothes, and
//                                   nothing leaves this browser. Ask again with bring once they have.
//                                   signedIn is also false when the profile could not be read in time; the
//                                   next weavo:authchange is the moment to ask again
//   Hall.data.welcome()             { ok, items: [{ key, qty }], reason } the welcome present, once per
//                                   account; qty: how many were given just now. Asks the database only while
//                                   this browser does not know the answer and the present is switched on.
//                                   reason: also 'profile', signing up is not finished
//   Hall.data.fruitGift()           { ok, n, have, reason } the present of picture fruits, once per account (updates/0100_fruit_welcome.sql);
//                                   have: how many I have now. Asked for only when loadMine() has said that some are waiting (fruits > 0).
//                                   The same comes again, without more fruits, until fruitGiftSeen() has told that their card was up
//   Hall.data.christmas()           the same for the Christmas present: one thing, once per account, while
//                                   Hall.christmas says so. The same one comes again until christmasSeen() has told
//                                   the database that its card was on the screen
//   Hall.data.saveLook(look)        remembers it: in the account, or in this browser for a guest.
//                                   Call as often as you like; writes are gathered.
//   Hall.data.eatSnack(key, to, half)   { ok, left, reason, power, treasures }   to: whom I share it with; half: it is the
//                                   one I am eating already. Both only while Hall.powers.on() (updates/0089_snack_powers.sql)
//   Hall.data.powers()              { ok, powers: ['paint', …], treasures }   what a snack helps me with just now
//   Hall.data.treasure(ticket)      { ok, kind, key, n, have, left, reason }   a hidden parcel is opened; reason also 'soon', 'late', 'done'
//   Hall.data.stay(did)             { ok, boxes, all, reason }   surprise boxes (js/hall-stay.js, updates/0114_stay_gifts.sql): did: I have been
//                                   doing something for five minutes; boxes: so many wait for me; all: today brings no more. reason also 'signin'
//   Hall.data.openStay(ticket)      { ok, kind, key, n, have, boxes, already, reason }   the oldest of them is opened
//   Hall.data.feedCat(key)          { ok, left, reason }   one of my treats for the cat (slot 'cat')
//   Hall.data.givePresent(to, key, where)   { ok, left, reason }   one of my things becomes somebody else's; to:
//                                   their user id. where: false: they are beside me; true: they are the artist
//                                   of the room I am in; { atelier: true }: I leave it in their atelier (while
//                                   the site option atelierGifts is on) — for these two they need not be there.
//                                   reason also 'has' (they own it already) | 'many' (enough presents for now) |
//                                   'closed' (their atelier is not, or no longer, open to me)
//   Hall.data.onItems = items => {}   set by the page: my look was refused, for something in it is not mine
//                                   any more. This is what I own; take the rest off and save again
//   Hall.data.openPresents()        [{ key, by: 'near' | 'room' | 'atelier', from }] what I have been given and not been shown
//                                   yet; shown from then on. from: the giver's user id, or null (their account is
//                                   gone, or updates/0067_hall_present_from.sql has not been applied)
//   Hall.data.loadItems()           Map<key, qty> all I own by now, or null when it cannot be read
//   Hall.data.loadFlowers(workIds)  Map<workId, { live, mine, until }>   only works that have one
//   Hall.data.placeFlower(workId)   { ok, live, until, reason }
//   Hall.data.flowerTotals()        Map<workId, n>: every flower ever given to each of MY works, those
//                                   without any left out; null when it cannot be known right now
//   Hall.data.myName()              my own name as this page shows it; '' before the profile has been read
//   Hall.data.nameFor(userId)       Promise of a member's name as this page shows it, or ''. Only for the moments
//                                   when it is to be seen (js/hall-greet.js)
//   Hall.data.people(ids)           Promise of [{ id, name, avatar, type, bio, admin }], or null when it could not be read:
//                                   who is in the room. Shown to admins only (js/hall.js, showPeople)
//   Hall.data.cleanLook(look, owned)       a look from anywhere as a proper Look: real colours, real
//                                   items in their own slots, and only owned ones (Map or Set) if given
//   Hall.data.who()                 'guest' | 'member' | 'unfinished' (signed in, signing up is not finished) |
//                                   'unknown' (the profile could not be read in time)
//   Hall.data.thumbs(ids)           Map<workId, url>: the pictures that pieces may be cut out of (hall-patches.js)
//   Hall.data.works(ids)            Map<id, Work>: those of these artworks that are public (hall-backdrop.js)
//   until:  a Date — when MY flower there wilts — or null
//   reason: 'signin' | 'own' | 'already' | 'none' | 'off' | 'error'
//
// THE DATABASE SIDE is supabase/supabase_hall.sql, and updates/0060_hall_welcome.sql
// for the welcome present, updates/0066_hall_present.sql for presents
// (0091_atelier_gifts.sql for those left in an atelier),
// updates/0068_christmas.sql for Christmas, updates/0079_hall_visit_push.sql
// for telling the admins that somebody has come:
// functions only, and they check everything again.
// Pieces of artworks on the clothes (look.patches, js/hall-patches.js) go into
// the account with updates/0062_hall_patches.sql; without it they stay in this
// browser. The same goes for what is worn on wrists, hands, waist and back,
// and for the colour of the skin, with updates/0087_new_places.sql.
// While the first has not been applied they do not exist: loadMine() says
// ready: false, a signed-in visitor is treated like a guest whose clothes this
// browser remembers, and nothing breaks. Without the second there is no
// present ('off').
"use strict";
(function (H) {
  const cleanPatches = H.cleanPatches || (() => []);      // (a js/hall-core.js from before it, for the minute after a release)
  const PLACES = (H.WEAR || []).slice(3), cleanSkin = H.cleanSkin || (() => 'cream');      // (likewise)
  const LOOK_KEY = 'weavo.hall.look';           // a guest's clothes
  const UNSAVED_KEY = 'weavo.hall.unsaved';     // { id, look, at, brought }: on their way to an account
  const CHRISTMAS_KEY = 'weavo.hall.christmas'; // [user id]: accounts that have seen their Christmas present
  const WELCOMED_KEY = 'weavo.hall.welcomed';   // [user id]: accounts that have had their welcome present
  const SAVE_EVERY = 8000;                      // at most one write in this many ms
  const MAX_COLORS = H.MAX_COLORS || 14;        // no more than hall_save_character takes
  const EMPTY_LOOK = { colors: [], patches: [], head: 'sprout', face: null, neck: null, ...Object.fromEntries(PLACES.map(p => [p, null])), skin: 'cream', flower: null };
  const PATCHES_KEY = 'weavo.hall.patches';     // { id, patches }: an account's, while the database has no place for them
  const PLACES_KEY = 'weavo.hall.places';       // { id, bracelet, … back, skin }: likewise
  const artists = new Map(), stories = new Map();

  H.data = { loadRooms, readAhead, loadArtist, loadStory, loadMine, welcome, fruitGift, fruitGiftSeen, christmas, christmasSeen, saveLook, loadItems, eatSnack, powers, treasure, stay, openStay, feedCat, givePresent, openPresents, loadFlowers, placeFlower, flowerTotals, myName, nameFor, people, cleanLook, who: whoIsIt, thumbs, works };

  // ---------- rooms ----------
  const COLS = 'id,author_id,author_name,art_title,art_material,art_completed_date,image_url,thumb_url,created_at', seen = new Map();       // seen: work id → Work, all that have been read
  function workOf(r, who) {
    const w = {
      id: r.id, title: r.art_title || tr('hallUntitled'), artistId: r.author_id,
      artistName: (who && who.name) || r.author_name || tr('anonymous'),
      year: r.art_completed_date ? String(r.art_completed_date).slice(0, 4) : '', material: r.art_material || '',
      thumb: r.thumb_url || artworkDisplayUrl(r) || r.image_url, display: artworkDisplayUrl(r), image: r.image_url,
    };
    seen.set(w.id, w); return w;
  }
  // Map<id, Work>: those of them that are public just now and whose artist I have not blocked. For photos (js/hall-backdrop.js): what
  // was on the walls then. Mostly the rooms have been read with all of them; only the others are asked for.
  async function works(ids) {
    const out = new Map(), left = [...new Set(ids)].filter(id => !seen.has(id)).slice(0, 200);
    if (left.length) {
      const { data, error } = await sb.from('mosaic_submissions').select(COLS).in('id', left).is('parent_id', null).eq('is_public', true); if (error) throw error;
      const rows = data.filter(r => r.image_url), who = await loadPeople([...new Set(rows.map(r => r.author_id).filter(Boolean))]); for (const r of rows) workOf(r, who.get(r.author_id));
    }
    for (const id of ids) { const w = seen.get(id); if (w && !isUserBlocked(w.artistId)) out.set(id, w); }
    return out;
  }
  // The works and who made them. The same for everybody (which of them I am not shown is decided in loadRooms), so
  // js/hall-open.js has them read while the rest of the hall's files are still on their way: readAhead(). They serve
  // whoever asks within half a minute.
  async function readWorks() {
    // (js/hall-ahead.js may have asked, before this file was here.)
    const cols = COLS, given = window.WeavoAhead && await window.WeavoAhead.works; if (window.WeavoAhead) window.WeavoAhead.works = null;
    const { data, error } = given && given.cols === cols ? { data: given.rows } : await fetchAllRows(() => sb.from('mosaic_submissions').select(cols).is('parent_id', null).eq('is_public', true))
      .catch(e => ({ data: null, error: e }));
    if (error) return { error };
    const rows = data.filter(r => r.image_url).sort((a, b) => (a.created_at === b.created_at ? b.id - a.id : a.created_at < b.created_at ? 1 : -1));
    return { rows, people: await loadPeople([...new Set(rows.map(r => r.author_id).filter(Boolean))], given && given.people) };
  }
  let ahead = null;
  function readAhead() { if (!ahead) ahead = { at: Date.now(), works: readWorks().catch(error => ({ error })) }; }
  async function loadRooms(settings) {
    let got = ahead && Date.now() - ahead.at < 30000 ? await ahead.works : null; if (!got || got.error) { ahead = null; got = await readWorks(); }
    const { rows, people, error } = got;
    if (error) { console.error('hall artworks error:', error); return { rooms: [], byId: new Map(), all: [], failed: true }; }
    const byArtist = new Map();
    for (const r of rows) {
      const key = r.author_id || 'w' + r.id;
      if (!byArtist.has(key)) byArtist.set(key, []);
      byArtist.get(key).push(workOf(r, people.get(r.author_id)));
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
      rooms.push({ id, kind: 'artist', n: 0, title: tr('hallArtistRoom', { name }), artist: { id, name, avatar: (who && who.avatar) || '' }, works });
    }
    return { rooms, byId: new Map(rooms.map(r => [r.id, r])), all, failed: false };
  }
  // Map<user id, { name, avatar }>
  async function loadPeople(ids, given = null) {
    const map = new Map(), parts = [], take = rows => { for (const p of rows) map.set(p.id, { name: shownName(p), avatar: p.avatar_url }); };
    if (given && given.rows.every(p => p && p.id)) { take(given.rows); return map; }
    for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
    await Promise.all(parts.map(async part => {
      try {
        const { data, error } = await selectProfiles('id,username,avatar_url', cols => sb.from('profiles').select(cols).in('id', part));
        if (error) throw error;
        take(data);
      } catch (e) { console.error('hall artists error:', e); }         // the names stored with the works will do
    }));
    return map;
  }

  // ---------- pieces of artworks on the clothes ----------
  // Map<id, url>: the pictures they are cut out of, the same small copies the
  // walls hang. Asked for together, once each. Not in it: an artwork that is
  // gone, private or whose artist does not want it worn; anything at all while
  // the site option is off.
  const cloth = new Map(); let basket = null;
  async function thumbs(ids) {
    const settings = await getSiteSettings(), out = new Map(); if (settings.hallPatternEnabled === false) return out;
    await Promise.all(ids.map(async id => {
      if (!cloth.has(id)) {
        if (!basket) { const b = basket = { ids: [] }; b.done = new Promise(go => setTimeout(go, 30)).then(() => { basket = null; return pictures(b.ids); }); }
        basket.ids.push(id); cloth.set(id, basket.done.then(all => all.get(id) || null, e => { cloth.delete(id); throw e; }));
      }
      const url = await cloth.get(id); if (url) out.set(id, url);
    }));
    return out;
  }
  async function pictures(ids) {
    const { data, error } = await queryWithOptional(on => {
      const q = sb.from('mosaic_submissions').select('id,author_id,image_url,thumb_url').in('id', ids).is('parent_id', null).eq('is_public', true);
      return on.has('optout') ? q.eq('pattern_opt_out', false) : q;
    }, { optout: ['pattern_opt_out'] });
    if (error) throw error;
    return new Map(data.filter(r => r.image_url && !isUserBlocked(r.author_id)).map(r => [r.id, r.thumb_url || artworkDisplayUrl(r) || r.image_url]));
  }

  // ---------- words for the large view ----------
  function once(cache, id, load) {
    if (!cache.has(id)) cache.set(id, load().catch(e => { console.error('hall data error:', e); cache.delete(id); return null; }));
    return cache.get(id);
  }
  function loadArtist(id) { return id ? once(artists, id, async () => {
    const { data, error } = await selectProfiles('id,username,avatar_url,bio,country_id,disabilities',
      cols => sb.from('profiles').select(cols).eq('id', id).maybeSingle(), { bio: true });
    if (error) throw error;
    return data && { id: data.id, name: shownName(data) || tr('anonymous'), avatar: data.avatar_url || '', bio: shownBio(data), countryId: data.country_id, disabilities: data.disabilities || [] };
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
        if (fn === 'hall_welcome') console.warn('hall: updates/0060_hall_welcome.sql has not been applied, no welcome present');
        else if (/^hall_christmas/.test(fn)) console.warn('hall: updates/0068_christmas.sql has not been applied, no Christmas present');
        else if (fn === 'hall_visit') console.warn('hall: updates/0079_hall_visit_push.sql has not been applied, admins are not told about visitors');
        else if (/^hall_stay/.test(fn)) console.warn('hall: updates/0114_stay_gifts.sql has not been applied, no surprise boxes');
        else if (!missing.size) console.warn('hall: supabase_hall.sql has not been applied, accounts stay out of it');
        missing.add(fn); return { off: true };
      }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return {};
  }
  // …for something that needs an account and may be refused. `empty` fills in
  // for an answer that never came.
  const REASONS = ['own', 'already', 'none', 'off', 'has', 'many', 'soon', 'late', 'done', 'closed'];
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
    return { colors: colors.slice(-MAX_COLORS).map(c => c.toLowerCase()), patches: cleanPatches(l.patches), head: worn('head'), face: worn('face'), neck: worn('neck'), ...Object.fromEntries(PLACES.map(p => [p, worn(p)])), skin: cleanSkin(l.skin), flower: cleanFlower(l.flower) };
  }
  // The part of a look that updates/0087_new_places.sql has made room for: what is said about it in there, no more.
  const placesOf = look => Object.fromEntries([...PLACES, 'skin'].filter(p => look && p in look).map(p => [p, look[p]]));
  // Only flowers and bushes are worn (js/hall-garden-plan.js).
  function cleanFlower(text) {
    const m = typeof text === 'string' ? /^([a-z]{2,20})(\.[0-9a-f]{6}){2}$/.exec(text) : null, kind = m && H.gardenPlan && H.gardenPlan.KINDS[m[1]];
    return kind && ['small', 'large', 'bush'].includes(kind.size) ? text : null;
  }
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
  const keep = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } };

  // me.name is the sign-in account's real name, which nobody here agreed to show.
  // (Without shownName: a js/common.js from before it, for the minute after a release.)
  function myName() { return typeof shownName === 'function' ? shownName({ username: me.username, name_en: me.nameEn }) : me.username || ''; }
  async function nameFor(id) {
    const { data, error } = await selectProfiles('id,username', cols => sb.from('profiles').select(cols).eq('id', id).maybeSingle());
    if (error) console.error('hall name error:', error);
    return data ? shownName(data) : '';
  }

  async function people(ids) {
    const { data, error } = await selectProfiles('id,username,avatar_url,member_type,bio,is_admin', cols => sb.from('profiles').select(cols).in('id', ids), { bio: true });
    if (error) { console.error('hall people error:', error); return null; }
    return data.map(p => ({ id: p.id, name: shownName(p), avatar: p.avatar_url, type: p.member_type, bio: shownBio(p), admin: !!p.is_admin }));
  }

  // ---- who is a member ----
  // js/auth.js fills `me` in two steps: the id at once, username and country
  // when the profile has been read — and starts over whenever the session is
  // refreshed. An empty username alone therefore does not say that signing up
  // is unfinished; memberType is set by the same read and tells the two apart.
  // Whoever was complete once stays so.
  let full = '';
  function standing() {
    if (!me.id) return 'guest';
    if (me.username && me.countryId) full = me.id;
    return full === me.id ? 'member' : me.memberType ? 'unfinished' : 'unknown';
  }
  async function whoIsIt() {
    if (standing() === 'unknown') await new Promise(go => {
      const done = () => { clearTimeout(late); document.removeEventListener('weavo:authchange', news); go(); }, late = setTimeout(done, 3000);
      const news = () => { if (standing() !== 'unknown') done(); };
      document.addEventListener('weavo:authchange', news);
    });
    return standing();
  }

  // ---- a guest's colours ----
  // They lie under LOOK_KEY until an account takes them, and are taken once:
  // the same step that adds them to the account's look empties the key.
  // A page that was already open as a guest still wears them, though. When
  // it saves after another tab has taken them, only what has been added since
  // is a guest's (`taken`), or they would be handed over a second time.
  let run = [], taken = [];      // the colours this page's guest wears; those of them that are an account's by now
  function guestLook() {
    const look = cleanLook({ ...EMPTY_LOOK, ...read(LOOK_KEY), flower: null }, new Map([['sprout', 1]]));
    run = look.colors; taken = [];
    return look;
  }
  function keepGuest(look) {
    if (run.length && !read(LOOK_KEY)) taken = run;
    run = look.colors; keep(LOOK_KEY, { ...look, colors: after(run, taken) });
  }
  // What follows `first` in `all`. A full list has lost its oldest colours, so
  // there an end of `first` will do. All of it when it does not begin that way.
  const same = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);
  function after(all, first) {
    for (let i = 0; i < first.length && (!i || all.length === MAX_COLORS); i++) {
      const n = first.length - i;
      if (same(all.slice(0, n), first.slice(i))) return all.slice(n);
    }
    return all;
  }
  const holds = (all, some) => all.some((c, i) => same(all.slice(i, i + some.length), some));
  const hexes = list => cleanLook({ colors: list }).colors;

  let account = '';              // whose look the database keeps: the user id hall_me answered for
  // Asked to bring a guest's colours, and not done yet: in this page, and for
  // this account also after reloading the tab (the first answer never came).
  const BRING_KEY = 'weavo.hall.bring';
  let bringing = false;
  const bringFor = id => { try { if (id) sessionStorage.setItem(BRING_KEY, id); else sessionStorage.removeItem(BRING_KEY); } catch (e) { /* private mode */ } };
  const toBring = id => { try { return bringing || sessionStorage.getItem(BRING_KEY) === id; } catch (e) { return bringing; } };
  let moves = 0, saves = 0;      // how often colours were taken along; how often a look was saved
  async function loadMine({ bring } = {}) {
    if (bring) { bringing = true; bringFor(me.id); }
    const began = moves, sprout = new Map([['sprout', 1]]);
    const asGuest = signedIn => ({ signedIn, ready: false, look: guestLook(), items: sprout, flowers: 0, fruits: 0, brought: false });
    for (;;) {
      const id = me.id, before = saves, who = await whoIsIt();
      if (me.id !== id) continue;                           // signed in or out while waiting
      if (who !== 'member') { account = ''; return asGuest(who === 'unfinished'); }
      arrived();
      const { data } = await ask('hall_me');
      // A look saved in the meantime may be missing from this answer.
      if (me.id !== id || saves !== before) continue;
      if (!data) return { ...asGuest(true), ...(account === id && { look: worn }) };      // known since before: not a guest's clothes
      const items = itemsOf(data);
      return { signedIn: true, ready: true, look: myLook(id, data, items), items, flowers: Number(data.flowers) || 0, fruits: fruited.has(id) ? 0 : Math.max(0, Math.floor(Number(data.fruit_gift)) || 0), brought: moves !== began };
    }
  }
  // The admins hear that a member has come into the hall. Nobody waits for it, and nothing is said when it does not
  // work. Once per page and account; the database lets it through once in ten minutes and leaves admins out as well.
  // The hall's own page only: others ask for my look too (js/profile-photo.js).
  let told = '';
  async function arrived() {
    const id = me.id; if (told === id || !document.getElementById('hall')) return;
    told = id; if (me.isAdmin) return;
    const s = await getSiteSettings(); if (s.hallVisitPush === true && s.hallEnabled !== false && me.id === id) ask('hall_visit');
  }
  function itemsOf(data) {
    const items = new Map([['sprout', 1]]);
    for (const i of data.items || []) if (window.hallItem(i.key) && i.qty > 0) items.set(i.key, i.qty);
    return items;
  }
  async function loadItems() {
    const id = me.id, { data } = id && account === id ? await ask('hall_me') : {};
    return data && me.id === id ? itemsOf(data) : null;
  }
  // The account's look, together with what this browser still has for it. No
  // waiting in here: another tab must not come in between reading and taking.
  function myLook(id, data, items) {
    const own = data.look || {}, laid = read(PLACES_KEY), near = laid && laid.id === id ? placesOf(laid) : null; placed = typeof own.skin === 'string';
    let look = cleanLook({ ...own, ...(!placed && near) }, items), more = [];
    // Changed here but not in the database yet (the tab was closed too soon,
    // the network was gone) — unless another device has saved since. Its
    // clock may be a little off: five minutes are forgiven.
    const mine = [pending, read(UNSAVED_KEY)].filter(l => l && l.id === id).sort((a, b) => b.at - a.at)[0];
    const old = mine && Date.parse(data.saved_at) > mine.at + 300000, brought = mine ? hexes(mine.brought) : [];
    if (mine && !old) look = cleanLook({ ...placesOf(look), ...mine.look }, items);      // (one that an older page has left behind says nothing of the newer places)
    // Clothes that are out of date can go, a guest's colours were promised a place.
    else if (brought.length && !holds(look.colors, brought)) more = brought;
    // The first time with this account, or straight from signing in in the
    // hall: the colours of this browser's guest come along, and are the
    // guest's no longer.
    const left = cleanLook(read(LOOK_KEY)), guest = left.colors, move = (guest.length + left.patches.length > 0 || left.skin !== 'cream') && (toBring(id) || (!data.saved_at && !mine));
    if (move) more = [...more, ...guest];
    if (more.length) look = { ...look, colors: [...look.colors, ...more].slice(-MAX_COLORS) };
    look = { ...look, flower: cleanFlower(data.look && data.look.flower) };       // (what waited in this browser may still wear an old one)
    // The pieces this browser has kept for want of a place in the database, and a guest's.
    sewable = Array.isArray(data.look && data.look.patches); const kept = read(PATCHES_KEY), here = kept && kept.id === id ? cleanPatches(kept.patches) : [];
    const sewn = [...(sewable ? here : []), ...(move ? left.patches : [])];
    if (!sewable && !(mine && !old)) look = { ...look, patches: here };
    if (sewn.length) look = { ...look, patches: cleanPatches([...look.patches, ...sewn]) };
    if (sewable && here.length) keep(PATCHES_KEY, null);
    // The same for the newer places: where the account has nothing yet, this browser's goes in; and a guest's skin.
    const was = JSON.stringify(placesOf(look)), blank = (p, v) => !v || (p === 'skin' && v === 'cream');
    if (placed && near) { const here = placesOf(cleanLook(near, items)); for (const p in here) if (blank(p, look[p])) look = { ...look, [p]: here[p] }; keep(PLACES_KEY, null); }
    if (move && look.skin === 'cream') look = { ...look, skin: left.skin };
    const dressed = was !== JSON.stringify(placesOf(look));
    if (account !== id) graft = null;
    account = id; bringing = false; bringFor(null); run = taken = []; worn = look;
    if (old) keep(UNSAVED_KEY, null);                        // looked at once, or a colour washed out later would keep coming back
    if ((mine && !old) || more.length || sewn.length || dressed) put(look, old || !brought.length ? more : more.length ? [...brought, ...more] : brought);
    if (move) { keep(LOOK_KEY, null); moves++; send(); }
    return look;
  }

  // ---- saving ----
  // Gathered: the first change starts the clock, later ones only replace what
  // will be sent. Until the database has it the look also lies in this
  // browser, so leaving the page loses nothing.
  let pending = null, timer = 0, sending = false, tries = 0, sewable = false, placed = false;      // sewable: the database has a place for patches; placed: for the newer places
  function saveLook(look) {
    look = cleanLook(look);
    if (!me.id || account !== me.id) { keepGuest(look); return; }
    put(withGraft(look), pending && pending.id === me.id ? pending.brought : []);
  }
  // brought: the guest's colours among them that the database has not got yet;
  // washed out or rolled off the top they need no looking after any more.
  function put(look, brought) {
    brought = (brought || []).slice(-MAX_COLORS); worn = look;
    pending = { id: account, look, at: Date.now(), brought: holds(look.colors, brought) ? brought : [] };
    keep(UNSAVED_KEY, pending); if (!sewable) keep(PATCHES_KEY, { id: account, patches: look.patches }); if (!placed) keep(PLACES_KEY, { id: account, ...placesOf(look) }); later();
  }
  function later() { if (!timer && !sending) timer = setTimeout(send, Math.min(300000, SAVE_EVERY * 2 ** tries)); }
  async function send() {
    clearTimeout(timer); timer = 0;
    if (!pending || sending) return;
    if (pending.id !== me.id) { pending = null; return; }     // somebody else is signed in: it waits in this browser
    const it = pending; sending = true;
    const { data, off } = await ask('hall_save_character', { p_colors: it.look.colors, p_head: it.look.head, p_face: it.look.face, p_neck: it.look.neck, ...(sewable && { p_patches: it.look.patches }), ...(placed && { p_places: Object.fromEntries(PLACES.map(p => [p, it.look[p]])), p_skin: it.look.skin }) });
    // Something in it is not mine any more: given away on another device. The
    // hall takes that off and saves the rest, or all of it would be lost.
    const gone = !!data && !data.ok && data.reason === 'item' && !!H.data.onItems, items = gone ? await loadItems() : null;
    sending = false;
    if ((data && (!gone || items)) || off) {
      // Saved, or refused for good: either way done with.
      if (data && !data.ok) console.error('hall look refused:', data.reason);
      tries = 0; saves++;
      const left = read(UNSAVED_KEY);                          // another tab's change may lie there by now
      if (left && left.id === it.id && left.at === it.at) keep(UNSAVED_KEY, null);
      if (pending === it) pending = null; else if (pending) pending.brought = [];
      if (items) H.data.onItems(items);
    } else tries++;
    if (pending) later();
  }
  // Another tab of mine has taken a guest's colours along. This page does not
  // wear them, and its next save would wipe them out: from now on they go in
  // where they belong, between what I wore then and what came after.
  let worn = EMPTY_LOOK, graft = null;   // the look last loaded or saved here; { under, colors }
  addEventListener('storage', e => {
    if (e.key !== UNSAVED_KEY) return;
    if (!e.newValue) { saves++; return; }                      // the other tab's look has been saved
    if (!account || graft) return;
    let it = null; try { it = JSON.parse(e.newValue); } catch (err) { /* not ours */ }
    const colors = it && it.id === account ? hexes(it.brought) : [];
    if (colors.length && !holds(worn.colors, colors)) graft = { under: worn.colors, colors };
  });
  function withGraft(look) {
    if (!graft) return look;
    const rest = after(look.colors, graft.under);
    // Not needed any more: the page has loaded the look anew and wears them,
    // or the colours of then have been washed out.
    if (holds(look.colors, graft.colors) || (graft.under.length && rest.length === look.colors.length)) { graft = null; return look; }
    return { ...look, colors: [...look.colors.slice(0, look.colors.length - rest.length), ...graft.colors, ...rest].slice(-MAX_COLORS) };
  }
  // The last moment a page is sure to be told about; the copy in the browser
  // covers the rest.
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  addEventListener('pagehide', () => send());

  // ---------- the welcome present ----------
  const welcomed = new Set(Array.isArray(read(WELCOMED_KEY)) ? read(WELCOMED_KEY) : []);
  async function welcome() {
    const no = reason => ({ ok: false, items: [], reason }), id = me.id, who = await whoIsIt();
    if (!me.id) return no('signin');
    if (me.id !== id) return no('error');                     // another account by now: ask again for that one
    if (who !== 'member') return no(who === 'unfinished' ? 'profile' : 'error');
    if (welcomed.has(id)) return no('already');
    // Switched on by the very file that creates the function: while that has
    // not been applied nothing is asked.
    const s = await getSiteSettings();
    if (s.hallWelcomeGift !== true || s.hallEnabled === false || s.hallItemsEnabled === false) return no('off');
    const { data, off } = await ask('hall_welcome');
    if (!data) return no(off ? 'off' : 'error');
    if (data.ok || data.reason === 'already') { welcomed.add(id); keep(WELCOMED_KEY, [...welcomed].slice(-20)); }
    if (me.id !== id) return no(me.id ? 'error' : 'signin');  // it is in the other account, and not this person's to be shown
    if (!data.ok) return no(['already', 'off', 'profile'].includes(data.reason) ? data.reason : 'error');
    return { ok: true, items: (data.items || []).filter(i => window.hallItem(i.key) && i.qty > 0).map(i => ({ key: i.key, qty: i.qty })), reason: null };
  }

  // ---------- the present of picture fruits ----------
  const fruited = new Set();     // accounts whose card has been up on this page
  async function fruitGift() {
    const id = me.id, no = reason => ({ ok: false, n: 0, have: null, reason }); if (!id || fruited.has(id)) return no(id ? 'already' : 'signin');
    const { data, off } = await ask('fruit_welcome'); if (me.id !== id || !data) return no(off ? 'off' : 'error');
    const n = Math.floor(Number(data.n)) || 0; if (data.ok !== true || n < 1) return no(['already', 'off', 'signin'].includes(data.reason) ? data.reason : 'error');
    return { ok: true, n, have: Number.isInteger(data.have) ? data.have : null, reason: null };
  }
  function fruitGiftSeen() { if (!me.id) return; fruited.add(me.id); ask('fruit_welcome', { p_seen: true }); }

  // ---------- the Christmas present ----------
  const christmassed = new Set(Array.isArray(read(CHRISTMAS_KEY)) ? read(CHRISTMAS_KEY) : []);
  function hadChristmas(id) { christmassed.add(id); keep(CHRISTMAS_KEY, [...christmassed].slice(-20)); }
  async function christmas() {
    const no = reason => ({ ok: false, items: [], reason }), id = me.id, who = await whoIsIt();
    if (!me.id) return no('signin');
    if (me.id !== id) return no('error');
    if (who !== 'member') return no(who === 'unfinished' ? 'profile' : 'error');
    if (christmassed.has(id)) return no('already');
    const s = await getSiteSettings();
    if (!H.christmas || !H.christmas(s) || s.hallEnabled === false || s.hallItemsEnabled === false) return no('off');
    const { data, off } = await ask('hall_christmas');
    if (!data) return no(off ? 'off' : 'error');
    if (data.reason === 'already') hadChristmas(id);
    if (me.id !== id) return no(me.id ? 'error' : 'signin');
    if (!data.ok) return no(['already', 'off', 'profile'].includes(data.reason) ? data.reason : 'error');
    return { ok: true, items: (data.items || []).filter(i => window.hallItem(i.key) && i.qty > 0).map(i => ({ key: i.key, qty: i.qty })), reason: null };
  }
  function christmasSeen() { if (!me.id) return; hadChristmas(me.id); ask('hall_christmas', { p_seen: true }); }

  function eatSnack(key, to = null, half = false) { return act('hall_eat_snack', { p_key: key, ...(to && { p_with: to }), ...(half && { p_half: true }) }, { left: 0 }); }
  async function powers() { const { data } = me.id ? await ask('hall_powers') : {}; return { ok: !!data, powers: data && Array.isArray(data.powers) ? data.powers : [], treasures: (data && data.treasures) || 0 }; }
  async function treasure(ticket) {
    const r = await act('hall_treasure', { p_ticket: ticket }, { kind: null, key: null, n: 0, have: null, left: 0 });
    // (Something this page does not know yet is mine all the same; there is nothing to show of it.)
    if (r.ok && !(r.kind === 'fruit' ? r.n > 0 : r.kind === 'item' ? window.hallItem(r.key) : r.kind === 'atelier' && window.atelierItem && window.atelierItem(r.key))) return { ...r, ok: false, reason: 'none' };
    return r;
  }
  async function stay(did) {
    if (!me.id) return { ok: false, boxes: 0, all: false, reason: 'signin' };
    const { data, off } = await ask('hall_stay', { p_did: did === true }), n = data && Number(data.boxes);
    if (!data) return { ok: false, boxes: 0, all: false, reason: off ? 'off' : 'error' };
    return { ok: data.ok === true, boxes: Number.isSafeInteger(n) && n > 0 ? n : 0, all: data.all === true, reason: data.ok ? null : data.reason || 'error' };
  }
  async function openStay(ticket) {
    const r = await act('hall_stay_open', { p_ticket: ticket }, { kind: null, key: null, n: 0, have: null, boxes: 0, already: false });
    if (r.ok && !(r.kind === 'fruit' ? r.n > 0 : r.kind === 'item' ? window.hallItem(r.key) : r.kind === 'atelier' && window.atelierItem && window.atelierItem(r.key))) return { ...r, ok: false, reason: 'none' };      // (as above)
    return r;
  }
  // (hall_give_snack in the database is not used since 2026-12-24: a snack that
  // is shared is eaten by both on the spot, and hall_gift gives anything away.)
  function givePresent(to, key, where) {
    const atelier = !!where && where.atelier === true;       // (said only then: a database before 0091 does not know the word)
    return act('hall_gift', { p_to: to, p_key: key, p_room: !!where && !atelier, ...(atelier && { p_atelier: true }) }, { left: 0 });
  }
  let plainOnly = false;
  async function openPresents() {
    // Furniture only where this page can show it, or it would be marked as seen (updates/0132_gift_furniture.sql).
    const all = H.furnitureGifts && H.furnitureGifts(await getSiteSettings()) && !!window.atelierItem && !plainOnly; let { data, off } = me.id ? await ask('hall_open_presents', all ? { p_furniture: true } : undefined) : {};
    if (all && off) { plainOnly = true; missing.delete('hall_open_presents'); ({ data } = await ask('hall_open_presents')); }        // (switched on before its database update)
    return (Array.isArray(data) ? data : []).filter(p => p && (window.hallItem(p.key) || (p.furniture === true && all && window.atelierItem(p.key)) || (p.key === 'fruit' && Number.isInteger(p.n) && p.n > 0) || (p.key === 'photo' && H.photoData && (p.photo = H.photoData.clean(p.photo))))).map(p => ({ key: p.key, n: p.key === 'fruit' ? p.n : 1, ...(p.furniture === true && { furniture: true }), ...(p.key === 'photo' && { photo: p.photo }), by: ['room', 'atelier'].includes(p.by) ? p.by : 'near', from: typeof p.from === 'string' ? p.from : null }));
  }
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
