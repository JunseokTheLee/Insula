// Top-nav notification bell + activity feed. Loaded on every page right
// after js/auth.js, so it can lean on `me`, `window.authReady` and the
// `weavo:authchange` event from there, plus cdnUrl/profileUrl/artworkUrl/
// toast from common.js and tr/fmtShortDate/fmtClock/CURRENT_LANG from the i18n file.
//
// Rows are produced server-side by the triggers in supabase_notifications.sql
// — this file only ever reads them (RLS-scoped select), stamps read_at, and
// subscribes to Realtime INSERTs so the badge updates live.
"use strict";

(function () {
  const identity = document.getElementById('identity');
  if (!identity) return; // pages without the standard top-nav chrome

  // ---------- build the bell + panel (once) ----------
  const wrap = document.createElement('div');
  wrap.className = 'notif-wrap';
  wrap.style.display = 'none';
  wrap.innerHTML = `
    <button type="button" id="notifBell" class="notif-bell" aria-haspopup="true" aria-expanded="false">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"
          d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>
      </svg>
      <span id="notifBadge" class="notif-badge"></span>
    </button>
    <div id="notifPanel" class="notif-panel" role="dialog">
      <div class="notif-panel-head">
        <span class="notif-panel-title"></span>
        <button type="button" id="notifMarkAll" class="notif-mark-all"></button>
      </div>
      <div id="notifList" class="notif-list"></div>
      <div id="notifEmpty" class="notif-empty"></div>
    </div>`;
  const myAvatar = document.getElementById('myAvatar');
  identity.insertBefore(wrap, myAvatar || identity.firstChild);

  const bell = wrap.querySelector('#notifBell');
  const badge = wrap.querySelector('#notifBadge');
  const panel = wrap.querySelector('#notifPanel');
  const listEl = wrap.querySelector('#notifList');
  const emptyEl = wrap.querySelector('#notifEmpty');
  const markAllBtn = wrap.querySelector('#notifMarkAll');

  bell.setAttribute('aria-label', tr('notifBellLabel'));
  wrap.querySelector('.notif-panel-title').textContent = tr('notificationsTitle');
  markAllBtn.textContent = tr('notifMarkAllRead');
  emptyEl.textContent = tr('notifEmpty');

  // ---------- state ----------
  let currentUid = '';
  let channel = null;
  let unread = 0;

  function setBadge(n) {
    unread = Math.max(0, n);
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.classList.toggle('show', unread > 0);
  }

  // ---------- data ----------
  // common.js "English names and bios"; usernames as ever with a common.js
  // from before that, cached under the new address (CLAUDE.md §12).
  const readProfiles = window.selectProfiles || ((cols, build) => build(cols));
  const nameOfActor = window.shownName || (p => (p && p.username) || '');

  async function loadUnreadCount() {
    if (!me.id) return;
    const { count, error } = await sb.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', me.id).is('read_at', null);
    if (error) { console.error('notif unread count error:', error); return; }
    setBadge(count || 0);
  }

  async function loadFeed() {
    if (!me.id) return;
    const { data, error } = await sb.from('notifications')
      .select('id,actor_id,type,submission_id,comment_id,title,preview,created_at,read_at')
      .eq('recipient_id', me.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) { console.error('notif feed error:', error); return; }
    const rows = data || [];

    // actor_id is an FK to auth.users, not profiles — resolve names/avatars
    // with one batched lookup and merge, same as fetchExhibitionOwners().
    const actorIds = [...new Set(rows.map(r => r.actor_id).filter(Boolean))];
    const actors = {};
    if (actorIds.length) {
      const { data: profiles, error: pErr } = await readProfiles('id,username,avatar_url',
        cols => sb.from('profiles').select(cols).in('id', actorIds));
      if (pErr) console.error('notif actor lookup error:', pErr);
      else for (const p of profiles || []) actors[p.id] = p;
    }

    const titles = await cheerTitles(rows);

    listEl.innerHTML = '';
    for (const row of rows) {
      const el = rowEl(row, actors[row.actor_id], titles);
      if (oneEach(row)) el.dataset.one = oneEach(row);
      listEl.appendChild(el);
    }
    emptyEl.classList.toggle('show', rows.length === 0);
  }

  async function markAllRead() {
    if (!me.id || unread === 0) return;
    setBadge(0);
    listEl.querySelectorAll('.notif-item.unread').forEach(el => el.classList.remove('unread'));
    const { error } = await sb.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', me.id).is('read_at', null);
    if (error) { console.error('notif mark-read error:', error); loadUnreadCount(); }
  }

  // ---------- rendering ----------
  function avatarNode(name, avatarUrl) {
    if (avatarUrl) {
      const img = document.createElement('img');
      img.className = 'notif-avatar';
      img.src = cdnUrl(avatarUrl);
      img.alt = '';
      img.loading = 'lazy';
      return img;
    }
    const fb = document.createElement('div');
    fb.className = 'notif-avatar notif-avatar-fallback';
    fb.textContent = (name || '?').trim().charAt(0).toUpperCase() || '?';
    return fb;
  }

  function actionText(row) {
    switch (row.type) {
      case 'submission_like': return tr('notifLikedYourArtwork');
      case 'submission_comment': return row.preview
        ? tr('notifCommented', { preview: row.preview }) : tr('notifCommentedOnArtwork');
      case 'submission_reply': return row.preview
        ? tr('notifReplied', { preview: row.preview }) : tr('notifRepliedToComment');
      case 'follow': return tr('notifFollowedYou');
      // preview carries the recipient's new rank, written by finish_game.
      case 'medal_changed': return tr('notifMedalChanged', { rank: row.preview || '' });
      case 'pixel_complete': return tr('notifColoredYourArtwork');
      // In the exhibition hall, in front of the artwork (hall_place_flower).
      case 'flower': return tr('notifFlower');
      // Put into the present box of the recipient's own room, or left in their atelier: the item's key,
      // 'atelier:' before it (hall_gift, garden_fruit_gift).
      // ('atelier:photo': a photo out of their album, photo_give.)
      case 'present': return tr(row.preview === 'atelier:photo' ? 'notifPresentPhoto' : /^atelier:/.test(row.preview || '') ? 'notifPresentAtelier' : 'notifPresent');
      // Left in the recipient's own atelier: come and see mine (atelier_letter_leave).
      case 'atelier_letter': return tr('notifAtelierLetter');
      // To admins only: a member has come into the hall (hall_visit).
      case 'hall_visit': return tr('notifHallVisit');
      // To admins only as well: a member has uploaded it (announce_new_artwork).
      case 'new_artwork': return tr('notifNewArtwork');
      // …or somebody has finished signing up; preview is their member type (announce_new_member).
      case 'new_member': return tr(row.preview === 'artist' ? 'notifNewArtist' : 'notifNewMember');
      default: return '';
    }
  }

  // Of these the newest from somebody has taken the place of the one before:
  // the database keeps one of them for each person (hall_visit, atelier_letter_leave).
  function oneEach(row) {
    if (row.type === 'monster') return 'monster';         // (the next one takes its place: monster_look)
    return row.type === 'hall_visit' || row.type === 'atelier_letter' ? `${row.type}:${row.actor_id}` : '';
  }

  function rowHref(row) {
    // An announcement is about the site, not about one artwork or person.
    if (row.type === 'announcement') return `/${CURRENT_LANG}/`;
    // The hall shows what has been given, on a card, as soon as it is open;
    // and a visitor is met there.
    if (row.type === 'present' || row.type === 'hall_visit') return `/${CURRENT_LANG}/hall`;
    // To where it is, while it is there.
    if (row.type === 'monster') return `/${CURRENT_LANG}/hall?monster`;
    // The card with the letters of invitation, from which one goes there.
    if (row.type === 'atelier_letter') return `/${CURRENT_LANG}/hall?letters`;
    // My book of drawings; and, for admins, those that have been reported.
    if (row.type === 'drawing_flower') return `/${CURRENT_LANG}/hall?drawings`;
    if (row.type === 'drawing_report') return `/${CURRENT_LANG}/admin#reports`;
    if (row.type === 'follow' || row.type === 'new_member') return row.actor_id ? profileUrl(row.actor_id) : '#';
    return row.submission_id ? artworkUrl(row.submission_id) : '#';
  }

  // When it came: "3 min ago" within a week, after that the day and the time of
  // day. The full date is in the tooltip. While the panel is open the words are
  // kept up to date (tickTimes).
  // (An i18n file from before 2026-12-26, still in a cache, has no fmtClock.)
  const clock = d => (typeof fmtClock === 'function' ? ' ' + fmtClock(d) : '');
  function whenText(iso) {
    const at = new Date(iso), gone = Math.max(0, Date.now() - at); // the server's clock may be ahead of this one
    if (isNaN(at)) return '';
    const min = Math.floor(gone / 60000), hours = Math.floor(min / 60), days = Math.floor(hours / 24);
    if (min < 1) return tr('agoNow');
    if (hours < 1) return tr('agoMin', { n: min });
    if (days < 1) return tr('agoHour', { n: hours });
    if (days < 7) return tr('agoDay', { n: days });
    return fmtShortDate(iso) + clock(at);
  }
  function timeEl(iso) {
    const el = document.createElement('time');
    const at = new Date(iso);
    if (!isNaN(at)) {
      el.dateTime = at.toISOString();
      el.title = at.getFullYear() + ' · ' + fmtShortDate(iso) + clock(at);
    }
    el.textContent = whenText(iso);
    return el;
  }
  function tickTimes() {
    if (!panel.classList.contains('open')) return;
    listEl.querySelectorAll('time').forEach(el => {
      const text = whenText(el.dateTime);
      if (text && text !== el.textContent) el.textContent = text;
    });
  }
  setInterval(tickTimes, 20000);

  // ---------- cheers ----------
  // People have taken the colours of the recipient's own pictures into the garden, or
  // finished games made from them (art_cheer_tell, supabase/updates: every tenth
  // time). There is no actor. preview is '1c|12:50:0': how many pictures, c for
  // colours, g games or b both, then the artwork, how often its colours were taken
  // and how often it was played; of two or more also '|…' of the second. The titles
  // are read here, as they are now. The words follow the numbers, so that one
  // notification always says the same; supabase/functions/push has them too.
  function cheerOf(row) {
    const m = /^(\d+)([cgb])\|(\d+):(\d+):(\d+)(?:\|(\d+):\d+:\d+)?$/.exec(row.preview || '');
    return m && { pictures: +m[1], kind: m[2], first: m[3], colors: +m[4], games: +m[5], second: m[6] || '' };
  }
  // → { artwork id: title }
  async function cheerTitles(rows) {
    const ids = new Set();
    for (const row of rows) {
      const c = row.type === 'art_cheer' && cheerOf(row);
      if (c) { ids.add(c.first); if (c.pictures === 2 && c.second) ids.add(c.second); }
    }
    if (!ids.size) return {};
    const { data, error } = await sb.from('mosaic_submissions').select('id,art_title').in('id', [...ids]);
    if (error) { console.error('notif artwork title lookup error:', error); return {}; }
    return Object.fromEntries((data || []).map(s => [s.id, (s.art_title || '').trim()]));
  }
  function cheerText(row, titles) {
    const c = cheerOf(row);
    if (!c) return tr('notifCheer');
    const turn = Math.max(0, Math.ceil(Math.max(c.colors, c.games) / 10) - 1);
    // Which words: of colours, of games, of both.
    const about = c.kind === 'g' ? 'Game' : c.kind === 'b' ? 'Mix' : '';
    const quoted = id => (titles[id] ? tr('notifCheerTitle', { title: titles[id] }) : '');
    const first = quoted(c.first), second = quoted(c.second);
    if (c.pictures < 2) return tr('notifCheer' + about + (turn % (about ? 3 : 5) + 1), {
      n: about === 'Game' ? c.games : c.colors, m: c.games,
      t: first || tr('notifCheerUntitled'), p: first ? tr('notifCheerPicture', { t: first }) : tr('notifCheerUntitled'),
    });
    const names = !first ? tr('notifCheerAll', { n: c.pictures })
      : c.pictures === 2 && second ? tr('notifCheerBoth', { a: first, b: second })
      : tr('notifCheerAndMore', { n: c.pictures - 1, a: first });
    return tr('notifCheerMany' + about + (turn % 2 + 1), { names });
  }
  function cheerEl(row, titles) {
    const a = document.createElement('a');
    a.className = 'notif-item notif-cheer' + (row.read_at ? '' : ' unread');
    a.href = rowHref(row);
    const mark = document.createElement('div');
    mark.className = 'notif-avatar notif-avatar-fallback notif-cheer-mark';
    mark.setAttribute('aria-hidden', 'true');
    const sticker = document.createElement('span');
    sticker.className = 'hi hi-palette';
    mark.appendChild(sticker);
    const body = document.createElement('div');
    body.className = 'notif-item-body';
    const text = document.createElement('div');
    text.className = 'notif-item-text';
    text.textContent = cheerText(row, titles || {});
    const time = document.createElement('div');
    time.className = 'notif-item-time';
    time.appendChild(timeEl(row.created_at));
    body.append(text, time);
    a.append(mark, body);
    if (!row.read_at) {
      const dot = document.createElement('span');
      dot.className = 'notif-item-dot';
      a.appendChild(dot);
    }
    return a;
  }

  // Announcements are the one row an admin wrote by hand, so they read
  // differently from the rest: no actor avatar or "{name} did X" sentence —
  // the site's own mark, the headline the admin typed, and the body under
  // it. Everything else in the panel keeps the actor-centred shape.
  function announcementEl(row) {
    const a = document.createElement('a');
    a.className = 'notif-item notif-announcement' + (row.read_at ? '' : ' unread');
    a.href = rowHref(row);

    const mark = document.createElement('div');
    mark.className = 'notif-avatar notif-avatar-fallback notif-announce-mark';
    mark.textContent = 'W';
    mark.setAttribute('aria-hidden', 'true');
    a.appendChild(mark);

    const body = document.createElement('div');
    body.className = 'notif-item-body';
    const text = document.createElement('div');
    text.className = 'notif-item-text';
    const strong = document.createElement('strong');
    strong.textContent = row.title || tr('notifAnnouncement');
    text.appendChild(strong);
    if (row.preview) {
      const p = document.createElement('div');
      p.className = 'notif-announce-body';
      p.textContent = row.preview;
      text.appendChild(p);
    }
    const time = document.createElement('div');
    time.className = 'notif-item-time';
    time.appendChild(timeEl(row.created_at));
    body.append(text, time);
    a.appendChild(body);

    if (!row.read_at) {
      const dot = document.createElement('span');
      dot.className = 'notif-item-dot';
      a.appendChild(dot);
    }
    return a;
  }

  // To admins only: the site has been deployed. (None are sent any more; two are from 2026-12-28.) preview has the
  // deploy's id and the words, made for the push and the same here:
  // {"id", "ko": {"title", "body"}, "en": {…}}.
  function deployOf(row) {
    try {
      const d = JSON.parse(row.preview || ''), w = d && d[CURRENT_LANG];
      if (w && typeof w.title === 'string') return { id: /^\d{8}-\d{6}$/.test(d.id) ? d.id : '', title: w.title, body: String(w.body || '') };
    } catch (err) { /* not ours */ }
    return { id: '', title: tr('notifDeploy'), body: '' };
  }
  // Looks like an announcement: a headline, and the text below it.
  function deployEl(row) {
    const d = deployOf(row);
    const a = announcementEl({ ...row, title: d.title, preview: d.body });
    a.href = `/${CURRENT_LANG}/admin#log/deploys${d.id && '/' + d.id}`;
    const mark = a.querySelector('.notif-announce-mark'), sticker = document.createElement('span');
    mark.textContent = '';
    mark.classList.add('notif-cheer-mark');
    sticker.className = 'hi hi-sparkle';
    mark.appendChild(sticker);
    return a;
  }

  // The blot that eats colours has come to the village, or to the garden (monster_look, updates/0140 and 0147). There
  // is no actor. preview is 'village:when it is over' or 'garden:when it is over', in seconds since 1970: after that
  // it says so. Looks like an announcement as well.
  function monsterEl(row) {
    const m = /^(\d+|garden):(\d+)$/.exec(row.preview || ''), over = !m || m[2] * 1000 <= Date.now(), garden = !!m && (m[1] === 'garden' || m[1] === '0');
    const a = announcementEl({ ...row, title: tr('notifMonster'), preview: tr((over ? 'notifMonsterOver' : 'notifMonsterHere') + (garden ? 'Garden' : '')) });
    const mark = a.querySelector('.notif-announce-mark'), sticker = document.createElement('span');
    mark.textContent = '';
    mark.classList.add('notif-cheer-mark');
    sticker.className = 'hi hi-monster';
    mark.appendChild(sticker);
    return a;
  }

  // Drawings made in the hall (updates/0142). Neither has an actor. drawing_flower, to the artist: preview is how many
  // flowers that day, one row a day. drawing_report, to admins: preview is the number of the drawing.
  function drawingEl(row) {
    const flower = row.type === 'drawing_flower', n = Math.max(1, parseInt(row.preview, 10) || 1);
    const a = announcementEl({ ...row, title: tr(flower ? 'notifDrawFlower' : 'notifDrawReport'), preview: flower ? tr(n > 1 ? 'notifDrawFlowers' : 'notifDrawFlowerOne', { n }) : tr('notifDrawReportSay') });
    const mark = a.querySelector('.notif-announce-mark'), sticker = document.createElement('span');
    mark.textContent = '';
    mark.classList.add('notif-cheer-mark');
    sticker.className = 'hi ' + (flower ? 'hi-flower' : 'hi-flag');
    mark.appendChild(sticker);
    return a;
  }

  function rowEl(row, actor, titles) {
    if (row.type === 'announcement') return announcementEl(row);
    if (row.type === 'deploy') return deployEl(row);
    if (row.type === 'monster') return monsterEl(row);
    if (row.type === 'drawing_flower' || row.type === 'drawing_report') return drawingEl(row);
    if (row.type === 'art_cheer') return cheerEl(row, titles);
    const name = nameOfActor(actor) || tr('anonymous');
    const a = document.createElement('a');
    a.className = 'notif-item' + (row.read_at ? '' : ' unread');
    a.href = rowHref(row);

    a.appendChild(avatarNode(name, actor && actor.avatar_url));

    const body = document.createElement('div');
    body.className = 'notif-item-body';
    const text = document.createElement('div');
    text.className = 'notif-item-text';
    const strong = document.createElement('strong');
    strong.textContent = name;
    text.appendChild(strong);
    // Korean reads "이름님이 …" with no separating space; English needs one.
    text.appendChild(document.createTextNode((CURRENT_LANG === 'ko' ? '' : ' ') + actionText(row)));
    const time = document.createElement('div');
    time.className = 'notif-item-time';
    // Under an English name (common.js shownName) also the username, which
    // belongs to one person only.
    const username = actor && actor.username && actor.username !== name ? actor.username + ' · ' : '';
    time.append(username, timeEl(row.created_at));
    body.append(text, time);
    a.appendChild(body);

    if (!row.read_at) {
      const dot = document.createElement('span');
      dot.className = 'notif-item-dot';
      a.appendChild(dot);
    }
    return a;
  }

  async function prependLive(row) {
    let actor = null;
    // An announcement renders the site's own mark, never the admin who sent
    // it — so skip the profile lookup entirely.
    if (row.actor_id && row.type !== 'announcement') {
      const { data } = await readProfiles('id,username,avatar_url',
        cols => sb.from('profiles').select(cols).eq('id', row.actor_id).maybeSingle());
      actor = data || null;
    }
    const titles = await cheerTitles([row]);
    emptyEl.classList.remove('show');
    const el = rowEl(row, actor, titles);
    const one = oneEach(row);
    if (one) {
      el.dataset.one = one;
      listEl.querySelectorAll('[data-one]').forEach(o => { if (o.dataset.one === one) o.remove(); });
    }
    listEl.insertBefore(el, listEl.firstChild);
  }

  // ---------- panel open/close ----------
  function openPanel() {
    panel.classList.add('open');
    bell.setAttribute('aria-expanded', 'true');
    loadFeed();
    markAllRead();
  }
  function closePanel() {
    panel.classList.remove('open');
    bell.setAttribute('aria-expanded', 'false');
  }
  bell.addEventListener('click', e => {
    e.stopPropagation();
    panel.classList.contains('open') ? closePanel() : openPanel();
  });
  document.addEventListener('click', e => {
    if (panel.classList.contains('open') && !wrap.contains(e.target)) closePanel();
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.classList.contains('open')) closePanel();
  });
  markAllBtn.addEventListener('click', markAllRead);

  // ---------- realtime ----------
  function teardown() {
    if (channel) { sb.removeChannel(channel); channel = null; }
  }
  function subscribe() {
    teardown();
    if (!me.id) return;
    channel = sb.channel('notif-' + me.id)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
        filter: 'recipient_id=eq.' + me.id,
      }, payload => {
        // One of those has replaced a row that may have been unread.
        const counted = oneEach(payload.new) ? loadUnreadCount() : setBadge(unread + 1);
        if (panel.classList.contains('open')) {
          Promise.all([prependLive(payload.new), counted]).then(() => markAllRead());
        }
      })
      .subscribe();
  }

  // ---------- wiring to auth ----------
  function refresh() {
    if (currentUid === me.id) return;
    currentUid = me.id;
    listEl.innerHTML = '';
    setBadge(0);
    teardown();
    if (me.id) {
      wrap.style.display = '';
      loadUnreadCount();
      subscribe();
    } else {
      wrap.style.display = 'none';
      closePanel();
    }
  }

  document.addEventListener('weavo:authchange', refresh);
  (window.authReady || Promise.resolve()).then(refresh);

  // Realtime can silently miss events (dropped socket, sleeping tab) — re-sync
  // the count whenever the tab comes back to the foreground.
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && me.id) loadUnreadCount();
  });
  addEventListener('focus', () => { if (me.id) loadUnreadCount(); });
})();
