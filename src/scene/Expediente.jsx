// El expediente de estación: tablón techado y mesa de Remedios junto al Ayuntamiento (tools/blender/expediente.py → expediente.glb).
// Lo que se ve (hojas, sellos, bolas, pendones y vitrina) depende de la partida y se junta en una sola malla; el tejadillo va aparte porque es lo único que coge nieve. Cuatro llamadas con la sombra y el farol, y una más para los cristales.
// El fichero se descarga al acercarse al pueblo. También dibuja las bolas como adorno (<Globe />).
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { me } from '../game/runtime';
import { townOf, withTown } from '../game/townLayout';
import { SPOT, partsFor, pending, seasonAt } from '../game/expediente';
import { openExpediente } from '../game/actions';
import { LAMPMAT } from './nightmats';
import { place, placeAll, usePlaces } from './placeGeo';
import { applySnow } from './snow';
import ContactShadow from './shadow';

const F = 'expediente', NEAR = 46; // casillas: la cámara alcanza unas 30
const ROOF = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }), { lo: 0.6, hi: 0.85 });
const BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
const GLASS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false });
const none = () => null, touch = new THREE.MeshBasicMaterial(), BOX = new THREE.BoxGeometry(1, 1, 1);

function Desk({ at }) {
  // solo cambia al sellar, al recoger un premio o con la estación
  const key = useGame((s) => { const p = partsFor(s.couple, seasonAt(s.couple, s.now), s.now); return `${p.solid.join()}|${p.glass.join()}`; });
  const call = useGame((s) => { const p = pending(s.couple); return p.stamps.length + p.prizes.length; });
  const [solid, glass] = useMemo(() => key.split('|').map((l) => l.split(',').filter(Boolean)), [key]), clear = glass.length ? placeAll(glass, F) : null;
  const pick = {
    onClick: (e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); openExpediente(); },
    onPointerOver: (e) => { if (useGame.getState().tool === 'interact') { e.stopPropagation(); document.body.style.cursor = 'pointer'; } }, onPointerOut: () => { document.body.style.cursor = ''; },
  };
  return (
    <group name="expediente" position={[at.x, 0, at.z]} rotation={[0, at.rot, 0]}>
      <ContactShadow w={2.8} d={1.6} k={1.25} />
      <mesh geometry={placeAll(solid, F)} material={BODY} castShadow receiveShadow raycast={none} />
      <mesh geometry={place('exp.techo', F)} material={ROOF} castShadow receiveShadow raycast={none} />
      <mesh geometry={place('exp.luz', F)} material={LAMPMAT} raycast={none} />
      {clear && <mesh geometry={clear} material={GLASS} renderOrder={2} raycast={none} />}
      <mesh geometry={BOX} material={touch} visible={false} position={[0, 1.15, -0.05]} scale={[2.5, 2.3, 1.3]} {...pick} />
      {call > 0 && <Html position={[0, 2.95, -0.4]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div className="fest-tag small exp-tag">📮 {call}</div></Html>}
    </group>
  );
}

export default function Expediente() {
  const [near, setNear] = useState(false), tick = useRef(60), at = withTown(useGame(townOf), 'hall', SPOT);
  useFrame(() => { if (++tick.current < 30) return; tick.current = 0; const n = Math.hypot(me.x - at.x, me.z - at.z) < NEAR; if (n !== near) setNear(n); });
  const ok = usePlaces(near ? F : null) && near;
  return ok ? <Desk at={at} /> : null;
}

/** La bola de una estación como adorno. La peana es dorada si ese expediente se ha cerrado más de una vez. */
export function Globe({ k }) {
  const gold = useGame((s) => !!s.couple?.expediente?.[k]?.oro);
  if (!usePlaces(F)) return null;
  return <><mesh name="bola" geometry={placeAll([`bola${k}`, gold ? 'bola.oro' : 'bola.pie'], F)} material={BODY} castShadow receiveShadow /><mesh name="cristal" geometry={place('bola.cristal', F)} material={GLASS} renderOrder={2} /></>;
}
