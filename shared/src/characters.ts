export const CHARACTER_IDS = ['adjudant', 'stagiaire', 'motard', 'brigadiere', 'maitrechien', 'radar'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];
export interface CharacterDef { id: CharacterId; name: string; blurb: string; color: string }

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  adjudant: { id: 'adjudant', name: 'L’Adjudant-chef', blurb: 'Moustache réglementaire. Médailles, moins.', color: '#d9a441' },
  stagiaire: { id: 'stagiaire', name: 'Le Stagiaire', blurb: 'Troisième jour. Regrette déjà.', color: '#d7e64a' },
  motard: { id: 'motard', name: 'Le Motard', blurb: 'N’a pas enlevé son casque depuis 2009.', color: '#e2553d' },
  brigadiere: { id: 'brigadiere', name: 'La Brigadière-chef', blurb: 'A déjà verbalisé sa propre mère.', color: '#b07ad6' },
  maitrechien: { id: 'maitrechien', name: 'Le Maître-chien', blurb: 'Le chien est plus gradé que lui.', color: '#6fbf73' },
  radar: { id: 'radar', name: 'Le Gendarme du radar', blurb: 'Trente ans derrière le même buisson.', color: '#4fb3d9' },
};
