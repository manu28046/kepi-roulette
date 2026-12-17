import { MAX_HP } from './constants';
import type { ItemId } from './items';

/** Raison pour laquelle un objet est actuellement inutilisable, ou null. */
export function itemRefusal(
  item: ItemId,
  me: { hp: number; shield: boolean; gyro: boolean },
  target: { itemCount: number; skip: boolean; skipImmune: boolean; forced: boolean } | null,
): string | null {
  switch (item) {
    case 'cafe': case 'sandwich': return me.hp >= MAX_HP ? 'Tu as déjà tous tes PV.' : null;
    case 'carton': return me.shield ? 'Un Gendarme en carton te protège déjà.' : null;
    case 'gyrophare': return me.gyro ? 'Le Gyrophare est déjà allumé.' : null;
    case 'sachet': return target && target.itemCount === 0 ? 'Cet adversaire n’a aucun objet.' : null;
    case 'gav':
      if (target?.skip) return 'Ce joueur est déjà en garde à vue.';
      return target?.skipImmune ? 'Il sort de garde à vue : laisse-le jouer un tour.' : null;
    case 'carnet': return target?.forced ? 'Ce joueur a déjà une amende en attente.' : null;
    default: return null;
  }
}

