// The profile photo from inside the site (2026-12-24): what the two buttons
// under the photo box of the edit-profile dialog do. "My character" takes a
// full-length photo of the person's own doll of the exhibition hall; "My
// artworks" lists the pictures they have uploaded. Either way a File goes into
// the dialog's picker (setupPicker().setFile, js/common.js) as if it had been
// picked from the device: Save uploads it, Cancel forgets it.
//
// js/auth.js builds the buttons (#ep-photo) and fetches this file, with
// css/profile-photo.css, when one of them is first pressed. The hall's scripts
// and three.js follow only for "My character". Needs common.js, auth.js and the
// i18n file, which every page with the dialog has.
//
//   ProfilePhoto.press(kind)   'character' | 'artwork'. Resolves to whether a photo came into the box
//   ProfilePhoto.stop()        the dialog was closed: whatever is still on its way is dropped
//   ProfilePhoto.reset()       the dialog opens: nothing chosen, nothing shown
//   ProfilePhoto.large()       Promise<Blob>, my character 1080 px wide before cream: to be kept as a photo (js/save-image.js).
//                              Has nothing to do with what is in the box
"use strict";
window.ProfilePhoto = window.ProfilePhoto || (() => {
  const SIZE = 512, LARGE = 1080;
  const PATIENCE = 25000;     // ms; what takes longer is given up
  const box = document.getElementById('ep-photo'), said = box.querySelector('.ep-photo-say');
  const picker = document.getElementById('ep-avatar-picker');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  let open = '';              // whose part is shown under the buttons: 'character', 'artwork' or ''
  let chosen = null;          // the photo in the box, if it came from here: { kind, file, row }
  let wanted = null;          // the artwork being made into a photo right now
  let rows = null;            // my artworks, read once per opening of the dialog
  let trouble = '';           // what went wrong last, until something else is done

  // ---------- under the buttons ----------
  const undo = el('button', 'ep-photo-undo', tr('epPhotoUndo'));
  undo.type = 'button';
  undo.onclick = () => {
    if (!chosen || saving()) return;
    const from = box.querySelector(`[data-photo="${chosen.kind}"]`);
    end(); chosen = null; trouble = ''; if (open === 'character') open = '';
    epAvatarPicker.setExisting(epPhotoBefore);
    paint(); from.focus();
  };
  // The character as a photo on this device, whether it becomes the profile photo or not.
  const keep = el('button', 'ep-photo-undo ep-photo-keep', tr('epPhotoKeep'));
  keep.type = 'button';
  keep.onclick = () => saveMyCharacter();
  const note = el('p', 'ep-photo-note', tr('epPhotoNote') + ' '), hall = el('a', '', tr('epPhotoHall'));
  hall.href = `/${CURRENT_LANG}/hall`;
  // In a tab of its own, so that what has been typed into the form stays. The
  // app has no tabs: there the form closes first, or its draft would bring it
  // up again in the hall (stashEditProfileDraftIfOpen, js/auth.js).
  if (window.WeavoAppBridge) hall.onclick = closeEditProfileModal;
  else { hall.target = '_blank'; hall.rel = 'noopener'; }
  note.append(hall);
  const arts = el('div', 'ep-arts-box'), grid = el('div', 'ep-arts');
  grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', tr('epPhotoArtwork'));
  arts.append(grid);
  // overscroll-behavior only while there is something to scroll: on a box whose
  // content fits it would swallow the wheel (see the top of css/base.css).
  if (window.ResizeObserver) new ResizeObserver(() => arts.classList.toggle('scrolls', arts.scrollHeight > arts.clientHeight + 1)).observe(grid);
  box.querySelector('.ep-photo-line').append(keep, undo);
  box.append(note, arts);

  // Everything on screen follows from the few variables above.
  function paint() {
    for (const b of box.querySelectorAll('.ep-photo-btn')) {
      const kind = b.dataset.photo;
      b.setAttribute('aria-pressed', String((open || (chosen && chosen.kind)) === kind));
      b.setAttribute('aria-busy', String(busy === (kind === 'character' ? 'character' : 'list')));
      if (kind === 'artwork') b.setAttribute('aria-expanded', String(open === 'artwork'));
    }
    const list = open === 'artwork' && rows, mine = chosen && chosen.kind;
    arts.hidden = !(list && list.length);
    note.hidden = !(open === 'character' && mine === 'character');
    hall.hidden = profileEditRequired || document.body.classList.contains('hall-page');   // half signed up, or there already
    undo.hidden = !(chosen && epPhotoBefore);
    keep.hidden = !(open === 'character' && mine === 'character' && window.SaveImage && SaveImage.can());
    const on = busy === 'pick' ? wanted : chosen && chosen.row;
    for (const r of grid.querySelectorAll('input')) r.checked = !!on && r.value === String(on.id);
    const text = trouble
      || (busy === 'character' ? tr('epPhotoMaking') : busy ? tr('loading')
        : list && mine !== 'artwork' ? tr(list.length ? 'epPhotoPick' : 'epPhotoNone')
          : !chosen ? '' : (chosen.row && chosen.row.is_public === false ? tr('epPhotoPrivate') + ' ' : '') + tr('epPhotoChosen'));
    if (said.textContent !== text) said.textContent = text;
  }

  // ---------- one thing at a time ----------
  // A newer press, or closing the dialog, ends the one in progress, and what it
  // still brings is dropped: `work` asks live() after everything it waits for.
  let busy = '', job = null, end = () => {};      // busy: 'character', 'list', 'pick' or ''
  function run(what, work, failed) {
    end();
    busy = what; trouble = '';
    job = new Promise(done => {
      let on = true;
      const finish = came => { if (!on) return; on = false; clearTimeout(timer); busy = ''; paint(); done(came); };
      const fail = e => {
        if (!on) return;
        console.error('profile photo error:', e);
        trouble = tr((e && e.say) || failed); toast(trouble);
        if (what !== 'pick') open = '';
        finish(false);
      };
      const timer = setTimeout(() => fail(new Error(`${what}: no answer in ${PATIENCE} ms`)), PATIENCE);
      end = () => finish(false);
      work(() => on).then(finish, fail);
    });
    paint();
    return job;
  }
  const saving = () => document.getElementById('ep-submit').disabled;
  function use(next) { chosen = next; epAvatarPicker.setFile(next.file); }

  function press(kind) {
    if (busy && busy === (kind === 'artwork' ? 'list' : kind)) return job;        // the same button once more
    trouble = '';
    if (kind === 'character') { open = kind; return run(kind, takeCharacter, 'epPhotoFailed'); }
    if (open === kind) { open = ''; paint(); return Promise.resolve(false); }     // folds the list away, keeps the choice
    if (busy === 'character') end();
    open = kind;
    if (!rows) return run('list', readArtworks, 'epPhotoListFailed');
    paint();
    return Promise.resolve(false);
  }
  function stop() { end(); chosen = null; }
  function reset() {
    stop();
    open = ''; rows = null; trouble = ''; grid.textContent = '';
    paint();
  }
  // A photo picked from the device, dropped on the box or taken out of it.
  function byHand() {
    end();
    if (chosen && epAvatarPicker.getFile() !== chosen.file) chosen = null;
    if (open === 'character' && !(chosen && chosen.kind === open)) open = '';
    trouble = ''; paint();
  }
  picker.addEventListener('change', byHand);
  picker.addEventListener('drop', byHand);
  picker.querySelector('.img-remove').addEventListener('click', byHand);          // (it stops the click there)

  // ---------- my character ----------
  // In the order they need each other. The hall itself has them all already,
  // the games have the catalogue.
  const HALL = [
    ['/js/hall-core.js', () => window.Hall && Hall.loadThree],
    ['/js/hall-catalog.js', () => window.HALL_ITEMS],
    ['/js/hall-items.js', () => window.Hall && Hall.items],
    ['/js/hall-items2.js', () => window.Hall && Hall.items && Hall.items.two],
    ['/js/hall-patches.js', () => window.Hall && Hall.patches],
    ['/js/hall-doll.js', () => window.Hall && Hall.doll],
    ['/js/hall-data.js', () => window.Hall && Hall.data],
  ];
  async function loadHall() {
    if (document.readyState === 'loading') await new Promise(go => addEventListener('DOMContentLoaded', go, { once: true }));
    const missing = HALL.filter(([, there]) => !there()).map(([path]) => path);
    try { await Promise.all(missing.map(loadLateAsset)); }
    // Those after the one that failed ran without it: all of them again next time.
    catch (e) { for (const path of missing) lateAssets.delete(path); throw e; }
  }
  const no3d = e => Object.assign(e, { say: 'epPhotoNo3d' });
  let shot = null;            // the last photo taken, and of whom in which clothes: { key, file }
  async function takeCharacter(live) {
    if (typeof WebGL2RenderingContext === 'undefined') throw no3d(new Error('no WebGL2'));
    if (!window.SaveImage) loadLateAsset('/js/save-image.js').then(paint, () => {});      // (without it one button is missing, no more)
    await loadHall();
    const [THREE, { look }] = await Promise.all([Hall.loadThree(), Hall.data.loadMine()]);
    if (!live()) return false;
    const key = me.id + JSON.stringify(look);
    if (!shot || shot.key !== key) shot = { key, file: new File([await photograph(THREE, look)], 'character.jpg', { type: 'image/jpeg' }) };
    if (!live()) return false;
    use({ kind: 'character', file: shot.file });
    return true;
  }
  let big = null;             // the same for the large one: { key, blob }
  async function large() {
    if (typeof WebGL2RenderingContext === 'undefined') throw no3d(new Error('no WebGL2'));
    await loadHall();
    const [THREE, { look }] = await Promise.all([Hall.loadThree(), Hall.data.loadMine()]), key = me.id + JSON.stringify(look);
    if (!big || big.key !== key) big = { key, blob: await photograph(THREE, look, LARGE, true) };
    return big.blob;
  }
  async function photograph(THREE, look, size = SIZE, cream = false) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer(); } catch (e) { throw no3d(e); }
    try { return await Hall.doll.portrait({ THREE, renderer, look, size, cream }); }
    // A page may only have a handful of these: give it back at once.
    finally { renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* lost already */ } }
  }

  // ---------- my artworks ----------
  async function readArtworks(live) {
    const { data, error } = await fetchOwnArtworkRows(me.id);
    if (!live()) return false;
    if (error) throw error;
    rows = (data || []).filter(r => r.image_url);
    grid.replaceChildren(...rows.map(tile));
    return true;
  }
  // One radio button per picture: arrow keys, one stop for Tab and "3 of 12"
  // for screen readers come with it.
  function tile(row) {
    const t = el('label', 'ep-art'), radio = el('input'), img = el('img'), title = row.art_title || tr('untitledArtwork');
    const hidden = row.is_public === false;
    t.title = title;
    radio.type = 'radio'; radio.name = 'ep-photo-artwork'; radio.value = String(row.id);
    radio.setAttribute('aria-label', hidden ? `${title} (${tr('privateBadge')})` : title);
    radio.onchange = () => pick(row);
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.src = cdnUrl(row.thumb_url || row.image_url);
    const tick = el('span', 'ep-art-tick', '✓'); tick.setAttribute('aria-hidden', 'true');
    t.append(radio, img, tick);
    if (hidden) { const tag = el('span', 'ep-art-private', tr('privateBadge')); tag.setAttribute('aria-hidden', 'true'); t.append(tag); }
    return t;
  }
  function pick(row) {
    if (saving()) { paint(); return; }
    wanted = row;
    trackEpPhoto('artwork', run('pick', async live => {
      const file = await square(row.thumb_url || row.image_url);
      if (!live()) return false;
      use({ kind: 'artwork', file, row });
      sharpen(chosen);
      return true;
    }, 'epPhotoFailed'));
  }
  // The thumbnail is in the browser already, so the photo is there at once —
  // but at 480 px a little soft. The larger picture takes its place when it has
  // come, unless something else has been chosen by then.
  async function sharpen(pick) {
    const { row } = pick, big = row.thumb_url && row.thumb_url !== row.image_url ? artworkDisplayUrl(row) : null;
    if (!big) return;
    await new Promise(go => setTimeout(go, 600));       // not for every one passed on the way
    if (chosen !== pick) return;
    try {
      const file = await square(big);
      if (chosen !== pick) return;
      pick.file = file; epAvatarPicker.setFile(file);
    } catch (e) { /* no such file (an older artwork): the soft one stays */ }
  }
  // The middle of the picture, square. White behind it: a transparent PNG would
  // turn black in a JPEG.
  async function square(url) {
    const img = await loadImageEl(cdnUrl(url)), w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
    const canvas = el('canvas'), g = canvas.getContext('2d');
    canvas.width = canvas.height = SIZE;
    g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.9));
    if (!blob) throw new Error('could not encode the photo');
    return new File([blob], 'artwork.jpg', { type: 'image/jpeg' });
  }

  paint();
  return { press, stop, reset, large };
})();
