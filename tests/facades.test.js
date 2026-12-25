import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { BUILDINGS, NEIGHBORS } from '../src/game/constants';
import { TOWN_BUILDINGS } from '../src/game/exploreData';

const read = (f) => {
  const b = fs.readFileSync(`src/assets/places/${f}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), out = {};
  for (const n of j.nodes) {
    const p = j.meshes[n.mesh].primitives[0], a = j.accessors[p.attributes.POSITION], k = (n.scale?.[0] ?? 1) / 32767; // posiciones en 16 bits
    out[n.name] = { tris: j.accessors[p.indices].count / 3, min: a.min.map((v) => v * k), max: a.max.map((v) => v * k) };
  }
  return { size: b.length, out };
};
const town = read('pueblo'), own = read('casita');

describe('fachadas de Blender', () => {
  it('todo edificio del pueblo y toda casa de vecinos tiene cuerpo, cristales y aspecto abierto y cerrado', () => {
    for (const k of [...TOWN_BUILDINGS.filter((b) => b.style !== 'windmill').map((b) => b.style), ...NEIGHBORS.map((n) => n.id)]) for (const s of ['', '.luz', '.ok', '.mal']) expect(town.out[k + s], k + s).toBeTruthy();
  });
  it('todo lo que se construye tiene modelo, y tejado si lo tenía', () => {
    for (const [k, d] of Object.entries(BUILDINGS)) { expect(own.out[k], k).toBeTruthy(); expect(!!own.out[k + '.techo'], k).toBe(!!d.roof); }
  });
  it('los nombres con varios puntos se encuentran al cargar', () => {
    const src = fs.readFileSync('src/scene/flora.js', 'utf8');
    expect(src).toMatch(/clean = \(n\) => n\.replaceAll\('\.', ''\)/);
  });
  it('pisan el suelo y respetan su huella', () => {
    for (const b of TOWN_BUILDINGS) { const g = town.out[b.style]; if (!g) continue; expect(g.min[1], b.id).toBeGreaterThan(-0.1); expect(g.min[1], b.id).toBeLessThan(0.05); expect(Math.max(g.max[0], -g.min[0]) - b.w / 2, b.id).toBeLessThan(1.15); }
    for (const [k, d] of Object.entries(BUILDINGS)) { const g = own.out[k]; expect(Math.max(g.max[0], -g.min[0]) - d.w / 2, k).toBeLessThan(0.75); expect(Math.max(g.max[2], -g.min[2]) - d.d / 2, k).toBeLessThan(1.1); }
  });
  it('no pesan demasiado', () => {
    for (const f of [town, own]) for (const [n, g] of Object.entries(f.out)) expect(g.tris, n).toBeLessThan(8000);
    expect(town.size + own.size).toBeLessThan(6 * 1024 * 1024);
  });
});
