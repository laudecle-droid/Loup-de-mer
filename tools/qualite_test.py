"""Qualité automatique : elle baisse par paliers sur un appareil lent, ne bouge pas s'il suit, et revient si baisser n'aide pas.
Usage : python3 tools/qualite_test.py"""
import asyncio, sys
from _lib import game_page
JS = """async f => { const m = await import('./src/render/canvas.js'), cv = document.getElementById('cv'), w0 = cv.width, out = []; const F = new Function('q', 'return ' + f); let last = 1; for (let i = 0; i < 1500; i++) { m.qualityTick(F(m.quality())); if (m.quality() !== last) { last = m.quality(); out.push(last); } } return [out, m.quality(), +(cv.width / w0).toFixed(2)]; }"""
async def main():
    bad = 0
    for nom, f, veut in (('appareil qui suit', '16.7', lambda r: r[0] == [] and r[2] == 1), ('appareil lent, que baisser soulage', '14 + 22 * q * q', lambda r: r[1] < .7 and r[2] < .72), ('écran bridé à 30 images', '33.3', lambda r: r[0] == [.82, 1] and r[2] == 1), ('un seul à-coup', 'Math.random() < .01 ? 90 : 16.7', lambda r: r[0] == [])):
        async with game_page((900, 420)) as pg:
            r = await pg.evaluate(JS, f); ok = veut(r) and not pg.errors; bad += not ok; print('OK   ' if ok else 'ÉCHEC', nom, r)
    sys.exit(bool(bad))
asyncio.run(main())
