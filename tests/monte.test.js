// Materiales de la Sierra (alerce, pizarra, brezo) y muebles de montaña.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { generateWorld } from '../src/game/worldGen';
import { BUILDINGS, COLLECT, DECOR, DISHES, FOOD, FOOD_VALUE, ITEMS, NODE_DEFS, PET_HELP, PRICES, RECIPES, RESOURCES, SIERRA_RES, SIMPLE_RECIPES, START_INVENTORY, UPGRADES, ZONES } from '../src/game/constants';
import { LADDERS, SPOT, SPOT2, TREES, groundY, sierraWoods } from '../src/game/sierra';
import { findPath, rebuildCollision } from '../src/game/movement';
import { canAfford, dailyOrders, dayUTC, demandItem, eventsFor, nodeAlive, nodeAmount, priceOf, visitorGift, weeklyOrder } from '../src/game/logic';
import { craftSuggestion } from '../src/game/today';
import { TEA_ENERGY, benchFront, benchSeat, stoveLight, teaDone } from '../src/game/monte';
import { PROJECTS } from '../src/game/story/projects';
import { useGame } from '../src/store/gameStore';
import { currentAnim, getUp, me, others } from '../src/game/runtime';
import * as A from '../src/game/actions';
import { getBackend } from '../src/services/backend';

const w = generateWorld('abc123', {}), woods = sierraWoods(w.tiles), list = [...woods.values()], NEW = Object.keys(SIERRA_RES);
const settle = () => new Promise((r) => { setTimeout(r, 5); });

describe('materiales de la Sierra', () => {
  it('qué da cada nodo', () => {
    for (const [i, n] of woods) {
      const o = TREES[i], res = NODE_DEFS[n.type].res;
      expect(res, `${o.kind} ${o.tone}`).toBe(o.kind.startsWith('mata') ? 'heather' : o.kind.startsWith('roca') ? (o.tone === 'r' ? 'slate' : 'stone') : o.tone === 'a' ? 'larch' : 'wood');
      expect(o.tone).not.toBe('m');
    }
    const n = (t) => list.filter((q) => q.type === t).length;
    expect([n('larch'), n('slate'), n('heather')]).toEqual([24, 24, 114]);
    for (const k of NEW) { const d = NODE_DEFS[k]; expect([d.min, d.max, d.respawnMin]).toEqual([1, 2, 60]); expect(new Set(list.filter((q) => q.type === k).map(nodeAmount))).toEqual(new Set([1, 2])); }
    expect(NODE_DEFS.heather.blocks).toBe(false);
  });
  it('las claves de antes no cambian: lo talado en una partida guardada sigue talado', () => {
    const old = [...woods].filter(([, n]) => n.type !== 'heather');
    expect(old.every(([, n]) => /^(tree|rock)_\d+_\d+$/.test(n.key))).toBe(true);
    expect([old.length, createHash('sha1').update(old.map(([i, n]) => i + n.key).join()).digest('hex')]).toEqual([306, '597e846f4cf5d663358b42fdc53be6de11c488b1']);
    const n = list.find((q) => q.type === 'larch'); expect(nodeAlive(n, { [n.key]: { until: 100 } }, 50)).toBe(false); expect(nodeAlive(n, { [n.key]: { until: 100 } }, 100)).toBe(true);
  });
  it('se llega a cada mata, pino y piedra (andando o bajándose en la repisa de una escala), y recogerlos no abre ni cierra casillas', () => {
    const map = (nodes) => { rebuildCollision(w, nodes, {}, 0, { sierra: { bridge: 1, lake: 1 } }); };
    map(Object.fromEntries(list.map((n) => [n.key, { until: 1e15 }])));
    const bad = list.filter((n) => NEW.includes(n.type)).filter((n) => ![SPOT.gate, SPOT2.tunE, ...LADDERS.flatMap((l) => [{ x: l.x, z: l.z[1] }, { x: l.x, z: l.z[2] }])].some((s) => findPath(s.x, s.z, n.x, n.z, 1.5)));
    expect(bad.map((n) => n.key)).toEqual([]);
    const free = []; for (const n of list.filter((q) => q.type === 'heather')) free.push(!!findPath(SPOT.gate.x, SPOT.gate.z, n.x, n.z, 0.5));
    map({}); expect(list.filter((q) => q.type === 'heather').map((n) => !!findPath(SPOT.gate.x, SPOT.gate.z, n.x, n.z, 0.5))).toEqual(free);
    for (const [i, n] of woods) if (n.type === 'heather') expect(Number.isFinite(groundY(TREES[i].x, TREES[i].z))).toBe(true);
  });
  it('no se venden ni salen en pedidos, mercado, visitantes, regalos, recetas de otros sitios ni mochila inicial', () => {
    const none = (o, what) => { const s = JSON.stringify(o) || ''; expect(s.length, what).toBeGreaterThan(1); for (const k of NEW) expect(s.includes(`"${k}"`), `${what}: ${k}`).toBe(false); };
    none(Object.keys(PRICES), 'precios'); none(Object.keys(RESOURCES), 'recursos'); none(Object.keys(START_INVENTORY), 'inicio'); none([fs.readFileSync('src/ui/GiftsPanel.jsx', 'utf8').match(/const GIFT_ITEMS = (.*);/)[1].replaceAll("'", '"')].map((q) => JSON.parse(q)), 'regalos'); none([FOOD, Object.keys(FOOD_VALUE)], 'comida');
    none([RECIPES, DISHES, BUILDINGS, ZONES, UPGRADES, PET_HELP, COLLECT, PROJECTS], 'costes');
    none(Object.values(DECOR).map((d) => d.cost), 'adornos'); none(Object.entries(SIMPLE_RECIPES).filter(([, r]) => !DECOR[Object.keys(r.out)[0]]?.blender), 'taller sencillo');
    const old = generateWorld('abc123', {}).nodes.map((n) => NODE_DEFS[n.type].res); none(old, 'mundo');
    for (let i = 0; i < 400; i++) {
      const day = dayUTC(Date.UTC(2026, 0, 1) + i * 864e5), season = i % 4, orders = dailyOrders('abc', day, season, i % 5);
      none([orders, demandItem('abc', day), weeklyOrder('abc', Date.parse(day), season), eventsFor('abc', Date.parse(day), season), visitorGift('abc', day)], day);
      for (const o of orders) expect(Number.isFinite(o.coins)).toBe(true);
    }
    for (const k of NEW) { expect(priceOf(k, 'abc', '2026-01-01')).toBe(0); expect(ITEMS[k].label && ITEMS[k].emoji && SIERRA_RES[k].from).toBeTruthy(); }
  });
  it('una mochila antigua, sin esas claves, cuenta como cero', () => {
    for (const r of ['s_slatestove', 's_larchbench', 's_teatable']) { expect(canAfford({ wood: 99, stone: 99, cloth: 99 }, SIMPLE_RECIPES[r].in)).toBe(false); expect(canAfford(undefined, SIMPLE_RECIPES[r].in)).toBe(false); }
    const s = craftSuggestion({ inventory: {} }, {}); expect(JSON.stringify(s)).not.toMatch(/null|NaN/); expect(craftSuggestion({ inventory: { larch: 4, slate: 3, heather: 3 } }, {})).toEqual({ kind: 'ready', id: 's_teatable' });
  });
  it('recetas de los muebles', () => {
    expect(SIMPLE_RECIPES.s_slatestove.in).toEqual({ slate: 8, larch: 4 }); expect(SIMPLE_RECIPES.s_larchbench.in).toEqual({ larch: 8, heather: 4, cloth: 2 }); expect(SIMPLE_RECIPES.s_teatable.in).toEqual({ larch: 4, slate: 3, heather: 3 });
    for (const k of ['d_slatestove', 'd_larchbench', 'd_teatable']) { expect(DECOR[k].cost).toEqual({ [k]: 1 }); expect(PRICES[k]).toBeUndefined(); expect(ITEMS[k].label).toBe(DECOR[k].label); }
  });
  it('modelos: hasta unos 1500 triángulos por mueble y caben en su huella', () => {
    const b = fs.readFileSync('src/assets/places/monte.glb'), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), out = {};
    for (const n of j.nodes) { const p = j.meshes[n.mesh].primitives[0], a = j.accessors[p.attributes.POSITION], k = (n.scale?.[0] ?? 1) / 32767; out[n.name] = { tris: j.accessors[p.indices].count / 3, max: a.max.map((v) => v * k), min: a.min.map((v) => v * k) }; }
    expect(Object.keys(out).sort()).toEqual(['banco', 'compostador', 'compostador.listo', 'compostador.monton', 'compostador.tapa', 'estufa', 'estufa.fuego', 'te']); expect(b.length).toBeLessThan(2e5);
    for (const d of Object.values(DECOR).filter((q) => q.blender)) { const g = out[d.blender]; expect(g.tris).toBeLessThan(1500); expect(g.max[0] - g.min[0]).toBeLessThan(d.w + 0.1); expect(g.max[2] - g.min[2]).toBeLessThan(d.d + 0.1); expect(g.min[1]).toBeGreaterThan(-0.04); }
    expect(out['estufa.fuego'].tris).toBeLessThan(150);
  });
});

describe('muebles de montaña: los dos a la vez', () => {
  const day = dayUTC(Date.now()), says = []; let db;
  const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
  const write = async (_, ops) => { for (const o of structuredClone(ops)) {
    if (o.op === 'inc') setDot(db.couple, o.field, (v) => (v || 0) + o.by);
    else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(db.couple, k, () => v);
    else if (o.op === 'del') delete db[o.col][o.id];
    else (db[o.col] ||= {})[o.id] = { ...(db[o.col][o.id] || { id: o.id }), ...o.data };
  } };
  const transact = async (_, plan, at) => { const r = plan(structuredClone(db.couple), at ? structuredClone(db[at[0]]?.[at[1]] || null) : null); if (typeof r === 'string') return r; await write(_, r); return 'ok'; };
  const be = (uid, seen = db) => useGame.setState({ ...structuredClone(seen), user: { uid }, coupleId: 'c', world: w, buildings: {}, partner: { uid: uid === 'ana' ? 'beto' : 'ana', name: 'X', online: true }, toast: (m) => says.push(m), addFx: () => {} });
  beforeEach(() => {
    getBackend.mockReturnValue({ write, transact }); says.length = 0; vi.spyOn(console, 'error').mockImplementation(() => {});
    const now = Date.now(), p = { energy: 50, energyAt: now, full: 60, fullAt: now };
    db = { couple: { members: ['ana', 'beto'], players: { ana: { ...p }, beto: { ...p } }, inventory: {} }, decor: { m1: { id: 'm1', type: 'd_teatable', x: 30, z: 30 }, m2: { id: 'm2', type: 'd_teatable', x: 30.5, z: 31 }, b: { id: 'b', type: 'd_larchbench', x: 30, z: 30, rot: 1 }, e: { id: 'e', type: 'd_slatestove', x: 30, z: 30, rot: 1 } } };
    rebuildCollision(w, {}, {}, 0); Object.assign(me, { x: 30, z: 31.4, path: [], pending: null, bench: null, soak: null, sled: null, boat: false, mount: null, sleeping: false }); for (const k in others) delete others[k];
  });
  afterEach(() => { me.bench = null; vi.restoreAllMocks(); });

  it('el té: uno al día por persona, con dos mesitas, doble toque o dos dispositivos', async () => {
    const old = structuredClone(db); be('ana'); A.drinkTea(db.decor.m1); A.drinkTea(db.decor.m2); await settle();
    expect(db.couple.players.ana.energy).toBeCloseTo(50 + TEA_ENERGY, 0); expect(db.couple.tea).toEqual({ ana: day });
    be('ana', old); A.drinkTea(db.decor.m2); await settle(); expect(db.couple.players.ana.energy).toBeCloseTo(60, 0); expect(says.at(-1)).toContain('ya te lo has tomado'); // otro dispositivo que aún no lo sabía
    be('ana'); A.drinkTea(db.decor.m1); await settle(); expect(db.couple.players.ana.energy).toBeCloseTo(60, 0); expect(db.couple.players.beto.energy).toBe(50);
    be('beto'); A.drinkTea(db.decor.m1); await settle(); expect(db.couple.players.beto.energy).toBeCloseTo(60, 0); expect(Object.keys(db.couple.tea)).toEqual(['ana', 'beto']);
    db.couple.tea.ana = '2020-01-01'; db.couple.players.ana.energy = 95; be('ana'); A.drinkTea(db.decor.m1); await settle(); expect(db.couple.players.ana.energy).toBe(100); expect(db.couple.players.ana.full).toBeCloseTo(60, 0);
    expect(teaDone({}, 'x', day)).toBe(false); expect(teaDone(undefined, 'x', day)).toBe(false);
  });
  it('el banco: cada persona en su lado aunque toquen a la vez, mirando al frente, y se levantan delante', () => {
    const spot = {};
    for (const u of ['ana', 'beto']) { be(u); Object.assign(me, { x: 30, z: 31.4, bench: null }); A.sitBench(db.decor.b); expect(currentAnim()).toBe('bench'); expect(A.updateBench(false)).toBe(true); spot[u] = { x: me.x, z: me.z, rot: me.rot }; }
    expect(Math.hypot(spot.ana.x - spot.beto.x, spot.ana.z - spot.beto.z)).toBeGreaterThan(0.6); expect(spot.ana.rot).toBeCloseTo(Math.PI / 2); // girado una vez: mira a +X
    for (const r of [0, 1, 2, 3]) for (const s of [0, 1]) { const q = { x: 5, z: 5, rot: r }, a = benchSeat(q, s), f = benchFront(q, s), d = Math.hypot(f.x - a.x, f.z - a.z); expect((f.x - a.x) / d).toBeCloseTo(Math.sin(a.rot)); expect((f.z - a.z) / d).toBeCloseTo(Math.cos(a.rot)); }
    useGame.setState((s) => ({ decor: { ...s.decor, b: { ...s.decor.b, x: 31 } } })); const x = me.x; expect(A.updateBench(false)).toBe(true); expect(me.x).toBeCloseTo(x + 1); // lo mueven: va con él
    expect(A.updateBench(true)).toBe(false); expect(me.bench).toBeNull(); expect(currentAnim()).toBe('idle'); expect(Math.hypot(me.x - 31, me.z - 30)).toBeGreaterThan(0.7);
    A.sitBench({ ...db.decor.b, x: 31 }); useGame.setState({ decor: {} }); expect(A.updateBench(false)).toBe(false); expect(me.bench).toBeNull(); // lo quitan
    expect(getUp()).toBe(true); me.boat = true; be('ana'); me.x = 30; A.sitBench(db.decor.b); expect(me.bench).toBeNull();
  });
  it('la estufa: se guarda en su documento; si la otra persona la acaba de quitar, no reaparece', async () => {
    be('ana'); A.toggleStove(db.decor.e); await settle(); expect(db.decor.e).toEqual({ id: 'e', type: 'd_slatestove', x: 30, z: 30, rot: 1, off: true });
    be('beto'); A.toggleStove(db.decor.e); await settle(); expect(db.decor.e.off).toBe(false);
    const seen = structuredClone(db); delete db.decor.e; be('beto', seen); A.toggleStove(seen.decor.e); await settle(); expect(db.decor.e).toBeUndefined();
    expect(stoveLight({ x: 1, z: 1, off: true })).toBeNull(); const l = stoveLight({ x: 1, z: 1, rot: 1 }); expect(l.x).toBeCloseTo(1.75); expect(l.z).toBeCloseTo(1);
  });
});
