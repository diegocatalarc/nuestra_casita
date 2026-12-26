import { Suspense, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DecorModel } from './scene/Decor';
import ContactShadow from './scene/shadow';
import Avatar from './scene/Avatar';
import Beast from './scene/Beast';
import { flora, useFlora } from './scene/flora';
import Place, { PLACES, Piece } from './scene/Places';
import { usePlaces } from './scene/placeGeo';
import Facade from './scene/Facades';
import { TOWN_BUILDINGS } from './game/exploreData';
import { BUILDINGS, NEIGHBORS } from './game/constants';
import { Building } from './scene/Buildings';
import { occupied } from './game/runtime';

/** Un edificio de la casita; `inside` esconde el tejado. */
function Own({ type, inside }) { const { w, d } = BUILDINGS[type]; occupied[inside ? 'add' : 'delete']('sala'); return <Building key={type} b={{ id: 'sala', type, x: -w / 2, z: -d / 2, w, d, builtAt: 1 }} />; }
const FACADES = new Set([...TOWN_BUILDINGS.map((b) => b.style), ...NEIGHBORS.map((n) => n.id)]);
import { tintMaterial } from './scene/plants';
import { OutlineSync } from './scene/toon';
import { DECOR } from './game/constants';

function Zoom({ z = 135, y = 0 }) { const { camera } = useThree(); useEffect(() => { camera.zoom = z; camera.position.y = 6.4 + y; camera.updateProjectionMatrix(); }, [camera, z, y]); return null; }

const FLORA_MAT = tintMaterial(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }));
/** [forma, estación, color] de scene/flora.js. */
function Trees({ list, gap, cols }) {
  useFlora();
  return list.map(([f, season, color], i) => { const c = i % cols - (cols - 1) / 2, r = Math.floor(i / cols) - 0.5; return (
    <instancedMesh key={i + f + season} args={[flora(f, season), FLORA_MAT, 1]} castShadow receiveShadow position={[c * gap + r * 2, 0, -c * gap + r * 2]} ref={(m) => { if (m) { m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(color)); m.instanceColor.needsUpdate = true; } }} />); });
}

const Rock2 = ({ k }) => usePlaces() && <Piece k={k} />;
/** Sala de pruebas visual (solo con ?showroom): un objeto (__show) o varios personajes (__avatars(lista, animación)) sobre un suelo liso. */
export default function Showroom() {
  const [st, setSt] = useState({ type: new URLSearchParams(location.search).get('obj') || 'sofa', variant: 0, rot: 0 });
  useEffect(() => { window.__avatars = (list, anim = 'idle', o = {}) => setSt((s) => ({ ...s, list, anim, ...o })); window.__flora = (trees, o = {}) => setSt({ trees, ...o }); window.__place = (place, o = {}) => setSt({ place, ...o }); window.__beasts = (beasts, o = {}) => setSt({ beasts, ...o }); window.__show = (type, variant = 0, rot = 0) => setSt({ type, variant, rot }); }, []);
  const d = !st.list && !st.beasts && !st.trees && !st.place && DECOR[st.type];
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#cfe8c4' }}>
      <Canvas shadows={{ type: THREE.PCFSoftShadowMap }} orthographic dpr={[1, 2]} camera={{ zoom: 135, position: [6, 6.4, 6], near: 0.1, far: 100 }} onCreated={({ camera }) => camera.lookAt(0, 0.75, 0)}>
        <color attach="background" args={['#cfe8c4']} />
        <hemisphereLight args={['#fff6e0', '#9fb88a', 0.9]} />
        <directionalLight position={[5, 9, 4]} intensity={2.1} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0004} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#a9d58a" roughness={1} /></mesh>
        <Zoom z={st.zoom} y={st.up} />
        <Suspense fallback={null}>
          {d && <group key={st.type} rotation={[0, st.rot * Math.PI / 2, 0]}>{!d.flat && <ContactShadow w={d.w} d={d.d} />}<DecorModel type={st.type} variant={st.variant} /></group>}
          {st.place && <group rotation={[0, st.turn ?? 0.6, 0]}>{PLACES[st.place] ? <Place kind={st.place} /> : BUILDINGS[st.place] ? <Own type={st.place} inside={st.inside} /> : FACADES.has(st.place) ? <Facade k={st.place} open={!st.shut} /> : <Rock2 k={st.place} />}</group>}
          {st.trees && <Trees list={st.trees} gap={st.gap || 1.5} cols={st.cols || 4} />}
          {st.beasts && <><OutlineSync />{st.beasts.map((b, i) => { const n = st.cols || 6, c = i % n - (Math.min(n, st.beasts.length) - 1) / 2, r = Math.floor(i / n), w = st.gap || 0.95; return ( // [especie, animación, fase 0–1, giro]
            <group key={i + b.join()} position={[c * w + (r - (st.back || 0)) * 1.35, 0, -c * w + (r - (st.back || 0)) * 1.35]} rotation={[0, b[3] ?? st.turn ?? 0.3, 0]}><ContactShadow w={0.4} d={0.6} /><Beast kind={b[0]} getState={() => ({ clip: b[1], phase: b[2] })} /></group>); })}</>}
          {st.list && <><OutlineSync />{st.list.map((a, i) => { const n = st.cols || 5, c = i % n - (n - 1) / 2, r = Math.floor(i / n); return ( // fila = diagonal de la pantalla
            <group key={i} position={a.at || [c * 0.85 + (r - 0.35) * 1.5, 0, -c * 0.85 + (r - 0.35) * 1.5]} rotation={[0, (st.turn ?? 0.78) + (a.turn || 0), 0]}><Avatar avatar={a} kit={a.kit} mood={a.mood} getAnim={() => a.anim || st.anim} /></group>); })}</>}
        </Suspense>
      </Canvas>
    </div>
  );
}
