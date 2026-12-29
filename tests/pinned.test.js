// Seguir una receta (📌): cuentas, piezas intermedias, de dónde sale cada cosa (sin prometer lo que está cerrado) y qué se hace al completarla.
import { describe, expect, it } from 'vitest';
import { ALL_RECIPES, BUILDINGS, DISHES, ITEMS } from '../src/game/constants';
import { knowsRecipe } from '../src/game/patterns';
import { cleanPin, fromText, makerOf, makerText, needRows, pinHint, pinLine, pinNeed, pinRows, pinSpots, pinView, sourceHint } from '../src/game/pinned';
import { hintsFor } from '../src/game/hints';
import { hintLabel } from '../src/ui/Hints';
import { generateWorld } from '../src/game/worldGen';
import { ISLE_DOCK } from '../src/game/austral';
import { SPOT } from '../src/game/sierra';

const now = Date.UTC(2026, 11, 28, 12), HOUR = 3600000, world = generateWorld(4242, ['east', 'south']);
const kitchen = { k: { type: 'kitchen', x: 5, z: 5, w: 4, d: 3 } }, stations = { a: { type: 'st_carpentry', x: 1, z: 1 }, b: { type: 'st_loom', x: 2, z: 1 }, c: { type: 'st_forge', x: 3, z: 1 }, d: { type: 'st_glass', x: 4, z: 1 } };
const game = (c = {}, rest = {}) => ({ user: { uid: 'u' }, region: 'valley', world, env: { season: 0, hour: 12 }, crops: {}, buildings: {}, decor: {}, animals: {}, crafts: {}, nodes: {}, soil: {},
  couple: { seed: 4242, startedAt: now - HOUR, coins: 100, inventory: {}, seeds: { lettuce: 5 }, members: ['u'], recipes: {}, mesa: { x: 26, z: 26 }, players: { u: { energy: 90, energyAt: now, full: 80, fullAt: now } }, stats: {}, ...c }, ...rest });
const ctx = (o = {}) => ({ now, hour: 12, uid: 'u', me: { x: 22, z: 23 }, npcPos: {}, sites: [], unlocked: () => true, company: false, ...o });
const pin = (kind, id) => ({ kind, id, at: now - 1000 });
const row = (rows, k) => rows.find((r) => r.k === k);

describe('lo que se guarda', () => {
  it('solo se acepta algo que exista y se pueda hacer', () => {
    expect(cleanPin(pin('recipe', 's_fence'))).toMatchObject({ id: 's_fence' });
    for (const p of [null, 3, {}, pin('recipe', 'nada'), pin('otra', 's_fence'), pin('build', 'house'), pin('toString', 'x'), { kind: 'dish' }]) expect(cleanPin(p)).toBe(null);
  });
});
describe('cuentas', () => {
  it('lo que hay y lo que falta, sin pasarse de lo pedido', () => {
    const [w] = pinRows(game({ inventory: { wood: 3 } }), pin('recipe', 's_fence')); expect(w).toMatchObject({ need: 5, have: 3, left: 2 });
    expect(pinRows(game({ inventory: { wood: 99 } }), pin('recipe', 's_fence'))[0]).toMatchObject({ have: 5, left: 0 });
  });
  it('una pieza intermedia dice con qué se hace, por tandas', () => {
    const [p] = needRows(game({ inventory: { wood: 2 } }), { plank: 3 }); // cada tanda da 2 con 3 de madera
    expect(p.maker).toMatchObject({ id: makerOf('plank'), runs: 2, known: true }); expect(p.maker.parts[0]).toMatchObject({ k: 'wood', need: 6, have: 2, left: 4 });
    expect(makerText(p.maker)).toMatch(/se hace en la mesa con 6.🪵/);
  });
  it('no cuenta dos veces la misma madera', () => {
    const rows = needRows(game({ inventory: { wood: 5 } }), { plank: 2, wood: 4 }); expect(row(rows, 'wood').have).toBe(4); expect(row(rows, 'plank').maker.parts[0]).toMatchObject({ have: 1, left: 2 });
  });
  it('lo que se está haciendo no se vuelve a pedir', () => {
    const st = game({}, { crafts: { j: { id: 'j', recipe: makerOf('plank'), state: 'work', end: now + 60000, start: now } } }), v = needRows(st, { plank: 2 })[0];
    expect(v).toMatchObject({ coming: 2, left: 0, have: 0, maker: null });
  });
  it('si solo quedan ⭐ se puede cocinar igual, y se avisa', () => {
    const st = game({ inventory: { lettuce: 3, tomato: 3 }, premium: { lettuce: 3 } }), d = Object.keys(DISHES).find((k) => DISHES[k].need.lettuce);
    expect(row(pinRows(st, pin('dish', d)), 'lettuce').have).toBeGreaterThan(0);
    const kept = row(pinRows({ ...st, cookBest: false }, pin('dish', d)), 'lettuce'); expect(kept.have).toBe(kept.need); expect(kept.spend).toBe(kept.need);
  });
});
describe('qué toca ahora', () => {
  it('madera: el árbol más cercano, con marcas alrededor que no se amontonan', () => {
    const st = game(), v = pinView(st, ctx(), pin('recipe', 's_fence')); expect(v.next.action).toMatchObject({ type: 'node', node: 'tree' }); expect(pinLine(v)).toMatchObject({ have: 0, need: 5 });
    const s = pinSpots(st, ctx(), v); expect(s.length).toBeGreaterThan(1); expect(s[0].key).toBe(v.next.action.key);
    for (const a of s) for (const b of s) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(3);
  });
  it('todo recogido: cuándo vuelve, sin botón', () => {
    const nodes = Object.fromEntries(world.nodes.filter((n) => n.type === 'tree').map((n) => [n.key, { until: now + 5 * 60000 }])), h = sourceHint(game({}, { nodes }), ctx(), 'wood', 1);
    expect(h.action).toBe(null); expect(h.how).toMatch(/5 min/);
  });
  it('un material de receta por descubrir no enseña con qué se hace', () => {
    const it = Object.keys(ITEMS).find((k) => makerOf(k) && !knowsRecipe(game().couple, makerOf(k)) && !ALL_RECIPES[makerOf(k)].work), st = game({}, { decor: stations }), [r] = needRows(st, { [it]: 1 });
    expect(r.maker).toMatchObject({ known: false, parts: [] }); expect(makerText(r.maker)).toMatch(/falta descubrir/); expect(fromText(it, st.couple)).toMatch(/falta descubrir/);
  });
  it('sin la estación: su nombre de verdad', () => { const id = Object.keys(ALL_RECIPES).find((k) => ALL_RECIPES[k].station === 'loom'), v = pinView(game({ inventory: { ...ALL_RECIPES[id].in } }), ctx(), pin('recipe', id)); expect(v.next.how).toMatch(/Telar/); expect(v.next.done).toBeUndefined(); });
  it('lo cerrado se dice y no lleva a ninguna parte', () => {
    const h = sourceHint(game(), ctx(), 'slate', 1); expect(h.action).toBe(null); expect(h.how).toMatch(/más adelante/);
    const g = sourceHint(game(), ctx({ unlocked: (f) => f !== 'market' }), 'sunflower', 1); expect(g.action).toBe(null); expect(g.how).toMatch(/capítulo/);
  });
  it('completa: a la mesa, a la olla o a construir', () => {
    const full = (kind, id, rest) => pinView(game({ inventory: { ...pinNeed(pin(kind, id)) } }, rest), ctx(), pin(kind, id)).next;
    expect(full('recipe', 's_fence')).toMatchObject({ done: true, action: { type: 'mesa', opts: { recipe: 's_fence' } } });
    const d = Object.keys(DISHES)[0]; expect(full('dish', d, { buildings: kitchen })).toMatchObject({ done: true, action: { type: 'pot', dish: d } });
    expect(full('dish', d).done).toBeUndefined(); // sin cocina no está lista
    expect(full('build', 'kitchen')).toMatchObject({ done: true, action: { type: 'build', id: 'kitchen' } });
  });
  it('desde la isla o la Sierra, completa es volver antes al Valle', () => {
    for (const at of [{ x: ISLE_DOCK.x, z: ISLE_DOCK.z }, { x: SPOT.gate.x, z: SPOT.gate.z }]) { const n = pinView(game({ inventory: { wood: 5 } }), ctx({ me: at }), pin('recipe', 's_fence')).next; expect(['ferry', 'pass', 'tunnel']).toContain(n.action?.type); }
  });
});
describe('todo se puede seguir', () => {
  it('cada receta, plato y edificio da filas, algo que hacer y textos sin huecos', () => {
    const all = [...Object.keys(ALL_RECIPES).map((k) => pin('recipe', k)), ...Object.keys(DISHES).map((k) => pin('dish', k)), ...Object.keys(BUILDINGS).filter((k) => !BUILDINGS[k].fixed).map((k) => pin('build', k))];
    for (const p of all) for (const st of [game(), game({}, { decor: stations, buildings: kitchen }), game({ inventory: { ...pinNeed(p) } })]) for (const c of [ctx(), ctx({ unlocked: () => false }), ctx({ me: { x: SPOT.gate.x, z: SPOT.gate.z } })]) {
      const v = pinView(st, c, p), at = `${p.kind} ${p.id}`; expect(v.rows.length, at).toBeGreaterThan(0); expect(v.next, at).toBeTruthy();
      expect(`${v.next.how} ${v.also} ${v.label}`, at).not.toMatch(/undefined|NaN|\{\d\}/); if (v.next.action) expect(hintLabel(v.next.action), at).toBeTruthy();
      expect(v.next.how, at).not.toMatch(/Mira en 🎒 Mochila/); // siempre se dice de dónde sale
    }
  });
  it('y es la primera pista', () => { const h = hintsFor(game(), ctx({ pin: pin('recipe', 's_fence') })); expect(h[0].id).toMatch(/^pin\./); expect(h[0].action).toBeTruthy(); expect(pinHint(game(), ctx(), null)).toBe(null); });
});
