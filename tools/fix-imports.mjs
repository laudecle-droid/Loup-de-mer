// Recalcule les imports de tous les modules de src/ :
//  1. retire les imports existants,
//  2. cherche chaque nom non défini (eslint no-undef) parmi les exports des autres modules,
//  3. réécrit un bloc d'imports trié en tête de fichier.
// Usage : node tools/fix-imports.mjs            (depuis la racine du dépôt)
// Un nom exporté par deux modules est signalé : il faut le renommer.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ESLint } = await import(process.env.ESLINT_API || '/opt/node22/lib/node_modules/eslint/lib/api.js');
const acorn = await import(process.env.ACORN || '/opt/node-tools/node_modules/acorn/dist/acorn.mjs');
const SRC = path.join(ROOT, 'src');
const files = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(SRC);
const parse = t => acorn.parse(t, { ecmaVersion: 2022, sourceType: 'module' });
const exportsOf = {}, dup = [];
for (const f of files) {
  for (const n of parse(fs.readFileSync(f, 'utf8')).body) if (n.type === 'ExportNamedDeclaration' && n.declaration) {
    const d = n.declaration, names = d.id ? [d.id.name] : d.declarations.filter(v => v.id.type === 'Identifier').map(v => v.id.name);
    for (const k of names) { if (exportsOf[k] && exportsOf[k] !== f) dup.push(`${k} : ${path.relative(SRC, exportsOf[k])} et ${path.relative(SRC, f)}`); exportsOf[k] = f; }
  }
}
if (dup.length) { console.error('Noms exportés deux fois :\n  ' + dup.join('\n  ')); process.exit(1); }
// 1. on retire les imports
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8'), ast = parse(t); let out = '', i = 0;
  for (const n of ast.body) if (n.type === 'ImportDeclaration') { out += t.slice(i, n.start); i = n.end; if (t[i] === '\n') i++; }
  fs.writeFileSync(f, (out + t.slice(i)).replace(/^\n+/, ''));
}
// 2. on les recalcule
const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/browser-globals.json'), 'utf8'));
for (const k in exportsOf) delete g[k];
const eslint = new ESLint({ cwd: ROOT, overrideConfigFile: true, overrideConfig: { languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: g }, rules: { 'no-undef': 'error' } } });
let missing = [];
for (const r of await eslint.lintFiles(files)) {
  const need = {};
  for (const m of r.messages) {
    const mm = /'(.+)' is not defined/.exec(m.message);
    if (!mm) { missing.push(`${path.relative(ROOT, r.filePath)}:${m.line} ${m.message}`); continue; }
    const from = exportsOf[mm[1]];
    if (!from || from === r.filePath) { missing.push(`${path.relative(ROOT, r.filePath)}:${m.line} « ${mm[1]} » n'existe nulle part`); continue; }
    (need[from] = need[from] || new Set()).add(mm[1]);
  }
  const lines = Object.keys(need).map(from => { let rel = path.relative(path.dirname(r.filePath), from); if (!rel.startsWith('.')) rel = './' + rel; return `import { ${[...need[from]].sort().join(', ')} } from '${rel}';`; }).sort();
  const t = fs.readFileSync(r.filePath, 'utf8');
  fs.writeFileSync(r.filePath, (lines.length ? lines.join('\n') + '\n' : '') + t);
}
if (missing.length) { console.error('Introuvables :\n  ' + [...new Set(missing)].join('\n  ')); process.exit(1); }
// index.html porte la version du jeu (src/core/fresh.js s'en sert pour détecter une page et des scripts mélangés)
{
  const ver = (/VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/core/config.js'), 'utf8')) || [])[1];
  const ip = path.join(ROOT, 'index.html'), html = fs.readFileSync(ip, 'utf8');
  const next = html.replace(/<meta name="ldm-version" content="[^"]*">/, `<meta name="ldm-version" content="${ver}">`);
  if (ver && next !== html) { fs.writeFileSync(ip, next); console.log(`index.html : version ${ver}`); }
}
console.log(`imports recalculés pour ${files.length} modules`);
