import { describe, it, expect } from 'vitest';
import { miniReward, miniUrl, MINI } from '../src/game/minigames';

describe('minijuegos', () => {
  it('premia las primeras partidas del día y siempre el récord', () => {
    expect(miniReward(12, 0, 10)).toMatchObject({ paid: true, coins: 24, carrots: 2, record: true, hearts: MINI.recordHearts });
    expect(miniReward(100, 1, 200)).toMatchObject({ coins: MINI.maxCoins, carrots: MINI.maxCarrots, record: false, hearts: 0 });
    expect(miniReward(30, MINI.rewardedPerDay, 10)).toMatchObject({ paid: false, coins: 0, carrots: 0, record: true });
    expect(miniReward('x', 0, 0)).toMatchObject({ score: 0, coins: 0, hearts: 0 });
    expect(miniReward(99999, 0, 0).score).toBe(500);
  });
  it('la URL lleva la semilla del día (igual para los dos)', () => {
    const u = miniUrl('carrera', { seed: 'abc', day: '2026-12-23', lang: 'es', mount: 'donkey', best: 7 });
    expect(u).toContain('minijuegos/index.html?game=carrera&seed=abc-2026-12-23');
    expect(u).toContain('best=7');
  });
});
