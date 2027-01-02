// Recompensas compartidas: si los dos pulsan a la vez, sin haber visto aún lo del otro, se dan una sola vez (y no se pierde ninguna).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { generateWorld, ISLAND } from '../src/game/worldGen';
import { ALL_RECIPES, DISHES, DECOR, FESTIVAL_TIERS, NEIGHBORS, PET_HELP, WISH, COLLECT_PAGES, COLLECT, PRICES, STARS_COINS } from '../src/game/constants';
import { SPOT, EDEL } from '../src/game/sierra';
import { eventsFor, weeklyStatus, dayUTC, weekIdx, weekKey } from '../src/game/logic';
import { WORKS } from '../src/game/story/works';
import { CHAPTERS } from '../src/game/story/chapters';
import { useGame } from '../src/store/gameStore';
import { goal, me, others } from '../src/game/runtime';
import { openWorld } from '../src/game/sites';
import { rebuildCollision } from '../src/game/movement';
import * as A from '../src/game/actions';
import { getBackend } from '../src/services/backend';

const world = generateWorld('abc', {}), clone = (x) => structuredClone(x);
const settle = () => new Promise((r) => { setTimeout(r, 5); });
const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
const merge = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge({ ...(a[k] || {}) }, v) : v; return a; };
const says = [];
let db;
const write = async (_, ops) => { for (const o of clone(ops)) {
  if (o.op === 'inc') setDot(db.couple, o.field, (v) => (v || 0) + o.by);
  else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(db.couple, k, () => v);
  else if (o.op === 'del') delete db[o.col]?.[o.id];
  else if (o.col !== 'activity') (db[o.col] ||= {})[o.id] = merge(db[o.col]?.[o.id] || { id: o.id }, o.data);
} };
const transact = async (_, plan, at) => { const one = ([c, id]) => clone(db[c]?.[id] || null), r = plan(clone(db.couple), !at ? null : Array.isArray(at[0]) ? at.map(one) : one(at)); if (typeof r === 'string') return r; await write(_, r); return 'ok'; };
const COLS = { decor: {}, crafts: {}, gifts: {}, animals: {}, questLog: {}, buildings: {}, crops: {}, memories: {} };
const start = (couple, cols = {}) => { db = clone({ couple: { seed: 'abc', startedAt: Date.now() - 40 * 864e5, members: ['ana', 'beto'], players: { ana: { name: 'Ana' }, beto: { name: 'Beto' } }, inventory: {}, coins: 0, heartsTotal: 0, ...couple }, ...COLS, ...cols }); };
const be = (uid, seen, env = {}) => useGame.setState({ ...COLS, ...clone(seen), user: { uid }, coupleId: 'c', world, loaded: {}, env: { hour: 12, season: 0, ...env }, partner: { uid: uid === 'ana' ? 'beto' : 'ana', name: 'X', online: true }, toast: (m) => says.push(m), addFx: () => {}, discoverFx: null, giftFound: null });
/** Lo hace Ana y, con la pantalla de antes, lo hace Beto. Devuelve cómo quedó tras cada uno (sin energía, que es de cada persona). */
async function both(couple, act, { cols, at, env } = {}) {
  start(couple, cols); const old = clone(db), out = [];
  for (const u of ['ana', 'beto']) {
    be(u, old, env); for (const k in others) delete others[k];
    others[u === 'ana' ? 'beto' : 'ana'] = { online: true, x: me.x, z: me.z, anim: 'sleep' };
    if (at) Object.assign(me, { x: at.x, z: at.z }); me.path = []; me.pending = null;
    await act(u); await settle(); const now = clone(db); delete now.couple.players; out.push(now);
  }
  return out;
}
const day = () => dayUTC(Date.now()), coins = (d) => d.couple.coins, love = (d) => d.couple.heartsTotal;

describe('recompensas: los dos a la vez', () => {
  beforeEach(() => { getBackend.mockReturnValue({ write, transact }); says.length = 0; vi.spyOn(console, 'warn').mockImplementation(() => {}); Object.assign(me, { x: 30, z: 30, sleeping: false, boat: false, mount: null, soak: null, insideId: null }); });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  const nb = NEIGHBORS[0].id, boat = Object.keys(ALL_RECIPES).find((k) => ALL_RECIPES[k].out.upgrade);
  const rare = Object.values(COLLECT).flat(), page = COLLECT_PAGES[0], work = WORKS[0];
  const story = (n) => ({ chapter: n, steps: {}, base: {}, claimed: {}, pieces: 0, flags: {} });
  const cases = [
    ['excavar', {}, () => A.digAt({ x: 30, z: 30, i: 0 }), {}, (d) => d.couple.digs],
    ['cofre de la isla', {}, () => A.openChest(), { at: ISLAND }, coins],
    ['página del álbum', { found: Object.fromEntries(rare.map((c) => [c.id, 1])) }, () => A.claimAlbum(page.id), {}, coins],
    ['premio de explorador', { discovered: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 } }, () => A.claimExplorer(6), {}, coins],
    ['meta semanal', { stats: { [weekKey(Date.now())]: { harvest: 999 } } }, () => A.claimGoal({ id: 'g', metric: 'harvest', target: 5, hearts: 10, coins: 10, reward: 10 }), {}, (d) => coins(d) + love(d)],
    ['charla con un vecino', {}, () => A.talkNeighbor(nb), {}, (d) => d.couple.friends[nb].pts],
    ['regalo a un vecino', { inventory: { tomato: 5 } }, () => A.giftNeighbor(nb, 'tomato'), {}, (d) => d.couple.friends[nb].pts],
    ['capítulo de un vecino', { friends: { [nb]: { pts: 9999 } } }, () => A.claimChapter(nb), {}, (d) => d.couple.friends[nb].ch],
    ['capítulo de un vecino del pueblo', { friends: { rosa: { pts: 9999 } } }, () => A.claimChapter('rosa'), {}, coins],
    ['regalo a un vecino del pueblo', { inventory: { egg: 5 } }, () => A.giftNeighbor('rosa', 'egg'), {}, (d) => d.couple.friends.rosa.pts],
    ['plato del día del café', { projects: { cafe: { done: true } }, inventory: Object.fromEntries(Object.keys(DISHES).map((k) => [k, 3])) }, () => A.sellDishOfDay(), {}, coins],
    ['ayuda de una mascota', {}, () => A.petHelp('a1'), { cols: { animals: { a1: { id: 'a1', type: Object.keys(PET_HELP)[0], name: 'Pía', bond: 9999, bornAt: 0 } } } }, (d) => Object.keys(d.couple.inventory).length],
    ['baúl de la Sierra', {}, () => A.openTrunk(), { at: SPOT.chest }, coins],
    ['flor de nieve', {}, () => A.pickEdel(0), { at: EDEL[0] }, coins],
    ['obra del Valle', { inventory: { ...work.need }, story: story(CHAPTERS.length) }, () => A.assembleWork(work.id), {}, coins],
    ['trabajo del Taller', {}, () => A.collectCraft('k1'), { cols: { crafts: { k1: { id: 'k1', recipe: boat, by: 'ana', state: 'work', end: 1 } } } }, (d) => (d.crafts.k1 ? 0 : 1)],
    ['quitar un adorno', {}, () => A.removeDecor('d1'), { cols: { decor: { d1: { id: 'd1', type: Object.keys(DECOR)[0], x: 5, z: 5, paid: 100 } } } }, coins],
    ['vender lo último', { inventory: { tomato: 1 } }, () => A.sellItem('tomato', 1), {}, coins],
    ['cambio de economía', { econV: 0, hearts: 50 }, async (u) => { for (let i = 0; i < (u === 'ana' ? 1 : 31); i++) A.economyUpdate(); }, {}, coins],
  ];
  for (const [name, couple, act, opt, got] of cases) it(name, async () => {
    const [a, b] = await both(couple, act, opt);
    expect(got(a) && (typeof got(a) === 'object' || got(a) > 0), 'la primera vez sí se da').toBeTruthy();
    expect(b).toEqual(a);
    for (const v of Object.values(b.couple.inventory)) expect(v).toBeGreaterThanOrEqual(0);
  });

  describe('rincones de la Costa y el Lago', () => {
    const W2 = openWorld('abc', { coast: true, lake: true }), spot = (id) => W2.sites.find((q) => q.id === id), w = () => weekIdx(Date.now()), dish = Object.keys(DISHES)[0];
    const found = Object.fromEntries(W2.sites.map((q) => [q.id, { at: 1, by: 'ana' }]));
    /** Los dos a la vez en un rincón. `same`: la misma persona en dos dispositivos (lo que es por persona). */
    const nook = async (id, couple, act, env, same) => {
      rebuildCollision(W2, {}, {}, 0, null, W2.sites); goal.npc = null; const p = spot(id);
      return both({ sites: found, ...couple }, (u) => { useGame.setState({ world: W2, buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, set: (o) => useGame.setState(o), ...(same ? { user: { uid: 'ana' } } : {}) }); return act(u); }, { at: { x: p.front[0] + 0.5, z: p.front[1] + 0.5 }, env });
    };
    const inv = (k) => (d) => d.couple.inventory[k];
    const rows = [
      ['pozas (misma persona dos veces)', 'pozas', {}, () => A.lookPool(0), { hour: 6 }, coins, true],
      ['salinas', 'salinas', {}, () => A.rakeSalt(), {}, inv('salt')],
      ['cisnes', 'cisnes', { inventory: { lettuce: 5 } }, () => A.feedSwans('lettuce'), {}, inv('cloth')],
      ['koi (misma persona dos veces)', 'koi', {}, () => A.landKoi(), { hour: 6 }, inv('koi'), true],
      ['merendero (misma persona dos veces)', 'merendero', { inventory: { [dish]: 5 } }, () => A.shareDish(dish), {}, (d) => Object.keys(d.couple.friends).length, true],
      ['coger la saca', 'cartero', {}, () => A.takeBag(), {}, (d) => d.couple.nooks.mail],
      ['entregar una carta', 'koi', { nooks: { mail: { w: w(), to: 'koi', by: 'ana' } } }, () => A.deliverMail('koi'), {}, coins],
      ['leer el mensaje', 'botellas', {}, () => A.readMessage(), {}, (d) => d.couple.nooks.bottle],
      ['arreglar la barca', 'barquero', { inventory: { wood: 40, cloth: 9 } }, () => A.fixFerry(), {}, (d) => d.couple.nooks.ferry],
    ];
    for (const [name, id, couple, act, env, got, same] of rows) it(name, async () => {
      const [a, b] = await nook(id, couple, act, env, same); expect(got(a)).toBeTruthy(); expect(b).toEqual(a);
      for (const v of Object.values(b.couple.inventory)) expect(v).toBeGreaterThanOrEqual(0);
    });
    it('la cometa: energía una vez por persona', async () => {
      await nook('cometas', { players: { ana: { energy: 20, energyAt: Date.now(), full: 50 }, beto: {} } }, () => A.flyKite(), {}, true);
      expect(db.couple.players.ana.energy).toBeGreaterThan(29); expect(db.couple.players.ana.energy).toBeLessThan(31);
    });
    it('el tesoro: lo cavan los dos y sale uno', async () => {
      const b0 = { w: w(), x: spot('botellas').front[0], z: spot('botellas').front[1], by: 'ana' };
      const [a, b] = await nook('botellas', { nooks: { bottle: b0 } }, () => A.digTreasure()); expect(coins(a)).toBeGreaterThanOrEqual(80); expect(b.couple.nooks.bottle.dug).toBe('ana'); expect(b).toEqual(a);
    });
    it('lo que es por persona no se lo quita nadie, y a deshora o de lejos no da nada', async () => {
      const [a, b] = await nook('pozas', {}, () => A.lookPool(0), { hour: 18 }); expect(Object.keys(a.couple.nooks.pozas)).toEqual(['ana']); expect(Object.keys(b.couple.nooks.pozas).sort()).toEqual(['ana', 'beto']);
      const [c] = await nook('pozas', {}, () => A.lookPool(0), { hour: 12 }); expect(c.couple.nooks).toBeUndefined();
      const [d] = await nook('koi', {}, () => A.rakeSalt()); expect(d.couple.nooks).toBeUndefined();
    });
    it('una pizca de sal: se gasta una y el plato la lleva; sin sal todo sigue igual', async () => {
      const id = 'salad', need = DISHES[id].need, k = { k: { id: 'k', type: 'kitchen', x: 0, z: 0, w: 1, d: 1 } };
      start({ inventory: { ...Object.fromEntries(Object.entries(need).map(([q, n]) => [q, n * 3])), salt: 1 } }, { buildings: k }); be('ana', db); useGame.setState({ cookSalt: true });
      expect(await A.cook(id)).toBe(1); await settle(); expect(db.couple.inventory.salt).toBe(0); const n = db.couple.dishSalt[id]; expect(n).toBeGreaterThan(0);
      be('ana', db); await A.cook(id); await settle(); expect(db.couple.dishSalt[id]).toBe(n); expect(db.couple.inventory.salt).toBe(0);
      be('ana', db); db.couple.players.ana.full = 10; be('ana', db); A.eatItem(id); await settle(); expect(db.couple.dishSalt[id]).toBe(n - 1);
    });
  });

  it('estrellas: si hay dos dentro del observatorio, cuenta uno; a solas también vale', async () => {
    const cols = { buildings: { o: { id: 'o', type: 'observatory', x: 0, z: 0, w: 2, d: 2 } } };
    const [a, b] = await both({}, () => { me.insideId = 'o'; A.checkStars(); }, { cols, env: { hour: 23 } });
    expect(coins(a)).toBe(STARS_COINS); expect(love(a)).toBe(0); expect(b).toEqual(a);
  });

  it('descubrir un rincón los dos al pasar: un premio', async () => {
    const d = world.pois.find((p) => p.reward?.coins || p.reward?.hearts || p.reward?.item);
    const [a, b] = await both({}, () => { A.discovering.clear(); A.exploreTick(); }, { at: d });
    expect(a.couple.discovered[d.id]).toBe('ana'); expect(b).toEqual(a);
  });

  it('regalo escondido: encontrarlo y recuperarlo a la vez no lo duplica', async () => {
    const [a, b] = await both({}, (u) => (u === 'ana' ? A.checkGifts() : A.retrieveGift('g1')), { at: { x: 8, z: 8 }, cols: { gifts: { g1: { id: 'g1', from: 'beto', x: 8, z: 8, kind: 'coins', n: 70, foundBy: null } } } });
    expect(coins(a)).toBe(70); expect(coins(b)).toBe(70); expect(b.gifts.g1.foundBy).toBe('ana');
  });

  it('eventos: el regalo del visitante, uno; el festival, cada persona el suyo una vez; el deseo a la vez sí suma', async () => {
    const find = (f) => { for (let i = 0; i < 200; i++) { const t = Date.now() + i * 864e5; if (f(eventsFor('abc', t, 0))) return t; } return null; };
    const go = async (t, couple, act, opt) => { vi.spyOn(Date, 'now').mockReturnValue(t); return both(couple, act, opt); };
    let t = find((e) => e.visitor), [a, b] = await go(t, {}, () => A.claimVisitorGift()); expect(a.couple.events[dayUTC(t)].gift).toBe('ana'); expect(b).toEqual(a);
    t = find((e) => e.festival); const k = dayUTC(t), top = FESTIVAL_TIERS.at(-1).score;
    [a, b] = await go(t, { events: { [k]: { score: { ana: top, beto: top } } } }, () => { A.claimFestival(); return A.claimFestival(); }); // doble toque
    expect(coins(a)).toBe(FESTIVAL_TIERS.reduce((s, q) => s + q.coins, 0)); expect(b.couple.events[k].claimed).toEqual({ ana: FESTIVAL_TIERS.length, beto: FESTIVAL_TIERS.length });
    t = find((e) => e.meteor); if (t) { [a, b] = await go(t, {}, () => A.makeWish(), { env: { hour: 23 } }); expect(coins(a)).toBe(WISH.coins); expect(coins(b)).toBe(2 * WISH.coins + WISH.bonus); expect(love(b)).toBe(0); }
  });

  it('pedido grande: si cada uno aporta lo último a la vez, se completa y se cobra una vez', async () => {
    const w = weeklyStatus({ seed: 'abc', members: ['ana', 'beto'] }, Date.now(), 0), [p, q, ...rest] = Object.keys(w.need);
    const given = Object.fromEntries(rest.map((x) => [x, w.need[x]]));
    const [a, b] = await both({ inventory: { ...w.need }, orders: { [w.key]: { need: w.need, ana: given } } }, (u) => A.contributeWeekly(u === 'ana' ? p : q));
    expect(coins(a)).toBe(0); expect(coins(b)).toBe(w.coins); expect(love(b)).toBe(w.hearts); expect(b.couple.orders[w.key].claimed).toBe(true);
  });

  it('historia: el capítulo se cobra una vez', async () => {
    const ch = CHAPTERS[0], steps = Object.fromEntries(ch.steps.map((x) => [x.id, { done: true }]));
    const [a, b] = await both({ story: { ...story(1), steps: { [ch.id]: steps } } }, () => { A.resetStoryInflight?.(); A.claimStoryChapter(ch.id); });
    expect(a.couple.story.chapter).toBe(2); delete a.couple.story.base; delete b.couple.story.base; expect(b).toEqual(a);
  });

  const plot = (type, x, o = {}) => ({ id: `${x}_30`, type, x, z: 30, plantedAt: 1000, wateredAt: 1000, rate: 1, waters: 1, harvested: false, cured: false, risk: null, ...o });
  const beds = (...l) => ({ crops: Object.fromEntries(l.map((c) => [c.id, c])) });
  it('huerto: la misma planta se cosecha una vez, también si se había perdido', async () => {
    let [a, b] = await both({}, () => A.cropInteract('30_30'), { cols: beds(plot('carrot', 30)) }); expect(a.couple.inventory.carrot).toBeGreaterThan(0); expect(b).toEqual(a); expect(says.at(-1)).toContain('se te ha adelantado');
    [a, b] = await both({}, () => A.cropInteract('30_30'), { cols: beds(plot('carrot', 30, { risk: 'pest', vr: { id: 'miel', at: 1000 } })) }); expect(a.couple.varSeeds).toEqual({ miel: 1 }); expect(b).toEqual(a);
  });
  it('huerto: cosechar, guardar semilla y cruzar a la vez no se pagan dos veces', async () => {
    const two = () => beds(plot('carrot', 30), plot('strawberry', 31));
    let [a, b] = await both({}, () => A.saveSeed('30_30'), { cols: two() }); expect(a.couple.seeds.carrot).toBe(2); expect(a.couple.inventory).toEqual({ scraps: 1 }); expect(b).toEqual(a);
    [a, b] = await both({}, () => A.crossSeeds('30_30', '31_30'), { cols: two() }); expect(a.couple.varSeeds).toEqual({ miel: 2 }); expect(a.couple.varBook.miel.by).toBe('ana'); expect(a.couple.inventory.scraps).toBe(2); expect(b).toEqual(a);
    // cada persona hace una cosa distinta con la misma planta: solo vale la primera, y la otra planta no se toca
    [a, b] = await both({}, (u) => (u === 'ana' ? A.cropInteract('31_30') : A.crossSeeds('30_30', '31_30')), { cols: two() }); expect(a.couple.inventory.strawberry).toBeGreaterThan(0); expect(b).toEqual(a); expect(b.crops['30_30'].harvested).toBe(false);
    [a, b] = await both({}, (u) => (u === 'ana' ? A.crossSeeds('30_30', '31_30') : A.cropInteract('30_30')), { cols: two() }); expect(a.couple.varSeeds.miel).toBe(2); expect(b).toEqual(a);
    [a, b] = await both({}, (u) => (u === 'ana' ? A.crossSeeds('30_30', '31_30') : A.crossSeeds('31_30', '30_30')), { cols: two() }); expect(b).toEqual(a);
    [a, b] = await both({}, (u) => (u === 'ana' ? A.saveSeed('30_30') : A.cropInteract('30_30')), { cols: two() }); expect(b).toEqual(a);
  });
  it('huerto: con una sola semilla de variedad se planta una', async () => {
    const soil = {}; for (const x of [30, 31]) soil[`${x}_30`] = { x, z: 30 };
    const [a, b] = await both({ varSeeds: { nieve: 1 } }, (u) => A.plantAt(u === 'ana' ? 30 : 31, 30, 'vr:nieve'), { cols: { soil }, env: { season: 3 } });
    expect(a.couple.varSeeds.nieve).toBe(0); const c = a.crops['30_30']; expect([c.type, c.vr.id, c.vr.at === c.plantedAt]).toEqual(['strawberry', 'nieve', true]); expect(a.couple.coins).toBe(0); expect(b).toEqual(a); expect(says.at(-1)).toContain('No quedan semillas');
    const [d] = await both({ seeds: { lettuce: 2 } }, () => A.plantAt(30, 30, 'lettuce'), { cols: { soil, ...beds(plot('carrot', 30, { harvested: true, vr: { id: 'miel', at: 1000 } })) } }); expect(d.crops['30_30'].vr).toBe(null);
  });
  it('sin conexión se puede cosechar; guardar semilla y cruzar avisan y no tocan nada', async () => {
    const fail = vi.fn(async () => { throw Object.assign(new Error('x'), { code: 'unavailable' }); }); getBackend.mockReturnValue({ write, transact: fail }); vi.spyOn(console, 'error').mockImplementation(() => {});
    start({}, beds(plot('carrot', 30), plot('strawberry', 31))); be('ana', db); const old = clone(db.crops);
    await A.crossSeeds('30_30', '31_30'); await A.saveSeed('30_30'); await settle(); expect(db.crops).toEqual(old); expect(says.at(-1)).toContain('No se pudo guardar');
    A.cropInteract('30_30'); await settle(); expect(db.couple.inventory.carrot).toBeGreaterThan(0); expect(db.crops['30_30'].harvested).toBe(true);
  });

  it('muchos toques seguidos en «Vender 1» venden uno cada vez', async () => {
    start({ inventory: { tomato: 5 } }); be('ana', db); await Promise.all(Array.from({ length: 8 }, () => A.sellItem('tomato', 1))); await settle();
    expect(db.couple.inventory.tomato).toBe(0); expect(db.couple.market[day()].tomato).toBe(5); expect(PRICES.tomato).toBeGreaterThan(0);
  });

  it('sin conexión: lo que se perdería se guarda para después; cobrar avisa y no cambia nada', async () => {
    const fail = vi.fn(async () => { throw Object.assign(new Error('x'), { code: 'unavailable' }); }); getBackend.mockReturnValue({ write, transact: fail }); vi.spyOn(console, 'error').mockImplementation(() => {});
    start({}); be('ana', db); await A.mineFinish({ stone: 3 }, 2); await settle(); expect(db.couple.inventory.stone).toBe(3); expect(db.couple.mineBest).toBe(2);
    const old = clone(db); await A.claimExplorer(6); me.x = ISLAND.x; me.z = ISLAND.z; A.openChest(); await settle(); expect(db).toEqual(old); expect(says.at(-1)).toContain('No se pudo guardar');
  });
});
