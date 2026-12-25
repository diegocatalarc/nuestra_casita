import { describe, it, expect } from 'vitest';
import { bodyPart, cachedParts } from '../src/scene/bodyGeo';
import { AVATAR_OPTS } from '../src/game/constants';

const ok = (g) => ['position', 'normal', 'color'].every((k) => g.attributes[k].array.every(Number.isFinite));
const tris = (g) => g.index.count / 3;
describe('cuerpo y ropa', () => {
  it('todas las combinaciones de prendas se modelan bien y dentro del presupuesto', () => {
    AVATAR_OPTS.topStyles.forEach((_, ts) => AVATAR_OPTS.bottomStyles.forEach((_, bs) => {
      const bare = ts === 1 || bs === 1, c = { top: '#e58a8a', bottom: '#5b6b8c', skin: '#fddbc0' };
      const L = [bodyPart('torso', { ts, ...c }), bodyPart('head', { skin: c.skin }), ...[-1, 1].flatMap((side) => [bodyPart('arm', { ts, top: c.top, skin: c.skin, side }), bodyPart('leg', { bare, shorts: !bare && bs === 2, bottom: c.bottom, skin: c.skin, shoe: '#5a4038', side })])];
      if (bare) L.push(bodyPart('skirt', { long: ts === 1, color: c.top }));
      expect(L.every(ok), `${ts}/${bs}`).toBe(true);
      expect(L.reduce((n, g) => n + tris(g), 0), `${ts}/${bs}`).toBeLessThan(7000);
    }));
  });
  it('la misma prenda se comparte', () => { const o = { ts: 0, top: '#fff', skin: '#fff', side: 1 }; expect(bodyPart('arm', o)).toBe(bodyPart('arm', { ...o })); });
  it('la capucha mira hacia fuera', () => {
    const g = bodyPart('torso', { ts: 2, top: '#ffffff', bottom: '#5b6b8c', skin: '#fddbc0' }), p = g.attributes.position, n = g.attributes.normal; let out = 0, all = 0;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < -0.2 && p.getY(i) > 0.26) { all++; if (n.getZ(i) < 0.3) out++; }
    expect(all).toBeGreaterThan(20); expect(out / all).toBeGreaterThan(0.7);
  });
  it('la falda sale de dentro del torso (sin hueco en la cintura)', () => {
    const g = bodyPart('skirt', { long: true, color: '#ffffff' }), p = g.attributes.position; let top = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.05) top = Math.max(top, Math.hypot(p.getX(i), p.getZ(i)));
    expect(top).toBeLessThan(0.13);
  });
  it('probar colores no acumula mallas sin fin', () => {
    for (let i = 0; i < 400; i++) bodyPart('head', { skin: '#' + (0x100000 + i).toString(16) });
    expect(cachedParts()).toBeLessThanOrEqual(220);
  });
});
