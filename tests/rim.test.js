import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { edgeGlow, needsRim, toEdge } from '../src/game/rim';
import { NEAR, FAR } from '../src/scene/Rim.jsx';
import { MAP } from '../src/game/constants';

const buf = fs.readFileSync('src/assets/places/borde.glb');
const glb = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString());

describe('paisaje de los bordes sur y este', () => {
  it('no se descarga desde la casita, ni con el zoom más lejano en una pantalla grande', () => {
    expect(needsRim(24, 24, 1920, 1080, 24)).toBe(false);
    expect(needsRim(24, 24, 1180, 820, 46)).toBe(false);
  });
  it('está listo antes de que el borde entre en pantalla', () => {
    expect(needsRim(27, MAP - 30, 1180, 820, 46)).toBe(true);
    expect(needsRim(MAP - 30, 27, 1180, 820, 46)).toBe(true);
    expect(toEdge(MAP + 5, 10)).toBe(-5);
  });
  it('la luz de más solo existe junto al borde y con el sol bajo', () => {
    expect(edgeGlow(24, 24, 6.4)).toBe(0);
    for (const h of [0, 3, 9, 12, 16, 22]) expect(edgeGlow(MAP - 2, 60, h)).toBe(0);
    expect(edgeGlow(27, MAP - 4, 6.4)).toBeGreaterThan(0.5);
    expect(edgeGlow(27, MAP - 4, 19.3)).toBeGreaterThan(0.2);
  });
  it('el fichero trae todos los trozos, por debajo del suelo y sin pasarse de peso', () => {
    expect(glb.meshes.map((m) => m.name).sort()).toEqual([...NEAR, ...FAR].sort());
    expect(buf.length).toBeLessThan(3.2 * 1024 * 1024);
    for (const n of glb.nodes) {
      if (['ne', 'so', 'l0', 'l4'].includes(n.name)) continue; // ahí baja la sierra del norte y del oeste
      const a = glb.accessors[glb.meshes[n.mesh].primitives[0].attributes.POSITION], top = (a.max[1] / (a.normalized && a.max[1] > 1 ? 32767 : 1)) * (n.scale?.[1] ?? 1);
      expect(top, n.name).toBeLessThan(0.7);
    }
  });
});
