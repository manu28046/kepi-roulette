import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ItemId } from '@kepi/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { now, ramp } from '../clock';
import { FIRE_AT, POP_AT } from '../director';
import { canAct, get, set, useStore } from '../store';
import { pickTarget, tagEls } from '../ui/Tags';
import { targetable } from '../ui/targeting';
import { Character, SleepingDog } from './Character';
import { ItemModel } from './ItemModels';
import { Scenery } from './Scenery';
import { TABLE_Y, headOf, layout, seats, type Seat } from './layout';
import { Box, Cyl, Detail, Panel, Ring } from './parts';
import { activeOf, activeShot, gun, updateGun } from './pose';
import { bagTex, cardboardTex, flashTex, smokeTex } from './textures';

// ───────────── Pistolet ─────────────
function Gun() {
  const g = useRef<THREE.Group>(null), flash = useRef<THREE.Mesh>(null), smoke = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null);
  useFrame(() => {
    updateGun();
    g.current!.position.copy(gun.pos); g.current!.quaternion.copy(gun.quat);
    flash.current!.visible = gun.flash > 0; flash.current!.scale.setScalar(0.5 + (1 - gun.flash) * 0.9);
    light.current!.intensity = gun.flash * 60;
    const live = activeShot()?.e.live;
    smoke.current!.children.forEach((m, i) => {
      const k = Math.min(1, gun.smoke * (live ? 1 : 1.5) - i * 0.06), mat = (m as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.visible = k > 0 && k < 1;
      m.position.set(Math.sin(i * 2.4) * 0.12 * k, 0.04 + k * 0.3 + Math.cos(i * 1.7) * 0.07 * k, 0.34 + i * 0.05 * k + k * 0.12);
      m.scale.setScalar((live ? 0.16 : 0.1) + k * (live ? 0.42 : 0.2)); mat.opacity = (1 - k) * 0.75;
    });
  });
  const dark = '#2a2f3d', steel = '#8d98a6';
  return (
    <group ref={g} scale={1.15}>
      <Box s={[0.05, 0.06, 0.34]} c={steel} position={[0, 0.045, 0.11]} line={0.008} /><Box s={[0.046, 0.04, 0.3]} c={dark} position={[0, 0, 0.1]} line={0.007} />
      <Cyl t={0.017} b={0.017} h={0.04} c="#111" position={[0, 0.045, 0.29]} rotation={[Math.PI / 2, 0, 0]} />
      <Box s={[0.05, 0.17, 0.075]} c="#7a4420" position={[0, -0.085, -0.02]} rotation={[0.25, 0, 0]} line={0.008} /><Ring r={0.036} w={0.008} c={dark} position={[0, -0.035, 0.075]} rotation={[0, Math.PI / 2, 0]} /><Box s={[0.012, 0.035, 0.012]} c="#f2c14b" position={[0, -0.028, 0.075]} />
      <Box s={[0.012, 0.022, 0.02]} c="#c8322b" position={[0, 0.085, 0.265]} /><Box s={[0.03, 0.035, 0.025]} c={dark} position={[0, 0.07, -0.07]} rotation={[-0.4, 0, 0]} />
      <mesh ref={flash} position={[0, 0.05, 0.42]} visible={false}><planeGeometry args={[0.8, 0.8]} /><meshBasicMaterial map={flashTex()} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <group ref={smoke}>{[0, 1, 2, 3, 4].map((i) => <Billboard key={i}><planeGeometry /><meshBasicMaterial map={smokeTex()} transparent depthWrite={false} color="#e9e3d0" /></Billboard>)}</group>
      <pointLight ref={light} position={[0, 0.1, 0.5]} color="#ffc25a" intensity={0} distance={6} />
    </group>
  );
}
function Billboard({ children }: { children: React.ReactNode }) {
  const m = useRef<THREE.Mesh>(null), q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(({ camera }) => { m.current!.parent!.getWorldQuaternion(q).invert(); m.current!.quaternion.copy(q.multiply(camera.quaternion)); });
  return <mesh ref={m}>{children}</mesh>;
}

// ───────────── Objet en cours d'utilisation ─────────────
const from = new THREE.Vector3(), to = new THREE.Vector3(), hover = new THREE.Vector3();
function FlyingItem() {
  const cur = useStore((s) => (s.current?.event.type === 'item' ? s.current : null));
  const g = useRef<THREE.Group>(null);
  const e = cur?.event.type === 'item' ? cur.event : null;
  useFrame(() => {
    if (!g.current || !cur || !e) return;
    const t = now() - cur.startedAt, user = seats.current.get(e.playerId);
    if (!user) return;
    from.copy(user.pos).multiplyScalar(0.6).setY(TABLE_Y + 0.1);
    if (user.isMe) hover.set(-0.02, 1.36, 1.2); else headOf(user, hover).multiplyScalar(0.56).setY(1.3);
    const dest = e.targetId ? seats.current.get(e.targetId) : null;
    if (e.item === 'fouille') to.set(0, TABLE_Y + 0.2, 0.1);
    else if (e.item === 'gyrophare' || e.item === 'carton') to.copy(user.pos).multiplyScalar(0.6).setY(TABLE_Y + 0.15);
    else headOf(dest ?? user, to);
    const up = ramp(t, 0, 450), go = ramp(t, 1350, 1800);
    g.current.position.copy(from).lerp(hover, up).lerp(to, go); g.current.position.y += Math.sin(go * Math.PI) * 0.22;
    g.current.rotation.y = e.item === 'lampe' || e.item === 'ethylotest' ? Math.sin(t / 300) * 0.4 : (t / 1000) * 2.4;
    g.current.scale.setScalar(Math.max(0.001, up * (user.isMe ? 0.85 : 1.25) * (1 - ramp(t, 1700, 1950))));
  });
  return e ? <group ref={g} scale={0.001}><ItemModel id={e.item as ItemId} /></group> : null;
}

// ───────────── Devant chaque joueur : scellés et effets en cours ─────────────
function Belongings({ seat }: { seat: Seat }) {
  const p = useStore((s) => s.game?.players.find((x) => x.id === seat.id));
  const beacon = useRef<THREE.PointLight>(null), spin = useRef<THREE.Group>(null), stand = useRef<THREE.Group>(null);
  useFrame(() => {
    if (beacon.current) beacon.current.intensity = 1 + Math.max(0, Math.sin(now() / 110)) * 5;
    if (spin.current) spin.current.rotation.y = now() / 160;
    if (stand.current) {
      const shot = activeShot(), pop = shot?.e.deflected && shot.e.aimedId === seat.id ? ramp(shot.t, POP_AT, POP_AT + 250) : 0;
      stand.current.position.set(0.42 * (1 - pop), TABLE_Y + 0.01 + Math.sin(pop * Math.PI) * 0.2, 0.62);
      stand.current.scale.setScalar(1 + pop * 1.1);
      stand.current.rotation.z = Math.sin(now() / 900) * 0.02;
    }
  });
  if (!p?.alive) return null;
  const n = Math.min(p.itemCount, 12);
  return (
    <group position={seat.pos} rotation={[0, seat.rotY, 0]}>
      {!seat.isMe && Array.from({ length: n }, (_, i) => <group key={i} position={[-0.3 + (i % 4) * 0.1, TABLE_Y + 0.02 + Math.floor(i / 4) * 0.028, 0.8 + (i % 2) * 0.03]} rotation={[-Math.PI / 2, 0, Math.PI + Math.sin(i * 7) * 0.35]}><Box s={[0.1, 0.13, 0.02]} c="#dfe8ea" line={0.004} /><Panel w={0.095} h={0.125} map={bagTex()} glow={0.15} position={[0, 0, 0.0115]} /></group>)}
      {p.gyro && <group position={[0.3, TABLE_Y, 0.86]}><group scale={0.8} position={[0, 0.07, 0]}><ItemModel id="gyrophare" /></group><group ref={spin}><Box s={[0.02, 0.03, 0.05]} c="#ffffff" glow={1} position={[0, 0.08, 0.05]} /></group><pointLight ref={beacon} position={[0, 0.3, 0]} color="#2f6bff" distance={3} decay={1.4} /></group>}
      {p.shield && <group ref={stand} position={[0.42, TABLE_Y, 0.62]}><mesh position={[0, 0.2, 0]} castShadow><planeGeometry args={[0.2, 0.4]} /><meshBasicMaterial map={cardboardTex()} alphaTest={0.4} side={THREE.DoubleSide} /></mesh></group>}
    </group>
  );
}

/** Projette à l'écran la position des étiquettes HTML (voir ui/Tags.tsx). */
const tagPos = new THREE.Vector3();
function TagProjector() {
  useFrame(({ camera, size }) => {
    for (const [id, el] of tagEls) {
      const seat = seats.current.get(id);
      if (!seat) { el.style.visibility = 'hidden'; continue; }
      tagPos.set(seat.pos.x * 0.98, 2.05, seat.pos.z * 0.98).project(camera);
      el.style.visibility = tagPos.z < 1 ? 'visible' : 'hidden';
      el.style.transform = `translate(${((tagPos.x + 1) / 2) * size.width}px, ${((1 - tagPos.y) / 2) * size.height}px) translate(-50%, -50%)`;
    }
  });
  return null;
}
function SeatView({ seat }: { seat: Seat }) {
  const dead = useStore((s) => s.game?.players.find((x) => x.id === seat.id)?.alive === false);
  const firstPerson = seat.isMe && !dead;
  return (
    <>
      <group position={seat.pos} rotation={[0, seat.rotY, 0]}
        onClick={(e) => { e.stopPropagation(); pickTarget(seat.id); }}
        onPointerOver={(e) => { e.stopPropagation(); const s = get(), p = s.game?.players.find((x) => x.id === seat.id); if (p && targetable(s, p) === 'ok') { set({ hover: seat.id }); document.body.style.cursor = 'crosshair'; } }}
        onPointerOut={() => { set({ hover: null }); document.body.style.cursor = ''; }}>
        {/* Les effigies se remontent quand on passe de la vue subjective à celle de spectateur. */}
        <Character key={firstPerson ? 'me' : 'full'} id={seat.character} playerId={seat.id} me={firstPerson} />
        {seat.character === 'maitrechien' && !firstPerson && <SleepingDog position={[0.62, 0, 0.05]} rotation={[0, -0.5, 0]} />}
      </group>
      <Belongings seat={seat} />
    </>
  );
}

// ───────────── Caméra ─────────────
const look = new THREE.Vector3(0, 1.1, -0.3), wantLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), hv = new THREE.Vector3();
function CameraRig() {
  const { camera, size, pointer } = useThree();
  const drag = useRef({ x: 0, y: 0 });
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement.parentElement!; let on = false;
    const down = (e: PointerEvent) => { on = e.button === 0 || e.button === 2; };
    const move = (e: PointerEvent) => { if (on) { drag.current.x = THREE.MathUtils.clamp(drag.current.x + e.movementX * 0.0025, -0.9, 0.9); drag.current.y = THREE.MathUtils.clamp(drag.current.y + e.movementY * 0.002, -0.4, 0.35); } };
    const up = () => { on = false; };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [gl]);
  useFrame((_, dt) => {
    const s = get(), t = now() / 1000, cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    // Champ horizontal garanti : les voisins restent visibles même sur un écran étroit.
    const inGame = !!s.game, hfov = inGame ? 94 : s.lobby ? 88 : 70;
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov / 2)) / aspect)), 46, 88);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const me = s.game?.players.find((p) => p.id === s.you), shot = activeShot(), out = activeOf('out');
    let rate = 3, roll = 0, shake = 0;
    if (!inGame) {
      const a = Math.sin(t * 0.07) * 0.35;
      if (s.lobby) { wantPos.set(Math.sin(a) * 1.2, 2.05, 2.75); wantLook.set(-0.75, 0.72, -0.5); } else { wantPos.set(Math.sin(a) * 3.2 + 0.1, 2.15, Math.cos(a) * 3.25); wantLook.set(-0.85, 1.05, -0.4); }
    } else if (me && me.alive || (out?.e.playerId === s.you && out!.t < 900)) {
      wantPos.set(pointer.x * 0.05, 1.7 + Math.sin(t * 1.4) * 0.006, 2.28);
      wantLook.set(pointer.x * 0.3, 1.1 + pointer.y * 0.14, -0.2);
      let focus: string | null = null;
      if (shot) focus = shot.t > FIRE_AT - 500 ? shot.e.hitId : shot.t > 900 ? shot.e.aimedId : shot.e.shooterId;
      else focus = s.current?.event.type === 'item' ? s.current.event.playerId : s.aim ?? s.game!.turn?.playerId ?? null;
      const seat = focus && focus !== s.you ? seats.current.get(focus) : null;
      if (seat) wantLook.lerp(headOf(seat, hv), shot ? 0.3 : 0.12);
      if (shot && shot.e.hitId === s.you && shot.e.live && shot.t > FIRE_AT) { const k = shot.t - FIRE_AT; wantPos.z += Math.exp(-k / 500) * 0.35; wantPos.y += Math.exp(-k / 500) * 0.12; roll = Math.sin(k / 120) * 0.12 * Math.exp(-k / 600); rate = 12; }
      if (out?.e.playerId === s.you) { const k = ramp(out.t, 100, 620); wantPos.lerp(hv.set(0.25, TABLE_Y + 0.16, 1.25), k); roll = k * 1.2; rate = 14; }
    } else { const a = Math.sin(t * 0.1) * 0.3; wantPos.set(Math.sin(a) * 3, 2.5, Math.cos(a) * 3.3); wantLook.set(0, 1, -0.1); rate = 1.6; }
    if (shot && shot.e.live && shot.t > FIRE_AT) shake = Math.exp(-(shot.t - FIRE_AT) / 170) * 0.05;
    const k = 1 - Math.exp(-THREE.MathUtils.clamp(dt, 0, 0.1) * rate);
    cam.position.lerp(wantPos, k); look.lerp(wantLook, k);
    cam.lookAt(look); cam.rotateZ(roll);
    cam.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, drag.current.x); cam.rotateX(drag.current.y);
    cam.position.x += Math.sin(t * 91) * shake; cam.position.y += Math.cos(t * 77) * shake;
  });
  return null;
}

function World() {
  const game = useStore((s) => s.game), lobby = useStore((s) => s.lobby), you = useStore((s) => s.you);
  const list = game?.players ?? lobby?.players ?? [];
  const key = `${!!game}|${you}|${list.map((p) => p.id + p.character + p.name).join()}`;
  const seated = useMemo(() => {
    const l = layout(list, game ? you : '');
    seats.current = new Map(l.map((s) => [s.id, s]));
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const chairs = seated.length ? seated.filter((s) => !s.isMe).map((s) => s.angle) : [0.9, 1.9, 2.75, 3.6, 4.5, 5.4];
  return <><Scenery chairs={chairs} />{seated.map((s) => <SeatView key={`${s.id}${!!game}`} seat={s} />)}<Gun /><FlyingItem /></>;
}

export function Scene() {
  const quality = useStore((s) => s.settings.quality), high = quality === 'haute';
  const acting = useStore(canAct);
  const [sharp, setSharp] = useState(1);
  const still = import.meta.env.DEV && new URLSearchParams(location.search).has('still');
  return (
    <Canvas key={quality} className={acting ? 'acting' : ''} shadows={high ? 'percentage' : false} dpr={high ? Math.min(window.devicePixelRatio, 1.75) * sharp : 1} frameloop={still ? 'never' : 'always'}
      camera={{ fov: 50, near: 0.05, far: 20, position: [0.1, 2.15, 3.25] }} gl={{ antialias: high, powerPreference: 'high-performance' }}
      onCreated={(st) => { st.gl.toneMapping = THREE.ACESFilmicToneMapping; st.gl.toneMappingExposure = 1.15; if (import.meta.env.DEV) Object.assign(window, { __r3f: st }); }}>
      <color attach="background" args={['#0b0f1a']} />
      <Detail.Provider value={{ outlines: high, shadows: high }}><World /></Detail.Provider>
      <CameraRig /><TagProjector />
      {/* Machine qui peine : on baisse la résolution avant de perdre en fluidité. */}
      {!still && <PerformanceMonitor flipflops={3} onDecline={() => setSharp((v) => Math.max(0.55, v - 0.15))} onIncline={() => setSharp((v) => Math.min(1, v + 0.15))} />}
    </Canvas>
  );
}
