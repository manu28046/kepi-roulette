import { randomInt } from 'node:crypto';

/** Source d'aléa injectable : cryptographique en production, scriptée dans les tests. */
export interface Rng {
  /** Réel dans [0, 1[. */
  next(): number;
}
export const cryptoRng: Rng = { next: () => randomInt(2 ** 32) / 2 ** 32 };

export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}
/** Entier dans [min, max] inclus. */
export const intBetween = (rng: Rng, min: number, max: number) => min + Math.floor(rng.next() * (max - min + 1));
export const pick = <T>(rng: Rng, list: readonly T[]): T => list[intBetween(rng, 0, list.length - 1)]!;
export function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = intBetween(rng, 0, i);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
