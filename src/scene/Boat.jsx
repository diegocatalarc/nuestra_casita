import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame, partnerUid } from '../store/gameStore';
import { me, others } from '../game/runtime';
import { parkedAt } from '../game/movement';
import { boardBoat } from '../game/actions';
import { place, usePlaces } from './placeGeo';
import { riverMat } from './Valley';
import { LAMPMAT } from './nightmats';

export const WATER_Y = -0.26;

/**
 * Barca (tools/blender/valle.py), centrada en el origen y apuntando a +Z. Las tablas del fondo van a −0,17: siempre por encima del
 * agua (−0,26) aunque cabecee; antes estaban a −0,27 y parecía que hacía agua.
 * getRow() → true si se está remando.
 */
export function BoatBody({ getRow }) {
  const ready = usePlaces('rio');
  const g = useRef(), oL = useRef(), oR = useRef(), ph = useRef(Math.random() * 6);
  useFrame((s) => {
    const t = s.clock.elapsedTime + ph.current;
    if (g.current) {
      g.current.position.y = WATER_Y + 0.27 + Math.sin(t * 1.7) * 0.022;
      g.current.rotation.z = Math.sin(t * 1.3) * 0.025;
      g.current.rotation.x = Math.sin(t * 1.1) * 0.015;
    }
    const sw = getRow && getRow() ? Math.sin(t * 6) * 0.55 : Math.sin(t * 1.5) * 0.06;
    if (oL.current) oL.current.rotation.y = -sw;
    if (oR.current) oR.current.rotation.y = sw;
  });
  if (!ready) return null;
  const part = (k) => <mesh geometry={place(k, 'rio')} material={riverMat} castShadow receiveShadow />;
  return (
    <group ref={g}>
      {part('barca')}
      <mesh position={[0, 0.475, 1.9]} material={LAMPMAT}><boxGeometry args={[0.1, 0.18, 0.1]} /></mesh>
      <group ref={oR} position={[0.66, 0.24, 0.3]}>{part('remo')}</group>
      <group ref={oL} position={[-0.66, 0.24, 0.3]}><group scale={[-1, 1, 1]}>{part('remo')}</group></group>
    </group>
  );
}

/** Posición visible de algo aparcado (movement.js, parkedAt): se repasa cada segundo por si le ha salido algo encima. */
export function useParked(m, boat) {
  const [p, set] = useState(m), at = useRef(9);
  useFrame((_, dt) => {
    if (!m || (at.current += dt) < 1) return;
    at.current = 0; const q = parkedAt(m, boat);
    if (q.x !== p?.x || q.z !== p?.z || q.rot !== p?.rot) set(q);
  });
  useMemo(() => { at.current = 9; }, [m]);
  return m ? p || m : m;
}

/** Bote amarrado en el río (se oculta mientras alguien navega con él). */
export function MooredBoat() {
  const boat = useParked(useGame((s) => s.couple?.boat), true);
  const g = useRef(), tag = useRef();
  useFrame(() => {
    if (!g.current) return;
    const used = (me.boat && !me.passenger) || Object.values(others).some((o) => o.online && o.boat === 1);
    g.current.visible = !used;
    if (tag.current) tag.current.style.display = used ? 'none' : '';
  });
  if (!boat) return null;
  const can = () => { const tl = useGame.getState().tool; return tl === 'interact' || tl === 'fish'; };
  return (
    <group
      ref={g} position={[boat.x, 0, boat.z]} rotation={[0, boat.rot || 0, 0]}
      onClick={(e) => { if (!can()) return; e.stopPropagation(); boardBoat(); }}
      onPointerOver={() => { if (can()) document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <BoatBody />
      <Html position={[0, 1.15, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag" ref={tag}>⛵</div></Html>
    </group>
  );
}

/** Hilo y flotador de quien pesca (tú y tu pareja). */
function Cast({ get }) {
  const grp = useRef(), bob = useRef(), ring = useRef();
  const geom = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); return g; }, []);
  const line = useMemo(() => new THREE.Line(geom, new THREE.LineBasicMaterial({ color: '#f6efe6' })), [geom]);
  useFrame((s) => {
    const c = get();
    if (grp.current) grp.current.visible = !!c;
    if (!c) return;
    const t = s.clock.elapsedTime;
    const wy = c.y ?? WATER_Y, by = wy + 0.05 + Math.sin(t * 3) * 0.012 - (c.bite ? 0.08 + Math.abs(Math.sin(t * 24)) * 0.07 : 0);
    bob.current.position.set(c.x, by, c.z);
    const k = (t * (c.bite ? 2.6 : 0.8)) % 1;
    ring.current.position.set(c.x, wy + 0.03, c.z);
    ring.current.scale.setScalar(0.15 + k * (c.bite ? 0.9 : 0.5));
    ring.current.material.opacity = (1 - k) * 0.7;
    const p = geom.attributes.position;
    p.setXYZ(0, c.tx, c.ty, c.tz);
    p.setXYZ(1, (c.tx + c.x) / 2, Math.min(c.ty, by) - 0.15, (c.tz + c.z) / 2);
    p.setXYZ(2, c.x, by + 0.04, c.z);
    p.needsUpdate = true; geom.computeBoundingSphere();
  });
  return (
    <group ref={grp} visible={false}>
      <primitive object={line} />
      <group ref={bob}>
        <mesh><sphereGeometry args={[0.07, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#e0524a" toneMapped={false} /></mesh>
        <mesh rotation={[Math.PI, 0, 0]}><sphereGeometry args={[0.07, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.8, 1, 24]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} /></mesh>
    </group>
  );
}

/** Punta de la caña en el mundo, según posición y orientación. */
const tip = (x, z, rot, seat) => {
  const f = 1.5 + seat;
  return { tx: x + Math.sin(rot) * f + Math.cos(rot) * 0.25, ty: 1.35, tz: z + Math.cos(rot) * f - Math.sin(rot) * 0.25 };
};

export function FishingGear() {
  const pu = useGame(partnerUid);
  const mine = () => {
    const f = me.fish;
    if (!f) return null;
    return { x: f.x, z: f.z, y: f.y, bite: f.state === 'bite', ...tip(me.x, me.z, me.rot, me.boat && !me.passenger ? 0.4 : 0) };
  };
  const theirs = () => {
    const o = pu && others[pu];
    if (!o || !o.online || o.fx == null) return null;
    return { x: o.fx, z: o.fz, bite: false, ...tip(o.x, o.z, o.rot, o.boat === 1 ? 0.4 : 0) };
  };
  return (<><Cast get={mine} /><Cast get={theirs} /></>);
}

/** Aviso ❗ sobre el flotador cuando pica. */
export function BiteMark() {
  const st = useGame((s) => s.fishState);
  if (st !== 'bite' || !me.fish) return null;
  return <Html position={[me.fish.x, 1.1, me.fish.z]} center style={{ pointerEvents: 'none' }} zIndexRange={[6, 0]}><div className="bite-mark">❗</div></Html>;
}
