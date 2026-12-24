// Reads one database update (supabase/updates/NNNN_name.sql): what its header
// says, which statements it is made of, what in it cannot be applied and what
// in it cannot be undone.
//
// Shared by the Edge Function next to it (index.ts, Deno), which applies the
// file, and by tools/db-updates.js (Node), which makes the list and is run by
// the pre-commit hook — so both refuse the same things. Plain JavaScript and
// no imports, because it has to run in both.
//
// This is not a SQL parser. It only has to know where a statement ends and
// which words stand outside strings and comments. The Edge Function sends the
// statements one at a time in a form in which Postgres accepts exactly one
// (extended protocol), so a mistake made here ends in an error and a rollback,
// never in half a file.

/** The list of the site (supabase/updates/index.json) is written in this format. */
export const LIST_FORMAT = 1;

export const NAME_RE = /^[a-z][a-z0-9_]{0,59}$/;
export const SHA_RE = /^[0-9a-f]{64}$/;

export const pad = number => String(number).padStart(4, '0');
export const updateFile = (number, name) => `${pad(number)}_${name}.sql`;

/** The one form a file is hashed, read and run in. Git hands out LF or CRLF
 *  depending on the computer; the deployed copy has LF. */
export function normalizeSql(text) {
  return String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

const HEADER_KEYS = ['area', 'ko', 'en', 'irreversible'];

/** The "-- key: value" lines of the comment the file begins with. */
function readHeader(text, problems) {
  const header = {};
  const lines = text.split('\n');
  for (let i = 0; i < lines.length && lines[i].startsWith('--'); i++) {
    const m = /^--\s*(area|ko|en|irreversible)\s*:\s*(.*?)\s*$/.exec(lines[i]);
    if (!m) continue;
    if (m[1] in header) problems.push({ line: i + 1, what: `"${m[1]}:" is given twice` });
    header[m[1]] = m[2];
  }
  // irreversible as well, always: losses() below does not see what a function
  // deletes or an update overwrites. Whoever wrote the file has to say.
  for (const key of HEADER_KEYS)
    if (!header[key]) problems.push({ line: 1, what: `the header has no "-- ${key}: ${key === 'irreversible' ? 'yes or no' : '…'}" line` });
  if (header.irreversible) {
    // "no (only a temporary table)" — whatever follows the word is a remark.
    const m = /^(yes|no)(?![\w-])/.exec(header.irreversible);
    if (m) header.irreversible = m[1] === 'yes';
    else { problems.push({ line: 1, what: '"-- irreversible:" must be yes or no' }); delete header.irreversible; }
  } else delete header.irreversible;
  return header;
}

const SPACE = /[ \t\n\r\f\v]/; // a wide or non-breaking space is part of a word for Postgres
const WORD_START = /[A-Za-z_\u0080-\uFFFF]/;
const WORD = /[\w$\u0080-\uFFFF]/;

/** Splits SQL into tokens. Comments are dropped; strings keep their content,
 *  so that the body of a DO block can be looked into. */
function tokenize(text, onProblem = () => {}) {
  const tokens = [];
  const n = text.length;
  let i = 0;
  const push = (type, start, value) => tokens.push({ type, start, end: i, value });
  // A quoted run from i (the opening quote) on; "" / '' stand for the quote.
  const quoted = (quote, backslash, start) => {
    let value = '';
    i++;
    while (i < n) {
      const c = text[i];
      if (backslash && c === '\\') { value += text.slice(i, i + 2); i += 2; continue; }
      if (c === quote) {
        if (text[i + 1] === quote) { value += quote; i += 2; continue; }
        i++;
        return value;
      }
      value += c; i++;
    }
    onProblem(start, quote === '"' ? 'a quoted name is never closed' : 'a string is never closed');
    return value;
  };
  while (i < n) {
    const c = text[i], start = i;
    if (SPACE.test(c)) { i++; continue; }
    if (c === '-' && text[i + 1] === '-') { while (i < n && text[i] !== '\n') i++; continue; }
    if (c === '/' && text[i + 1] === '*') { // these nest in Postgres
      let depth = 0;
      do {
        if (text[i] === '/' && text[i + 1] === '*') { depth++; i += 2; }
        else if (text[i] === '*' && text[i + 1] === '/') { depth--; i += 2; }
        else i++;
      } while (depth && i < n);
      if (depth) onProblem(start, 'a comment is never closed');
      continue;
    }
    if (c === "'") { const v = quoted("'", false, start); push('string', start, v); continue; }
    if (c === '"') { const v = quoted('"', false, start); push('name', start, v); continue; }
    if (c === '$') {
      const m = /^\$([A-Za-z_\u0080-\uFFFF][\w\u0080-\uFFFF]*)?\$/.exec(text.slice(i, i + 80));
      if (m) {
        const close = text.indexOf(m[0], i + m[0].length);
        const from = i + m[0].length;
        if (close < 0) { onProblem(start, `${m[0]} is never closed`); i = n; push('string', start, text.slice(from)); continue; }
        i = close + m[0].length;
        push('string', start, text.slice(from, close));
        continue;
      }
      i++; push('mark', start, c); continue;
    }
    if (WORD_START.test(c)) {
      while (i < n && WORD.test(text[i])) i++;
      const word = text.slice(start, i).toLowerCase();
      // E'…' is the only kind in which a backslash escapes the quote.
      if (text[i] === "'" && /^(?:e|b|x|n)$/.test(word)) { const v = quoted("'", word === 'e', start); push('string', start, v); continue; }
      push('word', start, word);
      continue;
    }
    if (/[0-9]/.test(c)) { while (i < n && /[\w.]/.test(text[i])) i++; push('number', start, text.slice(start, i)); continue; }
    i++;
    push('mark', start, c);
  }
  return tokens;
}

const word = t => (t && t.type === 'word' ? t.value : '');

/** The statements of a file: { text, line, tokens }, without what separates them. */
function split(text, tokens) {
  const lineAt = lineCounter(text);
  const out = [];
  let from = 0, depth = 0;
  for (let i = 0; i <= tokens.length; i++) {
    const t = tokens[i];
    if (t && t.type === 'mark') {
      if (t.value === '(') depth++;
      else if (t.value === ')') depth = Math.max(0, depth - 1);
    }
    if (t && !(t.type === 'mark' && t.value === ';' && depth === 0)) continue;
    if (i > from) {
      const mine = tokens.slice(from, i);
      out.push({ text: text.slice(mine[0].start, mine[mine.length - 1].end), line: lineAt(mine[0].start), tokens: mine });
    }
    from = i + 1;
  }
  return out;
}

function lineCounter(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return at => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= at) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

const TRANSACTION = 'the file is applied as one transaction, which it must not begin or end itself';
const OUTSIDE = 'cannot run inside a transaction';
const SESSION = 'would outlive the file (use "set local")';

/** Why this statement cannot be part of an update, or ''. */
function refusal(tokens) {
  const a = word(tokens[0]), b = word(tokens[1]);
  const has = w => tokens.some(t => word(t) === w);
  if (['begin', 'commit', 'end', 'rollback', 'abort', 'savepoint', 'release'].includes(a)) return `"${a}": ${TRANSACTION}`;
  if ((a === 'start' || a === 'prepare') && b === 'transaction') return `"${a} transaction": ${TRANSACTION}`;
  if (a === 'vacuum') return `"${a}" ${OUTSIDE}`;
  if (['create', 'drop', 'reindex', 'alter'].includes(a) && has('concurrently')) return `"${a} … concurrently" ${OUTSIDE}`;
  if (['create', 'drop'].includes(a) && ['database', 'tablespace'].includes(b)) return `"${a} ${b}" ${OUTSIDE}`;
  if (a === 'alter' && b === 'system') return `"alter system" ${OUTSIDE}`;
  if (a === 'reindex' && ['database', 'system', 'schema'].some(has)) return `"reindex" of more than a table ${OUTSIDE}`;
  if (a === 'set' && b !== 'local' && b !== 'constraints') return `"set ${b}" ${SESSION}`;
  if (a === 'reset' || a === 'discard') return `"${a}" ${SESSION}`;
  if (a === 'copy' && (has('stdin') || has('stdout'))) return '"copy" from or to the client is not possible here';
  if (a === 'create' && tokens.some((t, i) => word(t) === 'begin' && word(tokens[i + 1]) === 'atomic')) return '"begin atomic" is not supported: write the body between $$ and $$';
  if (!a && tokens[0].value === '\\') return 'psql commands do not work here';
  return '';
}

// After "alter table … drop": not a column.
const DROP_HARMLESS = new Set(['constraint', 'default', 'not', 'identity', 'expression']);
const DROP_LOSES = new Set(['table', 'schema', 'type', 'domain', 'owned', 'extension', 'foreign']);

/** What a run of tokens removes for good: tables, columns, rows. It may be a
 *  piece of a statement that a DO block puts together ('truncate ' || t). */
function losses(tokens, into) {
  let altering = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'mark' && t.value === ';') altering = false;
    if (t.type !== 'word') continue;
    const next = word(tokens[i + 1]), after = tokens[i + 1];
    if (t.value === 'alter') altering = ['table', 'foreign', 'type'].includes(next);
    else if (t.value === 'delete' && next === 'from') into('delete from', t);
    else if (t.value === 'truncate' && next !== 'on' && !(after && after.type === 'mark' && after.value === ',')) into('truncate', t);
    else if (t.value === 'drop' && !altering && DROP_LOSES.has(next)) into(`drop ${next}`, t);
    else if (t.value === 'drop' && next === 'column') into('drop column', t);
    else if (t.value === 'drop' && altering && after && !DROP_HARMLESS.has(next) && after.type !== 'mark') into('drop column', t);
  }
  const merge = tokens.find((t, i) => word(t) === 'merge' && word(tokens[i + 1]) === 'into');
  if (merge && tokens.some((t, i) => word(t) === 'then' && word(tokens[i + 1]) === 'delete')) into('merge … delete', merge);
}

/**
 * Reads an update.
 *   header      { area, ko, en, irreversible } — true or false; what is missing is among the problems
 *   statements  [{ text, line }] in the order they are to be run
 *   problems    [{ line, what }] — the file must not be applied
 *   losses      [{ line, what }] — removes a table, a column or rows as it is applied
 */
export function readUpdate(source) {
  const text = normalizeSql(source);
  const problems = [];
  const lineAt = lineCounter(text);
  const header = readHeader(text, problems);
  const tokens = tokenize(text, (at, what) => problems.push({ line: lineAt(at), what }));
  const statements = split(text, tokens);
  const lost = [];
  if (!statements.length) problems.push({ line: 1, what: 'there is no statement in the file' });
  for (const s of statements) {
    const why = refusal(s.tokens);
    if (why) {
      problems.push({ line: s.line, what: why });
      if (why.startsWith('"begin atomic"')) break; // its body was cut at the first ";"
    }
    const first = word(s.tokens[0]);
    if (first === 'do') {
      // Runs now, unlike the body of a function. What it builds as text and
      // executes is looked at as well, one level deep.
      for (const body of s.tokens.filter(t => t.type === 'string')) {
        const inner = tokenize(body.value);
        const base = lineAt(body.start);
        const lineIn = lineCounter(body.value);
        const add = what => lost.push({ line: s.line, what: `${what} (in a DO block)` });
        losses(inner, (what, t) => lost.push({ line: base + lineIn(t.start) - 1, what: `${what} (in a DO block)` }));
        for (const str of inner.filter(t => t.type === 'string')) losses(tokenize(str.value), add);
      }
    } else if (!['create', 'comment', 'grant', 'revoke'].includes(first)) {
      losses(s.tokens, (what, t) => lost.push({ line: lineAt(t.start), what }));
    }
  }
  return { text, header, statements: statements.map(({ text, line }) => ({ text, line })), problems, losses: lost };
}

/** The line of the file a Postgres error points at: `position` counts the
 *  characters (not UTF-16 units) of the statement from 1. */
export function lineOfError(statement, position) {
  const at = Number(position);
  if (!Number.isInteger(at) || at < 1) return statement.line;
  let line = statement.line, k = 1;
  for (const ch of statement.text) { if (k++ >= at) break; if (ch === '\n') line++; }
  return line;
}

/**
 * Checks the list of the site and returns its updates, or throws. The list is
 * data from the network for the Edge Function: every name that goes into an
 * address is matched here, and nothing else of it is used to build one.
 */
export function readList(json) {
  const bad = what => { throw new Error(`the list of updates is not valid: ${what}`); };
  if (!json || typeof json !== 'object') bad('not an object');
  if (json.format !== LIST_FORMAT) bad(`format ${JSON.stringify(json.format)}`);
  if (!Array.isArray(json.updates)) bad('no updates');
  json.updates.forEach((u, i) => {
    if (!u || u.number !== i + 1) bad(`entry ${i + 1} has number ${u && u.number}`);
    if (typeof u.name !== 'string' || !NAME_RE.test(u.name)) bad(`name of ${pad(u.number)}`);
    if (u.before === true) return;
    if (typeof u.sha256 !== 'string' || !SHA_RE.test(u.sha256)) bad(`sha256 of ${pad(u.number)}`);
    if (typeof u.irreversible !== 'boolean') bad(`irreversible of ${pad(u.number)}`);
  });
  return json.updates;
}
