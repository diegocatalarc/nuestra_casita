import { describe, it, expect } from 'vitest';
import { kitOf, KIT_IDS } from '../src/scene/kitGeo';
import { CAST } from '../src/game/story/characters';
import { VISITORS } from '../src/game/constants';

const ok = (g) => ['position', 'normal', 'color'].every((k) => g.attributes[k].array.every(Number.isFinite));
describe('vecinos', () => {
  it('cada vecino tiene complexión y algún objeto propio', () => CAST.forEach((c) => {
    const k = kitOf(c.id); expect(KIT_IDS).toContain(c.id);
    const parts = ['body', 'skirt', 'armL', 'armR', 'head'].filter((p) => k[p]); expect(parts.length, c.id).toBeGreaterThan(0);
    parts.forEach((p) => expect(ok(k[p]), `${c.id} ${p}`).toBe(true));
  }));
  it('no hay dos con la misma complexión', () => expect(new Set(CAST.map((c) => JSON.stringify(kitOf(c.id).build))).size).toBe(CAST.length));
  it('los visitantes también tienen ficha', () => VISITORS.forEach((v) => { expect(KIT_IDS).toContain(v.id); for (const p of ['body', 'skirt', 'armL', 'armR', 'head']) { const g = kitOf(v.id)[p]; if (g) expect(ok(g), `${v.id} ${p}`).toBe(true); } }));
  it('sin id, el cuerpo de siempre', () => { expect(kitOf(undefined).build).toEqual({ h: 1, w: 1, head: 1 }); });
});
