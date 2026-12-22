import type { ThreeElements } from '@react-three/fiber';
import { createContext, useContext, useMemo } from 'react';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Dégradé à 4 paliers : le rendu « cartoon » vient de là. */
const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 150, 215, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const cache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string, map?: THREE.Texture, emissive = 0) {
  const k = `${color}|${map?.uuid ?? ''}|${emissive}`;
  let m = cache.get(k);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, map: map ?? null, gradientMap: gradient });
    if (emissive) { m.emissive = new THREE.Color(color); m.emissiveIntensity = emissive; if (map) m.emissiveMap = map; }
    cache.set(k, m);
  }
  return m;
}
const geos = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, make: () => THREE.BufferGeometry) => { let g = geos.get(k); if (!g) geos.set(k, (g = make())); return g; };

export const Detail = createContext({ outlines: true, shadows: true });
export const INK = '#141a2b';

/** Trait d'encre : coque inversée, épaissie en espace caméra. Matériaux et géométries sont mutualisés. */
const inkMats = new Map<number, THREE.ShaderMaterial>();
function inkMaterial(width: number) {
  let m = inkMats.get(width);
  if (!m) {
    m = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { w: { value: width }, c: { value: new THREE.Color(INK) } },
      vertexShader: 'uniform float w; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); p.xyz += normalize(normalMatrix * normal) * w; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    inkMats.set(width, m);
  }
  return m;
}
const smooth = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const smoothed = (g: THREE.BufferGeometry) => { let s = smooth.get(g); if (!s) smooth.set(g, (s = toCreasedNormals(g, Math.PI))); return s; };

type MeshProps = Omit<ThreeElements['mesh'], 'args'> & { c: string; map?: THREE.Texture; glow?: number; line?: number };
function Part({ g, c, map, glow, line = 0, ...rest }: MeshProps & { g: THREE.BufferGeometry }) {
  const { outlines, shadows } = useContext(Detail);
  return (
    <mesh geometry={g} material={toon(c, map, glow)} castShadow={shadows} receiveShadow={shadows} {...rest}>
      {line > 0 && outlines && <mesh geometry={smoothed(g)} material={inkMaterial(line)} raycast={() => null} />}
    </mesh>
  );
}
export const Ball = ({ r = 1, seg = 20, ...p }: MeshProps & { r?: number; seg?: number }) => <Part g={geo(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)))} {...p} />;
export const Dome = ({ r = 1, a = Math.PI / 2, ...p }: MeshProps & { r?: number; a?: number }) => <Part g={geo(`d${r}|${a}`, () => new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, a))} {...p} />;
export const Box = ({ s, ...p }: MeshProps & { s: [number, number, number] }) => <Part g={geo(`b${s}`, () => new THREE.BoxGeometry(...s))} {...p} />;
export const Cyl = ({ t, b, h, seg = 20, open = false, ...p }: MeshProps & { t: number; b: number; h: number; seg?: number; open?: boolean }) => <Part g={geo(`c${t}|${b}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(t, b, h, seg, 1, open))} {...p} />;
export const Pill = ({ r, h, ...p }: MeshProps & { r: number; h: number }) => <Part g={geo(`p${r}|${h}`, () => new THREE.CapsuleGeometry(r, h, 6, 16))} {...p} />;
export const Ring = ({ r, w, arc = Math.PI * 2, ...p }: MeshProps & { r: number; w: number; arc?: number }) => <Part g={geo(`t${r}|${w}|${arc}`, () => new THREE.TorusGeometry(r, w, 8, 24, arc))} {...p} />;
/** Panneau plat texturé, non affecté par les contours. */
export function Panel({ w, h, map, glow = 0, color = '#ffffff', ...p }: Omit<ThreeElements['mesh'], 'args'> & { w: number; h: number; map?: THREE.Texture; glow?: number; color?: string }) {
  const g = useMemo(() => geo(`pl${w}|${h}`, () => new THREE.PlaneGeometry(w, h)), [w, h]);
  return <mesh geometry={g} material={toon(color, map, glow)} {...p} />;
}
