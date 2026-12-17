export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MAX_HP = 4;
export const ITEMS_PER_ROUND = 2;
export const MAX_ITEMS_PER_TURN = 2;
export const TURN_MS = 30_000;
/** Délai accordé à un joueur déconnecté avant son élimination. */
export const RECONNECT_MS = 120_000;
/** Dans le salon (avant la partie), une place n'est gardée que brièvement. */
export const LOBBY_GRACE_MS = 20_000;
/** Proportion de balles réelles dans le chargeur (toujours au moins 1 de chaque). */
export const LIVE_RATIO_MIN = 1 / 3;
export const LIVE_RATIO_MAX = 2 / 3;
/** Option « Mort subite » : plus aucun soin distribué à partir de cette manche. */
export const SUDDEN_DEATH_ROUND = 6;
export const ROOM_NAME = 'brigade';
export const CODE_LENGTH = 4;
/** Sans caractères ambigus (0/O, 1/I/L). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const NAME_MAX = 16;
export const EMOTE_COOLDOWN_MS = 1200;
export const HAUNT_COOLDOWN_MS = 8000;
