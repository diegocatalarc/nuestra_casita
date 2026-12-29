// Los rincones secretos (game/sites.js), con los modelos de tools/blender/costa.py y bosque.py (un fichero por pareja de zonas).
// Cada fichero se descarga la primera vez que alguien se acerca a uno (o cuando ya está en pantalla al entrar). Todo lo que se mueve va en un solo useFrame.
import { memo, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { L } from '../game/lighting';
import { me, others } from '../game/runtime';
import { covered, treasure } from '../game/nooks';
import { gazeSpot, keyOut, misty, seasonNo } from '../game/nooksWild';
import { dayUTC, weekIdx } from '../game/logic';
import { digSnow, digTreasure, faunaHere, openSite, pickKey } from '../game/actions';
import { activeSites } from '../game/sites';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Smoke } from './Buildings';
import { placeAll, usePlaces } from './placeGeo';
import { applySnow } from './snow';
import ContactShadow from './shadow';

const NEAR = 46; // casillas: la cámara alcanza unas 30
const SOLID = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), { lo: 0.6, hi: 0.85 });
const CLEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.42, depthWrite: false });
const GLASS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
const glow = (k) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: k, emissiveIntensity: 0 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 1.6;'); }; m.customProgramCacheKey = () => 'siteglow'; return m; };
const LAMP = glow('#ffb45a'), PAPER = glow('#ffffff'); // farol y ventana; farolillos de papel, cada uno de su color
const OWN = glow('#ffffff'); // cristales, flores y setas: brillan de su propio color
const PANE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
// Niebla baja alrededor de la garita: manchas suaves en una sola malla
const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 0.8], [0.4, 0.5], [0.75, 0.13], [1, 0]].forEach(([q, a]) => r.addColorStop(q, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const MIST = new THREE.MeshBasicMaterial({ map: puff, color: '#eef8f4', transparent: true, opacity: 0.5, depthWrite: false });
const FOG = mergeGeometries([[-1.5, 0.2, 0.3, 3.2, 2], [1.2, 0.3, -1.2, 3.4, 2.2], [1.9, 0.16, 1.1, 2.6, 1.8], [-0.4, 0.24, 1.9, 3.4, 1.7], [0, 0.45, 0, 3, 2.4], [-1.9, 0.35, -1.4, 2.4, 1.8]].map(([x, y, z, w, d]) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z)));
function Fog() { const g = useRef(); useFrame((s) => { const q = s.clock.elapsedTime; g.current.position.set(Math.sin(q * 0.23) * 0.35, 0, Math.cos(q * 0.17) * 0.25); }); return <mesh ref={g} geometry={FOG} material={MIST} renderOrder={3} raycast={none} />; }
const CORD = new THREE.MeshBasicMaterial({ color: '#fff6e2' });

/** Piezas quietas de cada sitio, juntas por material: [modelos, material]. Y la mancha de sombra. */
const PARTS = {
  cartero: [[['cartero'], SOLID], [['cartero.luz'], LAMP]], pozas: [[['pozas'], SOLID], [['pozas.agua'], CLEAR]],
  salinas: [[['salinas', 'salinas.sal'], SOLID], [['salinas.agua'], CLEAR]], cometas: [[['cometas'], SOLID]],
  botellas: [[['botellas'], SOLID], [['botellas.cristal'], GLASS], [['botellas.mensaje'], CLEAR]],
  lluvia: [[['garita', 'garita.lluvia'], SOLID], [['garita.luz'], LAMP], [['garita.lluvia.cristal'], CLEAR]],
  barquero: [[['barquero'], SOLID], [['barquero.luz'], LAMP]], merendero: [[['merendero'], SOLID], [['merendero.luz'], PAPER]],
  cisnes: [[['cisnes'], SOLID]], koi: [[['koi'], SOLID], [['koi.agua'], CLEAR], [['koi.luz'], LAMP]],
  tronco: [[['tronco'], SOLID], [['tronco.luz'], LAMP]], bebedero: [[['bebedero'], SOLID], [['bebedero.agua'], CLEAR], [['bebedero.brillo'], OWN]],
  vivero: [[['vivero'], SOLID], [['vivero.brillo'], OWN], [['vivero.cristal'], PANE]], niebla: [[['niebla'], SOLID], [['niebla.luz'], LAMP]],
  cantera: [[['cantera'], SOLID], [['cantera.brillo'], OWN]], refugio: [[['refugio'], SOLID], [['refugio.luz'], LAMP]], munecos: [],
  pasadizo: [[['pasadizo'], SOLID], [['pasadizo.luz'], LAMP]], puerta: [[['puerta'], SOLID], [['puerta.luz', 'puerta.brillo'], OWN]], nieve: [[['nieve'], SOLID], [['nieve.luz'], LAMP]],
};
const FILE = Object.fromEntries(['tronco', 'bebedero', 'vivero', 'niebla', 'cantera', 'refugio', 'munecos', 'pasadizo', 'puerta', 'nieve'].map((k) => [k, 'bosque']));
const SHADE = { cartero: [3.2, 2.8], salinas: [3.9, 3.7], lluvia: [2.4, 2.2], merendero: [2.6, 2.4], koi: [3.2, 3.2], tronco: [4.2, 2.2], bebedero: [3.6, 3.2], vivero: [3, 3.8], niebla: [2.8, 2.8], cantera: [4, 3.6], refugio: [4, 3], munecos: [3.8, 3.8], pasadizo: [3.2, 2.8], puerta: [2.6, 1.8], nieve: [3.2, 3] };
const none = () => null;
const Part = ({ k, mat = SOLID }) => { const g = placeAll(k, FILE[k[0].split('.')[0]] || 'costa'), solid = mat === SOLID; return g && <mesh geometry={g} material={mat} castShadow={solid} receiveShadow={solid} renderOrder={mat === CLEAR ? 2 : 0} raycast={solid ? undefined : none} />; };

// Hilo de la cometa: del carrete (origen del grupo que se mece) a la cometa
const REEL = [0.85, 0.95, 0.5], KITE = [-2.2, 2.8, -0.7];
const cord = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(-0.75, 0.95, 0), new THREE.Vector3(...KITE)), 14, 0.012, 4);

const GAZE = 1.05, today = () => dayUTC(useGame.getState().now);
/** Lo que se mueve. `move(grupo, segundos, viento, sitio)` se llama cada fotograma mientras el sitio está cerca. */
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
  // solo a su hora y sin monturas cerca; al irse, se van detrás de las piedras
  bebedero: [{ k: ['bebedero.fauna'], at: [0, 0, 0], when: (s) => faunaHere(L.hour, s), move: () => {} }],
  // el corro entero gira hasta mirar al sitio del día (GAZE: hacia dónde miran en el modelo)
  munecos: [{ k: ['munecos'], at: [0, 0, 0], move: (g, s, w, site) => { const p = gazeSpot(useGame.getState(), today()); g.rotation.y = p ? Math.atan2(p.x + 0.5 - site.x, p.z + 0.5 - site.z) - site.rot - GAZE : 0; } }],
  nieve: [{ k: ['nieve.copo'], at: [0, 3.03, 0.2], move: (g, s) => { g.rotation.y = 0.75 + Math.sin(s * 0.5) * 0.6; } }],
  koi: [{ k: ['koi.peces'], at: [0, 0, 0], move: (g, s) => { g.rotation.y = s * 0.12 + Math.sin(s * 0.5) * 0.15; } }],
};

function Mover({ m, spring, site }) {
  const g = useRef();
  useFrame((s) => { if (g.current && m.when) g.current.visible = m.when(site); if (g.current?.visible) m.move(g.current, s.clock.elapsedTime, L.weather === 'storm' ? 1.8 : 1, site); });
  const part = <Part k={spring && m.young ? m.young : m.k} mat={m.mat} />;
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
      {s.id === 'niebla' && <Fog />}{s.id === 'refugio' && <Smoke p={[-0.95, 2.45, -0.42]} />}
      {(MOVING[s.id] || []).map((m) => <Mover key={m.id || m.k[0]} m={m} spring={spring} site={s} />)}
    </group>
  );
});

const WOOD = new THREE.MeshStandardMaterial({ color: '#a8643c', roughness: 0.9 }), EARTH = new THREE.MeshStandardMaterial({ color: '#b08a58', roughness: 1 });
const PLANK = new THREE.BoxGeometry(0.72, 0.05, 0.13), MOUND = new THREE.CircleGeometry(0.5, 14);
/** Algo que solo se ve de cerca (`near` casillas) y se toca. */
function Spot({ p, near, onTap, children }) {
  const g = useRef();
  useFrame((s) => { if (!g.current) return; g.current.visible = Math.hypot(me.x - p.x - 0.5, me.z - p.z - 0.5) < near; const k = g.current.children[1]; if (g.current.visible && k?.userData.bob) { k.position.y = 0.34 + Math.sin(s.clock.elapsedTime * 2) * 0.05; k.rotation.y = s.clock.elapsedTime * 0.9; } });
  return (
    <group ref={g} visible={false} position={[p.x + 0.5, 0.02, p.z + 0.5]} onClick={(e) => { if (!g.current.visible || useGame.getState().tool !== 'interact') return; e.stopPropagation(); onTap(); }}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.6, 0.6, 0.6, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      {children}
    </group>
  );
}
/** La cruz del mensaje: solo se ve de cerca, para que haya que seguir las señas. */
function Treasure() {
  const b = useGame((s) => { const q = treasure(s.couple, weekIdx(s.now)); return q && !covered(s, q.x, q.z) ? q : null; });
  return b && (
    <Spot p={b} near={9} onTap={digTreasure}>
      <mesh geometry={MOUND} material={EARTH} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
      {[0.8, -0.8].map((r) => <mesh key={r} geometry={PLANK} material={WOOD} position={[0, 0.05 + (r > 0 ? 0.03 : 0), 0]} rotation={[0, r, 0]} castShadow />)}
    </Spot>
  );
}
const SNOW = new THREE.MeshStandardMaterial({ color: '#c9dcf2', roughness: 1, flatShading: true }), CLOD = new THREE.IcosahedronGeometry(0.17, 0), GOLD = new THREE.MeshStandardMaterial({ color: '#ffd35a', emissive: '#e0a020', emissiveIntensity: 0.7, roughness: 0.4 });
const KEY = mergeGeometries([new THREE.TorusGeometry(0.12, 0.035, 6, 14).translate(0, 0.2, 0), new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6).translate(0, -0.08, 0), new THREE.BoxGeometry(0.12, 0.05, 0.04).translate(0.06, -0.2, 0), new THREE.BoxGeometry(0.09, 0.05, 0.04).translate(0.05, -0.11, 0)].map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
/** Nieve removida donde miran los muñecos: hay que llegar cerca para verla. Solo si ya se ha encontrado el corro. */
function Snowdig({ on }) {
  const p = useGame((s) => (on && s.couple?.sites?.munecos && s.couple.nooks?.munecos !== dayUTC(s.now) ? gazeSpot(s, dayUTC(s.now)) : null));
  return p && (
    <Spot p={p} near={4} onTap={digSnow}>
      <mesh geometry={MOUND} material={SNOW} rotation={[-Math.PI / 2, 0, 0]} scale={0.8} receiveShadow />
      {[[0.3, 0.1, 0], [-0.26, 0.2, 1], [0.05, -0.32, 2], [-0.12, 0.34, 3.2]].map(([x, z, r]) => <mesh key={r} geometry={CLOD} material={SNOW} position={[x, 0.07, z]} rotation={[r, r * 2, 0]} castShadow />)}
    </Spot>
  );
}
/** La llave de la puerta del invierno, cuando alguien ha mirado ya por la cerradura. */
function DoorKey() {
  const k = useGame((s) => { const q = keyOut(s.couple, seasonNo(s.now, s.couple?.startedAt)); return q && !covered(s, q.x, q.z) ? q : null; });
  return k && <Spot p={k} near={7} onTap={pickKey}><mesh geometry={KEY} material={GOLD} position={[0, 0.34, 0]} userData={{ bob: true }} castShadow /><mesh geometry={MOUND} material={SNOW} rotation={[-Math.PI / 2, 0, 0]} scale={0.55} receiveShadow /></Spot>;
}

export default function Sites() {
  const list = useGame(activeSites), spring = useGame((s) => s.env.season === 0), [close, setClose] = useState('');
  const t = useRef(9);
  useFrame((_, dt) => {
    LAMP.emissiveIntensity = 0.12 + L.night * 2.2; PAPER.emissiveIntensity = 0.15 + L.night * 1.1; OWN.emissiveIntensity = 0.22 + L.night * 0.8; MIST.opacity = (0.55 - L.night * 0.3) * (misty(L.hour, L.weather) ? 1 : 0.55); // el parte de la garita dice lo mismo (nooksWild.misty)
    if ((t.current += dt) < 0.5) return; t.current = 0;
    const k = list.filter((s) => Math.abs(s.x - me.x) < NEAR && Math.abs(s.z - me.z) < NEAR).map((s) => s.id).join(); if (k !== close) setClose(k);
  });
  const near = close.split(',').filter(Boolean), okA = usePlaces(near.some((k) => !FILE[k]) ? 'costa' : null), okB = usePlaces(near.some((k) => FILE[k]) ? 'bosque' : null), ok = okA && okB, show = useMemo(() => { const c = close.split(','); return list.filter((s) => c.includes(s.id)); }, [list, close]);
  return <><Treasure /><Snowdig on={near.includes('munecos')} /><DoorKey />{close && ok && show.map((s) => <Site key={s.id} s={s} spring={spring} />)}</>;
}
