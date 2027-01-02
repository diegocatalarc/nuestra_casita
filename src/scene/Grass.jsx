import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { MAP, TILE, HOUSE } from '../game/constants';
import { idx, snowAt } from '../game/worldGen';
import { me } from '../game/runtime';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';
import { WIND } from './wind';
import { applyCloudShade } from './clouds';
import { usePaving } from './paving';
import { mesaAt } from '../game/mesaSite';
import { bareKey, bareList, isBare } from '../game/fogones';
import { activeSites } from '../game/sites';
import { hash2, relief, reliefMask, reliefSlope, reliefTone, sampleGround, buildAO, aoAt, footprintKey } from './ground';

/**
 * Prado: matas de briznas finas y curvadas que sustituyen a los antiguos conos de 4 caras.
 *  · Cada instancia es una mata de BLADES briznas (5 triángulos por brizna). Se reparten por casilla de hierba/prado/bosque,
 *    en bloques de chunks.jsx para que el descarte por visibilidad funcione (mismo número de llamadas que las matas de antes).
 *  · Color: cada mata toma el color del suelo justo debajo (ground.js, oclusión incluida) y la brizna va de raíz oscura a
 *    punta clara y cálida con color de vértice: el prado se funde con el suelo.
 *  · Normales hacia arriba: la hierba se ilumina como el suelo (sin caras oscuras) y recibe sus sombras.
 *  · Viento: olas que recorren el prado (uniformes compartidos de wind.js) + la hierba se aparta al pasar el personaje.
 *  · No escribe profundidad y se dibuja después de lo opaco (renderOrder): el contorno global no dibuja una línea por
 *    brizna, y sigue tapando correctamente los pies de quien la pisa.
 * En invierno no hay hierba (la cubre la nieve: las briznas cortas parecían grietas). Táctil: la mitad de matas. Ajustes: DENSITY, BLADES, HEIGHT y las amplitudes del vertex shader.
 */
const COARSE = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const DENSITY = { [TILE.GRASS]: 4, [TILE.MEADOW]: 5, [TILE.FOREST]: 2 }; // matas por casilla (escritorio)
const DENS_K = COARSE ? 0.5 : 1;
const BLADES = 5;
const HEIGHT = [0.2, 0.36]; // altura de las matas (unidades de mundo)

/** Geometría de una mata: BLADES briznas curvadas, estrechándose hasta la punta. Atributo `bh` = altura relativa (0 raíz, 1 punta). */
function clumpGeometry() {
  const pos = [], col = [], bh = [], ind = [];
  let a = 987654;
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const LV = [0, 0.4, 0.75]; // niveles con dos vértices; el último vértice es la punta
  for (let b = 0; b < BLADES; b++) {
    const ang = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.17;
    const ox = Math.cos(ang) * r, oz = Math.sin(ang) * r;
    const face = rnd() * Math.PI * 2, fx = Math.cos(face), fz = Math.sin(face); // dirección del ancho
    const lean = 0.15 + rnd() * 0.25, lx = -fz * lean, lz = fx * lean; // se curva hacia delante (perpendicular al ancho)
    const hgt = 0.65 + rnd() * 0.35, w = 0.085 + rnd() * 0.03, shade = 0.9 + rnd() * 0.2;
    const base = pos.length / 3;
    LV.forEach((t) => {
      const hw = w * (1 - t * 0.85) * 0.5, bend = t * t;
      for (const s of [-1, 1]) {
        pos.push(ox + fx * hw * s + lx * bend, t * hgt, oz + fz * hw * s + lz * bend);
        bh.push(t);
      }
    });
    pos.push(ox + lx, hgt, oz + lz); bh.push(1);
    for (let k = 0; k < LV.length * 2 + 1; k++) {
      const t = bh[base + k];
      // raíz oscura → punta clara y algo más cálida
      col.push((0.76 + t * 0.52) * shade, (0.8 + t * 0.48) * shade, (0.76 + t * 0.2) * shade);
    }
    for (let l = 0; l < LV.length - 1; l++) {
      const i0 = base + l * 2;
      ind.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    const last = base + (LV.length - 1) * 2;
    ind.push(last, last + 1, last + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('bh', new THREE.Float32BufferAttribute(bh, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3));
  g.setIndex(ind);
  return g;
}

export const GRASS_U = { uPlayer: { value: new THREE.Vector2(-99, -99) } };

function grassMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WIND.uTime; sh.uniforms.uWind = WIND.uWind; sh.uniforms.uPlayer = GRASS_U.uPlayer;
    sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\nuniform vec2 uPlayer;\nattribute float bh;\n' + sh.vertexShader.replace('#include <project_vertex>', `
  vec4 gw = instanceMatrix * vec4(transformed, 1.0);
  {
    // mata oculta (escala ~0): sin desplazamiento, para que no asome nada dentro de edificios
    float k = bh * bh * step(0.01, length(instanceMatrix[0].xyz));
    // olas de viento que cruzan el prado + temblor fino por mata
    float wave = sin(dot(gw.xz, vec2(0.31, 0.19)) - uTime * 1.6) * 0.5 + 0.5;
    float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
    float sway = (0.035 + 0.09 * wave) * uWind + 0.02 * sin(uTime * 2.7 + ph) * (0.6 + 0.4 * uWind);
    gw.xz += vec2(0.93, 0.37) * sway * k;
    // se aparta al paso del personaje
    vec2 dv = gw.xz - uPlayer; float dl = length(dv);
    float push = (1.0 - smoothstep(0.2, 0.75, dl)) * k;
    gw.xz += dv / max(dl, 1e-3) * push * 0.22;
    gw.y -= push * 0.12;
  }
  vec4 mvPosition = viewMatrix * gw;
  gl_Position = projectionMatrix * mvPosition;`);
    // las dos caras de la brizna usan la normal hacia arriba (si no, la cara trasera saldría oscura)
    // (el cálculo vive dentro de un #include: hay que sustituir después de él, no el texto de dentro)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal *= faceDirection;');
  };
  m.customProgramCacheKey = () => 'grass2';
  return applyCloudShade(m, '(instanceMatrix * vec4(transformed, 1.0)).xyz');
}

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();

export default function Grass() {
  const world = useGame((s) => s.world);
  const season = useGame((s) => s.env.season);
  const buildings = useGame((s) => s.buildings);
  const decor = useGame((s) => s.decor);
  const soil = useGame((s) => s.soil);
  const bk = useGame(bareKey); // olla y fraguas
  const mesa = useGame((s) => s.couple?.mesa), mk = mesa ? `${mesa.x},${mesa.z}` : ''; // la pareja cambia a menudo; el sitio de la mesa, no
  const sites = useGame(activeSites);
  const { PAVED } = usePaving();
  const geo = useMemo(clumpGeometry, []);
  const mat = useMemo(grassMaterial, []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  // Puntos candidatos: solo dependen del mundo (el plan de bloques no cambia al construir o decorar)
  const spots = useMemo(() => {
    const o = [];
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
      const t = world.tiles[idx(x, z)], d = DENSITY[t];
      if (!d || PAVED.has(`${x},${z}`) || snowAt(x + 0.5, z + 0.5) > 0.6) continue; // en el Pico Nevado no asoma hierba
      const n = Math.floor(d * DENS_K + hash2(x * 7 + 1, z * 13 + 5));
      for (let k = 0; k < n; k++) {
        // reparto estratificado (rejilla de n celdas con jitter): cubre la casilla sin amontonarse
        const cx = (k % 2) * 0.5, cz = Math.floor(k / 2) / Math.ceil(n / 2);
        o.push([x + cx + hash2(x * 31 + k, z * 17) * 0.5, z + cz + hash2(x * 11, z * 29 + k) / Math.ceil(n / 2), hash2(x + k * 101, z - k * 37)]);
      }
    }
    return o;
  }, [world, PAVED]);
  const plan = useMemo(() => makeChunks(spots.map(([x, z]) => [x, z])), [spots]);
  // color y altura del suelo bajo cada mata (solo cambian con el mundo o la estación, no al construir o decorar)
  const ground = useMemo(() => {
    const ys = new Float32Array(spots.length), cs = new Float32Array(spots.length * 3);
    spots.forEach(([x, z], i) => { ys[i] = sampleGround(world, season, x, z, col); col.multiplyScalar(reliefTone(relief(x, z), ...reliefSlope(x, z), reliefMask(ys[i]))); cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; });
    return { ys, cs };
  }, [spots, world, season]);
  const set = useChunkSet(plan);

  // Casillas sin hierba (decoración, tierra arada, rocas, arcilla y cristales) como firma: el reparto solo se rehace
  // si cambian de verdad, no con cualquier escritura de esas colecciones.
  const nearKey = useMemo(() => {
    const k = [];
    for (const o of Object.values(decor)) if (o) k.push(`${Math.floor(o.x)},${Math.floor(o.z)}`);
    for (const o of Object.values(soil)) if (o) k.push(`${o.x},${o.z}`);
    for (const n of world.nodes) if (n.type === 'rock' || n.type === 'clay' || n.type === 'crystal') k.push(`${n.x},${n.z}`);
    for (const s of sites) for (const q of s.block) k.push(q.replace('_', ',')); // nada atravesando los rincones de la Costa y el Lago
    return k.sort().join(';');
  }, [decor, soil, world, sites]);
  const fpKey = footprintKey(buildings);

  useLayoutEffect(() => {
    const ao = buildAO(world, buildings);
    const blocked = (x, z) => {
      if (x > HOUSE.x - 0.1 && x < HOUSE.x + HOUSE.w + 0.1 && z > HOUSE.z - 0.1 && z < HOUSE.z + HOUSE.d + 0.1) return true;
      for (const b of Object.values(buildings)) if (b && b.w && x > b.x - 0.1 && x < b.x + b.w + 0.1 && z > b.z - 0.1 && z < b.z + b.d + 0.1) return true;
      return false;
    };
    const near = new Set(nearKey ? nearKey.split(';') : []);
    const winter = season === 3, desk = { mesa }, bare = bareList(bk);
    const S = set.current;
    spots.forEach(([x, z, r], i) => {
      const hide = winter || blocked(x, z) || mesaAt(desk, x, z, 0.35) || isBare(bare, x, z) || near.has(`${Math.floor(x)},${Math.floor(z)}`);
      const h = HEIGHT[0] + (HEIGHT[1] - HEIGHT[0]) * r;
      q.setFromAxisAngle(up, r * 40);
      m4.compose(v3.set(x, ground.ys[i] - 0.01, z), q, hide ? s3.set(0.0001, 0.0001, 0.0001) : s3.set(1, h, 1));
      S.setMatrixAt(i, m4);
      col.setRGB(ground.cs[i * 3], ground.cs[i * 3 + 1], ground.cs[i * 3 + 2]).multiplyScalar(1.07 * (1 - aoAt(ao, x, z)));
      S.setColorAt(i, col);
    });
    S.instanceMatrix.needsUpdate = true; S.instanceColor.needsUpdate = true; S.refresh();
  }, [spots, set, ground, world, season, fpKey, nearKey, mk, bk]);

  useFrame(() => { GRASS_U.uPlayer.value.set(me.x, me.z); });

  return <ChunkLayer set={set} list={null} geo={geo} mat={mat} receiveShadow renderOrder={1} />;
}
