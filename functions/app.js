// /app — the one address behind the "Get the Weavo app" QR code and the
// footer button (2026-10-01).
//
//   * App installed: the phone never gets here. iPhone universal links
//     (/.well-known/apple-app-site-association) and Android app links
//     (/.well-known/assetlinks.json) hand weavo.art/app straight to the app.
//   * Inside the app (it was opened on this address and loaded it in its
//     WebView): go to the home page — the app's bridge is the tell.
//   * iPhone / iPad: the App Store. Android: Google Play.
//   * A computer, or a store not set up yet: a small page with the QR code
//     and whichever store buttons exist.
//
// Why a page and not a plain 302: the server cannot tell the app's WebView
// from a phone browser (the app is recognised only by window.WeavoAppBridge,
// which exists in the page), and redirecting the app to its own store page
// would be the one wrong answer. The script waits a moment for the bridge.
// Store ids live in the admin page's site options (functions/_lib/app-links.js).
//
// Whoever gets here is counted for the admin page (2026-12-27): iPhone,
// Android or other, once a day per device like js/auth.js recordVisitOnce(),
// bots (the words of PROGRAMS in js/auth.js, and link previews) and the app left out. The page sends the one word to this same address
// and goes on to the store without waiting: a beacon outlives the page, and
// here it needs neither a new connection nor a CORS preflight, which going to
// the database directly would. onRequestPost passes it on (record_app_visit,
// supabase/updates/0121_app_visits.sql).
import { loadAppSettings } from './_lib/app-links.js';
import { pgCall } from './_lib/supabase.js';

function detectLang(request) {
  const cookie = request.headers.get('Cookie') || '';
  const m = cookie.match(/(?:^|;\s*)weavoLang=(en|ko)/);
  if (m) return m[1];
  return /^ko\b|,\s*ko\b/i.test(request.headers.get('Accept-Language') || '') ? 'ko' : 'en';
}

const TEXT = {
  ko: {
    title: 'Weavo 앱', heading: 'Weavo 앱으로 열기',
    hint: '휴대폰 카메라로 QR 코드를 찍어 주세요. 앱이 있으면 바로 열리고, 없으면 스토어로 이동합니다.',
    soon: '앱 스토어 준비 중입니다. 지금은 웹사이트에서 이용해 주세요.',
    moving: '스토어로 이동하는 중…', home: 'Weavo 웹사이트로 가기',
  },
  en: {
    title: 'Weavo app', heading: 'Open in the Weavo app',
    hint: 'Scan the QR code with your phone camera. It opens the app if you have it, or the app store if you do not.',
    soon: 'The app is not in the stores yet. For now, use the website.',
    moving: 'Opening the store…', home: 'Go to the Weavo website',
  },
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequestPost({ request, waitUntil }) {
  const kind = await request.text().catch(() => '');
  if (['ios', 'android', 'other'].includes(kind)) waitUntil(pgCall('record_app_visit', { p_kind: kind }));
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestGet({ request }) {
  const lang = detectLang(request);
  const t = TEXT[lang];
  let app = { enabled: false, ios: null, android: null };
  try { app = await loadAppSettings(); } catch (e) { /* settings unreadable: show the plain page */ }
  const ios = app.enabled ? app.ios : null;
  const android = app.enabled ? app.android : null;
  const home = `/${lang}/`;
  const stores = [ios && `<a class="store" href="${esc(ios)}">App Store</a>`, android && `<a class="store" href="${esc(android)}">Google Play</a>`]
    .filter(Boolean).join('');

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(t.title)}</title>
<link rel="icon" href="/logo-96.png?v=20261225">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<!-- media=print until it is here: a stylesheet still on its way would hold up the script below. -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=swap" media="print" onload="this.media='all'">
<style>
  /* The site's cream room and plump buttons (css/kit.css), written out here:
     this page loads no stylesheet of the site's. */
  body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px 16px;background:#fff6e3;color:#5a3f30;
    font-family:'Pretendard',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-synthesis:style;}
  main{position:relative;box-sizing:border-box;width:min(420px,100%);padding:26px 30px 28px;border-radius:38px;background:#fffdf7;text-align:center;box-shadow:0 7px 0 #e8cfa8,0 22px 44px rgba(122,80,38,.13);}
  main::before{content:'';position:absolute;inset:10px;border:2px dashed #efd9b4;border-radius:29px;pointer-events:none;}
  main > *{position:relative;}
  h1,.store,.home,.status{font-family:'Jua','Pretendard',sans-serif;font-weight:400;}
  .doll{display:block;width:150px;height:150px;margin:0 auto;}
  h1{margin:8px 0 18px;font-size:27px;line-height:1.3;word-break:keep-all;}
  .qr{display:block;width:200px;height:200px;margin:0 auto;padding:12px;border-radius:20px;background:#fff;box-shadow:0 0 0 2px #efd9b4;image-rendering:pixelated;}
  p{margin:18px 0 0;font-size:15px;line-height:1.65;color:#86664f;word-break:keep-all;text-wrap:balance;}
  .status{font-size:20px;color:#5a3f30;}
  .stores{display:flex;justify-content:center;gap:12px;margin-top:20px;flex-wrap:wrap;}
  .store,.home{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:48px;padding:1px 24px 0;border-radius:999px;color:#5a3f30;font-size:18px;line-height:1.2;text-decoration:none;}
  .store{background:#ffd97a;box-shadow:0 4px 0 #e9b548,0 8px 18px rgba(122,80,38,.16);}
  .home{margin-top:20px;background:#f8e8cc;font-size:17px;}
  .store:active{transform:translateY(3px);box-shadow:0 1px 0 #e9b548;}
  a:focus-visible{outline:3px solid #d9603f;outline-offset:2px;}
  @media (max-height:720px){ .doll{width:104px;height:104px;} }
  .moving .qr,.moving .hint{display:none;}
</style>
</head>
<body>
<main id="m">
  <img class="doll" src="/hall/play-cheer.webp?v=1" width="150" height="150" alt="">
  <h1>${esc(t.heading)}</h1>
  <img class="qr" src="/app-qr.svg" width="200" height="200" alt="QR: weavo.art/app">
  <p class="hint">${esc(stores ? t.hint : t.soon)}</p>
  <p class="status" id="st" hidden>${esc(t.moving)}</p>
  ${stores ? `<div class="stores">${stores}</div>` : ''}
  <a class="home" href="${esc(home)}">${esc(t.home)}</a>
</main>
<script>
(function () {
  var IOS = ${JSON.stringify(ios)}, ANDROID = ${JSON.stringify(android)}, HOME = ${JSON.stringify(home)};
  // One more for the admin page. Nothing waits for it and nothing depends on it.
  function count(ua, kind) {
    try {
      if (navigator.webdriver || /WeavoApp|bot|crawl|spider|slurp|headless|lighthouse|pageburst|google-|-google|googleother|google web preview|compatible;|scrap|preview|externalhit|meta-external|whatsapp|inspectiontool/i.test(ua)) return;
      var day = new Date(Date.now() + 324e5).toISOString().slice(0, 10); // the date in Korea, which has no summer time
      try {
        if (localStorage.getItem('weavoAppVisit') === day) return;
        localStorage.setItem('weavoAppVisit', day);
      } catch (e) { /* no storage: counted each time */ }
      if (navigator.sendBeacon && navigator.sendBeacon('/app', kind)) return;
      fetch('/app', { method: 'POST', body: kind, keepalive: true }).catch(function () {});
    } catch (e) { /* statistics never hold anybody up */ }
  }
  function go() {
    if (window.WeavoAppBridge) { location.replace(HOME); return; }
    var ua = navigator.userAgent || '';
    var apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    count(ua, apple ? 'ios' : android ? 'android' : 'other');
    var target = apple ? IOS : (android ? ANDROID : null);
    if (!target) return;
    document.getElementById('m').className = 'moving';
    document.getElementById('st').hidden = false;
    location.replace(target);
  }
  setTimeout(go, 350);
})();
</script>
</body>
</html>`;
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}
