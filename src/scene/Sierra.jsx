// La Sierra (tools/blender/sierra.py; el segundo tramo, en SierraLake.jsx): solo se dibuja cuando estás en ella (region === 'sierra'). En el Valle este fichero solo pone el peñasco del paso.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { BRIDGE_FIX, CHUNKS, CHUNKS2, EDEL, LADDERS, LAKE_X, LAMPS, SIERRA, SPOT, TREES, groundY, progress, sierraWoods, valleyPass } from '../game/sierra';
import { nodeAlive } from '../game/logic';
import { enterCave, fixBridge, gatherNode, openTrunk, pickEdel, takeLamp, useLadder, usePass } from '../game/actions';
import { mulberry32 } from '../game/rng';
import { me } from '../game/runtime';
import { ALPINE, WILD, alpineGround, alpineStone, growWild, setAlpine, wildMaterial, wildSpots } from './alpine';
import { place, usePlaces } from './placeGeo';
import { M, Tag, Touch, hand, none } from './sierraBits';
import SierraLake from './SierraLake';
import { flora, useFlora } from './flora';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { plant, tintMaterial } from './plants';
import { windMaterial } from './wind';
import { applySnow } from './snow';
import { LAMPMAT } from './nightmats';
import { calmMat, fallMat, foamMat, riverMat } from './Valley';
import { t } from '../i18n';

const AT = [SIERRA.x0, 0, SIERRA.z0];
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
/** Tonos del segundo tramo: a alerce (dorado, más verde en primavera), p pino oscuro, v pino verde, r pizarra, m mata de orilla. */
const TONE = { a: ['#c9b545', '#d99f35', '#e2922a', '#bd8a48'], p: ['#4c7d5b', '#467358', '#41694f', '#456d5c'], r: Array(4).fill('#8793a0'), m: ['#a3b45c', '#a9ad58', '#c29a48', '#9a9464'] };
const SLATE = '#7596cc'; // la pizarra que se recoge, más azul: así se distingue de las piedras de adorno
const NONE = new Set();
function Kind({ kind, list, season, mat, shadow, size, gone = NONE, stumps = false }) {
  const plan = useMemo(() => makeChunks(list.map((o) => [o.x, o.z]), size), [list, size]), set = useChunkSet(plan);
  const pine = kind.startsWith('pino'), rock = kind.startsWith('roca'), bush = kind.startsWith('mata'), geo = flora(kind, season);
  const cut = list.filter((o) => gone.has(o.n?.key) !== stumps).map((o) => o.n?.key).join(); // solo se rehace si cambia lo recogido de esta capa
  useLayoutEffect(() => {
    const r = mulberry32(7), A = ALPINE[season], tints = pine ? A.pine : bush ? A.bush : A.leaf;
    list.forEach((o, i) => {
      const k = o.s * (rock ? 0.6 : bush ? 0.32 : 1), v = r(), hide = gone.has(o.n?.key) !== stumps; // recogido: escala casi cero hasta que vuelve
      set.current.setMatrixAt(i, m4.compose(p3.set(o.x, o.y, o.z), q4.setFromAxisAngle(UP, o.ry), hide ? s3.setScalar(0.001) : s3.set(k, k * (0.9 + v * 0.2), k)));
      set.current.setColorAt(i, TONE[o.tone] ? col.set(o.n?.type === 'slate' ? SLATE : TONE[o.tone][season]).offsetHSL(0, 0, (v - 0.5) * 0.07) : rock ? col.set(A.rock) : col.set(bush && !o.n && o.y > 13 && season !== 3 ? '#8fae9e' : tints[(v * (bush && o.n && season % 3 === 0 ? 2 : 3)) | 0]).offsetHSL(0, 0, ((v * 7) % 1 - 0.5) * 0.06));
    });
    set.current.instanceMatrix.needsUpdate = true; set.current.instanceColor.needsUpdate = true; set.current.refresh();
    if (stumps) set.current.meshes.forEach((m, c) => { if (m) m.visible = plan.inv[c].some((i) => gone.has(list[i].n.key)); }); // un tocón que no se ve no se dibuja
  }, [list, set, season, kind, pine, rock, bush, geo, cut]);
  return <ChunkLayer set={set} list={list} geo={geo} mat={mat} castShadow={shadow} receiveShadow onPick={!stumps && !bush && list.some((o) => o.n) ? (o) => gatherNode(o.n) : undefined} canPick={(o) => !!o.n} />;
}
/** Zona de toque de las matas de brezo: una bola algo mayor que cada mata, sin dibujar (sin coste) y solo mientras se puede recoger. */
const TOUCH = new THREE.SphereGeometry(0.44, 8, 6).translate(0, 0.2, 0), touchMat = new THREE.MeshBasicMaterial();
function HeatherTouch({ list, gone }) {
  const plan = useMemo(() => makeChunks(list.map((o) => [o.x, o.z])), [list]), set = useChunkSet(plan);
  useLayoutEffect(() => {
    list.forEach((o, i) => { const k = Math.max(1, o.s); set.current.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(o.x, gone.has(o.n.key) ? -50 : o.y, o.z)); });
    set.current.instanceMatrix.needsUpdate = true; set.current.refresh();
  }, [list, set, gone]);
  return <ChunkLayer set={set} list={list} geo={TOUCH} mat={touchMat} visible={false} onPick={(o) => gatherNode(o.n)} />;
}
function Trees() {
  const season = useGame((s) => s.env.season); useFlora();
  const mat = useMemo(() => tintMaterial(applySnow(windMaterial(0.02, { vertexColors: true, side: THREE.DoubleSide }, true), { lo: 0.4, hi: 0.75 })), []);
  const tiles = useGame((s) => s.world.tiles), nodes = useGame((s) => s.nodes), tick = useGame((s) => Math.floor(s.now / 5000));
  const all = useMemo(() => { const w = sierraWoods(tiles); return TREES.map((o, i) => ({ ...o, n: w.get(i) })); }, [tiles]);
  const by = useMemo(() => { const o = {}; for (const q of all) (o[`${q.kind} ${q.out} ${q.x > LAKE_X - 7.5}`] ||= []).push(q); return Object.entries(o); }, [all]);
  const felled = useMemo(() => all.filter((o) => o.n && !/^(roca|mata)/.test(o.kind)), [all]), heath = useMemo(() => all.filter((o) => o.n?.type === 'heather'), [all]);
  const gone = useMemo(() => { const now = useGame.getState().now; return new Set(all.filter((o) => o.n && nodes[o.n.key] && !nodeAlive(o.n, nodes, now)).map((o) => o.n.key)); }, [all, nodes, tick]);
  return [<HeatherTouch key="brezo" list={heath} gone={gone} />, <Kind key="tocones" kind="tocon" list={felled} season={season} mat={mat} gone={gone} stumps />, ...by.map(([k, l]) => <Kind key={k} kind={k.split(' ')[0]} list={l} season={season} mat={mat} shadow={!l[0].out} size={l[0].out && k.endsWith('true') ? 20 : 10} gone={gone} />)];
}

/** Florecillas del prado, por especie (alpine.js dice dónde y de qué color). */
function WildKind({ kind, list, season, mat }) {
  const plan = useMemo(() => makeChunks(list.map((o) => [o[0], o[2]]), 20), [list]), set = useChunkSet(plan);
  useLayoutEffect(() => {
    const { share, [kind]: tints } = WILD[season];
    list.forEach(([x, y, z, r], i) => {
      set.current.setMatrixAt(i, m4.compose(p3.set(x, y, z), q4.setFromAxisAngle(UP, r * 40), s3.setScalar((r * 97) % 1 < share ? 0.8 + r * 0.5 : 0.001)));
      set.current.setColorAt(i, col.set(tints[(r * 5) | 0]));
    });
    set.current.instanceMatrix.needsUpdate = true; set.current.instanceColor.needsUpdate = true; set.current.refresh();
  }, [list, set, season, kind]);
  return <ChunkLayer set={set} list={list} geo={plant('single', kind)} mat={mat} />;
}
function Wild() {
  const g = useRef(), season = useGame((s) => s.env.season), tiles = useGame((s) => s.world.tiles), mat = useMemo(wildMaterial, []);
  const by = useMemo(() => Object.entries(wildSpots(CHUNKS.map((k) => place(k, 'sierra')).concat(CHUNKS2.filter((k) => k !== 'p0x0').map((k) => place(k, 'sierra2'))), place('p0x0', 'sierra2'), tiles)).filter(([, l]) => l.length), [tiles]);
  useFrame((s) => { if (g.current) g.current.visible = growWild(s.camera.zoom); });
  return WILD[season] && <group ref={g}>{by.map(([k, l]) => <WildKind key={k} kind={k} list={l} season={season} mat={mat} />)}</group>;
}

/** Flor de nieve: seis pétalos blancos y botón dorado. */
const petals = (() => { const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 0.1 + 0.16 * Math.abs(Math.cos(a * 3)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2); })();
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dfe9ff', emissiveIntensity: 0.35, roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: '#f4c95d', roughness: 0.7 }), stem = new THREE.MeshStandardMaterial({ color: '#5f8c4a', roughness: 1 });
function Edel({ i }) {
  const p = EDEL[i], y = groundY(p.x, p.z), g = useRef(); useFrame((s) => { if (g.current) g.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.3 + i) * 0.1; });
  return (
    <group position={[p.x, y, p.z]} {...hand(() => pickEdel(i))}>
      <group ref={g}>
        <mesh position={[0, 0.16, 0]} material={stem}><cylinderGeometry args={[0.018, 0.025, 0.34, 5]} /></mesh>
        <mesh position={[0, 0.33, 0]} geometry={petals} material={white} castShadow /><mesh position={[0, 0.39, 0]} material={gold}><sphereGeometry args={[0.07, 8, 6]} /></mesh>
      </group>
      <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.55, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

/** Peñasco con túnel que une el Valle y la Sierra: pardo y verde en el Valle, de granito dentro de la Sierra. */
function Pass({ x, z, turn = 0, label, mat = riverMat }) {
  usePlaces('paso');
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]} {...hand(usePass)}>
      <mesh geometry={place('paso', 'paso') || undefined} material={mat} castShadow receiveShadow />
      {[-2.3, 2.3].map((a) => <mesh key={a} position={[a, 1.58, 1]} material={LAMPMAT}><boxGeometry args={[0.18, 0.24, 0.18]} /></mesh>)}
      <Html position={[0, 3.5, 0.8]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag">⛰️ {label}</div></Html>
    </group>
  );
}

function Mountain() {
  const ok = usePlaces('sierra'), ok2 = usePlaces('sierra2'), couple = useGame((s) => s.couple), pois = useGame((s) => s.world?.pois) || [];
  const pr = progress(couple), found = couple?.discovered || {};
  const season = useGame((s) => s.env.season); useLayoutEffect(() => setAlpine(season), [season]);
  if (!ok || !ok2) return null;
  const B = SPOT.bridgeE;
  return (
    <group>
      <group position={AT}>
        {CHUNKS.map((k) => <M key={k} k={k} mat={alpineGround} cast={k[0] === 's'} />)}
        <M k="agua" mat={calmMat} cast={false} /><M k="salto" mat={fallMat} cast={false} /><M k="espuma" mat={foamMat} cast={false} />
        <M k={pr.bridge ? 'puente' : 'roto'} /><M k="cuevas" mat={alpineStone} /><M k="refugio" mat={alpineStone} /><M k="baul" />
        {!pr.lamp && <M k="farol" mat={alpineStone} />}
        {LADDERS.map((_, i) => <group key={i}><M k={`estaca${i}`} />{pr.l[i] && <M k={`escala${i}`} />}</group>)}
      </group>
      {LAMPS.map((p, i) => <mesh key={i} position={p} material={LAMPMAT} raycast={none}><boxGeometry args={[0.18, 0.24, 0.18]} /></mesh>)}
      <SierraLake />
      <Trees /><Wild />
      {EDEL.map((_, i) => !pr.fl[i] && <Edel key={i} i={i} />)}
      <Pass x={SPOT.gate.x - 1.6} z={SPOT.gate.z} turn={Math.PI / 2} label={t("El Valle")} mat={alpineStone} />
      {!pr.bridge && <><Touch p={[B.x - 1, 6.9, B.z]} s={[3, 2.4, 3]} f={fixBridge} /><Tag p={[B.x, 8.9, B.z]} near={9}>🔨 🪵 {BRIDGE_FIX.wood} · 🧶 {BRIDGE_FIX.cloth}</Tag></>}
      <Touch p={[SPOT.chest.x, 9.5, SPOT.chest.z - 1.6]} s={[1.3, 1.2, 1]} f={openTrunk} />{!pr.rope && <Tag p={[SPOT.chest.x, 10.8, SPOT.chest.z - 1.6]}>❔</Tag>}
      {!pr.lamp && <><Touch p={[SPOT.lamp.x, 14.4, SPOT.lamp.z - 1.2]} s={[1.3, 1.5, 1.3]} f={takeLamp} /><Tag p={[SPOT.lamp.x, 15.7, SPOT.lamp.z - 1.2]}>🏮</Tag></>}
      {['caveE', 'caveW'].map((k) => { const p = SPOT[k], y = groundY(p.x, p.z); return <group key={k}><Touch p={[p.x, y + 1.1, p.z - 1.6]} s={[3, 2.2, 1.6]} f={() => enterCave(k)} /><Tag p={[p.x, y + 3.4, p.z - 1]}>{pr.lamp ? '🏮' : '🕯️ ❔'}</Tag></group>; })}
      {LADDERS.map((l, i) => {
        const y0 = groundY(l.x, l.z[0]), y3 = groundY(l.x, l.z[3]);
        return <group key={i}>{[0, 2].map((k) => { const a = groundY(l.x, l.z[k]), b = groundY(l.x, l.z[k + 1]); return <Touch key={k} p={[l.x, (a + b) / 2 + 0.3, (l.z[k] + l.z[k + 1]) / 2]} s={[1.3, b - a + 1.2, Math.abs(l.z[k] - l.z[k + 1]) + 0.8]} f={() => useLadder(i)} />; })}
          <Tag p={[l.x, y3 + 1.6, l.z[3]]} near={5}>🪢</Tag>{pr.l[i] && <Tag p={[l.x, y0 + 2, l.z[0]]} near={5}>🪜</Tag>}</group>;
      })}
      {pois.filter((p) => p.sierra && !found[p.id]).map((p) => <Html key={p.id} position={[p.x, groundY(p.x, p.z) + 2.4, p.z]} center style={{ pointerEvents: 'none' }} zIndexRange={[3, 0]}><div className="gift-tag">❔</div></Html>)}
    </group>
  );
}

/** Al acercarse al paso se va descargando la montaña, para que al cruzar ya esté. */
function Preload() { usePlaces('sierra'); usePlaces('sierra2'); return null; }
function Door({ v }) {
  const [near, set] = useState(false);
  useFrame(() => { if (!near && Math.hypot(me.x - v.x, me.z - v.z) < 14) set(true); });
  return <><Pass x={v.x} z={0.7} label={t("La Sierra")} />{near && <Preload />}</>;
}

export default function Sierra() {
  const here = useGame((s) => s.region === 'sierra'), world = useGame((s) => s.world);
  const v = useMemo(() => valleyPass(world), [world]);
  return here ? <Mountain /> : v && <Door v={v} />;
}
