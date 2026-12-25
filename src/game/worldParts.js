// Modelos de los descubrimientos y del pueblo grande. Pieza = [forma, posición, tamaño, color, opciones] (ver scene/Decor.jsx → Part).
const W = '#b98254', W2 = '#8a5e3c', W3 = '#d9b384', WH = '#f6efe6', GOLD = '#f2c94c', ST = '#a8a29a', ST2 = '#8c8a9c', PI = Math.PI;
const N = '#ffffff'; // color neutro: las formas modeladas ('m', scene/shapes.js) conservan los suyos
const ring = (n, r, fn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return fn(Math.cos(a) * r, Math.sin(a) * r, i, a); });
const pick = (i, l) => l[i % l.length];
const rows = (n, a, b) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / Math.max(1, n - 1));

// ---------- árbol genérico (huerto, cerezos) ----------
export const tree = (x, z, s = 1, fol = '#6fae5c', fruit = null) => {
  const k = Math.round(Math.abs(x * 3 + z * 7)) % 5 + 1;
  return [
    ['m', [x, 0, z], ['trunk', 1.05 * s, 0.14 * s, k], N], ['m', [x, 1.38 * s, z], ['foliage', 0.68 * s, k, 0.88], fol], ['m', [x + 0.36 * s, 1.12 * s, z + 0.2 * s], ['foliage', 0.44 * s, k], fol], ['m', [x - 0.32 * s, 1.16 * s, z - 0.2 * s], ['foliage', 0.42 * s, k], fol],
    ...(fruit ? [[0.42, 1.6, 0.42], [-0.3, 1.3, 0.55], [0.75, 1.15, 0.3], [0.15, 1.9, 0.3], [0.3, 1.0, 0.6]].map(([a, b, c], i) => ['m', [x + a * s, b * s, z + c * s], ['fruit', 'apple', (0.075 + (i % 2) * 0.01) * s], N]) : []),
  ];
};

// ---------- descubrimientos ----------
export const POI_PARTS = {
  stones: [
    ...ring(7, 1.7, (x, z, i, a) => ['b', [x, 0.55 + (i % 3) * 0.22, z], [0.5, 1.1 + (i % 3) * 0.45, 0.3], i % 2 ? ST : ST2, { r: [0.06 * (i % 2 ? 1 : -1), -a, 0.05] }]),
    ['b', [0, 0.22, 0], [1.0, 0.44, 1.0], ST2], ['b', [0, 0.46, 0], [0.8, 0.06, 0.8], '#b8b4c8'], ['o', [0, 0.62, 0], [0.13], '#9fe0f0', { glow: true, anim: 'glow' }],
    ...ring(5, 1.1, (x, z, i) => ['o', [x, 0.08, z], [0.18, 1.4, 0.5, 1.2], '#6cae4a']),
  ],
  cabin: [
    ['b', [0, 0.06, 0], [3.4, 0.12, 2.6], '#6b5a48'],
    ['b', [0, 0.9, -1.2], [3.2, 1.7, 0.14], '#7a6a58'], ['b', [-1.6, 0.9, 0], [0.14, 1.7, 2.4], '#7a6a58'], ['b', [1.6, 0.6, 0.2], [0.14, 1.0, 1.4], '#7a6a58'],
    ['b', [-0.5, 1.8, -0.6], [0.14, 0.14, 2.2], W2, { r: [0, 0, 0.18] }], ['b', [0.6, 1.75, -0.9], [3.0, 0.14, 0.14], W2, { r: [0, 0, -0.1] }], ['b', [0.9, 1.5, 0.5], [0.14, 0.14, 1.8], W2, { r: [0.3, 0, 0] }],
    ['b', [0.2, 0.5, -0.5], [0.9, 0.06, 0.6], W3], ['b', [-0.2, 0.25, -0.5], [0.08, 0.5, 0.08], W2], ['b', [0.6, 0.25, -0.5], [0.08, 0.5, 0.08], W2], ['c', [0.1, 0.58, -0.5], [0.06, 0.1], WH],
    ['b', [-1.0, 0.25, 0.3], [0.4, 0.4, 0.4], W2], ['o', [-1.55, 1.5, 0.3], [0.4, 1, 1.2, 0.6], '#5fae55'], ['o', [-1.0, 1.5, -1.15], [0.35, 1.2, 1.3, 0.6], '#6cae4a'],
    ['b', [1.0, 0.7, 1.3], [0.5, 0.06, 0.1], W2, { r: [0, 0.4, 0.3] }],
  ],
  glade: [
    ...ring(9, 1.9, (x, z, i) => ['c', [x, 0.12, z], [0.035, 0.24], WH]), ...ring(9, 1.9, (x, z, i) => ['o', [x, 0.28, z], [0.14, 1.2, 0.6, 1.2], pick(i, ['#e0524a', '#f4a6c0', '#e0524a', '#c9a6f0'])]),
    ...ring(9, 1.9, (x, z, i) => ['o', [x, 0.34, z], [0.03], '#ffffff']),
    ...rows(9, 0, 8).map((i) => ['o', [Math.cos(i * 1.4) * (0.4 + (i % 4) * 0.4), 0.7 + (i % 3) * 0.35, Math.sin(i * 1.4) * (0.5 + (i % 3) * 0.4)], [0.05], '#fff9a8', { glow: true, anim: 'bob', amp: 0.1 + (i % 3) * 0.04 }]),
    ['o', [0, 0.35, 0], [0.22, 1, 0.8, 1], '#8fd0f0', { glow: true, anim: 'glow', op: 0.7 }], ['c', [-0.9, 0.18, 0.6], [0.2, 1.2, 0.22], W2, { r: [0, 0, PI / 2] }], ['o', [-0.9, 0.34, 0.6], [0.2, 1.8, 0.4, 0.8], '#6cae4a'],
  ],
  camp: [
    ['k', [-1.1, 0.7, -0.2], [1.2, 1.4], '#d98a5a', { seg: 4, r: [0, PI / 4, 0] }], ['b', [-1.1, 0.55, 0.55], [0.7, 1.0, 0.06], '#3a2a20', { r: [0.2, 0, 0] }], ['b', [-1.1, 0.05, 0], [1.9, 0.08, 1.9], '#8a7a6a'],
    ...ring(8, 0.5, (x, z, i) => ['o', [x + 0.9, 0.1, z + 0.5], [0.12, 1.2, 0.8, 1], ST]), ['b', [0.8, 0.12, 0.4], [0.7, 0.1, 0.1], W2, { r: [0, 0.6, 0] }], ['b', [1.0, 0.12, 0.6], [0.7, 0.1, 0.1], W2, { r: [0, -0.7, 0] }], ['o', [0.9, 0.07, 0.5], [0.25, 1.2, 0.25, 1.2], '#4a4a52'],
    ['c', [0.4, 0.2, 1.2], [0.22, 0.4], W2], ['c', [1.5, 0.2, 1.0], [0.22, 0.4], W2], ['b', [0.9, 0.22, -0.5], [0.4, 0.35, 0.28], '#6a9bd9'],
    ['c', [0.9, 0.55, 0.5], [0.015, 1.1], '#3a3a46', { r: [0, 0, 0] }], ['c', [0.9, 0.5, 0.5], [0.12, 0.14, 0.1], '#6a6a7a'],
  ],
  lookout: [
    ...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => ['b', [x * 0.85, 1.9, z * 0.85], [0.18, 3.8, 0.18], W2, { r: [-z * 0.05, 0, x * 0.05] }]),
    ...[1.0, 2.0, 3.0].flatMap((y) => [['b', [0, y, -0.75], [1.5, 0.08, 0.08], W3], ['b', [0, y, 0.75], [1.5, 0.08, 0.08], W3], ['b', [-0.75, y, 0], [0.08, 0.08, 1.5], W3], ['b', [0.75, y, 0], [0.08, 0.08, 1.5], W3]]),
    ['b', [0, 3.85, 0], [2.0, 0.14, 2.0], W], ...[[0, -0.9], [0, 0.9]].map(([x, z]) => ['b', [x, 4.2, z], [2.0, 0.08, 0.06], W2]), ...[[-0.9, 0], [0.9, 0]].map(([x, z]) => ['b', [x, 4.2, z], [0.06, 0.08, 1.8], W2]),
    ...rows(8, 0.3, 3.5).map((y) => ['b', [0, y, 0.95], [0.5, 0.05, 0.05], W3]),
    ['c', [0.3, 4.45, 0.1], [0.06, 0.4, 0.09], '#6a6a7a', { r: [0.5, 0, 0.2] }], ['b', [0.3, 4.1, 0.1], [0.04, 0.5, 0.04], W2], ['c', [-0.6, 4.7, -0.7], [0.02, 1.0], W2], ['b', [-0.3, 5.0, -0.7], [0.6, 0.35, 0.02], '#e86a6a', { anim: 'flutter', amp: 0.2 }],
  ],
  wagon: [
    ['b', [0, 0.65, 0], [1.9, 0.14, 1.0], W2], ['b', [0, 0.85, 0.5], [1.9, 0.3, 0.06], W], ['b', [0, 0.85, -0.5], [1.9, 0.3, 0.06], W], ['b', [-0.95, 0.85, 0], [0.06, 0.3, 1.0], W], ['b', [0.95, 0.85, 0], [0.06, 0.3, 1.0], W],
    ['c', [-0.6, 0.42, 0.58], [0.42, 0.08], W3, { r: [PI / 2, 0, 0] }], ['t', [-0.6, 0.42, 0.58], [0.38, 0.03], '#4a4a58', { r: [0, 0, 0] }], ['c', [0.7, 0.3, 0.58], [0.3, 0.08], W3, { r: [PI / 2, 0.3, 0.6] }],
    ['b', [1.6, 0.5, 0.05], [1.5, 0.07, 0.07], W2, { r: [0, 0, -0.25] }], ['b', [1.6, 0.5, -0.45], [1.5, 0.07, 0.07], W2, { r: [0, 0, -0.25] }],
    ['o', [-0.3, 1.1, 0], [0.4, 1.3, 0.8, 0.9], '#e8d28a'], ['o', [0.3, 1.1, 0.1], [0.35, 1.3, 0.8, 0.9], '#e8d28a'], ['c', [-0.65, 1.0, -0.1], [0.2, 0.45], W2], ['b', [0.6, 1.0, -0.2], [0.35, 0.35, 0.35], '#c9a070'],
  ],
  well: [['m', [0, 0, 0], ['well'], N], ['m', [0, 2.32, 0], ['gableRoof', 1.2, 0.72, 0.5, 'x'], '#b5654a'], ['m', [0, 2.3, 0], ['gable', 0.72, 1.2, 0.5, '#d9b384', W2, 0.12], N, { r: [0, PI / 2, 0] }]],
  grove: [
    ...[[-1.5, -0.8], [1.4, -0.6], [-0.5, 0.9], [1.7, 1.0], [0.1, -1.6]].flatMap(([x, z], i) => tree(x, z, 1.1 + (i % 2) * 0.2, pick(i, ['#f7a8c4', '#f4b6cc', '#ffc4d8']))),
    ...ring(14, 1.5, (x, z, i) => ['o', [x * (0.6 + (i % 3) * 0.3), 0.03, z * (0.6 + (i % 3) * 0.3)], [0.06, 1.5, 0.3, 1], '#ffc4d8']),
    ...rows(6, 0, 5).map((i) => ['o', [Math.cos(i * 1.7) * 0.9, 1.0 + (i % 3) * 0.4, Math.sin(i * 1.7) * 0.9], [0.04], '#ffd8e8', { glow: true, anim: 'bob', amp: 0.15 }]),
    ['b', [0, 0.25, 0.2], [1.0, 0.07, 0.34], W], ['b', [-0.4, 0.12, 0.2], [0.07, 0.24, 0.3], W2], ['b', [0.4, 0.12, 0.2], [0.07, 0.24, 0.3], W2], ['b', [0, 0.5, 0.05], [1.0, 0.3, 0.05], W],
  ],
  fox: [
    ['o', [0, 0.35, 0], [1.2, 1, 0.5, 0.9], '#7a9a5a'], ['o', [0.1, 0.3, 0.45], [0.55, 1, 0.8, 0.5], '#6a5a48'], ['o', [0.1, 0.3, 0.72], [0.35, 1, 1, 0.3], '#1f1620'],
    ['o', [1.3, 0.25, 0.5], [0.3, 1.5, 0.9, 1], '#e8863a'], ['o', [1.65, 0.38, 0.5], [0.17], '#e8863a'], ['k', [1.8, 0.35, 0.5], [0.07, 0.15], '#e8863a', { r: [0, 0, -PI / 2] }], ['o', [1.6, 0.5, 0.42], [0.05, 0.6, 1.3, 0.5], '#e8863a'], ['o', [1.6, 0.5, 0.58], [0.05, 0.6, 1.3, 0.5], '#e8863a'],
    ['o', [0.95, 0.22, 0.5], [0.25, 1.7, 0.45, 0.5], '#e8863a', { anim: 'sway', amp: 0.2 }], ['o', [0.7, 0.22, 0.5], [0.12, 1.5, 0.4, 0.4], WH],
    ...rows(6, 0, 5).map((i) => ['o', [0.6 + i * 0.28, 0.02, 1.2 + (i % 2) * 0.15], [0.05, 1.3, 0.25, 1], '#5a4a3a']),
    ...ring(6, 1.3, (x, z, i) => ['o', [x - 0.1, 0.1, z - 0.4], [0.2, 1.2, 0.8, 1.2], '#6cae4a']),
  ],
  meadow: [
    ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 0.3 + ((i * 7) % 10) * 0.2; return ['o', [Math.cos(a) * r, 0.18, Math.sin(a) * r], [0.1 + (i % 3) * 0.03, 1, 1, 1], pick(i, ['#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0', '#ff9a6a', '#8fb8de'])]; }),
    ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 0.3 + ((i * 7) % 10) * 0.2; return ['c', [Math.cos(a) * r, 0.08, Math.sin(a) * r], [0.012, 0.16], '#4f9a4a']; }),
    ...rows(4, 0, 3).map((i) => ['o', [Math.cos(i * 2) * 1.2, 0.7 + i * 0.1, Math.sin(i * 2) * 1.2], [0.05, 1.6, 0.4, 1], pick(i, ['#ffd23a', '#ff9ac4']), { glow: true, anim: 'bob', amp: 0.18 }]),
  ],
  crystals: [
    ['d', [0, 1.1, 0], [0.55, 0.8, 2.6, 0.8], '#f48aa8'], ['d', [0.8, 0.7, 0.3], [0.38, 0.8, 2.3, 0.8], '#9fb4ff', { r: [0, 0.4, -0.25] }], ['d', [-0.8, 0.65, -0.2], [0.34, 0.8, 2.2, 0.8], '#9fe0c0', { r: [0, 0, 0.3] }], ['d', [0.2, 0.5, -0.9], [0.28, 0.8, 2.0, 0.8], '#c9a6f0', { r: [0.3, 0, 0] }],
    ['d', [0, 1.1, 0], [0.34, 0.8, 2.6, 0.8], '#ffffff', { glow: true, anim: 'glow', op: 0.6 }], ['d', [0.8, 0.7, 0.3], [0.2, 0.8, 2.3, 0.8], '#ffffff', { glow: true, anim: 'glow', op: 0.5, r: [0, 0.4, -0.25] }],
    ['o', [-1.5, 0.35, 0.3], [0.6, 1, 0.8, 0.9], ST2], ['o', [1.5, 0.3, -0.2], [0.5, 1, 0.8, 0.9], ST], ['o', [0.3, 0.25, 1.2], [0.45, 1, 0.7, 0.9], ST2],
    ...rows(5, 0, 4).map((i) => ['o', [Math.cos(i * 1.9) * 1.1, 1.0 + (i % 2) * 0.5, Math.sin(i * 1.9) * 1.1], [0.035], '#fff', { glow: true, anim: 'bob', amp: 0.12 }]),
  ],
};

// ---------- casas del pueblo ----------
/**
 * Casa del pueblo con formas modeladas (scene/shapes.js): zócalo de piedra, entramado, puerta de tablas, ventanas con contraventanas y jardinera.
 *  roofType: 'hip' (cuatro aguas) | 'x' | 'z' (dos aguas, con la cumbrera en ese eje) | 'flat'
 *  winX: posiciones de las ventanas delanteras (si no, se reparten `winN` saltándose la puerta) · gableWin: ventanuco del hastial
 *  shutter: color de las contraventanas ('no' = sin ellas) · dormer/porch: buhardilla y porche · vine: lado de la enredadera (-1 | 1 | 0) · bloom: color de sus flores
 */
export function house({ w, d, h = 2, wall, roof, trim = W2, roofH = 1.3, winN = 2, doorX = 0, chimney = true, flat = false, sides = true, extra = [], roofType = 'hip', shutter = '#7aa6c8', door = '#8a5e3c', dormer = false, porch = false, vine = 0, bloom = '#f48aa8', timber = 1, winX = null, gableWin = true }) {
  const p = [], y0 = 0.12, top = y0 + h, fz = d / 2;
  p.push(['m', [0, 0, 0], ['stones', w + 0.12, d + 0.12, 0.44], N]);
  p.push(['b', [0, y0 + h / 2, 0], [w, h, d], wall], ['m', [0, y0, 0], ['beams', w, d, h, trim, timber], N]);
  p.push(['m', [doorX, y0 + 0.02, fz + 0.02], ['door', 0.8, 1.42, door, 1], N]);
  const xs = winX || rows(winN + 2, -w / 2, w / 2).slice(1, -1).filter((x) => Math.abs(x - doorX) > 0.95), sw = w / Math.max(1, winN) < 1.05 || (winX && winX.length > 1) ? 'no' : shutter;
  xs.forEach((x, i) => p.push(['b', [x, 1.4, fz + 0.012], [0.54, 0.62, 0.05], '#cfe8f2', { win: true }], ['m', [x, 1.4, fz + 0.02], ['window', 0.54, 0.62, sw], N], ['m', [x, 0.98, fz + 0.2], ['flowerbox', 0.72, i + 1], N]));
  if (sides) for (const sx of [-1, 1]) p.push(['b', [sx * (w / 2 + 0.012), 1.4, 0], [0.05, 0.62, 0.54], '#cfe8f2', { win: true }], ['m', [sx * (w / 2 + 0.02), 1.4, 0], ['window', 0.54, 0.62, shutter], N, { r: [0, sx * PI / 2, 0] }]);
  if (vine) p.push(['m', [vine * (w / 2 + 0.03), 0.1, fz - 0.1], ['vine', Math.min(1.1, d * 0.4), h * 1.02, w + d, bloom], N, { r: [0, vine * PI / 2, 0] }]);
  if (flat) { p.push(['b', [0, top + 0.07, 0], [w + 0.28, 0.14, d + 0.28], trim], ['b', [0, top + 0.3, 0], [w + 0.3, 0.2, d + 0.3], roof]); return [...p, ...extra]; }
  const hw = w / 2 + 0.3, hd = d / 2 + 0.3, ry = top + 0.02;
  const slope = (z) => (roofType === 'z' ? 1 : 1 - Math.abs(z) / hd); // altura relativa del faldón delantero
  if (roofType === 'hip') p.push(['b', [0, top + 0.02, 0], [w + 0.3, 0.1, d + 0.3], trim], ['m', [0, ry + 0.04, 0], ['roof', hw, hd, roofH], roof], ['o', [0, ry + roofH + 0.1, 0], [0.11], GOLD]);
  else {
    p.push(['m', [0, ry, 0], ['gableRoof', hw, hd, roofH, roofType], roof]);
    p.push(['m', [0, ry - 0.04, 0], ['gable', roofType === 'z' ? hw : hd, roofType === 'z' ? hd : hw, roofH, wall, trim, 0.3], N, roofType === 'z' ? {} : { r: [0, PI / 2, 0] }]);
    if (roofType === 'z' && gableWin) p.push(['m', [0, ry + roofH * 0.4, fz + 0.02], ['window', 0.34, 0.34, 'no'], N], ['b', [0, ry + roofH * 0.4, fz + 0.012], [0.34, 0.34, 0.05], '#cfe8f2', { win: true }]);
  }
  if (dormer) { const z = hd * 0.62, y = ry + roofH * slope(z) * 0.84; p.push(['m', [dormer === true ? -w * 0.18 : dormer, y, z], ['dormer', 0.72, 0.58, hd * 0.55, wall, roof], N], ['b', [dormer === true ? -w * 0.18 : dormer, y + 0.29, z + 0.005], [0.42, 0.4, 0.03], '#cfe8f2', { win: true }]); }
  if (porch) p.push(['m', [doorX, y0, fz + 0.02], ['porch', 1.5, 1.72, 0.85, roof, trim], N]);
  if (chimney) p.push(['m', [w * 0.24, top + roofH * 0.35, -d * 0.15], ['chimney', 0.44, roofH * 0.95], N]);
  return [...p, ...extra];
}
const awning = (w, y, z, c1, c2) => rows(Math.round(w / 0.5), -w / 2 + 0.25, w / 2 - 0.25).map((x, i) => ['b', [x, y, z], [0.5, 0.06, 0.8], i % 2 ? c1 : c2, { r: [0.35, 0, 0] }]);
const crates = (x, z) => [['m', [x, 0, z], ['crate', 0.5], N, { r: [0, 0.1, 0] }], ['m', [x + 0.55, 0, z + 0.12], ['fruitbox', 'apple', 0.46, 0.28, 0.42, 3], N, { r: [0, -0.2, 0] }], ['m', [x + 0.03, 0.53, z], ['fruitbox', 'orange', 0.44, 0.2, 0.4, 5], N, { r: [0, 0.25, 0] }], ['m', [x - 0.58, 0, z + 0.1], ['barrel', 0.24, 0.62], N]];

export const TOWN_PARTS = {
  bakery: (b) => house({ w: b.w, d: b.d, h: 2, wall: '#f6d9a8', roof: '#c9643c', roofType: 'z', shutter: '#e8a25a', door: '#a8603a', vine: 1, bloom: '#ffe27a', doorX: 0.55, winX: [-0.85], extra: [...awning(1.6, 2.0, b.d / 2 + 0.4, '#e8624a', '#ffffff').map(([k, p, s, c, o]) => [k, [p[0] + 0.55, p[1], p[2]], s, c, o]), ['m', [-0.95, 0, b.d / 2 + 0.55], ['breadstand'], N], ['b', [0.55, 2.08, b.d / 2 + 0.68], [0.9, 0.32, 0.05], '#fff7e6'], ['c', [0.3, 0.12, b.d / 2 + 0.8], [0.01, 0.02], W]] }),
  hall: (b) => house({ w: b.w, d: b.d, h: 2.7, wall: '#efe6d6', roof: '#6c7a9a', roofType: 'hip', roofH: 0.95, winN: 4, shutter: '#6c7a9a', door: '#4a5a78', timber: 0, doorX: 0, trim: '#c9b79c', chimney: false, extra: [
    ...[-1.9, -0.65, 0.65, 1.9].map((x) => ['c', [x, 1.4, b.d / 2 + 0.55], [0.17, 2.6], WH]), ['b', [0, 2.85, b.d / 2 + 0.55], [4.6, 0.2, 0.55], '#c9b79c'], ['m', [0, 2.94, b.d / 2 + 0.55], ['pediment', 2.45, 0.85, 0.5], '#e6dac4'],
    ...[0, 1, 2].map((i) => ['b', [0, 0.14 + i * 0.13, b.d / 2 + 0.95 - i * 0.12], [4.8 - i * 0.2, 0.14, 0.5], '#d6cdbb']),
    ['c', [-b.w / 2 + 0.5, 4.2, 0], [0.04, 2.4], '#6a6a7a'], ['b', [-b.w / 2 + 0.9, 4.9, 0], [0.8, 0.5, 0.03], '#e86a6a', { anim: 'flutter', amp: 0.18 }],
    ['o', [0, 3.25, b.d / 2 + 0.8], [0.2, 1, 1, 0.4], GOLD],
  ] }),
  clock: (b) => [
    ['b', [0, 0.1, 0], [b.w + 0.4, 0.2, b.d + 0.4], '#bdb2a2'], ['b', [0, 2.4, 0], [b.w, 4.4, b.d], '#c9a58a'], ['b', [0, 4.7, 0], [b.w + 0.3, 0.3, b.d + 0.3], '#a8826a'],
    ...rows(5, 1.2, 3.0).map((y) => ['b', [0, y, 0], [b.w + 0.04, 0.035, b.d + 0.04], '#b08c72']),
    ...[[0, b.d / 2 + 0.05, 0], [b.w / 2 + 0.05, 0, PI / 2]].flatMap(([x, z, ry]) => [['c', [x, 3.7, z], [0.5, 0.08], WH, { r: [PI / 2, 0, ry ? PI / 2 : 0] }], ['b', [x, 3.7, z], ry ? [0.04, 0.4, 0.04] : [0.04, 0.4, 0.04], '#2b2024'], ['b', [x, 3.7, z], ry ? [0.04, 0.04, 0.3] : [0.3, 0.04, 0.04], '#2b2024']]),
    ['b', [0, 5.0, 0], [1.4, 0.6, 1.4], '#a8826a'], ['b', [0, 5.0, 0.72], [0.7, 0.5, 0.05], '#2b2024'], ['o', [0, 4.9, 0], [0.2, 1, 1.2, 1], GOLD],
    ['m', [0, 5.3, 0], ['roof', 0.98, 0.98, 1.35], '#7a5546'], ['o', [0, 6.75, 0], [0.1], GOLD], ['m', [0, 0, 0], ['stones', b.w + 0.1, b.d + 0.1, 0.62], N], ['m', [0, 0.2, 0], ['beams', b.w, b.d, 4.4, '#8a5e4a', 0], N], ['m', [b.w / 2 + 0.03, 0.1, b.d / 2 - 0.15], ['vine', 1.0, 2.4, 3, '#f48aa8'], N, { r: [0, PI / 2, 0] }],
    ['m', [0, 0.14, b.d / 2 + 0.03], ['door', 0.8, 1.42, '#6b4630', 1], N],
  ],
  school: (b) => house({ w: b.w, d: b.d, h: 2, wall: '#f2d27a', roof: '#6aa85a', roofType: 'x', shutter: '#5a9a8a', door: '#c9443a', winN: 5, doorX: 0, extra: [
    ['b', [0, 3.6, 0], [0.8, 0.8, 0.8], '#f6efe6'], ['m', [0, 3.98, 0], ['roof', 0.58, 0.58, 0.72], '#d9584c'], ['o', [0, 3.6, 0.42], [0.12, 1, 1.3, 0.4], GOLD],
    ['b', [0, 1.95, b.d / 2 + 0.1], [1.4, 0.28, 0.05], '#f6efe6'], ['c', [b.w / 2 + 0.6, 0.9, b.d / 2 - 0.2], [0.03, 1.8], '#6a6a7a'], ['b', [b.w / 2 + 1.0, 1.55, b.d / 2 - 0.2], [0.7, 0.4, 0.03], '#6a9bd9', { anim: 'flutter', amp: 0.18 }],
  ] }),
  chapel: (b) => house({ w: b.w, d: b.d, h: 2.2, wall: '#f6f2ea', roof: '#6c4a3a', roofType: 'z', roofH: 1.5, shutter: 'no', door: '#5a3e58', timber: 0, trim: '#d9cdb8', winX: [-1.05, 1.05], gableWin: false, doorX: 0, sides: true, extra: [
    ['b', [0, 2.6, b.d / 2 - 0.5], [1.2, 2.6, 1.2], '#f6f2ea'], ['m', [0, 3.9, b.d / 2 - 0.5], ['roof', 0.8, 0.8, 1.5], '#6a5478'], ['b', [0, 5.6, b.d / 2 - 0.5], [0.07, 0.5, 0.07], GOLD], ['b', [0, 5.7, b.d / 2 - 0.5], [0.3, 0.07, 0.07], GOLD],
    ['b', [0, 3.3, b.d / 2 + 0.12], [0.5, 0.7, 0.05], '#2b2024'], ['o', [0, 3.3, b.d / 2 + 0.16], [0.14, 1, 1.3, 0.3], '#ffd98a', { glow: true, anim: 'glow' }],
    ['c', [0, 2.24, b.d / 2 + 0.12], [0.3, 0.05], '#6a9bd9', { r: [PI / 2, 0, 0], win: true }],
  ] }),
  store: (b) => house({ w: b.w, d: b.d, h: 2, wall: '#a8d5a0', roof: '#7a5238', roofType: 'x', dormer: true, shutter: '#3f7a4a', door: '#6b4630', winN: 2, doorX: 0.9, extra: [...awning(3.2, 2.0, b.d / 2 + 0.45, '#4f9a4a', '#ffffff'), ...crates(-1.4, b.d / 2 + 0.7), ['b', [-0.6, 2.1, b.d / 2 + 0.74], [1.4, 0.4, 0.05], '#f6efe6']] }),
  cafe: (b) => house({ w: b.w, d: b.d, h: 2, wall: '#f6d9e0', roof: '#d98a8a', dormer: -0.55, vine: 1, shutter: '#b8708a', door: '#c97b8a', winN: 2, doorX: 0.5, extra: [
    ...[[-1.8, 1.9], [0.2, 2.4], [2.0, 1.9]].flatMap(([x, z], i) => [['c', [x, 0.5, z], [0.3, 0.05], '#fffaf0'], ['c', [x, 0.25, z], [0.04, 0.5], '#6a6a7a'], ['k', [x, 1.7, z], [0.7, 0.45], pick(i, ['#e8624a', '#6a9bd9', '#f2c94c']), { seg: 8 }], ['c', [x, 0.9, z], [0.025, 1.6], '#6a6a7a'], ['b', [x - 0.5, 0.25, z], [0.28, 0.5, 0.28], W2], ['b', [x + 0.5, 0.25, z], [0.28, 0.5, 0.28], W2]]),
    ['b', [-0.6, 1.98, b.d / 2 + 0.42], [0.9, 0.3, 0.05], '#f6efe6'], ['c', [-0.6, 1.98, b.d / 2 + 0.46], [0.1, 0.04], '#c9a070', { r: [PI / 2, 0, 0] }],
  ] }),
  cottage: (b) => house({ w: b.w, d: b.d, h: 1.9, wall: '#f6e3c8', roof: '#7a9a6a', roofType: 'z', porch: true, vine: 1, shutter: '#c9643c', winX: [-0.75], doorX: 0.55, extra: [...rows(4, -1.3, 1.3).map((x) => ['b', [x, 0.3, b.d / 2 + 1.0], [0.08, 0.6, 0.08], W]), ['b', [0, 0.4, b.d / 2 + 1.0], [2.8, 0.06, 0.05], W2], ...rows(6, -1.2, 1.2).map((x, i) => ['o', [x, 0.2, b.d / 2 + 1.5], [0.12], pick(i, ['#f48aa8', '#ffe27a', '#c9a6f0']), {}])] }),
  cottage2: (b) => house({ w: b.w, d: b.d, h: 1.9, wall: '#e8d8c0', roof: '#b86a55', roofType: 'x', dormer: 0.6, porch: true, shutter: '#5a8aa8', winX: [0.85], doorX: -0.4, extra: [['b', [1.7, 0.45, 0.2], [0.5, 0.9, 1.4], '#b98254'], ...rows(3, -0.2, 0.7).map((z) => ['o', [1.7, 1.0, z], [0.14, 1, 0.5, 1], '#6cae4a']), ['c', [-1.9, 0.3, b.d / 2 + 0.5], [0.22, 0.6], W2]] }),
};

/** Cada casa a su manera: la de Marta con porche y enredadera, la de Pablo con buhardilla, la de Luna alta y con ventanal. */
export const HOUSE_STYLE = {
  marta: { roofType: 'z', roofH: 1.6, porch: true, vine: 1, bloom: '#f48aa8', shutter: '#7aa66a', door: '#a8603a' },
  pablo: { roofType: 'hip', roofH: 1.5, dormer: -0.6, shutter: '#f4efe6', door: '#3f6d8f' },
  luna: { roofType: 'x', roofH: 1.9, dormer: 0.55, vine: 1, bloom: '#c9a6f0', shutter: '#b07ad9', door: '#6c4aa8' },
};

export const PLAZA_PARTS = [
  ['m', [0, 0, 0], ['fountain', 1.45, 0.46], N], ['c', [0, 0.36, 0], [1.24, 0.05], '#6cc3d8', { seg: 24 }], ['o', [0, 1.62, 0], [0.14], '#9fe0f0', { glow: true, anim: 'glow' }],
  ...ring(8, 1.0, (x, z, i) => ['o', [x * 0.4, 1.25, z * 0.4], [0.05], '#bfeaf6', { glow: true, anim: 'bob', amp: 0.1 + (i % 3) * 0.04 }]),
];
export const LAMPPOST = [
  ['m', [0, 0, 0], ['lamppost', 1.5], N], ['b', [0, 1.5, 0], [0.22, 0.25, 0.22], '#fff1c8', { lamp: true }],
];
