// Olla y fragua con gesto: zonas de acierto, memoria, estrellas, tiempo, dos personas a la vez y sitio de la olla.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { generateWorld, idx } from '../src/game/worldGen';
import { ALL_RECIPES, DISHES, HOUSE, TILE } from '../src/game/constants';
import { FORGE_CUT, FORGE_GOOD, KNACK, TUNE, bareKey, bareList, fogonFrame, focusOf, forgeGame, forgeJobs, forgePlan, isBare, knack, knows, potGame, potSpot, project } from '../src/game/fogones';
import { validateBuilding, validateDecor } from '../src/game/logic';
import { useGame } from '../src/store/gameStore';
import { me } from '../src/game/runtime';
import * as A from '../src/game/actions';
import { getBackend } from '../src/services/backend';

const run = (g, ms, dt = 10) => { for (let i = 0; i < ms; i += dt) g.step(dt); };
const clone = (x) => structuredClone(x);

describe('gesto de la olla', () => {
  const fill = (g, v) => { g.press(); while (g.v < v && g.phase === 'hold') g.step(10); g.release(); };
  it('soltar en la zona amarilla y tocar el vapor dorado', () => {
    for (const v of [0.71, 0.8, 0.89]) { const g = potGame({ wait: 1500 }); fill(g, v); expect(g.phase).toBe('steam'); run(g, 1400); expect(g.gold()).toBe(false); run(g, 200); expect(g.gold()).toBe(true); g.press(); expect([g.phase, g.good, g.dots]).toEqual(['end', true, 2]); }
  });
  it('soltar pronto solo lo enfría: se sigue; pasarse lo estropea', () => {
    const g = potGame(); fill(g, 0.4); expect(g.phase).toBe('hold'); run(g, 500); expect(g.v).toBeLessThan(0.4); fill(g, 0.8); expect(g.phase).toBe('steam');
    const h = potGame(); fill(h, 0.93); expect([h.phase, h.good, h.why]).toEqual(['end', false, 'over']);
    const k = potGame(); k.press(); run(k, 9000); expect([k.good, k.why]).toEqual([false, 'over']);
  });
  it('tocar antes de tiempo o tarde es el plato de siempre; el rebote del dedo no cuenta', () => {
    const a = potGame({ wait: 1500 }); fill(a, 0.8); a.press(); expect(a.phase).toBe('steam'); run(a, 600); a.press(); expect(a.why).toBe('early');
    const b = potGame({ wait: 1500 }); fill(b, 0.8); run(b, 1500 + TUNE.easy.gold + 50); expect([b.good, b.why]).toEqual([false, 'late']);
  });
  it('con teclado o movimiento reducido, zona más ancha y más tiempo', () => {
    const g = potGame({ calm: true, wait: 1000 }); fill(g, 0.63); expect(g.phase).toBe('steam'); run(g, 3300); g.press(); expect(g.good).toBe(true);
    expect(TUNE.calm.hi - TUNE.calm.lo).toBeGreaterThan(TUNE.easy.hi - TUNE.easy.lo); expect(TUNE.calm.tol).toBeGreaterThan(TUNE.easy.tol * 2);
  });
  it('perder el dedo no puntúa ni estropea', () => { const g = potGame(); g.press(); run(g, 3300); g.cancel(); g.release(); expect(g.phase).toBe('hold'); });
});

describe('gesto de la fragua', () => {
  const play = (good, calm = false) => {
    const g = forgeGame({ calm }); g.press(); while (g.v < 0.8) g.step(10); g.release();
    for (let i = 0; i < 4; i++) { let n = 0; while (g.phase === 'strike' && !(g.t > 0 && g.ring() <= (good[i] ? 1 : 1.5)) && n++ < 900) g.step(10); if (good[i] !== null) { g.press(); g.press(); } while (g.phase === 'strike' && g.n === i) g.step(10); }
    return g;
  };
  it('cuatro golpes; cada aro cuenta una vez', () => {
    expect(play([1, 1, 1, 1]).hits).toBe(4); expect(play([1, 0, 1, 1]).hits).toBe(3); expect(play([1, null, null, 1]).hits).toBe(2); expect(play([1, 1, 1, 1], true).hits).toBe(4);
    expect([play([1, 0, 0, 0]).good, play([1, 1, 0, 0]).good]).toEqual([false, true]);
  });
  it('quemar el metal o no tocar nada: a la hora de siempre', () => {
    const g = forgeGame(); g.press(); run(g, 9000); expect([g.phase, g.good, g.hits]).toEqual(['end', false, 0]);
    const h = play([null, null, null, null]); expect([h.phase, h.good, h.hits]).toEqual(['end', false, 0]);
  });
  it('dura unos diez segundos', () => { expect(TUNE.easy.heat * 0.8 + 700 + 4 * TUNE.easy.ring).toBeLessThan(10000); expect(TUNE.easy.fill * 0.8 + 2500 + TUNE.easy.gold).toBeLessThan(10000); });
});

describe('tiempo de la pieza', () => {
  const job = { recipe: 'ingot', state: 'work', by: 'ana', start: 0, end: 40000 }, o = { uid: 'ana', id: 'k1', now: 10000 };
  it('entre un 25 y un 50 % del tiempo que quedaba', () => {
    expect([0, 1].map((hits) => forgePlan({}, job, { ...o, hits }))).toEqual(['no', 'no']);
    for (const hits of [2, 3, 4]) { const r = forgePlan({}, job, { ...o, hits }); expect(r[0].data).toEqual({ forged: FORGE_CUT[hits], end: 10000 + 30000 * (1 - FORGE_CUT[hits]) }); expect(!!r[1]).toBe(hits >= FORGE_GOOD); }
    expect([FORGE_CUT[2], FORGE_CUT[4]]).toEqual([0.25, 0.5]);
  });
  it('una vez por trabajo, y nada si ya está listo, recogido o no es de la fragua', () => {
    expect(forgePlan({}, { ...job, forged: 0.25 }, { ...o, hits: 4 })).toBe('twice'); expect(forgePlan({}, null, { ...o, hits: 4 })).toBe('late'); expect(forgePlan({}, job, { ...o, now: 40000, hits: 4 })).toBe('late'); expect(forgePlan({}, { ...job, recipe: 's_fence' }, { ...o, hits: 4 })).toBe('no');
    expect(forgeJobs({ a: job, b: { ...job, forged: 0.5 }, c: { ...job, state: 'request' }, d: { ...job, recipe: 's_fence' } }, 10000).map((j) => j.id)).toEqual(['a']);
  });
  it('de memoria solo si se lo sabe quien lo hace', () => {
    const c = { knack: { ana: { ingot: KNACK } } };
    expect(forgePlan(c, job, { ...o, memory: true })[0].data.forged).toBe(FORGE_CUT[FORGE_GOOD]); expect(forgePlan(c, job, { ...o, uid: 'beto', memory: true })).toBe('no');
  });
  it('platos y piezas no comparten nombre en la memoria', () => { expect(Object.keys(DISHES).filter((k) => ALL_RECIPES[k])).toEqual([]); expect([knack(null, 'ana', 'x'), knows({}, 'ana', 'x')]).toEqual([0, false]); });
});

// ---------- Con el servidor: dos personas y dobles toques ----------
const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
let db; const says = [];
const write = async (_, ops) => { for (const o of clone(ops)) {
  if (o.op === 'inc') setDot(db.couple, o.field, (v) => (v || 0) + o.by);
  else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(db.couple, k, () => v);
  else if (o.op === 'del') delete db[o.col]?.[o.id]; else if (o.col !== 'activity') (db[o.col] ||= {})[o.id] = { ...(db[o.col]?.[o.id] || { id: o.id }), ...o.data };
} };
const transact = async (_, plan, at) => { const r = plan(clone(db.couple), at ? clone(db[at[0]]?.[at[1]] || null) : null); if (typeof r === 'string') return r; await write(_, r); return 'ok'; };
const be = (uid, seen = db) => useGame.setState({ decor: {}, crops: {}, soil: {}, nodes: {}, ...clone(seen), user: { uid }, coupleId: 'c', region: 'valley', loaded: {}, env: { hour: 12, season: 0 }, partner: { uid: null, name: 'X', online: false }, cookBest: true, cookSalt: true, toast: (m) => says.push(m), addFx: () => {} });
beforeEach(() => {
  says.length = 0; vi.spyOn(Math, 'random').mockReturnValue(0.99); // sin plato doble
  getBackend.mockReturnValue({ write, transact }); Object.assign(me, { x: 25, z: 25, path: [], pending: null, sleeping: false });
  db = { couple: { seed: 'abc', startedAt: 1, members: ['ana', 'beto'], players: { ana: {}, beto: {} }, inventory: { carrot: 8 }, coins: 0 }, buildings: { k: { type: 'kitchen', x: 30, z: 30, w: 4, d: 3 } }, crafts: {}, activity: {} };
});

describe('cocinar con gesto', () => {
  it('bien hecho, dos estrellas; tres buenos, de memoria; y es de cada persona', async () => {
    for (let i = 1; i <= 3; i++) { be('ana'); expect(await A.cook('carrotsoup', 1, 'good')).toBe(2); expect(db.couple.knack.ana.carrotsoup).toBe(i); }
    be('ana'); expect(await A.cook('carrotsoup', 1, 'memory')).toBe(2); expect(db.couple.dishStars.carrotsoup.s2).toBe(4); expect(db.couple.knack.ana.carrotsoup).toBe(3);
    db.couple.inventory.carrot = 4; be('beto'); expect(await A.cook('carrotsoup', 1, 'memory')).toBe(1); expect(db.couple.knack.beto).toBeUndefined();
  });
  it('mal hecho, el plato de siempre y gasta lo mismo', async () => { be('ana'); expect(await A.cook('carrotsoup')).toBe(1); expect(db.couple.inventory).toMatchObject({ carrot: 6, carrotsoup: 1 }); expect(db.couple.knack).toBeUndefined(); });
  it('con cosecha ⭐ llega a tres gastando una; y la sal sigue contando', async () => {
    Object.assign(db.couple, { premium: { carrot: 5 }, inventory: { carrot: 8, salt: 1 } }); be('ana');
    expect(await A.cook('carrotsoup', 1, 'good')).toBe(3); expect(db.couple.premium.carrot).toBe(4); expect(db.couple.dishSalt.carrotsoup).toBe(1); expect(db.couple.inventory.salt).toBe(0);
    be('ana'); expect(await A.cook('carrotsoup', 3)).toBe(3); // a dúo, como siempre
  });
  it('doble toque: un solo plato. Dos personas con ingredientes para uno: un solo plato', async () => {
    be('ana'); expect((await Promise.all([A.cook('carrotsoup', 1, 'good'), A.cook('carrotsoup', 1, 'good')])).filter(Boolean)).toEqual([2]); expect(db.couple.inventory.carrot).toBe(6);
    db.couple.inventory.carrot = 2; const old = clone(db); be('ana', old); expect(await A.cook('carrotsoup', 1, 'good')).toBe(2); be('beto', old); expect(await A.cook('carrotsoup', 1, 'good')).toBe(0);
    expect(db.couple.inventory.carrot).toBe(0); expect(db.couple.knack.beto).toBeUndefined();
  });
});

describe('cobrar el gesto de la fragua', () => {
  const put = () => { const now = Date.now(); db.crafts = { k1: { id: 'k1', recipe: 'ingot', state: 'work', by: 'ana', start: now, dur: 40, end: now + 40000 } }; };
  it('si lo forjan dos a la vez, se adelanta una sola vez', async () => {
    put(); const old = clone(db); be('ana', old); expect(await A.forgeJob('k1', { hits: 4 })).toBe(0.5); const end = db.crafts.k1.end;
    be('beto', old); expect(await A.forgeJob('k1', { hits: 4 })).toBe('twice'); expect(db.crafts.k1.end).toBe(end); expect(db.couple.knack.beto).toBeUndefined();
    expect((end - Date.now()) / 1000).toBeGreaterThan(19); expect((end - Date.now()) / 1000).toBeLessThan(20.1);
  });
  it('doble toque: una vez. Si alguien lo recoge a mitad, no vuelve a aparecer', async () => {
    put(); be('ana'); const r = await Promise.all([A.forgeJob('k1', { hits: 3 }), A.forgeJob('k1', { hits: 3 })]); expect(r.filter((x) => typeof x === 'number')).toEqual([0.35]); expect(db.couple.knack.ana.ingot).toBe(1);
    put(); be('ana'); delete db.crafts.k1; expect(await A.forgeJob('k1', { hits: 4 })).toBe('late'); expect(db.crafts).toEqual({});
  });
  it('sin conexión no se rompe nada', async () => { put(); be('ana'); getBackend.mockReturnValue({ write, transact: async () => { throw new Error('offline'); } }); vi.spyOn(console, 'error').mockImplementation(() => {}); expect(await A.forgeJob('k1', { hits: 4 })).toBe('fail'); expect(db.crafts.k1.forged).toBeUndefined(); });
  it('echar una mano y forjar suman, cada cosa una vez, aunque se vea la hora antigua', async () => {
    put(); const old = clone(db); be('ana', old); await A.forgeJob('k1', { hits: 4 }); be('beto', old); await A.assistCraft('k1'); await A.assistCraft('k1');
    expect((db.crafts.k1.end - Date.now()) / 1000).toBeCloseTo(14, 0); expect(db.crafts.k1).toMatchObject({ forged: 0.5, assisted: true });
  });
});

describe('sitio de la olla', () => {
  const world = generateWorld(4242, {}), LD = { buildings: 1, decor: 1, crops: 1, soil: 1 }, house = { type: 'house', x: HOUSE.x, z: HOUSE.z, w: HOUSE.w, d: HOUSE.d };
  const K = { type: 'kitchen', x: 24, z: 26, w: 4, d: 3, builtAt: 1 }, st = (o = {}, w = world) => ({ world: w, couple: {}, decor: {}, crops: {}, soil: {}, nodes: {}, loaded: LD, buildings: { house, k: K }, ...o });
  it('sin Cocina o sin cargar, no hay; igual en todos los aparatos', () => {
    expect(potSpot(st({ buildings: { house } }))).toBe(null); expect(potSpot(st({ loaded: {} }))).toBe(null);
    const a = potSpot(st()), b = potSpot(st({}, generateWorld(4242, {}))); expect(a).toBeTruthy(); expect({ ...b }).toEqual({ ...a });
  });
  it('un objeto, un edificio o un surco encima la cambian de lado, y al quitarlo vuelve; si no cabe, no se dibuja', () => {
    const a = { ...potSpot(st()) }, i = Math.floor(a.x), j = Math.floor(a.z);
    for (const o of [{ decor: { s: { type: 'sofa', x: a.x, z: a.z, rot: 0 } } }, { soil: { [`${i}_${j}`]: { x: i, z: j } } }, { crops: { [`${i}_${j}`]: { type: 'carrot' } } }, { buildings: { house, k: K, t: { type: 'terrace', x: i - 1, z: j - 1, w: 3, d: 3 } } }]) expect(potSpot(st(o))).not.toEqual(a);
    expect({ ...potSpot(st()) }).toEqual(a);
    const soil = {}; for (let z = 18; z < 36; z++) for (let x = 14; x < 38; x++) soil[`${x}_${z}`] = { x, z }; expect(potSpot(st({ soil }))).toBe(null);
  });
  it('no reserva nada: se puede poner algo donde está', () => { const a = potSpot(st()); expect(validateDecor(world, st(), 'sofa', a.x, a.z, 0, null, 0)).toEqual({ ok: true }); });
  it('casi siempre tiene sitio, y nunca sobre agua, camino o tierra', () => {
    let n = 0, ok = 0;
    for (let seed = 1; seed <= 25; seed++) { const w = generateWorld(seed, {}); for (let z = 6; z < 44; z += 3) for (let x = 6; x < 44; x += 4) { if (!validateBuilding(w, { ...st({ buildings: { house } }, w) }, 'kitchen', x, z, 0).ok) continue; n++; const p = potSpot(st({ buildings: { house, k: { ...K, x, z } } }, w)); if (!p) continue; ok++; expect([TILE.GRASS, TILE.MEADOW, TILE.FOREST]).toContain(w.tiles[idx(Math.floor(p.x), Math.floor(p.z))]); } }
    console.info(`olla con sitio: ${ok}/${n}`); expect(ok / n).toBeGreaterThan(0.85);
  });
  it('sin hierba debajo de la olla ni de la fragua', () => { const s = st({ decor: { f: { type: 'st_forge', x: 10, z: 10, rot: 1 } } }), l = bareList(bareKey(s)), p = potSpot(s); expect(l).toHaveLength(2); expect([isBare(l, p.x, p.z), isBare(l, 10, 10.8), isBare(l, 10.9, 10)]).toEqual([true, true, false]); });
});

describe('encuadre', () => {
  it('la olla, el yunque y el fuego caen dentro en móvil, iPad y ordenador', () => {
    for (const [w, h] of [[390, 844], [844, 390], [820, 1180], [1180, 820], [1440, 900], [360, 640]]) {
      const o = fogonFrame('olla', w, h); for (const p of [[-0.81, 1, 0], [0.81, 1, 0], [0, 0.9, 0.6], [0, 1.1, -0.6]]) { const [x, y] = project(o, p); expect(x).toBeGreaterThan(4); expect(x).toBeLessThan(w - 4); expect(y).toBeGreaterThan(30); expect(y).toBeLessThan(h - 60); }
      for (const [side, p] of [[0, [-0.55, 0.62, -0.4]], [1, [0.6, 0.8, 0.2]]]) { const [x, y] = project(fogonFrame('fragua', w, h, side), p); expect(x).toBeGreaterThan(80); expect(x).toBeLessThan(w - 80); expect(y).toBeLessThan(h - 90); expect(y).toBeGreaterThan(60); }
      const q = focusOf(o), c = project(o, q); expect(c[0]).toBeCloseTo(w / 2, 3); expect(c[1]).toBeCloseTo(h / 2, 3);
    }
  });
});
