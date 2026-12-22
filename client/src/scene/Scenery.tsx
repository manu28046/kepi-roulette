import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef, useContext } from 'react';
import * as THREE from 'three';
import { now } from '../clock';
import { get } from '../store';
import { SEAT_R, TABLE_R, TABLE_Y } from './layout';
import { Ball, Box, Cyl, Detail, Dome, Panel, Pill, Ring, toon } from './parts';
import { calendarTex, coffeeTex, floorTex, minitelTex, mirrorTex, noticeTex, posters, vendingTex, wallTex, windowTex, woodTex } from './textures';

const W = 4.1, D = 3.5, H = 3.3;
const hauntAge = (id: string) => { const h = get().haunt; return h?.id === id ? performance.now() - h.at : Infinity; };

function Chair({ angle }: { angle: number }) {
  return (
    <group position={[-Math.sin(angle) * (SEAT_R + 0.04), 0, Math.cos(angle) * (SEAT_R + 0.04)]} rotation={[0, Math.PI - angle, 0]}>
      <Box s={[0.56, 0.06, 0.52]} c="#7d4a26" position={[0, 0.44, 0]} line={0.009} />
      <Box s={[0.54, 0.42, 0.05]} c="#8f5730" position={[0, 0.98, -0.29]} rotation={[-0.1, 0, 0]} line={0.009} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Cyl key={`${x}${z}`} t={0.028} b={0.024} h={z < 0 ? 1.1 : 0.44} c="#39404e" position={[x * 0.24, z < 0 ? 0.55 : 0.22, z * 0.22 - (z < 0 ? 0.03 : 0)]} />))}
    </group>
  );
}
export const Table = memo(() => (
  <group>
    <Cyl t={TABLE_R} b={TABLE_R - 0.02} h={0.08} seg={48} c="#7a4420" position={[0, TABLE_Y - 0.04, 0]} line={0.014} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TABLE_Y + 0.002, 0]} receiveShadow material={toon('#ffffff', woodTex())}><circleGeometry args={[TABLE_R - 0.015, 48]} /></mesh>
    <Cyl t={0.14} b={0.2} h={0.7} c="#5d3317" position={[0, 0.38, 0]} /><Cyl t={0.5} b={0.6} h={0.07} c="#5d3317" position={[0, 0.035, 0]} />
    {/* Le sous-main du chef, où repose le pistolet. */}
    <Cyl t={0.3} b={0.3} h={0.01} seg={32} c="#2f6b58" position={[0, TABLE_Y + 0.007, 0.1]} /><Ring r={0.3} w={0.008} c="#f2c14b" rotation={[Math.PI / 2, 0, 0]} position={[0, TABLE_Y + 0.01, 0.1]} />
    <group position={[-0.42, TABLE_Y, -0.35]}><Cyl t={0.1} b={0.08} h={0.035} c="#8fa3a8" position={[0, 0.018, 0]} line={0.006} /><Cyl t={0.011} b={0.011} h={0.09} c="#f4f1e8" position={[0.07, 0.045, 0]} rotation={[0, 0, 1.2]} /></group>
  </group>
));

function Neon() {
  const light = useRef<THREE.SpotLight>(null), tube = useRef<THREE.MeshBasicMaterial>(null), rig = useRef<THREE.Group>(null);
  const { shadows } = useContext(Detail);
  useFrame(() => {
    const t = now() / 1000, age = hauntAge('neon');
    let v = 1 - (Math.sin(t * 37) > 0.97 ? 0.35 : 0);
    if (t % 11 < 0.5) v = Math.sin(t * 70) > 0 ? 0.35 : 1;
    if (age < 1800) v = Math.sin(age / 23) * Math.sin(age / 61) > 0.1 ? 0.9 : 0.04;
    light.current!.intensity = 30 * v;
    tube.current!.color.setRGB(1 * v, 0.97 * v, 0.8 * v);
    rig.current!.rotation.z = Math.sin(t * 0.8) * 0.02 + (age < 1800 ? Math.sin(age / 90) * 0.06 : 0);
  });
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0.6, -0.2); return o; }, []);
  return (
    <>
      <primitive object={aim} />
      <spotLight ref={light} target={aim} position={[0, 3.15, 0.35]} angle={1.2} penumbra={0.85} color="#ffeec2" decay={1.6} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-camera-near={0.5} shadow-camera-far={7} />
      <group ref={rig} position={[0, H, -0.25]}>
        {[-0.6, 0.6].map((x) => <Cyl key={x} t={0.008} b={0.008} h={0.42} c="#222" position={[x, -0.2, 0]} />)}
        <Box s={[1.7, 0.07, 0.24]} c="#d9dfd2" position={[0, -0.43, 0]} line={0.01} />
        <mesh position={[0, -0.485, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 1.55, 10]} /><meshBasicMaterial ref={tube} toneMapped={false} /></mesh>
      </group>
    </>
  );
}
/** Lumières du véhicule garé dehors. */
function Beacons() {
  const blue = useRef<THREE.PointLight>(null), red = useRef<THREE.PointLight>(null), gb = useRef<THREE.MeshBasicMaterial>(null), gr = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const t = now() / 1000, b = Math.max(0, Math.sin(t * 3.4)) ** 2, r = Math.max(0, Math.sin(t * 3.4 + Math.PI)) ** 2;
    blue.current!.intensity = 5 + b * 20; red.current!.intensity = r * 9;
    gb.current!.opacity = b * 0.75; gr.current!.opacity = r * 0.7;
  });
  return (
    <group>
      <pointLight ref={blue} position={[-2.5, 2.1, -2.7]} color="#2f6bff" decay={1.5} distance={9} /><pointLight ref={red} position={[-1.5, 2, -2.7]} color="#ff3628" decay={1.5} distance={9} />
      <mesh position={[-2.32, 1.95, -D + 0.05]}><circleGeometry args={[0.3, 24]} /><meshBasicMaterial ref={gb} color="#4f86ff" transparent toneMapped={false} /></mesh>
      <mesh position={[-1.78, 1.95, -D + 0.05]}><circleGeometry args={[0.3, 24]} /><meshBasicMaterial ref={gr} color="#ff5a42" transparent toneMapped={false} /></mesh>
    </group>
  );
}
function Minitel() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { const a = hauntAge('minitel'); g.current!.rotation.z = a < 1200 ? Math.sin(a / 18) * 0.09 : 0; g.current!.position.y = 0.79 + (a < 1200 ? Math.abs(Math.sin(a / 60)) * 0.05 : 0); });
  return (
    <group ref={g} position={[0, 0.79, 0]}>
      <Box s={[0.46, 0.4, 0.36]} c="#c2a477" position={[0, 0.24, -0.05]} line={0.01} /><Box s={[0.38, 0.3, 0.02]} c="#3a2d20" position={[0, 0.25, 0.135]} /><Panel w={0.34} h={0.26} map={minitelTex()} glow={1} position={[0, 0.25, 0.148]} />
      <Box s={[0.46, 0.035, 0.24]} c="#b39465" position={[0, 0.03, 0.26]} rotation={[0.1, 0, 0]} line={0.008} />{[0, 1, 2].map((r) => <Box key={r} s={[0.38, 0.015, 0.045]} c="#4a3a2a" position={[0, 0.055 - r * 0.006, 0.19 + r * 0.065]} rotation={[0.1, 0, 0]} />)}
    </group>
  );
}
function CoffeeMachine() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { const a = hauntAge('cafe'); g.current!.rotation.z = a < 1600 ? Math.sin(a / 25) * 0.035 : 0; });
  return <group ref={g} position={[2.05, 0, -D + 0.42]}><Box s={[0.82, 1.8, 0.7]} c="#5b4636" position={[0, 0.9, 0]} line={0.014} /><Panel w={0.78} h={1.25} map={coffeeTex()} glow={0.35} position={[0, 1.12, 0.357]} /><Cyl t={0.055} b={0.045} h={0.1} c="#f4f1e8" position={[-0.16, 0.66, 0.38]} /></group>;
}
const Desk = memo(() => (
  <group position={[-W + 0.5, 0, -0.7]} rotation={[0, Math.PI / 2, 0]}>
    <Box s={[1.7, 0.06, 0.8]} c="#8f5730" position={[0, 0.76, 0]} line={0.012} />{[-0.62, 0.62].map((x) => <Box key={x} s={[0.4, 0.72, 0.7]} c="#4d5a52" position={[x, 0.37, 0]} line={0.01} />)}{[-0.62, 0.62].flatMap((x) => [0.2, 0.42, 0.62].map((y) => <Box key={`${x}${y}`} s={[0.12, 0.025, 0.02]} c="#c9d2dc" position={[x, y, 0.36]} />))}
    <Minitel />
    {Array.from({ length: 9 }, (_, i) => <Box key={i} s={[0.32, 0.045, 0.4]} c={['#e0a13a', '#c8322b', '#58966e', '#efe2bd'][i % 4]!} position={[-0.58 + Math.sin(i * 5) * 0.03, 0.815 + i * 0.047, 0]} rotation={[0, Math.sin(i * 3) * 0.2, 0]} line={0.005} />)}
    {Array.from({ length: 4 }, (_, i) => <Box key={i} s={[0.3, 0.04, 0.38]} c={['#4aa3d8', '#efe2bd', '#e0a13a', '#c8322b'][i]!} position={[0.6, 0.81 + i * 0.042, 0.04]} rotation={[0, Math.cos(i * 4) * 0.25, 0]} line={0.005} />)}
    <group position={[0.6, 0.99, 0.02]} rotation={[0, 0.4, 0]}><Cyl t={0.07} b={0.06} h={0.14} c="#c8322b" line={0.006} /><Ring r={0.04} w={0.012} c="#c8322b" position={[0.08, 0, 0]} /></group>
  </group>
));
const Walls = memo(() => {
  const wall = toon('#ffffff', wallTex());
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={toon('#ffffff', floorTex())}><planeGeometry args={[W * 2, D * 2 + 1.4]} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} material={toon('#8d8a72')}><planeGeometry args={[W * 2, D * 2 + 1.4]} /></mesh>
      <mesh position={[0, H / 2, -D]} receiveShadow material={wall}><planeGeometry args={[W * 2, H]} /></mesh>
      <mesh position={[0, H / 2, D + 0.7]} rotation={[0, Math.PI, 0]} material={wall}><planeGeometry args={[W * 2, H]} /></mesh>
      <mesh position={[-W, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={wall}><planeGeometry args={[D * 2 + 1.4, H]} /></mesh>
      <mesh position={[W, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={wall}><planeGeometry args={[D * 2 + 1.4, H]} /></mesh>
      <Box s={[W * 2, 0.14, 0.05]} c="#4d3226" position={[0, 0.07, -D + 0.03]} /><Box s={[0.05, 0.14, D * 2]} c="#4d3226" position={[-W + 0.03, 0.07, 0]} /><Box s={[0.05, 0.14, D * 2]} c="#4d3226" position={[W - 0.03, 0.07, 0]} />
      <Cyl t={0.045} b={0.045} h={W * 2} c="#a08a5a" position={[0, H - 0.2, -D + 0.1]} rotation={[0, 0, Math.PI / 2]} line={0.007} /><Cyl t={0.04} b={0.04} h={H} c="#a08a5a" position={[-3.5, H / 2, -D + 0.1]} line={0.007} />
    </group>
  );
});
const Decor = memo(() => (
  <group>
    <group position={[-2.05, 1.95, -D + 0.03]}>
      <Panel w={1.25} h={1.1} map={windowTex()} glow={0.8} /><Box s={[1.42, 0.09, 0.12]} c="#efe2bd" position={[0, 0.58, 0.02]} line={0.01} /><Box s={[1.5, 0.09, 0.2]} c="#efe2bd" position={[0, -0.58, 0.05]} line={0.01} />
      {[-0.67, 0.67].map((x) => <Box key={x} s={[0.09, 1.2, 0.12]} c="#efe2bd" position={[x, 0, 0.02]} line={0.01} />)}{[-0.4, -0.2, 0, 0.2, 0.4].map((x) => <Cyl key={x} t={0.018} b={0.018} h={1.12} c="#39404e" position={[x, 0, 0.07]} />)}
      <group position={[0.5, -0.45, 0.12]}><Cyl t={0.09} b={0.065} h={0.15} c="#c8643b" line={0.006} /><Pill r={0.05} h={0.14} c="#5a9a4a" position={[0, 0.17, 0]} line={0.006} /></group>
    </group>
    <group position={[0.05, 1.85, -D + 0.03]}><Panel w={1.9} h={1} map={mirrorTex()} glow={0.45} />{[-0.53, 0.53].map((y) => <Box key={y} s={[2.05, 0.08, 0.07]} c="#39404e" position={[0, y, 0.01]} line={0.009} />)}{[-0.99, 0.99].map((x) => <Box key={x} s={[0.08, 1.1, 0.07]} c="#39404e" position={[x, 0, 0.01]} line={0.009} />)}</group>
    <CoffeeMachine />
    <group position={[3.15, 0, -D + 0.5]}><Box s={[1.1, 2.05, 0.85]} c="#a82a22" position={[0, 1.03, 0]} line={0.015} /><Panel w={1.04} h={1.85} map={vendingTex()} glow={0.5} position={[0, 1.06, 0.432]} /></group>
    <Desk />
    {([[1.5, 2.28, -0.05], [-3.15, 1.75, 0.05]] as const).map(([x, y, r], i) => <Panel key={x} w={0.55} h={0.76} map={posters[i]!()} glow={0.12} position={[x, y, -D + 0.04]} rotation={[0, 0, r]} />)}
    <Panel w={0.62} h={0.85} map={posters[1]()} glow={0.12} position={[W - 0.04, 1.95, -1.2]} rotation={[0, -Math.PI / 2, 0.04]} />
    <Panel w={0.62} h={0.85} map={posters[2]()} glow={0.12} position={[-W + 0.04, 2.1, 0.45]} rotation={[0, Math.PI / 2, -0.06]} />
    <Panel w={0.7} h={0.48} map={noticeTex()} glow={0.12} position={[-W + 0.04, 2.15, -0.7]} rotation={[0, Math.PI / 2, 0.02]} />
    <Panel w={0.45} h={0.6} map={calendarTex()} glow={0.12} position={[W - 0.04, 2, -0.2]} rotation={[0, -Math.PI / 2, -0.03]} />
    <group position={[W - 0.3, 0, 0.3]} rotation={[0, -Math.PI / 2, 0]}>{[0, 1, 2].map((i) => <group key={i} position={[0, 0.25 + i * 0.46, 0]}><Box s={[0.6, 0.44, 0.5]} c="#6f7f74" line={0.01} /><Box s={[0.16, 0.03, 0.03]} c="#c9d2dc" position={[0, 0.08, 0.26]} /></group>)}<group position={[0, 1.55, 0]}><Cyl t={0.13} b={0.15} h={0.12} c="#8f5730" line={0.006} /><Ball r={0.17} c="#f2c14b" position={[0, 0.2, 0]} scale={[1, 1, 0.8]} line={0.007} /></group></group>
    <group position={[-3.6, 0, -2.75]}><Cyl t={0.02} b={0.02} h={1.8} c="#5d3317" position={[0, 0.9, 0]} line={0.005} /><Cyl t={0.18} b={0.22} h={0.05} c="#5d3317" position={[0, 0.03, 0]} /><group position={[0, 1.72, 0.06]} rotation={[0.3, 0, 0.1]}><Dome r={0.15} c="#f4f1e8" line={0.006} /></group></group>
  </group>
));
export function Scenery({ chairs }: { chairs: number[] }) {
  return (
    <group>
      <hemisphereLight args={['#9fb4f2', '#4a3226', 0.8]} /><Neon /><Beacons /><Walls /><Decor /><Table />
      {chairs.map((a) => <Chair key={a.toFixed(3)} angle={a} />)}
    </group>
  );
}
