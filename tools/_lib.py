"""Outils communs : petit serveur local + navigateur sans écran (Playwright)."""
import os, threading, http.server, functools, socketserver, contextlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

def serve():
    """Sert la racine du dépôt sur un port libre ; renvoie (serveur, url de index.html)."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}/index.html'

@contextlib.asynccontextmanager
async def game_page(viewport=(1100, 640)):
    """Ouvre le jeu dans un Chrome sans écran ; page.errors collecte les erreurs JavaScript."""
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        pg = await b.new_page(viewport={'width': viewport[0], 'height': viewport[1]})
        pg.errors = []
        pg.on('pageerror', lambda e: pg.errors.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and pg.errors.append(m.text))
        await pg.goto(url); await pg.wait_for_timeout(500)
        try: yield pg
        finally:
            await b.close(); srv.shutdown()
