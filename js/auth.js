// Shared identity chrome + edit-profile modal — present on every page,
// since sign-in/onboarding can happen from anywhere. Depends on
// supabase-client.js, js/i18n/{en,ko}.js and common.js having loaded first.
// A page that needs to do something once the initial session/profile load
// finishes should `await authReady` (see below) before doing it.
"use strict";

// nameEn and bioEn are the optional English pair (0061_profile_english.sql);
// englishFields says that the columns are there and have been read. False is
// "unknown": nothing is asked for in the form and nothing is written.
let me = { id: '', name: '', avatar: '', isAdmin: false, username: '', bio: '', links: {}, countryId: null, disabilities: [], memberType: '', nameEn: '', bioEn: '', englishFields: false };

// ---------- back to where they signed in from (2026-12-24) ----------
// Signing in always ends on the home page (redirectTo in signIn, below).
// Somebody who signed in to do something — to leave a flower in the
// exhibition hall — would lose their place. So signIn() leaves a ticket
// behind, and the home page takes them straight on to where it says as soon
// as it knows who has come back: before it reads or writes anything of
// theirs, counts the visit or opens the sign-up form. All of that happens on
// the page they arrive on.
//
//   window.signInReturn = () => ({ to, want })
//        Defined by a page that wants its visitor back (the hall).
//        to:   its address on this site, language first ('/ko/hall?artwork=12')
//        want: what they were about to do: anything JSON can hold, or null
//        Signing in on a page without it ends on the home page, as ever.
//   signInTicket() -> { want, at } | null
//        On the page `to` names, in either language, once they are signed in
//        and `me` is filled in; at: when they set out, in ms. Cheap enough to
//        ask on every frame, and the same object every time. If me.username or
//        me.countryId is missing then, it is a new account with the sign-up
//        form open: window.onProfileSaved is called when that is done.
//   dropSignInTicket()
//        That has been done, or given up.
//
// A ticket takes its holder on ONCE. 'sent' is written on it before they
// leave, 'here' when they arrive, and with either it leads nowhere any more:
// nobody can be sent round in circles, wherever `to` really ends up. After 30
// minutes it is void. It lies in this tab's sessionStorage and is good only
// for the sign-in it was written for, the one that comes back to this tab with
// an answer in the address. In the app it lies in localStorage and is good for
// any, as the app may sign in through another browser and load the page anew.
// Where storage is blocked there is no ticket, and signing in ends on the home
// page.
const signInTrip = (() => {
  const KEY = 'weavoSignInTicket', STORES = ['sessionStorage', 'localStorage'], LIFE = 30 * 60 * 1000;
  // From js/supabase-client.js; missing for a moment while a release comes in.
  const answer = typeof SIGN_IN_ANSWER === 'string' ? SIGN_IN_ANSWER : '';
  let here = null;        // what signInTicket() hands out on this page
  let known = false;      // `me` is filled in
  let came = false;       // somebody has come back to this page with a ticket
  let leaving = false;    // this page is being left for where the ticket says
  let decided = false;    // this page has made up its mind once
  let cover = null, stay;
  const stayed = new Promise(r => { stay = r; });      // it was to be left, but never was

  // `to`, if it is a page of this site in one of its languages; else ''.
  function inside(to) {
    try {
      const u = new URL(to, location.origin), ok = path => /^\/(ko|en)\//.test(path);
      return typeof to === 'string' && ok(to) && u.origin === location.origin && ok(u.pathname) ? u.pathname + u.search + u.hash : '';
    } catch (e) { return ''; }
  }
  // Which page an address means, whatever its language and its ?query.
  const page = address => address.replace(/[?#].*$/, '').replace(/^\/(ko|en)\//, '').replace(/(\.html|\/)$/, '');
  const isHere = t => page(t.to) === page(location.pathname);

  // Both places are looked at: the app hands its bridge over a little late.
  function read() {
    let found = null;
    for (const store of STORES) {
      try {
        const t = JSON.parse(window[store].getItem(KEY)), to = t && inside(t.to);
        if (to && Math.abs(Date.now() - t.at) < LIFE && !(found && found.at >= t.at)) found = { ...t, to, store };
      } catch (e) { /* storage blocked, or nothing of ours */ }
    }
    return found;
  }
  function write({ store, ...t }) {
    try { window[store].setItem(KEY, JSON.stringify(t)); return true; } catch (e) { return false; }
  }
  function drop() {
    here = null;
    for (const store of STORES) { try { window[store].removeItem(KEY); } catch (e) { /* blocked */ } }
  }
  function set() {
    drop();               // an older one is not meant any more
    if (typeof window.signInReturn !== 'function') return;
    try {
      const { to, want = null } = window.signInReturn() || {};
      if (inside(to)) write({ store: window.WeavoAppBridge ? 'localStorage' : 'sessionStorage', to: inside(to), want, at: Date.now() });
    } catch (e) { console.error('sign-in return error:', e); }
  }

  // Asked by both boot paths at the end of this file as soon as either knows
  // the session, before it does anything else, and at every later sign-in or
  // sign-out. true: this page is being left, and nothing on it may start.
  function follow(signedIn) {
    known = false;                // whoever asks fills `me` in anew after this
    if (leaving) return true;
    const first = !decided; decided = true;
    try {
      const t = read();
      // None, or void. Or given up: they came back without signing in and have
      // done so in another tab since. Nothing may happen here by itself then.
      if (!t || (signedIn && !t.step && !answer && t.store === 'sessionStorage')) drop();
      else if (isHere(t)) {
        if (signedIn) { write({ ...t, step: 'here' }); here = here || { want: t.want ?? null, at: t.at }; came = true; }
        else if (t.step === 'here' || answer === 'error') drop();      // signed out since, or cancelled
        // Any other guest keeps it: the app may open this page again while
        // they are signing in somewhere else.
      } else {
        // Signed in: on to where they were. Cancelled: back there, with nothing
        // left to do. Anybody else has gone their own way meanwhile.
        const go = first && !t.step && (signedIn ? write({ ...t, step: 'sent' }) : answer === 'error');
        if (!go || !signedIn) drop();
        if (go) {
          leaving = true; coverUp(); location.replace(t.to);
          // Still on this page after 8 seconds: the connection is gone, or Stop
          // has been pressed. Then it starts after all.
          setTimeout(() => { leaving = false; stay(); }, 8000);
          return true;
        }
      }
    } catch (e) { leaving = false; console.error('sign-in return error:', e); }
    uncover();
    return false;
  }

  // The home page they only pass through lies under the hall's cream meanwhile.
  function coverUp() {
    if (cover) return;
    const words = tr('signInReturning');
    cover = document.createElement('div');
    cover.className = 'signin-cover'; cover.setAttribute('role', 'status');
    cover.textContent = words === 'signInReturning' ? '' : words;      // (an i18n file older than this one)
    document.body.append(cover);
    setTimeout(uncover, 8000);        // whatever happens
  }
  function uncover() {
    if (!cover) return;
    const el = cover; cover = null;
    el.classList.add('off'); setTimeout(() => el.remove(), 300);
  }
  try { const t = answer && read(); if (t && !t.step && !isHere(t)) coverUp(); } catch (e) { console.error('sign-in return error:', e); }

  // The browser's Back may bring up again, as it was, a page that was left
  // before it had started: start it anew.
  addEventListener('pageshow', e => { if (e.persisted && leaving) location.reload(); });

  document.addEventListener('weavo:authchange', () => { known = true; });
  window.signInTicket = () => (known && here && me.id && Date.now() - here.at < LIFE ? here : null);
  window.dropSignInTicket = drop;
  return { set, follow, stayed, get came() { return came; } };
})();

// ---------- which way in, and what became of it (2026-12-27) ----------
// Whoever signs in one day with Google and another with Kakao has two
// accounts, unless both have the same address. So this browser remembers the
// way that worked last, and that button says so (markLastSignIn, below).
// `trying` is written down as they leave and becomes the last one when they
// are signed in: the button they pressed, not app_metadata.provider, which is
// the first an account was ever opened with. Nothing about who it was is kept.
const signInMethod = (() => {
  const TRYING = 'weavo.signin.trying', LAST = 'weavo.signin.last', WAYS = ['google', 'apple', 'kakao'], LIFE = 30 * 60 * 1000;
  const get = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const put = (key, value) => { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch (e) { /* storage blocked: no mark, that is all */ } };
  const last = () => { const way = get(LAST); return WAYS.includes(way) ? way : ''; };
  return {
    last,
    trying: way => put(TRYING, way && `${way} ${Date.now()}`),
    // Asked whenever a page has found out who is here.
    settle(user) {
      const [way, at] = (get(TRYING) || '').split(' ');
      if (way) put(TRYING, null);
      if (WAYS.includes(way) && Math.abs(Date.now() - at) < LIFE) put(LAST, way);
      // Signed in since before this was remembered: with only one way into the
      // account there is no doubt which it was.
      else if (!last()) { const ways = (user.app_metadata || {}).providers; if (Array.isArray(ways) && ways.length === 1 && WAYS.includes(ways[0])) put(LAST, ways[0]); }
      markLastSignIn();
    },
  };
})();

// A sign-in that went wrong comes back to the home page with ?error=… in the
// address (and again after the #). Nothing used to be said about it. Now the
// sign-in window opens once more with a sentence on top — on the page where
// they end up: the home page may be about to take them back to the hall, so
// the sentence travels in sessionStorage. Whoever pressed "Cancel" knows that,
// and hears nothing.
const signInProblem = (() => {
  const KEY = 'weavo.signin.problem', LIFE = 60 * 1000, NAMES = ['error', 'error_code', 'error_description'];
  let mine = '';
  if (typeof SIGN_IN_ANSWER === 'string' && SIGN_IN_ANSWER === 'error') {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
    const [error, code, text] = NAMES.map(name => q.get(name) || h.get(name) || '');
    signInMethod.trying(null);
    // Google and Kakao: access_denied. Apple: user_cancelled_authorize. What
    // Supabase itself refuses with access_denied has an error_code.
    const cancelled = (error === 'access_denied' && !code) || /cancel/i.test(error + code);
    mine = cancelled ? '' : /confirmation email|needs_verification/i.test(text + code) ? 'signInCheckMail' : /user email/i.test(text) ? 'signInNoEmail' : 'signInFailed';
    if (mine) {
      console.warn('sign-in came back with:', error, code, text);
      try { sessionStorage.setItem(KEY, `${mine} ${Date.now()}`); } catch (e) { /* storage blocked: told here, if they stay here */ }
    }
  }
  function clean() {
    const q = new URLSearchParams(location.search); for (const name of NAMES) q.delete(name);
    const hash = /[#&]error(_code|_description)?=/.test(location.hash) ? '' : location.hash, rest = q.toString();
    try { history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + hash); } catch (e) { /* it stays in the address */ }
  }
  // Once this page is known to stay: said once, and never again on a reload.
  return function tell() {
    let key = mine; mine = '';
    if (typeof SIGN_IN_ANSWER === 'string' && SIGN_IN_ANSWER === 'error') clean();
    try {
      const [kept, at] = (sessionStorage.getItem(KEY) || '').split(' '); sessionStorage.removeItem(KEY);
      if (!key && ['signInCheckMail', 'signInNoEmail', 'signInFailed'].includes(kept) && Math.abs(Date.now() - at) < LIFE) key = kept;
    } catch (e) { /* storage blocked */ }
    if (!key || me.id || tr(key) === key) return;
    showAuthModal(tr(key));
  };
})();

// → false when the visitor stays on this page: inside another app Google
// signs nobody in, and a window says how to get out of there (js/guest.js).
// here: they want to try it all the same.
async function signIn(provider = 'google', here = false) {
  const guests = window.Guest;           // (missing for a moment while a release comes in)
  if (guests && !here) guests.pressed();
  if (guests && guests.app && provider === 'google' && !here) { guests.outside(); return false; }
  // Land on the home page of the current language after the OAuth round
  // trip (2026-09-10; it used to return to whichever page the button was
  // on). Supabase only honours this when the address matches its Redirect
  // URL allow-list — otherwise it falls back to the dashboard's Site URL.
  // From there the ticket above takes them on, if this page wants them back.
  const options = { redirectTo: `${location.origin}/${CURRENT_LANG}/` };
  // Always show Google's account chooser: without it Google silently reuses
  // the account of its current browser session, so someone who signed out
  // to switch accounts (or to leave onboarding — see renderSetupExits)
  // landed straight back in the same one (2026-09-10).
  // Kakao knows the same word. Inside KakaoTalk it is their own account and
  // no other: one tap less.
  if (provider === 'google' || (provider === 'kakao' && !IN_KAKAOTALK)) options.queryParams = { prompt: 'select_account' };
  signInTrip.set(); signInMethod.trying(provider);
  let off = false;        // whether the browser is on its way there
  try {
    const { error } = await sb.auth.signInWithOAuth({ provider, options }) || {};
    if (error) console.error('sign-in error:', error);
    off = !error; return off;
  } finally { if (!off) { dropSignInTicket(); signInMethod.trying(null); } }
}
async function signOut() {
  dropSignInTicket();     // whatever they had signed in to do is off
  // Drop this device's app push token while the session still exists — on a
  // shared phone the next person must not keep getting the previous
  // account's notifications (js/push.js, loaded after this file).
  if (typeof window.forgetAppPushToken === 'function') {
    try { await window.forgetAppPushToken(); } catch (e) { console.error('forget app push token error:', e); }
  }
  memberStay.leave();     // while it can still be said whose visit ends
  await sb.auth.signOut();
}
function meFromUser(u) {
  const name = u.user_metadata.full_name || u.user_metadata.name || (u.email ? u.email.split('@')[0] : tr('anonymous'));
  return {
    // Kakao hands out its pictures by http://; its server has them by https too.
    id: u.id, name, avatar: (u.user_metadata.avatar_url || '').replace(/^http:\/\//i, 'https://'),
    isAdmin: false, username: '', bio: '', links: {}, countryId: null, disabilities: [], memberType: '', nameEn: '', bioEn: '', englishFields: false
  };
}
// Whether profiles already has a row for this account — set by
// loadMyProfile(), read by upsertBaseProfile() right after it.
let myProfileRowExists = false;
// The account whose profile row has really been read ('' for none). Only then
// does an empty username mean "has not signed up yet". Before the read, or
// after one that failed (a phone just woken has no network for a moment), it
// means nothing at all — and taking it for a newcomer put the sign-up form in
// front of members and wrote their Google photo over their own. (2026-12-31)
let myProfileReadFor = '';
let myProfileSaves = 0;  // a read begun before a save must not undo it on the page
let mySession = '';      // the account this browser is really signed in to
const NOBODY = { id: '', name: '', avatar: '', isAdmin: false, username: '', bio: '', links: {}, countryId: null, disabilities: [], memberType: '', nameEn: '', bioEn: '', englishFields: false };
// `me` for this session. The sign-in library reports the same person several
// times over (three times as a page opens, again whenever the token is renewed
// or the tab comes back), so what is known about them stays until the new read
// is in: emptied each time, whatever looked at `me` meanwhile saw a stranger.
function setMe(session) {
  mySession = session ? session.user.id : '';
  if (session && me.id === session.user.id) return;
  me = session ? meFromUser(session.user) : { ...NOBODY };
  myProfileReadFor = ''; myProfileRowExists = false;
  clearTimeout(profileRetryTimer); profileRetries = 0;
}
// A read that failed is tried again by itself, and whatever was waiting for it
// is told. Also at once when the network is back or the tab is looked at.
let profileRetryTimer = 0, profileRetries = 0;
function retryMyProfile() {
  clearTimeout(profileRetryTimer);
  if (!me.id || me.id !== mySession || myProfileReadFor === me.id || profileRetries >= 6) return;
  profileRetryTimer = setTimeout(readMyProfileAgain, Math.min(30000, 1500 * 2 ** profileRetries++));
}
async function readMyProfileAgain() {
  clearTimeout(profileRetryTimer);
  if (!me.id || me.id !== mySession || myProfileReadFor === me.id) return;
  await loadMyProfile();
  if (!me.id || myProfileReadFor !== me.id) return;
  upsertBaseProfile();
  updateIdentityUI();
  maybeRequireProfileSetup();
  maybeNudgeArtist();
  document.dispatchEvent(new CustomEvent('weavo:authchange'));
}
window.addEventListener('online', readMyProfileAgain);
document.addEventListener('visibilitychange', () => { if (!document.hidden) readMyProfileAgain(); });
// The English columns are asked for once, found missing, and then left alone
// for a few minutes — remembered where common.js keeps it for its own reads.
// (typeof: right after a deploy this file can meet an older common.js.)
function englishColumnsOff() {
  return typeof readEnglishCache === 'function' && (englishOff || !!(readEnglishCache() || {}).off);
}
function markEnglishColumnsOff() {
  if (typeof writeEnglishCache === 'function') { englishOff = true; writeEnglishCache({ off: true }); }
}
// My own name as this page shows it: the English one on the English pages if
// there is one, else the username. '' before one has been chosen.
function myShownName() {
  return typeof shownName === 'function' ? shownName({ username: me.username, name_en: me.nameEn }) : me.username;
}
async function loadMyProfile() {
  if (!me.id) return;
  const who = me, saves = myProfileSaves;   // they may sign out, or somebody else in, before the answer comes
  // member_type (supabase_member_type.sql) and the English pair
  // (0061_profile_english.sql) are each asked for tolerantly: a column that
  // is not there yet would fail the whole select, so it runs again without
  // it and memberType stays '' — "unknown", which gates nothing — or the
  // English fields stay out of the form.
  const PROFILE_COLS = 'is_admin,username,bio,links,avatar_url,country_id,disabilities';
  const optional = { type: ['member_type'], english: ['name_en', 'bio_en'] };
  if (englishColumnsOff()) delete optional.english;
  let asked;
  const { data, error } = await queryWithOptional(on => {
    asked = new Set(on);
    return sb.from('profiles').select(PROFILE_COLS + (on.has('type') ? ',member_type' : '') + (on.has('english') ? ',name_en,bio_en' : '')).eq('id', me.id).maybeSingle();
  }, optional);
  if (me !== who || saves !== myProfileSaves) return;
  // Not read: what was known about them stays as it was, and it is asked again.
  if (error) { console.error('load profile error:', error); retryMyProfile(); return; }
  if (optional.english && !asked.has('english')) markEnglishColumnsOff();
  // A missing column leaves the type unknown rather than guessing 'member'
  // and hiding someone's upload button.
  const typeKnown = asked.has('type');
  // A brand-new account has no row yet: it is created with the column's
  // default, 'member'.
  me.memberType = typeKnown ? ((data && data.member_type) || 'member') : '';
  me.isAdmin = !!(data && data.is_admin);
  me.username = (data && data.username) || '';
  me.bio = (data && data.bio) || '';
  me.englishFields = asked.has('english');
  me.nameEn = (data && data.name_en) || '';
  me.bioEn = (data && data.bio_en) || '';
  me.links = (data && data.links) || {};
  me.countryId = (data && data.country_id) || null;
  me.disabilities = (data && data.disabilities) || [];
  myProfileRowExists = !!data;
  myProfileReadFor = me.id; profileRetries = 0;
  // Once a profile row exists, ITS avatar wins — including when it is empty.
  // meFromUser() seeded me.avatar from the sign-in account's photo, and the old
  // rule here ("use the stored one only if there is one") meant deleting
  // your picture silently came back: the row said null, so me.avatar stayed
  // the OAuth photo, and upsertBaseProfile() below wrote that photo straight
  // back into the row on the next page load. Removing it is a choice, and it
  // has to stick. (2026-09-12)
  if (data) me.avatar = data.avatar_url || '';
  // Read once per sign-in rather than per-render — see the file banner
  // comment on myBlockedIds in common.js for everywhere this feeds into.
  const { data: blocks, error: blocksErr } = await sb.from('user_blocks').select('blocked_id').eq('blocker_id', me.id);
  if (me !== who) return;
  if (blocksErr) console.error('load blocked users error:', blocksErr);   // whoever was blocked stays so
  else myBlockedIds = new Set((blocks || []).map(b => b.blocked_id));
}
// First sign-in (or any later sign-in before every mandatory field has
// been set — username and country) forces the edit-profile modal open in
// onboarding mode until they finish.
function maybeRequireProfileSetup() {
  if (!me.id || myProfileReadFor !== me.id) return;   // not read yet: nobody is asked anything
  const forced = !me.username || !me.countryId;
  // Finished meanwhile, in another tab or the app: the form has nothing to ask.
  if (!forced && profileEditRequired) { profileEditRequired = false; closeEditProfileModal(); }
  // Reopen after an unrequested reload: the draft only carries wasOpen when
  // the dialog was on screen as the page went away. openEditProfileModal
  // consumes the draft, so the typed values come back with it.
  // One left by the sign-up form of somebody who has signed up (or by another
  // account) is thrown away: its nearly empty fields must not reach the row.
  let reopen = false;
  try {
    const draft = JSON.parse(sessionStorage.getItem(EP_DRAFT_KEY) || 'null');
    if (draft && (draft.by !== me.id || (draft.setup && !forced))) sessionStorage.removeItem(EP_DRAFT_KEY);
    else reopen = !!draft?.wasOpen;
  } catch (e) { reopen = false; }
  if (!forced && !reopen) return;
  openEditProfileModal({ username: me.username, bio: me.bio, links: me.links, avatar_url: me.avatar, country_id: me.countryId, disabilities: me.disabilities }, forced);
}
// Deliberately does NOT store the OAuth account name (me.name) any more: the
// site identifies people by their chosen username everywhere, and profiles is
// publicly readable, so persisting that account's real name only ever leaked
// it through the API. Only the avatar is kept in sync here.
async function upsertBaseProfile() {
  // Only once it is known that there is no row, and never over one that turns
  // out to be there after all: a photo taken away or changed on the site must
  // not come back as the OAuth photo (see loadMyProfile above).
  if (!me.id || myProfileReadFor !== me.id || myProfileRowExists) return;
  const { error } = await sb.from('profiles').upsert({ id: me.id, avatar_url: me.avatar || null }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) console.error('upsertBaseProfile error:', error);
}
function updateIdentityUI() {
  const nameEl = document.getElementById('myName');
  // Same rule as every other place a person is named (artist page, artwork
  // credits): the name this language shows, falling back to the account name
  // only during onboarding before one has been set.
  // Signed out, the name slot is a "Sign up" button (2026-10-01): newcomers
  // could not tell that "Sign in" also creates the account. Both open the
  // same sign-in dialog — the first sign-in IS the sign-up.
  nameEl.textContent = me.id ? (myShownName() || me.name) : (tr('signUp') || tr('guest'));
  nameEl.classList.toggle('guest', !me.id);
  if (me.id) { nameEl.removeAttribute('role'); nameEl.removeAttribute('tabindex'); }
  else { nameEl.setAttribute('role', 'button'); nameEl.tabIndex = 0; }
  const av = document.getElementById('myAvatar');
  if (me.avatar) { av.src = cdnUrl(me.avatar); av.alt = tr('artistAvatarAlt', { name: myShownName() || me.name }); av.style.display = 'inline-block'; } else { av.style.display = 'none'; }
  document.getElementById('loginBtn').style.display = me.id ? 'none' : '';
  document.getElementById('logoutBtn').style.display = me.id ? '' : 'none';
  // Admin-only shortcut to /{lang}/admin. Created on demand so none of the
  // page headers need a hidden element for it; hidden again on sign-out.
  let adminLink = document.getElementById('adminLink');
  if (me.isAdmin) {
    if (!adminLink) {
      adminLink = document.createElement('a');
      adminLink.id = 'adminLink'; adminLink.className = 'id-btn admin-link';
      adminLink.href = `/${CURRENT_LANG}/admin`;
      adminLink.textContent = tr('adminLink');
      document.getElementById('identity').insertBefore(adminLink, document.getElementById('logoutBtn'));
    }
    adminLink.style.display = '';
  } else if (adminLink) {
    adminLink.style.display = 'none';
  }
  showVisitsToday();
  const newProjectBtn = document.getElementById('newProjectBtn');
  if (newProjectBtn) newProjectBtn.style.display = me.isAdmin ? '' : 'none';
  const deleteAcctCta = document.getElementById('deleteAcctCta');
  if (deleteAcctCta) deleteAcctCta.textContent = me.id ? tr('myProfile') : tr('signIn');
}
document.getElementById('loginBtn').onclick = () => openAuthModal('top');
document.getElementById('logoutBtn').onclick = signOut;

// kind: which invitation has opened it (js/guest.js).
function openAuthModal(kind) { if (window.Guest) Guest.shown(typeof kind === 'string' ? kind : 'other'); showAuthModal(); }
// problem: a sentence about the sign-in that has just gone wrong.
function showAuthModal(problem = '') {
  const say = document.getElementById('signin-problem');
  say.textContent = problem; say.hidden = !problem;
  markLastSignIn();                    // (another tab may have signed in and out meanwhile)
  document.getElementById('auth-modal').classList.add('open');
}
function closeAuthModal() { document.getElementById('auth-modal').classList.remove('open'); }
document.getElementById('google-signin-btn').onclick = () => signIn('google');
document.getElementById('apple-signin-btn').onclick = () => signIn('apple');
document.getElementById('auth-close').onclick = closeAuthModal;

// ---------- the sign-in window: Kakao, and which way it was last time (2026-12-27) ----------
// Everything here is added to the dialog by this file rather than in the 34
// page copies of it. Its buttons are .oauth-signin-btn with the id
// <provider>-signin-btn; the cards of the hall show the very same ones, in the
// same order (js/hall-join.js).
//
// KAKAO is there when the site option kakaoSignIn is on. Before that it can be
// tried out: opening any page with ?kakao shows the button in this tab, also
// after coming back from Kakao. Its colours, symbol, wording and corners are
// not ours to choose (developers.kakao.com, Kakao Login design guide): the
// words are "카카오 로그인" or "Login with Kakao" and nothing else.
const IN_KAKAOTALK = /KAKAOTALK/i.test(navigator.userAgent);
let kakaoOn = false;
function kakaoSignInOn() { return kakaoOn; }          // also asked by js/guest.js
function makeKakaoButton() {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'oauth-signin-btn kakao'; btn.onclick = () => signIn('kakao');
  btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#000" d="M9 .6C4.03.6 0 3.713 0 7.552c0 2.388 1.558 4.493 3.932 5.745l-.999 3.648c-.088.322.28.579.563.392l4.377-2.889c.37.036.745.057 1.127.057 4.97 0 9-3.113 9-6.953C18 3.713 13.97.6 9 .6"/></svg><span></span>';
  btn.querySelector('span').textContent = tr('kakaoLogin');
  return btn;
}
(function setUpAuthDialog() {
  const dialog = document.getElementById('auth-dialog'), intro = dialog.querySelector('p'), google = document.getElementById('google-signin-btn'), apple = document.getElementById('apple-signin-btn');
  const problem = document.createElement('p'); problem.id = 'signin-problem'; problem.className = 'signin-problem'; problem.hidden = true; problem.setAttribute('role', 'alert');
  intro.after(problem);
  if (tr('signInSameWay') !== 'signInSameWay') {      // (an i18n file older than this one)
    const same = document.createElement('p'); same.className = 'signin-note'; same.textContent = tr('signInSameWay');
    document.getElementById('auth-close').before(same);
  }
  function addKakao() {
    if (kakaoOn || tr('kakaoLogin') === 'kakaoLogin') return;
    kakaoOn = true;
    const btn = makeKakaoButton(); btn.id = 'kakao-signin-btn';
    if (CURRENT_LANG === 'ko' || IN_KAKAOTALK) google.before(btn); else apple.after(btn);
    intro.textContent = tr('signInIntroKakao');
    markLastSignIn();
  }
  let trying = new URLSearchParams(location.search).has('kakao');
  try { if (trying) sessionStorage.setItem('weavo.kakao.try', '1'); else trying = sessionStorage.getItem('weavo.kakao.try') === '1'; } catch (e) { /* storage blocked: on this page only */ }
  if (trying) addKakao(); else getSiteSettings().then(s => { if (s.kakaoSignIn === true) addKakao(); }).catch(() => {});
  markLastSignIn();
})();
// The small label on the button that worked last time.
function markLastSignIn() {
  const last = signInMethod.last(), word = tr('signInLastWay');
  for (const btn of document.querySelectorAll('#auth-dialog .oauth-signin-btn')) {
    let mark = btn.querySelector('.signin-last');
    if (btn.id !== `${last}-signin-btn` || word === 'signInLastWay') { if (mark) mark.remove(); continue; }
    if (!mark) { mark = document.createElement('span'); mark.className = 'signin-last'; mark.textContent = word; btn.append(mark); }
  }
}
document.getElementById('auth-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeAuthModal(); });

function goToMyProfile() { me.id ? (location.href = profileUrl(me.id)) : openAuthModal('top'); }
document.getElementById('myAvatar').onclick = goToMyProfile;
document.getElementById('myName').onclick = goToMyProfile;
document.getElementById('myName').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && !me.id) { e.preventDefault(); openAuthModal('top'); }
});
const deleteAcctCtaEl = document.getElementById('deleteAcctCta');
if (deleteAcctCtaEl) deleteAcctCtaEl.onclick = goToMyProfile;

// ---------- edit profile modal ----------
// Same normalize-then-validate approach the profile editor has always used:
// accept a bare domain (no scheme) by assuming https, then reject anything
// that still isn't a real http(s) URL.
function normalizeProfileUrl(raw) {
  const v = raw.trim();
  if (!v) return '';
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : null;
  } catch { return null; }
}
// Built once from LINK_PLATFORMS so the input fields always match the
// profiles.links keys read/written elsewhere.
(function buildEditProfileLinkFields() {
  const wrap = document.getElementById('ep-links-fields');
  for (const { key, label } of LINK_PLATFORMS) {
    const field = document.createElement('div'); field.className = 'field';
    const labelEl = document.createElement('label');
    labelEl.htmlFor = `ep-link-${key}`; labelEl.textContent = label + ' ';
    const hint = document.createElement('span'); hint.className = 'field-hint'; hint.textContent = tr('optionalHint');
    labelEl.appendChild(hint);
    const input = document.createElement('input');
    input.type = 'text'; input.id = `ep-link-${key}`;
    field.append(labelEl, input);
    wrap.appendChild(field);
  }
})();
(function buildEditProfileCountryOptions() {
  const select = document.getElementById('ep-country');
  // Where most members are from comes first — South Korea, then the United
  // States (2026-12-27) — and the rest by name.
  const first = ['410', '840'], rank = id => (first.indexOf(id) + 1) || first.length + 1;
  const countries = Object.entries(COUNTRY_NAMES)
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1].localeCompare(b[1], CURRENT_LANG === 'ko' ? 'ko' : 'en'));
  for (const [id, name] of countries) {
    const opt = document.createElement('option');
    opt.value = id; opt.textContent = name;
    select.appendChild(opt);
  }
})();
// Custom checkbox dropdown (not a native <select multiple>) — every option
// toggles on a plain left click instead of needing ctrl/cmd-click. Mirrors
// the add-to-exhibition dropdown pattern in lightbox.js (button + absolute
// menu of clickable <label> rows, closes on outside click / Escape).
function disabilityRowEl(key) {
  const row = document.createElement('label');
  row.className = 'ep-disabilities-row';
  const cb = document.createElement('input');
  cb.type = 'checkbox'; cb.id = `ep-disability-${key}`; cb.value = key;
  cb.onchange = () => {
    if (cb.checked) {
      const toClear = DISABILITY_EXCLUSIVE_KEYS.includes(key)
        ? DISABILITY_KEYS.filter(k => k !== key)
        : DISABILITY_EXCLUSIVE_KEYS;
      for (const otherKey of toClear) document.getElementById(`ep-disability-${otherKey}`).checked = false;
    }
    updateEpDisabilitiesSummary();
  };
  const span = document.createElement('span'); span.textContent = disabilityLabel(key);
  row.append(cb, span);
  return row;
}
(function buildEditProfileDisabilityOptions() {
  const menu = document.getElementById('ep-disabilities-menu');
  for (const key of DISABILITY_STANDALONE_KEYS) menu.appendChild(disabilityRowEl(key));
  const divider = document.createElement('div'); divider.className = 'ep-disabilities-divider';
  menu.appendChild(divider);
  for (const group of DISABILITY_GROUPS) {
    const groupLabel = document.createElement('div');
    groupLabel.className = 'ep-disabilities-group-label';
    groupLabel.textContent = disabilityGroupLabel(group.key);
    menu.appendChild(groupLabel);
    for (const key of group.keys) menu.appendChild(disabilityRowEl(key));
  }
})();
function updateEpDisabilitiesSummary() {
  const summary = document.querySelector('#ep-disabilities-btn .ep-disabilities-summary');
  const labels = getCheckedDisabilities().map(disabilityLabel);
  summary.textContent = labels.length ? labels.join(', ') : tr('selectDisabilitiesPlaceholder');
  summary.classList.toggle('has-value', labels.length > 0);
}
function getCheckedDisabilities() {
  return DISABILITY_KEYS.filter(key => document.getElementById(`ep-disability-${key}`).checked);
}
function setCheckedDisabilities(values) {
  const set = new Set(values || []);
  for (const key of DISABILITY_KEYS) document.getElementById(`ep-disability-${key}`).checked = set.has(key);
  updateEpDisabilitiesSummary();
}
function closeEpDisabilitiesMenu() {
  document.getElementById('ep-disabilities-menu').classList.remove('open');
  document.getElementById('ep-disabilities-btn').classList.remove('open');
  document.getElementById('ep-disabilities-btn').setAttribute('aria-expanded', 'false');
}
document.getElementById('ep-disabilities-btn').addEventListener('click', e => {
  e.stopPropagation();
  const menu = document.getElementById('ep-disabilities-menu');
  const willOpen = !menu.classList.contains('open');
  closeEpDisabilitiesMenu();
  if (!willOpen) return;
  menu.classList.add('open');
  const btn = document.getElementById('ep-disabilities-btn');
  btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
});
document.addEventListener('click', e => {
  if (!document.querySelector('.ep-disabilities-wrap').contains(e.target)) closeEpDisabilitiesMenu();
});
// `forced` = true is the first-sign-in onboarding flow, or any later
// sign-in before every mandatory field (username, country) has been set:
// no Cancel, no backdrop/Escape dismissal, until they're all filled in.
let profileEditRequired = false;
// Switching language navigates to the sibling page (see wireLangToggle in
// common.js), which would silently wipe out anything typed into a
// still-open edit-profile form (this is the only modal a user can be stuck
// behind mid-onboarding) — stash the in-progress field values so they can
// be restored if this same modal reopens right after.
const EP_DRAFT_KEY = 'weavoEpDraft';
function stashEditProfileDraftIfOpen() {
  if (!document.getElementById('edit-profile-modal').classList.contains('open')) return;
  const links = {};
  for (const { key } of LINK_PLATFORMS) links[key] = document.getElementById(`ep-link-${key}`).value;
  sessionStorage.setItem(EP_DRAFT_KEY, JSON.stringify({
    // wasOpen lets the boot path below put the dialog back after a reload we
    // did not ask for — iOS drops and reloads a page for its own reasons
    // (pull-to-refresh, memory pressure, a WebView host's refresh gesture),
    // and losing half-typed onboarding to it is the part that actually hurt.
    wasOpen: true,
    by: me.id, setup: profileEditRequired,   // whose, and from which of the two forms
    username: document.getElementById('ep-username').value,
    bio: document.getElementById('ep-bio').value,
    countryId: document.getElementById('ep-country').value,
    links,
    disabilities: getCheckedDisabilities(),
    memberType: epMemberTypeValue(),
    ...epEnglishDraft(),
  }));
}
// The page can go away without any of our code running first — a reload, a
// tab discard, the app being swapped out. pagehide fires for all of those on
// iOS (unload does not, reliably), so the draft is written there too.
window.addEventListener('pagehide', stashEditProfileDraftIfOpen);
// Safari fires this instead when the tab is backgrounded and may be discarded.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') stashEditProfileDraftIfOpen();
});
// ---------- blocked-users list (edit-profile modal) ----------
// Small, secondary section tucked into the same modal as the danger zone —
// this is the one surface that needs the *names* behind myBlockedIds (every
// other block-related UI only ever needs the id set itself), so it fetches
// those profiles fresh each time the modal opens rather than caching them.
async function renderBlockedUsersSection(forced) {
  const section = document.getElementById('ep-blocked-section');
  const list = document.getElementById('ep-blocked-list');
  if (!section || !list) return;
  document.getElementById('ep-blocked-title').textContent = tr('blockedUsersTitle');
  if (forced || !myBlockedIds.size) { section.style.display = 'none'; list.innerHTML = ''; return; }
  section.style.display = '';
  list.innerHTML = `<div class="ep-blocked-loading">${tr('loading')}</div>`;
  const ids = [...myBlockedIds];
  const read = cols => sb.from('profiles').select(cols).in('id', ids);
  const { data: profiles, error } = await (typeof selectProfiles === 'function' ? selectProfiles('id,username,avatar_url', read) : read('id,username,avatar_url'));
  if (error) { console.error('load blocked users error:', error); list.innerHTML = ''; return; }
  list.innerHTML = '';
  for (const p of (profiles || [])) {
    const row = document.createElement('div'); row.className = 'list-row ep-blocked-row';
    const shown = (typeof shownName === 'function' ? shownName(p) : p.username) || tr('anonymous');
    row.appendChild(miniAvatarEl(shown, p.avatar_url, p.id));
    const name = document.createElement('span'); name.className = 'list-name'; name.textContent = shown;
    row.appendChild(name);
    const unblockBtn = document.createElement('button');
    unblockBtn.type = 'button'; unblockBtn.className = 'ep-blocked-unblock'; unblockBtn.textContent = tr('unblockLabel');
    unblockBtn.onclick = async () => { await toggleUserBlock(p.id, unblockBtn); renderBlockedUsersSection(forced); };
    row.appendChild(unblockBtn);
    list.appendChild(row);
  }
}
// ---------- username rules (shared by first-login onboarding and profile edit) ----------
// Kept in sync with the profiles_username_format CHECK constraint
// (supabase_profiles_username_rules.sql): 2–30 chars, trimmed, no slash or
// backslash (those break the /artists/<handle> route), and a few reserved
// handles. Deliberately still permissive about spaces and non-Latin scripts,
// so names already in use ("Seojin Oh", "박건우", …) stay valid.
const USERNAME_RESERVED = ['me', 'admin', 'null', 'undefined', 'anonymous', 'weavo'];
function usernameFormatError(name) {
  const v = (name || '').trim();
  if (v.length < 2 || v.length > 30) return 'usernameTooShort';
  if (v.indexOf('/') >= 0 || v.indexOf('\\') >= 0) return 'usernameInvalidChars';
  if (USERNAME_RESERVED.includes(v.toLowerCase())) return 'usernameReserved';
  return null; // valid
}
// Case-insensitive existence check, excluding the signed-in user's own row so
// re-saving your current name never reads as "taken". Fetches a few ilike
// candidates and confirms an exact (lowercased) hit in JS, so a literal '_'
// in a name isn't mistaken for the LIKE wildcard.
async function usernameIsTaken(name) {
  const { data, error } = await sb.from('profiles').select('id,username').ilike('username', name).limit(5);
  if (error) { console.error('username availability check error:', error); return false; }
  return (data || []).some(r => (r.username || '').toLowerCase() === name.trim().toLowerCase() && r.id !== me.id);
}
// Live hint shown under the username field so people learn a name is taken or
// malformed while typing, instead of only after submitting.
let epUsernameCheckTimer = null;
let epUsernameCheckSeq = 0;
function setUsernameHint(text, color) {
  const hint = document.getElementById('ep-username-hint');
  if (!hint) return;
  if (!text) { hint.style.display = 'none'; hint.textContent = ''; return; }
  hint.textContent = text;
  hint.style.color = color || '';
  hint.style.display = '';
}
async function refreshUsernameHint() {
  const raw = document.getElementById('ep-username').value.trim();
  if (!raw) { setUsernameHint('', ''); return; }
  const fmtErr = usernameFormatError(raw);
  if (fmtErr) { setUsernameHint(tr(fmtErr), 'var(--accent-warm)'); return; }
  const seq = ++epUsernameCheckSeq;
  setUsernameHint(tr('usernameChecking'), 'var(--muted)');
  const taken = await usernameIsTaken(raw);
  if (seq !== epUsernameCheckSeq) return; // a newer keystroke already superseded this check
  setUsernameHint(taken ? tr('usernameTakenShort') : tr('usernameAvailable'), taken ? 'var(--accent-warm)' : '#2F7D4A');
}
// Propose a starter handle from the account name so first-login onboarding
// doesn't open on an empty required field. ASCII-folded for a clean URL; if the
// base is taken, append the smallest free number. Returns '' if nothing fits.
async function suggestUsername() {
  let base = (me.name || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '');
  if (base.length < 2) base = 'artist';
  base = base.slice(0, 24);
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? base : `${base}${i + 1}`;
    if (!usernameFormatError(candidate) && !(await usernameIsTaken(candidate))) return candidate;
  }
  return '';
}

function openEditProfileModal(profile, forced) {
  // Supabase's client re-fires onAuthStateChange (e.g. on a token refresh
  // triggered by the tab regaining focus after switching away and back)
  // with the same still-incomplete profile, and that handler calls
  // maybeRequireProfileSetup() -> openEditProfileModal() unconditionally.
  // Without this guard, every one of those redundant re-fires would
  // clobber whatever the user had already typed into the still-open
  // onboarding form back to the stale profile values.
  if (document.getElementById('edit-profile-modal').classList.contains('open')) return;
  profileEditRequired = !!forced;
  closeEpDisabilitiesMenu();
  renderBlockedUsersSection(forced);
  document.getElementById('ep-country').value = profile.country_id ? String(profile.country_id) : '';
  epPhotoBefore = cdnUrl(profile.avatar_url || me.avatar || '');
  epAvatarPicker.setExisting(epPhotoBefore);
  resetEpPhotoRow();
  document.getElementById('ep-username').value = profile.username || '';
  document.getElementById('ep-bio').value = profile.bio || '';
  for (const { key } of LINK_PLATFORMS) {
    document.getElementById(`ep-link-${key}`).value = (profile.links && profile.links[key]) || '';
  }
  setCheckedDisabilities(profile.disabilities);
  setEpMemberType(me.memberType, forced);
  setEpEnglish({ nameEn: me.nameEn, bioEn: me.bioEn });
  const draftRaw = sessionStorage.getItem(EP_DRAFT_KEY);
  if (draftRaw) {
    sessionStorage.removeItem(EP_DRAFT_KEY);
    try {
      const draft = JSON.parse(draftRaw);
      document.getElementById('ep-username').value = draft.username || '';
      document.getElementById('ep-bio').value = draft.bio || '';
      if (draft.countryId) document.getElementById('ep-country').value = draft.countryId;
      for (const { key } of LINK_PLATFORMS) {
        document.getElementById(`ep-link-${key}`).value = (draft.links && draft.links[key]) || '';
      }
      setCheckedDisabilities(draft.disabilities);
      if (draft.memberType) setEpMemberType(draft.memberType, forced, true);
      if (typeof draft.nameEn === 'string') setEpEnglish(draft, true);
    } catch (e) { console.error('restore edit-profile draft error:', e); }
  }
  document.getElementById('ep-error').textContent = '';
  document.getElementById('ep-dialog-title').textContent = forced ? (profile.username ? tr('completeYourProfile') : tr('welcomeToWeavo')) : tr('editProfile');
  const requiredNote = document.getElementById('ep-required-note');
  requiredNote.style.display = forced ? '' : 'none';
  requiredNote.textContent = profile.username
    ? tr('requiredNoteCountryOnly')
    : tr('requiredNoteFull');
  // Reset the live availability hint, then either validate the value that's
  // already there (edit / country-only re-onboarding) or, on a brand-new
  // first login with an empty required field, propose a starter handle.
  setUsernameHint('', '');
  const unameEl = document.getElementById('ep-username');
  if (forced && !unameEl.value.trim()) {
    suggestUsername().then(s => {
      // Only fill if the person hasn't started typing while we were checking,
      // and the modal is still the same open onboarding session.
      if (s && !unameEl.value.trim() && document.getElementById('edit-profile-modal').classList.contains('open')) {
        unameEl.value = s;
        refreshUsernameHint();
      }
    });
  } else if (unameEl.value.trim()) {
    refreshUsernameHint();
  }
  document.getElementById('ep-cancel').style.display = forced ? 'none' : '';
  document.getElementById('ep-danger-zone').style.display = forced ? 'none' : '';
  renderSetupExits(forced);
  document.getElementById('edit-profile-modal').classList.add('open');
  fitEpBios();
}
function closeEditProfileModal() {
  // Closed on purpose — nothing to restore next load.
  try { sessionStorage.removeItem(EP_DRAFT_KEY); } catch (e) { /* private mode */ }
  if (profileEditRequired) return;
  document.getElementById('edit-profile-modal').classList.remove('open');
  stopEpPhoto();
}
// ---------- profile photo from inside the site (js/profile-photo.js, 2026-12-24) ----------
// Two buttons under the photo box: the person's own character from the
// exhibition hall, and their own artworks. Built here like the member-type
// row below rather than in the 36 page copies of the dialog. What they do is
// in js/profile-photo.js, fetched with its stylesheet when one of them is
// first pressed: most openings of this dialog never need it.
const LATE_ASSET_QS = (() => { try { return new URL(document.currentScript.src).search; } catch (e) { return ''; } })();
const lateAssets = new Map();
// A script or stylesheet of the site fetched after the page itself, once. It
// carries this file's own ?v=, so a release swaps it together with the page
// (the bump tool rewrites only the tags in the HTML). Scripts asked for
// together run in that order; one that failed, or has not come after 20 s, may
// be asked for again.
function loadLateAsset(path) {
  if (!lateAssets.has(path)) {
    lateAssets.set(path, new Promise((resolve, reject) => {
      const css = path.endsWith('.css'), el = document.createElement(css ? 'link' : 'script');
      const fail = () => { clearTimeout(timer); el.remove(); lateAssets.delete(path); reject(new Error(`could not load ${path}`)); };
      const timer = setTimeout(fail, 20000);
      if (css) { el.rel = 'stylesheet'; el.href = path + LATE_ASSET_QS; }
      else { el.async = false; el.src = path + LATE_ASSET_QS; }
      el.onload = () => { clearTimeout(timer); resolve(); };
      el.onerror = fail;
      document.head.append(el);
    }));
  }
  return lateAssets.get(path);
}
let epPhotoBefore = '';   // the photo the dialog opened with ('' for none)
let epPhotoPress = 0;     // the last press; an older one still waiting for the file above is dropped
// A photo on its way into the box: of which kind, and a promise of whether it
// came. Save waits for it.
let epPhotoJob = null;
function trackEpPhoto(kind, came) {
  const job = epPhotoJob = { kind, came };
  came.finally(() => { if (epPhotoJob === job) epPhotoJob = null; });
}
function ensureEpPhotoRow() {
  let box = document.getElementById('ep-photo');
  if (box) return box;
  box = document.createElement('div');
  box.className = 'ep-photo';
  box.id = 'ep-photo';
  const button = (kind, icon, label) => `<button type="button" class="ep-photo-btn" data-photo="${kind}" aria-pressed="false"><span class="ui-ico ui-ico-${icon}" aria-hidden="true"></span><span>${escapeHtml(label)}</span></button>`;
  box.innerHTML = `<div class="ep-photo-row" role="group" aria-label="${escapeHtml(tr('epPhotoLabel'))}">
      ${button('character', 'doll', tr('epPhotoCharacter'))}
      ${button('artwork', 'image', tr('epPhotoArtwork'))}
    </div>
    <div class="ep-photo-line"><p class="ep-photo-say" role="status"></p></div>`;
  box.querySelectorAll('.ep-photo-btn').forEach(btn => {
    const kind = btn.dataset.photo;
    let last = -500;
    btn.onclick = e => {
      const twice = e.timeStamp - last < 500;   // a double click counts once
      last = e.timeStamp;
      if (twice || document.getElementById('ep-submit').disabled) return;   // (disabled: being saved)
      const came = pressEpPhoto(btn);
      if (kind === 'character') trackEpPhoto(kind, came);
      // "My artworks" only opens or folds the list. A photo being made from one
      // of them goes on; one of the character has been given up for it.
      else if (epPhotoJob && epPhotoJob.kind === 'character') epPhotoJob = null;
    };
  });
  document.getElementById('ep-avatar-picker').after(box);
  return box;
}
// Which button is working, until the file is here and keeps them itself.
function markEpPhotoBusy(btn) {
  document.querySelectorAll('.ep-photo-btn').forEach(b => b.setAttribute('aria-busy', String(b === btn)));
}
async function pressEpPhoto(btn) {
  const press = ++epPhotoPress;
  markEpPhotoBusy(btn);
  try {
    await Promise.all([loadLateAsset('/css/profile-photo.css'), loadLateAsset('/js/profile-photo.js')]);
    // Closed, or pressed again, while they were on their way: nothing to do.
    if (press !== epPhotoPress) return false;
    return await ProfilePhoto.press(btn.dataset.photo);
  } catch (e) {
    console.error('profile photo error:', e);
    if (press === epPhotoPress) { markEpPhotoBusy(null); toast(tr('epPhotoFailed')); }
    return false;
  }
}
// My character as a photo on this device (js/save-image.js): the button of my
// own profile page, and the one in the dialog. Nothing about the profile changes.
async function saveMyCharacter() {
  try {
    if (!window.SaveImage) await loadLateAsset('/js/save-image.js');
    SaveImage.tell(await SaveImage.show(async () => {
      ensureEpPhotoRow();
      await Promise.all([loadLateAsset('/css/profile-photo.css'), loadLateAsset('/js/profile-photo.js')]);
      return ProfilePhoto.large();
    }, SaveImage.name('weavo-character'), { title: tr('characterSaveTitle'), alt: tr('characterSaveAlt') }));
  } catch (e) { console.error('save character error:', e); toast(tr('saveImageFailed')); }
}
function resetEpPhotoRow() {
  const box = ensureEpPhotoRow();
  if (window.ProfilePhoto) ProfilePhoto.reset(); else markEpPhotoBusy(null);
  // No hall, no character (site option).
  getSiteSettings().then(s => { box.querySelector('[data-photo="character"]').hidden = s.hallEnabled === false; });
}
function stopEpPhoto() {
  epPhotoPress++;
  if (window.ProfilePhoto) ProfilePhoto.stop();
}

// ---------- member type: artist or member (supabase_member_type.sql) ----------
// Chosen on the sign-up form (default: member) and changeable in profile
// edit. The row is built here rather than in the 36 page copies of the
// dialog, right after the username field, and stays hidden while the type
// is unknown (me.memberType === '' — SQL not applied, or the read failed).
function ensureEpMemberTypeRow() {
  let row = document.getElementById('ep-member-type-row');
  if (row) return row;
  const unameInput = document.getElementById('ep-username');
  const unameField = unameInput && unameInput.closest('.field');
  if (!unameField) return null;
  row = document.createElement('div');
  row.className = 'field ep-member-type';
  row.id = 'ep-member-type-row';
  row.innerHTML = `<span class="ep-mt-label">${escapeHtml(tr('memberTypeLabel'))}</span>
    <div class="ep-mt-options" role="radiogroup" aria-label="${escapeHtml(tr('memberTypeLabel'))}">
      <label class="ep-mt-opt"><input type="radio" name="ep-member-type" value="member"><span><strong>${escapeHtml(tr('memberTypeMember'))}</strong><small>${escapeHtml(tr('memberTypeMemberHint'))}</small></span></label>
      <label class="ep-mt-opt"><input type="radio" name="ep-member-type" value="artist"><span><strong>${escapeHtml(tr('memberTypeArtist'))}</strong><small>${escapeHtml(tr('memberTypeArtistHint'))}</small></span></label>
    </div>
    <div class="field-note ep-mt-note" id="ep-mt-note" hidden></div>`;
  unameField.after(row);
  return row;
}
function epMemberTypeValue() {
  const row = document.getElementById('ep-member-type-row');
  if (!row || row.hidden) return null;
  const on = row.querySelector('input[name="ep-member-type"]:checked');
  return on ? on.value : null;
}
let epMemberTypeRun = 0;
function setEpMemberType(type, forced, fromDraft) {
  const row = ensureEpMemberTypeRow();
  if (!row) return;
  row.hidden = !me.memberType;
  if (row.hidden) return;
  const want = type === 'artist' ? 'artist' : 'member';
  row.querySelectorAll('input[name="ep-member-type"]').forEach(r => { r.checked = r.value === want; r.disabled = false; });
  const note = document.getElementById('ep-mt-note');
  note.hidden = true;
  if (fromDraft || forced || me.memberType !== 'artist') return;
  // Someone whose artworks are on the site stays an artist — as a member
  // their profile would hide those artworks. Checked once per opening.
  const run = ++epMemberTypeRun;
  sb.from('mosaic_submissions').select('id', { count: 'exact', head: true }).eq('author_id', me.id).is('parent_id', null)
    .then(({ count, error }) => {
      if (error || run !== epMemberTypeRun || !(count > 0)) return;
      row.querySelector('input[value="member"]').disabled = true;
      note.textContent = tr('memberTypeLocked');
      note.hidden = false;
    });
}

// ---------- bios that grow, English name and bio (0061_profile_english.sql, 2026-12-24) ----------
// Both bios start at about seven lines and grow with what is typed, up to a
// height after which they scroll inside, and say how much of the limit is
// used. The English pair is asked for on the Korean pages only; an English
// page never sends it, and tells those who have one where to change it. All
// of it is built here rather than in the 36 page copies of the dialog.
const BIO_MAX = 1000;
function growEpBio(el) {
  const dialog = document.getElementById('edit-profile-dialog');
  const at = dialog.scrollTop;            // the moment at 'auto' height must not move what is on screen
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  dialog.scrollTop = at;
  const count = document.getElementById(`${el.id}-count`);
  if (count) count.textContent = `${el.value.length.toLocaleString('en')}/${BIO_MAX.toLocaleString('en')}`;
}
function setupEpBio(el) {
  el.classList.add('ep-bio');
  const count = document.createElement('div');
  count.id = `${el.id}-count`; count.className = 'ep-count';
  el.after(count);
  el.addEventListener('input', () => growEpBio(el));
}
setupEpBio(document.getElementById('ep-bio'));
function fitEpBios() {
  for (const id of ['ep-bio', 'ep-bio-en']) {
    const el = document.getElementById(id);
    if (el && el.offsetParent) growEpBio(el);
  }
}
window.addEventListener('resize', () => {
  if (document.getElementById('edit-profile-modal').classList.contains('open')) fitEpBios();
});

function ensureEpEnglishRows() {
  if (document.getElementById('ep-name-en-row')) return;
  const nameRow = document.createElement('div');
  nameRow.className = 'field'; nameRow.id = 'ep-name-en-row';
  nameRow.innerHTML = `<label for="ep-name-en">${escapeHtml(tr('nameEnLabel'))} <span class="field-hint">${escapeHtml(tr('optionalHint'))}</span></label>
    <input type="text" id="ep-name-en" lang="en" maxlength="50" autocomplete="off" aria-describedby="ep-name-en-note">
    <div class="field-note ep-en-note" id="ep-name-en-note" aria-live="polite"></div>`;
  document.getElementById('ep-username').closest('.field').after(nameRow);
  const bioRow = document.createElement('div');
  bioRow.className = 'field'; bioRow.id = 'ep-bio-en-row';
  bioRow.innerHTML = `<label for="ep-bio-en">${escapeHtml(tr('bioEnLabel'))} <span class="field-hint">${escapeHtml(tr('optionalHint'))}</span></label>
    <textarea id="ep-bio-en" lang="en" maxlength="${BIO_MAX}" placeholder="${escapeHtml(tr('bioEnPlaceholder'))}"></textarea>`;
  const add = document.createElement('button');
  add.type = 'button'; add.id = 'ep-bio-en-add'; add.className = 'ep-en-add';
  add.textContent = tr('bioEnAdd');
  document.getElementById('ep-bio').closest('.field').after(add, bioRow);
  setupEpBio(document.getElementById('ep-bio-en'));
  const name = document.getElementById('ep-name-en');
  name.addEventListener('input', () => showNameEnNote(true));
  name.addEventListener('blur', () => showNameEnNote());
  add.onclick = () => { openEpBioEn(true); document.getElementById('ep-bio-en').focus(); };
}
function openEpBioEn(open) {
  document.getElementById('ep-bio-en-row').hidden = !open;
  document.getElementById('ep-bio-en-add').hidden = open;
  if (open) growEpBio(document.getElementById('ep-bio-en'));
}
// Kept in sync with profiles_name_en_format (0061_profile_english.sql); the
// database counts characters, not UTF-16 halves. Hangul is refused here only.
function nameEnError(name) {
  if (!name) return null;
  if (/\p{Script=Hangul}/u.test(name)) return 'nameEnHangul';
  if ([...name].length < 2 || [...name].length > 50) return 'nameEnLength';
  if (USERNAME_RESERVED.includes(name.toLowerCase())) return 'usernameReserved';
  return null;
}
function showNameEnNote(typing) {
  const note = document.getElementById('ep-name-en-note');
  let err = nameEnError(document.getElementById('ep-name-en').value.trim());
  if (typing && err === 'nameEnLength') err = null;   // the first letter is not a mistake yet
  const text = tr(err || 'nameEnNote');
  if (note.textContent !== text) note.textContent = text;   // a live region: said once
  note.classList.toggle('bad', !!err);
}
// The two fields are on this page's form: a Korean page, and columns that are there.
function epEnglishShown() {
  const row = document.getElementById('ep-name-en-row');
  return !!row && !row.hidden;
}
// Typed on a Korean page and carried by the draft through an English one
// (the language switch inside the dialog), so that it is there on the way back.
let epEnglishCarried = null;
function setEpEnglish(values, fromDraft) {
  const korean = window.CURRENT_LANG === 'ko';
  if (!fromDraft) epEnglishCarried = null;
  if (korean && me.englishFields) {
    ensureEpEnglishRows();
    document.getElementById('ep-name-en-row').hidden = false;
    document.getElementById('ep-name-en').value = values.nameEn || '';
    showNameEnNote();
    document.getElementById('ep-bio-en').value = values.bioEn || '';
    openEpBioEn(!!values.bioEn || !!values.bioEnOpen);
  } else {
    if (fromDraft) epEnglishCarried = { nameEn: values.nameEn, bioEn: values.bioEn, bioEnOpen: values.bioEnOpen };
    for (const id of ['ep-name-en-row', 'ep-bio-en-row', 'ep-bio-en-add']) {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    }
  }
  let note = document.getElementById('ep-english-note');
  // Saving here would drop what was typed over there: say so.
  const c = epEnglishCarried;
  const unsaved = !korean && !!c && ((c.nameEn || '').trim() !== me.nameEn || (c.bioEn || '').trim() !== me.bioEn);
  const tell = !korean && (unsaved || !!(me.nameEn || me.bioEn));
  if (tell && !note) {
    note = document.createElement('p');
    note.id = 'ep-english-note'; note.className = 'ep-english-note';
    document.getElementById('ep-required-note').after(note);
  }
  if (note) { note.hidden = !tell; note.textContent = tr(unsaved ? 'englishUnsavedNote' : 'englishElsewhereNote'); }
}
function epEnglishDraft() {
  if (!epEnglishShown()) return epEnglishCarried || {};
  return {
    nameEn: document.getElementById('ep-name-en').value,
    bioEn: document.getElementById('ep-bio-en').value,
    bioEnOpen: !document.getElementById('ep-bio-en-row').hidden,
  };
}

// Upload entry points (home hero, campaign "participate", profile) call
// this first: an artist goes straight on; a member is asked, kindly, to
// become an artist (one tap); a visitor signs in. An unknown type (SQL not
// applied) gates nothing — the site behaves as before.
async function ensureArtist() {
  if (!me.id) { openAuthModal(); return false; }
  if (me.memberType !== 'member') return true;
  const ok = await confirmDialog(tr('becomeArtistMessage'), { title: tr('becomeArtistTitle'), okLabel: tr('becomeArtistOk'), cancelLabel: tr('laterLabel') });
  if (!ok) return false;
  const { error } = await sb.from('profiles').update({ member_type: 'artist' }).eq('id', me.id);
  if (error) { console.error('become artist error:', error); toast(tr('couldNotSaveTryAgain')); return false; }
  me.memberType = 'artist';
  toast(tr('becameArtistToast'));
  document.dispatchEvent(new CustomEvent('weavo:membertype'));
  return true;
}
// The upload form on the signed-in person's own profile: opened in place
// when that profile is on screen, else reached by navigation
// (profile-view.js opens it for #upload).
function goToUpload() {
  const btn = document.getElementById('profileUploadBtn');
  if (btn && btn.dataset.owner === '1' && btn.offsetParent !== null) { btn.click(); return; }
  location.href = profileUrl(me.id) + '#upload';
}

// An artist with no artwork yet is asked, politely, for a first one — once
// per browser session (so at every sign-in, not on every page), and only
// once the profile is complete: the sign-up form comes first.
let artistNudgeAsked = false;
async function maybeNudgeArtist(now) {
  if (!me.id || me.memberType !== 'artist' || !me.username || !me.countryId) return;
  // Not on the page they have just come back to (signInTicket): they are here
  // to do something. Nothing is marked as asked, so the next page asks.
  if (signInTrip.came) return;
  if (!document.getElementById('confirm-modal')) return;   // 404 pages have no dialog
  const key = 'weavoArtistNudge.' + me.id;
  if (!now) {
    if (artistNudgeAsked) return;
    try { if (sessionStorage.getItem(key)) return; } catch (e) { /* private mode: once per page */ }
  }
  artistNudgeAsked = true;
  try { sessionStorage.setItem(key, '1'); } catch (e) { /* private mode */ }
  const { count, error } = await sb.from('mosaic_submissions').select('id', { count: 'exact', head: true }).eq('author_id', me.id).is('parent_id', null);
  if (error || count > 0) return;
  // Never over another dialog (a confirm already open, a form in progress).
  if (document.querySelector('.modal-overlay.open')) return;
  const ok = await confirmDialog(tr('artistNudgeMessage', { name: myShownName() }), { title: tr('artistNudgeTitle'), okLabel: tr('artistNudgeOk'), cancelLabel: tr('laterLabel') });
  if (ok) goToUpload();
}

// ---------- onboarding exits ----------
// The forced (first sign-in) modal cannot be dismissed — Esc, the backdrop
// and the Cancel button are all disabled so nobody ends up signed in without
// a username. That left no way out at all: the overlay covers the header's
// sign-out button, the session persists, so every visit reopened the form,
// and Google kept auto-picking the same account (2026-09-10). These two
// buttons are the way out, built here on demand rather than in the 30 page
// copies of the modal (like the header's admin link):
//   "Not now" — sign out, back to guest. The base profile row stays, so the
//   same account simply resumes onboarding next time.
//   "Cancel sign-up" — delete the account outright; there is nothing of the
//   person's to keep yet.
function renderSetupExits(forced) {
  let box = document.getElementById('ep-setup-exits');
  if (!forced) { if (box) box.style.display = 'none'; return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'ep-setup-exits';
    box.className = 'ep-setup-exits';
    const later = document.createElement('button');
    later.type = 'button'; later.id = 'ep-setup-later';
    later.onclick = leaveOnboardingAsGuest;
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.id = 'ep-setup-cancel'; cancel.className = 'danger';
    cancel.onclick = e => deleteMyAccount(e.currentTarget, { signup: true });
    box.append(later, cancel);
    const actions = document.querySelector('#edit-profile-dialog .modal-actions');
    (actions || document.getElementById('ep-required-note')).insertAdjacentElement('afterend', box);
  }
  document.getElementById('ep-setup-later').textContent = tr('setupLater');
  document.getElementById('ep-setup-cancel').textContent = tr('cancelSignup');
  box.style.display = '';
}
async function leaveOnboardingAsGuest() {
  profileEditRequired = false;
  closeEditProfileModal();
  await signOut(); // onAuthStateChange(SIGNED_OUT) resets `me` and the header
  toast(tr('setupLaterDone'));
}
const epAvatarPicker = setupPicker('ep-avatar-picker');
document.getElementById('ep-cancel').onclick = closeEditProfileModal;
document.getElementById('edit-profile-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeEditProfileModal(); });
// Debounced live username check while typing (see refreshUsernameHint).
document.getElementById('ep-username').addEventListener('input', () => {
  clearTimeout(epUsernameCheckTimer);
  epUsernameCheckTimer = setTimeout(refreshUsernameHint, 400);
});
document.getElementById('ep-submit').onclick = async () => {
  const errorEl = document.getElementById('ep-error');
  const username = document.getElementById('ep-username').value.trim();
  const bio = document.getElementById('ep-bio').value.trim();
  const countryId = document.getElementById('ep-country').value ? parseInt(document.getElementById('ep-country').value, 10) : null;
  if (!username) { errorEl.textContent = tr('usernameRequired'); return; }
  const usernameErr = usernameFormatError(username);
  if (usernameErr) { errorEl.textContent = tr(usernameErr); return; }
  const withEnglish = epEnglishShown();
  const nameEn = withEnglish ? document.getElementById('ep-name-en').value.trim() : '';
  const bioEn = withEnglish ? document.getElementById('ep-bio-en').value.trim() : '';
  const nameEnErr = nameEnError(nameEn);
  if (nameEnErr) {
    errorEl.textContent = `${tr('nameEnLabel')}: ${tr(nameEnErr)}`;
    showNameEnNote();
    document.getElementById('ep-name-en').focus();
    return;
  }
  if (!countryId) { errorEl.textContent = tr('pleaseSelectCountry'); return; }
  const links = {};
  for (const { key, label } of LINK_PLATFORMS) {
    const normalized = normalizeProfileUrl(document.getElementById(`ep-link-${key}`).value);
    if (normalized === null) { errorEl.textContent = tr('invalidLinkUrl', { label }); return; }
    if (normalized) links[key] = normalized;
  }
  errorEl.textContent = '';
  const btn = document.getElementById('ep-submit');
  btn.disabled = true;
  // A photo asked for a moment ago may still be on its way (js/profile-photo.js).
  // One that fails has said so by itself; nothing is saved without it.
  if (epPhotoJob && !(await epPhotoJob.came)) { btn.disabled = false; return; }
  const avatarFile = epAvatarPicker.getFile();
  let avatarUrl; // undefined = leave unchanged; null = removed; string = new upload
  if (avatarFile) {
    avatarUrl = await uploadImage(avatarFile);
    if (!avatarUrl) { btn.disabled = false; return; }
  } else if (epAvatarPicker.wasRemoved()) {
    avatarUrl = null;
  }
  const disabilities = getCheckedDisabilities();
  const payload = { id: me.id, username, bio: bio || null, links, country_id: countryId, disabilities };
  if (avatarUrl !== undefined) payload.avatar_url = avatarUrl;
  const memberType = epMemberTypeValue();   // null while the column is unknown (row hidden)
  if (memberType) payload.member_type = memberType;
  // On an English page the pair is left out altogether: what is stored stays.
  if (withEnglish) { payload.name_en = nameEn || null; payload.bio_en = bioEn || null; }
  let error, englishLost = false;
  for (;;) {
    ({ error } = await sb.from('profiles').upsert(payload));
    if (!error || !isSchemaMismatchError(error)) break;
    // A column whose SQL is not applied (yet): save everything else.
    if ('name_en' in payload && (/name_en|bio_en/.test(String(error.message || '')) || !payload.member_type)) {
      delete payload.name_en; delete payload.bio_en;
      englishLost = nameEn !== me.nameEn || bioEn !== me.bioEn;
    } else if (payload.member_type) delete payload.member_type;
    else break;
  }
  btn.disabled = false;
  if (error) {
    console.error('profile upsert error:', error);
    errorEl.textContent = error.code === '23505' ? tr('usernameTaken') : tr('couldNotSaveTryAgain');
    return;
  }
  myProfileSaves++;
  me.username = username || '';
  if ('name_en' in payload) {
    me.nameEn = nameEn; me.bioEn = bioEn;
    if (typeof dropEnglishNames === 'function') dropEnglishNames();
  }
  me.countryId = countryId;
  me.disabilities = disabilities;
  const becameArtist = payload.member_type === 'artist' && me.memberType !== 'artist';
  if (payload.member_type) me.memberType = payload.member_type;
  if (avatarUrl !== undefined) me.avatar = avatarUrl || '';
  updateIdentityUI(); // the header shows the username now, so refresh it on every save, not just avatar changes
  const wasRequired = profileEditRequired;
  profileEditRequired = false;
  document.getElementById('ep-cancel').style.display = '';
  closeEditProfileModal();
  toast(englishLost ? tr('englishNotSavedToast') : wasRequired ? tr('welcomeToast') : tr('profileSavedToast'));
  document.dispatchEvent(new CustomEvent('weavo:profilesaved'));
  if (typeof window.onProfileSaved === 'function') window.onProfileSaved();
  if (payload.member_type) document.dispatchEvent(new CustomEvent('weavo:membertype'));
  // A new artist with nothing uploaded yet is asked for a first artwork now,
  // not only at the next sign-in.
  if (becameArtist) maybeNudgeArtist(true);
};

// Removes every file this user has ever uploaded to the `artwork` bucket —
// avatar + artwork originals live under `${uid}/...`, thumbnails under
// `thumb/${uid}/...` (see common.js's uploadImage/uploadArtworkImage). The
// delete_own_account() RPC below only cleans up database rows (Storage
// objects aren't reachable from plain SQL — see supabase_delete_account_storage.sql
// for the RLS policies this needs), and this has to run *before* that RPC:
// once the account is gone, auth.uid() no longer matches anything, and
// those policies stop letting these calls through. Best-effort — a failed
// cleanup here shouldn't block the actual account deletion, so errors are
// logged rather than surfaced.
async function deleteMyStorageFiles() {
  for (const prefix of [me.id, `thumb/${me.id}`, `display/${me.id}`]) {
    const { data: entries, error: listErr } = await sb.storage.from('artwork').list(prefix);
    if (listErr) { console.error('list storage files error:', listErr); continue; }
    if (!entries || !entries.length) continue;
    const { error: removeErr } = await sb.storage.from('artwork').remove(entries.map(e => `${prefix}/${e.name}`));
    if (removeErr) console.error('remove storage files error:', removeErr);
  }
}

// Permanently deletes the signed-in user's account. The actual delete
// happens server-side via the delete_own_account() RPC (supabase_delete_account.sql)
// — the client SDK has no self-serve "delete my account" call, only an
// admin API that needs a service-role key that must never reach the
// browser. That function drops the auth.users row, which cascades to
// profiles, submissions, comments, and follows. Shared by the edit-profile
// danger zone and the onboarding "cancel sign-up" exit; during onboarding
// there is no username to type back and nothing of the person's to lose
// yet, so that path asks a plain yes/no instead.
async function deleteMyAccount(btn, { signup = false } = {}) {
  // "Cancel sign-up" asks only yes or no, so it is for accounts that have
  // nothing yet: the database is asked first, whatever this page believes. Not
  // answered, and nothing is deleted; signed up after all, and the form closes;
  // a username but no country yet, and that name has to be typed as always.
  if (signup) {
    btn.disabled = true;
    const { data, error } = await sb.from('profiles').select('username,country_id').eq('id', me.id).maybeSingle();
    btn.disabled = false;
    if (error) { console.error('check before delete error:', error); document.getElementById('ep-error').textContent = tr('couldNotDeleteAccount'); return; }
    if (data && data.username && data.country_id) { await loadMyProfile(); updateIdentityUI(); maybeRequireProfileSetup(); return; }
    if (data && data.username) { me.username = data.username; signup = false; }
  }
  const proceed = await confirmDialog(
    signup ? tr('cancelSignupMessage') : tr('deleteAccountMessage', { username: me.username }),
    signup
      ? { title: tr('cancelSignupTitle'), okLabel: tr('cancelSignupConfirmLabel') }
      : { title: tr('deleteAccountTitle'), okLabel: tr('deleteAccountConfirmLabel'), confirmText: me.username }
  );
  if (!proceed) return;
  btn.disabled = true;
  await deleteMyStorageFiles();
  const { error } = await sb.rpc('delete_own_account');
  if (error) {
    console.error('delete account error:', error);
    btn.disabled = false;
    document.getElementById('ep-error').textContent = tr('couldNotDeleteAccount');
    return;
  }
  profileEditRequired = false; // the forced modal may close now — the account is gone
  closeEditProfileModal();
  await signOut();
  toast(tr(signup ? 'signupCancelled' : 'accountDeleted'));
  location.href = `/${CURRENT_LANG}/`; // home, as a guest again
}
document.getElementById('ep-delete-account').onclick = e => deleteMyAccount(e.currentTarget);

wireLangToggle();
document.querySelectorAll('.lang-btn').forEach(btn => {
  const original = btn.onclick;
  if (original) {
    btn.onclick = () => { stashEditProfileDraftIfOpen(); original(); };
  }
});

// ---------- global Escape key: close whatever modal is open ----------
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const confirmModal = document.getElementById('confirm-modal');
  if (confirmModal.classList.contains('open')) { document.getElementById('confirm-cancel').click(); return; }
  if (typeof window.closeLightbox === 'function' && document.getElementById('lightbox-modal')?.classList.contains('open')) { window.closeLightbox(); return; }
  if (document.getElementById('ep-disabilities-menu').classList.contains('open')) { closeEpDisabilitiesMenu(); return; }
  const editModal = document.getElementById('edit-profile-modal');
  if (editModal.classList.contains('open')) { closeEditProfileModal(); return; }
  const anyOpen = document.querySelector('.modal-overlay.open');
  if (anyOpen) anyOpen.classList.remove('open');
});

// ---------- visitor count (admin "Visitors" section) ----------
// One visit per browser per Asia/Seoul day (the database then counts a member
// once however many browsers tell of them, updates/0135_member_once.sql): a
// member when a session is
// present, a guest otherwise. Somebody counted as a guest who then signs in
// is moved over to the members (p_was_guest, supabase/updates/
// 0065_visit_once.sql) instead of being counted twice, and a member who
// signs out is not counted again. The RPC itself decides the kind from
// auth.uid(), so the client cannot pose as a member; all it does is not
// call twice. localStorage remembers what was already counted today, an
// in-memory set stops the two boot paths (authReady and onAuthStateChange)
// from racing, and bots that run JavaScript are skipped by user agent.
// Never throws — a page must never break over statistics — and a missing
// RPC (SQL not applied yet) is marked as done for the day too, so it costs
// one request per browser per day rather than one per page view.
const visitKindsTried = new Set();
function visitDayKst() {
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()); }
  catch (e) { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
}
function visitMark(day) {
  let mark = {};
  try { mark = JSON.parse(localStorage.getItem('weavoVisit') || '{}') || {}; } catch (e) { mark = {}; }
  return mark.day === day ? mark : { day };
}
function saveVisitMark(mark) {
  try { localStorage.setItem('weavoVisit', JSON.stringify(mark)); } catch (e) { /* private mode: at most one call per page instead */ }
}
// Programs that open pages: nothing is kept from them, they are only never
// counted. Not all of them say "bot": Google Ads looks at the pages its ads lead
// to with "pageburst", which runs the page like a browser does
// (developers.google.com/search/docs/crawling-indexing/google-special-case-crawlers).
// "compatible;" is how programs put their name in; no browser of today has it.
// js/hall-steps.js and js/portfolio.js use this one; functions/app.js, whose page
// does not load this file, has the same words in a line of its own.
const PROGRAMS = /bot|crawl|spider|slurp|headless|lighthouse|pageburst|google-|-google|googleother|google web preview|compatible;/i;
const byProgram = () => !!navigator.webdriver || PROGRAMS.test(navigator.userAgent);
async function recordVisitOnce() {
  try {
    if (byProgram()) return;
    const kind = me.id ? 'member' : 'guest';
    if (visitKindsTried.has(kind) || visitKindsTried.has('member')) return;
    visitKindsTried.add(kind);
    const day = visitDayKst(), mark = visitMark(day);
    if (mark[kind] || mark.member) return;
    // Written down before it is sent: signing in tells every open tab at
    // once, and only one of them is to move the guest.
    saveVisitMark({ ...mark, [kind]: true });
    const moved = kind === 'member' && mark.guest, missing = e => !!e && (e.code === 'PGRST202' || e.code === '42883');
    let error = null;
    if (moved) ({ error } = await sb.rpc('record_visit', { p_was_guest: true }));
    if (!moved || missing(error)) ({ error } = await sb.rpc('record_visit')); // (missing: update 0065 not applied yet)
    if (error && !missing(error)) { // network etc.: try again on the next page
      visitKindsTried.delete(kind);
      const now = visitMark(day); delete now[kind]; saveVisitMark(now);
    }
  } catch (e) { /* statistics never break a page */ }
}

// ---------- the hall and the app among those visitors ----------
// Two further counts of the same devices, once a day each (supabase/updates/
// …_hall_app_visits.sql): whether this one opened the exhibition hall, as a
// member or as a guest, and whether it came in the Weavo app, whose WebView
// adds "WeavoApp/<version> (ios|android)" to the user agent. Next to
// recordVisitOnce(), which knows nothing of it, and after the same rules: a
// guest of the hall who is found signed in later that day, on whatever page,
// is moved over to the members.
// With nothing to count there is no request, and the hall and the app go
// together in one. What has been counted is kept under a key of its own and
// written down before it is sent. It is never sent again that day: an answer
// that says no (the update has not been applied yet) ends it for the day,
// and a request that got lost may well have arrived.
const placeKindsTried = new Set();
let placesKept = null;        // the same mark for this page alone, where storage is blocked
async function recordPlacesOnce() {
  const KEY = 'weavoVisitPlaces', ua = navigator.userAgent;
  const read = day => {
    let mark = placesKept;
    try { mark = JSON.parse(localStorage.getItem(KEY)) || mark; } catch (e) { /* storage blocked */ }
    return mark && mark.day === day ? mark : { day };
  };
  const save = mark => { placesKept = mark; try { localStorage.setItem(KEY, JSON.stringify(mark)); } catch (e) { /* private mode: at most one call per page instead */ } };
  try {
    if (byProgram()) return;
    const kind = me.id ? 'member' : 'guest';
    if (placeKindsTried.has(kind) || placeKindsTried.has('member')) return;
    placeKindsTried.add(kind);
    const day = visitDayKst(), mark = read(day);
    if (mark.off) return;
    const moved = kind === 'member' && !!mark.guest && !mark.member;
    const hall = moved || (!mark.guest && !mark.member && /^\/(ko|en)\/hall(\.html)?\/?$/.test(location.pathname));
    const app = mark.app || !/WeavoApp/.test(ua) ? null : (ua.match(/WeavoApp\/[^\s()]* \((ios|android)\)/i) || [, 'other'])[1].toLowerCase();
    if (!hall && !app) return;
    save({ ...mark, ...(hall && { [kind]: true }), ...(app && { app: true }) });
    const { error, status } = await sb.rpc('record_hall_app_visit', { p_hall: hall, p_was_guest: moved, p_app: app });
    if (error && status) save({ ...read(day), off: true });      // (no status: the connection was lost, or the page left)
  } catch (e) { /* statistics never break a page */ }
}

// ---------- how long people stay (the admin page's Members tab) ----------
// The last visit of each member, and the visits of guests: when they came, when
// they left, how long they looked (supabase/updates/0133_member_visits.sql and
// 0134_guest_visits.sql, which count by their own clock). A page tells it is
// being looked at when it opens and once a minute while it is on screen, and
// says so once more when it is put away. That last word is sent with keepalive,
// or it would be lost with the page; a member's needs the token at hand, since
// there is no time left to ask for one.
// A guest has a number made up here for this one visit: every tab uses the same,
// and half an hour after the last word it is thrown away. Who signs in takes the
// guest off the list again, and who was a member today is no guest afterwards
// (the visitor count sees it the same way).
// A guest's page says besides whether it is the hall or another page — one of two
// words, never its address — and once a visit that it has been touched: visits
// without that are mostly programs (0138_hall_steps.sql; to a database without
// it the new words mean "here"). Two kinds of tabs open: the last one to speak.
// Switched off, or not applied yet: nobody is asked for ten minutes.
// Never throws, and nothing waits for it.
// By the visitor's own hand: not a script's doing, nor a key that is held to do
// something else, or to leave the page.
function byHand(e) { return e.isTrusted && (e.type !== 'keydown' || !(e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Shift|Control|Alt|AltGraph|Meta|CapsLock|NumLock|Escape|Unidentified)$/.test(e.key))); }
const memberStay = (() => {
  const EVERY = 60000, REST = 600000, OVER = 1800000, GUEST = 'weavoGuestVisit', UA = navigator.userAgent;
  let kind = '', token = '', timer = 0, told = false, kept = null;
  const bot = byProgram();
  const restKey = () => (kind === 'guest' ? 'weavoStayRestGuest' : 'weavoStayRest'), resting = {};
  function restUntil() {
    let at = resting[kind] || 0;
    try { at = Math.max(at, Number(sessionStorage.getItem(restKey())) || 0); } catch (e) { /* storage blocked */ }
    return at;
  }
  const device = () => {
    const app = UA.match(/WeavoApp\/[^\s()]* \((ios|android)\)/i);
    if (app) return 'app_' + app[1].toLowerCase();
    if (/iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)) return 'ios';
    return /Android/.test(UA) ? 'android' : /Windows|Macintosh|Linux|CrOS/.test(UA) ? 'pc' : 'other';
  };
  function visit() {        // this browser's visit as a guest, or null when there is none going on
    let v = kept;
    try { v = JSON.parse(localStorage.getItem(GUEST) || 'null') || v; } catch (e) { /* storage blocked: this page alone */ }
    return v && v.id && Math.abs(Date.now() - v.at) < OVER ? v : null;
  }
  function guest() {        // the same, begun if need be, and heard of now
    const v = visit() || { id: '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)) };
    kept = { id: v.id, at: Date.now(), ...(v.touched && { touched: true }) };
    try { localStorage.setItem(GUEST, JSON.stringify(kept)); } catch (e) { /* storage blocked */ }
    return v.id;
  }
  function joined() {       // the guest has signed in
    const v = visit(); kept = null;
    try { localStorage.removeItem(GUEST); } catch (e) { /* storage blocked */ }
    if (v && !bot) sb.rpc('guest_here', { p_id: v.id, p_state: 'member' }).then(() => {}, () => {});
  }
  function stop() { clearInterval(timer); timer = 0; }
  function rest() {
    stop(); told = false; resting[kind] = Date.now() + REST;
    try { sessionStorage.setItem(restKey(), String(resting[kind])); } catch (e) { /* this page alone then */ }
  }
  const where = () => (/^\/(ko|en)\/hall(\.html)?\/?$/.test(location.pathname) ? 'hall' : 'site');
  async function here() {
    const as = kind;
    if (!as || document.hidden || Date.now() < restUntil()) return;
    told = true;
    try {
      const { data, error } = await (as === 'guest' ? sb.rpc('guest_here', { p_id: guest(), p_device: device(), p_state: where() }) : sb.rpc('member_here'));
      if (as === kind && (error ? error.code === 'PGRST202' || error.code === '42883' : data === false)) rest();
    } catch (e) { /* no network: the next minute tells */ }
  }
  function start() { if (!bot && kind && !timer && !document.hidden) { timer = setInterval(here, EVERY); here(); touch(); } }
  // The first touch of a guest's visit, whichever page it is on. One from before
  // it was known whose page this is waits for start().
  let touched = false;
  const HANDS = ['pointerdown', 'keydown', 'wheel'], hand = e => { if (byHand(e)) { touched = true; touch(); } }, ears = { passive: true, capture: true };
  function touch() {
    if (!touched || !kind) return;
    for (const t of HANDS) removeEventListener(t, hand, ears);
    if (kind !== 'guest' || document.hidden || Date.now() < restUntil() || (visit() || {}).touched) return;
    const id = guest(); kept = { id, at: Date.now(), touched: true };
    try { localStorage.setItem(GUEST, JSON.stringify(kept)); } catch (e) { /* storage blocked */ }
    // The touch may be on a link that leads away: this has to outlive the page.
    fetch(SUPABASE_URL + '/rest/v1/rpc/guest_here', { method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id, p_device: device(), p_state: 'touch' }) }).catch(() => {});
  }
  if (!bot) for (const t of HANDS) addEventListener(t, hand, ears);
  function leave() {
    stop();
    if (!told || !kind) return;
    told = false;
    try {
      const member = kind === 'member', headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
      if (member) headers.Authorization = 'Bearer ' + token;
      fetch(SUPABASE_URL + '/rest/v1/rpc/' + (member ? 'member_here' : 'guest_here'), { method: 'POST', keepalive: true, headers,
        body: JSON.stringify(member ? { p_leaving: true } : { p_id: guest(), p_state: 'leave' }) }).catch(() => {});
    } catch (e) { /* statistics never break a page */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else start(); });
  addEventListener('pagehide', leave);
  addEventListener('pageshow', e => { if (e.persisted) start(); });
  return {
    session(s) {            // whose page this is, as soon as that is known
      try {
        token = (s && s.access_token) || '';
        const was = kind; kind = token ? 'member' : was === 'member' || visitMark(visitDayKst()).member ? '' : 'guest';
        if (kind !== was) { stop(); told = false; if (kind === 'member') joined(); }
        start();
      } catch (e) { /* statistics never break a page */ }
    },
    leave,
  };
})();

// ---------- today's visitors beside the logo (admins only) ----------
// So that an admin need not open /{lang}/admin for it (2026-12-25). The same
// numbers as there (admin_visit_stats, which refuses everybody else), for
// one day. Made on demand like the admin link: no other visitor gets the
// element or the request. The answer is kept for VISITS_FRESH in this tab,
// so going from page to page shows it at once and does not ask every time;
// a page left open asks again while it is on screen. Beside it, how many
// people are in the exhibition hall at this moment (hallNow, below).
const VISITS_KEY = 'weavoVisitsToday', VISITS_FRESH = 60000;
let visitsAsking = false, visitsTimer = 0;
function visitsKept() {
  try { const v = JSON.parse(sessionStorage.getItem(VISITS_KEY) || 'null'); return v && v.id === me.id && v.day === visitDayKst() ? v : null; } catch (e) { return null; }
}
function drawVisitsToday(v) {
  const logo = document.getElementById('logoHome'); let el = document.getElementById('visitsToday');
  if (!v) { if (el) el.hidden = true; return; }
  if (!el) {
    if (!logo || !logo.closest('.topnav')) return;
    el = visitsPill('visitsToday', 'people', 'admin#members');       // (who they were: the latest visits are at the top there)
  }
  const total = visitsNum(v.guests + v.members), split = { members: visitsNum(v.members), guests: visitsNum(v.guests) };
  fillVisitsPill(el, `${tr('visitsToday')} ${total}`, tr('visitsSplit', split), tr('visitsTodayTip', { total, ...split }));
}
const visitsNum = n => Number(n || 0).toLocaleString(CURRENT_LANG === 'ko' ? 'ko-KR' : 'en-US');
// One box for the logo and what is beside it: the header is a grid on wide screens, with a column for each child.
function visitsPill(id, icon, page) {
  const logo = document.getElementById('logoHome'); let side = logo.closest('.logo-side');
  if (!side) { side = document.createElement('div'); side.className = 'logo-side'; logo.replaceWith(side); side.append(logo); side.closest('.topnav').classList.add('has-visits'); }
  const el = document.createElement('a'); el.id = id; el.className = 'visits-today'; el.href = `/${CURRENT_LANG}/${page}`;
  el.innerHTML = `<span class="hi hi-${icon}" aria-hidden="true"></span><span class="visits-text"><b></b><small></small></span>`;
  side.append(el); return el;
}
function fillVisitsPill(el, first, second, tip) {
  el.querySelector('b').textContent = first; el.querySelector('small').textContent = second;
  el.title = tip; el.setAttribute('aria-label', tip); el.hidden = false;
}

// ---------- who is in the hall right now (admins only) ----------
// Everybody in the hall, whichever room, is in the Presence of one channel:
// members in one, guests in another (js/hall-net.js HEADS, OPEN_HEADS). An admin's
// page looks on there without entering, so it is never counted itself and nobody
// is told of it. Only numbers are taken from it. The database is not asked.
// Members are counted once, however many windows they have; guests by the number
// their page has made up. Guests beyond hallGuestMax are alone and not seen here either.
const hallNow = (() => {
  const NAMES = ['hall:main-0:1', 'open:main-0:1'], WHO = [/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, /^g[0-9a-z]{14}$/], LINGER = 60000;
  let lines = [], heads = [null, null], turn = 0, leaving = 0;            // heads: members, guests; null: not known
  const wanted = () => { const logo = me.isAdmin && document.getElementById('logoHome'); return !!logo && !!logo.closest('.topnav'); };        // (never on the hall's own page: it is in those channels itself)
  function draw() {
    let el = document.getElementById('hallNow'); const [members, guests] = heads;
    if (members == null || !wanted() || !document.getElementById('visitsToday')) { if (el) el.hidden = true; return; }
    if (!el) el = visitsPill('hallNow', 'gallery', 'hall');
    const total = visitsNum(members + (guests || 0));
    fillVisitsPill(el, tr('hallNow', { total }), tr('hallNowSplit'), guests == null ? tr('hallNowTipMembers', { total }) : tr('hallNowTip', { total, members: visitsNum(members), guests: visitsNum(guests) }));
  }
  function stop() { turn++; clearTimeout(leaving); leaving = 0; const old = lines; lines = []; for (const c of old) Promise.resolve(sb.removeChannel(c)).catch(() => {}); }
  async function start() {
    clearTimeout(leaving); leaving = 0; if (lines.length || !wanted() || document.hidden) return;
    const mine = ++turn; try { await sb.realtime.setAuth(); } catch (e) { /* then the server says no */ }
    if (mine !== turn || !wanted()) return;
    lines = NAMES.map((name, i) => {
      const c = sb.channel(name, { config: { private: true } });
      const look = () => { if (mine !== turn) return; heads[i] = Object.keys(c.presenceState()).filter(id => WHO[i].test(id)).length; draw(); };
      let inn = false;
      return c.on('presence', { event: 'sync' }, () => { if (inn) look(); }).subscribe((state, err) => {
        if (mine !== turn) return;
        if (state === 'SUBSCRIBED') { inn = true; setTimeout(look, 1200); return; }            // (where nobody is, it may say nothing)
        inn = false; heads[i] = null; draw();
        // Refused: that is switched off, or I am not to see guests. It would only be asked again and again.
        if (/unauthori[sz]ed|permission/i.test(String((err && err.cause && err.cause.reason) || (err && err.message) || ''))) Promise.resolve(sb.removeChannel(c)).catch(() => {});
      });
    });
  }
  return {
    draw,
    update() { if (!wanted()) { if (lines.length) stop(); heads = [null, null]; draw(); } else if (!document.hidden) start(); else if (lines.length && !leaving) leaving = setTimeout(stop, LINGER); },
  };
})();
// ---------- the last deploy of the site (admins only) ----------
// When it was and which version, as the last of the pills beside the logo
// (2027-01-02); what it changed is in the log it leads to. From /deploys/last.json
// (functions/deploys/), not the database, and kept in this tab for DEPLOY_FRESH.
const lastDeploy = (() => {
  const KEY = 'weavoLastDeploy', DEPLOY_FRESH = 300000; let asking = false;
  const kept = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  function draw(d) {
    let el = document.getElementById('lastDeploy'); const logo = document.getElementById('logoHome'), at = d && new Date(d.at);
    if (!me.isAdmin || !d || isNaN(at)) { if (el) el.hidden = true; return; }
    if (!el) { if (!logo || !logo.closest('.topnav')) return; el = visitsPill('lastDeploy', 'clock', 'admin#log'); el.closest('.topnav').classList.add('has-deploy'); }
    const two = n => String(n).padStart(2, '0'), when = `${at.getFullYear()}.${at.getMonth() + 1}.${at.getDate()} ${two(at.getHours())}:${two(at.getMinutes())}`;
    const title = (d.title && (d.title[CURRENT_LANG] || d.title.ko)) || '', version = d.version || d.id;
    fillVisitsPill(el, tr('deployLast', { when }), tr('deployVersion', { version }), tr('deployTip', { when, version, title }));
  }
  async function update() {
    if (!me.isAdmin) { draw(null); return; }
    const k = kept(); draw(k); if (asking || document.hidden || (k && Date.now() - k.got < DEPLOY_FRESH)) return;
    asking = true;
    try {
      const r = await fetch('/deploys/last.json', { cache: 'no-store' }); if (!r.ok) return; const d = await r.json(); d.got = Date.now();
      try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode: asked again on the next page */ }
      draw(d);
    } catch (e) { /* what is shown stays */ } finally { asking = false; }
  }
  return { update };
})();

async function showVisitsToday() {
  hallNow.update(); lastDeploy.update();
  if (!me.isAdmin) { clearInterval(visitsTimer); visitsTimer = 0; drawVisitsToday(null); return; }
  const kept = visitsKept(); drawVisitsToday(kept); hallNow.draw();
  if (!visitsTimer) visitsTimer = setInterval(() => { if (!document.hidden) showVisitsToday(); }, VISITS_FRESH * 2);
  if (visitsAsking || document.hidden || (kept && Date.now() - kept.at < VISITS_FRESH)) return;
  const id = me.id; visitsAsking = true;
  try {
    const { data, error } = await sb.rpc('admin_visit_stats', { p_days: 1 });
    const row = !error && Array.isArray(data) && data[data.length - 1];
    if (!row || me.id !== id || !me.isAdmin) return;            // (the statistics are not set up, or no network: what is shown stays)
    const v = { id, day: visitDayKst(), at: Date.now(), guests: Number(row.guests) || 0, members: Number(row.members) || 0 };
    try { sessionStorage.setItem(VISITS_KEY, JSON.stringify(v)); } catch (e) { /* private mode: asked again on the next page */ }
    drawVisitsToday(v); hallNow.draw();
  } catch (e) { /* statistics never break a page */ } finally { visitsAsking = false; }
}
document.addEventListener('visibilitychange', () => { if (me.isAdmin) { if (document.hidden) hallNow.update(); else showVisitsToday(); } });

// ---------- boot ----------
sb.auth.onAuthStateChange(async (_event, session) => {
  if (signInTrip.follow(!!session)) return;     // on the way back to where they signed in from
  setMe(session);
  if (!me.id) myBlockedIds = new Set();
  if (session) signInMethod.settle(session.user);
  if (me.id) { await loadMyProfile(); upsertBaseProfile(); }
  updateIdentityUI();
  maybeRequireProfileSetup();
  maybeNudgeArtist();
  if (_event === 'SIGNED_IN') { recordVisitOnce(); recordPlacesOnce(); } // a guest who signs in now counts as a member instead
  memberStay.session(session);
  // Lets anything already on screen that keys off `me` (e.g. the lightbox's
  // owner-only Edit/Delete buttons) re-evaluate now that it may have flipped.
  document.dispatchEvent(new CustomEvent('weavo:authchange'));
});
// `authReady` is assigned synchronously (it's a Promise, not a value that
// depends on timing) so any script tag loaded after this one can safely
// do `await authReady` regardless of how long sb.auth.getSession() takes
// to resolve relative to that later script's own network fetch — unlike a
// `window.onAuthBoot` callback, which would race: getSession() can resolve
// before a later <script src> has even finished loading, silently skipping
// the callback it was supposed to invoke.
window.authReady = (async () => {
  const { data: { session } } = await sb.auth.getSession();
  // This page is being left: nothing on it starts, unless it never is.
  if (signInTrip.follow(!!session)) await signInTrip.stayed;
  if (session) { setMe(session); signInMethod.settle(session.user); }
  if (me.id) { await loadMyProfile(); upsertBaseProfile(); }
  else myBlockedIds = new Set();
  updateIdentityUI();
  maybeRequireProfileSetup();
  maybeNudgeArtist();
  document.dispatchEvent(new CustomEvent('weavo:authchange'));
  recordVisitOnce(); // after the session is known, so a member is not counted as a guest
  recordPlacesOnce();
  memberStay.session(session);
  signInProblem();
})();
