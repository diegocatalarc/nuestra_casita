import { fogonFrame, project } from '../src/game/fogones';
import { describe, it, expect } from 'vitest';
import { MESA_STEPS, SEAT, STOOL, WOOD_NEED, forStory, lessonData, mayAuto, mesaStep, potStep, squareFor } from '../src/game/lessons';
import { ALL_RECIPES, DECOR } from '../src/game/constants';
import { gridFor, knowsRecipe } from '../src/game/patterns';

const E = Array(9).fill(null), W = (...at) => E.map((_, i) => (at.includes(i) ? 'wood' : null));
const step = (o) => mesaStep({ cells: E, held: null, wood: 30, ...o });

describe('a quién le sale sola', () => {
  const fresh = { stats: {}, players: {} };
  it('en una casita nueva, una vez por persona', () => {
    expect(mayAuto(fresh, 'a', 'mesa', {})).toBe(true); expect(mayAuto(fresh, 'a', 'olla', {})).toBe(true);
    for (const how of ['made', 'done', 'skip']) { const c = { ...fresh, lessons: { a: { mesa: how } } }; expect(mayAuto(c, 'a', 'mesa', {})).toBe(false); expect(mayAuto(c, 'a', 'olla', {})).toBe(true); }
  });
  it('nunca en una casita que ya fabricaba o cocinaba', () => {
    expect(mayAuto({ stats: { '2026-W40': { craft: 2 } } }, 'a', 'mesa', {})).toBe(false);
    expect(mayAuto(fresh, 'a', 'mesa', { k: { state: 'work', by: 'b', recipe: 's_fence' } })).toBe(false);
    expect(mayAuto({ skills: { cook: 4 } }, 'a', 'olla', {})).toBe(false);
    expect(mayAuto({ knack: { b: { omelette: 1 } } }, 'a', 'olla', {})).toBe(false);
  });
  it('lo que fabrica o cocina quien ya tuvo la suya no se la quita a la otra persona', () => {
    const c = { stats: { w: { craft: 3 } }, skills: { cook: 8 }, knack: { a: { omelette: 2 } }, lessons: { a: { mesa: 'done', olla: 'skip' } } };
    expect(mayAuto(c, 'b', 'mesa', { k: { state: 'work', by: 'a' } })).toBe(true); expect(mayAuto(c, 'b', 'olla', {})).toBe(true);
    expect(mayAuto(c, 'b', 'mesa', { k: { state: 'work', by: 'b' } })).toBe(false);
    expect(mayAuto({ ...c, knack: { ...c.knack, b: { omelette: 1 } } }, 'b', 'olla', {})).toBe(false);
  });
  it('sin partida o sin persona, nada', () => { expect(mayAuto(null, 'a', 'mesa')).toBe(false); expect(mayAuto(fresh, undefined, 'mesa')).toBe(false); });
  it('se apunta con la ruta de esa persona y nada más', () => { expect(lessonData('u1', 'mesa', 'done')).toEqual({ 'lessons.u1.mesa': 'done' }); });
});

describe('pasos de la mesa', () => {
  it('de la bandeja al jardín', () => {
    expect(step()).toBe('take'); expect(step({ held: 'wood' })).toBe('place'); expect(step({ held: 'wood', cells: W(0, 1, 3) })).toBe('place');
    expect(step({ cells: W(0, 1) })).toBe('take'); expect(step({ cells: W(0, 1, 3, 4) })).toBe('make');
    expect(step({ made: true, job: true })).toBe('wait'); expect(step({ made: true, seats: 1 })).toBe('seat');
    expect(step({ made: true, job: true, seats: 1 })).toBe('wait'); expect(step({ made: true, cells: gridFor('s_fence') })).toBe('wait'); // probar otra receta mientras tanto no lo cambia
  });
  it('vale cualquier cuadrado de la mesa', () => {
    for (const q of [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]]) { expect(step({ cells: W(...q) })).toBe('make'); expect(squareFor(W(q[0], q[3]))).toEqual(q); }
  });
  it('avisa si con lo puesto no sale un taburete', () => {
    expect(step({ cells: W(0, 1, 2) })).toBe('wrong'); expect(step({ cells: W(0, 8), held: 'wood' })).toBe('wrong');
    expect(step({ cells: E.map((_, i) => (i ? null : 'stone')) })).toBe('wrong');
  });
  it('sin madera, propone ir a por ella y espera', () => { expect(step({ wood: 3 })).toBe('gather'); expect(step({ wood: 3, held: 'wood', cells: W(0) })).toBe('gather'); expect(step({ wood: 4 })).toBe('take'); });
  it('la receta de la lección es la de siempre', () => {
    expect(WOOD_NEED).toBe(4); expect(ALL_RECIPES[STOOL].out).toEqual({ [SEAT]: 1 }); expect(DECOR[SEAT].craft).toBeTruthy(); expect(ALL_RECIPES[STOOL].station).toBe('bench'); expect(knowsRecipe({}, STOOL)).toBe(true); expect(MESA_STEPS).toHaveLength(5);
  });
});

describe('pasos de la olla', () => {
  it('siguen al gesto', () => {
    expect(potStep({ phase: 'hold' })).toBe('start'); expect(potStep({ phase: 'hold', down: true })).toBe('stir'); expect(potStep({ phase: 'hold', down: true, zone: true })).toBe('now');
    expect(potStep({ phase: 'steam' })).toBe('steam'); expect(potStep({ phase: 'steam', gold: true })).toBe('gold'); expect(potStep({ phase: 'end', good: true })).toBe('good'); expect(potStep({ phase: 'end', good: false })).toBe('bad');
  });
  it('la tortilla del capítulo 2 no se ofrece para comer; después, sí', () => {
    const c = (steps, chapter = 2) => ({ story: { chapter, steps } });
    expect(forStory(c({}), 'omelette')).toBe(true); expect(forStory(c({}), 'carrotsoup')).toBe(false); expect(forStory(c({ c2: { c: { done: true } } }), 'omelette')).toBe(false); expect(forStory(c({}, 3), 'omelette')).toBe(false); expect(forStory({}, 'omelette')).toBe(false);
  });
});

describe('la olla deja sitio a quien enseña', () => {
  it('la olla queda fuera de la tarjeta y dentro de la pantalla', () => {
    for (const [w, h] of [[390, 844], [360, 640], [844, 390], [820, 1180], [1024, 768], [1180, 820], [1440, 900]]) {
      const f = fogonFrame('olla', w, h, 0, true), [l, y] = project(f, [-0.81, 1, 0]), [r] = project(f, [0.81, 1, 0]);
      expect(l).toBeGreaterThan(f.left + 14); expect(r).toBeLessThan(w - 4); expect(y - 0.7 * f.u).toBeGreaterThan(f.top + 40); expect(y).toBeLessThan(h - 90);
    }
  });
  it('sin lección, el encuadre es el de siempre', () => { for (const [w, h] of [[390, 844], [844, 390]]) expect(fogonFrame('olla', w, h, 0, false)).toMatchObject({ top: 0, left: 0, cx: w / 2 }); });
});
