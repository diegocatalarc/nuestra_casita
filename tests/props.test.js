import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { shape } from '../src/scene/shapes';
import { PROP_SHAPES } from '../src/scene/propShapes';

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// tope de triángulos por pieza: varias salen muchas veces en pantalla y deben ir bien en el iPad
const MAX = { stall: 5200, well: 2400, planter: 1300, scarecrow: 1300, mailbox: 1300, breadstand: 1300, fountain: 1200, lamppost: 700, barrel: 750, bench: 600 };
const ARGS = { fruit: ['apple'], plank: [1, 0.3], trunk: [1, 0.15], veg: ['cabbage'] };
describe('objetos modelados', () => {
  for (const name of Object.keys(PROP_SHAPES)) it(name, () => {
    const g = shape([name, ...(ARGS[name] || [])]);
    for (const k of ['position', 'normal', 'color']) expect(g.attributes[k].array.every(Number.isFinite), k).toBe(true);
    expect(tris(g)).toBeGreaterThan(8); expect(tris(g)).toBeLessThan(MAX[name] || 2000);
  });
  it('ninguna se ve hueca: desde fuera casi siempre se choca con una cara de frente', () => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ray = new THREE.Raycaster();
    for (const name of Object.keys(PROP_SHAPES)) {
      const mesh = new THREE.Mesh(shape([name, ...(ARGS[name] || [])]), mat); mesh.geometry.computeBoundingSphere(); const { center: c, radius: R } = mesh.geometry.boundingSphere; let hit = 0, back = 0;
      for (let k = 0; k < 8; k++) { // desde alrededor y algo por encima, como la cámara
        const D = new THREE.Vector3(Math.cos(k * 0.785), 0.8, Math.sin(k * 0.785)).normalize(), U = new THREE.Vector3(0, 1, 0).cross(D).normalize(), V = D.clone().cross(U);
        for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
          ray.set(c.clone().addScaledVector(D, R * 3).addScaledVector(U, (a / 5.5) * R * 0.9).addScaledVector(V, (b / 5.5) * R * 0.9), D.clone().negate());
          const h = ray.intersectObject(mesh)[0]; if (h) { hit++; if (h.face.normal.dot(ray.ray.direction) > 0) back++; }
        }
      }
      expect(hit, name).toBeGreaterThan(20); expect(back / hit, name).toBeLessThan(0.08);
    }
  });
  it('la misma pieza se modela una sola vez', () => expect(shape(['barrel', 0.24, 0.62])).toBe(shape(['barrel', 0.24, 0.62])));
});
