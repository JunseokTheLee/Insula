// What the record of deploys (supabase/deploys/index.json) may look like.
// Used by tools/deploy-note.js, which writes it.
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
