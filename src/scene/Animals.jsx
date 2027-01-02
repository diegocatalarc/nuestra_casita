import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useGame } from '../store/gameStore';
import { ANIMAL_SLOT, animalPos, animalStats } from '../game/logic';
import { serverNow } from '../game/time';
import { animalInteract } from '../game/actions';
import { hashStr } from '../game/rng';
import { me, others } from '../game/runtime';
import { L } from '../game/lighting';
import { FRIENDLY, approach, cheer, isNight, makeHappy, restClip } from '../game/beasts';
import Beast from './Beast';
import ContactShadow from './shadow';

const SIZE = { chicken: [0.34, 0.42], rabbit: [0.32, 0.45], cat: [0.3, 0.55], dog: [0.36, 0.65], sheep: [0.5, 0.75], cow: [0.55, 1] };
const PI2 = Math.PI * 2, wrap = (a) => a - PI2 * Math.round(a / PI2);
const who = { x: null, z: null, d: 99 };
/** Persona más cercana a (x, z): tú o tu pareja. */
function nearest(x, z) {
  who.x = me.insideId ? null : me.x; who.z = me.z; who.d = me.insideId ? 99 : Math.hypot(me.x - x, me.z - z);
  for (const o of Object.values(others)) { if (!o.online || o.inside) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < who.d) { who.x = o.x; who.z = o.z; who.d = d; } }
  return who;
}

function Animal({ a }) {
  const g = useRef(), st = useRef({ clip: 'idle', look: 0, speed: 1 }).current, off = useRef({ dx: 0, dz: 0, go: false }).current, bond = useRef(a.bond || 0), spread = ((hashStr(a.id) % 100) / 100 - 0.5) * 2.4;
  const now = useGame((s) => Math.floor(s.now / 3000) * 3000);
  const stats = animalStats(a, now);
  useEffect(() => { if ((a.bond || 0) > bond.current) makeHappy(a.id); bond.current = a.bond || 0; }, [a.bond, a.id]); // mimo, comida o recogida, de quien sea
  useFrame((_, dt) => {
    const t = serverNow(), p = animalPos(a, t), G = g.current;
    let clip = p.moving ? 'walk' : restClip(a.type, a.id, Math.floor(t / ANIMAL_SLOT), isNight(L.hour)), rot = p.rot;
    const w = nearest(p.x + off.dx, p.z + off.dz), happy = cheer[a.id] > performance.now();
    const come = !p.moving && !happy && clip !== 'sleep' && FRIENDLY[a.type] && w.x != null;
    const stay = clip === 'sleep' || happy; // dormido o de fiesta no se mueve de donde está
    if (!stay && approach(off, p.x, p.z, come ? w.x : null, w.z, Math.min(dt, 0.1), spread)) { clip = 'walk'; if (come) rot = Math.atan2(w.x - p.x - off.dx, w.z - p.z - off.dz); }
    else if (come && w.d < 1.6) { rot = Math.atan2(w.x - p.x - off.dx, w.z - p.z - off.dz); if (clip !== 'scratch') clip = 'idle'; }
    if (happy) clip = 'happy';
    G.position.set(p.x + off.dx, 0, p.z + off.dz);
    G.rotation.y += wrap(rot - G.rotation.y) * Math.min(1, dt * 7);
    st.clip = clip;
    const look = w.x == null || w.d > 4 || clip === 'sleep' || clip === 'eat' || clip === 'scratch' ? 0 : wrap(Math.atan2(w.x - G.position.x, w.z - G.position.z) - G.rotation.y);
    st.look = Math.abs(look) > 2 ? 0 : Math.max(-0.85, Math.min(0.85, look));
  });
  const icon = stats.ready ? '✨' : stats.hunger > 0.6 ? '🍎' : null, z = SIZE[a.type] || [0.4, 0.5];
  return (
    <group
      ref={g}
      onClick={(e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); animalInteract(a.id); }}
      onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <ContactShadow w={z[0]} d={z[1]} />
      <Beast kind={a.type} getState={() => st} seed={a.id.length + (a.id.charCodeAt(a.id.length - 1) || 0)} />
      <mesh position={[0, 0.32, 0]}><sphereGeometry args={[Math.max(0.36, z[1] * 0.62), 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      {icon && <Html position={[0, 0.95, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="bubble">{icon}</div></Html>}
    </group>
  );
}

export default function Animals() {
  const animals = useGame((s) => s.animals);
  return <group>{Object.values(animals).map((a) => <Animal key={a.id} a={a} />)}</group>;
}
