// /db-updates/index.json and /db-updates/NNNN_name.sql — the list of database
// updates and the updates themselves, out of supabase/updates/ (which
// functions/supabase/[[path]].js otherwise answers with 404).
//
// Two read them: the admin page (js/admin-db.js: the list, "View contents")
// and the Edge Function supabase/functions/db-update, which applies the file
// an admin picked and takes the text from here and from nowhere else.
//
// Nothing in them is secret — the repository is public — so there is no sign-in.
// They are not pages either: robots.txt disallows the folder, and the answers
// say noindex. no-store, because an update is only applied if the file is the
// one the list was made from; a cached copy of either would hold it up.
const FILE = /^(?:index\.json|\d{4}_[a-z][a-z0-9_]{0,59}\.sql)$/;

export async function onRequest({ request, params, env }) {
  const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  const no = (status, text) => new Response(text, { status, headers });
  if (request.method !== 'GET' && request.method !== 'HEAD') return no(405, 'Method not allowed');
  const file = Array.isArray(params.path) ? params.path.join('/') : '';
  if (!FILE.test(file)) return no(404, 'Not found');
  // A request of its own: nothing the visitor sent (a range, "if none match") goes along.
  const asset = await env.ASSETS.fetch(new URL(`/supabase/updates/${file}`, request.url));
  if (asset.status !== 200) return no(404, 'Not found');
  return new Response(request.method === 'HEAD' ? null : asset.body, {
    headers: {
      ...headers,
      'content-type': `${file.endsWith('.json') ? 'application/json' : 'text/plain'}; charset=utf-8`,
      'x-content-type-options': 'nosniff',
    },
  });
}
