import type { CharacterId, PlayerPublic } from '@kepi/shared';
import * as THREE from 'three';

export const TABLE_R = 1.3;
export const TABLE_Y = 0.8;
export const SEAT_R = 1.78;
export interface Seat { id: string; name: string; character: CharacterId; isMe: boolean; pos: THREE.Vector3; rotY: number; angle: number }
type Sitter = Pick<PlayerPublic, 'id' | 'name' | 'character'>;

/** Demi-ouverture de l'arc occupé par les adversaires : tous restent dans le champ de vision. */
const SPREAD = [0, 0, 40, 64, 82, 96];

/**
 * Chaque joueur se voit au premier plan, les autres en arc face à lui.
 * L'ordre horaire est respecté : le joueur suivant est toujours à sa gauche.
 */
export function layout(players: Sitter[], you: string): Seat[] {
  const mine = players.findIndex((p) => p.id === you);
  const n = players.length;
  return players.map((p, i) => {
    let deg: number;
    if (mine < 0) { const half = [0, 22, 44, 62, 78, 94][n - 1] ?? 0; deg = n < 2 ? 180 : 180 - half + (i * 2 * half) / (n - 1); }
    else if (i === mine) deg = 0;
    else {
      const k = ((i - mine + n) % n) - 1, half = SPREAD[n - 1]!;
      deg = n === 2 ? 180 : 180 - half + (k * 2 * half) / (n - 2);
    }
    const a = THREE.MathUtils.degToRad(deg);
    const pos = new THREE.Vector3(-Math.sin(a) * SEAT_R, 0, Math.cos(a) * SEAT_R);
    return { id: p.id, name: p.name, character: p.character, isMe: i === mine, pos, rotY: Math.atan2(-pos.x, -pos.z), angle: a };
  });
}
/** Place courante de chaque joueur, lue par les animations à chaque image. */
export const seats: { current: Map<string, Seat> } = { current: new Map() };
export const headOf = (s: Seat, out = new THREE.Vector3()) => (s.isMe ? out.set(0, 1.58, 2.05) : out.copy(s.pos).setY(1.55).addScaledVector(s.pos, -0.06));
