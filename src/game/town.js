// Las tiendas del pueblo, una vez reparadas: pan de Rosa, semilla del día de Tomás y plato del día del Café. Puro (sin React ni red).
// Lo gastado hoy se guarda en couple.services: bakery.<uid> = día · store = { day, n } · cafe = día.
import { CROPS, DISHES, PRICES } from './constants';
import { demandItem, rareCrop } from './logic';
import { seedPrice } from './garden';
import { nextStars, starsAfter } from './cookDuo';
import { mulberry32, hashStr } from './rng';
import { projectDone } from './story/projects';

export const SHOPS = { bakery: { npc: 'rosa', emoji: '🥖' }, store: { npc: 'tomas', emoji: '🏪' }, cafe: { npc: 'luna', emoji: '🍵' } };
export const SHOP_IDS = Object.keys(SHOPS);
export const SHOP_BY_NPC = Object.fromEntries(SHOP_IDS.map((id) => [SHOPS[id].npc, id]));
export const BREAD = { cost: { egg: 1 }, coins: 15, energy: 25 };
export const SEED_DAY = { off: 0.3, max: 10 };
export const CAFE_PAY = { 1: 1.25, 2: 1.6, 3: 2 };

export const shopOpen = (couple, id) => projectDone(couple, id);
const pick = (list, key) => list[Math.floor(mulberry32(hashStr(key))() * list.length)];

/** Semilla del día: de las que tenéis desbloqueadas y crecen en esta estación. Igual para toda la casita. */
export const seedOfDay = (couple, day, season) => pick(Object.keys(CROPS).filter((id) => !CROPS[id].shade && CROPS[id].seasons.includes(season) && rareCrop(couple, id)), `semilla${couple.seed}${day}`);
export const seedDayPrice = (couple, id) => Math.max(1, Math.round(seedPrice(id, couple) * (1 - SEED_DAY.off)));
export const seedsLeft = (couple, day) => (couple?.services?.store?.day === day ? Math.max(0, SEED_DAY.max - (couple.services.store.n || 0)) : SEED_DAY.max);

/** Plato del día: nunca el que hoy ya paga más el Mercado. */
export const dishOfDay = (couple, day) => pick(Object.keys(DISHES).filter((id) => id !== demandItem(couple.seed, day)), `cafe${couple.seed}${day}`);
export { nextStars as nextShopStars } from './cookDuo';
export const cafePay = (id, stars) => Math.round(PRICES[id] * CAFE_PAY[stars]);

/** ¿Queda algo por hacer hoy en esta tienda? */
export function shopPending(couple, id, uid, day) {
  if (!couple || !shopOpen(couple, id)) return false;
  const s = couple.services || {};
  return id === 'bakery' ? s.bakery?.[uid] !== day : id === 'store' ? seedsLeft(couple, day) > 0 : s.cafe !== day;
}

const inc = (field, by) => ({ op: 'inc', field, by });
// Planes para `once`: reciben la partida del servidor y devuelven las operaciones, o por qué no se puede.
export const breadPlan = (uid, day, eat) => (c) => {
  if (c.services?.bakery?.[uid] === day) return 'done';
  if (!(c.inventory?.egg >= BREAD.cost.egg) || !(c.coins >= BREAD.coins)) return 'poor';
  return [inc('inventory.egg', -BREAD.cost.egg), inc('coins', -BREAD.coins), { op: 'patch', data: { [`services.bakery.${uid}`]: day } }, eat(c)];
};
export const seedPlan = (day, season, n) => (c) => {
  const id = seedOfDay(c, day, season), left = seedsLeft(c, day), price = seedDayPrice(c, id) * n;
  if (left < n) return 'done';
  if (!(c.coins >= price)) return 'poor';
  return [inc('coins', -price), inc(`seeds.${id}`, n), { op: 'patch', data: { 'services.store': { day, n: SEED_DAY.max - left + n } } }];
};
export const dishPlan = (day) => (c) => {
  const id = dishOfDay(c, day);
  if (c.services?.cafe === day) return 'done';
  if (!(c.inventory?.[id] >= 1)) return 'poor';
  const stars = nextStars(c, id), sa = starsAfter(c, id, stars, -1);
  return [inc(`inventory.${id}`, -1), inc('coins', cafePay(id, stars)), { op: 'patch', data: { 'services.cafe': day, ...(sa ? { [`dishStars.${id}`]: sa } : {}) } }];
};
