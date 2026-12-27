import { partnerUid } from '../../store/gameStore';
import { CROPS, UPGRADES, AVATAR_LOCKS, lockKey, PRICES, ITEMS } from '../constants';
import { serverNow } from '../time';
import { canAfford, tierOf, rareCrop, dayUTC, demandItem, dailyOrders, ownsCosmetic, weeklyStatus, weekIdx, DAILY_BONUS } from '../logic';
import { saleTotal, orderTier, nextStreak, streakBonus, upkeepPerDay, upkeepDue, STALL, stallYield, INVEST, investFactor } from '../market';
import { PREMIUM, packPrice, premiumCount, SEED_PACK } from '../garden';
import { chapterOf } from '../unlocks';
import { coupleLevel, LOVE_LEVELS, lovePerk } from '../love';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { coinOp, commit, fx, gain, heartOps, logActivity, once, payOnce, spend, st, statOp, toast } from './core';

// =====================================================================
//  ECONOMÍA: mercado, mejoras y pedidos
// =====================================================================
export async function sellItem(id, want = 1) {
  if (!PRICES[id] || !(st().couple.inventory?.[id] > 0)) return;
  const day = dayUTC(serverNow());
  let total, star;
  // sin clave: se puede tocar «Vender 1» muchas veces seguidas y cada toque cuenta
  const ok = await once(null, (c) => {
    const n = Math.min(want, c.inventory?.[id] || 0);
    if (n < 1) return 'poor';
    const base = saleTotal(id, n, c.seed, day, c.market?.[day]?.[id] || 0, demandItem(c.seed, day));
    // primero salen las unidades ⭐, que valen más
    star = Math.min(n, premiumCount(c, id)); total = Math.round(base * (1 + (PREMIUM * star) / n) * (1 + lovePerk(c, 'sales')));
    return [gain(id, -n), coinOp(total), statOp('sell', n), { op: 'inc', field: `market.${day}.${id}`, by: n }, ...(star ? [{ op: 'patch', data: { [`premium.${id}`]: premiumCount(c, id) - star } }] : [])];
  }, { poor: t("No tenéis de eso") });
  if (!ok) return;
  sfx('harvest');
  fx(`+${total} 🪙${star ? ' ⭐' : ''}`, me.x, me.z);
}

/** Compra un desbloqueo: semilla rara (crop:ID) o prenda (hat:7…). */
export async function buyUnlock(key) {
  const s = st();
  const price = key.startsWith('crop:') ? CROPS[key.slice(5)]?.price : AVATAR_LOCKS[key]?.coins;
  const k = key.startsWith('crop:') ? 'crop_' + key.slice(5) : lockKey(key);
  if (!price || s.couple.unlocks?.[k]) return;
  if ((s.couple.coins || 0) < price) return toast(t("Faltan monedas 🪙"));
  if (!await payOnce(`unlocks.${k}`, {}, { [`unlocks.${k}`]: true }, price)) return;
  sfx('love');
  toast(t("🛍️ ¡Desbloqueado!"));
}

/** Saquito de semillas: diez con un 10 % de descuento. */
export function buySeeds(id) {
  const s = st(), price = packPrice(id, s.couple);
  if (!CROPS[id] || !rareCrop(s.couple, id)) return;
  if ((s.couple.coins || 0) < price) return toast(t("Faltan monedas 🪙"));
  commit([coinOp(-price), { op: 'inc', field: `seeds.${id}`, by: SEED_PACK.n }]);
  sfx('pop');
  fx(`+${SEED_PACK.n} ${CROPS[id].emoji} −${price} 🪙`, me.x, me.z);
}

export async function buyUpgrade(tool) {
  const s = st();
  const lv = tierOf(s.couple, tool), costs = UPGRADES[tool].costs;
  if (lv >= costs.length) return;
  if ((s.couple.coins || 0) < costs[lv]) return toast(t("Faltan monedas 🪙"));
  if (!await payOnce(`upgrades.${tool}`, {}, { [`upgrades.${tool}`]: lv + 1 }, costs[lv], lv + 1)) return;
  sfx('build');
  toast(t("⬆️ {0} mejorada al nivel {1}", [UPGRADES[tool].label, lv + 1]));
}

/** Nivel de pedidos de la pareja (sube con las semanas jugadas). */
export const ordersTier = (couple, now = serverNow()) => orderTier(couple?.startedAt, now);
/** Los 4 pedidos de hoy de la pareja. Único sitio que decide nivel y pedido fácil: así el tablón, «Hoy» y la entrega no se contradicen. */
export const ordersFor = (couple, now, season) => dailyOrders(couple.seed, dayUTC(now), season, ordersTier(couple, now), chapterOf(couple) === 1);
export const ordersToday = () => { const s = st(); return ordersFor(s.couple, serverNow(), s.env?.season); };

export async function completeOrder(slot) {
  const s = st();
  const day = dayUTC(serverNow());
  const all = ordersToday(), o = all.find((x) => x.slot === slot);
  if (!o || s.couple.orders?.[day]?.[slot]) return;
  if (!canAfford(s.couple.inventory, o.need)) return toast(t("Aún os faltan cosas para este pedido"));
  let extra, bonus;
  const ok = await once(`orders.${slot}`, (c) => {
    const doneNow = c.orders?.[day] || {};
    if (doneNow[slot]) return 'done';
    if (!canAfford(c.inventory, o.need)) return 'poor';
    const ops = [...spend(o.need), coinOp(o.coins), statOp('order', 1), { op: 'patch', data: { [`orders.${day}.${slot}`]: s.user.uid } }];
    extra = bonus = '';
    if (o.cos) {
      if (!ownsCosmetic(c, o.cos)) { ops.push({ op: 'patch', data: { [`unlocks.${lockKey(o.cos)}`]: true } }); extra = t(" ¡y una prenda exclusiva para el Vestidor! 👗"); }
      else ops.push(coinOp(100));
    }
    // Bonus por completar los 4 pedidos del día (se paga una sola vez, con el último)
    if (!doneNow.bonus && all.every((x) => x.slot === slot || doneNow[x.slot])) {
      const streak = nextStreak(c.orderStreak, day);
      const bc = streakBonus(DAILY_BONUS.coins, streak.n);
      ops.push(coinOp(bc), { op: 'patch', data: { [`orders.${day}.bonus`]: true, orderStreak: streak } });
      bonus = t(" ¡Bonus del día: +{0} 🪙!", [bc]) + (streak.n > 1 ? t(" 🔥 Racha de {0} días", [streak.n]) : '');
    }
    return ops;
  }, { done: t("📋 Este pedido ya está entregado."), poor: t("Aún os faltan cosas para este pedido") });
  if (!ok) return;
  logActivity('order', o.npc.name);
  sfx('love');
  fx(`+${o.coins} 🪙`, me.x, me.z);
  toast(t("📋 Pedido entregado: +{0} 🪙", [o.coins]) + extra + bonus);
}

/** Aporta al pedido grande semanal todo lo que se pueda de un ingrediente (la mochila es compartida). */
export async function contributeWeekly(item) {
  const s = st(), now = serverNow(), season = s.env?.season, uid = s.user.uid, pu = partnerUid(s);
  let w, n, complete, both, hearts;
  // con lo que hay en el servidor: si los dos aportáis lo último a la vez, el segundo lo completa y cobra (una vez)
  const ok = await once(`weekly.${item}`, (c) => {
    w = weeklyStatus(c, now, season);
    if (w.claimed || !(item in w.need)) return 'done';
    n = Math.min(w.need[item] - w.given[item], c.inventory?.[item] || 0);
    if (n <= 0) return 'poor';
    const k = w.key, ops = [...spend({ [item]: n }), { op: 'inc', field: `orders.${k}.${uid}.${item}`, by: n }];
    if (!c.orders?.[k]?.need) ops.push({ op: 'patch', data: { [`orders.${k}.need`]: w.need } });
    complete = Object.keys(w.need).every((x) => w.given[x] + (x === item ? n : 0) >= w.need[x]);
    // el cariño es por hacerlo entre los dos: hace falta que ambos hayáis aportado algo
    both = !!pu && Object.values(c.orders?.[k]?.[pu] || {}).some((x) => x > 0); hearts = both ? w.hearts : 0;
    if (complete) ops.push(coinOp(w.coins), ...heartOps(hearts), statOp('order', 1), { op: 'patch', data: { [`orders.${k}.claimed`]: true } });
    return ops;
  }, { poor: t("No tenéis más de eso para aportar") });
  if (!ok) return;
  sfx(complete ? 'love' : 'harvest');
  if (complete) { fx(`+${w.coins} 🪙${hearts ? ` +${hearts}💗` : ''}`, me.x, me.z); toast(both ? t("🎁 ¡Pedido grande completado entre los dos! +{0} 🪙 +{1} 💗", [w.coins, hearts]) : t("🎁 ¡Pedido grande completado! +{0} 🪙", [w.coins])); }
  else toast(t("Aportado: {0} × {1}", [ITEMS[item].label, n]));
}



/**
 * Las monedas nunca deberían ser negativas, pero si los dos gastan a la vez con datos desactualizados el contador (incremental)
 * puede pasarse. Se corrige a 0 (valor absoluto, sin carreras: si lo hacen los dos, el resultado es el mismo).
 */
export function healCoins() {
  const c = st().couple;
  if (!c || !(c.coins < 0)) return;
  commit([{ op: 'patch', data: { coins: 0 } }]);
}

// =====================================================================
//  GASTOS DE LA CASITA · PUESTO DEL MERCADO · COOPERATIVA (inversión semanal)
// =====================================================================
const SWAP_MAX = 600, SEEDS_GIFT = 10;
let swapSent = null, swapWait = 0;
/** Partidas de antes de las semillas de pago (una sola vez): semillas de regalo y los 💗 sin gastar pasan a monedas (tope 600).
 *  El cariño acumulado (`heartsTotal`) no se toca. Lo hace la primera persona de la pareja; la otra, solo si pasa medio minuto. */
export async function economyUpdate() {
  const s = st(), c = s.couple;
  if (!c || !s.user || (c.econV || 0) >= 2 || swapSent === s.coupleId) return;
  if (c.members?.[0] !== s.user.uid && ++swapWait < 30) return;
  swapSent = s.coupleId;
  const coins = Math.min(SWAP_MAX, Math.max(0, Math.floor(c.hearts || 0)));
  const give = [{ op: 'patch', data: { econV: 2 } }, ...['lettuce', 'carrot', 'tomato'].map((k) => ({ op: 'inc', field: `seeds.${k}`, by: SEEDS_GIFT })), ...(coins ? [coinOp(coins)] : [])];
  if (await once('econV', (d) => ((d.econV || 0) >= 2 ? 'done' : give), {}, { keep: true })) toast(t("🌱 Ahora las semillas cuestan: os regalamos 30, y vuestros 💗 sin gastar pasan a {0} 🪙. El cariño acumulado se queda igual.", [coins]));
}

let upkeepSent = '';
/** Cobra los gastos diarios (edificios, animales, monturas). Lo hace solo la primera persona de la pareja
 *  (así no se cobra dos veces) y nunca deja por debajo de 50 🪙. Se llama desde el tick de App. */
export function upkeepTick() {
  const s = st();
  if (!s.couple || !s.user || s.couple.members?.[0] !== s.user.uid) return;
  const day = dayUTC(serverNow());
  if (upkeepSent === day || s.couple.upkeepDay === day) return;
  upkeepSent = day;
  const per = upkeepPerDay(s.buildings, s.animals, s.couple.mounts);
  const due = upkeepDue(s.couple, per, day);
  const ops = [{ op: 'patch', data: { upkeepDay: day } }];
  if (due.charge > 0) ops.push(coinOp(-due.charge), { op: 'inc', field: `upkeepLog.${day}`, by: due.charge });
  commit(ops);
  if (due.charge > 0) toast(t("🧾 Gastos de la casita ({0} {1}): −{2} 🪙", [due.days, due.days === 1 ? t("día") : t("días"), due.charge]));
}

export async function buyStall() {
  const s = st();
  if (s.couple.stall) return;
  if ((s.couple.coins || 0) < STALL.cost) return toast(t("Faltan monedas 🪙"));
  if (!await payOnce('stall', {}, { stall: { at: serverNow(), last: dayUTC(serverNow()) } }, STALL.cost)) return;
  logActivity('build', t("🏪 Puesto propio en el mercado"));
  sfx('build');
  toast(t("🏪 ¡Tenéis puesto en el mercado! Cada día rinde según el ánimo del mercado."));
}

export async function collectStall() {
  const s = st(), day = dayUTC(serverNow());
  let y = stallYield(s.couple.seed, s.couple.stall, day);
  if (!y.days) return toast(t("El puesto aún no ha hecho caja hoy. Volved mañana."));
  const ok = await once('stall.last', (c) => {
    y = stallYield(c.seed, c.stall, day);
    return y.days ? [coinOp(y.coins), { op: 'patch', data: { 'stall.last': day } }] : 'done';
  }, { done: t("🏪 La caja de hoy ya está recogida.") });
  if (!ok) return;
  sfx('harvest');
  fx(`+${y.coins} 🪙`, me.x, me.z);
  toast(t("🏪 Caja del puesto ({0} {1}): +{2} 🪙", [y.days, y.days === 1 ? t("día") : t("días"), y.coins]));
}

/** Mete monedas en la cooperativa esta semana (se recogen a partir de la semana que viene). */
export async function invest(amount) {
  const s = st(), wk = weekIdx(serverNow());
  if (s.couple.invest) return toast(t("Ya tenéis una inversión en marcha"));
  amount = Math.floor(Math.min(amount, INVEST.max, s.couple.coins || 0));
  if (amount < INVEST.min) return toast(t("Mínimo {0} 🪙", [INVEST.min]));
  if (!await payOnce('invest', {}, { invest: { week: wk, amount } }, amount)) return;
  sfx('bell');
  toast(t("🤝 Invertís {0} 🪙 en la cooperativa. El lunes que viene sabréis cómo ha ido.", [amount]));
}

export async function claimInvest() {
  const s = st(), inv = s.couple.invest, wk = weekIdx(serverNow());
  if (!inv || wk <= inv.week) return;
  const f = investFactor(s.couple.seed, inv.week), back = Math.round(inv.amount * f);
  const ok = await once('invest', (c) => (c.invest?.week === inv.week ? [coinOp(back), { op: 'patch', data: { invest: null, lastInvest: { week: inv.week, amount: inv.amount, back } } }] : 'done'), { done: t("🤝 Esta inversión ya está recogida.") });
  if (!ok) return;
  sfx(back >= inv.amount ? 'love' : 'pop');
  toast(back >= inv.amount ? t("📈 ¡La cooperativa fue bien! Recuperáis {0} 🪙 (+{1}).", [back, back - inv.amount]) : t("📉 Mala semana en la cooperativa: recuperáis {0} 🪙 ({1}).", [back, back - inv.amount]));
  logActivity('festival', back >= inv.amount ? t("📈 Inversión: +{0} 🪙", [back - inv.amount]) : t("📉 Inversión: {0} 🪙", [back - inv.amount]));
}

let lastLevel = null;
/** Celebra cada nivel de pareja nuevo (no al cargar la partida). */
export function loveNotices() {
  if (!st().couple) return;
  const s = st(), key = s.coupleId, level = coupleLevel(s.couple), old = lastLevel;
  lastLevel = { key, level };
  if (!old || old.key !== key || level <= old.level) return;
  const l = LOVE_LEVELS[level - 1];
  sfx('love'); fx('💞', me.x, me.z);
  toast(t("💞 ¡Nivel de pareja {0}, {1}! {2}", [level, l.name, l.gift]));
}
