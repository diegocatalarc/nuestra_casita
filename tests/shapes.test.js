import { describe, it, expect } from 'vitest';
import { shape } from '../src/scene/shapes';
import { TOWN_PARTS, HOUSE_STYLE, house } from '../src/game/worldParts';
import { TOWN_BUILDINGS } from '../src/game/exploreData';
import { neglect } from '../src/game/neglect';

const finite = (g) => ['position', 'normal', 'color'].every((n) => g.attributes[n].array.every(Number.isFinite));
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const list = Object.values(TOWN_BUILDINGS).map((b) => [b.id ?? b.kind, b]).filter(([, b]) => b.style !== 'windmill'); // el molino es de Blender (tests/places.test.js)

describe('formas modeladas de las casas', () => {
  it('los edificios del pueblo se construyen sin huecos y con un gasto razonable', () => {
    let n = 0;
    for (const [id, b] of list) {
      const make = TOWN_PARTS[b.style];
      expect(make, id).toBeTruthy();
      n++;
      let total = 0;
      for (const [k, , sz] of make(b)) if (k === 'm') { const g = shape(sz); expect(finite(g), `${id} ${sz[0]}`).toBe(true); total += tris(g); }
      expect(total, id).toBeLessThan(16000);
    }
    expect(n).toBeGreaterThan(5);
  });
  it('todas las casas tienen ventanas delanteras que no pisan la puerta', () => {
    const all = [...list.filter(([, b]) => b.style !== 'clock').map(([id, b]) => [id, b, TOWN_PARTS[b.style](b)]), ...Object.entries(HOUSE_STYLE).map(([id, st]) => [id, { d: 3 }, house({ w: 3, d: 3, winX: [-1.02, 1.02], doorX: 0, ...st })])];
    for (const [id, b, parts] of all) {
      const door = parts.find((p) => p[0] === 'm' && p[2][0] === 'door'), win = parts.filter((p) => p[0] === 'm' && p[2][0] === 'window' && p[1][1] === 1.4 && p[1][2] > b.d / 2 - 0.01 && !p[4]?.r);
      expect(win.length, id).toBeGreaterThan(0);
      for (const w of win) expect(Math.abs(w[1][0] - door[1][0]), id).toBeGreaterThan(0.75);
    }
  });
  it('un edificio cerrado conserva su tejado y cuelga el cartel de su puerta', () => {
    const b = TOWN_BUILDINGS.find((q) => q.id === 'school'), parts = TOWN_PARTS.school(b), out = neglect(parts, b), roof = (l) => l.find((p) => p[0] === 'm' && p[2][0] === 'gableRoof')[3];
    expect(roof(out)).toBe(roof(parts));
    const s = TOWN_BUILDINGS.find((q) => q.id === 'store'), o = neglect(TOWN_PARTS.store(s), s); expect(o.some((p) => p[3] === '#c9443a' && p[1][0] === 0.9)).toBe(true);
  });
  it('misma forma, misma geometría (caché) y determinista', () => {
    expect(shape(['shrub', 0.3, 1])).toBe(shape(['shrub', 0.3, 1]));
    expect(shape(['window', 0.5, 0.6, '#ffffff'])).not.toBe(shape(['window', 0.5, 0.6, '#000000']));
  });
  it('el tejado a dos aguas mira hacia arriba en los dos ejes', () => {
    for (const ax of ['x', 'z']) {
      const g = shape(['gableRoof', 2, 1.6, 1.2, ax]), p = g.attributes.normal; let up = 0, down = 0;
      for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0.3) up++; if (p.getY(i) < -0.3) down++; }
      expect(up).toBeGreaterThan(down * 4);
      g.computeBoundingBox(); const w = g.boundingBox.max.x, d = g.boundingBox.max.z;
      expect(w).toBeCloseTo(2, 0); expect(d).toBeCloseTo(1.6, 0);
    }
  });
});
