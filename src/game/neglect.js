// Versión cerrada y desvencijada de un edificio del pueblo, a partir de sus piezas (la usa scene/ProjectVisuals.jsx).
const PI = Math.PI, W2 = '#8a5e3c', WH = '#f6efe6';

// ---------- piezas «descuidadas» ----------
const DRY_PLANT = '#9a8a52', DRY_FLOWER = '#a08c6e', DARK_GLASS = '#56606a';
const FLOWER_COLORS = new Set(['#f48aa8', '#ffe27a', '#fff', '#ffffff']);
export const web = (x, y, z, s = 0.5, ry = 0) => [
  ...[1, 3].map((k) => ['b', [x, y, z], [s * 1.35, 0.012, 0.012], '#e9e9f0', { r: [0, ry + (k * PI) / 4, 0] }]),
  ...[0, 1, 2, 3].map((k) => { const a = ry + (k * PI) / 2, q = s * 0.36; return ['b', [x + Math.sin(a) * q, y, z + Math.cos(a) * q], [q * 1.7, 0.01, 0.01], '#e9e9f0', { r: [0, a, 0] }]; }),
  ['b', [x, y, z], [s * 1.5, 0.012, 0.012], '#e9e9f0', { r: [0, ry, 0] }],
  ['b', [x, y, z], [0.012, 0.012, s * 1.5], '#e9e9f0', { r: [0, ry, 0] }],
];

/** Cartelito colgado de la puerta (abierto/cerrado): sigue a la puerta de cada edificio, esté donde esté. */
export function doorSign(parts, q, color) {
  const d = parts.find((p) => p[0] === 'm' && p[2][0] === 'door'), [x, y, z] = d ? d[1] : [0, 0.14, q.d / 2 + 0.02], tilt = d?.[4]?.r?.[0] || 0, zz = z + 0.15 + tilt * 0.95;
  return [['b', [x, y + 0.86, zz], [0.46, 0.25, 0.03], WH], ['b', [x, y + 0.86, zz + 0.02], [0.34, 0.06, 0.02], color], ['b', [x, y + 1.05, zz - 0.01], [0.02, 0.16, 0.015], W2]];
}
/** Convierte las piezas de un edificio en su versión cerrada y desvencijada */
export function neglect(parts, q) {
  const fz = q.d / 2;
  const out = [];
  const boards = [];
  for (const pt of parts) {
    const [k, p, sz, col, o = {}] = pt;
    if (o.win) {
      out.push([k, p, sz, DARK_GLASS, { r: o.r }]);
      if (k === 'b' && sz[2] <= 0.1 && p[2] > 0) boards.push(['b', [p[0], p[1], p[2] + 0.06], [sz[0] + 0.2, 0.08, 0.05], W2, { r: [0, 0, 0.45] }], ['b', [p[0], p[1], p[2] + 0.07], [sz[0] + 0.2, 0.08, 0.05], '#a8764c', { r: [0, 0, -0.45] }]);
    } else if (k === 'm' && sz[0] === 'flowerbox') out.push([k, p, [...sz, 1], '#d8cfc0', o]);
    else if (k === 'm' && sz[0] === 'vine') out.push([k, p, [...sz, 1], '#e8dcc8', o]);
    else if (k === 'm' && sz[0] === 'window') out.push([k, p, sz, '#b8aa98', o]);
    else if (o.lamp) out.push([k, p, sz, '#6a6a72']);
    else if (k !== 'm' && col === '#6aa85a') out.push([k, p, sz, DRY_PLANT, o]);
    else if (FLOWER_COLORS.has(col) && k === 'o') out.push([k, p, sz, DRY_FLOWER, o]);
    else if (k === 'k' && sz[0] === 0.7 && o.seg === 8) out.push([k, [p[0], 1.0, p[2]], [0.1, 1.5], '#a99a8a', { seg: 6 }]); // sombrillas cerradas
    else out.push(pt);
  }
  // cartel de «cerrado» colgado, telarañas y una macetita seca junto a la puerta
  out.push(...boards,
    ...doorSign(parts, q, '#c9443a'),
    ...web(-q.w / 2 + 0.35, 2.0, fz + 0.12, 0.5), ...web(q.w / 2 - 0.3, 0.9, fz + 0.62, 0.3, 1),
    ['c', [-q.w / 2 + 0.2, 0.15, fz + 0.9], [0.17, 0.3, 0.13], '#b86a55'], ['b', [-q.w / 2 + 0.2, 0.42, fz + 0.9], [0.04, 0.3, 0.04], DRY_PLANT, { r: [0, 0, 0.35] }], ['o', [-q.w / 2 + 0.3, 0.6, fz + 0.9], [0.06], '#8a7a62']);
  return out;
}
