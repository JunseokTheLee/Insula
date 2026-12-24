// Makes hall/play-find.webp, play-color.webp, play-cheer.webp and
// play-rest.webp: the hall's doll with what the two games are about, for
// their pages (css/play.css, {en,ko}/game.html, {en,ko}/coloring.html).
//
//   node tools/play-dolls.js                      → all four
//   node tools/play-dolls.js --proof proof.png    also side by side on the colours they stand on
//
// Run it again after the doll itself (js/hall-doll.js) or something it wears
// here (js/hall-items.js) was changed, and raise the ?v= the pictures are
// asked for with (search for "/hall/play-"). How each of them stands, what it
// wears and holds: POSES in tools/play-dolls.html. The same models always give
// the same files: Chrome draws them with its software renderer, whatever the
// graphics card.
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
const SIZE = 460, K = 2;          // pixels of a file, and how many times larger it is drawn
const GROUND = { find: '#cfecd2', color: '#e4d9f6', cheer: '#fffdf7', rest: '#fffdf7' };

function fail(msg) { console.error('play-dolls: ' + msg); process.exit(1); }
const args = process.argv.slice(2);
const proof = args[0] === '--proof' && args[1] ? args[1] : null;
if (args.length && !proof) fail('usage: node tools/play-dolls.js [--proof proof.png]');

function findChrome() {
  const at = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(p => p && fs.existsSync(p));
  return at || fail('Google Chrome not found; set CHROME=<path to it>');
}

// The page's pictures: { name: data URL of a PNG }.
function draw() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'play-dolls-'));
  try {
    const html = execFileSync(findChrome(), [
      '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--allow-file-access-from-files', '--no-first-run', '--mute-audio', '--force-color-profile=srgb', '--user-data-dir=' + profile,
      '--virtual-time-budget=600000', '--dump-dom', pathToFileURL(path.join(__dirname, 'play-dolls.html')).href + '?size=' + SIZE * K,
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

(async () => {
  const pictures = draw(), parts = [];
  for (const [name, url] of Object.entries(pictures)) {
    const webp = await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(SIZE, SIZE, { kernel: 'lanczos3' })
      .webp({ quality: 84, alphaQuality: 88, smartSubsample: true, effort: 6 }).toBuffer();
    fs.writeFileSync(path.join(ROOT, `hall/play-${name}.webp`), webp);
    console.log(`hall/play-${name}.webp  ${SIZE}x${SIZE}, ${(webp.length / 1024).toFixed(1)} KB`);
    const ground = { create: { width: SIZE, height: SIZE, channels: 4, background: GROUND[name] || '#fff6e3' } };
    parts.push({ input: await sharp(ground).composite([{ input: webp }]).png().toBuffer(), left: SIZE * parts.length, top: 0 });
  }
  if (!proof) return;
  await sharp({ create: { width: SIZE * parts.length, height: SIZE, channels: 4, background: '#fff6e3' } }).composite(parts).png().toFile(path.resolve(proof));
  console.log('proof: ' + proof);
})().catch(e => fail(e.stack || String(e)));
