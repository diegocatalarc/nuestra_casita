// Tierra viva y compost: cuentas (game/soil.js) y acciones que no se cobran dos veces (actions/soil.js).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { CROPS, PRICES, SIMPLE_RECIPES } from '../src/game/constants';
import { COMPOST, FLOWERS, LAND, compostState, landAfter, landFx, landLevel, landNow, rebase, restLeft } from '../src/game/soil';
import { extraChance, premiumChance } from '../src/game/garden';
import { cropInfo } from '../src/game/logic';
import { matchGrid, gridFor, knowsRecipe } from '../src/game/patterns';
import { generateWorld } from '../src/game/worldGen';
import { rebuildCollision } from '../src/game/movement';
import { useGame } from '../src/store/gameStore';
import { me } from '../src/game/runtime';
import * as A from '../src/game/actions';
import { getBackend } from '../src/services/backend';

const now = 1.8e12, H = 3600000, MIN = 60000, cut = (type, land, h = 0) => ({ type, harvested: true, harvestedAt: now - h * H, ...(land == null ? {} : { land, landAt: now - h * H - H }) });

describe('tierra viva', () => {
  it('sin estrenar o de una partida anterior: buena, y todo como siempre', () => {
    for (const c of [undefined, null, cut('tomato'), { type: 'tomato', wateredAt: now }]) { expect(landNow(c, now)).toBe(LAND.base); expect(landLevel(landNow(c, now))).toBe(1); }
    expect(landFx(undefined)).toEqual({ rate: 1, star: 0, starK: 1, extra: 0 });
    expect(premiumChance({}, { type: 'tomato', waters: 3 })).toBeCloseTo(0.35); expect(extraChance({ type: 'tomato' })).toBe(0);
  });
  it('repetir cansa a la tercera; alternar, nunca', () => {
    let c, v = []; for (let i = 0; i < 4; i++) { const land = landAfter(c, 'lettuce', now); v.push(landLevel(land)); c = cut('lettuce', land); }
    expect(v).toEqual([1, 1, 0, 0]); expect(landAfter(c, 'lettuce', now)).toBeGreaterThanOrEqual(0);
    c = undefined; for (let i = 0; i < 20; i++) { const k = ['lettuce', 'carrot'][i % 2], land = landAfter(c, k, now); expect(landLevel(land)).toBe(1); c = cut(k, land); }
  });
  it('una flor recupera, el compost enriquece y lo rico se gasta', () => {
    for (const f of FLOWERS) { expect(CROPS[f]).toBeTruthy(); expect(landAfter(cut('tomato', 20), f, now)).toBe(30); }
    expect(landAfter(cut('rose', 20), 'rose', now)).toBe(0); expect(landLevel(LAND.base + LAND.compost)).toBe(2); expect(landLevel(LAND.compost)).toBe(1);
    expect(landAfter(cut('tomato', 100), 'carrot', now)).toBe(85); expect(landAfter(cut('tomato', 85), 'carrot', now)).toBe(70);
  });
  it('descansa solo vacía, sin pasar de buena', () => {
    expect(landNow(cut('tomato', 0, 6), now)).toBe(30); expect(landNow(cut('tomato', 0, 900), now)).toBe(LAND.base); expect(landNow(cut('tomato', 100, 900), now)).toBe(100);
    expect(landNow({ type: 'tomato', land: 10, harvested: false }, now)).toBe(10); expect(restLeft(20)).toBe(4); expect(restLeft(50)).toBe(0);
  });
  it('los hongos ni cansan ni notan la tierra', () => {
    expect(landAfter(cut('mushroom'), 'mushroom', now)).toBe(LAND.base); expect(premiumChance({}, { type: 'mushroom', land: 0 })).toBeCloseTo(0.05);
  });
  it('cansada: más lenta y menos ⭐, pero siempre madura; rica: mejor', () => {
    const [bad, ok, rich] = [0, 70, 100].map((land) => ({ land, type: 'tomato', waters: 3 }));
    expect(premiumChance({}, bad)).toBeLessThan(premiumChance({}, ok)); expect(premiumChance({}, bad)).toBeGreaterThan(0); expect(premiumChance({}, rich)).toBeGreaterThan(premiumChance({}, ok)); expect(landFx(0).rate).toBeGreaterThan(0.5); expect(extraChance(rich)).toBeGreaterThan(0);
  });
  it('cambiar la velocidad a media planta no regala ni quita crecimiento', () => {
    const c = { type: 'tomato', rate: 0.75, wateredAt: now - 10 * MIN }, d = { ...c, rate: 1.15, wateredAt: rebase(c, 1.15, now) };
    expect(cropInfo(d, now).p).toBeCloseTo(cropInfo(c, now).p); expect(cropInfo(d, now).remaining).toBeLessThan(cropInfo(c, now).remaining);
  });
});

describe('compostador', () => {
  it('se llena, se tapa, se remueve y queda listo', () => {
    expect(compostState({}, now)).toMatchObject({ phase: 'fill', n: 0, out: 0 }); expect(compostState({ compost: { n: 7 } }, now).out).toBe(2);
    const at = now - 20 * MIN; expect(compostState({ compost: { n: 12, at } }, now)).toMatchObject({ phase: 'work', left: 70 * MIN, turnIn: 0, out: 4 });
    expect(compostState({ compost: { n: 12, at, turns: 1, turnAt: now } }, now)).toMatchObject({ left: 58 * MIN, turnIn: COMPOST.turnGap });
    expect(compostState({ compost: { n: 12, at: now - 54 * MIN, turns: 3 } }, now)).toMatchObject({ phase: 'ready', out: 5 });
  });
  it('receta conocida desde el principio; restos y compost no se venden', () => {
    expect(matchGrid(gridFor('s_composter'))).toBe('s_composter'); expect(knowsRecipe({ recipes: {} }, 's_composter')).toBe(true); expect(SIMPLE_RECIPES.s_composter.in).toEqual({ wood: 8, stone: 1 });
    expect(PRICES.scraps).toBeUndefined(); expect(PRICES.compost).toBeUndefined();
  });

  const w = generateWorld('abc123', {}), settle = () => new Promise((r) => { setTimeout(r, 8); }), says = [];
  let db;
  const set = (o, path, v) => { const k = path.split('.'), last = k.pop(); let q = o; for (const x of k) q = q[x] ??= {}; q[last] = v; };
  const run = (ops) => { for (const o of ops) { if (o.op === 'inc') set(db.couple, o.field, (o.field.split('.').reduce((a, k) => a?.[k], db.couple) || 0) + o.by); else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) set(db.couple, k, structuredClone(v)); else if (o.op === 'set') { db[o.col] ??= {}; db[o.col][o.id] = { id: o.id, ...db[o.col][o.id], ...o.data }; } } };
  const transact = async (_, plan, at) => { const r = plan(structuredClone(db.couple), at && structuredClone(db[at[0]]?.[at[1]] || null)); if (typeof r === 'string') return r; run(r); return 'ok'; };
  /** La pantalla de alguien: puede ir por detrás del servidor. */
  const view = (seen = db) => useGame.setState({ user: { uid: 'ana' }, coupleId: 'c', couple: structuredClone(seen.couple), crops: structuredClone(seen.crops), soil: {}, buildings: {}, decor: {}, nodes: {}, world: w, env: { season: 0, weather: 'clear', slot: 0 }, tool: 'plant', panel: null, toast: (m) => says.push(m), addFx: () => {} });
  const o = { x: 15.5, z: 26.5 };
  beforeEach(() => {
    getBackend.mockReturnValue({ write: async (_, ops) => run(ops), transact }); says.length = 0; vi.spyOn(console, 'error').mockImplementation(() => {});
    db = { couple: { members: ['ana'], players: { ana: { energy: 90, energyAt: Date.now(), full: 90, fullAt: Date.now() } }, inventory: { scraps: 5, lettuce: 3, compost: 1 }, premium: { lettuce: 2 } }, crops: {} };
    rebuildCollision(w, {}, {}, 0); Object.assign(me, { x: 15.5, z: 26.5, path: [], pending: null, boat: false, sleeping: false, bench: null });
  });
  afterEach(() => vi.restoreAllMocks());

  it('echar no pasa de lo que hay ni del tope, y las ⭐ se guardan para el final', async () => {
    view(); await A.fillCompost('scraps', 12); expect([db.couple.compost.n, db.couple.inventory.scraps]).toEqual([5, 0]);
    view(); await A.fillCompost('lettuce'); expect([db.couple.inventory.lettuce, db.couple.premium.lettuce]).toEqual([2, 2]);
    view(); await A.fillCompost('lettuce'); expect([db.couple.inventory.lettuce, db.couple.premium.lettuce]).toEqual([1, 1]);
    expect(await A.fillCompost('wood')).toBeUndefined(); db.couple.inventory.scraps = 50; view(); await A.fillCompost('scraps', 12); expect([db.couple.compost.n, db.couple.inventory.scraps]).toEqual([12, 45]);
  });
  it('tapar pide tres cosas; recoger desde dos dispositivos da una sola vez', async () => {
    db.couple.compost = { n: 2 }; view(); expect(await A.closeCompost()).toBe(false); db.couple.compost.n = 6; view(); expect(await A.closeCompost()).toBe(true);
    view(); expect(await A.fillCompost('scraps')).toBe(false); expect(db.couple.inventory.scraps).toBe(5);
    db.couple.compost.at = Date.now() - 100 * MIN; const old = structuredClone(db); view(); await A.collectCompost(o); expect(db.couple.inventory.compost).toBe(3);
    view(old); await A.collectCompost(o); expect(db.couple.inventory.compost).toBe(3); expect(compostState(db.couple, Date.now()).phase).toBe('fill');
  });
  it('remover dos veces seguidas cuenta una', async () => {
    db.couple.compost = { n: 6, at: Date.now() - 20 * MIN, turns: 0 }; const old = structuredClone(db); view(); await A.turnCompost(o); view(old); await A.turnCompost(o); expect(db.couple.compost.turns).toBe(1);
  });
  it('esparcir: gasta uno, estrena la parcela sin inventar un cultivo y no gasta si ya no puede mejorar', async () => {
    view(); A.spreadCompost(15, 26); await settle();
    expect(db.couple.inventory.compost).toBe(0); expect(db.crops['15_26']).toMatchObject({ land: 100, harvested: true, type: null, x: 15, z: 26 });
    A.landText(db.crops['15_26'], Date.now()); expect(cropInfo(db.crops['15_26'], Date.now()).stage).toBe(5);
    db.couple.inventory.compost = 1; view(); A.spreadCompost(15, 26); await settle(); expect(db.couple.inventory.compost).toBe(1);
    db.crops['15_26'] = { id: '15_26', type: 'tomato', x: 15, z: 26, land: 20, rate: 0.75, wateredAt: Date.now() - 10 * MIN, harvested: false }; const p = cropInfo(db.crops['15_26'], Date.now()).p;
    view(); A.spreadCompost(15, 26); await settle(); expect(db.crops['15_26']).toMatchObject({ land: 60, rate: 1, type: 'tomato' }); expect(cropInfo(db.crops['15_26'], Date.now()).p).toBeCloseTo(p, 3);
    view(); A.spreadCompost(3, 3); await settle(); expect(db.crops['3_3']).toBeUndefined();
  });
});
