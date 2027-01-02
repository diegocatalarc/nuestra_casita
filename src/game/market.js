// Economía dinámica (funciones puras, deterministas por semilla + día UTC: los dos veis lo mismo).
// Precios con tendencia semanal y saturación, gastos diarios, pedidos que crecen, puesto del mercado e inversión semanal.
import { PRICES, DEMAND_MULT, ORDER_PAY } from './constants';
import { hashStr, mulberry32 } from './rng';

const dayNum = (day) => Math.floor(Date.parse(day) / 86400000);
const rnd = (...k) => mulberry32(hashStr(k.join(':')))();

/** Multiplicador de tendencia (≈0,78–1,34): ola semanal suave por producto + ruido diario. */
export function itemTrend(id, seed, day) {
  const n = dayNum(day), wk = Math.floor(n / 7), f = (n % 7) / 7;
  const a = rnd('tr', seed, id, wk), b = rnd('tr', seed, id, wk + 1);
  const wave = a + (b - a) * (f * f * (3 - 2 * f)); // suavizado entre semanas
  return 0.78 + wave * 0.5 + (rnd('td', seed, id, n) - 0.5) * 0.12;
}

export const SAT = { step: 0.035, floor: 0.55 }; // cada unidad vendida hoy de lo mismo baja el precio un 3,5 % (hasta el 55 %)
export const saturation = (sold = 0) => Math.max(SAT.floor, 1 - SAT.step * sold);

/** Precio de una unidad hoy, ya vendidas `sold` unidades de ese producto hoy. hot = producto del día (×1,5). */
export function marketPrice(id, seed, day, sold = 0, hot = null) {
  const base = PRICES[id] || 0;
  if (!base) return 0;
  return Math.max(1, Math.round(base * itemTrend(id, seed, day) * (hot === id ? DEMAND_MULT : 1) * saturation(sold)));
}
/** Total por vender n unidades seguidas (cada una baja un poco el precio de la siguiente). */
export function saleTotal(id, n, seed, day, sold = 0, hot = null) {
  let s = 0;
  for (let i = 0; i < n; i++) s += marketPrice(id, seed, day, sold + i, hot);
  return s;
}
/** -1 baja, 0 estable, 1 sube (respecto a ayer). */
export function trendDir(id, seed, day) {
  const y = new Date((dayNum(day) - 1) * 86400000).toISOString().slice(0, 10);
  const d = itemTrend(id, seed, day) - itemTrend(id, seed, y);
  return d > 0.03 ? 1 : d < -0.03 ? -1 : 0;
}

// ---------- Gastos de la casita ----------
export const UPKEEP = { building: 6, animal: 4, mount: { donkey: 6, horse: 12 }, maxDays: 3, keep: 50 };
export function upkeepPerDay(buildings, animals, mounts) {
  const nb = Object.values(buildings || {}).filter(Boolean).length;
  const na = Object.values(animals || {}).filter(Boolean).length;
  const nm = Object.keys(mounts || {}).reduce((s, k) => s + (UPKEEP.mount[k] || 0), 0);
  return nb * UPKEEP.building + na * UPKEEP.animal + nm;
}
/** Días de gastos pendientes (máx. 3: si no jugáis, no se acumula) y lo que se cobra sin bajar de 50 🪙. */
export function upkeepDue(couple, perDay, day) {
  const last = couple?.upkeepDay;
  if (!last) return { days: 0, cost: 0, charge: 0, first: true };
  const days = Math.min(UPKEEP.maxDays, Math.max(0, dayNum(day) - dayNum(last)));
  const cost = days * perDay;
  return { days, cost, charge: Math.min(cost, Math.max(0, (couple.coins || 0) - UPKEEP.keep)), first: false };
}

// ---------- Pedidos ----------
/** Nivel de los pedidos según las semanas jugadas (0–4): más cantidad y más paga. */
export const orderTier = (startedAt, now) => Math.max(0, Math.min(4, Math.floor((now - (startedAt || now)) / (7 * 86400000))));
export const tierMults = (tier) => ({ qty: 1 + 0.25 * tier, pay: 1 + ORDER_PAY.tier * tier });
/** Racha de días con los 4 pedidos hechos. */
export function nextStreak(prev, day) {
  if (prev?.day === day) return prev;
  const y = new Date((dayNum(day) - 1) * 86400000).toISOString().slice(0, 10);
  return { day, n: prev?.day === y ? (prev.n || 0) + 1 : 1 };
}
export const streakBonus = (base, n) => Math.round(base * (1 + 0.25 * Math.min(Math.max(0, n - 1), 8)));

// ---------- Inversiones ----------
export const STALL = { cost: 600, base: 45, maxDays: 5 };
/** Ánimo del mercado del día (0,5–1,8): cuánto rinde el puesto. */
export const marketMood = (seed, day) => 0.5 + 1.3 * rnd('mood', seed, dayNum(day));
export function stallYield(seed, stall, day) {
  if (!stall?.last) return { days: 0, coins: 0 };
  const n0 = dayNum(stall.last), n1 = dayNum(day);
  const days = Math.min(STALL.maxDays, Math.max(0, n1 - n0));
  let coins = 0;
  for (let i = 1; i <= days; i++) coins += STALL.base * marketMood(seed, new Date((n1 - days + i - 1) * 86400000).toISOString().slice(0, 10));
  return { days, coins: Math.round(coins) };
}

export const INVEST = { max: 500, min: 50 };
/** Rendimiento de la cooperativa en una semana: 1 de cada 4 semanas se pierde algo (×0,75–0,95); si no, ×1,05–1,55. */
export function investFactor(seed, week) {
  const r = rnd('inv', seed, week), q = rnd('inv2', seed, week);
  return r < 0.25 ? 0.75 + q * 0.2 : 1.05 + q * 0.5;
}
