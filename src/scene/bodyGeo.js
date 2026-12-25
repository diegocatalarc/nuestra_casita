import * as THREE from 'three';
import { Mesher } from './mesher';

/**
 * Cuerpo y ropa: cada parte móvil (torso, falda, brazo, pierna, cabeza) es UNA malla con sus colores horneados.
 * Coordenadas: torso y falda, relativas a la cadera (y 0); brazo, al hombro; pierna, a la ingle. +z es delante.
 */
const SPH = (w = 12, h = 9) => new THREE.SphereGeometry(1, w, h);
const CREAM = '#fbf6ee', GOLD = '#f2c94c';
const DEPTH = 0.86;
const lum = (c) => new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace).l;
const lerp = (a, b, t) => a + (b - a) * t;
const radiusAt = (prof, y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const a = prof[i - 1], b = prof[i]; return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0] || 1)); } return prof[prof.length - 1][1]; };
/** Cuerpo de revolución ovalado. prof: [altura, radio, tono?] de abajo arriba. */
function turn(m, prof, { color, depth = DEPTH, nu = 20, fold = null, tone = null } = {}) {
  m.grid(nu, prof.length - 1, (u, v) => { const [y, r] = prof[Math.round(v * (prof.length - 1))], a = u * Math.PI * 2, q = r + (fold ? fold(a, y) : 0); return [Math.sin(a) * q, y, Math.cos(a) * q * depth]; },
    { color, flip: true, tone: (u, v) => (prof[Math.round(v * (prof.length - 1))][2] ?? 1) * (tone ? tone(u * Math.PI * 2, prof[Math.round(v * (prof.length - 1))][0]) : 1) });
}
/** Punto sobre el torso: ángulo en grados (0 = delante) y altura. */
export const on = (prof, deg, y, off = 0) => { const a = (deg * Math.PI) / 180, r = radiusAt(prof, y) + off; return [Math.sin(a) * r, y, Math.cos(a) * r * DEPTH]; };
const patch = (m, prof, y0, y1, deg, off, o) => m.grid(8, 3, (u, v) => { const e = Math.sin(Math.min(u, 1 - u, 0.12) / 0.12 * Math.PI / 2) * Math.sin(Math.min(v, 1 - v, 0.2) / 0.2 * Math.PI / 2); return on(prof, lerp(-deg, deg, u), lerp(y0, y1, v), off * e - 0.006 * (1 - e)); }, { wrap: false, flip: true, ...o });
const strip = (m, prof, pts, w, { off = 0.008, ...o } = {}) => m.lock(pts.map(([d, y]) => on(prof, d, y, off)), w, { th: 0.012, n: 8, k: 5, up: [0, pts[0][1], 0], prof: () => 1, tone: () => 1, ...o });
const button = (m, p, r = 0.016, color = GOLD) => m.add(SPH(8, 6), { p, s: [r, r, r * 0.6], color });

export const TORSO = { // hombros marcados y cintura
  slim: [[-0.03, 0.0], [-0.03, 0.186, 0.8], [0.0, 0.2, 0.9], [0.05, 0.196], [0.11, 0.186], [0.18, 0.2], [0.245, 0.212, 1.03], [0.295, 0.186, 1.05], [0.33, 0.11, 0.95], [0.36, 0.08, 0.85]],
  baggy: [[-0.035, 0.0], [-0.035, 0.19, 0.78], [-0.015, 0.2, 0.8], [0.012, 0.2, 0.8], [0.03, 0.232], [0.09, 0.24], [0.17, 0.236], [0.25, 0.23, 1.03], [0.3, 0.198, 1.05], [0.34, 0.12, 0.95], [0.37, 0.09, 0.85]],
};
/** Pliegues suaves en la cintura. */
const crease = (k) => (a, y) => k * Math.sin(a * 5 + y * 26) * Math.max(0, 1 - Math.abs(y - 0.08) / 0.09);

/** Torso con cadera. top/bottom: colores; ts: estilo de arriba. */
function torso({ ts, top, bottom, skin }) {
  const m = new Mesher(), prof = ts === 2 ? TORSO.baggy : TORSO.slim, dress = ts === 1;
  turn(m, prof, { color: top, fold: crease(ts === 2 ? 0.007 : 0.004) });
  // cuello de piel que se ve por el escote
  m.add(new THREE.CylinderGeometry(0.075, 0.085, 0.06, 12), { p: [0, 0.35, 0], color: skin, tone: 0.86 });
  if (!dress) { // cadera del pantalón o cinturilla de la falda
    const h = ts === 3 ? 0.03 : -0.01;
    turn(m, [[-0.055, 0], [-0.055, 0.17, 0.85], [-0.02, 0.203, 0.95], [h, 0.207], [h + 0.012, 0.19, 0.8]], { color: bottom });
  }
  if (ts === 0) { // camiseta: ribete del cuello y bajo suelto
    turn(m, [[-0.012, 0.196, 0.78], [-0.012, 0.215, 0.85], [0.012, 0.216, 0.9], [0.045, 0.2]], { color: top });
    m.add(new THREE.TorusGeometry(0.105, 0.016, 6, 18), { p: [0, 0.325, 0.006], r: [Math.PI / 2, 0, 0], s: [1, 0.9, 1], color: top, tone: 0.78 });
  }
  if (dress) { // cinto con lazo y cuello babero
    turn(m, [[0.06, 0.19], [0.066, 0.205, 0.66], [0.106, 0.201, 0.7], [0.112, 0.185]], { color: top });
    for (const s of [-1, 1]) { m.lock([on(prof, 180, 0.088, 0.01), on(prof, 180 + s * 22, 0.13, 0.045), on(prof, 180 + s * 34, 0.085, 0.03), on(prof, 180, 0.085, 0.015)], 0.028, { th: 0.014, up: [0, 0.09, 0], n: 6, tone: () => 0.72, color: top }); m.lock([on(prof, 180, 0.08, 0.012), on(prof, 180 + s * 10, 0.0, 0.05), on(prof, 180 + s * 14, -0.07, 0.08)], 0.022, { th: 0.01, up: [0, 0.05, 0], n: 5, prof: (t) => 0.7 + t * 0.4, tone: () => 0.66, color: top }); }
    collar(m, prof, CREAM);
  }
  if (ts === 2) { // sudadera: capucha, bolsillo canguro y cordones
    m.grid(18, 6, (u, v) => { const a = lerp(-2.5, 2.5, u) + Math.PI, b = v * Math.PI * 1.15 - 0.5, r = 0.135 + 0.055 * Math.cos(b), w = Math.sin(u * Math.PI) ** 0.5; return [Math.sin(a) * r * 1.12, 0.315 + 0.06 * Math.sin(b) * (0.5 + w * 0.7), Math.cos(a) * r - 0.035 - 0.05 * w]; }, { wrap: false, flip: true, color: top, tone: (u, v) => 0.8 + 0.2 * v });
    m.add(SPH(14, 10), { p: [0, 0.285, -0.185], s: [0.15, 0.1, 0.085], color: top, tone: 0.92 });
    patch(m, prof, 0.035, 0.135, 34, 0.016, { color: top, tone: () => 0.8 });
    for (const s of [-1, 1]) { m.lock([on(prof, s * 13, 0.3, 0.012), on(prof, s * 15, 0.24, 0.014), on(prof, s * 13, 0.18, 0.016)], 0.008, { n: 4, k: 4, prof: () => 1, tone: () => 1, color: CREAM }); }
  }
  if (ts === 3) { // peto: pechera con bolsillo, tirantes cruzados y botones
    turn(m, [[0.0, 0.2], [0.004, 0.209], [0.085, 0.202, 0.95], [0.095, 0.185, 0.8]], { color: bottom });
    patch(m, prof, 0.06, 0.24, 40, 0.017, { color: bottom });
    patch(m, prof, 0.1, 0.18, 19, 0.029, { color: bottom, tone: () => 0.82 });
    for (const s of [-1, 1]) {
      strip(m, prof, [[s * 31, 0.225], [s * 40, 0.275], [s * 78, 0.325]], 0.02, { color: bottom, tone: () => 0.93 });
      strip(m, prof, [[s * 78, 0.325], [s * 140, 0.27], [s * -170, 0.08]], 0.02, { color: bottom, tone: () => 0.93 });
      button(m, on(prof, s * 30, 0.218, 0.026), 0.019);
    }
  }
  const under = lum(top) > 0.8 ? '#8fb6cf' : CREAM; // camiseta interior que contraste
  if (ts === 4) { // chaqueta abierta sobre camiseta clara, solapas, botones y bolsillos
    m.grid(6, 6, (u, v) => { const y = lerp(-0.02, 0.325, v), w = lerp(8, 24, v ** 1.5); return on(prof, lerp(-w, w, u), y, 0.012); }, { wrap: false, flip: true, color: under, tone: () => 0.97 });
    for (const s of [-1, 1]) {
      strip(m, prof, [[s * 9, -0.02], [s * 10, 0.09], [s * 14, 0.19], [s * 26, 0.31]], 0.016, { off: 0.013, color: top, tone: () => 0.74 });
      m.lock([on(prof, s * 58, 0.325, 0.02), on(prof, s * 34, 0.3, 0.02), on(prof, s * 21, 0.225, 0.018), on(prof, s * 13, 0.165, 0.012)], 0.03, { th: 0.012, up: [0, 0.2, 0], n: 7, color: top, tone: () => 1.1 });
      m.grid(5, 2, (u, v) => on(prof, s * 48 + lerp(-13, 13, u), lerp(0.03, 0.058, v), 0.012), { wrap: false, flip: true, color: top, tone: () => 0.72 });
    }
    [0.03, 0.09].forEach((y) => button(m, on(prof, 16, y, 0.014), 0.015));
    turn(m, [[-0.032, 0.19], [-0.03, 0.208, 0.76], [0.0, 0.212, 0.8], [0.008, 0.199]], { color: top });
  }
  return m.build();
}
function collar(m, prof, color) {
  for (const s of [-1, 1]) m.lock([on(prof, s * 118, 0.315, 0.0), on(prof, s * 78, 0.305, 0.018), on(prof, s * 40, 0.285, 0.022), on(prof, s * 10, 0.272, 0.018)], 0.034, { th: 0.012, up: [0, 0.2, 0], n: 7, prof: (t) => 0.7 + 0.3 * Math.sin(t * Math.PI), tone: () => 1, color });
}
/** Falda plisada que cuelga de la cintura (origen en la cintura). */
function skirt({ long, color }) {
  const m = new Mesher(), N = 14, H = long ? 0.21 : 0.155, R = long ? 0.315 : 0.3, NU = N * 4;
  const f = (u, v) => { if (v < 0) { const a = u * Math.PI * 2; return [Math.sin(a) * 0.11, 0.062, Math.cos(a) * 0.09]; } const a = u * Math.PI * 2, w = Math.sin(a * N), r = lerp(0.196, R, v ** 0.8) + 0.02 * v * w; return [Math.sin(a) * r, 0.03 - v * (H + 0.008 * w), Math.cos(a) * r * lerp(DEPTH, 0.95, v)]; };
  m.grid(NU, 5, (u, v) => f(u, v < 0.1 ? -1 : (v - 0.2) / 0.8), { color, tone: (u, k, v = Math.max(0, (k - 0.2) / 0.8)) => 0.98 + 0.1 * Math.sin(u * Math.PI * 2 * N) * v - (v > 0.9 ? 0.16 : 0) });
  m.grid(NU / 2, 1, (u, v) => { const [x, y, z] = f(u, 1), k = 0.965 - v * 0.95; return [x * k, y + 0.012 + v * 0.06, z * k]; }, { color, tone: () => 0.6 }); // por dentro
  return m.build();
}
/** Brazo con manga, puño y mano con pulgar (side 1 = derecho). */
function arm({ ts, top, skin, side }) {
  const m = new Mesher(), short = ts === 0 || ts === 1, tube = (prof, color) => turn(m, prof, { color, depth: 1, nu: 12 });
  if (short) {
    tube([[-0.24, 0.036, 0.95], [-0.17, 0.045], [-0.1, 0.046]], skin);
    if (ts === 1) tube([[-0.125, 0.04, 0.7], [-0.122, 0.058, 0.76], [-0.105, 0.06, 0.8], [-0.07, 0.082], [-0.02, 0.084, 1.04], [0.03, 0.05], [0.045, 0]], top); // manga farol
    else tube([[-0.13, 0.044, 0.7], [-0.132, 0.068, 0.8], [-0.115, 0.069, 0.84], [-0.06, 0.068], [0.0, 0.066, 1.04], [0.036, 0.042], [0.05, 0]], top);
  } else {
    const w = ts === 2 ? 1.22 : 1.04;
    tube([[-0.232, 0.036, 0.7], [-0.23, 0.05, 0.76], [-0.2, 0.052, 0.8], [-0.192, 0.056 * w], [-0.12, 0.058 * w, 0.98], [-0.05, 0.063 * w], [0.0, 0.064 * w, 1.04], [0.036, 0.042], [0.05, 0]], top);
  }
  // mano: palma, dedos juntos y pulgar hacia delante
  m.add(SPH(12, 9), { p: [0, -0.268, 0.002], s: [0.046, 0.052, 0.054], color: skin });
  m.lock([[-side * 0.012, -0.262, 0.03], [-side * 0.03, -0.268, 0.062], [-side * 0.03, -0.294, 0.074]], 0.021, { th: 0.019, n: 4, k: 6, up: [0, -0.2, 0], prof: (t) => 1 - t ** 3 * 0.75, tone: () => 1.02, color: skin });
  m.lock([[0, -0.285, 0.004], [0, -0.312, 0.012], [-side * 0.006, -0.332, 0.024]], 0.036, { th: 0.03, n: 4, k: 8, up: [side, -0.3, 0], prof: (t) => 1 - t ** 3 * 0.7, tone: () => 1, color: skin });
  return m.build();
}
/** Pierna con pernera (vuelta en el bajo), calcetín y zapatilla con suela y cordones. */
function leg({ bare, shorts, bottom, skin, shoe, side }) {
  const m = new Mesher(), tube = (prof, color) => turn(m, prof, { color, depth: 1, nu: 12 });
  if (bare || shorts) {
    tube([[-0.19, 0.05, 0.96], [-0.1, 0.054], [0.02, 0.06]], skin);
    tube([[-0.2, 0.053, 0.95], [-0.145, 0.057], [-0.13, 0.06, 0.9], [-0.128, 0.05, 0.8]], CREAM);
  }
  if (shorts) tube([[-0.092, 0.05, 0.7], [-0.094, 0.086, 0.78], [-0.07, 0.088, 0.84], [-0.066, 0.084], [0.03, 0.08]], bottom);
  else if (!bare) tube([[-0.172, 0.05, 0.7], [-0.174, 0.08, 0.8], [-0.148, 0.082, 0.86], [-0.143, 0.074], [-0.06, 0.074, 0.98], [0.03, 0.078]], bottom);
  const d = lum(shoe) > 0.72 ? '#d9b8a6' : CREAM; // suela que contrasta
  m.add(SPH(14, 8), { p: [side * 0.004, -0.238, 0.034], s: [0.083, 0.026, 0.128], color: d });
  m.add(SPH(14, 10), { p: [side * 0.004, -0.205, 0.04], s: [0.078, 0.052, 0.12], color: shoe });
  m.add(SPH(12, 8), { p: [0, -0.18, 0.0], s: [0.07, 0.05, 0.074], color: shoe, tone: 0.92 });
  for (const z of [0.055, 0.085]) m.add(new THREE.BoxGeometry(0.056, 0.01, 0.013), { p: [0, -0.158 - (z - 0.055) * 0.42, z], r: [0.35, 0, 0], color: d });
  return m.build();
}
/** Cabeza con orejas. */
function headG({ skin }) {
  const m = new Mesher();
  m.add(new THREE.SphereGeometry(1, 28, 20), { s: [0.34, 0.316, 0.33], color: skin });
  for (const s of [-1, 1]) { m.add(SPH(12, 9), { p: [s * 0.332, -0.03, -0.004], s: [0.045, 0.064, 0.05], color: skin }); m.add(SPH(10, 7), { p: [s * 0.352, -0.032, 0.018], s: [0.026, 0.038, 0.034], color: skin, tone: 0.8 }); }
  return m.build();
}
const PARTS = { torso, skirt, arm, leg, head: headG };
const cache = new Map(), MAX = 220;
/**
 * Parte del cuerpo modelada y compartida por todos los personajes que lleven lo mismo.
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
