#!/usr/bin/env python3
"""Refait les images de l'écran de chargement (img/) à partir de la scène 3D du trailer : décor, persos du fond, persos de devant, et le titre. Usage : python3 tools/make_poster.py"""
import asyncio, base64, io, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from _lib import CHROME, serve
async def main():
    from playwright.async_api import async_playwright
    from PIL import Image
    srv, url = serve(); base = url.split('?')[0].rsplit('/', 1)[0]
    seul = 'titre' in sys.argv   # « titre » : ne refait que le titre
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for tall, (W, H), (w, h) in () if seul else ((False, (1920, 1080), (1600, 900)), (True, (1080, 1920), (900, 1600))):
            g = await b.new_page(); await g.goto(base + '/manifest.webmanifest')
            await g.evaluate("""async ([W, H]) => { document.body.innerHTML = '<canvas id=c></canvas>'; const T = await import('/vendor/three.module.min.js'), F = await import('/src/trailer/film.js'); window.f = F.buildFilm(T, document.getElementById('c'), { still: true }); f.size(W, H, 1); }""", [W, H])
            for k in (0, 1, 2):
                d = await g.evaluate("([t, k]) => { f.poster(t, k); return document.getElementById('c').toDataURL('image/png'); }", [tall, k]); im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).resize((w, h), 3)
                (im.convert('RGB') if k == 0 else im).save(f"{HERE}/../img/saison-1{'-tel' if tall else ''}-{k}.webp", quality=80, method=6)
            await g.close()
        # le titre taillé dans la banquise (écran de chargement) : même dessin que dans le trailer (src/ui/logo.js)
        g = await b.new_page(); await g.goto(base + '/manifest.webmanifest')
        d = await g.evaluate("async () => { const L = await import('/src/ui/logo.js'), c = document.createElement('canvas'); L.drawLogo(c, false, 1); return c.toDataURL(); }"); Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).resize((1200, 607), 3).save(f'{HERE}/../img/titre.webp', quality=86, method=6); await g.close()
    srv.shutdown()
asyncio.run(main())
