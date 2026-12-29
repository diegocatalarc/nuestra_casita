import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { groundY } from '../game/sierra';
import { useGame } from '../store/gameStore';
import { me, others } from '../game/runtime';
import { MOUNTS } from '../game/constants';
import { boardMount, useWaystone } from '../game/actions';
import { waystonesFor } from '../game/travel';
import { cheer, isNight, restClip } from '../game/beasts';
import { serverNow } from '../game/time';
import { L } from '../game/lighting';
import { P, geo } from './toon';
import { useParked } from './Boat';
import Beast from './Beast';
import ContactShadow from './shadow';

const SIZE = { donkey: 1.02, horse: 1.2 };
/** Altura del asiento (sobre el suelo) donde se coloca el avatar al montar. */
export const SEAT_Y = { donkey: 0.53, horse: 0.64 };

/** Montura apuntando a +Z. getRun() → true si trota. `parked`: suelta en el campo, pasta, dormita y se mordisquea. */
export function MountBody({ kind, getRun, parked }) {
  const st = useRef({ clip: 'idle', speed: 1 }).current;
  const get = () => {
    st.clip = getRun?.() ? 'walk' : parked ? (cheer[kind] > performance.now() ? 'happy' : restClip(kind, kind, Math.floor(serverNow() / 14000), isNight(L.hour))) : 'idle';
    return st;
  };
  return <group scale={SIZE[kind] || 1.2}><Beast kind={kind} getState={get} seed={kind.length} /></group>;
}

/** Monturas paradas donde las dejasteis (se ocultan mientras alguien las lleva). */
export function ParkedMounts() {
  const mounts = useGame((s) => s.couple?.mounts);
  if (!mounts) return null;
  return Object.entries(mounts).filter(([k, m]) => m && MOUNTS[k]).map(([k, m]) => <Parked key={k} kind={k} m={m} />);
}

function Parked({ kind, m: saved }) {
  const m = useParked(saved);
  const g = useRef(), tag = useRef();
  useFrame(() => {
    if (!g.current) return;
    const used = (me.mount === kind && !me.mountPassenger) || Object.values(others).some((o) => o.online && o.mount === kind && o.mountRole === 1);
    g.current.visible = !used;
    if (tag.current) tag.current.style.display = used ? 'none' : '';
  });
  const can = () => useGame.getState().tool === 'interact';
  return (
    <group
      ref={g} position={[m.x, groundY(m.x, m.z), m.z]} rotation={[0, m.rot || 0, 0]}
      onClick={(e) => { if (!can()) return; e.stopPropagation(); boardMount(kind); }}
      onPointerOver={() => { if (can()) document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <ContactShadow w={0.7} d={1.3} />
      <MountBody kind={kind} parked />
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Html position={[0, 1.8, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag" ref={tag}>{MOUNTS[kind].emoji}</div></Html>
    </group>
  );
}

/** Postes de viaje rápido: piedra con señal; brillan cuando están activos. */
export function Waystones() {
  const world = useGame((s) => s.world);
  const couple = useGame((s) => s.couple);
  if (!world || !couple) return null;
  const can = () => useGame.getState().tool === 'interact';
  return waystonesFor(world, couple).map((w) => (
    <group
      key={w.id} position={[w.x, 0, w.z]}
      onClick={(e) => { if (!can()) return; e.stopPropagation(); useWaystone(w.id); }}
      onPointerOver={() => { if (can()) document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <P g={geo('Cylinder', 0.32, 0.4, 0.16, 8)} color="#9d958c" p={[0, 0.08, 0]} />
      <P g={geo('Box', 0.12, 1.3, 0.12)} color="#8a5e3c" p={[0, 0.8, 0]} />
      <P g={geo('Box', 0.62, 0.24, 0.06)} color="#c99a62" p={[0.18, 1.24, 0]} r={[0, 0, 0.06]} />
      <P g={geo('Box', 0.5, 0.2, 0.06)} color="#b98a54" p={[-0.12, 0.96, 0.02]} r={[0, 0, -0.08]} />
      <P g={geo('Octahedron', 0.13, 0)} color={w.active ? '#8fd3ff' : '#6d6a70'} p={[0, 1.6, 0]} out={0.04} />
      <Html position={[0, 2.05, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag">{w.active ? '🪧' : '🔒'}</div></Html>
    </group>
  ));
}
