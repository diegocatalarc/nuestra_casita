import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { BUILDINGS } from '../src/game/constants';

const b = fs.readFileSync('src/assets/places/interior.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), out = {};
for (const n of j.nodes) {
  const p = j.meshes[n.mesh].primitives[0], a = j.accessors[p.attributes.POSITION], k = (n.scale?.[0] ?? 1) / 32767;
  out[n.name] = { tris: j.accessors[p.indices].count / 3, min: a.min.map((v) => v * k), max: a.max.map((v) => v * k) };
}
describe('interiores de Blender', () => {
  it('caben dentro del edificio y pisan su suelo', () => {
    for (const t of ['house', 'kitchen']) {
      const g = out['int.' + t], d = BUILDINGS[t];
      expect(g, t).toBeTruthy(); expect(out[`int.${t}.fuego`], t).toBeTruthy();
      expect(g.min[1]).toBeGreaterThan(0.05); expect(g.max[1]).toBeLessThan(d.H + 0.1);
      for (const [i, s] of [[0, d.w], [2, d.d]]) { expect(-g.min[i], t).toBeLessThan(s / 2); expect(g.max[i], t).toBeLessThan(s / 2); }
    }
  });
  it('no pasan de su presupuesto', () => {
    expect(b.length).toBeLessThan(1.1e6);
    expect(Object.values(out).reduce((s, g) => s + g.tris, 0)).toBeLessThan(36000);
  });
});
