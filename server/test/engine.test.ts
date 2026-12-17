import { describe, expect, it } from 'vitest';
import { ITEM_IDS, type ItemId } from '@kepi/shared';
import { Game, projectEvent, type FullEvent } from '../src/engine/game';
import { seededRng, type Rng } from '../src/engine/rng';

const R = true, B = false;
const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
/** Partie à n joueurs où « a » commence, inventaires vides et chargeur imposé. */
function setup(n: number, mag: boolean[], items: Partial<Record<string, ItemId[]>> = {}) {
  let script: number[] = [];
  const base = seededRng(7);
  const rng: Rng = { next: () => (script.length ? script.shift()! : base.next()) };
  const g = new Game(ids.slice(0, n), rng);
  script = [0];
  g.start();
  script = [];
  for (const p of g.players) p.items = [...(items[p.id] ?? [])];
  g._loadForTest(mag);
  return { g, p: (id: string) => g.players.find((x) => x.id === id)!, force: (...v: number[]) => { script = v; } };
}
const types = (e: FullEvent[]) => e.map((x) => x.type);

describe('mise en place', () => {
  it('respecte la composition du chargeur et la distribution, de 2 à 6 joueurs', () => {
    for (let seed = 0; seed < 600; seed++) {
      const n = 2 + (seed % 5);
      const g = new Game(ids.slice(0, n), seededRng(seed));
      const e = g.start()[0]!;
      const mag = g._magForTest();
      expect(mag.length).toBeGreaterThanOrEqual(n);
      expect(mag.length).toBeLessThanOrEqual(2 * n);
      expect(mag).toContain(R); expect(mag).toContain(B);
      expect(mag.filter(Boolean).length).toBe(g.announced.live);
      expect(mag.length).toBe(g.announced.live + g.announced.blank);
      expect(e.type).toBe('round');
      for (const p of g.players) { expect(p.hp).toBe(4); expect(p.items.length).toBe(2); }
    }
  });
  it('distribue tous les objets avec des probabilités proches', () => {
    const count: Record<string, number> = {};
    for (let s = 0; s < 3000; s++) { const g = new Game(ids, seededRng(s)); g.start(); for (const p of g.players) for (const i of p.items) count[i] = (count[i] ?? 0) + 1; }
    for (const i of ITEM_IDS) expect(Math.abs(count[i]! / 36000 - 0.1)).toBeLessThan(0.01);
  });
});

describe('tirs', () => {
  it('réelle sur adversaire : 1 dégât, joueur suivant', () => {
    const { g, p } = setup(3, [R, B, B]);
    g.shoot('a', 'c');
    expect(p('c').hp).toBe(3); expect(g.turn!.playerId).toBe('b');
  });
  it('réelle sur soi : tour perdu', () => {
    const { g, p } = setup(3, [R, B, B]);
    g.shoot('a', 'a');
    expect(p('a').hp).toBe(3); expect(g.turn!.playerId).toBe('b');
  });
  it('à blanc sur adversaire : joueur suivant', () => {
    const { g } = setup(3, [B, R, B]);
    g.shoot('a', 'b'); expect(g.turn!.playerId).toBe('b');
  });
  it('à blanc sur soi : rejoue avec une limite d’objets remise à zéro', () => {
    const { g } = setup(2, [B, R, B], { a: ['lampe', 'lampe', 'lampe'] });
    g.useItem('a', 'lampe'); g.useItem('a', 'lampe');
    expect(() => g.useItem('a', 'lampe')).toThrow(/2 objets/);
    const e = g.shoot('a', 'a');
    expect(g.turn).toEqual({ playerId: 'a', forced: false, itemsUsed: 0 });
    expect(e.at(-1)).toMatchObject({ type: 'turn', replay: true });
    g.useItem('a', 'lampe');
  });
  it('refuse de jouer hors de son tour ou sur un mort', () => {
    const { g, p } = setup(3, [R, B, B]);
    expect(() => g.shoot('b', 'a')).toThrow(/pas ton tour/);
    p('c').hp = 1; g.shoot('a', 'c');
    expect(p('c').alive).toBe(false);
    expect(() => g.shoot('b', 'c')).toThrow(/Cible/);
  });
  it('dernière balle à blanc sur soi : nouvelle manche, premier joueur décalé, objets conservés', () => {
    const { g, p } = setup(3, [B], { a: ['cafe'] });
    const e = g.shoot('a', 'a');
    expect(types(e)).toEqual(['shot', 'round', 'turn']);
    expect(g.turn!.playerId).toBe('b');
    expect(p('a').items.length).toBe(3); expect(p('a').items[0]).toBe('cafe');
  });
  it('le premier joueur saute les morts', () => {
    const { g, p } = setup(3, [R], {});
    p('b').hp = 1; g.shoot('a', 'b');
    expect(g.round).toBe(2); expect(g.turn!.playerId).toBe('c');
  });
  it('élimination : perd ses objets ; dernier vivant gagne aussitôt', () => {
    const { g, p } = setup(2, [R, B], { b: ['cafe'] });
    p('b').hp = 1; p('b').forced = true;
    expect(types(g.shoot('a', 'b'))).toEqual(['shot', 'out', 'over']);
    expect(g.winnerId).toBe('a'); expect(p('b').items).toEqual([]); expect(p('b').forced).toBe(false);
    expect(() => g.shoot('a', 'a')).toThrow(/terminée/);
  });
});

describe('objets', () => {
  it('café : +1 PV, refusé à 4 PV', () => {
    const { g, p } = setup(2, [B, R], { a: ['cafe', 'cafe'] });
    expect(() => g.useItem('a', 'cafe')).toThrow(/tous tes PV/);
    expect(p('a').items.length).toBe(2);
    p('a').hp = 2; g.useItem('a', 'cafe'); expect(p('a').hp).toBe(3);
  });
  it('sandwich : soigne à 75 %, sinon périmé, et peut tuer', () => {
    const { g, p, force } = setup(3, [B, R, B], { a: ['sandwich', 'sandwich'] });
    p('a').hp = 1; force(0.74); g.useItem('a', 'sandwich'); expect(p('a').hp).toBe(2);
    p('a').hp = 1; force(0.75);
    expect(types(g.useItem('a', 'sandwich'))).toEqual(['item', 'out', 'turn']);
    expect(p('a').alive).toBe(false); expect(g.turn!.playerId).toBe('b');
  });
  it('gendarme en carton : dévie (tireur compris), jamais vers son propriétaire, un seul usage', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 60; k++) {
      const { g, p, force } = setup(4, [R, B, B, B]);
      p('b').shield = true; force(k / 60);
      const e = g.shoot('a', 'b')[0] as Extract<FullEvent, { type: 'shot' }>;
      expect(e.deflected).toBe(true); seen.add(e.hitId);
      expect(p('b').hp).toBe(4); expect(p('b').shield).toBe(false);
    }
    expect([...seen].sort()).toEqual(['a', 'c', 'd']);
  });
  it('gendarme : pas de second rebond, et consommé par une balle à blanc', () => {
    const { g, p, force } = setup(3, [R, B, B]);
    p('b').shield = p('c').shield = true; force(0.9);
    g.shoot('a', 'b');
    expect(p('c').hp).toBe(3); expect(p('c').shield).toBe(true);
    const t = setup(2, [B, R]); t.p('b').shield = true;
    t.g.shoot('a', 'b');
    expect(t.p('b').shield).toBe(false);
    expect(t.g.turn!.playerId).toBe('b'); // dévié sur le tireur à blanc : il ne rejoue pas
  });
  it('gyrophare : 2 dégâts, perdu à blanc, transféré si dévié, non cumulable', () => {
    const { g, p } = setup(2, [R, B, R], { a: ['gyrophare', 'gyrophare'] });
    g.useItem('a', 'gyrophare');
    expect(() => g.useItem('a', 'gyrophare')).toThrow(/déjà/);
    p('b').shield = true; g.shoot('a', 'b');
    expect(p('a').hp).toBe(2); expect(p('b').hp).toBe(4);
    const t = setup(2, [B, R, R], { a: ['gyrophare'] });
    t.g.useItem('a', 'gyrophare'); t.g.shoot('a', 'a'); t.g.shoot('a', 'b');
    expect(t.p('b').hp).toBe(3);
  });
  it('lampe et éthylotest : exacts, privés, y compris en fin de chargeur', () => {
    const { g } = setup(3, [R, R], { a: ['lampe', 'ethylotest'] });
    const l = g.useItem('a', 'lampe')[0]!, e = g.useItem('a', 'ethylotest')[0]!;
    expect(projectEvent(l, 'a')).toMatchObject({ intel: { live: true } });
    expect(projectEvent(e, 'a')).toMatchObject({ intel: { live: 2, among: 2 } });
    expect(projectEvent(l, 'b')).not.toHaveProperty('intel');
    expect(projectEvent(e, 'c')).not.toHaveProperty('intel');
  });
  it('sachet : vole un objet, secret pour les tiers, refusé si inventaire vide', () => {
    const { g, p } = setup(3, [B, R, B], { a: ['sachet', 'sachet'], b: ['fouille'] });
    expect(() => g.useItem('a', 'sachet', 'c')).toThrow(/aucun objet/);
    expect(() => g.useItem('a', 'sachet', 'a')).toThrow(/adversaire/);
    const e = g.useItem('a', 'sachet', 'b')[0]!;
    expect(p('a').items).toContain('fouille'); expect(p('b').items).toEqual([]);
    expect(projectEvent(e, 'b')).toHaveProperty('stolen', 'fouille');
    expect(projectEvent(e, 'c')).not.toHaveProperty('stolen');
    g.useItem('a', 'fouille'); // utilisable dans le même tour
  });
  it('garde à vue : saute un tour, et pas deux fois de suite', () => {
    const { g } = setup(2, [B, B, B, B, R], { a: ['gav', 'gav'] });
    g.useItem('a', 'gav', 'b');
    expect(() => g.useItem('a', 'gav', 'b')).toThrow(/déjà/);
    expect(types(g.shoot('a', 'b'))).toEqual(['shot', 'skip', 'turn']);
    expect(g.turn!.playerId).toBe('a');
    expect(() => g.useItem('a', 'gav', 'b')).toThrow(/laisse-le/);
    g.shoot('a', 'b'); g.shoot('b', 'a');
    g.useItem('a', 'gav', 'b');
  });
  it('carnet : tir sur soi obligatoire, objets permis, gendarme inutile, rejeu libre', () => {
    const { g, p } = setup(2, [B, B, B, R], { a: ['carnet'], b: ['fouille', 'carton'] });
    g.useItem('a', 'carnet', 'b'); g.shoot('a', 'b');
    expect(g.turn).toMatchObject({ playerId: 'b', forced: true });
    g.useItem('b', 'carton');
    expect(() => g.shoot('b', 'a')).toThrow(/Carnet/);
    const e = g.shoot('b', 'b')[0];
    expect(e).toMatchObject({ hitId: 'b', deflected: false, forced: true });
    expect(p('b').shield).toBe(true);
    expect(g.turn).toMatchObject({ playerId: 'b', forced: false });
    g.shoot('b', 'a');
  });
  it('garde à vue + carnet : saute d’abord, se tire dessus ensuite', () => {
    const { g } = setup(2, [B, B, B, R], { a: ['carnet', 'gav'] });
    g.useItem('a', 'carnet', 'b'); g.useItem('a', 'gav', 'b');
    g.shoot('a', 'b');
    expect(g.turn!.playerId).toBe('a');
    g.shoot('a', 'b');
    expect(g.turn).toMatchObject({ playerId: 'b', forced: true });
  });
  it('fouille : mêmes balles, renseignements périmés', () => {
    const { g, p } = setup(2, [R, B, B, R, B, R], { a: ['ethylotest', 'fouille'] });
    g.useItem('a', 'ethylotest'); g.useItem('a', 'fouille');
    expect(g._magForTest().filter(Boolean).length).toBe(3);
    expect(p('a').intel[0]!.stale).toBe(true);
  });
  it('les effets survivent au changement de manche', () => {
    const { g, p } = setup(3, [B], { a: ['carton', 'gav'] });
    g.useItem('a', 'carton'); g.useItem('a', 'gav', 'b');
    const e = g.shoot('a', 'c');
    expect(p('a').shield).toBe(true);
    expect(types(e)).toEqual(['shot', 'round', 'skip', 'turn']); // b devait commencer
    expect(g.turn!.playerId).toBe('c');
  });
});

describe('absences', () => {
  it('éliminer le joueur dont c’est le tour passe la main, et peut finir la partie', () => {
    const { g } = setup(3, [B, R, B]);
    expect(types(g.eliminate('a', 'absence'))).toEqual(['out', 'turn']);
    expect(g.turn!.playerId).toBe('b');
    expect(types(g.eliminate('c', 'abandon'))).toEqual(['out', 'over']);
    expect(g.winnerId).toBe('b');
  });
});

it('4000 parties aléatoires : invariants tenus, toujours un vainqueur', () => {
  for (let seed = 0; seed < 4000; seed++) {
    const rng = seededRng(seed), n = 2 + (seed % 5);
    const g = new Game(ids.slice(0, n), seededRng(seed + 1e6), { suddenDeath: seed % 2 === 0 });
    g.start();
    let steps = 0;
    while (!g.winnerId) {
      if (++steps > 5000) throw new Error('partie interminable ' + seed);
      const me = g.players.find((p) => p.id === g.turn!.playerId)!;
      const alive = g.players.filter((p) => p.alive);
      expect(me.alive).toBe(true);
      const target = alive[Math.floor(rng.next() * alive.length)]!.id;
      try {
        if (rng.next() < 0.5 && me.items.length) g.useItem(me.id, me.items[0]!, target);
        else g.shoot(me.id, g.turn!.forced ? me.id : target);
      } catch (e) { if ((e as Error).constructor.name !== 'RuleError') throw e; }
      if (!g.winnerId) expect(g._magForTest().length).toBeGreaterThan(0);
      for (const p of g.players) if (p.hp < 0 || p.hp > 4 || p.alive !== p.hp > 0) throw new Error('PV ' + seed);
    }
    expect(g.players.filter((p) => p.alive).length).toBe(1);
  }
});
