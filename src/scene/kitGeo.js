import * as THREE from 'three';
import { Mesher } from './mesher';
import { on, TORSO } from './bodyGeo';

/**
 * Silueta propia de cada vecino: `build` (alto, ancho y cabeza) y objetos que cuentan quién es.
 * Cada punto de anclaje (body, armL, armR, head) es una sola malla. Coordenadas de cada parte: ver bodyGeo.js.
 * Para dar carácter a alguien nuevo: añadir su id a KITS y pasar `kit={id}` a Avatar.
 */
const SPH = (w = 12, h = 9) => new THREE.SphereGeometry(1, w, h), CYL = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), BOX = (x, y, z) => new THREE.BoxGeometry(x, y, z), TOR = (r, t, a = 6, b = 16, arc) => new THREE.TorusGeometry(r, t, a, b, arc);
const lerp = (a, b, t) => a + (b - a) * t;
const flat = () => 1;
const WOOD = '#9a6a42', GOLD = '#e3b23c', CREAM = '#fbf6ee';

/** Delantal: `apron` es el peto con la cintura y la lazada (en el torso); `apronSkirt`, la parte de abajo, que se mueve como una falda. */
function apron(m, { prof = TORSO.slim, color, trim, bib = 0.25, off = 0.02 }) {
  const P = (d, y, o) => on(prof, d, y, o), ROWS = [0.02, 0.05, 0.1, 0.17, bib], wide = (y) => (y > 0.11 ? 34 : 64);
  m.grid(12, ROWS.length - 1, (u, v) => { const y = ROWS[Math.round(v * (ROWS.length - 1))]; return P(lerp(-1, 1, u) * wide(y), y, off); }, { wrap: false, flip: true, color });
  m.lock(Array.from({ length: 9 }, (_, i) => P(-180 + i * 45, 0.082, off + 0.004)), 0.016, { th: 0.01, n: 20, k: 4, up: [0, 0.08, 0], prof: flat, tone: flat, color: trim });
  for (const s of [-1, 1]) {
    m.lock([P(s * 32, bib, off), P(s * 60, 0.31, off), P(s * 110, 0.33, 0.012)], 0.014, { th: 0.008, n: 6, k: 4, up: [0, 0.2, 0], prof: flat, tone: flat, color: trim });
    m.lock([P(180, 0.085, 0.02), P(180 + s * 24, 0.12, 0.05), P(180 + s * 30, 0.07, 0.035), P(180, 0.08, 0.02)], 0.022, { th: 0.01, n: 6, k: 5, up: [0, 0.09, 0], tone: flat, color: trim });
  }
}
/** r0/r1: radio en la cintura y en el bajo · low: largo. Origen en la cintura (como `skirt` de bodyGeo). */
function apronSkirt(m, { color, trim, r0 = 0.262, r1 = 0.3, low = 0.17 }) {
  const P = (d, t, o = 0) => { const a = (d * Math.PI) / 180, q = lerp(r0, r1, t) + o + 0.006 * Math.sin(d * 0.14) * t; return [Math.sin(a) * q, 0.03 - t * low, Math.cos(a) * q * lerp(0.86, 0.95, t)]; };
  const W = 62;
  m.grid(14, 3, (u, v) => P(lerp(-W, W, u), 1 - v), { wrap: false, flip: true, color, tone: (u, v) => (v < 0.05 ? 0.88 : 1) });
  m.grid(14, 1, (u, v) => P(lerp(-W, W, u), 1 - v, -0.008), { wrap: false, color, tone: () => 0.72 }); // revés
  m.grid(6, 2, (u, v) => P(lerp(-24, 24, u), lerp(0.75, 0.22, v), 0.012), { wrap: false, flip: true, color: trim, tone: (u, v) => (v > 0.9 ? 0.9 : 1) });
}
/** Correa pegada al cuerpo: pasa por [grados, altura] y añade un punto cada 15° para no cortar por dentro de la ropa. */
function strap(m, prof, pts, w, color, th = 0.01) {
  const out = [];
  for (let i = 1; i < pts.length; i++) { const [d0, y0] = pts[i - 1], [d1, y1] = pts[i], n = Math.ceil(Math.abs(d1 - d0) / 15); for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push(on(prof, lerp(d0, d1, k / n), lerp(y0, y1, k / n), 0.022)); }
  m.lock(out, w, { th, n: out.length * 2, k: 5, up: [0, 0.16, 0], prof: flat, tone: flat, color });
}
const stick = (m, a, b, w, color, o = {}) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())); m.add(CYL(o.top ?? w, w, D.length(), o.n || 8), { p: A.add(B).multiplyScalar(0.5).toArray(), r: [q.x, q.y, q.z], color }); };
/** Sombrero de ala: w radio del ala, top el de la copa; dome: copa redonda (bombín). */
function hat(m, { p, r, w, top, h, color, band, dome }) {
  const q = new THREE.Euler(...r), at = (y) => new THREE.Vector3(0, y, 0).applyEuler(q).add(new THREE.Vector3(...p)).toArray();
  m.add(CYL(w * 0.97, w, 0.022, 24), { p, r, color }); m.add(CYL(top * 1.03, top * 1.05, 0.036, 20), { p: at(0.028), r, color: band });
  if (dome) m.add(SPH(20, 10), { p: at(0.03), r, s: [top, h, top], color }); else m.add(CYL(top * 0.9, top, h, 20), { p: at(h / 2 + 0.03), r, color });
}
/** Bigote o barba sobre la cara (cabeza de radio 0,34). */
const onFace = (x, y, d = 0) => [x, y, 0.33 * Math.sqrt(Math.max(0, 1 - (x / 0.34) ** 2 - (y / 0.316) ** 2)) + d];
function basket(m, p, s = 1, fruit = []) {
  const [x, y, z] = p;
  m.add(CYL(0.085 * s, 0.062 * s, 0.09 * s, 12), { p, color: '#c99a5b', tone: (a, b) => 0.86 + 0.2 * Math.abs(Math.sin((b - y) * 90)) });
  m.add(TOR(0.085 * s, 0.012, 6, 14), { p: [x, y + 0.045 * s, z], r: [Math.PI / 2, 0, 0], color: '#a87a42' });
  m.add(TOR(0.08 * s, 0.01, 5, 12, Math.PI), { p: [x, y + 0.045 * s, z], color: '#a87a42' });
  fruit.forEach(([c, dx, dz], i) => m.add(SPH(8, 6), { p: [x + dx, y + 0.06 * s + (i % 2) * 0.012, z + dz], s: [0.032, 0.03, 0.032], color: c }));
}

const KITS = {
  // Alcaldesa: bajita y robusta, banda con escarapela y bastón
  remedios: { build: { h: 0.92, w: 1.07, head: 1 },
    body: (m) => {
      strap(m, TORSO.baggy, [[-150, 0.3], [-105, 0.33], [-60, 0.3], [-20, 0.2], [25, 0.09], [60, 0.03], [110, 0.03], [160, 0.12], [205, 0.28]], 0.034, '#d9453f');
      const c = on(TORSO.baggy, 25, 0.09, 0.035); m.add(SPH(10, 7), { p: c, s: [0.042, 0.042, 0.018], r: [0, 0.44, 0], color: GOLD }); m.add(SPH(8, 6), { p: [c[0] + 0.005, c[1], c[2] + 0.012], s: [0.022, 0.022, 0.014], r: [0, 0.44, 0], color: CREAM });
    },
    head: (m) => { hat(m, { p: [0.05, 0.315, 0.01], r: [-0.06, 0, -0.16], w: 0.2, top: 0.125, h: 0.095, color: '#7a3f6b', band: GOLD }); m.lock([[0.17, 0.35, 0.02], [0.24, 0.46, -0.03], [0.2, 0.53, -0.1]], 0.034, { th: 0.012, n: 7, up: [0, 0.3, 0], color: '#f7e3c0' }); },
    armR: (m) => { stick(m, [0.05, -0.54, 0.09], [0.05, -0.2, 0.07], 0.021, '#7a4526'); m.add(SPH(12, 9), { p: [0.05, -0.17, 0.068], s: [0.044, 0.044, 0.044], color: GOLD }); m.add(CYL(0.027, 0.027, 0.03, 10), { p: [0.05, -0.215, 0.071], color: GOLD }); m.add(CYL(0.027, 0.027, 0.03, 8), { p: [0.05, -0.53, 0.09], color: '#4a4048' }); } },
  // Granjera: menuda y redonda, delantal y cesta de la huerta
  marta: { build: { h: 0.9, w: 1.13, head: 1 },
    body: (m) => apron(m, { prof: TORSO.baggy, color: CREAM, trim: '#8fbf7a' }),
    skirt: (m) => apronSkirt(m, { color: CREAM, trim: '#8fbf7a' }),
    armL: (m) => { basket(m, [-0.09, -0.37, 0.06], 1.15, [['#e0524a', 0.03, 0.02], ['#f08a3c', -0.035, 0.03], ['#7bbf5a', 0, -0.035], ['#e0524a', -0.02, -0.01]]); } },
  // Pescador: alto y ancho de hombros, barba y cesta de pesca cruzada
  pablo: { build: { h: 1.1, w: 1.1, head: 0.98 },
    body: (m) => {
      strap(m, TORSO.slim, [[150, 0.3], [105, 0.325], [62, 0.3], [20, 0.18], [-30, 0.08], [-75, 0.02], [-130, 0.08], [-190, 0.28]], 0.018, '#7a5236');
      m.add(BOX(0.075, 0.12, 0.17), { p: [-0.17, -0.02, -0.2], r: [0, 0.75, 0], color: '#c99a5b' }); m.add(BOX(0.088, 0.032, 0.184), { p: [-0.17, 0.05, -0.2], r: [0, 0.75, 0], color: '#a87a42' }); m.add(BOX(0.012, 0.045, 0.03), { p: [-0.201, 0.028, -0.231], r: [0, 0.75, 0], color: '#7a5236' });
      m.lock([[-0.16, 0.06, -0.2], [-0.19, 0.14, -0.22], [-0.2, 0.18, -0.27]], 0.03, { th: 0.014, n: 5, up: [0, 0.05, 0], color: '#8fb8de' }); // cola de pez que asoma
    },
    head: (m) => {
      const c = '#5a3520'; // barba cerrada por mechones
      [-78, -58, -38, -19, 0, 19, 38, 58, 78].forEach((az, i) => { const a = (az * Math.PI) / 180, x = Math.sin(a), z = Math.cos(a), k = 1 - Math.abs(az) / 170; m.lock([[x * 0.335, -0.06 - 0.07 * k, z * 0.325], [x * 0.34, -0.17 - 0.03 * k, z * 0.32], [x * 0.25, -0.27 - 0.07 * k - (i % 2) * 0.012, z * 0.27]], 0.062, { th: 0.032, n: 5, up: [0, -0.05, 0], tone: (t) => 0.95 + t * 0.2, color: c }); });
      for (const s of [-1, 1]) m.lock([onFace(0, -0.092, 0.012), onFace(s * 0.05, -0.088, 0.018), onFace(s * 0.115, -0.118, 0.01)], 0.02, { th: 0.014, n: 5, prof: (t) => 1 - t ** 2 * 0.8, tone: flat, color: c });
    } },
  // Pintora: espigada, paleta en una mano y pincel en la otra
  luna: { build: { h: 1.05, w: 0.92, head: 1 },
    armL: (m) => {
      m.add(SPH(18, 6), { p: [-0.07, -0.31, 0.13], s: [0.155, 0.014, 0.125], r: [0.45, 0, 0.35], color: '#e3b67c' });
      [['#e0524a', -0.17, 0.12], ['#f6c945', -0.135, 0.2], ['#5aa9d6', -0.06, 0.225], ['#7bbf5a', 0.01, 0.19], ['#ffffff', -0.13, 0.055]].forEach(([c, x, z]) => m.add(SPH(8, 5), { p: [x, -0.294 + (x + 0.07) * 0.36 - (z - 0.13) * 0.46, z], s: [0.03, 0.016, 0.027], color: c }));
    },
    armR: (m) => { stick(m, [0, -0.34, -0.06], [0, -0.265, 0.17], 0.013, WOOD); stick(m, [0, -0.265, 0.17], [0, -0.254, 0.205], 0.019, '#c9ccd4'); m.add(SPH(8, 6), { p: [0, -0.244, 0.235], s: [0.023, 0.023, 0.042], r: [-0.33, 0, 0], color: '#8a5ad6' }); } },
  // Panadera: rolliza, delantal y rodillo
  rosa: { build: { h: 0.97, w: 1.16, head: 1 },
    body: (m) => apron(m, { color: '#fff3e2', trim: '#e07a5f' }),
    skirt: (m) => apronSkirt(m, { color: '#fff3e2', trim: '#e07a5f', r0: 0.226, r1: 0.35, low: 0.18 }),
    armR: (m) => { m.add(CYL(0.032, 0.032, 0.2, 12), { p: [0, -0.305, 0.06], r: [0, 0, Math.PI / 2], color: '#e0b27a' }); for (const s of [-1, 1]) { m.add(CYL(0.013, 0.013, 0.06, 8), { p: [s * 0.125, -0.305, 0.06], r: [0, 0, Math.PI / 2], color: WOOD }); m.add(SPH(8, 6), { p: [s * 0.155, -0.305, 0.06], s: [0.02, 0.02, 0.02], color: WOOD }); } } },
  // Relojero: alto y delgado, monóculo, reloj de cadena y una llave de cuerda a la espalda
  inigo: { build: { h: 1.1, w: 0.9, head: 0.98 },
    body: (m) => {
      const P = (d, y, o = 0.014) => on(TORSO.slim, d, y, o);
      m.grid(26, 8, (u, v) => { const y = lerp(-0.02, 0.3, v), open = 4 + Math.max(0, (y - 0.09) / 0.21) * 38; return P(lerp(open, 360 - open, u), y, 0.012); }, { wrap: false, flip: true, color: '#4a5a78' }); // chaleco
      for (const y of [0.0, 0.045]) m.add(SPH(8, 6), { p: P(-9, y, 0.018), s: [0.012, 0.012, 0.008], color: GOLD });
      m.lock([P(-8, 0.13, 0.022), P(12, 0.08, 0.03), P(34, 0.105, 0.024)], 0.007, { th: 0.007, n: 7, k: 4, prof: flat, tone: flat, color: GOLD });
      const c = P(36, 0.075, 0.03); m.add(CYL(0.036, 0.036, 0.016, 14), { p: c, r: [Math.PI / 2, 0, -0.62], color: GOLD }); m.add(SPH(10, 6), { p: [c[0] + 0.006, c[1], c[2] + 0.009], s: [0.026, 0.026, 0.008], r: [0, 0.62, 0], color: CREAM });
      // llave de cuerda
      stick(m, [0, 0.17, -0.16], [0, 0.17, -0.29], 0.018, GOLD); for (const s of [-1, 1]) m.add(TOR(0.052, 0.018, 7, 14), { p: [s * 0.062, 0.17, -0.3], color: GOLD });
    },
    head: (m) => { hat(m, { p: [0, 0.3, -0.02], r: [-0.1, 0, 0], w: 0.265, top: 0.185, h: 0.15, dome: true, color: '#3f4a63', band: '#c9943a' }); m.add(TOR(0.082, 0.011, 6, 20), { p: onFace(0.128, -0.022, 0.035), r: [0, 0.3, 0], color: GOLD }); m.lock([onFace(0.2, -0.06, 0.03), [0.27, -0.16, 0.2], [0.24, -0.27, 0.14]], 0.005, { th: 0.005, n: 6, k: 4, prof: flat, tone: flat, color: GOLD }); } },
  // Maestra: lápiz en el pelo y libro bajo el brazo
  celia: { build: { h: 1.0, w: 0.96, head: 1 },
    armL: (m) => { const p = [-0.055, -0.27, 0.09], r = [0.1, 0.1, 0]; m.add(BOX(0.07, 0.225, 0.19), { p, r, color: '#fff8ea' }); for (const s of [-1, 1]) m.add(BOX(0.016, 0.248, 0.206), { p: [p[0] + s * 0.04, p[1], p[2]], r, color: '#c9446a' }); m.add(BOX(0.092, 0.248, 0.016), { p: [p[0], p[1] + 0.01, p[2] - 0.1], r, color: '#a8365a' }); m.add(BOX(0.008, 0.1, 0.1), { p: [p[0] - 0.051, p[1] + 0.02, p[2]], r, color: GOLD }); },
    head: (m) => { const a = [0.31, 0.1, 0.17], b = [0.375, 0.05, -0.06]; stick(m, a, b, 0.016, '#f6c945', { n: 6 }); stick(m, a, [0.302, 0.108, 0.205], 0.016, '#f3dcb8', { top: 0.003, n: 6 }); stick(m, b, [0.384, 0.043, -0.09], 0.018, '#f28aa0', { n: 6 }); } },
  // Tendero y molinero: grandote, mostacho y mandil oscuro con lápiz
  tomas: { build: { h: 1.05, w: 1.2, head: 1 },
    body: (m) => { apron(m, { prof: TORSO.baggy, color: '#3f6b5c', trim: '#c99a5b' }); const p = on(TORSO.baggy, 12, 0.13, 0.032); m.add(CYL(0.01, 0.01, 0.07, 6), { p, r: [0.1, 0, 0.15], color: '#f6c945' }); },
    skirt: (m) => apronSkirt(m, { color: '#3f6b5c', trim: '#c99a5b' }),
    head: (m) => { for (const s of [-1, 1]) m.lock([onFace(0, -0.09, 0.012), onFace(s * 0.055, -0.098, 0.028), onFace(s * 0.12, -0.112, 0.024), onFace(s * 0.158, -0.076, 0.026)], 0.03, { th: 0.022, n: 9, k: 6, prof: (t) => 0.8 + 0.3 * Math.sin(t * 3) - t ** 3 * 0.85, tone: (t) => 0.95 + t * 0.2, color: '#2f8d86' }); } },
  // Guarda del refugio (Tierra Austral): sombrero de ala ancha, prismáticos y biberón
  matilda: { build: { h: 1.03, w: 1.0, head: 1 },
    body: (m) => {
      strap(m, TORSO.slim, [[150, 0.31], [105, 0.33], [55, 0.28], [20, 0.18], [0, 0.13]], 0.014, '#5a3f2c'); strap(m, TORSO.slim, [[-150, 0.31], [-105, 0.33], [-55, 0.28], [-20, 0.18], [0, 0.13]], 0.014, '#5a3f2c');
      for (const s of [-1, 1]) { const p = on(TORSO.slim, s * 14, 0.11, 0.05); m.add(CYL(0.04, 0.034, 0.1, 12), { p, r: [1.35, 0, 0], color: '#3a3f46' }); m.add(CYL(0.034, 0.034, 0.012, 12), { p: [p[0], p[1] - 0.012, p[2] + 0.052], r: [1.35, 0, 0], color: '#9fd0dc' }); }
      for (const s of [-1, 1]) m.add(BOX(0.085, 0.07, 0.02), { p: on(TORSO.slim, s * 40, 0.2, 0.012), r: [0, s * 0.7, 0], color: '#b9764a' });
    },
    head: (m) => { hat(m, { p: [0, 0.25, -0.02], r: [-0.07, 0, 0], w: 0.43, top: 0.245, h: 0.15, dome: true, color: '#a8794c', band: '#5a3f2c' }); m.lock([[0.25, 0.3, 0.05], [0.31, 0.4, 0], [0.3, 0.5, -0.05]], 0.03, { th: 0.01, n: 6, up: [0, 0.3, 0], color: '#f4efe6' }); },
    armR: (m) => { m.add(CYL(0.034, 0.034, 0.12, 12), { p: [0.02, -0.3, 0.09], r: [0.5, 0, 0], color: '#fffaf0' }); m.add(SPH(8, 6), { p: [0.02, -0.235, 0.125], s: [0.022, 0.034, 0.022], r: [0.5, 0, 0], color: '#f2a690' }); } },
  // Surfista y parrillero: collar de conchas y espátula
  wes: { build: { h: 1.09, w: 1.04, head: 1 },
    body: (m) => { for (let i = 0; i < 13; i++) { const d = -70 + i * 11.6; m.add(SPH(7, 5), { p: on(TORSO.slim, d, 0.3 - 0.035 * Math.cos((d * Math.PI) / 150), 0.014), s: [0.018, 0.02, 0.014], color: i % 3 ? '#fff4e0' : '#ff8f6a' }); } },
    head: (m) => { for (const s of [-1, 1]) { m.add(TOR(0.062, 0.012, 6, 16), { p: onFace(s * 0.1, 0.235, 0.06), r: [-0.75, 0, 0], color: '#e0524a' }); m.add(SPH(10, 5), { p: onFace(s * 0.1, 0.235, 0.055), r: [-0.75, 0, 0], s: [0.055, 0.055, 0.01], color: '#33404f' }); } m.lock([onFace(-0.04, 0.237, 0.07), onFace(0.04, 0.237, 0.07)], 0.01, { th: 0.01, n: 2, k: 4, prof: flat, tone: flat, color: '#e0524a' }); },
    armR: (m) => { stick(m, [0, -0.32, -0.02], [0, -0.26, 0.2], 0.014, '#6b4630'); stick(m, [0, -0.26, 0.2], [0, -0.23, 0.31], 0.01, '#c9ccd4'); m.add(BOX(0.085, 0.01, 0.1), { p: [0, -0.215, 0.36], r: [-0.27, 0, 0], color: '#c9ccd4' }); } },
  // Visitantes
  baker: { build: { h: 1.0, w: 1.12, head: 1 },
    body: (m) => apron(m, { color: '#ffffff', trim: '#e0524a' }),
    skirt: (m) => apronSkirt(m, { color: '#ffffff', trim: '#e0524a', r0: 0.23, r1: 0.28 }),
    head: (m) => { m.add(CYL(0.2, 0.19, 0.13, 18), { p: [0, 0.38, -0.05], r: [-0.12, 0, 0], color: '#ffffff', tone: 0.94 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.add(SPH(10, 8), { p: [Math.cos(a) * 0.12, 0.5, Math.sin(a) * 0.12 - 0.065], s: [0.13, 0.1, 0.13], color: '#ffffff' }); } } },
  bard: { build: { h: 1.03, w: 0.95, head: 1 },
    body: (m) => { m.add(SPH(14, 10), { p: [0.02, 0.08, -0.3], s: [0.15, 0.18, 0.075], r: [0, 0, 1.26], color: '#c97b4a' }); m.add(SPH(10, 6), { p: [0.02, 0.08, -0.37], s: [0.04, 0.04, 0.012], color: '#5a3520' }); stick(m, [-0.1, 0.11, -0.31], [-0.38, 0.2, -0.31], 0.022, '#7a4a2a'); m.add(BOX(0.07, 0.09, 0.03), { p: [-0.41, 0.21, -0.31], r: [0, 0, 1.26], color: '#5a3520' }); strap(m, TORSO.baggy, [[-160, 0.3], [-60, 0.32], [-10, 0.16], [60, 0.02], [150, 0.06]], 0.016, '#7a4a2a'); } },
  merchant: { build: { h: 1.02, w: 1.1, head: 1 } },
  // Capitana: tricornio con ribete dorado y catalejo
  captain: { build: { h: 1.08, w: 0.98, head: 1 },
    head: (m) => {
      m.add(SPH(18, 9), { p: [0, 0.27, -0.02], s: [0.26, 0.17, 0.25], color: '#2f4468' });
      const brim = (u, v) => { const a = u * Math.PI * 2, k = 0.5 + 0.5 * Math.cos(3 * a), r = lerp(0.25, 0.3 + 0.1 * k, v); return [Math.sin(a) * r, 0.25 + v * (0.05 + 0.13 * (1 - k)), Math.cos(a) * r * 0.95 - 0.02]; };
      m.grid(36, 3, brim, { color: '#2f4468', tone: () => 0.9 }); m.grid(36, 3, brim, { flip: true, color: '#2f4468' });
      m.lock(Array.from({ length: 37 }, (_, i) => brim(i / 36, 1)), 0.013, { th: 0.013, n: 72, k: 5, prof: flat, tone: flat, color: GOLD });
    },
    armR: (m) => { stick(m, [0, -0.31, -0.04], [0, -0.29, 0.1], 0.036, '#7a4526', { n: 12 }); stick(m, [0, -0.29, 0.1], [0, -0.275, 0.21], 0.029, GOLD, { n: 12 }); stick(m, [0, -0.275, 0.21], [0, -0.273, 0.23], 0.035, '#5a3520', { n: 12 }); } },
};
const BAGGY = ['remedios', 'marta', 'tomas']; // objetos modelados sobre el torso holgado (los ajusta personGeo.js)
const NONE = { build: { h: 1, w: 1, head: 1 } };
const cache = new Map();
export const KIT_IDS = Object.keys(KITS);
/** Complexión y mallas de un vecino (se modelan una vez). Sin id conocido: el cuerpo de siempre. */
export function kitOf(id) {
  if (!KITS[id]) return NONE;
  if (!cache.has(id)) { const k = KITS[id], o = { build: k.build, prof: BAGGY.includes(id) ? TORSO.baggy : TORSO.slim }; for (const p of ['body', 'skirt', 'armL', 'armR', 'head']) if (k[p]) { const m = new Mesher(); k[p](m); o[p] = m.build(); } cache.set(id, o); }
  return cache.get(id);
}
