// Modelo de la mesa de 3×3 (tools/blender/mesa.py): una pieza por ingrediente, del tamaño de una casilla.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHAPES } from '../src/game/patterns';

const b = fs.readFileSync('src/assets/places/mesa.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
const mesh = Object.fromEntries(j.nodes.filter((n) => n.mesh != null).map((n) => { const p = j.meshes[n.mesh].primitives[0], a = j.accessors[p.attributes.POSITION], s = (n.scale?.[0] || 1) / (a.normalized && a.componentType === 5122 ? 32767 : 1); return [n.name, { tris: j.accessors[p.indices].count / 3, min: a.min.map((v) => v * s), max: a.max.map((v) => v * s) }]; }));
const ids = [...new Set(Object.values(SHAPES).flat(2).filter(Boolean))], pz = ids.map((k) => [k, mesh['pz.' + k]]);

describe('piezas de la mesa', () => {
  it('están la mesa y todos los ingredientes de las recetas', () => {
    for (const k of ['mesa', 'mesa.tinta', 'mesa.lam', ...ids.map((i) => 'pz.' + i)]) expect(mesh[k], k).toBeTruthy();
    expect(Object.keys(mesh).filter((k) => k.startsWith('pz.')).length).toBe(ids.length);
  });
  it('caben en una casilla, centradas y apoyadas', () => {
    for (const [k, m] of pz) {
      expect(Math.abs(m.min[1]), k).toBeLessThan(0.001);
      for (const i of [0, 2]) { expect(Math.abs(m.min[i] + m.max[i]), k).toBeLessThan(0.002); expect(m.max[i] - m.min[i], k).toBeLessThan(0.22); }
      expect(Math.max(m.max[0] - m.min[0], m.max[1] * 0.57 + (m.max[2] - m.min[2]) * 0.82), k).toBeGreaterThan(0.15);
    }
  });
  it('son ligeras', () => { for (const [k, m] of pz) expect(m.tris, k).toBeLessThanOrEqual(360); expect(b.length).toBeLessThan(450 * 1024); });
});
if (process.env.TABLA) console.log(pz.map(([k, m]) => `${k} ${m.tris} ${[0, 1, 2].map((i) => (m.max[i] - m.min[i]).toFixed(3)).join('×')}`).join('\n'), '\ntotal', pz.reduce((a, [, m]) => a + m.tris, 0), b.length);
