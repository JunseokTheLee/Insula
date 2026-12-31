// Portfolio page (/{lang}/portfolios/{id}) — an artist's own artworks, in
// the order they chose, on cream and paper: a sheet with the cover, a
// grid / masonry / story layout, a slideshow, a copy-link button, and the
// owner's tools (details, add artworks, reorder, cover, delete). The share
// card the owner's browser renders here is what social apps unfurl
// (functions/{lang}/portfolios/[id].js reads preview_image_url).
// Reads the id from the URL. Needs sb, me, tr, common.js, color-engine.js,
// auth.js and lightbox.js already loaded.
"use strict";

let pf = null;            // the portfolio row
let pfOwner = null;       // its owner's profile row
let pfItems = [];         // [{submission_id, added_at, position, mosaic_submissions}] in display order
let pfEditMode = false;
let pfCardTimer = null;
let pfLoadToken = 0;

const PF_LAYOUTS = ['grid', 'masonry', 'story'];
const PF_ITEM_COLS = 'submission_id,added_at,position,mosaic_submissions(' + ARTWORK_ROW_COLS + ',is_public)';

// ---------- data ----------
// The artist as this page's language shows them: English name and bio on
// the English page. An old common.js may still be cached beside this file
// for a moment after a deploy; the username then does.
function pfArtistName() {
  return (typeof shownName === 'function' ? shownName(pfOwner) : pfOwner && pfOwner.username) || tr('anonymous');
}
function pfArtistBio() {
  return (typeof shownBio === 'function' ? shownBio(pfOwner) : pfOwner && pfOwner.bio) || '';
}
function fetchPfOwner(id) {
  const cols = 'id,username,avatar_url,bio';
  const build = c => sb.from('profiles').select(c).eq('id', id).maybeSingle();
  return typeof selectProfiles === 'function' ? selectProfiles(cols, build, { bio: true }) : build(cols);
}
// Newer columns (supabase_portfolios.sql) are asked for first and dropped
// while that file is not applied — the page then behaves like the old one.
function fetchPortfolio(id) {
  return queryWithOptional(on => {
    const itemCols = 'submission_id,added_at'
      + (on.has('order') ? ',position' : '')
      + ',mosaic_submissions(' + ARTWORK_ROW_COLS + (on.has('visibility') ? ',is_public' : '') + ')';
    const cols = 'id,owner_id,title,description,is_public,is_published,published_at,created_at'
      + (on.has('portfolio') ? ',layout,cover_submission_id,preview_image_url' : '')
      + ',mosaic_collection_items(' + itemCols + ')';
    return sb.from('mosaic_collections').select(cols).eq('id', id).maybeSingle();
  }, { portfolio: ['layout', 'cover_submission_id', 'preview_image_url'], order: ['position'], visibility: ['is_public'] });
}
function sortItems(items) {
  return items.filter(i => i.mosaic_submissions).sort((a, b) => {
    const pa = a.position == null ? Infinity : a.position, pb = b.position == null ? Infinity : b.position;
    if (pa !== pb) return pa - pb;
    return new Date(b.added_at) - new Date(a.added_at);
  });
}
function pfVisibility(c) {
  if (!c.is_public) return 'private';
  return c.is_published ? 'public' : 'link';
}
function pfCoverSub() {
  const hit = pf.cover_submission_id && pfItems.find(i => i.submission_id === pf.cover_submission_id);
  return (hit || pfItems[0] || {}).mosaic_submissions || null;
}
function isPfOwner() { return !!(pf && me.id && me.id === pf.owner_id); }
function pfUrl() { return `${location.origin}${portfolioUrl(pf.id)}`; }
function pfLayout() { return PF_LAYOUTS.includes(pf.layout) ? pf.layout : 'grid'; }

// ---------- accent colour from the cover ----------
function accentFromRgb(r, g, b) {
  // The cover's average made into the pale tape that holds the pictures on
  // the page: the hue is kept, the rest is a pastel. Never for lettering —
  // it would not be read on cream.
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    const rr = r / 255, gg = g / 255, bb = b / 255;
    if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6;
    else if (max === gg) h = ((bb - rr) / d + 2) / 6;
    else h = ((rr - gg) / d + 4) / 6;
  }
  // A cover with no colour of its own gets the site's coral tape, not the
  // red that hue 0 would mean.
  if (s < .04) return '#ffcbbe';
  s = Math.max(.45, Math.min(.8, s));
  return `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% 80%)`;
}
function applyAccentFrom(img) {
  try {
    const c = imageAverageColor(img);
    if (c) document.body.style.setProperty('--pf-accent', accentFromRgb(c.r, c.g, c.b));
  } catch (e) { /* cross-origin picture: keep the default accent */ }
}

// ---------- meta ----------
function pfDescription() {
  if (pf.description) return pf.description.slice(0, 300);
  const name = pfArtistName();
  return tr('pfMetaDescFallback', { name, n: pfItems.length });
}
function updatePortfolioMeta() {
  const name = pfArtistName();
  const title = `${pf.title} — ${name} | Weavo`;
  const cover = pfCoverSub();
  const meta = { title, description: pfDescription(), canonical: pfUrl() };
  if (pf.preview_image_url) Object.assign(meta, { image: pf.preview_image_url, imageWidth: 1200, imageHeight: 630 });
  else if (cover) meta.image = cover.image_url;
  updatePageMeta(meta);
  // A link-only portfolio is reachable, not listed — not for search engines
  // either (the Function does the same server-side).
  if (typeof setRobotsNoindex === 'function') setRobotsNoindex(pfVisibility(pf) !== 'public');
  const url = pfUrl();
  const works = pfItems.slice(0, 12).map(i => i.mosaic_submissions).map(s => ({
    '@type': 'VisualArtwork', name: s.art_title || tr('untitledArtwork'),
    url: `${location.origin}${artworkUrl(s.id)}`, image: s.image_url,
  }));
  const data = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: pf.title, url,
    creator: { '@type': 'Person', name, url: `${location.origin}${profileUrl(pfOwner && pfOwner.username ? pfOwner.username : pf.owner_id)}` },
    ...(pf.description ? { description: pf.description } : {}),
    ...(cover ? { image: pf.preview_image_url || cover.image_url } : {}),
    ...(works.length ? { hasPart: works } : {}),
  };
  injectJsonLd([data]);
}

// ---------- hero ----------
function renderHero() {
  const vis = pfVisibility(pf);
  const name = pfArtistName();
  document.getElementById('pfTitle').textContent = pf.title;
  document.getElementById('pfDesc').textContent = pf.description || '';
  document.getElementById('pfCount').textContent = collectionItemCountText(pfItems.length);
  const badge = document.getElementById('pfVisBadge');
  badge.textContent = vis === 'link' ? tr('pfLinkOnlyBadge') : vis === 'private' ? tr('privateBadge') : '';
  badge.hidden = vis === 'public';

  const artist = document.getElementById('pfArtist');
  artist.innerHTML = '';
  artist.appendChild(miniAvatarEl(name, pfOwner && pfOwner.avatar_url, (pfOwner && pfOwner.username) || pf.owner_id));
  const text = document.createElement('div'); text.className = 'pf-artist-text';
  const link = document.createElement('a');
  link.className = 'pf-artist-name'; link.href = profileUrl((pfOwner && pfOwner.username) || pf.owner_id); link.textContent = name;
  text.appendChild(link);
  const about = pfArtistBio();
  if (about) { const bio = document.createElement('div'); bio.className = 'pf-artist-bio'; bio.textContent = about; text.appendChild(bio); }
  artist.appendChild(text);
  if (pf.owner_id && me.id !== pf.owner_id) {
    const follow = document.createElement('button');
    follow.type = 'button'; follow.className = 'h-btn small pink pf-follow'; follow.textContent = tr('followLabel');
    follow.onclick = () => toggleUserFollow(pf.owner_id, follow);
    artist.appendChild(follow);
    if (me.id) fetchIsFollowing(me.id, pf.owner_id).then(on => {
      follow.classList.toggle('following', on);
      follow.textContent = on ? tr('followingLabel') : tr('followLabel');
    });
  }

  const cover = pfCoverSub();
  const coverEl = document.getElementById('pfCover');
  coverEl.innerHTML = '';
  if (cover) {
    const src = cdnUrl(cover.thumb_url || cover.image_url);
    const img = document.createElement('img');
    img.alt = cover.art_title ? tr('artworkThumbAlt', { title: cover.art_title, name }) : '';
    img.src = src;
    img.addEventListener('load', () => applyAccentFrom(img), { once: true });
    coverEl.appendChild(img);
    coverEl.onclick = () => openLightbox(cover);
  } else {
    document.body.style.removeProperty('--pf-accent');
  }
}

// ---------- works ----------
let pfObserver = null;
function itemEl(item, index) {
  const sub = item.mosaic_submissions;
  const el = document.createElement('a');
  el.className = 'pf-item';
  el.href = artworkUrl(sub.id);
  el.dataset.id = sub.id;
  el.style.setProperty('--pf-late', `${Math.min(index % 12, 8) * 45}ms`);
  const img = document.createElement('img');
  img.loading = index < 8 ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.src = cdnUrl(pfLayout() === 'story' ? (sub.image_url || sub.thumb_url) : (sub.thumb_url || sub.image_url));
  const by = CURRENT_LANG === 'en' && pfOwner && sub.author_id === pf.owner_id ? pfArtistName() : sub.author_name || tr('anonymous');
  img.alt = sub.art_title ? tr('artworkThumbAlt', { title: sub.art_title, name: by }) : '';
  el.appendChild(img);
  const marks = document.createElement('span'); marks.className = 'pf-marks';
  const mark = (cls, text) => { const m = document.createElement('span'); m.className = 'play-chip ' + cls; m.textContent = text; marks.appendChild(m); };
  if (sub.is_public === false && isPfOwner()) mark('pf-private-dot', tr('privateBadge'));
  if (pfEditMode && pf.cover_submission_id === sub.id) mark('pf-cover-dot', tr('pfCoverBadge'));
  if (marks.childElementCount) el.appendChild(marks);
  const cap = document.createElement('div'); cap.className = 'pf-item-cap';
  const title = document.createElement('div'); title.className = 'pf-item-title'; title.textContent = sub.art_title || tr('untitledArtwork');
  const meta = document.createElement('div'); meta.className = 'pf-item-meta';
  meta.textContent = [sub.art_material || null, sub.art_completed_date ? fmtCompletedYear(sub.art_completed_date) : null].filter(Boolean).join(' · ');
  const desc = document.createElement('div'); desc.className = 'pf-item-desc'; desc.textContent = sub.art_description || '';
  cap.append(title, meta, desc);
  el.appendChild(cap);
  if (isPfOwner()) el.appendChild(itemToolsEl(item, index));
  interceptClick(el, () => openLightbox(sub));
  if (typeof warmLightbox === 'function') warmLightbox(el, sub);
  return el;
}
function itemToolsEl(item, index) {
  const wrap = document.createElement('div'); wrap.className = 'pf-item-tools';
  const mk = (sticker, title, onClick, cls) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'h-round pf-tool' + (cls ? ' ' + cls : ''); b.title = title;
    const ico = document.createElement('span'); ico.className = 'hi ' + sticker; ico.setAttribute('aria-hidden', 'true'); b.appendChild(ico);
    b.setAttribute('aria-label', title);
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); onClick(b); };
    return b;
  };
  const up = mk('hi-back pf-turn-up', tr('pfMoveUp'), () => moveItem(index, -1));
  const down = mk('hi-back pf-turn-down', tr('pfMoveDown'), () => moveItem(index, 1));
  up.disabled = index === 0; down.disabled = index === pfItems.length - 1;
  const cover = mk('hi-sparkle', tr('pfSetCover'), () => setCover(item.submission_id), pf.cover_submission_id === item.submission_id ? 'active' : '');
  const remove = mk('hi-close', tr('removeFromCollection'), () => removeItem(item), 'danger');
  wrap.append(up, down, cover, remove);
  return wrap;
}
function renderWorks() {
  const works = document.getElementById('pfWorks');
  works.dataset.layout = pfLayout();
  works.classList.toggle('pf-edit', pfEditMode);
  const list = document.getElementById('pfItems');
  list.innerHTML = '';
  pfItems.forEach((item, i) => list.appendChild(itemEl(item, i)));
  const empty = document.getElementById('pfEmpty');
  empty.hidden = pfItems.length > 0;
  document.getElementById('pfEmptyText').textContent = isPfOwner() ? tr('pfEmptyOwner') : tr('pfEmptyVisitor');
  document.getElementById('pfEmptyAdd').hidden = !isPfOwner();
  document.getElementById('pfSlideshowBtn').disabled = pfItems.length === 0;
  const hallBtn = document.getElementById('pfHallBtn');
  hallBtn.hidden = !hallSupported();
  hallBtn.disabled = pfItems.length === 0;
  document.querySelectorAll('#pfLayouts button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.layout === pfLayout())));
  document.getElementById('pfLayouts').hidden = !isPfOwner();
  revealItems();
}
let pfRevealedOnce = false;
function revealItems() {
  const items = [...document.querySelectorAll('.pf-item')];
  if (pfObserver) pfObserver.disconnect();
  // The entrance plays once per page; a re-render while arranging or
  // toggling a tool must not fade everything out and in again.
  if (pfRevealedOnce) { items.forEach(el => el.classList.add('in')); return; }
  pfRevealedOnce = true;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(el => el.classList.add('in'));
    return;
  }
  pfObserver = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); pfObserver.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  items.forEach(el => pfObserver.observe(el));
  // Belt and braces: whatever the observer does (a background tab gets no
  // frames, and a very old browser gets none of this), nothing stays
  // invisible for long.
  const obs = pfObserver;
  setTimeout(() => { if (pfObserver === obs) items.forEach(el => el.classList.add('in')); }, 2500);
}

// ---------- owner: order / cover / remove / add ----------
// The whole order in one call (reorder_portfolio_items, supabase_portfolios.sql
// B3). While that function is not applied, one small update per row: the
// browser may set `position` (and only that) on its own rows. Not an
// upsert — PostgREST rewrites every payload column on conflict, key
// columns included, which the column grant rightly does not allow.
async function persistOrder() {
  pfItems.forEach((it, i) => { it.position = i; });
  const ids = pfItems.map(it => it.submission_id);
  let { error } = await sb.rpc('reorder_portfolio_items', { p_collection_id: pf.id, p_submission_ids: ids });
  if (error && isSchemaMismatchError(error)) {
    const results = await Promise.all(pfItems.map(it =>
      sb.from('mosaic_collection_items').update({ position: it.position }).eq('collection_id', pf.id).eq('submission_id', it.submission_id)));
    error = (results.find(r => r.error) || {}).error || null;
  }
  if (error) { console.error('save portfolio order error:', error); toast(isSchemaMismatchError(error) ? tr('pfOrderUnavailable') : tr('couldNotUpdateCollection')); }
  scheduleShareCard();
}
function moveItem(index, dir) {
  const j = index + dir;
  if (j < 0 || j >= pfItems.length) return;
  [pfItems[index], pfItems[j]] = [pfItems[j], pfItems[index]];
  renderWorks();
  persistOrder();
}
async function setCover(submissionId) {
  const { error } = await sb.from('mosaic_collections').update({ cover_submission_id: submissionId }).eq('id', pf.id);
  if (error) { console.error('set cover error:', error); toast(isSchemaMismatchError(error) ? tr('pfOrderUnavailable') : tr('couldNotUpdateCollection')); return; }
  pf.cover_submission_id = submissionId;
  toast(tr('pfCoverSet'));
  renderHero(); renderWorks();
  scheduleShareCard();
}
async function removeItem(item) {
  const { error } = await sb.from('mosaic_collection_items').delete().eq('collection_id', pf.id).eq('submission_id', item.submission_id);
  if (error) { console.error('remove portfolio item error:', error); toast(tr('couldNotUpdateCollection')); return; }
  pfItems = pfItems.filter(i => i !== item);
  if (pf.cover_submission_id === item.submission_id) pf.cover_submission_id = null;
  renderHero(); renderWorks(); updatePortfolioMeta();
  scheduleShareCard();
}
async function openAddModal() {
  const list = document.getElementById('pf-add-list');
  const empty = document.getElementById('pf-add-empty');
  list.innerHTML = `<div class="empty-note" style="padding:20px;">${tr('loading')}</div>`;
  empty.style.display = 'none';
  document.getElementById('pf-add-modal').classList.add('open');
  // Own artworks only (supabase_portfolios.sql B2) — private ones included,
  // marked, because a portfolio is exactly where a private artwork is shown.
  const { data, error } = await fetchOwnArtworkRows(me.id);
  list.innerHTML = '';
  if (error) { console.error('load own artworks error:', error); toast(tr('couldNotLoadArtworks')); return; }
  const rows = data || [];
  empty.style.display = rows.length ? 'none' : '';
  for (const sub of rows) list.appendChild(pickRowEl(sub));
}
function pickRowEl(sub) {
  const row = document.createElement('label');
  row.className = 'pf-pick-row';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = pfItems.some(i => i.submission_id === sub.id);
  check.onchange = async () => {
    check.disabled = true;
    if (check.checked) {
      const { error } = await sb.from('mosaic_collection_items').insert({ collection_id: pf.id, submission_id: sub.id, position: pfItems.length });
      let err = error;
      if (err && isSchemaMismatchError(err)) ({ error: err } = await sb.from('mosaic_collection_items').insert({ collection_id: pf.id, submission_id: sub.id }));
      check.disabled = false;
      if (err) { console.error('add portfolio item error:', err); toast(tr('couldNotUpdateCollection')); check.checked = false; return; }
      pfItems.push({ submission_id: sub.id, added_at: new Date().toISOString(), position: pfItems.length, mosaic_submissions: sub });
    } else {
      const { error } = await sb.from('mosaic_collection_items').delete().eq('collection_id', pf.id).eq('submission_id', sub.id);
      check.disabled = false;
      if (error) { console.error('remove portfolio item error:', error); toast(tr('couldNotUpdateCollection')); check.checked = true; return; }
      pfItems = pfItems.filter(i => i.submission_id !== sub.id);
      if (pf.cover_submission_id === sub.id) pf.cover_submission_id = null;
    }
    renderHero(); renderWorks(); updatePortfolioMeta();
    scheduleShareCard();
  };
  const img = document.createElement('img'); img.src = cdnUrl(sub.thumb_url || sub.image_url); img.alt = '';
  const name = document.createElement('span'); name.className = 'pf-pick-name'; name.textContent = sub.art_title || tr('untitledArtwork');
  row.append(check, img, name);
  if (sub.is_public === false) { const lock = document.createElement('span'); lock.className = 'pf-pick-lock'; lock.textContent = tr('privateBadge'); row.appendChild(lock); }
  return row;
}
function closeAddModal() { document.getElementById('pf-add-modal').classList.remove('open'); }

// ---------- owner: details / visibility / layout / delete ----------
function openEditModal() {
  document.getElementById('pe-title').value = pf.title;
  document.getElementById('pe-desc').value = pf.description || '';
  document.getElementById('pe-visibility').value = pfVisibility(pf);
  document.getElementById('pe-layout').value = pfLayout();
  document.getElementById('pe-error').textContent = '';
  syncVisibilityHint();
  document.getElementById('pf-edit-modal').classList.add('open');
}
function closeEditModal() { document.getElementById('pf-edit-modal').classList.remove('open'); }
function syncVisibilityHint() {
  const v = document.getElementById('pe-visibility').value;
  document.getElementById('pe-vis-hint').textContent = tr(v === 'public' ? 'pfVisPublicHint' : v === 'link' ? 'pfVisLinkHint' : 'pfVisPrivateHint');
}
async function saveEdit() {
  const title = document.getElementById('pe-title').value.trim();
  const errorEl = document.getElementById('pe-error');
  if (!title) { errorEl.textContent = tr('titleRequired'); return; }
  errorEl.textContent = '';
  const vis = document.getElementById('pe-visibility').value;
  const patch = {
    title,
    description: document.getElementById('pe-desc').value.trim() || null,
    is_public: vis !== 'private',
    is_published: vis === 'public',
    layout: document.getElementById('pe-layout').value,
  };
  if (vis === 'public' && !pf.is_published) patch.published_at = new Date().toISOString();
  const btn = document.getElementById('pe-submit');
  btn.disabled = true;
  let { error } = await sb.from('mosaic_collections').update(patch).eq('id', pf.id);
  if (error && isSchemaMismatchError(error)) {
    // supabase_portfolios.sql not applied yet: everything but the layout.
    const { layout, ...rest } = patch;
    ({ error } = await sb.from('mosaic_collections').update(rest).eq('id', pf.id));
  }
  btn.disabled = false;
  if (error) { console.error('update portfolio error:', error); errorEl.textContent = tr('couldNotCreateCollectionMsg', { msg: error.message }); return; }
  Object.assign(pf, patch);
  closeEditModal();
  toast(tr('pfUpdatedToast'));
  renderHero(); renderWorks(); updatePortfolioMeta(); applyOwnerUI();
  scheduleShareCard();
}
async function deletePortfolio() {
  const proceed = await confirmDialog(tr('deleteCollectionMessage'), { title: tr('deleteCollectionTitle'), okLabel: tr('deleteLabel') });
  if (!proceed) return;
  const { error } = await sb.from('mosaic_collections').delete().eq('id', pf.id);
  if (error) { console.error('delete portfolio error:', error); toast(tr('couldNotDeleteCollection')); return; }
  toast(tr('collectionDeletedToast'));
  location.href = profileUrl((pfOwner && pfOwner.username) || pf.owner_id);
}
function setEditMode(on) {
  pfEditMode = on;
  const btn = document.getElementById('pfArrangeBtn');
  btn.classList.toggle('on', on);
  btn.querySelector('.txt').textContent = on ? tr('pfDoneArranging') : tr('pfArrange');
  renderWorks();
}
function applyOwnerUI() {
  const owner = isPfOwner();
  document.getElementById('pfOwnerTools').hidden = !owner;
  if (!owner && pfEditMode) pfEditMode = false;
  renderWorks();
}

// ---------- share ----------
async function sharePortfolio() {
  const url = pfUrl();
  const name = pfArtistName();
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (coarse && navigator.share) {
    try { await navigator.share({ title: `${pf.title} — ${name}`, url }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(tr('linkCopied'));
  } catch (err) {
    console.error('copy link error:', err);
    window.prompt(tr('pfCopyLinkManual'), url);
  }
}

// ---------- share card (1200×630, rendered here, read by the Function) ----------
// Re-drawn a moment after anything it shows changes — title, cover, count —
// and only by the owner, only when there is something to show. Failures are
// logged, never shown: the page then keeps the cover picture as its og:image.
function scheduleShareCard() {
  if (!isPfOwner() || !pfItems.length || pfVisibility(pf) === 'private') return;
  clearTimeout(pfCardTimer);
  pfCardTimer = setTimeout(() => renderShareCard().catch(e => console.error('portfolio share card failed:', e)), 1500);
}
function loadCardImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  const push = () => { if (line) lines.push(line); line = ''; };
  for (const word of words) {
    let candidate = line ? line + ' ' + word : word;
    if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
    if (line) { push(); candidate = word; }
    // A single word longer than the line (Korean titles have no spaces): cut it.
    while (ctx.measureText(candidate).width > maxWidth && candidate.length > 1) {
      let cut = candidate.length;
      while (cut > 1 && ctx.measureText(candidate.slice(0, cut)).width > maxWidth) cut--;
      lines.push(candidate.slice(0, cut));
      candidate = candidate.slice(cut);
      if (lines.length >= maxLines) break;
    }
    line = candidate;
    if (lines.length >= maxLines) break;
  }
  push();
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (ctx.measureText(last + '…').width > maxWidth && last.length > 1) last = last.slice(0, -1);
    lines[maxLines - 1] = last + '…';
  }
  return lines;
}
// The page's own look on a card: cream, a dashed seam, the cover taped on as
// a paper print — whole, never cropped — and the words in the round lettering.
async function paintShareCard(cover) {
  const W = 1200, H = 630;
  const img = await loadCardImage(cdnUrl(cover.thumb_url || cover.image_url));
  // Both languages' pages unfurl this one card, so it keeps the username.
  const name = (pfOwner && pfOwner.username) || tr('anonymous');
  const eyebrow = tr('pfCardEyebrow'), count = collectionItemCountText(pfItems.length), site = 'weavo.art';
  // Jua arrives in slices, each fetched for the letters asked for: ask for
  // these. A slow or blocked font server must not hold the card up.
  if (document.fonts && document.fonts.load) {
    const wait = new Promise(resolve => setTimeout(resolve, 4000));
    await Promise.race([document.fonts.load("400 40px 'Jua'", pf.title + name + eyebrow + count + site + '…').catch(() => {}), wait]);
  }
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const accent = getComputedStyle(document.body).getPropertyValue('--pf-accent').trim() || '#ffcbbe';
  const ink = '#5a3f30', ink2 = '#86664f';
  const font = "'Jua','Pretendard','Noto Sans KR','Segoe UI',-apple-system,Roboto,Helvetica,Arial,sans-serif";
  ctx.fillStyle = '#fff6e3'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e6cfa6'; ctx.lineWidth = 3; ctx.setLineDash([13, 10]); ctx.lineCap = 'round';
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 34); ctx.stroke(); ctx.setLineDash([]);
  // the cover: a paper print, a little askew, held by a strip of tape
  const mat = 17, k = Math.min(472 / img.naturalWidth, 446 / img.naturalHeight);
  const pw = img.naturalWidth * k, ph = img.naturalHeight * k;
  ctx.save();
  ctx.translate(332, H / 2 + 6); ctx.rotate(-1.6 * Math.PI / 180);
  ctx.shadowColor = 'rgba(122,80,38,.24)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14;
  roundRectPath(ctx, -pw / 2 - mat, -ph / 2 - mat, pw + mat * 2, ph + mat * 2, 9); ctx.fillStyle = '#fffefb'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph);
  ctx.translate(0, -ph / 2 - mat); ctx.rotate(-1.4 * Math.PI / 180);
  ctx.fillStyle = accent; ctx.fillRect(-62, -17, 124, 34);
  ctx.restore();
  // words, set around the middle of the card
  const x = 652, maxW = W - x - 76;
  let size = 84;
  ctx.font = `400 ${size}px ${font}`;
  let lines = wrapLines(ctx, pf.title, maxW, 3);
  // The fewer the words, the larger they are.
  if (lines.length > 1) { size = 64; ctx.font = `400 ${size}px ${font}`; lines = wrapLines(ctx, pf.title, maxW, 3); }
  if (lines.length > 2) { size = 52; ctx.font = `400 ${size}px ${font}`; lines = wrapLines(ctx, pf.title, maxW, 3); }
  const step = Math.round(size * 1.2);
  let y = Math.round((H - (44 + 26 + step * lines.length + 92)) / 2);
  ctx.textBaseline = 'middle';
  ctx.font = `400 22px ${font}`;
  const chipW = ctx.measureText(eyebrow).width + 40;
  roundRectPath(ctx, x, y, chipW, 44, 22); ctx.fillStyle = '#ffd97a'; ctx.fill();
  ctx.fillStyle = ink; ctx.fillText(eyebrow, x + 20, y + 23);
  y += 44 + 26;
  ctx.font = `400 ${size}px ${font}`;
  for (const line of lines) { ctx.fillText(line, x, y + step / 2); y += step; }
  ctx.font = `400 32px ${font}`;
  ctx.fillText(wrapLines(ctx, name, maxW, 1)[0] || name, x, y + 32);
  ctx.fillStyle = ink2; ctx.font = `400 25px ${font}`;
  ctx.fillText(count, x, y + 74);
  ctx.textAlign = 'right'; ctx.fillText(site, W - 62, H - 62); ctx.textAlign = 'left';
  return canvas;
}
async function renderShareCard() {
  const cover = pfCoverSub();
  if (!cover || !isPfOwner()) return;
  const canvas = await paintShareCard(cover);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) return;
  const url = await uploadImage(new File([blob], `portfolio-${pf.id}-card.jpg`, { type: 'image/jpeg' }));
  if (!url) return;
  const { error } = await sb.from('mosaic_collections').update({ preview_image_url: url }).eq('id', pf.id);
  if (error) { if (!isSchemaMismatchError(error)) console.error('save share card url error:', error); return; }
  pf.preview_image_url = url;
  updatePortfolioMeta();
}

// ---------- slideshow ----------
const show = {
  idx: 0, playing: false, timer: null, raf: null, startedAt: 0,
  DUR: 6000,
  el: null,
};
function showEls() {
  return {
    root: document.getElementById('pfShow'), img: document.getElementById('pfShowImg'),
    title: document.getElementById('pfShowTitle'), meta: document.getElementById('pfShowMeta'),
    desc: document.getElementById('pfShowDesc'), count: document.getElementById('pfShowCount'),
    bar: document.getElementById('pfShowBar'), play: document.getElementById('pfShowPlay'),
  };
}
function openShow(startIndex) {
  if (!pfItems.length) return;
  const e = showEls();
  show.idx = Math.max(0, Math.min(startIndex || 0, pfItems.length - 1));
  e.root.hidden = false;
  document.body.classList.add('modal-open-show');
  if (e.root.requestFullscreen) e.root.requestFullscreen().catch(() => {});
  renderShowSlide(false);
  setShowPlaying(true);
}
function closeShow() {
  const e = showEls();
  setShowPlaying(false);
  e.root.hidden = true;
  document.body.classList.remove('modal-open-show');
  if (document.fullscreenElement === e.root && document.exitFullscreen) document.exitFullscreen().catch(() => {});
}
function renderShowSlide(fade) {
  const e = showEls();
  const sub = pfItems[show.idx].mosaic_submissions;
  const paint = () => {
    e.img.src = cdnUrl(sub.image_url || sub.thumb_url);
    e.img.alt = sub.art_title || '';
    e.title.textContent = sub.art_title || tr('untitledArtwork');
    e.meta.textContent = [sub.art_material || null, sub.art_completed_date ? fmtCompletedYear(sub.art_completed_date) : null].filter(Boolean).join(' · ');
    e.desc.textContent = sub.art_description || '';
    e.count.textContent = tr('pfOf', { i: show.idx + 1, n: pfItems.length });
    e.img.classList.remove('fade');
  };
  if (fade && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    e.img.classList.add('fade');
    setTimeout(paint, 220);
  } else paint();
  // Prefetch the next picture so the crossfade lands on a loaded image.
  const next = pfItems[(show.idx + 1) % pfItems.length].mosaic_submissions;
  const pre = new Image(); pre.src = cdnUrl(next.image_url || next.thumb_url);
  restartShowBar();
}
function stepShow(dir) {
  show.idx = (show.idx + dir + pfItems.length) % pfItems.length;
  renderShowSlide(true);
}
function restartShowBar() {
  const e = showEls();
  cancelAnimationFrame(show.raf);
  clearTimeout(show.timer);
  e.bar.style.transform = 'scaleX(0)';
  if (!show.playing) return;
  show.startedAt = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - show.startedAt) / show.DUR);
    e.bar.style.transform = `scaleX(${p})`;
    if (p < 1) show.raf = requestAnimationFrame(tick);
    else stepShow(1);
  };
  show.raf = requestAnimationFrame(tick);
}
function setShowPlaying(on) {
  show.playing = on;
  const e = showEls();
  e.play.classList.toggle('hi-pf-pause', on);
  e.play.classList.toggle('hi-pf-play', !on);
  e.play.textContent = on ? tr('pfPause') : tr('pfAutoplay');
  restartShowBar();
}
function wireShow() {
  const e = showEls();
  document.getElementById('pfShowClose').onclick = closeShow;
  document.getElementById('pfShowPrev').onclick = () => { stepShow(-1); };
  document.getElementById('pfShowNext').onclick = () => { stepShow(1); };
  e.play.onclick = () => setShowPlaying(!show.playing);
  document.addEventListener('keydown', ev => {
    if (e.root.hidden) return;
    if (ev.key === 'Escape') closeShow();
    else if (ev.key === 'ArrowRight' || ev.key === ' ') { ev.preventDefault(); stepShow(1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepShow(-1); }
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !e.root.hidden) closeShow(); });
  // Swipe on touch screens.
  let x0 = null;
  e.root.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX; }, { passive: true });
  e.root.addEventListener('touchend', ev => {
    if (x0 == null) return;
    const dx = ev.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) stepShow(dx < 0 ? 1 : -1);
  }, { passive: true });
  // No pause-on-hover (removed 2026-10-03): the slideshow fills the screen,
  // so the cursor that pressed "Slideshow" is already resting on the stage —
  // the timer stopped before the first slide ever advanced, while the
  // button still said "Pause". The Pause button is the way to stop.
}

// ---------- 3D exhibition hall ----------
// The portfolio's default view (2026-11-11): the hall opens over this page
// by itself once the works are in, unless the address says ?view=2d (the
// visitor left it, and a reload keeps their choice), the visit came for one
// artwork (?artwork=, shown in the lightbox instead), the connection asks
// to save data, or the visitor is a crawler (to which the hall would look
// like a screen laid over the page). The "3D hall" button brings it back.
// js/gallery3d.js is an ES module loaded only from here. It and its
// stylesheet carry this file's own ?v=, so a release swaps them together
// with the page (the bump tool rewrites only the tags in the HTML).
const PF_ASSET_QS = (() => { try { return new URL(document.currentScript.src).search; } catch (e) { return ''; } })();
let pfHall = null, pfHallOpening = false, pfHallTried = false, pfHallWanted = false, pfActedAt = 0;
// When the visitor last used the page (a click, a key, the wheel) — the hall
// opening by itself must not land on top of someone already busy in 2D.
for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { pfActedAt = performance.now(); }, { capture: true, passive: true });
function hallSupported() { return typeof WebGL2RenderingContext !== 'undefined'; }
function loadHallCss() {
  if (document.getElementById('g3dCss')) return Promise.resolve();
  return new Promise(resolve => {
    const link = document.createElement('link');
    link.id = 'g3dCss'; link.rel = 'stylesheet'; link.href = '/css/gallery3d.css' + PF_ASSET_QS;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
    setTimeout(resolve, 4000);
  });
}
function hallOptions() {
  // &g3dtest=N fills the hall up to N works (repeats), for a device test.
  const test = Math.min(80, Number(new URLSearchParams(location.search).get('g3dtest')) || 0);
  return {
    title: pf.title,
    artist: pfArtistName(),
    description: pf.description || '',
    works: pfItems.map(i => i.mosaic_submissions).filter(Boolean),
    coverId: (pfCoverSub() || {}).id,
    testFill: test,
    debug: test > 0,
  };
}
// A dialog, the lightbox or the slideshow of the 2D page is in use.
function pageBusy() {
  const showEl = document.getElementById('pfShow');
  return !!document.querySelector('.modal-overlay.open, #lightbox-modal.open') || !!(showEl && !showEl.hidden);
}
// auto: opened by the page itself — quietly (no toast when it cannot), and
// without a history entry, so Back still leaves the page as it always did.
async function openPortfolioHall(auto) {
  if (pfHall || !pf) return;
  // The button pressed while the page is still fetching the hall by itself:
  // it then comes as if from the button (Back returns to 2D).
  if (pfHallOpening) { if (!auto) pfHallWanted = true; return; }
  if (!pfItems.length) { if (!auto) toast(tr('g3dEmpty')); return; }
  if (!hallSupported()) { if (!auto) toast(tr('g3dUnsupported')); return; }
  pfHallOpening = true;
  pfHallWanted = !auto;
  const since = performance.now();
  try {
    await loadHallCss();
    const mod = await import('/js/gallery3d.js' + PF_ASSET_QS);
    if (pfHall || !pf || !pfItems.length) return;
    const byHand = pfHallWanted;
    // By itself it can arrive late (three.js is ~190 KB): once the visitor
    // has started on the 2D page, it must not cover what they are doing or
    // take their keyboard focus.
    if (!byHand && (pfActedAt > since || pageBusy())) return;
    const hall = mod.openGallery3D({
      ...hallOptions(),
      quiet: !byHand,
      history: byHand,
      onClose: h => { if (pfHall === h) pfHall = null; },
    });
    pfHall = hall.closed() ? null : hall;
  } catch (e) {
    console.error('3D hall failed to load:', e);
    if (pfHallWanted) toast(tr('g3dLoadFailed'));
  } finally { pfHallOpening = false; pfHallWanted = false; }
}
function maybeOpenHallByDefault() {
  if (pfHallTried) return;
  pfHallTried = true;
  const q = new URLSearchParams(location.search), view = q.get('view');
  if (view === '2d' || q.get('artwork')) return;
  if (view !== '3d') {
    if (typeof PROGRAMS !== 'undefined' && PROGRAMS.test(navigator.userAgent || '')) return;   // (js/auth.js)
    if (navigator.connection && navigator.connection.saveData) return;
  }
  openPortfolioHall(true);
}

// ---------- more by this artist ----------
async function renderMoreBy() {
  const box = document.getElementById('pfMore');
  const grid = document.getElementById('pfMoreGrid');
  box.hidden = true; grid.innerHTML = '';
  const { data, error } = await queryWithOptional(on => sb.from('mosaic_collections')
    .select('id,owner_id,title,published_at,created_at' + (on.has('cover') ? ',cover_submission_id' : '')
      + ',mosaic_collection_items(submission_id,added_at' + (on.has('order') ? ',position' : '') + ',mosaic_submissions(thumb_url,image_url))')
    .eq('owner_id', pf.owner_id).eq('is_public', true).eq('is_published', true).neq('id', pf.id)
    .order('published_at', { ascending: false, nullsFirst: false }).limit(6),
    { cover: ['cover_submission_id'], order: ['position'] });
  if (error) { console.error('load more portfolios error:', error); return; }
  const rows = (data || []).filter(c => (c.mosaic_collection_items || []).length);
  if (!rows.length) return;
  rows.forEach((c, i) => grid.appendChild(portfolioCardEl(c, pfOwner, i)));
  box.hidden = false;
}

// ---------- boot ----------
// No such portfolio: its title says so, and nothing is offered that would
// need one (the link to copy, the works).
function showNotFound() {
  document.getElementById('pfTitle').textContent = tr('collectionNotFound');
  document.getElementById('pfCount').textContent = '';
  offerWorks(false);
}
function offerWorks(on) {
  document.querySelector('.pf-actions').hidden = !on;
  document.getElementById('pfWorks').hidden = !on;
}
async function openPortfolio(id) {
  const token = ++pfLoadToken;
  const { data, error } = await fetchPortfolio(id);
  if (token !== pfLoadToken) return;
  if (error) console.error('load portfolio error:', error);
  if (!data) { showNotFound(); return; }
  pf = data;
  pfItems = sortItems(pf.mosaic_collection_items || []);
  const { data: owner } = await fetchPfOwner(pf.owner_id);
  if (token !== pfLoadToken) return;
  pfOwner = owner || null;
  offerWorks(true);
  renderHero();
  applyOwnerUI();
  updatePortfolioMeta();
  renderMoreBy();
  // A private artwork's own page lands here with ?artwork= (it is shown
  // inside the portfolio): open it straight away.
  const wanted = new URLSearchParams(location.search).get('artwork');
  if (wanted) {
    const hit = pfItems.find(i => String(i.submission_id) === String(wanted));
    if (hit) openLightbox(hit.mosaic_submissions);
  }
  // The 3D hall: the default view, opened once; an open hall follows edits.
  if (pfHall) pfHall.update(hallOptions());
  else maybeOpenHallByDefault();
}

document.getElementById('pfShareBtn').onclick = sharePortfolio;
document.getElementById('pfSlideshowBtn').onclick = () => openShow(0);
document.getElementById('pfHallBtn').onclick = () => openPortfolioHall(false);
document.getElementById('pfEditBtn').onclick = openEditModal;
document.getElementById('pfAddBtn').onclick = openAddModal;
document.getElementById('pfEmptyAdd').onclick = openAddModal;
document.getElementById('pfArrangeBtn').onclick = () => setEditMode(!pfEditMode);
document.getElementById('pfDeleteBtn').onclick = deletePortfolio;
document.getElementById('pe-cancel').onclick = closeEditModal;
document.getElementById('pe-submit').onclick = saveEdit;
document.getElementById('pe-visibility').onchange = syncVisibilityHint;
document.getElementById('pf-edit-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeEditModal(); });
document.getElementById('pf-add-done').onclick = closeAddModal;
document.getElementById('pf-add-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeAddModal(); });
document.querySelectorAll('#pfLayouts button').forEach(b => {
  b.onclick = async () => {
    if (!isPfOwner() || b.dataset.layout === pfLayout()) return;
    const { error } = await sb.from('mosaic_collections').update({ layout: b.dataset.layout }).eq('id', pf.id);
    if (error) { console.error('layout update error:', error); toast(isSchemaMismatchError(error) ? tr('pfOrderUnavailable') : tr('couldNotUpdateCollection')); return; }
    pf.layout = b.dataset.layout;
    renderWorks();
  };
});
wireShow();
setupBackLink(document.getElementById('pfBackBtn'));
document.addEventListener('weavo:authchange', () => { if (pf) { renderHero(); applyOwnerUI(); } });
window.onSubmissionDeleted = () => { if (pf) openPortfolio(pf.id); };
window.onSubmissionUpdated = () => { if (pf) openPortfolio(pf.id); };

authReady.then(async () => {
  const id = routeParam('portfolios');
  if (!id) { showNotFound(); return; }
  await openPortfolio(id);
});
