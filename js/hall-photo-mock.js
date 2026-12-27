// The database of the photo album, played in memory: local development only,
// loaded by js/hall-mock.js for /ko/hall?mock and never on the real site. The
// rules are those of supabase/updates/0111_photo_album.sql.
//   ?mock                 an album with three photos of mine and one from bot-0
//   &photos=0             nothing in it yet; =30 so many (every fourth from a stroller); =full  a hundred
//   &nophotos             as before 0111, or with the option off
//   &photos=today         no more can be taken today; =many  no more handed over today; =lost  every second answer does not come
//   &present=photo        bot-0 has given me one, bot-1 left one in my atelier: the card on arriving
//   &words                everybody has a very long name (js/hall-mock.js)
// On the page's console: Hall.mockPhoto('bot-0') hands me one now.
"use strict";
(function (H) {
  H.startPhotoMock = function (params, settings, { may, unseen }) {
    const P = H.photoPlan, how = params.get('photos') || ''; if (!P) return;
    settings.hallPhotos = H.mockPhotos = !params.has('nophotos');
    const NAMES = { 'bot-0': ['달빛수채화', 'Moonlit Watercolours'], 'bot-1': ['하늘을 그리는 사람', 'Someone Who Paints the Sky'], 'bot-2': ['Mellow Kim', 'Mellow Kim'], 'bot-3': ['초록고양이', 'Green Cat'] }, LONG = ['하늘과 바다와 바람과 별을 매일 그리는 사람의 아주 긴 이름', 'Somebody with a very, very long name who paints the sea every day'];
    const person = id => { const n = params.has('words') ? LONG : id === me.id ? [me.username, me.username] : NAMES[id] || ['옆 탭', 'the other tab']; return { id, username: n[0], name_en: n[1] }; };
    const look = i => ({ colors: [['#f4b8a6', '#7fb7c9', '#f6d77b'], ['#b9d8a4', '#e88f7a'], ['#c9b3e6', '#ffd9a0', '#8cc3b2', '#f2a0b5'], ['#5b8fb0', '#f7e3b5']][i % 4], head: ['beret', 'crown', 'sprout', 'bucket_hat'][i % 4], face: null, neck: null, patches: [], flower: null, paint: null, skin: 'cream' });
    // Half of them in an atelier: those can be drawn as long as js/hall-backdrop.js is not there.
    const scene = i => (i % 2 ? { v: 2, look: look(i), pose: H.atelierPlan.POSES[i % 4], x: 1, z: 4, yaw: 0.3, seat: 0, camera: { x: 2, y: 1.5, z: 8, tx: 1, ty: 0.7, tz: 4 }, place: { kind: P.PLACES[(i >> 1) % 3], zone: 1 } }
      : { v: 1, look: look(i >> 1), pose: H.atelierPlan.POSES[(i >> 1) % 5], x: 2, z: 2, yaw: Math.PI, camera: { x: 2 + ((i % 3) - 1) * 0.6, y: 1.35, z: 3.6, tx: 2, ty: 0.62, tz: 2 }, room: { level: 1, wall: ['paper_cream', 'paper_pink', 'paper_mint'][i % 3], floor: 'boards_oak', things: [{ key: 'stool_oak', x: 1.1, z: 1.2, yaw: 0 }] } });
    let last = 0, given = 0, turn = 0; const album = [], theirs = new Set();         // newest first; theirs: `${to}.${id}` handed over
    const add = (by, daysAgo = 0, s = scene(last)) => { const p = { id: ++last, by, at: new Date(Date.now() - daysAgo * 864e5).toISOString(), scene: s, hung: false }; album.unshift(p); return p; };
    const count = how === 'full' ? P.ALBUM : /^\d+$/.test(how) ? Math.min(P.ALBUM, Number(how)) : 4, bot = i => `bot-${(i >> 2) % 4}`;
    if (me.id) for (let i = 0; i < count; i++) add(i % 4 === 2 ? bot(i) : me.id, Math.ceil((count - i) / 3) + 1);
    const told = p => ({ id: p.id, by: person(p.by), at: p.at, scene: p.scene, mine: p.by === me.id, from: p.by === me.id ? null : person(p.by), hung: p.hung });
    const receive = (from, by) => { const p = add(from); unseen.push({ key: 'photo', by, from, get photo() { return H.photoData.clean(told(p)); } }); return p; };
    if (params.get('present') === 'photo' && me.id && H.mockPhotos) { unseen.splice(0); receive('bot-0', 'near'); receive('bot-1', 'atelier'); }

    const no = reason => ({ ok: false, photo: null, reason }), find = id => album.find(p => p.id === id);
    const rpc = {
      photo_take: ({ p_scene: s, p_atelier: a }) => {
        if (how === 'today') return no('today'); if (album.length >= P.ALBUM) return no('full'); if (a && may(a)) return no('closed');
        const mine = (window.__hall && window.__hall.mine.look) || {}, room = a && window.__hall && window.__hall.room.state, dressed = { ...look(0), ...mine, flower: s.flower || null, paint: s.paint || null }, pet = s.cat && window.__hall && window.__hall.mates.mine && window.__hall.mates.mine.cat;
        s = JSON.parse(JSON.stringify(s)); if (pet) s.cat = { ...s.cat, kind: pet.kind, wear: pet.wear || {} }; else delete s.cat;
        return { ok: true, photo: told(add(me.id, 0, a ? { ...s, v: 1, look: dressed, room: { level: room.level, wall: room.wall, floor: room.floor, things: room.things } } : { ...s, look: dressed })) };
      },
      photo_mine: ({ p_before: b }) => { const l = album.filter(p => !b || p.id < b); return { ok: true, photos: l.slice(0, P.PAGE).map(told), more: l.length > P.PAGE, count: album.length }; },
      photo_drop: ({ p_photo: id }) => { const i = album.findIndex(p => p.id === id); if (i < 0) return no('error'); album.splice(i, 1); return { ok: true }; },
      photo_hang: ({ p_photo: id, p_owner: o }) => {
        const p = find(id); if (!p || (o !== me.id && p.by !== me.id)) return no('error'); if (may(o)) return no('closed'); if (o === me.id && p.hung) return no('up');
        if (o === me.id) p.hung = true; if (H.mockHang) H.mockHang(o, { by: person(p.by), at: p.at, scene: p.scene, mine: p.by === me.id }); return { ok: true, photo: { id: 9000 + id, by: person(p.by), at: p.at, scene: p.scene, mine: p.by === me.id } };
      },
      photo_give: ({ p_photo: id, p_to: to, p_atelier: a }) => {
        const p = find(id); if (!p || p.by !== me.id) return no('error'); if (a && (settings.atelierGifts === false || may(to))) return no('closed'); if (how === 'many' || given >= P.GIVEN) return no('many'); if (theirs.has(`${to}.${id}`)) return no('has');
        given++; theirs.add(`${to}.${id}`); return { ok: true };
      },
    };
    H.photoServer = async (fn, args) => {
      await new Promise(go => setTimeout(go, 140)); if (!me.id) throw new Error('sign-in required');
      const r = JSON.parse(JSON.stringify(rpc[fn](JSON.parse(JSON.stringify(args))))); if (how === 'lost' && ++turn % 2 === 0) throw new Error('lost'); return r;
    };
    H.mockPhoto = (from = 'bot-0', by = 'near') => { receive(from, by); if (H.mockAct) H.mockAct(from, by === 'near' ? { type: 'present', to: me.id, key: 'photo' } : { type: 'box', key: 'photo' }); };
  };
})(window.Hall);
