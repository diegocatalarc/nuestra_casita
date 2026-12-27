import { describe, expect, it } from 'vitest';
import { ALL_RECIPES, ITEMS } from '../src/game/constants';
import { SHAPES, amountsFor, fitsSize, gridFor, hintFor, knowsRecipe, matchGrid, shapeCount, unknownRecipes } from '../src/game/patterns';
import { initialCouple } from '../src/game/initialState';

const ids = Object.keys(ALL_RECIPES);
describe('formas de la mesa de 3×3', () => {
  it('todas las recetas tienen forma, y ninguna se repite', () => {
    expect(Object.keys(SHAPES).sort()).toEqual([...ids].sort());
    expect(shapeCount()).toBe(ids.length);
  });
  it('cada forma cabe y gasta justo lo que pide la receta', () => {
    for (const id of ids) {
      const g = gridFor(id), am = amountsFor(id, g), sum = {};
      expect(SHAPES[id].every((r) => r.length === SHAPES[id][0].length), id).toBe(true);
      g.forEach((k, i) => { if (k) { expect(ITEMS[k], `${id} ${k}`).toBeTruthy(); expect(am[i], id).toBeGreaterThan(0); sum[k] = (sum[k] || 0) + am[i]; } });
      expect(sum, id).toEqual(ALL_RECIPES[id].in);
      expect(matchGrid(g), id).toBe(id);
    }
  });
  it('vale en cualquier hueco y en espejo', () => {
    expect(matchGrid([null, null, null, null, 'cloth', 'cloth', null, null, null])).toBe('thread');
    expect(matchGrid([null, null, null, null, null, null, 'wood', null, null].map((x, i) => (i === 3 ? 'cloth' : x)))).toBe('rope');
    const g = gridFor('pick'), m = g.map((_, i) => g[Math.floor(i / 3) * 3 + 2 - (i % 3)]);
    expect(m).not.toEqual(g); expect(matchGrid(m)).toBe('pick');
  });
  it('mesa vacía o mal puesta: nada', () => {
    expect(matchGrid(Array(9).fill(null))).toBe(null);
    expect(matchGrid(['wood', null, 'stone', null, null, null, null, null, null])).toBe(null);
  });
  it('en la mochila (2×2) solo lo pequeño', () => {
    expect(fitsSize('rope', 2) && fitsSize('s_stool', 2)).toBe(true);
    expect(fitsSize('s_fence', 2)).toBe(false); expect(gridFor('plank', 2)).toBe(null);
    expect(matchGrid(gridFor('brick', 2), 2)).toBe('brick');
  });
});
describe('libro de recetas', () => {
  it('una partida de antes de la mesa las conoce todas', () => {
    const { recipes, ...old } = initialCouple('a', 'Ana', 'ABC234');
    expect(unknownRecipes(old)).toEqual([]);
  });
  it('una nueva empieza con lo básico y descubre el resto', () => {
    const c = initialCouple('a', 'Ana', 'ABC234');
    expect(knowsRecipe(c, 's_fence') && knowsRecipe(c, 'plank')).toBe(true);
    expect(knowsRecipe(c, 'ingot')).toBe(false);
    expect(knowsRecipe({ ...c, recipes: { ingot: true } }, 'ingot')).toBe(true);
    expect(unknownRecipes(c).some((id) => ALL_RECIPES[id].work)).toBe(false);
    expect(hintFor('ingot')).toEqual([true, true, true, true, false, true, true, true, true]);
  });
});
