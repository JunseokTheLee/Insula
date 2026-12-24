// Mini.paint — the colours and the drawing the mini games share (2026-12-24;
// js/mini-core.js). No dependencies; loaded just before it.
//
//   lab(r, g, b) → [L, a, b] · css([L, a, b]) → 'rgb(…)' · far(p, q)  how different two of them are (ΔE)
//   pretty(lab)      the same colour as a toy: neither dark nor white, a little clearer
//   mix(lab, to, k)  between two
//   crop(img, W, H)  the part of a picture that fills W x H, cut evenly on both sides: { sx, sy, sw, sh, k }
//   grid(img, cols, rows, crop, raw)   its colours, one [L, a, b] per cell, row by row; pretty ones unless raw
//   palette(img, n, least)   n of its colours that can be told apart (ΔE of `least`), filled up with the site's own
//   fog(ctx, W, H, img, crop, { milk, bubbles })   steamed-up glass over it: its colours can only be guessed at
//   pops(size) → { add(text, x, y), draw(ctx, dt) }   words that come up over the board and are gone in a second
//   layer(board, W, H, { over, below, cls }) → { el, ctx, clear() }   a canvas on the board, `over` px larger on every
//                    side and `below` px longer; 0,0 is the board's corner. Pointers go through it
//   svg(box, body) → Image of an SVG drawn on a box x box grid · doll()  the cheering doll (460 x 460)
//   seeded(n) → () => 0…1   the same numbers for the same n, for everybody
"use strict";
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lab(r, g, b) {
    const f = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), h = v => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116), R = f(r), G = f(g), B = f(b);
    const x = h((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = h(R * 0.2126 + G * 0.7152 + B * 0.0722), z = h((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function css([L, a, b]) {
    const y = (L + 16) / 116, h = v => (v ** 3 > 0.008856 ? v ** 3 : (v - 16 / 116) / 7.787), X = h(a / 500 + y) * 0.95047, Y = h(y), Z = h(y - b / 200) * 1.08883;
    const f = v => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
    return `rgb(${f(X * 3.2406 - Y * 1.5372 - Z * 0.4986)},${f(-X * 0.9689 + Y * 1.8758 + Z * 0.0415)},${f(X * 0.0557 - Y * 0.204 + Z * 1.057)})`;
  }
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  const pretty = ([L, a, b]) => { const c = Math.hypot(a, b), k = c < 6 ? 1 : Math.max(1.12, Math.min(2.2, 24 / c)); return [Math.max(43, Math.min(87, L * 0.82 + 16)), a * k, b * k]; };

  function crop(img, W, H) { const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), sw = W / k, sh = H / k; return { sx: (img.naturalWidth - sw) / 2, sy: (img.naturalHeight - sh) / 2, sw, sh, k }; }
  const whole = img => ({ sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight });
  function grid(img, cols, rows, c = whole(img), raw = false) {
    // Halved step by step: a browser that only looks at four pixels per cell would pick up specks.
    let s = document.createElement('canvas'), w = Math.max(cols, Math.min(cols * 8, Math.round(c.sw))), h = Math.max(rows, Math.min(rows * 8, Math.round(c.sh))); s.width = w; s.height = h; s.getContext('2d').drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, w, h);
    while (w > cols || h > rows) { const nw = Math.max(cols, Math.ceil(w / 2)), nh = Math.max(rows, Math.ceil(h / 2)), n = document.createElement('canvas'); n.width = nw; n.height = nh; const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h, 0, 0, nw, nh); s = n; w = nw; h = nh; }
    const p = s.getContext('2d').getImageData(0, 0, cols, rows).data, out = []; for (let i = 0; i < p.length; i += 4) { const l = lab(p[i], p[i + 1], p[i + 2]); out.push(raw ? l : pretty(l)); }
    return out;
  }
  function palette(img, n, least = 31) {
    const bins = new Map();
    for (const l of grid(img, 36, 36)) { const k = l.map(v => Math.round(v / 13)).join(), o = bins.get(k) || { n: 0, s: [0, 0, 0] }; o.n++; l.forEach((v, j) => { o.s[j] += v; }); bins.set(k, o); }
    const all = [...bins.values()].map(o => ({ n: o.n, l: o.s.map(v => v / o.n) })), out = [], from = l => (out.length ? Math.min(...out.map(p => far(p, l))) : 60);
    while (out.length < n) { let best = null, most = 0; for (const o of all) { const m = from(o.l), z = o.n ** 0.45 * Math.min(m, 70); if (m >= least && z > most) { most = z; best = o.l; } } if (!best) break; out.push(best); }
    for (const l of [[82, 8, 52], [70, 42, 28], [84, -22, 14], [72, -10, -32], [70, 24, -34], [60, 2, 4]]) if (out.length < n && from(l) > least - 4) out.push(l);
    return out;
  }

  function fog(ctx, W, H, img, c, { milk = 0.76, bubbles = 0 } = {}) {
    const s = document.createElement('canvas'); s.width = 6; s.height = Math.max(5, Math.round(6 * H / W)); s.getContext('2d').drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, s.width, s.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s, 0, 0, W, H); ctx.fillStyle = `rgba(255,250,240,${milk})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < bubbles; i++) { ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 6 + Math.random() * 20, 0, 7); ctx.fill(); }
  }
  function pops(size = 46) {
    let list = [];
    return {
      add(s, x, y) { list.push({ s, x, y, t: 0 }); },
      draw(ctx, dt) {
        list = list.filter(w => {
          w.t += dt; const k = w.t / 0.9; if (k >= 1) return false; const z = calm ? 1 : Math.min(1, k * 6) * (1 + 0.15 * Math.sin(Math.min(1, k * 5) * Math.PI));
          ctx.save(); ctx.translate(w.x, w.y - k * 25); ctx.scale(z, z); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.font = `${size}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
          ctx.lineWidth = 11; ctx.strokeStyle = '#5a3f30'; ctx.strokeText(w.s, 0, 0); ctx.lineWidth = 5.5; ctx.strokeStyle = '#fffdf7'; ctx.strokeText(w.s, 0, 0); ctx.fillStyle = '#ff9b82'; ctx.fillText(w.s, 0, 0); ctx.restore(); return true;
        });
      },
    };
  }
  function layer(board, W, H, { over = 0, below = 0, cls = '' } = {}) {
    const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1), w = W + over * 2, h = H + over * 2 + below;
    c.className = cls; c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.cssText = `position:absolute;left:${-over}px;top:${-over}px;width:${w}px;height:${h}px;pointer-events:none;`; board.append(c);
    const ctx = c.getContext('2d'); ctx.scale(d, d); ctx.translate(over, over);
    return { el: c, ctx, clear() { ctx.clearRect(-over, -over, w, h); } };
  }
  function svg(box, body) { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="${box * 3}" height="${box * 3}">${body}</svg>`); return i; }
  let pic = null; const doll = () => { if (!pic) { pic = new Image(); pic.src = '/hall/play-cheer.webp?v=1'; } return pic; };
  function seeded(n) { let s = (Number(n) || 1) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  window.Mini = Object.assign(window.Mini || {}, { paint: { lab, css, far, mix, pretty, crop, whole, grid, palette, fog, pops, layer, svg, doll, seeded } });
})();
