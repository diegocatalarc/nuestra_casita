import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame } from '../store/gameStore';
import { me, others } from '../game/runtime';
import { MOUNTS } from '../game/constants';
import { boardMount, useWaystone } from '../game/actions';
import { waystonesFor } from '../game/travel';
import { P, geo } from './toon';

// Aspecto de cada montura (el burro, más pequeño, gris y orejudo)
const LOOK = {
  donkey: { s: 1.02, body: '#9c938c', belly: '#d8d0c6', mane: '#4a403b', ear: 0.26, muzzle: '#e6ddd2', saddle: '#c9573f' },
  horse: { s: 1.2, body: '#8a5a3a', belly: '#9c6a48', mane: '#3a2418', ear: 0.13, muzzle: '#6e4630', saddle: '#4f7fbf' },
};
/** Altura del asiento (sobre el suelo) donde se coloca el avatar al montar. */
export const SEAT_Y = { donkey: 0.53, horse: 0.64 };

/** Montura apuntando a +Z, con el lomo en y≈0.8·s. getRun() → true si trota. */
export function MountBody({ kind, getRun }) {
  const L = LOOK[kind] || LOOK.horse;
  const g = useRef(), legs = [useRef(), useRef(), useRef(), useRef()], head = useRef(), tail = useRef(), ph = useRef(Math.random() * 6);
  useFrame((st) => {
    const t = st.clock.elapsedTime + ph.current;
    const run = getRun ? getRun() : false;
    const w = run ? Math.sin(t * 12) : 0;
    legs.forEach((r, i) => { if (r.current) r.current.rotation.x = (i === 0 || i === 3 ? w : -w) * 0.6; });
    if (g.current) g.current.position.y = run ? Math.abs(Math.cos(t * 12)) * 0.05 : Math.sin(t * 1.2) * 0.006;
    if (head.current) head.current.rotation.x = run ? Math.sin(t * 12) * 0.08 : Math.sin(t * 0.7) * 0.05 + 0.05;
    if (tail.current) tail.current.rotation.z = Math.sin(t * (run ? 9 : 2)) * 0.25;
  });
  const leg = (i, x, z) => (
    <group key={i} ref={legs[i]} position={[x, 0.46, z]}>
      <P g={geo('Cylinder', 0.055, 0.045, 0.44, 7)} color={L.body} p={[0, -0.22, 0]} />
      <P g={geo('Cylinder', 0.06, 0.06, 0.06, 7)} color={L.mane} p={[0, -0.43, 0]} out={0} />
    </group>
  );
  return (
    <group scale={L.s}>
      <group ref={g}>
        {leg(0, -0.13, 0.34)}{leg(1, 0.13, 0.34)}{leg(2, -0.13, -0.34)}{leg(3, 0.13, -0.34)}
        <P g={geo('Sphere', 1, 14, 10)} color={L.body} p={[0, 0.66, 0]} s={[0.24, 0.23, 0.52]} />
        <P g={geo('Sphere', 1, 12, 8)} color={L.belly} p={[0, 0.58, 0]} s={[0.2, 0.14, 0.4]} out={0} />
        {/* silla */}
        <P g={geo('Box', 0.34, 0.06, 0.34)} color={L.saddle} p={[0, 0.89, -0.02]} />
        <P g={geo('Box', 0.36, 0.2, 0.05)} color={L.saddle} p={[0, 0.78, -0.02]} r={[0, Math.PI / 2, 0]} out={0} />
        {/* cuello y cabeza */}
        <group ref={head} position={[0, 0.78, 0.4]}>
          <P g={geo('Cylinder', 0.09, 0.13, 0.42, 8)} color={L.body} p={[0, 0.14, 0.1]} r={[0.7, 0, 0]} />
          <P g={geo('Box', 0.06, 0.08, 0.36)} color={L.mane} p={[0, 0.26, 0.0]} r={[0.7, 0, 0]} out={0} />
          <group position={[0, 0.36, 0.26]} rotation={[0.55, 0, 0]}>
            <P g={geo('Box', 0.17, 0.17, 0.34)} color={L.body} p={[0, 0, 0.08]} />
            <P g={geo('Box', 0.15, 0.12, 0.12)} color={L.muzzle} p={[0, -0.03, 0.26]} out={0} />
            {[-1, 1].map((sd) => <P key={sd} g={geo('Sphere', 0.022, 6, 5)} color="#1e1714" p={[sd * 0.088, 0.03, 0.12]} out={0} />)}
            {[-1, 1].map((sd) => <P key={'e' + sd} g={geo('Cone', 0.04, L.ear, 5)} color={L.body} p={[sd * 0.06, 0.1 + L.ear / 2, -0.04]} r={[-0.2, 0, -sd * 0.25]} />)}
          </group>
        </group>
        <group ref={tail} position={[0, 0.72, -0.5]}>
          <P g={geo('Cone', 0.06, 0.38, 6)} color={L.mane} p={[0, -0.17, -0.06]} r={[2.7, 0, 0]} />
        </group>
      </group>
    </group>
  );
}

/** Monturas paradas donde las dejasteis (se ocultan mientras alguien las lleva). */
export function ParkedMounts() {
  const mounts = useGame((s) => s.couple?.mounts);
  if (!mounts) return null;
  return Object.entries(mounts).filter(([k, m]) => m && MOUNTS[k]).map(([k, m]) => <Parked key={k} kind={k} m={m} />);
}

function Parked({ kind, m }) {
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
      ref={g} position={[m.x, 0, m.z]} rotation={[0, m.rot || 0, 0]}
      onClick={(e) => { if (!can()) return; e.stopPropagation(); boardMount(kind); }}
      onPointerOver={() => { if (can()) document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <MountBody kind={kind} />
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
