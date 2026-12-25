import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { POIS, TOWN_BUILDINGS } from '../src/game/exploreData';
import { POI_PARTS, TOWN_PARTS } from '../src/game/worldParts';
import { PLACES } from '../src/scene/Places';

const b = fs.readFileSync('src/assets/places/lugares.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
const mesh = Object.fromEntries(j.meshes.map((m) => [m.name, m.primitives[0]]));
const tris = (n) => j.accessors[mesh[n].indices].count / 3, box = (n) => j.accessors[mesh[n].attributes.POSITION];

describe('lugares especiales', () => {
  it('todo lugar del mapa tiene modelo, de Blender o de piezas', () => {
    for (const p of POIS) expect(!!PLACES[p.kind] || !!POI_PARTS[p.kind]?.length, p.id).toBe(true);
    for (const q of TOWN_BUILDINGS) expect(!!PLACES[q.style] || !!TOWN_PARTS[q.style], q.id).toBe(true);
  });
  it('están todas las piezas que dibuja Places.jsx', () => {
    const src = fs.readFileSync('src/scene/Places.jsx', 'utf8') + fs.readFileSync('src/scene/Austral.jsx', 'utf8') + fs.readFileSync('src/scene/placeGeo.js', 'utf8');
    const used = [...src.matchAll(/<Piece k="([^"]+)"|place\('([^']+)'\)/g)].map((m) => m[1] || m[2]);
    expect(used.length).toBeGreaterThan(14);
    for (const n of used) expect(mesh[n], n).toBeTruthy();
  });
  it('son ligeros y pisan el suelo', () => {
    expect(b.length).toBeLessThan(1100 * 1024);
    for (const n of Object.keys(mesh)) expect(tris(n), n).toBeLessThan(4600);
    for (const n of ['arbol', 'arbol.inv', 'faro', 'santuario', 'barco', 'molino', 'roca']) { expect(box(n).min[1], n).toBeLessThan(0.05); expect(box(n).max[1], n).toBeGreaterThan(2); }
  });
  it('la roca y el molino no se salen de su huella', () => {
    const w = (n, i) => Math.max(-box(n).min[i], box(n).max[i]);
    expect(w('roca', 0)).toBeLessThan(4.2); expect(w('roca', 2)).toBeLessThan(2.8); expect(w('molino', 0)).toBeLessThan(2.1);
  });
});
