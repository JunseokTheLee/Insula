#!/usr/bin/env node
// Makes supabase/updates/index.json — the list of database updates that the
// admin page (/{lang}/admin → "DB updates") shows and the Edge Function
// supabase/functions/db-update applies from — out of the SQL files beside it.
//
// TO CHANGE THE DATABASE
//   1. Add supabase/updates/NNNN_name.sql with the next number. Never edit a
//      file that has been applied: it does not run twice. Its first lines:
//        -- area: game             one of AREAS below
//        -- ko: 조각 찾기의 힌트 횟수    what it does, one line for the list
//        -- en: Number of hints in Find the Piece
//        -- irreversible: no       yes when it removes or overwrites something for good: a table,
//                                  a column, rows, values — also by way of a function it calls
//   2. node tools/db-updates.js
//   3. Commit both. After the deploy the update waits on the admin page.
// A file is applied as ONE transaction: no begin/commit, nothing
// "concurrently", no "set" except "set local". The script says so if it finds any.
//
// Usage: node tools/db-updates.js                     write the list
//        node tools/db-updates.js --check             write nothing, exit 1 if the list and the files differ
//        node tools/db-updates.js --check --staged    the same for what is about to be committed
//                                                     (tools/git-hooks/pre-commit runs this one)
"use strict";
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const root = path.resolve(__dirname, '..');
const DIR = 'supabase/updates';
const LIST = `${DIR}/index.json`;
const BEFORE = `${DIR}/before.json`;        // the files from before this list, written by hand once
const SETUP = 'supabase/supabase_db_updates.sql'; // creates the record; the one file that is still run by hand

// The "area" column of the page.
const AREAS = {
  member:       { ko: '회원',       en: 'Members' },
  artwork:      { ko: '작품',       en: 'Artworks' },
  comment:      { ko: '댓글',       en: 'Comments' },
  campaign:     { ko: '캠페인',     en: 'Campaigns' },
  portfolio:    { ko: '포트폴리오', en: 'Portfolios' },
  game:         { ko: '게임',       en: 'Games' },
  hall:         { ko: '전시장',     en: 'Hall' },
  notification: { ko: '알림',       en: 'Notifications' },
  stats:        { ko: '통계',       en: 'Statistics' },
  admin:        { ko: '관리',       en: 'Admin' },
};
const MAX_TEXT = 120;      // characters of ko: and en:
const MAX_FILE = 1000000;  // bytes; the Edge Function refuses more (MAX_SQL there)

const git = args => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

// Where the files are read from: the folder, or git's index (what a commit
// would contain, which is not always what is in the folder).
const folder = {
  names: dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name),
  folders: dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name),
  read: file => { try { return fs.readFileSync(path.join(root, file), 'utf8'); } catch { return null; } },
};
function staged() {
  const files = new Map(); // path → blob
  for (const line of git(['ls-files', '-s', '-z', '--', 'supabase/']).split('\0')) {
    const m = /^\d+ ([0-9a-f]+) \d\t([^]+)$/.exec(line);
    if (m) files.set(m[2], m[1]);
  }
  // All contents with one call: starting git takes longer than reading.
  const wanted = [...files.keys()].filter(f => f === SETUP || path.posix.dirname(f) === DIR);
  const out = execFileSync('git', ['-C', root, 'cat-file', '--batch'], { input: wanted.map(f => `${files.get(f)}\n`).join(''), maxBuffer: 64 * 1024 * 1024 });
  const text = new Map();
  let at = 0;
  for (const f of wanted) { // "<blob> blob <size>\n<content>\n"
    const eol = out.indexOf(10, at), size = Number(out.toString('latin1', at, eol).split(' ')[2]);
    text.set(f, out.toString('utf8', eol + 1, eol + 1 + size));
    at = eol + 1 + size + 1;
  }
  return {
    names: dir => [...files.keys()].filter(f => path.posix.dirname(f) === dir).map(f => path.posix.basename(f)),
    folders: dir => [...new Set([...files.keys()].filter(f => f.startsWith(`${dir}/`)).map(f => f.slice(dir.length + 1)).filter(f => f.includes('/')).map(f => f.split('/')[0]))],
    read: file => text.get(file) ?? null,
  };
}

function build(source, sql, errors, notes) {
  const err = (where, what) => errors.push(`${where}: ${what}`);
  const isText = v => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= MAX_TEXT && !/[\u0000-\u001F<>]/.test(v);
  const updates = [];

  // ── the files from before ──
  let before = [];
  try { before = JSON.parse(sql.normalizeSql(source.read(BEFORE) ?? '')).updates; } catch (e) { err(BEFORE, `cannot be read (${e.message})`); }
  if (!Array.isArray(before)) { err(BEFORE, 'has no "updates"'); before = []; }
  before.forEach((u, i) => {
    const where = `${BEFORE}, entry ${i + 1}`;
    if (u.number !== i + 1) err(where, `number ${u.number} is out of order`);
    if (!sql.NAME_RE.test(u.name)) err(where, `"${u.name}" is not a name`);
    if (!Object.hasOwn(AREAS, u.area)) err(where, `there is no area "${u.area}"`);
    if (!isText(u.ko) || !isText(u.en)) err(where, `ko and en must be one line of at most ${MAX_TEXT} characters`);
    updates.push({
      number: u.number, name: u.name, area: u.area, ko: u.ko, en: u.en, before: true,
      ...(u.irreversible === true && { irreversible: true }), ...(u.unused === true && { unused: true }),
    });
  });
  const old = source.names('supabase').filter(f => f.endsWith('.sql'));
  const known = new Set([path.posix.basename(SETUP), ...before.map(u => `supabase_${u.name}.sql`)]);
  for (const f of old) if (!known.has(f)) err(`supabase/${f}`, `new SQL goes into ${DIR}/NNNN_name.sql (see the head of tools/db-updates.js)`);
  for (const f of known) if (!old.includes(f)) err(`supabase/${f}`, 'is missing');

  // The record must take exactly these for applied, or the page would offer
  // one of them, or wait for one for ever.
  const setup = sql.normalizeSql(source.read(SETUP) ?? '');
  const registered = [...setup.matchAll(/^ {2}\((\d+), '(\w+)'\)[,;]?$/gm)].map(m => `${m[1]} ${m[2]}`);
  const wanted = before.map(u => `${u.number} ${u.name}`);
  if (registered.join() !== wanted.join()) {
    const odd = [...registered.filter(r => !wanted.includes(r)), ...wanted.filter(w => !registered.includes(w))];
    err(SETUP, `registers other files than ${BEFORE} lists${odd.length ? ` (${odd.slice(0, 5).join(', ')})` : ''}`);
  }

  // ── the files this list is for ──
  for (const d of source.folders(DIR)) err(`${DIR}/${d}/`, 'a folder in here is not looked into: put the files beside the others');
  const files = [];
  for (const f of source.names(DIR).sort()) {
    if (`${DIR}/${f}` === LIST || `${DIR}/${f}` === BEFORE) continue;
    const m = /^(\d{4})_(.+)\.sql$/.exec(f);
    if (!m || !sql.NAME_RE.test(m[2])) { err(`${DIR}/${f}`, 'is not named NNNN_name.sql (lower case, digits and _)'); continue; }
    files.push({ file: `${DIR}/${f}`, number: Number(m[1]), name: m[2] });
  }
  files.forEach(({ file, number, name }, i) => {
    const next = before.length + 1 + i;
    if (number !== next) err(file, `the number should be ${sql.pad(next)} — they follow each other without a gap, and none is used twice`);
    if (known.has(`supabase_${name}.sql`) || files.some((o, k) => k < i && o.name === name)) err(file, `the name "${name}" is taken`);
    const text = source.read(file) ?? '';
    if (Buffer.byteLength(text) > MAX_FILE) { err(file, `is larger than ${MAX_FILE} bytes`); return; }
    if (text.includes('\uFFFD')) err(file, 'is not UTF-8');
    const u = sql.readUpdate(text);
    for (const p of u.problems) err(`${file}:${p.line}`, p.what);
    if (u.header.area && !Object.hasOwn(AREAS, u.header.area)) err(file, `there is no area "${u.header.area}" (${Object.keys(AREAS).join(', ')})`);
    for (const k of ['ko', 'en']) if (u.header[k] && !isText(u.header[k])) err(file, `${k}: at most ${MAX_TEXT} characters, without < and >`);
    if (u.losses.length && !('irreversible' in u.header)) {
      for (const l of u.losses) err(`${file}:${l.line}`, `"${l.what}" removes something for good, but the header does not say "-- irreversible: yes" (or "no", if nothing worth keeping is lost)`);
    } else if (u.losses.length && u.header.irreversible === false) {
      for (const l of u.losses) notes.push(`${file}:${l.line}: "${l.what}", declared not irreversible`);
    }
    updates.push({
      number, name, area: u.header.area, ko: u.header.ko, en: u.header.en,
      irreversible: u.header.irreversible === true,
      sha256: crypto.createHash('sha256').update(u.text, 'utf8').digest('hex'),
    });
  });

  // One update per line, so that a change shows as one line.
  return '{\n'
    + `  "about": "Made by tools/db-updates.js from the files in this folder — do not edit.",\n`
    + `  "format": ${sql.LIST_FORMAT},\n`
    + `  "areas": ${JSON.stringify(AREAS)},\n`
    + `  "updates": [\n${updates.map(u => `    ${JSON.stringify(u)}`).join(',\n')}\n  ]\n}\n`;
}

// What the live site has otherwise. An update that differs is being repaired
// after it failed, or — a mistake — has been applied already. One that is not
// here is newer than this branch, or was deleted.
function comparedToLive(list, sql) {
  let live;
  try { live = sql.readList(JSON.parse(git(['show', `origin/main:${LIST}`]))).filter(u => u.sha256); } catch { return []; }
  const here = new Map(JSON.parse(list).updates.map(u => [u.number, u.sha256]));
  const names = updates => updates.map(u => `${sql.pad(u.number)}_${u.name}`).join(', ');
  const changed = live.filter(u => here.has(u.number) && here.get(u.number) !== u.sha256), missing = live.filter(u => !here.has(u.number));
  return [
    changed.length && `${names(changed)}: not the same as on the live site. If it has been applied already, put it back and add a new file instead.`,
    missing.length && `${names(missing)}: on the live site, but not here. Merge main first, or put it back if it was deleted here.`,
  ].filter(Boolean);
}

// The files from before are never run again, so what is changed in one of them
// does not get to the database.
function changedBefore(fromIndex) {
  let names;
  try { names = git(['diff', '--name-only', '--diff-filter=M', ...(fromIndex ? ['--cached'] : []), 'HEAD', '--', 'supabase/supabase_*.sql']).split('\n').filter(f => f && f !== SETUP); } catch { return []; }
  return names.map(f => `${f}: changed, but it is never run again. What the database is to get goes into a new file in ${DIR}/.`);
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  if (args.some(a => a !== '--check' && a !== '--staged') || (args.includes('--staged') && !check)) {
    console.error('usage: node tools/db-updates.js [--check [--staged]]');
    return 2;
  }
  const sql = await import(pathToFileURL(path.join(root, 'supabase/functions/db-update/sql.mjs')).href);
  const fromIndex = args.includes('--staged');
  const source = fromIndex ? staged() : folder;
  const errors = [], notes = [];
  const list = build(source, sql, errors, notes);
  if (errors.length) {
    for (const e of errors) console.error(`db-updates: ${e}`);
    return 1;
  }
  sql.readList(JSON.parse(list)); // what the Edge Function will accept
  const was = source.read(LIST);
  const same = was != null && sql.normalizeSql(was) === list;
  if (check) {
    if (!same) {
      console.error(`db-updates: ${LIST} does not match the files. Run "node tools/db-updates.js"${fromIndex ? ` and "git add ${DIR}"` : ''}.`);
      return 1;
    }
  } else {
    for (const n of notes) console.log(`db-updates: note: ${n}`);
    if (!same) fs.writeFileSync(path.join(root, LIST), list);
    const all = JSON.parse(list).updates;
    console.log(`db-updates: ${LIST} ${same ? 'is up to date' : 'written'}, ${all.length} updates (${all.filter(u => !u.before).length} of them as files)`);
  }
  for (const w of [...changedBefore(fromIndex), ...comparedToLive(list, sql)]) console.error(`db-updates: warning: ${w}`);
  return 0;
}

main().then(code => { process.exitCode = code; }, e => { console.error('db-updates:', e.message); process.exitCode = 1; });
