// Analyse statique de src/ (eslint) : noms inconnus, imports réassignés, doublons, code mort.
// Les erreurs font échouer la commande ; les avertissements sont seulement listés.
// Usage : node tools/lint.mjs            (depuis la racine du dépôt)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ESLint } = await import(process.env.ESLINT_API || '/opt/node22/lib/node_modules/eslint/lib/api.js');
const globals = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/browser-globals.json'), 'utf8'));
const rules = {
  'no-undef': 'error', 'no-import-assign': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-const-assign': 'error',
  'no-dupe-else-if': 'error', 'no-unsafe-finally': 'error', 'no-self-assign': 'warn', 'no-unreachable': 'warn',
  'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_', caughtErrors: 'none' }],
};
const eslint = new ESLint({ cwd: ROOT, overrideConfigFile: true, overrideConfig: { languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals }, rules } });
const res = await eslint.lintFiles(['src/**/*.js']);
let errors = 0, warnings = 0;
for (const r of res) for (const m of r.messages) {
  const where = `${path.relative(ROOT, r.filePath)}:${m.line}`;
  if (m.severity === 2) { errors++; console.log(`ERREUR ${where} ${m.message} (${m.ruleId})`); } else warnings++;
}
console.log(`${errors} erreur(s), ${warnings} avertissement(s)${warnings ? ' — détail : node tools/lint.mjs --all' : ''}`);
if (process.argv.includes('--all')) for (const r of res) for (const m of r.messages) if (m.severity !== 2) console.log(`  ${path.relative(ROOT, r.filePath)}:${m.line} ${m.message}`);
process.exit(errors ? 1 : 0);
