// Écrit dans supabase/3-saisons.sql les données tirées de src/cosmetics/catalog.js (objets, prix, paliers, coffres). Usage : node tools/gen_items.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CHESTS, ITEMS, OFFERS, PASS, SEASON, levelPts } from '../src/cosmetics/catalog.js';
const F = new URL('../supabase/3-saisons.sql', import.meta.url), q = s => `'${String(s).replace(/'/g, "''")}'`, S = SEASON.id;
const L = Object.values(ITEMS), bad = [];
for (const [n, g] of PASS.entries()) for (const e of g) if (e.i && !(ITEMS[e.i] && ['pass', 'bonus'].includes(ITEMS[e.i].src))) bad.push(`palier ${n + 1} : ${e.i}`);
for (const i of L) if (['pass', 'bonus'].includes(i.src) && PASS.flat().filter(e => e.i === i.id).length !== 1) bad.push(`${i.id} : pas dans le pass, ou deux fois`);
for (const i of L) if ((i.src === 'shop') !== !!i.price) bad.push(`${i.id} : prix`);
for (const c of Object.values(CHESTS)) if (c.odds.reduce((a, b) => a + b) !== 1000) bad.push('chances ≠ 1000 ‰');
if (bad.length) { console.error('Catalogue incohérent :\n  ' + bad.join('\n  ')); process.exit(1); }
const out = [
  `insert into public.seasons values (${S}, ${q(SEASON.name)}, ${q(SEASON.from)}, ${q(SEASON.to)}, ${SEASON.price}, ${SEASON.step}) on conflict (id) do update set name = excluded.name, starts_on = excluded.starts_on, ends_on = excluded.ends_on, price = excluded.price, step = excluded.step;`,
  `insert into public.items values\n${L.map(i => `  (${q(i.id)}, ${i.season}, ${q(i.slot)}, ${i.rar}, ${q(i.src)}, ${i.price || 'null'})`).join(',\n')}\non conflict (id) do update set season = excluded.season, slot = excluded.slot, rar = excluded.rar, src = excluded.src, price = excluded.price;`,
  `delete from public.offers where season = ${S};\ninsert into public.offers values\n${OFFERS.map(o => `  (${q(o.id)}, ${S}, ${o.price}, ${q(JSON.stringify(o.pack || [{ b: o.chest }]))})`).join(',\n')};`,
  `delete from public.pass_levels where season = ${S};\ninsert into public.pass_levels values\n${PASS.map((g, k) => `  (${S}, ${k + 1}, ${levelPts(k + 1)}, ${q(JSON.stringify(g))})`).join(',\n')};`,
  `insert into public.chest_odds values ${Object.entries(CHESTS).map(([r, c]) => `(${r}, ${c.n}, '{${c.odds}}', ${c.coral})`).join(', ')} on conflict (rank) do update set n = excluded.n, odds = excluded.odds, coral = excluded.coral;`,
].join('\n');
const s = readFileSync(F, 'utf8'), a = s.indexOf('--GEN>') + 6, b = s.indexOf('--<GEN');
writeFileSync(F, s.slice(0, a) + '\n' + out + '\n' + s.slice(b));
console.log(`${L.length} objets, ${PASS.length} paliers, ${OFFERS.length} offres`);
