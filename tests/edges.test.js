import { describe, it, expect } from 'vitest';
import { voidDistance } from '../src/scene/Land.jsx';
import { MAP, TILE } from '../src/game/constants';

describe('voidDistance (neblina de los bordes)', () => {
  it('es 0 en vuestra tierra y crece al alejarse dentro de lo no comprado', () => {
    const tiles = new Uint8Array(MAP * MAP).fill(TILE.VOID);
    for (let z = 0; z < MAP; z++) for (let x = 0; x < 10; x++) tiles[z * MAP + x] = TILE.GRASS;
    const d = voidDistance(tiles);
    expect(d[5 * MAP + 3]).toBe(0);
    expect(d[5 * MAP + 10]).toBe(1);
    expect(d[5 * MAP + 15]).toBe(6);
    expect(d[5 * MAP + 40]).toBeGreaterThan(d[5 * MAP + 20]);
  });
});
