import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../store/gameStore';
import { cropInfo } from '../game/logic';
import { cropTrouble } from '../game/garden';
import { varietyOf } from '../game/varieties';
import { cropInteract, openSeeds } from '../game/actions';
import { place, usePlaces } from './placeGeo';
import { MOUND, MOUND_GEO } from './soilGeo';
import { lookOf } from './Land';

const plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
// Frutos del Tomate Farol: el color de cada vértice también da la luz. La intensidad la pone la hora.
const lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#ff8a2a', emissiveIntensity: 0 });
lampMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 1.5;'); };
export const lampGlow = (hour) => (hour < 6 || hour > 20 ? 0.9 : hour > 18.5 ? 0.5 : 0);
const soil = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
const SOIL = { dry: soil('#8a5e3c'), wet: soil('#52361f'), done: soil('#6b4630') };
const LAND_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });

/** Fase del modelo: 0 brote (recién sembrado), 1 joven, 2 con flor o fruto verde, 3 maduro. */
export const cropPhase = (stage, p) => (stage === 4 ? 3 : stage < 2 || p < 0.1 ? 0 : p < 0.5 ? 1 : 2);

// ---------- Piezas pequeñas: un color por vértice para que todas compartan material ----------
const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const at = (g, p, rot = [0, 0, 0]) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
const ring = (n, rad, fn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return fn(Math.cos(a) * rad, Math.sin(a) * rad, i); });
const flat = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, ...o });
const SMALL = {
  bud: [paint(at(new THREE.IcosahedronGeometry(0.06, 1), [0, 0.12, 0]), '#86c556'), flat()], // mientras carga el modelo
  pest: [mergeGeometries(ring(3, 0.24, (x, z, i) => mergeGeometries([-0.07, -0.02, 0.03, 0.08].map((k, j) => at(paint(new THREE.IcosahedronGeometry(0.036, 1), j === 3 ? '#7a4a2a' : j % 2 ? '#a7c93a' : '#d6df4f'), [k, j % 2 ? 0.02 : 0, 0]))).applyMatrix4(new THREE.Matrix4().makeRotationY(i * 2.1).setPosition(x, 0.2 + i * 0.08, z)))), flat()],
  frost: [mergeGeometries(ring(5, 0.27, (x, z, i) => at(paint(new THREE.OctahedronGeometry(0.07, 0), '#d3efff'), [x, 0.16 + (i % 2) * 0.12, z], [0.3 * i, i, 0.2]))), flat({ roughness: 0.2, emissive: '#8fd0ff', emissiveIntensity: 0.35 })],
  lost: [mergeGeometries([-0.12, 0.02, 0.13].map((x, i) => at(paint(new THREE.CylinderGeometry(0.0175, 0.025, 0.26, 6), '#8a6b45'), [x, 0.17, 0.05 * (i - 1)], [0.5 - i * 0.5, 0, 0.7 - i * 0.7]))), flat({ flatShading: false })],
};
const basic = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const cone = new THREE.ConeGeometry(0.07, 0.18, 5).translate(0, 1.02, 0);
Object.assign(SMALL, { pestTip: [cone, basic('#e8553f')], frostTip: [cone, basic('#5fb4f0')], drop: [new THREE.SphereGeometry(0.03, 6, 4).translate(0, 0.2, 0), new THREE.MeshBasicMaterial({ color: '#8ad0ff' })], spark: [new THREE.OctahedronGeometry(0.07, 0), basic('#ffe27a')] });
const SHADOW = new Set(['pest', 'frost', 'lost', 'bud']);
// Lo que recibe el toque: una caja por parcela, sin dibujar
const HIT = [new THREE.BoxGeometry(0.92, 0.62, 0.92).translate(0, 0.31, 0), new THREE.MeshBasicMaterial({ visible: false })];

const O = new THREE.Object3D(), M = new THREE.Matrix4(), SC = new THREE.Vector3(), POP = new Map(); // POP: «salto» de escala en curso, por parcela
/** Mismo dibujo repetido en muchas parcelas: una sola llamada. `move`: 'plant' se mece con el viento y salta al crecer; 'spark' flota. */
function Batch({ geo, mat, list, move, shadow, ...on }) {
  const ref = useRef(), cap = Math.max(16, 2 ** Math.ceil(Math.log2(list.length)));
  const write = (t, dt) => {
    const m = ref.current; if (!m) return;
    list.forEach((e, i) => {
      O.position.set(e.x + 0.5, 0.02, e.z + 0.5); O.rotation.set(0, 0, 0); O.scale.setScalar(1);
      if (move === 'spark') { O.position.y += 1.15 + Math.sin(t * 3) * 0.08; O.rotation.y = t * 2; }
      if (move === 'plant') {
        const a = 0.012 + e.stage * 0.012;
        O.position.y += 0.06; O.rotation.set(Math.cos(t * 1.2 + e.z * 0.9) * a * 0.7, 0, Math.sin(t * 1.5 + e.x * 0.7 + e.z) * a);
        const pop = POP.get(e.id);
        if (pop > 0) { if (dt) POP.set(e.id, Math.max(0, pop - dt * 2.4)); const k = 1 - pop; O.scale.setScalar(1 + 0.28 * Math.sin(k * Math.PI) * (1 - k * 0.3)); }
        O.updateMatrix(); M.makeRotationY(e.turn).scale(SC.setScalar(e.k)); O.matrix.multiply(M);
      } else O.updateMatrix();
      m.setMatrixAt(i, O.matrix);
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => { write(0, 0); ref.current?.computeBoundingSphere(); });
  useFrame((s, dt) => { if (move) write(s.clock.elapsedTime, dt); });
  return <instancedMesh key={cap} ref={ref} args={[geo, mat, cap]} frustumCulled={false} castShadow={!!shadow} receiveShadow={shadow === 2} raycast={on.onClick ? undefined : noRay} {...on} />;
}
const noRay = () => null;

/** Reparte las parcelas en montones que se dibujan igual: clave → { geo, mat, list, move, shadow }. */
function useBatches(crops, now, ready, vrReady) {
  const stages = useRef(new Map());
  return useMemo(() => {
    const out = new Map(), seen = stages.current;
    const add = (key, geo, mat, e, move, shadow) => { if (!out.has(key)) out.set(key, { key, geo, mat, list: [], move, shadow }); out.get(key).list.push(e); };
    const small = (k, e, move) => add(k, ...SMALL[k], e, move, SHADOW.has(k) ? 1 : 0);
    for (const c of crops) {
      const info = cropInfo(c, now), trouble = cropTrouble(c, now), lost = trouble === 'lost', e = { id: c.id, x: c.x, z: c.z, stage: info.stage };
      const was = seen.get(c.id);
      if (was === undefined ? c.plantedAt && now - c.plantedAt < 8000 : info.stage > was) POP.set(c.id, 1);
      seen.set(c.id, info.stage);
      const state = c.harvested ? 'done' : c.wateredAt ? 'wet' : 'dry', look = lookOf(c, now), land = MOUND_GEO[look];
      add(`m${land ? look : ''}${state}`, land ? land[state] : MOUND, land ? LAND_MAT : SOIL[state], e, null, 2);
      if (info.stage === 1) small('drop', e);
      if (lost) { small('lost', e); continue; }
      if (trouble) { small(trouble, e); small(`${trouble}Tip`, e); }
      if (info.stage === 4) small('spark', e, 'spark');
      if (c.harvested) continue;
      // Planta de Blender (tools/blender/huerto.py): una malla por cultivo y fase. Crece un poco dentro de cada fase.
      // Las variedades (tools/blender/semillas.py) tienen planta propia en las dos últimas fases; antes, y mientras carga su fichero, se ve la madre.
      const ph = cropPhase(info.stage, info.p), vr = ph > 1 && vrReady ? varietyOf(c) : null, own = vr && place(vr + ph, 'semillas');
      const key = own ? vr + ph : c.type + ph, geo = own || (ready && place(key, 'huerto'));
      if (!geo) { small('bud', e); continue; }
      const [a, b] = [[0, 0.1], [0.1, 0.5], [0.5, 1], [1, 2]][ph];
      e.k = ph === 3 ? 1.12 : 0.92 + 0.2 * Math.min(1, Math.max(0, (info.p - a) / (b - a)));
      // cada mata mira a un lado; los girasoles, hacia la cámara
      e.turn = c.type === 'sunflower' ? Math.PI / 4 + ((c.x * 7 + c.z * 3) % 5 - 2) * 0.12 : c.x * 2.4 + c.z * 1.7;
      add(key, geo, plantMat, e, 'plant', 2);
      const lamp = own && place(`${key}.luz`, 'semillas');
      if (lamp) add(`${key}.luz`, lamp, lampMat, e, 'plant', 1);
    }
    for (const id of seen.keys()) if (!crops.some((c) => c.id === id)) { seen.delete(id); POP.delete(id); }
    return [...out.values()];
  }, [crops, now, ready, vrReady]);
}

const saving = (g) => g.tool === 'plant' && g.seedSel === 'save';
const canTouch = () => { const g = useGame.getState(); return g.tool === 'interact' || saving(g); };
export default function Crops() {
  const map = useGame((s) => s.crops), crops = useMemo(() => Object.values(map), [map]);
  // Reloj grueso: el aspecto solo cambia cada varios segundos; con `s.now` se rehacía todo cada segundo.
  const now = useGame((s) => Math.floor(s.now / 3000) * 3000), ready = usePlaces('huerto');
  const any = useMemo(() => crops.some((c) => !c.harvested && varietyOf(c)), [crops]), vrReady = usePlaces(any ? 'semillas' : null) && any;
  const batches = useBatches(crops, now, ready, vrReady);
  useFrame(() => { lampMat.emissiveIntensity = lampGlow(useGame.getState().env.hour); });
  if (!crops.length) return null;
  return (
    <group>
      {batches.map(({ key, ...b }) => <Batch key={key} {...b} />)}
      <Batch geo={HIT[0]} mat={HIT[1]} list={crops}
        onClick={(e) => { if (!canTouch() || !crops[e.instanceId]) return; e.stopPropagation(); (saving(useGame.getState()) ? openSeeds : cropInteract)(crops[e.instanceId].id); }}
        onPointerOver={() => { if (canTouch()) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }} />
    </group>
  );
}
