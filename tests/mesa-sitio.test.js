import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/game/worldGen';
import { ALL_RECIPES, HOUSE, START_INVENTORY, TILE } from '../src/game/constants';
import { idx } from '../src/game/worldGen';
import { MESA_SITES, blocksMesa, clearSpot, mesaCovered, mesaFits, pickMesa, touchesMesa } from '../src/game/mesaSite';
import { validateBuilding, validateDecor } from '../src/game/logic';
import { bagItems, bookSections, bookSpreads, groupOf, holdOrder, canPut, ghostsOf, gridFor, leftOf, matchGrid, moveCell, problemOf, putAt, smallNow, unitsOf } from '../src/game/mesa';
import { mesaFrame } from '../src/game/mesaView';

const world = generateWorld(4242, {});
const house = { house: { type: 'house', x: HOUSE.x, z: HOUSE.z, w: HOUSE.w, d: HOUSE.d } };
const base = (o = {}) => ({ buildings: house, decor: {}, crops: {}, soil: {}, nodes: {}, ...o });

describe('sitio de la mesa', () => {
  it('sin nada en medio, un sitio que cabe; y siempre el mismo', () => {
    for (const seed of [1, 7, 4242, 99999, 123456]) {
      const w = generateWorld(seed, {}), a = pickMesa(w, base()), b = pickMesa(generateWorld(seed, {}), base());
      expect(a).toEqual(b); expect(mesaFits(w, base(), a)).toBe(true);
    }
  });
  it('un edificio, un mueble o un cultivo encima la mandan al siguiente', () => {
    const a = pickMesa(world, base());
    const st = [
      base({ buildings: { ...house, k: { type: 'terrace', x: a.x + 1, z: a.z - 2, w: 3, d: 3 } } }),
      base({ decor: { s: { type: 'sofa', x: a.x + 1.5, z: a.z + 1, rot: 0 } } }),
      base({ crops: { [`${a.x}_${a.z}`]: { type: 'carrot' } } }), base({ soil: { [`${a.x + 1}_${a.z + 1}`]: { x: 1 } } }),
    ];
    for (const s of st) { const p = pickMesa(world, s); expect(p).not.toEqual(a); expect(mesaFits(world, s, p)).toBe(true); }
  });
  it('con todos los preferidos ocupados, encuentra otro sin pisar nada', () => {
    const buildings = { ...house }; MESA_SITES.forEach(([x, z], i) => { buildings['b' + i] = { type: 'terrace', x, z, w: 3, d: 2 }; });
    const s = base({ buildings }), p = pickMesa(world, s);
    expect(mesaFits(world, s, p)).toBe(true); expect(mesaCovered(s, p)).toBe(false);
    for (let z = 0; z < 2; z++) for (let x = 0; x < 3; x++) expect([TILE.GRASS, TILE.MEADOW]).toContain(world.tiles[idx(p.x + x, p.z + z)]);
  });
  it('no se construye ni se decora encima, y delante no se construye', () => {
    const mesa = pickMesa(world, base()), st = base({ couple: { mesa, inventory: {} } });
    expect(validateBuilding(world, st, 'terrace', mesa.x, mesa.z, 0).ok).toBe(false);
    expect(validateDecor(world, st, 'sofa', mesa.x + 1.5, mesa.z + 1, 0, null, 0).ok).toBe(false);
    expect(blocksMesa(st.couple, mesa.x, mesa.z + 2, 1, 1)).toBe(true); expect(touchesMesa(st.couple, mesa.x, mesa.z + 2, 1, 1)).toBe(false);
  });
  it('el visitante se aparta del frente', () => {
    const couple = { mesa: { x: 21, z: 17 } }, list = [[21.6, 19.6, 0.4], [19, 21, 0.4]];
    expect(clearSpot(list, couple, {})).toEqual(list[1]); expect(clearSpot(list, {}, {})).toEqual(list[0]);
  });
});

describe('tablero y bandeja', () => {
  const E = Array(9).fill(null);
  it('no deja poner más piezas que unidades', () => {
    const inv = { wood: 2 }; let c = putAt(putAt(E, 0, 'wood'), 1, 'wood');
    expect(canPut(inv, c, 'wood')).toBe(false); expect(canPut(inv, c, 'wood', 1)).toBe(true); expect(leftOf(inv, c, null)('wood')).toBe(0);
    c = moveCell(c, 1, 5); expect(c[1]).toBe(null); expect(c[5]).toBe('wood');
  });
  it('la cerca: resta de la bandeja lo que gasta y enseña en fantasma lo que falta', () => {
    const c = gridFor('s_fence'); expect(matchGrid(c)).toBe('s_fence');
    expect(leftOf({ wood: 30 }, c, 's_fence')('wood')).toBe(25);
    expect(ghostsOf({ wood: 3 }, c, 's_fence').filter(Boolean).length).toBe(2);
  });
  it('las unidades de cada casilla suman lo que pide la receta', () => {
    const c = gridFor('s_lamp'), u = unitsOf(c, 's_lamp'); expect(u.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(c.filter(Boolean).length);
  });
  it('la bandeja lleva los seis de siempre y lo que se tenga y sirva', () => {
    expect(bagItems({}).length).toBe(6); expect(bagItems({ plank: 1, lettuce: 4 })).toContain('plank'); expect(bagItems({ lettuce: 4 })).not.toContain('lettuce');
  });
  it('dice qué falta', () => {
    const st = { couple: { inventory: { ...START_INVENTORY }, recipes: {} }, decor: {}, crafts: {} };
    expect(problemOf(st, 's_fence')).toBe(null); expect(problemOf(st, 'd_stool').kind).toBe('station');
    expect(problemOf({ ...st, couple: { inventory: {} } }, 's_fence')).toMatchObject({ kind: 'lack', lack: [{ k: 'wood', short: 5 }] });
    const job = (i) => [i, { id: i, state: 'work', end: 1 }]; expect(problemOf({ ...st, crafts: Object.fromEntries(['a', 'b', 'c', 'd'].map(job)) }, 's_fence').kind).toBe('slots');
    expect(smallNow(st)).toContain('s_stool'); expect(smallNow(st)).not.toContain('s_fence');
  });
  it('el libro: con lo que llevas, falta poco y lo demás; y nada se pierde al paginar', () => {
    const st = { couple: { inventory: { wood: 3 }, recipes: {} }, decor: {}, crafts: {} }, all = bookSections(st, 'basic'); expect(all.map((s) => s.key)).toEqual(['can', 'near', 'more']);
    for (const s of all) for (const id of s.ids) expect(groupOf(st, id)).toBe(s.key);
    expect(all[0].ids.every((id) => !problemOf(st, id))).toBe(true); expect(all[1].ids).toContain('s_fence'); // le faltan 2 de 5
    for (const rows of [2, 3, 4, 999]) { const l = bookSpreads(all, rows); expect(l.flatMap((s) => [...s.left, ...s.right])).toEqual(all.flatMap((s) => s.ids)); for (const s of l) { expect(Math.max(s.left.length, s.right.length)).toBeLessThanOrEqual(rows); expect(s.heads[0].ids).toEqual(expect.arrayContaining(s.left)); if (s.right.length) expect(s.heads[1].ids).toEqual(expect.arrayContaining(s.right)); } }
  });
  it('mientras se mira, cada receta conserva su hueco; lo nuevo va al final de su apartado', () => {
    const st = (inventory, recipes = {}, decor = {}) => ({ couple: { inventory, recipes }, decor, crafts: {} }), a = bookSections(st({ wood: 9, cloth: 9 }), 'basic'), later = holdOrder(a, bookSections(st({}), 'basic'));
    expect(later).toBe(a); expect(holdOrder(undefined, a)).toBe(a);
    const loom = { l: { type: 'st_loom', x: 1, z: 1 } }, f = bookSections(st({}, {}, loom), 'find'), one = f[0].ids[0], known = holdOrder(f, bookSections(st({}, { [one]: true }, loom), 'find')); expect(known[0].ids).toEqual(f[0].ids); // la descubierta no deja hueco
    const more = holdOrder([{ key: 'can', ids: ['s_stool'] }], [{ key: 'can', ids: ['s_fence', 's_stool'] }, { key: 'near', ids: ['s_shelf'] }]); expect(more.map((s) => s.ids)).toEqual([['s_stool', 's_fence'], ['s_shelf']]);
  });
  it('«Descubrir» solo enseña lo que se puede probar, y «Taller» nunca está vacío', () => {
    const st = (decor) => ({ couple: { inventory: {}, recipes: {} }, decor, crafts: {} }), lines = ['st:carpentry', 'st:loom', 'st:forge', 'st:glass'];
    expect(bookSections(st({}), 'adv').flatMap((s) => s.ids)).toEqual(lines); expect(bookSections(st({}), 'find').at(-1).ids).toEqual(lines);
    const f = bookSections(st({ l: { type: 'st_loom', x: 1, z: 1 } }), 'find'); expect(f[0].ids.length).toBeGreaterThan(3); expect(f[0].ids.every((id) => ['loom', 'bench'].includes(ALL_RECIPES[id].station))).toBe(true); expect(f[1].ids).not.toContain('st:loom');
    expect(bookSections(st({ l: { type: 'st_loom', x: 1, z: 1 } }), 'adv').map((s) => s.key)).toEqual(['go', 'stations']);
  });
});

describe('encuadre', () => {
  it('casillas y botones caben y se pueden tocar en todas las pantallas', () => {
    for (const [w, h, safe] of [[1180, 820], [1024, 768], [820, 1180], [744, 1133], [390, 844], [360, 640], [844, 390], [844, 390, { left: 47, right: 47, bottom: 21 }], [667, 375], [1920, 1080], [900, 660]]) {
      const f = mesaFrame(w, h, safe);
      for (const [name, list] of Object.entries({ cells: f.cells, tray: f.tray, fab: [f.fab], tabs: f.tabs || [], arrows: [f.trayPrev, f.trayNext] })) for (const r of list) {
        const at = `${w}×${h} ${name}`;
        expect(r.w, at).toBeGreaterThanOrEqual(44); expect(r.h, at).toBeGreaterThanOrEqual(44);
        expect(r.x, at).toBeGreaterThanOrEqual(-1); expect(r.y, at).toBeGreaterThanOrEqual(-1); expect(r.x + r.w, at).toBeLessThanOrEqual(w + 1); expect(r.y + r.h, at).toBeLessThanOrEqual(h + 1);
      }
    }
  });
});
