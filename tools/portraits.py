"""Régénère les vignettes des personnages et des objets (client de dev lancé sur 5173)."""
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(__file__).parent.parent / 'client/public'
CH = 'adjudant stagiaire motard brigadiere maitrechien radar'.split()
IT = 'sandwich cafe carton lampe ethylotest gyrophare sachet gav carnet fouille'.split()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 540, 'height': 540})
    pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto('http://localhost:5173/?portraits'); pg.wait_for_function('window.__r3f && window.__kepi')
    pg.evaluate('__kepi.freeze(1200)')
    for n in CH + IT:
        pg.evaluate('n => __pick(n)', n); pg.wait_for_timeout(250)
        d = pg.evaluate("""() => { const s = __r3f, r = s.gl.render; s.gl.render = () => {}; window.__t ??= 1; for (let i = 1; i < 30; i++) s.advance(__t += 0.05); s.gl.render = r; s.advance(__t += 0.05); return s.gl.domElement.toDataURL() }""")
        im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1])))
        sub, size = ('portraits', 300) if n in CH else ('items', 128)
        im.resize((size, size), Image.LANCZOS).save(OUT / sub / f'{n}.webp', quality=88)
    b.close()
