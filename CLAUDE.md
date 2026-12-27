# CLAUDE.md — Weavo (weavo.art) 개발 가이드

이 문서는 Claude(AI)가 본 저장소에서 작업할 때 반드시 따라야 할 규칙이다. 작업을 시작하기 전에 이 문서를 먼저 읽는다.
문서는 두 부분으로 되어 있다.

1. **이 저장소 고유 규칙** (바로 아래) — 프로젝트 구조·배포·다국어·DB·문서 규칙
2. **공통 개발 규칙 사본** (문서 끝) — `D:\O___GIT\CLAUDE.md` 의 내용을 그대로 복사한 것. 저장소를 단독으로 clone 해도 규칙이 유지되도록 한 **의도된 중복**이다.

**두 부분이 서로 다르면 이 저장소 고유 규칙이 우선한다.** (예: 코드 주석 언어, 버전 체계 유무)

---

## 1. 프로젝트 개요

- **서비스**: Weavo — 협업 포토모자이크 커뮤니티 (https://weavo.art). 폴더 이름은 `Insula` 지만 서비스명은 Weavo 다.
- **핵심 동작**: 작가가 프로필에서 작품을 올리면 대표 색상을 자동 분석해, 진행 중인 **모든** 프로젝트를 통틀어 색이 가장 잘 맞는 빈 칸에 자동 배치한다. 사람이 위치·소속 프로젝트를 정하지 않는다.
- **지향점**: 장애인·비장애인 아티스트가 구분 없이 나란히 참여하는 공간.
- **저장소**: https://github.com/JunseokTheLee/Insula (공개 저장소)
- **전체 설명 문서**: `DevDocs/ProjectOverview_20260908.html` (영어 기본, 한국어 전환). 프로젝트 파악은 이 문서와 `README.md` 부터 읽는다.
- **용어**: UI 의 "Save / Saving" 은 사용자 간 **팔로우**다 (`user_saves` 테이블, 네트워크 그래프의 바탕). `mosaic_collections` 는 **작가 포트폴리오**다 (2026.9.20 까지 "Collection/Exhibition(전시)" 이었다 — 테이블·컬럼 이름은 그대로). `cell_likes`·`cell_comments`·`profile_comments` 테이블은 예전 버전의 잔재로 현재 페이지 코드가 쓰지 않는다.

---

## 2. 기술 스택·구조 (확정)

| 영역 | 내용 |
|---|---|
| 프론트 | **빌드 스텝 없는 순수 정적 HTML/CSS/JS** (번들러·트랜스파일러·프레임워크 없음) |
| 외부 라이브러리 | CDN 직접 로드 — `@supabase/supabase-js@2`, `d3@7`, `topojson-client@3` (jsdelivr). 3D 전시장만 `three@0.187.0`(jsDelivr `+esm` 한 파일 묶음, 버전 고정, 전시장을 열 때만 동적 import — 2026.11.11 사용자 승인) |
| 분석 | Google Analytics(gtag.js, 측정 ID `G-NLXNX3C6KW`) — 34개 HTML 전부의 `<meta charset>` 바로 뒤 (2026.9.13 사용자 지시로 도입) |
| 호스팅 | **Cloudflare Pages** — `_headers`, `_redirects`, `functions/` (Pages Functions) |
| 백엔드 | **Supabase** — Postgres(RLS), Auth, Storage(`artwork` 버킷). 별도 서버·크론 **없음** |
| 다국어 | `/en/`, `/ko/` 페이지 트리 완전 분리 + `js/i18n/{en,ko}.js` (런타임 문자열만) |
| Android | `.well-known/assetlinks.json` → `art.weavo.app` (TWA). 안드로이드 프로젝트는 이 저장소에 없다 |
| 푸시 | 브라우저는 루트 `sw.js`(푸시 전용 서비스 워커) + `manifest.webmanifest`, 앱은 FCM. 등록은 양쪽 다 `js/push.js`, 발송은 Supabase Edge Function `push` 하나가 겸한다 |
| 모바일 앱 | Flutter WebView 컨테이너 (`art.weavo.app`, Firebase 프로젝트 `weavo-art`). **앱 저장소는 별도이고 이 저장소에 없다.** 웹은 `window.WeavoAppBridge` 로만 앱과 이야기한다 |
| 로컬 도구 | `node_modules/` 에 wrangler·miniflare 포함 (아래 10절 참고) |

**서버 로직은 `functions/` 에만 있다.**
- `functions/index.js` — 루트 `/` 언어 판별 302 (쿠키 → Accept-Language → en)
- `functions/_lib/render.js` — 상세 페이지 `<head>` 메타(title/description/canonical/hreflang/OG/JSON-LD)를 HTMLRewriter 로 서버에서 채움
- `functions/{en,ko}/{campaigns,artworks,artists,portfolios}/[…].js` — 위 렌더러를 쓰는 상세 페이지 라우트 (`collections` 는 2026.9.20 `portfolios` 로 이름을 바꿨고 옛 주소는 `_redirects` 가 301)
- `functions/img/[[path]].js` — Supabase Storage 이미지를 같은 도메인으로 프록시해 엣지 캐시 (`js/common.js` 의 `cdnUrl()` 이 `/img/` 로 바꿔 보냄)
- `functions/app.js` — `/app`: "Weavo 앱 다운로드" QR·하단 버튼이 가리키는 주소(2026.10.1). 앱이 깔려 있으면 휴대폰이 이 주소를 앱으로 넘겨 여기까지 오지 않고(아이폰 유니버설 링크·안드로이드 앱 링크), 오면 페이지 안 스크립트가 아이폰 → App Store, 안드로이드 → Google Play 로 보내며, PC·스토어 미설정이면 QR 과 스토어 버튼을 보인다. **302 가 아니라 페이지인 이유**: 앱 WebView 를 서버가 구분할 수 없어(앱 표시는 페이지 안의 `window.WeavoAppBridge` 뿐) 앱 안에서 연 경우 자기 스토어로 보내 버리기 때문 — 스크립트가 0.35초 기다려 브리지가 있으면 홈으로 간다. `functions/.well-known/apple-app-site-association.js` 는 아이폰 유니버설 링크 파일(`/app`·`/app/*` 만 요구; Team ID·번들 ID 가 없으면 404). 둘 다 `functions/_lib/app-links.js` 가 `site_settings` 의 `app*` 값을 검증해 읽는다(브라우저 쪽 `appStoreLinks`(common.js)와 같은 규칙). QR 그림은 `/app-qr.svg`(원본 `tools/app-qr.html`) — 주소가 고정이라 스토어 값을 바꿔도 다시 만들 필요가 없다.
- `functions/sitemap-*.xml.js` — 동적 사이트맵
- `functions/{en,ko}/{profile,project}.html.js` — 옛 `?id=`/`?user=` 주소 301
- `functions/{supabase,DevDocs,tools}/[[path]].js` — 저장소에만 필요한 폴더(SQL·개발 문서·도구)를 웹에서 404 로 막음 (2026.9.10). Function 경로가 정적 파일보다 우선하므로 해당 폴더의 파일은 어떤 주소로도 내려받을 수 없다.

### 절대 추가하지 말 것
- 빌드 스텝(번들러, 트랜스파일러, CSS 전처리기). 캐시 무력화는 파일명 해시 대신 `?v=` 버전 쿼리로 한다 (12절).
- **`sw.js` 에 fetch 핸들러·캐시를 넣지 않는다.** `/js`·`/css` 는 이미 1년 immutable + `?v=` 로 관리하는데(12절), 서비스 워커 캐시를 얹으면 그 위에 규칙이 다른 두 번째 캐시가 생긴다 — 2026.9.10 의 엣지 캐시 오염과 같은 종류의 버그를 눈에 보이지 않는 곳에 하나 더 만드는 셈이다. 서비스 워커의 일은 푸시가 올 때 살아 있는 것뿐이다.
- 서버 상주 프로세스·크론에 기대는 기능. 매칭은 이벤트 시점에 브라우저에서 돌고 결과는 `commit_pool_matches` RPC 가 서버에서 재검증해 기록하며, 정리 작업은 DB 쪽 스로틀(`claim_rematch_slot`)로 동시 실행을 막는 구조다.
- 새 외부 CDN·스크립트. 꼭 필요하면 `_headers` 의 CSP 미도입 사유 주석과 함께 사용자에게 먼저 확인한다. **예외 하나 — Google Analytics (2026.9.13 사용자 지시).** 구글이 준 gtag.js 조각을 그대로 34개 HTML 에 넣었다. `<head>` 맨 앞이 아니라 `<meta charset="UTF-8">` **바로 뒤**에 두는데, charset 선언은 문서 앞 1024바이트 안에 있어야 하므로 그것을 밀어내면 안 되기 때문이다(`async` 로 받으므로 이 위치 차이는 측정에 영향이 없다). 태그를 옮기거나 페이지를 새로 만들 때 이 순서를 지킨다. **GA 는 제3자 쿠키를 설정하므로 `{en,ko}/privacy.html` 의 "쿠키 및 세션" 절이 이를 명시한다 — 태그를 빼면 그 문구도 함께 되돌린다.**

---

## 3. 배포 규칙 (필수 · 최우선)

- **GitHub `main` 에 push 하면 Cloudflare Pages(프로젝트 `weavo`)가 운영 사이트 weavo.art 에 자동 배포한다.** (2026.9.8 확인 — 커밋마다 "Cloudflare Pages" 체크가 붙고, 최신 커밋 내용이 사이트에 즉시 반영됨)
  → **push = 운영 릴리스다.** 공통 규칙의 "push 는 콕 집어 지시할 때만" 은 이 저장소에서 특히 중요하다. 로컬 `main` 이 `ahead` 로 남는 것이 정상이다.
- **저장소 루트가 곧 배포 루트다.** 커밋한 파일은 예외 없이 `https://weavo.art/<경로>` 로 공개된다.
  - 비밀값(서비스 롤 키, 토큰, 계정 정보)은 **어떤 파일에도 넣지 않는다.** `js/supabase-client.js` 의 anon 키는 공개용 키라 예외.
  - 개발 문서는 `DevDocs/`, SQL 은 `supabase/`, 도구는 `tools/` 에 둔다. 이 세 폴더는 `functions/<폴더>/[[path]].js` 가 404 를 돌려 웹에서 접근할 수 없고 `robots.txt` 에도 Disallow 되어 있다 (2026.9.10). 그래도 비밀값은 저장소에 넣지 않는다.
- 배포 후 확인이 필요한 항목(SEO·리다이렉트·헤더)은 `SEO_DEPLOYMENT_CHECKLIST.md` 를 따른다.

---

## 4. 다국어 규칙 (반드시 준수)

- 페이지는 `en/` 과 `ko/` 에 **같은 이름으로 한 쌍**씩 있다. **한쪽만 고치지 않는다.** 마크업·스크립트 변경은 양쪽에 똑같이 반영하고, 본문 문구만 언어별로 다르다.
- 정적 문구는 HTML 안에 직접 쓴다 (`data-i18n` 방식 아님). JS 가 런타임에 만드는 문구(토스트·확인창·템플릿 메시지)만 `js/i18n/en.js` 와 `js/i18n/ko.js` 의 `T` 객체에 **같은 키로 양쪽 모두** 추가하고 `tr()` 로 꺼낸다.
- 언어 판별: `window.CURRENT_LANG` (i18n 파일이 설정). 링크는 `/${CURRENT_LANG}/...` 로 만든다.
- `<head>` 의 canonical/hreflang/OG 태그도 페이지 쌍마다 서로를 가리키므로 새 페이지를 만들면 양쪽 모두 갱신하고 `sitemap-static.xml` 에도 추가한다.

---

## 5. 상세 페이지 메타 규칙

프로젝트·작품·작가·전시 상세 페이지의 title/OG/JSON-LD 는 **두 곳**에서 채운다.
- 서버: `functions/_lib/render.js` 를 쓰는 `functions/{en,ko}/…/[id].js`
- 클라이언트 폴백: `js/project.js` 의 `updateProjectMeta()`, `js/profile-view.js` 의 `updateProfileMeta()` 등

메타 형식·문구를 바꾸면 **양쪽을 함께** 고친다. 한쪽만 바꾸면 Function 을 거치지 않은 요청에서 다른 결과가 나온다.

- **캠페인의 og:image·JSON-LD image 에 기준 사진(`reference_image_url`)을 쓰지 않는다** (2026.9.10 확정). `preview_image_url`(회색 1200×630 공유 카드 — 생성·reshape 때 브라우저가 만들고, 옛 캠페인은 관리자 "공유 이미지 생성")을 쓰고 없으면 사이트 공유 카드(`/og-image-{lang}.png`)를 쓴다. Function 은 `select=*` 로 읽어 컬럼이 없어도 동작한다.
- **사이트 공유 카드는 `/og-image-ko.png`·`/og-image-en.png`(1200×630, 원본 `tools/og-image.html` — 다시 만드는 명령은 그 파일 머리 주석)이고, 모든 정적 페이지와 상세 템플릿이 `og:image:width/height/type/alt`·`twitter:image:alt` 를 함께 선언한다** (2026.9.16). 크기 태그가 없으면 페이스북이 첫 공유에서 이미지를 비동기로 처리해 **이미지 없는 미리보기**를 내고, 예전 공유 이미지였던 `logo.png`(정사각형·투명 배경·1.77MB)는 X 에서도 회색 아이콘 카드로 나왔다. Function·클라이언트가 og:image 를 다른 그림으로 바꿀 때는 **크기를 아는 경우(캠페인 공유 카드 1200×630)에만 크기 태그를 남기고, 모르면(작품 원본·프로필 사진) 지운다** — 페이스북은 이 숫자로 미리보기 틀을 먼저 잡으므로 틀린 크기는 없는 것보다 나쁘다(`functions/_lib/render.js`·`updatePageMeta`). `logo.png` 는 JSON-LD Organization 로고와 앱 아이콘으로만 쓴다. 공유 카드를 바꾸면 **모든 페이지·Function·`js/project.js` 의 `/og-image-*.png?v=` 숫자를 함께 올린다**(2026.12.25 — 카카오톡이 며칠 전 카드를 계속 보였다; `bump-asset-version.js` 는 이 값을 바꾸지 않는다). 그래도 이미 보낸 적이 있는 주소는 카카오·페이스북 공유 디버거에서 초기화하기 전까지 예전 미리보기가 남는다. 카드의 전시장·캐릭터·게임 스티커는 사이트의 그림이고 작가의 작품은 쓰지 않는다. **아이콘은 새싹 얼굴 육각형**(2026.12.25 사용자 그림)으로 `logo.png`·`logo-96.png`·`logo.ico` 가 같은 그림이며 바깥만 투명하다 — 바꾸면 `?v=` 를 붙인 곳(파비콘 링크, `css/base.css`, `css/portfolio.css`, `sw.js`, `functions/app.js`)도 올린다. 작가 페이지는 **사이트에 직접 올린 프로필 사진만** 공유 이미지로 쓰고, 구글 등 로그인 계정 사진이면 사이트 공유 카드를 둔다 — 구글은 96×96 을 주는데 두 플랫폼 최소 크기에 못 미친다(2026.9.16 기준 사진 있는 32명 중 28명). 판별은 서버 `isSiteUpload()`(`functions/_lib/supabase.js`)와 클라이언트 `updateProfileMeta` 가 같은 규칙으로 한다.

---

## 6. DB(Supabase) 변경 규칙

- **새 DB 변경은 `supabase/updates/NNNN_<이름>.sql` 로 만들고 관리자 "DB 업데이트" 탭에서 적용한다** (2026.12.24 사용자 승인; `supabase/supabase_db_updates.sql` 이 손으로 실행하는 마지막 파일).
  1. 다음 번호로 파일을 만들고 머리 주석에 `-- area:`·`-- ko:`·`-- en:`·`-- irreversible: yes|no` 를 쓴다(넷 다 필수). 표·컬럼·행을 지우거나 값을 덮어쓰면 — 부르는 함수가 그래도 — `yes`(빨간 표시 + 확인 문구). `begin`/`commit`·`concurrently`·`vacuum`·`set …`(local 제외)은 쓸 수 없다 — 파일 하나가 한 트랜잭션이다.
  2. `node tools/db-updates.js` 로 `index.json` 을 다시 만들고 둘 다 커밋한다(pre-commit 훅이 빠지거나 어긋난 것을 막는다).
  3. push 로 배포된 뒤 관리자 화면에 "대기" 로 나타난다. 번호 순서대로만 적용되고, 실패하면 그 파일이 바꾼 것을 모두 되돌린다.
  - **적용된 파일은 고치지 않는다** — sha256 으로 알아본다. 고칠 것은 새 번호로 만든다. 코드는 여전히 **미적용 상태에서도 멀쩡해야 한다**(배포가 먼저, 적용이 나중).
  - **안전장치(빼지 말 것)**: 화면은 번호만 보내고 SQL 입력 칸은 없다. Edge Function `db-update` 가 Auth 서버와 `is_admin` 으로 관리자를 확인하고, `https://weavo.art/db-updates/` 의 파일만 sha256 을 맞춰 보고 실행한다. 기록은 `db_updates`(브라우저 권한 없음)와 `admin_audit_log` 에 같은 트랜잭션으로 남는다. 13절의 일괄 삭제 금지는 이 파일들에도 적용된다.
  - 배포: `npx supabase functions deploy db-update --use-api --no-verify-jwt --project-ref kzvheplmtzjmzcxjkxub`. 앞의 59개 파일(`supabase/supabase_*.sql`)은 "이전에 적용" 으로 등록만 했고 다시 실행하지 않는다 — 같은 함수를 여러 번 정의한 파일이 있어 옛 함수로 돌아간다.
- 그 전의 스키마·RLS·RPC 변경은 **`supabase/supabase_<기능>.sql`** 파일에 있다 (2026.9.10 부터 `supabase/` 폴더; 웹에서는 Function 이 404 로 막는다). 파일 머리에 기존 파일과 같은 형식의 실행 안내 주석(`-- Run this once in the Supabase SQL editor …`)과 목적 설명을 쓴다.
- **모든 DB 변경에 공통** (옛 파일은 사람이 SQL 에디터에서 직접 실행한 것이고, 새 파일은 위 탭에서 적용한다)
  - 새 SQL 은 **멱등**하게 쓴다 (`if not exists`, `drop policy if exists` 후 `create policy`, `add column if not exists`).
  - 코드가 새 컬럼·RPC 에 의존하면 **어떤 SQL 파일을 먼저 실행해야 하는지 보고에 반드시 적는다.** 새 파일(0060~)의 적용 여부는 관리자 "DB 업데이트" 탭의 기록이 말해 준다.
- **새 테이블을 만들면 `revoke all ... from anon, authenticated` 를 먼저 쓰고 필요한 것만 grant 한다** (2026.9.11 확인). Supabase 는 `public` 스키마의 새 테이블에 anon·authenticated 로 ALL 을 기본 부여하므로, grant 문만 쓰면 실제 권한이 의도보다 넓어진다(행은 RLS 가 막지만 권한 자체는 열려 있다). 기존 테이블 중 `visit_days` 만 이 패턴을 지키고 있었고, 2026.9.11 에 `push_subscriptions`(엔드포인트는 곧 알림을 보낼 수 있는 권한)와 `admin_audit_log`(고칠 수 없어야 하는 기록)도 같게 맞췄다. `notifications`·`reports` 등은 아직 기본 권한 상태다 — RLS 가 막고 있으나 정리 대상.
- **정책 안에서 다른 테이블을 읽을 때는 그 테이블 정책이 되돌아오지 않는지 본다 — 되돌아오면 `security definer` 함수로 끊는다** (2026.9.20 실제 발생). `mosaic_submissions` select 정책이 `mosaic_collection_items` 를 서브쿼리로 읽고, `mosaic_collection_items` insert 정책이 다시 `mosaic_submissions` 를 읽자 항목 insert 마다 `42P17 infinite recursion detected in policy` 가 나 포트폴리오에 작품을 넣을 수 없었다. 정책 서브쿼리는 호출자의 RLS 아래에서 돌아 상대 테이블의 정책을 끌어들이므로, 서로 참조하는 두 테이블은 한쪽(또는 양쪽)을 `security definer`·`stable` 함수(`artwork_in_public_portfolio`, `artwork_is_own`)로 감싼다. select 만 있을 때는 드러나지 않고 **insert/update 때 터진다** — 새 정책은 익명 키로 insert 를 한 번 흉내 내 42501(정상 거부)이 오는지 확인한다.
- 권한은 RLS 정책과 컬럼 단위 grant 로 건다. `is_admin` 은 클라이언트가 바꿀 수 없어야 한다 (`supabase_mosaic.sql` 1절 참고). 정책을 느슨하게 푸는 변경은 사용자에게 먼저 확인한다.
- 셀 점유는 `claim → attach → stale sweep(10분)` 상태 머신이다. `mosaic_pixels` 의 update 정책을 고칠 때는 이 세 단계가 모두 유지되는지 확인한다.
- **2026.9.10 추가 SQL (실행 순서; 아래 3개와 `supabase_profiles_username_rules.sql` 모두 2026.9.10 운영 DB 적용 완료 — 사용자 확인)**: ① `supabase_mosaic_grid_image.sql`(`grid_image_url` 컬럼, 7인자 reshape RPC) → ② `supabase_mosaic_server_matching.sql`(Lab 컬럼·트리거·백필, `match_pool_artworks`·`release_poor_matches`·`admin_usage_stats`). 코드는 둘 다 **미적용 상태에서도 옛 경로로 동작**하도록 폴백을 두었으므로 push 순서와 무관하지만, 적용 전까지는 격자 이미지·서버 매칭·관리자 사용량 표시가 비활성이다. ③ `supabase_site_settings.sql`(사이트 옵션 테이블·RPC, 다른 둘과 독립)은 적용 전까지 모든 옵션이 기본값으로 동작하고 관리자 페이지의 옵션 섹션이 비활성이다 (16절). ④ `supabase_mosaic_micro_thumbs.sql`(`thumb/` 업로드 Storage 정책, `micro_thumb` 컬럼, `admin_set_submission_thumbs`)은 **미적용이면 썸네일 업로드가 계속 실패**하고(2026.8~9 전 작품이 그랬음) 관리자 "썸네일 생성" 이 비활성이다. ⑤ `supabase_mosaic_like_count.sql`(`like_count` 컬럼·가드·집계 트리거·백필)은 미적용이면 작품 탐색이 최신순만 되고 인기순이 최신순으로 폴백한다. ⑥ `supabase_mosaic_preview_image.sql`(`preview_image_url` 컬럼)은 미적용이면 공유 이미지가 로고로 나가고 관리자 "공유 이미지 생성" 이 실패한다. ⑦ `supabase_visit_stats.sql`(`visit_days` 테이블, `record_visit`·`admin_visit_stats` RPC; ③ 뒤에 실행, 2026.9.10 운영 DB 적용 완료 — 사용자 확인)은 미적용이면 방문이 기록되지 않고(브라우저당 하루 1회 실패 요청) 관리자 "방문 통계" 가 안내문만 보인다. ⑧ `supabase_mosaic_sponsor.sql`(캠페인별 기부 약정: `sponsor_name`·`sponsor_logo_url`·`sponsor_tagline`·`pledge_amount` 기본 500,000; 다른 파일과 독립)은 **2026.9.12 에 ⑬ 으로 되돌렸고 2026.9.13 에 운영 DB 에서 네 컬럼이 사라진 것을 실측했다 — 다시 실행하지 말 것.** ⑨ `supabase_mosaic_pieces.sql`(작품 조각: `parent_id`·`piece_row/col/n`·`home_project_id`·`match_tried_at` 컬럼, `cells_changed_at`, `set_submission_pieces` RPC, 매칭·해제·빼기·캠페인 삭제 RPC 와 통계 재정의; ②·③ 뒤에 실행, 2026.9.10 운영 DB 적용 완료 — 사용자 확인)은 미적용이면 작품이 예전처럼 통째로 한 칸에 매칭되고 관리자 "작품 조각" 이 안내문만 보인다. 적용 직후 관리자 "작품 조각 → 조각 생성" 으로 기존 작품을 일괄 전환한다. ⑩ `supabase_mosaic_pieces_retry.sql`(`admin_reset_piece_tries` RPC; ⑨ 뒤에 실행, 2026.9.10 운영 DB 적용 완료 — 사용자 확인)은 미적용이면 관리자 "색 기준 전체 적용" 버튼이 안내 토스트만 낸다. **주의: 옛 파일 `supabase_mosaic_rematch.sql`(`mosaic_meta`·`claim_rematch_slot`·`unmatch_submissions`)이 2026.9.10 까지 운영에 적용된 적이 없었다** — `release_poor_matches` 가 호출마다 42883 으로 실패했지만 `matching.js` 가 "함수 없음" 오류를 무시해 6시간 정리가 조용히 안 돌고 있었다. ⑩ 과 정리 작업 모두 이 파일이 필요하다(2026.9.10 운영 DB 적용 완료 — 사용자 확인).
- **2026.9.11 재실행 필요**: `supabase_visit_stats.sql` — `admin_visit_stats` 의 "신규 작품" 이 조각 행까지 세어 업로드 1건이 약 50건으로 표시되던 버그를 고쳤다(`parent_id is null` 추가). 파일 전체가 멱등하고 데이터를 건드리지 않으므로 그대로 다시 실행하면 된다. ⑨ 뒤에 실행. (2026.9.11 재실행 완료 — 사용자 확인)
- **2026.9.13 추가 SQL**: ⑯ `supabase_game.sql`(조각 찾기 게임: `game_sessions`·`game_best_records` 테이블, `start_game`·`finish_game`·`game_artwork_stats`·`game_used_piece_count` RPC; ⑨ 와 ③ 뒤에 실행, 2026.9.13 운영 DB 적용 확인 — anon 으로 `game_used_piece_count(15, 2194)`=25 와 `game_artwork_stats` 200 을 받고, `game_sessions`·`start_game` 은 42501 로 거부되는 것을 실측). 미적용이면 `/{lang}/game` 에서 **게임은 되지만 순위와 기록이 없다** — 목록·플레이·완료까지 그대로 동작하고 랭킹 RPC 실패는 무시한다(의도된 graceful degradation). **기록을 서버 시각으로 재는 이유**: 브라우저가 보낸 경과 시간은 devtools 에서 고칠 수 있으므로 아예 받지 않는다. `start_game` 이 서버 시각을 찍고 `finish_game` 이 다시 읽어 뺀다 — 화면의 타이머는 표시용이다. 다만 **조각을 정말 다 찾았는지는 서버가 알 수 없다** — 정적 사이트라 신뢰할 게임 서버가 없고, 완료를 선언하는 것은 클라이언트다. 조각당 250ms 하한이 이 구조에서 가능한 방어선의 끝이다.
- **2026.10.7 추가 SQL**: ㉘ `supabase_member_type.sql`(**회원 유형** — `profiles.member_type`('artist'|'member', 기본 'member')과 insert·update 컬럼 grant, 기존 회원 백필(원작 업로드가 있으면 작가, 없으면 일반 회원), 원작 업로드 시 작성자를 작가로 올리는 AFTER INSERT 트리거 `promote_uploader_to_artist`; `supabase_profiles.sql`·⑨ 뒤에 실행. **2026.10.7 운영 DB 적용 확인 — 사용자 확인 + anon 실측: `member_type` 조회 200, 가입 완료 회원 중 작가 13·일반 회원 32, 원작을 올린 13명 모두 작가, anon 의 남의 행 변경은 0행**). 미적용이면 모든 화면이 예전처럼 동작한다 — 회원 유형 칸이 숨겨지고, 업로드 제한·작가 목록 필터·업로드 안내가 꺼진다(프로필·작가 목록이 컬럼을 한 번 찔러 400 을 받고 컬럼 없이 다시 읽는다).
- **2026.10.3 추가 SQL**: ㉗ `supabase_game_admin_recent.sql`(관리자 "최근 게임" `admin_recent_game_runs` RPC, 공개 `game_recent_runs` 실행 권한 회수; ⑯·⑱ 뒤에 실행, **2026.12.24 운영 DB 적용 확인 — anon 실측: `admin_recent_game_runs` 가 "admin only" 로 답하고 `game_recent_runs` 는 42501**). 미적용이면 관리자 "게임 기록 → 최근 게임" 이 안내문만 보인다(게임 화면은 이미 그 목록을 부르지 않는다).
- **2026.10.3 추가 SQL**: ㉖ `supabase_mosaic_drop_archives.sql`(**보관된 캠페인(이전 버전) 폐지** — 사용자 결정: ① `reshape_mosaic_project` 를 보관본 없이 재정의(옛 칸은 옮기지 않고 삭제, 작품 재배치·풀 복귀는 그대로 — `pixel_id` FK 가 set null 이라 작품은 지워지지 않는다) ② 기존 보관본(2026.10.3 기준 #16~#20, 칸 20,776개) 삭제 — 작품·게임 세션·게임 기록이 하나라도 가리키면 아무것도 지우지 않고 멈춘다; `supabase_mosaic_grid_image.sql`·`supabase_mosaic_project_delete.sql`·⑯ 뒤에 실행, **되돌릴 수 없다. 2026.10.3 운영 DB 적용 확인 — 사용자 확인 + anon 실측: 캠페인은 #15 하나, 보관본 칸 0, #15 칸 3,600 그대로**). **`supabase_mosaic_grid_image.sql`·`supabase_mosaic_profile_pool.sql`·`supabase_mosaic_reshape.sql` 을 다시 실행하면 보관본을 만드는 옛 함수로 돌아가므로 ㉖ 을 뒤이어 다시 실행한다.** `is_archived` 등 컬럼과 화면의 보관본 처리 코드(배너·배지)는 남겨 두었다 — 보관본이 없으면 아무 일도 하지 않는다.
- **2026.10.3 추가 SQL**: ㉕ `supabase_mosaic_display_image.sql`(라이트박스 **보기용 이미지** — Storage `display/<uid>/` 업로드 정책(본인·관리자), 본인 목록·삭제 정책에 `display/` 추가(계정 삭제 정리용), `mosaic_submissions.display_url` 컬럼과 insert grant, 관리자 `admin_set_submission_display` RPC; ⑪·④·`supabase_delete_account_storage.sql` 뒤에 실행, **2026.12.24 운영 DB 적용 확인 — anon 실측: `display_url` 조회 200, `admin_set_submission_display` 는 "only admins…" 로 답함**). 미적용이면 보기용 파일이 올라가지 않아 라이트박스가 예전처럼 원본으로 선명해진다(없는 파일 요청 한 번 뒤 원본으로 넘어감). 적용 직후 관리자 "작품 처리 → 보기용 이미지 → 보기용 이미지 생성" 으로 기존 작품을 한 번 만든다.
- **2026.10.1 추가 SQL**: ㉔ `supabase_mosaic_art_process.sql`(작품의 **작업 이야기** `mosaic_submissions.art_process` 컬럼(500자)과 insert·update 컬럼 grant; `supabase_mosaic_edit_art_details.sql` 뒤에 실행. **2026.10.1 운영 DB 적용 확인 — 사용자 확인 + anon 으로 `art_process` 조회 200**). 미적용이면 업로드 창·편집 창의 작업 이야기 칸이 숨겨지고 라이트박스에 작업 이야기 카드가 나오지 않는다(나머지는 그대로).
- **2026.10.1 추가 SQL**: ㉓ `supabase_admin_delete_incomplete.sql`(관리자의 가입 미완료 계정 삭제 `admin_delete_incomplete_account` RPC — 13절 예외; ⑪ 과 `supabase_delete_account.sql` 뒤에 실행, **2026.12.24 운영 DB 적용 확인 — anon 실측: `admin_delete_incomplete_account` 가 42501**). 미적용이면 "회원" 탭의 "가입 미완료 계정" 목록은 보이지만 삭제 버튼이 "아직 준비되지 않았습니다" 토스트만 낸다.
- **2026.12.27 추가 SQL**: (88) `supabase/updates/0117_cat_hungry.sql`(0116 다음에, 화면이 배포된 뒤에 적용 — **함께 걸으면 배부름이 한 단계씩 풀림**: `cat_friends.fed_at` 과 트리거, RPC `cat_hungry`, `cat_mine` 재정의; 되돌릴 수 있음). 적용되며 옵션 `catHungrySteps` 를 스스로 300 으로 켠다. 미적용이면 배부른 고양이는 다음 날까지 배부르다. **0095 를 다시 실행하면 0102 와 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (87) `supabase/updates/0116_yard_gate.sql`(0115 다음에, 화면이 배포된 뒤에 적용 — **입구 꾸미기**: `atelier_items` 4행과 종류 `gate`, `yard_state`·`yard_count`·`yard_me`·`yard_save`·`atelier_buy` 재정의; 되돌릴 수 있음). 새 옵션 없이 `yardEnabled` 를 따른다. 미적용이면 "입구" 갈래가 보이지 않고 예전 그대로다. **0110 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다. 0099 는 이제 다시 실행할 수 없다**(종류 목록에 `gate` 가 없어 멈춘다).
- **2026.12.27 추가 SQL**: (86) `supabase/updates/0115_photo_people.sql`(0112 다음에, 화면이 배포된 뒤에 적용 — **사진에 곁의 회원도 함께**: `photo_album`·`atelier_photos` 의 `who`, 표 `photo_shy`(권한 회수), RPC `photo_people`·`photo_shown`, `photo_take`·`photo_hang`·`photo_give`·`atelier_photos`·`atelier_hang` 재정의; 되돌릴 수 있음). 적용되며 옵션 `photoPeople` 을 스스로 켠다. 미적용이면 다른 사람은 나오지 않는다. **0070·0087·0107·0111·0112 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (85) `supabase/updates/0114_stay_gifts.sql`(0113 다음에, 화면이 배포된 뒤에 적용 — **깜짝 선물 상자**: 표 `hall_stays`·`hall_stay_boxes`(권한 회수), RPC `hall_stay`·`hall_stay_open`, `fruit_flow_kind` 재정의; 되돌릴 수 있음). 적용되며 옵션 `stayGifts` 를 스스로 켠다. 미적용이면 상자가 없다. **0103 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (84) `supabase/updates/0113_garden_pots.sql`(0112 다음에, 화면이 배포된 뒤에 적용 — **식물을 화분에 담아 두고 다시 심기**: `garden_plants.potted_at` 과 zone·plot 의 null 허용, 표 `garden_opened`(권한 회수), RPC `garden_pots`·`garden_pot`·`garden_replant`·`garden_pot_gone`, `garden_mine`·`garden_fruit_plants`·`garden_zones` 재정의; 되돌릴 수 있음). 적용되며 옵션 `gardenPots` 를 스스로 켠다. 미적용이면 단추가 없다. **0063·0069·0072·0093 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (83) `supabase/updates/0112_photo_cats.sql`(0111 다음에, 화면이 배포된 뒤에 적용 — **아뜰리에 사진에도 주변 고양이**: `photo_cats`, `photo_scene` 재정의; 되돌릴 수 있음). 적용되며 옵션 `atelierPhotoCats` 를 스스로 켠다. 미적용이면 아뜰리에 사진에만 주변 고양이가 없다. **0111 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (82) `supabase/updates/0111_photo_album.sql`(0110 다음에, 화면이 배포된 뒤에 적용 — **내 사진첩**: 표 `photo_album`(권한 회수), `atelier_photos` 에 컬럼 3개, RPC `photo_take`·`photo_mine`·`photo_drop`·`photo_hang`·`photo_give`, `hall_open_presents`·`atelier_photos` 재정의; 되돌릴 수 있음). 적용되며 옵션 `hallPhotos` 를 스스로 켠다. 미적용이면 사진첩도 어디서나 쓰는 카메라도 없다. **0066·0067·0069·0070·0091·0108 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (81) `supabase/updates/0110_village_gifts.sql`(0109 다음에, 화면이 배포된 뒤에 적용 — **마을에 선물하기**: 표 `village_gifts`(권한 회수), `atelier_items.commons` 와 새 물건 5행, RPC `village_gift`·`village_gift_back`, `yard_now`·`yard_count`·`yard_me`·`yard_save`·`village` 재정의; 되돌릴 수 있음). 적용되며 옵션 `villageGifts` 를 스스로 켠다. 미적용이면 공용 공간이 예전 그대로이고 새 물건 5가지도 상점에 나오지 않는다. **0099 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (80) `supabase/updates/0109_fruit_gift_near.sql`(0108 다음에, 화면이 배포된 뒤에 적용 — **곁에 있는 회원에게 그림열매 선물**: `garden_fruit_gift`(인자 `p_near` 추가)·`garden_fruits` 재정의; 되돌릴 수 있음). 미적용이면 곁에서는 열매 탭이 나오지 않는다. **0069·0073·0091 을 다시 실행하면 0108 과 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (79) `supabase/updates/0108_admin_fruit_gift_member.sql`(0107 다음에 적용 — **관리자가 회원 누구에게나 그림열매 선물**: RPC `admin_fruit_members`·`admin_gift_fruits`, `fruit_presents.by_admin`·`by_near`, `hall_open_presents` 재정의; 되돌릴 수 있음). 미적용이면 예전처럼 관리자에게 100개씩만 더한다. **0066·0067·0069·0091 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (78) `supabase/updates/0107_cat_photos.sql`(0106 다음에 적용 — **폴라로이드에 내 고양이도 함께 찍기**: `cat_on_photo`·`cat_photos_on`, `atelier_hang` 재정의; 되돌릴 수 있음). 적용되며 옵션 `catPhotos` 를 스스로 켠다. 미적용이면 고양이 없이 찍힌다. **0070·0087 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (77) `supabase/updates/0106_admin_cat_adopt.sql`(0105 다음에 적용 — **관리자가 찜한 고양이를 바로 반려묘로**: RPC `admin_cat_claims`·`admin_cat_adopt`; 표 변경 없음, 되돌릴 수 있음). 미적용이면 회원 탭의 "찜한 고양이" 가 안내문만 보인다.
- **2026.12.27 추가 SQL**: (76) `supabase/updates/0105_admin_cats.sql`(0104 다음에 적용 — 적용하는 순간 관리자가 찜해 둔 고양이를 이름 '나비'로 식구로 만듦; 함수 변경 없음). 그 뒤에 찜한 고양이에는 적용되지 않는다.
- **2026.12.27 추가 SQL**: (75) `supabase/updates/0104_guest_gifts.sql`(0103 다음에, 화면이 배포된 뒤에 적용 — **맡아 둔 선물 여러 개**: `guest_gifts.item_keys`, RPC `guest_gift_more`·`guest_gifts_claim`; 옛 함수 둘은 그대로; 되돌릴 수 있음). 적용되며 옵션 `guestGiftMax` 를 5 로 켠다. 미적용이면 몇 판을 해도 하나다.
- **2026.12.27 추가 SQL**: (74) `supabase/updates/0103_fruit_flow.sql`(0102 다음에 적용 — **관리자 그림열매 흐름 표**: RPC `admin_fruit_flow(p_days)`, 종류를 묶는 `fruit_flow_kind`, `fruit_ledger` 의 시각 색인; 읽기만 하며 되돌릴 수 있음). 미적용이면 관리자 "그림열매 흐름" 이 안내문만 보인다. **열매를 주거나 쓰는 새 기능을 만들면 `fruit_change` 에 넘긴 말을 `fruit_flow_kind` 에도 더한다**(새 번호 파일로) — 없으면 "그 밖" 에 나온다.
- **2026.12.27 추가 SQL**: (73) `supabase/updates/0102_cat_first_treats.sql`(0101 다음에, 화면이 배포된 뒤에 적용 — **첫 고양이 간식 선물**: 표 `cat_first_gifts`(권한 회수), `cat_me`(인자 `p_told` 추가)·`cat_claim` 재정의; 되돌릴 수 있음). 적용되며 옵션 `catFirstTreats` 를 스스로 3 으로 켠다. 미적용이면 선물도 약속하는 문구도 없다. **0095 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다**(`cat_me` 가 둘이 되어 고양이가 멈춘다).
- **2026.12.27 추가 SQL**: (72) `supabase/updates/0101_activity.sql`(0100 다음에, 화면이 배포된 뒤에 적용 — **활동 레벨**: 표 `member_activity`(권한 회수), 표 9개의 트리거 10개, RPC `activity_mine`·`activity_look`·`activity_seen`; 기존 함수는 재정의하지 않음; 되돌릴 수 있음). 적용되며 옵션 `activityEnabled` 를 스스로 켠다. 미적용이면 레벨이 어디에도 나오지 않는다.
- **2026.12.27 추가 SQL**: (71) `supabase/updates/0100_fruit_welcome.sql`(0099 다음에 적용 — **그림열매 100개를 회원마다 한 번 선물**: 표 `fruit_welcomes`(권한 회수), RPC `fruit_welcome`, `hall_me` 재정의(`fruit_gift`); 되돌릴 수 있음). 적용되며 옵션 `fruitWelcome` 을 100 으로 켠다. 미적용이면 선물도 카드도 없다. **표를 지우거나 비우면 모두가 한 번 더 받는다 — 그만 주려면 옵션을 0 으로 한다. 0062·0063·0087 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.27 추가 SQL**: (70) `supabase/updates/0099_yards.sql`(0098 다음에, 마당 화면이 배포된 뒤에 적용 — **마당 꾸미기**: 표 `village_yards`(권한 회수), RPC `yard_me`·`yard_save`, `atelier_items` 26행과 `outdoors` 컬럼, `atelier_save`·`atelier_buy`·`atelier_sell`·`hall_treasure`·`village` 재정의; 되돌릴 수 있음). 적용되며 옵션 `yardEnabled` 를 스스로 켠다. 미적용이면 모든 집이 처음 모습이다. **0070·0071·0089·0093 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (69) `supabase/updates/0098_cat_guest_treat.sql`(0097 다음에, 화면이 배포된 뒤에 적용 — **놀러 간 집 고양이에게 간식**: 표 `cat_guest_treats`(권한 회수), RPC `cat_guest_treat`·`cat_guests`; 되돌릴 수 있음). 적용되며 옵션 `catGuestTreats` 를 스스로 켠다. 미적용이면 남의 고양이는 돌아보고 야옹만 한다.
- **2026.12.26 추가 SQL**: (68) `supabase/updates/0097_join_lot.sql`(0096 다음에 적용 — 가입 효과에 "마을에 집 짓기"와 "고양이 찜하기" 권유를 따로 셈: `join_kind` 재정의; 되돌릴 수 있음). 미적용이면 그 두 권유만 세지 않는다. **0090 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (67) `supabase/updates/0096_cat_walks.sql`(0095 다음에, 고양이 화면이 배포된 뒤에 적용 — **고양이와 산책·꾸미기**: RPC `cat_walked`·`cat_buy`·`cat_wear`, `atelier_items` 6행; 되돌릴 수 있음). 적용되며 옵션 `catWalksEnabled`·`catWearEnabled` 를 스스로 켠다. 미적용이면 산책 선물과 옷이 없고, 고양이 물건 6가지는 상점에 나오지 않는다.
- **2026.12.26 추가 SQL**: (66) `supabase/updates/0095_cats.sql`(0094 다음에, 고양이 화면이 배포된 뒤에 적용 — **고양이 키우기**: 표 `cat_friends`(권한 회수), RPC `cat_me`·`cat_claim`·`cat_treat`·`cat_pet`·`cat_play`·`cat_name`·`cat_out`·`cat_of`, `hall_claim_item` 재정의; 되돌릴 수 있음). 적용되며 옵션 `catsEnabled` 를 스스로 켠다. 미적용이면 전시실의 고양이가 예전 그대로 있다. **0064·0068·0075·0083·0087 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (65) `supabase/updates/0094_garden_tree_moved.sql`(0093 다음에 적용 — 바깥쪽으로 옮긴 가운데 큰 나무(1번)의 좌표를 DB 에도 맞춤; 값을 덮어씀). 미적용이어도 화면은 같다. **0063 을 다시 실행하면 0081·0092 와 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (64) `supabase/updates/0093_village.sql`(0092 다음에, 마을 화면이 배포된 뒤에 적용 — **아뜰리에 마을과 개인 정원**: 표 `village_lots`(권한 회수), `garden_plots` 101~160, RPC `village`·`village_settle`, `garden_zones`·`garden_zone`·`garden_plant_json`·`garden_water` 와 실시간 정책 2개 재정의; 되돌릴 수 있음). 적용되며 옵션 `villageEnabled` 를 스스로 켠다. 집터는 처음에 모두 비어 있고 회원이 직접 고른다. 미적용이면 마을이 어디에도 없다. **0063·0070·0072·0076·0089 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (63) `supabase/updates/0092_garden_plots_lane.sql`(0091 다음에 적용 — 골목 때문에 옮긴 심을 자리 3·20·21번의 좌표를 DB 에도 맞춤; 값을 덮어씀). 미적용이어도 화면은 같다. **0063 을 다시 실행하면 0081 과 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (62) `supabase/updates/0091_atelier_gifts.sql`(관리자 "DB 업데이트" 탭에서 0090 다음에 적용 — **남의 아뜰리에에 주인에게 선물 남기기**: `hall_presents`·`fruit_presents` 의 `by_atelier`, `hall_gift`·`garden_fruit_gift`(인자 `p_atelier` 추가)·`hall_open_presents` 재정의; 되돌릴 수 있음). 적용되며 옵션 `atelierGifts` 를 스스로 켠다. 미적용이면 단추도 상자도 나오지 않는다. **0066·0067·0069·0073·0087 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다**(인자가 적은 옛 함수가 되살아나 호출이 모호해진다).
- **2026.12.26 추가 SQL**: (61) `supabase/updates/0090_guest_join.sql`(관리자 "DB 업데이트" 탭에서 0089 다음에 적용 — **손님에서 회원으로**: 표 `guest_gifts`·`join_days`·`join_members`(권한 회수), RPC `guest_gift_pick`·`guest_gift_claim`·`join_note`·`join_done`·`admin_join_stats`; 되돌릴 수 있음). 적용되며 옵션 `guestGift`·`joinStats` 를 스스로 켠다. 미적용이면 게임 뒤 손님에게 예전 안내 한 줄만 나오고 관리자 "가입 효과" 는 안내문만 보인다(앱 안 브라우저 안내와 새싹 예약은 SQL 과 무관하게 동작).
- **2026.12.26 추가 SQL**: (60) `supabase/updates/0089_snack_powers.sql`(0088 다음에, 화면이 배포된 뒤에 적용 — **간식의 힘**: `hall_item_catalog.type`, 표 `hall_snack_powers`·`hall_treasures`(권한 회수), `garden_waterings.twice`, RPC `hall_powers`·`hall_treasure`, `hall_eat_snack`·`garden_collect`·`garden_water` 재정의; 되돌릴 수 있음). 적용되며 옵션 `hallTreatPowers` 를 스스로 켠다. 미적용이면 모습 효과만 있고 힘은 약속하지도 않는다. **`supabase_hall.sql`·0063·0076 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.** 새 간식을 넣는 DB 업데이트는 `type`('drink'·'bite'·'sweet')도 적는다 — 없으면 힘이 없다.
- **2026.12.26 추가 SQL**: (59) `supabase/updates/0088_new_wear.sql`(0087 다음에, 새 착용 아이템이 배포된 뒤에 적용 — `hall_item_catalog` 37행, 함수 재정의 없음; 되돌릴 수 있음). 미적용이면 옷장에 자물쇠로만 보인다.
- **2026.12.26 추가 SQL**: (58) `supabase/updates/0087_new_places.sql`(0086 다음에 적용 — **새 착용 자리 다섯 곳과 피부색**: `hall_item_catalog.slot` 에 `bracelet`·`watch`·`hands`·`waist`·`back`, `hall_characters.places`·`skin`, `hall_me`·`hall_save_character`(인자 `p_places`·`p_skin` 추가)·`hall_gift`·`hall_claim_item`·`hall_welcome`·`atelier_hang` 재정의; 되돌릴 수 있음). 미적용이면 새 자리와 피부색은 그 브라우저에만 기억된다. **0062·0063·0066·0068·0070·0083 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (57) `supabase/updates/0086_wigs.sql`(0085 다음에, 가발이 배포된 뒤에 적용 — `hall_item_catalog` 16행, 함수 재정의 없음; 되돌릴 수 있음). 미적용이면 가발은 옷장에 자물쇠로만 보인다.
- **2026.12.26 추가 SQL**: (56) `supabase/updates/0085_atelier_letters.sql`(관리자 "DB 업데이트" 탭에서 0084 다음에, **Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포한 뒤에** 적용 — **아뜰리에 초대장**: 표 `atelier_letters`(권한 회수), RPC `atelier_letter_leave`·`atelier_letters`·`atelier_letters_seen`·`atelier_letter_gone`, `atelier_may`·`atelier_open` 재정의, 알림 종류 `atelier_letter`; 되돌릴 수 있음). 적용되며 옵션 `atelierLetters` 를 스스로 켠다. 미적용이면 초대장이 어디에도 나오지 않는다. **알림 종류를 더할 때는 이 파일의 목록이 기준이고, 0066·0070·0079·0080·0084 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (55) `supabase/updates/0084_new_member_push.sql`(관리자 "DB 업데이트" 탭에서 0083 다음에, **Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포한 뒤에** 적용 — **새 회원이 가입을 마치면 관리자에게 알림**: 알림 종류 `new_member`, 표 `members_announced`(권한 회수), `profiles` 트리거 2개; 되돌릴 수 있음). 적용되며 옵션 `newMemberPush` 를 스스로 켠다. 미적용이면 알림이 없을 뿐 가입은 그대로다. **0066·0079·0080 을 다시 실행하면 이 파일과 0085 를 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (54) `supabase/updates/0083_cat_treat_share.sql`(관리자 "DB 업데이트" 탭에서 0082 다음에 적용 — **고양이 간식을 다섯 게임에서 같은 확률로**: `hall_claim_item` 재정의, 옵션 `miniCatTreat` 를 읽음; 되돌릴 수 있음). 미적용이면 같은 그림 맞추기에서만 언제나 고양이 간식이 나온다. **0064·0068·0075 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (53) `supabase/updates/0082_atelier_village_open.sql`(0081 다음에 적용 — **"모두"로 연 아뜰리에를 모두 마을에 싣기**: `atelier_village`·`atelier_listing` 재정의, 바뀌는 행 없음; 되돌릴 수 있음). 미적용이면 마을이 생기기 전에 연 곳은 목록에서 빠진다. **0070·0078 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (52) `supabase/updates/0081_garden_plots_moved.sql`(0080 다음에 적용 — 옮긴 심을 자리 4·10·13번의 좌표를 DB 에도 맞춤; 값을 덮어씀). 미적용이어도 화면은 같다. **0063 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: (51) `supabase/updates/0080_new_artwork_push.sql`(관리자 "DB 업데이트" 탭에서 0079 다음에, **Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포한 뒤에** 적용 — **새 작품이 올라오면 관리자에게 알림**: 알림 종류 `new_artwork`, 표 `artworks_announced`(권한 회수), `mosaic_submissions` 트리거 2개; 되돌릴 수 있음). 적용되며 옵션 `newArtworkPush` 를 스스로 켠다. 미적용이면 알림이 없을 뿐 업로드는 그대로다.
- **2026.12.26 추가 SQL**: ㊿ `supabase/updates/0079_hall_visit_push.sql`(관리자 "DB 업데이트" 탭에서 0078 다음에, **Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포한 뒤에** 적용 — **회원이 전시장에 오면 관리자에게 알림**: 알림 종류 `hall_visit`, 표 `hall_visit_told`(권한 회수), RPC `hall_visit()`; 되돌릴 수 있음). 적용되며 옵션 `hallVisitPush` 를 스스로 켠다. 미적용이면 요청도 보내지 않는다.
- **2026.12.26 추가 SQL**: ㊾ `supabase/updates/0078_atelier_village.sql`(관리자 "DB 업데이트" 탭에서 0077 다음에 적용 — **아뜰리에 마을**: `ateliers.listed`(null = 아직 알리지 않음)·`furnished_at` 과 트리거, RPC `atelier_village()`·`atelier_list(p_on)`, `atelier_me` 재정의; 되돌릴 수 있음). 적용되며 옵션 `atelierVillage` 를 스스로 켠다. 미적용이면 마을이 어디에도 나오지 않는다. **0070 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.26 추가 SQL**: ㊽ `supabase/updates/0077_jeju_items.sql`(관리자 "DB 업데이트" 탭에서 0076 다음에, **제주 아이템이 배포된 뒤에** 적용 — `hall_item_catalog` 14행·`atelier_items` 9행, 함수 재정의 없음; 되돌릴 수 있음). 미적용이면 아이템은 옷장에 자물쇠로만 보이고, 가구는 "아직 준비 중이에요" 로 답하며 열매를 쓰지 않는다.
- **2026.12.25 추가 SQL**: ㊼ `supabase/updates/0076_garden_tend.sql`(관리자 "DB 업데이트" 탭에서 0075 다음에 적용 — **다 자란 식물에 언제나 물감 주기**: `garden_plants.tended`·`posies`, `garden_waterings.gave`, `garden_water`·`garden_plant_json` 재정의; 되돌릴 수 있음). 적용되며 옵션 `gardenTendEnabled` 를 스스로 켠다. 미적용이면 0072 그대로다. **0063·0072 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊻ `supabase/updates/0075_game_rewards.sql`(관리자 "DB 업데이트" 탭에서 0074 다음에 적용 — **게임 보상을 아이템 또는 그림열매 무작위로**, 하루에 합쳐 60개; `hall_claim_item`·`mini_fruit`·`garden_fruit_state` 재정의, 열매 따기 하루 40개; 되돌릴 수 있음). 적용되며 `miniRewardsPerDay` 60·`miniFruitChance` 50 을 스스로 켠다. 미적용이면 아이템 20개 뒤 열매 20개다. **0064·0068·0069·0071·0073 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊺ `supabase/updates/0074_admin_add_fruits.sql`(관리자 "DB 업데이트" 탭에서 0073 다음에 적용 — **관리자에게 그림열매 추가**: RPC `admin_fruit_wallets()`·`admin_add_fruits(p_ticket, p_user)`; 되돌릴 수 있음). 부른 사람과 받는 사람이 모두 관리자일 때만 언제나 100개를 더하고 `admin_audit_log` 에 `fruit_add` 로 남긴다. 그림열매가 꺼져 있으면 더하지 않는다. 미적용이면 회원 탭의 "그림열매 추가" 가 안내문만 보이고 단추가 잠긴다.
- **2026.12.25 추가 SQL**: ㊹ `supabase/updates/0073_admin_fruit_gift.sql`(관리자 "DB 업데이트" 탭에서 0072 다음에 적용 — **관리자는 작가에게 그림열매를 제한 없이 선물**: 하루 한도에 걸리지 않고, 열매가 0개여도 되며, 자기 열매가 줄지 않는다; 되돌릴 수 있음). 서버가 `is_admin` 으로 정하고 화면은 답의 `gift_free` 만 본다. 미적용이면 관리자도 회원과 같다. **0069 를 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊸ `supabase/updates/0072_garden_refill.sql`(관리자 "DB 업데이트" 탭에서 0071 다음에 적용 — **다 자란 식물에 물감 주기**와 **나무 자리가 거의 차면 다음 구역 열기**: `garden_water`·`garden_zones` 재정의, `garden_refill_on`; 되돌릴 수 있음). 적용되며 옵션 `gardenFruitRefill` 을 스스로 켠다. 미적용이면 둘 다 예전 그대로다. **0063 을 다시 실행하면 이 파일을 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊷ `supabase/updates/0071_game_fruits.sql`(관리자 "DB 업데이트" 탭에서 0070 다음에 적용 — **게임 열매**(`mini_fruit`, `mini_sessions.fruit_at`), **게임별 횟수**(표 `mini_days`(권한 회수), 트리거 2개, 손님용 `mini_guest`, 관리자 `admin_mini_stats`; 회원의 지난 기록은 적용할 때 한 번 옮긴다), **가구 되팔기**(`atelier_sell`); 되돌릴 수 있음). 적용되며 옵션 `miniFruitsPerDay` 를 스스로 20 으로 켠다. 미적용이면 하루치 아이템을 다 받은 뒤 예전 안내만 나오고, 관리자 "게임 통계" 는 안내문만 보이며, 되팔기를 누르면 "지금은 바꾸지 못했어요" 가 나온다.
- **2026.12.25 추가 SQL**: ㊶ `supabase/updates/0070_atelier.sql`(관리자 "DB 업데이트" 탭에서 0069 다음에 적용 — **내 아뜰리에**: 가구 87가지의 값 `atelier_items`, 방·가진 가구·폴라로이드 표(권한 회수), RPC `atelier_*` 9개, 실시간 채널 정책 2개 재정의(들어갈 수 있는 방만); 되돌릴 수 있음). 적용되며 옵션 `atelierEnabled` 를 스스로 켠다. 미적용이면 메뉴·문·단추가 모두 없다. **0063 이나 `supabase_hall.sql` 을 다시 실행하면 §8 을 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊵ `supabase/updates/0069_garden_fruits.sql`(관리자 "DB 업데이트" 탭에서 0068 다음에 적용 — **그림열매**: 표 `fruit_wallets`·`fruit_ledger` 등(권한 회수), RPC `garden_fruits()`·`garden_pick`·`garden_fruit_gift`, 브라우저가 부를 수 없는 `fruit_change`(열매 수를 바꾸는 유일한 길), `hall_open_presents` 재정의; 되돌릴 수 있음). 적용되며 옵션 `gardenFruitEnabled` 를 스스로 켠다. 미적용이면 열매가 어디에도 나오지 않는다. **0066·0067 을 다시 실행하면 §5 를 뒤이어 다시 실행한다.**
- **2026.12.25 추가 SQL**: ㊴ `supabase/updates/0068_christmas.sql`(관리자 "DB 업데이트" 탭에서 0067 다음에, **크리스마스 아이템이 배포된 뒤에** 적용 — 아이템 16개와 `hall_item_catalog.season`, 표 `hall_christmas_gifts`(권한 회수), RPC `hall_christmas(p_seen)`, `hall_christmas_on()`, `hall_claim_item`·`hall_welcome` 재정의; 되돌릴 수 있음). 적용되며 옵션 `hallChristmas` 를 스스로 켠다. 미적용이면 트리·선물·보상이 모두 없다. **표를 지웠다 다시 만들면 모두가 선물을 한 번 더 받는다.**
- **2026.12.25 추가 SQL**: ㊳ `supabase/updates/0067_hall_present_from.sql`(관리자 "DB 업데이트" 탭에서 0066 다음에 적용 — **받은 선물 카드에 준 사람 이름**: `hall_open_presents()` 가 `from`(준 사람 id)을 함께 준다; 되돌릴 수 있음). 미적용이면 카드가 예전 문구("전시장에서 만난 분이…")를 보이고, 손 인사와 머리 위 이름표는 그대로 동작한다.
- **2026.12.25 추가 SQL**: ㊲ `supabase/updates/0066_hall_present.sql`(관리자 "DB 업데이트" 탭에서 적용 — **전시장 선물**: 표 `hall_presents`(권한 회수), RPC `hall_gift(p_to, p_key, p_room)`·`hall_open_presents()`, 알림 종류 `present`; 되돌릴 수 있음). 적용되며 옵션 `hallGiftEnabled` 를 스스로 켠다. 미적용이면 선물 단추와 상자가 나오지 않는다. 적용한 뒤 Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포해야 선물 푸시에 제목이 붙는다.
- **2026.12.25 추가 SQL**: ㊱ `supabase/updates/0065_visit_once.sql`(관리자 "DB 업데이트" 탭에서 적용 — **방문을 기기당 하루 한 번만 세기**: `record_visit(p_was_guest)` 가 게스트로 센 기기가 같은 날 로그인하면 게스트 1을 회원 1로 옮긴다; 되돌릴 수 있음). 미적용이면 로그인한 게스트가 예전처럼 양쪽에 1씩 세인다. **적용한 뒤 `supabase_visit_stats.sql` 을 다시 실행하지 말 것** — 인자 없는 옛 함수가 되살아나 방문이 하나도 기록되지 않는다.
- **2026.12.24 추가 SQL**: ㉟ `supabase/updates/0064_mini_games.sql`(관리자 "DB 업데이트" 탭에서 적용 — **미니 게임의 아이템**: 테이블 `mini_sessions`(권한 회수), RPC `mini_start`·`mini_finish`, `hall_item_claims` 제약에 `mini` 추가, `hall_item_catalog.tier` 등급표, `hall_claim_item` 재정의(기존 두 게임 분기는 남기되 가장 쉬운 게임처럼 지급)·`hall_welcome` 재정의(특별 아이템 제외), 옵션 `miniItemsPerDay` 를 20 으로 켬; 되돌릴 수 있음). 미적용이면 게임은 그대로 되고 끝난 뒤 아이템만 나오지 않는다. 기존 두 게임의 테이블·함수(`game_*`·`pixel_*`)와 기록은 지우지 않았다.
- **2026.12.24 추가 SQL**: ㉞ `supabase/updates/0063_garden.sql`(관리자 "DB 업데이트" 탭에서 **0062 다음에** 적용 — **우리의 정원**: 테이블 `garden_plots`·`garden_kinds`·`garden_plants`·`garden_plant_works`·`garden_paint`·`garden_waterings`(모두 권한 회수), RPC `garden_me`·`garden_collect`·`garden_water`·`garden_zone`·`garden_plant`·`garden_card`·`garden_mine`·`garden_wear`, 실시간 채널 정책에 정원 구역 추가; 되돌릴 수 있음). 미적용이거나 옵션 `gardenEnabled` 가 꺼져 있으면(기본) 전시장은 예전 그대로다. 심을 자리는 `js/hall-garden-plan.js` 의 `PLOTS` 와 SQL 의 표가 같아야 한다 — 바꾸면 `node tools/garden-plots.js` 가 뽑은 행을 새 번호 파일에 넣는다.
- **2026.12.24 추가 SQL**: ㉝ `supabase/updates/0062_hall_patches.sql`(관리자 "DB 업데이트" 탭에서 0061 다음에 적용 — **옷에 붙인 그림 조각** `hall_characters.patches`(최대 5)와 작가의 제외 선택 `mosaic_submissions.pattern_opt_out`, `hall_me`·`hall_save_character`(인자 `p_patches` 추가) 재정의; 되돌릴 수 있음). 미적용이면 조각은 그 브라우저에만 기억되고(적용 뒤 첫 접속 때 계정으로 옮겨진다) 작품 편집 창의 제외 선택이 숨겨진다. **`supabase_hall.sql` 을 다시 실행하면 옛 4인자 `hall_save_character` 가 되살아나 옷 저장이 모호함 오류로 실패한다 — 다시 실행하지 말 것.**
- **2026.12.24 추가 SQL**: ㉜ `supabase/updates/0061_profile_english.sql`(관리자 "DB 업데이트" 탭에서 0060 다음에 적용 — **영어 이름·영어 소개** `profiles.name_en`(2~50자)·`bio_en`(1,000자)과 insert·update 컬럼 grant; 되돌릴 수 있음). 미적용이면 프로필 수정 창의 영어 칸이 숨겨지고 영어 페이지가 예전처럼 사용자 이름을 보인다.
- **2026.12.24 추가 SQL**: ㉛ `supabase/updates/0060_hall_welcome.sql`(관리자 "DB 업데이트" 탭에서 적용 — **전시장 가입 선물** — 테이블 `hall_welcome_gifts`(누가 이미 받았는지의 기록, 권한 회수)와 RPC `hall_welcome()`: 로그인한 회원에게 간식 3개와 꾸미기 아이템 1개를 계정마다 한 번 준다. 옵션 `hallWelcomeGift` 를 서버에서도 검사하며 **키가 없으면 꺼진 것**으로 본다(`hall_on()` 과 반대). 실행하면 이 옵션을 스스로 켠다(관리자가 이미 정한 값이 있으면 그대로). ③·㉚ 뒤에 실행; 실행 끝의 표가 snacks 20 · wearables 73 · members_can_ask true · guests_can_ask false · table_is_closed true · switched_on true 여야 한다). 미적용이면 선물을 약속하는 문구가 나오지 않고 요청도 보내지 않으며, 로그인 권유 카드·돌아오기·색 이어받기는 그대로 동작한다. **그만 주려면 관리자 화면에서 끈다 — 테이블을 지웠다 다시 만들면 모두가 한 번 더 받는다.**
- **2026.12.24 추가 SQL**: ㉚ `supabase_hall.sql`(**3D 전시장** — 테이블 `hall_item_catalog`·`hall_characters`·`hall_items_owned`·`hall_item_claims`·`hall_snack_state`·`hall_flowers`(모두 권한 회수, RPC 로만), RPC `hall_me`·`hall_save_character`·`hall_claim_item`·`hall_eat_snack`·`hall_give_snack`·`hall_feed_cat`·`hall_place_flower`·`hall_live_flowers`·`hall_flower_totals`, 알림 종류 `flower`, 비공개 실시간 채널 정책 2개(`realtime.messages`); ⑨·⑲·③·`supabase_user_blocks.sql`·⑯·⑱·⑰·⑳·`supabase_notifications.sql`·⑮ 뒤에 실행. **2026.12.24 운영 DB 적용 확인 — anon 실측: 테이블 6개와 RPC 는 42501(있고 권한 거부), `hall_live_flowers` 200, 비로그인자의 비공개 채널 참가는 거부**; 실시간 정책과 알림 종류는 anon 으로 볼 수 없다 — 실행 끝에 나오는 표가 items 100 · policies 2 · flower_notifications true 여야 한다). 미적용이면 전시장은 열리지만 혼자 보기로만 동작하고(남이 보이지 않음), 게임 뒤 아이템 카드가 나오지 않고, 꽃·간식·고양이 간식을 쓸 수 없으며, 캐릭터는 그 브라우저에만 기억된다. 적용한 뒤 Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포해야 꽃 알림 푸시에 제목이 붙는다. Realtime 설정의 "Allow public access" 는 끄지 않는다 — 알림 종(`js/notifications.js`)이 공개 채널을 쓴다.
- **2026.12.24 SQL**: ㉙ `supabase_stars_drop.sql`(**별자리 기능 제거** — 2026.9.21 의 ㉒ `supabase_stars.sql` 을 되돌린다: 별 지급 트리거 2개와 함수 6개, `user_stars` 테이블, `profiles.stars_hidden`, 옛 사이트 옵션 키 3개를 지운다. **별자리를 뺀 사이트가 배포된 뒤에 실행한다**(그 전 화면은 이 테이블과 컬럼을 읽는다), 다른 파일과는 순서 무관, 멱등, **되돌릴 수 없다** — 보관하려면 실행 전에 `user_stars` 를 CSV 로 내려받는다. **2026.12.24 운영 DB 적용 확인 — anon 실측: `user_stars` 와 별 함수 3개 없음, `profiles.stars_hidden` 없음(42703)**). 미적용이어도 화면은 별자리를 전혀 쓰지 않으며, 게임을 완성할 때마다 쓰이지 않는 별 행이 계속 쌓일 뿐이다. ㉒ 파일은 저장소에서 지웠고 git 기록에 있다.
- **2026.9.21 추가 SQL**: ㉑ `supabase_pixel_progress_drop.sql`(숫자 색칠 "이어하기" 카드의 ✕ — `drop_pixel_progress(p_artwork_id, p_level)` RPC: 호출자 본인의 **미완성** 행만 삭제, 완성 행은 건드리지 않음(완성 수·작가 알림·프로필 스트립의 근거이므로); ⑳ 뒤에 실행. **2026.9.21 운영 DB 적용 확인 — 사용자 확인 + anon 실측: `drop_pixel_progress(1, 1)` 이 42501(정상 거부).**) 미적용이면 ✕ 가 이 기기의 진행만 지우고 서버 행은 남아 다음 접속 때 카드가 되돌아온다(토스트 "서버 기록은 지우지 못했어요"). 비로그인 플레이어는 기기 저장뿐이라 SQL 과 무관하게 동작한다.
- **2026.9.20 추가 SQL**: ⑳ `supabase_pixel_levels.sql`(숫자 색칠 **난이도 3단계**: `pixel_boards`·`pixel_progress` 에 `level` 컬럼과 복합 기본키 `(artwork_id, level)`·`(user_id, artwork_id, level)`, `set_pixel_board`·`save_pixel_progress` 를 level 인자 버전으로 교체(옛 시그니처 drop), `pixel_completion_counts` 는 플레이어 단위 집계, 프로필 스트립용 `pixel_user_levels`; **⑰·⑲ 뒤에 실행**. **2026.9.20 운영 DB 적용 확인 — 사용자 확인 + anon 실측: `pixel_boards.level`, `pixel_user_levels` 200, 새 `save_pixel_progress(p_artwork_id, p_level, p_filled)` 42501(정상 거부). 판 59개가 1·2·3단계(19/20/20)로 다시 만들어져 있음.**) 미적용이면 색칠 게임이 기기 저장 모드로만 돈다(판·진행이 서버에 저장되지 않음, 화면은 동작).
- **2026.9.20 추가 SQL**: ⑲ `supabase_portfolios.sql`(**Part A** 작품 공개/비공개, **Part B** 포트폴리오 — `mosaic_collections.cover_submission_id`·`preview_image_url`·`layout`, `mosaic_collection_items.position` 과 정렬 정책·grant, **항목 insert 정책을 "본인 작품만" 으로 교체**, `end_date` 비움; Part A: `mosaic_submissions.is_public`(기본 true)과 그 컬럼 grant, 조각이 원작의 공개 여부를 물려받는 트리거, 비공개 전환 시 칸을 돌려주고 공개 전환 시 재시도 표시를 지우는 트리거, **`mosaic_submissions` select 정책 교체**(공개 · 본인 · 관리자 · 공개/링크 공개 포트폴리오에 담긴 작품), `pixel_boards` select 정책(작품이 보일 때만), `match_pool_artworks` 재정의(비공개 조각 제외), `mosaic_stats` 뷰(공개 작품 수), `pixel_user_completions`·`game_medal_artworks`·`game_recent_runs` 재정의(비공개 작품 제외); **⑯·⑰·⑱ 뒤에 실행. ⑯·⑰·⑱ 중 하나라도 다시 실행하면 ⑲ 를 뒤이어 다시 실행한다.** **2026.9.20 운영 DB 적용 확인(정책 순환 수정판 재실행 포함) — 사용자 확인 + anon 실측: `is_public`·Part B 컬럼 존재, `artwork_in_public_portfolio` 호출 가능, `artwork_is_own`·`reorder_portfolio_items` 42501(정상 거부).**) 미적용이면 업로드의 "비공개" 선택이 "아직 준비되지 않았습니다" 로 거부되고(공개로 몰래 올리지 않는다), 라이트박스 편집 창의 비공개 행이 숨겨지며, 나머지 화면은 예전 그대로 동작한다.
- **2026.9.20 추가 SQL**: ⑱ `supabase_game_medal_rules.sql`(조각 찾기 메달 규칙: `profiles.ranking_excluded`·`game_best_records.voided_at/voided_by/void_note` 컬럼, `game_medal_min_players()`, **순위 RPC 7개 재정의**(`game_artwork_stats`·`game_medal_counts`·`game_top_players`·`game_medal_artworks`·`game_artwork_medals`·`game_my_standing`·`finish_game`), 최근 게임 목록 `game_recent_runs`, 관리자 `admin_set_ranking_excluded`·`admin_void_game_record`·`admin_game_records`; **⑯ 전체·⑪·③ 뒤에 실행. ⑯ `supabase_game.sql` 을 다시 실행하면 함수 본문이 옛 것으로 돌아가므로 그 뒤에 ⑱ 을 반드시 다시 실행한다.** **2026.9.20 운영 DB 적용 확인 — 사용자 확인 + anon 실측: `profiles.ranking_excluded`, `game_recent_runs(p_project_id, …)` 200.**) 미적용이면 화면은 그대로 동작하고(`medals` 플래그가 없으면 예전처럼 1~3위에 메달, 최근 게임 목록·관리자 "게임 기록"·"순위 제외" 는 안내문만) 규칙만 적용되지 않는다.
- **2026.9.20 추가 SQL**: ⑰ `supabase_pixel_game.sql`(숫자 색칠 게임: `mosaic_submissions.coloring_opt_out` 컬럼과 그 update grant, `pixel_boards`·`pixel_progress` 테이블, `set_pixel_board`·`save_pixel_progress`·`pixel_completion_counts`·`pixel_user_completions` RPC, **`notifications` 타입 제약 재정의**(`pixel_complete` 추가)와 완성 알림 중복 방지 인덱스; ⑨·③·⑫ 뒤, 그리고 **⑯·⑮ 뒤에 실행 — 세 파일이 같은 제약을 다시 만들며 이 파일의 목록이 상위 집합이다. ⑯이나 ⑮를 다시 실행했다면 ⑰을 뒤이어 다시 실행한다**(안 하면 완성 알림 insert 가 제약 위반으로 실패한다). **2026.9.20 운영 DB 적용 확인 — 사용자 확인 + anon 실측: `mosaic_submissions.coloring_opt_out`, `pixel_boards`.**) 미적용이면 `/{lang}/coloring` 은 **그대로 동작한다**: 판을 열 때 브라우저가 썸네일에서 즉시 변환하고 진행은 그 기기에만 남으며(목록 카드에 "열 때 변환"), 완성 수·작가 알림·프로필 "색칠한 작품"·관리자 "픽셀 판" 은 비활성이다. 적용 뒤 관리자 "작품 처리 → 픽셀 판 → 판 생성" 으로 기존 작품의 판을 한 번 만들고, Edge Function `push` 를 `--no-verify-jwt` 로 다시 배포해야 완성 푸시에 "색칠 완성 · 작품이름" 제목이 붙는다(재배포 전에는 제목 "Weavo"·빈 본문으로 나간다). **재배포 2026.9.21 완료 — 사용자 확인; 인증 없는 GET 에 게이트웨이의 401 이 아니라 함수의 405("method not allowed")가 오는 것으로 verify-jwt 꺼짐을 실측했다(부작용 없는 확인 방법 — GET 은 `claim_push` 에 닿지 않는다).**
- **2026.9.13 추가 SQL**: ⑮ `supabase_admin_broadcast.sql`(관리자 전체 공지: `notifications.title` 컬럼과 `announcement` 타입, `admin_broadcast_notification(title, body)` RPC, **`claim_push` 재정의**; ⑭ 와 ⑪ 뒤에 실행, **2026.12.24 운영 DB 적용 확인 — anon 실측: `notifications.title` 조회 200, `admin_broadcast_notification` 은 42501**). 미적용이면 관리자 "공지" 탭이 안내문만 보이고 입력·발송 버튼이 잠긴다(화면이 `notifications.title` 컬럼을 찔러 보고 판단한다 — RPC 를 불러서 확인할 수는 없다. 부르는 순간 발송되기 때문이다). **발송은 기존 경로를 그대로 탄다** — 회원 한 명당 `notifications` 행 하나를 넣고, `supabase_push.sql` 의 AFTER INSERT 트리거가 좋아요·댓글과 똑같이 내보낸다. 그래서 공지 기능이 개별 알림 발송을 망가뜨릴 수 없다. **주의: `claim_push` 가 이제 세 파일(⑫·⑭·⑮)에 있다. ⑮ 가 최신이므로 앞의 둘을 다시 실행했다면 ⑮ 를 뒤이어 다시 실행한다** — 안 하면 공지 푸시 제목이 빈 채로 나간다.
- **2026.9.12 추가 SQL**: ⑭ `supabase_push_tokens.sql`(앱 푸시: `push_tokens` 테이블, `save_push_token`·`drop_push_token` RPC, **`claim_push` 재정의**; ⑫ 뒤에 실행, 2026.9.13 운영 DB 적용 확인 — anon 으로 `push_tokens` 존재와 권한 거부(42501)를 실측). 미적용이면 앱이 토큰을 저장하지 못해 앱 알림만 오지 않고 브라우저 푸시는 그대로 동작한다. **재정의된 `claim_push` 가 중요한 이유**: 옛 버전은 브라우저 구독이 0건이면 `pushed_at` 을 이미 찍은 뒤 null 을 돌려줬다 — 앱만 쓰는 사용자에게는 알림이 영영 가지 않고 그 행은 재시도도 안 된다. 새 버전은 구독과 토큰이 **둘 다** 0건일 때만 null 을 돌려주고, 앱 배지용 미읽음 수도 함께 준다. `supabase_push.sql` 은 손대지 않았으므로 두 파일을 순서대로 실행하면 된다.
- **2026.9.12 추가 SQL**: ⑬ `supabase_mosaic_sponsor_drop.sql`(⑧ 을 되돌려 `mosaic_projects` 에서 `sponsor_name`·`sponsor_logo_url`·`sponsor_tagline`·`pledge_amount` 네 컬럼을 제거; 언제든 실행 가능, 2026.9.13 운영 DB 적용 확인 — anon 으로 `sponsor_name` 이 없음(42703)을 실측). **되돌릴 수 없다 — 컬럼을 지우면 그 데이터도 사라진다.** 실행 전 운영 확인 결과 캠페인은 하나("Side by Side")뿐이고 약정 값은 `pledge_amount = 200000` 하나뿐이었다(기업명·로고·문구는 한 번도 설정된 적 없음 → 고아가 되는 Storage 파일 없음). 미적용이면 컬럼만 남고 코드는 이미 쓰지 않으므로 화면 동작에는 영향이 없다.
- **2026.9.11 추가 SQL**: ⑫ `supabase_push.sql`(웹 푸시: `push_subscriptions` 테이블, `notifications.pushed_at`, `claim_push`·`drop_push_subscription` RPC(서비스 롤 전용), `pg_net` 으로 Edge Function 을 부르는 AFTER INSERT 트리거; `supabase_notifications.sql`·`supabase_site_settings.sql` 뒤에 실행, 2026.9.11 운영 DB 적용 확인 — anon 으로 테이블·RPC 존재와 권한 거부를 실측). 미적용이면 알림 패널의 "알림 받기" 가 구독을 저장하지 못하고 푸시가 발송되지 않는다(화면은 그대로 동작). SQL 만으로는 부족하고 ⓐ `node tools/generate-vapid-keys.js` 로 만든 공개 키와 Edge Function 주소를 관리자 "사이트 옵션 → 푸시 알림" 에 넣고 ⓑ 비밀 키를 Supabase 비밀값으로 등록한 뒤 ⓒ `supabase functions deploy push --no-verify-jwt` 까지 해야 동작한다. **ⓐ~ⓒ 모두 2026.9.13 완료 — 실기기에서 브라우저·앱 알림 수신 확인(사용자 확인).** Verify JWT 를 켜면 pg_net 이 인증 헤더 없이 호출하므로 게이트웨이가 401 을 돌려주고 발송이 조용히 전부 막힌다 — 함수를 다시 배포할 때 `--no-verify-jwt` 를 빠뜨리지 않는다.
- **2026.9.11 추가 SQL**: ⑪ `supabase_admin_moderation.sql`(관리자 모더레이션 — 댓글 삭제 정책에 관리자 추가, `admin_audit_log` 테이블과 `admin_log_action` RPC, `profiles.upload_blocked` 컬럼과 `admin_set_upload_blocked` RPC, 업로드 속도 제한을 사이트 옵션에서 읽도록 재정의, 관리자용 Storage list/delete 정책; ⑨ 와 ③ 뒤에 실행, 2026.9.11 운영 DB 적용 확인 — `profiles.upload_blocked`·`admin_audit_log`·RPC 존재를 실측). 미적용이면 관리자 페이지에서 ⓐ 댓글 삭제가 조용히 거부되고(RLS 가 정책 없이 0행 삭제) ⓑ "기록" 탭이 안내문만 보이며 ⓒ 업로드 차단이 비활성이고 ⓓ 작품을 지워도 Storage 원본 파일이 남는다. 작품 행 삭제 자체는 기존 정책으로 동작한다. **주의: `enforce_mosaic_submission_rate_limit()` 이 세 파일(`supabase_mosaic_submissions_rate_limit.sql`·`supabase_mosaic_pieces.sql`·⑪)에 모두 있다** — ⑪ 이 최신이므로 앞의 둘을 다시 실행했다면 ⑪ 을 뒤이어 다시 실행한다.

---

## 7. 코드 규칙

- **코드 주석은 영어로 쓴다.** 기존 코드 전체가 영어 주석이므로 주변 코드와 통일한다. (공통 규칙의 "주석 한국어" 보다 이 항목이 우선. 채팅 응답·커밋 메시지·문서는 공통 규칙대로 한국어)
- 로그·에러 메시지 문자열은 영어.
- 전역 함수·`const` 를 파일 간에 공유하는 구조다 (모듈 시스템 없음). 로드 순서가 곧 의존 순서이므로 각 파일 머리 주석의 "Needs … loaded first" 를 지키고, 새 파일도 같은 형식의 머리 주석을 단다.
- 사용자 입력으로 만든 링크는 `safeHref()`, HTML 삽입은 `escapeHtml()` 을 거친다.
- **`hidden` 속성으로 숨기는 요소에 클래스로 `display` 를 주면 `hidden` 이 무시된다** (2026.9.20 실제 발생 — 포트폴리오 소유자 도구·레이아웃 스위치가 로그인하지 않은 방문자에게도 보였다; 서버 RLS 가 실제 수정·삭제는 막았지만 화면 접근 제한이 뚫린 셈). 브라우저 기본 `[hidden]{display:none}` 은 어떤 작성자 규칙보다 약하다. 그래서 `css/base.css` 에 전역 `[hidden]{display:none !important}` 을 두었다 — **지우지 말 것.** 소유자·관리자 전용 UI 는 JS 의 `hidden`/`style.display` 로 가리되, 보이면 안 되는 동작은 반드시 DB 정책·RPC 가 다시 막아야 한다(이번에도 그 덕에 데이터는 안전했다).
- Supabase Storage URL 은 `cdnUrl()` 로 감싸 `/img/` 프록시를 타게 한다. **예외 — 라이트박스의 선명한 이미지(보기용·원본)는 Supabase 주소를 그대로 쓴다** (2026.10.3 실측): 이 요금제에서 한국 접속은 Cloudflare **LAX(로스앤젤레스)** 데이터센터가 받아(`cf-ray …-LAX`), `/img/` 를 거친 0.5MB 이미지가 태평양을 두 번 건너 1~12초 이상 걸렸다(아이폰 앱 10초+ 신고). Supabase Storage 는 자체 CDN 이 **ICN** 에서 0.1초 안팎에 준다. 흐린 미리보기 썸네일은 목록이 이미 받은 프록시 주소 그대로 둔다(브라우저 캐시). **캔버스로 픽셀을 읽는 곳(색칠 판·공유 카드·관리자 생성 도구)은 같은 출처가 필요하므로 계속 `cdnUrl()`** 을 쓴다. 전송량: 열람당 약 0.45MB 가 Supabase Cached Egress 로 잡힌다(하루 1,000회면 월 약 13.5GB, 한도의 약 5%).
- **캠페인 칸의 색은 `loadProjectCells(project)`(common.js)로 읽는다.** 프로젝트에 `grid_image_url`(정적 PNG, `/img/` 캐시)이 있으면 그 이미지에서, 없거나 못 읽으면 `mosaic_pixels` 조회로 자동 폴백한다. 격자·미리보기·필요한 색상이 모두 이 경로를 쓰므로 `mosaic_pixels` 를 직접 전체 조회하지 않는다 (2026.9.10, `supabase_mosaic_grid_image.sql`). 이미지가 없는 옛 캠페인은 관리자 페이지의 "격자 이미지 생성" 버튼으로 한 번 만든다(업로드한 PNG 를 다시 읽어 칸과 일치하는지 검증한 뒤 `grid_image_url` 기록).
- **매칭은 서버 RPC(`match_pool_artworks`·`release_poor_matches`)가 한다.** `matching.js` 는 RPC 를 먼저 부르고, 함수가 없을 때(PGRST202)만 옛 클라이언트 계산으로 폴백한다. 매칭 규칙(Lab 거리·가중치 0.2)을 바꾸면 **SQL 과 color-engine.js 를 함께** 고친다. 색 일치 한계는 사이트 옵션 `pieceMatchDistance`(기본 20)를 서버가 읽는다(클라이언트 폴백·reshape 는 옛 상수 30).
- **작품은 N×N 조각으로 잘려 조각이 칸에 들어간다** (2026.9.10, `supabase_mosaic_pieces.sql`). 조각은 `mosaic_submissions` 의 행(`parent_id` → 원작, `piece_row/col/n`, 원작의 작가·이미지 복사, 자기 평균색·`micro_thumb`)이며 원작 행은 다시는 배치되지 않는다(`piece_n` 이 "잘림" 표시). 업로드 때 브라우저가 `makeArtworkPieces()`(common.js)로 자르고 `set_submission_pieces` RPC 가 행을 만든다(관리자는 남의 작품도 가능 — "작품 조각" 도구). **작품 목록 조회는 반드시 `parent_id is null` 로 조각을 뺀다**(홈 최근 작품·탐색·프로필·컬렉션 피커·관리자·사이트맵이 그렇게 하고, 컬럼이 없으면 필터 없이 재시도). **목록뿐 아니라 "작품 수" 를 세는 모든 집계(SQL 뷰·RPC·`count: 'exact'`)에도 같은 필터가 필요하다** — 업로드 한 번이 행 50개를 만들기 때문에 빠뜨리면 수치가 약 50배가 된다. 2026.9.11 에 `admin_visit_stats` 의 "오늘 신규 작품" 이 그래서 2를 100으로 표시했다(`mosaic_stats`·`admin_usage_stats` 는 `supabase_mosaic_pieces.sql` 이 이미 고쳐 둔 상태였다). 새 집계를 만들 때 이 줄을 먼저 확인한다. 캠페인 칸의 조각은 원작을 함께 읽어(`fetchPieceParents`, project.js) 클릭·링크·목록이 원작으로 가고, 라이트박스는 조각 위치를 작게 표시하고, 조각 사용률("조각 12/49 사용")은 라이트박스와 독립 작품 페이지 양쪽에 같은 함수(`renderLightboxPieceUsage`)로 나온다. 작품당 캠페인 하나에 고정(`home_project_id`, 조각을 처음 만들 때의 최신 활성 캠페인; 캠페인 삭제 시 `delete_mosaic_project` 가 최신 캠페인으로 재할당). 조각 이미지 파일은 없다 — 확대 시 원작 썸네일을 `background-size/position` 으로 잘라 보인다. 기여 금액·"내 조각" 은 칸 수를 세므로 자동으로 조각 단위다.
- **영어 페이지는 영어 이름·영어 소개를 보인다** (2026.12.24 사용자 지시, `supabase/updates/0061_profile_english.sql`). 이름은 `name_en` → `username`, 소개는 `bio_en` → `bio` 순으로 각각 따로 고른다. 한국어 페이지는 언제나 `username`·`bio` 다. **주소·검색 키·삭제 확인 문구·저장되는 `author_name`·푸시 알림은 두 언어 모두 `username` 그대로다.**
  - 화면에 회원 이름을 보일 때는 `row.author_name` 이나 `p.username` 을 바로 쓰지 말고 `js/common.js` 의 "English names and bios" 함수를 쓴다: 프로필 행이면 `selectProfiles()` 로 읽어 `shownName`·`shownBio`, 작품·댓글처럼 이름이 복사된 행이면 `loadEnglishNames()` 를 기다린 뒤 `authorName(row)`, 회원 id 만 있으면 `nameOf`, 사용자 이름만 주는 RPC 면 `nameOfUsername`. 서버 메타는 `functions/_lib/supabase.js` 의 `pgFetchEnglishProfile`·`englishName`·`englishBio` 가 같은 규칙이므로 함께 고친다.
  - **입력칸은 `auth.js` 가 한국어 페이지에서만 만든다.** `me.englishFields` 가 false(컬럼을 읽지 못함)이면 칸을 숨기고 저장 요청에도 넣지 않는다 — 빈 값으로 덮어쓰지 않기 위해서다. 영어 페이지의 저장도 두 값을 보내지 않는다.
  - **전시장에서 영어 이름·소개는 보이기만 한다** — 방 순서·배치·고양이는 작품 목록과 id 로만 정한다. 이름으로 정렬하면 두 언어의 방문자가 서로 다른 방을 본다. 긴 글 시험은 `?mock&words`.
  - **영어 이름은 겹칠 수 있다**(고유하지 않음) — 그래서 프로필·팔로우 목록·알림은 영어 이름 곁에 사용자 이름을 작게 함께 보인다. 공유 카드 그림은 두 언어가 함께 쓰므로 `username` 이다.
  - 요청: 영어 페이지에서만 이름 목록 하나를 5분에 한 번(회원 48명 전원이 써도 약 5KB). 컬럼이 없으면 한 번 물어본 뒤 5분 동안 다시 묻지 않는다.
- **`profiles.avatar_url` 은 행이 새로 생길 때만 OAuth 사진으로 채운다** (2026.9.12). `upsertBaseProfile()` 이 로그인마다 `me.avatar` 를 써 넣던 탓에, 사용자가 프로필 사진을 지우면 다음 접속에 구글 사진이 그대로 되살아났다(행은 null 인데 `loadMyProfile()` 이 "저장된 값이 있을 때만" 쓰도록 돼 있어 `me.avatar` 가 OAuth 사진으로 남고, 그것이 다시 저장됐다). 이제 기존 행에는 `id` 만 upsert 하고, `loadMyProfile()` 은 **행이 있으면 빈 값이라도 그 값을 쓴다.**
- **캠페인의 기준 이미지 원본(`reference_image_url`)은 화면에 직접 보여주지 않는다** (2026.9.10 확정). 캠페인이 완성될 때까지 숨겨야 하는 그림이므로, 캠페인을 보여주는 곳(홈 히어로·캠페인 목록·프로필의 참여 캠페인)은 모두 `paintProjectPreview()`(project-preview.js: 빈 칸은 회색, 채워진 칸은 초소형 썸네일)로 그린다. 빈 칸 회색은 `openCellPainter(cells, settings)`(common.js)가 `previewContrast`(기본 40)·`previewBrightness`(기본 70)·`previewTint`(기본 `#DCE4ED`) 옵션으로 대비를 낮추고 평균 밝기를 맞춘 뒤 틴트 색조를 입혀 만든다 — 캠페인 격자와 공유 카드도 같은 함수를 쓴다 (2026.9.10). 새로 캠페인을 노출하는 화면을 만들 때도 같은 렌더러를 쓴다.
$1 (`common.js` `makeArtworkDerivatives`): 긴 변 480px JPEG 는 `thumb/<작가id>/` 에 올려 `thumb_url` 에, 원본이 이미 480px 이하면 원본 URL 을 그대로 `thumb_url` 에 넣는다(별도 파일 없음). 16×16 JPEG data URI 는 `micro_thumb` 컬럼에 넣어 캠페인 캔버스가 배율과 무관하게 작은 그림으로 그린다. 둘 중 하나라도 빠진 작품은 관리자 페이지 "작품 썸네일" 에서 세고 재생성한다. 화면은 항상 `thumb_url || image_url` 순으로 쓴다.
$1(common.js)로 받는다.** Supabase 는 응답을 기본 1,000행에서 조용히 잘라낸다 — 캠페인 칸(`mosaic_pixels`, 최대 10,000)이 대표적. 2026.9.9 에 58×86 캠페인이 상단 1,000칸만 그려지고 개수·매칭이 어긋난 원인이었다. 페이지 수를 알면 `expected`(예: `width*height`)를, 모르면 `select(cols, { count: 'exact' })` 를 넘겨 병렬로 받는다.
- **홈 히어로는 금액을 전혀 표시하지 않는다 — 모든 수치는 조각 단위다** (2026.9.12 사용자 지시). 예전에는 약정 기업 로고·기업명·홍보 문구와 "₩458,300 / ₩2,000,000", "내가 기여한 금액" 을 히어로에 띄웠다. 앱스토어 심사에서 "사용자가 앱에서 구매를 할 수 있느냐" 는 질문을 받은 것도 이 표시 때문으로 보여, 히어로에서 모두 걷어냈다. 지금 히어로에는 ⓐ 하트 아이콘 + 채워진 조각 수·비율(`.hero-progress`, 예전 기부 카드에 있던 하트를 이 카드로 옮겼다) ⓑ 로그인한 사용자의 참여 조각 수와 전체 대비 비율(`.hero-mine`, `renderHeroMine`) 만 있다. 비율은 `mine / total`(조각 기준)이며 0.1% 미만은 소수 둘째 자리까지 보여 한 조각이 "0.0%" 로 반올림되지 않게 한다.
  - **휴대폰·태블릿(≤1100px)의 순서는 전시장 → 미니 게임 → "서로 다른 우리가…" 설명 → 모자이크 카드**다(2026.12.25 사용자 지시 — 설명은 모자이크에 대한 글이라 바로 그 위에 둔다). 넓은 화면은 설명이 왼쪽, 전시장·게임이 오른쪽(`css/home.css` 의 grid 영역).
  - 히어로 아래에는 **그 캠페인에 조각이 들어간 작품의 썸네일 가로 목록**(`.hero-strip`, `renderHeroStrip`)이 붙는다 — 칸에 들어 있는 것은 조각이므로 `parent_id` 로 원작을 모아 캠페인당 한 번만 조회하고 캐시한다(`fetchPreviewFilled` 가 `id`·`parent_id` 를 함께 받아 온다). 작품이 많으면 목록만 가로로 스크롤되고 페이지에는 가로 스크롤이 생기지 않는다.
  - "내가 참여한 작품" 은 **작품 수와 조각 수를 함께** 보여준다(예: "6작품 131조각"). 조각 49개가 한 작품이므로 `parent_id` 로 묶어 세며, 비율은 조각 기준이다.
  - **2026.9.12 에 뿌리까지 걷어냈다** (사용자 지시): DB 의 약정 컬럼 네 개를 `supabase_mosaic_sponsor_drop.sql` 로 제거했고, 캠페인 생성 폼(`np-sponsor`·`np-logo-picker`·`np-tagline`·`np-pledge`)과 관리자 캠페인 수정 폼(`aec-*`)의 해당 입력, `pledgeAmountOf()`·`parsePledgeInput()`(common.js), 관련 i18n 키와 `.logo-picker` CSS 까지 함께 지웠다. **이 저장소의 어떤 화면·폼·컬럼도 금액을 다루지 않는다.** 금액을 다시 들여오는 변경은 앱스토어 심사(가이드라인 2.1·3.2.1) 영향을 먼저 확인하고 사용자에게 묻는다.
- **모든 페이지의 좌우 폭은 하나의 공용 프레임으로 맞춘다 — 상단 바의 Weavo 로고와 세로줄이 맞아야 한다** (2026.9.11 확정, 사용자 지시). 페이지마다 `max-width` 를 따로 정하던 탓에 페이지를 옮길 때마다 본문 시작 위치가 좌우로 튀었다. 이제 `css/base.css` 의 `:root` 에 있는 변수 **세 개만** 쓴다.
  - `--frame`(내용 폭, 1400px) · `--gutter`(좌우 여백, 32px / 640px 이하 16px) · `--frame-max`(= `--frame` + `--gutter` × 2).
  - **새 페이지·섹션에 자체 `max-width` 를 넣지 않는다.** 아래 세 방식 중 하나를 쓰며, 셋 다 왼쪽 끝이 로고와 같은 x 에 온다.
    1. **화면 끝까지 배경이 닿는 막대·카드** (`.topnav`·`.backnav`·`.weavo-grid-wrap`·`.project-list-view`·`.artwork-stage`·`.profile-section`): 좌우 `padding` 또는 `margin` 을 `max(var(--gutter), calc((100% - var(--frame)) / 2))` 로 준다.
    2. **보통 컨테이너** (`.artworks-page`·`.artists-page`·`.exhibitions-page`·`.network-page`·`.legal-page`·`.project-head`·`.profile-head`·`.projects-grid`·`.artworks-grid`·`.carousel-header`·`.carousel-track-wrap`·`.recent-activity`·`.artwork-breadcrumb`·`#collectionItemsGrid`): `max-width:var(--frame-max); margin:0 auto; padding-inline:var(--gutter)`.
    3. **이미 여백이 있는 부모 안의 요소** (`.hero-inner`·`.stats-bar-inner`): `max-width:var(--frame)` 만.
  - **글만 있는 페이지는 유일한 예외다** (소개·개인정보처리방침·면책조항·계정 삭제·404). 760px 읽기 폭을 1400px 프레임 왼쪽에 붙이면 넓은 모니터에서 오른쪽이 휑해 보이므로 **가운데 정렬**한다: `max-width:calc(760px + var(--gutter) * 2); margin:0 auto`. 좌우 여백은 그대로 `--gutter` 를 쓰고, 모바일에서는 화면이 좁아 자동으로 로고 선과 맞는다. (2026.9.11 사용자 피드백)
  - **관리자 페이지는 글 페이지가 아니라 도구라서 프레임 전체를 쓴다** (2026.9.11). `.admin-page{max-width:var(--frame-max)}` 에 왼쪽 탭 레일 190px + 내용 열(`.admin-layout` 그리드) 구조이며, 로고와 맞는 것은 `h1` 과 탭 레일의 왼쪽 끝이다. 본문 글줄은 `.admin-help{max-width:78ch}` 로 따로 잡는다.
  - 모바일은 `--gutter` 가 16px 로 바뀌어 자동 처리되므로 미디어 쿼리에 16px 을 새로 적지 않는다. 캠페인·네트워크의 휴대폰 전체 화면 모드(`body[data-mobile-fs]`)만 여백 0 인 의도된 예외다.
  - **확인 방법**: 화면 폭 2560 / 1280 / 768 / 375 에서 `.logo` 의 left 와 그 페이지 본문 첫 요소의 left 가 같아야 한다(카드류는 카드 바깥 테두리 기준). 가로 스크롤이 생기지 않아야 한다.
- **앱·브라우저가 닫혀 있을 때의 알림은 웹 푸시로 보낸다** (2026.9.11, `supabase_push.sql`). 기존 알림 피드(`notifications` 테이블 + 종 아이콘)는 Supabase Realtime 이라 **페이지가 열려 있을 때만** 닿는다 — 그래서 앱을 내리면 아무것도 오지 않았다. 경로는 한 줄이다: `notifications` INSERT → `pg_net` 이 Edge Function 주소로 `{id}` POST → `supabase/functions/push/index.ts` 가 `claim_push(id)` 로 행을 선점하고 기기별로 암호화 발송 → 루트 `sw.js` 가 표시. **엔드포인트에 비밀값을 두지 않는 이유**는 `claim_push` 가 읽는 문장 안에서 `pushed_at` 을 찍어 같은 알림이 두 번 나가지 않고, 행에 적힌 수신자 외에는 누구에게도 갈 수 없기 때문이다(그래서 `--no-verify-jwt`). VAPID 공개 키·함수 주소는 공개값이라 `site_settings` 에 두고(16절), **비밀 키는 Supabase 비밀값에만 둔다**(3절). 메시지 언어는 `push_subscriptions.lang`·`push_tokens.lang`(등록한 기기의 언어)로 정한다 — 계정별 언어 설정이 없다.
  - **앱(Flutter WebView)은 Web Push API 가 없어 FCM 으로 받는다** (2026.9.12, `supabase_push_tokens.sql`). 트리거·디스패치·Edge Function 은 **그대로 하나**를 쓰고, `claim_push` 가 브라우저 구독과 앱 토큰을 함께 돌려주면 함수가 양쪽으로 보낸다. 토큰은 `js/push.js` 가 `window.WeavoAppBridge.call('GET_PUSH_TOKEN')` 으로 받아 `save_push_token` 에 넣고, 앱이 토큰을 갱신하면 보내는 `weavoapp` 이벤트에서도 다시 넣는다. 로그아웃 직전(`auth.js` `signOut`)에 그 기기 행을 지운다 — 공용 휴대폰에서 이전 계정 알림이 계속 가는 것을 막는다. 문구는 웹과 같은 `TEXT` 표를 쓰고, 앱이 읽는 값은 `notification.title/body` 와 `data.url`(반드시 `https://weavo.art` 로 시작)·`data.badge`(미읽음 수, 문자열) **셋뿐이다 — 형식은 앱 코드 기준이니 바꾸지 않는다.** FCM 자격 증명은 `FCM_SERVICE_ACCOUNT` 시크릿 하나이고, 없으면 앱 발송만 건너뛴다.
  - **새 작품 알림** (2026.12.26 사용자 지시) — 관리자가 아닌 회원의 원작이 공개되면 DB 트리거 `announce_new_artwork` 가 모든 관리자에게 알림을 남긴다. 작품마다 한 번이고(`artworks_announced`), 비공개 작품은 처음 공개할 때 알린다. 조각 행은 트리거의 `when` 에서 걸러진다. **트리거 안의 예외 처리를 빼지 않는다** — 알림 때문에 업로드가 실패하면 안 된다.
  - **새 회원 알림** (2026.12.26 사용자 지시) — 가입 창에서 사용자 이름과 국가가 모두 채워지는 순간 DB 트리거 `announce_new_member` 가 모든 관리자에게 한 번 알린다(`members_announced`; 작가인지 일반 회원인지는 `preview`). 로그인만 하고 나간 사람은 알리지 않는다. 여기도 트리거 안의 예외 처리를 빼지 않는다 — 알림 때문에 가입이 실패하면 안 된다.
  - **푸시 제목은 문장이 아니라 짧은 이름표다** (2026.9.12). iOS 는 제목을 한 줄로 자르는데, 예전에는 네 종류가 모두 "{이름}님이 회원님의…" 로 시작해 **무슨 알림인지 말해 주는 부분이 잘려 나가** 잠금 화면에서 좋아요와 댓글이 똑같아 보였다. 이제 제목은 `좋아요 · 작품이름` 처럼 **이름표 + 작품 이름**이고(팔로우는 이름표만), 누가 무엇을 했는지는 줄이 넘어가도 되는 본문이 맡는다(댓글·답글은 `이름: 내용`). 작품 이름은 `claim_push` 가 함께 돌려준다. 문구를 바꿀 때 이름표를 다시 문장으로 만들지 않는다 — 앞이 잘리면 종류를 알 수 없게 된다. 브라우저 알림도 같은 표를 쓴다.
  - **앱 아이콘 배지는 두 곳에 함께 보낸다** (2026.9.12). `data.badge`(문자열)는 앱 코드가 직접 읽는 값이라 **앱이 살아 있을 때만** 동작하고, 완전히 종료된 상태에서는 읽을 주체가 없어 배지가 붙지 않았다. 시스템이 앱을 깨우지 않고 배지를 다는 것은 `apns.payload.aps.badge` 와 `android.notification.notification_count`(둘 다 **숫자**)뿐이다. 둘 다 보내야 켜져 있을 때와 꺼져 있을 때가 모두 덮인다. 미읽음이 0 이어도 그대로 보낸다 — iOS 는 0 을 받아야 배지를 지운다.
  - **FCM 응답이 `INVALID_ARGUMENT` 라고 토큰을 지우지 않는다** — 메시지 본문이 잘못돼도 같은 코드가 오기 때문에, 한 번의 형식 실수로 토큰 테이블 전체가 지워질 수 있다. 폐기는 404 / `UNREGISTERED` 에서만 한다.
- **모바일 확대는 더블탭만 끄고 핀치는 살려 둔다** (2026.9.12). `body{touch-action:manipulation}` — 실수로 커지는 건 대부분 더블탭이고, 덤으로 탭 반응이 300ms 빨라진다. **`user-scalable=no`·`maximum-scale=1` 은 쓰지 않는다** — iOS Safari 가 무시하는 데다 WCAG 1.4.4(텍스트 200% 확대)에 어긋나고, 장애인 아티스트가 쓰는 서비스라 특히 맞지 않는다. 뷰포트는 `viewport-fit=cover` 로 배경이 노치까지 닿게 하고, 내용은 `env(safe-area-inset-*)` 로 비켜 둔다(`.app` 좌우, `.topnav` 위, `#legal-footer` 아래, 전체 화면 모드의 떠 있는 조작부). iOS 홈 화면 추가용 `apple-mobile-web-app-capable` 도 모든 페이지에 있다.
- **`overscroll-behavior:contain` 은 "항상 자기 스크롤이 있는" 요소에만 건다** (2026.9.12, 회귀 겪고 확정). `.main-scroll` 은 `overflow-y:auto` 라 스크롤 컨테이너로 취급되지만 대부분의 페이지에서는 내용이 다 들어가 **스크롤할 것이 없고, 휠·터치는 문서로 전파돼야 한다.** 여기에 `contain` 을 걸었더니 전파가 막혀 PC 에서 마우스 휠이 아예 죽었다. pull-to-refresh 를 막는 것은 **뷰포트(`html,body{overscroll-behavior:none}`)** 이고 그것으로 충분하다. 대화상자·메뉴·댓글 목록처럼 뒤 페이지로 넘기지 않는 것이 목적인 요소에만 `contain` 을 쓴다.
- **리로드는 막는 것보다 견디는 쪽이 확실하다** (2026.9.12). iOS 는 pull-to-refresh·메모리 압박·WebView 호스트의 새로고침 제스처로 페이지를 다시 불러오고, 그중 CSS 로 막을 수 있는 것은 일부뿐이다. 그래서 잃으면 아픈 상태를 저장한다 — 프로필 수정 중이던 값은 `pagehide`·`visibilitychange` 에서 `sessionStorage` 에 넣고(`wasOpen` 표시) 다음 로드에 대화상자를 다시 열며, 캠페인 줌·팬은 캠페인별로 기억했다가 격자를 다 그린 뒤 되돌린다. **되돌리기 전에 초기화 값이 저장돼 덮어쓰지 않도록** `msRestoring` 으로 저장을 잠근다(이 순서를 빠뜨려 한 번 실패했다).
- **대화상자는 배경에서 누르고 배경에서 뗀 클릭으로만 닫힌다** (2026.10.3). 모든 대화상자가 `e.target === e.currentTarget` 로 배경 클릭을 닫는데, 창 안에서 누르고 밖에서 떼면(입력칸 글자를 끌어 선택하다 밖으로 나감, 입력칸 크기 조절) 브라우저가 두 요소의 공통 조상인 **배경**에 click 을 보내 창이 닫히고 입력이 사라졌다. `common.js` 의 `guardBackdropClicks` 가 캡처 단계에서 pointerdown·pointerup 대상을 기억해, 둘 다 배경일 때만 그 click 을 통과시킨다(`.modal-overlay`·`.sc-overlay`·`#lightboxStage`). 15곳 넘는 닫기 코드를 고치지 않고 한 곳에서 막았으므로 **새 대화상자도 `.modal-overlay` 를 쓰면 자동으로 보호된다.** 다른 배경 요소를 새로 만들면 그 선택자를 `BACKDROP` 에 더한다. 키보드로 낸 click(포인터 없음)은 그대로 통과한다.
- **모달이 열린 동안에는 뒤쪽 페이지를 얼려 둔다** (2026.9.12). `.main-scroll` 이 스크롤러인 페이지는 `base.css` 의 `:has()` 규칙이, 문서가 스크롤러인 페이지는 `common.js` 의 MutationObserver 가 `body.modal-open`(`position:fixed`)과 `top:-Npx` 로 처리하고 닫을 때 스크롤 위치를 되돌린다. `classList.add('open')` 호출 지점이 열 곳 넘게 흩어져 있어 감시 방식을 골랐다 — **관찰자 콜백에서 rAF 로 미루지 않는다**(탭이 숨겨져 있으면 rAF 가 돌지 않아 잠금이 걸리지 않는다. 실제로 그렇게 만들었다가 고쳤다).
- **스크롤되는 요소에는 `overscroll-behavior` 를 준다 — 안 주면 iOS 가 페이지를 새로고침한다** (2026.9.12). 인 스크롤러가 끝에 닿은 뒤의 당김은 기본적으로 문서로 전파되고(scroll chaining), iOS 는 그것을 pull-to-refresh 로 읽어 **페이지를 리로드**한다. 리로드는 메모리에 있던 것을 전부 날린다 — 열려 있던 프로필 수정 창과 입력하던 내용, 캠페인의 줌·팬, "더 보기" 로 불러온 목록. 새 스크롤 컨테이너를 만들면 `css/base.css` 의 pull-to-refresh 블록 목록에 선택자를 추가한다(이유를 한 곳에 모아 두려고 다른 파일 선택자도 거기에 적는다). 모달이 열린 동안 뒤쪽 스크롤은 `body:has(.modal-overlay.open) .main-scroll` 로 잠근다 — `classList.add('open')` 호출 지점이 흩어져 있어 JS 대신 `:has()` 를 썼다. **주의: 문서(`<html>`)가 스크롤러인 페이지에서는 이 잠금이 적용되지 않는다** — 그쪽까지 막으려면 스크롤 위치를 저장·복원하는 JS 가 필요하다(미구현).
- **공유·색인되는 상세 페이지(작품·프로필·전시)의 "뒤로" 는 `setupBackLink()`(common.js)로 건다** (2026.9.12). 마크업의 `href` 는 밖에서 바로 들어온 방문자를 위한 실제 목적지(그 작품의 캠페인, 캠페인 목록)로 두고, 같은 사이트에서 넘어온 경우에만 `history.back()` 으로 가로챈다. 판단은 `cameFromThisSite()` — same-origin `document.referrer` **와** `history.length > 1` 을 함께 본다(새 탭으로 연 링크는 referrer 가 있어도 돌아갈 기록이 없어 그냥 멈춘다). Ctrl/Cmd 클릭은 가로채지 않으므로 새 탭 열기가 그대로 동작하고, 프로필의 `stopGraph()` 처럼 떠날 때만 할 일은 콜백으로 넘긴다.
- **작품을 격자로 보여주는 화면은 클릭 시 라이트박스로 연다** (홈·프로필·컬렉션·캠페인·작품 탐색, 2026.9.11 에 작품 탐색 추가). 카드의 `href` 는 작품 상세 주소 그대로 두고 평범한 좌클릭만 `preventDefault()` 로 가로채 `openLightbox(sub)` 를 부른다 — 크롤러·가운데 클릭·Ctrl 클릭은 여전히 색인되는 실제 주소로 간다. 목록 조회는 `ARTWORK_ROW_COLS`(common.js)를 써서 라이트박스가 필요한 설명·링크·재료까지 한 번에 받는다(행당 약 +200바이트). 새로 만드는 작품 격자도 같은 방식을 쓴다.
- **전시(컬렉션)는 작가 포트폴리오가 됐다** (2026.9.20 사용자 결정, `supabase_portfolios.sql` Part B). 페이지는 `{en,ko}/portfolio.html`(뷰어, `js/portfolio.js`·`css/portfolio.css`)과 `{en,ko}/portfolios.html`(디렉터리, `js/portfolios.js`), 라우트는 `/{lang}/portfolios/<id>`(Function `functions/{en,ko}/portfolios/[id].js`), 사이트맵은 `sitemap-portfolios.xml`. 옛 `/collections/*`·`/exhibitions` 는 `_redirects` 가 301. 규칙: ⓐ **자기 작품만** 담는다 — 피커는 `fetchOwnArtworkRows`, 라이트박스의 "포트폴리오에 담기" 는 작가 본인에게만 보이고, DB 의 insert 정책이 강제한다 ⓑ **공개 범위 3단계** — 공개(`is_public`+`is_published`, 목록·프로필·사이트맵에 실림) / 링크 공개(`is_public`만, 링크로만 열림, 서버·클라이언트 모두 `noindex`) / 비공개(본인만; RLS). 예전 "발행·종료일" 개념은 폐기(컬럼은 남김, `end_date` 는 SQL 이 비움). 빈 포트폴리오는 목록·사이트맵·타인 프로필에 나오지 않는다 ⓒ **순서·커버** — `mosaic_collection_items.position`(정렬 모드의 ↑↓ → `reorder_portfolio_items` RPC 한 번; 함수가 없으면 행마다 `position` 만 update), `cover_submission_id`(★). **`upsert` 로 저장하지 않는다** — PostgREST 는 충돌 시 payload 의 모든 컬럼(키 컬럼 포함)을 다시 쓰므로 `position` 만 허용한 컬럼 grant 에 걸려 "업데이트할 수 없습니다" 가 났다(2026.9.20 수정). 커버가 없으면 순서상 첫 작품 ⓓ **공유 카드** — 소유자의 브라우저가 제목·커버·작품 수를 바꿀 때마다 1.5초 뒤 1200×630 JPEG 를 캔버스로 그려 Storage 에 올리고 `preview_image_url` 에 기록한다(`renderShareCard`, 아바타는 교차 출처라 넣지 않음). Function 은 그 카드를 크기 태그와 함께 og:image 로, 없으면 커버 원본(크기 태그 없이), 그것도 없으면 사이트 카드를 쓴다(§5 규칙). "링크 복사" 는 터치 기기에서 `navigator.share`, 아니면 클립보드 ⓔ **뷰어 디자인** — 2026.12.24 에 사이트 톤으로 바꾸며 어두운 `pf-dark` 를 걷어냈다(커버 평균색 `--pf-accent` 는 테이프·띠에만 쓴다): 우유색 큰 카드에 커버를 테이프로 붙인 종이 액자, 슬라이드쇼·공유 카드도 크림 바탕(이미 저장된 공유 카드는 소유자가 다시 저장할 때 바뀐다). 레이아웃은 `layout` 컬럼(grid/masonry/story), 슬라이드쇼(자동 6초·키보드·스와이프·전체화면; **마우스를 올리면 멈추는 기능은 넣지 않는다** — 전체 화면이라 커서가 늘 그림 위에 있어 첫 슬라이드에서 멈춘 채 넘어가지 않았다, 2026.10.3 제거), 스크롤 등장은 `prefers-reduced-motion` 을 따른다. 홈의 "최근 전시" 목록은 제거했고 헤더 메뉴는 "포트폴리오" 다. **인스타그램은 캡션 링크를 펼치지 않는다** — 공유 카드는 페이스북·X·카카오톡·스레드용이다.
- **캠페인 설명은 어디서나 자르지 않고 전체를 보인다** (2026.10.3 사용자 지시; 최대 300자). 홈 히어로(`.hero-campaign-desc`)·캠페인 목록 캐러셀(`.p-desc`)의 줄 수 제한을 없앴고, 캠페인 상세의 **휴대폰 전체 화면 모드**(`body[data-mobile-fs]`)는 예전에 제목·설명을 숨겼지만 이제 하단 컨트롤 위에 반투명 카드(`.project-intro` — `campaign.html` 에서 제목·설명을 감싼 묶음)로 띄우고 ⌄ 로 제목만 남게 접는다(`setupProjectIntro`, 접은 상태는 `sessionStorage` `weavo.campaign.introFolded`). 카드 옆 빈 곳은 `pointer-events:none` 이라 모자이크 끌기를 막지 않는다. 모자이크는 위 확대 막대와 아래 카드 사이 공간에 맞춘다 — 전체 화면 모드의 `.weavo-grid-wrap` 에 위 68px·아래 `--fs-bottom` 패딩을 주고(`watchFsOverlay` 가 ResizeObserver 로 카드 높이를 재 넣음, 접으면 다시 맞춤) `fitWeavoStage`·`clampMsPan` 이 패딩을 뺀 크기(`weavoAvail`)로 계산한다. 처음엔 화면 전체 높이 가운데에 놓여 카드가 모자이크 아래쪽을 가렸다.
- **휴대폰(≤640px)에서 포트폴리오 뷰어는 전체 화면이다** (2026.9.20 사용자 지시). 뷰어의 `<body>` 에만 있는 `pf-view` 클래스에서 상단 바·"← 포트폴리오" 링크·푸터를 숨기고, `.pf-backnav` 를 `position:fixed` 투명 막대로 바꿔 왼쪽에 **Weavo 홈 버튼**(`.pf-home`, PC 에서는 `display:none`), 오른쪽에 **소유자 도구**(`#pfOwnerTools` — `applyOwnerUI` 가 소유자가 아니면 `hidden`, 남에게는 홈 버튼 하나만 보인다)를 우유색 단추로 띄운다. 히어로는 그만큼 위 여백을 더 둔다(`.pf-hero` 72px + safe-area). 캠페인·네트워크의 `data-mobile-fs` 를 쓰지 않은 이유: 그 모드는 "←" 뒤로 버튼을 주입하는데 여기서는 홈 버튼 하나만 두기로 했고, 페이지는 보통대로 스크롤돼야 하기 때문이다. PC·태블릿(641px 이상)은 그대로다.
- **작품은 공개(기본) 또는 비공개다** (2026.9.20 사용자 결정, `supabase_portfolios.sql`). 비공개 작품은 **캠페인 모자이크에 들어가지 않는다** — 모자이크는 공개 화면이라 조각이 그대로 노출되기 때문이다. 업로드 때도 지금처럼 조각을 자르되 조각 행이 `is_public` 을 물려받아(BEFORE INSERT 트리거) 매칭 풀(`match_pool_artworks` 의 `sub.is_public`)에서 빠지고, 공개→비공개로 바꾸면 트리거가 놓인 조각을 칸에서 돌려주며(`unmatch_submission` 과 같은 문장), 비공개→공개로 바꾸면 `match_tried_at` 을 지워 다음 매칭 패스가 먼저 집는다. 클라이언트는 `is_public` 컬럼 update 한 줄만 한다(라이트박스 편집 창의 "비공개" 체크 — 공개 전환 뒤 `runPoolMatching()`). **읽기 권한은 RLS 가 정한다**: 공개 · 본인 · 관리자 · **공개/링크 공개 포트폴리오에 담긴 작품**(조각은 `parent_id` 로) — 그래서 비공개 작품을 공개 포트폴리오에 넣으면 그 포트폴리오를 보는 사람은 볼 수 있다(사용자 요구). 홈 최근 작품·탐색·색칠 목록·사이트맵은 `is_public = true` 를 명시해 **본인·관리자 화면에서도** 비공개 작품이 공개 목록에 섞이지 않게 하고(RLS 만으로는 본인 것이 보인다), 비공개 작품의 상세 URL 은 서버 Function 과 `artwork.js` 가 그 작품이 담긴 공개 포트폴리오로 302/replace 한다(없으면 404). 라이트박스는 비공개 작품에 게임·색칠 버튼을 숨기고 메타 줄에 "비공개" 를 붙인다. **한계(사용자 수용)**: 이미지 파일 URL 자체는 공개 버킷이라 알면 열린다 — 비공개 버킷·서명 URL 은 별도 과제. `pixel_boards`(48px 판)는 작품이 보일 때만 읽히는 정책으로 막았고, `set_pixel_board`·`save_pixel_progress` RPC 는 손대지 않았다(판이 이미 있고 id 를 아는 경우만 해당). 새로 작품 목록·집계를 만들 때 `parent_id is null` 과 함께 `is_public` 도 확인한다. 미적용(⑲) 상태에서 "비공개" 업로드는 파일을 올리기 전에 컬럼을 찔러 보고 거부한다 — 몰래 공개로 올리는 것이 유일하게 해서는 안 되는 일이기 때문이다. `queryWithOptional(build, optionals)`(common.js)이 이런 "있을 수도 없을 수도 있는 컬럼" 조회의 폴백을 한곳에서 처리한다.
- **미니 게임 다섯 가지 — `/{lang}/game` 과 정원의 놀이판** (2026.12.24 사용자 지시: 기존 조각 찾기·숫자 색칠은 "너무 어려우니 제거"). `match` 같은 그림 맞추기 · `swap` 조각 자리 바꾸기 · `bubble` 그림 방울 터뜨리기 · `brick` 그림 벽돌 깨기 · `land` 그림 땅따먹기 — **어디서나 이 쉬운 순서로 놓는다**(사용자 지시; `KINDS`, js/mini-core.js).
  - **기준은 사용자의 말이다**: 아무 생각 없이 해도 되고 **한 판에 1~2분이면 끝나며** 스마트폰에서 한 손가락으로 쉬워야 한다. 지더라도 하던 데서 이어 하거나 다시 할 수 있다. **시간 기록·순위·메달은 두지 않는다**(별 1~3개는 그 브라우저의 추억일 뿐이다).
  - **파일**: 공통 틀 `js/mini-core.js`(화면·작품 고르기·소리·끝난 화면; 머리 주석이 약속 문서), 색과 그리기 `js/mini-paint.js`, 게임마다 `js/mini-<이름>.js` 하나, 모양 `css/mini.css`, 게임 페이지 `js/mini-page.js`·`css/game.css`, 정원의 놀이판 `js/hall-garden-pads.js`. 새 게임은 `Mini.add(이름, { foot, create(g) })` 하나로 붙는다.
  - **끝난 화면** (2026.12.27 사용자 지시): 단추 두 개(`.mini-acts`)는 스크롤되는 내용(`.mini-over`) 밖에 두어 어느 휴대폰에서나 늘 보인다 — 카드 안으로 되돌리지 않는다. 그림은 남는 높이에 맞춘다(`fitPicture`). 게임 페이지도 전시장과 같은 스크립트로 폭 390 에 맞춰 줄인다(`{en,ko}/hall.html` 과 함께 고친다). 가장자리를 따라 손을 움직이는 게임은 `side` 로 좌우 여백을 둔다(땅따먹기 50px — 갤럭시의 엣지 패널·뒤로 가기 동작과 겹치지 않게).
  - **벽돌은 그림에 따라 모양과 배치가 다르다**(사용자 지시) — 작품 id 와 그림의 특징으로 정하므로 같은 그림은 누구에게나 언제나 같은 벽돌이다. 모양 7가지(둥근 네모·긴 벽돌·세로 벽돌·벌집·단추·보석·조각보) × 배치 9가지(가득·덩어리 따라·섬 둘·하트·물결·아치·계단·창·체크), 고르는 규칙은 `js/mini-brick.js` 머리 주석. 브라우저가 그림을 푸는 값이 조금 다르면 벽돌 몇 개가 다를 수 있다.
  - **정원의 놀이판 5개**(`js/hall-garden-pads.js`, 자리는 `js/hall-garden-plan.js` 의 `PADS` — DB 와 무관하므로 옮겨도 된다, 단 식물·길·벤치와 겹치지 않게): 올라서서 멈추면 "○○ 시작" 단추가 나오고, 눌러야 시작한다. 문에서 가까운 차례로 쉬운 게임이다. 게임 파일은 처음 올라설 때 받는다. 고양이 간식은 다섯 게임에서 같은 확률로 나오므로(2026.12.26 사용자 지시) 어느 게임에도 고양이 푯말·표시를 붙이지 않는다.
  - **나오는 작품**: 공개된 원작만, 내가 차단한 사람과 작가가 "게임에 쓰지 않음"을 고른 작품(`coloring_opt_out` — 예전 이름의 컬럼을 그대로 쓴다)은 뺀다. 라이트박스의 "게임하기" 는 `/game?artwork=<id>` 로 그 작품으로 할 게임을 고르게 하고, `?g=<이름>` 은 그 게임을 바로 연다.
  - **아이템 또는 그림열매**(2026.12.25 사용자 지시): 로그인한 사람이 한 판을 끝낼 때마다 아이템 하나나 그림열매 1개를 서버가 무작위로 준다(`mini_start` → `mini_finish` → `hall_claim_item('mini')`, 열매일 확률 `miniFruitChance` %). 24시간에 둘을 합쳐 `miniRewardsPerDay` 개, 다 받으면 "오늘 선물은 모두 받았어요" 가 나온다(`js/item-reward.js`). 답에 `fruit` 가 있으면 1 은 열매, 0 은 하루치를 다 받은 것이다. 시험 `/ko/hall?mock&garden&room=garden&spent`(열매)·`&spent=all`(다 받음)·`&old`(0075 이전). **어려울수록 좋은 것을 준다**(2026.12.25 사용자 지시 — `hall_claim_item` 이 판의 게임을 `mini_sessions` 에서 읽어 정한다): **고양이 간식은 어느 게임이든 아이템의 `miniCatTreat`(20)%**(2026.12.26 사용자 지시; 고양이를 끄면 0)이고 특별 아이템의 확률은 그대로, 나머지를 다음 비율로 나눈다 — 같은 그림 맞추기·조각 자리 바꾸기 기본 60/간식 40 · 방울 중간 30/기본 35/간식 35 · 벽돌 **특별 25**/중간 40/특별 간식 35 · 땅따먹기 **특별 45**/중간 25/특별 간식 30. 등급은 `hall_item_catalog.tier`(3 특별 = 꾸미기와 저만의 반응이 있는 간식, 2 중간, 1 나머지)이고 **3 은 벽돌·땅따먹기에서만 나온다**(가입 선물에서도 뺐다). 다 모은 등급은 바로 아래 등급, 그다음 간식. 게임 카드의 표시는 `Mini.gives`(js/mini-core.js). 게임을 정말 했는지는 서버가 알 수 없으므로 값어치를 키우지 않는다.
  - 옛 주소 `/coloring` 은 `/game` 으로 301. 메달·순위·색칠 스트립·관리자 "게임 기록"·"픽셀 판"·"순위 제외" 화면은 없앴고 **DB 의 기록은 남아 있다.** 옛 알림(`medal_changed`·`pixel_complete`)의 문구는 이미 받은 알림을 위해 남겼다.
- **인형 그림 `hall/play-*.webp`** 는 `node tools/play-dolls.js` 로 다시 만든다(빈 자리·소개·홈의 미니 게임 카드가 쓴다).
- **3D 전시장 `/{lang}/hall` — Weavo 의 메인** (2026.12.24 사용자 지시, `js/hall*.js`·`css/hall*.css`·`supabase/supabase_hall.sql`). 방문자마다 작은 인형이 되어 햇빛 드는 방을 걸어 다니며 공개 작품 전체를 감상한다. 미니 게임은 **곁들이**(끝낼 때마다 아이템 하나)이고, 입구는 홈 히어로의 "전시장 입장" 카드와 게임 페이지의 카드다. 옛 `/stars` 주소는 여기로 301.
  - **파일마다 한 가지 일** — 전부 클래식 스크립트로 `window.Hall` 에 하나씩 붙고, 서로는 각 파일 머리 주석에 적힌 약속(함수 이름·인자)으로만 부른다. 전체 목록은 `js/hall-core.js` 머리 주석. **새 기능을 붙일 때 그 주석을 먼저 읽고, 약속을 바꾸면 주석도 고친다.** 좌표는 미터·바닥 y=0·`yaw` 0 이 -z 이며, 인형 몸의 치수는 `Hall.RIG` 한 곳에만 있다(모자·안경·간식 모델이 모두 이 숫자를 읽는다).
  - **방** — 공개 작품이 `hallArtistRoomMin`(3)점 이상인 작가는 자기 방이 저절로 생기고, 그보다 적은 작가의 작품은 메인 룸에 모인다(`hallMainRoomMax` 20점을 넘으면 메인 룸 2, 3…). 문으로 드나들고 메뉴에서 골라 갈 수도 있다. 작가 방에는 들어서면 보이는 벽에 **작가 이름과 프로필 소개글**이 진짜 전시장 벽글처럼 적힌다(`hall-intro.js`). 창은 방마다 2~3개만 띄엄띄엄이고 **하나는 꼭 안쪽 벽에 두어 들어서자마자 바다가 보인다**. 창밖은 제주 바다가 조금씩 움직인다(`hall-window.js` — 창 하나에 드로 콜 2, 그림은 `tools/hall-sea.js` 가 만든 `hall/sea*.webp`). 화면을 끌면 카메라가 인형을 한 바퀴 돌며, 카메라와 인형 사이에 온 벽은 인형의 집처럼 빼고 그린다. 멈춰 섰는데 다른 사람이나 다가간 고양이가 내 인형에 가리면 카메라가 한 번 비켜 선다 — 방향만 바꾸고 사용자가 맞춘 거리·기울기는 지키며, 서 있는 동안 손으로 돌린 카메라는 건드리지 않는다. 액자는 **밝은 꿀빛 오크 나무 무늬**다(2026.12.24 사용자 지시; `paintGrain`·`frameMaterial` — 코드로 그린 무늬 한 장을 모든 액자가 나눠 써 받는 파일도 드로 콜도 늘지 않는다). **같은 방의 배치는 누구에게나 같아야 한다**(`world.plan` 은 작품 목록만으로 정하는 순수 계산이다) — 서로의 위치와 고양이 자리가 그 위에서 맞는다.
  - **작가 방으로 가는 길** (2026.12.26 사용자 지시; 약속은 `js/hall-core.js` "the way to the artists' rooms") — 메인 룸 정면 벽에 바다 창·정원 문과 함께 이 시간의 순서 앞 2명의 문이 서서 들어오자마자 보이고, 나머지 문은 옆벽의 정면 쪽부터. 문이 있는 작가 모두(메인 룸마다 최대 8명)의 문 옆 바닥에 그 방의 대표작 이젤이 하나씩 선다(2026.12.26 사용자 지시; `art.lead` — 메인 룸의 작품 수에는 세지 않는다; 자리는 `STALL`, 모양은 `js/hall-garden-easels.js` 의 `INDOORS`). 정면 두 문은 바깥쪽, 옆벽은 구석 쪽이라 들어오며 볼 때 문을 가리지 않는다. 이젤은 `plan.faces`·`plan.stalls` 에만 있고 `plan.walls` 에는 없다. 메인 룸의 작품 간격은 `ROOMY`, 작가 방은 `CELL` 이다. **작가 순서는 매시간(`H.turn`), 대표작은 하루에 한 번(`H.leadOf`) 바뀌고, 방에 들어갈 때만 정해진다.** 시각에 따라 바뀌는 것은 어느 문이 누구 방인지와 어떤 그림인지뿐이다 — 문·그림·가구의 자리, 문 색, 작가 방이 속한 메인 룸은 그대로다. 고양이처럼 모두에게 같아야 하는 것은 `world.doorTo(id, 시각)` 으로 문을 찾는다. ‹ › 는 메인 룸의 그림을 다 돌면 작가 방으로 이어진다. 시험은 `?mock&hour=N`·`&day=N`.
  - **회원 방문 알림** (2026.12.26 사용자 지시) — 관리자가 아닌 회원이 전시장 페이지에 들어오면 `js/hall-data.js` 의 `arrived` 가 `hall_visit()` 을 한 번 부르고(기다리지 않음) 서버가 모든 관리자에게 알림을 남긴다. 같은 회원은 마지막으로 **알린** 때부터 10분에 한 번, 관리자마다 회원당 최근 1건만 남는다. `preview` 의 회원 id 는 푸시를 새것으로 바꾸는 열쇠다. 범위를 넓히면 개인정보처리방침도 고친다.
  - **인형은 하나뿐이고 성별을 알 수 없다 (사용자 결정 — 바꾸지 말 것)** — 얼굴은 기준 그림의 것 하나(작은 검은 눈 둘, 산호색 볼 둘, **입·속눈썹·다른 표정 없음**, 눈 깜빡임만)이고 사람은 **몸 색과 아이템으로만** 구분된다. 몸은 짧은 두 다리로 선 달걀 모양이며 **치마처럼 보이는 것은 만들지 않는다** — 서 있을 때, 걸을 때, 벤치에 앉았을 때 모두. 그래서 가장 아래 색 하나가 두 다리·엉덩이·다리 사이를 통째로 덮는 **바지**이고 허리선은 거의 수평이다.
  - **색은 그림을 볼수록 쌓인다** — 그림 앞에 1.4초 서 있으면 대표 색 2개(`colorsOf`·`PER_PICTURE`)가 발끝부터 올라와 새 바지가 되고, 먼저 받은 색은 위로 밀려 **조각이불 무늬**로 남는다(기둥 13개가 저마다 다른 높이에서 시작하고 이음매에 바느질 선 — `quilt`; 바지는 그대로 한 색). 최대 14색(`H.MAX_COLORS`, SQL 의 `hall_characters_colors_check` 와 같은 수), 그 뒤로는 가장 오래된 색이 목 위로 나간다. **이미 색을 받은 그림도 떠났다가 다시 오면 또 준다**(2026.12.24 사용자 지시) — 한 번 서 있는 동안에는 한 번뿐이고, 옆으로 한 걸음 옮기는 것은 다시 온 것이 아니다.
  - **크게 본 그림에서 누른 자리가 옷 무늬가 된다 — 조각보** (2026.12.24 사용자 지시, `js/hall-patches.js`). 그림을 한 번 누르면(마우스·터치 같음) 그 자리가 꽃·하트·구름 모양으로 오려져 옷에 붙고, **확대는 두 번 누르기·휠·돋보기 단추**다. 작품마다 하나, 최근 5개(`H.MAX_PATCHES`, SQL 의 `hall_characters_patches_check` 와 같은 수), 가장 새것이 가슴과 등에 크게. **저장하고 보내는 것은 그림이 아니라 `작품번호.x.y.크기` 글자뿐**이라 회원이 다른 그림을 퍼뜨릴 수 없고, 각자의 화면이 공개 썸네일에서 다시 오린다 — 작품이 삭제·비공개가 되거나 작가가 작품 편집에서 "옷 무늬에 쓰지 않음"(`pattern_opt_out`)을 고르면 모두의 옷에서 사라진다. 이미지 파일을 받는 방식으로 바꾸지 않는다. 조각은 허리 아래 다리까지 내려오게 두지 않는다(치마처럼 보인다). 떼는 곳은 옷장의 "몸 색" 탭. 약관은 `{en,ko}/disclaimer.html`·`privacy.html`.
  - **몸짓은 각자의 화면에서 계산하고 서버로 보내지 않는다** — 그림 앞에서 끄덕이고 가끔 까치발로 자세히 보기, 2m 안에서 마주 서거나 걸어오다 3m 안에서 마주치면 서로 고개 숙여 인사, 벤치 앞에 멈추면 앉아서 발 까딱이기. 두 사람이 1.4m 안으로 가까워지면 사이에 **클로버나 하트 반짝이**가 켜진다(`hall-sparks.js`, 둘의 id 로 정해 모두에게 같게 보임).
  - **고양이 키우기** (2026.12.26 사용자 지시, 0095·0096·옵션 `catsEnabled`; 약속과 파일별 일은 `js/hall-cat-plan.js`) — 켜지면 전시실의 고양이는 없어지고 정원 8마리와 마을 4마리, 12종이 돌아다닌다(마을이 없으면 모두 정원). 회원은 **한 마리만** 찜하고, 같은 종류를 여러 사람이 저마다 자기 고양이로 키운다. 간식 `catTreats` 개와 쓰다듬기 2번(이틀쯤)으로 믿게 되면 이름을 골라 내 아뜰리에(2단계 이상 — 찜할 때 미리 알린다)에서 함께 산다.
    - **가장 중요한 것은 고양이가 스스로 하는 행동이다**(사용자 지시): 다가와 비비고, 꽃을 물어 오고, 산책을 가자고 한다. 단추 묶음으로 만들지 않는다.
    - **넣지 않는 것**: 배고파서 아프거나 떠나는 것·아픔·가출·잊어버림, 친밀도 숫자·막대·레벨, 미션, 웃는 입 모양과 사람 얼굴, 직접 쓰는 이름(60개 가운데 고른다). 감정은 귀·꼬리·눈·자세·소리·머리 위 스티커로만 보인다. "새로운 것을 배웠다"만 알리고 얼마나 남았는지는 알리지 않는다.
    - **산책**(전시장·정원·마을 어디나): 고양이가 말풍선으로 접속마다 한 번만 청하고, 발자국이 길을 보여 준다. 다른 길로 가도 산책이고 실패는 없다. 산책은 언제나 인정하고 선물만 하루 `catWalkGifts` 번이다. **본 그림의 기억은 이 브라우저에만**(`weavo.cat.seen`) 둔다. `walked()` 는 `out(false)` 보다 먼저 부른다.
    - 고양이의 자리는 메시지로 보내지 않고 주인의 움직임에서 저마다 계산한다. 재주만 1건이고, 스스로 한 재주는 30초에 한 번까지만 알린다.
    - **단추가 나오는 때** (2026.12.27 사용자 지시): 함께 사는 내 고양이는 늘 따라다니므로 곁에 있어도 아무 단추도 나오지 않고 저절로 쓰다듬지도 않는다 — **누를 때만** 나오고(한 번 더 누르면 카드), 걸어 나가거나 다른 것을 누르면 사라진다(`life.chosen`). 그 밖의 고양이는 다가가면 나온다. 줄 수 없는 간식 단추는 숨기지 않고 흐리게 두어 누르면 까닭을 알린다.
    - **찜하지 않은 고양이의 간식** (2026.12.27 사용자 지시): 정원·마을의 일반 고양이에게는 간식을 있는 만큼 계속 준다. 배부름을 세거나 저장하지 않으며 `hall_feed_cat` 을 쓴다(`hallCatEnabled` 를 끄면 줄 수 없다). 하루 제한은 찜한 고양이·내 고양이·놀러 간 집 고양이에게만 있다. 메뉴의 고양이 간식은 `life.whom()` 이 정한 고양이에게 간다: 곁의 가장 가까운 고양이, 없으면 내 고양이, 내 고양이가 배부르면 일반 고양이.
    - **사진에 함께 찍기**(0107·옵션 `catPhotos`): 브라우저는 고양이의 자리와 자세만 보내고, 종류와 옷은 서버가 찍은 사람의 고양이에서 읽어 굳힌다. 집에 두고 나온 내 고양이도 찍을 때는 곁에 온다("내 고양이도" 단추로 뺀다). 렌즈에 보이는 주변 고양이도 단추 없이 저절로 찍힌다(최대 8마리; 2026.12.27 사용자 지시). 종류·자세·자리·옷만 적고 **이름과 주인은 어디에도 넣지 않는다.** 전시실·정원·마을은 `place.cats`, 아뜰리에는 `scene.cats`(0112)이며 적기·검사·그리기는 `js/hall-atelier-still.js` 한 곳이다. 고양이의 새 자세는 `js/hall-cat-body.js` 의 `STILL` 에 더한다. 시험: `&noatcats`.
    - **놀러 간 집 고양이**(0098): 그 집에 있는 고양이에게 한 사람이 하루 한 번 간식을 주고, 쓰다듬기는 제한이 없다. **주인의 친밀도·기술·하루 횟수는 바뀌지 않고 푸시·알림 종도 보내지 않는다.** 주인은 고양이 카드의 한 줄로만 알며 인원수는 적지 않는다. 시험: `&room=atelier-bot-0`, `&visited=3`, `&nocatguest`, `Hall.mockTreat('bot-1')`.
    - 찜을 바꿀 때는 포기할 고양이의 종류(`p_instead`)를 함께 보낸다 — 없으면 서버가 `has` 로 거절하고 화면이 다시 묻는다. 외출 표시는 한 시간이 지나면 남에게는 집에 있는 것으로 답한다.
    - **배부름** (2026.12.27 사용자 지시, 0117): 함께 나온 내 고양이와 `catHungrySteps` 걸음을 걸을 때마다 오늘 간식 수가 하나 줄어 다시 줄 수 있다. 걸음은 이 브라우저에만 두고(`weavo.cat.steps`) 한 단계를 채울 때만 DB 에 묻는다. 배 상태는 말로만 보이고 숫자·막대는 넣지 않으며, 배고프다고 아프거나 떠나거나 친밀도가 줄거나 재촉하지 않는다. 걸음 환산은 `P.STEPS`(js/hall-cat-plan.js) 한 곳이다. 시험: `&fullcat`, `&hungry=20`, `&nohungry`.
    - **첫 간식**(0102): 처음 찜한 회원에게 계정마다 한 번 고양이 간식 `catFirstTreats` 개를 준다. 찜하기와 입장 때의 답에 얹어 알리며 새 창이나 요청을 만들지 않는다. 시험: `&cat=new`, `&cat=wild&first`, `&first=lost`.
    - 목록(종류·이름·기술·옷·선물)은 `js/hall-cat-plan.js` 와 DB 가 같아야 한다. 바꾸면 `node tools/cat-lists.js` 가 뽑은 것을 새 번호 파일에 넣고, 이미 쓰인 key 는 빼지 않는다. 고양이의 모습은 `js/hall-cat-body.js` 한 곳에만 있다.
    - 시험: `?mock&garden&cat=wild|small|mine|all`, `&course=<key>`, `&nocats`, `Hall.mockCat({…})`, `Hall.mockMate('bot-1', 'spin')`.
  - **전시실의 고양이** (`hall-cat.js` — `catsEnabled` 가 꺼져 있는 동안만) — 작가 방 4개마다 한 마리(적어도 한 마리)가 메인 룸과 작가 방을 돌아다닌다. 어느 고양이가 어느 방에서 무엇을 하는지는 **시각과 고양이 번호만으로 계산**해 메시지 없이 모두에게 같다. 한 번 쉴 때 30초~1분, 바닥이나 벤치 위에서 앉거나 누워 잔다. **방석은 두지 않는다**(고양이가 없을 때 방석만 남으면 이상하다 — 사용자 지시). 가까이 가면 그대로 있거나 일어나고, 곁에서 "고양이 간식 주기" 로 간식을 주면 먹는다(그 순간만 메시지 1건 — 모두의 화면에서 같은 고양이가 같은 때 먹는다). 고양이가 있는 벤치 자리에는 사람이 앉지 않는다. **쓰다듬기**(2026.12.24 사용자 지시): 고양이를 누르거나 곁에서 "쓰다듬기" 단추를 누르면 바로 앞(0.62m)까지 다가가(벤치 위면 옆에 앉아) 6초 동안 쓰다듬는다 — 쉬던 고양이는 그대로 머리를 밀고, 서 있거나 걷던 고양이는 무릎 곁으로 온다. 걸어 나가면 바로 끝나고, 메시지는 한 번에 1건이며(내 몫이 3건 미만으로 남으면 남에게 알리지 않는다) 비로그인도 혼자 쓰다듬을 수 있다. 쓰다듬는 동안 카메라는 둘이 나란히 보이는 쪽으로 돌아 조금 다가가되(`world.across`) 사용자가 맞춘 거리는 바꾸지 않는다. 고양이와 겹쳐 서면 내 인형이 한 걸음 비켜선다. **길 찾기(`route`)·`settle` 에는 고양이를 넣지 않는다** — 모두의 화면에서 같아야 하는 계산이고, 길이 고양이가 쉬는 자리를 밟을 확률은 0.41% 뿐이다(실측).
  - **페이지 확대** (2026.12.25, 사용자 신고: 두 손가락으로 벌리다 단추가 화면 밖으로 사라져 갇혔다) — 조작부는 `touch-action:none`, 읽는 카드(`.hallp`·`.hallc`)만 확대된다. 확대된 동안은 `watchMagnified`(js/common.js)가 `.magnified` 를 붙여 두 손가락을 브라우저에 돌려주므로 그림 위에서 오므리면 돌아온다. `.hall`·`.hall-panels` 바로 아래에 스크롤되는 요소를 더하면 `css/hall.css` 의 그 규칙에서 빼고 `pan-x`/`pan-y` 를 직접 적는다.
  - **착용 자리 여덟 곳과 피부색** (2026.12.26 사용자 지시) — 자리 목록은 `H.WEAR` 한 곳(새 자리는 뒤에만 더한다). 손목·손·허리·등은 뼈를 따라 휘는 옷으로 한 메시에 합쳐 인형 하나에 드로 콜 1만 는다(`fit`·`sew`, js/hall-doll.js). 기준점은 `RIG`, 모델은 `js/hall-items2.js`. **망토는 짧게 만들어 뒤에서도 바지와 두 다리가 보이게 하고 앞은 연다. 벨트 아래로 천을 늘어뜨리지 않는다**(치마처럼 보인다). 피부색은 `H.SKINS` 10가지의 key 만 저장·전송하며(DB 제약과 같은 목록) 아이템이 아니라 손님까지 누구나 고른다. 이름은 색 이름으로만 짓고 얼굴·표정은 바꾸지 않는다. 메시지에는 맨 뒤의 글자 하나로만 덧붙인다.
  - **가발 16가지**(2026.12.26 사용자 지시, key 는 `wig_…`)는 모자와 같은 머리 자리라 하나만 쓴다. 이름·설명·옷장에서 남녀를 나누지 않고, 앞머리가 눈과 볼을 가리지 않게 하며, 뒤에서 봐도 어떤 머리인지 알 수 있게 만든다.
  - **아이템 183개**(`js/hall-catalog.js`: 머리 69·얼굴 18·목 19·팔찌 7·시계 6·장갑 9·벨트 7·망토 8·간식 29·고양이 간식 11; 잘 알려지지 않은 것은 8번째 칸 `note` 에 `[ko, en]` 한 줄 설명을 두며 확인된 사실만 쓴다 — 2026.12.26 제주 아이템 14개; `season` 이 `'xmas'` 인 16개는 그 철에만 나눠 주고 받은 것은 계속 쓴다) — 미니 게임을 끝낼 때마다 하나(`js/item-reward.js` → `hall_claim_item`; 한 판에 하나, 이미 가진 착용 아이템은 다시 나오지 않는다; 게임마다 나오는 것은 위 미니 게임 절). 간식은 혼자서는 **벤치에 앉아 있을 때만** 먹을 수 있고, 먹는 중에 누가 다가오면 같이 먹을지 묻는다. **"간식 같이 먹기" 는 간식을 상대의 가방으로 옮기는 것이 아니라 두 사람이 같은 간식을 그 자리에서 동시에 먹고 사라지는 것이다**(2026.12.24 사용자 지시; 이때는 서서도 먹고, 내 간식 1개만 준다 — DB 의 `hall_give_snack` 은 더 쓰지 않는다). 받는 쪽은 누르지 않아도 바로 먹기 시작하되, 걷는 중이거나 이미 먹는 중이면 받지 않는다. 먹는 동안 두 사람의 화면은 카메라가 옆으로 돌아 **둘을 함께 담는다**(`world.follow` 의 `along`; 세로 휴대폰에서는 옆 사람이 화면 밖에 있었다). 상대의 간식은 답을 기다리지 않고 바로 손에 보이며, 4초 안에 소식이 없으면 사라진다. 메뉴의 **"내 간식"·"고양이 간식"**에서 골라도 된다 — 고르면 가까운 벤치로 가서 앉아 먹거나, 고양이에게 다가가 준다(`panels.bag`). **아이템을 더하는 절차**: ① `hall-catalog.js` 에 한 줄 ② `hall-items.js` 에 모델 ③ `node tools/hall-items-sheet.js` 로 `hall/items.webp` 를 다시 굽고 카탈로그의 `?v=` 올리기 ④ `supabase/updates/` 의 새 번호 파일에서 `hall_item_catalog` 에 등급(`tier`)과 함께 넣기(`supabase_hall.sql` 은 다시 실행하지 않는다) (그림표는 양면으로 그려져 뒤집힌 면이 보이지 않으니 인형에 입혀 앞·옆·뒤로도 확인한다) ⑤ 간식이면 `hall-bites.js` 에 소리 한 줄, `hall-treats.js` 의 `COLORS` 에 색 두 개.
  - **손 인사와 이름** (2026.12.25 사용자 지시, `js/hall-greet.js` — 규칙은 그 파일 머리 주석). ⓐ 곁(1.9m)의 사람에게 "인사하기" 를 누르고 상대도 10초 안에 누르면 **두 사람에게만** 서로의 이름이 5초 보인다. ⓑ 간식·선물을 받으면 **받은 사람에게만** 준 사람의 이름이 보인다(주기 전에 준 사람에게 알린다). 3.4m 넘게 멀어지면 바로 사라진다. **답이 없다는 것은 누구에게도 알리지 않는다.** 1분에 한 번, 두 번 답하지 않은 사람의 인사는 더 띄우지 않는다. 이름은 실시간 메시지에 넣지 않고 보여 줄 때만 프로필에서 읽는다. 이름표(`.hall-tag`)는 처음부터 만들어 두고 transform·opacity 만 바꾼다. 시험은 `?mock=5` 와 `Hall.mockWave('bot-0')`.
  - **표현하기** (2026.12.25 사용자 지시, 목록과 파일별 약속은 `js/hall-feelings.js` 머리 주석) — 아래쪽의 늘 보이는 단추로 24가지(내 기분 8·칭찬 8·나는 지금 8) 가운데 하나를 고르면 머리 위에 스티커 말풍선이 뜨고 인형이 몸짓을 한다. 곁(2.6m)에 사람이 있으면 칭찬 탭이 먼저 열리고, 칭찬은 그 사람을 보며 한다. **직접 글을 쓰는 칸은 만들지 않는다** — 보내는 것은 정해진 말의 key 뿐이라 상처 주는 말이 있을 수 없고, 저마다 자기 언어로 읽는다. 이름은 보이지 않고, 인형의 얼굴도 바뀌지 않는다(몸짓과 말풍선으로만). 한 번에 메시지 1건, 2.5초에 한 번, 남은 몫이 적으면 내 화면에만 보인다. 단추(`js/hall-feel-tray.js`)는 세로 휴대폰에서 오른쪽 끝, 그 밖에는 조이스틱 위에 있고, 다른 창을 열거나 방을 옮기기 전에 `tray.close()` 를 먼저 부른다(뒤로 가기 한 칸). 표현을 더할 때: 목록 한 줄 + 문구 `feel_<key>`(양쪽) + 스티커 `.hi-f-<key>`; 이미 쓰인 key 는 바꾸지 않는다. 시험은 `?mock=3` 과 `Hall.mockFeel('bot-0', 'cool')`.
  - **선물하기** (2026.12.25 사용자 지시, `js/hall-gift.js`·`js/hall-giftbox.js`, 흐름은 js/hall.js 의 presents 절) — "간식 같이 먹기" 와 별개로, 가진 간식·고양이 간식·꾸미기 아이템을 하나 골라 **상대의 것으로** 준다(새싹은 안 됨; 꾸미기는 내 옷장에서 사라지고 입고 있었으면 벗는다; 상대가 이미 가진 꾸미기는 줄 수 없다). ⓐ 곁(1.9m)에 있는 사람 ⓑ **작가 방의 선물 상자 앞에서 그 방의 작가** — 작가가 없어도 전해지고 다음에 전시장에 들어올 때 카드로 보며, 알림도 간다. **작가 선물은 자기 방이 있는 작가만 받는다**(사용자 지시 — 메인 룸에 걸린 작가에게는 보낼 수 없다; DB 도 작품 수로 검사). 실시간 메시지는 보여 주기만 하고, 정말 받았는지는 받는 쪽이 DB 에 물어 안다. 받은 선물 카드의 준 사람 이름은 `0067` 이 적용돼야 나온다. 시험은 `?mock=2`, 받은 카드는 `&present`, 꺼진 모습은 `&nogift`.
  - **크리스마스** (2026.12.25 사용자 지시, `js/hall-xmas.js`) — 기간 판정은 `Hall.christmas(settings)`(js/hall-core.js)와 DB 의 `hall_christmas_on()` 두 곳이 같은 규칙이라 함께 고친다. 정원 첫 구역 가운데 꽃밭 자리에 트리가 서고(드로 콜 2; 높이 2.18m — 2026.12.26 사용자 지시로 절반, 입구에서 바다가 가리지 않게. 다시 키우지 않는다; 크기는 `SIZE` 하나로 정한다), 카메라와 내 인형 사이에 오면 사라지며 그동안 누르기도 통과한다(`away`). 처음 온 회원에게 크리스마스 아이템 하나를 계정마다 한 번 주는데, 카드가 뜬 뒤 `christmasSeen()` 을 부르기 전까지는 같은 것을 다시 답한다. 기간에는 게임 보상에도 섞인다. 시험: `?mock&garden&room=garden&xmas`, 기간 끝은 `&xmas=over`.
  - **어디서든 사진의 바탕** (2026.12.27, `js/hall-backdrop.js`; 약속은 `js/hall-photo-plan.js`) — 전시실·정원·마을의 그때 모습을 숫자·key·id 만으로(4KB 이하) 적고 같은 코드로 다시 그린다. 찍을 때와 다시 볼 때는 같은 `stageOf()` 로 그린다. 새로 움직이는 것은 저절로 사진에서 빠지고, 방 안에서 나에게만 보이는 표시에는 `userData.unseen` 을 단다. 방·정원·마을의 모습을 정하는 것을 새로 만들면 `note`·`clean`·`put` 세 곳에 함께 넣는다.
  - **어디서나 사진 찍기와 내 사진첩** (2026.12.27 사용자 지시, 0111·옵션 `hallPhotos`; 약속은 `js/hall-photo-plan.js`, 카메라 `js/hall-atelier-photo.js`, 사진첩 `js/hall-photo-book.js`, 자료 `js/hall-photo-data.js`) — 표현하기 단추 곁의 늘 있는 카메라 단추 `.hallcam` 하나로 전시실·정원·마을·아뜰리에에서 찍는다. 걷는 중에는 까닭을 알리고, 손님에게는 로그인을 권한다. `hallPhotos` 가 꺼져 있으면 아뜰리에의 줄 단추 "사진 찍기"만 있다. 저절로 뜨는 것이나 늘 있는 단추를 더하면 `.hallcam` 과 겹치지 않는지 390·320·844×390·PC 에서 본다.
    - **곁의 사람과 함께** (2026.12.27 사용자 지시, 0115·옵션 `photoPeople`): 카메라를 열 때 3m 안의 회원 최대 4명. 브라우저는 자리와 자세만 보내고 옷·색은 서버가 읽어 굳힌다. **누구인지는 `who` 칸에만 두고 이름도 id 도 브라우저에 주지 않는다.** 메뉴에서 끄거나 탈퇴하거나 차단한 사람은 읽을 때 빠진다. 비켜 세우는 것은 찍는 사람의 화면에서만이고 상대에게 알리지 않는다. 방향키는 옮기기, Shift+방향키는 돌리기. 시험: `&nophotopeople`, `&shy`, `Hall.mockBeside(3)`, `Hall.mockShy('bot-0')`.
    - **저장하는 것은 그림이 아니라 장면의 숫자와 짧은 key 뿐**이고 서버가 모양을 검사한다. 이미지 업로드나 직접 쓰는 글로 바꾸지 않는다. 장면에 새 값을 넣으면 DB 의 `photo_plain` 이 받는지 진짜 장면으로 확인한다.
    - 남에게 건네거나 남의 아뜰리에에 거는 것은 **내가 찍힌 사진만** 된다. 하루 30장 찍기, 100장 보관, 하루 20번 건네기. 실시간 메시지에는 `photo` 라는 말만 보낸다.
    - "사진으로 저장"은 1080 폴라로이드를 미리 만들어 두고 누른 자리에서 바로 `SaveImage.save` 를 부른다. 그 앞에 기다리는 코드를 넣지 않는다(아이폰이 막는다).
    - 아뜰리에의 장면은 v 1, 그 밖은 v 2(`place` = `Hall.backdrop.note`)이다. 바탕의 `put` 은 스스로 `clean` 하므로 받은 `place` 를 그대로 넘기고, 거른 것을 복사해 넘기지 않는다(마을의 집이 사라진다). 다시 그리기를 시험할 때는 브라우저가 기억한 그림이 아니라 새로 그린 것을 본다.
    - 시험: `?mock=3&garden=full&village=3&atelier=3&cat=mine`, `&photos=0|N|full|today|many|lost`, `&nophotos`, `&present=photo`, `Hall.mockPhoto('bot-0')`.
  - **내 아뜰리에** (2026.12.25 사용자 승인, `js/hall-atelier*.js`·`css/hall-atelier*.css`·`hall/atelier.webp`; 파일끼리의 약속은 `js/hall-atelier-plan.js` 머리 주석) — 회원마다 하나씩 갖는 바다 보이는 작업실. 정원 왼쪽 골목 입구의 큰 나무 문이나 메뉴 "내 아뜰리에"로 들어가고, 처음 들어가면 그림열매 10개와 참나무 스툴을 받는다.
    - **서로 다른 소품을 많이 놓을수록 넓어지고 줄어들지 않는다**: 4×4m 창 1개 → 5가지 5.5×5m → 12가지 7×6m 창 2개 → 20가지 8.5×7m 창 3개 → 30가지 10×8.5m 창 4개. 같은 것을 여러 개 놓아도 한 가지로 센다.
    - **가구 101가지**(`js/hall-atelier-catalog.js`)는 그림열매로만 데려온다. 더하는 절차: ① 카탈로그 **맨 끝**에 한 줄(순서가 그림표의 칸이다) ② `js/hall-atelier-things*.js` 에 모델 ③ `node tools/atelier-items.js` 로 그림표를 다시 굽고 `ATELIER_SHEET` 의 `?v=` 올리기 ④ `node tools/atelier-items.js --sql` 이 뽑은 행을 새 번호 DB 업데이트로. `--check` 가 모델·그림이 빠진 것을 찾는다. 이미 준 것의 key 는 바꾸거나 빼지 않는다. 제주 전통 물건 9가지는 `js/hall-atelier-things5.js`, 선택 필드 `say: [ko, en]` 는 데려오기 카드의 한 줄 설명이다.
    - **되팔기** (0071) — 꾸미기의 "열매로 바꾸기" 에서 보관함에 있는 것을 **산 값의 절반**(버림, 최소 1개)으로 바꾼다. 방은 줄지 않으므로 전액을 돌려주지 않는다 — 소품을 잠깐 놓아 방만 넓히고 되팔 수 있게 된다. 마지막으로 저장한 방에 놓인 것은 팔 수 없다(치우고 "완료" 한 뒤).
    - **방문** — 주인이 고른다(모두 · 내가 팔로우하는 사람 · 나만). **고르기 전에는 주인만 들어간다.** 들어가는 길은 작가 방의 푯말, 식물 카드·프로필의 "아뜰리에 놀러 가기", 손 인사를 주고받은 뒤의 초대. 차단한 사이와 거절된 사람에게는 이유를 알리지 않는다. 판정은 DB(`atelier_visit`·실시간 정책)가 한다.
    - **아뜰리에 마을과 개인 정원** (2026.12.26 사용자 지시, 0093·옵션 `villageEnabled`; 약속은 `js/hall-village-plan.js`, 방문자 흐름 `js/hall-village.js`, 집 `js/hall-village-homes.js`) — 정원 왼쪽 문 너머, 마을마다 집터 10곳. **처음에는 모두 빈터이고 자동으로 정하지 않는다** — 아뜰리에가 있는 회원도 빈 집터 앞에서 직접 고르며(들어오자마자 묻지 않는다), 한번 고르면 옮길 수 없다(카드에서 알림). 다 차면 다음 마을이 열린다.
      - **집 앞뜰**(꽃 4·덤불 1·나무 1)은 주인만 심고 가꾼다. 뜰이 좁아 덤불 .68·나무 .8 로 작게 그리고(`H.plants.fit`) 둘레 꾸밈은 `YARD` 표(js/hall-garden-ring.js)를 쓴다 — 간격을 바꾸면 둘을 함께 잰다. 물뿌리개는 내 뜰에 다가갈 때만 저절로 들린다. **마당 바닥은 모두 잔디다**(2026.12.27 사용자 지시 — 흙이 늘 보이면 가구를 놓을 때 예쁘지 않다): 심을 자리의 흙과 점선은 심을 때만 `land.showPlots` 가 보인다.
      - **마당 꾸미기** (2026.12.27 사용자 지시, 0099·옵션 `yardEnabled`; 약속은 `js/hall-yard-plan.js`, 화면 `js/hall-yard.js`, 자료 `js/hall-yard-data.js`): 내 마당에 멈춰 서면 "마당 꾸미기" 단추가 나온다. 소품은 12개까지, 집 색은 무료, 울타리·디딤돌은 열매로 종류마다 한 번이다. **같은 물건은 아뜰리에와 마당 가운데 한 곳에만 놓인다** — 사기·되팔기·두 곳의 저장이 같은 잠금 안에서 함께 센다. 마당은 닫힌 집도 모두에게 보이고 누구나 의자에 앉지만, 들어갈 수 없는 집은 누구의 것인지 알리지 않는다. **좋아요·순위·방문자 수는 만들지 않는다.** 꾸미는 중인지는 `atelier.arranging` 이 아니라 js/hall.js 의 `arranging()` 으로 묻고, 뒤로 가기와 방 옮기기는 저장이다. 물건을 더하면 약속 파일의 NEW·OUT 과 DB 를 함께 고친다. 마당용 세 종류(yard·fence·steps)는 숨은 보물에서 나오지 않는다. 시험: `&yard=0|mine|full`, `&noyard`, `Hall.mockYard(2)`.
      - **입구 꾸미기** (2026.12.27 사용자 지시, 0116): `house.gate` 는 없음(`none`)·꽃 아치(`arch`)가 무료이고 나무 대문·정낭·돌하르방·등불 기둥은 열매로 한 번 산다. 저장한 입구는 모두에게 보이고, 정한 적 없는 집은 주인에게만 꽃 아치가 보인다. 입구는 언제나 지나갈 수 있어야 하므로 가운데(`WAY` 1.1m)에 아무것도 두지 않고 `blocks` 를 바꾸지 않는다. **값은 21개 이상**이어야 한다(1~20개짜리는 보물과 깜짝 선물로 나온다). 시험: `&gate=none|arch|wood|jeongnang|hareubang|lamps|all|0`, `&nogate`.
      - **마을에 선물하기** (2026.12.27 사용자 지시, 0110·옵션 `villageGifts`; 약속은 `js/hall-commons-plan.js`, 자료 `js/hall-commons-data.js`, 화면 `js/hall-commons.js`): 마을마다 정해진 20자리(작은 것 11·큰 것 9)에 그 마을에 집이 있는 회원이 한 사람당 2개까지 놓는다. 빈자리 표시와 단추는 놓을 수 있는 회원에게만 보인다. 놓은 사람만 바꾸거나 거두고, 거두면 보관함으로 돌아온다. **같은 물건은 아뜰리에·마당·마을 가운데 한 곳에만 놓이며** 저장·되팔기가 같은 잠금 안에서 함께 센다. 이름은 집의 문패가 보이는 사람에게만 보이고, 아니면 까닭 없이 "이웃이 놓은 …"이다. **순위·합계·좋아요·알림은 만들지 않는다.** 자리의 크기와 물건 목록은 약속 파일의 `SPOTS`·`KEYS` 와 DB(`village_gift_size`, `atelier_items.commons`)가 같아야 한다. 시험: `&village=full&gifts=0|full`, `&nogifts`, `&fruit=200`, `Hall.mockGift(7, 'pinwheel')`.
      - 마당은 4.8×4.9m 이고 울타리가 집까지 감싼다(`YARD`). 집 옆은 걸을 수 있고 집 바로 뒤는 지나갈 수 없다. 집과 울타리가 막는 곳은 숫자로 적지 말고 `p.lots[i].blocks` 를 읽는다. 집 색·울타리·디딤돌은 `homes.style(i, house, soft)` 하나로만 바꾼다(null 은 처음 모습). 울타리는 1m 에 삼각형 200개 안팎으로 만든다.
      - **이름은 지금 들어갈 수 있는 사람에게만** 보이고, 못 들어가는 집은 까닭 없이 닫혀 있으며 식물 카드에도 이름이 없다.
      - 마을은 kind `garden`, 구역 101~ 이다. 방을 가릴 때 `room.village` 나 `garden.village` 를 함께 보고, 심을 자리·길은 `P.PLOTS` 가 아니라 `P.site(zone)` 으로 묻는다. 땅은 정원과 같은 `js/hall-garden-land.js` 가 만드는데, 정원의 난수 순서(`r()`)를 바꾸면 정원의 풀과 돌이 모두 옮겨지므로 마을만의 것은 조건으로 갈라 넣는다. 집터의 길막음은 `p.lots[i].blocks` 이고, 누구의 집인지는 `world.setLots` 로만 알린다(알기 전에는 빈터처럼 집도 길막음도 없다).
      - 놀이판·이젤·크리스마스트리·튜토리얼은 없고, 숨은 보물은 집터에 놓지 않는다. 시험: `?mock&garden&village=N|0|full&room=village`, `&nolot`, `&nolots`(마을 끔), `&guest`.
    - **놀러 가기 목록** (2026.12.26 사용자 승인; 화면 `js/hall-atelier-village.js`, 약속은 `js/hall-atelier-plan.js` "THE VILLAGE") — 지금 놀러 갈 수 있는 아뜰리에를 최대 40곳 모아 보인다. "모두"에게 연 곳(주인이 "보이지 않기"를 고르면 빠진다)과, 나를 팔로우하는 주인이 "팔로우하는 사람만"으로 연 곳(나에게만)이다. 마을이 생기기 전에 연 주인에게는 다음에 들어올 때 이미 보이고 있다고 한 번 알린다(`listed` 이고 `told` 가 아님). 공개 범위를 고르지 않은 회원에게는 꾸미고 "완료"한 뒤 한 번만 묻는다. 들어갈 수 있는지는 `atelier_may` 하나로만 정한다. 순서는 내가 팔로우하는 사람, 그다음 최근에 꾸민 순이며 **방문 수·인기·순위는 만들지 않는다.** 시험: `&village=0`, `&untold`(`&untold=old` 는 0082 이전), `&hidden`, `&novillage`.
    - **정원의 이웃집 3채와 푯말 2개는 없앴다** (2026.12.26 사용자 지시 — 다시 세우지 않는다): 정원 왼쪽 곁길에는 내 아뜰리에 나무만 남았다. `gardenPlan.lane()` 은 늘 null 이고 이웃은 아뜰리에 마을에 산다. 놀러 갈 곳의 목록은 메뉴 "아뜰리에 놀러 가기" 가 연다. 내 아뜰리에 나무 앞에 큰 물건을 두지 않는다.
    - **작가 방의 푯말** (2026.12.26 사용자 지시, `js/hall-atelier-sign.js`): 벽에 있던 작은 문을 없애고 선물 상자 옆에 "아뜰리에 가기" 푯말을 세웠다. 한 번 누르면 걸어가서 들어가고, 나오면 푯말 앞이다. 들어갈 수 있는 사람에게만 보이지만 **자리(`p.post`)는 모두에게 비워 둔다** — 걷는 길이 모두에게 같아야 한다. 자리는 `besideBox`(js/hall-world.js)가 그림과 창을 피해 정한다.
    - **선물 남기기** (2026.12.26 사용자 지시, 0091·옵션 `atelierGifts`): 놀러 간 아뜰리에의 문 바로 안쪽 왼쪽 벽 앞 작은 상자(`giftSpot`, js/hall-atelier-room.js)에 간식·고양이 간식·꾸미기 아이템·그림열매(1·3·5) 하나를 주인에게 남긴다. 규칙과 한도는 작가 방 상자와 같고 함께 세며, 다른 점은 "작품 3점" 대신 들어갈 수 있는지(`atelier_may`)를 서버가 보는 것뿐이다. 거절된 까닭은 알리지 않는다(`closed`). 주인이 있으면 바로, 없으면 다음 입장 때 카드로 받는다. 상자(`js/hall-giftbox.js`)와 창(`js/hall-gift.js`)은 작가 방과 함께 쓰므로 고치면 두 방 모두 확인한다. 상자 곁에서는 이 단추가 초대장·사진보다 먼저다. 시험: `?mock=0&garden=full&atelier=3&room=atelier-bot-0`, `&present=atelier`, `&noateliergift`, `Hall.mockPresent('bot-0','donut','atelier')`.
    - **초대장** (2026.12.26 사용자 지시; 화면 `js/hall-atelier-letters.js`, 약속은 `js/hall-atelier-plan.js` "LETTERS OF INVITATION"): 남의 아뜰리에에 "내 아뜰리에로 놀러 오세요"를 남긴다. 글은 쓸 수 없고, 받은 한 사람에게만 30일 동안 문이 열린다(공개 범위와 무관, 차단이 우선). 같은 사람에게 7일에 한 장, 하루 열 장이며 "나만"을 고르면 남긴 것을 모두 거둔다. 받은 카드는 입장할 때 **맨 마지막 순서**로 한 번 뜨고(`arrive`, js/hall.js — 저절로 뜨는 것을 새로 만들면 이 앞에 둔다), 미룬 것은 내 아뜰리에 문 곁 편지꽂이(문과 코르크판 사이, 가구를 둘 수 없는 자리)에 있다. 남이 치웠거나 답하지 않았다는 것은 보낸 사람에게 알리지 않는다. 손 인사 뒤의 "놀러 오세요"(`invite`)와는 다른 기능이다. 시험: `&mail`(`=seen`·`=many`·`=0`)·`&nomail`; `&letters` 는 실제 주소와 같은 뜻(본 것도 연다).
    - **나가는 문** (2026.12.27 사용자 지시로 바뀜): 아뜰리에에서 문·왼쪽 위 단추·뒤로 가기로 나가면 '어디로 갈까요?' 카드 하나로 묻는다(`askOut()`, js/hall.js — 새로 나가는 길을 만들면 이것을 부른다). 고를 곳은 내 아뜰리에에서는 **내 정원 · 우리 정원 · 전시실**, 남의 아뜰리에에서는 **○○님의 정원 · 우리 정원 · 전시실**이고 차례와 이름을 바꾸지 않는다(사용자 지시, `waysOut()`). 내 정원은 마을의 내 집 앞, ○○님의 정원은 마을의 그 집 앞이다 — 집이 없거나 마을에 보이지 않기로 한 주인이면 이름을 드러내지 않도록 빠진다(`village.seek`·`of`, 새 DB 요청은 마을 읽기뿐). 우리 정원은 언제나 구역 1의 내 아뜰리에 나무 문 앞, 전시실은 들어온 작가 방이나 메인 룸이다(다른 데서 왔으면 메인 룸). 갈 수 없는 곳은 빼고, 하나만 남으면 묻지 않는다. 메뉴·지도·목록에서 직접 고른 경우와 문이 닫혀 나가야 하는 경우(`goOut()`)는 묻지 않는다. 뒤로 가기 기록은 아뜰리에 안에서 두 칸이다: 한 번은 카드, 한 번 더는 왔던 곳(`wayOut()`). 카드용 칸(`latch`)은 들어올 때 미리 넣는다 — 뒤로 가기를 누른 순간에 넣으면 브라우저가 건너뛸 수 있다. 아뜰리에끼리 옮길 때는 기억(`came`)이 바뀌지 않는다. 문 앞에 섰을 때 나오는 단추는 없다.
    - **폴라로이드** — 저장하는 것은 그림이 아니라 **장면의 숫자(약 250바이트)**이고 각자의 화면이 다시 그린다. 회원이 다른 그림을 퍼뜨릴 수 없게 하려는 것이니 이미지 업로드 방식으로 바꾸지 않는다. 최근 12장이 벽에, 나머지는 앨범에 있고 주인과 찍힌 사람이 뗄 수 있다. 벽에 걸면 찍힌 사람의 이름과 날짜가 방문자에게 보인다.
    - 단추는 한 줄에 최대 3개이고, 아뜰리에 안에서는 한 자리를 "꾸미기"·"사진 찍기"를 위해 비워 둔다(`offers`, js/hall.js — 간식이 있으면 선물 단추가 그 자리를 양보한다). 시험: `?mock=2&garden=full&atelier=3&room=atelier`(`=2…5`·`=full`), 남의 방 `&room=atelier-bot-0`(bot-1 은 닫힘).
  - **우리의 정원** (2026.12.24 사용자 승인, `js/hall-garden*.js`·`js/hall-plants*.js`·`css/hall-garden.css`; 파일별 약속은 `js/hall-garden-plan.js` 머리 주석) — 서로 다른 그림 `gardenWorks`(5)점 앞에 `gardenSeconds`(5)초씩 머물면 몸이 물감으로 차고, 메인 룸의 아치문으로 나가 정원에 새싹을 심거나 내 식물을 한 단계 키운다. 붓고 나면 몸은 크림색이 되고 같은 그림의 색도 다시 받는다. **정원이 켜져 있으면 몸의 색은 조각이불이 아니라 물감 물결이고, 예전에 모은 조각이불 색은 지우지 않고 그대로 저장해 둔다**(`garden.quilt`, hall.js `keep()`) — 옵션을 끄면 되돌아온다.
    - 식물 20종은 색에 따라 정해지고(다 자랄 때까지 비밀) 모양은 `seed` 와 색만으로 정해져 모두에게 같다. 첫 식물은 작은 꽃. 시들지 않으며 남의 식물은 키우거나 옮기거나 없앨 수 없다. 구역의 자리·꽃자리·나무 자리(나무+큰 나무 11개 중 9개, 0072) 가운데 하나라도 5분의 4 차면 다음 구역이 열린다.
    - **내 식물 지도** (2026.12.25 사용자 승인, `js/hall-garden-map.js`): "내 식물 찾기" 를 누르면 위에서 본 정원 지도가 열리고, 식물을 골라 "여기로 가기" 로 걸어간다(다른 구역이면 옮긴 뒤). 식물이 하나뿐이면 지도 없이 바로 간다. **차례로 둘러보기**는 지도 안 단추로 시작하며 — 아직 안 가 본 가장 가까운 것부터, 이 구역을 다 보면 다음 구역 — 그동안 큰 단추는 "다음 식물 2/8", 모서리의 작은 단추가 지도다. 그림은 `PLOTS`·길과 `Hall.gardenLand.plan` 의 숫자로 그려 자리를 바꾸면 따라 바뀐다. 다 자라기 전 종류는 지도에서도 비밀이고 남의 식물은 없다. 지도도 `garden.isOpen`·`garden.close()` 에 들어 있어 뒤로 가기 한 칸을 식물 카드와 함께 쓴다.
    - **내 식물 앞에 도착하면** (`beside`·`mark`, js/hall-garden.js): 옆에서 캐릭터와 식물을 함께 담는다 — 뒤에서 보면 캐릭터 머리가 식물을 가린다(고친 까닭). 새싹 표시는 캔버스 위의 DOM 이라 무엇에도 가리지 않고 멀어도 같은 크기다. 서는 자리를 정하는 `beside` 는 물 주기와 함께 쓰며 벤치에 앉게 되는 자리를 피한다. 내 식물 목록은 60초 기억한다.
    - **서버가 정한다**: 공개 작품인지·간격·한 번에 한 번씩인지·자리가 비었는지를 `garden_collect`·`garden_water` 가 검사하고, 물감 소진과 성장은 한 트랜잭션이다. 거절되거나 끊기면 물감은 그대로 남는다.
    - **이름은 식물 카드와 나무 팻말에만** 보인다(인형 위에는 여전히 없음). 비공개·삭제된 작품은 카드에서만 빠지고 성장은 유지된다. 계정을 지우면 그 식물도 사라진다.
    - **그림열매** (2026.12.25 사용자 지시, `js/hall-garden-fruits.js` — 규칙은 0069 머리 주석) — **다 자란 내 식물에만 열리고, 따도 식물은 그대로이며 `gardenFruitHours`(24)시간 뒤 다시 열린다**: 작은 꽃 1, 큰 꽃·덤불 2, 나무 3, 큰 나무 5개. 안 따도 시들지 않지만 한 번 분만 쌓인다. **열매를 다 딴 식물에 가득 찬 물감을 주면 바로 다시 열린다**(2026.12.25 사용자 지시, 0072·옵션 `gardenFruitRefill` — 새 식물을 심지 않고도 물감을 쓸 곳; 모양·색·담긴 그림은 그대로, 0076 전에는 열매가 남아 있으면 물감을 받지 않는다). 하루(24시간)에 `gardenFruitDaily`(40)개까지 따고, 넘친 몫은 식물에 남는다. 카드의 "열매 따기"나 지도의 "이 구역 열매 모두 따기"로 딴다. 하루치 아이템을 다 받은 뒤의 게임과 가구 되팔기에서도 생긴다(0071). 쓰는 곳은 아뜰리에 가구와 **작가 방 선물 상자**(1·3·5개, 하루 `gardenFruitGiftDaily` 10개; 관리자는 제한도 없고 줄지도 않는다, 0073) 둘뿐이다. **실제 돈으로 살 수 없고, 순위도 없다.** 누를 때마다 표(uuid)를 만들어 두 번 눌러도 한 번만 처리된다. 시험: `?mock&garden=full&room=garden&fruit=12`, `&nofruit`. 곁(1.9m)에 있는 회원에게도 '선물하기'로 1·3·5개를 줄 수 있다(2026.12.27 사용자 지시, 0109): 작가가 아니어도 되고 하루 한도는 모든 열매 선물과 함께 세며 알림은 보내지 않는다. 시험: `&nofruitnear`, `Hall.mockPresent('bot-0', 'fruit', 'near', 5)`.
    - **그림열매 첫 선물** (2026.12.27 사용자 지시, 0100) — 아직 받은 적 없는 모든 회원이 전시장에 들어올 때 계정마다 한 번 받는다. 카드는 가입 선물·크리스마스·받은 선물 카드가 뜨면 함께 싣고(`fruitCard`, js/hall.js), 아무 카드도 없을 때만 따로 한 장이다 — 새로 저절로 뜨는 선물 카드를 만들면 `fruitCard()` 를 함께 넘긴다. 시험: `&fruitgift[=N]`.
    - **활동 레벨** (2026.12.27 사용자 승인, 0101; 자료 `js/hall-activity-data.js`, 화면 `js/hall-activity.js`, 규칙은 SQL 머리 주석) — 전시장과 정원에서 한 일에 점수가 쌓여 50점마다 레벨이 오르고 그림열매 10개. 본인만 보며 내려가지 않는다. **순위·비교·연속 출석·할 일 목록·푸시·알림 종은 넣지 않는다.** 점수는 서버가 이미 확인하는 행동을 표의 트리거로만 세고, 트리거의 예외 처리를 빼지 않는다(점수 때문에 물 주기나 게임이 실패하면 안 된다). **열매를 트리거에서 주지 않는다** — 교착이 난다. 간식을 나눠 먹으면 내준 사람만 점수를 받는다(받은 쪽은 서버에 기록이 없다). 시험: `&activity=up`, `&noactivity`, `Hall.mockPoints(60)`.
    - **깜짝 선물 상자** (2026.12.27 사용자 승인, 0114·옵션 `stayGifts`; `js/hall-stay.js`): 전시장에서 무언가 한 시간이 하루(한국 날짜) `stayMinutes` 분이면 그림열매 `stayFruits` 개, 두 배면 꾸미기나 아뜰리에 소품 하나. 시간은 서버가 알림의 간격으로 세고, 얻은 상자는 열 때까지 기다린다. **남은 시간·막대·목록·연속 출석·푸시는 만들지 않고, 손님에게 약속하지 않는다.** 상자는 나에게만 보이고 길 찾기와 사진에 들어가지 않는다. 시험: `?mock&garden&stay=20|40`, `&nostay`, `&staylost`, `Hall.mockStay(20)`, `Hall.stay.BEAT = 5`.
    - **물감은 언제나, 줄 때마다 무언가 남는다** (2026.12.25 사용자 지시, 0076; 약속은 `js/hall-garden-plan.js` "TENDING", 그림은 `js/hall-garden-ring.js`): 다 자란 내 식물은 열매가 달려 있어도, 하루치를 다 땄어도 물감을 받는다. 줄 때마다 그 그림들의 색으로 들꽃 한 송이(최대 12, 그 뒤는 오래된 자리부터 새 색)가 남고 3번 조약돌·12번 나비·20번 새집·35번 꽃잎이 더해진다. 모두에게 같고 메시지·DB 요청이 늘지 않는다. 구역 전체가 드로 콜 3이며, 꽃 자리 사이가 0.89m 뿐이라 꾸밈은 반지름 0.45m 를 넘기지 않는다. 카드에는 횟수·들꽃·다음에 생기는 것 한 줄만 보인다 — 레벨·막대로 바꾸지 않고, 남의 식물에는 재촉하는 말을 넣지 않는다. 물 준 뒤의 말은 `H.gardenUi.words.poured` 한 곳. 시험: `&tended=N`·`&notend`.
    - **화분에 옮겨 담기** (2026.12.27 사용자 지시, 0113·옵션 `gardenPots`; 약속은 `js/hall-garden-plan.js` "POTS", 화면 `js/hall-garden-pots.js`): 내 식물만 화분에 담아 보관함(`gardenPotsMax`)에 두고 크기가 맞는 빈자리에 물감 없이 다시 심는다. 자란 정도·색·모양·담긴 그림·들꽃은 그대로이고 열매는 처음부터 익는다. 담긴 식물은 zone·plot 이 null 이므로 **식물을 세는 새 SQL 은 자리로 세거나 `potted_at is null` 을 확인한다.** 한 번 열린 구역은 닫히지 않는다(`garden_opened`). 없애기는 보관함에서만 두 번 묻는다. 시험: `&pots=N`, `&nopots`, `Hall.mockPot(id[, zone, plot])`.
    - **만들지 않기로 한 것(사용자 지시)**: 정원 안의 개인 구역(개인 정원은 아뜰리에 마을의 내 집 앞뜰 하나뿐이다), 도감, 식물 이름 짓기, 경험치·레벨(위의 활동 레벨만 예외), 남의 식물 키우기, 출석 보상·일일 미션, 순위·경쟁, 실제 돈이 드는 재화·상점(그림열매는 2026.12.25 에 사용자가 따로 정한 예외), 시들기, 정원 푸시 알림. 정원이 감상보다 중요한 게임이 되지 않게 한다.
    - **작가 방 문과 이젤** (2026.12.26 사용자 지시, `js/hall-garden-plan.js` "THE WAY TO THE ARTISTS' ROOMS"): 구역 1의 전시장 양옆 아치는 작가 방 문이고, 각 문의 바로 바깥쪽, 전시장 앞면 이젤(`js/hall-garden-easels.js`, 드로 콜 4)에 그 방 작가의 그림이 한 점씩 선다. 작가는 메인 룸 정면의 두 명 다음 두 명이고 그림과 함께 매시간 바뀐다(모두에게 같다). 전시장 앞은 판석 앞마당(`YARD`)이라 벤치나 큰 물건을 두지 않는다. 이젤 그림도 실내처럼 감상하되 ‹ › 는 없다. **내 앞의 그림은 `actors.me.art` 가 아니라 `gazing()` 으로 묻는다.** **정원에서 들어간 작가의 방에서 나오면 정원이다**(2026.12.26 사용자 지시): 다른 작가 방과 아뜰리에를 거쳐도 메인 룸이나 정원에 들어갈 때까지 방의 문·왼쪽 위 문 단추·뒤로 가기가 모두 정원으로 가고, 들어갔던 쪽 아치 앞에 선다(`trail`·`outside()`, js/hall.js; 방 기록은 최대 두 칸). 문의 자리·색·`door.id` 는 모두에게 같아야 하므로 바꾸지 않고 `door.to` 와 이름만 이 브라우저에서 바꾼다(고양이는 `world.doorTo`). **앞면의 문은 가운데 메인 룸이 가장 크다**(2026.12.27 사용자 지시, `frontOf`, js/hall-garden-land.js: 가운데 2.6×3.35m, 양옆 2.1×2.5m) — 막는 자리와 고양이 길은 크기와 무관하게 그대로다.
    - **입구 앞은 비워 둔다** (2026.12.26 사용자 지시): x −6…6, z 7…12.7 에는 나무·이젤·큰 물건을 두지 않는다 — 처음 화면에서 길·가운데 꽃밭·바다가 한눈에 보여야 한다. 심을 자리는 번호·크기·순서를 바꾸지 않고 **좌표만** 옮길 수 있다(식물은 번호로 `PLOTS` 에서 자리를 읽는다). 옮기면 새 번호의 DB 업데이트로 `garden_plots`·`garden_plants` 의 x, z 도 맞춘다. 놀이판 5개는 정원 가운데 둥근 길 둘레(5m 안)에 모아 둔다(2026.12.26 사용자 지시 — 다시 길가로 흩지 않는다); 쉬운 게임이 문에서 가깝다.
    - **제주 풍경** (2026.12.26 사용자 승인): 옆 문의 정낭(`jeongnang` — 길이 없으면 막대를 걸친다)과 돌담 곁 방사탑 2개(`THINGS` 의 `tower`)는 `js/hall-garden-land.js` 에서 기존 메시에 합쳐 그린다. 테우와 해녀는 `js/hall-ships.js` 의 바다 셰이더 안에 있어 전시장 창밖에도 나온다. 해녀는 표정이 없고 드물게 나온다. 시험: `boats.call(4, x)`·`boats.surface(x, low)`.
    - **하늘과 바다** (2026.12.25 사용자 지시): 그림(`hall/sea.webp`) 속 구름은 하늘 셰이더에서 흐르고 녹았다 뭉치며, 그 앞에 모양이 바뀌는 구름 9개(`js/hall-clouds.js`, 하나가 공 22개 — 보이는 것마다 드로 콜 1)가 떠 있다. 정원에 들어간 지 1~2분 뒤, 그다음부터는 1분 반~4분에 한 번(너무 흔하지 않게 — 사용자 지시; `FIRST`·`AGAIN`) 보고 있는 쪽의 구름 하나가 동물 7가지(토끼·고양이·곰·강아지·고래·코끼리·오리) 중 하나가 되어 12초쯤 머물다 돌아간다. 동물은 `ANIMALS` 에 공의 자리로 적는다. 배 다섯 가지(`js/hall-ships.js`)는 정원 바다와 전시장 창밖 바다를 셰이더 안에서 지나간다(드로 콜·받는 파일 0). 모두 각자의 화면에서 무작위라 메시지·DB 요청이 없고, 동작 줄이기 설정이면 멈춰 있다. 시험: `__hall.world.debug.plan.land.heaps.turn('whale')`·`.boats.call(0, 0)`.
    - **달라지는 하늘** (2026.12.27 사용자 지시; 차례와 파일별 일은 `js/hall-sky-plan.js` 머리 주석, 색은 `js/hall-sky-paint.js`): 맑음 사이로 꽃잎 → 여우비(2분 반) → 무지개 → 노을 → 별밤 → 새벽이 50분에 한 바퀴 돈다. **시각만으로 정하므로 모두에게 같고 메시지·DB 요청이 없다.** 밤에도 모든 것이 보여야 하고(`DARKEST`), 흐리기만 한 날은 만들지 않는다.
      - 저녁과 밤의 색은 다 그린 화면 위에 덮개 한 장으로 입힌다(`TINT_AT`). **이젤 그림은 그 뒤에 그려 작품 색을 바꾸지 않고, 전시실 안은 밝기를 바꾸지 않는다.** 투명한 것은 덮개를 받지 않는다. 맑을 때의 그림은 화소까지 예전 그대로여야 한다.
      - **마당 등불** (`js/hall-sky-lamps.js`): 빛나는 물건과 그 자리는 `Hall.yardLamps`(js/hall-yard-things.js) 한 곳에 적는다. 등을 품은 물건만 넣는다. 등이 몇 개든 드로 콜은 2다.
      - 하늘이 바뀌면 정원·마을에서만 한 줄로 알린다(`skyNews`, js/hall.js): 같은 말은 세 번까지, 다른 일을 하는 중이면 넘어간다. 창이나 푸시로 바꾸지 않는다. 소리는 없다.
      - 하늘을 칠하는 파일이 없거나 옛 정원 파일과 섞이면 맑은 날로 둔다 — 지금 하늘이 있는지는 `H.sky.on` 이 아니라 `world.sky` 로 묻는다.
      - 시험: `?mock&garden&room=garden&sky=stars`(`clear`·`petals`·`rain`·`bow`·`dusk`·`dawn`, `fast` 는 2분에 한 바퀴), `&nosky`.
    - 시험: `?mock&garden`(물감 4/5), `&garden=full`(70자리 만개와 2구역), `&poor`(첫 식물), `&guest`. 정원의 그리기는 휴대폰 화면에서 놀이판 다섯 개를 넣은 뒤 휴대폰 첫 화면에서 60회·15만 삼각형으로(2026.12.26) 메인 룸보다 무겁다 — 더 넣기 전에 잰다.
  - **아래쪽 안내 글은 세로 휴대폰에서 한 줄짜리 얇은 띠다** (2026.12.24 사용자 지시 — 화면을 크게 가렸다). 늘 하는 안내는 5초 뒤 사라지고 같은 말은 세 번까지만 나온다(`known3`, `.hall-hint.idle`); 새 소식은 제 시간 동안 보인다. 새 문구는 짧게 쓴다.
  - **간식 효과** (2026.12.26 사용자 지시로 5분 동안, `js/hall-treats.js`·`hall-treat-models.js`·`hall-magic.js`) — 간식을 절반(8초; 한 번은 16초, `H.MEAL`) 넘게 먹으면 `hallTreatSeconds`(300초) 동안 두 가지가 함께 있다: **모습**(간식마다 다름, `LOOK` 표의 열네 가지 — 꽃길·아기 고양이·작아지기·둥둥 구름 등)과 **힘**(종류로 정해짐, 아래). 모습은 보기에만 즐겁다 — 걷는 속도·옷 색·얼굴·부딪힘은 바뀌지 않는다. 아이스크림의 눈꽃 발자국은 흰 눈꽃에 진한 파란 테두리다(연하게 바꾸지 않는다). 처음 1분 뒤에는 소리와 튀는 것이 드물어지고 끝 10초에 잦아든다. 크기와 높이는 인형 바깥(`shape`, hall-actors.js)에서 바꾸고, 손발 자리가 중요한 동작(물 주기·쓰다듬기·꽃·옷장)은 원래 크기로 한다. **함께 먹은 두 사람을 잇는 리본은 없앴다**(2026.12.26 사용자 지시 — 다시 넣지 않는다). 메시지는 늘리지 않는다: 늦게 온 사람에게는 이미 보내는 인사에 `e`(간식·함께 먹은 간식·남은 초·짝)만 덧붙인다. 새로고침은 `sessionStorage` `weavo.hall.treat` 로 잇는다. 간식을 더하면 `LOOK` 에 한 줄을 넣는다. 시험: `?mock=1`, `Hall.mockMagic('bot-0', 'candy')`.
  - **간식의 힘** (2026.12.26 사용자 지시, `js/hall-treasure.js` — 규칙은 그 파일 머리 주석) — 효과가 보이는 동안 음료는 물감을 2배로 빨리, 과자·빵·과일은 숨은 보물, 단것은 물 한 번에 두 단계(다 자란 식물은 들꽃 두 송이). 힘은 서버가 주고 화면은 `H.powers.has()` 로만 묻는다. 보물은 먹은 사람에게만 보이고 1m 안에 가면 저절로 열린다. **화살표·남은 개수·놓쳤다는 말·미션은 넣지 않는다.** 내용은 열매 60·꾸미기 25·아뜰리에 소품 15%이며 간식은 나오지 않는다. 나눠 먹으면 둘 다 하나 더, 같은 자리에서 각자 찾는다. 시험: `?mock&garden`, `&treat=초`, `&find=fruit|item|atelier`, `&day0=N`, `&nopower`.
  - **꽃** — 작품 앞에 꽃을 놓으면 `hallFlowerHours`(24)시간 피어 있다가 사라지고, 개수는 계속 쌓여 **작가 본인에게만** 보인다(라이트박스·프로필). 작가에게 알림(`flower`)이 가되 같은 사람이 10분 안에 여러 점에 놓으면 한 번만 간다. `hall_flowers` 의 행은 시들어도 지우지 않는다 — 받은 꽃 수의 근거다.
  - **실시간** — 로그인한 사람만 서로 보인다. 채널은 방마다 `hall:<방>:<번호>` 의 **비공개** 채널이고 `realtime.messages` 정책이 참가를 판정한다. **메시지는 움직임이 바뀔 때만 보내고 그 사이는 받는 쪽이 이어서 움직인다**(그림 앞까지 걷기는 경로째 한 건; 조이스틱은 짐작하지 않고 **걸은 길을 0.25~0.4초 모아 시각과 함께 한 건으로 보내면 받는 쪽이 그대로 재생한다** — `js/hall-trail.js`, 2026.12.24; 메시지가 모자라면 틀린 곳이 아니라 더 늦게 보인다). 받는 쪽 인형은 끌려오지 않고 **제 발로 따라 걷는다**(`movePeer`, hall-actors.js — 미끄러짐·순간 이동 0; 4m 넘게 어긋날 때만 작아졌다 커지며 옮긴다). Realtime 은 보낸 수 × 받는 사람 수로 세므로(Pro 월 500만) 매 프레임 위치를 보내는 방식으로 바꾸지 않는다. **사용량 상한은 방이 아니라 전시장 전체 하나다**(`hallPerMinute` 720건/분을 안에 있는 사람이 똑같이 나눈다; 인원은 모두가 들어가 있는 `hall:main-0:1` 채널의 Presence 로 센다 — 기존 SQL 정책이 허용하는 이름이라 SQL 이 필요 없다). 새로 들어온 사람은 Presence(최대 3초 늦음)보다 먼저 `h` 표시가 붙은 인사 한 건으로 보이고, 망이 돌아오면(`online`) 바로 다시 붙는다. **전시장에서는 이름이 보이지 않는다**(2026.12.24 사용자 지시 — 남의 눈을 신경 쓰지 않고 편하게 감상하는 곳이다). 사람은 몸 색과 아이템으로만 구분되고, 안내 문구도 이름 없이 쓴다. **이름이 잠깐 보이는 때는 아래 '손 인사와 이름' 의 두 경우뿐이다.** 예외 하나 — **관리자**는 왼쪽 위 인원 표시(좁은 화면은 메뉴의 "누가 있는지 보기")를 누르면 전시장 전체에 있는 로그인 회원의 사진·이름·있는 방을 본다(2026.12.25 사용자 지시, `panels.people`·`net.whereabouts`; 개인정보처리방침에 적어 두었다 — 범위를 넓히면 그 문구도 고친다). 회원을 누르면 프로필이 아니라 그 회원의 약 2m 곁으로 바로 간다(2026.12.27 사용자 지시, `js/hall-seek.js`): 방이 보이기 전에 자리를 정하고, 한 번만 옮기며 따라다니지 않는다. 어디 있는지 모르는 회원(남의 아뜰리에·이동 중)에게는 갈 수 없고, 상대에게는 알리지 않는다. 시험은 `Hall.mockAway('bot-41', 방)`. 누가 어디 있는지는 아무도 말하지 않는다: 창이 열려 있는 동안 15초마다 방마다 잠깐 들여다보고 닫는다(보이지 않고 남에게 메시지가 가지 않는다). 남의 아뜰리에는 들여다보지 않아 "아뜰리에에 있거나 방을 옮기는 중" 으로 나온다. 시험 `?mock=3&admin`. SQL 미적용·공유 끔·비로그인은 혼자 보기로 그대로 동작한다. 받은 메시지는 **다른 회원의 브라우저가 쓴 것**이라 모양과 크기를 검사하고, 아이템·꽃은 DB 함수만 옮긴다. `realtime.messages` 정책의 `extension` 에 `'persistence'` 를 넣지 않는다(회원이 메시지를 DB 에 쌓을 수 있게 된다). 사용량(가상 시계로 20분씩 재어 매일 1시간으로 환산, 쉬지 않고 걸을 때): 2명 11.8%, 10명 한 방 26.6%, 두 명씩 다섯 방 27.2%, 12명 27.1%, 20명 다섯 방 28.3% — `hallPerMinute` 를 올리면 거의 비례해 늘어난다.
  - **손님에서 회원으로** (2026.12.26 사용자 지시, `js/guest.js` — 규칙은 그 파일 머리 주석, 모든 페이지에서 `auth.js` 바로 뒤에 읽는다)
    - **앱 안 브라우저**: Google 은 카카오톡·인스타그램 등의 안에서 로그인을 막는다. 거기서 "Google로 계속하기" 를 누르면 바깥 브라우저로 여는 창이 뜬다. **알려진 앱 이름만** 잡고 Weavo 앱(`WeavoApp`·`WeavoAppBridge`)은 제외하며, Google 을 누를 때만 나온다. 맡아 둔 선물·정원 물감·하려던 일은 `?keep=` 으로 따라가고, 누구나 쓸 수 있는 주소이므로 읽을 때 모두 검사한다.
    - **게임 선물 맡아 두기**: 손님이 한 판을 끝내면 꾸미기 아이템 하나(특별 제외)를 이 브라우저에 맡아 두고 가입하면 준다. 계정마다 한 번, 서버가 정한다. 로그인한 적이 있는 브라우저(`weavo.guest.member`)에는 약속하지 않는다. 전시장에서는 가입 선물과 한 카드로 온다. 이 카드에는 그림열매 첫 선물도 한 줄로 알리는데(2026.12.27, `itemRewardWelcomeFruits`) 서버가 정말 주는 조건일 때만, 옵션 `fruitWelcome` 의 개수로 나온다. 한 판마다 서로 다른 것이 하나씩, 최대 `guestGiftMax` 개까지 늘고 가입하면 모두 받는다(2026.12.27, 0104) — 계정마다 한 번이고 개수와 종류는 서버가 정한다. 시험: `?mock&kept=5`(`&gift&fruitgift`).
    - **새싹 예약**: 정원이 켜져 있으면 색 세 점 카드 대신, 손님의 물감이 가득 찬 뒤 조용할 때 한 번 "내 이름으로 새싹을 심을까요?" 를 묻는다. 돌아오면 누른 자리(차 있으면 가까운 자리)에 저절로 심는다(`garden.resume(want)`).
    - **가입 효과**: 권유마다 본 횟수·누른 횟수·가입 수를 날짜별 숫자로만 센다. 새 권유를 만들면 `js/guest.js` 의 `KINDS`, 0090 의 `join_kind`(새 번호 파일로), 문구 `adminJoin_<종류>` 를 함께 더한다.
  - **로그인 권유 — 둘러보기는 열어 두고, 무언가 하고 싶어진 그 자리에서 권한다** (2026.12.24 사용자 승인; 카드는 `js/hall-join.js`·`css/hall-join.css`, 언제 띄울지는 `js/hall.js` 의 `ask`·`mayView`·`dyed`). 카드가 뜨는 때: ⓐ 꽃 놓기(그 그림이 담긴 카드) ⓑ 크게 보기 `hallGuestViews`(3)점을 본 다음 그림 — 이미 본 그림은 계속 열린다(이 브라우저의 `weavo.hall.guest` 가 기억) ⓒ 그림 세 점의 색을 받았을 때 **딱 한 번**, 인형이 앞을 보고 선 채로 ⓓ 메뉴의 잠긴 "내 간식"·"고양이 간식" ⓔ 옷장의 로그인·프로필 사진 단추 ⓕ 위쪽 작은 "로그인" 단추. **들어오자마자 뜨는 창이나 되풀이되는 창은 만들지 않는다.** **앱 안(`WeavoAppBridge`)에서는 크게 보기를 막지 않고 한 번 권하기만 한다** — 애플 심사 규정 5.1.1(v): 계정이 필요 없는 기능은 로그인 없이 쓸 수 있어야 한다. 전시장 밖의 작품 페이지는 그대로 열려 있다. 크게 보기·옷장 위에 뜬 카드는 뒤로 가기 한 칸을 따로 가져, 뒤로 가면 카드만 닫힌다. 선물 문구는 `hallWelcomeGift` 가 켜져 있을 때만 나온다 — 받을 수 없는 것을 약속하지 않는다.
  - **튜토리얼 — 직접 해 보며 배운다** (2026.12.25 사용자 승인, `js/hall-guide.js`·`css/hall-guide.css`; 약속과 규칙은 그 파일 머리 주석). 한 번에 한 가지를 손가락으로 가리키고, 해내면 칭찬하고 다음으로 간다. 전시장 편 8단계(걷기·둘러보기·색 담기·크게 보고 옷 무늬·벤치·꽃·옷장·메뉴)와 정원 편 5단계. 20초 헤매면 "대신 보여 주기", 할 수 없는 단계는 설명으로 넘어간다.
    - **묻는 것은 기록이 없는 사람에게 한 번뿐이다**(정원 편은 내 식물이 없을 때). `?artwork=`·`?closet`·로그인하고 돌아온 때에는 묻지 않는다. 답은 이 브라우저의 `weavo.hall.guide` 에만 남고 DB 요청은 없다.
    - **연습으로 꽃을 놓거나 심게 하지 않는다**(`guide.takes`) — 되돌릴 수 없고 작가에게 알림이 간다. 하는 동안에는 로그인 권유·선물 카드·정원 첫 말풍선·놀이판 시작 단추가 기다린다(`guide.on`) — **저절로 뜨는 것을 새로 만들면 `calm()` 이나 `guide.on` 을 거치게 한다.**
    - 시험: `?mock=0&new&garden`(기록 없는 회원), `&guest`, `&room=garden`.
  - **로그인하면 하던 곳으로** (2026.12.24, `js/auth.js` 의 `signInTrip`). 로그인은 언제나 홈으로 돌아온다(Supabase 허용 주소). 돌아오고 싶은 페이지는 `window.signInReturn = () => ({ to, want })` 를 두면 되고, 지금은 전시장만 쓴다 — 떠나기 전에 표(`weavoSignInTicket`: 이 탭의 sessionStorage, 앱은 localStorage, 30분)를 남기고, 홈은 표를 보면 아무것도 읽거나 쓰기 전에 크림색 덮개(`.signin-cover`)를 덮고 `to` 로 넘긴다. 전시장은 보던 그림 앞에서 하려던 일(`want` — 꽃·크게 보기·간식 주머니·옷장)을 **한 번** 이어서 한다. 취소하면 표를 지우고 하려던 일 없이 돌아오고, 처음 가입하는 사람은 가입 창을 마친 뒤(`window.onProfileSaved`) 이어진다. 표는 사람을 **한 번만** 옮긴다(`step` 의 `sent` → `here` — 빼면 페이지끼리 되풀이해 넘긴다). 떠나는 홈의 `authReady` 는 8초 안에 떠나지 못했을 때만 이어서 끝나므로, 홈에서 개인 데이터를 읽거나 쓰는 코드는 반드시 `authReady` 뒤에 둔다. `SIGN_IN_ANSWER`(js/supabase-client.js)는 `createClient()` 보다 먼저 읽어야 하고, PKCE 로 바꾸면 `?code=` 도 보게 고친다. 카드는 `fit()` 이 실제로 재서 `data-fit` 단계로 덜어 낸다 — 사용자의 글자 크기는 미디어 쿼리가 모른다. 옷 카드의 자리는 `world.closeUp` 의 계산과 짝이라 함께 고친다.
  - **첫 선물과 로그인 전에 모은 색** (2026.12.24, `supabase/updates/0060_hall_welcome.sql`·`js/hall-data.js`). 선물은 계정마다 한 번이라 **이미 가입한 회원도 다음에 전시장에 들어올 때 한 번** 받는다. 로그인 전에 모은 색은 전시장에서 로그인하고 돌아왔을 때(`loadMine({ bring: true })`) 계정의 색 뒤에 이어지고, 옷을 저장한 적이 없는 계정은 언제나 가져간다. 사용자 이름이나 국가가 없는(가입을 마치지 않은) 계정은 손님처럼 다룬다. **`me.username` 이 비었다고 가입 미완료로 보지 않는다** — 세션이 갱신될 때마다 잠깐 비므로 `me.memberType` 까지 함께 본다(`standing()`). 시험 주소는 `?mock&gift`.
  - **소리** (`hall-sound.js`·`hall-bites.js`) — 잔잔한 음악과 파도는 7.5초 조각 파일(`hall/music-part01~24.m4a`, `waves-part01~09.m4a`, 합계 2.8MB)이라 듣는 만큼만 받는다. 다시 만들 때는 `node tools/hall-music.js` 뒤에 `hall-sound.js` 의 `FILES_V` 를 올린다. 걷기·앉기·꽃·간식(20종마다 다름)·고양이 소리는 파일 없이 그 자리에서 만든다.
  - **디자인** — 사용자 지시: 사무적인 단추가 아니라 인형과 방에 어울리게 **귀엽고 사랑스럽게**, 방은 **따뜻하지만 환하고 밝게(칙칙하면 안 된다)**. 단추·카드·색·글꼴은 사이트 공통 부품(`css/kit.css`, 아래 '사이트 전체의 모양')을 쓰고 전시장만의 것은 `css/hall*.css` 에 둔다. 위쪽 막대는 세 부분(`.hall-side`·`.hall-now`·`.hall-side`)이 폭을 나눠 가져 서로 겹치지 않는다 — 여기에 `position:absolute` 로 단추를 얹지 않는다. **상황에 따라 나타나는 단추(간식 먹기·나누기, 쓰다듬기, 고양이 간식 주기)는 화면 아래 가운데, 내 인형 바로 밑의 `.hall-can` 에 스티커로 나란히 둔다**(2026.12.24 사용자 지시 — 구석의 꽃 단추 위에 쌓던 때는 눈에 띄지 않았다). 크기는 2026.12.27 사용자 지시로 절반(휴대폰 80×66px)으로 줄였다 — 화면과 캐릭터를 가리지 않게 다시 키우지 않는다. 멈춰 섰을 때만 나오고, 나와 있는 동안 늘 하는 안내 글은 숨고 새 소식만 보인다(세로 휴대폰은 조이스틱과 꽃 단추 사이, 그 밖에는 단추 위). 고양이가 단추에 가려질 자리면 화면이 그만큼 위로 올라간다(`world.follow` 의 `keep`, 안내 글 높이는 CSS 의 `--over`).
  - **작은 휴대폰에서도 아이폰과 같은 크기** (2026.12.24 사용자 지시) — 안드로이드 폰은 "화면 크게" 설정에 따라 폭이 320~360px 로 잡혀 같은 단추가 더 크게 보이고 인원 표시가 자리가 없어 숨었다. `{en,ko}/hall.html` 머리의 스크립트가 세로 화면의 폭이 390px 보다 좁으면 viewport 를 390 으로 두고 축소한다(페이지가 다 열린 뒤 0.7초까지 배율을 고정했다가 풀고 한 번 더 확인한다 — 브라우저가 느린 새로고침이나 회전 뒤 예전 배율을 되살려 오른쪽이 잘렸다). 앱은 휴대폰 글자 크기(1.3배 등)를 웹 글자에 곱하므로, 전시장의 **단추·막대·안내 글**만 `--tx` 로 되돌린다(`fitLetters`, js/hall.js — "Weavo" 의 폭을 재어 배율을 안다). 카드·메뉴·벽글처럼 읽는 글은 사용자 설정대로 커진다(7절). 새 단추 글자 크기는 `calc(17px * var(--tx))` 꼴로 쓴다.
  - **휴대폰·안드로이드** — 화면은 캔버스 하나와 처음부터 제 레이어인 단추들뿐이고, 가만히 있을 때는 절반 속도로 그리고 그림을 크게 보는 동안은 그리지 않는다. 3D 모형은 `Hall.sculpt` 로 한 메시(드로 콜 1)로 합친다.
  - **시험** — 로컬에서 `/ko/hall?mock=3`(사람 3명과 모든 아이템, `&poor` 는 새싹만)을 열고 `window.__hall` 로 상태를 본다. 같은 브라우저의 두 탭은 서로 보인다(BroadcastChannel). 로그인·DB 가 없어도 되고 아무것도 저장하지 않는다.
- **카카오 로그인** (2026.12.27 사용자 지시, `js/auth.js` "the sign-in window") — 단추는 HTML 이 아니라 `auth.js` 가 `#auth-dialog` 에 넣고, 전시장 카드는 그 창의 `.oauth-signin-btn` 을 순서대로 옮겨 쓴다. 문구("카카오 로그인"/"Login with Kakao")·색·심볼·모서리 12px 은 카카오 디자인 가이드가 정한 것이라 바꾸지 않는다. 이 브라우저에서 마지막으로 성공한 방법(`weavo.signin.last`)에 "최근에 쓴 방법" 을 붙여 계정이 둘로 나뉘는 것을 줄인다. 실패하고 돌아오면 한 번만 알리고 취소는 알리지 않는다. **이메일은 null 일 수 있다.** 시험: `/ko/?kakao`(그 탭에서만).
- **프로필 사진은 세 가지에서 고른다** (2026.12.24 사용자 지시, `js/profile-photo.js`·`css/profile-photo.css`). 프로필 수정 창의 사진 칸에서 파일 올리기 말고도 **내 캐릭터**(전시장 인형의 전신 사진, `Hall.doll.portrait`)와 **내 작품**(본인이 올린 원작에서 하나)을 고를 수 있고, 저장은 기존 "저장" 버튼 그대로다. 전시장 옷장에서도 지금 모습을 바로 프로필 사진으로 쓸 수 있다.
- **사진을 기기에 저장하기** (2026.12.27 사용자 지시, `js/save-image.js` — 약속과 까닭은 그 파일 머리 주석): 그림을 저장하는 단추는 모두 `SaveImage.can()` 일 때만 만들고 `SaveImage.tell(await SaveImage.save(그림, SaveImage.name('…')))` 한 줄로 부른다. 아이폰은 공유 창(파일만 넘긴다), 안드로이드·PC 는 바로 내려받기, Weavo 앱은 `WeavoAppBridge.features` 에 `SAVE_IMAGE` 가 있을 때만이다. "사진 앱에 저장했어요" 는 앱이 저장했다고 답할 때만 쓴다. 내 캐릭터는 옷장·내 프로필·프로필 수정 창에서 저장하며 남의 프로필에는 단추가 없다.
- **회원은 "작가" 와 "일반 회원" 으로 나뉜다** (2026.10.7 사용자 지시, `supabase_member_type.sql`). 작가는 작품을 올리고 캠페인에 참여하며 포트폴리오를 만들고, 일반 회원은 감상·좋아요·팔로우·게임을 한다. ⓐ **가입 창(=프로필 수정 창)에서 본인이 고른다** — 기본은 일반 회원. 36개 페이지의 창 마크업은 그대로 두고 `auth.js` `ensureEpMemberTypeRow` 가 사용자 이름 칸 아래에 넣는다(유형을 모르면 숨김). 올린 작품이 있는 작가는 일반 회원으로 못 바꾼다(라디오 비활성 + 안내 — 일반 회원 프로필은 작품 섹션을 숨기므로) ⓑ **작품 업로드·포트폴리오 만들기는 작가만** — 홈 히어로 "지금 작품으로 참여하기"·캠페인 "참여하기"·프로필 "작품 업로드"·"+ 포트폴리오 만들기" 가 모두 `ensureArtist()` 를 먼저 부르고, 일반 회원에게는 "작가로 활동할까요?" 확인(한 번에 전환)을 보인다. 서버는 막지 않는다 — 전환이 셀프 서비스라 막아도 의미가 없고, 대신 업로드하면 트리거가 작가로 올린다 ⓒ **일반 회원 프로필은 작품·포트폴리오·참여한 캠페인 섹션을 숨기고** 이름 옆에 "일반 회원"/"작가" 배지를 단다(`applyMemberTypeView`; 작품이 있으면 플래그와 상관없이 작가로 보인다); 본인 일반 회원 프로필의 업로드 버튼은 "작가로 활동하기" 다. 홈의 "내가 참여한 작품" 카드도 일반 회원에게는 숨긴다(늘 0) ⓓ **작품이 없는 작가에게는 로그인할 때마다(브라우저 세션당 한 번) 첫 작품을 정중히 요청한다** — `maybeNudgeArtist`(`sessionStorage` `weavoArtistNudge.<id>`, 프로필 완성 뒤에만, 다른 창이 열려 있으면 건너뜀, "작품 올리기"/"나중에"). 가입 때 작가를 고르면 저장 직후 바로 묻는다 ⓓ-2 **관리자 "회원" 탭의 신규 회원 절에 보기(최근 가입/전체 회원, 최대 500)·유형(전체/작가/일반 회원) 필터와 "작가 n명 · 일반 회원 m명" 요약, 줄마다 유형 배지**가 있다(`loadAdminNewMembers`, 컬럼이 없으면 유형 필터 비활성) ⓔ **상단 "작가" 메뉴는 이름 그대로 두고 작가만 보인다**(사용자 제안 요청에 대한 결정 — 일반 회원은 공개 활동을 택한 사람이 아니라 목록에 올리지 않고, 네트워크·댓글·팔로우 목록으로는 닿는다). 상단 "포트폴리오" 메뉴(남의 포트폴리오 둘러보기)는 감상 기능이라 모두에게 둔다. 미적용(㉘)이면 유형이 ''(모름)이라 아무것도 막지 않는다 — **'' 를 'member' 로 추측하지 않는다**(조회 실패로 작가의 업로드 버튼이 사라지면 안 된다). `confirmDialog` 에 `cancelLabel` 옵션을 더했다("나중에").
- **안드로이드에서 글자가 깜박이지 않게 — 레이어는 처음부터 정해 둔다** (2026.10.7~10.11 별자리 타로 카드에서 세 번 겪고 확정; 카드는 2026.12.24 별자리와 함께 없앴고 교훈만 남긴다). 안드로이드 Chrome·WebView 는 화면이 열린 뒤 **새 합성 레이어가 생기면** 그 레이어를 한 박자 늦게 그려, 데스크톱·아이폰에서는 보이지 않는 깜박임이 난다. ⓐ 움직이는 것은 `transform`·`opacity` 만 — `left` 로 움직인 빛 때문에 카드 글자가 떨렸다 ⓑ 3D 변환으로 나타난 요소는 끝난 뒤에도 3D 변환(`translateZ(0)`)을 유지한다 — `none` 으로 끝나면 레이어가 사라지며 글자를 다시 그린다 ⓒ 움직이는 요소 여러 개는 `translateZ(0)` + `contain:paint` 인 상자 하나에 묶는다 — 따로 두면 그 뒤의 글자 전체가 새 레이어(`Overlap`)로 떨어져 나간다 ⓓ 투명도로 나타나는 덮개는 열려 있는 동안 `will-change:opacity` 로 레이어를 유지한다 ⓔ 애니메이션·레이어를 새로 넣으면 DevTools LayerTree 로 휴대폰 조건(412×915, 배율 2.625)에서 **"열린 뒤 새 레이어가 생기지 않는지"** 를 확인한다.
- **한국어 사이트는 "작가" 로 쓴다 — "아티스트" 를 쓰지 않는다** (2026.10.1 사용자 지시). 메뉴·본문·메타·공유 카드(`og-image-ko.png`, 원본 `tools/og-image.html`)까지 바꿨다. 새 문구도 같은 규칙을 따른다(영어는 artist 그대로).
- **로그인 전 상단의 이름 자리는 "회원가입" 버튼이다** (2026.10.1 사용자 지시). 처음 온 사람이 가입 방법을 몰랐다 — 로그인과 같은 Google/Apple 창을 열고, 첫 로그인이 곧 가입이다. 마크업은 36개 페이지의 `#myName.guest`, 문구는 `auth.js` `updateIdentityUI` 의 `signUp`. 로그인 창 제목·안내도 "회원가입 · 로그인" 으로 통일했다.
- **`#identity` 는 넘치지 않고 줄바꿈한다** (2026.10.1). 안드로이드 앱(WebView)은 휴대폰 글자 크기 설정을 웹 글자에 그대로 곱하고(iOS 는 안 함), 그때 상단의 언어·아바타·이름·관리·로그아웃 줄이 화면보다 넓어져 페이지 폭이 375 → 545px 로 늘고 앱이 축소·확대된 것처럼 보이며 로그아웃이 잘렸다. `flex-wrap:wrap; min-width:0` 로 고쳤다. **`text-size-adjust` 로 글자 크기를 막지 않는다** — 큰 글자가 필요한 사용자의 설정이다(7절 확대 규칙과 같은 이유). 앱에서 `setTextZoom(100)` 을 하면 근본적으로 같아지지만 그것은 앱 쪽 결정이다.
- **라이트박스·작품 페이지의 "작가 소개"·"작품 이야기" 는 색이 다른 접이식 카드다** (2026.10.1 사용자 지시; `lightbox.js` `buildLbInfoCards`). 2026.12.24 라이트박스가 밝은 크림 바탕·우유색 정보 칸이 되면서 기본색도 옅은 연두·버터·라일락(불투명도 100)으로 바꿨다. 진한 색은 쓰지 않는다("너무 진하다" 는 지시가 있었다). 18개 페이지의 라이트박스 마크업은 그대로 두고 스크립트가 불러올 때 카드로 바꾼다. 작가 이름 아래에는 **작가가 프로필에 밝힌 장애 유형**을 칩으로 보인다(`renderLightboxDisabilities`, 프로필과 같은 규칙 — "장애 없음"·"밝히지 않음" 은 표시 안 함; 열 때마다 `profiles.disabilities` 한 칸을 더 읽는다).
- **작품 이야기 · 작업 이야기** (2026.10.1 사용자 지시). 업로드 창의 "작가 노트" 는 "작품 이야기"(`art_description`)로 이름을 바꿨고, 그 아래에 **작업 이야기**(`art_process` — 작가가 어떻게 작업하는지)를 새로 두었다. 라이트박스·작품 페이지에는 작품 이야기 아래 세 번째 보라색 카드(`#lightbox-process`, `buildLbInfoCards` 가 만듦)로 보인다. **업로드 창을 열면 그 작가의 가장 최근 작업 이야기를 미리 채운다** — 따로 저장하지 않고 본인의 최신 작품(조각 제외)에서 한 줄 읽으므로 기기와 상관없이 같고, 라이트박스에서 고친 내용이 다음 업로드에 그대로 이어진다. 입력을 시작한 뒤 도착한 값은 덮어쓰지 않는다. 목록 조회(`ARTWORK_ROW_COLS`)에는 넣지 않았다 — 컬럼이 없는 DB 에서 목록 전체가 실패하기 때문이며, 라이트박스가 열 때 한 번 읽어 행에 붙인다(요청 +1, 약 0.2KB). 같은 조회가 컬럼 존재 확인을 겸해, 컬럼이 없으면 칸·카드를 숨긴다.
- **라이트박스는 원본이 아니라 "보기용 이미지" 로 선명해진다** (2026.10.3, `supabase_mosaic_display_image.sql`). 원본은 평균 1.6MB(최대 3MB, 2026.10.3 최근 12개 실측)라 휴대폰에서 흐린 썸네일이 몇 초씩 남았다. 업로드 때 썸네일과 함께 긴 변 1600px·JPEG 0.8 보기용 사본(실측 원본의 약 1/3.5, 100~530KB)을 만들어 `display/<작가id>/<원본 파일명>.jpg` 에 올린다(`artworkDisplayBlobFromImage`·`uploadDisplayBlob`, common.js). **경로가 원본 주소에서 정해지므로**(`artworkDisplayPath`) 목록 조회에 컬럼을 더하지 않았다 — 라이트박스가 주소를 계산해 먼저 받고, 없으면 원본으로 넘어간다(`artworkDisplayUrl`; 행에 `display_url` 이 null 로 실려 오면 바로 원본). `display_url` 컬럼은 관리자가 없는 작품을 세고 만드는 데 쓴다. **흐린 미리보기는 바로 무대를 꽉 채워 띄운다**(대부분의 원본은 무대보다 커서 선명해져도 크기가 그대로다). 원본이 작은 작품만, 실제 크기를 아는 즉시 — 다운로드 중 브라우저 보고 또는 `lbProbeDims`(파일 앞 64KB 를 Range 로 받아 JPEG/PNG 헤더를 읽음, URL별 캐시) — 그 크기로 한 번 줄인다(라이트박스는 실제 크기 이상으로 키우지 않으므로; 보통 이미지 도착 훨씬 전). 썸네일 `load` 와 `setTimeout(0)` 에서도 바로 맞춰 첫 프레임이 썸네일 자체 크기로 보이지 않게 한다. `lbImgFit` 은 이미지의 1px 테두리(`box-sizing:border-box`)를 빼고 계산한다. **크기를 알 때까지 미리보기를 감추고 0.7초 뒤 썸네일 크기로 보이던 방식(2026.10.3)은 보통 작품에서 작게 떴다 커지는 깜박임을 만들어 같은 날 되돌렸다 — 다시 넣지 말 것.** **확대·전체 화면에서는 원본으로 바꿔 끼운다**(`lbUseOriginal`, 확대는 모두 `setLbZoom` 을 거친다). 투명한 그림(PNG)은 JPEG 에서 검게 변하므로 보기용을 만들지 않는다(64px 사본으로 알파 검사). 작품 카드에 마우스를 올리거나(120ms) 누르면 그 이미지를 미리 받는다(`warmLightbox` → `lbWarmImage`) — 작품 탐색·프로필·포트폴리오·캠페인 목록 카드·홈 최근 작품. 모자이크 칸에는 칸마다 리스너가 붙어 넣지 않았다. 관리자 작품 삭제와 본인 계정 삭제가 보기용 파일도 함께 지운다.
- **작품 업로드와 작품 정보 편집 창 모두 제목이 필수다** (2026.10.1 사용자 지시, `profile-view.js` 업로드 처리 + 라이트박스 편집 창 `lightbox.js` 저장 처리, 둘 다 `(필수)` 표시). 편집 창은 별도 페이지가 아니라 `lightbox.js` 가 만드는 팝업 하나(`#lb-edit-modal`)라 한 곳만 고치면 모든 페이지에 적용된다. 제목이 없던 옛 작품은 편집할 때 제목을 넣어야 저장된다. 업로드 폼에서 포트폴리오 링크 칸은 뺐다 — 같은 날 라이트박스 편집 창에서도 링크 칸을 뺐다 — `art_link` 컬럼과 이미 저장된 링크(라이트박스에 표시)는 그대로이고, 편집 저장은 그 컬럼을 건드리지 않는다. 편집 창 패널은 `#lb-edit-dialog` 로 여백을 준다(다른 대화상자처럼 id 로 크기·여백을 잡는다 — 맨 `.modal-panel` 에는 둘 다 없다). 작업연도(숫자 입력)는 `.field input[type="number"]` 가 공통 입력 스타일을 받지 못해 휴대폰에서 누르기 어려웠다.
- **포트폴리오 3D 전시장 — 포트폴리오의 기본 보기** (2026.11.11 사용자 지시: 0단계 시험판 → 같은 날 1·2단계, `js/gallery3d.js`·`css/gallery3d.css`).
  - **열리는 방식**: 작품이 있는 포트폴리오를 열면 3D 전시장이 저절로 뜬다(`maybeOpenHallByDefault`, portfolio.js). 예외: `?view=2d`(전시장의 "2D로 보기"가 주소를 이렇게 바꿔 새로고침해도 2D), `?artwork=`(작품 링크 — 그 작품을 라이트박스로 연다), `navigator.connection.saveData`, 크롤러 UA(`bot|crawl|spider|slurp|lighthouse|headless` — 검색 엔진에는 페이지를 덮는 화면으로 보일 수 있다). **저절로 열 때는 기록을 남기지 않아** 뒤로 가기가 예전처럼 이전 페이지로 가고, 실패해도 토스트 없이 2D 에 머문다. 히어로의 **"3D 전시장" 버튼**(`#pfHallBtn`, 모두에게 보이는 첫 번째·강조 버튼, WebGL2 가 없으면 숨김)으로 다시 열면 기록 한 칸을 넣고(아래 칸 주소는 `?view=2d`) 뒤로 가기가 2D 로 돌아온다. `?view=3d` 는 크롤러·saveData 판정을 건너뛴다(자동 시험용). 소유자도 3D 로 열린다 — 편집 도구는 "2D로 보기" 뒤에 있다. **저절로 여는 전시장이 늦게 도착하면**(느린 회선, three.js 약 190KB) 그 사이 방문자가 2D 를 누르거나 키·휠을 썼거나(`pfActedAt`) 대화상자·라이트박스·슬라이드쇼가 열려 있으면(`pageBusy`) 열지 않는다 — 하던 일을 덮고 입력 초점을 빼앗았다(1차 적대적 검토). 그 사이 "3D 전시장" 버튼을 눌렀다면 버튼으로 연 것처럼 연다. **입장 카드 없이 바로 전시장** (2026.11.12 사용자 지시 "입장하기를 표시하지 말고 바로 전시장이 나오도록"): 불러오는 동안은 어두운 바탕 가운데 얇은 금색 진행 막대와 "전시장을 준비하고 있어요 (n/전체)" 만 보이고(`.g3d-loading` — 위아래 막대는 그 위에 있어 "2D로 보기" 를 바로 누를 수 있다), 준비되면 첫 장면을 그린 뒤 막대가 흐려지며 사라진다(`enterHall`). 예전 입장 카드(표지·설명·조작 안내·"입장하기")는 **"?" 도움말 카드**로만 남았다 — 같은 내용에 "계속 관람하기"·"2D로 보기".
  - **방**: 작품이 적으면 방 하나(**폭 11m, 깊이 12~14m — 작품이 3점뿐이어도 이 크기**, 2026.11.11 사용자 지시: 예전엔 7×7m 부터라 3점이면 좁은 방처럼 답답했다), 많으면 **여러 전시실**(폭 11m, 깊이 9.5~11.5m). 방 사이 벽은 천장까지 닿고, 한쪽 옆벽 가까이에 문(2.2×3.0m)이 있는데 **오른쪽·왼쪽을 번갈아 둔다**(`makePartitions`) — 그래서 어느 방에서도 이웃 방 너머가 보이지 않고, 그리는 것은 지금 방과 이웃 방뿐이다(문 안에 서 있으면 양쪽 이웃까지). 첫 벽의 앞면이 제목 벽(커버·제목·작가·작품 수·설명 두 줄)이고, 둘째 방부터 먼 벽에 "제n전시실", 화면 위에 "전시실 n/m". 작품은 포트폴리오 순서대로 방마다 걸 벽 길이에 비례해 나눈다. 바닥을 누르면 문을 지나는 길로 걸어가고(`route`), 벽은 미끄러지듯 비켜 간다(`settle`).
  - **디자인**: 반사하는 흰 대리석 바닥(캔버스로 그린 1.2m 판석 4장, `MeshStandardMaterial` + 방 전체를 위아래로 뒤집어 복제한 거울 쌍둥이를 12% 비침), 격자 천창, 트랙 조명과 스포트(InstancedMesh), 검은 액자(2.6cm)·흰 매트·베벨·벽 그림자, 명판(아래쪽 "크게 보기" 버튼), 입구의 반투명 유리문. **모든 벽은 같은 흰 벽이다** — 제목 벽도 마찬가지이고 제목 글자가 어두운 색이다(2026.11.11 사용자 지시 "보라색 벽을 다른 벽과 동일하게 심플하게": 처음엔 표지 색 계열의 짙은 벽이었다). 짙은 벽 시절의 교훈: three.js 의 `Color.setHSL/getHSL` 은 선형 작업 공간이 기본이라 "밝기 0.2" 가 중간 톤으로 나왔다 — sRGB 값을 다룰 때는 `THREE.SRGBColorSpace` 를 넘긴다. 조명 값은 `LIGHT` 한 곳(Neutral 톤 매핑), 그림·매트·명판·천장은 톤 매핑을 받지 않는다.
  - **깜박임 방지**: 벽에 겹친 층(조명 번짐·그림자·액자·매트·그림)은 1.5mm 간격 + near 0.2m(보이는 최대 거리 약 23m 에서 깊이 해상도 0.2mm 미만). 같은 면에 판을 여러 장 이어 붙이면 T자 이음매에 실금이 생겨 뒤가 비친다(짙은 제목 벽 때 겪음) — 한 면은 한 장으로 만든다. **벽 위의 투명 글자판(제목·전시실 이름)은 깊이를 쓰지 않고(`depthWrite:false`) 조명 번짐 다음에 그린다(`renderOrder` 4)** — 깊이를 쓰던 때 글자판의 빈 부분이 그 밑 커버의 조명 번짐을 직선으로 잘라 냈다. 바닥에 비치는 쪽(거울 쌍둥이)은 바닥보다 먼저 그려야 하므로 0 그대로 둔다.
  - **안드로이드 원칙(위 '레이어는 처음부터 정해 둔다')**: 화면은 캔버스 하나와 처음부터 자기 레이어인 막대·버튼 몇 개뿐이고, 걷는 동안 보였다 숨기는 것(설명, 크게 보기, 조이스틱)은 투명도로만 바꾼다. **움직일 때만 그린다**(가만히 있으면 GPU 쉼, 작품을 크게 보는 동안도 쉼). `backdrop-filter` 없음. 실측(DevTools LayerTree, 412×915 @2.625, 24점 3전시실): 걷는 동안 레이어 생김·없어짐 0. 느린 기기는 걷는 동안 45ms(약 22fps) 넘는 프레임이 절반을 넘으면 반사부터, 다음엔 해상도를 스스로 낮춘다 — 기준이 30ms 이던 때는 저전력 모드로 30fps 에 묶인 아이폰을 느린 기기로 보고 화질만 버렸다.
  - **바닥의 벤치·조각·스툴** (2026.11.11 사용자 지시 "공간이 너무 심심하지 않도록", `planProps`·`furnish`): 방마다 가운데에 **오크 벤치**(검은 철제 다리), 벽이 남긴 자리에 **흰 좌대 위 조각**(황동 고리·쌓은 돌·짙은 청동 봉오리·흑연색 꼬인 기둥 — 차례대로 돌아가며; 봉오리는 처음엔 흙빛 항아리였으나 "너무 크고 색깔이 이상하다" 는 사용자 지시로 2026.11.12 바꿨다)과 **스툴 세 개**(오크·세이지·테라코타). 방 하나짜리 전시장은 조각 3점과 스툴까지, 여러 전시실은 방마다 벤치와 조각 하나만 둔다(벽이 이미 작품으로 차 있고 방 2~3개를 함께 그리므로). **높이 제한 — 어떤 조형물도 1.25m(`PROP_TOP`)를 넘지 않는다** (같은 날 사용자 지시 "시야를 가릴 정도의 너무 커다란 조형물은 배치하지 마라": 처음엔 좌대 0.92m + 조각 0.75m 로 1.66m, 눈높이였다). 좌대 0.8m 위 조각 0.45m 이하 — 눈(1.6m)과 작품 중심(1.5m)보다 낮아 어느 자리에서 봐도 작품의 가운데를 가리지 않는다. 벤치 0.46m, 스툴 0.455m. 새 조형물을 더할 때도 이 높이를 지키고 `__g3d.heights()` 로 잰다. **두지 않는 곳**: 작품 앞 — 좁은 세로 휴대폰에서 작품 전체가 보이도록 물러서는 거리(`fitDistance` 와 같은 계산)+0.6m, 문 앞뒤 2.8m, 입구·시작 위치. 조각물은 벽과 서로에게서 1.6m(`PROP_WALL`) 떨어져 늘 돌아갈 길이 있다. **걸을 때**: 키·조이스틱·휠로는 뚫고 지나가지 못하고(`settle` 이 밀어냄, 0.5m), 바닥·작품을 눌러 걸어갈 때는 길이 조각물을 돌아간다(`aroundProps` — 막는 조각물의 가까운 쪽 모서리를 거친다; 걸어가는 중에는 `settle` 을 하지 않으므로 이렇게 길을 미리 돈다). 조각물을 누르면 그 옆까지 걸어간다. 모두 코드로 만든 모양이라 받는 파일이 없고(DB·전송량 변화 0), 대리석에 비치는 쌍둥이와 바닥의 옅은 그림자가 있다. 부품은 한 지오메트리로 합쳐(`mergeShapes`, 색은 꼭짓점 색) 조각 하나가 1~2메시, 방의 그림자는 한 메시. 그래픽 컨텍스트가 돌아오면 반사 맵을 쓰는 재질(`envMats`)에 다시 건다.
  - **메모리**: 보이는 방 ±1 바깥 방의 그림·명판 텍스처는 GPU 에서 내리고(three.js 가 남겨 둔 이미지로 다시 올린다), 다음 방 것은 30ms 에 하나씩 미리 올려 문을 지날 때 멈추지 않게 한다(`manageResidency`). 그리기 호출 최대(바닥 조형물 포함, 2026.11.11 실측): 3점 방 54회, 24점 3전시실 229회, 40점 5전시실 243회.
  - **편집 반영**: 전시장에서는 라이트박스를 열지 않으므로(아래 '작품 크게 보기') 작품 편집은 2D 보기에서 한다. 열린 전시장에 바뀐 목록이 들어오면(`openPortfolio` → `hall.update()`) 그 자리에서 다시 짓고 서 있던 자리를 지킨다 — 크게 보던 작품은 먼저 닫는다.
  - **조작**: PC 는 끌어서 둘러보기, W/S·↑/↓ 걷기, A/D 옆걸음, ←/→·Q/E 돌기, Shift 빠르게, 휠 앞뒤(키는 `e.code` — 한글 입력 상태에서도 동작). 휴대폰은 한 손가락 끌기와 왼쪽 아래 조이스틱. 바닥을 누르면 걸어가고, 작품·명판을 누르면 화면에 액자가 다 들어오는 거리(세로 휴대폰은 더 멀리)까지 다가간 뒤 **그림만 보는 전체 화면**으로 연다(아래). ‹ › 는 걸린 순서대로. Tab 은 전시장 안에서만 돈다. 이동은 0.2m 씩 나눠 매번 벽 판정을 거친다 — 빠른 휠은 한 번에 0.6m 를 보내 벽 한가운데를 넘어 옆방으로 밀려났다. 동작 줄이기 설정이면 다가가는 움직임 없이 바로 바뀐다.
  - **작품 크게 보기 — 그림만 전체 화면** (2026.11.11 사용자 지시: 그림과 정보를 함께 보는 라이트박스 대신 그림만 크게). 작품·명판·"크게 보기" 를 누르면 다가간 뒤 전시장 안의 `.g3d-viewer` 가 열린다(`openArtwork`): 그림이 **벽의 액자 자리에서 떠올라** 크림색 바탕(2026.12.24 전에는 검정)을 채우고, 닫으면 그 자리로 돌아간다(동작 줄이기 설정이면 바로 바뀐다). 화면에는 그림과 오른쪽 위 × 하나뿐 — 제목·설명·좋아요·댓글은 없다(명판이 벽에 있다). **확대**: 두 손가락·두 번 탭(2.5배)·휠·그림 클릭·`+ − 0` 키, 최대 4배, 확대한 그림은 끌기·방향키로 옮긴다(가장자리 안쪽으로는 안 끌린다). **닫기**: ×·Esc·뒤로 가기·그림 밖 바탕 누르기(터치는 두 번 탭과 구분하려고 0.3초 뒤). 터치로 그림을 한 번 누르는 것은 아무 일도 하지 않는다(실수로 닫히지 않게). 보는 동안 전시장의 나머지는 `inert`, 초점은 × 에 머문다. **뒤로 가기**: 페이지가 저절로 연 전시장은 기록 칸이 없어 뒤로 가기가 페이지를 떠났을 것이므로 그림이 열릴 때 기록 한 칸을 넣고 닫을 때 뺀다(`vwEntry`); 버튼으로 연 전시장은 제 칸으로 그림만 닫는다. **그림 파일**: 전시장이 이미 받은 것(가까운 작품의 보기용 이미지, 아니면 벽의 썸네일)으로 바로 뜨고, 보기용 이미지(긴 변 1600)를 디코딩해 위에 겹친 뒤, **원본은 화면에 그보다 많은 픽셀이 필요할 때만**(확대, 큰 고해상도 화면 — 기기 배율은 2 까지만 센다) 받는다. 더 선명한 그림을 끼울 때는 지금 그림을 아래 장으로 내려 두어, 디코딩이 한 박자 늦어도 흐린 그림이 비치지 않는다. 썸네일이 없는 작품은 벽 그림이 곧 보기용·원본이라 URL 로 단계를 판단한다(`sameUrl`). DB 요청은 0건(라이트박스는 열 때마다 좋아요·댓글·작가 정보 등을 읽었다). **안드로이드**: 레이어(바탕·그림·선명한 그림·×)는 열 때 함께 생기고 닫을 때까지 그대로다 — 바탕과 선명한 그림은 `will-change:opacity`, 그림은 늘 `translate3d`. 그림이 벽 그림 바로 위에서 시작하므로 새 레이어가 한 박자 늦게 그려져도 보이는 차이가 없다. 실측(412×915 @2.625): 열린 동안 두 번 탭·끌기·두 손가락 확대에서 레이어 생김·없어짐 0.
  - **불러오기**: `portfolio.js` 가 `import('/js/gallery3d.js' + 자기 ?v=)` 로 부르고 `css/gallery3d.css` 도 같은 `?v=` 로 붙인다 — bump 도구는 HTML 태그만 바꾸므로 동적으로 불러오는 파일은 부르는 쪽 스크립트의 `?v=` 를 이어 쓴다. WebGL2 가 없으면(three.js 는 r163 부터 WebGL2 전용) 버튼을 숨기고 저절로 열지도 않는다. 그래픽 컨텍스트가 끊기면(안드로이드가 뒤로 간 앱에 하는 일) 복구를 기다려 반사 맵만 다시 그리고, 다시 보인 뒤 4초 안에 돌아오지 않으면 토스트 후 2D.
  - **이미지·전송량**: 벽에는 썸네일(평균 52KB), 가까이 앞에 있는 작품 2~3점만 보기용 이미지(평균 350KB, 디코딩을 먼저 끝내고 끼운다). 둘 다 Supabase 주소 그대로(CORS `*`, 한국에서 빠름). DB 조회는 늘지 않는다. **기본 보기가 되면서 포트폴리오 방문마다** 약 0.4MB(three.js 191KB + 썸네일)~2MB(12점) 를 받는다 — 하루 100방문이면 월 약 6GB, Cached Egress 한도의 2~3%.
  - **시험**: `&g3dtest=N` 은 작품을 반복해 N점까지 채우고 `window.__g3d`(state·arts·doors·at·face·walkTo·tapFloor·setTier·tune·info, 크게 보기는 open·viewer, 바닥 조형물은 props·path·heights)를 켠다. 이때 품질 자동 조정은 꺼진다(소프트웨어 렌더러로 찍은 시험 화면이 실제 모습이 되도록).
- **아이콘에 컬러 이모지를 쓰지 않는다** (2026.12.23 사용자 지시 — AI 로 만든 사이트처럼 보이고 기기마다 그림이 다르다). 아이콘은 `css/base.css` 의 선 아이콘 세트 `<span class="ui-ico ui-ico-이름" aria-hidden="true"></span>`(글자 색을 따르는 마스크, 크기는 글자 크기 1em)를 쓰고, 새 아이콘은 같은 파일의 `--ico-이름` 변수(24 격자·선 굵기 1.8·둥근 끝, 작은따옴표만 쓰고 `#`·`"` 없이)로 더한다. 가상 요소는 `--ui-ico` 로 같은 마스크를 쓴다(라이트박스 버튼). 메달은 🥇🥈🥉 대신 색 원판 `.medal .medal-1~3`(숫자 안에), 개수 옆에는 `.medal-dot`. 버튼 안 글자를 JS 로 바꿀 때 아이콘을 지우지 않도록 `textContent` 대신 아이콘 마크업을 다시 넣는다(음소거 버튼). 2026.12.24 부터 눈에 띄는 자리의 아이콘은 스티커(`.hi hi-이름`)를 쓰고 `.ui-ico` 는 글자 옆 작은 표시에만 남긴다. 굳이 남긴 것은 ✕·✓·★·✦·‹ › 같은 흑백 글리프뿐이다. 홈 히어로에서 움직이는 것은 하트와 새싹 흔들림 둘뿐이고(실시간 점·스크롤 안내는 정지 — 새싹은 같은 날 사용자 지시로 되살렸다), 버튼·탭·진행 막대는 그라데이션·색 번짐 없는 단색이다.
- **사이트 전체의 모양 — 게임 화면과 같은 크림·코코아 톤** (2026.12.24 사용자 지시 "웹사이트 전체 디자인을 게임화면의 느낌의 색감과 톤으로"). 새 화면도 이 규칙을 따른다.
  - **파일 순서**: `css/hall-icons.css`(스티커 아이콘) → `css/kit.css`(색 `--h-*`·글꼴·공용 부품) → `css/base.css`(상단 메뉴·창·입력칸·라이트박스 같은 틀) → 페이지 CSS. 모든 페이지가 앞의 셋을 이 순서로 읽는다.
  - **부품**: 단추 `.h-btn`(크기 `small`, 색 `main soft mint lilac pink blue coral`)·`.h-round`·선택 단추 `.h-tab`·배지 `.h-badge`, 카드 `.h-card`·`.h-sheet`, 화면 머리 `.play-top`·`.play-kicker`·인형 `.play-doll`, 검색칸 `.play-search`, 빈 자리 `.play-none`, 그림 액자 `.play-mount`. 새로 그리기 전에 `css/kit.css` 에 있는지 먼저 본다. 뒤로 단추는 `.backnav > a.back.h-btn.small` + `hi-back` 하나로 통일했다.
  - **글꼴은 `--font` 로만 정한다** — `kit.css` 의 `html[lang] *` 규칙이 글꼴을 `!important` 로 정해 `font-family` 를 적어도 먹지 않는다. 제목·단추·이름은 `--font:var(--h-cute)`(둥근 Jua, 굵기 하나뿐이라 굵게 하지 않는다), 읽는 글은 기본(Pretendard), 코드·SQL 은 `--font:ui-monospace,…`.
  - **지킬 것**: 회색·검정·유리(`backdrop-filter`)·그라데이션을 쓰지 않는다. 깊이는 아랫입술(진한 아래 테두리), 구분선은 바느질 점선. 작품이 놓이는 바탕은 거의 흰 크림이라 그림 색이 다르게 보이지 않게 한다. 글자 대비는 4.5:1 이상.
  - 상단 메뉴는 1101px 부터 한 줄(영어는 글이 길어 1321px 부터), 그보다 좁으면 로고·계정이 첫 줄, 메뉴가 둘째 줄이다. 휴대폰 전체 화면의 ← 단추는 대화상자·라이트박스보다 아래(`z-index:160`)에 둔다.
- UI 디자인 작업에는 `.claude/skills/superdesign` 스킬이 있다. 이 스킬은 외부(GitHub raw) 지침을 가져오므로, 디자인 작업을 명시적으로 요청받았을 때만 쓴다.

---

## 8. 문서 규칙 (필수)

- 개발 문서·리포트·계획서는 **`DevDocs/`** 에만 만든다. 루트나 `en/`·`ko/` 에 두지 않는다 (루트는 배포 루트 — 3절).
- 파일은 **HTML(`.html`) 자체 완결형**으로 쓴다 — 외부 CDN·스크립트·폰트 없이 CSS/JS 인라인. 파일 이름 끝에 `_YYYYMMDD` 를 붙인다 (예: `ProjectOverview_20260908.html`).
- **문서 언어·테마 (2026.9.11 확정 — 사용자 지시로 2026.9.8 규칙을 대체)**
  - **한국어가 기본**이다. 문서를 열면 한국어가 먼저 보인다.
  - **영어는 번역본**으로 같은 문서 안에 함께 넣고, 전환 버튼(EN / 한국어)으로 바꿔 본다. 영어·한국어 파일을 따로 만들지 않는다. 본문 전체를 `<main class="ko">` / `<main class="en">` 두 벌로 두고 CSS 로 한쪽만 보인다.
  - **라이트(화이트)·다크(블랙) 테마**를 모두 갖추고 전환 버튼으로 바꾼다. 저장된 선택이 없으면 OS 설정(`prefers-color-scheme`)을 따르고, 색은 전부 CSS 변수(`--bg`, `--ink`, `--line` …)로 정의해 `html[data-theme="dark"]` 에서 값만 바꾼다.
  - **언어·테마 전환 버튼은 스크롤해도 항상 보여야 한다.** 상단 바를 `position: sticky` 로 고정하고 오른쪽 끝에 두 버튼을 둔다. 문서 맨 위에만 있어서 스크롤하면 사라지는 방식은 금지.
  - 선택한 언어·테마는 `localStorage`(`weavoDocLang`, `weavoDocTheme`)에 기억하고, `?lang=ko|en` / `?theme=light|dark` 쿼리로도 지정할 수 있게 한다. JS 가 꺼져 있어도 한국어와 라이트 테마는 보여야 한다 (CSS 만으로 기본 표시).
  - 구현 기준: `DevDocs/SecurityReview_20260911.html` 의 상단 바·`.ko`/`.en` 전환·테마 변수·하단 스크립트를 그대로 따른다. (2026.9.8 이전 문서인 `ProjectOverview_20260908.html` 은 영어 기본의 옛 형식이며, 손댈 때 이 규칙으로 바꾼다.)
- `README.md` 는 영어로 쓰고 끝에 한국어 요약 절을 둔다.
- 장비·제품 배포용 매뉴얼 폴더는 이 저장소에 없다. `SEO_DEPLOYMENT_CHECKLIST.md` 는 기존 위치(루트)에 그대로 둔다.

---

## 9. 버전 · 변경 이력

- **버전 번호 체계는 없다.** 공통 규칙의 "버전은 병합 시점에 매긴다" 항목은 건너뛴다.
- **변경 이력 파일: `DevDocs/DevLog.txt`** (2026.9.9 신설). 코드나 문서를 수정한 커밋마다 **반드시** 여기에 한 줄을 추가한다. (작업은 `main` 에서 직접 하므로 공통 규칙의 "브랜치에서는 조각 파일" 절차는 해당 없음)
  - 날짜별 구분(`========== YYYY-MM-DD ==========`), **최신 날짜가 위**, 같은 날짜 안에서는 **최근 작업이 위**.
  - **이슈마다 한 줄, 80자 이내, 한 가지 내용만.** 접두어 `feat:`(새 기능) / `fix:`(수정) / `chore:`(정리·문서·설정). 사용자 관점으로 쓴다.
  - 계속 갱신되는 기록이므로 파일 이름에 `_YYYYMMDD` 를 붙이지 않는다 (8절 문서 규칙의 예외).
- 커밋 메시지는 `Weavo: <요약>` 형식(한국어, 한 줄 요약 + 필요하면 본문). `asdf` 식 메시지는 쓰지 않는다.

---

## 10. 검증 방법 (표준 처리 순서 9단계 "빌드·검증" 에 해당)

- **빌드 단계는 없다.** 대신 아래를 한다.
  1. 수정한 JS: `node --check <파일>` 로 문법 확인.
  2. 페이지·Function 동작: `npx wrangler pages dev .` 로 로컬 서빙 후 브라우저에서 확인 (Functions·`_redirects`·`_headers` 까지 같이 동작). Function 이 필요 없는 페이지는 HTML 파일을 직접 열어도 된다.
  3. `en/`·`ko/` 양쪽 페이지를 모두 열어 본다 (4절).
- `node_modules/` 는 `package.json` 없이 **git 에 커밋돼 있다** (wrangler 실행용). 건드리지 않는다. 패키지를 추가·갱신할 일이 있으면 사용자에게 먼저 확인한다.
- `.wrangler/` 는 `.gitignore` 에 있다 (로컬 계정 캐시). 커밋하지 않는다.

---

## 11. 작업 시 반드시 확인

- [ ] `en/`·`ko/` 쌍을 모두 고쳤는가? i18n 키를 양쪽에 넣었는가?
- [ ] 상세 페이지 메타를 바꿨다면 Function 과 클라이언트 폴백을 모두 고쳤는가?
- [ ] DB 변경이 있다면 SQL 파일을 남겼고, 실행 순서를 보고에 적었는가?
- [ ] 새 파일이 루트에 생겼다면 웹에 공개돼도 되는 파일인가?
- [ ] JS/CSS 를 고쳤다면 `?v=` 자산 버전이 올라갔는가? (12절 — 훅이 자동으로 하지만 확인)
- [ ] 새 페이지·섹션에 자체 `max-width` 를 넣지 않고 공용 프레임(`--frame`/`--gutter`/`--frame-max`)을 썼는가? 로고와 세로줄이 맞는가? (7절)
- [ ] 작품을 여러 건 한꺼번에 삭제하는 코드·SQL 이 들어가지 않았는가? (13절)
- [ ] `DevDocs/DevLog.txt` 오늘 날짜 아래에 이슈별 한 줄(80자 이내)을 추가했는가? (9절)
- [ ] DB 전송량·요청 수·월 한도 영향을 코드 수정 전에 계산해 보고에 적었는가? (15절)
- [ ] 새 옵션·동작 토글을 만들었다면 관리자 페이지 "사이트 옵션" 에서 설정할 수 있는가? (16절)
- [ ] push 를 지시받지 않았다면 push 하지 않았는가?

---

## 12. JS/CSS 캐시 무력화 — `?v=` 자산 버전 (2026.9.9 확정)

- `/js/*`·`/css/*` 는 `_headers` 에서 **1년 immutable** 로 캐시된다. 대신 모든 페이지의 `<script src>`·`<link href>` 에 `?v=YYYYMMDD-HHMMSS` 버전 쿼리가 붙어 있어, **URL 이 바뀌면 캐시가 새 파일을 받는다.** 배포 시점에 URL 이 바뀌므로 4시간 캐시 지연·파일 섞임(새 `auth.js` + 옛 `ko.js`) 문제가 사라진다.
- **JS 나 CSS 를 고친 커밋에는 반드시 버전을 올린다**: `node tools/bump-asset-version.js` 가 `en/*.html`·`ko/*.html` 의 링크 전부를 같은 새 값으로 바꾼다. 날짜가 아니라 **초 단위**라 하루에 여러 번 배포해도 값이 겹치지 않는다.
- 이 실행은 **pre-commit 훅이 자동으로** 한다 (`tools/git-hooks/pre-commit` — 스테이징에 `js/`·`css/` 파일이 있을 때만 실행하고 HTML 을 다시 스테이징; **`main` 이 아닌 브랜치의 커밋에서는 건너뛴다** — 여러 세션이 각자 38개 HTML 의 버전을 올리면 병합마다 충돌하기 때문이다. 병합 커밋에는 훅이 돌지 않으므로 브랜치를 병합한 뒤 `main` 에서 `node tools/bump-asset-version.js` 를 한 번 실행한다, 2026.12.24). 훅은 저장소에 들어 있지만 git 이 자동으로 켜 주지 않으므로 **새 clone 마다 한 번**:

```bash
git config core.hooksPath tools/git-hooks
```

- HTML 만 고친 커밋은 버전을 올리지 않는다 (HTML 은 `no-cache`).
- **배포 전환 순간의 캐시 오염 주의 (2026.9.10 실제 발생)**: push 직후 몇십 초 동안은 새 HTML 이 새 `?v=` 로 JS 를 요청해도 옛 파일이 내려올 수 있고, 그 옛 파일이 새 주소로 1년 캐시된다(PC 에서 히어로 숫자가 전부 0). 그래서 **파일 간 새 함수·반환값에 의존하는 코드는 옛 파일과 섞여도 죽지 않게** 쓴다(존재 검사·폴백·try/catch). 이미 오염된 브라우저는 다음 배포(새 `?v=`)나 강력 새로고침으로 풀린다. 새 페이지를 만들 때는 링크에 `?v=` 가 있는지 확인하고 없으면 스크립트를 한 번 돌린다.
- **배포 확인 때 새 `?v=` 주소를 HTML 보다 먼저 건드리지 않는다 (2026.9.20 실제 발생 — 확인 절차가 오염을 만들었다)**. push 직후 배포 확인용 curl 이 `portfolio.css?v=<새값>` 을 전환 전에 요청하자 엣지가 **옛 파일을 새 주소로 1년 캐시**했고, 그 뒤 휴대폰에 새 HTML + 옛 CSS 가 내려가 화면이 깨졌다(Weavo 홈 링크가 밑줄 글자로 노출, 전체 화면 미적용). 복구는 `node tools/bump-asset-version.js` 로 버전을 한 번 더 올려 커밋·push 하는 것뿐이다(캐시 퍼지는 Cloudflare 대시보드 권한이 필요). **순서**: ① HTML(no-cache)만 폴링해 새 `?v=` 가 보일 때까지 기다린다 ② 그 뒤 30초 이상 지나 새 주소의 CSS/JS 를 **한 번** 받아 확인한다. `?v=` 없는 맨 주소는 1년 캐시된 옛 파일이 오므로 확인에 쓰지 않는다.
- `tools/` 는 저장소에 있지만 `functions/tools/[[path]].js` 가 웹 접근을 404 로 막는다 (2026.9.10).

---

## 13. 작가 작품 보호 — 일괄 삭제 기능 금지 (필수 · 2026.9.9 확정)

- **관리자라 하더라도 작가들의 작품을 한꺼번에 삭제할 수 있는 기능은 만들지 않는다.** 화면 버튼, RPC, `supabase_*.sql` 스크립트, 콘솔용 스크립트 어느 형태로도 넣지 않는다. 금지 예: "캠페인의 모든 작품 삭제", "특정 작가의 모든 작품 삭제", 다중 선택 후 일괄 삭제, 캠페인 삭제 시 작품까지 cascade 삭제.
- **개별 작품을 한 건씩 삭제하는 기능은 문제없다.** 신고가 들어오는 등 사유가 있을 때 작품 하나를 확인하고 지우는 용도이며, 기존 기능(라이트박스의 삭제 — 작가 본인 또는 관리자, 신고 처리)은 그대로 유지한다.
- **캠페인 삭제는 작품을 지우지 않는다.** `delete_mosaic_project()` 와 `mosaic_submissions` 의 FK(`on delete set null`)는 작품을 풀로 돌려보내도록 설계돼 있다 (`supabase_mosaic_project_delete.sql`). 이를 cascade 삭제로 되돌리는 변경은 금지.
- DB 쪽도 같은 원칙을 지킨다: `mosaic_submissions` 의 delete 정책은 "작가 본인 또는 관리자가 행 단위로" 지우는 것만 허용한다. 여러 행을 한 번에 지우는 RPC·정책·트리거를 추가하지 않는다.
- 작가 본인이 작품 하나를 지울 때 그 작품의 조각 행이 `parent_id` cascade 로 함께 지워지는 것은 본인 작품의 일부이므로 이 절에 어긋나지 않는다.
- 유일한 예외는 **본인의 계정 삭제**(`delete_own_account`) — 사용자가 자기 계정을 지우면서 자기 작품이 함께 삭제되는 것은 본인 의사이므로 허용. 관리자가 남의 계정을 삭제하는 기능은 없고 만들지 않는다 — **아래 "가입 미완료 계정" 하나만 예외다.**
- **예외 — 관리자 "회원" 탭의 가입 미완료 계정 삭제 (2026.10.1 사용자 승인).** Google·Apple 로그인만 하고 사용자 이름을 정하지 않은 채 나간 계정(로그인 순간 `upsertBaseProfile` 이 빈 프로필 행을 만들고, 가입 창에서 "나중에 할게요"·창 닫기로 남은 것)만 지울 수 있다. 안전장치를 모두 갖춘 형태로만 허용하며, 빼는 변경은 승인 범위 밖이다.
  - **서버 함수 `admin_delete_incomplete_account(p_user)`(`supabase_admin_delete_incomplete.sql`)가 조건을 전부 다시 검사한다**: 호출자가 관리자, 대상의 사용자 이름이 없음, 관리자가 아님, 본인이 아님, **가입 후 24시간 경과**(가입 창을 작성 중인 사람 보호), **작품·댓글 0개**. 화면을 우회해 아무 id 로 불러도 실제 회원은 지워지지 않는다.
  - **한 번에 한 계정**, 확인 창을 거친다. 여러 계정을 한꺼번에 지우는 RPC·버튼은 만들지 않는다.
  - 지울 때마다 `admin_audit_log` 에 `incomplete_account_delete` 로 남는다("기록" 탭).
  - 지워진 사람은 같은 계정으로 다시 로그인하면 처음부터 가입할 수 있다(잃는 데이터가 없다 — 그래서 예외가 가능했다).
- **예외 하나 — 관리자 페이지 "작품" 탭의 선택 삭제 (2026.9.11 사용자 승인).** 음란물·스팸 대량 업로드 대응 수단이 필요하다는 판단으로, 아래 안전장치를 모두 갖춘 형태로만 허용한다. 안전장치를 빼는 변경은 이 승인 범위 밖이다.
  - **한 번에 최대 20건** (`ADMIN_BULK_MAX`, js/admin.js). "전체 선택" 도 20건에서 멈춘다.
  - 삭제 전 **확인 문구 입력**(`confirmDialog` 의 `confirmText`).
  - **DB 에는 여전히 대량 삭제 RPC·정책이 없다.** 클라이언트가 기존 행 단위 delete 정책으로 **한 건씩** 지운다. `supabase_admin_moderation.sql` 에도 그런 RPC 를 넣지 않았다 — 넣지 말 것.
  - 삭제할 때 **Storage 원본 이미지 파일까지** 지운다(음란물 대응에서 행만 지우면 파일 URL 이 그대로 살아 있다).
  - 모든 삭제를 **`admin_audit_log` 에 한 건씩 기록**한다(추가 전용 — update/delete grant 없음).
- 댓글에는 이 절이 적용되지 않는다. 관리자 페이지 "댓글" 탭의 선택 삭제도 같은 20건 상한·확인 문구·기록을 쓰지만, 댓글은 작가의 작품이 아니다.
- 이 규칙과 충돌하는 요청을 받으면 구현 전에 이 절을 근거로 사용자에게 먼저 확인한다.

---

## 14. 관리자 페이지 `/{lang}/admin` (2026.9.9)

- **화면은 왼쪽 탭 레일 + 패널 구조다** (2026.9.11). 탭 순서는 대시보드(방문 통계 → 사용량) · 회원(관리자 목록·업로드 차단) · 디자인 · 작품 · 댓글 · 사이트 옵션 · 신고 · 캠페인 · 작품 처리(풀 대기·조각·썸네일·보기용 이미지) · 공지 · 앱 정보 · 기록 (2026.10.3 사용자 지시로 재배열 — `admin.html` 의 탭 버튼 순서만 바꾸면 되고 패널 위치는 상관없다). **탭을 처음 열 때만 그 탭의 데이터를 읽는다**(예전에는 진입하자마자 9개 요청이 한꺼번에 나갔다). 현재 탭은 주소 해시(`/ko/admin#artworks`)에 남아 새로고침·북마크에도 유지된다. 새 관리 기능은 새 `<section>` 을 알맞은 패널 안에 넣고 `ADMIN_TAB_LOADERS` 에 로더를 건다.
- 파일: `en/admin.html`·`ko/admin.html`(about.html 셸 복제), `js/admin.js`, `css/admin.css`. 헤더의 "관리" 링크는 `auth.js` 의 `updateIdentityUI()` 가 `is_admin` 계정에만 동적으로 만든다(30개 헤더에 숨은 요소를 두지 않기 위해).
- 접근 제어는 이중이다: 화면은 `me.isAdmin` 이 아니면 안내문만 보이고, 데이터는 DB 정책(`reports` 관리자 전용, `delete_mosaic_project` 관리자 검사)이 막는다. 화면 가림만 믿고 정책을 느슨하게 하지 않는다.
- 기능: 신고 목록(대상 링크로 열어 한 건씩 검토, 상태 변경만), 캠페인 목록·제목/설명 수정·격자 이미지 생성·공유 이미지 생성(각각 없는 옛 캠페인만)·개별 삭제(작품은 풀로 복귀하고 곧바로 매칭을 돌려 남은 캠페인에 배치; 크기·이미지 변경은 캠페인 페이지의 reshape), 풀 대기 작품 목록과 "지금 배치" 버튼(매칭 수동 실행), 작품 썸네일 누락 수와 "썸네일 생성"(재생성), 작품 조각(조각 없는 작품 수·"조각 생성"·"전체 다시 생성" — `supabase_mosaic_pieces.sql`), 관리자 목록(지정·해제는 SQL 안내만), DB·Storage 사용량, 방문 통계(오늘·최근 10일 회원/게스트 방문 수 누적 막대그래프와 신규 작품·회원 — `supabase_visit_stats.sql`, `js/auth.js` 의 `recordVisitOnce()` 가 브라우저당 하루 1회 기록), 사이트 옵션 체크박스(16절). 작품 목록(최신순·기간/작가 필터·체크박스 선택 삭제 — 13절의 승인된 예외, 20건 상한·확인 문구·Storage 원본 파일 삭제·기록), 댓글 목록(최신순·체크박스 선택 삭제), 업로드 차단(사용자 이름 검색 → 차단/해제, `admin_set_upload_blocked`), 기록(관리자 삭제·차단 이력 200건, 추가 전용) — 모두 `supabase_admin_moderation.sql` 이 필요하다. **13절의 안전장치를 빼거나 대량 삭제 RPC 를 추가하지 않는다.**
- **오늘 방문자 수는 상단 로고 바로 오른쪽에도 보인다** (2026.12.25 사용자 지시, `auth.js` `showVisitsToday`·`.visits-today`) — 관리자에게만 만들고 요청하며, `admin_visit_stats(1)` 을 탭마다 최대 1분에 한 번 묻는다(열어 둔 페이지는 2분마다). 누르면 관리 화면. 로고와 숫자는 `.logo-side` 하나로 묶는다(상단 바는 넓은 화면에서 칸 3개짜리 grid 라 칸이 늘면 메뉴가 밀린다). 전시장에는 없다.
- **DB 업데이트 (2026.12.24, `supabase_db_updates.sql`·`js/admin-db.js`)** — 배포된 사이트의 `supabase/updates/` 가운데 아직 적용하지 않은 것을 보이고, "내용 보기" 와 "적용하기" 로 하나씩 적용한다(절차·안전장치는 6절). 준비 두 가지(표 만들기 SQL, 서버 함수 배포)가 끝나기 전에는 할 일을 안내한다. 대기 건수는 탭의 배지로 보인다.
- **가입 효과 (2026.12.26, `0090`)** — 대시보드의 방문 통계 아래. 가입 권유마다 최근 30일에 본 횟수·누른 횟수·비율·가입 수와 지금까지의 가입 수(`admin_join_stats`).
- **게임 통계 (2026.12.25, `0071`)** — 대시보드의 방문 통계 아래. 게임 5가지를 쉬운 순서로, 최근 10일 막대(다섯 게임이 같은 눈금)와 오늘·10일·지금까지의 끝낸 판 수, 끝까지 한 비율을 보인다. 숫자는 날짜·게임별 표 `mini_days` 에서 읽으며 손님은 끝낸 횟수만 센다(누구인지 남기지 않는다).
- **그림열매 흐름 (2026.12.27, `0103`)** — 대시보드의 게임 통계 아래. 최근 7·14·30일에 열매가 들어온 곳과 쓴 곳, 회원이 하루에 번 양의 분포, 지금 가진 열매를 보인다. 관리자는 빼고 세며 이름·id 는 보내지 않는다. **하루 60개 넘게 번 회원이 4명 중 1명을 넘으면 게임 보상(`miniRewardsPerDay`)을 60 에서 30 으로 낮추는 것을 검토한다**(10명 미만이면 판단하지 않는다). 하루에 번 양은 번 날의 평균이고, 오늘과 받은 열매(첫 선물·되팔기·선물·관리자 추가)는 뺀다.
- **찜한 고양이 (2026.12.27, `0106`)** — "회원" 탭. 고양이를 찜했지만 아직 함께 살지 않는 회원을 보이고, 이름을 골라 한 명씩 바로 반려묘로 만든다. 여러 명을 한꺼번에 하거나 고양이를 빼앗는 기능은 없다. 회원에게 알리지 않고 `admin_audit_log` 에 `cat_adopt` 로 남긴다.
- **그림열매 선물 (2026.12.27, `0108`, `js/admin-fruits.js`)** — "회원" 탭. 가입을 마친 회원 한 명을 찾아 5~300개(서버 한도 1~500) 가운데 골라 선물한다. 관리자의 열매는 줄지 않고 하루 한도에도 걸리지 않으며, 받은 회원에게 알림과 전시장 선물 카드가 간다. `admin_audit_log` 에 `fruit_add` 로 남는다. 여러 명에게 한꺼번에 주는 기능은 만들지 않는다.
- **전체 공지 (2026.9.13, `supabase_admin_broadcast.sql`)** — "공지" 탭에서 제목(80자)과 내용(500자)을 써서 **모든 회원에게 알림 한 건**을 보낸다. 알림 종에 쌓이고 푸시를 켠 기기에는 바로 뜬다. **되돌릴 수 없으므로**(행이 생기는 순간 트리거가 이미 발송했다) ⓐ 확인 문구 입력, ⓑ 휴대폰에 실제로 어떻게 보이는지 미리보기(제목은 한 줄에서 잘린다 — 7절의 푸시 문구 규칙과 같은 이유), ⓒ 발송 대상 수 표시, ⓓ 발송 중 버튼 잠금(같은 공지가 두 번 나가면 회수할 수 없다), ⓔ `admin_audit_log` 기록을 모두 둔다. 길이 제한은 화면과 RPC **양쪽**에서 막는다 — anon 키로 RPC 를 직접 부를 수 있기 때문이다. 발송은 회원 수만큼 Edge Function 을 부르므로(회원 34명 → 34회, 월 한도 200만) 지금 규모에서는 문제가 없지만, 회원이 수만 명이 되면 한 번에 전체 기기를 읽는 방식으로 바꾼다.
- **가입 미완료 계정 (2026.10.1, `supabase_admin_delete_incomplete.sql`)** — "회원" 탭의 "신규 회원" 아래 절. 사용자 이름이 없는 프로필을 기간 제한 없이 모두(최대 100) 보이고, 가입 24시간이 지난 계정에만 "삭제" 버튼이 있다(13절의 승인된 예외 — 조건·기록은 그 절 참고). 옛 계정 중에는 사용자 이름은 없지만 예전에 저장된 OAuth 이름(`profiles.name`)이 있어 그 이름으로 보이는 경우가 있다.
- `robots.txt` 색인 제외, `sitemap-static.xml` 미등재, `<meta name="robots" content="noindex,nofollow">`. 새 관리자 기능도 같은 원칙으로 이 페이지에 모은다.

---

## 15. DB 사용량·전송량 사전 검토 (필수 · 2026.9.10 확정)

- **Supabase 요금제: Pro Plan** (2026.9.10 대시보드 Organization → Usage 화면으로 확인 — 사용자 제공). 청구 주기는 매월 5일 시작(예: 2026.9.5 ~ 10.5). **월 한도**: Egress(DB·Auth·API 응답 전송량) 250GB · Cached Egress(Storage CDN 을 거친 이미지 전송량 — `/img/` 프록시가 엣지 캐시 미스 때 받아오는 양) 250GB · Storage 100GB · MAU 100,000 · Realtime 동시 접속 500 / 메시지 500만 · Edge Function 호출 200만 · 이미지 변환 100회 · Compute 크레딧 $10(Micro 프로젝트 1개분). **Spend Cap 켜짐** — 한도를 넘으면 추가 과금 대신 기능 제한이 걸린다(Usage 화면 문구 "you are currently not billed for overages"). DB 디스크 용량은 Usage 화면에 없어 미확인(공식 요금표상 Pro 기본 8GB/프로젝트 — 프로젝트 Settings → Compute and Disk 에서 확인). **관리자 페이지 "대시보드 → 사용량" 이 DB·Storage 를 이 한도와 비교한 사용률로 보여준다** (2026.9.12; 한도는 사이트 옵션 `dbLimitGb`·`storageLimitGb`). 전송량은 DB 에서 읽을 수 없어 여전히 대시보드에서만 확인한다. **이 절의 30% 기준은 전송량 월 75GB** 다.
- 사용량 실측(2026.9.5~9.10, 5일): Cached Egress 1.69GB · Egress 0.27GB · Storage 0.35GB · MAU 21 · Realtime 동시 접속 최대 6 — 모두 한도의 1% 미만. Compute 248시간(하루 48시간 = 프로젝트 2개 × 24시간).
- **조직에 프로젝트가 2개다** (2026.9.10 사용자 확인): Weavo 가 쓰는 `kzvheplmtzjmzcxjkxub` 와, Weavo 사이트가 쓰지 않는 `plants`(`zvrbajyulwguzboilnkj`, Nano, Tokyo, 하루 20여 요청). 공식 문서상 유료 조직의 Nano 는 Micro 와 같은 값($0.01344/h ≈ 월 $10)으로 과금되고, $10 크레딧은 프로젝트 1개분이며, Compute 는 Spend Cap 적용 대상이 아니다 → `plants` 를 켜 두는 동안 월 약 $10 이 추가 청구된다. 줄이는 방법은 일시 정지(정지 중엔 과금 없음)·Free 조직으로 이전(무료 2개 한도, 1~2분 중단)·삭제이며 사용자 결정 사항. Weavo 코드·DB 와는 관계없다.
- **개발 지시를 받으면 코드를 고치기 전에 아래를 먼저 계산해 보고한다** (표준 처리 순서 1~2단계에 포함). 보고에 "DB 사용량 영향" 항목을 반드시 둔다.
  1. **페이지 뷰 1회당** DB 에서 받는 행 수·바이트·요청 수 — 현재값 → 변경 후.
  2. **사용자 동작 1회당**(업로드·매칭·reshape·삭제·알림) 전송량과 요청 수. 특히 다른 사용자의 동작마다 반복되는 다운로드(예: 업로드 때 빈 칸 전체 조회)에 주의.
  3. 예상 트래픽(일 뷰 수)을 곱해 **월 전송량**을 추정하고 요금제 한도와 비교한다. **한도의 30% 를 넘길 수 있으면** 설계를 바꾸거나 사용자에게 먼저 확인한다.
  4. 행 수가 커질 수 있는 조회(캠페인 칸·작품·댓글·알림)는 **상한이 있는지**, 1,000행을 넘으면 `fetchAllRows` 를 쓰는지, 불필요한 조인·컬럼을 받지 않는지.
  5. 자주 읽고 잘 안 바뀌는 데이터(기준 격자, 썸네일)는 DB 조회 대신 **Storage + `/img/` 프록시(엣지 캐시)** 로 내보낼 수 있는지.
- 기준 수치(2026.9.9 실측): 4,988칸 캠페인 상세 1회 ≈ 0.7MB·16요청. 30,000칸이면 ≈ 5MB — 하루 1,000뷰에 5GB/일 ≈ 월 150GB 로 Pro 한도(250GB)의 60%, 이 절의 30% 기준을 넘는 규모. (2026.9.10 부터는 격자 PNG + `/img/` 엣지 캐시로 칸 데이터가 DB 전송량을 거의 쓰지 않는다 — 7절)
- 캠페인 크기 제한(칸 ≤ 10,000)·Max rows 같은 상한을 풀 때는 이 절의 계산을 먼저 한다.

## 16. 사이트 옵션 — 모든 옵션은 관리자 화면에서 설정 (필수 · 2026.9.10 확정)

- **화면 표시나 기능 동작을 켜고 끄는 옵션은 예외 없이 관리자 페이지 `/{lang}/admin` 의 "사이트 옵션" 섹션에서 설정할 수 있게 만든다.** JS 상수·하드코딩 플래그·환경변수처럼 배포해야만 바뀌는 옵션은 만들지 않는다. (사용자 지시 2026.9.10)
- 저장소: Postgres 단일 행 테이블 `site_settings`(`id=true` 한 행, `settings jsonb`) — `supabase_site_settings.sql`. 누구나 읽고(anon 포함) 쓰기는 `admin_set_site_settings(p_patch jsonb)` RPC(관리자 검사, 키 병합, 값이 `null` 이면 키 삭제 = 기본값 복귀)로만 한다. 직접 update grant 는 없다.
- 기본값은 **`js/common.js` 의 `SITE_SETTING_DEFAULTS` 한 곳**에만 둔다. DB 행에는 관리자가 바꾼 키만 저장되므로 옵션을 추가해도 SQL 을 다시 실행할 필요가 없다.
- 옵션 하나를 추가하는 절차 (세 곳):
  1. `SITE_SETTING_DEFAULTS` 에 키와 기본값 (camelCase, 예: `showCampaignPreview: false`).
  2. `en/admin.html`·`ko/admin.html` 의 `#adminSettings` 안 알맞은 카드에(카드의 `data-group` 이 위의 분류 단추 12개 가운데 어디에 보일지를 정한다 — 새 카드에는 꼭 붙이고, 없으면 어느 분류에도 숨지 않고 늘 보인다) `<input type="checkbox" data-setting="키" disabled>` 체크박스 한 줄씩 (문구는 HTML 에 언어별로 직접 — 4절). `admin.js` 가 `data-setting` 을 자동으로 묶어 읽고 저장한다. 숫자 옵션은 `type="range"`(또는 `number`)에 `min`·`max` 를 두면 같은 방식으로 묶이고, 문자열 옵션은 `type="text"`·`type="url"`(클래스 `admin-text`)로 묶여 포커스를 잃을 때 저장되고, 색 옵션은 `type="color"`(값 `#RRGGBB`)로 묶이며, 옆의 `<output data-setting-output="키">` 에 값이 표시된다 (2026.9.10, `previewContrast`·`previewTint`).
  3. 기능 코드에서 `getSiteSettings().then(s => …)` 로 읽는다. **오래 열려 있는 페이지(게임)는 `refreshSiteSettings()` 로 다시 읽는다** (2026.9.21): `getSiteSettings()` 는 페이지 수명 동안 promise 하나로 답하므로, 열려 있던 색칠 게임 탭은 관리자가 옵션을 바꿔도 새로고침 전까지 예전 값으로 동작했다(쓸기 방식을 "끝냄" 으로 되돌렸는데 게임 탭은 계속 "표시 남기고 계속" 이던 실제 사례 — 운영 코드는 정상이었다). `refreshSiteSettings()` 는 60초 캐시가 지났을 때만 테이블을 다시 읽는다. 옵션이 "안 먹는다" 는 보고를 받으면 먼저 DB 값(anon 으로 `site_settings` 조회)과 그 페이지를 언제 열었는지를 확인한다. 절대 거부(reject)하지 않고 테이블이 없거나 오프라인이면 기본값을 준다. 페이지당 1회 조회, `sessionStorage` 60초 캐시, 관리자 자신의 저장은 캐시를 즉시 갱신한다.
- 서버에서도 강제해야 하는 옵션(예: 업로드 잠금)은 RLS 정책·RPC 안에서 같은 `site_settings` 행을 읽어 검사한다. 화면 가림만으로 끝내지 않는다.
- 현재 옵션: `kakaoSignIn`(카카오 로그인 단추, **기본 꺼짐**) — 카카오 개발자 사이트의 동의항목(닉네임·프로필 사진·이메일; 이메일은 비즈 앱에서만)과 Supabase 의 Kakao 제공자를 설정하고 `/ko/?kakao` 로 로그인까지 확인한 뒤 켠다. 관리자 "사이트 옵션 → 기본 → 로그인" 카드.
- 현재 옵션: `showCampaignPreview` — 캠페인 페이지 오른쪽 "미리보기" 썸네일 표시, 기본 꺼짐.
- 현재 옵션: `countVisits` — 방문자 수 집계(브라우저당 하루 1회, 회원/게스트 구분 — 게스트로 왔다가 로그인하면 회원 하나로만, 2026.12.25), 기본 켜짐. `record_visit()` 이 서버에서도 검사한다.
- 현재 옵션: `previewContrast`(대비 0~100, 기본 40)·`previewBrightness`(밝기 0~100, 기본 70)·`previewTint`(틴트 색 `#RRGGBB`, 기본 `#DCE4ED`) — 빈 칸 회색. `openCellGrayer(cells, settings)`(common.js)가 캠페인 기준 사진의 평균 명도를 밝기 수준으로 옮기고 편차를 대비만큼 줄이며, `openCellPainter()` 가 그 회색에 틴트 색의 채널별 비율(색조·채도만, 밝기는 쓰지 않음)을 곱해 `rgb()` 문자열로 돌려준다. 무채색 틴트는 순수 회색. 홈·캠페인 카드·캠페인 격자·공유 카드·관리자 미리보기가 모두 이 함수로 그린다. 공유 카드는 만들 때의 값이 구워지므로 바꾼 뒤에는 관리자 캠페인 목록의 "공유 이미지 다시 생성" 으로 다시 만든다 (2026.9.10).
- 현재 옵션: `pieceGrid`(작품 분할 개수 2~12, 기본 7)·`pieceMatchDistance`(조각 색 일치 기준 5~60, 기본 20) — 조각은 `makeArtworkPieces()`(common.js)가 옵션대로 자르고, 서버 매칭 RPC 가 `site_settings` 를 직접 읽어 기준을 강제한다(`supabase_mosaic_pieces.sql`). 분할 개수 변경은 새 업로드부터 적용되고 기존 작품은 관리자 "전체 다시 생성" 으로 바꾼다. 색 기준 변경은 새 업로드부터 적용되며, 기존 조각까지 즉시 맞추려면 옵션 옆 "색 기준 전체 적용" 버튼(정리 즉시 실행 → 대기 조각 재시도 표시 초기화 → 매칭 반복, `supabase_mosaic_pieces_retry.sql`)을 쓴다.
- 현재 옵션: `uploadLimitCount`(계정당 업로드 횟수 1~200, 기본 20)·`uploadLimitMinutes`(그 횟수를 세는 구간(분) 1~240, 기본 10) — `mosaic_submissions` 의 insert 트리거 `enforce_mosaic_submission_rate_limit()` 이 `site_settings` 를 직접 읽어 강제하므로 anon 키로 PostgREST 를 직접 두드려도 우회할 수 없다. 작품을 자른 조각 행(`parent_id is not null`)은 세지 않는다. 같은 트리거가 `profiles.upload_blocked` 도 검사한다 (`supabase_admin_moderation.sql`). 미적용이면 20건/10분 고정값으로 동작한다.
- 현재 옵션: `newMemberPush`(새 회원이 가입을 마치면 관리자에게 알림, **기본 꺼짐** — `0084 new_member_push` 가 적용되며 켠다, 서버에서만 읽음). 관리자 "사이트 옵션 → 푸시 알림" 카드.
- 현재 옵션: `newArtworkPush`(새 작품이 올라오면 관리자에게 알림, **기본 꺼짐** — `0080 new_artwork_push` 가 적용되며 켠다, 서버에서만 읽음). 관리자 "사이트 옵션 → 푸시 알림" 카드.
- 현재 옵션: `pushEnabled`(웹 푸시 사용, 기본 꺼짐)·`pushPublicKey`(VAPID 공개 키)·`pushEndpoint`(Edge Function 주소) — 셋이 모두 채워져야 알림 패널에 "알림 받기" 버튼이 나오고, 트리거가 발송을 요청한다 (`supabase_push.sql`). 공개 키와 주소를 여기에 두는 덕분에 키를 바꿔도 배포가 필요 없다. **비밀 키는 이 화면에도 저장소에도 넣지 않는다** — `site_settings` 는 anon 도 읽을 수 있다.
- 현재 옵션(미니 게임, 2026.12.24): `miniGamesEnabled`(전체 사용, 켜짐 — `mini_start` 도 서버에서 검사)·`miniMatchEnabled`·`miniBrickEnabled`·`miniLandEnabled`·`miniBubbleEnabled`·`miniSwapEnabled`(게임마다, 켜짐)·`miniSoundDefault`(효과음 기본값, 켜짐)·`miniRewardsPerDay`(24시간에 받는 선물 수, 아이템과 열매를 합쳐 0~100, **기본 `null` = 0075 미적용 — 적용되며 60**, 서버가 읽음; 0 이면 화면도 선물을 약속하지 않는다)·`miniFruitChance`(그 선물이 열매일 확률 %, 적용되며 50; 옛 `miniItemsPerDay`·`miniFruitsPerDay` 는 0075 이전 화면만 읽는다)·`miniBrickSpecial`(벽돌 깨기에서 특별 아이템이 나올 확률 %, 25)·`miniLandSpecial`(땅따먹기, 45)·`miniCatTreat`(어느 게임이든 아이템이 고양이 간식일 확률 %, 20 — 0083 이 적용돼야 서버가 읽음). 관리자 "사이트 옵션 → 미니 게임" 카드. 예전 두 게임의 `game*`·`pixel*` 옵션은 화면에서 없앴고 DB 행에 남은 값은 아무도 읽지 않는다.
- 현재 옵션: `networkOrbitSpeed`(네트워크 작가 아이콘 회전 속도 배수 1~10, 기본 3) — 1 이면 5분에 한 바퀴(예전 속도), 3 이면 100초에 한 바퀴다. `js/network.js` 가 그래프를 만들 때 한 번 읽어 `ORBIT_BASE_RAD_PER_MS` 에 곱하므로 바꾼 뒤에는 네트워크 페이지를 다시 열어야 적용된다. 노드를 선택한 동안에는 원래대로 회전이 멈춘다 (2026.9.12). **2026.9.14 부터 로그인한 회원은 네트워크 페이지가 "내 네트워크"(자기 노드 선택 상태)로 열리므로 회전은 "전체 보기" 에서만 보인다** — 옵션을 바꾸고 확인할 때 헷갈리지 않게 관리자 도움말에도 적었다. 마지막에 누른 사람의 네트워크는 프로필에서 뒤로 돌아온 로드(`back_forward`)에서만 복원하고, 메뉴·새로고침 진입은 그 저장값을 버린다.
- 현재 옵션: `dbLimitGb`(DB 디스크 한도 GB, 기본 8)·`storageLimitGb`(Storage 한도 GB, 기본 100) — 관리자 "사용량" 타일이 이 값으로 사용률(%)을 계산해 용량 아래에 함께 보여준다(80% 를 넘으면 붉게). 기본값은 Supabase Pro 기준이며, 요금제를 바꾸면 이 두 숫자만 고치면 되고 배포는 필요 없다. 사용량 자체를 바꾸지는 않는다.
- 현재 옵션(3D 전시장, 2026.12.24): `hallEnabled`(전시장 사용, 기본 켜짐 — **꽃·아이템·간식 RPC 와 실시간 채널 정책도 서버에서 검사**)·`hallArtistRoomMin`(작가 방이 생기는 작품 수, 3)·`hallMainRoomMax`(메인 룸 하나에 거는 작품 수, 20)·`hallShareEnabled`(실시간 위치 공유, 켜짐)·`hallPeopleMax`(한 채널 인원, 12 — 넘으면 다음 번호의 채널)·`hallPerMinute`(전시장 전체의 분당 메시지 상한, 720 — 2026.12.24 `hallSendMs` 대신)·`hallFlowerHours`(꽃이 피어 있는 시간, 24)·`hallItemsEnabled`(게임 뒤 아이템 지급, 켜짐)·`hallTreatSeconds`(간식 효과가 보이는 시간 초, 300 — 0 이면 끔)·`hallTreatTogether`(함께 먹었을 때, 300)·`hallTreatPowers`(간식의 힘, **기본 꺼짐** — 0089 가 적용되며 켠다, 서버에서도 검사)·`hallTreasurePerSnack`(간식 하나의 보물 수, 3)·`hallTreasureDaily`(24시간에 찾는 보물 수, 15)·`hallCatEnabled`(고양이, 켜짐)·`hallPatternEnabled`(그림 조각을 옷 무늬로, 켜짐 — 끄면 누구의 옷에도 보이지 않고 저장된 것은 남음)·`hallSoundDefault`(배경음악 기본값, 켜짐)·`hallMusicVolume`(60)·`hallWaveVolume`(25)·`hallGuestLimit`(로그인 없이 크게 볼 수 있는 그림 수 제한, 켜짐)·`hallGuestViews`(그 수 0~20, 기본 3 — 0 이면 첫 그림부터 권한다)·`hallGuideEnabled`(처음 온 사람에게 사용법 안내, 켜짐 — 끄면 물음·짧은 안내·메뉴의 다시 하기가 모두 사라짐)·`hallWelcomeGift`(가입 선물, **기본 꺼짐** — DB 업데이트 `0060 hall_welcome` 이 적용되며 켠다, 서버에서도 검사)·`hallGiftEnabled`(선물하기, **기본 꺼짐** — `0066 hall_present` 가 적용되며 켠다, 서버에서도 검사)·`hallNamesEnabled`(손 인사와 이름 보이기, 켜짐)·`hallFeelingsEnabled`(표현하기, 켜짐)·`hallChristmas`(크리스마스, **기본 꺼짐** — `0068 christmas` 가 적용되며 켠다, 서버에서도 검사)·`hallChristmasUntil`(마지막 날 `YYYY-MM-DD`, 한국 시각 그날 끝까지, 기본 `2027-01-06` — 날짜가 아니면 꺼진 것)·`hallVisitPush`(회원이 전시장에 오면 관리자에게 알림, **기본 꺼짐** — `0079 hall_visit_push` 가 적용되며 켠다, 서버에서도 검사)·`hallVisitMinutes`(같은 회원을 다시 알리기까지 분 1~240, 10)·`hallSkyEnabled`(달라지는 하늘, 켜짐 — 시각만으로 정하므로 DB 업데이트가 없다). 관리자 "사이트 옵션 → 3D 전시장" 카드. `hallEnabled` 를 끄면 홈·게임·소개의 입구는 `data-hall-link` 요소가 함께 숨는다.
- 현재 옵션(손님, 2026.12.26): `guestGift`(게임 선물 맡아 두기)·`guestGiftMax`(맡아 두는 최대 개수 1~10, 기본 1 = 0104 미적용 — 적용되며 5, 서버에서도 읽음)·`joinStats`(가입 효과 세기) — `guestGift`·`joinStats` 는 **기본 꺼짐**, 0090 이 적용되며 켠다, 서버에서도 검사. 관리자 "사이트 옵션 → 3D 전시장" 카드.
- 현재 옵션(우리의 정원, 2026.12.24): `gardenEnabled`(정원 사용, **기본 꺼짐** — 서버에서도 검사하며 키가 없으면 꺼진 것)·`gardenSeconds`(한 그림 앞에 머무는 시간 초, 5)·`gardenWorks`(물감을 가득 채우는 작품 수, 5)·`gardenStepsSmall`(2)·`gardenStepsLarge`(3)·`gardenStepsBush`(4)·`gardenStepsTree`(5)·`gardenStepsBig`(7)(다 자랄 때까지 물 주는 횟수, 심기 포함)·`gardenBenchGap`(다 자란 큰 나무 벤치 사이 최소 거리 m, 6 — 서버는 읽지 않음)·`gardenFruitEnabled`(그림열매, **기본 꺼짐** — 0069 가 적용되며 켠다, 서버에서도 검사)·`gardenFruitRefill`(물감으로 바로 다시 열기, **기본 꺼짐** — 0072 가 적용되며 켠다, 서버에서도 검사)·`gardenFruitHours`(다시 열리는 시간, 24)·`gardenTendEnabled`(다 자란 식물에 언제나 물감 주기, **기본 꺼짐** — 0076 이 적용되며 켠다, 서버에서도 검사)·`gardenFruitDaily`(24시간에 딸 수 있는 수, 40)·`gardenFruitGiftDaily`(24시간에 선물할 수 있는 수, 10)·`gardenPots`(식물을 화분에 옮겨 담기, **기본 꺼짐** — 0113 이 적용되며 켠다, 서버에서도 검사)·`gardenPotsMax`(한 사람이 담아 둘 수 있는 수 1~50, 10)·`fruitWelcome`(회원에게 한 번 선물하는 그림열매 수 0~1000, **기본 0** — 0100 이 적용되며 100, 서버에서 정함; `gardenFruitEnabled` 도 켜져 있어야 함). 관리자 "사이트 옵션 → 우리의 정원" 카드.
- 현재 옵션(깜짝 선물 상자, 2026.12.27): `stayGifts`(**기본 꺼짐** — 0114 가 적용되며 켠다, 서버에서도 검사; `gardenFruitEnabled` 도 켜져 있어야 함)·`stayMinutes`(첫 상자까지 분 5~60, 20 — 둘째는 두 배)·`stayFruits`(첫 상자의 열매 0~50, 5 — 0 이면 첫 상자 없음). 관리자 "사이트 옵션 → 3D 전시장" 카드.
- 현재 옵션(활동 레벨, 2026.12.27): `activityEnabled`(**기본 꺼짐** — 0101 이 적용되며 켠다, 서버에서도 검사; `gardenFruitEnabled` 도 켜져 있어야 함)·`activityLevelPoints`(한 레벨의 점수, 50)·`activityLevelFruits`(레벨마다 열매, 10)·`activityDailyPoints`(하루 상한, 100)와 종류별 점수·하루 횟수 `activityLook`(1)·`activityLookMax`(30), `Water` 3·6, `Plant` 5·2, `Game` 2·5, `Treat` 1·3, `Walk` 3·2, `Flower` 2·3, `Gift` 2·3. 관리자 "사이트 옵션 → 우리의 정원" 카드.
- 현재 옵션(내 아뜰리에, 2026.12.25): `atelierEnabled`(사용, **기본 꺼짐** — 0070 이 적용되며 켠다, 서버에서도 검사)·`atelierPhotos`(새 폴라로이드 찍기, 켜짐 — 꺼도 붙어 있는 사진은 보인다)·`villageEnabled`(아뜰리에 마을과 개인 정원, **기본 꺼짐** — 0093 이 적용되며 켠다, 서버에서도 검사; `gardenEnabled`·`atelierEnabled` 도 켜져 있어야 함)·`yardEnabled`(마당 꾸미기, **기본 꺼짐** — 0099 가 적용되며 켠다, 서버에서도 검사; `villageEnabled` 도 켜져 있어야 함)·`villageGifts`(마을에 선물하기, **기본 꺼짐** — 0110 이 적용되며 켠다, 서버에서도 검사; `yardEnabled` 도 켜져 있어야 함)·`villageGiftsEach`(한 사람이 놓는 개수 0~10, 2 — 줄여도 이미 놓은 것은 남는다)·`atelierVillage`(놀러 가기 목록, **기본 꺼짐** — 0078 이 적용되며 켠다, 서버에서도 검사)·`atelierLetters`(초대장, **기본 꺼짐** — 0085 가 적용되며 켠다, 서버에서도 검사 — 끄면 초대장으로 열린 문도 닫힘)·`atelierGifts`(선물 남기기, **기본 꺼짐** — 0091 이 적용되며 켠다, 서버에서도 검사; `hallGiftEnabled` 도 켜져 있어야 함). 관리자 "사이트 옵션 → 내 아뜰리에" 카드.
- 현재 옵션(사진첩, 2026.12.27): `hallPhotos`(어디서나 사진 찍기와 내 사진첩, **기본 꺼짐** — 0111 이 적용되며 켠다, 서버에서도 검사; 건네려면 `hallGiftEnabled`, 아뜰리에에서는 `atelierPhotos` 도 켜져 있어야 함). `photoPeople`(사진에 곁의 회원도, **기본 꺼짐** — 0115 가 적용되며 켠다, 서버에서도 검사; `hallPhotos` 나 아뜰리에 사진이 켜져 있어야 함).
- 현재 옵션(고양이, 2026.12.26): `catsEnabled`(고양이 키우기)·`catWalksEnabled`(산책)·`catWearEnabled`(꾸미기) — 모두 **기본 꺼짐**, 0095·0096 이 적용되며 켠다, 서버에서도 검사; `gardenEnabled`·`atelierEnabled` 도 켜져 있어야 함·`catTreats`(친해지는 간식 수, 5)·`catTreatsPerDay`(하루에 세는 간식 수, 3)·`catHungrySteps`(배부름이 한 단계 풀리는 걸음 수 0~3000, 기본 0 — 0117 이 적용되며 300, 서버에서도 읽음; 0 이면 끔)·`catFirstTreats`(처음 찜한 회원에게 주는 고양이 간식 수 0~10, 기본 0 — 0102 가 적용되며 3)·`catWalkGifts`(하루 산책 선물 수, 2)·`catPhotos`(폴라로이드에 내 고양이도, **기본 꺼짐** — 0107 이 적용되며 켠다)·`atelierPhotoCats`(아뜰리에 사진에 주변 고양이도, **기본 꺼짐** — 0112 가 적용되며 켠다, 서버에서도 검사; `catPhotos`·`hallPhotos` 도 켜져 있어야 함)·`catGuestTreats`(놀러 간 집 고양이에게 간식·쓰다듬기, **기본 꺼짐** — 0098 이 적용되며 켠다, 간식은 서버에서도 검사). 관리자 "사이트 옵션 → 고양이 키우기" 카드.
- **선택형 옵션**은 관리자 화면에서 `<select class="admin-select" data-setting="키">` 로 묶는다(2026.9.21 부터 `admin.js` 가 지원: 저장값이 `<option>` 값 중 하나가 아니면 기본값). 지금 쓰는 옵션은 없다.
- **효과음을 더 크게 해 달라는 요청을 받으면** (2026.9.21 에 배운 것): 디지털 신호의 천장은 1.0 이라 그 위로는 "모양" 으로만 커진다 — 휴대폰 스피커와 귀가 민감한 1.4~4kHz 에 에너지를 둔 배음 음색, 칸마다의 소리를 0.15초로 길게, 마지막 단은 0.7 까지 직선이고 그 위는 tanh 로 1.0 에 수렴하는 소프트 클리퍼. `DynamicsCompressor`(threshold −8dB)는 모든 소리를 같은 크기로 눌러 슬라이더가 거의 효과가 없었다.
- 현재 옵션: `appDownloadEnabled`(하단 "Weavo 앱 다운로드" 버튼, 기본 꺼짐)·`appIosAppId`(App Store 앱 번호)·`appIosTeamId`·`appIosBundleId`(아이폰 유니버설 링크 — 둘 다 있어야 `apple-app-site-association` 이 응답)·`appAndroidPackage`(기본 `art.weavo.app`, `.well-known/assetlinks.json` 과 같은 값)·`appAndroidOnPlay`(Play 공개됨, 기본 꺼짐) — 관리자 **"앱 정보" 탭**(2026.10.1 — 처음엔 사이트 옵션 안의 카드였다가 사용자 지시로 별도 탭으로 뺐다; 같은 `site_settings` 행을 쓰며 `loadAdminSettings(scope)` 가 탭별로 입력란을 묶는다). 버튼은 켜져 있고 스토어가 하나 이상 있을 때만, 그리고 앱 안(`WeavoAppBridge`)이 아닐 때만 보인다(`common.js wireAppDownload`): 휴대폰은 `/app` 으로, PC 는 QR 팝업. 모두 공개 값이다. **앱 쪽 설정이 함께 필요하다** — 아이폰 Associated Domains `applinks:weavo.art`, 안드로이드 `weavo.art` `autoVerify` 인텐트 필터. 그 업데이트가 스토어에 나가기 전에는 앱이 있어도 스토어로 간다. DB 사용량: `/app` 열 때마다 `site_settings` 한 줄(약 0.5KB), 아이폰 연결 파일은 Apple CDN 이 1시간 캐시.
- 현재 옵션(디자인 탭, 2026.10.1): `lbArtistBg`·`lbArtistLine`·`lbStoryBg`·`lbStoryLine`(라이트박스 작가 소개·작품 이야기 카드의 배경·테두리 색 `#RRGGBB`)과 각각의 `…Alpha`(불투명도 0~100%, 기본 100 — 밝은 라이트박스에 맞춘 옅은 색). 관리자 **"디자인" 탭**에서 색 고르기 + 색상·채도·명도 슬라이더 + 불투명도 슬라이더로 바꾸고, 우유색 바탕 미리보기와 "기본값으로" 버튼이 있다. HSL 슬라이더는 편집 도구일 뿐 저장값은 최종 hex 하나다(`initAdminDesign`). 적용은 `lightbox.js applyLbCardColors` 가 루트에 `--lb-artist-bg` 등 CSS 변수를 넣고 `css/base.css` 가 같은 기본값을 대체값으로 읽는다 — 옵션을 못 읽어도 기본 모습이다. 같은 날 세 번째 카드 **작업 이야기**(`lbProcessBg`·`lbProcessLine`, 기본 라일락 `#F3EDFB`·`#E7DCF6`)를 추가했다. 새 색 옵션을 추가할 때도 이 탭과 같은 방식(색+불투명도 키 한 쌍)을 쓴다.
- DB 사용량(15절): 옵션을 읽는 페이지 뷰당 요청 1개·약 0.3KB(캠페인 상세 기준 요청 +6%), 옵션을 읽지 않는 페이지는 영향 없음.

---
---

# 아래는 공통 개발 규칙 사본 (`D:\O___GIT\CLAUDE.md`, 2026.9.8 기준)

> 원본이 바뀌면 이 사본도 같이 갱신한다. 위 저장소 고유 규칙과 다른 항목은 저장소 고유 규칙이 우선한다.

# 공통 개발 규칙 (D:\O___GIT 전체)

`D:\O___GIT\` 아래 **모든 저장소에 공통으로 적용**되는, 개발 도구·언어와 무관한 규칙이다.
C++Builder / C# WPF / QMachineStudio 등 **툴체인별 규칙과 프로젝트 고유 규칙은 각 저장소의 `CLAUDE.md`** 에 있다.

- 여기 있는 내용은 각 저장소 `CLAUDE.md` 에도 그대로 남아 있다. 저장소를 단독으로 clone 해도 규칙이 유지되도록 한 **의도된 중복**이다.
- **지침이 서로 다르면 각 저장소의 `CLAUDE.md` 가 우선한다.** (버전 파일 경로, 작성자 표기 형식 등은 프로젝트마다 다르다)

---

## 개발 착수 조건 — 명시적 "개발" 지시가 있을 때만 (필수 · 최우선) (2026.8.3 확정)

> **"보고해 / 검토해 / 제안해 / 분석해 / 알려줘" 처럼 검토·보고를 요청하는 지시에는 코드를 수정하지 않는다.**
> 내용을 **검토만 해서 채팅으로 보고**하고, **개발(코드 수정)은 시작하지 않는다.** 아래 '이슈·수정·개선 요청 표준 처리 순서' 의 자동 진행보다 이 규칙이 우선한다.

- **개발 착수는 "개발해 / 수정해 / 고쳐 / 구현해 / 적용해" 처럼 개발을 명시한 지시가 있을 때만** 한다. 그 지시가 있으면 되묻지 않고 **바로** 표준 처리 순서대로 진행한다.
- 검토·보고 요청에서 개선안이 나오더라도 **제안까지만** 한다. 실제 수정은 사용자가 개발을 지시한 뒤에 시작한다.
- 한 지시에 검토와 개발이 함께 있으면(예: "검토하고 수정해") **개발 지시로 본다.**
- **보고서** — 사용자가 보고서·문서를 만들라고 명시하면 HTML(`.html`) 로 작성한다. (→ '작업 진행 방식' 의 문서 규칙을 따른다) 보고서 작성은 개발 착수가 아니므로 이 규칙에 걸리지 않는다.

---

## 지시한 대로 만들 수 없으면 먼저 확인받는다 (필수 · 최우선) (2026.10.10 확정)

> **지시한 것을 지시한 방식대로 만들 수 없으면, 비슷한 다른 방식으로 바꿔서 자동으로 진행하지 않는다.**
> **왜 안 되는지와 대신 가능한 방법을 먼저 보고하고, 사용자가 "그렇게 해라" 라고 답한 뒤에 개발을 시작한다.**
> 개발 지시("개발해 / 수정해")가 있었더라도 이 경우에는 '이슈·수정·개선 요청 표준 처리 순서' 의 자동 진행이 **멈춘다.**

**왜 생긴 규칙인가** — 2026.10.10 "텔레그램 메시지에 상승·하강 각각 다른 알림음으로 전송" 지시. 텔레그램 봇 API 에는 **메시지별 알림음 지정 기능이 아예 없어서**(소리 관련 항목은 무음 여부 `disable_notification` 뿐) 지시대로는 만들 수 없었다. 그런데 "상승·하강을 서로 다른 채팅방으로 보내고 사용자가 각 방의 알림음을 따로 지정한다" 는 **대체 방식으로 알아서 바꿔 끝까지 개발**했다. 사용자가 원한 것은 "한 채팅방에서 소리만 다르게" 였고, 채팅방이 갈리면 **따로 봐야 해서 더 번거로워** 전부 되돌렸다. 들인 시간이 통째로 버려졌다.

**이런 경우에 해당한다**
- 외부 API·플랫폼·라이브러리가 그 기능을 **제공하지 않을 때**
- 지시한 방식 대신 **다른 구조·다른 사용 방법으로 우회**해야 할 때
- 기능은 되지만 **사용자가 따로 준비·설정해야** 비로소 동작할 때(계정·채널 생성, 외부 앱 설정 등)
- 지시를 그대로 따르면 **다른 기능이 깨지거나 사용 방식이 달라질 때**

**무엇을 보고하나** — 길게 쓰지 않는다. 네 줄이면 된다.
1. 지시한 방식이 **왜 안 되는지** (근거: 공식 문서·코드 위치)
2. 대신 가능한 방법 1~2가지와 **각각의 불편한 점**
3. 사용자가 **추가로 해야 하는 일**이 있으면 그것
4. "이 방식으로 진행할까요?" — 답을 기다린다

**되는 일부터 먼저 하라는 일반 원칙보다 이 규칙이 우선한다.** 방식이 달라지는 개발은 착수 자체가 확인 대상이다.

---

## 이슈·수정·개선 요청 표준 처리 순서 (필수)
**버그 확인 · 수정 요청 · 개선 검토 등 모든 이슈 처리 요청**은 예외 없이 아래 순서대로 진행한다.
단, **착수 자체는 위 '개발 착수 조건' 을 만족해야 한다** — 검토·보고 요청이면 1~2단계(설명·제안)까지만 하고 멈춘다.
권장안 자동 진행과 자동 커밋(7단계)까지 **사용자의 추가 지시 없이 무조건 수행**하며, 이 절차보다 우선하는 예외나 게이트는 두지 않는다.
**커밋 뒤 _로컬_ `main` 병합과 빌드까지 자동으로 수행한다.** (2026.8.19 확정 — 예전의 '병합도 지시가 있을 때만' 규칙을 대체한다)
**원격 푸시는 여전히 자동으로 하지 않는다 — push 를 콕 집어 지시할 때만 수행한다.** 병합 지시 하나를 push 허가로 확대 해석하지 않는다.
→ 아래 **'main 병합 · 원격(origin) 반영 규칙'** 참조.

> 1단계 전에 **반드시 현재 코드를 먼저 확인**해 이슈가 지금도 실재하는지 검증한다. 재현되지 않거나 해당 코드가 없으면 "현재는 문제 없음" 근거를 제시하고 수정 없이 종료한다.

1. **문제점인 경우** — 원인을 찾아 설명하고 개선 방안을 제시한다. (현재 코드 기준 재현·근거 확인)
2. **추가 개발인 경우** — 기존 기능에 부작용이 생기지 않는 개발 방법을 제시한다.
3. **선택이 필요한 경우** — 제시한 개선 방안 중 **권장 사항**을 골라 곧바로 수정·개발을 진행한다. (별도 지시를 기다리지 않고 권장안으로 진행)
4. **1차 적대적 리뷰** — 수정한 코드를 적대적(adversarial) 관점으로 검토한다. **기존 기능에 부작용이 생겼는지, 개선할 점이 있는지** 철저히 검토해 보고한다.
5. **해결** — 발견된 문제점·개선 항목을 수정한다.
6. **2차 적대적 리뷰** — 다시 적대적 리뷰로 남은 문제점·개선점을 검토 보고한다. 문제점이나 개선할 점이 **남아 있으면 5번으로, 없으면 다음으로** 진행한다.
7. **커밋** — 변경을 커밋한다.
8. **로컬 main 병합 (자동)** — 커밋한 브랜치를 _로컬_ `main` 에 병합한다. 버전 체계가 있는 프로젝트는 이때 버전을 매긴다(→ '버전은 병합 시점에 매긴다').
9. **빌드·검증 (자동)** — `main` 에서 빌드하고, 테스트가 있으면 함께 돌려 결과를 보고한다. 실패하면 고치고 7번부터 다시 한다.
   **push 는 하지 않는다** — 원격 반영은 push 를 명시했을 때만.

---

## 응답 언어 규칙

- 클로드 도구 사용 응답 : **한국어**
- 사용자 응답·설명: **한국어** 기본
- 코드 주석: **한국어**
- 로그/에러 메시지 문자열: **영어** (운영 환경에서 콘솔/파일로 남기 때문)
- 사용자가 별도 언어를 명시하면 그 지시를 우선한다.

### 작업 과정에 표시되는 문구는 전부 한국어 (필수) (2026.7.29 확정)

> 위 규칙을 "채팅 답변만 한국어"로 좁게 해석해 진행 상황·도구 설명·할 일 목록이 영어로 표시되던 문제를 막기 위해 **범위를 못 박는다.**
> **사용자 화면에 보이는 문구는 전부 한국어가 기본**이며, 아래 '영어로 두는 것' 목록만 예외다.

**한국어로 쓴다 — 작업 중 사용자에게 보이는 모든 문구**
- 채팅 답변·설명·보고·요약
- 작업 진행 상황 서술 (지금 무엇을 왜 하는지 알리는 중간 멘트)
- **도구 호출 설명(description)** — Bash 등 도구를 실행할 때 함께 표시되는 한 줄 설명
- **할 일 목록(TODO) 항목**, 작업 제목, 계획(plan) 문구
- 사용자에게 묻는 질문과 선택지·헤더
- 서브에이전트에 주는 지시와 그 결과 보고
- **커밋 메시지**, PR 제목·본문
- 코드 주석, 버전 히스토리 기록

**영어로 둔다 — 예외**
- 프로그램이 콘솔·파일로 남기는 **로그/에러 메시지 문자열** (운영 중 분석용이라 영어 유지)
- 코드 식별자·명령어·파일 경로·git 브랜치 이름(kebab-case) 등 **그대로 써야 동작하는 문자열**
- 인용한 원문 출력(컴파일러 메시지, 외부 도구 출력, 스택 트레이스)은 **번역하지 말고 원문 그대로** 붙이고, 필요하면 한국어 해설을 덧붙인다.

한국어 문장 안에서도 기술 용어·문법 키워드(`FUNCTION`, `switch`, `merge`, `worktree` 등)는 억지로 번역하지 않고 원문을 유지한다.

---

## 작업 진행 방식 (커밋 메시지 · 문서 · 파일 생성)

> 문제 대응·수정·커밋 절차는 위 **"이슈·수정·개선 요청 표준 처리 순서"** 를 따른다. (머지/푸시는 명시적 지시가 있을 때만) 아래는 그 과정에서 함께 적용하는 공통 규칙이다.

- 커밋할 때는 커밋 메시지에 수정 사항을 **최대한 요점만 간결하게** 기록한다.
- **버전은 브랜치가 아니라 `main` 병합 시점에 매긴다 (필수)** (2026.8.18 확정)
  버전은 **브랜치에서 만드는 값이 아니라 `main` 에 합쳐진 순서**다. 세션마다 브랜치에서 각자 번호를 붙이면 반드시 겹치고,
  그 사실을 병합할 때에야 알게 되어 버전 파일·히스토리·커밋 제목을 모두 다시 고쳐야 한다.
  - **브랜치에서는 버전 파일(버전 단일 출처·히스토리 파일)을 수정하지 않는다.** 변경 요약은 **조각 파일**로 남긴다
    (파일 이름을 브랜치마다 다르게 지어 충돌이 물리적으로 나지 않게 한다 — 경로·형식은 각 저장소 `CLAUDE.md` 참고).
  - **브랜치 커밋 제목에는 버전을 넣지 않는다** — `<프로젝트>: <요약>`
  - `main` 에 병합한 뒤, **현재 버전을 읽어서** +1 하고 조각을 히스토리 파일에 합치는 커밋을 만든다.
    **이 커밋의 제목만 버전으로 시작한다** — `v<버전> <프로젝트>: <요약>`
    (예: `v1.0.95 TossTrader: 관심 종목의 해외 주식 이름에 [해외] 표시`)
  - 조각이 여럿이면 **버전은 하나만 올리고** 그 항목에 모두 담는다(그 판에 실제로 들어간 변경 전부).
  - 버전을 맨 앞에 두면 `git log --oneline --first-parent` 에서 세로로 정렬돼 어느 커밋이 어느 판인지 한눈에 들어온다.
    제목 **끝에 `(v1.0.95)` 처럼 다시 붙이지 않는다.** 버전 체계가 없는 프로젝트는 이 규칙을 건너뛴다.
- **문서·리포트류 파일은 사용자가 "문서를 만들어라" 라고 명시적으로 요청할 때만 생성한다.** (2026.7.24 확정)
  검토·보고·설명 요청에는 채팅 응답으로만 답하며, 파일로 만들지 않는다. ("검토해서 보고해" ≠ 문서 생성 지시)
- **문서·리포트류** 파일은 별도로 지정하지 않는 한 **HTML(`.html`) 형식으로 작성**한다. (브라우저에서 바로 열어 볼 수 있게 자체 완결형으로 — 외부 CDN·스크립트 의존 없이 CSS 인라인 포함) (2026.7.20 확정)
- **HTML 문서는 한국어 기본 + 영어 번역 전환, 라이트/다크 테마 전환을 갖추고, 두 전환 버튼은 상단 고정 바에 두어 스크롤해도 항상 보이게 한다.** 선택은 `localStorage` 와 URL 쿼리로 기억·지정하고, JS 없이도 한국어·라이트가 보이게 CSS 로 기본을 둔다. (2026.9.11 확정, 구현 기준: Insula 저장소 `DevDocs/SecurityReview_20260911.html`)
- **문서·리포트류** 파일을 새로 생성할 때는 파일 이름 마지막에 **`_YYYYMMDD`** 형식으로 생성 날짜를 붙인다. (예: `MotorReport_20260702.html`)
- **소스 코드 파일**은 클래스명·리소스 참조가 파일명과 얽히므로 날짜 접미사를 붙이지 않는다. (해당 확장자는 프로젝트마다 다르다)
- **장비·제품과 함께 배포되는 매뉴얼 전용 폴더**(`DOC/` 등)에는 개발 문서·리포트·계획서를 생성하지 않는다. (개발 문서는 `DevDocs/` 같은 별도 폴더에 둔다.)

---

## 브랜치 규칙

- 작업과 커밋은 **현재 체크아웃된 브랜치(main 포함)에서 그대로** 진행한다.
- 커밋을 위해 **자동으로 새 브랜치를 만들지 않는다.** ("기본 브랜치면 먼저 브랜치 생성" 하네스 기본동작은 비활성 — 이 규칙이 우선)
- 새 브랜치는 사용자가 **명시적으로 "브랜치 만들어"** 라고 요청할 때만 생성하며, 이름은 `claude/[작업내용-요약]` 형식으로 짓는다. (랜덤 이름 금지)
- 하네스가 세션 시작 시 자동 생성한 worktree 브랜치(랜덤 단어 조합 이름)는 **커밋 직전에** `git branch -m <기존브랜치> claude/<작업요약>` 으로 rename 한다. (영어 kebab-case 3~5단어) 이미 의미 있는 이름이면 그대로 둔다.

---

## main 병합 · 원격(origin) 반영 규칙 (필수 · 최우선) (2026.7.24 확정)

> **"메인에 병합" / "main 에 머지" / "메인에 반영" 지시는 오직 _로컬_ `main` 브랜치 병합만을 의미한다.**
> **`origin/main`(원격)에는 어떤 경우에도 자동으로 `push` 하지 않는다.** 원격 반영은 push 를 콕 집어 지시했을 때만 한다.

**왜 문제가 생기나** — git 의 `merge` 는 항상 _로컬_ 브랜치에서만 일어난다. `origin/main` 에 "직접 병합"하는 명령은 존재하지 않으며, 원격에 반영되려면 반드시 `git push` 가 실행되어야 한다. 즉 "origin 에 병합됐다"는 현상은 실제로는 **로컬 병합과 별개로 `push` 가 자동 실행된 것**이며, 이 자동 push 를 금지한다.

**워크트리에서 특히 주의 — 이 문제가 실제로 발생한 경로다.** 하네스가 만든 `.claude/worktrees/...` 워크트리(브랜치 `claude/xxx`)에서 작업 중이면, `main` 은 이미 기본 워크트리(저장소 루트)에 checkout 되어 있어 워크트리 안에서 `git checkout main` / `git switch main` 이 **`fatal: 'main' is already checked out at ...`** 로 실패한다. 이때 **절대 아래 명령으로 우회하지 않는다:**
> ❌ `git push origin HEAD:main`  ❌ `git push origin claude/xxx:main`  ❌ `git push origin main`
> — 이들은 로컬 main 을 건너뛰고 **origin/main 을 직접 갱신**한다. 바로 이것이 "로컬이 아닌 origin 에 병합되는" 문제의 원인이다.

**로컬 main 에 병합하는 올바른 방법** — `main` 이 checkout 되어 있는 기본 워크트리(저장소 루트)에서 병합한다. push 는 하지 않는다.
```bash
git worktree list                          # [main] 이 붙은 경로(저장소 루트) 확인
git -C "<[main] 경로>" merge claude/xxx     # 그 경로에서 로컬 병합만 수행
```

**규칙 요약**
- **커밋했으면 로컬 `main` 병합과 빌드까지 자동으로 한다** (2026.8.19 확정). 따로 "메인 머지" 라고 말하지 않아도 된다.
- "메인에 병합/머지/반영" → **로컬 `main` 병합까지만.** `git push` 는 하지 않는다.
- **병합 지시 ≠ push 지시.** 둘은 서로 다른 별개의 명시적 지시이며, 병합 지시 하나를 push 허가로 확대 해석하지 않는다.
- 원격 반영은 **"푸시해 / origin 에 올려 / 원격에 push / `git push` 해줘"** 처럼 push 를 명시했을 때만 수행한다.
- 현재 브랜치가 `main` 이고 `origin/main` 을 추적 중이어도 로컬 커밋·병합 뒤 **자동 push 금지.** 로컬이 `ahead` 로 남는 것이 정상이다.
- 로컬 main 병합이 불가능한 상황(충돌, 워크트리 제약 등)이면 **origin 으로 우회하지 말고 멈춰서 사용자에게 보고**한다.

---

## 수정 사항 기록 (버전 히스토리)

> 기록 파일의 **이름·경로와 작성자 표기 형식은 프로젝트마다 다르다.** 각 저장소 `CLAUDE.md` 를 확인하고 **기존 파일에 쓰인 형식을 그대로** 따른다.

- 코드를 수정한 후에는 그 프로젝트가 사용하는 **버전 정보 / 히스토리 파일**에 변경 내용을 기록한다.
  단, **브랜치에서 작업 중이면 히스토리 파일을 직접 고치지 않고 조각 파일에 쓴다** — 위 '버전은 병합 시점에 매긴다' 참고.
  조각의 내용 형식(사용자 관점 · 한 줄 · 접두어)은 히스토리 파일에 쓸 때와 똑같다.
- **이슈별로 한 줄**, 한 줄에 **100글자 내외**로 간단하게 기록한다.
- 개발자 상세가 아니라 **사용자 관점**으로 쓴다 — 어떤 기능·이슈가 어떻게 바뀌었는지.
- 접두어: 버그 수정 `fix:`, 신규 기능 `feat:`, 정리·리팩터링 `chore:`
- 같은 날짜의 항목은 **최근 작업이 위쪽**에 오도록 기록한다.

---

## 공통 개발 원칙

- **기존 코드 스타일과 구조를 존중하며 최소 변경 원칙**을 따른다. 리팩터링은 요청받았을 때만 수행한다.
- **새 기능을 임의로 추가하지 않는다.** 요청 범위 밖의 리팩터링·재구조화·추상화는 사용자에게 먼저 확인한다.
- 동작 안정성을 최우선으로 하고, 기능 추가보다 **기존 동작 보존**이 더 중요할 수 있음을 항상 고려한다.
- 운영 중 장애 분석이 가능한 구조를 선호한다.
- 과도한 최신 문법·불필요한 추상화보다 **읽기 쉽고 유지보수하기 쉬운 코드**를 우선한다.
- 읽기 쉬운 구조와 명확한 함수 분리를 우선한다.
- 코드 주석은 한국어로 작성하고, "무엇을" 보다 **"왜"** 를 중심으로 쓴다.
- 추상적인 설명만 하지 말고 **바로 적용 가능한 예시**를 함께 제공한다.

---

## 최종 원칙

Claude 는 항상 아래를 우선 고려한다.

- 안정성
- 기존 동작 보존
- 운영 중 분석 가능성
- 유지보수성
- 실무 적용 가능성
