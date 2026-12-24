// Supabase Edge Function "db-update" — applies one database update of the
// deployed site (supabase/updates/NNNN_name.sql) when an admin presses
// "Apply" on /{lang}/admin → "DB updates" (js/admin-db.js).
//
// Deploy:  npx supabase functions deploy db-update --use-api --no-verify-jwt --project-ref kzvheplmtzjmzcxjkxub
//          (from the root of the repository; --use-api: without Docker)
// Secrets: none to set. SUPABASE_URL, SUPABASE_DB_URL and the API keys are
//          provided by the platform; SITE_URL only for a site at another address.
// Before:  supabase/supabase_db_updates.sql has to be run once (the record).
//
// WHAT A CALLER CAN DO. The request holds a number and nothing else. There
// is no way to send SQL, a file name or an address: the text that is run is
// always the one the live site has under that number, so even somebody who
// got hold of an admin account can only apply what is already deployed. It
// is read from SITE_URL and nowhere else, and only if its sha256 is the one
// in the site's list — while a deploy is under way the new list and an old
// file can be served side by side (CLAUDE.md §12).
//
// WHO. The token is checked here, with the Auth server, and then
// profiles.is_admin; only after that is the database connected to. That is
// why --no-verify-jwt is no hole. It is needed: the page asks without a token
// whether this function has been deployed at all, and the check at the
// gateway depends on how the project signs its tokens.
//
// ONE FILE, ONE TRANSACTION. The statements, the row in db_updates and the
// one in admin_audit_log are committed together or not at all. Updates run in
// the order of their numbers, one at a time (an advisory lock), never twice.
// Every statement is sent on its own in the extended protocol, in which
// Postgres accepts exactly one: whatever sql.mjs might read wrongly ends in
// an error and a rollback. "commit" and the like are refused before that.
//
// WHAT COMES BACK. JSON { ok, … } or { ok: false, reason, … }; the page has
// the words for every reason. The text of a Postgres error is passed on, that
// of a failed connection never: it would hold the address of the database.
//
// This file is inside supabase/, which functions/supabase/[[path]].js serves
// as 404 — it is never reachable on weavo.art (CLAUDE.md §3).

import { Buffer } from "node:buffer";
import { Duplex } from "node:stream";
import postgres from "npm:postgres@3.4.11";
import { LIST_FORMAT, lineOfError, pad, readList, readUpdate, updateFile } from "./sql.mjs";

const SITE_URL = new URL(Deno.env.get("SITE_URL") || "https://weavo.art").origin;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const DB_URL = Deno.env.get("SUPABASE_DB_URL") ?? "";

// These only open the API gateway; what may be read is decided by the token.
// New keys first: the old anon key can be switched off in the dashboard.
const API_KEYS = (() => {
  let keys: unknown[] = [];
  try { keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}")); } catch { /* not in this form */ }
  return [...keys, Deno.env.get("SUPABASE_ANON_KEY")].filter((k): k is string => typeof k === "string" && k !== "");
})();

// A request has to be answered within 150 seconds, or the gateway does it.
const WHOLE_REQUEST_MS = 120_000;
// Waiting for a table that visitors are using holds up everybody behind it.
const LOCK_WAIT_MS = 8_000;
// If this function is stopped halfway, Postgres clears up after so long.
const ABANDONED_MS = 20_000;
const MAX_LIST = 1_000_000, MAX_SQL = 1_000_000; // bytes; MAX_FILE in tools/db-updates.js
// admin_db_updates() looks for this lock to say "running" (supabase_db_updates.sql §2).
const LOCK = [20261224, 1] as const;

/** Ends the request with { ok: false, reason, … }. */
class Stop extends Error {
  constructor(readonly status: number, readonly reason: string, readonly more: Record<string, unknown> = {}) { super(reason); }
}

type Admin = { id: string; name: string | null };
type Statement = { text: string; line: number };
type Update = { number: number; name: string; before?: boolean; sha256: string };

// ---------- who is asking ----------
async function api(path: string, token: string): Promise<{ status: number; body: any }> {
  let answer = { status: 0, body: null as any };
  for (const apikey of API_KEYS) {
    try {
      const res = await fetch(SUPABASE_URL + path, {
        headers: { apikey, authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(10_000),
      });
      answer = { status: res.status, body: await res.json().catch(() => null) };
    } catch { answer = { status: 0, body: null }; }
    if (answer.status !== 401) break; // 401 is also the answer to a key that has been switched off
  }
  return answer;
}

async function adminOf(req: Request): Promise<string> {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new Stop(401, "signed_out");
  // Asking the Auth server also catches a session that has been signed out
  // and an account that has been banned, which the signature alone does not.
  const user = await api("/auth/v1/user", token);
  if (user.status === 0 || user.status >= 500) throw new Stop(502, "auth");
  const id = user.status === 200 ? String(user.body?.id ?? "") : "";
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Stop(401, "signed_out");
  const rows = await api(`/rest/v1/profiles?id=eq.${id}&select=is_admin`, token);
  if (rows.status !== 200) throw new Stop(502, "auth");
  if (!Array.isArray(rows.body) || rows.body.length !== 1 || rows.body[0].is_admin !== true) throw new Stop(403, "not_admin");
  return id;
}

// ---------- what is to be applied ----------
async function fromSite(file: string, max: number): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${SITE_URL}/db-updates/${file}`, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  } catch { throw new Stop(502, "site", { status: 0 }); }
  const bytes = res.status === 200 ? new Uint8Array(await res.arrayBuffer().catch(() => new ArrayBuffer(0))) : null;
  if (!bytes || !bytes.length || bytes.length > max) {
    if (!bytes) await res.body?.cancel().catch(() => {});
    throw new Stop(502, "site", { status: res.status });
  }
  return new TextDecoder().decode(bytes);
}

async function updateFromSite(number: number): Promise<{ update: Update; earlier: Update[]; statements: Statement[] }> {
  let updates: Update[];
  const list = await fromSite("index.json", MAX_LIST);
  try { updates = readList(JSON.parse(list)); } catch (e) {
    console.error("db-update:", e instanceof SyntaxError ? "the list of the site is not JSON" : (e as Error).message);
    throw new Stop(502, "list");
  }
  const update = updates[number - 1];
  if (!update) throw new Stop(404, "unknown");
  if (update.before) throw new Stop(409, "before");
  let source: string;
  try { source = await fromSite(updateFile(update.number, update.name), MAX_SQL); } catch (e) {
    // The list knows a file that is not there (yet): a deploy is under way.
    if (e instanceof Stop && e.more.status === 404) throw new Stop(409, "mismatch");
    throw e;
  }
  const read = readUpdate(source);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(read.text));
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (sha256 !== update.sha256) throw new Stop(409, "mismatch");
  // The commit hook has refused these already; this is for a list that came
  // about without it.
  const problem = read.problems[0];
  if (problem) throw new Stop(422, "refused", { line: problem.line, what: problem.what });
  if ((read.header.irreversible === true) !== (update as { irreversible?: boolean }).irreversible) throw new Stop(409, "mismatch");
  return { update, earlier: updates.slice(0, number - 1), statements: read.statements };
}

// ---------- the database ----------
/** What may leave this function of an error: nothing that opens a door. */
const SECRETS = (() => {
  const found = [DB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), Deno.env.get("SUPABASE_SECRET_KEYS")];
  try {
    const u = new URL(DB_URL);
    found.push(u.password, decodeURIComponent(u.password), u.hostname);
    for (const k of Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))) found.push(String(k));
  } catch { /* nothing to find then */ }
  return found.filter((s): s is string => !!s && s.length > 5).sort((a, b) => b.length - a.length);
})();
function harmless(text: unknown, max = 1000): string | undefined {
  if (typeof text !== "string" || !text) return undefined;
  let out = text;
  for (const s of SECRETS) out = out.split(s).join("***");
  return out.replace(/\bpostgres(?:ql)?:\/\/\S+/gi, "***").slice(0, max);
}

const isPostgres = (e: any): boolean => e?.name === "PostgresError" && /^[0-9A-Z]{5}$/.test(String(e.code));
/** Postgres saying goodbye (a restart, somebody ending the connection): not the fault of the file. */
const isGoodbye = (e: any): boolean => /^(?:08...|57P..|25P03)$/.test(String(e.code));

/** { ok: false, reason: "sql" | "locked" | "timeout", error } for the page. */
function failed(e: any, statement?: Statement): Stop {
  // 40P01, a deadlock: visitors were using the same tables in another order. Nothing is wrong with the file.
  const reason = ["55P03", "40P01", "40001"].includes(e.code) ? "locked" : e.code === "57014" ? "timeout" : "sql";
  return new Stop(422, reason, {
    error: {
      code: e.code,
      message: harmless(e.message),
      hint: harmless(e.hint),
      // "Failing row contains (…)" is the content of a whole row, of a member
      // perhaps. "Key (x)=(y) already exists." is what one needs to know.
      detail: /^Failing row contains/i.test(String(e.detail)) ? undefined : harmless(e.detail),
      line: statement && lineOfError(statement, e.position),
    },
  });
}

/** What postgres.js talks through: a connection that is encrypted if at all
 *  possible. Left to itself it would not encrypt, and told to, it goes by way
 *  of node:tls, which never answers in Deno 2.1, the version the hosted
 *  functions run on. Deno's own TLS does, and checks the certificate against
 *  what Supabase has set up there. If the server offers no TLS, or a
 *  certificate that cannot be checked, what remains is the plain connection
 *  of the examples in Supabase's documentation. */
async function dial({ host, port }: { host: string[]; port: number[] }): Promise<Duplex> {
  const address = { hostname: host[0], port: port[0] };
  let conn: Deno.Conn = await Deno.connect(address);
  try {
    await conn.write(Uint8Array.of(0, 0, 0, 8, 4, 210, 22, 47)); // SSLRequest
    const reply = new Uint8Array(1);
    await conn.read(reply);
    if (reply[0] === 83) { // "S": go ahead
      const tls = await Deno.startTls(conn as Deno.TcpConn, { hostname: address.hostname });
      conn = tls;
      await tls.handshake();
    }
  } catch {
    try { conn.close(); } catch { /* closed already */ }
    conn = await Deno.connect(address);
  }
  const chunk = new Uint8Array(65536);
  const stream: Duplex = new Duplex({
    allowHalfOpen: false,
    read() {
      conn.read(chunk).then((n) => stream.push(n === null ? null : Buffer.from(chunk.subarray(0, n))), (e) => stream.destroy(e));
    },
    write(data: Uint8Array, _encoding, done) {
      (async () => { for (let at = 0; at < data.length;) at += await conn.write(data.subarray(at)); })().then(() => done(), done);
    },
    final(done) { done(); stream.destroy(); },
    destroy(error, done) { try { conn.close(); } catch { /* closed already */ } done(error); },
  });
  // postgres.js asks this before it says goodbye.
  Object.defineProperty(stream, "readyState", { get: () => (stream.destroyed ? "closed" : "open") });
  return stream;
}

async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("too late")), ms); })]);
  } finally { clearTimeout(timer); }
}

/** `lost` says that this connection, not an earlier attempt, has been closed. */
async function connect(): Promise<{ sql: any; lost: boolean }> {
  const options = {
    max: 1, prepare: false, fetch_types: false, connect_timeout: 8,
    onnotice: () => {}, connection: { application_name: "weavo db-update" },
  };
  let last: any;
  // Should the first way fail, once more exactly as in Supabase's documentation.
  for (const way of [{ socket: dial, ssl: false }, {}]) {
    const link = { sql: undefined as any, lost: false };
    try {
      link.sql = postgres(DB_URL, { ...options, ...way, onclose: () => { link.lost = true; } } as any);
      await within(9_000, link.sql`select 1`);
      return link;
    } catch (e) {
      last = e;
      link.sql?.end({ timeout: 0 }).catch(() => {});
      if (isPostgres(e) && last.code !== "28000") break; // it was reached, and said no
    }
  }
  console.error("db-update: no connection to the database,", /^\w{1,40}$/.test(String(last?.code)) ? last.code : "no code");
  throw new Stop(502, "db");
}

async function apply(adminId: string, { update, earlier, statements }: Awaited<ReturnType<typeof updateFromSite>>, deadline: number) {
  let committing = false;
  const link = await connect(), { sql } = link;
  // For a database that no longer answers at all.
  const alarm = setTimeout(() => { sql.end({ timeout: 0 }).catch(() => {}); }, Math.max(1000, deadline + 10_000 - Date.now()));

  async function work(tx: any) {
    // What is left of the time is told to Postgres again now and then, not
    // before every statement: each time is one more trip to the database.
    let told = Infinity;
    const limit = async () => {
      if (link.lost) throw new Error("the connection is gone");
      const left = deadline - Date.now();
      if (left < 1000) throw new Stop(422, "timeout");
      if (told - left < 3000) return;
      await tx`select pg_catalog.set_config('statement_timeout', ${String(left)}, true)`;
      told = left;
    };
    // search_path: as in the SQL editor, whatever the connection came with.
    await tx`select pg_catalog.set_config('lock_timeout', ${String(LOCK_WAIT_MS)}, true),
                    pg_catalog.set_config('idle_in_transaction_session_timeout', ${String(ABANDONED_MS)}, true),
                    pg_catalog.set_config('search_path', '"$user", public, extensions', true)`;
    await limit();

    // One at a time. Whoever comes second is told so instead of waiting.
    const [lock] = await tx`select pg_catalog.pg_try_advisory_xact_lock(${LOCK[0]}::int, ${LOCK[1]}::int) as mine,
                                   pg_catalog.to_regclass('public.db_updates') is not null as ready`;
    if (!lock.mine) throw new Stop(409, "busy");
    if (!lock.ready) throw new Stop(503, "not_ready");
    const [admin]: Admin[] = await tx`
      select p.id::text as id, coalesce(p.username, p.name) as name from public.profiles p where p.id = ${adminId}::uuid and p.is_admin`;
    if (!admin) throw new Stop(403, "not_admin");

    // In order: everything before it applied, nothing after it.
    const done = new Set<number>((await tx`select u.number from public.db_updates u`).map((r: any) => r.number));
    if (done.has(update.number)) throw new Stop(409, "already");
    const missing = earlier.find((u) => !done.has(u.number));
    if (missing) throw new Stop(409, missing.before ? "not_registered" : "out_of_order", { number: missing.number });
    const later = [...done].filter((n) => n > update.number).sort((a, b) => a - b)[0];
    if (later) throw new Stop(409, "later_applied", { number: later });

    const [{ xid }] = await tx`select pg_catalog.pg_current_xact_id()::text as xid`;
    const began = Date.now();
    for (const statement of statements) {
      await limit();
      try { await tx.unsafe(statement.text, [], { prepare: false, simple: false }); } catch (e) {
        throw isPostgres(e) && !isGoodbye(e) ? failed(e, statement) : e;
      }
      if (/statement_timeout/i.test(statement.text)) told = Infinity; // the file has its own idea of it
    }
    await limit();
    const [{ same }] = await tx`select pg_catalog.pg_current_xact_id()::text = ${xid}::text as same`;
    if (!same) throw new Stop(500, "transaction"); // cannot happen, see the header

    const ms = Date.now() - began;
    const [row] = await tx`
      insert into public.db_updates (number, name, sha256, applied_at, applied_by, applied_by_name, duration_ms)
      values (${update.number}, ${update.name}, ${update.sha256}, clock_timestamp(), ${admin.id}::uuid, ${admin.name}, ${ms})
      returning applied_at`;
    // What admin_log_action() writes. It goes by auth.uid(), and there is none on this connection.
    await tx`
      insert into public.admin_audit_log (actor_id, actor_name, action, target_type, target_id, detail)
      values (${admin.id}::uuid, ${admin.name}, 'db_update', 'db_update', ${pad(update.number)},
              ${JSON.stringify({ file: `${pad(update.number)}_${update.name}`, duration_ms: ms })}::text::jsonb)`;
    // Sent with the commit: the API learns about new tables and functions.
    await tx`notify pgrst, 'reload schema'`;
    committing = true;
    return { number: update.number, name: update.name, applied_at: row.applied_at, ms };
  }

  try {
    return await sql.begin((tx: any) => work(tx).catch(async (e) => {
      // Told of an error, sql.begin() sends a "rollback" — and trips over a
      // connection that is gone. It knows about that already: leave it there.
      if (link.lost) await new Promise<never>(() => {});
      throw e;
    }));
  } catch (e) {
    if (e instanceof Stop) throw e;
    if (isPostgres(e) && !isGoodbye(e)) throw failed(e); // e.g. a deferred constraint, checked at the commit
    // The connection is gone. Before the commit nothing has happened; if it
    // broke while committing, only the record knows (the page looks).
    console.error("db-update: the connection was lost", committing ? "while committing" : "before the commit");
    throw new Stop(502, committing ? "unclear" : "db");
  } finally {
    clearTimeout(alarm);
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}

// ---------- the request ----------
const CORS = {
  "access-control-allow-origin": SITE_URL,
  "access-control-allow-methods": "GET, POST",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-max-age": "600",
  "vary": "origin",
};
const answer = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function handle(req: Request): Promise<Response> {
  const started = Date.now();
  const origin = req.headers.get("origin");
  if (origin && origin !== SITE_URL) return new Response(JSON.stringify({ ok: false, reason: "origin" }), { status: 403, headers: { "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  // "Are you there?" — asked by the page to say whether this step of the
  // preparation has been done. Tells nothing else and touches nothing.
  if (req.method === "GET") return answer(200, { ok: true, format: LIST_FORMAT });
  if (req.method !== "POST") return answer(405, { ok: false, reason: "bad_request" });

  let number = 0;
  try {
    if (!SUPABASE_URL || !DB_URL || !API_KEYS.length) throw new Stop(500, "config");
    const admin = await adminOf(req);
    const body = await req.text();
    let asked: unknown;
    try { asked = body.length <= 100 ? JSON.parse(body) : null; } catch { asked = null; }
    if (!asked || typeof asked !== "object" || Object.keys(asked).join() !== "number") throw new Stop(400, "bad_request");
    number = (asked as { number: number }).number;
    if (!Number.isInteger(number) || number < 1 || number > 9999) { number = 0; throw new Stop(400, "bad_request"); }

    const done = await apply(admin, await updateFromSite(number), started + WHOLE_REQUEST_MS);
    console.log(`db-update: ${updateFile(done.number, done.name)} applied in ${done.ms} ms`);
    return answer(200, { ok: true, ...done });
  } catch (e) {
    if (e instanceof Stop) {
      const error = e.more.error as { code?: string; line?: number } | undefined;
      console.error(`db-update: ${number ? pad(number) : "request"} not applied, ${e.reason}${error ? ` ${error.code} at line ${error.line ?? "?"}` : ""}`);
      return answer(e.status, { ok: false, reason: e.reason, ...e.more });
    }
    console.error("db-update: unexpected", (e as Error)?.name ?? "error");
    return answer(500, { ok: false, reason: "internal" });
  }
}

Deno.serve(handle);
