import { describe, it, expect } from 'vitest';
import { daySnapshot, summarizeDay, dayRating } from '../src/game/daySummary';
import { weekKey } from '../src/game/logic';

const now = Date.UTC(2026, 11, 23, 12);
const wk = weekKey(now);

describe('resumen del día', () => {
  it('cuenta solo lo hecho desde la foto', () => {
    const c0 = { stats: { [wk]: { harvest: 4, fish: 1 } }, coins: 100, heartsTotal: 50 };
    const snap = daySnapshot(c0, 3, now - 60000);
    const c1 = { stats: { [wk]: { harvest: 9, fish: 1, hug: 2 } }, coins: 80, heartsTotal: 58 };
    const act = { a: { by: 'u1', kind: 'story', label: 'Capítulo 2', at: now - 1000 }, b: { by: 'u2', kind: 'harvest', label: 'x', at: now - 500 }, c: { by: 'u1', kind: 'story', label: 'viejo', at: now - 999999 } };
    const r = summarizeDay(snap, c1, act, 'u1', now);
    expect(r.counts).toEqual([{ metric: 'harvest', n: 5 }, { metric: 'hug', n: 2 }]);
    expect(r.coins).toBe(-20);
    expect(r.hearts).toBe(8);
    expect(r.highlights.map((h) => h.label)).toEqual(['Capítulo 2']);
    expect(r.mine).toBe(1); expect(r.theirs).toBe(1);
  });
  it('si cambia la semana cuenta la nueva entera', () => {
    const snap = { day: 1, at: now - 86400000 * 8, week: 'otra', stats: { harvest: 50 }, coins: 0, hearts: 0 };
    const r = summarizeDay(snap, { stats: { [wk]: { harvest: 3 } } }, {}, 'u1', now);
    expect(r.counts).toEqual([{ metric: 'harvest', n: 3 }]);
  });
  it('estrellas', () => {
    expect(dayRating(0, 0)).toBe(0); expect(dayRating(3, 0)).toBe(1); expect(dayRating(10, 2)).toBe(2); expect(dayRating(25, 5)).toBe(3);
  });
});
