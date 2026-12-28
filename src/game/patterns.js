// Formas de las recetas en la mesa de 3×3 (scene/Mesa.jsx, ui/MesaUI.jsx). Lógica pura.
// Los ingredientes y cantidades mandan en constants.js (`in`): aquí solo está dónde va cada uno. Si una receta gasta más unidades que casillas tiene, se reparten.
import { ALL_RECIPES } from './constants';
import { WORK_BY_ID, workOpen } from './story/works';
import { CHAPTERS } from './story/chapters';

const L = { W: 'wood', S: 'stone', A: 'clay', C: 'cloth', X: 'crystal', F: 'flower', P: 'plank', H: 'thread', R: 'rope', T: 'paint', K: 'fabric', I: 'ingot', G: 'glass', Z: 'slate', E: 'larch', N: 'heather',
  m: 'minnow', s: 'shrimp', o: 'shell8', 4: 'min4', 5: 'min5', c: 'carrot', e: 'egg', f: 'sunflower', t: 'trout', k: 'carp',
  v: 'wp_envelope', w: 'wp_wax', r: 'wp_rope', a: 'wp_fishoil', g: 'wp_glass', q: 'wp_gear', p: 'wp_paper', i: 'wp_wick' };

/** id de receta → filas de arriba abajo, `.` = casilla vacía. No puede haber dos con la misma forma, ni en espejo (tests/mesa.test.js). */
const ROWS = {
  plank: 'W/W/W', brick: 'AA/AS', thread: 'CC', rope: 'C/W', paint: 'FFF',
  d_stool: 'PP', d_shelf: 'P.P/.R./P.P', d_fence: 'PRP', d_picnic: 'PPP/HPH/P.P', d_swing: 'RPR/PRP/.P.', d_cart: 'PPP/PPP/RIR', boat2: 'P.P/PTP/RPR',
  fabric: 'H/H/H', d_rug2: 'KTK', d_curtain: '.R./K.K', d_banner2: 'KK/TT', d_hammock: 'RRR/KKK/.K.', d_plush: 'KH/HK', cape: 'TKT/K.K/.K.',
  ingot: 'SSS/S.S/WWW', d_gate: 'III', d_ironlamp: 'G/I', d_vane: 'I.I/.P.', d_ironbench: 'P.P/III', pick: 'III/IP./.P.', hook: 'H./H./II',
  glass: 'SXS', d_crystal_lamp: 'XX/GG', d_terrarium: 'GGG/FFF/S.S', d_vitrine: 'PGP/G.G/PGP', d_aquarium: 'G.G/msm/GGG', hearts_glasses: 'GIT', pearls: 'H.H/.o.', wings: 'KHK/GHG/.G.', crown: '4G5/I.I',
  s_stool: 'WW/WW', s_fence: 'W.W/WWW', s_shelf: 'WWW/WCW/WWW', s_rug: 'CFC/CFC', s_plush: 'C.C/CFC/.C.', s_lamp: 'XX/SS', s_terrarium: 'X.X/FFF/S.S',
  s_catears: 'C.C/CFC/.F.', s_bunnyears: 'C.C/C.C/F.F', s_heartglasses: 'C.C/X.X', s_slatestove: 'Z.Z/ZEZ/.E.', s_larchbench: 'E.E/NCN/E.E', s_teatable: 'ZZZ/NNN/E.E', s_composter: 'W.W/W.W/WSW',
  r_wp_pipe: 'SAS/SAS', r_wp_seal: 'AFA/.A.', r_wp_garland: 'F.F/.C./F.F', r_wp_peel: 'WWW/.W./.W.', r_wp_starter: 'ce/ec', r_wp_basket: 'CC/WW', r_wp_envelope: 'CFC', r_wp_wax: 'AXA', r_wp_box: 'WWW/v.w/WWW',
  r_wp_rope: 'C/C/C', r_wp_seat: 'WWW/WWW', r_wp_frame: 'WSW/SrS/WSW', r_wp_pigment: '.f./FFF', r_wp_fishoil: 'tk', r_wp_canvas: 'WaW/CCC', r_wp_glass: 'XS/SX', r_wp_gear: 'SAS/.S./SAS', r_wp_coil: 'gCq',
  r_wp_paper: 'FC/CF', r_wp_wick: 'C/e', r_wp_lantern: 'W/p/i',
};

const parse = (rows) => rows.split('/').map((r) => [...r].map((c) => (c === '.' ? null : L[c])));
const keyOf = (rows) => rows.map((r) => r.map((x) => x || '').join(',')).join('/');
/** Recorta filas y columnas vacías: la forma vale en cualquier hueco de la mesa. */
function trim(rows) {
  let r = rows.filter((_, i) => rows.slice(0, i + 1).some((x) => x.some(Boolean)) && rows.slice(i).some((x) => x.some(Boolean)));
  if (!r.length) return [];
  const used = r[0].map((_, c) => r.some((x) => x[c])), a = used.indexOf(true), b = used.lastIndexOf(true);
  r = r.map((x) => x.slice(a, b + 1));
  return r;
}
export const SHAPES = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, parse(r)]));
const BY_KEY = new Map();
for (const [id, rows] of Object.entries(SHAPES)) { const k = trim(rows); BY_KEY.set(keyOf(k), id); BY_KEY.set(keyOf(k.map((r) => [...r].reverse())), id); }
/** Para las pruebas: cuántas formas distintas hay contando espejos una sola vez. */
export const shapeCount = () => new Set(BY_KEY.values()).size;

/** ¿Qué receta forman las casillas (lista de ids o null, por filas)? null si ninguna. */
export function matchGrid(cells, size = 3) {
  const rows = trim(Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => cells[i * size + j] || null)));
  return rows.length ? BY_KEY.get(keyOf(rows)) || null : null;
}
export const fitsSize = (id, size) => !!SHAPES[id] && SHAPES[id].length <= size && SHAPES[id][0].length <= size;
/** La receta colocada en la mesa: casillas por filas, centrada si cabe (con hueco impar, arriba y a la izquierda). */
export function gridFor(id, size = 3) {
  if (!fitsSize(id, size)) return null;
  const s = SHAPES[id], dy = Math.floor((size - s.length) / 2), dx = Math.floor((size - s[0].length) / 2), out = Array(size * size).fill(null);
  s.forEach((r, i) => r.forEach((x, j) => { out[(i + dy) * size + j + dx] = x; }));
  return out;
}
/** Unidades que gasta cada casilla: el total de cada ingrediente, repartido entre las suyas. */
export function amountsFor(id, cells) {
  const need = ALL_RECIPES[id].in, seen = {};
  const count = (k) => cells.filter((x) => x === k).length;
  return cells.map((k) => { if (!k) return 0; const n = count(k), i = (seen[k] = (seen[k] ?? -1) + 1); return Math.floor(need[k] / n) + (i < need[k] % n ? 1 : 0); });
}

// ---------- Recetas conocidas ----------
const BASICS = ['plank', 'brick', 'thread', 'rope', 'paint'];
/** ¿Está en el libro? Las básicas y las piezas de obras abiertas se saben; el resto se descubre probando (couple.recipes). Una partida sin ese campo es anterior a la mesa: las conoce todas. */
export function knowsRecipe(couple, id) {
  const r = ALL_RECIPES[id];
  if (!r) return false;
  if (r.work) return workOpen(couple?.story, WORK_BY_ID[r.work], CHAPTERS);
  return !!r.simple || BASICS.includes(id) || !couple?.recipes || !!couple.recipes[id];
}
/** Las que faltan por descubrir (las de obras cerradas no salen: se abren con la historia). */
export const unknownRecipes = (couple) => Object.keys(SHAPES).filter((id) => !ALL_RECIPES[id].work && !knowsRecipe(couple, id));
/** Pista: qué casillas van llenas, sin decir con qué. */
export const hintFor = (id) => gridFor(id).map(Boolean);
