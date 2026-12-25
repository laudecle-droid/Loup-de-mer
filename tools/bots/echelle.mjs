// L'échelle des niveaux : combien de secondes la proie tient au Loup, et qui gagne au Parcours. Usage : node tools/bots/echelle.mjs [parties par case]
// Les quatre niveaux doivent se suivre : en descendant pour la proie, elle tient plus longtemps ; pour le chat, il gagne plus souvent.
import fs from 'fs';
import { BOT_LVL as L, play } from './play.mjs';
const { addTable } = await import('../../src/bots/pursuit.js'), K = Object.keys(L), N = +process.argv[2] || 60, D = new URL('../../src/bots/tables/', import.meta.url);
for (const f of fs.readdirSync(D)) { const m = JSON.parse(fs.readFileSync(new URL(f, D))); addTable(f.replace('.json', ''), { ...m, W: new Uint8Array(Buffer.from(m.W, 'base64')) }); }
const chase = (C, E, s) => { let t0 = 0; const g = play({ mode: 'loup', map: ['epave', 'favelas', 'neige'][s % 3], lv: [E, E], seed: s, dur: 300, cap: 45, asg: g => [[g.wolf, C]], tick: (g, n) => { if (!t0 && g.state === 'play') t0 = n; if (t0 && g.players.some(p => p.tags)) g.state = 'over'; } }); return g.t - t0 / 120; };
const mean = f => { let a = 0; for (let i = 0; i < N; i++) a += f(i); return a / N; };
for (const e of K) console.log('Loup, proie', e.padEnd(14), K.map(c => `${c.slice(0, 3)} ${mean(i => chase(L[c], L[e], 7000 + i)).toFixed(1)} s`).join(' | '));
for (const c of K) console.log('Parcours, chat', c.padEnd(14), K.map(s => `${s.slice(0, 3)} ${(mean(i => play({ mode: 'parcours', map: 'parcours', seed: i + 60, cap: 150, lv: [L.avance, L.avance], asg: g => [[g.cat, L[c]], [g.mouse, L[s]]] }).won === 'cat') * 100).toFixed(0)} %`).join(' | '));
