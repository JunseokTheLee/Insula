// Makes hall/tips/<key>.webp: the two pictures of every tip of the day (js/hall-tips-plan.js), side by side — what one does, and what
// comes of it. They are photographs of the real hall, opened in a headless Chrome at its addresses for trying things out (?mock…).
//
//   node tools/tip-pictures.js                      → all of them
//   node tools/tip-pictures.js lot tent             only these
//   node tools/tip-pictures.js --proof proof.jpg    also all there are on one sheet, as large as made and as small as on a telephone
//   node tools/tip-pictures.js --sheet proof.jpg    only that sheet, out of the files that are there
//
// Run it again after something in them has changed its looks, look at the sheet, and raise V in js/hall-tips-plan.js. SCENES below says how
// each is set up. Where a tip has no button, its scene answers the spot to press in the first picture: it is told at the end, for TAPS in
// js/hall-tips-plan.js.
//
// RULES: no lettering (one file serves both languages), nothing of the screen but the scene itself, and no artwork of a member: the
// database is never asked, all it would answer is made up here (answer), and the pictures on the walls are drawn by paint().
//
// Needs Google Chrome (CHROME=... to point at it) and the internet (three.js comes from the CDN the site uses); sharp is the one
// wrangler brought along in node_modules. SOFT=1 draws without the graphics card: slow. This folder is not served
// (functions/tools/[[path]].js: 404).
"use strict";
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const sharp = require('../node_modules/sharp');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'hall/tips'), SIZE = 360, VIEW = 720;       // SIZE: the same as in js/hall-tips-plan.js; VIEW: the page, drawn twice as fine
const QUIET = ['folk', 'blots', 'catfruits', 'nose', 'activity', 'stay', 'power', 'neighbours'];       // (?mock&no…)
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ==================== the made-up hall ====================
const ARTISTS = ['a1', 'a2', 'a3', 'a4'].map((k, i) => ({ id: `00000000-0000-4000-8000-00000000000${i + 1}`, username: '·', avatar_url: null }));
const WORKS = Array.from({ length: 22 }, (_, i) => {
  const url = `https://kzvheplmtzjmzcxjkxub.supabase.co/storage/v1/object/public/artwork/tips/${i + 1}.png`, by = ARTISTS[i < 10 ? i >> 1 : 1 + i % 3] || ARTISTS[0];
  return { id: i + 1, author_id: i < 10 ? `10000000-0000-4000-8000-00000000000${i >> 1}` : by.id, author_name: '·', art_title: '·', art_material: null, art_completed_date: null, image_url: url, thumb_url: url, created_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() };
});
// Plain little pictures for the walls: a boat, a flower, hills, a fish …
function paint(n) {
  const T = [
    ['#bfe3ee', '<circle cx="300" cy="90" r="46" fill="#ffd36b"/><path d="M0 220q50-30 100 0t100 0 100 0 100 0v180H0z" fill="#5fb0cf"/><path d="M120 210h150l-30 50h-90z" fill="#f08a6c"/><path d="M190 70v130h-70z" fill="#fffaf0"/><path d="M202 90v110h60z" fill="#ffe3a0"/>'],
    ['#ffe9c2', '<path d="M196 190h10v190h-10z" fill="#6fae6a"/><path d="M200 320q-80-10-90-80 80 10 90 80zM204 340q70-10 84-70-76 6-84 70z" fill="#8cc98a"/><g fill="#f2849a"><circle cx="200" cy="90" r="46"/><circle cx="262" cy="136" r="46"/><circle cx="238" cy="206" r="46"/><circle cx="162" cy="206" r="46"/><circle cx="138" cy="136" r="46"/></g><circle cx="200" cy="154" r="40" fill="#ffd36b"/>'],
    ['#fbd9cf', '<circle cx="110" cy="110" r="50" fill="#f6a04d"/><path d="M0 300 130 130l110 150 70-80 90 110v90H0z" fill="#8f86c9"/><path d="M0 330q100-60 200 0t200 0v70H0z" fill="#7cbf8e"/>'],
    ['#cfe8d4', '<path d="M90 200q100-110 200 0-100 110-200 0z" fill="#f6a04d"/><path d="m280 200 70-56v112z" fill="#ef7f63"/><circle cx="140" cy="186" r="12" fill="#4a3a33"/><path d="M200 150q30 50 0 100" stroke="#fff4dc" stroke-width="12" fill="none"/><g fill="#fffaf0"><circle cx="70" cy="110" r="12"/><circle cx="96" cy="76" r="8"/></g>'],
    ['#d9d2f1', '<path d="M250 60a110 110 0 1 0 90 180A120 120 0 0 1 250 60z" fill="#ffe08a"/><g fill="#fffaf0"><circle cx="90" cy="90" r="9"/><circle cx="330" cy="110" r="9"/><circle cx="60" cy="230" r="7"/><circle cx="310" cy="50" r="6"/></g><path d="M0 340q100-50 200 0t200 0v60H0z" fill="#7d8fd0"/>'],
    ['#fff3d6', '<g fill="none" stroke-width="30"><path d="M50 320a150 150 0 0 1 300 0" stroke="#ef7f63"/><path d="M82 320a118 118 0 0 1 236 0" stroke="#ffc94a"/><path d="M114 320a86 86 0 0 1 172 0" stroke="#7cbf8e"/><path d="M146 320a54 54 0 0 1 108 0" stroke="#6fb3dd"/></g><g fill="#cfe6f2"><circle cx="60" cy="326" r="34"/><circle cx="100" cy="330" r="28"/><circle cx="300" cy="330" r="28"/><circle cx="342" cy="326" r="34"/></g>'],
  ], [ground, body] = T[n % T.length], [w, h] = [[640, 480], [480, 600], [560, 560]][n % 3], k = Math.max(w, h) / 400;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${ground}"/><g transform="translate(${(w - 400 * k) / 2} ${(h - 400 * k) / 2}) scale(${k})">${body}</g></svg>`)).png().toBuffer();
}
// What the database would say: { status, type, body }.
const painted = new Map();
async function answer(url) {
  const u = new URL(url), json = (body, status = 200) => ({ status, type: 'application/json', body: Buffer.from(JSON.stringify(body)) }), art = u.pathname.match(/artwork\/tips\/(\d+)\.png$/);
  if (art) { const n = Number(art[1]); if (!painted.has(n)) painted.set(n, await paint(n)); return { status: 200, type: 'image/png', body: painted.get(n) }; }
  if (/\/rest\/v1\/mosaic_submissions$/.test(u.pathname)) { const ids = (u.searchParams.get('id') || '').match(/\d+/g); return json(ids ? WORKS.filter(w => ids.includes(String(w.id))) : WORKS); }
  if (/\/rest\/v1\/(profiles|site_settings)$/.test(u.pathname)) return json([]);
  return json({ message: 'not here' }, 404);
}

// ==================== the browser ====================
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function serve() {
  const server = http.createServer((q, a) => {
    const at = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), f = [at, at + '.html'].find(k => { try { return fs.statSync(k).isFile(); } catch (e) { return false; } });
    if (!f || !path.resolve(f).startsWith(path.resolve(ROOT))) { a.writeHead(404); a.end(); return; }
    a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(a);
  });
  return new Promise(go => server.listen(0, '127.0.0.1', () => go(server)));
}
function findChrome() {
  return [
    process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(p => p && fs.existsSync(p)) || (() => { throw new Error('Google Chrome not found; set CHROME=<path to it>'); })();
}
// One page for all scenes. page.open(query) · page.run(f, ...args) calls f in there, K is kit() below · page.snap() → PNG, SIZE square
async function browser() {
  const server = await serve(), base = `http://localhost:${server.address().port}`, profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tip-pictures-'));
  const child = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...(process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
    '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let ws = null, last = '';
  const close = async () => { try { ws.close(); } catch (e) { /* never opened */ } child.kill(); server.close(); await sleep(500); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { /* left in the temp folder */ } };
  try {
    for (let i = 0; i < 100 && !ws; i++) {
      await sleep(200);
      try { const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0], t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(k => k.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch (e) { /* not yet */ }
    }
    if (!ws) throw new Error('Chrome did not start');
    await new Promise((go, no) => { ws.addEventListener('open', go); ws.addEventListener('error', () => no(new Error('no line to Chrome'))); });
    let id = 0; const waiting = new Map(), errors = [];
    const send = (method, params = {}) => new Promise((go, no) => { const i = ++id; waiting.set(i, [go, no, method]); ws.send(JSON.stringify({ id: i, method, params })); });
    ws.addEventListener('message', async m => {
      const d = JSON.parse(m.data), w = waiting.get(d.id);
      if (w) { waiting.delete(d.id); if (d.error) w[1](new Error(`${w[2]}: ${d.error.message}`)); else w[0](d.result); }
      else if (d.method === 'Runtime.exceptionThrown') errors.push((d.params.exceptionDetails.exception || {}).description || d.params.exceptionDetails.text);
      else if (d.method === 'Fetch.requestPaused') {
        const r = await answer(d.params.request.url), headers = { 'content-type': r.type, 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
        send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: d.params.request.method === 'OPTIONS' ? 204 : r.status, responseHeaders: Object.entries(headers).map(([name, value]) => ({ name, value })), body: d.params.request.method === 'OPTIONS' ? '' : r.body.toString('base64') }).catch(() => { /* the page has gone on */ });
      }
    });
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co/*' }] }); await send('Network.setBlockedURLs', { urls: ['*googletagmanager*', '*google-analytics*'] });
    await send('Emulation.setDeviceMetricsOverride', { width: VIEW, height: VIEW, deviceScaleFactor: 2, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${kit})()` });
    const ev = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };
    const page = {
      errors, close, sleep, run: (f, ...args) => ev(`(${f})(...${JSON.stringify(args)})`),
      // loud: what is else kept away from every scene (QUIET) and belongs to this one
      async open(query, ...loud) {
        last = query; const quiet = QUIET.filter(k => !loud.includes(k)).map(k => '&no' + k).join(''); await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: `${base}/ko/hall?${/mock=/.test(query) ? '' : 'mock=0&'}${/sky=/.test(query) ? '' : 'sky=clear&'}${query}${quiet}` });
        for (let i = 0; ; i++) { if (await ev('!!(window.K && K.ready())').catch(() => false)) break; if (i > 160) throw new Error(`the hall did not open: ${query} ${errors.slice(-3).join(' | ')}`); await sleep(250); }
        await ev('K.start()'); await sleep(1200);
      },
      // f: in there, answers true once it is so
      async until(f, seconds = 12) { for (let i = 0; i < seconds * 5; i++) { if (await ev(`(${f})()`)) return; await sleep(200); } throw new Error(`waited in vain (${last}): ${f}`); },
      async snap(wait = 500) { await sleep(wait); const r = await send('Page.captureScreenshot', { format: 'png' }); return sharp(Buffer.from(r.data, 'base64')).resize(SIZE, SIZE, { kernel: 'lanczos3' }).png().toBuffer(); },
    };
    return page;
  } catch (e) { await close(); throw e; }
}

// ==================== in the page ====================
// Runs before anything else there. K.cam({ x, y, z, yaw, pitch, dist, fov }): the lens looks at x, y, z from `dist` metres away, in the
// direction yaw (as a doll's: 0 is toward -z), pitch above it. Nothing gives way to it that the hall would take out of its own camera's way.
function kit() {
  const K = window.K = { lens: null }, h = () => window.__hall;
  CanvasRenderingContext2D.prototype.fillText = CanvasRenderingContext2D.prototype.strokeText = () => { /* no lettering, on no sign and no plate */ };
  K.ready = () => !!h() && !!document.getElementById('hall') && document.getElementById('hall').classList.contains('ready') && !!h().room && (!/room=(garden|village|atelier|gallery)/.test(location.search) || !!h().world.debug.plan);
  K.A = { colors: ['#f2a48f'], head: 'sprout', face: null, neck: null, skin: 'cream', patches: [] };        // the one all tips are about
  K.B = { colors: ['#8fb6e6'], head: 'straw_hat', face: null, neck: null, skin: 'cream', patches: [] };      // who is with them
  K.C = { colors: ['#f6cf6a'], head: 'ribbon_pink', face: null, neck: null, skin: 'cream', patches: [] };    // and one more
  window.PI = Math.PI;
  K.look = l => { Object.assign(h().mine.look, l); h().actors.dress(h().mine.look); };
  K.start = () => {
    const s = document.createElement('style'); s.textContent = 'body *{visibility:hidden!important}#hallCanvas,.tip-shown,.tip-shown *{visibility:visible!important}'; document.head.append(s);
    const w = h().world, follow = w.follow; K.look(K.A);
    w.follow = (me, dt) => {
      follow(me, dt); const c = K.lens, p = w.debug.plan; if (!c || !p) return; const f = Hall.util.forward(c.yaw), q = Math.cos(c.pitch || 0), d = c.dist || 3;
      w.camera.clearViewOffset(); w.camera.fov = c.fov || 30; w.camera.updateProjectionMatrix(); w.camera.position.set(c.x - f.x * d * q, c.y + d * Math.sin(c.pitch || 0), c.z - f.z * d * q); w.camera.lookAt(c.x, c.y, c.z);
      for (const k of p.walls || []) k.group.visible = (k.x - w.camera.position.x) * k.f.x + (k.z - w.camera.position.z) * k.f.z > 0.25;
      if (p.land) { p.land.open(w.camera.position, null, dt); if (p.yards) p.yards.update(w.camera.position, null, dt); }
      w.camera.updateMatrixWorld(); for (const p of pins) if (!p.still) { const v = new (h().THREE.Vector3)(p.x, p.y, p.z).project(w.camera); p.el.style.transform = `translate(${(v.x + 1) * innerWidth / 2}px,${(1 - v.y) * innerHeight / 2}px)`; }
    };
  };
  // One of the hall's stickers (css/hall-icons.css) over a place in the scene, px large; in a white bubble, or as it is. K.clear() takes all away.
  const pins = []; K.clear = () => { for (const p of pins.splice(0)) p.el.remove(); };
  K.pin = (icon, x, y, z, px = 90, bubble = true) => {
    const el = document.createElement('div'); el.className = 'tip-shown'; el.style.cssText = `position:fixed;left:0;top:0;z-index:9999;width:${px}px;height:${px}px;margin:${-px / 2}px;display:grid;place-items:center;${bubble ? `background:#fffdf7;border-radius:50%;box-shadow:0 ${px * 0.05}px 0 #ecd9bd,0 0 0 ${px * 0.035}px #f3e3c8` : ''}`;
    el.innerHTML = `<span class="hi hi-${icon}" style="display:block;width:${px * (bubble ? 0.66 : 1)}px;height:${px * (bubble ? 0.66 : 1)}px;font-size:${px * (bubble ? 0.66 : 1)}px"></span>`; document.body.append(el); pins.push({ el, x, y, z });
  };
  K.cam = c => { K.lens = c; const r = h().world.debug.rig; r.yaw = c.yaw; r.hand = 0; };      // (what turns to the camera turns to this one)
  K.me = (x, z, yaw) => { const a = h().actors; a.stop(); a.place(x, z, yaw); };
  K.bot = async (i, o) => { for (let n = 0; n < 80 && !(Hall.mockWalker && Hall.mockWalker(`bot-${i}`)); n++) await new Promise(r => setTimeout(r, 100)); Hall.mockWalker(`bot-${i}`).put({ look: K.B, ...o }); };
  K.wait = ms => new Promise(r => setTimeout(r, ms));
  K.play = name => { h().actors.me.doll.play(name); };
  // A cat that keeps still for its picture, in one of its poses: on the ground, or 'held' in my arms.
  K.cat = async (kind, pose, { x = 0, z = 0, yaw = 0, wear = {} } = {}) => {
    const { THREE, world, actors } = h(); await Hall.catBody.ready(THREE, kind); const c = Hall.catBody.create({ THREE, kind, posed: true }), me = actors.me; c.wear(wear); world.scene.add(c.root); Object.assign(c.at, { x, y: 0.01, z, yaw }); c.pose(pose, true);
    if (pose === 'held') me.doll.cradle('arms'); let was = performance.now(); const beat = now => { const dt = Math.min(0.05, Math.max(0, now - was) / 1000); was = now; if (pose === 'held') { me.doll.cradle('arms'); Object.assign(c.at, me.doll.nest('arms')); } if (c.eyes) c.look(...c.eyes); c.update(dt, now / 1000); requestAnimationFrame(beat); }; requestAnimationFrame(beat); return c;
  };
  // The corners of a camera's finder.
  K.finder = () => { const el = document.createElement('div'), L = 'position:absolute;width:110px;height:110px;border:14px solid #fffdf7;'; el.className = 'tip-shown'; el.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999'; for (const [a, b] of [['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']]) { const c = document.createElement('i'); c.style.cssText = `${L}${a}:64px;${b}:64px;border-${a === 'left' ? 'right' : 'left'}:0;border-${b === 'top' ? 'bottom' : 'top'}:0;border-${b}-${a}-radius:34px`; el.append(c); } document.body.append(el); pins.push({ el, x: 0, y: 0, z: 0, still: true }); };
  // Village: one lot as I want it. state 'free' (nobody's) or 'mine'; things { key, u, d, yaw } of the yard, house its colours and pieces;
  // plants [spot 0…5, kind, step 0…1, { u, d }, times tended]. The lots beside it are empty, but for `others`: { lot number: the same }.
  let plantId = 9000;
  K.hues = { daisy: ['#f6c14b', '#fff3d6'], tulip: ['#f0788c', '#f7b0bd'], sunflower: ['#f2b630', '#e8954a'], poppy: ['#ec6a4f', '#f6a04d'], lavender: ['#9a86d6', '#c3b6ee'], rose: ['#ec6f8f', '#f8c0cd'], hydrangea: ['#7fa8e6', '#b6a4ec'], tangerine: ['#f39a33', '#f7c04a'], apple: ['#e6543f', '#f28a5a'], camellia: ['#ea6a86', '#f8c9d0'] };
  K.plant = (zone, plot, kind, k = 1, at = null, tended = 0) => { const hues = K.hues[kind] || ['#f2849a', '#ffd36b'], max = 7, stage = Math.max(1, Math.round(k * max)); return { id: ++plantId, zone, plot, kind, stage, max, colors: Array.from({ length: Math.min(14, stage * 2) }, (_, i) => hues[i % hues.length]), seed: 77 + plot * 31, mine: true, tended, posies: Array.from({ length: Math.min(12, tended) }, (_, i) => ['f2849a.fff3d6', 'f6c14b.fffaf0', '8fb6e6.fff3d6', 'c3b6ee.fff3d6'][i % 4]), ...(at && { at }) }; };
  K.grow = async list => { const w = h().world; w.setPlants(list); if (w.plants) { await Promise.race([w.plants.set(list), K.wait(4000)]); w.plants.settle(); } };
  K.village = async all => {
    const w = h().world, V = Hall.village, zone = V.zone(1), rows = [], yards = V.LOTS.map(() => null), plants = [];
    for (const [n, o] of Object.entries(all)) {
      const lot = V.LOTS[n - 1]; rows.push({ lot: Number(n), state: o.state || 'mine', person: o.state === 'free' ? null : { id: 'p' + n, name: '·', avatar: '' } });
      yards[n - 1] = { things: o.things || [], house: { gate: 'none', ...o.house }, size: o.size || 0 };
      for (const [k, kind, step, at, tended] of o.plants || []) plants.push(K.plant(zone, V.PLOT0 + (n - 1) * V.EACH + k + 1, kind, step, at ? [at.u, at.d] : null, tended));
    }
    for (let n = 1; n <= 10; n++) if (!all[n]) rows.push({ lot: n, state: 'free', person: null });
    w.setLots(rows, { choosing: false }); w.setYards(yards); w.setCommons([]); await K.grow(plants); await K.wait(900);
  };
  K.inLot = (n, u, d) => Hall.village.at(Hall.village.LOTS[n - 1], u, d);
  // Where something in the scene is in the picture, 0 … 1.
  K.spot = (x, y, z) => { const v = new (h().THREE.Vector3)(x, y, z).project(h().world.camera); return [Math.round((v.x + 1) * 50) / 100, Math.round((1 - v.y) * 50) / 100]; };
}

// ==================== the scenes ====================
// key: async (p, shot) => { … } takes two pictures, shot(ms to wait first), and may answer { tap: [x, y] }, where to press in the first.
// A is who it is about, B who is with them. In a village lot 9 is mine: the sea is behind it.
const LOT = 9, HOUSE = { roof: 'coral', wall: 'cream', door: 'mint', fence: 'fence_picket', steps: 'steps_round' }, TOWN = 'garden&village=0&room=village&noshops&nocats', GARDEN = 'garden&room=garden&nocats', ROOM = 'garden&atelier=2&room=atelier&nocats';
const village = (p, o) => p.run(o => K.village(o), o), play = (p, name) => p.run(name => K.play(name), name);
// On a lot: u to its right, d into it, as js/hall-village-plan.js has it; turn: 0 looks into it, PI out of it.
const inLot = (p, u, d, turn) => p.run((n, u, d, turn) => { const m = K.inLot(n, u, d); K.me(m.x, m.z, Hall.village.LOTS[n - 1].yaw + turn); }, LOT, u, d, turn);
const camLot = (p, u, d, y, turn, pitch, dist, fov = 34) => p.run((n, u, d, y, turn, pitch, dist, fov) => { const m = K.inLot(n, u, d); K.cam({ x: m.x, y, z: m.z, yaw: Hall.village.LOTS[n - 1].yaw + turn, pitch, dist, fov }); }, LOT, u, d, y, turn, pitch, dist, fov);
// In my atelier: metres from its far left corner, as js/hall-atelier-plan.js has it.
const furnish = (p, things, o = {}) => p.run((things, o) => { __hall.world.setAtelier({ level: 2, most: 5, wall: 'paper_cream', floor: 'boards_oak', who: 'me', ...o, things }); }, things, o);
const inRoom = (p, x, z, yaw) => p.run((x, z, yaw) => { const q = Hall.atelierPlan.size(__hall.room.state.level); K.me(x - q.w / 2, z - q.d / 2, yaw); }, x, z, yaw);
const camRoom = (p, x, z, y, yaw, pitch, dist, fov = 36) => p.run((x, z, y, yaw, pitch, dist, fov) => { const q = Hall.atelierPlan.size(__hall.room.state.level); K.cam({ x: x - q.w / 2, z: z - q.d / 2, y, yaw, pitch, dist, fov }); }, x, z, y, yaw, pitch, dist, fov);
const sit = (p, lies) => p.run(lies => { const m = __hall.actors.me, s = __hall.world.seats.filter(k => !!k.lie === lies).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (!s) throw new Error('no seat'); if (s.lie && s.lie.den) __hall.actors.enter(s, (to, then) => __hall.actors.walkTo(to, then)); else __hall.actors.sit(s); }, lies);
const PI = Math.PI;

const SCENES = {
  async lot(p, shot) {
    await p.open(TOWN); await p.run(() => { __hall.world.setLots(Hall.village.LOTS.map(l => ({ lot: l.n, state: 'free', person: null })), { choosing: true }); });
    await inLot(p, -0.95, 1.5, 3.95); await camLot(p, -0.05, 1.7, 0.7, 0.06, 0.34, 6.2); await shot(900);
    await village(p, { [LOT]: { house: HOUSE, plants: [[0, 'tulip', 1], [3, 'sunflower', 1], [4, 'rose', 1]] } }); await inLot(p, 0.75, 0.9, 2.9); await camLot(p, 0, 1.8, 0.95, 0.1, 0.2, 7.6); await play(p, 'cheer'); await shot(420);
  },
  async tent(p, shot) {
    await p.open(TOWN); await village(p, { [LOT]: { house: { ...HOUSE, roof: 'sky', door: 'coral' }, things: [{ key: 'tent', u: 1.3, d: 1.5, yaw: 0 }, { key: 'pinwheel', u: 2, d: 0.5, yaw: 0 }], plants: [[0, 'tulip', 1]] } });
    await inLot(p, -0.1, 1, 2.7); await camLot(p, 0.65, 1.2, 0.75, 0.06, 0.18, 5); await shot(1500); const tap = await p.run(n => { const m = K.inLot(n, 1.3, 1.3); return K.spot(m.x, 0.75, m.z); }, LOT);
    await sit(p, true); await p.until(() => !!__hall.actors.me.seat); await camLot(p, 1.25, 1, 0.6, 0.06, 0.2, 4); await shot(2800); return { tap };
  },
  async water(p, shot) {
    await p.open(`${GARDEN}&water=60&waterfolk=1`, 'folk');
    await p.run(() => { K.me(1.05, 6.35, -1.95); K.cam({ x: 1.6, y: 0.68, z: 6.35, yaw: -0.2, pitch: 0.12, dist: 4.1, fov: 34 }); }); await shot(900);
    await p.run(() => { K.me(4.1, 9.6, PI / 2); __hall.water.start(); }); await p.until(() => __hall.water.on && !!__hall.water.game && __hall.water.game.phase === 'play', 15);
    // The two stay where they are wanted, and squirt at one another.
    await p.run(() => {
      const g = __hall.water.game, up = g.update, me = __hall.actors.me; K.me(3.65, 9.5, PI / 2 + 0.3);
      g.update = (...a) => { const r = up(...a), q = g.players.find(k => k.folk); g.players[0].shield = 0; q.x = 1.75; q.z = 9.5; q.yaw = -PI / 2 - 0.35; q.vx = q.vz = 0; return r; };
      K.timer = setInterval(() => { me.yaw = PI / 2 + 0.1; g.fire(); }, 60); K.cam({ x: 2.7, y: 0.72, z: 9.5, yaw: 0, pitch: 0.1, dist: 4.9, fov: 34 });
    });
    await shot(1400); await p.run(() => clearInterval(K.timer));
  },
  async dance(p, shot) {
    await p.open('garden=full&room=garden&nocats&mock=2');
    await p.run(() => { K.me(5.2, 7.9, PI + 0.15); K.cam({ x: 5.2, y: 0.78, z: 7.9, yaw: 0, pitch: 0.08, dist: 4, fov: 32 }); __hall.dance.start('hop'); }); await shot(2200);
    await p.run(async () => { await K.bot(0, { x: 6.2, z: 8.1, yaw: PI }); await K.bot(1, { x: 4.2, z: 8.1, yaw: PI, look: K.C }); K.me(5.2, 7.7, PI); K.cam({ x: 5.2, y: 0.8, z: 7.9, yaw: 0, pitch: 0.1, dist: 5.9, fov: 32 }); __hall.dance.start('hop'); Hall.mockDance('bot-0', null, __hall.actors.selfId); Hall.mockDance('bot-1', null, __hall.actors.selfId); }); await shot(2600);
  },
  async tend(p, shot) {
    const at = (x, yaw) => p.run((x, yaw) => { const q = Hall.gardenPlan.plot(40); K.me(q.x - x, q.z - 0.25, yaw); K.cam({ x: q.x - 0.25, y: 0.5, z: q.z, yaw: 0.1, pitch: 0.2, dist: 3.7, fov: 32 }); }, x, yaw);
    await p.open(GARDEN + '&tended=0'); await at(0.78, -2.1); await p.run(() => { __hall.actors.me.doll.play('water', { colors: ['#f2849a', '#ffd36b', '#6fb3dd'], seconds: 4 }); }); await shot(1900);
    await p.open(GARDEN + '&tended=35'); await at(0.85, -2.6); await play(p, 'cheer'); await shot(420);
  },
  async draw(p, shot) {
    await p.open(ROOM + '&draw=6&draft'); await furnish(p, [{ key: 'easel_mine', x: 3.3, z: 1.9, yaw: 0 }, { key: 'paint_pots', x: 4.3, z: 1.5, yaw: 0 }]);
    await inRoom(p, 2.6, 2.75, -0.7); await camRoom(p, 2.95, 2.3, 0.85, 0.75, 0.12, 4.2); await shot(1500);
    await furnish(p, [{ key: 'paint_pots', x: 4.3, z: 1, yaw: 0 }]); await inRoom(p, 2.1, 1.1, 2.5); await camRoom(p, 1.75, 0.6, 1.15, 0, 0.05, 3.9); await play(p, 'cheer'); await shot(420);
  },
  async blot(p, shot) {
    await p.open(GARDEN + '&blots=bouncy', 'blots'); await p.until(() => !!__hall.blots.game && !!__hall.blots.game.blots.length);
    // It looks at the lens, and stays.
    await p.run(() => { const g = __hall.blots.game, up = g.update, b = g.blots[0], x = b.x, z = b.z; K.blot = { x, z }; g.update = (...a) => { const r = up(...a); b.x = x; b.z = z; b.yaw = PI + 0.45; return r; }; });
    const look = turn => p.run(turn => { const b = K.blot; K.me(b.x + 1.15, b.z + 0.1, turn); K.cam({ x: b.x + 0.5, y: 0.5, z: b.z, yaw: 0, pitch: 0.14, dist: 3.5, fov: 32 }); }, turn);
    await look(PI / 2); await p.run(async () => { __hall.blots.start(); for (let i = 0; i < 30 && !__hall.blots.on; i++) { await K.wait(150); const b = document.querySelector('.blt-veil.on .h-btn.main'); if (b) b.click(); } }); await p.until(() => __hall.blots.on);
    await look(PI / 2 + 0.95); await shot(900); await look(PI / 2);
    await p.run(async () => { const g = __hall.blots.game; for (let i = 0; i < 40; i++) { const b = g.blots[0]; if (!b || b.glad || b.state === 'glad') break; const m = __hall.actors.me; m.yaw = Math.atan2(-(b.x - m.x), -(b.z - m.z)); g.fire(); await K.wait(220); } K.me(K.blot.x + 1.15, K.blot.z + 0.1, PI - 0.35); K.play('cheer'); }); await shot(420);
  },
  async album(p, shot) {
    await p.open('garden=full&room=garden&nocats&mock=1');
    await p.run(() => { K.me(5.95, 3.95, PI + 0.1); K.cam({ x: 5.95, y: 0.72, z: 4, yaw: 0.1, pitch: 0.1, dist: 3.8, fov: 32 }); K.play('wave'); }); const first = await p.snap(700);
    await p.run(() => K.finder()); await shot(300); await p.run(() => K.clear());
    await p.run(async () => { K.me(-4.5, 12.6, PI); await K.bot(0, { x: -3.5, z: 12.6, yaw: PI }); K.cam({ x: -4, y: 0.72, z: 12.6, yaw: 0, pitch: 0.06, dist: 4, fov: 32 }); K.play('cheer'); }); const second = await p.snap(420);
    await shot.made(await polaroids([second, first]));
  },
  async grow(p, shot) {
    await p.open(TOWN); const house = { ...HOUSE, roof: 'straw' }, small = [{ key: 'bench_painted', u: -1.4, d: 3.1, yaw: 0 }, { key: 'pinwheel', u: 1.6, d: 1.1, yaw: 0 }];
    await village(p, { [LOT]: { house, things: small } }); await inLot(p, 0.85, 1.9, 2.8); await camLot(p, -0.1, 3.5, 0.6, 0.2, 0.42, 11.6); await shot();
    await village(p, { [LOT]: { size: 3, house, things: [{ key: 'parasol_table', u: -1.45, d: 1.2, yaw: 0 }, { key: 'pond_small', u: 1.4, d: 2.2, yaw: 0 }, { key: 'bench_painted', u: -1.5, d: 3.3, yaw: 0 }, { key: 'pinwheel', u: 1.9, d: 0.5, yaw: 0 }, { key: 'flower_cart', u: 1.45, d: 4.3, yaw: 0 }, { key: 'campfire', u: -1.4, d: 5, yaw: 0 }, { key: 'swing_bench', u: 1.4, d: 6.1, yaw: 0 }, { key: 'stone_cat', u: 1.9, d: 3.4, yaw: 0 }, { key: 'garden_lamp', u: -2, d: 4.1, yaw: 0 }] } });
    await inLot(p, 0.4, 2, 2.8); await camLot(p, -0.1, 3.9, 0.6, 0.2, 0.42, 12.6); await play(p, 'cheer'); await shot(420);
  },
  async folk(p, shot) {
    await p.open(GARDEN + '&folkat=weather', 'folk'); await p.until(() => __hall.folk && __hall.folk.debug.all.some(o => o.key === 'mulgyeol' && o.body), 25);
    const meet = (d, back, dist) => p.run((d, back, dist) => { const o = __hall.folk.debug.all.find(k => k.key === 'mulgyeol'); K.me(o.at.x - d, o.at.z + 0.1, -PI / 2 - back); K.cam({ x: o.at.x - d / 2, y: 0.84, z: o.at.z, yaw: 0, pitch: 0.08, dist, fov: 32 }); }, d, back, dist);
    // (spoken to, they turn to me, wherever they were looking)
    await meet(1.15, 0.9, 4.1); await p.sleep(500); await p.run(() => { const b = [...document.querySelectorAll('.hall-can button')].find(k => k.querySelector('.hi-talk')); if (!b) throw new Error('nobody to talk to'); b.click(); }); await p.sleep(1500); await meet(1.45, 0.9, 4.1); await play(p, 'wave'); await shot(600); await meet(1.15, 0.75, 4.1);
    await p.run(() => { const o = __hall.folk.debug.all.find(k => k.key === 'mulgyeol'); K.pin('talk', o.at.x - 0.05, 1.74, o.at.z, 150); K.pin('heart', o.at.x - 1.15, 1.74, o.at.z, 130); }); await play(p, 'clap'); await shot(500);
  },
  async theme(p, shot) {
    await p.open(ROOM); await furnish(p, []); await inRoom(p, 2.75, 2.4, 2.9); await camRoom(p, 2.75, 1.9, 0.95, 0, 0.16, 5, 46); await shot(900);
    await furnish(p, [{ key: 'resort_rug', x: 2.75, z: 2.4, yaw: 0 }, { key: 'resort_sofa', x: 1.35, z: 0.7, yaw: 0 }, { key: 'resort_banana', x: 4.7, z: 0.75, yaw: 0 }, { key: 'resort_peacock', x: 2.75, z: 2, yaw: 0 }, { key: 'resort_lounger', x: 4.4, z: 2.2, yaw: 0 }, { key: 'resort_strelitzia', x: 0.6, z: 2.1, yaw: 0 }, { key: 'resort_parrot', x: 3.7, z: 0.5, yaw: 0 }], { wall: 'paper_palm', floor: 'tiles_azul' });
    await inRoom(p, 2.75, 2.8, 0); await sit(p, false); await shot(2600);
  },
  async workshop(p, shot) {
    await p.open(GARDEN + '&spill=6&mats=5', 'folk'); await p.until(() => __hall.workshop.debug.bits.length > 0);
    const tap = await p.run(async () => { const l = [...__hall.workshop.debug.bits]; const b = l.sort((a, c) => Math.hypot(a.x + 2.2, a.z - 2.6) - Math.hypot(c.x + 2.2, c.z - 2.6))[0]; K.me(b.x - 0.62, b.z - 0.25, -PI / 2 - 0.7); K.cam({ x: b.x - 0.28, y: 0.42, z: b.z, yaw: 0.5, pitch: 0.24, dist: 2.9, fov: 32 }); await K.wait(700); return K.spot(b.x, 0.12, b.z); });
    await play(p, 'flower'); await shot(900);
    await p.open('garden&atelier=2&room=atelier&cat=all&fullcat&made'); await furnish(p, [{ key: 'box_paper', x: 3, z: 2, yaw: 0 }, { key: 'ball_wool', x: 3.7, z: 2.5, yaw: 0 }, { key: 'bed_cat', x: 4.1, z: 1.3, yaw: 0 }]); await inRoom(p, 2.1, 2.1, -2.2); await p.sleep(600); await p.run(() => { __hall.mates.debug.made('box'); }); await p.sleep(4500);
    await inRoom(p, 2.3, 1.95, -2.3); await camRoom(p, 2.75, 2, 0.45, 0, 0.24, 2.9); await play(p, 'glad'); await shot(500); return { tap };
  },
  async hands(p, shot) {
    await p.open(GARDEN + '&mock=1'); await p.run(async () => { const x = -4, z = 12.6; await K.bot(0, { x: x + 0.55, z, yaw: PI - 0.5 }); K.me(x - 0.55, z, PI + 0.8); K.cam({ x, y: 0.72, z, yaw: 0, pitch: 0.06, dist: 4, fov: 32 }); await K.wait(900); K.play('give'); }); await shot(650);
    await p.run(async () => { Hall.mockHand('bot-0'); await K.wait(1200); const b = [...document.querySelectorAll('.hall-can button')].find(k => k.querySelector('.hi-hands')); b.click(); await K.wait(2000); }); await p.until(() => !!__hall.hands.with);
    // From before them, square to the line between the two.
    await p.run(async () => { await K.wait(2500); const b = __hall.actors.peers.get('bot-0'), a = __hall.actors.me; let yaw = Math.atan2(-(b.z - a.z), b.x - a.x); if (Math.sin(yaw) * Math.sin(b.yaw) + Math.cos(yaw) * Math.cos(b.yaw) > 0) yaw += PI; setInterval(() => K.cam({ x: (a.x + b.x) / 2, y: 0.72, z: (a.z + b.z) / 2, yaw, pitch: 0.06, dist: 4, fov: 32 }), 15); }); await shot(600);
  },
  async bed(p, shot) {
    await p.open(ROOM); await furnish(p, [{ key: 'bed_cozy', x: 3.2, z: 1.4, yaw: 0 }, { key: 'bear', x: 4.6, z: 0.9, yaw: 0 }]); await inRoom(p, 2.15, 1.7, -2.4); await camRoom(p, 2.8, 1.6, 0.6, 0.2, 0.28, 4.5); await shot(1400);
    const tap = await p.run(() => { const s = __hall.world.seats.find(k => k.lie); return K.spot(s.lie.x, 0.5, s.lie.z); });
    await sit(p, true); await p.until(() => !!__hall.actors.me.seat); await p.sleep(2500); await camRoom(p, 3.2, 1.2, 0.75, 1.25, 0.62, 3.9); await p.run(() => { const m = __hall.actors.me; K.pin('f-sleepy', m.headX - 0.3, 1.42, m.headZ, 130); }); await shot(600); return { tap };
  },
  async picnic(p, shot) {
    await p.open('garden&room=garden&nocats&mock=3&lunch=3'); await p.run(() => { K.me(5.2, 8.2, 0); if (__hall.picnic.open() === false) throw new Error('no picnic'); }); await p.until(() => !!__hall.picnic.here.length && !!__hall.actors.me.low, 15);
    const look = (turn, dist) => p.run((turn, dist) => { const m = __hall.picnic.here[0], a = __hall.actors.me; K.cam({ x: m.x, y: 0.42, z: m.z, yaw: Math.atan2(a.x - m.x, a.z - m.z) + PI + turn, pitch: 0.36, dist, fov: 32 }); }, turn, dist);
    await look(0.5, 4.2); await shot(1900);
    await p.run(async () => { for (const k of ['bot-0', 'bot-1', 'bot-2']) { Hall.mockPicnic(k); await K.wait(500); } }); await p.sleep(1200); await p.run(async () => { const m = __hall.picnic.here[0], a = __hall.actors.me; let far = null; for (const q of __hall.actors.peers.values()) if (!far || Math.hypot(q.x - a.x, q.z - a.z) > Math.hypot(far.x - a.x, far.z - a.z)) far = q; await K.bot(Number(far.id.slice(4)), { x: -12, z: 8, yaw: 0 }); void m; }); await look(0, 4.9); await shot(1800);
  },
  async goods(p, shot) {
    await p.open(GARDEN);
    await p.run(() => { const s = Hall.shopsPlan.PLACES[0]; K.me(s.stand.x + 0.75, s.stand.z + 0.1, s.stand.yaw + 2.2); K.cam({ x: s.x + 0.35, y: 0.95, z: s.z + 0.7, yaw: s.turn - 0.1, pitch: 0.1, dist: 5.6, fov: 34 }); }); await shot(900); const tap = await p.run(() => { const s = Hall.shopsPlan.PLACES[0]; return K.spot(s.x - 0.35, 0.95, s.z + 0.5); });
    await p.run(() => { const s = Hall.shopsPlan.PLACES[0]; K.look({ head: 'flower_crown', neck: 'scarf_red' }); K.me(s.stand.x, s.stand.z + 0.9, s.stand.yaw + PI); K.cam({ x: s.x + 0.35, y: 0.85, z: s.z + 1.6, yaw: s.turn - 0.1, pitch: 0.08, dist: 4.1, fov: 34 }); }); await p.sleep(700); await play(p, 'cheer'); await shot(420); return { tap };
  },
  async monster(p, shot) {
    await p.open('garden&village=3&room=village&monster&mock=1&need=60&nocats&noshops'); await p.until(() => !!(__hall.monster && __hall.monster.game && __hall.monster.game.monster), 20);
    await p.run(async () => { let b = null; for (let i = 0; i < 40 && !b; i++) { b = [...document.querySelectorAll('.hall-can button')].find(k => k.querySelector('.hi-squirt')); await K.wait(100); } if (!b) throw new Error('no pistol'); b.click(); for (let i = 0; i < 40 && !__hall.monster.on; i++) { await K.wait(150); const c = document.querySelector('.wtr-veil.on .h-btn.main'); if (c) c.click(); } });
    await p.until(() => __hall.monster.on);
    // (the easels stand in the way of the lens)
    await p.run(async () => { const clear = () => { const e = __hall.world.scene.getObjectByName('monster easels'); if (e) e.scale.setScalar(0.0001); }; clear(); setInterval(clear, 100); await K.bot(0, { x: -12, z: 8, yaw: 0 }); const g = __hall.monster.game, m = g.monster, up = g.update, x = m.x, z = m.z; K.blot = { x, z }; g.update = (...a) => { const r = up(...a); m.x = x; m.z = z; m.yaw = PI + 0.5; g.players.filter(q => q.folk).forEach((q, i) => { q.x = -12 - i; q.z = 9; }); return r; }; K.me(x + 1.95, z + 1.9, PI / 2 + 0.8); K.cam({ x: x + 0.75, y: 1, z: z + 1, yaw: 0, pitch: 0.07, dist: 6.7, fov: 34 }); }); await shot(900);
    await p.run(async () => { const { x, z } = K.blot; await K.bot(0, { x: x - 0.75, z: z + 3.4, yaw: PI }); K.me(x + 0.75, z + 3.4, PI); K.cam({ x, y: 1.15, z: z + 3, yaw: 0, pitch: 0.02, dist: 5.4, fov: 38 }); Hall.sky.force('bow'); Hall.mockMonster.win(); });
    // (it bursts into drops of paint three seconds after that is known)
    await p.until(() => !__hall.monster.game || __hall.monster.game.phase === 'won'); await p.run(async () => { await K.wait(2750); __hall.actors.peers.get('bot-0').doll.play('cheer'); K.play('cheer'); });
    await shot(420);
  },
  async tryout(p, shot) {
    await p.open(ROOM); await furnish(p, [{ key: 'sofa_cream', x: 3.1, z: 1.3, yaw: 0 }, { key: 'plant_monstera', x: 4.8, z: 0.8, yaw: 0 }]); await p.sleep(900); await inRoom(p, 1.75, 2, -2.3); await camRoom(p, 2.62, 1.6, 0.75, 0, 0.2, 5.1);
    await p.run(() => { const o = __hall.world.atelier.lift(0); if (o) o.position.y += 0.32; const s = __hall.world.seats[0]; K.pin('move', s ? s.x + 0.45 : 0, 1.75, s ? s.z - 0.4 : 0, 150); }); await shot(700);
    await p.run(() => { __hall.world.atelier.lift(null); K.clear(); }); await inRoom(p, 3, 2.1, 0); await sit(p, false); await p.sleep(1600); await p.run(() => { const m = __hall.actors.me; K.pin('heart', m.x + 0.75, 1.75, m.z, 130); }); await shot(900);
  },
  async spot(p, shot) {
    await p.open('mock=1&nocats'); const before = (turn, yaw, dist) => p.run(async (turn, yaw, dist) => { const a = __hall.world.arts.find(k => k.work.id === 1), c = Math.cos(a.stand.yaw), s = -Math.sin(a.stand.yaw); K.me(a.stand.x - c * 0.75, a.stand.z - s * 0.75, a.stand.yaw - turn); await K.bot(0, { x: a.stand.x + c * 0.75, z: a.stand.z + s * 0.75, yaw: a.stand.yaw + turn }); K.cam({ x: (a.x + a.stand.x) / 2, y: 1.3, z: (a.z + a.stand.z) / 2, yaw: a.stand.yaw + yaw, pitch: 0.05, dist, fov: 34 }); }, turn, yaw, dist);
    await before(1, 0, 6.3); await shot(1600);
    await before(1, 0, 5.9); await p.run(() => { const a = __hall.world.arts.find(k => k.work.id === 1), c = Math.cos(a.stand.yaw), s = -Math.sin(a.stand.yaw), at = (icon, u, y, px) => K.pin(icon, a.x + c * u, a.y + y, a.z + s * u, px, false); at('heart', -0.35, 0.55, 170); at('heart', 0.42, -0.3, 170); }); await shot(900);
  },
  async replant(p, shot) {
    await p.open(TOWN); const rest = [[0, 'tulip', 1], [2, 'daisy', 1]]; await village(p, { [LOT]: { house: HOUSE, plants: [...rest, [5, 'tangerine', 1, { u: 1.5, d: 1.5 }]] } }); await inLot(p, 0.45, 1.05, 2.4); await camLot(p, 0, 1.7, 0.85, 0, 0.26, 6.6); await shot();
    await village(p, { [LOT]: { house: HOUSE, plants: [rest[1], [0, 'tulip', 1, { u: -1.5, d: 0.65 }], [5, 'tangerine', 1, { u: -1.5, d: 2.1 }]] } }); await inLot(p, -0.45, 1.3, 3.5); await camLot(p, 0, 1.7, 0.85, 0, 0.26, 6.6); await play(p, 'cheer'); await shot(420);
  },
  async cat(p, shot) {
    await p.open('garden&room=garden&cat=mine&fullcat'); await p.run(() => { K.me(5.2, 8.2, PI); }); await p.until(() => { const c = __hall.mates.mine, m = __hall.actors.me; return !!c && Math.hypot(c.x - m.x, c.z - m.z) < 1.8; }, 12);
    await p.run(async () => { await K.wait(1500); const c = __hall.mates.mine, m = __hall.actors.me; m.yaw = Math.atan2(-(c.x - m.x), -(c.z - m.z)); let yaw = Math.atan2(-(c.z - m.z), c.x - m.x); if (Math.cos(yaw) < 0) yaw += PI; m.yaw += Math.sin(m.yaw - yaw) > 0 ? 0.7 : -0.7; K.cam({ x: (c.x + m.x) / 2, y: 0.55, z: (c.z + m.z) / 2, yaw, pitch: 0.14, dist: 3.6, fov: 32 }); }); await shot(700);
    await p.run(async () => { __hall.mates.sit(); await K.wait(4500); const c = __hall.mates.mine, m = __hall.actors.me; K.cam({ x: (c.x + m.x) / 2, y: 0.5, z: (c.z + m.z) / 2, yaw: m.yaw + PI - 0.2, pitch: 0.12, dist: 3.3, fov: 32 }); }); await shot(900);
  },
  async adopt(p, shot) {
    await p.open(GARDEN); await p.run(async () => {
      const x = -5.2, z = 11.4; K.me(x + 0.95, z - 0.05, PI / 2); const c = await K.cat('calico', 'sit', { x, z, yaw: PI + 1 }); c.eyes = [x + 1.1, 0.75, z + 0.35];
      __hall.actors.kneel(__hall.actors.me, { x: x + 0.35, z: z + 0.5, for: 20 }, 'open'); K.cam({ x: x + 0.46, y: 0.5, z, yaw: 0, pitch: 0.13, dist: 3.05, fov: 32 }); K.pin('heart', x + 0.02, 0.98, z, 160);
    }); await shot(2200);
    await p.open(ROOM); await furnish(p, [{ key: 'bed_cat', x: 1.7, z: 1.1, yaw: 0.2 }, { key: 'ball_wool', x: 2, z: 1.95, yaw: 0 }, { key: 'plant_monstera', x: 4.1, z: 0.7, yaw: 0 }]); await inRoom(p, 2.75, 1.9, PI - 0.3); await camRoom(p, 2.6, 1.8, 0.66, 0, 0.1, 3.1);
    await p.run(async () => { const m = __hall.actors.me, c = await K.cat('calico', 'held', { wear: { neck: 'ribbon' } }); c.eyes = [m.x - 0.5, 0.75, m.z + 3]; K.pin('home', m.x + 0.52, 1.28, m.z, 150); }); await shot(2200);
  },
  async gate(p, shot) {
    await p.open(TOWN); const plants = [[0, 'tulip', 1], [2, 'daisy', 1], [5, 'tangerine', 1]], house = { ...HOUSE, roof: 'lilac', door: 'sky' };
    await village(p, { [LOT]: { house: { ...house, gate: 'none' }, plants } }); await inLot(p, -0.85, 0.85, 2.7); await camLot(p, -0.1, 0.9, 1, 0.1, 0.14, 6); await shot();
    await village(p, { [LOT]: { house: { ...house, gate: 'arch' }, plants } }); await inLot(p, 0, -0.45, 3.1); await camLot(p, -0.1, 0.9, 1, 0.1, 0.14, 6); await play(p, 'cheer'); await shot(420);
  },
  async give(p, shot) {
    await p.open('garden&atelier=2&room=atelier&nocats&mock=1'); const who = (a, b) => p.run(async (a, b) => { const q = Hall.atelierPlan.size(2); K.me(a[0] - q.w / 2, a[1] - q.d / 2, a[2]); await K.bot(0, { x: b[0] - q.w / 2, z: b[1] - q.d / 2, yaw: b[2] }); }, a, b);
    await furnish(p, [{ key: 'armchair_butter', x: 1.6, z: 1.7, yaw: 0 }]); await who([2.55, 2.3, -PI / 2 - 1], [3.75, 2.3, PI / 2 + 1]); await camRoom(p, 2.75, 2, 0.75, 0, 0.16, 4.9); await p.sleep(900); await play(p, 'give'); await p.run(() => { K.pin('gift', __hall.actors.me.x + 0.6, 1.72, __hall.actors.me.z, 160); }); await shot(650);
    await p.run(() => K.clear()); await furnish(p, [{ key: 'armchair_butter', x: 3.85, z: 1.7, yaw: 0 }]); await who([1.75, 2.3, -PI / 2 - 0.9], [2.95, 2.3, PI]); await p.sleep(900); await p.run(() => { const b = __hall.actors.peers.get('bot-0'); b.doll.play('cheer'); K.play('clap'); K.pin('heart', b.x - 0.6, 1.72, b.z, 130); }); await shot(420);
  },
  async pot(p, shot) {
    const at = (x, yaw, dist) => p.run((x, yaw, dist) => { const q = Hall.gardenPlan.plot(46); K.me(q.x - x, q.z - 0.1, yaw); K.cam({ x: q.x - 0.3, y: 0.55, z: q.z, yaw: 0.1, pitch: 0.18, dist, fov: 32 }); }, x, yaw, dist);
    await p.open(GARDEN + '&tended=0'); await p.run(() => K.grow([K.plant(1, 46, 'tulip', 1)])); await at(0.75, -2.3, 3.5); await shot(900);
    // The very same tulip, in the pot in the hand: the whole lot of plants (just this one) goes there, smaller.
    await p.run(() => { const q = Hall.gardenPlan.plot(46); K.me(q.x - 0.2, q.z - 0.1, PI + 0.55); K.cam({ x: q.x - 0.38, y: 0.62, z: q.z, yaw: 0.1, pitch: 0.12, dist: 2.9, fov: 32 }); }); await p.run(async () => {
      const a = __hall.actors, T = __hall.THREE, root = __hall.world.plants.root, q = Hall.gardenPlan.plot(46), K2 = 0.62; let pot = null; a.can(true, 'pot'); await K.wait(900);
      a.me.doll.root.traverse(o => { if (o.isMesh && o.visible && o.rotation.order === 'YXZ') pot = o; }); if (!pot) throw new Error('no pot');
      const w = new T.Vector3(); K.timer = setInterval(() => { a.can(true, 'pot'); }, 50); const lay = () => { pot.getWorldPosition(w); root.matrix.makeScale(K2, K2, K2).setPosition(w.x - q.x * K2, w.y + 0.05, w.z - q.z * K2); root.updateMatrixWorld(true); requestAnimationFrame(lay); }; lay();
    }); await shot(900); await p.run(() => clearInterval(K.timer));
  },
  async commons(p, shot) {
    await p.open('garden&village=3&room=village&gifts=0&nocats&noshops&mock=1'); const S = [-10.4, -3.6, 0.27];
    await p.run(S => { K.me(S[0] - 0.75, S[1] + 0.35, PI + 0.8); K.cam({ x: S[0], y: 0.62, z: S[1], yaw: S[2] - 0.15, pitch: 0.2, dist: 5.2, fov: 32 }); }, S); await shot(2000);
    await p.run(async S => { __hall.world.setCommons([{ spot: 12, key: 'bench_painted', lot: 1, mine: true }, { spot: 13, key: 'lamp_globe', lot: 1 }]); await K.wait(1800); }, S);
    await p.run(async S => { const near = __hall.world.seats.filter(k => Math.hypot(k.x - S[0], k.z - S[1]) < 1.2); __hall.actors.sit(near[0]); await K.bot(0, { x: near[1].x, z: near[1].z, yaw: near[1].yaw, seat: near[1].id }); }, S); await shot(2500);
  },
};

// ==================== pictures into files ====================
// Photos as the album of the hall has them: white cards, aslant, the first on top.
async function polaroids(photos) {
  const N = SIZE * 2, W = 372, PIC = 320, TURNS = [[-8, 262, 236], [9, 86, 60]], parts = [];
  for (const [i, png] of photos.entries()) {
    const [turn, x, y] = TURNS[i], photo = await sharp(png).resize(PIC, PIC).png().toBuffer(), card = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W + 52}"><rect width="${W}" height="${W + 52}" rx="12" fill="#fffdf7"/></svg>`);
    const one = await sharp(card).composite([{ input: photo, left: (W - PIC) / 2, top: (W - PIC) / 2 }]).png().toBuffer(), laid = await sharp(one).rotate(turn, { background: { r: 255, g: 253, b: 247, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
    const shade = await sharp({ create: { width: laid.info.width, height: laid.info.height, channels: 4, background: { r: 122, g: 80, b: 38, alpha: 0.3 } } }).composite([{ input: laid.data, blend: 'dest-in' }]).blur(9).png().toBuffer();
    parts.unshift({ input: shade, left: x, top: y + 10 }, { input: laid.data, left: x, top: y });
  }
  return sharp({ create: { width: N, height: N, channels: 3, background: '#cfe9dc' } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><g fill="#bfe0cf">${Array.from({ length: 36 }, (_, i) => `<circle cx="${i % 6 * 130 + (i / 6 | 0) % 2 * 65 + 20}" cy="${(i / 6 | 0) * 130 + 30}" r="16"/>`).join('')}</g></svg>`) }, ...parts]).png().toBuffer().then(b => sharp(b).resize(SIZE, SIZE).png().toBuffer());
}
// All there are, with their keys, as large as made and as small as on a telephone.
async function sheet(out, keys) {
  const COLS = 4, W = SIZE * 2, SMALL = 300, H = SIZE + SMALL / 2 + 44, parts = [];
  for (const [i, key] of keys.entries()) {
    const f = path.join(OUT, key + '.webp'), x = i % COLS * (W + 16), y = Math.floor(i / COLS) * (H + 16); if (!fs.existsSync(f)) continue;
    parts.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="40"><text x="4" y="30" font-size="28" font-family="sans-serif" fill="#fff">${i + 1} ${key}</text></svg>`), left: x, top: y }, { input: await sharp(f).png().toBuffer(), left: x, top: y + 40 }, { input: await sharp(f).resize(SMALL).png().toBuffer(), left: x, top: y + 44 + SIZE });
  }
  await sharp({ create: { width: COLS * (W + 16), height: Math.ceil(keys.length / COLS) * (H + 16), channels: 3, background: '#4a3a33' } }).composite(parts).jpeg({ quality: 86 }).toFile(path.resolve(out)); console.log('sheet: ' + path.resolve(out));
}

async function main() {
  const args = process.argv.slice(2), all = Object.keys(SCENES); let proof = null, only = false; const keys = [];
  for (let i = 0; i < args.length; i++) { if (/^--(proof|sheet)$/.test(args[i]) && args[i + 1]) { only = args[i] === '--sheet'; proof = args[++i]; } else if (SCENES[args[i]]) keys.push(args[i]); else throw new Error(`no such tip: ${args[i]} (there are ${all.join(', ')})`); }
  if (only) return sheet(proof, all);
  fs.mkdirSync(OUT, { recursive: true }); const taps = {}, bad = []; let page = null;
  try {
    page = await browser();
    for (const key of keys.length ? keys : all) {
      const two = [], shot = async wait => { two.push(await page.snap(wait)); }; shot.made = async png => { two.push(png); }; page.errors.length = 0;
      try {
        const more = await SCENES[key](page, shot); if (two.length !== 2) throw new Error(`${two.length} pictures`); if (more && more.tap) taps[key] = more.tap;
        const flat = await sharp({ create: { width: SIZE * 2, height: SIZE, channels: 3, background: '#fff' } }).composite(two.map((input, i) => ({ input, left: i * SIZE, top: 0 }))).png().toBuffer(), webp = await sharp(flat).webp({ quality: 80, smartSubsample: true, effort: 6 }).toBuffer();
        fs.writeFileSync(path.join(OUT, key + '.webp'), webp); console.log(`hall/tips/${key}.webp  ${(webp.length / 1024).toFixed(0)} KB${page.errors.length ? '  the page said: ' + page.errors[0].slice(0, 200) : ''}`);
      } catch (e) { bad.push(key); console.error(`tip-pictures: ${key}: ${e.message.slice(0, 600)}`); }
    }
  } finally { if (page) await page.close(); }
  for (const [key, at] of Object.entries(taps)) console.log(`TAPS  ${key}: [${at.join(', ')}]`);
  if (proof) await sheet(proof, all); if (bad.length) throw new Error('not made: ' + bad.join(', '));
}
module.exports = { browser };
if (require.main === module) main().then(() => process.exit(0), e => { console.error('tip-pictures: ' + (e.message || e)); process.exit(1); });
