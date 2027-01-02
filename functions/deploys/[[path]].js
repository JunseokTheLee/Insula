// /deploys/index.json — what each deploy of the site changed, out of
// supabase/deploys/ (which functions/supabase/[[path]].js otherwise answers
// with 404). Written by tools/deploy-note.js.
//
// /deploys/last.json — the newest of them in a few words, { id, at, title, version },
// for what admins see beside the logo on every page (js/auth.js, lastDeploy): the
// whole list is some 30 KB. version is the ?v= that the pages of this deploy ask
// their scripts with, read from one of them, so it cannot differ from what is live.
//
// Two read the list: the admin page (js/admin-deploys.js) and the Edge Function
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
  if (file !== 'index.json' && file !== 'last.json') return no(404, 'Not found');
  // A request of its own: nothing the visitor sent (a range, "if none match") goes along.
  const asset = await env.ASSETS.fetch(new URL('/supabase/deploys/index.json', request.url));
  if (asset.status !== 200) return no(404, 'Not found');
  const json = { headers: { ...headers, 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' } };
  if (file === 'index.json') return new Response(request.method === 'HEAD' ? null : asset.body, json);
  try {
    const [list, page] = await Promise.all([asset.json(), env.ASSETS.fetch(new URL('/ko/about', request.url)).then(r => (r.ok ? r.text() : ''))]);
    const d = list.deploys[0], v = /\/js\/auth\.js\?v=([\w-]+)/.exec(page);
    return new Response(request.method === 'HEAD' ? null : JSON.stringify({ id: d.id, at: d.at, title: d.title, version: v ? v[1] : '' }), json);
  } catch (e) { return no(404, 'Not found'); }
}
