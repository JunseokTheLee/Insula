// Hall.intro — the words on the wall of an artist's room that say whose room
// it is: the name and what the artist wrote about themselves, quietly, the
// way a gallery letters its first wall (2026-12-24).
// Needs hall-core.js, hall-data.js, common.js (tr). The page must offer the
// Pretendard typeface (css/base.css does).
//
// await Hall.intro.build({ THREE, artist, works, maxW, maxH }) -> { group, w, h, dispose() } or null
//   artist  { id, name, avatar } (room.artist); the words themselves come from
//           Hall.data.loadArtist(id)
//   works   how many artworks hang in this room
//   group   origin in the MIDDLE of the whole block, flat in the plane z = 0,
//           read from the +z side; place it a few millimetres off the wall
//   w, h    its real size in metres, at most maxW and maxH: for centring it and
//           for keeping other things clear of it
// await Hall.intro.foreword({ THREE, settings, maxW, maxH }) -> the same: the hall's own words, for the first main room
//           (2026-12-31): that its pictures are real artists' works, of artists with and without disabilities side by side,
//           and what happens to whoever stands before one. settings: the site options (is there a garden?).
// Never rejects. Nothing written: only the name and the number of works.
// Take it down with its own dispose(): Hall.dispose(group) alone would leave
// the texture behind (it is an alphaMap, not a map).
//
// HOW IT LOOKS. Vinyl lettering: one ink straight on the wall, no board, no
// frame, no shadow. Only size and space tell the parts apart — a large name, a
// short thin rule, the artist's words, a small count of the works.
//
// HOW IT IS DRAWN. The canvas holds only how much ink there is (white on
// black) and the material gives the colour, so the soft edges of the letters
// can never pick up a dark or pale outline from transparent texels, near or
// far. Emoji are printed in the same single ink, as a gallery would have to.
"use strict";
(function (H) {
  H.intro = { build, foreword };

  const INK = 0x523728;
  const FACE = "'Pretendard','Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const MAX_PX = 2048;         // the canvas never gets wider or taller than this
  const PX_PER_M = 860;        // sharp from about 1.5 m on a phone
  const PAD = 0.014;           // m; an empty rim, so that no letter touches the edge
  // Sizes in metres of the letters' em. The body starts large and steps down
  // when there is more to say, but never below what can be read from 3 m.
  const NAME = [0.27, 0.25, 0.23, 0.21, 0.19], NAME_ALONE = [0.33, 0.30, ...NAME];
  const BODY = [0.098, 0.090, 0.083];
  const BODY_FEW = [0.110, 0.104, ...BODY];      // the hall's own words are few, and for everybody
  const COUNT = 0.072, COUNT_ALONE = 0.092;
  const LEAD = 1.62;           // body line height, in em
  const MAX_CHARS = 1500, MAX_LINES = 60;   // of what was typed; far more than the wall can hold

  async function build({ THREE, artist, works = 0, maxW = 2.4, maxH = 2.2 } = {}) {
    if (!THREE || !artist) return null;
    try {
      const who = await atMost(H.data.loadArtist(artist.id), 5000);
      const name = clean(artist.name || (who && who.name)).replace(/\s+/g, ' ').trim();
      const bio = clean(who && who.bio);
      const count = works > 0 ? tr(works === 1 ? 'hallIntroWork' : 'hallIntroWorks', { n: works }) : '';
      if (!name && !bio) return null;
      await typeface(name, bio, count);
      return letter(THREE, name, bio, count, Math.max(0.6, maxW), Math.max(0.6, maxH));
    } catch (e) {
      console.error('hall intro error:', e);
      return null;
    }
  }
  async function foreword({ THREE, settings = {}, maxW = 2.1, maxH = 1.8 } = {}) {
    if (!THREE) return null;
    try {
      const title = tr('hallForewordTitle'); if (title === 'hallForewordTitle') return null;      // an older js/i18n file, just after an update
      const text = [tr('hallForewordReal'), tr('hallForewordTogether'), tr(settings.gardenEnabled === true ? 'hallForewordGarden' : 'hallForewordColour')].join('\n\n');
      await typeface(title, text);
      return letter(THREE, title, text, '', Math.max(0.6, maxW), Math.max(0.6, maxH), BODY_FEW);
    } catch (e) {
      console.error('hall foreword error:', e);
      return null;
    }
  }
  // Text on a canvas is drawn once: wait for the letters, but not for long.
  async function typeface(name, bio, count = '') {
    if (!document.fonts) return;
    await atMost(Promise.all([['700', name], ['400', bio], ['400', count]]
      .map(([weight, text]) => document.fonts.load(`${weight} 40px Pretendard`, text || 'Weavo'))), 2500);
  }
  // What the promise gives, or null when it fails or takes too long.
  function atMost(promise, ms) {
    return Promise.race([Promise.resolve(promise).catch(() => null), new Promise(r => setTimeout(r, ms, null))]);
  }

  // ---------- what was typed -> what can be lettered ----------
  // Anyone can type anything into a profile. Characters that are invisible,
  // turn the reading direction round or pile marks on one letter are dropped.
  function clean(text) {
    let s = String(text || '').slice(0, MAX_CHARS * 4);
    s = (s.normalize ? s.normalize('NFC') : s)          // Hangul typed on a Mac may arrive in separate jamo
      .replace(/\r\n?|[\u2028\u2029\u0085\v\f]/g, '\n')
      .replace(/[\t\u00a0\u115f\u1160\u2000-\u200a\u202f\u205f\u2800\u3000\u3164\uffa0]/g, ' ')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffc]/g, '')
      .replace(/[\p{Cs}\p{Co}]/gu, '')
      .replace(/(\p{M}{3})\p{M}+/gu, '$1')
      .replace(/https?:\/\/(?:www\.)?([^\s?#]*[^\s?#/])[^\s]*/gi, '$1');   // an address, as it would be printed
    return Array.from(s).slice(0, MAX_CHARS).join('').trim();
  }
  // Lines as the artist broke them: [{ text, lead, gap }].
  //   lead  the year or the bullet that opens an entry of a list; the lines
  //         that follow stand clear of it
  //   gap   the space above, in em
  function paragraphs(bio) {
    const list = [];
    let blank = false;
    for (const raw of bio.split('\n').slice(0, MAX_LINES)) {
      const text = raw.replace(/ +/g, ' ').trim();
      if (!text) { blank = true; continue; }
      const m = /^((?:[-–—•·∙▪*]|(?:19|20)\d\d(?:\s?[.\-–~/]\s?\d{1,4})*[.년]?(?=\s)))\s*(?=\S)/.exec(text);
      list.push({ text, lead: m ? m[0] : '', gap: !list.length ? 0 : blank ? 0.72 : 0.26 });
      blank = false;
    }
    if (list.filter(p => p.lead).length < 2) for (const p of list) p.lead = '';
    return list;
  }

  // ---------- setting lines ----------
  const EMOJI = /(?:\p{RI}{2}|[0-9#*]\ufe0f?\u20e3|(?![©®™])\p{Extended_Pictographic}[\ufe0f\p{EMod}]*(?:\u200d\p{Extended_Pictographic}[\ufe0f\p{EMod}]*)*)/gu;
  const segmenter = window.Intl && Intl.Segmenter ? new Intl.Segmenter() : null;
  const letters = word => (segmenter ? Array.from(segmenter.segment(word), s => s.segment) : Array.from(word));

  // A pen of one weight and size: measures and draws in canvas pixels.
  function pen(g, weight, px, spacing = 0) {
    const font = `${weight} ${px}px ${FACE}`;
    const use = () => { g.font = font; if ('letterSpacing' in g) g.letterSpacing = (spacing * px).toFixed(2) + 'px'; };
    return {
      px,
      width(text) { use(); return g.measureText(text).width; },
      draw(text, x, y, ink = 1) {
        use();
        g.globalAlpha = ink;
        g.direction = /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(text) ? 'rtl' : 'ltr';
        let at = 0;
        const plain = t => { if (t) { g.fillText(t, x, y); x += g.measureText(t).width; } };
        for (const m of text.matchAll(EMOJI)) {
          plain(text.slice(at, m.index));
          const w = g.measureText(m[0]).width;
          stampEmoji(g, m[0], x, y, w, px);
          x += w; at = m.index + m[0].length;
        }
        plain(text.slice(at));
        g.globalAlpha = 1;
      },
    };
  }
  // An emoji in the wall's one ink: the darker its colours, the more ink.
  function stampEmoji(g, emoji, x, y, w, px) {
    const pad = Math.ceil(px * 0.2), c = H.util.canvas(Math.max(1, Math.ceil(w)) + pad * 2, Math.ceil(px * 1.6));
    const k = c.getContext('2d', { willReadFrequently: true });
    k.font = g.font; k.textBaseline = 'alphabetic'; k.fillStyle = '#000';
    k.fillText(emoji, pad, Math.round(px * 1.15));
    const image = k.getImageData(0, 0, c.width, c.height), d = image.data;
    const light = i => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    let lo = 1, hi = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const v = light(i); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const span = Math.max(0.35, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] *= 1 - 0.8 * Math.max(0, Math.min(1, (light(i) - lo) / span));
      d[i] = d[i + 1] = d[i + 2] = 255;
    }
    k.putImageData(image, 0, 0);
    g.drawImage(c, Math.round(x) - pad, Math.round(y) - Math.round(px * 1.15));
  }

  // Breaks a paragraph at its spaces (Korean words stay whole); Chinese and
  // Japanese, which have none, between characters; a word longer than the line
  // wherever it must; a zero-width space is one more place to break. Stops once there are more than `limit` lines.
  function wrap(p, text, width, limit) {
    const words = [];
    for (const word of text.split(' ')) {
      const parts = word.match(/[\u3040-\u30ff\u3400-\u9fff][、。，．！？」』）】》ー]*|[^\u3040-\u30ff\u3400-\u9fff\u200b]+/g) || [];
      parts.forEach((part, i) => words.push({ part, space: i === 0 }));
    }
    const lines = [];
    let line = '';
    for (const { part, space } of words) {
      const longer = line + (line && space ? ' ' : '') + part;
      if (p.width(longer) <= width) { line = longer; continue; }
      if (line) lines.push(line);
      line = part;
      if (p.width(part) > width) {
        line = '';
        for (const ch of letters(part)) {
          if (line && p.width(line + ch) > width) { lines.push(line); line = ''; if (lines.length > limit) return lines; }
          line += ch;
        }
      }
      if (lines.length > limit) return lines;
    }
    if (line) lines.push(line);
    return lines;
  }
  // The same number of lines, but no single short word left on the last one.
  function wrapEvenly(p, text, width, limit) {
    let lines = wrap(p, text, width, limit);
    if (lines.length < 2 || lines.length > limit || p.width(lines[lines.length - 1]) > width * 0.3) return lines;
    for (let k = 0.95; k > 0.6; k -= 0.05) {
      const tighter = wrap(p, text, width * k, limit);
      if (tighter.length > lines.length) break;
      lines = tighter;
      if (p.width(lines[lines.length - 1]) > width * 0.3) break;
    }
    return lines;
  }
  // `line` ending in an ellipsis, within the width.
  function trail(p, line, width) {
    const end = s => s.replace(/[\s,.·:;—–\-…]+$/u, '') + '…';
    while (line && p.width(end(line)) > width) {
      const cut = line.lastIndexOf(' ');
      line = cut > line.length * 0.5 ? line.slice(0, cut) : letters(line).slice(0, -1).join('');
    }
    return end(line);
  }

  // The body in `p`: rows of { text, x, y (baseline) }, their height, and
  // whether everything fitted.
  function setBody(p, list, width, height) {
    const lead = p.px * LEAD, rows = [], limit = Math.ceil(height / lead) + 1;
    let y = 0;
    for (const para of list) {
      // every digit measured as a 0, so that the entries of a list line up
      const hang = para.lead ? p.width(para.lead.trimEnd().replace(/\d/g, '0')) + p.width(' ') * (/\d/.test(para.lead) ? 1.6 : 1.2) : 0;
      const lines = wrapEvenly(p, para.text.slice(para.lead.length), width - hang, limit);
      y += para.gap * p.px;
      for (let i = 0; i < lines.length; i++) {
        if (y + lead > height + p.px * (LEAD - 1.05)) {
          const last = rows[rows.length - 1];
          if (last) last.text = trail(p, last.text, width - last.x);
          return { rows, height: rows.length ? last.y + p.px * 0.2 : 0, whole: false };
        }
        const row = { text: lines[i], x: hang, y: y + p.px * 0.86 };
        if (!i && hang) row.lead = para.lead.trimEnd();
        rows.push(row);
        y += lead;
      }
    }
    return { rows, height: y - lead + p.px * 1.06, whole: true };
  }

  // ---------- the wall ----------
  function letter(THREE, name, bio, count, maxW, maxH, sizes = BODY) {
    const scale = Math.min(PX_PER_M, MAX_PX / maxW, MAX_PX / maxH);   // canvas pixels per metre
    const width = Math.floor((maxW - PAD * 2) * scale), height = Math.floor((maxH - PAD * 2) * scale);
    const probe = H.util.canvas(1, 1).getContext('2d');
    const list = paragraphs(bio);

    // The name: as large as its length allows, on two lines at the very most (three on /en).
    let np, names = [];
    if (name) {
      for (const m of list.length ? NAME : NAME_ALONE) {
        np = pen(probe, 700, m * scale, -0.02);
        if (np.width(name) <= width) { names = [name]; break; }
      }
      if (!names.length) {
        let most = 2; names = wrap(np, name, width, most);
        // An English name may have 50 letters, too many for two lines: it gets a third, and may part at its hyphens.
        if (names.length > most && window.CURRENT_LANG === 'en') { most = 3; names = wrap(np, name.replace(/-(?=\S)/g, '-\u200b'), width, most); }
        if (names.length > most) names = [...names.slice(0, most - 1), trail(np, names[most - 1] + '…', width)];
      }
    }
    const nameLead = np ? np.px * 1.22 : 0;
    const nameH = names.length ? np.px * 0.98 + nameLead * (names.length - 1) : 0;
    const ruleY = nameH + (names.length ? (list.length ? 0.125 : 0.15) * scale : 0);
    const ruleW = 0.3 * scale, ruleH = Math.max(3, 0.006 * scale);
    const bodyY = names.length ? ruleY + ruleH + 0.135 * scale : 0;

    // The count goes in only where there is room for it under everything else.
    let body = null, bp = null, cp = count ? pen(probe, 400, (list.length ? COUNT : COUNT_ALONE) * scale, 0.01) : null;
    if (list.length) {
      const room = height - bodyY - (cp ? 0.15 * scale + cp.px : 0);
      for (const m of sizes) {
        bp = pen(probe, 400, m * scale, -0.012);
        body = setBody(bp, list, width, room);
        if (body.whole) break;
      }
      if (!body.rows.length) body = null;
    }
    const countY = body ? bodyY + body.height + 0.15 * scale : bodyY;
    const bottom = cp ? countY + cp.px : body ? bodyY + body.height : ruleY + ruleH;

    // How wide it really came out.
    let wide = names.length ? ruleW : 0;
    for (const t of names) wide = Math.max(wide, np.width(t));
    if (body) for (const r of body.rows) wide = Math.max(wide, r.x + bp.width(r.text));
    if (cp) wide = Math.max(wide, cp.width(count));

    const pad = Math.round(PAD * scale);
    const c = H.util.canvas(Math.min(MAX_PX, Math.ceil(Math.min(wide, width)) + pad * 2), Math.min(MAX_PX, Math.ceil(Math.min(bottom, height)) + pad * 2));
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.translate(pad, pad);
    // Large letters carry their own margin; pulling them out by it lines the
    // name up with the small text by eye.
    names.forEach((t, i) => pen(g, 700, np.px, -0.02).draw(t, -np.px * 0.035, np.px * 0.86 + nameLead * i));
    if (names.length) g.fillRect(0, Math.round(ruleY), Math.round(ruleW), Math.round(ruleH));
    if (body) {
      const p = pen(g, 400, bp.px, -0.012);
      for (const r of body.rows) {
        if (r.lead) p.draw(r.lead, 0, bodyY + r.y);
        p.draw(r.text, r.x, bodyY + r.y);
      }
    }
    if (cp) pen(g, 400, cp.px, 0.01).draw(count, 0, countY + cp.px * 0.84, 0.92);

    const ink = new THREE.CanvasTexture(c);
    ink.anisotropy = 8;          // three.js lowers it to what the device can do
    ink.generateMipmaps = true; ink.minFilter = THREE.LinearMipmapLinearFilter;
    const material = new THREE.MeshBasicMaterial({ color: INK, alphaMap: ink, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    const w = c.width / scale, h = c.height / scale;
    const group = new THREE.Group();
    group.name = 'intro';
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), material));
    return { group, w, h, dispose() { ink.dispose(); H.dispose(group); } };
  }
})(window.Hall);
