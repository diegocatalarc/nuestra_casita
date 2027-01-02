import { beforeEach, describe, expect, it } from 'vitest';
import { COLLECT_ITEMS, DISHES, PRICES } from '../src/game/constants';
import { SITE, SITES, activeSites, openWorld, touchesSite } from '../src/game/sites';
import { computeEnv } from '../src/game/time';
import { FRIENDS } from '../src/game/story/friendship';
import { blockedPoint, boatBlockedPoint, boatTileBlocked, findPath, parkedAt, rebuildCollision, tileBlocked } from '../src/game/movement';
import { CLUES, DAWN, PICNIC, SWAN, TIDE, bearing, covered, forecast, giveMail, guestOf, guestSpot, knowsSalt, mailNow, mailTo, msToWeek, nookState, nooksPending, partsOpen, poolLoot, readBottle, salted, sharePlan, swanPlan, takeMail, treasure, treasureLoot, treasureSpot, windowAt } from '../src/game/nooks';
import { weekIdx } from '../src/game/logic';

const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true }, SEEDS = [123456, 4242, 777001, 5];
const worlds = Object.fromEntries(SEEDS.map((s) => [s, openWorld(s, ALL)])), D = '2026-12-29', NOW = Date.parse(`${D}T10:00:00Z`), W = weekIdx(NOW), IDS = SITES.map((s) => s.id);
const save = (seed = 4242, o = {}) => ({ world: worlds[seed], buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, nodes: {}, couple: { seed, inventory: {} }, ...o });
const base = { seed: 4242, inventory: {}, sites: Object.fromEntries(IDS.map((id) => [id, { at: 1, by: 'u' }])) };
const by = (ops, f) => ops.find((o) => o.op === 'inc' && o.field === f)?.by, patch = (ops) => Object.assign({}, ...ops.filter((o) => o.op === 'patch').map((o) => o.data));
const site = (seed, id) => worlds[seed].sites.find((s) => s.id === id);

describe('actividades de los rincones', () => {
  it('ventanas: la marea baja dos veces al día y dice cuándo', () => {
    expect(windowAt(6, TIDE)).toEqual({ open: true, ms: 3 * 60000, at: 9 }); expect(windowAt(12, TIDE)).toEqual({ open: false, ms: 5 * 60000, at: 17 });
    expect(windowAt(23, TIDE)).toEqual({ open: false, ms: 6 * 60000, at: 5 }); expect(windowAt(9, DAWN).open).toBe(false); expect(windowAt(8.9, DAWN).open).toBe(true); expect(windowAt(3, PICNIC).at).toBe(9);
  });
  it('el pronóstico es el tiempo que hará, minuto a minuto', () => {
    for (const seed of [1, 4242]) for (const back of [3, 9, 24]) {
      const start = NOW - back * 864e5, list = forecast(NOW, start, seed);
      for (let m = 0; m <= 48; m += 1) expect(list.filter((f) => f.ms <= m * 60000).at(-1).weather).toBe(computeEnv(NOW + m * 60000, start, seed).weather);
      expect(list[0].ms).toBe(0); for (let i = 1; i < list.length; i++) expect(list[i].weather).not.toBe(list[i - 1].weather);
    }
  });
  it('charcas: dos conchas, las mismas en los dos dispositivos, y de vez en cuando una rara', () => {
    let rare = 0; for (let i = 0; i < 600; i++) { const g = poolLoot('a', `d${i}`, 'u', i % 3); expect(g.length).toBe(2); for (const id of g) expect(COLLECT_ITEMS[id]).toBeTruthy(); rare += g.some((id) => COLLECT_ITEMS[id].rare); }
    expect(rare).toBeGreaterThan(40); expect(rare).toBeLessThan(110); expect(poolLoot('a', D, 'u', 1)).toEqual(poolLoot('a', D, 'u', 1));
  });
  it('la sal no se vende ni se pide, y no se anuncia hasta conocerla', () => {
    expect(PRICES.salt).toBeUndefined(); expect(knowsSalt({ inventory: {} })).toBe(false); expect(knowsSalt(undefined)).toBe(false); expect(knowsSalt(base)).toBe(true); expect(knowsSalt({ inventory: { salt: 1 } })).toBe(true);
    expect(salted({ inventory: { stew: 1 }, dishSalt: { stew: 3 } }, 'stew')).toBe(1); expect(salted({}, 'stew')).toBe(0);
  });
  it('cartas: solo a vecinos o a rincones ENCONTRADOS, y con señas para todos', () => {
    for (const id of [...IDS.filter((q) => q !== 'cartero'), ...FRIENDS.map((n) => n.id)]) expect(CLUES[id], id).toBeTruthy();
    const some = { seed: 'x', sites: { cartero: {}, koi: {} } }, to = new Set(), none = new Set();
    for (let w = 0; w < 200; w++) { to.add(mailTo(some, w, IDS)); none.add(mailTo({ seed: 'x', sites: { cartero: {} } }, w, IDS)); }
    expect(to.has('koi')).toBe(true); expect([...to].filter((id) => SITE[id])).toEqual(['koi']); expect([...none].some((id) => SITE[id])).toBe(false);
  });
  it('cartas: una por semana; se entrega donde toca, y si el rincón está tapado vuelve a la caseta', () => {
    const m = patch(takeMail('u', W, IDS)(base))['nooks.mail'], c = { ...base, nooks: { mail: m } }, drop = mailNow(c, W, IDS).drop;
    expect(takeMail('v', W, IDS)(c)).toBe('done'); expect(giveMail('u', W, IDS, 'otro')(c)).toBe('done');
    const ops = giveMail('u', W, IDS, drop)(c); expect(by(ops, 'coins')).toBe(60); const c2 = { ...c, nooks: patch(ops)['nooks.mail'] && { mail: patch(ops)['nooks.mail'] } };
    expect(giveMail('v', W, IDS, drop)(c2)).toBe('done'); expect(mailNow(c2, W, IDS)).toBe(null); expect(takeMail('u', W + 1, IDS)(c2)).not.toBe('done'); expect(mailNow(c, W + 1, IDS)).toBe(null);
    const k = { ...base, nooks: { mail: { w: W, to: 'koi', by: 'u' } } }; expect(mailNow(k, W, IDS).drop).toBe('koi'); expect(mailNow(k, W, ['cartero']).drop).toBe('cartero'); expect(by(giveMail('u', W, ['cartero'], 'cartero')(k), 'friends.tomas.pts')).toBe(4);
  });
  it('tesoro: igual para los dos, se llega andando y nunca bajo lo construido', () => {
    for (const seed of SEEDS) {
      const st = save(seed); rebuildCollision(st.world, {}, {}, 0, null, st.world.sites); const s = site(seed, 'botellas');
      for (let w = 100; w < 112; w++) {
        const p = treasureSpot(st, w, tileBlocked); expect(p, `${seed} ${w}`).toBeTruthy(); expect(treasureSpot(st, w, tileBlocked)).toEqual(p);
        expect(tileBlocked(p.x, p.z)).toBe(false); expect(findPath(s.front[0] + 0.5, s.front[1] + 0.5, p.x, p.z)).toBeTruthy(); expect(touchesSite(st, p.x, p.z)).toBe(false); expect(st.world.byTile.has(`${p.x}_${p.z}`)).toBe(false);
        const built = { ...st, buildings: { b: { type: 'house', x: p.x, z: p.z, w: 1, d: 1 } } }; expect(covered(st, p.x, p.z)).toBe(false); expect(covered(built, p.x, p.z)).toBe(true); expect(treasureSpot(built, w, tileBlocked)).not.toEqual(p);
      }
    }
    const l = treasureLoot(1, W); expect(l.coins).toBeGreaterThanOrEqual(80); expect(l.coins).toBeLessThanOrEqual(120); expect(COLLECT_ITEMS[l.item]).toBeTruthy(); expect(treasureSpot(save(4242, { world: openWorld(4242, {}) }), W, tileBlocked)).toBe(null);
  });
  it('mensaje: se lee una vez; solo se vuelve a leer si han tapado la cruz y no se ha cavado', () => {
    const c = { ...base, nooks: { bottle: { w: W, x: 1, z: 2, by: 'u' } } }, spot = { x: 5, z: 6 };
    expect(patch(readBottle('u', W, spot, false)(base))['nooks.bottle']).toEqual({ w: W, ...spot, by: 'u' }); expect(readBottle('u', W, spot, false)(c)).toBe('done'); expect(readBottle('u', W, spot, true)(c)).not.toBe('done');
    const dug = { nooks: { bottle: { ...c.nooks.bottle, dug: 'u' } } }; expect(readBottle('u', W, spot, true)(dug)).toBe('done'); expect(treasure(dug, W)).toBe(null); expect(treasure(c, W)).toBeTruthy(); expect(treasure(c, W + 1)).toBe(null);
  });
  it('rumbos como se ven en el mapa', () => {
    const o = { x: 0.5, z: 0.5 }; expect(bearing(o, { x: 5, z: 0 })).toEqual({ steps: 5, dir: 'hacia la derecha' }); expect(bearing(o, { x: 0, z: -4 }).dir).toBe('hacia arriba'); expect(bearing(o, { x: 0, z: 4 }).dir).toBe('hacia abajo'); expect(bearing(o, { x: -4, z: 0 }).dir).toBe('hacia la izquierda');
    expect(bearing(o, { x: 4, z: 4 }).dir).toBe('hacia abajo a la derecha'); expect(bearing(o, { x: -4, z: -4 }).dir).toBe('hacia arriba a la izquierda'); expect(bearing(o, { x: 4, z: -4 }).dir).toBe('hacia arriba a la derecha'); expect(bearing(o, { x: -4, z: 4 }).dir).toBe('hacia abajo a la izquierda');
  });
  it('merendero: cambia de persona, respeta la historia, y tiene sitio junto a la mesa sin tapar la entrada', () => {
    const seen = new Set(Array.from({ length: 80 }, (_, i) => guestOf(base, `d${i}`))); expect(seen.size).toBe(FRIENDS.length);
    const g = guestOf(base, D); expect(guestOf(base, D)).toBe(g); expect(guestOf(base, D, g)).not.toBe(g);
    for (const seed of SEEDS) { const w = worlds[seed], s = site(seed, 'merendero'); rebuildCollision(w, {}, {}, 0, null, w.sites); const p = guestSpot(s, tileBlocked); expect(p).toBeTruthy(); expect(tileBlocked(Math.floor(p.x), Math.floor(p.z))).toBe(false); expect([Math.floor(p.x), Math.floor(p.z)]).not.toEqual(s.front); expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeLessThan(3.6); }
  });
  it('compartir un plato: uno al día por persona, y más amistad con estrellas', () => {
    const id = Object.keys(DISHES)[0], c = { ...base, inventory: { [id]: 2 }, dishStars: { [id]: { s3: 1 } } }, ops = sharePlan('u', D, id, 'rosa')(c);
    expect(by(ops, 'friends.rosa.pts')).toBe(7); expect(by(ops, `inventory.${id}`)).toBe(-1); expect(patch(ops)[`dishStars.${id}`].s3).toBe(0); expect(by(sharePlan('u', D, id, 'rosa')({ ...c, dishStars: undefined }), 'friends.rosa.pts')).toBe(4);
    expect(sharePlan('u', D, id, 'rosa')({ ...c, nooks: { merendero: { u: { day: D } } } })).toBe('done'); expect(sharePlan('u', D, id, 'rosa')({ ...c, nooks: { merendero: { v: { day: D } } } })).not.toBe('done'); expect(sharePlan('u', D, id, 'rosa')(base)).toBe('poor');
  });
  it('cisnes: el doble en primavera', () => { const c = { ...base, inventory: { lettuce: 1 } }; expect(by(swanPlan(D, 'lettuce', 0)(c), 'inventory.cloth')).toBe(SWAN.spring); expect(by(swanPlan(D, 'lettuce', 2)(c), 'inventory.cloth')).toBe(SWAN.cloth); expect(swanPlan(D, 'carrot', 0)(c)).toBe('poor'); });
  it('pendientes: jamás los no encontrados ni los tapados; una partida antigua no falla', () => {
    expect(nooksPending(undefined, 'u', NOW, IDS)).toEqual([]); expect(nooksPending({ inventory: {} }, 'u', NOW, IDS)).toEqual([]); expect(nooksPending({ sites: { koi: {} } }, 'u', NOW, IDS)).toEqual(['koi']); expect(nooksPending({ sites: { koi: {} } }, 'u', NOW, [])).toEqual([]);
    expect(nooksPending(base, 'u', NOW, IDS).sort()).toEqual(IDS.filter((id) => !['lluvia', 'barquero', 'niebla', 'nieve', 'pasadizo'].includes(id)).sort());
    const s = nookState({ nooks: { salinas: D } }, 'salinas', 'u', NOW); expect(s).toEqual({ done: true, always: false, back: 14 * 3600000 }); expect(nookState({ nooks: { pozas: { v: D } } }, 'pozas', 'u', NOW).done).toBe(false);
    expect(weekIdx(NOW + msToWeek(NOW))).toBe(W + 1); expect(weekIdx(NOW + msToWeek(NOW) - 1)).toBe(W);
  });
  it('los partes solo se leen enteros con el Libro I terminado', () => { expect(partsOpen({})).toBe(false); expect(partsOpen({ story: { chapter: 7 } })).toBe(false); expect(partsOpen({ story: { chapter: 8 } })).toBe(true); });
});

describe('bote y montura aparcados donde sale un rincón', () => {
  beforeEach(() => rebuildCollision(worlds[4242], {}, {}, 0, null, worlds[4242].sites));
  it('no se pierden: aparecen en la casilla libre más cercana y se puede seguir', () => {
    for (const seed of SEEDS) {
      const w = worlds[seed]; rebuildCollision(w, {}, {}, 0, null, w.sites);
      for (const s of w.sites) for (const k of s.block) { const [x, z] = k.split('_').map(Number), p = parkedAt({ x: x + 0.5, z: z + 0.5, rot: 1 }); expect(blockedPoint(p.x, p.z), `${seed} ${s.id}`).toBe(false); expect(Math.hypot(p.x - x - 0.5, p.z - z - 0.5)).toBeLessThan(5); expect(p.rot).toBe(1); expect(findPath(...s.front.map((q) => q + 0.5), Math.floor(p.x), Math.floor(p.z), 1.7), `${seed} ${s.id}`).toBeTruthy(); }
      const pier = w.sites.find((s) => s.deck.length);
      for (const k of [...pier.deck, ...pier.boat]) { const [x, z] = k.split('_').map(Number), p = parkedAt({ x: x + 0.5, z: z + 0.5 }, true); expect(boatBlockedPoint(p.x, p.z)).toBe(false); expect(Math.hypot(p.x - x - 0.5, p.z - z - 0.5)).toBeLessThan(7); expect(boatTileBlocked(Math.floor(p.x), Math.floor(p.z))).toBe(false); }
    }
  });
  it('lo bien aparcado no se mueve', () => { const s = site(4242, 'koi'), m = { x: s.front[0] + 0.5, z: s.front[1] + 0.5 }; expect(parkedAt(m)).toBe(m); expect(parkedAt(undefined)).toBe(undefined); });
  it('todos a la vista', () => expect(activeSites(save()).length).toBe(20));
});
