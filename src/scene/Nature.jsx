import { useLayoutEffect, useMemo, useRef } from 'react';
import { groundY, onSierra } from '../game/sierra';
import { ALPINE } from './alpine';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mesaAt } from '../game/mesaSite';
import { bareKey, bareList, isBare } from '../game/fogones';
import { siteCleared } from '../game/sites';
import { TOWN_CLEAR } from '../game/townLayout';
import { useGame } from '../store/gameStore';
import { NODE_DEFS, TILE, MAP } from '../game/constants';
import { SEASON_COLORS } from '../game/lighting';
import { nodeAlive } from '../game/logic';
import { gatherNode } from '../game/actions';
import { idx } from '../game/worldGen';
import { hashStr, mulberry32 } from '../game/rng';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { WIND, WIND_BY_WEATHER, windMaterial } from './wind';
import { applySnow, SNOW_U } from './snow';
import { L as LIGHT } from '../game/lighting';
import { BROAD, BUSHES, PINES, ROCKS, flora, useFlora } from './flora';
import { plant, tintMaterial, flowerKind, FLOWER_KINDS, FLOWER_COLORS } from './plants';

/** Material con balanceo de viento (ver wind.js). base=true: textura/colores del modelo (sin flatShading). */
function swayMaterial(amp, base = false, opts = {}) {
  return windMaterial(amp, { flatShading: !base, ...opts });
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const eul = new THREE.Euler();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const col = new THREE.Color(), base = new THREE.Color();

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

/** Verde de los pinos por estación; pineTint lo varía de un árbol a otro. */
const PINE = ['#5f9f45', '#4c8f40', '#4c8f40', '#6c9c80'];
const chunkHash = (n) => hashStr(`c${Math.floor(n.x / 10)},${Math.floor(n.z / 10)}`); // cada zona de 10×10 usa 3 de las 4 formas: menos llamadas de dibujo

function put(mesh, i, x, y, z, sx, sy, sz, ry = 0) {
  eul.set(0, ry, 0); q.setFromEuler(eul);
  m4.compose(v3.set(x, y, z), q, s3.set(sx, sy, sz));
  mesh.setMatrixAt(i, m4);
}

export default function Nature() {
  const world = useGame((s) => s.world);
  const nodesState = useGame((s) => s.nodes);
  const season = useGame((s) => s.env.season);
  const bk = useGame(bareKey), bare = useMemo(() => bareList(bk), [bk]); // ni la olla y las fraguas
  const mesa = useGame((s) => s.couple?.mesa), mk = mesa ? `${mesa.x},${mesa.z}` : ''; // sin flores atravesando la mesa
  const tick = useGame((s) => Math.floor(s.now / 5000));
  // amp = balanceo por metro de altura: copas y pinos suaves, hierba y flores más
  const swayTree = useMemo(() => tintMaterial(applySnow(swayMaterial(0.022, true, { side: THREE.DoubleSide }), { lo: 0.1, hi: 0.5 })), []);
  const swayFlower = useMemo(() => tintMaterial(windMaterial(0.2, { roughness: 0.9, side: THREE.DoubleSide }, true)), []);
  useFrame((st, dt) => {
    WIND.uTime.value = st.clock.elapsedTime;
    const w = WIND_BY_WEATHER[LIGHT.weather] ?? 1; // el viento sube y baja poco a poco con el clima
    SNOW_U.uSnow.value = LIGHT.season === 3 ? 1 : 0;
    WIND.uWind.value += (w - WIND.uWind.value) * Math.min(1, dt * 0.8);
  });
  const swayPine = useMemo(() => tintMaterial(applySnow(swayMaterial(0.02, true, { side: THREE.DoubleSide }), { lo: 0.5, hi: 0.8 })), []);
  const ready = useFlora(); // modelos de Blender (scene/flora.js)

  // Geometrías y materiales compartidos por todos los bloques
  const G = useMemo(() => ({
    crystal: plant('crystal'), clay: plant('clay'), cotton: plant('cotton'),
  }), []);
  const M = useMemo(() => ({
    stone: tintMaterial(applySnow(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, side: THREE.DoubleSide }), { lo: 0.35, hi: 0.7 })),
    crystal: tintMaterial(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.2, emissive: '#6a8cff', emissiveIntensity: 0.55, flatShading: true })),
  }), []);

  const groups = useMemo(() => {
    const g = { tree: [], rock: [], crystal: [], clay: [], flower: [], cotton: [] };
    const bridge = (n) => n.type === 'clay' && n.x >= 33 && n.x <= 38 && (n.z === 23 || n.z === 24); // el barro que queda bajo el puente de piedra no se dibuja
    for (const n of world.nodes) if (!n.far && !bridge(n)) g[n.type].push(n); // los de la isla los dibuja Austral.jsx
    // Cada árbol, arbusto y roca va a la capa de su forma. rnd: los dos primeros valores son el desplazamiento dentro de la casilla.
    const spread = (forms) => forms.map(() => []);
    g.pine = spread(PINES); g.broad = spread(BROAD); g.rocks = spread(ROCKS); g.bushes = spread(BUSHES);
    g.look = g.tree.map((n) => {
      const rnd = mulberry32(hashStr(n.key)), x = n.x + 0.5 + (rnd() - 0.5) * 0.44, z = n.z + 0.5 + (rnd() - 0.5) * 0.44, pine = world.tiles[idx(n.x, n.z)] === TILE.FOREST, h = chunkHash(n), q = rnd();
      const f = pine ? (q < 0.5 ? 0 : 1 + (h % 2)) : (h + 1 + Math.floor(q * 3)) % 4, list = (pine ? g.pine : g.broad)[f];
      return { x, z, pine, f, k: list.push(n) - 1, v: [rnd(), rnd(), rnd(), rnd(), rnd()] };
    });
    g.rock.forEach((n) => g.rocks[hashStr(n.key) % ROCKS.length].push(n));
    // flores por especie, en manchas de prado (flowerKind): cada bloque de mapa suele tener una o dos
    g.fl = FLOWER_KINDS.map((k) => g.flower.filter((n) => flowerKind(n.x, n.z) === k));
    const wild = world.tufts.filter((_, i) => i % 7 === 0).map((t, n) => ({ ...t, n }));
    g.wl = FLOWER_KINDS.map((k) => wild.filter((t) => flowerKind(t.x, t.z) === k));
    // Matorral en la linde: casillas de bosque que tocan terreno abierto llevan 1–2 arbustos desplazados hacia fuera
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
          const bush = [(rnd() * 2) | 0, { x: x + 0.5 + dx * 0.38 + dz * along, z: z + 0.5 + dz * 0.38 + dx * along, s: 0.7 + rnd() * 0.6, v: rnd(), ry: rnd() * 6.28 }];
          if (!siteCleared(world, bush[1].x, bush[1].z) && !TOWN_CLEAR.has(`${Math.floor(bush[1].x)}_${Math.floor(bush[1].z)}`)) g.bushes[bush[0]].push(bush[1]);
        }
      }
    }
    return g;
  }, [world]);
  const P = useMemo(() => {
    const pt = (n) => [n.x + 0.5, n.z + 0.5];
    return {
      stump: makeChunks(groups.tree.map(pt)), pine: groups.pine.map((l) => makeChunks(l.map(pt))), broad: groups.broad.map((l) => makeChunks(l.map(pt))),
      rock: groups.rocks.map((l) => makeChunks(l.map(pt))), crystal: makeChunks(groups.crystal.map(pt)), clay: makeChunks(groups.clay.map(pt)), cotton: makeChunks(groups.cotton.map(pt)),
      fl: groups.fl.map((l) => makeChunks(l.map(pt))), wl: groups.wl.map((l) => makeChunks(l.map((t) => [t.x, t.z]))), bush: groups.bushes.map((l) => makeChunks(l.map((b) => [b.x, b.z]))),
    };
  }, [groups, world]);
  const r = {
    stump: useChunkSet(P.stump), pine: PINES.map((_, i) => useChunkSet(P.pine[i])), broad: BROAD.map((_, i) => useChunkSet(P.broad[i])), bush: BUSHES.map((_, i) => useChunkSet(P.bush[i])),
    rock: ROCKS.map((_, i) => useChunkSet(P.rock[i])), crystal: useChunkSet(P.crystal), clay: useChunkSet(P.clay), cotton: useChunkSet(P.cotton),
    f0: useChunkSet(P.fl[0]), f1: useChunkSet(P.fl[1]), f2: useChunkSet(P.fl[2]), f3: useChunkSet(P.fl[3]),
    w0: useChunkSet(P.wl[0]), w1: useChunkSet(P.wl[1]), w2: useChunkSet(P.wl[2]), w3: useChunkSet(P.wl[3]),
  };

  // Árboles y piezas (se recalculan al cambiar estado de nodos / estación)
  useLayoutEffect(() => {
    const now = useGame.getState().now;
    const upd = (m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.refresh(); };
    const HIDE = (set, i, x, z) => put(set, i, x, -5, z, 0.001, 0.001, 0.001);

    const felled = new Set(), stump = r.stump.current;
    groups.tree.forEach((n, i) => {
      const { x, z, pine, f, k, v } = groups.look[i], set = (pine ? r.pine : r.broad)[f].current, sc = 0.85 + n.v * 0.5, ry = n.v * 6.28;
      if (!nodeAlive(n, nodesState, now)) { // talado: solo queda el tocón
        HIDE(set, k, x, z); set.setColorAt(k, col.set('#ffffff')); put(stump, i, x, 0, z, sc, sc, sc, ry); felled.add(P.stump.chunkOf[i]);
        return;
      }
      HIDE(stump, i, x, z);
      if (pine) {
        const ps = 1.2 * (0.75 + v[0] * 0.6), w = ps * (1 + (v[2] - 0.5) * 0.24); // tamaño y proporción variables
        put(set, k, x, 0, z, w, ps * (1 + (v[1] - 0.5) * 0.24), w, ry);
        let dn = 0; // casillas de bosque en 5x5 alrededor (incluida la propia): profundidad dentro del bosque
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
          const tx = n.x + dx, tz = n.z + dz;
          if (tx >= 0 && tz >= 0 && tx < MAP && tz < MAP && world.tiles[idx(tx, tz)] === TILE.FOREST) dn++;
        }
        pineTint(col, season, v[3], v[4], THREE.MathUtils.clamp((dn - 8) / 17, 0, 1));
        set.setColorAt(k, col.multiply(base.set(PINE[season])));
      } else {
        const w = sc * (0.94 + v[0] * 0.12);
        put(set, k, x, 0, z, w, sc * (0.92 + v[1] * 0.16), w, ry + v[2]);
        set.setColorAt(k, col.set(SEASON_COLORS.leaves[season][Math.floor(n.v * 3) % 3]).offsetHSL(0, 0, (v[3] - 0.5) * 0.07)); // brillo propio de cada árbol
      }
    });
    [...r.pine, ...r.broad].forEach((q) => upd(q.current));
    stump.instanceMatrix.needsUpdate = true; stump.refresh(); stump.meshes.forEach((m, c) => { if (m) m.visible = felled.has(c); });

    // Matorral de la linde: verde oscuro (otoño cobrizo, invierno nevado)
    const BUSH = [['#4f8f3f', '#5c9a45', '#6aa04a'], ['#3f7d3a', '#4a8a3e', '#57923f'], ['#9a6a2e', '#b0702c', '#7f6a34'], ['#5f8a72', '#6d957c', '#567f6b']][season];
    groups.bushes.forEach((list, j) => {
      const set = r.bush[j].current;
      list.forEach((b, i) => { put(set, i, b.x, 0, b.z, 0.29 * b.s, 0.3 * b.s, 0.29 * b.s, b.ry); set.setColorAt(i, col.set(BUSH[Math.floor(b.v * 3) % 3])); });
      upd(set);
    });

    const simple = (list, ref, y, sx, sy, sz) => list.forEach((n, i) => {
      const alive = nodeAlive(n, nodesState, now);
      const sc = alive ? 1 : 0.001;
      put(ref.current, i, n.x + 0.5, y * sc + groundY(n.x + 0.5, n.z + 0.5), n.z + 0.5, sx * sc * (0.8 + n.v * 0.5), sy * sc * (0.8 + n.v * 0.5), sz * sc * (0.8 + n.v * 0.5), n.v * 6.28);
    });
    groups.rocks.forEach((l, j) => simple(l, r.rock[j], 0, 0.42, 0.42, 0.4));
    simple(groups.crystal, r.crystal, 0, 0.55, 0.55, 0.55);
    simple(groups.clay, r.clay, 0, 0.42, 0.36, 0.42);
    simple(groups.cotton, r.cotton, 0, 0.62, 0.62, 0.62);
    groups.rocks.forEach((l, j) => l.forEach((n, i) => r.rock[j].current.setColorAt(i, col.set(onSierra(n.x, n.z) ? ALPINE[season].rock : season === 3 ? '#9aa3ad' : '#a8a39c').offsetHSL(0, 0, (n.v - 0.5) * 0.1))));
    groups.crystal.forEach((n, i) => r.crystal.current.setColorAt(i, col.set(['#8fd3ff', '#c9a6ff', '#ff9ed2'][Math.floor(n.v * 3) % 3])));
    groups.clay.forEach((n, i) => r.clay.current.setColorAt(i, col.set('#c9805a')));
    groups.cotton.forEach((n, i) => r.cotton.current.setColorAt(i, col.set('#fffaf0')));
    [...r.rock, r.crystal, r.clay, r.cotton].forEach((q) => upd(q.current));

    // Flores: una mata de tres por nodo; la especie depende del prado y el color, del nodo
    groups.fl.forEach((list, k) => {
      const set = r['f' + k].current, C = FLOWER_COLORS[FLOWER_KINDS[k]];
      list.forEach((n, i) => {
        const sc = nodeAlive(n, nodesState, now) && !mesaAt({ mesa }, n.x + 0.5, n.z + 0.5, 0.2) ? 1.2 + n.v * 0.3 : 0.001;
        put(set, i, n.x + 0.5, groundY(n.x + 0.5, n.z + 0.5), n.z + 0.5, sc, sc, sc, n.v * 6.28);
        set.setColorAt(i, col.set(C[hashStr(n.key) % 5]));
      });
      upd(set);
    });
  }, [groups, P, nodesState, season, tick, world, ready, mk]);

  // Florecillas silvestres sobre la hierba (la hierba en sí está en Grass.jsx)
  useLayoutEffect(() => {
    // una de cada 7 matas lleva una flor; más y mayores en primavera, ninguna bajo la nieve
    groups.wl.forEach((list, k) => {
      const set = r['w' + k].current, C = FLOWER_COLORS[FLOWER_KINDS[k]];
      list.forEach((t, i) => {
        const sc = (0.95 + (t.n % 3) * 0.14) * (mesaAt({ mesa }, t.x, t.z, 0.35) || isBare(bare, t.x, t.z, 0.3) ? 0.001 : season === 0 ? 1.3 : season === 3 ? 0.001 : 1);
        put(set, i, t.x + 0.07, 0, t.z, sc, sc, sc, t.n);
        set.setColorAt(i, col.set(C[t.n % 5]));
      });
      set.instanceMatrix.needsUpdate = true; set.instanceColor.needsUpdate = true; set.refresh();
    });
  }, [groups, season, mk, bare]);

  const L = (set, list, geo, mat, extra) => <ChunkLayer set={set} list={list} geo={geo} mat={mat} {...extra} />;
  const pick = { castShadow: true, receiveShadow: true, onPick: gatherNode };
  return (
    <group>
      {L(r.stump, groups.tree, flora('tocon'), swayPine, { castShadow: true, receiveShadow: true })}
      {PINES.map((f, i) => <group key={f}>{L(r.pine[i], groups.pine[i], flora(f, season), swayPine, pick)}</group>)}
      {BROAD.map((f, i) => <group key={f}>{L(r.broad[i], groups.broad[i], flora(f, season), swayTree, pick)}</group>)}
      {BUSHES.map((f, i) => <group key={f}>{L(r.bush[i], groups.bushes[i], flora(f, season), swayTree, { receiveShadow: true })}</group>)}
      {ROCKS.map((f, i) => <group key={f}>{L(r.rock[i], groups.rocks[i], flora(f, season), M.stone, pick)}</group>)}
      {L(r.crystal, groups.crystal, G.crystal, M.crystal, pick)}
      {L(r.clay, groups.clay, G.clay, M.stone, pick)}
      {L(r.cotton, groups.cotton, G.cotton, M.stone, pick)}
      {FLOWER_KINDS.map((k, i) => <group key={k}>
        {L(r['f' + i], groups.fl[i], plant('clump', k), swayFlower, pick)}
        {L(r['w' + i], null, plant('single', k), swayFlower)}
      </group>)}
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
