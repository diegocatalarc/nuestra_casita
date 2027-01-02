// Piezas sueltas que comparten los dos tramos de la Sierra (Sierra.jsx y SierraLake.jsx).
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame } from '../store/gameStore';
import { me } from '../game/runtime';
import { place } from './placeGeo';
import { riverMat } from './Valley';

export const none = () => null;
const can = () => useGame.getState().tool === 'interact';
export const hand = (f) => ({
  onClick: (e) => { if (!can()) return; e.stopPropagation(); f(); },
  onPointerOver: (e) => { if (can()) { e.stopPropagation(); document.body.style.cursor = 'pointer'; } },
  onPointerOut: () => { document.body.style.cursor = ''; },
});
export const M = ({ k, mat = riverMat, cast = true, file = 'sierra', ...rest }) => { const g = place(k, file); return g && <mesh name={k} geometry={g} material={mat} castShadow={cast} receiveShadow raycast={none} {...rest} />; };
/** Zona invisible que se puede tocar. */
export const Touch = ({ p, s, f }) => <mesh position={p} {...hand(f)}><boxGeometry args={s} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>;
/** Cartel que solo se ve de cerca. */
export function Tag({ p, near = 7, children }) {
  const el = useRef();
  useFrame(() => { if (!el.current) return; const on = Math.hypot(me.x - p[0], me.z - p[2]) < near ? '' : 'none'; if (el.current.style.display !== on) el.current.style.display = on; });
  return <Html position={p} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div ref={el} className="boat-tag" style={{ display: 'none', whiteSpace: 'nowrap' }}>{children}</div></Html>;
}
