import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { generateWorld, idx } from '../src/game/worldGen';
import { TILE } from '../src/game/constants';
import { scatterDetails } from '../src/scene/scatter';
import { PAVED } from '../src/scene/paving';
import { WATER_Y } from '../src/scene/water';
import { relief, reliefMask, sampleGround, TOP } from '../src/scene/ground';

const w = generateWorld(12345), c = new THREE.Color();
describe('suelo', () => {
  it('es igual en los dos dispositivos', () => { // dos mundos generados por separado
    const v = generateWorld(12345); expect(scatterDetails(v)).toEqual(scatterDetails(w));
    for (const [x, z] of [[10.3, 20.7], [36.2, 44.1]]) { const a = sampleGround(w, 0, x, z, c), h = c.getHex(); expect(sampleGround(v, 0, x, z, c)).toBe(a); expect(c.getHex()).toBe(h); }
  });
  it('las piedras se apoyan en el suelo o en el agua y no pisan losas ni recursos', () => {
    const { pebbles, reeds, pads } = scatterDetails(w); expect(pebbles.length).toBeGreaterThan(200); expect(reeds.length).toBeGreaterThan(50); expect(pads.length).toBeGreaterThan(3);
    for (const [x, z, k, y] of pebbles) {
      const i = Math.floor(x), j = Math.floor(z);
      expect(PAVED.has(`${i},${j}`) || w.byTile.has(`${i}_${j}`)).toBe(false);
      expect(y).toBeCloseTo(Math.max(sampleGround(w, 0, x, z, c), WATER_Y) - 0.012 * k, 5);
    }
  });
  it('toda casilla de tierra queda por encima del agua', () => { for (let z = 1; z < 49; z++) for (let x = 1; x < 49; x++) { const t = w.tiles[idx(x, z)]; if (t !== TILE.WATER && t !== TILE.BRIDGE) expect(sampleGround(w, 0, x + 0.5, z + 0.5, c)).toBeGreaterThan(WATER_Y); } });
  it('las lomas no cambian la altura pisable: el prado sigue casi plano', () => {
    for (let z = 2; z < 48; z++) for (let x = 2; x < 48; x++) {
      const near = [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => [TILE.GRASS, TILE.MEADOW, TILE.FOREST].includes(w.tiles[idx(x + a, z + b)])));
      if (near) expect(Math.abs(sampleGround(w, 0, x + 0.5, z + 0.5, c) - TOP[TILE.GRASS])).toBeLessThan(0.05);
    }
  });
  it('sin relieve dentro del agua', () => { expect(reliefMask(-0.3)).toBe(0); expect(reliefMask(0)).toBeGreaterThan(0.9); expect(Number.isFinite(relief(3.3, 7.7))).toBe(true); });
});
