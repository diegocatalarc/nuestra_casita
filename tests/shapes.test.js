import { describe, it, expect } from 'vitest';
import { shape } from '../src/scene/shapes';

describe('formas modeladas', () => {
  it('misma forma, misma geometría (caché) y determinista', () => {
    expect(shape(['shrub', 0.3, 1])).toBe(shape(['shrub', 0.3, 1]));
    expect(shape(['shrub', 0.3, 1])).not.toBe(shape(['shrub', 0.3, 2]));
  });
  it('el tejado a dos aguas mira hacia arriba en los dos ejes', () => {
    for (const ax of ['x', 'z']) {
      const g = shape(['gableRoof', 2, 1.6, 1.2, ax]), p = g.attributes.normal; let up = 0, down = 0;
      for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0.3) up++; if (p.getY(i) < -0.3) down++; }
      expect(up).toBeGreaterThan(down * 4);
      g.computeBoundingBox(); const w = g.boundingBox.max.x, d = g.boundingBox.max.z;
      expect(w).toBeCloseTo(2, 0); expect(d).toBeCloseTo(1.6, 0);
    }
  });
});
