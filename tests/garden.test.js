import { describe, it, expect } from 'vitest';
import { CROPS, PRICES, START_COINS, START_SEEDS, ANIMALS, UPGRADES } from '../src/game/constants';
import { seedPrice, packPrice, seedCount, rollRisk, cropTrouble, premiumChance, premiumCount, SEED_PACK } from '../src/game/garden';
import { dailyOrders } from '../src/game/logic';
import { orderTier } from '../src/game/market';
import { initialCouple } from '../src/game/initialState';

const MIN = 60000;

const now = 1.8e12;
const crop = (min, more = {}) => ({ id: '1_1', type: 'pumpkin', plantedAt: now - min * MIN, wateredAt: now - min * MIN, rate: 1, harvested: false, ...more });

describe('huerto con semillas de pago', () => {
  it('toda semilla cuesta y toda cosecha deja ganancia', () => {
    for (const id of Object.keys(CROPS)) {
      expect(seedPrice(id, {})).toBeGreaterThanOrEqual(2);
      expect(seedPrice(id, {}) / PRICES[id]).toBeLessThan(0.42);
      expect(packPrice(id, {})).toBeLessThan(seedPrice(id, {}) * SEED_PACK.n);
    }
  });
  it('una pareja nueva empieza con semillas y algo de dinero; las monedas caben en las reglas', () => {
    const c = initialCouple({ uid: 'a', name: 'A' }, 'ABC123');
    expect(c.seeds).toEqual(START_SEEDS); expect(c.coins).toBe(START_COINS); expect(c.coins).toBeLessThanOrEqual(1000);
    expect(seedCount(c, 'lettuce')).toBeGreaterThan(3); expect(seedCount(c, 'melon')).toBe(0); expect(seedCount(null, 'melon')).toBe(0);
    expect(ANIMALS.chicken.cost).toBeLessThanOrEqual(START_COINS + 100); // el capítulo 2 pide animales y el 1 da 100
  });
  it('plagas y heladas: solo al aire libre, y la protección las reduce hasta quitarlas', () => {
    expect(rollRisk('tomato', 0, true, {}, 0)).toBe(null);
    expect(rollRisk('tomato', 0, false, {}, 0.05)).toBe('pest');
    expect(rollRisk('tomato', 0, false, {}, 0.5)).toBe(null);
    expect(rollRisk('tomato', 3, false, {}, 0.3)).toBe('frost');
    expect(rollRisk('lettuce', 3, false, {}, 0.05)).toBe('pest'); // la lechuga es de invierno: no se hiela
    expect(rollRisk('tomato', 3, false, { upgrades: { guard: UPGRADES.guard.costs.length } }, 0)).toBe(null);
  });
  it('el problema sale a media planta, se cura y, si se deja, la cosecha se pierde', () => {
    expect(cropTrouble(crop(5, { risk: 'pest' }), now)).toBe(null);
    expect(cropTrouble(crop(30, { risk: 'pest' }), now)).toBe('pest');
    expect(cropTrouble(crop(30, { risk: 'pest', cured: true }), now)).toBe(null);
    expect(cropTrouble(crop(500, { risk: 'frost' }), now)).toBe('lost');
    expect(cropTrouble(crop(500, { risk: 'pest', wateredAt: null }), now)).toBe(null);
    expect(cropTrouble(crop(500), now)).toBe(null); // cultivos de antes, sin el campo
  });
  it('cosechas ⭐: cuidar sube la probabilidad y nunca hay más ⭐ que unidades', () => {
    expect(premiumChance({}, { waters: 3 })).toBeGreaterThan(premiumChance({}, { waters: 0 }));
    expect(premiumChance({ heartsTotal: 60 }, {}, true)).toBeCloseTo(premiumChance({}, {}) + 0.15);
    expect(premiumCount({ premium: { carrot: 9 }, inventory: { carrot: 4 } }, 'carrot')).toBe(4);
    expect(premiumCount({}, 'carrot')).toBe(0);
  });
  it('los pedidos pagan más que el mercado, pero sin regalar', () => {
    for (const tier of [0, orderTier(0, 400 * 86400000)]) for (let d = 0; d < 30; d++) for (const o of dailyOrders(9, 20800 + d, d % 4, tier)) {
      const v = Object.entries(o.need).reduce((a, [k, n]) => a + (PRICES[k] || 5) * n, 0);
      expect(o.coins).toBeGreaterThanOrEqual(v * 1.1 - 5); expect(o.coins).toBeLessThanOrEqual(v * 2.4 + 5);
    }
  });
});
