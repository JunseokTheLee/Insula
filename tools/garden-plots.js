// Writes the garden's plots and kinds (js/hall-garden-plan.js) as SQL rows, for
// supabase/updates/0063_garden.sql and whatever adds to it later, and those of the
// yards in the ateliers' village (js/hall-village-plan.js), for 0093_village.sql:
//   node tools/garden-plots.js
"use strict";
const fs = require('fs'), path = require('path');
const root = { Hall: {} }; for (const file of ['hall-garden-plan', 'hall-village-plan']) new Function('window', fs.readFileSync(path.join(__dirname, `../js/${file}.js`), 'utf8'))(root);
const { PLOTS, KINDS } = root.Hall.gardenPlan, YARDS = root.Hall.village.PLOTS, cm = v => Math.round(v * 100) / 100 || 0;
console.log('-- plots (n, size, x, z)\n' + PLOTS.map(p => `  (${p.n}, '${p.size}', ${p.x}, ${p.z})`).join(',\n') + ';');
console.log('-- plots of the yards (n, size, x, z)\n' + YARDS.map(p => `  (${p.n}, '${p.size}', ${cm(p.x)}, ${cm(p.z)})`).join(',\n') + ';');
console.log('-- kinds (key, size, hues)\n' + Object.entries(KINDS).map(([k, v]) => `  ('${k}', '${v.size}', '{${v.hues.join(',')}}')`).join(',\n') + ';');
