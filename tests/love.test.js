import { describe, it, expect } from 'vitest';
import { LOVE_LEVELS, loveLevel, loveProgress, lovePerk, duoLevel, goalPrize, FAMILY_LEVEL } from '../src/game/love';
import { GOALS } from '../src/game/constants';
import { DUO } from '../src/game/duo';
import { speakerById } from '../src/game/story/speakers';
import { SCENES, dueLoveScene } from '../src/game/story/director';
import { familyStatus } from '../src/game/logic';
import { heartOps } from '../src/game/actions/core';

describe('nivel de pareja', () => {
  it('sube con el cariño y nunca hay huecos', () => {
    expect(loveLevel(0)).toBe(1); expect(loveLevel(59)).toBe(1); expect(loveLevel(60)).toBe(2); expect(loveLevel(1e6)).toBe(LOVE_LEVELS.length);
    for (let i = 1; i < LOVE_LEVELS.length; i++) expect(LOVE_LEVELS[i].at).toBeGreaterThan(LOVE_LEVELS[i - 1].at);
    expect(loveProgress(105)).toMatchObject({ level: 2, need: 150, p: 0.5 });
    expect(loveProgress(99999)).toMatchObject({ need: null, p: 1 });
  });
  it('los corazones solo suben: el premio no toca el saldo antiguo', () => {
    expect(heartOps(3)).toEqual([{ op: 'inc', field: 'heartsTotal', by: 3 }]); expect(heartOps(0)).toEqual([]);
  });
  it('ventajas, gestos y escenas de cada nivel existen', () => {
    expect(lovePerk({ heartsTotal: 499 }, 'seeds')).toBe(0); expect(lovePerk({ heartsTotal: 500 }, 'seeds')).toBe(0.15); expect(lovePerk(null, 'seeds')).toBe(0);
    for (const l of LOVE_LEVELS) {
      if (l.duo) { expect(DUO[l.duo]).toBeTruthy(); expect(duoLevel(l.duo)).toBeGreaterThan(1); }
      if (l.scene) for (const p of SCENES[l.scene].pages) expect(p.who === 'narrator' || speakerById[p.who]).toBeTruthy();
    }
    for (const k of ['hug', 'kiss', 'five', 'dance', 'hands']) expect(duoLevel(k)).toBe(1); // lo que ya teníais sigue abierto
  });
  it('las escenas salen de una en una', () => {
    expect(dueLoveScene(1, new Set())).toBe(null);
    expect(dueLoveScene(10, new Set())).toBe('love.2');
    expect(dueLoveScene(10, new Set(['love.2']))).toBe('love.5');
  });
  it('las metas de los dos dan corazones y las demás, monedas', () => {
    for (const g of GOALS) { const p = goalPrize(g); expect(!!p.hearts).not.toBe(!!p.coins); }
    expect(goalPrize(GOALS.find((g) => g.id === 'hug3')).hearts).toBeGreaterThan(0);
    expect(goalPrize(GOALS.find((g) => g.id === 'harvest15')).coins).toBe(100);
  });
  it('la familia pide nivel y monedas, no corazones', () => {
    const st = { buildings: { a: { type: 'bedroom' } }, decor: { c: { type: 'crib' } }, children: {}, couple: { heartsTotal: LOVE_LEVELS[FAMILY_LEVEL - 1].at, hearts: 0, coins: 800 } };
    expect(familyStatus(st).ok).toBe(true);
    expect(familyStatus({ ...st, couple: { ...st.couple, coins: 799 } }).ok).toBe(false);
    expect(familyStatus({ ...st, couple: { ...st.couple, heartsTotal: 149 } }).ok).toBe(false);
  });
});
