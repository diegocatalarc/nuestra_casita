import { describe, it, expect } from 'vitest';
import { waystoneSpot, waystonesFor, mountBlock } from '../src/game/travel';
import { MAP, TILE, MOUNTS, WAYSTONES } from '../src/game/constants';
import { idx } from '../src/game/worldGen';

const world = () => ({ tiles: new Uint8Array(MAP * MAP).fill(TILE.WATER) });

describe('viaje', () => {
  it('el poste busca la tierra más cercana al ancla', () => {
    const w = world(); w.tiles[idx(29, 18)] = TILE.GRASS; w.tiles[idx(32, 18)] = TILE.GRASS;
    expect(waystoneSpot(w, WAYSTONES[0])).toEqual({ x: 29.5, z: 18.5 });
    expect(waystoneSpot(world(), WAYSTONES[0])).toBe(null);
  });
  it('solo salen los postes de zonas vuestras', () => {
    const w = world(); w.tiles.fill(TILE.GRASS);
    const ids = waystonesFor(w, { waystones: { home: true } }).map((x) => [x.id, x.active]);
    expect(ids).toEqual([['home', true], ['east', false], ['south', false]]);
    expect(waystonesFor(w, { zones: { southeast: true } }).length).toBe(4);
  });
  it('montura: motivos de bloqueo', () => {
    expect(mountBlock(MOUNTS.horse, { heartsTotal: 10, coins: 999 })).toBe('locked');
    expect(mountBlock(MOUNTS.donkey, { coins: 10 })).toBe('coins');
    expect(mountBlock(MOUNTS.donkey, { coins: 500 })).toBe('');
    expect(mountBlock(MOUNTS.donkey, { coins: 500, mounts: { donkey: {} } })).toBe('owned');
  });
});
