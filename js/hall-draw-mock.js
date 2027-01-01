// The database of the drawings, played in memory: local development only, loaded by js/hall-mock.js for /ko/hall?mock and never on the real site. The rules
// are those of supabase/updates/0142_drawings.sql, the agreement is js/hall-draw-plan.js.
//   ?mock&draw        drawings, and six finished ones of mine; =N so many (=0 none yet), made up, the same every time. Also on with &gallery or &room=gallery
//   &draft            one has been begun and lies on my easel
//   &gallery=N        so many are shown in the gallery (18 without it; 0 none, 60 is three rooms), two of them mine if I have that many
//   &room=gallery     begins there (js/hall-draw.js)
//   &nodraw           both options off, as before 0142; &nogallery: only the gallery is off
//   &drawlost         every second answer gets lost; what was asked has been done all the same
//   &drawfull         I have as many as one may keep, and show as many as one may
//   &drawhidden       the newest of mine is being looked at; =stays: an admin has decided that it stays hidden
//   &drawblocked      I may draw and keep, but not show
//   &guest            the gallery and the walls of open ateliers can be looked at, nothing else
// In the ateliers of the strollers one or a few of their drawings hang (js/hall-atelier-mock.js says whose may be entered); in mine two, with two or more.
// On the page's console: Hall.mockDraw.asked every request there has been · .picture(n) → the strokes of the nth made-up drawing · .exhibit('bot-0') somebody shows a new one ·
// .hide(id) as if others had reported it · .lose(n) the next n answers get lost · .full(part) → strokes that fill so much of a sheet (0 … 1)
"use strict";
(function (H) {
  const P = H.drawPlan; if (!P) return;

  // ==================== pictures, as somebody with a finger might draw them ====================
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), clip = (v, hi) => Math.min(hi, Math.max(0, Math.round(v)));
  // A hand: r is its random numbers, out the strokes.
  function hand(r) {
    const out = [], near = (a, b) => a + r() * (b - a);
    const put = (tool, color, width, pts) => { const points = pts.slice(0, P.POINTS_STROKE).map(([x, y, p = 9]) => [clip(x, P.SIDE - 1), clip(y, P.SIDE - 1), clip(p, 15)]); if (points.length) out.push({ tool, color: hex(color), width: Math.min(P.MAX_WIDTH, Math.max(1, Math.round(width))), points }); };
    // Through these places, smoothly (Catmull-Rom), a little unsteady; lighter at both ends.
    function way(l, { shake = 1.6, step = 9 } = {}) {
      if (l.length < 2) return l.map(p => [...p, 10]); const at = i => l[Math.min(l.length - 1, Math.max(0, i))], pts = [], a = r() * 9, b = r() * 9;
      for (let i = 0; i < l.length - 1; i++) {
        const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
        for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, c = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t); pts.push([c(0), c(1)]); }
      }
      const m = pts.length - 1; return pts.map(([x, y], i) => [x + Math.sin(i * 0.31 + a) * shake, y + Math.sin(i * 0.23 + b) * shake, 4 + 8 * Math.min(1, 5 * i / (m || 1), 5 * (m - i) / (m || 1) + 0.15) + Math.sin(i * 0.17 + a) * 1.5]);
    }
    const line = (tool, color, width, l, o) => put(tool, color, width, way(l, o));
    const ring = (cx, cy, rx, ry = rx, { from = 0, to = 1, n = 14, lumps = 0.02, turn = 0 } = {}) => { const a = r() * 9; return Array.from({ length: n + 1 }, (_, i) => { const t = (from + (to - from) * i / n) * Math.PI * 2, k = 1 + lumps * Math.sin(t * 3 + a), x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k; return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn)]; }); };
    // Coloured in, to and fro, inside the outline of these places. lean: the way the hand goes, in radians.
    function fill(tool, color, width, shape, { gap = 0.62, lean = -0.5, inset = 0.4 } = {}) {
      const c = Math.cos(-lean), s = Math.sin(-lean), q = shape.map(([x, y]) => [x * c - y * s, x * s + y * c]), ys = q.map(p => p[1]), lo = Math.min(...ys) + width * inset, hi = Math.max(...ys) - width * inset; let run = [], flip = false;
      const back = ([x, y]) => [x * c + y * s, -x * s + y * c], end = () => { if (run.length > 1) line(tool, color, width, run, { shake: width * 0.05, step: 14 }); else if (run.length) put(tool, color, width, [[...run[0], 9]]); run = []; };
      for (let y = lo; y <= hi + 0.1; y += width * gap) {
        const xs = []; q.forEach(([x0, y0], i) => { const [x1, y1] = q[(i + 1) % q.length]; if ((y0 <= y) !== (y1 <= y)) xs.push(x0 + (x1 - x0) * (y - y0) / (y1 - y0)); }); xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const a = xs[i] + width * inset, b = xs[i + 1] - width * inset; if (b - a < 1) { if (xs.length > 2) end(); continue; }
          const l = [[a + near(-3, 3), y], [(a + b) / 2, y + near(-3, 3)], [b + near(-3, 3), y]]; if (flip) l.reverse(); flip = !flip; if (xs.length > 2) { end(); } run.push(...l.map(back)); if (xs.length > 2 || run.length > 240) end();
        }
      }
      end();
    }
    const dot = (tool, color, width, x, y, p = 12) => put(tool, color, width, [[x, y, p], [x + 2, y + 1, p], [x, y + 2, p]]);
    return { out, near, put, line, ring, fill, dot, any: l => l[Math.floor(r() * l.length)] };
  }
  const INK = '#3f332c', leafs = ['#8cc26a', '#3f9468', '#6fae7f'], warm = ['#e9574f', '#f58a6b', '#ffb84d', '#f29fc0', '#9a7fd1'];
  const PICTURES = [
    function sea({ near, line, ring, fill, dot, any }) {
      const sky = any(['#bfe3ee', '#ffd9b8', '#f9c9cf']), sun = near(250, 780), top = near(470, 520);
      fill('water', sky, 150, [[20, 20], [1004, 20], [1004, top], [20, top]], { lean: near(-0.1, 0.1) });
      fill('crayon', '#ffb84d', 30, ring(sun, near(190, 260), 82)); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; line('crayon', '#ffb84d', 14, [[sun + Math.cos(a) * 112, 225 + Math.sin(a) * 112], [sun + Math.cos(a) * near(145, 165), 225 + Math.sin(a) * 155]]); }
      const hill = near(560, 720); fill('brush', '#6fae9f', 44, [[hill - 330, top], [hill - 150, top - 84], [hill - 30, top - 128], [hill + 60, top - 122], [hill + 190, top - 60], [hill + 300, top]], { lean: 0.15 });
      for (const [c, y] of [['#8fd6cf', top + 10], ['#4f9fd8', top + 170], ['#3e5fae', top + 330]]) fill('water', c, 130, [[10, y], [1014, y], [1014, y + 200], [10, y + 200]], { lean: near(-0.06, 0.06) });
      for (let i = 0; i < 15; i++) { const x = near(60, 850), y = near(top + 50, 980), w = near(40, 90); line('brush', '#fff7ea', near(6, 12), [[x, y], [x + w * 0.5, y - 13], [x + w, y], [x + w * 1.5, y - 12], [x + w * 2, y]]); }
      const b = near(200, 420), y = top + near(70, 130); fill('brush', '#8a6a52', 24, [[b - 95, y], [b + 105, y], [b + 66, y + 54], [b - 62, y + 54]], { lean: 0 }); line('pencil', INK, 9, [[b, y], [b + 2, y - 190]]);
      fill('crayon', any(warm), 26, [[b + 12, y - 184], [b + 96, y - 28], [b + 12, y - 24]]); fill('crayon', '#fff7ea', 24, [[b - 10, y - 160], [b - 10, y - 26], [b - 72, y - 30]]); line('pencil', INK, 6, [[b + 10, y - 186], [b + 98, y - 26], [b + 10, y - 22], [b + 10, y - 186]]);
      for (let i = 0; i < 4; i++) { const x = near(120, 860), v = near(90, 330); line('pencil', INK, 7, [[x - 34, v - 12], [x - 16, v - 22], [x, v], [x + 18, v - 24], [x + 38, v - 10]]); }
    },
    function cat({ near, line, ring, fill, dot, any }) {
      const fur = any(['#ffb84d', '#c98d5e', '#8a6a52', '#d9d2c9']), stripe = { '#ffb84d': '#e07f3a', '#c98d5e': '#8a6a52', '#8a6a52': '#5f4636', '#d9d2c9': '#a59c92' }[fur], x = near(470, 540);
      fill('water', any(['#ffdf6b', '#f9c9cf', '#8fd6cf', '#cfe8b8']), 160, [[20, 20], [1004, 20], [1004, 1004], [20, 1004]], { lean: 0.5 }); fill('crayon', any(['#f29fc0', '#9a7fd1', '#6fae7f']), 54, ring(x, 880, 400, 92), { lean: 0 });
      const body = [[x - 190, 880], [x - 210, 740], [x - 150, 590], [x - 60, 520], [x + 70, 520], [x + 160, 600], [x + 215, 750], [x + 195, 880]];
      line('brush', fur, 56, [[x + 180, 850], [x + 330, 840], [x + 380, 730], [x + 320, 640], [x + 350, 570]]); fill('brush', fur, 48, body, { lean: 1.3 });
      fill('brush', fur, 48, ring(x, 400, 205, 172)); for (const k of [-1, 1]) { fill('brush', fur, 30, [[x + k * 190, 350], [x + k * 178, 180], [x + k * 60, 262]]); fill('crayon', '#f29fc0', 18, [[x + k * 165, 305], [x + k * 160, 222], [x + k * 100, 268]]); }
      for (let i = -1; i < 2; i++) line('brush', stripe, 16, [[x + i * 42, 244], [x + i * 36, 300 - Math.abs(i) * 14]]); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) line('brush', stripe, 15, [[x + k * (196 - i * 2), 640 + i * 68], [x + k * 120, 652 + i * 66]]);
      fill('crayon', '#fff7ea', 34, ring(x, 742, 92, 116)); for (const k of [-1, 1]) { fill('crayon', '#fff7ea', 26, ring(x + k * 78, 874, 54, 30)); dot('brush', INK, 40, x + k * 78, 396, 15); dot('pencil', '#fff7ea', 11, x + k * 78 + 8, 386, 15); dot('crayon', '#f58a6b', 56, x + k * 136, 458, 7); for (let i = 0; i < 3; i++) line('pencil', INK, 5, [[x + k * 120, 440 + i * 18], [x + k * 240, 418 + i * 30]]); }
      fill('crayon', '#f58a6b', 13, [[x - 18, 436], [x + 18, 436], [x, 456]]); line('pencil', INK, 7, [[x - 44, 474], [x - 20, 488], [x, 462], [x + 20, 488], [x + 44, 474]]);
    },
    function flowers({ near, line, ring, fill, dot, any }) {
      fill('water', any(['#fff0c9', '#d9efe9', '#f6dfe6']), 160, [[20, 20], [1004, 20], [1004, 760], [20, 760]], { lean: 0.3 }); fill('crayon', any(['#c98d5e', '#9fc7c2', '#d8b4cc']), 60, [[10, 770], [1014, 770], [1014, 1010], [10, 1010]], { lean: 0.04 });
      const heads = [[300, 330], [430, 200], [585, 245], [720, 345], [510, 395]].map(([x, y]) => [x + near(-28, 28), y + near(-28, 28)]);
      for (const [x, y] of heads) { const g = any(leafs); line('brush', g, 17, [[x, y + 30], [(x + 512) / 2 + near(-20, 20), (y + 620) / 2], [512 + (x - 512) * 0.18, 640]]); const mx = (x + 512) / 2, my = (y + 620) / 2; fill('brush', any(leafs), 20, [[mx, my], [mx + 52, my - 54], [mx + 92, my - 34], [mx + 54, my + 6]]); }
      for (const [x, y] of heads) {
        const c = any(warm); if (near(0, 1) < 0.5) { const a0 = near(0, 1); for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * 6.28; fill('brush', c, 26, ring(x + Math.cos(a) * 54, y + Math.sin(a) * 54, 40, 27, { turn: a })); } fill('crayon', '#ffdf6b', 20, ring(x, y, 30)); line('pencil', INK, 5, ring(x, y, 31)); }
        else { fill('brush', c, 30, [[x - 62, y - 50], [x - 30, y - 22], [x, y - 72], [x + 30, y - 22], [x + 62, y - 50], [x + 54, y + 34], [x, y + 64], [x - 54, y + 34]]); line('pencil', INK, 6, [[x - 62, y - 50], [x - 30, y - 22], [x, y - 72], [x + 30, y - 22], [x + 62, y - 50], [x + 54, y + 34], [x, y + 64], [x - 54, y + 34], [x - 62, y - 50]]); }
      }
      const pot = any(['#4f9fd8', '#e9574f', '#3f9468', '#9a7fd1']), vase = [[420, 610], [604, 610], [576, 668], [650, 780], [606, 900], [420, 900], [374, 780], [448, 668]]; fill('brush', pot, 44, vase, { lean: 0.1 }); line('pencil', INK, 9, [...vase, vase[0]]);
      for (let i = 0; i < 5; i++) dot('crayon', '#fff7ea', 30, 420 + i * 46, 800 + (i % 2) * 24, 13); line('crayon', '#fff7ea', 15, [[450, 690], [512, 702], [574, 690]]);
    },
    function house({ near, line, ring, fill, dot, any }) {
      fill('water', '#bfe3ee', 160, [[20, 20], [1004, 20], [1004, 640], [20, 640]], { lean: -0.1 }); for (const [x, y] of [[near(140, 260), near(110, 180)], [near(620, 820), near(90, 150)]]) for (const [a, b, s] of [[-64, 12, 50], [0, -14, 66], [68, 12, 52]]) fill('crayon', '#fff7ea', 40, ring(x + a, y + b, s, s * 0.74), { lean: 0.2 });
      fill('brush', '#8cc26a', 60, [[10, 650], [300, 590], [620, 600], [1014, 660], [1014, 1012], [10, 1012]], { lean: 0.05 }); const x = near(390, 500), wall = any(['#fff7ea', '#ffe0a8', '#f9c9cf']), roof = any(['#e9574f', '#3e5fae', '#3f9468', '#f58a6b']);
      fill('crayon', wall, 44, [[x - 190, 430], [x + 190, 430], [x + 190, 740], [x - 190, 740]], { lean: 1.5 }); line('pencil', INK, 9, [[x - 190, 430], [x - 192, 740], [x + 190, 742], [x + 190, 430]], { shake: 2.4 }); fill('brush', roof, 42, [[x - 250, 440], [x, 236], [x + 250, 440]], { lean: -0.7 }); line('pencil', INK, 10, [[x - 250, 440], [x, 236], [x + 250, 440], [x - 250, 440]], { shake: 2 });
      fill('brush', '#8a6a52', 30, [[x - 40, 742], [x - 40, 600], [x, 574], [x + 40, 600], [x + 40, 742]], { lean: 1.5 }); dot('pencil', '#ffdf6b', 16, x + 22, 670, 15); for (const k of [-1, 1]) { const q = [[x + k * 122 - 40, 500], [x + k * 122 + 40, 500], [x + k * 122 + 40, 584], [x + k * 122 - 40, 584]]; fill('crayon', '#ffdf6b', 28, q, { lean: 0 }); line('pencil', INK, 7, [...q, q[0]], { shake: 1 }); line('pencil', INK, 5, [[x + k * 122, 500], [x + k * 122, 584]]); line('pencil', INK, 5, [[x + k * 122 - 40, 542], [x + k * 122 + 40, 542]]); }
      line('brush', '#f3c9a2', 56, [[x, 760], [x + 30, 830], [x - 30, 900], [x + 40, 1000]]); const t = near(800, 870); line('brush', '#8a6a52', 42, [[t, 780], [t + 4, 560]]); for (const [a, b, s] of [[-70, 30, 82], [66, 34, 84], [0, -52, 98]]) fill('brush', any(leafs), 44, ring(t + a, 470 + b, s, s, { lumps: 0.06 })); for (let i = 0; i < 7; i++) dot('crayon', '#e9574f', 30, t + near(-110, 110), 470 + near(-90, 70), 14);
      for (let i = 0; i < 14; i++) { const a = near(40, 980), b = near(800, 980); line('pencil', '#3f9468', 8, [[a, b + 30], [a + 3, b]]); dot('crayon', any(warm), 28, a + 3, b - 8, 14); }
    },
    function night({ near, line, ring, fill, dot, any }) {
      for (const [c, y, h] of [['#3e5fae', 20, 300], ['#5b63b5', 250, 300], ['#9a7fd1', 470, 260], ['#f29fc0', 640, 170]]) fill('brush', c, 56, [[10, y], [1014, y], [1014, y + h], [10, y + h]], { lean: near(-0.08, 0.08), gap: 0.55 });
      const mx = near(230, 770), my = near(190, 300); fill('crayon', '#ffdf6b', 40, ring(mx, my, 112)); for (const [a, b, s] of [[-34, -20, 20], [30, 30, 27], [22, -46, 15]]) fill('crayon', '#ffb84d', 16, ring(mx + a, my + b, s)); line('pencil', '#fff7ea', 9, ring(mx, my, 142, 142, { from: near(0, 0.4), to: 0.95 }));
      for (let i = 0; i < 30; i++) { const x = near(40, 984), y = near(40, 620); if (Math.hypot(x - mx, y - my) < 180) continue; if (i % 4) dot('pencil', '#fff7ea', near(7, 14), x, y, 15); else { const s = near(16, 28); line('pencil', '#ffdf6b', 7, [[x - s, y], [x + s, y]], { shake: 0.5 }); line('pencil', '#ffdf6b', 7, [[x, y - s], [x, y + s]], { shake: 0.5 }); } }
      fill('brush', '#3f5a52', 58, [[10, 830], [230, 720], [470, 800], [700, 700], [1014, 820], [1014, 1012], [10, 1012]], { lean: 0.1 }); for (let i = 0; i < 6; i++) { const x = 90 + i * 168 + near(-40, 40), y = near(770, 850), h = near(120, 190); for (let k = 0; k < 3; k++) fill('brush', '#274138', 26, [[x - 62 + k * 15, y - k * h * 0.28], [x + 62 - k * 15, y - k * h * 0.28], [x, y - h * 0.5 - k * h * 0.28]], { lean: 0 }); }
      const c = near(420, 560); fill('crayon', '#c98d5e', 24, [[c - 60, 900], [c, 830], [c + 60, 900]]); fill('crayon', '#ffdf6b', 16, [[c - 16, 900], [c, 862], [c + 16, 900]]);
    },
    function whale({ near, line, ring, fill, dot, any }) {
      fill('water', '#8fd6cf', 160, [[10, 10], [1014, 10], [1014, 1014], [10, 1014]], { lean: 0.1 }); for (let i = 0; i < 5; i++) { const y = 110 + i * 190 + near(-30, 30); line('water', '#4f9fd8', 46, [[20, y], [270, y - 46], [520, y + 30], [770, y - 40], [1004, y + 10]]); }
      const c = any(['#3e5fae', '#4f7fb8', '#6a6fb8']), body = [[150, 560], [190, 420], [350, 330], [560, 340], [720, 440], [820, 540], [770, 640], [590, 710], [350, 700], [200, 650]]; fill('brush', c, 54, body, { lean: 0.2 }); fill('brush', c, 34, [[780, 560], [900, 420], [985, 400], [930, 510], [985, 610], [890, 600], [790, 610]]); fill('crayon', '#fff7ea', 38, [[190, 610], [400, 640], [600, 645], [700, 640], [580, 706], [350, 698], [220, 652]], { lean: 0.05 });
      for (let i = 0; i < 6; i++) line('pencil', c, 7, [[250 + i * 62, 645 + (i % 2) * 4], [262 + i * 62, 688]]); dot('brush', INK, 34, 290, 530, 15); dot('pencil', '#fff7ea', 10, 297, 521, 15); line('pencil', INK, 9, [[186, 590], [240, 612], [300, 600]]); dot('crayon', '#f29fc0', 52, 340, 586, 7); fill('brush', c, 30, [[440, 640], [540, 640], [560, 760], [490, 780]]);
      for (const k of [-1, 1]) line('brush', '#fff7ea', 18, [[420, 322], [420 + k * 8, 230], [420 + k * 66, 170], [420 + k * 116, 206]]); for (let i = 0; i < 13; i++) { const s = near(10, 28); line('pencil', '#fff7ea', 7, ring(near(60, 960), near(60, 940), s)); }
      for (let i = 0; i < 3; i++) { const x = near(120, 840), y = near(800, 930), f = any(warm); fill('crayon', f, 22, ring(x, y, 48, 27)); fill('crayon', f, 18, [[x + 40, y], [x + 86, y - 28], [x + 86, y + 28]]); dot('pencil', INK, 11, x - 24, y - 6, 15); }
    },
    function tangerines({ near, line, ring, fill, dot, any }) {
      fill('water', any(['#fff0c9', '#dbeccb', '#d9e7f3']), 170, [[10, 10], [1014, 10], [1014, 1014], [10, 1014]], { lean: -0.4 }); fill('crayon', '#c98d5e', 46, [[150, 640], [874, 640], [780, 860], [240, 860]], { lean: 0 }); const at = [[300, 560, 118], [512, 590, 126], [726, 560, 116], [400, 392, 116], [622, 396, 120], [510, 232, 108]];
      for (const [x0, y0, s] of at) { const x = x0 + near(-12, 12), y = y0 + near(-10, 10); fill('brush', any(['#ffb84d', '#ff9f43', '#f58a3c']), 46, ring(x, y, s, s * 0.9), { lean: near(-0.9, 0.3) }); line('pencil', '#c9652b', 8, ring(x, y, s, s * 0.9)); line('crayon', '#ffdf6b', 24, ring(x, y, s * 0.62, s * 0.55, { from: 0.55, to: 0.72 })); for (let i = 0; i < 7; i++) dot('pencil', '#e07f3a', 6, x + near(-0.5, 0.5) * s, y + near(-0.1, 0.6) * s, 11); line('brush', '#3f9468', 14, [[x, y - s * 0.86], [x + 6, y - s * 1.08]]); if (near(0, 1) < 0.7) { const lf = [[x + 6, y - s * 0.98], [x + 50, y - s * 1.22], [x + 104, y - s * 1.1], [x + 58, y - s * 0.9]]; fill('brush', '#3f9468', 20, lf, { lean: -0.1 }); line('pencil', '#274f3a', 5, [lf[0], lf[2]]); } }
      for (let i = 0; i < 4; i++) line('pencil', '#8a6a52', 12, [[164 + i * 22, 668 + i * 52], [512, 676 + i * 52], [860 - i * 22, 668 + i * 52]]); for (let i = 0; i < 9; i++) line('pencil', '#8a6a52', 9, [[200 + i * 78, 650], [248 + i * 66, 852]]);
    },
    function friend({ near, line, ring, fill, dot, any }) {
      fill('water', any(['#cfe8b8', '#f9d9c4', '#d6dcf3']), 170, [[10, 10], [1014, 10], [1014, 1014], [10, 1014]], { lean: 0.25 }); const x = near(470, 550), c = any(warm), d = any(['#4f9fd8', '#3f9468', '#9a7fd1', '#8a6a52']);
      fill('crayon', '#8cc26a', 56, ring(x, 925, 410, 70), { lean: 0 }); for (const k of [-1, 1]) fill('brush', d, 44, [[x + k * 24, 760], [x + k * 128, 760], [x + k * 118, 915], [x + k * 34, 915]], { lean: 1.5 });
      fill('brush', '#fff1dc', 54, ring(x, 420, 232, 222)); fill('brush', c, 50, [[x - 168, 590], [x + 168, 590], [x + 188, 790], [x - 188, 790]], { lean: 0.05 }); for (let i = 0; i < 4; i++) line('crayon', '#fff7ea', 20, [[x - 168, 626 + i * 44], [x, 634 + i * 44], [x + 168, 626 + i * 44]]); for (const k of [-1, 1]) line('brush', c, 50, [[x + k * 176, 630], [x + k * 250, k > 0 ? 540 : 700], [x + k * 282, k > 0 ? 452 : 752]]);
      for (const k of [-1, 1]) { dot('brush', INK, 42, x + k * 84, 430, 15); dot('crayon', '#f58a6b', 74, x + k * 148, 494, 7); } line('pencil', INK, 9, ring(x, 420, 234, 224)); line('brush', '#3f9468', 16, [[x, 200], [x + 4, 120]]); for (const k of [-1, 1]) fill('brush', '#8cc26a', 24, [[x + 4, 126], [x + k * 46, 66], [x + k * 96, 74], [x + k * 54, 126]]);
      for (let i = 0; i < 5; i++) { const a = near(70, 950), b = near(80, 330); if (Math.abs(a - x) < 260) continue; line('crayon', any(warm), 16, [[a, b + 22], [a - 26, b - 8], [a - 12, b - 24], [a, b - 8], [a + 12, b - 24], [a + 26, b - 8], [a, b + 22]]); }
    },
    function rainbow({ near, line, ring, fill, dot, any }) {
      fill('water', '#d9efe9', 170, [[10, 10], [1014, 10], [1014, 760], [10, 760]], { lean: -0.2 }); ['#e9574f', '#f58a6b', '#ffdf6b', '#8cc26a', '#4f9fd8', '#9a7fd1'].forEach((c, i) => { line('crayon', c, 46, ring(512, 700, 430 - i * 44, 470 - i * 46, { from: 0.5, to: 1, n: 18 })); line('crayon', c, 30, ring(512, 702, 428 - i * 44, 466 - i * 46, { from: 0.51, to: 0.99, n: 18 })); });
      for (const x of [150, 874]) for (const [a, b, s] of [[-74, 14, 66], [0, -20, 88], [78, 14, 66]]) fill('brush', '#fff7ea', 46, ring(x + a, 690 + b, s, s * 0.76), { lean: 0.1 }); fill('brush', '#8cc26a', 60, [[10, 800], [330, 760], [700, 770], [1014, 800], [1014, 1012], [10, 1012]], { lean: 0.04 });
      for (let i = 0; i < 26; i++) { const x = near(30, 990), y = near(820, 985); line('pencil', '#3f9468', 7, [[x, y + 26], [x + 2, y]]); dot('crayon', any([...warm, '#fff7ea']), near(18, 32), x, y - 6, 13); } const bx = near(430, 600); for (let k = 0; k < 2; k++) { const u = bx + k * 120, v = 600 + k * 40; for (const s of [-1, 1]) fill('crayon', k ? '#9a7fd1' : '#f58a6b', 20, ring(u + s * 26, v, 26, 34, { turn: s * 0.5 })); line('pencil', INK, 8, [[u, v - 28], [u, v + 34]]); }
    },
    function play({ near, line, ring, fill, dot, any }) {
      const all = [...warm, '#4f9fd8', '#3f9468', '#ffdf6b', '#3e5fae', '#8fd6cf']; for (let i = 0; i < 7; i++) fill('water', any(all), 90, ring(near(160, 864), near(160, 864), near(90, 210), near(90, 200), { lumps: 0.09 }), { lean: near(-1.5, 1.5) });
      for (let i = 0; i < 6; i++) { const x = near(160, 860), y = near(160, 860), n = 34, s = near(60, 150); line(any(['crayon', 'brush', 'pencil']), any(all), near(9, 24), Array.from({ length: n }, (_, k) => [x + Math.cos(k * 0.62) * s * k / n, y + Math.sin(k * 0.62) * s * k / n])); } for (let i = 0; i < 5; i++) line('brush', any(all), near(12, 34), Array.from({ length: 8 }, (_, k) => [60 + k * 130, near(80, 940)]));
      for (let i = 0; i < 40; i++) dot(any(['brush', 'crayon']), any(all), near(16, 52), near(50, 974), near(50, 974), near(8, 15)); line('pencil', INK, 9, Array.from({ length: 24 }, (_, k) => [90 + k * 37, 512 + Math.sin(k * 1.4) * near(50, 190)])); line('eraser', '#000000', 40, [[near(200, 400), 200], [near(480, 620), 420], [near(300, 760), 760]]);
    },
  ];
  // In soft pastel. They have numbers of their own below 0 (-1, -2, -3 …): whatever the others look like stays as it is.
  const PASTELS = [
    function dusk({ near, line, ring, fill, dot, any }) {
      const P1 = 'pastel', sun = near(260, 760); [['#4f9fd8', 50, 190], ['#9a7fd1', 190, 310], ['#f29fc0', 310, 420], ['#ffb84d', 420, 540]].forEach(([c, a, b]) => fill(P1, c, 110, [[10, a - 20], [1014, a - 20], [1014, b + 50], [10, b + 50]], { lean: near(-0.05, 0.05), gap: 0.52 }));
      fill(P1, '#ffdf6b', 54, ring(sun, 440, 58), { inset: 0.5 }); dot(P1, '#fff7ea', 54, sun, 440); for (let i = 0; i < 3; i++) { const x = near(120, 860), y = near(110, 260); for (const [a, b, w] of [[-60, 14, 54], [4, -8, 110], [62, 12, 54]]) line(P1, '#fff7ea', w, [[x + a - 16, y + b], [x + a + 16, y + b + 2]]); }
      fill(P1, '#3e5fae', 54, [[10, 590], [1014, 590], [1014, 720], [10, 720]], { lean: 0 }); for (let i = 0; i < 4; i++) line(P1, '#ffdf6b', 24, [[sun - 60 + i * 12, 612 + i * 26], [sun + 60 - i * 12, 613 + i * 26]]); fill(P1, '#3f9468', 110, [[10, 730], [1014, 700], [1014, 1014], [10, 1014]], { lean: 0.05 }); fill(P1, '#8cc26a', 54, [[10, 730], [1014, 704], [1014, 780], [10, 800]], { lean: 0.05 });
      for (let i = 0; i < 9; i++) { const x = 80 + i * 106 + near(-16, 16), y = near(800, 930), c = any([...warm, '#fff7ea']); line('pencil', '#3f9468', 7, [[x + 4, y + 76], [x, y]]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + i; line(P1, c, 24, [[x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + Math.cos(a) * 25, y + Math.sin(a) * 25]]); } dot(P1, '#ffdf6b', 24, x, y); }
    },
    function pears({ near, line, ring, fill, dot, any }) {
      const P1 = 'pastel'; fill(P1, any(['#3e5fae', '#9a7fd1', '#3f9468']), 110, [[10, 10], [1014, 10], [1014, 690], [10, 690]], { lean: near(-0.6, -0.3), gap: 0.5 }); fill(P1, '#c98d5e', 110, [[10, 660], [1014, 660], [1014, 1014], [10, 1014]], { lean: 0, gap: 0.5 });
      for (const [x, s] of [[near(290, 340), 1], [near(660, 730), 0.86]]) { const c = any(['#ffdf6b', '#8cc26a', '#ffb84d']); fill(P1, '#8a6a52', 54, ring(x + 24, 812, 190 * s, 32), { lean: 0 }); for (let k = 0; k < 2; k++) { fill(P1, c, 54, ring(x, 690, 150 * s, 130 * s), { lean: near(-1, 1) }); fill(P1, c, 54, ring(x, 540, 84 * s, 110 * s), { lean: near(-1, 1) }); } fill(P1, '#f58a6b', 54, ring(x + 74 * s, 716, 52 * s, 84 * s)); line(P1, '#fff7ea', 24, [[x - 70 * s, 610], [x - 92 * s, 670], [x - 84 * s, 720]]); line('crayon', '#8a6a52', 14, [[x, 446], [x + 8, 400], [x + 30, 366]]); }
    },
  ];
  // The nth made-up drawing: always the same one.
  function picture(n) { if (n < 0) { const h = hand(H.util.rng(9000 - n * 131)); PASTELS[(-n - 1) % PASTELS.length](h); return h.out.slice(0, P.STROKES); } const h = hand(H.util.rng(7000 + n * 131)), i = ((n % PICTURES.length) + PICTURES.length) % PICTURES.length; PICTURES[i](h); return h.out.slice(0, P.STROKES); }
  // Begun and not finished.
  const begun = n => { const s = picture(n); return s.slice(0, Math.ceil(s.length * 0.45)); };
  // A sheet that is as full as that: lines over lines.
  function full(part = 1) { const h = hand(H.util.rng(99)); let n = 0; for (let i = 0; n < P.POINTS * part && i < P.STROKES; i++) { const y = h.near(40, 980); h.line(P.TOOLS[i % 4], h.any(P.BASE), P.WIDTHS[P.TOOLS[i % 4]][i % 3], [[20, y], [300, h.near(40, 980)], [700, h.near(40, 980)], [1000, y]], { step: 6 }); n += h.out[h.out.length - 1].points.length; } return h.out; }

  // INK v1, written down by this file itself: whoever reads it is tried as well.
  async function pack(strokes) {
    const colors = [], index = c => { const k = c.join(); let i = colors.findIndex(o => o.join() === k); if (i < 0) i = colors.push(c) - 1; return i; }, body = [];
    for (const s of strokes) {
      const pts = []; s.points.forEach(([x, y, p], i) => { if (!i) { pts.push([x, y, p]); return; } const [a, b, q] = pts[pts.length - 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b)) / 127)); for (let k = 1; k <= n; k++) pts.push([Math.round(a + (x - a) * k / n), Math.round(b + (y - b) * k / n), Math.round(q + (p - q) * k / n)]); });
      const l = pts.slice(0, P.POINTS_STROKE), c = Math.min(31, index(s.color)); body.push(P.TOOLS.indexOf(s.tool) << 5 | c, s.width - 1, l.length >> 8, l.length & 255, l[0][0] >> 8, l[0][0] & 255, l[0][1] >> 8, l[0][1] & 255, l[0][2]); for (let i = 1; i < l.length; i++) body.push((l[i][0] - l[i - 1][0]) & 255, (l[i][1] - l[i - 1][1]) & 255, l[i][2]);
    }
    const head = [1, Math.max(1, Math.min(32, colors.length)), ...(colors.length ? colors.slice(0, 32).flat() : [0, 0, 0])], zip = new Response(new Blob([new Uint8Array(body)]).stream().pipeThrough(new CompressionStream('deflate-raw'))), z = new Uint8Array(await zip.arrayBuffer()), all = new Uint8Array(head.length + z.length); all.set(head); all.set(z, head.length);
    let t = ''; for (let i = 0; i < all.length; i += 8192) t += String.fromCharCode(...all.subarray(i, i + 8192)); return btoa(t);
  }

  // ==================== the database ====================
  H.startDrawMock = function (params, settings, { may = () => false } = {}) {
    const asked = params.has('draw') || params.has('gallery') || params.has('draft') || /^gallery/.test(params.get('room') || '') || [...params.keys()].some(k => /^draw(lost|full|hidden|blocked)$/.test(k)), yes = asked && !params.has('nodraw');
    settings.drawEnabled = yes; settings.drawGallery = yes && !params.has('nogallery'); for (const [k, v] of [['drawKeep', 100], ['drawShow', 3], ['drawHideAt', 2]]) if (settings[k] == null) settings[k] = v; if (!yes) return;
    const NAMES = { 'bot-0': ['달빛수채화', 'Moonlight Watercolour'], 'bot-1': ['하늘을 그리는 사람', null], 'bot-2': ['Mellow Kim', null], 'bot-3': ['초록고양이', 'Green Cat'], 'bot-20': ['바람이 머무는 언덕 위의 작은 화실에서 고래를 그리는 수채화가 하늘별', 'Haneulbyeol, Who Paints Whales in a Small Studio on a Windy Hill'], 'bot-23': ['귤따는오후', 'Tangerine Afternoon'], 'bot-24': ['모래알', 'Grain of Sand'] }, OTHERS = Object.keys(NAMES);
    const person = id => { const n = id === me.id ? [me.username, null] : NAMES[id] || ['옆 탭', 'the other tab']; return { id, username: n[0], name_en: n[1] }; }, myId = () => me.id || '', blocked = params.has('drawblocked');
    const all = []; let last = 0, draft = null, losing = params.has('drawlost') ? Infinity : 0, turn = 0; const inks = new Map(), flowers = new Set(), reported = new Set(), tickets = new Map();
    const add = (by, n, o = {}) => { const d = { id: ++last, by, n, at: new Date(Date.now() - (o.ago || 0) * 36e5).toISOString(), hung: null, slot: null, hidden: false, stays: false, flowers: (last * 7) % 5, ...o }; delete d.ago; all.push(d); return d; };
    const free = () => { const t = new Set(all.map(d => d.slot)); let s = 1; while (t.has(s)) s++; return s; }, mine = () => all.filter(d => d.by === myId()), most = () => settings.drawKeep;
    const many = (k, or) => { const v = params.get(k); return v && /^\d+$/.test(v) ? Number(v) : or; };
    // What there is, oldest first.
    const gallery = many('gallery', 18), count = params.has('drawfull') ? most() : many('draw', 6), home = myId(), ownShown = home && !blocked ? Math.min(params.has('drawfull') ? settings.drawShow : 2, count, gallery) : 0;
    for (const [i, id] of OTHERS.entries()) for (let k = 0; k < (i % 3) + 1; k++) { const side = ['n', 'w', 'e'][(i + k) % 3]; add(id, 40 + i * 5 + k, { ago: 300 - i, hung: { wall: side, u: 0.9 + k * 1.2, y: 1.55, size: P.SIZES[(i + k) % 3] } }); }
    for (let i = 0; i < gallery - ownShown; i++) add(OTHERS[i % OTHERS.length], 100 + i, { ago: 200 - i, slot: free() });
    for (let i = 1; i <= many('pastel', params.has('pastel') ? 2 : 0); i++) { add(OTHERS[i % OTHERS.length], -i, { ago: 1, slot: free() }); if (home) add(home, -i, { ago: 1 }); }
    if (home) { for (let i = 0; i < count; i++) add(home, i, { ago: (count - i) * 20 }); const l = mine(); l.slice(-ownShown - 1).slice(0, ownShown).forEach(d => { d.slot = free(); }); l.slice(0, Math.min(2, Math.max(0, count - 1))).forEach((d, i) => { d.hung = { wall: 'nw'[i], u: [1.1, 1.4][i], y: 1.5, size: P.SIZES[i] }; }); if (params.has('drawhidden') && l.length) { const d = l[l.length - 1]; d.hidden = true; if (params.get('drawhidden') === 'stays') d.stays = true; else { d.slot = d.slot || free(); d.since = Date.now(); } } }

    const inkOf = async d => { if (!inks.has(d.id)) inks.set(d.id, await pack(picture(d.n))); return inks.get(d.id); };
    const told = (d, where) => ({ id: d.id, by: person(d.by), at: d.at, hung: where || d.by === myId() ? d.hung : null, slot: d.slot, ...(d.by === myId() && { hidden: d.hidden, stays: d.stays, flowers: d.flowers }) }), no = (reason, more) => ({ ok: false, reason, ...more }), ok = o => ({ ok: true, reason: null, ...o });
    const visible = d => !!d && (d.by === myId() || (!d.hidden && !reported.has(d.id) && ((d.slot && settings.drawGallery) || (d.hung && may(d.by))))), own = id => mine().find(d => d.id === id), rooms = () => Math.max(1, Math.ceil(Math.max(0, ...all.map(d => d.slot || 0)) / P.SLOTS)), today = new Date().toDateString();
    let made = 0, clock = 0, wrote = 0; const held = () => mine().some(d => d.hidden && Date.now() - (d.since || 0) < 3 * 864e5);        // (since: when reports have hidden it)
     const stamp = () => new Date(clock = Math.max(clock + 1, Date.now())).toISOString();
    const bad = t => (!t ? 'empty' : t.length > P.BYTES ? 'big' : '');
    const rpc = {
      drawing_mine: ({ p_have: have }) => ok({ now: new Date().toISOString(), draft: draft && (draft.at === have ? { at: draft.at, same: true } : draft), drawings: mine().sort((a, b) => b.id - a.id).map(d => told(d)), keep: most(), show: settings.drawShow, showing: mine().filter(d => d.slot).length, blocked, exhibited: mine().some(d => d.slot) }),
      drawing_ink: async ({ p_ids: ids }) => ok({ inks: await Promise.all(ids.map(id => all.find(d => d.id === id)).filter(visible).map(async d => ({ id: d.id, ink: await inkOf(d) }))) }),
      // base: the draft in here that this one has come from. Another one is never written over or deleted.
      drawing_save: ({ p_ink: t, p_base: base }) => { const b = bad(t); if (b) return no(b); if (draft && draft.ink !== t) { if (draft.at !== base) return no('changed', { draft }); } if (!draft || draft.ink !== t) { if (Date.now() - wrote < 2000) return no('soon'); wrote = Date.now(); draft = { ink: t, at: stamp() }; } return ok({ at: draft.at }); },
      drawing_drop: ({ p_base: base }) => { if (draft && draft.at === base) draft = null; return ok({ left: !!draft }); },
      drawing_finish: ({ p_ink: t, p_ticket: k, p_base: base }) => {
        const b = bad(t); if (b) return no(b); let d = tickets.get(k) && own(tickets.get(k)); if (!d) { if (mine().length >= most()) return no('full'); if (made >= 40) return no('many'); made++; d = add(myId(), 0, { flowers: 0 }); inks.set(d.id, t); tickets.set(k, d.id); }
        if (draft && (draft.at === base || draft.ink === t)) draft = null; return ok({ drawing: told(d), left: !!draft });
      },
      drawing_remove: ({ p_id: id }) => { const d = own(id); if (!d) return no('none'); all.splice(all.indexOf(d), 1); return ok(); },
      drawing_hang: ({ p_id: id, p_wall: w, p_u: u, p_y: y, p_size: size }) => { const d = own(id); if (!d) return no('none'); if (blocked) return no('blocked'); if (d.hidden || (!d.hung && held())) return no('hidden'); if (!['n', 'w', 'e'].includes(w) || !P.SIZES.includes(size) || !(u - size / 2 >= 0) || !(y - size / 2 >= 0.1) || !(y + size / 2 <= 3.1)) return no('place'); if (!d.hung && mine().filter(x => x.hung).length >= P.HANG) return no('many'); d.hung = { wall: w, u, y, size }; return ok({ drawing: told(d) }); },
      drawing_unhang: ({ p_id: id }) => { const d = own(id); if (!d) return no('none'); d.hung = null; return ok({ drawing: told(d) }); },
      drawing_exhibit: ({ p_id: id }) => { const d = own(id); if (!settings.drawGallery) return no('off'); if (!d) return no('none'); if (blocked) return no('blocked'); if (d.hidden || (!d.slot && held())) return no('hidden'); if (!d.slot) { if (mine().filter(x => x.slot).length >= settings.drawShow) return no('many'); d.slot = free(); } return ok({ drawing: told(d), slot: d.slot }); },
      drawing_withdraw: ({ p_id: id }) => { const d = own(id); if (!d) return no('none'); d.slot = null; return ok({ drawing: told(d) }); },
      drawing_wall: ({ p_owner: o }) => (o === myId() || may(o) ? ok({ drawings: all.filter(d => d.by === o && d.hung && visible(d)).map(d => told(d, true)) }) : no('gone')),
      drawing_rooms: () => ok({ rooms: rooms() }),
      drawing_hall: ({ p_n: n }) => (settings.drawGallery ? ok({ rooms: rooms(), drawings: all.filter(d => d.slot && Math.ceil(d.slot / P.SLOTS) === n && visible(d)).sort((a, b) => a.slot - b.slot).map(d => told(d)) }) : no('off')),
      drawing_flower: ({ p_id: id }) => { const d = all.find(x => x.id === id); if (!visible(d)) return no('gone'); if (d.by === myId()) return no('mine'); if (flowers.has(id + today)) return no('already'); flowers.add(id + today); d.flowers++; return ok(); },
      drawing_report: ({ p_id: id }) => { const d = all.find(x => x.id === id); if (reported.has(id)) return no('already'); if (!visible(d)) return no('gone'); if (d.by === myId()) return no('mine'); reported.add(id); return ok(); },
    }, GUESTS = ['drawing_ink', 'drawing_wall', 'drawing_rooms', 'drawing_hall'], log = [];
    H.drawServer = async (fn, args) => {
      log.push({ fn, ...args }); await new Promise(go => setTimeout(go, 130)); if (!me.id && !GUESTS.includes(fn)) return no('signin');
      const r = JSON.parse(JSON.stringify(await rpc[fn](JSON.parse(JSON.stringify(args || {}))))); if (losing > 0 && (losing !== Infinity || ++turn % 2 === 0)) { if (losing !== Infinity) losing--; throw new Error('lost'); } return r;
    };
    const ready = params.has('draft') && home ? pack(begun(3)).then(t => { draft = { ink: t, at: new Date(Date.now() - 36e5).toISOString() }; }) : Promise.resolve();
    H.mockDraw = { asked: log, picture, full, pack, exhibit: (by = 'bot-0') => { const d = add(by, 300 + last, { slot: free(), flowers: 0 }); return d.id; }, hide: (id, on = true) => { const d = all.find(x => x.id === id); if (d) { d.hidden = on; d.since = on ? Date.now() : 0; } return !!d; }, lose: (n = 1) => { losing = n; },
      // What happens to my easel on another device: 'other' another drawing lies on it, 'more' the same one has been gone on with there, 'done' it has been finished there.
      elsewhere: async (how = 'other') => { if (how === 'done') { if (draft) { const d = add(myId(), 0, { flowers: 0 }); inks.set(d.id, draft.ink); draft = null; } return true; } const more = (await H.drawInk.read(await pack(picture(how === 'other' ? 5 : 2)))).slice(0, 12), old = how === 'more' && draft ? await H.drawInk.read(draft.ink) : []; draft = { ink: (await H.drawInk.write([...old, ...more])).ink, at: stamp() }; return true; } }; return ready;
  };
  H.drawPictures = { picture, full, pack, count: PICTURES.length };
})(window.Hall);
