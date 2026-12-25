import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { BROAD, BUSHES, PINES, ROCKS } from '../src/scene/flora';

const b = fs.readFileSync('src/assets/nature/flora.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
const mesh = Object.fromEntries(j.meshes.map((m) => [m.name, m.primitives[0]]));
const tris = (n) => j.accessors[mesh[n].indices].count / 3, box = (n) => j.accessors[mesh[n].attributes.POSITION];

describe('árboles, arbustos y rocas', () => {
  it('están todas las formas, con su versión de cada estación', () => {
    for (const n of [...BROAD, ...PINES, ...BUSHES, ...ROCKS, 'tocon']) expect(mesh[n], n).toBeTruthy();
    for (const n of BROAD) for (const e of ['pri', 'oto', 'inv']) expect(mesh[`${n}.${e}`], n + e).toBeTruthy();
    expect(mesh['frutal.ver']).toBeTruthy();
  });
  it('se mantienen ligeras: se dibujan cientos a la vez', () => {
    expect(b.length).toBeLessThan(300 * 1024);
    for (const n of BROAD) for (const e of ['pri', 'ver', 'oto']) expect(tris(n) + (mesh[`${n}.${e}`] ? tris(`${n}.${e}`) : 0), n).toBeLessThan(600);
    for (const n of BROAD) expect(tris(`${n}.inv`)).toBeLessThan(330);
    for (const n of PINES) expect(tris(n)).toBeLessThan(331); // lo que costaba el pino anterior
    for (const n of [...BUSHES, ...ROCKS]) expect(tris(n)).toBeLessThan(230);
  });
  it('pisan el suelo', () => {
    for (const n of [...BROAD, ...PINES, ...BUSHES, ...ROCKS, 'tocon']) { expect(box(n).min[1], n).toBeLessThan(0.02); expect(box(n).min[1], n).toBeGreaterThan(-0.2); }
  });
});
