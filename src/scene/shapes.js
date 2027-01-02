import { Mesher } from './mesher';
import { tiledRoof, gableRoof } from './roof';
import { hash2 } from './ground';
import { C, PI, lerp, LEAF, ROUND, box, flower } from './shapeKit';
import { PROP_SHAPES } from './propShapes';

/**
 * Formas modeladas para las listas de piezas (scene/Decor.jsx): `['m', posición, [nombre, ...parámetros], color, opciones]`.
 * El color de la pieza multiplica al de los vértices: '#ffffff' deja los colores propios de la forma.
 * Se hornean y se fusionan con el resto del objeto, así que muchas formas siguen siendo UNA llamada de dibujo.
 * Los parámetros son números y textos sencillos (sirven de clave de caché). Todo determinista: ambas pantallas ven lo mismo.
 */
const SHAPES = {
  roof: (hw, hd, rh) => tiledRoof(hw, hd, rh),
  gableRoof: (hw, hd, rh, axis) => gableRoof(hw, hd, rh, axis),

  /** Hastial: pared triangular bajo un tejado a dos aguas, con vigas y tapajuntas. axis = dirección de la cumbrera. */
  gable: (m, hw, hd, rh, wall, trim = C.wood, over = 0.25) => {
    // triángulo en el plano z = ±hd, con la cumbrera a lo largo de z
    for (const s of [-1, 1]) {
      const z = s * (hd - over);
      m.grid(2, 1, (u, v) => [lerp(-1, 1, u) * (hw - 0.22) * (1 - v), v * rh * ((hw - 0.22) / hw), z], { wrap: false, color: wall, flip: s > 0, tone: (u, v) => 0.94 + v * 0.08 });
      const L = Math.hypot(hw, rh), a = Math.atan2(rh, hw);
      for (const q of [-1, 1]) box(m, [q * hw / 2, rh / 2 + 0.0, s * (hd - 0.03)], [L + 0.05, 0.16, 0.07], trim, { r: [0, 0, -q * a] });
      box(m, [0, rh * 0.45, z + s * 0.03], [0.11, rh * 0.86, 0.07], trim); box(m, [0, rh * 0.34, z + s * 0.03], [hw * 1.15, 0.1, 0.07], trim, { tone: 0.94 });
    }
  },
  /** Arbusto de hojas con flores. */
  shrub: (m, r = 0.3, seed = 1, bloom = 'no', color = C.leaf) => {
    m.add(ROUND, { p: [0, r * 0.72, 0], s: [r * 0.86, r * 0.74, r * 0.86], color, tone: (x, y) => 0.72 + 0.3 * (y / r) });
    const n = Math.round(46 * Math.min(1.6, r / 0.3));
    for (let i = 0; i < n; i++) {
      const y = 1 - (1.72 * (i + 0.5)) / n, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - y * y)), k = hash2(i * 3, seed * 7), R = r * (0.93 + k * 0.16);
      const p = [Math.cos(a) * q * R, r * 0.72 + y * R * 0.86, Math.sin(a) * q * R];
      m.add(LEAF, { p, r: [y * -0.9 + PI / 2, -a + PI / 2, (k - 0.5) * 1.4], s: [r * 0.24, r * 0.34, r * 0.09], color, tone: 1.06 + y * 0.2 + k * 0.2 });
      if (bloom !== 'no' && i % 8 === 2 && y > -0.3) flower(m, [p[0] * 1.1, p[1] + r * 0.1, p[2] * 1.1], r * 0.17, bloom);
    }
  },
};
Object.assign(SHAPES, PROP_SHAPES);
const cache = new Map();
export const SHAPE_NAMES = Object.keys(SHAPES);
/** Geometría de una forma: shape(['shrub', 0.3, 1]). */
export function shape([name, ...a]) {
  const k = name + '|' + a.join('|');
  if (!cache.has(k)) {
    let g;
    if (name === 'roof' || name === 'gableRoof') g = SHAPES[name](...a);
    else { const m = new Mesher(); SHAPES[name](m, ...a); g = m.build(); }
    cache.set(k, g);
  }
  return cache.get(k);
}
