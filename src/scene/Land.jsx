import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { pickedCrop, seedBlock } from '../game/varieties';
import { useGame } from '../store/gameStore';
import { ZONES, MAP, GRID, TILE } from '../game/constants';
import { idx } from '../game/worldGen';
import { isPlantable } from '../game/logic';
import { isRepeat, landLevel, landNow, tiresLand } from '../game/soil';
import { rbGeo } from './rb';
import { TILE_GEO } from './soilGeo';
import { zoneAvailable, zoneOwned } from '../game/actions';

/** Terrón de caballón: media esfera facetada (7×3 segmentos, 21 triángulos). Se escala por instancia (largo, alto, ancho). */
const ridgeGeo = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);

/** Nivel con el que se dibuja una parcela: 0 cansada · 1 buena (también sin estrenar, y los hongos, que no notan la tierra) · 2 rica. */
export const lookOf = (c, now) => (!c || (c.type && !tiresLand(c.type)) ? 1 : landLevel(landNow(c, now)));

const MAX_TILES = 1200, O = new THREE.Object3D(), K = new THREE.Color();
const H = (x, z, k) => (((x * 73856093) ^ (z * 19349663) ^ (k * 83492791)) >>> 0) % 1000 / 1000;
/** Los seis terrones de la casilla `n`. En la cansada se esconden: los sustituyen las placas agrietadas. */
function furrowTile(m, n, x, z, lv) {
  for (let r = 0; r < 3; r++) {
    for (let s = 0; s < 2; s++) {
      const i = n * 6 + r * 2 + s, h = H(x, z, r * 2 + s + 1), h2 = H(z, x, r * 2 + s + 7);
      // el central queda más bajo: las plantas nacen en el centro de la casilla (y≈0.08)
      const hh = (r === 1 ? 0.055 : 0.085) * (0.85 + h * 0.3);
      O.position.set(x + 0.25 + s * 0.5 + (h2 - 0.5) * 0.06, 0.03, z + 0.17 + r * 0.33 + (h - 0.5) * 0.025);
      O.rotation.set(0, (h2 - 0.5) * 0.12, 0);
      if (lv) O.scale.set(0.34 + h * 0.06, hh, 0.13 + h2 * 0.02); // 0,34 de semilargo: solapa con el terrón vecino
      else O.scale.setScalar(0.0001);
      O.updateMatrix();
      m.setMatrixAt(i, O.matrix);
      const c = lv === 2 ? (r === 1 ? '#3f2617' : '#4b2d1b') : r === 1 ? '#6c4632' : '#7a5139';
      m.setColorAt(i, K.set(c).offsetHSL((h - 0.5) * 0.015, -0.03, (h2 - 0.5) * (lv === 2 ? 0.03 : 0.06)));
    }
  }
}

/**
 * Surcos: 3 caballones por casilla, cada uno hecho de 2 terrones alargados que se solapan con algo de variación de
 * altura, giro y tono: se lee como tierra removida (no como tablones). Sombreado facetado y mate.
 * `looks`: un dígito por casilla (nivel de la tierra). Al cambiar, solo se reescriben las casillas que cambian.
 */
function Furrows({ tiles, looks }) {
  const ref = useRef(), drawn = useRef({});
  useEffect(() => {
    const m = ref.current; if (!m) return;
    const old = drawn.current, all = old.tiles !== tiles, n = Math.min(tiles.length, MAX_TILES);
    for (const a of [m.instanceMatrix, m.instanceColor]) if (all) a?.clearUpdateRanges();
    for (let i = 0; i < n; i++) {
      if (!all && old.looks[i] === looks[i]) continue;
      furrowTile(m, i, tiles[i][0], tiles[i][1], +looks[i]);
      if (!all) { m.instanceMatrix.addUpdateRange(i * 96, 96); m.instanceColor.addUpdateRange(i * 18, 18); }
    }
    drawn.current = { tiles, looks };
    m.count = n * 6; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tiles, looks]);
  return (
    <instancedMesh ref={ref} args={[ridgeGeo, null, 6 * MAX_TILES]} frustumCulled={false} castShadow receiveShadow>
      <meshStandardMaterial roughness={1} flatShading />
    </instancedMesh>
  );
}

const lookMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
/** Lo que distingue de un vistazo la tierra cansada (placas y grietas) o rica (paja y hojas): una llamada por nivel, y ninguna si no hay. */
function LandLook({ tiles, looks, level }) {
  const ref = useRef(), n = useMemo(() => looks.split(String(level)).length - 1, [looks, level]);
  useEffect(() => {
    const m = ref.current; if (!m) return;
    let i = 0;
    tiles.forEach(([x, z], j) => {
      if (+looks[j] !== level || i >= MAX_TILES) return;
      O.position.set(x + 0.5, 0, z + 0.5); O.rotation.set(0, Math.floor(H(x, z, 3) * 4) * Math.PI / 2, 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
      m.setColorAt(i, K.setScalar(0.94 + H(z, x, 5) * 0.12)); i++;
    });
    m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tiles, looks, level, n > 0]);
  return n > 0 && <instancedMesh ref={ref} args={[TILE_GEO[level], lookMat, MAX_TILES]} frustumCulled={false} receiveShadow />;
}

const RINGS = 400, ringGeo = new THREE.RingGeometry(0.36, 0.45, 28).rotateX(-Math.PI / 2);
/** Con una semilla en la mano: aro ámbar donde se repetiría cultivo. Aro verde: con compost, la tierra cansada; con 🫙, las plantas que dan semilla. */
function PlantMarks() {
  const seed = useGame((s) => (s.tool === 'plant' ? pickedCrop(s.seedSel) : null));
  return seed && (seed === 'compost' || seed === 'save' || tiresLand(seed)) ? <Marks seed={seed} /> : null;
}
function Marks({ seed }) {
  const ref = useRef(), mat = useRef();
  const crops = useGame((s) => s.crops), world = useGame((s) => s.world), buildings = useGame((s) => s.buildings), soil = useGame((s) => s.soil);
  const now = useGame((s) => Math.floor(s.now / 10000) * 10000);
  useEffect(() => {
    const m = ref.current; if (!m) return;
    let i = 0;
    for (const c of Object.values(crops)) {
      const on = seed === 'compost' ? lookOf(c, now) === 0 : seed === 'save' ? !seedBlock(c, now) : c.harvested && isRepeat(c, seed);
      if (!on || i >= RINGS || !isPlantable(world, buildings, c.x, c.z, null, soil)) continue;
      m.setMatrixAt(i++, O.matrix.makeTranslation(c.x + 0.5, 0.17, c.z + 0.5));
    }
    m.count = i; m.instanceMatrix.needsUpdate = true;
  }, [seed, crops, world, buildings, soil, now]);
  useFrame((s) => { mat.current.opacity = 0.75 + Math.sin(s.clock.elapsedTime * 3) * 0.15; });
  return (
    <instancedMesh ref={ref} args={[ringGeo, null, RINGS]} frustumCulled={false}>
      <meshBasicMaterial ref={mat} color={seed === 'compost' || seed === 'save' ? '#8fe08a' : '#ffb63d'} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

/** Tierra arada por vosotros (se pinta encima del terreno, sin reconstruirlo). */
export function TilledSoil() {
  const soil = useGame((s) => s.soil);
  const world = useGame((s) => s.world);
  const ref = useRef();
  const list = useMemo(() => Object.values(soil), [soil]);
  const base = useMemo(() => { const o = []; if (!world) return o; for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) if (world.tiles[idx(x, z)] === TILE.SOIL) o.push([x, z]); return o; }, [world]);
  const all = useMemo(() => [...base, ...list.map((o) => [o.x, o.z])], [base, list]);
  // Reloj grueso: una parcela que descansa cambia de nivel sola. `looks` es un texto: si nada cambia, no se redibuja nada.
  const crops = useGame((s) => s.crops), now = useGame((s) => Math.floor(s.now / 10000) * 10000);
  const looks = useMemo(() => all.map(([x, z]) => lookOf(crops[`${x}_${z}`], now)).join(''), [all, crops, now]);
  useEffect(() => {
    const m = ref.current; if (!m) return;
    const d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((o, i) => {
      d.position.set(o.x + 0.5, 0.025, o.z + 0.5); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, c.set('#5e3d2a').offsetHSL(0, 0, ((o.x * 7 + o.z * 13) % 5) * 0.006 - 0.012));
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [list]);
  return (
    <group>
      <instancedMesh ref={ref} args={[null, null, 2500]} frustumCulled={false} receiveShadow>
        <boxGeometry args={[0.99, 0.05, 0.99]} /><meshStandardMaterial roughness={1} />
      </instancedMesh>
      <Furrows tiles={all} looks={looks} />
      <LandLook tiles={all} looks={looks} level={0} />
      <LandLook tiles={all} looks={looks} level={2} />
      <PlantMarks />
    </group>
  );
}

// ---------------------------------------------------------------------------------------------------------------
//  Límites del terreno: cerca de madera + neblina que se espesa hacia dentro de lo que aún no es vuestro
// ---------------------------------------------------------------------------------------------------------------
const MIST_PX = 3; // píxeles de la textura de neblina por casilla
const OPEN_T = (t) => t !== TILE.VOID && t !== TILE.WATER;
const hashN = (x, z) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Casillas del mapa principal en una rejilla compacta MAP×MAP (el mundo guarda filas de GRID casillas). */
const mainTiles = (world) => { const o = new Uint8Array(MAP * MAP); for (let z = 0; z < MAP; z++) o.set(world.tiles.subarray(z * GRID, z * GRID + MAP), z * MAP); return o; };
/** Distancia (en casillas) de cada casilla VOID a la tierra que ya tenéis (transformada de distancia en dos pasadas). */
export function voidDistance(tiles) { // tiles: rejilla compacta MAP×MAP (ver mainTiles)
  const N = MAP, INF = 1e9, d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = tiles[i] === TILE.VOID ? INF : 0;
  const A = 1, B = Math.SQRT2;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x; if (!d[i]) continue;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + A);
    if (z > 0) { v = Math.min(v, d[i - N] + A); if (x > 0) v = Math.min(v, d[i - N - 1] + B); if (x < N - 1) v = Math.min(v, d[i - N + 1] + B); }
    d[i] = v;
  }
  for (let z = N - 1; z >= 0; z--) for (let x = N - 1; x >= 0; x--) {
    const i = z * N + x; if (!d[i]) continue;
    let v = d[i];
    if (x < N - 1) v = Math.min(v, d[i + 1] + A);
    if (z < N - 1) { v = Math.min(v, d[i + N] + A); if (x < N - 1) v = Math.min(v, d[i + N + 1] + B); if (x > 0) v = Math.min(v, d[i + N - 1] + B); }
    d[i] = v;
  }
  return d;
}

/** La neblina de lo no comprado, para que el paisaje de fuera del mapa la continúe (Rim.jsx): su textura, o una transparente si ya es todo vuestro. */
const NO_MIST = new THREE.DataTexture(new Uint8Array(4), 1, 1); NO_MIST.needsUpdate = true;
export const MIST_U = { value: NO_MIST };

/** El plano de la neblina y, en los bordes sur y este, un faldón hasta donde empieza el paisaje de fuera (sin él asomaba una raya de suelo). */
const mistGeo = (() => {
  const Y = 0.45, D = -0.4, M = MAP, E = MAP + 0.04; // E: un pelo por fuera de la pared de tierra, para que no parpadeen
  const quads = [[[0, Y, 0], [0, Y, E], [E, Y, E], [E, Y, 0]], [[0, Y, E], [0, D, E], [E, D, E], [E, Y, E]], [[E, Y, E], [E, D, E], [E, D, 0], [E, Y, 0]]];
  const g = new THREE.BufferGeometry(), p = quads.flat();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([x, , z]) => [x / M, 1 - z / M]), 2));
  g.setIndex(quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4))); return g;
})();

/** Neblina suave sobre lo no comprado: casi transparente junto a la cerca y densa a unas 8 casillas. Una sola malla. */
function EdgeMist({ world }) {
  const tex = useMemo(() => {
    if (!world) return null;
    const dist = voidDistance(mainTiles(world)), W = MAP * MIST_PX;
    if (!dist.some((v) => v > 0)) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = W;
    const g = cv.getContext('2d'), img = g.createImageData(W, W);
    const at = (x, z) => dist[Math.min(MAP - 1, Math.max(0, z)) * MAP + Math.min(MAP - 1, Math.max(0, x))];
    for (let pz = 0; pz < W; pz++) for (let px = 0; px < W; px++) {
      const fx = px / MIST_PX - 0.5, fz = pz / MIST_PX - 0.5, ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz;
      const dd = (at(ix, iz) * (1 - ax) + at(ix + 1, iz) * ax) * (1 - az) + (at(ix, iz + 1) * (1 - ax) + at(ix + 1, iz + 1) * ax) * az;
      const n = hashN(px >> 2, pz >> 2) * 0.5 + hashN(px >> 3, (pz >> 3) + 99) * 0.5;
      const a = dd <= 0 ? 0 : smooth(0.4, 8.5, dd + (n - 0.5) * 2.2) * 0.93;
      const o = (pz * W + px) * 4;
      img.data[o] = 246; img.data[o + 1] = 241; img.data[o + 2] = 232; img.data[o + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }, [world]);
  useEffect(() => { MIST_U.value = tex || NO_MIST; return () => { MIST_U.value = NO_MIST; tex?.dispose(); }; }, [tex]);
  if (!tex) return null;
  return (
    <mesh geometry={mistGeo} raycast={() => null} renderOrder={2}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

const postGeo = new THREE.BoxGeometry(0.12, 0.62, 0.12);
const railGeo = new THREE.BoxGeometry(1.0, 0.07, 0.05);
const fenceMat = new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 1 });
const postMat = new THREE.MeshStandardMaterial({ color: '#9a6d43', roughness: 1 });

/** Cerca de madera en cada lado de casilla entre vuestra tierra y lo no comprado (con hueco en las puertas). */
function EdgeFence({ world }) {
  const segs = useMemo(() => {
    const o = [];
    if (!world) return o;
    const T = world.tiles, at = (x, z) => (x < 0 || z < 0 || x >= MAP || z >= MAP ? -1 : T[idx(x, z)]);
    const doors = Object.values(ZONES).map((zn) => zn.door || zn.gate).filter(Boolean);
    const inDoor = (x, z) => doors.some(([a, b, c, d]) => x >= a - 0.5 && x <= c + 0.5 && z >= b - 0.5 && z <= d + 0.5);
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
      if (!OPEN_T(at(x, z))) continue;
      // lado este, oeste, sur y norte de la casilla: [x del centro del lado, z, horizontal?]
      for (const [dx, dz, cx, cz, horiz] of [[1, 0, x + 1, z + 0.5, false], [-1, 0, x, z + 0.5, false], [0, 1, x + 0.5, z + 1, true], [0, -1, x + 0.5, z, true]]) {
        if (x + dx < 0 || z + dz < 0) continue; // norte y oeste: ahí están los acantilados (Valley.jsx)
        const nb = at(x + dx, z + dz); // -1 = fuera del mapa: también lleva cerca
        if ((nb !== TILE.VOID && nb !== -1) || inDoor(cx, cz)) continue;
        o.push([cx, cz, horiz]);
      }
    }
    return o;
  }, [world]);
  const posts = useRef(), rails = useRef();
  useEffect(() => {
    const P = posts.current, R = rails.current; if (!P || !R) return;
    const d = new THREE.Object3D(), seen = new Set();
    let np = 0, nr = 0;
    for (const [cx, cz, horiz] of segs) {
      const wob = (hashN(cx * 7, cz * 7) - 0.5) * 0.06;
      for (const y of [0.24, 0.46]) {
        d.position.set(cx, y + wob * 0.3, cz); d.rotation.set(0, horiz ? wob : Math.PI / 2 + wob, (hashN(cx, cz) - 0.5) * 0.05); d.updateMatrix(); R.setMatrixAt(nr++, d.matrix);
      }
      for (const s of [-0.5, 0.5]) {
        const px = horiz ? cx + s : cx, pz = horiz ? cz : cz + s, k = `${px},${pz}`;
        if (seen.has(k)) continue; seen.add(k);
        d.position.set(px, 0.29, pz); d.rotation.set(0, hashN(px * 3, pz * 3) * 0.6, 0); d.updateMatrix(); P.setMatrixAt(np++, d.matrix);
      }
    }
    P.count = np; R.count = nr;
    P.instanceMatrix.needsUpdate = R.instanceMatrix.needsUpdate = true;
    P.boundingSphere = R.boundingSphere = null;
  }, [segs]);
  if (!segs.length) return null;
  return (
    <group>
      <instancedMesh ref={posts} args={[postGeo, postMat, segs.length * 2 + 4]} castShadow receiveShadow />
      <instancedMesh ref={rails} args={[railGeo, fenceMat, segs.length * 2]} castShadow receiveShadow />
    </group>
  );
}

/** Cerca, neblina, cartel y puerta sobre las ampliaciones aún sin comprar. */
export function LockedZones() {
  const couple = useGame((s) => s.couple);
  const world = useGame((s) => s.world);
  const open = () => useGame.getState().set({ panel: 'land' });
  return (
    <group>
      <EdgeMist world={world} />
      <EdgeFence world={world} />
      {Object.values(ZONES).filter((z) => !z.isle && !zoneOwned(couple, z.id)).map((z) => {
        const [x0, z0, x1, z1] = z.rect, w = x1 - x0, d = z1 - z0;
        const ok = zoneAvailable(couple, z.id);
        return (
          <group key={z.id}>
            <Html position={[x0 + w / 2, 2.2, z0 + d / 2]} center zIndexRange={[6, 0]}>
              <button className={`zone-tag ${ok ? '' : 'dim'}`} onClick={open}>🔒 {z.emoji} {z.label}<small>🪙 {z.coins}</small></button>
            </Html>
            {(z.gate || z.door) && (
              <Html position={[((z.gate || z.door)[0] + (z.gate || z.door)[2]) / 2, 1.8, ((z.gate || z.door)[1] + (z.gate || z.door)[3]) / 2]} center zIndexRange={[5, 0]}>
                <button className="zone-tag small" onClick={open}>🗺️ {t0()}</button>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
import { t } from '../i18n';
const t0 = () => t("Terreno en venta");
