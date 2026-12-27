// Muebles de montaña (tools/blender/monte.py → monte.glb). Se descargan al ver o colocar el primero. Una llamada cada uno; la estufa encendida, dos.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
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
export default function Monte({ k, off }) {
  if (!usePlaces('monte')) return null;
  return <><mesh name={k} geometry={place(k, 'monte')} material={BODY} castShadow receiveShadow />{k === 'estufa' && !off && <Fire />}</>;
}
