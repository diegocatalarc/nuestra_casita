import { serverNow } from '../time';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { townOf, withTown } from '../townLayout';
import { FRONT, PRIZE, SEASONS, SPOT, fullKeys, isOpen, needsNew, nota as plan, prizePlan, renewPlan, seasonAt, stampPlan } from '../expediente';
import { buildingAt } from '../logic';
import { goAndDo } from './base';
import { doAnim, fx, logActivity, once, st, toast } from './core';

// =====================================================================
//  EL EXPEDIENTE DE ESTACIÓN (tablón y mesa junto al Ayuntamiento; game/expediente.js)
// =====================================================================
/** Lo que añade al expediente la acción que se está guardando: `...nota(couple, 'pez', 'trout')` dentro de sus operaciones. */
export const nota = (couple, tipo, id, n) => plan(couple, serverNow(), tipo, id, n);

export function openExpediente() {
  const town = townOf(st()), desk = withTown(town, 'hall', SPOT), front = withTown(town, 'hall', FRONT);
  const open = () => { if (!me.boat) me.rot = Math.atan2(desk.x - me.x, desk.z - me.z); st().set({ panel: 'expediente' }); };
  if (buildingAt(st().buildings, Math.floor(front.x), Math.floor(front.z))) return open(); // una partida antigua puede tener algo construido delante: se abre desde donde se esté
  return goAndDo(front.x, front.z, open, front.reach);
}

const few = () => ({ done: t("🤝 Ya está hecho: se te han adelantado."), few: t("Todavía falta algo para eso") });
export async function stampSheet(k, key) {
  if (!await once(`exp.${k}.${key}`, stampPlan(k, key, serverNow()), few())) return false;
  sfx('build');
  return true;
}
export async function takePrize(k, prize) {
  const first = !st().couple.expediente?.[k]?.bola;
  if (!await once(`exp.${k}.${prize}`, prizePlan(k, prize, serverNow()), few())) return false;
  sfx('harvest'); doAnim('cheer', 1600); fx(`+${PRIZE[prize].coins} 🪙`, me.x, me.z);
  if (prize === 's6') logActivity('story', t("Expediente cerrado: {0}", [SEASONS[k].name]));
  else if (first) logActivity('story', t("Bola de estación: {0}", [SEASONS[k].name]));
  return true;
}

let seen = null, who = null, asked = 0;
/** Cada segundo (App.jsx): estrena la hoja de un expediente ya cerrado cuando vuelve su estación y avisa de un encargo recién cumplido. */
export function expedienteTick() {
  const s = st(), now = serverNow();
  if (!s.couple || !isOpen(s.couple)) { seen = null; return; }
  const k = seasonAt(s.couple, now);
  // sin conexión se espera: guardar la hoja en blanco para después borraría lo que la otra persona haya hecho mientras tanto
  if (needsNew(s.couple, k, now) && now - asked > 30000 && globalThis.navigator?.onLine !== false) { asked = now; once('exp.renew', renewPlan(k, now)); }
  const full = fullKeys(s.couple, now);
  if (!seen || who !== s.coupleId) { seen = new Set(full); who = s.coupleId; return; } // al entrar no se avisa de lo que ya estaba
  const fresh = full.filter((q) => !seen.has(q));
  if (!fresh.length) return;
  if (s.panel === 'expediente') { fresh.forEach((q) => seen.add(q)); return; }
  if (s.panel || s.play || s.photoMode || Date.now() - (s.toastMsg?.id || 0) < 3900) return; // al volver al juego, y sin pisar el aviso de la propia acción
  fresh.forEach((q) => seen.add(q));
  toast(t("📮 Encargo listo: pásate por el Ayuntamiento"));
}
