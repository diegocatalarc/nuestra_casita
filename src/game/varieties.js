// Variedades del huerto: salen de cruzar dos cultivos vecinos. Lógica pura y datos; las acciones, en actions/seeds.js.
// No están en CROPS: cada una ES su cultivo madre (`crop`) en la mochila, los pedidos y las recetas. Solo cambian la planta y su efecto.
// Datos, todos opcionales: `crops/<x_z>.vr` = { id, at } · `couple.varSeeds.<id>` = semillas · `couple.varBook.<id>` = { at, by, name? }.
import { CROPS } from './constants';
import { cropInfo } from './logic';
import { t } from '../i18n';

export const VARIETIES = {
  miel: { crop: 'carrot', parents: ['carrot', 'strawberry'], emoji: '🥕', mark: '🍯', star: 0.25, label: t("Zanahoria Miel"), effect: t("Sale ⭐ mucho más a menudo."), hint: t("Una raíz naranja que se endulza al lado de una fruta roja.") },
  farol: { crop: 'tomato', parents: ['tomato', 'pumpkin'], emoji: '🍅', mark: '🏮', more: { tomato: 1 }, label: t("Tomate Farol"), effect: t("Da un tomate más y brilla de noche."), hint: t("Lo que trepa por una caña, junto a lo que alumbra las noches de otoño.") },
  nieve: { crop: 'strawberry', parents: ['strawberry', 'lettuce'], emoji: '🍓', mark: '❄️', winter: true, label: t("Fresa de Nieve"), effect: t("Crece en invierno como en su estación y no se hiela."), hint: t("Una fruta roja que aprende a pasar el invierno de unas hojas verdes.") },
  rosada: { crop: 'lettuce', parents: ['lettuce', 'rose'], emoji: '🥬', mark: '🌸', more: { flower: 1 }, label: t("Lechuga Rosada"), effect: t("Al cosecharla también da una flor."), hint: t("Unas hojas verdes que crecen pegadas a una flor con espinas.") },
};
export const SEEDS_SAVED = 2; // semillas que da guardar una planta o cruzar dos
export const NAME_MAX = 20;

/** Variedad de una parcela, o null. `at` la ata a esta siembra: si alguien siembra encima sin conocer el campo, deja de valer. */
export const varietyOf = (c) => (c?.vr && VARIETIES[c.vr.id] && c.vr.at === c.plantedAt ? c.vr.id : null);
/** Lo elegido en la barra de Plantar: 'vr:<id>' es una variedad; el resto, un cultivo. */
export const pickedVariety = (sel) => (sel?.startsWith?.('vr:') && VARIETIES[sel.slice(3)] ? sel.slice(3) : null);
export const pickedCrop = (sel) => { const v = pickedVariety(sel); return v ? VARIETIES[v].crop : sel; };
export const varSeedCount = (couple, id) => Math.max(0, couple?.varSeeds?.[id] || 0);
export const isKnown = (couple, id) => !!couple?.varBook?.[id];
export const varietyName = (couple, id) => couple?.varBook?.[id]?.name || VARIETIES[id].label;
/** Cómo se llama lo que hay en una parcela. */
export const cropName = (couple, c) => { const v = varietyOf(c); return v ? varietyName(couple, v) : CROPS[c.type].label; };

/** Qué variedad sale de cruzar dos cultivos (en cualquier orden), o null. Una variedad cuenta como su madre. */
export const crossOf = (a, b) => Object.keys(VARIETIES).find((id) => { const [p, q] = VARIETIES[id].parents; return (a === p && b === q) || (a === q && b === p); }) || null;
export const areNeighbors = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) === 1;

/** ¿Por qué no se le puede guardar la semilla? null: se puede · 'empty' · 'young' · 'lost' · 'dry' (nadie la regó mientras crecía). */
export function seedBlock(c, now) {
  if (!c?.type || c.harvested) return 'empty';
  if (cropInfo(c, now).stage !== 4) return 'young';
  if (c.risk && !c.cured) return 'lost'; // maduró con la plaga o la helada sin curar
  return c.waters > 0 ? null : 'dry';
}
/** Vecinas con las que se puede cruzar una planta: [{ c, id, block }]. */
export function crossesFor(crops, c, now) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => crops[`${c.x + dx}_${c.z + dz}`]).filter((n) => n?.type && !n.harvested)
    .map((n) => ({ c: n, id: crossOf(c.type, n.type), block: seedBlock(n, now) })).filter((o) => o.id);
}

// ---------- Planes: qué se escribe según lo que hay en el servidor (los usa `once`) ----------
const inc = (field, by) => ({ op: 'inc', field, by });
const cut = (c, now) => ({ op: 'set', col: 'crops', id: c.id, data: { harvested: true, harvestedAt: now } });
/** ¿Sigue siendo la planta que se veía en pantalla? */
export const samePlant = (c, seen) => !!c && !c.harvested && c.plantedAt === seen.plantedAt;

/** Guardar semilla: la parcela queda cosechada y da dos semillas de lo mismo, con sus restos. */
export const savePlan = (seen, now) => (couple, c) => {
  if (!samePlant(c, seen) || seedBlock(c, now)) return 'done';
  const v = varietyOf(c);
  return [cut(c, now), inc(v ? `varSeeds.${v}` : `seeds.${c.type}`, SEEDS_SAVED), inc('inventory.scraps', 1)];
};
/** Cruzar: se gastan las dos plantas a la vez o ninguna. `docs`: las dos parcelas tal y como están en el servidor. */
export const crossPlan = (seen, uid, now) => (couple, docs) => {
  if (docs.some((c, i) => !samePlant(c, seen[i]) || seedBlock(c, now)) || !areNeighbors(...docs)) return 'done';
  const id = crossOf(docs[0].type, docs[1].type);
  if (!id) return 'done';
  return [...docs.map((c) => cut(c, now)), inc(`varSeeds.${id}`, SEEDS_SAVED), inc('inventory.scraps', 2), ...(isKnown(couple, id) ? [] : [{ op: 'patch', data: { [`varBook.${id}`]: { at: now, by: uid } } }])];
};
/** Nombre elegido: sin espacios de sobra, 20 letras como mucho; vacío o igual al de fábrica, null (el de fábrica se traduce solo). */
export function cleanName(id, name) {
  const n = [...String(name || '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  return n && n !== VARIETIES[id].label ? n : null;
}
