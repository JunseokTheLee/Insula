// /deploys/index.json — what each deploy of the site changed, out of
// supabase/deploys/ (which functions/supabase/[[path]].js otherwise answers
// with 404). Written by tools/deploy-note.js.
//
// Two read it: the admin page (js/admin-deploys.js) and the Edge Function
// supabase/functions/push, which tells the admins of a deploy once it finds it
// in here — so this answer is also how it knows that the deploy is live.
//
// Nothing in it is secret (the repository is public), so there is no sign-in;
// nothing links to it either, robots.txt disallows the folder, and the answer
// says noindex. no-store: a cached copy would be the deploy before.
export async function onRequest({ request, params, env }) {
  const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  const no = (status, text) => new Response(text, { status, headers });
  if (request.method !== 'GET' && request.method !== 'HEAD') return no(405, 'Method not allowed');
  const file = Array.isArray(params.path) ? params.path.join('/') : '';
  if (file !== 'index.json') return no(404, 'Not found');
  // A request of its own: nothing the visitor sent (a range, "if none match") goes along.
  const asset = await env.ASSETS.fetch(new URL('/supabase/deploys/index.json', request.url));
  if (asset.status !== 200) return no(404, 'Not found');
  return new Response(request.method === 'HEAD' ? null : asset.body, {
    headers: { ...headers, 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' },
  });
}
