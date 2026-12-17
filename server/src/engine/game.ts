import {
  HEAL_ITEMS, ITEMS, ITEMS_PER_ROUND, ITEM_IDS, LIVE_RATIO_MAX, LIVE_RATIO_MIN, MAX_HP, MAX_ITEMS_PER_TURN,
  SUDDEN_DEATH_ROUND, itemRefusal, type Award, type GameEvent, type Intel, type ItemId,
} from '@kepi/shared';
import { intBetween, pick, shuffle, type Rng } from './rng';

/**
 * Moteur de règles pur : aucune dépendance à Colyseus, au réseau ou au temps.
 * Chaque action renvoie la liste ordonnée des événements produits, secrets
 * compris ; `projectEvent` retire ce qu'un joueur donné n'a pas le droit de voir.
 */
export type FullEvent =
  | { type: 'round'; round: number; live: number; blank: number; starterId: string; dealt: Record<string, ItemId[]> }
  | Exclude<GameEvent, { type: 'round' }>;

export class RuleError extends Error {}

export interface Stats { shots: number; hits: number; selfShots: number; selfHits: number; blanksOnOthers: number; items: number; stolen: number; heals: number; rotten: number; damage: number; skipped: number }
export interface EnginePlayer {
  id: string; hp: number; alive: boolean; items: ItemId[]; intel: Intel[];
  shield: boolean; gyro: boolean; skip: boolean; skipImmune: boolean; forced: boolean;
  stats: Stats;
}
export interface GameOptions { suddenDeath?: boolean }
type OutReason = 'tir' | 'sandwich' | 'absence' | 'abandon';

const newStats = (): Stats => ({ shots: 0, hits: 0, selfShots: 0, selfHits: 0, blanksOnOthers: 0, items: 0, stolen: 0, heals: 0, rotten: 0, damage: 0, skipped: 0 });

export class Game {
  /** Dans l'ordre horaire des sièges. */
  readonly players: EnginePlayer[];
  round = 0;
  announced = { live: 0, blank: 0 };
  turn: { playerId: string; forced: boolean; itemsUsed: number } | null = null;
  winnerId: string | null = null;
  /** SECRET : ne quitte jamais le serveur. true = balle réelle, index 0 = prochaine. */
  private mag: boolean[] = [];
  private starter = 0;
  private events: FullEvent[] = [];

  constructor(ids: string[], private rng: Rng, private options: GameOptions = {}) {
    if (ids.length < 2) throw new RuleError('Il faut au moins 2 joueurs.');
    this.players = ids.map((id) => ({
      id, hp: MAX_HP, alive: true, items: [], intel: [],
      shield: false, gyro: false, skip: false, skipImmune: false, forced: false, stats: newStats(),
    }));
  }

  // ───────────── Actions ─────────────

  start(): FullEvent[] {
    return this.collect(() => {
      this.starter = intBetween(this.rng, 0, this.players.length - 1);
      this.newRound();
    });
  }

  useItem(playerId: string, item: ItemId, targetId?: string): FullEvent[] {
    const me = this.requireTurn(playerId);
    const turn = this.turn!;
    const def = ITEMS[item];
    if (!def) throw new RuleError('Objet inconnu.');
    if (turn.itemsUsed >= MAX_ITEMS_PER_TURN) throw new RuleError(`${MAX_ITEMS_PER_TURN} objets maximum par tour.`);
    const slot = me.items.indexOf(item);
    if (slot < 0) throw new RuleError('Tu n’as pas cet objet.');
    let target: EnginePlayer | null = null;
    if (def.target === 'opponent') {
      target = this.players.find((p) => p.id === targetId) ?? null;
      if (!target || !target.alive || target === me) throw new RuleError('Il faut viser un adversaire en vie.');
    }
    const refusal = itemRefusal(item, me, target && { ...target, itemCount: target.items.length });
    if (refusal) throw new RuleError(refusal);

    return this.collect(() => {
      me.items.splice(slot, 1);
      turn.itemsUsed++;
      me.stats.items++;
      const event: Extract<FullEvent, { type: 'item' }> = { type: 'item', playerId, item, targetId: target?.id ?? null, outcome: 'ok' };
      this.events.push(event);
      switch (item) {
        case 'cafe': me.hp++; me.stats.heals++; break;
        case 'sandwich':
          if (this.rng.next() < 0.75) { me.hp++; me.stats.heals++; }
          else {
            event.outcome = 'rotten';
            me.hp--; me.stats.rotten++;
            if (me.hp <= 0 && !this.out(me, 'sandwich')) this.nextTurn(me);
          }
          break;
        case 'carton': me.shield = true; break;
        case 'gyrophare': me.gyro = true; break;
        case 'lampe': {
          const intel: Intel = { item, live: this.mag[0]!, stale: false };
          me.intel.push(intel); event.intel = { ...intel };
          break;
        }
        case 'ethylotest': {
          const next = this.mag.slice(0, 3);
          const intel: Intel = { item, live: next.filter(Boolean).length, among: next.length, stale: false };
          me.intel.push(intel); event.intel = { ...intel };
          break;
        }
        case 'sachet': {
          const i = intBetween(this.rng, 0, target!.items.length - 1);
          const [stolen] = target!.items.splice(i, 1);
          me.items.push(stolen!); me.stats.stolen++;
          event.stolen = stolen;
          break;
        }
        case 'gav': target!.skip = true; break;
        case 'carnet': target!.forced = true; break;
        case 'fouille':
          shuffle(this.rng, this.mag);
          for (const p of this.players) for (const i of p.intel) i.stale = true;
          break;
      }
    });
  }

  shoot(playerId: string, targetId: string): FullEvent[] {
    const me = this.requireTurn(playerId);
    const aimed = this.players.find((p) => p.id === targetId);
    if (!aimed?.alive) throw new RuleError('Cible invalide.');
    const forced = this.turn!.forced;
    if (forced && aimed !== me) throw new RuleError('Carnet de PV : tu dois te tirer dessus.');

    return this.collect(() => {
      const live = this.mag.shift()!;
      const damage = me.gyro ? 2 : 1;
      me.gyro = false;
      // La prochaine balle a changé : ce que la lampe avait montré est consommé.
      for (const p of this.players) p.intel = p.intel.filter((i) => i.item !== 'lampe');

      let hit = aimed;
      const deflected = aimed !== me && aimed.shield;
      if (deflected) {
        aimed.shield = false;
        hit = pick(this.rng, this.players.filter((p) => p.alive && p !== aimed));
      }
      this.events.push({ type: 'shot', shooterId: me.id, aimedId: aimed.id, hitId: hit.id, live, damage: live ? damage : 0, deflected, forced });

      me.stats.shots++;
      if (aimed === me) me.stats.selfShots++;
      if (live) {
        hit.hp = Math.max(0, hit.hp - damage);
        me.stats.hits++;
        if (hit === me) me.stats.selfHits++; else me.stats.damage += damage;
        if (hit.hp === 0 && this.out(hit, 'tir')) return;
      } else if (aimed !== me) me.stats.blanksOnOthers++;

      if (this.mag.length === 0) this.nextRound();
      else if (!live && aimed === me) this.beginTurn(me, true);
      else this.nextTurn(me);
    });
  }

  /** Chrono écoulé ou joueur absent. */
  autoShoot(): FullEvent[] {
    if (!this.turn) return [];
    return this.shoot(this.turn.playerId, this.turn.playerId);
  }

  eliminate(playerId: string, reason: 'absence' | 'abandon'): FullEvent[] {
    const p = this.players.find((x) => x.id === playerId);
    if (!p?.alive || this.winnerId) return [];
    return this.collect(() => {
      const wasTurn = this.turn?.playerId === playerId;
      if (!this.out(p, reason) && wasTurn) this.nextTurn(p);
    });
  }

  // ───────────── Déroulement ─────────────

  private nextRound() {
    this.starter = this.nextAliveIndex(this.starter);
    this.newRound();
  }

  private newRound() {
    this.round++;
    const alive = this.players.filter((p) => p.alive);
    const pool = this.options.suddenDeath && this.round >= SUDDEN_DEATH_ROUND
      ? ITEM_IDS.filter((i) => !HEAL_ITEMS.includes(i)) : ITEM_IDS;
    const dealt: Record<string, ItemId[]> = {};
    for (const p of alive) {
      dealt[p.id] = Array.from({ length: ITEMS_PER_ROUND }, () => pick(this.rng, pool));
      p.items.push(...dealt[p.id]!);
      p.intel = [];
    }
    const total = intBetween(this.rng, alive.length, alive.length * 2);
    const min = Math.max(1, Math.ceil(total * LIVE_RATIO_MIN));
    const max = Math.min(total - 1, Math.floor(total * LIVE_RATIO_MAX));
    const live = intBetween(this.rng, min, Math.max(min, max));
    this.mag = shuffle(this.rng, Array.from({ length: total }, (_, i) => i < live));
    this.announced = { live, blank: total - live };
    const starter = this.players[this.starter]!;
    this.events.push({ type: 'round', round: this.round, ...this.announced, starterId: starter.id, dealt });
    this.enterTurn(starter);
  }

  private nextTurn(from: EnginePlayer) {
    this.enterTurn(this.players[this.nextAliveIndex(this.players.indexOf(from))]!);
  }

  /** Applique les Gardes à vue jusqu'à trouver un joueur qui joue vraiment. */
  private enterTurn(candidate: EnginePlayer) {
    let p = candidate;
    while (p.skip) {
      p.skip = false;
      p.skipImmune = true;
      p.stats.skipped++;
      this.events.push({ type: 'skip', playerId: p.id });
      p = this.players[this.nextAliveIndex(this.players.indexOf(p))]!;
    }
    p.skipImmune = false;
    this.beginTurn(p, false);
  }

  private beginTurn(p: EnginePlayer, replay: boolean) {
    // Le Carnet ne s'impose qu'au « prochain tour », pas aux rejeux qui suivent.
    const forced = !replay && p.forced;
    if (forced) p.forced = false;
    this.turn = { playerId: p.id, forced, itemsUsed: 0 };
    this.events.push({ type: 'turn', playerId: p.id, forced, replay });
  }

  /** Élimine un joueur. Renvoie true si la partie est terminée. */
  private out(p: EnginePlayer, reason: OutReason): boolean {
    Object.assign(p, { hp: 0, alive: false, items: [], intel: [], shield: false, gyro: false, skip: false, skipImmune: false, forced: false });
    this.events.push({ type: 'out', playerId: p.id, reason });
    const alive = this.players.filter((x) => x.alive);
    if (alive.length > 1) return false;
    this.turn = null;
    this.winnerId = alive[0]!.id;
    this.events.push({ type: 'over', winnerId: this.winnerId });
    return true;
  }

  private nextAliveIndex(from: number): number {
    for (let k = 1; k <= this.players.length; k++) {
      const i = (from + k) % this.players.length;
      if (this.players[i]!.alive) return i;
    }
    throw new Error('Aucun joueur vivant.');
  }

  private requireTurn(playerId: string): EnginePlayer {
    if (this.winnerId) throw new RuleError('La partie est terminée.');
    if (this.turn?.playerId !== playerId) throw new RuleError('Ce n’est pas ton tour.');
    return this.players.find((p) => p.id === playerId)!;
  }

  private collect(fn: () => void): FullEvent[] {
    this.events = [];
    fn();
    return this.events;
  }

  /** Réservé aux tests : impose l'ordre du chargeur. */
  _loadForTest(mag: boolean[]) { this.mag = [...mag]; }
  _magForTest(): readonly boolean[] { return this.mag; }
}

/** Version d'un événement que `viewerId` a le droit de recevoir. */
export function projectEvent(e: FullEvent, viewerId: string): GameEvent {
  if (e.type === 'round') {
    const { dealt, ...pub } = e;
    return { ...pub, myItems: dealt[viewerId] ?? [] };
  }
  if (e.type === 'item') {
    const { intel, stolen, ...pub } = e;
    const out: GameEvent = pub;
    if (intel && viewerId === e.playerId) out.intel = intel;
    if (stolen && (viewerId === e.playerId || viewerId === e.targetId)) out.stolen = stolen;
    return out;
  }
  return e;
}

/** Titres absurdes du procès-verbal final. */
export function computeAwards(game: Game): Award[] {
  const awards: Award[] = [];
  const best = (key: keyof Stats, min: number, title: string, reason: (n: number) => string) => {
    const top = [...game.players].sort((a, b) => b.stats[key] - a.stats[key])[0]!;
    if (top.stats[key] >= min) awards.push({ playerId: top.id, title, reason: reason(top.stats[key]) });
  };
  const s = (n: number) => (n > 1 ? 's' : '');
  best('damage', 2, 'Gâchette du canton', (n) => `${n} dégâts infligés à des collègues`);
  best('selfHits', 1, 'Ennemi de lui-même', (n) => `${n} balle${s(n)} réelle${s(n)} auto-administrée${s(n)}`);
  best('blanksOnOthers', 2, 'Pire tireur du canton', (n) => `${n} tirs à blanc sur autrui`);
  best('stolen', 1, 'Mains baladeuses', (n) => `${n} saisie${s(n)} hors procédure`);
  best('rotten', 1, 'Estomac de fer', (n) => `${n} sandwich${s(n)} périmé${s(n)} avalé${s(n)}`);
  best('heals', 2, 'Pilier de la machine à café', (n) => `${n} soins consommés`);
  best('skipped', 1, 'Client fidèle de la cellule', (n) => `${n} garde${s(n)} à vue`);
  best('items', 4, 'Accumulateur de scellés', (n) => `${n} objets utilisés`);
  return awards.slice(0, 5);
}
