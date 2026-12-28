// Hall.folkData — what the people of the village remember of me (js/hall-folk-plan.js, "B"): that we have met, how well we know each
// other, what they have told me and what I answered; and a few things about my cat, my plants and my home that they may speak of. No
// drawing. Needs supabase-client.js, common.js, auth.js, hall-core.js, hall-data.js (who), hall-folk-plan.js; hall-cat-plan.js and
// hall-cat-ways.js if there are cats. Database: supabase/updates/0125_folk.sql.
//
// Nothing here ever keeps a talk waiting or stops it: whatever goes wrong, there is a Mind, and talking goes on.
//
//   load() -> Promise<Mind>     never rejects. Asked for once a visit, then remembered; again for somebody else (signed in, signed out).
//                               An answer that got lost: a Mind all the same, and whoever calls it half a minute later asks again
//   mind                        Mind | null: not loaded yet, or it was somebody else's. As it is now: only to be read
//       Mind { of: { <every key of FOLK>: Bond }, facts: Facts }        as js/hall-folk-plan.js has them, and
//       Bond.met                also true while nobody knows (the answer got lost): better no introduction than a second one to a friend
//       Bond.told               { line key: answer key }: a question is known by the line that asks it
//       facts.cat.nature, .trick, .kind   keys of js/hall-cat-ways.js and js/hall-cat-plan.js; name: to be read out
//       facts.plant.kind        a key of js/hall-plants.js · days: whole days since I watered or planted it, not since it was planted
//       facts.flower.work       the id of the artwork, a number, as in the plan of the rooms. One without a title is not spoken of
//       facts.mail              'letter' (an invitation to an atelier that I have not looked at) | 'present' | 'flower' (on a picture of mine) | null: what waits for me, or has come since Sopo last told me.
//                               A present may have been opened on the way in: "something has come", not "go and open it". Never from whom. It is told once a line whose at.fact speaks of
//                               mail ('mail', 'mail:letter' …) has been handed to talk(): null from then on, until something else comes (js/hall-picnic-plan.js, updates/0129_picnic.sql)
//       facts.guest             nobody is signed in, or signing up is not finished: all the other facts are empty then · fresh: this is
//                               the first week of this account, or of this browser
//   What comes with it for Hall.taleData (js/hall-neighbour-data.js: tales, a favour) is handed on to that.
//   talk(who, line, answer) -> Promise       resolves at once. The Mind knows it immediately. The database hears of a line once: for HOLD ms
//                               it waits for the answer to come along (talk(who, line, null), then talk(who, line, answer)), or until the
//                               next line or the page is left. Keys: A-Z a-z 0-9 _ -, a line 40 at most, an answer 24
//
// GUESTS: this browser alone (localStorage weavo.folk), no request at all. It is theirs and does not go into an account when they sign
// up. With ?mock on a local server js/hall-mock.js answers (H.folkServer) and nothing is written anywhere.
"use strict";
(function (H) {
  const PATIENCE = 12000, AGAIN = 30000, HOLD = 15000;       // ms: an answer that takes longer counts as lost; until it is asked for again; see talk
  const HEARD = 40, TOLD = 30, WEEK = 7, SHELF = 'weavo.folk', LINE = /^[A-Za-z0-9_-]{1,40}$/, ANSWER = /^[A-Za-z0-9_-]{1,24}$/;
  const MAIL = ['letter', 'present', 'flower'];
  const plan = () => H.folkPlan, pause = ms => new Promise(r => setTimeout(r, ms));
  const day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);      // in Korea, where there is no summer time
  const whole = (v, or) => { const n = Number(v); return v != null && Number.isSafeInteger(n) && n >= 0 ? n : or; };
  let kept = null, asking = null;                    // kept: { by, mind, sure, at, box }: box: what a guest's browser keeps, null for a member · asking: { by, p }
  const by = () => me.id || '', known = () => (kept && kept.by === by() ? kept : null);
  H.folkData = { load, talk, get mind() { const k = known(); return k ? k.mind : null; } };

  // ---------- asking ----------
  // { data }, or {}: nobody knows, or there is no such thing.
  let absent = false;
  async function ask(fn, args) {
    if (H.mock) { try { return { data: await H.folkServer(fn, args || {}) }; } catch (e) { return {}; } }
    if (absent) return {};
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc(fn, args).abortSignal(stop.signal);
      if (!error) return { data };
      if (isSchemaMismatchError(error) && fn === 'folk_mail_told') return {};
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0125_folk.sql has not been applied, the villagers remember nobody'); absent = true; return {}; }
      console.error(`${fn} error:`, error);
    } catch (e) { console.error(`${fn} error:`, e); } finally { clearTimeout(timer); }
    return {};
  }

  // ---------- a Mind ----------
  const none = (guest, fresh) => ({ cat: null, plant: null, plants: 0, flower: null, home: null, walked: false, pots: false, mail: null, guest, fresh });
  const everybody = f => Object.fromEntries(plan().FOLK.map(p => [p.key, f(p.key)]));
  const words = (l, most) => (Array.isArray(l) ? l : []).filter(k => typeof k === 'string' && LINE.test(k)).slice(-most);
  const answers = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => LINE.test(k) && typeof v === 'string' && ANSWER.test(v)));
  function toBond(d) {
    if (!d || typeof d !== 'object') return { met: false, warm: 'new', days: null, heard: [], told: {} };
    return { met: true, warm: plan().WARM.some(([k]) => k === d.warm) ? d.warm : 'known', days: whole(d.days, null), heard: words(d.heard, HEARD), told: answers(d.told) };
  }
  // (A page that is older than the database may not know every kind there is: that is left out.)
  function toFacts(d) {
    const f = none(false, false), P = H.catPlan, W = H.catWays; if (!d || typeof d !== 'object') return f; const { cat, plant, flower } = d;
    if (cat && P && P.kind(cat.kind) && P.name(cat.name)) f.cat = { kind: cat.kind, name: P.say(P.name(cat.name)), nature: W && W.of('nature', cat.nature) ? cat.nature : null, trick: P.trick(cat.trick) ? cat.trick : null };
    if (plant && whole(plant.max, 0)) { const grown = plant.grown === true; f.plant = { kind: grown && typeof plant.kind === 'string' ? plant.kind : null, stage: whole(plant.stage, 1), max: whole(plant.max, 1), grown, days: whole(plant.days, 0) }; }
    if (flower && whole(flower.work, 0) && typeof flower.title === 'string' && flower.title.trim()) f.flower = { work: Number(flower.work), title: flower.title.trim() };
    f.plants = Math.min(3, whole(d.plants, 0)); f.home = ['atelier', 'village'].includes(d.home) ? d.home : null; f.mail = MAIL.includes(d.mail) ? d.mail : null; for (const k of ['walked', 'pots', 'fresh']) f[k] = d[k] === true; return f;
  }

  // ---------- a guest's, in this browser ----------
  // { since: day, of: { saesun: { on: day, count, heard: [], told: [[line, answer], …] } } }
  function take() {
    let v = null; try { v = H.mock ? H.mockFolkShelf : JSON.parse(localStorage.getItem(SHELF) || 'null'); } catch (e) { /* private mode, or not ours */ }
    const box = { since: Math.min(day(), whole(v && v.since, day())), of: {} };
    for (const { key } of plan().FOLK) {
      const b = v && v.of && v.of[key], count = whole(b && b.count, 0); if (!count) continue;
      box.of[key] = { on: Math.min(day(), whole(b.on, day())), count, heard: words(b.heard, HEARD), told: (Array.isArray(b.told) ? b.told : []).filter(t => Array.isArray(t) && LINE.test(t[0]) && ANSWER.test(t[1])).slice(-TOLD) };
    }
    return box;
  }
  function put(box) { if (!H.mock) try { localStorage.setItem(SHELF, JSON.stringify(box)); } catch (e) { /* only until the page is left, then */ } }
  const ofBox = box => ({
    of: everybody(k => { const b = box.of[k]; return toBond(b && { warm: plan().warm(b.count), days: day() - b.on, heard: b.heard, told: Object.fromEntries(b.told) }); }),
    facts: none(true, day() - box.since < WEEK),
  });

  // ---------- loading ----------
  async function read(id) {
    const at = performance.now(), unsure = { by: id, at, sure: false, box: null, mind: { of: everybody(() => ({ ...toBond(null), met: true })), facts: none(!id, false) } };
    try {
      const settings = await getSiteSettings(), on = plan().on(settings), tell = (from, d) => { if (id === by() && H.taleData && H.talePlan) H.taleData.got(from, d, settings); }, who = !id ? 'guest' : H.mock ? 'member' : await H.data.who(); if (!on) return { ...unsure, sure: true };
      if (who === 'guest' || who === 'unfinished') { tell('guest', null); const box = take(); return { by: id, at, sure: true, box, mind: ofBox(box) }; } if (who !== 'member') return unsure;
      const { data } = await ask('folk_mind'); if (!data || data.ok !== true) return unsure; tell('mind', data);
      return { by: id, at, sure: true, box: null, mind: { of: everybody(k => toBond(data.of && data.of[k])), facts: toFacts(data.facts) } };
    } catch (e) { console.error('folk_mind error:', e); return unsure; }
  }
  function load() {
    const id = by(), k = known(); if (k && (k.sure || performance.now() - k.at < AGAIN)) return Promise.resolve(k.mind);
    if (!asking || asking.by !== id) {
      const mine = asking = { by: id, p: read(id).then(r => {
        if (asking === mine) asking = null; if (id !== by()) return load();
        if (k && !r.sure) { k.at = r.at; return k.mind; }          // (lost again: what has been said meanwhile is still known here)
        if (k) for (const [w, b] of Object.entries(k.mind.of)) for (const l of b.heard) hear(r.mind.of[w], l, b.told[l] || null);
        kept = r; return r.mind;
      }) };
    }
    return asking.p;
  }

  // ---------- talking ----------
  const last = (l, most) => l.slice(-most);
  function hear(b, line, answer) {
    b.met = true; b.days = 0; b.heard = last([...b.heard.filter(k => k !== line), line], HEARD);
    if (answer) { const { [line]: gone, ...rest } = b.told; b.told = Object.fromEntries(last([...Object.entries(rest), [line, answer]], TOLD)); }
  }
  function talk(who, line, answer = null) {
    if (!plan().of(who) || typeof line !== 'string' || !LINE.test(line) || (answer != null && !(typeof answer === 'string' && ANSWER.test(answer)))) { console.warn('hall: not a line to remember', who, line, answer); return Promise.resolve(); }
    if (known()) note(who, line, answer); else { const id = by(); load().then(() => { if (id === by() && known()) note(who, line, answer); }); }
    return Promise.resolve();
  }
  function note(who, line, answer) {
    const k = known(), b = k.mind.of[who]; hear(b, line, answer); if (k.mind.facts.mail && ofMail(who, line)) { k.mind.facts.mail = null; brought(); }
    if (k.box) {
      const o = k.box.of[who] || { on: 0, count: 0, heard: [], told: [] }; if (o.on < day()) o.count++; o.on = day(); o.heard = b.heard; if (answer) o.told = last([...o.told.filter(t => t[0] !== line), [line, answer]], TOLD);
      k.box.of[who] = o; b.warm = plan().warm(o.count); put(k.box); return;
    }
    if (waits && waits.by === k.by && waits.who === who && waits.line === line && !waits.answer) waits.answer = answer; else { send(); waits = { by: k.by, who, line, answer, timer: setTimeout(send, HOLD) }; }
    if (answer) send();
  }
  // Word of the mail has been brought.
  function ofMail(who, line) { const l = H.folkLines && H.folkLines.ALL && (H.folkLines.ALL[who] || []).find(o => o.key === line); return !!l && !!l.at && [].concat(l.at.fact || []).some(f => /^mail(:|$)/.test(f)); }
  async function brought() { const id = by(); let r = await ask('folk_mail_told'); if (!r.data) { await pause(1500); if (id === by()) r = await ask('folk_mail_told'); } }
  let waits = null;                                  // the line that waits for its answer
  function send() {
    const w = waits; if (!w) return; waits = null; clearTimeout(w.timer); if (w.by !== by()) return;
    (async () => {
      if (!H.mock && !plan().on(await getSiteSettings())) return; const args = { p_folk: w.who, p_line: w.line, p_answer: w.answer };
      let r = await ask('folk_talk', args); if (!r.data && !absent) { await pause(1500); if (w.by === by()) r = await ask('folk_talk', args); }       // (the same line twice is one line)
      const k = known(); if (k && k.by === w.by && r.data && r.data.ok === true && plan().WARM.some(([n]) => n === r.data.warm)) k.mind.of[w.who].warm = r.data.warm;
    })().catch(e => console.error('folk_talk error:', e));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); }); window.addEventListener('pagehide', send);
})(window.Hall = window.Hall || {});
