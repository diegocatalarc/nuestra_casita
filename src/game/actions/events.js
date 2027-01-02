import { partnerUid } from '../../store/gameStore';
import { CROPS, ITEMS, FESTIVAL_TIERS, WISH, lockKey } from '../constants';
import { serverNow } from '../time';
import { eventsFor, visitorGift, meteorActive, ownsCosmetic } from '../logic';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { coinOp, commit, doAnim, fx, gain, logActivity, once, heartOps, st, taken, toast } from './core';

// =====================================================================
//  EVENTOS: festivales, visitante y lluvia de estrellas
// =====================================================================
export const todayEvents = () => { const s = st(); return eventsFor(s.couple.seed, serverNow(), s.env.season); };

/** Guarda el resultado de un intento del minijuego (cuenta el mejor de cada persona). */
export function submitFestivalScore(score) {
  const s = st(), uid = s.user.uid, ev = todayEvents();
  const cur = s.couple.events?.[ev.day] || {};
  const ops = [{ op: 'inc', field: `events.${ev.day}.tries.${uid}`, by: 1 }];
  if (score > (cur.score?.[uid] || 0)) ops.push({ op: 'patch', data: { [`events.${ev.day}.score.${uid}`]: score } });
  commit(ops);
  logActivity('festival', ev.festival?.name || '');
}

export const festivalTotal = (couple, day) => Object.values(couple.events?.[day]?.score || {}).reduce((a, b) => a + b, 0);

/** Reclama todos los premios alcanzados que aún no hayas cobrado. */
export async function claimFestival() {
  const s = st(), uid = s.user.uid, ev = todayEvents();
  if (!ev.festival) return;
  let coins, renown, extra;
  const ok = await once('festival', (c) => {
    const cur = c.events?.[ev.day] || {}, got = cur.claimed?.[uid] || 0;
    const reached = FESTIVAL_TIERS.filter((tr) => festivalTotal(c, ev.day) >= tr.score).length;
    if (reached <= got) return 'done';
    const ops = [{ op: 'patch', data: { [`events.${ev.day}.claimed.${uid}`]: reached } }];
    coins = 0; renown = 0; extra = '';
    for (let i = got; i < reached; i++) {
      const tr = FESTIVAL_TIERS[i];
      coins += tr.coins; renown += tr.hearts;
      if (tr.prize) {
        const key = ev.festival.prize;
        if (!ownsCosmetic(c, key)) { ops.push({ op: 'patch', data: { [`unlocks.${lockKey(key)}`]: true } }); extra = t(" ¡y una prenda de festival para el Vestidor! 👗"); }
        else coins += 150;
      }
    }
    return [...ops, coinOp(coins), ...heartOps(renown)];
  }, { done: t("Aún no hay premios nuevos") });
  if (!ok) return;
  sfx('love');
  fx(`+${coins} 🪙 +${renown} 🌟`, me.x, me.z);
  toast(t("🎉 Premios del festival: +{0} 🪙 +{1} 🌟", [coins, renown]) + extra);
}

export async function claimVisitorGift() {
  const s = st(), uid = s.user.uid, ev = todayEvents();
  if (!ev.visitor || s.couple.events?.[ev.day]?.gift) return;
  const g = visitorGift(s.couple.seed, ev.day);
  let msg;
  const ok = await once('visitor', (c) => {
    if (c.events?.[ev.day]?.gift) return 'done';
    const mark = { op: 'patch', data: { [`events.${ev.day}.gift`]: uid } };
    if (g.kind === 'item') { msg = `+${g.n} ${ITEMS[g.item].emoji}`; return [mark, gain(g.item, g.n)]; }
    if (g.kind !== 'coins' && !c.unlocks?.[`crop_${g.crop}`]) { msg = t("¡semillas de {0}!", [CROPS[g.crop].label]); return [mark, { op: 'patch', data: { [`unlocks.crop_${g.crop}`]: true } }]; }
    msg = `+${g.coins} 🪙`; return [mark, coinOp(g.coins)];
  }, taken());
  if (!ok) return;
  logActivity('visitor', ev.visitor.name);
  sfx('love');
  toast(t("🎁 {0} os regala: {1}", [ev.visitor.name, msg]));
}

/** Pide un deseo a una estrella fugaz: trae unas monedas; si dos personas lo piden con pocos minutos de diferencia, más. */
export async function makeWish() {
  const s = st(), uid = s.user.uid, ev = todayEvents();
  if (!meteorActive(ev, s.env.hour)) return toast(t("Solo se ven estrellas fugaces de noche"));
  const now = serverNow(), pu = partnerUid(s);
  let together;
  const ok = await once('wish', (c) => {
    const cur = c.events?.[ev.day] || {};
    if (cur.wish?.[uid]) return 'done';
    together = pu && cur.wish?.[pu] && now - cur.wish[pu] < WISH.windowMs && !cur.wishBonus;
    return [{ op: 'patch', data: { [`events.${ev.day}.wish.${uid}`]: now, ...(together ? { [`events.${ev.day}.wishBonus`]: true } : {}) } }, coinOp(WISH.coins + (together ? WISH.bonus : 0))];
  }, { done: t("Ya has pedido tu deseo esta noche ✨") }, { keep: true });
  if (!ok) return;
  sfx('love'); doAnim('love', 1800);
  fx(`🌠 +${WISH.coins + (together ? WISH.bonus : 0)} 🪙`, me.x, me.z);
  toast(together ? t("🌠 ¡Dos deseos casi a la vez! +{0} 🪙", [WISH.coins + WISH.bonus]) : t("🌠 Deseo pedido: +{0} 🪙", [WISH.coins]));
}


