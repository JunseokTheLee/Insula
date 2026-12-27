// SaveImage — a picture the site has made (a photo, my own character) goes into
// the phone's photos, or onto the computer (2026-12-27). Needs the i18n file;
// js/common.js (toast) and js/guest.js (Guest.app) are used if they are there.
// Styles: css/base.css (.save-image). It asks nothing of any server.
//
//   SaveImage.can() -> bool          this device can; asked at once, at any time. No: the button is not shown at all
//   await SaveImage.save(what, name, { title, alt }) -> 'saved' | 'shared' | 'closed' | 'failed'
//        what   a Blob, a <canvas>, a promise of one of them, or a function that makes one
//        name   the file's name without its ending: 'weavo-photo-20261227'
//        title, alt   words for the window below: its heading, and what the picture shows
//        To be called straight from the press. Never throws. Pressed again meanwhile: the same answer
//   await SaveImage.show(what, name, { title, alt }) -> the same
//        always with that window: the picture in it, and the button. For a picture that is not on the
//        screen yet; `what` may take its time
//   SaveImage.name('weavo-photo') -> 'weavo-photo-20261227-1530'      a name with the time in it, so that no file takes another's place
//   SaveImage.tell(result)           says how it went, in words that are true on this device (toast, and to
//                                    screen readers); nothing for 'closed'
//   SaveImage.hint() -> string       one line to put beside the button where a word on it helps (iPhone), or ''
//   SaveImage.polaroid({ picture, name, date }) -> canvas      1080 wide: white paper, the picture (of any
//        shape, whole), under it the name just as it comes, the date (a Date, or what new Date() reads, or
//        text) and a small Weavo. 1080 x 1290 for a square picture
//
//   For all: SaveImage.tell(await SaveImage.save(SaveImage.polaroid({ … }), SaveImage.name('weavo-photo')));
//
// WHICH WAY IT GOES
//   'app'     inside the Weavo app, if it says it can: window.WeavoAppBridge.features holds 'SAVE_IMAGE'. Then
//                 WeavoAppBridge.call('SAVE_IMAGE', { name, mime, data })      name with its ending, data: base64 without 'data:…,'
//                   -> { saved: true } | { saved: false, reason: 'denied' | 'failed' }
//             'denied': no permission for the photos. An app without it can neither save nor share a picture: can() is false
//             there, whatever its web view claims (an app that has not told iOS why it wants the photos is ended by it)
//   'share'   iPhone, iPad: the share sheet, where "Save Image" puts it into Photos. There is no straight way in Safari:
//             <a download> ends up among the Files. Only the file is handed over: with a text beside it WebKit drops the file
//   'file'    everywhere else <a download>. Chrome on Android hands a finished download to MediaStore.Downloads with its
//             type, where galleries find it; its share sheet has no "save". Whether a gallery lists that folder is up to
//             the gallery, so that is not promised
//   ''        inside other Android apps (KakaoTalk, Instagram …): their web view neither shares nor downloads a blob:
//
// THE PRESS. A share sheet opens only for a fresh press, and Safari forgets one soon. Whatever took too long gets a second
// press: the window with the picture. An iPhone sees that window the first time as well, and again after the sheet was closed
// without anything: it says what to press there, and the picture in it can be held down, which offers to save it too.
// A saved picture is not always reported by WebKit (bug 231995): the next touch of the page means that the sheet is gone.
"use strict";
window.SaveImage = window.SaveImage || (() => {
  const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA);
  const KNOWN = 'weavo.save.known', FRESH = 700, APP_WAITS = 90000, MAKING = 30000, QUALITY = 0.92;      // FRESH: ms a press counts where the browser does not say
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const known = on => { try { if (on === undefined) return localStorage.getItem(KNOWN) === '1'; if (on) localStorage.setItem(KNOWN, '1'); else localStorage.removeItem(KNOWN); } catch (e) { /* private mode */ } return false; };

  function sharing() {
    try { return !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'a.jpg', { type: 'image/jpeg' })] }); } catch (e) { return false; }
  }
  let shares = null;
  function way() {
    const app = window.WeavoAppBridge;
    if (app) return Array.isArray(app.features) && app.features.includes('SAVE_IMAGE') && typeof app.call === 'function' ? 'app' : '';
    if (/WeavoApp/.test(UA)) return '';                                   // the app, and its bridge has not come yet
    if (IOS) return (shares === null ? (shares = sharing()) : shares) ? 'share' : '';
    if (ANDROID && (/; wv\)/.test(UA) || (window.Guest && Guest.app))) return '';
    return 'download' in HTMLAnchorElement.prototype ? 'file' : '';
  }
  const can = () => !!way();
  const hint = () => (way() === 'share' ? tr('saveImageShareHint') : '');

  // ---------- the file ----------
  function dated(name) { const d = new Date(), two = n => String(n).padStart(2, '0'); return `${name}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`; }
  const written = new WeakMap();                  // polaroids whose letters are still on their way
  const within = (ms, p, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: no answer in ${ms} ms`)), ms); })]).finally(() => clearTimeout(t)); };
  async function fileOf(what, name) {
    let it = await (typeof what === 'function' ? what() : what);
    if (it instanceof HTMLCanvasElement) {
      const canvas = it; if (written.has(canvas)) await written.get(canvas);
      it = await new Promise(done => canvas.toBlob(done, 'image/jpeg', QUALITY));
    }
    if (!(it instanceof Blob) || !it.size) throw new Error('save image: no picture');
    const type = /^image\/(png|webp|jpeg)$/.test(it.type) ? it.type : 'image/jpeg';
    const plain = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().replace(/^\.+/, '').slice(0, 80) || 'weavo';
    return new File([it], `${plain}.${type === 'image/jpeg' ? 'jpg' : type.slice(6)}`, { type });
  }

  // ---------- handing it over ----------
  let why = '';                                   // of the last 'failed': 'denied', if it was that
  // -> one of the four, or 'late': the press does not count any more
  async function put(file) {
    const by = way(); why = '';
    if (by === 'app') {
      const data = await new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(file); });
      const a = await within(APP_WAITS, window.WeavoAppBridge.call('SAVE_IMAGE', { name: file.name, mime: file.type, data }), 'SAVE_IMAGE');
      if (a && a.saved === true) return 'saved';
      why = a && a.reason === 'denied' ? 'denied' : ''; return 'failed';
    }
    if (by === 'share') {
      let gone; const touched = new Promise(done => { gone = () => setTimeout(() => done('shared'), 400); addEventListener('pointerdown', gone, true); });
      try { return await Promise.race([navigator.share({ files: [file] }).then(() => 'shared'), touched]); }
      catch (e) {
        if (e.name === 'NotAllowedError') return 'late';
        if (e.name === 'AbortError' || e.name === 'InvalidStateError') return 'closed';      // (InvalidState: one is open already)
        throw e;
      } finally { removeEventListener('pointerdown', gone, true); }
    }
    if (by === 'file') {
      const a = make('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; a.hidden = true;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      return 'saved';
    }
    return 'failed';
  }
  const fresh = since => { const u = navigator.userActivation; return way() === 'app' || (u ? u.isActive : performance.now() - since < FRESH); };
  function done(result) { if (way() === 'share') { if (result === 'shared') known(true); else if (result === 'closed') known(false); } return result; }

  // ---------- saving ----------
  let now = null;                                 // what is going on
  const one = work => now || (now = work().catch(e => { console.error('save image error:', e); return 'failed'; }).finally(() => { now = null; }));
  const save = (what, name, words) => (can() ? one(async () => {
    const since = performance.now(); why = '';
    if (way() === 'share' && !known()) return done(await ask(what, name, words));
    const file = await within(MAKING, fileOf(what, name), 'save image'), result = fresh(since) ? await put(file) : 'late';
    return done(result === 'late' ? await ask(file, name, words) : result);
  }) : Promise.resolve('failed'));
  const show = (what, name, words) => (can() ? one(async () => { why = ''; return done(await ask(what, name, words)); }) : Promise.resolve('failed'));

  // The window: the picture, a word on what comes next, and the button — a press of its own.
  function ask(what, name, { title = '', alt = '' } = {}) {
    return new Promise(answer => {
      const box = make('div', 'modal-overlay save-image'), panel = make('div', 'modal-panel save-image-dialog'), head = make('h3', '', title || tr('saveImageTitle')), frame = make('div', 'save-image-frame'), say = make('p', 'save-image-say', tr('saveImageMaking'));
      const row = make('div', 'save-image-row'), yes = make('button', 'h-btn main'), no = make('button', 'h-btn', tr('hallClose')), icon = make('span', 'hi hi-save'), before = document.activeElement;
      head.id = 'saveImageTitle'; say.setAttribute('role', 'status'); icon.setAttribute('aria-hidden', 'true'); yes.append(icon, tr('saveImageButton')); yes.type = no.type = 'button'; yes.disabled = true;
      panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', head.id); panel.tabIndex = -1; frame.append(make('span', 'hi hi-camera'));
      row.append(yes, no); panel.append(head, frame, say, row); box.append(panel); document.body.append(box);
      let file = null, url = '', busy = false, over = false;
      function end(result) {
        if (over) return; over = true;
        removeEventListener('keydown', onKey, true); removeEventListener('popstate', leave);
        box.classList.remove('open'); setTimeout(() => { box.remove(); if (url) URL.revokeObjectURL(url); }, 300);
        if (before && before.isConnected && before !== document.body) before.focus({ preventScroll: true });
        answer(result);
      }
      const leave = () => end('closed');
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) leave(); return; }
        if (e.key !== 'Tab') return;
        const stops = [yes, no].filter(b => !b.disabled), i = stops.indexOf(document.activeElement); e.preventDefault(); e.stopImmediatePropagation();
        stops[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + stops.length) % stops.length].focus();
      }
      no.onclick = leave; box.addEventListener('click', e => { if (e.target === box) leave(); });
      yes.onclick = async () => {
        if (busy || !file) return; busy = true; yes.setAttribute('aria-busy', 'true');
        let r; try { r = await put(file); } catch (e) { console.error('save image error:', e); r = 'failed'; }
        busy = false; yes.removeAttribute('aria-busy'); if (over) return;
        if (r === 'saved' || r === 'shared') { end(r); return; }
        say.textContent = r === 'closed' ? tr('saveImageHold') : words(r === 'late' ? 'failed' : r);
      };
      addEventListener('keydown', onKey, true); addEventListener('popstate', leave);
      void box.offsetWidth; box.classList.add('open'); panel.focus({ preventScroll: true });
      within(MAKING, fileOf(what, name), 'save image').then(async f => {
        if (over) return; url = URL.createObjectURL(f); const im = make('img'); im.alt = alt; im.src = url; await im.decode(); if (over) return;
        file = f; frame.replaceChildren(im); say.textContent = hint() || tr('saveImageReady'); yes.disabled = false; if (document.activeElement === panel) yes.focus({ preventScroll: true });
      }).catch(e => { console.error('save image error:', e); if (over) return; frame.hidden = yes.hidden = true; yes.disabled = true; say.textContent = tr((e && e.say) || 'saveImageNoPicture'); });
    });
  }

  // ---------- how it went ----------
  function words(result) {
    if (result === 'saved') return tr(way() === 'app' ? 'saveImageInPhotos' : ANDROID ? 'saveImageOnPhone' : 'saveImageOnPc');
    return result === 'shared' ? tr('saveImageShared') : result === 'failed' ? tr(why === 'denied' ? 'saveImageDenied' : 'saveImageFailed') : '';
  }
  let live = null;
  function tell(result) {
    const text = words(result); if (!text) return;
    if (!live) { live = make('p', 'sr-only'); live.setAttribute('role', 'status'); document.body.append(live); }
    live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60);
    if (typeof toast === 'function' && document.getElementById('toast')) toast(text);
  }

  // ---------- a polaroid ----------
  const WIDE = 1080, EDGE = 60, FOOT = 270, INK = '#5a3f30', PALE = '#7a5a45';
  function polaroid({ picture, name = '', date = '' }) {
    const w = WIDE - 2 * EDGE, h = Math.round(w * Math.min(1.8, Math.max(0.5, picture.height / picture.width))), c = make('canvas'), g = c.getContext('2d'); c.width = WIDE; c.height = EDGE + h + FOOT;
    let day = ''; if (date) { const d = date instanceof Date ? date : new Date(date); day = isNaN(d) ? String(date) : d.toLocaleDateString(CURRENT_LANG === 'ko' ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }); }
    const font = size => `${size}px Jua, Pretendard, "Noto Sans KR", sans-serif`, called = String(name).replace(/\s+/g, ' ').trim();
    function draw() {
      g.fillStyle = '#fffefb'; g.fillRect(0, 0, c.width, c.height);
      const k = Math.min(w / picture.width, h / picture.height), pw = picture.width * k, ph = picture.height * k; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff1d6'; g.fillRect(EDGE, EDGE, w, h); g.drawImage(picture, EDGE + (w - pw) / 2, EDGE + (h - ph) / 2, pw, ph);
      g.strokeStyle = 'rgba(122,80,38,.16)'; g.lineWidth = 2; g.strokeRect(EDGE + 1, EDGE + 1, w - 2, h - 2);
      const top = EDGE + h; g.textBaseline = 'alphabetic'; g.fillStyle = INK; g.textAlign = 'left';
      let size = 74, text = called; g.font = font(size); while (size > 46 && g.measureText(text).width > w) g.font = font(size -= 2);
      if (g.measureText(text).width > w) { const letters = [...text]; while (letters.length > 1 && g.measureText(letters.join('') + '…').width > w) letters.pop(); text = letters.join('') + '…'; }
      g.fillText(text, EDGE + 4, top + 118); g.fillStyle = PALE; g.font = font(42); g.fillText(day, EDGE + 4, top + (called ? 196 : 130)); g.textAlign = 'right'; g.fillText('Weavo', WIDE - EDGE - 4, top + 196);
    }
    draw();
    // The round letters come in pieces, by the signs in the text: drawn once more when these have come.
    try { if (document.fonts && document.fonts.load) written.set(c, within(2500, document.fonts.load(font(74), called + day + 'Weavo…').then(f => { if (f.length) draw(); }), 'letters').catch(() => {})); } catch (e) { /* as it is, then */ }
    return c;
  }

  return { can, save, show, name: dated, tell, hint, polaroid };
})();
