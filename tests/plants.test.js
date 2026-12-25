import { describe, it, expect } from 'vitest';
import { plant, flowerKind, FLOWER_KINDS, FLOWER_COLORS } from '../src/scene/plants';

const all = [...FLOWER_KINDS.flatMap((k) => [['clump', k, 420], ['single', k, 150]]), ['leafy', 46, 260], ['leafy', 26, 260], ['rock', undefined, 420], ['clay', undefined, 400], ['crystal', undefined, 420], ['cotton', undefined, 600], ['pebble', undefined, 30], ['reed', undefined, 90], ['lily', undefined, 30], ['lotus', undefined, 60]];
describe('plantas y rocas modeladas', () => {
  it('geometría válida, con teñido por vértice y dentro del presupuesto', () => {
    for (const [k, a, max] of all) {
      const g = a === undefined ? plant(k) : plant(k, a), n = g.attributes.position.count;
      for (const at of ['position', 'normal', 'color']) expect(g.attributes[at].array.every(Number.isFinite), `${k} ${at}`).toBe(true);
      expect(g.attributes.aTint.count).toBe(n);
      expect(g.index.count / 3, `${k} ${a}`).toBeLessThan(max);
      let bad = 0; const p = g.attributes.position, q = g.attributes.normal, I = g.index.array; // la cara y su normal miran al mismo lado
      for (let i = 0; i < I.length; i += 3) {
        const [A, B, C] = [I[i], I[i + 1], I[i + 2]].map((j) => [p.getX(j), p.getY(j), p.getZ(j)]), u = B.map((v, d) => v - A[d]), w = C.map((v, d) => v - A[d]);
        const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        if (N[0] * q.getX(I[i]) + N[1] * q.getY(I[i]) + N[2] * q.getZ(I[i]) < -1e-7) bad++;
      }
      expect(bad / (I.length / 3), `${k} ${a}`).toBeLessThan(0.03);
    }
  });
  it('las flores crecen por manchas y salen las cuatro especies', () => {
    const c = {}; let same = 0, n = 0;
    for (let x = 0; x < 120; x += 2) for (let z = 0; z < 120; z += 2) { const k = flowerKind(x, z); c[k] = (c[k] || 0) + 1; n++; if (k === flowerKind(x + 2, z)) same++; }
    for (const k of FLOWER_KINDS) { expect(c[k] / n).toBeGreaterThan(0.08); expect(FLOWER_COLORS[k]).toHaveLength(5); }
    expect(same / n).toBeGreaterThan(0.7);
  });
  it('las hojas de la copa van pegadas a ella', () => {
    const p = plant('leafy', 46, 0.34, 1).attributes.position;
    for (let i = 0; i < p.count; i++) expect(Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).toBeLessThan(1.06);
  });
  it('todas nacen del suelo', () => {
    for (const a of [['rock'], ['clay'], ['crystal'], ['cotton'], ['reed'], ...FLOWER_KINDS.map((k) => ['clump', k])]) { const g = plant(...a); g.computeBoundingBox(); expect(g.boundingBox.min.y, a.join()).toBeLessThan(0.03); expect(g.boundingBox.min.y, a.join()).toBeGreaterThan(-0.35); }
  });
  it('la especie sale de la posición y no cambia entre versiones', () => {
    expect([[3, 4], [20, 30], [44, 18], [60, 22], [8, 40]].map(([x, z]) => flowerKind(x, z))).toMatchInlineSnapshot(`
      [
        "poppy",
        "lavender",
        "tulip",
        "tulip",
        "tulip",
      ]
    `);
  });
  it('los nenúfares miran al cielo', () => { const n = plant('lily').attributes.normal; for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.9); });
});
