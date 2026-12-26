"""Mise à jour : une version plus récente en ligne affiche la barre et son bouton sur les menus, jamais en partie ; une plus ancienne ne dit rien ; les Paramètres savent vérifier.
Usage : python3 tools/version_test.py"""
import asyncio, sys
from _lib import game_page
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
async def main():
    async with game_page((852, 393)) as pg:
        await pg.evaluate("sessionStorage.setItem('ldm-reload','99.1')")   # le rechargement automatique a déjà été tenté
        ver = {'v': '1.2'}
        async def f(r): await r.fulfill(body=f"export const VERSION = '{ver['v']}';", content_type='text/javascript')
        await pg.route('**/src/core/config.js', f); chk = "import('./src/ui/install.js').then(m=>m.checkUpdate(true))"
        ok(await pg.evaluate(chk) == '' and await pg.is_hidden('#updBar'), 'serveur en retard : rien à signaler')
        ver['v'] = '99.1'; ok(await pg.evaluate(chk) == '99.1' and await pg.is_visible('#updBar') and 'réessaie' in await pg.inner_text('#updBar'), 'déjà rechargé, pas encore arrivée : la barre le dit')
        ver['v'] = '99.2'; await pg.evaluate(chk); t = await pg.inner_text('#updBar'); ok('99.2' in t and 'Recharger' in t, 'barre : ' + repr(t)); await pg.wait_for_timeout(600); await pg.screenshot(path='/tmp/maj1.png')
        await pg.evaluate("sessionStorage.setItem('ldm-reload','99.2')"); await pg.evaluate("()=>{__ldm.startGame()}"); await pg.wait_for_timeout(400); ok(await pg.is_hidden('#updBar'), 'en partie : la barre se cache'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.click('#btnQuit'); await pg.wait_for_timeout(500); ok(await pg.is_visible('#updBar'), 'de retour au menu : elle revient')
        await pg.click('#btnCfg'); await pg.wait_for_timeout(500); t = await pg.inner_text('#cfgVer'); ok('99.2' in t and 'Recharger' in t, 'Paramètres : ' + repr(t)); await pg.screenshot(path='/tmp/maj2.png')
        await pg.unroute('**/src/core/config.js'); await pg.evaluate("document.querySelector('#cfgVer button').click()"); await pg.wait_for_timeout(2500); await pg.wait_for_function('window.__ldm'); await pg.wait_for_timeout(500)
        await pg.click('#btnCfg'); await pg.wait_for_timeout(700); t = await pg.inner_text('#cfgVer'); ok('la dernière' in t and await pg.is_hidden('#updBar'), 'rechargé : à jour, plus de barre ' + repr(t))
        ok(not pg.errors, f'aucune erreur {pg.errors[:2]}')
    print('Version :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
