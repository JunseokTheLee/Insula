// All Artists directory page: every profile with a completed username, with
// a client-side search filter by username and, on the English page, by
// English name too.
// Needs js/common.js for fetchAllRows/selectProfiles/shownName/isUserBlocked/
// toast loaded first.
"use strict";

let allArtists = [];

// The English page shows the English name and bio of whoever has them
// (common.js "English names and bios"). The checks are for the minute after a
// deploy in which an older common.js can answer (CLAUDE.md 12): without them
// this page would stay empty.
const artistsEnglish = typeof selectProfiles === 'function';
function artistDisplayName(p) { return (artistsEnglish ? shownName(p) : p.username) || tr('anonymous'); }
function artistBio(p) { return (artistsEnglish ? shownBio(p) : p.bio) || ''; }

// One of five pastels, always the same one for the same person — the network
// page picks it the same way (js/network.js personTone).
function artistTone(id) {
  let n = 0;
  for (const ch of String(id)) n += ch.charCodeAt(0);
  return n % 5;
}

// How much of the profile this person has made their own: a photo they put up
// themselves, a bio, a link. The photo that comes along with a Google or Kakao
// account is not something anybody set, so it only decides between equals. The
// Korean bio is looked at in both languages, so that both show one order.
function artistProfileMade(p) {
  const photo = p.avatar_url || '';
  const own = photo.startsWith(SUPABASE_STORAGE_PREFIX);
  const linked = Object.values(p.links || {}).some(url => String(url || '').trim());
  return [own, (p.bio || '').trim(), linked].filter(Boolean).length * 2 + (photo ? 1 : 0);
}

function artistCardHtml(p) {
  const name = artistDisplayName(p), bio = artistBio(p);
  const avatar = p.avatar_url
    ? `<img src="${cdnUrl(p.avatar_url)}" alt="" loading="lazy" decoding="async">`
    : escapeHtml(name.charAt(0).toUpperCase());
  return `
    <a class="artist-card" href="${profileUrl(p.username || p.id)}">
      <div class="artist-card-face tone-${artistTone(p.id)}">${avatar}</div>
      <div class="artist-card-name">${escapeHtml(name)}</div>
      ${bio ? `<div class="artist-card-bio">${escapeHtml(bio)}</div>` : ''}
    </a>`;
}

function renderArtists(list) {
  document.getElementById('artistsGrid').innerHTML = list.map(artistCardHtml).join('');
  document.getElementById('artistsEmpty').style.display = list.length ? 'none' : 'block';
}

function filterArtists(query) {
  const q = query.trim().toLowerCase();
  if (!q) return allArtists;
  // name_en is only ever read on the English page.
  return allArtists.filter(p => [p.username, p.name_en].some(name => (name || '').toLowerCase().includes(q)));
}

async function loadArtists() {
  // Only profiles that finished onboarding (username is mandatory to
  // complete account setup — see maybeRequireProfileSetup in auth.js) show
  // up here, same filter the [handle].js Function relies on to treat
  // username as a real, canonical handle.
  // fetchAllRows because PostgREST stops at 1,000 rows WITHOUT an error:
  // past a thousand members the later ones would simply stop appearing here
  // and nobody would see a failure (CLAUDE.md 7). Ordered by username, which
  // is case-insensitively unique (supabase_profiles.sql) — a unique sort key
  // is what keeps rows from repeating or vanishing across page boundaries,
  // and it is the order this page keeps among equals.
  // Everybody is listed, whatever their member_type (2026-12-29, the owner's
  // decision; from 2026-10-07 it was artists only), and the page does not say
  // who is which.
  // The English columns stand apart from that: selectProfiles leaves them out
  // again by itself when they are missing, and hands back any other error.
  const cols = 'id,username,avatar_url,bio,links';
  const rows = c => fetchAllRows(
    () => sb.from('profiles').select(c, { count: 'exact' }).not('username', 'is', null),
    { orderBy: 'username' }
  );
  const { data, error } = await (artistsEnglish ? selectProfiles(cols, rows, { bio: true }) : rows(cols));
  if (error) { console.error('load artists error:', error); toast(tr('couldNotLoadArtists')); return; }
  // Those who filled in their profile first (2026-12-29, the owner's decision).
  // The sort is stable: among equals the order by username stays.
  allArtists = (data || []).filter(p => !isUserBlocked(p.id))
    .map(p => ({ p, made: artistProfileMade(p) }))
    .sort((a, b) => b.made - a.made)
    .map(x => x.p);
  renderArtists(filterArtists(document.getElementById('artistSearchInput').value));
}

document.getElementById('artistSearchInput').oninput = e => renderArtists(filterArtists(e.target.value));

authReady.then(() => loadArtists());
