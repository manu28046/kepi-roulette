import type { CharacterId } from './characters';
import type { ItemId } from './items';

/** Intentions envoyées par le client. Le serveur valide absolument tout. */
export interface ClientMessages {
  character: { id: CharacterId };
  option: { suddenDeath: boolean };
  addBot: Record<string, never>;
  removeBot: { id: string };
  start: Record<string, never>;
  useItem: { item: ItemId; targetId?: string };
  shoot: { targetId: string };
  emote: { id: EmoteId };
  haunt: { id: HauntId };
  backToLobby: Record<string, never>;
  /** Maintient l'hébergeur éveillé et resynchronise l'horloge. */
  alive: Record<string, never>;
}

export const EMOTES = {
  halte: 'Halte-là !', papiers: 'Vos papiers.', circulez: 'Circulez !', chef: 'Oui chef.',
  innocent: 'C’est pas moi.', sueur: 'Glups.', bravo: 'Beau tir.', rapport: 'Je ferai un rapport.',
} as const;
export type EmoteId = keyof typeof EMOTES;
export const HAUNTS = { neon: 'Faire sauter le néon', minitel: 'Sonner le Minitel', cafe: 'Hanter la machine à café' } as const;
export type HauntId = keyof typeof HAUNTS;

export interface LobbyPlayer { id: string; name: string; character: CharacterId; isBot: boolean; connected: boolean }
export interface LobbyView {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'over';
  players: LobbyPlayer[];
  options: { suddenDeath: boolean };
}

export interface PlayerPublic {
  id: string; name: string; character: CharacterId; seat: number;
  hp: number; alive: boolean; itemCount: number;
  connected: boolean; isBot: boolean;
  /** Effets en attente : publics, puisque les objets utilisés le sont. */
  shield: boolean; gyro: boolean; skip: boolean; forced: boolean; skipImmune: boolean;
}

/** Renseignement privé obtenu via la Lampe ou l'Éthylotest. */
export type Intel =
  | { item: 'lampe'; live: boolean; stale: boolean }
  | { item: 'ethylotest'; live: number; among: number; stale: boolean };

export interface TurnView {
  playerId: string;
  /** Tir sur soi imposé par un Carnet de PV. */
  forced: boolean;
  itemsLeft: number;
  /** Tour joué par le serveur (joueur absent en début de tour). */
  auto: boolean;
  /** Temps restant, hors animations en cours. */
  remainingMs: number;
}

export interface Award { playerId: string; title: string; reason: string }

export interface GameView {
  round: number;
  /** Totaux annoncés en début de manche. Jamais le restant. */
  announced: { live: number; blank: number };
  players: PlayerPublic[];
  turn: TurnView | null;
  me: { items: ItemId[]; intel: Intel[] } | null;
  winnerId: string | null;
  awards: Award[] | null;
}

/** Événements tels que reçus par UN joueur (les secrets des autres sont retirés). */
export type GameEvent =
  | { type: 'round'; round: number; live: number; blank: number; starterId: string; myItems: ItemId[] }
  | { type: 'turn'; playerId: string; forced: boolean; replay: boolean }
  | { type: 'skip'; playerId: string }
  | { type: 'item'; playerId: string; item: ItemId; targetId: string | null; outcome: 'ok' | 'rotten'; intel?: Intel; stolen?: ItemId }
  | { type: 'shot'; shooterId: string; aimedId: string; hitId: string; live: boolean; damage: number; deflected: boolean; forced: boolean }
  | { type: 'out'; playerId: string; reason: 'tir' | 'sandwich' | 'absence' | 'abandon' }
  | { type: 'over'; winnerId: string };

/** Durée de mise en scène de chaque événement : le chrono est suspendu d'autant. */
export const EVENT_MS: Record<GameEvent['type'], number> = {
  round: 4200, turn: 700, skip: 1900, item: 2300, shot: 5000, out: 2300, over: 1200,
};
export const eventsDuration = (events: { type: GameEvent['type'] }[]) =>
  events.reduce((sum, e) => sum + EVENT_MS[e.type], 0);

export interface ServerMessages {
  sync: { you: string; lobby: LobbyView; game: GameView | null; events: GameEvent[]; animMs: number };
  emote: { playerId: string; id: EmoteId };
  haunt: { playerId: string; id: HauntId };
  refus: { reason: string };
}
