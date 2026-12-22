import { ITEMS, itemRefusal, type PlayerPublic } from '@kepi/shared';
import { canAct, get } from '../store';

/** 'ok' si la cible est valable, 'no' si on ne vise pas, sinon la raison du refus. */
export function targetable(s: ReturnType<typeof get>, p: PlayerPublic): string {
  if (!canAct(s) || !p.alive) return 'no';
  const me = s.game!.players.find((x) => x.id === s.you)!;
  if (s.pendingItem) {
    if (ITEMS[s.pendingItem].target !== 'opponent' || p.id === s.you) return 'no';
    return itemRefusal(s.pendingItem, me, p) ?? 'ok';
  }
  if (s.game!.turn!.forced) return p.id === s.you ? 'ok' : 'no';
  return 'ok';
}
