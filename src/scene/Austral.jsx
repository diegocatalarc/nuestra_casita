// Tierra Austral: todo lo de la isla. Solo se modela y se dibuja cuando estás en ella (region === 'austral'): en el Valle no cuesta nada.
// En el Valle este fichero solo dibuja el embarcadero con el transbordador (ValleyFerry).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { HOUSE, TILE } from '../game/constants';
import { BOOK1, CHAPTERS } from '../game/story/chapters';
import { inMap, idx } from '../game/worldGen';
import { ISLE, ISLE_DOCK, FOOT, KOALA_TREES, WILD_SLOTS, WILD, inland, onIsle, redness, seasonAt, valleyDock, wildAt } from '../game/austral';
import { onSierra } from '../game/sierra';
import { ISLE_CAST } from '../game/story/characters';
import { nodeAlive } from '../game/logic';
import { gatherNode, goAndDo, greetWild, openFerry } from '../game/actions';
import { me, npcPos, goal, company } from '../game/runtime';
import { serverNow } from '../game/time';
import { L } from '../game/lighting';
import { openDialogue, useDialogue, speech } from '../ui/DialogueModal';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { hash2, sm, vnoise } from './ground';
import { WATER_U, WATER_Y, shoreTexture, makeWaterMaterial } from './water';
import { windMaterial } from './wind';
import { applyCloudShade } from './clouds';
import { austral } from './australGeo';
import { plant, tintMaterial } from './plants';
import { LAMPMAT } from './nightmats';
import ContactShadow from './shadow';
import Avatar from './Avatar';
import Beast from './Beast';
import { Piece } from './Places';
import { usePlaces } from './placeGeo';
import { cheer, isNight, makeHappy, restClip } from '../game/beasts';
import { sfx } from '../game/audio';

const PI = Math.PI, COARSE = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const W = (u, v) => [ISLE.x0 + u, 0, ISLE.z0 + v];
const mid = ([u, v, w, d]) => W(u + w / 2, v + d / 2);
const can = () => useGame.getState().tool === 'interact';
const hand = (f) => ({
  onClick: (e) => { if (!can()) return; e.stopPropagation(); f(); },
  onPointerOver: () => { if (can()) document.body.style.cursor = 'pointer'; }, onPointerOut: () => { document.body.style.cursor = ''; },
});
/** Material de todo lo modelado: el color va en los vértices. */
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
const FLAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
const M = ({ k, args = [], mat = MAT, ...p }) => <mesh geometry={austral(k, ...args)} material={mat} castShadow receiveShadow {...p} />;

// ---------------------------------------------------------------- suelo y mar
const PAD = 8, SIZE = 48 + PAD * 2, RES = 3, N = SIZE * RES, OX = ISLE.x0 - PAD, OZ = ISLE.z0 - PAD;
const C = (h) => new THREE.Color(h);
const PAL = { // [seco, jugoso] por estación LOCAL: verano dorado, invierno verde (allí llueve en invierno)
  grass: [[C('#b9c46c'), C('#93b85c')], [C('#d6c472'), C('#b3b762')], [C('#cdbb6c'), C('#a9b061')], [C('#a5c468'), C('#83b257')]],
  red: [C('#cd7347'), C('#bc5f3b'), C('#e0985f')], sand: C('#f7e8c6'), wet: C('#dcc194'), path: C('#e2c795'), bark: C('#b08a5c'), bed: C('#d9cf9f'), reef: C('#4fa9a0'), deep: C('#2a7389'),
};
const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color();
/** Color de una casilla en un punto (el desierto rojo se funde por distancia, no por casilla). */
function tint(t, season, x, z, out) {
  const [dry, lush] = PAL.grass[season];
  if (t === TILE.SAND) return out.copy(PAL.sand).lerp(PAL.wet, sm(0.55, 0.8, vnoise(x * 0.7, z * 1.6)) * 0.3);
  if (t === TILE.PATH) return out.copy(PAL.path).lerp(PAL.red[0], redness(x, z) * 0.45).lerp(PAL.bark, sm(0.6, 0.85, vnoise(x * 2.1, z * 2.1)) * 0.25);
  if (t === TILE.WATER) return out.copy(PAL.wet);
  out.copy(dry).lerp(lush, sm(0.4, 0.72, vnoise(x * 0.14 + 3, z * 0.14)) * 0.9);
  if (t === TILE.FOREST) out.lerp(PAL.bark, 0.25 + 0.3 * sm(0.45, 0.75, vnoise(x * 1.1, z * 1.1))).multiplyScalar(0.93);
  const r = redness(x + (vnoise(x * 0.9, z * 0.9) - 0.5) * 2.2, z + (vnoise(x * 0.9 + 9, z * 0.9) - 0.5) * 2.2);
  if (r > 0) { cT.copy(PAL.red[0]).lerp(PAL.red[1], sm(0.45, 0.75, vnoise(x * 0.23, z * 0.23 + 5)) * 0.8).lerp(PAL.red[2], sm(0.55, 0.8, vnoise(x * 0.5 + 2, z * 0.32)) * 0.6); out.lerp(cT, r); }
  return out;
}
/** Altura y color del suelo de la isla. */
function ground(world, season, x, z, out) {
  const wx = x + (vnoise(x * 1.6, z * 1.6) - 0.5) * 0.5, wz = z + (vnoise(x * 1.6 + 40, z * 1.6 + 40) - 0.5) * 0.5;
  const d = inland(wx, wz), u = wx - 0.5, v = wz - 0.5, i = Math.floor(u), j = Math.floor(v), fx = sm(0.25, 0.75, u - i), fz = sm(0.25, 0.75, v - j);
  const T = (a, b) => (inMap(a, b) && a >= ISLE.x0 ? world.tiles[idx(a, b)] : TILE.WATER);
  const t = [T(i, j), T(i + 1, j), T(i, j + 1), T(i + 1, j + 1)];
  tint(t[0], season, x, z, cA); tint(t[1], season, x, z, cB); cA.lerp(cB, fx); out.copy(cA); tint(t[2], season, x, z, cA); tint(t[3], season, x, z, cB); cA.lerp(cB, fx); out.lerp(cA, fz);
  let h;
  if (d < 1.4) { // playa, laguna turquesa y talud del arrecife
    h = d > 0 ? -0.07 - 0.12 * (1 - Math.min(1, d / 1.1)) ** 2 : -0.19 - 0.13 * sm(0, -1, d) - 0.05 * sm(-2, -5, d) - 0.16 * sm(-5.2, -7.5, d + (vnoise(x * 0.4, z * 0.4) - 0.5) * 2.4);
    if (d < 0) { out.copy(PAL.bed).lerp(PAL.reef, sm(-0.6, -4, d) * 0.6).lerp(PAL.deep, sm(-5, -7.5, d)); if (d < -1.2 && d > -6) out.lerp(cT.set(vnoise(x * 0.8, z * 0.8) > 0.5 ? '#d98a8a' : '#7a6fae'), sm(0.62, 0.72, vnoise(x * 1.1 + 4, z * 1.1)) * 0.55); }
  } else {
    const H = (q) => (q === TILE.WATER ? -0.44 : q === TILE.SAND ? -0.06 : q === TILE.PATH ? -0.015 : 0), gx = sm(0, 1, u - i), gz = sm(0, 1, v - j);
    h = (H(t[0]) * (1 - gx) + H(t[1]) * gx) * (1 - gz) + (H(t[2]) * (1 - gx) + H(t[3]) * gx) * gz;
    if (h > -0.05) h += (vnoise(x * 0.35, z * 0.35) - 0.5) * 0.05;
  }
  out.offsetHSL(0, 0, (vnoise(x * 0.9, z * 0.9) - 0.5) * 0.05 + (hash2(Math.round(x * 6), Math.round(z * 6)) - 0.5) * 0.018);
  return h;
}

function buildLand(world, season) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N); g.rotateX(-PI / 2); g.translate(OX + SIZE / 2, 0, OZ + SIZE / 2);
  const P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color(), ao = new Float32Array(P.count);
  const stain = (cx, cz, r, s) => { for (let j = Math.max(0, Math.floor((cz - r - OZ) * RES)); j <= Math.min(N, Math.ceil((cz + r - OZ) * RES)); j++) for (let i = Math.max(0, Math.floor((cx - r - OX) * RES)); i <= Math.min(N, Math.ceil((cx + r - OX) * RES)); i++) { const d = Math.hypot(OX + i / RES - cx, OZ + j / RES - cz) / r; if (d < 1) ao[j * (N + 1) + i] = Math.max(ao[j * (N + 1) + i], s * (1 - sm(0.15, 1, d))); } };
  for (const n of world.nodes) if (n.far) { if (n.type === 'tree') stain(n.x + 0.5, n.z + 0.5, 1.3, 0.28); else if (n.type !== 'flower') stain(n.x + 0.5, n.z + 0.5, 0.7, 0.24); }
  for (const [u, v, w, d] of Object.values(FOOT)) for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) stain(ISLE.x0 + u + a + 0.5, ISLE.z0 + v + b + 0.5, 1.5, 0.34);
  for (let k = 0; k < P.count; k++) { const h = ground(world, season, P.getX(k), P.getZ(k), c); c.multiplyScalar(1 - ao[k]); P.setY(k, h); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const R = g.attributes.normal; // dunas dibujadas solo con la luz, como las lomas del Valle
  const F = (x, z) => (vnoise(x * 0.22, z * 0.22) - 0.5) * 1.5 + Math.sin(x * 1.5 + z * 0.9 + vnoise(x * 0.4, z * 0.4) * 6) * 0.05 * redness(x, z);
  for (let k = 0; k < P.count; k++) { if (P.getY(k) < -0.12) continue; const x = P.getX(k), z = P.getZ(k), dx = (F(x + 0.3, z) - F(x - 0.3, z)) / 0.6, dz = (F(x, z + 0.3) - F(x, z - 0.3)) / 0.6, l = Math.hypot(R.getX(k) - dx, R.getY(k), R.getZ(k) - dz); R.setXYZ(k, (R.getX(k) - dx) / l, R.getY(k) / l, (R.getZ(k) - dz) / l); }
  g.computeBoundingSphere();
  return g;
}

function Land({ world, season }) {
  const geo = useMemo(() => buildLand(world, season), [world, season]);
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useMemo(() => applyCloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), []);
  const own = useMemo(() => ({ uShore: { value: null }, uMap: { value: SIZE }, uN: { value: N }, uOrg: { value: new THREE.Vector2(OX, OZ) } }), []);
  const shore = useMemo(() => shoreTexture(geo, N), [geo]); own.uShore.value = shore;
  useEffect(() => () => shore.dispose(), [shore]);
  const sea = useMemo(() => makeWaterMaterial(COARSE, own), [own]);
  useEffect(() => () => { mat.dispose(); sea.dispose(); }, [mat, sea]);
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow raycast={() => null} />
      <mesh position={[ISLE.cx, -0.56, ISLE.cz]} rotation={[-PI / 2, 0, 0]} raycast={() => null}><planeGeometry args={[190, 190]} /><meshStandardMaterial color={PAL.deep} roughness={1} /></mesh>
      <mesh position={[ISLE.cx, WATER_Y, ISLE.cz]} rotation={[-PI / 2, 0, 0]} material={sea} receiveShadow raycast={() => null}><planeGeometry args={[190, 190]} /></mesh>
    </group>
  );
}

// ---------------------------------------------------------------- vegetación y recursos
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), tc = new THREE.Color();
const put = (set, i, x, y, z, s, ry, sy = s) => { q4.setFromEuler(eu.set(0, ry, 0)); set.setMatrixAt(i, m4.compose(p3.set(x, y, z), q4, s3.set(s, sy, s))); };
/** Una capa instanciada: list de {x, z, s, ry, sy?, c?} (s 0 = oculta). */
function Layer({ list, geo, mat, y = 0, pick, shadow = true }) {
  const plan = useMemo(() => makeChunks(list.map((o) => [o.x, o.z])), [list.length, list[0]?.x]); // el reparto no cambia al recolectar
  const set = useChunkSet(plan);
  useLayoutEffect(() => {
    list.forEach((o, i) => { put(set.current, i, o.x, o.s ? y : -5, o.z, o.s || 0.001, o.ry || 0, (o.sy || 1) * (o.s || 0.001)); set.current.setColorAt(i, tc.set(o.c || '#ffffff')); });
    set.current.instanceMatrix.needsUpdate = true; set.current.instanceColor.needsUpdate = true; set.current.refresh();
  }, [list, set, y]);
  return <ChunkLayer set={set} list={list} geo={geo} mat={mat} castShadow={shadow} receiveShadow onPick={pick ? (o) => gatherNode(o.n) : undefined} />;
}

const TONES = ['#ffffff', '#f3f7ea', '#fff6e6', '#eaf2e2'];
function Plants({ world, season }) {
  const nodes = useGame((s) => s.nodes);
  const soil = useGame((s) => s.soil);
  const decor = useGame((s) => s.decor);
  const tick = useGame((s) => Math.floor(s.now / 5000));
  const leafy = useMemo(() => windMaterial(0.02, { vertexColors: true, side: THREE.DoubleSide }), []), grassy = useMemo(() => windMaterial(0.25, { vertexColors: true, side: THREE.DoubleSide }), []);
  const reedy = useMemo(() => tintMaterial(windMaterial(0.16, { side: THREE.DoubleSide })), []), lily = useMemo(() => tintMaterial(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide })), []);
  const jewel = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15, emissive: '#5a4a6a', emissiveIntensity: 0.35, flatShading: true }), []);
  useEffect(() => () => [leafy, grassy, reedy, lily, jewel].forEach((m) => m.dispose()), [leafy, grassy, reedy, lily, jewel]);
  const far = useMemo(() => world.nodes.filter((n) => n.far), [world]);
  const L5 = useMemo(() => {
    const now = useGame.getState().now, o = { gum0: [], gum1: [], gum2: [], stump: [], tree: [], rock: [], crystal: [], flower: [], clay: [] };
    for (const n of far) {
      const on = nodeAlive(n, nodes, now), h = hash2(n.x, n.z), e = { n, x: n.x + 0.5, z: n.z + 0.5, ry: n.v * 6.28, c: TONES[Math.floor(h * 4)] };
      if (n.type === 'tree') { e.x += (h - 0.5) * 0.4; e.z += (hash2(n.z, n.x) - 0.5) * 0.4; const s = 0.82 + n.v * 0.42; o['gum' + Math.floor(hash2(n.x + 5, n.z) * 3)].push({ ...e, s: on ? s : 0, sy: 0.92 + h * 0.2 }); o.stump.push({ ...e, s: on ? 0 : 1 }); }
      else o[n.type].push({ ...e, s: on ? (n.type === 'flower' ? 1.05 : 1.1) * (0.85 + n.v * 0.35) : 0 });
    }
    return o;
  }, [far, nodes, tick]);
  // decoración sin interacción: matas secas, spinifex, árboles de hierba, juncos y nenúfares del billabong, coral
  const deco = useMemo(() => {
    const busy = new Set([...Object.keys(soil), ...Object.values(decor).filter(Boolean).map((d) => `${Math.floor(d.x)}_${Math.floor(d.z)}`), ...far.map((n) => `${n.x}_${n.z}`)]);
    const o = { tuft: [], spin: [], tree: [], reed: [], pad: [], lotus: [], coral: [] }, [dry, lush] = PAL.grass[season];
    const foot = Object.values(FOOT), built = (u, v) => foot.some(([a, b, w, d]) => u >= a - 0.4 && u < a + w + 0.4 && v >= b - 0.4 && v < b + d + 0.6);
    for (let v = 0; v < 48; v++) for (let u = 0; u < 48; u++) {
      const X = ISLE.x0 + u, Z = ISLE.z0 + v, t = world.tiles[idx(X, Z)], h = (k) => hash2(X * 7 + k, Z * 13 + k * 3);
      if (t === TILE.WATER) {
        const d = inland(X + 0.5, Z + 0.5);
        if (d > 6) { const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => world.tiles[idx(X + a, Z + b)] !== TILE.WATER); if (edge) for (let k = 0; k < 3; k++) o.reed.push({ x: X + h(k), z: Z + h(k + 5), s: 0.75 + h(k + 9) * 0.35, ry: h(k) * 6, c: '#8fa85a' }); else if (h(1) < 0.45) { o.pad.push({ x: X + 0.5, z: Z + 0.5, s: 0.3 + h(2) * 0.12, sy: 0.08, ry: h(3) * 6, c: '#7db661' }); if (h(4) < 0.55) o.lotus.push({ x: X + 0.55, z: Z + 0.45, s: 0.13, ry: h(6) * 6, c: '#f6a9c8' }); } }
        else if (d < -1.4 && d > -5.5 && h(1) < 0.3) o.coral.push({ x: X + h(2), z: Z + h(3), s: 0.9 + h(4) * 0.7, ry: h(5) * 6, c: ['#ff9a8a', '#f7b2d0', '#c9a6f0', '#ffd08a'][Math.floor(h(6) * 4)] });
        continue;
      }
      if (t === TILE.PATH || t === TILE.SAND || built(u, v) || busy.has(`${X}_${Z}`)) continue;
      const red = redness(X + 0.5, Z + 0.5);
      if (red > 0.5) { if (h(1) < 0.42) for (let k = 0; k < (h(2) < 0.35 ? 2 : 1); k++) o.spin.push({ x: X + 0.15 + h(k + 3) * 0.7, z: Z + 0.15 + h(k + 7) * 0.7, s: 0.8 + h(k + 5) * 0.75, ry: h(k) * 6, c: ['#cfc07a', '#b9b56c', '#dccb86'][k + (h(8) < 0.4 ? 1 : 0)] }); continue; }
      const m = t === TILE.FOREST ? 2 : 4;
      for (let k = 0; k < m; k++) { tc.copy(dry).lerp(lush, sm(0.4, 0.72, vnoise(X * 0.14 + 3, Z * 0.14))).multiplyScalar(0.94 + h(k) * 0.2); o.tuft.push({ x: X + (k % 2) * 0.5 + h(k + 2) * 0.5, z: Z + (k > 1 ? 0.5 : 0) + h(k + 6) * 0.5, s: 0.62 + h(k + 4) * 0.5, ry: h(k + 1) * 6, c: '#' + tc.getHexString() }); }
      if (t === TILE.GRASS && h(9) < 0.022) o.tree.push({ x: X + 0.5, z: Z + 0.5, s: 0.85 + h(3) * 0.3, ry: h(2) * 6 });
    }
    return o;
  }, [world, far, season, soil, decor]);
  return (
    <group>
      {[0, 1, 2].map((i) => <Layer key={i} list={L5['gum' + i]} geo={austral('gum', i + 1)} mat={leafy} pick />)}
      <Layer list={L5.stump} geo={austral('stump')} mat={MAT} />
      <Layer list={L5.flower} geo={austral('wattle')} mat={leafy} pick />
      <Layer list={L5.rock} geo={austral('redrock')} mat={FLAT} pick />
      <Layer list={L5.crystal} geo={austral('opal')} mat={jewel} pick />
      <Layer list={L5.clay} geo={austral('shells')} mat={MAT} pick />
      <Layer key={'t' + deco.tuft.length} list={deco.tuft} geo={austral('tussock', 8, 1)} mat={grassy} shadow={false} />
      <Layer key={'s' + deco.spin.length} list={deco.spin} geo={austral('tussock', 20, 3)} mat={grassy} />
      <Layer key={'g' + deco.tree.length} list={deco.tree} geo={austral('grasstree')} mat={leafy} />
      <Layer list={deco.reed} geo={plant('reed')} mat={reedy} y={-0.1} />
      <Layer list={deco.pad} geo={plant('lily')} mat={lily} y={-0.245} shadow={false} />
      <Layer list={deco.lotus} geo={plant('lotus')} mat={lily} y={-0.23} shadow={false} />
      <Layer list={deco.coral} geo={austral('coral')} mat={MAT} y={-0.37} shadow={false} />
    </group>
  );
}

// ---------------------------------------------------------------- construcciones
const rockCol = { dawn: C('#eea595'), noon: C('#cf7a4c'), dusk: C('#d4583a'), night: C('#75586c') };
function Rock() {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), []), leafMat = useMemo(() => windMaterial(0.02, { vertexColors: true, side: THREE.DoubleSide }), []);
  useFrame(() => { // rosa al amanecer, naranja a mediodía, brasa al caer el sol
    const h = L.hour; tc.copy(rockCol.night);
    if (h >= 5 && h < 9) tc.lerp(rockCol.dawn, sm(5, 6.5, h)).lerp(rockCol.noon, sm(7, 9, h)); else if (h >= 9 && h < 21.5) tc.copy(rockCol.noon).lerp(rockCol.dusk, sm(15.5, 18.5, h)).lerp(rockCol.night, sm(19.5, 21.5, h));
    mat.color.copy(tc); mat.emissive.copy(tc).multiplyScalar(0.16 * sm(16, 18.5, h) * (1 - sm(19, 21, h)));
  });
  return usePlaces() && <group position={mid(FOOT.rock)}><Piece k="roca" mat={mat} /><Piece k="roca.pie" mat={leafMat} cast={false} /></group>;
}
function Lamp({ p, r = 0.09 }) { return <mesh position={p}><sphereGeometry args={[r, 10, 8]} /><primitive object={LAMPMAT} attach="material" /></mesh>; }
function Smoke({ p }) {
  const g = useRef(); useFrame((s) => { g.current?.children.forEach((m, i) => { const k = (s.clock.elapsedTime * 0.35 + i / 4) % 1; m.position.set(Math.sin(k * 5 + i) * 0.08, k * 1.3, 0); m.scale.setScalar(0.05 + k * 0.13); m.material.opacity = 0.35 * (1 - k); }); });
  return <group ref={g} position={p}>{[0, 1, 2, 3].map((i) => <mesh key={i}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#fff8ee" transparent depthWrite={false} /></mesh>)}</group>;
}
function Places() {
  const rotor = useRef(); useFrame((s, dt) => { if (rotor.current) rotor.current.rotation.z += dt * (L.weather === 'storm' ? 6 : 1.7); });
  const found = useGame((s) => s.couple?.discovered) || {}, pois = useGame((s) => s.world?.pois) || [];
  const at = (id) => { const p = pois.find((o) => o.id === id); return p ? [p.x, 0, p.z] : [0, -9, 0]; };
  return (
    <group>
      <group position={mid(FOOT.refuge)}><M k="refuge" /><Lamp p={[-0.35, 1.3, 1.15]} /></group>
      <group position={mid(FOOT.hut)}><M k="hut" /><Lamp p={[-0.8, 1.72, 1.12]} /><Lamp p={[0.8, 1.72, 1.12]} /><Smoke p={[-0.75, 1.15, 0.94]} /></group>
      <Rock />
      <group position={mid(FOOT.pump)} rotation={[0, 0.5, 0]}><M k="pump" /><group ref={rotor} position={[0, 3.25, 0.16]}><M k="rotor" /></group></group>
      <group position={at('aus_stars')} rotation={[0, 0.2, 0]}><M k="stars" /><Lamp p={[-1.05, 0.36, 0.45]} /></group>
      <group position={at('aus_sign')} rotation={[0, 0.75, 0]}><M k="sign" /><ContactShadow w={0.7} d={0.7} /></group>
      {[[39.6, 9.2, 0.4], [33.4, 8.2, 2.6], [40.4, 13.6, 5.4], [43.3, 19.5, 0.2], [30.5, 6.4, 3.4]].map(([u, v, r], i) => <M key={i} k="palm" mat={MAT} position={W(u, v)} rotation={[0, r, 0]} scale={0.95 + (i % 3) * 0.12} />)}
      {KOALA_TREES.map(([u, v], i) => <M key={'k' + i} k="gum" args={[4 + i]} position={W(u + 0.5, v + 0.5)} scale={1.3} />)}
      {pois.filter((p) => p.isle && !found[p.id]).map((p) => <Html key={p.id} position={[p.x, 2.4, p.z]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div className="gift-tag">❔</div></Html>)}
    </group>
  );
}

// ---------------------------------------------------------------- transbordador
/** Embarcadero con el barco amarrado, que cabecea. turn = giro para que las tablas entren en el agua. */
function Dock({ x, z, turn, label }) {
  const boat = useRef(); useFrame((s) => { if (!boat.current) return; const t = s.clock.elapsedTime; boat.current.position.y = -0.1 + Math.sin(t * 0.9) * 0.045; boat.current.rotation.x = Math.sin(t * 0.7) * 0.02; boat.current.rotation.z = Math.sin(t * 0.55) * 0.012; });
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]} {...hand(openFerry)}>
      <M k="dock" /><Lamp p={[-0.1, 1.56, 1.15]} r={0.1} />
      <group ref={boat} position={[4.3, 0, 2.1]} scale={0.92}><M k="ferry" /></group>
      <Html position={[0.2, 2.3, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag">⛴️{label ? ` ${label}` : ''}</div></Html>
    </group>
  );
}
/** El del Valle: en la orilla oeste de la bahía del sur. Además anota en qué región estás (store.region). */
export function ValleyFerry() {
  const world = useGame((s) => s.world);
  const d = useMemo(() => valleyDock(world), [world]);
  useFrame(() => { const r = onIsle(me.x) ? 'austral' : onSierra(me.x, me.z) ? 'sierra' : 'valley'; if (useGame.getState().region !== r) useGame.setState({ region: r, hover: null }); });
  const ch = useGame((s) => s.couple?.story?.chapter || 1);
  return (<>
    {d && <Dock x={d.x} z={d.z} turn={0} />}
    {d && ch > BOOK1 && ch <= CHAPTERS.length && <group position={[d.x + 1.1, 0.1, d.z + 0.35]} rotation={[0, 0.8, 0]}><M k="suitcase" /></group>}
    {ch > CHAPTERS.length && <group position={[HOUSE.x + HOUSE.w / 2 + 1.35, 0, HOUSE.z + HOUSE.d + 0.45]} rotation={[0, 0.25, 0]}><ContactShadow w={1.1} d={0.8} /><M k="suitcase" args={[1]} /></group>}
  </>);
}
/** Mañana, la cría que se salva en el capítulo «Un animal con prisa»: da saltitos junto al refugio. */
function Joey() {
  const g = useRef(), on = useGame((s) => !!s.couple?.story?.claimed?.d5), o = useRef({}).current;
  useFrame((s) => {
    if (!g.current) return;
    const t = s.clock.elapsedTime, c = (t % 14) / 14; o.phase = undefined;
    if (cheer.joey > performance.now()) o.clip = 'happy'; else if (c < 0.3) { o.clip = 'walk'; o.phase = (t * 1.5) % 1; } else o.clip = c < 0.55 ? 'idle' : c < 0.75 ? 'scratch' : 'eat';
    g.current.position.y = o.clip === 'walk' ? air(o.phase) * 0.3 : 0; if (o.clip === 'walk') g.current.rotation.y += 0.012;
  });
  return on ? <group position={W(23.3, 15.6)} scale={0.5} {...hand(() => { sfx('love'); makeHappy('joey', 1900); })}><ContactShadow w={0.7} d={0.8} /><group ref={g}><Beast kind="kangaroo" getState={() => o} /></group><mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group> : null;
}

// ---------------------------------------------------------------- fauna
/** Altura del salto (0–1) en la fase f: primero toma impulso y al final amortigua, como en la animación `walk` del canguro. */
const air = (f) => (f < 0.16 || f > 0.88 ? 0 : Math.sin(((f - 0.16) / 0.72) * PI));
const HOP = { kangaroo: 1.5, quokka: 0.55 }, JUMP = { kangaroo: 0.42, quokka: 0.14 };
function Animal({ i }) {
  const s = WILD_SLOTS[i], g = useRef(), tag = useRef(), o = useRef({}).current, st = useRef({ clip: 'idle', look: 0 }).current, k0 = s.small ? 0.62 : 1;
  const day = useGame((q) => q.couple?.wild?.[s.sp]?.day);
  useFrame((_, dt) => {
    if (!g.current) return;
    const p = wildAt(i, serverNow(), o), G = g.current, happy = cheer['w' + i] > performance.now(), d = Math.hypot(me.x - p.x, me.z - p.z);
    const turn = (r, v) => { let e = r - G.rotation.y; e -= 2 * PI * Math.round(e / (2 * PI)); G.rotation.y += e * Math.min(1, dt * v); return e; };
    st.phase = undefined; st.speed = 1;
    if (s.sp === 'koala') { G.position.set(p.x + 0.21, 0.86, p.z + 0.21); G.rotation.y = p.rot; }
    else {
      const hop = HOP[s.sp], f = hop ? (p.k / hop) % 1 : 0;
      if (p.moving) turn(p.rot, 9);
      if (p.moving && hop) st.phase = f;
      G.position.set(p.x, p.moving && hop ? air(f) * JUMP[s.sp] : 0, p.z);
    }
    st.clip = p.moving ? 'walk' : happy ? 'happy' : restClip(s.sp, 'w' + i, p.n, s.sp !== 'koala' && isNight(L.hour));
    if (!p.moving && !happy && d < 3.2 && st.clip !== 'sleep') st.clip = 'idle'; // se queda quieto y os mira
    let look = Math.atan2(me.x - p.x, me.z - p.z) - G.rotation.y; look -= 2 * PI * Math.round(look / (2 * PI));
    if (st.clip === 'idle' && d < 3.2 && Math.abs(look) > 1.1 && s.sp !== 'koala') turn(G.rotation.y + look, 2.5);
    st.look = d < 6 && st.clip === 'idle' && Math.abs(look) < 2 ? Math.max(-0.9, Math.min(0.9, look)) : 0;
    if (tag.current) { const on = d < 5 ? '' : 'none'; if (tag.current.style.display !== on) tag.current.style.display = on; }
  });
  const greeted = day === new Date(serverNow()).toISOString().slice(0, 10);
  return (
    <group ref={g} scale={s.sp === 'koala' ? 1.25 : k0} {...hand(() => greetWild(i, s.sp))}>
      {s.sp !== 'koala' && <ContactShadow w={0.7} d={0.9} />}
      <Beast kind={s.sp} getState={() => st} seed={i * 3 + 1} />
      <mesh position={[0, 0.5, 0]}><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Html position={[0, (s.sp === 'kangaroo' ? 1.75 : 0.9) + (s.sp === 'koala' ? 0.1 : 0), 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div ref={tag} className="boat-tag" style={{ display: 'none' }}>{greeted ? '💗' : '👋'} {WILD[s.sp].name}</div></Html>
    </group>
  );
}

// ---------------------------------------------------------------- vecinos de la isla
function Islander({ c }) {
  const g = useRef(), tag = useRef(), goalEl = useRef(), st = useRef({ talk: false }).current;
  useFrame(() => {
    if (!g.current) return;
    const spot = (L.hour >= 19 || L.hour < 6) && c.stops.night ? c.stops.night : c.stops.work, talking = useDialogue.getState().npc === c.id;
    const np = npcPos[c.id] || (npcPos[c.id] = {}); np.x = spot.x; np.z = spot.z; np.hidden = false;
    g.current.position.set(spot.x, 0, spot.z);
    const d = Math.hypot(me.x - spot.x, me.z - spot.z);
    g.current.rotation.y = talking || d < 2.6 ? Math.atan2(me.x - spot.x, me.z - spot.z) : spot.rot || 0;
    st.talk = talking && performance.now() < speech.until;
    if (tag.current) { const on = d < 6 || goal.npc === c.id ? 'flex' : 'none'; if (tag.current.style.display !== on) tag.current.style.display = on; }
    if (goalEl.current) goalEl.current.style.display = goal.npc === c.id ? 'inline' : 'none';
  });
  const talk = () => { const p = npcPos[c.id]; goAndDo(p.x, p.z, () => openDialogue(c.id), 2.0); };
  return (
    <group ref={g} {...hand(talk)}>
      <ContactShadow w={0.8} d={0.8} k={1.3} />
      <Avatar avatar={c.look} kit={c.id} getAnim={() => (company.back?.npc === c.id && performance.now() < company.back.until ? company.back.anim : 'idle')} getTalk={() => st.talk} />
      <mesh position={[0, 0.95, 0]}><cylinderGeometry args={[0.6, 0.6, 2, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Html position={[0, 2.2, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div ref={tag} style={{ display: 'none', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}><span className="boat-tag">{c.name}</span><span ref={goalEl} className="goal-tag" style={{ display: 'none' }}>📍</span></div></Html>
    </group>
  );
}

function Island() {
  const world = useGame((s) => s.world);
  const season = seasonAt(useGame((s) => s.env.season), ISLE.x0);
  useFrame((s) => { WATER_U.uTime.value = s.clock.elapsedTime; });
  return (
    <group>
      <Land world={world} season={season} />
      <Plants world={world} season={season} />
      <Places />
      <Joey />
      <Dock x={ISLE_DOCK.x} z={ISLE_DOCK.z} turn={PI} />
      {WILD_SLOTS.map((_, i) => <Animal key={i} i={i} />)}
      {ISLE_CAST.map((c) => <Islander key={c.id} c={c} />)}
    </group>
  );
}
export default function Austral() {
  const here = useGame((s) => s.region === 'austral');
  const own = useGame((s) => s.world?.pois.some((p) => p.isle));
  return (<><ValleyFerry />{here && own && <Island />}</>);
}
