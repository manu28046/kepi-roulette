import { create } from 'zustand';
import type { EmoteId, GameEvent, GameView, HauntId, ItemId, LobbyView } from '@kepi/shared';

export interface Playing { key: number; event: GameEvent; startedAt: number }
export interface Settings { name: string; volume: number; quality: 'haute' | 'basse' }
export type Status = 'menu' | 'connecting' | 'room';

interface State {
  status: Status;
  /** Message affiché pendant la connexion (réveil du serveur…). */
  connecting: string;
  error: string | null;
  dropped: boolean;
  you: string;
  lobby: LobbyView | null;
  /** Vue affichée : suit les animations, avec un léger retard sur le serveur. */
  game: GameView | null;
  current: Playing | null;
  busy: boolean;
  deadline: number;
  /** Objet sélectionné en attente d'une cible. */
  pendingItem: ItemId | null;
  aim: string | null;
  hover: string | null;
  bubbles: Record<string, { id: EmoteId; at: number }>;
  haunt: { id: HauntId; at: number } | null;
  toast: { text: string; at: number } | null;
  settings: Settings;
  rules: boolean;
}

const KEY = 'kepi.settings';
function loadSettings(): Settings {
  const base: Settings = { name: '', volume: 0.6, quality: 'haute' };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return base; }
}

export const useStore = create<State>(() => ({
  status: 'menu', connecting: '', error: null, dropped: false, you: '', lobby: null, game: null, current: null, busy: false,
  deadline: 0, pendingItem: null, aim: null, hover: null, bubbles: {}, haunt: null, toast: null, settings: loadSettings(), rules: false,
}));
export const get = useStore.getState;
export const set = useStore.setState;

export function saveSettings(patch: Partial<Settings>) {
  const settings = { ...get().settings, ...patch };
  set({ settings });
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* navigation privée */ }
}
export const toast = (text: string) => set({ toast: { text, at: performance.now() } });

/** Vrai quand le joueur local peut agir. */
export const canAct = (s: State) =>
  !!s.game?.turn && s.game.turn.playerId === s.you && !s.busy && !s.game.turn.auto && !s.game.winnerId && !s.dropped;
