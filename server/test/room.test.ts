import { Client, type Room } from '@colyseus/sdk';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { ROOM_NAME, type ClientMessages, type ServerMessages } from '@kepi/shared';
import { tuning } from '../src/BrigadeRoom';
import { createServer } from '../src/server';

const PORT = 25991;
const server = createServer();
type Sync = ServerMessages['sync'];

class Player {
  last!: Sync; all: Sync[] = []; refus: string[] = [];
  constructor(public room: Room) { this.bind(room); }
  bind(room: Room) {
    this.room = room;
    room.reconnection.enabled = false;
    room.onMessage('sync', (m: Sync) => { this.last = m; this.all.push(m); });
    room.onMessage('refus', (m: { reason: string }) => this.refus.push(m.reason));
    room.onMessage('*', () => {});
  }
  send<K extends keyof ClientMessages>(k: K, m: ClientMessages[K]) { this.room.send(k, m); }
  get id() { return this.room.sessionId; }
  get myTurn() { return this.last?.game?.turn?.playerId === this.id; }
}
const client = () => new Client(`ws://localhost:${PORT}`);
const create = async (name: string) => new Player(await client().create(ROOM_NAME, { name }));
const join = async (code: string, name: string) => new Player(await client().joinById(code, { name }));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => unknown, what: string, ms = 8000) {
  const t = Date.now();
  while (!cond()) { if (Date.now() - t > ms) throw new Error('délai dépassé : ' + what); await sleep(5); }
}

beforeAll(async () => { Object.assign(tuning, { speed: 0.004, turnMs: 400, reconnectMs: 1500, lobbyGraceMs: 200 }); await server.listen(PORT); });
afterAll(() => server.gracefullyShutdown(false));

it('salon : code privé, personnages uniques, hôte transféré, complet et verrouillé', async () => {
  const a = await create('Ana');
  await until(() => a.last, 'sync');
  const code = a.last.lobby.code;
  expect(code).toMatch(/^[A-Z2-9]{4}$/);
  const b = await join(code, 'Ana');
  await until(() => a.last.lobby.players.length === 2 && b.last, 'b');
  expect(a.last.lobby.players[1]!.name).toBe('Ana 2');
  const mine = a.last.lobby.players[0]!.character;
  b.send('character', { id: mine });
  await until(() => b.refus.length, 'refus');
  b.send('start', {}); await sleep(30);
  expect(b.last.lobby.phase).toBe('lobby');
  for (let i = 0; i < 6; i++) a.send('addBot', {});
  await until(() => a.last.lobby.players.length === 6, 'bots');
  expect(new Set(a.last.lobby.players.map((p) => p.character)).size).toBe(6);
  const c = await join(code, 'Cyril'); // un bot laisse sa place
  await until(() => c.last?.lobby.players.length === 6, 'remplacement');
  await a.room.leave();
  await until(() => b.last.lobby.hostId === b.id, 'nouvel hôte');
  b.send('start', {});
  await until(() => b.last.game, 'partie');
  await expect(join(code, 'Retard')).rejects.toThrow();
  await b.room.leave(); await c.room.leave();
  await expect(join('ZZZZ', 'Perdu')).rejects.toThrow();
});

it('partie complète à 3 humains + 1 bot, sans fuite de secret, puis revanche', async () => {
  const a = await create('A'); await until(() => a.last, 'a');
  const b = await join(a.last.lobby.code, 'B'), c = await join(a.last.lobby.code, 'C');
  a.send('addBot', {});
  await until(() => a.last.lobby.players.length === 4, '4');
  a.send('start', {});
  await until(() => c.last?.game, 'début');
  const others = [a, b, c].find((p) => !p.myTurn)!;
  others.send('shoot', { targetId: others.id });
  await until(() => others.refus.length || others.myTurn, 'refus hors tour');
  const t0 = Date.now();
  const acted = new Map<Player, number>(); // une seule action par état reçu
  while (a.last.lobby.phase !== 'over') {
    if (Date.now() - t0 > 40000) throw new Error('trop long');
    for (const p of [a, b, c]) if (p.myTurn && acted.get(p) !== p.all.length) {
      acted.set(p, p.all.length);
      const g = p.last.game!, foe = g.players.find((x) => x.alive && x.id !== p.id);
      if (g.me!.items.length && g.turn!.itemsLeft && Math.random() < 0.6) p.send('useItem', { item: g.me!.items[0]!, targetId: foe?.id });
      else p.send('shoot', { targetId: g.turn!.forced || Math.random() < 0.3 ? p.id : foe!.id });
    }
    await sleep(8);
  }
  await until(() => [a, b, c].every((p) => p.last.lobby.phase === 'over'), 'fin pour tous');
  expect(a.last.game!.winnerId).toBeTruthy(); expect(a.last.game!.awards).toBeTruthy();
  for (const p of [a, b, c]) {
    const raw = JSON.stringify(p.all);
    expect(raw).not.toMatch(/"(mag|dealt|left)"/);
    for (const s of p.all) {
      for (const pl of s.game?.players ?? []) { expect(pl).not.toHaveProperty('items'); expect(pl).not.toHaveProperty('intel'); }
      for (const e of s.events) if (e.type === 'item') {
        if (e.playerId !== p.id) expect(e).not.toHaveProperty('intel');
        if (e.playerId !== p.id && e.targetId !== p.id) expect(e).not.toHaveProperty('stolen');
      }
    }
  }
  a.send('start', {});
  await until(() => c.last.lobby.phase === 'playing' && c.last.game!.round === 1, 'revanche');
  for (const p of [a, b, c]) await p.room.leave();
}, 60000);

it('déconnexion : place conservée, retour à l’identique, puis élimination et retour en spectateur', async () => {
  Object.assign(tuning, { turnMs: 60000 });
  const a = await create('A'); await until(() => a.last, 'a');
  const b = await join(a.last.lobby.code, 'B'), c = await join(a.last.lobby.code, 'C');
  await until(() => a.last.lobby.players.length === 3, '3');
  a.send('start', {});
  await until(() => [a, b, c].every((p) => p.last?.game), 'début');
  const x = [a, b, c].find((p) => p.myTurn)!, w = [a, b, c].find((p) => p !== x)!;
  const before = x.last.game!.me!;
  let token = x.room.reconnectionToken;
  x.room.connection.close();
  await until(() => w.last.game!.players.some((p) => p.id === x.id && !p.connected), 'absence vue');
  x.bind(await client().reconnect(token));
  const n = x.all.length; await until(() => x.all.length > n, 'resync');
  expect(x.last.game!.me).toEqual(before);
  expect(x.last.game!.turn!.auto).toBe(false);
  token = x.room.reconnectionToken;
  x.room.connection.close();
  await until(() => w.last.game!.players.some((p) => p.id === x.id && !p.alive), 'élimination après délai', 5000);
  x.bind(await client().reconnect(token));
  const k = x.all.length; await until(() => x.all.length > k, 'spectateur');
  expect(x.last.game!.players.find((p) => p.id === x.id)!.alive).toBe(false);
  const rest = [a, b, c].filter((p) => p !== x);
  await rest[0]!.room.leave(); // abandon → l'autre gagne
  await until(() => rest[1]!.last.game!.winnerId === rest[1]!.id, 'victoire par forfait');
  await rest[1]!.room.leave(); await x.room.leave();
}, 20000);

it('joueur inactif : le serveur tire à sa place à la fin du chrono', async () => {
  Object.assign(tuning, { turnMs: 150 });
  const a = await create('A'); await until(() => a.last, 'a');
  a.send('addBot', {}); await until(() => a.last.lobby.players.length === 2, '2');
  a.send('start', {});
  await until(() => a.all.some((s) => s.events.some((e) => e.type === 'shot' && e.shooterId === a.id && e.aimedId === a.id)), 'tir auto');
  await a.room.leave();
});
