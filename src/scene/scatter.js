import * as THREE from 'three';
import { MAP, TILE, HOUSE } from '../game/constants';
import { idx } from '../game/worldGen';
import { siteCleared } from '../game/sites';
import { hashStr } from '../game/rng';
import { sampleGround } from './ground';
import { PAVED } from './paving';
import { WATER_Y } from './water';

export const h01 = (k) => (hashStr(k) % 10000) / 10000;
const tmp = new THREE.Color();

/**
 * Dónde van juncos, nenúfares y piedras (los dibuja Details.jsx). Sale solo del mundo: igual en los dos dispositivos.
 * reeds [x, z, escala] · pads [x, z, escala, conFlor] · pebbles [x, z, escala, y]
 */
export function scatterDetails(world, paved = PAVED) {
  const tiles = world.tiles, at = (x, z) => (x < 0 || z < 0 || x >= MAP || z >= MAP ? TILE.WATER : tiles[idx(x, z)]);
  const reeds = [], pads = [], pebbles = [];
  const nodeAt = (x, z) => world.byTile.has(`${x}_${z}`);
  /** Mar o bahía: mucha agua alrededor. Ahí no crecen juncos ni nenúfares, que son de río y de charca. */
  const open = (x, z) => { let w = 0, n = 0; for (let b = -8; b <= 8; b += 2) for (let a = -8; a <= 8; a += 2) { const i = x + a, j = z + b; if (i < 0 || j < 0 || i >= MAP || j >= MAP) continue; n++; if (at(i, j) === TILE.WATER) w++; } return w / n > 0.4; };
  /** Piedra apoyada en el suelo (o en la superficie, si está en el agua) y algo hundida; nunca en losas, nodos ni la casa. */
  const stone = (x, z, k) => {
    const i = Math.floor(x), j = Math.floor(z);
    if (paved.has(`${i},${j}`) || nodeAt(i, j) || (x > HOUSE.x - 0.3 && x < HOUSE.x + HOUSE.w + 0.3 && z > HOUSE.z - 0.3 && z < HOUSE.z + HOUSE.d + 0.3)) return;
    pebbles.push([x, z, k, Math.max(sampleGround(world, 0, x, z, tmp), WATER_Y) - 0.012 * k]);
  };
  for (let z = 1; z < MAP - 1; z++) for (let x = 1; x < MAP - 1; x++) {
    const t = at(x, z), k = `${x},${z}`;
    const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, z + b) === TILE.WATER);
    if (t === TILE.SAND && nearWater && !nodeAt(x, z) && !open(x, z)) {
      for (let n = 0; n < 3; n++) if (h01(k + 'r' + n) < 0.6) reeds.push([x + h01(k + 'rx' + n), z + h01(k + 'rz' + n), 0.7 + h01(k + 'rs' + n) * 0.8]);
    }
    if (t === TILE.WATER && h01(k + 'p') < 0.09 && !open(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, z + b) !== TILE.WATER)) pads.push([x + 0.2 + h01(k + 'px') * 0.6, z + 0.2 + h01(k + 'pz') * 0.6, 0.5 + h01(k + 'ps') * 0.5, h01(k + 'pf') < 0.35]);
    if ((t === TILE.SAND || t === TILE.PATH || t === TILE.GRASS) && !nodeAt(x, z) && h01(k + 'b') < (t === TILE.GRASS ? 0.025 : 0.1)) stone(x + h01(k + 'bx'), z + h01(k + 'bz'), 0.5 + h01(k + 'bs'));
  }
  // piedrecitas que perfilan el camino y piedras medio hundidas en la orilla (solo aspecto)
  const green = (t) => t === TILE.GRASS || t === TILE.MEADOW || t === TILE.FOREST;
  for (let z = 1; z < MAP - 1; z++) for (let x = 1; x < MAP - 1; x++) {
    const t = at(x, z); if (t !== TILE.PATH && t !== TILE.SAND) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const o = at(x + a, z + b), k = `${x},${z},${a},${b}`;
      const path = t === TILE.PATH && green(o), bank = t === TILE.SAND && o === TILE.WATER;
      if (!path && !bank) continue;
      const n = path ? Math.floor(h01(k + 'n') * 4.2) : h01(k + 'n') < 0.5 ? 1 + Math.floor(h01(k + 'm') * 3) : 0;
      const c0 = h01(k + 'c') - 0.5; // racimos: juntas alrededor de un punto, no en fila
      for (let i = 0; i < n; i++) {
        const al = c0 * 0.7 + (h01(k + 'a' + i) - 0.5) * (path ? 0.7 : 0.6), out = path ? 0.5 + (h01(k + 'o' + i) - 0.5) * 0.2 : 0.42 + h01(k + 'o' + i) * 0.4, big = h01(k + 's' + i);
        stone(x + 0.5 + a * out + b * al, z + 0.5 + b * out + a * al, path ? 0.8 + big * 0.9 : 0.9 + big * big * 2.4);
      }
    }
  }
  const out = ([x, z]) => !siteCleared(world, x, z); // los rincones traen sus propios juncos y piedras
  return { reeds: reeds.filter(out), pads: pads.filter(out), pebbles: pebbles.filter(out) };
}

/**
 * Setas del bosque, con forma de nodo de recolección (`gatherNode`). Sus claves (`mush_x_z`) salen del terreno, no de `worldGen`:
 * así no cambian ni el mundo guardado ni dónde se puede plantar. Mismo sitio que las setas de adorno de antes.
 */
export function scatterMushrooms(world) {
  const out = [];
  for (let z = 1; z < MAP - 1; z++) for (let x = 1; x < MAP - 1; x++) {
    const k = `${x},${z}`;
    if (world.tiles[idx(x, z)] !== TILE.FOREST || world.byTile.has(`${x}_${z}`) || h01(k + 'm') >= 0.035 || siteCleared(world, x, z)) continue;
    out.push({ key: `mush_${x}_${z}`, type: 'mush', x, z, v: h01(k + 'mc'), px: x + 0.2 + h01(k + 'mx') * 0.6, pz: z + 0.2 + h01(k + 'mz') * 0.6, k: 1 + h01(k + 'ms') * 0.5 });
  }
  return out;
}
