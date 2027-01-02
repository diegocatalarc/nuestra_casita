import * as THREE from 'three';
import { MAP, TILE, HOUSE } from '../game/constants';
import { idx, snowAt } from '../game/worldGen';
import { SEASON_COLORS } from '../game/lighting';

/**
 * Color y altura del suelo, compartidos por el terreno (Terrain.jsx) y la hierba (Grass.jsx): así cada brizna nace
 * del mismo color que el suelo que tiene debajo y el prado se funde con él.
 * Todo es determinista (mismo mundo = mismo suelo en los dos dispositivos) y no toca worldGen: es solo aspecto.
 * Ajustes: GROUND_PAL (paleta por estación), las escalas de ruido de grassColor y los parámetros de buildAO.
 */

export const RES = 4; // vértices por casilla del terreno
export const N = MAP * RES;
export const TOP = { [TILE.GRASS]: 0, [TILE.MEADOW]: 0, [TILE.FOREST]: 0, [TILE.SAND]: -0.07, [TILE.SOIL]: 0.02, [TILE.PATH]: -0.015, [TILE.WATER]: -0.46, [TILE.BRIDGE]: -0.46, [TILE.VOID]: 0 };
export const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Hash entero rápido → [0, 1). */
export const hash2 = (x, z) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruido de valor suave. */
export const vnoise = (x, z) => {
  const ix = Math.floor(x), iz = Math.floor(z), fx = sm(0, 1, x - ix), fz = sm(0, 1, z - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
};

// Paleta del prado por estación: base, «jugoso» (manchas más oscuras y saturadas), «seco» (claro y cálido), trébol.
const P = (base, lush, dry, clover) => ({ base: new THREE.Color(base), lush: new THREE.Color(lush), dry: new THREE.Color(dry), clover: new THREE.Color(clover) });
export const GROUND_PAL = [
  P(SEASON_COLORS.grass[0], '#6cb453', '#c4d98a', '#5aa257'), // primavera
  P(SEASON_COLORS.grass[1], '#5ea443', '#bfc067', '#4f9644'), // verano
  P(SEASON_COLORS.grass[2], '#7f9c4a', '#d9ab56', '#b9803f'), // otoño: restos verdes, ocre y manchas rojizas
  P(SEASON_COLORS.grass[3], '#dbe8f8', '#ffffff', '#e6effa'), // invierno: nieve con sombras azuladas
];
const DIRT = new THREE.Color('#a08259'), PATH_C = new THREE.Color('#dcc99f'), PATH_LIGHT = new THREE.Color('#e8d9b2');

/** Color del prado en un punto: manchas grandes jugosas/secas, trébol y grano fino. */
function grassColor(season, px, pz, out) {
  const p = GROUND_PAL[season];
  out.copy(p.base);
  const big = vnoise(px * 0.11 + 17, pz * 0.11 - 9), mid = vnoise(px * 0.32 - 5, pz * 0.32 + 31);
  out.lerp(p.lush, sm(0.5, 0.78, big) * 0.75);
  out.lerp(p.dry, sm(0.6, 0.85, mid) * (season === 2 ? 0.75 : 0.5));
  const clover = vnoise(px * 1.15 + 3, pz * 1.15 + 7);
  out.lerp(p.clover, sm(0.74, 0.84, clover) * 0.55);
  return out;
}

const tmpC = new THREE.Color();
const ICE = [[0.78, 0.93, 1.26], [0.77, 0.92, 1.3], [0.77, 0.92, 1.3], [0.78, 0.88, 1.02]].map((k) => new THREE.Color().setRGB(...k, THREE.LinearSRGBColorSpace));
/** Nieve del Pico: blanco azulado con ventisqueros algo más azules (por encima de 1 en azul: compensa el sol cálido). En invierno, más fría que la del valle, para que siga siendo otra. */
function peakSnow(px, pz, out, season) {
  out.copy(ICE[season]);
  const k = sm(0.5, 0.8, vnoise(px * 0.16 + 3, pz * 0.16 + 21)) * 0.11 + sm(0.62, 0.8, vnoise(px * 0.5, pz * 0.5 + 9)) * 0.06;
  out.r *= 1 - k * 1.5; out.g *= 1 - k; out.b *= 1 - k * 0.5;
  return out;
}
function tileColor(t, season, px, pz, out) {
  switch (t) {
    case TILE.GRASS: return grassColor(season, px, pz, out);
    case TILE.MEADOW: return grassColor(season, px, pz, out).offsetHSL(0.015, 0.05, 0.04);
    case TILE.FOREST: return grassColor(season, px, pz, out).offsetHSL(0, -0.03, -0.08); // suelo de bosque, más oscuro
    case TILE.SAND: return out.set(season === 3 ? '#ece7da' : '#ecd9aa');
    case TILE.SOIL: return out.set('#7d533a');
    case TILE.PATH: {
      // camino gastado: centro más claro, motas de tierra
      out.copy(PATH_C).lerp(PATH_LIGHT, sm(0.45, 0.75, vnoise(px * 0.7, pz * 0.7)) * 0.7);
      return out.lerp(tmpC.copy(DIRT), sm(0.7, 0.85, vnoise(px * 2.3 + 11, pz * 2.3)) * 0.35);
    }
    case TILE.VOID: return grassColor(season, px, pz, out).offsetHSL(0, -0.12, 0.03); // terreno aún sin comprar: prado apagado bajo la neblina
    default: return out.set('#c9bb92'); // lecho del río (agua, puente)
  }
}

/**
 * Relieve aparente: lomas y hondonadas suaves que solo existen en la LUZ (normales y tono) — la altura real no cambia, así
 * que nadie flota ni se hunde y el mapa guardado no se toca. Devuelve la «altura» imaginada en metros.
 */
export const relief = (x, z) => (vnoise(x * 0.17 + 5, z * 0.17 - 3) - 0.5) * 1.5 + (vnoise(x * 0.42 - 8, z * 0.42 + 12) - 0.5) * 0.42 + (vnoise(x * 1.2 + 2, z * 1.2) - 0.5) * 0.07;
const E = 0.3;
/** Pendiente aparente [d/dx, d/dz]. */
export const reliefSlope = (x, z) => [(relief(x + E, z) - relief(x - E, z)) / (2 * E), (relief(x, z + E) - relief(x, z - E)) / (2 * E)];
/** Factor de tono de las lomas: crestas y laderas que miran al sol, más claras. Lo comparten el suelo y la hierba, que lo tapa. */
export const reliefTone = (r, dx, dz, mask) => 1 + (r * 0.17 - (dx + dz) * 0.19) * mask;
/** Cuánto relieve admite el punto: pleno en el prado, poco en caminos, nada en el agua ni en la arena mojada. */
export const reliefMask = (h) => sm(-0.09, 0.0, h) * (1 - sm(0.035, 0.06, h) * 0.5);

/** Mundo → casilla con borde acotado. */
const tileAt = (world, i, j) => world.tiles[idx(Math.min(MAP - 1, Math.max(0, i)), Math.min(MAP - 1, Math.max(0, j)))];

const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color(), cD = new THREE.Color();
/**
 * Altura y color del suelo en (px, pz), sin oclusión. Devuelve la altura y escribe el color en `out`.
 * Mezcla suave entre las 4 casillas vecinas con bordes orgánicos; los bordes de camino y huerto llevan un ribete de tierra.
 */
export function sampleGround(world, season, px, pz, out) {
  // bordes orgánicos: se deforma ligeramente el punto de muestreo
  const wx = px + (vnoise(px * 1.7, pz * 1.7) - 0.5) * 0.45, wz = pz + (vnoise(px * 1.7 + 40, pz * 1.7 + 40) - 0.5) * 0.45;
  // orilla: entrantes y salientes algo mayores solo junto al agua (unos 15 cm: lo pisable apenas cambia)
  const near = tileAt(world, Math.floor(wx), Math.floor(wz)), bay = near === TILE.SAND || near === TILE.WATER ? 1 : 0;
  const u = wx - 0.5 + bay * (vnoise(px * 0.8 + 61, pz * 0.8 - 13) - 0.5) * 0.3, v = wz - 0.5 + bay * (vnoise(px * 0.8 - 27, pz * 0.8 + 44) - 0.5) * 0.3;
  const i = Math.floor(u), j = Math.floor(v);
  const fx = sm(0.3, 0.7, u - i), fz = sm(0.3, 0.7, v - j);
  const t00 = tileAt(world, i, j), t10 = tileAt(world, i + 1, j), t01 = tileAt(world, i, j + 1), t11 = tileAt(world, i + 1, j + 1);
  // altura (mezcla suave)
  const gx = sm(0, 1, u - i), gz = sm(0, 1, v - j);
  const hx0 = TOP[t00] + (TOP[t10] - TOP[t00]) * gx, hx1 = TOP[t01] + (TOP[t11] - TOP[t01]) * gx;
  let h = hx0 + (hx1 - hx0) * gz;
  if (h > -0.02) h += (vnoise(px * 0.35, pz * 0.35) - 0.5) * 0.06; // ondulación muy suave en tierra firme
  // color: mezcla bilineal de las 4 casillas
  tileColor(t00, season, px, pz, cA); tileColor(t10, season, px, pz, cB); cA.lerp(cB, fx);
  tileColor(t01, season, px, pz, cC); tileColor(t11, season, px, pz, cD); cC.lerp(cD, fx);
  out.copy(cA).lerp(cC, fz);
  // ribete de tierra donde el camino o el huerto se encuentran con la hierba (peso de la casilla entre 0 y 1 → máximo en el borde)
  const w = [(1 - fx) * (1 - fz), fx * (1 - fz), (1 - fx) * fz, fx * fz], ts = [t00, t10, t01, t11];
  let wp = 0, ws = 0;
  for (let k = 0; k < 4; k++) { if (ts[k] === TILE.PATH) wp += w[k]; else if (ts[k] === TILE.SOIL) ws += w[k]; }
  const rim = Math.max(4 * wp * (1 - wp) * 0.45, 4 * ws * (1 - ws) * 0.55);
  if (rim > 0 && season !== 3) out.lerp(tmpC.copy(DIRT).multiplyScalar(ws > wp ? 0.72 : 0.9), rim);
  // orillas: donde el prado cae a la arena, cepa de tierra y hierba más oscura; en la arena, vetas húmedas irregulares
  let wsand = 0, wgreen = 0; for (let k = 0; k < 4; k++) { if (ts[k] === TILE.SAND) wsand += w[k]; else if (ts[k] === TILE.GRASS || ts[k] === TILE.MEADOW || ts[k] === TILE.FOREST) wgreen += w[k]; }
  if (season !== 3) {
    const turf = 4 * wsand * wgreen * (0.35 + 0.65 * vnoise(px * 1.3 + 9, pz * 1.3));
    if (turf > 0.02) out.lerp(tmpC.copy(DIRT).multiplyScalar(0.8), Math.min(0.6, turf * 0.6));
    if (wsand > 0.5) out.lerp(tmpC.set('#cdb27e'), sm(0.55, 0.8, vnoise(px * 0.9 + 21, pz * 2.1)) * 0.4);
    // roderas del camino: dos bandas más gastadas y bordes con hierba suelta
    if (wp > 0.9) out.lerp(tmpC.copy(DIRT), sm(0.62, 0.8, vnoise(px * 3.1, pz * 0.8 + 4) * 0.5 + vnoise(px * 0.8 + 7, pz * 3.1) * 0.5) * 0.22);
  }
  // Pico Nevado: nieve todo el año (solo aspecto). El sol de primavera a otoño es cálido y la volvía arena: se tiñe de azul para que se lea blanca.
  const sk = snowAt(px, pz);
  if (sk > 0 && h > -0.2) {
    peakSnow(px, pz, tmpC, season);
    out.lerp(tmpC, sk * (wp > 0.5 ? 0.7 : 0.96));
  }
  // grano fino de luminosidad
  const grain = (vnoise(px * 0.9, pz * 0.9) - 0.5) * 0.05;
  if (sk > 0.5) out.multiplyScalar(1 + grain); // el HSL recorta por encima de 1 y volvía blanca (y luego beige) la nieve azul
  else out.offsetHSL(0, 0, grain);
  return h;
}

/**
 * Oclusión ambiental horneada sobre la rejilla del terreno ((N+1)² valores, 0 = sin sombra): el suelo se oscurece bajo
 * árboles, rocas, la casa y los edificios, para que los objetos «se asienten» en vez de flotar. Se calcula una vez
 * (al generar el mundo o cambiar edificios), sin coste por fotograma, y vale para todas las calidades (iPad incluido).
 */
const aoCache = new WeakMap();
/** Firma de las plantas de los edificios: solo cambia si se construye o se mueve algo (no con cualquier escritura del documento). */
export const footprintKey = (buildings) => Object.values(buildings || {}).filter((b) => b && b.w && b.d).map((b) => `${b.x},${b.z},${b.w},${b.d}`).sort().join('|');
export function buildAO(world, buildings) {
  const key = footprintKey(buildings);
  const hit = aoCache.get(world);
  if (hit && hit.key === key) return hit.ao;
  const S = N + 1, ao = new Float32Array(S * S);
  const add = (k, v) => { if (v > ao[k]) ao[k] = v; };
  // mancha circular suave
  const disc = (cx, cz, r, s) => {
    const x0 = Math.max(0, Math.floor((cx - r) * RES)), x1 = Math.min(N, Math.ceil((cx + r) * RES));
    const z0 = Math.max(0, Math.floor((cz - r) * RES)), z1 = Math.min(N, Math.ceil((cz + r) * RES));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x / RES - cx, z / RES - cz) / r;
      if (d < 1) add(z * S + x, s * (1 - sm(0.15, 1, d)));
    }
  };
  // rectángulo (planta de un edificio) con caída suave hacia fuera
  const rect = (rx, rz, rw, rd, m, s) => {
    const x0 = Math.max(0, Math.floor((rx - m) * RES)), x1 = Math.min(N, Math.ceil((rx + rw + m) * RES));
    const z0 = Math.max(0, Math.floor((rz - m) * RES)), z1 = Math.min(N, Math.ceil((rz + rd + m) * RES));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const px = x / RES, pz = z / RES;
      const dx = Math.max(rx - px, 0, px - (rx + rw)), dz = Math.max(rz - pz, 0, pz - (rz + rd));
      add(z * S + x, s * (1 - sm(0, m, Math.hypot(dx, dz))));
    }
  };
  // Los nodos son los del mundo base: al talar un árbol o picar una roca la mancha se queda (como la sombra del tocón)
  // hasta que vuelve a crecer; rehacerla con cada recolección obligaría a reconstruir el terreno.
  for (const n of world.nodes) {
    const cx = n.x + 0.5, cz = n.z + 0.5;
    if (n.type === 'tree') {
      const pine = world.tiles[idx(n.x, n.z)] === TILE.FOREST;
      disc(cx, cz, pine ? 1.25 : 1.1, pine ? 0.3 : 0.34);
    } else if (n.type === 'rock' || n.type === 'clay') disc(cx, cz, 0.75, 0.3);
    else if (n.type === 'crystal') disc(cx, cz, 0.55, 0.2);
  }
  rect(HOUSE.x, HOUSE.z, HOUSE.w, HOUSE.d, 0.9, 0.38);
  for (const b of Object.values(buildings || {})) if (b && b.w && b.d) rect(b.x, b.z, b.w, b.d, 0.8, 0.34);
  aoCache.set(world, { key, ao });
  return ao;
}
/** Valor de oclusión en (px, pz) (vértice más cercano). */
export const aoAt = (ao, px, pz) => {
  const x = Math.min(N, Math.max(0, Math.round(px * RES))), z = Math.min(N, Math.max(0, Math.round(pz * RES)));
  return ao[z * (N + 1) + x];
};
