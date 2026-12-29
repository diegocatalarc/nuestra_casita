import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../store/gameStore';
import { mesaRun, useMesa } from '../store/mesaStore';
import { ALL_RECIPES, DECOR, RESOURCES } from '../game/constants';
import { openMesa } from '../game/actions';
import { mesaCenter } from '../game/mesaSite';
import { bagItems, ghostsOf, gridFor, matchGrid, pageOf, PER_BAG } from '../game/mesa';
import { TILT, cellAt, slant, trayAt } from '../game/mesaView';
import { groundY } from '../game/sierra';
import { L } from '../game/lighting';
import { t } from '../i18n';
import { LAMPMAT } from './nightmats';
import { place, usePlaces } from './placeGeo';
import { DecorModel } from './Decor';
import { ROOF_SNOW, applySnow } from './snow';
import { PIECE, boxOf } from './ThumbBaker';
import { STOOL, WOOD, squareFor } from '../game/lessons';
import { useLesson, waiting } from '../store/lessonStore';

const TRAY = 1.2; // escala de las piezas en la bandeja; en las casillas van a su tamaño
const WORLD = applySnow(PIECE.clone(), { ...ROOF_SNOW, minY: 1.25 }); // en invierno cuaja en el tejadillo, no en el tablero
const GHOST = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false });
const HERE = GHOST.clone(); HERE.opacity = 0.5; // «ponla aquí», en la lección
const NEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0 }); // la mesa de cerca: más clara, y de noche se lee
NEAR.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); };
const TWIST = [0.05, 0, -0.06, -0.04, 0.05, 0.02, 0.03, -0.05, 0.04];
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(), p3 = new THREE.Vector3();

/** La mesa tal como se ve en el jardín, con materiales y una cerca a medio hacer: todo en una sola geometría. */
function worldGeo() {
  const list = [place('mesa', 'mesa'), place('mesa.tinta', 'mesa')].filter(Boolean).map((g) => g.clone());
  const add = (k, [x, y, z], s, r) => { const g = place('pz.' + k, 'mesa'); if (g) list.push(g.clone().applyMatrix4(m4.compose(p3.set(x, y, z), q.setFromAxisAngle(up, r), one.setScalar(s)))); };
  Object.keys(RESOURCES).slice(0, PER_BAG).forEach((k, i) => add(k, trayAt(i), TRAY, 0));
  gridFor('s_fence').forEach((k, i) => k && add(k, cellAt(i), 1, TWIST[i]));
  return mergeGeometries(list) || list[0];
}

/** Pieza de la cuadrícula: cae al ponerla y salta con el martillazo. */
function Piece({ k, i, ghost }) {
  const g = useRef(), born = useRef(performance.now());
  const [x, y, z] = cellAt(i);
  useFrame(() => {
    if (!g.current) return;
    const now = performance.now(), a = Math.min(1, (now - born.current) / 160), h = (now - mesaRun.hit - (i % 3) * 25) / 420;
    const jump = h > 0 && h < 1 ? Math.sin(h * Math.PI) : 0;
    g.current.position.y = y + (1 - a) * (1 - a) * 0.12 + jump * 0.13; g.current.rotation.y = TWIST[i] + jump * (i % 2 ? 0.7 : -0.7);
  });
  return <mesh ref={g} geometry={place('pz.' + k, 'mesa')} material={ghost ? (ghost === HERE ? HERE : GHOST) : NEAR} castShadow={!ghost} position={[x, y, z]} />;
}
/** Lo que saldría, apoyado en el atril a su tamaño. */
function Result({ type }) {
  const g = useRef(), box = useMemo(() => new THREE.Box3(), []);
  useFrame(() => {
    if (!g.current) return;
    boxOf(g.current, box); if (box.isEmpty()) return;
    const w = box.max.x - box.min.x, h = box.max.y - box.min.y, s = Math.min(0.56 / w, 0.27 / h, 0.7);
    g.current.scale.setScalar(s); g.current.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -box.min.z * s * 0.6);
    g.current.visible = true;
  });
  return <group position={slant(0.88, -0.34, 0, 0.13, 0.03)} rotation={[TILT - Math.PI / 2, 0, 0]}><group ref={g} visible={false}><DecorModel type={type} /></group></group>;
}
function Board() {
  const cells = useMesa((s) => s.cells), bag = useMesa((s) => s.bag), tall = useMesa((s) => s.frame?.kind === 'tall');
  const inv = useGame((s) => s.couple?.inventory);
  const id = matchGrid(cells), ghosts = ghostsOf(inv, cells, id), out = id && Object.keys(ALL_RECIPES[id].out)[0];
  const lesson = useLesson((s) => s.id === 'mesa' && !s.made) && id !== STOOL && squareFor(cells);
  const tray = pageOf(bagItems(inv, cells), bag, PER_BAG);
  return (
    <>
      {cells.map((k, i) => k && place('pz.' + k, 'mesa') && <Piece key={i + k} i={i} k={k} ghost={ghosts[i]} />)}
      {lesson && lesson.map((i) => !cells[i] && <Piece key={'l' + i} i={i} k={WOOD} ghost={HERE} />)}
      {!tall && tray.map((k, i) => place('pz.' + k, 'mesa') && <mesh key={i + k} geometry={place('pz.' + k, 'mesa')} material={NEAR} position={trayAt(i)} scale={TRAY} castShadow />)}
      {!tall && DECOR[out] && <Result key={out} type={out} />}
    </>
  );
}

/** Mesa de trabajo junto a la casita. Al tocarla, el personaje va y la cámara baja a ella (CameraRig, ui/MesaUI.jsx). */
export default function Mesa() {
  const site = useGame((s) => s.couple?.mesa), ok = usePlaces('mesa');
  const open = useMesa((s) => s.open), hl = useGame((s) => s.tutorialHl === 'mesa'), learn = useGame((s) => waiting(s, 'mesa'));
  const geo = useMemo(() => (ok ? worldGeo() : null), [ok]);
  useEffect(() => () => geo?.dispose(), [geo]);
  useFrame(() => { if (open) { NEAR.color.setScalar(1.12 - 0.25 * L.night); NEAR.emissiveIntensity = 0.04 + 0.42 * L.night; } });
  if (!site || !geo) return null;
  const c = mesaCenter(site), free = () => useGame.getState().tool === 'interact';
  return (
    <group
      position={[c.x, groundY(c.x, c.z), c.z]}
      onClick={(e) => { if (!free()) return; e.stopPropagation(); openMesa(); }}
      onPointerOver={() => { if (free()) document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <mesh geometry={open ? place('mesa', 'mesa') : geo} material={open ? NEAR : WORLD} castShadow receiveShadow />
      <mesh geometry={place('mesa.lam', 'mesa')} material={LAMPMAT} />
      {open && <Board />}
      <Html position={[0, 2.2, -0.6]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className={`mesa-name ${hl ? 'hl' : ''}`}>{learn && '🎓 '}{t("Mesa de trabajo")}</div></Html>
    </group>
  );
}
