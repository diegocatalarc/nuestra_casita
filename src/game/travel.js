// Monturas y postes de viaje rápido: funciones puras (sin React ni red).
import { MAP, TILE, WAYSTONES, ZONES } from './constants';
import { idx } from './worldGen';

const LAND = new Set([TILE.GRASS, TILE.MEADOW, TILE.PATH, TILE.SAND]);

/** Casilla de tierra libre más cercana al ancla del poste (solo depende del terreno: igual para los dos). */
export function waystoneSpot(world, ws) {
  const [ax, az] = ws.anchor;
  for (let r = 0; r <= 8; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = ax + dx, z = az + dz;
      if (x < 2 || z < 2 || x >= MAP - 2 || z >= MAP - 2) continue;
      if (LAND.has(world?.tiles?.[idx(x, z)])) return { x: x + 0.5, z: z + 0.5 };
    }
  }
  return null;
}

/** Postes de las zonas que tenéis (la de la casita siempre), con su sitio y si están activados. */
export function waystonesFor(world, couple) {
  return WAYSTONES.filter((w) => !w.zone || ZONES[w.zone]?.free || couple?.zones?.[w.zone]).map((w) => {
    const spot = waystoneSpot(world, w);
    return spot && { ...w, ...spot, active: !!couple?.waystones?.[w.id] };
  }).filter(Boolean);
}

/** ¿Se puede comprar esta montura? → '' si sí, o el motivo. */
export function mountBlock(def, couple) {
  if (couple?.mounts?.[def.id]) return 'owned';
  if ((couple?.heartsTotal || 0) < def.unlockAt) return 'locked';
  if ((couple?.coins || 0) < def.coins) return 'coins';
  return '';
}
