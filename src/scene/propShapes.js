import * as THREE from 'three';
import { hash2 } from './ground';
import { C, PI, lerp, LEAF, BALL, ROUND, box, leaf, flower } from './shapeKit';

/**
 * Objetos de cerca: barriles, cajas, fruta, buzón, pozo, farolas, fuente, puesto, heno, banco, copas de árbol.
 * Se usan como piezas `['m', pos, [nombre, ...], color]` (ver shapes.js). Los conjuntos ya montados están en game/propParts.js.
 */
const IRON = '#4a4048', DARKW = '#6b4630', STRAW = '#e8c46a';
const cyl = (a, b, h, n = 14, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
/** Superficie de revolución: prof = [[y, radio, tono], ...] de abajo arriba. */
const turn = (m, prof, color, nu = 16, tone = null, o = [0, 0, 0]) => m.grid(nu, prof.length - 1, (u, v) => { const [y, r] = prof[Math.round(v * (prof.length - 1))], a = u * PI * 2; return [o[0] + Math.sin(a) * r, o[1] + y, o[2] + Math.cos(a) * r]; },
  { color, flip: true, tone: (u, v) => (prof[Math.round(v * (prof.length - 1))][2] ?? 1) * (tone ? tone(u) : 1) });
const ringOf = (m, y, r, th, color, o = [0, 0, 0], h = 0.04) => turn(m, [[y - h / 2, r - 0.02], [y - h / 2, r + th, 0.9], [y + h / 2, r + th, 1.1], [y + h / 2, r - 0.02]], color, 16, null, o);

const FRUIT = {
  apple: (m, p, r, c = '#e0483f') => { turn(m, [[-r * 0.82, 0], [-r * 0.8, r * 0.42, 0.75], [-r * 0.3, r * 0.93, 0.86], [r * 0.25, r, 1], [r * 0.72, r * 0.66, 1.14], [r * 0.62, r * 0.12, 0.8]], c, 9, null, p); box(m, [p[0], p[1] + r * 0.9, p[2]], [r * 0.14, r * 0.5, r * 0.14], DARKW); leaf(m, [p[0] + r * 0.3, p[1] + r * 0.98, p[2]], [1.2, 0.4, -0.9], r * 0.34, '#6fb05c'); },
  orange: (m, p, r) => { m.add(ROUND, { p, s: [r, r * 0.94, r], color: '#f59a3c', tone: (x, y) => 0.94 + (y - p[1]) / r * 0.16 }); box(m, [p[0], p[1] + r * 0.93, p[2]], [r * 0.2, r * 0.1, r * 0.2], '#6a8a45'); },
  lemon: (m, p, r) => m.add(ROUND, { p, r: [0, p[0] * 9, 0.4], s: [r * 1.2, r * 0.82, r * 0.82], color: '#f7d84a', tone: (x, y) => 0.94 + (y - p[1]) / r * 0.16 }),
  pear: (m, p, r) => { turn(m, [[-r * 0.8, 0], [-r * 0.78, r * 0.5, 0.78], [-r * 0.3, r * 0.95, 0.9], [r * 0.2, r * 0.82], [r * 0.8, r * 0.42, 1.08], [r * 1.15, r * 0.3, 1.12], [r * 1.25, 0]], '#b9d15a', 9, null, p); box(m, [p[0], p[1] + r * 1.38, p[2]], [r * 0.13, r * 0.4, r * 0.13], DARKW); },
  cabbage: (m, p, r) => { m.add(ROUND, { p, s: [r * 0.8, r * 0.78, r * 0.8], color: '#a8d57a' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, e = i < 5 ? 0.15 : 0.6; m.add(LEAF, { p: [p[0] + Math.cos(a) * r * (0.72 - e * 0.3), p[1] + (e - 0.2) * r, p[2] + Math.sin(a) * r * (0.72 - e * 0.3)], r: [0.5 - e, -a + PI / 2, 0], s: [r * 0.62, r * 0.62, r * 0.14], color: i % 2 ? '#79b95a' : '#8fc96c' }); } },
  pumpkin: (m, p, r) => { m.grid(24, 6, (u, v) => { const a = u * PI * 2, b = (v - 0.5) * PI, q = r * Math.cos(b) * (0.9 + 0.13 * Math.abs(Math.cos(a * 4))); return [p[0] + Math.sin(a) * q, p[1] + Math.sin(b) * r * 0.72, p[2] + Math.cos(a) * q]; }, { flip: true, color: '#ee8a34', tone: (u, v) => 0.72 + 0.34 * Math.abs(Math.cos(u * PI * 8)) + v * 0.08 }); m.add(cyl(0.6, 1, 1, 6), { p: [p[0], p[1] + r * 0.82, p[2]], r: [0, 0, 0.25], s: [r * 0.15, r * 0.42, r * 0.15], color: '#7a8a45' }); },
  carrot: (m, p, r) => { m.add(new THREE.ConeGeometry(1, 1, 7), { p: [p[0], p[1], p[2]], r: [0, p[0] * 5, 1.75], s: [r * 0.42, r * 2, r * 0.42], color: '#f0803a' }); for (let i = 0; i < 3; i++) leaf(m, [p[0] + r * 1.15, p[1] + 0.02, p[2] + (i - 1) * r * 0.25], [0, (i - 1) * 0.5, -1.3], r * 0.42, '#6fb05c'); },
};
/** Montón de fruta en una rejilla w × d (dos pisos). */
const heap = (m, kind, x0, y, z0, w, d, r, seed) => {
  const nx = Math.max(1, Math.floor(w / (r * 2.02))), nz = Math.max(1, Math.floor(d / (r * 2.02)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = hash2(i * 5 + seed, j * 11); FRUIT[kind](m, [x0 + (i - (nx - 1) / 2) * r * 2.02 + (k - 0.5) * r * 0.3, y + r * 0.8, z0 + (j - (nz - 1) / 2) * r * 2.02], r * (0.94 + k * 0.12), ...(kind === 'apple' && k > 0.6 ? ['#e8693f'] : [])); }
  for (let i = 0; i < nx - 1; i++) FRUIT[kind](m, [x0 + (i - (nx - 2) / 2) * r * 2.02, y + r * 2.0, z0 + (hash2(i, seed) - 0.5) * r], r);
};
/** Caja de listones abierta por arriba. */
const slatBox = (m, x, y, z, w, h, d, color = '#c9a070', ry = 0) => {
  const co = Math.cos(ry), si = Math.sin(ry), P = (a, b, c) => [x + a * co + c * si, y + b, z - a * si + c * co], R = [0, ry, 0], n = Math.max(2, Math.round(h / 0.13));
  box(m, P(0, 0.02, 0), [w - 0.04, 0.04, d - 0.04], color, { r: R, tone: 0.6 });
  for (let i = 0; i < n; i++) { const yy = h * (i + 0.5) / n, sh = h / n - 0.02, t = 0.92 + hash2(i, w * 10) * 0.16; for (const s of [-1, 1]) { box(m, P(0, yy, s * (d / 2 - 0.015)), [w, sh, 0.03], color, { r: R, tone: t }); box(m, P(s * (w / 2 - 0.015), yy, 0), [0.03, sh, d - 0.06], color, { r: R, tone: t * 0.96 }); } }
  for (const a of [-1, 1]) for (const c of [-1, 1]) box(m, P(a * (w / 2 - 0.03), h / 2, c * (d / 2 - 0.03)), [0.07, h + 0.03, 0.07], DARKW, { r: R, tone: 1.15 });
};

export const PROP_SHAPES = {
  /** Barril de duelas con aros y tapa. */
  barrel: (m, r = 0.24, h = 0.62, open = 0) => {
    const N = 12, prof = [[0, 0.8, 0.7], [0.12, 0.9, 0.85], [0.5, 1.06, 1], [0.88, 0.9, 1.04], [1, 0.8, 1.06]];
    for (let i = 0; i < N; i++) { const t = 0.88 + hash2(i, 3) * 0.24; m.grid(2, 4, (u, v) => { const [y, q, ] = prof[Math.round(v * 4)], a = ((i + 0.04 + u * 0.92) / N) * PI * 2, b = r * q * (u === 0.5 ? 1.02 : 1); return [Math.sin(a) * b, y * h, Math.cos(a) * b]; }, { wrap: false, flip: true, color: '#b07a48', tone: (u, v) => t * prof[Math.round(v * 4)][2] }); }
    m.add(cyl(r * 0.8, r * 0.78, h * 0.96, 12), { p: [0, h * 0.49, 0], color: DARKW, tone: 0.8 });
    for (const y of [0.14, 0.36, 0.7, 0.9]) ringOf(m, y * h, r * lerp(0.86, 1.05, 1 - Math.abs(y - 0.5) * 1.6), 0.014, IRON, [0, 0, 0], h * 0.06);
    if (open) { m.add(cyl(r * 0.74, r * 0.74, 0.02, 12), { p: [0, h - 0.02, 0], color: '#5fb8cf' }); } else for (let i = 0; i < 4; i++) box(m, [(i - 1.5) * r * 0.38, h - 0.012, 0], [r * 0.36, 0.03, r * 2 * Math.sqrt(Math.max(0.1, 0.56 - ((i - 1.5) * 0.38) ** 2))], '#c08d58', { tone: 0.94 + (i % 2) * 0.12 });
  },
  /** Caja de listones con fruta (o vacía con `no`). */
  fruitbox: (m, kind = 'apple', w = 0.46, h = 0.24, d = 0.4, seed = 1) => { slatBox(m, 0, 0, 0, w, h, d); if (FRUIT[kind]) heap(m, kind, 0, h - 0.1, 0, w - 0.08, d - 0.08, kind === 'pumpkin' || kind === 'cabbage' ? 0.115 : 0.07, seed); },
  /** Cajón cerrado con travesaño en cruz. */
  crate: (m, s = 0.42) => {
    box(m, [0, s / 2, 0], [s - 0.05, s - 0.04, s - 0.05], '#a8764c', { tone: 0.75 }); slatBox(m, 0, 0, 0, s, s, s);
    for (let i = 0; i < 4; i++) box(m, [(i - 1.5) * s * 0.235, s, 0], [s * 0.21, 0.03, s - 0.02], '#d9b384', { tone: 0.92 + (i % 2) * 0.12 });
    for (const ry of [0, PI / 2, PI, -PI / 2]) box(m, [Math.sin(ry) * s * 0.52, s / 2, Math.cos(ry) * s * 0.52], [0.05, s * 1.18, 0.025], DARKW, { r: ry % PI === 0 ? [0, ry, 0.78] : [ry > 0 ? 0.78 : -0.78, ry, 0], tone: 1.2 });
  },
  fruit: (m, kind, r = 0.09) => FRUIT[kind](m, [0, r * 0.8, 0], r),
  /** Bala de heno redonda tumbada: capas y espiral en las caras. */
  hay: (m, r = 0.3, len = 0.62) => {
    m.grid(20, 6, (u, v) => { const a = u * PI * 2, q = r * (v === 0 || v === 1 ? 0.96 : 1 + 0.03 * Math.sin(u * 60 + v * 9)); return [(v - 0.5) * len, r + Math.cos(a) * q, Math.sin(a) * q]; }, { color: STRAW, flip: true, tone: (u, v) => 0.88 + 0.2 * hash2(Math.round(u * 20), Math.round(v * 6)) });
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = r * (1 - k / 4), b = r * (1 - (k + 1) / 4); m.grid(20, 1, (u, v) => { const q = lerp(a, b, v), t = u * PI * 2; return [s * (len / 2 + 0.012 * (k + v)), r + Math.cos(t) * q, Math.sin(t) * q]; }, { color: '#f0d484', flip: s > 0, tone: (u, v) => (v ? 0.82 : 1.06) }); }
    for (const x of [-0.16, 0.16]) m.add(new THREE.TorusGeometry(r + 0.012, 0.014, 5, 18), { p: [x, r, 0], r: [0, PI / 2, 0], color: '#a8764c' });
    for (let i = 0; i < 14; i++) { const a = hash2(i, 4) * PI * 2; box(m, [(hash2(i, 2) - 0.5) * len * 1.2, 0.015, Math.cos(a) * r * 1.2], [0.14, 0.012, 0.014], STRAW, { r: [0, a, 0.1] }); }
  },
  /** Cuerpo del buzón rural: caja abovedada con puerta, remaches y poste con trepadora. (La bandera es móvil y va aparte.) */
  mailbox: (m, color = '#e2604f') => {
    box(m, [0, 0.42, 0], [0.1, 0.86, 0.1], '#8a5e3c'); box(m, [0, 0.8, 0.05], [0.07, 0.3, 0.07], '#8a5e3c', { r: [0.8, 0, 0] }); box(m, [0, 0.86, 0], [0.24, 0.05, 0.42], DARKW, { tone: 1.15 });
    const W = 0.15, L0 = 0.23, arch = (u) => { const t = u * 1.0; if (t < 0.22) return [-W, lerp(0, 0.13, t / 0.22)]; if (t > 0.78) return [W, lerp(0.13, 0, (t - 0.78) / 0.22)]; const a = PI - ((t - 0.22) / 0.56) * PI; return [Math.cos(a) * W, 0.13 + Math.sin(a) * W]; };
    m.grid(18, 1, (u, v) => { const [x, y] = arch(u); return [x, 0.89 + y, lerp(-L0, L0, v)]; }, { wrap: false, color, flip: true, tone: (u) => 0.82 + 0.32 * Math.sin(u * PI) });
    for (const s of [-1, 1]) m.grid(18, 1, (u, v) => { const [x, y] = arch(u); return [x * (1 - v), 0.89 + lerp(y, 0.1, v), s * L0]; }, { wrap: false, color, flip: s > 0, tone: () => 0.9 });
    m.grid(18, 1, (u, v) => { const [x, y] = arch(u), k = 1.07; return [x * k, 0.885 + y * k, lerp(L0 - 0.03, L0 + 0.012, v)]; }, { wrap: false, color, flip: true, tone: () => 1.16 }); // labio de la puerta
    box(m, [0, 1.06, L0 + 0.015], [0.2, 0.035, 0.012], '#fff6e6'); box(m, [0, 1.0, L0 + 0.02], [0.05, 0.05, 0.03], '#f2c94c'); box(m, [0, 0.885, 0], [0.3, 0.02, 0.46], color, { tone: 0.7 });
    for (let i = 0; i < 16; i++) { const a = i * 1.25, y = 0.06 + i * 0.043; leaf(m, [Math.cos(a) * 0.075, y, Math.sin(a) * 0.075], [0.5, -a + PI / 2, 0.4], 0.045, i % 3 ? '#6fae5c' : '#82c06a'); if (i % 5 === 2) flower(m, [Math.cos(a) * 0.11, y + 0.03, Math.sin(a) * 0.11], 0.035, '#f48aa8'); }
    for (let i = 0; i < 5; i++) { const a = i * 1.256; m.add(ROUND, { p: [Math.cos(a) * 0.14, 0.03, Math.sin(a) * 0.14], s: [0.07, 0.05, 0.06], color: '#b3a898', tone: 0.9 + (i % 2) * 0.16 }); }
  },
  /** Farola forjada: basa, fuste acanalado, volutas y jaula con sombrerete (el cristal luminoso va aparte). */
  lamppost: (m, H = 1.5) => {
    turn(m, [[0, 0.17, 0.8], [0.05, 0.17], [0.07, 0.12, 0.8], [0.17, 0.1], [0.2, 0.065, 0.85], [0.28, 0.05]], IRON, 10);
    turn(m, [[0.26, 0.042, 0.9], [H * 0.55, 0.032], [H - 0.18, 0.028, 1.1]], IRON, 8); ringOf(m, H * 0.55, 0.032, 0.022, IRON); ringOf(m, 0.3, 0.045, 0.02, IRON);
    for (const s of [-1, 1]) { m.lock([[0, H - 0.42, 0], [s * 0.11, H - 0.4, 0], [s * 0.15, H - 0.28, 0], [s * 0.09, H - 0.22, 0], [s * 0.07, H - 0.3, 0]], 0.014, { th: 0.014, n: 9, k: 4, prof: () => 1, tone: () => 1, up: [0, H, -5], color: IRON }); }
    turn(m, [[H - 0.2, 0.03], [H - 0.15, 0.14, 0.9], [H - 0.13, 0.15, 1.1], [H - 0.12, 0.0]], IRON, 4);
    for (const a of [0, 1, 2, 3]) box(m, [Math.sin(a * PI / 2) * 0.135, H, Math.cos(a * PI / 2) * 0.135], [0.018, 0.28, 0.018], IRON);
    turn(m, [[H + 0.125, 0.0], [H + 0.125, 0.2, 0.8], [H + 0.15, 0.2, 1.05], [H + 0.24, 0.1, 1.15], [H + 0.27, 0.07], [H + 0.32, 0.03], [H + 0.33, 0]], IRON, 4); m.add(BALL, { p: [0, H + 0.36, 0], s: [0.034, 0.045, 0.034], color: '#e0b04a' });
  },
  /** Pozo: brocal de piedras, tejadillo de tejas, torno, cuerda, cubo y musgo. */
  well: (m) => {
    m.add(cyl(0.72, 0.8, 0.78, 18), { p: [0, 0.38, 0], color: '#a79d90', tone: 0.7 });
    for (let k = 0; k < 4; k++) for (let i = 0; i < 14; i++) { const a = ((i + (k % 2) / 2) / 14) * PI * 2, q = hash2(i * 3, k * 7), R = 0.82 - k * 0.022; box(m, [Math.sin(a) * R, 0.1 + k * 0.2, Math.cos(a) * R], [0.33 + q * 0.04, 0.175, 0.16], ['#b8b0a4', '#a8a097', '#c6bfb2', '#9a948c'][(q * 4) | 0], { r: [0, a, (q - 0.5) * 0.08] }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = hash2(i, 9); box(m, [Math.sin(a) * 0.76, 0.87, Math.cos(a) * 0.76], [0.38, 0.12, 0.3], q > 0.5 ? '#cfc8bb' : '#bdb5a8', { r: [(q - 0.5) * 0.08, a, 0] }); }
    m.add(cyl(0.63, 0.63, 0.02, 18), { p: [0, 0.79, 0], color: '#2f6f85' }); m.add(cyl(0.5, 0.5, 0.02, 14), { p: [0.06, 0.795, 0.04], color: '#4a94a8' });
    for (const s of [-1, 1]) { box(m, [s * 0.86, 1.2, 0], [0.13, 2.4, 0.13], C.wood); box(m, [s * 0.7, 2.1, 0], [0.4, 0.08, 0.09], C.wood, { r: [0, 0, s * 0.8] }); for (const q of [-1, 1]) box(m, [s * 0.86, 2.2, q * 0.28], [0.09, 0.08, 0.7], C.wood, { r: [q * 0.68, 0, 0], tone: 0.92 }); }
    m.add(cyl(0.075, 0.075, 1.7, 8), { p: [0, 1.62, 0], r: [0, 0, PI / 2], color: '#d9b384' }); m.add(cyl(0.11, 0.11, 0.34, 8), { p: [0, 1.62, 0], r: [0, 0, PI / 2], color: '#e8d8b0' });
    box(m, [1.0, 1.62, 0.12], [0.05, 0.05, 0.3], IRON); box(m, [1.08, 1.62, 0.25], [0.16, 0.045, 0.045], IRON); box(m, [0, 1.38, 0.08], [0.025, 0.5, 0.025], '#e8d8b0');
    turn(m, [[0, 0.1, 0.8], [0.22, 0.135], [0.22, 0.115, 0.6], [0.08, 0.1, 0.5], [0.08, 0]], '#a8764c', 10, (u) => 0.9 + 0.2 * (Math.round(u * 10) % 2), [0, 0.98, 0.08]); ringOf(m, 1.03, 0.108, 0.012, IRON, [0, 0, 0.08], 0.03); ringOf(m, 1.15, 0.126, 0.012, IRON, [0, 0, 0.08], 0.03);
    for (let i = 0; i < 22; i++) { const a = hash2(i, 1) * PI * 2, y = i < 12 ? 0.05 + hash2(i, 5) * 0.14 : 0.3 + hash2(i, 6) * 0.6; leaf(m, [Math.sin(a) * 0.92, y, Math.cos(a) * 0.92], [0.4, a, hash2(i, 3) - 0.5], 0.075, ['#6cae4a', '#7fb95c', '#5c9a45'][i % 3]); if (i % 6 === 1) flower(m, [Math.sin(a) * 1.0, y + 0.07, Math.cos(a) * 1.0], 0.05, '#ffffff'); }
  },
  /** Taza de fuente de piedra: basamento, borde moldurado y pie central con platillo. El agua va aparte. */
  fountain: (m, R = 1.1, H = 0.44, color = '#cfc9bd') => {
    turn(m, [[0, R * 1.06, 0.7], [0.08, R * 1.06, 0.95], [0.1, R * 0.98, 0.8], [H * 0.72, R * 0.94, 0.95], [H * 0.8, R * 1.03, 0.9], [H, R * 1.03, 1.08], [H, R * 0.86, 1.02], [H * 0.55, R * 0.84, 0.7]], color, 28);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; box(m, [Math.sin(a) * R * 0.98, H * 0.45, Math.cos(a) * R * 0.98], [0.07, H * 0.62, 0.07], color, { r: [0, a, 0], tone: 1.06 }); }
    turn(m, [[H * 0.4, 0.26, 0.8], [H + 0.1, 0.17], [H + 0.2, 0.13, 0.9], [H + 0.42, 0.12], [H + 0.52, 0.2, 0.9], [H + 0.62, R * 0.44, 0.94], [H + 0.69, R * 0.46, 1.1], [H + 0.69, R * 0.4], [H + 0.63, 0.1, 0.8], [H + 0.82, 0.07], [H + 0.9, 0.1, 1.08], [H + 1.0, 0.05], [H + 1.02, 0]], color, 18);
    for (let i = 0; i < 9; i++) { const a = hash2(i, 8) * PI * 2; leaf(m, [Math.sin(a) * R * 1.05, 0.05 + hash2(i, 2) * 0.1, Math.cos(a) * R * 1.05], [0.4, a, 0.3], 0.07, '#7fb95c'); }
  },
  /** Puesto de mercado: mostrador de tablas, cajas de fruta, toldo con festón y farolillo. */
  stall: (m, c1 = '#e8624a', c2 = '#fff6ea') => {
    for (const [a, b] of [[-0.86, -0.5], [0.86, -0.5], [-0.86, 0.55], [0.86, 0.55]]) { const h = b > 0 ? 1.58 : 1.94; box(m, [a, h / 2, b], [0.09, h, 0.09], C.wood); box(m, [a, 0.05, b], [0.15, 0.1, 0.15], DARKW); }
    for (let i = 0; i < 9; i++) box(m, [-0.76 + i * 0.19, 0.4, 0.42], [0.175, 0.76, 0.05], '#c9a070', { tone: 0.9 + hash2(i, 2) * 0.2 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(m, [s * 0.82, 0.4, -0.3 + i * 0.21], [0.05, 0.76, 0.19], '#c9a070', { tone: 0.86 + hash2(i, 7) * 0.18 });
    box(m, [0, 0.8, 0.02], [1.86, 0.07, 1.0], '#b98254'); box(m, [0, 0.74, 0.52], [1.8, 0.06, 0.05], DARKW);
    [['apple', -0.6], ['orange', -0.2], ['pear', 0.2], ['lemon', 0.6]].forEach(([k, x], i) => { slatBox(m, x, 0.84, 0.2, 0.37, 0.13, 0.46, '#d9b384'); heap(m, k, x, 0.86, 0.2, 0.31, 0.38, 0.066, i + 1); });
    slatBox(m, 0.5, 0.84, -0.26, 0.6, 0.14, 0.34, '#d9b384'); heap(m, 'cabbage', 0.5, 0.86, -0.26, 0.52, 0.26, 0.11, 6);
    const N = 9, W = 2.05, D = 1.5;
    for (let i = 0; i < N; i++) { // toldo: caída suave y festón redondeado
      const c = i % 2 ? c2 : c1, x0 = -W / 2 + (i / N) * W, x1 = x0 + W / N, f = (v) => [2.06 - v * 0.3 - 0.12 * v * v, lerp(-0.62, D - 0.62, v)];
      for (const top of [0, 1]) m.grid(1, 5, (u, v) => { const [y, z] = f(v); return [lerp(x0, x1, u), y + (top ? 0.018 : 0), z]; }, { wrap: false, color: c, flip: !!top, tone: (u, v) => (top ? 0.95 + v * 0.1 : 0.7) });
      for (const s of [0, 1]) m.grid(6, 1, (u, v) => { const [y, z] = f(1); return [lerp(x0, x1, u), y + 0.018 - v * (0.05 + 0.11 * Math.sin(u * PI)), z + 0.012 * (s ? 1 : -1)]; }, { wrap: false, color: c, flip: !s, tone: () => 0.94 });
    }
    box(m, [0, 1.95, -0.5], [1.9, 0.08, 0.08], DARKW, { tone: 1.15 }); box(m, [0, 1.57, 0.55], [1.8, 0.07, 0.07], DARKW, { tone: 1.15 });
    slatBox(m, 1.26, 0, 0.32, 0.52, 0.34, 0.46, '#c9a070', 0.2); heap(m, 'pumpkin', 1.26, 0.24, 0.32, 0.46, 0.34, 0.14, 3); slatBox(m, -1.24, 0, 0.36, 0.44, 0.28, 0.4, '#c9a070', -0.25); heap(m, 'carrot', -1.28, 0.2, 0.36, 0.3, 0.34, 0.08, 4);
  },
  /** Mostrador de la panadería: mueble de tablas con hogazas, barras y una tarta. */
  breadstand: (m) => {
    slatBox(m, 0, 0, 0, 0.92, 0.78, 0.46, '#d9b384'); box(m, [0, 0.8, 0], [1.0, 0.05, 0.54], '#b98254');
    const loaf = (x, z, r, l, ry, c) => { m.add(ROUND, { p: [x, 0.83 + r * 0.7, z], r: [0, ry, 0], s: [l, r, r * 1.1], color: c, tone: (a, y) => 0.8 + (y - 0.82) * 2.2 }); for (const k of [-0.4, 0, 0.4]) box(m, [x + Math.cos(ry) * k * l, 0.83 + r * 1.62, z - Math.sin(ry) * k * l], [0.022, 0.018, r * 1.1], '#fbe6b8', { r: [0, ry + 0.5, 0] }); };
    loaf(-0.3, 0.08, 0.075, 0.15, 0.2, '#d9954a'); loaf(-0.02, 0.1, 0.07, 0.14, -0.2, '#e0a55a'); loaf(-0.18, -0.12, 0.05, 0.24, 0.1, '#e8b86a'); loaf(-0.12, -0.02, 0.045, 0.24, 0.05, '#d99e50');
    m.add(cyl(0.12, 0.13, 0.1, 14), { p: [0.3, 0.9, 0.05], color: '#f7d9c0' }); m.add(cyl(0.125, 0.125, 0.03, 14), { p: [0.3, 0.96, 0.05], color: '#f48aa8' }); FRUIT.apple(m, [0.3, 1.0, 0.05], 0.035);
  },
  /** Banco de lamas con patas curvas y reposabrazos. */
  bench: (m, w = 1.25, c = '#c08d58') => {
    for (let i = 0; i < 4; i++) box(m, [0, 0.43 - (i === 0 ? 0.012 : 0), 0.17 - i * 0.105], [w, 0.045, 0.092], c, { tone: 0.94 + (i % 2) * 0.12 });
    for (let i = 0; i < 3; i++) box(m, [0, 0.58 + i * 0.125, -0.215 - i * 0.022], [w, 0.1, 0.04], c, { r: [-0.16, 0, 0], tone: 0.92 + (i % 2) * 0.12 });
    for (const s of [-1, 1]) { const x = s * (w / 2 - 0.12), L = (pts, r) => m.lock(pts.map(([y, z]) => [x, y, z]), r, { th: r, n: 7, k: 5, prof: () => 1, tone: () => 1, up: [x * 9, 0.4, 0], color: IRON }); L([[0, 0.22], [0.2, 0.15], [0.41, 0.2]], 0.026); L([[0, -0.26], [0.2, -0.17], [0.42, -0.18], [0.92, -0.27]], 0.026); L([[0.42, 0.2], [0.62, 0.17], [0.64, -0.02], [0.62, -0.2]], 0.021); box(m, [x, 0.4, 0], [0.04, 0.035, 0.42], IRON); }
  },
  /** Copa de árbol frondosa (se tiñe con el color de la pieza). */
  foliage: (m, r = 0.7, seed = 1, sq = 1) => {
    m.add(ROUND, { s: [r * 0.93, r * 0.9 * sq, r * 0.93], tone: (x, y) => 0.84 + 0.12 * (y / r) });
    const n = Math.round(lerp(26, 60, Math.min(1, r / 1.4)));
    for (let i = 0; i < n; i++) {
      const y = 1 - (1.75 * (i + 0.5)) / n, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - y * y)), k = hash2(i * 7, seed * 3), s = lerp(0.3, 0.2, Math.min(1, r / 1.6)) * r * (0.85 + k * 0.4);
      m.add(LEAF, { p: [Math.cos(a) * q * r * 0.95, y * r * 0.92 * sq, Math.sin(a) * q * r * 0.95], r: [y * -0.9 + PI / 2 + 0.35, -a + PI / 2, (k - 0.5) * 1.3], s: [s * 0.8, s * 1.25, s * 0.3], tone: 0.94 + y * 0.12 + k * 0.16 });
    }
  },
  /** Tronco con raíces y ramas. */
  trunk: (m, h = 1, r = 0.15, seed = 1) => {
    turn(m, [[0, r * 1.7, 0.72], [h * 0.08, r * 1.15, 0.85], [h * 0.4, r * 0.86], [h, r * 0.66, 1.05]], '#8a5e3c', 8, (u) => 0.9 + 0.2 * (Math.round(u * 8) % 2));
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + seed; m.lock([[Math.cos(a) * r * 0.6, h * 0.16, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 1.5, h * 0.05, Math.sin(a) * r * 1.5], [Math.cos(a) * r * 2.5, -0.01, Math.sin(a) * r * 2.5]], r * 0.42, { n: 4, k: 5, tone: () => 0.9, color: '#8a5e3c' }); }
  },
  /** Planta de huerto: hojas alrededor de una hortaliza. */
  veg: (m, kind = 'cabbage', r = 0.16) => {
    FRUIT[kind](m, [0, r * 0.7, 0], r);
    if (kind !== 'cabbage') for (let i = 0; i < 6; i++) { const a = i * 1.05; leaf(m, [Math.cos(a) * r * 1.1, r * 0.45, Math.sin(a) * r * 1.1], [1.0, -a + PI / 2, 0], r * 0.55, i % 2 ? '#6fae5c' : '#82c06a'); }
  },
  /** Espantapájaros: poste, ropa con remiendos, paja y sombrero (los brazos se mecen con todo el cuerpo). */
  scarecrow: (m) => {
    box(m, [0, 0.02, 0], [1.0, 0.07, 0.07], C.wood);
    turn(m, [[-0.4, 0.0], [-0.42, 0.23, 0.72], [-0.3, 0.2, 0.9], [-0.05, 0.19], [0.1, 0.2, 1.05], [0.17, 0.08, 0.9]], '#6a8fc0', 12);
    for (const s of [-1, 1]) { m.add(cyl(0.075, 0.095, 0.36, 9), { p: [s * 0.31, 0.02, 0], r: [0, 0, s * (PI / 2 + 0.06)], color: '#6a8fc0', tone: 0.94 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; box(m, [s * 0.55, 0.02 + Math.sin(a) * 0.05, Math.cos(a) * 0.05], [0.16, 0.018, 0.018], STRAW, { r: [0, Math.cos(a) * 0.4, Math.sin(a) * 0.4], tone: 0.9 + (i % 3) * 0.1 }); } }
    for (let i = 0; i < 12; i++) { const a = i * 0.524; box(m, [Math.sin(a) * 0.18, -0.46, Math.cos(a) * 0.18], [0.025, 0.14, 0.018], STRAW, { r: [0, a, 0], tone: 0.9 + (i % 3) * 0.1 }); }
    box(m, [0.07, -0.12, 0.195], [0.12, 0.12, 0.012], '#d9695f', { r: [-0.1, 0.3, 0.15] }); box(m, [-0.08, 0.0, 0.19], [0.1, 0.09, 0.012], '#f2c94c', { r: [0, -0.35, -0.2] });
    m.add(ROUND, { p: [0, 0.38, 0], s: [0.19, 0.19, 0.18], color: '#ecd08a' }); for (let i = 0; i < 12; i++) { const a = i * 0.524; box(m, [Math.sin(a) * 0.11, 0.2, Math.cos(a) * 0.11], [0.03, 0.1, 0.014], STRAW, { r: [0.5 * Math.cos(a), a, 0], tone: 0.92 + (i % 2) * 0.12 }); }
    for (const s of [-1, 1]) { m.add(BALL, { p: [s * 0.068, 0.41, 0.165], s: [0.026, 0.03, 0.016], color: '#2a1f24' }); m.add(BALL, { p: [s * 0.11, 0.35, 0.145], s: [0.03, 0.02, 0.014], color: '#f0a090' }); }
    m.lock([[-0.06, 0.33, 0.168], [0, 0.31, 0.182], [0.06, 0.33, 0.168]], 0.009, { th: 0.009, n: 4, k: 4, prof: () => 1, tone: () => 1, color: '#6b4630' });
    turn(m, [[0.47, 0], [0.46, 0.34, 0.8], [0.485, 0.34, 1.05], [0.52, 0.18, 0.95], [0.66, 0.15, 1.05], [0.74, 0.07, 1.12], [0.75, 0]], '#c08d58', 14, (u) => 0.93 + 0.12 * (Math.round(u * 14) % 2)); ringOf(m, 0.545, 0.172, 0.016, '#d9695f', [0, 0, 0], 0.05);
  },
  /** Bolardo de poste indicador, tablón, macetas y demás piezas pequeñas. */
  plank: (m, w, h, d = 0.05, color = '#d9b384', point = 0) => {
    const n = Math.max(1, Math.round(h / 0.13)); for (let i = 0; i < n; i++) box(m, [0, (i - (n - 1) / 2) * (h / n), 0], [w, h / n - 0.012, d], color, { tone: 0.93 + hash2(i, w * 7) * 0.15 });
    if (point) for (const s of [-1, 1]) box(m, [w / 2 + h * 0.17, s * h * 0.2, 0], [h * 0.62, h * 0.4, d * 0.96], color, { r: [0, 0, s * -0.62], tone: 0.98 });
    for (const s of [-1, 1]) m.add(BALL, { p: [s * (w / 2 - 0.05), 0, d / 2], s: [0.014, 0.014, 0.01], color: IRON });
  },
  /** Bandeja de madera con tierra y plantas floridas. */
  planter: (m, w = 0.7, d = 0.24, seed = 1) => {
    for (let r = 0; r < 2; r++) for (const s of [-1, 1]) { box(m, [0, 0.08 + r * 0.13, s * d / 2], [w, 0.12, 0.035], '#c98a5a', { tone: 0.94 + ((r + (s > 0 ? 1 : 0)) % 2) * 0.12 }); box(m, [s * w / 2, 0.08 + r * 0.13, 0], [0.035, 0.12, d], '#c98a5a', { tone: 0.92 }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(m, [a * w / 2, 0.15, b * d / 2], [0.06, 0.32, 0.06], DARKW, { tone: 1.2 });
    box(m, [0, 0.24, 0], [w - 0.03, 0.04, d - 0.03], '#5a3b27');
    const n = Math.round(w * 26);
    for (let i = 0; i < n; i++) { const k = hash2(i * 3, seed), q = hash2(i, seed * 5), x = (k - 0.5) * (w - 0.08), z = (q - 0.5) * (d - 0.04); leaf(m, [x, 0.3 + q * 0.05, z], [q * 1.2 - 0.6, k * 6, (k - 0.5)], 0.055 + q * 0.02, ['#6aa85a', '#5c9a4e', '#7cba63'][i % 3]); if (i % 3 === 0) flower(m, [x, 0.38 + q * 0.05, z], 0.052, ['#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0'][(i / 3 + seed) % 4 | 0]); }
  },
};
