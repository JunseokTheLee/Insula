// Hall.together — everybody in the room, members and guests alike (2026-12-28,
// updates/0122_hall_guests.sql, site option hallGuestShare). No drawing. Needs
// supabase-client.js, common.js, auth.js, hall-core.js, hall-net.js.
//
// js/hall-net.js knows two kinds of channel: one for members only, where they go
// by their user id, and one that guests share, where everybody goes by a number
// made up for this visit. Here is one net of each kind, and one object in front
// of them that js/hall.js and the others use as if there were only one.
//
// Hall.together.create({ settings, on, settle, magic, member, guest }) -> net
//       member(), guest(): which of the two I am at the moment (neither: an account whose sign-up is not finished
//       is alone, as ever). The rest, and everything the net has, as for Hall.net.create, but
//   net.join(room, state)   for a member and a guest alike; an atelier has no channel for guests
//   on.peer, on.gone, on.act   the id of somebody I know only by their number of today: Hall.passing(id) (hall-core.js) is
//                       true for it. On a member's screen that is a guest, on a guest's screen everybody. It is good for
//                       nothing but telling the dolls apart: it must never be sent to the database, and whoever has one
//                       cannot be waved to, given anything, photographed, looked up or blocked
//                       An act of somebody like that is always a 'feel'
//   net.act(act)        { type: 'feel' } is said to both kinds, everything else to members alone
//   net.count, net.heads    guests included · net.guests: guests in the whole hall (0 when I do not see any)
//   net.whereabouts, net.inside   members only, as before
//   net.pass            a guest's own number, or null: actors.pass (js/hall-actors.js)
//   net.shown(on) → Promise<{ ok, on }>    whether guests see me and I see them, kept with my account; null: only asked.
//                       Takes effect at once
//   net.canShow         there is something to be switched: I am a member and guests are let in
//   net.news            a member who has never been told that guests can see them, and by now they can. net.heard(): told
//
// WHAT A GUEST IS TOLD OF A MEMBER: how the doll looks and where it goes. Never the user id, a name, or whose doll it is;
// the number is another one on every page load, so nobody can be recognized by it the next time either. (An artist's
// room is addressed by the id in its public address, as everywhere on the site: that says whose room it is, not who is in it.)
//
// NOBODY IS SHOWN WHO DOES NOT WANT TO BE. What a member has decided is asked before anything is said to guests, and
// as long as there is no answer they are not shown. The database refuses a member who has said no as well.
"use strict";
(function (H) {
  H.together = { create };

  const PATIENCE = 12000;            // ms; an answer that takes longer counts as lost
  const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyz';
  // Fifteen letters, by which nobody can be told: 'g…' a guest, 'a…' a member. (Compared as text a guest's comes after
  // every member's, here and there: so it is always the guest who makes room, js/hall-actors.js.)
  const number = kind => kind + Array.from(crypto.getRandomValues(new Uint8Array(14)), b => LETTERS[b % 36]).join('');
  let absent = false;                // 0122 has not been applied

  async function ask(args) {
    if (H.mock) return H.mockGuestsShown ? H.mockGuestsShown(args) : null;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
    try {
      const { data, error } = await sb.rpc('hall_guests_shown', args).abortSignal(stop.signal); if (!error) return data;
      if (isSchemaMismatchError(error)) { console.warn('hall: updates/0122_hall_guests.sql has not been applied, no guests'); absent = true; } else console.error('hall_guests_shown error:', error);
    } catch (e) { console.error('hall_guests_shown error:', e); } finally { clearTimeout(timer); }
    return null;
  }

  function create({ settings, on, member, guest, ...more }) {
    const wanted = () => settings.hallGuestShare === true && settings.hallShareEnabled !== false && !!(H.net && H.net.open && H.passing) && !absent;
    const between = (v, min, max, usual) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? H.util.clamp(Number(v), min, max) : usual);
    let open = null, who = '', room = null, state = null;       // the net for the channels guests share, whose it is; where I am
    let mine = null, asking = null;                             // { by, on, told }: what this account has said

    const told = () => { if (on.status) on.status(net.online, net.count); }, heads = () => { if (on.heads) on.heads(net.heads); };
    const inner = H.net.create({ ...more, settings, on: { ...on, status: told, heads } });

    // ---------- the channels guests share ----------
    const role = () => (member() ? 'member' : guest() ? 'guest' : ''), key = () => { const r = role(); return r && wanted() ? r + (r === 'member' ? me.id : '') : ''; };
    function start() {
      const id = number(who === 'guest' ? 'g' : 'a'), it = open = H.net.create({
        ...more, settings,
        // My number is mine alone: to the rest of the page I am who I always am. (As for a guest: actors.pass.)
        magic: (n) => (who === 'guest' || !more.magic ? null : more.magic(n === id ? me.id : n)),
        on: {
          peer: (p, s, isNew) => { if (open === it) on.peer(p, s, isNew); }, gone: p => on.gone(p), heads: () => { if (open === it) heads(); }, status: () => { if (open === it) told(); },
          act: (p, a) => { if (open === it && a.type === 'feel') on.act(p, { ...a, to: a.to === id && who !== 'guest' ? me.id : a.to }); },
        },
        pass: { id, guest: who === 'guest', per: between(settings.hallGuestPerMinute, 60, 2000, 240), max: between(settings.hallGuestMax, 1, 200, 30) },
      });
      it.id = id;
    }
    function stop() { const old = open; open = null; if (old) { old.dispose(); told(); heads(); } }
    // As it should be by now: another one when I am somebody else, none when it is not wanted.
    function tune() {
      const k = key(); if (k !== who) { stop(); who = k; } if (!who || !room) return;
      if (who !== 'guest') { if (!mine || mine.by !== me.id) { learn(); return; } if (!mine.on) { stop(); return; } }
      if (!open) start();
      // (Two tabs of mine are one member to the others: guests see the same one of them.)
      if (room.kind === 'atelier' || (who !== 'guest' && inner.first === false)) open.rest(); else open.join(room, state);
    }
    async function learn() {
      const by = me.id; if (asking === by) return; asking = by; let r = null; try { r = await ask({}); } finally { if (asking === by) asking = null; } if (me.id !== by) return;
      if (r && r.ok === true) { mine = { by, on: r.on !== false, told: r.told === true }; tune(); }       // (no answer: the next door asks again)
    }

    const net = {
      get online() { return inner.online || (who === 'guest' && !!open && open.online); },
      get count() { return inner.count + (open ? open.count - 1 : 0); }, get heads() { return (inner.heads || 0) + (open ? open.heads : 0); }, get guests() { return open ? open.heads : 0; },
      get pass() { return open && who === 'guest' ? open.id : null; },
      join(to, s) { room = to; state = s; if (member()) inner.join(to, s); else inner.leave(); tune(); },
      leave() { room = null; inner.leave(); if (open) open.leave(); if (key() !== who) { stop(); who = ''; } },
      update(s) {
        state = s; inner.update(s); if (!open) return; open.update(s);
        const hidden = who !== 'guest' && inner.first === false; if (hidden !== aside) { aside = hidden; tune(); }
      },
      act(a) {
        const other = a.to != null && !!H.passing && H.passing(a.to); if (open && a.type === 'feel') open.act({ ...a, to: other ? a.to : null });
        if (other && a.type !== 'feel') return false;
        return inner.act(other ? { ...a, to: null } : a);
      },
      whereabouts: ids => inner.whereabouts(ids), inside: ids => inner.inside(ids),
      get canShow() { return who !== '' && who !== 'guest' && wanted(); },
      async shown(v) {
        const by = me.id; if (!net.canShow) return { ok: false, on: null };
        if (v == null && mine && mine.by === by) return { ok: true, on: mine.on };
        const r = await ask(v == null ? {} : { p_on: v, p_told: true }); if (!r || r.ok !== true || me.id !== by) return { ok: false, on: null };
        mine = { by, on: r.on !== false, told: r.told === true }; tune(); return { ok: true, on: mine.on };
      },
      get news() { return !!mine && mine.by === me.id && mine.on && !mine.told && !!open && who !== 'guest'; },
      heard() { if (!mine) return; mine.told = true; ask({ p_told: true }); },
      dispose() { inner.dispose(); stop(); },
    };
    let aside = false;
    return net;
  }
})(window.Hall);
