import { MAP, GRID, MAP_V1, MAP_BASE, TILE, HOUSE, ZONES, TOWN, TOWN_STREET, POIS } from './constants';
import { mulberry32, hashStr } from './rng';
import { expandAustral, inIsle, ISLE_POIS, ISLE } from './austral';
import { expandSierra, inSierra, LAKE_POIS, SIERRA, SIERRA_POIS } from './sierra';

// Centro del río (en x) para una fila z
export const riverX = (z) => 35 + 3 * Math.sin(z * 0.14) + 1.5 * Math.sin(z * 0.31 + 1);

export const idx = (x, z) => z * GRID + x;

/** Puntos fijos de la exploración (no dependen de la semilla) */
export const BAY = { z: 69, rx: 9.5, rz: 6.5 };
export const ISLAND = { x: riverX(BAY.z) + 3.2, z: BAY.z + 0.5, r: 2.7 };
export const CAVE = { x: 62.5, z: 62.5 };
export const VILLAGE = [39, 9, 50, 23]; // x0,z0,x1,z1 (casillas): se despeja de árboles
export const inMap = (x, z) => (x >= 0 && z >= 0 && x < MAP && z < MAP) || inIsle(x, z) || inSierra(x, z);
/** Casillas por las que se puede andar o construir: con un margen `m` hasta el borde del mapa o de la isla. */
export const inBounds = (x, z, m = 1) => (x >= m && z >= m && x <= MAP - 1 - m && z <= MAP - 1 - m) || (x >= ISLE.x0 + m && z >= ISLE.z0 + m && x <= ISLE.x1 - 1 - m && z <= ISLE.z1 - 1 - m) || (x >= SIERRA.x0 + m && z >= SIERRA.z0 + m && x <= SIERRA.x1 - 1 - m && z <= SIERRA.z1 - 1 - m);

/** Genera el mundo base de forma determinista. Solo se persisten las diferencias. */
export function generateWorld(seed, zonesIn = {}) {
  const zones = withFree(zonesIn);
  const rnd = mulberry32(hashStr('world' + seed));
  const tiles = new Uint8Array(GRID * GRID).fill(TILE.VOID);

  for (let z = 0; z < MAP_BASE; z++) {
    for (let x = 0; x < MAP_BASE; x++) {
      const cx = riverX(z);
      const d = Math.abs(x + 0.5 - cx);
      let t = TILE.GRASS;
      const forestScore = Math.max(11 - x, 10 - z, Math.min(z - 40, 32 - x));
      if (forestScore > 0 && (forestScore > 2 || rnd() < 0.5 + forestScore * 0.25)) t = TILE.FOREST;
      if (x + 0.5 >= cx + 3 || (z >= 36 && x >= 32)) t = TILE.MEADOW;
      if (x < 1 || z < 1 || x > MAP_BASE - 2 || z > MAP_BASE - 2) t = TILE.FOREST;
      if (d < 2.9) t = TILE.SAND;
      if (d < 1.7) t = TILE.WATER;
      tiles[idx(x, z)] = t;
    }
  }

  // Huerto
  for (let z = 25; z <= 28; z++) for (let x = 12; x <= 21; x++) tiles[idx(x, z)] = TILE.SOIL;
  // Camino casa → puente → pradera
  for (let z = HOUSE.z + HOUSE.d; z <= 23; z++) for (let x = 16; x <= 17; x++) tiles[idx(x, z)] = TILE.PATH;
  for (let x = 16; x <= 46; x++) {
    for (const z of [23, 24]) {
      if (tiles[idx(x, z)] === TILE.WATER) tiles[idx(x, z)] = TILE.BRIDGE;
      else if (z === 23 && tiles[idx(x, z)] !== TILE.SAND) tiles[idx(x, z)] = TILE.PATH;
    }
  }

  // Nodos de recurso
  const nodes = [];
  const reserved = (x, z) => x >= 10 && x <= 32 && z >= 15 && z <= 34;
  const add = (type, x, z) => nodes.push({ key: `${type}_${x}_${z}`, type, x, z, v: rnd() });
  for (let z = 1; z < MAP_BASE - 1; z++) {
    for (let x = 1; x < MAP_BASE - 1; x++) {
      const t = tiles[idx(x, z)];
      if (t === TILE.WATER || t === TILE.BRIDGE || t === TILE.SOIL || t === TILE.PATH) continue;
      const ring = x < 2 || z < 2 || x > MAP_BASE - 3 || z > MAP_BASE - 3;
      const r = rnd();
      if (ring) { if (r < 0.9) add('tree', x, z); continue; }
      if (reserved(x, z)) continue;
      if (t === TILE.FOREST) {
        if (r < 0.5) add('tree', x, z);
        else if (r < 0.545) add('rock', x, z);
        else if (r < 0.555) add('crystal', x, z);
      } else if (t === TILE.SAND) {
        if (r < 0.28) add('clay', x, z);
      } else if (t === TILE.MEADOW) {
        if (r < 0.17) add('flower', x, z);
        else if (r < 0.2) add('cotton', x, z);
        else if (r < 0.215) add('rock', x, z);
        else if (r < 0.225) add('tree', x, z);
      } else if (t === TILE.GRASS) {
        if (r < 0.03) add('tree', x, z);
        else if (r < 0.045) add('rock', x, z);
        else if (r < 0.06) add('flower', x, z);
      }
    }
  }
  // Garantía de mínimos (cristales/algodón)
  const count = (t) => nodes.filter((n) => n.type === t).length;
  let guard = 0;
  while (count('crystal') < 8 && guard++ < 2000) {
    const x = 2 + Math.floor(rnd() * 8), z = 2 + Math.floor(rnd() * 44);
    if (tiles[idx(x, z)] === TILE.FOREST && !nodes.some((n) => n.x === x && n.z === z)) add('crystal', x, z);
  }
  guard = 0;
  while (count('cotton') < 8 && guard++ < 2000) {
    const x = 40 + Math.floor(rnd() * 8), z = 10 + Math.floor(rnd() * 36);
    if (tiles[idx(x, z)] === TILE.MEADOW && !nodes.some((n) => n.x === x && n.z === z)) add('cotton', x, z);
  }

  // Elementos decorativos (no interactivos): matas de hierba
  const tufts = [];
  for (let i = 0; i < 520; i++) {
    const x = rnd() * MAP_BASE, z = rnd() * MAP_BASE;
    const t = tiles[idx(Math.floor(x), Math.floor(z))];
    if (t === TILE.GRASS || t === TILE.MEADOW || t === TILE.FOREST) tufts.push({ x, z, s: 0.6 + rnd() * 0.8, r: rnd() * 6.28 });
  }

  // Puertas hacia las ampliaciones: camino sin árboles
  const gates = Object.values(ZONES).filter((zn) => zn.gate);
  const inGate = (x, z) => gates.some((zn) => x >= zn.gate[0] && x < zn.gate[2] && z >= zn.gate[1] && z < zn.gate[3]);
  for (let i = nodes.length - 1; i >= 0; i--) if (inGate(nodes[i].x, nodes[i].z)) nodes.splice(i, 1);
  for (let x = 47; x < MAP_BASE; x++) { tiles[idx(x, 23)] = TILE.PATH; tiles[idx(x, 24)] = TILE.PATH; }
  for (let z = 44; z < MAP_BASE; z++) { tiles[idx(25, z)] = TILE.PATH; tiles[idx(26, z)] = TILE.PATH; }
  for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if (n.x >= VILLAGE[0] && n.x < VILLAGE[2] && n.z >= VILLAGE[1] && n.z < VILLAGE[3]) nodes.splice(i, 1); }
  // el territorio principal es continuo: se despejan los árboles del borde con el Este y el Sur
  for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if ((n.x >= 46 && n.z >= 2 && n.z <= 47) || (n.z >= 46 && n.x >= 2 && n.x <= 47)) nodes.splice(i, 1); }
  for (let z = 2; z <= 47; z++) for (let x = 46; x < MAP_BASE; x++) if (tiles[idx(x, z)] === TILE.FOREST) tiles[idx(x, z)] = TILE.MEADOW;
  for (let z = 46; z < MAP_BASE; z++) for (let x = 2; x <= 47; x++) if (tiles[idx(x, z)] === TILE.FOREST) tiles[idx(x, z)] = TILE.GRASS;
  for (const zn of Object.values(ZONES)) if (zones[zn.id] && !zn.isle) (zn.v2 ? expandZoneV2 : expandZone)(seed, zn, tiles, nodes, tufts);
  // puertas de las ampliaciones v2: se abre un paso en el borde arbolado del mapa antiguo (después de todo: no altera la secuencia)
  for (const zn of Object.values(ZONES)) {
    if (!zn.v2 || !zones[zn.id]) continue;
    const [a, b, c, d] = zn.door;
    for (let z = b; z < d; z++) for (let x = a; x < c; x++) if (tiles[idx(x, z)] !== TILE.VOID && tiles[idx(x, z)] !== TILE.WATER) tiles[idx(x, z)] = TILE.PATH;
    for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if (n.x >= a - 1 && n.x <= c && n.z >= b - 1 && n.z <= d) nodes.splice(i, 1); }
  }

  // Descubrimientos: se ajustan a tierra firme y se despeja su entorno
  const isLand = (x, z) => { const t = tiles[idx(x, z)]; return t === TILE.GRASS || t === TILE.MEADOW || t === TILE.SAND || t === TILE.FOREST || t === TILE.PATH; };
  const pois = [];
  for (const p of POIS) {
    const tx = Math.round(p.x), tz = Math.round(p.z);
    const E = p.x < MAP_V1 && p.z < MAP_V1 ? MAP_V1 : MAP; // los antiguos se buscan como antes (mismo sitio en partidas guardadas)
    if (tx < 3 || tz < 3 || tx > E - 4 || tz > E - 4 || tiles[idx(tx, tz)] === TILE.VOID) continue;
    let best = null;
    for (let r = 0; r <= 6 && !best; r++) for (let dz = -r; dz <= r && !best; dz++) for (let dx = -r; dx <= r && !best; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = tx + dx, z = tz + dz;
      if (x < 3 || z < 3 || x > E - 4 || z > E - 4 || !isLand(x, z)) continue;
      let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (isLand(x + a, z + b)) n++;
      if (n >= 8 && tiles[idx(x, z)] !== TILE.PATH) best = [x, z];
    }
    if (!best) continue;
    for (let i = nodes.length - 1; i >= 0; i--) if (Math.hypot(nodes[i].x - best[0], nodes[i].z - best[1]) < 2.6) nodes.splice(i, 1);
    pois.push({ ...p, x: best[0] + 0.5, z: best[1] + 0.5 });
  }

  if (zones.austral) { expandAustral(seed, tiles, nodes); pois.push(...ISLE_POIS.map((p) => ({ ...p, isle: true }))); }
  expandSierra(seed, tiles, nodes); pois.push(...[...SIERRA_POIS, ...LAKE_POIS].map((p) => ({ ...p, sierra: true }))); // siempre abierta: no se compra

  const byTile = new Map(nodes.map((n) => [`${n.x}_${n.z}`, n]));
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  return { seed, zk: zoneKey(zones), tiles, nodes, tufts, byTile, byKey, pois };
}


/** Las ampliaciones gratuitas (Este y Sur) forman parte del territorio principal. */
export const withFree = (zones = {}) => { const o = { ...zones }; for (const z of Object.values(ZONES)) if (z.free) o[z.id] = true; return o; };
export const zoneKey = (zones = {}) => { const w = withFree(zones); return Object.keys(ZONES).filter((k) => w[k]).join(','); };

/** Terreno nuevo de una ampliación: determinista por semilla + zona (no altera el terreno inicial). */
function expandZone(seed, zn, tiles, nodes, tufts) {
  const r = mulberry32(hashStr('zone' + seed + zn.id));
  const [x0, z0, x1, z1] = zn.rect;
  const ph = r() * 6.28, ph2 = r() * 6.28;
  r(); r(); r(); // (compatibilidad de secuencia)
  const lake = zn.id === 'south' ? { cx: 0, cz: 0, rx: 0, rz: 0 } : zn.id === 'east' ? { cx: 64 + r() * 6, cz: 36 + r() * 4, rx: 4.2, rz: 3.2 } : { cx: 66, cz: 66, rx: 0, rz: 0 };
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const nz = Math.sin(x * 0.31 + ph) * Math.cos(z * 0.27 + ph2) + Math.sin((x + z) * 0.13);
      let t = zn.id === 'east' ? TILE.MEADOW : zn.id === 'south' ? TILE.GRASS : TILE.FOREST;
      if (zn.id === 'east' && nz > 1.0) t = TILE.GRASS;
      if (zn.id === 'south' && nz > 0.55) t = TILE.FOREST;
      if (zn.id === 'southeast' && nz < -0.4) t = TILE.GRASS;
      if (x >= MAP_V1 - 2 || z >= MAP_V1 - 2) t = TILE.FOREST;
      if (lake.rx) {
        const d = Math.hypot((x + 0.5 - lake.cx) / lake.rx, (z + 0.5 - lake.cz) / lake.rz);
        if (d < 1.28) t = TILE.SAND;
        if (d < 1) t = TILE.WATER;
      }
      if (zn.id === 'south') {
        // el río sigue hacia el sur y se abre en una bahía con islas
        const cx = riverX(z), dr = Math.abs(x + 0.5 - cx);
        if (dr < 2.9) t = TILE.SAND;
        if (dr < 1.7) t = TILE.WATER;
        const bd = Math.hypot((x + 0.5 - riverX(BAY.z)) / BAY.rx, (z + 0.5 - BAY.z) / BAY.rz);
        if (bd < 1.22 && t !== TILE.WATER) t = TILE.SAND;
        if (bd < 1) t = TILE.WATER;
        const isl = Math.hypot(x + 0.5 - ISLAND.x, z + 0.5 - ISLAND.z);
        if (isl < ISLAND.r) t = isl < ISLAND.r - 1 ? TILE.GRASS : TILE.SAND;
        const mini = Math.hypot(x + 0.5 - (riverX(BAY.z) - 4.5), z + 0.5 - (BAY.z - 2));
        if (mini < 1.6) t = mini < 0.8 ? TILE.GRASS : TILE.SAND;
      }
      tiles[idx(x, z)] = t;
    }
  }
  // caminos desde la puerta
  if (zn.id === 'east') {
    // el pueblo grande: terreno despejado y Calle Mayor
    for (let z = TOWN[1]; z < Math.min(TOWN[3], 31); z++) for (let x = TOWN[0]; x < TOWN[2]; x++) { const t0 = tiles[idx(x, z)]; if (t0 === TILE.FOREST || t0 === TILE.SAND || t0 === TILE.WATER) tiles[idx(x, z)] = ((x + z) & 3) ? TILE.MEADOW : TILE.GRASS; }
    for (let x = x0; x < TOWN_STREET.x1; x++) { tiles[idx(x, 23)] = TILE.PATH; tiles[idx(x, 24)] = TILE.PATH; }
  }
  if (zn.id === 'south') for (let z = z0; z < 62; z++) { tiles[idx(25, z)] = TILE.PATH; tiles[idx(26, z)] = TILE.PATH; }
  if (zn.id === 'southeast') {
    for (let zz = 59; zz < 67; zz++) for (let xx = 58; xx < 67; xx++) tiles[idx(xx, zz)] = TILE.GRASS;
    for (let i = 0; i < 12; i++) { tiles[idx(50 + i, 56 + (i >> 1))] = TILE.PATH; tiles[idx(50 + i, 57 + (i >> 1))] = TILE.PATH; }
    for (let xx = 56; xx < 64; xx++) tiles[idx(xx, 62)] = TILE.PATH;
  }
  const add = (type, x, z) => nodes.push({ key: `${type}_${x}_${z}`, type, x, z, v: r() });
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const t = tiles[idx(x, z)];
      if (t === TILE.WATER || t === TILE.PATH || t === TILE.SOIL) continue;
      const q = r();
      if (zn.id === 'southeast' && x >= 58 && x < 67 && z >= 59 && z < 67) continue;
      if (zn.id === 'east' && x >= TOWN[0] + 1 && x < TOWN[2] && z >= TOWN[1] + 1 && z < 31) continue;
      if (zn.id === 'south' && Math.hypot(x + 0.5 - ISLAND.x, z + 0.5 - ISLAND.z) < ISLAND.r - 1.2) continue;
      if (x >= MAP_V1 - 2 || z >= MAP_V1 - 2) { if (q < 0.9) add('tree', x, z); continue; }
      if (t === TILE.SAND) { if (q < 0.18) add('clay', x, z); }
      else if (t === TILE.FOREST) { if (q < 0.42) add('tree', x, z); else if (q < 0.47) add('rock', x, z); else if (q < 0.485 + (zn.id === 'southeast' ? 0.03 : 0)) add('crystal', x, z); }
      else if (t === TILE.MEADOW) { if (q < 0.13) add('flower', x, z); else if (q < 0.17) add('cotton', x, z); else if (q < 0.185) add('rock', x, z); else if (q < 0.2) add('tree', x, z); }
      else if (t === TILE.GRASS) { if (q < 0.04) add('tree', x, z); else if (q < 0.055) add('rock', x, z); else if (q < 0.075) add('flower', x, z); }
    }
  }
  for (let i = 0; i < Math.round(((x1 - x0) * (z1 - z0)) / 5); i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
    const t = tiles[idx(Math.floor(x), Math.floor(z))];
    const s = 0.6 + r() * 0.8, rot = r() * 6.28;
    if (t === TILE.GRASS || t === TILE.MEADOW || t === TILE.FOREST) tufts.push({ x, z, s, r: rot });
  }
}
/**
 * Ampliaciones v2 (mapa 120×120): costa, bosque hondo, lago y pico nevado. Deterministas por semilla + zona.
 * Solo tocan casillas de su rectángulo; el borde exterior (MAP) lleva una franja de árboles.
 */
function expandZoneV2(seed, zn, tiles, nodes, tufts) {
  const r = mulberry32(hashStr('zone2' + seed + zn.id));
  const [x0, z0, x1, z1] = zn.rect;
  const ph = r() * 6.28, ph2 = r() * 6.28;
  const lake = { cx: 24 + r() * 3, cz: 101 + r() * 3, rx: 13, rz: 9 };
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const nz = Math.sin(x * 0.29 + ph) * Math.cos(z * 0.23 + ph2) + Math.sin((x - z) * 0.11 + ph);
      let t = TILE.GRASS;
      if (zn.id === 'coast') {
        const shore = 108 + 2.2 * Math.sin(z * 0.21 + ph) + 1.2 * Math.sin(z * 0.53 + ph2); // el mar al este
        t = nz > 0.9 ? TILE.MEADOW : TILE.GRASS;
        if (x + 0.5 > shore - 5) t = TILE.SAND;
        if (x + 0.5 > shore) t = TILE.WATER;
        if (z < 6 && x + 0.5 < shore - 5) t = TILE.FOREST;
      } else if (zn.id === 'deepwood') {
        t = TILE.FOREST;
        if (nz < -0.75) t = TILE.GRASS; // claros
        const pond = Math.hypot((x + 0.5 - 101) / 3.4, (z + 0.5 - 66) / 2.6);
        if (pond < 1.3) t = TILE.SAND; if (pond < 1) t = TILE.WATER;
      } else if (zn.id === 'lake') {
        t = nz > 0.7 ? TILE.MEADOW : TILE.GRASS;
        if (nz < -1.1) t = TILE.FOREST;
        const cx = riverX(z) - (z - 80) * 0.25, dr = Math.abs(x + 0.5 - cx); // el río baja hasta el lago
        if (z < lake.cz && dr < 2.6) t = TILE.SAND;
        if (z < lake.cz && dr < 1.5) t = TILE.WATER;
        const d = Math.hypot((x + 0.5 - lake.cx) / lake.rx, (z + 0.5 - lake.cz) / lake.rz) + 0.08 * Math.sin(x * 0.7 + z * 0.4);
        if (d < 1.18) t = TILE.SAND;
        if (d < 1) t = TILE.WATER;
      } else if (zn.id === 'peak') {
        t = nz > 0.2 ? TILE.FOREST : TILE.GRASS; // pinares y laderas nevadas (el color de nieve lo pone el suelo)
        if (nz < -1.0) t = TILE.MEADOW;
      }
      if (x >= MAP - 2 || z >= MAP - 2) t = TILE.FOREST;
      tiles[idx(x, z)] = t;
    }
  }
  // caminos desde la puerta
  const path = (xa, za, xb, zb) => { const n = Math.max(Math.abs(xb - xa), Math.abs(zb - za)); for (let i = 0; i <= n; i++) { const x = Math.round(xa + (xb - xa) * i / n), z = Math.round(za + (zb - za) * i / n); for (const [dx, dz] of [[0, 0], [1, 0], [0, 1]]) if (tiles[idx(x + dx, z + dz)] !== TILE.WATER) tiles[idx(x + dx, z + dz)] = TILE.PATH; } };
  if (zn.id === 'coast') path(80, 23, 100, 24);
  if (zn.id === 'deepwood') { path(80, 41, 92, 52); path(92, 52, 98, 64); }
  if (zn.id === 'lake') path(25, 80, 28, 88);
  if (zn.id === 'peak') { path(62, 80, 72, 90); path(72, 90, 86, 98); }
  const add = (type, x, z) => nodes.push({ key: `${type}_${x}_${z}`, type, x, z, v: r() });
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const t = tiles[idx(x, z)];
      if (t === TILE.WATER || t === TILE.PATH || t === TILE.SOIL) continue;
      const q = r();
      if (x >= MAP - 2 || z >= MAP - 2) { if (q < 0.9) add('tree', x, z); continue; }
      if (t === TILE.SAND) { if (q < (zn.id === 'coast' ? 0.08 : 0.2)) add('clay', x, z); }
      else if (t === TILE.FOREST) {
        const rock = zn.id === 'peak' ? 0.16 : 0.05, crys = zn.id === 'peak' ? 0.035 : zn.id === 'deepwood' ? 0.02 : 0.008;
        if (q < 0.4) add('tree', x, z); else if (q < 0.4 + rock) add('rock', x, z); else if (q < 0.4 + rock + crys) add('crystal', x, z);
      } else if (t === TILE.MEADOW) { if (q < 0.14) add('flower', x, z); else if (q < 0.19) add('cotton', x, z); else if (q < 0.2) add('rock', x, z); }
      else if (t === TILE.GRASS) {
        if (q < (zn.id === 'peak' ? 0.03 : 0.035)) add('tree', x, z); else if (q < (zn.id === 'peak' ? 0.1 : 0.05)) add('rock', x, z); else if (q < 0.07) add('flower', x, z);
      }
    }
  }
  for (let i = 0; i < Math.round(((x1 - x0) * (z1 - z0)) / 6); i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
    const t = tiles[idx(Math.floor(x), Math.floor(z))];
    const s = 0.6 + r() * 0.8, rot = r() * 6.28;
    if (t === TILE.GRASS || t === TILE.MEADOW || t === TILE.FOREST) tufts.push({ x, z, s, r: rot });
  }
}
/** ¿Está este punto en el Pico Nevado? (nieve todo el año: solo aspecto) → 0..1 */
export const snowAt = (px, pz) => (px > MAP ? 0 : 1) * Math.min(1, Math.max(0, (pz - 80) / 5)) * Math.min(1, Math.max(0, (px - 51) / 5));
export const tileAt = (world, x, z) => (inMap(x, z) ? world.tiles[idx(x, z)] : TILE.WATER);
