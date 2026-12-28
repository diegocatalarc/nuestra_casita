import { describe, it, expect } from 'vitest';
import { cookPlan, hasCrop } from '../src/game/cookDuo';
import { DISHES } from '../src/game/constants';
const c = (inventory, premium) => ({ inventory, premium }), salad = DISHES.salad.need;
describe('calidad en la cocina', () => {
  it('cada cosecha ⭐ sube una estrella, hasta tres', () => {
    expect(cookPlan(c({ lettuce: 5, tomato: 5 }), salad)).toEqual({ stars: 1, used: 0, left: {} });
    expect(cookPlan(c({ lettuce: 5, tomato: 5 }, { tomato: 2 }), salad)).toEqual({ stars: 2, used: 1, left: { tomato: 1 } });
    expect(cookPlan(c({ lettuce: 5, tomato: 5 }, { lettuce: 1, tomato: 2 }), salad)).toEqual({ stars: 3, used: 2, left: { lettuce: 0, tomato: 1 } });
  });
  it('no gasta más ⭐ de las que hacen falta', () => {
    expect(cookPlan(c({ mushroom: 9, carrot: 9 }, { mushroom: 5, carrot: 5 }), DISHES.stew.need)).toEqual({ stars: 3, used: 2, left: { mushroom: 3, carrot: 5 } });
    expect(cookPlan(c({ carrot: 9 }, { carrot: 5 }), DISHES.carrotsoup.need, 2)).toEqual({ stars: 3, used: 1, left: { carrot: 4 } });
    expect(cookPlan(c({ carrot: 9 }, { carrot: 5 }), DISHES.carrotsoup.need, 3).used).toBe(0);
  });
  it('sin usar las ⭐ se guardan, salvo que no quede cosecha normal: entonces cuentan', () => {
    expect(cookPlan(c({ carrot: 5 }, { carrot: 3 }), DISHES.carrotsoup.need, 1, false)).toEqual({ stars: 1, used: 0, left: { carrot: 3 } });
    expect(cookPlan(c({ carrot: 3 }, { carrot: 2 }), DISHES.carrotsoup.need, 1, false)).toEqual({ stars: 2, used: 1, left: { carrot: 1 } });
  });
  it('un recuento de ⭐ mayor que la mochila se corrige, y el resto de ingredientes no cuenta', () => {
    expect(cookPlan(c({ carrot: 2 }, { carrot: 9 }), DISHES.carrotsoup.need)).toEqual({ stars: 3, used: 2, left: { carrot: 0 } });
    expect(cookPlan(c({ egg: 4 }, {}), DISHES.omelette.need).stars).toBe(1);
    expect(Object.keys(DISHES).filter((k) => !hasCrop(DISHES[k].need))).toEqual(['omelette', 'cheese', 'grilled']);
  });
});
