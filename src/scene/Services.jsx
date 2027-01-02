// Los tres servicios del pueblo (game/services.js) con los modelos de tools/blender/servicios.py. El fichero se descarga al acercarse.
// En el pueblo, lo quieto de los tres va en UNA geometría (con las plantas de la semana, la viga y las pesas en su sitio). De cerca se separan las piezas que se mueven, y las lleva el gesto (fogonRun.game).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../store/gameStore';
import { fogonRun as R, useFogon } from '../store/fogonStore';
import { ANIMALS, CROPS } from '../game/constants';
import { openService } from '../game/actions';
import { BENCH, FIELD, FRAME, GARDEN, SERVICES, SHED, TABLE, TROUGH, TOWER, beamNow, schoolStage, serviceKey, serviceLabel, serviceOff, serviceState, windOf } from '../game/services';
import { dayUTC } from '../game/logic';
import { L } from '../game/lighting';
import { me } from '../game/runtime';
import { townOf } from '../game/townLayout';
import { place, usePlaces } from './placeGeo';
import { applySnow } from './snow';
import { mat as SHADE } from './shadow';
import Avatar from './Avatar';
import Beast from './Beast';

const NEAR_AT = 42, PI = Math.PI, F = 'servicios', none = () => null, calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const SOLID = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0 }), { lo: 0.6, hi: 0.85, minY: 1.1 }); // nieve solo en tejado y toldo: la tierra, la muela y el banco se barren
{ const prev = SOLID.onBeforeCompile; SOLID.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); }; } // de cerca se ve también de noche
const LAMP = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb45a', emissiveIntensity: 0.3 });
const SEED = new THREE.MeshStandardMaterial({ color: '#f6d98c', roughness: 0.6, emissive: '#f6d98c', emissiveIntensity: 0.25 }), SEED_GEO = new THREE.SphereGeometry(0.024, 7, 5);
const SPIN = [0, 2.65, -0.36], POLE = [-0.96, 2.5, 0.7]; // eje de las aspas · mástil de la manga
const WHEEL = 1.5, LINK = 0.09, BACK = -0.15, BALL = 0.16; // rueda y las dos puntas de la cadena, respecto al caballete
const KIDS = [{ id: 'lola', look: { skin: 1, hair: 5, hairColor: 2, top: 2, bottom: 1 }, x: 71.95, z: 19.5, s: 0.7 }, { id: 'biel', look: { skin: 3, hair: 1, hairColor: 0, top: 4, bottom: 2 }, x: 73.75, z: 19.5, s: 0.64 }];

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
const mat = (x, y, z, ry = 0, s = 1, rz = 0) => new THREE.Matrix4().compose(v3.set(x, y, z), q4.setFromEuler(e3.set(0, ry, rz)), s3.setScalar(s));
const at = ([x, z, r], y = 0) => mat(x, y, z, r);

/** Altura de la pesa y de la bola: `up` de 0 (abajo) a 1 (arriba), `v` cuánto se ha tirado. */
const weightY = (up) => 0.17 + up * 0.8, ballY = (v) => 1.24 - v * 0.52;
function* chain(up, v) { for (let y = WHEEL; y > weightY(up) + 0.36; y -= LINK) yield [BACK, y - LINK]; for (let y = WHEEL; y > ballY(v) - 0.02; y -= LINK) yield [BALL, y - LINK]; }

/** Plantas de la semana: dos o tres filas de la cosecha entregada en cada bancal. Sin entrega, lechugas y fresas pequeñas a los lados y el de en medio listo para trazar. */
const BIG = new Set(['pumpkin', 'melon', 'sunflower']);
function plants(crops, stage) {
  const out = [];
  (crops || ['lettuce', null, 'strawberry']).forEach((k, i) => {
    if (!k || !CROPS[k]) return;
    const big = BIG.has(k), g = place(`${k}${crops ? stage : 1}`, 'huerto'); if (!g) return;
    for (const z of big ? [-0.4, 0.38] : [-0.5, 0, 0.5]) for (const x of big ? [0] : [-0.2, 0.2]) out.push([g, mat(-1.25 + i * 1.25 + x + Math.sin(z * 9 + i) * 0.03, 0.17, z, i * 2 + x * 9 + z * 5, big ? 0.72 : 0.62)]);
  });
  return out;
}
/** Lo que se ha quedado atrás un servicio por estar su edificio en el sitio de antes (townLayout.js). Aquí todo se mide con el edificio en el de ahora. */
const shift = (id, town) => { const [dx, dz] = serviceOff(id, town); return new THREE.Matrix4().makeTranslation(dx, 0, dz); };
function build(ids, o) {
  const list = [], all = [], add = (k, m) => { const g = place(k, F); if (g) list.push([g, m]); }, W = (p, x, y, z, ...r) => at(p).multiply(mat(x, y, z, ...r));
  const close = (id) => { const T = shift(id, o.town); for (const [g, m] of list.splice(0)) all.push([g, m.premultiply(T)]); }; // cada uno, con su edificio
  if (ids.includes('school')) { add('esc', at(TABLE)); add('esc.huerto', at(GARDEN)); for (const [g, m] of plants(o.crops, o.stage)) list.push([g, at(GARDEN).multiply(m)]); }
  close('school');
  if (ids.includes('mill')) {
    add('mol', at(SHED)); add('mol.comedero', at(TROUGH)); if (o.milled) add('mol.pienso', at(TROUGH));
    if (o.open !== 'mill') { add('mol.tejado', at(SHED)); add('mol.viga', W(SHED, 0, 0, 0, o.beam)); }
  }
  close('mill');
  if (ids.includes('tower')) {
    add('tor', at(BENCH)); add('tor.marco', at(FRAME));
    if (o.open !== 'tower') { const up = o.left / TOWER.jobs; add('tor.rueda', W(FRAME, 0, WHEEL, 0)); add('tor.gatillo', W(FRAME, 0.24, 1.6, 0.06)); add('tor.pesa', W(FRAME, BACK, weightY(up), 0)); add('tor.tirador', W(FRAME, BALL, ballY(0), 0)); for (const [x, y] of chain(up, 0)) add('tor.eslabon', W(FRAME, x, y, 0)); }
  }
  close('tower');
  return all.length ? mergeGeometries(all.map(([g, m]) => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) q.setAttribute(k, g.attributes[k].clone()); if (g.index) q.setIndex(g.index.clone()); return q.applyMatrix4(m); })) : null;
}
const SHADES = { school: [[...TABLE, 2.9, 1.5], [...GARDEN, 4.7, 2.8]], mill: [[...SHED, 2.9, 2.5], [...TROUGH, 1.8, 0.8]], tower: [[...BENCH, 2.6, 1.3], [...FRAME, 1.3, 0.8]] };
const shades = (ids, town) => mergeGeometries(ids.flatMap((id) => SHADES[id].map(([x, z, r, w, d]) => new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).applyMatrix4(mat(x, 0.02, z, r)).applyMatrix4(shift(id, town)))));

/** Los tres letreros de los bancales en una sola lámina: el nombre de lo sembrado, pintado por los peques (o una flor si no hay nada). */
function labels(crops) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 384; const g = c.getContext('2d'), ink = ['#c2476a', '#2f6fb3', '#3f8a3a'];
  g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, 320, 384); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(160, 64 + i * 128); g.fillStyle = ink[i];
    const k = crops?.[i], txt = k && CROPS[k]?.label;
    if (txt) { let px = 76; do { g.font = `900 ${px}px Nunito, sans-serif`; px -= 4; } while (g.measureText(txt).width > 292 && px > 24); let x = -g.measureText(txt).width / 2; g.textAlign = 'left'; [...txt].forEach((ch, j) => { const w = g.measureText(ch).width; g.save(); g.translate(x + w / 2, Math.sin(j * 2.3 + i) * 5); g.rotate(Math.sin(j * 3.1 + i) * 0.09); g.fillText(ch, -w / 2, 4); g.restore(); x += w; }); } else for (const dx of [-84, 0, 84]) { for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(dx + Math.cos(a * 1.257) * 20, Math.sin(a * 1.257) * 20, 14, 0, 7); g.fill(); } g.fillStyle = '#f2b93c'; g.beginPath(); g.arc(dx, 0, 12, 0, 7); g.fill(); g.fillStyle = ink[i]; }
    g.restore();
  }
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return q;
}
const LABELS = (() => mergeGeometries([0, 1, 2].map((i) => { const g = new THREE.PlaneGeometry(0.53, 0.212), uv = g.attributes.uv; for (let j = 0; j < 4; j++) uv.setY(j, (uv.getY(j) + 2 - i) / 3); return g.applyMatrix4(at(GARDEN).multiply(mat(-1.25 + i * 1.25, 0.44, 1.016, 0, 1, 0.04 * (i - 1)))); })))();
function Names({ crops }) {
  const key = (crops || []).join(), m = useMemo(() => new THREE.MeshStandardMaterial({ map: labels(crops), roughness: 0.9 }), [key]);
  useEffect(() => () => { m.map.dispose(); m.dispose(); }, [m]);
  return <mesh geometry={LABELS} material={m} raycast={none} />;
}

/** Aspas y manga: giran siempre con el viento del día. De cerca las orienta la viga. */
function Wind({ seed, day, beam, close }) {
  const head = useRef(), sails = useRef(), sock = useRef(), axle = useRef(), v = useRef(1), wind = windOf(seed, day);
  useFrame((s, dt) => {
    const a = close && R.game?.kind === 'mill' ? R.game.angle() : beam, ok = close ? !R.game || R.game.aligned?.() !== false : true, q = s.clock.elapsedTime, k = calm() ? 0.25 : 1, still = Math.cos(a + PI - wind);
    head.current.rotation.y = a; if (axle.current) axle.current.rotation.y = a;
    v.current += (Math.max(0.15, still) * (ok && close ? 5 : 2) * (L.weather === 'storm' ? 1.6 : 1) * k - v.current) * Math.min(1, dt * 3);
    sails.current.rotation.z -= Math.min(dt, 0.1) * v.current;
    const lift = ok && close ? 0.03 : 0.16; sock.current.rotation.set(0, wind + PI / 2 + Math.sin(q * 1.3) * 0.07 * k, -lift + Math.sin(q * 2.7) * 0.05 * k); // la manga se va hacia donde sopla
  });
  return (
    <group position={[SHED[0], 0, SHED[1]]} rotation={[0, SHED[2], 0]}>
      <group ref={head}><mesh ref={sails} position={SPIN} geometry={place('mol.aspas', F)} material={SOLID} castShadow raycast={none} /></group>
      {close && <mesh ref={axle} geometry={place('mol.viga', F)} material={SOLID} castShadow receiveShadow raycast={none} />}
      <mesh ref={sock} position={POLE} geometry={place('mol.cinta', F)} material={SOLID} castShadow raycast={none} />
    </group>
  );
}

/** Los surcos que se van abriendo y las semillas que caen detrás del dedo. Lo que hace la otra persona llega en `R.mate`. */
const SLICES = 12;
function Field() {
  const rows = useRef(), seeds = useRef();
  useFrame(() => {
    const g = R.game?.kind === 'school' ? R.game : null, all = g ? [...g.lanes, ...(R.mate?.lanes || [])] : []; let n = 0, k = 0;
    for (const l of all) {
      const len = l.x1 - l.x0, cut = (SLICES * len) / 0.84, x = (q) => (l.dir < 0 ? l.x1 - len * q : l.x0 + len * q);
      for (let i = 0; i < cut && n < 36; i++) if ((i + 0.5) / cut <= l.p) rows.current.setMatrixAt(n++, m4.makeTranslation(x((i + 0.5) / cut), 0.155, l.z));
      const ns = Math.round((FIELD.seeds * len) / 0.84); for (let i = 0; i < ns && k < 18; i++) { const q = (i + 0.5) / ns; if (l.p > q + 0.08) seeds.current.setMatrixAt(k++, m4.makeTranslation(x(q), 0.186, l.z + (l.ok === false ? Math.sin(i * 4) * 0.09 : 0))); }
    }
    rows.current.count = n; seeds.current.count = k; rows.current.instanceMatrix.needsUpdate = seeds.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[GARDEN[0], 0, GARDEN[1]]}>
      <instancedMesh ref={rows} args={[place('esc.surco', F), SOLID, 36]} frustumCulled={false} receiveShadow raycast={none} />
      <instancedMesh ref={seeds} args={[SEED_GEO, SEED, 18]} frustumCulled={false} raycast={none} />
    </group>
  );
}
const Kid = ({ k }) => <group position={[k.x, 0, k.z]} scale={k.s}><Avatar avatar={k.look} kit={k.id} getAnim={() => (R.game?.phase === 'end' && R.game.good ? 'emo_cheer' : 'idle')} /></group>;

function Weights({ left }) {
  const wheel = useRef(), lump = useRef(), ball = useRef(), links = useRef(), pawl = useRef(), up = useRef(left / TOWER.jobs), kick = useRef(0), was = useRef(0);
  useFrame((_, dt) => {
    const g = R.game?.kind === 'tower' ? R.game : null, v = g ? g.v : 0, goal = g ? Math.min(1, (g.n + (g.last === 'ok' && !g.down ? 0 : v)) / 3) : left / TOWER.jobs, done = g && g.phase === 'end';
    up.current += ((done && !g.good ? g.n / 3 : goal) - up.current) * Math.min(1, dt * 14);
    lump.current.position.y = weightY(up.current); ball.current.position.y = ballY(v); wheel.current.rotation.z = -up.current * 5;
    const n = g ? g.n + (g.set ? 0.5 : 0) : 0; if (n > was.current) kick.current = 1; was.current = n; kick.current = Math.max(0, kick.current - dt * 5); pawl.current.rotation.z = Math.sin(kick.current * PI) * 0.5;
    let i = 0; for (const [x, y] of chain(up.current, v)) links.current.setMatrixAt(i++, m4.makeTranslation(x, y, 0)); links.current.count = i; links.current.instanceMatrix.needsUpdate = true;
  });
  const P = { material: SOLID, castShadow: true, raycast: none };
  return (
    <group position={[FRAME[0], 0, FRAME[1]]}>
      <mesh ref={wheel} position={[0, WHEEL, 0]} geometry={place('tor.rueda', F)} {...P} /><mesh ref={pawl} position={[0.24, 1.6, 0.06]} geometry={place('tor.gatillo', F)} {...P} />
      <mesh ref={lump} position={[BACK, 1, 0]} geometry={place('tor.pesa', F)} {...P} /><mesh ref={ball} position={[BALL, 1, 0]} geometry={place('tor.tirador', F)} {...P} />
      <instancedMesh ref={links} args={[place('tor.eslabon', F), SOLID, 40]} frustumCulled={false} raycast={none} />
    </group>
  );
}

/** Animales de la casita comiendo en el comedero, el día que se ha molido. */
const EAT = { chicken: 0.95, rabbit: 0.95, cat: 0.9, dog: 0.95, sheep: 0.85, cow: 0.72 };
function Guests() {
  const kinds = useGame((s) => [...new Set(Object.values(s.animals || {}).map((a) => a.type).filter((k) => ANIMALS[k] && EAT[k]))].sort().slice(0, 3).join());
  const list = kinds ? kinds.split(',') : []; if (list.length === 1) list.push(list[0]);
  return <group position={[TROUGH[0], 0, TROUGH[1]]} rotation={[0, TROUGH[2], 0]}>{list.map((k, i) => <group key={i} position={[(i - (list.length - 1) / 2) * 0.6, 0, k === 'cow' ? -0.85 : -0.62]} rotation={[0, (i - 1) * 0.12, 0]} scale={EAT[k]}><Beast kind={k} seed={i * 3 + 1} getState={() => ({ clip: 'eat', look: 0 })} /></group>)}</group>;
}

/** Cartel y zona de toque. El cartel solo sale mientras haya algo que hacer. */
const SIGN = { school: [TABLE[0], 2.45, TABLE[1]], mill: [SHED[0], 2.9, SHED[1]], tower: [BENCH[0] + 0.6, 2.35, BENCH[1] + 0.3] };
const HIT = { school: [[TABLE, 2.2, 1.9, 0.9], [GARDEN, 4, 0.9, 2.3]], mill: [[SHED, 2.1, 2.2, 1.8], [TROUGH, 1.4, 0.6, 0.6]], tower: [[BENCH, 2, 1.9, 1], [FRAME, 1, 1.8, 0.7]] };
function Touch({ id }) {
  const todo = useGame((s) => !serviceState(s.couple, id, s.now).done), idle = useFogon((s) => !s.open), can = () => useGame.getState().tool === 'interact';
  const go = (e) => { if (!can()) return; e.stopPropagation(); openService(id, { walk: true }); };
  return (
    <>
      {HIT[id].map(([p, w, h, d], i) => <mesh key={i} visible={false} position={[p[0], h / 2, p[1]]} rotation={[0, p[2], 0]} onClick={go} onPointerOver={() => { if (can()) document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}><boxGeometry args={[w, h, d]} /></mesh>)}
      {todo && idle && <Html position={SIGN[id]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}><button className="btn" data-service={id} style={{ pointerEvents: 'auto', padding: '4px 10px', fontSize: 13, borderRadius: 12, whiteSpace: 'nowrap' }} onClick={go}>{SERVICES[id].emoji} {serviceLabel(id)}</button></Html>}
    </>
  );
}

export default function Services() {
  const town = useGame(townOf), off = (id) => { const [dx, dz] = serviceOff(id, town); return [dx, 0, dz]; }, mill = serviceOff('mill', town);
  const key = useGame(serviceKey), [near, setNear] = useState(false), [by, setBy] = useState(false), open = useFogon((s) => (SERVICES[s.open] ? s.open : null));
  useFrame(() => {
    const d = Math.hypot(me.x - 70, me.z - 22); if (!near && key && (d < NEAR_AT || open)) setNear(true);
    const b = Math.hypot(me.x - SHED[0] - mill[0], me.z - SHED[1] - mill[1]) < 16; if (b !== by) setBy(b);
    LAMP.emissiveIntensity = 0.3 + (L.hour > 19 || L.hour < 6.5 ? 1.2 : 0); SOLID.emissiveIntensity = open ? 0.1 : 0;
  });
  const ready = usePlaces(near ? F : null) && near, green = usePlaces(near ? 'huerto' : null) && near;
  const seed = useGame((s) => s.couple?.seed || 1), day = useGame((s) => dayUTC(s.now)), ids = useMemo(() => (key ? key.split(',') : []), [key]);
  const crops = useGame((s) => (serviceState(s.couple || {}, 'school', s.now).done ? s.couple.services.school.crops.join() : '')), stage = useGame((s) => schoolStage(s.couple?.services?.school, s.now));
  const milled = useGame((s) => serviceState(s.couple || {}, 'mill', s.now).done), left = useGame((s) => serviceState(s.couple || {}, 'tower', s.now).left), beam = useGame((s) => beamNow(s.couple, s.couple?.seed || 1, s.now));
  const list = useMemo(() => (crops ? crops.split(',') : null), [crops]);
  const solid = useMemo(() => (ready && ids.length ? build(ids, { crops: list, stage, milled, left, beam, open, town }) : null), [ready, green, ids, list, stage, milled, left, beam, open, town]);
  const shade = useMemo(() => (ids.length ? shades(ids, town) : null), [ids, town]);
  useEffect(() => () => solid?.dispose(), [solid]); useEffect(() => () => shade?.dispose(), [shade]);
  if (!solid) return null;
  return (
    <group>
      <mesh geometry={shade} material={SHADE} renderOrder={-1} raycast={none} />
      <mesh name="servicios" geometry={solid} material={SOLID} castShadow receiveShadow raycast={none} />
      {ids.includes('school') && <group position={off('school')}><Names crops={list} />{open === 'school' && <><Field />{KIDS.map((k) => <Kid key={k.id} k={k} />)}</>}<Touch id="school" /></group>}
      {ids.includes('mill') && <group position={off('mill')}><Wind seed={seed} day={day} beam={beam} close={open === 'mill'} />{milled && by && <Guests />}<Touch id="mill" /></group>}
      {ids.includes('tower') && <group position={off('tower')}><mesh geometry={place('tor.luz', F)} material={LAMP} position={[BENCH[0], 0, BENCH[1]]} raycast={none} />{open === 'tower' && <Weights left={left} />}<Touch id="tower" /></group>}
    </group>
  );
}
