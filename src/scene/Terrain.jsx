import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { MAP, TILE } from '../game/constants';
import { idx } from '../game/worldGen';
import { L, isWet } from '../game/lighting';
import { N, sm, hash2, relief, reliefMask, reliefSlope, reliefTone, sampleGround, buildAO, aoAt, footprintKey } from './ground';
import { rbGeo } from './rb';
import { applyCloudShade } from './clouds';
import { WATER_U, WATER_Y, shoreTexture, makeWaterMaterial } from './water';

const COARSE = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** Textura de grano que se repite sobre todo el terreno: briznas, motas y granos. Da detalle fino sin geometría ni coste por frame. */
function detailTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S);
  let a = 12345; const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const wrap = (x, y, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) f(x + dx, y + dy); }; // sin costuras al repetir
  for (let i = 0; i < 1400; i++) { // briznas
    const x = rnd() * S, y = rnd() * S, len = 3 + rnd() * 6, ang = -Math.PI / 2 + (rnd() - 0.5) * 1.1, dark = rnd() < 0.62;
    g.strokeStyle = dark ? `rgba(150,150,150,${0.25 + rnd() * 0.3})` : `rgba(255,255,255,${0.5 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 0.8;
    wrap(x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); g.stroke(); });
  }
  for (let i = 0; i < 260; i++) { // motas
    const x = rnd() * S, y = rnd() * S, r = 1 + rnd() * 2.4;
    g.fillStyle = rnd() < 0.5 ? 'rgba(120,120,120,0.16)' : 'rgba(255,255,255,0.35)';
    wrap(x, y, (px, py) => { g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(MAP / 4, MAP / 4); t.anisotropy = 1; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const tmpV = new THREE.Vector3();
const tmp = new THREE.Color(), foamC = new THREE.Color('#f6f3e8');

/** Relieve y pendiente por vértice: no dependen del mundo ni de la estación, así que se calculan una sola vez. */
let RELIEF = null;
function reliefGrid(pos) {
  if (RELIEF) return RELIEF;
  RELIEF = new Float32Array(pos.count * 3);
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), z = pos.getZ(k), [dx, dz] = reliefSlope(x, z); RELIEF[k * 3] = relief(x, z); RELIEF[k * 3 + 1] = dx; RELIEF[k * 3 + 2] = dz; }
  return RELIEF;
}

/**
 * Terreno suave: una sola malla con colores por vértice (ver ground.js: mezcla entre casillas, manchas del prado,
 * ribetes de camino y huerto) + oclusión horneada bajo árboles y edificios + espuma junto al agua.
 */
function buildTerrain(world, season, buildings) {
  const geo = new THREE.PlaneGeometry(MAP, MAP, N, N);
  geo.rotateX(-Math.PI / 2);
  geo.translate(MAP / 2, 0, MAP / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const ao = buildAO(world, buildings);
  for (let k = 0; k < pos.count; k++) {
    const px = pos.getX(k), pz = pos.getZ(k);
    const h = sampleGround(world, season, px, pz, tmp);
    tmp.multiplyScalar(1.07 * (1 - aoAt(ao, px, pz))); // 1,07 compensa el tono medio de la textura de grano
    // franja de espuma / arena mojada junto al agua
    const foam = sm(-0.36, -0.27, h) * (1 - sm(-0.27, -0.2, h));
    if (foam > 0) tmp.lerp(foamC, foam * 0.75);
    pos.setY(k, h);
    colors[k * 3] = tmp.r; colors[k * 3 + 1] = tmp.g; colors[k * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // lomas suaves dibujadas con la luz (ground.js → relief): se inclinan las normales y se aclaran las crestas
  const nor = geo.attributes.normal, R = reliefGrid(pos), K = 1;
  for (let k = 0; k < pos.count; k++) {
    const q = reliefMask(pos.getY(k)); if (q <= 0) continue;
    const dx = R[k * 3 + 1], dz = R[k * 3 + 2];
    tmpV.set(nor.getX(k) - dx * q * K, nor.getY(k), nor.getZ(k) - dz * q * K).normalize();
    nor.setXYZ(k, tmpV.x, tmpV.y, tmpV.z);
    const f = reliefTone(R[k * 3], dx, dz, q);
    colors[k * 3] *= f; colors[k * 3 + 1] *= f; colors[k * 3 + 2] *= f;
  }
  return geo;
}

/**
 * Trocea el terreno en bloques (comparten los mismos atributos y solo cambian el índice) para que el descarte por
 * visibilidad funcione: antes era una sola malla de 205 000 triángulos que se dibujaba entera dos veces (imagen y sombras).
 */
function chunkTerrain(geo, K = 64) {
  const ind = geo.index.array, pos = geo.attributes.position;
  const per = Math.ceil(N / K), bins = Array.from({ length: per * per }, () => []);
  for (let iy = 0; iy < N; iy++) for (let ix = 0; ix < N; ix++) {
    const o = (iy * N + ix) * 6, b = bins[Math.floor(iy / K) * per + Math.floor(ix / K)];
    for (let t = 0; t < 6; t++) b.push(ind[o + t]);
  }
  return bins.filter((b) => b.length).map((b) => {
    const g = new THREE.BufferGeometry();
    for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(b);
    const box = new THREE.Box3();
    for (let i = 0; i < b.length; i++) box.expandByPoint(tmpV.set(pos.getX(b[i]), pos.getY(b[i]), pos.getZ(b[i])));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return g;
  });
}

/** Falda del diorama: pared de tierra alrededor del terreno. */
function buildSkirt(terrain) {
  const pos = terrain.attributes.position, col = terrain.attributes.color;
  const verts = [], cols = [], ind = [];
  const dirt = new THREE.Color('#8f6f52'), deep = new THREE.Color('#6f523c');
  const edges = [];
  for (let i = 0; i <= N; i++) edges.push(i); // z=0 (fila 0)
  const rows = [
    Array.from({ length: N + 1 }, (_, i) => i), // z = 0
    Array.from({ length: N + 1 }, (_, i) => N * (N + 1) + i), // z = MAP
    Array.from({ length: N + 1 }, (_, i) => i * (N + 1)), // x = 0
    Array.from({ length: N + 1 }, (_, i) => i * (N + 1) + N), // x = MAP
  ];
  for (const r of rows) {
    const base = verts.length / 3;
    r.forEach((vi, n) => {
      const x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
      verts.push(x, y, z, x, -1.5, z);
      const c = new THREE.Color(col.getX(vi), col.getY(vi), col.getZ(vi)).lerp(dirt, y < -0.3 ? 1 : 0.55);
      cols.push(c.r, c.g, c.b, deep.r, deep.g, deep.b);
      if (n < N) { const a = base + n * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

export default function Terrain() {
  const world = useGame((s) => s.world);
  const season = useGame((s) => s.env.season);
  const buildings = useGame((s) => s.buildings);
  const fpKey = footprintKey(buildings); // el terreno solo se rehace si cambia la planta de algún edificio
  const landMat = useRef(), waterMat = useRef(), plankRef = useRef(), railRef = useRef();

  const terrain = useMemo(() => buildTerrain(world, season, buildings), [world, season, fpKey]);
  const skirt = useMemo(() => buildSkirt(terrain), [terrain]);
  const chunks = useMemo(() => chunkTerrain(terrain), [terrain]);
  useEffect(() => () => { chunks.forEach((g) => g.dispose()); terrain.dispose(); skirt.dispose(); }, [chunks, terrain, skirt]);
  const shore = useMemo(() => shoreTexture(terrain, N), [terrain]);
  useEffect(() => () => shore.dispose(), [shore]);
  const waterM = useMemo(() => makeWaterMaterial(COARSE), []);
  waterMat.current = waterM;
  useEffect(() => () => waterM.dispose(), [waterM]);
  WATER_U.uShore.value = shore; WATER_U.uMap.value = MAP; WATER_U.uN.value = N;
  const grain = useMemo(detailTexture, []);
  const landM = useMemo(() => applyCloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1 })), [grain]);
  landMat.current = landM; // material compartido por todos los bloques; useFrame lo ajusta con la lluvia

  const { planks, rails, water } = useMemo(() => {
    const planks = [], rails = [], water = [];
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
      const t = world.tiles[idx(x, z)];
      if (t === TILE.WATER || t === TILE.BRIDGE) water.push([x, z]);
      if (t === TILE.BRIDGE) {
        planks.push([x, z]);
        if (world.tiles[idx(x, z - 1)] !== TILE.BRIDGE) rails.push([x, z, 0]);
        if (world.tiles[idx(x, z + 1)] !== TILE.BRIDGE) rails.push([x, z, 1]);
      }
    }
    return { planks, rails, water };
  }, [world]);

  const posts = useMemo(() => {
    const has = new Set(rails.map(([x, z, s]) => `${x},${z},${s}`));
    const o = [];
    rails.forEach(([x, z, side]) => { o.push([x + 0.03, z + (side ? 0.96 : 0.04)]); if (!has.has(`${x + 1},${z},${side}`)) o.push([x + 0.97, z + (side ? 0.96 : 0.04)]); });
    return o;
  }, [rails]);
  const postRef = useRef(), beamRef = useRef(), capRef = useRef(), knobRef = useRef();

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const col = new THREE.Color(), q0 = new THREE.Quaternion();
    planks.forEach(([x, z], i) => {
      for (let b = 0; b < 4; b++) {
        const k = i * 4 + b, h = hash2(x * 4 + b, z);
        m.compose(new THREE.Vector3(x + 0.125 + b * 0.25, 0.02 + (h - 0.5) * 0.012, z + 0.5), q0, new THREE.Vector3(1, 1, 1));
        plankRef.current.setMatrixAt(k, m);
        plankRef.current.setColorAt(k, col.set('#b98254').offsetHSL((h - 0.5) * 0.02, 0, (h - 0.5) * 0.12));
      }
      for (const dz of [0.1, 0.9]) { // vigas bajo el puente
        m.compose(new THREE.Vector3(x + 0.5, -0.1, z + dz), q0, new THREE.Vector3(1, 1, 1));
        beamRef.current.setMatrixAt(i * 2 + (dz > 0.5 ? 1 : 0), m);
      }
    });
    plankRef.current.instanceMatrix.needsUpdate = true; if (plankRef.current.instanceColor) plankRef.current.instanceColor.needsUpdate = true;
    beamRef.current.instanceMatrix.needsUpdate = true;
    rails.forEach(([x, z, side], i) => {
      m.compose(new THREE.Vector3(x + 0.5, 0.47, z + (side ? 0.96 : 0.04)), q0, new THREE.Vector3(1, 1, 1));
      capRef.current.setMatrixAt(i, m);
    });
    capRef.current.instanceMatrix.needsUpdate = true;
    rails.forEach(([x, z, side], i) => {
      m.compose(new THREE.Vector3(x + 0.5, 0.3, z + (side ? 0.96 : 0.04)), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      railRef.current.setMatrixAt(i, m);
    });
    railRef.current.instanceMatrix.needsUpdate = true;
  }, [planks, rails]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    posts.forEach(([x, z], i) => { m.compose(new THREE.Vector3(x, 0.32, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); postRef.current.setMatrixAt(i, m); m.compose(new THREE.Vector3(x, 0.68, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); knobRef.current.setMatrixAt(i, m); });
    postRef.current.instanceMatrix.needsUpdate = true; knobRef.current.instanceMatrix.needsUpdate = true;
  }, [posts]);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    WATER_U.uTime.value = t;
    WATER_U.uSky.value.copy(L.horizon);
    WATER_U.uSunCol.value.copy(L.sun);
    // con el sol bajo (amanecer/atardecer) el agua refleja más el cielo dorado y destella más
    const low = 1 - Math.sin(Math.min(1, Math.max(0, (L.hour - 6) / 12)) * Math.PI);
    WATER_U.uGlint.value = (isWet(L.weather) ? 0.12 : 0.5 * (1 + low * 0.9)) * (1 - L.night) * Math.min(1, L.sunI / 1.2) + L.night * 0.16;
    WATER_U.uReflect.value = (isWet(L.weather) ? 0.14 : 0.14 + low * 0.08) * (1 - L.night * 0.5);
    if (landMat.current) {
      const wet = isWet(L.weather), k = Math.min(1, dt * 1.2);
      landMat.current.roughness += ((wet ? 0.5 : 1) - landMat.current.roughness) * k;
      const c = landMat.current.color.r; landMat.current.color.setScalar(c + ((wet ? 0.78 : 1) - c) * k);
    }
  });

  return (
    <group>
      {chunks.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow castShadow><primitive object={landM} attach="material" /></mesh>
      ))}
      <mesh geometry={skirt}>
        <meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} />
      </mesh>
      {/* agua */}
      <mesh position={[MAP / 2, WATER_Y, MAP / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[MAP, MAP]} />
        <primitive object={waterM} attach="material" />
      </mesh>
      {/* puente */}
      <instancedMesh ref={plankRef} args={[null, null, Math.max(1, planks.length * 4)]} castShadow receiveShadow>
        <primitive object={rbGeo(0.23, 0.1, 0.98)} attach="geometry" /><meshStandardMaterial vertexColors roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={beamRef} args={[null, null, Math.max(1, planks.length * 2)]} castShadow receiveShadow>
        <primitive object={rbGeo(1, 0.1, 0.12)} attach="geometry" /><meshStandardMaterial vertexColors color="#6b4630" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[null, null, Math.max(1, rails.length)]} castShadow>
        <primitive object={rbGeo(1, 0.05, 0.13)} attach="geometry" /><meshStandardMaterial vertexColors color="#a8764c" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={knobRef} args={[null, null, Math.max(1, posts.length)]} castShadow>
        <sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color="#c9a46a" roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={postRef} args={[null, null, Math.max(1, posts.length)]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 0.66, 8]} /><meshStandardMaterial color="#7a5238" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={railRef} args={[null, null, Math.max(1, rails.length)]} castShadow>
        <boxGeometry args={[1, 0.28, 0.08]} /><meshStandardMaterial color="#8a5e3c" roughness={1} flatShading />
      </instancedMesh>
    </group>
  );
}
