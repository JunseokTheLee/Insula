// What a finished game gives (2026-12-24): one card under the result of a mini
// game (js/mini-core.js) with the item's picture, its name and the way to the
// exhibition hall, where the visitor's character wears it, eats it, or offers
// it to the cat; or with the picture fruit the round has given instead. Styles
// are .item-reward in css/base.css.
//
// The server draws which of the two it is, and whether there is any at all
// (hall_claim_item, supabase/updates/0075_game_rewards.sql): one thing per
// finished round, so asking again for the same round returns the same, and so
// many in a day (miniRewardsPerDay). After those the card says that they are
// all gone.
//
// Until 0075 has been applied: an item for each round (miniItemsPerDay a day)
// and after those a fruit (miniFruitsPerDay), which is asked for by mini_fruit.
//
// Needs common.js, auth.js, the i18n file and js/hall-catalog.js loaded first.

// The hall's round lettering, asked for by the first card (the hall needs the
// same files a moment later).
function itemRewardLettering() {
  if (document.getElementById('juaFont')) return;
  const l = document.createElement('link'); l.id = 'juaFont'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Jua&display=swap';
  document.head.append(l);
}

// The fruit for a finished round that has given no item, as { ok, have, left,
// daily, reason }, or null while there is nothing of the kind. r: what
// hall_claim_item has said, which since 0075 has the fruit in it.
async function itemRewardFruit(session, s, r) {
  if ('fruit' in r) return { ...r, ok: r.fruit === 1, reason: r.fruit === 1 ? null : 'many' };
  if (!(s.miniFruitsPerDay > 0) || s.gardenFruitEnabled !== true || s.gardenEnabled !== true) return null;
  try {
    const { data, error } = await sb.rpc('mini_fruit', { p_session: session });
    if (error) { if (!isSchemaMismatchError(error)) console.error('mini_fruit error:', error); return null; }
    return data;
  } catch (e) { console.error('mini_fruit threw:', e); return null; }
}

// The picture fruits that every new member finds in the hall, once, or 0: asked
// the way fruit_welcome_due does (supabase/updates/0100_fruit_welcome.sql), so
// that nothing is promised that is not given.
function itemRewardWelcomeFruits(s) {
  return s.hallEnabled !== false && s.gardenEnabled === true && s.gardenFruitEnabled === true ? Math.floor(Number(s.fruitWelcome)) || 0 : 0;
}

// The things that are kept for a guest, the newest last: that one large, those from
// before in a row of small ones. got: they have signed up, and they are theirs now.
// fruits: so many picture fruits come with signing up. max: the next game brings
// one more, up to so many; 0: no more will come.
function itemRewardKept(box, keys, got = false, fruits = 0, max = 0) {
  const all = [].concat(keys), n = all.length, many = n > 1, key = all[n - 1];
  const pic = document.createElement('div'); pic.className = 'item-reward-pic'; pic.dataset.slot = hallItem(key).slot; pic.append(hallItemPic(key, innerWidth <= 640 ? 88 : 108));
  const body = document.createElement('div'), line = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; body.append(p); };
  line('item-reward-kicker', tr((got ? 'itemKeptGot' : 'itemKept') + (many ? 'Many' : ''), { n })); line('item-reward-name', hallItemName(key));
  if (many) {
    const row = document.createElement('ul'); row.className = 'item-reward-row';
    for (const k of all.slice(0, -1)) { const li = document.createElement('li'); li.dataset.slot = hallItem(k).slot; li.title = hallItemName(k); li.setAttribute('aria-label', li.title); li.append(hallItemPic(k, 30)); row.append(li); }
    body.append(row);
  }
  line('item-reward-hint', tr(got ? 'itemRewardWearHint' : max > n ? 'itemKeptNext' : many ? 'itemKeptAll' : 'itemKeptHint', { n, max }));
  if (fruits > 0 && !got) {
    line('item-reward-plus', tr('itemKeptFruits', { n: fruits }));
    const fruit = document.createElement('span'); fruit.className = 'hi hi-fruit'; fruit.setAttribute('aria-hidden', 'true'); body.lastChild.prepend(fruit);
  }
  const go = document.createElement(got ? 'a' : 'button'); go.className = 'item-reward-link'; go.textContent = tr(got ? 'itemRewardWear' : many ? 'itemKeptGoAll' : 'itemKeptGo');
  if (got) go.href = `/${CURRENT_LANG}/hall?closet`; else { go.type = 'button'; go.onclick = () => openAuthModal('game'); }
  body.append(go); box.append(pic, body); box.hidden = false;
}

// box    the empty .item-reward element of the result screen
// claim  { game: 'mini', session }, or null for a visitor who is not signed in
// → the server's answer when there is an item on the card, else null
async function showItemReward(box, claim) {
  if (!box) return null;
  itemRewardLettering();
  // A new result may come up while an older answer is still on its way.
  const turn = box.dataset.turn = String((Number(box.dataset.turn) || 0) + 1);
  const mine = () => box.dataset.turn === turn;
  box.hidden = true; box.textContent = '';
  let s;
  try { s = await getSiteSettings(); } catch (e) { return null; }
  if (!mine() || s.hallEnabled === false || s.hallItemsEnabled === false || !((s.miniRewardsPerDay ?? s.miniItemsPerDay) > 0)) return null;

  if (!claim) {
    // Each game keeps one thing more for whoever signs up (js/guest.js); without that a line says what one would get.
    const kept = window.Guest && Guest.gifts ? await Guest.gifts().catch(() => null) : null; if (!mine()) return null;
    if (kept) { itemRewardKept(box, kept.keys, false, itemRewardWelcomeFruits(s), kept.max); return null; }
    const text = document.createElement('p'); text.className = 'item-reward-hint'; text.textContent = tr('itemRewardSignIn');
    const go = document.createElement('button'); go.type = 'button'; go.className = 'item-reward-link'; go.textContent = tr('signIn');
    go.onclick = () => openAuthModal('game');
    const body = document.createElement('div'); body.append(text, go);
    box.append(body); box.hidden = false;
    return null;
  }

  let r = null;
  try {
    const { data, error } = await sb.rpc('hall_claim_item', {
      p_game: claim.game, p_session: claim.session,
    });
    if (error) { if (!isSchemaMismatchError(error)) console.error('claim item error:', error); return null; }
    r = data;
  } catch (e) { console.error('claim item threw:', e); return null; }
  if (!mine() || !r) return null;
  // Only finished rounds are asked for, so 'none' has one meaning: enough for a day.
  if (!r.ok && r.reason === 'none' && claim.game === 'mini') {
    const f = await itemRewardFruit(claim.session, s, r); if (!mine()) return null;
    const won = !!f && f.ok === true, all = !!f && f.reason === 'many', both = 'fruit' in r;
    // The hall shows how many I have in several places (js/hall-garden-fruits.js).
    if (won && window.Hall && Hall.fruits && Number.isInteger(f.have)) Hall.fruits.set(f.have);
    const pic = document.createElement('div'); pic.className = 'item-reward-pic'; pic.dataset.slot = won ? 'fruit' : 'done';
    const gift = document.createElement('span'); gift.className = `hi hi-${won ? 'fruit' : 'gift'}`; gift.setAttribute('aria-hidden', 'true'); pic.append(gift);
    const body = document.createElement('div'), head = document.createElement('p'), text = document.createElement('p');
    head.className = 'item-reward-done'; head.textContent = tr(won ? 'itemRewardFruit' : all ? 'itemRewardAllDone' : 'itemRewardDone');
    text.className = 'item-reward-hint'; text.textContent = won
      ? tr(f.left > 0 ? 'itemRewardFruitHint' : 'itemRewardFruitLast', { have: f.have, left: f.left })
      : tr(all && !both ? 'itemRewardAllDoneHint' : 'itemRewardDoneHint', { n: both ? r.daily : s.miniItemsPerDay, fruits: s.miniFruitsPerDay });
    body.append(head, text); box.append(pic, body); box.hidden = false;
    return null;
  }
  if (!r.ok || !hallItem(r.key)) return null;

  const slot = hallItem(r.key).slot, wear = slot !== 'snack' && slot !== 'cat';
  const pic = document.createElement('div'); pic.className = 'item-reward-pic'; pic.dataset.slot = slot; pic.append(hallItemPic(r.key, innerWidth <= 640 ? 88 : 108));
  const body = document.createElement('div');
  const line = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; body.append(p); };
  line('item-reward-kicker', tr(r.already ? 'itemRewardAlready' : { snack: r.tier === 3 ? 'itemRewardSnackSpecial' : 'itemRewardSnack', cat: 'itemRewardCat' }[slot] || (r.tier === 3 ? 'itemRewardSpecial' : 'itemRewardNew')));
  line('item-reward-name', hallItemName(r.key));
  // What the thing is, where that is worth a word, instead of what to do with it: the button says that.
  line('item-reward-hint', (window.hallItemNote && hallItemNote(r.key)) || tr({ snack: 'itemRewardSnackHint', cat: 'itemRewardCatHint' }[slot] || 'itemRewardWearHint'));
  const go = document.createElement('a'); go.className = 'item-reward-link';
  // ?closet opens the wardrobe on arrival (js/hall.js).
  go.href = `/${CURRENT_LANG}/hall${wear ? '?closet' : ''}`;
  go.append(tr(wear ? 'itemRewardWear' : 'itemRewardVisit') + ' ');
  const arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→';
  go.append(arrow); body.append(go);
  box.append(pic, body); box.hidden = false;
  return r;
}
