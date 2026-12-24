// Minijuegos hechos con Godot (carpeta godot/, exportados a public/minijuegos/). Datos y reglas puras.
import { t } from '../i18n';

export const MINIGAMES = [
  { id: 'carrera', emoji: '🥕', label: t("Carrera del burro"), desc: t("60 segundos por el camino del valle recogiendo zanahorias. Hoy la pista es la misma para los dos: ¿quién recoge más?") },
];
export const MINI = { rewardedPerDay: 3, coinsPerPoint: 2, maxCoins: 60, recordHearts: 3, carrotEvery: 5, maxCarrots: 4 };

/** Premio de una partida: monedas y zanahorias solo en las primeras partidas del día; el récord siempre cuenta. */
export function miniReward(score, playsToday, best) {
  const s = Math.max(0, Math.min(500, Math.floor(Number(score) || 0)));
  const paid = playsToday < MINI.rewardedPerDay;
  const record = s > (best || 0);
  return {
    score: s, paid, record,
    coins: paid ? Math.min(MINI.maxCoins, s * MINI.coinsPerPoint) : 0,
    carrots: paid ? Math.min(MINI.maxCarrots, Math.floor(s / MINI.carrotEvery)) : 0,
    hearts: record && s > 0 ? MINI.recordHearts : 0,
  };
}

/** URL del minijuego (misma semilla para la pareja el mismo día). */
export function miniUrl(id, { seed, day, lang, mount, best, extra = '' }) {
  const base = (import.meta.env?.BASE_URL || '/') + 'minijuegos/index.html';
  const q = new URLSearchParams({ game: id, seed: `${seed}-${day}`, lang, mount, best: String(best || 0) });
  return `${base}?${q}${extra}`;
}
