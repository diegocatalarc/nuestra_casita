// Semillas y variedades: reglas puras (los dos a la vez, en once.test.js; jugado, en tests/e2e/semillas.mjs).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CROPS, ITEMS } from '../src/game/constants';
import { growRate, premiumChance, rollRisk } from '../src/game/garden';
import { landAfter } from '../src/game/soil';
import { lampGlow } from '../src/scene/Crops';
import { areNeighbors, cleanName, cropName, crossOf, crossPlan, crossesFor, pickedCrop, pickedVariety, savePlan, seedBlock, VARIETIES, varietyName, varietyOf } from '../src/game/varieties';

const now = 1e12, ripe = (type, x, z, o = {}) => ({ id: `${x}_${z}`, type, x, z, plantedAt: now - 9e6, wateredAt: now - 9e6, rate: 1, waters: 1, harvested: false, cured: false, risk: null, ...o });
const vr = (id) => ({ vr: { id, at: now - 9e6 } });
const incs = (ops) => Object.fromEntries(ops.filter((o) => o.op === 'inc').map((o) => [o.field, o.by]));

describe('variedades', () => {
  it('cada una es un cultivo que ya existe y no entra en la lista de cultivos', () => {
    for (const [id, v] of Object.entries(VARIETIES)) {
      expect(CROPS[id]).toBeUndefined(); expect(ITEMS[id]).toBeUndefined(); expect(v.parents).toContain(v.crop); expect(v.parents[0]).toBe(v.crop);
      for (const p of v.parents) { expect(CROPS[p]).toBeTruthy(); expect(CROPS[p].rare).toBeFalsy(); expect(CROPS[p].shade).toBeFalsy(); } // se pueden descubrir desde el principio
      for (const k of Object.keys(v.more || {})) expect(ITEMS[k]).toBeTruthy();
      expect([...v.label].length).toBeLessThanOrEqual(20);
    }
  });
  it('cruzar no depende del orden y solo cuatro parejas dan algo', () => {
    const ids = Object.keys(CROPS), got = new Set(); let n = 0;
    for (const a of ids) for (const b of ids) { expect(crossOf(a, b)).toBe(crossOf(b, a)); if (crossOf(a, b)) { n++; got.add(crossOf(a, b)); } }
    expect(n).toBe(8); expect(got.size).toBe(4); expect(crossOf('carrot', 'carrot')).toBe(null);
  });
  it('la variedad solo vale para esta siembra', () => {
    expect(varietyOf(ripe('carrot', 0, 0, vr('miel')))).toBe('miel');
    expect(varietyOf({ ...ripe('lettuce', 0, 0, vr('miel')), plantedAt: now })).toBe(null); // otra persona, con la versión anterior, sembró encima
    for (const c of [undefined, null, {}, ripe('carrot', 0, 0), ripe('carrot', 0, 0, { vr: null }), ripe('carrot', 0, 0, { vr: { id: 'otra', at: now - 9e6 } })]) expect(varietyOf(c)).toBe(null);
  });
  it('lo elegido en la barra: variedad o cultivo', () => {
    expect([pickedVariety('vr:miel'), pickedCrop('vr:miel')]).toEqual(['miel', 'carrot']); expect([pickedVariety('carrot'), pickedCrop('carrot')]).toEqual([null, 'carrot']);
    expect(pickedVariety('vr:nada')).toBe(null); expect(pickedCrop('save')).toBe('save');
  });
  it('da semilla la planta madura que alguien regó mientras crecía y que no se ha perdido', () => {
    expect(seedBlock(ripe('carrot', 0, 0), now)).toBe(null); expect(seedBlock(ripe('carrot', 0, 0, { waters: 0 }), now)).toBe('dry');
    expect(seedBlock(ripe('carrot', 0, 0, { waters: undefined }), now)).toBe('dry'); // plantas de antes de que se contaran los riegos
    expect(seedBlock(ripe('carrot', 0, 0, { wateredAt: now - 6e4 }), now)).toBe('young'); expect(seedBlock(ripe('carrot', 0, 0, { harvested: true }), now)).toBe('empty');
    expect(seedBlock(ripe('carrot', 0, 0, { risk: 'pest' }), now)).toBe('lost'); expect(seedBlock(ripe('carrot', 0, 0, { risk: 'pest', cured: true }), now)).toBe(null);
    expect(seedBlock(undefined, now)).toBe('empty'); expect(seedBlock({ type: null, harvested: true }, now)).toBe('empty');
  });
  it('vecinas: las cuatro de los lados, no las de las esquinas', () => {
    const list = [ripe('strawberry', 5, 5), ripe('carrot', 5, 4), ripe('lettuce', 6, 5, { waters: 0 }), ripe('tomato', 5, 6), ripe('carrot', 6, 6)], crops = Object.fromEntries(list.map((c) => [c.id, c]));
    expect(crossesFor(crops, crops['5_5'], now).map((o) => [o.c.id, o.id, o.block])).toEqual([['5_4', 'miel', null], ['6_5', 'nieve', 'dry']]);
    expect(areNeighbors({ x: 1, z: 1 }, { x: 2, z: 2 })).toBe(false);
  });
  it('guardar semilla: dos de lo mismo, de la variedad si lo es', () => {
    const c = ripe('carrot', 0, 0), m = ripe('carrot', 0, 0, vr('miel'));
    expect(incs(savePlan(c, now)({}, c))).toEqual({ 'seeds.carrot': 2, 'inventory.scraps': 1 }); expect(incs(savePlan(m, now)({}, m))).toEqual({ 'varSeeds.miel': 2, 'inventory.scraps': 1 });
    expect(savePlan(c, now)({}, null)).toBe('done'); expect(savePlan(c, now)({}, { ...c, harvested: true })).toBe('done'); expect(savePlan(c, now)({}, { ...c, plantedAt: now })).toBe('done');
  });
  it('cruzar: se gastan las dos o ninguna, y el cuaderno se escribe una sola vez', () => {
    const a = ripe('strawberry', 0, 0, vr('nieve')), b = ripe('carrot', 1, 0), plan = crossPlan([a, b], 'ana', now), ops = plan({}, [a, b]); // una variedad cuenta como su madre
    expect(ops.filter((o) => o.op === 'set').map((o) => [o.id, o.data.harvested])).toEqual([['0_0', true], ['1_0', true]]); expect(incs(ops)).toEqual({ 'varSeeds.miel': 2, 'inventory.scraps': 2 });
    expect(ops.find((o) => o.op === 'patch').data).toEqual({ 'varBook.miel': { at: now, by: 'ana' } }); expect(plan({ varBook: { miel: { at: 1, by: 'beto', name: 'Sol' } } }, [a, b]).some((o) => o.op === 'patch')).toBe(false);
    expect(plan({}, [a, { ...b, harvested: true }])).toBe('done'); expect(plan({}, [null, b])).toBe('done');
    const far = ripe('carrot', 3, 0); expect(crossPlan([a, far], 'ana', now)({}, [a, far])).toBe('done');
  });
  it('efectos: miel ⭐ con tope, nieve en invierno, y la tierra se cansa como con la madre', () => {
    const c = ripe('carrot', 0, 0), m = { ...c, ...vr('miel') };
    expect(premiumChance({}, m) - premiumChance({}, c)).toBeCloseTo(0.25); expect(premiumChance({ skills: { farm: 1e9 } }, { ...m, waters: 3, land: 100 }, true)).toBeLessThanOrEqual(0.95);
    expect(growRate('strawberry', null, 3, {}, 20, 20)).toBe(0.5); expect(growRate('strawberry', 'nieve', 3, {}, 20, 20)).toBe(1); expect(growRate('strawberry', 'nieve', 2, {}, 20, 20)).toBe(0.5); expect(growRate('strawberry', 'nieve', 0, {}, 20, 20)).toBe(1);
    expect(growRate('strawberry', 'nieve', 3, { g: { type: 'greenhouse', x: 19, z: 19, w: 3, d: 3 } }, 20, 20)).toBe(1.5); expect(growRate('strawberry', 'nieve', 1, {}, 220, 80)).toBe(1); // en la isla, invierno en verano
    expect(rollRisk('strawberry', 3, false, {}, 0.3)).toBe('frost'); for (let r = 0; r < 1; r += 0.05) expect(rollRisk('strawberry', 3, false, {}, r, 'nieve')).not.toBe('frost');
    expect(landAfter({ ...m, harvested: true, land: 70, harvestedAt: now }, 'carrot', now)).toBe(45);
  });
  it('nombres: el elegido manda; vacío o igual al de fábrica, el de fábrica', () => {
    expect(cleanName('miel', '  Sol   de  mayo ')).toBe('Sol de mayo'); expect(cleanName('miel', '')).toBe(null); expect(cleanName('miel', VARIETIES.miel.label)).toBe(null); expect([...cleanName('miel', '🌞'.repeat(40))].length).toBe(20);
    const book = { varBook: { miel: { name: 'Sol' } } }; expect(varietyName(book, 'miel')).toBe('Sol'); expect(varietyName({}, 'miel')).toBe(VARIETIES.miel.label); expect(varietyName({ varBook: { miel: { name: null } } }, 'miel')).toBe(VARIETIES.miel.label);
    expect(cropName(book, ripe('carrot', 0, 0, vr('miel')))).toBe('Sol'); expect(cropName(book, ripe('carrot', 0, 0))).toBe(CROPS.carrot.label);
  });
  it('dibujo: dos fases por variedad, la luz del farol y solo de noche', () => {
    const b = fs.readFileSync('src/assets/places/semillas.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), tris = Object.fromEntries(j.meshes.map((m) => [m.name, j.accessors[m.primitives[0].indices].count / 3]));
    for (const id of Object.keys(VARIETIES)) for (const f of [2, 3]) { expect(tris[id + f], id + f).toBeGreaterThan(100); expect(tris[id + f], id + f).toBeLessThan(3000); }
    expect(Object.keys(tris).filter((k) => k.includes('luz'))).toEqual(['farol3.luz']); expect(b.length).toBeLessThan(700 * 1024);
    expect([12, 18, 19, 21, 3].map(lampGlow)).toEqual([0, 0, 0.5, 0.9, 0.9]);
  });
});
