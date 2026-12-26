// La Sierra (tools/blender/sierra.py): solo se dibuja cuando estás en ella (region === 'sierra'). En el Valle este fichero solo pone el peñasco del paso.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { BRIDGE_FIX, CHUNKS, EDEL, LADDERS, LAMPS, SIERRA, SPOT, TREES, groundY, progress, valleyPass } from '../game/sierra';
import { enterCave, fixBridge, openTrunk, pickEdel, takeLamp, useLadder, usePass } from '../game/actions';
import { mulberry32 } from '../game/rng';
import { me } from '../game/runtime';
import { place, usePlaces } from './placeGeo';
import { flora, useFlora } from './flora';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { tintMaterial } from './plants';
import { windMaterial } from './wind';
import { applySnow } from './snow';
import { LAMPMAT } from './nightmats';
import { calmMat, fallMat, foamMat, riverMat } from './Valley';
import { PINE } from './Nature';
import { SEASON_COLORS } from '../game/lighting';
import { t } from '../i18n';

const none = () => null, AT = [SIERRA.x0, 0, SIERRA.z0];
const can = () => useGame.getState().tool === 'interact';
const hand = (f) => ({
  onClick: (e) => { if (!can()) return; e.stopPropagation(); f(); },
  onPointerOver: (e) => { if (can()) { e.stopPropagation(); document.body.style.cursor = 'pointer'; } },
  onPointerOut: () => { document.body.style.cursor = ''; },
});
const M = ({ k, mat = riverMat, cast = true, file = 'sierra' }) => { const g = place(k, file); return g && <mesh geometry={g} material={mat} castShadow={cast} receiveShadow raycast={none} />; };
/** Zona invisible que se puede tocar. */
const Touch = ({ p, s, f }) => <mesh position={p} {...hand(f)}><boxGeometry args={s} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>;
/** Cartel que solo se ve de cerca. */
function Tag({ p, near = 7, children }) {
  const el = useRef();
  useFrame(() => { if (!el.current) return; const on = Math.hypot(me.x - p[0], me.z - p[2]) < near ? '' : 'none'; if (el.current.style.display !== on) el.current.style.display = on; });
  return <Html position={p} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div ref={el} className="boat-tag" style={{ display: 'none', whiteSpace: 'nowrap' }}>{children}</div></Html>;
}

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
function Kind({ kind, list, season, mat, shadow }) {
  const plan = useMemo(() => makeChunks(list.map((o) => [o.x, o.z])), [list]), set = useChunkSet(plan);
  const pine = kind.startsWith('pino'), rock = kind.startsWith('roca'), geo = flora(kind, season);
  useLayoutEffect(() => {
    const r = mulberry32(7);
    list.forEach((o, i) => {
      const k = o.s * (rock ? 0.6 : kind.startsWith('mata') ? 0.42 : 1), v = r();
      set.current.setMatrixAt(i, m4.compose(p3.set(o.x, o.y, o.z), q4.setFromAxisAngle(UP, o.ry), s3.set(k, k * (0.9 + v * 0.2), k)));
      set.current.setColorAt(i, rock ? col.set('#b3a392') : pine ? col.set(PINE[season]).offsetHSL(0, 0, (v - 0.5) * 0.06) : col.set(SEASON_COLORS.leaves[season][(v * 3) | 0]));
    });
    set.current.instanceMatrix.needsUpdate = true; set.current.instanceColor.needsUpdate = true; set.current.refresh();
  }, [list, set, season, kind, pine, rock, geo]);
  return <ChunkLayer set={set} list={list} geo={geo} mat={mat} castShadow={shadow} receiveShadow />;
}
function Trees() {
  const season = useGame((s) => s.env.season); useFlora();
  const mat = useMemo(() => tintMaterial(applySnow(windMaterial(0.02, { vertexColors: true, side: THREE.DoubleSide }), { lo: 0.4, hi: 0.75 })), []);
  const by = useMemo(() => { const o = {}; for (const q of TREES) (o[`${q.kind} ${q.out}`] ||= []).push(q); return Object.entries(o); }, []);
  return by.map(([k, l]) => <Kind key={k} kind={k.split(' ')[0]} list={l} season={season} mat={mat} shadow={!l[0].out} />);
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

/** Peñasco con túnel que une el Valle y la Sierra. */
function Pass({ x, z, turn = 0, label }) {
  usePlaces('paso');
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]} {...hand(usePass)}>
      <mesh geometry={place('paso', 'paso') || undefined} material={riverMat} castShadow receiveShadow />
      {[-2.3, 2.3].map((a) => <mesh key={a} position={[a, 1.58, 1]} material={LAMPMAT}><boxGeometry args={[0.18, 0.24, 0.18]} /></mesh>)}
      <Html position={[0, 3.5, 0.8]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="boat-tag">⛰️ {label}</div></Html>
    </group>
  );
}

function Mountain() {
  const ok = usePlaces('sierra'), couple = useGame((s) => s.couple), pois = useGame((s) => s.world?.pois) || [];
  const pr = progress(couple), found = couple?.discovered || {};
  if (!ok) return null;
  const B = SPOT.bridgeE;
  return (
    <group>
      <group position={AT}>
        {CHUNKS.map((k) => <M key={k} k={k} cast={k[0] === 's'} />)}
        <M k="agua" mat={calmMat} cast={false} /><M k="salto" mat={fallMat} cast={false} /><M k="espuma" mat={foamMat} cast={false} />
        <M k={pr.bridge ? 'puente' : 'roto'} /><M k="cuevas" /><M k="refugio" /><M k="baul" />
        {!pr.lamp && <M k="farol" />}
        {LADDERS.map((_, i) => <group key={i}><M k={`estaca${i}`} />{pr.l[i] && <M k={`escala${i}`} />}</group>)}
      </group>
      {LAMPS.map((p, i) => <mesh key={i} position={p} material={LAMPMAT} raycast={none}><boxGeometry args={[0.18, 0.24, 0.18]} /></mesh>)}
      <Trees />
      {EDEL.map((_, i) => !pr.fl[i] && <Edel key={i} i={i} />)}
      <Pass x={SPOT.gate.x - 1.6} z={SPOT.gate.z} turn={Math.PI / 2} label={t("El Valle")} />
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
function Preload() { usePlaces('sierra'); return null; }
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
