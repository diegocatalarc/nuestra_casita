import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../store/gameStore';
import { cropInfo } from '../game/logic';
import { cropTrouble } from '../game/garden';
import { cropInteract } from '../game/actions';
import { place, usePlaces } from './placeGeo';

const plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
// Montículo con sus tres surcos: una sola malla
const MOUND = mergeGeometries([
  new THREE.CylinderGeometry(0.4, 0.44, 0.08, 8).toNonIndexed().translate(0, 0.03, 0),
  ...[-0.2, 0, 0.2].map((x) => new THREE.BoxGeometry(0.07, 0.05, 0.62).toNonIndexed().translate(x, 0.07, 0)),
]);
const soil = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
const SOIL = { dry: soil('#8a5e3c'), wet: soil('#52361f'), done: soil('#6b4630') };

const G = ({ r = 0.1, p, c, s = [1, 1, 1], d = 0 }) => (
  <mesh position={p} scale={s} castShadow><icosahedronGeometry args={[r, d]} /><meshStandardMaterial color={c} roughness={0.9} flatShading /></mesh>
);
const Ball = ({ d = 1, ...p }) => <G d={d} {...p} />;
const ring = (n, rad, fn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return fn(Math.cos(a) * rad, Math.sin(a) * rad, i); });

const Stem = ({ p, h = 0.4, r = 0.025, c = '#5f9a4a', rot = [0, 0, 0] }) => (
  <mesh position={p} rotation={rot} castShadow><cylinderGeometry args={[r * 0.7, r, h, 6]} /><meshStandardMaterial color={c} roughness={0.9} /></mesh>
);

/** Fase del modelo: 0 brote (recién sembrado), 1 joven, 2 con flor o fruto verde, 3 maduro. */
export const cropPhase = (stage, p) => (stage === 4 ? 3 : stage < 2 || p < 0.1 ? 0 : p < 0.5 ? 1 : 2);

/** Planta de Blender (tools/blender/huerto.py): una malla por cultivo y fase. Crece un poco dentro de cada fase. */
function Plant({ crop, stage, p }) {
  const ready = usePlaces('huerto'), ph = cropPhase(stage, p), geo = ready && place(crop.type + ph, 'huerto');
  if (!geo) return <mesh position={[0, 0.06, 0]}><icosahedronGeometry args={[0.06, 1]} /><meshStandardMaterial color="#86c556" /></mesh>; // mientras carga
  const [a, b] = [[0, 0.1], [0.1, 0.5], [0.5, 1], [1, 2]][ph], k = ph === 3 ? 1.12 : 0.92 + 0.2 * Math.min(1, Math.max(0, (p - a) / (b - a)));
  // cada mata mira a un lado; los girasoles, hacia la cámara
  const turn = crop.type === 'sunflower' ? Math.PI / 4 + ((crop.x * 7 + crop.z * 3) % 5 - 2) * 0.12 : crop.x * 2.4 + crop.z * 1.7;
  return <mesh geometry={geo} material={plantMat} scale={k} rotation={[0, turn, 0]} castShadow receiveShadow />;
}

/** Problemas a la vista: orugas en la planta, escarcha azulada o planta marchita. */
function Trouble({ kind }) {
  if (kind === 'frost') return <>{ring(5, 0.27, (x, z, i) => <mesh key={i} position={[x, 0.16 + (i % 2) * 0.12, z]} rotation={[0.3 * i, i, 0.2]}><octahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color="#d3efff" emissive="#8fd0ff" emissiveIntensity={0.35} roughness={0.2} flatShading /></mesh>)}</>;
  return <>{ring(3, 0.24, (x, z, i) => (
    <group key={i} position={[x, 0.2 + i * 0.08, z]} rotation={[0, i * 2.1, 0]}>
      {[-0.07, -0.02, 0.03, 0.08].map((k, j) => <Ball key={k} r={0.036} p={[k, j % 2 ? 0.02 : 0, 0]} c={j === 3 ? '#7a4a2a' : j % 2 ? '#a7c93a' : '#d6df4f'} />)}
    </group>
  ))}</>;
}

const Crop = memo(function Crop({ crop, now }) {
  const info = cropInfo(crop, now);
  const spark = useRef(), sway = useRef();
  // «pop» de escala al nacer (plantado tras la carga inicial) y al pasar a la siguiente fase de crecimiento
  const pop = useRef(crop.plantedAt && now - crop.plantedAt < 8000 ? 1 : 0), prevStage = useRef(info.stage);
  if (info.stage > prevStage.current) pop.current = 1;
  prevStage.current = info.stage;
  useFrame((s, dt) => {
    if (sway.current) {
      if (pop.current > 0) { pop.current = Math.max(0, pop.current - dt * 2.4); const k = 1 - pop.current; sway.current.scale.setScalar(1 + 0.28 * Math.sin(k * Math.PI) * (1 - k * 0.3)); }
      else if (sway.current.scale.x !== 1) sway.current.scale.setScalar(1);
    }
    if (sway.current) { const t = s.clock.elapsedTime, a = 0.012 + info.stage * 0.012; sway.current.rotation.z = Math.sin(t * 1.5 + crop.x * 0.7 + crop.z) * a; sway.current.rotation.x = Math.cos(t * 1.2 + crop.z * 0.9) * a * 0.7; }
    if (spark.current) { const t = s.clock.elapsedTime; spark.current.position.y = 1.15 + Math.sin(t * 3) * 0.08; spark.current.rotation.y = t * 2; }
  });
  const trouble = cropTrouble(crop, now), lost = trouble === 'lost';
  const wet = crop.wateredAt && !crop.harvested;
  return (
    <group
      position={[crop.x + 0.5, 0.02, crop.z + 0.5]}
      onClick={(e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); cropInteract(crop.id); }}
      onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <mesh geometry={MOUND} material={crop.harvested ? SOIL.done : wet ? SOIL.wet : SOIL.dry} castShadow receiveShadow />
      {!crop.harvested && !lost && <group ref={sway} position={[0, 0.06, 0]}><Plant crop={crop} stage={info.stage} p={info.p} /></group>}
      {lost && [-0.12, 0.02, 0.13].map((x, i) => <Stem key={x} p={[x, 0.17, 0.05 * (i - 1)]} h={0.26} c="#8a6b45" rot={[0.5 - i * 0.5, 0, 0.7 - i * 0.7]} />)}
      {trouble && !lost && <Trouble kind={trouble} />}
      {trouble && !lost && <mesh position={[0, 1.02, 0]}><coneGeometry args={[0.07, 0.18, 5]} /><meshBasicMaterial color={trouble === 'pest' ? '#e8553f' : '#5fb4f0'} toneMapped={false} /></mesh>}
      {info.stage === 4 && !lost && (
        <mesh ref={spark} position={[0, 1.15, 0]}><octahedronGeometry args={[0.07, 0]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh>
      )}
      {info.stage === 1 && <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.03, 6, 4]} /><meshBasicMaterial color="#8ad0ff" /></mesh>}
    </group>
  );
});

export default function Crops() {
  const crops = useGame((s) => s.crops);
// Reloj grueso: el aspecto solo cambia cada varios segundos; con `s.now` se re-renderizaba todo cada segundo.
  const now = useGame((s) => Math.floor(s.now / 3000) * 3000);
  return <group>{Object.values(crops).map((c) => <Crop key={c.id} crop={c} now={now} />)}</group>;
}
