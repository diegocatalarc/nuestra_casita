import { describe, expect, it } from 'vitest';
import { COLLECT_ITEMS, CROPS, ITEMS, PRICES } from '../src/game/constants';
import { SITES, activeSites, openWorld } from '../src/game/sites';
import { SEASON_MS, computeEnv } from '../src/game/time';
import { findPath, rebuildCollision } from '../src/game/movement';
import { covered, nookState, nooksPending } from '../src/game/nooks';
import { DOOR_SEEDS, FAUNA, HEARTH, NOTES, SHORE, SWAP_ITEMS, VEINS, doorPlan, doorSeed, faunaOf, gazeSpot, hasKey, hearthPlan, keyOut, keyPlan, keySpot, knowsAzurite, leavePlan, mistCast, misty, motherGift, motherOf, motherPlan, nextSnow, peekPlan, seasonNo, snowFallen, snowLoot, swapFor, swapPlan, swapState, temperPlan, tunnelOpen, veinPlan, watchPlan } from '../src/game/nooksWild';
import { VARIETIES } from '../src/game/varieties';
import { weekIdx } from '../src/game/logic';

const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true }, D = '2026-12-29', NOW = Date.parse(`${D}T10:00:00Z`), DAY = 864e5, W = weekIdx(NOW);
const WILD = SITES.filter((s) => ['deepwood', 'peak'].includes(s.zone)).map((s) => s.id), IDS = SITES.map((s) => s.id);
const day = (n) => new Date(NOW + n * DAY).toISOString().slice(0, 10);
/** Aplica un plan como lo haría el servidor. */
const run = (c, plan) => {
  const ops = plan(c); if (typeof ops === 'string') return ops;
  const q = structuredClone(c), set = (k, f) => { const p = k.split('.'), l = p.pop(); let o = q; for (const x of p) o = o[x] ||= {}; o[l] = f(o[l]); };
  for (const o of ops) if (o.op === 'inc') set(o.field, (v) => (v || 0) + o.by); else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) set(k, () => v);
  return q;
};
const base = { seed: 4242, coins: 0, startedAt: NOW - 3 * DAY, inventory: { wood: 5 }, sites: Object.fromEntries(IDS.map((id) => [id, { at: 1, by: 'u' }])) };
const rest = (c, n) => ({ op: 'inc', field: 'energy', by: n ?? 5 });
const w0 = openWorld(4242, ALL), save = (o = {}) => ({ world: w0, buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, nodes: {}, couple: { ...base }, ...o });

describe('actividades del Bosque Hondo y el Pico', () => {
  it('una partida antigua, sin nada guardado, no falla y lo tiene todo pendiente', () => {
    for (const id of WILD) for (const c of [undefined, {}, { nooks: null }, base]) expect(nookState(c, id, 'u', NOW).done, id).toBe(false);
    expect(nooksPending(base, 'u', NOW, WILD).sort()).toEqual(WILD.filter((id) => !['niebla', 'nieve', 'pasadizo'].includes(id)).sort());
    expect(nooksPending({ ...base, sites: {} }, 'u', NOW, WILD)).toEqual([]); // sin encontrar, ni una palabra
  });
  it('trueque: uno al día por casita, nunca lo mismo, y a la tercera se sabe quién viene', () => {
    let c = { ...base, inventory: { wood: 9 } };
    expect(run({ ...base, inventory: {} }, leavePlan('u', D, 'wood'))).toBe('poor'); expect(run(c, leavePlan('u', D, 'koi'))).toBe('poor'); expect(run(c, swapPlan('u', D))).toBe('done');
    for (let i = 0; i < 4; i++) {
      c = run(c, leavePlan('u', day(i), 'wood')); expect(swapState(c, day(i))).toBe('wait'); expect(nookState(c, 'tronco', 'v', NOW + i * DAY).done).toBe(true);
      expect(run(c, leavePlan('v', day(i), 'wood'))).toBe('done'); expect(run(c, swapPlan('v', day(i)))).toBe('done'); // el mismo día, nada; tampoco para otra persona
      const g = swapFor(4242, c.nooks.trueque), had = c.inventory[g.item] || 0; c = run(c, swapPlan('v', day(i + 1))); expect(g.item).not.toBe('wood'); expect(c.inventory[g.item]).toBe(had + g.n);
      expect(run(c, swapPlan('u', day(i + 1)))).toBe('done'); expect(c.friends?.celia?.pts).toBe(i >= 2 ? 6 : undefined);
    }
    for (let i = 0; i < 400; i++) for (const k of SWAP_ITEMS) { const g = swapFor('s', { day: `d${i}`, item: k }); expect(g.item).not.toBe(k); expect(g.n).toBe(g.item === 'crystal' ? 1 : Math.min(3, Math.max(2, g.n))); }
  });
  it('bebedero: una vez al día por persona, el mismo animal para las dos, y el cuaderno se premia una vez', () => {
    let c = base;
    for (let i = 0; i < 6; i++) { const id = faunaOf(c, day(i)); c = run(c, watchPlan('u', day(i), rest)); expect(faunaOf(c, day(i))).toBe(id); expect(run(c, watchPlan('u', day(i), rest))).toBe('done'); const b = c.coins; c = run(c, watchPlan('v', day(i), rest)); expect(c.coins).toBe(b); }
    expect(Object.keys(c.nooks.fauna).sort()).toEqual(Object.keys(FAUNA).sort()); expect(c.coins).toBe(6 * 20 + 200); expect(c.energy).toBe(60);
    c = run(c, watchPlan('u', day(9), rest)); expect(c.coins).toBe(320); expect(FAUNA[faunaOf(c, day(9))]).toBeTruthy();
  });
  it('vivero: una por semana; semillas de la variedad solo si ya se conoce', () => {
    const g = motherGift(base, W); expect(Object.keys(g.seeds)).toEqual(VARIETIES[g.id].parents.map((p) => `seeds.${p}`));
    const c = run(base, motherPlan(W)); expect(run(c, motherPlan(W))).toBe('done'); expect(c.varBook).toBeUndefined(); expect(run(c, motherPlan(W + 1))).not.toBe('done');
    const k = { ...base, varBook: { [g.id]: { at: 1 } } }; expect(run(k, motherPlan(W)).varSeeds).toEqual({ [g.id]: 2 }); expect(new Set(Array.from({ length: 80 }, (_, w) => motherOf(1, w))).size).toBe(4);
  });
  it('niebla: el parte dice exactamente cuándo cambia', () => {
    for (const back of [2, 9, 17, 24]) for (let i = 0; i < 12; i++) {
      const now = NOW + i * 7 * 60000, start = NOW - back * DAY, c = mistCast(now, start, 4242), at = (ms) => { const e = computeEnv(now + ms, start, 4242); return misty(e.hour, e.weather); };
      expect(c.on).toBe(at(0)); if (c.ms != null) { expect(at(c.ms)).toBe(!c.on); for (let q = 0; q < c.ms; q += 15000) expect(at(q)).toBe(c.on); }
    }
    expect([misty(6, 'clear'), misty(12, 'clear'), misty(12, 'rain'), misty(12, 'snow')]).toEqual([true, false, true, false]);
  });
  it('nieve: mide la que ha caído y anuncia la que caerá; fuera del invierno, ninguna', () => {
    const winter = NOW - 22 * DAY, summer = NOW - 8 * DAY; let some = 0;
    for (let i = 0; i < 40; i++) {
      const now = NOW + i * 11 * 60000, cm = snowFallen(now, winter, 7), n = nextSnow(now, winter, 7); some += cm > 0;
      let m = 0; for (let k = 0; k < 48; k++) m += computeEnv(now - k * 60000, winter, 7).weather === 'snow'; expect(cm).toBe(Math.ceil(m / 2));
      if (n != null) expect(computeEnv(now + n, winter, 7).weather).toBe('snow'); expect(snowFallen(now, summer, 7)).toBe(0); expect(nextSnow(now, summer, 7)).toBe(null);
    }
    expect(some).toBeGreaterThan(5);
  });
  it('cantera: una veta por semana; el mineral no se vende y no se anuncia', () => {
    const ops = (c, l) => Object.entries(l).map(([k, n]) => ({ op: 'inc', field: `inventory.${k}`, by: n }));
    for (const v of VEINS) { const c = run(base, veinPlan(W, v.id, ops)); expect(c.inventory.azurite).toBe(v.blue); for (const k of Object.keys(c.inventory)) expect(ITEMS[k], k).toBeTruthy(); expect(run(c, veinPlan(W, 'honda', ops))).toBe('done'); expect(run(c, veinPlan(W + 1, 'honda', ops))).not.toBe('done'); }
    expect(run(base, veinPlan(W, 'x', ops))).toBe('done'); expect(PRICES.azurite).toBeUndefined(); expect(knowsAzurite({ inventory: {} })).toBe(false); expect(knowsAzurite(base)).toBe(true);
  });
  it('templar: gasta uno y termina una pieza de la fragua, una sola vez', () => {
    const j = { state: 'work', end: NOW + 60000 }, o = { id: 'k', forge: true, now: NOW }, c = { inventory: { azurite: 1 } }, r = temperPlan(c, j, o);
    expect(r[0]).toEqual({ op: 'inc', field: 'inventory.azurite', by: -1 }); expect(r[1].data).toEqual({ forged: 1, end: NOW });
    expect(temperPlan(c, { ...j, ...r[1].data }, o)).toBe('late'); expect(temperPlan({ inventory: {} }, j, o)).toBe('poor'); expect(temperPlan(c, j, { ...o, forge: false })).toBe('no'); expect(temperPlan(c, null, o)).toBe('late');
  });
  it('refugio: una vez al día por persona, una nota por visita, y Marta se entera una vez', () => {
    let c = { ...base, inventory: { wood: 40 } }; expect(run({ ...base, inventory: {} }, hearthPlan('u', D, false, rest))).toBe('poor');
    for (let i = 0; i < 7; i++) for (const u of ['u', 'v']) { c = run(c, hearthPlan(u, day(i), false, rest)); expect(run(c, hearthPlan(u, day(i), false, rest))).toBe('done'); expect(c.nooks.refugio[u].n).toBe(Math.min(NOTES.length, i + 1)); }
    expect(c.friends.marta.pts).toBe(HEARTH.marta); expect(c.nooks.notas).toBe('u'); expect(c.inventory.wood).toBe(26); expect(c.energy).toBe(14 * HEARTH.energy);
    expect(run(base, hearthPlan('u', D, true, rest)).energy).toBe(HEARTH.energy + HEARTH.mate);
  });
  it('muñecos: miran a un sitio libre, al que se llega, igual para todas las personas y distinto cada día', () => {
    const seen = new Set();
    for (const seed of [123456, 4242, 777001]) {
      const world = openWorld(seed, ALL), st = save({ world, couple: { ...base, seed } }), s = world.sites.find((q) => q.id === 'munecos'); rebuildCollision(world, {}, {}, 0, null, world.sites);
      for (let i = 0; i < 12; i++) {
        const p = gazeSpot(st, day(i)); expect(p, `${seed} ${i}`).toBeTruthy(); expect(gazeSpot({ ...st, nodes: { a: 1 }, soil: {} }, day(i))).toEqual(p); seen.add(`${seed}${p.x},${p.z}`);
        expect(findPath(s.front[0] + 0.5, s.front[1] + 0.5, p.x, p.z)).toBeTruthy(); expect(covered(st, p.x, p.z)).toBe(false);
        const built = { ...st, buildings: { b: { type: 'house', x: p.x, z: p.z, w: 1, d: 1 } } }; expect(gazeSpot(built, day(i))).not.toEqual(p);
      }
    }
    expect(seen.size).toBeGreaterThan(28); expect(gazeSpot(save({ world: openWorld(4242, {}) }), D)).toBe(null);
    for (let i = 0; i < 200; i++) { const l = snowLoot(1, day(i)); expect(l.coins).toBeGreaterThanOrEqual(30); expect(l.coins).toBeLessThanOrEqual(60); if (l.item) expect(COLLECT_ITEMS[l.item]).toBeTruthy(); }
  });
  it('pasadizo: solo con las Colinas del Sureste, y con precio que existe', () => {
    expect(tunnelOpen({ zones: { peak: true } })).toBe(false); expect(tunnelOpen({ zones: { southeast: true } })).toBe(true); expect(tunnelOpen(undefined)).toBe(false); for (const k of Object.keys(SHORE)) expect(ITEMS[k]).toBeTruthy();
  });
  it('puerta: llave, puerta y semilla de otra estación, una vez por estación', () => {
    const s = seasonNo(NOW, base.startedAt), st = save(), site = w0.sites.find((q) => q.id === 'puerta'); rebuildCollision(w0, {}, {}, 0, null, w0.sites);
    for (let i = 0; i < 12; i++) { const p = keySpot(st, i); expect(p).toEqual(keySpot(st, i)); expect(findPath(site.front[0] + 0.5, site.front[1] + 0.5, p.x, p.z)).toBeTruthy(); }
    const spot = keySpot(st, s); expect(run(base, doorPlan('u', s, 0))).toBe('key');
    let c = run(base, peekPlan('u', s, spot, false)); expect(run(c, peekPlan('v', s, spot, false))).toBe('done'); expect(run(c, peekPlan('v', s, { x: 1, z: 1 }, true)).nooks.llave.x).toBe(1); expect(keyOut(c, s)).toBeTruthy(); expect(keyOut(c, s + 1)).toBe(null);
    expect(run(c, keyPlan('v', s, { x: 0, z: 0 }))).toBe('done'); c = run(c, keyPlan('v', s, spot)); expect(run(c, keyPlan('u', s, spot))).toBe('done'); expect(hasKey(c, s)).toBe(true); expect(run(c, peekPlan('v', s, spot, true))).toBe('done');
    c = run(c, doorPlan('u', s, 0)); expect(run(c, doorPlan('v', s, 0))).toBe('done'); expect(c.seeds[c.nooks.puerta.crop]).toBe(DOOR_SEEDS); expect(nookState(c, 'puerta', 'v', NOW)).toMatchObject({ done: true }); expect(nookState(c, 'puerta', 'v', NOW + SEASON_MS).done).toBe(false); expect(hasKey(c, s + 1)).toBe(false);
    for (let i = 0; i < 40; i++) for (const q of [0, 1, 2, 3]) expect(CROPS[doorSeed(9, i, q)].seasons).not.toContain(q);
  });
  it('cuándo vuelve cada cosa: mañana, el lunes o la próxima estación', () => {
    const c = { ...base, nooks: { munecos: D, vivero: W, cantera: W, puerta: { s: seasonNo(NOW, base.startedAt) } } };
    expect(nookState(c, 'munecos', 'u', NOW).back).toBe(14 * 36e5); expect(nookState(c, 'vivero', 'u', NOW).back).toBeGreaterThan(DAY); expect(nookState(c, 'puerta', 'u', NOW).back).toBe(4 * DAY);
    expect(nookState(c, 'munecos', 'u', NOW + DAY).done).toBe(false); expect(nookState(c, 'cantera', 'u', NOW + 7 * DAY).done).toBe(false);
  });
  it('una casita con cosas en la huella las conserva: ese rincón no sale', () => {
    for (const id of WILD) { const s = w0.sites.find((q) => q.id === id), [x, z] = s.block[2].split('_').map(Number); expect(activeSites(save({ soil: { [`${x}_${z}`]: { x, z } } })).map((q) => q.id)).not.toContain(id); }
    expect(activeSites(save())).toHaveLength(20);
  });
});
