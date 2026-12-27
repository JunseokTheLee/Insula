// The database of the photo album, played in memory: local development only,
// loaded by js/hall-mock.js for /ko/hall?mock and never on the real site. The
// rules are those of supabase/updates/0111_photo_album.sql and 0115_photo_people.sql.
//   ?mock                 an album with three photos of mine and one from bot-0
//   &photos=0             nothing in it yet; =30 so many (every fourth from a stroller); =full  a hundred
//   &nophotos             as before 0111, or with the option off
//   &photos=today         no more can be taken today; =many  no more handed over today; =lost  every second answer does not come
//   &present=photo        bot-0 has given me one, bot-1 left one in my atelier: the card on arriving
//   &nophotopeople        nobody else is ever on a photo, as before 0115, or with the option off
//   &shy                  bot-1 does not want to be on other people's photos (&shy=2: bot-2); Hall.mockShy('bot-0') neither does that one from now on,
//                         and is gone from the photos there are; Hall.mockShy('bot-0', false) takes it back
//   &words                everybody has a very long name (js/hall-mock.js)
// On the page's console: Hall.mockPhoto('bot-0') hands me one now; Hall.mockBeside() has all the strollers stand round me, Hall.mockBeside(2)
// only so many, and a seat's number after it (Hall.mockBeside(1, 0)) puts the first of them on that one.
"use strict";
(function (H) {
  H.startPhotoMock = function (params, settings, { may, unseen }) {
    const P = H.photoPlan, how = params.get('photos') || ''; if (!P) return;
    settings.hallPhotos = H.mockPhotos = !params.has('nophotos'); settings.photoPeople = H.mockPhotoPeople = !params.has('nophotopeople');
    const shy = new Set(params.has('shy') ? [`bot-${params.get('shy') || 1}`] : []); let shown = true;
    // The others as they are kept: what they wear from the hall itself, who they are apart.
    const crowd = list => (H.mockPhotoPeople && Array.isArray(list) ? list : []).filter(p => p.id !== me.id && !shy.has(p.id) && window.__hall.actors.peers.has(p.id)).slice(0, 4).map(({ id, flower, paint, ...p }) => ({ id, p: { ...p, look: { ...window.__hall.actors.peers.get(id).look, flower: flower || null, paint: paint || null } } }));
    const seen = (s, who) => { if (!s.people) return s; const { people, ...o } = s, left = people.filter((p, i) => !shy.has(who[i])); return left.length ? { ...o, people: left } : o; };
    H.mockShy = (id, yes = true) => { if (yes) shy.add(id); else shy.delete(id); };
    H.mockBeside = (n = 9, seat = null) => {
      const { actors, world } = window.__hall, me1 = actors.me, on = seat === null ? null : world.seats.filter(s => !me1.seat || s.id !== me1.seat.id).sort((a, b) => Math.hypot(a.x - me1.x, a.z - me1.z) - Math.hypot(b.x - me1.x, b.z - me1.z))[seat];
      [...actors.peers.keys()].slice(0, n).forEach((id, i) => { const w = H.mockWalker(id), a = me1.yaw + [1.4, -1.4, 0.5, -0.5, 2.6][i % 5], r = [0.9, 1.2, 1.5, 2, 2.6][i % 5]; if (w) w.put(on && !i ? { x: on.x, z: on.z, yaw: on.yaw, seat: on.id } : { x: me1.x - Math.sin(a) * r, z: me1.z - Math.cos(a) * r, yaw: i * 2 }); });
    };
    const NAMES = { 'bot-0': ['달빛수채화', 'Moonlit Watercolours'], 'bot-1': ['하늘을 그리는 사람', 'Someone Who Paints the Sky'], 'bot-2': ['Mellow Kim', 'Mellow Kim'], 'bot-3': ['초록고양이', 'Green Cat'] }, LONG = ['하늘과 바다와 바람과 별을 매일 그리는 사람의 아주 긴 이름', 'Somebody with a very, very long name who paints the sea every day'];
    const person = id => { const n = params.has('words') ? LONG : id === me.id ? [me.username, me.username] : NAMES[id] || ['옆 탭', 'the other tab']; return { id, username: n[0], name_en: n[1] }; };
    const look = i => ({ colors: [['#f4b8a6', '#7fb7c9', '#f6d77b'], ['#b9d8a4', '#e88f7a'], ['#c9b3e6', '#ffd9a0', '#8cc3b2', '#f2a0b5'], ['#5b8fb0', '#f7e3b5']][i % 4], head: ['beret', 'crown', 'sprout', 'bucket_hat'][i % 4], face: null, neck: null, patches: [], flower: null, paint: null, skin: 'cream' });
    // Half of them in an atelier, the others in the hall, the garden and the village, as they have really been taken once.
    const TAKEN = [
      {"x":-0.348,"z":2,"yaw":1.828,"camera":{"x":-3.074,"y":1.073,"z":3.41,"tx":-0.348,"ty":0.64,"tz":2},"place":{"kind":"hall","sky":[0,0,0,0,0,0,0,1,1,1,0],"fl":[[3442,4],[3416,2]],"fc":4.07,"a":true,"s":911385692,"b":[9.5,8,0,1,0,0,0,0,0],"n":[[1,1,0,2],[1,0,1,0],[0,0,1,0],[0,0,0,0]],"gift":true,"art":[3442,3416,0,0],"dr":[[false,0,0,3156]],"sea":[22.35,0.22],"pan":[1,0],"ship":[3.595,1,1,1,0.153,0.63,0,0,1,0,0,0,1]}},
      {"x":-0.141,"z":11.47,"yaw":2.922,"camera":{"x":-0.141,"y":1.073,"z":14.54,"tx":-0.141,"ty":0.64,"tz":11.47},"place":{"kind":"garden","sky":[0,0,0,0,0,0.162,0,1,0.998,0.998,0.031402],"fl":[],"fc":4.8,"z":1,"nx":true,"bk":true,"me":true,"t":3.73,"cl":[[7.43,9.77,7.64,9.22,0.44,0,805868648],[-36.22,10.89,8.88,7.51,0.005,0,97775677]],"pc":3.77,"w":1798353528.44,"art":[0,0],"pad":["match","swap","bubble","brick","land"],"xm":false,"pl":[[1,"cherry",7,7,1216671114,14,[26748982458161,26748798889452,30216017035987,32764084142803,922122033],3,[423354703,958062927,922103484]],[4,"tangerine",5,5,781712431,14,[17265460900692,25103977558641,25103433259859,17265117950804,423162708],0,[]],[11,"camelliatree",1,5,1324241613,6,[13865651329875,25103776202447],0,[]],[40,"daisy",2,2,1492345268,12,[30613313635898,24977070802490,19304664741531,19304664741531],20,[696792731,762229361,458095234,1035515547,1072529337,934240591,1072510619,900478619,934247281,1072510619,934247042,1072510619]],[14,"camellia",4,4,1543671680,14,[26748798891825,18369061962451,32763644868401,18369423502828,560579283],20,[999878124,999878124,1071443436,934243820,526904812,691626319,560578334,1039098191,1072527153,560593538,560592689,999879241]]]}},
      {"x":12.48,"z":-0.148,"yaw":-2.741,"camera":{"x":14.266,"y":1.073,"z":2.349,"tx":12.48,"ty":0.64,"tz":-0.148},"place":{"kind":"village","sky":[0,0,0,0,0,0.675,0,1,0.99,0.99,0.030052],"fl":[],"fc":4.6,"z":101,"nx":true,"bk":false,"me":false,"t":3.57,"cl":[[-28.07,10.74,7.97,7.86,0.075,0,849554107],[-63.97,10.46,8.97,7.43,0.913,0,94866914]],"pc":3.59,"w":1798353544.55,"pl":[],"lot":[0,0,0,0,0,0,0,0,0,0]}},
    ];
    const scene = i => (i % 2 ? { v: 2, look: look(i), pose: H.atelierPlan.POSES[i % 4], seat: 0, ...TAKEN[(i >> 1) % 3] }
      : { v: 1, look: look(i >> 1), pose: H.atelierPlan.POSES[(i >> 1) % 5], x: 2, z: 2, yaw: Math.PI, camera: { x: 2 + ((i % 3) - 1) * 0.6, y: 1.35, z: 3.6, tx: 2, ty: 0.62, tz: 2 }, room: { level: 1, wall: ['paper_cream', 'paper_pink', 'paper_mint'][i % 3], floor: 'boards_oak', things: [{ key: 'stool_oak', x: 1.1, z: 1.2, yaw: 0 }] } });
    let last = 0, given = 0, turn = 0; const album = [], theirs = new Set();         // newest first; theirs: `${to}.${id}` handed over
    const add = (by, daysAgo = 0, s = scene(last)) => { const p = { id: ++last, by, at: new Date(Date.now() - daysAgo * 864e5).toISOString(), scene: s, hung: false, who: [] }; album.unshift(p); return p; };
    const count = how === 'full' ? P.ALBUM : /^\d+$/.test(how) ? Math.min(P.ALBUM, Number(how)) : 4, bot = i => `bot-${(i >> 2) % 4}`;
    if (me.id) for (let i = 0; i < count; i++) add(i % 4 === 2 ? bot(i) : me.id, Math.ceil((count - i) / 3) + 1);
    const told = p => ({ id: p.id, by: person(p.by), at: p.at, scene: seen(p.scene, p.who), mine: p.by === me.id, from: p.by === me.id ? null : person(p.by), hung: p.hung });
    const receive = (from, by) => { const p = add(from); unseen.push({ key: 'photo', by, from, get photo() { return H.photoData.clean(told(p)); } }); return p; };
    if (params.get('present') === 'photo' && me.id && H.mockPhotos) { unseen.splice(0); receive('bot-0', 'near'); receive('bot-1', 'atelier'); }

    const no = reason => ({ ok: false, photo: null, reason }), find = id => album.find(p => p.id === id);
    const rpc = {
      photo_take: ({ p_scene: s, p_atelier: a }) => {
        if (how === 'today') return no('today'); if (album.length >= P.ALBUM) return no('full'); if (a && may(a)) return no('closed');
        const mine = (window.__hall && window.__hall.mine.look) || {}, room = a && window.__hall && window.__hall.room.state, dressed = { ...look(0), ...mine, flower: s.flower || null, paint: s.paint || null }, pet = s.cat && window.__hall && ((window.__hall.mates.mine && window.__hall.mates.mine.cat) || (window.__hall.life.cat && window.__hall.life.cat.mine && window.__hall.life.cat));
        s = JSON.parse(JSON.stringify(s)); if (pet) s.cat = { ...s.cat, kind: pet.kind, wear: pet.wear || {} }; else delete s.cat;
        const others = crowd(s.people); delete s.people; if (others.length) s.people = others.map(k => k.p);
        const p = add(me.id, 0, a ? { ...s, v: 1, look: dressed, room: { level: room.level, wall: room.wall, floor: room.floor, things: room.things } } : { ...s, look: dressed }); p.who = others.map(k => k.id); return { ok: true, photo: told(p) };
      },
      photo_people: ({ p_ids: ids }) => ({ ok: true, may: ids.filter(id => id !== me.id && !shy.has(id)), reason: null }),
      photo_shown: ({ p_on: on = null }) => { if (on !== null) shown = on; return { ok: true, on: shown, reason: null }; },
      photo_mine: ({ p_before: b }) => { const l = album.filter(p => !b || p.id < b); return { ok: true, photos: l.slice(0, P.PAGE).map(told), more: l.length > P.PAGE, count: album.length }; },
      photo_drop: ({ p_photo: id }) => { const i = album.findIndex(p => p.id === id); if (i < 0) return no('error'); album.splice(i, 1); return { ok: true }; },
      photo_hang: ({ p_photo: id, p_owner: o }) => {
        const p = find(id); if (!p || (o !== me.id && p.by !== me.id)) return no('error'); if (may(o)) return no('closed'); if (o === me.id && p.hung) return no('up');
        if (o === me.id) p.hung = true; if (H.mockHang) H.mockHang(o, { by: person(p.by), at: p.at, scene: seen(p.scene, p.who), mine: p.by === me.id }); return { ok: true, photo: { id: 9000 + id, by: person(p.by), at: p.at, scene: seen(p.scene, p.who), mine: p.by === me.id } };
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
