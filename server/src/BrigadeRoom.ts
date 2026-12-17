import { Room, ServerError, matchMaker, type Client } from '@colyseus/core';
import {
  CHARACTER_IDS, CODE_ALPHABET, CODE_LENGTH, EMOTES, EMOTE_COOLDOWN_MS, HAUNTS, HAUNT_COOLDOWN_MS, ITEM_IDS, LOBBY_GRACE_MS,
  MAX_ITEMS_PER_TURN, MAX_PLAYERS, MIN_PLAYERS, NAME_MAX, RECONNECT_MS, TURN_MS, eventsDuration,
  type Award, type CharacterId, type ClientMessages, type GameView, type LobbyView, type ServerMessages,
} from '@kepi/shared';
import { randomInt } from 'node:crypto';
import { decideBotMove } from './bot';
import { Game, RuleError, computeAwards, projectEvent, type FullEvent } from './engine/game';
import { cryptoRng } from './engine/rng';

interface Member {
  id: string; name: string; character: CharacterId; isBot: boolean;
  connected: boolean;
  /** Parti pour de bon : il ne reste qu'à titre de figurant dans la partie en cours. */
  gone: boolean;
  client?: Client;
  absence?: NodeJS.Timeout;
  reconnection?: { reject: Function };
  lastEmote: number; lastHaunt: number;
}

const BOT_NAMES = ['Gégé', 'Ginette', 'Bébert', 'Monique', 'Dédé', 'Josiane', 'Marcel', 'Huguette'];
/** Marge tolérée sur la fin d'une animation, pour absorber la latence. */
const EARLY_MS = 700;
const isObject = (m: unknown): m is Record<string, unknown> => typeof m === 'object' && m !== null;

export interface RoomTuning { speed: number; turnMs: number; reconnectMs: number; lobbyGraceMs: number }
/** Accélérable pour les tests d'intégration. */
export const tuning: RoomTuning = { speed: 1, turnMs: TURN_MS, reconnectMs: RECONNECT_MS, lobbyGraceMs: LOBBY_GRACE_MS };

export class BrigadeRoom extends Room {
  maxClients = MAX_PLAYERS;
  maxMessagesPerSecond = 25;

  private members = new Map<string, Member>();
  private hostId = '';
  private phase: LobbyView['phase'] = 'lobby';
  private options = { suddenDeath: false };
  private game: Game | null = null;
  private awards: Award[] | null = null;
  /** Décompte public des balles tirées, pour les bots. */
  private left = { live: 0, blank: 0 };
  /** Fin de la mise en scène en cours ; le chrono du tour ne court qu'ensuite. */
  private readyAt = 0;
  private deadline = 0;
  private turnAuto = false;
  private timer?: NodeJS.Timeout;
  private emptyTimer?: NodeJS.Timeout;

  // ───────────── Cycle de vie ─────────────

  async onCreate() {
    let code: string;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    while ((await matchMaker.query({ roomId: code })).length > 0);
    this.roomId = code;
    await this.setPrivate(true);

    this.on('character', (m, msg) => {
      if (this.phase !== 'lobby' || !isObject(msg)) return;
      const id = msg.id as CharacterId;
      if (!CHARACTER_IDS.includes(id)) return;
      const owner = [...this.members.values()].find((x) => x.character === id);
      if (owner === m) return;
      // Un bot cède toujours sa place ; un humain, jamais.
      if (owner && !owner.isBot) throw new RuleError('Ce personnage est déjà pris.');
      if (owner) owner.character = m.character;
      m.character = id;
      this.sync();
    });
    this.on('option', (m, msg) => {
      if (this.phase !== 'lobby' || !this.isHost(m) || !isObject(msg)) return;
      this.options.suddenDeath = msg.suddenDeath === true;
      this.sync();
    });
    this.on('addBot', (m) => {
      if (this.phase !== 'lobby' || !this.isHost(m) || this.members.size >= MAX_PLAYERS) return;
      const used = [...this.members.values()].map((x) => x.name);
      const free = BOT_NAMES.filter((n) => !used.includes(n));
      const id = `bot-${randomInt(1e9)}`;
      this.members.set(id, this.newMember(id, free[randomInt(free.length)]!, true));
      this.sync();
    });
    this.on('removeBot', (m, msg) => {
      if (this.phase !== 'lobby' || !this.isHost(m) || !isObject(msg)) return;
      if (this.members.get(String(msg.id))?.isBot) this.members.delete(String(msg.id));
      this.sync();
    });
    this.on('start', (m) => {
      if (this.phase === 'playing' || !this.isHost(m)) return;
      this.startGame();
    });
    this.on('backToLobby', (m) => {
      if (this.phase !== 'over' || !this.isHost(m)) return;
      this.phase = 'lobby';
      this.game = null; this.awards = null;
      this.purgeGone();
      void this.unlock();
      this.sync();
    });
    this.on('useItem', (m, msg) => {
      if (!isObject(msg) || !ITEM_IDS.includes(msg.item as never)) return;
      const { item, targetId } = msg as ClientMessages['useItem'];
      this.act(m, (g) => g.useItem(m.id, item, typeof targetId === 'string' ? targetId : undefined));
    });
    this.on('shoot', (m, msg) => {
      if (!isObject(msg) || typeof msg.targetId !== 'string') return;
      const target = msg.targetId;
      this.act(m, (g) => g.shoot(m.id, target));
    });
    this.on('emote', (m, msg) => {
      if (!isObject(msg) || !Object.hasOwn(EMOTES, String(msg.id)) || Date.now() - m.lastEmote < EMOTE_COOLDOWN_MS) return;
      m.lastEmote = Date.now();
      this.broadcast('emote', { playerId: m.id, id: msg.id });
    });
    this.on('haunt', (m, msg) => {
      const dead = this.game?.players.some((p) => p.id === m.id && !p.alive);
      if (!dead || !isObject(msg) || !Object.hasOwn(HAUNTS, String(msg.id)) || Date.now() - m.lastHaunt < HAUNT_COOLDOWN_MS) return;
      m.lastHaunt = Date.now();
      this.broadcast('haunt', { playerId: m.id, id: msg.id });
    });
    this.on('alive', () => {});
  }

  onJoin(client: Client, options?: { name?: unknown }) {
    if (this.phase !== 'lobby') throw new ServerError(4100, 'La partie a déjà commencé.');
    if (this.members.size >= MAX_PLAYERS) {
      const bot = [...this.members.values()].reverse().find((m) => m.isBot);
      if (!bot) throw new ServerError(4101, 'Le salon est complet.');
      this.members.delete(bot.id);
    }
    const member = this.newMember(client.sessionId, this.cleanName(options?.name), false);
    member.client = client;
    this.members.set(member.id, member);
    this.hostId ||= member.id;
    this.sync();
  }

  onDrop(client: Client) {
    const m = this.members.get(client.sessionId);
    if (!m) return;
    m.connected = false;
    m.client = undefined;
    if (this.phase !== 'lobby') this.ensureHost();
    const reconnection = this.allowReconnection(client, 'manual');
    reconnection.catch(() => {});
    m.reconnection = reconnection;
    this.scheduleAbsence(m);
    this.watchEmpty();
    this.sync();
  }

  onReconnect(client: Client) {
    const m = this.members.get(client.sessionId);
    if (!m) return;
    clearTimeout(m.absence);
    clearTimeout(this.emptyTimer);
    this.emptyTimer = undefined;
    m.connected = true;
    m.client = client;
    m.reconnection = undefined;
    this.ensureHost();
    this.sync();
  }

  /** Départ volontaire, ou place définitivement abandonnée. */
  onLeave(client: Client, _code?: number) {
    const m = this.members.get(client.sessionId);
    if (!m || m.gone) return;
    clearTimeout(m.absence);
    m.connected = false;
    m.client = undefined;
    m.gone = true;
    const events = this.phase === 'playing' ? this.game!.eliminate(m.id, 'abandon') : [];
    if (this.phase === 'lobby') this.members.delete(m.id);
    this.ensureHost();
    this.watchEmpty();
    if (events.length) this.apply(events); else this.sync();
  }

  onDispose() {
    clearTimeout(this.timer);
    clearTimeout(this.emptyTimer);
    for (const m of this.members.values()) clearTimeout(m.absence);
  }

  // ───────────── Partie ─────────────

  private startGame() {
    this.purgeGone();
    if (this.members.size < MIN_PLAYERS) throw new RuleError(`Il faut au moins ${MIN_PLAYERS} joueurs.`);
    void this.lock();
    this.phase = 'playing';
    this.awards = null;
    this.readyAt = 0;
    this.game = new Game([...this.members.keys()], cryptoRng, { ...this.options });
    for (const m of this.members.values()) if (!m.isBot && !m.connected) this.scheduleAbsence(m);
    this.apply(this.game.start());
  }

  private act(m: Member, action: (g: Game) => FullEvent[]) {
    if (!this.game || this.phase !== 'playing') return;
    if (this.game.turn?.playerId === m.id) {
      if (this.turnAuto) throw new RuleError('Tu reprendras la main à ton prochain tour.');
      if (Date.now() < this.readyAt - EARLY_MS * tuning.speed) return;
    }
    this.apply(action(this.game));
  }

  /** Diffuse des événements, décale le chrono de leur mise en scène, programme la suite. */
  private apply(events: FullEvent[]) {
    const game = this.game!;
    const anim = eventsDuration(events) * tuning.speed;
    const start = Math.max(Date.now(), this.readyAt);
    this.readyAt = start + anim;
    if (events.some((e) => e.type === 'turn')) {
      this.deadline = this.readyAt + tuning.turnMs;
      const current = this.members.get(game.turn!.playerId);
      this.turnAuto = !!current && !current.isBot && !current.connected;
    } else this.deadline += anim;

    for (const e of events) {
      if (e.type === 'round') this.left = { live: e.live, blank: e.blank };
      else if (e.type === 'shot') this.left[e.live ? 'live' : 'blank']--;
    }
    clearTimeout(this.timer);
    if (game.winnerId) {
      this.phase = 'over';
      this.awards = computeAwards(game);
      for (const m of this.members.values()) if (!m.isBot && !m.connected && !m.gone) this.scheduleAbsence(m);
    } else this.scheduleTurn();
    this.sync(events);
  }

  private scheduleTurn() {
    const playerId = this.game!.turn!.playerId;
    const bot = this.members.get(playerId)?.isBot;
    const think = (1200 + randomInt(1600)) * tuning.speed;
    const at = bot ? this.readyAt + think : this.turnAuto ? this.readyAt + 1500 * tuning.speed : this.deadline;
    this.timer = setTimeout(() => {
      const game = this.game;
      if (!game?.turn) return;
      if (!bot) return this.apply(game.autoShoot());
      const move = decideBotMove(this.viewFor(playerId)!, playerId, this.left);
      this.apply(move.kind === 'item' ? game.useItem(playerId, move.item, move.targetId) : game.shoot(playerId, move.targetId));
    }, Math.max(0, at - Date.now()));
  }

  /** Délai de grâce : 2 minutes en partie, plus court dans le salon ou à la fin. */
  private scheduleAbsence(m: Member) {
    clearTimeout(m.absence);
    const playing = this.phase === 'playing';
    m.absence = setTimeout(() => {
      if (m.connected) return;
      if (this.phase === 'playing') {
        // Éliminé, mais sa place de spectateur reste ouverte jusqu'à la fin.
        const events = this.game!.eliminate(m.id, 'absence');
        if (events.length) this.apply(events);
      } else m.reconnection?.reject();
    }, playing ? tuning.reconnectMs : tuning.lobbyGraceMs);
  }

  /** Ferme le salon si plus aucun humain n'est là pendant tout le délai de retour. */
  private watchEmpty() {
    if (this.emptyTimer || [...this.members.values()].some((m) => !m.isBot && m.connected)) return;
    if ([...this.members.values()].every((m) => m.isBot || m.gone)) { void this.disconnect(); return; }
    this.emptyTimer = setTimeout(() => void this.disconnect(), tuning.reconnectMs + 5000 * tuning.speed);
  }

  // ───────────── Vues envoyées ─────────────

  /** Chaque client reçoit sa propre vue : un secret n'est jamais transmis à un tiers. */
  private sync(events: FullEvent[] = []) {
    const lobby = this.lobbyView();
    const animMs = Math.max(0, this.readyAt - Date.now());
    for (const m of this.members.values()) {
      if (!m.client) continue;
      const msg: ServerMessages['sync'] = {
        you: m.id, lobby, game: this.viewFor(m.id), events: events.map((e) => projectEvent(e, m.id)), animMs,
      };
      m.client.send('sync', msg);
    }
  }

  private lobbyView(): LobbyView {
    return {
      code: this.roomId, hostId: this.hostId, phase: this.phase, options: { ...this.options },
      players: [...this.members.values()].filter((m) => !m.gone)
        .map(({ id, name, character, isBot, connected }) => ({ id, name, character, isBot, connected })),
    };
  }

  private viewFor(viewerId: string): GameView | null {
    const g = this.game;
    if (!g) return null;
    const me = g.players.find((p) => p.id === viewerId);
    return {
      round: g.round, announced: { ...g.announced }, winnerId: g.winnerId, awards: this.awards,
      players: g.players.map((p, seat) => {
        const m = this.members.get(p.id)!;
        return {
          id: p.id, seat, name: m.name, character: m.character, isBot: m.isBot, connected: m.connected,
          hp: p.hp, alive: p.alive, itemCount: p.items.length,
          shield: p.shield, gyro: p.gyro, skip: p.skip, forced: p.forced, skipImmune: p.skipImmune,
        };
      }),
      turn: g.turn && {
        playerId: g.turn.playerId, forced: g.turn.forced, itemsLeft: MAX_ITEMS_PER_TURN - g.turn.itemsUsed,
        auto: this.turnAuto, remainingMs: Math.max(0, this.deadline - Math.max(Date.now(), this.readyAt)),
      },
      me: me ? { items: [...me.items], intel: me.intel.map((i) => ({ ...i })) } : null,
    };
  }

  // ───────────── Utilitaires ─────────────

  private on<K extends keyof ClientMessages>(type: K, handler: (m: Member, msg: unknown) => void) {
    this.onMessage(type, (client: Client, msg: unknown) => {
      const m = this.members.get(client.sessionId);
      if (!m) return;
      try { handler(m, msg); } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        client.send('refus', { reason: e.message } satisfies ServerMessages['refus']);
      }
    });
  }

  private isHost(m: Member) { return m.id === this.hostId; }

  private ensureHost() {
    const host = this.members.get(this.hostId);
    if (host && !host.gone && (host.connected || this.phase === 'lobby')) return;
    const humans = [...this.members.values()].filter((m) => !m.isBot && !m.gone);
    const next = humans.find((m) => m.connected) ?? humans[0];
    if (next) this.hostId = next.id;
  }

  private purgeGone() {
    for (const m of [...this.members.values()]) if (m.gone) this.members.delete(m.id);
    this.ensureHost();
  }

  private newMember(id: string, name: string, isBot: boolean): Member {
    const taken = [...this.members.values()].map((m) => m.character);
    const free = CHARACTER_IDS.filter((c) => !taken.includes(c));
    return { id, name, isBot, character: free[randomInt(free.length)]!, connected: true, gone: false, lastEmote: 0, lastHaunt: 0 };
  }

  private cleanName(raw: unknown): string {
    const base = (typeof raw === 'string' ? raw : '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Anonyme';
    const used = new Set([...this.members.values()].map((m) => m.name));
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base.slice(0, NAME_MAX - 2)} ${i}`;
    return name;
  }
}

