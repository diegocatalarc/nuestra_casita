import { serverNow } from '../time';
import { cropInfo, animalStats, childInfo, weekKey } from '../logic';
import { sfx } from '../audio';
import { goalPrize } from '../love';
import { t } from '../../i18n';
import { commit, coinOp, once, st, taken, toast } from './core';

// =====================================================================
//  CARTAS ANTIGUAS · METAS · MIENTRAS NO ESTABAS
// =====================================================================
/** Las cartas que ya se enviaron se pueden seguir leyendo; no se escriben nuevas. */
export function readLetter(id) {
  const s = st(), m = s.mailbox[id];
  if (!m || m.to !== s.user.uid || m.readAt) return;
  commit([{ op: 'set', col: 'mailbox', id, data: { readAt: serverNow() } }]);
}

export function goalProgress(s, g) {
  return s.couple?.stats?.[weekKey(serverNow())]?.[g.metric] || 0;
}
export async function claimGoal(g) {
  const s = st();
  const wk = weekKey(serverNow());
  if (s.couple?.goalsClaimed?.[wk]?.[g.id]) return;
  if (goalProgress(s, g) < g.target) return toast(t("Aún no habéis llegado"));
  const prize = goalPrize(g);
  if (!await once(`goal.${g.id}`, (c) => (c.goalsClaimed?.[wk]?.[g.id] ? 'done' : [{ op: 'patch', data: { [`goalsClaimed.${wk}.${g.id}`]: true } }, coinOp(prize.coins)]), taken())) return;
  toast(t("🎯 Meta cumplida: +{0}", [prize.text]));
  sfx('love');
}

/** Última vez que estuvo aquí esta persona (base del resumen "mientras no estabas") */
export function touchSeen() {
  const s = st();
  if (!s.user || !s.couple?.players?.[s.user.uid]) return;
  commit([{ op: 'patch', data: { [`players.${s.user.uid}.lastSeenAt`]: serverNow() } }]);
}

export function computeAway(prevSeen) {
  const s = st();
  const now = serverNow();
  const uid = s.user.uid;
  const byKind = {};
  for (const a of Object.values(s.activity)) {
    if (a.by === uid || a.at <= prevSeen) continue;
    const k = (byKind[a.kind] ||= { kind: a.kind, count: 0, labels: [] });
    k.count++;
    if (a.label && !k.labels.includes(a.label)) k.labels.push(a.label);
  }
  const events = Object.values(byKind);
  const ready = Object.values(s.crops).filter((c) => cropInfo(c, now).stage === 4).length;
  const hungryAnimals = Object.values(s.animals).filter((a) => animalStats(a, now).hunger > 0.6).length;
  const hungryKids = Object.values(s.children).filter((c) => childInfo(c, now).hunger > 0.6).length;
  const mail = Object.values(s.mailbox).filter((m) => m.to === uid && !m.readAt).length;
  if (!events.length && !ready && !hungryAnimals && !hungryKids && !mail) return null;
  return { since: prevSeen, events, ready, hungryAnimals, hungryKids, mail };
}
