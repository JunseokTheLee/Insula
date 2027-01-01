// From guest to member (2026-12-26), on every page, right after js/auth.js:
// what a visitor who is not signed in would lose on the way, and which
// invitation to sign in works. Needs supabase-client.js, i18n, common.js and
// auth.js. Its database side is supabase/updates/0090_guest_join.sql and
// 0104_guest_gifts.sql.
//
// 1. INSIDE ANOTHER APP. Google refuses to sign anybody in inside the browser
//    of KakaoTalk, Instagram, NAVER and the like, and that is where whoever
//    follows a link from there lands. Guest.app is that app, or null; pressing
//    "Continue with Google" there brings up a window that opens this very page
//    in the phone's own browser (Guest.outside). What that browser cannot know
//    travels along in ?keep=: the kept gifts, the paint for the garden, and
//    what they were about to do.
//    Kakao does not mind, as far as is known: where it is switched on
//    (js/auth.js) it is offered in that window too, and pressed anywhere else
//    it goes ahead right there.
//    (The Weavo app is not one of them: it signs in by itself.)
//
// 2. KEPT GIFTS. Guest.gifts() -> Promise<{ keys, max } | null>, asked once for
//    each finished game: things to wear that are kept in this browser for
//    whoever signs up, one more every time, the newest last. max: so many can
//    be kept (the site option guestGiftMax), or 0 when no more will come.
//    Guest.collect() -> Promise<[{ key, qty }] | null>: signed in, they are
//    theirs. The database decides; it gives them to an account once.
//    While guestGiftMax is 1 (0104 has not been applied) it is one gift, and
//    the same one every time.
//
// 3. WHICH INVITATION WORKS. Guest.shown(kind) an invitation is on the screen,
//    Guest.pressed() its button has been pressed, and a new account that comes
//    of it is counted for that kind. Sent once per kind and visit; no names,
//    and nothing at all unless the site option joinStats is on.
//    kind: 'top' the header · 'game' a finished game · 'inapp' the window of 1 ·
//    the hall's cards by their names (js/hall-join.js) · 'other'
"use strict";
window.Guest = (() => {
  const GIFT = 'weavo.guest.gift', FROM = 'weavo.guest.from', MEMBER = 'weavo.guest.member', PAINT = 'weavo.garden.paint';
  const KINDS = ['top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid', 'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim', 'make', 'picnic', 'shop', 'draw'];
  const DAYS = 3 * 86400000, KEY = /^[a-z][a-z0-9_]{1,40}$/, MOST = 10;      // MOST: as in the database, whatever the option says
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
  const keep = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } };
  const plain = kind => (KINDS.includes(kind) ? kind : /^view/.test(kind) ? 'view' : /^draw/.test(kind) ? 'draw' : kind === 'album' ? 'polaroid' : 'other');
  const complete = () => !!(me.id && me.username && me.countryId);
  // The kept gifts as they lie in this browser: { key, keys }, or { key } from before there were several. key goes on being
  // written, the first of them: a page that has been open since then reads that.
  const only = keys => [...new Set(keys.filter(k => typeof k === 'string' && KEY.test(k)))].slice(0, MOST);
  const stored = () => { const g = read(GIFT); return g ? only(Array.isArray(g.keys) ? g.keys : [g.key]) : []; };
  const store = keys => { const k = only(keys); keep(GIFT, k.length ? { key: k[0], keys: k } : null); };

  // ---------- 1. inside another app ----------
  const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA), ANDROID = /Android/.test(UA);
  // [its name in ko, in en, how it shows itself]
  const APPS = [
    ['카카오톡', 'KakaoTalk', /KAKAOTALK/i], ['인스타그램', 'Instagram', /Instagram/i], ['스레드', 'Threads', /Barcelona/],
    ['페이스북', 'Facebook', /FBAN|FBAV|FB_IAB/], ['네이버', 'NAVER', /NAVER\(inapp/i], ['라인', 'LINE', /\bLine\//],
    ['틱톡', 'TikTok', /musical_ly|BytedanceWebview|TikTok/i],
  ];
  const found = window.WeavoAppBridge || /WeavoApp/.test(UA) || !(IOS || ANDROID) ? null : APPS.find(a => a[2].test(UA));
  const app = found ? found[CURRENT_LANG === 'ko' ? 0 : 1] : null, kakao = !!found && found[1] === 'KakaoTalk', line = !!found && found[1] === 'LINE';

  let want = null;                  // what they were about to do in the other app (as js/hall.js puts it on the sign-in ticket)
  const pack = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));
  // This page, as another browser is to open it.
  function address() {
    let to = '', going = null;
    try { const r = typeof window.signInReturn === 'function' ? window.signInReturn() || {} : {}; to = r.to || ''; going = r.want || null; } catch (e) { console.error('guest address error:', e); }
    const u = new URL(to || location.pathname + location.search + location.hash, location.origin), gifts = stored(), paint = read(PAINT), bag = { k: now };
    if (gifts.length) bag.g = gifts.length > 1 ? gifts : gifts[0];
    if (going && typeof going.kind === 'string') bag.w = { kind: going.kind, work: going.work, plot: going.plot };
    if (Array.isArray(paint) && paint.length) bag.p = paint.slice(0, 12);
    u.searchParams.set('keep', pack(bag));
    return u.href;
  }
  // …and arriving there. Whoever wrote the address may have written anything:
  // the kinds are known ones, and the garden looks over its paint by itself.
  // The gifts (one key, or several) join those that are kept here already.
  let opened = null;
  (function arrive() {
    const q = new URLSearchParams(location.search), bag = q.get('keep'); if (bag == null) return;
    q.delete('keep'); const rest = q.toString();
    try { history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) { /* it stays in the address */ }
    try {
      const b = unpack(bag.slice(0, 4000));
      const came = only([].concat(b.g).slice(0, MOST)); if (came.length && !read(MEMBER)) store([...stored(), ...came]);
      if (Array.isArray(b.p) && !read(PAINT)) keep(PAINT, b.p.slice(0, 12));
      if (b.w && /^[a-zA-Z]{2,12}$/.test(b.w.kind)) want = { kind: b.w.kind, work: /^\d{1,12}$/.test(b.w.work) ? b.w.work : undefined, plot: Number.isInteger(b.w.plot) ? b.w.plot : undefined };
      opened = plain(b.k);
    } catch (e) { console.warn('guest: nothing to be read from ?keep='); }
  })();

  let box = null;
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  function outside() {
    if (box) box.remove(); build();                  // anew: Kakao may have been switched on since
    closeAuthModal();
    shown('inapp', false); box.classList.add('open'); box.querySelector('button').focus({ preventScroll: true });
  }
  function build() {
    box = make('div', 'modal-overlay outside-modal'); const panel = make('div', 'modal-panel outside-dialog'), title = make('h3', '', tr('outsideTitle')), act = make('div', 'outside-act');
    title.id = 'outsideTitle'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'outsideTitle');
    const withKakao = typeof kakaoSignInOn === 'function' && kakaoSignInOn();      // (js/auth.js may be older for a moment)
    const shut = () => box.classList.remove('open'), button = (cls, text, f) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = f; act.append(b); return b; };
    panel.append(title, make('p', '', tr(withKakao ? 'outsideTextKakao' : 'outsideText', { app })));
    // KakaoTalk and LINE open a page outside when asked to, and on Android
    // Chrome can be called from anywhere. Elsewhere only their own menu does it.
    const direct = kakao || line || ANDROID;
    if (direct) {
      button('h-btn main', tr(ANDROID ? 'outsideChrome' : 'outsideSafari'), () => {
        count('inapp', 'pressed'); const to = address();
        if (kakao) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(to);
        else if (line) location.href = to + '&openExternalBrowser=1';
        else location.href = 'intent://' + to.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
      });
    } else {
      const steps = make('ol', 'outside-steps'); for (const k of ['outsideStep1', 'outsideStep2']) steps.append(make('li', '', tr(k))); panel.append(steps);
    }
    const copy = button(direct ? 'h-btn soft' : 'h-btn main', tr('outsideCopy'), async () => {
      if (!direct) count('inapp', 'pressed');
      copy.textContent = tr(await copied(address()) ? 'outsideCopied' : 'outsideCopyFailed'); setTimeout(() => { copy.textContent = tr('outsideCopy'); }, 3500);
    });
    // Kakao comes second: what the sentence above is about is the way out.
    if (withKakao) { const k = makeKakaoButton(); k.onclick = () => { shut(); signIn('kakao'); }; act.children[0].after(k); }
    button('outside-stay', tr('outsideStay'), () => { shut(); signIn('google', true); });
    button('outside-stay', tr('hallClose'), shut);
    panel.append(act); box.append(panel); document.body.append(box);
    box.addEventListener('click', e => { if (e.target === box) shut(); });
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });
  }
  async function copied(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* not allowed in there: the old way */ }
    const t = make('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; box.append(t); t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* no */ } t.remove(); return ok;
  }

  // ---------- 2. the kept gifts ----------
  // Those that can be shown: known here, and of the kind that is kept (somebody may have made up the address they came by).
  const fits = key => { const i = window.hallItem && hallItem(key); return !!i && i.slot !== 'snack' && i.slot !== 'cat' && i.key !== 'sprout' && !i.season; };
  const kept = () => stored().filter(fits), most = s => Math.min(MOST, Math.max(1, Math.round(Number(s.guestGiftMax)) || 1));
  let adding = Promise.resolve();                    // one after the other: each has to know what the one before has brought
  const gifts = () => (adding = adding.then(oneMore, oneMore));
  async function oneMore() {
    if (me.id || read(MEMBER)) return null;            // somebody here has an account: what is new is not promised to them
    const s = await getSiteSettings(); if (s.guestGift !== true || s.hallEnabled === false || s.hallItemsEnabled === false) return null;
    const max = most(s); let more = max > 1;
    // One this page has not heard of yet cannot be shown: another, then.
    for (let i = 0; i < 3 && kept().length < max; i++) {
      const { key, last } = await pick(kept(), max); if (last) more = false; if (!key) break;
      if (fits(key) && !kept().includes(key)) { store([...kept(), key]); break; }      // (another tab may have brought some meanwhile)
    }
    const keys = kept().slice(0, max);               // (none where nothing can be kept: then nothing is promised)
    return keys.length ? { keys, max: more && keys.length < max ? max : 0 } : null;
  }
  // → { key, last }: one more, if there is an answer; last: another game would bring none.
  async function pick(have, max) {
    let r = max > 1 ? await sb.rpc('guest_gift_more', { p_have: have }) : null;
    const old = !r || (!!r.error && isSchemaMismatchError(r.error)); if (old && !have.length) r = await sb.rpc('guest_gift_pick');
    if (r.error) { if (!isSchemaMismatchError(r.error)) console.error('guest gift error:', r.error); return { key: null, last: old }; }
    const key = typeof r.data === 'string' && r.data ? r.data : null; return { key, last: old || !key };
  }
  let collecting = null;
  function collect() {
    if (!complete() || !read(GIFT)) return Promise.resolve(null);
    if (!collecting) collecting = claim().catch(e => { console.error('guest gift claim threw:', e); return null; }).finally(() => { collecting = null; });
    return collecting;
  }
  async function claim() {
    // An account is given this once. So several are never handed to the old function, which gives one, unless there is to be only one
    // (0104 has been taken back); the new one keeps to the option by itself.
    const keys = stored(), one = most(await getSiteSettings()) < 2; let r = null;
    if (!one || keys.length > 1) r = await sb.rpc('guest_gifts_claim', { p_keys: keys });
    if (!r || (r.error && isSchemaMismatchError(r.error) && (one || keys.length < 2))) r = await sb.rpc('guest_gift_claim', { p_key: keys[0] || '' });
    const { data, error } = r;
    if (error) { if (!isSchemaMismatchError(error)) console.error('guest gift claim error:', error); return null; }      // they stay, for the next time
    if (data && !data.ok && (data.reason === 'profile' || data.reason === 'off')) return null;
    keep(GIFT, null);
    return data && data.ok ? (Array.isArray(data.items) ? data.items : [data]).map(i => ({ key: i.key, qty: i.qty || 1 })) : null;
  }

  // ---------- 3. which invitation works ----------
  let now = 'other'; const told = new Set();         // now: the invitation that is on the screen, or was last
  // By hand, not through sb: signing in leaves the page at once, and only a
  // request with keepalive outlives that.
  function count(kind, what) {
    if (me.id || told.has(kind + what)) return; told.add(kind + what);
    getSiteSettings().then(s => {
      if (s.joinStats !== true) return;
      fetch(`${SUPABASE_URL}/rest/v1/rpc/join_note`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_kind: kind, p_what: what }) }).catch(() => {});
    });
  }
  function shown(kind, mine = true) { kind = plain(kind); if (mine) now = kind; count(kind, 'shown'); }
  function pressed() { count(now, 'pressed'); keep(FROM, { kind: now, at: Date.now() }); }
  // Whoever is signed in, with a name and a country: this browser has a member.
  function joined() {
    if (!complete()) return;
    keep(MEMBER, 1);
    const from = read(FROM); if (!from) return; keep(FROM, null);
    if (!(Math.abs(Date.now() - from.at) < DAYS)) return;
    getSiteSettings().then(s => { if (s.joinStats === true) sb.rpc('join_done', { p_kind: plain(from.kind) }).then(({ error }) => { if (error && !isSchemaMismatchError(error)) console.error('join_done error:', error); }); });
  }
  document.addEventListener('weavo:authchange', joined);
  document.addEventListener('weavo:profilesaved', joined);
  Promise.resolve(window.authReady).then(joined, () => {});          // (it may have been there before this file was)
  // Opened from another app in order to sign in: that window is what they expect.
  if (opened) Promise.resolve(window.authReady).then(() => { if (!me.id) { now = opened; openAuthModal(opened); } });

  return { app, outside, gifts, collect, shown, pressed, get want() { return me.id ? null : want; } };
})();
