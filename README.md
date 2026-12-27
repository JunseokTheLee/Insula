# Weavo

**Weavo** ([weavo.art](https://weavo.art)) is a collaborative art-mosaic community. Artists upload their
artwork; Weavo reads each piece's dominant color and automatically places it in the best-matching
open cell across every active mosaic project. Nobody chooses where a piece goes — the full picture
only comes into focus as more artists add theirs. Zoomed out it reads as one image; zoomed in, every
"tile" is somebody's complete, credited artwork.

The project is built as a space where artists with and without disabilities take part side by side,
without distinction — every piece is an equal part of the whole.

> 한국어 요약은 아래 [한국어](#한국어) 절에 있습니다. 전체 설명 문서(영/한 전환 가능)는
> [`DevDocs/ProjectOverview_20260908.html`](DevDocs/ProjectOverview_20260908.html) 을 브라우저로 여세요.

## How it works

1. An artist uploads artwork from their profile (`js/profile-view.js`). No project is chosen, no tags.
2. `js/color-engine.js` samples the image (alpha-weighted, so transparent padding is ignored) and
   computes its average color.
3. `js/matching.js` places pool pieces into open cells across **all** non-archived projects — greedy,
   oldest upload first, nearest cell by Lab color distance, only if the match clears a quality bar.
4. Cell ownership is a `claim → attach → stale sweep` state machine enforced by Supabase row-level
   security (`supabase_mosaic.sql`), so concurrent uploads can't take the same cell.
5. There is no server process or cron: matching runs in the browser right after anything that
   changes either side of the match (upload, new project, reshape, removal), throttled DB-side.

## Stack

| Layer | Choice |
|---|---|
| Frontend | Plain static HTML / CSS / JS — **no build step, no bundler** |
| Hosting | Cloudflare Pages (`_headers`, `_redirects`, `functions/`) |
| Backend | Supabase — Postgres (RLS), Auth (Google / Apple sign-in, and Kakao when the site option `kakaoSignIn` is on), Storage (`artwork` bucket) |
| Libraries (CDN) | `@supabase/supabase-js@2`, `d3@7`, `topojson-client@3` |
| Languages | English `/en/` and Korean `/ko/` as fully separate page trees + `js/i18n/{en,ko}.js` |
| Android | `.well-known/assetlinks.json` → `art.weavo.app` (TWA) |

### Cloudflare Pages Functions (`functions/`)

- `index.js` — root `/` picks a language (cookie → `Accept-Language` → `en`) and 302-redirects.
- `_lib/render.js` + `{en,ko}/{campaigns,artworks,artists,portfolios}/[…].js` — server-side
  pre-rendering of `<head>` meta (title, description, canonical, hreflang, OG/Twitter, JSON-LD) for
  detail pages via `HTMLRewriter`. Same HTML to bots and browsers; client JS fills the tags again as
  a fallback.
- `img/[[path]].js` — proxies Supabase Storage objects through this origin so the Cloudflare edge
  cache absorbs repeat image requests.
- `sitemap-*.xml.js` — dynamic sitemaps for campaigns, artworks, artists, portfolios.
- `db-updates/[[path]].js` — the list of database updates and the files themselves, out of
  `supabase/updates/`, for the admin page and the Edge Function that applies them.
- `{en,ko}/profile.html.js`, `{en,ko}/project.html.js` — 301s from legacy `?id=` / `?user=` URLs.

## Repository layout

```
index.html              static language-chooser fallback (the Function above normally answers first)
en/, ko/                one HTML page per feature, per language (index = landing, campaigns, campaign,
                        artworks, artwork, artists, profile, portfolio, portfolios, network,
                        about, privacy, disclaimer, delete-account, 404, admin [is_admin only])
css/                    base.css + one stylesheet per page
js/                     common.js, auth.js, color-engine.js, matching.js, lightbox.js,
                        project.js, profile-view.js, network.js, notifications.js, …
js/i18n/                runtime-only strings (toasts, dialogs); static copy lives in the HTML itself
functions/              Cloudflare Pages Functions (see above)
supabase/               database schema, RLS policies, RPCs (supabase_*.sql: the files up to 2026-12, never to be run again); served as 404 on the web
supabase/updates/       every database change since — numbered SQL files, applied from the admin page ("DB updates")
supabase/functions/     Edge Functions: push (notifications), db-update (applies a database update)
_headers, _redirects    Cloudflare Pages cache / security headers and redirects
robots.txt, sitemap*.xml
tools/                  bump-asset-version.js (stamps ?v= on script/style links), db-updates.js (the list of
                        database updates) + versioned git hooks
DevDocs/                developer documentation (not part of the product)
CLAUDE.md               rules for AI-assisted work in this repository
```

## Local development

There is nothing to build. To run the site locally with the Pages Functions:

```bash
npx wrangler pages dev .
```

(`wrangler` is present under `node_modules/`.) Opening the HTML files directly also works for pages
that don't depend on a Function.

**After changing any JS or CSS**, the `?v=` version on every page's script/stylesheet links must be
bumped so caches fetch the new files (they are cached for a year, see `_headers`):

```bash
node tools/bump-asset-version.js
```

The versioned pre-commit hook does this automatically once you enable it in your clone:

```bash
git config core.hooksPath tools/git-hooks
```

## Deployment

The GitHub repository is connected to Cloudflare Pages (project `weavo`). **Every push to `main`
deploys to production at weavo.art automatically**; a "Cloudflare Pages" check appears on each commit.
Pushing is therefore a release, not a backup — see `CLAUDE.md`.

Because the repository root *is* the deploy root, every committed file is publicly reachable at
`https://weavo.art/<path>` unless excluded. Keep secrets out of the repository entirely (the anon key
in `js/supabase-client.js` is a public key by design).

## Database

Schema changes are plain SQL files. A new one goes into `supabase/updates/NNNN_name.sql`; `node
tools/db-updates.js` adds it to the list next to it, and once the site has been deployed an admin applies it from
`/{lang}/admin` → "DB updates", which also keeps the record of what has been applied (`supabase/supabase_db_updates.sql`, run once by hand).

The files from before that (`supabase/supabase_*.sql`) were each run by hand in the Supabase SQL editor.
`supabase_mosaic.sql` is the core (projects, pixels, submissions, admin flag); the others add
profiles, likes, "saves" (the app's word for user-to-user follows), comments, notifications, reports,
blocks, portfolios (`mosaic_collections`, formerly "exhibitions"), artwork visibility, thumbnails, versions, the profile-pool matching, reshape/rematch
RPCs, rate limiting and account deletion. Do not run an old one again: several define the same function, and
the older version would come back. Their order is in `supabase/updates/before.json`.

## Further reading

- `DevDocs/ProjectOverview_20260908.html` — full project overview (English, Korean toggle).
- `DevDocs/DevLog.txt` — running change log, one line per issue, newest date first.
- `SEO_DEPLOYMENT_CHECKLIST.md` — manual post-deploy SEO checks and known follow-ups.
- `CLAUDE.md` — working rules for this repository.

---

## 한국어

**Weavo**(weavo.art)는 여러 사람의 작품이 모여 하나의 큰 모자이크를 완성하는 협업 예술 커뮤니티입니다.
작가는 프로필에서 작품만 올리면 됩니다. Weavo 가 작품의 대표 색상을 자동으로 읽어, 진행 중인 **모든**
프로젝트를 통틀어 색이 가장 잘 맞는 빈 칸에 자동 배치합니다. 사람이 위치나 소속 프로젝트를 정하지 않으며,
작품이 쌓인 뒤에야 전체 그림이 드러납니다. 장애인·비장애인 작가가 구분 없이 나란히 참여하는 것을 지향합니다.

- **구성**: 빌드 없는 순수 정적 HTML/CSS/JS + Cloudflare Pages(Functions) + Supabase(Postgres/Auth/Storage)
- **다국어**: `/en/`, `/ko/` 페이지 트리 완전 분리, 런타임 문자열만 `js/i18n/`
- **배포**: GitHub `main` 에 push 하면 Cloudflare Pages 가 자동으로 운영 사이트에 배포 (push = 릴리스)
- **DB**: 새 변경은 `supabase/updates/NNNN_이름.sql` 로 만들고, 배포한 뒤 관리자 페이지의 "DB 업데이트" 탭에서 적용 (예전 `supabase/supabase_*.sql` 은 다시 실행하지 않음)
- **로컬 실행**: `npx wrangler pages dev .`
- **문서**: 전체 설명은 `DevDocs/ProjectOverview_20260908.html` (영어 기본, 한국어 전환), 작업 규칙은 `CLAUDE.md`
