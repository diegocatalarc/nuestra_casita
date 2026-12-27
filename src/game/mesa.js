// Lo que hay sobre la mesa de trabajo: casillas, bandeja, libro y qué falta para fabricar. Lógica pura.
// Las formas de las recetas están en patterns.js; el sitio en el mundo, en mesaSite.js; el encuadre y los sitios en pantalla, en mesaView.js.
import { ALL_RECIPES, CRAFT, RESOURCES, STATIONS } from './constants';
import { WORK_BY_ID, WORKS, WORK_RECIPES, workOpen, workStatus } from './story/works';
import { CHAPTERS } from './story/chapters';
import { canAfford, jobList, recipeOwned, recipeStatus, stationPlaced } from './logic';
import { SHAPES, amountsFor, gridFor, fitsSize, knowsRecipe, matchGrid, unknownRecipes } from './patterns';

export const PER_BAG = 6;
export const BOOK_TABS = ['basic', 'works', 'adv', 'find'];
/** Todo lo que entra en alguna receta, con los recursos de siempre delante. */
export const INGREDIENTS = [...new Set([...Object.keys(RESOURCES), ...Object.values(ALL_RECIPES).flatMap((r) => Object.keys(r.in))])];

/** Bandeja: los seis recursos básicos siempre, y lo demás que se lleve y sirva para fabricar (o que ya esté en la mesa). */
export const bagItems = (inv, cells = []) => INGREDIENTS.filter((k) => k in RESOURCES || (inv?.[k] || 0) > 0 || cells.includes(k));
export const pagesOf = (list, n) => Math.max(1, Math.ceil(list.length / n));
export const pageOf = (list, page, n) => list.slice(page * n, page * n + n);

/** Unidades que gasta cada casilla: una por pieza, o el reparto de la receta si la forma es buena. */
export const unitsOf = (cells, match) => (match ? amountsFor(match, cells) : cells.map((k) => (k ? 1 : 0)));
const usedOf = (cells, units) => cells.reduce((o, k, i) => { if (k) o[k] = (o[k] || 0) + units[i]; return o; }, {});
/** Lo que queda en la bandeja, descontando lo que hay en la mesa. */
export function leftOf(inv, cells, match) { const u = usedOf(cells, unitsOf(cells, match)); return (k) => Math.max(0, (inv?.[k] || 0) - (u[k] || 0)); }
/** Casillas que no se pueden cubrir con lo que se lleva (se ven en fantasma). */
export function ghostsOf(inv, cells, match) {
  const units = unitsOf(cells, match), rest = {};
  return cells.map((k, i) => { if (!k) return false; rest[k] ??= inv?.[k] || 0; if (rest[k] < units[i]) return true; rest[k] -= units[i]; return false; });
}
/** ¿Se puede poner otra pieza de `k`? Nunca más piezas que unidades se tienen. `at`: la casilla que se va a ocupar. */
export const canPut = (inv, cells, k, at = -1) => cells.filter((x, i) => x === k && i !== at).length < (inv?.[k] || 0);
export const putAt = (cells, i, k) => cells.map((x, j) => (j === i ? k : x));
/** Lleva una pieza de una casilla a otra; si la otra tenía pieza, se cambian. */
export const moveCell = (cells, a, b) => cells.map((x, j) => (j === a ? cells[b] : j === b ? cells[a] : x));

export const lackOf = (inv, id) => Object.entries(ALL_RECIPES[id].in).map(([k, need]) => ({ k, need, have: inv?.[k] || 0, short: need - (inv?.[k] || 0) })).filter((x) => x.short > 0);
/** Qué impide fabricar la receta ahora: null si nada. st = { couple, decor, crafts }. */
export function problemOf(st, id) {
  const r = ALL_RECIPES[id], c = st.couple;
  if (r.work && !workOpen(c?.story, WORK_BY_ID[r.work], CHAPTERS)) return { kind: 'closed' };
  if (recipeOwned(c, r)) return { kind: 'owned' };
  if (!stationPlaced(st.decor, r.station)) return { kind: 'station', station: r.station };
  const s = recipeStatus(c, r);
  if (!s.ok) return { kind: 'locked', why: s.why };
  if (!canAfford(c?.inventory, r.in)) return { kind: 'lack', lack: lackOf(c?.inventory, id) };
  if (jobList(st.crafts).length >= CRAFT.slots) return { kind: 'slots' };
  return null;
}

// ---------- Libro ----------
/** Primero lo que se puede hacer ahora, luego lo que falta, y al final lo que ya se tiene. */
export function sortRecipes(ids, st) {
  const rank = (id) => { const p = problemOf(st, id)?.kind; return !p || p === 'slots' ? 0 : p === 'lack' ? 1 : p === 'owned' ? 3 : 2; };
  return ids.map((id, i) => [id, rank(id), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
}
/** Obras abiertas y sin terminar. */
export const openWorks = (couple) => WORKS.filter((w) => { const s = workStatus(couple, w, CHAPTERS); return s.open && !s.done; });
export const nextWork = (couple) => WORKS.find((w) => !workStatus(couple, w, CHAPTERS).open);
export const workParts = (w) => Object.keys(WORK_RECIPES).filter((id) => WORK_RECIPES[id].work === w.id);
/** Secciones: [{ key, ids }] para las básicas, cada obra, cada estación y lo que falta por descubrir. */
export function bookSections(st, tab) {
  const c = st.couple, known = (id) => knowsRecipe(c, id), all = Object.keys(SHAPES).filter((id) => !ALL_RECIPES[id].work);
  if (tab === 'works') return openWorks(c).map((w) => ({ key: w.id, work: w, ids: workParts(w) }));
  if (tab === 'adv') return Object.keys(STATIONS).filter((s) => s !== 'bench').map((s) => ({ key: s, station: s, ids: sortRecipes(all.filter((id) => ALL_RECIPES[id].station === s && known(id)), st) })).filter((s) => s.ids.length);
  if (tab === 'find') return [{ key: 'find', ids: unknownRecipes(c) }];
  const bench = all.filter((id) => ALL_RECIPES[id].station === 'bench' && known(id));
  return [{ key: 'basic', ids: sortRecipes([...bench.filter((id) => ALL_RECIPES[id].simple), ...bench.filter((id) => !ALL_RECIPES[id].simple)], st) }]; // muebles y ropa antes que los materiales intermedios
}
/** Las secciones repartidas en páginas dobles de `rows` filas por hoja. */
export function bookSpreads(sections, rows) {
  return sections.flatMap((s) => (s.work ? [s] : Array.from({ length: pagesOf(s.ids, rows * 2) }, (_, i) => ({ ...s, ids: pageOf(s.ids, i, rows * 2) })))).map((s) => ({ ...s, left: s.work ? s.ids : s.ids.slice(0, rows), right: s.work ? [] : s.ids.slice(rows) }));
}
/** Sección del libro donde está una receta. */
export const tabOf = (id) => { const r = ALL_RECIPES[id]; return r.work ? 'works' : r.station === 'bench' ? 'basic' : 'adv'; };
/** Lo que cabe en la mochila (2×2) y se puede hacer ahora. */
export const smallNow = (st) => Object.keys(SHAPES).filter((id) => fitsSize(id, 2) && knowsRecipe(st.couple, id) && !problemOf(st, id));
export { gridFor, matchGrid };
