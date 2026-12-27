// Renombre del Valle: lo que el pueblo ha llegado a apreciar a la casita. Es de todas las personas que viven en ella, nunca baja y sube un nivel.
// Se gana con capítulos de la historia, obras y proyectos del pueblo, pedidos y festivales.
// Se apoya en `couple.heartsTotal`, que ya existía y nunca baja: las partidas de antes conservan su nivel y sus ventajas.
import { t } from '../i18n';

export const LOVE_LEVELS = [
  { at: 0, name: t("Primeros pasos"), gift: t("El valle empieza a aprenderse vuestro nombre") },
  { at: 60, name: t("Caras conocidas"), gift: t("Cosechar en compañía: +15 % de cosechas ⭐"), perk: { harvest: 0.15 }, scene: 'love.2' },
  { at: 150, name: t("Hogar"), gift: t("Los vecinos ya se saben el camino hasta vuestra puerta") },
  { at: 300, name: t("A compás"), gift: t("Gesto nuevo para hacer con alguien: dar vueltas"), duo: 'spin' },
  { at: 500, name: t("Buena vecindad"), gift: t("Semillas un 15 % más baratas"), perk: { seeds: 0.15 }, scene: 'love.5' },
  { at: 800, name: t("Manos compartidas"), gift: t("Trabajar en compañía cansa la mitad"), perk: { energy: 0.5 } },
  { at: 1200, name: t("Sin palabras"), gift: t("Gesto nuevo para hacer con alguien: frente con frente"), duo: 'brow' },
  { at: 1700, name: t("Raíces"), gift: t("Un 30 % menos de plagas y heladas"), perk: { pests: 0.3 }, scene: 'love.8' },
  { at: 2400, name: t("Palabra dada"), gift: t("Vendéis todo un 5 % más caro"), perk: { sales: 0.05 } },
  { at: 3200, name: t("Parte del Valle"), gift: t("El último papel del Negociado… por ahora"), scene: 'love.10' },
];
/** Renombre que da cada cosa (los capítulos, las obras y los premios de festival llevan el suyo en sus datos). Cuentas en docs/decisiones.md. */
export const RENOWN = { order: 6, ordersDay: 12, week: 30, project: 40, work: 6 };
/** Renombre de una obra del Valle: el de su capítulo más un fijo por montarla. */
export const workRenown = (w) => w.reward.hearts + RENOWN.work;
/** Nivel de renombre (1–10) según lo acumulado. */
export const loveLevel = (total = 0) => LOVE_LEVELS.reduce((n, l, i) => (total >= l.at ? i + 1 : n), 1);
export const coupleLevel = (couple) => loveLevel(couple?.heartsTotal || 0);
/** Progreso hacia el siguiente nivel: { level, name, have, need, p }; `need` es null en el último. */
export function loveProgress(total = 0) {
  const level = loveLevel(total), lo = LOVE_LEVELS[level - 1].at, next = LOVE_LEVELS[level];
  return { level, name: LOVE_LEVELS[level - 1].name, have: total, need: next ? next.at : null, p: next ? (total - lo) / (next.at - lo) : 1 };
}
/** Ventaja acumulada de un tipo ('harvest', 'seeds', 'energy', 'pests', 'sales'); 0 si aún no se tiene. */
export const lovePerk = (couple, id) => LOVE_LEVELS.slice(0, coupleLevel(couple)).reduce((a, l) => a + (l.perk?.[id] || 0), 0);
/** Nivel que hace falta para un gesto de dos (1 = desde el principio). */
export const duoLevel = (kind) => 1 + Math.max(0, LOVE_LEVELS.findIndex((l) => l.duo === kind));
export const TEAM_RANGE = 6; // casillas a las que se considera que trabajáis en compañía
export const FAMILY_LEVEL = 3;
/** Premios que antes eran corazones y no son renombre (explorar, cuidar, metas de la semana): monedas. */
export const asCoins = (hearts = 0) => hearts * 5;
/** Premio de una meta semanal. */
export const goalPrize = (g) => ({ coins: asCoins(g.reward), text: `${asCoins(g.reward)} 🪙` });
