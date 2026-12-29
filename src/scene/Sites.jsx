// Los rincones secretos de la Costa y el Lago (game/sites.js), con los modelos de tools/blender/costa.py.
// El fichero se descarga la primera vez que alguien se acerca a uno (o cuando ya está en pantalla al entrar). Todo lo que se mueve va en un solo useFrame.
import { memo, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { L } from '../game/lighting';
import { me, others } from '../game/runtime';
import { covered, treasure } from '../game/nooks';
import { weekIdx } from '../game/logic';
import { digTreasure, openSite } from '../game/actions';
import { activeSites } from '../game/sites';
import { placeAll, usePlaces } from './placeGeo';
import { applySnow } from './snow';
import ContactShadow from './shadow';

const NEAR = 46; // casillas: la cámara alcanza unas 30
const SOLID = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), { lo: 0.6, hi: 0.85 });
const CLEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.42, depthWrite: false });
const GLASS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
const glow = (k) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: k, emissiveIntensity: 0 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 1.6;'); }; m.customProgramCacheKey = () => 'siteglow'; return m; };
const LAMP = glow('#ffb45a'), PAPER = glow('#ffffff'); // farol y ventana; farolillos de papel, cada uno de su color
const CORD = new THREE.MeshBasicMaterial({ color: '#fff6e2' });

/** Piezas quietas de cada sitio, juntas por material: [modelos, material]. Y la mancha de sombra. */
const PARTS = {
  cartero: [[['cartero'], SOLID], [['cartero.luz'], LAMP]], pozas: [[['pozas'], SOLID], [['pozas.agua'], CLEAR]],
  salinas: [[['salinas', 'salinas.sal'], SOLID], [['salinas.agua'], CLEAR]], cometas: [[['cometas'], SOLID]],
  botellas: [[['botellas'], SOLID], [['botellas.cristal'], GLASS], [['botellas.mensaje'], CLEAR]],
  lluvia: [[['garita', 'garita.lluvia'], SOLID], [['garita.luz'], LAMP], [['garita.lluvia.cristal'], CLEAR]],
  barquero: [[['barquero'], SOLID], [['barquero.luz'], LAMP]], merendero: [[['merendero'], SOLID], [['merendero.luz'], PAPER]],
  cisnes: [[['cisnes'], SOLID]], koi: [[['koi'], SOLID], [['koi.agua'], CLEAR], [['koi.luz'], LAMP]],
};
const SHADE = { cartero: [3.2, 2.8], salinas: [3.9, 3.7], lluvia: [2.4, 2.2], merendero: [2.6, 2.4], koi: [3.2, 3.2] };
const none = () => null;
const Part = ({ k, mat = SOLID }) => { const g = placeAll(k, 'costa'), solid = mat === SOLID; return g && <mesh geometry={g} material={mat} castShadow={solid} receiveShadow={solid} renderOrder={mat === CLEAR ? 2 : 0} raycast={solid ? undefined : none} />; };

// Hilo de la cometa: del carrete (origen del grupo que se mece) a la cometa
const REEL = [0.85, 0.95, 0.5], KITE = [-2.2, 2.8, -0.7];
const cord = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(-0.75, 0.95, 0), new THREE.Vector3(...KITE)), 14, 0.012, 4);

/** Lo que se mueve. `move(grupo, segundos, viento)` se llama cada fotograma mientras el sitio está cerca. */
const MOVING = {
  cometas: [
    { k: ['cometas.veleta'], at: [0, 3.05, 0], move: (g, s, w) => { g.rotation.y = 0.35 + Math.sin(s * 0.4) * 0.5 * w + Math.sin(s * 1.7) * 0.1 * w; } },
    { k: ['cometas.cometa'], at: REEL, off: KITE, tilt: [-0.25, 0.1, 0.28], cord: true, move: (g, s, w) => { g.rotation.set(Math.sin(s * 0.7) * 0.07 * w, Math.sin(s * 0.45) * 0.14 * w, Math.sin(s * 0.9 + 1) * 0.06 * w); } },
    // la segunda, solo si hay otra persona de la casita en la loma
    { k: ['cometas.cometa'], id: 'dos', when: (s) => Object.values(others).some((o) => o.online && Math.hypot(o.x - s.x, o.z - s.z) < 7), at: [-0.6, 0.95, 0.9], off: KITE, tilt: [-0.2, 0.5, 0.2], cord: true, move: (g, s, w) => { g.rotation.set(Math.sin(s * 0.6 + 2) * 0.08 * w, 1.1 + Math.sin(s * 0.5 + 1) * 0.12 * w, Math.sin(s * 0.8) * 0.06 * w); } },
  ],
  barquero: [
    { k: ['barquero.campana'], at: [-0.32, 1.92, 0.1], move: (g, s, w) => { g.rotation.z = Math.sin(s * 1.6) * 0.07 * w; } },
    { k: ['barquero.bote'], at: [1.8, 0, 3.3], move: (g, s) => { g.position.y = Math.sin(s * 1.1) * 0.025; g.rotation.set(Math.sin(s * 0.9) * 0.02, 0.3 + Math.sin(s * 0.35) * 0.04, Math.sin(s * 1.3) * 0.03); } },
  ],
  cisnes: [
    { k: ['cisnes.uno'], at: [-2.9, 0, -0.75], move: (g, s) => { const a = s * 0.16; g.position.set(-2.9 + Math.sin(a) * 0.25, Math.sin(s * 1.2) * 0.012, -0.72 + Math.cos(a) * 0.18); g.rotation.y = 1.75 + Math.sin(a + 0.8) * 0.25; } },
    { k: ['cisnes.dos'], at: [-2.65, 0, 0.95], young: ['cisnes.dos', 'cisnes.crias'], move: (g, s) => { const a = s * 0.13 + 2; g.position.set(-2.65 + Math.sin(a) * 0.25, Math.sin(s * 1.1 + 1) * 0.012, 0.95 + Math.cos(a) * 0.15); g.rotation.y = -0.35 + Math.sin(a) * 0.25; } },
  ],
  koi: [{ k: ['koi.peces'], at: [0, 0, 0], move: (g, s) => { g.rotation.y = s * 0.12 + Math.sin(s * 0.5) * 0.15; } }],
};

function Mover({ m, spring, site }) {
  const g = useRef();
  useFrame((s) => { if (g.current && m.when) g.current.visible = m.when(site); if (g.current?.visible) m.move(g.current, s.clock.elapsedTime, L.weather === 'storm' ? 1.8 : 1); });
  const part = <Part k={spring && m.young ? m.young : m.k} />;
  return <group ref={g} position={m.at}>{m.off ? <group position={m.off} rotation={m.tilt}>{part}</group> : part}{m.cord && <mesh geometry={cord} material={CORD} raycast={none} />}</group>;
}

const Site = memo(function Site({ s, spring }) {
  const free = () => useGame.getState().tool === 'interact', shade = SHADE[s.id];
  return (
    <group
      position={[s.x, 0.01, s.z]} rotation={[0, s.rot, 0]}
      onClick={(e) => { if (!free()) return; e.stopPropagation(); openSite(s); }}
      onPointerOver={() => { if (free()) document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      {shade && <ContactShadow w={shade[0]} d={shade[1]} k={1.2} />}
      {PARTS[s.id].map(([k, mat]) => <Part key={k[0]} k={k} mat={mat} />)}
      {(MOVING[s.id] || []).map((m) => <Mover key={m.id || m.k[0]} m={m} spring={spring} site={s} />)}
    </group>
  );
});

const WOOD = new THREE.MeshStandardMaterial({ color: '#a8643c', roughness: 0.9 }), EARTH = new THREE.MeshStandardMaterial({ color: '#b08a58', roughness: 1 });
const PLANK = new THREE.BoxGeometry(0.72, 0.05, 0.13), MOUND = new THREE.CircleGeometry(0.5, 14);
/** La cruz del mensaje: solo se ve de cerca, para que haya que seguir las señas. */
function Treasure() {
  const b = useGame((s) => { const q = treasure(s.couple, weekIdx(s.now)); return q && !covered(s, q.x, q.z) ? q : null; }), g = useRef();
  useFrame(() => { if (g.current) g.current.visible = Math.hypot(me.x - b.x, me.z - b.z) < 9; });
  if (!b) return null;
  return (
    <group ref={g} visible={false} position={[b.x + 0.5, 0.02, b.z + 0.5]} onClick={(e) => { if (!g.current.visible || useGame.getState().tool !== 'interact') return; e.stopPropagation(); digTreasure(); }}>
      <mesh geometry={MOUND} material={EARTH} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
      {[0.8, -0.8].map((r) => <mesh key={r} geometry={PLANK} material={WOOD} position={[0, 0.05 + (r > 0 ? 0.03 : 0), 0]} rotation={[0, r, 0]} castShadow />)}
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.6, 0.6, 0.6, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

export default function Sites() {
  const list = useGame(activeSites), spring = useGame((s) => s.env.season === 0), [close, setClose] = useState('');
  const t = useRef(9);
  useFrame((_, dt) => {
    LAMP.emissiveIntensity = 0.12 + L.night * 2.2; PAPER.emissiveIntensity = 0.15 + L.night * 1.1;
    if ((t.current += dt) < 0.5) return; t.current = 0;
    const k = list.filter((s) => Math.abs(s.x - me.x) < NEAR && Math.abs(s.z - me.z) < NEAR).map((s) => s.id).join(); if (k !== close) setClose(k);
  });
  const ok = usePlaces(close ? 'costa' : null), show = useMemo(() => { const c = close.split(','); return list.filter((s) => c.includes(s.id)); }, [list, close]);
  return <><Treasure />{close && ok && show.map((s) => <Site key={s.id} s={s} spring={spring} />)}</>;
}
