import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CLIPS, KINDS, approach, restClip } from '../src/game/beasts';
import { ANIMALS, MOUNTS } from '../src/game/constants';
import { WILD } from '../src/game/austral';

const glb = (k) => { const b = fs.readFileSync(`src/assets/animals/${k}.glb`); return { size: b.length, json: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) }; };

describe('animales con huesos', () => {
  it('hay modelo para cada animal, montura y especie austral, con todas las animaciones y poco peso', () => {
    for (const k of [...Object.keys(ANIMALS), ...Object.keys(MOUNTS), ...Object.keys(WILD)]) {
      expect(KINDS).toContain(k);
      const { size, json } = glb(k);
      expect(json.animations.map((a) => a.name).sort()).toEqual([...CLIPS].sort());
      expect(json.nodes.some((n) => n.name === 'head')).toBe(true);
      expect(size).toBeLessThan(200 * 1024);
      const p = json.meshes[0].primitives[0];
      expect(json.meshes.length).toBe(1); expect(json.accessors[p.indices].count / 3).toBeLessThan(3600);
    }
  });
  it('los dos veis lo mismo, y de noche casi todos duermen', () => {
    const run = (n) => Array.from({ length: 400 }, (_, i) => restClip('dog', 'a1', i, n));
    expect(run(false)).toEqual(run(false));
    expect(new Set(run(false))).toEqual(new Set(['idle', 'eat', 'sleep', 'scratch']));
    expect(run(true).filter((c) => c === 'sleep').length).toBeGreaterThan(300);
  });
  it('la mascota se acerca sin pegarse, no se aleja de su sitio y vuelve', () => {
    const s = { dx: 0, dz: 0 }, go = (px, n, sp) => { let w; for (let i = 0; i < n; i++) w = approach(s, 0, 0, px, 0, 0.05, sp); return w; };
    expect(go(2, 200)).toBe(false); expect(s.dx).toBeGreaterThan(0.95); expect(s.dx).toBeLessThan(1.1);
    go(3.3, 200, 0.8); expect(Math.hypot(s.dx, s.dz)).toBeLessThanOrEqual(1.51);
    go(9, 200); expect(Math.hypot(s.dx, s.dz)).toBeLessThan(0.31); // demasiado lejos: vuelve a lo suyo
    const q = { dx: 0, dz: 0 }; expect(approach(q, 0, 0, 0.5, 0, 0.05)).toBe(false); expect(q.dx).toBe(0);
  });
});
