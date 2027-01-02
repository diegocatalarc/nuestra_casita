import { fogonFrame, forgeGame, project } from '../src/game/fogones';
import { describe, it, expect } from 'vitest';
import { buildSpot, fishStep, forgeStep, landStep, matesOf, otherSeed, seedPlant, isTired, MESA_STEPS, SEAT, STOOL, WOOD_NEED, forStory, lessonData, mayAuto, mesaStep, potStep, squareFor, SEED_REACH } from '../src/game/lessons';
import { generateWorld } from '../src/game/worldGen';
import { validateBuilding } from '../src/game/logic';
import { ALL_RECIPES, BUILDINGS, DECOR } from '../src/game/constants';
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

describe('lecciones del jardín y la fragua', () => {
  const NOW = 1e9, H = 3600000;
  it('no salen solas a quien ya conoce el oficio', () => {
    for (const id of ['fragua', 'tierra', 'semillas', 'pesca', 'construir']) expect(mayAuto({}, 'a', id, {}, { house: { type: 'house' } })).toBe(true);
    expect(mayAuto({ knack: { b: { ingot: 1 } } }, 'a', 'fragua')).toBe(false); expect(mayAuto({ compost: { n: 1 } }, 'a', 'tierra')).toBe(false);
    expect(mayAuto({ varBook: { miel: { by: 'b' } } }, 'a', 'semillas')).toBe(false); expect(mayAuto({ fishLog: { carp: 2 } }, 'a', 'pesca')).toBe(false);
    expect(mayAuto({}, 'a', 'construir', {}, { b: { type: 'porch', by: 'b' } })).toBe(false);
  });
  it('si la otra persona aprendió con la lección, a esta también le sale', () => {
    const l = (id) => ({ lessons: { b: { [id]: 'done' } } });
    expect(mayAuto({ ...l('pesca'), fishLog: { carp: 2 } }, 'a', 'pesca')).toBe(true);
    expect(mayAuto(l('construir'), 'a', 'construir', {}, { b: { type: 'porch', by: 'b' } })).toBe(true); expect(mayAuto(l('construir'), 'a', 'construir', {}, { b: { type: 'porch', by: 'a' } })).toBe(false);
  });
  it('forjar no cuenta como saber cocinar, ni al revés', () => {
    expect(mayAuto({ knack: { a: { ingot: 2, school: 1 } } }, 'a', 'olla', {})).toBe(true); expect(mayAuto({ knack: { a: { omelette: 2 } } }, 'a', 'fragua', {})).toBe(true);
  });
  it('en la fragua, el primer golpe espera; los otros, no', () => {
    const run = (g, n) => { for (let i = 0; i < n; i++) g.step(20); }, heat = (g) => { g.press(); while (g.v < 0.8) g.step(20); g.release(); };
    const g = forgeGame({ calm: true, patient: true }); heat(g); run(g, 1000); expect(g.n).toBe(0); expect(g.ring()).toBe(1);
    g.press(); expect(g.hits).toBe(1); run(g, 1000); expect(g.phase).toBe('end'); expect(g.hits).toBe(1);
    const e = forgeGame({ patient: true }); heat(e); run(e, 40); e.press(); expect([e.soft, e.done]).toEqual([1, false]); // antes de tiempo no cuenta
    const q = forgeGame({ calm: true, patient: true }); heat(q); run(q, 400); q.setPatient(false); run(q, 50); expect([q.n, q.done, q.last]).toEqual([0, false, '']); run(q, 300); expect(q.n).toBeGreaterThan(0); // al saltarla, el aro vuelve a empezar y ya no espera
    const p = forgeGame(); heat(p); run(p, 1000); expect(p.phase).toBe('end'); expect(p.hits).toBe(0); // sin lección, como siempre
  });
  it('pasos de la fragua y de la pesca', () => {
    expect(forgeStep({ phase: 'hold', down: true, zone: true })).toBe('now'); expect(forgeStep({ phase: 'strike', n: 0 })).toBe('first'); expect(forgeStep({ phase: 'strike', n: 2 })).toBe('beat'); expect(forgeStep({ phase: 'end', why: 'over' })).toBe('over');
    expect(['idle', 'wait', 'bite'].map((state) => fishStep({ state }))).toEqual(['cast', 'wait', 'bite']); expect(fishStep({ state: 'idle', got: 'carp' })).toBe('got');
  });
  it('la tierra: cada cosa que se hace tiene su respuesta', () => {
    const c = { type: 'lettuce', land: 20, landAt: NOW - 1, harvestedAt: NOW - 1, harvested: true, plantedAt: NOW - H }, s = (o, tool = 'interact', now = NOW) => landStep({ c: { ...c, ...o }, from: 20, since: NOW, crop: 'lettuce', tool, now });
    expect(isTired(c, NOW)).toBe(true); expect(s({})).toBe('look'); expect(s({}, 'plant')).toBe('change');
    const sown = (type) => s({ type, harvested: false, plantedAt: NOW + 5 }, 'plant', NOW + 9);
    expect([sown('lettuce'), sown('rose'), sown('carrot')]).toEqual(['same', 'flower', 'other']);
    expect(s({ land: 60, landAt: NOW + 5 }, 'plant', NOW + 9)).toBe('compost'); expect(s({}, 'interact', NOW + 5 * H)).toBe('rest');
  });
  it('propone sembrar una flor si queda; nunca lo mismo ni algo que haya que comprar', () => {
    expect(otherSeed({ lettuce: 4, carrot: 2, rose: 1 }, 'lettuce')).toBe('rose'); expect(otherSeed({ lettuce: 4, carrot: 2 }, 'lettuce')).toBe('carrot'); expect(otherSeed({ lettuce: 4, carrot: 0 }, 'lettuce')).toBe(null);
  });
  it('semillas: señala una planta madura y regada, y dice sus vecinas sin desvelar qué sale', () => {
    expect(matesOf('strawberry').sort()).toEqual(['carrot', 'lettuce']); expect(matesOf('corn')).toEqual([]);
    const ripe = (x, type, waters = 1) => ({ x, z: 0, type, plantedAt: 1, wateredAt: 1, waters }), me = { x: 0, z: 0 };
    expect(seedPlant({ a: ripe(1, 'carrot', 0), b: ripe(4, 'carrot') }, me, NOW).key).toBe('b'); expect(seedPlant({ a: ripe(1, 'carrot', 0) }, me, NOW)).toBe(null);
    expect(seedPlant({ a: ripe(30, 'carrot') }, me, NOW, SEED_REACH)).toBe(null); expect(seedPlant({ a: ripe(30, 'carrot') }, me, NOW).key).toBe('a'); // lejos: no sale sola
  });
  it('la silueta sale donde de verdad se puede construir, cerca y sin tapar a nadie', () => {
    const world = generateWorld(1234, {}), st = { buildings: {}, decor: {}, crops: {}, soil: {}, nodes: {}, couple: {} }, me = { x: 20, z: 24 };
    for (const type of ['porch', 'kitchen', 'barn'].filter((k) => BUILDINGS[k])) {
      const p = buildSpot(world, st, type, me, NOW, Math.PI / 4), { w, d } = BUILDINGS[type];
      expect(validateBuilding(world, st, type, p.x, p.z, NOW).ok).toBe(true); expect(Math.hypot(p.x + w / 2 - me.x, p.z + d / 2 - me.z)).toBeLessThan(14);
      expect(me.x > p.x - 1 && me.x < p.x + w + 1 && me.z > p.z - 1 && me.z < p.z + d + 1).toBe(false);
    }
  });
});
