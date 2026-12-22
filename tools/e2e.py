"""Partie réelle jouée par l'interface, dans deux navigateurs (+ 1 bot), avec rafraîchissement en cours de route."""
import sys, time, random
from playwright.sync_api import sync_playwright
URL = sys.argv[1]; errors = []
def page(b, name):
    c = b.new_context(viewport=dict(width=960, height=600), permissions=['clipboard-write'] ); p = c.new_page()
    p.on('pageerror', lambda e: errors.append(f'{name}: {e} {e.stack[:500]}')); p.on('console', lambda m: errors.append(f'{name}: {m.text[:200]}') if m.type == 'error' else None)
    p.goto(URL); p.get_by_label('3D').select_option('basse'); p.get_by_label("Nom de l’agent").fill(name); return p
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    a = page(b, 'Ana'); a.get_by_role('button', name='Ouvrir un salon').click()
    code = a.locator('.code').inner_text(timeout=60000); print('salon', code)
    z = page(b, 'Zoé'); z.get_by_label("Code reçu d’un collègue").fill(code); z.get_by_role('button', name='Rejoindre').click(); z.locator('.code').wait_for()
    z.locator('.card:not([disabled])').last.click()
    a.get_by_role('button', name='Ajouter un bot').click(); a.locator('.roster li').nth(2).wait_for()
    a.get_by_role('button', name='Lancer la partie').click()
    a.locator('.announce').wait_for(timeout=60000); time.sleep(2); a.screenshot(path='/tmp/e_round.png')
    t0 = time.time(); reloaded = False; turns = items = 0; shot = False
    while time.time() - t0 < 560:
        if a.locator('.report').count(): break
        for p in (a, z):
            if p.locator('.aim').count() == 0: continue
            if p is z and not reloaded:
                hand = z.locator('.hand').inner_text(); z.reload(); z.locator('.hud').wait_for(timeout=60000); time.sleep(2)
                print('rafraîchi : main identique =', hand == z.locator('.hand').inner_text(), '| toujours son tour =', z.locator('.aim').count() == 1); reloaded = True; continue
            try:
                it = p.locator('.item:not([disabled])')
                if it.count() and random.random() < .6:
                    it.first.click(timeout=6000); items += 1
                    if p.get_by_text('sur qui ?').count(): p.locator('.chip:not([disabled])').first.click(timeout=6000); p.get_by_role('button', name='Utiliser').click(timeout=6000)
                else:
                    ch = p.locator('.chip:not([disabled])'); ch.nth(1 if ch.count() > 1 else 0).click(timeout=6000); p.get_by_role('button', name='Tirer').click(timeout=6000); turns += 1
                time.sleep(.5)
            except Exception as e: print('raté', str(e)[:90].replace('\n', ' '))
        if not shot and a.locator('.verdict').count(): a.screenshot(path='/tmp/e_shot.png'); shot = True
        time.sleep(.15)
    print(f'{time.time()-t0:.0f}s, {turns} tirs et {items} objets via l’interface')
    for n, p in (('a', a), ('z', z)): p.locator('.report').wait_for(timeout=20000); print(n, p.locator('.winner h2').inner_text())
    time.sleep(1); a.screenshot(path='/tmp/e_end.png')
    a.get_by_role('button', name='Retour au salon').click(); z.locator('.code').wait_for(timeout=8000); print('retour au salon ok')
    z.get_by_role('button', name='Quitter').click(); z.get_by_role('button', name='Ouvrir un salon').wait_for(); time.sleep(.5); print('joueurs restants', a.locator('.roster li').count())
    print('ERREURS', errors); b.close()
