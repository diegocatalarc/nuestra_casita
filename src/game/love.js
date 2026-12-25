// El vínculo: los corazones solo miden cariño. Se ganan con cosas de los dos, no se gastan y suben un nivel de pareja.
// Se apoya en `couple.heartsTotal`, que ya existía y nunca baja: las partidas de antes conservan todo su cariño.
import { t } from '../i18n';

export const LOVE_LEVELS = [
  { at: 0, name: t("Primeros pasos"), gift: t("Abrazos, besos, bailes y paseos de la mano") },
  { at: 60, name: t("Cómplices"), gift: t("Cosechar cerca el uno del otro: +15 % de cosechas ⭐"), perk: { harvest: 0.15 }, scene: 'love.2' },
  { at: 150, name: t("Hogar"), gift: t("Podéis formar una familia") },
  { at: 300, name: t("A compás"), gift: t("Gesto nuevo: dar vueltas de la mano"), duo: 'spin' },
  { at: 500, name: t("Equipo"), gift: t("Semillas un 15 % más baratas"), perk: { seeds: 0.15 }, scene: 'love.5' },
  { at: 800, name: t("Manos compartidas"), gift: t("Trabajar cerca el uno del otro cansa la mitad"), perk: { energy: 0.5 } },
  { at: 1200, name: t("Sin palabras"), gift: t("Gesto nuevo: frente con frente"), duo: 'brow' },
  { at: 1700, name: t("Raíces"), gift: t("Un 30 % menos de plagas y heladas"), perk: { pests: 0.3 }, scene: 'love.8' },
  { at: 2400, name: t("Promesa"), gift: t("Vendéis todo un 5 % más caro"), perk: { sales: 0.05 } },
  { at: 3200, name: t("Para siempre"), gift: t("Vuestra última escena… por ahora"), scene: 'love.10' },
];
/** Nivel de pareja (1–10) según el cariño acumulado. */
export const loveLevel = (total = 0) => LOVE_LEVELS.reduce((n, l, i) => (total >= l.at ? i + 1 : n), 1);
export const coupleLevel = (couple) => loveLevel(couple?.heartsTotal || 0);
/** Progreso hacia el siguiente nivel: { level, name, have, need, p }; `need` es null en el último. */
export function loveProgress(total = 0) {
  const level = loveLevel(total), lo = LOVE_LEVELS[level - 1].at, next = LOVE_LEVELS[level];
  return { level, name: LOVE_LEVELS[level - 1].name, have: total, need: next ? next.at : null, p: next ? (total - lo) / (next.at - lo) : 1 };
}
/** Ventaja acumulada de un tipo ('harvest', 'seeds', 'energy', 'pests', 'sales'); 0 si aún no se tiene. */
export const lovePerk = (couple, id) => LOVE_LEVELS.slice(0, coupleLevel(couple)).reduce((a, l) => a + (l.perk?.[id] || 0), 0);
/** Nivel que hace falta para un gesto de pareja (1 = desde el principio). */
export const duoLevel = (kind) => 1 + Math.max(0, LOVE_LEVELS.findIndex((l) => l.duo === kind));
export const TEAM_RANGE = 6; // casillas a las que se considera que trabajáis juntos
export const FAMILY_LEVEL = 3;
/** Los premios de lo que se hace a solas (explorar, concursos, metas del huerto) son monedas, no cariño. */
export const asCoins = (hearts = 0) => hearts * 5;
/** Metas semanales que son cosa de los dos: dan corazones. Las demás dan monedas. */
export const LOVE_METRICS = ['quest', 'memory', 'hug', 'sleepTogether', 'date', 'gift', 'letter'];
export const goalPrize = (g) => (LOVE_METRICS.includes(g.metric) ? { hearts: g.reward, coins: 0, text: `${g.reward} 💗` } : { hearts: 0, coins: asCoins(g.reward), text: `${asCoins(g.reward)} 🪙` });
