// Minijuegos hechos con Godot (carpeta godot/, exportados a public/minijuegos/). Datos y reglas puras.
import { t } from '../i18n';

export const MINIGAMES = [
  { id: 'carrera', emoji: '🥕', label: t("Carrera del burro"), desc: t("60 segundos por el camino del valle recogiendo zanahorias, con 3 corazones. La pista de hoy es la misma para toda la casita: ¿hasta dónde llegas?"), loot: { item: 'carrot', every: 5, max: 4 } },
  { id: 'remo', emoji: '🚣', label: t("Remar juntos"), desc: t("Un bote y un remo para cada uno. Remad a la vez para ir recto y rápido, y turnaos para girar hacia las flores."), duo: true, loot: { item: 'flower', every: 8, max: 5 } },
];
export const MINI = { rewardedPerDay: 3, coinsPerPoint: 2, maxCoins: 60 };

/** Premio de una partida (g = minijuego): monedas y objetos solo en las primeras partidas del día; el récord siempre cuenta. */
export function miniReward(score, playsToday, best, g = MINIGAMES[0]) {
  const s = Math.max(0, Math.min(500, Math.floor(Number(score) || 0)));
  const paid = playsToday < MINI.rewardedPerDay;
  const record = s > (best || 0);
  return {
    score: s, paid, record,
    coins: paid ? Math.min(MINI.maxCoins, s * MINI.coinsPerPoint) : 0,
    item: g.loot.item, items: paid ? Math.min(g.loot.max, Math.floor(s / g.loot.every)) : 0,
  };
}

/** URL del minijuego (misma semilla para toda la casita el mismo día). */
export function miniUrl(id, { seed, day, lang, mount, best, more = {}, extra = '' }) {
  const base = (import.meta.env?.BASE_URL || '/') + 'minijuegos/index.html';
  const q = new URLSearchParams({ game: id, seed: `${seed}-${day}`, lang, mount, best: String(best || 0), ...more });
  return `${base}?${q}${extra}`;
}

