import { itemRefusal, type GameView, type ItemId, type PlayerPublic } from '@kepi/shared';

export type BotMove = { kind: 'item'; item: ItemId; targetId?: string } | { kind: 'shoot'; targetId: string };

/**
 * Un bot ne reçoit que la vue d'un joueur ordinaire, plus le décompte des balles
 * qu'un humain attentif peut tenir de tête. Il n'a jamais accès au chargeur.
 */
export function decideBotMove(view: GameView, myId: string, left: { live: number; blank: number }, rand = Math.random): BotMove {
  const me = view.players.find((p) => p.id === myId)!;
  const foes = view.players.filter((p) => p.alive && p.id !== myId);
  const { items, intel } = view.me!;
  const turn = view.turn!;
  const lamp = intel.find((i) => i.item === 'lampe' && !i.stale);
  const pLive = lamp?.item === 'lampe' ? Number(lamp.live) : left.live / Math.max(1, left.live + left.blank);

  const threat = (p: PlayerPublic) => p.hp + p.itemCount * 0.4 + rand() * 2;
  const strongest = [...foes].sort((a, b) => threat(b) - threat(a))[0]!;
  const victim = [...foes].sort((a, b) => (a.hp + Number(a.shield) * 5 + rand() * 1.5) - (b.hp + Number(b.shield) * 5 + rand() * 1.5))[0]!;

  if (turn.itemsLeft > 0) {
    const can = (item: ItemId, target: PlayerPublic | null = null) => items.includes(item) && !itemRefusal(item, me, target);
    const use = (item: ItemId, targetId?: string): BotMove => ({ kind: 'item', item, targetId });
    if (can('cafe')) return use('cafe');
    if (me.hp >= 2 && can('sandwich')) return use('sandwich');
    const unsure = pLive > 0 && pLive < 1;
    if (unsure && can('lampe')) return use('lampe');
    if (turn.forced && pLive > 0.5 && unsure && can('fouille')) return use('fouille');
    if (!turn.forced && pLive >= 0.6 && can('gyrophare')) return use('gyrophare');
    if (me.hp <= 3 && can('carton')) return use('carton');
    if (rand() < 0.5 && can('gav', strongest)) return use('gav', strongest.id);
    if (rand() < 0.5 && can('carnet', strongest)) return use('carnet', strongest.id);
    const rich = foes.filter((f) => f.itemCount > 0).sort((a, b) => b.itemCount - a.itemCount)[0];
    if (rich && can('sachet', rich)) return use('sachet', rich.id);
    if (unsure && !intel.length && rand() < 0.3 && can('ethylotest')) return use('ethylotest');
  }
  if (turn.forced || pLive < 0.4) return { kind: 'shoot', targetId: myId };
  return { kind: 'shoot', targetId: victim.id };
}
