import { CROPS, DISHES } from '../constants';
import { dayUTC, vitals } from '../logic';
import { serverNow } from '../time';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { BREAD, breadPlan, cafePay, dishOfDay, dishPlan, nextShopStars, seedDayPrice, seedOfDay, seedPlan, shopOpen } from '../town';
import { doAnim, fx, logActivity, myVitals, once, st, toast, vitalsPatch } from './core';

// =====================================================================
//  EL PUEBLO: panadería, tienda y café (abren al terminar su obra)
// =====================================================================
const today = () => dayUTC(serverNow());

export async function eatBread() {
  const s = st(), uid = s.user.uid;
  if (!shopOpen(s.couple, 'bakery') || me.sleeping) return false;
  if (myVitals().energy > 95) { toast(t("Ya tienes toda la energía. El pan te espera.")); return false; }
  const eat = (c) => { const v = vitals(c.players?.[uid], serverNow()); return vitalsPatch({ ...v, energy: Math.min(100, v.energy + BREAD.energy) }); };
  if (!await once('town.bread', breadPlan(uid, today(), eat), { done: t("Hoy ya has tomado tu pan. Mañana, otro."), poor: t("Para el pan hacen falta {0} huevo y {1} 🪙", [BREAD.cost.egg, BREAD.coins]) })) return false;
  doAnim('eat', 1500); sfx('harvest');
  fx(`🥖 +${BREAD.energy} ⚡`, me.x, me.z);
  return true;
}

export async function buySeedOfDay(n = 1) {
  const s = st(), day = today(), season = s.env.season;
  if (!shopOpen(s.couple, 'store')) return false;
  const id = seedOfDay(s.couple, day, season), price = seedDayPrice(s.couple, id) * n;
  // sin clave: cada toque compra, y el tope del día lo pone el servidor
  if (!await once(null, seedPlan(day, season, n), { done: t("Hoy no quedan más semillas del día."), poor: t("Faltan monedas 🪙") })) return false;
  sfx('pop'); fx(`+${n} ${CROPS[id].emoji} −${price} 🪙`, me.x, me.z);
  return true;
}

export async function sellDishOfDay() {
  const s = st(), day = today();
  if (!shopOpen(s.couple, 'cafe')) return false;
  const id = dishOfDay(s.couple, day);
  let pay = 0;
  const plan = dishPlan(day);
  if (!await once('town.cafe', (c) => { pay = cafePay(id, nextShopStars(c, id)); return plan(c); }, { done: t("El café ya tiene su plato de hoy."), poor: t("No tenéis de eso") })) return false;
  sfx('harvest'); fx(`+${pay} 🪙`, me.x, me.z);
  logActivity('story', t("{0} en el Café del Puente", [DISHES[id].label]));
  return true;
}
