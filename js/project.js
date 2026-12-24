// Project detail page: weavo grid, list view, upload/reshape (admin), and
// the weavo grid's own pan/zoom. Reads the project id from ?id=.
"use strict";

let currentProject = null;
// (x,y) keys of the cells renderWeavoGrid() last found filled — renderColorsNeeded() subtracts them.
let currentFilledKeys = new Set();

// Client-side fallback for the tab title/social-preview tags, in case this
// page is reached without going through the Pages Function that pre-renders
// them server-side (see functions/[lang]/campaigns/[id].js).
// The site share card every page declares (tools/og-image.html) — what a
// campaign shows until it has a share card of its own.
function siteShareCardUrl() { return `${location.origin}/og-image-${CURRENT_LANG}.png`; }
function updateProjectMeta(project) {
  const title = `${project.title} | Weavo`;
  const description = project.description
    ? project.description.slice(0, 300)
    : (CURRENT_LANG === 'ko' ? `Weavo의 공동 모자이크 프로젝트 '${project.title}'.` : `A collaborative mosaic project on Weavo: ${project.title}.`);
  // Both pictures are 1200x630 (common.js previewImageBlob, tools/og-image.html).
  updatePageMeta({
    title, description, canonical: `${location.origin}${projectUrl(project.id)}`,
    image: project.preview_image_url || siteShareCardUrl(), imageWidth: 1200, imageHeight: 630,
  });
}
function renderProjectJsonLd(project) {
  const url = `${location.origin}${projectUrl(project.id)}`;
  const data = {
    '@context': 'https://schema.org', '@type': 'CreativeWork',
    name: project.title, url, image: project.preview_image_url || siteShareCardUrl(),
  };
  if (project.description) data.description = project.description;
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Weavo', item: `${location.origin}/${CURRENT_LANG}/` },
      { '@type': 'ListItem', position: 2, name: tr('projectsCrumb'), item: `${location.origin}/${CURRENT_LANG}/campaigns` },
      { '@type': 'ListItem', position: 3, name: project.title, item: url },
    ],
  };
  injectJsonLd([data, breadcrumb]);
}

// ---------- project detail ----------
// Phones' full-screen campaign view shows the title and description as a
// small card over the mosaic (css/project.css). ⌄ folds it to the title;
// the choice is kept for the session so it stays out of the way once
// dismissed. Elsewhere the button is hidden by CSS and does nothing.
const PROJECT_INTRO_KEY = 'weavo.campaign.introFolded';
function setupProjectIntro(hasDesc) {
  const intro = document.getElementById('projectIntro');
  const btn = document.getElementById('projectIntroToggle');
  if (!intro || !btn) return;   // an old cached campaign.html
  intro.classList.toggle('no-desc', !hasDesc);
  let folded = false;
  try { folded = sessionStorage.getItem(PROJECT_INTRO_KEY) === '1'; } catch (e) {}
  const apply = () => {
    intro.classList.toggle('collapsed', folded);
    btn.setAttribute('aria-expanded', String(!folded));
    btn.setAttribute('aria-label', tr(folded ? 'campaignIntroExpand' : 'campaignIntroCollapse'));
  };
  apply();
  btn.onclick = () => {
    folded = !folded;
    try { sessionStorage.setItem(PROJECT_INTRO_KEY, folded ? '1' : '0'); } catch (e) {}
    apply();
  };
}
async function openProject(id) {
  const { data: project, error } = await sb.from('mosaic_projects').select('*').eq('id', id).maybeSingle();
  if (error || !project) { console.error('load project error:', error); toast(tr('projectNotFound')); return; }
  currentProject = project;
  history.replaceState(null, '', projectUrl(project.id));
  document.getElementById('reshapeProjectBtn').style.display = (me.isAdmin && !project.is_archived) ? '' : 'none';
  const banner = document.getElementById('archivedBanner');
  if (project.is_archived) {
    document.getElementById('archivedBannerText').textContent = tr('archivedIterationLabel', { version: project.version_number });
    document.getElementById('archivedBannerLink').onclick = () => openProject(project.current_project_id);
    banner.style.display = '';
  } else {
    banner.style.display = 'none';
  }
  document.getElementById('projectTitle').textContent = project.title;
  updateProjectMeta(project);
  renderProjectJsonLd(project);
  const descEl = document.getElementById('projectDesc');
  descEl.textContent = project.description || '';
  descEl.style.display = project.description ? '' : 'none';
  setupProjectIntro(!!project.description);
  const refPreview = document.getElementById('referencePreview');
  refPreview.classList.remove('enlarged');
  refPreview.setAttribute('aria-label', tr('enlargePreview'));
  // The corner preview is a site option (admin page → "Site options"),
  // off unless an admin turned it on; the element starts hidden in the HTML.
  getSiteSettings().then(settings => {
    const on = !!settings.showCampaignPreview;
    refPreview.style.display = on ? '' : 'none';
    if (on) renderReferencePreview(project);
  });
  // The game always plays the live campaign, so only offer it from one —
  // on an archived campaign the button would promise the wrong mosaic.
  const gameBtn = document.getElementById('projectGameBtn');
  if (gameBtn && !project.is_archived) gameBtn.style.display = '';

  setProjectViewMode('weavo');
  if (!project.is_archived) await sweepStaleClaims(project.id);
  await renderWeavoGrid(project);
  if (!project.is_archived) renderColorsNeeded(project);
  else document.getElementById('colorsNeeded').style.display = 'none';
}
// ---------- project detail: weavo / list view toggle ----------
let projectViewMode = 'weavo';
function setProjectViewMode(mode) {
  projectViewMode = mode;
  for (const [id, own] of [['pvTabWeavo', 'weavo'], ['pvTabList', 'list']]) {
    const tab = document.getElementById(id);
    tab.classList.toggle('active', mode === own);
    tab.setAttribute('aria-pressed', String(mode === own));
  }
  document.getElementById('weavoGridWrap').style.display = mode === 'weavo' ? '' : 'none';
  document.getElementById('projectListView').style.display = mode === 'list' ? '' : 'none';
}
document.getElementById('pvTabWeavo').onclick = () => setProjectViewMode('weavo');
document.getElementById('pvTabList').onclick   = () => setProjectViewMode('list');
// Corner "what this is supposed to look like" preview — painted straight
// from each cell's exact target_r/g/b, not the uploaded reference photo,
// so it shows the same full-color grid the weavo is assembling toward
// rather than a smooth, unpixelated image.
const REF_PREVIEW_CELL_PX = 6;
async function renderReferencePreview(project) {
  const canvas = document.getElementById('referencePreviewCanvas');
  const { cells: pixels, error } = await loadProjectCells(project);
  if (error) { console.error('load reference preview colors error:', error); return; }
  canvas.width = project.width * REF_PREVIEW_CELL_PX;
  canvas.height = project.height * REF_PREVIEW_CELL_PX;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffefb';   // the paper it lies on, where the reference is transparent
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const px of pixels || []) {
    ctx.fillStyle = `rgb(${px.target_r},${px.target_g},${px.target_b})`;
    ctx.fillRect(px.x * REF_PREVIEW_CELL_PX, px.y * REF_PREVIEW_CELL_PX, REF_PREVIEW_CELL_PX, REF_PREVIEW_CELL_PX);
  }
}
// Groups still-open cells' exact target colors into clusters of visually
// similar shades — a greedy single-pass clustering by actual color
// distance (same Lab-based metric as matching, see colorDistanceSq), not
// a fixed rounding grid, so colors that only differ by a channel or two
// (e.g. 127 vs 129) always land in the same group instead of being
// arbitrarily split across a bucket boundary.
const COLOR_GROUP_DISTANCE = 30;
const MAX_COLOR_SWATCHES = 10;
async function renderColorsNeeded(project) {
  const wrap = document.getElementById('colorsNeeded');
  const swatchesEl = document.getElementById('colorSwatches');
  // Open cells = every cell minus the ones renderWeavoGrid() found filled
  // (it runs first in openProject() and leaves their keys in currentFilledKeys).
  const { cells, error } = await loadProjectCells(project);
  if (error) { console.error('load open pixel colors error:', error); wrap.style.display = 'none'; return; }
  const openPixels = cells.filter(c => !currentFilledKeys.has(`${c.x},${c.y}`));
  if (!openPixels || !openPixels.length) { wrap.style.display = 'none'; return; }

  // Collapse exact-duplicate colors first — cheap, and shrinks the input
  // to the clustering pass below to the number of distinct shades.
  const exact = new Map();
  for (const px of openPixels) {
    const key = `${px.target_r},${px.target_g},${px.target_b}`;
    const entry = exact.get(key);
    if (entry) entry.count++;
    else exact.set(key, { r: px.target_r, g: px.target_g, b: px.target_b, count: 1 });
  }
  const distinct = [...exact.values()].sort((a, b) => b.count - a.count);

  // Walk distinct colors most-common first, attaching each to the nearest
  // existing cluster if it's within COLOR_GROUP_DISTANCE, else starting a
  // new cluster. The centroid is a running count-weighted average so it
  // settles near the group's true center as more colors join it.
  const clusters = [];
  for (const c of distinct) {
    let best = null, bestDist = Infinity;
    for (const cl of clusters) {
      const d = Math.sqrt(colorDistanceSq(c, cl));
      if (d < bestDist) { bestDist = d; best = cl; }
    }
    if (best && bestDist <= COLOR_GROUP_DISTANCE) {
      const total = best.count + c.count;
      best.r = Math.round((best.r * best.count + c.r * c.count) / total);
      best.g = Math.round((best.g * best.count + c.g * c.count) / total);
      best.b = Math.round((best.b * best.count + c.b * c.count) / total);
      best.count = total;
    } else {
      clusters.push({ r: c.r, g: c.g, b: c.b, count: c.count });
    }
  }
  clusters.sort((a, b) => b.count - a.count);

  const shown = clusters.slice(0, MAX_COLOR_SWATCHES);
  const remainder = clusters.slice(MAX_COLOR_SWATCHES).reduce((sum, c) => sum + c.count, 0);

  swatchesEl.innerHTML = shown.map(c => `
    <div class="color-swatch">
      <div class="swatch-dot" style="background:rgb(${c.r},${c.g},${c.b});" title="${escapeHtml(openCellTooltip(c))}"></div>
      <div class="swatch-count">${c.count}</div>
    </div>`).join('')
    + (remainder > 0 ? `
    <div class="color-swatch">
      <div class="swatch-dot more" title="${escapeHtml(moreCellsTooltip(remainder))}">+${remainder}</div>
      <div class="swatch-count">${tr('moreLabel')}</div>
    </div>` : '');
  wrap.style.display = '';
}
async function renderWeavoGrid(project) {
  weavoMark('project:grid');
  const grid = document.getElementById('weavoGrid');
  grid.innerHTML = '';
  msRestoring = true;   // …until restoreMsView() below
  fitWeavoStage(project);
  resetMsZoom();
  // Beside the cells, not before them: the mosaic does not wait for names.
  const names = typeof loadEnglishNames === 'function' ? loadEnglishNames() : null;
  // Cell colors come from the static grid image (or the pixel rows as a
  // fallback — see common.js loadProjectCells); only the FILLED cells are
  // read from the database.
  const [{ cells, error: cellsErr }, filledRes] = await Promise.all([
    loadProjectCells(project),
    fetchAllRows(
      () => sb.from('mosaic_pixels')
        .select('id,x,y,target_r,target_g,target_b,filled,submission_id,mosaic_submissions!mosaic_pixels_submission_id_fkey(*)')
        .eq('project_id', project.id).eq('filled', true).not('submission_id', 'is', null),
      { expected: project.width * project.height }
    ),
  ]);
  const error = cellsErr || filledRes.error;
  if (error) { console.error('load pixels error:', error); toast(tr('couldNotLoadWeavo')); return; }
  const filledRows = (filledRes.data || []).filter(px => px.mosaic_submissions);
  // Pieces point at their artwork (supabase_mosaic_pieces.sql): one fetch
  // of the distinct artworks, so a cell shows its piece but opens the
  // artwork (lightbox, link, list view).
  const parents = await fetchPieceParents(filledRows.map(px => px.mosaic_submissions));
  const filledByKey = new Map(filledRows.map(px => [`${px.x},${px.y}`, px]));
  currentFilledKeys = new Set(filledByKey.keys());

  // Open cells are grey at the previewContrast / previewBrightness /
  // previewTint site options (common.js openCellPainter; the settings read
  // is shared with the corner preview's, so no extra request). A stale
  // common.js without the helper (cache transition, CLAUDE.md §12) gets
  // the plain luminance it always drew.
  const paint = typeof openCellPainter === 'function' ? openCellPainter(cells, await getSiteSettings()) : (r, g, b) => { const l = Math.round(luminance(r, g, b)); return `rgb(${l},${l},${l})`; };
  // One canvas holds every cell — open cells in the reference's grey, filled
  // cells in the artwork's average color (what shows before/without a
  // thumbnail) — then one <a> per FILLED cell on top for hover/click/links.
  // The DOM therefore scales with the number of artworks, not cells.
  const cellPx = Math.max(4, Math.min(12, Math.floor(4000 / Math.max(project.width, project.height))));
  const base = document.createElement('canvas');
  base.className = 'weavo-base';
  base.width = project.width * cellPx;
  base.height = project.height * cellPx;
  const ctx = base.getContext('2d');
  for (const c of cells) {
    const hit = filledByKey.get(`${c.x},${c.y}`);
    if (hit) {
      const sub = hit.mosaic_submissions;
      ctx.fillStyle = `rgb(${sub.avg_r},${sub.avg_g},${sub.avg_b})`;
    } else {
      ctx.fillStyle = paint(c.target_r, c.target_g, c.target_b);
    }
    // Cells butt up against each other — no gap. The old 1px gap let the
    // stage show through as grid lines that flickered in and out whenever the
    // canvas was scaled to the screen (2026-09-10).
    ctx.fillRect(c.x * cellPx, c.y * cellPx, cellPx, cellPx);
  }
  grid.appendChild(base);
  paintMicroThumbs(ctx, filledRows, cellPx, project);

  const filledSubs = [];
  for (const px of filledRows) {
    // Filled cells are real links to the artwork's own page (crawlable,
    // shareable, ctrl/cmd-clickable into a new tab). The thumbnail itself
    // is applied lazily by refreshThumbLod() once the cell is on screen and
    // big enough to show one.
    const cell = document.createElement('a');
    cell.className = 'weavo-cell filled';
    cell.dataset.pixelId = px.id;
    cell.style.left = `${(px.x / project.width) * 100}%`;
    cell.style.top = `${(px.y / project.height) * 100}%`;
    cell.style.width = `${100 / project.width}%`;
    cell.style.height = `${100 / project.height}%`;
    const sub = cellSubjectOf(px, parents);
    cell.dataset.thumb = cdnUrl(sub.thumb_url || sub.image_url);
    if (sub.piece && sub.piece.n > 1) {
      // The piece's own region of the artwork thumbnail, applied by
      // refreshThumbLod along with the image once the cell is big enough.
      cell.dataset.cropSize = `${sub.piece.n * 100}% ${sub.piece.n * 100}%`;
      cell.dataset.cropPos = `${(sub.piece.col / (sub.piece.n - 1)) * 100}% ${(sub.piece.row / (sub.piece.n - 1)) * 100}%`;
    }
    cell.href = artworkUrl(sub.id);
    interceptClick(cell, () => { if (!weavoSuppressClick) openLightbox(sub); });
    filledSubs.push(sub);
    grid.appendChild(cell);
  }
  scheduleThumbLod(true);
  // After the cells exist, so clampMsPan() has real dimensions to work with.
  msRestoring = false;
  restoreMsView(project);
  const filledCount = filledSubs.length;
  document.getElementById('projectProgress').textContent = filledText(filledCount, cells.length);
  const bar = document.getElementById('projectProgressFill');
  if (bar) bar.style.width = `${cells.length ? (filledCount / cells.length) * 100 : 0}%`;
  await names;
  renderProjectStats(filledSubs, cells.length);
  renderProjectList(filledSubs);
}
// The distinct artworks behind the pieces in the filled cells, by id.
async function fetchPieceParents(subs) {
  const ids = [...new Set(subs.map(s => s.parent_id).filter(id => id != null))];
  const map = new Map();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await sb.from('mosaic_submissions').select('*').in('id', ids.slice(i, i + 200));
    if (error) { console.error('load piece parents error:', error); break; }
    for (const p of data || []) map.set(p.id, p);
  }
  return map;
}
// What a filled cell stands for: the artwork itself, or — for a piece —
// its parent artwork with the piece's place noted (lightbox shows it).
function cellSubjectOf(px, parents) {
  const s = px.mosaic_submissions;
  const parent = s.parent_id != null ? parents.get(s.parent_id) : null;
  if (parent) return { ...parent, pixel_id: px.id, piece: { id: s.id, row: s.piece_row, col: s.piece_col, n: s.piece_n } };
  return { ...s, pixel_id: px.id };
}
// The artist's name as this page shows it: the English one on /en
// (common.js authorName; an old common.js without it: the stored copy).
function projectAuthor(sub) {
  return (typeof authorName === 'function' ? authorName(sub) : sub.author_name) || '';
}
// Icon-stat row + contributor avatar stack — every number here comes from
// the pixels/submissions already fetched above, no extra query.
function renderProjectStats(filledSubs, total) {
  document.getElementById('statCellsFilled').textContent = filledSubs.length;
  document.getElementById('statCellsRemaining').textContent = Math.max(0, total - filledSubs.length);
  const contributors = new Map();
  for (const sub of filledSubs) {
    if (sub.author_id && !contributors.has(sub.author_id)) contributors.set(sub.author_id, sub);
  }
  document.getElementById('statContributors').textContent = contributors.size;
  const avatarsEl = document.getElementById('contributorAvatars');
  avatarsEl.innerHTML = '';
  for (const sub of contributors.values()) {
    avatarsEl.appendChild(miniAvatarEl(projectAuthor(sub), sub.author_avatar_url, sub.author_id, 'contributor-avatar'));
  }
}
// List view: every artwork currently in the project, newest first — a
// browsable alternative to hunting for a piece inside the weavo grid.
function renderProjectList(subs) {
  const grid = document.getElementById('projectListGrid');
  const empty = document.getElementById('projectListEmpty');
  grid.innerHTML = '';
  // One card per ARTWORK: a cut artwork sits in many cells but is one work.
  const byId = new Map();
  for (const sub of subs) {
    const seen = byId.get(sub.id);
    if (seen) seen.pieceCount++;
    else byId.set(sub.id, { ...sub, pieceCount: 1 });
  }
  const sorted = [...byId.values()].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  empty.style.display = sorted.length ? 'none' : 'block';
  for (const sub of sorted) grid.appendChild(projectListCardEl(sub));
}
function projectListCardEl(sub) {
  const card = document.createElement('a');
  card.className = 'pv-card';
  card.href = artworkUrl(sub.id);
  interceptClick(card, () => openLightbox(sub));
  if (typeof warmLightbox === 'function') warmLightbox(card, sub);
  const thumb = document.createElement('div');
  thumb.className = 'pv-card-thumb';
  const name = projectAuthor(sub) || tr('anonymous');
  const img = document.createElement('img');
  img.src = cdnUrl(sub.thumb_url || sub.image_url);
  img.alt = sub.art_title
    ? tr('artworkThumbAlt', { title: sub.art_title, name })
    : tr('artworkImgAltFallback', { name });
  thumb.appendChild(img);
  card.appendChild(thumb);
  const info = document.createElement('div');
  info.className = 'pv-card-info';
  const title = document.createElement('div');
  title.className = 'pv-card-title'; title.textContent = sub.art_title || '';
  const author = document.createElement('div');
  author.className = 'pv-card-author';
  author.textContent = name + (sub.pieceCount > 1 ? ` · ${tr('piecesInCampaign', { n: sub.pieceCount })}` : '');
  info.append(title, author);
  card.appendChild(info);
  return card;
}
async function sweepStaleClaims(projectId) {
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  await sb.from('mosaic_pixels')
    .update({ filled: false, submission_id: null, claimed_by: null, claimed_at: null })
    .eq('project_id', projectId).eq('filled', true).is('submission_id', null)
    .lt('claimed_at', staleBefore);
}

// ---------- weavo grid pan/zoom ----------
const weavoWrap = document.getElementById('weavoGridWrap');
const msStage = document.getElementById('weavoStage');
const msZoomLevelEl = document.getElementById('weavo-zoom-level');
const msZoomInBtn = document.getElementById('weavo-zoom-in');
const msZoomOutBtn = document.getElementById('weavo-zoom-out');
const MS_MIN_ZOOM = 1, MS_MAX_ZOOM = 8, MS_ZOOM_STEP = 0.6;
let msScale = 1, msX = 0, msY = 0, msBaseW = 0, msBaseH = 0;
let weavoSuppressClick = false;

// Fit the stage to the wrap's viewport ("contain" — full weavo always
// visible at 100%), so the grid's cells stay square regardless of the
// project's width/height ratio.
function fitWeavoStage(project) {
  const ratio = project.width / project.height;
  // A portrait campaign is height-bound, so on a wide screen the stage
  // would be mostly empty band either side of it. Narrow the stage
  // to the mosaic plus room for the zoom toolbar (project.css keeps the
  // frame and gutters as the upper bound); landscape ones use the frame.
  // Cleared first so clientHeight reflects the CSS clamp alone.
  weavoWrap.style.maxWidth = '';
  if (ratio < 1) weavoWrap.style.maxWidth = `${Math.max(520, Math.round(weavoWrap.clientHeight * ratio + 280))}px`;
  const { w: availW, h: availH } = weavoAvail();
  let w = availW, h = w / ratio;
  if (h > availH) { h = availH; w = h * ratio; }
  msBaseW = w; msBaseH = h;
  msStage.style.width = `${w}px`;
  msStage.style.height = `${h}px`;
}
// The stage's room: the wrap minus its padding (css/project.css). That is a
// little on every side for the mosaic's paper edge; phones' full-screen mode
// adds the zoom bar on top and the title card and view switch below
// (--fs-bottom, kept by watchFsOverlay), so the mosaic fits between them
// instead of sliding under the card.
function weavoAvail() {
  const st = getComputedStyle(weavoWrap);
  return {
    w: weavoWrap.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight),
    h: weavoWrap.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom),
  };
}
(function watchFsOverlay() {
  const head = document.querySelector('.project-head');
  if (!head || typeof ResizeObserver !== 'function') return;
  let last = -1;
  const update = () => {
    // Fixed only in the phone full-screen mode; anywhere else 0.
    const fixed = getComputedStyle(head).position === 'fixed';
    const px = fixed ? Math.max(0, Math.round(window.innerHeight - head.getBoundingClientRect().top + 8)) : 0;
    if (px === last) return;
    last = px;
    weavoWrap.style.setProperty('--fs-bottom', px + 'px');
    // The list ends above the card too, or its last artworks stay under it.
    document.getElementById('projectListView').style.setProperty('--fs-bottom', px + 'px');
    if (currentProject) fitWeavoStage(currentProject);
  };
  new ResizeObserver(update).observe(head);
  addEventListener('resize', update);
})();
function clampMsPan() {
  const room = weavoAvail();
  const maxX = Math.max(0, (msBaseW * msScale - room.w) / 2);
  const maxY = Math.max(0, (msBaseH * msScale - room.h) / 2);
  msX = Math.min(maxX, Math.max(-maxX, msX));
  msY = Math.min(maxY, Math.max(-maxY, msY));
}
// Paints each filled cell's micro thumbnail (a ~16 px JPEG data URI carried
// in the row — see common.js artworkDerivativesFromImage) over its
// average-colour square, so pieces read as tiny pictures at any zoom with
// no request per piece. Decoding is async; older rows without one simply
// keep the average colour until the admin page rebuilds their thumbnails.
async function paintMicroThumbs(ctx, rows, cellPx, project) {
  weavoMark('project:microThumbs');
  const withMicro = rows.filter(px => px.mosaic_submissions && px.mosaic_submissions.micro_thumb);
  await Promise.all(withMicro.map(px => loadImageEl(px.mosaic_submissions.micro_thumb).then(img => {
    if (currentProject !== project) return; // the page has moved on to another campaign
    ctx.drawImage(img, px.x * cellPx, px.y * cellPx, cellPx, cellPx); // full cell, like the base colour
  }).catch(() => { /* a bad data URI just leaves the average colour */ })));
}
// Thumbnails are only loaded for filled cells that are on screen AND at
// least THUMB_MIN_PX wide — smaller than that, the average-color canvas
// underneath is all anyone can see anyway. Re-checked (debounced) after
// every zoom/pan, so zooming into a region pulls in just that region's art.
const THUMB_MIN_PX = 22;
let thumbLodTimer = null;
function scheduleThumbLod(immediate) {
  clearTimeout(thumbLodTimer);
  thumbLodTimer = setTimeout(refreshThumbLod, immediate ? 0 : 120);
}
function refreshThumbLod() {
  weavoMark('project:lod');
  const wrapRect = weavoWrap.getBoundingClientRect();
  for (const cell of document.querySelectorAll('.weavo-cell.filled')) {
    if (cell.style.backgroundImage) continue; // already showing its thumbnail
    const r = cell.getBoundingClientRect();
    if (r.width < THUMB_MIN_PX) return; // every cell is the same size — none qualify yet
    if (r.right < wrapRect.left || r.left > wrapRect.right || r.bottom < wrapRect.top || r.top > wrapRect.bottom) continue;
    cell.style.backgroundImage = `url("${cell.dataset.thumb}")`;
    if (cell.dataset.cropSize) { cell.style.backgroundSize = cell.dataset.cropSize; cell.style.backgroundPosition = cell.dataset.cropPos; }
  }
}
let msSaveTimer = 0;
function applyMsTransform() {
  msStage.style.transform = `translate(${msX}px, ${msY}px) scale(${msScale})`;
  // Coalesced: a pinch or a drag fires this on every frame.
  clearTimeout(msSaveTimer);
  msSaveTimer = setTimeout(saveMsView, 250);
  scheduleThumbLod();
  msZoomLevelEl.textContent = `${Math.round(msScale * 100)}%`;
  msZoomOutBtn.disabled = msScale <= MS_MIN_ZOOM;
  msZoomInBtn.disabled = msScale >= MS_MAX_ZOOM;
  weavoWrap.classList.toggle('zoomed', msScale > MS_MIN_ZOOM);
}
// Zoom keeps the point under the fingers (or the cursor) where it is.
//
// The transform is `translate(msX,msY) scale(msScale)` and the origin is
// the default centre, so a point sitting u untransformed units from the
// stage's centre is drawn at centre + u*s + t. Holding it still across
// s -> s' means t has to move by -u*(s' - s). Without that term the mosaic
// always grew about its own middle: pinching a corner walked the picture
// out from under your fingers, and the wheel ignored the cursor entirely.
//
// anchorX/anchorY are viewport coordinates (clientX/clientY). Leave them
// out — the +/- buttons do — to keep the old centre-anchored behaviour,
// which is what a button should do.
function setMsZoom(scale, anchorX, anchorY) {
  const prev = msScale;
  const next = Math.min(MS_MAX_ZOOM, Math.max(MS_MIN_ZOOM, scale));
  if (anchorX != null && prev > 0 && next !== prev) {
    // The untransformed centre is derived from the wrapper, NOT read back
    // with getBoundingClientRect(): the stage carries a .15s transform
    // transition, so a rect read during a wheel flurry is the half-animated
    // position and the anchor would drift a little further with every notch.
    // The stage is centred in the wrapper by flex — the same assumption
    // clampMsPan() already makes — so the centre is the wrapper is centre,
    // and the drawn centre is that plus the current translate.
    const wr = weavoWrap.getBoundingClientRect();
    const cx = wr.left + weavoWrap.clientWidth / 2 + msX;
    const cy = wr.top + weavoWrap.clientHeight / 2 + msY;
    msX -= ((anchorX - cx) / prev) * (next - prev);
    msY -= ((anchorY - cy) / prev) * (next - prev);
  }
  msScale = next;
  if (msScale === MS_MIN_ZOOM) { msX = 0; msY = 0; } else { clampMsPan(); }
  applyMsTransform();
}
function resetMsZoom() { msScale = 1; msX = 0; msY = 0; applyMsTransform(); }

// Zoom and pan survive a reload. iOS reloads this page on its own (memory
// pressure on a grid of thousands of cells, a pull-to-refresh gesture), and
// coming back to 100% after working your way into a corner of the mosaic was
// the part people noticed. Per campaign, per tab — sessionStorage, so it does
// not follow you to a new visit.
const MS_VIEW_KEY = 'weavo.msView';
// Held while a campaign is being drawn: renderWeavoGrid() resets the view to
// 100% before the cells exist, and that reset would otherwise save itself
// over the very value restoreMsView() is about to read back.
let msRestoring = false;
function saveMsView() {
  if (msRestoring || !currentProject) return;
  try {
    const all = JSON.parse(sessionStorage.getItem(MS_VIEW_KEY) || '{}');
    if (msScale <= MS_MIN_ZOOM) delete all[currentProject.id];
    else all[currentProject.id] = { s: msScale, x: msX, y: msY };
    sessionStorage.setItem(MS_VIEW_KEY, JSON.stringify(all));
  } catch (e) { /* private mode — the view just won't be remembered */ }
}
function restoreMsView(project) {
  if (!project) return;
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(MS_VIEW_KEY) || '{}')[project.id]; }
  catch (e) { return; }
  if (!saved || !(saved.s > MS_MIN_ZOOM)) return;
  msScale = Math.min(MS_MAX_ZOOM, Math.max(MS_MIN_ZOOM, saved.s));
  msX = saved.x || 0;
  msY = saved.y || 0;
  clampMsPan();          // the stage may be a different size than last time
  applyMsTransform();
}

msZoomInBtn.onclick = () => setMsZoom(msScale + MS_ZOOM_STEP);
msZoomOutBtn.onclick = () => setMsZoom(msScale - MS_ZOOM_STEP);
document.getElementById('weavo-zoom-reset').onclick = () => setMsZoom(MS_MIN_ZOOM);

// "Participate" — there's no per-project join flow (pool matching is
// automatic/global, see js/matching.js), so this reuses the exact same
// upload entry point the homepage's heroUploadBtn does.
document.getElementById('projectParticipateBtn').onclick = async () => {
  if (!me.id) { openAuthModal(); return; }
  // A member is first offered to become an artist (auth.js ensureArtist).
  if (typeof ensureArtist === 'function' && !(await ensureArtist())) return;
  location.href = `${profileUrl(me.id)}#upload`;
};
document.getElementById('projectShareBtn').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    toast(tr('linkCopied'));
  } catch (err) {
    console.error('copy link error:', err);
  }
};
document.getElementById('referencePreview').onclick = () => {
  const el = document.getElementById('referencePreview');
  const enlarged = el.classList.toggle('enlarged');
  el.setAttribute('aria-label', enlarged ? tr('shrinkPreview') : tr('enlargePreview'));
};
weavoWrap.addEventListener('wheel', e => {
  e.preventDefault();
  setMsZoom(msScale + (e.deltaY < 0 ? MS_ZOOM_STEP : -MS_ZOOM_STEP), e.clientX, e.clientY);
}, { passive: false });
addEventListener('resize', () => { if (currentProject) fitWeavoStage(currentProject); });

// drag-to-pan (mouse) when zoomed in — a plain click (no movement) still
// reaches the cell underneath so viewing artwork keeps working while zoomed.
let msDragging = false, msDidDrag = false, msStartX = 0, msStartY = 0, msOrigX = 0, msOrigY = 0;
weavoWrap.addEventListener('mousedown', e => {
  if (msScale <= MS_MIN_ZOOM) return;
  e.preventDefault();
  msDragging = true; msDidDrag = false;
  msStartX = e.clientX; msStartY = e.clientY;
  msOrigX = msX; msOrigY = msY;
  msStage.classList.add('no-transition');
  weavoWrap.classList.add('dragging');
});
addEventListener('mousemove', e => {
  if (!msDragging) return;
  const dx = e.clientX - msStartX, dy = e.clientY - msStartY;
  if (!msDidDrag && Math.hypot(dx, dy) > 4) msDidDrag = true;
  if (!msDidDrag) return;
  msX = msOrigX + dx; msY = msOrigY + dy;
  clampMsPan();
  applyMsTransform();
});
addEventListener('mouseup', () => {
  if (msDragging && msDidDrag) { weavoSuppressClick = true; setTimeout(() => { weavoSuppressClick = false; }, 0); }
  msDragging = false;
  msStage.classList.remove('no-transition');
  weavoWrap.classList.remove('dragging');
});

// pinch-to-zoom / one-finger pan (touch)
function msTouchDist(touches) {
  return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}
let msPinchStartDist = 0, msPinchStartScale = 1;
weavoWrap.addEventListener('touchstart', e => {
  if (e.touches.length === 2) {
    msPinchStartDist = msTouchDist(e.touches);
    msPinchStartScale = msScale;
    msStage.classList.add('no-transition');
  } else if (e.touches.length === 1 && msScale > MS_MIN_ZOOM) {
    msDragging = true; msDidDrag = false;
    msStartX = e.touches[0].clientX; msStartY = e.touches[0].clientY;
    msOrigX = msX; msOrigY = msY;
    msStage.classList.add('no-transition');
  }
}, { passive: true });
weavoWrap.addEventListener('touchmove', e => {
  if (e.touches.length === 2 && msPinchStartDist) {
    e.preventDefault();
    // The midpoint is read fresh every move, so moving both fingers
    // together pans as well as zooms — the gesture people expect.
    const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    setMsZoom(msPinchStartScale * (msTouchDist(e.touches) / msPinchStartDist), mx, my);
  } else if (e.touches.length === 1 && msDragging) {
    e.preventDefault();
    const dx = e.touches[0].clientX - msStartX, dy = e.touches[0].clientY - msStartY;
    if (!msDidDrag && Math.hypot(dx, dy) > 4) msDidDrag = true;
    msX = msOrigX + dx; msY = msOrigY + dy;
    clampMsPan();
    applyMsTransform();
  }
}, { passive: false });
weavoWrap.addEventListener('touchend', () => {
  if (msDragging && msDidDrag) { weavoSuppressClick = true; setTimeout(() => { weavoSuppressClick = false; }, 0); }
  msDragging = false; msPinchStartDist = 0;
  msStage.classList.remove('no-transition');
});

// ---------- admin: reshape project ----------
const reshapePicker = setupPicker('reshape-ref-picker');
document.getElementById('reshapeProjectBtn').onclick = () => {
  if (!me.isAdmin || !currentProject) return;
  document.getElementById('rs-width').value = currentProject.width;
  document.getElementById('rs-height').value = currentProject.height;
  document.getElementById('rs-error').textContent = '';
  reshapePicker.reset();
  document.getElementById('reshape-project-modal').classList.add('open');
};
document.getElementById('rs-cancel').onclick = () => document.getElementById('reshape-project-modal').classList.remove('open');
document.getElementById('reshape-project-modal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });

document.getElementById('rs-submit').onclick = async () => {
  const project = currentProject;
  if (!project) return;
  const width = parseInt(document.getElementById('rs-width').value, 10);
  const height = parseInt(document.getElementById('rs-height').value, 10);
  const errorEl = document.getElementById('rs-error');
  const file = reshapePicker.getFile();
  if (!file) { errorEl.textContent = tr('addReferenceImage'); return; }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 100 || height > 100 || width * height > 10000) {
    errorEl.textContent = tr('widthHeightRange');
    return;
  }
  errorEl.textContent = '';
  const btn = document.getElementById('rs-submit');
  btn.disabled = true;
  try {
    const imgEl = await loadImageEl(reshapePicker.getPreviewEl().src);
    const cells = imageToColorGrid(imgEl, width, height);
    if (!cells.length) { errorEl.textContent = tr('imageFullyTransparent'); return; }

    const { data: subData, error: subErr } = await sb.from('mosaic_submissions')
      .select('id,avg_r,avg_g,avg_b').eq('project_id', project.id).order('created_at', { ascending: true });
    if (subErr) { console.error('load submissions for reshape error:', subErr); toast(tr('couldNotReshapeProjectRetry')); return; }
    const submissions = subData || [];

    // A grid can now shrink below the current submission count: the oldest
    // submissions keep a spot in priority order, and anything left over is
    // returned to its artist's profile pool (by reshape_mosaic_project)
    // instead of blocking the reshape entirely.
    const droppedCount = Math.max(0, submissions.length - cells.length);
    const fitting = submissions.slice(0, cells.length);

    const proceed = await confirmDialog(
      droppedCount > 0
        ? tr('reshapeConfirmMessageWithDrop', { count: submissions.length, dropped: droppedCount })
        : tr('reshapeConfirmMessage', { count: submissions.length, plural: submissions.length === 1 ? '' : 's' }),
      { title: tr('reshapeConfirmTitle'), okLabel: tr('reshapeConfirmOk') }
    );
    if (!proceed) return;

    toast(tr('reshapingProject'));
    const referenceUrl = await uploadImage(file);
    if (!referenceUrl) return;
    // Static cell-color image for the new grid (common.js); null on failure,
    // in which case the project simply falls back to its pixel rows.
    const gridImageUrl = await uploadGridImage(cells, width, height);

    // Each surviving submission claims the closest-matching cell in the
    // new grid; the rest of the new grid is left open for pool matching.
    const matched = assignToClosestCells(
      fitting.map(s => ({ id: s.id, r: s.avg_r, g: s.avg_g, b: s.avg_b })),
      cells
    );
    const assignments = matched.map(({ item, cell }) => ({ submission_id: item.id, x: cell.x, y: cell.y }));
    const rpcCells = cells.map(c => ({ x: c.x, y: c.y, r: c.target_r, g: c.target_g, b: c.target_b }));

    const rpcArgs = {
      p_project_id: project.id,
      p_new_width: width,
      p_new_height: height,
      p_new_reference_url: referenceUrl,
      p_cells: rpcCells,
      p_assignments: assignments
    };
    let { error: rpcErr } = await sb.rpc('reshape_mosaic_project', { ...rpcArgs, p_grid_image_url: gridImageUrl });
    if (rpcErr && isSchemaMismatchError(rpcErr)) {
      // supabase_mosaic_grid_image.sql not applied yet — the older 6-argument RPC.
      ({ error: rpcErr } = await sb.rpc('reshape_mosaic_project', rpcArgs));
    }
    if (rpcErr) {
      console.error('reshape_mosaic_project error:', rpcErr);
      toast(tr('couldNotReshapeProjectMsg', { msg: rpcErr.message }));
      return;
    }

    document.getElementById('reshape-project-modal').classList.remove('open');
    toast(droppedCount > 0 ? tr('projectReshapedWithDrop', { dropped: droppedCount }) : tr('projectReshaped'));
    // The new grid opened fresh cells — try to backfill them from the pool
    // (including any pieces this same reshape just returned to it).
    runPoolMatching().catch(err => console.error('pool matching after reshape error:', err));
    // Share card for the new grid (common.js); ignored while the column
    // doesn't exist yet — the page then keeps using the site logo.
    const previewImageUrl = await uploadPreviewImage(cells, width, height);
    if (previewImageUrl) {
      const { error: pvErr } = await sb.from('mosaic_projects').update({ preview_image_url: previewImageUrl }).eq('id', project.id);
      if (pvErr && !isSchemaMismatchError(pvErr)) console.error('preview image update error:', pvErr);
    }
    openProject(project.id);
  } catch (err) {
    console.error('reshape project error:', err);
    toast(tr('couldNotReshapeProjectRetry'));
  } finally {
    btn.disabled = false;
  }
};

// Artwork no longer uploads directly into a project — it's uploaded to the
// artist's profile (see profile-view.js) and placed here automatically by
// runPoolMatching() (js/matching.js), triggered after upload, project
// creation, reshape, and removal-from-project.

window.onSubmissionDeleted = () => {
  if (!currentProject) return;
  // Sequential on purpose: renderColorsNeeded() subtracts the filled cells
  // renderWeavoGrid() has just found (currentFilledKeys).
  renderWeavoGrid(currentProject)
    .then(() => renderColorsNeeded(currentProject))
    .catch(err => console.error('re-render after delete error:', err));
};
// An edited title feeds the grid cells' alt text / list-view titles.
window.onSubmissionUpdated = () => {
  if (currentProject) renderWeavoGrid(currentProject);
};

authReady.then(async () => {
  // Path segment is 'campaigns' since the 2026-09-09 URL rename
  // (/{lang}/campaigns/{id}); the ?id= fallback still serves legacy links.
  const id = routeParam('campaigns', 'id');
  if (!id) { toast(tr('projectNotFound')); return; }
  await openProject(id);
});
