// Hall.photoData — the photos I keep, as the database knows them (2026-12-27):
// what js/hall-photo-plan.js, "Hall.photoData", promises, got from the functions
// of supabase/updates/0111_photo_album.sql. No drawing. Needs supabase-client.js,
// common.js, auth.js, i18n, hall-core.js, hall-photo-plan.js, hall-data.js.
//
// Every function resolves, none rejects. While the site option hallPhotos is off
// nothing is asked at all; while the SQL has not been applied it is asked once,
// and then everything says 'off'. With ?mock on a local server
// js/hall-photo-mock.js answers instead of the database (H.photoServer).
//
// Beyond the agreement
//   take(scene, { atelier })   atelier: whose atelier it is taken in, by the owner's id. With it the scene is one of v 1 and
//                    the room is put in by the database, as with Hall.atelierData.hang; without it, v 2
//                    reason also 'closed': that atelier. An answer that is lost is asked for once more, with the same ticket: never kept twice
//   hang             reason also 'error': not my photo any more, or not of me and not my atelier
//   give             reason also 'own' | 'has': they have this one already
//   mine             the photos of people I have blocked are left out
//   withPeople(settings)       other members can be on my photos, and I on theirs (site option photoPeople, updates/0115_photo_people.sql); also without albums, in ateliers
//   people(ids) → { ok, may }  which of those beside me may be on it. Why somebody may not is not said
//   shown(on) → { ok, on }     whether I am on other people's photos; without on: only asked, and once a page
//   clean(d)         a Photo out of what the database says, or null; of a present's, too (js/hall-data.js, openPresents)
"use strict";
(function (H) {
  const PATIENCE = 12000;                            // ms; an answer that takes longer counts as lost
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const WHY = ['signin', 'off', 'today', 'full', 'closed', 'up', 'many', 'own', 'has'], why = r => (WHY.includes(r) ? r : 'error');
  const pause = ms => new Promise(r => setTimeout(r, ms));
  H.photoData = { has, take, mine, drop, hang, give, withPeople, people, shown, clean };

  let absent = false, alone = false;                 // 0111 has not been applied; 0115 has not
  function has(settings) { return !!settings && !absent && (H.mock ? !!H.mockPhotos : settings.hallPhotos === true && settings.hallEnabled !== false); }

  function withPeople(s) { return !!s && !alone && (H.mock ? !!H.mockPhotoPeople : s.photoPeople === true && s.hallEnabled !== false && (has(s) || (s.atelierEnabled === true && s.atelierPhotos !== false))); }

  // { data }, { off: true }: there is no album, or { lost: true }: ask again another time.
  async function ask(fn, args, late = false) {
    if (H.mock) { if (!H.photoServer) return { off: true }; try { return { data: await H.photoServer(fn, args || {}) }; } catch (e) { console.error('photo mock error:', e); return { lost: true }; } }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (late && isSchemaMismatchError(error)) { console.warn('hall: updates/0115_photo_people.sql has not been applied, nobody else on photos'); alone = true; return { off: true }; }
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0111_photo_album.sql has not been applied, no photo album'); absent = true; return { off: true }; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return { lost: true };
  }
  const who = async () => (H.mock || !H.data.who ? (me.id ? 'member' : 'guest') : H.data.who());
  async function act(fn, args, more = () => ({})) {
    const no = reason => ({ ok: false, ...more({}), reason });
    try {
      if (!has(await getSiteSettings())) return no('off');
      const by = me.id; if (!by || await who() !== 'member') return no('signin');
      const { data, off } = await ask(fn, args);
      if (!data || by !== me.id) return { ...no(off ? 'off' : 'error'), lost: !off };
      return { ok: data.ok === true, ...more(data), reason: data.ok === true ? null : why(data.reason) };
    } catch (e) { console.error(`${fn} error:`, e); return no('error'); }
  }

  // The same for what 0115 has brought, with an option of its own.
  async function late(fn, args) {
    try { if (!withPeople(await getSiteSettings()) || !me.id || await who() !== 'member') return null; const by = me.id, { data } = await ask(fn, args, true); return data && data.ok === true && by === me.id ? data : null; } catch (e) { console.error(`${fn} error:`, e); return null; }
  }
  async function people(ids) { const d = await late('photo_people', { p_ids: ids }); return { ok: !!d, may: d && Array.isArray(d.may) ? d.may.filter(known) : [] }; }
  let mine1 = null;                                  // { by, on }: what I have said, as far as I know
  async function shown(on = null) {
    if (on === null && mine1 && mine1.by === me.id) return { ok: true, on: mine1.on };
    const d = await late('photo_shown', on === null ? {} : { p_on: on }); if (!d) return { ok: false, on: null }; mine1 = { by: me.id, on: d.on !== false }; return { ok: true, on: mine1.on };
  }

  // ---------- the database's words ----------
  // Others have put a part of it together: what makes no sense is left out. (What is IN a scene, whoever draws it looks at.)
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  const known = id => typeof id === 'string' && (UUID.test(id) || !!H.mock);
  function person(d) {
    const o = d && typeof d === 'object' ? d : {}, id = known(o.id) ? o.id : null;
    return { id, name: id ? String(shownName(o) || o.name || '').slice(0, 60) : '' };
  }
  function clean(d) {
    if (!d || typeof d !== 'object' || !whole(d.id, 0) || !d.scene || typeof d.scene !== 'object' || ![1, 2].includes(d.scene.v)) return null;
    const by = person(d.by), from = d.from ? person(d.from) : null; if (!by.id || isUserBlocked(by.id) || (from && from.id && isUserBlocked(from.id))) return null;
    return { id: whole(d.id, 0), by, at: Date.parse(d.at) ? d.at : null, scene: d.scene, from: from && from.id ? from : null, mine: d.mine === true, hung: d.hung === true };
  }

  // ---------- the album ----------
  async function take(scene, { atelier = null } = {}) {
    // (Said only then: what I wear and what the room is like the database knows better.)
    const args = { p_ticket: crypto.randomUUID ? crypto.randomUUID() : uuid(), p_scene: scene, ...(atelier && { p_atelier: atelier }) }, go = () => act('photo_take', args, d => ({ photo: clean(d.photo) }));
    const r = await go(); if (!r.lost) return r; await pause(1200); return go();
  }
  function uuid() { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; return Array.from(b, (v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join(''); }
  // next: the id to go on from, whatever became of the photos themselves.
  function mine(before = null) {
    return act('photo_mine', before ? { p_before: before } : {}, d => { const all = Array.isArray(d.photos) ? d.photos : []; return { photos: all.map(clean).filter(Boolean), more: d.more === true, count: whole(d.count, 0), next: all.length ? whole(all[all.length - 1] && all[all.length - 1].id, 0) : 0 }; });
  }
  function drop(id) { return act('photo_drop', { p_photo: id }); }
  // (photo: as it hangs there, like one of Hall.atelierData.photos.)
  function hang(id, owner) { return act('photo_hang', { p_photo: id, p_owner: owner }, d => ({ photo: clean(d.photo) })); }
  function give(id, to, { atelier = false } = {}) { return act('photo_give', { p_photo: id, p_to: to, p_atelier: !!atelier }); }
})(window.Hall);
