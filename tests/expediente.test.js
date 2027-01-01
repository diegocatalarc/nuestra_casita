// Expediente de estación: cuentas, sellos, premios, repetición anual, cartas y sitio en la plaza.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import fs from 'node:fs';
import { generateWorld } from '../src/game/worldGen';
import { ALL_RECIPES, COLLECT, CROPS, DECOR, DISHES, FISH, ITEMS, NODE_DEFS, PRICES } from '../src/game/constants';
import { FRONT, ORDEN, PRIZE, SEASONS, TASKS, TILES, bannerAt, countOf, daysLeft, fullKeys, isFull, needsNew, nota, partsFor, pending, prizePlan, renewPlan, seasonAt, sheetOf, stampPlan, stampsOf, touchesDesk } from '../src/game/expediente';
import { LETTERS, letterScenes } from '../src/game/story/letters';
import { SCENES, addSeen, dueLetterScene, loadSeen } from '../src/game/story/director';
import { FRIENDS } from '../src/game/story/friendship';
import { blockedPoint, findPath, rebuildCollision } from '../src/game/movement';
import { dayUTC } from '../src/game/logic';
import { me } from '../src/game/runtime';
import { useGame } from '../src/store/gameStore';
import { getBackend } from '../src/services/backend';
import * as A from '../src/game/actions';

const DAY = 864e5, world = generateWorld('abc', {}), clone = (x) => structuredClone(x), settle = () => new Promise((r) => { setTimeout(r, 5); });
const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
const apply = (c, ops) => { for (const o of ops) { if (o.op === 'inc') setDot(c, o.field, (v) => (v || 0) + o.by); else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(c, k, () => v); } return c; };
const T0 = Date.UTC(2026, 5, 10, 12);
/** Pareja con el capítulo 5 hecho, en el día `d` de la estación `k` del año `y`. */
const pair = (k = 0, extra = {}, { d = 1, y = 0, now = T0 } = {}) => ({ seed: 'abc', startedAt: now - (y * 28 + k * 7 + d) * DAY, coins: 100, inventory: {}, story: { claimed: { c5: 1 } }, ...extra });
const run = (c, plan) => { const r = plan(c); return typeof r === 'string' ? r : (apply(c, r), 'ok'); };
/** Cumple un encargo con cosas distintas o sumando, según pida. */
const fulfil = (c, k, task, now) => { const ids = task.distinct ? Array.from({ length: task.n }, (_, i) => `x${i}`) : Array(task.n).fill(task.id); for (const id of ids) apply(c, nota(c, now, task.tipo, id)); };
const closeAll = (c, k, now) => { for (const q of TASKS[k]) { fulfil(c, k, q, now); expect(run(c, stampPlan(k, q.key, now)), q.key).toBe('ok'); } };

describe('los 24 encargos', () => {
  it('seis por estación, con ids que existen, en los seis sitios del tablón', () => {
    expect(TASKS.map((l) => l.map((q) => q.key))).toEqual([ORDEN, ORDEN, ORDEN, ORDEN]);
    for (const q of TASKS.flat()) {
      expect(q.text.length > 8 && q.how.length > 8 && q.n > 0, q.text).toBe(true);
      if (q.tipo === 'estrella') expect(CROPS[q.id]).toBeTruthy();
      if (q.tipo === 'plato') expect(DISHES[q.id]).toBeTruthy();
      if (q.tipo === 'pez' && !q.distinct) expect(FISH[q.id]).toBeTruthy();
      if (q.tipo === 'nodo') expect(NODE_DEFS[q.id]).toBeTruthy();
    }
  });
  it('lo aprobado: 3 gambas, compost en primavera e invierno, cambio de cultivo en verano (3) y otoño (4)', () => {
    const q = (k, key) => TASKS[k].find((x) => x.key === key);
    expect([q(1, 'pesca').id, q(1, 'pesca').n]).toEqual(['shrimp', 3]);
    expect([0, 1, 2, 3].map((k) => [q(k, 'tierra').tipo, q(k, 'tierra').n])).toEqual([['abono', 3], ['rotar', 3], ['rotar', 4], ['abono', 3]]);
    expect([0, 1, 2, 3].map((k) => [q(k, 'calidad').id, q(k, 'calidad').n])).toEqual([['strawberry', 3], ['tomato', 3], ['pumpkin', 2], ['lettuce', 4]]);
  });
});

describe('contar', () => {
  it('solo con el expediente abierto, y solo lo de la estación en curso', () => {
    expect(nota({ ...pair(0), story: {} }, T0, 'pez', 'trout')).toEqual([]);
    expect(nota(pair(0), T0, 'pez', 'trout')).toEqual([{ op: 'inc', field: 'expediente.0.n.pesca', by: 1 }]);
    expect(nota(pair(0), T0, 'pez', 'carp')).toEqual([]);
    expect(nota(pair(3), T0, 'pez', 'carp')).toEqual([{ op: 'inc', field: 'expediente.3.n.pesca', by: 1 }]);
  });
  it('la estación es la del momento de guardar, no la de la pantalla', () => {
    const c = pair(0, {}, { d: 6.99 });
    expect(seasonAt(c, T0)).toBe(0); expect(seasonAt(c, T0 + 0.1 * DAY)).toBe(1);
    expect(nota(c, T0 + 0.1 * DAY, 'pez', 'shrimp')[0].field).toBe('expediente.1.n.pesca');
  });
  it('lo distinto no se duplica: la misma parcela, el mismo pez o el mismo vecino cuentan una vez', () => {
    for (const [k, tipo, key] of [[0, 'abono', 'tierra'], [1, 'rotar', 'tierra'], [2, 'pez', 'pesca'], [3, 'regalo', 'otra']]) {
      const c = pair(k), task = TASKS[k].find((q) => q.key === key), once = nota(c, T0, tipo, 'a');
      apply(c, once); apply(c, once); expect(countOf(sheetOf(c, k), task), tipo).toBe(1); // los dos a la vez, sin haberse visto
      expect(nota(c, T0, tipo, 'a')).toEqual([]); apply(c, nota(c, T0, tipo, 'b')); expect(countOf(sheetOf(c, k), task)).toBe(2);
    }
  });
  it('cumplido o sellado, deja de escribir; la cuenta nunca se enseña por encima', () => {
    const c = pair(0); apply(c, nota(c, T0, 'nodo', 'flower', 7)); apply(c, nota(c, T0, 'nodo', 'flower', 2)); const q = TASKS[0][4];
    expect([countOf(sheetOf(c, 0), q), isFull(sheetOf(c, 0), q)]).toEqual([8, true]); expect(nota(c, T0, 'nodo', 'flower', 1)).toEqual([]);
  });
});

describe('sellos y premios', () => {
  it('no se estampa a medias ni dos veces', () => {
    const c = pair(0); expect(run(c, stampPlan(0, 'pesca', T0))).toBe('few'); fulfil(c, 0, TASKS[0][3], T0);
    expect(pending(c).stamps).toEqual([{ k: 0, key: 'pesca' }]); expect(fullKeys(c, T0)).toEqual(['0.pesca']);
    expect(run(c, stampPlan(0, 'pesca', T0))).toBe('ok'); expect(run(c, stampPlan(0, 'pesca', T0))).toBe('done'); expect(stampsOf(sheetOf(c, 0))).toBe(1); expect(pending(c).stamps).toEqual([]);
  });
  it('cuatro sellos: bola y 80 🪙 una sola vez; seis: pendón y 120 🪙', () => {
    const c = pair(1); for (const q of TASKS[1].slice(0, 3)) { fulfil(c, 1, q, T0); run(c, stampPlan(1, q.key, T0)); }
    expect(run(c, prizePlan(1, 's4', T0))).toBe('few'); for (const q of TASKS[1].slice(3)) { fulfil(c, 1, q, T0); run(c, stampPlan(1, q.key, T0)); }
    expect(pending(c).prizes.map((p) => p.prize)).toEqual(['s4', 's6']);
    expect([run(c, prizePlan(1, 's4', T0)), run(c, prizePlan(1, 's4', T0))]).toEqual(['ok', 'done']); expect([c.coins, c.inventory.d_globe1]).toEqual([180, 1]);
    expect(bannerAt(c, T0)).toBe(null); expect([run(c, prizePlan(1, 's6', T0)), run(c, prizePlan(1, 's6', T0))]).toEqual(['ok', 'done']);
    expect([c.coins, c.inventory.d_globe1, sheetOf(c, 1).veces]).toEqual([300, 1, 1]); expect(bannerAt(c, T0)).toBe(1); expect(bannerAt(c, T0 + 7 * DAY)).toBe(null);
  });
  it('quien recoge primero el de seis no pierde el de cuatro', () => {
    const c = pair(2); closeAll(c, 2, T0); run(c, prizePlan(2, 's6', T0));
    expect([c.coins, c.inventory.d_globe2, run(c, prizePlan(2, 's4', T0))]).toEqual([100 + PRIZE.s4.coins + PRIZE.s6.coins, 1, 'done']);
  });
  it('ningún plan escribe la misma ruta dos veces ni una ruta y su padre (Firestore lo rechaza)', () => {
    const c = pair(3, { expediente: { 0: { veces: 1 }, 1: { veces: 1 }, 2: { veces: 1 } } }); closeAll(c, 3, T0);
    for (const ops of [prizePlan(3, 's6', T0)(c), nota(pair(0), T0, 'pez', 'trout')]) {
      const paths = ops.flatMap((o) => (o.op === 'inc' ? [o.field] : Object.keys(o.data))); expect(new Set(paths).size).toBe(paths.length);
      for (const a of paths) for (const b of paths) if (a !== b) expect(b.startsWith(a + '.'), `${a} ${b}`).toBe(false);
    }
  });
  it('la hoja a medias sigue al año siguiente; la cerrada se repite con las mismas monedas, peana dorada y sin otra bola', () => {
    const c = pair(0); for (const q of TASKS[0].slice(0, 4)) { fulfil(c, 0, q, T0); run(c, stampPlan(0, q.key, T0)); } run(c, prizePlan(0, 's4', T0));
    const Y1 = T0 + 28 * DAY; expect(needsNew(c, 0, Y1)).toBe(false); expect(stampsOf(sheetOf(c, 0))).toBe(4);
    for (const q of TASKS[0].slice(4)) { fulfil(c, 0, q, Y1); run(c, stampPlan(0, q.key, Y1)); } run(c, prizePlan(0, 's6', Y1)); expect(c.coins).toBe(300);
    expect([needsNew(c, 0, Y1), needsNew(c, 0, Y1 + 7 * DAY)]).toEqual([false, false]); // misma vuelta, y en verano no toca
    const Y2 = Y1 + 28 * DAY; expect(needsNew(c, 0, Y2)).toBe(true); expect(nota(c, Y2, 'pez', 'trout')).toEqual([]); expect(run(c, renewPlan(0, Y2))).toBe('ok'); expect(run(c, renewPlan(0, Y2))).toBe('done');
    expect([stampsOf(sheetOf(c, 0)), sheetOf(c, 0).veces, !!sheetOf(c, 0).bola]).toEqual([0, 1, true]);
    closeAll(c, 0, Y2); run(c, prizePlan(0, 's4', Y2)); run(c, prizePlan(0, 's6', Y2));
    expect([c.coins, c.inventory.d_globe0, sheetOf(c, 0).veces, !!sheetOf(c, 0).oro]).toEqual([500, 1, 2, true]); expect(partsFor(c, 0, Y2).solid).toContain('exp.oro0');
  });
  it('con las cuatro cerradas, vitrina', () => {
    const c = pair(0); for (let k = 0; k < 4; k++) { const now = T0 + k * 7 * DAY; closeAll(c, k, now); expect(partsFor(c, k, now).solid).not.toContain('exp.vitrina'); run(c, prizePlan(k, 's6', now)); }
    const p = partsFor(c, 3, T0 + 21 * DAY); expect(c.expediente.cierre).toBeTruthy(); expect(p.solid).toEqual(expect.arrayContaining(['exp.vitrina', 'exp.pendon3', 'exp.acta3', 'exp.bola0', 'exp.bola3'])); expect(p.glass).toContain('exp.vidrio');
  });
  it('días que quedan', () => { expect([daysLeft(pair(0, {}, { d: 0 }), T0), daysLeft(pair(0, {}, { d: 1 }), T0), daysLeft(pair(0, {}, { d: 6.5 }), T0)]).toEqual([7, 6, 1]); });
});

// ---------- con las acciones de verdad ----------
let db; const says = [];
const write = async (_, ops) => { for (const o of clone(ops)) { if (o.op === 'set') { if (o.col !== 'activity') (db[o.col] ||= {})[o.id] = { ...(db[o.col][o.id] || { id: o.id }), ...o.data }; } else if (o.op === 'del') delete db[o.col]?.[o.id]; else apply(db.couple, [o]); } };
const transact = async (_, plan, at) => { const one = ([c, id]) => clone(db[c]?.[id] || null), r = plan(clone(db.couple), !at ? null : Array.isArray(at[0]) ? at.map(one) : one(at)); if (typeof r === 'string') return r; await write(_, r); return 'ok'; };
const COLS = { decor: {}, crafts: {}, gifts: {}, animals: {}, questLog: {}, buildings: {}, crops: {}, memories: {}, nodes: {}, soil: {} };
const start = (k, couple = {}, cols = {}) => { const now = Date.now(); db = clone({ couple: { ...pair(k, {}, { now }), members: ['ana', 'beto'], players: { ana: { name: 'Ana' }, beto: { name: 'Beto' } }, stats: {}, ...couple }, ...COLS, ...cols }); };
const be = (uid, seen = db, env = {}) => useGame.setState({ ...COLS, ...clone(seen), user: { uid }, coupleId: 'c', world, loaded: {}, panel: null, toastMsg: null, env: { hour: 12, season: 0, weather: 'clear', ...env }, partner: { uid: uid === 'ana' ? 'beto' : 'ana', online: false }, toast: (x) => says.push(x) });
const sheet = (k) => db.couple.expediente?.[k] || {};
/** Lo hace Ana y, con la pantalla de antes, también Beto. */
const both = async (act) => { const old = clone(db); for (const u of ['ana', 'beto']) { be(u, old); me.path = []; me.pending = null; await act(u); await settle(); } };

describe('las acciones del juego apuntan solas', () => {
  beforeEach(() => { getBackend.mockReturnValue({ write, transact }); says.length = 0; vi.spyOn(console, 'warn').mockImplementation(() => {}); Object.assign(me, { x: 30, z: 30, sleeping: false, boat: false, path: [], pending: null }); });
  afterEach(() => { vi.restoreAllMocks(); });
  const ripe = (type, extra) => ({ id: '30_30', x: 30, z: 30, type, plantedAt: 1, wateredAt: 1, lastWaterAt: 1, rate: 1, waters: 3, ...extra });

  it('cosechar ⭐: una planta la cuenta una sola persona', async () => {
    start(0, {}, { crops: { '30_30': ripe('strawberry') } }); vi.spyOn(Math, 'random').mockReturnValue(0);
    await both(() => A.cropInteract('30_30')); expect(sheet(0).n.calidad).toBe(db.couple.premium.strawberry);
  });
  it('cosechar sin ⭐ no cuenta', async () => { start(0, {}, { crops: { '30_30': ripe('strawberry') } }); be('ana'); vi.spyOn(Math, 'random').mockReturnValue(0.999); A.cropInteract('30_30'); await settle(); expect(db.couple.inventory.strawberry).toBe(1); expect(sheet(0).n).toBeUndefined(); });
  it('cocinar: con ⭐⭐ cuenta (gesto, a dúo o de memoria); con una, no', async () => {
    const inv = { lettuce: 9, tomato: 9 }, cols = { buildings: { k: { type: 'kitchen', x: 30, z: 30, w: 4, d: 3 } } };
    for (const [args, n] of [[['salad'], undefined], [['salad', 1, 'good'], 1], [['salad', 2], 1], [['salad', 1, 'memory'], undefined]]) { start(0, { inventory: { ...inv } }, cols); be('ana'); await A.cook(...args); await settle(); expect(sheet(0).n?.cocina, args.join()).toBe(n); }
    start(0, { inventory: { ...inv }, knack: {} }, cols); be('ana'); for (let i = 0; i < 3; i++) await A.cook('salad', 1, 'good'); db.couple.expediente = {}; be('ana'); await A.cook('salad', 1, 'memory'); await settle(); expect(sheet(0).n?.cocina).toBe(1);
  });
  it('compost: tres parcelas distintas, sin duplicar la misma', async () => {
    const plot = (x) => ({ x, z: 30, type: 'carrot', harvested: true, harvestedAt: 1, land: 20, landAt: Date.now() }), cols = { crops: { '30_30': plot(30), '31_30': plot(31) }, soil: { '30_30': { on: true }, '31_30': { on: true } } };
    start(0, { inventory: { compost: 9 } }, cols); be('ana'); A.spreadCompost(30, 30); await settle(); be('beto'); A.spreadCompost(30, 30); await settle();
    const spent = 9 - db.couple.inventory.compost; if (!spent) throw new Error('no se ha echado: ' + says.join()); expect(Object.keys(sheet(0).n.tierra)).toEqual(['30_30']);
  });
  it('cambiar de cultivo cuenta; repetir el mismo o estrenar parcela, no', async () => {
    const plot = (x, type) => ({ x, z: 30, type, harvested: true, harvestedAt: 1 }), soil = Object.fromEntries([30, 31, 32].map((x) => [`${x}_30`, { on: true }]));
    start(1, { seeds: { tomato: 9 } }, { crops: { '30_30': plot(30, 'carrot'), '31_30': plot(31, 'tomato') }, soil });
    for (const x of [30, 31, 32]) { Object.assign(me, { x: x + 0.5, z: 30.5 }); be('ana'); A.plantAt(x, 30, 'tomato'); await settle(); }
    expect(db.couple.seeds.tomato, says.join()).toBe(6); expect(Object.keys(sheet(1).n.tierra)).toEqual(['30_30']);
  });
  it('pescar: cuenta la especie que pide la hoja', async () => {
    start(3); be('ana', db, { season: 3 }); let n = 0; const rnd = vi.spyOn(Math, 'random');
    for (let i = 0; i < 40; i++) { rnd.mockReturnValue(0.1 + i * 0.02); await A.catchFish({ x: 30, z: 30 }); } n = db.couple.fishLog?.carp || 0;
    expect(n).toBeGreaterThan(0); expect(sheet(3).n.pesca).toBe(Math.min(n, 2));
  });
  it('flores, setas y destellos', async () => {
    start(0); be('ana'); const f = { key: 'flower_30_30', type: 'flower', x: 30, z: 30, v: 0.9 }; A.gatherNode(f); be('ana'); A.gatherNode(f); await settle(); expect(sheet(0).n.paseo).toBe(db.couple.inventory.flower);
    start(2); be('ana'); A.gatherNode({ key: 'mush_30_30', type: 'mush', x: 30, z: 30, v: 0.9 }); await settle(); expect(sheet(2).n.paseo).toBe(db.couple.inventory.mushroom);
    start(0); await both(() => A.digAt({ i: 1, x: 30.5, z: 30.5 })); expect(sheet(0).n.otra).toBe(1);
  });
  it('compost de 6 restos: al recogerlo, una vez; con menos, no', async () => {
    for (const [n, out] of [[6, 1], [5, undefined]]) { start(2, { compost: { n, at: 1, turns: 0 } }); await both(() => A.collectCompost()); expect(db.couple.inventory.compost).toBeGreaterThan(0); expect(sheet(2).n?.otra).toBe(out); }
  });
  it('regalos: vecinos distintos', async () => {
    start(3, { inventory: { flower: 9 } }); const [a, b] = FRIENDS; for (const n of [a, a, b]) { be('ana'); await A.giftNeighbor(n.id, 'flower'); } expect(Object.keys(sheet(3).n.otra).sort()).toEqual([a.id, b.id].sort());
  });
  it('sellar y cobrar los dos a la vez: una sola vez', async () => {
    start(0, { expediente: { 0: { n: { pesca: 2 }, ok: { calidad: 1, cocina: 1, paseo: 1 } } } }); await both(() => A.stampSheet(0, 'pesca')); expect(stampsOf(sheet(0))).toBe(4);
    await both(() => A.takePrize(0, 's4')); expect([db.couple.coins, db.couple.inventory.d_globe0]).toEqual([180, 1]); expect(says.some((q) => /adelantado/.test(q))).toBe(true);
  });
  it('sin el capítulo 5 no se guarda nada', async () => { start(0, { story: {} }); be('ana'); A.gatherNode({ key: 'flower_30_30', type: 'flower', x: 30, z: 30, v: 0.9 }); await settle(); expect(db.couple.inventory.flower).toBeGreaterThan(0); expect(db.couple.expediente).toBeUndefined(); });
  it('el aviso sale una vez al cumplirse un encargo, y no al entrar', async () => {
    start(0, { expediente: { 0: { n: { pesca: 2 } } } }); be('ana'); A.expedienteTick(); expect(says).toEqual([]);
    db.couple.expediente[0].n.otra = 3; be('ana'); A.expedienteTick(); A.expedienteTick(); expect(says.filter((q) => /Encargo listo/.test(q))).toHaveLength(1);
  });
});

describe('cartas 215 a 218', () => {
  const c = pair(0, { expediente: { 0: { veces: 1 }, 2: { veces: 2 } } });
  it('una por expediente cerrado, y el cierre con las cuatro', () => {
    expect(letterScenes(pair(0))).toEqual(['exp.abierto']); expect(letterScenes(c)).toEqual(['exp.abierto', 'exp.carta0', 'exp.carta2']);
    expect(letterScenes({ ...c, expediente: { ...c.expediente, cierre: 1 } })).toContain('exp.cierre'); expect(letterScenes({ story: {} })).toEqual([]);
  });
  it('que una persona la lea no se la quita a la otra', () => {
    for (const id of letterScenes(c)) addSeen('cc', 'ana', [id]);
    expect(dueLetterScene(c, loadSeen('cc', 'ana'))).toBe(null); expect(dueLetterScene(c, loadSeen('cc', 'beto'))).toBe('exp.abierto');
  });
  it('cuatro cartas, de la 215 a la 218, y cada escena existe', () => { expect(LETTERS.map((l) => l.no)).toEqual([215, 216, 217, 218]); for (const id of [...letterScenes({ ...c, expediente: { 0: { veces: 1 }, 1: { veces: 1 }, 2: { veces: 1 }, 3: { veces: 1 }, cierre: 1 } })]) expect(SCENES[id], id).toBeTruthy(); });
});

describe('en la plaza', () => {
  it('no encierra a nadie: se llega a la mesa desde los cuatro lados y desde la calle', () => {
    for (const seed of [1, 7, 99]) {
      const w = generateWorld(seed, {}); rebuildCollision(w, {}, {}, 0);
      for (const [x, z] of TILES) expect(blockedPoint(x + 0.5, z + 0.5)).toBe(true); expect(blockedPoint(FRONT.x, FRONT.z)).toBe(false);
      for (const [x, z] of [[60, 23.5], [53.5, 21.4], [60, 17.6], [64.3, 20.1], [54, 15.2], [56.5, 15.3]]) expect(!!findPath(x, z, Math.floor(FRONT.x), Math.floor(FRONT.z), 0.6), `${x},${z}`).toBe(true);
    }
  });
  it('están todas las piezas del modelo, pesan poco y la bola no se compra, no se fabrica ni sale en otras listas', () => {
    const b = fs.readFileSync('src/assets/places/expediente.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), names = new Set(j.meshes.map((m) => m.name)); expect(b.length).toBeLessThan(700 * 1024);
    const all = pair(0, { expediente: Object.fromEntries([0, 1, 2, 3].map((k) => [k, { s6: T0, veces: 1, bola: 1, ...(k % 2 ? { oro: 1 } : {}), ok: Object.fromEntries(ORDEN.map((q) => [q, 1])) }])) }); all.expediente.cierre = 1;
    for (let k = 0; k < 4; k++) { const p = partsFor(all, k, T0); for (const n of [...p.solid, ...p.glass, 'exp.luz', `exp.pendon${k}`, `bola${k}`, 'bola.pie', 'bola.oro', 'bola.cristal']) expect(names.has(n), n).toBe(true); }
    for (const { globe } of SEASONS) { expect(DECOR[globe].gift && ITEMS[globe] && !PRICES[globe] && !DECOR[globe].coinCost).toBe(true); expect(JSON.stringify([Object.values(ALL_RECIPES).map((r) => r.out), COLLECT])).not.toContain(globe); }
    expect(dayUTC(T0)).toBe('2026-06-10');
  });
});

it('sobre la mesa y delante de ella no se construye, no se decora ni se ara', () => {
  expect(touchesDesk(56, 17, 1, 1)).toBe(true);
  expect(touchesDesk(Math.floor(FRONT.x), Math.floor(FRONT.z), 1, 1)).toBe(true);
  expect(touchesDesk(54, 15, 4, 4)).toBe(true);
  expect(touchesDesk(58, 19, 2, 2)).toBe(false);
});
