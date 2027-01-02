// Libro II: empieza solo al terminar el I, abre la isla y guía hasta el transbordador.
import { describe, it, expect } from 'vitest';
import { CHAPTERS, BOOK1 } from '../src/game/story/chapters';
import { evalCondition, presenceMet, PLACES } from '../src/game/story/conditions';
import { dueScenes, guidePos, objectiveFor, stepTarget } from '../src/game/story/director';
import { generateWorld } from '../src/game/worldGen';
import { ISLE_DOCK, valleyDock, inIsle } from '../src/game/austral';
import { DISHES, ITEMS, PRICES } from '../src/game/constants';

const claimed = Object.fromEntries(CHAPTERS.slice(0, BOOK1).map((c) => [c.id, true]));
const state = (story) => ({ couple: { story: { chapter: 8, steps: {}, base: {}, claimed, pieces: 5, flags: {}, ...story }, inventory: {}, stats: {}, friends: {}, discovered: {} } });
const at = (p, q = p, o = {}) => ({ me: p, others: [q], hour: 12, ...o });
describe('Libro II', () => {
  it('una partida que ya terminó el Libro I ve solo la primera escena del II', () => {
    expect(dueScenes(state({}), new Set()).play).toEqual(['d1.intro']);
    const o = objectiveFor(state({})); expect(o.num).toBe(1); expect(o.npc).toBe('remedios');
  });
  it('lugares: con otra persona allí o a solas si no hay nadie más, y el mirador solo de noche', () => {
    const w = generateWorld('abc123', {}), dock = valleyDock(w), T = (what) => ({ type: 'together', what });
    expect(presenceMet(T('dock'), at(dock, dock, { dock }))).toBe(true); expect(presenceMet(T('dock'), at(dock, { x: 60, z: 60 }, { dock }))).toBe(false); expect(presenceMet(T('dock'), at(dock))).toBe(false);
    for (const k of ['beach', 'home']) { expect(presenceMet(T(k), at(PLACES[k]))).toBe(true); expect(presenceMet(T(k), at(PLACES[k], { x: 60, z: 60 }))).toBe(false); expect(presenceMet(T(k), { ...at(PLACES[k]), others: [] })).toBe(true); }
    expect(presenceMet(T('stars'), at(PLACES.stars))).toBe(false); expect(presenceMet(T('stars'), at(PLACES.stars, PLACES.stars, { hour: 22 }))).toBe(true);
    expect(inIsle(PLACES.beach.x, PLACES.beach.z)).toBe(true);
  });
  it('descubrir cuenta solo rincones de la isla', () => {
    const c = { type: 'discover', n: 3 }, s = state({}); s.couple.discovered = { lighthouse: 1, aus_rock: 1, aus_hut: 1 };
    expect(evalCondition(c, s)).toEqual({ done: false, progress: 2, target: 3 }); s.couple.discovered.aus_pond = 1; expect(evalCondition(c, s).done).toBe(true);
  });
  it('la flecha lleva al transbordador si el objetivo está al otro lado', () => {
    const w = generateWorld('abc123', { austral: true }), mat = { npc: 'matilda' }, rem = { npc: 'remedios' };
    expect(guidePos(mat, {}, w, 20)).toEqual({ ...valleyDock(w), ferry: true }); expect(guidePos(mat, {}, w, 224).x).toBeGreaterThan(200);
    expect(guidePos(rem, {}, w, 224)).toEqual({ ...ISLE_DOCK, ferry: true }); expect(guidePos(rem, {}, w, 20).ferry).toBeUndefined();
    expect(guidePos({ place: 'dock' }, {}, w, 20)).toEqual(valleyDock(w));
  });
  it('todo paso de sitio tiene flecha y los platos nuevos se pueden vender', () => {
    for (const c of CHAPTERS.slice(BOOK1)) for (const s of c.steps) if (['together', 'talk', 'deliver', 'discover'].includes(s.cond.type)) expect(stepTarget(c, s), c.id + s.id).toBeTruthy();
    for (const k of ['pavlova', 'lamington']) { expect(PRICES[k]).toBeGreaterThan(0); expect(ITEMS[k].emoji).toBeTruthy(); expect(Object.keys(DISHES[k].need).length).toBeGreaterThan(1); }
  });
});
