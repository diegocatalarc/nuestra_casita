import { WORK_BY_ID, workStatus, UNSKIPPABLE } from '../story/works';
import { CHAPTERS } from '../story/chapters';
import { chapterStatus, currentChapter } from '../story/engine';
import { serverNow } from '../time';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { coinOp, doAnim, fx, heartOps, logActivity, once, spend, st, statOp, taken, toast, xpOp } from './core';

// =====================================================================
//  OBRAS DEL VALLE (crafteo ligado a la historia)
// =====================================================================
export const WORK_TOGETHER_HEARTS = 6;

/** Monta la obra con las piezas del inventario. Si su capítulo es el actual, cuenta como un paso pendiente. */
export async function assembleWork(id) {
  const s = st(), w = WORK_BY_ID[id];
  if (!w) return;
  const ws = workStatus(s.couple, w, CHAPTERS);
  if (!ws.open) return toast(t("🔒 Esta obra se abre más adelante en la historia"));
  if (ws.done) return;
  if (!ws.ready) return toast(t("Faltan piezas: fabricadlas en el Taller"));
  const uid = s.user.uid, now = serverNow();
  let together, hearts, stepMsg;
  const ok = await once(`works.${id}`, (c) => {
    const cur = workStatus(c, w, CHAPTERS);
    if (cur.done) return 'done';
    if (!cur.ready) return 'poor';
    together = cur.together; hearts = together ? w.reward.hearts + WORK_TOGETHER_HEARTS : 0; stepMsg = '';
    const ops = [...spend(w.need), coinOp(w.reward.coins), ...heartOps(hearts), statOp('craft', 1), xpOp('craft', 15),
      { op: 'patch', data: { [`works.${id}.done`]: true, [`works.${id}.at`]: now, [`works.${id}.by`]: uid } }];
    // paso del capítulo: el primero pendiente que no sea de estar juntos, atardecer o charla
    const ch = currentChapter({ couple: c });
    if (ch && ch.id === w.chapter && c.story) {
      const step = chapterStatus({ couple: c }, ch).steps.find((x) => !x.done && !UNSKIPPABLE.includes(x.step.cond?.type));
      if (step) { ops.push({ op: 'patch', data: { [`story.steps.${ch.id}.${step.step.id}`]: { done: true, at: now, by: uid, work: id } } }); stepMsg = t(" 📜 ¡Cuenta como un paso del capítulo!"); }
    }
    return ops;
  }, { ...taken(), poor: t("Faltan piezas: fabricadlas en el Taller") });
  if (!ok) return;
  logActivity('story', t("{0} Obra terminada: {1}", [w.emoji, w.label]));
  sfx('love'); doAnim('build', 1400);
  fx(`${w.emoji} +${w.reward.coins} 🪙${hearts ? ` +${hearts} 💗` : ''}`, me.x, me.z);
  toast(t("{0} ¡«{1}» terminada! +{2} 🪙{3}", [w.emoji, w.label, w.reward.coins, hearts ? ` +${hearts} 💗` : '']) + (together ? t(" 👫 Hecha a cuatro manos.") : '') + stepMsg);
}
