// Writes the cats' lists (js/hall-cat-plan.js) as SQL, for supabase/updates/0095_cats.sql and
// 0096_cat_walks.sql and whatever adds to them later:
//   node tools/cat-lists.js
"use strict";
const fs = require('fs'), path = require('path');
const root = { Hall: {} }; new Function('window', fs.readFileSync(path.join(__dirname, '../js/hall-cat-plan.js'), 'utf8'))(root);
const { KINDS, NAMES, TRICKS, WEAR, GIFTS } = root.Hall.catPlan;
const rows = (list, per) => list.reduce((out, r, i) => out + (i ? (i % per ? ', ' : ',\n    ') : '    ') + r, '');
console.log('-- [kinds]\n' + rows(KINDS.map(k => `'${k.key}'`), 6));
console.log('-- [names]\n' + rows(NAMES.map(k => `'${k.key}'`), 10));
console.log('-- [tricks] (key, care)\n' + rows(TRICKS.map(k => `('${k.key}', ${k.care})`), 6));
console.log('-- [wear] (key, place, price)\n' + rows(WEAR.map(k => `('${k.key}', '${k.place}', ${k.price})`), 4));
console.log('-- [gifts] (walks, sort, key)\n' + rows(GIFTS.map(g => `(${g[0]}, '${g[1]}', '${g[2]}')`), 4));
console.log('-- [end]');
