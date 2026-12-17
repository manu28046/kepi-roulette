export const ITEM_IDS = [
  'sandwich', 'cafe', 'carton', 'lampe', 'ethylotest',
  'gyrophare', 'sachet', 'gav', 'carnet', 'fouille',
] as const;
export type ItemId = (typeof ITEM_IDS)[number];
export type ItemTarget = 'self' | 'opponent' | 'none';
export type ItemFamily = 'Soin' | 'Protection' | 'Information' | 'Attaque' | 'Vol' | 'Contrôle' | 'Chaos';

export interface ItemDef {
  id: ItemId;
  name: string;
  family: ItemFamily;
  target: ItemTarget;
  effect: string;
  flavor: string;
}

const d = (id: ItemId, name: string, family: ItemFamily, target: ItemTarget, effect: string, flavor: string): ItemDef =>
  ({ id, name, family, target, effect, flavor });

export const ITEMS: Record<ItemId, ItemDef> = {
  sandwich: d('sandwich', 'Sandwich mis sous scellés', 'Soin', 'self', '75 % : +1 PV. 25 % : périmé, -1 PV.', 'Jambon-beurre, pièce à conviction n° 12.'),
  cafe: d('cafe', 'Café de la brigade', 'Soin', 'self', '+1 PV.', 'Réchauffé depuis mardi.'),
  carton: d('carton', 'Gendarme en carton', 'Protection', 'self', 'Le prochain tir adverse qui te vise est dévié au hasard.', 'Ralentit aussi les automobilistes.'),
  lampe: d('lampe', 'Lampe torche de ronde', 'Information', 'none', 'Révèle la prochaine balle, à toi seul.', 'Piles fournies par la mairie.'),
  ethylotest: d('ethylotest', 'Éthylotest', 'Information', 'none', 'Nombre de balles réelles parmi les 3 prochaines, pour toi seul.', 'Soufflez. Encore. Encore. Encore.'),
  gyrophare: d('gyrophare', 'Gyrophare', 'Attaque', 'self', 'Ton prochain tir inflige 2 dégâts.', 'Pin-pon.'),
  sachet: d('sachet', 'Sachet de saisie', 'Vol', 'opponent', 'Vole un objet au hasard à un adversaire.', 'Confisqué pour les besoins de l’enquête.'),
  gav: d('gav', 'Garde à vue', 'Contrôle', 'opponent', 'La cible saute son prochain tour.', 'Renouvelable une fois. Enfin, pas ici.'),
  carnet: d('carnet', 'Carnet de PV', 'Contrôle', 'opponent', 'À son prochain tour, la cible doit se tirer dessus.', '135 € et un mauvais quart d’heure.'),
  fouille: d('fouille', 'Fouille du véhicule', 'Chaos', 'none', 'Mélange toutes les balles restantes.', 'Ouvrez le coffre, s’il vous plaît.'),
};
export const HEAL_ITEMS: readonly ItemId[] = ['sandwich', 'cafe'];
