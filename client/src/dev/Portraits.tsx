import { Canvas } from '@react-three/fiber';
import { CHARACTER_IDS, ITEM_IDS, type CharacterId, type ItemId } from '@kepi/shared';
import { useState } from 'react';
import { Character } from '../scene/Character';
import { ItemModel } from '../scene/ItemModels';

/** Outil interne : génère les vignettes de public/ (voir tools/portraits.py). Absent de la version en ligne. */
export function Portraits() {
  const [id, setId] = useState<string>('');
  const face = (CHARACTER_IDS as readonly string[]).includes(id);
  Object.assign(window, { __pick: setId });
  return (
    <div style={{ width: 512, height: 512 }}>
      <Canvas frameloop="never" dpr={1} gl={{ alpha: true, preserveDrawingBuffer: true }} camera={{ position: [0, 0, 5], fov: 20, near: 0.1 }} onCreated={(s) => Object.assign(window, { __r3f: s })}>
        <hemisphereLight args={['#dfe8ff', '#8a5a3b', 2.2]} /><directionalLight position={[2, 3, 4]} intensity={2.6} />
        {face && <group key={id} position={[-0.02, -3.36, 0]} rotation={[0, -0.3, 0]} scale={2.1}><Character id={id as CharacterId} playerId="" idle /></group>}
        {(ITEM_IDS as readonly string[]).includes(id) && <group key={id} scale={3.7} rotation={[0.35, 0.35, 0]}><ItemModel id={id as ItemId} /></group>}
      </Canvas>
    </div>
  );
}
