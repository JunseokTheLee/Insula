#!/usr/bin/env node
// Writes down what a deploy changes: supabase/deploys/index.json, which the
// admin page shows (/{lang}/admin → "Log") and from which the admins are told
// once it is live (supabase/functions/push).
//
// BEFORE A DEPLOY
//   1. Put the sentences into a file, anywhere outside the repository:
//        { "title": { "ko": "우리 고양이의 하루", "en": "A day with your cat" },
//          "items": [ { "kind": "feat", "ko": "…", "en": "…" } ],    feat: new · fix: repaired · chore: tidied up
//          "db": ["0126"] }        database updates to be applied afterwards; may be left out
//      The file is public on the site: no names of members, nothing secret.
//   2. node tools/deploy-note.js sentences.json      the last line it prints is the id
//   3. Commit supabase/deploys/index.json and deploy within a day.
// AFTER IT, with that id:
//   POST {"deploy": "<id>"} to the Edge Function "push" (see tellDeploy() there).
//
// Usage: node tools/deploy-note.js <sentences.json>
//        node tools/deploy-note.js --check             write nothing, exit 1 if the record is not in order
"use strict";
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const root = path.resolve(__dirname, '..');
const LIST = 'supabase/deploys/index.json';
const UPDATES = 'supabase/updates/index.json';
const ABOUT = 'What each deploy changed, newest first. Written by tools/deploy-note.js — do not edit.';

const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const pad = n => String(n).padStart(4, '0');
// The files that wait on the admin page, not those from before the list.
const updateNumbers = text => JSON.parse(text).updates.filter(u => !u.before).map(u => pad(u.number));

// What must never get into a public file, as far as it can be recognised.
const SECRET = [
  [/[\w.+-]+@[\w-]+\.\w/, 'an e-mail address'],
  [/eyJ[\w-]{15,}|\bsb[ps]_\w{8,}|\bsb_secret_|-----BEGIN|\bAIza[\w-]{20,}|\bgh[pousr]_\w{20,}/, 'a key or a token'],
  [/\b01[016789][- ]?\d{3,4}[- ]?\d{4}\b/, 'a phone number'],
];

// One deploy per line, so that a change shows as one line.
const write = (deploys, format) => '{\n'
  + `  "about": ${JSON.stringify(ABOUT)},\n  "format": ${format},\n`
  + `  "deploys": [${deploys.length ? `\n${deploys.map(d => `    ${JSON.stringify(d)}`).join(',\n')}\n  ` : ''}]\n}\n`;

function problemsOf(d, rules) {
  const bad = rules.deployProblems(d);
  if (bad.length) return bad;
  const known = updateNumbers(read(UPDATES));
  for (const n of d.db) if (!known.includes(n)) bad.push(`there is no database update ${n}`);
  for (const text of [d.title, ...d.items].flatMap(t => [t.ko, t.en])) {
    for (const [re, what] of SECRET) if (re.test(text)) bad.push(`"${text.slice(0, 40)}…" looks as if it had ${what} in it`);
  }
  return bad;
}

// Updates that the live site does not have yet, but the sentences do not mention.
function forgotten(d) {
  let live;
  try { live = updateNumbers(execFileSync('git', ['-C', root, 'show', `origin/main:${UPDATES}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return []; }
  return updateNumbers(read(UPDATES)).filter(n => !live.includes(n) && !d.db.includes(n));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || (args[0].startsWith('-') && args[0] !== '--check')) {
    console.error('usage: node tools/deploy-note.js <sentences.json> | --check');
    return 2;
  }
  const rules = await import(pathToFileURL(path.join(root, 'supabase/functions/push/deploy.mjs')).href);
  let deploys;
  try { deploys = rules.readDeploys(read(LIST)); } catch (e) { console.error(`deploy-note: ${LIST}: ${e.message}`); return 1; }
  if (args[0] === '--check') {
    const bad = deploys.length ? problemsOf(deploys[0], rules) : [];
    for (const b of bad) console.error(`deploy-note: ${LIST}, the newest: ${b}`);
    if (!bad.length) console.log(`deploy-note: ${LIST} is in order, ${deploys.length} deploys${deploys.length ? `, the newest ${deploys[0].id}` : ''}`);
    return bad.length ? 1 : 0;
  }

  let said;
  try { said = JSON.parse(fs.readFileSync(path.resolve(args[0]), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.error(`deploy-note: ${args[0]}: ${e.message}`); return 1; }
  if (!said || typeof said !== 'object' || Array.isArray(said)) { console.error(`deploy-note: ${args[0]}: is not an object`); return 1; }
  const odd = Object.keys(said).filter(k => !['title', 'items', 'db'].includes(k));
  if (odd.length) { console.error(`deploy-note: ${args[0]}: does not know "${odd[0]}" (title, items, db)`); return 1; }
  const now = new Date(Math.floor(Date.now() / 1000) * 1000), pick = t => ({ ko: t?.ko, en: t?.en });
  const d = {
    id: rules.deployId(now), at: now.toISOString().replace('.000Z', 'Z'), title: pick(said.title),
    items: Array.isArray(said.items) ? said.items.map(i => ({ kind: i?.kind, ...pick(i) })) : said.items,
    db: Array.isArray(said.db) ? [...said.db].sort() : said.db === undefined ? [] : said.db,
  };
  const bad = problemsOf(d, rules);
  const top = deploys[0];
  if (top && d.id <= top.id) bad.push(`the newest deploy is from ${top.id}, later than this computer's clock`);
  if (top && JSON.stringify([d.title, d.items, d.db]) === JSON.stringify([top.title, top.items, top.db])) bad.push(`the same has been written down already, as ${top.id}`);
  if (bad.length) { for (const b of bad) console.error(`deploy-note: ${b}`); return 1; }

  const text = write([d, ...deploys].slice(0, rules.KEEP), rules.FORMAT);
  rules.readDeploys(text); // what the Edge Function will accept
  fs.writeFileSync(path.join(root, LIST), text);
  for (const n of forgotten(d)) console.error(`deploy-note: warning: database update ${n} is not on the live site yet, and "db" does not mention it`);
  for (const l of ['ko', 'en']) { const w = rules.deployWords(d, l); console.log(`${l}  ${w.title}\n    ${w.body}`); }
  console.log(d.id);
  return 0;
}

main().then(code => { process.exitCode = code; }, e => { console.error('deploy-note:', e.message); process.exitCode = 1; });
