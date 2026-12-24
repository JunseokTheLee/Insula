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
  // and it is the order this page wants anyway.
  // Artists only (supabase_member_type.sql, 2026-10-07): members who only
  // look, like and play are not listed here — they are still reachable from
  // the network, comments and follow lists. Without the column (SQL not
  // applied) everyone is listed as before.
  // The English columns stand apart from that: selectProfiles leaves them out
  // again by itself when they are missing, and hands back any other error.
  const cols = 'id,username,avatar_url,bio';
  const query = artistsOnly => {
    const rows = c => fetchAllRows(
      () => {
        const b = sb.from('profiles').select(c, { count: 'exact' }).not('username', 'is', null);
        return artistsOnly ? b.eq('member_type', 'artist') : b;
      },
      { orderBy: 'username' }
    );
    return artistsEnglish ? selectProfiles(cols, rows, { bio: true }) : rows(cols);
  };
  let { data, error } = await query(true);
  if (error && isSchemaMismatchError(error)) ({ data, error } = await query(false));
  if (error) { console.error('load artists error:', error); toast(tr('couldNotLoadArtists')); return; }
  allArtists = (data || []).filter(p => !isUserBlocked(p.id));
  renderArtists(filterArtists(document.getElementById('artistSearchInput').value));
}

document.getElementById('artistSearchInput').oninput = e => renderArtists(filterArtists(e.target.value));

authReady.then(() => loadArtists());
