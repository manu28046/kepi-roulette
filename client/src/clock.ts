/** Horloge unique des animations (figeable pour les captures de test). */
let frozen: number | null = null;
export const now = () => frozen ?? performance.now();
export const freeze = (t: number | null) => { frozen = t; };
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Progression lissée de 0 à 1 entre deux instants. */
export const ramp = (t: number, a: number, b: number) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
