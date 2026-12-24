// Artwork lightbox — used by project.html (weavo grid + list view) and
// profile.html (submitted/saved art grids). Needs sb, me, tr, common.js
// (confirmDialog/miniAvatarEl/safeHref), and the d3 + topojson CDN scripts
// (for the artist's country locator map) already loaded on the page.
//
// A page that wants to refresh itself after a submission is deleted should
// define `window.onSubmissionDeleted = (sub) => {...}` before this loads.
"use strict";

const lbImg = document.getElementById('lightbox-img');
const lbStage = document.getElementById('lightboxStage');
const lbZoomLevel = document.getElementById('lightbox-zoom-level');
const lbZoomInBtn = document.getElementById('lightbox-zoom-in');
const lbZoomOutBtn = document.getElementById('lightbox-zoom-out');
const LB_MIN_ZOOM = 1, LB_MAX_ZOOM = 4, LB_ZOOM_STEP = 0.5;
let lbScale = 1, lbX = 0, lbY = 0;
let lbCurrentSub = null;

// ---------- the stickers on the buttons ----------
// css/hall-icons.css draws them; the three .hi-lb-* ones are in css/base.css.
// Put in here, once: the lightbox markup is copied across the pages, and its
// buttons only hold an empty <span class="icon">.
const LB_STICKERS = {
  'lb-like-btn': 'heart', 'lb-comments-btn': 'talk', 'lb-delete-btn': 'lb-trash', 'lb-remove-btn': 'minus',
  'lb-exhibit-btn': 'gallery', 'lb-report-btn': 'lb-flag', 'lb-block-btn': 'lb-block', 'lb-edit-btn': 'pencil',
  'lb-play-btn': 'puzzle', 'lb-color-btn': 'palette',
};
function lbSticker(name) {
  const ico = document.createElement('span');
  ico.className = 'hi hi-' + name;
  ico.setAttribute('aria-hidden', 'true');
  return ico;
}
for (const id of ['lb-like-btn', 'lb-comments-btn', 'lb-delete-btn', 'lb-remove-btn']) {
  document.querySelector(`#${id} .icon`)?.replaceWith(lbSticker(LB_STICKERS[id]));
}
// The zoom buttons' signs too (each has its own aria-label).
lbZoomOutBtn.replaceChildren(lbSticker('minus'));
lbZoomInBtn.replaceChildren(lbSticker('plus'));
document.getElementById('lightbox-close')?.replaceChildren(lbSticker('close'));

function applyLbTransform() {
  lbImg.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
  lbImg.classList.toggle('zoomed', lbScale > 1);
  lbZoomLevel.textContent = `${Math.round(lbScale * 100)}%`;
  lbZoomOutBtn.disabled = lbScale <= LB_MIN_ZOOM;
  lbZoomInBtn.disabled = lbScale >= LB_MAX_ZOOM;
}
function setLbZoom(scale) {
  lbScale = Math.min(LB_MAX_ZOOM, Math.max(LB_MIN_ZOOM, scale));
  if (lbScale > 1 && typeof lbUseOriginal === 'function') lbUseOriginal();
  if (lbScale === LB_MIN_ZOOM) { lbX = 0; lbY = 0; }
  applyLbTransform();
}
function resetLbZoom() { lbScale = 1; lbX = 0; lbY = 0; applyLbTransform(); }

// ---------- whose name to show ----------
// On the English pages an artist's or commenter's English name takes the
// place of the username copied into the row (common.js "English names and
// bios"). The list of those names may still be on its way when the lightbox
// opens: everything is drawn at once with what is known, and renameInLightbox()
// puts the English names in when they arrive.
function lbAuthorName(row) {
  // One's own is known without the list (js/auth.js fills in me.nameEn).
  if (CURRENT_LANG === 'en' && me.id && row.author_id === me.id && me.nameEn) return me.nameEn;
  return (typeof authorName === 'function' ? authorName(row) : row.author_name) || '';
}
// Names in the comments and the medal list keep their row, to be drawn again.
function drawLbName(el, row) {
  el.lbRow = row;
  el.textContent = lbAuthorName(row) || tr('anonymous');
}
// The same three things miniAvatarEl (common.js) makes of a name. In place:
// the picture may have been replaced by a newer one since.
function renameLbAvatar(link, name) {
  if (!link || !name) return;
  link.title = name;
  const img = link.querySelector('img');
  if (img) img.alt = tr('artistAvatarAlt', { name });
  else link.textContent = name.trim().charAt(0).toUpperCase() || '?';
}
function renameInLightbox(sub) {
  if (lbCurrentSub !== sub) return; // another artwork is on screen by now
  const nameEl = document.getElementById('lightbox-artist-name'), name = lbAuthorName(sub);
  if (sub.author_id && nameEl.textContent !== name) {
    nameEl.textContent = name;
    renameLbAvatar(document.querySelector('#lightbox-artist-avatar-wrap .mini-avatar'), name);
    describeLbImage(sub);
  }
  for (const el of document.querySelectorAll('#lightbox-comments-list .lbc-author, #lightboxMedals .lb-medal-name')) {
    if (!el.lbRow || el.textContent === (lbAuthorName(el.lbRow) || tr('anonymous'))) continue;
    drawLbName(el, el.lbRow);
    renameLbAvatar(el.parentElement.querySelector('.mini-avatar'), el.textContent);
  }
}

// ---------- lightbox artist card (larger avatar + bio + country map) ----------
// Renders instantly from the denormalized author_* fields already on the
// submission, then loadLightboxArtistDetails() below fetches the fuller
// profile (bio, current avatar, country) to fill in the rest.
function renderLightboxArtistCard(sub) {
  const cardEl = document.getElementById('lightbox-artist-card');
  const avatarWrap = document.getElementById('lightbox-artist-avatar-wrap');
  const nameBtn = document.getElementById('lightbox-artist-name');
  const aboutEl = document.getElementById('lightbox-artist-about');
  avatarWrap.innerHTML = '';
  document.getElementById('lightbox-artist-bio').textContent = '';
  aboutEl.classList.remove('visible');
  renderLightboxDisabilities([]);
  document.getElementById('lightbox-country-map').style.display = 'none';
  if (!sub.author_id) { cardEl.style.display = 'none'; return; }
  cardEl.style.display = '';
  avatarWrap.appendChild(miniAvatarEl(lbAuthorName(sub), sub.author_avatar_url, sub.author_id, 'lb-artist-avatar'));
  nameBtn.textContent = lbAuthorName(sub);
  nameBtn.href = profileUrl(sub.author_id);
}
// Lets you follow the artist straight from their artwork, without
// navigating to their profile page first. Hidden for your own artwork and
// when the card itself is hidden (no author_id — see renderLightboxArtistCard).
let lbArtistFollowToken = 0;
async function setupLightboxArtistFollow(sub) {
  const btn = document.getElementById('lightbox-artist-follow-btn');
  if (!btn) return; // not every page embedding the lightbox markup has this button
  const myToken = ++lbArtistFollowToken;
  if (!sub.author_id || sub.author_id === me.id) { btn.style.display = 'none'; return; }
  btn.style.display = '';
  btn.disabled = false;
  btn.classList.remove('following');
  btn.textContent = tr('followLabel');
  btn.onclick = () => toggleUserFollow(sub.author_id, btn);
  if (!me.id) return;
  const isFollowing = await fetchIsFollowing(me.id, sub.author_id);
  if (myToken !== lbArtistFollowToken) return; // a newer lightbox item opened while this was in flight
  btn.classList.toggle('following', isFollowing);
  btn.textContent = isFollowing ? tr('followingLabel') : tr('followLabel');
}
let lbArtistDetailsToken = 0;
async function loadLightboxArtistDetails(sub) {
  if (!sub.author_id) { renderLightboxCountryMap(null); return; }
  const myToken = ++lbArtistDetailsToken;
  // selectProfiles adds the English bio on the English pages, and does without
  // it by itself while that column is not there.
  const read = cols => selectProfiles(cols, c => sb.from('profiles').select(c).eq('id', sub.author_id).maybeSingle(), { bio: true });
  let { data: profile, error } = await read('avatar_url,bio,country_id,disabilities');
  // Without the disabilities column the rest of the card must still fill in.
  if (error) ({ data: profile } = await read('avatar_url,bio,country_id'));
  if (myToken !== lbArtistDetailsToken) return; // a newer lightbox item opened while this was in flight
  renderLightboxDisabilities((profile && profile.disabilities) || []);
  if (profile && profile.avatar_url) {
    const avatarWrap = document.getElementById('lightbox-artist-avatar-wrap');
    avatarWrap.innerHTML = '';
    avatarWrap.appendChild(miniAvatarEl(lbAuthorName(sub), profile.avatar_url, sub.author_id, 'lb-artist-avatar'));
  }
  const bio = shownBio(profile);
  document.getElementById('lightbox-artist-bio').textContent = bio;
  document.getElementById('lightbox-artist-about').classList.toggle('visible', !!bio);
  renderLightboxCountryMap(profile && profile.country_id);
}

// The kinds of disability the artist chose to list on their profile
// (2026-10-01), as small chips under their name — the same labels and the
// same filter as the profile page (profile-view.js): "no disability" and
// "prefer not to say" are not shown. The holder is made here, once, rather
// than in each of the 18 page copies of the lightbox markup.
function renderLightboxDisabilities(keys) {
  let el = document.getElementById('lightbox-artist-dis');
  if (!el) {
    const info = document.querySelector('#lightbox-artist-card .lb-artist-info');
    if (!info) return;
    el = document.createElement('div');
    el.id = 'lightbox-artist-dis';
    el.className = 'lb-artist-dis';
    info.appendChild(el);
  }
  el.textContent = '';
  const shown = (keys || []).filter(k => k !== 'no_disability' && k !== 'prefer_not_to_say');
  if (!shown.length || typeof disabilityLabel !== 'function') { el.hidden = true; return; }
  el.setAttribute('aria-label', tr('lbDisabilityAria'));
  for (const key of shown) {
    const chip = document.createElement('span');
    chip.className = 'lb-artist-dis-tag';
    chip.textContent = disabilityLabel(key);
    el.appendChild(chip);
  }
  el.hidden = false;
}

// ---------- "About the artist" / "About the artwork" cards ----------
// Two clearly separate cards (2026-10-01, from the user's mock-up): each has
// its own colour, sticker and heading, and folds away on its heading. Built on
// the existing markup at load — #lightbox-artist-about becomes the artist
// card, #lightbox-cap-desc is wrapped in the artwork card — so none of the
// 18 page copies change. The headings come from i18n, which also evens out
// the pages whose static label still said "아티스트 소개".
const LB_CARD_ICONS = { artist: 'hat', story: 'picture', process: 'pencil' };
function lbCardHead(kind, label) {
  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'lb-card-head';
  head.setAttribute('aria-expanded', 'true');
  head.innerHTML = '<span class="lb-card-title"></span><span class="lb-card-chev" aria-hidden="true"></span>';
  head.prepend(lbSticker(LB_CARD_ICONS[kind]));
  head.querySelector('.lb-card-title').textContent = label;
  head.addEventListener('click', () => {
    const card = head.parentElement;
    const open = card.classList.toggle('collapsed') === false;
    head.setAttribute('aria-expanded', String(open));
  });
  return head;
}
(function buildLbInfoCards() {
  const about = document.getElementById('lightbox-artist-about');
  const bio = document.getElementById('lightbox-artist-bio');
  if (about && bio && !about.classList.contains('lb-card')) {
    about.classList.add('lb-card', 'lb-card-artist');
    const oldLabel = about.querySelector('.lb-artist-about-label');
    if (oldLabel) oldLabel.remove();
    about.insertBefore(lbCardHead('artist', tr('lbArtistAbout')), bio);
    bio.classList.add('lb-card-body');
  }
  const desc = document.getElementById('lightbox-cap-desc');
  if (desc && !desc.closest('.lb-card')) {
    const card = document.createElement('section');
    card.id = 'lightbox-story';
    card.className = 'lb-card lb-card-story';
    card.hidden = true;
    desc.parentNode.insertBefore(card, desc);
    card.appendChild(lbCardHead('story', tr('lbArtStory')));
    card.appendChild(desc);
    desc.classList.add('lb-card-body');
  }
  // "Process story" card (2026-10-01): made here, after the artwork card,
  // since no page copy of the markup has an element for it.
  const story = document.getElementById('lightbox-story');
  if (story && !document.getElementById('lightbox-process')) {
    const card = document.createElement('section');
    card.id = 'lightbox-process';
    card.className = 'lb-card lb-card-process';
    card.hidden = true;
    card.appendChild(lbCardHead('process', tr('lbArtProcess')));
    const body = document.createElement('p');
    body.id = 'lightbox-cap-process';
    body.className = 'lb-card-body';
    card.appendChild(body);
    story.after(card);
  }
})();

// The process story is not in the list queries (ARTWORK_ROW_COLS) — those
// would fail outright on a database without the column — so it is read
// here, once per artwork, and kept on the row. A missing column simply
// leaves the card hidden (supabase_mosaic_art_process.sql).
function renderLightboxProcess(sub) {
  const card = document.getElementById('lightbox-process');
  const body = document.getElementById('lightbox-cap-process');
  if (!card || !body) return;
  const show = () => {
    body.textContent = sub.art_process || '';
    card.hidden = !sub.art_process;
  };
  card.hidden = true;
  if (sub.art_process !== undefined) { show(); return; }
  sb.from('mosaic_submissions').select('art_process').eq('id', sub.id).maybeSingle().then(({ data, error }) => {
    if (error || !data) return;
    sub.art_process = data.art_process || null;
    if (lbCurrentSub === sub) show();
  });
}

// The cards' colours from the admin "Design" tab (site options lb*): set as
// CSS variables on the root, which css/base.css reads with the shipped
// defaults as fallbacks — so an unreadable or stale settings row (or an old
// common.js without hexAlphaToRgba) simply leaves the defaults.
(function applyLbCardColors() {
  if (typeof getSiteSettings !== 'function' || typeof hexAlphaToRgba !== 'function') return;
  getSiteSettings().then(s => {
    const root = document.documentElement.style;
    for (const [cssVar, hex, alpha] of [
      ['--lb-artist-bg', s.lbArtistBg, s.lbArtistBgAlpha],
      ['--lb-artist-line', s.lbArtistLine, s.lbArtistLineAlpha],
      ['--lb-story-bg', s.lbStoryBg, s.lbStoryBgAlpha],
      ['--lb-story-line', s.lbStoryLine, s.lbStoryLineAlpha],
      ['--lb-process-bg', s.lbProcessBg, s.lbProcessBgAlpha],
      ['--lb-process-line', s.lbProcessLine, s.lbProcessLineAlpha],
    ]) {
      const v = hexAlphaToRgba(hex, alpha);
      if (v) root.setProperty(cssVar, v);
    }
  }).catch(() => {});
})();

// ---------- mini country locator map (bottom of lightbox sidebar) ----------
let worldTopoPromise = null;
function loadWorldTopo() {
  if (!worldTopoPromise) {
    worldTopoPromise = fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json').then(r => r.json());
  }
  return worldTopoPromise;
}
let lbCountryMapBuilt = false;
async function renderLightboxCountryMap(countryId) {
  const wrap = document.getElementById('lightbox-country-map');
  if (!countryId) { wrap.style.display = 'none'; return; }
  // The locator map is a nicety, and d3/topojson are 300KB — a page may
  // reasonably skip them (the game page does). Without them the map is
  // simply not shown; the lightbox itself must still open.
  if (typeof d3 === 'undefined' || typeof topojson === 'undefined') { wrap.style.display = 'none'; return; }
  let worldData;
  try { worldData = await loadWorldTopo(); }
  catch (e) { console.error('world map load error:', e); wrap.style.display = 'none'; return; }
  const svg = d3.select('#lb-country-map-svg');
  if (!lbCountryMapBuilt) {
    const W = 280, H = 150;
    const projection = d3.geoNaturalEarth1().scale(45).translate([W / 2, H / 2]);
    const path = d3.geoPath().projection(projection);
    const countries = topojson.feature(worldData, worldData.objects.countries);
    svg.selectAll('path.lb-country')
      .data(countries.features)
      .join('path')
      .attr('class', 'lb-country')
      .attr('d', path);
    lbCountryMapBuilt = true;
  }
  svg.selectAll('path.lb-country').classed('active', d => String(d.id) === String(countryId));
  document.getElementById('lb-country-map-label').textContent = countryName(countryId);
  wrap.style.display = 'block';
}

// ---------- add-to-portfolio multi-select dropdown ----------
// Built once here — rather than repeated in every page's static HTML —
// and inserted into .lightbox-actions, whose markup is identical across
// every page that embeds the lightbox (see the file banner comment). Shown
// to the artwork's own artist only: a portfolio holds one's own artworks
// (supabase_portfolios.sql B2 enforces it; applyLightboxOwnerControls
// hides the button for everyone else).
const lbExhibitWrap = document.createElement('div');
lbExhibitWrap.className = 'lb-exhibit-wrap';
lbExhibitWrap.innerHTML = `
  <button type="button" id="lb-exhibit-btn" class="lb-action-btn lb-exhibit-btn" aria-haspopup="true" aria-expanded="false">
    <span class="hi hi-${LB_STICKERS['lb-exhibit-btn']}" aria-hidden="true"></span><span class="lb-exhibit-label"></span><span class="lb-exhibit-caret" aria-hidden="true">&#9662;</span>
  </button>
  <div class="lb-exhibit-menu" id="lb-exhibit-menu"></div>`;
(() => {
  const actions = document.querySelector('.lightbox-actions');
  if (actions) actions.insertBefore(lbExhibitWrap, document.getElementById('lb-delete-btn'));
})();
const lbExhibitBtn = document.getElementById('lb-exhibit-btn');
const lbExhibitMenu = document.getElementById('lb-exhibit-menu');
if (lbExhibitBtn) lbExhibitBtn.querySelector('.lb-exhibit-label').textContent = tr('addToPortfolioBtn');

// ---------- report this artwork (built dynamically — same rationale as the
// exhibit dropdown above) ----------
const lbReportBtn = document.createElement('button');
lbReportBtn.type = 'button';
lbReportBtn.id = 'lb-report-btn';
lbReportBtn.className = 'lb-action-btn';
lbReportBtn.innerHTML = `<span>${tr('reportBtnLabel')}</span>`;
lbReportBtn.prepend(lbSticker(LB_STICKERS['lb-report-btn']));
lbReportBtn.setAttribute('aria-label', tr('reportAriaLabel_submission'));
(() => {
  const actions = document.querySelector('.lightbox-actions');
  if (actions) actions.appendChild(lbReportBtn);   // last, after what one came to do
})();
lbReportBtn.onclick = () => { if (lbCurrentSub) openReportModal('submission', lbCurrentSub.id); };

// ---------- block this artwork's author (sits next to Report — same
// rationale for building it here rather than in every page's markup) ----------
const lbBlockBtn = document.createElement('button');
lbBlockBtn.type = 'button';
lbBlockBtn.id = 'lb-block-btn';
lbBlockBtn.className = 'lb-action-btn';
lbBlockBtn.innerHTML = '<span class="lb-block-label"></span>';
lbBlockBtn.prepend(lbSticker(LB_STICKERS['lb-block-btn']));
(() => {
  const actions = document.querySelector('.lightbox-actions');
  if (actions) actions.appendChild(lbBlockBtn);
})();
function refreshLbBlockBtn() {
  if (!lbCurrentSub) return;
  const blocked = isUserBlocked(lbCurrentSub.author_id);
  lbBlockBtn.querySelector('.lb-block-label').textContent = tr(blocked ? 'unblockLabel' : 'blockLabel');
  lbBlockBtn.setAttribute('aria-label', tr(blocked ? 'unblockAriaLabel_submission' : 'blockAriaLabel_submission'));
  lbBlockBtn.classList.toggle('blocked', blocked);
}
lbBlockBtn.onclick = async () => {
  if (!lbCurrentSub) return;
  await toggleUserBlock(lbCurrentSub.author_id, lbBlockBtn);
  refreshLbBlockBtn();
  loadLightboxComments(lbCurrentSub); // re-filter now that the author's block state just changed
};

// ---------- edit this artwork's details (author only — button + modal built
// dynamically here, same rationale as the exhibit dropdown / report button
// above: keeps it out of every page's copy of the lightbox markup). Only the
// text detail fields are editable (the portfolio link left the form on
// 2026-10-01 — a saved link is kept and still shown); the image and its placement are not
// (that would be a delete-and-resubmit — see supabase_mosaic_edit_art_details.sql). ----------
const lbEditBtn = document.createElement('button');
lbEditBtn.type = 'button';
lbEditBtn.id = 'lb-edit-btn';
lbEditBtn.className = 'lb-action-btn';
lbEditBtn.style.display = 'none';
lbEditBtn.innerHTML = `<span>${tr('editArtworkBtn')}</span>`;
lbEditBtn.prepend(lbSticker(LB_STICKERS['lb-edit-btn']));
lbEditBtn.setAttribute('aria-label', tr('editArtworkTitle'));
(() => {
  const actions = document.querySelector('.lightbox-actions');
  if (actions) actions.insertBefore(lbEditBtn, document.getElementById('lb-delete-btn'));
})();

const lbEditModal = document.createElement('div');
lbEditModal.id = 'lb-edit-modal';
lbEditModal.className = 'modal-overlay';
lbEditModal.innerHTML = `
  <div class="modal-panel" id="lb-edit-dialog">
    <h3><span class="hi hi-pencil" aria-hidden="true"></span><span>${tr('editArtworkTitle')}</span></h3>
    <div class="field">
      <label for="lb-edit-title">${tr('artTitleLabel')} <span class="field-required">${tr('requiredHint')}</span></label>
      <input type="text" id="lb-edit-title" placeholder="${tr('artTitlePlaceholder')}" maxlength="80" required aria-required="true">
    </div>
    <div style="display:flex;gap:10px;">
      <div class="field" style="flex:1;">
        <label for="lb-edit-material">${tr('artMaterialLabel')} <span class="field-hint">${tr('optionalHint')}</span></label>
        <input type="text" id="lb-edit-material" placeholder="${tr('artMaterialPlaceholder')}" maxlength="100">
      </div>
      <div class="field" style="flex:1;">
        <label for="lb-edit-completed">${tr('artCompletedLabel')} <span class="field-hint">${tr('optionalHint')}</span></label>
        <input type="number" inputmode="numeric" id="lb-edit-completed" placeholder="${tr('artYearPlaceholder')}" min="${MIN_ART_YEAR}" max="">
      </div>
    </div>
    <div class="field">
      <label for="lb-edit-desc">${tr('artStatementLabel')} <span class="field-hint">${tr('optionalHint')}</span></label>
      <textarea id="lb-edit-desc" placeholder="${tr('artStatementPlaceholder')}" maxlength="500"></textarea>
    </div>
    <div class="field" id="lb-edit-process-row" style="display:none;">
      <label for="lb-edit-process">${tr('artProcessLabel')} <span class="field-hint">${tr('optionalHint')}</span></label>
      <textarea id="lb-edit-process" placeholder="${tr('artProcessPlaceholder')}" maxlength="500"></textarea>
    </div>
    <div class="field" id="lb-edit-optout-row" style="display:none;">
      <label class="lb-edit-check"><input type="checkbox" id="lb-edit-optout"> ${tr('editOptOutColoring')}</label>
    </div>
    <div class="field" id="lb-edit-pattern-row" style="display:none;">
      <label class="lb-edit-check"><input type="checkbox" id="lb-edit-pattern"> ${tr('editOptOutPattern')}</label>
    </div>
    <div class="field" id="lb-edit-private-row" style="display:none;">
      <label class="lb-edit-check"><input type="checkbox" id="lb-edit-private"> ${tr('editPrivateArtwork')}</label>
      <div class="lb-edit-private-hint">${tr('editPrivateArtworkHint')}</div>
    </div>
    <div class="field-error" id="lb-edit-error"></div>
    <div class="modal-actions">
      <button type="button" id="lb-edit-cancel" class="btn-cancel">${tr('cancelLabel')}</button>
      <button type="button" id="lb-edit-save" class="btn-primary">${tr('saveLabel')}</button>
    </div>
  </div>`;
document.body.appendChild(lbEditModal);

function closeLbEditModal() { lbEditModal.classList.remove('open'); }
lbEditModal.querySelector('#lb-edit-cancel').onclick = closeLbEditModal;
lbEditModal.addEventListener('click', e => { if (e.target === lbEditModal) closeLbEditModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && lbEditModal.classList.contains('open')) closeLbEditModal(); });

function openLbEditModal() {
  const sub = lbCurrentSub;
  if (!sub) return;
  lbEditModal.querySelector('#lb-edit-title').value = sub.art_title || '';
  lbEditModal.querySelector('#lb-edit-material').value = sub.art_material || '';
  const completedEl = lbEditModal.querySelector('#lb-edit-completed');
  // Year-only field (stored as YYYY-01-01 — see artDateToYear in common.js).
  completedEl.max = new Date().getFullYear();
  completedEl.value = artDateToYear(sub.art_completed_date);
  lbEditModal.querySelector('#lb-edit-desc').value = sub.art_description || '';
  lbEditModal.querySelector('#lb-edit-error').textContent = '';
  // The opt-out column exists only once supabase_pixel_game.sql is applied;
  // the row shows when it can be read.
  const optRow = lbEditModal.querySelector('#lb-edit-optout-row');
  optRow.style.display = 'none';
  sb.from('mosaic_submissions').select('coloring_opt_out').eq('id', sub.id).maybeSingle().then(({ data, error }) => {
    if (error || !data || lbCurrentSub !== sub) return;
    sub.coloring_opt_out = !!data.coloring_opt_out;
    lbEditModal.querySelector('#lb-edit-optout').checked = sub.coloring_opt_out;
    optRow.style.display = '';
  });
  // Left out of the hall's clothes (updates/0062_hall_patches.sql) — same pattern.
  const patternRow = lbEditModal.querySelector('#lb-edit-pattern-row');
  patternRow.style.display = 'none';
  sb.from('mosaic_submissions').select('pattern_opt_out').eq('id', sub.id).maybeSingle().then(({ data, error }) => {
    if (error || !data || lbCurrentSub !== sub) return;
    sub.pattern_opt_out = !!data.pattern_opt_out;
    lbEditModal.querySelector('#lb-edit-pattern').checked = sub.pattern_opt_out;
    patternRow.style.display = '';
  });
  // The process story (supabase_mosaic_art_process.sql) — same pattern.
  const procRow = lbEditModal.querySelector('#lb-edit-process-row');
  procRow.style.display = 'none';
  lbEditModal.querySelector('#lb-edit-process').value = '';
  sb.from('mosaic_submissions').select('art_process').eq('id', sub.id).maybeSingle().then(({ data, error }) => {
    if (error || !data || lbCurrentSub !== sub) return;
    sub.art_process = data.art_process || null;
    lbEditModal.querySelector('#lb-edit-process').value = sub.art_process || '';
    procRow.style.display = '';
  });
  // Same for the visibility flag (supabase_portfolios.sql) — its own read,
  // so one missing column does not hide the other row.
  const privRow = lbEditModal.querySelector('#lb-edit-private-row');
  privRow.style.display = 'none';
  sb.from('mosaic_submissions').select('is_public').eq('id', sub.id).maybeSingle().then(({ data, error }) => {
    if (error || !data || lbCurrentSub !== sub) return;
    sub.is_public = data.is_public !== false;
    lbEditModal.querySelector('#lb-edit-private').checked = !sub.is_public;
    privRow.style.display = '';
  });
  lbEditModal.classList.add('open');
}
lbEditBtn.onclick = openLbEditModal;

lbEditModal.querySelector('#lb-edit-save').onclick = async () => {
  const sub = lbCurrentSub;
  if (!sub) return;
  const errorEl = lbEditModal.querySelector('#lb-edit-error');
  // A title is required here too, the same rule as the upload form
  // (profile-view.js, 2026-10-01) — otherwise an edit could take it away again.
  const titleEl = lbEditModal.querySelector('#lb-edit-title');
  if (!titleEl.value.trim()) { errorEl.textContent = tr('titleRequired'); titleEl.focus(); return; }
  const completedYear = artYearToDate(lbEditModal.querySelector('#lb-edit-completed').value);
  if (completedYear.error) { errorEl.textContent = completedYear.error; return; }
  errorEl.textContent = '';
  const patch = {
    art_title: lbEditModal.querySelector('#lb-edit-title').value.trim() || null,
    art_material: lbEditModal.querySelector('#lb-edit-material').value.trim() || null,
    art_completed_date: completedYear.date,
    art_description: lbEditModal.querySelector('#lb-edit-desc').value.trim() || null,
  };
  const saveBtn = lbEditModal.querySelector('#lb-edit-save');
  saveBtn.disabled = true;
  const { error } = await sb.from('mosaic_submissions').update(patch).eq('id', sub.id);
  saveBtn.disabled = false;
  if (error) { console.error('edit artwork error:', error); errorEl.textContent = tr('couldNotUpdateArtwork'); return; }
  Object.assign(sub, patch);
  // The process story is its own update too — the column may not exist yet
  // (supabase_mosaic_art_process.sql); the row only shows once it was read.
  const procRow = lbEditModal.querySelector('#lb-edit-process-row');
  if (procRow.style.display !== 'none') {
    const proc = lbEditModal.querySelector('#lb-edit-process').value.trim() || null;
    if (proc !== (sub.art_process || null)) {
      const { error: procErr } = await sb.from('mosaic_submissions').update({ art_process: proc }).eq('id', sub.id);
      if (procErr) { console.error('process story update error:', procErr); toast(tr('couldNotUpdateArtwork')); }
      else sub.art_process = proc;
    }
    renderLightboxProcess(sub);
  }
  // Opt-out is its own update: the column may not exist yet, and a failure
  // here must not undo the details that were just saved.
  const optRow = lbEditModal.querySelector('#lb-edit-optout-row');
  if (optRow.style.display !== 'none') {
    const optOut = lbEditModal.querySelector('#lb-edit-optout').checked;
    if (optOut !== !!sub.coloring_opt_out) {
      const { error: optErr } = await sb.from('mosaic_submissions').update({ coloring_opt_out: optOut }).eq('id', sub.id);
      if (optErr) console.error('coloring opt-out update error:', optErr);
      else { sub.coloring_opt_out = optOut; renderLightboxColoring(sub); }
    }
  }
  if (lbEditModal.querySelector('#lb-edit-pattern-row').style.display !== 'none') {
    const unworn = lbEditModal.querySelector('#lb-edit-pattern').checked;
    if (unworn !== !!sub.pattern_opt_out) {
      const { error: patternErr } = await sb.from('mosaic_submissions').update({ pattern_opt_out: unworn }).eq('id', sub.id);
      if (patternErr) console.error('pattern opt-out update error:', patternErr);
      else sub.pattern_opt_out = unworn;
    }
  }
  // Visibility too is its own update (supabase_portfolios.sql): the trigger
  // behind it pulls a newly private artwork out of the campaign, and a newly
  // public one is offered to the matching pass right away.
  const privRow = lbEditModal.querySelector('#lb-edit-private-row');
  let visibilityToast = null;
  if (privRow.style.display !== 'none') {
    const wantPublic = !lbEditModal.querySelector('#lb-edit-private').checked;
    if (wantPublic !== (sub.is_public !== false)) {
      const { error: visErr } = await sb.from('mosaic_submissions').update({ is_public: wantPublic }).eq('id', sub.id);
      if (visErr) { console.error('artwork visibility update error:', visErr); toast(tr('couldNotUpdateVisibility')); }
      else {
        sub.is_public = wantPublic;
        visibilityToast = tr(wantPublic ? 'artworkNowPublicToast' : 'artworkNowPrivateToast');
        if (wantPublic && typeof runPoolMatching === 'function') runPoolMatching().catch(err => console.error('pool matching after publish error:', err));
        renderLightboxColoring(sub);
        renderLightboxPieceUsage(sub).then(u => renderLightboxPlay(sub, u));
        renderLightboxFlowers(sub);
      }
    }
  }
  applyArtDetailsToCaption(sub);
  closeLbEditModal();
  toast(visibilityToast || tr('artworkUpdatedToast'));
  // Lets the host page refresh anything showing the old title/details
  // (thumbnail alt/tooltips, meta tags) — same hook shape as onSubmissionDeleted.
  if (typeof window.onSubmissionUpdated === 'function') window.onSubmissionUpdated(sub);
};

function lbExhibitRowEl(collection) {
  const row = document.createElement('label');
  row.className = 'lb-exhibit-row';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  const items = collection.mosaic_collection_items || [];
  checkbox.checked = items.some(i => i.submission_id === lbCurrentSub.id);
  checkbox.onchange = async () => {
    checkbox.disabled = true;
    let error;
    if (checkbox.checked) {
      ({ error } = await sb.from('mosaic_collection_items').insert({ collection_id: collection.id, submission_id: lbCurrentSub.id, position: items.length }));
      if (error && isSchemaMismatchError(error)) ({ error } = await sb.from('mosaic_collection_items').insert({ collection_id: collection.id, submission_id: lbCurrentSub.id }));
    } else {
      ({ error } = await sb.from('mosaic_collection_items').delete().eq('collection_id', collection.id).eq('submission_id', lbCurrentSub.id));
    }
    checkbox.disabled = false;
    if (error) { console.error('update portfolio item error:', error); toast(tr('couldNotUpdateCollection')); checkbox.checked = !checkbox.checked; return; }
    if (checkbox.checked) items.push({ submission_id: lbCurrentSub.id });
    else { const idx = items.findIndex(i => i.submission_id === lbCurrentSub.id); if (idx !== -1) items.splice(idx, 1); }
  };
  const name = document.createElement('span'); name.textContent = collection.title;
  row.append(checkbox, name);
  return row;
}
function lbExhibitNewRowEl() {
  const wrap = document.createElement('div'); wrap.className = 'lb-exhibit-new';
  const input = document.createElement('input');
  input.type = 'text'; input.placeholder = tr('newPortfolioTitlePlaceholder'); input.maxLength = 80;
  const createBtn = document.createElement('button');
  createBtn.type = 'button'; createBtn.textContent = tr('createLabel');
  createBtn.onclick = async () => {
    const title = input.value.trim();
    if (!title) return;
    createBtn.disabled = true;
    // A quick new portfolio is public (listed) — it has this artwork in it
    // from the start; the owner can narrow that on its page.
    const { data: created, error: createErr } = await sb.from('mosaic_collections')
      .insert({ owner_id: me.id, title, is_public: true, is_published: true, published_at: new Date().toISOString() }).select('id,title').single();
    if (createErr) { console.error('create portfolio error:', createErr); toast(tr('couldNotCreateCollectionRetry')); createBtn.disabled = false; return; }
    let { error: addErr } = await sb.from('mosaic_collection_items').insert({ collection_id: created.id, submission_id: lbCurrentSub.id, position: 0 });
    if (addErr && isSchemaMismatchError(addErr)) ({ error: addErr } = await sb.from('mosaic_collection_items').insert({ collection_id: created.id, submission_id: lbCurrentSub.id }));
    if (addErr) console.error('add to new portfolio error:', addErr);
    createBtn.disabled = false;
    input.value = '';
    toast(tr('collectionCreatedToast'));
    renderLbExhibitMenu();
  };
  input.onkeydown = e => { if (e.key === 'Enter') createBtn.click(); };
  wrap.append(input, createBtn);
  return wrap;
}
async function renderLbExhibitMenu() {
  lbExhibitMenu.innerHTML = `<div class="lb-exhibit-loading">${tr('loading')}</div>`;
  const { data, error } = await sb.from('mosaic_collections')
    .select('id,title,mosaic_collection_items(submission_id)')
    .eq('owner_id', me.id)
    .order('created_at', { ascending: false });
  if (error) { console.error('load my portfolios error:', error); lbExhibitMenu.innerHTML = ''; toast(tr('couldNotLoadCollections')); return; }
  lbExhibitMenu.innerHTML = '';
  const collections = data || [];
  if (!collections.length) {
    const empty = document.createElement('div'); empty.className = 'lb-exhibit-empty'; empty.textContent = tr('noCollectionsYet');
    lbExhibitMenu.appendChild(empty);
  } else {
    for (const c of collections) lbExhibitMenu.appendChild(lbExhibitRowEl(c));
  }
  lbExhibitMenu.appendChild(lbExhibitNewRowEl());
}
function closeLbExhibitMenu() {
  if (!lbExhibitBtn) return;
  lbExhibitMenu.classList.remove('open');
  lbExhibitBtn.classList.remove('open');
  lbExhibitBtn.setAttribute('aria-expanded', 'false');
}
lbExhibitBtn?.addEventListener('click', e => {
  e.stopPropagation();
  if (!me.id) { openAuthModal(); return; }
  const willOpen = !lbExhibitMenu.classList.contains('open');
  closeLbExhibitMenu();
  if (!willOpen) return;
  lbExhibitMenu.classList.add('open');
  lbExhibitBtn.classList.add('open');
  lbExhibitBtn.setAttribute('aria-expanded', 'true');
  renderLbExhibitMenu();
});
document.addEventListener('click', e => { if (!lbExhibitWrap.contains(e.target)) closeLbExhibitMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLbExhibitMenu(); });

// What the picture is called to those who cannot see it.
function describeLbImage(sub) {
  const name = lbAuthorName(sub) || tr('anonymous');
  lbImg.alt = sub.art_title ? tr('artworkThumbAlt', { title: sub.art_title, name }) : tr('artworkImgAltFallback', { name });
}

// Fills in every piece of the shared lightbox/artwork markup from a
// submission row. Used both by openLightbox() below (the in-context modal
// on project.html/profile.html) and directly by artwork.js on the
// standalone /artworks/{id} page, which reuses this same markup inline
// (no modal chrome, nothing to open/close) so a single implementation
// backs both surfaces.
// Writes just the editable text details (title, material, completed date,
// statement, link) plus the image alt into the shared caption markup. Split
// out of populateLightboxContent so the "Edit" save path can re-render these
// in place without re-fetching comments/likes/artist details.
function applyArtDetailsToCaption(sub) {
  describeLbImage(sub);
  document.getElementById('lightbox-cap-title').textContent = sub.art_title || '';
  document.getElementById('lightbox-cap-meta').textContent = [
    sub.is_public === false ? tr('privateBadge') : null,
    sub.art_material || null,
    sub.art_completed_date ? fmtCompletedYear(sub.art_completed_date) : null,
  ].filter(Boolean).join(' · ');
  renderLightboxPieceNote(sub);
  document.getElementById('lightbox-cap-desc').textContent = sub.art_description || '';
  const storyCard = document.getElementById('lightbox-story');
  if (storyCard) storyCard.hidden = !sub.art_description;
  const linkEl = document.getElementById('lightbox-cap-link');
  const href = sub.art_link ? safeHref(sub.art_link) : null;
  if (href) { linkEl.textContent = sub.art_link; linkEl.href = href; }
  else { linkEl.textContent = ''; linkEl.removeAttribute('href'); }
}

// Opened from a mosaic cell holding a PIECE of this artwork: say which
// piece (row/column of the n×n cut) under the title, with a mini grid
// marking it (supabase_mosaic_pieces.sql). The element is made here, once,
// rather than in every page copy of the caption markup.
function renderLightboxPieceNote(sub) {
  let el = document.getElementById('lightbox-cap-piece');
  if (!el) {
    el = document.createElement('div'); el.id = 'lightbox-cap-piece';
    document.getElementById('lightbox-cap-meta').insertAdjacentElement('afterend', el);
  }
  el.textContent = '';
  const piece = sub.piece;
  if (!piece || !(piece.n > 1)) { el.style.display = 'none'; return; }
  const grid = document.createElement('span'); grid.className = 'lb-piece-grid';
  grid.style.gridTemplateColumns = `repeat(${piece.n}, 1fr)`;
  for (let i = 0; i < piece.n * piece.n; i++) {
    const cell = document.createElement('i');
    if (i === piece.row * piece.n + piece.col) cell.className = 'on';
    grid.appendChild(cell);
  }
  const text = document.createElement('span');
  text.textContent = tr('pieceOfArtwork', { row: piece.row + 1, col: piece.col + 1, n: piece.n });
  el.append(grid, text);
  el.style.display = '';
}

// "12/49 pieces in the campaign mosaic (24%)" for a cut artwork — one
// small query per open (supabase_mosaic_pieces.sql), in the popup and on
// the standalone artwork page alike. artwork.html carries the element;
// the other pages get it made here, under the piece note.
// Who holds this artwork's medals. Built in JS rather than added to the
// lightbox markup because that markup is duplicated across 14 pages — the
// piece-usage row above does the same for the same reason.
//
// Additive: no SQL applied, no records, or a request that fails leaves the
// block hidden and the rest of the lightbox untouched.
// Same shape the game screen uses, so a time reads the same everywhere.
function lbFmtMs(ms) {
  const total = Math.max(0, Number(ms) || 0) / 1000;
  if (total < 60) return tr('gameDurSec', { s: total.toFixed(2) });
  const m = Math.floor(total / 60);
  return tr('gameDurMin', { m, s: (total - m * 60).toFixed(2) });
}
// "Play this artwork" — the game page takes ?artwork= and opens the start
// dialog for it. Shown only when the game is on AND at least one piece of
// this artwork is actually sitting in a mosaic; without pieces there is
// nothing to hunt, and the game page would only be able to apologise.
// Built here rather than in markup because the lightbox markup is copied
// across 14 pages.
async function renderLightboxPlay(sub, usage) {
  const actions = document.querySelector('.lightbox-actions');
  if (!actions) return;
  let btn = document.getElementById('lb-play-btn');
  if (!btn) {
    btn = document.createElement('a');
    btn.id = 'lb-play-btn';
    btn.className = 'lb-action-btn';
    const label = document.createElement('span'); label.id = 'lb-play-label';
    btn.append(lbSticker(LB_STICKERS['lb-play-btn']), label);
    // The two games stand together, right after the comments.
    actions.insertBefore(btn, document.getElementById('lb-color-btn') || lbExhibitWrap);
  }
  btn.style.display = 'none';
  const id = sub.parent_id != null ? sub.parent_id : sub.id;
  if (!id || sub.is_public === false) return;
  let u = usage;
  // usage is only handed in for a whole artwork; a piece opened from the
  // campaign grid needs its parent looked up.
  if (u == null && sub.parent_id != null && typeof fetchPieceUsage === 'function') {
    u = await fetchPieceUsage(id);
  }
  if (!u || !(u.placed > 0)) return;
  let on = true;
  try { on = (await getSiteSettings()).gameEnabled !== false; } catch (e) {}
  if (!on || lbCurrentSub !== sub) return;
  document.getElementById('lb-play-label').textContent = tr('lbPlayGame');
  btn.href = `/${CURRENT_LANG}/game?artwork=${encodeURIComponent(id)}`;
  btn.style.display = '';
}
// "Color this artwork" — the coloring page takes ?artwork=. Shown when the
// coloring game is on and the artist has not opted this artwork out; the
// page itself says so if the picture cannot be made into a board.
async function renderLightboxColoring(sub) {
  const actions = document.querySelector('.lightbox-actions');
  if (!actions) return;
  let btn = document.getElementById('lb-color-btn');
  if (!btn) {
    btn = document.createElement('a');
    btn.id = 'lb-color-btn';
    btn.className = 'lb-action-btn';
    const label = document.createElement('span'); label.id = 'lb-color-label';
    btn.append(lbSticker(LB_STICKERS['lb-color-btn']), label);
    actions.insertBefore(btn, lbExhibitWrap);
  }
  btn.style.display = 'none';
  const id = sub.parent_id != null ? sub.parent_id : sub.id;
  if (!id || sub.coloring_opt_out || sub.is_public === false) return;
  let on = true;
  try { on = (await getSiteSettings()).pixelGameEnabled !== false; } catch (e) {}
  if (!on || lbCurrentSub !== sub) return;
  document.getElementById('lb-color-label').textContent = tr('lbColorGame');
  btn.href = `/${CURRENT_LANG}/coloring?artwork=${encodeURIComponent(id)}`;
  btn.style.display = '';
}
async function renderLightboxMedals(sub) {
  let el = document.getElementById('lightboxMedals');
  if (!el) {
    el = document.createElement('div'); el.id = 'lightboxMedals'; el.className = 'lb-medals';
    // On the picture, bottom right — the records belong to the artwork you
    // are looking at, and the caption column is already a long read. Like
    // the zoom toolbar it stands on its own milk, so it can be read over
    // any picture.
    const stage = document.getElementById('lightboxStage') || document.getElementById('artworkStage');
    if (!stage) return;
    stage.appendChild(el);
  }
  el.style.display = 'none'; el.textContent = '';
  // A piece has no records of its own — its artwork does.
  const id = sub.parent_id != null ? sub.parent_id : sub.id;
  if (!id) return;
  let rows = null;
  try {
    const { data, error } = await sb.rpc('game_artwork_medals', { p_artwork_id: id });
    if (error) {
      if (error.code !== 'PGRST202' && error.code !== '42883') console.error('load artwork medals error:', error);
      return;
    }
    rows = data;
  } catch (e) { console.error('load artwork medals threw:', e); return; }
  if (!Array.isArray(rows) || !rows.length) return;
  if (lbCurrentSub !== sub) return;   // another artwork opened while this was in flight

  const head = document.createElement('div');
  head.className = 'lb-medals-head';
  head.append(lbSticker('trophy'), tr('lbMedalsHead'));
  el.appendChild(head);
  for (const r of rows) {
    const rank = Number(r.rank) || 1;
    const row = document.createElement('div');
    row.className = 'lb-medal-row';
    const ico = document.createElement('span');
    ico.className = 'lb-medal-ico';
    // The place in a medal-coloured disc (.medal, base.css).
    if (rank >= 1 && rank <= 3) { ico.className += ' medal medal-' + rank; ico.textContent = String(rank); }
    const name = document.createElement('a');
    name.className = 'lb-medal-name';
    name.href = profileUrl(r.username || r.user_id);
    drawLbName(name, { author_id: r.user_id, author_name: r.username });
    const time = document.createElement('span');
    time.className = 'lb-medal-time';
    time.textContent = lbFmtMs(r.elapsed_ms);
    row.append(ico, name, time);
    el.appendChild(row);
  }
  el.style.display = '';
}
// Flowers this artwork was given in the exhibition hall (supabase_hall.sql):
// every one ever laid, gone or not — for its artist only.
async function renderLightboxFlowers(sub) {
  let el = document.getElementById('artworkFlowers');
  if (!el) {
    el = document.createElement('div'); el.id = 'artworkFlowers'; el.className = 'artwork-flowers';
    const anchor = document.getElementById('artworkPieceUsage') || document.getElementById('lightbox-cap-meta');
    if (!anchor) return;
    anchor.insertAdjacentElement('afterend', el);
  }
  el.style.display = 'none'; el.textContent = '';
  if (!me.id || sub.author_id !== me.id || typeof fetchMyFlowerTotals !== 'function') return;
  const totals = await fetchMyFlowerTotals();
  const n = (totals && totals.get(Number(sub.parent_id != null ? sub.parent_id : sub.id))) || 0;
  if (!n || lbCurrentSub !== sub) return;
  el.append(lbSticker('flower'), tr('flowersReceived', { n }));
  el.title = tr('flowersReceivedNote');
  el.style.display = '';
}
async function renderLightboxPieceUsage(sub) {
  let el = document.getElementById('artworkPieceUsage');
  if (!el) {
    el = document.createElement('div'); el.id = 'artworkPieceUsage'; el.className = 'piece-usage';
    const anchor = document.getElementById('lightbox-cap-piece') || document.getElementById('lightbox-cap-meta');
    anchor.insertAdjacentElement('afterend', el);
  }
  el.style.display = 'none'; el.textContent = '';
  if (sub.parent_id || typeof fetchPieceUsage !== 'function') return;
  const u = await fetchPieceUsage(sub.id);
  if (!u || lbCurrentSub !== sub) return; // nothing cut, or another artwork opened meanwhile
  const bar = document.createElement('span'); bar.className = 'piece-usage-bar';
  const fill = document.createElement('span'); fill.style.width = `${u.pct}%`; bar.appendChild(fill);
  const text = document.createElement('span');
  text.textContent = tr('artworkPieceUsage', { placed: u.placed, total: u.total, pct: u.pct });
  el.append(bar, text);
  el.style.display = '';
  return u;
}

// The like/comments/exhibit buttons are the same for everyone, but Edit,
// Delete, Report and admin "Remove from project" depend on who's signed in
// — and `me` is a mutable global that auth.js reassigns on every auth-state
// change (token refresh, tab refocus, a transient null session). Split out
// so it can be re-run on 'weavo:authchange' (below) if a lightbox is open
// when auth settles/flips, instead of being frozen to whatever `me` was the
// moment the lightbox opened.
function applyLightboxOwnerControls(sub) {
  const isOwner = !!(me.id && me.id === sub.author_id);
  lbReportBtn.style.display = isOwner ? 'none' : '';
  lbExhibitWrap.style.display = isOwner ? '' : 'none';   // a portfolio holds one's own artworks
  lbBlockBtn.style.display = isOwner ? 'none' : '';
  refreshLbBlockBtn();
  const deleteBtn = document.getElementById('lb-delete-btn');
  deleteBtn.style.display = isOwner ? '' : 'none';
  deleteBtn.onclick = () => deleteWeavoSubmission(sub);
  lbEditBtn.style.display = isOwner ? '' : 'none';
  const removeBtn = document.getElementById('lb-remove-btn');
  // A cut artwork opened from one of its pieces can be pulled out too —
  // unmatch_submission releases every piece of it.
  removeBtn.style.display = (me.isAdmin && !isOwner && (sub.project_id || sub.piece)) ? '' : 'none';
  removeBtn.onclick = () => removeSubmissionFromProject(sub);
}
document.addEventListener('weavo:authchange', () => {
  if (lbCurrentSub) applyLightboxOwnerControls(lbCurrentSub);
});

// The <img> is one element reused by every artwork, so assigning a new src
// does NOT clear the old picture — the browser keeps painting the previous
// artwork until the new bytes arrive. On a big original that is seconds of
// showing the wrong piece, and it reads as "the lightbox opened the thing I
// clicked before".
//
// So: drop the old picture first, put the 480px thumbnail up immediately
// (the grid that was just clicked already has it cached, so this is the
// same frame), and swap in the original only once it has fully decoded in
// a detached Image. The swap is then instant — the bytes are already in the
// cache — and every frame in between shows the RIGHT artwork, just softer.
// Artworks from before thumbnails existed have no thumb_url; those show the
// empty placeholder until the original lands, which is still better than
// the previous picture.
//
// Left alone, the thumbnail sits at its own 480px and then jumps to the
// original's size. So while it is up we size it to exactly the box the
// original will get (same max-width/max-height clamp as the CSS), soften
// it slightly, and the swap reads as the same picture sharpening in place.
// Only inside the modal: the standalone artwork page already stretches
// the <img> through its width attribute.
let lbImgToken = 0;
function lbImgLimit(value, base) {
  if (!value || value === 'none') return Infinity;
  const n = parseFloat(value);
  if (!isFinite(n)) return Infinity;
  return value.endsWith('%') ? base * n / 100 : n;
}
// Fit (w, h) into the box the CSS allows the <img>. `upscale` false means the
// true size is known and, like the CSS, the image never grows past it.
function lbImgFit(w, h, upscale) {
  const st = getComputedStyle(lbStage);
  const boxW = lbStage.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  const boxH = lbStage.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
  if (!(boxW > 0) || !(boxH > 0)) return null; // modal not laid out yet
  const im = getComputedStyle(lbImg);
  // The paper round the picture is a box-shadow and takes no room. Should the
  // <img> ever get a border or padding (box-sizing:border-box), the picture
  // itself gets the limit minus that, and the size set on the element must
  // add it back — otherwise the stand-in comes out a couple of pixels off
  // the settled image.
  const bx = im.boxSizing === 'border-box' ? parseFloat(im.borderLeftWidth) + parseFloat(im.borderRightWidth) + parseFloat(im.paddingLeft) + parseFloat(im.paddingRight) : 0;
  const by = im.boxSizing === 'border-box' ? parseFloat(im.borderTopWidth) + parseFloat(im.borderBottomWidth) + parseFloat(im.paddingTop) + parseFloat(im.paddingBottom) : 0;
  let s = Math.min((lbImgLimit(im.maxWidth, boxW) - bx) / w, (lbImgLimit(im.maxHeight, boxH) - by) / h);
  if (!upscale) s = Math.min(1, s);
  // Not rounded: the browser lays the settled image out at fractional
  // pixels too, so a rounded stand-in could still be off by a pixel.
  return isFinite(s) && s > 0 ? { w: w * s + bx, h: h * s + by } : null;
}
function clearLbImgSize() { lbImg.style.width = ''; lbImg.style.height = ''; }
function setLightboxImage(sub) {
  const token = ++lbImgToken;
  lbWantOriginal = false;
  // The sharp image (display copy / original) comes straight from Supabase
  // Storage, NOT through the /img/ proxy (2026-10-03): from Korea the site
  // is served by Cloudflare's LAX data centre on this plan, so a proxied
  // image crossed the Pacific twice — 1 to 12+ s for 0.5 MB, measured —
  // while Supabase's own CDN answers from ICN in ~0.1 s. The blurred stand-in
  // stays on the proxy URL: the grid already loaded that exact URL, so it
  // comes from the browser cache. Nothing reads these pixels into a canvas
  // (that would need the same-origin proxy).
  const full = sub.image_url || null;
  const thumb = sub.thumb_url ? cdnUrl(sub.thumb_url) : null;
  // Whatever happens next, the previous artwork stops being on screen now.
  lbImg.removeAttribute('src');
  clearLbImgSize();
  lbImg.classList.remove('lb-img-soft');
  lbImg.classList.add('lb-img-loading');
  let settled = false;
  const settle = () => {
    if (token !== lbImgToken) return;
    settled = true;
    clearLbImgSize();
    lbImg.classList.remove('lb-img-loading', 'lb-img-soft');
  };
  if (!full) { if (thumb) lbImg.src = thumb; settle(); return; }
  const pre = new Image();
  // The blurred stand-in shows at once, stretched to fill the stage — most
  // originals are large enough to fill it anyway, so for them nothing
  // changes size when the sharp image lands. A small original (say 700 px in
  // a 900 px stage) is the exception: the lightbox never enlarges past an
  // image's real size, so the stand-in is brought down to that size as soon
  // as it is known — the browser reporting it while downloading, or
  // lbProbeDims reading the file's first bytes — usually well before the
  // image itself arrives, instead of shrinking at the very end.
  // (2026-10-03: a version that hid the stand-in until the size was known,
  // then showed it at its own size after 0.7 s, flickered small → large on
  // ordinary artworks and was reverted the same day.)
  let dims = null;
  let sizeStandIn = () => {};
  if (thumb && sub.thumb_url !== sub.image_url) {
    lbImg.src = thumb;
    if (lbImg.closest('.lightbox-overlay')) {
      lbImg.classList.add('lb-img-soft');
      // Re-measured every frame until the sharp image lands (the modal opens
      // after this call; the user may resize or blow the image up), and
      // straight away when the real size arrives — frames stop while the tab
      // is in the background.
      sizeStandIn = () => {
        if (settled || token !== lbImgToken) return;
        const d = pre.naturalWidth > 0 ? { w: pre.naturalWidth, h: pre.naturalHeight } : dims;
        const fit = d ? lbImgFit(d.w, d.h, false)
          : lbImg.naturalWidth > 0 ? lbImgFit(lbImg.naturalWidth, lbImg.naturalHeight, true) : null;
        if (fit) { lbImg.style.width = fit.w + 'px'; lbImg.style.height = fit.h + 'px'; }
      };
      const stretch = () => {
        if (settled || token !== lbImgToken) return;
        sizeStandIn();
        requestAnimationFrame(stretch);
      };
      requestAnimationFrame(stretch);
      // And the moment the thumbnail is decoded and the modal laid out, so it
      // never shows for a frame at its own small size first.
      lbImg.addEventListener('load', sizeStandIn, { once: true });
      setTimeout(sizeStandIn, 0);
    }
  }
  const probe = url => lbProbeDims(url).then(d => { if (d && token === lbImgToken && !settled) { dims = d; sizeStandIn(); } });
  // The sharp image is the display copy (≤1600 px, a few hundred KB) when
  // there is one, not the original (supabase_mosaic_display_image.sql); a
  // missing display file falls back to the original. Zoom and full screen
  // swap the original in later (lbUseOriginal).
  const display = typeof artworkDisplayUrl === 'function' ? artworkDisplayUrl(sub) : null;
  let sharp = display || full;
  const show = () => {
    if (token !== lbImgToken) return;   // another artwork was opened meanwhile
    lbImg.src = sharp;
    settle();
    if (lbWantOriginal) lbUseOriginal();
  };
  pre.onload = show;
  pre.onerror = () => {
    if (token !== lbImgToken) return;
    if (sharp !== full) { sharp = full; dims = null; pre.src = full; probe(full); return; }   // no display file yet
    settle();                           // broken original: keep the thumbnail
  };
  pre.src = sharp;
  probe(sharp);
  // Already cached (a re-open, a warmed hover, or the browser had it): no wait at all.
  if (pre.complete && pre.naturalWidth) show();
}
// The pixel size of a JPEG/PNG from its first bytes (one ranged request,
// ~64 KB at most): a small original's stand-in can be brought to size before
// the image itself has arrived — and on browsers that only report naturalWidth at the very end.
// Cached per URL, so a re-open is instant. Resolves null when it cannot tell.
const lbDimsCache = new Map();
async function lbProbeDims(url) {
  if (!url) return null;
  if (lbDimsCache.has(url)) return lbDimsCache.get(url);
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 4000) : 0;
  try {
    const res = await fetch(url, { headers: { Range: 'bytes=0-65535' }, signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) return null;
    const d = lbParseImageDims(new Uint8Array(await res.arrayBuffer()));
    if (d) { if (lbDimsCache.size > 200) lbDimsCache.clear(); lbDimsCache.set(url, d); }
    return d;
  } catch (e) {
    return null;   // offline, blocked or aborted: the stand-in falls back to its own size
  } finally {
    clearTimeout(timer);
  }
}
function lbParseImageDims(b) {
  // PNG: width/height in the IHDR chunk right after the signature.
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) {
    const w = (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0;
    const h = (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0;
    return w && h ? { w, h } : null;
  }
  // JPEG: walk the segments to the first start-of-frame marker.
  if (b.length > 4 && b[0] === 0xFF && b[1] === 0xD8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = b[i + 2] << 8 | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        const h = b[i + 5] << 8 | b[i + 6], w = b[i + 7] << 8 | b[i + 8];
        if (!(w && h)) return null;
        // EXIF orientation is not read here; the display copies (re-encoded
        // through a canvas) carry none, and an original rotated 90° only
        // makes the stand-in briefly the wrong shape until it lands.
        return { w, h };
      }
      i += 2 + len;
    }
  }
  return null;
}
// Zoom and full screen want every pixel: swap the original in (once loaded)
// where the display copy is showing. Asked for while the image is still
// loading, it runs right after it lands.
let lbWantOriginal = false;
function lbUseOriginal() {
  lbWantOriginal = true;
  const sub = lbCurrentSub;
  if (!sub || !sub.image_url || lbImg.classList.contains('lb-img-loading')) return;
  const full = sub.image_url;   // direct, like setLightboxImage
  if (lbImg.getAttribute('src') === full) return;
  const token = lbImgToken;
  const pre = new Image();
  pre.onload = () => { if (token === lbImgToken && lbCurrentSub === sub) lbImg.src = full; };
  pre.src = full;
}
// Started from a card before its click (common.js warmLightbox): the same
// image setLightboxImage will ask for, so the browser cache answers it.
const lbWarmed = new Set();
function lbWarmImage(sub) {
  if (!sub || !sub.image_url) return;
  const display = typeof artworkDisplayUrl === 'function' ? artworkDisplayUrl(sub) : null;
  const url = display || sub.image_url;   // the same direct URL setLightboxImage asks for
  if (lbWarmed.has(url)) return;
  if (lbWarmed.size > 60) lbWarmed.clear();
  lbWarmed.add(url);
  const im = new Image();
  im.decoding = 'async';
  im.src = url;
}
function populateLightboxContent(sub) {
  lbCurrentSub = sub;
  // First, so that names this tab already has are there for the drawing below.
  if (CURRENT_LANG === 'en' && typeof loadEnglishNames === 'function') loadEnglishNames().then(() => renameInLightbox(sub));
  setImgFullscreen(false); // a fresh piece always starts un-blown-up
  closeLbExhibitMenu();
  setLightboxImage(sub);
  applyArtDetailsToCaption(sub);
  renderLightboxProcess(sub);
  renderLightboxPieceUsage(sub).then(u => renderLightboxPlay(sub, u));
  renderLightboxFlowers(sub);
  renderLightboxMedals(sub);
  renderLightboxColoring(sub);
  renderLightboxArtistCard(sub);
  loadLightboxArtistDetails(sub);
  setupLightboxArtistFollow(sub);
  document.getElementById('lightbox-caption').classList.remove('hidden');
  setupLightboxEngagement(sub);
  applyLightboxOwnerControls(sub);
  const commentsBtn = document.getElementById('lb-comments-btn');
  commentsBtn.classList.add('active');
  commentsBtn.setAttribute('aria-expanded', 'true');
  document.getElementById('lightbox-comments').classList.add('open');
  document.getElementById('lightbox-comment-input').value = '';
  loadLightboxComments(sub);
}
// The modal wrapper only exists on project.html/profile.html — absent on
// the standalone artwork page, which has nothing to open/close itself into.
const lbModal = document.getElementById('lightbox-modal');
function openLightbox(sub) {
  populateLightboxContent(sub);
  resetLbZoom();
  lbModal?.classList.add('open');
}
function closeLightbox() { setImgFullscreen(false); lbModal?.classList.remove('open'); }
window.closeLightbox = closeLightbox;
lbModal?.addEventListener('click', e => { if (e.target === e.currentTarget) closeLightbox(); });
lbStage.addEventListener('click', e => { if (e.target === lbStage) closeLightbox(); });
document.getElementById('lightbox-close')?.addEventListener('click', closeLightbox);
lbZoomInBtn.onclick = () => setLbZoom(lbScale + LB_ZOOM_STEP);
lbZoomOutBtn.onclick = () => setLbZoom(lbScale - LB_ZOOM_STEP);

// ---------- tap the image to fill the viewport ----------
// .img-fs goes on whichever element wraps the shared #lightboxStage markup:
// the modal on project/profile, or #artworkStage on the standalone page.
const lbFsHost = lbModal || document.getElementById('artworkStage');
let lbImgMoved = false; // true while panning a zoomed image, so the trailing click doesn't toggle
let lbClickTimer = null; // lets a genuine dblclick (zoom) pre-empt the single-click (fullscreen)
function isImgFullscreen() { return !!lbFsHost && lbFsHost.classList.contains('img-fs'); }
function setImgFullscreen(on) {
  if (!lbFsHost) return;
  clearTimeout(lbClickTimer); lbClickTimer = null; // drop any pending single-click toggle
  lbFsHost.classList.toggle('img-fs', on);
  if (on) lbUseOriginal();
  document.body.classList.toggle('lb-img-fs-lock', on);
  if (!on) resetLbZoom();
}
lbImg.addEventListener('click', () => {
  if (lbImgMoved) { lbImgMoved = false; return; }
  if (lbClickTimer) return;
  lbClickTimer = setTimeout(() => { lbClickTimer = null; setImgFullscreen(!isImgFullscreen()); }, 200);
});
lbImg.addEventListener('dblclick', () => {
  clearTimeout(lbClickTimer); lbClickTimer = null;
  setLbZoom(lbScale > 1 ? 1 : 2.5);
});
// Capture phase so this runs before auth.js's window-level Escape handler
// (which would otherwise close the whole lightbox) — first Escape just drops
// out of the blown-up image.
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && isImgFullscreen()) { e.stopPropagation(); setImgFullscreen(false); }
}, true);
lbStage.addEventListener('wheel', e => {
  e.preventDefault();
  setLbZoom(lbScale + (e.deltaY < 0 ? LB_ZOOM_STEP : -LB_ZOOM_STEP));
}, { passive: false });

// drag-to-pan (mouse) when zoomed in
let lbDragging = false, lbStartX = 0, lbStartY = 0, lbOrigX = 0, lbOrigY = 0;
lbImg.addEventListener('mousedown', e => {
  lbImgMoved = false;
  if (lbScale <= LB_MIN_ZOOM) return;
  e.preventDefault();
  lbDragging = true;
  lbStartX = e.clientX; lbStartY = e.clientY;
  lbOrigX = lbX; lbOrigY = lbY;
  lbImg.classList.add('dragging');
});
addEventListener('mousemove', e => {
  if (!lbDragging) return;
  lbImgMoved = true;
  lbX = lbOrigX + (e.clientX - lbStartX);
  lbY = lbOrigY + (e.clientY - lbStartY);
  lbImg.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
});
addEventListener('mouseup', () => { lbDragging = false; lbImg.classList.remove('dragging'); });

// pinch-to-zoom / one-finger pan (touch)
function lbTouchDist(touches) {
  return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}
let lbPinchStartDist = 0, lbPinchStartScale = 1;
lbStage.addEventListener('touchstart', e => {
  lbImgMoved = false;
  if (e.touches.length === 2) {
    lbImgMoved = true; // a pinch is never a tap
    lbPinchStartDist = lbTouchDist(e.touches);
    lbPinchStartScale = lbScale;
  } else if (e.touches.length === 1 && lbScale > LB_MIN_ZOOM) {
    lbDragging = true;
    lbStartX = e.touches[0].clientX; lbStartY = e.touches[0].clientY;
    lbOrigX = lbX; lbOrigY = lbY;
    lbImg.classList.add('dragging');
  }
}, { passive: true });
lbStage.addEventListener('touchmove', e => {
  if (e.touches.length === 2 && lbPinchStartDist) {
    e.preventDefault();
    setLbZoom(lbPinchStartScale * (lbTouchDist(e.touches) / lbPinchStartDist));
  } else if (e.touches.length === 1 && lbDragging) {
    e.preventDefault();
    lbImgMoved = true;
    lbX = lbOrigX + (e.touches[0].clientX - lbStartX);
    lbY = lbOrigY + (e.touches[0].clientY - lbStartY);
    lbImg.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
  }
}, { passive: false });
lbStage.addEventListener('touchend', () => { lbDragging = false; lbPinchStartDist = 0; lbImg.classList.remove('dragging'); });

// ---------- lightbox likes ----------
// A like is the only artwork-engagement concept now — it also puts the
// piece in the liking user's profile "Liked" grid and the Collections
// add-artwork picker (see fetchLikedWeavoArt in common.js). There used to
// be a separate "save"/"Collect" button/table; the two were merged.
let lbEngagementRequestId = 0;
async function setupLightboxEngagement(sub) {
  const likeBtn = document.getElementById('lb-like-btn');
  const likeCountEl = document.getElementById('lb-like-count');
  const myRequest = ++lbEngagementRequestId;
  likeBtn.disabled = true;
  likeBtn.classList.remove('active');
  likeCountEl.textContent = '…';
  const { data: likes, error: likeErr } = await sb.from('mosaic_submission_likes').select('user_id').eq('submission_id', sub.id);
  if (myRequest !== lbEngagementRequestId) return; // a different piece was opened meanwhile
  const likeList = likeErr || !likes ? [] : likes;
  likeCountEl.textContent = likeList.length;
  likeBtn.classList.toggle('active', me.id ? likeList.some(l => l.user_id === me.id) : false);
  likeBtn.disabled = false;
  likeBtn.onclick = () => toggleSubmissionLike(sub.id, likeBtn, likeCountEl);
}
async function toggleSubmissionLike(submissionId, btn, countEl) {
  if (!me.id) { openAuthModal(); return; }
  const wasLiked = btn.classList.contains('active');
  btn.disabled = true;
  const { error } = wasLiked
    ? await sb.from('mosaic_submission_likes').delete().eq('submission_id', submissionId).eq('user_id', me.id)
    : await sb.from('mosaic_submission_likes').insert({ submission_id: submissionId, user_id: me.id });
  btn.disabled = false;
  if (error) { toast(tr('couldNotUpdateLike')); return; }
  btn.classList.toggle('active', !wasLiked);
  countEl.textContent = Number(countEl.textContent || 0) + (wasLiked ? -1 : 1);
}

// ---------- delete artwork (author only — permanent, unlike "remove from project" below) ----------
async function deleteWeavoSubmission(sub) {
  const proceed = await confirmDialog(
    tr('deleteArtworkMessage'),
    { title: tr('deleteArtworkTitle'), okLabel: tr('deleteLabel') }
  );
  if (!proceed) return;
  const { error: delErr } = await sb.from('mosaic_submissions').delete().eq('id', sub.id);
  if (delErr) { console.error('delete weavo submission error:', delErr); toast(tr('couldNotDeleteArtwork')); return; }
  if (sub.pixel_id) {
    // The FK on mosaic_pixels.submission_id already nulled itself out via
    // "on delete set null" — reset the rest of the claim here too, rather
    // than leaving the cell stuck until the 10-minute stale-claim sweep.
    // Permitted by the existing "claim and fill" pixels policy since only
    // the author (who's also the claimant) can reach this path now.
    const { error: pxErr } = await sb.from('mosaic_pixels')
      .update({ filled: false, submission_id: null, claimed_by: null, claimed_at: null })
      .eq('id', sub.pixel_id);
    if (pxErr) console.error('reset pixel after delete error:', pxErr);
  }
  closeLightbox();
  toast(tr('artworkDeleted'));
  if (typeof window.onSubmissionDeleted === 'function') window.onSubmissionDeleted(sub);
  // A cell may have just opened up — see if anything else in the pool fits it.
  if (sub.pixel_id) runPoolMatching().catch(err => console.error('pool matching after delete error:', err));
}

// ---------- admin: remove from project (returns the piece to its artist's pool instead of deleting it) ----------
async function removeSubmissionFromProject(sub) {
  const proceed = await confirmDialog(
    tr('removeFromProjectMessage'),
    { title: tr('removeFromProjectTitle'), okLabel: tr('removeFromProjectLabel') }
  );
  if (!proceed) return;
  const { error } = await sb.rpc('unmatch_submission', { p_submission_id: sub.id });
  if (error) { console.error('unmatch_submission error:', error); toast(tr('couldNotRemoveArtwork')); return; }
  closeLightbox();
  toast(tr('artworkRemovedFromProject'));
  if (typeof window.onSubmissionDeleted === 'function') window.onSubmissionDeleted(sub);
  runPoolMatching().catch(err => console.error('pool matching after unmatch error:', err));
}

// ---------- lightbox comments ----------
let lbCommentsRequestId = 0;
async function fetchWeavoComments(submissionId) {
  const { data, error } = await sb.from('mosaic_submission_comments')
    .select('id,submission_id,parent_id,author_id,author_name,author_avatar_url,body,created_at')
    .eq('submission_id', submissionId)
    .order('created_at', { ascending: true });
  if (error) { console.error('load weavo comments error:', error); return []; }
  return data || [];
}
async function loadLightboxComments(sub) {
  const myRequest = ++lbCommentsRequestId;
  const allComments = await fetchWeavoComments(sub.id);
  if (myRequest !== lbCommentsRequestId) return; // a different piece was opened meanwhile
  // A blocked commenter's whole thread (their replies too) drops out here —
  // see the myBlockedIds banner comment in common.js.
  const comments = allComments.filter(c => !isUserBlocked(c.author_id));
  document.getElementById('lb-comments-count').textContent = comments.length;
  renderCommentThread(document.getElementById('lightbox-comments-list'), comments);
}
function renderCommentThread(listEl, comments) {
  listEl.innerHTML = '';
  const topLevel = comments.filter(c => !c.parent_id);
  if (!topLevel.length) {
    const empty = document.createElement('div');
    empty.className = 'lb-comments-empty'; empty.textContent = tr('noCommentsYet');
    listEl.appendChild(empty);
    return;
  }
  const repliesByParent = new Map();
  for (const c of comments) {
    if (!c.parent_id) continue;
    if (!repliesByParent.has(c.parent_id)) repliesByParent.set(c.parent_id, []);
    repliesByParent.get(c.parent_id).push(c);
  }
  for (const c of topLevel) {
    const el = commentItemEl(c, false);
    const repliesWrap = el.querySelector('.lbc-replies');
    for (const r of (repliesByParent.get(c.id) || [])) repliesWrap.appendChild(commentItemEl(r, true));
    listEl.appendChild(el);
  }
}
function commentItemEl(c, isReply) {
  const el = document.createElement('div');
  el.className = 'lb-comment' + (isReply ? ' lb-comment-reply' : '');
  const head = document.createElement('div'); head.className = 'lbc-head';
  head.appendChild(miniAvatarEl(lbAuthorName(c), c.author_avatar_url, c.author_id));
  const nameBtn = document.createElement('a');
  nameBtn.className = 'lbc-author'; drawLbName(nameBtn, c);
  nameBtn.href = profileUrl(c.author_id);
  head.appendChild(nameBtn);
  const time = document.createElement('span'); time.className = 'lbc-time';
  time.textContent = fmtShortDate(c.created_at);
  head.appendChild(time);
  const canManage = me.id && (me.id === c.author_id || (lbCurrentSub && me.id === lbCurrentSub.author_id));
  const canReport = me.id && me.id !== c.author_id;
  if (canManage || canReport) {
    const headActions = document.createElement('div'); headActions.className = 'lbc-head-actions';
    if (canReport) {
      const report = document.createElement('button');
      report.type = 'button'; report.className = 'lbc-report'; report.textContent = tr('reportBtnLabel');
      report.setAttribute('aria-label', tr('reportAriaLabel_comment'));
      report.onclick = () => openReportModal('comment', c.id);
      headActions.appendChild(report);
      const block = document.createElement('button');
      block.type = 'button'; block.className = 'lbc-report lbc-block';
      const setBlockLabel = () => {
        const blocked = isUserBlocked(c.author_id);
        block.textContent = tr(blocked ? 'unblockLabel' : 'blockLabel');
        block.setAttribute('aria-label', tr(blocked ? 'unblockAriaLabel_comment' : 'blockAriaLabel_comment'));
      };
      setBlockLabel();
      block.onclick = async () => {
        await toggleUserBlock(c.author_id, block);
        setBlockLabel();
        refreshLbBlockBtn();
        if (lbCurrentSub) loadLightboxComments(lbCurrentSub);
      };
      headActions.appendChild(block);
    }
    if (canManage) {
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'lbc-delete'; del.textContent = tr('deleteLabel');
      del.onclick = () => deleteWeavoComment(c.id);
      headActions.appendChild(del);
    }
    head.appendChild(headActions);
  }
  el.appendChild(head);
  const body = document.createElement('div'); body.className = 'lbc-body'; body.textContent = c.body;
  el.appendChild(body);
  if (!isReply) {
    const replyBtn = document.createElement('button');
    replyBtn.type = 'button'; replyBtn.className = 'lbc-reply-btn'; replyBtn.textContent = tr('replyLabel');
    replyBtn.onclick = () => toggleReplyForm(el, c.id);
    el.appendChild(replyBtn);
    const repliesWrap = document.createElement('div'); repliesWrap.className = 'lbc-replies';
    el.appendChild(repliesWrap);
  }
  return el;
}
function toggleReplyForm(commentEl, parentId) {
  const existing = commentEl.querySelector('.lbc-reply-form');
  if (existing) { existing.remove(); return; }
  if (!me.id) { openAuthModal(); return; }
  const form = document.createElement('div'); form.className = 'lbc-reply-form';
  const textarea = document.createElement('textarea');
  textarea.placeholder = tr('writeAReplyPlaceholder'); textarea.maxLength = 1000;
  const postBtn = document.createElement('button');
  postBtn.type = 'button'; postBtn.textContent = tr('replyLabel');
  postBtn.onclick = async () => {
    const body = textarea.value.trim();
    if (!body || !lbCurrentSub) return;
    postBtn.disabled = true;
    const comment = await postWeavoComment(lbCurrentSub.id, body, parentId);
    postBtn.disabled = false;
    if (comment) loadLightboxComments(lbCurrentSub);
  };
  postOnShiftEnter(textarea, postBtn); // same shortcut as the comment box
  form.append(textarea, postBtn);
  commentEl.insertBefore(form, commentEl.querySelector('.lbc-replies'));
  textarea.focus();
}
async function postWeavoComment(submissionId, body, parentId) {
  if (!me.id) { openAuthModal(); return null; }
  // author_name is the username in both languages; the English name is only shown.
  const { data, error } = await sb.from('mosaic_submission_comments').insert({
    submission_id: submissionId, parent_id: parentId || null,
    author_id: me.id, author_name: me.username || tr('anonymous'), author_avatar_url: me.avatar || null, body
  }).select().single();
  if (error) { console.error('post weavo comment error:', error); toast(tr('couldNotPostComment')); return null; }
  return data;
}
async function deleteWeavoComment(commentId) {
  const { error } = await sb.from('mosaic_submission_comments').delete().eq('id', commentId);
  if (error) { toast(tr('couldNotDeleteComment')); return; }
  if (lbCurrentSub) loadLightboxComments(lbCurrentSub);
}
document.getElementById('lb-comments-btn').onclick = () => {
  const btn = document.getElementById('lb-comments-btn');
  const panel = document.getElementById('lightbox-comments');
  const open = panel.classList.toggle('open');
  btn.classList.toggle('active', open);
  btn.setAttribute('aria-expanded', String(open));
};
// Shift+Enter posts, a plain Enter still breaks the line (these are
// textareas, and a comment is often more than one line).
//
// isComposing / keyCode 229 is the IME guard, and it matters here: typing
// Korean, the Enter that confirms a candidate arrives as a keydown too, so
// without this a half-finished word would be sent the moment the user
// pressed Enter to accept it. keyCode is the fallback for browsers that
// don't set isComposing.
//
// It clicks the button rather than calling the handler, so a disabled button
// (a post already in flight) swallows the repeat for free.
function postOnShiftEnter(textarea, button) {
  textarea.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    button.click();
  });
}
postOnShiftEnter(
  document.getElementById('lightbox-comment-input'),
  document.getElementById('lightbox-comment-post'),
);
document.getElementById('lightbox-comment-post').onclick = async () => {
  if (!me.id) { openAuthModal(); return; }
  if (!lbCurrentSub) return;
  const input = document.getElementById('lightbox-comment-input');
  const body = input.value.trim();
  if (!body) return;
  const btn = document.getElementById('lightbox-comment-post');
  btn.disabled = true;
  const comment = await postWeavoComment(lbCurrentSub.id, body, null);
  btn.disabled = false;
  if (comment) { input.value = ''; loadLightboxComments(lbCurrentSub); }
};
