import { describe, it, expect } from 'vitest';
import { hairModel, hatFlattens, hairTint } from '../src/scene/hairGeo';
import { AVATAR_OPTS } from '../src/game/constants';

const tris = (m) => [m.cap, ...m.tails.map((t) => t.g)].reduce((n, g) => n + g.index.count / 3, 0);

describe('peinados modelados', () => {
  it('cada peinado del Vestidor tiene su modelo, con y sin sombrero, sin números inválidos', () => {
    AVATAR_OPTS.hairStyles.forEach((_, i) => [false, true].forEach((flat) => {
      const m = hairModel(i, flat);
      for (const g of [m.cap, ...m.tails.map((t) => t.g)]) for (const k of ['position', 'normal', 'color']) expect(g.attributes[k].array.every(Number.isFinite), `${i} ${flat} ${k}`).toBe(true);
      expect(tris(m), `peinado ${i}`).toBeLessThan(2800); // presupuesto por personaje (se dibuja dos veces con contorno)
    }));
  });
  it('bajo un gorro el pelo no asoma por arriba', () => {
    AVATAR_OPTS.hairStyles.forEach((_, i) => {
      if (i === 3 || i === 8) return; // el moño bajo y los rizos sobresalen por detrás a propósito
      const p = hairModel(i, true).cap.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) > 0.2) expect(Math.hypot(p.getX(k), p.getY(k), p.getZ(k))).toBeLessThan(0.41);
    });
  });
  it('un peinado desconocido cae en el corto', () => expect(hairModel(99, false)).toBe(hairModel(0, false)));
  it('sombreros que aplastan y tonos oscuros', () => {
    expect(hatFlattens(1, 0)).toBe(true); expect(hatFlattens(7, 1)).toBe(false); expect(hatFlattens(7, 8)).toBe(false); expect(hatFlattens(7, 3)).toBe(true); expect(hatFlattens(0, 8)).toBe(false);
    expect(hairTint('#f2a6c4')).toBe('#f2a6c4'); expect(hairTint('#2b1d16')).not.toBe('#2b1d16');
  });
});
