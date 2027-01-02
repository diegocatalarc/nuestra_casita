// La olla junto a la Cocina y la fragua (tools/blender/olla.py → olla.glb), en el jardín y de cerca. El fichero se descarga al acercarse o al abrir una.
// En el jardín, lo quieto va en una sola geometría y lo que arde en otra; de cerca se separan las piezas que se mueven (fogonStore.fogonRun).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../store/gameStore';
import { fogonRun as R, useFogon } from '../store/fogonStore';
import { waiting } from '../store/lessonStore';
import { DECOR } from '../game/constants';
import { openPot } from '../game/actions';
import { FORGE_DX, FORGE_S, POT_S, potSpot } from '../game/fogones';
import { L } from '../game/lighting';
import { me } from '../game/runtime';
import { t } from '../i18n';
import { place, placeAll, usePlaces } from './placeGeo';

const NEAR_AT = 30; // casillas a las que se descarga el modelo
const BOTH = THREE.DoubleSide;
const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: BOTH });
const NEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: BOTH, emissive: '#fff', emissiveIntensity: 0.1 }); // de cerca se ve también de noche
NEAR.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); };
const WET = NEAR.clone(); WET.roughness = 0.32; WET.onBeforeCompile = NEAR.onBeforeCompile;
const FIRE = new THREE.MeshBasicMaterial({ vertexColors: true, side: BOTH }), COAL = FIRE.clone(), EMBER = FIRE.clone(); EMBER.color.setScalar(0.62);
const HOT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), a = new THREE.Color(), b = new THREE.Color();
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const none = () => null;

function soft(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([k, s]) => r.addColorStop(k, s)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; return q;
}
const mist = (c, k) => new THREE.SpriteMaterial({ map: soft([[0, `rgba(${c},${k})`], [0.5, `rgba(${c},${k * 0.42})`], [1, `rgba(${c},0)`]]), transparent: true, depthWrite: false });
/** Muchas bolitas o chispas en una sola geometría, con su color. */
const many = (n, make) => { const l = Array.from({ length: n }, (_, i) => { const { geo, at, col } = make(i), g = geo.toNonIndexed(); g.applyMatrix4(at); a.set(col); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_x, j) => [a.r, a.g, a.b][j % 3]), 3)); return g; }); const out = mergeGeometries(l); l.forEach((g) => g.dispose()); return out; };
const bubbles = () => many(46, (i) => { const an = i * 2.4, q = 0.3 + 0.28 * Math.sqrt(((i * 7) % 46) / 46), r = 0.036 + (0.058 * ((i * 5) % 7)) / 7; return { geo: new THREE.SphereGeometry(r, 9, 6), at: new THREE.Matrix4().makeTranslation(Math.cos(an) * q, 0, Math.sin(an) * q), col: i % 3 ? '#ffe9c4' : '#ffd79a' }; });
const sparks = () => many(26, (i) => { const an = i * 2.4, q = 0.12 + (0.34 * ((i * 11) % 26)) / 26, s = 0.5 + ((i * 5) % 7) / 7; return { geo: new THREE.BoxGeometry(0.055 * s, 0.013 * s, 0.013 * s), at: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -an, 0.6)).setPosition(Math.cos(an) * q, 0.04 + (0.32 * ((i * 7) % 26)) / 26, Math.sin(an) * q * 0.8), col: i % 3 ? '#ffd76a' : '#ff9a3a' }; });

// ---------- Olla ----------
const PUFF = new THREE.IcosahedronGeometry(0.12, 1), HAZE = new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.22, depthWrite: false });
/** Olla del jardín: cuerpo, fuego y un vaho pequeño. */
function PotGarden() {
  const fire = useRef(), haze = useRef();
  useFrame((s) => {
    const q = s.clock.elapsedTime; if (!fire.current) return;
    fire.current.scale.y = 1 + 0.08 * Math.sin(q * 9) + 0.04 * Math.sin(q * 14.3);
    for (let i = 0; i < 3; i++) { const u = (q * 0.14 + i / 3) % 1, k = Math.sin(u * Math.PI); haze.current.setMatrixAt(i, m4.makeScale(k, k * 1.25, k).setPosition(-0.2 + i * 0.2 + Math.sin(u * 5 + i * 2) * 0.07, 1.05 + u * 0.7, 0.1 - (i % 2) * 0.25)); }
    haze.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh name="olla" geometry={placeAll(['olla', 'olla.caldo', 'olla.cuchara'], 'olla')} material={SOLID} castShadow receiveShadow />
      <mesh ref={fire} geometry={place('olla.fuego', 'olla')} material={FIRE} raycast={none} />
      <instancedMesh ref={haze} args={[PUFF, HAZE, 3]} frustumCulled={false} raycast={none} />
    </>
  );
}
function PotClose() {
  const sw = useRef(), spoon = useRef(), fire = useRef(), foam = useRef(), st = useRef(), spin = useRef(0), rise = useRef(0);
  const mats = useMemo(() => ({ white: mist('255,255,255', 0.55), gold: mist('255,206,95', 0.8), foam: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }) }), []), froth = useMemo(bubbles, []);
  useEffect(() => () => { froth.dispose(); mats.white.map.dispose(); mats.gold.map.dispose(); Object.values(mats).forEach((m) => m.dispose()); }, [froth, mats]);
  useFrame((s, dt) => {
    if (!sw.current) return;
    const q = s.clock.elapsedTime, still = calm(), up = R.gold ? 0.5 : R.v;
    spin.current += Math.min(dt, 0.05) * (R.down ? 2.6 : 0.25) * (still ? 0.4 : 1); rise.current += (up - rise.current) * Math.min(1, dt * 8);
    const r = rise.current, f = Math.max(0, (r - 0.62) * 2.6);
    sw.current.rotation.y = -spin.current * 0.6; sw.current.position.y = r * 0.075; spoon.current.rotation.y = -spin.current; spoon.current.position.y = r * 0.04;
    fire.current.scale.y = 1 + (still ? 0 : 0.08 * Math.sin(q * 9)) + (R.down ? 0.1 : 0);
    foam.current.visible = f > 0.02; foam.current.scale.set(1, Math.max(0.01, f), 1); foam.current.position.y = 0.9 + r * 0.075;
    st.current.children.forEach((c, i) => { c.material = R.gold ? mats.gold : mats.white; const k = (i * 0.37 + (still ? 0 : q * 0.16)) % 1; c.position.set(-0.32 + 0.64 * ((i * 0.618) % 1) + 0.08 * Math.sin(i * 3 + (still ? 0 : q)), 1.05 + k * 0.75, -0.25 - k * 0.25 + 0.2 * ((i * 0.3) % 1)); c.scale.setScalar(Math.sin(Math.max(0.05, k) * Math.PI) * (0.3 + k * 0.4) * (R.gold ? 1.7 : 0.7 + r * 0.5)); });
  });
  return (
    <>
      <mesh geometry={place('olla', 'olla')} material={NEAR} castShadow receiveShadow />
      <mesh ref={sw} geometry={place('olla.caldo', 'olla')} material={WET} receiveShadow />
      <mesh ref={spoon} geometry={place('olla.cuchara', 'olla')} material={NEAR} castShadow />
      <mesh ref={fire} geometry={place('olla.fuego', 'olla')} material={FIRE} />
      <mesh ref={foam} geometry={froth} material={mats.foam} visible={false} />
      <group ref={st}>{Array.from({ length: 12 }, (_, i) => <sprite key={i} material={mats.white} />)}</group>
    </>
  );
}

// ---------- Fragua ----------
/** El color elegido al colocarla tiñe la piedra y la campana (los grises del modelo); el primero lo deja como está. */
function tinted(g, variant) {
  if (!variant) return g;
  const C = DECOR.st_forge.colors, c = g.attributes.color, out = c.clone(); a.set(C[variant % 3]); b.set(C[0]);
  const la = (a.r + a.g + a.b) / 3, lb = (b.r + b.g + b.b) / 3, k = [a.r, a.g, a.b].map((x) => (x / la) * (la / lb) ** 0.6);
  for (let i = 0; i < c.count; i++) { const p = [c.getX(i), c.getY(i), c.getZ(i)], M = Math.max(...p); if (M > 0.06 && (M - Math.min(...p)) / M < 0.55) out.setXYZ(i, ...p.map((x, j) => Math.min(1, x * k[j]))); }
  g.setAttribute('color', out); return g;
}
const BLOW = 0.6, HINGE = [-1.27, 0.66, 0];
const gap = (blow) => 0.08 + 0.34 * blow, lid = (h) => -Math.atan2(h, 0.62);
const whole = new Map();
/** Fragua del jardín, con el fuelle a medio abrir y el martillo en el yunque, en una sola geometría. */
function forgeGeo(variant) {
  const k = variant % 3; if (whole.has(k)) return whole.get(k);
  const h = gap(BLOW), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), g = (n, m) => { const q = place(n, 'olla').clone(); return m ? q.applyMatrix4(m) : q; };
  const l = [g('fragua'), g('fragua.fuelle', T(...HINGE).multiply(new THREE.Matrix4().makeRotationZ(lid(h))).multiply(T(-HINGE[0], -HINGE[1], 0))), g('fragua.cuero', T(0, 0.66, 0).multiply(new THREE.Matrix4().makeScale(1, h * 0.9, 1))), g('fragua.martillo', T(0.2, 0.92, 0.3).multiply(new THREE.Matrix4().makeRotationY(0.35)))];
  const out = tinted(mergeGeometries(l), k); l.forEach((q) => q.dispose()); whole.set(k, out); return out;
}
const RAMP = [[0, '#6a7484', '#000000', 0], [0.35, '#4a2a2a', '#5a0e08', 0.5], [0.6, '#8a2414', '#a81a06', 0.8], [0.8, '#ff5a10', '#ff4400', 0.95], [1, '#ffe9b0', '#ffc860', 1.7]];
function heat(h) {
  let i = 1; while (i < RAMP.length - 1 && h > RAMP[i][0]) i++;
  const p = RAMP[i - 1], q = RAMP[i], k = Math.min(1, (h - p[0]) / (q[0] - p[0]));
  HOT.color.copy(a.set(p[1]).lerp(b.set(q[1]), k)); HOT.emissive.copy(a.set(p[2]).lerp(b.set(q[2]), k)); HOT.emissiveIntensity = p[3] + (q[3] - p[3]) * k;
}
const PZ = [[-0.55, 0.66, -0.38], [0.52, 0.8, 0.2]]; // en las brasas y sobre el yunque
function ForgeClose({ variant }) {
  const top = useRef(), skin = useRef(), pc = useRef(), ham = useRef(), halo = useRef(), sp = useRef(), glow = useRef(), blow = useRef(0.7), warm = useRef(0);
  const body = useMemo(() => { const g = place('fragua', 'olla').clone(); return tinted(g, variant % 3); }, [variant]), bits = useMemo(sparks, []);
  const mats = useMemo(() => { const map = soft([[0, 'rgba(255,190,90,.9)'], [0.4, 'rgba(255,130,40,.35)'], [1, 'rgba(255,100,20,0)']]), m = () => new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); return { halo: m(), glow: m(), bits: new THREE.MeshBasicMaterial({ vertexColors: true }) }; }, []);
  useEffect(() => () => { body.dispose(); bits.dispose(); }, [body, bits]);
  useEffect(() => () => { mats.halo.map.dispose(); Object.values(mats).forEach((m) => m.dispose()); }, [mats]);
  useFrame((s, dt) => {
    if (!top.current) return;
    const q = s.clock.elapsedTime, now = performance.now(), still = calm(), d = Math.min(1, dt * 10);
    blow.current += ((R.down ? (still ? 0.3 : 0.5 + 0.5 * Math.sin(now / 170)) : 0.7) - blow.current) * d; warm.current += ((R.anvil ? 0.8 : R.v) - warm.current) * d;
    const h = gap(blow.current); top.current.rotation.z = lid(h); skin.current.scale.y = h * 0.9;
    pc.current.position.lerp(v.fromArray(PZ[R.anvil ? 1 : 0]), still ? 1 : d); pc.current.rotation.y = R.anvil ? -0.12 : -0.5; heat(warm.current);
    mats.halo.opacity = R.anvil ? 0.22 : 0; const fan = R.down ? 1 : R.anvil ? 0.5 : 0.2, fk = (R.anvil ? 0.62 : 0.5) + 0.3 * fan + (still ? 0 : 0.03 * Math.sin(q * 7)); COAL.color.setRGB(fk, fk * 0.96, fk * 0.9); mats.glow.opacity = 0.08 + 0.14 * fan;
    const e = (now - R.hit) / 1000, hit = e < 0.07 ? e / 0.07 : e < 0.14 ? 1 : Math.max(0, 1 - (e - 0.14) / 0.25);
    ham.current.visible = R.anvil; ham.current.rotation.set(0, 2.55, (1 - hit) * 0.75, 'YXZ');
    const z = (now - R.sparks) / 320; sp.current.visible = z >= 0 && z < 1; if (sp.current.visible) sp.current.scale.setScalar(still ? 1 : 0.5 + z * 0.9);
  });
  return (
    <>
      <mesh geometry={body} material={NEAR} castShadow receiveShadow />
      <mesh geometry={place('fragua.brasa', 'olla')} material={COAL} />
      <sprite position={[-0.55, 0.85, -0.3]} scale={[1.3, 0.95, 1]} material={mats.glow} ref={glow} />
      <group ref={top} position={HINGE}><mesh geometry={place('fragua.fuelle', 'olla')} material={NEAR} position={[1.27, -0.66, 0]} castShadow /></group>
      <group ref={skin} position={[0, 0.66, 0]}><mesh geometry={place('fragua.cuero', 'olla')} material={NEAR} /></group>
      <group ref={pc} position={PZ[0]}><mesh geometry={place('fragua.pieza', 'olla')} material={HOT} /><mesh geometry={place('fragua.tenaza', 'olla')} material={NEAR} castShadow /><sprite ref={halo} material={mats.halo} position={[0.02, 0.05, 0.05]} scale={[1, 0.6, 1]} /></group>
      <group ref={ham} position={[1.17, 0.985, 0.62]} visible={false}><mesh geometry={place('fragua.martillo', 'olla')} material={NEAR} castShadow /></group>
      <mesh ref={sp} geometry={bits} material={mats.bits} position={[0.55, 0.84, 0.18]} visible={false} />
    </>
  );
}
/** La fragua colocada (`live`), su fantasma al decorar o su retrato. Mientras no está el modelo, en el jardín se ve la de siempre (`old`). */
export function Forge({ variant, id, live, old }) {
  const near = useFogon((s) => s.near || !live), here = useFogon((s) => live && s.open === 'fragua' && s.decorId === id);
  const ok = usePlaces(near ? 'olla' : null) && near;
  if (!ok) return live ? old : null;
  return <group position={[FORGE_DX, 0, 0]} scale={FORGE_S}>{here ? <ForgeClose variant={variant} /> : <><mesh name="fragua" geometry={forgeGeo(variant)} material={SOLID} castShadow receiveShadow /><mesh geometry={place('fragua.brasa', 'olla')} material={EMBER} raycast={none} /></>}</group>;
}

// ---------- De cerca sin sitio en el mundo: sobre un suelo de cocina ----------
let tiles = null;
function floor() {
  if (tiles) return tiles;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? ['#b9775a', '#b27053'][i % 2] : ['#e9dcc6', '#e2d3ba'][j % 2]; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = 'rgba(90,60,40,.35)'; g.lineWidth = 3; g.strokeRect(i * 64, j * 64, 64, 64); }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set(6, 6); m.anisotropy = 4;
  return (tiles = new THREE.MeshStandardMaterial({ map: m, roughness: 0.95 }));
}
const Afar = ({ at, kind, ok }) => <group position={[at.x, at.y, at.z]} scale={at.s}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} material={floor()} receiveShadow><planeGeometry args={[22, 22]} /></mesh>{ok && (kind === 'olla' ? <PotClose /> : <ForgeClose variant={0} />)}</group>;

export default function Fogones() {
  const spot = useGame(potSpot), forges = useGame((s) => Object.values(s.decor).filter((o) => o.type === 'st_forge').map((o) => `${o.x},${o.z}`).join(';'));
  const open = useFogon((s) => s.open), at = useFogon((s) => s.at), near = useFogon((s) => s.near), tick = useRef(9), ok = usePlaces(near || open ? 'olla' : null) && (near || open);
  const learn = useGame((s) => !!s.couple && waiting(s, 'olla')); // Rosa espera
  const spots = useMemo(() => [...(spot ? [[spot.x, spot.z]] : []), ...(forges ? forges.split(';').map((q) => q.split(',').map(Number)) : [])], [spot, forges]);
  useFrame((_, dt) => {
    if (open) NEAR.emissiveIntensity = WET.emissiveIntensity = 0.1 + 0.36 * L.night;
    if (near || (tick.current += dt) < 0.5) return; tick.current = 0;
    if (open || spots.some(([x, z]) => Math.abs(x - me.x) < NEAR_AT && Math.abs(z - me.z) < NEAR_AT)) useFogon.getState().set({ near: true });
  });
  if (!ok) return open && at?.float ? <Afar at={at} kind={open} /> : null; // el suelo sale ya: si no, mientras carga el modelo se ve lo que haya debajo
  const free = () => useGame.getState().tool === 'interact';
  return (
    <>
      {spot && (
        <group
          position={[spot.x, 0, spot.z]} scale={POT_S} name="ollaJardin"
          onClick={(e) => { if (!free()) return; e.stopPropagation(); openPot({ walk: true }); }}
          onPointerOver={() => { if (free()) document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}
        >
          {open === 'olla' && at && !at.float ? <PotClose /> : <PotGarden />}
          {!open && <Html position={[0, 1.9, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="mesa-name fogon-name">{learn && '🎓 '}{t("Olla")}</div></Html>}
        </group>
      )}
      {open && at?.float && <Afar at={at} kind={open} ok />}
    </>
  );
}
