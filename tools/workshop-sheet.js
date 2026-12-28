// Makes hall/workshop.webp: one sticker for each of the five materials of the little workshop, for the feather toy and the picnic lunch, for the
// screen on which things are made. The models are in js/hall-workshop-tent.js and js/hall-picnic-things.js; Hall.workshopTent.picture(key, px) shows them.
//
//   node tools/workshop-sheet.js                      → hall/workshop.webp
//   node tools/workshop-sheet.js --proof proof.png    also the sheet on the colours it is shown on
//   node tools/workshop-sheet.js --from page.json     the pictures are there already: what <pre id=out> of tools/workshop-sheet.html
//                                                     says, opened with ?size=1024. No Chrome is started
//
// Run it again after a model was changed, and raise the ?v= of SHEET.url in js/hall-workshop-tent.js. An angle: VIEW in the html.
//
// Needs Google Chrome (CHROME=... to point at it) and the internet (three.js comes from the CDN the site uses); sharp is the one
// wrangler brought along in node_modules. This folder is not served (functions/tools/[[path]].js: 404).
"use strict";
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const sharp = require('../node_modules/sharp');

const ROOT = path.join(__dirname, '..'), COLS = 3, ROWS = 3, CELL = 256, K = 4;      // the same as SHEET in js/hall-workshop-tent.js; drawn K times larger
const EDGE = 6, WHITE = [255, 254, 250], SHADOW = [122, 80, 38], SHADE = 0.28, DROP = 3, BLUR = 3;

function fail(msg) { console.error('workshop-sheet: ' + msg); process.exit(1); }
const args = process.argv.slice(2), opt = { proof: null, from: null, quality: 80 };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--proof' && args[i + 1]) opt.proof = args[++i];
  else if (args[i] === '--from' && args[i + 1]) opt.from = args[++i];
  else if (args[i] === '--quality' && Number(args[i + 1])) opt.quality = Number(args[++i]);
  else fail('usage: node tools/workshop-sheet.js [--proof proof.png] [--from page.json] [--quality 80]');
}

function draw(size) {
  if (opt.from) return JSON.parse(fs.readFileSync(opt.from, 'utf8'));
  const chrome = [
    process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(p => p && fs.existsSync(p)) || fail('Google Chrome not found; set CHROME=<path to it>');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'workshop-sheet-'));
  try {
    const html = execFileSync(chrome, [
      '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--allow-file-access-from-files', '--no-first-run', '--mute-audio', '--force-color-profile=srgb', '--user-data-dir=' + profile,
      '--virtual-time-budget=600000', '--dump-dom', pathToFileURL(path.join(__dirname, 'workshop-sheet.html')).href + '?size=' + size,
    ], { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = html.match(/<pre id="out">([\s\S]*?)<\/pre>/), text = m && m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    if (!text) throw 'the page drew nothing (is there an internet connection for three.js?)'; return JSON.parse(text);
  } finally {
    // Windows may still hold a file of the closed Chrome: that is no reason to lose the pictures.
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { /* left in the temp folder */ }
  }
}

// How soft a grey picture gets, then how hard its edge: what grows a shape by about `by` pixels.
const mask = (n, px, sigma, gain, shift) => sharp(Buffer.from(px), { raw: { width: n, height: n, channels: 1 } }).blur(sigma).linear(gain, shift).toColourspace('b-w').raw().toBuffer();

// One picture → its finished cell: the white edge of a sticker and a faint brown shadow.
async function sticker(url) {
  const n = CELL * K, { data, info } = await sharp(Buffer.from(url.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), alpha = new Uint8Array(n * n); if (info.width !== n || info.height !== n) fail(`a picture is ${info.width} pixels wide and not ${n}: open the page with ?size=${n}`);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const cover = await mask(n, alpha, EDGE * K * 0.55, 26, -130), shade = await mask(n, cover, BLUR * K, 1, 0), out = Buffer.alloc(n * n * 4), drop = DROP * K;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, o = i * 4, s = (y >= drop ? shade[i - drop * n] / 255 : 0) * SHADE, w = cover[i] / 255, a = alpha[i] / 255, under = s * (1 - w) + w, all = under * (1 - a) + a;
    if (all > 0.002) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(((SHADOW[c] * s * (1 - w) + WHITE[c] * w) * (1 - a) + data[o + c] * a) / all));
    out[o + 3] = Math.round(all * 255);
  }
  return sharp(out, { raw: { width: n, height: n, channels: 4 } }).resize(CELL, CELL, { kernel: 'lanczos3' }).png().toBuffer();
}

(async () => {
  const page = draw(CELL * K), W = COLS * CELL, H = ROWS * CELL; if (page.error) fail(page.error);
  if (page.missing.length || !page.items.length || page.items.length > COLS * ROWS) fail('no model (js/hall-workshop-tent.js): ' + (page.missing.join(', ') || page.items.length + ' pictures'));
  const parts = []; for (const it of page.items) parts.push({ input: await sticker(it.url), left: it.index % COLS * CELL, top: Math.floor(it.index / COLS) * CELL });
  const flat = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 255, g: 254, b: 250, alpha: 0 } } }).composite(parts).png().toBuffer();
  const webp = await sharp(flat).webp({ quality: opt.quality, alphaQuality: 80, smartSubsample: true, effort: 6 }).toBuffer(); fs.writeFileSync(path.join(ROOT, 'hall/workshop.webp'), webp);
  console.log(page.items.map(i => `${i.key} ${i.triangles}`).join(', ')); console.log(`hall/workshop.webp  ${W}x${H}, ${(webp.length / 1024).toFixed(0)} KB`);
  if (opt.proof) {
    const ground = ['#ffe3a0', '#cde9f3', '#ffd6d3', '#cfecd2', '#e4dbf5', '#fff6e3'], tiles = ground.map((background, i) => ({ input: { create: { width: CELL - 10, height: CELL - 10, channels: 4, background } }, left: i % COLS * CELL + 5, top: Math.floor(i / COLS) * CELL + 5 }));
    await sharp({ create: { width: W, height: H, channels: 4, background: '#fff6e3' } }).composite([...tiles, { input: webp }]).png().toFile(path.resolve(opt.proof)); console.log('proof: ' + opt.proof);
  }
})().catch(e => fail(e.stack || String(e)));
