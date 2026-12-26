// La Sierra: zona de montaña con alturas de verdad. Funciones puras y datos (sin React ni red).
// Vive aparte (z ≥ 180) en la misma rejilla de casillas (GRID); se entra por el paso del norte del Valle. El terreno NO depende de la
// semilla: es una pieza hecha en Blender (tools/blender/sierra.py) y sierraData.js dice qué altura tiene cada punto y por dónde se anda.
import { TILE, GRID } from './constants';
import { mulberry32, hashStr } from './rng';
import { t } from '../i18n';
import D from './sierraData';

export const SIERRA = { x0: 40, z0: 180, x1: 40 + D.w, z1: 180 + D.d };
/** ¿Está este punto en la Sierra (o en sus alrededores)? */
export const onSierra = (x, z) => z >= SIERRA.z0 - 30 && x < 160;
export const inSierra = (x, z) => x >= SIERRA.x0 && x < SIERRA.x1 && z >= SIERRA.z0 && z < SIERRA.z1;

// ---------- Alturas (cada media casilla) ----------
const NX = D.w * 2 + 1, NZ = D.d * 2 + 1;
const H = (() => { const s = atob(D.h), o = new Float32Array(NX * NZ); for (let i = 0; i < o.length; i++) o[i] = (s.charCodeAt(i * 2) + s.charCodeAt(i * 2 + 1) * 256) / 500 - 30; return o; })();
/** Altura del suelo que se pisa. En todo lo que no es la Sierra el suelo es plano: 0. */
export function groundY(x, z) {
  if (z < SIERRA.z0 || !inSierra(x, z)) return 0;
  const u = (x - SIERRA.x0) * 2, v = (z - SIERRA.z0) * 2, i = Math.min(u | 0, NX - 2), j = Math.min(v | 0, NZ - 2), f = u - i, g = v - j, k = j * NX + i;
  return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + NX] * (1 - f) + H[k + NX + 1] * f) * g;
}
/** Dónde toca el suelo un rayo {origin, direction} (clic en la ladera): {x, z} o null. */
export function hitGround({ origin: o, direction: d }) {
  if (d.y >= 0) return null;
  let t0 = (o.y - 24) / -d.y; const t1 = (o.y + 1) / -d.y;
  for (let k = Math.max(0, t0); k <= t1; k += 0.2) {
    if (o.y + d.y * k <= groundY(o.x + d.x * k, o.z + d.z * k)) {
      let a = k - 0.2, b = k;
      for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= groundY(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      const p = { x: o.x + d.x * b, z: o.z + d.z * b };
      return inSierra(p.x, p.z) ? p : null;
    }
  }
  return null;
}
/** Cuánto frena la cuesta al andar hacia (dx, dz): 1 en llano y bajando, menos cuanto más empinado. */
export const slopeSpeed = (x, z, dx, dz) => (onSierra(x, z) ? 1 / (1 + 0.8 * Math.max(0, (groundY(x + dx * 0.5, z + dz * 0.5) - groundY(x, z)) / 0.5)) : 1);

// ---------- Sitios ----------
const W = ([x, z]) => ({ x: SIERRA.x0 + x, z: SIERRA.z0 + z });
export const SPOT = Object.fromEntries(Object.entries(D.spots).map(([k, v]) => [k, W(v)]));
export const TREES = D.trees.map(([kind, x, y, z, s, ry], i) => ({ kind, x: SIERRA.x0 + x, y, z: SIERRA.z0 + z, s, ry, out: i >= D.inner }));
export const LAMPS = D.lamps.map(([x, y, z]) => [SIERRA.x0 + x, y, SIERRA.z0 + z]);
export const CHUNKS = D.chunks;
/** Flores de nieve: una para cada rincón. */
export const EDEL = D.flowers.map(W);
export const EDEL_COINS = 15, EDEL_ALL = 200;
/** Escalas de cuerda: x y las cuatro paradas en z (pie, repisa, repisa, arriba). */
export const LADDERS = D.ladders.map((l) => ({ x: SIERRA.x0 + l[0][0], z: l.flatMap((s) => [SIERRA.z0 + s[1], SIERRA.z0 + s[2]]) }));

export const SIERRA_POIS = [
  { id: 'sie_falls', emoji: '💦', name: t("Salto de los Novios"), ...SPOT.falls, reward: { coins: 40 }, hint: t("Dos cascadas seguidas. Dicen que una espera a la otra.") },
  { id: 'sie_refuge', emoji: '🛖', name: t("Refugio del Pastor"), ...SPOT.chest, reward: { coins: 50 }, hint: t("La puerta no tiene llave. Dentro huele a leña y a queso.") },
  { id: 'sie_bridge', emoji: '🌉', name: t("Puente del Vértigo"), ...SPOT.bridgeW, reward: { coins: 60 }, hint: t("Se mueve. No miréis abajo. Bueno, mirad un poco.") },
  { id: 'sie_cave', emoji: '🕯️', name: t("Cueva del Eco"), ...SPOT.caveW, reward: { coins: 50 }, hint: t("Devuelve todo lo que decís, pero más despacio.") },
  { id: 'sie_top', emoji: '🔭', name: t("Mirador de las Dos Vistas"), ...SPOT.view, reward: { coins: 100 }, hint: t("Hacia un lado, la casita. Hacia el otro, todo lo que falta por andar.") },
];

/** Qué hay abierto: puente arreglado, cuerda y farol encontrados, escalas echadas, flores. Lo compartís los dos (campo `sierra` de la pareja). */
export const progress = (couple) => { const s = couple?.sierra || {}; return { bridge: !!s.bridge, rope: !!s.rope, lamp: !!s.lamp, l: LADDERS.map((_, i) => !!s[`l${i}`]), fl: EDEL.map((_, i) => !!s.fl?.[i]) }; };
export const BRIDGE_FIX = { wood: 12, cloth: 3 };

/** Casillas del puente colgante en claves de la rejilla: cerradas hasta arreglarlo. (Las piedras del vado se pisan siempre.) */
const BRIDGE_TILES = []; for (let z = 0; z < 40; z++) for (let x = 0; x < D.w; x++) if (D.t[z * D.w + x] === '7') BRIDGE_TILES.push((SIERRA.z0 + z) * GRID + SIERRA.x0 + x);
/** ¿Casilla de río? (solo para el mapa) */
export const isRiver = (x, z) => D.t[(z - SIERRA.z0) * D.w + x - SIERRA.x0] === '3';
export const closedTiles = (couple) => (couple?.sierra?.bridge ? [] : BRIDGE_TILES);

/** Terreno, recursos y rincones. No toca ninguna casilla fuera de la Sierra; solo el tamaño de los recursos depende de la semilla. */
export function expandSierra(seed, tiles, nodes) {
  for (let z = 0; z < D.d; z++) for (let x = 0; x < D.w; x++) { const c = +D.t[z * D.w + x]; tiles[(SIERRA.z0 + z) * GRID + SIERRA.x0 + x] = c === TILE.GRASS ? TILE.SAND : c === TILE.WATER ? TILE.VOID : c; } // arena: ni se ara ni se construye; el río solo se mira
  const r = mulberry32(hashStr('sierra' + seed));
  for (const [type, a, b] of D.nodes) { const x = SIERRA.x0 + a, z = SIERRA.z0 + b; nodes.push({ key: `${type}_${x}_${z}`, type, x, z, v: r() }); }
}

/** El paso en el borde norte del Valle: la columna más despejada de árboles (la misma para los dos; solo mira el terreno). */
export function valleyPass(world) {
  if (!world) return null;
  let best = null, score = 99;
  for (let x = 54; x < 75; x++) {
    let n = Math.abs(x - 62) * 0.05;
    for (let z = 1; z < 7; z++) for (let d = -1; d <= 1; d++) { if (world.byTile.has(`${x + d}_${z}`)) n += z < 3 ? 3 : 1; const c = world.tiles[z * GRID + x + d]; if (c === TILE.WATER || c === TILE.VOID) n += 20; }
    if (n < score) { score = n; best = x; }
  }
  return { x: best + 0.5, z: 1.6 };
}
