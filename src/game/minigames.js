// Minijuegos hechos con Godot (carpeta godot/, exportados a public/minijuegos/). Datos y reglas puras.
import { AVATAR_OPTS } from './constants';
import { t } from '../i18n';

export const MINIGAMES = [
  { id: 'carrera', emoji: '🥕', label: t("Carrera del burro"), desc: t("60 segundos por el camino del valle recogiendo zanahorias. Hoy la pista es la misma para los dos: ¿quién recoge más?"), loot: { item: 'carrot', every: 5, max: 4 } },
  { id: 'remo', emoji: '🚣', label: t("Remar juntos"), desc: t("Un bote y un remo para cada uno. Remad a la vez para ir recto y rápido, y turnaos para girar hacia las flores."), duo: true, hearts: 3, loot: { item: 'flower', every: 8, max: 5 } },
];
export const MINI = { rewardedPerDay: 3, coinsPerPoint: 2, maxCoins: 60, recordHearts: 3 };

/** Premio de una partida (g = minijuego): monedas y objetos solo en las primeras partidas del día; el récord siempre cuenta. */
export function miniReward(score, playsToday, best, g = MINIGAMES[0]) {
  const s = Math.max(0, Math.min(500, Math.floor(Number(score) || 0)));
  const paid = playsToday < MINI.rewardedPerDay;
  const record = s > (best || 0);
  return {
    score: s, paid, record,
    coins: paid ? Math.min(MINI.maxCoins, s * MINI.coinsPerPoint) : 0,
    item: g.loot.item, items: paid ? Math.min(g.loot.max, Math.floor(s / g.loot.every)) : 0,
    hearts: (record && s > 0 && g.duo ? MINI.recordHearts : 0) + (paid && s > 0 ? g.hearts || 0 : 0),
  };
}

/** URL del minijuego (misma semilla para la pareja el mismo día). */
export function miniUrl(id, { seed, day, lang, mount, best, more = {}, extra = '' }) {
  const base = (import.meta.env?.BASE_URL || '/') + 'minijuegos/index.html';
  const q = new URLSearchParams({ game: id, seed: `${seed}-${day}`, lang, mount, best: String(best || 0), ...more });
  return `${base}?${q}${extra}`;
}

/** Colores de un personaje para el minijuego: piel, pelo y ropa (hex sin #). */
export const miniLook = (avatar) => {
  const a = avatar || {}, pick = (list, i) => (list[i || 0] || list[0]).slice(1);
  return [pick(AVATAR_OPTS.skin, a.skin), pick(AVATAR_OPTS.hairColor, a.hairColor), pick(AVATAR_OPTS.top, a.top)].join(',');
};
