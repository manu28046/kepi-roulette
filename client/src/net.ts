import { Client, type Room } from '@colyseus/sdk';
import { ROOM_NAME, type ClientMessages, type EmoteId, type HauntId, type ServerMessages } from '@kepi/shared';
import { enqueue, resetDirector } from './director';
import { playEmote, playHaunt } from './sound';
import { get, set, toast } from './store';

const configured = import.meta.env.VITE_SERVER_URL as string | undefined;
const base = (configured || (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:2567` : location.origin)).replace(/\/$/, '').replace(/^ws/, 'http');
const client = new Client(base);
let room: Room | null = null;
let heartbeat: ReturnType<typeof setInterval> | undefined;

// ───────────── Jeton de reconnexion ─────────────
interface Saved { token: string; code: string; at: number }
const KEY = 'kepi.session';
const read = (s: Storage): Saved | null => {
  try { const v = JSON.parse(s.getItem(KEY) ?? 'null') as Saved | null; return v && Date.now() - v.at < 30 * 60_000 ? v : null; } catch { return null; }
};
function remember() {
  if (!room) return;
  const v = JSON.stringify({ token: room.reconnectionToken, code: room.roomId, at: Date.now() } satisfies Saved);
  try { sessionStorage.setItem(KEY, v); localStorage.setItem(KEY, v); } catch { /* navigation privée */ }
}
export function forget() { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* idem */ } }
/** Même onglet (rafraîchissement) : reprise automatique. */
export const tabSession = () => { try { return read(sessionStorage); } catch { return null; } };
/** Onglet fermé puis rouvert : reprise proposée dans le menu. */
export const lastSession = () => { try { return read(localStorage); } catch { return null; } };

// ───────────── Connexion ─────────────
/** Les hébergements gratuits s'endorment : on patiente jusqu'à 90 s que le serveur réponde. */
async function wake() {
  const t0 = Date.now();
  const slow = setTimeout(() => set({ connecting: 'La brigade se réveille… Compte une minute, le café coule.' }), 2500);
  try {
    for (;;) {
      try { if ((await fetch(`${base}/health`, { signal: AbortSignal.timeout(20_000) })).ok) return; } catch { /* on réessaie */ }
      if (Date.now() - t0 > 90_000) throw new Error('La brigade ne répond pas. Réessaie dans un instant.');
      await new Promise((r) => setTimeout(r, 1500));
    }
  } finally { clearTimeout(slow); }
}

async function enter(what: string, open: () => Promise<Room>) {
  if (get().status === 'connecting') return;
  set({ status: 'connecting', connecting: what, error: null });
  try {
    await wake();
    attach(await open());
  } catch (e) {
    const message = e instanceof Error ? e.message : '';
    set({ status: 'menu', error: friendly(message) });
  }
}
function friendly(m: string) {
  if (/not found|no rooms|invalid/i.test(m)) return 'Aucun salon avec ce code. Vérifie-le auprès de ton hôte.';
  if (/locked|full/i.test(m)) return 'Ce salon est complet, ou la partie a déjà commencé.';
  if (/expired|token|consumed/i.test(m)) return 'Cette partie est terminée.';
  return m || 'Connexion impossible. Réessaie.';
}
export const createRoom = () => enter('Ouverture du dossier…', () => client.create(ROOM_NAME, { name: get().settings.name }));
export const joinRoom = (code: string) => enter('Vérification des papiers…', () => client.joinById(code.trim().toUpperCase(), { name: get().settings.name }));
export async function resume(s: Saved) {
  await enter('Retour à la table…', () => client.reconnect(s.token));
  if (get().status === 'menu') forget();
}

function attach(r: Room) {
  room = r;
  resetDirector();
  set({ lobby: null, game: null, dropped: false });
  Object.assign(r.reconnection, { minUptime: 0, maxRetries: 40, maxDelay: 4000, maxEnqueuedMessages: 0 });
  r.onMessage('sync', (m: ServerMessages['sync']) => {
    set({ status: 'room', you: m.you, lobby: m.lobby });
    if (m.lobby.phase === 'lobby') { resetDirector(); set({ game: null }); } else enqueue(m);
    if (location.hash !== `#${m.lobby.code}`) history.replaceState(null, '', `#${m.lobby.code}`);
  });
  r.onMessage('refus', (m: ServerMessages['refus']) => toast(m.reason));
  r.onMessage('emote', (m: ServerMessages['emote']) => { set({ bubbles: { ...get().bubbles, [m.playerId]: { id: m.id, at: performance.now() } } }); playEmote(m.id); });
  r.onMessage('haunt', (m: ServerMessages['haunt']) => { set({ haunt: { id: m.id, at: performance.now() } }); playHaunt(m.id); });
  r.onDrop(() => set({ dropped: true }));
  r.onReconnect(() => { resetDirector(); set({ dropped: false }); remember(); });
  r.onLeave((code) => {
    if (room !== r) return;
    closeLocal();
    if (code !== 4000) set({ error: 'Connexion perdue. Tu peux reprendre ta place si la partie continue.' });
  });
  remember();
  heartbeat = setInterval(() => { if (!get().dropped) r.send('alive', {}); remember(); }, 60_000);
}

function closeLocal() {
  clearInterval(heartbeat);
  room = null;
  resetDirector();
  history.replaceState(null, '', location.pathname + location.search);
  set({ status: 'menu', lobby: null, game: null, dropped: false });
}
export function leaveRoom() {
  const r = room;
  forget();
  closeLocal();
  void r?.leave();
}
export function send<K extends keyof ClientMessages>(type: K, msg: ClientMessages[K]) { if (!get().dropped) room?.send(type, msg); }
export const emote = (id: EmoteId) => send('emote', { id });
export const haunt = (id: HauntId) => send('haunt', { id });
