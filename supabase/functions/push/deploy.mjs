// What the record of deploys (supabase/deploys/index.json) may look like, and
// the words a deploy is told to the admins in. Shared by the Edge Function
// "push", which tells them (index.ts), and by tools/deploy-note.js, which writes
// the record and shows the words before anything is deployed. Plain JavaScript,
// nothing imported: Deno and Node both run it as it is.
//
//   { format, deploys: [{                        newest first, KEEP of them
//       id: "20261228-153000",                   when it was written, in Korea
//       at: "2026-12-28T06:30:00Z",              the same, as a time
//       title: { ko, en },
//       items: [{ kind: "feat" | "fix" | "chore", ko, en }],
//       db: ["0126"]                             updates to be applied afterwards
//   }] }

export const FORMAT = 1;
export const KEEP = 50;
export const KINDS = ["feat", "fix", "chore"];
export const MAX = { title: 60, item: 160, items: 40, db: 20 };

export const isDeployId = (id) => typeof id === "string" && /^\d{8}-\d{6}$/.test(id);
export const deployId = (at) => new Date(at.getTime() + 9 * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");

// One line of ordinary text. No < or >: nothing here is ever markup.
const isText = (v, max) => typeof v === "string" && v.trim() === v && v !== "" && [...v].length <= max
  && !/[\p{Cc}\p{Cs}\u2028\u2029<>]/u.test(v);
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** What is wrong with a deploy, in English, or []. */
export function deployProblems(d) {
  if (!isObject(d)) return ["is not an object"];
  const bad = [];
  const both = (v, max, what) => {
    for (const l of ["ko", "en"]) if (!isObject(v) || !isText(v[l], max)) bad.push(`${what}.${l} must be one line of 1 to ${max} characters, without < and >`);
  };
  const at = typeof d.at === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(d.at) ? new Date(d.at) : null;
  if (!at || isNaN(at.getTime())) bad.push("at must be a time like 2026-12-28T06:30:00Z");
  else if (d.id !== deployId(at)) bad.push(`id must be ${deployId(at)}, the time of "at" in Korea`);
  both(d.title, MAX.title, "title");
  if (!Array.isArray(d.items) || !d.items.length || d.items.length > MAX.items) bad.push(`items must be a list of 1 to ${MAX.items}`);
  else d.items.forEach((item, i) => {
    if (!isObject(item) || !KINDS.includes(item.kind)) bad.push(`items[${i}].kind must be one of ${KINDS.join(", ")}`);
    both(item, MAX.item, `items[${i}]`);
  });
  if (!Array.isArray(d.db) || d.db.length > MAX.db || !d.db.every((n, i) => typeof n === "string" && /^\d{4}$/.test(n) && (i === 0 || n > d.db[i - 1]))) {
    bad.push(`db must be a list of at most ${MAX.db} numbers like "0126", each once and in order (or [])`);
  }
  return bad;
}

/** The deploys in the text of the file. Throws if there is anything wrong with it. */
export function readDeploys(text) {
  const list = JSON.parse(text);
  if (!isObject(list) || list.format !== FORMAT || !Array.isArray(list.deploys)) throw new Error(`not a list of deploys (format ${FORMAT})`);
  if (list.deploys.length > KEEP) throw new Error(`more than ${KEEP} deploys`);
  list.deploys.forEach((d, i) => {
    const bad = deployProblems(d);
    if (bad.length) throw new Error(`deploy ${i + 1}: ${bad[0]}`);
    if (i && d.id >= list.deploys[i - 1].id) throw new Error(`deploy ${i + 1}: must be older than the one before it`);
  });
  return list.deploys;
}

// ── The words ──
// A phone that is locked shows one line of the title and four of the body
// (iPhone; Android one line, all of it when it is pulled open). Four lines hold
// about 84 Hangul; BODY leaves room for words that are not broken at the end of
// a line. Measured in Hangul, Latin letters and digits being about half as wide.
export const BODY = 72;
export const width = (text) => [...text].reduce((w, c) => w + (c >= "\u1100" ? 1 : /[A-Z@%&mwMW]/.test(c) ? 0.72 : 0.54), 0);
function clip(text, max) {
  if (width(text) <= max) return text;
  let out = "";
  for (const c of text) { if (width(out + c) > max - 1) break; out += c; }
  return out.replace(/[\s,.:;·—-]+$/, "") + "…";
}

const WORDS = {
  ko: {
    title: (n) => `배포 완료 · 변경 ${n}건`,
    db: (numbers) => `DB 업데이트 ${numbers} 적용 필요`,
    numbers: (db) => db.length < 3 ? db.join("·") : `${db[0]} 외 ${db.length - 1}개`,
    more: (n) => ` 외 ${n}건`,
  },
  en: {
    title: (n) => `Deployed · ${n} ${n === 1 ? "change" : "changes"}`,
    db: (numbers) => `Apply DB update ${numbers}`,
    numbers: (db) => db.length < 3 ? db.join(" and ") : `${db[0]} and ${db.length - 1} more`,
    more: (n) => ` · ${n} more`,
  },
};

/** { title, body } of the notification: first what is still to be done, then the
 *  headline, then as many of the changes as there is room for, new things first. */
export function deployWords(d, lang) {
  const l = lang === "en" ? "en" : "ko", w = WORDS[l];
  const headline = clip(d.title[l], 34);
  let body = (d.db.length ? `${w.db(w.numbers(d.db))} · ` : "") + headline;
  const changes = KINDS.flatMap((k) => d.items.filter((i) => i.kind === k)).map((i) => i[l]).filter((t) => t !== d.title[l]);
  for (let i = 0; i < changes.length; i++) {
    const left = changes.length - i, sep = i ? " · " : ": ";
    const room = BODY - width(body + sep) - (left > 1 ? width(w.more(left - 1)) : 0);
    if (width(changes[i]) <= room) { body += sep + changes[i]; continue; }
    // The first one is worth cutting short; after that a number says it better.
    if (i === 0 && room >= 12) { body += sep + clip(changes[0], room); if (left > 1) body += w.more(left - 1); }
    else body += w.more(left);
    break;
  }
  return { title: w.title(d.items.length), body };
}
