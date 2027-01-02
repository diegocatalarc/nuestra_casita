import { describe, it, expect } from 'vitest';
import { itemTrend, marketPrice, saleTotal, saturation, upkeepPerDay, upkeepDue, orderTier, nextStreak, streakBonus, stallYield, investFactor, trendDir } from '../src/game/market';
import { PRICES } from '../src/game/constants';

describe('economía dinámica', () => {
  it('tendencia acotada y determinista', () => {
    for (let d = 1; d < 60; d++) {
      const day = new Date(Date.UTC(2026, 0, d)).toISOString().slice(0, 10);
      const k = itemTrend('carrot', 7, day);
      expect(k).toBeGreaterThan(0.7); expect(k).toBeLessThan(1.4);
      expect(itemTrend('carrot', 7, day)).toBe(k);
    }
    expect([-1, 0, 1]).toContain(trendDir('carrot', 7, '2026-03-04'));
  });
  it('vender mucho de lo mismo baja el precio', () => {
    const p0 = marketPrice('melon', 1, '2026-05-01', 0), p10 = marketPrice('melon', 1, '2026-05-01', 10);
    expect(p10).toBeLessThan(p0);
    expect(saturation(100)).toBe(0.55);
    expect(saleTotal('melon', 3, 1, '2026-05-01')).toBe(p0 + marketPrice('melon', 1, '2026-05-01', 1) + marketPrice('melon', 1, '2026-05-01', 2));
    expect(marketPrice('melon', 1, '2026-05-01', 0, 'melon')).toBeGreaterThan(p0);
    expect(marketPrice('nada', 1, '2026-05-01')).toBe(0);
    expect(PRICES.melon).toBeGreaterThan(0);
  });
  it('gastos: máx. 3 días y nunca por debajo de 50', () => {
    const per = upkeepPerDay({ a: {}, b: {} }, { x: {} }, { horse: {} });
    expect(per).toBe(6 * 2 + 4 + 12);
    expect(upkeepDue({ coins: 500 }, per, '2026-05-10').first).toBe(true);
    expect(upkeepDue({ coins: 500, upkeepDay: '2026-05-01' }, per, '2026-05-10')).toMatchObject({ days: 3, cost: 84, charge: 84 });
    expect(upkeepDue({ coins: 60, upkeepDay: '2026-05-09' }, per, '2026-05-10').charge).toBe(10);
    expect(upkeepDue({ coins: 30, upkeepDay: '2026-05-09' }, per, '2026-05-10').charge).toBe(0);
  });
  it('pedidos: nivel por semanas y racha', () => {
    const t0 = Date.UTC(2026, 0, 1);
    expect(orderTier(t0, t0)).toBe(0); expect(orderTier(t0, t0 + 15 * 86400000)).toBe(2); expect(orderTier(t0, t0 + 400 * 86400000)).toBe(4);
    expect(nextStreak({ day: '2026-05-09', n: 3 }, '2026-05-10')).toEqual({ day: '2026-05-10', n: 4 });
    expect(nextStreak({ day: '2026-05-07', n: 3 }, '2026-05-10')).toEqual({ day: '2026-05-10', n: 1 });
    expect(streakBonus(50, 1)).toBe(50); expect(streakBonus(50, 5)).toBe(100); expect(streakBonus(50, 99)).toBe(150);
  });
  it('puesto e inversión', () => {
    expect(stallYield(1, { last: '2026-05-08' }, '2026-05-10').days).toBe(2);
    expect(stallYield(1, { last: '2026-04-01' }, '2026-05-10').days).toBe(5);
    expect(stallYield(1, null, '2026-05-10').coins).toBe(0);
    let losses = 0;
    for (let w = 0; w < 200; w++) { const f = investFactor(3, w); expect(f).toBeGreaterThanOrEqual(0.75); expect(f).toBeLessThanOrEqual(1.55); if (f < 1) losses++; }
    expect(losses).toBeGreaterThan(20); expect(losses).toBeLessThan(90);
  });
});
