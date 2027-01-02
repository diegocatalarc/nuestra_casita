import { partnerUid } from '../../store/gameStore';
import { FOOD, ITEMS, DISHES, FOOD_VALUE, VITALS } from '../constants';
import { canEndDay } from '../daySummary';
import { STAR_ENERGY, cookPlan, nextStars, starsAfter } from '../cookDuo';
import { SALT, salted } from '../nooks';
import { knows, learnData } from '../fogones';
import { serverNow } from '../time';
import { animalStats, canAfford, dishBoost, doubleCookChance, skillLv, buildingAt, bedSpots } from '../logic';
import { me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { pinDone } from '../../store/pinStore';
import { goAndDo } from './base';
import { leaveMount } from './mounts';
import { commit, doAnim, fx, gain, logActivity, myVitals, once, spend, st, toast, vitalsPatch, xpOp } from './core';
import { nota } from './expediente';

// =====================================================================
//  DORMIR · COMER · COCINAR
// =====================================================================
export const bedFoot = (spot, k) => { const th = (spot.rot * Math.PI) / 2; return { x: spot.x + Math.sin(th) * k, z: spot.z + Math.cos(th) * k, th }; };

export function startSleep(spot) {
  if (me.sleeping) return;
  if (me.mount) leaveMount(true);
  const f = bedFoot(spot, 0.55);
  me.path = []; me.pending = null; me.sleeping = true; me.sleepSpot = spot; me.sleepAt = serverNow(); me.dayEnd = canEndDay(st().env.hour);
  me.x = f.x; me.z = f.z; me.rot = f.th;
  me.act = 'sleep'; me.actUntil = Infinity;
  st().set({ sleeping: true }); sfx('sleep');
  const v = myVitals();
  commit([vitalsPatch(v, { sleepSince: serverNow() })]);
  toast(me.dayEnd ? t("🌙 A dormir. Mañana más.") : t("😴 Una siesta rápida: el día sigue."));
}

export function sleepAt(spot) {
  const f = bedFoot(spot, 1.3);
  goAndDo(f.x, f.z, () => startSleep(spot), 1.1);
}

export function goSleep() {
  const s = st();
  const beds = bedSpotsNow();
  if (!beds.length) return toast(t("Necesitáis una cama: la casita tiene una, o colocad una en Decorar 🛏️"));
  const b = beds.sort((a, c) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(c.x - me.x, c.z - me.z))[0];
  sleepAt(b);
}
export const bedSpotsNow = () => { const s = st(); return bedSpots(s.buildings, s.decor); };

export function wake() {
  if (!me.sleeping) return;
  const s = st();
  const v = myVitals();
  const spot = me.sleepSpot;
  me.sleeping = false; me.dayEnd = false; me.act = null; me.actUntil = 0;
  st().set({ sleeping: false });
  if (spot) { const f = bedFoot(spot, 1.5); me.x = f.x; me.z = f.z; }
  commit([vitalsPatch(v, { sleepSince: null })]);
  toast(t("☀️ Te despiertas con {0} % de energía", [Math.round(v.energy)]));
}

/** Si alguien mueve el edificio (o la cama de decoración) donde duermes, la cama se va con él: te acompaña en vez de quedarte en el sitio viejo. */
function followBed() {
  const spot = me.sleepSpot;
  if (!me.sleeping || !spot) return;
  const s = st();
  const now = bedSpots(s.buildings, s.decor).find((b) => b.id === spot.id);
  if (!now || (now.x === spot.x && now.z === spot.z)) return;
  const f = bedFoot(now, 0.55);
  me.sleepSpot = now; me.x = f.x; me.z = f.z; me.rot = f.th;
}

/** Cada segundo mientras se duerme: la cama se mueve con su edificio y, con la energía llena, te levantas (de noche, al cerrar el resumen del día).
 *  El nombre es el que llama App.jsx. */
export const checkSleepTogether = () => {
  followBed();
  if (me.sleeping && !me.dayEnd && serverNow() - me.sleepAt >= VITALS.sleepMinMs && myVitals().energy >= 100) wake();
};

let warnedTired = false, warnedHungry = false;
export function vitalsNotices() {
  const v = myVitals();
  me.tired = v.tired;
  if (v.tired && !warnedTired && !me.sleeping) { warnedTired = true; toast(t("🥱 Estás agotada/o: ve a dormir (Mochila › Dormir)")); }
  if (!v.tired) warnedTired = false;
  if (v.hungry && !warnedHungry) { warnedHungry = true; toast(t("🍽️ Tienes hambre: abre Comer")); }
  if (!v.hungry) warnedHungry = false;
}

export function eatItem(item) {
  const s = st();
  if (me.sleeping) return toast(t("Estás durmiendo 😴"));
  const now = serverNow();
  const uid = s.user.uid;
  const v = myVitals();
  if ((s.couple.inventory?.[item] || 0) < 1) return toast(t("No tenéis de eso"));
  const dish = DISHES[item];
  let food = dish ? dish.food : FOOD_VALUE[item];
  if (!food) return toast(t("Eso no se come"));
  if (v.full > 92) return toast(t("No tienes hambre 😊"));
  const nearTable = Object.values(s.decor).some((d) => d.type === 'table' && Math.hypot(d.x - me.x, d.z - me.z) < 2.6) || !!buildingAt(s.buildings, me.x, me.z);
  if (dish) food = Math.round(food * dishBoost(s.couple));
  if (dish && nearTable) food = Math.round(food * 1.2);
  const stars = dish ? nextStars(s.couple, item) : 1, sa = dish && starsAfter(s.couple, item, stars, -1), salty = dish && salted(s.couple, item), extra = (STAR_ENERGY[stars] || 0) + (salty ? SALT.energy : 0);
  const nv = { energy: Math.min(100, v.energy + (dish?.energy ?? 2) + extra), full: Math.min(100, v.full + food) };
  const ops = [gain(item, -1), vitalsPatch(nv, { lastEatAt: now })];
  if (sa) ops.push({ op: 'patch', data: { [`dishStars.${item}`]: sa } });
  if (salty) ops.push({ op: 'patch', data: { [`dishSalt.${item}`]: salty - 1 } });
  doAnim('eat', 1500);
  commit(ops);
  fx(t("{0} ñam +{1}", [ITEMS[item].emoji, Math.round(food)]) + (extra ? ` ⚡+${extra}` : ''), me.x, me.z);
}

/** Cocinar. `base` 2-3 solo a dúo (ui/CookDuo.jsx). La cosecha ⭐ suma estrellas. Devuelve las del plato, o 0 si no se cocinó. */
/** `hand`: 'good' (gesto de la olla bien hecho: dos estrellas de base y se apunta para la memoria) o 'memory' (de memoria: lo mismo, si de verdad se lo sabe). */
export async function cook(id, base = 1, hand = null) {
  const s = st(), d = DISHES[id], best = s.cookBest, pinch = s.cookSalt, uid = s.user.uid;
  if (!Object.values(s.buildings).some((b) => b.type === 'kitchen')) { toast(t("Necesitáis construir la Cocina")); return 0; }
  if (!canAfford(s.couple.inventory, d.need)) { toast(t("Faltan ingredientes")); return 0; }
  doAnim('harvest', 1200);
  const n = Math.random() < doubleCookChance(s.couple) ? 2 : 1;
  let p;
  // sin clave: se puede cocinar varias veces seguidas. Con lo que hay en el servidor: dos personas no gastan la misma cosecha
  const ok = await once(hand ? 'cook.hand' : null, (c) => {
    if (!canAfford(c.inventory, d.need)) return 'poor';
    p = cookPlan(c, d.need, hand === 'good' || (hand === 'memory' && knows(c, uid, id)) ? 2 : base, best);
    const sa = starsAfter(c, id, p.stars, n), data = Object.fromEntries(Object.entries(p.left).map(([k, v]) => [`premium.${k}`, v]));
    if (sa) data[`dishStars.${id}`] = sa;
    if (hand === 'good') Object.assign(data, learnData(c, uid, id));
    const salt = pinch && c.inventory?.salt >= 1; // una pizca vale para todo lo que salga de la olla
    if (salt) data[`dishSalt.${id}`] = salted(c, id) + n;
    return [...spend(d.need), ...(salt ? [gain('salt', -1)] : []), gain(id, n), xpOp('cook', 4), ...(p.stars >= 2 ? nota(c, 'plato', id) : []), ...(Object.keys(data).length ? [{ op: 'patch', data }] : [])];
  }, { poor: t("Faltan ingredientes") }, { keep: true });
  if (!ok) return 0;
  pinDone('dish', id);
  fx(t("{0} ¡listo!{1}", [d.emoji, p.stars > 1 ? ` ${'⭐'.repeat(p.stars)}` : '']) + (n > 1 ? ' ×2✨' : ''), me.x, me.z);
  toast(p.stars > 1 ? `${d.emoji} ${d.label} ${'⭐'.repeat(p.stars)} · ${t("+{0} ⚡ extra al comerlo", [STAR_ENERGY[p.stars]])}` : `${d.emoji} ${d.label} cocinada`);
  logActivity('cook', d.label);
  return p.stars;
}

// =====================================================================
//  GRANERO: alimentación automática
// =====================================================================
let lastAuto = 0;
export function autoFeedAnimals() {
  const s = st();
  const now = serverNow();
  if (now - lastAuto < 15000 || !s.loaded.animals || !Object.values(s.buildings).some((b) => b.type === 'barn')) return;
  const pu = partnerUid(s);
  if (pu && others[pu]?.online && s.user.uid > pu) return; // solo una persona ejecuta la tarea
  lastAuto = now;
  const inv = { ...s.couple.inventory };
  const ops = [];
  const names = [];
  for (const a of Object.values(s.animals)) {
    if (animalStats(a, now).hunger < 0.7) continue;
    const food = FOOD.find((f) => f !== 'milk' && (inv[f] || 0) > 0);
    if (!food) break;
    inv[food]--;
    ops.push({ op: 'set', col: 'animals', id: a.id, data: { fedAt: now } }, gain(food, -1));
    names.push(a.name);
  }
  if (ops.length) { commit(ops); toast(t("🛖 El granero ha dado de comer a {0}", [names.join(', ')])); }
}

