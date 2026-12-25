// Ampliaciones v2 (mapa 120×120): se llega andando desde la casita y cada zona tiene su poste y su descubrimiento.
import { describe, it, expect } from 'vitest';
import { generateWorld, idx } from '../src/game/worldGen';
import { MAP, GRID, TILE, NODE_DEFS, ZONES } from '../src/game/constants';
import { waystonesFor } from '../src/game/travel';

const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true };
function reach(w) {
  const block = new Uint8Array(GRID * GRID);
  for (let i = 0; i < block.length; i++) block[i] = w.tiles[i] === TILE.WATER || w.tiles[i] === TILE.VOID ? 1 : 0;
  for (const n of w.nodes) if (NODE_DEFS[n.type].blocks) block[idx(n.x, n.z)] = 1;
  const seen = new Uint8Array(GRID * GRID), q = [idx(27, 18)]; seen[q[0]] = 1;
  while (q.length) {
    const c = q.pop(), x = c % GRID, z = (c / GRID) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (nx < 1 || nz < 1 || nx > MAP - 2 || nz > MAP - 2) continue;
      const k = idx(nx, nz); if (!seen[k] && !block[k]) { seen[k] = 1; q.push(k); }
    }
  }
  return seen;
}
describe('ampliaciones v2', () => {
  for (const seed of ['abc123', 'xk9q', 'pareja-77']) {
    it(`se llega a pie a los postes nuevos (${seed})`, () => {
      const w = generateWorld(seed, ALL), seen = reach(w);
      const ws = waystonesFor(w, { zones: ALL });
      for (const id of ['coast', 'deepwood', 'lake', 'peak']) {
        const p = ws.find((x) => x.id === id);
        expect(p, id).toBeTruthy();
        expect(seen[idx(Math.floor(p.x), Math.floor(p.z))], `poste ${id}`).toBe(1);
      }
      for (const id of ['pier', 'mushring', 'willows', 'summit']) expect(w.pois.some((p) => p.id === id), id).toBe(true);
    });
  }
  it('sin comprarlas no hay nada en ellas', () => {
    const w = generateWorld('abc123', {});
    expect(w.tiles[idx(100, 100)]).toBe(TILE.VOID);
    expect(w.pois.some((p) => p.id === 'summit')).toBe(false);
    expect(Object.values(ZONES).filter((z) => z.v2).every((z) => !z.gate && z.door)).toBe(true);
  });
});
