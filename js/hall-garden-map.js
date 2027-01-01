// Hall.gardenMap — "my plants" all at once: the garden seen from above, a
// sticker for every plant of mine (the garden, 2026-12-25; the agreement is
// js/hall-garden-plan.js). Needs i18n, hall-core.js, hall-garden-plan.js,
// hall-garden-land.js, hall-viewer.js (Hall.ui), hall-garden-ui.js (its words
// and drawings). Used by js/hall-garden.js only. Styles: css/hall-garden.css
// (.hallg-map …), on top of the menu's sheet (.hallp, css/hall-panels.css).
//
// Hall.gardenMap.create({ root, mount, sound, settings, onGo, onTour, lotsOf, onBox, onShop }) -> map
//        onGo(plant)   "take me there": the map is closed already
//        onTour()      "one after the other": so it is then, too
//        lotsOf(zone)  -> Promise of the lots of a village [{ lot, state, person }] (Hall.gardenData.zone), for its map
//        onShop(kind, zone)  one of the shops has been pressed, in that zone (js/hall-shops.js): the map is closed already
//        onBox()       the box of potted plants is to be opened (js/hall-garden-pots.js): the map is closed already. The button is there while
//                      open() is told how many are in it: potted, a number
//   map.open({ plants, zone, zones, villages, home, me, tour })      villages: how many there are, home { village, lot } or null: my lot
//                      plants: [{ id, zone, plot, kind, stage, max, colors? }], only my own, of every zone; colors
//                      where they are known. zone: where I am; zones: how many there are. me { x, z, yaw }.
//                      tour: { n, of } while I am being led from one to the next, else null
//   map.me({ x, z, yaw })     I have moved. Every frame if need be: only transforms are written
//   map.close() · map.isOpen · map.onClose = () => {}      once, however it was closed
//
// WHAT IS ON IT. Everything is drawn here, from the numbers the garden itself
// is built with (paths, beds and plots of Hall.gardenPlan; benches, rocks and
// pads of Hall.gardenLand.plan), so it cannot disagree with it. Up is the sea,
// as one comes in from the hall. Other people's plants are not on it. What a
// plant of mine will be stays a secret until it is grown (words.what).
// The village's map (js/hall-village-plan.js) has its streets and the ten lots: mine in butter yellow, the names of those
// whose door is open, darker houses without a name where it is shut, a seedling where nobody lives yet. All of my plants
// there stand in one small yard: their stickers are set out before its gate.
// A plant that wants water has a drop, one that is grown a sparkle: never a
// matter of colour alone.
//
// ROOM FOR A FINGER. A sticker is 44 px across, a flower bed on a phone hardly
// more: neighbours move apart, each tied to its real place by a stitched line
// (spread). If that would take them too far, the whole map is drawn larger
// than its window and is scrolled, by the browser's own scrolling.
//
// Android (CLAUDE.md §7): the sheet, its window and the marker of where I am
// have their layers from the moment it opens; pressing a sticker or a zone
// changes no layer.
"use strict";
(function (H) {
  if (!H.gardenUi || !H.gardenUi.draw || !H.gardenLand) return;       // without the map "my plants" leads from one to the next, as before
  const P = H.gardenPlan, { make, icon, button } = H.ui, { clamp, rng } = H.util, { words, draw } = H.gardenUi, { svg, LINE, emblem } = draw;
  const FADE = 220;                                       // as in css/hall-panels.css (.hallp)
  const SIZE = 44, GAP = SIZE + 3;                        // px: a sticker, and from the middle of one to the next
  const SHOP = 44;                                        // px: the button of a shop by the sea
  const FAR = 96;                                         // px a sticker may stand from where its plant is
  // Metres the map shows, and what is in its middle: a little sea above, below it the hall's front (in a village, which is larger than the garden, only the wall).
  const SHOWN = (site, hall) => ({ across: site.W + 3.6, down: site.D + (hall ? 6.4 : 4.6), middle: hall ? 0.25 : -0.8 }), GARDEN = SHOWN(P, true);
  H.gardenMap = { create, spread };
  const V = H.village && P.site ? H.village : null, TOWN = V ? SHOWN(V.site, false) : GARDEN, villageNo = n => (V ? V.of(n) : 0), titleOf = n => (villageNo(n) ? (villageNo(n) > 1 ? tr('lotVillageN', { n: villageNo(n) }) : tr('lotVillage')) : n > 1 ? tr('hallGardenN', { n }) : tr('hallGarden'));

  const grown = p => p.stage >= p.max, sizeOf = p => P.plot(p.plot).size;
  const line = p => (grown(p) ? tr('gardenMapGrownLine') : p.max - p.stage === 1 ? tr('gardenLeftOne') : tr('gardenLeft', { n: p.max - p.stage }));

  // ================= drawings =================
  // On its way: the shape of its size, green and still without a blossom.
  const YOUNG = {
    flower: '<path stroke-width="6.5" d="M25 27Q24.500 36 25 45"/><path stroke="#9dbb52" stroke-width="2.4" d="M25 27Q24.500 36 25 45"/><path fill="#9dbb52" d="M25 43C18 44 13 41 12 35.500 18.500 34 24 37 25 43ZM25 43C32 44 37 41 38 35.500 31.500 34 26 37 25 43Z"/><path fill="#ffd6d3" d="M25 28C17.500 27.500 15.500 19 18.500 12 21 13.500 23 11 25 7.500 27 11 29 13.500 31.500 12 34.500 19 32.500 27.500 25 28Z"/><path fill="#9dbb52" d="M17.500 21C20 26 30 26 32.500 21 33 28 29 31 25 31S17 28 17.500 21Z"/>',
    bush: '<path fill="#a9c45a" d="M8 41C2 37 3 28 9.500 26 9 17 17 12 23 15 29 9.500 40 14 40 23.500 48 26 48 37 42 41Q25 45 8 41Z"/><path stroke="#fffdf7" stroke-width="2.6" d="M14 26Q16 21.500 20 20.500"/><path stroke="#7f9d3d" stroke-width="2.600" d="M17 34Q19.500 36.500 22 34M29 28Q31.500 30.500 34 28M31 37Q33 39 35 37"/>',
    tree: '<path fill="#c98f5b" d="M22.500 27H27.500L29 45Q25 46.500 21 45Z"/><path fill="#a9c45a" d="M25 5C35 5 41 13 39.500 21 38 29.500 31 32.500 25 31.500 19 32.500 12 29.500 10.500 21 9 13 15 5 25 5Z"/><path stroke="#fffdf7" stroke-width="2.600" d="M16.500 15.500Q18.500 11.500 22 10.500"/><path stroke="#7f9d3d" stroke-width="2.600" d="M20 24Q22.500 26.500 25 24M28 18Q30.500 20.500 33 18"/>',
  };
  function sticker(p) {
    if (grown(p)) return emblem(p);
    if (p.stage <= 1) { const s = make('span', 'hallg-svg'); s.setAttribute('aria-hidden', 'true'); s.append(icon('sprout')); return s; }
    return svg('0 0 50 50', `<g ${LINE}>${YOUNG[{ flower: 'flower', bush: 'bush' }[sizeOf(p)] || 'tree']}</g>`);
  }
  const n2 = v => String(Math.round(v * 100) / 100), way = l => 'M' + l.map(q => `${n2(q.x)} ${n2(q.z)}`).join('L');

  // What lies below everything: x and z are metres, as in the garden. The part that no zone changes is made once.
  let land = '', town = '';
  const rect = (x, y, a, b, more) => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(a)}" height="${n2(b)}" ${more}/>`;
  function ground(plan, gates, box, mine) {
    const X = P.W / 2, Z = P.D / 2;
    if (!land) {
      const lines = P.PATHS.map(l => way(P.curve(l))), rounds = more => P.ROUNDS.map(r => `<circle cx="${r.x}" cy="${r.z}" r="${n2(r.r + more)}"/>`).join('');
      const yard = more => { const { x, z: z0, r: q } = P.YARD, a = x + more, k = q + more; return `<path d="M${n2(-a)} ${n2(Z + 0.2)}V${n2(z0 - more + k)}A${n2(k)} ${n2(k)} 0 0 1 ${n2(k - a)} ${n2(z0 - more)}H${n2(a - k)}A${n2(k)} ${n2(k)} 0 0 1 ${n2(a)} ${n2(z0 - more + k)}V${n2(Z + 0.2)}Z"/>`; };      // before the hall
      const paths = (color, wide, more) => `<g fill="none" stroke="${color}" stroke-width="${wide}" stroke-linejoin="round" stroke-linecap="round">${lines.map(d => `<path d="${d}"/>`).join('')}</g><g fill="${color}">${rounds(more)}${yard(more)}</g>`;
      // Its paving: rows of flat stones, each row set off against the last.
      let slabs = ''; for (let j = 0; j < 3; j++) { const z = P.YARD.z + 0.62 + j * 0.98; for (let i = 0; i < 9 - (j % 2); i++) { const x = (i - (8 - (j % 2)) / 2) * 1.62; if (Math.abs(x) < P.YARD.x - (j ? 0.6 : 1.1)) slabs += `<rect x="${n2(x - 0.68)}" y="${n2(z - 0.36)}" width="1.36" height=".72" rx=".26"/>`; } }
      // Tufts of grass and little flowers, wherever neither a path nor a bed is.
      const r = rng(12), spots = P.PATHS.flatMap(l => P.curve(l)); let tufts = '', dots = '';
      for (let i = 0; i < 90; i++) {
        const x = (r() - 0.5) * (P.W - 2.4), z = (r() - 0.5) * (P.D - 2.4), kind = r();
        if (P.offYard(x, z) < 0.7 || spots.some(q => Math.hypot(q.x - x, q.z - z) < 1.7) || P.ROUNDS.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.8) || P.BEDS.some(q => Math.hypot(q.x - x, q.z - z) < 2.8)) continue;
        if (kind < 0.7) tufts += `M${n2(x - 0.34)} ${n2(z - 0.3)}L${n2(x - 0.1)} ${n2(z)}L${n2(x + 0.04)} ${n2(z - 0.46)}M${n2(x - 0.02)} ${n2(z)}L${n2(x + 0.32)} ${n2(z - 0.28)}`;
        else dots += `<circle cx="${n2(x)}" cy="${n2(z)}" r=".2" fill="${kind < 0.85 ? '#fffdf7' : '#ffd6d3'}"/>`;
      }
      land = `<path d="${tufts}" fill="none" stroke="#b3cd83" stroke-width=".17" stroke-linecap="round" stroke-linejoin="round"/>${dots}${paths('#e3c591', P.WIDE + 0.34, 0.17)}${paths('#fbeacb', P.WIDE, 0)}`
        + `<g fill="none" stroke="#e8cfa8" stroke-width=".13" stroke-dasharray=".5 .42" stroke-linecap="round">${lines.map(d => `<path d="${d}"/>`).join('')}</g><g fill="#fff6e2" stroke="#e3c591" stroke-width=".1">${slabs}</g>`
        + P.BEDS.map(b => `<ellipse cx="${b.x}" cy="${b.z}" rx="${P.BED.rx}" ry="${P.BED.rz}" fill="#d5ab7c" stroke="#b98c5e" stroke-width=".18"/><ellipse cx="${b.x}" cy="${b.z}" rx="${P.BED.rx - 0.3}" ry="${P.BED.rz - 0.3}" fill="none" stroke="#fbeacb" stroke-width=".13" stroke-dasharray=".42 .36" stroke-linecap="round"/>`).join('');
    }
    const half = 7.7, front = Z + 0.1;      // the hall's white front with its three arches
    // The little workshop: its striped awning from above.
    const shop = plan.shop ? `<g transform="translate(${plan.shop.x} ${plan.shop.z}) rotate(${n2(-plan.shop.turn * 180 / Math.PI)})">${rect(-1.25, -0.9, 2.5, 1.8, 'rx=".3" fill="#fffdf7" stroke="#b98c5e" stroke-width=".17"')}<path d="M-.75 -.8V.8M0 -.8V.8M.75 -.8V.8" stroke="#ffb9a4" stroke-width=".36"/></g>` : '';
    const things = market(plan.shops, P) + shop + plan.pots.map(k => (k.kind === 'house' ? HOUSE(k) : k.kind === 'xmas' ? TREE : k.kind === 'bed' ? `<circle cx="${k.x}" cy="${k.z}" r="1" fill="#a9c45a" stroke="#8fab43" stroke-width=".16"/>${[[-0.4, -0.3, '#ffd6d3'], [0.42, -0.22, '#ffd97a'], [0, 0.42, '#fffdf7']].map(([x, z, c]) => `<circle cx="${n2(k.x + x)}" cy="${n2(k.z + z)}" r=".26" fill="${c}"/>`).join('')}`
      : `<circle cx="${k.x}" cy="${k.z}" r="${n2(k.r + 0.06)}" fill="${k.kind === 'tub' ? '#a9c45a' : '#c2ab90'}" stroke="${k.kind === 'tub' ? '#8fab43' : '#a1876b'}" stroke-width=".13"/>`)).join('');
    const benches = plan.benches.map(b => { const wide = b.block.w + 0.1, deep = b.block.d + 0.25, along = wide > deep; return `<g transform="translate(${b.x} ${b.z})">${rect(-wide / 2 - (along ? 0 : 0.12), -deep / 2 - (along ? 0.12 : 0), wide + (along ? 0 : 0.24), deep + (along ? 0.24 : 0), 'rx=".24" fill="#d39a5f" stroke="#8a6040" stroke-width=".17"')}<path d="${along ? `M${n2(-wide / 2 + 0.3)} 0H${n2(wide / 2 - 0.3)}` : `M0 ${n2(-deep / 2 + 0.3)}V${n2(deep / 2 - 0.3)}`}" stroke="#f0c998" stroke-width=".17"/></g>`; }).join('');
    const pads = plan.pads.map(k => `<circle cx="${k.x}" cy="${k.z}" r="1.12" fill="#e4d9f6" stroke="#bfade1" stroke-width=".2"/>`).join('');
    return shore(box, P) + land + `<path d="M0 ${Z}V${Z + 1}" stroke="#fbeacb" stroke-width="${P.WIDE}"/>`
      + walls(gates, 7.9, P)
      + rect(-half, front, half * 2, 3.05, 'rx=".35" fill="#fffdf7" stroke="#e8cfa8" stroke-width=".2"') + `<g fill="#ffe3a3">${[-4.7, 0, 4.7].map(x => { const a = x ? 0.95 : 1.15; return `<path d="M${n2(x - a)} ${front + 0.1}V${front + 0.7}A${a} .85 0 0 0 ${n2(x + a)} ${front + 0.7}V${front + 0.1}Z"/>`; }).join('')}</g>`
      + things + (mine ? OAK(mine) : '') + (plan.lane ? SIGN(plan.lane.more) : '') + benches + pads;
  }
  // The shops of a zone: their awnings from above, and the ways that lead to them: over the lawn, under all that stands on it. site: whose paths and rounds these join.
  function market(trade, site) {
    if (!trade || !trade.length) return ''; const ways = trade.map(q => way(P.curve(q.way))), joins = site.ROUNDS.filter(r => trade.some(q => Math.hypot(q.way[0][0] - r.x, q.way[0][1] - r.z) < r.r)), next = site.PATHS.filter(l => l.some(k => joins.some(r => k[0] === r.x && k[1] === r.z)));
    const lane = (color, wide, more) => `<g fill="none" stroke="${color}" stroke-width="${n2(wide)}" stroke-linecap="round">${ways.map(d => `<path d="${d}"/>`).join('')}</g><g fill="${color}">${[...trade.map(q => q.round), ...joins].map(r => `<circle cx="${r.x}" cy="${r.z}" r="${n2(r.r + more)}"/>`).join('')}</g>`;
    const wares = trade.map(q => `<g transform="translate(${q.x} ${q.z}) rotate(${n2(-q.turn * 180 / Math.PI)})">${rect(-q.w / 2, -q.d / 2, q.w, q.d, 'rx=".3" fill="#fffdf7" stroke="#b98c5e" stroke-width=".17"')}<path d="M-.86 ${n2(-q.d / 2 + 0.12)}V${n2(q.d / 2 - 0.12)}M0 ${n2(-q.d / 2 + 0.12)}V${n2(q.d / 2 - 0.12)}M.86 ${n2(-q.d / 2 + 0.12)}V${n2(q.d / 2 - 0.12)}" stroke="${q.kind === 'goods' ? '#ffa793' : '#93d9b9'}" stroke-width=".42"/></g>`).join('');
    return lane('#e3c591', site.WIDE + 0.34, 0.17) + lane('#fbeacb', site.WIDE, 0) + `<g fill="none" stroke="#e8cfa8" stroke-width=".13" stroke-dasharray=".5 .42" stroke-linecap="round">${next.map(l => `<path d="${way(P.curve(l))}"/>`).join('')}${ways.map(d => `<path d="${d}"/>`).join('')}</g>` + wares;
  }
  // The sea with its waves, as wide as the window, the beach, the lawn.
  function shore({ x: x0, y: y0, w, h }, site) {
    const X = site.W / 2, Z = site.D / 2; let waves = ''; for (let y = -Z - 1.75, k = 0; y > y0; y -= 1.15, k++) for (let x = x0 - 1 + (k % 2) * 1.9; x < x0 + w; x += 3.8) waves += `M${n2(x)} ${n2(y)}q.45 -.5 .9 0t.9 0`;
    return rect(x0, y0, w, h, 'fill="#cfe3a8"') + rect(x0, y0, w, -Z - 0.9 - y0, 'fill="#bfe3f0"') + `<path d="${waves}" fill="none" stroke="#fffdf7" stroke-width=".2" stroke-linecap="round"/>` + rect(x0, -Z - 1, w, 1.05, 'fill="#f8e8cc"') + rect(-X, -Z, site.W, site.D, 'rx=".6" fill="#dcebbb"');
  }
  // The wall round it, with its gaps. hall: how far from the middle it begins on the near side, where the hall stands; 0 in the village.
  function walls(gates, hall, site) {
    const X = site.W / 2, Z = site.D / 2; let stones = ''; const stone = (x, z, i) => { stones += `<circle cx="${n2(x)}" cy="${n2(z)}" r="${i % 3 ? 0.36 : 0.44}"/>`; };
    for (let x = -X, i = 0; x <= X + 0.01; x += 0.75, i++) { stone(x, -Z, i); if (Math.abs(x) >= hall) stone(x, Z, i); }
    for (let z = -Z + 0.75, i = 0; z < Z; z += 0.75, i++) for (const [side, g] of [[-1, site.GATES.back], [1, site.GATES.next]]) if (Math.abs(z - g.z) > 1.35) stone(side * X, z, i);
    // A gate that leads on is an arch of flowers, one that does not yet a low white one.
    const gate = (g, open) => { const x = g.x, a = g.z - 1.2, b = g.z + 1.2; return open ? `<path d="M${x} ${a}V${b}" stroke="#f0b0ac" stroke-width="1.05"/><path d="M${x} ${a}V${b}" stroke="#ffd6d3" stroke-width=".68"/>${[a, g.z, b].map(z => `<circle cx="${x}" cy="${n2(z)}" r=".34" fill="#fffdf7"/>`).join('')}` : `<path d="M${x} ${a}V${b}" stroke="#d9bd92" stroke-width=".72"/><path d="M${x} ${a}V${b}" stroke="#fffdf7" stroke-width=".42"/>`; };
    return `<g fill="#b9a187" stroke="#94795f" stroke-width=".13">${stones}</g>` + gate(site.GATES.next, gates.next) + gate(site.GATES.back, gates.back);
  }
  // The village: its streets, and the ten lots as far as they are known already (lots may still be on its way: [] ). mine: my lot's number.
  function hamlet(gates, box, lots, mine, trade) {
    const S = V.site;
    if (!town) {
      const lines = S.PATHS.map(l => way(P.curve(l))), paths = (color, wide, more) => `<g fill="none" stroke="${color}" stroke-width="${n2(wide)}" stroke-linejoin="round" stroke-linecap="round">${lines.map(d => `<path d="${d}"/>`).join('')}</g><g fill="${color}">${S.ROUNDS.map(r => `<circle cx="${r.x}" cy="${r.z}" r="${n2(r.r + more)}"/>`).join('')}</g>`;
      town = paths('#e3c591', S.WIDE + 0.34, 0.17) + paths('#fbeacb', S.WIDE, 0) + `<g fill="none" stroke="#e8cfa8" stroke-width=".13" stroke-dasharray=".5 .42" stroke-linecap="round">${lines.map(d => `<path d="${d}"/>`).join('')}</g>`;
    }
    const w = V.YARD.w / 2, g = V.YARD.gap / 2;
    const yards = V.LOTS.map(l => {
      const known = lots.find(k => k.lot === l.n) || {}, big = (known.yard && known.yard.size) || 0, d = V.deep(big), fence = `M${-g} 0H${-w}V${-d}H${w}V0H${g}`;      // (as far back as it has grown)
      const state = l.n === mine ? 'mine' : known.state || '', c = Math.cos(l.yaw), s = Math.sin(l.yaw), q = V.home(l, big), at = `<g transform="matrix(${[c, -s, s, c, l.x, l.z].map(v => +v.toFixed(4)).join(' ')})">`;
      if (state === 'free') { const m = V.at(l, 0, 2.3); return `${at}<rect x="${-w}" y="${-d}" width="${2 * w}" height="${d}" rx=".5" fill="#e6f1cc" stroke="#8fab43" stroke-width=".2" stroke-dasharray=".6 .5" stroke-linecap="round"/></g><g transform="translate(${n2(m.x)} ${n2(m.z)})" fill="#8fbf4c" stroke="#5f8a35" stroke-width=".13" stroke-linejoin="round"><path fill="none" stroke-width=".22" d="M0 .9V-.1"/><path d="M0 0C-1 .05 -1.3 -.5 -1.3 -1 -.5 -1.1 0 -.7 0 0ZM0 0C1 .05 1.3 -.5 1.3 -1 .5 -1.1 0 -.7 0 0Z"/></g>`; }
      return `${at}<path d="${fence}" fill="${state === 'mine' ? '#ffe9a8' : '#cfe6a0'}" stroke="#8a6040" stroke-width=".42" stroke-linejoin="round" stroke-linecap="round"/><path d="${fence}" fill="none" stroke="#fffaf0" stroke-width=".2" stroke-linejoin="round" stroke-linecap="round"/><path d="M0 -.2V${-V.houseAt(big)}" stroke="#fbeacb" stroke-width=".9"/></g>${HOUSE(q, state)}`;
    }).join('');
    const well = S.ROUNDS[0] ? `<circle cx="${S.ROUNDS[0].x}" cy="${S.ROUNDS[0].z}" r=".95" fill="#c2ab90" stroke="#a1876b" stroke-width=".16"/><circle cx="${S.ROUNDS[0].x}" cy="${S.ROUNDS[0].z}" r=".55" fill="#bfe3f0"/>` : '';
    return shore(box, S) + town + market(trade, S) + walls(gates, 0, S) + well + yards;
  }
  // The lane: my big tree with its little door, the neighbours' houses, the sign at the end. Each stands on its own spot, upright.
  // state: of a lot in the village; mine larger and in another colour, one that is shut dim.
  const HOUSE = (k, state = '') => `<g transform="translate(${n2(k.x)} ${n2(k.z)})${state === 'mine' ? ' scale(1.25)' : ''}" stroke="#8a6040" stroke-width=".17" stroke-linejoin="round"><path fill="${state === 'shut' ? '#eadfce' : '#fffaf0'}" d="M-1.15 -.35H1.15V1.35H-1.15Z"/><path fill="${{ shut: '#c9a48d', mine: '#ff9b82' }[state] || '#ef9a78'}" d="M0 -1.75L1.7 -.2H-1.7Z"/>${state === 'open' || state === 'mine' ? '<path fill="#ffd97a" d="M.55 .15H.95V.55H.55Z"/>' : ''}<path fill="${state === 'shut' ? '#b99a7f' : '#d39a5f'}" d="M-.38 1.35V.5A.38 .38 0 0 1 .38 .5V1.35Z"/></g>`;
  const OAK = k => `<g transform="translate(${k.x} ${k.z})" stroke-linejoin="round"><circle r="2.3" cy="-.75" fill="#9dd064" stroke="#7dab4c" stroke-width=".18"/><g fill="#b4dd80"><circle cx="-.95" cy="-1.5" r=".62"/><circle cx=".9" cy="-1.75" r=".45"/></g><path fill="#c98f5b" stroke="#8a6040" stroke-width=".17" d="M-1.05 1.75Q-.6 .9 -.7 -.35H.7Q.6 .9 1.05 1.75Z"/><path fill="#ef9a78" stroke="#8a6040" stroke-width=".14" d="M-.42 1.75V.65A.42 .42 0 0 1 .42 .65V1.75Z"/></g>`;
  const SIGN = k => `<g transform="translate(${k.x} ${k.z})" stroke="#8a6040" stroke-width=".15" stroke-linejoin="round"><path fill="#c98f5b" d="M-.12 -.3H.12V.75H-.12Z"/><path fill="#fffaf0" d="M-.85 -1.05H.55L1 -.62L.55 -.2H-.85Z"/></g>`;
  // At Christmas, in the middle: round (0, 0), taking up as much room as the flower bed does otherwise.
  const TREE = '<g transform="scale(.62)"><circle r="1.75" fill="#fffdf7" stroke="#e8cfa8" stroke-width=".14"/><g stroke="#4c7f50" stroke-width=".16" stroke-linejoin="round"><path fill="#c98f5b" d="M-.25 .9H.25V1.45H-.25Z"/><path fill="#6fb573" d="M0 -2.3L.72 -1.15H.42L1.05 -.1H.68L1.4 1.05H-1.4L-.68 -.1H-1.05L-.42 -1.15H-.72Z"/></g><circle cy="-2.3" r=".32" fill="#ffd35c" stroke="#c98f2e" stroke-width=".1"/><g fill="#f0665a"><circle cx="-.5" cy=".6" r=".19"/><circle cx=".3" cy="-.35" r=".17"/></g><g fill="#ffd97a"><circle cx=".52" cy=".55" r=".19"/><circle cx="-.2" cy="-1.1" r=".15"/></g></g>';
  const FACE = '<circle cx="25" cy="25" r="21" fill="#ffeecb" stroke="#5a3f30" stroke-width="3"/><g fill="#423226"><ellipse cx="17.500" cy="26" rx="2.100" ry="3.200"/><ellipse cx="32.500" cy="26" rx="2.100" ry="3.200"/></g><g fill="#f7a281"><ellipse cx="12" cy="31.500" rx="3.300" ry="2"/><ellipse cx="38" cy="31.500" rx="3.300" ry="2"/></g>';

  // ================= room for a finger =================
  // points [{ x, y }] in px, where the plants are; still [{ x, y, r }] what they are to leave free, too. → { at: [{ x, y }],
  // fits }: nobody touches anybody, or else (fits false) the map has to be larger. Pure: the same points, the same map.
  function spread(points, still, w, h) {
    const e = SIZE / 2 + 3, at = points.map((p, i) => ({ x: p.x + (i % 3 - 1) * 0.01, y: p.y + (i % 2) * 0.01 })), keep = q => { q.x = clamp(q.x, e, w - e); q.y = clamp(q.y, e, h - e); };
    for (let round = 0; round < 260; round++) {
      const calm = round > 200;                            // at the end nobody is drawn home any more
      if (!calm) at.forEach((q, i) => { q.x += (points[i].x - q.x) * 0.05; q.y += (points[i].y - q.y) * 0.05; });
      for (let i = 0; i < at.length; i++) {
        const a = at[i];
        for (let j = i + 1; j < at.length; j++) {
          const b = at[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; if (d >= GAP) continue;
          const k = (GAP - d) / d / 2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
        }
        for (const s of still) { const dx = a.x - s.x, dy = a.y - s.y, d = Math.hypot(dx, dy) || 0.01, far = s.r + SIZE / 2; if (d < far) { a.x += dx * (far / d - 1); a.y += dy * (far / d - 1); } }
        keep(a);
      }
    }
    let fits = true;
    for (let i = 0; i < at.length && fits; i++) { fits = Math.hypot(at[i].x - points[i].x, at[i].y - points[i].y) <= FAR; for (let j = i + 1; j < at.length && fits; j++) fits = Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) >= SIZE; }
    return { at, fits };
  }

  // ================= on the screen =================
  function create({ root, mount = null, sound = null, settings = {}, onGo, onTour, lotsOf = null, onFruits = null, onCat = null, onBox = null, onShop = null }) {
    // How many fruits hang on it (js/hall-garden-fruits.js). onFruits: pick all there are in the zone where I am.
    const ripe = p => (onFruits && H.fruits.of(p.id) || { n: 0 }).n, tend = settings.gardenTendEnabled === true;
    const about = p => (ripe(p) ? tr('gardenFruitHangs', { n: ripe(p) }) : tend && grown(p) ? tr('gardenMapGrownTend') : line(p));
    const pop = () => { if (sound) sound.play('pop'); };
    const el = make('section', 'hallp hallg-map'), sheet = make('div', 'h-sheet hallp-sheet'), head = make('header', 'hallp-head'), title = make('h2', '', tr('gardenMap')), body = make('div', 'hallp-body');
    const tabs = make('div', 'hallg-zones'), view = make('div', 'hallg-land'), field = make('div', 'hallg-ground'), side = make('div', 'hallg-side'), said = make('p', 'hallu-sr'), heard = make('p', 'hallu-sr');
    el.hidden = true; el.tabIndex = -1; title.id = 'hallgMapTitle'; heard.id = 'hallgMapHeard'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', title.id); said.setAttribute('role', 'status');
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', tr('gardenMapZones')); field.setAttribute('role', 'group'); field.setAttribute('aria-labelledby', title.id);
    const box = onBox && button({ cls: 'h-btn small hallg-box', icon: 'pot', text: tr('gardenBoxShort') }, () => { pop(); close(); onBox(); }), inside = make('span', 'h-badge'); if (box) box.append(inside);
    head.append(icon('map'), title, ...(box ? [box] : []), button({ cls: 'h-round hallp-x', icon: 'close', label: tr('hallClose') }, () => close())); view.append(field);

    // Below the map (beside it on a wide screen): what to do, or the plant I have picked.
    const idle = make('div', 'hallg-idle'), tell = make('p', 'hallg-tell'), key = make('p', 'hallg-key'), one = make('div', 'hallg-one'), badge = make('span', 'hallg-badge'), name = make('strong'), more = make('p');
    const go = button({ cls: 'h-btn main', icon: 'walk', text: tr('gardenMapGo') }, () => { const p = picked; if (!p) return; pop(); close(); if (p.cat) onCat(); else onGo(p); }), round = button({ cls: 'h-btn small mint hallg-round', icon: 'next', text: '' }, () => { pop(); close(); onTour(); });
    name.id = 'hallgMapName'; more.id = 'hallgMapMore'; go.setAttribute('aria-describedby', `${name.id} ${more.id}`);
    const what = make('div'); what.append(name, more); one.append(badge, what, go); idle.append(tell, key); const panel = make('div', 'hallg-panel'); panel.append(idle, one); side.append(panel, round);
    const harvest = onFruits && button({ cls: 'h-btn small coral hallg-round', icon: 'fruit', text: tr('gardenFruitAll') }, () => { pop(); close(); onFruits(); }); if (harvest) round.before(harvest);
    body.append(tabs, view, side, said, heard); sheet.append(head, body); el.append(sheet); (mount || root.querySelector('.hall-panels') || root).append(el);

    let open = null, zone = 1, picked = null, hideTimer = 0, scale = 1, wide = 0, tall = 0, spots = [];      // spots: what is on the map now, { p, x, y, b }
    const me = make('span', 'hallg-me'), nose = make('i'); me.setAttribute('aria-hidden', 'true'); me.append(nose, svg('0 0 50 50', FACE));
    const map = { open: show, close, me: where, get isOpen() { return !!open; }, onClose: null };
    let shown = GARDEN; const px = q => ({ x: wide / 2 + q.x * scale, y: tall / 2 + (q.z - shown.middle) * scale }), here = n => open.plants.filter(p => p.zone === n);
    // The cat I am making friends with (js/hall-cat-life.js) is among the stickers, where it is just now. onCat: to it.
    const friends = n => (onCat && H.catBody && H.catBody.picture ? open.cats || [] : []).filter(c => c.zone === n).map(c => ({ id: `cat-${c.kind}`, cat: c.kind, zone: n, x: c.x, z: c.z })), spot = p => (p.cat ? p : P.plot(p.plot));
    const called = p => (p.cat ? H.catPlan.say(H.catPlan.kind(p.cat)) : words.title(p)), what2 = p => (p.cat ? tr('catLifeOnMap') : about(p)), pic = p => (p.cat ? H.catBody.picture(p.cat, 96) : sticker(p));
    const zones = () => [...Array.from({ length: open.zones }, (_, i) => i + 1), ...Array.from({ length: open.villages }, (_, i) => V.zone(i + 1))];
    // Who lives in a village: asked for when its map is looked at for the first time.
    const lots = n => open.lots.get(n) || [];
    function meet(n) {
      const mine = open; if (!lotsOf || open.lots.has(n)) return; open.lots.set(n, []);
      Promise.resolve(lotsOf(n)).then(l => { if (open !== mine) return; open.lots.set(n, l || []); if (zone === n) paint(); }, () => {});
    }

    // ---------- the map of one zone ----------
    function paint() {
      const held = field.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      if (harvest) { harvest.hidden = zone !== open.zone || !here(zone).some(ripe); el.classList.toggle('ripe', !harvest.hidden); }
      root.style.setProperty('--tall', `${root.clientHeight}px`); const vw = view.clientWidth, vh = view.clientHeight; if (!vw || !vh) return;
      const mine = here(zone).sort((a, b) => P.plot(a.plot).z - P.plot(b.plot).z || P.plot(a.plot).x - P.plot(b.plot).x), all = [...mine, ...friends(zone)], v = villageNo(zone), site = v ? V.site : P, gates = v ? { next: true, back: v < open.villages } : { next: zone < open.zones, back: zone > 1 || open.villages > 0 }, plan = v ? null : H.gardenLand.plan({ id: P.roomId(zone) }, [], settings);
      const home = v ? (lots(zone).find(l => l.state === 'mine') || (open.home && open.home.village === v ? open.home : { lot: 0 })).lot : 0, oak = zone === 1 && P.LANE && H.atelierRoom && (settings.atelierEnabled === true || H.mockAtelier) ? P.LANE.mine : null, word = n => (v || villageNo(n) ? titleOf(n) : tr('gardenMapZone', { n }));
      shown = v ? TOWN : GARDEN; const edge = site.W / 2 - 2.1, signs = [...(gates.next ? [[word(v ? (v > 1 ? zone - 1 : 1) : zone + 1), edge, site.GATES.next.z]] : []), ...(gates.back ? [[word(v ? zone + 1 : zone > 1 ? zone - 1 : V.zone(1)), -edge, site.GATES.back.z]] : [])];
      title.textContent = v ? tr('lotMap') : tr('gardenMap'); if (v) meet(zone);
      const trade = (onShop && (v ? P.stalls && P.stalls(zone) : plan.shops)) || []; let laid = null;
      for (let k = 1; ; k *= 1.15) {
        scale = Math.min(vw / shown.across, vh / shown.down) * k; wide = Math.max(vw, Math.floor(shown.across * scale)); tall = Math.max(vh, Math.floor(shown.down * scale));
        if (k < 5 && all.length * GAP * GAP * 0.87 > wide * tall) continue;       // they cannot all find a place, however they move
        const still = signs.map(([, x, z]) => ({ ...px({ x, z }), r: 17 })); if (zone === open.zone) still.push({ ...px(open.me), r: 17 }); for (const q of trade) { const at = px(q); still.push({ ...at, r: SHOP / 2 }, ...[-20, 0, 20].map(x => ({ x: at.x + x, y: at.y + 28, r: 9 }))); }       // (with its name)
        laid = spread([...(v && home ? before(mine.length, home) : mine.map(p => px(spot(p)))), ...friends(zone).map(px)], still, wide, tall); if (laid.fits || k > 5) break;
      }
      field.style.width = `${wide}px`; field.style.height = `${tall}px`; view.classList.toggle('larger', wide > vw || tall > vh);
      const box = { x: -wide / 2 / scale, y: shown.middle - tall / 2 / scale, w: wide / scale, h: tall / scale }, base = make('div', 'hallg-base'); base.setAttribute('aria-hidden', 'true');
      // Where a sticker had to move away: a stitched line to the place it is about.
      const ties = all.map((p, i) => { const q = px(spot(p)), a = laid.at[i], far = Math.hypot(a.x - q.x, a.y - q.y); return far > 10 ? { q, a } : null; }).filter(Boolean), tie = more => ties.map(({ q, a }) => `<path d="M${n2(q.x)} ${n2(q.y)}L${n2(a.x)} ${n2(a.y)}" ${more}/>`).join('');
      base.innerHTML = `<svg viewBox="${[box.x, box.y, box.w, box.h].map(n2).join(' ')}" preserveAspectRatio="none">${v ? hamlet(gates, box, lots(zone), home, trade) : ground(plan, gates, box, oak)}</svg>`;
      heard.textContent = ''; if (v) names(base, home); else for (const k of plan.pads) put(base, icon(`g-${k.key}`), k, 'hallg-toy').style.fontSize = `${n2(Math.max(15, scale * 1.9))}px`;
      put(base, make('span', '', tr('gardenMapSea')), { x: 0, z: -site.D / 2 - 1.95 }, 'hallg-word sea'); if (!v) put(base, make('span', '', tr('gardenMapHall')), { x: 0, z: P.D / 2 + 2.38 }, 'hallg-word');
      if (oak) put(base, make('span', '', tr('atelierMine')), { x: oak.x - 0.5, z: oak.z + 2.7 }, 'hallg-word');
      // (Below my marker, where I have just come in at one.)
      for (const [text, x, z] of signs) put(base, make('span', '', text), { x, z: zone === open.zone && Math.abs(open.me.x - x) < 8 && Math.abs(open.me.z - z) * scale < 32 ? open.me.z + 33 / scale : z }, 'hallg-word gate');
      base.insertAdjacentHTML('beforeend', `<svg class="hallg-ties" viewBox="0 0 ${wide} ${tall}" fill="none" stroke-linecap="round">${tie('stroke="#fffdf7" stroke-width="5"')}${tie('stroke="#86664f" stroke-width="2" stroke-dasharray="4 4.5"')}${ties.map(({ q }) => `<circle cx="${n2(q.x)}" cy="${n2(q.y)}" r="4" fill="#ff9b82" stroke="#5a3f30" stroke-width="2"/>`).join('')}</svg>`);
      for (const n of [...field.children]) if (n !== me) n.remove(); if (!me.parentNode) field.append(me); me.before(base); inSight(base);       // (my marker stays: it has a layer)
      spots = all.map((p, i) => {
        const b = button({ cls: `hallg-pin ${p.cat ? 'cat' : grown(p) ? 'grown' : 'thirsty'}`, label: `${called(p)}. ${what2(p)}` }, e => { pop(); pick(p, !e.detail); });
        b.dataset.id = p.id; b.append(pic(p), icon(p.cat ? 'heart' : ripe(p) ? 'fruit' : grown(p) ? 'sparkle' : 'drop')); b.lastChild.classList.add('hallg-mark'); const q = laid.at[i]; b.style.left = `${n2(q.x - SIZE / 2)}px`; b.style.top = `${n2(q.y - SIZE / 2)}px`; me.before(b);
        return { p, ...q, b };
      });
      // The shops: a button each, and its name below it.
      for (const q of trade) {
        const name = H.shopsPlan.say(q.name), b = button({ cls: `hallg-shop ${q.kind}`, label: tr('shopsMapGo', { name }) }, () => { pop(); close(); onShop(q.kind, zone); }), at = px(q); b.append(icon(q.kind === 'goods' ? 'shop' : 'shop-mint')); b.style.left = `${n2(at.x - SHOP / 2)}px`; b.style.top = `${n2(at.y - SHOP / 2)}px`; me.before(b);
        put(base, make('span', '', name), { x: q.x, z: q.z + 26 / scale }, 'hallg-word');
      }
      if (trade.length) inSight(base); me.classList.toggle('on', zone === open.zone); where(open.me);
      if (picked && !spots.some(s => s.p.id === picked.id)) picked = null; mark();
      const again = held && spots.find(s => String(s.p.id) === held); if (again) again.b.focus({ preventScroll: true }); else if (held) el.focus({ preventScroll: true });
      // Larger than the window: first the part where I am, or the plant that is picked, or the first of them.
      const to = spots.find(s => picked && s.p.id === picked.id) || (zone === open.zone ? px(open.me) : spots[0]) || { x: wide / 2, y: tall / 2 }; view.scrollLeft = to.x - vw / 2; view.scrollTop = to.y - vh / 2;
    }
    // Of the houses: mine, and whose door is open. Below them on the near side, above them toward the sea.
    // Beyond the house, as seen from the street; before it where the house stands near the wall, or the name would be cut off.
    function names(base, home) {
      const told = [];
      for (const l of V.LOTS) {
        const k = lots(zone).find(o => o.lot === l.n), text = l.n === home ? tr('lotMapHome') : k && k.state === 'open' && k.person ? k.person.name : ''; if (!text) continue;
        const big = (k && k.yard && k.yard.size) || 0, near = l.z > 0 !== big > 1, q = V.home(l, big), wide = Math.floor(5.7 * scale), short = fitting(text, wide - 6), n = put(base, make('span', '', short.text), { x: q.x, z: q.z + (near ? 1.75 : -2.3) }, `hallg-word home${near ? '' : ' up'}${l.n === home ? ' mine' : ''}`); n.style.maxWidth = `${wide}px`; if (short.size) n.style.fontSize = `${short.size}px`; told.push(text);
      }
      field.setAttribute('aria-describedby', heard.id); heard.textContent = told.join(', ');
    }
    // A name between its neighbours': Latin words are not to be broken in two, so they get smaller, and are cut short at last.
    function fitting(text, room) {
      const long = Math.max(0, ...(text.match(/[a-z'’.-]+/gi) || []).map(w => w.length)), size = room / (long * 0.56 || 1); if (size >= 12) return { text, size: 0 };
      const most = Math.max(3, Math.floor(room / 5.32) - 1), cut = size < 9.5 ? text.split(' ').map(w => (w.length > most + 1 && /^[a-z]/i.test(w) ? `${w.slice(0, most)}…` : w)).join(' ') : text; return { text: cut, size: n2(Math.max(9.5, size)) };
    }
    // In a yard they would lie on top of each other: in rows of three before its gate, on the green.
    function before(many, n) {
      const g = px(V.at(V.LOTS[n - 1], 0, 0)), way = V.LOTS[n - 1].z > 0 ? -1 : 1;
      return Array.from({ length: many }, (_, i) => { const row = Math.floor(i / 3), of = Math.min(3, many - row * 3); return { x: clamp(g.x, GAP * 1.5, Math.max(GAP * 1.5, wide - GAP * 1.5)) + (i % 3 - (of - 1) / 2) * GAP, y: g.y + way * (SIZE * 0.72 + row * GAP) }; });
    }
    // A long word at the edge of the map moves in.
    function inSight(base) { for (const n of base.querySelectorAll('.hallg-word')) { const half = n.offsetWidth / 2 + 3, x = parseFloat(n.style.left); if (half > 3) n.style.left = `${n2(clamp(x, half, Math.max(half, wide - half)))}px`; } }
    function put(box, n, at, cls) { const q = px(at); n.classList.add(...cls.split(' ')); n.style.left = `${n2(q.x)}px`; n.style.top = `${n2(Math.max(11, q.y))}px`; box.append(n); return n; }
    function where(at) {
      if (!open) return; open.me = at; if (zone !== open.zone) return; const q = px(at);
      me.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; nose.style.transform = `rotate(${(-at.yaw).toFixed(3)}rad)`;
    }

    // ---------- picking ----------
    // keys: it was picked without a pointer; what comes next, "take me there", gets the focus.
    function pick(p, keys) {
      picked = p; mark(); if (keys) go.focus({ preventScroll: true }); else said.textContent = `${name.textContent}. ${more.textContent}`;
      if (panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
    function mark() {
      for (const s of spots) s.b.setAttribute('aria-pressed', String(!!picked && s.p.id === picked.id));
      if (!picked && one.contains(document.activeElement)) el.focus({ preventScroll: true });
      one.classList.toggle('on', !!picked); idle.classList.toggle('on', !picked); one.inert = !picked; idle.inert = !!picked;
      if (picked) { badge.replaceChildren(pic(picked)); name.textContent = called(picked); more.textContent = what2(picked); return; }
      const all = here(zone), full = all.filter(ripe).length, done = all.filter(grown).length - full, v = !!villageNo(zone); tell.textContent = tr(v ? (all.length ? 'lotMapTap' : 'lotMapEmpty') : all.length ? 'gardenMapTap' : 'gardenMapEmpty'); key.replaceChildren();
      for (const [n, sign, text] of [[full, 'fruit', 'gardenFruitMap'], [all.length - done - full, 'drop', 'gardenMapThirsty'], [done, 'sparkle', 'gardenMapGrown']]) if (n) { const k = make('span', 'play-chip'); k.append(icon(sign), make('span', '', tr(text, { n }))); key.append(k); }
    }

    // ---------- the zones ----------
    function zonesRow() {
      const all = zones(); tabs.hidden = all.length < 2; el.classList.toggle('zoned', all.length > 1); tabs.replaceChildren(); if (all.length < 2) return;
      for (const n of all) {
        const count = here(n).length, b = button({ cls: 'h-tab', label: `${villageNo(n) ? tr('lotMapLabel', { title: titleOf(n), count }) : tr('gardenMapZoneLabel', { n, count })}${n === open.zone ? `. ${tr('gardenMapHere')}` : ''}` }, () => { if (zone === n) return; pop(); zone = n; picked = null; chosen(); paint(); said.textContent = tell.textContent; });
        if (n === open.zone) b.append(svg('0 0 50 50', FACE)); b.append(make('span', '', villageNo(n) ? titleOf(n) : tr('gardenMapZone', { n })), make('span', 'h-badge', String(count))); tabs.append(b);
      }
      chosen(true);
    }
    // The one that is chosen, in sight: scrolled by hand, so that nothing but the row moves.
    function chosen(first) {
      [...tabs.children].forEach((b, i) => { const on = zones()[i] === zone; b.setAttribute('aria-pressed', String(on)); if (!on) return; const l = b.offsetLeft - tabs.offsetLeft, r = l + b.offsetWidth; if (first || l < tabs.scrollLeft + 8 || r > tabs.scrollLeft + tabs.clientWidth - 8) tabs.scrollLeft = (l + r - tabs.clientWidth) / 2; });
    }

    // ---------- open and closed ----------
    function show(data) {
      const plants = data.plants.filter(p => P.plot(p.plot)).map(p => ({ ...p, mine: true }));
      open = { ...data, plants, zones: Math.max(1, data.zones, data.zone > 100 ? 1 : data.zone), villages: V ? Math.max(data.villages || 0, villageNo(data.zone)) : 0, lots: new Map() }; picked = null;
      // Where I am; and if nothing of mine grows there, the nearest zone where something does.
      const all = zones(), near = villageNo(open.zone) ? 0 : plants.map(p => p.zone).filter(n => all.includes(n)).sort((a, b) => Math.abs(a - open.zone) - Math.abs(b - open.zone))[0]; zone = near || open.zone;
      if (box) { box.hidden = data.potted == null; inside.hidden = !data.potted; inside.textContent = data.potted || ''; box.setAttribute('aria-label', data.potted ? tr('gardenBoxLabel', { n: data.potted }) : tr('gardenBox')); }
      round.lastElementChild.textContent = data.tour ? tr('gardenMapTourOn', data.tour) : tr('gardenMapTour');
      clearTimeout(hideTimer); el.hidden = false; root.style.setProperty('--tall', `${root.clientHeight}px`); said.textContent = ''; body.scrollTop = 0; zonesRow(); paint(); void el.offsetWidth; el.classList.add('on');
      H.ui.dialog(el, { onEscape: close, onKey: step });
    }
    function close() {
      if (!open) return;
      open = picked = null; el.classList.remove('on'); H.ui.endDialog(el);
      hideTimer = setTimeout(() => { el.hidden = true; field.replaceChildren(); tabs.replaceChildren(); spots = []; }, H.ui.still() ? 0 : FADE);
      if (map.onClose) map.onClose();
    }
    // With the arrow keys from one sticker to the nearest one that way.
    const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function step(e) {
      const d = WAYS[e.key], from = spots.find(s => s.b === document.activeElement); if (!d || !from) return false;
      let best = null, least = Infinity;
      for (const s of spots) { const x = s.x - from.x, y = s.y - from.y, on = x * d[0] + y * d[1], off = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (s !== from && on > 4 && on + off * 2 < least) { least = on + off * 2; best = s; } }
      if (best) best.b.focus(); return true;
    }
    // A press beside the sheet closes it: begun and ended there, and not a drag.
    let pressed = null;
    el.addEventListener('pointerdown', e => { pressed = e.target === el ? e : null; });
    el.addEventListener('click', e => { if (pressed && e.target === el && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) < 12) close(); });
    addEventListener('resize', () => { if (open) { chosen(true); paint(); } });
    return map;
  }
})(window.Hall);
