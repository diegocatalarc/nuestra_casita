import { dayUTC } from '../logic';
import { serverNow } from '../time';
import { miniReward, MINIGAMES } from '../minigames';
import { ITEMS } from '../constants';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { coinOp, commit, fx, heartOps, logActivity, st, toast } from './core';
import { loot } from './explore';

// =====================================================================
//  MINIJUEGOS (Godot)
// =====================================================================
/** Partidas de hoy de una persona ('duo' = las que jugáis juntos). */
export const miniPlays = (couple, uid, now) => couple?.minigames?.plays?.[dayUTC(now)]?.[uid] || 0;
export const miniBest = (couple, id) => couple?.minigames?.best?.[id] || null;

/** Resultado que manda el minijuego al terminar una partida. */
export function finishMinigame(id, score) {
  const s = st(), now = serverNow(), uid = s.user.uid;
  const g = MINIGAMES.find((x) => x.id === id);
  if (!g) return null;
  const best = miniBest(s.couple, id);
  const who = g.duo ? 'duo' : uid, names = s.couple.players || {};
  const r = miniReward(score, miniPlays(s.couple, who, now), best?.score, g);
  const ops = [{ op: 'inc', field: `minigames.plays.${dayUTC(now)}.${who}`, by: 1 }];
  if (r.coins) ops.push(coinOp(r.coins));
  if (r.items) ops.push(...loot(r.item, r.items));
  if (r.record) ops.push({ op: 'patch', data: { [`minigames.best.${id}`]: { score: r.score, by: uid, name: g.duo ? '💞' : names[uid]?.name || '', at: now } } });
  ops.push(...heartOps(r.hearts));
  commit(ops);
  if (r.record && r.score > 0) logActivity('minigame', t("{0} ¡Récord en {1}: {2}!", [g.emoji, g.label, r.score]));
  sfx(r.record ? 'love' : 'harvest');
  const parts = [];
  if (r.coins) parts.push(`+${r.coins} 🪙`);
  if (r.items) parts.push(`+${r.items} ${ITEMS[r.item].emoji}`);
  if (r.hearts) parts.push(`+${r.hearts} 💗`);
  if (parts.length) fx(parts.join(' '), me.x, me.z);
  toast(r.record ? t("🏆 ¡Nuevo récord de la pareja: {0}! {1}", [r.score, parts.join(' ')])
    : r.paid ? t("{0} {1} puntos: {2}", [g.emoji, r.score, parts.join(' ') || '—'])
      : t("{0} {1} puntos (los premios de hoy ya están cobrados)", [g.emoji, r.score]));
  return r;
}
