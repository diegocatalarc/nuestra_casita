import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { NEIGHBORS } from '../game/constants';
import { L } from '../game/lighting';
import { goAndDo } from '../game/actions';
import { rbGeo } from './rb';
import Npcs from './Npcs';
import { t } from '../i18n';
import ContactShadow from './shadow';
import { PLAZA_TILES } from './paving';
import { PartsList } from './Decor';
import { house, tree, LAMPPOST, HOUSE_STYLE } from '../game/worldParts';
import { propFree } from '../game/villageProps';

const PLAZA = { x: 43.5, z: 19.0 };
/** Farolas del pueblo (las toma el LightPool) */
export const VILLAGE_LIGHTS = [[41.4, 17.8], [45.6, 17.8], [43.5, 22.4], [39.6, 21.6]].map(([x, z]) => ({ x, y: 1.5, z, c: '#ffcf8a', base: 0.8, dayMul: 0 }));

const Bx = ({ p, s, c, r, e }) => <mesh position={p} rotation={r} geometry={rbGeo(s[0], s[1], s[2])} castShadow receiveShadow><meshStandardMaterial vertexColors color={c} roughness={0.9} {...(e || {})} /></mesh>;
const Cyl = ({ p, a, h, c, seg = 10 }) => <mesh position={p} castShadow receiveShadow><cylinderGeometry args={[a[0], a[1] ?? a[0], h, seg]} /><meshStandardMaterial color={c} roughness={0.9} /></mesh>;
const Ball = ({ p, r, c, s = [1, 1, 1] }) => <mesh position={p} scale={s} castShadow><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color={c} roughness={1} flatShading /></mesh>;
const can = () => useGame.getState().tool === 'interact';
const ptr = (on) => () => { if (can()) document.body.style.cursor = on ? 'pointer' : ''; };

function Cobbles() {
  return <group>{PLAZA_TILES.map(([x, z], i) => <Bx key={i} p={[x + 0.5, 0.03, z + 0.5]} s={[0.96, 0.06, 0.96]} c={['#d6cdbb', '#cfc5b0', '#dcd3c2'][(x * 3 + z) % 3]} />)}</group>;
}

function Fountain() {
  const drops = useRef([]);
  useFrame((s) => { const t = s.clock.elapsedTime; drops.current.forEach((d, i) => { if (!d) return; const k = ((t * 0.9 + i / 6) % 1); d.position.set(Math.cos(i * 1.05) * 0.5 * k, 1.15 + Math.sin(k * Math.PI) * 0.4 - k * 0.7, Math.sin(i * 1.05) * 0.5 * k); d.visible = true; }); });
  return (
    <group position={[PLAZA.x, 0, PLAZA.z]}>
      <PartsList parts={FOUNTAIN} />
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.93, 0.93, 0.04, 24]} /><meshStandardMaterial color="#6cc3d8" roughness={0.2} /></mesh>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} ref={(r) => (drops.current[i] = r)}><sphereGeometry args={[0.045, 6, 5]} /><meshBasicMaterial color="#bfeaf6" /></mesh>)}
    </group>
  );
}

const N = '#ffffff';
const FOUNTAIN = [['m', [0, 0, 0], ['fountain', 1.08, 0.44], N]], BENCH = [['m', [0, 0, 0], ['bench', 1.25], N]], STALL = [['m', [0, 0, 0], ['stall'], N]];
const Bench = ({ x, z, r = 0 }) => <group position={[x, 0, z]} rotation={[0, r, 0]}><PartsList parts={BENCH} /></group>;
const Stall = ({ x, z, r }) => <group position={[x, 0, z]} rotation={[0, r, 0]}><PartsList parts={STALL} /></group>;
/** Lo quieto del pueblo de los vecinos (farolas, huerto de Marta, tendal, muelle, secadero, árboles), en una sola lista. */
const STATIC = [
  ...VILLAGE_LIGHTS.flatMap(({ x, z }) => LAMPPOST.map(([k, p, ...o]) => [k, [x + p[0], p[1], z + p[2]], ...o])),
  ...[-1.9, 1.9].map((x) => ['b', [42.2 + x, 0.3, 11.4], [0.08, 0.6, 2.4], '#8a5e3c']), ['b', [42.2, 0.3, 12.6], [3.9, 0.08, 0.08], '#8a5e3c'], ['b', [42.2, 0.5, 12.6], [3.9, 0.08, 0.08], '#8a5e3c'],
  ...[-1.2, 0, 1.2].flatMap((x, i) => [['b', [42.2 + x, 0.07, 11.4], [0.9, 0.14, 2.0], '#6a4630'], ...[-0.7, -0.25, 0.2, 0.65].map((z, k) => ['m', [42.2 + x + (k % 2 ? 0.14 : -0.12), 0.13, 11.4 + z], ['veg', ['cabbage', 'pumpkin', 'cabbage'][(i + (k > 1 ? 1 : 0)) % 3], 0.17 + (k % 2) * 0.03], N])]),
  ['m', [44.65, 0, 12.2], ['barrel', 0.22, 0.5, 1], N], ['m', [40.0, 0, 17.95], ['fruitbox', 'no', 0.42, 0.26, 0.4], N], ['c', [39.9, 0.25, 17.2], [0.14, 0.3, 0.11], '#8fb8de'],
  ...tree(49.2, 10.5, 1.2), ...tree(39.8, 10.2, 1, '#7ab865'), ...tree(48.8, 17.6, 0.9, '#f4a6c0'),
];
function Laundry() {
  const cloths = useRef([]);
  useFrame((s) => { const t = s.clock.elapsedTime; cloths.current.forEach((c, i) => { if (c) c.rotation.x = Math.sin(t * 1.6 + i) * 0.2; }); });
  return (
    <group position={[39.2, 0, 13.4]}>
      {[0, 2.6].map((z) => <Bx key={z} p={[0, 0.9, z]} s={[0.08, 1.8, 0.08]} c="#8a5e3c" />)}
      <Bx p={[0, 1.7, 1.3]} s={[0.03, 0.03, 2.6]} c="#f6efe6" />
      {[['#f4a6c0', 0.5], ['#8fb8de', 1.0], ['#f6efe6', 1.5], ['#ffd98a', 2.0]].map(([c, z], i) => <mesh key={i} ref={(r) => (cloths.current[i] = r)} position={[0, 1.45, z]}><boxGeometry args={[0.04, 0.4, 0.3]} /><meshStandardMaterial color={c} /></mesh>)}
    </group>
  );
}

function Pier() {
  return (
    <group position={[39.0, 0, 17.0]}>
      {[0, 1, 2, 3, 4].map((i) => <Bx key={i} p={[-1.4 + i * 0.45, 0.14, 0.5]} s={[0.4, 0.06, 1.1]} c="#b98254" />)}
      {[[-1.5, 0], [-1.5, 1], [0.3, 0], [0.3, 1]].map(([a, b], i) => <Bx key={i} p={[a, -0.1, b]} s={[0.1, 0.5, 0.1]} c="#6b4630" />)}
    </group>
  );
}
function PabloLine() {
  const geo = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(37.1, 1.35, 17.75), new THREE.Vector3(36.7, -0.1, 17.95)]), []);
  return (
    <group>
      <primitive object={new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#f6efe6' }))} />
      <mesh position={[36.7, -0.2, 17.95]}><sphereGeometry args={[0.07, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#e0524a" toneMapped={false} /></mesh>
    </group>
  );
}
function DryRack() {
  return (
    <group position={[44.6, 0, 11.6]}>
      {[-0.9, 0.9].map((x) => <Bx key={x} p={[x, 0.65, 0]} s={[0.08, 1.3, 0.08]} c="#8a5e3c" />)}
      <Bx p={[0, 1.25, 0]} s={[1.9, 0.06, 0.06]} c="#8a5e3c" />
      {[-0.6, -0.2, 0.2, 0.6].map((x, i) => <Ball key={i} p={[x, 0.95, 0]} r={0.14} c={['#8fb8de', '#c9d8e8', '#8fb8de', '#f2c27a'][i]} s={[0.5, 1.5, 0.35]} />)}
    </group>
  );
}

function Easel() {
  return (
    <group position={[44.9, 0, 20.2]} rotation={[0, -0.9, 0]}>
      {[[-0.3, 0.1], [0.3, 0.1], [0, -0.3]].map(([a, b], i) => <Bx key={i} p={[a, 0.7, b]} s={[0.06, 1.4, 0.06]} c="#8a5e3c" r={[b < 0 ? -0.25 : 0.12, 0, a * 0.4]} />)}
      <Bx p={[0, 1.05, 0.14]} s={[0.85, 0.65, 0.04]} c="#fff7e6" />
      {[[-0.2, 1.15, '#e86a8a'], [0.1, 1.0, '#6a9bd9'], [0.25, 1.2, '#f2c94c'], [-0.1, 0.95, '#7fc45a']].map(([a, b, c], i) => <mesh key={i} position={[a, b, 0.17]}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color={c} /></mesh>)}
    </group>
  );
}

function Arch() {
  return (
    <group position={[39.6, 0, 23.8]}>
      {[-1.7, 1.7].map((z) => <Bx key={z} p={[0, 1.4, z]} s={[0.22, 2.8, 0.22]} c="#8a5e3c" />)}
      <Bx p={[0, 2.85, 0]} s={[0.3, 0.2, 4.0]} c="#a8764c" />
      {[-1.2, -0.6, 0, 0.6, 1.2].map((z, i) => <mesh key={i} position={[0.05, 2.62, z]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.14, 0.26, 3]} /><meshBasicMaterial color={['#f7a8c4', '#ffd98a', '#8fd0f0', '#b8e0a0'][i % 4]} toneMapped={false} /></mesh>)}
      <Html position={[0, 3.45, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[2, 0]}><div className="zone-tag small" style={{ pointerEvents: 'none' }}>🏘️ {t("Pueblo")}</div></Html>
    </group>
  );
}

function Cat() {
  const tail = useRef();
  useFrame((s) => { if (tail.current) tail.current.rotation.z = Math.sin(s.clock.elapsedTime * 2) * 0.4; });
  return (
    <group position={[46.5, 0.15, 22.55]} rotation={[0, 0.6, 0]}>
      <Ball p={[0, 0.15, 0]} r={0.16} c="#f2a65a" s={[1.2, 0.9, 1]} /><Ball p={[0.16, 0.3, 0]} r={0.1} c="#f2a65a" />
      <mesh position={[0.17, 0.4, 0.05]}><coneGeometry args={[0.03, 0.06, 4]} /><meshStandardMaterial color="#f2a65a" /></mesh><mesh position={[0.17, 0.4, -0.05]}><coneGeometry args={[0.03, 0.06, 4]} /><meshStandardMaterial color="#f2a65a" /></mesh>
      <group ref={tail} position={[-0.18, 0.12, 0]}><Bx p={[-0.1, 0.02, 0]} s={[0.22, 0.05, 0.05]} c="#e88f3c" /></group>
    </group>
  );
}

function House({ n, visit }) {
  const { x, z, wall, roof } = n.house;
  const parts = useMemo(() => house({ w: 3, d: 3, h: 1.95, wall, roof, winX: [-1.02, 1.02], doorX: 0, ...HOUSE_STYLE[n.id] }), [wall, roof, n.id]);
  return (
    <group position={[x + 1.5, 0, z + 1.5]} onClick={visit} onPointerOver={ptr(true)} onPointerOut={ptr(false)}>
      <PartsList parts={parts} />
      <Html position={[0, 4.4, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div className="fest-tag small">{n.emoji}</div></Html>
    </group>
  );
}

export default function Village() {
  const buildings = useGame((s) => s.buildings);
  const free = (id) => propFree(id, buildings);
  const visit = (n) => (e) => { if (!can()) return; e.stopPropagation(); const { x, z } = n.house; goAndDo(x + 1.5, z + 3.6, () => useGame.getState().set({ panel: 'explore', exploreTab: 'neighbors', neighborFocus: n.id }), 2.4); };
  return (
    <group>
      {[[PLAZA.x, PLAZA.z, 2.4, 2.4], [41.2, 19.6, 0.6, 1.3], [45.8, 18.6, 0.6, 1.3], [40.6, 20.6, 2.0, 1.2], [44.9, 20.2, 1.0, 0.7], [46.5, 22.55, 0.5, 0.5], [42.2, 11.4, 4.4, 2.7], [39.0, 17.6, 2.4, 1.4], [44.6, 11.6, 2.0, 0.5], [49.2, 10.5, 1.3, 1.3], [39.8, 10.2, 1.1, 1.1], [48.8, 17.6, 1.0, 1.0], ...VILLAGE_LIGHTS.map((q) => [q.x, q.z, 0.5, 0.5]), ...NEIGHBORS.map((n) => [n.house.x + 1.5, n.house.z + 1.5, 4.2, 4.2])].map(([x, z, w, d], i) => <group key={'sh' + i} position={[x, 0, z]}><ContactShadow w={w} d={d} k={1.25} y={0.02} /></group>)}
      {free('cobbles') && <Cobbles />}{free('fountain') && <Fountain />}
      <PartsList parts={STATIC} />
      {free('benchA') && <Bench x={41.2} z={19.6} r={Math.PI / 2} />}{free('benchB') && <Bench x={45.8} z={18.6} r={-Math.PI / 2} />}
      {free('stall') && <Stall x={40.6} z={20.6} r={0.35} />}
      <Laundry /><Pier /><PabloLine /><DryRack /><Easel /><Cat /><Arch />
      {NEIGHBORS.map((n) => <House key={n.id} n={n} visit={visit(n)} />)}
      <Npcs />
    </group>
  );
}
