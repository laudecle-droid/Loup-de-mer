#!/usr/bin/env python3
"""Épervier : la carte et les fins de partie.
- chaque branche est atteignable, d'un nid à l'autre, sans impasse (graphe des bots + branche mouvante) ;
- qui tombe revient au centre ; un épervier ne tient pas devant un nid ;
- la partie se termine dès que tout le monde est épervier (parties de bots, et cas forcés) ;
- un seul ticket de points par partie ; en ligne, la fin s'affiche aussi chez l'invité.

Usage : python3 tools/epervier_test.py
"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import CHROME, game_page, salon_host, salon_join, salon_set, serve

GRAPH = r"""side => { const g = __ldm.NAV['epervier_runner' + side], m = __ldm.MAP_BUILDERS.epervier(), n = g.S.length, out = g.S.map(() => []);
  for (const e of g.E) out[e[0]].push(e[3]);
  const at = (x, k) => g.S.findIndex(s => x * 100 > s[1] && x * 100 < s[3] && Math.abs(s[2] - m.L(k)) < 2);
  const reach = a => { const s = new Set([a]), q = [a]; while (q.length) for (const v of out[q.pop()]) if (!s.has(v)) { s.add(v); q.push(v); } return s; };
  const nl = at(0.5, 3), nr = at(13.5, 3), high = at(2.4, 6), bad = [];   // high : atteinte par la branche mouvante
  const tiny = i => g.S[i][3] - g.S[i][1] < 16;   // bout de pente sous une autre branche : personne n'y tient
  for (let i = 0; i < n; i++) { if (tiny(i)) continue; const r = reach(i); if (!r.has(nl) || !r.has(nr)) bad.push('impasse ' + i); if (i !== high && (!reach(nl).has(i) || !reach(nr).has(i))) bad.push('inatteignable ' + i); }
  return bad; }"""
START = """const L = __ldm, st = (n, bots, sd, lvl) => { Object.assign(L.settings, { mode: 'epervier', map: 'epervier', players: n, bots, botLevel: lvl || 'avance', demo: bots === n, seed: sd, format: 'single', epRound: 30 }); L.startGame(); L.settings.demo = false; };
  const run = s => { for (let i = 0; i < s * 120 && L.G.state !== 'over'; i++) L.step(1 / 120); }, C = d => ({ kind: 't', sample: () => ({ dir: d, jump: false }) });"""
MOVES = "() => { " + START + r"""
  st(2, 0, 1); run(4); const G = L.G, m = G.map, p = G.players.find(q => !q.hawk), h = G.players.find(q => q.hawk), res = {}; G.ep.dir = 1; p.leftPocket = true;
  let ok = 0;   // vers la branche mouvante, selon le moment
  for (let f = 0; f < 20; f++) { G.ep.time = 25; m.lift.t = f / 4; h.ctrl = C(0); L.placeAt(h, 700, m.L(3)); h.frozenT = 99; L.placeAt(p, 500, m.L(5) - 1); p.frozenT = 0; p.immuneT = 9; p.ctrl = C(0); for (let i = 0; i < 20; i++) L.step(1 / 120);
    let j = true; p.ctrl = { kind: 't', sample: () => { const c = { dir: -1, jump: j }; j = false; return c; } }; for (let i = 0; i < 150; i++) { L.step(1 / 120); if (i > 10 && p.onGround) { ok += p.ground.s === m.lift; break; } } }
  res.lift = ok;
  const fall = (q, x) => { q.travel = null; q.gone = false; q.frozenT = 0; q.immuneT = 9; L.placeAt(q, x, m.L(3)); q.ctrl = C(0); let seen = false; for (let i = 0; i < 480; i++) { G.ep.time = 25; L.step(1 / 120); seen = seen || !!q.travel; if (seen && !q.travel) break; } return seen && Math.abs(q.x + 13 - 700) < 2; };
  res.fall = [!fall(p, 185), fall(p, 1215), fall(h, 185), fall(h, 1215)]; G.ep.dir = -1; p.leftPocket = true; res.fall.push(fall(p, 185), !fall(p, 1215)); G.ep.dir = 1;
  G.ep.dir = 1; p.travel = null; p.gone = true; p.immuneT = 9; L.placeAt(p, 185, m.L(3)); for (let i = 0; i < 120; i++) { G.ep.time = 5; L.step(1 / 120); } res.fall.push(!p.travel && p.onGround);   // en fin de manche, la planche porte toujours
  const camp = (x, d) => { h.travel = null; h.frozenT = 0; p.immuneT = 9; L.placeAt(h, x, m.L(3) - 30); h.ctrl = C(d); for (let i = 0; i < 100; i++) L.step(1 / 120); return !!h.travel; };
  res.camp = [camp(176, -1), camp(1224, 1)]; return res; }"""
ENDS = "() => { " + START + r"""
  const bad = [];
  for (const lvl of ['debutant', 'avance', 'impossible']) for (const n of [2, 3, 4, 6]) for (let sd = 1; sd <= 8; sd++) { st(n, n, sd, lvl); let all = 0; for (let i = 0; i < 400 * 120 && L.G.state !== 'over'; i++) { L.step(1 / 120); if (L.G.state !== 'over' && L.G.players.every(p => p.hawk)) all++; } if (L.G.state !== 'over' || all) bad.push([lvl, n, sd, L.G.state, all]); }
  // le dernier oiseau devient épervier à un moment inhabituel : juste avant une manche, en pleine chute, en prenant une perle, au temps écoulé
  const force = f => { st(3, 2, 3); run(4); const G = L.G; for (const p of G.players) p.hawk = true; f(G); run(5); if (G.state !== 'over') bad.push('cas forcé ' + f); };
  force(G => { G.state = 'countdown'; G.cd = 1; }); force(G => { G.players[0].travel = { t: 0, dur: 0.9, from: { x: 1, y: 1 }, to: { x: 700, y: 500 }, sx: 1, sy: 1 }; }); force(G => { G.ep.time = 0.001; }); force(G => { G.players[1].safe = true; });
  return bad; }"""

# personne ne reste planté : part du temps passé (hors attente au nid) à moins de 0,7 unité du même endroit depuis 2 s
STILL = "() => { " + START + r"""
  let tot = 0, ko = 0; const where = {};
  for (const lvl of ['debutant', 'intermediaire', 'avance', 'impossible']) for (const n of [3, 4, 6]) for (let sd = 1; sd <= 5; sd++) { st(n, n, sd * 7 + n, lvl); const H = L.G.players.map(() => []);
    for (let i = 0; i < 200 * 120 && L.G.state !== 'over'; i++) { L.step(1 / 120); const G = L.G; if (G.state !== 'play' || i % 12) continue;
      G.players.forEach((p, k) => { const h = H[k]; if (p.travel || p.frozenT > 0 || p.safe || (!p.hawk && !p.leftPocket)) { h.length = 0; return; } tot++; h.push([p.x, p.y]); if (h.length > 20) h.shift(); if (h.length < 20) return;
        const s = j => Math.max(...h.map(q => q[j])) - Math.min(...h.map(q => q[j])); if (s(0) < 70 && s(1) < 130) { ko++; const c = (p.hawk ? 'épervier ' : 'oiseau ') + Math.round(p.x / 100) + ',' + Math.round(p.y / 100); where[c] = (where[c] || 0) + 1; } }); } }
  return [ko / tot, Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 3)]; }"""

async def main():
    bad = 0
    def ok(c, t):
        nonlocal bad
        bad += not c; print(('OK  ' if c else 'ERR ') + t)
    async with game_page() as pg:
        g = await pg.evaluate(GRAPH, 'L') + await pg.evaluate(GRAPH, 'R'); ok(not g, f'toutes les branches atteignables, aucune impasse {g[:4] or ""}')
        r = await pg.evaluate(MOVES)
        ok(r['lift'] >= 6, f"branche mouvante atteinte à {r['lift']} moments sur 20")
        ok(all(r['fall']), f"planche au départ pour l'oiseau seulement, vide à l'arrivée et pour l'épervier {r['fall']}")
        ok(all(r['camp']), 'un épervier ne tient pas devant un nid')
        e = await pg.evaluate(ENDS); ok(not e, f'96 parties de bots et 4 cas forcés : toutes finies {e[:4] or ""}')
        z = await pg.evaluate(STILL); ok(z[0] < .12, f'personne ne reste planté : {z[0] * 100:.1f} % du temps, surtout {z[1]}')
        # « Les Nuages » : mêmes exigences (graphe, parties entières, bots actifs, poussoirs des deux côtés, perles)
        N = lambda js: js.replace("map: 'epervier'", "map: 'nuages'")
        g = await pg.evaluate("() => { const g = __ldm.NAV.nuages_runner, n = g.S.length, out = g.S.map(() => []); for (const e of g.E) out[e[0]].push(e[3]); const m = __ldm.MAP_BUILDERS.nuages(), at = (x, k) => g.S.findIndex(s => x * 100 > s[1] - 1 && x * 100 < s[3] + 1 && Math.abs(s[2] - m.L(k)) < 2), reach = a => { const s = new Set([a]), q = [a]; while (q.length) for (const v of out[q.pop()]) if (!s.has(v)) { s.add(v); q.push(v); } return s; }, a = at(.5, 3), b = at(11.5, 3), bad = []; for (let i = 0; i < n; i++) { if (g.S[i][3] - g.S[i][1] < 16) continue; const r = reach(i); if (!r.has(a) || !r.has(b)) bad.push('impasse ' + g.S[i]); if (!reach(a).has(i)) bad.push('inatteignable ' + g.S[i]); } return bad; }"); ok(not g, f'Les Nuages : tout est atteignable, aucune impasse {g[:4] or ""}')
        e = await pg.evaluate(N(ENDS)); ok(not e, f'Les Nuages : 96 parties de bots et 4 cas forcés, toutes finies {e[:4] or ""}')
        z = await pg.evaluate(N(STILL)); ok(z[0] < .15, f'Les Nuages : personne ne reste planté : {z[0] * 100:.1f} % du temps, surtout {z[1]}')
        r = await pg.evaluate("() => { " + N(START) + " const res = []; for (const d of [1, -1]) for (const y of [3, 4, 5]) { st(3, 0, 1); run(4); const G = L.G, m = G.map, p = G.players.find(q => !q.hawk); if (G.ep.dir !== d) { G.ep.dir = d; G.mode.setupRound(); G.state = 'countdown'; G.cd = .1; run(.3); } for (const q of G.players) q.ctrl = C(0); const k = d > 0 ? y : 3; L.placeAt(p, d > 0 ? (y === 5 ? 25 : 68) : 1160, m.L(k)); run(14); res.push(p.leftPocket && !p.travel); } return res; }"); ok(all(r), f'Les Nuages : le poussoir vide la niche des deux côtés {r}')
        w = await pg.evaluate("() => { " + N(START) + " const w = [0, 0]; for (let sd = 1; sd <= 30; sd++) { st(4, 4, sd, 'avance'); for (let i = 0; i < 300 * 120 && L.G.state !== 'over'; i++) L.step(1 / 120); w[0] += L.G.players.reduce((a, p) => a + (p.nests || 0), 0); w[1] += L.G.ep.round; } return w; }"); ok(w[0] > 25, f'Les Nuages : les oiseaux passent aussi ({w[0]} abris rejoints en {w[1]} manches)')
        # la vraie fin à l'écran, après plusieurs manches ; et le départ n'est signalé qu'une fois (un seul ticket)
        n = await pg.evaluate("() => { " + START + " st(4, 3, 2, 'debutant'); let n = 0, was = false; L.G.players.forEach(p => { if (!p.bot) p.ctrl = C(0); }); for (let i = 0; i < 400 * 120 && L.G.state !== 'over'; i++) { L.step(1 / 120); if (L.G.reported && !was) n++; was = !!L.G.reported; } return [n, L.G.ep.round]; }")
        await pg.wait_for_timeout(1800); scr = await pg.evaluate("document.querySelector('.screen.on') && document.querySelector('.screen.on').id")
        ok(n[0] == 1 and scr == 'scrEnd', f"fin affichée après {n[1]} manche(s), {n[0]} départ signalé")
        ok(not pg.errors, f'aucune erreur {pg.errors[:2] or ""}')
    # en ligne, avec des bots : la partie va jusqu'à sa vraie fin, chez l'hôte et chez l'invité
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local&lag=60'
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        ctx = await b.new_context(viewport={'width': 900, 'height': 560}); H, C = await ctx.new_page(), await ctx.new_page()
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500)
        await salon_join(C, 'Invité', await salon_host(H, 'Hôte')); await salon_set(H, mode='epervier', bots=2, botLevel='avance', format='single')
        for k in range(2):
            await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(3800)
            ids = [None, None]
            for _ in range(170):
                await C.wait_for_timeout(1000)
                ids = [await x.evaluate("document.querySelector('.screen.on') && document.querySelector('.screen.on').id") for x in (H, C)]
                if ids == ['scrEnd', 'scrEnd']: break
                await H.evaluate("() => { const G = __ldm.G; if (G && G.ep && G.ep.time > 12) G.ep.time = 12; }")
            t = await C.inner_text('#ranks'); ok(ids == ['scrEnd', 'scrEnd'] and 'null' not in t, f'en ligne avec 2 bots, partie {k + 1} : fin affichée chez les deux {ids}')
            if ids != ['scrEnd', 'scrEnd']: break
            await H.click('#btnAgain'); await C.click('#btnAgain'); await H.wait_for_timeout(500)
        await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
