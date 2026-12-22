import { EVENT_MS, eventsDuration, type GameEvent, type GameView, type PlayerPublic, type ServerMessages } from '@kepi/shared';
import { now } from './clock';
import { playEvent } from './sound';
import { get, set } from './store';

/** Instant du coup de feu dans la mise en scène d'un tir. */
export const FIRE_AT = 2900;
/** Instant où le gendarme en carton surgit. */
export const POP_AT = 1900;

type Sync = ServerMessages['sync'];
interface Job { view: GameView | null; events: GameEvent[]; end: number; deadline: number }
let queue: Job[] = [];
let running = false;
let epoch = 0;
let key = 0;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function resetDirector() { epoch++; queue = []; running = false; set({ current: null, busy: false, pendingItem: null, aim: null }); }

/** Le serveur a déjà tranché : ici, on rejoue les événements dans l'ordre, à un rythme lisible. */
export function enqueue(m: Sync) {
  const at = performance.now();
  queue.push({ view: m.game, events: m.events, end: at + m.animMs, deadline: at + m.animMs + (m.game?.turn?.remainingMs ?? 0) });
  if (!running) void run(epoch);
}

async function run(mine: number) {
  running = true;
  while (queue.length && mine === epoch) {
    const job = queue[0]!;
    if (job.events.length) set({ busy: true, pendingItem: null, aim: null });
    if (!get().game && job.view) set({ game: preview(job.view, job.events) });
    for (let i = 0; i < job.events.length; i++) {
      const event = job.events[i]!;
      // En retard (onglet en arrière-plan…) : on saute des animations pour recoller au serveur.
      const left = eventsDuration(job.events.slice(i)) + queue.slice(1).reduce((n, j) => n + eventsDuration(j.events), 0);
      const late = left - (queue.at(-1)!.end - performance.now()) > 1500;
      const duration = late ? 0 : EVENT_MS[event.type];
      set({ current: { key: ++key, event, startedAt: now() } });
      if (!late) playEvent(event, get().you);
      const hitAt = event.type === 'shot' ? FIRE_AT : event.type === 'round' ? 2300 : event.type === 'item' ? 1500 : 0;
      const cut = Math.min(hitAt, duration);
      if (cut) await sleep(cut);
      if (mine !== epoch) return;
      patch(event);
      await sleep(duration - cut);
      if (mine !== epoch) return;
    }
    queue.shift();
    set({ game: job.view, deadline: job.deadline, ...(queue.some((j) => j.events.length) ? {} : { busy: false, current: null }) });
  }
  if (mine === epoch) running = false;
}

/** Première vue d'une partie : on masque ce que les animations vont révéler. */
function preview(view: GameView, events: GameEvent[]): GameView {
  if (!events.some((e) => e.type === 'round')) return view;
  return { ...view, turn: null, announced: { live: 0, blank: 0 }, me: { items: [], intel: [] }, players: view.players.map((p) => ({ ...p, itemCount: 0 })) };
}

/** Applique à la vue affichée l'effet visible d'un événement, au bon moment de l'animation. */
function patch(e: GameEvent) {
  const g = get().game;
  if (!g) return;
  const you = get().you;
  const upd = (id: string, f: (p: PlayerPublic) => Partial<PlayerPublic>) => (players: PlayerPublic[]) => players.map((p) => (p.id === id ? { ...p, ...f(p) } : p));
  let players = g.players, me = g.me, rest: Partial<GameView> = {};
  switch (e.type) {
    case 'round':
      players = players.map((p) => (p.alive ? { ...p, itemCount: p.itemCount + 2 } : p));
      me = me && { items: [...me.items, ...e.myItems], intel: [] };
      rest = { round: e.round, announced: { live: e.live, blank: e.blank }, turn: null };
      break;
    case 'shot':
      players = upd(e.hitId, (p) => ({ hp: Math.max(0, p.hp - e.damage) }))(players);
      players = upd(e.shooterId, () => ({ gyro: false }))(players);
      if (e.deflected) players = upd(e.aimedId, () => ({ shield: false }))(players);
      me = me && { ...me, intel: me.intel.filter((i) => i.item !== 'lampe') };
      break;
    case 'item': {
      const delta = e.item === 'cafe' ? 1 : e.item === 'sandwich' ? (e.outcome === 'rotten' ? -1 : 1) : 0;
      players = upd(e.playerId, (p) => ({
        hp: p.hp + delta, itemCount: p.itemCount - 1 + (e.item === 'sachet' ? 1 : 0),
        shield: p.shield || e.item === 'carton', gyro: p.gyro || e.item === 'gyrophare',
      }))(players);
      if (e.targetId) players = upd(e.targetId, (p) => ({
        itemCount: p.itemCount - (e.item === 'sachet' ? 1 : 0), skip: p.skip || e.item === 'gav', forced: p.forced || e.item === 'carnet',
      }))(players);
      if (me && e.playerId === you) {
        const items = [...me.items];
        items.splice(items.indexOf(e.item), 1);
        if (e.stolen) items.push(e.stolen);
        me = { items, intel: e.intel ? [...me.intel, e.intel] : me.intel };
      }
      if (me && e.item === 'fouille') me = { ...me, intel: me.intel.map((i) => ({ ...i, stale: true })) };
      break;
    }
    case 'skip': players = upd(e.playerId, () => ({ skip: false }))(players); break;
    case 'turn':
      players = upd(e.playerId, (p) => ({ forced: e.forced ? false : p.forced }))(players);
      rest = { turn: { playerId: e.playerId, forced: e.forced, itemsLeft: 2, auto: false, remainingMs: 30000 } };
      break;
    case 'out':
      players = upd(e.playerId, () => ({ hp: 0, alive: false, itemCount: 0, shield: false, gyro: false, skip: false, forced: false }))(players);
      if (e.playerId === you) me = { items: [], intel: [] };
      break;
    case 'over': rest = { turn: null }; break;
  }
  set({ game: { ...g, players, me, ...rest } });
}
