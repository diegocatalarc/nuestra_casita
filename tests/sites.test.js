import { beforeEach, describe, expect, it } from 'vitest';
import { generateWorld, idx } from '../src/game/worldGen';
import { SITES, activeSites, deckY, openWorld, placeSites, siteFits, siteLights, siteTaken, stepOut, touchesSite } from '../src/game/sites';
import { boatTileBlocked, findPath, rebuildCollision, tileBlocked } from '../src/game/movement';
import { validateBuilding, validateDecor, digSpots } from '../src/game/logic';
import { waystonesFor } from '../src/game/travel';
import { groundY } from '../src/game/sierra';
import { TILE } from '../src/game/constants';

const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true }, SEEDS = [123456, 4242, 777001, 5];
const sig = (l) => l.map((s) => [s.id, s.x, s.z, s.rot, s.front]), hash = (w) => { let h = 7; for (const v of w.tiles) h = (Math.imul(h, 31) + v) | 0; return [h, w.nodes.length, w.nodes.map((n) => n.key + n.v).join().length, w.pois.map((p) => p.id + p.x + p.z).join()]; };
const xz = (k) => k.split('_').map(Number), worlds = Object.fromEntries(SEEDS.map((s) => [s, openWorld(s, ALL)]));
const w0 = worlds[4242], save = (o = {}) => ({ world: w0, buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, nodes: {}, couple: { inventory: {} }, ...o }), site = (id, w = w0) => w.sites.find((s) => s.id === id);

describe('rincones de la Costa y el Lago (el barrido grande: tools/sitios.mjs)', () => {
  beforeEach(() => rebuildCollision(w0, {}, {}, 0, null, w0.sites));
  it('los diez, siempre en el mismo sitio, cumpliendo su terreno y sin depender de qué otras zonas hay', () => {
    for (const seed of SEEDS) {
      const base = generateWorld(seed, ALL), w = worlds[seed];
      expect(w.sites.map((s) => s.id).sort()).toEqual(SITES.map((s) => s.id).sort());
      expect(sig(placeSites(base))).toEqual(sig(w.sites));
      for (const z of ['coast', 'lake']) expect(sig(placeSites(generateWorld(seed, { [z]: true })))).toEqual(sig(w.sites.filter((s) => s.zone === z)));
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
    expect(gone.length).toBeGreaterThan(5); for (const n of gone) { expect(w0.cleared.has(`${n.x}_${n.z}`)).toBe(true); expect(n.x >= 80 || n.z >= 80).toBe(true); expect(w0.byKey.has(n.key)).toBe(false); }
    expect(w0.nodes.length + gone.length).toBe(a.nodes.length);
  });
  it('sin la Costa ni el Lago no hay ninguno, y el mundo es el de siempre', () => {
    const w = openWorld(4242, {}), a = generateWorld(4242, {}); expect(w.sites).toEqual([]); expect(hash(w)).toEqual(hash(a)); expect(digSpots(w, 4242, '2026-12-29')).toEqual(digSpots(a, 4242, '2026-12-29')); expect(activeSites({ world: w })).toEqual([]);
  });
  it('partida con cosas en la huella: manda lo de la gente, y vuelve al quedar libre', () => {
    const s = site('merendero'), [x, z] = xz(s.block[4]), k = `${x}_${z}`;
    const had = [{ buildings: { b: { type: 'terrace', x: x - 1, z: z - 1, w: 2, d: 2 } } }, { decor: { d: { type: 'sofa', x: x + 0.5, z: z + 0.5, rot: 0 } } }, { soil: { [k]: { x, z } } }, { crops: { [k]: { type: 'carrot', x, z } } }, { gifts: { g: { x: x + 0.4, z: z + 0.4, foundBy: null } } }];
    for (const o of had) {
      const st = save(o), list = activeSites(st); expect(siteTaken(s, st)).toBe(true); expect(list.map((q) => q.id)).not.toContain('merendero'); expect(list).toHaveLength(9);
      rebuildCollision(w0, {}, {}, 0, null, list); expect(tileBlocked(x, z)).toBe(false); expect(touchesSite(st, x, z)).toBe(false); // ni se cierra el paso ni se impide seguir usándolo
    }
    expect(activeSites(save())).toHaveLength(10);
    for (const o of [{ crops: { [k]: { type: 'carrot', harvested: true } } }, { gifts: { g: { x: x + 0.4, z: z + 0.4, foundBy: 'b' } } }, { decor: { d: { type: 'sofa', x: x + 12, z, rot: 0 } } }]) expect(activeSites(save(o))).toHaveLength(10);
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
  it('cinco luces de noche', () => { expect(siteLights(w0.sites)).toHaveLength(5); });
});
