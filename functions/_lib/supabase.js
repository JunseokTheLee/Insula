// Minimal PostgREST client for use inside Cloudflare Pages Functions —
// plain fetch() against Supabase's REST endpoint rather than importing
// @supabase/supabase-js, since this project has no build step / node_modules
// for the Functions bundler to resolve that package from. Uses the same
// publishable anon key the browser client already uses (js/supabase-client.js);
// it's designed to be public and is subject to the same RLS policies either way.
const SUPABASE_URL = 'https://kzvheplmtzjmzcxjkxub.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ohcQ5SUnO_lH_HYGgOtxnQ_umqwx027';

function pgRequest(path) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
}
async function pgFetch(path) {
  const res = await pgRequest(path);
  if (!res.ok) return null;
  return res.json();
}

export async function pgFetchOne(path) {
  const rows = await pgFetch(path);
  return (rows && rows[0]) || null;
}

export async function pgFetchMany(path) {
  return (await pgFetch(path)) || [];
}

// Calls a database function whose answer nobody waits for. Never throws; what
// went wrong is in the log of the Function.
export async function pgCall(name, args) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) console.error(`${name} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (e) { console.error(`${name} failed: ${e}`); }
}

// One profile for an English page: `cols` plus the English name and bio
// (supabase/updates/0061_profile_english.sql). While that file has not been
// applied the database refuses the whole request over the unknown column —
// which is not "no such artist": it is asked again without them. Only then;
// any other refusal (a username where an id is expected) stays a null.
export async function pgFetchEnglishProfile(filter, cols) {
  const res = await pgRequest(`profiles?${filter}&select=${cols},name_en,bio_en&limit=1`);
  if (res.ok) return (await res.json())[0] || null;
  const error = await res.json().catch(() => null);
  const missing = error && error.code === '42703' && /name_en|bio_en/.test(error.message || '');
  return missing ? pgFetchOne(`profiles?${filter}&select=${cols}&limit=1`) : null;
}
// What the English pages show, the same rule as shownName() and shownBio()
// in js/common.js. '' when there is none. The address stays the username.
export function englishName(profile) { return (profile && (profile.name_en || profile.username)) || ''; }
export function englishBio(profile) { return (profile && (profile.bio_en || profile.bio)) || ''; }

// Whether `url` is a file uploaded to this site's Storage, as opposed to a
// picture hosted elsewhere (a Google/Apple sign-in avatar). Share images
// care: sign-in avatars are tiny — Google hands out 96x96 — below what
// Facebook (200x200) and X (300x157) will show in a link preview.
export function isSiteUpload(url) {
  return typeof url === 'string' && url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/`);
}
