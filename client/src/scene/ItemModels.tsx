import type { ItemId } from '@kepi/shared';
import { Ball, Box, Cyl, Dome, Panel, Ring } from './parts';
import { bagTex, cardboardTex, fineTex } from './textures';
import * as THREE from 'three';

/** Dix petits accessoires d'environ 25 cm, centrés sur l'origine. */
export function ItemModel({ id }: { id: ItemId }) {
  switch (id) {
    case 'sandwich': return (
      <group rotation={[0.3, 0, 0.25]}>
        <Box s={[0.34, 0.05, 0.13]} c="#e0a552" position={[0, 0.045, 0]} line={0.006} /><Box s={[0.36, 0.02, 0.15]} c="#f08d85" /><Box s={[0.37, 0.015, 0.16]} c="#7dbb4a" position={[0, 0.018, 0]} />
        <Box s={[0.34, 0.05, 0.13]} c="#d3943f" position={[0, -0.035, 0]} line={0.006} /><Box s={[0.05, 0.15, 0.17]} c="#c8322b" position={[0.06, 0.005, 0]} />
      </group>);
    case 'cafe': return (
      <group><Cyl t={0.085} b={0.07} h={0.17} c="#f2ead2" line={0.006} /><Cyl t={0.087} b={0.08} h={0.05} c="#2f57b5" /><Cyl t={0.074} b={0.074} h={0.01} c="#3a2012" position={[0, 0.083, 0]} /><Ring r={0.05} w={0.013} c="#f2ead2" position={[0.095, 0, 0]} /></group>);
    case 'carton': return <mesh><planeGeometry args={[0.2, 0.4]} /><meshBasicMaterial map={cardboardTex()} alphaTest={0.4} side={THREE.DoubleSide} /></mesh>;
    case 'lampe': return (
      <group rotation={[0, 0.5, 1.2]}><Cyl t={0.035} b={0.035} h={0.24} c="#2a3144" line={0.006} /><Cyl t={0.065} b={0.04} h={0.07} c="#1b2030" position={[0, 0.14, 0]} line={0.006} /><Cyl t={0.056} b={0.056} h={0.01} c="#fff3a6" glow={1.5} position={[0, 0.178, 0]} /><Box s={[0.02, 0.04, 0.02]} c="#c8322b" position={[0.036, 0.04, 0]} /></group>);
    case 'ethylotest': return (
      <group rotation={[0.2, -0.3, 0]}><Box s={[0.13, 0.22, 0.06]} c="#f0c22e" line={0.006} /><Box s={[0.09, 0.06, 0.01]} c="#9dffb8" glow={0.8} position={[0, 0.05, 0.032]} /><Ball r={0.02} c="#c8322b" position={[0, -0.05, 0.034]} /><Cyl t={0.015} b={0.015} h={0.13} c="#ffffff" position={[0.03, 0.17, 0]} line={0.004} /></group>);
    case 'gyrophare': return (
      <group><Cyl t={0.1} b={0.11} h={0.05} c="#1b2030" position={[0, -0.06, 0]} line={0.006} /><Cyl t={0.08} b={0.085} h={0.09} c="#3d7dff" glow={1.2} /><Dome r={0.08} c="#3d7dff" glow={1.2} position={[0, 0.045, 0]} /></group>);
    case 'sachet': return <Panel w={0.22} h={0.28} map={bagTex()} glow={0.2} />;
    case 'gav': return (
      <group rotation={[0.4, 0.3, 0]}><Ring r={0.075} w={0.015} c="#c9d2dc" position={[-0.1, 0, 0]} line={0.005} /><Ring r={0.075} w={0.015} c="#c9d2dc" position={[0.1, 0, 0]} line={0.005} /><Box s={[0.06, 0.018, 0.018]} c="#8d98a6" /></group>);
    case 'carnet': return <group rotation={[-0.2, 0.3, 0.1]}><Box s={[0.19, 0.24, 0.03]} c="#24479c" line={0.006} /><Panel w={0.17} h={0.21} map={fineTex()} glow={0.2} position={[0, -0.005, 0.017]} /></group>;
    case 'fouille': return (
      <group rotation={[0.15, 0.5, 0]}><Box s={[0.34, 0.08, 0.15]} c="#e2553d" line={0.006} /><Box s={[0.17, 0.07, 0.13]} c="#bfe3ee" position={[-0.02, 0.07, 0]} line={0.005} />{[-0.1, 0.1].flatMap((x) => [-0.075, 0.075].map((z) => <Cyl key={`${x}${z}`} t={0.04} b={0.04} h={0.03} c="#1b2030" position={[x, -0.045, z]} rotation={[Math.PI / 2, 0, 0]} />))}<Box s={[0.1, 0.015, 0.14]} c="#e2553d" position={[0.17, 0.09, 0]} rotation={[0, 0, 1]} /></group>);
  }
}
