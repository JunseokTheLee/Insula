// Makes hall/atelier.webp: one sticker for everything an atelier can hold, for
// the shop and the list of what one has. And prints the rows of the database's
// own list of things with their prices.
//
//   node tools/atelier-items.js                    → hall/atelier.webp
//   node tools/atelier-items.js --check            what is missing, how many triangles
//   node tools/atelier-items.js --proof proof.png  also the sheet on the colours it is shown on
//   node tools/atelier-items.js --partial          also when a model is missing: its cell stays empty
//   node tools/atelier-items.js --sql              the rows (key, kind, price) for supabase/updates; draws nothing
//
// Run it again after something was added to js/hall-atelier-catalog.js (at the
// END of the list) and modelled in js/hall-atelier-things*.js or -more*.js (for a yard:
// js/hall-yard-things.js; a fence and stepping stones: js/hall-village-homes.js), or after a model
// was changed, and raise `v` of ATELIER_SHEET in the catalog. What was
// added needs its row in the database: a new file in supabase/updates.
// A thing with a better side has its angle in OWN in tools/atelier-items.html.
//
// Needs Google Chrome (CHROME=... to point at it) and the internet (three.js
// comes from the CDN the site uses); sharp is the one wrangler brought along in
// node_modules. This folder is not served (functions/tools/[[path]].js: 404).
"use strict";
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const K = 4;                                      // drawn this many times larger than the cell
const EDGE = 3.2;                                 // the white edge, in cell pixels
const WHITE = [255, 254, 250], SHADOW = [122, 80, 38], SHADE = 0.28, DROP = 1.6, BLUR = 1.6;
const LARGE = 2800, SMALL = 1300, YARD = 1300;    // triangles; more is worth a second look (ten yards stand in one picture)
const LIMIT = 300 * 1024;

function fail(msg) { console.error('atelier-items: ' + msg); process.exit(1); }
const args = process.argv.slice(2), opt = { check: false, sql: false, partial: false, proof: null, quality: 58 };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--check') opt.check = true;
  else if (args[i] === '--sql') opt.sql = true;
  else if (args[i] === '--partial') opt.partial = true;
  else if (args[i] === '--proof' && args[i + 1]) opt.proof = args[++i];
  else if (args[i] === '--quality' && Number(args[i + 1])) opt.quality = Number(args[++i]);
  else fail('usage: node tools/atelier-items.js [--check] [--partial] [--sql] [--proof proof.png] [--quality 58]');
}

// The catalog is a page script; here it only has a window.
global.window = global.window || {}; (0, eval)(fs.readFileSync(path.join(ROOT, 'js/hall-atelier-catalog.js'), 'utf8'));
const ITEMS = window.ATELIER_ITEMS;
for (const i of ITEMS) if (!/^[a-z][a-z0-9_]{1,30}$/.test(i.key) || !['floor', 'wall', 'rug', 'paper', 'boards', 'yard', 'fence', 'steps', 'gate'].includes(i.kind) || (i.made ? i.price !== null : !Number.isInteger(i.price) || i.price < 0)) fail('not a good line in the catalog: ' + i.key);
if (new Set(ITEMS.map(i => i.key)).size !== ITEMS.length) fail('a key is there twice');

if (opt.sql) {
  const wide = Math.max(...ITEMS.map(i => i.key.length)) + 3;
  ITEMS.forEach((i, n) => console.log(`  (${`'${i.key}',`.padEnd(wide)} ${`'${i.kind}',`.padEnd(9)} ${String(i.price).padStart(3)})${n < ITEMS.length - 1 ? ',' : ''}`));
  process.exit(0);
}

const sharp = require('../node_modules/sharp');
function findChrome() {
  return [
    process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(p => p && fs.existsSync(p)) || fail('Google Chrome not found; set CHROME=<path to it>');
}

// The page's pictures: { items: [{ key, index, triangles, calls, url }], missing, unlisted }.
function draw(size) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-items-'));
  try {
    const html = execFileSync(findChrome(), [
      '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--allow-file-access-from-files', '--no-first-run', '--mute-audio', '--force-color-profile=srgb', '--user-data-dir=' + profile,
      '--virtual-time-budget=600000', '--dump-dom', pathToFileURL(path.join(__dirname, 'atelier-items.html')).href + '?size=' + size,
    ], { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = html.match(/<pre id="out">([\s\S]*?)<\/pre>/), text = m && m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    if (!text) throw 'the page drew nothing (is there an internet connection for three.js?)';
    const out = JSON.parse(text); if (out.error) throw 'the page failed: ' + out.error; return out;
  } finally {
    // Windows may still hold a file of the closed Chrome: that is no reason to lose the pictures.
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { /* left in the temp folder */ }
  }
}

// How soft a grey picture gets, then how hard its edge: what grows a shape by about `by` pixels.
const mask = (n, px, sigma, gain, shift) => sharp(Buffer.from(px), { raw: { width: n, height: n, channels: 1 } }).blur(sigma).linear(gain, shift).toColourspace('b-w').raw().toBuffer();

// One picture → its finished cell: colour and alpha.
async function sticker(url, cell) {
  const n = cell * K, data = await sharp(Buffer.from(url.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer(), alpha = new Uint8Array(n * n);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const R = EDGE * K, cover = await mask(n, alpha, R * 0.55, 26, -130), shade = await mask(n, cover, BLUR * K, 1, 0), out = Buffer.alloc(n * n * 4), drop = Math.round(DROP * K);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, o = i * 4, s = (y >= drop ? shade[i - drop * n] / 255 : 0) * SHADE, w = cover[i] / 255, a = alpha[i] / 255, under = s * (1 - w) + w, all = under * (1 - a) + a;
    if (all > 0.002) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(((SHADOW[c] * s * (1 - w) + WHITE[c] * w) * (1 - a) + data[o + c] * a) / all));
    out[o + 3] = Math.round(all * 255);
  }
  return sharp(out, { raw: { width: n, height: n, channels: 4 } }).resize(cell, cell, { kernel: 'lanczos3' }).png().toBuffer();
}

(async () => {
  const { cols, rows, cell, file: fileOf, of: sheetOf } = window.ATELIER_SHEET;
  const W = cols * cell, H = rows * cell, page = draw(opt.check ? 32 : cell * K);
  const things = page.items.filter(i => !/^(paper|boards|tiles)_/.test(i.key)), counts = things.map(i => i.triangles);
  console.log(`${page.items.length} of ${ITEMS.length} have a picture; a model has ${Math.round(counts.reduce((a, b) => a + b, 0) / counts.length)} triangles on average, ${Math.max(...counts)} at most`);
  if (page.missing.length) console.error('NO MODEL (js/hall-atelier-things*.js): ' + page.missing.join(', '));
  if (page.unlisted.length) console.error('modelled but not in js/hall-atelier-catalog.js: ' + page.unlisted.join(', '));
  const heavy = things.filter(i => i.triangles > (window.atelierItem(i.key).kind === 'yard' ? YARD : window.atelierItem(i.key).small ? SMALL : LARGE) || i.calls > 2); if (heavy.length) console.error('heavy: ' + heavy.map(i => `${i.key} ${i.triangles} (${i.calls})`).join(', '));
  if (opt.check || (page.missing.length && !opt.partial)) process.exit(page.missing.length ? 1 : 0);

  const parts = []; for (const it of page.items) parts.push({ n: sheetOf(it.index), input: await sticker(it.url, cell), left: it.index % cols * cell, top: Math.floor(it.index % (cols * rows) / cols) * cell });
  for (let n = 0; n <= sheetOf(ITEMS.length - 1); n++) {
  const clear = { create: { width: W, height: H, channels: 4, background: { r: 255, g: 254, b: 250, alpha: 0 } } }, flat = await sharp(clear).composite(parts.filter(p => p.n === n).map(({ n: _, ...p }) => p)).png().toBuffer(), file = path.join(ROOT, fileOf(n));
  const webp = await sharp(flat).webp({ quality: opt.quality, alphaQuality: 58, effort: 6 }).toBuffer(); fs.writeFileSync(file, webp);
  console.log(`${fileOf(n)}  ${W}x${H}, ${cols} to a row, ${(webp.length / 1024).toFixed(0)} KB`); if (webp.length > LIMIT) console.error(`larger than ${LIMIT / 1024} KB: try --quality ${opt.quality - 6}`);
  if (opt.proof) {
    const ground = ['#ffe3a0', '#cde9f3', '#ffd6d3', '#cfecd2', '#e4dbf5'], tiles = ITEMS.filter(i => sheetOf(i.index) === n).map(i => ({ input: { create: { width: cell - 6, height: cell - 6, channels: 4, background: ground[i.index % 5] } }, left: i.index % cols * cell + 3, top: Math.floor(i.index % (cols * rows) / cols) * cell + 3 })), proof = path.resolve(opt.proof.replace(/(\.\w+)$/, n ? `${n + 1}$1` : '$1'));
    await sharp({ create: { width: W, height: H, channels: 4, background: '#fff6e3' } }).composite([...tiles, { input: webp }]).png().toFile(proof); console.log('proof: ' + proof);
  }
  }
})().catch(e => fail(e.stack || String(e)));
