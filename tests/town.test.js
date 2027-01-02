import { describe, it, expect } from 'vitest';
import { CROPS, DISHES } from '../src/game/constants';
import { demandItem } from '../src/game/logic';
import { BREAD, breadPlan, cafePay, dishOfDay, dishPlan, seedDayPrice, seedOfDay, seedPlan, seedsLeft, shopPending } from '../src/game/town';
import { seedPrice } from '../src/game/garden';
import { FRIENDS, FRIEND_STORIES, friendStory, isMemory } from '../src/game/story/friendship';
import { BOOK1 } from '../src/game/story/chapters';

const D = '2026-12-28', days = Array.from({ length: 60 }, (_, i) => `2027-01-${i}`);
const base = { seed: 'abc', coins: 500, inventory: { egg: 2 }, projects: { bakery: { done: true }, store: { done: true }, cafe: { done: true } } };
const by = (ops, f) => ops.find((o) => o.op === 'inc' && o.field === f)?.by;
const patch = (ops) => Object.assign({}, ...ops.filter((o) => o.op === 'patch').map((o) => o.data));

describe('tiendas del pueblo', () => {
  it('solo abren con la obra terminada', () => {
    expect(shopPending({ seed: 'a' }, 'bakery', 'u', D)).toBe(false);
    for (const id of ['bakery', 'store', 'cafe']) expect(shopPending(base, id, 'u', D)).toBe(true);
  });
  it('pan: uno al día por persona, cobra huevo y monedas', () => {
    const plan = breadPlan('u', D, () => ({ op: 'patch', data: { e: 1 } })), r = plan(base);
    expect([by(r, 'inventory.egg'), by(r, 'coins'), patch(r)['services.bakery.u'], patch(r).e]).toEqual([-1, -BREAD.coins, D, 1]);
    expect(plan({ ...base, services: { bakery: { u: D } } })).toBe('done');
    expect(plan({ ...base, services: { bakery: { otra: D } } })).not.toBe('done');
    expect(plan({ ...base, inventory: {} })).toBe('poor');
    expect(plan({ ...base, coins: undefined })).toBe('poor');
  });
  it('semilla del día: de la estación, desbloqueada, más barata y con tope', () => {
    for (const s of [0, 1, 2, 3]) for (const d of days) {
      const id = seedOfDay(base, d, s);
      expect(CROPS[id].seasons).toContain(s); expect(CROPS[id].rare || CROPS[id].shade).toBeFalsy();
      expect(seedDayPrice(base, id)).toBeLessThan(seedPrice(id, base));
    }
    const r = seedPlan(D, 0, 5)(base), id = seedOfDay(base, D, 0);
    expect([by(r, `seeds.${id}`), by(r, 'coins'), patch(r)['services.store']]).toEqual([5, -5 * seedDayPrice(base, id), { day: D, n: 5 }]);
    const used = { ...base, services: { store: { day: D, n: 7 } } };
    expect(seedsLeft(used, D)).toBe(3); expect(seedsLeft(used, 'otro')).toBe(10);
    expect(seedPlan(D, 0, 5)(used)).toBe('done'); expect(seedPlan(D, 0, 1)({ ...base, coins: 0 })).toBe('poor');
  });
  it('plato del día: nunca el de la demanda, entrega el mejor y paga por estrellas', () => {
    for (const d of days) { const id = dishOfDay(base, d); expect(DISHES[id]).toBeTruthy(); expect(id).not.toBe(demandItem(base.seed, d)); }
    const id = dishOfDay(base, D), c = { ...base, inventory: { [id]: 2 }, dishStars: { [id]: { s3: 1 } } }, r = dishPlan(D)(c);
    expect(by(r, 'coins')).toBe(cafePay(id, 3)); expect(patch(r)[`dishStars.${id}`].s3).toBe(0); expect(patch(r)['services.cafe']).toBe(D);
    expect(by(dishPlan(D)({ ...base, inventory: { [id]: 1 } }), 'coins')).toBe(cafePay(id, 1));
    expect(dishPlan(D)(base)).toBe('poor'); expect(dishPlan(D)({ ...c, services: { cafe: D } })).toBe('done');
  });
});

describe('historias de los ocho vecinos', () => {
  const co = (id, f, chapter = 1) => ({ story: { chapter }, friends: { [id]: f } });
  it('todas se pueden escuchar hasta el final, a una por día', () => {
    expect(FRIENDS).toHaveLength(8);
    for (const { id } of FRIENDS) for (let ch = 0; ch < FRIEND_STORIES[id].length; ch++) {
      const c = co(id, { pts: 60, ch, chDay: 'ayer' }, BOOK1 + 1);
      expect(friendStory(c, id, D).ready, id + ch).toBe(true);
      expect(friendStory({ ...c, friends: { [id]: { pts: 60, ch, chDay: D } } }, id, D).why).toBe('day');
    }
    expect(friendStory(co('rosa', { pts: 999, ch: 5 }, 9), 'rosa', D).why).toBe('end');
  });
  it('espera a la amistad y a la trama', () => {
    expect(friendStory(co('inigo', { pts: 5 }), 'inigo', D)).toMatchObject({ why: 'points', need: 6 });
    expect(friendStory(co('inigo', { pts: 60, ch: 2 }, 5), 'inigo', D)).toMatchObject({ why: 'chapter', need: 6 });
    expect(friendStory(co('remedios', { pts: 60, ch: 4 }, BOOK1), 'remedios', D).ready).toBe(false);
    expect(friendStory({}, 'rosa', D).ready).toBe(false);
  });
  it('lo que la trama ya resolvió se cuenta como recuerdo', () => {
    expect(isMemory(co('rosa', {}, 2), 'rosa', 1)).toBe(false); expect(isMemory(co('rosa', {}, 3), 'rosa', 1)).toBe(true);
    expect(isMemory(co('marta', {}, 9), 'marta', 1)).toBe(false);
  });
});
