// window.WeavoAhead — what the hall asks the database for before any of its other files are here (2026-12-31).
// {en,ko}/hall.html loads this one with `async`, before all others. No dependencies: it must not wait for supabase-js.
//
// A small file is here half a second before the large ones, and the answers are small. So the site options, the public
// works and who made them are asked for by it, in the very words js/common.js and js/hall-data.js would use, and those
// two take the answers instead of asking again:
//   WeavoAhead.settings  → Promise<object | null>                      site_settings (getSiteSettings, js/common.js)
//   WeavoAhead.works     → Promise<{ cols, rows, people: { cols, rows } | null } | null>    readWorks, js/hall-data.js
// null: it did not work, or is not all there is — then they ask themselves, as if this file did not exist. The same goes
// for `cols`: whoever changes the columns in js/hall-data.js and forgets them here loses only the head start. Nobody is
// signed in as far as these questions go; what they ask for is the same for everybody.
"use strict";
(function () {
  if (window.WeavoAhead || !window.fetch) return;
  // (As in js/supabase-client.js: the public key.)
  const URL0 = 'https://kzvheplmtzjmzcxjkxub.supabase.co/rest/v1/', KEY = 'sb_publishable_ohcQ5SUnO_lH_HYGgOtxnQ_umqwx027', MOST = 1000;
  const COLS = 'id,author_id,author_name,art_title,art_material,art_completed_date,image_url,thumb_url,created_at', WHO = 'id,username,avatar_url' + (document.documentElement.lang === 'en' ? ',name_en' : '');
  const read = async path => { const r = await fetch(URL0 + path, { headers: { apikey: KEY } }); const rows = r.ok ? await r.json() : null; return Array.isArray(rows) ? rows : null; };
  // The options are kept for a minute by this tab: then nobody needs to ask (js/common.js, SITE_SETTINGS_CACHE_KEY).
  let kept = false; try { const k = JSON.parse(sessionStorage.getItem('weavo.siteSettings')); kept = !!k && Date.now() - k.at < 55000; } catch (e) { /* private mode */ }
  const settings = kept ? Promise.resolve(null) : read('site_settings?select=settings&id=eq.true').then(rows => (rows && rows[0] && typeof rows[0].settings === 'object' && rows[0].settings) || null).catch(() => null);
  const works = read(`mosaic_submissions?select=${encodeURIComponent(COLS)}&parent_id=is.null&is_public=eq.true&order=id.asc&limit=${MOST}`).then(async rows => {
    if (!rows || !rows.length || rows.length >= MOST) return null;
    const ids = [...new Set(rows.filter(r => r.image_url).map(r => r.author_id).filter(Boolean))], people = ids.length && ids.length <= 100 ? await read(`profiles?select=${encodeURIComponent(WHO)}&id=in.(${ids.join(',')})`).catch(() => null) : null;
    return { cols: COLS, rows, people: people && { cols: WHO, rows: people } };
  }).catch(() => null);
  window.WeavoAhead = { settings, works };
})();
