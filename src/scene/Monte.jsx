// Muebles de montaña (tools/blender/monte.py → monte.glb). Se descargan al ver o colocar el primero. Una llamada cada uno; la estufa encendida, dos; el compostador, de una a cuatro.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { COMPOST, compostState } from '../game/soil';
import { place, usePlaces } from './placeGeo';

const BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const FIRE = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), FIRE_Y = 0.4;

function Fire() {
  const ref = useRef();
  useFrame((s) => {
    const t = s.clock.elapsedTime, k = 1 + Math.sin(t * 9) * 0.08 + Math.sin(t * 14.3 + 1) * 0.05;
    ref.current.scale.y = k; ref.current.position.y = FIRE_Y * (1 - k); // crece desde los troncos
  });
  return <mesh ref={ref} name="fuego" geometry={place('estufa.fuego', 'monte')} material={FIRE} />;
}
const Part = ({ k, ...p }) => <mesh name={k} geometry={place(k, 'monte')} material={BODY} castShadow receiveShadow {...p} />;
const STEAM = new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.2, depthWrite: false }), PUFF = new THREE.IcosahedronGeometry(0.09, 1), m4 = new THREE.Matrix4();
/** Vaho del compost trabajando: tres volutas pequeñas que suben y se deshacen. Una llamada. */
function Steam() {
  const ref = useRef();
  useFrame((s) => {
    for (let i = 0; i < 3; i++) {
      const u = (s.clock.elapsedTime * 0.16 + i / 3) % 1, k = Math.sin(u * Math.PI);
      ref.current.setMatrixAt(i, m4.makeScale(k, k * 1.25, k).setPosition(-0.22 + i * 0.2 + Math.sin(u * 5 + i * 2) * 0.05, 0.9 + u * 0.5, 0.1 - (i % 2) * 0.22));
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} name="vapor" args={[PUFF, STEAM, 3]} frustumCulled={false} />;
}
/** La misma señal que un cultivo maduro (Crops.jsx): se puede recoger. */
function Ready() {
  const ref = useRef();
  useFrame((s) => { const t = s.clock.elapsedTime; ref.current.position.y = 1.45 + Math.sin(t * 3) * 0.08; ref.current.rotation.y = t * 2; });
  return <mesh ref={ref} name="senal"><octahedronGeometry args={[0.09, 0]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh>;
}
/** El montón sube con lo que se ha echado; tapado, se ve entre los listones. */
const Heap = ({ f }) => <Part k="compostador.monton" scale={[1, 0.22 + 0.78 * f, 1]} />;
function Compost() {
  const q = useGame((s) => { const c = compostState(s.couple, s.now); return `${c.phase} ${c.n}`; }); // solo cambia al echar algo o pasar de fase
  const [phase, n] = q.split(' ');
  if (phase === 'ready') return <><Part k="compostador.listo" /><Ready /></>;
  if (phase === 'work') return <><Heap f={0.6} /><Part k="compostador.tapa" /><Steam /></>;
  return n > 0 && <Heap f={Math.min(1, n / COMPOST.max)} />;
}
export default function Monte({ k, off, live }) {
  if (!usePlaces('monte')) return null;
  return <><mesh name={k} geometry={place(k, 'monte')} material={BODY} castShadow receiveShadow />{k === 'estufa' && !off && <Fire />}{k === 'compostador' && (live ? <Compost /> : <Heap f={0.8} />)}</>;
}
