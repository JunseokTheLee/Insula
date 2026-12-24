// Writes the garden's plots and kinds (js/hall-garden-plan.js) as SQL rows, for
// supabase/updates/0063_garden.sql and whatever adds to it later:
//   node tools/garden-plots.js
"use strict";
const fs = require('fs'), path = require('path');
const root = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../js/hall-garden-plan.js'), 'utf8'))((root.Hall = {}, root));
const { PLOTS, KINDS } = root.Hall.gardenPlan;
console.log('-- plots (n, size, x, z)\n' + PLOTS.map(p => `  (${p.n}, '${p.size}', ${p.x}, ${p.z})`).join(',\n') + ';');
console.log('-- kinds (key, size, hues)\n' + Object.entries(KINDS).map(([k, v]) => `  ('${k}', '${v.size}', '{${v.hues.join(',')}}')`).join(',\n') + ';');
