// Profile page: header, contributed/submitted/liked artwork, and this
// user's own follow-relationship graph. Reads the profile's user id from
// ?user= (falls back to the signed-in user once auth resolves, if none
// given). Needs common.js, auth.js, lightbox.js and js/graph-common.js.
"use strict";

function openProject(id) { location.href = projectUrl(id); }

let profileUserId = null;

// On the English pages names and bios are the English ones where there are
// any (common.js "English names and bios"). With a common.js from before
// that, cached under the new address (CLAUDE.md §12), it is usernames as
// ever rather than a dead page.
if (typeof shownName !== 'function') Object.assign(window, {
  shownName: p => (p && p.username) || '', shownBio: p => (p && p.bio) || '',
  selectProfiles: (cols, build) => build(cols),
  loadEnglishNames: () => Promise.resolve(), authorName: row => (row && row.author_name) || '',
});
// An English name is anyone's to choose, a username belongs to one person:
// where the first is shown the second stands beside it. '' when they are the
// same, so always on the Korean pages.
function otherName(p) { return p && p.username && p.username !== shownName(p) ? p.username : ''; }

// Game medals (supabase_game.sql). Purely additive: if the SQL has not been
// applied, or the RPC fails, the row simply stays hidden and nothing else on
// the profile is affected.
async function renderProfileMedals(userId) {
  const box = document.getElementById('profileMedals');
  if (!box || !userId) return;
  box.style.display = 'none';
  try {
    const { data, error } = await sb.rpc('game_medal_counts', { p_user_id: userId });
    if (error) {
      if (error.code !== 'PGRST202' && error.code !== '42883') console.error('load game medals error:', error);
      return;
    }
    const m = data || {};
    const gold = Number(m.gold) || 0, silver = Number(m.silver) || 0, bronze = Number(m.bronze) || 0;
    if (!gold && !silver && !bronze) return;   // no podium finishes: show nothing
    document.getElementById('profileGold').textContent = gold;
    document.getElementById('profileSilver').textContent = silver;
    document.getElementById('profileBronze').textContent = bronze;
    box.style.display = '';
  } catch (e) { console.error('load game medals threw:', e); }
}

// The artworks behind those medals. A count is a score; this is the part
// someone actually wants to look at — and the one place where wanting to
// play a particular artwork is most likely, so each card carries its own
// start button straight into the game.
//
// Additive like the counts above: no SQL applied, no RPC, or no medals
// leaves the section hidden and the rest of the profile untouched.
async function renderProfileMedalWorks(userId) {
  const box = document.getElementById('profileMedalWorks');
  const track = document.getElementById('profileMedalWorksTrack');
  if (!box || !track || !userId) return;
  box.style.display = 'none';
  let rows = null;
  try {
    const { data, error } = await sb.rpc('game_medal_artworks', { p_user_id: userId, p_limit: 24 });
    if (error) {
      if (error.code !== 'PGRST202' && error.code !== '42883') console.error('load medal artworks error:', error);
      return;
    }
    rows = data;
  } catch (e) { console.error('load medal artworks threw:', e); return; }
  if (!Array.isArray(rows) || !rows.length) return;

  track.innerHTML = '';
  for (const w of rows) {
    const name = authorName(w) || tr('anonymous');
    const card = document.createElement('div');
    card.className = 'pmw-card';

    // The thumbnail is a real link to the artwork page; a plain left click
    // opens the lightbox instead (same as every other artwork grid).
    const link = document.createElement('a');
    link.className = 'pmw-thumb-link';
    link.href = artworkUrl(w.artwork_id);
    const img = document.createElement('img');
    img.className = 'pmw-thumb';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = cdnUrl(w.thumb_url || w.image_url);
    img.alt = w.art_title ? tr('artworkThumbAlt', { title: w.art_title, name }) : tr('artworkImgAltFallback', { name });
    const medal = document.createElement('span');
    const rank = Number(w.rank) || 1;
    // The place in a medal-coloured disc (.medal, base.css).
    medal.className = 'pmw-medal' + (rank <= 3 ? ' medal medal-' + rank : '');
    medal.textContent = rank <= 3 ? String(rank) : '';
    medal.title = tr(['gameGold', 'gameSilver', 'gameBronze'][rank - 1] || 'gameGold');
    link.append(img, medal);
    if (typeof bindArtworkLightbox === 'function') bindArtworkLightbox(link, w.artwork_id);

    const title = document.createElement('div');
    title.className = 'pmw-title';
    title.textContent = w.art_title || tr('untitledArtwork');
    const by = document.createElement('div');
    by.className = 'pmw-by';
    by.textContent = name;

    // Which medal, spelled out: the disc on the thumbnail only has its place.
    const medalLine = document.createElement('div');
    medalLine.className = 'pmw-rank';
    medalLine.textContent = tr(['medalGold', 'medalSilver', 'medalBronze'][rank - 1] || 'medalGold');

    // A link, not a button: middle-click and Ctrl-click open the game in a
    // new tab, and the game page decides on its own whether that artwork is
    // still in the live campaign.
    const play = document.createElement('a');
    play.className = 'h-btn small mint pmw-play';
    play.href = `/${CURRENT_LANG}/game?artwork=${encodeURIComponent(w.artwork_id)}`;
    play.textContent = tr('gamePlay');

    card.append(link, title, by, medalLine, play);
    track.appendChild(card);
  }
  track.scrollLeft = 0;
  box.style.display = '';
}

// Flowers laid in front of one's own artworks in the exhibition hall, all of
// them ever (supabase_hall.sql) — on one's own profile only, and nothing
// while there are none.
async function renderProfileFlowers(isOwner) {
  const el = document.getElementById('profileFlowers');
  if (!el) return;
  el.style.display = 'none';
  if (!isOwner || typeof fetchMyFlowerTotals !== 'function') return;
  const totals = await fetchMyFlowerTotals();
  const n = totals ? [...totals.values()].reduce((a, b) => a + b, 0) : 0;
  if (!n || profileUserId !== me.id) return;
  el.querySelector('span:last-child').textContent = tr('flowersReceived', { n });
  el.title = tr('flowersReceivedNote');
  el.style.display = '';
}
// The long side's cell count of a colouring level — the same options the
// colouring page reads (pixelBoardOptions in js/pixel-board.js, which this
// page does not load). No level means the pre-levels function answered:
// those boards were the middle size.
function coloredGridFor(settings, level) {
  const k = level === 1 ? 'pixelEasyGrid' : level === 3 ? 'pixelHardGrid' : 'pixelNormalGrid';
  const def = typeof SITE_SETTING_DEFAULTS !== 'undefined' ? SITE_SETTING_DEFAULTS[k] : null;
  const n = Number((settings && settings[k]) ?? def);
  return Number.isFinite(n) && n >= 4 ? Math.round(n) : (level === 1 ? 24 : level === 3 ? 64 : 40);
}
// Shrink the thumbnail to `grid` cells on its long side; CSS scales the
// canvas back up pixel by pixel (image-rendering: pixelated).
function paintColoredBoard(canvas, src, grid) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    if (!w0 || !h0) return;
    const w = w0 >= h0 ? grid : Math.max(4, Math.round(grid * w0 / h0));
    const h = w0 >= h0 ? Math.max(4, Math.round(grid * h0 / w0)) : grid;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
  };
  img.src = src;
}
async function addAuthorIds(rows) {
  if (typeof englishNames === 'undefined' || !englishNames.size) return;
  const { data, error } = await sb.from('mosaic_submissions').select('id,author_id').in('id', rows.map(r => r.artwork_id));
  if (error) { console.error('load colored artwork authors error:', error); return; }
  const byId = new Map((data || []).map(s => [s.id, s.author_id]));
  for (const r of rows) r.author_id = byId.get(r.artwork_id);
}
// Artworks this person finished in the colour-by-number game, newest first
// (supabase_pixel_game.sql pixel_user_completions). Hidden while that SQL
// is not applied or nothing is finished yet.
async function renderProfileColoredWorks(userId) {
  const box = document.getElementById('profileColoredWorks');
  const track = document.getElementById('profileColoredWorksTrack');
  if (!box || !track || !userId) return;
  box.style.display = 'none';
  let rows = null;
  try {
    // Highest level finished per artwork (supabase_pixel_levels.sql); the
    // older function while that file is not applied.
    let { data, error } = await sb.rpc('pixel_user_levels', { p_user_id: userId, p_limit: 24 });
    if (error && (error.code === 'PGRST202' || error.code === '42883')) ({ data, error } = await sb.rpc('pixel_user_completions', { p_user_id: userId, p_limit: 24 }));
    if (error) {
      if (error.code !== 'PGRST202' && error.code !== '42883') console.error('load colored artworks error:', error);
      return;
    }
    rows = data;
  } catch (e) { console.error('load colored artworks threw:', e); return; }
  if (!Array.isArray(rows) || !rows.length) return;
  // These rows come without author_id, which the English names go by: read
  // it for the few artworks here, and only where there are names to show.
  const [settings] = await Promise.all([getSiteSettings().catch(() => ({})), addAuthorIds(rows)]);
  track.innerHTML = '';
  for (const w of rows) {
    const name = authorName(w) || tr('anonymous');
    const card = document.createElement('div');
    card.className = 'pmw-card';
    const link = document.createElement('a');
    link.className = 'pmw-thumb-link';
    link.href = artworkUrl(w.artwork_id);
    link.setAttribute('aria-label', w.art_title ? tr('artworkThumbAlt', { title: w.art_title, name }) : tr('artworkImgAltFallback', { name }));
    // What they coloured, not the picture: the finished board at the level
    // they finished it, drawn the way the colouring page draws a finished
    // card (js/coloring.js previewInto).
    const canvas = document.createElement('canvas');
    canvas.className = 'pmw-thumb pmw-pix';
    canvas.width = 4; canvas.height = 4;
    paintColoredBoard(canvas, cdnUrl(w.thumb_url || w.image_url), coloredGridFor(settings, w.level));
    link.appendChild(canvas);
    if (typeof bindArtworkLightbox === 'function') bindArtworkLightbox(link, w.artwork_id);
    const title = document.createElement('div');
    title.className = 'pmw-title';
    title.textContent = w.art_title || tr('untitledArtwork');
    const by = document.createElement('div');
    by.className = 'pmw-by';
    by.textContent = name;
    const play = document.createElement('a');
    play.className = 'h-btn small lilac pmw-play';
    if (w.level) {
      const lv = document.createElement('span');
      lv.className = 'pmw-level';
      lv.textContent = tr(w.level === 1 ? 'cgLevelEasy' : w.level === 3 ? 'cgLevelHard' : 'cgLevelNormal');
      link.appendChild(lv);
    }
    play.href = `/${CURRENT_LANG}/coloring?artwork=${encodeURIComponent(w.artwork_id)}`;
    play.textContent = tr('cgAgain');
    card.append(link, title, by, play);
    track.appendChild(card);
  }
  track.scrollLeft = 0;
  box.style.display = '';
}

// Client-side fallback for the tab title/social-preview tags, in case this
// page is reached without going through the Pages Function that pre-renders
// them server-side (see functions/[lang]/artists/[handle].js).
function updateProfileMeta(profile, displayName) {
  const title = `${displayName} | Weavo`;
  const description = shownBio(profile)
    ? shownBio(profile).slice(0, 300)
    : (CURRENT_LANG === 'ko' ? `Weavo의 작가 ${displayName}님의 프로필입니다.` : `${displayName}'s artist profile on Weavo.`);
  // Same rule as the Function (isSiteUpload): only a picture uploaded here is
  // big enough for a link preview; a sign-in avatar leaves the site card.
  const shareImage = profile.avatar_url && profile.avatar_url.startsWith(SUPABASE_STORAGE_PREFIX) ? profile.avatar_url : null;
  updatePageMeta({ title, description, canonical: `${location.origin}${profileUrl(profile.username || profile.id)}`, image: shareImage });
}
function renderProfileJsonLd(profile, displayName) {
  const url = `${location.origin}${profileUrl(profile.username || profile.id)}`;
  const data = { '@context': 'https://schema.org', '@type': 'Person', name: displayName, url };
  if (profile.avatar_url) data.image = profile.avatar_url;
  if (shownBio(profile)) data.description = shownBio(profile);
  // No standalone "/artists" listing page exists in this app (artists are
  // discovered through project/artwork pages, not a directory) — a
  // two-level Home > {name} breadcrumb reflects the real navigable
  // hierarchy, rather than inventing an intermediate crumb that goes nowhere.
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Weavo', item: `${location.origin}/${CURRENT_LANG}/` },
      { '@type': 'ListItem', position: 2, name: displayName, item: url },
    ],
  };
  injectJsonLd([data, breadcrumb]);
}

// Same rule as the artwork page (common.js setupBackLink): back to wherever
// on this site the visitor came from, else the href in the markup. The graph
// is stopped first — but only when the click actually leaves the page.
setupBackLink(document.getElementById('profileBackBtn'), stopGraph);

// Every piece this profile's owner has posted, whether or not it's made it
// into a project yet — like a social feed, all of it lives on the profile;
// profileArtThumbEl's `pending` flag (driven by a null project_id) is what
// marks the ones still waiting for a match.
async function fetchUserArtwork(userId) {
  // Pieces (supabase_mosaic_pieces.sql) are left out — common.js
  // fetchOwnArtworkRows; the plain query is the stale-common.js fallback
  // (CLAUDE.md §12).
  const { data, error } = typeof fetchOwnArtworkRows === 'function'
    ? await fetchOwnArtworkRows(userId)
    : await sb.from('mosaic_submissions')
        .select('id,pixel_id,project_id,image_url,thumb_url,art_title,art_material,art_completed_date,art_description,art_link,author_id,author_name,author_avatar_url,created_at')
        .eq('author_id', userId)
        .order('created_at', { ascending: false });
  if (error) { console.error('load user artwork error:', error); return []; }
  return data || [];
}
// Distinct projects this profile's owner has contributed to, with how many
// cells of each hold something of theirs. One query over mosaic_pixels
// covers whole artworks and pieces alike (a cut artwork's own row is never
// placed — supabase_mosaic_pieces.sql — only its pieces are). Only live
// campaigns: a reshape freezes the pre-reshape grid as its own archived
// project row (supabase_mosaic_reshape.sql) whose cells still point at this
// user's rows, and listing those showed the same campaign twice.
async function fetchParticipatedProjects(artwork, userId) {
  const { data: rows, error } = await fetchAllRows(() => sb.from('mosaic_pixels')
    .select('project_id,mosaic_submissions!mosaic_pixels_submission_id_fkey!inner(author_id),mosaic_projects!inner(*)', { count: 'exact' })
    .eq('mosaic_submissions.author_id', userId)
    .eq('mosaic_projects.is_archived', false));
  if (error) console.error('load participated projects error:', error);
  const byProject = new Map();
  for (const row of rows || []) {
    const p = row.mosaic_projects;
    if (!p) continue;
    if (!byProject.has(p.id)) byProject.set(p.id, { ...p, count: 0, archived: !!p.is_archived });
    byProject.get(p.id).count++;
  }
  return [...byProject.values()];
}
function profileProjectCardEl(project) {
  const card = document.createElement('a');
  card.className = 'pv-card';
  card.href = projectUrl(project.id);
  const thumb = document.createElement('div');
  thumb.className = 'pv-card-thumb';
  // Never the reference photo itself — that is what the campaign is
  // assembling toward and stays hidden until it is. The card shows the same
  // preview as the home page: open cells as grey, placed pieces as tiny
  // pictures (js/project-preview.js).
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', project.title ? tr('projectPreviewAlt', { title: project.title }) : '');
  thumb.appendChild(canvas);
  card.appendChild(thumb);
  paintProjectPreview(card, project).catch(err => console.error('profile campaign preview error:', err));
  const info = document.createElement('div');
  info.className = 'pv-card-info';
  const title = document.createElement('div');
  title.className = 'pv-card-title'; title.textContent = project.title;
  if (project.archived) {
    const badge = document.createElement('span');
    badge.className = 'pv-card-archived-badge';
    badge.textContent = tr('archivedBadge');
    title.appendChild(document.createTextNode(' '));
    title.appendChild(badge);
  }
  const count = document.createElement('div');
  count.className = 'pv-card-author';
  count.textContent = pieceContributedText(project.count);
  info.append(title, count);
  card.appendChild(info);
  return card;
}
// ---------- portfolios (the artist's own artworks, in their order) ----------
// Items are embedded per portfolio so a cover and a count are derivable
// client-side, and so the add-to-portfolio picker already knows which
// portfolios a given artwork is in. Fetched by common.js fetchUserPortfolios.
let profileCollections = [];
async function fetchUserCollections(userId) {
  return typeof fetchUserPortfolios === 'function' ? fetchUserPortfolios(userId) : [];
}
function collectionCardEl(collection, isOwner) {
  const card = document.createElement('a');
  card.className = 'pv-card';
  card.href = collectionUrl(collection.id);
  const thumb = document.createElement('div');
  thumb.className = 'pv-card-thumb';
  const coverUrl = collectionCoverUrl(collection);
  if (coverUrl) {
    const img = document.createElement('img');
    img.src = coverUrl;
    img.alt = tr('collectionCoverAlt', { title: collection.title });
    thumb.appendChild(img);
  }
  card.appendChild(thumb);
  const info = document.createElement('div');
  info.className = 'pv-card-info';
  const title = document.createElement('div');
  title.className = 'pv-card-title'; title.textContent = collection.title;
  const vis = portfolioVisibility(collection);
  if (isOwner && vis !== 'public') {
    const badge = document.createElement('span');
    badge.className = 'pv-card-archived-badge';
    badge.textContent = vis === 'private' ? tr('privateBadge') : tr('pfLinkOnlyBadge');
    title.appendChild(document.createTextNode(' '));
    title.appendChild(badge);
  }
  const count = document.createElement('div');
  count.className = 'pv-card-author';
  count.textContent = collectionItemCountText((collection.mosaic_collection_items || []).length);
  info.append(title, count);
  card.appendChild(info);
  return card;
}
function renderCollectionsSection(collections, isOwner) {
  profileCollections = collections;
  // A visitor sees the listed ones only: link-only portfolios are for the
  // people who were sent the link, and an empty one has nothing to show.
  const shown = isOwner ? collections : collections.filter(c => portfolioVisibility(c) === 'public' && (c.mosaic_collection_items || []).length);
  const grid = document.getElementById('profileCollectionsGrid');
  grid.innerHTML = '';
  document.getElementById('newCollectionBtn').style.display = isOwner ? '' : 'none';
  document.getElementById('profileCollectionsEmpty').style.display = shown.length ? 'none' : '';
  for (const c of shown) grid.appendChild(collectionCardEl(c, isOwner));
}
async function refreshCollectionsSection() {
  if (!profileUserId) return;
  renderCollectionsSection(await fetchUserCollections(profileUserId), me.id === profileUserId);
}

// ---------- new collection modal ----------
function openNewCollectionModal() {
  document.getElementById('nc-title').value = '';
  document.getElementById('nc-desc').value = '';
  document.getElementById('nc-visibility').value = 'public';
  document.getElementById('nc-layout').value = 'grid';
  document.getElementById('nc-error').textContent = '';
  document.getElementById('new-collection-modal').classList.add('open');
}
document.getElementById('newCollectionBtn').onclick = async () => {
  if (!me.id) { openAuthModal(); return; }
  if (typeof ensureArtist === 'function' && !(await ensureArtist())) return;
  openNewCollectionModal();
};
document.getElementById('nc-cancel').onclick = () => document.getElementById('new-collection-modal').classList.remove('open');
document.getElementById('new-collection-modal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
document.getElementById('nc-submit').onclick = async () => {
  const title = document.getElementById('nc-title').value.trim();
  const errorEl = document.getElementById('nc-error');
  if (!title) { errorEl.textContent = tr('titleRequired'); return; }
  errorEl.textContent = '';
  const btn = document.getElementById('nc-submit');
  btn.disabled = true;
  // public | link | private → is_public + is_published (supabase_portfolios.sql
  // Part B); `layout` is dropped while that file is not applied.
  const vis = document.getElementById('nc-visibility').value;
  const row = {
    owner_id: me.id, title,
    description: document.getElementById('nc-desc').value.trim() || null,
    is_public: vis !== 'private',
    is_published: vis === 'public',
    published_at: vis === 'public' ? new Date().toISOString() : null,
    layout: document.getElementById('nc-layout').value,
  };
  let { data: created, error } = await sb.from('mosaic_collections').insert(row).select('id').single();
  if (error && isSchemaMismatchError(error)) {
    const { layout, ...rest } = row;
    ({ data: created, error } = await sb.from('mosaic_collections').insert(rest).select('id').single());
  }
  btn.disabled = false;
  if (error) { console.error('create portfolio error:', error); errorEl.textContent = tr('couldNotCreateCollectionMsg', { msg: error.message }); return; }
  document.getElementById('new-collection-modal').classList.remove('open');
  toast(tr('collectionCreatedToast'));
  // Straight to the new page, where the artworks are added.
  if (created && created.id) { location.href = portfolioUrl(created.id); return; }
  refreshCollectionsSection();
};

// ---------- add-to-collection picker ----------
let atcSubmission = null;
function atcRowEl(collection) {
  const row = document.createElement('label');
  row.className = 'list-row';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  const items = collection.mosaic_collection_items || [];
  checkbox.checked = items.some(i => i.submission_id === atcSubmission.id);
  checkbox.onchange = async () => {
    checkbox.disabled = true;
    let error;
    if (checkbox.checked) {
      // Appended at the end of the owner's order; without `position` while
      // supabase_portfolios.sql is not applied.
      ({ error } = await sb.from('mosaic_collection_items').insert({ collection_id: collection.id, submission_id: atcSubmission.id, position: items.length }));
      if (error && isSchemaMismatchError(error)) ({ error } = await sb.from('mosaic_collection_items').insert({ collection_id: collection.id, submission_id: atcSubmission.id }));
    } else {
      ({ error } = await sb.from('mosaic_collection_items').delete().eq('collection_id', collection.id).eq('submission_id', atcSubmission.id));
    }
    checkbox.disabled = false;
    if (error) { console.error('update portfolio item error:', error); toast(tr('couldNotUpdateCollection')); checkbox.checked = !checkbox.checked; return; }
    if (checkbox.checked) items.push({ submission_id: atcSubmission.id, added_at: new Date().toISOString(), mosaic_submissions: atcSubmission });
    else { const idx = items.findIndex(i => i.submission_id === atcSubmission.id); if (idx !== -1) items.splice(idx, 1); }
  };
  const name = document.createElement('span'); name.className = 'list-name'; name.textContent = collection.title;
  row.append(checkbox, name);
  return row;
}
function openAddToCollectionModal(sub) {
  atcSubmission = sub;
  const list = document.getElementById('atc-list');
  list.innerHTML = '';
  document.getElementById('atc-empty').style.display = profileCollections.length ? 'none' : '';
  for (const c of profileCollections) list.appendChild(atcRowEl(c));
  document.getElementById('add-to-collection-modal').classList.add('open');
}
document.getElementById('atc-new').onclick = () => {
  document.getElementById('add-to-collection-modal').classList.remove('open');
  openNewCollectionModal();
};
function closeAddToCollectionModal() {
  document.getElementById('add-to-collection-modal').classList.remove('open');
  refreshCollectionsSection();
}
document.getElementById('atc-done').onclick = closeAddToCollectionModal;
document.getElementById('add-to-collection-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeAddToCollectionModal(); });

// `showBoardBtn` is passed for the owner's own Submitted and Liked grids —
// an overlay button that opens the add-to-collection picker for that piece,
// without triggering the thumb's own click-to-lightbox behavior.
function profileArtThumbEl(sub, pending, showBoardBtn) {
  const el = document.createElement('a');
  el.className = 'profile-art-thumb';
  el.href = artworkUrl(sub.id);
  el.title = sub.art_title || '';
  const img = document.createElement('img');
  img.src = cdnUrl(sub.thumb_url || sub.image_url);
  img.alt = sub.art_title ? tr('artworkThumbAlt', { title: sub.art_title, name: authorName(sub) || tr('anonymous') }) : '';
  el.appendChild(img);
  if (sub.is_public === false) {
    // Only the artist (and admins) ever receive private rows — RLS,
    // supabase_portfolios.sql A4 — so this badge is a reminder, not a gate.
    const badge = document.createElement('span');
    badge.className = 'private-badge';
    badge.textContent = tr('privateBadge');
    el.appendChild(badge);
  } else if (pending) {
    const badge = document.createElement('span');
    badge.className = 'pool-badge';
    badge.textContent = tr('waitingForMatchBadge');
    el.appendChild(badge);
  }
  if (showBoardBtn) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'board-add-btn'; btn.innerHTML = '<span class="hi hi-plus" aria-hidden="true"></span>';
    btn.setAttribute('aria-label', tr('addToCollectionLabel'));
    btn.onclick = e => { e.preventDefault(); e.stopPropagation(); openAddToCollectionModal(sub); };
    el.appendChild(btn);
  }
  interceptClick(el, () => openLightbox(sub));
  if (typeof warmLightbox === 'function') warmLightbox(el, sub);
  return el;
}

// ---------- this profile's follow list modal ----------
// fetchFollowCounts/fetchIsFollowing/toggleUserFollow live in common.js
// (shared with the lightbox's own artist follow button — see
// setupLightboxArtistFollow in lightbox.js) — only the list-modal bits,
// specific to this page's UI, stay here.
// direction: 'following' = people userId follows (their outgoing list), 'followers' = people who follow userId
async function fetchUserFollowList(userId, direction) {
  const col = direction === 'following' ? 'saver_id' : 'saved_id';
  const otherCol = direction === 'following' ? 'saved_id' : 'saver_id';
  const { data: rows, error } = await sb.from('user_saves').select(otherCol).eq(col, userId);
  if (error) { console.error('load follow list error:', error); return []; }
  const ids = [...new Set((rows || []).map(r => r[otherCol]))];
  if (!ids.length) return [];
  const { data: profiles, error: profErr } = await selectProfiles('id,username,avatar_url',
    cols => sb.from('profiles').select(cols).in('id', ids));
  if (profErr) { console.error('load follow list profiles error:', profErr); return []; }
  return profiles || [];
}
function followListRowEl(p) {
  const row = document.createElement('a');
  row.className = 'list-row';
  row.href = profileUrl(p.username || p.id);
  const name = shownName(p) || tr('anonymous');
  if (p.avatar_url) {
    const img = document.createElement('img');
    img.className = 'list-avatar'; img.src = cdnUrl(p.avatar_url);
    img.alt = tr('artistAvatarAlt', { name });
    row.appendChild(img);
  } else {
    const fb = document.createElement('div');
    fb.className = 'list-avatar-fallback';
    fb.textContent = name.charAt(0).toUpperCase();
    row.appendChild(fb);
  }
  const nameEl = document.createElement('span');
  nameEl.className = 'list-name'; nameEl.textContent = name;
  if (otherName(p)) {
    const user = document.createElement('small');
    user.textContent = otherName(p);
    nameEl.appendChild(user);
  }
  row.appendChild(nameEl);
  return row;
}
let followListToken = 0;
async function openFollowListModal(userId, direction) {
  const token = ++followListToken;
  const modal = document.getElementById('follow-list-modal');
  const title = document.getElementById('follow-list-title');
  const content = document.getElementById('follow-list-content');
  const empty = document.getElementById('follow-list-empty');
  title.textContent = tr(direction === 'following' ? 'followingListTitle' : 'followersListTitle');
  content.innerHTML = '';
  empty.style.display = 'none';
  modal.classList.add('open');
  const list = await fetchUserFollowList(userId, direction);
  if (token !== followListToken) return; // a newer open superseded this one
  if (!list.length) { empty.style.display = ''; return; }
  for (const p of list) content.appendChild(followListRowEl(p));
}
document.getElementById('follow-list-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
});

// ---------- this profile's own network graph (Obsidian-style local graph of follow relationships) ----------
let graphSim    = null;  // running d3-force simulation, so it can be stopped on navigation
let graphRootId = null;  // the profile this section was opened on, for the "Back" breadcrumb

function nodeRadius(d) { return d.isCenter ? 26 : 19; }
function stopGraph() {
  if (graphSim) { graphSim.stop(); graphSim = null; }
}
function resetProfileGraph(userId) {
  stopGraph();
  graphRootId = userId;
  document.getElementById('profileGraphSvg').innerHTML = '';
  document.getElementById('profileGraphCrumb').style.display = 'none';
  document.getElementById('profileGraphEmpty').style.display = 'none';
}
// Direct (1-hop) follow relationships around `userId`: people they follow
// (outgoing) and people who follow them (incoming). user_saves rows are
// public, so this works for any profile, not just the signed-in user's own.
async function fetchGraphNeighbors(userId) {
  const [{ data: outRows, error: outErr }, { data: inRows, error: inErr }] = await Promise.all([
    sb.from('user_saves').select('saved_id').eq('saver_id', userId),
    sb.from('user_saves').select('saver_id').eq('saved_id', userId),
  ]);
  if (outErr) console.error('load graph (outgoing) error:', outErr);
  if (inErr)  console.error('load graph (incoming) error:', inErr);

  const outIds = new Set(); // people userId follows
  for (const row of (outRows || [])) {
    if (row.saved_id && row.saved_id !== userId) outIds.add(row.saved_id);
  }
  const inIds = new Set(); // people who follow userId
  for (const row of (inRows || [])) {
    if (row.saver_id && row.saver_id !== userId) inIds.add(row.saver_id);
  }

  const ids = new Set([...outIds, ...inIds].filter(id => !isUserBlocked(id)));
  if (!ids.size) return [];

  const { data: profiles, error: profErr } = await selectProfiles('id,username,avatar_url',
    cols => sb.from('profiles').select(cols).in('id', [...ids]));
  if (profErr) console.error('load graph profiles error:', profErr);
  const profileById = new Map((profiles || []).map(p => [p.id, p]));

  return [...ids].map(id => {
    const p = profileById.get(id) || {};
    const out = outIds.has(id), inn = inIds.has(id);
    return {
      id,
      label: shownName(p) || tr('anonymous'), username: otherName(p),
      avatar_url: p.avatar_url || '',
      direction: out && inn ? 'mutual' : (out ? 'out' : 'in'),
    };
  });
}
async function renderProfileGraphFor(centerId, isRoot) {
  const panel = document.getElementById('profileGraphPanel');
  const svgEl = document.getElementById('profileGraphSvg');
  const empty = document.getElementById('profileGraphEmpty');
  const crumb = document.getElementById('profileGraphCrumb');
  const crumbLabel = document.getElementById('profileGraphCrumbLabel');
  const crumbVisit = document.getElementById('profileGraphCrumbVisit');
  stopGraph();
  svgEl.innerHTML = '';

  const [{ data: centerProfile }, neighbors] = await Promise.all([
    selectProfiles('id,username,avatar_url', cols => sb.from('profiles').select(cols).eq('id', centerId).maybeSingle()),
    fetchGraphNeighbors(centerId),
  ]);
  if (!centerProfile) return;

  const centerLabel = shownName(centerProfile) || tr('anonymous');
  crumb.style.display = isRoot ? 'none' : 'flex';
  if (!isRoot) {
    crumbLabel.textContent = tr('viewingNetwork', { name: centerLabel });
    crumbLabel.title = otherName(centerProfile);
    crumbVisit.href = profileUrl(centerId);
  }
  document.getElementById('profileGraphBack').onclick = () => renderProfileGraphFor(graphRootId, true);

  empty.style.display = neighbors.length ? 'none' : 'flex';
  if (!neighbors.length) return;

  const width  = panel.clientWidth  || 592;
  const height = panel.clientHeight || 360;

  const centerNode = {
    id: centerProfile.id, label: centerLabel, username: otherName(centerProfile), avatar_url: centerProfile.avatar_url || '',
    isCenter: true, fx: width / 2, fy: height / 2,
  };
  const nodes = [centerNode, ...neighbors.map(n => ({ ...n }))];
  const links = neighbors.map(n => ({
    source: n.direction === 'in' ? n.id : centerNode.id,
    target: n.direction === 'in' ? centerNode.id : n.id,
    kind: n.direction,
  }));

  const svg = d3.select(svgEl).attr('viewBox', `0 0 ${width} ${height}`);
  const defs = svg.append('defs');
  // refX counts from the node's middle: the tip (at 10) ends 30px from it,
  // just outside the larger ring of the middle node.
  // 'auto-start-reverse' (not plain 'auto') so a marker also renders
  // correctly at the *start* of a line — flipped 180° so it points
  // outward rather than back along the line — which is what a mutual
  // (both-directions) follow relationship below needs on both ends.
  const arrow = (id, fill) => defs.append('marker').attr('id', id)
    .attr('viewBox', '0 -5 10 10').attr('refX', 35).attr('refY', 0)
    .attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto-start-reverse')
    .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', fill);
  arrow('pg-arrow-out',    '#a98248');
  arrow('pg-arrow-in',     '#6b4d3a');
  arrow('pg-arrow-mutual', '#d9634a');

  const root = svg.append('g');
  svg.call(d3.zoom().scaleExtent([0.4, 2.5]).on('zoom', ev => root.attr('transform', ev.transform)));

  // 'out' (I follow them): single straw arrow pointing away from center.
  // 'in' (they follow me): single cocoa arrow pointing toward center.
  // 'mutual' (both): coral arrows on BOTH ends of a coral line, so a two-way
  // follow relationship is visually unmistakable. The fills are the lines'
  // own colours (.pg-link in css/profile.css).
  const link = root.append('g').selectAll('line').data(links).join('line')
    .attr('class', d => 'pg-link' + (d.kind === 'mutual' ? ' pg-mutual' : d.kind === 'in' ? ' pg-in' : ''))
    .attr('marker-end', d => `url(#pg-arrow-${d.kind})`)
    .attr('marker-start', d => d.kind === 'mutual' ? 'url(#pg-arrow-mutual)' : null);

  const node = root.append('g').selectAll('g').data(nodes).join('g')
    .attr('class', d => 'pg-node' + (d.isCenter ? ' pg-center' : ''));

  node.each(function (d) {
    const g = d3.select(this);
    const r = nodeRadius(d);
    if (d.avatar_url) {
      const clipId = 'pg-clip-' + d.id;
      defs.append('clipPath').attr('id', clipId).append('circle').attr('r', r);
      g.append('image').attr('href', cdnUrl(d.avatar_url))
        .attr('x', -r).attr('y', -r).attr('width', r * 2).attr('height', r * 2)
        .attr('clip-path', `url(#${clipId})`).attr('preserveAspectRatio', 'xMidYMid slice');
      g.append('circle').attr('class', 'pg-ring').attr('r', r);
    } else {
      g.append('circle').attr('class', 'pg-ring pg-fallback').attr('r', r);
      g.append('text').attr('class', 'pg-fallback-label').attr('font-size', r).text(d.label.charAt(0).toUpperCase());
    }
    g.append('title').text(d.username ? `${d.label} (${d.username})` : d.label);
  });

  const label = root.append('g').selectAll('text').data(nodes).join('text')
    .attr('class', 'pg-label').text(d => truncateLabel(d.label))
    .attr('dy', d => nodeRadius(d) + 15);

  function ticked() {
    link.attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
    node.attr('transform', d => `translate(${d.x},${d.y})`);
    label.attr('x', d => d.x).attr('y', d => d.y);
  }
  const sim = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(90).strength(0.6))
    .force('charge', d3.forceManyBody().strength(-260))
    .force('collide', d3.forceCollide(d => nodeRadius(d) + 14))
    .force('x', d3.forceX(width / 2).strength(0.05))
    .force('y', d3.forceY(height / 2).strength(0.05))
    .force('drift', driftForce(nodes))
    .alphaTarget(GRAPH_DRIFT_ALPHA_TARGET)
    .on('tick', ticked);
  // Paint real coordinates synchronously before the first frame: d3-force's
  // first tick fires on the next animation frame, so without this the
  // browser's very first paint sees all <line>s at their zero-length SVG
  // default (no x1/y1/x2/y2 yet). With auto-start-reverse markers, that
  // degenerate first paint leaves the arrowhead orientation stuck/invisible
  // on this <line> even after later ticks move it — which is why arrows
  // only showed up once a click forced the graph to re-render.
  ticked();
  graphSim = sim;

  let dragMoved = false;
  node.call(d3.drag()
    .on('start', (ev, d) => {
      dragMoved = false;
      if (!ev.active) sim.alphaTarget(0.3).restart();
      d.fx = d.x; d.fy = d.y;
    })
    .on('drag', (ev, d) => {
      dragMoved = true;
      d.fx = ev.x; d.fy = ev.y;
    })
    .on('end', (ev, d) => {
      if (!ev.active) sim.alphaTarget(GRAPH_DRIFT_ALPHA_TARGET);
      if (d.isCenter) { d.fx = width / 2; d.fy = height / 2; }
      else { d.fx = null; d.fy = null; }
    }));

  node.on('click', (ev, d) => {
    if (d.isCenter || dragMoved) return;
    ev.stopPropagation();
    renderProfileGraphFor(d.id, d.id === graphRootId);
  });
}

// Nobody there: the head says so, and the headings of the empty sections
// below it stay away.
function setProfileLost(lost) {
  document.querySelector('.profile-body').classList.toggle('is-lost', lost);
  if (lost) document.getElementById('profileName').textContent = tr('userNotFound');
}

// The username under an English name; no line at all without one.
function showProfileUsername(username) {
  let el = document.getElementById('profileUsername');
  if (!el) {
    if (!username) return;
    el = document.createElement('div');
    el.id = 'profileUsername';
    document.getElementById('profileMeta').before(el);
  }
  el.textContent = username;
  el.hidden = !username;
}

async function loadProfileView(userId) {
  profileUserId = userId;
  document.getElementById('profileName').textContent = tr('loading');
  document.getElementById('profileMeta').textContent = '';
  showProfileUsername('');
  document.getElementById('profileLinksList').innerHTML = '';
  document.getElementById('profileDisabilityTags').innerHTML = '';
  document.getElementById('profileAvatarWrap').innerHTML = '';
  setProfileLost(false);
  document.getElementById('profileBio').style.display = 'none';
  document.getElementById('profileProjectsGrid').innerHTML = '';
  document.getElementById('profileProjectsEmpty').style.display = 'none';
  document.getElementById('profileSubmittedGrid').innerHTML = '';
  document.getElementById('profileLikedGrid').innerHTML = '';
  document.getElementById('profileCollectionsGrid').innerHTML = '';
  document.getElementById('profileSubmittedEmpty').style.display = 'none';
  document.getElementById('profileLikedEmpty').style.display = 'none';
  document.getElementById('profileFollowCounts').style.display = 'none';
  document.getElementById('profileFollowBtn').style.display = 'none';
  document.getElementById('profileReportBtn').style.display = 'none';
  document.getElementById('profileBlockBtn').style.display = 'none';
  resetProfileGraph(userId);

  const isOwner = me.id && me.id === userId;
  const [{ data: profile }, artwork, liked, collections, followCounts, isFollowing] = await Promise.all([
    fetchProfileRow(userId),
    fetchUserArtwork(userId),
    fetchLikedWeavoArt(userId),
    fetchUserCollections(userId),
    fetchFollowCounts(userId),
    (me.id && !isOwner) ? fetchIsFollowing(me.id, userId) : Promise.resolve(false),
    loadEnglishNames(),
  ]);
  if (!profile) { setProfileLost(true); return; }
  // Canonicalize the address bar to /artists/{username} once a username is
  // known — inbound links built from a raw author_id (miniAvatarEl, comment
  // bylines, etc.) still work via the id fallback in resolveProfileHandle(),
  // but the shareable URL this page settles on should be the vanity one.
  if (profile.username) history.replaceState(null, '', profileUrl(profile.username));
  const participatedProjects = await fetchParticipatedProjects(artwork, userId);

  const displayName = shownName(profile) || tr('anonymous');
  document.getElementById('profileName').textContent = displayName;
  showProfileUsername(otherName(profile));
  updateProfileMeta(profile, displayName);
  renderProfileJsonLd(profile, displayName);
  const avatarWrap = document.getElementById('profileAvatarWrap');
  if (profile.avatar_url) {
    const img = document.createElement('img'); img.className = 'profile-avatar-lg'; img.src = cdnUrl(profile.avatar_url);
    img.alt = tr('artistAvatarAlt', { name: displayName });
    avatarWrap.appendChild(img);
  } else {
    const fb = document.createElement('div'); fb.className = 'profile-avatar-fallback-lg';
    fb.textContent = displayName.charAt(0).toUpperCase();
    avatarWrap.appendChild(fb);
  }
  const joinedText = fmtJoined(profile.created_at);
  const countryLabel = profile.country_id && countryName(profile.country_id);
  document.getElementById('profileMeta').textContent = countryLabel ? `${joinedText} · ${countryLabel}` : joinedText;
  const bioEl = document.getElementById('profileBio');
  bioEl.textContent = '';
  // A blank line starts a new paragraph (the gap is css/profile.css); single
  // line breaks are kept by white-space:pre-line.
  for (const part of shownBio(profile).split(/\n\s*\n/).map(t => t.trim()).filter(Boolean)) {
    const p = document.createElement('span'); p.textContent = part; bioEl.appendChild(p);
  }
  if (bioEl.firstChild) bioEl.style.display = '';
  const tagsEl = document.getElementById('profileDisabilityTags');
  for (const key of (profile.disabilities || []).filter(k => k !== 'prefer_not_to_say' && k !== 'no_disability')) {
    const tag = document.createElement('span');
    tag.className = 'play-chip profile-disability-tag'; tag.textContent = disabilityLabel(key);
    tagsEl.appendChild(tag);
  }
  const linksEl = document.getElementById('profileLinksList');
  for (const { key, label } of LINK_PLATFORMS) {
    const url = profile.links && profile.links[key];
    const href = url ? safeHref(url) : null;
    if (!href) continue;
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'ugc nofollow noopener noreferrer';
    a.className = 'profile-link-chip'; a.textContent = label;
    linksEl.appendChild(a);
  }

  const projectsGrid = document.getElementById('profileProjectsGrid');
  if (!participatedProjects.length) document.getElementById('profileProjectsEmpty').style.display = '';
  else for (const project of participatedProjects) projectsGrid.appendChild(profileProjectCardEl(project));

  const submittedGrid = document.getElementById('profileSubmittedGrid');
  if (!artwork.length) document.getElementById('profileSubmittedEmpty').style.display = '';
  // showBoardBtn here too (not just the Liked grid below) so an owner's own
  // artwork is always addable to a collection, whether or not they've liked it.
  // "Waiting" only means a WHOLE artwork the pool has not placed; a cut
  // artwork's own row never gets a project — its pieces do.
  else for (const sub of artwork) submittedGrid.appendChild(profileArtThumbEl(sub, !sub.project_id && !sub.piece_n, isOwner));

  const likedGrid = document.getElementById('profileLikedGrid');
  if (!liked.length) document.getElementById('profileLikedEmpty').style.display = '';
  else for (const sub of liked) likedGrid.appendChild(profileArtThumbEl(sub, false, false)); // a portfolio holds one's own artworks only

  renderCollectionsSection(collections, isOwner);

  const editBtn = document.getElementById('profileEditBtn');
  editBtn.style.display = isOwner ? '' : 'none';
  editBtn.onclick = () => openEditProfileModal(profile);

  const uploadBtn = document.getElementById('profileUploadBtn');
  uploadBtn.style.display = isOwner ? '' : 'none';
  pvView = { userId, isOwner: !!isOwner, memberType: profile.member_type || '', hasArtwork: artwork.length > 0 };
  applyMemberTypeView();

  const followBtn = document.getElementById('profileFollowBtn');
  followBtn.style.display = isOwner ? 'none' : '';
  if (!isOwner) {
    followBtn.classList.toggle('following', isFollowing);
    followBtn.textContent = isFollowing ? tr('followingLabel') : tr('followLabel');
    followBtn.onclick = () => toggleUserFollow(userId, followBtn);
  }
  const reportBtn = document.getElementById('profileReportBtn');
  reportBtn.style.display = isOwner ? 'none' : '';
  reportBtn.onclick = () => openReportModal('profile', userId);
  const blockBtn = document.getElementById('profileBlockBtn');
  blockBtn.style.display = isOwner ? 'none' : '';
  if (!isOwner) {
    blockBtn.textContent = isUserBlocked(userId) ? tr('unblockLabel') : tr('blockLabel');
    blockBtn.onclick = async () => {
      await toggleUserBlock(userId, blockBtn);
      blockBtn.textContent = isUserBlocked(userId) ? tr('unblockLabel') : tr('blockLabel');
    };
  }
  document.getElementById('profileFollowingN').textContent = followCounts.following;
  document.getElementById('profileFollowersN').textContent = followCounts.followers;
  document.getElementById('profileFollowCounts').style.display = '';
  document.getElementById('profileFollowingCount').onclick = () => openFollowListModal(userId, 'following');
  document.getElementById('profileFollowersCount').onclick = () => openFollowListModal(userId, 'followers');

  renderProfileMedals(userId);
  renderProfileMedalWorks(userId);
  renderProfileColoredWorks(userId);
  renderProfileFlowers(!!isOwner);

  renderProfileGraphFor(userId, true);

  // Mobile: let the Projects / Network sections pop fullscreen (css/base.css
  // .mfs-*) — a short in-page panel is an awkward surface to pan the graph
  // or scroll the grid inside on a phone. The graph re-fits to the new size
  // on enter/exit, since renderProfileGraphFor reads the panel's live
  // dimensions (initMfsPanel guards against re-wiring on later renders).
  const graphSection = document.getElementById('profileGraphPanel').closest('.mfs-panel');
  if (graphSection) initMfsPanel(graphSection, {
    onEnter: () => renderProfileGraphFor(graphRootId, true),
    onExit: () => renderProfileGraphFor(graphRootId, true),
  });
  const projectsSection = document.getElementById('profileProjectsGrid').closest('.mfs-panel');
  if (projectsSection && participatedProjects.length) initMfsPanel(projectsSection);
}

// ---------- artist or member (supabase_member_type.sql) ----------
// A member's profile has no artworks, portfolios or campaigns to show, so
// those three sections are left out (likes, network and the rest
// stay). Someone with artworks is always shown as an artist, whatever the
// flag says, and an unknown type (SQL not applied) shows everything as
// before. On one's own member profile the upload button becomes "become an
// artist" (auth.js ensureArtist).
let pvView = null;
async function fetchProfileRow(userId) {
  const cols = 'id,username,avatar_url,bio,links,country_id,disabilities,created_at';
  // The English columns and member_type come from two SQL files, and either
  // may be missing without the other: selectProfiles sees to the first.
  const read = c => selectProfiles(c, all => sb.from('profiles').select(all).eq('id', userId).maybeSingle(), { bio: true });
  let res = await read(cols + ',member_type');
  if (res.error && isSchemaMismatchError(res.error)) res = await read(cols);
  return res;
}
function applyMemberTypeView() {
  if (!pvView) return;
  const artistView = pvView.memberType !== 'member' || pvView.hasArtwork;
  for (const id of ['profileSubmittedGrid', 'profileCollectionsGrid', 'profileProjectsGrid']) {
    const sec = document.getElementById(id)?.closest('.profile-section');
    if (sec) sec.hidden = !artistView;
  }
  // A small label next to the name: artist / member (nothing while unknown).
  const nameEl = document.getElementById('profileName');
  let badge = document.getElementById('profileTypeBadge');
  if (!badge && nameEl) {
    badge = document.createElement('span');
    badge.id = 'profileTypeBadge';
    nameEl.after(badge);
  }
  if (badge) {
    badge.hidden = !pvView.memberType;
    badge.className = 'play-chip play-ico profile-type-badge ' + (artistView ? 'butter hi-palette' : 'hi-sprout');
    badge.textContent = artistView ? tr('memberTypeArtist') : tr('memberTypeMember');
  }
  const uploadBtn = document.getElementById('profileUploadBtn');
  if (!uploadBtn.dataset.label) uploadBtn.dataset.label = uploadBtn.textContent;
  uploadBtn.dataset.owner = pvView.isOwner ? '1' : '';
  uploadBtn.textContent = (pvView.isOwner && !artistView) ? tr('becomeArtistBtn') : uploadBtn.dataset.label;
}
// Became an artist (here or from the sign-up / edit form): show the
// sections and the real upload button without reloading the page.
document.addEventListener('weavo:membertype', () => {
  if (!pvView || !pvView.isOwner) return;
  pvView.memberType = me.memberType || pvView.memberType;
  applyMemberTypeView();
});

// ---------- upload artwork (to the profile pool — not directly into a project) ----------
// Placement happens separately: runPoolMatching() (js/matching.js) is
// called right after the insert below and greedily matches every unmatched
// pool piece (this one included) against open cells across every active
// project, same as it's triggered after project creation/reshape/removal.
const artPicker = setupPicker('art-picker');
document.getElementById('profileUploadBtn').onclick = async () => {
  if (!me.id) { openAuthModal(); return; }
  // A member is offered to become an artist first (auth.js); declining
  // leaves the form closed.
  if (typeof ensureArtist === 'function' && !(await ensureArtist())) return;
  artPicker.reset();
  document.getElementById('ua-title').value = '';
  document.getElementById('ua-material').value = '';
  // Year-only field (stored as YYYY-01-01 — see artYearToDate in common.js).
  // Can't be a future year, same bound as the DB's art_completed_date check.
  document.getElementById('ua-completed').max = new Date().getFullYear();
  document.getElementById('ua-completed').value = '';
  document.getElementById('ua-desc').value = '';
  document.getElementById('ua-error').textContent = '';
  prefillUploadProcess();
  document.getElementById('upload-art-modal').classList.add('open');
};
// "Process story" (supabase_mosaic_art_process.sql): how the artist works
// rarely changes between artworks, so the field starts with the text of
// their most recent artwork that has one. Read from that artwork rather
// than kept anywhere else, so it follows them across devices and an edit
// in the lightbox is what the next upload sees. The same read tells us
// whether the column exists — until the SQL runs the field stays hidden.
let uaProcessSeq = 0;
async function prefillUploadProcess() {
  const row = document.getElementById('ua-process-row');
  const input = document.getElementById('ua-process');
  const note = document.getElementById('ua-process-note');
  if (!row || !input) return;
  const seq = ++uaProcessSeq;
  input.value = '';
  input.dataset.touched = '';
  if (note) note.hidden = true;
  const { data, error } = await sb.from('mosaic_submissions').select('art_process')
    .eq('author_id', me.id).is('parent_id', null).not('art_process', 'is', null)
    .order('created_at', { ascending: false }).limit(1);
  if (seq !== uaProcessSeq) return;   // the dialog was reopened meanwhile
  if (error) {
    // Missing column: stay hidden. Any other failure: stay hidden too —
    // showing it without knowing the column exists could fail the insert.
    if (!isSchemaMismatchError(error)) console.error('process story prefill error:', error);
    return;
  }
  row.hidden = false;
  const last = data && data[0] && data[0].art_process;
  // Never overwrite what the artist has already started typing.
  if (last && !input.dataset.touched && !input.value) {
    input.value = last;
    if (note) { note.textContent = tr('artProcessPrefilled'); note.hidden = false; }
  }
}
document.getElementById('ua-process')?.addEventListener('input', e => { e.target.dataset.touched = '1'; });
function closeUploadArtModal() { document.getElementById('upload-art-modal').classList.remove('open'); }
document.getElementById('ua-cancel').onclick = closeUploadArtModal;
document.getElementById('upload-art-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeUploadArtModal(); });
document.getElementById('ua-submit').onclick = async () => {
  const file = artPicker.getFile();
  const errorEl = document.getElementById('ua-error');
  if (!file) { errorEl.textContent = tr('addImageFirst'); return; }
  // A title is required (2026-10-01): it names the artwork everywhere it is
  // shown — lightbox, exhibition hall, notifications, push titles.
  const titleEl = document.getElementById('ua-title');
  if (!titleEl.value.trim()) { errorEl.textContent = tr('titleRequired'); titleEl.focus(); return; }
  // The portfolio-link field was taken off the form (2026-10-01); the
  // column stays and the artwork edit dialog can still set it.
  const link = '';
  const completedYear = artYearToDate(document.getElementById('ua-completed').value);
  if (completedYear.error) { errorEl.textContent = completedYear.error; return; }
  errorEl.textContent = '';
  const meta = {
    title: document.getElementById('ua-title').value.trim(),
    material: document.getElementById('ua-material').value.trim(),
    completedDate: completedYear.date,
    description: document.getElementById('ua-desc').value.trim(),
    // Only while the field is shown, i.e. once the column is known to exist.
    process: document.getElementById('ua-process-row')?.hidden === false
      ? document.getElementById('ua-process').value.trim() : '',
    link
  };
  const visChoice = document.querySelector('input[name="ua-visibility"]:checked');
  const isPublic = !(visChoice && visChoice.value === 'private');
  const btn = document.getElementById('ua-submit');
  btn.disabled = true;
  if (!isPublic) {
    // supabase_portfolios.sql not applied yet: say so BEFORE the file goes
    // up — quietly uploading it as public would be the one thing the artist
    // asked not to happen.
    const { error: probe } = await sb.from('mosaic_submissions').select('id,is_public').limit(1);
    if (probe && isSchemaMismatchError(probe)) { errorEl.textContent = tr('privateUploadUnavailable'); btn.disabled = false; return; }
  }
  toast(tr('uploadingToast'));
  try {
    const previewImg = await loadImageEl(artPicker.getPreviewEl().src);
    const avg = imageAverageColor(previewImg);
    const uploaded = await uploadArtworkImage(file);
    if (!uploaded.url) return;

    const row = {
      author_id: me.id, author_name: me.username || tr('anonymous'), author_avatar_url: me.avatar || null,
      image_url: uploaded.url, thumb_url: uploaded.thumbUrl,
      avg_r: avg.r, avg_g: avg.g, avg_b: avg.b,
      art_title: meta.title || null, art_material: meta.material || null, art_completed_date: meta.completedDate,
      art_description: meta.description || null, art_link: meta.link || null
    };
    if (meta.process) row.art_process = meta.process;
    if (!isPublic) row.is_public = false;   // the default is public; only say otherwise
    // Optional columns, each from its own SQL file — micro_thumb
    // (supabase_mosaic_micro_thumbs.sql), display_url
    // (supabase_mosaic_display_image.sql). The lightbox finds the display
    // file by its path either way; the column only lets the admin page count.
    const extras = {};
    if (uploaded.microThumb) extras.micro_thumb = uploaded.microThumb;
    if (uploaded.displayUrl) extras.display_url = uploaded.displayUrl;
    const hasExtras = Object.keys(extras).length > 0;
    let { data: inserted, error: insErr } = await sb.from('mosaic_submissions')
      .insert(hasExtras ? { ...row, ...extras } : row).select('id').single();
    if (insErr && hasExtras && extras.display_url && isSchemaMismatchError(insErr)) {
      // supabase_mosaic_display_image.sql not applied yet — keep micro_thumb.
      delete extras.display_url;
      ({ data: inserted, error: insErr } = await sb.from('mosaic_submissions').insert({ ...row, ...extras }).select('id').single());
    }
    if (insErr && hasExtras && isSchemaMismatchError(insErr)) {
      // supabase_mosaic_micro_thumbs.sql not applied yet — insert without it.
      ({ data: inserted, error: insErr } = await sb.from('mosaic_submissions').insert(row).select('id').single());
    }
    if (insErr || !inserted) {
      console.error('profile artwork insert error:', insErr);
      toast(insErr && insErr.code === 'RATE1' ? tr('uploadRateLimited') : tr('couldNotSubmitRetry'));
      return;
    }

    closeUploadArtModal();
    if (isPublic) toast(tr('findingBestSpot'));
    // Cut into pieces first (supabase_mosaic_pieces.sql) — the pieces are
    // what the pass below places. Only while that file is missing is the
    // artwork itself matched, whole, as before. A private artwork is cut
    // too (its pieces inherit the flag and wait, unplaced, until it is
    // made public — supabase_portfolios.sql A2/A3).
    const pieces = typeof makeArtworkPieces === 'function' ? await makeArtworkPieces(inserted.id, previewImg) : { missing: true };
    if (pieces.error) toast(tr('piecesFailed'));
    if (!isPublic) {
      // No board (a board is a small copy of the picture) and no matching
      // pass — nothing of a private artwork goes anywhere public.
      toast(tr('artworkPrivateSavedToast'));
      return;
    }
    // The colour-by-number board, from the same preview image. Never blocks
    // the upload: the admin page can make it later (supabase_pixel_game.sql).
    if (typeof makePixelBoardFor === 'function') {
      makePixelBoardFor(inserted.id, previewImg).catch(e => console.error('pixel board failed:', e));
    }
    const assignments = await runPoolMatching();
    if (pieces.count) {
      const placed = assignments.filter(a => a.parent_id === inserted.id).length;
      toast(placed ? tr('artworkPiecesPlacedToast', { placed, total: pieces.count }) : tr('artworkPiecesPooledToast'));
    } else {
      const matched = assignments.some(a => a.submission_id === inserted.id);
      toast(matched ? tr('artworkMatchedToast') : tr('artworkPooledToast'));
    }
  } finally {
    btn.disabled = false;
    if (profileUserId) loadProfileView(profileUserId);
  }
};

window.onSubmissionDeleted = () => { if (profileUserId) loadProfileView(profileUserId); };
window.onSubmissionUpdated = () => { if (profileUserId) loadProfileView(profileUserId); };
window.onProfileSaved = () => { if (profileUserId) loadProfileView(profileUserId); };

// The /artists/{handle} route accepts either a real user id (links built
// from a submission/comment's author_id) or a username slug (the profile's
// own canonical URL) — try it as a username first (case-insensitive, matches
// the profiles_username_key unique index), then fall back to treating it as
// a raw id so pre-username links keep resolving.
async function resolveProfileHandle(handle) {
  const { data } = await sb.from('profiles').select('id').ilike('username', handle).maybeSingle();
  return (data && data.id) || handle;
}

authReady.then(async () => {
  // Captured before loadProfileView() — it canonicalizes the URL via
  // replaceState, which drops the fragment.
  const wantUpload = location.hash === '#upload';
  const wantNewCollection = location.hash === '#new-portfolio' || location.hash === '#new-collection';
  const requested = routeParam('artists', 'user');
  const handle = requested || me.id;
  if (!handle) { setProfileLost(true); return; }
  const userId = await resolveProfileHandle(handle);
  await loadProfileView(userId);
  // Deep link from the homepage's "Upload Artwork" button.
  if (wantUpload && me.id && userId === me.id) document.getElementById('profileUploadBtn').click();
  // Deep link from the portfolios directory's "create a portfolio" banner.
  if (wantNewCollection && me.id && userId === me.id) document.getElementById('newCollectionBtn').click();
});
