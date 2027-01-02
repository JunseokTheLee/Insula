// Local development only (js/hall-core.js, Hall.mock): never loaded on the
// real site. /ko/hall?mock=3 pretends that I am signed in, own every item and
// a handful of snacks, and that three visitors walk about in the room. Two
// tabs of the same browser also see each other (BroadcastChannel). Nothing is
// written anywhere.
//   ?mock=N      N strolling visitors (default 2, 0 for none)
//   ?mock&poor   only the sprout and no snacks
//   ?mock&nogift       no presents (js/hall-gift.js), as before their database update. Otherwise they can be given to a
//                      stroller, who now and then gives one back, to the other tab, and to any artist in their room
//                      Somebody I wave to waves back, and window.Hall.mockWave('bot-0') makes one wave to me
//                Something kind said to a stroller beside me (js/hall-feel.js) is answered a moment later, and
//                Whoever strolls within four metres dances along when I do (js/hall-dance.js); Hall.mockDance('bot-0', 'hop') makes one dance
//                of their own, 'bot-0' joined by Hall.mockDance('bot-1', null, 'bot-0'), Hall.mockDance('bot-0', '') ends it, and a
//                fourth value is by how many ms their beat is off. &dance=N (1 without N): N stand round me and dance; &nodance: the option is off
//                Hall.mockAct('bot-0', { type: 'jump', n: 5 }) makes one jump; &nojump: that option is off
//                window.Hall.mockFeel('bot-0', 'cool') makes one say that to me; a third value: to whom, null for nobody
//                Hall.mockHand('bot-0') holds out a hand to me (js/hall-hands.js) and then leads me about, also into the room
//                Hall.mockHand('bot-0', 'main-2'); 'bot-0', '' lets go. Whom I hold out mine to takes it, unless Hall.mockHands
//                is 'no'. &nohands: that option is off
//                With a stroller before the same picture (js/hall-spot.js) Hall.mockSpot('bot-0', .3, .4) is the place they
//                pick in it, a fourth value the picture; whom I pick for picks a moment later, Hall.mockSpots = 'near' or 'far'
//                from mine (in turn without it), or 'no': never
//   ?mock&present      two presents have arrived while I was away
//   ?mock&new    somebody of whom nothing is known: as &poor, and with &garden no paint either
//                (js/hall-guide.js asks them whether to show them around)
//   ?mock&kept=5 so many gifts were kept for me while I was a guest (js/guest.js), and come with &gift and &fruitgift on one card
//   ?mock&gift   the welcome present has not been given yet: Hall.data.welcome()
//                hands out three snacks and one thing to wear, once per page
//                (with &poor something new to wear). Without it: reason 'off'
//   ?mock&nopower      a snack helps with nothing (js/hall-treasure.js), as before their database update. Otherwise, with the rules of
//                      updates/0089_snack_powers.sql: &treat=N, it lasts so many seconds; &find=fruit|item|atelier, that is in every
//                      parcel (in turn without it); &day0=N, so many can still be found today
//   ?mock&xmas   it is Christmas (js/hall-xmas.js): the tree in the garden (&garden&room=garden), one present that waits
//                for me, and every game I finish on a pad of the garden gives something of Christmas; &xmas=over: it
//                was, until the 6th. Without it there is no Christmas, whatever the site options say
//                Hall.mockWalker('bot-0').put({ x, z, yaw, seat }) makes one stand there for good; Hall.mockAway puts those the
//                admin's list (&admin) has in other rooms somewhere else (js/hall-seek.js)
//   ?mock&words  what artists may write about themselves, at its longest: in
//                turn an English name and an English bio, the name alone, the
//                bio alone, neither (they are seen on /en); every bio in the
//                page's own language is as long as it may be, and so is the
//                name over the first stroller
//   ?mock&garden       the garden, and the paint all but full: one more artwork will do
//   ?mock&garden=full  every plot planted, all kinds and steps, by many people; a second zone with the rest
//   ?mock&garden&poor  none of the plants is mine: the next one is my first
//   ?mock&garden&tended=N   every grown plant has been given paint N times already (without it a few have: mine 0, 3, 12, 20,
//                      35 times in turn); &notend: a grown plant takes paint only once it is picked, as before 0076
//   ?mock&garden&village=N     the ateliers' village (js/hall-village-plan.js) with N of its lots taken, 5 without it, one of them mine
//                      (lot 3); =0: the first day, all ten are free and I have none yet; from ten on there is a second one, and so on; =full  the first is full, three live in the second.
//                      Some may be entered, some are shut (those with a plate have the names of the strollers and of the list
//                      of ateliers). Their yards have plants, of mine two; with &garden=full all but one place of mine.
//                      &nolot: I have none yet (nor has &guest); &room=village, village-2 begins there; &nolots: there is no
//                      village, the garden has its lane. The village needs ateliers: with &novillage, which means that there is
//                      no list of them (js/hall-atelier-mock.js), it is there with &atelier only
//                      The rules are those of updates/0093_village.sql
//   ?mock&garden=full&village=full&room=village    what has been made of the yards (js/hall-yard-plan.js, the rules of updates/0099_yards.sql;
//                      js/hall-atelier-mock.js plays them). Without more, or with &yard=0, mine is empty and every other neighbour has done something;
//                      &yard=mine only mine is decorated, eight things; &yard=full all of them, with as much as fits (twelve at most); &noyard as before 0099.
//                      The way into them (updates/0116_yard_gate.sql): some have chosen one, I have not; &gate=none, arch, wood, jeongnang, hareubang or
//                      lamps: this one before every house, mine too, and I have it; &gate=all: each house another; &gate=0: nobody has chosen; &nogate as before 0116
//                      &respot what grows in every yard has been moved about (updates/0148_yard_replant.sql), &respot=mine only in mine; &noreplant as before 0148.
//                      Whoever has chosen a lot in another tab (&nolot) is seen here with their yard.
//                      Hall.mockYard(2): whoever lives on lot 2 changes theirs; then Hall.mockAct('bot-0', { type: 'yard', lot: 2 }) says so
//   ?mock&garden&village=full&room=village    what its members have given to the village (js/hall-commons-plan.js, the rules of
//                      updates/0110_village_gifts.sql; js/hall-atelier-mock.js plays them): some of the twenty places are taken, none of
//                      them by me; &gifts=0 none is, &gifts=full all of them, two by me; &nogifts as before 0110
//                      Hall.mockGift(7, 'pinwheel'): a neighbour puts that on place 7; then Hall.mockAct('bot-0', { type: 'yard', lot: 2 }) says so
//   ?mock&garden&guest I am not signed in: paint in this browser, looking on, no planting
//                      The database of the garden is played here, with the rules of updates/0063_garden.sql, for
//                      as long as the page is open; js/hall-garden-data.js is the real one. Two tabs share what
//                      is planted. Without &garden there is no garden, whatever the site option says
//   ?mock&garden&pots=N    so many plants of mine are in pots already (js/hall-garden-pots.js, the rules of updates/0113_garden_pots.sql);
//                      &nopots: switched off, as before that file. Hall.mockPot(id) somebody else's plant goes into a pot and the
//                      others here are told of it; Hall.mockPot(id, zone, plot) it is planted again
//   ?mock&garden&fruitgift     100 picture fruits are waiting for me, as for every member once (updates/0100_fruit_welcome.sql);
//                      &fruitgift=N: so many. With &gift, &xmas or &present they come on that card
//   ?mock&garden&fruit=N   so many picture fruits are mine already (js/hall-garden-fruits.js; 12 without it), with the
//                      rules of updates/0069_garden_fruits.sql; &nofruit: switched off. Hall.mockFruit({ left, gifts, lose })
//                      sets what may still be picked and given, and loses the next so many answers. &admin: I give them
//                      without a limit and without having any (0073_admin_fruit_gift.sql). &nofruitnear: 0109 has not been
//                      applied; Hall.mockPresent('bot-0', 'fruit', 'near', 5) gives me five
//   ?mock&present=fruit        what has arrived is fruit, twice; &present=atelier: a donut and fruit, left in my atelier; =furniture, =yard (with &atelier): furniture.
//                      window.Hall.mockPresent('bot-0', 'donut', 'atelier') leaves one there while I am in
//   ?mock&atelier      ateliers, and 200 fruits (js/hall-atelier-mock.js says which others there are)
//                      Who is in them (js/hall-lane-people.js), with N > 0: of the houses asked for, the first always has somebody,
//                      the second nobody, the others change every 20 seconds. Hall.mockInside('atelier-bot-0', 2) sets one, null
//                      hands it back; -1: it does not answer. Another tab in it is counted as well
//   ?mock&garden&cat=wild    cats to make friends with (js/hall-cat-plan.js; they need ateliers): I have claimed one, a treat is all it still takes; =small
//                      it trusts me and waits for a larger atelier; =mine  it lives with me; =all  it knows every trick and has everything to
//                      wear; without it I have none yet. &nocats: the option is off. &course=<key> is for js/hall-cat-walk.js. Every
//                      third stroller has a cat along, and in most of their ateliers one lives. The rules are those of
//                      updates/0095_cats.sql and 0096_cat_walks.sql; window.Hall.mockCat({ care: 249, walks: 5 }) changes mine, and
//                      Hall.mockMate('bot-1', 'spin') makes that one's do a trick. Nothing is kept: a new page begins anew
//                      &cat=new: no cat and no treats for one, my first will bring some (updates/0102_cat_first_treats.sql); &cat=wild&first: I had one before
//                      there were any, they come now; &first=lost: and the first answer that says so never arrives
//                      &fullcat: mine is out with me and has had all its treats; it takes &hungry=20 steps instead of 300 until it can have one more
//                      (updates/0117_cat_hungry.sql); &nohungry: that has not been applied
//                      &nonose: it scents no parcels (js/hall-cat-nose.js); otherwise from three tricks on: Hall.mockCat({ care: 10 }) is two of them, 20 three, 80 eight
//                      &pals=N: seconds after I have come in, the first N strollers stand round me with a cat each, for good (js/hall-cat-pals.js); Hall.mockPals(N) does so
//                      where I am now. &nopals: the cats do not play with one another
//                      &nocatfruits: 0118 has not been applied (js/hall-cat-fruits.js; __hall.fetcher.soon() sends mine off as soon as I stand still)
//                      &visited=N: N people have given mine a treat (its card says so); &nocatguest: 0098 has not been applied; &nocatphotos: 0107 has not been.
//                      Hall.mockTreat('bot-1') and Hall.mockTreat('bot-1', null): a stroller here gives the cat of this atelier a treat, or strokes it
//                      &mats=N: so many of each material are mine (js/hall-workshop-plan.js; none without it), and Hall.mockMats({ yarn: 3 }) sets some; &wand: I have the wand;
//                      &spill=N: so many pieces lie round the workshop; &thanks=mats: whoever is thanked for a favour is given materials; &worklost: the first
//                      answer to making or picking up never arrives; &noworkshop: updates/0128_workshop.sql has not been applied
//                      &lunch=N: so many picnic lunches are mine (js/hall-picnic-plan.js); &nopicnic: there are no picnics; &nomorefolk: only the first four villagers;
//                      &mail=letter|present|flower: that waits for me until Sopo has told me. Hall.mockPicnicAsked: what the database was asked about picnics
//                      &ways=nature.treat.place.toy.sky (e.g. shy.cat_tuna.window.yarn.rain): what mine likes (js/hall-cat-ways.js); else it is drawn. &found=all or
//                      &found=treat-toy: I know that already. &away=N: I was last here N hours ago; &day=<key of DAYS>: that is what it has been doing (away: 4).
//                      Hall.mockCat({ away: 30 }) and Hall.mockCat({ foundOn: 0 }) do so later on. &noways: 0124 has not been applied
//   ?mock&garden&activity    activity levels (js/hall-activity-data.js), on wherever there is a garden with fruits: I am on level 3 and 12 points are
//                      missing; =up: seconds after I have come in I rise. &noactivity: there are none; &new: level 1. window.Hall.mockPoints(60)
//                      gives me points, as if I had done something for them.
//   ?mock&garden&stay=20      a surprise box waits for me (js/hall-stay.js; the rules of updates/0114_stay_gifts.sql): picture fruits; =40: the other one, too.
//                      &nostay: the option is off. Hall.mockStay(20) and Hall.mockStay(40) put one more of either there. &find=item|atelier says what is in the
//                      second, &staylost: the first answer to opening one never arrives. Hall.stay.BEAT = 5: five seconds of doing something count as five minutes
//   ?mock (&garden)    the people of the village (js/hall-folk-plan.js); js/hall-folk-data.js is answered from here, by the rules of updates/0125_folk.sql. &nofolk: the
//                      option is off. &warm=new|known|friend|close: how well all of them know me (without it: we have never met; what I am told counts from then on).
//                      &facts=cat-plant-flower-home: what they know of me, just these, and also walked, pots, many (of my plants are grown), young (the plant is
//                      still growing) and fresh; =none: nothing at all. Without it: a grown plant, a flower, my home, and my cat if one lives with me (&cat=mine).
//                      &guest: out of this page alone, and asked for nowhere; &warm counts there, too. &folklost: no answer ever comes. Hall.folkData.mind: what
//                      they remember just now; Hall.mockFolkAsked: every request there has been
//   ?mock&garden&cat=mine      the neighbours' cats, tales in two halves and small favours (js/hall-tale-plan.js); js/hall-neighbour-data.js is answered from here, by the
//                      rules of updates/0127_neighbours.sql. &near=N: so many are about (0 … 5; 4 without it); &knows=new|knows|friend: how well all of them know me
//                      (without it one is a friend, one knows me, the rest do not); &buddy: the first is a friend of my cat, too. &day=petted: somebody has stroked mine.
//                      &tale=<key of Hall.folkTales>: my cat has just come by that half (without a key any; &tale=<key>.<person> also one that is not in that file);
//                      &heard: the other has been told, too. Without &tale one may begin when mine has news (&away=9). &asks=N: so many favours a day (5). &favour=<key> (&done): saesun, or whoever asks
//                      that, has asked it and I have said yes; they know me then. &noneighbours, &notales, &nofavours: that option is off. &nearlost: no answer ever comes
//                      &guest: the cats are there, strangers all; a favour is in this page only. Hall.mockNear: every request there has been;
//                      Hall.mockGone(n): the owner of the nth cat has switched it off; Hall.mockFavour: my row, taken: 0 makes it long ago
//   ?mock&guests=N     visitors who are not signed in (js/hall-together.js): js/hall-together-mock.js says what there is; &noguests
//   ?mock&garden       the two shops by the sea (js/hall-shops-plan.js); js/hall-shops-data.js is answered from here, by the rules of
//                      updates/0136_shops.sql. &shop=goods or furniture opens that one; &fruit=N; &basket=sofa_cream,rug_round: these lie in the basket;
//                      &noshops: the option is off; &shopsfree: things are bought and sold anywhere, as before; &soldout: today's full prices are used up (&before137: as before that update, sales are refused then);
//                      &gifted: half of what I have was given to me; &shoplost: the answer to the first purchase or sale is lost, and to the second try as well
//   ?mock&garden       the water fight among members (js/hall-water-plan.js, MEMBERS); js/hall-water-data.js is answered from here, by the rules of
//                      updates/0139_water_fight.sql. &nomembers: that option is off; &nowater: there is none at all; &water=30: a round of so many seconds;
//                      &waterno=busy (full, month, late, signin): that is what opening and joining say; &waterlost: my first answer never arrives.
//                      Hall.mockWaterAsked: every request there has been. Who plays against me (&rivals=N): js/hall-water-rivals.js.
//                      The rounds lie in localStorage (weavo.mock.water): two tabs of this browser can play one another
//   ?mock&village=3&room=village&monster     the blot that eats colours (js/hall-monster-plan.js); js/hall-monster-data.js is answered from here, by the rules of updates/0140_monster.sql. Without &monster none
//                      comes; &nomonster: the option is off. It has just landed then; &monster=coming: ten seconds old, still in the sea; &monster=590: so many seconds old; &monster=soon: it comes ten seconds after
//                      the page has asked for the first time, in whatever room I am; &monster=grey: an hour ago it got away, &stains=3 of its stains are left; &monster=won: it has just been driven off, I had helped;
//                      &monster=join: the one another tab of this browser has (they share it then, also over js/hall-monster-net.js)
//                      &at=garden: it is in the garden all of us share instead (0147), it has just landed, or with &monster=coming, soon, won, 590 as above; &at=door: ten seconds before it goes into the hall; &at=hall: it has just come in there. No round of the water
//                      fight can be opened while it is there. A grey village is a village all the same
//                      &need=20 hits it takes, whoever helps; &fighters=N others help: with mock=N or more the strollers go to it, shoot and are heard on the line. &quiet: the month's messages are used up;
//                      &monsterlost: what I tell, wash or ask the result of is done, but no answer arrives; &monsterlost=2: the first two only
//                      Hall.mockMonster: { state, asked: every request there has been, win(), lose(), hit(n) (somebody else has), gray() (lost, an hour ago), none(), next(s) (one comes in s seconds), call(where) (an admin has pressed the button; 'garden', 'village', or as the address says) }
//   ?mock&garden&room=garden (or village)     the tiny blots (js/hall-blot-plan.js): js/hall-blot-data.js is answered from here, by the rules of updates/0145_tiny_blots.sql. &noblots: the option is off;
//                      &blotfull: today's fruits have all been given; =3: all but three; &blotlost: the first answer does not arrive, what was asked is done all the same; =2: the first two; &nofruit: there are no fruits at all.
//                      &blots=slow, bouncy or gold (js/hall-blots.js puts one right before me): whichever is caught is one of that kind then, and its turn is not looked at.
//                      Hall.mockBlots: { asked: every request there has been, caught: [{ zone, lane, turn, kind, fruits, at }], daily(n): so many of today's fruits are left }
//   ?mock&tips          the tip of the day (js/hall-tips-plan.js): js/hall-tips-data.js is answered from here, by the rules of updates/0149_tips.sql. Without &tips there is none, whatever the site
//                      options say. I have tried nothing and a card may come; &tips=<key>: all but this one; =done: all of them; =shown: today's card has been there already; =muted; =lost: no answer ever
//                      comes. Hall.mockTips: { asked: every request there has been, state, lose(n): the next n answers are lost, what was asked is done all the same,
//                      day(n): the last card was n days ago, other(key): another device shows this one now }
//   ?mock&draw          drawings made in the hall (js/hall-draw-plan.js): js/hall-draw-mock.js says what there is
//   ?mock&sky=stars    the changing sky (js/hall-sky-plan.js) stands still: clear, petals, rain, bow, dusk, stars or dawn; &sky=fast: all of them in
//                      turn within two minutes; without it, it follows the clock as on the real site. &nosky: the option is off
// Hall.data.loadMine({ bring: true }) answers brought: true when a guest's
// colours lie in this browser; they are shown and stay where they are.
"use strict";
(function (H) {
  H.startMock = async function (params) {
    const bots = Math.min(30, Math.max(Number(params.get('mock') || 2), Math.min(5, Number(params.get('rivals')) || 0))), fresh = params.has('new'), poor = params.has('poor') || fresh;
    let id = null; try { id = sessionStorage.getItem('weavo.mock.id'); } catch (e) { /* private mode */ }      // (the same one again after a reload)
    if (!id) { id = 'mock-' + Math.random().toString(36).slice(2, 8); try { sessionStorage.setItem('weavo.mock.id', id); } catch (e) { /* as above */ } }
    const guest = params.has('guest');
    const signIn = () => { if (!guest && me.id !== id) me = { ...me, id, username: '나', memberType: 'artist', isAdmin: params.has('admin') }; };
    signIn(); document.addEventListener('weavo:authchange', signIn);
    // The page has read its options by now, and holds the very object that is changed here.
    const settings = await getSiteSettings(); H.mockGarden = settings.gardenEnabled = (params.has('garden') || params.has('monster')) && !!H.gardenPlan;      // (the blot needs the village, and that the garden)
    settings.hallSkyEnabled = !params.has('nosky'); if (H.sky) H.sky.force(params.get('sky'));
    settings.hallChristmas = params.has('xmas'); settings.hallChristmasUntil = params.get('xmas') === 'over' ? '2020-01-06' : '2099-01-06';
    const ateliers = !!H.atelierPlan && (params.has('atelier') || (settings.gardenEnabled && !params.has('novillage')) || /^atelier/.test(params.get('room') || ''));
    settings.villageEnabled = H.mockLots = !!settings.gardenEnabled && ateliers && !!H.village && !params.has('nolots');
    settings.yardEnabled = H.mockYards = !!H.mockLots && !!H.yard && !params.has('noyard'); H.mockGates = !!H.mockYards && !!H.yard.WAYS && !params.has('nogate');
    settings.villageGifts = H.mockGifts = !!H.mockYards && !!H.commons && !params.has('nogifts');
    settings.catsEnabled = settings.catWalksEnabled = settings.catWearEnabled = H.mockCats = !!settings.gardenEnabled && ateliers && !!H.catPlan && !params.has('nocats'); settings.catGuestTreats = settings.catsEnabled && !params.has('nocatguest'); settings.catPhotos = settings.catsEnabled && !params.has('nocatphotos'); settings.atelierPhotoCats = !params.has('noatcats');
    settings.catFruits = settings.catsEnabled && !params.has('nocatfruits'); settings.catDay = settings.catsEnabled && !!H.catWays && !params.has('noways'); if (settings.gardenEnabled) startGarden(params.get('garden') === 'full', settings, () => me.id, poor, fresh);
    settings.activityEnabled = H.mockActivity = !!settings.gardenFruitEnabled && !params.has('noactivity'); if (H.mockActivity) startActivity(params, () => me.id, fresh);
    if (ateliers) {
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `/js/hall-atelier-mock.js?t=${Date.now()}`; s.onload = ok; s.onerror = no; document.head.append(s); });
      H.startAtelierMock(params, settings, () => me.id);
    }

    // ---- names and bios at their longest ----
    // js/common.js reads the profiles, this adds to what it has read: that way
    // the real reading is tried too, whether the English columns are there or not.
    const LONG_NAME = 'Alexandra Hyunjung Featherstonehaugh-Montgomery II';       // 50 characters
    if (params.has('words')) {
      const fill = text => (text + '\n\n').repeat(Math.ceil(1000 / text.length)).slice(0, 996) + ' END';       // 1,000
      const EN = fill('I paint what I hear on the way home: rain on a tin roof, the last bus, my neighbour singing.\n2019 First solo show, Seoul\n2023 Group show, Jeju');
      const KO = fill('집에 돌아오는 길에 들은 소리를 그립니다. 양철 지붕에 떨어지는 비, 막차, 노래하는 이웃.\n2019 첫 개인전, 서울\n2023 단체전, 제주');
      const order = [], read = window.selectProfiles;
      const written = p => {
        if (!order.includes(p.id)) order.push(p.id);
        const k = order.indexOf(p.id) % 4;
        return { ...p, name_en: k < 2 ? LONG_NAME : null, ...('bio' in p && { bio: KO, bio_en: k % 2 ? null : EN }) };
      };
      window.selectProfiles = async (...a) => { const r = await read(...a), d = r.data; return d ? { ...r, data: Array.isArray(d) ? d.map(written) : written(d) } : r; };
    }

    // ---- what I own, in memory ----
    const items = new Map([['sprout', 1]]), flowers = new Map();
    if (!poor) { for (const i of window.HALL_ITEMS) if (i.slot !== 'snack' && i.slot !== 'cat') items.set(i.key, 1); for (const k of ['cookie', 'lollipop', 'milk_banana', 'donut', 'cat_fish', 'cat_tuna', 'cat_cream']) items.set(k, 3); }
    const ok = o => new Promise(r => setTimeout(() => r({ ok: true, ...o }), 120)), no = reason => Promise.resolve({ ok: false, reason });
    const loadMine = H.data.loadMine;
    if (!guest) H.data.loadMine = async o => { const own = await loadMine(o); return { ...own, signedIn: true, ready: true, items: new Map(items), flowers: fresh ? 0 : 12, fruits: settings.gardenFruitEnabled ? treat : 0, brought: !!(o && o.bring) && own.look.colors.length > 0 }; };
    let treat = params.has('fruitgift') ? Number(params.get('fruitgift')) || 100 : 0, treated = 0;
    H.data.fruitGift = async () => { if (!treat || !settings.gardenFruitEnabled) return { ok: false, n: 0, have: null, reason: treat ? 'off' : 'already' }; const have = H.mockFruit({ add: treated ? 0 : treat }); treated++; return ok({ n: treat, have, reason: null }); };
    H.data.fruitGiftSeen = () => { treat = 0; };
    let gift = params.has('gift'), keptGifts = params.has('kept') ? Math.min(10, Number(params.get('kept')) || 1) : 0;
    if (window.Guest) Guest.collect = async () => {
      if (!keptGifts || guest) return null;
      const keys = window.HALL_ITEMS.filter(i => i.slot !== 'snack' && i.slot !== 'cat' && i.key !== 'sprout' && !i.season).map(i => [Math.random(), i.key]).sort((a, b) => a[0] - b[0]).slice(0, keptGifts).map(p => p[1]); keptGifts = 0;
      return keys.map(key => ({ key, qty: 1 }));
    };
    H.data.welcome = async () => {
      if (!gift) return { ok: false, items: [], reason: params.has('gift') ? 'already' : 'off' };
      gift = false;
      const mix = l => l.map(i => [Math.random(), i.key]).sort((a, b) => a[0] - b[0]).map(p => p[1]), wear = window.HALL_ITEMS.filter(i => i.slot !== 'snack' && i.slot !== 'cat' && i.key !== 'sprout');
      const fresh = wear.filter(i => !items.has(i.key)), keys = [...mix(window.HALL_ITEMS.filter(i => i.slot === 'snack')).slice(0, 3), mix(fresh.length ? fresh : wear)[0]];
      for (const k of keys) { const i = window.hallItem(k); items.set(k, i.slot === 'snack' ? (items.get(k) || 0) + 1 : 1); }
      return ok({ items: keys.map(key => ({ key, qty: 1 })), reason: null });
    };
    H.data.feedCat = async key => { const n = items.get(key) || 0; if (!n) return { ok: false, left: 0, reason: 'none' }; items.set(key, n - 1); return { ok: true, left: n - 1, reason: null }; };
    H.data.eatSnack = async (key, to, half) => { const n = items.get(key) || 0; if (!n && !half) return no('none'); if (!half) items.set(key, n - 1); const p = power(key, !!to); return ok({ left: half ? n : n - 1, power: p, treasures: p === 'treasure' ? found.left : 0 }); };

    if (H.shopsPlan) startShops(params, settings, () => (guest ? '' : me.id), items);
    if (H.workshopPlan) startWorkshop(params, settings, () => (guest ? '' : me.id), items);
    if (H.mockCats) startCats(params, settings, () => (guest ? '' : me.id), items, key => own(key));
    settings.folkEnabled = !!H.folkPlan && !params.has('nofolk'); if (H.talePlan) startNear(params, settings, () => (guest ? '' : me.id), items, key => own(key)); if (settings.folkEnabled) startFolk(params, settings, () => (guest ? '' : me.id), fresh); if (H.waterPlan) startWater(params, settings, () => (guest ? '' : me.id)); if (H.monsterPlan) startMonster(params, settings, () => (guest ? '' : me.id)); if (H.blotPlan) startBlots(params, settings, () => (guest ? '' : me.id));
    settings.tipsEnabled = params.has('tips'); if (settings.tipsEnabled) startTips(params, settings, () => (guest ? '' : me.id));

    // ---- what a snack helps with ----
    const POWER = { drink: 'paint', bite: 'treasure', sweet: 'grow' }, powers = new Map(), found = { left: 0, day: Number(params.get('day0') || 15), n: 0, done: new Map() }; settings.hallTreatPowers = !params.has('nopower') && !!H.powers;
    if (params.has('treat')) settings.hallTreatSeconds = settings.hallTreatTogether = Number(params.get('treat')) || 60;
    H.mockHas = p => settings.hallTreatPowers && powers.get(p) > Date.now();
    function power(key, shared) {
      const p = settings.hallTreatPowers ? POWER[window.hallItem(key).type] : null; if (!p) return null;
      powers.set(p, Date.now() + (Math.max(settings.hallTreatSeconds, settings.hallTreatTogether) + 26) * 1000); if (p === 'treasure') found.left = Math.min(found.day, 3 + !!shared); return p;
    }
    H.data.powers = async () => { const l = H.mockShared ? [power(H.mockShared, true)] : []; H.mockShared = null; return ok({ powers: l.filter(Boolean), treasures: found.left }); };
    H.data.treasure = async ticket => {
      if (found.done.has(ticket)) return ok({ ...found.done.get(ticket), left: found.left, already: true, reason: null }); if (!H.mockHas('treasure')) return no('late'); if (!found.left) return no('done');
      found.left--; found.day--; const kind = params.get('find') || ['fruit', 'item', 'atelier'][found.n++ % 3], any = l => l[Math.floor(Math.random() * l.length)], r = { kind, key: null, n: 1, have: ((H.fruits && H.fruits.have) || 0) };
      if (kind === 'fruit') { r.n = 1 + (found.n % 2); r.have += r.n; } else r.key = kind === 'item' ? own(any(window.HALL_ITEMS.filter(i => wearable(i.key) && i.key !== 'sprout' && !i.season)).key) : any(window.ATELIER_ITEMS.filter(i => i.price > 0 && i.price <= 20 && !['yard', 'fence', 'steps', 'gate'].includes(i.kind))).key;
      found.done.set(ticket, r); return ok({ ...r, left: found.left, reason: null });
    };
    settings.stayGifts = !!settings.gardenFruitEnabled && !params.has('nostay'); const boxes = [], opened = new Map(); let stayed = 0, losing = params.has('staylost');
    H.mockStay = n => { boxes.push(Number(n) >= 40 ? 2 : 1); if (window.__hall) window.__hall.stay.look(); }; if (params.has('stay')) { boxes.push(1); if (Number(params.get('stay')) >= 40) boxes.push(2); }
    H.data.stay = async did => { const m = settings.stayMinutes, was = stayed; if (did) { stayed += 5; for (const n of [1, 2]) if (was < m * n && stayed >= m * n && (n === 2 || settings.stayFruits > 0)) boxes.push(n); } return ok({ boxes: boxes.length, all: stayed >= m * 2, reason: null }); };
    H.data.openStay = async ticket => {
      const again = opened.get(ticket); if (again) return ok({ ...again, boxes: boxes.length, already: true, reason: null }); if (!boxes.length) return no('none');
      const kind = boxes.shift() === 1 ? 'fruit' : params.get('find') === 'item' || (params.get('find') !== 'atelier' && Math.random() < 0.5) ? 'item' : 'atelier', any = l => l[Math.floor(Math.random() * l.length)], r = { kind, key: null, n: 1, have: null };
      if (kind === 'fruit') { r.n = settings.stayFruits; H.mockFruit({ add: r.n }); } else r.key = kind === 'item' ? own((any(window.HALL_ITEMS.filter(i => wearable(i.key) && i.key !== 'sprout' && !i.season && !items.has(i.key))) || window.hallItem('crown')).key) : any(window.ATELIER_ITEMS.filter(i => i.price > 0 && i.price <= 20 && !['yard', 'fence', 'steps', 'gate'].includes(i.kind))).key;
      r.have = H.mockFruit({}); opened.set(ticket, r); if (losing) { losing = false; return { ok: false, kind: null, key: null, n: 0, have: null, boxes: 0, already: false, reason: 'error' }; } return ok({ ...r, boxes: boxes.length, already: false, reason: null });
    };
    H.data.loadFlowers = async ids => new Map(ids.map(k => [k, flowers.get(k) || { live: (k * 7) % 5, mine: false, until: null }]));
    H.data.placeFlower = async k => { const f = flowers.get(k); if (f && f.mine) return no('already'); const live = ((f && f.live) || (k * 7) % 5) + 1; flowers.set(k, { live, mine: true, until: null }); return ok({ live, until: null }); };
    H.data.flowerTotals = async () => new Map();

    // ---- presents ----
    settings.hallGiftEnabled = !params.has('nogift');
    const theirs = new Map(), unseen = params.has('present') ? [{ key: 'donut', by: 'room', from: 'bot-0' }, { key: 'crown', by: 'near', from: 'bot-1' }].filter(p => window.hallItem(p.key)) : [];
    const wearable = k => !['snack', 'cat'].includes(window.hallItem(k).slot), receive = (key, by, from = null, n = 1) => { if (!window.hallItem(key) && window.atelierItem && window.atelierItem(key)) { if (H.mockGoods && settings.giftFurniture && H.mockGoods(key)) unseen.push({ key, furniture: true, by, from }); return; } if (key === 'fruit') { unseen.push({ key, n, by, from }); if (H.mockFruit) H.mockFruit({ add: n }); return; } items.set(key, wearable(key) ? 1 : (items.get(key) || 0) + 1); if (H.mockHandedOn) H.mockHandedOn(key); unseen.push({ key, by, from }); };
    for (const p of unseen.splice(0)) receive(p.key, p.by, p.from);
    if (params.get('present') === 'atelier') unseen.splice(0, unseen.length, { key: 'donut', by: 'atelier', from: 'bot-0' }, { key: 'fruit', n: 3, by: 'atelier', from: 'bot-1' });
    if (params.get('present') === 'furniture') { unseen.splice(0); receive('sofa_cream', 'room', 'bot-0'); receive('chair_wood', 'near', 'bot-1'); }
    if (params.get('present') === 'yard') { unseen.splice(0); receive(window.ATELIER_ITEMS.find(i => i.kind === 'yard').key, 'near', 'bot-0'); }
    if (params.get('present') === 'fruit') unseen.splice(0, unseen.length, { key: 'fruit', n: 3, by: 'room', from: 'bot-0' }, { key: 'fruit', n: 5, by: 'room', from: 'bot-1' });
    H.data.nameFor = async id => { await new Promise(r => setTimeout(r, 150)); return params.has('words') ? LONG_NAME : String(id).startsWith('bot-') ? ['달빛수채화', '하늘을 그리는 사람', 'Mellow Kim', '초록고양이'][Number(id.slice(4)) % 4] : '옆 탭'; };
    H.data.people = async ids => Promise.all(ids.map(async (id, i) => ({ id, name: id === me.id ? me.username : await H.data.nameFor(id), avatar: '', type: i % 2 ? 'member' : 'artist', bio: i % 3 ? '바다와 새를 그려요. 색연필과 물감을 좋아하고, 매일 한 장씩 그리고 있어요.' : '', admin: id === me.id })));
    // Left in an atelier: only where I may come in.
    const left = where => !!where && where.atelier === true, shut = (to, where) => left(where) && (to === me.id ? 'own' : !settings.atelierGifts || !settings.hallGiftEnabled ? 'off' : !H.mockMay || !H.mockMay(to) ? 'closed' : '');
    H.data.givePresent = async (to, key, where) => {
      const n = items.get(key) || 0, own = theirs.get(to) || theirs.set(to, new Set()).get(to), no = shut(to, where); if (no) return { ok: false, left: n, reason: no }; if (!n || key === 'sprout') return { ok: false, left: 0, reason: 'none' };
      if (wearable(key) && own.has(key)) return { ok: false, left: n, reason: 'has' };
      own.add(key); if (n > 1) items.set(key, n - 1); else items.delete(key);
      return ok({ left: n - 1, reason: null });
    };
    await new Promise((go, stop) => { const s = document.createElement('script'); s.src = `/js/hall-photo-mock.js?t=${Date.now()}`; s.onload = go; s.onerror = stop; document.head.append(s); });
    H.startPhotoMock(params, settings, { unseen, may: id => (H.mockMay ? !H.mockMay(id) : id !== me.id) });
    if (H.drawPlan) { await new Promise((go, stop) => { const s = document.createElement('script'); s.src = `/js/hall-draw-mock.js?t=${Date.now()}`; s.onload = go; s.onerror = stop; document.head.append(s); }); await H.startDrawMock(params, settings, { may: id => !!H.mockMay && H.mockMay(id) }); }
    H.data.openPresents = async () => unseen.splice(0);
    H.data.loadItems = async () => new Map(items);
    H.mockWave = (from, back = false) => { const w = H.mockWalker && H.mockWalker(from); if (w) w.wait = Math.max(w.wait, 14); return H.mockAct(from, { type: 'wave', to: me.id, back }); };
    H.mockFeel = (from, key, to = me.id) => { const w = H.mockWalker && H.mockWalker(from); if (w) w.wait = Math.max(w.wait, 8); return H.mockAct(from, { type: 'feel', key, to }); };
    H.mockSpot = (from, x, y, work = null) => { const w = H.mockWalker && H.mockWalker(from), a = window.__hall && window.__hall.actors.me.art; if (w) w.wait = Math.max(w.wait, 40); return H.mockAct(from, { type: 'spot', to: me.id, work: work != null ? work : a && a.work.id, x, y }); };
    // (Furniture, too, with &atelier: js/hall-atelier-mock.js.)
    // (by: 'atelier': put into the box in mine, which everybody in the room sees)
    H.mockPresent = (from, key, by = 'near', n = 3) => { receive(key, by, from, n); if (H.mockAct) H.mockAct(from, by === 'near' ? { type: 'present', to: me.id, key } : { type: 'box', key }); };

    // ---- Christmas ----
    // Something of it I do not have yet, or null while js/hall-catalog.js has nothing of the kind.
    const ofXmas = () => { const l = window.HALL_ITEMS.filter(i => i.season === 'xmas' && !(wearable(i.key) && items.has(i.key))); return l.length ? l[Math.floor(Math.random() * l.length)].key : null; };
    const own = key => { items.set(key, wearable(key) ? 1 : (items.get(key) || 0) + 1); return key; };
    let waits = H.christmas(settings) ? own(ofXmas() || 'cookie') : null;
    H.data.christmas = async () => (H.christmas(settings) ? waits ? ok({ items: [{ key: waits, qty: 1 }], reason: null }) : no('already') : no('off'));
    H.data.christmasSeen = () => { waits = null; };
    if (params.has('xmas') || params.has('spent')) {     // a game gives an item; &spent: a fruit; &spent=all: today's gifts are gone. &old: as before update 0075
      const rpc = sb.rpc.bind(sb), before = params.has('old'), out = params.get('spent') === 'all', nextFruit = () => ((H.fruits && H.fruits.have) || 0) + (out ? 0 : 1), round = () => { const key = own((H.christmas(settings) && ofXmas()) || 'cookie'), slot = window.hallItem(key).slot; return { ok: true, key, qty: items.get(key), kind: wearable(key) ? 'wear' : slot, tier: 2, already: false, reason: null }; };
      const played = { mini_start: () => 'mock-round', mini_finish: () => ({ ok: true }), hall_claim_item: params.has('spent') ? () => ({ ok: false, already: false, reason: 'none', ...(!before && { fruit: out ? 0 : 1, have: nextFruit(), left: out ? 0 : 7, daily: 60 }) }) : round,
        mini_fruit: () => (out ? { ok: false, got: 0, left: 0, daily: 20, reason: 'many' } : { ok: true, got: 1, have: nextFruit(), left: 7, daily: 20, reason: null }) }; settings.miniItemsPerDay = settings.miniFruitsPerDay = 20; settings.miniRewardsPerDay = before ? null : 60; settings.miniFruitChance = 50;
      sb.rpc = (fn, args) => (played[fn] ? Promise.resolve({ data: played[fn](), error: null }) : rpc(fn, args));
    }

    // ---- company ----
    if (params.has('nojump')) settings.hallJumpEnabled = false;
    if (params.has('nodance')) settings.hallDanceEnabled = false;
    H.net.real = H.net.create;           // guests and members together: js/hall-together-mock.js plays the server, and this one runs on it
    H.net.create = H.net.pretend = ({ on, magic = () => null, dance = () => null }) => {
      const channel = window.BroadcastChannel ? new BroadcastChannel('weavo-hall-mock') : null, seen = new Map();
      let spots = 0, room = null, sent = '', sentAt = 0, state = null, walkers = [], timer = 0;
      // What a snack is doing to me, for the other tab; and to make one do it to a stroller, as if I had come in later.
      const spell = () => { const m = magic(id); return m ? { magic: { key: m.key, other: m.other, left: m.left, mate: m.mate } } : {}; }, step = () => ({ step: dance(id) }), landed = d => H.dance && H.dance.land(d, 0);
      H.mockMagic = (who, key, { other = null, mate = null, left = 300 } = {}) => { const w = walkers.find(b => b.id === who); if (w) w.magic({ key, other, mate, left }); };
      // Those who are elsewhere in the hall. Hall.mockAway('bot-41', room id | null, unseen): from now on there (null: in no room), and not to be seen there; without a room: gone.
      let told = false; const lone = new Map(), hides = new Set(); H.mockAway = (who, at, unseen = false) => { told = true; const i = walkers.findIndex(w => w.id === who); if (i >= 0) { walkers.splice(i, 1); on.gone(who); } if (at === undefined) lone.delete(who); else lone.set(who, at); if (unseen) hides.add(who); else hides.delete(who); };
      let along = null;                    // the stroller who has just come through a door with me
      if (params.has('nohands')) settings.hallHandsEnabled = false;
      H.mockHand = (who, to) => { const w = walkers.find(b => b.id === who); if (!w) return; if (to === '') w.hold(null); else if (to) { on.act(who, { type: 'hand', to: id, room: to }); along = { i: Number(who.slice(4)), room: to, lead: true }; walkers.splice(walkers.indexOf(w), 1); on.gone(who); } else { w.lead = true; w.wait = Math.max(w.wait, 14); on.act(who, { type: 'hand', to: id, room: null }); } };
      H.mockDance = (who, key = 'sway', to = null, off = 0) => {
        const w = walkers.find(b => b.id === who), other = to && dance(to); if (!w || !H.dance) return; if (key === '') { on.act(who, { type: 'dance', key: null }); w.wait = 1; return; }
        w.wait = Math.max(w.wait, 62); on.act(who, { type: 'dance', to, yaw: null, ...landed(other || { key: key || 'sway', ms: ((Date.now() + off) % 20000 + 20000) % 20000, left: 60 }) });
      };
      H.mockAct = on.act; H.mockWalker = id => walkers.find(w => w.id === id);
      H.mockPals = (n = 1) => { const w = window.__hall.world, m = window.__hall.actors.me, front = H.util.heading(w.camera.position.x, w.camera.position.z, m.x, m.z); return walkers.slice(0, n).map((b, i) => { const a = front + [1.1, -1.1, 0.4, -0.4, 2.2, -2.2][i % 6], r = [1.5, 1.7, 2.2, 2.4, 1.6, 1.8][i % 6], q = w.settle(m.x - Math.sin(a) * r, m.z - Math.cos(a) * r); b.put({ x: q.x, z: q.z, yaw: H.util.heading(q.x, q.z, m.x, m.z), cat: petOf(H.mockCats.along(i + 1)) }); return b.id; }); };
      const net = {
        online: true, get count() { return 1 + seen.size + walkers.length; }, get heads() { return this.count + (bots ? 3 : 0); },
        async whereabouts(ids) {
          await new Promise(r => setTimeout(r, 900)); const other = ids.filter(i => i !== room); if (bots && !told) { told = true; for (const [w, r] of [['bot-41', other[0] || null], ['bot-42', other[other.length - 1] || null], ['bot-43', null]]) if (!lone.has(w)) lone.set(w, r); }
          return new Map([[id, room], ...[...where].map(([i, r]) => [i, ids.includes(r) ? r : null]), ...lone, ...[...seen.keys(), ...walkers.map(w => w.id)].map(i => [i, room])]);
        },
        async inside(ids) {
          await new Promise(r => setTimeout(r, 400)); const found = new Map(); if (!room) return found;
          const turns = Math.floor(Date.now() / 20000), tabs = id => [...where.values()].filter(r => r === id).length;
          ids.forEach((id, i) => { const n = set.has(id) ? set.get(id) : (bots && (i === 0 || (i > 1 && (turns + i) % 2)) ? 1 + i % 2 : 0) + tabs(id); if (n >= 0 && id !== 'atelier-bot-1') found.set(id, n); }); return found;
        },
        join(r, s) {
          room = r.id; state = s; sent = ''; seen.clear(); walkers = []; clearInterval(timer);
          setTimeout(() => { if (room === r.id) { for (let i = 0; i < bots; i++) walkers.push(bot(i)); for (const [who, at] of lone) if (at === r.id && !hides.has(who)) walkers.push(bot(Number(who.slice(4)))); if (along && along.room === r.id) { let w = walkers.find(b => b.id === `bot-${along.i}`); if (!w) walkers.push(w = bot(along.i)); const a = window.__hall.actors.me; if (along.lead) w.lead = true; w.put({ x: a.x, z: a.z, yaw: a.yaw }); w.wait = 6; w.hold({ id, lead: along.lead, side: 1 }); } along = null; on.status(true, net.count); } }, 600); if (H.mockCats && params.has('pals')) setTimeout(() => { if (room === r.id) H.mockPals(Number(params.get('pals')) || 1); }, 3000);
          if (params.has('dance')) setTimeout(() => { if (room !== r.id) return; const n = Number(params.get('dance')) || 1, a = window.__hall.actors.me, W = window.__hall.world; walkers.slice(0, n).forEach((w, i) => { const k = (i + 0.5) / n * 6.283, R = n > 2 ? 1.7 : 1.4, p = W.settle(a.x + Math.sin(k) * R, a.z + Math.cos(k) * R, H.BODY_R); w.put({ x: p.x, z: p.z, yaw: 0 }); H.mockDance(w.id, i ? null : 'sway', i ? 'bot-0' : null); w.wait = 1e9; }); }, 1800);
          timer = setInterval(() => walkers.forEach(w => w.think()), 400); post({ hello: true, ...s, ...spell(), ...step() });
        },
        leave() { if (room) post({ bye: true }); room = null; clearInterval(timer); walkers = []; seen.clear(); },
        update(s) {
          state = s; for (const w of walkers) { const mine = s.hand && s.hand.id === w.id ? s.hand : null, his = w.held(); if (w.lead && mine && !mine.lead && !his) { w.hold({ id, lead: true, side: mine.side }); w.wait = 2; } else if (his && !mine && Date.now() - w.since > 2500) { w.lead = false; w.hold(null); } }
          const k = JSON.stringify([s.seat, s.eat, s.look, Math.round(s.vx * 2), Math.round(s.vz * 2), s.c, s.hand]); const now = Date.now(); if (k !== sent || ((s.vx || s.vz) && now - sentAt > 2500)) { sent = k; sentAt = now; post({ ...s, ...spell(), ...step() }); } },
        act(a) { if (a.type === 'water' && a.do) { post({ act: a }); if (H.mockWaterCall) H.mockWaterCall(a); return true; } if (a.type === 'hand') { post({ act: a }); const w = walkers.find(b => b.id === a.to); if (w && a.room) along = { i: Number(a.to.slice(4)), room: a.room, lead: false }; else if (w && H.mockHands !== 'no') { w.wait = Math.max(w.wait, 20); setTimeout(() => { if (walkers.includes(w)) { w.lead = false; w.hold({ id, lead: false, side: 1 }); } }, 1500); } return !!w || seen.has(a.to); } if (a.type === 'spot') { post({ act: a }); const w = walkers.find(b => b.id === a.to), far = H.mockSpots ? H.mockSpots === 'far' : (spots++ % 2); if (w) { w.wait = Math.max(w.wait, 40); const by = v => (far ? (v > 0.5 ? v - 0.42 : v + 0.42) : Math.max(0, Math.min(1, v + 0.04))); if (H.mockSpots !== 'no') setTimeout(() => { if (walkers.includes(w)) H.mockSpot(a.to, by(a.x), by(a.y), a.work); }, 2600); } return !!w || seen.has(a.to); } if (a.type === 'dance') { post({ act: a }); if (a.key) for (const w of walkers) { const p = window.__hall.actors.peers.get(w.id), m = window.__hall.actors.me; if (p && !p.seat && !p.walking && Math.hypot(p.x - m.x, p.z - m.z) < 4 && !dance(w.id)) { w.wait = Math.max(w.wait, 62); setTimeout(() => { if (walkers.includes(w) && dance(id)) H.mockDance(w.id, null, id); }, 1200 + Math.random() * 900); } } return true; } post({ act: a, n: a.key === 'fruit' ? H.mockHanded : undefined }); if (a.type === 'feel') { const w = walkers.find(b => b.id === a.to); if (w && H.feeling(a.key).group === 'praise') { w.wait = Math.max(w.wait, 10); setTimeout(() => { if (walkers.includes(w)) H.mockFeel(a.to, ['thanks', 'shy', 'moved', 'love'][Math.floor(Math.random() * 4)]); }, 1500); } return; } if (a.type === 'wave') { const w = walkers.find(b => b.id === a.to); if (w) { w.wait = Math.max(w.wait, 14); if (!a.back) setTimeout(() => H.mockWave(a.to, true), 1600); } return true; } const got = a.type === 'present' && walkers.find(b => b.id === a.to); if (got) got.wait = Math.max(got.wait, 14); if (got) setTimeout(() => H.mockPresent(a.to, 'lollipop'), 9000); if (a.type === 'share') { const w = walkers.find(b => b.id === a.to); if (w) w.treat(a.key); } },
        dispose() { net.leave(); if (channel) channel.close(); },
      };
      function post(m) { if (channel && room) channel.postMessage({ from: id, room, ...m }); }
      const pets = new Map(), petOf = c => { if (!c || !H.catPlan) return null; if (!pets.has(c)) pets.set(c, H.catPlan.read(c)); return pets.get(c); };       // (the same object for the same cat)
      const where = new Map(), set = new Map(); H.mockInside = (id, n) => { if (n == null) set.delete(id); else set.set(id, n); };       // the other tabs and their rooms; what has been set by hand
      if (channel) channel.onmessage = ({ data: m }) => {
        if (m.bye) where.delete(m.from); else where.set(m.from, m.room);
        if (m.room !== room) { if (seen.has(m.from)) { seen.delete(m.from); on.gone(m.from); on.status(true, net.count); } return; }
        if (m.bye) { seen.delete(m.from); on.gone(m.from); } else if (m.act) { if ((m.act.type === 'spot' || m.act.room) && m.act.to !== id) return; if (m.act.type === 'present' && m.act.to === id) receive(m.act.key, 'near', m.from, m.n); on.act(m.from, m.act.type === 'dance' && m.act.key ? { ...m.act, ...landed(m.act) } : m.act); }
        else { const isNew = !seen.has(m.from); seen.set(m.from, 1); on.peer(m.from, { ...m, cat: petOf(m.c), dance: m.step ? landed(m.step) : null }, isNew); if (m.hello && state) { sent = ''; net.update(state); } }
        on.status(true, net.count);
      };

      // A visitor who goes from picture to picture and sometimes sits down.
      function bot(i) {
        const w = window.__hall.world, all = s => window.HALL_ITEMS.filter(k => k.slot === s), any = l => l[Math.floor(Math.random() * l.length)];
        const spot = any(w.catWalk || []) || w.spawn;
        const s = {
          x: spot.x, z: spot.z, yaw: Math.random() * 6, vx: 0, vz: 0, seat: null, eat: null, cat: H.mockCats && i % 3 === 1 ? petOf(H.mockCats.along(i)) : null,
          look: { colors: Array.from({ length: 1 + i % 5 }, () => '#' + new window.__hall.THREE.Color().setHSL(Math.random(), 0.55, 0.62).getHexString()), head: any(all('head')).key, face: Math.random() < 0.5 ? any(all('face')).key : null, neck: Math.random() < 0.6 ? any(all('neck')).key : null,
            ...Object.fromEntries((H.WEAR || []).slice(3).map(p => [p, Math.random() < 0.5 && all(p).length ? any(all(p)).key : null])), skin: H.SKINS ? any(H.SKINS).key : 'cream' },
        };
        const b = { id: `bot-${i}`, path: [], wait: Math.random() * 4, end: null };
        const tell = isNew => on.peer(b.id, { ...s }, !!isNew); tell(true);
        b.held = () => s.hand || null; b.hold = h => { const p = window.__hall.actors.peers.get(b.id); if (p && s.hand && !s.hand.lead) { s.x = p.x; s.z = p.z; s.yaw = p.yaw; } s.hand = h; b.since = Date.now(); if (h && !h.lead) { b.path = []; s.vx = s.vz = 0; b.wait = 1e9; } else if (!h) b.wait = 3; tell(); };
        b.put = o => { Object.assign(s, { seat: null, vx: 0, vz: 0 }, o); b.path = []; b.wait = 1e9; tell(true); };      // stands there from now on
        b.magic = m => on.peer(b.id, { ...s, magic: m }, false);
        b.treat = key => { if (b.path.length) return; s.eat = key; b.wait = Math.max(b.wait, H.MEAL + 6); tell(); setTimeout(() => { s.eat = null; tell(); }, H.MEAL * 1000); };
        // Goes where a game has them (js/hall-water-rivals.js); null: is elsewhere. free: strolls on.
        b.play = to => {
          b.wait = 1e9; b.path = []; if (!to) { if (!b.hid) { b.hid = true; on.gone(b.id); } return; } const t = performance.now(), news = Math.hypot(to.vx - s.vx, to.vz - s.vz) > 0.3 || t - (b.toldAt || 0) > 330;
          Object.assign(s, { seat: null, eat: null, x: to.x, z: to.z, yaw: to.yaw, vx: to.vx, vz: to.vz }); if (b.hid || news) { const isNew = !!b.hid; b.hid = false; b.toldAt = t; tell(isNew); }
        };
        b.free = () => { s.vx = s.vz = 0; b.wait = 3; const isNew = !!b.hid; b.hid = false; tell(isNew); };
        b.think = () => {
          const dt = 0.4;
          if (b.path.length) {
            const to = b.path[0], dx = to.x - s.x, dz = to.z - s.z, d = Math.hypot(dx, dz), v = 2;
            if (d <= v * dt) { s.x = to.x; s.z = to.z; b.path.shift(); if (!b.path.length) { s.vx = s.vz = 0; if (b.end.seat) s.seat = b.end.seat; if (b.end.yaw != null) s.yaw = b.end.yaw; b.wait = 5 + Math.random() * 9; tell(); return; } }
            const n = b.path[0], ex = n.x - s.x, ez = n.z - s.z, e = Math.hypot(ex, ez) || 1, vx = ex / e * v, vz = ez / e * v, turned = Math.hypot(vx - s.vx, vz - s.vz) > 0.2;
            s.vx = vx; s.vz = vz; if (turned) tell(); s.x += vx * dt; s.z += vz * dt; return;
          }
          if ((b.wait -= dt) > 0) return;
          if (s.seat) { s.seat = null; s.eat = null; tell(); }
          const seat = !s.hand && Math.random() < 0.25 ? any(w.seats) : null, art = ((w.room.kind !== 'garden' || Math.random() < 0.4) && any(w.arts)) || (settings.gardenEnabled && (w.room.village ? before(any(H.village.LOTS)) : beside(any(H.gardenPlan.PLOTS)))); if (!art && !seat) return;
          b.end = seat ? { x: seat.x, z: seat.z + 0.6, seat: seat.id } : { x: art.stand.x + (Math.random() - 0.5) * 1.2, z: art.stand.z + (Math.random() - 0.5) * 0.6, yaw: art.stand.yaw };
          b.path = w.route(s.x, s.z, b.end.x, b.end.z);
        };
        return b;
      }
      return net;
    };
    await new Promise((go, stop) => { const s = document.createElement('script'); s.src = `/js/hall-together-mock.js?t=${Date.now()}`; s.onload = go; s.onerror = stop; document.head.append(s); });
    H.startTogetherMock({ params, settings, guest, bots });
    if (H.waterNet && H.waterGame && H.mockWaterServer) {        // members to have a water fight with, on this computer only
      await new Promise((go, stop) => { const s = document.createElement('script'); s.src = `/js/hall-water-rivals.js?t=${Date.now()}`; s.onload = go; s.onerror = stop; document.head.append(s); });
      H.waterRivals.start({ params, settings, server: H.mockServer() });
    }
  };

  // ---------- the levels, played (updates/0101_activity.sql) ----------
  // What this page asks the garden for is counted here, the rest (games, my cat, flowers, presents) only by Hall.mockPoints(n).
  function startActivity(params, who, fresh) {
    const NEED = 50, GIVES = 10, looked = new Set(), up = params.get('activity') === 'up', it = fresh ? { points: 0, level: 1 } : { points: 138, level: 3 }; let told = it.level, paid = it.level, news = 0, first = true;
    const add = n => { it.points += n; it.level = 1 + Math.floor(it.points / NEED); }, look = w => { if (looked.has(w) || looked.size >= 30) return false; looked.add(w); add(1); return true; };
    H.mockPoints = n => { add(n); H.activityData.stir(); };
    const member = () => { if (!who()) throw new Error('sign-in required'); }, garden = H.gardenServer;
    H.gardenServer = async (fn, args) => { const r = await garden(fn, args); if (r && r.ok) { if (fn === 'garden_collect') look(String(args.p_work)); if (fn === 'garden_water') add(args.p_plant ? 3 : 5); } return r; };
    H.activityServer = async (fn, args) => {
      await new Promise(go => setTimeout(go, 120)); member();
      if (fn === 'activity_look') { const ok = look(String(args.p_work)); return { ok, reason: ok ? null : 'already', looks: 30 - looked.size }; }
      if (fn === 'activity_seen') { if (args.p_level >= it.level) news = 0; told = Math.max(told, Math.min(args.p_level, it.level)); return { ok: true }; }
      if (paid < it.level) { const n = (it.level - paid) * GIVES; news += n; paid = it.level; H.mockFruit({ add: n }); }
      if (first && up) setTimeout(() => H.mockPoints(NEED - it.points % NEED + 3), 5000); first = false;
      return { ok: true, points: it.points, level: it.level, into: it.points % NEED, need: NEED, gives: GIVES, looks: 30 - looked.size, news: it.level > told ? { level: it.level, fruits: news } : null, fruits: H.mockFruit({}) };
    };
  }

  // ---------- the water fight among members, played ----------
  // The rules of updates/0139_water_fight.sql, for whoever asks: H.mockWaterServer('water_join', { p_round }, 'bot-0') is one of the others. H.mockWaterRounds: all rounds, taken: change them.
  function startWater(params, settings, myId) {
    const P = H.waterPlan, num = (key, lo, hi, or) => { const n = Number(settings[key]); return settings[key] != null && settings[key] !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or; };
    if (params.has('nowater')) settings.waterFight = false; settings.waterMembers = !params.has('nomembers'); if (!P.members(settings)) { settings.waterMembers = false; return; }
    const rounds = H.mockWaterRounds = [], asked = H.mockWaterAsked = []; let losing = params.has('waterlost'), refuse = params.get('waterno');
    // The same rounds for every tab: read when another one has written, so that what is changed by hand here (H.mockWaterRounds) stays.
    const KEY = 'weavo.mock.water'; let seen = null;
    const load = () => { try { const l = localStorage.getItem(KEY); if (l !== seen) { seen = l; rounds.splice(0, rounds.length, ...(JSON.parse(l) || [])); } } catch (e) { /* this tab alone then */ } };
    const save = () => { try { const l = JSON.stringify(rounds); if (l !== seen) { localStorage.setItem(KEY, l); seen = l; } } catch (e) { /* the same */ } };
    const now = () => Date.now(), end = r => r.began + (r.seconds + 3) * 1000, here = r => r.players.filter(p => !p.left), told = r => r.players.filter(p => p.told), fail = (reason, left) => ({ ok: false, reason, ...(left && { left }) }), mid = l => l.sort((a, b) => a - b)[Math.ceil(l.length / 2) - 1];
    const list = r => here(r).sort((a, b) => a.i - b.i).map(p => ({ id: p.id, i: p.i })), lobby = (r, id) => ({ ok: true, reason: null, round: r.id, i: r.players.find(p => p.id === id).i, mine: r.by === id, players: list(r), left: Math.max(0, Math.ceil(20 - (now() - r.opened) / 1000)), seats: r.seats, seconds: r.seconds });
    const firsts = (rows, h = 'hits', g = 'got') => { const top = Math.max(...rows.map(p => p[h])), least = Math.min(...rows.filter(p => p[h] === top).map(p => p[g])); return rows.filter(p => p[h] === top && p[g] === least).map(p => p.id).sort(); };
    function settle(r) {
      const T = told(r); if (r.done || !r.began || (here(r).some(p => !p.told) && now() < end(r) + (T.length ? 15e3 : 6e4))) return; r.done = now(); r.told = T.length;
      const votes = T.map(t => firsts(r.players.filter(p => t.told[p.id]).map(p => ({ id: p.id, ...t.told[p.id] }))).join()), top = votes.find(v => v && votes.filter(o => o === v).length * 2 > T.length), first = top ? top.split(',') : [];
      for (const p of r.players) { const l = T.map(t => t.told[p.id]).filter(Boolean); p.hits = l.length ? mid(l.map(o => o.hits)) : 0; p.got = l.length ? mid(l.map(o => o.got)) : 0; p.first = first.includes(p.id); }
      const better = (a, b) => (a.first || b.first ? a.first && !b.first : a.hits > b.hits || (a.hits === b.hits && a.got < b.got)), day = rounds.filter(o => o !== r && o.done > now() - 864e5);
      const pair = T.map(p => p.id), same = T.length === 2 && day.filter(o => o.told === 2 && o.players.some(p => p.kind) && pair.every(id => o.players.some(p => p.id === id && p.told))).length >= 2;
      const most = T.length <= 2 ? num('waterFirst2', 0, 20, 3) : T.length <= 4 ? num('waterFirst4', 0, 20, 5) : num('waterFirst6', 0, 20, 8);
      for (const p of r.players) {
        p.place = 1 + r.players.filter(o => better(o, p)).length; Object.assign(p, { kind: null, why: p.told ? null : 'late', fruits: 0 }); if (!p.told) continue;
        const had = kind => day.filter(o => o.players.some(q => q.id === p.id && q.kind === kind)).length, won = p.first && p.hits > 0;
        if (T.length < 2) p.why = 'few'; else if (same) p.why = 'same';
        else if (won && had('first') < num('waterFirstDaily', 0, 20, 3)) { p.kind = 'first'; p.fruits = first.length > 1 ? Math.ceil(most / 2) : most; }
        else if (had('part') < num('waterPartDaily', 0, 30, 5)) { p.kind = 'part'; p.fruits = num('waterPart', 0, 10, 1); p.why = won ? 'daily' : top ? null : 'odds'; } else p.why = 'daily';
      }
    }
    const drop = r => { rounds.splice(rounds.indexOf(r), 1); }, prize = (r, id) => { const p = r.players.find(o => o.id === id); if (r.done && p.fruits && !p.paid && id === myId() && H.mockFruit) { p.paid = true; H.mockFruit({ add: p.fruits }); } return { ok: true, done: !!r.done, left: r.done ? 0 : Math.max(1, Math.ceil((end(r) + 15e3 - now()) / 1000)), place: r.done ? p.place : null, fruits: p.fruits || 0, have: H.mockFruit && id === myId() ? H.mockFruit({}) : 0, kind: p.kind || null, reason: p.why || null, board: r.done ? r.players.map(o => ({ id: o.id, i: o.i, hits: o.hits, got: o.got, place: o.place })).sort((a, b) => a.place - b.place || a.i - b.i) : [] }; };
    const rpc = {
      water_open(id) {
        const old = rounds.find(o => !o.done && !o.began && o.by === id && now() >= o.opened + 19e3 && o.players.length < 2); if (old) drop(old);
        const r = rounds.find(o => !o.done); if (r && !r.began && r.by === id) return lobby(r, id); if (r) return fail('busy', Math.max(1, Math.ceil(((r.began ? end(r) : Math.max(now(), r.opened + 2e4) + (r.seconds + 3) * 1000) - now()) / 1000))); const blot = H.mockBlotHere ? H.mockBlotHere() : 0; if (blot) return { ...fail('busy', blot), by: 'monster' };
        const n = { id: crypto.randomUUID(), by: id, opened: now(), began: 0, done: 0, seconds: Math.round(num('waterMinutes', 1, 5, 3) * 60), seats: Math.round(num('waterPlayers', 2, 6, 6)), players: [{ id, i: 0 }] }; const s = Number(params.get('water')); if (s >= 5) n.seconds = Math.min(600, Math.round(s)); rounds.push(n); return lobby(n, id);
      },
      water_join(id, r) { if (r && !r.done && here(r).some(p => p.id === id)) return lobby(r, id); if (!r || r.began) return fail('late'); if (r.players.length >= r.seats) return fail('full'); let i = 0; while (r.players.some(p => p.i === i)) i++; r.players.push({ id, i }); return lobby(r, id); },
      water_begin(id, r) {
        if (!r || r.done || !here(r).some(p => p.id === id) || (r.began && now() >= end(r))) return fail('late');
        if (!r.began) { const past = now() >= r.opened + 19e3; if (r.by !== id && !past) return fail('wait'); if (r.players.length < 2) { if (past) drop(r); return fail('alone'); } r.began = now(); }
        const { left, seats, ...rest } = lobby(r, id); return { ...rest, late: Math.round((now() - r.began) / 10) / 100 };
      },
      water_leave(id, r) { if (r && !r.done) { const p = r.players.find(o => o.id === id); if (p && !r.began) { r.players.splice(r.players.indexOf(p), 1); if (!r.players.length) drop(r); else if (r.by === id) r.by = list(r)[0].id; } else if (p && !p.told) { p.left = now(); settle(r); } } return { ok: true }; },
      water_finish(id, r, said) { const p = r && r.began && r.players.find(o => o.id === id); if (!p || p.left) return fail('late'); if (!r.done && !p.told) { if (now() < r.began + r.seconds * 800) return fail('early'); p.told = Object.fromEntries(r.players.filter(o => said && said[o.id]).map(o => [o.id, { hits: Number(said[o.id].hits), got: Number(said[o.id].got) }])); settle(r); } return prize(r, id); },
      water_result: (id, r) => (r && r.began && r.players.some(p => p.id === id) ? prize(r, id) : fail('late')),
    };
    H.mockWaterServer = async (fn, args = {}, who = myId()) => {
      const mine = who === myId(); asked.push({ fn, who, ...args }); await new Promise(go => setTimeout(go, 120)); if (!who) return fail('signin'); if (mine && refuse && /open|join/.test(fn)) return fail(refuse, refuse === 'busy' ? 75 : 0);
      load(); for (const r of [...rounds]) if (now() > r.opened + (r.done ? 1728e5 : r.began ? Infinity : r.players.length < 2 ? 3e4 : 6e4)) drop(r); else settle(r);
      const a = JSON.parse(JSON.stringify(rpc[fn](who, rounds.find(r => r.id === args.p_round), args.p_report))); save(); if (mine && losing) { losing = false; throw new Error('lost'); } return a;
    };
    // Whoever reloads has left; a round with nobody but the rivals of this page in it would keep the garden busy.
    window.addEventListener('pagehide', () => { load(); for (const r of rounds.filter(o => !o.done && o.players.some(p => p.id === myId()))) { rpc.water_leave(myId(), r); if (!here(r).some(p => !/^bot-/.test(p.id)) && rounds.includes(r)) drop(r); } save(); });
  }

  // ---------- the tip of the day, played ----------
  // The rules of updates/0149_tips.sql. In this page only: after a reload everything is as the address says.
  function startTips(params, settings, myId) {
    const want = params.get('tips'), KEYS = H.tipsPlan ? H.tipsPlan.KEYS : [], FINE = /^[a-z]{2,20}$/, day = () => Math.floor((Date.now() + 9 * 36e5) / 864e5), asked = []; let losing = want === 'lost' ? Infinity : 0;
    const it = { tried: want === 'done' ? [...KEYS] : KEYS.includes(want) ? KEYS.filter(k => k !== want) : [], shown: [], muted: want === 'muted', on: want === 'shown' ? day() : null };
    if (want === 'shown' && KEYS.length) it.shown.push(KEYS[0]);
    const join = (have, more) => [...have, ...[...new Set(more || [])].filter(k => typeof k === 'string' && FINE.test(k) && !have.includes(k))].slice(0, 100);
    const due = () => !it.muted && (it.on == null || day() - it.on >= Math.min(14, Math.max(1, Math.round(Number(settings.tipsEvery) || 1))));
    const rpc = {
      tips_mine: () => ({ ok: true, reason: null, due: due(), muted: it.muted, tried: [...it.tried], shown: [...it.shown] }),
      tips_note({ p_shown: key = null, p_tried: tried = null, p_muted: muted = null }) {
        if (muted != null) it.muted = !!muted; it.tried = join(it.tried, tried && tried.slice(0, 60)); let card = null;
        if (key != null) { card = FINE.test(key) && !it.shown.includes(key) && due(); if (card) { it.shown = join(it.shown, [key]); it.on = day(); } }
        return { ok: true, reason: null, card, due: due(), muted: it.muted };
      },
    };
    H.tipsServer = async (fn, args = {}) => {
      asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); const a = !myId() ? { ok: false, reason: 'signin' } : settings.tipsEnabled !== true ? { ok: false, reason: 'off' } : rpc[fn](args);
      if (losing > 0) { losing--; throw new Error('the answer was lost'); } return a;
    };
    H.mockTips = { asked, state: it, lose(n) { losing = n; }, day(n) { it.on = day() - n; }, other(key) { return rpc.tips_note({ p_shown: key }).card; } };
  }

  // ---------- the tiny blots, played ----------
  // The rules of updates/0145_tiny_blots.sql.
  function startBlots(params, settings, myId) {
    const P = H.blotPlan, WORTH = { slow: 1, bouncy: 2, gold: 3 }, want = WORTH[params.get('blots')] ? params.get('blots') : null, caught = [], asked = []; settings.blotsEnabled = !params.has('noblots') && settings.gardenEnabled === true;
    let losing = params.has('blotlost') ? Number(params.get('blotlost')) || 1 : 0, before = params.has('blotfull') ? Math.max(0, P.rules({ ...settings, gardenFruitEnabled: true }).daily - (Number(params.get('blotfull')) || 0)) : 0;
    const given = () => before + caught.filter(c => c.at > Date.now() - 864e5).reduce((n, c) => n + c.fruits, 0), fail = (reason, more) => ({ ok: false, reason, ...more });
    function blot_catch({ p_zone: zone, p_lane: lane, p_turn: turn }) {
      if (!myId()) return fail('signin'); let c = caught.find(o => o.zone === zone && o.lane === lane && o.turn === turn);
      if (!c) {
        const r = P.rules(settings), now = Date.now(), t = P.turnAt(lane, now), last = Math.max(0, ...caught.map(o => o.at)) + P.GAP * 1000; if (!P.on(settings) || !r.daily) return fail('off');
        if (!(zone >= 1) || (zone > 100 && settings.villageEnabled !== true) || (!want && (!(lane >= 0 && lane < r.most) || (turn !== t && turn !== t - 1)))) return fail('gone');
        if (last > now) return fail('soon', { wait: Math.ceil((last - now) / 100) / 10 }); const kind = want || P.kindOf(zone, lane, turn, r.gold);
        c = { zone, lane, turn, kind, fruits: Math.min(WORTH[kind], Math.max(0, r.daily - given())), at: now }; caught.push(c); if (c.fruits && H.mockFruit) H.mockFruit({ add: c.fruits });
      }
      return { ok: true, reason: c.fruits ? null : 'daily', fruits: c.fruits, have: H.mockFruit ? H.mockFruit({}) : 0 };
    }
    H.mockBlotServer = async (fn, args = {}) => { asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); const a = blot_catch(args); if (losing > 0) { losing--; throw new Error('the answer was lost'); } return a; };
    H.mockBlots = { asked, caught, daily(n) { before = 0; before = P.rules(settings).daily - n - given(); } };
  }

  // ---------- the blot that eats colours, played ----------
  // The rules of updates/0140_monster.sql, for whoever asks: H.mockMonsterServer('monster_tell', { p_event, p_hits }, 'bot-0') is one of the others.
  function startMonster(params, settings, myId) {
    const P = H.monsterPlan, W = H.waterPlan, KEY = 'weavo.mock.monster', ALL = 2 ** P.STAINS.length - 1, DAY = 864e5; settings.monsterEnabled = !params.has('nomonster'); if (!P.on(settings)) { settings.monsterEnabled = false; return; }
    const want = params.get('monster'), rules = P.rules(settings), fixed = params.get('need') == null ? null : Math.max(1, Number(params.get('need')) || 1), helpers = Math.min(30, Math.max(0, Number(params.get('fighters')) || 0)), asked = [];
    let st = { events: [], due: null, muted: [] }, raw = null, begun = false, losing = params.has('monsterlost') ? Number(params.get('monsterlost')) || Infinity : 0;
    const now = () => Date.now(), list = e => Object.values(e.who), load = () => { if (want === null) return; /* without &monster what is left of an earlier try counts for nothing */ try { const l = localStorage.getItem(KEY); if (l && l !== raw) { raw = l; st = JSON.parse(l); } } catch (e) { /* this tab alone then */ } }, save = () => { if (want === null) return; try { raw = JSON.stringify(st); localStorage.setItem(KEY, raw); } catch (e) { /* the same */ } };
    const end = e => e.came + e.total * 1000, state = e => (e.state !== 'here' ? e.state : now() >= end(e) ? 'lost' : 'here'), over = e => e.ended || end(e);
    const room = /^village-(\d+)$/.exec(params.get('room') || ''), village = room ? Number(room[1]) : 1, place = ['garden', 'door', 'hall'].includes(params.get('at')) ? 0 : village, into = rules.gather + 0.4 * (rules.total - rules.gather);      // 0: the garden · into: when it goes into the hall (INTO of the agreement)
    function bring(age = 0, more = {}) { const e = { id: crypto.randomUUID(), village: place, seed: 1 + Math.floor(Math.random() * 2147483646), came: now() - age * 1000, total: rules.total, gather: rules.gather, state: 'here', ended: 0, need: fixed || P.need(1, rules.strength), hits: 0, who: {}, left: ALL, cleaned: 0, ...more }; if (!e.village) e.left = 0; st.events = [...st.events.slice(-5), e]; return e; }
    const mineIn = (e, hits) => { if (myId()) e.who[myId()] = { hits, paid: now() }; e.hits += hits; };
    // What the address asks for, from the moment the page asks for the first time.
    function begin() {
      begun = true; if (want === 'join') { load(); return; } if (want === null) return; st = { events: [], due: null, muted: [] };
      if (want === 'soon') st.due = now() + 10e3;
      else if (want === 'grey') { const n = params.get('stains') == null ? P.STAINS.length : Math.max(0, Math.min(P.STAINS.length, Number(params.get('stains')) || 0)); bring(3600 + rules.total, { village, state: 'lost', ended: now() - 3600e3, hits: 90, left: 2 ** n - 1, cleaned: n ? 0 : now() }); }
      else if (want === 'won') { const e = bring(rules.total * 0.7, { state: 'won', ended: now() - 4000 }); for (let i = 0; i < helpers; i++) e.who[`bot-${i}`] = { hits: 40, paid: 0 }; e.hits = 40 * helpers; mineIn(e, 60); e.need = e.hits; }
      else { const e = bring(want === 'coming' ? 10 : /^\d+$/.test(want) ? Number(want) : params.get('at') === 'door' ? into - 10 : params.get('at') === 'hall' ? into + (Number(P.IN) || 2) + 0.3 : rules.gather + 1.2); for (let i = 0; i < helpers; i++) e.who[`bot-${i}`] = { hits: P.LEAST, paid: now() }; e.hits = P.LEAST * helpers; if (!fixed) e.need = P.need(Math.max(1, helpers), rules.strength); }
      save();
    }
    const fighters = e => list(e).filter(p => p.hits >= P.LEAST).length, json = (e, id) => ({ id: e.id, village: e.village, seed: e.seed, age: Math.round(((state(e) === 'here' ? now() : over(e)) - e.came) / 10) / 100, need: e.need, hits: Math.min(e.hits, e.need), fighters: fighters(e), state: state(e), total: e.total, gather: e.gather, mine: (e.who[id] || {}).hits || 0 });
    const here = () => st.events.find(e => state(e) === 'here') || null, last = () => [...st.events].sort((a, b) => over(b) - over(a)).find(e => state(e) !== 'here') || null;
    // The village that is grey (v: that one), till the hours are up, all is washed off or the next one is driven off.
    function grey(v = null) {
      const gone = Math.max(0, ...st.events.filter(e => state(e) === 'won').map(over)), ms = rules.greyHours * 36e5, e = st.events.filter(o => state(o) === 'lost' && o.village > 0 && (v == null || o.village === v)).sort((a, b) => over(b) - over(a))[0];
      return e && !e.cleaned && e.left && over(e) >= gone && now() < over(e) + ms ? e : null;
    }
    const greyJson = e => (e ? { id: e.id, village: e.village, left: Math.ceil((over(e) + rules.greyHours * 36e5 - now()) / 1000), stains: P.STAINS.map((_, i) => Math.floor(e.left / 2 ** i) % 2 === 1) } : null);
    H.mockBlotHere = () => { if (!begun) begin(); load(); const e = here(); return e && !e.village ? Math.max(1, Math.ceil((end(e) - now()) / 1000)) : 0; };      // seconds it stays in the garden at most, for water_open
    H.mockGrey = zone => { if (!begun) begin(); return !!(settings.monsterEnabled && zone > 100 && grey(zone - 100)); };
    const fail = reason => ({ ok: false, reason });
    const rpc = {
      monster_look(id, { p_village: v }) {
        let e = here(); if (!e && id && st.due && now() >= st.due) { st.due = null; e = bring(); } const l = e ? null : last(), ended = l && now() - over(l) < 3e5 ? l : null, g = grey(v), won = st.events.filter(o => state(o) === 'won' && (v == null || o.village === v)).sort((a, b) => over(b) - over(a))[0], bow = won ? P.BOW - (now() - over(won)) / 1000 : 0;
        const next = e ? Math.min((end(e) - now()) / 1000, now() < e.came + e.gather * 1000 ? 30 : 15) : st.due ? (st.due > now() ? Math.max(0.5, Math.min(60, (st.due - now()) / 1000)) : 20) : 60;
        return { ok: true, reason: null, event: e ? json(e, id) : ended ? json(ended, id) : null, grey: greyJson(g), bow: bow > 0 ? { village: won.village, left: Math.ceil(bow) } : null, next, quiet: params.has('quiet'), muted: st.muted.includes(id), owed: id && settings.gardenFruitEnabled ? (st.events.filter(o => state(o) === 'won' && now() < over(o) + 3 * DAY && o.who[id] && o.who[id].hits >= P.LEAST && o.who[id].fruits == null).sort((a, b) => over(b) - over(a))[0] || {}).id || null : null };
      },
      monster_tell(id, { p_event: i, p_hits: n }) {
        if (!id) return fail('signin'); const e = st.events.find(o => o.id === i), from = e && e.came + e.gather * 1000; if (!e || now() > over(e) + 10e3 && state(e) !== 'here') return e ? { ok: true, reason: null, event: json(e, id) } : fail('late'); if (now() < from) return { ok: true, reason: null, event: json(e, id) };
        const gap = W.GAP * 1000, p = e.who[id] || { hits: 0, paid: from - 2 * gap }, t = Math.min(now(), state(e) === 'here' ? Infinity : over(e)), tank = rules.tank + 6 + rules.shots * Math.ceil((t - e.came) / 1000 / rules.soak);
        const more = Math.max(0, Math.min(Number.isInteger(n) ? n : 0, tank) - p.hits), can = Math.min(more, Math.floor((t - p.paid) / gap)); if (can > 0) { p.hits += can; p.paid = Math.max(p.paid + can * gap, t - 2 * gap); e.who[id] = p; if (state(e) === 'here') { e.hits += can; if (!fixed) e.need = P.need(fighters(e), rules.strength); if (e.hits >= e.need) { e.state = 'won'; e.ended = now(); } } }
        return { ok: true, reason: null, event: json(e, id) };
      },
      monster_result(id, { p_event: i }) {
        if (!id) return fail('signin'); const e = st.events.find(o => o.id === i); if (!e || now() > over(e) + 3 * DAY) return fail('late'); const p = e.who[id], won = state(e) === 'won', few = won && !(p && p.hits >= P.LEAST), off = won && !few && !settings.gardenFruitEnabled;
        if (won && !few && !off && p.fruits == null) { p.fruits = rules.fruits; if (id === myId() && H.mockFruit) H.mockFruit({ add: rules.fruits }); } return { ok: true, state: state(e), fighters: fighters(e), fruits: (p && p.fruits) || 0, have: H.mockFruit && id === myId() ? H.mockFruit({}) : 0, reason: few ? 'few' : off ? 'off' : null };
      },
      monster_wash(id, { p_event: i, p_stain: k }) {
        if (!id) return fail('signin'); const e = st.events.find(o => o.id === i); if (!e || grey(e.village) !== e) return fail('late'); const bit = 2 ** k;
        if (Math.floor(e.left / bit) % 2) { const at = (st.washed || {})[id] || 0; if (now() - at < 900) return fail('soon'); st.washed = { ...st.washed, [id]: now() }; e.left -= bit; if (!e.left) e.cleaned = now(); } return { ok: true, reason: null, grey: greyJson(grey(e.village)) };
      },
      monster_mute(id, { p_on: on }) { if (!id) return fail('signin'); st.muted = st.muted.filter(o => o !== id).concat(on ? id : []); return { ok: true, reason: null, muted: on === true }; },
    };
    H.mockMonsterServer = async (fn, args = {}, who = myId()) => {
      asked.push({ fn, who, ...args }); await new Promise(go => setTimeout(go, 120)); if (!begun) begin(); load(); const a = JSON.parse(JSON.stringify(rpc[fn](who, args))); save();
      if (who === myId() && fn !== 'monster_look' && losing > 0) { losing--; throw new Error('the answer was lost'); } return a;
    };
    const change = f => (...a) => { if (!begun) begin(); load(); const r = f(...a); save(); return r; };
    H.mockMonster = {
      asked, get state() { return st; }, none: change(() => { st.events = []; st.due = null; }), next: change((s = 10) => { st.due = now() + s * 1000; }), call: change(where => { if (here()) return false; const e = bring(0, { ...(where === 'garden' ? { village: 0 } : where === 'village' && { village }), gather: 180, total: Math.max(240, rules.total - rules.gather + 180) }); return e.id; }), hit: change((n = 10, id = 'bot-9') => { const e = here(); if (!e) return; const p = e.who[id] || (e.who[id] = { hits: 0, paid: now() }); p.hits += n; e.hits += n; if (!fixed) e.need = P.need(fighters(e), rules.strength); if (e.hits >= e.need) { e.state = 'won'; e.ended = now(); } }),
      win: change(() => { const e = here(); if (e) { e.hits = e.need; e.state = 'won'; e.ended = now(); } }), lose: change(() => { const e = here(); if (e) { e.came = now() - e.total * 1000; } }), gray: change(() => { st.events = []; bring(3600 + rules.total, { village, state: 'lost', ended: now() - 3600e3 }); }),
    };
    // The others who help: real messages over the pretended Realtime, real words to the database above, and their dolls go near it.
    const crew = []; let way = null, wayOf = '';
    if (helpers) setInterval(() => {
      const e = begun ? here() : null, h = window.__hall, age = e && (now() - e.came) / 1000; if (!e || age < e.gather + P.LEAP || !H.mockServer || !H.monsterNet) { for (const c of crew.splice(0)) c.line.leave(); return; }
      if (wayOf !== e.id) { wayOf = e.id; way = P.way(e, { ...rules, total: e.total, gather: e.gather }); }
      // (In the garden they stay out of doors: once it has gone into the hall they are only heard to hit.)
      const it = e.village || age < e.gather + 0.4 * (e.total - e.gather) ? P.at(way, age) : null, where = e.village ? H.gardenPlan.roomId(100 + e.village) : 'garden'; if (!it && e.village) return;
      for (let i = crew.length; i < helpers; i++) { const id = `bot-${i}`; crew.push({ id, hits: (e.who[id] || {}).hits || 0, at: now() + 400 * i, told: now(), go: 0, line: H.monsterNet.create({ me: () => id, server: H.mockServer() }) }); }
      for (const c of crew) {
        c.line.join(e.id); const w = H.mockWalker && H.mockWalker(c.id), p = h && h.actors.peers.get(c.id), near = it && p && h.room && h.room.id === where;
        if (near && w && now() > c.go && Math.hypot(p.x - it.x, p.z - it.z) > 5.5) { c.go = now() + 2500; const a = Math.atan2(p.x - it.x, p.z - it.z), q = h.world.settle(it.x + Math.sin(a) * 3.6, it.z + Math.cos(a) * 3.6); w.end = { x: q.x, z: q.z, yaw: H.util.heading(q.x, q.z, it.x, it.z) }; w.path = h.world.route(p.x, p.z, q.x, q.z); w.wait = 12; }
        if (now() >= c.at) { c.at = now() + 1000 + Math.random() * 900; c.hits++; if (it) { const o = near ? p : { x: it.x + 4, z: it.z + 3 }; c.line.say([[o.x, o.z, it.x, it.y + 0.9, it.z, 0, ['#e98fb0', '#f2c14e', '#6fa3dc', '#7fb77e', '#8e6bbf'][Math.floor(Math.random() * 5)]]]); } }
        if (now() - c.told > P.TELL * 1000) { c.told = now(); H.mockMonsterServer('monster_tell', { p_event: e.id, p_hits: c.hits }, c.id).catch(() => {}); }
      }
    }, 200);
  }

  // ---------- what the people of the village remember, played ----------
  function startFolk(params, settings, myId, fresh) {
    const P = H.folkPlan, today = Math.floor((Date.now() + 9 * 36e5) / 864e5), of = {}, asked = H.mockFolkAsked = [], warm = P.WARM.find(([k]) => k === params.get('warm')) || (params.has('favour') && !params.has('warm') && P.WARM[1]), l = params.get('facts'), has = k => (l == null ? !fresh && ['plant', 'flower', 'home'].includes(k) : l.split('-').includes(k));
    if (warm && warm[1]) for (const { key } of P.FOLK) of[key] = { on: today - 2, count: warm[1], heard: [], told: [] };
    H.mockFolkShelf = { since: today - (warm && warm[1] ? 30 : 0), of: JSON.parse(JSON.stringify(of)) };
    let mail = ['letter', 'present', 'flower'].includes(params.get('mail')) ? params.get('mail') : null; settings.folkMore = !!H.picnicPlan && !params.has('nomorefolk');
    let works = []; const loadRooms = H.data.loadRooms; H.data.loadRooms = async (...a) => { const p = await loadRooms(...a); works = p.all.flatMap(o => o.works); return p; };
    function facts() {
      const c = H.mockCats ? H.mockCat({}) : null, lives = !!c && !!c.name, w = works[3] || works[0], tricks = lives ? H.catPlan.TRICKS.filter(t => t.care <= c.care) : [];
      const cat = lives ? { kind: c.kind, name: c.name, nature: c.likes && (c.found.includes('nature') || has('cat')) ? c.likes.nature : null, trick: tricks.length ? tricks[tricks.length - 1].key : null } : has('cat') ? { kind: 'cheese', name: 'nabi', nature: 'shy', trick: 'spin' } : null;
      return {
        cat: l == null || has('cat') ? cat : null, plant: has('plant') || has('young') ? { kind: has('young') ? null : 'sunflower', stage: has('young') ? 1 : 3, max: 3, grown: !has('young'), days: 1 } : null, plants: has('many') ? 3 : has('plant') ? 1 : 0,
        flower: has('flower') && w ? { work: w.id, title: w.title } : null, home: has('home') ? (settings.villageEnabled ? 'village' : 'atelier') : null, walked: has('walked'), pots: has('pots'), mail: settings.folkMore ? mail : null, fresh: has('fresh') || (l == null && fresh),
      };
    }
    const seen = b => ({ warm: P.warm(b.count), days: today - b.on, heard: [...b.heard], told: Object.fromEntries(b.told) });
    H.folkServer = async (fn, args) => {
      asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); if (!myId()) throw new Error('sign-in required'); if (params.has('folklost')) throw new Error('lost');
      if (fn === 'folk_mind') return JSON.parse(JSON.stringify({ ok: true, reason: null, of: Object.fromEntries(Object.entries(of).map(([k, b]) => [k, seen(b)])), facts: facts(), ...(H.mockTales ? H.mockTales() : null) }));
      if (fn === 'folk_mail_told') { mail = null; return { ok: true, reason: null }; }
      const { p_folk: who, p_line: line, p_answer: answer } = args, b = of[who] || (of[who] = { on: 0, count: 0, heard: [], told: [] }); if (b.on < today) b.count++; b.on = today;
      b.heard = [...b.heard.filter(k => k !== line), line].slice(-40); if (answer) b.told = [...b.told.filter(t => t[0] !== line), [line, answer]].slice(-30); return { ok: true, reason: null, warm: P.warm(b.count) };
    };
  }

  // ---------- the neighbours' cats, tales and favours, played ----------
  function startNear(params, settings, myId, items, give) {
    const T = H.talePlan, P = H.catPlan, num = (key, or) => { const n = params.has(key) ? Number(params.get(key)) : or; return Number.isFinite(n) ? n : or; }, today = () => Math.floor((Date.now() + 9 * 36e5) / 864e5);
    settings.catNeighbours = !!H.mockCats && !params.has('noneighbours'); settings.folkTales = !!settings.catDay && !!settings.folkEnabled && !params.has('notales'); settings.folkFavours = !!settings.folkEnabled && !params.has('nofavours'); settings.folkGiftsPerDay = 1; settings.folkFavoursPerDay = num('asks', 5);
    const asked = H.mockNear = [], KIND = ['calico', 'russian', 'mackerel', 'persian', 'black'], NAME = ['bori', 'gureum', 'hodu', 'momo', 'choco'], WEARS = [{ neck: 'ribbon' }, {}, { neck: 'scarf', head: 'beret' }, { neck: 'bell' }, {}];
    const cats = (P ? KIND : []).map((kind, i) => ({ id: String(i + 1).repeat(32), kind, name: NAME[i], wear: WEARS[i], days: { new: 0, knows: 1, friend: 4 }[params.get('knows')] ?? [4, 1, 0, 0, 0][i], on: 0, gone: false })).slice(0, Math.max(0, Math.min(5, num('near', 4))));
    H.mockGone = n => { if (cats[n]) cats[n].gone = true; }; const near = c => ({ id: c.id, kind: c.kind, name: c.name, wear: c.wear, knows: myId() ? T.knows(c.days) : 'new' });
    const wants = params.get('tale'), [key0, who0] = (wants || '').split('.'), all = (H.folkTales && H.folkTales.TALES) || [], first = params.has('tale') && (all.find(t => t.key === key0) || (who0 ? { key: key0, folk: who0 } : all[0])), tales = [];
    let works = []; const loadRooms = H.data.loadRooms; H.data.loadRooms = async (...a) => { const p = await loadRooms(...a); works = p.all.flatMap(o => o.works); if (first && !tales.length) tales.push({ key: first.key, folk: first.folk, work: first.work && works[2] ? Number(works[2].id) || null : null, at: Date.now(), heard: params.has('heard') }); return p; };
    const fav = params.get('favour'), o = T.FAVOURS.find(f => f.key === fav), row = H.mockFavour = { favour: o ? { folk: o.who || 'saesun', key: o.key, what: o.key === 'look' ? 'blue' : null, done: params.has('done') } : null, taken: 0, asked: o ? today() : 0, times: o ? 1 : 0, gave: null, gifts: 0 };
    H.mockFavourShelf = { asked: row.asked, times: row.times, favour: row.favour && { ...row.favour, on: today() } }; H.mockTales = () => ({ tales, favour: row.favour, asks: row.times, asked: row.times >= settings.folkFavoursPerDay });
    const met = id => cats.find(c => c.id === id && !c.gone), touch = c => { if (c.on < today()) { c.days++; c.on = today(); } return T.knows(c.days); }, no = (reason, more) => ({ ok: false, reason, ...more });
    const rpc = {
      picnic_shared: ({ p_cat: id }) => { const c = met(id), p = H.mockLunch && H.mockLunch(); if (!p) return no('none', { knows: null }); if (!c) return no('gone', { knows: null }); if (!p.cats.includes(id)) { if (p.cats.length >= 3) return no('many', { knows: null }); p.cats.push(id); } return { ok: true, reason: null, knows: touch(c) }; },
      cat_near: () => ({ ok: true, reason: null, cats: cats.filter(c => !c.gone).map(near), buddy: myId() && params.has('buddy') && cats[0] && !cats[0].gone ? near(cats[0]) : null }),
      cat_near_stroke: ({ p_cat: id }) => { const c = met(id); return c ? { ok: true, reason: null, knows: touch(c) } : no('gone'); },
      cat_near_treat: ({ p_cat: id, p_key: key }) => { const c = met(id), left = items.get(key) || 0; if (!c) return no('gone', { left }); if (!left || window.hallItem(key).slot !== 'cat') return no('none', { left: 0 }); items.set(key, left - 1); return { ok: true, reason: null, left: left - 1, knows: touch(c) }; },
      tale_begin: ({ p_key: key, p_folk: folk, p_work: work }) => { if (tales[0] && Date.now() - tales[0].at < T.AWAY * 36e5) return no('soon', { tales }); if (work && !works.some(w => String(w.id) === String(work))) return no('work', { tales }); tales.unshift({ key, folk, work, at: Date.now(), heard: false }); tales.length = Math.min(tales.length, 12); return { ok: true, reason: null, tales }; },
      tale_heard: ({ p_key: key }) => { if (!tales[0] || tales[0].key !== key) return no('none'); tales[0].heard = true; return { ok: true, reason: null }; },
      favour_take: ({ p_folk: folk, p_key: key, p_what: what }) => { if (row.favour) return no('has', { favour: row.favour }); if (row.times >= settings.folkFavoursPerDay) return no('asked', { favour: null }); row.times++; Object.assign(row, { favour: { folk, key, what, done: false }, taken: Date.now(), asked: today(), gave: null }); return { ok: true, reason: null, favour: row.favour }; },
      favour_done: () => { if (!row.favour) return no('none'); if (Date.now() - row.taken < T.MIN * 1000) return no('soon'); row.favour.done = true; return { ok: true, reason: null }; },
      favour_thanks: ({ p_folk: folk }) => {
        if (!row.favour) return row.gave && row.gave.folk === folk ? row.gave.answer : no('none'); if (row.favour.folk !== folk || !row.favour.done) return no('none'); row.favour = null; const answer = { ok: true, reason: null, gift: null, have: null, left: null };
        if (row.gifts++ < settings.folkGiftsPerDay) { const m = H.mockBrings && (params.get('thanks') === 'mats' || Math.random() < 0.25) ? H.mockBrings(2) : null; if (m && Object.keys(m.mats).length) Object.assign(answer, { gift: { mats: m.mats }, workshop: m.workshop }); else if (settings.gardenFruitEnabled && Math.random() < 0.5) Object.assign(answer, { gift: { fruits: T.GIFT.fruits }, have: ((H.fruits && H.fruits.have) || 0) + T.GIFT.fruits }); else { const l = window.HALL_ITEMS.filter(i => i.slot === 'cat' && !i.season && !i.made), key = l[Math.floor(Math.random() * l.length)].key; give(key); Object.assign(answer, { gift: { treat: key }, left: items.get(key) }); } }
        row.gave = { folk, answer }; return answer;
      },
      favour_drop: () => { row.asked = today(); row.times++; row.favour = null; return { ok: true, reason: null }; },
    };
    H.nearServer = async (fn, args) => { asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); if (params.has('nearlost')) throw new Error('lost'); if (fn !== 'cat_near' && !myId()) throw new Error('sign-in required'); return JSON.parse(JSON.stringify(rpc[fn](args))); };
  }

  // ---------- the workshop, played ----------
  function startShops(params, settings, myId, items) {
    settings.shopsEnabled = !!settings.gardenEnabled && !!settings.gardenFruitEnabled && !params.has('noshops'); settings.shopsOnly = !params.has('shopsfree'); if (!settings.shopsEnabled) return;
    // hall_item_catalog.tier: the browser does not know it otherwise.
    const FINE = new Set('baby_bonnet beanie_pom bear_ears bell_collar belt_brush belt_flower belt_star bracelet_bangle bracelet_pearl bracelet_shell camellia_pin cape_knit cape_leaf chef_hat clover earmuffs galcheon_scarf glasses_3d glasses_cat glasses_gold gloves_boxing gloves_lace gloves_oven goggles grad_cap haenyeo_scarf hairpin_cherry headphones jeongdong_hat lace_collar mask_haenyeo mittens_snow mustache party_hat sailor_hat santa_hat sprout_bloom tewak_neck watch_cat watch_flower wig_braids wig_buns wig_daenggi wig_perm wig_sangtu wig_silver wig_wave'.split(' '));
    const SPECIAL = new Set('belt_champion bracelet_star bunny_ears camera cape_butterfly cape_royal cape_star cat_ears cookie cotton_candy crown donut flower_crown flower_lei frog_hat gat gloves_paws hareubang_hat ice_cream jobawi monocle mushroom_hat pearls popcorn shades_heart shades_rainbow soda top_hat watch_gold wig_cloud wig_mohawk wizard_hat'.split(' '));
    const num = key => { const v = settings[key]; return typeof v === 'number' ? Math.floor(Math.min(1000, Math.max(0, v))) : SITE_SETTING_DEFAULTS[key]; }, wear = i => !['snack', 'cat'].includes(i.slot);
    function good(i) {
      if (!i || i.season || i.key === 'sprout') return null; const tier = SPECIAL.has(i.key) ? 3 : FINE.has(i.key) ? 2 : 1;
      const [asks, pays] = i.slot === 'snack' ? [num('shopSnackBuy'), num('shopSnackSell')] : i.slot === 'cat' ? [num('shopCatBuy'), num('shopCatSell')] : tier === 3 ? [0, num('shopSpecialSell')] : tier === 2 ? [num('shopFineBuy'), num('shopFineSell')] : [num('shopWearBuy'), num('shopWearSell')];
      return [(tier < 3 && asks) || null, (asks ? Math.min(pays, Math.floor(asks / 2)) : pays) || null, tier];
    }
    // Presents go first, whoever takes something away: so many of so many were given, when this was last looked at.
    const given = new Map(), tickets = new Map(); let sold = params.has('soldout') ? num('shopSellDaily') : 0, losing = params.has('shoplost') ? 2 : 0;
    function gifts(key) { const have = items.get(key) || 0, g = given.get(key); if (!g) return 0; if (have < g.all) g.n = Math.max(0, g.n - (g.all - have)); g.all = have; return g.n; }
    if (params.has('gifted')) { let turn = 0; for (const [key, n] of items) if (key !== 'sprout') { const half = n > 1 ? Math.ceil(n / 2) : turn++ % 2; if (half) given.set(key, { n: half, all: n }); } }
    H.mockHandedOn = key => { const all = items.get(key) || 0, was = given.get(key) || { n: 0, all: 0 }; given.set(key, { n: Math.min(all, Math.max(0, was.n - Math.max(0, was.all - all + 1)) + 1), all }); };
    const purse = () => (H.fruits && H.fruits.have != null ? H.fruits.have : H.mockFruit ? H.mockFruit({}) : 0), left = () => Math.max(0, num('shopSellDaily') - sold), pay = n => { const now = purse() + n; if (H.mockFruit) H.mockFruit({ add: now - H.mockFruit({}) }); return now; };
    const old = params.has('before137'), worth = n => (old || left() > 0 ? n : Math.min(n, 1));
    function trade({ p_key: key, p_ticket: ticket, p_least: least }, sells) {
      const i = window.hallItem(key), g = good(i), have = items.get(key) || 0, before = tickets.get(ticket); let fruits = purse(), got = 0, reason = null;
      if (before) { if (before.key === key && before.sells === sells) { got = before.got; fruits = before.fruits; } else reason = 'error'; }
      else if (!g || g[sells ? 1 : 0] == null) reason = 'none';
      else if (!sells) { if (wear(i) && have) reason = 'has'; else if (have >= 99) reason = 'full'; else if (fruits < g[0]) reason = 'fruits'; else { gifts(key); items.set(key, have + 1); fruits = pay(-g[0]); } }
      else if (!have) reason = 'none'; else if (gifts(key) >= have) reason = 'gift'; else if (old ? left() < g[1] : worth(g[1]) < (least || 0)) reason = 'today';
      else { const n = gifts(key); if (have > 1 || !wear(i)) items.set(key, have - 1); else items.delete(key); given.set(key, { n, all: have - 1 }); got = worth(g[1]); sold += got; fruits = pay(got); }
      if (!reason && !before) tickets.set(ticket, { key, sells, got, fruits }); return { ok: !reason, qty: items.get(key) || 0, gifted: gifts(key), fruits, got: sells ? got : 0, left: left(), reason };
    }
    const rpc = {
      shop_state: () => ({ ok: true, goods: Object.fromEntries(window.HALL_ITEMS.map(i => [i.key, good(i)]).filter(([, g]) => g)), gifted: myId() ? Object.fromEntries([...given.keys()].map(k => [k, [gifts(k), items.get(k) || 0]]).filter(([, g]) => g[0])) : {}, left: left(), daily: num('shopSellDaily'), ...(!old && { after: 1 }), reason: null }),
      shop_buy: a => trade(a, false), shop_sell: a => trade(a, true),
    };
    const asked = H.mockShop = [];
    H.shopServer = async (fn, args) => { asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); if (fn !== 'shop_state' && !myId()) throw new Error('sign-in required'); const r = JSON.parse(JSON.stringify(rpc[fn](args))); if (losing && fn !== 'shop_state') { losing--; throw new Error('lost'); } return r; };
    if (H.basket && params.get('basket')) { H.basket.clear(); for (const key of params.get('basket').split(',')) H.basket.add(key.trim()); }
    const kind = params.get('shop'); let waits = 0; if (!H.shopsPlan.KINDS.includes(kind)) return;
    const timer = setInterval(() => { const ready = window.__hall && window.__hall.world && window.__hall.world.room && H.shops && H.shops.go; if (ready || ++waits > 120) clearInterval(timer); if (ready) setTimeout(() => H.shops.go(kind), 1200); }, 250);
  }

  function startWorkshop(params, settings, myId, items) {
    const W = H.workshopPlan, MATS = W.MATS.map(m => m.key), today = () => Math.floor((Date.now() + 9 * 36e5) / 864e5), num = (key, or) => { const n = params.has(key) && params.get(key) !== '' ? Number(params.get(key)) : or; return Number.isInteger(n) && n >= 0 ? n : or; };
    settings.workshopEnabled = !!settings.gardenEnabled && !params.has('noworkshop'); settings.workshopSpills = Math.min(10, num('spill', W.SPILLS)); settings.workshopDaily = W.DAILY; if (!settings.workshopEnabled) return; settings.picnicEnabled = !!H.picnicPlan && !params.has('nopicnic');
    const row = { mats: Object.fromEntries(MATS.map(k => [k, Math.min(W.MOST, num('mats', 0))])), wand: params.has('wand'), once: params.has('wand') ? ['wand'] : [], day: today(), found: 0, picked: [], seq: 1, made: {}, lunch: Math.min(5, num('lunch', 0)) }, tickets = new Map(), asked = H.mockWorkshop = []; let losing = params.has('worklost');
    const lies = n => MATS[(n * 2 + today()) % MATS.length], cake = W.thing('cake').item, stock = () => [...items].filter(([k, n]) => n > 0 && k !== cake && (window.hallItem(k) || {}).slot === 'cat').sort((a, b) => b[1] - a[1]), sum = l => l.reduce((n, [, q]) => n + q, 0);
    const turn = () => { if (row.day !== today()) Object.assign(row, { day: today(), found: 0, picked: [] }); }, left = () => Math.max(0, settings.workshopDaily - row.found);
    function whole() { turn(); const spill = []; for (let n = 1; n <= settings.workshopSpills && left(); n++) if (!row.picked.includes(n) && row.mats[lies(n)] < W.MOST) spill.push({ n, mat: lies(n) }); return { seq: row.seq, mats: row.mats, wand: row.wand, lunch: row.lunch, made: row.once, spill, treats: sum(stock()) }; }
    function put(n, only) { turn(); const got = {}; for (; n > 0 && left(); n--) { const l = MATS.filter(k => row.mats[k] < W.MOST && (!only || k === only)); if (!l.length) break; const k = l[Math.floor(Math.random() * l.length)]; row.mats[k]++; row.found++; row.seq++; got[k] = (got[k] || 0) + 1; } return got; }
    // So many, as part of somebody else's answer. Hall.mockMats({ yarn: 3 }) sets some, and whoever shows them hears of it.
    H.mockBrings = n => ({ mats: put(n), workshop: whole() }); H.mockMats = o => { Object.assign(row.mats, o); row.seq++; H.workshopData.got('mock', { workshop: whole() }); return row.mats; };
    const rpc = {
      workshop_mine: () => ({ ok: true, reason: null, workshop: whole() }),
      workshop_pick: ({ p_n: n }) => { const s = whole().spill.find(o => o.n === n), had = row.picked.includes(n); if (!s) return { ok: had, mat: had ? lies(n) : null, reason: had ? null : 'none', workshop: whole() }; row.picked.push(n); put(1, s.mat); return { ok: true, mat: s.mat, reason: null, workshop: whole() }; },
      workshop_make: ({ p_ticket: ticket, p_key: key }) => {
        if (tickets.has(ticket)) return { ...tickets.get(ticket), workshop: whole() }; const t = W.thing(key), no = reason => ({ ok: false, reason, left: null, workshop: whole() }), have = (H.fruits && H.fruits.have) || 0, out = { treats: {}, things: {}, fruits: null };
        if (!t) return no('error'); if (key === 'lunch' && !settings.picnicEnabled) return no('off'); if (key === 'wand' && row.wand) return no('has'); if (key === 'lunch' && row.lunch >= 5) return no('full'); if (!Object.entries(t.takes).every(([k, n]) => (k === 'treat' ? sum(stock()) : k === 'fruit' ? have : row.mats[k]) >= n)) return no('short');
        if (t.item && t.item !== cake) { if (H.mockThing ? !H.mockThing(t.item) : row.made[t.item] >= 6) return no('full'); out.things[t.item] = row.made[t.item] = (row.made[t.item] || 0) + 1; }
        for (const [k, n] of Object.entries(t.takes)) if (k === 'treat') for (let i = 0; i < n; i++) { const [[one, q]] = stock(); items.set(one, q - 1); out.treats[one] = q - 1; } else if (k === 'fruit') out.fruits = H.mockFruit ? H.mockFruit({ add: -n }) : have - n; else row.mats[k] -= n;
        if (!row.once.includes(key)) row.once.push(key); if (key === 'wand') row.wand = true; if (key === 'lunch') row.lunch++; if (key === 'cake') { items.set(cake, (items.get(cake) || 0) + 1); out.treats[cake] = items.get(cake); } row.seq++; const answer = { ok: true, reason: null, left: out }; tickets.set(ticket, answer); return { ...answer, workshop: whole() };
      },
    };
    // A picnic: { ticket, back, at, cats }, as in updates/0129_picnic.sql.
    let mat = null; H.mockLunch = () => (mat && !mat.back && mat.at > Date.now() - 9e5 ? mat : null);
    rpc.picnic_open = ({ p_ticket: ticket }) => {
      const no = reason => ({ ok: false, reason, workshop: whole() }), yes = more => ({ ok: true, reason: null, workshop: whole(), cat: null, learnt: null, ...more }); if (!settings.picnicEnabled) return no('off');
      if (mat && mat.ticket === ticket) return mat.back ? no('error') : yes(mat.said); if (row.lunch < 1) return no('none'); row.lunch--; row.seq++; mat = { ticket, back: false, at: Date.now(), cats: [], said: H.mockCloser ? H.mockCloser() : {} }; return yes(mat.said);
    };
    rpc.picnic_back = ({ p_ticket: ticket }) => { if (mat && mat.ticket === ticket) { if (!mat.back) { mat.back = true; row.lunch++; row.seq++; } } else mat = { ticket, back: true, at: 0, cats: [] }; return { ok: true, reason: null, workshop: whole() }; };
    H.workshopServer = async (fn, args) => { asked.push({ fn, ...args }); await new Promise(go => setTimeout(go, 120)); if (!myId()) throw new Error('sign-in required'); const r = JSON.parse(JSON.stringify(rpc[fn](args))); if (losing && fn !== 'workshop_mine') { losing = false; throw new Error('lost'); } return r; };
  }

  // ---------- the cats' database, played ----------
  function startCats(params, settings, myId, items, give) {
    const P = H.catPlan, how = params.get('cat') || (params.has('fullcat') ? 'mine' : null), today = () => Math.floor((Date.now() + 9 * 36e5) / 864e5), num = (key, or, least, most) => { const n = Math.round(Number(settings[key])); return Math.min(most, Math.max(least, settings[key] != null && Number.isFinite(n) ? n : or)); };
    const need = () => num('catTreats', P.NEED.treats, 1, 50), blank = () => ({ treats: 0, pets: 0, plays: 0, walks: 0, gifts: 0 });
    const fresh = kind => ({ kind, name: null, treats: 0, pets: 0, trusted: false, care: 0, out: 0, walks: 0, own: [], wear: {}, day: today(), did: blank() });
    let c = null, had = how !== 'new' && !params.has('first'), told = had, first = null, lose = params.get('first') === 'lost';
    settings.catFirstTreats = 3; if (how === 'new') for (const i of window.HALL_ITEMS) if (i.slot === 'cat') items.delete(i.key);
    // The present of 0102: given with the answer that finds a cat, said until told.
    function present1(say) {
      if (c && !had) { had = true; first = window.HALL_ITEMS.filter(i => i.slot === 'cat' && !i.season).map(i => [Math.random(), i.key]).sort((a, b) => a[0] - b[0]).slice(0, num('catFirstTreats', 0, 0, 10)).map(p => p[1]); for (const k of first) items.set(k, (items.get(k) || 0) + 1); }
      else if (say && first) told = true; return { first: first && !told ? { n: first.length, items: first.map(key => ({ key, qty: 1, left: items.get(key) || 0 })) } : null, may: had ? 0 : num('catFirstTreats', 0, 0, 10) };
    }
    if (how === 'wild') c = { ...fresh('cheese'), treats: need() - 1, pets: P.NEED.pets };
    if (/^(small|mine|all)$/.test(how)) c = { ...fresh(how === 'small' ? 'white' : 'cheese'), treats: need(), pets: P.NEED.pets, trusted: true };
    if (how === 'mine') Object.assign(c, { name: 'nabi', care: 40, walks: 4, own: ['bell', 'tag', 'ribbon'], wear: { neck: 'bell' } });
    if (how === 'all') Object.assign(c, { name: 'nabi', care: 999, walks: 200, own: P.WEAR.map(w => w.key), wear: { neck: 'ribbon', head: 'beret', back: 'beewings' } });
    if (params.has('nonose')) settings.catNose = false; if (params.has('nopals')) settings.catFriends = false;
    settings.catHungrySteps = params.has('nohungry') ? 0 : Number(params.get('hungry')) || 300; if (c && params.has('fullcat')) { c.did.treats = num('catTreatsPerDay', P.DAY.treats, 1, 50); if (c.name) c.out = Date.now(); }
    // What 0107 puts on a polaroid: of my cat as it is now, and of what was asked only how it sits, inside the room.
    H.mockCatPhoto = (k, { w, d }) => {
      if (!settings.catPhotos || !c || !c.name || !k || typeof k !== 'object' || !['sit', 'stand', 'held'].includes(k.pose)) return null; const it = { kind: c.kind, wear: { ...c.wear }, pose: k.pose }; if (k.pose === 'held') return it;
      const n = v => typeof v === 'number' && Number.isFinite(v), r = v => Math.round(v * 1000) / 1000; return n(k.x) && n(k.z) && n(k.yaw) && k.x >= 0 && k.x <= w && k.z >= 0 && k.z <= d && Math.abs(k.yaw) <= 7 ? { ...it, x: r(k.x), z: r(k.z), yaw: r(k.yaw) } : null;
    };
    H.mockCat = o => { if (c) Object.assign(c, o); return c; };
    H.mockMate = (from, key) => H.mockAct(from, { type: 'mate', do: key });
    H.mockTreat = (from, key = 'cat_fish') => { const r = window.__hall.room; H.mockAct(from, { type: key ? 'cat' : 'pet', cat: r.mine ? myId() : r.owner.id, key, at: Date.now() }); };
    const served = new Set(), callers = [['민서', 'Minseo'], ['가람', 'Garam'], ['하늘빛 작은 화실', 'The Little Sky Blue Studio']].slice(0, Math.max(0, Number(params.get('visited')) || 0));
    const any = l => l[Math.floor(Math.random() * l.length)], room = () => !!H.mockLevel && H.mockLevel() >= P.ROOM.level, have = () => (H.fruits && H.fruits.have) || 0;
    const begin = () => { if (!myId()) throw new Error('sign-in required'); if (c && c.day !== today()) { c.day = today(); c.did = blank(); } };
    const seen = o => ({ kind: o.kind, mine: !!o.name, name: o.name, tricks: P.TRICKS.filter(t => t.care <= o.care).map(t => t.key), out: !!o.out, wear: { ...o.wear } });
    const mine = () => (c ? { ...seen(c), treats: c.treats, pets: c.pets, trusts: c.trusted, room: room(), need: { treats: need(), pets: P.NEED.pets }, today: { treats: c.did.treats, pets: c.did.pets, plays: c.did.plays, walks: c.did.walks },
      most: { treats: num('catTreatsPerDay', P.DAY.treats, 1, 50), pets: P.DAY.pets, plays: P.DAY.plays, walks: P.DAY.walks }, hungry: num('catHungrySteps', 0, 0, 3000), walks: c.walks, own: [...c.own], ...ways(), ...(settings.catNeighbours && c.name ? { roams: c.roams !== false } : null) } : null);
    // Its ways, and what it has been doing (updates/0124_cat_ways.sql).
    const W = H.catWays, HOUR = 36e5, pick = l => l[Math.floor(Math.random() * l.length)], keys = l => l.map(k => k.key), keep = new Set((params.get('found') || '').split('-'));
    function draw() {
      if (!W || !c || !c.name || c.likes) return; const [nature, treat, place, toy, sky] = (params.get('ways') || '').split('.'), or = (what, key, l) => (what === 'treat' ? W.TREATS.includes(key) : W.of(what, key)) ? key : pick(l);
      c.likes = { nature: or('nature', nature, keys(W.NATURES)), treat: or('treat', treat, W.TREATS), place: or('place', place, keys(W.PLACES)), toy: or('toy', toy, keys(W.TOYS)), sky: or('sky', sky, keys(W.SKIES)) };
      Object.assign(c, { found: [], foundOn: 0, away: 0, days: [], news: 0 });
    }
    let works = []; const loadRooms = H.data.loadRooms; H.data.loadRooms = async (...a) => { const p = await loadRooms(...a); works = p.all.flatMap(o => o.works); return p; };
    draw(); if (c && c.likes) { c.found = W.FOUND.filter(k => keep.has('all') || keep.has(k)); c.away = Number(params.get('away')) || (params.has('day') ? 4 : 0); }
    const ways = () => (settings.catDay && c && c.likes ? { ways: { ...c.likes, found: [...c.found], open: c.foundOn < today() } } : null);
    function doing(asked) {
      const own = Object.values(c.likes), gone = c.days.slice(0, 3).map(d => d.key), most = asked ? Math.max(1, asked) : 0, span = Math.min(c.away, 20) * HOUR, out = [], first = params.get('day');
      for (let i = 0; i < most; i++) {
        const left = W.DAYS.filter(d => !gone.includes(d.key) && (d.key !== 'art' || works.length)), d = (!i && !c.days.length && left.find(k => k.key === first)) || left.map(k => [-Math.log(1 - Math.random()) / (k.share * (own.includes(k.likes) ? 3 : 1)), k]).sort((a, b) => a[0] - b[0])[0][1]; gone.push(d.key);
        out.push({ at: Math.floor(Date.now() - span * (i + 0.15 + 0.7 * Math.random()) / most), key: d.key, who: ['friend', 'napwith'].includes(d.key) ? pick(P.KINDS.filter(k => k.key !== c.kind)).key : null, work: d.key === 'art' ? pick(works).id : null });
      }
      return out;
    }
    const no = (reason, more) => ({ ok: false, cat: mine(), reason, ...more }), yes = more => ({ ok: true, cat: mine(), reason: null, ...more });
    const learn = n => { const was = c.care; if (!c.trusted) return null; c.care += n; const t = P.TRICKS.find(k => k.care > was && k.care <= c.care); return t ? t.key : null; };
    function given(what, n) {
      const learnt = learn(n); let trusts = false; c.did[what]++; if (what === 'treats') c.fed = Date.now();
      if (!c.trusted) { if (what === 'treats') c.treats = Math.min(need(), c.treats + 1); if (what === 'pets') c.pets = Math.min(P.NEED.pets, c.pets + 1); trusts = c.trusted = c.treats >= need() && c.pets >= P.NEED.pets; }
      return { trusts, learnt };
    }
    // Once a day a picnic brings us closer (updates/0129_picnic.sql).
    H.mockCloser = () => { begin(); if (!c || !c.name || !c.out || c.picnic === today()) return {}; c.picnic = today(); const learnt = learn(2); return { cat: mine(), learnt }; };
    const brings = n => (H.mockBrings && n ? H.mockBrings(n) : {});
    const home = () => (!c ? 'kind' : c.name ? '' : c.trusted ? 'room' : 'trust');
    function present() {
      const g = P.GIFTS.find(([n]) => n === c.walks);
      if (g) { const [, sort, key] = g; if (sort === 'wear' ? !c.own.includes(key) && c.own.push(key) : H.mockThing && H.mockThing(key)) return { gift: { [sort]: key } }; const n = sort === 'wear' ? P.wear(key).price || 2 : (window.atelierItem(key) || {}).price || 2; return { gift: { fruits: n }, fruits: have() + n }; }
      if (c.did.gifts >= num('catWalkGifts', P.DAY.gifts, 0, 20)) return { gift: null }; c.did.gifts++;
      return Math.random() < 0.5 ? { gift: { fruits: 2 }, fruits: have() + 2 } : { gift: { treat: give(any(window.HALL_ITEMS.filter(i => i.slot === 'cat' && !i.season)).key) } };
    }
    const rpc = {
      cat_me: ({ p_told: say }) => { begin(); return yes(present1(say)); },
      cat_claim: ({ p_kind: kind, p_instead: instead }) => { begin(); if (!P.kind(kind)) return no('kind'); if (c && c.kind === kind) return yes(present1()); if (c && c.name) return no('mine'); if (c && c.treats + c.pets > 0 && c.kind !== instead) return no('has'); c = fresh(kind); return yes(present1()); },
      cat_treat: ({ p_key: key }) => {
        begin(); const left = items.get(key) || 0, i = window.hallItem(key); if (!c) return no('kind', { left }); if (c.did.treats >= mine().most.treats) return no('full', { left }); if (!left || i.slot !== 'cat') return no('none', { left: 0 });
        items.set(key, left - 1); const g = given('treats', 2); if (ways() && c.likes.treat === key && !c.found.includes('treat')) c.found.push('treat'); return yes({ ...g, cat: mine(), left: left - 1 });
      },
      cat_pet: () => { begin(); if (!c) return no('kind'); if (c.did.pets >= P.DAY.pets) return no('full'); const g = given('pets', 1); return yes({ ...g }); },
      cat_play: () => { begin(); if (!c) return no('kind'); if (!c.trusted) return no('trust'); if (c.did.plays >= P.DAY.plays) return no('full'); const g = given('plays', 1); return yes({ ...g, ...brings(c.did.plays <= 2 ? 1 : 0) }); },
      cat_name: ({ p_name: key }) => { begin(); if (!c || !P.name(key)) return no('kind'); if (!c.trusted) return no('trust'); if (!c.name && !room()) return no('room'); c.name = key; draw(); return yes(); },
      cat_notice: ({ p_what: what }) => {
        begin(); if (!settings.catDay) return no('off', { new: false }); const r = home(); if (r || !['nature', 'place', 'toy', 'sky'].includes(what)) return no(r || 'kind', { new: false }); if (c.found.includes(what) || c.foundOn >= today()) return yes({ new: false });
        c.found.push(what); c.foundOn = today(); return { ...yes(), new: true };
      },
      cat_back: ({ p_told: heard }) => {
        begin(); const none = reason => ({ ok: false, reason, news: [], days: [] }); if (!settings.catDay) return none('off'); const r = home(); if (r) return none(r); const n = (W.AWAY.filter(([h]) => h <= c.away).pop() || [0, 0])[1];
        if (n) { c.days = [...doing(n), ...c.days].slice(0, W.KEPT); c.news = n; } else if (c.news && heard >= c.days[c.news - 1].at) c.news = 0; c.away = 0; return { ok: true, reason: null, ...brings(n), news: c.days.slice(0, c.news), days: c.days, ...(settings.folkTales && H.mockTales ? { tales: H.mockTales().tales } : null) };
      },
      cat_roams: ({ p_on: on }) => { begin(); const r = home(); if (r || !settings.catNeighbours) return no(r || 'off'); c.roams = !!on; return yes(); },
      cat_out: ({ p_on: on }) => { begin(); const r = home(); if (r) return no(r); c.out = on ? c.out || Date.now() : 0; return yes(); },
      cat_walked: () => {
        begin(); const r = home(); if (r) return no(r); if (!c.out || Date.now() - c.out < P.WALK * 1000) return no('busy');
        c.out = Date.now(); c.walks++; const learnt = ++c.did.walks <= P.DAY.walks ? learn(3) : null, p = present(); return yes({ learnt, ...p, ...brings(c.did.walks <= num('catWalkGifts', P.DAY.gifts, 0, 20) ? 1 + Math.floor(Math.random() * 2) : 0) });
      },
      cat_hungry: ({ p_from: from }) => {
        begin(); const r = home(), n = num('catHungrySteps', 0, 0, 3000); if (!n) return no('off'); if (r) return no(r); if (!from || c.did.treats !== from) return no('other');
        if (!c.out || Date.now() - (c.fed || 0) < n / 9 * 1000) return no('busy'); c.did.treats--; c.fed = Date.now(); return yes();
      },
      cat_buy: ({ p_key: key }) => { begin(); const r = home(), w = P.wear(key), n = have(); if (r) return no(r); if (!w) return no('kind'); if (c.own.includes(key)) return no('has'); if (!w.price) return no('none'); if (n < w.price) return no('fruits', { fruits: n }); c.own.push(key); return yes({ fruits: n - w.price }); },
      cat_wear: ({ p_slot: slot, p_key: key }) => { begin(); const r = home(); if (r) return no(r); if (key && !c.own.includes(key)) return no('none'); if (key) c.wear[slot] = key; else delete c.wear[slot]; return yes(); },
      cat_guest_treat: ({ p_owner: id, p_key: key }) => {
        begin(); const left = items.get(key) || 0, i = window.hallItem(key), no2 = reason => ({ ok: false, reason, left }); if (id === myId() || !H.mockMay || !H.mockMay(id) || !theirs(id)) return no2('closed');
        if (served.has(id)) return no2('full'); if (!left || i.slot !== 'cat') return no2('none'); served.add(id); items.set(key, left - 1); return { ok: true, reason: null, left: left - 1 };
      },
      cat_guests: () => ({ ok: true, reason: null, who: callers.slice(0, 2).map(([username, name_en], n) => ({ id: `caller-${n}`, username, name_en })), more: callers.length > 2 }),
      cat_of: ({ p_owner: id }) => ({ ok: true, reason: null, cat: !H.mockMay || !H.mockMay(id) ? null : id === myId() ? (c && c.name ? seen(c) : null) : theirs(id) }),
    };
    // Who lives with a stroller, and whom one of them takes along.
    function theirs(id) {
      const n = H.util.hash(id); if (id !== 'bot-0' && n % 4 === 0) return null; const worn = P.WEAR[n % P.WEAR.length];
      return seen({ kind: id === 'bot-0' ? 'calico' : P.KINDS[n % 12].key, name: P.NAMES[n % P.NAMES.length].key, care: 4 + n % 200, out: 0, wear: { [worn.place]: worn.key } });
    }
    H.mockCats = { along: i => P.write({ ...seen({ kind: P.KINDS[(i * 5) % 12].key, name: P.NAMES[(i * 7) % 60].key, care: 60, out: 1, wear: { neck: ['ribbon', 'scarf', 'citrus'][i % 3], head: i % 2 ? 'beret' : null } }) }) };
    H.catServer = async (fn, args) => { await new Promise(go => setTimeout(go, 120)); const r = JSON.parse(JSON.stringify(rpc[fn](args))); if (lose && r.first) { lose = false; throw new Error('lost'); } return r; };
  }

  // Before somebody's fence, looking in.
  const before = lot => ({ stand: { ...H.village.at(lot, 0, -0.8), yaw: lot.yaw } });
  // A place to stand by a plot, looking at it.
  function beside(q) { const a = Math.random() * 6.28, r = H.gardenPlan.ROOM[q.size].block + 0.9, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; return { stand: { x, z, yaw: H.util.heading(x, z, q.x, q.z) } }; }

  // ---------- the garden's database, played ----------
  function startGarden(whole, settings, myId, poor, fresh) {
    const P = H.gardenPlan, KINDS = Object.entries(P.KINDS).map(([key, k]) => ({ key, ...k })), clamp = H.util.clamp;
    const steps = size => clamp(Math.round(Number(settings['gardenSteps' + size[0].toUpperCase() + size.slice(1)]) || 2), 2, 12);
    const need = () => clamp(Math.round(Number(settings.gardenWorks) || 5), 1, 20), seconds = () => clamp(Number(settings.gardenSeconds) || 5, 1, 60);
    const PEOPLE = [['도자기굽는밤', 'Night Potter'], ['hana_lee', null], ['바다를 그리는 사람', 'Somebody Who Paints The Sea Every Single Morning'], ['준', 'Jun'], ['초록고양이', null], ['Mellow Kim', null], ['아주아주긴닉네임을쓰는사람입니다', 'Alexandra Featherstonehaugh'], ['솔', 'Sol'], ['오늘도한장', null]];
    const PALETTES = [['#e98fb0', '#f6c6d4', '#f2a48f', '#fbe3c8'], ['#f2c14e', '#f7dc8c', '#e8954a', '#fbeccb'], ['#8f8bd8', '#b9b4ec', '#6fa3dc', '#dcd8f6'], ['#7fb77e', '#b9d8a0', '#e9d8a6', '#5f9e8f'], ['#e4572e', '#f3a712', '#a8c686', '#669bbc', '#8e6bbf', '#f28cb1'], ['#d9d2c5', '#a89f91', '#c9b79c', '#efe9dd'], ['#5aa9e6', '#7fc8f8', '#f9f9f9', '#ffe45e'], ['#c94f7c', '#e07a5f', '#f2cc8f', '#81b29a']];
    const plants = [], works = new Map(), poured = new Map();       // works: plant id → artwork ids, oldest first; poured: ticket → plant id
    const ticket = () => 'mock-' + Math.random().toString(36).slice(2, 12);
    const paint = { works: [], colors: [], charge: ticket(), at: 0 }; let flower = null;
    const r = H.util.rng(20261224), pick = l => l[Math.floor(r() * l.length)], times = (n, f) => Array.from({ length: n }, (_, i) => f(i));

    // ---- what stands there already ----
    // owner: a number in PEOPLE, or 'me'. Artwork numbers from FAKE on stand
    // for one of the real ones: which there are is known once the rooms are.
    const FAKE = 9e8; let real = [];
    const asked = new URLSearchParams(location.search), all = Math.max(0, Math.floor(Number(asked.get('tended')) || 0)), TIMES = [0, 3, 12, 20, 35], turns = { me: 0, others: 0 };
    settings.gardenTendEnabled = !asked.has('notend');
    const posy = l => { const c = l.map(h => h.slice(1).toLowerCase()), v = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), a = [...c].sort((x, y) => Math.max(...v(y)) - Math.min(...v(y)) - Math.max(...v(x)) + Math.min(...v(x)))[0], off = h => Math.hypot(...v(h).map((n, i) => n - v(a)[i])), b = [...c].sort((x, y) => off(y) - off(x))[0]; return `${a}.${off(b) >= 60 ? b : 'fff3d6'}`; };
    // Whose turn it is with how many: of the others' only every third has been tended.
    const times0 = owner => { if (all) return all; if (owner === 'me') return TIMES[turns.me++ % 5]; const n = turns.others++; return n % 3 ? 0 : TIMES[1 + (n / 3) % 4]; };
    const loadRooms = H.data.loadRooms;
    H.data.loadRooms = async (...a) => { const plan = await loadRooms(...a); real = plan.all.flatMap(o => o.works.map(w => w.id)); return plan; };
    function stand(zone, plot, kind, stage, owner) {
      const max = steps(P.KINDS[kind].size), s = clamp(stage, 1, max), palette = pick(PALETTES), id = plants.length + 1;
      plants.push({ id, zone, plot, kind, stage: s, max, colors: times(Math.min(14, s * 6), () => pick(palette)), seed: Math.floor(r() * 2147483647), owner: owner === 'me' && poor ? 8 : owner });
      works.set(id, times(s * need(), () => FAKE + Math.floor(r() * 5000)));
      const p = plants[id - 1]; p.tended = s < max ? 0 : times0(p.owner); p.posies = times(Math.min(12, p.tended), () => posy([pick(palette), pick(pick(PALETTES))]));
    }
    const on = size => KINDS.filter(k => P.ON[k.size] === size), dealt = {};
    // The next kind and step for a plot of this size: every kind grown first, then each a different number of steps short of it.
    const next = size => { const n = dealt[size] = (dealt[size] ?? -1) + 1, all = on(size), k = all[n % all.length], max = steps(k.size), turn = Math.floor(n / all.length); return [k.key, max - (turn && turn + n % all.length) % max]; };
    if (whole) {
      const bigs = [['cherry', 99], ['zelkova', 99], ['blossom', 4]];
      for (const q of P.PLOTS) { const [kind, stage] = q.size === 'big' ? bigs.shift() : next(q.size); stand(1, q.n, kind, stage, q.n % 9 === 4 ? 'me' : q.n % PEOPLE.length); }
      // …and the big tree that found no plot there, big trees half way, and one of everything else fully grown.
      const free = [...P.PLOTS], put = (size, kind, stage, i) => { const at = free.findIndex(q => q.size === size); if (at >= 0) stand(2, free.splice(at, 1)[0].n, kind, stage, i % PEOPLE.length); };
      put('big', 'rainbow', 99, 0); put('big', 'cherry', 3, 1); put('big', 'zelkova', 5, 2); KINDS.filter(k => k.size !== 'big').forEach((k, i) => put(P.ON[k.size], k.key, 99, i));
    } else [[1, 'cherry', 99, 0], [4, 'tangerine', 3, 'me'], [8, 'apple', 99, 3], [11, 'lemon', 2, 4], [13, 'hydrangea', 99, 1], [18, 'rose', 2, 6], [22, 'daisy', 99, 'me'], [23, 'violet', 1, 2], [25, 'tulip', 99, 5], [27, 'dandelion', 99, 7], [37, 'sunflower', 2, 8], [40, 'poppy', 99, 0], [57, 'forgetmenot', 1, 'me'], [59, 'lavender', 2, 4], [64, 'clover', 99, 1]].forEach(([plot, kind, stage, who]) => stand(1, plot, kind, stage, who));

    // ---- the village ----
    // Who lives where: lot number (through all villages, from 0) → 'me', somebody of js/hall-atelier-mock.js, or my id in another tab.
    const V = H.village, homes = new Map(), asks = asked.get('village') || '', many = asks === 'full' ? 13 : /^\d+$/.test(asks) ? Math.min(60, Number(asks)) : 5;
    const NEIGHBOURS = ['bot-0', 'bot-1', 'bot-2', 'bot-20', 'bot-22', 'bot-4', 'bot-3', 'bot-23', 'bot-24', 'bot-21'], ORDER = [2, 3, 1, 6, 8, 0, 4, 7, 9, 5];
    if (H.mockLots) {
      const alone = asked.has('nolot') || asked.has('guest') || fresh; let who = 0;
      for (let i = 0; i < many; i++) homes.set(Math.floor(i / 10) * 10 + ORDER[i % 10], !i && !alone ? 'me' : NEIGHBOURS[who++] || `bot-${29 + who}`);
      for (const [no, owner] of homes) V.spots(no % 10 + 1).forEach((q, k) => {
        if (owner === 'me' ? poor || (whole ? k === 3 : k !== 0 && k !== 4) : !whole && (no + k) % 3 === 0) return;
        const [kind, stage] = next(q.size); stand(V.zone(Math.floor(no / 10) + 1), q.n, kind, owner === 'me' && !whole ? (k ? 2 : 99) : stage, owner);
      });
    }
    const lotAt = (village, lot) => (village - 1) * 10 + lot - 1, ownLot = () => { for (const [no, o] of homes) if (myId() && (o === 'me' || o === me0())) return { village: Math.floor(no / 10) + 1, lot: no % 10 + 1 }; return null; };
    const villages = () => { const last = Math.max(0, ...[...homes.keys()].map(no => Math.floor(no / 10))); return last + 1 + (Array.from({ length: 10 }, (_, i) => last * 10 + i).every(no => homes.has(no)) ? 1 : 0); };
    // Every fifth of those further on would rather not be on a list.
    const mayGo = id => !!H.mockMay && H.mockMay(id) && !(Number(id.slice(4)) >= 30 && Number(id.slice(4)) % 5 === 0);
    const person = id => (H.mockPerson && H.mockPerson(id)) || { id, username: PEOPLE[Number(id.slice(4)) % PEOPLE.length][0], name_en: PEOPLE[Number(id.slice(4)) % PEOPLE.length][1], avatar: null };
    // The spots of that yard where something grows, 0…5. (For js/hall-atelier-mock.js, which plays the yards.)
    const planted = (village, lot) => plants.filter(p => p.zone === V.zone(village) && P.plot(p.plot).lot === lot).map(p => (p.plot - V.PLOT0 - 1) % V.EACH);
    H.mockLot = () => { const l = H.mockLots ? ownLot() : null; return l && { ...l, planted: planted(l.village, l.lot) }; };
    H.mockYard = (lot, village = (window.__hall && window.__hall.room && window.__hall.room.village) || 1) => { const o = homes.get(lotAt(village, lot)); return o && H.mockYardNew && o !== 'me' && o !== me0() ? H.mockYardNew(o, planted(village, lot)) : null; };
    H.mockLived = village => V.LOTS.map(l => l.n).filter(n => homes.has(lotAt(village, n)));
    H.mockGiftRows = village => { const at = ownLot(), mine = at && at.village === village ? at.lot : 0; return [...H.mockGiven(village, H.mockLived(village))].map(([spot, g]) => ({ spot, key: g.key, ...(g.lot === mine ? { mine: true } : {}), ...((g.lot === mine || lotOf(village, g.lot).state === 'open') && { lot: g.lot }) })); };
    H.mockGift = (spot, key, village = (window.__hall && window.__hall.room && window.__hall.room.village) || 1) => { const at = ownLot(), lot = H.mockLived(village).find(n => !at || at.village !== village || n !== at.lot); if (!lot || !H.commons.fits(key, spot)) return false; H.mockGiven(village, H.mockLived(village)).set(spot, { key, lot }); return true; };
    H.mockYardTold = yard => { if (line) line.postMessage({ yard, of: me0() }); };
    function lotOf(village, lot) {
      const o = homes.get(lotAt(village, lot)), mine = !!o && !!myId() && (o === 'me' || o === me0());
      const state = !o ? 'free' : mine ? 'mine' : o.startsWith('bot-') && mayGo(o) ? 'open' : 'shut'; return { lot, state, person: mine ? { id: me0(), username: '나', name_en: 'Me', avatar: null } : state === 'open' ? person(o) : null, ...(H.mockYards && H.mockYardOf && { yard: o ? H.mockYardOf(o, planted(village, lot)) : null }) };
    }

    // All but full: what the last few artworks would have given.
    if (!fresh) for (let i = 0; i < need() - 1; i++) { paint.works.push(FAKE + i); paint.colors.push(PALETTES[4][i % 6], PALETTES[(i * 3) % 8][1]); }

    // ---- other tabs ----
    const me0 = () => myId() || '', line = window.BroadcastChannel ? new BroadcastChannel('weavo-garden-mock') : null, isMine = p => !!myId() && (p.owner === 'me' || p.owner === me0());
    const send = p => { if (line) line.postMessage({ plant: { ...p, owner: p.owner === 'me' ? me0() : p.owner }, works: works.get(p.id) }); };
    let chose = null;                              // the lot I have chosen in this tab: the others find it taken
    if (line) line.onmessage = ({ data: m }) => {
      if (m.hello) { for (const p of plants) if (p.id > 1000) send(p); if (chose != null) { line.postMessage({ lot: chose, owner: me0() }); if (H.mockYardOf) H.mockYardTold(H.mockYardOf('me')); } return; }
      if (m.of) { if (H.mockYardOf) H.mockYardOf(m.of, null, m.yard); return; }
      if (m.owner) { if (!homes.has(m.lot)) homes.set(m.lot, m.owner); return; }
      const p = m.plant, i = plants.findIndex(o => o.id === p.id || (p.zone && o.zone === p.zone && o.plot === p.plot)); if (m.gone) { plants.splice(plants.findIndex(o => o.id === m.gone), 1); return; }
      if (i < 0) plants.push(p); else if (plants[i].id === p.id && (plants[i].stage < p.stage || plants[i].tended < p.tended || plants[i].zone !== p.zone || plants[i].plot !== p.plot)) plants[i] = { ...p, owner: plants[i].owner }; else return;
      works.set(p.id, m.works);
    };
    if (line) line.postMessage({ hello: true });

    // ---- its functions ----
    const zones = () => { const last = Math.max(1, ...plants.map(p => p.zone).filter(z => z && z < 100)); return Math.min(99, last + (full(last) ? 1 : 0)); };
    const full = n => { const here = plants.filter(p => p.zone === n), beds = P.PLOTS.filter(q => q.size === 'flower'); return here.length * 5 >= P.PLOTS.length * 4 || here.filter(p => P.plot(p.plot).size === 'flower').length * 5 >= beds.length * 4 || here.filter(p => /^(tree|big)$/.test(P.plot(p.plot).size)).length * 5 >= P.PLOTS.filter(q => /^(tree|big)$/.test(q.size)).length * 4; };
    const state = () => ({ paint: { works: [...paint.works], colors: [...paint.colors], need: need(), seconds: seconds(), full: paint.works.length >= need(), charge: paint.charge }, first: !plants.some(isMine) });
    const json = p => {
      if (!p) return null;
      const who = isMine(p) ? { id: me0(), username: '나', name_en: 'Me' } : typeof p.owner === 'number' ? { id: `mock-person-${p.owner}`, username: PEOPLE[p.owner][0], name_en: PEOPLE[p.owner][1] } : p.zone > 100 && !(String(p.owner).startsWith('bot-') && mayGo(p.owner)) ? { id: null, username: null, name_en: null } : String(p.owner).startsWith('bot-') ? (({ avatar, ...o }) => o)(person(p.owner)) : { id: String(p.owner), username: '옆 탭의 나', name_en: 'Me next door' };
      return { id: p.id, zone: p.zone, plot: p.plot, ...bedOf(p), kind: p.kind, stage: p.stage, max: p.max, colors: [...p.colors], seed: p.seed, mine: isMine(p), owner: who, count: new Set(works.get(p.id)).size, ...(p.tended && { tended: p.tended, posies: [...p.posies] }) };
    };
    // Where its spot has been moved to in its yard. (A plant stands on its owner's lot, so the lot says whose yard it is.)
    function bedOf(p) { if (!(p.zone > 100) || !H.mockBed) return null; const o = homes.get(lotAt(V.of(p.zone), P.plot(p.plot).lot)), at = o && H.mockBed(o === me0() ? 'me' : o, (p.plot - V.PLOT0 - 1) % V.EACH); return at && { at }; }
    const byId = id => plants.find(p => p.id === id);
    // By colour, swayed by luck; the first plant is a small flower.
    function kindFor(sizes, colors) {
      let sum = 0; const paints = colors.map(c => { const [cr, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hi = Math.max(cr, g, b), w = hi - Math.min(cr, g, b); sum += w; return { w, hue: !w ? 0 : ((hi === cr ? 60 * (g - b) / w : hi === g ? 120 + 60 * (b - cr) / w : 240 + 60 * (cr - g) / w) + 360) % 360 }; });
      const parts = new Set(paints.filter(p => p.w > 0.08 * sum).map(p => Math.floor(p.hue / 60))).size;
      const score = k => (k.hues.length ? Math.max(...k.hues.map(h => paints.reduce((s, p) => s + p.w * Math.exp(-(((Math.abs(p.hue - h + 540) % 360 - 180) / 28) ** 2)), 0))) / (sum || 1) : [0, 0, 0, 0.25, 0.5, 0.7, 0.7][parts]);
      return KINDS.filter(k => sizes.includes(k.size)).map(k => [(score(k) + 0.08) * (0.4 + Math.random()), k]).sort((a, b) => b[0] - a[0])[0][1];
    }
    const refuse = (reason, more) => ({ ...state(), ok: false, reason, ...more }), member = () => { if (!myId()) throw new Error('sign-in required'); };
    const there = () => ({ villages: villages(), mine: ownLot() });
    const rpc = {
      village: ({ p_village: n }) => {
        const more = { ...there(), zones: zones(), village: n }, none = { ...more, lots: [], plants: [] }; if (!H.mockLots) return { ok: false, villages: 0, mine: null, zones: zones(), village: n, lots: [], plants: [], reason: 'off' };
        return n == null ? { ...none, ok: true, reason: null } : n < 1 || n > more.villages ? { ...none, ok: false, reason: 'place' } : { ...more, ok: true, lots: V.LOTS.map(l => lotOf(n, l.n)), plants: plants.filter(p => p.zone === V.zone(n)).map(json), ...(H.mockGifts && H.mockGiven && { gifts: H.mockGiftRows(n) }), reason: null };
      },
      village_settle: ({ p_village: n, p_lot: lot }) => {
        member(); const had = ownLot(), no = reason => ({ ok: false, mine: ownLot(), reason }); if (!H.mockLots) return no('off');
        if (had) return had.village === n && had.lot === lot ? { ok: true, mine: had, reason: null } : no('has');
        if (!(n >= 1 && n <= villages() && lot >= 1 && lot <= 10)) return no('place'); if (homes.has(lotAt(n, lot))) return no('taken');
        chose = lotAt(n, lot); homes.set(chose, 'me'); if (line) line.postMessage({ lot: chose, owner: me0() }); return { ok: true, mine: ownLot(), reason: null };
      },
      garden_zone: ({ p_zone: n }) => (n >= 1 && n <= zones() ? { ok: true, zone: n, zones: zones(), plants: plants.filter(p => p.zone === n).map(json), reason: null, ...(H.mockLots && { village: there() }) } : { ok: false, zone: n, zones: zones(), plants: [], reason: 'place' }),
      garden_plant: ({ p_id: id }) => json(byId(id)),
      garden_card: ({ p_plant: id }) => { const p = byId(id); return p ? { ok: true, plant: json(p), works: [...new Set([...works.get(id)].reverse().map(w => (w >= FAKE ? real[w % real.length] : w)))].filter(Boolean), reason: null } : { ok: false, plant: null, works: [], reason: 'none' }; },
      garden_me: () => { member(); return { ...state(), ok: true, flower }; },
      garden_mine: () => { member(); return plants.filter(p => isMine(p) && p.zone).sort((a, b) => b.id - a.id).map(p => ({ id: p.id, zone: p.zone, plot: p.plot, kind: p.kind, stage: p.stage, max: p.max, ...bedOf(p) })); },
      garden_collect: ({ p_work: w, p_colors: colors }) => {
        member();
        if (paint.works.includes(w)) return refuse('already');
        if (paint.works.length >= need()) return refuse('full');
        if (Date.now() - paint.at < seconds() * (H.mockHas && H.mockHas('paint') ? 400 : 800)) return refuse('soon');
        paint.works.push(w); paint.colors.push(...colors.slice(0, 2)); paint.at = Date.now(); return { ...state(), ok: true, reason: null };
      },
      garden_water: ({ p_charge: charge, p_zone: zone, p_plot: plot, p_plant: id }) => {
        member();
        if (poured.has(charge)) return { ...state(), ok: true, plant: json(byId(poured.get(charge).id)), reason: null, gave: poured.get(charge).gave, twice: poured.get(charge).twice };
        if (charge !== paint.charge || paint.works.length < need()) return refuse('paint', { plant: null });
        if (id != null && byId(id) && !byId(id).zone) throw new Error('it is in a pot');
        let p = id == null ? null : byId(id), gave = id == null ? 'plant' : 'step', twice = !!H.mockHas && H.mockHas('grow');
        if (id != null) {
          const no = !p ? 'place' : !isMine(p) ? 'notmine' : p.stage < p.max || settings.gardenTendEnabled ? '' : !settings.gardenFruitRefill ? 'grown' : bearing().find(b => b.id === p.id).n ? 'ripe' : ''; if (no) return refuse(no, { plant: null });
          if (p.stage >= p.max) {
            gave = settings.gardenFruitRefill && !bearing().find(b => b.id === p.id).n ? 'fruits' : 'posy'; if (gave === 'fruits') picked.delete(p.id);
            if (settings.gardenTendEnabled) { p.posies = [...p.posies]; for (const part of twice ? [paint.colors.slice(0, 5), paint.colors.slice(5)] : [paint.colors]) p.posies[p.tended++ % 12] = posy(part); send(p); }
            poured.set(charge, { id: p.id, gave, twice }); paint.works = []; paint.colors = []; paint.charge = ticket(); return { ...state(), ok: true, plant: json(p), reason: null, gave, twice };
          }
          twice = twice && p.stage + 1 < p.max; p.stage += twice ? 2 : 1; p.colors = [...p.colors, ...paint.colors].slice(-14);
        } else {
          const q = P.plot(plot), first = state().first, home = zone > 100 && H.mockLots ? ownLot() : null;
          if (!q || !(zone > 100 ? home && V.zone(home.village) === zone && q.lot === home.lot : zone >= 1 && zone <= zones() && plot <= 100) || (first && q.size !== 'flower')) return refuse('place', { plant: null });
          if (plants.some(o => o.zone === zone && o.plot === plot)) return refuse('taken', { plant: null });
          const k = kindFor(q.size !== 'flower' ? [q.size] : first ? ['small'] : ['small', 'large'], paint.colors);
          p = { id: 1001 + Math.floor(Math.random() * 9e8), zone, plot, kind: k.key, stage: (twice = twice && steps(k.size) > 2) ? 2 : 1, max: steps(k.size), colors: paint.colors.slice(-14), seed: Math.floor(Math.random() * 2147483647), owner: 'me', tended: 0, posies: [] };
          plants.push(p); works.set(p.id, []);
        }
        works.set(p.id, [...works.get(p.id).filter(w => !paint.works.includes(w)), ...paint.works]);
        poured.set(charge, { id: p.id, gave, twice }); paint.works = []; paint.colors = []; paint.charge = ticket(); send(p);
        return { ...state(), ok: true, plant: json(p), reason: null, gave, twice };
      },
      garden_wear: ({ p_plant: id }) => {
        member(); const p = id == null ? null : byId(id), no = id == null ? '' : !p || !isMine(p) ? 'notmine' : !['small', 'large', 'bush'].includes(P.KINDS[p.kind].size) ? 'kind' : p.stage < p.max ? 'young' : '';
        if (!no) flower = p ? [p.kind, p.colors[0].slice(1), (p.colors[1] || p.colors[0]).slice(1)].join('.') : null;
        return { ok: !no, flower, reason: no || null };
      },
    };
    // ---- its fruits ----
    const wanted = new URLSearchParams(location.search), CROP = { small: 1, large: 2, bush: 2, tree: 3, big: 5 }; settings.gardenFruitEnabled = !wanted.has('nofruit') && !!H.fruits; settings.gardenFruitRefill = settings.gardenFruitEnabled && !wanted.has('norefill');
    let have = wanted.has('fruit') ? Math.max(0, Math.floor(Number(wanted.get('fruit')) || 0)) : 12, left = Number(settings.gardenFruitDaily) || 40, gifts = Number(settings.gardenFruitGiftDaily) || 10, lose = 0, given = null; const free = wanted.has('admin');
    const picked = new Map(), done = new Map(), hours = () => (Number(settings.gardenFruitHours) || 24) * 36e5;
    H.mockFruit = o => { if ('left' in o) left = o.left; if ('gifts' in o) gifts = o.gifts; if ('lose' in o) lose = o.lose; if ('add' in o) have += o.add; return have; };
    const bearing = () => plants.filter(p => isMine(p) && p.zone && p.stage >= p.max).map(p => { const crop = CROP[P.KINDS[p.kind].size], o = picked.get(p.id), wait = o ? o.at + hours() - Date.now() : 0; return { id: p.id, zone: p.zone, crop, n: wait > 0 ? o.rest : crop, wait: wait > 0 ? Math.ceil(wait / 1000) : null }; });
    const basket = () => ({ have, daily: Number(settings.gardenFruitDaily) || 40, left, again: left < 1 ? 5 * 3600 + 1200 : null, gift_left: gifts, ...(free && { gift_free: true, gift_last: given }), plants: bearing() });
    const once = (ticket, f) => { member(); if (!done.has(ticket)) done.set(ticket, f()); return { ...basket(), ...done.get(ticket) }; };
    Object.assign(rpc, {
      garden_fruits: () => { member(); return { ok: true, ...basket(), reason: null, ...(!wanted.has('nofruitnear') && { gift_near: true }) }; },
      garden_pick: ({ p_ticket: t, p_plant: id, p_zone: zone }) => once(t, () => {
        const all = bearing().filter(b => (id != null ? b.id === id : b.zone === zone)), isGrey = b => !!H.mockGrey && H.mockGrey(b.zone), got = [], here = all.filter(b => !isGrey(b)), ripe = here.some(b => b.n > 0), waits = all.some(b => b.n > 0 && isGrey(b));
        for (const b of here) { const n = Math.min(b.n, left); if (!n) continue; const o = picked.get(b.id); picked.set(b.id, { at: b.wait == null ? Date.now() : o.at, rest: b.n - n }); left -= n; have += n; got.push({ id: b.id, n }); }
        return got.length ? { ok: true, got, sum: got.reduce((s, g) => s + g.n, 0), reason: null } : { ok: false, got: [], sum: 0, reason: ripe ? 'many' : waits ? 'grey' : 'none' };
      }),
      cat_fruits: ({ p_ticket: t, p_plant: id }) => {
        member(); if (done.has(t)) return once(t); const c = H.mockCat && H.mockCat(), day = Math.floor((Date.now() + 9 * 36e5) / 864e5), no = reason => ({ ...basket(), ok: false, got: [], sum: 0, reason }); if (!settings.catFruits || !settings.gardenFruitEnabled) return no('off');
        if (!c || !c.name) return no(c ? 'trust' : 'kind'); if (!c.out) return no('busy'); if (c.fetched === day) return no('done'); const ripe = bearing().filter(b => b.n > 0), all = ripe.filter(b => !(H.mockGrey && H.mockGrey(b.zone))), zone = (all.find(b => b.id === id) || {}).zone, rank = b => (b.id === id ? 0 : b.zone === zone ? 1 : 2), got = [];
        let most = H.catPlan.FRUITS.filter(([n]) => n <= H.catPlan.TRICKS.filter(k => k.care <= c.care).length).pop()[1]; if (!all.length || !left) return no(all.length ? 'many' : ripe.length ? 'grey' : 'none'); c.fetched = day;
        for (const b of all.sort((x, y) => rank(x) - rank(y))) { const n = Math.min(b.n, left, most); if (!n) break; const o = picked.get(b.id); picked.set(b.id, { at: b.wait == null ? Date.now() : o.at, rest: b.n - n }); left -= n; most -= n; have += n; got.push({ id: b.id, n }); }
        return once(t, () => ({ ok: true, got, sum: got.reduce((s, g) => s + g.n, 0), reason: null }));
      },
      garden_fruit_gift: ({ p_ticket: t, p_to: to, p_n: n, p_atelier: atelier }) => once(t, () => { H.mockHanded = n; if (atelier && (!settings.atelierGifts || !H.mockMay || !H.mockMay(to))) return { ok: false, reason: settings.atelierGifts ? 'closed' : 'off' }; if (free) { given = (given || 0) + 1; return { ok: true, reason: null }; } if (n > have) return { ok: false, reason: 'none' }; if (n > gifts) return { ok: false, reason: 'many' }; have -= n; gifts -= n; return { ok: true, reason: null }; }),
    });
    // ---- in pots ----
    settings.gardenPots = !wanted.has('nopots'); settings.gardenPotsMax = Number(settings.gardenPotsMax) || 10; let order = 1;
    const potted = () => plants.filter(p => isMine(p) && !p.zone).sort((a, b) => b.potted - a.potted), inBox = (reason, more) => ({ max: settings.gardenPotsMax, pots: potted().map(json), first: !plants.some(isMine), ok: !reason, reason: reason || null, ...more }), sizeOf = p => P.ON[P.KINDS[p.kind].size];
    for (let i = 0; i < (Number(wanted.get('pots')) || 0); i++) { const [kind, stage] = next(['flower', 'tree', 'bush', 'flower', 'big'][i % 5]); stand(null, null, kind, i % 3 === 1 ? Math.max(1, stage - 2) : 99, 'me'); plants[plants.length - 1].potted = order++; }
    function toPot(p) { p.zone = p.plot = null; p.potted = order++; picked.delete(p.id); send(p); }
    function plantAgain(p, zone, plot) { p.zone = zone; p.plot = plot; if (p.stage >= p.max) picked.set(p.id, { at: Date.now(), rest: 0 }); send(p); }
    Object.assign(rpc, {
      garden_pots: () => { member(); return inBox(''); },
      garden_pot: ({ p_plant: id }) => { member(); const p = byId(id); if (!p || !isMine(p)) return inBox('notmine'); if (!p.zone) return inBox(''); if (potted().length >= settings.gardenPotsMax) return inBox('full'); toPot(p); return inBox(''); },
      garden_replant: ({ p_plant: id, p_zone: zone, p_plot: plot }) => {
        member(); const p = byId(id), q = P.plot(plot), home = zone > 100 && H.mockLots ? ownLot() : null, no = r => inBox(r, { plant: null }); if (!p || !isMine(p)) return no('notmine'); if (p.zone) return p.zone === zone && p.plot === plot ? inBox('', { plant: json(p) }) : no('planted');
        if (!q || q.size !== sizeOf(p) || !(zone > 100 ? home && V.zone(home.village) === zone && q.lot === home.lot : zone >= 1 && zone <= zones() && plot <= 100)) return no('place');
        if (plants.some(o => o.zone === zone && o.plot === plot)) return no('taken'); plantAgain(p, zone, plot); return inBox('', { plant: json(p) });
      },
      garden_pot_gone: ({ p_plant: id }) => { member(); const p = byId(id); if (!p) return inBox(''); if (!isMine(p)) return inBox('notmine'); if (p.zone) return inBox('planted'); plants.splice(plants.indexOf(p), 1); if (line) line.postMessage({ gone: id, plant: { id } }); return inBox(''); },
    });
    H.mockPot = (id, zone, plot, who = 'bot-0') => { const p = byId(id), at = p && { zone: p.zone || zone, plot: p.plot || plot }; if (!p) return null; if (zone) plantAgain(p, zone, plot); else toPot(p); if (window.__hall) window.__hall.garden.moved(who, { type: 'pot', ...at, plant: id }); return at; };
    H.gardenServer = async (fn, args) => { await new Promise(go => setTimeout(go, 120)); const answer = JSON.parse(JSON.stringify(rpc[fn](args))); if (/^(garden_(pick|fruit_gift)|cat_fruits)$/.test(fn) && lose > 0) { lose--; throw new Error('the answer was lost'); } return answer; };
  }
})(window.Hall);
