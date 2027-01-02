// La Laguna Espejo: segundo tramo de la Sierra (tools/blender/sierra2.py → sierra2.glb). Lo monta Sierra.jsx. Todo se dibuja según el avance
// (progress2): con la compuerta cerrada el agua está alta y tapa la calzada; abierta, baja, y la cascada corre.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { CHUNKS2, GATE_FIX, HITO, LADDER3, LAKE, SIERRA, SLED_FIX, SPOT2, STONE, groundY, hitoInfo, hitoStones, hitoTop, progress, progress2, stoneOf } from '../game/sierra';
import { enterTunnel, openSluice, putStone, takeBath, useLadder, useSled } from '../game/actions';
import { dayUTC } from '../game/logic';
import { serverNow } from '../game/time';
import { me, others } from '../game/runtime';
import { M, Tag, Touch, none } from './sierraBits';
import { alpineGround, alpineStone } from './alpine';
import { place, usePlaces } from './placeGeo';
import { LAMPMAT } from './nightmats';
import { calmMat, fallMat, foamMat } from './Valley';

const AT = [SIERRA.x0, 0, SIERRA.z0], F = 'sierra2';
const local = ([x, y, z]) => [x - SIERRA.x0, y, z - SIERRA.z0];

/** Agua quieta: el color (hondo u orilla) viene pintado en la malla y encima pasan destellos lentos. */
const uT = { value: 0 };
export const lakeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, emissive: '#1d5566', emissiveIntensity: 0.12 });
lakeMat.onBeforeCompile = (s) => {
  s.uniforms.uT = uT;
  s.vertexShader = 'varying vec3 vLake;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLake = (modelMatrix * vec4(position, 1.0)).xyz;');
  s.fragmentShader = `uniform float uT; varying vec3 vLake;
float lh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float ln(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + vec2(1, 1)), f.x), f.y); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec2 lp = vec2(vLake.x - vLake.z, (vLake.x + vLake.z) * 3.4) * .7;
  float lg = ln(lp + vec2(uT * .22, uT * .1)) * ln(lp * 1.9 - vec2(uT * .16, 0.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .93, .95), smoothstep(.5, .62, lg) * .45);`);
};
const poolMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#7fd0c8', emissiveIntensity: 0.18 });
/** Bola de vapor: solo se ve por el centro, así no tiene borde. */
const steamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying float vF; void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vF = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal).z; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying float vF; void main() { gl_FragColor = vec4(0.95, 0.98, 1.0, pow(max(vF, 0.0), 2.5) * 0.3); }',
}), steamGeo = new THREE.SphereGeometry(1, 10, 7);

const m4 = new THREE.Matrix4(), N = 9;
/** Vapor de la poza: bolas muy tenues que suben y se deshacen (una sola llamada). */
function Steam() {
  const g = useRef(), [x, y, z] = LAKE.pool;
  useFrame((s) => {
    if (!g.current) return;
    const t = s.clock.elapsedTime * 0.12;
    for (let i = 0; i < N; i++) { const h = (t + i / N) % 1, k = Math.sin(h * Math.PI) * (0.3 + h * 0.45); m4.makeScale(k, k * 0.8, k).setPosition(x + Math.sin(i * 2.4) * 0.9 - h * 0.8, y + 0.2 + h * 2.6, z + Math.cos(i * 2.4) * 0.6 - h * 0.5); g.current.setMatrixAt(i, m4); }
    g.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={g} args={[steamGeo, steamMat, N]} frustumCulled={false} raycast={none} />;
}

/** Laguna, compuerta y cascada. Al abrirse, el agua tarda 3 s en bajar; si ya estaba abierta, aparece baja. */
function Water({ open }) {
  const lake = useRef(), leaf = useRef(), wheel = useRef(), k = useRef(open ? 1 : 0), put = () => {
    if (lake.current) lake.current.position.y = LAKE.hi + (LAKE.lo - LAKE.hi) * k.current;
    if (leaf.current) leaf.current.position.y = LAKE.gateUp * Math.min(1, k.current * 3);
    if (wheel.current) wheel.current.rotation.y = Math.min(1, k.current * 3) * 9;
  };
  useLayoutEffect(put);
  useFrame((s, dt) => { uT.value = s.clock.elapsedTime % 1000; if (open && k.current < 1) { k.current = Math.min(1, k.current + dt / 3); put(); } else if (!open && k.current) { k.current = 0; put(); } });
  return (
    <>
      <mesh ref={lake} geometry={place('laguna', F)} material={lakeMat} receiveShadow raycast={none} />
      <group ref={leaf}><M k="hoja" file={F} /></group>
      <group position={local(LAKE.wheel)}><group ref={wheel}><M k="rueda" file={F} cast={false} /></group></group>
      {open && <><M k="cascada" file={F} mat={fallMat} cast={false} /><M k="arroyo" file={F} mat={calmMat} cast={false} /><M k="espuma" file={F} mat={foamMat} cast={false} /></>}
    </>
  );
}

/** El hito: una piedra por cada día de cada persona, de su color (instanciadas), con farolillo a las 10, banderines a las 30 y luz de noche a las 60. */
const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
const q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
function Hito({ total, by: [a, b, c] }) {
  const ref = useRef(), geo = place('piedra', F), list = useMemo(() => hitoStones([a, b, c]), [a, b, c]), [x, y, z] = LAKE.hito;
  useLayoutEffect(() => {
    const g = ref.current; if (!g) return;
    list.forEach(([px, py, pz, r, s, j], i) => {
      g.setMatrixAt(i, m4.compose(p3.set(px, py, pz), q4.setFromEuler(e3.set(Math.sin(r * 3) * 0.06, r, Math.cos(r * 5) * 0.06)), s3.set(s, 1, s)));
      g.setColorAt(i, col.set(STONE[j].c).offsetHSL(0, 0, Math.sin(i * 5.3) * 0.03));
    });
    g.count = list.length; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true;
    g.computeBoundingSphere();
  }, [list, geo]);
  if (!geo) return null;
  return (
    <group position={local([x, y, z])}>
      <instancedMesh ref={ref} args={[geo, stoneMat, HITO.max]} receiveShadow raycast={none} />
      {total >= HITO.lamp && <group position={[0, hitoTop(total) - 0.05, 0]}><M k="farolillo" file={F} cast={false} />{total >= HITO.glow && <mesh position={[0, 0.27, 0]} material={LAMPMAT} raycast={none}><boxGeometry args={[0.27, 0.2, 0.27]} /></mesh>}</group>}
    </group>
  );
}

/** El trineo que lleva alguien (lo monta Players.jsx). Solo existe estando en la Sierra: así el Valle no descarga el modelo. */
const SledIn = () => (usePlaces(F) ? <M k="trineo" file={F} /> : null);
export const SledBody = () => (useGame((s) => s.region === 'sierra') ? <SledIn /> : null);
/** El trineo parado en el Balcón: no está mientras alguien baja con él. */
function Parked({ ready }) {
  const g = useRef();
  useFrame(() => { if (g.current) g.current.visible = !ready || !(me.sled || Object.values(others).some((o) => o.online && o.anim?.startsWith?.('sled'))); });
  return <group ref={g} position={local(LAKE.sled.p)} rotation={[0, LAKE.sled.rot, 0]}><M k={ready ? 'trineo' : 'tablas_trineo'} file={F} /></group>;
}

/** Zonas que se tocan y carteles: qué hace falta, qué se puede hacer y quién ha pasado hoy. */
function Signs({ couple, pr, lamp, hito, day }) {
  const uid = useGame((s) => s.user.uid), S = SPOT2, L3 = LADDER3, [hx, hy, hz] = LAKE.hito, [wx, wy, wz] = LAKE.wheel, [px, py, pz] = LAKE.pool, [sx, sy, sz] = LAKE.sled.p, top = hitoTop(hito.total);
  const who = Object.keys(couple?.players || {}).filter((u) => couple.members?.includes(u)).sort((a, b) => stoneOf(couple, a) - stoneOf(couple, b));
  return (
    <>
      {['tunW', 'tunE'].map((k) => { const p = S[k], y = groundY(p.x, p.z); return <group key={k}><Touch p={[p.x, y + 1.1, p.z - 1.5]} s={[3, 2.2, 1.6]} f={() => enterTunnel(k)} /><Tag p={[p.x, y + 3.4, p.z - 1]}>{lamp ? '🏮' : '🕯️ ❔'}</Tag></group>; })}
      <Touch p={[wx, wy - 0.9, wz]} s={[2.4, 2.6, 1.4]} f={openSluice} />{!pr.lake && <Tag p={[wx, wy + 1.1, wz]} near={9}>🎡 🪵 {GATE_FIX.wood} · 🪨 {GATE_FIX.stone}</Tag>}
      {pr.lake && <><Touch p={[hx, hy + 0.7, hz]} s={[1.9, 1.6, 1.9]} f={putStone} />
        <Tag p={[hx, hy + top + (hito.total >= HITO.lamp ? 1.3 : 0.9), hz]}><span className="hito-tag">🪨 {hito.total}{who.map((u) => <span key={u}>{STONE[stoneOf(couple, u)].dot} {couple.players[u].name} {hito.today[u] ? '✅' : '⏳'}</span>)}</span></Tag></>}
      <Touch p={[px, py + 0.2, pz]} s={[2.6, 0.9, 2.8]} f={takeBath} /><Tag p={[px, py + 2.3, pz]} near={5}>{couple?.sierra?.bath?.[uid] >= day ? '♨️' : '♨️ ⚡'}</Tag>
      <Touch p={[sx, sy + 0.5, sz]} s={[2.2, 1.3, 2.2]} f={useSled} /><Tag p={[sx, sy + 1.7, sz]}>{pr.sled ? '🛷' : <>🔨 🪵 {SLED_FIX.wood} · 🧶 {SLED_FIX.cloth}</>}</Tag>
      {[0, 2].map((k) => { const a = groundY(L3.x, L3.z[k]), b = groundY(L3.x, L3.z[k + 1]); return <Touch key={k} p={[L3.x, (a + b) / 2 + 0.3, (L3.z[k] + L3.z[k + 1]) / 2]} s={[1.3, b - a + 1.2, Math.abs(L3.z[k] - L3.z[k + 1]) + 0.8]} f={() => useLadder(2)} />; })}
      <Tag p={[L3.x, groundY(L3.x, L3.z[3]) + 1.6, L3.z[3]]} near={4}>🪢</Tag>{pr.l2 && <Tag p={[L3.x, groundY(L3.x, L3.z[0]) + 2, L3.z[0]]} near={5}>🪜</Tag>}
    </>
  );
}

export default function SierraLake() {
  const couple = useGame((s) => s.couple), day = useGame((s) => dayUTC(s.now || serverNow())), pr = progress2(couple), lamp = progress(couple).lamp, hito = hitoInfo(couple, day);
  return (
    <group>
      <group position={AT}>
        {CHUNKS2.map((k) => <M key={k} k={k} file={F} mat={alpineGround} cast={k[0] === 't'} />)}
        <Water open={pr.lake} />
        {[0, 1, 2].map((i) => <M key={i} k={`fijo${i}`} file={F} mat={alpineStone} />)}<M k="vidrios" file={F} mat={LAMPMAT} cast={false} /><M k="hierbas" file={F} cast={false} /><M k="calzada" file={F} />
        <M k="hito" file={F} /><M k="poza" file={F} mat={poolMat} cast={false} />
        <M k="estaca2" file={F} /><M k={pr.l2 ? 'escala2' : 'escala2r'} file={F} />
        {pr.sled && <M k="tablas" file={F} />}
        <Hito {...hito} />{hito.total >= HITO.flags && <M k="banderines" file={F} cast={false} />}
        <Parked ready={pr.sled} />
      </group>
      <Steam />
      <Signs couple={couple} pr={pr} lamp={lamp} hito={hito} day={day} />
    </group>
  );
}
