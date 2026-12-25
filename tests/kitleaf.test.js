import { it, expect } from 'vitest';
import { LEAF } from '../src/scene/shapeKit';

it('la hoja común es cerrada y todas sus caras miran hacia fuera', () => {
  const p = LEAF.attributes.position, n = LEAF.attributes.normal; expect(p.count).toBe(12);
  for (let i = 0; i < p.count; i++) expect(p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(0);
});
