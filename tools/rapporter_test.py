"""Déneigeuse, balade : objets rapportés (rien ne se perd), générateur, renard à rattraper ou à viser, cible et chance, paliers.
Usage : python3 tools/rapporter_test.py"""
import asyncio, sys
from _lib import game_page
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
HEAD = """async () => { const E = await import('./src/modes/deneige-events.js'), M = await import('./src/modes/deneige-missions.js'), L = __ldm; L.startGame(); const G = L.G, p = G.players[0], step = n => { for (let i = 0; i < n; i++) L.step(1 / 120); }, put = (x, k) => { p.x = x - 13; p.y = G.map.L(k) - 29; p.vx = p.vy = 0; };
  let dir = 0, jump = false, act = false; p.ctrl = { kind: 't', sample: () => ({ dir, jump, act }) }; G.cd = 0; step(10); G.misT = 1e6; G.lostT = 1e6; const go = k => { G.turn = 0; G.todo = [k]; G.misLast = ''; G.misT = .001; step(3); G.misT = 1e6; }, bare = h => { for (let j = -3; j < 4; j++) if (G.sn[h.s][h.i + j] !== undefined) G.sn[h.s][h.i + j] = -G.fall; }, pick = () => { const h = G.hid.find(h => h.m); bare(h); M.dig(p, h.s, h.i, h.i); };
"""
async def main():
    async with game_page((1100, 560)) as pg:
        await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige',snowT:0});__ldm.salonChanged()}")
        run = lambda js: pg.evaluate(HEAD + js + '}')
        r = await run("put(600, 0); go('sapin'); pick(); pick(); const a = [p.bag.length, G.mis.n]; step(300); const b = [p.bag.length, G.mis.n]; p.bag = []; step(2); const c = G.hid.filter(h => h.m).length; pick(); pick(); put(735, 0); step(240); return [a, b, c, p.bag.length, G.mis.n, G.w.tree];")
        ok(r == [[2, 0], [2, 0], 5, 0, 2, 2], f'ampoules : portées, posées au pied du sapin seulement, jamais perdues {r}')
        r = await run("G.bags[1] = ['coupure']; G.turn = 3; G.misT = .001; step(3); G.misT = 1e6; put(600, 0); const n = G.hid.length; pick(); const h = G.hid[0]; bare(h); M.dig(p, h.s, h.i, h.i); const one = p.bag.length; let k = 0; while (G.mis && k++ < 5) { put(1245, 0); step(200); if (G.hid.length) { put(600, 0); pick(); } } const run = G.mis && G.mis.run > 0; step(400); return [n, one, !G.mis, G.w.cuts];")
        ok(r == [5, 1, True, 1], f'fusibles : cinq, un seul à la fois, puis la lumière revient {r}')
        # le renard : il vole la pelle, on le rattrape en courant après lui
        r = await run("""let win = 0, caught = [], lost = 0; for (let z = 0; z < 12; z++) { G.ev = null; p.fox = 0; dir = 0; jump = false; put(620 + z * 60, 0); E.startEvent('renard'); let n = 0; while (!p.fox && G.ev && n++ < 120 * 16) step(1); if (!p.fox) { lost++; continue; } const kg = p.kg; n = 0; while (p.fox && n++ < 120 * 40) { const f = G.ev.l[G.ev.j], d = f.x - p.x - 13; dir = Math.sign(d); step(1); } caught.push(Math.round(n / 12) / 10); if (Math.round(p.kg - kg) >= 15) win++; dir = 0; let q = 0; while (G.ev && q++ < 600) step(1); if (G.ev) return 'sans fin'; } return [lost, win, caught];""")
        ok(r[0] <= 1 and r[1] >= 11 - r[0] and 2 < sum(r[2]) / len(r[2]) and max(r[2]) < 30, f'renard : rattrapé en courant {r}')
        r = await run("put(700, 0); E.startEvent('renard'); G.ev.l.forEach((f, i) => { f.x = 900 + i * 200; }); step(1); G.ev.got = 1; G.ev.who = p.id; G.ev.j = 0; G.ev.since = 0; G.ev.d = 40; p.fox = 1; p.face = 1; act = true; let n = 0; while (p.fox && n++ < 1200) { const f = G.ev.l[0]; p.face = Math.sign(f.x - p.x) || 1; act = n % 100 < 3; step(1); } return [p.fox, n < 1200, G.ev ? G.ev.out : 0];")
        ok(r[0] == 0 and r[1], f'renard : une boule de neige lui fait lâcher la pelle {r}')
        # la cible : on tire en sautant, à toutes les hauteurs ; seul le plein centre fait monter la chance
        r = await run("""let shots = 0, hit = 0, bull = 0, max = 1; for (let i = 0; i < 240; i++) { put([905, 935, 965, 985][i % 4], 2); p.vy = 0; dir = 0; p.face = 1; step(2); G.nb = []; G.tg.rest = 0; const l0 = G.luck; G.tg.t = 0; jump = true; step(2 + i * 7 % 90); p.face = 1; act = true; step(2); act = false; jump = false; let n = 0; while (G.nb.length && n++ < 200) step(1); shots++; if (G.tg.t > 0) hit++; if (G.tg.s === 10 && G.tg.t > 0) bull++; p.nbT = 0; max = Math.max(max, G.luck); step(60); } return [shots, hit, bull, max];""")
        ok(r[1] > r[2] > 0 and .02 < r[2] / r[0] < .3 and r[3] <= 2, f'cible : tirs, touchés, plein centre, chance {r}')
        r = await run("G.luck = 2; G.tg = { t: 0, s: 0, dx: 0, dy: 0, rest: 0 }; const m = await import('./src/modes/deneige-cible.js'), b = { x: 1036, y: G.map.L(2.44), vx: 470, vy: 0, o: p.id }; const a = m.hitTarget(b); G.luck = 1.9; return [a, m.hitTarget(b), G.luck, m.hitTarget(b)];")
        ok(r == [False, True, 2, False], f'cible : à ×2, elle ne se joue plus {r}')
        r = await run("""const V = await import('./src/maps/cour-objets.js'), f = q => { G.luck = q; let c = [0, 0, 0, 0, 0]; for (let i = 0; i < 6000; i++) { G.hid = []; G.lostT = 0; M.stepMissions(1e-9); c[V.OBJ[G.hid[0].o].r]++; } return c.map(v => Math.round(v / 60)); }; return [f(1), f(2)];""")
        ok(abs(r[0][3] - 11) <= 2 and abs(r[1][3] - 22) <= 3 and r[1][4] >= 3, f'chance ×1 puis ×2 : objets sur cent, par rareté {r}')
        r = await run("G.pal = 0; p.kg = 59.9; step(2); const a = G.stp; p.kg = 61; step(2); const b = G.stp && G.stp.k; step(700); const c = G.stp; p.kg = 1200; step(2); return [a, b, c, G.stp.k, G.pal];")
        ok(r == [None, 0, None, 4, 5], f'paliers : fêtés une fois, le plus haut seulement si l’on en passe plusieurs {r}')
        # neuf missions faites : la nuit est réussie, une seule fois, puis tout recommence
        r = await run("const kg = p.kg; G.todo = []; G.mis = { k: 'lettre', n: 2, of: 3, st: 0, t: 1, in: ['lettre', 'lettre'], q: 0 }; G.hid = []; p.bag = ['lettre']; put(338, 0); step(200); const a = [!!G.fete, G.stp && G.stp.k, Math.round(p.kg - kg)]; step(1300); const b = G.fete; G.misT = .001; G.turn = 0; step(5); return [a, b, G.todo.length, !!(G.mis || G.kite)];")
        ok(r[0][0] and r[0][1] == 12 and 140 <= r[0][2] < 150 and r[1] is None and r[2] == 8 and r[3], f'nuit réussie, puis une nouvelle nuit {r}')
        # le carnet complet : la fin de l'histoire se joue une fois, la partie attend, puis continue
        await run("return 1"); n = await pg.evaluate("(async()=>{const s=await import('./src/core/storage.js'),h=await import('./src/ui/histoire.js');for(const o of h.LIST.slice(1))s.snowFind(o);const a=h.complete();s.snowFind(h.LIST[0]);return[a,h.complete()]})()"); await pg.wait_for_selector('#story', timeout=15000); s1 = await pg.evaluate("__ldm.G.state"); await pg.click('.stS'); await pg.wait_for_selector('.stE button', state='visible', timeout=9000); await pg.click('.stE button'); await pg.wait_for_timeout(7000)
        r = await pg.evaluate("[__ldm.G.state,!!document.querySelector('#story')]"); ok(n == [False, True] and s1 == 'pause' and r == ['play', False], f'fin de l’histoire : une seule fois, la balade reprend {n} {s1} {r}')
        ok(not pg.errors, f'aucune erreur {pg.errors[:2]}')
    print('Rapporter :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
