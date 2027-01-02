import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { nodeAlive } from '../game/logic';
import { gatherNode } from '../game/actions';
import { scatterMushrooms } from './scatter';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s3 = new THREE.Vector3(), c = new THREE.Color();
const CAPS = ['#c0503a', '#b98a5c', '#d9a65c', '#e8dcc6'];

/** Setas del bosque: se recogen con un toque, como las flores, y vuelven a salir. La zona que se toca es mayor que la seta. */
export default function Mushrooms() {
  const world = useGame((s) => s.world), nodes = useGame((s) => s.nodes), crops = useGame((s) => s.crops);
  const tick = useGame((s) => Math.floor(s.now / 5000));
  const list = useMemo(() => scatterMushrooms(world), [world]);
  const stem = useRef(), cap = useRef(), hit = useRef();
  useLayoutEffect(() => {
    const now = useGame.getState().now;
    list.forEach((n, i) => {
      const c0 = crops[`${n.x}_${n.z}`], on = nodeAlive(n, nodes, now) && !(c0 && !c0.harvested), k = on ? n.k : 0.0001;
      const put = (r, y, sx, sy) => { q.setFromAxisAngle(up, n.v * 6.28); r.current.setMatrixAt(i, m4.compose(v.set(n.px, y * k, n.pz), q, s3.set(sx * k, sy * k, sx * k))); };
      put(stem, 0.09, 0.06, 0.18); put(cap, 0.17, 0.15, 0.12); put(hit, 0.15, 0.42, 0.42);
      cap.current.setColorAt(i, c.set(CAPS[Math.floor(n.v * CAPS.length)]));
    });
    for (const r of [stem, cap, hit]) { r.current.instanceMatrix.needsUpdate = true; r.current.computeBoundingSphere(); }
    if (cap.current.instanceColor) cap.current.instanceColor.needsUpdate = true;
  }, [list, nodes, crops, tick]);
  const N = Math.max(1, list.length), free = () => useGame.getState().tool === 'interact';
  return (
    <group key={N}>
      <instancedMesh ref={stem} args={[null, null, N]} castShadow><cylinderGeometry args={[0.8, 1, 1, 7]} /><meshStandardMaterial color="#f4ecd8" roughness={1} /></instancedMesh>
      <instancedMesh ref={cap} args={[null, null, N]} castShadow><sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
      <instancedMesh
        ref={hit} args={[null, null, N]}
        onClick={(e) => { if (!free()) return; e.stopPropagation(); const n = list[e.instanceId]; if (n) gatherNode(n); }}
        onPointerOver={(e) => { if (free()) { e.stopPropagation(); document.body.style.cursor = 'pointer'; } }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      ><icosahedronGeometry args={[1, 0]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></instancedMesh>
    </group>
  );
}
