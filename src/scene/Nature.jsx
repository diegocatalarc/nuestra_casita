import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { NODE_DEFS, TILE, MAP } from '../game/constants';
import { SEASON_COLORS } from '../game/lighting';
import { nodeAlive } from '../game/logic';
import { gatherNode } from '../game/actions';
import { idx } from '../game/worldGen';
import { hashStr, mulberry32 } from '../game/rng';
import { useKGeo } from '../game/models';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { WIND, WIND_BY_WEATHER, windMaterial } from './wind';
import { applySnow, SNOW_U } from './snow';
import { L as LIGHT } from '../game/lighting';

/** Material con balanceo de viento (ver wind.js). base=true: textura/colores del modelo (sin flatShading). */
function swayMaterial(amp, base = false, opts = {}) {
  return windMaterial(amp, { flatShading: !base, ...opts });
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const eul = new THREE.Euler();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const col = new THREE.Color();

// Marrón cálido del tronco del pino (sustituye al naranja-rojizo del colormap de Kenney)
const TRUNK_BROWN = new THREE.Color('#7a5238');
// Luminancia lineal del tono medio del tronco en el colormap (204,120,84): referencia para conservar su sombreado
const TRUNK_REF_LUM = (() => { const c = new THREE.Color().setRGB(204 / 255, 120 / 255, 84 / 255, THREE.SRGBColorSpace); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; })();

/**
 * Parchea (encadenando con el viento) el material del pino de Kenney: el tronco ocupa la columna u≈0.84 del colormap
 * (la copa usa u≈0.34 en las 4 estaciones), así que `vMapUv.x > 0.6` lo detecta sin coste extra. Ahí se pone un marrón
 * cálido conservando el sombreado del mapa y NO se aplica el tinte por instancia (solo a la copa).
 */
function patchPineTrunk(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, rend) => {
    prev(sh, rend);
    sh.uniforms.uTrunk = { value: TRUNK_BROWN };
    sh.uniforms.uTrunkRef = { value: TRUNK_REF_LUM };
    sh.fragmentShader = 'uniform vec3 uTrunk;\nuniform float uTrunkRef;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
#if defined(USE_MAP) && defined(USE_COLOR)
  if (vMapUv.x > 0.6) {
    float tl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / uTrunkRef;
    diffuseColor.rgb = uTrunk * clamp(tl, 0.55, 1.35);
  } else {
    diffuseColor.rgb *= vColor.rgb;
  }
#else
  #include <color_fragment>
#endif`);
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => key.call(mat) + 'pineTrunk';
  return mat;
}

// Variación de tinte de la copa del pino por instancia. r: aleatorios 0..1 deterministas; dens: 0 (linde) .. 1 (bosque denso)
// En otoño el bosque sigue siendo de hoja perenne (verdes apagados) con algún alerce dorado: contrasta con las copas naranjas
const AUTUMN_TINTS = [[1.2, 0.72, 0.72], [1.7, 0.78, 0.62], [0.95, 0.66, 0.78], [2.6, 0.84, 0.5], [5.2, 0.86, 0.35]];
function pineTint(out, season, r0, r1, dens) {
  if (season === 2) {
    const a = AUTUMN_TINTS[Math.floor(r0 * AUTUMN_TINTS.length) % AUTUMN_TINTS.length];
    const v = 0.9 + r1 * 0.2;
    out.setRGB(a[0] * v, a[1] * v, a[2] * v);
  } else if (season === 3) {
    const v = 0.95 + r1 * 0.08;
    out.setRGB(v * (0.8 + r0 * 0.25), v * (0.68 + r0 * 0.1), v * 1.15); // verde azulado; la nieve la pone el sombreador (snow.js)
  } else {
    // r0: 0 = verde azulado oscuro .. 1 = verde amarillento claro
    const val = 0.86 + r1 * 0.2;
    out.setRGB(THREE.MathUtils.lerp(0.86, 1.1, r0) * val, THREE.MathUtils.lerp(0.96, 1.05, r0) * val, THREE.MathUtils.lerp(1.04, 0.84, r0) * val);
  }
  // profundidad: dentro del bosque más oscuro y apagado, en la linde más claro
  const lum = (out.r + out.g + out.b) / 3;
  const k = season === 3 ? 0.5 : 1;
  out.r += (lum - out.r) * 0.18 * dens * k; out.g += (lum - out.g) * 0.18 * dens * k; out.b += (lum - out.b) * 0.18 * dens * k;
  out.multiplyScalar(1.06 - 0.24 * dens * k);
  return out;
}

/** Cabeza de flor: 5 pétalos (planos inclinados) y un centro amarillo; radio 1. El color de instancia tiñe los pétalos. */
function makeFlowerGeo() {
  const pos = [], colr = [], nrm = [];
  const P = 5, tilt = 0.35, w = 0.32;
  const tri = (a, b, c, ca) => { for (const v of [a, b, c]) { pos.push(...v); nrm.push(0, 1, 0); colr.push(...ca); } };
  for (let i = 0; i < P; i++) {
    const a = (i / P) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, pz = ca; // perpendicular
    const r0 = 0.12, r1 = 1, y1 = Math.sin(tilt);
    const A = [ca * r0, 0, sa * r0], B = [ca * 0.55 + px * w, y1 * 0.5, sa * 0.55 + pz * w], C = [ca * r1, y1, sa * r1], D = [ca * 0.55 - px * w, y1 * 0.5, sa * 0.55 - pz * w];
    const pc = [1, 1, 1];
    tri(A, B, C, pc); tri(A, C, D, pc);
  }
  const Y = [1.6, 1.25, 0.35]; // centro (se multiplica por el tinte de instancia: amarillo cálido)
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
    tri([0, 0.12, 0], [Math.cos(a1) * 0.24, 0.06, Math.sin(a1) * 0.24], [Math.cos(a0) * 0.24, 0.06, Math.sin(a0) * 0.24], Y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return g;
}

// Tipos de árbol de hoja ancha: copas (dx, dy, dz, escala x, escala y) relativas a la altura del tronco
const BROAD_TYPES = [
  [[0, 1.3, 0, 1, 0.9], [0.32, 1.62, 0.12, 0.72, 0.68], [-0.3, 1.55, -0.14, 0.66, 0.62]], // roble: copa ancha de tres grupos
  [[0, 1.25, 0, 0.62, 1.05], [0.04, 1.85, 0.02, 0.5, 0.9], [-0.03, 2.3, 0, 0.34, 0.6]], // álamo: alto y estrecho
  [[0, 1.2, 0, 0.92, 0.82], [0.28, 1.45, -0.2, 0.62, 0.6], [-0.18, 1.72, 0.18, 0.58, 0.56]], // frutal: bajo y redondeado
];

function put(mesh, i, x, y, z, sx, sy, sz, ry = 0) {
  eul.set(0, ry, 0); q.setFromEuler(eul);
  m4.compose(v3.set(x, y, z), q, s3.set(sx, sy, sz));
  mesh.setMatrixAt(i, m4);
}

export default function Nature() {
  const world = useGame((s) => s.world);
  const nodesState = useGame((s) => s.nodes);
  const season = useGame((s) => s.env.season);
  const tick = useGame((s) => Math.floor(s.now / 5000));
  // amp = balanceo por metro de altura: copas y pinos suaves, hierba y flores más
  const swayTree = useMemo(() => applySnow(swayMaterial(0.022), { lo: 0.1, hi: 0.5 }), []);
  const swayGrass = useMemo(() => swayMaterial(0.2), []);
  const swayFlower = useMemo(() => swayMaterial(0.2, true, { roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }), []);
  useFrame((st, dt) => {
    WIND.uTime.value = st.clock.elapsedTime;
    const w = WIND_BY_WEATHER[LIGHT.weather] ?? 1; // el viento sube y baja poco a poco con el clima
    SNOW_U.uSnow.value = LIGHT.season === 3 ? 1 : 0;
    WIND.uWind.value += (w - WIND.uWind.value) * Math.min(1, dt * 0.8);
  });
  // Pino de Kenney (CC0) con paleta estacional
  const treeGeo = useKGeo('tree');
  const treeMaps = useMemo(() => ['spring', 'summer'].map((n) => {
    const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}models/Textures/colormap_${n}.png`);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
  }), []);
  const kMat = useMemo(() => applySnow(patchPineTrunk(swayMaterial(0.02, true, { map: treeMaps[1] })), { lo: 0.3, hi: 0.55 }), [treeMaps]);
  useLayoutEffect(() => { kMat.map = treeMaps[season === 0 ? 0 : 1]; kMat.needsUpdate = true; }, [season, kMat, treeMaps]);

  // Geometrías y materiales compartidos por todos los bloques
  const G = useMemo(() => ({
    trunk: new THREE.CylinderGeometry(0.1, 0.15, 0.9, 6), round: new THREE.IcosahedronGeometry(0.55, 1),
    rock: new THREE.DodecahedronGeometry(0.6, 0), crystal: new THREE.OctahedronGeometry(0.7, 0), clay: new THREE.CylinderGeometry(0.6, 0.9, 1, 8),
    cotton: new THREE.IcosahedronGeometry(0.7, 0), ico1: new THREE.IcosahedronGeometry(1, 0), petals: makeFlowerGeo(), stem: new THREE.CylinderGeometry(1, 1, 1, 4),
  }), []);
  const M = useMemo(() => ({
    vc: applySnow(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), { lo: 0.35, hi: 0.7 }),
    crystal: new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.2, emissive: '#6a8cff', emissiveIntensity: 0.55, flatShading: true }),
  }), []);

  const groups = useMemo(() => {
    const g = { tree: [], rock: [], crystal: [], clay: [], flower: [], cotton: [] };
    for (const n of world.nodes) g[n.type].push(n);
    // Los pinos (tile de bosque) y los árboles de copa no comparten capas: así no se dibujan instancias ocultas.
    g.pine = []; g.broad = []; g.treeRef = g.tree.map((n) => (world.tiles[idx(n.x, n.z)] === TILE.FOREST ? { pine: true, k: g.pine.push(n) - 1 } : { pine: false, k: g.broad.push(n) - 1 }));
    g.flower3 = g.flower.flatMap((n) => [n, n, n]);
    g.wild = world.tufts.filter((_, i) => i % 7 === 0);
    // Matorral en la linde: casillas de bosque que tocan terreno abierto llevan 1–2 arbustos desplazados hacia fuera
    g.bush = [];
    const F = (x, z) => x >= 0 && z >= 0 && x < MAP && z < MAP && world.tiles[idx(x, z)] === TILE.FOREST;
    const OPEN = new Set([TILE.GRASS, TILE.MEADOW]);
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
      if (!F(x, z)) continue;
      const rnd = mulberry32(hashStr(`bush${x},${z}`));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = x + dx, tz = z + dz;
        if (tx < 0 || tz < 0 || tx >= MAP || tz >= MAP || !OPEN.has(world.tiles[idx(tx, tz)])) continue;
        const n = rnd() < 0.55 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const along = (rnd() - 0.5) * 0.8;
          g.bush.push({ x: x + 0.5 + dx * 0.38 + dz * along, z: z + 0.5 + dz * 0.38 + dx * along, s: 0.7 + rnd() * 0.6, v: rnd(), ry: rnd() * 6.28 });
        }
      }
    }
    return g;
  }, [world]);
  const P = useMemo(() => {
    const pt = (n) => [n.x + 0.5, n.z + 0.5];
    return {
      trunk: makeChunks(groups.tree.map(pt)), pine: makeChunks(groups.pine.map(pt)), broad: makeChunks(groups.broad.map(pt)),
      rock: makeChunks(groups.rock.map(pt)), crystal: makeChunks(groups.crystal.map(pt)), clay: makeChunks(groups.clay.map(pt)), cotton: makeChunks(groups.cotton.map(pt)),
      flower: makeChunks(groups.flower3.map(pt)), bush: makeChunks(groups.bush.map((b) => [b.x, b.z])), wild: makeChunks(groups.wild.map((t) => [t.x, t.z])),
    };
  }, [groups, world]);
  const r = {
    trunk: useChunkSet(P.trunk), kpine: useChunkSet(P.pine), round: useChunkSet(P.broad), round2: useChunkSet(P.broad), round3: useChunkSet(P.broad), bush: useChunkSet(P.bush),
    rock: useChunkSet(P.rock), crystal: useChunkSet(P.crystal), clay: useChunkSet(P.clay), cotton: useChunkSet(P.cotton),
    flower: useChunkSet(P.flower), stem: useChunkSet(P.flower), wild: useChunkSet(P.wild), wildStem: useChunkSet(P.wild),
  };

  // Árboles y piezas (se recalculan al cambiar estado de nodos / estación)
  useLayoutEffect(() => {
    const now = useGame.getState().now;
    const upd = (m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.refresh(); };
    const HIDE = (set, i, x, z) => put(set, i, x, -5, z, 0.001, 0.001, 0.001);

    groups.tree.forEach((n, i) => {
      const alive = nodeAlive(n, nodesState, now);
      const { pine, k } = groups.treeRef[i];
      const sc = 0.85 + n.v * 0.5, ry = n.v * 6.28;
      // desplazamiento visual dentro del casillero (±0.22), determinista por nodo y común a todas las capas del árbol
      const rnd = mulberry32(hashStr(n.key));
      const x = n.x + 0.5 + (rnd() - 0.5) * 0.44, z = n.z + 0.5 + (rnd() - 0.5) * 0.44;
      if (pine) {
        const rs = rnd(), rh = rnd(), rw = rnd(), rc = rnd(), rv = rnd();
        if (alive) {
          // pino de Kenney (incluye tronco): tamaño y proporción variables
          const ps = 1.2 * (0.75 + rs * 0.6);
          put(r.kpine.current, k, x, 0, z, ps * (1 + (rw - 0.5) * 0.24), ps * (1 + (rh - 0.5) * 0.24), ps * (1 + (rw - 0.5) * 0.24), ry);
          let dn = 0; // casillas de bosque en 5x5 alrededor (incluida la propia): profundidad dentro del bosque
          for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
            const tx = n.x + dx, tz = n.z + dz;
            if (tx >= 0 && tz >= 0 && tx < MAP && tz < MAP && world.tiles[idx(tx, tz)] === TILE.FOREST) dn++;
          }
          pineTint(col, season, rc, rv, THREE.MathUtils.clamp((dn - 8) / 17, 0, 1));
          r.kpine.current.setColorAt(k, col);
          HIDE(r.trunk.current, i, x, z);
        } else {
          // talado: solo queda el tocón
          HIDE(r.kpine.current, k, x, z);
          put(r.trunk.current, i, x, 0.15, z, sc, 0.3, sc, ry);
        }
      } else {
        const leaf = SEASON_COLORS.leaves[season][Math.floor(n.v * 3) % 3];
        const type = BROAD_TYPES[Math.floor(rnd() * BROAD_TYPES.length) % BROAD_TYPES.length];
        const lv = (rnd() - 0.5) * 0.08; // brillo propio de cada árbol
        const layers = [r.round, r.round2, r.round3];
        if (alive) {
          const th = type === BROAD_TYPES[1] ? 1.15 : 1; // el álamo tiene tronco algo más alto
          put(r.trunk.current, i, x, 0.45 * sc * th, z, sc * 0.9, sc * th, sc * 0.9, ry);
          const c = Math.cos(ry), s0 = Math.sin(ry);
          type.forEach(([dx, dy, dz, sxz, sy], j) => {
            put(layers[j].current, k, x + (dx * c - dz * s0) * sc, dy * sc * th, z + (dx * s0 + dz * c) * sc, sxz * sc, sy * sc, sxz * sc, ry + j);
            layers[j].current.setColorAt(k, col.set(leaf).offsetHSL(j * 0.006, 0.02 * j, lv + j * 0.045)); // las copas altas, más claras (les da el sol)
          });
        } else {
          layers.forEach((l) => { HIDE(l.current, k, x, z); l.current.setColorAt(k, col.set(leaf)); });
          put(r.trunk.current, i, x, 0.15, z, sc, 0.3, sc, ry);
        }
      }
      r.trunk.current.setColorAt(i, col.set('#8a5e3c'));
    });
    ['trunk', 'kpine', 'round', 'round2', 'round3'].forEach((k) => upd(r[k].current));

    // Matorral de la linde: verde oscuro (otoño cobrizo, invierno nevado)
    const BUSH = [['#4f8f3f', '#5c9a45', '#6aa04a'], ['#3f7d3a', '#4a8a3e', '#57923f'], ['#9a6a2e', '#b0702c', '#7f6a34'], ['#5f8a72', '#6d957c', '#567f6b']][season];
    groups.bush.forEach((b, i) => {
      put(r.bush.current, i, b.x, 0.16 * b.s, b.z, 0.42 * b.s, 0.34 * b.s, 0.42 * b.s, b.ry);
      r.bush.current.setColorAt(i, col.set(BUSH[Math.floor(b.v * 3) % 3]));
    });
    upd(r.bush.current);

    const simple = (list, ref, y, sx, sy, sz) => list.forEach((n, i) => {
      const alive = nodeAlive(n, nodesState, now);
      const sc = alive ? 1 : 0.001;
      put(ref.current, i, n.x + 0.5, y * sc, n.z + 0.5, sx * sc * (0.8 + n.v * 0.5), sy * sc * (0.8 + n.v * 0.5), sz * sc * (0.8 + n.v * 0.5), n.v * 6.28);
    });
    simple(groups.rock, r.rock, 0.2, 0.55, 0.42, 0.5);
    simple(groups.crystal, r.crystal, 0.4, 0.35, 0.7, 0.35);
    simple(groups.clay, r.clay, 0.08, 0.5, 0.25, 0.5);
    simple(groups.cotton, r.cotton, 0.28, 0.4, 0.4, 0.4);
    groups.rock.forEach((n, i) => r.rock.current.setColorAt(i, col.set(season === 3 ? '#9aa3ad' : '#a8a39c').offsetHSL(0, 0, (n.v - 0.5) * 0.1)));
    groups.crystal.forEach((n, i) => r.crystal.current.setColorAt(i, col.set(['#8fd3ff', '#c9a6ff', '#ff9ed2'][Math.floor(n.v * 3) % 3])));
    groups.clay.forEach((n, i) => r.clay.current.setColorAt(i, col.set('#c9805a')));
    groups.cotton.forEach((n, i) => r.cotton.current.setColorAt(i, col.set('#fffaf0')));
    ['rock', 'crystal', 'clay', 'cotton'].forEach((k) => upd(r[k].current));

    // Flores: 3 flores por nodo
    groups.flower.forEach((n, i) => {
      const alive = nodeAlive(n, nodesState, now);
      for (let k = 0; k < 3; k++) {
        const a = n.v * 6.28 + k * 2.1;
        const x = n.x + 0.5 + Math.cos(a) * 0.22, z = n.z + 0.5 + Math.sin(a) * 0.22;
        const sc = alive ? 1 : 0.001;
        put(r.stem.current, i * 3 + k, x, 0.12 * sc, z, 0.05 * sc, 0.24 * sc, 0.05 * sc);
        put(r.flower.current, i * 3 + k, x, 0.25 * sc, z, 0.16 * sc, 0.16 * sc, 0.16 * sc, a * 1.7);
        r.flower.current.setColorAt(i * 3 + k, col.set(['#f7a8c4', '#fff3b0', '#ffffff', '#c9a6f0', '#f6a07a'][(hashStr(n.key) + k) % 5]));
        r.stem.current.setColorAt(i * 3 + k, col.set('#5f9a4a'));
      }
    });
    upd(r.flower.current); upd(r.stem.current);
  }, [groups, nodesState, season, tick, world]);

  // Florecillas silvestres sobre la hierba (la hierba en sí está en Grass.jsx)
  useLayoutEffect(() => {
    // florecillas silvestres: una de cada 7 matas lleva una flor
    const WILD = ['#f7a8c4', '#fff6c4', '#ffffff', '#cbb2f2', '#ffb48a'];
    world.tufts.forEach((t, i) => {
      if (i % 7) return;
      const n = i / 7;
      const sc = (0.9 + (i % 3) * 0.15) * (season === 0 ? 1.35 : season === 3 ? 0.001 : 1); // más y mayores en primavera; ninguna bajo la nieve
      put(r.wildStem.current, n, t.x + 0.07, 0.11 * sc, t.z, season === 3 ? 0.0001 : 0.02, 0.22 * sc, season === 3 ? 0.0001 : 0.02);
      put(r.wild.current, n, t.x + 0.07, 0.23 * sc, t.z, 0.09 * sc, 0.09 * sc, 0.09 * sc, i);
      r.wild.current.setColorAt(n, col.set(WILD[i % 5])); r.wildStem.current.setColorAt(n, col.set('#6aa552'));
    });
    for (const k of ['wild', 'wildStem']) { r[k].current.instanceMatrix.needsUpdate = true; r[k].current.instanceColor.needsUpdate = true; r[k].current.refresh(); }
  }, [world, season]);

  const L = (set, list, geo, mat, extra) => <ChunkLayer set={set} list={list} geo={geo} mat={mat} {...extra} />;
  const pick = { castShadow: true, receiveShadow: true, onPick: gatherNode };
  return (
    <group>
      {L(r.trunk, groups.tree, G.trunk, M.vc, pick)}
      {L(r.kpine, groups.pine, treeGeo, kMat, pick)}
      {L(r.round, groups.broad, G.round, swayTree, pick)}
      {L(r.round2, groups.broad, G.round, swayTree, { castShadow: true })}
      {L(r.round3, groups.broad, G.round, swayTree, { castShadow: true })}
      {L(r.bush, groups.bush, G.round, swayTree, { receiveShadow: true })}
      {L(r.rock, groups.rock, G.rock, M.vc, pick)}
      {L(r.crystal, groups.crystal, G.crystal, M.crystal, pick)}
      {L(r.clay, groups.clay, G.clay, M.vc, pick)}
      {L(r.cotton, groups.cotton, G.cotton, M.vc, pick)}
      {L(r.flower, groups.flower3, G.petals, swayFlower, pick)}
      {L(r.stem, groups.flower3, G.stem, swayGrass)}
      {L(r.wildStem, null, G.stem, swayGrass)}
      {L(r.wild, null, G.petals, swayFlower)}
      <Fence />
    </group>
  );
}

// Pequeña valla alrededor del huerto
function Fence() {
  const ref = useRef();
  const posts = useMemo(() => {
    const p = [];
    for (let x = 11; x <= 22; x += 1) { p.push([x, 24.55, 0]); p.push([x, 29.45, 0]); }
    for (let z = 25; z <= 29; z += 1) { p.push([11, z - 0.05, 1]); p.push([22, z - 0.05, 1]); }
    return p;
  }, []);
  useLayoutEffect(() => {
    posts.forEach(([x, z], i) => { m4.compose(v3.set(x, 0.22, z), q.identity(), s3.set(1, 1, 1)); ref.current.setMatrixAt(i, m4); });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [posts]);
  const rails = [[16.5, 24.55, 11, 0.07], [16.5, 29.45, 11, 0.07]];
  const sides = [11, 22]; // travesaños de los laterales (antes solo estaban los postes)
  return (
    <group>
      <instancedMesh ref={ref} args={[null, null, posts.length]} castShadow>
        <boxGeometry args={[0.1, 0.44, 0.1]} /><meshStandardMaterial color="#a8764c" roughness={1} flatShading />
      </instancedMesh>
      {sides.map((x) => <mesh key={x} position={[x, 0.3, 27]} castShadow><boxGeometry args={[0.05, 0.06, 4.9]} /><meshStandardMaterial color="#b98254" roughness={1} flatShading /></mesh>)}
      {rails.map(([x, z], i) => ( // travesaño bajo
        <mesh key={'l' + i} position={[x + 0.5, 0.14, z]} castShadow><boxGeometry args={[11, 0.05, 0.05]} /><meshStandardMaterial color="#a8764c" roughness={1} flatShading /></mesh>
      ))}
      {rails.map(([x, z, w], i) => (
        <mesh key={i} position={[x + 0.5, 0.3, z]} castShadow><boxGeometry args={[w, 0.06, 0.05]} /><meshStandardMaterial color="#b98254" roughness={1} flatShading /></mesh>
      ))}
    </group>
  );
}
