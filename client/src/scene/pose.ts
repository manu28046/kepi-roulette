import type { GameEvent } from '@kepi/shared';
import * as THREE from 'three';
import { now, ramp } from '../clock';
import { FIRE_AT, POP_AT } from '../director';
import { get } from '../store';
import { TABLE_Y, headOf, seats } from './layout';

export type Shot = Extract<GameEvent, { type: 'shot' }>;
export function activeShot(): { e: Shot; t: number } | null {
  const c = get().current;
  return c?.event.type === 'shot' ? { e: c.event, t: now() - c.startedAt } : null;
}
export function activeOf<T extends GameEvent['type']>(type: T): { e: Extract<GameEvent, { type: T }>; t: number } | null {
  const c = get().current;
  return c?.event.type === type ? { e: c.event as Extract<GameEvent, { type: T }>, t: now() - c.startedAt } : null;
}

const rest = { pos: new THREE.Vector3(0, TABLE_Y + 0.045, 0.1), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.9, Math.PI / 2)) };
const dummy = new THREE.Object3D();
const head = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), q2 = new THREE.Quaternion();

/** Pose du pistolet à l'instant présent. `grip` : à quel point la main du tireur le tient. */
export const gun = { pos: rest.pos.clone(), quat: rest.quat.clone(), grip: 0, shooterId: '', flash: 0, smoke: 0 };

function aimAt(shooterId: string, targetId: string, pos: THREE.Vector3, quat: THREE.Quaternion) {
  const s = seats.current.get(shooterId), v = seats.current.get(targetId);
  if (!s || !v) { pos.copy(rest.pos); quat.copy(rest.quat); return; }
  headOf(v, head);
  if (s === v) {
    if (s.isMe) { pos.set(0.1, 1.46, 1.38); head.set(0, 1.64, 2.2); }
    else { dir.copy(s.pos).setY(0).normalize(); side.set(-dir.z, 0, dir.x); pos.copy(s.pos).addScaledVector(dir, -0.6).addScaledVector(side, -0.2).setY(1.42); }
  } else if (s.isMe) pos.set(0.2, 1.36, 1.2);
  else { dir.copy(head).sub(s.pos).setY(0).normalize(); side.set(-dir.z, 0, dir.x); pos.copy(s.pos).addScaledVector(dir, 0.62).addScaledVector(side, 0.16).setY(1.33); }
  dummy.position.copy(pos); dummy.up.set(0, 1, 0); dummy.lookAt(head); quat.copy(dummy.quaternion);
}
const pA = new THREE.Vector3(), qA = new THREE.Quaternion(), pB = new THREE.Vector3(), qB = new THREE.Quaternion();

export function updateGun() {
  const shot = activeShot();
  if (!shot) { gun.pos.lerp(rest.pos, 0.2); gun.quat.slerp(rest.quat, 0.2); gun.grip = 0; gun.flash = 0; gun.smoke = 0; return; }
  const { e, t } = shot;
  gun.shooterId = e.shooterId;
  aimAt(e.shooterId, e.aimedId, pA, qA);
  if (e.deflected) {
    const k = ramp(t, POP_AT + 350, FIRE_AT - 250);
    if (k > 0) { aimAt(e.shooterId, e.hitId, pB, qB); pA.lerp(pB, k); qA.slerp(qB, k); pA.y += Math.sin(k * Math.PI) * 0.25; }
  }
  const up = ramp(t, 550, 1300) * (1 - ramp(t, 3950, 4650));
  gun.pos.copy(rest.pos).lerp(pA, up); gun.pos.y += Math.sin(up * Math.PI) * 0.12;
  gun.quat.copy(rest.quat).slerp(qA, up);
  const tense = ramp(t, 1400, FIRE_AT) * (t < FIRE_AT ? 1 : 0);
  gun.pos.x += Math.sin(t * 0.07) * 0.004 * tense; gun.pos.y += Math.cos(t * 0.09) * 0.004 * tense;
  const since = t - FIRE_AT;
  if (since > 0) {
    const kick = Math.exp(-since / 130) * (e.live ? 1 : 0.15);
    q2.setFromAxisAngle(side.set(1, 0, 0), -kick * 0.7);
    gun.quat.multiply(q2); gun.pos.y += kick * 0.1;
  }
  gun.flash = e.live && since >= 0 && since < 110 ? 1 - since / 110 : 0;
  gun.smoke = since >= 0 ? Math.min(1, since / 1500) : 0;
  gun.grip = ramp(t, 150, 500) * (1 - ramp(t, 4600, 4900));
}
