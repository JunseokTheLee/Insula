// Makes hall/items.webp: one sticker for every item of the exhibition hall
// (what the dolls wear and eat, and the cat's treats), for the closet, the
// reward cards and the menus.
//
//   node tools/hall-items-sheet.js                      → hall/items.webp
//   node tools/hall-items-sheet.js --check              only say what is missing
//   node tools/hall-items-sheet.js --proof proof.png    also the sheet on the colours it is shown on
//
// Run it again after an item was added to js/hall-catalog.js (at the END of
// the list) and modelled in js/hall-items.js, or after a model was changed,
// and raise the ?v= of HALL_SHEET.url in js/hall-catalog.js. The same models
// always give the same file: Chrome draws them with its software renderer,
// whatever the graphics card. An item with a better side has its angle in
// OWN in tools/hall-items-sheet.html.
//
// What it does:
//   1. a headless Chrome opens tools/hall-items-sheet.html, which draws every
//      item alone (Hall.items.build with `picture`), four times as large as its
//      cell and on nothing;
//   2. each picture gets the white edge of a sticker, small gaps closed and
//      corners rounded, and a faint brown shadow;
//   3. they are put together in the order of the catalog, HALL_SHEET.cols to a
//      row, and saved as WebP.
// It ends with an error if an item of the catalog has no model (its cell stays
// empty), and lists models over the triangle budget.
//
// Needs Google Chrome (looked for in the usual places; CHROME=... to point at
// it) and the internet (three.js comes from the CDN the site uses); sharp is
// the one wrangler brought along in node_modules. This folder is not served
// (functions/tools/[[path]].js answers 404).
"use strict";
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const sharp = require('../node_modules/sharp');

const ROOT = path.join(__dirname, '..');
const K = 4;                      // drawn this many times larger than the cell
const EDGE = 4, CLOSE = 3.5;      // the white edge, and gaps up to twice CLOSE filled, in cell pixels
const HOLE = 90;                  // holes smaller than this (square cell pixels) are white too
const WHITE = [255, 254, 250], SHADOW = [122, 80, 38], SHADE = 0.3, DROP = 1.6, BLUR = 1.5;
const EACH = 4 * 1024, BUDGET = 4000;   // bytes and triangles an item may cost

function fail(msg) { console.error('hall-items-sheet: ' + msg); process.exit(1); }
const args = process.argv.slice(2), opt = { check: false, proof: null, quality: 86 };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--check') opt.check = true;
  else if (args[i] === '--proof' && args[i + 1]) opt.proof = args[++i];
  else if (args[i] === '--quality' && Number(args[i + 1])) opt.quality = Number(args[++i]);
  else fail('usage: node tools/hall-items-sheet.js [--check] [--proof proof.png] [--quality 86]');
}

function findChrome() {
  const at = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(p => p && fs.existsSync(p));
  return at || fail('Google Chrome not found; set CHROME=<path to it>');
}

// The page's pictures: { items: [{ key, index, triangles, calls, url }], missing, unlisted }.
function draw(size) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hall-items-'));
  try {
    const html = execFileSync(findChrome(), [
      '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--allow-file-access-from-files', '--no-first-run', '--mute-audio', '--force-color-profile=srgb', '--user-data-dir=' + profile,
      '--virtual-time-budget=600000', '--dump-dom', pathToFileURL(path.join(__dirname, 'hall-items-sheet.html')).href + '?size=' + size,
    ], { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = html.match(/<pre id="out">([\s\S]*?)<\/pre>/), text = m && m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    if (!text) throw 'the page drew nothing (is there an internet connection for three.js?)';
    const out = JSON.parse(text);
    if (out.error) throw 'the page failed: ' + out.error;
    return out;
  } finally {
    // Windows may still hold a file of the closed Chrome: that is no reason to lose the pictures.
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { /* left in the temp folder */ }
  }
}

// Distance from every pixel to the nearest one where on(i) holds
// (Felzenszwalb & Huttenlocher, one pass down the columns, one along the rows).
function distance(n, on) {
  const d = new Float64Array(n * n), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : 1e12;
  const pass = (start, step) => {
    for (let q = 0; q < n; q++) f[q] = d[start + q * step];
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); } while (s <= z[k] && --k >= 0);
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const p = v[j]; d[start + q * step] = (q - p) * (q - p) + f[p]; }
  };
  for (let x = 0; x < n; x++) pass(x, n);
  for (let y = 0; y < n; y++) pass(y * n, 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);
  return d;
}

// How much of each pixel the sticker covers (0..1): the item, its white edge,
// narrow gaps and small holes.
function outline(n, alpha) {
  const near = distance(n, i => alpha[i] > 12), far = distance(n, i => near[i] > (EDGE + CLOSE) * K), cover = new Float32Array(n * n);
  for (let i = 0; i < cover.length; i++) cover[i] = Math.max(0, Math.min(1, far[i] - CLOSE * K + 0.5));
  const seen = new Uint8Array(n * n);
  for (let s = 0; s < cover.length; s++) {
    if (seen[s] || cover[s] > 0.5) continue;
    const hole = [s]; seen[s] = 1; let open = false;
    for (let h = 0; h < hole.length; h++) {
      const i = hole[h], x = i % n, y = (i - x) / n;
      if (!x || !y || x === n - 1 || y === n - 1) { open = true; continue; }
      for (const j of [i - 1, i + 1, i - n, i + n]) if (!seen[j] && cover[j] <= 0.5) { seen[j] = 1; hole.push(j); }
    }
    if (!open && hole.length < HOLE * K * K) for (const i of hole) for (const j of [i, i - 1, i + 1, i - n, i + n]) cover[j] = 1;
  }
  return cover;
}

function blurred(n, src, sigma) {
  const r = Math.ceil(sigma * 3), g = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = g.reduce((a, b) => a + b), out = [src, new Float32Array(n * n), new Float32Array(n * n)];
  for (const [from, to, step] of [[0, 1, 1], [1, 2, n]]) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const q = step === 1 ? x : y; let a = 0;
      for (let k = Math.max(-r, -q); k <= Math.min(r, n - 1 - q); k++) a += out[from][y * n + x + k * step] * g[k + r];
      out[to][y * n + x] = a / sum;
    }
  }
  return out[2];
}

// One picture → its finished cell: premultiplied colour and alpha, 0..1.
async function sticker(url, cell) {
  const n = cell * K, data = await sharp(Buffer.from(url.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer();
  const alpha = new Uint8Array(n * n); for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const cover = outline(n, alpha), shade = blurred(n, cover, BLUR * K), out = new Float32Array(cell * cell * 4), drop = Math.round(DROP * K);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, o = (Math.floor(y / K) * cell + Math.floor(x / K)) * 4;
    const s = (y >= drop ? shade[i - drop * n] : 0) * SHADE, w = cover[i], a = alpha[i] / 255;
    for (let c = 0; c < 3; c++) out[o + c] += ((SHADOW[c] * s * (1 - w) + WHITE[c] * w) * (1 - a) + data[i * 4 + c] * a) / 255 / (K * K);
    out[o + 3] += ((s * (1 - w) + w) * (1 - a) + a) / (K * K);
  }
  return out;
}

(async () => {
  // The catalog is a page script; here it only has a window.
  global.window = global.window || {}; (0, eval)(fs.readFileSync(path.join(ROOT, 'js/hall-catalog.js'), 'utf8'));
  const { cols, rows, cell } = window.HALL_SHEET, total = window.HALL_ITEMS.length, W = cols * cell, H = rows * cell;
  const page = draw(opt.check ? 32 : cell * K);

  const heavy = page.items.filter(i => i.triangles > BUDGET), counts = page.items.map(i => i.triangles), sum = counts.reduce((a, b) => a + b, 0);
  console.log(`${counts.length} of ${total} items have a model; ${Math.round(sum / Math.max(1, counts.length))} triangles each on average, ${Math.max(...counts)} at most`);
  if (page.missing.length) console.error('NO MODEL (js/hall-items.js): ' + page.missing.join(', '));
  if (page.unlisted.length) console.error('modelled but not in js/hall-catalog.js: ' + page.unlisted.join(', '));
  if (heavy.length) console.error(`over ${BUDGET} triangles: ` + heavy.map(i => `${i.key} ${i.triangles}`).join(', '));
  if (opt.check) process.exit(page.missing.length ? 1 : 0);

  const sheet = Buffer.alloc(W * H * 4);
  for (const it of page.items) {
    const px = await sticker(it.url, cell), x0 = it.index % cols * cell, y0 = Math.floor(it.index / cols) * cell;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = (y * cell + x) * 4, o = ((y0 + y) * W + x0 + x) * 4, a = px[i + 3];
      if (a > 0.002) for (let c = 0; c < 3; c++) sheet[o + c] = Math.round(Math.min(1, px[i + c] / a) * 255);
      sheet[o + 3] = Math.round(a * 255);
    }
  }
  const raw = { raw: { width: W, height: H, channels: 4 } }, file = path.join(ROOT, 'hall/items.webp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const webp = await sharp(sheet, raw).webp({ quality: opt.quality, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer();
  fs.writeFileSync(file, webp);
  console.log(`hall/items.webp  ${W}x${H}, ${cols} to a row, ${(webp.length / 1024).toFixed(0)} KB`);
  if (webp.length > EACH * page.items.length) console.error(`larger than ${EACH / 1024} KB an item: try --quality ${opt.quality - 6}`);

  if (opt.proof) {
    // What the closet lays them on: butter, blue, pink, mint (lilac for the cat's); then the panels' cream, and white.
    const ground = { head: '#ffd97a', face: '#cde9f3', neck: '#ffd6d3', snack: '#cfecd2', cat: '#e4dbf5', bracelet: '#ffe3c2', watch: '#ffe3c2', hands: '#d9ecc9', waist: '#e9dcf2', back: '#cfe6ee' };
    const flat = (width, height, background) => ({ create: { width, height, channels: 4, background } });
    const tiles = window.HALL_ITEMS.map(it =>
      ({ input: flat(cell - 4, cell - 4, ground[it.slot]), left: it.index % cols * cell + 2, top: Math.floor(it.index / cols) * cell + 2 }));
    const parts = [];
    for (const [bg, under] of [['#fff6e3', tiles], ['#fff8ea', []], ['#ffffff', []]])
      parts.push({ input: await sharp(flat(W, H, bg)).composite([...under, { input: webp }]).png().toBuffer(), left: W * parts.length, top: 0 });
    await sharp(flat(W * 3, H, '#ffffff')).composite(parts).png().toFile(path.resolve(opt.proof));
    console.log('proof: ' + opt.proof);
  }
  if (page.missing.length) process.exit(1);
})().catch(e => fail(e.stack || String(e)));
