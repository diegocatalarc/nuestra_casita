import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { generateWorld } from '../src/game/worldGen';
import { MAP } from '../src/game/constants';
import { dockSpot } from '../src/scene/Valley';

const read = (f) => { const b = fs.readFileSync(`src/assets/places/${f}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); return { b, j, m: Object.fromEntries(j.meshes.map((m) => [m.name, m.primitives[0]])) }; };
const box = (g, n) => { const a = g.j.accessors[g.m[n].attributes.POSITION], q16 = a.normalized ? 32767 : 1, node = g.j.nodes.find((q) => g.j.meshes[q.mesh].name === n), s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0]; return { min: a.min.map((v, i) => (v / q16) * s[i] + t[i]), max: a.max.map((v, i) => (v / q16) * s[i] + t[i]) }; };

describe('valle y río', () => {
  const v = read('valle'), r = read('rio');
  it('el valle rodea los dos bordes del fondo y no pisa ninguna casilla', () => {
    const names = ['esq', ...[0, 1, 2, 3, 4, 5].flatMap((i) => [`n${i}`, `o${i}`])];
    for (const n of names) { expect(v.m[n], n).toBeTruthy(); expect(v.j.accessors[v.m[n].indices].count / 3, n).toBeLessThan(12000); }
    for (const n of names) { const b = box(v, n), side = n[0] === 'n' ? 2 : 0; expect(b.max[side], n).toBeLessThan(0.9); }
    expect(box(v, 'n5').max[0]).toBeGreaterThan(MAP); expect(box(v, 'o5').max[2]).toBeGreaterThan(MAP);
    expect(v.b.length).toBeLessThan(6 * 1024 * 1024);
  });
  it('están las piezas del río y la barca tiene el fondo por encima del agua', () => {
    for (const n of ['agua', 'espuma', 'puente', 'orilla', 'muelle', 'barca', 'remo']) expect(r.m[n], n).toBeTruthy();
    const y = Number(/p\.box\(\(xx, (-[\d.]+), -0\.08\)/.exec(fs.readFileSync('tools/blender/valle.py', 'utf8'))[1]);
    expect(y).toBeGreaterThan(-0.26 + 0.05); // agua a −0,26; margen para el cabeceo
  });
  it('el muelle busca un hueco libre y se aparta de lo que construyáis', () => {
    const w = generateWorld(7), a = dockSpot(w, {}, {}); expect(a).toBeTruthy();
    const b = dockSpot(w, { q: { x: Math.floor(a[0] + 1), z: Math.floor(a[2]), w: 2, d: 2 } }, {}); expect(b).not.toEqual(a);
  });
});
