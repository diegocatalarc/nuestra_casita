import { beforeEach, describe, expect, it } from 'vitest';
import { generateWorld, idx } from '../src/game/worldGen';
import { TOWN_CLEAR } from '../src/game/townLayout';
import { SITES, activeSites, deckY, openTrails, openWorld, placeSites, siteFits, siteLights, siteTaken, stepOut, touchesSite } from '../src/game/sites';
import { boatTileBlocked, findPath, rebuildCollision, tileBlocked } from '../src/game/movement';
import { validateBuilding, validateDecor, digSpots } from '../src/game/logic';
import { waystonesFor } from '../src/game/travel';
import { groundY } from '../src/game/sierra';
import { TILE } from '../src/game/constants';

const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true }, SEEDS = [123456, 4242, 777001, 5];
const sig = (l) => l.map((s) => [s.id, s.x, s.z, s.rot, s.front]), hash = (w) => { let h = 7; for (const v of w.tiles) h = (Math.imul(h, 31) + v) | 0; return [h, w.nodes.length, w.nodes.map((n) => n.key + n.v).join().length, w.pois.map((p) => p.id + p.x + p.z).join()]; };
const xz = (k) => k.split('_').map(Number), worlds = Object.fromEntries(SEEDS.map((s) => [s, openWorld(s, ALL)]));
const w0 = worlds[4242], save = (o = {}) => ({ world: w0, buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, nodes: {}, couple: { inventory: {} }, ...o }), site = (id, w = w0) => w.sites.find((s) => s.id === id);

describe('rincones de las cuatro zonas (el barrido grande: tools/sitios.mjs)', () => {
  beforeEach(() => rebuildCollision(w0, {}, {}, 0, null, w0.sites));
  it('los veinte, siempre en el mismo sitio, cumpliendo su terreno y sin depender de qué otras zonas hay', () => {
    for (const seed of SEEDS) {
      const base = generateWorld(seed, ALL), w = worlds[seed];
      expect(w.sites.map((s) => s.id).sort()).toEqual(SITES.map((s) => s.id).sort());
      expect(sig(placeSites(base))).toEqual(sig(w.sites));
      for (const z of ['coast', 'lake', 'deepwood', 'peak']) expect(sig(placeSites(generateWorld(seed, { [z]: true })))).toEqual(sig(w.sites.filter((s) => s.zone === z)));
      for (const s of w.sites) expect(siteFits(base, s, undefined, w.sites.filter((o) => o !== s && o.zone === s.zone)), `${seed} ${s.id}`).toBe(true);
    }
  });
  it('se llega a todos andando desde el poste de su zona, sin talar', () => {
    for (const seed of SEEDS) {
      const w = worlds[seed], posts = waystonesFor(w, { zones: ALL }); rebuildCollision(w, {}, {}, 0, null, w.sites);
      for (const s of w.sites) { const p = posts.find((q) => q.zone === s.zone); expect(tileBlocked(...s.front)).toBe(false); expect(findPath(p.x, p.z, ...s.front), `${seed} ${s.id}`).toBeTruthy(); }
    }
  });
  it('generateWorld no cambia: mismo terreno, y solo desaparecen nodos del hueco', () => {
    const a = generateWorld(4242, ALL), before = hash(a); placeSites(a); openWorld(4242, ALL); expect(hash(a)).toEqual(before); expect(hash(generateWorld(4242, ALL))).toEqual(before);
    expect(w0.tiles).toEqual(a.tiles); expect(w0.pois).toEqual(a.pois); expect(w0.zk).toBe(a.zk);
    const kept = new Set(w0.nodes.map((n) => n.key)), gone = a.nodes.filter((n) => !kept.has(n.key));
    expect(gone.length).toBeGreaterThan(5); for (const n of gone) { const k = `${n.x}_${n.z}`; expect(w0.cleared.has(k) ? n.x >= 80 || n.z >= 80 : TOWN_CLEAR.has(k)).toBe(true); expect(w0.byKey.has(n.key)).toBe(false); }
    expect(w0.nodes.length + gone.length).toBe(a.nodes.length);
  });
  it('sin esas zonas no hay ninguno, y el mundo es el de siempre', () => {
    const w = openWorld(4242, {}), g = generateWorld(4242, {}), nodes = g.nodes.filter((n) => !TOWN_CLEAR.has(`${n.x}_${n.z}`)), a = { ...g, nodes, tufts: g.tufts.filter((q) => !TOWN_CLEAR.has(`${Math.floor(q.x)}_${Math.floor(q.z)}`)), byTile: new Map(nodes.map((n) => [`${n.x}_${n.z}`, n])) }; expect(w.sites).toEqual([]); // salvo los solares del pueblo
    expect(hash(w)).toEqual(hash(a)); expect(digSpots(w, 4242, '2026-12-29')).toEqual(digSpots(a, 4242, '2026-12-29')); expect(activeSites({ world: w })).toEqual([]);
  });
  it('partida con cosas en la huella: manda lo de la gente, y vuelve al quedar libre', () => {
    const s = site('merendero'), [x, z] = xz(s.block[4]), k = `${x}_${z}`;
    const had = [{ buildings: { b: { type: 'terrace', x: x - 1, z: z - 1, w: 2, d: 2 } } }, { decor: { d: { type: 'sofa', x: x + 0.5, z: z + 0.5, rot: 0 } } }, { soil: { [k]: { x, z } } }, { crops: { [k]: { type: 'carrot', x, z } } }, { gifts: { g: { x: x + 0.4, z: z + 0.4, foundBy: null } } }];
    for (const o of had) {
      const st = save(o), list = activeSites(st); expect(siteTaken(s, st)).toBe(true); expect(list.map((q) => q.id)).not.toContain('merendero'); expect(list).toHaveLength(19);
      rebuildCollision(w0, {}, {}, 0, null, list); expect(tileBlocked(x, z)).toBe(false); expect(touchesSite(st, x, z)).toBe(false); // ni se cierra el paso ni se impide seguir usándolo
    }
    expect(activeSites(save())).toHaveLength(20);
    for (const o of [{ crops: { [k]: { type: 'carrot', harvested: true } } }, { gifts: { g: { x: x + 0.4, z: z + 0.4, foundBy: 'b' } } }, { decor: { d: { type: 'sofa', x: x + 12, z, rot: 0 } } }]) expect(activeSites(save(o))).toHaveLength(20);
  });
  it('la lista activa es la misma referencia mientras no cambie nada que le afecte', () => {
    const a = activeSites(save()); expect(activeSites(save({ crops: { '1_1': { type: 'carrot' } } }))).toBe(a);
  });
  it('en la huella libre no se construye ni se decora; al lado, sí', () => {
    const s = site('cartero'), [x, z] = xz(s.block[0]), st = save();
    expect(validateBuilding(w0, st, 'terrace', x, z, 0).reason).toMatch(/rincón/); expect(validateDecor(w0, st, 'sofa', x + 1, z + 1, 0, null, 0).reason).toMatch(/rincón/);
    expect(touchesSite(st, x - 1, z)).toBe(false); expect(touchesSite(st, x, z)).toBe(true);
  });
  it('a quien estaba de pie en la huella se le saca a la entrada, que se pisa', () => {
    for (const s of w0.sites) for (const k of s.block) { const [x, z] = xz(k), p = stepOut(w0.sites, x + 0.5, z + 0.5); expect(p).toEqual({ x: s.front[0] + 0.5, z: s.front[1] + 0.5 }); expect(tileBlocked(Math.floor(p.x), Math.floor(p.z))).toBe(false); }
    expect(stepOut(w0.sites, 20.5, 20.5)).toBe(null);
  });
  it('el embarcadero se pisa, está en alto y el bote no lo atraviesa', () => {
    const s = site('barquero'), end = xz(s.deck.at(-1)), out = end.map((v, i) => v + 0.5);
    expect(w0.tiles[idx(...end)]).toBe(TILE.WATER); expect(tileBlocked(...end)).toBe(false); expect(boatTileBlocked(...end)).toBe(true); for (const k of s.boat) expect(boatTileBlocked(...xz(k))).toBe(true);
    expect(deckY(s, ...out)).toBeCloseTo(0.175); expect(groundY(...out)).toBeCloseTo(0.175); expect(groundY(40, 40)).toBe(0); expect(findPath(...s.front.map((v) => v + 0.5), ...end)).toHaveLength(4);
    rebuildCollision(w0, {}, {}, 0, null, []); expect(tileBlocked(...end)).toBe(true); expect(groundY(...out)).toBe(0);
  });
  it('trece luces de noche', () => { expect(siteLights(w0.sites)).toHaveLength(13); });
  it('los de la Costa y el Lago siguen donde estaban (v63)', () => {
    const V63 = {
      5: ['pozas 105 8.5 105,10', 'salinas 103 17 104,19', 'botellas 104 44.5 105,46', 'cartero 88.5 12.5 89,14', 'cometas 90.5 36.5 91,38', 'barquero 25.5 93 25,92', 'cisnes 39 102.5 39,104', 'koi 31.5 112.5 32,114', 'lluvia 11.5 88 12,89', 'merendero 43.5 88.5 44,90'],
      4242: ['pozas 103 9.5 104,11', 'salinas 105 19 106,21', 'botellas 104 44.5 105,46', 'cartero 88.5 10.5 89,12', 'cometas 90.5 36.5 91,38', 'barquero 25.5 92 25,91', 'cisnes 41 102.5 41,104', 'koi 19.5 112.5 20,114', 'lluvia 11.5 88 12,89', 'merendero 43.5 87.5 44,89'],
      123456: ['pozas 103 9.5 104,11', 'salinas 104 17 105,19', 'botellas 103 44.5 104,46', 'cartero 88.5 12.5 89,14', 'cometas 90.5 36.5 91,38', 'barquero 25.5 92 25,91', 'cisnes 41 102.5 41,104', 'koi 37.5 112.5 38,114', 'lluvia 10.5 88 11,89', 'merendero 43.5 88.5 44,90'],
      777001: ['pozas 108 9.5 109,11', 'salinas 104 17 105,19', 'botellas 106 42.5 107,44', 'cartero 88.5 12.5 89,14', 'cometas 90.5 36.5 91,38', 'barquero 24.5 92 24,91', 'cisnes 41 101.5 41,103', 'koi 21.5 112.5 22,114', 'lluvia 9.5 86 10,87', 'merendero 43.5 88.5 44,90'],
    };
    for (const seed of SEEDS) expect(worlds[seed].sites.filter((s) => ['coast', 'lake'].includes(s.zone)).map((s) => `${s.id} ${s.x} ${s.z} ${s.front}`)).toEqual(V63[seed]);
  });
  it('paso entre árboles: solo si el Corro o la Cima estaban encerrados, de uno a tres, y entonces se llega', () => {
    const reach = (w, p, zone) => { const post = waystonesFor(w, { zones: ALL }).find((q) => q.zone === zone); rebuildCollision(w, {}, {}, 0, null, w.sites || []); return !!findPath(post.x, post.z, Math.floor(p.x), Math.floor(p.z), 2.2); };
    let shut = 0, open = 0;
    for (let i = 0; i < 24; i++) {
      const seed = 1 + i * 7919, base = generateWorld(seed, ALL), w = openWorld(seed, ALL);
      for (const [id, zone] of [['mushring', 'deepwood'], ['summit', 'peak']]) {
        const p = base.pois.find((q) => q.id === id), cut = openTrails(base, zone), was = reach(generateWorld(seed, { [zone]: true }), p, zone); // solo con su zona: comprar otra no devuelve ni quita árboles
        expect(openTrails(base, zone)).toEqual(cut); expect(cut.length).toBeLessThanOrEqual(3); if (was) { open++; expect(cut).toEqual([]); } else { shut++; expect(cut.length).toBeGreaterThan(0); }
        for (const k of cut) { expect(base.byTile.has(k)).toBe(true); expect(w.byTile.has(k)).toBe(false); expect(w.cleared.has(k)).toBe(true); }
        expect(reach(w, p, zone), `${seed} ${id}`).toBe(true);
      }
    }
    expect(shut).toBeGreaterThan(0); expect(open).toBeGreaterThan(shut);
  });
  it('paso entre árboles: da igual que uno esté talado o rebrote, y no estorba a quien esté encima', () => {
    const seed = Array.from({ length: 60 }, (_, i) => 1 + i * 7919).find((q) => openTrails(generateWorld(q, ALL), 'deepwood').length), base = generateWorld(seed, ALL), [k] = openTrails(base, 'deepwood'), n = base.byTile.get(k), w = openWorld(seed, ALL);
    for (const nodes of [{}, { [n.key]: { until: 50 } }, { [n.key]: { until: 1e15 } }]) { rebuildCollision(w, nodes, {}, 100, null, w.sites); expect(tileBlocked(...xz(k))).toBe(false); }
    expect(stepOut(w.sites, n.x + 0.5, n.z + 0.5)).toBe(null); expect(w.byKey.has(n.key)).toBe(false);
  });
});
