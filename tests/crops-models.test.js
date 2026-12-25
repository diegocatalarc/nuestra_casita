import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CROPS } from '../src/game/constants';
import { cropPhase } from '../src/scene/Crops';

const b = fs.readFileSync('src/assets/places/huerto.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
const tris = Object.fromEntries(j.meshes.map((m) => [m.name, j.accessors[m.primitives[0].indices].count / 3]));

describe('plantas del huerto', () => {
  it('cada cultivo del juego tiene sus cuatro fases y ninguna es pesada', () => {
    for (const id of Object.keys(CROPS)) for (let i = 0; i < 4; i++) { expect(tris[id + i], id + i).toBeGreaterThan(20); expect(tris[id + i], id + i).toBeLessThan(2100); }
    expect(b.length).toBeLessThan(1300 * 1024);
  });
  it('la fase avanza y solo es «maduro» cuando se puede cosechar', () => {
    expect([[1, 0], [2, 0.05], [2, 0.15], [3, 0.4], [3, 0.6], [3, 0.99], [4, 1]].map(([s, p]) => cropPhase(s, p))).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });
});
