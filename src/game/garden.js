// El huerto como decisión: semillas que cuestan, calidad según los cuidados, plagas y heladas. Funciones puras.
// Lo que se sortea (riesgo, calidad) lo decide quien actúa y se GUARDA en el cultivo: los dos veis lo mismo.
import { CROPS, PRICES } from './constants';
import { cropInfo, rateAt, skillLv, tierOf } from './logic';
import { seasonAt } from './austral';
import { VARIETIES, varietyOf } from './varieties';
import { lovePerk } from './love';
import { landFx, tiresLand } from './soil';

export const SEED_RATIO = 0.36; // la semilla vale alrededor de un tercio de la cosecha
export const SEED_PACK = { n: 10, off: 0.1 };
/** Precio de una semilla (con el descuento del vínculo, si lo hay). Nunca baja de 2 🪙. */
export const seedPrice = (id, couple) => Math.max(2, Math.round((PRICES[id] || 8) * SEED_RATIO * (1 - lovePerk(couple, 'seeds'))));
export const packPrice = (id, couple) => Math.round(seedPrice(id, couple) * SEED_PACK.n * (1 - SEED_PACK.off));
export const seedCount = (couple, id) => Math.max(0, couple?.seeds?.[id] || 0);

export const RISK = { pest: 0.12, frost: 0.35, at: 0.35 }; // `at`: parte del crecimiento en la que aparece el problema
/** ¿Tendrá problemas este cultivo? 'pest' | 'frost' | null. `r`: número al azar en [0, 1). `vr`: variedad, si lo es. */
export function rollRisk(type, season, indoors, couple, r, vr = null) {
  if (indoors) return null;
  const k = Math.max(0, 1 - 0.25 * tierOf(couple, 'guard')) * (1 - lovePerk(couple, 'pests'));
  const frost = season === 3 && !CROPS[type].shade && !CROPS[type].seasons.includes(3) && !VARIETIES[vr]?.winter;
  return r < (frost ? RISK.frost : RISK.pest) * k ? (frost ? 'frost' : 'pest') : null;
}
/** Velocidad de un cultivo donde está plantado y con esa tierra. Hay una variedad para la que el invierno es su estación. */
export function growRate(type, vr, season, buildings, x, z, land) {
  const base = rateAt(type, season, buildings, x, z);
  return (VARIETIES[vr]?.winter && seasonAt(season, x) === 3 ? Math.max(1, base) : base) * (tiresLand(type) ? landFx(land).rate : 1);
}
/** Estado del problema: null (nada todavía o curado) · 'pest' | 'frost' (se puede curar) · 'lost' (maduró sin curar: no da nada). */
export function cropTrouble(c, now) {
  if (!c?.risk || c.cured || c.harvested || !c.wateredAt) return null;
  const { p } = cropInfo(c, now);
  return p < RISK.at ? null : p >= 1 ? 'lost' : c.risk;
}

export const PREMIUM = 0.5; // una cosecha ⭐ se vende un 50 % más cara
const fxOf = (c) => landFx(tiresLand(c?.type) ? c.land : undefined);
/** Probabilidad de cosecha ⭐: regar durante el crecimiento, la habilidad de cultivo, estar los dos en el huerto, cómo está la tierra y la variedad. */
export function premiumChance(couple, crop, together) {
  const p = baseChance(couple, crop, together), k = VARIETIES[varietyOf(crop)]?.star;
  return k ? Math.max(p, Math.min(0.95, p + k)) : p;
}
const baseChance = (couple, crop, together) => (0.05 + 0.1 * Math.min(3, crop?.waters || 0) + 0.02 * (skillLv(couple, 'farm') - 1) + (together ? lovePerk(couple, 'harvest') : 0)) * fxOf(crop).starK + fxOf(crop).star;
/** Probabilidad de una unidad de más por la tierra rica (se suma a la de siempre). */
export const extraChance = (crop) => fxOf(crop).extra;
/** Unidades ⭐ que quedan de un producto (nunca más de las que hay en la mochila). */
export const premiumCount = (couple, id) => Math.min(Math.max(0, couple?.premium?.[id] || 0), Math.max(0, couple?.inventory?.[id] || 0));
