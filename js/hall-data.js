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
//   Hall.data.loadRooms(settings)   { rooms: [Room], byId: Map }   main rooms first, then artist
//                                   rooms, the one with the newest work first
//   Hall.data.loadArtist(id)        { id, name, avatar, bio, countryId, disabilities } | null   (cached)
//   Hall.data.loadStory(workId)     { story, process, link } the artist's own words | null       (cached)
//   Hall.data.loadMine()            { signedIn, ready, look, items: Map<key, qty>, flowers }
//                                   ready: the hall's tables answer for this account;
//                                   flowers: how many flowers my artworks have ever been given
//   Hall.data.saveLook(look)        remembers it: in the account, or in this browser for a guest.
//                                   Call as often as you like; writes are gathered.
//   Hall.data.eatSnack(key)         { ok, left, reason }
//   Hall.data.giveSnack(toId, key, half)   { ok, left, reason }   half: a share of the one being eaten
//   Hall.data.loadFlowers(workIds)  Map<workId, { live, mine, until }>
//   Hall.data.placeFlower(workId)   { ok, live, until, reason }
//   Hall.data.flowerTotals()        Map<workId, n>: every flower ever given to each of MY works
//   reason: 'signin' | 'own' | 'already' | 'none' | 'off' | 'error'
"use strict";
(function (H) {
  const LOOK_KEY = 'weavo.hall.look';
  const EMPTY_LOOK = { colors: [], head: 'sprout', face: null, neck: null };
  const artists = new Map(), stories = new Map();

  H.data = { loadRooms, loadArtist, loadStory, loadMine, saveLook, eatSnack, giveSnack, loadFlowers, placeFlower, flowerTotals };

  // ---------- rooms ----------
  async function loadRooms(settings) {
    const cols = 'id,author_id,author_name,art_title,art_material,art_completed_date,image_url,thumb_url,created_at';
    const { data, error } = await fetchAllRows(() => sb.from('mosaic_submissions').select(cols).is('parent_id', null).eq('is_public', true));
    if (error) { console.error('hall artworks error:', error); return { rooms: [], byId: new Map() }; }
    const rows = data.filter(r => r.image_url && !isUserBlocked(r.author_id));
    const people = await loadPeople([...new Set(rows.map(r => r.author_id).filter(Boolean))]);
    const byArtist = new Map();
    for (const r of rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1))) {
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
      // An artist's two works stay in the same room, side by side.
      if (mains[mains.length - 1].length + works.length > max) mains.push([]);
      mains[mains.length - 1].push(...works);
    }
    const rooms = mains.map((works, i) => ({
      id: i ? `main-${i + 1}` : 'main', kind: 'main', n: i + 1,
      title: i ? tr('hallMainRoomN', { n: i + 1 }) : tr('hallMainRoom'), artist: null, works,
    }));
    for (const [id, works] of own) {
      const who = people.get(id), name = works[0].artistName;
      rooms.push({ id, kind: 'artist', n: 0, title: tr('hallArtistRoom', { name }), artist: { id, name, avatar: (who && who.avatar_url) || '' }, works });
    }
    return { rooms, byId: new Map(rooms.map(r => [r.id, r])) };
  }
  async function loadPeople(ids) {
    const map = new Map();
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await sb.from('profiles').select('id,username,avatar_url').in('id', ids.slice(i, i + 100));
      if (error) { console.error('hall artists error:', error); continue; }
      for (const p of data) map.set(p.id, p);
    }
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

  // ---------- mine ----------
  async function loadMine() {
    let look = null; try { look = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null'); } catch (e) { /* private mode */ }
    return { signedIn: !!me.id, ready: false, look: { ...EMPTY_LOOK, ...(look || {}) }, items: new Map([['sprout', 1]]), flowers: 0 };
  }
  function saveLook(look) { try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch (e) { /* private mode */ } }
  const no = () => ({ ok: false, reason: me.id ? 'off' : 'signin' });
  async function eatSnack() { return no(); }
  async function giveSnack() { return no(); }

  // ---------- flowers ----------
  async function loadFlowers() { return new Map(); }
  async function placeFlower() { return no(); }
  async function flowerTotals() { return new Map(); }
})(window.Hall);
