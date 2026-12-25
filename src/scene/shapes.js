import * as THREE from 'three';
import { Mesher } from './mesher';
import { tiledRoof, gableRoof } from './roof';
import { hash2 } from './ground';
import { C, PI, lerp, BOX, LEAF, BALL, ROUND, FLOWERS, box, leaf, flower, BRICK, HALF_LEAF } from './shapeKit';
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

  /** Zócalo de piedras irregulares alrededor de una planta w × d. */
  stones: (m, w, d, h = 0.42) => {
    const rows = Math.max(1, Math.round(h / 0.2)), rh = h / rows;
    box(m, [0, h / 2, 0], [w - 0.08, h, d - 0.08], C.stone, { tone: 0.7 });
    for (const [len, off, ry, seed] of [[w, d / 2, 0, 1], [w, d / 2, PI, 2], [d, w / 2, PI / 2, 3], [d, w / 2, -PI / 2, 4]]) {
      for (let r = 0; r < rows; r++) {
        let x = -len / 2 - 0.03, i = 0;
        while (x < len / 2 - 0.05) {
          const k = hash2(i * 13 + seed * 71, r * 37 + seed), sw = Math.min(0.26 + k * 0.2 + (r % 2 ? 0.05 : 0), len / 2 + 0.05 - x), c = x + sw / 2;
          const z = off + 0.012 + k * 0.03, q = hash2(i * 5 + r, seed * 9);
          m.add(BRICK, { p: [Math.cos(ry) * c + Math.sin(ry) * z, rh * (r + 0.5), -Math.sin(ry) * c + Math.cos(ry) * z], s: [sw - 0.03, rh - 0.025, 0.13], color: ['#c4b9a8', '#b3a898', '#cfc5b4', '#a79d90'][(q * 4) | 0], r: [0, ry + (k - 0.5) * 0.08, (q - 0.5) * 0.06], tone: (a, b) => 0.88 + 0.2 * (b / h) });
          x += sw; i++;
        }
      }
    }
  },

  /** Entramado de madera sobre los cuatro muros: postes, vigas y tornapuntas. */
  beams: (m, w, d, h, color = C.wood, braces = 1) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx * w / 2, h / 2, sz * d / 2], [0.19, h, 0.19], color);
    for (const [len, off, ry] of [[w, d / 2, 0], [w, d / 2, PI], [d, w / 2, PI / 2], [d, w / 2, -PI / 2]]) {
      const P = (x, y, z) => [Math.cos(ry) * x + Math.sin(ry) * (off + z), y, -Math.sin(ry) * x + Math.cos(ry) * (off + z)];
      box(m, P(0, h - 0.07, 0.02), [len, 0.15, 0.12], color, { r: [0, ry, 0] });
      box(m, P(0, 0.44, 0.012), [len, 0.09, 0.08], color, { r: [0, ry, 0], tone: 0.92 });
      if (braces) for (const s of [-1, 1]) { // tornapunta en cada esquina, de abajo hacia el poste
        const L = 0.62; box(m, P(s * (len / 2 - 0.3), h - 0.36, 0.01), [0.08, L, 0.07], color, { r: [0, ry, 0], tone: 0.95 });
        const g = m.pos.length / 3 - 24, c = P(s * (len / 2 - 0.3), h - 0.36, 0); tilt(m, g, c, ry, s * -0.75);
      }
    }
  },

  /** Marco de ventana con cruceta, alféizar, dintel y contraventanas de lamas (el cristal va aparte, con `win`). */
  window: (m, w, h, shutter = '#7aa6c8', frame = C.cream) => {
    box(m, [0, 0, -0.01], [w + 0.16, h + 0.16, 0.05], frame, { tone: 0.8 });
    for (const s of [-1, 1]) { box(m, [s * (w / 2 + 0.035), 0, 0.045], [0.075, h + 0.14, 0.07], frame); box(m, [0, s * (h / 2 + 0.035), 0.045], [w + 0.14, 0.075, 0.07], frame); }
    box(m, [0, 0, 0.05], [0.04, h, 0.04], frame); box(m, [0, h * 0.08, 0.05], [w, 0.04, 0.04], frame);
    box(m, [0, h / 2 + 0.12, 0.05], [w + 0.3, 0.09, 0.12], C.wood);
    box(m, [0, -h / 2 - 0.1, 0.08], [w + 0.24, 0.07, 0.2], C.wood);
    if (shutter !== 'no') for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.2), sw = 0.22;
      box(m, [x, 0, 0.035], [sw, h + 0.12, 0.045], shutter, { r: [0, s * -0.16, 0], tone: 0.8 });
      const n = Math.round(h / 0.1);
      for (let i = 0; i < n; i++) m.add(BRICK, { p: [x, lerp(-h / 2 + 0.03, h / 2 - 0.03, i / (n - 1)), 0.07], s: [sw - 0.06, 0.055, 0.02], color: shutter, r: [-0.35, s * -0.16, 0], tone: 1.1 });
    }
  },
  /** Jardinera con hojas y flores (dry: abandonada). */
  flowerbox: (m, w, seed = 1, dry = 0) => {
    box(m, [0, 0, 0], [w, 0.17, 0.2], '#a8764c'); box(m, [0, 0.07, 0.0], [w + 0.04, 0.035, 0.24], C.wood);
    const n = Math.round(w / 0.09);
    for (let i = 0; i < n; i++) {
      const k = hash2(i * 7, seed * 13), x = lerp(-w / 2 + 0.05, w / 2 - 0.05, i / (n - 1)), z = (k - 0.4) * 0.16;
      leaf(m, [x, 0.12 + k * 0.05, z], [0.5 - k, k * 6, (k - 0.5) * 1.4], 0.062, dry ? C.dry : ['#6aa85a', '#5c9a4e', '#7cba63'][i % 3]);
      if (i % 2 === 0) leaf(m, [x, 0.0 - k * 0.04, 0.125], [1.1, 0, (k - 0.5)], 0.055, dry ? '#8a7a4a' : '#5c9a4e');
      if (i % 2) flower(m, [x, 0.19 + k * 0.05, z + 0.04], 0.052, dry ? '#a08c6e' : FLOWERS[(i + seed) % 3]);
    }
  },
  /** Enredadera que trepa por una pared (plano z = 0, crece hacia arriba y se abre hacia x+). */
  vine: (m, w, h, seed = 1, bloom = '#f48aa8', dry = 0) => {
    const n = Math.round(w * h * 26 + h * 12);
    for (let s = 0; s < 3; s++) m.lock([[w * 0.06 * s, 0, 0.03], [w * (0.1 + s * 0.16), h * 0.4, 0.04], [w * (0.04 + s * 0.3), h * 0.75, 0.04], [w * (0.2 + s * 0.34), h, 0.03]], 0.022, { th: 0.016, n: 5, k: 4, up: [0, h / 2, -5], prof: () => 1, tone: () => 1, color: '#7a5a3a' });
    for (let i = 0; i < n; i++) {
      const a = hash2(i * 3, seed * 17), b = hash2(i * 11, seed * 5), c = hash2(i, seed * 29), y = b ** 0.8 * h, reach = w * (0.28 + 0.72 * (y / h) ** 1.2);
      if (dry && i % 3 === 0) continue;
      const sz = 0.062 + c * 0.035;
      m.add(HALF_LEAF, { p: [a * reach, y, 0.04 + c * 0.06], r: [0.2 + c * 0.5, (a - 0.5) * 1.2, PI + (c - 0.5) * 1.6], s: [sz, sz * 1.25, sz * 0.35], color: dry ? ['#a0905a', '#8a7a4a'][i % 2] : ['#5c9a4e', '#6fb05c', '#4f8a45', '#82c06a'][(c * 4) | 0] });
      if (!dry && i % 9 === 0) flower(m, [a * reach, y + 0.03, 0.12], 0.05, bloom);
    }
  },
  /** Puerta de tablas con marco, herrajes, pomo, ventanuco y escalón. */
  door: (m, w = 0.8, h = 1.42, color = '#8a5e3c', arch = 1) => {
    const n = 5;
    for (let i = 0; i < n; i++) { const x = lerp(-w / 2, w / 2, (i + 0.5) / n), top = arch ? h - 0.16 * Math.abs(x / (w / 2)) ** 2 : h; box(m, [x, top / 2, 0.03], [w / n - 0.012, top, 0.07], color, { tone: 0.92 + hash2(i, 3) * 0.18 }); }
    for (const s of [-1, 1]) box(m, [s * (w / 2 + 0.06), h / 2 - 0.04, 0.03], [0.13, h - 0.08, 0.13], C.dark, { tone: 1.1 });
    if (arch) for (let i = 0; i < 7; i++) { const a = lerp(0.32, PI - 0.32, i / 6), r = w / 2 + 0.09; box(m, [Math.cos(a) * r, h - 0.29 + Math.sin(a) * 0.36, 0.04], [0.2, 0.13, 0.15], '#c4b9a8', { r: [0, 0, a + PI / 2], tone: 0.92 + (i % 2) * 0.12 }); }
    else box(m, [0, h + 0.05, 0.05], [w + 0.34, 0.13, 0.16], C.dark, { tone: 1.1 });
    for (const y of [0.32, h - 0.42]) box(m, [-w * 0.14, y, 0.07], [w * 0.6, 0.05, 0.02], '#4a4048');
    box(m, [0, h - 0.5, 0.075], [0.17, 0.17, 0.02], '#ffe9b0', { r: [0, 0, PI / 4] });
    m.add(ROUND, { p: [w * 0.34, h * 0.46, 0.1], s: [0.042, 0.042, 0.042], color: '#f2c94c' });
    box(m, [0, -0.02, 0.3], [w + 0.42, 0.12, 0.5], '#c4b9a8'); box(m, [0, -0.06, 0.58], [w + 0.6, 0.08, 0.3], '#b3a898');
  },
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
  /** Buhardilla: casetita con tejadillo a dos aguas y ventana (frente en +z, apoyada en el faldón). */
  dormer: (m, w, h, depth, wall, roof) => {
    box(m, [0, h / 2, -depth / 2], [w, h, depth], wall);
    m.grid(2, 1, (u, v) => [lerp(-1, 1, u) * w / 2 * (1 - v), h + v * w * 0.42, 0.002], { wrap: false, color: wall, flip: true });
    const a = Math.atan2(w * 0.42, w / 2), L = w * 0.78;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const t = (i + 0.5) / 3, x = lerp(w / 2 + 0.1, 0, t), y = lerp(h - 0.06, h + w * 0.42 + 0.03, t); box(m, [s * x, y + 0.03 - i * 0.004, -depth / 2 + 0.06], [L / 3 + 0.05, 0.05, depth + 0.18], roof, { r: [0, 0, -s * (a - 0.1)], tone: [0.84, 0.98, 1.1][i] }); }
    for (const s of [-1, 1]) box(m, [s * w * 0.3, h * 0.5, 0.02], [0.05, h * 0.72, 0.05], C.cream);
    for (const s of [-1, 0, 1]) box(m, [0, h * 0.5 + s * h * 0.35, 0.02], [w * 0.64, 0.045, 0.05], C.cream);
    box(m, [0, h * 0.5, 0.02], [0.04, h * 0.7, 0.05], C.cream); box(m, [0, h * 0.06, 0.05], [w * 0.8, 0.05, 0.12], C.wood);
  },
  /** Chimenea de ladrillo con remate y caperuza. */
  chimney: (m, w = 0.46, h = 1.2) => {
    const n = Math.round(h / 0.12);
    box(m, [0, h / 2, 0], [w - 0.03, h, w - 0.03], '#a87f6c', { tone: 0.72 });
    for (let r = 0; r < n; r++) for (let f = 0; f < 4; f++) for (let i = 0; i < 2; i++) {
      const ry = f * PI / 2, k = hash2(r * 5 + f, i * 3 + 1), x = (i ? 1 : -1) * w * 0.25 + (r % 2 ? 0.04 : -0.04), z = w / 2 - 0.005;
      m.add(BRICK, { p: [Math.cos(ry) * x + Math.sin(ry) * z, h * (r + 0.5) / n, -Math.sin(ry) * x + Math.cos(ry) * z], s: [w * 0.46, h / n - 0.022, 0.05], color: ['#c08a74', '#b57c66', '#cb9a82'][(k * 3) | 0], r: [0, ry, 0], tone: 0.92 + k * 0.14 });
    }
    box(m, [0, h + 0.03, 0], [w + 0.14, 0.1, w + 0.14], '#a79d90'); box(m, [0, h + 0.11, 0], [w + 0.02, 0.08, w + 0.02], '#8f8174');
    m.add(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 8), { p: [0, h + 0.22, 0], color: '#b86a55' });
  },
  /** Porche: tejadillo con dos postes y barandilla (frente en +z, pegado a la pared en z = 0). */
  porch: (m, w, h, depth, roof, trim = C.wood) => {
    for (const s of [-1, 1]) { box(m, [s * (w / 2 - 0.08), h / 2, depth - 0.1], [0.12, h, 0.12], trim); box(m, [s * (w / 2 - 0.08), 0.1, depth - 0.1], [0.2, 0.2, 0.2], '#c4b9a8'); box(m, [s * (w / 2 - 0.22), h - 0.2, depth - 0.1], [0.06, 0.42, 0.07], trim, { r: [0, 0, s * 0.8] }); box(m, [s * (w / 2 - 0.08), h - 0.04, depth / 2], [0.09, 0.09, depth], trim); }
    box(m, [0, h, depth - 0.1], [w + 0.1, 0.12, 0.13], trim);
    const n = Math.round(w / 0.26), R = 4;
    for (let r = 0; r < R; r++) for (let i = 0; i < n; i++) { const t = (r + 0.5) / R, k = hash2(i * 3 + r, 7); box(m, [lerp(-w / 2 - 0.1, w / 2 + 0.1, (i + 0.5) / n), h + 0.12 + (1 - t) * 0.42, lerp(0, depth + 0.16, t)], [w / n + 0.03, 0.05, (depth + 0.16) / R + 0.07], roof, { r: [0.42, 0, 0], tone: 0.88 + k * 0.2 + r * 0.03 }); }
    for (const s of [-1, 1]) box(m, [s * (w / 2 + 0.1), h + 0.3, depth / 2 + 0.06], [0.07, 0.12, depth + 0.3], trim, { r: [0.38, 0, 0] });
  },
  /** Cristal suelto (para materiales propios). */
  pane: (m, w, h) => box(m, [0, 0, 0], [w, h, 0.03], '#ffffff'),
  /** Frontón triangular macizo (medio ancho, alto, fondo). */
  pediment: (m, hw, h, d) => {
    for (const s of [-1, 1]) m.grid(2, 1, (u, v) => [lerp(-1, 1, u) * hw * (1 - v), v * h, s * d / 2], { wrap: false, flip: s > 0, tone: () => 0.95 });
    const L = Math.hypot(hw, h), a = Math.atan2(h, hw);
    for (const q of [-1, 1]) { box(m, [q * hw / 2, h / 2 + 0.05, 0], [L + 0.1, 0.12, d + 0.16], '#ffffff', { r: [0, 0, -q * a] }); }
    box(m, [0, 0.0, 0], [hw * 2 + 0.2, 0.1, d + 0.16], '#ffffff', { tone: 0.92 });
  },
  /** Tejado cónico de tejas en hiladas. */
  coneRoof: (m, r, h) => {
    const R = 7;
    for (let k = 0; k < R; k++) { const t0 = k / R, t1 = (k + 1) / R, n = Math.max(6, Math.round(18 * (1 - t0 * 0.7))); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * PI * 2, q = r * (1 - (t0 + t1) / 2), v = 0.88 + hash2(i * 3, k * 7) * 0.24; box(m, [Math.sin(a) * q, h * (t0 + t1) / 2, Math.cos(a) * q], [(2 * PI * r * (1 - t0)) / n, 0.055, Math.hypot(r, h) / R + 0.05], '#ffffff', { r: tileRot(a, Math.atan2(h, r)), tone: v }); } }
    m.add(BALL, { p: [0, h + 0.05, 0], s: [0.11, 0.11, 0.11], color: '#f2c94c' });
  },
  /** Zócalo de piedras en redondo. */
  roundStones: (m, r, h, gap = 0) => { // gap: hueco delante (radianes a cada lado) para la puerta
    const rows = Math.round(h / 0.2);
    for (let k = 0; k < rows; k++) { const n = Math.round((2 * PI * r) / 0.36); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * PI * 2, q = hash2(i, k * 5), R = r - k * 0.04; if (Math.min(a, PI * 2 - a) < gap) continue; box(m, [Math.sin(a) * R, h * (k + 0.5) / rows, Math.cos(a) * R], [0.33, h / rows - 0.025, 0.14], ['#c4b9a8', '#b3a898', '#cfc5b4'][(q * 3) | 0], { r: [0, a, (q - 0.5) * 0.08] }); } }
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
const tileRot = (a, tilt) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt))); return [e.x, e.y, e.z]; };
/** Inclina los 24 vértices de una caja ya añadida alrededor de c, en el plano de su pared (giro ry). */
function tilt(m, from, c, ry, a) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), a), v = new THREE.Vector3();
  for (let i = from; i < from + 24; i++) for (const [arr, o] of [[m.pos, c], [m.nor, [0, 0, 0]]]) { v.set(arr[i * 3] - o[0], arr[i * 3 + 1] - o[1], arr[i * 3 + 2] - o[2]).applyQuaternion(q); arr[i * 3] = v.x + o[0]; arr[i * 3 + 1] = v.y + o[1]; arr[i * 3 + 2] = v.z + o[2]; }
}
Object.assign(SHAPES, PROP_SHAPES);
const cache = new Map();
export const SHAPE_NAMES = Object.keys(SHAPES);
/** Geometría de una forma: shape(['window', 0.6, 0.7]). */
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
