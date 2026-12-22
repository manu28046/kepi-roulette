import { useFrame } from '@react-three/fiber';
import type { CharacterId } from '@kepi/shared';
import { useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { now, ramp } from '../clock';
import { FIRE_AT } from '../director';
import { get } from '../store';
import { TABLE_Y, headOf, seats } from './layout';
import { Ball, Box, Cyl, Dome, Panel, Pill, Ring } from './parts';
import { activeOf, activeShot, gun } from './pose';
import { fineTex } from './textures';

interface Look { skin: string; nose: string; top: string; sleeve: string; pants: string; w: number; h: number; head: [number, number, number]; hand: number }
const BLUE = '#2d55b0', NAVY = '#1d2d5c', GOLD = '#f2c14b';
const LOOKS: Record<CharacterId, Look> = {
  adjudant: { skin: '#f2b08a', nose: '#e88a6c', top: BLUE, sleeve: BLUE, pants: NAVY, w: 1.28, h: 1, head: [1.08, 1, 1], hand: 1.15 },
  stagiaire: { skin: '#f7cfae', nose: '#f0b08f', top: '#5b86d6', sleeve: '#5b86d6', pants: NAVY, w: 0.86, h: 0.94, head: [0.9, 1.1, 0.92], hand: 0.85 },
  motard: { skin: '#d99a6c', nose: '#c98458', top: '#23232c', sleeve: '#23232c', pants: '#16161d', w: 1.12, h: 1.03, head: [1, 1, 1], hand: 1.1 },
  brigadiere: { skin: '#c98a62', nose: '#b87650', top: BLUE, sleeve: '#8fb4ee', pants: NAVY, w: 1.36, h: 1.05, head: [1, 1.04, 0.96], hand: 1.2 },
  maitrechien: { skin: '#efb994', nose: '#e29a78', top: '#3e6b4b', sleeve: '#3e6b4b', pants: '#2b3a2f', w: 1.05, h: 1, head: [1, 1.04, 1], hand: 1 },
  radar: { skin: '#d9713f', nose: '#c45a30', top: '#8fb4ee', sleeve: '#8fb4ee', pants: NAVY, w: 1.15, h: 0.98, head: [1.04, 1, 1], hand: 1 },
};

/** Képi : bandeau, calotte, visière. */
function Kepi({ c = BLUE, band = NAVY, s = 1, ...p }: { c?: string; band?: string; s?: number; position?: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group {...p} scale={s}>
      <Cyl t={0.225} b={0.24} h={0.09} c={band} line={0.01} /><Cyl t={0.245} b={0.225} h={0.12} c={c} position={[0, 0.1, 0]} line={0.01} /><Cyl t={0.243} b={0.243} h={0.02} c={band} position={[0, 0.165, 0]} />
      <Ring r={0.236} w={0.011} c={GOLD} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.045, 0]} /><Ball r={0.032} c={GOLD} position={[0, 0.1, 0.232]} />
      <Cyl t={0.2} b={0.22} h={0.018} c="#12141c" position={[0, -0.035, 0.13]} rotation={[0.28, 0, 0]} line={0.008} />
    </group>
  );
}
function Hat({ id }: { id: CharacterId }): ReactNode {
  switch (id) {
    case 'adjudant': return <Kepi s={0.62} position={[0.04, 0.29, 0]} rotation={[0, 0, -0.14]} />;
    case 'stagiaire': return <Kepi s={1.14} position={[0, 0.215, -0.01]} rotation={[0.1, 0, 0.09]} />;
    case 'radar': return <Kepi position={[0, 0.2, -0.04]} rotation={[-0.24, 0, 0]} c="#2d55b0" />;
    case 'maitrechien': return <group position={[0, 0.15, 0]}><Dome r={0.275} c="#2f5239" line={0.01} /><Cyl t={0.17} b={0.19} h={0.02} c="#24402c" position={[0, 0.02, 0.23]} rotation={[0.18, 0, 0]} line={0.008} /><Box s={[0.12, 0.06, 0.02]} c={GOLD} position={[0, 0.1, 0.255]} rotation={[-0.4, 0, 0]} /></group>;
    case 'motard': return (
      <group position={[0, 0.05, -0.01]}>
        <Dome r={0.315} a={1.75} c="#f4f1e8" line={0.011} /><Box s={[0.09, 0.02, 0.62]} c={BLUE} position={[0, 0.305, 0]} /><Ring r={0.305} w={0.022} c={BLUE} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} />
        <Box s={[0.4, 0.02, 0.12]} c="#12141c" position={[0, 0.07, 0.33]} rotation={[0.2, 0, 0]} line={0.008} /><Ball r={0.035} c={GOLD} position={[0, 0.17, 0.27]} />
      </group>);
    case 'brigadiere': return <Kepi s={0.94} position={[0, 0.235, -0.02]} rotation={[-0.05, 0, 0]} />;
  }
}
/** Cheveux, moustaches et accessoires solidaires de la tête. */
function FaceExtras({ id }: { id: CharacterId }): ReactNode {
  switch (id) {
    case 'adjudant': return (
      <group>
        {[-1, 1].map((s) => <group key={s} scale={[s, 1, 1]}><Pill r={0.055} h={0.13} c="#6b3517" position={[0.1, -0.085, 0.265]} rotation={[0, 0, 1.25]} line={0.009} /><Pill r={0.034} h={0.11} c="#6b3517" position={[0.235, -0.04, 0.215]} rotation={[0, 0.3, 2.5]} line={0.008} /><Ball r={0.06} c="#6b3517" position={[0.255, 0.04, 0]} scale={[0.5, 1.5, 1]} /></group>)}
      </group>);
    case 'stagiaire': return <group>{[[-0.14, -0.04], [-0.1, -0.07], [0.14, -0.04], [0.1, -0.07]].map(([x, y]) => <Ball key={`${x}${y}`} r={0.011} seg={8} c="#d98a5a" position={[x!, y!, 0.235]} />)}</group>;
    case 'motard': return <group>{[-1, 1].map((s) => <Box key={s} s={[0.17, 0.105, 0.04]} c="#15151c" position={[s * 0.1, 0.035, 0.265]} rotation={[0, s * 0.25, s * -0.08]} line={0.009} />)}<Box s={[0.08, 0.02, 0.03]} c={GOLD} position={[0, 0.06, 0.29]} /><Ball r={0.2} c="#4a2a18" position={[0, -0.17, 0.08]} scale={[1, 0.62, 0.95]} /></group>;
    case 'brigadiere': return <group><Ball r={0.272} c="#2b1a14" position={[0, 0.06, -0.05]} scale={[1.02, 1, 1]} /><Ball r={0.13} c="#2b1a14" position={[0, 0.12, -0.33]} line={0.01} /><Ball r={0.03} c={GOLD} position={[0.265, -0.07, 0.02]} /><Ball r={0.03} c={GOLD} position={[-0.265, -0.07, 0.02]} /></group>;
    case 'maitrechien': return <group><Ball r={0.215} c="#b87a3c" position={[0, -0.13, 0.04]} scale={[1.05, 0.72, 1.02]} />{[-1, 1].map((s) => <Pill key={s} r={0.03} h={0.07} c="#b87a3c" position={[s * 0.06, -0.075, 0.27]} rotation={[0, 0, s * 1.35]} />)}</group>;
    // Trente étés de surveillance : la marque des jumelles.
    case 'radar': return <group>{[-1, 1].map((s) => <Ball key={s} r={0.092} c="#f8cfb0" position={[s * 0.092, 0.045, 0.178]} scale={[1, 0.95, 0.55]} />)}<Pill r={0.02} h={0.08} c="#8a6a4a" position={[0, -0.075, 0.265]} rotation={[0, 0, Math.PI / 2]} /></group>;
  }
}
function BodyExtras({ id }: { id: CharacterId }): ReactNode {
  switch (id) {
    case 'adjudant': return <group>{Array.from({ length: 11 }, (_, i) => <group key={i} position={[0.08 + (i % 4) * 0.062, 0.5 - Math.floor(i / 4) * 0.1, 0.262 - (i % 4) * 0.02]}><Box s={[0.035, 0.045, 0.012]} c={['#c8322b', '#58b368', '#f4f1e8', '#8a5fc0'][i % 4]!} /><Ball r={0.022} seg={10} c={GOLD} position={[0, -0.04, 0.004]} /></group>)}</group>;
    case 'stagiaire': return <group><Cyl t={0.25} b={0.315} h={0.46} c="#d8f03c" glow={0.25} position={[0, 0.3, 0]} scale={[1, 1, 0.8]} line={0.01} /><Cyl t={0.287} b={0.293} h={0.045} c="#f4f6f7" glow={0.3} position={[0, 0.3, 0]} scale={[1, 1, 0.8]} /><Box s={[0.016, 0.44, 0.02]} c="#6f7d1f" position={[0, 0.3, 0.228]} /><Box s={[0.12, 0.07, 0.012]} c="#f4f1e8" position={[0.11, 0.42, 0.222]} rotation={[-0.1, 0.2, 0.08]} /></group>;
    case 'motard': return <group><Box s={[0.02, 0.5, 0.02]} c="#c9d2dc" position={[0, 0.32, 0.268]} />{[-1, 1].map((s) => <Box key={s} s={[0.1, 0.14, 0.03]} c="#31313d" position={[s * 0.09, 0.56, 0.2]} rotation={[-0.3, 0, s * 0.5]} line={0.007} />)}<Ring r={0.17} w={0.045} c="#f4f1e8" position={[0, 0.63, 0]} rotation={[Math.PI / 2, 0, 0]} /></group>;
    case 'brigadiere': return <group><Box s={[0.1, 0.13, 0.03]} c="#f7d36a" position={[0.14, 0.44, 0.262]} rotation={[-0.15, 0.2, 0]} line={0.006} /><Box s={[0.1, 0.03, 0.035]} c="#c8322b" position={[0.14, 0.49, 0.262]} rotation={[-0.15, 0.2, 0]} /><Box s={[0.07, 0.17, 0.02]} c={NAVY} position={[0, 0.5, 0.262]} /></group>;
    case 'maitrechien': return <group><Ring r={0.14} w={0.011} c="#c8322b" position={[0, 0.52, 0.13]} rotation={[0.55, 0, 0]} /><Cyl t={0.026} b={0.026} h={0.06} c="#f0c22e" position={[0, 0.39, 0.268]} rotation={[0, 0, Math.PI / 2]} line={0.006} /><Box s={[0.14, 0.1, 0.02]} c="#2b4a35" position={[-0.13, 0.44, 0.23]} /></group>;
    case 'radar': return <group><Ring r={0.17} w={0.012} c="#15151c" position={[0, 0.52, 0.12]} rotation={[0.5, 0, 0]} />{[-1, 1].map((s) => <group key={s} position={[s * 0.052, 0.36, 0.3]}><Cyl t={0.045} b={0.055} h={0.13} c="#22262f" line={0.007} /><Cyl t={0.046} b={0.046} h={0.01} c="#7fc4de" glow={0.3} position={[0, -0.068, 0]} /></group>)}</group>;
  }
}
export function SleepingDog(props: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const body = useRef<THREE.Group>(null);
  useFrame(() => { if (body.current) body.current.scale.y = 1 + Math.sin(now() / 700) * 0.04; });
  return (
    <group {...props}>
      <group ref={body}><Ball r={0.2} c="#b87a3c" scale={[1.5, 0.8, 1]} position={[0, 0.15, 0]} line={0.009} /><Ball r={0.14} c="#3a2a20" scale={[1.5, 0.6, 0.9]} position={[-0.02, 0.22, 0]} /></group>
      <Ball r={0.12} c="#b87a3c" position={[0.33, 0.12, 0.06]} scale={[1.1, 0.9, 1]} line={0.008} /><Ball r={0.07} c="#3a2a20" position={[0.45, 0.09, 0.08]} scale={[1.3, 0.8, 1]} /><Ball r={0.025} seg={10} c="#111" position={[0.54, 0.11, 0.09]} />
      {[-1, 1].map((s) => <Ball key={s} r={0.06} c="#3a2a20" position={[0.28, 0.19, 0.06 + s * 0.1]} scale={[0.8, 1.2, 0.5]} rotation={[s * 0.8, 0, 0]} />)}
      <Pill r={0.03} h={0.2} c="#b87a3c" position={[-0.34, 0.09, 0.1]} rotation={[1.3, 0, 0.6]} />
    </group>
  );
}

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3(), mid = new THREE.Vector3(), elbow = new THREE.Vector3(), pole = new THREE.Vector3();
/** Place un cylindre unitaire entre deux points. */
function stretch(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  tmp.subVectors(b, a);
  const l = Math.max(0.001, tmp.length());
  o.position.copy(a).addScaledVector(tmp, 0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l));
}
const UPPER = 0.37, LOWER = 0.37;
function solveArm(shoulder: THREE.Vector3, hand: THREE.Vector3, side: number) {
  const d = Math.min(shoulder.distanceTo(hand), UPPER + LOWER - 0.01);
  tmp.subVectors(hand, shoulder).normalize();
  const along = (UPPER ** 2 - LOWER ** 2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
  pole.set(side * 0.9, -0.8, -0.25); pole.addScaledVector(tmp, -pole.dot(tmp)).normalize();
  mid.copy(shoulder).addScaledVector(tmp, along); elbow.copy(mid).addScaledVector(pole, off);
  return elbow;
}
const local = new THREE.Vector3(), target = new THREE.Vector3(), shoulder = new THREE.Vector3(), inv = new THREE.Quaternion();
const HIP = 0.56;

/** Personnage assis, entièrement procédural. `me` : seuls les bras sont affichés. */
export function Character({ id, playerId, me = false, idle = false }: { id: CharacterId; playerId: string; me?: boolean; idle?: boolean }) {
  const L = LOOKS[id];
  const root = useRef<THREE.Group>(null), torso = useRef<THREE.Group>(null), headG = useRef<THREE.Group>(null), hat = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null), cross = useRef<THREE.Group>(null), pupils = useRef<THREE.Group>(null), brows = useRef<THREE.Group>(null), mouth = useRef<THREE.Mesh>(null);
  const arms = useRef<(THREE.Object3D | null)[]>([]);
  const ticket = useRef<THREE.Group>(null), cuffs = useRef<THREE.Group>(null), stars = useRef<THREE.Group>(null);
  const st = useRef({ hands: [new THREE.Vector3(-0.3, 0.85, 0.55), new THREE.Vector3(0.3, 0.85, 0.55)], yaw: 0, pitch: 0, bend: 0, roll: 0, dead: 0, off: Math.random() * 10 }).current;
  // Vu de face, la gauche et la droite du personnage : index 0 = -x local = main droite.

  useFrame((_, dt) => {
    const g = root.current;
    if (!g) return;
    const s = get(), seat = seats.current.get(playerId), p = s.game?.players.find((x) => x.id === playerId);
    const T = now() / 1000 + st.off, k = 1 - Math.exp(-THREE.MathUtils.clamp(dt, 0, 0.1) * 9);
    const shot = idle ? null : activeShot(), out = idle ? null : activeOf('out'), item = idle ? null : activeOf('item');
    const isOut = out?.e.playerId === playerId;
    const dead = p ? !p.alive && !isOut : false;
    st.dead = dead ? 1 : isOut ? ramp(out!.t, 150, 620) : 0;

    const shooter = shot?.e.shooterId === playerId, aimed = shot?.e.aimedId === playerId, hit = shot?.e.hitId === playerId;
    const since = shot ? shot.t - FIRE_AT : -1;
    const struck = !!shot && hit && shot.e.live && since > 0;
    const scared = !!shot && aimed && since < 0 ? ramp(shot.t, 900, 1700) : 0;
    const puffed = p?.skip ? 1 : 0;

    // Buste
    let bend = Math.sin(T * 1.7) * 0.012 + puffed * 0.2, roll = Math.sin(T * 0.6) * 0.015;
    if (struck) bend -= Math.exp(-since / 420) * 0.75 * Math.min(1, since / 60);
    if (scared) bend -= 0.13 * scared;
    if (shooter && !aimed) bend += 0.1 * gun.grip;
    if (item?.e.playerId === playerId) bend += Math.sin(Math.min(1, item.t / 900) * Math.PI) * 0.12;
    if (item?.e.playerId === playerId && item.e.outcome === 'rotten' && item.t > 1500) roll += Math.sin(item.t / 40) * 0.05;
    const bubble = s.bubbles[playerId];
    if (bubble && performance.now() - bubble.at < 500) bend += Math.sin((performance.now() - bubble.at) / 500 * Math.PI) * 0.1;
    st.bend += (bend - st.bend) * (struck ? 0.8 : k); st.roll += (roll - st.roll) * k;
    const deadBend = 1.02 + (isOut ? Math.sin(ramp(out!.t, 560, 900) * Math.PI) * -0.08 : 0);
    const B = THREE.MathUtils.lerp(st.bend, deadBend, st.dead);
    torso.current!.rotation.set(B, 0, st.roll + (scared ? Math.sin(T * 60) * 0.012 * scared : 0) + st.dead * 0.12);

    // Regard
    let focusId = s.game?.turn?.playerId ?? '';
    if (shot) focusId = shooter ? (shot.t > FIRE_AT - 600 ? shot.e.hitId : shot.e.aimedId) : since > 0 ? shot.e.hitId : shot.e.shooterId;
    else if (item) focusId = item.e.playerId === playerId && item.e.targetId ? item.e.targetId : item.e.playerId;
    const focus = focusId && focusId !== playerId ? seats.current.get(focusId) : undefined;
    let yaw = Math.sin(T * 0.5) * 0.15, pitch = 0.06 + Math.sin(T * 0.37) * 0.04;
    if (seat && focus && !idle) {
      headOf(focus, target).sub(seat.pos); const a = Math.atan2(target.x, target.z) - seat.rotY;
      yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.1, 1.1); pitch = 0;
    } else if (focusId === playerId) pitch = 0.22;
    if (scared && shot!.e.shooterId === playerId) pitch = 0;
    st.yaw += (yaw - st.yaw) * k; st.pitch += (pitch - st.pitch) * k;
    if (headG.current) headG.current.rotation.set(st.pitch * (1 - st.dead) - B * 0.55 * (1 - st.dead) - st.dead * 0.35, st.yaw * (1 - st.dead) + st.dead * 0.7, struck ? Math.sin(since / 45) * 0.16 * Math.exp(-since / 400) : st.dead * 0.2);

    if (!me) {
      const blink = !idle && (T * 0.31) % 1 < 0.03 ? 0.1 : 1;
      eyes.current!.visible = st.dead < 0.5; cross.current!.visible = st.dead >= 0.5;
      const wide = 1 + scared * 0.35 + (struck ? 0.3 : 0);
      eyes.current!.scale.set(wide, wide * (puffed ? 0.5 : blink), 1);
      pupils.current!.position.x = THREE.MathUtils.clamp((yaw - st.yaw) * 0.05, -0.025, 0.025);
      const worry = id === 'stagiaire' ? -0.012 : 0;
      brows.current!.position.y = worry + scared * 0.05 + (struck ? 0.05 : 0) - (shooter && !aimed ? 0.022 * gun.grip : 0);
      mouth.current!.scale.set(1 - scared * 0.35, 1 + scared * 2.4 + (struck ? 3 : 0) + (id === 'stagiaire' ? 0.8 : 0), 1);
      // Le képi s'envole sous le choc, et retombe sur la table si c'est fini.
      const h = hat.current!;
      const fly = struck ? Math.min(1, since / 1500) : 0;
      h.position.set(struck ? Math.sin(fly * Math.PI) * 0.12 : 0, struck ? Math.sin(fly * Math.PI) * 0.62 : 0, st.dead * 0.1);
      h.rotation.set(struck ? fly * Math.PI * 4 : st.dead * 0.5, 0, struck ? Math.sin(fly * Math.PI) * 0.6 : st.dead * 0.35);
      stars.current!.visible = st.dead >= 1 || (struck && since < 2400);
      stars.current!.rotation.y = T * 2.6;
      ticket.current!.visible = !!p?.forced;
    }
    cuffs.current!.visible = !!p?.skip;

    // Bras
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, hand = st.hands[i]!;
      let x = side * (me ? 0.3 : 0.27), y = TABLE_Y + 0.06, z = (me ? 1.02 : 0.6) + Math.sin(T * 1.3 + i) * 0.006, speed = k;
      if (i === 1 && !shot && !p?.skip) y += Math.max(0, Math.sin(T * 2.2)) * 0.012;
      if (p?.skip) { x = side * 0.07; z = 0.58; }
      if (scared && !shooter) { x = side * 0.36; y = 1.34; z = 0.32; }
      if (item?.e.playerId === playerId && i === 0 && item.t < 1500) { x = -0.1; y = 1.08; z = 0.66; }
      if (st.dead > 0.3) { x = side * 0.46; y = TABLE_Y + 0.05; z = 0.78; speed = Math.max(k, 0.25); }
      if (shooter && i === 0 && gun.grip > 0 && seat) {
        local.copy(gun.pos).sub(seat.pos).applyQuaternion(inv.setFromAxisAngle(UP, -seat.rotY));
        local.y -= 0.05;
        hand.lerp(local, gun.grip >= 0.95 ? 1 : 0.3);
      } else hand.lerp(target.set(x, y, z), speed);
      shoulder.set(side * 0.27 * L.w, 0.52, 0).applyEuler(torso.current!.rotation); shoulder.y += HIP * 1;
      if (me) shoulder.set(side * 0.3, 1.0, -0.02);
      // Le bras s'allonge un peu : licence cartoon.
      const reach = shoulder.distanceTo(hand), over = reach - (UPPER + LOWER - 0.02);
      if (over > 0) shoulder.addScaledVector(tmp.subVectors(hand, shoulder).normalize(), over);
      const e = solveArm(shoulder, hand, side);
      stretch(arms.current[i * 3]!, shoulder, e); stretch(arms.current[i * 3 + 1]!, e, hand);
      const h = arms.current[i * 3 + 2]!; h.position.copy(hand); h.quaternion.setFromUnitVectors(UP, tmp.subVectors(hand, e).normalize());
    }
  });

  const hs = L.hand;
  return (
    <group ref={root}>
      <group ref={torso} position={[0, HIP, 0]}>
        {!me && <>
          <Cyl t={0.2} b={0.3} h={0.6} c={L.top} position={[0, 0.3, 0]} scale={[L.w, L.h, 0.82]} line={0.011} />
          <Ball r={0.215} c={L.top} position={[0, 0.56 * L.h, 0]} scale={[L.w * 1.16, 0.55, 0.85]} line={0.011} />
          <Cyl t={0.305} b={0.31} h={0.06} c="#15151c" position={[0, 0.05, 0]} scale={[L.w, 1, 0.84]} /><Box s={[0.08, 0.06, 0.02]} c={GOLD} position={[0, 0.05, 0.262]} />
          {id !== 'motard' && [-1, 1].map((s) => <Box key={s} s={[0.13, 0.025, 0.1]} c={NAVY} position={[s * 0.2 * L.w, 0.66 * L.h, 0]} rotation={[0, 0, s * -0.25]} />)}
          <BodyExtras id={id} />
          <Cyl t={0.085} b={0.1} h={0.12} c={L.skin} position={[0, 0.69, 0]} />
        </>}
        <group ref={headG} position={[0, 0.96, 0.02]} visible={!me}>
          {!me && <>
            <Ball r={0.27} seg={28} c={L.skin} scale={L.head} line={0.012} />
            {[-1, 1].map((s) => <Ball key={s} r={0.06} c={L.skin} position={[s * 0.27 * L.head[0], -0.01, 0]} scale={[0.5, 1, 0.8]} line={0.008} />)}
            <Ball r={0.058} c={L.nose} position={[0, -0.02, 0.28]} scale={id === 'stagiaire' ? [0.75, 0.8, 1] : [1.1, 1, 1.05]} line={0.008} />
            <group ref={eyes} position={[0, 0.05, 0.215]}>
              {[-1, 1].map((s) => <Ball key={s} r={id === 'stagiaire' ? 0.066 : 0.055} c="#ffffff" position={[s * 0.09, 0, 0]} scale={[1, 1.15, 0.6]} line={0.006} />)}
              <group ref={pupils}>{[-1, 1].map((s) => <Ball key={s} r={id === 'stagiaire' ? 0.017 : 0.024} seg={12} c="#15151c" position={[s * 0.086, 0, 0.032]} scale={[1, 1.2, 0.6]} />)}</group>
            </group>
            <group ref={cross} position={[0, 0.05, 0.262]} visible={false}>{[-1, 1].flatMap((s) => [-1, 1].map((r) => <Box key={`${s}${r}`} s={[0.1, 0.02, 0.02]} c="#15151c" position={[s * 0.09, 0, 0]} rotation={[0, s * 0.3, r * 0.78]} />))}</group>
            <group ref={brows}>{id !== 'motard' && [-1, 1].map((s) => <Box key={s} s={[0.1, 0.024, 0.03]} c={{ adjudant: '#6b3517', stagiaire: '#d98a3a', motard: '#000', brigadiere: '#2b1a14', maitrechien: '#b87a3c', radar: '#8a6a4a' }[id]} position={[s * 0.092, 0.135, 0.232]} rotation={[0, s * 0.3, s * (id === 'stagiaire' ? -0.3 : id === 'brigadiere' ? 0.32 : 0.08)]} />)}</group>
            <mesh ref={mouth} position={[0, -0.135, 0.236]}><sphereGeometry args={[0.032, 14, 10]} /><meshBasicMaterial color="#5a1f1c" /></mesh>
            <FaceExtras id={id} />
            <group ref={hat}><Hat id={id} /></group>
            <group ref={ticket} position={[0, 0.1, 0.3]} rotation={[-0.1, 0, 0.12]} visible={false}><Panel w={0.17} h={0.21} map={fineTex()} glow={0.25} /></group>
            <group ref={stars} position={[0, 0.36, 0]} visible={false}>{[0, 1, 2, 3].map((i) => <mesh key={i} position={[Math.cos(i * 1.57) * 0.33, 0.03 * (i % 2), Math.sin(i * 1.57) * 0.33]}><octahedronGeometry args={[0.04]} /><meshBasicMaterial color="#ffd23c" /></mesh>)}</group>
          </>}
        </group>
      </group>
      {!me && <group>{[-1, 1].map((s) => <group key={s}><Pill r={0.11} h={0.34} c={L.pants} position={[s * 0.16, HIP - 0.06, 0.24]} rotation={[Math.PI / 2, 0, 0]} /><Pill r={0.08} h={0.32} c={L.pants} position={[s * 0.16, 0.28, 0.46]} /><Box s={[0.13, 0.09, 0.26]} c="#15151c" position={[s * 0.16, 0.045, 0.52]} /></group>)}</group>}
      {[0, 1].map((i) => (
        <group key={i}>
          <group ref={(o) => { arms.current[i * 3] = o; }}><Cyl t={0.068 * hs} b={0.085 * hs} h={1} c={L.sleeve} line={0.009} /></group>
          <group ref={(o) => { arms.current[i * 3 + 1] = o; }}><Cyl t={0.058 * hs} b={0.066 * hs} h={1} c={id === 'radar' ? L.skin : L.sleeve} line={0.009} /></group>
          <group ref={(o) => { arms.current[i * 3 + 2] = o; }}>
            <Ball r={0.066 * hs} c={id === 'motard' ? '#15151c' : L.skin} scale={[1, 1.15, 0.8]} line={0.009} />
            {[-1, 0, 1].map((f) => <Pill key={f} r={0.02 * hs} h={0.045} c={id === 'motard' ? '#15151c' : L.skin} position={[f * 0.036 * hs, 0.075 * hs, 0]} rotation={[0, 0, -f * 0.15]} line={0.006} />)}
            <Pill r={0.021 * hs} h={0.03} c={id === 'motard' ? '#15151c' : L.skin} position={[(i ? -1 : 1) * 0.066 * hs, 0.02, 0]} rotation={[0, 0, (i ? 1 : -1) * 0.9]} line={0.006} />
            <Cyl t={0.07 * hs} b={0.074 * hs} h={0.045} c={id === 'motard' ? '#c9d2dc' : NAVY} position={[0, -0.075 * hs, 0]} />
          </group>
        </group>
      ))}
      <group ref={cuffs} position={[0, TABLE_Y + 0.09, 0.53]} visible={false}><Ring r={0.085} w={0.02} c="#d5dde6" position={[-0.085, 0, 0]} rotation={[0.3, 0, 0]} line={0.006} /><Ring r={0.085} w={0.02} c="#d5dde6" position={[0.085, 0, 0]} rotation={[0.3, 0, 0]} line={0.006} /></group>
    </group>
  );
}
