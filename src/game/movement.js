// Colisiones y pathfinding sobre la rejilla. Estado mutable, fuera de React.
import { GRID, TILE, NODE_DEFS, BUILDINGS, NEIGHBORS, TOWN_BUILDINGS } from './constants';
import { idx, inBounds } from './worldGen';
import { BLOCKED } from './austral';
import { closedTiles, ground } from './sierra';
import { deckY } from './sites';
import { nodeAlive } from './logic';
import { propFree } from './villageProps';
import { MESA_D, MESA_W } from './mesaSite';
import { serviceBlocks } from './services';
import { TILES as EXPEDIENTE } from './expedienteSite';

export const ctx = { blocked: new Uint8Array(GRID * GRID), tiles: null, deck: new Set(), moored: new Set(), walls: [], ready: false, services: '' };

export function rebuildCollision(world, nodesState, buildings, now, couple = null, sites = []) {
  const g = ctx.blocked;
  ctx.tiles = world.tiles;
  for (let i = 0; i < g.length; i++) g[i] = world.tiles[i] === TILE.WATER || world.tiles[i] === TILE.VOID ? 1 : 0;
  for (const nb of NEIGHBORS) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) g[idx(nb.house.x + dx, nb.house.z + dz)] = 1;
  const fr = { fountain: propFree('fountain', buildings), stall: propFree('stall', buildings) };
  for (const [x, z, k] of [[43, 18, 'fountain'], [43, 19, 'fountain'], [40, 20, 'stall'], [40, 21, 'stall'], [59, 19], [60, 19]]) if (!k || fr[k]) g[idx(x, z)] = 1; // fuentes y puesto del pueblo (si no hay un edificio encima)
  for (const b of TOWN_BUILDINGS) if (world.tiles[idx(b.x, b.z)] !== TILE.VOID) for (let dz = 0; dz < b.d; dz++) for (let dx = 0; dx < b.w; dx++) g[idx(b.x + dx, b.z + dz)] = 1;
  if (world.tiles[idx(57, 17)] !== TILE.VOID) for (const [x, z] of EXPEDIENTE) g[idx(x, z)] = 1; // tablón y mesa del Ayuntamiento
  if (world.tiles[idx(62, 62)] !== TILE.VOID) for (let dx = -1; dx <= 1; dx++) g[idx(62 + dx, 62)] = 1;
  for (const k of BLOCKED) { const [x, z] = k.split('_'); g[idx(+x, +z)] = 1; } // construcciones de la isla
  for (const k of closedTiles(couple)) g[k] = 1; // en la Sierra: puente sin arreglar y calzada bajo el agua
  if (couple?.mesa) for (let dz = 0; dz < MESA_D; dz++) for (let dx = 0; dx < MESA_W; dx++) g[idx(couple.mesa.x + dx, couple.mesa.z + dz)] = 1; // mesa de trabajo
  const posts = serviceBlocks(couple); ctx.services = posts.join(); // escuela, molino y torre (las rutas de los vecinos se rehacen si cambian)
  for (const k of posts) { const [x, z] = k.split('_'); if (world.tiles[idx(+x, +z)] !== TILE.VOID) g[idx(+x, +z)] = 1; }
  // rincones de Costa y Lago (game/sites.js): su huella cierra el paso y las tablas del muelle lo abren
  ctx.deck = new Set(); ctx.moored = new Set();
  const cell = (k) => { const [x, z] = k.split('_'); return idx(+x, +z); };
  for (const s of sites) { for (const k of s.block) g[cell(k)] = 1; for (const k of s.deck) { g[cell(k)] = 0; ctx.deck.add(cell(k)); } for (const k of s.boat) ctx.moored.add(cell(k)); }
  ground.deck = sites.some((s) => s.deck.length) ? (x, z) => { for (const s of sites) if (s.deck.length) { const y = deckY(s, x, z); if (y) return y; } return 0; } : null;
  for (const n of world.nodes) {
    if (NODE_DEFS[n.type].blocks && nodeAlive(n, nodesState, now)) g[idx(n.x, n.z)] = 1;
  }
  ctx.walls = Object.values(buildings).filter((b) => !BUILDINGS[b.type]?.open);
  ctx.ready = true;
}

export const tileBlocked = (x, z) => !inBounds(x, z) || ctx.blocked[idx(x, z)] === 1;

/** El bote solo navega por agua (y bajo el puente). */
export const boatTileBlocked = (x, z) => {
  if (!ctx.tiles || !inBounds(x, z)) return true;
  if (ctx.deck.has(idx(x, z)) || ctx.moored.has(idx(x, z))) return true; // muelle y barca amarrada
  const t = ctx.tiles[idx(x, z)];
  return t !== TILE.WATER && t !== TILE.BRIDGE;
};
export function boatBlockedPoint(x, z) {
  const R = 0.3;
  return boatTileBlocked(Math.floor(x - R), Math.floor(z - R)) || boatTileBlocked(Math.floor(x + R), Math.floor(z - R)) ||
    boatTileBlocked(Math.floor(x - R), Math.floor(z + R)) || boatTileBlocked(Math.floor(x + R), Math.floor(z + R));
}

/** Dónde queda algo aparcado (bote o montura) si ha salido un rincón o una obra encima: la casilla libre más cercana, nunca en un charco sin salida.
 *  Se calcula al mirar; la posición guardada no se toca hasta que alguien lo use. */
export function parkedAt(m, boat = false) {
  if (!m || !ctx.ready || !(boat ? boatBlockedPoint : blockedPoint)(m.x, m.z)) return m;
  const shut = boat ? boatTileBlocked : tileBlocked, cx = Math.floor(m.x), cz = Math.floor(m.z);
  const roomy = (x, z) => { const seen = new Set([idx(x, z)]), q = [[x, z]]; for (let i = 0; i < q.length && q.length < 30; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = q[i][0] + a, Z = q[i][1] + b; if (!shut(X, Z) && !seen.has(idx(X, Z))) { seen.add(idx(X, Z)); q.push([X, Z]); } } return q.length >= 30; };
  const nearPier = (x, z) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = idx(x + a, z + b); if (ctx.deck.has(k) || ctx.moored.has(k)) return true; } return false; }; // el casco mide más de una casilla
  let best = null;
  for (let r = 0; r <= 12 && !(best && r > best.d + 1); r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r || shut(cx + a, cz + b)) continue;
    const d = Math.hypot(cx + a + 0.5 - m.x, cz + b + 0.5 - m.z);
    if ((!best || d < best.d) && !(boat && nearPier(cx + a, cz + b)) && roomy(cx + a, cz + b)) best = { x: cx + a + 0.5, z: cz + b + 0.5, d };
  }
  return best ? { ...m, x: best.x, z: best.z } : m;
}

export function blockedPoint(x, z) {
  const R = 0.2;
  if (tileBlocked(Math.floor(x - R), Math.floor(z - R)) || tileBlocked(Math.floor(x + R), Math.floor(z - R)) ||
      tileBlocked(Math.floor(x - R), Math.floor(z + R)) || tileBlocked(Math.floor(x + R), Math.floor(z + R))) return true;
  for (const b of ctx.walls) {
    if (x > b.x - 0.28 && x < b.x + 0.22 && z > b.z - 0.28 && z < b.z + b.d) return true; // muro oeste
    if (z > b.z - 0.28 && z < b.z + 0.22 && x > b.x - 0.28 && x < b.x + b.w) return true; // muro norte
  }
  return false;
}

function wallCrossed(x0, z0, x1, z1) {
  for (const b of ctx.walls) {
    if ((x0 - b.x) * (x1 - b.x) < 0) {
      const zc = z0 + ((z1 - z0) * (b.x - x0)) / (x1 - x0);
      if (zc > b.z && zc < b.z + b.d) return true;
    }
    if ((z0 - b.z) * (z1 - b.z) < 0) {
      const xc = x0 + ((x1 - x0) * (b.z - z0)) / (z1 - z0);
      if (xc > b.x && xc < b.x + b.w) return true;
    }
  }
  return false;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** A* 8-direcciones. Termina cuando el centro de un tile queda a ≤ reach del objetivo. */
export function findPath(sx, sz, gx, gz, reach = 0.5, boat = false) {
  const blockedT = boat ? boatTileBlocked : tileBlocked;
  const cx = gx + 0.5, cz = gz + 0.5;
  const start = [Math.floor(sx), Math.floor(sz)];
  const isGoal = (x, z) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= reach;
  if (isGoal(start[0], start[1])) return [];
  const N = GRID * GRID;
  const g = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const open = [];
  const h = (x, z) => Math.max(0, Math.hypot(x + 0.5 - cx, z + 0.5 - cz) - reach);
  const si = idx(start[0], start[1]);
  g[si] = 0; open.push([h(start[0], start[1]), si]);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, cur] = open.splice(bi, 1)[0];
    if (closed[cur]) continue;
    closed[cur] = 1;
    const x = cur % GRID, z = (cur / GRID) | 0;
    if (isGoal(x, z)) {
      const pts = [];
      for (let c = cur; c !== si; c = came[c]) pts.push({ x: (c % GRID) + 0.5, z: ((c / GRID) | 0) + 0.5 });
      return pts.reverse();
    }
    for (const [dx, dz] of DIRS) {
      const nx = x + dx, nz = z + dz;
      if (blockedT(nx, nz)) continue;
      if (dx && dz && (blockedT(x + dx, z) || blockedT(x, z + dz))) continue;
      if (!boat && wallCrossed(x + 0.5, z + 0.5, nx + 0.5, nz + 0.5)) continue;
      const ni = idx(nx, nz);
      if (closed[ni]) continue;
      const ng = g[cur] + (dx && dz ? 1.414 : 1);
      if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; open.push([ng + h(nx, nz), ni]); }
    }
  }
  return null;
}
