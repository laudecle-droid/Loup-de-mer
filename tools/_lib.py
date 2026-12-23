"""Outils communs : petit serveur local + navigateur sans écran (Playwright)."""
import os, threading, http.server, functools, socketserver, contextlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

def serve():
    """Sert la racine du dépôt sur un port libre ; renvoie (serveur, url de index.html)."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            # tests du jeu : comptes coupés (pas de réseau vers Supabase) ; tools/accounts_test.py branche sa fausse base
            if self.path.split('?')[0] == '/src/account/config.js':
                import re
                src = open(os.path.join(ROOT, 'src/account/config.js'), encoding='utf-8').read()
                body = re.sub(r"(SUPA_(URL|KEY) = )'[^']*'", r"\1''", src).encode()
                self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
                return
            super().do_GET()
    # plusieurs requêtes à la fois (une page qui recharge tout en parallèle ne doit pas bloquer le serveur)
    socketserver.ThreadingTCPServer.daemon_threads = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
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
