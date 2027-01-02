import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { L } from '../game/lighting';
import { rbGeo } from './rb';
import { useGame } from '../store/gameStore';
import ContactShadow from './shadow';
import { PartsList } from './Decor';
import { shape } from './shapes';
import { applySnow } from './snow';

const N = '#ffffff'; // las formas modeladas (shapes.js) conservan sus colores
/** Todo lo que no se mueve ni se toca, en una lista: se hornea y se dibuja de una vez. */
const STATIC = [
  ['m', [10.8, 0, 22.2], ['barrel', 0.25, 0.64], N], ['m', [11.5, 0, 22.9], ['barrel', 0.22, 0.54, 1], N, { r: [0, 0.5, 0] }],
  ['m', [10.7, 0, 23.7], ['crate', 0.44], N, { r: [0, 0.3, 0] }], ['m', [10.75, 0.47, 23.7], ['fruitbox', 'apple', 0.42, 0.2, 0.36, 2], N, { r: [0, 0.6, 0] }], ['m', [11.35, 0, 23.75], ['fruitbox', 'carrot', 0.4, 0.2, 0.34, 4], N, { r: [0, -0.3, 0] }],
  ['m', [23.0, 0, 31.2], ['hay', 0.3, 0.62], N, { r: [0, 0.4, 0] }], ['m', [23.7, 0, 31.9], ['hay', 0.27, 0.56], N, { r: [0, -0.3, 0] }],
  ['m', [12.6, 0, 21.3], ['bench', 1.3], N], ['b', [12.9, 0.49, 21.35], [0.3, 0.1, 0.28], '#f4a6c0', { r: [0, 0.2, 0] }],
  ['m', [15.3, 0, 21.5], ['planter', 0.74, 0.26, 1], N], ['m', [18.7, 0, 21.5], ['planter', 0.74, 0.26, 2], N],
];
const SIGN = [
  ['b', [0, 0.65, 0], [0.11, 1.3, 0.11], '#8a5e3c'], ['m', [0.16, 1.05, 0.05], ['plank', 0.66, 0.24, 0.05, '#d9b384', 1], N, { r: [0, 0, 0.05] }], ['m', [-0.18, 0.77, 0.05], ['plank', 0.56, 0.22, 0.05, '#e8c987', 1], N, { r: [0, Math.PI, 0.04] }],
  ['m', [0.02, 1.38, 0], ['shrub', 0.08, 2, '#f48aa8'], N], ['m', [0.1, 0, 0.08], ['shrub', 0.16, 3, '#ffe27a'], N], ['m', [-0.16, 0, 0.02], ['shrub', 0.12, 5, '#ffffff'], N],
];
const BOARD = [
  ['b', [-0.6, 0.8, 0], [0.11, 1.6, 0.11], '#8a5e3c'], ['b', [0.6, 0.8, 0], [0.11, 1.6, 0.11], '#8a5e3c'], ['m', [0, 1.2, 0], ['plank', 1.16, 0.8, 0.06], N], ['b', [0, 0.78, 0.02], [1.24, 0.07, 0.1], '#8a5e3c'],
  ['m', [0, 1.62, 0], ['gableRoof', 0.78, 0.17, 0.14, 'x'], '#b5654a'], ['m', [-0.6, 0, 0.06], ['shrub', 0.17, 2, '#ffffff'], N], ['m', [0.62, 0, 0.05], ['shrub', 0.14, 4, '#f48aa8'], N],
];
const DETAIL = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true }), { lo: 0.6, hi: 0.85 });
const Shape = ({ s, ...p }) => <mesh geometry={shape(s)} material={DETAIL} castShadow receiveShadow {...p} />;
const Bx = ({ p, s, c, r }) => <mesh position={p} rotation={r} geometry={rbGeo(s[0], s[1], s[2])} castShadow receiveShadow><meshStandardMaterial vertexColors color={c} roughness={0.95} /></mesh>;

export const LANTERNS = [[14.2, 22.35], [20.2, 22.35], [26.2, 22.35]];
/** Luces de las farolas (las toma el LightPool). */
export const PROP_LIGHTS = LANTERNS.map(([x, z]) => ({ x, y: 1.45, z, c: '#ffcf8a', base: 0.8, dayMul: 0 }));

function LanternPost({ x, z }) {
  const m = useRef();
  useFrame(() => {
    const n = L.night * 1.3 + (L.weather === 'rain' || L.weather === 'storm' ? 0.4 : 0);
    if (m.current) m.current.emissiveIntensity = 0.25 + Math.min(1, n) * 1.6;
  });
  return (
    <group position={[x, 0, z]}>
      <Shape s={['lamppost', 1.5]} />
      <mesh position={[0, 1.5, 0]}><boxGeometry args={[0.22, 0.25, 0.22]} /><meshStandardMaterial ref={m} color="#fff1c8" emissive="#ffb84a" emissiveIntensity={0.3} /></mesh>
    </group>
  );
}

function Mailbox({ x, z }) {
  const unread = useGame((s) => Object.values(s.mailbox).filter((m) => m.to === s.user?.uid && !m.readAt).length);
  const flag = useRef();
  useFrame((st) => { if (flag.current) { flag.current.rotation.z += ((unread ? 0 : -1.4) - flag.current.rotation.z) * 0.15; flag.current.position.y = 1.08 + (unread ? Math.sin(st.clock.elapsedTime * 4) * 0.01 : 0); } });
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); useGame.getState().set({ panel: 'mailbox' }); }}
      onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <Shape s={['mailbox']} rotation={[0, 0.35, 0]} />
      <group ref={flag} position={[0.17, 1.08, 0]}><Bx p={[0, 0.1, 0]} s={[0.02, 0.22, 0.06]} c="#f2d04a" /></group>
      {unread > 0 && <mesh position={[0, 1.3, 0]}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color="#ff5a6a" toneMapped={false} /></mesh>}
    </group>
  );
}

/** Tablón de pedidos: toca para abrirlo. */
function NoticeBoard({ x, z }) {
  const done = useGame((s) => Object.keys(s.couple?.orders?.[new Date(s.now).toISOString().slice(0, 10)] || {}).length);
  return (
    <group position={[x, 0, z]} rotation={[0, -0.5, 0]}
      onClick={(e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); useGame.getState().set({ panel: 'orders' }); }}
      onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}>
      <PartsList parts={BOARD} />
      {[[-0.4, 1.35, '#fff6d8'], [0.05, 1.28, '#ffd9e0'], [0.42, 1.38, '#d8ecff'], [-0.2, 1.02, '#e7f6d4'], [0.3, 1.0, '#fff6d8']].map(([px, py, c], i) => (
        <mesh key={i} position={[px, py, 0.06]} rotation={[0, 0, (i - 2) * 0.08]}><boxGeometry args={[0.28, 0.3, 0.01]} /><meshStandardMaterial color={c} /></mesh>
      ))}
      <mesh position={[0, 1.95, 0]}><sphereGeometry args={[0.09, 8, 6]} /><meshBasicMaterial color={done >= 4 ? '#7fd18a' : '#ffb84a'} toneMapped={false} /></mesh>
    </group>
  );
}

function Signpost({ x, z }) {
  return (
    <group position={[x, 0, z]} rotation={[0, 0.5, 0]}>
      <PartsList parts={SIGN} />
    </group>
  );
}

function Scarecrow({ x, z }) {
  const arms = useRef();
  useFrame((s) => { if (arms.current) arms.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.2) * 0.04; });
  return (
    <group position={[x, 0, z]} rotation={[0, -0.6, 0]}>
      <Bx p={[0, 0.7, 0]} s={[0.07, 1.4, 0.07]} c="#8a5e3c" />
      <group ref={arms} position={[0, 1.05, 0]}><Shape s={['scarecrow']} /></group>
    </group>
  );
}

/** Objetos de ambientación del terreno inicial (no bloquean el paso). */
export default function Props() {
  return (
    <group>
      {LANTERNS.map(([x, z]) => <LanternPost key={x} x={x} z={z} />)}
      <Mailbox x={19.9} z={21.4} />
      <Signpost x={22.3} z={22.3} />
      <NoticeBoard x={24.4} z={21.0} />
      <PartsList parts={STATIC} />
      <Scarecrow x={22.9} z={25.1} />
      {[...LANTERNS.map(([x, z]) => [x, z, 0.55, 0.55]), [19.9, 21.4, 0.6, 0.5], [22.3, 22.3, 0.9, 0.5], [10.8, 22.2, 0.9, 0.9], [11.5, 22.9, 0.75, 0.75], [10.7, 23.7, 0.8, 0.8], [10.9, 23.7, 0.8, 0.8], [23.0, 31.2, 1.5, 1.1], [23.7, 31.9, 1.3, 1.0], [22.9, 25.1, 0.7, 0.7], [12.6, 21.3, 1.5, 0.7], [15.3, 21.5, 1.1, 0.7], [18.7, 21.5, 1.1, 0.7], [24.4, 21.0, 1.5, 0.5]].map(([x, z, w, d], i) => <group key={i} position={[x, 0, z]}><ContactShadow w={w} d={d} k={1.5} /></group>)}
    </group>
  );
}
