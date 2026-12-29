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
/** En qué apartado va una receta: 'can' con lo que se lleva, 'near' falta poco, 'more' falta más (o la estación, o el nivel) y 'owned' ya se tiene. */
export function groupOf(st, id) {
  const p = problemOf(st, id);
  if (!p || p.kind === 'slots') return 'can';
  if (p.kind === 'owned') return 'owned';
  if (p.kind !== 'lack') return 'more';
  if (p.lack.some((x) => CIRQUE.includes(x.k)) && !st.couple?.sierra?.lamp) return 'more'; // crece donde todavía no se llega
  const short = p.lack.reduce((n, x) => n + x.short, 0), total = Object.values(ALL_RECIPES[id].in).reduce((x, y) => x + y, 0);
  return short <= 2 || short * 2 <= total ? 'near' : 'more';
}
const CIRQUE = ['larch', 'slate'], GROUPS = ['can', 'near', 'more', 'owned'];
/** Primero lo que se puede hacer ahora, luego lo que falta, y al final lo que ya se tiene. */
export const sortRecipes = (ids, st) => { const g = Object.fromEntries(ids.map((id) => [id, GROUPS.indexOf(groupOf(st, id))])); return ids.map((id, i) => [id, i]).sort((x, y) => g[x[0]] - g[y[0]] || x[1] - y[1]).map((x) => x[0]); };
/** Las líneas de estación van en el libro como una receta más, con `st:` delante; `find` es la que lleva a «Descubrir». */
export const lineOf = (id) => (id.startsWith('st:') ? id.slice(3) : null);
/** Obras abiertas y sin terminar. */
export const openWorks = (couple) => WORKS.filter((w) => { const s = workStatus(couple, w, CHAPTERS); return s.open && !s.done; });
export const nextWork = (couple) => WORKS.find((w) => !workStatus(couple, w, CHAPTERS).open);
export const workParts = (w) => Object.keys(WORK_RECIPES).filter((id) => WORK_RECIPES[id].work === w.id);
/** Secciones: [{ key, ids }]. Básicas, por lo que se puede hacer; obras, una por obra; taller, por estación; y por descubrir, solo lo que se puede probar ya. */
export function bookSections(st, tab) {
  const c = st.couple, known = (id) => knowsRecipe(c, id), all = Object.keys(SHAPES).filter((id) => !ALL_RECIPES[id].work), full = (l) => l.filter((x) => x.ids.length);
  if (tab === 'works') return openWorks(c).map((w) => ({ key: w.id, work: w, ids: workParts(w) }));
  const placed = (x) => stationPlaced(st.decor, x), others = Object.keys(STATIONS).filter((x) => x !== 'bench'), lines = others.filter((x) => !placed(x)).map((x) => `st:${x}`), hidden = unknownRecipes(c);
  if (tab === 'adv') {
    const own = full([...others.filter(placed), ...others.filter((x) => !placed(x))].map((x) => ({ key: x, station: x, ids: sortRecipes(all.filter((id) => ALL_RECIPES[id].station === x && known(id)), st) })));
    return [...own, ...full([{ key: 'go', ids: hidden.some((id) => placed(ALL_RECIPES[id].station)) ? ['st:find'] : [] }, { key: 'stations', ids: lines }])];
  }
  if (tab === 'find') {
    const lacks = (id) => Object.keys(ALL_RECIPES[id].in).filter((k) => !(c?.inventory?.[k] > 0)).length; // delante, las que se pueden probar con lo que se lleva
    return full([{ key: 'find', ids: hidden.filter((id) => placed(ALL_RECIPES[id].station)).map((id, i) => [id, lacks(id), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map((x) => x[0]) },
      { key: 'stations', ids: lines.filter((l) => hidden.some((id) => ALL_RECIPES[id].station === lineOf(l))) }]);
  }
  const bench = all.filter((id) => ALL_RECIPES[id].station === 'bench' && known(id)), list = [...bench.filter((id) => ALL_RECIPES[id].simple), ...bench.filter((id) => !ALL_RECIPES[id].simple)]; // muebles y ropa antes que los materiales intermedios
  return full(GROUPS.map((g) => ({ key: g, ids: list.filter((id) => groupOf(st, id) === g) })));
}
/** Hueco estable: mientras se está en la mesa nada cambia de sitio. Lo nuevo se añade al final de su apartado; el orden se rehace al volver a abrirla. */
export function holdOrder(prev, fresh) {
  if (!prev) return fresh;
  const seen = new Set(prev.flatMap((s) => s.ids)), extra = fresh.map((s) => ({ ...s, ids: s.ids.filter((id) => !seen.has(id)) })).filter((s) => s.ids.length);
  const kept = prev.filter((s) => !s.work || fresh.some((f) => f.key === s.key));
  if (!extra.length && kept.length === prev.length) return prev;
  return [...kept.map((s) => { const e = extra.find((x) => x.key === s.key); return e ? { ...s, ids: [...s.ids, ...e.ids] } : s; }), ...extra.filter((e) => !kept.some((s) => s.key === e.key))];
}
/** Las secciones repartidas en páginas dobles de `rows` filas por hoja. Cada sección empieza hoja; una obra ocupa las dos. `heads`: la sección de cada hoja. */
export function bookSpreads(sections, rows) {
  const out = [];
  let half = null;
  const flush = () => { if (half) out.push(half); half = null; };
  for (const s of sections) {
    if (s.work) { flush(); out.push({ ...s, left: s.ids, right: [], heads: [s] }); continue; }
    for (let i = 0; i < pagesOf(s.ids, rows); i++) {
      const ids = pageOf(s.ids, i, rows);
      if (half) { half = { ...half, right: ids, ids: [...half.left, ...ids], heads: [half.heads[0], s] }; flush(); } else half = { key: `${s.key}${i}`, left: ids, right: [], ids, heads: [s] };
    }
  }
  flush();
  return out;
}
/** Sección del libro donde está una receta. */
export const tabOf = (id) => { const r = ALL_RECIPES[id]; return r.work ? 'works' : r.station === 'bench' ? 'basic' : 'adv'; };
/** Lo que cabe en la mochila (2×2) y se puede hacer ahora. */
export const smallNow = (st) => Object.keys(SHAPES).filter((id) => fitsSize(id, 2) && knowsRecipe(st.couple, id) && !problemOf(st, id));
export { gridFor, matchGrid };
