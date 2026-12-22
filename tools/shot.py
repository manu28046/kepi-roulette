"""Captures de contrôle : fige l'horloge, joue un scénario et photographie des instants choisis."""
import sys, json
from playwright.sync_api import sync_playwright
CH = 'adjudant stagiaire motard brigadiere maitrechien radar'.split()
def players(n, **over):
    out = []
    for i in range(n):
        d = dict(id=f'p{i}', seat=i, name=['Toi','Ginette','Bébert','Monique','Dédé','Josiane'][i], character=CH[i], hp=4-(i%3), alive=True, itemCount=i+1, connected=True, isBot=i>0, shield=False, gyro=False, skip=False, forced=False, skipImmune=False)
        d.update(over.get(f'p{i}', {})); out.append(d)
    return out
def game(n=6, turn='p0', items=('cafe','lampe','gav','gav','gyrophare'), intel=(), **over):
    return dict(round=2, announced=dict(live=4, blank=3), players=players(n, **over), turn=dict(playerId=turn, forced=False, itemsLeft=2, auto=False, remainingMs=30000), me=dict(items=list(items), intel=list(intel)), winnerId=None, awards=None)
def lobby(phase='playing', n=6):
    return dict(code='K7PM', hostId='p0', phase=phase, options=dict(suddenDeath=False), players=[{k: p[k] for k in ('id','name','character','isBot','connected')} for p in players(n)])
class Stage:
    def __init__(self, w=1280, h=720):
        self.p = sync_playwright().start(); self.b = self.p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        self.pg = self.b.new_page(viewport=dict(width=w, height=h)); self.pg.on('pageerror', lambda e: print('PAGEERR', e)); self.pg.on('console', lambda m: print('CONSOLE', m.text[:300]) if m.type in ('error',) else None)
        self.pg.goto('http://localhost:5173/?still'); self.pg.wait_for_function('window.__r3f && window.__kepi', timeout=30000); self.pg.wait_for_timeout(500)
    def set(self, st): self.pg.evaluate('s => __kepi.set(s)', st); self.pg.wait_for_timeout(120)
    def snap(self, path, t=20000, event=None, at=0, warm=45):
        if event: self.pg.evaluate('([e,t,at]) => __kepi.set({current:{key:Math.random(),event:e,startedAt:t-at},busy:true})', [event, t, at]); self.pg.wait_for_timeout(120)
        else: self.pg.evaluate('() => __kepi.set({current:null,busy:false,deadline:performance.now()+23000})')
        self.pg.evaluate("""([t,n]) => { const s = __r3f, r = s.gl.render; window.__t ??= 1; s.gl.render = () => {};
          for (let i = n; i > 0; i--) { __kepi.freeze(t - Math.min(i, 8) * 16); s.advance(__t += 0.05); } __kepi.freeze(t); s.advance(__t += 0.016); s.gl.render = r; s.advance(__t += 0.001); }""", [t, warm])
        self.pg.wait_for_timeout(150); self.pg.screenshot(path=path)
    def close(self): self.b.close(); self.p.stop()
