import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGame } from '../store/gameStore';
import { BUILDINGS } from '../game/constants';
import { occupied } from '../game/runtime';
import { serverNow } from '../game/time';
import { WIND } from './wind';
import { L } from '../game/lighting';
import { hashStr, mulberry32, clamp } from '../game/rng';
import { DecorModel } from './Decor';
import { rbGeo } from './rb';
import { LAMPMAT, WINMAT } from './nightmats';
import { place, usePlaces } from './placeGeo';
import { applySnow } from './snow';
import { sleepAt } from '../game/actions';

const Bx = ({ p, s, c, o, ...r }) => (
  <mesh position={p} geometry={rbGeo(s[0], s[1], s[2])} castShadow receiveShadow {...r}>
    <meshStandardMaterial vertexColors color={c} roughness={0.95} flatShading transparent={o != null} opacity={o ?? 1} />
  </mesh>
);

/** Humo de chimenea: 4 bocanadas que suben y se desvanecen. */
export function Smoke({ p }) {
  const refs = useRef([]);
  const N = 7;
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const w = WIND.uWind.value; // el humo se inclina con el viento y se ensancha al subir
    const tint = L.night * 0.3 + (L.season === 3 ? 0.4 : 0);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const k = ((t * 0.3 + i / N) % 1);
      m.position.set(Math.sin(t * 1.1 + i * 2.1) * 0.12 * (0.4 + k) + k * (0.45 + 0.35 * w), k * 2.0, Math.cos(t * 0.8 + i * 1.7) * 0.12 * (0.4 + k));
      m.scale.setScalar(0.09 + k * 0.4 + Math.sin(t * 2 + i) * 0.015);
      m.material.opacity = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.55 * (0.5 + tint);
    });
  });
  return (
    <group position={p}>
      {Array.from({ length: N }, (_, i) => <mesh key={i} ref={(el) => (refs.current[i] = el)}><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#efe9e2" transparent opacity={0.4} depthWrite={false} /></mesh>)}
    </group>
  );
}

function Props({ items, glass }) {
  return items.map(([type, x, z, rot, variant], i) => (
    <group key={i} position={[x, 0.12, z]} rotation={[0, (rot || 0) * Math.PI / 2, 0]}><DecorModel type={type} variant={variant || 0} /></group>
  ));
}

/** Armario del vestidor: toca para cambiarte de ropa. `bare` = solo la zona que se toca (el mueble va en interior.glb). */
function Wardrobe({ p, bare }) {
  const go = (e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); useGame.getState().set({ panel: 'avatar' }); };
  return (
    <group position={p} rotation={[0, Math.PI / 2, 0]}
      onClick={go}
      onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}>
      {bare ? <mesh position={[0, 1, 0]}><boxGeometry args={[1.15, 2, 0.62]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh> : <>
      <Bx p={[0, 0.97, 0]} s={[1.1, 1.7, 0.5]} c="#c9a070" />
      <Bx p={[0, 1.86, 0]} s={[1.2, 0.1, 0.58]} c="#8a5e3c" />
      {[-0.27, 0.27].map((x) => <Bx key={x} p={[x, 0.95, 0.26]} s={[0.49, 1.5, 0.04]} c="#e9c9a0" />)}
      {[-0.06, 0.06].map((x) => <mesh key={x} position={[x, 0.95, 0.3]}><sphereGeometry args={[0.04, 8, 6]} /><meshStandardMaterial color="#f2c94c" /></mesh>)}
      <mesh position={[-0.27, 1.4, 0.29]}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color="#ff8aa8" toneMapped={false} /></mesh>
      <Bx p={[0, 0.07, 0.05]} s={[1.14, 0.12, 0.54]} c="#8a5e3c" /></>}
    </group>
  );
}

function Bookshelf({ p, s, seed, rot = 0 }) {
  const books = useMemo(() => {
    const r = mulberry32(hashStr(seed));
    const out = [];
    const rows = 4, cols = Math.floor(s[0] / 0.12);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (r() < 0.2) continue;
      out.push({ x: -s[0] / 2 + 0.1 + x * 0.12, y: 0.15 + y * ((s[1] - 0.2) / rows) , h: 0.28 + r() * 0.12, c: ['#d96a6a', '#6a9bd9', '#e8c36a', '#7ab87a', '#b07ad9', '#f2f0e6'][Math.floor(r() * 6)] });
    }
    return out;
  }, [seed, s]);
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Bx p={[0, 0, 0]} s={s} c="#8a6446" />
      {books.map((b, i) => <Bx key={i} p={[b.x, b.y - s[1] / 2 + 0.2 + b.h / 2 - 0.05, s[2] / 2 - 0.04]} s={[0.09, b.h, 0.2]} c={b.c} />)}
    </group>
  );
}

const FIRE = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), FIRE_Y = 0.25;
/** Muebles hechos en Blender (tools/blender/interior.py). La fachada es abierta: se ven también desde fuera. */
function Inner({ b }) {
  const ok = usePlaces('interior'), fire = useRef();
  useFrame((s) => {
    if (!fire.current) return;
    const t = s.clock.elapsedTime, k = 1 + Math.sin(t * 9) * 0.07 + Math.sin(t * 14.3 + 1) * 0.05;
    FIRE.color.setScalar(0.94 + (k - 1) * 0.6);
    if (b.type === 'house') { fire.current.scale.y = k; fire.current.position.y = FIRE_Y * (1 - k); }
  });
  if (!ok) return null;
  const g = (k) => place('int.' + b.type + k, 'interior');
  return (
    <group position={[b.w / 2, 0, b.d / 2]}>
      <mesh geometry={g('')} material={SHELL} castShadow receiveShadow />
      {g('.lam') && <mesh geometry={g('.lam')} material={LAMPMAT} />}
      {g('.fuego') && <mesh ref={fire} geometry={g('.fuego')} material={FIRE} />}
    </group>
  );
}
function interiorFor(type, w, d) {
  switch (type) {
    case 'bedroom': return <Props items={[['bed', 1.0, 1.4, 0, 0], ['bed', 2.95, 1.4, 0, 1], ['lamp', 1.97, 0.6, 0, 1], ['rug', 2.0, 3.0, 0, 0], ['plant', 3.5, 3.5, 0, 1]]} />;
    case 'library': return (<>
      <Bookshelf p={[2.05, 1.12, 0.4]} s={[3.5, 2.0, 0.4]} seed="lib-n" />
      <Bookshelf p={[0.4, 1.12, 2.3]} s={[2.6, 2.0, 0.4]} rot={Math.PI / 2} seed="lib-w" />
      <Props items={[['rug', 2.3, 2.8, 0, 2], ['sofa', 2.3, 2.7, 0, 1], ['lamp', 3.5, 2.6, 0, 0], ['plant', 3.5, 3.5, 0, 0]]} />
    </>);
    case 'terrace': return (<>
      <Props items={[['table', 2.0, 1.4, 0, 0], ['plant', 0.6, 2.5, 0, 0], ['plant', 3.4, 2.5, 0, 1]]} />
      {[[1.2, 2.0], [2.8, 2.0]].map(([x, z], i) => <Bx key={i} p={[x, 0.45, z]} s={[0.45, 0.06, 0.45]} c="#e9c9a0" />)}
      <mesh position={[2.0, 1.35, 1.4]} castShadow><cylinderGeometry args={[0.03, 0.03, 2.4, 5]} /><meshStandardMaterial color="#8a5e3c" flatShading /></mesh>
      <mesh position={[2.0, 2.45, 1.4]} castShadow><coneGeometry args={[1.3, 0.5, 8]} /><meshStandardMaterial color="#f2a6a0" flatShading /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0.3 + i * 0.4, 1.0 + Math.sin(i) * 0.05, 0.25]}><sphereGeometry args={[0.05, 6, 4]} /><meshBasicMaterial color={['#ffd98a', '#ffb5c2', '#b8e0ff'][i % 3]} toneMapped={false} /></mesh>)}
    </>);
    case 'garden': return (<>
      <mesh position={[2.5, 0.35, 2.5]} castShadow receiveShadow><cylinderGeometry args={[0.95, 1.05, 0.5, 10]} /><meshStandardMaterial color="#cfc9bd" flatShading /></mesh>
      <mesh position={[2.5, 0.6, 2.5]}><cylinderGeometry args={[0.8, 0.8, 0.05, 10]} /><meshStandardMaterial color="#6cc3d8" roughness={0.2} /></mesh>
      <mesh position={[2.5, 0.9, 2.5]} castShadow><cylinderGeometry args={[0.1, 0.14, 0.7, 6]} /><meshStandardMaterial color="#cfc9bd" flatShading /></mesh>
      <mesh position={[2.5, 1.3, 2.5]}><icosahedronGeometry args={[0.14, 0]} /><meshStandardMaterial color="#9fe0f0" emissive="#9fe0f0" emissiveIntensity={0.3} flatShading /></mesh>
      {[[0.9, 0.9], [4.1, 0.9], [0.9, 4.1], [4.1, 4.1]].map(([x, z], i) => (
        <group key={i} position={[x, 0.12, z]}>
          <Bx p={[0, 0.1, 0]} s={[1.0, 0.2, 1.0]} c="#7a5238" />
          {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[Math.cos(k) * 0.3, 0.3, Math.sin(k * 1.7) * 0.3]} castShadow><icosahedronGeometry args={[0.11, 0]} /><meshStandardMaterial color={['#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0', '#ff9a6a', '#f7a8c4'][(k + i) % 6]} flatShading /></mesh>)}
        </group>
      ))}
    </>);
    case 'memory': return (<>
      <Bx p={[2.0, 0.88, 0.5]} s={[3.4, 0.06, 0.5]} c="#b98254" />
      <Bx p={[0.5, 0.88, 2.0]} s={[0.5, 0.06, 2.8]} c="#b98254" />
      {[0.5, 2.0, 3.5].map((x) => <Bx key={x} p={[x, 0.55, 0.45]} s={[0.06, 0.7, 0.4]} c="#8a5e3c" />)}
      <Bx p={[2.4, 0.5, 2.8]} s={[2.9, 0.06, 1.9]} c="#d9b384" />
      {[[1.1, 2.0], [3.7, 2.0], [1.1, 3.6], [3.7, 3.6]].map(([x, z], i) => <Bx key={i} p={[x, 0.25, z]} s={[0.08, 0.5, 0.08]} c="#8a5e3c" />)}
      <Props items={[['lamp', 3.65, 3.55, 0, 0], ['plant', 0.5, 3.5, 0, 1]]} />
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[0.3 + i * 0.3, 2.05 - Math.sin(i * 0.52) * 0.18, 0.25]}><sphereGeometry args={[0.04, 6, 4]} /><meshBasicMaterial color="#ffd98a" toneMapped={false} /></mesh>)}
    </>);
    case 'barn': return (<>
      {[[0.9, 0.75, 0], [1.9, 0.7, 0.1], [1.35, 0.75, 1.1, 1]].map(([x, z, r, up], i) => (
        <group key={i} position={[x, 0.12 + (up ? 0.52 : 0), z]}>
          <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.3, 0.3, 0.7, 14]} /><meshStandardMaterial color="#e8c46a" roughness={1} /></mesh>
          {[-0.18, 0.18].map((o) => <mesh key={o} position={[o, 0.28, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.305, 0.012, 5, 16]} /><meshStandardMaterial color="#b98254" /></mesh>)}
        </group>
      ))}
      {[3.0, 4.5].map((x) => <Bx key={x} p={[x, 0.55, 1.5]} s={[0.1, 0.9, 2.6]} c="#a8764c" />)}
      {[3.75, 5.25].map((x) => <Bx key={x} p={[x, 0.3, 0.55]} s={[1.0, 0.3, 0.4]} c="#8a5e3c" />)}
      {[3.75, 5.25].map((x) => <Bx key={'w' + x} p={[x, 0.36, 0.55]} s={[0.86, 0.06, 0.28]} c="#6cc3d8" />)}
      <mesh position={[5.3, 0.4, 3.9]} castShadow><cylinderGeometry args={[0.26, 0.3, 0.6, 12]} /><meshStandardMaterial color="#c9ccd4" roughness={0.5} metalness={0.4} /></mesh>
      <mesh position={[5.3, 0.74, 3.9]}><cylinderGeometry args={[0.2, 0.26, 0.1, 12]} /><meshStandardMaterial color="#c9ccd4" metalness={0.4} /></mesh>
      <mesh position={[1.0, 0.18, 3.8]} castShadow><cylinderGeometry args={[0.16, 0.12, 0.2, 10]} /><meshStandardMaterial color="#8a5e3c" /></mesh>
      <Bx p={[0.45, 0.9, 2.8]} s={[0.06, 1.7, 0.06]} c="#8a5e3c" /><Bx p={[0.45, 1.72, 2.8]} s={[0.4, 0.05, 0.05]} c="#b8bcc4" />
      <Props items={[['plant', 5.4, 2.8, 0, 0]]} />
    </>);
    case 'shroomhouse': return (<>
      <Bx p={[2.0, 0.75, 0.5]} s={[3.5, 0.07, 0.55]} c="#8a5e3c" />
      <Bx p={[2.0, 1.35, 0.45]} s={[3.5, 0.07, 0.45]} c="#8a5e3c" />
      {[0.4, 2.0, 3.6].map((x) => <Bx key={x} p={[x, 0.7, 0.45]} s={[0.06, 1.3, 0.4]} c="#6b4630" />)}
      {[[0.7, 0.8], [1.4, 0.8], [2.3, 0.8], [3.1, 0.8], [0.9, 1.4], [1.9, 1.4], [2.9, 1.4]].map(([x, y], i) => (
        <group key={i} position={[x, y, 0.5]}>
          <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.04, 0.05, 0.16, 8]} /><meshStandardMaterial color="#f4ecd8" /></mesh>
          <mesh position={[0, 0.18, 0]} castShadow><sphereGeometry args={[0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={['#e0524a', '#c9a070', '#f4a6c0', '#bcd7ee'][i % 4]} emissive={['#e0524a', '#c9a070', '#f4a6c0', '#6ad8c0'][i % 4]} emissiveIntensity={0.35} /></mesh>
        </group>
      ))}
      <mesh position={[3.4, 0.4, 2.4]} castShadow><cylinderGeometry args={[0.26, 0.26, 0.6, 12]} /><meshStandardMaterial color="#a8764c" /></mesh>
      <mesh position={[0.5, 0.2, 2.4]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.8, 10]} /><meshStandardMaterial color="#8a5e3c" /></mesh>
    </>);
    case 'observatory': return (<>
      <mesh position={[1.5, 0.2, 1.5]} receiveShadow><cylinderGeometry args={[1.3, 1.3, 0.1, 14]} /><meshStandardMaterial color="#6f6a86" flatShading /></mesh>
      {[0, 2.1, 4.2].map((a, i) => <Bx key={i} p={[1.5 + Math.cos(a) * 0.35, 0.65, 1.5 + Math.sin(a) * 0.35]} s={[0.05, 1.0, 0.05]} c="#4a4658" rotation={[Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]} />)}
      <mesh position={[1.5, 1.25, 1.5]} rotation={[0.2, 0.6, 1.2]} castShadow><cylinderGeometry args={[0.1, 0.14, 1.2, 8]} /><meshStandardMaterial color="#e9e6f2" flatShading /></mesh>
      <mesh position={[1.95, 1.4, 1.2]} rotation={[0.2, 0.6, 1.2]}><cylinderGeometry args={[0.05, 0.05, 0.06, 8]} /><meshStandardMaterial color="#6a8cff" emissive="#6a8cff" emissiveIntensity={0.8} /></mesh>
    </>);
    default: return null;
  }
}

const SHELL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const PANE = new THREE.MeshStandardMaterial({ color: '#c4ece6', transparent: true, opacity: 0.42, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
const SNOW = { lo: 0.5, hi: 0.9, max: 0.76 };
/** Suelo, muros de detrás, ventanas y farol (src/assets/places/casita.glb). */
function Shell({ type }) {
  const g = (k) => place(type + k, 'casita');
  return (
    <>
      <mesh geometry={g('')} material={SHELL} castShadow receiveShadow />
      {g('.luz') && <mesh geometry={g('.luz')} material={WINMAT} />}
      {g('.lam') && <mesh geometry={g('.lam')} material={LAMPMAT} />}
      {g('.vidrio') && <mesh geometry={g('.vidrio')} material={PANE} renderOrder={2} />}
    </>
  );
}
/** El tejado tiene materiales propios: cada uno se desvanece por su cuenta al entrar en el edificio. */
function Roof({ b, hideRef }) {
  const g = useRef(), geo = place(b.type + '.techo', 'casita'), win = place(b.type + '.techo.luz', 'casita'), pane = place(b.type + '.techo.vidrio', 'casita');
  const [tiles, light, glass] = useMemo(() => [applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), SNOW), WINMAT.clone(), PANE.clone()], []);
  useEffect(() => () => { tiles.dispose(); light.dispose(); glass.dispose(); }, [tiles, light, glass]);
  useFrame((_, dt) => {
    if (!g.current) return;
    light.emissiveIntensity = WINMAT.emissiveIntensity;
    const hide = occupied.has(b.id) || hideRef.current, u = g.current.userData;
    u.o = u.o ?? 1;
    u.o += ((hide ? 0 : 1) - u.o) * Math.min(1, dt * 7);
    if (Math.abs(u.o - (hide ? 0 : 1)) < 0.004) u.o = hide ? 0 : 1;
    g.current.visible = u.o > 0.03;
    for (const m of [tiles, light]) { if (m.transparent !== u.o < 1) { m.transparent = u.o < 1; m.needsUpdate = true; } m.opacity = u.o; }
    glass.opacity = u.o * PANE.opacity;
  });
  if (!geo) return null;
  return (
    <group ref={g}>
      <mesh geometry={geo} material={tiles} castShadow receiveShadow />
      {win && <mesh geometry={win} material={light} />}
      {pane && <mesh geometry={pane} material={glass} renderOrder={2} />}
    </group>
  );
}

const SMOKE = { house: 2.4, bedroom: 2.2, kitchen: 2.4, library: 2.15, memory: 2.15 }; // altura de la boca de la chimenea sobre el muro
export function Building({ b }) {
  const def = BUILDINGS[b.type], ready = usePlaces('casita');
  const root = useRef();
  const hideRef = useRef(false);
  const { w, d } = b;
  useFrame(() => {
    const k = clamp((serverNow() - (b.builtAt || 0)) / 1800, 0, 1);
    const e = 1 - Math.pow(1 - k, 3);
    if (root.current) root.current.scale.y = 0.04 + 0.96 * e;
    const s = useGame.getState();
    hideRef.current = s.tool === 'decor' || (s.tool === 'build' && !!s.buildSel);
  });
  return (
    <group ref={root} position={[b.x, 0, b.z]}>
      {ready ? <group position={[w / 2, 0, d / 2]}><Shell type={b.type} /><Roof b={b} hideRef={hideRef} /></group> : <Bx p={[w / 2, 0.06, d / 2]} s={[w, 0.12, d]} c={def.floor} />}
      {b.type === 'house' || b.type === 'kitchen' ? <Inner b={b} /> : interiorFor(b.type, w, d)}
      {(b.type === 'house' || b.type === 'bedroom') && <Wardrobe p={[0.5, 0.12, 3.15]} bare={b.type === 'house'} />}
      {({ house: [[0.95, 1.3]], bedroom: [[1.0, 1.4], [2.95, 1.4]] }[b.type] || []).map(([lx, lz], i) => (
        <mesh key={'bed' + i} position={[lx, 0.5, lz]}
          onClick={(e) => { if (useGame.getState().tool !== 'interact') return; e.stopPropagation(); sleepAt({ id: b.id + ':' + i, x: b.x + lx, z: b.z + lz, rot: 0 }); }}
          onPointerOver={() => { if (useGame.getState().tool === 'interact') document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}>
          <boxGeometry args={[1.3, 0.9, 2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {ready && SMOKE[b.type] && <Smoke p={[w * 0.74, def.H + SMOKE[b.type], d * 0.3]} />}
    </group>
  );
}

export default function Buildings() {
  const buildings = useGame((s) => s.buildings);
  return <group>{Object.values(buildings).filter((b) => BUILDINGS[b.type]).map((b) => <Building key={b.id} b={b} />)}</group>;
}
