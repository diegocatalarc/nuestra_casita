import * as THREE from 'three';
import { Mesher } from './mesher';

/**
 * Cabeza (sin pelo ni cara) y perfiles del torso sobre los que se modelan los objetos de los vecinos (kitGeo.js).
 * El cuerpo y la ropa vienen de Blender: tools/blender/persona.py y personGeo.js.
 */
const SPH = (w = 12, h = 9) => new THREE.SphereGeometry(1, w, h);
const DEPTH = 0.86;
const lerp = (a, b, t) => a + (b - a) * t;
const radiusAt = (prof, y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const a = prof[i - 1], b = prof[i]; return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0] || 1)); } return prof[prof.length - 1][1]; };
/** Punto sobre el torso: ángulo en grados (0 = delante) y altura. */
export const on = (prof, deg, y, off = 0) => { const a = (deg * Math.PI) / 180, r = radiusAt(prof, y) + off; return [Math.sin(a) * r, y, Math.cos(a) * r * DEPTH]; };

export const TORSO = { // [altura sobre la cadera, radio]
  slim: [[-0.03, 0.0], [-0.03, 0.186, 0.8], [0.0, 0.2, 0.9], [0.05, 0.196], [0.11, 0.186], [0.18, 0.2], [0.245, 0.212, 1.03], [0.295, 0.186, 1.05], [0.33, 0.11, 0.95], [0.36, 0.08, 0.85]],
  baggy: [[-0.035, 0.0], [-0.035, 0.19, 0.78], [-0.015, 0.2, 0.8], [0.012, 0.2, 0.8], [0.03, 0.232], [0.09, 0.24], [0.17, 0.236], [0.25, 0.23, 1.03], [0.3, 0.198, 1.05], [0.34, 0.12, 0.95], [0.37, 0.09, 0.85]],
};
/** Cabeza con orejas. */
function headG({ skin }) {
  const m = new Mesher();
  m.add(new THREE.SphereGeometry(1, 28, 20), { s: [0.34, 0.316, 0.33], color: skin });
  for (const s of [-1, 1]) { m.add(SPH(12, 9), { p: [s * 0.332, -0.03, -0.004], s: [0.045, 0.064, 0.05], color: skin }); m.add(SPH(10, 7), { p: [s * 0.352, -0.032, 0.018], s: [0.026, 0.038, 0.034], color: skin, tone: 0.8 }); }
  return m.build();
}
const PARTS = { head: headG };
const cache = new Map(), MAX = 60;
/**
 * Pieza modelada y compartida por todos los personajes que lleven lo mismo.
 * Con tope: probar colores en el Vestidor no acumula mallas. La más antigua solo se suelta del mapa (puede seguir en pantalla).
 */
export function bodyPart(kind, o) {
  const k = kind + JSON.stringify(o);
  let g = cache.get(k);
  if (g) cache.delete(k); else g = PARTS[kind](o);
  cache.set(k, g);
  if (cache.size > MAX) cache.delete(cache.keys().next().value);
  return g;
}
export const cachedParts = () => cache.size;
