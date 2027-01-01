// Lugares especiales del Valle: árbol abuelo, faro, santuario, barco encallado y molino. Una malla cada uno (scene/placeGeo.js)
// más lo que se mueve (aspas, haz del faro, vela) o se enciende de noche. La Roca que Cambia de Color va en Austral.jsx.
import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { L } from '../game/lighting';
import { serviceState } from '../game/services';
import { LAMPMAT, WINMAT } from './nightmats';
import { applySnow } from './snow';
import { windMaterial } from './wind';
import { tintMaterial } from './plants';
import { grandpa, place, usePlaces } from './placeGeo';

const SOLID = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { lo: 0.6, hi: 0.85 });
const TREE = tintMaterial(applySnow(windMaterial(0.006, { side: THREE.DoubleSide }), { lo: 0.35, hi: 0.7 }));
const SAIL = windMaterial(0.02, { vertexColors: true, side: THREE.DoubleSide });
const GLASS = new THREE.MeshStandardMaterial({ color: '#d6f1fa', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
const LEAVES = ['#93cc68', '#549f48', '#dd8a38', '#ffffff'], one = new THREE.Matrix4(), col = new THREE.Color();

/** Pieza quieta. */
export const Piece = ({ k, mat = SOLID, cast = true, ...p }) => <mesh geometry={place(k)} material={mat} castShadow={cast} receiveShadow {...p} />;

function Grandpa() {
  const season = useGame((s) => s.env.season), ref = useRef(), geo = grandpa(season);
  useLayoutEffect(() => { const m = ref.current; m.setMatrixAt(0, one); m.setColorAt(0, col.set(LEAVES[season])); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); }, [geo, season]);
  return <><instancedMesh ref={ref} args={[geo, TREE, 1]} castShadow receiveShadow /><Piece k="arbol.luz" mat={LAMPMAT} cast={false} /></>;
}

/** Haz de luz: dos conos que se apagan hacia la punta (suman luz, así que el negro no se ve). */
const BEAM = (() => {
  const N = 20, len = 11, pos = [], c = [], ix = [];
  for (const s of [1, -1]) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; for (const [x, r, l] of [[0.3, 0.16, 0.34], [len * 0.4, 0.62, 0.1], [len, 1.35, 0]]) { pos.push(s * x, Math.cos(a) * r - x * 0.06, Math.sin(a) * r); c.push(l, l * 0.88, l * 0.6); } }
  for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = s * (N + 1) * 3 + i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
})();
function Lighthouse() {
  const beam = useRef(), mat = useRef();
  useFrame((s) => { const n = Math.min(1, L.night * 1.2); beam.current.visible = n > 0.05; if (n > 0.05) { beam.current.rotation.y = s.clock.elapsedTime * 0.45; mat.current.opacity = n * 0.3; } });
  return (
    <>
      <Piece k="faro" /><Piece k="faro.luz" mat={LAMPMAT} cast={false} /><Piece k="faro.cristal" mat={GLASS} cast={false} renderOrder={2} />
      <mesh ref={beam} geometry={BEAM} position={[0, 5.85, 0]} renderOrder={3} raycast={() => null}><meshBasicMaterial ref={mat} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </>
  );
}
const Shrine = () => <><Piece k="santuario" /><Piece k="santuario.luz" mat={LAMPMAT} cast={false} /></>;
const Wreck = () => <><Piece k="barco" /><Piece k="vela" mat={SAIL} /></>;
function Mill() {
  const sails = useRef(), ground = useGame((s) => !!s.couple && serviceState(s.couple, 'mill', s.now).done); // el día que se ha molido van más deprisa
  useFrame((_, dt) => { sails.current.rotation.z += Math.min(dt, 0.1) * (L.weather === 'storm' ? 1.8 : ground ? 1.15 : 0.45); });
  return <><Piece k="molino" /><Piece k="molino.luz" mat={WINMAT} cast={false} /><group ref={sails} position={[0, 3, 1.4]}><Piece k="aspas" /></group></>;
}

/** Lugar → [componente, giro que enseña su frente a la cámara, huella de la sombra]. */
export const PLACES = { bigtree: [Grandpa, 0.5, 4.6], lighthouse: [Lighthouse, 0.7, 4.4], shrine: [Shrine, 0.55, 3.2], wreck: [Wreck, 0.42, 4.8], windmill: [Mill, 0, 4] };
export default function Place({ kind }) { const ok = usePlaces(), C = PLACES[kind][0]; return ok ? <C /> : null; }
